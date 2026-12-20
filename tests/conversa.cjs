const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const codi = fs.readFileSync(path.join(__dirname, '..', 'Cumpleanos.gs'), 'utf8');

function fullDeFrases(nom) {
  const files = [], marques = new Map();
  return {
    files, getName: () => nom, getLastRow: () => files.length, getMaxRows: () => 1000,
    setFrozenRows() {}, setColumnWidth() {},
    getRange(fila, col, n = 1) {
      if (typeof fila === 'string') {
        const entrada = files[Number(fila.split(':')[0]) - 1];
        return {addDeveloperMetadata: clau => marques.set(entrada, clau)};
      }
      assert.equal(col, 1);
      return {
        getValue: () => files[fila - 1][0],
        getDisplayValue: () => files[fila - 1][0],
        getDisplayValues: () => files.slice(fila - 1, fila - 1 + n),
        setValue(valor) { assert.equal(fila, 1); files[0] = [valor]; },
        setRichTextValue(valor) { files[fila - 1] = [valor.text]; }
      };
    },
    createDeveloperMetadataFinder: () => ({withKey: clau => ({
      find: () => [...marques].filter(([, k]) => k === clau).map(([fila]) => ({
        getLocation: () => ({getRow: () => ({getRow: () => files.indexOf(fila) + 1})}),
        remove: () => marques.delete(fila)
      }))
    })}),
    deleteRow(fila) { marques.delete(files[fila - 1]); files.splice(fila - 1, 1); }
  };
}

function grup(mode, ambIA = true, executarCua = ambIA) {
  const config = {GRUPO: '-42', LIBRO: 'llibre', USUARIO_BOT: 'prova_bot', TOKEN: '17:prova',
    OPENROUTER_API_KEY: 'prova', COMANDOS_DESDE: '1', RAPIDO_CLAVE: 'ruta'};
  const props = {getProperty: k => config[k], getProperties: () => ({...config}),
    setProperty: (k, v) => { config[k] = v; }, setProperties: v => Object.assign(config, v),
    deleteProperty: k => { delete config[k]; }};
  const files = [], consultes = [], enviats = [], avisos = [], activadors = [];
  let ocupat = false;
  const lock = {
    waitLock() { assert.equal(ocupat, false); ocupat = true; },
    tryLock() { this.waitLock(); return true; },
    releaseLock() { assert.equal(ocupat, true); ocupat = false; }
  };
  const full = {
    getLastRow: () => files.length, getMaxRows: () => 1000, setFrozenRows() {}, setColumnWidth() {}, setColumnWidths() {},
    getRange(fila, col, n, ample) {
      return {
        getDisplayValues: () => files.slice(fila - 1, fila - 1 + n).map(f => f.slice(col - 1, col - 1 + ample)),
        setValues(v) { assert.equal(fila, 1); files[0] = Array.from(v[0]); },
        setRichTextValues(v) { files[fila - 1] = Array.from(v[0], valor => valor.text); }
      };
    }
  };
  const nom = 'Missatges i queries al bot';
  const reculls = new Map();
  const llibre = {
    getSheetByName: titol => titol === nom && files.length ? full : reculls.get(titol),
    insertSheet(titol) {
      if (titol === nom) return full;
      assert.ok(!reculls.has(titol));
      reculls.set(titol, fullDeFrases(titol));
      return reculls.get(titol);
    }
  };
  const ctx = vm.createContext({
    PropertiesService: {getScriptProperties: () => props},
    LockService: {getScriptLock: () => lock},
    ScriptApp: {getProjectTriggers: () => [], newTrigger: nom => ({
      timeBased() { return this; }, after() { return this; }, create() { activadors.push(nom); }
    })},
    SpreadsheetApp: {openById: () => llibre, flush() {},
      newRichTextValue: () => ({setText: text => ({build: () => ({text})})})},
    Utilities: {DigestAlgorithm: {SHA_256: 'sha256'}, formatDate: d => d.toISOString(),
      computeDigest: (alg, text) => crypto.createHash(alg).update(text).digest(),
      base64EncodeWebSafe: resum => resum.toString('base64url')},
    HtmlService: {createHtmlOutput: s => s}, console: {warn: (...args) => avisos.push(args)}
  });
  vm.runInContext(ambIA ? codi.replace('const IA_ACTIVA = false;', 'const IA_ACTIVA = true;') : codi, ctx);
  ctx.esActivador_ = () => true;
  ctx.actualitzarFullVinculat_ = ctx.publicarVeritatDiaria_ = ctx.felicitarSiToca_ = () => {};
  let actual, id = 100, resposta, fallar = false;
  const bot = {id: 17, is_bot: true};
  ctx.consultarModel_ = (_, instruccio, dades) => {
    consultes.push(JSON.parse(JSON.stringify(dades)));
    return resposta;
  };
  ctx.telegram_ = (_, metode, dades) => {
    if (metode === 'getUpdates') return [actual];
    assert.equal(metode, 'sendMessage');
    if (fallar) { fallar = false; throw Error('Telegram temporalment inaccessible'); }
    const publicat = {...dades, message_id: ++id, from: bot, chat: {id: -42}, is_topic_message: !!dades.message_thread_id};
    enviats.push(publicat);
    return publicat;
  };
  function lliurar() {
    if (mode === 'consulta') ctx.llegirTelegram_({...config}, props);
    else ctx.doPost({parameter: {tg: 'ruta'}, postData: {contents: JSON.stringify(actual)}});
    if (executarCua) ctx.processarCuaIA_();
    return enviats.at(-1);
  }
  function dir(text, sortida, opcions = {}) {
    actual = {update_id: ++id, message: {chat: {id: -42}, from: {id: 901}, message_id: id, date: id,
      is_topic_message: true, message_thread_id: 7, text, ...opcions}};
    resposta = sortida;
    return lliurar();
  }
  return {ctx, config, dir, lliurar, files, reculls, consultes, enviats, avisos, activadors, bot, tall: () => { fallar = true; }};
}

