import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './geom.js';

// Was man essen und trinken kann (js/essen.js nimmt es in die Hand). Jede Speise hat Stufen: 0 = ganz … letzte = fast weg.
//
// Koordinaten: Ursprung in der Hand (Mitte des Griffs), y = oben, −z = zum Mund.

const lat = (prof, seg, c) => paint(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), seg), c);
const cyl = (r0, r1, h, seg, c, y = 0) => paint(new THREE.CylinderGeometry(r1, r0, h, seg), c).translate(0, y, 0);
const ball = (r, c, x, y, z, d = 2) => paint(new THREE.IcosahedronGeometry(r, d), c).translate(x, y, z);
const kiste = (a, b, c, col, x = 0, y = 0, z = 0, ry = 0) => paint(new THREE.BoxGeometry(a, b, c), col).rotateY(ry).translate(x, y, z);
const zus = (l) => mergeGeometries(l.map((g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) n.deleteAttribute(k); return n; }));

/**
 * Flaches Stück mit Bissen: Umriss r(Winkel) um die Mitte, aus dem an der Mundseite Kreise herausfehlen.
 * bisse: [[x, z, r]]; Rand wellig wie von Zähnen
 */
function lage(umriss, bisse, y0, y1, c, wulst = 0) {
  const N = 56; const P = [];
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2; const dx = Math.sin(a); const dz = Math.cos(a); let r = umriss(a);
    for (const [bx, bz, br0] of bisse) { // erster Schnitt des Strahls mit dem Bisskreis
      const br = br0 * (1 + 0.05 * Math.cos(i * 2.1)); const b = dx * bx + dz * bz; const q = b * b - (bx * bx + bz * bz - br * br); if (q <= 0) continue;
      const s = b - Math.sqrt(q); if (s > 0 && s < r) r = s; else if (s <= 0 && b + Math.sqrt(q) > 0) r = 0.004;
    }
    P.push([dx * r, dz * r]);
  }
  const pos = []; const uv = []; const v = (p, y, k = 1) => { pos.push(p[0] * k, y, p[1] * k); uv.push(0, 0); };
  const ym = (y0 + y1) / 2; const w = 1 - wulst;
  for (let i = 0; i < N; i++) {
    const a = P[i]; const b = P[(i + 1) % N];
    v([0, 0], y1); v(a, y1, w); v(b, y1, w); v([0, 0], y0); v(b, y0, w); v(a, y0, w);
    v(a, y0, w); v(b, y0, w); v(b, ym); v(a, y0, w); v(b, ym); v(a, ym);
    v(a, ym); v(b, ym); v(b, y1, w); v(a, ym); v(b, y1, w); v(a, y1, w);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  return paint(g, c);
}
const kreis = (r) => () => r;
const rechteck = (a, b) => (w) => Math.min(a / Math.max(1e-4, Math.abs(Math.sin(w))), b / Math.max(1e-4, Math.abs(Math.cos(w))));
/** Tortenstück: Spitze bei −z */
const keil = (l, b) => (w) => { const x = Math.sin(w); const z = Math.cos(w); let r = z > 0 ? (l * 0.45) / z : 9; const n = Math.hypot(l, b); for (const s of [-1, 1]) { const d = (x * s * l - z * b) / n; if (d > 1e-4) r = Math.min(r, (b * l * 0.55) / n / d); } return r; };

