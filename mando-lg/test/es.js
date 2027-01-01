import assert from 'node:assert/strict';
import { parseSpanish, runEs, bestParse, afterWake, expandRoutine } from '../src/voice/es.js';

const show = (t, v) => (parseSpanish(t, { volume: v }) || []).map((s) => [s.action, ...Object.values(s.args).flat()].join(' ')).join(' | ');
const cases = [
  ['Sube el volumen', 'set_volume 25'], ['baja un poco el volumen', 'set_volume 17'], ['bájalo', 'set_volume 15'], ['está muy alto', 'set_volume 15'],
  ['no se oye', 'set_volume 25'], ['volumen veinte', 'set_volume 20'], ['pon el volumen a treinta y cinco', 'set_volume 35'],
  ['silencio', 'set_mute true'], ['quita el silencio', 'set_mute false'], ['pon el sonido', 'set_mute false'],
  ['apaga la tele', 'power_off'], ['enciende la televisión', 'power_on'], ['apaga la pantalla', 'screen_off'], ['enciende la pantalla', 'screen_on'],
  ['apaga la tele en treinta minutos', 'sleep_timer 30'], ['apaga en media hora', 'sleep_timer 30'], ['cancela el temporizador', 'sleep_timer 0'],
  ['abre YouTube', 'open_app youtube'], ['pon Netflix, por favor', 'open_app netflix'], ['youtube', 'open_app youtube true'], ['cierra youtube', 'close_app youtube'],
  ['atrás', 'press_button BACK'], ['inicio', 'press_button HOME'], ['ajustes', 'press_button MENU'], ['aceptar', 'press_button ENTER'], ['salir', 'press_button EXIT'],
  ['guía', 'press_button GUIDE'], ['subtítulos', 'press_button CC'], ['botón rojo', 'press_button RED'], ['marca el cinco', 'press_button 5'],
  ['abajo tres veces', 'press_sequence DOWN DOWN DOWN 300'], ['derecha', 'press_sequence RIGHT 300'],
  ['pausa', 'media_control pause'], ['play', 'media_control play'], ['para', 'media_control stop'], ['rebobina', 'media_control rewind'], ['adelanta', 'media_control fastForward'],
  ['siguiente canal', 'channel_step up'], ['canal anterior', 'channel_step down'], ['pon el canal doce', 'press_sequence 1 2 ENTER 300'],
  ['pon hdmi dos', 'switch_input HDMI_2'], ['busca rock y pop', 'send_text rock y pop true'], ['escribe hola', 'send_text hola false'], ['escribe año nuevo', 'send_text año nuevo false'],
  ['súbeme el volumen', 'set_volume 25'], ['bájale un poco', 'set_volume 17'], ['súbeme 10', 'set_volume 30'], ['me subes el volumen', 'set_volume 25'],
  ['volumen al máximo', 'set_volume 100'], ['pon el volumen a la mitad', 'set_volume 50'], ['quítale la voz', 'set_mute true'],
  ['quiero ver Netflix', 'open_app netflix'], ['me pones youtube', 'open_app youtube'], ['páusalo', 'media_control pause'],
  ['abre youtube y sube el volumen', 'open_app youtube | set_volume 25'],
];
for (const [say, want] of cases) assert.equal(show(say, 20), want, say);
for (const say of ['busca en YouTube recetas de niños', 'busca recetas de niños en youtube', 'abre YouTube y busca recetas de niños', 'pon recetas de niños en YouTube']) {
  assert.equal(show(say), 'youtube_search recetas de niños', say);
}
assert.equal(parseSpanish('busca canción española', { app: 'youtube.leanback.v4' })[0].args.query, 'canción española');
assert.equal(bestParse(['sube el bolo men', 'sube el volumen']).text, 'sube el volumen');
assert.equal(bestParse(['pauta', 'pausa']).steps[0].args.command, 'pause');
assert.equal(bestParse(['xx yy zz ww qq', 'aa bb cc dd ee']), null);
assert.equal(afterWake('Tele, sube el volumen'), 'sube el volumen');
assert.equal(afterWake('televisión pausa'), 'pausa');
assert.equal(afterWake('sube el volumen'), null);
assert.equal(afterWake('teléfono de emergencias'), null);
const rut = [{ name: 'Modo cine', orders: 'abre netflix y volumen 25' }];
for (const say of ['modo cine', 'pon el modo cine', 'Activa modo cine']) assert.deepEqual(expandRoutine([say], rut), ['abre netflix y volumen 25'], say);
assert.deepEqual(expandRoutine(['pausa'], rut), ['pausa']);
const title = (t) => { const s = parseSpanish(t); return s?.[0].action === 'play_title' ? [s[0].args.query, s[0].args.service, s[0].args.kind].join('|') : show(t, 20); };
for (const [say, want] of [
  ['accede a Netflix y ponme la película El hoyo', 'El hoyo|netflix|peli'], ['abre Netflix y pon La casa de papel', 'La casa de papel|netflix|'],
  ['ponme Ocho apellidos vascos en Netflix', 'Ocho apellidos vascos|netflix|'], ['pon la serie Stranger Things en Netflix', 'Stranger Things|netflix|serie'],
  ['quiero ver Rápido y furioso en Prime Video', 'Rápido y furioso|prime|'], ['ponme la película Campeones', 'Campeones||peli'],
  ['entra en Netflix y ponme la peli de Shrek por favor', 'Shrek|netflix|peli'], ['pon Encanto en Disney', 'Encanto||'],
  ['abre Netflix y pon el volumen a veinte', 'open_app netflix | set_volume 20'], ['abre netflix y pon youtube', 'open_app netflix | open_app youtube'],
  ['abre Netflix', 'open_app netflix'], ['pon Netflix', 'open_app netflix'], ['abre Netflix y pausa', 'open_app netflix | media_control pause'],
]) assert.equal(title(say), want, say);
assert.deepEqual(parseSpanish('pon El hoyo en Netflix y sube el volumen', { volume: 20 }).map((s) => s.action), ['play_title', 'set_volume']);
assert.deepEqual(bestParse(['pon el ollo en netflix', 'pon el hoyo en netflix']).steps[0].args.alts.length, 1);
assert.equal(show('qué tiempo va a hacer mañana en el pueblo'), '');
assert.equal((await runEs(parseSpanish('pausa'), new Map())).actions[0].ok, false);
console.log(`es: ALL PASSED (${cases.length} frases)`);
