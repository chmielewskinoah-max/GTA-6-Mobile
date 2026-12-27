import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';

// Bauteile für stehende Fahrzeuge am Hafen: örtliches System mit Rädern, Kabine und Glas, dazu Stapler und Palette.
// Fahrzeuge stehen achsparallel, f = Fahrtrichtung.

const SCHWARZ = rgb('#1b1d1e'); const LACK = rgb('#d9a21a');

export function wagenKit(kit, T, Y) {
  const { B, colliders, tone, rnd } = kit;
  const G = rgb('#a9c4cc');
  const hit = (x0, x1, z0, z1, y0, y1, e = {}) => colliders.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), minY: y0, maxY: y1, cam: true, ...e });
  /** örtliches System eines Fahrzeugs: u nach vorn, v nach rechts */
  const lokal = (x, z, [fx, fz]) => {
    const p = (u, v, h) => [x + fx * u - fz * v, Y + h, z + fz * u + fx * v];
    const box = (name, u, v, l, w, y0, y1, c, e = {}) => { const q = p(u, v, 0); T.block(name, q[0], q[2], fx, fz, l, w, Y + y0, Y + y1, c, { bottom: true, ...e }); };
    const rad = (u, v, r, w, felge = LACK) => {
      const a = p(u, v - w / 2, r); const b = p(u, v + w / 2, r); T.pipe('stahl', a, b, r, 18, FARBE.gummi, { ends: true });
      for (const s of [-1, 1]) { T.pipe('stahl', p(u, v + s * (w / 2 - 0.05), r), p(u, v + s * (w / 2 + 0.015), r), r * 0.56, 14, felge, { ends: true, key: 'hDH' }); T.pipe('stahl', p(u, v + s * (w / 2), r), p(u, v + s * (w / 2 + 0.07), r), r * 0.22, 8, FARBE.zink, { ends: true, key: 'hDH' }); }
      if (r > 0.4) for (let i = 0; i < 18; i++) { const t = (i / 18) * Math.PI * 2; const c = Math.cos(t) * r; const s = Math.sin(t) * r; T.balken('stahl', p(u + c, v - w * 0.48, r + s), p(u + c, v + w * 0.48, r + s), r * 0.09, r * 0.045, SCHWARZ, { key: 'hDH' }); }
    };
    const glas = (a, b, y0, y1) => { const P = (q, y) => { const e = p(q[0], q[1], y); return e; }; B.quad('hX', P(a, y0), P(b, y0), P(b, y1), P(a, y1), G); B.quad('hX', P(b, y0), P(a, y0), P(a, y1), P(b, y1), G); };
    const stop = (l0, l1, w, y0, y1, e) => { const a = p(l0, -w, 0); const b = p(l1, w, 0); hit(a[0], b[0], a[2], b[2], Y + y0, Y + y1, e); };
    return { p, box, rad, glas, stop };
  };
  /** Kabine aus Rahmen und Glas */
  const kabine = (F, u, v, l, w, y0, y1, c) => {
    const a = l / 2; const b = w / 2; const m = y0 + (y1 - y0) * 0.36;
    F.box('blech', u, v, l, w, y0, m - 0.02, c); F.box('stahl', u, v, l + 0.1, w + 0.1, y1, y1 + 0.09, c);
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) F.box('stahl', u + s * (a - 0.04), v + t * (b - 0.04), 0.08, 0.08, m - 0.02, y1, SCHWARZ);
    F.glas([u + a - 0.02, v - b], [u + a - 0.02, v + b], m, y1); F.glas([u - a + 0.02, v + b], [u - a + 0.02, v - b], m, y1); F.glas([u - a, v - b + 0.02], [u + a, v - b + 0.02], m, y1); F.glas([u + a, v + b - 0.02], [u - a, v + b - 0.02], m, y1);
    F.box('beton', u - 0.12, v, 0.48, 0.5, m - 0.02, m + 0.1, SCHWARZ, { key: 'hDH' }); F.box('beton', u - 0.36, v, 0.12, 0.48, m, m + 0.66, SCHWARZ, { key: 'hDH' });
    T.pipe('stahl', F.p(u + a * 0.55, v, m), F.p(u + a * 0.42, v, m + 0.2), 0.03, 5, SCHWARZ, { key: 'hDH' }); { const q = F.p(u + a * 0.41, v, m + 0.21); const d = F.p(u + a * 0.41 - 0.6, v, m + 0.51); T.ring('stahl', q, T.sub(d, q), 0.17, 0.016, 12, 4, SCHWARZ); }
  };
  const warnlicht = (F, u, v, h) => { const q = F.p(u, v, 0); T.drum('stahl', q[0], q[2], [[0.07, Y + h], [0.07, Y + h + 0.05]], 8, SCHWARZ, { key: 'hDH' }); B.cyl(q[0], q[2], 0.06, 0.05, Y + h + 0.05, Y + h + 0.17, 8, [1, 0.55, 0.1], 'hG'); };

  /** Gabelstapler mit Palette */
  function stapler(x, z, f) {
    B.at(x, z); const F = lokal(x, z, f); const C = LACK;
    F.box('stahl', -0.15, 0, 2.0, 1.12, 0.35, 0.86, C); F.box('stahl', -1.0, 0, 0.55, 1.12, 0.35, 1.15, SCHWARZ); F.box('stahl', -0.4, 0, 0.9, 0.95, 0.86, 1.1, SCHWARZ);
    for (const s of [-1, 1]) { F.rad(0.62, s * 0.56, 0.34, 0.26, FARBE.weiss); F.rad(-0.85, s * 0.5, 0.27, 0.22, FARBE.weiss); T.pipe('stahl', F.p(0.62, s * 0.5, 0.86), F.p(0.3, s * 0.5, 2.1), 0.035, 6, SCHWARZ); T.pipe('stahl', F.p(-0.95, s * 0.5, 1.1), F.p(-0.75, s * 0.5, 2.1), 0.035, 6, SCHWARZ); F.box('stahl', 1.05, s * 0.32, 0.12, 0.1, 0.12, 2.3, SCHWARZ); F.box('stahl', 1.75, s * 0.28, 1.2, 0.12, 0.2, 0.245, FARBE.eisen); }
    F.box('stahl', -0.2, 0, 1.15, 1.12, 2.1, 2.16, SCHWARZ); for (const y of [0.55, 1.2, 2.2]) F.box('stahl', 1.12, 0, 0.06, 0.8, y, y + 0.08, SCHWARZ);
    F.box('beton', -0.42, 0, 0.45, 0.46, 1.1, 1.22, SCHWARZ, { key: 'hDH' }); F.box('beton', -0.66, 0, 0.1, 0.44, 1.2, 1.65, SCHWARZ, { key: 'hDH' }); { const q = F.p(0.2, 0, 1.35); T.ring('stahl', q, T.sub(F.p(-0.3, 0, 1.65), q), 0.15, 0.014, 10, 4, SCHWARZ); } warnlicht(F, -0.5, 0.35, 2.16);
    palette(...[F.p(1.78, 0, 0)].flatMap((q) => [q[0], q[2]]), 0.26, 2);
    F.stop(-1.3, 1.2, 0.62, -1, 2.16, { cam: false });
  }

  /** Holzpalette mit Kisten oder Säcken, y0 über dem Boden */
  function palette(x, z, y0 = 0, n = 2) {
    B.at(x, z); const H = tone(FARBE.holz, rnd(0.85, 1.1)); const h = 0.62;
    for (const v of [-0.52, 0, 0.52]) T.block('holz', x, z + v, 1, 0, 1.2, 0.1, Y + y0, Y + y0 + 0.1, H, { key: 'hDH', bottom: true });
    T.block('holz', x, z, 1, 0, 1.2, 1.2, Y + y0 + 0.1, Y + y0 + 0.145, H, { bottom: true });
    for (let i = 0; i < n; i++) T.block(i % 2 ? 'holz' : 'stoff', x, z, 1, 0, 1.1, 1.1, Y + y0 + 0.15 + i * h, Y + y0 + 0.13 + (i + 1) * h, i % 2 ? H : tone(FARBE.beton, rnd(0.8, 1)));
    hit(x - 0.6, x + 0.6, z - 0.6, z + 0.6, Y - 1, Y + y0 + 0.14 + n * h, { cam: false });
  }
  return { hit, lokal, kabine, warnlicht, stapler, palette };
}
