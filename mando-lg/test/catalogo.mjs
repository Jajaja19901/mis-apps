// Consulta REAL al catálogo (necesita internet; no forma parte de npm test).
import { findTitle } from '../src/voice/titles.js';
const real = globalThis.fetch;
globalThis.fetch = (u, o) => real(u, { ...o, headers: { 'user-agent': 'mando-lg-test/1.0 (github.com/Jajaja19901/mis-apps)' } });
const netflix = ['El hoyo', 'La casa de papel', 'Stranger Things', 'Élite', 'La sociedad de la nieve', 'El juego del calamar', 'Breaking Bad', 'Peaky Blinders', 'Black Mirror', 'Narcos', 'Bajocero', 'Berlín', 'Roma', 'El irlandés', 'No mires arriba', 'Miércoles', 'Las chicas del cable', 'Ocho apellidos vascos', 'Campeones', 'Shrek', 'Gladiator', 'El niño', 'Vis a vis', 'Aquí no hay quien viva', 'Nowhere'];
const prime = ['The Boys', 'Reacher', 'Los anillos de poder', 'Fallout', 'Culpa mía', 'Jack Ryan', 'Campeones', 'Gladiator', 'Argentina 1985', 'El Cid'];
for (const [s, list] of [['netflix', netflix], ['prime', prime]]) {
  let ok = 0;
  for (const t of list) {
    const t0 = Date.now(); let r;
    try { r = await findTitle(t, [s]); } catch (e) { r = { title: 'ERROR ' + e.message, id: '' }; }
    if (r?.id) ok++;
    console.log(`CAT ${s} | ${t} -> ${r ? `${r.title} (${r.id}) fama ${r.fame} parecido ${r.score?.toFixed(2)}` : 'NO ESTA'} ${Date.now() - t0}ms`);
    await new Promise((z) => setTimeout(z, 300));
  }
  console.log(`CAT TOTAL ${s} ${ok}/${list.length}`);
}
const r = await real('https://www.wikidata.org/w/api.php?action=query&format=json&origin=*', { headers: { origin: 'https://localhost', 'user-agent': 'mando-lg-test/1.0' } });
console.log('CAT CORS', r.headers.get('access-control-allow-origin'));
