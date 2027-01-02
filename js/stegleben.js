import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cyl, beam, at as move } from './carkit.js';
import { SHARED_MATERIAL, figurenStoff, roomLight } from './character.js';
import { PIER, breite, stegAt } from './city/stegplan.js';
import { BUDEN } from './city/buden.js';
import { BAU, KLEID, Ortsleben, POSE, T, clamp, neu, rnd } from './ortsleben.js';
import { Fahrgaeste } from './fahrgaeste.js';
import { Moewen } from './moewen.js';

// Leben auf der Seebrücke: Verkäufer in den Buden, Kasse und Aufsicht am Riesenrad, Café mit Bedienung, Gästen und
// Klavierspieler, Drehorgel, Luftballons, Maler, Angler, Spaziergänger, Fahrgäste in den Gondeln und Möwen.
// Wer einem Auto im Weg steht, springt zur Seite. Plätze und Bewegungen allgemein: ortsleben.js.

const Y = PIER.y; const Z = PIER.z; const X = PIER.wheel.x;
const N = 0; const S = Math.PI; const O = Math.PI / 2; const W = -Math.PI / 2; // Blickrichtungen: +z, −z, +x, −x
const { sin, cos } = Math;
const DECK = Y + 1.0;                 // Podest am Riesenrad
const SICHT = 48;                     // Gäste im Café: so weit werden sie gezeichnet

// ---------------------------------------------------------------- Bewegungen

Object.assign(POSE, {
  /** Unterhaltung: abwechselnd erzählen und zuhören (sitzend oder im Stehen) */
  plaudern(t, A) { const r = sin(t * 0.5) > 0; const s = A.kind === 'sit'; return neu(r ? { upX: 0.08, headY: sin(t * 0.9) * 0.14, headX: sin(t * 3) * 0.05, aR: -0.6 + sin(t * 4.1) * 0.22, eR: -1.2 + sin(t * 5 + 1) * 0.3, aL: s ? -0.75 : -0.25 + sin(t * 2.2) * 0.15, eL: s ? -0.7 : -0.9 } : { upX: s ? 0.02 : 0, headX: 0.05 + Math.max(0, sin(t * 2.4)) * 0.11, headY: sin(t * 0.4) * 0.2, aL: s ? -0.7 : -0.42, eL: s ? -0.75 : -1.7, zL: s ? 0.05 : -0.1, aR: s ? -0.62 : -0.42, eR: s ? -0.85 : -1.6, zR: s ? -0.05 : 0.1 }); },
  zeitung(t) { const b = (t % 11) > 10.2 ? sin(((t % 11) - 10.2) * 3.9) : 0; return neu({ upX: -0.02, headX: 0.26, headY: sin(t * 0.32) * 0.16, aL: -0.78, eL: -0.92, zL: 0.12, aR: -0.78 - b * 0.2, eR: -0.92, zR: -0.12 + b * 0.55 }); },
  hoch: (t) => neu({ headX: -0.52 + sin(t * 0.21) * 0.1, headY: sin(t * 0.17) * 0.4, upX: -0.08, aL: -0.1, aR: sin(t * 0.33) > 0.5 ? -2.35 : -0.1, eL: -0.25, eR: sin(t * 0.33) > 0.5 ? -1.5 : -0.25, zR: sin(t * 0.33) > 0.5 ? 0.12 : -0.1 }),
  orgel: (t) => neu({ upX: 0.06, headX: 0.04, headY: sin(t * 0.45) * 0.55, aR: -0.72 + cos(t * 5.2) * 0.17, eR: -0.62 + sin(t * 5.2) * 0.3, zR: -0.12, aL: -0.8, eL: -0.45, zL: 0.08, hips: 0.95 + sin(t * 5.2) * 0.006 }),
  klavier(t) { const h = sin(t * 0.7) * 0.12; return neu({ upX: 0.1 + sin(t * 1.6) * 0.03, headX: 0.12, headY: sin(t * 0.5) * 0.2, aL: -0.72, eL: -0.95 + Math.max(0, sin(t * 7.1)) * 0.12, zL: 0.1 + h, aR: -0.72, eR: -0.95 + Math.max(0, sin(t * 8.3 + 1)) * 0.12, zR: -0.1 + h }); },
  foto(t) { const k = (t % 9) < 6.5; return neu(k ? { upX: 0.05 + sin(t * 0.6) * 0.03, headX: 0.04, headY: 0, aR: -1.15, eR: -1.02, zR: 0.14, aL: -1.15, eL: -1.05, zL: -0.14 } : { headX: 0.35, headY: 0, aR: -0.75, eR: -1.35, zR: 0.1, aL: -0.2, eL: -0.4 }); },
  modell(t) { const w = (t % 9) < 4; return neu({ upX: -0.03, headX: 0, headY: 0, aL: -0.12, eL: -1.65, zL: 0.75, aR: w ? -2.7 : -0.15, eR: w ? -0.3 + sin(t * 8) * 0.3 : -1.65, zR: w ? -0.25 : -0.75 }); },
  werfen(t, A) {
    const c = (t % 5.6) / 5.6; A.wurf = c > 0.6 && c < 0.95;
    if (c < 0.42) return neu({ upX: 0.05, headX: 0.02, headY: 0, aR: -0.75 + sin(t * 2) * 0.05, eR: -1.2, zR: 0, aL: -0.2, eL: -0.3, thL: -0.2, thR: 0.12 });
    if (c < 0.55) return neu({ upX: -0.1, upY: -0.45, headY: 0.4, aR: -2.5, eR: -1.5, zR: -0.3, aL: -1.1, eL: -0.3, thL: -0.35, knL: 0.3, thR: 0.15 });
    if (c < 0.68) return neu({ upX: 0.24, upY: 0.4, headY: -0.3, aR: -1.15, eR: -0.1, zR: 0.1, aL: 0.25, eL: -0.4, thL: -0.35, knL: 0.35, thR: 0.3 });
    return neu({ headX: 0.02, headY: 0, aL: -0.12, eL: -1.65, zL: 0.75, aR: -0.12, eR: -1.65, zR: -0.75 }); // Hände in die Hüften: getroffen?
  },
  malen(t) { const s = sin(t * 1.1); const p = (t % 12) > 9; return neu(p ? { headX: -0.25, headY: 0.35 + sin(t * 0.8) * 0.1, upX: -0.04, aR: -0.35, eR: -1.2, aL: -0.65, eL: -1.1 } : { headX: 0.05, headY: 0, upX: 0.06, aR: -1.12 + s * 0.12, eR: -0.52 - s * 0.2, zR: sin(t * 0.7) * 0.16, aL: -0.65, eL: -1.1, zL: 0.05 }); },
  bedienen(t) { const c = sin(t * 0.37); return neu(c > 0.55 ? { headX: -0.45, headY: sin(t * 0.6) * 0.3, upX: -0.05, aL: -0.6, eL: -0.55, aR: -0.1, eR: -0.25 } : { upX: 0.12, headX: 0.22, headY: sin(t * 0.5) * 0.25, aL: -0.62, eL: -0.55, zL: 0.02, aR: -0.66 + sin(t * 1.3) * 0.08, eR: -0.6, zR: 0 }); },
  maschine: (t) => neu({ upX: 0.1, headX: 0.28, headY: sin(t * 0.6) * 0.15, aL: -0.8 + sin(t * 1.4) * 0.06, eL: -0.7, zL: 0.02, aR: -0.95 + sin(t * 2.1) * 0.12, eR: -0.65 + sin(t * 2.6 + 1) * 0.16, zR: sin(t * 0.8) * 0.1 }),
  ballons(t, A) { const w = A.wink > 0; return neu({ upX: 0, headX: -0.02, headY: sin(t * 0.36) * 0.7, aL: -0.85, eL: -1.35, zL: 0.12, aR: w ? -2.7 : -0.12, eR: w ? -0.35 + sin(t * 9) * 0.35 : -0.25, zR: -0.2 }); },
  angelnS(t, A) { const j = A.zug = Math.max(0, sin(t * 0.2 + 1)) ** 30; return neu({ upX: 0.06 - 0.1 * j, headX: 0.16, headY: sin(t * 0.23) * 0.3, aL: -0.95 - j * 0.2, eL: -0.35, zL: -0.2, aR: -0.55 - j * 0.25, eR: -0.95, zR: -0.02 }); },
});

