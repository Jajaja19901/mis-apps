import assert from 'node:assert/strict';
import { similar, pick } from '../src/voice/titles.js';
assert.equal(similar('ocho apellidos vascos', '8 apellidos vascos'), 1);
assert.equal(similar('rapido y furioso', 'Rápido y furioso'), 1);
assert.ok(similar('spider man homecoming', 'Spider-Man: Homecoming') === 1);
assert.ok(similar('campeones', 'Campeones del mundo') < 0.8, 'no pone otra película');
assert.ok(similar('hoyo', 'Shrek') < 0.3);
assert.equal(pick([], 'x', ['netflix']), null);
console.log('titles: ALL PASSED');
