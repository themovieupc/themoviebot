const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const zlib = require('node:zlib');
const arrel = path.join(__dirname, '..');
const codi = fs.readFileSync(path.join(arrel, 'Cumpleanos.gs'), 'utf8');

function bot(veritats = [], memoria = []) {
  const xarxa = [];
  const config = {GRUPO: '-42', USUARIO_BOT: 'prova', TOKEN: '17:prova', LIBRO: 'llibre', OPENROUTER_API_KEY: 'no-s-ha-de-fer-servir'};
  const ctx = vm.createContext({
    SpreadsheetApp: {openById: () => ({getSheetByName: () => null})},
    LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
    UrlFetchApp: {fetch(url) {
      xarxa.push(url);
      const n = /\/cataleg\/(\d\d\.tsv\.gz)$/.exec(url);
      assert.ok(n);
      const data = fs.readFileSync(path.join(arrel, 'cataleg', n[1]));
      return {getContent: () => data, getResponseCode: () => 200};
    }},
    Utilities: {DigestAlgorithm: {SHA_256: 'sha256'}, computeDigest: (alg, data) =>
      Array.from(new Int8Array(crypto.createHash(alg).update(data).digest())),
      newBlob: dades => dades, ungzip: dades => ({getDataAsString: () => zlib.gunzipSync(dades).toString()})},
    console: {warn() {}}
  });
  vm.runInContext(codi, ctx);
  ctx.prepararVeritats_ = () => ({});
  ctx.textosDeVeritats_ = () => veritats;
  ctx.llegirMemoria_ = () => memoria;
  const dir = (ordre, pregunta, m) => ctx.calcularRespostaIA_(ordre, pregunta, config, m);
  return {ctx, config, dir, xarxa};
}

test('El mode local és el predeterminat i no engega cap model amb una clau existent', () => {
  const {ctx, dir, xarxa} = bot(['El projector porta ulleres.'], ['La clau de la sala és a la capsa groga.']);
  assert.equal(vm.runInContext('IA_ACTIVA', ctx), false);
  assert.match(vm.runInContext('GUIA_DEL_BOT', ctx), /IA desactivada/);
  assert.throws(() => ctx.consultarModel_('', '', {}), /desactivada/);
  assert.throws(() => ctx.cridarOpenRouter_('', {}), /desactivada/);
  vm.runInContext('Math.random = () => { throw Error("Atzar prohibit"); }', ctx);
  assert.match(dir('chat', 'On és la clau de la sala?').text, /capsa groga/);
  assert.match(dir('chat', 'Com desactivo la IA?').text, /IA|OpenRouter/);
  assert.match(dir('chat', 'Quant és 3 x 15?').text, /45/);
  assert.match(dir('chat', 'Qui té el pal de la DEFIB?').text, /pal|motxilla/);
  assert.match(dir('chat', 'Botinho').text, /micro|font|sentiu/);
  ctx.conversaDelTema_ = () => ({fil: [{consulta: 'Sopar de Nadal', resposta: 'Pipsa!'}]});
  assert.match(dir('chat', 'I quantes en comprem per a 12?', {message_id: 44}).text, /5\./);
  assert.ok(dir('generarveritat', 'HDMI').generada);
  assert.deepEqual(xarxa, []);
});

test('El generador local és reproduïble, evita els últims remats i admet temes nous', () => {
  const {ctx} = bot();
  vm.runInContext('Math.random = () => { throw Error("Atzar prohibit"); }', ctx);
  const recents = [];
  const corpus = ['Hem perdut el projector', 'El cable HDMI el té el projector', 'La nevera està sola'];
  for (let torn = 0; torn < 55; torn++) {
    const generar = () => ctx.veritatLocal_('HDMI', corpus, [], {}, {torn, textos: recents});
    const frase = generar();
    assert.equal(frase, generar());
    assert.match(frase, /HDMI/);
    assert.ok(!ctx.veritatRepetida_(frase, recents, 'HDMI'), frase);
    recents.unshift(frase);
    recents.length = Math.min(12, recents.length);
  }
  assert.match(ctx.veritatLocal_('els pingüins del rectorat', corpus, [], {}, {torn: 2, textos: []}), /pingüins del rectorat/);
  assert.match(ctx.veritatLocal_('sala verda', ['A la sala verda tenim el soldador'], [], {}, {torn: 0, textos: []}), /soldador/);
});