const burger = (n) => {
  const b = [[0, -0.074, 0.034], [-0.034, -0.05, 0.034], [0.034, -0.045, 0.036], [0, -0.016, 0.036]].slice(0, n); const R = 0.062;
  return zus([lage(kreis(R), b, -0.036, -0.018, '#c98a45', 0.12), lage(kreis(R * 1.06), b, -0.018, -0.002, '#5a3320', 0.05), lage((a) => R * (1.1 + 0.05 * Math.sin(a * 9)), b, -0.002, 0.004, '#f0b83a'), lage((a) => R * (1.14 + 0.07 * Math.sin(a * 11)), b, 0.004, 0.011, '#79a93e'), lage(kreis(R), b, 0.011, 0.018, '#c23a2a', 0.04), lage(kreis(R * 1.02), b, 0.018, 0.036, '#d9964a', 0.16), lage(kreis(R * 0.84), b.map(([x, z, r]) => [x, z, r]), 0.036, 0.05, '#dd9c50', 0.45)]);
};
const semmel = (n) => { // langes Brötchen, Spitze zum Mund
  const b = [[0, -0.105, 0.036], [0.004, -0.08, 0.037], [-0.004, -0.052, 0.038], [0, -0.022, 0.038]].slice(0, n); const u = (f) => (a) => f / Math.hypot(Math.sin(a) / 0.042, Math.cos(a) / 0.094);
  return zus([lage(u(1), b, -0.03, -0.008, '#c78d4c', 0.14), lage(u(1.06), b, -0.008, 0.001, '#e9e4d6'), lage((a) => u(1.1)(a) * (1 + 0.05 * Math.sin(a * 13)), b, 0.001, 0.007, '#7fae48'), lage(u(1.05), b, 0.007, 0.014, '#b9c3c9'), lage(u(1.02), b, 0.014, 0.032, '#d59b55', 0.2), lage(u(0.76), b, 0.032, 0.042, '#d9a15c', 0.4)]);
};
const sandwich = (n) => { const b = [[0, -0.072, 0.036], [0.032, -0.046, 0.036], [-0.032, -0.046, 0.036], [0, -0.018, 0.038]].slice(0, n); const u = (k) => rechteck(0.056 * k, 0.06 * k); return zus([lage(u(1), b, -0.026, -0.01, '#e7c993'), lage(u(1.04), b, -0.01, -0.004, '#e59aa0'), lage((a) => u(1.08)(a) * (1 + 0.04 * Math.sin(a * 13)), b, -0.004, 0.003, '#7cab42'), lage(u(1.03), b, 0.003, 0.009, '#f2c545'), lage(u(1), b, 0.009, 0.026, '#e2bf85')]); };
const pizza = (n) => {
  const b = [[0, -0.115, 0.034], [0, -0.085, 0.04], [0, -0.05, 0.048], [0, -0.014, 0.055]].slice(0, n); const u = keil(0.2, 0.07); const g = [lage(u, b, -0.006, 0.001, '#d8a25a'), lage((a) => u(a) * 0.94, b, 0.001, 0.007, '#efb847')];
  for (const [x, z] of [[0, -0.045], [-0.028, 0.012], [0.03, 0.03], [-0.02, 0.055]]) if (!b.some(([p, q, r]) => Math.hypot(x - p, z - q) < r + 0.012)) g.push(cyl(0.015, 0.015, 0.004, 12, '#b5321f', 0.008).translate(x, 0, z));
  g.push(paint(new THREE.CapsuleGeometry(0.011, 0.125, 3, 8).rotateZ(Math.PI / 2), '#c88943').translate(0, 0.003, 0.088)); return zus(g);
};
const eis = (n) => { const g = [lat([[0, -0.085], [0.032, 0.03], [0.035, 0.034], [0.03, 0.034]], 14, '#d9a45c')]; for (const y of [-0.05, -0.02, 0.01]) g.push(paint(new THREE.TorusGeometry(0.0185 + (y + 0.05) * 0.24, 0.002, 4, 14).rotateX(Math.PI / 2), '#b9803f').translate(0, y, 0)); const k = [1, 0.84, 0.62, 0.4, 0.2][n]; if (n < 4) g.push(ball(0.037 * Math.min(1, k + 0.2), '#e9879d', 0, 0.045, 0)); if (n < 2) g.push(ball(0.036 * k, '#f6ecd2', 0.004, 0.045 + 0.05 * k, 0.004)); if (n >= 4) g.push(ball(0.024, '#e9879d', 0, 0.032, 0)); return zus(g); };
const watte = (n) => { const k = [1, 0.86, 0.68, 0.48, 0.24][n]; const g = [cyl(0.005, 0.005, 0.26, 6, '#f1ece0', 0.02)]; const q = [[0, 0.18, 0, 0.085], [0.045, 0.15, 0.02, 0.06], [-0.045, 0.16, 0.01, 0.062], [0.01, 0.22, -0.02, 0.06], [-0.02, 0.13, -0.035, 0.055], [0.03, 0.2, 0.04, 0.056]]; for (const [i, [x, y, z, r]] of q.entries()) g.push(ball(r * k, i % 2 ? '#f7bdd2' : '#f3a4c1', x * k, 0.15 + (y - 0.15) * k, z * k)); return zus(g); };
const tasse = (n) => zus([lat([[0, -0.032], [0.026, -0.032], [0.034, -0.01], [0.036, 0.034], [0.033, 0.034], [0.031, -0.008], [0.024, -0.026], [0, -0.026]], 18, '#f3f0e8'), paint(new THREE.TorusGeometry(0.017, 0.0045, 6, 12), '#f3f0e8').translate(0.045, 0.004, 0), ...(n < 3 ? [cyl(0.031, 0.031, 0.002, 18, '#5a3419', 0.022 - n * 0.013)] : [])]);
const becher = () => zus([lat([[0, -0.06], [0.026, -0.06], [0.036, 0.055], [0, 0.055]], 18, '#f1ede3'), lat([[0.0305, -0.028], [0.0345, 0.022]].map(([r, y]) => [r + 0.0012, y]), 18, '#8a5a36'), lat([[0.038, 0.052], [0.038, 0.06], [0.034, 0.068], [0, 0.068]], 18, '#2b2d30')]);
const glas = (c, halm = false) => (n) => { const h = [0.045, 0.02, -0.008, -0.035, -0.055][n]; const g = [lat([[0, -0.062], [0.028, -0.062], [0.034, 0.062], [0.0325, 0.062], [0.0275, -0.056], [0, -0.056]], 18, '#dbe9ee'), lat([[0.0288, -0.0575], [0.0288 + (h + 0.0575) * 0.05, h], [0, h]].map(([r, y]) => [r ? r + 0.0014 : 0, y]), 18, c)]; if (halm) { g.push(cyl(0.0035, 0.0035, 0.2, 6, '#e8564a', 0.05).rotateX(-0.16)); if (n < 4) g.push(paint(new THREE.TorusGeometry(0.017, 0.006, 6, 14), '#f3dc4e').rotateY(0.4).translate(0.036, 0.058, 0)); } return zus(g); };
const tuete = (n) => { const g = [lat([[0, -0.07], [0.04, -0.07], [0.053, 0.06], [0.05, 0.06], [0.038, -0.064], [0, -0.064]], 16, '#c8301f')]; for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.push(kiste(0.016, 0.128, 0.002, '#f6efdd', Math.sin(a) * 0.0475, -0.005, Math.cos(a) * 0.0475, a)); } const h = 0.058 - n * 0.02; for (let i = 0; i < 17; i++) { const a = i * 2.4; const r = Math.sqrt(i / 17) * (0.044 - n * 0.002); g.push(ball(0.0125, i % 3 ? '#fbf3da' : '#f3dfa4', Math.cos(a) * r, h + (i % 4) * 0.004, Math.sin(a) * r, 1)); } return zus(g); };
const korn = () => zus([ball(0.012, '#fbf3da', 0, 0, 0, 1), ball(0.009, '#f3dfa4', 0.009, 0.004, 0, 1)]);
const teller = () => lat([[0, -0.006], [0.05, -0.006], [0.088, 0.006], [0.086, 0.009], [0.05, 0], [0, 0]], 24, '#f4f1ea');
const torte = (n) => { const k = [1, 0.76, 0.52, 0.3, 0.1][n]; const u = keil(0.12, 0.045); const s = (y0, y1, c) => lage((a) => u(a) * 1, [[0, -0.066 - 0.12 * k, 0.12 * (1 - k) + 0.12 * k + 0.001]], y0, y1, c); const g = [teller()]; if (n < 4) g.push(s(0, 0.018, '#7a4a2a'), s(0.018, 0.026, '#fbf4e6'), s(0.026, 0.044, '#7a4a2a'), s(0.044, 0.056, '#fdf8ee')); if (n < 3) g.push(ball(0.009, '#c2263a', 0, 0.063, 0.03)); if (n >= 4) for (let i = 0; i < 6; i++) g.push(ball(0.004, '#7a4a2a', Math.cos(i * 2) * 0.03, 0.002, Math.sin(i * 2) * 0.03, 1)); return zus(g); };
const schmarrn = (n) => { const g = [teller()]; const m = [18, 13, 8, 4, 1][n]; for (let i = 0; i < m; i++) { const a = i * 2.4; const r = Math.sqrt(i / 18) * 0.052; g.push(kiste(0.024, 0.014, 0.02, i % 3 ? '#e2ae57' : '#cf9340', Math.cos(a) * r, 0.01 + ((i * 7) % 3) * 0.009 * (m / 18), Math.sin(a) * r, i)); if (i % 2) g.push(kiste(0.016, 0.004, 0.013, '#fffaf0', Math.cos(a) * r, 0.02 + ((i * 7) % 3) * 0.009 * (m / 18), Math.sin(a) * r, i)); } g.push(lat([[0, -0.001], [0.018, 0.001], [0.021, 0.012], [0, 0.012]], 12, '#8f2f3f').translate(0.052, 0.002, 0.03)); return zus(g); };
const joghurt = (n) => { const g = [lat([[0, -0.03], [0.034, -0.03], [0.042, 0.03], [0.04, 0.03], [0.032, -0.025], [0, -0.025]], 18, '#e9e3d6'), cyl(0.036, 0.038, 0.002, 18, '#fbf7f2', 0.022 - n * 0.011)]; for (let i = 0; i < 5 - n; i++) g.push(ball(0.007, i % 2 ? '#3f4f8f' : '#c2263a', Math.cos(i * 1.9) * 0.019, 0.026 - n * 0.011, Math.sin(i * 1.9) * 0.019, 1)); return zus(g); };
/** Gabel oder Löffel: Griff in der Hand, Spitze bei +y */
const gabel = () => zus([kiste(0.007, 0.13, 0.003, '#c9ced2', 0, 0.0), kiste(0.018, 0.012, 0.003, '#c9ced2', 0, 0.068), ...[-1, 0, 1].map((i) => kiste(0.0032, 0.034, 0.0025, '#c9ced2', i * 0.0068, 0.088))]);
const loeffel = () => zus([kiste(0.006, 0.12, 0.003, '#c9ced2'), paint(new THREE.SphereGeometry(0.014, 10, 8).scale(0.85, 1.25, 0.35), '#c9ced2').translate(0, 0.075, 0)]);
const happen = (c) => () => zus([kiste(0.018, 0.013, 0.013, c), kiste(0.013, 0.004, 0.011, '#fbf4e6', 0, 0.008)]);

