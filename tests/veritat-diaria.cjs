const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const codi = fs.readFileSync(path.join(__dirname, '..', 'Cumpleanos.gs'), 'utf8');
const comiat = 'Avui és la última veritat del dia🥀';

function bot(activa = false) {
  const config = {GRUPO: '-42', LIBRO: 'llibre', TOKEN: '17:prova'};
  const props = {
    setProperty(k, v) { config[k] = v; },
    deleteProperty(k) { delete config[k]; }
  };
  const enviats = [], arxivades = [], cua = ['Primera pendent', 'Segona pendent'];
  const ctx = vm.createContext({
    Utilities: {
      formatDate(ara, zona, format) {
        assert.equal(zona, 'Europe/Madrid');
        const opcions = format === 'H' ? {hour: 'numeric', hourCycle: 'h23'} : {dateStyle: 'short'};
        return new Intl.DateTimeFormat('sv-SE', {timeZone: zona, ...opcions}).format(ara);
      },
      getUuid: () => 'id',
      newBlob: s => ({getBytes: () => Buffer.from(s)})
    },
    SpreadsheetApp: {openById: () => ({}), flush() {}}
  });
  vm.runInContext(activa ? codi.replace('const VERITAT_DIARIA_ACTIVA = false;', 'const VERITAT_DIARIA_ACTIVA = true;') : codi, ctx);
  ctx.prepararPendents_ = () => ({
    primera: () => cua.length ? {frase: cua[0]} : null,
    reservar() {},
    desencuar() { cua.shift(); }
  });
  ctx.prepararVeritats_ = () => ({});
  ctx.inventarVeritat_ = () => 'Inventada';
  ctx.gestionarRecull_ = (_, frase) => arxivades.push(frase);
  ctx.telegram_ = (_, metode, dades) => {
    assert.equal(metode, 'sendMessage');
    assert.equal(dades.chat_id, config.GRUPO);
    enviats.push(dades.text);
    return {message_id: enviats.length};
  };
  const publicar = instant => ctx.publicarVeritatDiaria_(props, {...config}, new Date(instant));
  return {ctx, config, publicar, enviats, arxivades, cua};
}

test('Amb la publicació desactivada només surt el comiat, una vegada i a partir de les 12 h de Barcelona', () => {
  const {ctx, publicar, enviats, config} = bot();
  ctx.SpreadsheetApp.openById = () => assert.fail('El comiat no ha de tocar els fulls');
  publicar('2026-12-22T13:00Z');
  publicar('2026-12-23T10:59:59Z');
  assert.deepEqual(enviats, []);
  publicar('2026-12-23T11:00Z');
  assert.deepEqual(enviats, [comiat]);
  assert.equal(config.ULTIMA_VERITAT_DIARIA, '2026-12-23');
  assert.equal(config.PUBLICACIO_VERITAT, undefined);
  publicar('2026-12-23T11:01Z');
  publicar('2026-12-24T11:00Z');
  publicar('2027-12-23T11:00Z');
  assert.deepEqual(enviats, [comiat]);
});

test('Un rebuig explícit permet reintentar el comiat dins del dia, però un resultat incert no el duplica', () => {
  const {ctx, publicar, enviats, config} = bot();
  const telegram = ctx.telegram_;
  ctx.telegram_ = () => { throw Object.assign(Error('Pausa'), {codigo: 429, reintent: 120}); };
  assert.throws(() => publicar('2026-12-23T11:00Z'), /Pausa/);
  ctx.telegram_ = telegram;
  publicar('2026-12-23T11:01Z');
  assert.deepEqual(enviats, []);
  ctx.telegram_ = (...args) => { telegram(...args); throw Error('Connexió perduda'); };
  assert.throws(() => publicar('2026-12-23T11:02Z'), /Connexió perduda/);
  ctx.telegram_ = telegram;
  publicar('2026-12-23T11:03Z');
  assert.deepEqual(enviats, [comiat]);
  assert.equal(JSON.parse(config.PUBLICACIO_VERITAT).comiat, true);
});

test('Si el bot no s’executa el dia del comiat, no l’envia amb retard', () => {
  const {publicar, enviats} = bot();
  publicar('2026-12-23T23:00Z');
  publicar('2026-12-24T14:00Z');
  assert.deepEqual(enviats, []);
});

test('Desactivar la publicació permet acabar d’arxivar una tramesa anterior sense tornar-la a enviar', () => {
  const {config, publicar, enviats, arxivades, cua} = bot();
  config.PUBLICACIO_VERITAT = JSON.stringify({
    dia: '2026-12-22', llibre: config.LIBRO, frase: cua[0], enviada: true, inventada: false, id: 'anterior'
  });
  publicar('2026-12-23T11:00Z');
  publicar('2026-12-23T11:01Z');
  assert.deepEqual(arxivades, ['Primera pendent']);
  assert.deepEqual(cua, ['Segona pendent']);
  assert.deepEqual(enviats, [comiat]);
});

test('En reactivar les veritats es conserva la cua, el prefix i la generació local', () => {
  const {publicar, enviats, arxivades, cua} = bot(true);
  publicar('2026-12-24T11:00Z');
  publicar('2026-12-24T11:01Z');
  assert.deepEqual(cua, ['Segona pendent']);
  publicar('2026-12-25T11:00Z');
  publicar('2026-12-26T11:00Z');
  assert.deepEqual(arxivades, ['Primera pendent', 'Segona pendent', 'Inventada']);
  assert.deepEqual(enviats, arxivades.map(frase => 'Veritat del dia: ' + frase));
});