test('Catàleg íntegre, sense duplicats primaris i amb àlies localitzables', () => {
  const {ctx, xarxa} = bot();
  const ids = new Set(), generes = new Set();
  for (let lot = 0; lot < 16; lot++) {
    const linies = ctx.carregarLotPelis_(lot).split('\n');
    for (const linia of linies) {
      const parts = linia.split('\t');
      assert.equal(parts.length, 9);
      assert.match(parts[0], /^\*?Q\d+$/);
      assert.match(parts[1], /^\d{4}$/);
      if (linia[0] === '*') continue;
      assert.equal(ctx.lotPeli_(parts[2].split('|')[0]), lot);
      assert.ok(!ids.has(parts[0]));
      ids.add(parts[0]);
      parts[3].split('|').filter(Boolean).forEach(g => generes.add(g));
    }
  }
  assert.equal(xarxa.length, 16);
  assert.ok(ids.size >= 230000);
  assert.deepEqual([...generes].sort(), Array.from(vm.runInContext('GENERES_CATALEG', ctx)).sort());
});

test('Any, dècada, cerca per títol i filtres combinats amb accents, durada i exclusions', () => {
  const {ctx, dir, xarxa} = bot();
  const f = ctx.filtresPelis_('gènere:animació,fantasia sense:terror país:Japó idioma:japonès director:Hayao Miyazaki dècada:2000 minuts:90-130');
  assert.equal(f.des, 2000);
  assert.equal(f.fins, 2009);
  const dades = ctx.carregarLotPelis_(ctx.lotPeli_('Spirited Away')).split('\n');
  const p = ctx.llegirPeli_(dades.find(l => l.startsWith('Q155653\t')));
  assert.ok(ctx.concordaPeli_(p, f));
  for (const filtre of ['any:1999', 'decada:90', 'sense:animació', 'pais:França', 'max:90', 'min:180', 'director:Nolan']) {
    assert.ok(!ctx.concordaPeli_(p, ctx.filtresPelis_(filtre)));
  }
  for (const filtre of ['any:2001', 'any:1999-2002', 'anys 2000', 'títol:Chihiro', 'gènere:anime|terror', 'director:Miyazaki']) {
    assert.ok(ctx.concordaPeli_(p, ctx.filtresPelis_(filtre)));
  }
  const recomana = text => dir('recomanarpelis', text).text;
  assert.match(recomana('ajuda'), /any:1999/);
  assert.match(recomana('generes'), /ciència-ficció/);
  assert.match(recomana('any:2005-1999'), /Revisa/);
  assert.match(recomana('genere:inexistent'), /No reconec/);
  const fix = 'genere:terror decada:80 ordre:fix';
  const primera = recomana(fix);
  assert.equal(primera, recomana(fix));
  assert.equal(primera.match(/\(198\d\)/g).length, 3);
  assert.doesNotMatch(primera, /parcial/);
  const referencia = recomana('com:El viatge de Chihiro ordre:fix');
  assert.match(referencia, /Coincideix amb Spirited Away/);
  assert.doesNotMatch(referencia, /wiki\/Q155653\b/);
  assert.ok(xarxa.every(url => /^https:\/\/raw\.githubusercontent\.com\/themovieupc\/themoviebot\/main\/cataleg\/\d\d\.tsv\.gz$/.test(url)));
});

test('Sense arguments hi ha sorteig i una còpia alterada només permet usar la reserva local', () => {
  const {ctx, dir, xarxa} = bot();
  const resultats = new Set();
  for (const n of [0.2, 0.6, 0.8]) {
    vm.runInContext('Math.random = () => ' + n, ctx);
    const resposta = dir('recomanarpelis', '').text;
    assert.equal(new Set(resposta.match(/wiki\/Q\d+/g)).size, 3);
    resultats.add(resposta);
  }
  assert.ok(resultats.size > 1);
  assert.equal(xarxa.length, 3);
  ctx.UrlFetchApp.fetch = () => ({getContent: () => Buffer.from('alterat'), getResponseCode: () => 200});
  const reserva = dir('recomanarpelis', '').text;
  assert.match(reserva, /parcial/);
  assert.equal(reserva.match(/wiki\/Q\d+/g).length, 3);
});
