import { PIER } from './stegplan.js';
import { RAD } from '../riesenrad.js';
import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';
import { HOLZ } from './sights.js';

// Riesenrad, fester Teil: vier Gitterstützen mit Fundamenten, Lagerböcke, Podest mit Treppe und Geländer,
// Eingang mit leuchtendem Schild, Kassenhäuschen, Bedienhäuschen, Antrieb und Absperrung unter den Gondeln.
// Das Rad selbst (alles, was sich dreht) steht in js/riesenrad.js.

const TAU = Math.PI * 2;
const DECK = 1.0; // Höhe des Podests über den Bohlen

export function buildRadbau({ kit, T, S, box, hit, birne, rnd, farben }) {
  const { B, live, tone } = kit; const { WEISS, GRUEN, GOLD, LACK } = farben; const Y = PIER.y; const Z = PIER.z; const X = PIER.wheel.x; const NAH = { key: 'hDH' };
  const hub = Y + 31; const P = Y + DECK; const ROT = rgb('#a83a30'); const CREME = rgb('#f2ead4');
  const W0 = X - 1.45; const O0 = X + 1.45;      // Kanten der beiden Podeste zur Gondelspur
  const west = [X - 6.5, W0]; const ost = [O0, X + 6.5]; const V = 4.4;
  const w = (x, y, v) => [x, y, Z + v];
  const fl = (a, b, c, d, col) => T.face('glatt', a, b, c, d, col); // Fläche und Dreieck mit glattem Lack
  const dr = (a, b, c, col) => { B.layer = T.lage('glatt'); B.tri('hH', a, b, c, col); };
  live.wheel = { x: X, y: hub, z: Z, podest: { x0: west[0], x1: W0, v: V, y: P } };
  B.at(X, Z);
  stuetzen(); podest(); eingang(); kasse(); bedienung(); antrieb(); spur();

  // ---------------------------------------------------------------- Gitterstützen
  function stuetzen() {
    /** Gittermast von a nach b mit quadratischem Querschnitt, unten breiter */
    const gitter = (a, b, wa, wb, n) => {
      const d = [0, 1, 2].map((k) => b[k] - a[k]); const l = Math.hypot(...d); const u = d.map((k) => k / l); // Achsen: e1 ≈ x, e2 quer dazu
      const e1 = [1 - u[0] * u[0], -u[0] * u[1], -u[0] * u[2]]; const l1 = Math.hypot(...e1); for (let k = 0; k < 3; k++) e1[k] /= l1;
      const e2 = [u[1] * e1[2] - u[2] * e1[1], u[2] * e1[0] - u[0] * e1[2], u[0] * e1[1] - u[1] * e1[0]];
      const p = (t, i) => { const h = ((wa + (wb - wa) * t) / 2); const [s, q] = [[-1, -1], [1, -1], [1, 1], [-1, 1]][i % 4]; return [0, 1, 2].map((k) => a[k] + d[k] * t + e1[k] * h * s + e2[k] * h * q); };
      const T0 = Array.from({ length: n + 1 }, (_, k) => 1 - (1 - k / n) ** 1.12); // Felder werden nach oben kürzer
      for (let i = 0; i < 4; i++) T.pipe('glatt', p(0, i), p(1, i), 0.095, 6, WEISS, { r1: 0.075 });
      for (let k = 0; k < n; k++) for (let i = 0; i < 4; i++) { T.pipe('glatt', p(T0[k], k % 2 ? i : i + 1), p(T0[k + 1], k % 2 ? i + 1 : i), 0.038, 4, tone(WEISS, 0.9)); T.pipe('glatt', p(T0[k + 1], i), p(T0[k + 1], i + 1), 0.034, 4, tone(WEISS, 0.9)); }
      return p;
    };
    for (const s of [-1, 1]) {
      for (const d of [-1, 1]) {
        const a = [X + s * 5.3, Y + 0.72, Z + d * 13]; const b = [X + s * 3.05, hub - 0.5, Z + d * 0.75];
        const p = gitter(a, b, 1.25, 0.62, 15);
        // Fundament: Betonsockel mit Stahlplatte und Bolzen, Holzrahmen
        box('beton', a[0], d * 13, 2.5, 2.5, Y - 0.02, Y + 0.42, [1.12, 1.04, 0.9]); box('beton', a[0], d * 13, 2.0, 2.0, Y + 0.42, Y + 0.62, [1.12, 1.04, 0.9]); box('glatt', a[0], d * 13, 1.62, 1.62, Y + 0.62, Y + 0.7, GRUEN);
        for (const i of [-0.7, 0.7]) for (const k of [-0.7, 0.7]) T.drum('stahl', a[0] + i, Z + d * 13 + k, [[0.055, Y + 0.7], [0.055, Y + 0.78], [0, Y + 0.79]], 6, FARBE.eisen, NAH);
        for (let i = 0; i < 4; i++) { const q = p(0, i); T.drum('glatt', q[0], q[2], [[0.17, Y + 0.69], [0.17, Y + 0.8], [0.12, Y + 0.95]], 8, GRUEN, NAH); }
        hit(a[0] - 1.25, a[0] + 1.25, d * 13 - 1.25, d * 13 + 1.25, Y - 0.4, Y + 0.62); hit(a[0] - 0.75, a[0] + 0.75, d * 12.65 - 0.85, d * 12.65 + 0.85, Y + 0.6, Y + 5);
        // Birnen außen an beiden vorderen Gurten
        for (const i of s < 0 ? [0, 3] : [1, 2]) for (let k = 1; k < 20; k++) { const q = p(k / 20.5, i); birne(q[0] + s * 0.14, q[1], q[2], 0.075); }
      }
      // Riegel zwischen den Beinen einer Seite
      for (const [t, h] of [[0.36, 0.9], [0.66, 0.7]]) {
        const y = Y + 0.72 + (hub - 1.22 - Y) * t; const v = 13 - 12.25 * t; const x = X + s * (5.3 - 2.25 * t); const n = Math.max(3, Math.round(v / 1.1)) * 2; const q = (k, o) => w(x, y + o * h, -v + (2 * v * k) / n);
        for (const o of [0, 1]) T.pipe('glatt', q(0, o), q(n, o), 0.06, 5, WEISS); for (let k = 0; k < n; k++) T.pipe('glatt', q(k, k % 2), q(k + 1, (k + 1) % 2), 0.032, 4, tone(WEISS, 0.9)); // Fachwerk
        for (let k = 1; k < n; k++) birne(x + s * 0.12, y + h, q(k, 0)[2], 0.07);
      }
      // Lagerbock an der Nabe, Wartungsbühne
      B.at(X, Z); const x = X + s * 3.05; box('glatt', x, 0, 0.9, 1.9, hub - 0.75, hub - 0.4, GRUEN); box('glatt', x, 0, 0.7, 1.1, hub - 0.4, hub + 0.35, GRUEN); T.pipe('glatt', w(X + s * 2.15, hub, 0), w(x + s * 0.55, hub, 0), 0.34, 12, FARBE.eisen, { ends: true }); T.pipe('glatt', w(x - s * 0.4, hub, 0), w(x + s * 0.42, hub, 0), 0.5, 14, GOLD, { ends: true });
      const bx = [Math.min(x + s * 0.5, x + s * 1.7), Math.max(x + s * 0.5, x + s * 1.7)]; T.flat('rost', [[bx[0], Z - 1.6], [bx[1], Z - 1.6], [bx[1], Z + 1.6], [bx[0], Z + 1.6]], hub - 1.3, FARBE.zink); T.face('rost', [bx[0], hub - 1.34, Z - 1.6], [bx[1], hub - 1.34, Z - 1.6], [bx[1], hub - 1.34, Z + 1.6], [bx[0], hub - 1.34, Z + 1.6], tone(FARBE.zink, 0.6));
      for (const v of [-1.6, 0, 1.6]) { T.pipe('glatt', w(x + s * 1.7, hub - 1.3, v), w(x + s * 1.7, hub - 0.25, v), 0.03, 4, WEISS); T.pipe('glatt', w(x + s * 1.65, hub - 1.32, v), w(x + s * 0.1, hub - 2.4, v * 0.4), 0.05, 5, WEISS); } for (const k of [0.55, 1.05]) T.pipe('glatt', w(x + s * 1.7, hub - 1.3 + k, -1.6), w(x + s * 1.7, hub - 1.3 + k, 1.6), 0.028, 4, WEISS);
      // Steigleiter am Bein hinauf zur Bühne
      for (const o of [-0.2, 0.2]) T.pipe('glatt', w(X + s * 5.95 + 0, Y + 3.2, 12.0 + o), w(x + s * 1.2, hub - 1.3, 1.0 + o), 0.022, 4, WEISS, NAH);
    }
  }

  // ---------------------------------------------------------------- Podest
  function podest() {
    const M = 1.65; // halbe Treppenbreite
    for (const [a, b] of [west, ost]) {
      const c = (a + b) / 2; const l = b - a; B.at(c, Z);
      for (let x = a; x < b - 0.01; x += 1) { const e = Math.min(b, x + 1); const k = rnd(0.92, 1.08); T.flat('holz', [[x, Z - V], [e, Z - V], [e, Z + V], [x, Z + V]], P, [1.25 * k, 1.1 * k, 0.9 * k], { turn: true }); }
      // Verkleidung: Bretter im Wechsel, Kantenleiste, Birnen
      for (const [p0, p1, nx, nz] of [[[a, -V], [a, V], -1, 0], [[b, V], [b, -V], 1, 0], [[b, -V], [a, -V], 0, -1], [[a, V], [b, V], 0, 1]]) {
        const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); const n = Math.round(L / 0.4); const q = (t, y) => [p0[0] + (p1[0] - p0[0]) * t, y, Z + p0[1] + (p1[1] - p0[1]) * t];
        for (let k = 0; k < n; k++) fl(q(k / n, Y - 0.02), q((k + 1) / n, Y - 0.02), q((k + 1) / n, P - 0.1), q(k / n, P - 0.1), k % 2 ? CREME : GRUEN);
        T.balken('holz', [p0[0] + nx * 0.03, P - 0.06, Z + p0[1] + nz * 0.03], [p1[0] + nx * 0.03, P - 0.06, Z + p1[1] + nz * 0.03], 0.1, 0.14, LACK);
        const offen = nx && Math.abs(p0[0] - X) < 2; if (!offen) for (let k = 0; k < n; k += 2) { const t = q((k + 1) / n, P - 0.2); if (nx < 0 && a < X && Math.abs(t[2] - Z) < M + 0.2) continue; birne(t[0] + nx * 0.08, t[1], t[2] + nz * 0.08, 0.06); }
      }
      hit(a, b, -V, V, Y - 0.3, P); void l;
    }
    // Sicherheitsstreifen an der Gondelspur
    for (const [x0, x1] of [[W0 - 0.5, W0 - 0.36], [O0 + 0.36, O0 + 0.5]]) fl([x0, P + 0.006, Z + V], [x1, P + 0.006, Z + V], [x1, P + 0.006, Z - V], [x0, P + 0.006, Z - V], rgb('#e8c23a'));
    // Treppe zur Stadt, in der Mitte geteilt: rechts hinauf, links hinunter
    const tx = west[0] - 1.6; S.flight(Z - M, Z + M, tx, west[0], Y, P, { quer: true, gel: 'wo', color: tone(HOLZ, 1.3), wange: WEISS, geld: WEISS });
    S.rail([[tx - 0.1, Y, Z], [west[0], P, Z]], { color: GOLD }); hit(tx - 0.2, west[0], -0.08, 0.08, Y, P + 1);
    // Geländer; an der Spur bleibt die Pforte frei
    const g = { color: WEISS }; const i = 0.08;
    S.rail([[west[0] + i, P, Z - M], [west[0] + i, P, Z - V + i], [W0 - i, P, Z - V + i], [W0 - i, P, Z - 0.78]], g); S.rail([[west[0] + i, P, Z + M], [west[0] + i, P, Z + V - i], [W0 - i, P, Z + V - i], [W0 - i, P, Z + 0.78]], g);
    S.rail([[O0 + i, P, Z - V + i], [ost[1] - i, P, Z - V + i], [ost[1] - i, P, Z + V - i], [O0 + i, P, Z + V - i], [O0 + i, P, Z - V + i]], g);
    hit(W0 - 0.26, W0, -0.8, 0.8, P, P + 1.1); // Pforte: durch geht es nur mit der Gondel
    box('glatt', W0 - 0.21, 0.83, 0.05, 3.4, P, P + 0.014, FARBE.zink); // Laufschiene der Schiebepforte
    for (const v of [-0.86, 0.86]) { box('glatt', W0 - i, v, 0.14, 0.14, P, P + 1.2, GRUEN); T.drum('glatt', W0 - i, Z + v, [[0.04, P + 1.2], [0.1, P + 1.29], [0.07, P + 1.38], [0, P + 1.41]], 8, GOLD, NAH); }
    live.pools.push([X - 4, Z, 9, P]);
  }

  // ---------------------------------------------------------------- Eingang mit Schild
  function eingang() {
    const x = west[0] - 1.75; const V1 = 2.15; B.at(x, Z);
    for (const s of [-1, 1]) {
      const z = Z + s * V1; box('beton', x, s * V1, 0.6, 0.6, Y - 0.02, Y + 0.3, [1.12, 1.04, 0.9]); T.drum('glatt', x, z, [[0.2, Y + 0.3], [0.2, Y + 0.55], [0.14, Y + 0.62], [0.12, Y + 2.7], [0.2, Y + 2.78], [0.2, Y + 2.93], [0.05, Y + 2.95]], 12, WEISS); T.drum('glatt', x, Z + s * 2.4, [[0.06, Y + 4.04], [0.17, Y + 4.18], [0.12, Y + 4.36], [0, Y + 4.42]], 10, GOLD);
      for (let k = 0; k < 20; k++) { const a = k * 0.55; const r = 0.142; T.pipe('glatt', [x + Math.cos(a) * r, Y + 0.72 + k * 0.1, z + Math.sin(a) * r], [x + Math.cos(a + 0.6) * r, Y + 0.83 + k * 0.1, z + Math.sin(a + 0.6) * r], 0.028, 4, ROT, NAH); } // gewundenes Band
      hit(x - 0.3, x + 0.3, s * V1 - 0.3, s * V1 + 0.3, Y - 0.3, Y + 2.95);
    }
    // geschwungene Tafel zwischen den Pfosten
    const n = 16; const oben = (t) => Y + 4.0 + Math.sin(t * Math.PI) * 0.85; const unten = Y + 2.98; const v = (t) => -2.4 + 4.8 * t;
    for (let k = 0; k < n; k++) {
      const a = k / n; const b = (k + 1) / n;
      for (const [d, l, r] of [[-1, b, a], [1, a, b]]) { fl(w(x + d * 0.09, unten, v(l) * -1), w(x + d * 0.09, unten, v(r) * -1), w(x + d * 0.09, oben(r), v(r) * -1), w(x + d * 0.09, oben(l), v(l) * -1), ROT); }
      T.balken('glatt', w(x, oben(a), v(a)), w(x, oben(b), v(b)), 0.3, 0.1, GOLD); birne(x - 0.16, (oben(a) + oben(b)) / 2 + 0.02, Z + (v(a) + v(b)) / 2, 0.075); birne(x + 0.16, (oben(a) + oben(b)) / 2 + 0.02, Z + (v(a) + v(b)) / 2, 0.075);
    }
    T.balken('glatt', w(x, unten, -2.4), w(x, unten, 2.4), 0.3, 0.1, GOLD); for (let k = 0; k < 13; k++) birne(x - 0.16, unten, Z - 2.28 + k * 0.38, 0.06);
    for (const s of [-1, 1]) T.balken('glatt', w(x, unten, s * 2.4), w(x, oben(0), s * 2.4), 0.3, 0.1, GOLD);
    T.decal('radtafel', w(x - 0.1, Y + 3.72, 0), [0, 0, 1], [0, 1, 0], 4.3, 1.0, [1, 1, 1], 'hL'); T.decal('radtafel', w(x + 0.1, Y + 3.72, 0), [0, 0, -1], [0, 1, 0], 4.3, 1.0, [1, 1, 1], 'hL');
    hit(x - 0.2, x + 0.2, -2.4, 2.4, unten, Y + 4.8);
    // Warteschlange: Pfosten mit Seilen neben der Treppe
    const Q = [[x - 0.6, 2.9], [x - 2.5, 2.9], [x - 4.4, 2.9], [x - 6.3, 2.9]]; const Q2 = Q.map(([a]) => [a, 4.7]);
    for (const R of [Q, Q2]) R.forEach(([a, b], k) => { T.drum('glatt', a, Z + b, [[0.17, Y], [0.17, Y + 0.05], [0.035, Y + 0.09], [0.035, Y + 0.95], [0.07, Y + 1.0], [0, Y + 1.07]], 8, GOLD); hit(a - 0.05, a + 0.05, b - 0.05, b + 0.05, Y, Y + 1); if (k) { const p = R[k - 1]; for (let j = 0; j < 6; j++) { const q = (t) => [p[0] + (a - p[0]) * t, Y + 0.92 - Math.sin(t * Math.PI) * 0.2, Z + b]; T.pipe('glatt', q(j / 6), q((j + 1) / 6), 0.028, 5, ROT, NAH); } } });
  }

  /** Häuschen mit acht Ecken und Zeltdach; fenster = Seiten mit Öffnung */
  function pavillon(x, v, r, y, { hoch = 2.35, fenster = [], farbe = GRUEN, licht = true } = {}) {
    const z = Z + v; B.at(x, Z); const p = (k, q, yy) => { const a = ((k + 0.5) / 8) * TAU; return [x + Math.cos(a) * q, yy, z + Math.sin(a) * q]; };
    for (let k = 0; k < 8; k++) {
      const wand = (y0, y1, c, q = r) => fl(p(k + 1, q, y0), p(k, q, y0), p(k, q, y1), p(k + 1, q, y1), c);
      wand(y - 0.02, y + 0.14, tone(farbe, 0.8), r + 0.05); T.face('glatt', p(k + 1, r + 0.05, y + 0.14), p(k, r + 0.05, y + 0.14), p(k, r, y + 0.14), p(k + 1, r, y + 0.14), farbe, NAH);
      const auf = fenster.includes(k);
      if (!auf) { wand(y + 0.14, y + 1.0, CREME); wand(y + 1.0, y + 1.06, GOLD, r + 0.02); wand(y + 1.06, y + hoch, CREME); for (let j = 1; j < 4; j++) { const f = (e, yy) => { const a = p(k, r + 0.012, yy); const b = p(k + 1, r + 0.012, yy); return [0, 1, 2].map((i) => a[i] + (b[i] - a[i]) * e); }; T.face('glatt', f(j / 4 + 0.02, y + 0.16), f(j / 4 - 0.02, y + 0.16), f(j / 4 - 0.02, y + 0.98), f(j / 4 + 0.02, y + 0.98), tone(CREME, 0.7), NAH); } }
      else {
        wand(y + 0.14, y + 1.0, CREME); wand(y + 2.05, y + hoch, CREME); // Öffnung mit erleuchtetem Innenraum
        const a = p(k, r, 0); const b = p(k + 1, r, 0); const f = (e, o, yy) => [a[0] + (b[0] - a[0]) * e + ((a[0] + b[0]) / 2 - x) * o, yy, a[2] + (b[2] - a[2]) * e + ((a[2] + b[2]) / 2 - z) * o];
        B.quad('hG', f(1, -0.45, y + 1.0), f(0, -0.45, y + 1.0), f(0, -0.45, y + 2.05), f(1, -0.45, y + 2.05), rgb('#e9c27c')); fl(f(1, 0, y + 1.0), f(0, 0, y + 1.0), f(0, -0.45, y + 1.0), f(1, -0.45, y + 1.0), HOLZ); fl(f(1, -0.45, y + 2.05), f(0, -0.45, y + 2.05), f(0, 0, y + 2.05), f(1, 0, y + 2.05), tone(CREME, 0.6));
        for (const [e, d] of [[0, 1], [1, -1]]) { const q = [f(e, 0, y + 1.0), f(e, -0.45, y + 1.0), f(e, -0.45, y + 2.05), f(e, 0, y + 2.05)]; if (d > 0) fl(...q, tone(CREME, 0.75)); else fl(q[1], q[0], q[3], q[2], tone(CREME, 0.75)); }
        T.balken('holz', f(-0.04, 0.12, y + 1.0), f(1.04, 0.12, y + 1.0), 0.34, 0.06, tone(HOLZ, 1.3)); T.balken('glatt', f(0, 0.01, y + 2.05), f(1, 0.01, y + 2.05), 0.06, 0.07, farbe, NAH);
      }
      T.balken('glatt', p(k, r, y), p(k, r, y + hoch), 0.1, 0.1, farbe);
      // Dach: gestreiftes Zelt mit Zackenkante, unten geschlossen
      const c = k % 2 ? CREME : ROT; const o = r + 0.42; const d0 = y + hoch; const m = 0.42 * r; const q = (e, rr, yy) => { const g = p(k, rr, yy); const h = p(k + 1, rr, yy); return [0, 1, 2].map((i) => g[i] + (h[i] - g[i]) * e); };
      fl(q(1, o, d0 - 0.04), q(0, o, d0 - 0.04), q(0, m, d0 + 0.72), q(1, m, d0 + 0.72), c); dr(q(1, m, d0 + 0.72), q(0, m, d0 + 0.72), [x, d0 + 1.35, z], c);
      fl(q(0, r - 0.02, d0), q(1, r - 0.02, d0), q(1, o, d0 - 0.05), q(0, o, d0 - 0.05), tone(CREME, 0.72));
      for (let j = 0; j < 3; j++) { const a = q((j + 1) / 3, o, d0 - 0.04); const b = q(j / 3, o, d0 - 0.04); const u = q((j + 0.5) / 3, o, d0 - 0.24); dr(a, u, b, c); dr(b, u, a, tone(c, 0.7)); }
      if (licht) birne(...p(k, o + 0.02, d0 + 0.02), 0.06);
    }
    T.drum('glatt', x, z, [[0.05, y + hoch + 1.3], [0.13, y + hoch + 1.42], [0.09, y + hoch + 1.56], [0.015, y + hoch + 1.64], [0.01, y + hoch + 2.0]], 8, GOLD);
    hit(x - r * 0.93, x + r * 0.93, v - r * 0.93, v + r * 0.93, y - 0.3, y + hoch + 0.3, { cam: true });
  }

  // ---------------------------------------------------------------- Kasse
  function kasse() {
    const x = west[0] - 6.1; const v = -6.4; pavillon(x, v, 1.35, Y, { fenster: [2, 3, 1] });
    // Schild über dem Fenster, Preistafel daneben
    T.decal('kasse', w(x - 1.264, Y + 2.2, v), [0, 0, 1], [0, 1, 0], 0.95, 0.24, [1, 1, 1], 'hL');
    const t = [x + 2.6, v + 0.6]; for (const s of [-1, 1]) T.balken('holz', w(t[0], Y, t[1] + s * 0.52), w(t[0] + 0.06, Y + 2.0, t[1] + s * 0.52), 0.08, 0.08, LACK); box('glatt', t[0] + 0.05, t[1], 0.06, 1.2, Y + 0.65, Y + 2.05, GRUEN); T.decal('radinfo', w(t[0] + 0.012, Y + 1.35, t[1]), [0, 0, 1], [0, 1, 0], 1.08, 1.28); hit(t[0] - 0.05, t[0] + 0.15, t[1] - 0.6, t[1] + 0.6, Y, Y + 2);
    live.pools.push([x - 1.5, Z + v + 1, 6, Y]);
  }

  // ---------------------------------------------------------------- Bedienhäuschen auf dem Podest
  function bedienung() {
    const x = west[0] + 1.25; const v = V - 1.25; pavillon(x, v, 0.95, P, { hoch: 2.2, fenster: [0, 7, 6], farbe: ROT });
    // Schaltpult davor
    const px = x + 1.5; box('glatt', px, v + 0.35, 0.42, 0.8, P, P + 0.92, GRUEN); T.face('glatt', w(px + 0.24, P + 0.92, v - 0.08), w(px - 0.24, P + 0.92, v - 0.08), w(px - 0.24, P + 1.02, v + 0.78), w(px + 0.24, P + 1.02, v + 0.78), WEISS); hit(px - 0.24, px + 0.24, v - 0.08, v + 0.78, P, P + 1.02);
    const K = ['#c8301f', '#2f8f4a', '#e7b62d'].map(rgb); for (let i = 0; i < 3; i++) T.drum('glatt', px - 0.12 + i * 0.12, Z + v + 0.2, [[0.035, P + 0.94], [0.035, P + 0.99], [0, P + 1.0]], 8, K[i], NAH);
    T.pipe('glatt', w(px, P + 0.97, v + 0.52), w(px + 0.1, P + 1.36, v + 0.52), 0.018, 5, FARBE.zink, NAH); T.drum('glatt', px + 0.1, Z + v + 0.52, [[0, P + 1.33], [0.045, P + 1.37], [0, P + 1.42]], 8, K[0], NAH);
  }

  // ---------------------------------------------------------------- Antrieb: Motorhaus und Träger der Antriebsräder
  function antrieb() {
    const x = X + 4.9; B.at(x, Z); box('glatt', x, 0, 2.2, 3.4, P, P + 1.7, GRUEN); box('glatt', x, 0, 2.5, 3.7, P + 1.7, P + 1.82, CREME); hit(x - 1.1, x + 1.1, -1.7, 1.7, P, P + 1.82);
    for (const s of [-1, 1]) { for (let k = 0; k < 7; k++) box('glatt', x, s * 1.72, 1.5, 0.05, P + 0.3 + k * 0.17, P + 0.36 + k * 0.17, tone(GRUEN, 0.62), NAH); for (let k = 0; k < 7; k++) box('glatt', x + 1.12, s * 0.75, 0.05, 1.1, P + 0.3 + k * 0.17, P + 0.36 + k * 0.17, tone(GRUEN, 0.62), NAH); }
    T.decal('radwarn', w(x - 1.12, P + 1.0, 0), [0, 0, 1], [0, 1, 0], 0.86, 0.6);
    for (const s of [-1, 1]) {
      const yy = hub - Math.cos(0.122) * RAD.R; const zz = s * Math.sin(0.122) * RAD.R; const rx = X + RAD.X + 0.55; // Achse des Antriebsrads (riesenrad.js)
      for (const [dx, dv] of [[1.0, -0.4], [1.0, 0.4]]) T.balken('glatt', w(rx + dx + 0.5, P, zz + dv), w(rx + dx - 0.1, yy + 0.35, zz + dv), 0.12, 0.12, WEISS); T.balken('glatt', w(rx + 1.42, P + 0.5, zz - 0.4), w(rx + 1.05, yy - 0.2, zz + 0.4), 0.05, 0.05, WEISS, NAH); hit(rx + 0.8, rx + 1.6, zz - 0.5, zz + 0.5, P, yy + 0.4);
      box('glatt', rx + 0.92, zz, 0.5, 0.95, yy + 0.3, yy + 0.5, GRUEN); T.balken('glatt', w(rx - 0.02, yy + 0.4, zz), w(rx + 0.9, yy + 0.4, zz), 0.16, 0.14, GRUEN); T.drum('glatt', rx, Z + zz, [[0.13, yy + 0.22], [0.13, yy + 0.62], [0.09, yy + 0.7], [0, yy + 0.71]], 10, FARBE.zink); // Motor über dem Rad
      T.pipe('glatt', w(rx + 1.05, yy + 0.3, zz * 0.9), w(x, P + 1.75, zz * 0.35), 0.03, 5, FARBE.schwarz, NAH);
    }
  }

  // ---------------------------------------------------------------- Spur der Gondeln: Absperrung und Blumen
  function spur() {
    const a = W0 - 0.05; const b = O0 + 0.05; const E = 10.2; B.at(X, Z);
    for (const s of [-1, 1]) {
      S.rail([[a, Y, Z + s * (V + 0.1)], [a, Y, Z + s * E], [b, Y, Z + s * E], [b, Y, Z + s * (V + 0.1)]], { color: WEISS });
      // Pflanzkästen, darüber gleiten die Gondeln hinweg
      const F = ['#d8483c', '#f4d35e', '#f3f1ea', '#d06aa0'].map(rgb);
      for (const v of [6.4, 8.9]) { box('glatt', X, s * v, 2.1, 0.95, Y, Y + 0.42, CREME); box('glatt', X, s * v, 2.2, 1.05, Y + 0.38, Y + 0.44, GRUEN); for (let i = 0; i < 24; i++) { const px = X - 0.95 + (i % 8) * 0.27 + rnd(-0.05, 0.05); const pz = Z + s * v - 0.32 + Math.floor(i / 8) * 0.32 + rnd(-0.05, 0.05); const hh = rnd(0.12, 0.24); T.drum('glatt', px, pz, [[0.15, Y + 0.42], [0.12, Y + 0.42 + hh], [0, Y + 0.46 + hh]], 5, rgb('#4f7a3f'), NAH); T.drum('glatt', px, pz, [[0.03, Y + 0.44 + hh], [0.085, Y + 0.5 + hh], [0, Y + 0.56 + hh]], 5, F[i % 4], NAH); } hit(X - 1.1, X + 1.1, s * v - 0.52, s * v + 0.52, Y, Y + 0.44); }
    }
    for (const s of [-1, 1]) T.decal('radwarn', w(X, Y + 0.72, s * (E + 0.07)), [s, 0, 0], [0, 1, 0], 0.86, 0.6);
  }
}
