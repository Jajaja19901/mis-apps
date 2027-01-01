// "Ponme tal película en Netflix": del título al código que entiende la app de la tele.
// Los códigos salen de Wikidata (gratis, sin clave). Enlaces de webOS aprendidos de github.com/Laksh-star/lgtv-mcp (MIT).
import { plain, numbers } from './es.js';

const API = 'https://www.wikidata.org/w/api.php';
export const SERVICES = {
  netflix: { title: 'Netflix', prop: 'P1874', valid: /^\d+$/, appIds: ['netflix'], link: (id) => `m=https://www.netflix.com/watch/${id}&source_type=4` },
  // Prime Video se probó (1-1-2027): solo 2 de 10 títulos tenían código y uno era otra serie. Por eso no está.
};

const norm = (s) => numbers(plain(s).replace(/[^a-z0-9]+/g, ' ')).trim().replace(/^(?:el|la|los|las|the) (?=.)/, '');

/** Parecido entre lo dicho y un nombre: 1 = igual, 0 = nada que ver. */
export function similar(said, name) {
  const a = norm(said), b = norm(name);
  if (!a || !b) return 0;
  if (a === b) return 1;
  const pairs = (s) => { const c = s.replace(/ /g, ''); return Array.from({ length: Math.max(0, c.length - 1) }, (_, i) => c.slice(i, i + 2)); };
  const pa = pairs(a), pb = pairs(b), left = [...pb];
  let same = 0;
  for (const p of pa) { const i = left.indexOf(p); if (i >= 0) { same++; left.splice(i, 1); } }
  const dice = pa.length + pb.length ? (2 * same) / (pa.length + pb.length) : 0;
  const words = a.split(' ');
  const inside = words.length > 1 && ` ${b} `.includes(` ${a} `); // "spider man" en "Spider-Man: Homecoming"
  return Math.min(0.99, Math.max(dice, inside ? 0.85 : 0));
}

function claim(entity, { prop, valid }) {
  const list = (entity.claims?.[prop] || []).filter((c) => c.rank !== 'deprecated');
  list.sort((a, b) => (b.rank === 'preferred') - (a.rank === 'preferred'));
  return list.map((c) => c.mainsnak?.datavalue?.value).find((v) => typeof v === 'string' && valid.test(v)) || null;
}

/** Ordena los candidatos: primero el nombre más parecido, luego película/serie si se dijo, luego el más conocido. */
export function pick(entities, said, services, kind) {
  const found = [];
  const need = norm(said).includes(' ') ? 0.85 : 1; // una sola palabra: o es exacta o no se pone ("Campeones" no es "Campeones 2")
  for (const e of entities) {
    const names = [...Object.values(e.labels || {}), ...Object.values(e.aliases || {}).flat()].map((x) => x.value);
    const score = Math.max(0, ...names.map((n) => similar(said, n)));
    if (score < need) continue;
    const service = services.find((s) => claim(e, SERVICES[s]));
    if (!service) continue;
    const isShow = !!(e.claims?.P4983 || e.claims?.P2437 || e.claims?.P1113);
    found.push({
      service, id: claim(e, SERVICES[service]), score, fits: !kind || (kind === 'serie') === isShow,
      fame: Object.keys(e.sitelinks || {}).length, title: (e.labels?.es || e.labels?.mul || e.labels?.en || { value: names[0] }).value,
    });
  }
  const tier = (x) => Math.round(x.score * 20);
  found.sort((a, b) => tier(b) - tier(a) || b.fits - a.fits || b.fame - a.fame);
  return found[0] || null;
}

async function api(base, params, again = true) {
  const res = await fetch(`${base}?${new URLSearchParams({ ...params, format: 'json', origin: '*' })}`, { signal: AbortSignal.timeout(8000) });
  const data = res.ok ? await res.json() : { error: { code: String(res.status) } };
  if (!data.error) return data;
  if (again && /busy|429|503/.test(data.error.code)) { // catálogo saturado: un solo reintento
    await new Promise((r) => setTimeout(r, 1500));
    return api(base, params, false);
  }
  throw new Error(`catalogo ${data.error.code}`);
}

const entities = async (ids) => Object.values((await api(API, { action: 'wbgetentities', ids: ids.join('|'), props: 'labels|aliases|claims|sitelinks', languages: 'es|es-419|en|mul' })).entities || {});

/** Busca un título. Devuelve { service, id, title } o null si no está en el catálogo. */
export async function findTitle(said, services = ['netflix'], kind = '') {
  const text = said.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim();
  if (!text) return null;
  const only = `haswbstatement:${services.map((s) => SERVICES[s].prop).join('|')}`;
  const hits = (await api(API, { action: 'query', list: 'search', srsearch: `${text} ${only}`, srlimit: '12', srnamespace: '0', srprop: '' })).query?.search || [];
  const found = hits.length ? pick(await entities(hits.map((h) => h.title)), said, services, kind) : null;
  if (found) return found;
  // Segundo intento: Wikipedia en español conoce los nombres de aquí ("No mires arriba" = Don't Look Up).
  const q = (await api('https://es.wikipedia.org/w/api.php', { action: 'query', generator: 'prefixsearch', gpssearch: text, gpslimit: '5', redirects: '1', prop: 'pageprops', ppprop: 'wikibase_item' })).query;
  const pages = Object.values(q?.pages || {}).filter((p) => p.pageprops?.wikibase_item);
  if (!pages.length) return null;
  const bare = (t) => t.replace(/ \([^)]*\)$/, ''); // "Roma (película de 2018)" -> "Roma"
  const list = await entities(pages.map((p) => p.pageprops.wikibase_item));
  for (const e of list) {
    const page = pages.find((p) => p.pageprops.wikibase_item === e.id);
    const names = [page?.title, ...(q.redirects || []).filter((r) => r.to === page?.title).map((r) => r.from)].filter(Boolean);
    e.aliases = { ...e.aliases, wiki: names.map((n) => ({ value: bare(n) })) };
  }
  return pick(list, said, services, kind);
}
