const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const codi = fs.readFileSync(path.join(__dirname, '..', 'Cumpleanos.gs'), 'utf8');

for (const mode of ['webhook', 'consulta']) {
  test('Treure una foto per resposta en mode ' + mode, () => {
    const config = {GRUPO: '-42', LIBRO: 'prova', USUARIO_BOT: 'prova_bot', TOKEN: '17:prova',
      COMANDOS_DESDE: '1', RAPIDO_CLAVE: mode === 'webhook' ? 'ruta' : ''};
    const props = {getProperty: k => config[k], getProperties: () => ({...config}),
      setProperty: (k, v) => { config[k] = v; }, setProperties: v => Object.assign(config, v),
      deleteProperty: k => { delete config[k]; }};
    const cap = ['Grup', 'Bot', 'ID únic', 'Foto de Telegram'];
    const altreGrup = ['-43', '17', 'foto', 'grup43'];
    const altreBot = ['-42', '18', 'foto', 'bot18'];
    const files = [cap, altreGrup, altreBot];
    const marques = new Map();
    const full = {
      getLastRow: () => files.length, getMaxRows: () => 1000,
      getRange(fila, col, n = 1, ample = 1) {
        if (typeof fila === 'string') {
          const original = files[Number(fila.split(':')[0]) - 1];
          return {addDeveloperMetadata: clau => marques.set(original, clau)};
        }
        return {
          getDisplayValues: () => files.slice(fila - 1, fila - 1 + n).map(f => f.slice(col - 1, col - 1 + ample)),
          setNumberFormat() { return this; },
          setValues(valors) { files[fila - 1] = Array.from(valors[0]); }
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
    const llibre = {getSheetByName: nom => nom === 'Fototeca' ? full : null};
    const ctx = vm.createContext({
      SpreadsheetApp: {openById: () => llibre, flush() {}},
      PropertiesService: {getScriptProperties: () => props},
      LockService: {getScriptLock: () => ({waitLock() {}, releaseLock() {}})},
      HtmlService: {createHtmlOutput: s => s}, console: {warn() {}}
    });
    vm.runInContext(codi, ctx);
    const enviats = [];
    let update, fallar = false, id = 0;
    ctx.telegram_ = (_, metode, dades) => {
      if (metode === 'getUpdates') return [update];
      assert.ok(['sendPhoto', 'sendMessage'].includes(metode));
      if (fallar) throw Error('Telegram temporalment inaccessible');
      enviats.push(dades);
      return {};
    };
    function lliurar() {
      if (mode === 'consulta') return ctx.llegirTelegram_(config, props);
      return ctx.doPost({parameter: {tg: 'ruta'}, postData: {contents: JSON.stringify(update)}});
    }
    function enviar(text, resposta) {
      update = {update_id: ++id, message: {chat: {id: -42}, message_id: id, date: 2, text,
        is_topic_message: true, message_thread_id: 7, reply_to_message: resposta}};
      lliurar();
      return enviats.at(-1);
    }
    const original = {chat: {id: -42}, photo: [
      {width: 50, height: 50, file_unique_id: 'mini', file_id: 'petita'},
      {width: 400, height: 300, file_unique_id: 'foto', file_id: 'fitxer'}
    ]};
    assert.match(enviar('/treudelalbum').text, /Respon a la foto/);
    assert.match(enviar('/treudelalbum', {...original, chat: {id: -43}}).text, /Respon a la foto/);
    assert.match(enviar('/treudelalbum', original).text, /no és a l’àlbum/);
    enviar('/capalalbum', original);
    assert.equal(enviar('/obrelalbum').photo, 'fitxer');
    const mostrada = {chat: original.chat, photo: [{...original.photo[1], file_id: 'fitxer-renovat'}]};
    files.push(['-42', '17', 'foto', 'duplicat']);
    fallar = true;
    const treure = () => enviar('/treudelalbum@prova_bot', mostrada);
    if (mode === 'consulta') assert.throws(treure, /Telegram/);
    else treure();
    assert.deepEqual(files, [cap, altreGrup, altreBot]);
    // Algú la torna a desar mentre l’enviament de la confirmació espera un reintent.
    ctx.afegirFoto_({id: 'recuperada', unica: 'foto'}, config);
    fallar = false;
    lliurar();
    assert.match(enviats.at(-1).text, /Foto retirada/);
    assert.equal(enviats.at(-1).message_thread_id, 7);
    assert.equal(enviar('/obrelalbum').photo, 'recuperada');
    const protegida = {...original, has_protected_content: true};
    enviar('/treudelalbum', protegida);
    assert.match(enviar('/capalalbum', protegida).text, /que es pugui compartir/);
    // Una consulta que s’havia quedat pendent tampoc pot tornar a mostrar la foto retirada.
    config['FOTO_prova_bot_' + (id + 1)] = 'recuperada';
    assert.match(enviar('/obrelalbum').text, /buit/);
    assert.deepEqual(files, [cap, altreGrup, altreBot]);
    assert.match(enviar('/guia').text, /\/treudelalbum/);
    assert.equal(marques.size, 0);
    assert.ok(!Object.keys(config).some(k => k.startsWith('BAIXA_FOTO_')));
  });
}
