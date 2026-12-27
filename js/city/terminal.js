import { rgb } from './builder.js';
import { railCollider } from './ground.js';
import { FARBE } from './hafenteile.js';

// Containerterminal: Lagerblöcke mit Stellplätzen, Reachstacker, Zugmaschine mit Anhänger, Stapler,
// Lichtmasten, Zaun und Einfahrt mit Pförtnerhaus. Fahrzeuge stehen (achsparallel, Fahrtrichtung f).

const SCHWARZ = rgb('#1b1d1e'); const LACK = rgb('#d9a21a'); const ROTL = rgb('#b93a24'); const GRAU2 = rgb('#5d6468');

export function buildTerminal(kit, T, Y) {
  const { B, V, colliders, tone, rnd, live } = kit;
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

  // ---------------------------------------------------------- Containerlager
  const slot = (x, z, n) => { for (let i = 0; i < n; i++) T.container(x, z, true, Y + i * 2.6); if (n) hit(x - 1.22, x + 1.22, z - 6.05, z + 6.05, Y - 1, Y + n * 2.6 - 0.02); };
  const strich = (x0, z0, x1, z1, w = 0.12) => { B.at((x0 + x1) / 2, (z0 + z1) / 2); const v = Math.abs(z1 - z0) > Math.abs(x1 - x0); T.flat('beton', v ? [[x0 - w / 2, z0], [x0 + w / 2, z0], [x1 + w / 2, z1], [x1 - w / 2, z1]] : [[x0, z0 - w / 2], [x1, z0 - w / 2], [x1, z0 + w / 2], [x0, z0 + w / 2]], Y + 0.015, FARBE.weiss, { key: 'hB', turn: v }); };
  const HOCH = { A: [[3, 2, 1], [3, 3, 2], [2, 3, 1], [3, 2, 2], null, [2, 2, 1], [3, 3, 2]], B: [[1, 2], [2, 3], [0, 0], [2, 2], null, [2, 1], [1, 2]] };
  for (let k = 0; k < 7; k++) {
    if (!HOCH.A[k]) continue; // freie Gasse von der Einfahrt zum Kai
    const z = 342.2 + k * 13.2;
    [571.2, 573.8, 576.4].forEach((x, i) => slot(x, z, HOCH.A[k][i])); [588.4, 591].forEach((x, i) => slot(x, z, HOCH.B[k][i]));
    for (const [a, b, n] of [[569.9, 577.7, 3], [587.1, 592.3, 2]]) {
      for (const e of [-6.3, 6.3]) strich(a, z + e, b, z + e); for (let i = 0; i <= n; i++) strich(a + (i * (b - a)) / n, z - 6.3, a + (i * (b - a)) / n, z + 6.3);
    }
    B.at(580, z); T.decal('zA', [578.6, Y + 0.02, z - 0.5], [0, 0, 1], [1, 0, 0], 0.72, 1.1, FARBE.weiss); T.number(k + 1, [578.6, Y + 0.02, z + 0.35], [0, 0, 1], [1, 0, 0], 1.1, FARBE.weiss);
    B.at(586, z); T.decal('zB', [585.5, Y + 0.02, z + 0.5], [0, 0, -1], [-1, 0, 0], 0.72, 1.1, FARBE.weiss); T.number(k + 1, [585.5, Y + 0.02, z - 0.35], [0, 0, -1], [-1, 0, 0], 1.1, FARBE.weiss);
  }
  // Kranpier: zwei Reihen hinter den Kränen
  [[612, 2, 3], [625, 1, 2], [650.4, 2, 1], [663.4, 1, 2]].forEach(([x, a, b]) => [[410.2, a], [412.8, b]].forEach(([z, n]) => { for (let i = 0; i < n; i++) T.container(x, z, false, Y + i * 2.6); hit(x - 6.05, x + 6.05, z - 1.22, z + 1.22, Y - 1, Y + n * 2.6 - 0.02); }));

  reachstacker(590.2, 368.6, [-1, 0]);
  zugmaschine(629.6, 401.4, [1, 0]);
  stapler(567.4, 380.6, [0, 1]);
  for (const [x, z, a] of [[566.4, 362.5, 0], [566.6, 407.5, 0], [680.5, 404.5, 0.5]]) mast(x, z, a);
  gelaende();

  /** Greifstapler: hebt Container quer vor sich her */
  function reachstacker(x, z, f) {
    B.at(x, z); const F = lokal(x, z, f); const C = ROTL; const D = tone(C, 0.7);
    F.box('stahl', -0.4, 0, 7.0, 1.7, 0.75, 1.6, C); F.box('stahl', -0.2, 0, 5.0, 3.0, 1.35, 1.72, D); // Rahmen, Kotflügel
    for (const s of [-1, 1]) { F.box('stahl', 2.55, s * 1.62, 2.1, 1.5, 1.82, 1.92, C); F.box('streif', 3.58, s * 1.62, 0.06, 1.5, 1.6, 1.92, [1, 1, 1]); F.rad(2.55, s * 1.25, 0.86, 0.56, C); F.rad(2.55, s * 1.95, 0.86, 0.56, C); F.rad(-3.0, s * 1.15, 0.8, 0.56, C); F.box('stahl', -0.4, s * 1.35, 2.4, 0.5, 0.6, 1.36, SCHWARZ); }
    F.box('stahl', -4.15, 0, 1.3, 3.0, 0.75, 2.5, C); F.box('streif', -4.815, 0, 0.03, 2.9, 0.8, 1.1, [1, 1, 1]); F.box('stahl', -2.6, 0, 1.9, 2.6, 1.72, 2.55, D); // Gegengewicht, Motor
    for (let i = 0; i < 6; i++) F.box('stahl', -2.6, 1.32, 1.5, 0.03, 1.85 + i * 0.11, 1.9 + i * 0.11, SCHWARZ, { key: 'hDH' });
    T.pipe('stahl', F.p(-1.9, -1.0, 2.55), F.p(-1.9, -1.0, 3.5), 0.08, 8, FARBE.eisen);
    kabine(F, 0.35, 0, 1.7, 1.35, 1.72, 3.55, C); warnlicht(F, -0.2, 0.4, 3.64);
    // Ausleger: Schwenklager hinten, zwei Teile
    const a = [-3.5, 3.5]; const b = [4.2, 5.75]; const c = [5.7, 6.2];
    for (const s of [-1, 1]) T.balken('stahl', F.p(-3.7, s * 0.62, 2.4), F.p(-3.5, s * 0.62, 3.75), 0.16, 1.1, C);
    T.balken('stahl', F.p(a[0], 0, a[1]), F.p(b[0], 0, b[1]), 0.86, 0.95, C); T.balken('stahl', F.p(b[0] - 0.4, 0, b[1] - 0.12), F.p(c[0], 0, c[1]), 0.62, 0.7, D); T.balken('stahl', F.p(b[0] - 0.25, 0, b[1] - 0.08), F.p(b[0], 0, b[1]), 0.96, 1.06, D);
    for (const s of [-1, 1]) { T.pipe('stahl', F.p(1.5, s * 0.95, 1.7), F.p(1.9, s * 0.95, 3.7), 0.15, 10, SCHWARZ); T.pipe('stahl', F.p(1.9, s * 0.95, 3.7), F.p(2.15, s * 0.95, 4.95), 0.09, 8, FARBE.zink); T.pipe('stahl', F.p(2.15, s * 1.05, 4.95), F.p(2.15, s * 0.4, 4.95), 0.1, 8, D); }
    T.decal('lasten', F.p(-0.4, -0.88, 1.2), [-f[0], 0, -f[1]], [0, 1, 0], 0.8, 0.54);
    // Greifrahmen mit Container
    T.balken('stahl', F.p(c[0], 0, c[1]), F.p(c[0] + 0.35, 0, 5.75), 0.5, 0.5, C); F.box('stahl', 6.1, 0, 0.9, 2.4, 5.4, 5.8, C); F.box('stahl', 6.1, 0, 0.42, 11.9, 5.3, 5.62, LACK);
    for (const s of [-1, 1]) { F.box('stahl', 6.1, s * 5.95, 2.4, 0.3, 5.24, 5.6, LACK); }
    const q = F.p(6.1, 0, 0); T.container(q[0], q[2], true, Y + 2.62, rgb('#2f7a58'));
    hit(q[0] - 1.22, q[0] + 1.22, q[2] - 6.05, q[2] + 6.05, Y + 2.62, Y + 5.6, { cam: false });
    F.stop(-4.8, 3.6, 2.35, -1, 2.4); F.stop(-4.8, 1.2, 1.5, 2.3, 3.7);
  }

  /** Terminalzugmaschine mit Auflieger und Container */
  function zugmaschine(x, z, f) {
    B.at(x, z); const F = lokal(x, z, f); const C = FARBE.weiss;
    // Auflieger
    for (const s of [-1, 1]) { F.box('stahl', 0, s * 0.55, 12.4, 0.18, 1.0, 1.34, GRAU2); for (const u of [-4.9, -3.6]) { F.rad(u, s * 0.98, 0.52, 0.5, FARBE.zink); } F.box('stahl', 3.4, s * 0.8, 0.14, 0.14, 0.05, 1.0, GRAU2); F.box('stahl', 3.4, s * 0.8, 0.34, 0.3, 0, 0.05, GRAU2, { key: 'hDH' }); }
    for (const u of [-6.1, -4.2, -1.4, 1.4, 4.2, 6.1]) F.box('stahl', u, 0, 0.2, 2.44, 1.06, 1.35, GRAU2);
    F.box('streif', -6.22, 0, 0.04, 2.4, 0.62, 0.9, [1, 1, 1]); for (const s of [-1, 1]) { const q = F.p(-6.25, s * 0.95, 1.18); B.box(q[0], q[2], f[0], f[1], 0.05, 0.36, q[1] - 0.07, q[1] + 0.07, [0.6, 0.06, 0.05], 'hD', true); }
    const m = F.p(0, 0, 0); T.container(m[0], m[2], false, Y + 1.36); hit(m[0] - 6.2, m[0] + 6.2, m[2] - 1.25, m[2] + 1.25, Y + 0.5, Y + 3.95);
    // Zugmaschine
    F.box('stahl', 7.2, 0, 5.2, 1.0, 0.6, 0.95, SCHWARZ); for (const s of [-1, 1]) { F.rad(5.6, s * 0.92, 0.52, 0.56, FARBE.zink); F.rad(8.9, s * 1.02, 0.52, 0.34, FARBE.zink); F.box('stahl', 8.9, s * 1.02, 1.3, 0.5, 1.08, 1.16, C); }
    F.box('stahl', 5.6, 0, 1.0, 0.9, 0.95, 1.12, FARBE.eisen); F.box('stahl', 9.0, 0, 1.7, 1.5, 0.75, 1.5, C); F.box('stahl', 9.93, 0, 0.16, 2.3, 0.55, 0.9, LACK);
    for (let i = 0; i < 5; i++) F.box('stahl', 9.86, 0.1, 0.03, 0.9, 1.0 + i * 0.09, 1.05 + i * 0.09, SCHWARZ, { key: 'hDH' });
    kabine(F, 8.0, -0.35, 1.5, 1.45, 1.1, 2.95, C); warnlicht(F, 7.6, -0.35, 3.04); T.pipe('stahl', F.p(7.0, 0.75, 1.0), F.p(7.0, 0.75, 3.1), 0.07, 8, FARBE.zink); F.box('stahl', 7.55, 0.95, 1.1, 0.5, 0.55, 1.05, FARBE.zink);
    for (const s of [-1, 1]) { const q = F.p(10.02, s * 0.85, 0.74); B.box(q[0], q[2], f[0], f[1], 0.04, 0.3, q[1] - 0.07, q[1] + 0.07, [0.95, 0.93, 0.85], 'hG', true); }
    F.stop(6.2, 10, 1.25, -1, 3.0); F.stop(-6.2, -3, 1.2, -1, 1.3);
  }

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

  /** Lichtmast, 24 m, mit Kranz aus sechs Flutern */
  function mast(x, z, a0) {
    B.at(x, z); const h = 24;
    T.block('beton', x, z, 1, 0, 1.3, 1.3, Y, Y + 0.45, FARBE.beton); T.drum('stahl', x, z, [[0.34, Y + 0.45], [0.3, Y + 6], [0.22, Y + 15], [0.15, Y + h]], 12, FARBE.zink);
    T.block('stahl', x, z - 0.3, 1, 0, 0.34, 0.06, Y + 1.0, Y + 1.9, tone(FARBE.zink, 0.8), { key: 'hDH' }); T.number(Math.round(x) % 9, [x, Y + 2.5, z + 0.335], [1, 0, 0], [0, 1, 0], 0.5, [0.15, 0.15, 0.16]);
    T.ring('stahl', [x, Y + h - 0.2, z], [0, 1, 0], 1.15, 0.05, 18, 6, FARBE.zink, { key: 'hH' });
    for (let i = 0; i < 6; i++) {
      const w = a0 + (i / 6) * Math.PI * 2; const c = Math.cos(w); const s = Math.sin(w);
      T.pipe('stahl', [x, Y + h - 0.2, z], [x + c * 1.15, Y + h - 0.2, z + s * 1.15], 0.035, 5, FARBE.zink);
      const a = [x + c * 1.15, Y + h - 0.05, z + s * 1.15]; const b = [x + c * 1.5, Y + h - 0.4, z + s * 1.5]; T.balken('stahl', a, b, 0.62, 0.42, FARBE.eisen);
      const n = [c * 0.71, -0.71, s * 0.71]; const r = [-s, 0, c]; const o = [c * 0.71, 0.71, s * 0.71]; const m = [0, 1, 2].map((k) => b[k] + n[k] * 0.015); const q = (e, t) => [0, 1, 2].map((k) => m[k] + r[k] * e * 0.27 + o[k] * t * 0.17); B.quad('hG', q(1, -1), q(-1, -1), q(-1, 1), q(1, 1), [1, 0.97, 0.88]);
    }
    hit(x - 0.65, x + 0.65, z - 0.65, z + 0.65, Y - 1, Y + 0.45); hit(x - 0.3, x + 0.3, z - 0.3, z + 0.3, Y, Y + h, { cam: false });
    (live.pools ||= []).push([x, z, 46, Y]);
  }

  /** Zaun, Schiebetor, Einfahrt mit Pförtnerhaus und Schranken */
  function gelaende() {
    const Z = FARBE.zink;
    const zaun = (a, b, { hart = true } = {}) => {
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round(l / 2.6)); const r = [(b[0] - a[0]) / l, 0, (b[1] - a[1]) / l]; const w = l / n;
      for (let i = 0; i <= n; i++) { const x = a[0] + r[0] * w * i; const z = a[1] + r[2] * w * i; B.at(x, z); T.pipe('stahl', [x, Y, z], [x, Y + 2.3, z], 0.035, 7, Z); T.pipe('stahl', [x, Y + 2.3, z], [x - r[2] * 0.22, Y + 2.62, z + r[0] * 0.22], 0.025, 5, Z, { key: 'hDH' }); }
      for (let i = 0; i < n; i++) { const c = [a[0] + r[0] * w * (i + 0.5), Y + 1.18, a[1] + r[2] * w * (i + 0.5)]; B.at(c[0], c[2]); T.decal('zaun', c, r, [0, 1, 0], w, 2.2); T.decal('zaun', c, [-r[0], 0, -r[2]], [0, 1, 0], w, 2.2); }
      T.pipe('stahl', [a[0], Y + 2.28, a[1]], [b[0], Y + 2.28, b[1]], 0.024, 6, Z); T.pipe('stahl', [a[0], Y + 0.09, a[1]], [b[0], Y + 0.09, b[1]], 0.016, 4, Z, { key: 'hDH' });
      for (const k of [0.1, 0.21]) T.pipe('stahl', [a[0] - r[2] * k, Y + 2.3 + k * 1.45, a[1] + r[0] * k], [b[0] - r[2] * k, Y + 2.3 + k * 1.45, b[1] + r[0] * k], 0.006, 3, FARBE.eisen, { key: 'hDH' });
      if (hart) railCollider(colliders, a, b, Y, Y, 2.5, { hw: 0.05 });
    };
    // Grenze zum Fischereihafen mit offenem Schiebetor; Lücken zwischen den Hallen
    zaun([562.4, 334], [577.2, 334]); zaun([588.6, 334], [602.8, 334]); zaun([590.2, 334.4], [600.2, 334.4], { hart: false });
    for (const x of [577.2, 588.6]) { B.at(x, 334); T.block('stahl', x, 334, 1, 0, 0.24, 0.24, Y, Y + 2.8, LACK); hit(x - 0.14, x + 0.14, 333.86, 334.14, Y - 1, Y + 2.8, { cam: false }); }
    T.block('stahl', 583, 334.3, 1, 0, 11.4, 0.08, Y + 0.002, Y + 0.02, Z, { key: 'hB' }); T.decal('zutritt', [575.6, Y + 1.55, 333.95], [-1, 0, 0], [0, 1, 0], 1.0, 0.68); T.decal('lasten', [591, Y + 1.55, 333.95], [-1, 0, 0], [0, 1, 0], 1.0, 0.68);
    zaun([561.4, 335.6], [561.4, 354.4]); zaun([558, 433.6], [558, 441.4]);
    // Einfahrt zwischen den Hallen
    const gx = 557.4; const y0 = Y;
    B.at(gx, 396);
    for (const z of [389.5, 402.5]) { T.block('stahl', gx, z, 1, 0, 0.5, 0.5, y0, y0 + 6.6, FARBE.blau); T.block('streif', gx, z, 1, 0, 0.56, 0.56, y0 + 0.1, y0 + 1.1, [1, 1, 1]); hit(gx - 0.28, gx + 0.28, z - 0.28, z + 0.28, y0 - 1, y0 + 6.6, { cam: false }); }
    for (const h of [5.0, 6.5]) T.block('stahl', gx, 396, 0, 1, 13.4, 0.22, y0 + h, y0 + h + 0.2, FARBE.blau, { bottom: true });
    T.block('blech', gx, 396, 0, 1, 12.6, 0.14, y0 + 5.2, y0 + 6.5, FARBE.blau, { bottom: true }); T.decal('terminal', [gx - 0.09, y0 + 5.85, 396], [0, 0, 1], [0, 1, 0], 8.6, 1.06, FARBE.weiss); T.decal('terminal', [gx + 0.09, y0 + 5.85, 396], [0, 0, -1], [0, 1, 0], 8.6, 1.06, FARBE.weiss);
    // Insel und Pförtnerhaus
    const hx = 561.2; const hz = 396; T.block('beton', hx, hz, 1, 0, 8.6, 3.0, y0, y0 + 0.16, FARBE.kante); hit(hx - 4.3, hx + 4.3, hz - 1.5, hz + 1.5, y0 - 1, y0 + 0.16, { cam: false });
    const F = lokal(hx, hz, [1, 0]); const W = 3.6; const D = 2.3; const o = 0.16;
    F.box('blech', 0, 0, W, D, o, o + 1.02, FARBE.weiss); F.box('stahl', 0, 0, W + 0.02, D + 0.02, o, o + 0.18, FARBE.blau); F.box('stahl', 0, 0, W + 0.7, D + 0.7, o + 2.62, o + 2.84, FARBE.blau); F.box('stahl', 0, 0, W + 0.5, D + 0.5, o + 2.84, o + 2.88, GRAU2);
    for (const u of [-W / 2 + 0.05, -0.55, 0.6, W / 2 - 0.05]) for (const v of [-1, 1]) F.box('stahl', u, v * (D / 2 - 0.05), 0.1, 0.1, o + 1.0, o + 2.62, FARBE.weiss);
    for (const v of [-1, 1]) F.glas([-v * W / 2, -v * D / 2], [v * W / 2, -v * D / 2], o + 1.02, o + 2.62); for (const u of [-1, 1]) F.glas([u * W / 2, -D / 2], [u * W / 2, D / 2], o + 1.02, o + 2.62);
    F.box('holz', -0.4, 0.62, 2.2, 0.6, o + 0.98, o + 1.03, FARBE.holz, { key: 'hDH' }); { const q = F.p(-0.4, 0.75, 0); B.box(q[0], q[2], 1, 0, 0.5, 0.06, Y + o + 1.12, Y + o + 1.44, [0.08, 0.09, 0.1], 'hD', true); B.box(q[0], q[2] - 0.034, 1, 0, 0.46, 0.004, Y + o + 1.14, Y + o + 1.42, [0.2, 0.45, 0.55], 'hG', true); }
    B.box(hx, hz, 1, 0, 2.4, 0.14, Y + o + 2.58, Y + o + 2.62, [1, 0.95, 0.82], 'hG', true);
    T.decal('pfoertner', [hx, Y + o + 2.73, hz + 1.515], [1, 0, 0], [0, 1, 0], 1.0, 0.2); T.decal('pfoertner', [hx, Y + o + 2.73, hz - 1.515], [-1, 0, 0], [0, 1, 0], 1.0, 0.2); hit(hx - W / 2, hx + W / 2, hz - D / 2, hz + D / 2, y0, y0 + 3);
    // Schranken (offen) auf beiden Spuren
    for (const s of [-1, 1]) {
      const x = hx - 3.6 * s; const z = hz + s * 1.1; F.box('stahl', -3.6 * s, s * 1.1, 0.4, 0.36, o, o + 1.05, LACK);
      const a = [x, Y + o + 0.95, z + s * 0.24]; const b = [x, Y + o + 5.0, z + s * 0.95]; const n = 8; for (let i = 0; i < n; i++) { const m = (t) => [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t); T.balken('stahl', m(i / n), m((i + 1) / n), 0.06, 0.12, i % 2 ? FARBE.rot : FARBE.weiss); }
      T.balken('stahl', a, [x, Y + o + 0.5, z + s * 0.16], 0.1, 0.24, FARBE.eisen); hit(x - 0.2, x + 0.2, z - 0.3, z + 0.3, y0, Y + 1.2, { cam: false });
    }
    const schild = (x, z, w) => { T.pipe('stahl', [x, Y + o, z], [x, Y + 2.9, z], 0.035, 7, Z); for (const [n, h] of [['halt', 2.45], ['tempo', 1.78]]) { T.block('stahl', x, z, 0, 1, n === 'halt' ? 0.76 : 0.02, 0.02, Y + h - 0.02, Y + h + 0.02, Z, { key: 'hDH' }); T.decal(n, [x + w * 0.045, Y + h, z], [0, 0, -w], [0, 1, 0], n === 'halt' ? 0.76 : 0.52, n === 'halt' ? 0.76 : 0.52); } };
    schild(hx - 4.1, hz + 0.1, -1);
    zaun([558, 389.2], [562, 389.2], { hart: false });
    // Paletten, Fässer, Leitkegel
    for (const [x, z, n] of [[566.7, 384.4, 2], [566.7, 386, 3], [568, 384.9, 1], [560.6, 339, 2], [606.4, 407.5, 2], [606.4, 409, 1]]) palette(x, z, 0, n);
    for (const [x, z, c] of [[678.6, 409, 0], [679.3, 409.2, 1], [678.9, 409.8, 0], [563.2, 350.6, 1], [563.9, 350.9, 2], [563.4, 351.4, 0]]) { B.at(x, z); T.drum('stahl', x, z, [[0.29, Y], [0.3, Y + 0.03], [0.285, Y + 0.05], [0.285, Y + 0.29], [0.3, Y + 0.31], [0.285, Y + 0.33], [0.285, Y + 0.57], [0.3, Y + 0.59], [0.285, Y + 0.61], [0.285, Y + 0.85], [0.3, Y + 0.88], [0.27, Y + 0.86], [0, Y + 0.86]], 14, [FARBE.blau, ROTL, rgb('#3c6b4a')][c]); hit(x - 0.27, x + 0.27, z - 0.27, z + 0.27, Y - 1, Y + 0.87, { cam: false }); }
    for (const [x, z] of [[584.2, 362], [584.2, 375], [586.4, 361.6], [586.4, 375.4], [622, 399.4], [622, 403.4], [640.6, 399.2], [640.6, 403]]) { B.at(x, z); T.block('stahl', x, z, 1, 0, 0.4, 0.4, Y, Y + 0.04, SCHWARZ, { key: 'hDH' }); T.drum('stahl', x, z, [[0.15, Y + 0.04], [0.115, Y + 0.24]], 10, FARBE.orange, { key: 'hDH' }); T.drum('stahl', x, z, [[0.115, Y + 0.24], [0.09, Y + 0.38]], 10, FARBE.weiss, { key: 'hDH' }); T.drum('stahl', x, z, [[0.09, Y + 0.38], [0.035, Y + 0.68], [0, Y + 0.69]], 10, FARBE.orange, { key: 'hDH' }); }
  }
  void V;
}
