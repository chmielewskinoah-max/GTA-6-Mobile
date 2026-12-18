// Sichtbare Spielfläche.
// Als Homescreen-App auf iPad und iPhone (durchsichtige Statusleiste „black-translucent“) beginnt
// der Inhalt unter der Statusleiste, iOS meldet das Fenster aber um deren Höhe zu kurz: unten blieb
// ein Balken in Hintergrundfarbe. Die Lücke wird hier gemessen (Bildschirmgröße bzw. 100vh gegen
// die gemeldete Fensterhöhe) und als CSS-Variable --vgap gesetzt. Spielbild und Vollbild-Ebenen
// werden darum nach unten verlängert, Projektionen auf den Bildschirm rechnen mit viewH().
// Nur in der iOS-App (navigator.standalone) – im Browser und auf anderen Geräten bleibt alles gleich.

const MAX_GAP = 80; // mehr fehlt nie (Statusleiste); größere Unterschiede = geteilter Bildschirm o. Ä.
let gap = 0;
let base = 0;
let probe = null;

/** Lücke unter dem gemeldeten Fenster neu messen. Liefert true, wenn sie sich geändert hat. */
export function measureViewport() {
  const root = document.documentElement;
  base = root.clientHeight || window.innerHeight; // Höhe, auf die sich position:fixed bezieht
  let full = base;
  if (navigator.standalone === true) {
    if (!probe && document.body) {
      probe = document.createElement('div');
      probe.style.cssText = 'position:fixed;left:0;top:0;width:1px;height:100vh;visibility:hidden;pointer-events:none';
      document.body.appendChild(probe);
    }
    const ok = (h) => h > base && h - base <= MAX_GAP;
    if (ok(window.innerHeight)) full = Math.max(full, window.innerHeight);
    if (probe && ok(probe.offsetHeight)) full = Math.max(full, probe.offsetHeight);
    // Bildschirm (Hoch- oder Querformat): nur wenn das Fenster die volle Breite hat
    const a = screen.width;
    const b = screen.height;
    for (const [W, H] of [[Math.max(a, b), Math.min(a, b)], [Math.min(a, b), Math.max(a, b)]]) {
      if (Math.abs(window.innerWidth - W) <= 2 && ok(H)) full = Math.max(full, H);
    }
  }
  const g = Math.round(full - base);
  if (g === gap) return false;
  gap = g;
  root.style.setProperty('--vgap', `${gap}px`);
  return true;
}

/** Breite der Spielfläche in CSS-Pixeln. */
export const viewW = () => window.innerWidth;
/** Höhe der Spielfläche in CSS-Pixeln (inklusive der gemessenen Lücke; sonst wie bisher innerHeight). */
export const viewH = () => (gap ? base + gap : window.innerHeight);
/** Gemessene Lücke in CSS-Pixeln (0 außerhalb der iOS-App). */
export const viewGap = () => gap;
