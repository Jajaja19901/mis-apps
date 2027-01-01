// Órdenes de voz en español. Devuelve la misma lista de pasos que commands.js, o null si no entiende.
import { z } from 'zod';

const U = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince',
  'dieciseis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidos', 'veintitres', 'veinticuatro', 'veinticinco', 'veintiseis',
  'veintisiete', 'veintiocho', 'veintinueve'];
const D = { treinta: 30, cuarenta: 40, cincuenta: 50, sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };

// minúsculas y sin tildes (la ñ pasa a n)
export const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function numbers(t) {
  t = t.replace(/\b(treinta|cuarenta|cincuenta|sesenta|setenta|ochenta|noventa)(?: y (un|uno|dos|tres|cuatro|cinco|seis|siete|ocho|nueve))?\b/g,
    (_, d, u) => String(D[d] + (u ? (u === 'un' ? 1 : U.indexOf(u)) : 0)));
  t = t.replace(/\b(?:cien|ciento)\b/g, '100').replace(/\bmedia hora\b/g, '30 minutos').replace(/\b(?:una|un) hora\b/g, '60 minutos');
  return t.replace(/\b[a-z]+\b/g, (w) => (U.includes(w) ? String(U.indexOf(w)) : w));
}

// "súbeme", "me pones", "quiero ver" ... -> la orden sencilla
const NATURAL = [
  [/^(?:me|nos) (?=\w)/, ''],
  [/^(?:sube|subir|subes)(?:me|le)?\b/, 'sube'], [/^(?:baja|bajar|bajas)(?:me|le)?\b/, 'baja'],
  [/^(?:pones|ponle|poner|pon me)\b/, 'pon'], [/^(?:abres|abrirme|abrir)\b/, 'abre'], [/^(?:buscas|buscar)\b/, 'busca'],
  [/^(?:quitas|quitale|quitar)\b/, 'quita'], [/^(?:apagas|apagar)\b/, 'apaga'], [/^(?:enciendes|encender)\b/, 'enciende'],
  [/^(?:(?:me )?gustaria )?ver (?=\w)/, 'abre '], [/^pausa(?:me|la|lo)\b/, 'pausa'],
  [/^quita (?:la )?voz$/, 'silencio'],
  [/^(?:pon |sube )?(?:el )?volumen (?:al maximo|a tope)$/, 'volumen 100'],
  [/^(?:pon |baja )?(?:el )?volumen (?:al minimo)$/, 'volumen 5'],
  [/^(?:pon |sube |baja )?(?:el )?volumen a la mitad$/, 'volumen 50'],
];
const natural = (t) => NATURAL.reduce((s, [re, to]) => s.replace(re, to), t);

export function normalizeEs(text) {
  let t = plain(text).replace(/[^a-z0-9+&\s,;]/g, ' ');
  t = numbers(t).trim().replace(/^(oye|oiga|hey) /, '');
  t = t.replace(/\b(por favor|porfa|gracias|vale|venga|a ver|puedes|podrias|quiero que|quiero|necesito que)\b/g, ' ');
  t = t.replace(/\b(?:en|de|a) (?:la )?(?:tele|television|tv)\b/g, ' ').replace(/\b(?:la )?(?:tele|television)\b/g, ' ');
  return natural(t.replace(/\s+/g, ' ').trim());
}

const step = (action, args, say, extra = {}) => ({ action, args, say, ...extra });
const DIR = { arriba: 'UP', abajo: 'DOWN', izquierda: 'LEFT', derecha: 'RIGHT' };
const key = (button, say) => step('press_button', { button }, say);
const media = (command, say) => step('media_control', { command }, say);
const vol = (v) => { const n = Math.max(0, Math.min(100, v)); return step('set_volume', { volume: n }, `Volumen ${n}`); };

function volumeDelta(sign, amount, ctx) {
  if (typeof ctx?.volume === 'number') return vol(ctx.volume + sign * amount);
  return step('volume_step', { direction: sign > 0 ? 'up' : 'down' }, sign > 0 ? 'Más alto' : 'Más bajo');
}

