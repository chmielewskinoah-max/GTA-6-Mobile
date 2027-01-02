import { railCollider } from './ground.js';
import { FARBE } from './hafenteile.js';

// Laufstege, Treppen und Geländer aus Stahl (Kran, Schiff, Leuchtturm) – sichtbar und begehbar.
// Alles achsparallel zur Karte: Flächen als [x0, z0, x1, z1].

export function stegKit({ B, V, colliders, tone }, T) {
  /** Gitterrost-Plattform mit Randprofil. zu: Seiten mit Geländer ('n' −z, 's' +z, 'w' −x, 'o' +x) */
  function plate([x0, z0, x1, z1], y, { color = FARBE.zink, rand = FARBE.gelb, name = 'rost', zu = '', dick = 0.14, h = 1.08, geld = FARBE.gelb } = {}) {
    B.at((x0 + x1) / 2, (z0 + z1) / 2);
    T.flat(name, [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y, color);
    T.face(name, V([x0, z0], y - 0.03), V([x1, z0], y - 0.03), V([x1, z1], y - 0.03), V([x0, z1], y - 0.03), tone(color, 0.6));
    for (const [a, b] of [[[x1, z0], [x0, z0]], [[x1, z1], [x1, z0]], [[x0, z1], [x1, z1]], [[x0, z0], [x0, z1]]]) { T.face('stahl', V(a, y - dick), V(b, y - dick), V(b, y + 0.012), V(a, y + 0.012), rand); T.face('stahl', V(b, y - dick), V(a, y - dick), V(a, y + 0.012), V(b, y + 0.012), tone(rand, 0.7), { key: 'hDH' }); }
    colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1, minY: y - dick, maxY: y, cam: false });
    if (zu.includes('n')) rail([[x0, y, z0], [x1, y, z0]], { h, color: geld });
    if (zu.includes('s')) rail([[x0, y, z1], [x1, y, z1]], { h, color: geld });
    if (zu.includes('w')) rail([[x0, y, z0], [x0, y, z1]], { h, color: geld });
    if (zu.includes('o')) rail([[x1, y, z0], [x1, y, z1]], { h, color: geld });
  }

  /**
   * Treppenlauf entlang z: unten bei za (Höhe ya), oben bei zb (Höhe yb), zwischen x0 und x1.
   * gel: Geländer 'w' (x0) und/oder 'o' (x1). quer: Lauf entlang x statt z (dann sind x0/x1 z-Werte und za/zb x-Werte)
   */
  function flight(x0, x1, za, zb, ya, yb, { gel = 'wo', color = FARBE.zink, wange = FARBE.gelb, geld = FARBE.gelb, quer = false } = {}) {
    const M = (w, y, s) => (quer ? [s, y, w] : [w, y, s]);
    { const m = M((x0 + x1) / 2, 0, (za + zb) / 2); B.at(m[0], m[2]); }
    const n = Math.max(2, Math.round((yb - ya) / 0.2));
    const dz = (zb - za) / n; const dy = (yb - ya) / n; const s = Math.sign(dz);
    const rect = (a, b) => { const p = Math.min(a, b); const q = Math.max(a, b); return quer ? [[p, x0], [q, x0], [q, x1], [p, x1]] : [[x0, p], [x1, p], [x1, q], [x0, q]]; };
    for (let i = 0; i < n; i++) {
      const a = za + dz * i; const b = za + dz * (i + 1) + s * 0.03; const y = ya + dy * (i + 1) - dy * 0.5;
      const R = rect(a, b);
      T.flat('rost', R, y, color, { key: 'hDH' });
      // Trittkante vorn, Unterseite
      const p = (s > 0) !== quer ? [x1, x0] : [x0, x1];
      T.face('stahl', M(p[0], y - 0.04, a), M(p[1], y - 0.04, a), M(p[1], y + 0.004, a), M(p[0], y + 0.004, a), geld, { key: 'hDH' });
      T.face('rost', V(R[0], y - 0.035), V(R[1], y - 0.035), V(R[2], y - 0.035), V(R[3], y - 0.035), tone(color, 0.55), { key: 'hDH' });
    }
    // Wangen: schräge Bleche links und rechts, beidseitig sichtbar
    for (const x of [x0, x1]) {
      const q = [M(x, ya - 0.2, za), M(x, yb - 0.2, zb), M(x, yb + 0.06, zb), M(x, ya + 0.06, za)];
      T.face('stahl', q[0], q[1], q[2], q[3], wange); T.face('stahl', q[1], q[0], q[3], q[2], wange);
    }
    const lo = Math.min(za, zb); const hi = Math.max(za, zb); const R = rect(lo, hi);
    colliders.push({ minX: R[0][0], maxX: R[1][0], minZ: R[0][1], maxZ: R[2][1], minY: ya - 0.3, maxY: yb, solid: false, cam: false, roof: (x, z) => ya + (yb - ya) * Math.max(0, Math.min(1, ((quer ? x : z) - za) / (zb - za))) });
    for (const [k, x] of [['w', x0], ['o', x1]]) if (gel.includes(k)) rail([M(x, ya, za), M(x, yb, zb)], { color: geld });
  }

  /** Geländer entlang einer Linie aus Raumpunkten: Pfosten, Handlauf, Knieleiste */
  function rail(P, { h = 1.05, color = FARBE.gelb, fest = true, step = 1.5 } = {}) {
    for (let i = 0; i + 1 < P.length; i++) {
      const a = P[i]; const b = P[i + 1];
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]); if (l < 0.05) continue;
      const n = Math.max(1, Math.round(l / step));
      B.at((a[0] + b[0]) / 2, (a[2] + b[2]) / 2);
      const at = (t, y) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t + y, a[2] + (b[2] - a[2]) * t];
      for (let k = 0; k <= n; k++) { if (k === 0 && i > 0) continue; T.pipe('stahl', at(k / n, 0), at(k / n, h), 0.024, 5, color, { key: 'hDH' }); }
      T.pipe('stahl', at(0, h), at(1, h), 0.028, 6, color);
      T.pipe('stahl', at(0, h * 0.52), at(1, h * 0.52), 0.018, 4, color, { key: 'hDH' });
      if (!fest) continue;
      const k = Math.abs(b[1] - a[1]) > 0.2 ? 1.3 : 14; // an Treppen in kurzen Stücken, damit man darunter durchgehen kann
      for (let s = 0; s < l - 0.31; s += k) { const t0 = s / l; const t1 = s + k > l - 0.31 ? 1 : (s + k) / l; const p = at(t0, 0); const q = at(t1, 0); railCollider(colliders, [p[0], p[2]], [q[0], q[2]], p[1], q[1], h + 0.05, { hw: 0.05, tief: 0.15 }); }
    }
  }
  return { plate, flight, rail };
}
