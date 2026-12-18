// Bildfläche in der iPad-/iPhone-App vom Home-Bildschirm.
//
// Fehler in iOS/iPadOS (WebKit-Bug 301108): Eine Home-Bildschirm-App mit durchsichtiger Statusleiste
// („black-translucent“ + viewport-fit=cover) bekommt beim Start ein Fenster, das um die Höhe der
// Statusleiste zu kurz ist – solange die Seite selbst nicht höher ist als dieses Fenster. Unterhalb
// davon zeichnet iOS gar nichts, man sieht nur die Hintergrundfarbe (der Balken unten). Ein größeres
// Spielbild hilft darum nicht (so war es in 0.39.0 versucht, ohne Wirkung).
//
// Abhilfe (von anderen Entwicklern auf echten Geräten gemessen): Die Seite (html) wird mindestens
// so hoch wie der ganze Bildschirm. Dann vergrößert iOS das Fenster nach ca. 0,5–1 s auf den vollen
// Bildschirm und meldet ein „resize“ – das Spielbild passt sich dort an.
// Die CSS-Regel steht in style.css (nur iOS, nur als App); hier wird die genaue Bildschirmhöhe als
// --app-h gesetzt, damit die Seite nach dem Vergrößern nicht höher ist als der Bildschirm.

let appH = 0;

/** Läuft das Spiel als App vom Home-Bildschirm (iOS/iPadOS)? */
export const isIosApp = () => navigator.standalone === true;

/** Bildschirmhöhe für die Seite neu bestimmen (bei Start, Drehen und Größenänderung). */
export function measureViewport() {
  if (!isIosApp()) return false;
  const root = document.documentElement;
  // Bildschirm im Hoch- oder Querformat – nur wenn das Fenster die volle Breite hat
  // (nicht im geteilten Bildschirm oder in einem verkleinerten Fenster)
  const a = screen.width;
  const b = screen.height;
  let h = 0;
  for (const [W, H] of [[Math.max(a, b), Math.min(a, b)], [Math.min(a, b), Math.max(a, b)]]) {
    if (Math.abs(window.innerWidth - W) <= 2) h = H;
  }
  // Seite war schon verschoben (sollte nicht vorkommen, die Seite scrollt nicht)? Zurück nach oben.
  if (window.scrollY) window.scrollTo(0, 0);
  if (h === appH) return false;
  appH = h;
  if (h) root.style.setProperty('--app-h', `${h}px`);
  else root.style.removeProperty('--app-h');
  return true;
}

/** Breite der Spielfläche in CSS-Pixeln. */
export const viewW = () => window.innerWidth;
/** Höhe der Spielfläche in CSS-Pixeln. */
export const viewH = () => window.innerHeight;

/** Kurze Anzeige für das Pause-Menü (nur in der App): Bildfläche gegen Bildschirm. */
export function viewInfo() {
  if (!isIosApp()) return '';
  const a = screen.width;
  const b = screen.height;
  const land = window.innerWidth > window.innerHeight;
  const sw = land ? Math.max(a, b) : Math.min(a, b);
  const sh = land ? Math.min(a, b) : Math.max(a, b);
  const w = window.innerWidth;
  const h = window.innerHeight;
  const full = Math.abs(w - sw) <= 2 && Math.abs(h - sh) <= 2;
  return `Bild ${w} × ${h} · Bildschirm ${sw} × ${sh}${full ? '' : ` (fehlt ${sh - h})`}`;
}
