// Lógica pura de "Mis apps" (sin navegador), para poder probarla.
// ids = lista ORDENADA de ids elegidas; apps = apps que la tele reporta ahora.

// Las elegidas que aún existen en la tele, en el orden guardado (descarta apps desinstaladas).
export function chosenOrder(apps, ids) {
  const exists = new Set(apps.map((a) => a.id));
  return ids.filter((id) => exists.has(id));
}

// El resto (no elegidas), por orden alfabético.
export function restOrder(apps, ids) {
  const chosen = new Set(ids);
  return apps.filter((a) => !chosen.has(a.id)).slice().sort((a, b) => a.title.localeCompare(b.title, 'es'));
}

// Sube (-1) o baja (+1) una id; devuelve una lista nueva (no muta la original).
export function reorder(ids, id, dir) {
  const i = ids.indexOf(id), j = i + dir;
  const out = ids.slice();
  if (i < 0 || j < 0 || j >= out.length) return out;
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}
