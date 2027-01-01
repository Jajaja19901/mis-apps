import assert from 'node:assert/strict';
import { chosenOrder, restOrder, reorder } from '../src/misapps-order.js';

const apps = [
  { id: 'netflix', title: 'Netflix' },
  { id: 'youtube.leanback.v4', title: 'YouTube' },
  { id: 'amazon', title: 'Prime Video' },
  { id: 'com.webos.app.livetv', title: 'TV en directo' },
];
// mantiene el orden elegido y descarta las que ya no están (p.ej. 'disney' desinstalada)
assert.deepEqual(chosenOrder(apps, ['youtube.leanback.v4', 'disney', 'netflix']), ['youtube.leanback.v4', 'netflix']);
// el resto, alfabético y sin las elegidas
assert.deepEqual(restOrder(apps, ['netflix']).map((a) => a.title), ['Prime Video', 'TV en directo', 'YouTube']);
// subir y bajar
assert.deepEqual(reorder(['a', 'b', 'c'], 'c', -1), ['a', 'c', 'b']);
assert.deepEqual(reorder(['a', 'b', 'c'], 'a', +1), ['b', 'a', 'c']);
// en los extremos no pasa nada y no muta el original
const orig = ['a', 'b'];
assert.deepEqual(reorder(orig, 'a', -1), ['a', 'b']);
assert.deepEqual(orig, ['a', 'b']);
console.log('misapps: ALL PASSED');
