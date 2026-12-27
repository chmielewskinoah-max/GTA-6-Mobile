import { slabHeight } from './plan.js';

// Lageplan des Hafens (Umriss der Kaifläche: SLABS in streets.js). Alles in Metern auf der Karte.

/** Verschiebung von Schiff, Containerbrücken und allem auf dem Containerpier gegenüber ihrem ersten Standort */
export const CDX = 8.6;
export const CDZ = 82.8;
/** Schiffsmitte */
export const SCHIFF = { x: 651.5 + CDX, z: 379.4 + CDZ };
/** Grenze des Containerterminals nach Norden (Drahtzaun mit Schiebetor) und Einfahrt von der Stadt */
export const ZAUN = 424;
export const TOR = { x: 557.4, z: 432 };

/** offene Lagerhalle, First entlang z, Tore in beiden Giebeln */
export const HALLE = { x0: 542, x1: 562, z0: 352, z1: 392 };

/** Höhe der Kaifläche ohne Bordsteinhöhe, wie sie gezeichnet wird (an der Hafenstraße knapp unter dem Gehweg) */
export const kaiGrund = (H, x, z) => slabHeight(H, x, z) - (x < 540 && z < 444 ? 0.05 : 0);

/** Höhe auf den gezeichneten 4-m-Dreiecken: h(x, z) an den Rasterpunkten, dazwischen eben wie in ground.js und terrain.js */
export const aufDreiecken = (h) => (x, z) => {
  const i = Math.floor(x / 4) * 4; const j = Math.floor(z / 4) * 4; const fx = (x - i) / 4; const fz = (z - j) / 4; const a = h(i, j); const d = h(i + 4, j + 4);
  if (fx > fz) { const b = h(i + 4, j); return a + (b - a) * fx + (d - b) * fz; }
  const c = h(i, j + 4); return a + (d - c) * fx + (c - a) * fz;
};

/** Was liegt auf der Kaifläche? 'stein' = Kopfsteinpflaster (Fischerpier), 'beton' = Kaistreifen und Piers, sonst Asphalt */
export function belag(x, z) {
  if (x >= 604 && z < 332) return 'stein';
  if (x >= 592 && !(z >= 384 && z < 416 && x < 660)) return 'beton';
  return 'asphalt';
}
