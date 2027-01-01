// Rutinas: un nombre que lanza varias órdenes. Se guardan en el móvil.
import { $, el, toast } from './dom.js';
import { backend } from './backend.js';
import { parseSpanish } from '../../src/voice/es.js';

const load = () => { try { return JSON.parse(localStorage.getItem('rutinas')) || []; } catch { return []; } };
const save = (list) => { localStorage.setItem('rutinas', JSON.stringify(list)); render(); };

function render() {
  $('#routines').replaceChildren(...load().map((r, i) => el('div', { className: 'rut' },
    el('button', { type: 'button', className: 'tonal', textContent: r.name, onclick: () => backend.assistant(r.orders).then((x) => toast(x.reply)).catch((e) => toast(e.message, true)) }),
    el('button', { type: 'button', className: 'textlink', textContent: 'Borrar', onclick: () => { if (confirm(`¿Borrar la rutina «${r.name}»?`)) save(load().filter((_, j) => j !== i)); } }))));
}

export function initRoutines() {
  $('#newroutine').onsubmit = (e) => {
    e.preventDefault();
    const name = $('#rutname').value.trim(), orders = $('#rutorders').value.trim();
    if (!name || !orders) return toast('Escribe el nombre y las órdenes', true);
    const steps = parseSpanish(orders);
    if (!steps || steps.some((s) => s.soft)) return toast('No entiendo esas órdenes. Prueba: abre Netflix y volumen 25', true);
    save([...load().filter((r) => r.name.toLowerCase() !== name.toLowerCase()), { name, orders }]);
    $('#rutname').value = $('#rutorders').value = '';
  };
  render();
}
