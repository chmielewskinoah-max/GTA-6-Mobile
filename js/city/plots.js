// Freigehaltene Grundstücke (Werkstatt, Waffenläden): Lage an der Baulinie, ebener Baugrund.

import { PLOTS as LIST } from './streets.js';
import { NEU } from './flag.js';
import { BLOCKS } from './plan.js';
import { inPoly } from './graph.js';
import { sidesOf, at, rowLot } from './lots.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/**
 * { id, w, d, block, side, s0, s1, x, z (Mitte der Front), nx, nz (zur Straße), tx, tz, rot (lokal +z zeigt zur Straße), P }
 */
export const PLOTS = [];
for (const q of NEU ? LIST : []) {
  const b = BLOCKS.find((o) => inPoly(o.poly, q.at[0], q.at[1]));
  if (!b?.inner) { console.warn('Grundstück ohne Block', q.id); continue; }
  const { sides } = sidesOf(b.inner);
  let best = null;
  sides.forEach((s, i) => {
    for (let k = q.w / 2 + 6; k < s.len - q.w / 2 - 6; k += 1) {
      const o = at(s, k);
      const dd = Math.hypot(o.p[0] - q.at[0], o.p[1] - q.at[1]);
      if (!best || dd < best.dd) best = { dd, i, k, o };
    }
  });
  if (!best) { console.warn('Grundstück passt nicht', q.id); continue; }
  const { i, k, o } = best;
  PLOTS.push({
    id: q.id, w: q.w, d: q.d, block: b.id, side: i, s0: k - q.w / 2, s1: k + q.w / 2,
    x: o.p[0], z: o.p[1], nx: -o.n[0], nz: -o.n[1], tx: o.t[0], tz: o.t[1], rot: Math.atan2(-o.n[0], -o.n[1]),
    P: rowLot(sides[i], k - q.w / 2, k + q.w / 2, q.d).P, y: null,
  });
}

/** Baugrund einebnen: hinter der Baulinie auf Höhe der Straße, ringsum weich auslaufend */
export function levelPlots(x, z, h, base) {
  for (const p of PLOTS) {
    const dx = x - p.x;
    const dz = z - p.z;
    if (dx * dx + dz * dz > 900) continue;
    const u = Math.abs(dx * p.tx + dz * p.tz);
    const v = -(dx * p.nx + dz * p.nz);
    if (p.y === null) p.y = base(p.x, p.z);
    const out = Math.max(u - p.w / 2 - 0.6, v - p.d - 0.6, 0);
    const w = (1 - smooth(0, 6, out)) * smooth(-4.2, -0.6, v);
    if (w > 0) h += (p.y - h) * w;
  }
  return h;
}
