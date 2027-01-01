// The in-app backend (what the Android app runs): bundled exactly like the apps, then driven against a mock TV.
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { WebSocketServer, WebSocket } from 'ws';

const root = resolve(import.meta.dirname, '..');
const shim = (f) => join(root, 'app', 'shims', f);
const dir = mkdtempSync(join(tmpdir(), 'slr-app-'));

// --- mock TV (plain ws) + pointer socket ---
const calls = [];
let volume = 18;
const pointer = new WebSocketServer({ port: 0 });
pointer.on('connection', (ws) => ws.on('message', (d) => calls.push(['pointer', d.toString().replace(/\n+/g, ' ').trim()])));
const tv = new WebSocketServer({ port: 0 });
tv.on('connection', (ws) => ws.on('message', (raw) => {
  const m = JSON.parse(raw);
  const reply = (payload, type = 'response') => ws.send(JSON.stringify({ type, id: m.id, payload }));
  if (m.type === 'register') return reply({ 'client-key': 'KEY' }, 'registered');
  if (m.type === 'request' || m.type === 'subscribe') calls.push([m.uri.replace('ssap://', ''), m.payload]);
  switch (m.uri) {
    case 'ssap://audio/getVolume': return reply({ returnValue: true, volumeStatus: { volume, muteStatus: false } });
    case 'ssap://audio/setVolume': volume = m.payload.volume; return reply({ returnValue: true });
    case 'ssap://com.webos.applicationManager/getForegroundAppInfo': return reply({ returnValue: true, appId: 'com.webos.app.home' });
    case 'ssap://com.webos.applicationManager/listLaunchPoints':
      return reply({ returnValue: true, launchPoints: [['netflix', 'Netflix'], ['tv.stremioorigin.app', 'Stremio Origin'], ['youtube.leanback.v4', 'YouTube'], ['amazon', 'Prime Video']].map(([id, title]) => ({ id, title })) });
    case 'ssap://com.webos.service.networkinput/getPointerInputSocket': return reply({ returnValue: true, socketPath: `ws://127.0.0.1:${pointer.address().port}` });
    case 'ssap://com.webos.service.connectionmanager/getinfo': return reply({ returnValue: true, wifiInfo: { macAddress: 'aa:bb:cc:dd:ee:ff' }, wiredInfo: { macAddress: '11:22:33:44:55:66' } });
    default: return reply({ returnValue: true });
  }
}));

// --- bundle the backend like scripts/build-app.mjs does, and load it with browser-ish globals ---
const store = new Map();
globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
globalThis.WebSocket = WebSocket; // the shim falls back to the platform WebSocket
const out = join(dir, 'backend.mjs');
await build({
  entryPoints: [join(root, 'app', 'backend-local.js')], outfile: out, bundle: true, format: 'esm', platform: 'browser', logLevel: 'silent',
  alias: { 'node:events': shim('events.js'), 'node:fs/promises': shim('fs-promises.js'), 'node:path': shim('path.js'), 'node:dgram': shim('dgram.js'), ws: shim('ws.js') },
});
const { backend } = await import(pathToFileURL(out).href);

const until = async (cond, what, ms = 8000) => { const t = Date.now(); while (!cond()) { if (Date.now() - t > ms) throw new Error(`timed out: ${what}`); await new Promise((r) => setTimeout(r, 25)); } };
let state = {};
backend.onState((s) => { state = s; });

assert.equal(backend.needsSetup, true, 'first run asks for a TV');
assert.equal(backend.canScan, false, 'no native bridge in this environment');
assert.throws(() => backend.connect({ host: 'not a host!' }), /dirección IP/);

backend.connect({ host: '127.0.0.1', name: 'Test TV', plainPort: tv.address().port });
assert.equal(backend.needsSetup, false);
await until(() => state.status === 'connected', 'connect + pair');
await until(() => state.volume === 18, 'volume subscription');
assert.match(store.get('fs:pairing-127.0.0.1'), /KEY/, 'pairing key is stored for next launch');
await until(() => backend.getTv().mac === 'aa:bb:cc:dd:ee:ff', 'MAC learned for Wake-on-LAN');
assert.deepEqual(backend.getTv().macs, ['aa:bb:cc:dd:ee:ff', '11:22:33:44:55:66'], 'both adapters are kept: only the active one wakes the TV');