for (const mode of ['webhook', 'consulta']) {
  test('/afegirveritat desa el text citat o la frase explícita en mode ' + mode, () => {
    const {dir, files, bot, lliurar, config, reculls} = grup(mode, false);
    const veritats = () => reculls.get('Veritats').files.slice(1).map(([text]) => text);
    const citat = {chat: {id: -42}, message_id: 18, from: {id: 902}, text: 'Una sessió\namb crispetes 🍿'};
    const desada = dir('/afegirveritat', '', {reply_to_message: citat});
    assert.match(desada.text, /Veritat desada/);
    assert.equal(files[1][2], '/afegirveritat');
    lliurar();
    assert.deepEqual(veritats(), [citat.text]);
    assert.match(dir('/afegirveritat', '', {reply_to_message: citat}).text, /ja és a la llista/);
    dir('/afegirveritat Una altra frase', '', {reply_to_message: citat});
    dir('/afegirveritat Sense cita', '');
    dir('/afegirveritat@Prova_Bot', '', {reply_to_message: {chat: citat.chat, caption: 'Peu de foto'}});
    const llarga = '=Una pel·lícula ' + '🎬'.repeat(2500);
    dir('/afegirveritat', '', {reply_to_message: {...citat, from: bot, text: llarga}});
    assert.deepEqual(veritats(), [citat.text, 'Una altra frase', 'Sense cita', 'Peu de foto', llarga]);
    assert.ok(!Object.keys(config).some(k => /^(TEXTO_|TG_PENDIENTE_)/.test(k)));
    assert.doesNotMatch(JSON.stringify(files), /crispetes|Peu de foto|🎬/);
  });

  test('/afegirveritat demana una frase si no hi ha text per desar en mode ' + mode, () => {
    const {dir} = grup(mode, false);
    for (const resposta of [undefined, {chat: {id: -42}, sticker: {}}, {chat: {id: -43}, text: 'Un altre grup'}]) {
      assert.match(dir('/afegirveritat', '', {reply_to_message: resposta}).text, /respon.*missatge/i);
    }
  });

  test('Les ordres d’afegir dubtes i mentides accepten el text citat dins del mateix tema en mode ' + mode, () => {
    const {dir, files, reculls} = grup(mode, false);
    const citat = {chat: {id: -42}, message_id: 18, from: {id: 902}, is_topic_message: true,
      message_thread_id: 7, text: 'On és el projector?'};
    dir('/afegirdubte', '', {reply_to_message: citat});
    dir('/afegirmentida@Prova_Bot', '', {reply_to_message: {...citat, text: '', caption: 'El tenim a mà.'}});
    dir('/afegirdubte Una altra pregunta?', '', {reply_to_message: citat});
    dir('/afegirmentida', '', {reply_to_message: {...citat, message_thread_id: 8}});
    dir('/mentida', '', {reply_to_message: citat});
    assert.deepEqual(reculls.get('Dubtes').files, [['Dubte'], [citat.text], ['Una altra pregunta?']]);
    assert.deepEqual(reculls.get('Mentides').files, [['Mentida'], ['El tenim a mà.']]);
    assert.equal(files[1][2], '/afegirdubte');
    assert.equal(files[2][2], '/afegirmentida@Prova_Bot');
  });

  test('Els dubtes i les mentides només es desen amb les ordres d’afegir en mode ' + mode, () => {
    const {ctx, dir, reculls, consultes, activadors, avisos} = grup(mode);
    for (const [ordre, nom, cap, frase] of [
      ['dubte', 'Dubtes', 'Dubte', 'Qui té el cable HDMI?'],
      ['mentida', 'Mentides', 'Mentida', 'Sempre comencem puntuals.']
    ]) {
      assert.ok(dir('/' + ordre + ' No ho desis').text.includes('/afegir' + ordre));
      assert.ok(dir('/afegir' + ordre).text.includes('/afegir' + ordre));
      assert.ok(!reculls.has(nom));
      assert.match(dir('/' + ordre).text, /Encara no hi ha cap/);
      assert.deepEqual(reculls.get(nom).files, [[cap]]);
      const resposta = dir('/afegir' + ordre + '@prova_bot ' + frase);
      assert.equal(resposta.message_thread_id, 7);
      assert.match(resposta.text, /desat|desada/);
      assert.match(dir('/afegir' + ordre + ' ' + frase.toUpperCase()).text, /ja és a la llista/);
      dir('/' + ordre + ' No ho desis');
      dir('/afegir' + ordre + ' =1+1');
      assert.deepEqual(reculls.get(nom).files, [[cap], [frase], ['=1+1']]);
      vm.runInContext('Math.random = () => 0', ctx);
      assert.equal(dir('/' + ordre + '@prova_bot').text, frase);
      vm.runInContext('Math.random = () => 0.99', ctx);
      assert.equal(dir('/' + ordre).text, '=1+1');
    }
    assert.deepEqual([...reculls.keys()], ['Dubtes', 'Mentides']);
    assert.deepEqual(consultes, []);
    assert.deepEqual(activadors, []);
    assert.deepEqual(avisos, []);
  });

  test('El text exacte i el límit d’eliminacions són independents per recull en mode ' + mode, () => {
    const {dir, config, reculls, avisos} = grup(mode, false);
    const frase = 'És avui? 🎬';
    const ordres = ['dubte', 'mentida', 'veritat'];
    for (const ordre of ordres) {
      dir('/afegir' + ordre + ' ' + frase);
      dir('/afegir' + ordre + ' Segona frase');
    }
    for (const ordre of ordres) {
      const baixa = '/eliminar' + ordre;
      assert.ok(dir(baixa).text.includes(baixa));
      assert.match(dir(baixa + ' És avui?').text, /Conserves el torn/);
      assert.match(dir(baixa + '@prova_bot ' + frase).text, /Ja no sortirà/);
      assert.equal(dir('/' + ordre).text, 'Segona frase');
      assert.match(dir(baixa + ' Segona frase').text, /Hi pots tornar/);
      assert.match(dir(baixa + ' Segona frase', '', {from: {id: 902}}).text, /Ja no sortirà/);
      assert.match(dir('/' + ordre).text, /Encara no hi ha cap/);
    }
    assert.deepEqual(reculls.get('Dubtes').files, [['Dubte']]);
    assert.deepEqual(reculls.get('Mentides').files, [['Mentida']]);
    assert.deepEqual(reculls.get('Veritats').files, [['Veritat']]);
    assert.ok(!Object.keys(config).some(k => k.startsWith('BAIXA_')));
    assert.deepEqual(avisos, []);
  });

  test('Reintentar una eliminació no esborra el dubte que es torna a afegir en mode ' + mode, () => {
    const {ctx, config, dir, lliurar, tall, reculls, enviats} = grup(mode, false);
    dir('/afegirdubte On és la clau?');
    tall();
    const eliminar = () => dir('/eliminardubte On és la clau?');
    if (mode === 'consulta') assert.throws(eliminar, /Telegram/);
    else eliminar();
    assert.deepEqual(reculls.get('Dubtes').files, [['Dubte']]);
    ctx.gestionarRecull_('afegirdubte', 'On és la clau?', config.LIBRO);
    lliurar();
    assert.match(enviats.at(-1).text, /Dubte eliminat/);
    assert.equal(dir('/dubte').text, 'On és la clau?');
    assert.ok(!Object.keys(config).some(k => k.startsWith('BAIXA_')));
  });

  for (const ambIA of [false, true]) {
    test('Citar el bot sense cridar-lo queda fora del xat i de l’historial en mode ' + mode +
      (ambIA ? ' amb IA' : ' sense IA'), () => {
      const {dir, bot, config, enviats, consultes, activadors, files} = grup(mode, ambIA);
      const citat = {from: bot, chat: {id: -42}, message_id: 18, is_topic_message: true,
        message_thread_id: 7, text: 'Una resposta del bot.'};
      dir('I quantes en comprem?', 'No ha de contestar', {reply_to_message: citat});
      dir('@altre_bot, hola', 'No ha de contestar', {reply_to_message: citat});
      assert.deepEqual(enviats, []);
      assert.deepEqual(consultes, []);
      assert.deepEqual(activadors, []);
      assert.deepEqual(files, []);
      assert.ok(!Object.keys(config).some(k => k.startsWith('TG_PENDIENTE_')));
    });
  }

  test('Mode local, /chat amb cita i desament del torn en mode ' + mode, () => {
    const {ctx, config, dir, files, reculls, consultes, enviats, activadors, lliurar} = grup(mode, false);
    vm.runInContext('Math.random = () => { throw Error("No s’espera atzar"); }', ctx);
    config.RESPOSTA_IA_prova_bot_101 = JSON.stringify({text: 'Resposta del model anterior'});
    const missatge = dir('/chat Qui té el pal de la DEFIB?', '');
    assert.doesNotMatch(missatge.text, /model anterior/);
    const resposta = dir('/chat Botinho, quantes pizzes per a 12?', '', {reply_to_message: missatge});
    assert.match(resposta.text, /5\./);
    const broma = dir('/generarveritat HDMI', '');
    assert.match(broma.text, /HDMI/);
    assert.equal(files[3][3], broma.text);
    assert.equal(config['ULTIMA_GENERADA/prova_bot/llibre/-42/7'], broma.text);
    lliurar();
    dir('/guardarveritat', '');
    assert.deepEqual(reculls.get('Veritats').files, [['Veritat'], [broma.text]]);
    assert.equal(enviats.length, 4);
    assert.equal(consultes.length, 0);
    assert.deepEqual(activadors, []);
    assert.ok(!Object.keys(config).some(k => /^(TG_PENDIENTE_|RESPOSTA_IA_)/.test(k)));
  });

  test('Amb IA activa, el model només treballa a la cua en mode ' + mode, () => {
    const {ctx, config, dir, consultes, enviats, activadors} = grup(mode, true, false);
    dir('/chat Hola', 'Bon dia!');
    assert.equal(enviats.length, 0);
    assert.equal(consultes.length, 0);
    assert.equal(ctx.feinesIA_(config).length, 1);
    assert.deepEqual(activadors, mode === 'webhook' ? ['processarCuaIA_'] : []);
    ctx.processarCuaIA_();
    assert.equal(enviats[0].text, 'Bon dia!');
    assert.equal(consultes.length, 1);
  });

  test('Conversa de tot el tema i /chat en un fil anterior en mode ' + mode, () => {
    const {dir, consultes, files, avisos, lliurar, enviats} = grup(mode);
    const primer = dir('/chat Què portem al sopar de Nadal?', 'La pipsa!');
    assert.equal(primer.reply_parameters.message_id, 101);
    assert.equal(primer.message_thread_id, 7);
    assert.equal(files.length, 2);
    assert.deepEqual(files[1].slice(2, 5), ['/chat Què portem al sopar de Nadal?', 'La pipsa!', 'chat']);
    dir('/chat Qui porta el projector?', 'El duc jo.', {from: {id: 902}});
    assert.equal(consultes[1].historial[0].resposta, 'La pipsa!');
    assert.notEqual(consultes[1].historial[0].autor, 'qui pregunta ara');
    dir('/chat Un altre tema', 'Resposta secreta', {message_thread_id: 8});
    assert.deepEqual(consultes[2].historial, []);
    const segon = dir('/chat I quantes en comprem?', 'Dues.', {reply_to_message: primer});
    assert.equal(consultes[3].pregunta, 'I quantes en comprem?');
    assert.deepEqual(consultes[3].fil, [{autor: 'qui pregunta ara', consulta: files[1][2], resposta: 'La pipsa!'}]);
    assert.deepEqual(consultes[3].historial.map(t => t.resposta), ['El duc jo.']);
    assert.equal(files[4][2], '/chat I quantes en comprem?');
    assert.equal(files[4][10], String(primer.message_id));
    dir('/chat@prova_bot I de què?', 'De formatge.', {reply_to_message: segon, from: {id: 903}});
    assert.deepEqual(consultes[4].fil.map(t => t.resposta), ['La pipsa!', 'Dues.']);
    assert.doesNotMatch(JSON.stringify(consultes), /901|902|903|Resposta secreta|17:prova/);
    lliurar();
    assert.equal(consultes.length, 5);
    assert.equal(enviats.length, 5);
    assert.equal(files.length, 6);
    assert.deepEqual(avisos, []);
  });

  test('Ignora converses alienes i manté les ordres explícites en mode ' + mode, () => {
    const {dir, consultes, files, bot, avisos} = grup(mode);
    const vell = {from: bot, chat: {id: -42}, message_id: 18, text: 'Una resposta antiga.'};
    const privat = {...vell, from: {id: 45}, text: 'Missatge privat'};
    dir('Missatge normal');
    dir('Resposta entre persones', '', {reply_to_message: privat});
    dir('Resposta a un altre bot', '', {reply_to_message: {...vell, from: {is_bot: true, id: 21}}});
    dir('Resposta en un altre tema', '', {reply_to_message: {...vell, is_topic_message: true, message_thread_id: 8}});
    dir('Resposta en un altre grup', '', {chat: {id: -43}, reply_to_message: vell});
    dir('Bucle', '', {from: bot, reply_to_message: vell});
    dir('/chat@un_altre_bot ep', '', {reply_to_message: vell});
    assert.equal(files.length, 0);
    dir('/saluda', '', {reply_to_message: vell});
    assert.equal(consultes.length, 0);
    assert.match(files[1][3], /Hola/);
    dir('@prova_bot I això?', '=És una prova.', {reply_to_message: vell});
    assert.equal(consultes[0].pregunta, 'I això?');
    assert.deepEqual(consultes[0].fil, [{resposta: vell.text}]);
    assert.deepEqual(files[2].slice(2, 4), ['@prova_bot I això?', '=És una prova.']);
    dir('@Prova_Bot, hola', 'Hola!', {reply_to_message: privat});
    assert.equal(consultes[1].pregunta, 'hola');
    assert.equal(consultes[1].historial.length, 1);
    assert.doesNotMatch(JSON.stringify([consultes, files]), /Missatge privat|Missatge normal/);
    assert.deepEqual(avisos, []);
  });
}

