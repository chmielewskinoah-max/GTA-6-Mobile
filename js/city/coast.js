import { buildLadders } from './ladders.js';
import { buildHarbor } from './harbor.js';
import { buildSeebruecke } from './seebruecke.js';
import { PIER } from './stegplan.js';
import { buildStrand } from './strand.js';

// Küste: Strand mit Seebrücke und Riesenrad. Der Hafen steht in harbor.js.

export function buildCoast(kit) {
  const { B, colliders, rnd, live } = kit;
  for (let i = 0; i < 584; i++) rnd(0, 1); // so viele Zufallszahlen brauchte der alte Strand: Hafen und Boote bleiben, wie sie sind
  buildSeebruecke(kit); // Seebrücke mit Riesenrad: seebruecke.js
  buildStrand(kit); // Strand: strand.js
  buildHarbor(kit); // Hafen: harbor.js
  // Segelboote draußen
  for (let i = 0; i < 9; i++) live.boats.push({ kind: 'segel', x: 800 + (i % 3) * 95 + rnd(-30, 30), z: -420 + i * 105 + rnd(-30, 30), rot: rnd(0, 6), drift: 40 + rnd(0, 40) });
  for (const b of live.boats) if (b.kind === 'segel' && Math.hypot(b.x - 780, b.z - PIER.z) < b.drift + 70) b.x = 780 + b.drift + 90; // Abstand zur Seebrücke
  buildLadders(B, colliders);
}