const KEYS = [
  [/^(ok|okey|aceptar|acepta|seleccionar|selecciona|entrar|confirmar|confirma|si|elige (?:este|esto|ese))$/, 'ENTER', 'OK'],
  [/^(?:ve |ir |vuelve |volver )?(?:al |a la )?(inicio|menu principal|pantalla principal)$|^casa$/, 'HOME', 'Inicio'],
  [/^(?:ve |ir |vete |echa )?(?:para )?(atras|volver|vuelve|regresa|regresar|retrocede)$/, 'BACK', 'Atrás'],
  [/^(salir|sal|salte|cerrar|cierra)(?: de (?:aqui|esto))?$/, 'EXIT', 'Salir'],
  [/^(?:abre |abrir |ve a |pon )?(?:el |los )?(menu|ajustes|configuracion|opciones)$/, 'MENU', 'Ajustes'],
  [/^(?:pon |dame |ver )?(?:la )?(info|informacion)$/, 'INFO', 'Información'],
  [/^(?:abre |pon |ver )?(?:la )?(guia|programacion)(?: de canales)?$/, 'GUIDE', 'Guía'],
  [/^(?:pon |quita |activa |desactiva )?(?:los )?subtitulos$/, 'CC', 'Subtítulos'],
  [/^(?:pon |abre )?(?:la )?lista(?: de canales)?$/, 'LIST', 'Lista de canales'],
  [/^(?:abre |pon )?(?:el )?menu rapido$/, 'QMENU', 'Menú rápido'],
  [/^(?:abre |pon |ver )?(?:los )?favoritos$/, 'FAVORITES', 'Favoritos'],
  [/^(?:abre |pon )?(?:la )?(busqueda|lupa)$|^buscar$/, 'SEARCH', 'Buscar'],
  [/^(grabar|graba)$/, 'RECORD', 'Grabar'],
  [/^(?:canal )?(anterior canal|canal anterior visto|ultimo canal)$/, 'FLASHBACK', 'Último canal'],
];
const COLORS = { rojo: 'RED', verde: 'GREEN', amarillo: 'YELLOW', azul: 'BLUE' };