// ---------------------------------------------------------------- Dinge

const kugel = (r, x, y, z, a = 9, b = 7) => move(new THREE.SphereGeometry(r, a, b), x, y, z);
const reif = (R, r, x, y, z, rx = 0, ry = 0, rz = 0) => move(new THREE.TorusGeometry(R, r, 5, 18), x, y, z, rx, ry, rz);
Object.assign(BAU, {
  zuckerwatte: ['armR', () => mergeGeometries([T(beam([0, -0.28, 0.03], [0, -0.36, 0.26], 0.012), '#f3f1ea'), T(kugel(0.11, 0, -0.38, 0.33), '#f3a9c4'), T(kugel(0.08, 0.05, -0.4, 0.27), '#f7bdd2'), T(kugel(0.075, -0.05, -0.36, 0.4), '#ee97b8')])],
  eistuete: ['armR', () => mergeGeometries([T(move(cyl(0.036, 0.006, 0.13, 9), 0, -0.34, 0.09, Math.PI / 2), '#d9a45c'), T(kugel(0.045, 0, -0.34, 0.17), '#f6ead0'), T(kugel(0.036, 0.012, -0.335, 0.215), '#e889a8')])],
  popcorn: ['armL', () => mergeGeometries([T(move(cyl(0.065, 0.048, 0.15, 8), 0, -0.34, 0.1, Math.PI / 2), '#c8301f'), ...[0, 1, 2, 3].map((i) => T(move(box(0.03, 0.15, 0.006), Math.cos(i * 1.57 + 0.4) * 0.056, -0.34 + Math.sin(i * 1.57 + 0.4) * 0.056, 0.1, Math.PI / 2, 0, i * 1.57 - 1.17), '#f6efdd')), ...[0, 1, 2, 3, 4, 5].map((i) => T(kugel(0.027, Math.cos(i * 1.05) * 0.035, -0.34 + Math.sin(i * 1.05) * 0.035, 0.185, 6, 4), i % 2 ? '#f7e6a8' : '#f2d98a'))])],
  limo: ['armR', () => mergeGeometries([T(move(cyl(0.042, 0.032, 0.13, 10), 0, -0.34, 0.09, Math.PI / 2), '#f4d35e'), T(move(cyl(0.045, 0.045, 0.014, 10), 0, -0.34, 0.16, Math.PI / 2), '#f3f1ea'), T(beam([0.01, -0.34, 0.15], [0.025, -0.32, 0.25], 0.009), '#c8301f')])],
  tasse: ['armR', () => mergeGeometries([T(move(cyl(0.045, 0.03, 0.07, 10), 0, -0.34, 0.07, Math.PI / 2), '#f7f5ee'), T(move(cyl(0.04, 0.04, 0.006, 10), 0, -0.34, 0.107, Math.PI / 2), '#4a2a18'), T(reif(0.022, 0.006, 0.055, -0.34, 0.07, 0, 0, 0), '#f7f5ee')])],
  tablett: ['root', () => mergeGeometries([T(cyl(0.21, 0.19, 0.02, 18), '#b9c2c6'), T(move(cyl(0.05, 0.035, 0.08, 9), -0.08, 0.05, 0.04), '#f7f5ee'), T(move(cyl(0.05, 0.035, 0.08, 9), 0.08, 0.05, 0.05), '#f7f5ee'), T(move(cyl(0.08, 0.08, 0.012, 12), 0.01, 0.017, -0.09), '#f7f5ee'), T(move(cyl(0.055, 0.055, 0.05, 10), 0.01, 0.047, -0.09), '#c98d48')]).translate(0, 1.04, 0.46)],
  zeitung: ['upper', () => mergeGeometries([T(move(box(0.25, 0.36, 0.006), 0.125, 0.16, 0.47, 0.18, 0.22, 0), '#e9e6da'), T(move(box(0.25, 0.36, 0.006), -0.125, 0.16, 0.47, 0.18, -0.22, 0), '#e4e0d2'), T(move(box(0.19, 0.05, 0.004), 0.125, 0.3, 0.5, 0.18, 0.22, 0), '#3a3f44'), T(move(box(0.19, 0.15, 0.004), -0.125, 0.1, 0.476, 0.18, -0.22, 0), '#9aa1a6')])],
  kamera: ['armR', () => mergeGeometries([T(move(box(0.12, 0.05, 0.08), 0.05, -0.36, 0.04), '#23272a'), T(move(cyl(0.03, 0.034, 0.05, 10), 0.05, -0.41, 0.045), '#3a3f44'), T(move(box(0.122, 0.052, 0.02), 0.05, -0.36, 0.075), '#b9c2c6')])],
  ball: ['armR', () => T(kugel(0.042, 0, -0.37, 0.03), '#e8e2d2')],
  klappstuhl: ['root', () => mergeGeometries([T(move(box(0.4, 0.025, 0.36), 0, 0.42, 0), '#2f7f9a'), ...[-0.18, 0.18].flatMap((x) => [T(beam([x, 0, -0.18], [x, 0.42, 0.16], 0.022), '#c9ced0'), T(beam([x, 0, 0.18], [x, 0.42, -0.16], 0.022), '#c9ced0')])])],
  ballons: ['root', () => {
    const g = []; const F = ['#d8362c', '#f4c22e', '#2f7fb8', '#3f9c5a', '#e8739a', '#f07a2a', '#8a5ab0', '#f3f1ea', '#38a8b0']; const hand = [0.3, 1.32, 0.34];
    for (let i = 0; i < 13; i++) { const a = i * 2.4; const r = 0.09 + 0.42 * Math.sqrt(i / 13); const p = [hand[0] + Math.cos(a) * r, 2.75 - r * r * 0.9 + (i % 3) * 0.12, hand[2] + Math.sin(a) * r]; g.push(T(move(new THREE.SphereGeometry(0.17, 10, 8).scale(1, 1.18, 1), ...p), F[i % 9]), T(move(new THREE.ConeGeometry(0.025, 0.05, 6), p[0], p[1] - 0.21, p[2]), F[i % 9]), T(beam(hand, [p[0], p[1] - 0.22, p[2]], 0.005), '#e9e6dc')); }
    return mergeGeometries(g);
  }],
  drehorgel: ['root', () => {
    const z = 0.72; const g = [T(move(box(0.78, 0.6, 0.46), 0, 1.0, z), '#8f2f2a'), T(move(box(0.84, 0.05, 0.52), 0, 0.68, z), '#d8a63c'), T(move(box(0.84, 0.05, 0.52), 0, 1.32, z), '#d8a63c'), T(move(box(0.6, 0.36, 0.02), 0, 0.98, z + 0.235), '#f2e6c4'), T(move(box(0.52, 0.28, 0.02), 0, 0.98, z + 0.24), '#2f6f68'), T(move(box(0.7, 0.05, 0.4), 0, 0.56, z), '#5a3a26')];
    for (let i = 0; i < 9; i++) { const h = 0.2 + 0.16 * Math.sin((i / 8) * Math.PI); g.push(T(move(cyl(0.026, 0.026, h, 8), -0.32 + i * 0.08, 1.35 + h / 2, z + 0.1), '#e3b64c')); }
    for (const s of [-1, 1]) { g.push(T(reif(0.27, 0.025, s * 0.44, 0.3, z, 0, Math.PI / 2, 0), '#23272a'), T(move(cyl(0.05, 0.05, 0.08, 8), s * 0.44, 0.3, z, 0, 0, Math.PI / 2), '#d8a63c')); for (let k = 0; k < 4; k++) { const a = k * 0.785; g.push(T(beam([s * 0.44, 0.3 - Math.sin(a) * 0.26, z - Math.cos(a) * 0.26], [s * 0.44, 0.3 + Math.sin(a) * 0.26, z + Math.cos(a) * 0.26], 0.02), '#c8402f')); } }
    g.push(T(beam([-0.38, 0.3, z], [0.38, 0.3, z], 0.04), '#3a3f44'), T(beam([-0.3, 0.55, z], [-0.3, 0.3, z], 0.04), '#5a3a26'), T(beam([0.3, 0.55, z], [0.3, 0.3, z], 0.04), '#5a3a26'), T(beam([0, 0.55, z + 0.2], [0, 0, z + 0.3], 0.035), '#5a3a26'));
    g.push(T(reif(0.11, 0.016, -0.45, 1.02, 0.52, 0, Math.PI / 2, 0), '#d8a63c'), T(beam([-0.39, 1.02, 0.52], [-0.46, 1.02, 0.52], 0.03), '#d8a63c')); // Kurbelrad
    g.push(T(move(cyl(0.07, 0.055, 0.08, 12), 0.24, 1.385, z - 0.12), '#23272a')); // Hut für die Münzen
    return mergeGeometries(g);
  }],
  staffelei: ['root', () => {
    const z = 0.62; const g = [T(beam([-0.34, 0, z + 0.05], [-0.06, 1.75, z + 0.16], 0.035), '#b98a52'), T(beam([0.34, 0, z + 0.05], [0.06, 1.75, z + 0.16], 0.035), '#b98a52'), T(beam([0, 0, z + 0.7], [0, 1.7, z + 0.17], 0.035), '#b98a52'), T(move(box(0.6, 0.04, 0.09), 0, 0.98, z + 0.06), '#a5774f')];
    const q = (w, h, x, y, c, t = 0) => g.push(T(move(box(w, h, 0.012), x, y, z + 0.075 - t, 0.06), c)); // Leinwand, darauf das Bild
    q(0.74, 0.56, 0, 1.29, '#f3efe2'); q(0.66, 0.3, 0, 1.4, '#9cc7dd', 0.012); q(0.66, 0.1, 0, 1.2, '#3f7f94', 0.012); q(0.66, 0.08, 0, 1.11, '#c79a5c', 0.014);
    g.push(T(reif(0.13, 0.009, 0.08, 1.36, z + 0.05, 0.06), '#f7f5ee')); for (let i = 0; i < 8; i++) g.push(T(kugel(0.016, 0.08 + Math.cos(i * 0.785) * 0.13, 1.36 + Math.sin(i * 0.785) * 0.13, z + 0.046, 6, 4), ['#c8402f', '#e7a62d', '#2f7f9a', '#3f8f63'][i % 4])); q(0.02, 0.14, 0.05, 1.29, '#f7f5ee', 0.02); q(0.02, 0.14, 0.11, 1.29, '#f7f5ee', 0.02);
    return mergeGeometries(g);
  }],
  palette: ['armL', () => mergeGeometries([T(move(new THREE.CylinderGeometry(0.14, 0.14, 0.012, 14).scale(1, 1, 0.75), 0, -0.36, 0.08, Math.PI / 2 - 0.3), '#c79a5c'), ...['#c8402f', '#f4d35e', '#2f7fb8', '#3f8f63', '#f3f1ea'].map((c, i) => T(kugel(0.02, -0.07 + i * 0.035, -0.31 + Math.abs(i - 2) * 0.02, 0.095, 6, 4), c))])],
  pinsel: ['armR', () => mergeGeometries([T(beam([0, -0.3, 0.04], [0, -0.47, 0.08], 0.011), '#c9a062'), T(beam([0, -0.47, 0.08], [0, -0.5, 0.087], 0.016), '#2f7fb8')])],
});