test('Sense clau, dues veritats del mateix lot avancen el torn dins la consulta periòdica', () => {
  const {ctx, config, enviats, activadors, consultes} = grup('consulta');
  delete config.OPENROUTER_API_KEY;
  delete config.RAPIDO_CLAVE;
  const telegram = ctx.telegram_;
  ctx.telegram_ = (token, metode, dades) => metode === 'getUpdates'
    ? [11, 12].map(id => ({update_id: id, message: {chat: {id: -42}, message_id: id, date: id,
      from: {id: 901}, text: '/generarveritat HDMI'}}))
    : telegram(token, metode, dades);
  const torns = [];
  const generar = ctx.veritatLocal_;
  ctx.veritatLocal_ = (...args) => { torns.push(args[4].torn); return generar(...args); };
  ctx.leerComandos({});
  assert.deepEqual(torns, [0, 1]);
  assert.equal(enviats.length, 2);
  assert.notEqual(enviats[0].text, enviats[1].text);
  assert.deepEqual(activadors, []);
  assert.deepEqual(consultes, []);
});

test('Un reintent local recupera la resposta sense tornar-la a calcular ni activar la cua', () => {
  const {ctx, config, dir, lliurar, enviats, activadors, files, tall} = grup('webhook', false);
  const calcular = ctx.calcularRespostaIA_;
  let calculs = 0;
  ctx.calcularRespostaIA_ = (...args) => { calculs++; return calcular(...args); };
  tall();
  dir('/generarveritat HDMI');
  const pendent = JSON.parse(config.RESPOSTA_IA_prova_bot_101);
  assert.ok(pendent.local);
  assert.equal(enviats.length, 0);
  assert.equal(files.length, 0);
  ctx.leerComandos({});
  lliurar();
  assert.equal(calculs, 1);
  assert.equal(enviats.length, 1);
  assert.equal(files[1][3], pendent.text);
  assert.equal(config['ULTIMA_GENERADA/prova_bot/llibre/-42/7'], pendent.text);
  assert.deepEqual(activadors, []);
});

