const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const codi = fs.readFileSync(path.join(__dirname, '..', 'Cumpleanos.gs'), 'utf8');

function grup() {
  const config = {GRUPO: '-42', USUARIO_BOT: 'prova', LIBRO: 'llibre', OPENROUTER_API_KEY: 'prova'};
  const files = [];
  const full = {
    getLastRow: () => files.length, getMaxRows: () => 1000, setFrozenRows() {}, setColumnWidth() {},
    getRange(fila, columna, n) {
      return {
        getDisplayValues: () => files.slice(fila - 1, fila - 1 + n),
        setValues: valors => { files[fila - 1] = Array.from(valors[0]); },
        setRichTextValues: valors => { files[fila - 1] = Array.from(valors[0], valor => valor.text); }
      };
    }
  };
  const pestanyes = new Map();
  const llibre = {
    getSheetByName: nom => pestanyes.get(nom),
    insertSheet(nom) {
      assert.equal(nom, 'Memòria');
      assert.ok(!pestanyes.has(nom));
      pestanyes.set(nom, full);
      return full;
    }
  };
  const peticions = [], respostes = [], trameses = [], registres = [];
  let ara = 0;
  const ctx = vm.createContext({
    SpreadsheetApp: {openById: () => llibre, flush() {},
      newRichTextValue: () => ({setText: text => ({build: () => ({text})})})},
    LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
    console: {warn: (...args) => registres.push(args)},
    Date: class extends Date { static now() { return ara; } },
    UrlFetchApp: {fetch(url, opcions) {
      const {temps = 0, estat = 200, cos} = respostes.shift();
      peticions.push({segons: opcions.timeoutSeconds, dades: JSON.parse(opcions.payload)});
      ara += temps;
      if (cos instanceof Error) throw cos;
      return {getResponseCode: () => estat, getContentText: () => JSON.stringify(cos)};
    }}
  });
  vm.runInContext(codi.replace('const IA_ACTIVA = false;', 'const IA_ACTIVA = true;'), ctx);
  ctx.prepararVeritats_ = () => ({});
  ctx.textosDeVeritats_ = () => ['Una veritat de prova.'];
  ctx.telegram_ = (_, metode, dades) => { trameses.push(dades.text); };
  const enviar = text => {
    ctx.responderComando_({text, reply_to_message: {text: 'Cita privada'}}, config, {}, 1);
    return trameses.at(-1);
  };
  const xat = () => ctx.calcularRespostaIA_('chat', 'Quan ens trobem?', config).text;
  return {ctx, config, enviar, xat, files, peticions, respostes, registres};
}

const resposta = (content, finish_reason = 'stop') => ({choices: [{message: {content}, finish_reason}]});

test('/fet és un àlies i la memòria explícita queda separada de les veritats i dels altres grups', () => {
  const {ctx, config, enviar, xat, files, peticions, respostes} = grup();
  assert.match(enviar('/afegirmemoria'), /Escriu/);
  assert.equal(files.length, 0);
  const record = '=Dijous a les 18 h';
  assert.match(enviar('/afegirmemoria@prova ' + record), /desada/);
  assert.match(enviar('/afegirmemoria =DIJOUS  a les 18 h'), /ja és/);
  assert.deepEqual(files, [['Grup', 'Memòria'], ['-42', record]]);
  files.push(['-71', 'Un altre grup']);
  assert.equal(enviar('/fet@prova'), 'Una veritat de prova.');
  assert.equal(enviar('/veritat'), 'Una veritat de prova.');
  assert.equal(peticions.length, 0);
  respostes.push({cos: resposta('Dijous!')}, {cos: resposta('El dijous ha arribat amb el projector sota el braç.')});
  assert.equal(xat(), 'Dijous!');
  assert.ok(ctx.calcularRespostaIA_('generarveritat', 'Sessió', config).generada);
  assert.equal(peticions.length, 2);
  for (const {dades} of peticions) {
    assert.deepEqual(dades.models, ['meta/muse-ember-1.1:free']);
    const context = JSON.parse(dades.messages[1].content);
    assert.deepEqual(context.memoria, [record]);
    assert.deepEqual(context.veritats, ['Una veritat de prova.']);
    assert.doesNotMatch(JSON.stringify(dades), /Cita privada|Un altre grup|-42/);
  }
  assert.doesNotMatch(peticions[1].dades.messages[1].content, /Quan ens trobem/);
  files.splice(1, 1);
  respostes.push({cos: resposta('No ho sé.')});
  xat();
  assert.deepEqual(JSON.parse(peticions[2].dades.messages[1].content).memoria, []);
});