// ---------------------------------------------------------------- Kleidung

const LOOK = () => {
  const { hose, st, haar, m, f } = KLEID;
  const tee = (c) => ({ type: 'tee', color: c, color2: c }); const lang = (c) => ({ type: 'longsleeve', color: c, color2: c }); const ringel = (c, d = '#f3f0e6') => ({ type: 'stripe', color: d, color2: c });
  const CAFE = '#2f6f68';
  return {
    zucker: () => f({ hair: haar('ponytail', '#c9a062'), top: ringel('#d9718a'), extras: { apron: '#f3c3d3', cap: '#d9718a' } }),
    eis: () => m({ skin: '#a86f4a', hair: haar('curly', '#1b120c'), top: ringel('#2f7f9a'), extras: { apron: '#f3f0e6', cap: '#f3f0e6' } }),
    popcorn: () => m({ height: 1.02, hair: haar('messy', '#a5622c'), beard: { style: 'short', color: '#a5622c' }, top: ringel('#b23a2c'), extras: { apron: '#b23a2c', cap: '#f3f0e6' } }),
    limo: () => f({ skin: '#8d5a3a', hair: haar('curly', '#1b120c'), top: tee('#f4d35e'), extras: { apron: '#4c8a4a' } }),
    dosen: () => m({ height: 0.99, hair: haar('short', '#8a8580'), beard: { style: 'full', color: '#9a958e' }, top: { type: 'blouse', color: '#f3f0e6', color2: '#44589c' }, bottom: hose('#2a3340'), extras: { vest: '#8f2f2a' } }),
    treibgut: () => f({ height: 0.94, hair: haar('bun', '#b9b4aa'), top: lang('#3c6f86'), bottom: hose('#4a4338'), extras: { apron: '#e6d9b4' } }),
    kasse: () => f({ skin: '#c98f66', hair: haar('bun', '#5a2f1a'), top: { type: 'blouse', color: '#f3f0e6', color2: '#a83a30' }, bottom: hose('#2a3340') }),
    radwart: () => m({ height: 1.01, hair: haar('short', '#2b1d14'), beard: { style: 'short', color: '#2b1d14' }, top: { type: 'blouse', color: '#f3f0e6', color2: '#f3f0e6' }, bottom: hose('#26303a'), extras: { vest: '#a83a30', cap: '#26303a' } }),
    barista: () => m({ skin: '#8d5a3a', hair: haar('buzz', '#1b120c'), beard: { style: 'short', color: '#1b120c' }, top: { type: 'blouse', color: '#f5f3ec', color2: '#f5f3ec' }, bottom: hose('#23272a'), extras: { apron: CAFE } }),
    theke: () => f({ hair: haar('ponytail', '#5a2f1a'), top: { type: 'blouse', color: '#f5f3ec', color2: '#f5f3ec' }, bottom: hose('#23272a'), extras: { apron: CAFE } }),
    kellner: () => m({ height: 1.03, skin: '#d9a47c', hair: haar('short', '#1b120c'), top: { type: 'blouse', color: '#f5f3ec', color2: '#f5f3ec' }, bottom: hose('#1d2024'), extras: { vest: CAFE } }),
    pianist: () => m({ height: 0.99, hair: haar('short', '#c9c4bb'), top: { type: 'blouse', color: '#f5f3ec', color2: '#23272a' }, bottom: hose('#1d2024'), extras: { vest: '#23272a' } }),
    orgel: () => m({ height: 0.98, skin: '#d1a07c', hair: haar('messy', '#8a8580'), beard: { style: 'full', color: '#b9b4aa' }, top: ringel('#8f2f2a'), bottom: hose('#4a3b2c'), extras: { vest: '#4c5a3a', cap: '#4a3b2c' } }),
    ballon: () => f({ height: 0.96, hair: haar('curly', '#a5342b'), top: ringel('#2f7fb8'), bottom: hose('#c8402f'), extras: { cap: '#f4c22e' } }),
    malerin: () => f({ height: 0.95, hair: haar('bun', '#6b4326'), top: { type: 'blouse', color: '#7fa8c0', color2: '#f3f0e6' }, bottom: hose('#3a4a58'), extras: { apron: '#e6dcc4' } }),
    angler1: () => m({ height: 0.99, skin: '#d1a07c', hair: haar('short', '#77716a'), top: { type: 'fieldjacket', color: '#c9c2ae', jacket: '#5f6b4a', jacketDark: '#454f36' }, bottom: hose('#5c4f3a'), extras: { cap: '#6f6a4c' } }),
    angler2: () => m({ height: 1.01, skin: '#8d5a3a', hair: haar('bald', '#1a120c'), beard: { style: 'full', color: '#3a3430' }, top: { type: 'hoodie', color: '#c9a23a', color2: '#c9a23a' }, bottom: hose('#2f3d4c') }),
    angler3: () => f({ height: 0.95, hair: haar('ponytail', '#77716a'), top: { type: 'fieldjacket', color: '#d8d2c0', jacket: '#3c5a70', jacketDark: '#2c4454' }, bottom: hose('#4a4338'), extras: { cap: '#c8402f' } }),
    jogger: () => m({ height: 1.0, skin: '#a86f4a', hair: haar('buzz', '#1b120c'), top: tee('#2f9c8c'), bottom: hose('#22262c'), shoes: { ...st('#f1eee4'), sole: '#f07a2a' } }),
  };
};

