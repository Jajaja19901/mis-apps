// Speech to text. Android app: the system recogniser (WebView has none). Browsers: Web Speech API (needs https).
const cap = globalThis.Capacitor;
const native = cap?.isNativePlatform?.() ? cap.registerPlugin('SpeechRecognition') : null;
const SR = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition;
let rec = null;

export const speechSupport = () => {
  if (native) return { ok: true };
  if (!SR) return { ok: false, why: 'Aquí no hay reconocimiento de voz. Escribe la orden.' };
  if (!globalThis.isSecureContext) return { ok: false, why: 'El micrófono necesita una dirección https://.' };
  return { ok: true };
};

/** Listen once. Resolves with the possible texts, best first ([] if nothing was heard). onInterim(text) is called while speaking (browsers only). */
export async function listen(onInterim = () => {}) {
  if (native) {
    const perm = await native.requestPermissions().catch(() => ({ speechRecognition: 'denied' }));
    if (perm.speechRecognition !== 'granted') throw new Error('No has dado permiso para el micrófono');
    const r = await native.start({ language: 'es-ES', maxResults: 3, partialResults: false, popup: false });
    return (r?.matches || []).map((x) => x.trim()).filter(Boolean);
  }
  return new Promise((resolve, reject) => {
    rec = new SR(); rec.lang = 'es-ES'; rec.interimResults = true; rec.maxAlternatives = 3; rec.continuous = false;
    let finalText = '', others = [];
    rec.onresult = (e) => {
      let interim = '';
      finalText = '';
      for (const r of e.results) {
        if (r.isFinal) { finalText += r[0].transcript; others = [...r].slice(1).map((a) => a.transcript.trim()); } else interim += r[0].transcript;
      }
      onInterim(interim || finalText);
    };
    rec.onerror = (e) => { if (e.error !== 'no-speech' && e.error !== 'aborted') reject(new Error(`Mic: ${e.error}`)); };
    rec.onend = () => resolve([finalText.trim(), ...others].filter(Boolean));
    rec.start();
  });
}

export function stopListening() { if (native) native.stop().catch(() => {}); else rec?.stop(); }
// Spoken replies: the platform's speechSynthesis where it exists, else (Android WebViews without it) the system TTS through the app.
const tts = globalThis.speechSynthesis;
const nativeTts = cap?.isNativePlatform?.() ? cap.registerPlugin('TrustSocket') : null;
export const canSpeak = () => !!(tts || nativeTts);
export const speak = (text) => {
  if (tts) { tts.cancel(); const u = new SpeechSynthesisUtterance(text); u.lang = 'es-ES'; tts.speak(u); }
  else nativeTts?.speak({ text, lang: 'es-ES' }).catch(() => {});
};
export const stopSpeaking = () => { if (tts) tts.cancel(); else nativeTts?.stopSpeak().catch(() => {}); };