test('Reintenta una resposta buida i un tall de xarxa amb temps compartit i preu zero', () => {
  const {peticions, respostes, registres, xat} = grup();
  respostes.push({temps: 25000, cos: resposta('', null)}, {temps: 32000, cos: Error('Tall')},
    {temps: 80000, cos: resposta('A les sis!')});
  assert.equal(xat(), 'A les sis!');
  assert.deepEqual(peticions.map(p => p.segons), [180, 155, 123]);
  assert.equal(new Set(peticions.map(p => p.dades.models[0])).size, 3);
  for (const {dades} of peticions) {
    assert.ok(dades.models.every(id => id.endsWith(':free') || id === 'openrouter/free'));
    assert.deepEqual(dades.provider, {data_collection: 'deny', max_price: {prompt: 0, completion: 0}});
    assert.deepEqual(dades.messages, peticions[0].dades.messages);
  }
  assert.doesNotMatch(JSON.stringify(registres), /Quan ens trobem|veritat de prova/);
});

test('Deixa acabar una resposta lenta i reintenta els errors del proveïdor sense mostrar el raonament', () => {
  const {peticions, respostes, xat} = grup();
  respostes.push({temps: 175000, cos: resposta('Ja ho tinc!')});
  assert.equal(xat(), 'Ja ho tinc!');
  assert.equal(peticions.length, 1);
  respostes.push({temps: 1000, estat: 429}, {temps: 22000, cos: {choices: [{
    message: {content: null, reasoning: 'Text intern'}, error: {code: 499}, finish_reason: null
  }]}}, {temps: 40000, cos: resposta('Dijous a la tarda.')});
  assert.equal(xat(), 'Dijous a la tarda.');
  assert.deepEqual(peticions.map(p => p.segons), [180, 180, 179, 157]);
});

test('Les recomanacions comparteixen el termini, sense memòria del grup, i conserven les fitxes verificades', () => {
  const {ctx, config, enviar, peticions, respostes} = grup();
  enviar('/afegirmemoria Dada privada');
  ctx.buscarFitxaPeli_ = titol => titol === 'Alien' ? {id: 42, titol, any: 1979} : null;
  respostes.push({temps: 20000, cos: resposta('{"pelis":[]}')},
    {temps: 135000, cos: resposta('{"pelis":[{"titol":"Alien","any":1979}]}')},
    {temps: 25000, cos: resposta('\u200b')});
  const resultat = ctx.calcularRespostaIA_('recomanarpelis', 'Terror espacial', config);
  assert.deepEqual(peticions[0].dades.models, ['meta/muse-ember-1.1:free']);
  assert.match(resultat.text, /Alien \(1979\).*\nhttps:\/\/en.wikipedia.org\/\?curid=42/);
  assert.deepEqual(peticions.map(p => p.segons), [180, 160, 25]);
  assert.doesNotMatch(JSON.stringify(peticions), /Dada privada|veritat de prova/);
});

test('Atura els reintents en arribar als tres minuts i quan es rebutja la clau', () => {
  const {peticions, respostes, xat} = grup();
  respostes.push({temps: 120000, cos: resposta(null)}, {temps: 60000, cos: Error('Temps esgotat')});
  assert.match(xat(), /tres minuts/);
  assert.deepEqual(peticions.map(p => p.segons), [180, 60]);
  respostes.push({estat: 401, cos: {}});
  assert.match(xat(), /clau/);
  assert.equal(peticions.length, 3);
});

test('Si cap model genera text, el xat rep un avís i el generador té una reserva local', () => {
  const {ctx, config, peticions, respostes, xat} = grup();
  for (let i = 0; i < 6; i++) respostes.push({cos: resposta('   ', 'length')});
  assert.match(xat(), /diversos intents/);
  const resultat = ctx.calcularRespostaIA_('generarveritat', 'Projecció', config);
  assert.ok(resultat.generada && resultat.text.length);
  assert.equal(peticions.length, 6);
});