// ---------------------------------------------------------------- Plätze

const budenVon = 10; const budenBis = 23;
const B = (art, u, w) => { const [cx, cv] = BUDEN.find((b) => b[2] === art); const d = cv < 0 ? 1 : -1; return { x: cx + d * u, z: Z + cv + d * w, vor: d > 0 ? N : S, zu: d > 0 ? S : N }; };
/** Verkäufer in der Bude (hinter der Theke) */
const verkauf = (art, wer, u = 0) => { const p = B(art, u, 0.9); return { x: p.x, z: p.z, h: p.vor, y: Y + 0.14, bleibt: 1, hell: 1, wer, fn: 'verkauf', von: budenVon, bis: budenBis, nass: 1, wichtig: 1, gruss: 1 }; };
/** Kunde vor der Theke */
const kunde = (art, u, o, w = 2.35) => { const p = B(art, u, w); return { x: p.x, z: p.z, h: p.zu + (o.dreh || 0), von: 10.5, bis: 22.5, ...o }; };
const RUND = (v, a) => ({ x: 698 + Math.cos(a) * 1.02, z: Z + v + Math.sin(a) * 1.02, h: Math.atan2(Math.cos(a), Math.sin(a)), art: 'sit' });
const weg = (punkte, o = {}) => ({ art: 'work', weg: punkte.map(([x, v, p]) => (p ? [x, Z + v, p] : [x, Z + v])), v: 0.95, von: 9, bis: 22.5, ...o });

