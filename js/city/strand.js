import { mulberry32 } from '../textures.js';
import { rgb } from './builder.js';
import { hafenKit, FARBE } from './hafenteile.js';
import { aufDreiecken } from './hafenplan.js';
import { zaunKit } from './suedufer.js';
import { birneKit } from './seebruecke.js';
import { coastX, promPunkt, aufHolzweg, HOLZWEG, STRANDSTEGE } from './plan.js';
import { wegHoehe, stege, stegHoch, STEG_B } from './strandplan.js';

// Strand in drei Abschnitten (z von Nord nach Süd):
//   −400 … −240  Dünen: Gras, Zäune, Treibholz, wenige Handtücher
//   −235 … −118  Beachclub „Salzwind“: Bar, Lounge mit Lichterkette, Tagesbetten, helle Schirme
//   −116 …  118  belebter Teil an der Seebrücke: bunte Schirme, Volleyball, Strandbar „Kokolores“
//    122 …  192  kleine Dünen vor der Flussmündung
// s = Meter vor der Gehwegkante, d = Meter bis zur Wasserlinie (coastX, negativ = Land).

const TAU = Math.PI * 2;
const NAH = { key: 'hDH' };
const BRETT = [1.02, 0.92, 0.78];
const WEISS = [2.3, 2.5, 2.9];          // weiß gestrichenes Holz auf dem Holzbild
const STROH = [1.75, 1.42, 0.86];
const BUNT = ['#c9402f', '#2b7bb0', '#e6b23a', '#2f8f83', '#d9774a', '#6d5a9c', '#e9e2d2'].map(rgb);

