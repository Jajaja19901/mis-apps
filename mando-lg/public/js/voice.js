// Pantalla de voz: micrófono, orden escrita y manos libres ("tele, ...").
import { $, el, toast } from './dom.js';
import { backend } from './backend.js';
import { listen, stopListening, speechSupport, speak, stopSpeaking } from './speech.js';
import { afterWake } from '../../src/voice/es.js';

let listening = false, ready = false, looping = false, lock = null;

const screen = () => $('#scr-voice');
const setState = (st) => { screen().classList.toggle('live', st === 'live'); screen().classList.toggle('busy', st === 'busy'); };
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const handsFree = () => $('#handsfree').checked;

function bubble(cls, text) {
  $('#voicehint').hidden = true;
  const d = el('div', { className: `msg ${cls}`, textContent: text });
  $('#chat').append(d); $('#chat').scrollTop = 1e9; return d;
}

async function ask(input) {
  const texts = [].concat(input).map((t) => t.trim()).filter(Boolean); if (!texts.length) return;
  $('#chat').textContent = '';
  bubble('me', texts[0]); $('#mic').classList.add('busy'); setState('busy'); $('#interim').textContent = '';
  try {
    const r = await backend.assistant(texts);
    bubble('ai', r.reply);
    navigator.vibrate?.(30);
    // si ha salido bien se ve en la tele: solo se habla si está activado
    if ($('#speak').checked) speak(r.reply);
  } catch (e) { bubble('ai err', e.message); }
  finally { $('#mic').classList.remove('busy'); setState(listening ? 'live' : ''); }
}

async function once() {
  if (listening) return [];
  listening = true; $('#mic').classList.add('live'); setState('live'); $('#interim').textContent = 'Te escucho…';
  let timer;
  try {
    // el reconocedor de Android a veces no contesta: a los 12 s se da por terminado
    const limit = new Promise((r) => { timer = setTimeout(() => { stopListening(); r([]); }, 12000); });
    return await Promise.race([listen((t) => { $('#interim').textContent = t; }), limit]);
  } finally {
    clearTimeout(timer); listening = false; $('#mic').classList.remove('live'); setState(''); $('#interim').textContent = '';
  }
}

async function loop() {
  if (looping) return; looping = true;
  try { lock = await navigator.wakeLock?.request('screen'); } catch { /* sin permiso: la pantalla se apagará sola */ }
  let failures = 0;
  while (handsFree() && !document.hidden) {
    let heard = [];
    try { heard = await once(); failures = 0; }
    catch (e) {
      if (/permiso/i.test(e.message)) { toast(e.message, true); $('#handsfree').checked = false; break; }
      failures++; // silencio o ruido: es normal, se vuelve a escuchar
    }
    if (!handsFree()) break;
    const orders = heard.map(afterWake).filter(Boolean);
    if (orders.length) { await ask(orders); await pause($('#speak').checked ? 2500 : 600); }
    else await pause(Math.min(300 + failures * 300, 3000));
  }
  looping = false; lock?.release?.().catch(() => {}); lock = null;
}

export function openVoice() {
  if (ready) return; ready = true;
  const s = speechSupport();
  $('#voicehint').textContent = s.ok ? 'Toca y habla' : s.why;
}

/** Un toque en el micrófono: escucha y ejecuta. */
export async function talk() {
  const s = speechSupport();
  if (!s.ok) return toast(s.why, true);
  if (listening) return stopListening();
  stopSpeaking();
  try { void ask(await once()); }
  catch (e) { toast(/permiso/i.test(e.message) ? e.message : 'No he oído nada. Toca y repite.', true); }
}

export const autoListen = () => localStorage.getItem('autolisten') === '1';

export function initVoice() {
  $('#say').onsubmit = (e) => { e.preventDefault(); const t = $('#saytext').value; $('#saytext').value = ''; stopSpeaking(); void ask(t); };
  $('#mic').onclick = () => { if (!handsFree()) void talk(); };
  $('#autolisten').checked = autoListen();
  $('#autolisten').onchange = (e) => localStorage.setItem('autolisten', e.target.checked ? '1' : '0');
  $('#handsfree').onchange = () => {
    if (!handsFree()) return stopListening();
    const s = speechSupport();
    if (!s.ok) { $('#handsfree').checked = false; return toast(s.why, true); }
    $('#voicehint').hidden = false; $('#voicehint').textContent = 'Di «tele» y la orden';
    void loop();
  };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopListening(); else if (handsFree()) void loop(); });
}