const ORTE = [
  // Buden
  verkauf(0, 'zucker', -0.5), verkauf(1, 'eis', 0.3), verkauf(2, 'popcorn', 0.4), verkauf(3, 'limo', -0.3), verkauf(4, 'dosen', -1.5), verkauf(5, 'treibgut', 0.2),
  kunde(0, 1.15, { fn: 'essen', ding: ['zuckerwatte'], dreh: 0.7 }), kunde(1, -1.2, { fn: 'essen', ding: ['eistuete'], dreh: -0.6 }), kunde(1, 1.15, { fn: 'plaudern', dreh: 0 }),
  kunde(4, 0.5, { fn: 'werfen', ding: ['ball'], id: 'werfer', wichtig: 1 }, 3.5), kunde(4, -0.7, { fn: 'schauen', dreh: -0.25 }, 3.7), kunde(5, -0.9, { fn: 'lehnen', dreh: 0.1 }, 2.4),
  { x: 693.62, z: Z - 9.6, h: O, fn: 'essen', ding: ['popcorn'], von: 11, bis: 22.5 }, { x: 694.98, z: Z - 9.6, h: W, fn: 'kaffee', ding: ['limo'], von: 11, bis: 22.5 },
  { x: 702.38, z: Z + 9.6, h: W, fn: 'kaffee', ding: ['limo'], von: 12, bis: 21.5 },
  { ...RUND(-5.7, 1.9), fn: 'essen', ding: ['eistuete'], von: 11, bis: 22 }, { ...RUND(-5.7, 1.1), fn: 'plaudern', von: 11, bis: 22 }, { ...RUND(5.7, -1.4), fn: 'zeitung', ding: ['zeitung'], von: 9, bis: 18 },
  // Fotowand
  { x: 709.55, z: Z - 8.6, h: W, fn: 'modell', von: 11, bis: 21 }, { x: 706.6, z: Z - 8.3, h: O + 0.09, fn: 'foto', ding: ['kamera'], von: 11, bis: 21 },
  // Steg: Drehorgel, Luftballons, Malerin mit Blick aufs Rad
  { x: 678.6, z: Z - 5.35, h: N, wer: 'orgel', fn: 'orgel', ding: ['drehorgel'], von: 10, bis: 20.5, wichtig: 1, gruss: 1, id: 'orgel' }, { x: 676.6, z: Z - 2.9, h: O + 0.85, fn: 'plaudern', von: 11, bis: 20 },
  { x: 655.4, z: Z + 4.7, h: S - 0.4, wer: 'ballon', fn: 'ballons', ding: ['ballons'], von: 10, bis: 21, wichtig: 1, gruss: 1, id: 'ballon' },
  { x: 752.4, z: Z - 12.6, h: O - 0.35, wer: 'malerin', fn: 'malen', ding: ['staffelei', 'palette', 'pinsel'], von: 9, bis: 18.5, wichtig: 1 },
  // Riesenrad: Kasse, Aufsicht, Warteschlange, Zuschauer
  { x: X - 13.5, z: Z - 6.4, h: W, bleibt: 1, hell: 1, wer: 'kasse', fn: 'verkauf', von: 9.5, bis: 23.5, nass: 1, wichtig: 1, gruss: 1 }, { x: X - 14.55, z: Z - 6.4, h: O, fn: 'plaudern', von: 10, bis: 23 }, { x: X - 15.5, z: Z - 6.7, h: O - 0.1, von: 11, bis: 22 },
  { x: X - 3.75, z: Z + 2.72, h: N, y: DECK, bleibt: 1, wer: 'radwart', fn: 'bedienen', von: 9.5, bis: 23.5, nass: 1, wichtig: 1, gruss: 1 },
  { x: X - 9.5, z: Z + 3.8, h: O, fn: 'hoch', von: 10, bis: 23 }, { x: X - 10.45, z: Z + 3.7, h: O + 0.2, fn: 'plaudern', von: 11, bis: 22.5 }, { x: X - 11.35, z: Z + 3.85, h: O - 0.2, fn: 'schauen', von: 11, bis: 22.5 },
  { x: X - 15.2, z: Z + 9.2, h: O + 0.3, fn: 'hoch', von: 10, bis: 22.5 }, { x: X - 14.7, z: Z + 10.2, h: O + 0.45, fn: 'foto', ding: ['kamera'], von: 10, bis: 22 },
  // Geländer am Kopf
  { x: 789.6, z: Z + 29.5, h: N, fn: 'lehnen', von: 8, bis: 22.5 }, { x: 790.45, z: Z + 29.5, h: N + 0.15, fn: 'lehnen', von: 9, bis: 22.5 }, { x: 773.6, z: Z - 29.5, h: S, fn: 'lehnen', von: 9, bis: 22 },
  // Angelsteg
  { x: 773.2, z: Z - 35.55, h: S, y: PIER.angel.y, bleibt: 1, wer: 'angler1', fn: 'angeln', ding: ['angel', 'eimer'], von: 5, bis: 22, wichtig: 1 },
  { x: 782.4, z: Z - 35.35, h: S, y: PIER.angel.y, bleibt: 1, art: 'sit', wer: 'angler2', fn: 'angelnS', ding: ['angel', 'eimer', 'klappstuhl'], von: 6, bis: 23, wichtig: 1 },
  { x: 791.6, z: Z - 35.55, h: S + 0.12, y: PIER.angel.y, bleibt: 1, wer: 'angler3', fn: 'angeln', ding: ['angel', 'eimer'], von: 7, bis: 20 },
  // Café: Theke, Kaffeemaschine, Bedienung, Klavier, Gäste am Tresen
  { x: 793.5, z: Z - 6.1, h: N, bleibt: 1, drin: 1, wer: 'theke', fn: 'verkauf', von: 7.5, bis: 22.5, nass: 1, wichtig: 1, gruss: 1 }, { x: 794.05, z: Z - 7.85, h: S, bleibt: 1, drin: 1, wer: 'barista', fn: 'maschine', von: 7.5, bis: 22.5, nass: 1, wichtig: 1 },
  weg([[800.6, -4.1, 6], [800.6, -0.5], [803.7, 0], [806.5, 0.3], [806.5, 3.6, 4], [806.5, 6.6, 3]], { traegt: 'tablett', wer: 'kellner', v: 1.15, von: 8, bis: 22, wichtig: 1 }),
  { x: 790.75, z: Z - 2.75, h: W, y: Y + 0.04, bleibt: 1, drin: 1, art: 'sit', wer: 'pianist', fn: 'klavier', von: 14, bis: 22, nass: 1, wichtig: 1, id: 'klavier' },
  { x: 794.68, z: Z - 4.45, h: S, y: Y + 0.29, drin: 1, art: 'sit', fn: 'kaffee', ding: ['tasse'], von: 8, bis: 22, nass: 1 },
  // Spaziergänger: über den Steg, um den Kopf, über die Terrasse, Jogger
  weg([[628, 3.4], [652, 3.7], [681, 3.9], [687.6, 8.0, 7], [698, 7.9, 8], [708.4, 7.2], [714, 3.9], [746, 3.9], [752, 9.5], [757, 15.5, 7]]),
  weg([[746.5, -3.9], [714, -3.9], [708, -6.9], [704.6, -7.9, 7], [698.2, -7.8, 7], [690.2, -7.7, 6], [684.4, -5.2], [674, -2.6], [650, -3.7], [630, -3.4]], { v: 0.85, id: 'paar' }),
  weg([[752, -16], [760, -25.7], [775, -25.9, 8], [797, -25.6], [804.6, -18.6, 6], [806.5, -11.4]]),
  weg([[806.5, -12.5], [806.5, -8.6], [806.5, -0.2, 6], [806.5, 8.6], [806.5, 12.4], [803.9, 18.4], [796.8, 25.6], [775.6, 25.8, 9], [760, 25.2], [752.4, 16]], { v: 0.8, bis: 21.5 }),
  weg([[752, 7.8], [761, 14.9], [786, 15, 8], [786.6, 3.2, 5], [786.6, -4.2], [784, -14.9], [761, -14.8, 4], [752, -7.8]], { v: 1.0 }),
  weg([[626, -2.4], [684, -2.4], [748, -2.4], [755, -14], [761, -26.4], [797, -26.5], [805.4, -18.8]], { v: 2.8, wer: 'jogger', von: 6, bis: 20 }),
];

