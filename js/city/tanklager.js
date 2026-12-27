import { polyCollider } from '../polybox.js';
import { rgb } from './builder.js';
import { wagenKit } from './fahrzeuge.js';
import { FARBE } from './hafenteile.js';

// Tanklager südlich der Einfahrt: Schutzwall mit Übersteigtreppe, zwei große Tanks (einer mit Wendeltreppe bis
// aufs Dach und Steg zum zweiten), zwei schmale und zwei liegende Tanks, Pumpen, dazu eine Rohrbrücke über den
// Südweg und durch den Containerhafen bis zur Verladestelle an der Kante. Ein Tanklaster wartet auf seinem Platz.

const TAU = Math.PI * 2;
const WALL = [520.4, 456, 544.5, 499.6];              // Schutzwall x0, z0, x1, z1
export const TANK = { x: 529, z: 465.6, r: 6.8, h: 11.4 }; // Tank mit Wendeltreppe
const T2 = { x: 529, z: 482.8, r: 6.8, h: 11.4 };
const BR = { z: 467.6, h: 6.3, x0: 543.8, x1: 602.2 }; // Rohrbrücke

export function buildTanks(kit, T, S, Y) {
  const { B, colliders, tone, rnd, live } = kit;
  const NAH = { key: 'hDH' }; const CREME = rgb('#e2ddcd'); const HELL = rgb('#cfd6d4'); const ROT = rgb('#c45f42'); const PETROL = rgb('#2d6a78'); const GRAU = rgb('#8f999c');
  const hit = (x0, x1, z0, z1, y0, y1, e = {}) => colliders.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Math.min(z0, z1), maxZ: Math.max(z0, z1), minY: Y + y0, maxY: Y + y1, cam: false, ...e });
  const box = (x, z, w, d, y0, y1, c, name = 'stahl', e = {}) => T.block(name, x, z, 1, 0, w, d, Y + y0, Y + y1, c, { bottom: true, ...e });
  const rohr = (P, r, c, e = {}) => { for (let i = 0; i + 1 < P.length; i++) { const a = P[i]; const b = P[i + 1]; B.at((a[0] + b[0]) / 2, (a[2] + b[2]) / 2); T.pipe('stahl', [a[0], Y + a[1], a[2]], [b[0], Y + b[1], b[2]], r, 9, c, { ends: i > 0, ...e }); if (i) kugel(a, r * 1.06, c); } };
  /** Bogenstück: kleine Kugel verdeckt den Knick */
  const kugel = (p, r, c) => T.drum('stahl', p[0], p[2], [[0, Y + p[1] - r], [r * 0.75, Y + p[1] - r * 0.66], [r, Y + p[1]], [r * 0.75, Y + p[1] + r * 0.66], [0, Y + p[1] + r]], 9, c);
  const flansch = (p, d, r, c = GRAU) => T.pipe('stahl', [p[0] - d[0] * 0.05, Y + p[1] - d[1] * 0.05, p[2] - d[2] * 0.05], [p[0] + d[0] * 0.05, Y + p[1] + d[1] * 0.05, p[2] + d[2] * 0.05], r * 1.7, 12, c, { ends: true, key: 'hDH' });
  /** Absperrschieber mit Handrad */
  const ventil = (p, d, r) => { B.at(p[0], p[2]); flansch([p[0] - d[0] * 0.2, p[1], p[2] - d[2] * 0.2], d, r); flansch([p[0] + d[0] * 0.2, p[1], p[2] + d[2] * 0.2], d, r); T.block('stahl', p[0], p[2], 1, 0, r * 2.6, r * 2.6, Y + p[1] - r * 1.2, Y + p[1] + r * 1.6, FARBE.rot, { bottom: true, key: 'hDH' }); T.pipe('stahl', [p[0], Y + p[1] + r, p[2]], [p[0], Y + p[1] + r + 0.42, p[2]], 0.025, 5, GRAU, NAH); T.ring('stahl', [p[0], Y + p[1] + r + 0.42, p[2]], [0, 1, 0], 0.19, 0.02, 14, 5, FARBE.rot); };

  // ---------------------------------------------------------- Schutzwall und Boden
  {
    const [x0, z0, x1, z1] = WALL; const h = 0.95; const C = tone(FARBE.beton, 0.94);
    const lauf = (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az); const n = Math.ceil(l / 6); for (let i = 0; i < n; i++) { const p = [ax + ((bx - ax) * (i + 0.5)) / n, az + ((bz - az) * (i + 0.5)) / n]; B.at(...p); const u = [(bx - ax) / l, (bz - az) / l]; T.block('beton', p[0], p[1], u[0], u[1], l / n - 0.03, 0.26, Y - 0.5, Y + h - 0.12, tone(C, rnd(0.93, 1.05))); T.block('beton', p[0], p[1], u[0], u[1], l / n - 0.03, 0.38, Y + h - 0.12, Y + h, FARBE.kante); } hit(Math.min(ax, bx) - 0.16, Math.max(ax, bx) + 0.16, Math.min(az, bz) - 0.16, Math.max(az, bz) + 0.16, -1, h); };
    lauf(x0, z0, x1, z0); lauf(x1, z0, x1, z1); lauf(x1, z1, x0, z1); lauf(x0, z1, x0, z0);
    for (let x = x0 + 0.13; x < x1 - 0.2; x += 6) for (let z = z0 + 0.13; z < z1 - 0.2; z += 6) { const a = Math.min(x + 6, x1 - 0.13); const b = Math.min(z + 6, z1 - 0.13); B.at(x + 3, z + 3); T.flat('beton', [[x, z], [a, z], [a, b], [x, b]], Y + 0.02, tone(C, 0.86), { key: 'hB' }); }
    for (let i = 0; i < 9; i++) { const w = rnd(0.7, 2.4); const x = rnd(x0 + 2, x1 - 2); const z = rnd(z0 + 2, z1 - 2); B.at(x, z); T.decal(`oel${i % 3}`, [x, Y + 0.035, z], [1, 0, 0], [0, 0, -1], w, w); }
    // Gelbschwarze Ecken, Schilder zur Zufahrt
    for (const [x, z] of [[x1, z0], [x1, z1]]) { B.at(x, z); T.block('streif', x, z, 1, 0, 0.42, 0.42, Y, Y + h + 0.02, [1, 1, 1]); }
    B.at(x1, 460); const sx = x1 + 0.215; for (const z of [459.2, 486]) T.decal('feuer', [sx - 0.07, Y + 0.44, z], [0, 0, -1], [0, 1, 0], 0.66, 0.66);
    for (const z of [457.6, 460.6]) T.pipe('stahl', [x1, Y + h, z], [x1, Y + 2.7, z], 0.05, 7, FARBE.zink); T.block('stahl', x1, 459.1, 0, 1, 3.3, 0.05, Y + 1.72, Y + 2.72, FARBE.zink); T.decal('tanklager', [x1 + 0.035, Y + 2.22, 459.1], [0, 0, -1], [0, 1, 0], 3.16, 0.95); T.decal('tanklager', [x1 - 0.035, Y + 2.22, 459.1], [0, 0, 1], [0, 1, 0], 3.16, 0.95);
  }
  // Übersteigtreppe
  { const z = 465.2; const x = WALL[2]; const y1 = Y + 1.2; S.plate([x - 0.6, z - 0.55, x + 0.6, z + 0.55], y1, { zu: 'ns' }); S.flight(z - 0.55, z + 0.55, x + 2.0, x + 0.6, Y + 0.02, y1, { quer: true }); S.flight(z - 0.55, z + 0.55, x - 2.0, x - 0.6, Y + 0.02, y1, { quer: true }); }

  // ---------------------------------------------------------- Stehende Tanks
  const N = 36;
  /** Tank mit Schweißnähten, Dachkegel, Band in einer Farbe und Nummer */
  const tank = ({ x, z, r, h }, c, band, nr, seg = N) => {
    B.at(x, z); T.drum('beton', x, z, [[r + 0.35, Y], [r + 0.35, Y + 0.16], [r, Y + 0.18]], seg, tone(FARBE.beton, 0.85));
    const m = h * 0.62; T.drum('rumpf', x, z, [[r, Y + 0.16], [r, Y + m]], seg, c); T.drum('stahl', x, z, [[r + 0.004, Y + m], [r + 0.004, Y + m + h * 0.11]], seg, band); T.drum('rumpf', x, z, [[r, Y + m + h * 0.11], [r, Y + h]], seg, c);
    for (let k = 1; k < 6; k++) T.drum('stahl', x, z, [[r + 0.012, Y + (h * k) / 6 - 0.02], [r + 0.012, Y + (h * k) / 6 + 0.02]], seg, tone(c, 0.84), NAH);
    T.drum('stahl', x, z, [[r, Y + h - 0.16], [r + 0.09, Y + h - 0.16], [r + 0.09, Y + h + 0.012], [r * 0.5, Y + h + r * 0.045], [0, Y + h + r * 0.09]], seg, tone(c, 0.95));
    colliders.push(polyCollider(Array.from({ length: 24 }, (_, i) => [x + (Math.cos((i / 24) * TAU) * r) / Math.cos(Math.PI / 24), z + (Math.sin((i / 24) * TAU) * r) / Math.cos(Math.PI / 24)]), Y - 1, Y + h + 0.02, { cam: true }));
    const dach = (px, pz) => { const q = Math.hypot(px - x, pz - z); return q > r ? null : Y + h + r * 0.09 * (1 - q / r); };
    colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: Y + h - 0.2, maxY: Y + h + r * 0.09, solid: false, cam: false, roof: dach });
    // Rost- und Schmutzfahnen, Nummer nach Osten und Süden
    for (let i = 0; i < Math.round(r * 1.6); i++) { const a = rnd(0, TAU); const w = rnd(0.25, 0.6); const l = rnd(1.2, 3.4); T.decal('rostfahne', [x + Math.cos(a) * (r + 0.03), Y + h - 0.2 - l / 2, z + Math.sin(a) * (r + 0.03)], [Math.sin(a), 0, -Math.cos(a)], [0, 1, 0], w, l); }
    for (const a of [0, Math.PI / 2, -Math.PI * 0.62]) { const s = Math.min(2.1, r * 0.62); T.number(nr, [x + Math.cos(a) * (r + 0.09), Y + h * 0.42, z + Math.sin(a) * (r + 0.09)], [Math.sin(a), 0, -Math.cos(a)], [0, 1, 0], s, [0.16, 0.2, 0.22]); }
  };
  tank(TANK, CREME, PETROL, 1); tank(T2, CREME, ROT, 2);
  const T3 = { x: 540, z: 460.4, r: 2.6, h: 8.6 }; const T4 = { x: 540, z: 474.2, r: 2.6, h: 8.6 }; tank(T3, HELL, FARBE.gelb, 3, 24); tank(T4, ROT, CREME, 4, 24);
  for (const t of [TANK, T2, T3, T4]) { // Mannloch, Entlüftung, Dachluke
    B.at(t.x, t.z); const k = t === TANK ? 2.3 : 1.1; const c = Math.cos(k); const s = Math.sin(k); T.pipe('stahl', [t.x + c * (t.r - 0.1), Y + 0.95, t.z + s * (t.r - 0.1)], [t.x + c * (t.r + 0.16), Y + 0.95, t.z + s * (t.r + 0.16)], 0.36, 16, GRAU, { ends: true, key: 'hDH' }); T.pipe('stahl', [t.x + c * (t.r + 0.16), Y + 0.95, t.z + s * (t.r + 0.16)], [t.x + c * (t.r + 0.21), Y + 0.95, t.z + s * (t.r + 0.21)], 0.44, 16, tone(GRAU, 0.85), { ends: true, key: 'hDH' });
    const y = Y + t.h + t.r * 0.09; T.pipe('stahl', [t.x, y - 0.1, t.z], [t.x, y + 0.7, t.z], 0.1, 8, GRAU); T.drum('stahl', t.x, t.z, [[0.1, y + 0.7], [0.26, y + 0.66], [0, y + 0.9]], 10, GRAU, NAH);
  }

  // ---------------------------------------------------------- Wendeltreppe am ersten Tank, Dachgeländer, Steg zum zweiten
  {
    const { x, z, r, h } = TANK; const RA = r + 1.15; const A0 = 0.42; const UM = 2.36; const n = 57; const y1 = Y + h; // von A0 rückwärts (gegen den Uhrzeigersinn von oben)
    const P = (a, q, y) => [x + Math.cos(a) * q, y, z + Math.sin(a) * q]; const W = (t) => A0 - t * UM; const G = FARBE.gelb;
    for (let i = 0; i < n; i++) {
      const a = W(i / n); const b = W((i + 1) / n) - 0.004; const y = Y + (h * (i + 1)) / n - 0.01; const f = [P(a, r + 0.02, y), P(a, RA, y), P(b, RA, y), P(b, r + 0.02, y)];
      const m = P((a + b) / 2, RA, y); B.at(m[0], m[2]);
      T.face('rost', f[0], f[1], f[2], f[3], FARBE.zink, NAH); T.face('rost', ...[f[3], f[2], f[1], f[0]].map((p) => [p[0], p[1] - 0.035, p[2]]), tone(FARBE.zink, 0.55), NAH);
      T.face('stahl', [f[1][0], y - 0.04, f[1][2]], [f[0][0], y - 0.04, f[0][2]], f[0], f[1], G, NAH);
    }
    const M = 16; const L = []; for (let i = 0; i <= M; i++) L.push(P(W(i / M), RA - 0.03, Y + (h * i) / M));
    for (let i = 0; i < M; i++) { const a = L[i]; const b = L[i + 1]; B.at(a[0], a[2]); const u = (p, d) => [p[0], p[1] + d, p[2]]; T.face('stahl', u(b, -0.24), u(a, -0.24), u(a, 0.06), u(b, 0.06), G); T.face('stahl', u(a, -0.24), u(b, -0.24), u(b, 0.06), u(a, 0.06), G);
      if (i % 2) { const t = W(i / M); T.balken('stahl', P(t, r, a[1] - 0.75), P(t, RA - 0.05, a[1] - 0.2), 0.06, 0.08, G); T.balken('stahl', P(t, r, a[1] - 0.18), P(t, RA - 0.05, a[1] - 0.18), 0.05, 0.07, G); } }
    // Leuchten an der Tankwand über der Treppe
    for (const i of [2, 6, 10, 14]) { const t = W(i / M); const q = P(t, r + 0.12, Y + (h * i) / M + 2.05); B.at(q[0], q[2]); T.pipe('stahl', P(t, r - 0.02, q[1] + 0.05), q.map((v, k) => (k === 1 ? v + 0.05 : v)), 0.04, 6, tone(GRAU, 0.7), NAH); B.cyl(q[0], q[2], 0.08, 0.09, q[1] - 0.09, q[1] + 0.06, 8, [1, 0.86, 0.58], 'hG'); }
    // darunter (Unterseite aus der Ferne): schmales Band
    S.rail(L.slice(0, -1).concat([P(W(1) + 0.012, RA - 0.03, y1)]));
    const dreh = (px, pz) => { const q = Math.hypot(px - x, pz - z); if (q < r - 0.4 || q > RA + 0.05) return null; const w = (((A0 - Math.atan2(pz - z, px - x)) % TAU) + TAU) % TAU; return w > UM + 0.16 ? null : Y + h * Math.min(1, w / UM); };
    colliders.push({ minX: x - RA, maxX: x + RA, minZ: z - RA, maxZ: z + RA, minY: Y - 0.3, maxY: y1, solid: false, cam: false, roof: dreh });
    // unter die ersten Stufen kommt niemand
    for (let i = 0; i < 5; i++) { const a = W(0.07 + i * 0.035); const b = W(0.07 + (i + 1) * 0.035); colliders.push(polyCollider([P(a, r, 0), P(a, RA, 0), P(b, RA, 0), P(b, r, 0)].map((p) => [p[0], p[2]]), Y - 1, Y + h * (0.07 + i * 0.035) - 0.26, { cam: false })); }
    // Austritt: kleines Podest an der letzten Stufe
    const e0 = W(1); const e1 = W(1) - 0.17; { const f = [P(e0, r - 0.05, y1 + 0.013), P(e0, RA, y1 + 0.013), P(e1, RA, y1 + 0.013), P(e1, r - 0.05, y1 + 0.013)]; B.at(f[0][0], f[0][2]); T.face('rost', f[0], f[1], f[2], f[3], FARBE.zink); T.face('rost', f[3], f[2], f[1], f[0], tone(FARBE.zink, 0.6)); S.rail([P(e0, RA - 0.03, y1), P(e1, RA - 0.03, y1), P(e1, r - 0.1, y1)]); }
    // Geländer am Dachrand mit Lücken für Treppe und Steg
    const rand = (tk, luecken) => { const q = tk.r - 0.12; const K = 30; let Z = []; const frei = (a) => luecken.some(([m, w]) => Math.abs(((a - m + Math.PI * 3) % TAU) - Math.PI) < w); const PP = (a) => [tk.x + Math.cos(a) * q, Y + tk.h + 0.03, tk.z + Math.sin(a) * q];
      const start = luecken[0][0] + luecken[0][1]; for (let i = 0; i <= K * 3; i++) { const a = start + (i / (K * 3)) * TAU; const f = frei(a); if (!f && (Z.length === 0 || i % 3 === 0 || frei(a + TAU / (K * 3)))) Z.push(PP(a)); if (f || i === K * 3) { if (Z.length > 1) S.rail(Z, { step: 2.2 }); Z = []; } } };
    rand(TANK, [[(e0 + e1) / 2, 0.11], [Math.PI / 2, 0.085]]); rand(T2, [[-Math.PI / 2, 0.085]]);
    S.plate([x - 0.6, z + r - 0.35, x + 0.6, T2.z - T2.r + 0.35], y1 + 0.03, { zu: 'wo' });
    (live.metall ||= []).push([x - RA, z - RA, x + RA, T2.z + T2.r, Y + 0.25]);
    { const a = P(-2.4, r - 0.9, 0); T.pipe('stahl', [a[0], y1, a[2]], [a[0], y1 + 2.6, a[2]], 0.03, 6, FARBE.zink); B.cyl(a[0], a[2], 0.1, 0.09, y1 + 2.56, y1 + 2.76, 8, [1, 0.13, 0.08], 'hG'); live.beacons.push({ x: a[0], y: y1 + 2.66, z: a[2] }); }
    (live.sitz ||= []).push([T2.x + 3, Y + T2.h + 0.42, T2.z + 2], [T4.x, Y + T4.h + 0.95, T4.z]);
  }

  // ---------------------------------------------------------- Liegende Tanks im Süden
  for (const [z, c, nr] of [[493.5, rgb('#e8e6df'), 5], [496.9, rgb('#d9dcd8'), 6]]) {
    const x0 = 524.6; const x1 = 534.4; const r = 1.25; const y = 1.95; B.at(529.5, z);
    T.pipe('stahl', [x0, Y + y, z], [x1, Y + y, z], r, 24, c); for (const [x, s] of [[x0, -1], [x1, 1]]) { let p = [x, r]; for (const [d, q] of [[0.28, r * 0.86], [0.46, r * 0.52], [0.52, 0.01]]) { T.pipe('stahl', [p[0], Y + y, z], [x + s * d, Y + y, z], p[1], 24, c, { r1: q }); p = [x + s * d, q]; } }
    for (const x of [526.4, 532.6]) { box(x, z, 0.42, 2.2, 0, 1.15, FARBE.beton, 'beton'); T.pipe('stahl', [x - 0.12, Y + y, z], [x + 0.12, Y + y, z], r + 0.015, 24, tone(c, 0.8), NAH); }
    T.pipe('stahl', [529.5, Y + y + r - 0.05, z], [529.5, Y + y + r + 0.22, z], 0.3, 14, GRAU, { ends: true }); T.pipe('stahl', [531, Y + y + r - 0.1, z], [531, Y + y + r + 0.7, z], 0.05, 6, GRAU, NAH);
    T.number(nr, [529.5, Y + y, z + r + 0.03], [1, 0, 0], [0, 1, 0], 0.8, [0.16, 0.2, 0.22]); T.number(nr, [529.5, Y + y, z - r - 0.03], [-1, 0, 0], [0, 1, 0], 0.8, [0.16, 0.2, 0.22]);
    hit(x0 - 0.4, x1 + 0.4, z - r, z + r, -1, y + r, { cam: true });
    rohr([[x1 - 0.8, 0.72, z], [x1 - 0.8, 0.45, z], [538.2, 0.45, z], [538.2, 0.45, 490.4]], 0.09, GRAU); ventil([x1 + 1.6, 0.45, z], [1, 0, 0], 0.09);
  }

  // ---------------------------------------------------------- Pumpen und Bodenleitungen
  const PZ = [483, 486, 489]; const SAM = 543.2; // Sammelleitung entlang x
  for (const [i, z] of PZ.entries()) {
    B.at(540, z); box(540.2, z, 2.6, 1.1, 0, 0.32, FARBE.beton, 'beton'); hit(538.9, 541.5, z - 0.55, z + 0.55, -1, 1.1);
    T.pipe('stahl', [540.4, Y + 0.78, z], [541.4, Y + 0.78, z], 0.3, 14, [FARBE.blau, FARBE.blau, FARBE.rot][i], { ends: true }); for (let k = 0; k < 6; k++) T.pipe('stahl', [540.5 + k * 0.15, Y + 0.78, z], [540.53 + k * 0.15, Y + 0.78, z], 0.335, 14, tone(FARBE.blau, i > 1 ? 1 : 0.8), { ends: true, key: 'hDH' });
    T.pipe('stahl', [540.4, Y + 0.78, z], [540.0, Y + 0.78, z], 0.09, 8, GRAU, NAH); T.pipe('stahl', [539.4, Y + 0.78, z], [540.02, Y + 0.78, z], 0.36, 14, PETROL, { ends: true }); box(540.9, z, 0.7, 0.5, 0.32, 0.5, FARBE.eisen, 'stahl', NAH); box(539.7, z, 0.5, 0.4, 0.32, 0.5, FARBE.eisen, 'stahl', NAH);
    rohr([[538.0, 0.78, z], [539.45, 0.78, z]], 0.13, GRAU); ventil([538.7, 0.78, z], [1, 0, 0], 0.13); // Saugseite
    rohr([[539.7, 1.1, z], [539.7, 1.75, z], [SAM, 1.75, z], [SAM, 0.62, z]], 0.11, GRAU); box(541.9, z, 0.08, 0.08, 0, 1.64, GRAU);
  }
  rohr([[538.0, 0.78, 482], [538.0, 0.78, 490.4]], 0.17, PETROL, { ends: true }); hit(537.8, 538.2, 482, 490.4, -1, 0.95);
  rohr([[T2.x + T2.r - 0.1, 0.78, 484.4], [538.0, 0.78, 484.4]], 0.17, PETROL); ventil([536.7, 0.78, 484.4], [1, 0, 0], 0.17); hit(535.6, 538, 484.2, 484.6, -1, 1.0);
  { const a = 1.12; const p = [TANK.x + Math.cos(a) * (TANK.r - 0.1), TANK.z + Math.sin(a) * (TANK.r - 0.1)]; const q = [TANK.x + Math.cos(a) * (TANK.r + 1.2), TANK.z + Math.sin(a) * (TANK.r + 1.2)]; rohr([[p[0], 0.5, p[1]], [q[0], 0.5, q[1]], [536.8, 0.5, 474.6], [536.8, 0.5, 481.2], [538, 0.5, 482.2], [538, 0.78, 482.2]], 0.17, PETROL); }
  // Sammelleitungen nach Norden zur Rohrbrücke, Abzweige der schmalen Tanks
  for (const [i, c] of [PETROL, GRAU, FARBE.gelb].entries()) { const x = SAM + i * 0.32 - 0.2; const zz = BR.z + (i - 1) * 0.42; rohr([[x, 0.62, 489], [x, 0.62, zz], [x, BR.h + 0.32, zz], [BR.x0 + 1, BR.h + 0.32, zz]], [0.14, 0.11, 0.09][i], c); }
  for (let z = 471; z < 489; z += 4) { box(SAM + 0.12, z, 1.0, 0.2, 0, 0.46, tone(FARBE.beton, 0.9), 'beton', NAH); } hit(SAM - 0.4, SAM + 0.65, BR.z - 0.4, 489, -1, 0.76); hit(SAM - 0.4, SAM + 0.65, BR.z - 0.6, BR.z + 0.6, 0, BR.h);
  for (const [t, s] of [[T4, 1], [T3, 1]]) { const zt = t.z + s * 0.9; const x = t.x + 2.42; rohr([[x, 0.62, zt], [SAM - 0.1, 0.62, zt]].concat(t === T3 ? [[SAM - 0.1, 0.62, BR.z - 0.5]] : []), 0.1, GRAU); ventil([x + 0.38, 0.62, zt], [1, 0, 0], 0.1); }

  // ---------------------------------------------------------- Rohrbrücke
  {
    const { z, h, x0, x1 } = BR; const C = rgb('#6f7f86'); const D = tone(C, 0.8); const ST = [547, 558.8, 568.8, 577.0, 588.0, 593.6, 602.2];
    for (const x of ST) { // Stützen als schlanke Böcke
      B.at(x, z); for (const s of [-1, 1]) { T.balken('stahl', [x, Y + 0.1, z + s * 0.72], [x, Y + h, z + s * 0.5], 0.2, 0.2, C); box(x, z + s * 0.72, 0.46, 0.46, 0, 0.26, FARBE.beton, 'beton'); T.block('streif', x, z + s * 0.7, 1, 0, 0.23, 0.23, Y + 0.3, Y + 1.3, [1, 1, 1], NAH); }
      T.balken('stahl', [x, Y + 1.7, z - 0.66], [x, Y + h - 0.3, z + 0.52], 0.07, 0.07, D); T.balken('stahl', [x, Y + 1.7, z + 0.66], [x, Y + h - 0.3, z - 0.52], 0.07, 0.07, D); box(x, z, 0.22, 1.5, h - 0.02, h + 0.16, C);
      hit(x - 0.23, x + 0.23, z - 0.95, z + 0.95, -1, h);
    }
    for (let i = 0; i + 1 < ST.length; i++) { // Gitterträger je Feld
      const a = ST[i]; const b = ST[i + 1]; const n = Math.max(2, Math.round((b - a) / 1.7)); B.at((a + b) / 2, z);
      for (const s of [-1, 1]) { const q = z + s * 0.7; for (const y of [h - 0.75, h + 0.06]) T.balken('stahl', [a, Y + y, q], [b, Y + y, q], 0.09, 0.11, C); for (let k = 0; k < n; k++) { const u = a + ((b - a) * k) / n; const v = a + ((b - a) * (k + 1)) / n; T.balken('stahl', [u, Y + (k % 2 ? h : h - 0.72), q], [v, Y + (k % 2 ? h - 0.72 : h), q], 0.05, 0.05, D, NAH); } }
      for (let k = 1; k < n; k++) box(a + ((b - a) * k) / n, z, 0.08, 1.4, h, h + 0.12, D, 'stahl', NAH);
    }
    for (const [i, c] of [PETROL, GRAU, FARBE.gelb].entries()) { const q = z + (i - 1) * 0.42; const r = [0.14, 0.11, 0.09][i]; rohr([[x0 + 1, h + 0.32, q], [572, h + 0.32, q]], r, c); rohr([[572, h + 0.32, q], [x1, h + 0.32, q]], r, c); for (const x of [552.6, 563, 582.4, 598]) { B.at(x, q); flansch([x, h + 0.32, q], [1, 0, 0], r); } }
    hit(x0, x1 + 0.3, z - 0.75, z + 0.75, h - 0.8, h + 0.45);
    for (const x of [552.8, 582.5, 598]) { B.at(x, z); T.block('streif', x, z - 0.76, 1, 0, 3.2, 0.03, Y + h - 0.8, Y + h - 0.45, [1, 1, 1]); T.block('streif', x, z + 0.76, 1, 0, 3.2, 0.03, Y + h - 0.8, Y + h - 0.45, [1, 1, 1]); }
  }
  // ---------------------------------------------------------- Verladestelle an der Kante: Gelenkarme
  {
    const x = 602.3; const G = rgb('#d6d9d6');
    for (const [i, c] of [PETROL, GRAU, FARBE.gelb].entries()) { const q = BR.z + (i - 1) * 0.42; const e = 463.4 - i * 1.7; rohr([[x, BR.h + 0.32, q], [x + 0.0001, 0.75 + i * 0.2, q], [x, 0.75 + i * 0.2, e], [x, 1.3, e]], [0.13, 0.11, 0.09][i], c);
      B.at(x, e); T.drum('stahl', x, e, [[0.3, Y], [0.3, Y + 0.1], [0.16, Y + 0.14], [0.14, Y + 5.55], [0, Y + 5.57]], 12, G); T.balken('stahl', [x - 1.6, Y + 5.0, e], [x + 2.4, Y + 6.8, e], 0.2, 0.24, c); box(x - 1.55, e, 0.62, 0.46, 4.72, 5.3, tone(c, 0.7)); T.pipe('stahl', [x - 0.02, Y + 5.72, e - 0.32], [x - 0.02, Y + 5.72, e + 0.32], 0.14, 10, FARBE.eisen, { ends: true });
      T.balken('stahl', [x + 2.35, Y + 6.8, e], [x + 1.35, Y + 2.7, e], 0.14, 0.16, G); T.pipe('stahl', [x + 1.35, Y + 2.72, e], [x + 1.35, Y + 2.2, e], 0.13, 10, FARBE.gummi, { ends: true }); T.ring('stahl', [x + 2.35, Y + 6.8, e], [0, 0, 1], 0.24, 0.05, 14, 5, FARBE.eisen); hit(x - 0.3, x + 0.3, e - 0.3, e + 0.3, -1, 4.4); }
    hit(x - 0.25, x + 0.25, 459.8, BR.z - 0.9, -1, 1.2);
    B.at(x - 1, 465.6); T.decal('feuer', [x - 0.24, Y + 1.7, 465.6], [0, 0, 1], [0, 1, 0], 0.6, 0.6); T.block('stahl', x - 0.21, 465.6, 0, 1, 0.62, 0.03, Y + 1.39, Y + 2.01, FARBE.zink); T.pipe('stahl', [x - 0.2, Y, 465.6], [x - 0.2, Y + 1.5, 465.6], 0.03, 6, FARBE.zink);
  }
  // Leuchten: Mast im Süden, Flutlicht am Tank
  (live.pools ||= []).push([541, 451, 13, Y], [540.6, 480, 13, Y], [599, 462, 11, Y]); live.lamps.push([519.4, 476, Math.PI / 2, Y, 0], [546.6, 490, -Math.PI / 2, Y, 0]);
  tanklaster(539, 447.2 - 1.8 * 2 + 3.6);

  /** Tanklaster, fährt nach Osten */
  function tanklaster(x, z) {
    const W = wagenKit(kit, T, Y - 0.06); const F = W.lokal(x, z, [1, 0]); B.at(x, z); const C = rgb('#1f6f8a'); const GR = rgb('#50585c');
    for (const s of [-1, 1]) { F.box('stahl', -1.2, s * 0.5, 9.4, 0.16, 0.95, 1.2, GR); for (const u of [-5.2, -4.0, -2.8]) F.rad(u, s * 0.98, 0.5, 0.44, FARBE.zink); F.box('stahl', -4.0, s * 1.0, 3.9, 0.5, 1.06, 1.12, GR); F.rad(2.6, s * 0.98, 0.5, 0.5, FARBE.zink); F.rad(5.9, s * 1.03, 0.5, 0.34, FARBE.zink); }
    const A = (u, h) => F.p(u, 0, h); T.pipe('glatt', A(-6.0, 2.25), A(3.3, 2.25), 1.12, 26, rgb('#dfe1de')); for (const [u, s] of [[-6.0, -1], [3.3, 1]]) { T.pipe('glatt', A(u, 2.25), A(u + s * 0.22, 2.25), 1.12, 26, rgb('#dfe1de'), { r1: 0.8 }); T.pipe('glatt', A(u + s * 0.22, 2.25), A(u + s * 0.27, 2.25), 0.8, 26, rgb('#cfd2cf'), { r1: 0.01 }); }
    T.pipe('glatt', A(-6.02, 2.25), A(3.32, 2.25), 1.125, 26, C, { key: 'hDH' }); for (const u of [-6.0, -3.7, -1.35, 1.0, 3.3]) T.pipe('glatt', A(u - 0.05, 2.25), A(u + 0.05, 2.25), 1.145, 26, FARBE.zink);
    for (const u of [-4.9, -2.5, -0.2, 2.1]) { T.pipe('stahl', A(u, 3.3), A(u, 3.5), 0.26, 14, FARBE.zink, { ends: true }); } for (const s of [-1, 1]) T.pipe('stahl', F.p(-5.6, s * 0.42, 3.78), F.p(3.0, s * 0.42, 3.78), 0.022, 5, FARBE.zink, NAH);
    for (const s of [-1, 1]) { T.decal('feuer', F.p(-5.0, s * 1.16, 2.0), [s, 0, 0], [0, 1, 0], 0.5, 0.5); F.box('stahl', -0.4, s * 1.06, 2.2, 0.3, 0.6, 1.05, GR); }
    F.box('stahl', -6.3, 0, 0.12, 2.3, 0.62, 0.92, FARBE.zink); for (const s of [-1, 1]) { const q = F.p(-6.38, s * 0.9, 0.77); B.box(q[0], q[2], 1, 0, 0.04, 0.34, q[1] - 0.07, q[1] + 0.07, [0.6, 0.06, 0.05], 'hD', true); }
    // Fahrerhaus
    F.box('stahl', 4.6, 0, 4.6, 1.0, 0.6, 0.95, rgb('#24282a')); F.box('stahl', 5.55, 0, 2.1, 2.35, 0.95, 1.75, C); F.box('stahl', 5.45, 0, 1.9, 2.3, 2.62, 2.98, C); F.box('stahl', 4.52, 0, 0.1, 2.3, 1.75, 2.7, C); for (const s of [-1, 1]) { F.box('stahl', 6.42, s * 1.1, 0.1, 0.1, 1.75, 2.66, C); F.box('stahl', 5.2, s * 1.12, 0.12, 0.06, 1.75, 2.66, C); F.glas([4.55, s * 1.14], [6.4, s * 1.14], 1.75, 2.64); F.box('stahl', 6.5, s * 1.32, 0.08, 0.2, 1.9, 2.4, rgb('#24282a'), NAH); }
    F.glas([6.46, -1.1], [6.46, 1.1], 1.75, 2.64); F.box('stahl', 6.62, 0, 0.14, 2.3, 0.5, 0.95, FARBE.zink); for (let i = 0; i < 4; i++) F.box('stahl', 6.6, 0, 0.03, 1.5, 1.05 + i * 0.14, 1.12 + i * 0.14, rgb('#24282a'), NAH);
    for (const s of [-1, 1]) { const q = F.p(6.7, s * 0.88, 0.76); B.box(q[0], q[2], 1, 0, 0.04, 0.34, q[1] - 0.08, q[1] + 0.08, [0.95, 0.93, 0.85], 'hG', true); F.box('beton', 5.1, s * 0.5, 0.5, 0.5, 1.4, 2.2, rgb('#2a2d2f'), NAH); }
    F.stop(-6.4, 3.6, 1.18, -1, 3.45); F.stop(3.6, 6.7, 1.2, -1, 3.0);
  }
}