function segment(t, ctx) {
  let m;
  if (!t || t.length > 90) return null;

  // volumen y sonido
  if ((m = t.match(/^(?:pon(?:me)? |sube |baja |ajusta )?(?:el )?volumen (?:al?|en) (\d{1,3})(?: por ciento)?$/)) || (m = t.match(/^(?:pon(?:me)? )?(?:el )?volumen (\d{1,3})$/))) return [vol(+m[1])];
  if (/^(silencio|silencia(?:lo|la)?|silenciar|quita (?:el )?(?:sonido|volumen|audio)|callate|calla|mute)$/.test(t)) return [step('set_mute', { mute: true }, 'Silenciado')];
  if (/^(?:pon |activa |devuelve |vuelve a poner )(?:el )?(?:sonido|audio)$|^(quita (?:el )?(?:silencio|mute)|con sonido)$/.test(t)) return [step('set_mute', { mute: false }, 'Sonido activado')];
  const up = /^(sube|subelo|subele|subir|aumenta|mas alto|mas volumen|no (?:se )?oigo|no se oye)\b|muy bajo|demasiado bajo/.test(t);
  const down = /^(baja|bajalo|bajale|bajar|reduce|mas bajo|menos volumen)\b|muy alto|demasiado alto|muy fuerte/.test(t);
  if ((up || down) && (/volumen|sonido|voz|audio|alto|bajo|fuerte|oigo|oye/.test(t) || /^(sube|subelo|subele|baja|bajalo|bajale)( un poco| mucho| \d+)?$/.test(t))) {
    const n = t.match(/\b(\d{1,2})\b/);
    return [volumeDelta(up ? 1 : -1, n ? +n[1] : /mucho|bastante/.test(t) ? 15 : /poco|poquito/.test(t) ? 3 : 5, ctx)];
  }

  // temporizador de apagado
  if (/^(cancela|quita|anula) (?:el )?(temporizador|apagado)/.test(t)) return [step('sleep_timer', { minutes: 0 }, 'Temporizador cancelado')];
  if ((m = t.match(/^(?:apaga(?:la|te)?|apagar|temporizador)(?: dentro)?(?: en| de)? (\d{1,3}) minutos?$/)) && +m[1] > 0) return [step('sleep_timer', { minutes: +m[1] }, `Apagaré la tele en ${m[1]} minutos. Deja la app abierta`)];

  // pantalla y encendido
  if (/^(apaga|quita) (?:la )?pantalla$/.test(t)) return [step('screen_off', {}, 'Pantalla apagada')];
  if (/^(enciende|pon) (?:la )?pantalla$/.test(t)) return [step('screen_on', {}, 'Pantalla encendida')];
  if (/^(apaga|apagala|apagate|apagar|apagado|buenas noches)$/.test(t)) return [step('power_off', {}, 'Apagando')];
  if (/^(enciende|enciendela|enciendete|encender|prende|prendela|despierta)$/.test(t)) return [step('power_on', {}, 'Encendiendo')];

  // cruceta
  if ((m = t.match(/^(?:ve |mueve |ir |pulsa |baja |sube )?(?:hacia |para |a la )?(arriba|abajo|izquierda|derecha)(?: (\d{1,2}))?(?: vez| veces)?$/))) {
    const n = Math.min(+m[2] || 1, 15);
    return [step('press_sequence', { buttons: Array(n).fill(DIR[m[1]]), delay_ms: 300 }, `${m[1]}${n > 1 ? ` ${n}` : ''}`)];
  }

  // reproducción
  if (/^(play|reproduce|reproducir|reanuda|reanudar|continua|continuar|dale|quita (?:la )?pausa)$|^(?:dale al |pon )play$/.test(t)) return [media('play', 'Reproduciendo')];
  if (/^(pausa|pausar|pausalo|pon (?:la )?pausa|pon en pausa)$/.test(t)) return [media('pause', 'Pausa')];
  if (/^(para|parar|paralo|stop|deten|detener)$/.test(t)) return [media('stop', 'Parado')];
  if (/^(rebobina|rebobinar|retrocede el video|tira para atras)$/.test(t)) return [media('rewind', 'Rebobinando')];
  if (/^(avanza|avanzar|adelanta|adelantar|pasa(?: para)? adelante)$/.test(t)) return [media('fastForward', 'Avanzando')];

  // canales
  if (/^(?:(?:sube|siguiente|proximo) (?:de |el )?canal|canal (?:siguiente|arriba)|cambia de canal)$/.test(t)) return [step('channel_step', { direction: 'up' }, 'Canal siguiente')];
  if (/^(?:(?:baja|anterior) (?:de |el )?canal|canal (?:anterior|abajo))$/.test(t)) return [step('channel_step', { direction: 'down' }, 'Canal anterior')];
  if ((m = t.match(/^(?:pon(?:me)? |ve al |cambia al )?(?:el )?canal (\d{1,4})$/))) return [step('press_sequence', { buttons: [...m[1]].concat('ENTER'), delay_ms: 300 }, `Canal ${m[1]}`)];

  // entradas, números y colores
  if ((m = t.match(/^(?:(?:pon|ve al?|cambia al?|abre) )?(?:(?:el|la) )?(?:hdmi|h d m i|entrada) ?(\d)$/))) return [step('switch_input', { id: `HDMI_${m[1]}` }, `HDMI ${m[1]}`)];
  if ((m = t.match(/^(?:pulsa |marca )?(?:el )?(?:numero )?(\d)$/))) return [key(m[1], m[1])];
  if ((m = t.match(/^(?:pulsa |boton )?(?:el )?(?:boton )?(rojo|verde|amarillo|azul)$/))) return [key(COLORS[m[1]], `Botón ${m[1]}`)];
  for (const [re, k, say] of KEYS) if (re.test(t)) return [key(k, say)];

  // texto
  if (/^(borra|borrar)$/.test(t)) return [step('delete_text', { count: 1 }, 'Borrado')];
  if (/^borra(?:r)? todo$/.test(t)) return [step('delete_text', { count: 100 }, 'Borrado todo')];
  if ((m = t.match(/^(?:escribe|escribir|teclea) (.+)$/))) return [step('send_text', { text: m[1].slice(0, 200), submit: false }, `Escribiendo ${m[1].slice(0, 30)}`)];
  if ((m = t.match(/^(?:busca|buscame) (.+)$/))) return [step('send_text', { text: m[1].slice(0, 200), submit: true }, `Buscando ${m[1].slice(0, 30)}`)];
  if ((m = t.match(/^(?:mensaje|muestra el mensaje|pon el mensaje) (.+)$/))) return [step('show_toast', { message: m[1].slice(0, 200) }, 'Mensaje enviado')];

  // cerrar y abrir apps
  if ((m = t.match(/^(?:cierra|cerrar|quita) (?:la app (?:de )?|la aplicacion (?:de )?)?(.+)$/))) return [step('close_app', { name: m[1] }, `Cerrando ${m[1]}`)];
  if ((m = t.match(/^(?:abre|abrir|abreme|pon|ponme|lanza|inicia|ve a|vete a|entra en|entra a|cambia a) (?:(?:la|el) (?:app|aplicacion)(?: de)? )?(.+)$/))) {
    return [step('open_app', { name: m[1] }, `Abriendo ${m[1]}`)];
  }
  // solo el nombre de la app: "youtube", "netflix"
  if (t.split(' ').length <= 3 && t.length >= 2 && !/^\d+$/.test(t)) return [step('open_app', { name: t, exact: true }, `Abriendo ${t}`, { soft: true })];
  return null;
}

