// Backend for the Android app: the TV link, the actions and the offline voice parser all run inside the app,
// so no PC server is needed. Same interface as public/js/backend.js.
import { z } from 'zod';
import { WebOSTV } from '../src/tv/webos.js';
import { buildActions } from '../src/tv/actions.js';
import { bestParse, expandRoutine, runEs } from '../src/voice/es.js';
import { bridge } from './native.js';

const KEY = 'tv:settings';
const MISSES = 'tv:misses';
const saved = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } };
const persist = (c) => localStorage.setItem(KEY, JSON.stringify(c));
// Model names of TVs seen before, by address, for the device list.
const MODELS = 'tv:models';
const models = () => { try { return JSON.parse(localStorage.getItem(MODELS)) || {}; } catch { return {}; } };
const rememberModel = (host, model) => {
  if (!host || !model || models()[host] === model) return;
  try { localStorage.setItem(MODELS, JSON.stringify({ ...models(), [host]: model })); } catch { /* storage unavailable */ }
};

let cfg = saved();
let tv = null, actions = [], byName = new Map();
let stateCb = () => {};
let last = { status: 'disconnected', volume: null, muted: null, app: null };
const icons = new Map();
let iconBusy = 0; const iconWait = [];
async function iconSlot(fn) {
  if (iconBusy >= 3) await new Promise((r) => iconWait.push(r));
  iconBusy++;
  try { return await fn(); } finally { iconBusy--; iconWait.shift()?.(); }
}

let sleepTimer = 0;
// Abre YouTube directamente en los resultados. Si estaba cerrado, la primera orden solo lo arranca: se repite.
async function youtubeSearch({ query }) {
  const launch = () => tv.request('ssap://system.launcher/launch', {
    id: 'youtube.leanback.v4',
    params: { contentTarget: `https://www.youtube.com/tv?launch=search&q=${encodeURIComponent(query)}` },
  });
  const open = /youtube/.test(tv?.state.app || '');
  await launch();
  if (!open) setTimeout(() => launch().catch(() => {}), 7000);
  return { ok: true };
}

const extras = {
  youtube_search: youtubeSearch,
  sleep_timer: async ({ minutes }) => {
    clearTimeout(sleepTimer);
    if (minutes) sleepTimer = setTimeout(() => byName.get('power_off')?.run({}).catch(() => {}), minutes * 60000);
    return { ok: true };
  },
};

let note = '';
const emit = () => { last = { status: tv?.status || 'disconnected', ...(tv?.state || {}), note }; stateCb(last); };

/** Remembers every network adapter the TV reports (wired and Wi-Fi have different MACs, and only the active one wakes it). */
async function learnMac() {
  if (cfg.macs?.length) return;
  try {
    const r = await tv.request('ssap://com.webos.service.connectionmanager/getinfo');
    const macs = [r?.wifiInfo?.macAddress, r?.wiredInfo?.macAddress].filter((m) => typeof m === 'string' && m.length >= 12);
    if (macs.length) { cfg = { ...cfg, macs, mac: macs[0] }; persist(cfg); }
  } catch { /* not every model answers; Wake-on-LAN then needs the MAC typed in */ }
}

function begin() {
  tv?.stop();
  tv = new WebOSTV({ host: cfg.host, mac: cfg.mac, plainPort: cfg.plainPort || 0, stateFile: `pairing-${cfg.host}` });
  tv.wake = async () => {
    const macs = cfg.macs?.length ? cfg.macs : cfg.mac ? [cfg.mac] : [];
    if (!macs.length) throw new Error('Todavía no conozco la MAC de la tele. Conéctate una vez con la tele encendida.');
    if (!bridge?.wake) throw new Error('Este móvil no puede encender la tele por la red.');
    await Promise.all(macs.map((mac) => bridge.wake({ mac, host: cfg.host })));
  };
  actions = buildActions(tv);
  byName = new Map(actions.map((a) => [a.name, a]));
  note = '';
  tv.on('log', (m) => { if (/failed|error|timed out/i.test(m)) { note = String(m).replace(/^connect failed: /, '').slice(0, 80); emit(); } });
  tv.on('status', (s) => { if (s === 'connected') note = ''; emit(); if (s === 'connected') void learnMac(); });
  tv.on('state', emit);
  void tv.start();
  emit();
}

const clamp = (v) => Math.max(-200, Math.min(200, Math.round(Number(v) || 0)));