/**
 * form: trink (kippen) · halm (Strohhalm) · biss (beide Hände) · eine (eine Hand, Handfläche oben) · leck (Eis, Watte: Faust) ·
 * gabel (links das Gefäß, rechts Gabel oder Löffel) · greif (links die Tüte, rechts die Finger)
 * hoch/vor: von der Handmitte bis zu der Stelle, die an den Mund kommt
 */
export const SPEISEN = {
  burger: { form: 'biss', stufe: burger, n: 4, breit: 0.056, vor: 0.05 },
  fischbrot: { form: 'biss', stufe: semmel, n: 4, breit: 0.042, vor: 0.082, hinten: 0.035 },
  sandwich: { form: 'biss', stufe: sandwich, n: 4, breit: 0.054, vor: 0.052 },
  pizza: { form: 'eine', stufe: pizza, n: 4, vor: 0.09 },
  eis: { form: 'leck', stufe: eis, n: 4, hoch: 0.07, vor: 0.034 },
  zucker: { form: 'leck', stufe: watte, n: 4, hoch: 0.17, vor: 0.07 },
  espresso: { form: 'trink', stufe: tasse, n: 3, hoch: 0.034, vor: 0.033 },
  kaffee: { form: 'trink', stufe: becher, n: 3, hoch: 0.066, vor: 0.034 },
  saft: { form: 'trink', stufe: glas('#f29a1f'), n: 4, hoch: 0.062, vor: 0.034 },
  limo: { form: 'halm', stufe: glas('#f3e27a', true), n: 4, hoch: 0.147, vor: 0.032 },
  popcorn: { form: 'greif', stufe: tuete, n: 4, bissen: korn, rand: 0.06 },
  kuchen: { form: 'gabel', stufe: torte, n: 4, besteck: gabel, bissen: happen('#7a4a2a'), rand: 0.03 },
  hut: { form: 'gabel', stufe: schmarrn, n: 4, besteck: gabel, bissen: happen('#e2ae57'), rand: 0.02 },
  joghurt: { form: 'gabel', stufe: joghurt, n: 4, besteck: loeffel, bissen: () => ball(0.009, '#fbf7f2', 0, 0, 0, 1), rand: 0.02, becher: true },
};
