import { PIER } from './stegplan.js';
import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';
import { HOLZ } from './sights.js';
import { schirm } from './cafe.js';

// Budenplatz auf der Seebrücke: sechs Buden mit gestreiften Brettern, Zeltdach, Markise, leuchtendem Schild und
// Auslagen, dazu Stehtische und eine Fotowand. Jede Bude hat eigene Maße (u = nach rechts, w = nach vorn),
// die Südreihe ist die um 180° gedrehte Nordreihe.

const TAU = Math.PI * 2;
const NAH = { key: 'hDH' };
const B2 = 2.2; const T2 = 1.4; const HOCH = 2.5; // halbe Breite, halbe Tiefe, Wandhöhe
/** x, v, Sorte (Reihenfolge der Schilder in hafenteile.js) */
export const BUDEN = [[690.6, -11.2, 0], [698, -11.2, 5], [705.4, -11.2, 2], [690.6, 11.2, 1], [698, 11.2, 4], [705.4, 11.2, 3]];
const HAUPT = ['#c9688f', '#2f7f9a', '#b23a2c', '#4c8a4a', '#44589c', '#b87a30'].map(rgb);
const ESSEN = [['Zuckerwatte essen', 'zucker'], ['Eis essen', 'eis'], ['Popcorn essen', 'popcorn'], ['Limonade trinken', 'limo']];