test('El catàleg en segon pla no reté el xat local', () => {
  const {ctx, dir, enviats, activadors} = grup('webhook', false);
  ctx.sortejarCataleg_ = () => 'Alien';
  dir('/recomanarpelis genere:terror');
  assert.equal(enviats.length, 0);
  dir('@prova_bot, quant fa 3 + 5?');
  assert.match(enviats[0].text, /8/);
  assert.deepEqual(activadors, ['processarCuaIA_']);
  ctx.processarCuaIA_();
  assert.equal(enviats[1].text, 'Alien');
});

test('Un error de Telegram no afegeix torns ficticis ni repeteix la consulta en reintentar', () => {
  const {ctx, dir, consultes, files, tall} = grup('webhook');
  tall();
  const pregunta = 'Test '.repeat(410);
  assert.throws(() => dir('/chat ' + pregunta, 'Fet!'), /Telegram/);
  assert.equal(files.length, 0);
  ctx.processarCuaIA_();
  assert.equal(consultes.length, 1);
  assert.equal(files.length, 2);
  assert.equal(files[1][2], '/chat ' + pregunta.trim());
});

for (const despres of [false, true]) {
  test('Recupera un error del full ' + (despres ? 'després' : 'abans') + ' d’escriure sense duplicar res', () => {
    const {ctx, config, dir, files, enviats, consultes} = grup('webhook');
    const escriure = ctx.escriureRegistre_;
    ctx.escriureRegistre_ = (...args) => {
      if (despres) escriure(...args);
      throw Error('Interrupció');
    };
    const pregunta = '/chat ' + '🎬'.repeat(1980);
    dir(pregunta, 'Un cinefòrum ben llarg!');
    assert.ok(Object.keys(config).some(k => k.startsWith('MISSATGE_PENDENT/')));
    assert.ok(Object.values(config).every(valor => Buffer.byteLength(valor) <= 9000));
    ctx.escriureRegistre_ = escriure;
    ctx.leerComandos({});
    ctx.leerComandos({});
    assert.equal(files.length, 2);
    assert.equal(files[1][2], pregunta);
    assert.equal(enviats.length, 1);
    assert.equal(consultes.length, 1);
    assert.ok(!Object.keys(config).some(k => k.includes('MISSATGE_PENDENT/')));
  });
}