/** Gäste an den Tischen: je Tisch ein bis drei Plätze */
function gaeste(stuehle) {
  const tische = new Map(); for (const s of stuehle) { if (!tische.has(s.tisch)) tische.set(s.tisch, []); tische.get(s.tisch).push(s); }
  const L = [...tische.values()].filter((t) => t.length > 1); const drin = L.filter((t) => t[0].x < PIER.cafe.x1); const draus = L.filter((t) => t[0].x >= PIER.cafe.x1);
  const misch = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const out = []; const platz = (s, o) => out.push({ x: s.x, z: s.z, h: s.h, art: 'sit', ...o });
  const tisch = (t, o, k) => { if (k % 3 === 2) platz(t[0], { fn: 'zeitung', ding: ['zeitung'], ...o }); else { platz(t[0], { fn: 'plaudern', ...o }); platz(t[1], { fn: 'kaffee', ding: ['tasse'], ...o }); if (t[2] && k % 2) platz(t[2], { fn: 'essen', ding: ['eistuete'], ...o }); } };
  misch(drin).slice(0, 3).forEach((t, k) => tisch(t, { drin: 1, nass: 1, von: 8 + k, bis: 22 - k * 0.5 }, k));
  misch(draus).slice(0, 5).forEach((t, k) => tisch(t, { von: 9 + k * 0.5, bis: 22 - k * 0.7 }, k));
  return out;
}

const _p = new THREE.Vector3();

