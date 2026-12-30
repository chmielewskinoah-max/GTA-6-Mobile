import { CURB, coastX, promSeite, promPunkt, aufHolzweg, HOLZWEG, STRANDSTEGE } from './plan.js';

// Begehbare Hölzer am Strand: der Holzweg an der Promenade (auf Gehweghöhe) und die Stege quer über den Sand.
// Wird vom Bau (strand.js) und von der Bodenabfrage (world.js) benutzt.

export const STEG_B = 1.6;      // Breite der Stege
const LAGE = 0.055;             // so hoch liegen die Bretter auf dem Sand

/** Höhe des Holzwegs bei z: genau auf der Außenkante des Gehwegs */
export const wegHoehe = (H, z) => { const p = promPunkt(z, 0.4); return H(p[0], p[1]) + CURB + 0.012; };
/** Stege: [z, Anfang, Ende] */
export const stege = STRANDSTEGE.map((z) => [z, promPunkt(z, aufHolzweg(z) ? HOLZWEG.w - 0.1 : 0)[0], coastX(z) - 15]);
/** Höhe auf einem Steg; am Holzweg oder Gehweg steigt er auf dessen Höhe an */
export function stegHoch(H, x, z, x0, z0) {
  const h = H(x, z) + LAGE;
  const t = Math.min(1, Math.max(0, (x - x0) / 2.4));
  return t >= 1 ? h : Math.max(h, wegHoehe(H, z0) * (1 - t) + h * t);
}

/** Bretterhöhe über (x, z) oder null */
export function bohleAt(H, x, z) {
  if (x < 600 || x > 690 || z < -326 || z > 154) return null;
  const s = promSeite(x, z);
  if (s > 0 && s <= HOLZWEG.w && aufHolzweg(z)) return wegHoehe(H, z);
  if (s > 0) for (const [q, x0, x1] of stege) if (Math.abs(z - q) <= STEG_B / 2 && x >= x0 && x <= x1) return stegHoch(H, x, z, x0, q);
  return null;
}