// actions, validation, voice
await backend.act('set_volume', { volume: 33 }); assert.equal(volume, 33);
await assert.rejects(() => backend.act('set_volume', { volume: 999 }));
await assert.rejects(() => backend.act('no_such_action', {}), /unknown action/);
calls.length = 0;
const r = await backend.assistant('por favor abre strimio y pon el volumen a cuarenta');
assert.equal(r.reply, 'Abriendo Stremio Origin. Volumen 40.');
assert.deepEqual(calls.filter(([u]) => /launch$|setVolume/.test(u)).map(([u, p]) => [u, p]), [['system.launcher/launch', { id: 'tv.stremioorigin.app' }], ['audio/setVolume', { volume: 40 }]]);
const miss = await backend.assistant('cuéntame un chiste muy largo');
assert.match(miss.reply, /No te he entendido/); assert.deepEqual(miss.actions, []);
assert.match(store.get('tv:misses'), /chiste/, 'unhandled phrases are kept for improvement');

// películas: título -> código -> enlace directo (catálogo simulado)
const ent = (es, claims, links = 1) => ({ labels: { es: { value: es } }, aliases: {}, sitelinks: Object.fromEntries(Array.from({ length: links }, (_, i) => [i, 1])),
  claims: Object.fromEntries(Object.entries(claims).map(([p, v]) => [p, [{ rank: 'normal', mainsnak: { datavalue: { value: v } } }]])) });
const catalog = { Q1: ent('El hoyo', { P1874: '81128579' }, 30), Q2: ent('El hoyo 2', { P1874: '999' }, 9), Q3: ent('Cosa exclusiva', { P14462: 'amzn1.dv.gti.abc-1' }) };
let fetches = 0, down = false;
globalThis.fetch = async (u) => {
  fetches++; if (down) throw new Error('sin red');
  const q = new URL(u).searchParams;
  return { ok: true, json: async () => (q.get('list') === 'search' ? { query: { search: /nada/i.test(q.get('srsearch')) ? [] : Object.keys(catalog).map((title) => ({ title })) } } : { entities: catalog }) };
};
const launches = () => calls.filter(([u]) => u === 'system.launcher/launch').map(([, p]) => p);
const say = async (s) => { calls.length = 0; return (await backend.assistant(s)).reply; };
assert.equal(await say('accede a Netflix y ponme la película el hoyo'), 'Poniendo El hoyo en Netflix.');
assert.deepEqual(launches(), [{ id: 'netflix', contentId: 'm=https://www.netflix.com/watch/81128579&source_type=4' }]);
assert.ok(!calls.some(([u]) => /insertText/.test(u)), 'no escribe texto en la tele');
const before = fetches; await say('accede a Netflix y ponme la película el hoyo'); assert.equal(fetches, before, 'la segunda vez no consulta internet');
assert.match(await say('ponme la película cosa exclusiva'), /aceptar/);
assert.deepEqual(launches(), [{ id: 'amazon', contentId: 'amzn1.dv.gti.abc-1' }]);
assert.ok(!calls.some(([k]) => k === 'pointer'), 'en Prime nunca pulsa solo');
assert.match(await say('pon nada de nada en netflix'), /No encuentro.*Netflix abierto/);
assert.deepEqual(launches(), [{ id: 'netflix' }]);
assert.equal(await say('ponme el hoyo 2'), 'Poniendo El hoyo 2 en Netflix.');
down = true; assert.match(await say('pon otra cosa en netflix'), /No he podido consultar/); down = false;

// buttons go through the pointer socket
calls.length = 0;
await backend.act('press_button', { button: 'up' });
await until(() => calls.some(([k, v]) => k === 'pointer' && /name:UP/.test(v)), 'pointer button');

const info = await backend.info();
assert.equal(info.name, 'Test TV'); assert.equal(info.host, '127.0.0.1'); assert.ok(info.actions.length >= 26);

backend.forget();
assert.equal(backend.needsSetup, true);
rmSync(dir, { recursive: true, force: true });
console.log('app-local: ALL PASSED');
setTimeout(() => process.exit(0), 50);
