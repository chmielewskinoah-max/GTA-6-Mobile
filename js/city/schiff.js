import { SEA } from './plan.js';
import { rgb } from './builder.js';
import { railCollider } from './ground.js';
import { polyCollider } from '../polybox.js';
import { dichtKasten } from '../horizont.js';
import { FARBE } from './hafenteile.js';
import { CDZ, SCHIFF } from './hafenplan.js';

// Frachtschiff am Südpier, begehbar: Landgang, Deck mit Luken und Containern, erhöhte Back mit Ankerwinde,
// Aufbau mit Außentreppen und Kommandobrücke. Bug zeigt nach +x, Kaiseite ist +z.
// Schiffsmaße: u = längs (Heck −42, Bug +42), v = quer (Kai +, Becken −).

const CX = SCHIFF.x; const CZ = SCHIFF.z; const HB = 8.2; const L = 42;
export const DECK = SEA + 6.6;
const BACK = DECK + 2;       // Höhe der Back (Vordeck)
const BU = 27.5;             // ab hier Back
const GANG = -22.5;          // Landgang
const LAGE = 2.8;            // Höhe eines Decks im Aufbau

export function buildShip(kit, T, S, Y) {
  const { B, V, colliders, tone, rnd, live } = kit;
  const W = FARBE.weiss; const BLAU = rgb('#1f4560'); const ROT = rgb('#9c3a2c'); const DROT = rgb('#8a5344'); const CREME = rgb('#e7e1d2'); const D = tone(W, 0.72);
  const G = rgb('#a9c4cc');
  const X = (u) => CX + u; const Z = (v) => CZ + v;
  const hit = (u0, u1, v0, v1, y0, y1, e = {}) => colliders.push({ minX: X(u0), maxX: X(u1), minZ: Z(v0), maxZ: Z(v1), minY: y0, maxY: y1, cam: true, ...e });
  const box = (name, u, v, l, w, y0, y1, c, e = {}) => { B.at(X(u), CZ); T.block(name, X(u), Z(v), 1, 0, l, w, y0, y1, c, { bottom: true, ...e }); };
  const pipe = (a, b, r, n, c, e = {}) => { B.at(X(a[0]), CZ); T.pipe('stahl', [X(a[0]), a[1], Z(a[2])], [X(b[0]), b[1], Z(b[2])], r, n, c, e); };

  // ---------------------------------------------------------- Rumpf
  const spitze = (t) => 35 + 7 * Math.pow(Math.max(0, t), 1.5);       // Bugspitze je Höhe (t = 0 Kiel … 1 Deck, darüber Schanzkleid)
  const halb = (u, t) => {
    let h = HB * (0.9 + 0.1 * Math.min(1, t * 2.4));
    if (u > 16) { const q = Math.min(1, (u - 16) / (spitze(t) - 16)); h *= 1 - Math.pow(q, 1.75 + 1.0 * Math.min(1.1, t)); }
    if (u < -30) { const q = (-30 - u) / 12; h *= 1 - 0.1 * q * q - 0.5 * q * q * Math.max(0, 0.75 - t); }
    return h;
  };
  const Y0 = SEA - 2.6; const T1 = (y) => (y - Y0) / (DECK - Y0);
  const reling = (u) => DECK + 1.12 + 2.05 * Math.max(0, Math.min(1, (u - 25.5) / 2.5)); // Oberkante des Schanzkleids
  const N = 40; const stat = (i, t) => { const s = i / N; const k = s < 0.75 ? s / 0.75 * 0.7 : 0.7 + 0.3 * Math.pow((s - 0.75) / 0.25, 0.85); return -L + k * (spitze(t) + L); };
  const punkt = (i, y, side, o = 0) => { const yy = y === 'r' ? reling(stat(i, 1.12)) : y; const t = Math.min(1.14, T1(yy)); const u = stat(i, t); return [X(u), yy, Z(side * Math.max(0, halb(u, t) + o))]; };
  const normale = (i, y, side) => {
    const yy = y === 'r' ? DECK + 1 : y; const a = punkt(Math.max(0, i - 1), yy, side); const b = punkt(Math.min(N, i + 1), yy, side); const c = punkt(i, yy - 0.25, side); const d = punkt(i, yy + 0.25, side);
    const p = T.sub(b, a); const q = T.sub(d, c); let n = [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]]; n = T.norm(n); return n[2] * side < 0 ? n.map((k) => -k) : n;
  };
  const STUFEN = [[Y0, SEA - 1, ROT], [SEA - 1, SEA + 0.5, ROT], [SEA + 0.5, SEA + 0.66, W], [SEA + 0.66, SEA + 3.4, BLAU], [SEA + 3.4, DECK - 0.35, BLAU], [DECK - 0.35, DECK, tone(BLAU, 0.92)], [DECK, 'r', W]];
  const offen = (i) => { const a = stat(i, 1); const b = stat(i + 1, 1); return b > GANG - 0.75 && a < GANG + 0.75; };
  for (let j = 0; j < STUFEN.length; j++) for (const side of [1, -1]) for (let i = 0; i < N; i++) {
    const [y0, y1, c] = STUFEN[j];
    if (j === 6 && side > 0 && offen(i)) continue;
    const a = punkt(i, y0, side); const b = punkt(i + 1, y0, side); const d = punkt(i, y1, side); const e = punkt(i + 1, y1, side); B.at(a[0], CZ);
    const uv = (p) => [(p[0] - CX) / 6 * side, p[1] / 6];
    B.layer = T.lage('rumpf');
    const P = side > 0 ? [a, b, e, d] : [b, a, d, e]; const K = side > 0 ? [i, i + 1, i + 1, i] : [i + 1, i, i, i + 1]; const H = [y0, y0, y1, y1];
    B.smooth('hH', P, K.map((k, m) => normale(k, H[m], side)), c, P.flatMap(uv));
  }
  // Heckspiegel
  for (let j = 0; j < STUFEN.length; j++) { const [y0, y1, c] = STUFEN[j]; const a = punkt(0, y0, -1); const b = punkt(0, y0, 1); const d = punkt(0, y1, -1); const e = punkt(0, y1, 1); B.at(X(-L), CZ); T.face('rumpf', a, b, e, d, c); }
  // Schanzkleid innen, Handlauf und Stützen
  const inn = -0.13;
  for (const side of [1, -1]) for (let i = 0; i < N; i++) {
    if (side > 0 && offen(i)) continue;
    const f = (k) => (stat(k, 1) > BU - 0.2 ? BACK : DECK); const a = punkt(i, DECK, side, inn); const b = punkt(i + 1, DECK, side, inn); const d = punkt(i, 'r', side, inn); const e = punkt(i + 1, 'r', side, inn); const d2 = punkt(i, 'r', side, 0.05); const e2 = punkt(i + 1, 'r', side, 0.05); B.at(a[0], CZ);
    if (side > 0) { T.face('stahl', b, a, d, e, CREME); T.face('stahl', d2, e2, e, d, D); } else { T.face('stahl', a, b, e, d, CREME); T.face('stahl', e2, d2, d, e, D); }
    if (i < N - 2) { const y = f(i); const q = punkt(i, DECK, side, inn - 0.02); const q2 = punkt(i, DECK, side, inn - 0.42); const r = [q[0], reling(q[0] - CX) - 0.12, q[2]]; T.balken('stahl', [q2[0], y, q2[2]], r, 0.05, 0.1, CREME, { key: 'hDH' }); }
  }
  { const a = punkt(0, DECK, -1); const b = punkt(0, DECK, 1); B.at(X(-L), CZ); T.face('stahl', [a[0] + 0.12, DECK, b[2]], [a[0] + 0.12, DECK, a[2]], [a[0] + 0.12, DECK + 1.12, a[2]], [a[0] + 0.12, DECK + 1.12, b[2]], CREME); T.balken('stahl', [a[0] + 0.05, DECK + 1.13, a[2]], [a[0] + 0.05, DECK + 1.13, b[2]], 0.18, 0.05, D); }
  // Decks
  const streifen = (y, von, bis, c) => { for (let i = 0; i < N; i++) { const u0 = Math.max(von, stat(i, 1)); const u1 = Math.min(bis, stat(i + 1, 1)); if (u1 - u0 < 0.01) continue; const h0 = Math.max(0, halb(u0, 1) + inn / 2); const h1 = Math.max(0, halb(u1, 1) + inn / 2); B.at(X(u0), CZ); T.flat('deck', [[X(u0), Z(-h0)], [X(u1), Z(-h1)], [X(u1), Z(h1)], [X(u0), Z(h0)]], y, c); } };
  streifen(DECK, -L, BU, DROT);
  // Vordeck: Umriss genau auf der Innenseite des Schanzkleids (das nach vorn ausfällt), damit an der Bugspitze nichts offen bleibt oder herausragt
  const back = []; for (let i = 0; i <= N; i++) { const a = punkt(i, DECK, 1, inn); const d = punkt(i, 'r', 1, inn); const k = Math.min(1, (BACK - DECK) / (d[1] - DECK)); back.push([a[0] + (d[0] - a[0]) * k - CX, a[2] + (d[2] - a[2]) * k - CZ]); }
  const ia = back.findIndex((q) => q[0] > BU); { const a = back[ia - 1]; const b = back[ia]; const k = (BU - a[0]) / (b[0] - a[0]); back.splice(0, ia, [BU, a[1] + (b[1] - a[1]) * k]); }
  for (let i = 0; i < back.length - 1; i++) { const [u0, h0] = back[i]; const [u1, h1] = back[i + 1]; B.at(X(u0), CZ); T.flat('deck', [[X(u1), Z(-h1)], [X(u1), Z(h1)], [X(u0), Z(h0)], [X(u0), Z(-h0)]], BACK, DROT); }
  { const h = halb(BU, 1) + inn; B.at(X(BU), CZ); T.face('stahl', [X(BU), DECK, Z(-h)], [X(BU), DECK, Z(h)], [X(BU), BACK, Z(back[0][1])], [X(BU), BACK, Z(-back[0][1])], CREME); T.balken('stahl', [X(BU), BACK - 0.04, Z(-h)], [X(BU), BACK - 0.04, Z(h)], 0.1, 0.1, D); }
  const rand = (von, bis) => { const P = []; const us = [von]; for (let i = 0; i <= N; i++) { const u = stat(i, 1); if (u > von + 0.2 && u < bis - 0.2) us.push(u); } us.push(bis); for (const u of us) P.push([X(u), Z(-halb(u, 1))]); for (const u of [...us].reverse()) P.push([X(u), Z(halb(u, 1))]); return P; };
  dichtKasten(X(-29), X(15), Z(-HB * 0.93), Z(HB * 0.93), DECK - 0.1); // Rumpf ohne Bug und Heck
  colliders.push(polyCollider(rand(-L, 41.6), Y0, DECK), polyCollider(rand(BU, 41.6), DECK, BACK));
  for (const side of [1, -1]) for (let i = 0; i < N; i += 1) { const u0 = stat(i, 1); const u1 = stat(i + 1, 1); if (side > 0 && offen(i)) continue; const y = u0 > BU - 0.5 ? BACK : DECK; railCollider(colliders, [X(u0), Z(side * Math.max(0.05, halb(u0, 1) - 0.06))], [X(u1), Z(side * Math.max(0.05, halb(u1, 1) - 0.06))], y, y, 1.14, { hw: 0.07 }); }
  railCollider(colliders, [X(-L) + 0.06, Z(-7.4)], [X(-L) + 0.06, Z(7.4)], DECK, DECK, 1.14, { hw: 0.07 });

  // Name am Bug (der Form folgend) und am Heck
  const amRumpf = (name, u0, u1, y0, y1, side, c) => {
    const n = 10; const q = T.schild(name);
    for (let k = 0; k < n; k++) {
      const p = (s, y) => { const u = u0 + (u1 - u0) * s; const h = halb(u, T1(y)) + 0.05; return [X(u), y, Z(side * h)]; }; const s0 = k / n; const s1 = (k + 1) / n;
      const a = side > 0 ? s0 : 1 - s0; const b = side > 0 ? s1 : 1 - s1; const ua = q[0] + (q[2] - q[0]) * s0; const ub = q[0] + (q[2] - q[0]) * s1;
      B.at(X(u0), CZ); B.quad('hS', p(a, y0), p(b, y0), p(b, y1), p(a, y1), c, [ua, q[1], ub, q[1], ub, q[3], ua, q[3]]);
    }
  };
  for (const s of [1, -1]) { amRumpf('schiff', 24, 32.5, DECK - 0.55, DECK + 1.05, s, [0.13, 0.3, 0.42]); amRumpf('l2', -9, 7, SEA + 2.2, SEA + 5.4, s, W); }
  B.at(X(-L), CZ); T.decal('schiff', [X(-L) - 0.04, DECK - 0.7, CZ], [0, 0, 1], [0, 1, 0], 6.4, 1.3, W); T.decal('heimat', [X(-L) - 0.04, DECK - 1.75, CZ], [0, 0, 1], [0, 1, 0], 3.2, 0.58, W);
  // Anker in den Klüsen
  for (const s of [1, -1]) { const u = 33.5; const y = DECK + 0.1; const h = halb(u, T1(y)); const p = (a, k, o) => [X(u + a), y + k, Z(s * (h + o))]; B.at(X(u), CZ); T.ring('stahl', p(0, 0.5, 0.02), [0.35, 0, s], 0.34, 0.09, 14, 6, FARBE.eisen, { key: 'hH' }); T.balken('stahl', p(0, 0.45, 0.12), p(0.1, -0.95, 0.0), 0.16, 0.16, FARBE.schwarz); T.balken('stahl', p(-0.55, -0.55, 0.2), p(0.05, -1.0, 0.05), 0.2, 0.14, FARBE.schwarz); T.balken('stahl', p(0.75, -0.55, 0.05), p(0.15, -1.0, 0.05), 0.2, 0.14, FARBE.schwarz); }

  // ---------------------------------------------------------- Landgang
  {
    const gx = X(GANG); const za = 391.6 + CDZ; const zb = Z(HB) - 0.35; const h = (z) => Y + 0.05 + ((DECK + 0.03 - Y - 0.05) * (za - z)) / (za - zb); const w = 0.62; B.at(gx, za); const n = 9;
    T.face('rost', [gx - w, h(za), za], [gx + w, h(za), za], [gx + w, h(zb), zb], [gx - w, h(zb), zb], FARBE.zink); T.face('rost', [gx + w, h(za) - 0.1, za], [gx - w, h(za) - 0.1, za], [gx - w, h(zb) - 0.1, zb], [gx + w, h(zb) - 0.1, zb], tone(FARBE.zink, 0.6));
    for (let i = 1; i < n; i++) { const z = za + ((zb - za) * i) / n; T.block('stahl', gx, z, 1, 0, 2 * w, 0.05, h(z), h(z) + 0.03, FARBE.eisen, { key: 'hDH' }); }
    for (const s of [-1, 1]) { T.balken('stahl', [gx + s * w, h(za) - 0.04, za], [gx + s * w, h(zb) - 0.04, zb], 0.07, 0.2, FARBE.zink); S.rail([[gx + s * w, h(za), za], [gx + s * w, h(zb), zb]], { color: W, step: 1.1 }); }
    T.pipe('stahl', [gx - w - 0.05, Y + 0.09, za - 0.1], [gx + w + 0.05, Y + 0.09, za - 0.1], 0.08, 10, FARBE.gummi, { ends: true });
    T.face('netz', [gx - 1.5, h(388.4 + CDZ) - 1.1, 389.6 + CDZ], [gx + 1.5, h(388.4 + CDZ) - 1.1, 389.6 + CDZ], [gx + w, h(zb), zb + 0.3], [gx - w, h(zb), zb + 0.3], FARBE.beton, { key: 'hDH' });
    colliders.push({ minX: gx - w, maxX: gx + w, minZ: zb, maxZ: za, minY: Y - 0.3, maxY: DECK, solid: false, cam: false, roof: (x, z) => h(z) });
    const r = [gx + 1.05, DECK + 1.0, Z(HB) + 0.08]; T.ring('stahl', r, [0, 0, 1], 0.27, 0.065, 16, 8, (i) => (i % 4 === 0 ? W : FARBE.orange), { key: 'hDH' });
    T.decal('schiff', [gx - 2.6, DECK + 0.55, Z(HB) + 0.06], [1, 0, 0], [0, 1, 0], 2.6, 0.54, [0.13, 0.3, 0.42]);
  }

  // ---------------------------------------------------------- Luken mit Containern
  const LUKE = DECK + 1.15; const hoch = [[2, 2, 2, 2, 1], [2, 3, 3, 2, 2], [1, 2, 3, 3, 2]];
  [-17.4, -3.7, 10].forEach((u, k) => {
    box('stahl', u, 0, 12.9, 12.5, DECK, LUKE - 0.2, CREME); box('stahl', u, 0, 13.1, 12.7, LUKE - 0.2, LUKE, tone(rgb('#5b7f6a'), 0.9)); hit(u - 6.5, u + 6.5, -6.3, 6.3, DECK, LUKE);
    for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { box('stahl', u - 5.6 + i * 2.24, s * 6.32, 0.08, 0.14, DECK, LUKE - 0.2, D, { key: 'hDH' }); }
    for (let i = 0; i < 5; i++) { const v = -4.96 + i * 2.48; const n = hoch[k][i]; for (let j = 0; j < n; j++) { B.at(X(u), CZ); T.container(X(u), Z(v), false, LUKE + 0.02 + j * 2.6); } hit(u - 6.05, u + 6.05, v - 1.22, v + 1.22, LUKE, LUKE + n * 2.6); }
    for (const s of [-1, 1]) for (const e of [-1, 1]) { const n = hoch[k][s > 0 ? 4 : 0]; pipe([u + e * 5.9, LUKE + 0.02 + n * 2.6 - 0.1, s * 6.22], [u + e * 1.2, LUKE - 0.1, s * 6.42], 0.018, 4, FARBE.zink, { key: 'hDH' }); }
  });
  // Lüfter, Poller, Kleinteile auf dem Deck
  for (const [u, v] of [[18.6, 5.2], [18.6, -5.2], [-25.55, -4.6]]) { B.at(X(u), CZ); T.drum('stahl', X(u), Z(v), [[0.26, DECK], [0.26, DECK + 0.95], [0.48, DECK + 1.0], [0.48, DECK + 1.3], [0, DECK + 1.42]], 14, CREME); hit(u - 0.3, u + 0.3, v - 0.3, v + 0.3, DECK, DECK + 1.3, { cam: false }); }
  const poller = (u, v, y) => { B.at(X(u), CZ); box('stahl', u, v, 1.3, 0.5, y, y + 0.05, FARBE.schwarz); for (const s of [-0.38, 0.38]) T.drum('stahl', X(u + s), Z(v), [[0.15, y + 0.04], [0.15, y + 0.46], [0.2, y + 0.5], [0.2, y + 0.55], [0, y + 0.56]], 12, FARBE.schwarz); hit(u - 0.6, u + 0.6, v - 0.22, v + 0.22, y, y + 0.56, { cam: false }); };
  const winde = (u, v, y, l = 2.2) => { box('stahl', u, v, 1.3, l, y, y + 0.12, FARBE.eisen); for (const s of [-1, 1]) box('stahl', u, v + s * l * 0.4, 0.7, 0.12, y + 0.12, y + 0.95, tone(rgb('#5b7f6a'), 0.9)); pipe([u, y + 0.6, v - l * 0.38], [u, y + 0.6, v + l * 0.38], 0.24, 14, rgb('#b9a37a')); for (const s of [-1, 1]) pipe([u, y + 0.6, v + s * l * 0.4], [u, y + 0.6, v + s * l * 0.42], 0.44, 16, tone(rgb('#5b7f6a'), 0.8), { ends: true }); pipe([u, y + 0.6, v + l * 0.4], [u, y + 0.6, v + l * 0.62], 0.17, 12, FARBE.zink, { ends: true }); box('stahl', u + 0.55, v, 0.5, 0.5, y + 0.12, y + 0.6, FARBE.eisen); hit(u - 0.65, u + 0.8, v - l * 0.6, v + l * 0.62, y, y + 1, { cam: false }); };
  winde(-40, 3.3, DECK); winde(-40, -3.3, DECK); poller(-40.4, 6.3, DECK); poller(-40.4, -6.3, DECK); poller(21, 7.0, DECK); poller(21, -7.0, DECK);

  // ---------------------------------------------------------- Back: Ankerwinde, Vormast, Treppen
  winde(33, 2.3, BACK, 1.9); winde(33, -2.3, BACK, 1.9); poller(30.2, 5.4, BACK); poller(30.2, -5.4, BACK); poller(38, 1.6, BACK); poller(38, -1.6, BACK);
  for (const s of [-1, 1]) { B.at(X(34), CZ); T.chain([X(33.4), BACK + 0.5, Z(s * 2.3)], [X(35.2), BACK + 0.06, Z(s * 2.9)], FARBE.eisen, 0.14); }
  for (const s of [1, -1]) S.flight(...(s > 0 ? [Z(4.0), Z(5.15)] : [Z(-5.15), Z(-4.0)]), X(24.5), X(BU), DECK, BACK, { quer: true, wange: CREME, geld: W });
  S.rail([[X(BU), BACK, Z(-3.95)], [X(BU), BACK, Z(3.95)]], { color: W }); for (const s of [-1, 1]) S.rail([[X(BU), BACK, Z(s * 5.2)], [X(BU), BACK, Z(s * (halb(BU, 1) - 0.15))]], { color: W });
  pipe([29.2, BACK, 0], [29.2, BACK + 8.5, 0], 0.2, 10, CREME, { r1: 0.1 }); pipe([29.2, BACK + 6, -1.3], [29.2, BACK + 6, 1.3], 0.05, 6, CREME); hit(29, 29.4, -0.2, 0.2, BACK, BACK + 8, { cam: false }); live.beacons.push({ x: X(29.2), y: BACK + 8.7, z: CZ, c: 'w' });
  pipe([29.2, BACK + 8.4, 0], [40.8, BACK + 1.15, 0], 0.02, 4, FARBE.eisen); { const q = [X(29.45), BACK + 1.9, CZ]; B.at(q[0], CZ); T.drum('stahl', q[0], q[2], [[0.2, q[1] - 0.2], [0.15, q[1] - 0.05], [0.1, q[1] + 0.1], [0, q[1] + 0.13]], 12, rgb('#d9b04a'), { key: 'hDH' }); }

  // ---------------------------------------------------------- Aufbau
  const A = [-38, -26]; const wv = 5.6; const TOP = DECK + 3 * LAGE; // Brückendeck
  box('stahl', (A[0] + A[1]) / 2, 0, A[1] - A[0], 2 * wv, DECK, TOP, W, { top: 'deck', topColor: DROT }); hit(A[0], A[1], -wv, wv, DECK, TOP);
  for (let k = 0; k <= 3; k++) { const y = DECK + k * LAGE; box('stahl', (A[0] + A[1]) / 2, 0, A[1] - A[0] + 0.08, 2 * wv + 0.08, y + (k ? -0.12 : 0), y + (k ? 0.02 : 0.16), k === 0 || k === 3 ? BLAU : D, { key: 'hDH' }); }
  /** Fenster oder Bullauge in einer Wand: seite 'o' +x, 'w' −x, 's' +z, 'n' −z; a = Stelle entlang der Wand */
  const scheibe = (seite, a, y, w, h, licht) => {
    const o = 0.02; const [cu, cv, ux, uz] = seite === 'o' ? [A[1] + o, a, 0, 1] : seite === 'w' ? [A[0] - o, a, 0, 1] : seite === 's' ? [a, wv + o, 1, 0] : [a, -wv - o, 1, 0];
    B.at(X(cu), CZ); T.block('stahl', X(cu), Z(cv), ux, uz, w + 0.14, 0.07, y - 0.07, y + h + 0.07, D, { key: 'hDH', bottom: true });
    const d = (seite === 'o' || seite === 's' ? 1 : -1) * 0.04; B.box(X(cu + (ux ? 0 : d)), Z(cv + (ux ? d : 0)), ux, uz, w, 0.01, y, y + h, licht ? rgb('#e6cf9c') : rgb('#223039'), licht ? 'hG' : 'hW', true);
  };
  for (let k = 0; k < 3; k++) { const y = DECK + k * LAGE + 1.15; for (let i = 0; i < 6; i++) { scheibe('o', -4.5 + i * 1.8, y, 0.72, 0.9, (i * 7 + k * 5) % 4 === 0); if (k) scheibe('w', -4.5 + i * 1.8, y, 0.72, 0.9, (i * 5 + k * 3) % 4 === 0); } for (let i = 0; i < 5; i++) { const u = -36.8 + i * 2.35; if (!(k === 0 && i === 0)) scheibe('n', u, y, 0.72, 0.9, (i + k) % 3 === 0); if (k === 1 || (k === 0 && i > 1 && i < 4)) scheibe('s', u, y, 0.5, 0.6, (i + k) % 3 === 0); } }
  /** Stahltür mit Rahmen, Griff und Bullauge */
  const tuer = (seite, a, y) => {
    const [cu, cv, ux, uz] = seite === 's' ? [a, wv + 0.03, 1, 0] : seite === 'n' ? [a, -wv - 0.03, 1, 0] : [A[1] + 0.03, a, 0, 1]; const d = seite === 'n' ? -1 : 1; const P = (s, o, h) => [X(cu + ux * s + (ux ? 0 : o * d)), y + h, Z(cv + uz * s + (ux ? o * d : 0))]; B.at(X(cu), CZ);
    T.block('stahl', X(cu), Z(cv), ux, uz, 0.98, 0.08, y + 0.12, y + 2.12, D, { bottom: true }); T.block('stahl', ...[P(0, 0.05, 0)].flatMap((q) => [q[0], q[2]]), ux, uz, 0.8, 0.05, y + 0.2, y + 2.04, tone(rgb('#5b7f6a'), 0.95), { bottom: true, key: 'hDH' });
    const m = P(0, 0.09, 1.62); T.ring('stahl', m, T.sub(P(0, 1.09, 1.62), m), 0.16, 0.025, 14, 5, FARBE.zink); const g = P(0, 0.12, 1.05); T.ring('stahl', g, T.sub(P(0, 1.12, 1.05), g), 0.17, 0.018, 14, 4, FARBE.zink); T.pipe('stahl', P(0, 0.05, 1.05), P(0, 0.13, 1.05), 0.025, 6, FARBE.zink, { key: 'hDH' });
  };
  tuer('s', -36.6, DECK); tuer('n', -36.8, DECK); tuer('o', 0, DECK); tuer('s', -36.6, DECK + LAGE); tuer('s', -28, DECK + 2 * LAGE);
  // Kasten mit Feuerlöschschlauch, Rettungsringe
  for (const [u, s] of [[-31.2, 1], [-29.4, -1]]) { box('stahl', u, s * (wv + 0.14), 0.7, 0.24, DECK + 0.75, DECK + 1.5, FARBE.rot, { key: 'hDH' }); }
  // Außentreppen auf der Kaiseite, im Zickzack: Deck → B → C → Brückendeck
  const l1 = [Z(wv + 0.12), Z(wv + 1.27)]; const l2 = [Z(wv + 1.37), Z(wv + 2.52)]; const g0 = X(-31.1); const g1 = X(-26.9); const st = { quer: true, wange: CREME, geld: W };
  const yB = DECK + LAGE; const yC = yB + LAGE; const pl = { rand: CREME, geld: W, name: 'rost' };
  S.flight(...l1, g1, g0, DECK, yB, st); S.plate([X(-38.9), l1[0] - 0.12, g0, l2[1]], yB, { ...pl, zu: 'sw' }); S.rail([[g0, yB, l2[0]], [g0, yB, l2[1]]], { color: W });
  S.flight(...l2, X(-35.3), g0, yB, yC, st); S.plate([g0, l1[0] - 0.12, X(-25.2), l2[1]], yC, { ...pl, zu: 'so' }); S.rail([[g0, yC, l1[0]], [g0, yC, l1[1]]], { color: W });
  S.flight(...l1, g1, g0, yC, TOP, st); S.plate([X(-38.9), l1[0] - 0.12, g0, l2[1]], TOP, { ...pl, zu: 'sw' }); S.plate([g0, l2[0] - 0.05, X(-25.9), l2[1]], TOP, { ...pl, zu: 'so' }); S.rail([[g0, TOP, l2[0] - 0.02], [X(-25.9), TOP, l2[0] - 0.02]], { color: W });
  S.plate([X(-26), l1[0] - 0.12, X(-25.2), l1[0] + 0.02], yC, { ...pl }); S.rail([[X(-26), yC, l1[0] - 0.05], [X(-25.2), yC, l1[0] - 0.05]], { color: W });
  for (const [u, y1] of [[-38.7, TOP], [-31.2, TOP], [-25.5, yC]]) { pipe([u, DECK, wv + 2.5], [u, y1, wv + 2.5], 0.06, 8, CREME); hit(u - 0.07, u + 0.07, wv + 2.43, wv + 2.57, DECK, y1, { cam: false }); }
  // Brückendeck: Geländer hinten und an der Beckenseite, Rettungsboot
  S.rail([[X(A[0] + 0.06), TOP, l1[0] - 0.1], [X(A[0] + 0.06), TOP, Z(-wv + 0.06)], [X(-33.3), TOP, Z(-wv + 0.06)]], { color: W });
  S.plate([X(-34), Z(-HB + 0.1), X(-25.6), Z(-wv - 0.04)], yC, { ...pl, zu: 'nwo' });
  {
    const u = -29.8; const v = -7.1; const y = yC + 1.15; const seg = [[-3.3, 0.12], [-3.0, 0.55], [-2.2, 0.92], [-1.2, 1.05], [1.2, 1.05], [2.2, 0.92], [3.0, 0.55], [3.3, 0.12]]; B.at(X(u), CZ);
    for (let i = 0; i + 1 < seg.length; i++) { const [a, r] = seg[i]; const [b, q] = seg[i + 1]; for (let j = 0; j < 14; j++) { const f = (w, R) => { const c = Math.cos(w); const s = Math.sin(w); return [c * R, (s > 0 ? s * 0.95 : s * 1.05) * R]; }; const w0 = (j / 14) * Math.PI * 2; const w1 = ((j + 1) / 14) * Math.PI * 2; const p = (x, w, R) => { const e = f(w, R); return [X(u + x), y + e[1], Z(v + e[0])]; }; const m = (w) => [0, Math.sin(w), Math.cos(w)]; B.layer = T.lage('stahl'); B.smooth('hH', [p(a, w0, r), p(b, w0, q), p(b, w1, q), p(a, w1, r)], [m(w0), m(w0), m(w1), m(w1)], FARBE.orange, [0, 0, 1, 0, 1, 0.3, 0, 0.3]); } }
    box('stahl', u - 0.9, v, 1.5, 1.1, y + 0.85, y + 1.35, FARBE.orange); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) B.box(X(u - 1.6 + i * 1.05), Z(v + s * 0.98), 1, 0, 0.42, 0.06, y + 0.28, y + 0.5, rgb('#1c262c'), 'hD', true);
    for (const e of [-2.4, 2.4]) { box('stahl', u + e, v, 0.16, 1.8, yC, yC + 0.42, CREME); pipe([u + e, yC, -wv - 0.25], [u + e, yC + 3.0, -wv - 0.3], 0.1, 8, CREME); pipe([u + e, yC + 3.0, -wv - 0.3], [u + e, yC + 3.15, v - 0.3], 0.09, 8, CREME); pipe([u + e, yC + 3.1, v], [u + e, y + 0.9, v], 0.025, 5, FARBE.eisen); }
    hit(u - 3.2, u + 3.2, v - 1.0, v + 1.0, yC, y + 1.3, { cam: false });
  }
  // Schornstein mit Streifen und Zeichen
  { const u = -35.9; const h = TOP + 5.2; box('stahl', u, -1.2, 2.9, 3.4, TOP, h, rgb('#d9822c')); box('stahl', u, -1.2, 2.94, 3.44, h - 1.1, h - 0.25, W); box('stahl', u, -1.2, 3.1, 3.6, h, h + 0.12, FARBE.schwarz); for (const s of [-1, 1]) for (const e of [-0.6, 0.6]) pipe([u + e, h, -1.2 + s * 0.7], [u + e - 0.25, h + 1.0, -1.2 + s * 0.7], 0.2, 10, FARBE.schwarz, { ends: true }); hit(u - 1.45, u + 1.45, -2.9, 0.5, TOP, h); B.at(X(u), CZ); for (const s of [-1, 1]) T.decal('wal', [X(u), h - 2.2, Z(-1.2 + s * 1.725)], [s, 0, 0], [0, 1, 0], 1.9, 1.2, W); for (let i = 0; i < 6; i++) box('stahl', u + 1.47, -1.2, 0.04, 2.4, TOP + 0.6 + i * 0.22, TOP + 0.74 + i * 0.22, FARBE.schwarz, { key: 'hDH' }); }

  bruecke();

  // ---------------------------------------------------------- Festmacherleinen
  const land = (s) => [604 + s, Y + 0.36, 472.62]; // Poller im Abstand s von der Ecke (harbor.js)
  const leine = (a, b, haeng) => { let p = a; const n = 9; for (let i = 1; i <= n; i++) { const t = i / n; const q = [0, 1, 2].map((k) => a[k] + (b[k] - a[k]) * t); q[1] -= Math.sin(Math.PI * t) * haeng; B.at(q[0], CZ); T.pipe('stahl', p, q, 0.045, 5, rgb('#c9b98e')); p = q; } };
  leine([X(-41.4), DECK + 0.95, Z(6.6)], land(12.9), 0.25); leine([X(-38.5), DECK + 0.95, Z(7.9)], land(30.1), 0.5); leine([X(38.4), BACK + 0.9, Z(3.0)], land(90.3), 0.6); leine([X(31.2), BACK + 0.95, Z(6.45)], land(73.1), 0.7);
  (live.metall ||= []).push([X(-L), Z(-HB), X(L), Z(HB), DECK - 0.15]);

  /** Kommandobrücke: rundum verglast, Pult mit Steuerrad, Karten- und Funkecke */
  function bruecke() {
    const U = [-33.2, -26.3]; const b = 5.05; const y = TOP; const h = 2.72; const uc = (U[0] + U[1]) / 2; const l = U[1] - U[0]; const s0 = y + 1.0; const s1 = y + 2.2;
    const HELL = rgb('#e9e4d8'); const im = (f) => { T.innen(true); f(); T.innen(false); };
    box('stahl', uc, 0, l, 2 * b, y - 0.02, y + 0.03, rgb('#54616a'), { top: 'stahl' }); im(() => { box('glatt', uc, 0, l - 0.08, 2 * b - 0.08, y + 0.03, y + 0.036, rgb('#5d6f78')); box('glatt', uc, 0, l, 2 * b, y + h - 0.02, y + h - 0.012, rgb('#eceae4')); for (let i = 1; i < 6; i++) box('glatt', uc, -b + i * 1.68, l, 0.03, y + h - 0.028, y + h - 0.02, rgb('#c9c6bd'), { key: 'hDH' }); });
    box('stahl', uc + 0.15, 0, l + 0.9, 2 * b + 0.7, y + h, y + h + 0.16, W); box('stahl', uc + 0.15, 0, l + 0.94, 2 * b + 0.74, y + h + 0.02, y + h + 0.09, BLAU, { key: 'hDH' });
    hit(U[0], U[1] + 0.4, -b, b, y + h, y + h + 0.16, { ceil: true });
    // Wand mit Verkleidung innen (glatt, mit Raumlicht)
    const wand = (u0, u1, v0, v1, y0, y1, c = W) => {
      const u = (u0 + u1) / 2; const v = (v0 + v1) / 2; const du = Math.max(0.08, u1 - u0); const dv = Math.max(0.08, v1 - v0); box('stahl', u, v, du, dv, y0, y1, c);
      const n = Math.abs(u - U[1]) < 0.01 ? [-1, 0] : Math.abs(u - U[0]) < 0.01 ? [1, 0] : [0, v > 0 ? -1 : 1];
      im(() => box('glatt', u + n[0] * 0.05, v + n[1] * 0.05, n[0] ? 0.03 : du, n[1] ? 0.03 : dv, y0, y1, HELL));
    };
    const voll = (u0, u1, v0, v1) => hit(Math.min(u0, u1) - 0.05, Math.max(u0, u1) + 0.05, v0 - 0.05, v1 + 0.05, y, y + h);
    const glas = (a, c, y0, y1) => { const q = (p, k) => [X(p[0]), k, Z(p[1])]; B.at(X(-30), CZ); B.quad('hX', q(a, y0), q(c, y0), q(c, y1), q(a, y1), G); B.quad('hX', q(c, y0), q(a, y0), q(a, y1), q(c, y1), G); };
    // vorn: Brüstung, sieben Scheiben, Sturz
    wand(U[1], U[1], -b, b, y, s0); wand(U[1], U[1], -b, b, s1, y + h); for (let i = 0; i <= 7; i++) wand(U[1], U[1], -b + (i * 2 * b) / 7 - 0.05, -b + (i * 2 * b) / 7 + 0.05, s0, s1); glas([U[1], -b], [U[1], b], s0, s1); voll(U[1], U[1], -b, b);
    for (const i of [1, 3, 5]) pipe([U[1] + 0.07, s1 - 0.05, -b + (i + 0.5) * 2 * b / 7], [U[1] + 0.07, s0 + 0.35, -b + (i + 0.5) * 2 * b / 7 + 0.35], 0.012, 4, FARBE.schwarz, { key: 'hDH' }); // Scheibenwischer
    // Seiten; Kaiseite mit offener Tür
    const TU = [-32.7, -31.7];
    wand(U[0], U[1], -b, -b, y, s0); wand(U[0], U[1], -b, -b, s1, y + h); glas([U[0], -b], [U[1], -b], s0, s1); for (let i = 0; i <= 4; i++) wand(U[0] + (i * l) / 4 - 0.05, U[0] + (i * l) / 4 + 0.05, -b, -b, s0, s1); voll(U[0], U[1], -b, -b);
    wand(U[0], TU[0], b, b, y, y + h); wand(TU[1], U[1], b, b, y, s0); wand(TU[1], U[1], b, b, s1, y + h); wand(TU[0], TU[1], b, b, y + 2.1, y + h); glas([TU[1], b], [U[1], b], s0, s1); for (let i = 0; i <= 3; i++) { const u = TU[1] + (i * (U[1] - TU[1])) / 3; wand(u - 0.05, u + 0.05, b, b, s0, s1); } voll(U[0], TU[0] - 0.05, b, b); voll(TU[1] + 0.05, U[1], b, b); hit(TU[0], TU[1], b - 0.05, b + 0.05, y + 2.1, y + h);
    box('stahl', TU[0] - 0.03, b + 0.5, 0.05, 0.92, y + 0.06, y + 2.06, tone(rgb('#5b7f6a'), 0.95)); hit(TU[0] - 0.08, TU[0] + 0.02, b, b + 0.95, y, y + 2.1, { cam: false }); // Tür nach außen aufgeschlagen
    // hinten: geschlossen, zwei Fenster
    wand(U[0], U[0], -b, b, y, y + h); voll(U[0], U[0], -b, b); for (const v of [-3.4, 2.6]) { B.at(X(U[0]), CZ); for (const o of [-0.05, 0.075]) { B.box(X(U[0] + o), Z(v), 0, 1, 1.1, 0.01, s0 + 0.1, s1 - 0.1, rgb('#223039'), 'hW', true); if (o > 0) im(() => { for (const [a, w, c, e] of [[0, 1.24, s0 + 0.03, 0.07], [0, 1.24, s1 - 0.1, 0.07], [-0.58, 0.07, s0 + 0.03, 1.14], [0.58, 0.07, s0 + 0.03, 1.14]]) box('glatt', U[0] + 0.08, v + a, 0.05, w, c, c + e, rgb('#8d979c'), { key: 'hDH' }); }); } }
    // Pult
    T.innen(true);
    const P = rgb('#59666d'); const pu = U[1] - 0.72; const DUN = rgb('#23282b');
    box('glatt', pu, 0, 0.62, 7.6, y, y + 0.92, P, { top: 'glatt', topColor: tone(P, 0.8) }); box('glatt', pu + 0.22, 0, 0.18, 7.6, y + 0.92, y + 1.05, DUN); hit(pu - 0.32, pu + 0.34, -3.8, 3.8, y, y + 1.05, { cam: false });
    const schirm = (v, w, kind) => {
      const c = [X(pu + 0.12), y + 1.18, Z(v)]; B.at(c[0], CZ); B.box(c[0], c[2], 0, 1, w + 0.06, 0.05, c[1] - 0.19, c[1] + 0.19, [0.06, 0.07, 0.08], 'hD', true); const o = c[0] - 0.03; B.box(o, c[2], 0, 1, w, 0.004, c[1] - 0.16, c[1] + 0.16, kind === 0 ? [0.04, 0.22, 0.12] : kind === 1 ? [0.12, 0.3, 0.45] : [0.3, 0.32, 0.3], 'hG', true);
      if (kind === 0) for (const r of [0.05, 0.1, 0.145]) T.ring('glatt', [o - 0.006, c[1], c[2]], [1, 0, 0], r, 0.0022, 20, 3, [0.2, 0.9, 0.4]);
      else for (let i = 0; i < 5; i++) B.box(o - 0.005, c[2] - w * 0.38 + i * w * 0.19, 0, 1, w * 0.1, 0.003, c[1] - 0.12, c[1] - 0.12 + 0.05 + ((i * 7) % 5) * 0.035, kind === 1 ? [0.5, 0.85, 1] : [0.95, 0.75, 0.2], 'hG', true);
    };
    schirm(-2.9, 0.5, 1); schirm(-1.9, 0.46, 0); schirm(1.7, 0.46, 0); schirm(2.6, 0.5, 2); schirm(3.3, 0.4, 1);
    for (let i = 0; i < 26; i++) { const v = -3.4 + i * 0.27; if (Math.abs(v) < 0.75) continue; B.box(X(pu - 0.16), Z(v), 0, 1, 0.05, 0.05, y + 0.92, y + 0.937, [[0.9, 0.2, 0.1], [0.15, 0.75, 0.3], [0.95, 0.7, 0.1], [0.85, 0.85, 0.8]][(i * 5) % 4], 'hG'); }
    // Steuerstand, Fahrhebel, Kompass
    box('glatt', pu - 0.42, 0, 0.3, 0.6, y, y + 0.98, P); const w0 = [X(pu - 0.66), y + 1.12, CZ]; T.ring('holz', w0, [1, -0.35, 0], 0.27, 0.02, 20, 6, rgb('#6d4a2c'), { key: 'hDH' }); T.pipe('glatt', w0, [X(pu - 0.45), y + 1.02, CZ], 0.03, 8, FARBE.zink, { key: 'hDH', ends: true }); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; T.pipe('holz', w0, [w0[0] - Math.sin(a) * 0.09, w0[1] + Math.sin(a) * 0.26, w0[2] + Math.cos(a) * 0.28], 0.012, 5, rgb('#6d4a2c'), { key: 'hDH' }); } hit(pu - 0.75, pu - 0.25, -0.32, 0.32, y, y + 1.2, { cam: false });
    for (const v of [0.85, 1.05]) { pipe([pu - 0.1, y + 0.92, v], [pu - 0.02, y + 1.14, v], 0.016, 5, FARBE.zink, { key: 'hDH' }); const q = [X(pu - 0.02), Z(v)]; T.drum('glatt', ...q, [[0.03, y + 1.12], [0.04, y + 1.16], [0, y + 1.2]], 8, FARBE.schwarz, { key: 'hDH' }); }
    T.drum('glatt', X(pu + 0.1), Z(-0.8), [[0.12, y + 0.92], [0.12, y + 1.04], [0.1, y + 1.09], [0, y + 1.12]], 14, rgb('#d9b04a'), { key: 'hDH' });
    // zwei Kapitänsstühle
    for (const v of [-2.3, 2.2]) { const u = pu - 1.35; pipe([u, y, v], [u, y + 0.55, v], 0.05, 8, FARBE.zink); box('glatt', u, v, 0.5, 0.5, y, y + 0.05, FARBE.eisen, { key: 'hDH' }); box('glatt', u, v, 0.52, 0.54, y + 0.55, y + 0.68, DUN); box('glatt', u - 0.26, v, 0.12, 0.52, y + 0.62, y + 1.32, DUN); box('glatt', u - 0.27, v, 0.1, 0.3, y + 1.34, y + 1.52, DUN); for (const s of [-1, 1]) box('glatt', u + 0.02, v + s * 0.31, 0.42, 0.08, y + 0.84, y + 0.9, DUN, { key: 'hDH' }); hit(u - 0.32, u + 0.26, v - 0.34, v + 0.34, y, y + 1.3, { cam: false }); }
    // Kartentisch mit Seekarte, Funkschrank, Uhr, Lampe, Kaffeebecher, Feuerlöscher
    const ku = U[0] + 0.62; box('holz', ku, -3.2, 1.0, 2.2, y, y + 0.95, rgb('#7a5a3c'), { top: 'holz', topColor: rgb('#93714e') }); hit(ku - 0.5, ku + 0.5, -4.3, -2.1, y, y + 0.95, { cam: false }); B.at(X(ku), CZ); T.decal('karte', [X(ku + 0.04), y + 0.96, Z(-3.2)], [0, 0, 1], [-1, 0, 0], 1.5, 0.8, [1, 1, 1]); T.pipe('glatt', [X(ku + 0.3), y + 0.97, Z(-2.75)], [X(ku + 0.1), y + 0.975, Z(-2.45)], 0.008, 4, rgb('#d9b04a'), { key: 'hDH' });
    T.drum('glatt', X(ku - 0.25), Z(-2.3), [[0.04, y + 0.95], [0.042, y + 1.05], [0.032, y + 1.045], [0, y + 1.0]], 10, FARBE.rot, { key: 'hDH' }); pipe([U[0] + 0.05, y + 1.75, -3.2], [ku - 0.05, y + 1.7, -3.2], 0.015, 5, FARBE.zink, { key: 'hDH' }); T.drum('glatt', X(ku), Z(-3.2), [[0.12, y + 1.58], [0.05, y + 1.72], [0, y + 1.73]], 10, tone(rgb('#5b7f6a'), 0.8), { key: 'hDH' }); B.cyl(X(ku), Z(-3.2), 0.09, 0.09, y + 1.575, y + 1.585, 8, [1, 0.9, 0.65], 'hG');
    box('glatt', U[0] + 0.32, 0.6, 0.5, 1.5, y, y + 1.9, DUN); hit(U[0], U[0] + 0.6, -0.18, 1.38, y, y + 1.9, { cam: false }); for (let i = 0; i < 5; i++) { B.at(X(U[0]), CZ); T.block('glatt', X(U[0] + 0.58), Z(0.6), 0, 1, 1.36, 0.03, y + 0.2 + i * 0.33, y + 0.47 + i * 0.33, P, { key: 'hDH', bottom: true }); for (let k = 0; k < 7; k++) B.box(X(U[0] + 0.6), Z(0.05 + k * 0.17), 0, 1, 0.05, 0.012, y + 0.33 + i * 0.33, y + 0.37 + i * 0.33, [[0.2, 0.85, 0.35], [0.95, 0.6, 0.1], [0.2, 0.55, 0.95]][(i + k * 2) % 3], 'hG', true); }
    T.pipe('glatt', [X(U[0] + 0.05), y + 2.35, Z(0.6)], [X(U[0] + 0.12), y + 2.35, Z(0.6)], 0.17, 16, W, { key: 'hDH', ends: true }); T.balken('glatt', [X(U[0] + 0.135), y + 2.35, Z(0.6)], [X(U[0] + 0.135), y + 2.46, Z(0.62)], 0.012, 0.012, DUN, { key: 'hDH' }); T.balken('glatt', [X(U[0] + 0.135), y + 2.35, Z(0.6)], [X(U[0] + 0.135), y + 2.32, Z(0.72)], 0.01, 0.01, DUN, { key: 'hDH' });
    T.drum('glatt', X(U[0] + 0.2), Z(3.9), [[0.075, y + 0.25], [0.08, y + 0.3], [0.08, y + 0.72], [0.03, y + 0.8], [0, y + 0.82]], 10, FARBE.rot, { key: 'hDH' });
    for (const v of [-2.6, 0, 2.6]) B.box(X(uc), Z(v), 1, 0, 1.3, 0.22, y + h - 0.05, y + h - 0.02, [0.95, 0.96, 0.92], 'hG', true);
    T.innen(false);
    // Nock (Ausguck) mit Peilkompass, Positionslichter
    T.drum('stahl', X(-26.6), Z(wv + 2.05), [[0.12, y], [0.1, y + 1.05], [0.17, y + 1.1], [0.17, y + 1.22], [0, y + 1.27]], 12, CREME); hit(-26.75, -26.45, wv + 1.9, wv + 2.2, y, y + 1.25, { cam: false });
    B.box(X(-26.0), Z(b + 0.42), 1, 0, 0.3, 0.16, y + h - 0.3, y + h - 0.08, [0.1, 0.9, 0.35], 'hG', true); B.box(X(-26.0), Z(-b - 0.42), 1, 0, 0.3, 0.16, y + h - 0.3, y + h - 0.08, [0.95, 0.12, 0.08], 'hG', true);
    // Mast mit Radar, Antennen, Horn
    const t = y + h + 0.16; pipe([-30.6, t, 0], [-30.6, t + 5.4, 0], 0.17, 10, CREME, { r1: 0.09 }); for (const s of [-1, 1]) { pipe([-30.6, t + 2.6, 0], [-31.6, t, s * 1.4], 0.05, 6, CREME); pipe([-30.6, t + 3.9, 0], [-30.6, t + 3.9, s * 1.7], 0.045, 6, CREME); pipe([-30.6, t + 3.9, s * 1.6], [-30.6, t + 5.3, s * 1.6], 0.018, 4, W); }
    box('stahl', -30.0, 0, 0.9, 0.7, t + 2.5, t + 2.58, CREME); B.at(X(-30), CZ); T.drum('stahl', X(-29.9), CZ, [[0.16, t + 2.58], [0.13, t + 2.9], [0, t + 2.92]], 10, W); T.block('stahl', X(-29.9), CZ, 0.5, 0.866, 2.5, 0.16, t + 2.92, t + 3.1, W, { bottom: true });
    pipe([-30.3, t + 1.7, 0], [-29.7, t + 1.7, 0], 0.06, 10, rgb('#d9b04a'), { r1: 0.17 }); for (const [u, v, r] of [[-32.4, 3.4, 0.42], [-32.2, -3.2, 0.55]]) T.drum('stahl', X(u), Z(v), [[r * 0.5, t], [r * 0.5, t + 0.25], [r, t + 0.3], [r, t + 0.3 + r * 0.6], [r * 0.7, t + 0.3 + r * 1.3], [0, t + 0.3 + r * 1.6]], 14, W);
    live.beacons.push({ x: X(-30.6), y: t + 5.5, z: CZ });
    (live.zones ||= []).push({ cx: X(uc), cz: CZ, ux: 1, uz: 0, hl: l / 2 + 0.05, hw: b + 0.1, minY: y - 0.4, maxY: y + 1.2, dist: 2.7 });
  }
  void rnd; void V;
}