export class StegLeben extends Ortsleben {
  constructor(teile) {
    const steg = teile.world.liveSpots.steg || { stuehle: [], moewen: [] };
    super(teile, { orte: [...ORTE, ...gaeste(steg.stuehle)], look: LOOK, Y });
    // Begleitung: geht neben der ersten Person des Paars her
    this.paar = this.orte.find((o) => o.id === 'paar');
    this.freund = { ...this.paar, id: 'freund', weg: null, x: 0, z: 0, npc: null, dinge: [], sperre: 0, dabei: true };
    this.werfer = this.orte.find((o) => o.id === 'werfer');
    this.klavier = this.orte.find((o) => o.id === 'klavier'); this.orgel = this.orte.find((o) => o.id === 'orgel');
    const ziel = B(4, 0.2, -0.7); this.ziel = new THREE.Vector3(ziel.x, Y + 1.5, ziel.z);
    this.ball = new THREE.Mesh(new THREE.SphereGeometry(0.042, 8, 6), new THREE.MeshStandardMaterial({ color: '#e8e2d2', roughness: 0.7 })); this.ball.visible = false; this.scene.add(this.ball);
    this.gondeln = new Fahrgaeste({ scene: this.scene, npcs: this.npcs, rad: teile.rad });
    const h = (v, b) => this.dayNight.hour > v && this.dayNight.hour < b;
    this.stoer = [];
    this.moewen = new Moewen(this.scene, steg.moewen, [X, Z]);
    this.moewen.onFlug = (x, y, z) => { this.ambience.laut?.('fluegel', x, y, z, 45); if (Math.random() < 0.6) this.ambience.laut?.('moewe', x, y, z, 90); };
    this.ambience.spots.push(
      { x: 698, y: Y + 1.5, z: Z, r: 44, f: 480, q: 0.7, am: 0.6, hz: 3.1, v: 0.5, on: () => this.da && h(10, 23) },       // Budenplatz
      { x: 796, y: Y + 1.5, z: Z, r: 24, f: 420, q: 0.8, am: 0.55, hz: 3.6, v: 0.55, on: () => this.da && h(8, 22.5) },     // Café
      { x: X + 4.9, y: Y + 2, z: Z, r: 30, f: 120, q: 2.0, am: 0.2, hz: 8, v: 0.42, on: () => !teile.rad?.halt },             // Antrieb
    );
    this.ambience.musik.push(
      { art: 'orgel', x: 678.6, y: Y + 1.3, z: Z - 4.6, r: 58, v: 1, on: () => this.orgel.npc?.state === 'act' },
      { art: 'klavier', x: 790, y: Y + 1, z: Z - 2.75, r: 26, v: 1, raum: [PIER.cafe.x0, PIER.cafe.x1, Z - 9, Z + 9], on: () => this.klavier.npc?.state === 'act' },
    );
    this.klirr = 3; this.licht = { value: 0 }; this.stoff = figurenStoff(this.licht);
  }

  /** Wer im Licht der Buden oder des Cafés steht, leuchtet abends mit auf (und wirft unterm Dach keinen Schatten) */
  besetze(o) { super.besetze(o); if (o.drin || o.hell) { const m = o.npc.obj; m.material = this.stoff; m.castShadow = false; } }

  raeume(o, gehen) { const n = o.npc; super.raeume(o, gehen); if (n && !gehen) { n.obj.material = SHARED_MATERIAL; n.obj.castShadow = true; } }

  abstand(p) { return Math.hypot(Math.max(PIER.x0 - p.x, 0, p.x - PIER.x1), Math.max(0, Math.abs(p.z - Z) - 30)); }

  update(dt) {
    const pp = this.player.position; const cam = this.camera; const c = cam.position;
    const d = this.abstand(c); const nah = d < 90 && c.y < 130 && !this.world.rooms.inside?.detached;
    this.t += dt;
    if (nah !== this.da) {
      this.da = nah; this.neu = 0;
      if (!nah) { for (const o of this.orte) if (o.npc) this.raeume(o, true); if (this.freund.npc) this.raeume(this.freund, true); this.ball.visible = false; }
    }
    const nacht = this.dayNight.night ?? 0; const regen = this.npcs.acts.rain || 0;
    this.licht.value = Math.max(roomLight(), nacht * 0.34);
    this.gondeln.rad?.vor(dt); // erst drehen, dann die Fahrgäste hineinsetzen
    this.gondeln.update(this.dayNight.hour, regen, c, d);
    const st = this.stoer; st.length = 0;
    const own = this.carCtl.driving ? this.carCtl.car : null;
    if (own) st.push({ x: own.x, y: own.y || pp.y, z: own.z, r: 9 }); else st.push({ x: pp.x, y: pp.y, z: pp.z, r: this.player.velocity.lengthSq() > 16 ? 5.5 : 3.2 });
    this.moewen.update(dt, c, st, nacht, regen);
    if (d < 260) this.vorbau();
    if (!nah) return;
    this.neu += dt; this.tick -= dt;
    if (this.tick <= 0) { this.tick = 0.5; this.plaetze(pp, cam); }
    this.figuren(dt, pp);
    this.begleiten(dt);
    if (own && d < 5) this.ausweichen(own);
    this.wurf(dt);
    this.klirr -= dt;
    if (this.klirr <= 0) { this.klirr = rnd(3, 9); if (this.dayNight.hour > 8 && this.dayNight.hour < 22.5) this.ambience.laut?.('tasse', rnd(791, 809), Y + 1, Z + rnd(-7, 7), 26, rnd(0.4, 1)); }
  }

  /** je Bild und Figur: auf dem Steg bleiben, Gäste im Café nur in der Nähe zeichnen, Ballons schwanken, um stehende Autos herumgehen */
  mit(o, n) {
    const c = this.camera.position; const p = n.obj.position;
    if (n.state !== 'act' && n.state !== 'rag' && !n.dead && o.y > 1.5 && p.y > 0.5 && p.x > PIER.x0 + 2) { // auf der Flucht nicht durchs Geländer
      const b = breite(p.x) - 0.55; if (Math.abs(p.z - Z) > b) p.z = Z + Math.sign(p.z - Z) * b; if (p.x > PIER.x1 - 0.7) p.x = PIER.x1 - 0.7;
    }
    if (o.drin) n.obj.visible = Math.hypot(c.x - p.x, c.z - p.z) < SICHT;
    if (o.id === 'ballon' && o.dinge.length) { const b = o.dinge[0].m; b.rotation.x = sin(this.t * 0.9) * 0.02; b.rotation.z = sin(this.t * 0.7 + 1) * 0.025; }
    if (o.weg && n.state === 'act') for (const q of this.traffic.cars) if (q.active && q.x > 610 && Math.abs(q.x - p.x) < 5 && Math.abs(q.z - p.z) < 5) this.herum(n, q);
  }

  /** Ein Auto steht im Weg: herausschieben und seitlich daran entlang */
  herum(n, q) {
    const p = n.obj.position; const x = p.x; const z = p.z;
    if (!this.traffic.pushOut(q, p, 0.36)) return;
    const dx = p.x - x; const dz = p.z - z; const l = Math.hypot(dx, dz) || 1; const s = (n.umweg ||= Math.random() < 0.5 ? -1 : 1);
    const ex = p.x - (dz / l) * s * 0.022; const ez = p.z + (dx / l) * s * 0.022;
    if (stegAt(ex, ez) !== null && Math.abs(ez - Z) < breite(ex) - 0.5) { p.x = ex; p.z = ez; } else n.umweg = -s;
  }

