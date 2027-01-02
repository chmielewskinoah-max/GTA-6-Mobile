// Ladebildschirm: Balken, der nie zurückspringt, Atempausen für den Browser und ein Gedächtnis für abgebrochene Starts.
//
// Während die Welt gebaut wird, steht das Programm immer wieder kurz still. Eine gewöhnliche CSS-Überblendung rechnet
// danach vom veralteten Stand weiter – der Balken hüpfte zurück. Deshalb bekommt jede Bewegung hier ihren Anfang und ihr
// Ende selbst vorgegeben und läuft von allein weiter, auch wenn gerade gebaut wird.

const SCHNELL = 260; // ms bis zum neuen Stand
const KRIECHEN = 5000; // danach langsam weiter, damit man sieht, dass etwas passiert
const VOR = 0.03;
const KEY = 'opencity.laden.v1';

const balken = document.getElementById('load-fill');
const zeile = document.getElementById('load-text');

let von = 0.02;
let bis = 0.02;
let ende = 0.02;
let seit = 0;
let lauf = null;
let atem = performance.now();

/** Was der Balken gerade zeigt */
function stand(t) {
  const d = t - seit;
  if (d < SCHNELL) return von + ((bis - von) * d) / SCHNELL;
  return bis + (ende - bis) * Math.min(1, (d - SCHNELL) / KRIECHEN);
}

/** Balken auf p (0..1) stellen; kleiner als jetzt wird er nie */
export function fuelle(p, text) {
  const t = performance.now();
  von = stand(t);
  bis = Math.max(p, von);
  ende = Math.max(bis, Math.min(0.99, bis + VOR));
  if (p >= 1) bis = ende = 1;
  seit = t;
  if (text) zeile.textContent = text;
  const S = (v) => ({ transform: `scaleX(${v})` });
  if (balken.animate) {
    const alt = lauf;
    lauf = balken.animate([{ ...S(von), offset: 0 }, { ...S(bis), offset: SCHNELL / (SCHNELL + KRIECHEN) }, { ...S(ende), offset: 1 }], { duration: SCHNELL + KRIECHEN, fill: 'forwards' });
    alt?.cancel();
  } else balken.style.transform = S(bis).transform;
}

/** Den Browser zeichnen lassen (Balken, Bilder, gedrehtes Handy) */
export function breathe() {
  return new Promise((resolve) => {
    let done = false;
    const go = () => {
      if (done) return;
      done = true;
      setTimeout(() => { atem = performance.now(); resolve(); }, 0);
    };
    requestAnimationFrame(go);
    setTimeout(go, 150); // im Hintergrund gibt es keine Bildwechsel – trotzdem weiterladen
  });
}

/** Zwischenschritt: Balken weiter, und eine Atempause, wenn die letzte länger als 140 ms her ist */
export async function schritt(p) {
  if (performance.now() - atem < 140) return;
  fuelle(p);
  await breathe();
}

// ---------- abgebrochene Starts ----------
// Beendet das Handy die Seite beim Laden (zu wenig Speicher), lädt Safari sie von selbst neu. Der Merker bleibt dann stehen.
let alt = null;
try { alt = JSON.parse(localStorage.getItem(KEY)); } catch { /* kein Speicher */ }
/** Letzter Start wurde abgebrochen: { p: Stand 0..1, n: wie oft hintereinander } oder null */
export const abbruch = alt && alt.p > 0 ? { p: alt.p, n: alt.n || 1 } : null;
let offen = true;

/** Stand merken (vor jeder größeren Etappe) */
export function merke(p) {
  if (!offen) return;
  try { localStorage.setItem(KEY, JSON.stringify({ p, n: (abbruch?.n || 0) + 1 })); } catch { /* egal */ }
}
/** Laden geschafft – oder die Seite wurde ganz normal verlassen */
export function geladen() {
  offen = false;
  try { localStorage.removeItem(KEY); } catch { /* egal */ }
}
window.addEventListener('pagehide', () => { if (offen) geladen(); });
