const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const codi = fs.readFileSync(path.join(__dirname, '..', 'Cumpleanos.gs'), 'utf8');
const tema = 'DEFIB prepara una estrena';
const pal = 'El pal hi ha posat dos euros. Diu que té informació de primera mà.';
const rebut = 'Encara guardem el rebut de «sessió doble». Resulta que vam pagar per fer una porra sobre qui té el pal de la DEFIB. ' + pal;
const nova = 'La impressora demana vacances. Ha presentat la sol·licitud en paper i ara té un embús.';

function grup() {
  const config = {USUARIO_BOT: 'prova', GRUPO: '-42', LIBRO: 'llibre', OPENROUTER_API_KEY: 'prova'};
  const props = {getProperty: k => config[k], getProperties: () => ({...config}),
    setProperty: (k, v) => { config[k] = v; }, setProperties: v => Object.assign(config, v),
    deleteProperty: k => { delete config[k]; }};
  const ctx = vm.createContext({SpreadsheetApp: {openById: () => ({getSheetByName: () => null})}, PropertiesService: {getScriptProperties: () => props},
    LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})}});
  vm.runInContext(codi.replace('const IA_ACTIVA = false;', 'const IA_ACTIVA = true;'), ctx);
  vm.runInContext('Math.random = () => 0.01', ctx);
  const desades = ['Qui té el pal de la DEFIB?'];
  const enviades = [];
  ctx.prepararVeritats_ = () => ({});
  ctx.textosDeVeritats_ = () => [...desades];
  ctx.gestionarVerdad_ = (_, text) => { desades.push(text); return 'Veritat desada!'; };
  ctx.telegram_ = (_, metode, dades) => { assert.equal(metode, 'sendMessage'); enviades.push(dades.text); };
  const generar = () => ctx.calcularRespostaIA_('generarveritat', tema, {...config});
  function enviar(id, fil, resultat, ordre = '/generarveritat ' + tema) {
    if (resultat) config['RESPOSTA_IA_prova_' + id] = JSON.stringify(resultat);
    ctx.responderComando_({text: ordre, is_topic_message: true, message_thread_id: fil}, {...config}, props, id);
    return enviades.at(-1);
  }
  const historial = () => Array.from(ctx.memoriaDeVeritats_(config).textos);
  return {ctx, config, generar, enviar, historial, enviades, desades};
}

test('El model veu bromes sense guardar d’altres temes i té un segon intent si en copia el remat', () => {
  const {ctx, config, generar, enviar, historial, desades} = grup();
  config['ULTIMA_GENERADA/prova/llibre/-42/1'] = rebut;
  config['ULTIMA_GENERADA/prova/llibre/-51/1'] = 'Un altre grup';
  config['ULTIMA_GENERADA/altre/llibre/-42/1'] = 'Un altre bot';
  const peticions = [];
  ctx.consultarModel_ = (_, instruccio, dades) => {
    peticions.push({...dades});
    assert.match(instruccio, /premissa.*remat/u);
    return peticions.length === 1 ? '🚨 EXCLUSIVA! Una pista falsa. ' + pal + ' PASSA-HO!' : nova;
  };
  assert.equal(enviar(1, 2, generar()), nova);
  assert.equal(peticions.length, 2);
  assert.deepEqual(Array.from(peticions[0].generadesRecents), [rebut]);
  assert.ok(peticions[1].propostaDescartada.includes(pal));
  assert.deepEqual(historial(), [nova, rebut]);
  assert.deepEqual(desades, ['Qui té el pal de la DEFIB?']);
  ctx.consultarModel_ = (_, __, dades) => {
    assert.deepEqual(Array.from(dades.generadesRecents), [nova, rebut]);
    return 'El projector ha anat al dentista. Tenia una càries al píxel de baix a la dreta.';
  };
  enviar(2, 3, generar());
  enviar(3, 2, null, '/guardarveritat');
  assert.equal(desades.at(-1), nova);
  ctx.consultarModel_ = (_, __, dades) => { assert.equal(dades.generadesRecents, undefined); return 'Hola!'; };
  ctx.calcularRespostaIA_('chat', 'hola', config);
});

test('Si el model falla, canvia de remat encara que es repeteixi el tema i el sorteig', () => {
  const {ctx, generar, enviar, historial} = grup();
  const error = vm.runInContext('new ErrorTemporalIA("Model ocupat")', ctx);
  ctx.consultarModel_ = () => { throw error; };
  const remats = Array.from(vm.runInContext('ESCENES_DEL_GRUP.map(escena => escena[4])', ctx));
  const vistos = [];
  for (let i = 0; i < 30; i++) {
    const text = enviar(i, 2, generar());
    const remat = remats.find(final => text.endsWith(final));
    assert.ok(remat);
    if (!i) assert.equal(remat, pal);
    assert.ok(!vistos.slice(-12).includes(remat), 'Ha repetit el remat del pal o una altra escena recent');
    assert.doesNotMatch(text, /guardem el rebut/);
    vistos.push(remat);
  }
  assert.equal(historial().length, 12);
});

test('Dues peticions simultànies i un reintent de Telegram només recorden el que s’ha publicat', () => {
  const {ctx, generar, enviar, historial, enviades, config} = grup();
  ctx.consultarModel_ = () => nova;
  const primera = generar(), segona = generar();
  assert.deepEqual(historial(), []);
  enviar(1, 1, primera);
  const telegram = ctx.telegram_;
  ctx.telegram_ = () => { throw Object.assign(Error('Temporalment inaccessible'), {codigo: 503}); };
  assert.throws(() => enviar(2, 2, segona), /inaccessible/);
  assert.deepEqual(historial(), [nova]);
  ctx.telegram_ = telegram;
  const alternativa = enviar(2, 2);
  assert.notEqual(alternativa, nova);
  assert.deepEqual(historial(), [alternativa, nova]);
  enviar(2, 2);
  assert.equal(enviades.length, 2);
  const llegides = [];
  ctx.consultarModel_ = (_, __, dades) => { llegides.push(dades); return nova; };
  const reserva = generar();
  assert.equal(llegides.length, 2);
  assert.ok(reserva.generada);
  assert.notEqual(reserva.text, nova);
  assert.notEqual(reserva.text, alternativa);
  assert.deepEqual(Array.from(ctx.memoriaDeVeritats_({...config, GRUPO: '-51'}).textos), []);
});

test('Dos treballadors de la cua resolen el mateix tema alhora sense publicar el mateix acudit', () => {
  const {ctx, config, historial, enviades} = grup();
  config.COMANDOS_DESDE = '1';
  for (const id of [1, 2]) {
    config['TG_PENDIENTE_prova_' + id] = JSON.stringify({id, bot: 'prova', partes: 1,
      mensaje: {text: '/generarveritat ' + tema, chat: {id: -42}, date: id}});
  }
  let consultes = 0;
  ctx.consultarModel_ = () => {
    if (++consultes === 1) ctx.processarCuaIA_();
    return nova;
  };
  ctx.processarCuaIA_();
  assert.equal(consultes, 2);
  assert.equal(enviades[0], nova);
  assert.equal(new Set(enviades).size, 2);
  assert.deepEqual(historial(), [...enviades].reverse());
  assert.ok(!Object.keys(config).some(k => k.startsWith('TG_PENDIENTE_') || k.startsWith('RESPOSTA_IA_')));
});