export function buildBuden({ kit, T, hit, birne, rnd, farben }) {
  const { B, live, tone } = kit; const { WEISS, GOLD } = farben; const Y = PIER.y; const CREME = rgb('#f4ecd8'); const STAHL = rgb('#b9c2c6'); const WARM = tone(HOLZ, 1.35);
  const pick = (a) => a[Math.floor(rnd(0, a.length - 0.001))];
  for (const b of BUDEN) bude(...b);
  for (const s of [-1, 1]) for (const x of [694.3, 701.7]) stehtisch(x, s * 9.6);
  fotowand(710.4, -8.6);

  function bude(cx, cv, art) {
    const d = cv < 0 ? 1 : -1; const C = HAUPT[art]; const Z = PIER.z + cv; B.at(cx, PIER.z);
    const X = (u) => cx + d * u; const V = (w) => Z + d * w; const P = (u, w, y) => [X(u), Y + y, V(w)];
    // ---- Bausteine in Budenmaßen
    const box = (name, u, w, bu, bw, y0, y1, c, o = {}) => T.block(name, X(u), V(w), 1, 0, bu, bw, Y + y0, Y + y1, c, { bottom: true, ...o });
    const fl = (a, b, c, e, col, o) => T.face('glatt', P(...a), P(...b), P(...c), P(...e), col, o);
    const dr = (a, b, c, col, key = 'hH') => { B.layer = T.lage('glatt'); B.tri(key, P(...a), P(...b), P(...c), col); };
    const rund = (u, w, prof, seg, c, o = NAH) => T.drum('glatt', X(u), V(w), prof.map(([r, y]) => [r, Y + y]), seg, c, o);
    const kugel = (u, y, w, r, c, seg = 8, h = r) => rund(u, w, [[0, y - h], [r * 0.72, y - h * 0.7], [r, y], [r * 0.72, y + h * 0.7], [0, y + h]], seg, c);
    const rohr = (a, b, r, c, seg = 5, o = {}) => T.pipe('glatt', P(...a), P(...b), r, seg, c, { ...NAH, ...o });
    const schild = (name, u, w, y, b, h, vorn = true, key = 'hS') => T.decal(name, P(u, w, y), [vorn ? d : -d, 0, 0], [0, 1, 0], b, h, key === 'hL' ? [1.35, 1.35, 1.35] : [1, 1, 1], key);
    /** Bretterwand von a nach b (von außen links → rechts), Farben im Wechsel */
    const bretter = (a, b, y0, y1, n, o) => { for (let k = 0; k < n; k++) { const q = (t, y) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, y]; fl(q(k / n, y0), q((k + 1) / n, y0), q((k + 1) / n, y1), q(k / n, y1), k % 2 ? C : CREME, o); } };

    // ---- Bau
    box('holz', 0, 0, 2 * B2 + 0.12, 2 * T2 + 0.12, -0.02, 0.12, tone(C, 1.4));
    bretter([B2, T2], [B2, -T2], 0.12, HOCH, 7); bretter([B2, -T2], [-B2, -T2], 0.12, HOCH, 11); bretter([-B2, -T2], [-B2, T2], 0.12, HOCH, 7); bretter([-B2, T2], [B2, T2], 0.12, 1.0, 11); bretter([-B2, T2], [B2, T2], 2.16, HOCH, 11);
    for (const s of [-1, 1]) { box('glatt', s * (B2 - 0.13), T2 - 0.05, 0.28, 0.12, 0.12, HOCH, WEISS); box('glatt', s * (B2 - 0.03), -T2 + 0.03, 0.12, 0.12, 0.12, HOCH, WEISS); }
    T.innen(true, [1.12, 1.02, 0.86], 6);
    { const i = 0.07; const u = B2 - i; const w = T2 - i; const hell = art === 4 ? tone(C, 0.8) : CREME;
      fl([-u, -w, 0.13], [u, -w, 0.13], [u, -w, HOCH], [-u, -w, HOCH], hell); fl([-u, w, 0.13], [-u, -w, 0.13], [-u, -w, HOCH], [-u, w, HOCH], hell); fl([u, -w, 0.13], [u, w, 0.13], [u, w, HOCH], [u, -w, HOCH], hell);
      fl([u, w, 0.13], [-u, w, 0.13], [-u, w, 1.0], [u, w, 1.0], CREME, NAH); fl([u, w, 2.16], [-u, w, 2.16], [-u, w, HOCH], [u, w, HOCH], CREME, NAH);
      fl([-u, -w, HOCH - 0.02], [u, -w, HOCH - 0.02], [u, w, HOCH - 0.02], [-u, w, HOCH - 0.02], CREME); T.face('holz', P(-u, w, 0.14), P(u, w, 0.14), P(u, -w, 0.14), P(-u, -w, 0.14), [1, 0.9, 0.78], NAH);
      for (const s of [-1, 0, 1]) { rohr([s * 1.3, 0.1, HOCH - 0.02], [s * 1.3, 0.1, HOCH - 0.2], 0.012, GOLD, 4); rund(s * 1.3, 0.1, [[0, HOCH - 0.36], [0.09, HOCH - 0.3], [0.08, HOCH - 0.2]], 8, [2.9, 2.5, 1.7]); }
    }
    T.innen(false);
    // Theke, Gesims, Tür hinten
    box('glatt', 0, T2 + 0.16, 2 * B2 + 0.1, 0.66, 1.0, 1.06, WARM); for (const s of [-1, 0, 1]) T.balken('glatt', P(s * 1.9, T2 + 0.03, 0.72), P(s * 1.9, T2 + 0.4, 0.99), 0.05, 0.05, WEISS, NAH);
    box('glatt', 0, 0, 2 * B2 + 0.36, 2 * T2 + 0.36, HOCH, HOCH + 0.12, WEISS); box('glatt', 0, 0, 2 * B2 + 0.42, 2 * T2 + 0.42, HOCH + 0.12, HOCH + 0.16, GOLD);
    box('glatt', 1.1, -T2 - 0.02, 0.9, 0.06, 0.12, 2.1, tone(C, 0.78)); for (const y of [0.3, 1.2]) box('glatt', 1.1, -T2 - 0.06, 0.62, 0.02, y, y + 0.7, tone(C, 0.95), NAH); rund(0.78, -T2 - 0.1, [[0, 1.05], [0.035, 1.08], [0, 1.12]], 6, GOLD);
    box('holz', -1.2, -T2 - 0.36, 0.62, 0.46, 0, 0.4, WARM, NAH); box('holz', -1.1, -T2 - 0.36, 0.5, 0.4, 0.4, 0.74, tone(WARM, 0.85), NAH); hit(X(-1.52), X(-0.88), cv + d * (-T2 - 0.6), cv + d * -T2, Y - 0.3, Y + 0.74);
    schild(`liste${art}`, -1.35, T2 + 0.012, 0.55, 0.86, 0.64);
    dach(); markise(); tafel();
    hit(cx - B2, cx + B2, cv - T2, cv + T2, Y - 0.4, Y + HOCH + 0.16, { cam: true, roof: (x, z) => Y + HOCH + 0.16 + 1.15 * Math.max(0, Math.min(1, (T2 + 0.2 - Math.abs(z - Z)) / 1.5, (B2 + 0.2 - Math.abs(x - cx)) / 1.5)) });
    hit(cx - B2 - 0.05, cx + B2 + 0.05, cv + d * T2, cv + d * (T2 + 0.48), Y - 0.4, Y + 1.06);
    [zuckerwolke, eis, knusper, limo, dosen, treibgut][art]();
    if (ESSEN[art]) (live.interact ||= []).push({ x: cx, z: V(T2 + 1.1), y: Y, r: 2.0, label: ESSEN[art][0], id: ESSEN[art][1], zu: { x: cx, z: Z } });

    /** Zeltdach mit Knick: unten steil, oben flacher, Bahnen im Wechsel */
    function dach() {
      const y0 = HOCH + 0.16; const R = [[B2 + 0.26, T2 + 0.26, y0], [B2 - 0.36, T2 - 0.36, y0 + 0.62], [B2 - T2, 0.0, y0 + 1.18]];
      for (let r = 0; r < 2; r++) {
        const [ua, wa, ya] = R[r]; const [ub, wb, yb] = R[r + 1];
        for (const [a, b, e, f, n] of [[[-ua, wa], [ua, wa], [ub, wb], [-ub, wb], 11], [[ua, wa], [ua, -wa], [ub, -wb], [ub, wb], 7], [[ua, -wa], [-ua, -wa], [-ub, -wb], [ub, -wb], 11], [[-ua, -wa], [-ua, wa], [-ub, wb], [-ub, -wb], 7]]) {
          for (let k = 0; k < n; k++) { const q = (p, s, t, y) => [p[0] + (s[0] - p[0]) * t, p[1] + (s[1] - p[1]) * t, y]; fl(q(a, b, k / n, ya), q(a, b, (k + 1) / n, ya), q(f, e, (k + 1) / n, yb), q(f, e, k / n, yb), k % 2 ? C : CREME); }
        }
      }
      { const [u, w] = R[0]; fl([-u, -w, y0 - 0.002], [u, -w, y0 - 0.002], [u, w, y0 - 0.002], [-u, w, y0 - 0.002], tone(CREME, 0.75)); } // Unterseite des Überstands
      for (const s of [-1, 1]) { T.balken('glatt', P(-(B2 - T2) + (s > 0 ? 0 : 0), 0, y0 + 1.19), P(B2 - T2, 0, y0 + 1.19), 0.08, 0.06, GOLD, s > 0 ? {} : NAH); rund(s * (B2 - T2), 0, [[0.03, y0 + 1.18], [0.09, y0 + 1.28], [0.07, y0 + 1.37], [0.015, y0 + 1.42], [0.012, y0 + 1.7], [0, y0 + 1.72]], 8, GOLD, {}); }
      for (const s of [-1, 1]) dr([s * (B2 - T2), 0, y0 + 1.7], [s * (B2 - T2) + 0.36, 0.02, y0 + 1.6], [s * (B2 - T2), 0, y0 + 1.5], C, 'hDH'), dr([s * (B2 - T2), 0, y0 + 1.5], [s * (B2 - T2) + 0.36, 0.02, y0 + 1.6], [s * (B2 - T2), 0, y0 + 1.7], C, 'hDH');
    }
    function markise() {
      const n = 13; const w0 = T2 + 0.03; const w1 = T2 + 1.3; const ya = 2.46; const yb = 2.14; const U = B2 + 0.05;
      for (let k = 0; k < n; k++) {
        const a = -U + (2 * U * k) / n; const b = a + (2 * U) / n; const c = k % 2 ? CREME : C;
        fl([a, w1, yb], [b, w1, yb], [b, w0, ya], [a, w0, ya], c); fl([b, w1, yb - 0.012], [a, w1, yb - 0.012], [a, w0, ya - 0.012], [b, w0, ya - 0.012], tone(c, 0.72));
        const m = (a + b) / 2; const r = (b - a) / 2; const bogen = [0, 1, 2, 3, 4].map((i) => { const t = Math.PI * (i / 4); return [m - Math.cos(t) * r, w1, yb - 0.12 - Math.sin(t) * r * 0.62]; }); // Zacken rund
        fl([a, w1, yb - 0.12], [b, w1, yb - 0.12], [b, w1, yb], [a, w1, yb], c); fl([b, w1 - 0.005, yb - 0.12], [a, w1 - 0.005, yb - 0.12], [a, w1 - 0.005, yb], [b, w1 - 0.005, yb], tone(c, 0.72));
        for (let i = 0; i < 4; i++) { dr([m, w1, yb - 0.12], bogen[i], bogen[i + 1], c); dr([m, w1 - 0.005, yb - 0.12], [bogen[i + 1][0], w1 - 0.005, bogen[i + 1][2]], [bogen[i][0], w1 - 0.005, bogen[i][2]], tone(c, 0.72)); }
      }
      for (const s of [-1, 1]) { rohr([s * (U - 0.03), T2, 1.75], [s * (U - 0.03), w1 - 0.02, yb - 0.02], 0.016, FARBE.eisen, 5); dr([s * U, w0, ya], [s * U, w0, yb], [s * U, w1, yb], tone(C, 0.9)); dr([s * U, w1, yb], [s * U, w0, yb], [s * U, w0, ya], tone(C, 0.7)); }
      for (let k = 0; k < 8; k++) birne(...P(-U + 0.3 + (k * (2 * U - 0.6)) / 7, w1 - 0.1, yb - 0.1), 0.05);
    }
    /** Schild vor dem Dach: Tafel mit Bogen, Goldrahmen und Birnen */
    function tafel() {
      const w = T2 + 0.36; const y = HOCH + 0.2; const h = 0.74; const b = 1.78; const n = 12; const top = (t) => y + h + Math.sin(t * Math.PI) * 0.3; const q = (t) => -b + 2 * b * t;
      for (let k = 0; k < n; k++) { const [s, t] = [k / n, (k + 1) / n]; fl([q(s), w + 0.05, y], [q(t), w + 0.05, y], [q(t), w + 0.05, top(t)], [q(s), w + 0.05, top(s)], C); fl([q(t), w - 0.05, y], [q(s), w - 0.05, y], [q(s), w - 0.05, top(s)], [q(t), w - 0.05, top(t)], tone(C, 0.7)); T.balken('glatt', P(q(s), w, top(s)), P(q(t), w, top(t)), 0.16, 0.06, GOLD); if (k) birne(...P(q(s), w + 0.1, top(s) + 0.05), 0.055); }
      T.balken('glatt', P(-b, w, y), P(b, w, y), 0.16, 0.06, GOLD); for (const s of [-1, 1]) { T.balken('glatt', P(s * b, w, y), P(s * b, w, top(0)), 0.16, 0.06, GOLD); rund(s * b, w, [[0.05, top(0)], [0.1, top(0) + 0.09], [0.06, top(0) + 0.18], [0, top(0) + 0.2]], 8, GOLD); T.balken('glatt', P(s * 1.2, w - 0.02, y + 0.4), P(s * 1.2, 0.95, y + 0.4), 0.05, 0.05, WEISS, NAH); }
      schild(`bude${art}`, 0, w + 0.06, y + h / 2 + 0.05, 3.3, 0.69, true, 'hL');
    }
    /** Regalbretter an der Rückwand und Arbeitstisch */
    function regal(ys = [1.42, 1.82]) { T.innen(true, [1.12, 1.02, 0.86], 6); box('glatt', 0, -T2 + 0.42, 4.1, 0.62, 0.14, 0.92, tone(CREME, 0.92)); box('glatt', 0, -T2 + 0.42, 4.16, 0.68, 0.92, 0.97, WARM); for (const y of ys) box('glatt', 0, -T2 + 0.24, 4.1, 0.3, y - 0.03, y, WARM, NAH); }

    // ---- Auslagen
    function wolke(u, w, y, k, c) { rohr([u, w, y], [u, w, y + 0.34 * k], 0.012 * k, CREME, 4, {}); rund(u, w, [[0.03 * k, y + 0.24 * k], [0.13 * k, y + 0.33 * k], [0.18 * k, y + 0.5 * k], [0.15 * k, y + 0.64 * k], [0.08 * k, y + 0.73 * k], [0, y + 0.76 * k]], 9, c, k > 2 ? {} : NAH); }
    function zuckerwolke() {
      const F = ['#f3a8c6', '#a9d6ee', '#f7e6a2', '#f3a8c6', '#cdb4e6'].map(rgb); regal();
      box('glatt', -1.2, T2 + 0.02, 0.66, 0.5, 1.06, 1.24, HAUPT[0], NAH); rund(-1.2, T2 + 0.02, [[0.2, 1.24], [0.33, 1.27], [0.37, 1.42], [0.355, 1.42], [0.32, 1.3], [0, 1.28]], 16, STAHL); rund(-1.2, T2 + 0.02, [[0.05, 1.28], [0.05, 1.37], [0, 1.4]], 8, GOLD); T.ring('glatt', P(-1.2, T2 + 0.02, 1.35), [0, 1, 0], 0.24, 0.07, 14, 6, F[0]);
      box('glatt', 0.95, T2 + 0.02, 1.7, 0.42, 1.06, 1.13, WEISS, NAH); for (let i = 0; i < 10; i++) wolke(0.23 + (i % 5) * 0.36, T2 - 0.08 + (i > 4 ? 0.2 : 0), 1.1, 0.88 + rnd(0, 0.14), F[(i * 2 + (i > 4 ? 1 : 0)) % 5]);
      for (let i = 0; i < 9; i++) { const u = -1.6 + i * 0.4; const c = F[(i * 3) % 5]; rohr([u, T2 - 0.24, 2.3], [u, T2 - 0.24, 2.14], 0.006, WEISS, 3); rund(u, T2 - 0.24, [[0.06, 1.72], [0.13, 1.8], [0.14, 1.98], [0.05, 2.1], [0.03, 2.12], [0.07, 2.16]], 7, c); }
      for (const y of [1.42, 1.82]) for (let i = 0; i < 11; i++) { const u = -1.85 + i * 0.37; const c = rgb(pick(['#e8524a', '#f4d35e', '#6fbf73', '#e889b0', '#f08a3c', '#8a63b5'])); rund(u, -T2 + 0.24, [[0.1, y], [0.11, y + 0.04], [0.11, y + 0.19], [0.08, y + 0.22]], 8, c); rund(u, -T2 + 0.24, [[0.085, y + 0.22], [0.085, y + 0.26], [0, y + 0.27]], 8, GOLD); }
      T.innen(false); wolke(0, 0.1, HOCH + 1.28, 2.1, F[0]);
    }
    function tuete(u, w, y, k, c, n = 2) { // Eiswaffel mit Kugeln
      const o = k > 2 ? {} : NAH; const s = k > 2 ? 14 : 7; rund(u, w, [[0.004 * k, y], [0.055 * k, y + 0.17 * k], [0.06 * k, y + 0.17 * k], [0.062 * k, y + 0.195 * k]], s, rgb('#d9a05a'), o);
      for (let i = 0; i < n; i++) { const m = y + (0.215 + i * 0.062) * k; const r = (0.064 - i * 0.008) * k; rund(u, w, [[r * 0.7, m - r * 0.7], [r, m], [r * 0.72, m + r * 0.7], [0, m + r]], s, c[i % c.length], o); }
    }
    function eis() {
      const F = ['#f6e7b8', '#e88fae', '#7a4a2e', '#b9e0c4', '#f3f0e6', '#f0a25c', '#c94b5c', '#9ec6e8', '#d7b98a', '#e9d25a', '#8a5fa0', '#f2c4a0'].map(rgb); regal();
      box('glatt', 0.35, T2 - 0.06, 3.1, 0.62, 1.06, 1.2, STAHL, NAH); // Eistheke: zwölf Wannen hinter Glas
      for (let i = 0; i < 12; i++) { const u = -1.03 + (i % 6) * 0.55; const w = T2 - 0.2 + (i > 5 ? 0.28 : 0); box('glatt', u, w, 0.48, 0.25, 1.2, 1.235, tone(STAHL, 0.75), NAH); rund(u - 0.08, w, [[0.13, 1.23], [0.11, 1.29], [0.05, 1.33], [0, 1.335]], 8, F[i]); rund(u + 0.1, w, [[0.12, 1.23], [0.09, 1.3], [0, 1.33]], 7, tone(F[i], 1.05)); }
      { const g = rgb('#cfe3e6'); const a = [-1.2, T2 + 0.24, 1.2]; const b = [1.9, T2 + 0.24, 1.2]; const c = [1.9, T2 + 0.02, 1.58]; const e = [-1.2, T2 + 0.02, 1.58]; B.quad('hX', P(...a), P(...b), P(...c), P(...e), g); B.quad('hX', P(...b), P(...a), P(...e), P(...c), g); T.balken('glatt', P(...e), P(...c), 0.03, 0.02, GOLD, NAH); }
      for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) rund(-1.86 + i * 0.17, T2 + 0.12, [[0.05 - 0.0, 1.07 + k * 0.05], [0.066, 1.12 + k * 0.05]], 8, rgb(k % 2 ? '#d9a05a' : '#c98d48')); // gestapelte Waffelbecher
      for (let i = 0; i < 4; i++) tuete(-1.5 + i * 1.0, T2 - 0.22, 1.66, 1.1, [F[i * 2], F[i * 2 + 1]]); T.balken('glatt', P(-1.8, T2 - 0.22, 1.72), P(1.8, T2 - 0.22, 1.72), 0.16, 0.02, WEISS, NAH);
      for (const y of [1.42, 1.82]) for (let i = 0; i < 12; i++) { const u = -1.85 + i * 0.335; const c = F[(i * 5 + (y > 1.5 ? 2 : 0)) % 12]; if (y > 1.5) rund(u, -T2 + 0.24, [[0.04, y], [0.05, y + 0.16], [0.018, y + 0.23], [0.02, y + 0.28], [0, y + 0.285]], 7, c); else { rund(u, -T2 + 0.24, [[0.05, y], [0.012, y + 0.03], [0.012, y + 0.09], [0.075, y + 0.2]], 8, rgb('#dfe9ea')); rund(u, -T2 + 0.24, [[0.07, y + 0.19], [0.05, y + 0.26], [0, y + 0.29]], 7, c); } }
      T.innen(false); tuete(0, 0.1, HOCH + 1.2, 5.0, [F[1], F[0], F[3]], 3); rund(0, 0.1, [[0, HOCH + 3.13], [0.1, HOCH + 3.2], [0.1, HOCH + 3.28], [0, HOCH + 3.35]], 8, rgb('#c22a2a'), {});
    }
    function flocken(u, w, y, r, n, k, o = NAH) { const F = ['#fbf3da', '#f6e6b4', '#fff8e8'].map(rgb); for (let i = 0; i < n; i++) { const a = i * 2.4; const q = r * Math.sqrt((i + 0.4) / n); const h = (1 - q / r) * r * 0.55; const e = k * rnd(0.85, 1.15); rund(u + Math.cos(a) * q, w + Math.sin(a) * q, [[0, y + h - e], [e, y + h], [e * 0.6, y + h + e * 0.8], [0, y + h + e]], 5, F[i % 3], o); } }
    function eimer(u, w, y, r, h, o = NAH, seg = 14) { // Popcorneimer mit Streifen
      B.layer = T.lage('glatt'); for (let j = 0; j < seg; j++) { const a = (j / seg) * TAU; const b = ((j + 1) / seg) * TAU; const c = j % 2 ? rgb('#c2362b') : rgb('#fbf5e6'); const q = (t, e, yy) => P(u + Math.cos(t) * e, w + Math.sin(t) * e, yy); T.face('glatt', q(b, r * 0.78, y), q(a, r * 0.78, y), q(a, r, y + h), q(b, r, y + h), c, o); }
      flocken(u, w, y + h, r * 0.92, o === NAH ? 9 : 26, r * (o === NAH ? 0.3 : 0.24), o);
    }
    function knusper() {
      regal(); const R = rgb('#b3281f');
      box('glatt', -1.05, T2 - 0.02, 0.96, 0.6, 1.06, 1.3, R, NAH); flocken(-1.05, T2 - 0.02, 1.32, 0.27, 30, 0.045); rund(-1.05, T2 - 0.02, [[0.08, 1.72], [0.15, 1.74], [0.15, 1.86], [0.05, 1.9]], 10, STAHL); // Popcornwagen: Kessel, Flocken, Glas
      for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) rohr([-1.05 + s * 0.45, T2 - 0.02 + t * 0.27, 1.3], [-1.05 + s * 0.45, T2 - 0.02 + t * 0.27, 1.98], 0.016, GOLD); { const g = rgb('#e6eee8'); const a = -1.5; const b = -0.6; const w = T2 + 0.25; B.quad('hX', P(a, w, 1.3), P(b, w, 1.3), P(b, w, 1.98), P(a, w, 1.98), g); B.quad('hX', P(b, w, 1.3), P(b, w - 0.54, 1.3), P(b, w - 0.54, 1.98), P(b, w, 1.98), g); B.quad('hX', P(a, w - 0.54, 1.3), P(a, w, 1.3), P(a, w, 1.98), P(a, w - 0.54, 1.98), g); }
      box('glatt', -1.05, T2 - 0.02, 1.02, 0.66, 1.98, 2.06, R, NAH);
      for (let i = 0; i < 5; i++) eimer(-0.28 + i * 0.27, T2 + 0.2, 1.06, 0.1, 0.24);
      box('holz', 1.62, T2 + 0.06, 0.8, 0.44, 1.06, 1.2, WARM, NAH); for (let i = 0; i < 8; i++) { const u = 1.36 + (i % 4) * 0.17; const w = T2 - 0.04 + (i > 3 ? 0.19 : 0); rund(u, w, [[0.01, 1.14], [0.065, 1.36]], 7, rgb(i % 3 ? '#f2e6c8' : '#c2362b')); for (let k = 0; k < 4; k++) kugel(u + Math.cos(k * 1.6) * 0.032, 1.37, w + Math.sin(k * 1.6) * 0.032, 0.026, rgb('#7a3f22'), 5); } // Mandeltüten
      for (const y of [1.42, 1.82]) for (let i = 0; i < 10; i++) { const u = -1.8 + i * 0.4; const c = rgb(['#b3281f', '#e0a92e', '#f2ead4', '#2f6f68'][(i + (y > 1.5 ? 2 : 0)) % 4]); rund(u, -T2 + 0.24, [[0.12, y], [0.12, y + 0.24], [0.125, y + 0.24], [0.125, y + 0.28], [0, y + 0.29]], 10, c); rund(u, -T2 + 0.24, [[0.122, y + 0.08], [0.122, y + 0.17]], 10, GOLD); }
      T.innen(false); eimer(0, 0.1, HOCH + 1.2, 0.5, 0.95, {}, 16);
    }
    function limo() {
      regal(); const F = ['#f2d24a', '#e8758f', '#8cc97a'].map(rgb);
      F.forEach((c, i) => { const u = -1.6 + i * 0.5; const w = T2 + 0.02; rund(u, w, [[0.15, 1.06], [0.15, 1.16], [0.1, 1.18], [0.1, 1.24]], 10, GOLD); rund(u, w, [[0.1, 1.24], [0.17, 1.3], [0.17, 1.6], [0.12, 1.66]], 12, c); rund(u, w, [[0.13, 1.66], [0.18, 1.69], [0.03, 1.76], [0.05, 1.81], [0, 1.85]], 12, WEISS); rohr([u, w + 0.1, 1.2], [u, w + 0.24, 1.2], 0.018, GOLD); rohr([u, w + 0.24, 1.21], [u, w + 0.24, 1.14], 0.014, GOLD); }); // Zapfgläser
      box('glatt', 0.3, T2 + 0.06, 1.1, 0.44, 1.06, 1.08, STAHL, NAH); for (let i = 0; i < 8; i++) { const u = -0.1 + (i % 4) * 0.27; const w = T2 - 0.06 + (i > 3 ? 0.21 : 0); const c = F[(i * 2 + (i > 3 ? 1 : 0)) % 3]; rund(u, w, [[0.04, 1.08], [0.055, 1.24], [0.052, 1.24], [0, 1.225]], 8, c); rohr([u + 0.01, w, 1.12], [u + 0.05, w - 0.01, 1.37], 0.007, rgb(i % 2 ? '#d9453a' : '#f4f0e4'), 4); rund(u - 0.052, w, [[0, 1.2], [0.034, 1.235], [0, 1.27]], 6, F[0]); }
      box('holz', 1.6, T2 + 0.06, 0.86, 0.52, 1.06, 1.18, WARM, NAH); for (const [n, y, q] of [[4, 1.23, 0], [3, 1.34, 0.1], [2, 1.45, 0.2]]) for (let i = 0; i < n; i++) for (let k = 0; k < Math.max(1, n - 1); k++) kugel(1.6 - (n - 1) * 0.1 + i * 0.2, y, T2 + 0.06 - (n - 2) * 0.08 + k * 0.17 + q * 0, 0.085, rgb((i + k) % 5 === 3 ? '#8cc06a' : '#f0cf3a'), 7, 0.07); // Zitronenberg
      for (const y of [1.42, 1.82]) for (let i = 0; i < 13; i++) { const u = -1.86 + i * 0.31; const c = tone(F[(i * 2 + (y > 1.5 ? 1 : 0)) % 3], 0.92); rund(u, -T2 + 0.24, [[0.055, y], [0.055, y + 0.17], [0.02, y + 0.23], [0.02, y + 0.27]], 7, c); rund(u, -T2 + 0.24, [[0.026, y + 0.27], [0.026, y + 0.3], [0, y + 0.305]], 6, WEISS); }
      T.innen(false); const y = HOCH + 1.24; rund(0, 0.1, [[0.3, y], [0.44, y + 0.98]], 16, F[0], {}); rund(0, 0.1, [[0.445, y + 0.98], [0.47, y + 1.2], [0.44, y + 1.2], [0.42, y + 1.04], [0, y + 1.02]], 16, rgb('#eef4ee'), {}); // Riesenglas mit Halm und Zitronenscheibe
      for (let k = 0; k < 7; k++) { const q = (t) => [-0.1 + 0.42 * t, 0.1, y + 0.9 + 1.0 * t]; rohr(q(k / 7), q((k + 1) / 7), 0.05, rgb(k % 2 ? '#fbf5e6' : '#d0402f'), 7, { key: 'hH' }); } T.ring('glatt', P(-0.42, 0.1, y + 1.22), [0, 0, 1], 0.24, 0.05, 14, 6, rgb('#f0cf3a'), { key: 'hH' }); T.pipe('glatt', P(-0.42, 0.07, y + 1.22), P(-0.42, 0.13, y + 1.22), 0.21, 14, rgb('#f9eea8'), { ends: true });
    }
    function baer(u, w, y, k, c, o = NAH) { // sitzender Plüschbär
      const s = k > 2 ? 12 : 7; const q = (a, b, e, r, h, f = c) => rund(u + a * k, w + b * k, [[0, y + (e - h) * k], [r * 0.72 * k, y + (e - h * 0.7) * k], [r * k, y + e * k], [r * 0.72 * k, y + (e + h * 0.7) * k], [0, y + (e + h) * k]], s, f, o); const hell = tone(c, 1.35); const D = rgb('#2a201a');
      q(0, 0, 0.13, 0.11, 0.13); q(0, 0.05, 0.13, 0.075, 0.09, hell); q(0, 0.01, 0.33, 0.095, 0.09); q(0, 0.09, 0.31, 0.042, 0.035, hell); q(0, 0.128, 0.322, 0.014, 0.012, D); for (const e of [-1, 1]) { q(e * 0.075, 0, 0.415, 0.036, 0.036); q(e * 0.036, 0.09, 0.352, 0.011, 0.012, D); q(e * 0.12, 0.05, 0.2, 0.038, 0.075); q(e * 0.075, 0.12, 0.05, 0.05, 0.05); q(e * 0.075, 0.165, 0.055, 0.03, 0.03, hell); }
    }
    function dosen() {
      T.innen(true, [1.12, 1.02, 0.86], 6); for (let k = 0; k < 9; k++) { const u = -2.1 + k * (4.2 / 9); fl([u, -T2 + 0.09, 0.14], [u + 4.2 / 9, -T2 + 0.09, 0.14], [u + 4.2 / 9, -T2 + 0.09, HOCH - 0.03], [u, -T2 + 0.09, HOCH - 0.03], k % 2 ? CREME : tone(C, 0.9), NAH); } // Vorhang
      const F = ['#c8402f', '#e7a62d', '#2f7f9a', '#3f8f63'].map(rgb);
      for (const u of [-1.35, 0, 1.35]) { box('glatt', u, -T2 + 0.55, 1.0, 0.36, 0.14, 1.2, tone(C, 0.75), NAH); box('glatt', u, -T2 + 0.55, 1.06, 0.42, 1.2, 1.24, WARM, NAH); for (let r = 0; r < 4; r++) for (let i = 0; i < 4 - r; i++) { const x = u + (i - (3 - r) / 2) * 0.16; const y = 1.24 + r * 0.175; rund(x, -T2 + 0.55, [[0.07, y], [0.072, y + 0.17], [0, y + 0.172]], 9, F[(i + r * 2) % 4]); rund(x, -T2 + 0.55, [[0.0735, y + 0.05], [0.0735, y + 0.12]], 9, CREME); } }
      T.innen(false); box('holz', 0, T2 + 0.08, 0.95, 0.42, 1.06, 1.11, WARM, NAH); for (let i = 0; i < 11; i++) kugel(-0.34 + (i % 6) * 0.136 + (i > 5 ? 0.07 : 0), 1.165, T2 + 0.02 + (i > 5 ? 0.13 : 0), 0.058, rgb(i % 3 ? '#c8402f' : '#f2ead4'), 8);
      const G = ['#b9783c', '#8a5a34', '#d9a05a', '#e8b8c6', '#7f9fc0'].map(rgb); for (const s of [-1, 1]) { box('glatt', s * 1.75, T2 - 0.2, 0.44, 0.4, 1.06, 1.1, WARM, NAH); baer(s * 1.75, T2 - 0.2, 1.1, 1.25, G[s > 0 ? 0 : 3]); } for (let i = 0; i < 6; i++) { const u = -1.25 + i * 0.5; rohr([u, T2 - 0.2, 2.4], [u, T2 - 0.2, 2.2], 0.006, WEISS, 3); baer(u, T2 - 0.2, 1.8, 0.85, G[(i * 2 + 1) % 5]); }
      baer(0, 0.02, HOCH + 1.2, 3.1, G[0], {});
    }
    function treibgut() {
      regal(); const F = ['#e8524a', '#f4d35e', '#3f8fc0', '#5fae6a', '#f08a3c'].map(rgb);
      for (const y of [1.42, 1.82]) for (let i = 0; i < 10; i++) { const u = -1.8 + i * 0.4; if (y < 1.5) { rund(u, -T2 + 0.24, [[0.07, y], [0.1, y + 0.2], [0.105, y + 0.2], [0.105, y + 0.22]], 9, F[i % 5]); rohr([u + 0.02, -T2 + 0.24, y + 0.1], [u + 0.09, -T2 + 0.26, y + 0.34], 0.012, F[(i + 2) % 5], 4); } else for (let k = 0; k < 4; k++) rund(u, -T2 + 0.24, [[0.075 - k * 0.012, y + k * 0.07], [0.068 - k * 0.012, y + (k + 1) * 0.07]], 8, k % 2 ? rgb('#f3efe4') : F[i % 3]); } // Eimer mit Schaufel, kleine Leuchttürme
      T.innen(false); for (let i = 0; i < 6; i++) { const u = -1.75 + i * 0.7; T.ring('glatt', P(u, T2 - 0.16, 1.93), [0, 0.12, 1], 0.17, 0.055, 12, 7, (k) => (((k / 3) | 0) % 2 ? rgb('#f6f1e4') : F[i % 5])); } // Schwimmringe
      box('glatt', -1.35, T2 + 0.06, 1.3, 0.44, 1.06, 1.1, WEISS, NAH); for (let i = 0; i < 12; i++) { const c = rgb(pick(['#f3e2cc', '#e8c3a4', '#f6efe2', '#d9a58c'])); const u = -1.88 + (i % 6) * 0.21; const w = T2 - 0.04 + (i > 5 ? 0.19 : 0); if (i % 2) rund(u, w, [[0.07, 1.1], [0.05, 1.14], [0.03, 1.18], [0, 1.23]], 6, c); else kugel(u, 1.125, w, 0.07, c, 7, 0.028); } // Muscheln
      box('holz', 0.55, T2 + 0.06, 1.5, 0.3, 1.06, 1.16, WARM, NAH); for (let i = 0; i < 7; i++) { const u = -0.06 + i * 0.205; const w = T2 + 0.06; const y = 1.62 + (i % 2) * 0.1; rohr([u, w, 1.1], [u, w, y], 0.008, WEISS, 4); for (let k = 0; k < 4; k++) { const a = k * (TAU / 4) + i; const p = (r, t) => [u + Math.cos(t) * r, w + 0.03, y + Math.sin(t) * r]; const c = F[(i + k) % 5]; dr([u, w + 0.02, y], p(0.12, a), p(0.085, a + 0.9), c, 'hDH'); dr([u, w + 0.02, y], p(0.085, a + 0.9), p(0.12, a), tone(c, 0.7), 'hDH'); } } // Windräder
      for (let i = 0; i < 3; i++) { const u = 1.55 + (i % 2) * 0.32; const w = T2 - 0.02 + (i > 1 ? 0.18 : 0); rund(u, w, [[0.17, 1.07 + i * 0.03], [0.17, 1.085 + i * 0.03], [0.09, 1.1 + i * 0.03], [0.085, 1.18 + i * 0.03], [0, 1.2 + i * 0.03]], 12, rgb('#e6cf98')); rund(u, w, [[0.093, 1.1 + i * 0.03], [0.09, 1.135 + i * 0.03]], 12, F[i]); } // Strohhüte
      { const u = 2.75; const w = T2 + 0.35; rund(u, w, [[0.24, 0], [0.24, 0.03], [0.03, 0.06], [0.03, 1.72], [0.06, 1.76], [0, 1.82]], 10, STAHL); for (let k = 0; k < 4; k++) { const a = (k * TAU) / 4 + 0.5; const n = [Math.sin(a), Math.cos(a)]; for (const y of [0.62, 1.12, 1.58]) { const c = P(u + n[0] * 0.17, w + n[1] * 0.17, y); const r = [d * n[1], 0, -d * n[0]]; T.decal('postkarten', c, r, [0, 1, 0], 0.32, 0.42); T.decal('postkarten', c, r.map((q) => -q), [0, 1, 0], 0.32, 0.42, tone(WEISS, 0.8)); } } hit(X(u - 0.18), X(u + 0.18), cv + d * (w - 0.18), cv + d * (w + 0.18), Y - 0.3, Y + 1.7); } // Kartenständer
      const y = HOCH + 1.2; for (let k = 0; k < 5; k++) rund(0, 0.1, [[0.4 - k * 0.045, y + k * 0.26], [0.355 - k * 0.045, y + (k + 1) * 0.26]], 14, k % 2 ? rgb('#f3efe4') : rgb('#b3392c'), {}); rund(0, 0.1, [[0.26, y + 1.3], [0.26, y + 1.36], [0.13, y + 1.36]], 14, FARBE.eisen, {}); B.cyl(X(0), V(0.1), 0.12, 0.12, Y + y + 1.36, Y + y + 1.6, 10, rgb('#ffe2a0'), 'hG'); rund(0, 0.1, [[0.2, y + 1.6], [0.02, y + 1.8], [0, y + 1.88]], 14, rgb('#b3392c'), {}); live.gluehen.push([...P(0, 0.1, y + 1.48), 2.2, [1.1, 0.85, 0.5]]); // Leuchtturm auf dem Dach
    }
  }

  // ---------------------------------------------------------------- Stehtisch mit Schirm
  function stehtisch(x, v) {
    const z = PIER.z + v; B.at(x, PIER.z); const r = (p, seg, c, o = NAH) => T.drum('glatt', x, z, p.map(([a, y]) => [a, Y + y]), seg, c, o); const c = pick(HAUPT);
    r([[0.3, 0], [0.3, 0.03], [0.05, 0.08], [0.035, 0.12], [0.035, 1.05]], 10, WEISS); r([[0.05, 1.02], [0.42, 1.05], [0.42, 1.09], [0, 1.092]], 14, WARM); schirm(T, B, tone, x, z, Y, 1.15, 2.5, c, CREME, WEISS);
    for (const [a, q] of [[0.6, 0.24], [3.4, 0.22]]) { const u = x + Math.cos(a) * q; const w = z + Math.sin(a) * q; T.drum('glatt', u, w, [[0.04, Y + 1.09], [0.052, Y + 1.23], [0, Y + 1.225]], 8, rgb(pick(['#f2d24a', '#e8758f', '#f2ead4'])), NAH); }
    hit(x - 0.3, x + 0.3, v - 0.3, v + 0.3, Y - 0.3, Y + 1.09);
  }

  /** Fotowand am Ende des Budenplatzes, schaut nach Westen */
  function fotowand(x, v) {
    const z = PIER.z + v; B.at(x, PIER.z); T.block('glatt', x, z, 1, 0, 0.07, 2.7, Y + 0.25, Y + 2.3, tone(CREME, 0.85), { bottom: true }); T.decal('fotowand', [x - 0.045, Y + 1.28, z], [0, 0, 1], [0, 1, 0], 2.64, 2.0);
    for (const s of [-1, 1]) { T.balken('glatt', [x, Y, z + s * 1.3], [x, Y + 2.4, z + s * 1.3], 0.1, 0.1, farben.GRUEN); T.balken('glatt', [x + 0.05, Y + 1.7, z + s * 1.3], [x + 0.85, Y + 0.02, z + s * 1.3], 0.06, 0.06, farben.GRUEN, NAH); T.drum('glatt', x, z + s * 1.3, [[0.04, Y + 2.4], [0.09, Y + 2.48], [0, Y + 2.58]], 8, GOLD, NAH); }
    hit(x - 0.05, x + 0.05, v - 1.35, v + 1.35, Y - 0.3, Y + 2.3); for (const s of [-1, 1]) hit(x, x + 0.8, v + s * 1.3 - 0.05, v + s * 1.3 + 0.05, Y - 0.3, Y + 0.6);
  }
}