test('Recupera un fil antic i coincidències rellevants encara que se superi el context', () => {
  const {dir, files, consultes} = grup('consulta');
  const antic = dir('/chat Sessió de cinema', 'El projector és a la sala.');
  dir('/chat Crispetes', 'Són salades.');
  for (let i = 0; i < 30; i++) dir('/chat Altres coses', 'A'.repeat(1500));
  dir('/chat També hi ha crispetes?', 'Sí!', {reply_to_message: antic});
  const {fil, historial} = consultes.at(-1);
  assert.equal(files.length, 34);
  assert.equal(fil[0].resposta, antic.text);
  assert.ok(historial.some(t => t.resposta === 'Són salades.'));
  assert.ok(historial.length < 31);
});

test('En un grup sense temes, el generador comparteix la conversa del grup i ignora altres bots i grups', () => {
  const {dir, files, consultes} = grup('consulta');
  const general = {is_topic_message: false, message_thread_id: undefined};
  const primer = dir('/chat Quan és el cinefòrum?', 'Divendres.', general);
  const altreGrup = [...files[1]], altreBot = [...files[1]];
  altreGrup[5] = '-77';
  altreBot[6] = '21';
  altreGrup[3] = altreBot[3] = 'Dada aliena';
  files.push(altreGrup, altreBot);
  dir('/generarveritat sobre aquest dia', 'El divendres ha demanat festa per assistir al cinefòrum.',
    {...general, from: {id: 910}, message_thread_id: primer.message_id, reply_to_message: primer});
  assert.equal(consultes[1].fil[0].resposta, 'Divendres.');
  assert.deepEqual(consultes[1].historial, []);
  assert.equal(files.at(-1)[7], '0');
});