export const backend = {
  kind: 'local',
  get needsSetup() { return !cfg?.host; },
  get canScan() { return !!bridge?.scan; },

  async init() { if (cfg?.host) begin(); },
  onState(cb) { stateCb = cb; cb(last); },
  onLatency() {},

  /** Android only: while on, the phone's volume buttons change the TV's volume (see MainActivity). */
  get canCaptureVolume() { return !!bridge?.setVolumeKeys; },
  captureVolumeKeys(on) { bridge?.setVolumeKeys?.({ enabled: !!on })?.catch?.(() => {}); },

  getTv: () => cfg,
  connect({ host, name, mac, plainPort }) {
    host = String(host || '').trim();
    if (!/^[\w.-]+$/.test(host)) throw new Error('Escribe la dirección IP de la tele, por ejemplo 192.168.1.50');
    cfg = { host, name: name?.trim() || 'LG TV', mac: mac || (cfg?.host === host ? cfg.mac : undefined), macs: cfg?.host === host ? cfg.macs : undefined, plainPort };
    persist(cfg); begin();
  },
  rename(name) { if (!cfg) return; cfg = { ...cfg, name: String(name || '').trim() || 'LG TV' }; persist(cfg); },
  forget() { tv?.stop(); tv = null; cfg = null; localStorage.removeItem(KEY); emit(); },

  /** Looks for LG TVs: hosts on the phone's /24 network that answer on the webOS control ports. */
  async scan() {
    if (!bridge?.scan) throw new Error('No puedo buscar desde este móvil. Escribe la dirección IP.');
    const ip = (await bridge.localIp())?.ip;
    if (!ip) throw new Error('No estás conectado al wifi');
    const { hosts = [] } = await bridge.scan({ prefix: ip.split('.').slice(0, 3).join('.'), ports: [3001, 3000], timeout: 700 });
    return hosts;
  },

  async act(name, args = {}) {
    const a = byName.get(name);
    if (!a) throw new Error('unknown action');
    const p = z.object(a.input).safeParse(args);
    if (!p.success) throw new Error(p.error.issues.map((i) => i.message).join('; '));
    return a.run(p.data);
  },

  async assistant(input) {
    let routines = [];
    try { routines = JSON.parse(localStorage.getItem('rutinas')) || []; } catch { /* lista dañada: se ignora */ }
    const texts = expandRoutine([].concat(input).filter(Boolean), routines);
    // recién abierta la app la tele puede tardar un momento en conectar: se espera en vez de fallar
    for (let i = 0; i < 25 && tv && tv.status !== 'connected'; i++) await new Promise((r) => setTimeout(r, 200));
    const hit = bestParse(texts, { volume: tv?.state.volume, app: tv?.state.app });
    if (!hit) { miss(texts[0], 'not-understood'); return { reply: `No te he entendido: «${texts[0]}».`, actions: [], local: true }; }
    const { text, steps } = hit;
    if (tv?.status !== 'connected' && !steps.every((x) => x.action === 'power_on' || x.action === 'sleep_timer')) {
      return { reply: 'No llego a la tele. Comprueba que está encendida y en el mismo wifi.', actions: [], local: true };
    }
    const out = await runEs(steps, byName, extras);
    if (out.actions.some((a) => !a.ok)) miss(text, 'failed');
    return out;
  },

  pointer(m) {
    if (!tv || tv.status !== 'connected') return;
    if (m.t === 'move') tv.move('move', clamp(m.dx), clamp(m.dy));
    else if (m.t === 'click') tv.sendPointer({ type: 'click' }).catch(() => {});
    else if (m.t === 'scroll') tv.move('scroll', clamp(m.dx), clamp(m.dy));
  },

  modelOf: (host) => models()[host],

  async info() {
    rememberModel(cfg?.host, tv?.info?.model);
    return { name: cfg?.name || 'LG TV', status: tv?.status, state: tv?.state, info: tv?.info, host: cfg?.host, actions: actions.map((a) => ({ name: a.name, description: a.description })) };
  },

  /** App icons live on the TV behind a self-signed certificate. */
  async icon(u) {
    if (!bridge?.fetchImage) return u;
    if (icons.has(u)) return icons.get(u);
    // The TV serves icons slowly: fetch a few at a time, retry, and never cache a failure.
    const src = await iconSlot(async () => {
      for (let i = 0; i < 3; i++) {
        try { return (await bridge.fetchImage({ url: u })).dataUrl; } catch { await new Promise((r) => setTimeout(r, 600 * (i + 1))); }
      }
      return '';
    });
    if (src) icons.set(u, src);
    return src;
  },
};

function miss(text, kind) {
  try {
    const list = JSON.parse(localStorage.getItem(MISSES) || '[]');
    list.push({ t: new Date().toISOString(), text, kind });
    localStorage.setItem(MISSES, JSON.stringify(list.slice(-200)));
  } catch { /* storage full or unavailable */ }
}
