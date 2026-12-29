import { LADDERS } from '../leitern.js';
import { BREIT, GRIFF, SPROSSE, buegel } from '../klettern.js';
import { rgb } from './builder.js';

// Aussehen aller angemeldeten Leitern: Holme mit Halterungen, Sprossen, oben gelbe Handläufe zum Festhalten
// (von weitem als „hier geht es hinauf“ zu erkennen) und auf Wunsch ein Rückenschutz (käfig).

const GELB = rgb('#e9b21e');
const ZINK = rgb('#8d9394');
const NASS = rgb('#5a5a4a');

export function buildLadders(B, colliders) {
  for (const L of LADDERS) {
    if (L.fertig) continue;
    L.fertig = true;
    const { x, z, nx, nz, y0, y1 } = L;
    const ux = -nz; const uz = nx;                       // quer zur Leiter
    const P = (u, v) => [x + ux * u + nx * v, z + uz * u + nz * v]; // v = weg von der Mauer
    const bar = (u, v, w, d, a, b, c, key = 'hP') => { const p = P(u, v); B.box(p[0], p[1], ux, uz, w, d, a, b, c, key, true); };
    B.at(x, z);
    const back = L.tief ?? 0.18;                         // Abstand zur Mauer
    const hin = buegel(back);                            // so weit reichen die Handläufe
    const c = L.farbe ? rgb(L.farbe) : ZINK;
    const luke = !!L.luke;                               // endet bündig in einer Bodenluke: keine Handläufe
    // zwischen den Handläufen steht niemand: Kasten, auf den man auch nicht springen kann (frei)
    if (!luke) { const p = P(0, -hin / 2 + 0.01); const hl = BREIT + 0.03; const hw = hin / 2 + 0.03; const ex = Math.abs(ux) * hl + Math.abs(nx) * hw; const ez = Math.abs(uz) * hl + Math.abs(nz) * hw;
      colliders.push({ minX: p[0] - ex, maxX: p[0] + ex, minZ: p[1] - ez, maxZ: p[1] + ez, minY: y1 - 0.25, maxY: y1 + 2.4, obb: true, cx: p[0], cz: p[1], ux, uz, hl, hw, cam: false, frei: true }); }
    for (const s of [-1, 1]) {
      const u = s * (BREIT + 0.012);
      const wet = L.nass ?? -Infinity;                   // unter dieser Höhe bewachsen
      if (wet > y0) bar(u, 0, 0.024, 0.06, y0 - 0.15, wet, NASS);
      bar(u, 0, 0.024, 0.06, Math.max(wet, y0 - 0.15), y1 - 0.6, c);
      bar(u, 0, 0.026, 0.062, y1 - 0.6, luke ? y1 : y1 + GRIFF, GELB);
      if (luke) continue;
      // Handlauf: oben ein kurzes Stück zurück und hinunter auf die Kante
      bar(u, -hin / 2, 0.026, hin + 0.06, y1 + GRIFF - 0.045, y1 + GRIFF, GELB);
      bar(u, -hin, 0.026, 0.045, y1, y1 + GRIFF - 0.045, GELB);
      bar(u, -hin, 0.1, 0.1, y1, y1 + 0.015, GELB, 'hD');
      if (!L.frei) for (let y = y1 - 0.35; y > y0; y -= 1.8) bar(u, -back / 2, 0.02, back, y - 0.03, y + 0.03, c, 'hD');
    }
    for (let k = 0; k <= L.n; k++) {
      const y = y1 - k * SPROSSE;
      bar(0, 0, BREIT * 2, 0.03, y - 0.015, y + 0.015, k < 2 ? GELB : y < (L.nass ?? -Infinity) ? NASS : c, 'hD');
    }
    if (L.kaefig) {
      const R = 0.36; const n = 7;
      const at = (i) => { const a = Math.PI * (i / n); return [Math.cos(a) * (BREIT + 0.1), Math.sin(a) * R + 0.34 * Math.min(1, Math.sin(a) * 3)]; };
      const lo = y0 + 2.2;
      for (let y = lo; y < y1 + 0.95; y += 0.9) for (let i = 0; i < n; i++) {
        const a = at(i); const b = at(i + 1); const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const p = P((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); const du = (b[0] - a[0]) / l; const dv = (b[1] - a[1]) / l;
        B.box(p[0], p[1], ux * du + nx * dv, uz * du + nz * dv, l, 0.012, y - 0.03, y + 0.03, GELB, 'hD', true);
      }
      for (let i = 1; i < n; i++) { const a = at(i); bar(a[0], a[1], 0.03, 0.012, lo, y1 + 0.95, GELB, 'hD'); }
    }
  }
}
export { LADDERS };
