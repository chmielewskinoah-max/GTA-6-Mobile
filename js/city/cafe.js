import { PIER } from './stegplan.js';
import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';
import { HOLZ } from './sights.js';

// Café „Möwenblick“ auf dem Kopf der Seebrücke: begehbarer Gastraum mit Theke, Tischen und Klavier,
// grünes Walmdach mit Uhrentürmchen, Terrasse zum Meer. Maße: x = hinaus aufs Meer, v = quer (z − PIER.z).

const TAU = Math.PI * 2;
const NAH = { key: 'hDH' };
const H = 3.3; const TUER = 0.95; const THOCH = 2.4; const DICK = 0.1;

export function buildCafe({ kit, T, hit, birne, rnd, farben }) {
  const { B, live, tone } = kit; const { WEISS, GRUEN, GOLD, LACK } = farben; const Y = PIER.y; const Z = PIER.z;
  const { x0, x1, hw } = PIER.cafe; const xm = (x0 + x1) / 2;
  const CREME = rgb('#f4ecd8'); const WARM = tone(HOLZ, 1.35); const ROT = rgb('#a5342b'); const STAHL = rgb('#c3cacd'); const DUNKEL = rgb('#4b3222'); const SIDING = rgb('#efe9d8'); const FUGE = rgb('#a89f8c'); const LICHT = rgb('#fbf8ee'); const GLAS = rgb('#c9dcdd');
  const LAMPE = [2.9, 2.5, 1.7]; const drin = () => T.innen(true, [1.2, 1.04, 0.8], 7); // Gastraum: warmes Lampenlicht, eigenes Netz für feine Teile
  const pick = (a) => a[Math.floor(rnd(0, a.length - 0.001))];
  let tischNr = 0;
  const P = (x, v, y) => [x, Y + y, Z + v];
  const box = (name, x, v, w, d, y0, y1, c, o = {}) => T.block(name, x, Z + v, 1, 0, w, d, Y + y0, Y + y1, c, { bottom: true, ...o });
  const fl = (a, b, c, d, col, o) => T.face('glatt', P(...a), P(...b), P(...c), P(...d), col, o);
  const dr = (a, b, c, col, key = 'hH') => { B.layer = T.lage('glatt'); B.tri(key, P(...a), P(...b), P(...c), col); };
  const rund = (x, v, prof, seg, c, o = NAH) => T.drum('glatt', x, Z + v, prof.map(([r, y]) => [r, Y + y]), seg, c, o);
  const kugel = (x, v, y, r, c, seg = 7) => rund(x, v, [[0, y - r], [r * 0.72, y - r * 0.7], [r, y], [r * 0.72, y + r * 0.7], [0, y + r]], seg, c);
  const bluete = (x, v, y, r, c) => rund(x, v, [[0, y - r], [r, y], [0, y + r]], 5, c); const busch = (x, v, y, r, c) => rund(x, v, [[0, y - r], [r * 0.9, y - r * 0.45], [r * 0.9, y + r * 0.45], [0, y + r]], 6, c);
  const rohr = (a, b, r, c, seg = 5, o = {}) => T.pipe('glatt', P(...a), P(...b), r, seg, c, { ...NAH, ...o });
  /** Fläche einer Wand; quer: läuft in v-Richtung. fest = Lage, s = Blickseite (±1), von … bis, Höhen */
  const wf = (name, quer, fest, s, a, b, y0, y1, c, o) => { const r = quer ? -s : s; const [l, q] = r > 0 ? [a, b] : [b, a]; const p = (t, y) => (quer ? P(fest, t, y) : P(t, fest, y)); T.face(name, p(l, y0), p(q, y0), p(q, y1), p(l, y1), c, o); };
  const REIHE = [791.5, 794.5, 797.5, 800.5]; // Tische im Gastraum
  B.at(xm, Z);
  waende(); dach(); boden(); theke(); gastraum(); terrasse(); eingang();
  (live.zones ||= []).push({ cx: xm, cz: Z, ux: 0, uz: 1, hl: hw - 0.12, hw: (x1 - x0) / 2 - 0.12, minY: Y - 0.5, maxY: Y + 2.6, dist: 3.4 });
  (live.interact ||= []).push({ x: 793.6, z: Z - 4.35, y: Y, r: 1.9, label: 'Kaffee trinken', id: 'coffee', zu: { x: 793.6, z: Z - 8 } }, { x: 797.4, z: Z - 4.35, y: Y, r: 1.9, label: 'Kuchen essen', id: 'kuchen', zu: { x: 797.4, z: Z - 8 } });
  live.pools.push([x0 - 2, Z, 8, Y], [806.6, Z - 5, 8, Y], [806.6, Z + 5, 8, Y]);

  // ---------------------------------------------------------------- Wände
  function waende() {
    /** Wand mit Öffnungen [Mitte, halbe Breite, unten, oben, Art] */
    const wand = (quer, fest, s, a, b, L) => {
      const stueck = (p, q, y0, y1) => {
        if (q - p < 0.02 || y1 - y0 < 0.02) return; const A = fest + s * DICK; const I = fest - s * DICK;
        const teil = (n, f, sr, lo, hi, c, o) => { const u = Math.max(y0, lo); const m = Math.min(y1, hi); if (m > u + 0.005) wf(n, quer, f, sr, p, q, u, m, c, o); };
        teil('glatt', A + s * 0.02, s, -0.02, 0.62, GRUEN); teil('glatt', A, s, 0.62, H, SIDING); for (let y = 0.84; y < H; y += 0.17) { teil('glatt', A + s * 0.012, s, y, y + 0.022, FUGE, NAH); teil('glatt', A + s * 0.012, s, y + 0.022, y + 0.05, LICHT, NAH); } // Stülpschalung: Schattenfuge und helle Brettkante
        drin(); teil('glatt', I, -s, 0, 1.0, tone(GRUEN, 1.25)); teil('stoff', I, -s, 1.0, H, rgb('#dfe6d2')); T.innen(false);
      };
      let p = a; for (const [m, h, lo, hi] of L) { stueck(p, m - h, 0, H); stueck(m - h, m + h, 0, lo); stueck(m - h, m + h, hi, H); p = m + h; } stueck(p, b, 0, H);
      const bx = (t, d, w, tief, y0, y1, c, o) => (quer ? box('glatt', fest + d, t, tief, w, y0, y1, c, o) : box('glatt', t, fest + d, w, tief, y0, y1, c, o));
      { let q = a - 0.1; for (const [m, h, , , art] of [...L, [b + 0.2, 0.1, 0, 0, 'tuer']]) if (art === 'tuer') { bx((q + m - h) / 2, s * (DICK + 0.04), m - h - q, 0.06, 0.6, 0.67, WEISS); q = m + h; } } // Gurtleiste außen, an den Türen unterbrochen
      drin(); { let q = a + 0.1; for (const [m, h, lo, , art] of [...L, [b, 0.1, 0]]) { const e = art === 'tuer' || lo === 0 ? m - h : null; if (e === null) continue; bx((q + e) / 2, -s * (DICK + 0.02), e - q, 0.04, 0.98, 1.05, WARM, NAH); bx((q + e) / 2, -s * (DICK + 0.02), e - q, 0.04, 0, 0.12, DUNKEL, NAH); for (let t = q + 0.3; t < e - 0.1; t += 0.6) bx(t, -s * (DICK + 0.012), 0.05, 0.024, 0.12, 0.98, tone(GRUEN, 1.05), NAH); q = m + h; } } T.innen(false);
      for (const [m, h, lo, hi, art] of L) {
        const M = 2 * DICK + 0.08; for (const e of [-1, 1]) bx(m + e * (h - 0.03), 0, 0.1, M, lo, hi, WEISS); bx(m, 0, 2 * h + 0.16, M + 0.04, hi - 0.05, hi + 0.09, WEISS);
        bx(m, s * (DICK + 0.05), 2 * h + 0.3, 0.12, hi + 0.09, hi + 0.15, WEISS); // Verdachung
        if (art === 'tuer') continue;
        bx(m, 0, 2 * h + 0.2, M + 0.16, lo - 0.05, lo + 0.03, WEISS);
        const pt = (t, y) => (quer ? P(fest, t, y) : P(t, fest, y)); B.quad('hX', pt(m - h, lo), pt(m + h, lo), pt(m + h, hi), pt(m - h, hi), GLAS); B.quad('hX', pt(m + h, lo), pt(m - h, lo), pt(m - h, hi), pt(m + h, hi), GLAS);
        bx(m, 0, 0.05, 0.07, lo, hi, WEISS, NAH); bx(m, 0, 2 * h, 0.07, hi - 0.62, hi - 0.57, WEISS, NAH); for (const e of [-1, 1]) bx(m + e * h * 0.5, 0, 0.035, 0.06, hi - 0.58, hi, WEISS, NAH);
        drin(); for (let k = 0; k < 6; k++) { const a0 = m - h + (2 * h * k) / 6; const b0 = a0 + (2 * h) / 6; const c = k % 2 ? CREME : ROT; const f = fest - s * (DICK + 0.06); wf('glatt', quer, f, -s, a0, b0, hi - 0.34 - (k % 2) * 0.05, hi + 0.02, c, NAH); wf('glatt', quer, f - s * 0.004, s, a0, b0, hi - 0.34 - (k % 2) * 0.05, hi + 0.02, tone(c, 0.8), NAH); } T.innen(false); // Querbehang
        if (art === 'kasten') { const f = fest + s * (DICK + 0.2); bx(m, s * (DICK + 0.2), 2 * h - 0.1, 0.26, lo - 0.32, lo - 0.08, GRUEN); for (let k = 0; k < 11; k++) { const t = m - h + 0.16 + (k * (2 * h - 0.32)) / 10; const q = quer ? [f + rnd(-0.05, 0.05), t] : [t, f + rnd(-0.05, 0.05)]; busch(q[0], q[1], lo - 0.05, 0.1, rgb('#4c7a3a')); bluete(q[0], q[1], lo + 0.05 + rnd(0, 0.04), 0.055, rgb(pick(['#e8524a', '#f3f1ea', '#e889a8', '#f4d35e']))); } }
      }
      let e = a; for (const [m, h, , , art] of L) if (art === 'tuer') { quer ? hit(fest - DICK, fest + DICK, e, m - h, Y - 0.4, Y + H, { cam: true }) : 0; e = m + h; } quer ? hit(fest - DICK, fest + DICK, e, b, Y - 0.4, Y + H, { cam: true }) : hit(e, b, fest - DICK, fest + DICK, Y - 0.4, Y + H, { cam: true });
      for (const [m, h, , hi, art] of L) if (art === 'tuer') hit(fest - DICK, fest + DICK, m - h, m + h, Y + hi, Y + H, { cam: true });
    };
    const F = 1.05; const T0 = [0, TUER, 0, THOCH, 'tuer'];
    wand(true, x0, -1, -hw, hw, [[-6.3, F, 0.95, 2.6, 'kasten'], T0, [3.3, F, 0.95, 2.6, 'kasten'], [6.4, F, 0.95, 2.6, 'kasten']]);
    wand(true, x1, 1, -hw, hw, [[-6.3, F, 0.7, 2.6], [-3.3, F, 0.7, 2.6], T0, [3.3, F, 0.7, 2.6], [6.4, F, 0.7, 2.6]]);
    wand(false, hw, 1, x0, x1, [[792, F, 0.95, 2.6, 'kasten'], [796, F, 0.95, 2.6, 'kasten'], [800, F, 0.95, 2.6, 'kasten']]);
    wand(false, -hw, -1, x0, x1, [[790.75, 0.6, 0.95, 2.6, 'kasten'], [801.25, 0.6, 0.95, 2.6, 'kasten']]);
    for (const x of [x0, x1]) for (const s of [-1, 1]) { box('glatt', x, s * hw, 0.34, 0.34, -0.02, H, WEISS); box('glatt', x, s * hw, 0.42, 0.42, 0, 0.5, WEISS); box('glatt', x, s * hw, 0.42, 0.42, H - 0.3, H - 0.08, WEISS, NAH); }
    // Blindes Fenster mit Läden (innen steht das Klavier), dazu Läden an den Westfenstern
    const laden = (v) => { for (const e of [-0.27, 0.27]) { box('glatt', x0 - DICK - 0.05, v + e, 0.05, 0.5, 0.95, 2.6, GRUEN); for (let y = 1.04; y < 2.5; y += 0.13) box('glatt', x0 - DICK - 0.085, v + e, 0.03, 0.4, y, y + 0.06, tone(GRUEN, 1.25), NAH); } };
    laden(-3.3); box('glatt', x0 - DICK - 0.03, -3.3, 0.08, 1.24, 2.6, 2.72, WEISS); box('glatt', x0 - DICK - 0.03, -3.3, 0.1, 1.24, 0.86, 0.94, WEISS); for (const v of [-6.3, 3.3, 6.4]) for (const e of [-1, 1]) laden(v + e * 1.62 + (v === -6.3 && e > 0 ? -0.04 : 0));
    // Nordseite außen: Rankgitter mit Rosen
    for (let k = 0; k <= 8; k++) box('glatt', 792.4 + k * 0.9, -hw - DICK - 0.05, 0.04, 0.04, 0.7, 2.7, WEISS, NAH); for (let y = 0.9; y < 2.8; y += 0.45) box('glatt', 796, -hw - DICK - 0.05, 7.3, 0.03, y, y + 0.04, WEISS, NAH);
    const rw = -hw - DICK - 0.07; const blatt = (x, y, g, c, d) => { const w = rnd(0, TAU); const u = [Math.cos(w) * g, Math.sin(w) * g]; const q = (a, b2, t) => P(x - u[0] * a - u[1] * b2, rw - d - t, y + u[1] * a - u[0] * b2); B.layer = T.lage('glatt'); B.tri('hDH', q(1, 0, 0.015), q(0, -0.55, 0.035), q(-1, 0, 0), c); B.tri('hDH', q(0, 0.55, 0.035), q(1, 0, 0.015), q(-1, 0, 0), tone(c, 0.86)); };
    for (let k = 0; k < 7; k++) { // Ranken wachsen aus dem Pflanzkasten hoch und fächern sich auf
      let x = 792.8 + k * 1.05; let y = 0.4; const steil = rnd(-0.12, 0.12); const n = 9 + Math.floor(rnd(0, 5)); for (let i = 0; i < n; i++) { const e = [x + steil + rnd(-0.16, 0.16), y + rnd(0.13, 0.21)]; rohr([x, rw - 0.02, y], [e[0], rw - 0.02, e[1]], 0.014, rgb('#6b4a2c'), 3); [x, y] = e; for (let b = 0; b < 22; b++) { const t = 0.22 + 0.13 * Math.sin((i / n) * Math.PI); blatt(x + rnd(-1, 1) * t * 1.7, y + rnd(-0.16, 0.16), rnd(0.055, 0.09), tone(rgb('#4d8040'), rnd(0.7, 1.2)), rnd(0, 0.09)); } if (i > 1) for (let b = 0; b < 3; b++) { const c = rgb(['#d23c4e', '#e8758f', '#f3b9c2'][(k + b) % 3]); const X = x + rnd(-0.34, 0.34); const Q = y + rnd(-0.15, 0.15); for (const [g, d, f] of [[0.062, 0.1, 0.85], [0.036, 0.125, 1.12]]) for (let a = 0; a < 5; a++) { const w = (a * TAU) / 5 + d * 30; const z = w + TAU / 5; B.layer = T.lage('glatt'); B.tri('hDH', P(X, rw - d - 0.03, Q), P(X - Math.cos(w) * g, rw - d, Q + Math.sin(w) * g), P(X - Math.cos(z) * g, rw - d, Q + Math.sin(z) * g), tone(c, f)); } } }
    }
    box('holz', 796, -hw - 0.5, 7.4, 0.5, 0, 0.42, WARM); hit(792.3, 799.7, -hw - 0.75, -hw, Y - 0.3, Y + 0.42);
  }

  // ---------------------------------------------------------------- Dach
  function dach() {
    const A = (x1 - x0) / 2; const o = 0.6; const KUPFER = rgb('#4f9a86');
    const R = [[A + o, hw + o, H], [A - 1.0, hw - 1.0, H + 1.5], [0.35, hw - A + 0.35, H + 2.75]]; // Traufe, Knick, First
    /** Dachfläche mit durchlaufenden Falzen */
    const flaeche = (a, b, c, d) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const e = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; const u = (p) => ((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1]) / 1.6; const h = Math.hypot(d[2] - a[2], Math.hypot(d[0] - a[0], d[1] - a[1])) / 1.6; T.face('blech', P(...a), P(...b), P(...c), P(...d), KUPFER, { uv: [u(a), 0, u(b), 0, u(c), h, u(d), h] }); };
    for (let r = 0; r < 2; r++) { const [a, b, y] = R[r]; const [c, d, z] = R[r + 1]; const E = [[-a, b], [a, b], [a, -b], [-a, -b]]; const F = [[-c, d], [c, d], [c, -d], [-c, -d]]; for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; flaeche([xm + E[i][0], E[i][1], y], [xm + E[j][0], E[j][1], y], [xm + F[j][0], F[j][1], z], [xm + F[i][0], F[i][1], z]); T.balken('glatt', P(xm + E[i][0], E[i][1], y + 0.03), P(xm + F[i][0], F[i][1], z + 0.03), 0.14, 0.09, tone(KUPFER, 0.8)); T.balken('glatt', P(xm + F[i][0], F[i][1], z + 0.02), P(xm + F[j][0], F[j][1], z + 0.02), 0.12, 0.08, tone(KUPFER, 0.8)); } }
    { const [a, b] = R[2]; fl([xm - a, b, R[2][2]], [xm + a, b, R[2][2]], [xm + a, -b, R[2][2]], [xm - a, -b, R[2][2]], KUPFER); }
    // Traufe: Untersicht, Rinne, Zackenbrett, Birnen
    const [a, b] = R[0]; for (const [p, q, s, t] of [[-a, a, hw, b], [-a, a, -b, -hw]]) fl([xm + p, s, H - 0.01], [xm + q, s, H - 0.01], [xm + q, t, H - 0.01], [xm + p, t, H - 0.01], CREME); for (const [p, q] of [[-a, -A], [A, a]]) fl([xm + p, -hw, H - 0.01], [xm + q, -hw, H - 0.01], [xm + q, hw, H - 0.01], [xm + p, hw, H - 0.01], CREME);
    const K = [[-a, b], [a, b], [a, -b], [-a, -b]]; for (let i = 0; i < 4; i++) {
      const p = K[i]; const q = K[(i + 1) % 4]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const n = Math.round(l / 0.42); const e = [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; const nx = [-e[1], e[0]]; const w = (t, y, d = 0.02) => [xm + p[0] + e[0] * t + nx[0] * d, p[1] + e[1] * t + nx[1] * d, y];
      T.balken('glatt', P(...w(0, H + 0.03, 0.03)), P(...w(l, H + 0.03, 0.03)), 0.1, 0.12, WEISS);
      for (let k = 0; k < n; k++) { const t0 = (k * l) / n; const t1 = ((k + 1) * l) / n; const m = (t0 + t1) / 2; dr(w(t0, H - 0.02), w(m, H - 0.24), w(t1, H - 0.02), WEISS); dr(w(t1, H - 0.02, 0.01), w(m, H - 0.24, 0.01), w(t0, H - 0.02, 0.01), tone(WEISS, 0.75)); if (k % 2) birne(...P(...w(t0, H - 0.06, 0.07)), 0.06); }
    }
    hit(xm - a, xm + a, -b, b, Y + H - 0.05, Y + H + 0.06, { cam: true, roof: (x, z) => { const d = Math.min(a - Math.abs(x - xm), b - Math.abs(z - Z)); return Y + H + (d < 1.6 ? (Math.max(0, d) * 1.5) / 1.6 : 1.5 + Math.min(1.25, ((d - 1.6) * 1.25) / (A - 1.35))); } });
    // Uhrentürmchen mit Laternenfenstern, Haube und Möwe als Wetterfahne
    const y = H + 2.7; box('glatt', xm, 0, 2.1, 2.1, y - 0.6, y + 0.3, SIDING); for (const k of [0.02, 0.17]) box('glatt', xm, 0, 2.125, 2.125, y + k, y + k + 0.022, FUGE, NAH); box('glatt', xm, 0, 2.3, 2.3, y + 0.3, y + 0.4, WEISS); box('glatt', xm, 0, 1.7, 1.7, y + 0.4, y + 1.75, WEISS); box('glatt', xm, 0, 2.2, 2.2, y + 1.75, y + 1.87, WEISS);
    for (const [q, s] of [[true, -1], [true, 1], [false, 1], [false, -1]]) { const f = (q ? xm : 0) + s * 0.86; if (q) { T.decal('uhr', P(f + s * 0.01, 0, y + 1.08), [0, 0, -s], [0, 1, 0], 1.16, 1.16, [1, 1, 1], 'hL'); } else { const p = (t, k) => (P(xm + t, f + s * 0.01, k)); const c = rgb('#f3cf8c'); B.quad('hG', ...(s > 0 ? [p(-0.55, y + 0.55), p(0.55, y + 0.55), p(0.55, y + 1.6), p(-0.55, y + 1.6)] : [p(0.55, y + 0.55), p(-0.55, y + 0.55), p(-0.55, y + 1.6), p(0.55, y + 1.6)]), c); for (const t of [-0.55, 0, 0.55]) box('glatt', xm + t, f + s * 0.02, 0.05, 0.05, y + 0.5, y + 1.65, GRUEN, NAH); box('glatt', xm, f + s * 0.02, 1.14, 0.05, y + 1.05, y + 1.1, GRUEN, NAH); } }
    rund(xm, 0, [[1.42, y + 1.86], [1.12, y + 2.1], [0.92, y + 2.5], [0.55, y + 2.95], [0.12, y + 3.25], [0.05, y + 3.6]], 12, KUPFER, {}); rund(xm, 0, [[1.42, y + 1.865], [0.4, y + 1.865]].reverse(), 12, CREME, {}); rund(xm, 0, [[0.05, y + 3.55], [0.16, y + 3.68], [0.05, y + 3.82], [0.025, y + 3.85], [0.02, y + 4.7], [0, y + 4.72]], 8, GOLD, {});
    { const m = (u, k) => [xm + u * 0.6, u * 0.8, y + 4.45 + k]; const c = rgb('#e9e3d2'); for (const [p, q, r] of [[[0, 0.02], [0.42, 0.26], [0.1, 0.12]], [[0, 0.02], [0.1, 0.12], [-0.34, 0.3]], [[-0.3, -0.02], [0.34, 0.0], [0.0, 0.1]], [[0.34, 0.0], [0.5, 0.05], [0.3, 0.06]]]) { dr(m(...p), m(...q), m(...r), c); dr(m(...r), m(...q), m(...p), tone(c, 0.8)); } }
  }

  // ---------------------------------------------------------------- Boden, Decke, Lampen
  function boden() {
    drin(); const n = 20; const m = 28; const a = x0 + DICK; const b = hw - DICK; const dx = (x1 - x0 - 2 * DICK) / n; const dv = (2 * b) / m; const HELL = rgb('#ece3cc'); const GR = rgb('#4f7f74');
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const x = a + i * dx; const v = -b + k * dv; fl([x, v + dv, 0.012], [x + dx, v + dv, 0.012], [x + dx, v, 0.012], [x, v, 0.012], tone((i + k) % 2 ? HELL : GR, rnd(0.95, 1.04))); }
    fl([a, -b, H - 0.1], [x1 - DICK, -b, H - 0.1], [x1 - DICK, b, H - 0.1], [a, b, H - 0.1], rgb('#f3ead6'));
    for (const v of [-6.4, -3.2, 0, 3.2, 6.4]) box('glatt', xm, v, x1 - x0 - 0.2, 0.18, H - 0.28, H - 0.1, WARM); for (const x of [792.8, 799.2]) box('glatt', x, 0, 0.14, 2 * hw - 0.2, H - 0.22, H - 0.1, WARM, NAH);
    const lampe = (x, v, y = 2.1) => { rohr([x, v, H - 0.1], [x, v, y + 0.26], 0.01, GOLD, 4); rund(x, v, [[0.24, y], [0.22, y + 0.06], [0.1, y + 0.2], [0.05, y + 0.27], [0, y + 0.28]], 12, GRUEN); rund(x, v, [[0.05, y + 0.18], [0.23, y + 0.003]].reverse(), 12, CREME); rund(x, v, [[0, y - 0.03], [0.06, y + 0.01], [0.055, y + 0.08]], 8, LAMPE); };
    for (const x of REIHE) { lampe(x, 3.7); lampe(x, 7.2); } for (const x of [792.4, 794.7, 797.4, 799]) lampe(x, -5.4, 2.25); for (const x of [794.6, 798.2]) lampe(x, -2.7, 2.2);
    const l0 = x0 + 0.26; const l1 = x1 - 0.26; // zwischen den beiden Fußmatten
    fl([l0, 0.72, 0.02], [l1, 0.72, 0.02], [l1, -0.72, 0.02], [l0, -0.72, 0.02], tone(ROT, 0.9)); for (const s of [-1, 1]) fl([l0, s * 0.62 + 0.03, 0.023], [l1, s * 0.62 + 0.03, 0.023], [l1, s * 0.62 - 0.03, 0.023], [l0, s * 0.62 - 0.03, 0.023], GOLD, NAH); // Läufer von Tür zu Tür
    // Leuchter aus einem Steuerrad über dem Gang
    const y = 2.45; T.ring('glatt', P(xm, -1.2, y), [0, 1, 0], 0.62, 0.045, 18, 6, WARM); T.ring('glatt', P(xm, -1.2, y), [0, 1, 0], 0.2, 0.04, 12, 5, GOLD); for (let k = 0; k < 8; k++) { const w = (k / 8) * TAU; const q = (r, h = y) => [xm + Math.cos(w) * r, -1.2 + Math.sin(w) * r, h]; rohr(q(0.1), q(0.84), 0.022, WARM, 5); rund(q(0.62)[0], q(0.62)[1], [[0.035, y + 0.05], [0.05, y + 0.12], [0.03, y + 0.18], [0, y + 0.2]], 7, LAMPE); if (k % 2) rohr(q(0.6), [xm, -1.2, H - 0.12], 0.007, GOLD, 3); }
    T.innen(false);
  }

  // ---------------------------------------------------------------- Theke
  function theke() {
    drin(); const v0 = -5.4; const a = 791.4; const b = 799.6; const m = (a + b) / 2;
    box('glatt', m, v0, b - a, 0.62, 0.1, 1.02, tone(DUNKEL, 1.3)); box('glatt', m, v0, b - a - 0.1, 0.5, 0.012, 0.1, DUNKEL); box('glatt', m, v0 + 0.03, b - a + 0.16, 0.8, 1.02, 1.08, rgb('#efe6d2')); box('glatt', m, v0 + 0.03, b - a + 0.12, 0.76, 0.99, 1.02, GOLD, NAH);
    for (let i = 0; i < 9; i++) { const x = a + 0.46 + i * ((b - a - 0.92) / 8); box('glatt', x, v0 + 0.32, 0.74, 0.03, 0.2, 0.92, WARM, NAH); box('glatt', x, v0 + 0.34, 0.56, 0.02, 0.29, 0.83, tone(WARM, 0.82), NAH); }
    rohr([a + 0.1, v0 + 0.52, 0.2], [b - 0.1, v0 + 0.52, 0.2], 0.025, GOLD, 7); for (let i = 0; i < 5; i++) { const x = a + 0.3 + (i * (b - a - 0.6)) / 4; rohr([x, v0 + 0.52, 0.2], [x, v0 + 0.3, 0.2], 0.015, GOLD, 5); }
    hit(a, b, v0 - 0.34, v0 + 0.42, Y - 0.3, Y + 1.08); // Seiten: links Wand, rechts Schwingtür
    box('glatt', (b + x1) / 2, v0, x1 - b - 0.3, 0.05, 0.25, 0.98, WARM, NAH); hit(b, x1 - DICK, v0 - 0.05, v0 + 0.05, Y - 0.3, Y + 1.0); box('glatt', (a + x0) / 2, v0, a - x0, 0.62, 0.012, 1.02, tone(DUNKEL, 1.3)); box('glatt', (a + x0) / 2, v0 + 0.03, a - x0 - 0.12, 0.8, 1.02, 1.079, rgb('#efe6d2')); for (const x of [790.15, 790.98]) { box('glatt', x, v0 + 0.32, 0.72, 0.03, 0.2, 0.92, WARM, NAH); box('glatt', x, v0 + 0.34, 0.54, 0.02, 0.29, 0.83, tone(WARM, 0.82), NAH); } hit(x0, a, v0 - 0.34, v0 + 0.42, Y - 0.3, Y + 1.08);
    // Rückwand: Schrank, Regale mit Spiegel, Kaffeemaschine, Karte
    const w = -hw + DICK; box('glatt', 796, w + 0.32, 7.6, 0.6, 0.012, 0.9, tone(GRUEN, 1.1)); box('glatt', 796, w + 0.33, 7.7, 0.68, 0.9, 0.95, WARM); for (let i = 0; i < 10; i++) { box('glatt', 792.6 + i * 0.76, w + 0.63, 0.68, 0.02, 0.1, 0.84, tone(GRUEN, 1.35), NAH); kugel(792.6 + i * 0.76 + (i % 2 ? -0.26 : 0.26), w + 0.66, 0.6, 0.02, GOLD, 5); } hit(792.1, 799.9, w, w + 0.66, Y - 0.3, Y + 0.95);
    box('glatt', 796, w + 0.02, 7.4, 0.03, 1.05, 2.2, tone(STAHL, 1.05)); for (const y of [1.45, 1.82, 2.2]) box('glatt', 796, w + 0.17, 7.5, 0.3, y - 0.035, y, WARM, y < 2 ? NAH : {}); for (const x of [792.25, 794.1, 797.9, 799.75]) box('glatt', x, w + 0.17, 0.05, 0.3, 0.95, 2.2, WARM, NAH);
    const F = ['#3f8a5c', '#c98a2c', '#a5342b', '#e6d9b4', '#5a7fa8', '#7a4a2e'].map(rgb); for (const y of [1.45, 1.82]) for (let i = 0; i < 26; i++) { const x = 792.5 + i * 0.272; if (Math.abs(x - 794.1) < 0.09 || Math.abs(x - 797.9) < 0.09) continue; if (y < 1.5 ? i < 7 || i > 19 : i % 3) rund(x, w + 0.17, [[0.045, y], [0.045, y + 0.16], [0.017, y + 0.22], [0.017, y + 0.27], [0, y + 0.275]], 6, F[(i * 5 + (y > 1.5 ? 2 : 0)) % 6]); else rund(x, w + 0.17, [[0.03, y], [0.05, y + 0.02], [0.055, y + 0.09], [0.045, y + 0.09], [0, y + 0.03]], 7, y < 1.5 ? CREME : F[i % 6]); }
    T.decal('cafekarte', P(796, w + 0.03, 2.66), [1, 0, 0], [0, 1, 0], 2.7, 0.8, tone(WEISS, 1.05));
    { const x = 794; const v = w + 0.36; box('glatt', x, v, 1.1, 0.5, 0.95, 1.06, DUNKEL, NAH); box('glatt', x, v - 0.03, 1.02, 0.42, 1.06, 1.42, STAHL, NAH); box('glatt', x, v, 1.08, 0.5, 1.42, 1.47, GOLD, NAH); rund(x, v - 0.02, [[0.2, 1.47], [0.21, 1.52], [0.17, 1.66], [0.08, 1.74], [0.03, 1.76], [0.05, 1.8], [0, 1.84]], 12, GOLD); for (const e of [-0.3, 0, 0.3]) { rund(x + e, v + 0.22, [[0.045, 1.24], [0.045, 1.32]], 8, FARBE.eisen); rohr([x + e, v + 0.22, 1.26], [x + e, v + 0.38, 1.24], 0.014, DUNKEL, 5); rund(x + e, v + 0.2, [[0.03, 1.06], [0.045, 1.12], [0, 1.1]], 7, CREME); } for (const e of [-0.44, 0.44]) rund(x + e, v, [[0.04, 1.47], [0.04, 1.55], [0, 1.56]], 7, CREME); for (let k = 0; k < 6; k++) rund(x - 0.44 + (k % 3) * 0.12, v - 0.12 + ((k / 3) | 0) * 0.13, [[0.03, 1.47], [0.045, 1.53], [0, 1.51]], 6, WEISS); } // Kaffeemaschine
    for (const [x, c] of [[795.2, '#7a4a2e'], [795.5, '#a8702a'], [795.8, '#4c8a4a']]) { rund(x, w + 0.3, [[0.1, 0.95], [0.12, 1.0], [0.12, 1.24], [0.09, 1.28]], 9, rgb(c)); rund(x, w + 0.3, [[0.09, 1.28], [0.1, 1.31], [0.03, 1.35], [0, 1.37]], 9, GOLD); }
    box('glatt', 797.1, w + 0.34, 0.7, 0.5, 0.95, 1.3, STAHL, NAH); box('glatt', 797.1, w + 0.6, 0.5, 0.02, 1.0, 1.24, DUNKEL, NAH); // Backofen
    // Kuchenvitrine auf der Theke
    const c0 = 795.9; const c1 = 798.9; const cm = (c0 + c1) / 2; box('glatt', cm, v0 - 0.02, c1 - c0, 0.56, 1.08, 1.13, WARM, NAH); box('glatt', cm, v0 - 0.02, c1 - c0, 0.54, 1.62, 1.65, WARM, NAH); box('glatt', cm, v0 - 0.08, c1 - c0 - 0.06, 0.36, 1.36, 1.375, tone(STAHL, 1.1), NAH); for (const x of [c0, c1]) for (const e of [-1, 1]) box('glatt', x - Math.sign(x - cm) * 0.015, v0 - 0.02 + e * 0.26, 0.03, 0.03, 1.13, 1.62, GOLD, NAH);
    { const f = v0 + 0.25; B.quad('hX', P(c0, f, 1.13), P(c1, f, 1.13), P(c1, f, 1.62), P(c0, f, 1.62), GLAS); B.quad('hX', P(c1, f, 1.13), P(c1, f - 0.54, 1.13), P(c1, f - 0.54, 1.62), P(c1, f, 1.62), GLAS); B.quad('hX', P(c0, f - 0.54, 1.13), P(c0, f, 1.13), P(c0, f, 1.62), P(c0, f - 0.54, 1.62), GLAS); hit(c0, c1, v0 - 0.3, v0 + 0.26, Y + 1.0, Y + 1.65); }
    const torte = (x, v, y, art) => { const [t, s, k] = [['#5a3420', '#f2e8d8', '#b3261c'], ['#e8c27a', '#f7efda', '#d9a03c'], ['#f3e9d6', '#e889a8', '#c22a4a'], ['#c98d48', '#b06a30', '#7a4a2e'], ['#f6f0e2', '#8cc4d8', '#f0d060']][art % 5].map(rgb); rund(x, v, [[0.17, y], [0.17, y + 0.012], [0, y + 0.013]], 12, WEISS); rund(x, v, [[0.135, y + 0.013], [0.135, y + 0.05]], 12, t); rund(x, v, [[0.138, y + 0.05], [0.138, y + 0.068]], 12, s); rund(x, v, [[0.135, y + 0.068], [0.135, y + 0.105]], 12, t); rund(x, v, [[0.138, y + 0.105], [0.13, y + 0.12], [0, y + 0.122]], 12, s); for (let i = 0; i < 6; i++) bluete(x + Math.cos(i * 1.047) * 0.1, v + Math.sin(i * 1.047) * 0.1, y + 0.13, 0.019, k); };
    for (let i = 0; i < 7; i++) torte(c0 + 0.24 + i * 0.42, v0 - 0.0, 1.13, i); for (let i = 0; i < 6; i++) torte(c0 + 0.45 + i * 0.42, v0 - 0.08, 1.375, i * 2 + 1);
    // Kasse, Keksgläser, Blumen
    box('glatt', 792.3, v0 - 0.02, 0.42, 0.4, 1.08, 1.22, GOLD, NAH); T.balken('glatt', P(792.3, v0 - 0.12, 1.22), P(792.3, v0 - 0.12, 1.5), 0.36, 0.14, tone(GOLD, 0.9), NAH); box('glatt', 792.3, v0 - 0.12, 0.3, 0.04, 1.5, 1.6, DUNKEL, NAH); for (let i = 0; i < 9; i++) rund(792.18 + (i % 3) * 0.12, v0 + 0.02 + ((i / 3) | 0) * 0.06, [[0.022, 1.22], [0.022, 1.25], [0, 1.252]], 6, CREME);
    for (const [x, c] of [[794.9, '#c98d48'], [795.25, '#e889a8']]) { rund(x, v0 - 0.05, [[0.1, 1.08], [0.12, 1.12], [0.12, 1.3], [0.09, 1.34]], 9, rgb(c)); rund(x, v0 - 0.05, [[0.095, 1.34], [0.1, 1.37], [0, 1.4]], 9, WARM); }
    strauss(793.1, v0 - 0.12, 1.08); tasse(793.9, v0 + 0.12, 1.08); tasse(794.3, v0 + 0.14, 1.08);
    for (let i = 0; i < 5; i++) { const x = 792.1 + i * 0.86; const v = v0 + 0.95; rund(x, v, [[0.2, 0.012], [0.2, 0.03], [0.04, 0.06], [0.03, 0.66]], 10, GOLD); rund(x, v, [[0.17, 0.66], [0.2, 0.7], [0.19, 0.76], [0, 0.775]], 12, ROT); T.ring('glatt', P(x, v, 0.28), [0, 1, 0], 0.15, 0.012, 12, 4, GOLD); hit(x - 0.17, x + 0.17, v - 0.17, v + 0.17, Y - 0.3, Y + 0.76); }
    T.innen(false);
  }
  function tasse(x, v, y, kaffee = true) { rund(x, v, [[0.05, y], [0.085, y + 0.014], [0, y + 0.012]], 9, WEISS); rund(x, v, [[0.025, y + 0.014], [0.045, y + 0.035], [0.05, y + 0.075]], 8, WEISS); rund(x, v, [[0.049, y + 0.068], [0, y + 0.069]], 8, rgb(kaffee ? '#4a2a18' : '#d9b98a')); }
  function strauss(x, v, y) { rund(x, v, [[0.035, y], [0.055, y + 0.06], [0.03, y + 0.13], [0.04, y + 0.15]], 8, rgb('#7fa8c0')); const c = rgb(pick(['#e8524a', '#f4d35e', '#e889a8', '#f3f1ea'])); for (let k = 0; k < 6; k++) { const a = k * 1.05; const r = k ? 0.05 : 0; const q = [x + Math.cos(a) * r, v + Math.sin(a) * r, y + 0.24 - r * 0.6]; rohr([x, v, y + 0.13], q, 0.005, rgb('#4c7a3a'), 3); bluete(q[0], q[1], q[2], 0.034, c); } }
  /** Bugholzstuhl, schaut in Richtung w (0 = +x) */
  function stuhl(x, v, w, c = DUNKEL, sitz = WARM, fest = true) {
    (live.stuehle ||= []).push({ x, z: Z + v, h: Math.atan2(Math.cos(w), Math.sin(w)), tisch: tischNr }); // Plätze für Gäste (stegleben.js)
    const f = [Math.cos(w), Math.sin(w)]; const q = (a, b, y) => [x + f[0] * a - f[1] * b, v + f[1] * a + f[0] * b, y]; // a = nach vorn, b = seitlich
    rund(x, v, [[0.19, 0.43], [0.21, 0.45], [0.2, 0.475], [0, 0.48]], 10, sitz); for (const a of [-1, 1]) for (const b of [-1, 1]) rohr(q(a * 0.14, b * 0.14, 0.45), q(a * 0.19, b * 0.18, 0.012), 0.014, c, 4);
    const bogen = (r, h, n, u) => { let p = q(-0.17, -r, u); for (let k = 1; k <= n; k++) { const t = Math.PI * (k / n); const e = q(-0.17 - 0.07 * Math.sin(t), -Math.cos(t) * r, u + (h - u) * Math.sin(t) ** 0.7); rohr(p, e, 0.013, c, 4); p = e; } }; bogen(0.18, 0.9, 6, 0.45); bogen(0.11, 0.78, 5, 0.46);
    if (fest) hit(x - 0.2, x + 0.2, v - 0.2, v + 0.2, Y - 0.3, Y + 0.8);
  }
  function tisch(x, v, c = CREME, r = 0.42) { tischNr++; rund(x, v, [[0.24, 0.012], [0.22, 0.04], [0.05, 0.08], [0.035, 0.7]], 10, FARBE.eisen); rund(x, v, [[r - 0.02, 0.7], [r, 0.715], [r, 0.745], [0, 0.747]], 16, c); hit(x - r * 0.8, x + r * 0.8, v - r * 0.8, v + r * 0.8, Y - 0.3, Y + 0.75); }

  // ---------------------------------------------------------------- Gastraum
  function gastraum() {
    drin(); const gedeck = (x, v, k) => { strauss(x + 0.02, v, 0.747); const n = k % 3; if (n !== 1) { tasse(x - 0.2, v + 0.14, 0.747, n === 0); rund(x - 0.22, v - 0.12, [[0.07, 0.747], [0.1, 0.758], [0, 0.755]], 10, WEISS); rund(x - 0.22, v - 0.12, [[0.045, 0.757], [0.045, 0.8], [0, 0.803]], 5, rgb(['#c98d48', '#5a3420', '#e8c27a'][k % 3])); } if (n) tasse(x + 0.2, v - 0.13, 0.747); };
    REIHE.forEach((x, i) => { tisch(x, 3.7); gedeck(x, 3.7, i); stuhl(x - 0.72, 3.7, 0); stuhl(x + 0.72, 3.7, Math.PI); if (i % 3) stuhl(x, 4.42, -Math.PI / 2 + (i - 1.5) * 0.12); tisch(x, 7.35); gedeck(x, 7.35, i + 1); stuhl(x - 0.72, 7.2, 0.1); stuhl(x + 0.72, 7.2, Math.PI - 0.1); }); [794.6, 798.2].forEach((x, i) => { tisch(x, -2.7); gedeck(x, -2.7, i + 2); stuhl(x - 0.72, -2.7, 0.08); stuhl(x + 0.72, -2.7, Math.PI + 0.08); });
    // Sitzbank an der Südwand
    const a = x0 + 0.35; const b = x1 - 0.35; const m = (a + b) / 2; const w = hw - DICK; box('glatt', m, w - 0.26, b - a, 0.46, 0.012, 0.36, tone(DUNKEL, 1.3)); hit(a, b, w - 0.5, w, Y - 0.3, Y + 0.46);
    for (let i = 0; i < 12; i++) { const t0 = a + (i * (b - a)) / 12; const t1 = t0 + (b - a) / 12; const c = (t0 + t1) / 2; box('glatt', c, w - 0.27, (b - a) / 12 - 0.02, 0.5, 0.36, 0.46, ROT); box('glatt', c, w - 0.06, (b - a) / 12 - 0.02, 0.1, 0.46, 0.92, tone(ROT, 0.92)); } box('glatt', m, w - 0.06, b - a, 0.14, 0.92, 0.96, WARM);
    // Klavier mit Noten, darüber die Bilder
    { const x = x0 + DICK; const v = -2.75; box('glatt', x + 0.24, v, 0.42, 1.42, 0.03, 1.22, DUNKEL); box('glatt', x + 0.26, v, 0.48, 1.5, 1.22, 1.27, tone(DUNKEL, 1.25)); box('glatt', x + 0.56, v, 0.26, 1.42, 0.64, 0.7, DUNKEL); box('glatt', x + 0.56, v, 0.22, 1.3, 0.7, 0.73, CREME, NAH); for (let i = 0; i < 24; i++) if (![2, 6].includes(i % 7)) box('glatt', x + 0.51, v - 0.62 + i * 0.053, 0.12, 0.022, 0.73, 0.745, FARBE.schwarz, NAH); for (const e of [-0.66, 0.66]) box('glatt', x + 0.62, v + e, 0.1, 0.08, 0.03, 0.64, DUNKEL, NAH);
      T.balken('glatt', P(x + 0.47, v, 0.9), P(x + 0.5, v, 0.9), 0.44, 0.3, rgb('#f7f2e2'), NAH); for (const e of [-0.45, 0.45]) { rohr([x + 0.4, v + e, 1.27], [x + 0.4, v + e, 1.38], 0.03, GOLD, 6); rund(x + 0.4, v + e, [[0.018, 1.38], [0.018, 1.48], [0, 1.5]], 6, CREME); } hit(x, x + 0.7, v - 0.74, v + 0.74, Y - 0.3, Y + 1.27);
      rund(x + 1.15, v, [[0.16, 0.012], [0.04, 0.06], [0.03, 0.46]], 8, DUNKEL); rund(x + 1.15, v, [[0.18, 0.46], [0.19, 0.52], [0, 0.54]], 12, ROT); hit(x + 0.99, x + 1.31, v - 0.16, v + 0.16, Y - 0.3, Y + 0.52); // Hocker
      [[-3.45, 1.95, 0], [-2.45, 2.12, 1], [-1.5, 1.9, 2]].forEach(([q, y, k]) => { box('glatt', x + 0.02, q, 0.05, 0.86, y - 0.33, y + 0.33, WARM, NAH); T.decal(`gemaelde${k}`, P(x + 0.052, q, y), [0, 0, -1], [0, 1, 0], 0.82, 0.62); }); }
    // Uhr über der Meertür, Rettungsring, Garderobe, Pflanzen
    T.decal('uhr', P(x1 - DICK - 0.015, 0, 2.78), [0, 0, 1], [0, 1, 0], 0.52, 0.52); T.ring('glatt', P(x1 - DICK - 0.08, 4.86, 1.95), [1, 0, 0], 0.25, 0.07, 16, 8, (i) => (((i / 2) | 0) % 2 ? ROT : WEISS)); T.ring('glatt', P(x1 - DICK - 0.08, -4.82, 1.95), [1, 0, 0], 0.25, 0.07, 16, 8, (i) => (((i / 2) | 0) % 2 ? GRUEN : WEISS));
    { const x = x0 + 0.5; const v = 1.55; rund(x, v, [[0.2, 0.012], [0.03, 0.08], [0.025, 1.8], [0.05, 1.84], [0, 1.88]], 8, DUNKEL); for (let k = 0; k < 5; k++) { const w2 = k * 1.257; rohr([x, v, 1.62], [x + Math.cos(w2) * 0.2, v + Math.sin(w2) * 0.2, 1.74], 0.012, DUNKEL, 4); } rund(x + 0.17, v + 0.06, [[0.16, 0.75], [0.13, 1.2], [0.1, 1.55], [0.03, 1.66]], 7, rgb('#48617a')); rund(x - 0.12, v - 0.14, [[0.13, 1.72], [0.13, 1.735], [0.07, 1.75], [0.065, 1.84], [0, 1.85]], 9, rgb('#b89a5c')); hit(x - 0.15, x + 0.15, v - 0.15, v + 0.15, Y - 0.3, Y + 1.8); }
    for (const [x, v] of [[x1 - 0.55, -1.75], [x1 - 0.55, 1.75], [x0 + 0.5, 5.0]]) pflanze(x, v);
    T.innen(false);
  }
  function pflanze(x, v, k = 1) { rund(x, v, [[0.15 * k, 0.012], [0.21 * k, 0.4 * k], [0.23 * k, 0.4 * k], [0.23 * k, 0.45 * k], [0, 0.42 * k]], 10, rgb('#b8613c')); for (let i = 0; i < 11; i++) { const w = i * 2.4; const h = (0.75 + (i % 4) * 0.17) * k; const c = tone(rgb('#4c8040'), rnd(0.85, 1.15)); const e = [Math.cos(w), Math.sin(w)]; const q = (r, y, b) => [x + e[0] * r - e[1] * b, v + e[1] * r + e[0] * b, y]; const A = q(0.03, 0.42 * k, 0); const M1 = q(0.22 * k, 0.42 * k + h, -0.06 * k); const M2 = q(0.22 * k, 0.42 * k + h, 0.06 * k); const S = q(0.5 * k, 0.3 * k + h * 0.9, 0); for (const [a, b2, d] of [[A, M1, M2], [M1, S, M2]]) { dr(a, b2, d, c, 'hDH'); dr(d, b2, a, tone(c, 0.8), 'hDH'); } } hit(x - 0.2 * k, x + 0.2 * k, v - 0.2 * k, v + 0.2 * k, Y - 0.3, Y + 0.45 * k); }

  // ---------------------------------------------------------------- Terrasse zum Meer
  function terrasse() {
    const markise = (n, v0, v1) => { const ya = 3.02; const yb = 2.6; const xa = x1 + DICK + 0.02; const xb = xa + 2.2; const d = (v1 - v0) / n;
      for (let k = 0; k < n; k++) { const a = v0 + k * d; const b = a + d; const c = k % 2 ? CREME : GRUEN; fl([xb, b, yb], [xb, a, yb], [xa, a, ya], [xa, b, ya], c); fl([xb, a, yb - 0.012], [xb, b, yb - 0.012], [xa, b, ya - 0.012], [xa, a, ya - 0.012], tone(c, 0.75)); const m = (a + b) / 2; fl([xb, b, yb - 0.14], [xb, a, yb - 0.14], [xb, a, yb], [xb, b, yb], c); fl([xb - 0.005, a, yb - 0.14], [xb - 0.005, b, yb - 0.14], [xb - 0.005, b, yb], [xb - 0.005, a, yb], tone(c, 0.75)); let p = [xb, b, yb - 0.14]; for (let i = 1; i <= 4; i++) { const t = (Math.PI * i) / 4; const e = [xb, m + (Math.cos(t) * d) / 2, yb - 0.14 - Math.sin(t) * 0.13]; dr([xb, m, yb - 0.14], p, e, c); dr([xb - 0.005, m, yb - 0.14], [xb - 0.005, e[1], e[2]], [xb - 0.005, p[1], p[2]], tone(c, 0.75)); p = e; } }
      for (const v of [v0 + 0.05, v1 - 0.05]) { rohr([xa, v, 2.2], [xb - 0.03, v, yb - 0.03], 0.02, FARBE.eisen, 5); } for (let v = v0 + 0.6; v < v1; v += 1.1) birne(...P(xb - 0.12, v, yb - 0.1), 0.05); };
    markise(10, -8.6, -1.4); markise(10, 1.4, 8.6); markise(4, -1.4, 1.4);
    let k = 0; for (const x of [804.95, 808.1]) for (const v of [-6.9, -3.6, 3.6, 6.9]) { const W2 = rgb('#eef0ea'); tisch(x, v, W2, 0.45); if (x > 806) schirm(T, B, tone, x, Z + v, Y, 1.45, 2.55, k % 2 ? ROT : GRUEN, CREME, WEISS); const w = 0.5 + k * 0.9; const n = k % 3 ? 3 : 2; for (let i = 0; i < n; i++) { const a = w + (i * TAU) / n; stuhl(x + Math.cos(a) * 0.76, v + Math.sin(a) * 0.76, a + Math.PI, W2, GRUEN); } if (k % 2) { tasse(x - 0.2, v + 0.13, 0.747); tasse(x + 0.17, v - 0.16, 0.747); } else rund(x + 0.12, v + 0.2, [[0.035, 0.747], [0.05, 0.89], [0, 0.88]], 8, rgb(pick(['#f2d24a', '#e8758f']))); strauss(x + (x > 806 ? 0.14 : 0), v - 0.02, 0.747); k++; }
    // Pflanzkästen als Abgrenzung, mit Durchgang
    for (const s of [-1, 1]) for (const [a, b] of [[802.85, 804.3], [804.4, 805.8], [807.2, 811.1]]) { const v = s * 9.35; box('holz', (a + b) / 2, v, b - a, 0.5, 0.05, 0.62, LACK); box('glatt', (a + b) / 2, v, b - a + 0.08, 0.58, 0.6, 0.67, GRUEN); fl([a + 0.04, v + 0.2, 0.675], [b - 0.04, v + 0.2, 0.675], [b - 0.04, v - 0.2, 0.675], [a + 0.04, v - 0.2, 0.675], rgb('#4a3626'), NAH); const n = Math.round((b - a) / 0.2); for (let i = 0; i < n; i++) { const x = a + ((i + 0.5) * (b - a)) / n; const h = rnd(0.72, 0.86); busch(x, v + rnd(-0.1, 0.1), h, rnd(0.12, 0.17), tone(rgb('#4c7f3e'), rnd(0.85, 1.12))); for (let q = 0; q < 2; q++) bluete(x + rnd(-0.1, 0.1), v + rnd(-0.17, 0.17), h + 0.14 + rnd(0, 0.05), 0.05, rgb(pick(['#e8524a', '#f3f1ea', '#e889a8', '#f4d35e', '#8a63b5']))); } hit(a, b, v - 0.27, v + 0.27, Y - 0.3, Y + 0.68); }
  }

  // ---------------------------------------------------------------- Eingang zur Stadt hin
  function eingang() {
    // offene Flügeltüren, an beiden Eingängen nach außen geklappt
    for (const [x, s] of [[x0, -1], [x1, 1]]) for (const e of [-1, 1]) { const v = e * (TUER + 0.02); const a = x + s * (DICK + 0.05); const m = a + s * 0.44; box('glatt', m, v, 0.86, 0.05, 0.03, 0.75, GRUEN); for (const [p, w] of [[a + s * 0.05, 0.1], [a + s * 0.82, 0.1]]) box('glatt', p, v, w, 0.05, 0.75, 2.32, GRUEN); box('glatt', m, v, 0.86, 0.05, 2.2, 2.32, GRUEN); box('glatt', m, v, 0.86, 0.04, 1.46, 1.51, GRUEN, NAH); const p = (t, y, d) => P(a + s * t, v + d, y); for (const q of [1, -1]) { const L = [p(0.1, 0.75, 0), p(0.77, 0.75, 0), p(0.77, 2.2, 0), p(0.1, 2.2, 0)]; if (q > 0) B.quad('hX', ...L, GLAS); else B.quad('hX', L[1], L[0], L[3], L[2], GLAS); } kugel(a + s * 0.8, v + 0.05, 1.05, 0.03, GOLD, 6); kugel(a + s * 0.8, v - 0.05, 1.05, 0.03, GOLD, 6); hit(Math.min(a, a + s * 0.86), Math.max(a, a + s * 0.86), v - 0.03, v + 0.03, Y - 0.3, Y + 2.3); }
    box('glatt', x0, 0, 0.5, 1.8, 0.0, 0.024, FARBE.eisen, NAH); box('glatt', x1, 0, 0.5, 1.8, 0.0, 0.024, FARBE.eisen, NAH);
    // Schild über der Traufe: Tafel mit Bogen, Goldrahmen, Birnen
    const x = x0 - 0.5; const y = H + 0.12; const b = 3.5; const n = 18; const top = (t) => y + 1.12 + Math.sin(t * Math.PI) * 0.5; const q = (t) => -b + 2 * b * t; const C = rgb('#255a54');
    for (let k = 0; k < n; k++) { const s = k / n; const t = (k + 1) / n; fl([x - 0.06, q(s), y], [x - 0.06, q(t), y], [x - 0.06, q(t), top(t)], [x - 0.06, q(s), top(s)], C); fl([x + 0.06, q(t), y], [x + 0.06, q(s), y], [x + 0.06, q(s), top(s)], [x + 0.06, q(t), top(t)], tone(C, 0.75)); T.balken('glatt', P(x, q(s), top(s)), P(x, q(t), top(t)), 0.2, 0.08, GOLD); birne(...P(x - 0.13, (q(s) + q(t)) / 2, (top(s) + top(t)) / 2 + 0.05), 0.065); }
    T.balken('glatt', P(x, -b, y), P(x, b, y), 0.2, 0.08, GOLD); for (const s of [-1, 1]) { T.balken('glatt', P(x, s * b, y), P(x, s * b, top(0)), 0.2, 0.08, GOLD); rund(x, s * b, [[0.07, top(0)], [0.14, top(0) + 0.12], [0.08, top(0) + 0.25], [0, top(0) + 0.28]], 9, GOLD, {}); T.balken('glatt', P(x + 0.05, s * 2.4, y + 0.9), P(x + 1.1, s * 2.4, y + 0.6), 0.06, 0.06, WEISS, NAH); } hit(x - 0.1, x + 0.1, -b, b, Y + y, Y + y + 1.6);
    T.decal('cafe', P(x - 0.07, 0, y + 0.66), [0, 0, 1], [0, 1, 0], 6.5, 1.18, [1.3, 1.3, 1.3], 'hL');
    // Kundenstopper, Buchsbäume, zwei Bänkchen
    { const a = 787.9; const v = 2.7; for (const s of [-1, 1]) { const p = (e, k) => P(a + s * (0.24 - k * 0.19), v + e, k * 1.05 + 0.02); const L = s < 0 ? [p(-0.36, 0), p(0.36, 0), p(0.36, 1), p(-0.36, 1)] : [p(0.36, 0), p(-0.36, 0), p(-0.36, 1), p(0.36, 1)]; const S = T.schild('cafetafel'); B.quad('hS', ...L, [1, 1, 1], [S[0], S[1], S[2], S[1], S[2], S[3], S[0], S[3]]); T.face('glatt', L[1], L[0], L[3], L[2], DUNKEL, NAH); T.face('glatt', ...L.map((q2) => [q2[0] - s * 0.004, q2[1], q2[2]]), DUNKEL, NAH); } hit(a - 0.22, a + 0.22, v - 0.36, v + 0.36, Y - 0.3, Y + 1.0); }
    for (const v of [-1.75, 1.75]) { const a = x0 - 0.55; box('holz', a, v, 0.56, 0.56, 0.02, 0.5, LACK); box('glatt', a, v, 0.62, 0.62, 0.46, 0.53, GRUEN); rund(a, v, [[0.03, 0.5], [0.03, 0.85]], 5, DUNKEL); for (const [r, h] of [[0.3, 1.05], [0.21, 1.52]]) rund(a, v, [[0, h - r], [r * 0.72, h - r * 0.7], [r, h], [r * 0.72, h + r * 0.7], [0, h + r]], 10, rgb('#4a7a40'), {}); hit(a - 0.3, a + 0.3, v - 0.3, v + 0.3, Y - 0.3, Y + 1.6); }
  }
}