const YT = '(?:you ?tube|yutub|yutube)';
const YT_SEARCH = [
  new RegExp(`^(?:abre ${YT} y )?(?:busca|buscame|buscar) en ${YT} (.+)$`),
  new RegExp(`^(?:abre ${YT} y )?(?:busca|buscame|buscar|pon|ponme) (.+) en ${YT}$`),
  new RegExp(`^(?:abre |pon )?${YT} y (?:busca|buscame|buscar) (.+)$`),
];
const ytStep = (query) => step('youtube_search', { query: query.slice(0, 200) }, `Buscando ${query.slice(0, 40)} en YouTube`);

// Devuelve a lo que se busca o escribe sus tildes y eñes originales.
function restore(steps, text) {
  const words = new Map((String(text).toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map((w) => [plain(w), w]));
  const back = (s) => s.replace(/[a-z0-9]+/g, (w) => words.get(w) || w);
  for (const s of steps) {
    const k = ['query', 'text', 'message'].find((x) => typeof s.args[x] === 'string');
    if (!k) continue;
    const old = s.args[k];
    s.args[k] = back(old);
    s.say = s.say.replace(old.slice(0, 30), s.args[k].slice(0, 30));
  }
  return steps;
}

// "accede a Netflix y ponme la película X", "pon X en Prime", "ponme la serie X"
const SERVICE = [[/^ne[tf]? ?fli[xs]$|^netfli[xs]$/, 'netflix'], [/^(?:amazon )?prime(?: video)?$|^amazon(?: video)?$/, 'prime']];
const APP = '(netfli[xs]|nefli[xs]|net fli[xs]|amazon prime video|amazon prime|amazon video|amazon|prime video|prime|disney plus|disney|hbo max|hbo|movistar plus|movistar|filmin|skyshowtime|atresplayer|rtve play|rtve|mitele|apple tv)';
const PUT = '(?:pon(?:me|nos|er|erme)?|reproduce(?:me)?|busca(?:me)?|ver|abre(?:me)?|echa(?:me)?|quiero ver)';
const KIND = '(?:(?:la |el |una |esta )?(pelicula|peli|serie|documental)(?: de| llamada| que se llama)? )?';
const PLAY = [
  { re: new RegExp(`^(?:(?:accede|entra|abre|abreme|ve|vete|metete|pon|ponme) )?(?:(?:a|en) )?${APP} (?:y )?(?:me )?${PUT} ${KIND}(.+)$`), app: 1, kind: 2, title: 3 },
  { re: new RegExp(`^(?:quiero )?(?:me )?${PUT} ${KIND}(.+) (?:en|de) ${APP}$`), app: 3, kind: 1, title: 2 },
  { re: new RegExp(`^(?:quiero )?(?:me )?${PUT} (?:la |el |una |esta )?(pelicula|peli|serie|documental)(?: de| llamada| que se llama)? (.+)$`), kind: 1, title: 2 },
];

function playTitle(text, ctx) {
  // Se trabaja palabra a palabra para devolver el título tal como se dijo ("Ocho apellidos vascos", no "8 apellidos").
  const words = (String(text).match(/[\p{L}\p{N}]+/gu) || []);
  const t = words.map(plain).join(' ').replace(/ (?:por favor|porfa|gracias)$/, '').replace(/ en la (?:tele|television)$/, '');
  for (const { re, app, kind, title } of PLAY) {
    const m = t.match(re);
    if (!m) continue;
    const name = m[title];
    // "abre Netflix y pon el volumen a 20" o "... y pon YouTube" no son películas
    const other = segment(normalizeEs(`pon ${name}`), ctx);
    if (other && other[0].action !== 'open_app') return null;
    if (new RegExp(`^(?:you ?tube|spotify|${APP})$`).test(name)) return null;
    const start = app === 3 ? t.slice(0, t.lastIndexOf(name, m[0].length - m[app].length - 1)) : t.slice(0, m[0].length - name.length);
    const from = start.trim() ? start.trim().split(' ').length : 0;
    const said = words.slice(from, from + name.split(' ').length).join(' ');
    const service = app ? SERVICE.find(([r]) => r.test(m[app]))?.[1] || '' : '';
    const k = m[kind] === 'serie' ? 'serie' : m[kind] ? 'peli' : '';
    return [step('play_title', { query: said.slice(0, 80), service, app: app ? m[app] : '', kind: k }, `Poniendo ${said}`)];
  }
  return null;
}

export function parseSpanish(text, ctx = {}) {
  const t = normalizeEs(text);
  if (!t) return null;
  // "pon X en Netflix y sube el volumen": primero la película, luego el resto
  const tail = String(text).match(/^(.+) y ((?:sube|baja|volumen|silencia|pon (?:el )?volumen)(?: .*)?)$/i);
  if (tail) {
    const first = playTitle(tail[1], ctx), rest = first && parseSpanish(tail[2], ctx);
    if (rest) return [...first, ...rest];
  }
  const play = playTitle(text, ctx);
  if (play) return play;
  for (const re of YT_SEARCH) {
    const m = t.match(re);
    if (m) return restore([ytStep(m[1])], text);
  }
  // "escribe/busca/mensaje ..." se queda con la frase entera, aunque lleve "y"
  const parts = /^(escribe|escribir|teclea|busca|buscame|mensaje|muestra el mensaje|pon el mensaje) /.test(t)
    ? [t] : t.split(/\s*(?:,|;|\by luego\b|\by despues\b|\bluego\b|\bdespues\b|\by\b)\s*/).filter(Boolean);
  const steps = [];
  for (const p of parts) {
    const s = segment(natural(p.trim()), ctx);
    if (!s) return null;
    steps.push(...s);
  }
  // con YouTube en pantalla, "busca ..." busca dentro de YouTube
  if (/youtube/.test(ctx.app || '')) {
    steps.forEach((s, i) => { if (s.action === 'send_text' && s.args.submit) steps[i] = ytStep(s.args.text); });
  }
  return steps.length && steps.length <= 6 ? restore(steps, text) : null;
}

// El micrófono da varias interpretaciones: se usa la primera que sea una orden.
// Una orden clara gana a "abrir la app que se llame así".
export function bestParse(texts, ctx = {}) {
  let soft = null;
  for (const text of texts) {
    const steps = parseSpanish(text, ctx);
    if (!steps) continue;
    if (!steps.some((s) => s.soft)) {
      // si el micrófono dudó con el título, se guardan las otras versiones por si la primera no existe
      const p = steps.find((s) => s.action === 'play_title');
      if (p) p.args.alts = texts.map((x) => parseSpanish(x, ctx)?.find((s) => s.action === 'play_title')?.args.query).filter((q) => q && q !== p.args.query);
      return { text, steps };
    }
    soft ||= { text, steps };
  }
  return soft;
}

// Manos libres: solo cuenta lo que empieza por "tele". Devuelve la orden sin esa palabra, o null.
export function afterWake(text) {
  const m = String(text || '').match(/^\s*(?:(?:oye|ok|vale|hey)[\s,]+)?(?:la\s+)?(?:tele|televisi[oó]n|tv)(?![\p{L}\p{N}])[\s,.:]*(.*)$/iu);
  return m ? m[1].trim() : null;
}

// Rutinas: si lo dicho es el nombre de una, se cambia por sus órdenes.
export function expandRoutine(texts, routines = []) {
  for (const text of texts) {
    const said = normalizeEs(text).replace(/^(?:pon|activa) (?:el |la )?/, '');
    const hit = routines.find((r) => normalizeEs(r.name) === said);
    if (hit) return [hit.orders];
  }
  return texts;
}

// Ejecuta los pasos y contesta en español. `extra` son acciones propias de la app (temporizador).
export async function runEs(steps, byName, extra = {}) {
  const done = []; const said = [];
  for (const s of steps) {
    try {
      let r;
      if (extra[s.action]) r = await extra[s.action](s.args);
      else {
        const a = byName.get(s.action);
        if (!a) throw new Error('no conectado');
        r = await a.run(z.object(a.input).parse(s.args));
      }
      done.push({ name: s.action, input: s.args, ok: true });
      said.push(r?.say ? r.say : s.action === 'open_app' && r?.title ? `Abriendo ${r.title}` : s.action === 'close_app' && r?.title ? `Cierro ${r.title}` : s.say);
    } catch (e) {
      // "ponme Stranger Things": no es una app, así que se prueba como película o serie
      if (s.action === 'open_app' && !s.soft && extra.play_title && /is not installed/.test(e.message)) {
        const r = await extra.play_title({ query: s.args.name, service: '', app: '', kind: '', quiet: true }).catch(() => null);
        if (r) { done.push({ name: 'play_title', input: s.args, ok: true }); said.push(r.say); continue; }
      }
      done.push({ name: s.action, input: s.args, ok: false });
      said.push(s.soft ? `No he entendido «${s.args.name}»` : /is not installed/.test(e.message) ? `No encuentro «${s.args.name}» en la tele`
        : /MAC/.test(e.message) ? 'Conéctate una vez con la tele encendida y luego podré encenderla' : 'No he podido hacerlo. Comprueba que la tele está conectada');
      break;
    }
  }
  return { reply: `${said.join('. ')}.`, actions: done, local: true };
}