export function buildStrand(kit) {
  const { B, H, colliders, tone, live, out, place, solid, ngon } = kit;
  const R = mulberry32(9107); const rnd = (a, b) => a + (b - a) * R(); const pick = (a) => a[(R() * a.length) | 0];
  const eigen = { ...kit, rnd, pick }; const T = hafenKit(eigen); const y = aufDreiecken(H); const birne = birneKit(B, live);
  live.gluehen ||= []; live.halme ||= [];
  // Kacheln von 95 m Länge; ab 20 = feine Teile nur bis 115 m (world.js)
  B.sector = (x, z) => [5, 20 + Math.max(0, Math.min(6, Math.floor((z + 420) / 95)))];
  const hit = (x, z, hx, hz, y0, y1, e = {}) => colliders.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz, minY: y0, maxY: y1, cam: false, ...e });
  const X = (z, d) => coastX(z) + d;
  const aufSteg = (z, r = 1.8) => STRANDSTEGE.some((q) => Math.abs(z - q) < r);
  const prop = (art, x, z, rot, h = y(x, z)) => live.props.push([art, x, z, rot, h]);
  /** Punkt s Meter vor dem Gehweg, der wirklich bei z liegt (in der Kurve verschiebt promPunkt sonst seitlich) */
  const quer = (z, s) => { let q = z; for (let i = 0; i < 6; i++) q += z - promPunkt(q, s)[1]; return promPunkt(q, s); };
  const belegt = []; // Kreise, in denen schon etwas steht
  const frei = (x, z, r) => !belegt.some(([a, b, q]) => Math.hypot(a - x, b - z) < q + r);
  const nimm = (x, z, r) => belegt.push([x, z, r]);

  holzweg(); querstege(); duenen(); club(); belebt(); natur(); palmen();
  place('strand', 'Stadtstrand', 664, -150, '🏖️');
  B.sector = null;

  // ---------------------------------------------------------------- Holzweg an der Promenade
  function holzweg() {
    const W = HOLZWEG.w; const V3 = (z, s, h) => { const p = promPunkt(z, s); return [p[0], h, p[1]]; };
    const L = 3.2;
    for (const [z0, z1] of [[HOLZWEG.z0, HOLZWEG.luecke[0]], [HOLZWEG.luecke[1], HOLZWEG.z1]]) {
      const n = Math.round((z1 - z0) / L); const l = (z1 - z0) / n;
      for (let i = 0; i < n; i++) {
        const a = z0 + i * l; const b = a + l; const ha = wegHoehe(H, a); const hb = wegHoehe(H, b); const m = promPunkt((a + b) / 2, W / 2); B.at(m[0], m[1]);
        const k = rnd(0.9, 1.08); const c = [BRETT[0] * k, BRETT[1] * k, BRETT[2] * k * rnd(0.97, 1.02)];
        B.layer = T.lage('holz'); const u = Math.floor(rnd(0, 8)) / 5; const v = Math.floor(rnd(0, 8)) / 8;
        B.quad('hH', V3(a, 0, ha), V3(b, 0, hb), V3(b, W, hb), V3(a, W, ha), c, [u, v, u, v + l / 2, u + W / 2, v + l / 2, u + W / 2, v]);
        // Randbalken zum Sand und Stirn
        T.balken('holz', V3(a, W - 0.06, ha + 0.03), V3(b, W - 0.06, hb + 0.03), 0.14, 0.09, tone(BRETT, 0.8));
        T.face('holz', V3(b, W, hb - 0.75), V3(a, W, ha - 0.75), V3(a, W, ha), V3(b, W, hb), tone(BRETT, 0.62));
        // Pfosten mit Tau, an den Stegen offen
        const p = V3(a, W + 0.1, ha);
        if (!aufSteg(a, 2.4) && i % 1 === 0) {
          T.drum('holz', p[0], p[2], [[0.075, ha - 0.6], [0.075, ha + 0.78], [0.05, ha + 0.84], [0, ha + 0.85]], 7, tone(BRETT, rnd(0.85, 1.05)));
          if (i + 1 < n && !aufSteg(b, 2.4)) { const q = V3(b, W + 0.1, hb); for (let t = 0; t < 4; t++) { const g = (f) => [p[0] + (q[0] - p[0]) * f, ha + 0.68 + (hb - ha) * f - 0.2 * 4 * f * (1 - f), p[2] + (q[2] - p[2]) * f]; T.pipe('stoff', g(t / 4), g((t + 1) / 4), 0.018, 4, rgb('#cdb98f'), NAH); } }
        }
      }
      for (const [z, s] of [[z0, -1], [z1, 1]]) { const h = wegHoehe(H, z); const P = [V3(z, 0, h - 0.7), V3(z, W, h - 0.7), V3(z, W, h), V3(z, 0, h)]; if (s < 0) T.face('holz', P[1], P[0], P[3], P[2], tone(BRETT, 0.62)); else T.face('holz', ...P, tone(BRETT, 0.62)); }
    }
    // Bänke mit Blick aufs Meer, Papierkörbe, Fahrradständer, Duschen
    for (const z of [-214, -164, -136, -102, -78, -34, -2, 34, 62, 96]) { const p = promPunkt(z, 0.75); prop('bench', p[0], p[1], Math.PI / 2, wegHoehe(H, z)); }
    for (const z of [-190, -110, -30, 44, 90]) { const p = promPunkt(z, 0.5); prop('trash', p[0], p[1], Math.PI / 2, wegHoehe(H, z)); }
    for (const z of [-20.5, 75.5]) { const p = promPunkt(z, 0.95); prop('raeder', p[0], p[1], Math.PI / 2, wegHoehe(H, z)); }
    for (const z of [-124, -18.4, 86.4]) dusche(z);
  }
  function dusche(z) {
    const p = promPunkt(z, HOLZWEG.w + 1.5); const [x, q] = p; const h = y(x, q); B.at(x, q); nimm(x, q, 1.6);
    T.block('holz', x, q, 1, 0, 1.7, 1.7, h - 0.3, h + 0.07, BRETT, { bottom: false });
    T.drum('glatt', x + 0.5, q, [[0.06, h], [0.055, h + 2.35], [0, h + 2.38]], 8, rgb('#3f8f96')); hit(x + 0.5, q, 0.08, 0.08, h - 1, h + 2.3);
    for (const s of [-1, 1]) { T.pipe('stahl', [x + 0.5, h + 2.25, q], [x + 0.5, h + 2.32, q + s * 0.42], 0.018, 5, FARBE.zink, NAH); T.drum('stahl', x + 0.5, q + s * 0.44, [[0.075, h + 2.24], [0.03, h + 2.32], [0, h + 2.33]], 8, FARBE.zink, NAH); T.block('stahl', x + 0.42, q + s * 0.05, 1, 0, 0.05, 0.05, h + 1.05, h + 1.1, FARBE.zink, NAH); }
  }

  // ---------------------------------------------------------------- Stege über den Sand
  function querstege() {
    for (const [z, x0, x1] of stege) {
      for (let x = x0; x < x1 - 0.2;) {
        const e = Math.min(x1, x + 1.92); B.at(x, z); const k = rnd(0.84, 1.1); const c = tone(BRETT, k); const dz = rnd(-0.035, 0.035);
        const h = (a, b) => stegHoch(H, a, b, x0, z); const b = STEG_B / 2; const P = [[x + 0.03, z - b + dz], [e - 0.03, z - b + dz], [e - 0.03, z + b + dz], [x + 0.03, z + b + dz]].map(([a, q]) => [a, h(a, q) + 0.008, q]);
        B.layer = T.lage('holz'); const v = Math.floor(rnd(0, 8)) / 8; const u = rnd(0, 1); const l = (e - x) / 2;
        B.quad('hH', P[3], P[2], P[1], P[0], c, [u, v, u, v + l, u + 0.8, v + l, u + 0.8, v]);
        for (const [i, j] of [[1, 0], [3, 2], [0, 3], [2, 1]]) { const t = (q) => [q[0], q[1] - 0.12, q[2]]; T.face('holz', t(P[i]), t(P[j]), P[j], P[i], tone(c, 0.6), NAH); }
        x = e;
      }
    }
  }

  // ---------------------------------------------------------------- Dünen
  function duenen() {
    const zaun = zaunKit(eigen, T, y);
    const linie = (z0, z1, s, w) => { const P = []; for (let z = z0; z <= z1 + 0.01; z += (z1 - z0) / Math.max(1, Math.round((z1 - z0) / 5))) P.push(quer(z, s + w * Math.sin(z * 0.21))); return P; };
    for (const [a, b] of [[-318, -302], [-289, -272], [-264.5, -248]]) zaun(linie(a, b, 21, 1.6));
    for (const [a, b] of [[127, 146.5], [153.5, 168]]) zaun(linie(a, b, 17, 0.9));
    for (const q of [-322, -268, 150]) for (const s of [-1.5, 1.5]) zaun([2.2, 6, 10].map((e) => { return quer(q + s, e); }));
    // Gras: dicht auf den Kuppen, lockerer zum Meer hin
    const halm = (x, z, k) => { if (aufSteg(z, 1.5)) return; live.halme.push([x, y(x, z) - 0.03, z, k, rnd(0, 6.3), rnd(0.82, 1.15)]); };
    const feld = (z0, z1, n, s0, s1) => { for (let i = 0; i < n; i++) { const z = rnd(z0, z1); const [x, zz] = promPunkt(z, s0 + (s1 - s0) * rnd(0, 1) ** 1.35); if (Math.sin(x * 0.21 + zz * 0.17) + Math.sin(zz * 0.11 - x * 0.13) < rnd(-1.5, 0.7)) continue; const g = rnd(0.85, 1.4); halm(x, zz, g); if (rnd(0, 1) < 0.6) halm(x + rnd(-0.7, 0.7), zz + rnd(-0.7, 0.7), g * 0.75); } };
    feld(-392, -238, 460, 0.5, 26); feld(120, 190, 210, 0.5, 19);
    // einzelne Büschel am Holzweg
    for (let i = 0; i < 70; i++) { const z = rnd(-232, 116); if (!aufHolzweg(z)) continue; const p = promPunkt(z, HOLZWEG.w + rnd(0.35, 1.4)); if (frei(p[0], p[1], 0.6)) halm(p[0], p[1], rnd(0.6, 1)); }
    turm(-236, 1);
    for (const [z, d, a] of [[-262, -27, 0.2], [-294, -24, -0.3], [-309, -26, 0.5]]) lager(X(z, d), z, a);
  }

  /** Holzstufen vom Deck (Kante x, Oberkante top) hinunter in den Sand, zum Meer hin */
  function stufen(x, z, b, top) {
    const n = Math.ceil((top - y(x + 0.9, z)) / 0.24); for (let k = 1; k < n; k++) { const h = top - (k * (top - y(x + 0.36 * n, z))) / n; const m = x + 0.36 * k - 0.18; const g = y(m, z) - 0.4; T.block('holz', m, z, 1, 0, 0.38, b, g, h, tone(BRETT, 0.95), { topColor: tone(BRETT, 1.2) }); hit(m, z, 0.19, b / 2, g - 1, h); }
  }

  // ---------------------------------------------------------------- Beachclub
  function club() {
    bar(-205, 0);
    // Lounge: Podest mit Sofas, Lichterkette auf sechs Masten
    const cx = X(-187.5, -44); const cz = -187.5; const w = 11; const l = 9.5; nimm(cx, cz, 8.5);
    const E = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => y(cx + (a * w) / 2, cz + (b * l) / 2)); const h = Math.max(...E, y(cx, cz)) + 0.12; B.at(cx, cz);
    T.block('holz', cx, cz, 1, 0, w, l, Math.min(...E) - 0.5, h, tone(BRETT, 1.12), { topColor: tone(BRETT, 1.22) }); hit(cx, cz, w / 2, l / 2, h - 2, h); stufen(cx + w / 2, cz, 2.6, h); T.block('holz', cx - w / 2 - 0.3, cz, 1, 0, 0.6, 2.6, h - 0.8, h - 0.14, BRETT); hit(cx - w / 2 - 0.3, cz, 0.3, 1.3, h - 2, h - 0.14);
    const sofa = (x, z, ux, uz, br) => { // Rückenlehne auf der Seite −n
      const n = [-uz, ux]; const t = (u, v) => [x + ux * u + n[0] * v, z + uz * u + n[1] * v]; const bl = (u, v, b, d, y0, y1, c, m = 'glatt') => { const p = t(u, v); T.block(m, p[0], p[1], ux, uz, b, d, h + y0, h + y1, c); };
      bl(0, 0, br, 0.85, 0.05, 0.28, tone(BRETT, 0.85), 'holz'); bl(0, 0.06, br - 0.08, 0.72, 0.28, 0.44, rgb('#f2ede2')); bl(0, -0.36, br, 0.13, 0.28, 0.82, rgb('#e9e2d3')); for (const s of [-1, 1]) bl(s * (br / 2 - 0.07), 0, 0.14, 0.85, 0.28, 0.6, rgb('#e9e2d3'));
      for (let i = 0; i < br / 0.7 - 1; i++) { const p = t(-br / 2 + 0.55 + i * 0.68, -0.18); const c = pick([BUNT[3], rgb('#d8b06a'), rgb('#cfc4ae'), BUNT[4]]); T.balken('glatt', [p[0], h + 0.48, p[1]], [p[0] - n[0] * 0.13, h + 0.82, p[1] - n[1] * 0.13], 0.4, 0.13, c, NAH); }
      const e = Math.abs(ux) > 0.5; hit(x, z, e ? br / 2 : 0.43, e ? 0.43 : br / 2, h - 0.5, h + 0.46);
    };
    const tisch = (x, z) => { T.block('holz', x, z, 1, 0, 0.9, 0.9, h + 0.3, h + 0.36, tone(BRETT, 0.9), { bottom: true }); for (const a of [-1, 1]) T.block('holz', x + a * 0.36, z, 1, 0, 0.07, 0.8, h, h + 0.3, tone(BRETT, 0.75)); T.drum('glatt', x, z, [[0.11, h + 0.36], [0.11, h + 0.55], [0.07, h + 0.56]], 8, rgb('#cfd8d6'), NAH); birne(x, h + 0.48, z, 0.055); T.drum('glatt', x + 0.25, z + 0.2, [[0.03, h + 0.36], [0.04, h + 0.5]], 6, rgb('#f0a23c'), NAH); hit(x, z, 0.45, 0.45, h - 0.5, h + 0.36); };
    for (const s of [-1, 1]) { const z = cz + s * 2.7; sofa(cx - 3.6, z, 0, -1, 2.3); sofa(cx - 1.6, z + s * 1.45, s > 0 ? -1 : 1, 0, 2.0); tisch(cx - 1.7, z - 0.1 * s); sofa(cx + 2.2, z + s * 1.45, s > 0 ? -1 : 1, 0, 2.3); tisch(cx + 2.2, z - 0.15 * s); }
    const M = [[-1, -1], [0, -1], [1, -1], [1, 1], [0, 1], [-1, 1]].map(([a, b]) => [cx + a * (w / 2 - 0.15), cz + b * (l / 2 - 0.15)]);
    for (const [x, z] of M) { T.drum('holz', x, z, [[0.07, h - 0.1], [0.055, h + 3.1], [0, h + 3.13]], 7, WEISS); hit(x, z, 0.07, 0.07, h - 1, h + 3); }
    const kette = (a, b, n) => { const g = (t) => [a[0] + (b[0] - a[0]) * t, h + 3.02 - 0.5 * 4 * t * (1 - t), a[1] + (b[1] - a[1]) * t]; for (let i = 0; i < n; i++) { T.pipe('glatt', g(i / n), g((i + 1) / n), 0.008, 3, FARBE.schwarz, NAH); if (i) { const p = g(i / n); birne(p[0], p[1] - 0.06, p[2], 0.05); } } };
    kette(M[0], M[4], 9); kette(M[1], M[3], 9); kette(M[1], M[5], 9); kette(M[2], M[4], 9); kette(M[0], M[2], 9); kette(M[5], M[3], 9);
    (live.pools ||= []).push([cx, cz, 9.5, h]);
    // vorn Tagesbetten, dahinter zwei Reihen Liegen
    for (let z = -171; z < -125; z += 7.4) { if (aufSteg(z, 2.6)) continue; const x = X(z, -25.5) + rnd(-0.3, 0.3); prop('tagesbett', x, z, Math.PI / 2 + rnd(-0.05, 0.05)); nimm(x, z, 2); }
    for (const [d, o] of [[-32.5, 0], [-39.5, 2.6]]) for (let z = -172 + o; z < -124; z += 5.6) { if (aufSteg(z, 3)) continue; const x = X(z, d); prop('clubliege', x, z, Math.PI / 2 + rnd(-0.03, 0.03)); nimm(x, z, 2); }
    // Fackeln am Rand
    for (const [z, d] of [[-175.4, -28], [-175.4, -42], [-122.6, -28], [-122.6, -42]]) { const x = X(z, d); const g = y(x, z); B.at(x, z); T.drum('holz', x, z, [[0.035, g - 0.3], [0.03, g + 1.45]], 6, tone(BRETT, 0.8)); T.drum('glatt', x, z, [[0.04, g + 1.42], [0.09, g + 1.6], [0.07, g + 1.62]], 8, FARBE.schwarz, NAH); birne(x, g + 1.7, z, 0.08); hit(x, z, 0.05, 0.05, g - 1, g + 1.6); }
  }

  // ---------------------------------------------------------------- belebter Teil
  function belebt() {
    bar(104, 1);
    turm(-73, 2); turm(12, 3); turm(140, 4);
    feldVolley(-88, -32); feldVolley(36, -32);
    const gruppe = (z0, n, art, dd = [-43, -36.6, -30.2]) => { for (let i = 0; i < n; i++) for (const d of dd) { const z = z0 + i * 5.3; if (aufSteg(z, 2.6) || rnd(0, 1) < 0.1) continue; const x = X(z, d) + rnd(-0.3, 0.3); prop(`liege${art}`, x, z + rnd(-0.2, 0.2), Math.PI / 2 + rnd(-0.07, 0.07)); nimm(x, z, 2); } };
    gruppe(-113.5, 3, 2); gruppe(-36, 4, 1); gruppe(50, 5, 0); gruppe(113.5, 2, 3, [-32, -25.6]);
    for (const z of [-8, 91]) brettstaender(z);
    // Familien mit Handtüchern, dazwischen Sandburgen
    for (const [z, d, a] of [[-94, -20, 0.2], [-103, -23, -0.4], [-40, -24, 0.1], [-24, -23, 0.4], [-7, -31, -0.2], [-1, -24, 0.5], [3, -36, 0], [22, -25, -0.3], [27, -21, 0.2], [48, -23, 0.35], [57, -21.5, -0.1], [70, -23, 0.3], [75, -34, -0.25], [86, -26, 0.1], [97, -24, -0.45], [106, -29, 0.2], [109, -22, 0], [124, -21, 0.4]]) lager(X(z, d), z, a);
    for (const [z, d] of [[-99, -17.5], [-28, -17], [2.5, -18], [60, -16.5], [92, -17.5]]) burg(X(z, d), z);
    for (const [z, d, c] of [[-83, -22, 0], [41, -20.5, 2], [66, -26.5, 1]]) { const x = X(z, d); const g = y(x, z); B.at(x, z); const r = 0.17; for (let k = 0; k < 6; k++) kugelstueck(x, g + r * 0.93, z, r, k, 6, k % 2 ? rgb('#f3efe6') : BUNT[(c + k) % 4]); }
  }
  function kugelstueck(x, h, z, r, k, n, c) { B.layer = T.lage('glatt'); const p = (i, j) => { const a = (i / n) * TAU; const b = (j / 4) * Math.PI - Math.PI / 2; const v = [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; return [v.map((q, m) => [x, h, z][m] + q * r), v]; }; for (let j = 0; j < 4; j++) { const Q = [p(k + 1, j), p(k, j), p(k, j + 1), p(k + 1, j + 1)]; B.smooth('hDH', Q.map((q) => q[0]), Q.map((q) => q[1]), c, [0, 0, 0.1, 0, 0.1, 0.1, 0, 0.1]); } }

  function feldVolley(z, d) {
    const x = X(z, d); nimm(x, z, 9.6); B.at(x, z); const top = 2.43;
    for (const s of [-1, 1]) { const q = z + s * 5.1; const g = y(x, q); T.drum('glatt', x, q, [[0.055, g - 0.4], [0.055, g + 2.6], [0, g + 2.62]], 8, rgb('#d9dcdd')); T.drum('glatt', x, q, [[0.1, g], [0.12, g + 0.03], [0.12, g + 1.7], [0.1, g + 1.73], [0.055, g + 1.74]], 10, s > 0 ? BUNT[2] : BUNT[1]); hit(x, q, 0.12, 0.12, g - 1, g + 2.6); const v = [x, g + 2.4, q]; for (const u of [-1, 1]) T.pipe('glatt', v, [x + u * 1.5, y(x + u * 1.5, q + s * 1.3) + 0.02, q + s * 1.3], 0.009, 3, rgb('#e8e4d8'), NAH); }
    // Netz: Band oben, unten und an den Seiten, dazwischen Maschen (von beiden Seiten)
    const g = y(x, z); const h0 = g + top - 1; const h1 = g + top; const z0 = z - 4.9; const z1 = z + 4.9;
    const streif = (a, b, c, e, col, key) => { T.face('glatt', [x, a, c], [x, a, e], [x, b, e], [x, b, c], col, { key }); T.face('glatt', [x, a, e], [x, a, c], [x, b, c], [x, b, e], col, { key }); };
    streif(h1 - 0.07, h1, z0, z1, rgb('#f4f1e8'), 'hH'); streif(h0, h0 + 0.05, z0, z1, rgb('#f4f1e8'), 'hH'); for (const q of [z - 4.5, z + 4.45]) streif(h0, h1, q, q + 0.05, rgb('#f4f1e8'), 'hDH');
    const N = rgb('#4a4d50'); for (let q = z0 + 0.2; q < z1; q += 0.2) streif(h0 + 0.05, h1 - 0.07, q, q + 0.013, N, 'hDH'); for (let k = 1; k < 5; k++) streif(h0 + k * 0.18, h0 + k * 0.18 + 0.013, z0, z1, N, 'hDH');
    // Spielfeld: blaues Band auf dem Sand, 16 × 8 m
    const band = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az); const n = Math.ceil(l / 2); const ox = (-(bz - az) / l) * 0.04; const oz = ((bx - ax) / l) * 0.04; for (let i = 0; i < n; i++) { const p = (t, s) => { const px = ax + (bx - ax) * t + ox * s; const pz = az + (bz - az) * t + oz * s; return [px, y(px, pz) + 0.02, pz]; }; T.face('glatt', p(i / n, 1), p((i + 1) / n, 1), p((i + 1) / n, -1), p(i / n, -1), BUNT[1], { key: 'hB' }); } };
    band(x - 8, z - 4, x + 8, z - 4); band(x + 8, z - 4, x + 8, z + 4); band(x + 8, z + 4, x - 8, z + 4); band(x - 8, z + 4, x - 8, z - 4);
  }

  /** Rettungsturm: Stelzen mit Kreuzstreben, Plattform mit Geländer, Hütte aus Brettern, Pultdach, Rampe zum Land */
  function turm(z, nr) {
    const x = X(z, -21); const g = y(x, z); const F = g + 1.75; const c = [BUNT[0], BUNT[2], BUNT[1], BUNT[3]][nr - 1]; nimm(x - 1, z, 5); B.at(x, z); const C = tone([1.5, 1.5, 1.5].map((k, i) => k * (0.25 + c[i] * 1.5)), 1.1); const roh = tone(BRETT, 0.95);
    const px = [-1.55, 1.75]; const pz = [-1.6, 1.6];
    for (const a of px) for (const b of pz) { const lo = y(x + a, z + b) - 0.6; T.block('holz', x + a, z + b, 1, 0, 0.18, 0.18, lo, F, roh); }
    for (const b of pz) { T.balken('holz', [x + px[0], g + 0.25, z + b], [x + px[1], F - 0.2, z + b], 0.06, 0.12, roh); T.balken('holz', [x + px[0], F - 0.2, z + b], [x + px[1], g + 0.1, z + b], 0.06, 0.12, tone(roh, 0.9)); } T.balken('holz', [x + px[1], g + 0.1, z + pz[0]], [x + px[1], F - 0.2, z + pz[1]], 0.06, 0.12, roh); T.balken('holz', [x + px[1], F - 0.2, z + pz[0]], [x + px[1], g + 0.1, z + pz[1]], 0.06, 0.12, tone(roh, 0.9));
    T.block('holz', x + 0.1, z, 1, 0, 4.4, 4.0, F, F + 0.14, roh, { bottom: true, topColor: tone(BRETT, 1.08) }); const Y = F + 0.14; hit(x + 0.1, z, 2.2, 2.0, F - 0.05, Y); hit(x + 0.1, z, 1.75, 1.7, g - 1, F - 0.05);
    // Hütte: Brettwände, vorn und an den Seiten offene Luken mit hochgestellten Läden
    const x0 = x - 1.05; const x1 = x + 0.95; const q0 = z - 1.08; const q1 = z + 1.08; const vorn = 2.35; const hint = 2.05; const dunkel = rgb('#26323a');
    const wand = (a, b, ha, hb, luke) => { const p = (t, h) => [a[0] + (b[0] - a[0]) * t, Y + h, a[1] + (b[1] - a[1]) * t]; const f = (t0, t1, u0, u1, o0, o1) => T.face('holz', p(t0, u0), p(t1, u0), p(t1, o1 ?? u1), p(t0, o0 ?? u1), C); if (!luke) { f(0, 1, 0, 0, ha, hb); return; }
      f(0, 1, 0, 0.95); f(0, 0.14, 0.95, 1.8); f(0.86, 1, 0.95, 1.8); f(0, 1, 1.8, 0, ha, hb); T.face('glatt', p(0.14, 0.95), p(0.86, 0.95), p(0.86, 1.8), p(0.14, 1.8), dunkel);
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; const o = (t, h, k) => { const e = p(t, h); return [e[0] + n[0] * k, e[1], e[2] + n[1] * k]; };
      T.face('holz', o(0.12, 1.72, 0.72), o(0.88, 1.72, 0.72), o(0.88, 1.84, 0.02), o(0.12, 1.84, 0.02), WEISS); T.face('holz', o(0.88, 1.72, 0.72), o(0.12, 1.72, 0.72), o(0.12, 1.84, 0.02), o(0.88, 1.84, 0.02), tone(WEISS, 0.55)); T.face('holz', o(0.1, 0.9, 0.16), o(0.9, 0.9, 0.16), o(0.9, 0.95, 0.0), o(0.1, 0.95, 0.0), WEISS); };
    wand([x1, q1], [x1, q0], vorn, vorn, true); wand([x0, q1], [x1, q1], hint, vorn, true); wand([x1, q0], [x0, q0], vorn, hint, true); wand([x0, q0], [x0, q1], hint, hint, false);
    for (const [a, b, h] of [[x0, q0, hint], [x0, q1, hint], [x1, q0, vorn], [x1, q1, vorn]]) T.block('holz', a, b, 1, 0, 0.11, 0.11, Y, Y + h, WEISS);
    T.block('holz', x0 - 0.015, z, 1, 0, 0.05, 0.85, Y, Y + 1.95, WEISS); T.drum('stahl', x0 - 0.06, z + 0.32, [[0, Y + 0.98], [0.035, Y + 1.0], [0, Y + 1.05]], 6, FARBE.zink, NAH); hit((x0 + x1) / 2, z, (x1 - x0) / 2, 1.08, F, Y + 2.3, { cam: true });
    { const a = x0 - 0.45; const b = x1 + 0.75; const ya = Y + hint - 0.02; const yb = Y + vorn + 0.13; const w = 1.48; const o = (px2, s, k) => [px2, (px2 === a ? ya : yb) + k, z + s * w]; T.face('blech', o(a, 1, 0.09), o(b, 1, 0.09), o(b, -1, 0.09), o(a, -1, 0.09), rgb('#e9e4d6')); T.face('holz', o(a, -1, 0), o(b, -1, 0), o(b, 1, 0), o(a, 1, 0), tone(BRETT, 0.7)); T.face('holz', o(b, 1, -0.03), o(b, -1, -0.03), o(b, -1, 0.1), o(b, 1, 0.1), WEISS); T.face('holz', o(a, -1, -0.03), o(a, 1, -0.03), o(a, 1, 0.1), o(a, -1, 0.1), WEISS); T.face('holz', o(a, 1, -0.03), o(b, 1, -0.03), o(b, 1, 0.1), o(a, 1, 0.1), WEISS); T.face('holz', o(b, -1, -0.03), o(a, -1, -0.03), o(a, -1, 0.1), o(b, -1, 0.1), WEISS); }
    T.decal('turm', [x1 + 0.03, Y + 0.62, z], [0, 0, -1], [0, 1, 0], 1.4, 0.43); T.number(nr, [x0 - 0.03, Y + 1.5, z - 0.76], [0, 0, 1], [0, 1, 0], 0.5, [1, 1, 1]); for (const s of [-1, 1]) T.number(nr, [x - 0.05, Y + 0.5, z + s * 1.105], [s, 0, 0], [0, 1, 0], 0.6, [1, 1, 1]);
    // Geländer an drei Seiten der Plattform
    const rx = x + 2.2; const lx = x - 2.0; const G = [[[lx, z - 1.93], [rx, z - 1.93]], [[rx, z - 1.93], [rx, z + 1.93]], [[rx, z + 1.93], [lx, z + 1.93]], [[lx, z - 1.93], [lx, z - 0.72]], [[lx, z + 0.72], [lx, z + 1.93]]];
    for (const [a, b] of G) { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.max(1, Math.round(l / 1.4)); const p = (t, h) => [a[0] + (b[0] - a[0]) * t, Y + h, a[1] + (b[1] - a[1]) * t]; for (let i = 0; i <= n; i++) T.balken('holz', p(i / n, 0), p(i / n, 0.95), 0.07, 0.07, WEISS); T.balken('holz', p(0, 0.98), p(1, 0.98), 0.1, 0.05, WEISS); T.balken('holz', p(0, 0.52), p(1, 0.52), 0.04, 0.08, WEISS); hit((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, Math.abs(b[0] - a[0]) / 2 + 0.05, Math.abs(b[1] - a[1]) / 2 + 0.05, F, Y + 1.0); }
    // Rampe
    { const a = lx - 5.6; const ya = y(a, z) - 0.02; const n = 4; const p = (t, s, k = 0) => [a + (lx + 0.02 - a) * t, ya + (Y - ya) * t + k, z + s * 0.68]; for (let i = 0; i < n; i++) { const s0 = i / n; const s1 = (i + 1) / n; T.face('holz', p(s0, 1), p(s1, 1), p(s1, -1), p(s0, -1), tone(BRETT, 1.05)); T.face('holz', p(s0, -1, -0.08), p(s1, -1, -0.08), p(s1, 1, -0.08), p(s0, 1, -0.08), tone(BRETT, 0.6)); for (const e of [-1, 1]) T.balken('holz', p(s0, e, -0.05), p(s1, e, -0.05), 0.07, 0.16, roh); }
      for (let i = 1; i < 14; i++) T.balken('holz', p(i / 14, -0.95, 0.015), p(i / 14, 0.95, 0.015), 0.05, 0.03, tone(BRETT, 0.75), NAH);
      for (const e of [-1, 1]) { for (const t of [0.34, 0.67, 0.99]) { const q = p(t, e); T.balken('holz', [q[0], Math.max(y(q[0], q[2]) - 0.3, q[1] - 1.9), q[2]], [q[0], q[1] + 0.92, q[2]], 0.07, 0.07, WEISS); } T.balken('holz', p(0.32, e, 0.94), p(1, e, 0.94), 0.09, 0.05, WEISS); hit((a + lx) / 2 + 0.9, z + e * 0.72, (lx - a) / 2 - 0.95, 0.04, ya, Y + 0.9); }
      colliders.push({ minX: a, maxX: lx, minZ: z - 0.68, maxZ: z + 0.68, minY: ya - 0.4, maxY: Y, solid: false, cam: false, roof: (px2) => ya + (Y - ya) * Math.max(0, Math.min(1, (px2 - a) / (lx - a))) }); }
    // Rettungsring, Brett, Boje, Fahne
    T.ring('glatt', [x + 0.75, Y + 0.62, z + 2.0], [0, 0, 1], 0.27, 0.065, 16, 6, (i) => (i % 4 ? rgb('#e2582a') : rgb('#f3efe6')));
    brett(x + 2.55, z + 0.9, g, 2.7, rgb('#f2c23a'), rgb('#c23a26'), 0.12, [1, 0]);
    { const mx = x - 1.8; const mz = z - 1.8; T.drum('glatt', mx, mz, [[0.04, Y], [0.03, Y + 4.6], [0.05, Y + 4.62], [0, Y + 4.68]], 6, rgb('#e8e4d8')); (live.flags ||= []).push({ x: mx, y: Y, z: mz, h: 4.45, steg: 2 }); }
  }

  /** Surfbrett, steht im Sand: Fuß (x, z), Normale n, Neigung */
  function brett(x, z, g, l, c, c2, kipp = 0.1, n = [1, 0]) {
    B.at(x, z); const w = [-n[1], n[0]]; const K = [[0, 0.03], [0.05, 0.13], [0.18, 0.235], [0.42, 0.28], [0.68, 0.25], [0.87, 0.15], [0.96, 0.07], [1, 0.012]]; B.layer = T.lage('glatt');
    const p = (t, s, d) => { const h = t * l; const k = -h * kipp + 0.05 * Math.sin(t * Math.PI) + d; return [x + n[0] * k + w[0] * s, g - 0.18 + h, z + n[1] * k + w[1] * s]; };
    for (let i = 0; i + 1 < K.length; i++) { const [t0, b0] = K[i]; const [t1, b1] = K[i + 1]; const f = i % 3 === 1 ? c2 : c; for (const [s, d] of [[1, 0.035], [-1, -0.035]]) { for (const [u, v, col] of [[-1, -0.16, f], [-0.16, 0.16, c2], [0.16, 1, f]]) T.face('glatt', p(t0, s * b0 * u, d), p(t0, s * b0 * v, d), p(t1, s * b1 * v, d), p(t1, s * b1 * u, d), col); } for (const s of [-1, 1]) { const Q = [p(t0, s * b0, 0.035), p(t0, s * b0, -0.035), p(t1, s * b1, -0.035), p(t1, s * b1, 0.035)]; if (s < 0) T.face('glatt', Q[1], Q[0], Q[3], Q[2], c2, NAH); else T.face('glatt', ...Q, c2, NAH); } }
  }
  function brettstaender(z) {
    const s = promPunkt(z, HOLZWEG.w + 2.2); const x = s[0]; const g = y(x, z); B.at(x, z); nimm(x, z, 3.2); const W = 5;
    for (const e of [-1, 1]) T.block('holz', x, z + (e * W) / 2, 1, 0, 0.12, 0.12, g - 0.4, g + 1.35, tone(BRETT, 0.85)); for (const h of [0.35, 1.25]) T.block('holz', x, z, 0, 1, W, 0.08, g + h, g + h + 0.09, BRETT, { bottom: true });
    for (let i = 0; i < 7; i++) brett(x + 0.36, z - 2.1 + i * 0.7, g, rnd(2.0, 2.65), BUNT[(i * 3 + 6) % 7], BUNT[(i * 2 + 1) % 7], 0.12); hit(x + 0.1, z, 0.22, W / 2, g - 1, g + 1.9);
  }

  /** Strandbar mit Schilfdach: rundes Holzdeck, Tresen, Hocker, Regal, Lampen. stil 0 = Beachclub, 1 = bunt */
  function bar(z, stil) {
    const x = promPunkt(z, HOLZWEG.w + 6.4)[0]; B.at(x, z); nimm(x, z, 8.6); const weg = wegHoehe(H, z); const D = ngon(x, z, 6.6, 16); const g = Math.min(...D.map((p) => y(p[0], p[1]))); const Y = Math.max(weg + 0.02, ...D.map((p) => y(p[0], p[1]) + 0.08));
    for (let i = 0; i < 16; i++) { const a = D[i]; const b = D[(i + 1) % 16]; T.face('holz', [b[0], g - 0.6, b[1]], [a[0], g - 0.6, a[1]], [a[0], Y, a[1]], [b[0], Y, b[1]], tone(BRETT, 0.7)); }
    // Deck in Streifen, damit die Bretter durchlaufen
    const kanten = [...new Set(D.map((p) => Math.round((p[0] - x) * 1e4) / 1e4))].sort((a, b) => a - b); B.layer = T.lage('holz');
    const rand = (q) => { let m = 0; for (let i = 0; i < 16; i++) { const a = D[i]; const b = D[(i + 1) % 16]; const u = a[0] - x; const v = b[0] - x; if (Math.abs(u - v) > 1e-3 && q >= Math.min(u, v) - 1e-3 && q <= Math.max(u, v) + 1e-3) m = Math.max(m, a[1] - z + ((b[1] - a[1]) * (q - u)) / (v - u)); } return m; };
    for (let i = 0; i + 1 < kanten.length; i++) { const a = kanten[i]; const b = kanten[i + 1]; const wa = rand(a); const wb = rand(b); const u = rnd(0, 1); B.quad('hH', [x + a, Y, z + wa], [x + b, Y, z + wb], [x + b, Y, z - wb], [x + a, Y, z - wa], tone(BRETT, rnd(1.03, 1.15)), [u + wa / 2, a / 2, u + wb / 2, b / 2, u - wb / 2, b / 2, u - wa / 2, a / 2]); }
    solid(D, g - 1, Y); { const p0 = promPunkt(z, HOLZWEG.w)[0] - 0.05; const p1 = x - 5.9; if (Y > weg + 0.1) { T.block('holz', (p0 + p1) / 2, z, 1, 0, p1 - p0, 3, g - 0.4, (weg + Y) / 2, BRETT); hit((p0 + p1) / 2, z, (p1 - p0) / 2, 1.5, g - 1, (weg + Y) / 2); } else { T.block('holz', (p0 + p1) / 2, z, 1, 0, p1 - p0 + 0.1, 3, g - 0.4, Y - 0.004, BRETT); hit((p0 + p1) / 2, z, (p1 - p0) / 2 + 0.05, 1.5, g - 1, Y); } }
    stufen(x + 6.45, z, 2.4, Y);
    const n = 12; const ring = (r) => ngon(x, z, r, n); const lack = stil ? null : WEISS;
    // Tresen aus senkrechten Brettern
    { const P = ring(2.55); for (let i = 0; i < n; i++) { const a = P[i]; const b = P[(i + 1) % n]; const c = lack || [BUNT[0], BUNT[2], BUNT[1], BUNT[3]][i % 4].map((k) => 0.35 + k * 1.9); T.face('holz', [b[0], Y, b[1]], [a[0], Y, a[1]], [a[0], Y + 1.05, a[1]], [b[0], Y + 1.05, b[1]], c, { uv: [0, 0, 0, 0.66, 0.52, 0.66, 0.52, 0] }); }
      const O = ring(2.92); const I = ring(2.05); for (let i = 0; i < n; i++) { const j = (i + 1) % n; const c = tone(BRETT, 1.35); T.face('holz', [O[j][0], Y + 1.13, O[j][1]], [O[i][0], Y + 1.13, O[i][1]], [I[i][0], Y + 1.13, I[i][1]], [I[j][0], Y + 1.13, I[j][1]], c); T.face('holz', [O[j][0], Y + 1.05, O[j][1]], [O[i][0], Y + 1.05, O[i][1]], [O[i][0], Y + 1.13, O[i][1]], [O[j][0], Y + 1.13, O[j][1]], tone(c, 0.8)); T.face('holz', [I[i][0], Y, I[i][1]], [I[j][0], Y, I[j][1]], [I[j][0], Y + 1.13, I[j][1]], [I[i][0], Y + 1.13, I[i][1]], tone(BRETT, 0.6)); } solid(ring(2.75), Y - 1, Y + 1.13, { cam: false }); }
    // Regal in der Mitte mit Flaschen
    T.drum('holz', x, z, [[0.55, Y], [0.55, Y + 2.9]], 8, tone(BRETT, 0.75)); for (const h of [1.25, 1.75]) T.drum('holz', x, z, [[0.5, Y + h], [0.95, Y + h], [0.95, Y + h + 0.04], [0.5, Y + h + 0.04]], 12, tone(BRETT, 1.1)); T.drum('stahl', x, z, [[1.0, Y], [1.0, Y + 0.9], [0.5, Y + 0.9]], 10, rgb('#b9c0c2'));
    const FL = ['#3f7a45', '#a5562a', '#cfd9d6', '#7a2f2a', '#c9a13a', '#2f6f8f'].map(rgb); for (let i = 0; i < 26; i++) { const a = (i / 13) * TAU + (i > 12 ? 0.2 : 0); const h = Y + (i > 12 ? 1.79 : 1.29); const l = rnd(0.24, 0.32); T.drum('glatt', x + Math.cos(a) * 0.8, z + Math.sin(a) * 0.8, [[0.038, h], [0.038, h + l * 0.62], [0.014, h + l * 0.78], [0.014, h + l]], 6, FL[i % 6], NAH); }
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.35; if (Math.abs(Math.cos(a) + 1) < 0.12) continue; const p = [x + Math.cos(a) * 3.45, z + Math.sin(a) * 3.45]; T.drum('holz', p[0], p[1], [[0.2, Y], [0.17, Y + 0.02], [0.035, Y + 0.05], [0.035, Y + 0.7], [0.19, Y + 0.72], [0.19, Y + 0.78], [0, Y + 0.79]], 9, stil ? tone(BRETT, 1.1) : tone(WEISS, 0.8)); hit(p[0], p[1], 0.17, 0.17, Y - 0.5, Y + 0.78); }
    // Pfosten, Balken, Schilfdach in vier Lagen mit ausgefranstem Rand
    const PF = ngon(x, z, 3.95, 6); PF.forEach((p, i) => { T.drum('holz', p[0], p[1], [[0.12, Y - 0.1], [0.1, Y + 2.95]], 8, tone(BRETT, 0.85)); hit(p[0], p[1], 0.12, 0.12, Y - 1, Y + 2.8); const q = PF[(i + 1) % 6]; T.balken('holz', [p[0], Y + 2.62, p[1]], [q[0], Y + 2.62, q[1]], 0.1, 0.14, tone(BRETT, 0.8)); });
    const m = 18; B.layer = T.lage('holz'); const q = (r, a, h) => [x + Math.cos(a) * r, Y + h, z + Math.sin(a) * r];
    for (const [r0, h0, r1, h1] of [[5.3, 2.42, 3.6, 3.35], [4.1, 3.2, 2.35, 4.2], [2.85, 4.02, 1.1, 5.05], [1.55, 4.9, 0, 5.75]]) for (let i = 0; i < m; i++) {
      const a = (i / m) * TAU; const b = ((i + 1) / m) * TAU; const c = tone(STROH, rnd(0.82, 1.12)); const v = Math.floor(rnd(0, 8)) / 8; const l = Math.hypot(r0 - r1, h1 - h0) / 2; const w = Math.min(0.9, (r0 * TAU) / m / 2); const A = q(r0, a, h0); const E = q(r0, b, h0); const G = q(r1, b, h1); const K = q(r1, a, h1); const n0 = [Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5]; const n1 = [Math.cos(b) * 0.5, 0.86, Math.sin(b) * 0.5];
      B.smooth('hH', [E, A, K, G], [n1, n0, n0, n1], c, [0, v + w, 0, v, l, v, l, v + w]);
      if (r0 > 5) B.smooth('hH', [A, E, G, K].map((e) => [e[0], e[1] - 0.05, e[2]]), [[0, -1, 0], [0, -1, 0], [0, -1, 0], [0, -1, 0]], tone(STROH, 0.62), [0, v, 0, v + w, l, v + w, l, v]);
      for (let f = 0; f < 3; f++) { const s0 = a + ((b - a) * f) / 3; const s1 = a + ((b - a) * (f + 1)) / 3; const t = rnd(0.12, 0.3); const e = q(r0 + 0.05, (s0 + s1) / 2, h0 - t); const S0 = q(r0, s0, h0); const S1 = q(r0, s1, h0); B.tri('hH', e, S0, S1, tone(c, 0.9), [0.4, v, 0, v, 0, v + 0.12]); B.tri('hH', e, S1, S0, tone(c, 0.55), [0.4, v, 0, v, 0, v + 0.12]); }
    }
    // Lampen, Schild zum Holzweg und zum Meer, Tafel
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.5; const p = [x + Math.cos(a) * 2.75, z + Math.sin(a) * 2.75]; T.pipe('glatt', [p[0], Y + 2.95, p[1]], [p[0], Y + 2.28, p[1]], 0.008, 3, FARBE.schwarz, NAH); T.drum('glatt', p[0], p[1], [[0.17, Y + 2.14], [0.08, Y + 2.28], [0, Y + 2.3]], 9, stil ? BUNT[i % 4] : rgb('#d8c39a')); birne(p[0], Y + 2.12, p[1], 0.07); }
    for (const s of [-1, 1]) { const px = x + s * 4.35; T.block('holz', px, z, 0, 1, 2.6, 0.06, Y + 2.02, Y + 2.72, tone(BRETT, 0.7), { bottom: true }); T.decal(`bar${stil}`, [px + s * 0.04, Y + 2.37, z], [0, 0, -s], [0, 1, 0], 2.5, 0.667, [1.05, 1.05, 1.05]); }
    { const p = [x - 5.2, z + 2.3]; T.block('holz', p[0], p[1], 0, 1, 0.62, 0.05, Y + 0.12, Y + 1.12, tone(BRETT, 0.6)); T.decal('liste3', [p[0] - 0.035, Y + 0.64, p[1]], [0, 0, 1], [0, 1, 0], 0.54, 0.84); hit(p[0], p[1], 0.05, 0.31, Y - 0.5, Y + 1.1); }
    (live.interact ||= []).push({ x: x - 3.55, z, y: Y, r: 1.7, label: 'Limonade trinken', id: 'limo', zu: { x, z } }); (live.pools ||= []).push([x, z, 13, Y]);
    // Tische mit Schirm auf dem Sand davor
    if (stil) for (const [a, b] of [[8.3, -3.4], [9.2, 0.6], [8.1, 4.4]]) { prop('tisch', x + a, z + b, rnd(0, 3)); nimm(x + a, z + b, 1.6); }
  }

  // ---------------------------------------------------------------- Kleinkram
  /** Handtücher mit Tasche, Kühlbox, Schuhen und anderem; a = Drehung */
  function lager(x, z, a) {
    if (!frei(x, z, 1.8) || aufSteg(z, 3)) return; nimm(x, z, 2.2); B.at(x, z);
    const c = Math.cos(a); const s = Math.sin(a); const P = (u, v, h = 0) => { const px = x + c * u - s * v; const pz = z + s * u + c * v; return [px, y(px, pz) + h, pz]; };
    const tuecher = 1 + (rnd(0, 2.6) | 0);
    for (let i = 0; i < tuecher; i++) { // Handtuch: Streifen in zwei Farben, leicht gewellt, Kante umgeschlagen
      const v0 = (i - (tuecher - 1) / 2) * 1.25; const f = pick(BUNT); const g = pick([rgb('#f8f5ee'), tone(f, 0.62), BUNT[(BUNT.indexOf(f) + 2) % 6]]); const u0 = rnd(-1, -0.7); const w = 0.42; const N = 7;
      for (let k = 0; k < N; k++) { const e = (j) => u0 + (j / N) * 1.8; const q = (j, t) => P(e(j), v0 + t * w, 0.022 + 0.014 * Math.sin(j * 1.9 + t + i)); T.face('stoff', q(k, 1), q(k + 1, 1), q(k + 1, -1), q(k, -1), k % 2 ? g : f, { ...NAH, uv: [0.3, 0, 0.45, 0, 0.45, 0.4, 0.3, 0.4] }); }
      if (rnd(0, 1) < 0.5) { const p = P(u0 + 0.25, v0); T.block('stoff', p[0], p[2], c, s, 0.3, 0.44, p[1], p[1] + 0.09, g, NAH); }
    }
    const art = rnd(0, 1); const box = (u, v, b, d, h0, h1, col, e = {}) => { const p = P(u, v); T.block('glatt', p[0], p[2], c, s, b, d, p[1] + h0, p[1] + h1, col, { ...NAH, ...e }); };
    if (art < 0.65) { const v = (tuecher * 1.25) / 2 + 0.3; const f = pick([BUNT[1], BUNT[0], BUNT[3]]); box(-0.5, v, 0.36, 0.52, 0, 0.3, f); box(-0.5, v, 0.39, 0.55, 0.3, 0.38, rgb('#f0ece2')); box(-0.5, v, 0.04, 0.44, 0.38, 0.41, rgb('#d5d0c4')); } // Kühlbox
    if (art > 0.3) { const p = P(-0.55, -(tuecher * 1.25) / 2 - 0.22); const f = pick(BUNT); T.drum('stoff', p[0], p[2], [[0.2, p[1]], [0.24, p[1] + 0.2], [0.19, p[1] + 0.36], [0.17, p[1] + 0.36], [0.17, p[1] + 0.25], [0, p[1] + 0.25]], 8, f, NAH); T.ring('glatt', [p[0], p[1] + 0.37, p[2]], [c, 0, s], 0.13, 0.012, 10, 4, tone(f, 0.7), NAH); } // Strandtasche
    for (const k of [0, 1]) { const p = P(1.15 + k * 0.05, 0.1 + k * 0.17 + (tuecher > 1 ? 0.4 : 0)); const ca = Math.cos(a + 0.3 * k); const sa = Math.sin(a + 0.3 * k); T.block('glatt', p[0], p[2], ca, sa, 0.25, 0.095, p[1], p[1] + 0.03, BUNT[(tuecher * 2 + 1) % 6], NAH); } // Schuhe
    if (art > 0.75) { const p = P(0.3, 0); T.block('glatt', p[0], p[2], c, s, 0.2, 0.14, p[1] + 0.03, p[1] + 0.055, rgb('#e9e2d2'), NAH); }
  }

  /** Sandburg: Wall, vier Ecktürme, Mittelturm mit Fähnchen, daneben Eimer und Schaufel */
  function burg(x, z) {
    if (!frei(x, z, 1.1)) return; nimm(x, z, 1.3); B.at(x, z); const S = rgb('#b99c6b'); const g = y(x, z); const N8 = NAH;
    T.drum('glatt', x, z, [[0.78, g - 0.05], [0.6, g + 0.13], [0.3, g + 0.15], [0, g + 0.15]], 12, S, N8);
    const tu = (a, b, r, h) => { T.drum('glatt', x + a, z + b, [[r * 1.15, g], [r, g + h], [r * 1.12, g + h + 0.01], [r * 1.12, g + h + 0.05], [0, g + h + 0.05]], 8, tone(S, rnd(0.93, 1.06)), N8); };
    for (const [a, b] of [[-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [-0.4, 0.4]]) { tu(a, b, 0.12, 0.34); } tu(0, 0, 0.17, 0.52); for (const [a, b, l, q] of [[0, -0.4, 0.62, 0], [0, 0.4, 0.62, 0], [-0.4, 0, 0.62, 1], [0.4, 0, 0.62, 1]]) T.block('glatt', x + a, z + b, q ? 0 : 1, q ? 1 : 0, l, 0.09, g, g + 0.24, S, N8);
    T.pipe('glatt', [x, g + 0.55, z], [x, g + 0.86, z], 0.007, 4, rgb('#e8e0cc'), N8); T.face('glatt', [x, g + 0.74, z], [x + 0.16, g + 0.79, z + 0.02], [x, g + 0.85, z], [x, g + 0.85, z], BUNT[0], N8); T.face('glatt', [x + 0.16, g + 0.79, z + 0.02], [x, g + 0.74, z], [x, g + 0.85, z], [x, g + 0.85, z], BUNT[0], N8);
    const e = [x + 0.95, z + 0.35]; const h = y(e[0], e[1]); T.drum('glatt', e[0], e[1], [[0.09, h], [0.125, h + 0.21], [0.14, h + 0.215], [0.11, h + 0.2], [0.09, h + 0.12], [0, h + 0.12]], 9, BUNT[1], N8); T.ring('glatt', [e[0], h + 0.22, e[1]], [0.4, 0, 1], 0.12, 0.007, 12, 3, rgb('#f0ece2'), N8);
    const sx = x + 0.7; const sz = z - 0.75; const sh = y(sx, sz); T.balken('glatt', [sx, sh + 0.03, sz], [sx + 0.3, sh + 0.05, sz + 0.1], 0.025, 0.02, BUNT[2], N8); T.balken('glatt', [sx + 0.3, sh + 0.03, sz + 0.1], [sx + 0.45, sh + 0.04, sz + 0.15], 0.11, 0.015, BUNT[2], N8);
  }

  function natur() {
    const saum = (z) => X(z, -13.6 + 1.5 * Math.sin(z * 0.13) + 0.9 * Math.sin(z * 0.37 + 1)); // Spülsaum
    // Muscheln: kleine Fächer, dazu Schnecken
    const MU = ['#f0dcc8', '#e8c3ae', '#f5efe4', '#d9b79a', '#c9a58c', '#e6d3c6'].map(rgb);
    const muschel = (x, z, r) => { B.at(x, z); B.layer = T.lage('glatt'); const h = y(x, z) + 0.008; const a = rnd(0, TAU); const c = tone(pick(MU), rnd(0.9, 1.1)); const p = (i) => { const w = a + (i / 4 - 0.5) * 2.5; return [x + Math.cos(w) * r, h, z + Math.sin(w) * r]; }; const o = [x - Math.cos(a) * r * 0.25, h + r * 0.4, z - Math.sin(a) * r * 0.25]; for (let i = 0; i < 4; i++) B.tri('hDH', p(i + 1), p(i), o, i % 2 ? c : tone(c, 0.86), [0, 0, 0.1, 0, 0.1, 0.1]); };
    for (let i = 0; i < 420; i++) { const z = rnd(-392, 186); const x = rnd(0, 1) < 0.7 ? saum(z) + rnd(-1.6, 1.2) : X(z, rnd(-34, -13)); if (z > -48.5 - 14 && z < -42 && x > 655) continue; muschel(x, z, rnd(0.03, 0.085)); }
    // Tang und kleine Hölzchen am Spülsaum
    const TANG = ['#5a4a2a', '#6b5a30', '#4b4a2a', '#7a6438'].map(rgb);
    for (let i = 0; i < 230; i++) { const z = rnd(-392, 186); const x = saum(z) + rnd(-0.8, 0.8); B.at(x, z); const a = 1.57 + rnd(-0.6, 0.6); const l = rnd(0.12, 0.5); const w = rnd(0.02, 0.07); const c = pick(TANG); const p = (t, s) => { const b = a + t * 1.2; const px = x + Math.cos(b) * l * t - Math.sin(b) * w * s; const pz = z + Math.sin(b) * l * t + Math.cos(b) * w * s; return [px, y(px, pz) + 0.012 + 0.02 * (1 - Math.abs(t)), pz]; }; T.face('glatt', p(-1, 1), p(0, 1.3), p(0, -1.3), p(-1, -1), c, NAH); T.face('glatt', p(0, 1.3), p(1, 0.5), p(1, -0.5), p(0, -1.3), c, NAH); }
    // Treibholz: krummer Stamm mit Aststümpfen
    const stamm = (x, z, a, l, r) => { if (!frei(x, z, l / 2)) return; nimm(x, z, l / 2 + 0.4); B.at(x, z); const c = [1.5, 1.45, 1.36].map((k) => k * rnd(0.85, 1.05)); const n = 5; const P = []; let w = a; let px = x - (Math.cos(a) * l) / 2; let pz = z - (Math.sin(a) * l) / 2; for (let i = 0; i <= n; i++) { P.push([px, y(px, pz) + r * (0.55 + (i === n ? 1.2 : 0) + rnd(-0.1, 0.25)), pz]); w += rnd(-0.22, 0.22); px += (Math.cos(w) * l) / n; pz += (Math.sin(w) * l) / n; } const R1 = (i) => r * (1 - 0.13 * i); for (let i = 0; i < n; i++) T.pipe('holz', P[i], P[i + 1], R1(i), 7, c, { r1: R1(i + 1), ends: true }); for (const [i, s] of [[1, 1], [3, -1], [4, 1]]) { const q = P[i]; T.pipe('holz', q, [q[0] - Math.sin(a) * s * rnd(0.3, 0.8), q[1] + rnd(0.15, 0.6), q[2] + Math.cos(a) * s * rnd(0.3, 0.8)], r * 0.42, 5, c, { r1: r * 0.12, ends: true }); } const e = Math.abs(Math.cos(a)) * l * 0.42 + r; const f = Math.abs(Math.sin(a)) * l * 0.42 + r; if (r > 0.13 && Math.min(e, f) < 1) hit(x, z, e, f, y(x, z) - 1, y(x, z) + r * 1.5); };
    for (const [z, d, a, l, r] of [[-376, -20, 1.4, 4.2, 0.19], [-345, -23, 1.9, 3.2, 0.15], [-331, -17, 1.2, 2.4, 0.1], [-301, -19, 1.75, 4.8, 0.21], [-284, -24, 0.4, 2.6, 0.12], [-277, -17.5, 1.5, 3.4, 0.16], [-254, -21, 2.0, 2.8, 0.13], [-226, -18, 1.35, 3.6, 0.16], [116, -18, 1.8, 2.6, 0.12], [160, -20, 1.3, 3.8, 0.18], [172, -17, 2.1, 2.6, 0.11]]) stamm(X(z, d), z, a, l, r);
  }

  function palmen() {
    // Gruppen hinter dem Holzweg, in den Dünen nur vereinzelt
    for (let z = -230; z < 116; z += rnd(9, 17)) {
      if (!aufHolzweg(z) || Math.abs(z + 56) < 17) continue;
      const n = 1 + (rnd(0, 2.7) | 0);
      for (let i = 0; i < n; i++) { const q = z + rnd(-2.2, 2.2); if (aufSteg(q, 2)) continue; const p = quer(q, HOLZWEG.w + rnd(1.4, 5.2)); if (!frei(p[0], p[1], 1.0)) continue; nimm(p[0], p[1], 1.2); out.sandPalms.push([p[0], p[1], rnd(0.85, 1.3), y(p[0], p[1]) - 0.05]); }
    }
    for (const [z, s, k] of [[-247, 6, 1.1], [-251, 9, 0.9], [-283, 5, 1.2], [-330, 7, 1.0], [-335, 9, 1.15], [133, 5, 1.1], [159, 5, 0.95], [163, 7, 1.15], [186, 4, 1.0]]) { const p = quer(z, s); if (frei(p[0], p[1], 0.6)) out.sandPalms.push([p[0], p[1], k, y(p[0], p[1]) - 0.05]); }
  }
}