  /** Zweite Person eines Paars: Ziel ist immer der Platz neben der ersten */
  begleiten(dt) {
    const F = this.freund; const L = this.paar.npc; const n = F.npc;
    if (!L || L.gone || L.dead) { if (n && (!this.camera || this.verborgen(n.obj.position.x, Y, n.obj.position.z))) this.raeume(F, true); return; }
    const q = L.obj.position; const a = L.heading; const sx = cos(a) * 0.72; const sz = -sin(a) * 0.72;
    if (!n) {
      if (this.neu > 1.5 && !this.verborgen(q.x, Y, q.z)) return;
      F.x = q.x + sx; F.z = q.z + sz; F.h = a; F.weg = null; F.art = 'work'; this.besetze(F); F.akt = F.npc.act; Object.assign(F.akt, { path: [[F.x, F.z], [F.x, F.z]], free: true }); return;
    }
    if (n.gone || n.dead) { this.raeume(F, false); return; }
    if (n.state !== 'act') { if (n.state === 'idle' && L.state === 'act') { n.state = 'act'; n.act = F.akt; n.panic = false; } return; }
    const A = n.act; const v = L.curSpeed; const vor = v > 0.2 ? 0.7 : 0;
    const tx = q.x + sx + sin(a) * vor; const tz = q.z + sz + cos(a) * vor; A.path[1][0] = tx; A.path[1][1] = tz;
    const rest = Math.hypot(tx - n.obj.position.x, tz - n.obj.position.z);
    A.i = 1; A.back = false; A.pause = 0; A.v = clamp(v + (rest - vor) * 1.2, 0, 2.6);
    if (v < 0.2 && rest < 0.35) { let w = a - 0.6 - n.heading; w = Math.atan2(sin(w), cos(w)); n.heading += w * Math.min(1, dt * 3); }
  }

  /** Kann man von p aus in Richtung w weit genug laufen? (Geländer, Buden, Bänke) */
  frei(p, w, l) {
    for (const k of [0.45, 1]) {
      const x = p.x + sin(w) * l * k; const z = p.z + cos(w) * l * k;
      if (stegAt(x, z) === null || Math.abs(z - Z) > breite(x) - 0.45) return false;
      _p.set(x, p.y + 0.3, z); this.world.resolveCollisions(_p, 0.3, 1.5); if (Math.hypot(_p.x - x, _p.z - z) > 0.25) return false;
    }
    return true;
  }

  /** Vor dem Auto des Spielers springen alle rechtzeitig zur Seite */
  ausweichen(c) {
    const v = c.speed; const sp = Math.hypot(v, c.slip || 0); if (sp < 1.5) return;
    const r = v < 0 ? -1 : 1; const fx = sin(c.heading) * r; const fz = cos(c.heading) * r; const weit = 4 + sp * 1.4; const kurs = Math.atan2(fx, fz);
    for (const o of [...this.orte, this.freund]) {
      const n = o.npc; if (!n) continue;
      for (const q of o.dinge) if (q.fest && q.m.visible && Math.hypot(q.m.position.x + sin(q.m.rotation.y) * 0.6 - c.x, q.m.position.z + cos(q.m.rotation.y) * 0.6 - c.z) < 1.9 && Math.abs(q.m.position.y - (c.y || Y)) < 1.5) { q.m.visible = false; this.ambience.laut?.('scheppern', q.m.position.x, Y + 0.6, q.m.position.z, 60, 0.7); }
      if (o.bleibt || o.drin || n.state === 'rag' || n.dead || n.sprung > this.t) continue;
      const p = n.obj.position; const dx = p.x - c.x; const dz = p.z - c.z; const vor = dx * fx + dz * fz; if (vor < 0 || vor > weit) continue;
      const seit = dx * fz - dz * fx; if (Math.abs(seit) > 2.15 || Math.abs(p.y - (c.y || Y)) > 2) continue; // Querabstand zur Fahrspur
      // kürzester freier Weg aus der Spur: quer, schräg nach vorn oder schräg zurück, notfalls auf die andere Seite
      let best = null; let bw = Infinity;
      for (const s of [1, -1]) for (const e of [1.57, 1.05, 2.1, 0.6]) {
        const w = kurs + s * e; const quer = 2.5 - s * seit; const l = quer / sin(e); const zeit = l / 4.6; if (quer < 0) continue;
        const preis = l + (zeit > vor / sp ? 6 : 0) + (this.frei(p, w, l) ? 0 : 20); if (preis < bw) { bw = preis; best = [w, zeit]; }
      }
      if (!best) continue; const [w, zeit] = best; const hx = sin(w); const hz = cos(w);
      n.state = 'flee'; n.act = null; n.via = null; n.panic = true; n.timer = zeit + 0.25; n.fromX = p.x - hx * 6; n.fromZ = p.z - hz * 6;
      n.heading = w; n.curSpeed = 3.9; n.rig.lookYaw = 0; n.sprung = this.t + n.timer; o.kurz = true;
    }
  }

  /** Dosenwerfen: Ball fliegt, Dosen scheppern */
  wurf(dt) {
    const n = this.werfer.npc; const A = n?.state === 'act' ? n.act : null; const b = this.ball; const hand = this.werfer.dinge.find((d) => d.name === 'ball')?.m;
    if (hand && A) hand.visible = !A.wurf;
    if (A?.wurf && !this.fliegt && !this.geworfen) { this.geworfen = true; this.fliegt = 1e-4; const h = n.heading; (this.start ||= new THREE.Vector3()).set(n.obj.position.x + sin(h) * 0.55, Y + 1.62, n.obj.position.z + cos(h) * 0.55); this.treffer = Math.random() < 0.75; }
    if (!A?.wurf) this.geworfen = false;
    if (!this.fliegt) return;
    this.fliegt += dt / 0.36; const k = Math.min(1, this.fliegt); b.visible = true; b.position.lerpVectors(this.start, this.ziel, k); b.position.y += sin(k * Math.PI) * 0.16;
    if (k >= 1) { this.fliegt = 0; b.visible = false; this.ambience.laut?.(this.treffer ? 'dosen' : 'platsch', this.ziel.x, this.ziel.y, this.ziel.z, 34, this.treffer ? 1 : 0.2); }
  }
}