/** Sonnenschirm mit acht Bahnen, Farben im Wechsel; auch für die Stehtische am Budenplatz */
export function schirm(T, B, tone, x, z, Y, r, h, c1, c2, stange) {
  T.drum('glatt', x, z, [[0.028, Y + 0.7], [0.024, Y + h + 0.04], [0.045, Y + h + 0.07], [0, Y + h + 0.13]], 6, stange, NAH); const yr = h - r * 0.3;
  for (let k = 0; k < 8; k++) { const p = (i, q, y) => [x + Math.cos((i / 8) * TAU) * q, Y + y, z + Math.sin((i / 8) * TAU) * q]; const f = k % 2 ? c2 : c1; B.layer = T.lage('glatt'); B.tri('hH', p(k + 1, r, yr), p(k, r, yr), [x, Y + h, z], f); B.tri('hH', p(k, r, yr - 0.01), p(k + 1, r, yr - 0.01), [x, Y + h - 0.01, z], tone(f, 0.72)); T.face('glatt', p(k + 1, r, yr - 0.15), p(k, r, yr - 0.15), p(k, r, yr), p(k + 1, r, yr), f); T.face('glatt', p(k, r - 0.005, yr - 0.15), p(k + 1, r - 0.005, yr - 0.15), p(k + 1, r - 0.005, yr), p(k, r - 0.005, yr), tone(f, 0.72)); T.pipe('glatt', [x, Y + h - 0.02, z], p(k, r, yr - 0.02), 0.008, 3, stange, NAH); }
}
