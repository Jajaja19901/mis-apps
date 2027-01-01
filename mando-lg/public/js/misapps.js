// Pantalla "Mis apps": una rejilla limpia con SOLO las apps que Jaime elige, en su orden.
// El resto queda fuera de la vista. Se edita desde la propia pantalla (elegir + ordenar).
// Reutiliza la lista 'favoritos' (ids en orden) y los iconos/acciones que ya tiene la app.
import { $, el, toast } from './dom.js';
import { store, act } from './store.js';
import { appIcon } from './apps.js';
import { chosenOrder, restOrder, reorder } from '../../src/misapps-order.js';

const KEY = 'favoritos'; // lista ORDENADA de ids elegidas
let editing = false;

const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } };
const save = (ids) => localStorage.setItem(KEY, JSON.stringify(ids));

const byId = (id) => store.apps.find((a) => a.id === id);
const chosenIds = () => chosenOrder(store.apps, load());     // elegidas que aún existen, en orden
const chosen = () => chosenIds().map(byId);

// Tarjeta grande (vista normal): abre la app en la tele.
function card(a) {
  const b = el('button', { type: 'button', className: 'mycard', title: a.title, ariaLabel: a.title },
    appIcon(a), el('span', { className: 't', textContent: a.title }));
  b.dataset.app = a.id;
  b.classList.toggle('open', store.state.status === 'connected' && store.state.app === a.id);
  b.onclick = () => { act('launch_app', { id: a.id }).then(() => toast(`Abriendo ${a.title}`)).catch(() => {}); };
  return b;
}

// Fila (modo editar): estrella para incluir/quitar y flechas para ordenar.
function editRow(a, ids) {
  const on = ids.includes(a.id);
  const row = el('div', { className: 'myrow' + (on ? ' on' : '') });
  const star = el('button', { type: 'button', className: 'mystar', textContent: on ? '★' : '☆',
    ariaLabel: on ? `Quitar ${a.title} de mis apps` : `Añadir ${a.title} a mis apps` });
  star.onclick = () => { const l = load(); save(on ? l.filter((x) => x !== a.id) : [...l, a.id]); renderMisApps(); };
  row.append(appIcon(a), el('span', { className: 't', textContent: a.title }), star);
  if (on) {
    const up = el('button', { type: 'button', className: 'mymove', textContent: '↑', ariaLabel: `Subir ${a.title}` });
    const dn = el('button', { type: 'button', className: 'mymove', textContent: '↓', ariaLabel: `Bajar ${a.title}` });
    up.onclick = () => { save(reorder(load(), a.id, -1)); renderMisApps(); };
    dn.onclick = () => { save(reorder(load(), a.id, +1)); renderMisApps(); };
    row.append(up, dn);
  }
  return row;
}

export function renderMisApps() {
  $('#myeditwrap').hidden = !editing;
  $('#mygridwrap').hidden = editing;
  if (editing) {
    const ids = chosenIds();
    // primero las elegidas (en su orden), luego el resto alfabético
    $('#myeditlist').replaceChildren(...[...ids.map(byId), ...restOrder(store.apps, ids)].map((a) => editRow(a, ids)));
    return;
  }
  const mine = chosen();
  $('#mygrid').replaceChildren(...mine.map(card));
  const empty = $('#myempty');
  empty.hidden = mine.length > 0;
  if (!mine.length) {
    empty.textContent = store.apps.length ? 'Aún no has elegido tus apps. Pulsa «Editar» y marca las que usas.'
      : store.state.status === 'connected' ? 'Cargando apps…' : 'Conecta la tele para elegir tus apps.';
  }
}

export function initMisApps() {
  $('#myedit').onclick = () => { editing = true; renderMisApps(); };
  $('#mydone').onclick = () => { editing = false; renderMisApps(); toast('Guardado'); };
}
