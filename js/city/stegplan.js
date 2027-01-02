import { CURB, SEA } from './plan.js';

// Lageplan der Seebrücke: Umriss, Höhe und feste Plätze. Wird vom Bau (seebruecke.js), von der Bodenabfrage
// (world.js) und von der Karte (minimap.js) benutzt. u = Weltkoordinate x (hinaus aufs Meer), v = quer dazu (z − PIER.z).
//   620–656  Widerlager: Rampe und Eingangsbogen auf dem Strand, seitlich gemauert
//   656–684  Steg · 684–712 Budenplatz · 712–748 Steg · 748–812 Kopf mit Riesenrad und Café

export const PIER = {
  z: -56, y: 2.1,
  x0: 619.7, x1: 812,          // unter der Gehwegkante … Seeseite
  rampe: 631,                  // bis hier steigt der Weg an
  mauer: 656,                  // Ende des Widerlagers; danach stehen Pfähle
  bogen: 625.4,                // Mitte des Eingangsbogens
  buden: [684, 712],
  kopf: 748,
  wheel: { x: 773 },
  cafe: { x0: 789.5, x1: 802.5, hw: 9 },
  treppe: [642, 645],          // Stufen zum Strand, beide Seiten
  // Angelsteg an der Nordseite, dicht über dem Wasser
  angel: { x0: 770, x1: 796, v0: -36.2, v1: -31.2, y: SEA + 0.95 },
};

/** Umriss (halbe Breite über x), v ≥ 0; die andere Seite ist gespiegelt */
export const RAND = [[619.7, 8.6], [634, 8.6], [636.4, 6.5], [682, 6.5], [686, 14.5], [710, 14.5], [714, 6.5], [748, 6.5], [748, 20], [758, 30], [802, 30], [812, 20]];

/** halbe Breite des Stegs an der Stelle x (0 = kein Steg) */
export function breite(x) {
  if (x < PIER.x0 || x > PIER.x1) return 0;
  for (let i = RAND.length - 2; i >= 0; i--) {
    const [a, p] = RAND[i]; const [b, q] = RAND[i + 1];
    if (x >= a && b > a) return p + ((q - p) * (x - a)) / (b - a);
  }
  return RAND[0][1];
}

/** Höhe des Gehwegs an der Stegkante, je Meter von v = −10 bis 10 (vor dem Bau eine gute Näherung) */
const GEHWEG = Array.from({ length: 21 }, (_, i) => 1.48 + (i - 10) * 0.0085);
export function anschluss(H) { for (let i = 0; i < 21; i++) GEHWEG[i] = H(PIER.x0, PIER.z + i - 10) + CURB; }

/** Höhe der Bohlen; die Rampe beginnt auf Höhe des Gehwegs */
export function stegHoehe(x, z) {
  if (x >= PIER.rampe) return PIER.y;
  const k = Math.max(0, Math.min(19.999, z - PIER.z + 10)); const i = Math.floor(k);
  const g = GEHWEG[i] + (GEHWEG[i + 1] - GEHWEG[i]) * (k - i);
  const t = Math.max(0, (x - PIER.x0 - 0.7) / (PIER.rampe - PIER.x0 - 0.7));
  return g + 0.012 + (PIER.y - 0.012 - g) * t;
}

/** Bohlenhöhe über (x, z) oder null, wenn dort kein Steg ist */
export function stegAt(x, z) {
  if (x < PIER.x0 || x > PIER.x1 || z < PIER.z - 30 || z > PIER.z + 30) return null;
  return Math.abs(z - PIER.z) <= breite(x) ? stegHoehe(x, z) : null;
}
