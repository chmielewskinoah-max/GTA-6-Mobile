import { addLadder } from '../leitern.js';
import { polyCollider } from '../polybox.js';
import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';

// Alter Drehkran auf dem Mittelpier, Wahrzeichen des Hafens: genietetes Portal, durch das Autos fahren können,
// Gitterturm mit Treppe innen, Galerie zum Umschauen, darüber der drehbare Aufbau mit Maschinenhaus, Kabine und
// langem Gitterausleger. Alles außer dem Aufbau steht achsparallel zur Karte.

const PORTAL = 6.4;      // Höhe des Portals (Unterkante der Bühne)
const GAL = 17.2;        // Galerie über dem Kai
const DREH = 20.3;       // Boden des drehbaren Aufbaus
const TB = 2.6;          // halbe Breite des Turms

/** o: { x, z, dir (Richtung des Auslegers als Winkel, 0 = +x), lang, steil } */
export function buildOldCrane(kit, T, S, Y, { x, z, dir, lang = 29, steil = 0.7 }) {
  const { B, colliders, tone, live } = kit;
  const G = rgb('#84b3a4'); const D = tone(G, 0.7); const ROST = rgb('#8a5a3c'); const CREME = rgb('#d9cfae'); const nah = { key: 'hDH' };
  const hit = (cx, cz, w, d, y0, y1, e = {}) => colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, minY: Y + y0, maxY: Y + y1, cam: false, ...e });
  const box = (cx, cz, w, d, y0, y1, c, e = {}) => T.block('stahl', cx, cz, 1, 0, w, d, Y + y0, Y + y1, c, { bottom: true, ...e });
  const stab = (a, b, r = 0.07, c = G, e = {}) => T.pipe('stahl', [a[0], Y + a[1], a[2]], [b[0], Y + b[1], b[2]], r, 5, c, e);
  B.at(x, z);

  // ---------------------------------------------------------- Fundamente und Portal
  const P = 4.6; // halber Abstand der Beine
  for (const s of [-1, 1]) for (const t of [-1, 1]) {
    const px = x + s * P; const pz = z + t * P;
    T.block('beton', px, pz, 1, 0, 2.0, 2.0, Y - 0.1, Y + 0.7, FARBE.beton); hit(px, pz, 2.0, 2.0, -1, 0.7);
    for (const a of [-1, 1]) for (const b of [-1, 1]) T.drum('stahl', px + a * 0.62, pz + b * 0.62, [[0.06, Y + 0.7], [0.06, Y + 0.78], [0, Y + 0.79]], 6, ROST, nah);
    box(px, pz, 1.4, 1.4, 0.7, 0.8, D);
    // Bein: vier Winkel mit Bindeblechen, läuft nach innen
    const top = [x + s * (TB + 0.1), z + t * (TB + 0.1)]; const at = (h, a, b) => { const k = (h - 0.8) / (PORTAL - 0.8); const w = 0.48 * (1 - 0.25 * k); return [px + (top[0] - px) * k * 0.8 + a * w, h, pz + (top[1] - pz) * k * 0.8 + b * w]; };
    const w3 = (p) => [p[0], Y + p[1], p[2]];
    for (const a of [-1, 1]) for (const b of [-1, 1]) T.balken('stahl', w3(at(0.8, a, b)), w3(at(PORTAL, a, b)), 0.13, 0.13, G);
    for (let i = 0; i < 7; i++) { const h0 = 0.95 + i * 0.78; const h1 = h0 + 0.7; const Q = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; for (let k = 0; k < 4; k++) { const a = Q[k]; const b = Q[(k + 1) % 4]; T.balken('stahl', w3(at(h0, ...a)), w3(at(h1, ...b)), 0.02, 0.1, G, nah); T.balken('stahl', w3(at(h1, ...a)), w3(at(h0, ...b)), 0.02, 0.1, D, nah); } }
    const m = at(PORTAL / 2, 0, 0); hit(m[0], m[2], 1.7, 1.7, 0.7, PORTAL, { cam: true });
    // Warnstreifen
    T.block('streif', px, pz, 1, 0, 2.03, 2.03, Y + 0.28, Y + 0.6, [1, 1, 1], nah);
  }
  // Bühne auf dem Portal, mit Randträgern und Bögen zwischen den Beinen
  const B0 = 4.1; const lo = PORTAL; const hi = PORTAL + 0.75;
  for (const s of [-1, 1]) { box(x, z + s * B0, 2 * B0 + 0.4, 0.4, lo, hi, G); box(x + s * B0, z, 0.4, 2 * B0 - 0.4, lo, hi, G); box(x, z + s * TB, 2 * B0, 0.3, lo + 0.1, hi - 0.05, D); }
  for (const s of [-1, 1]) for (const [ax, d] of [[0, 1], [1, 0]]) for (const t of [-1, 1]) { // Voutenbleche an den Ecken
    const a = ax ? [x + s * B0, lo, z + t * (B0 - 0.6)] : [x + t * (B0 - 0.6), lo, z + s * B0]; const b = ax ? [x + s * B0, lo - 1.4, z + t * (B0 - 0.05)] : [x + t * (B0 - 0.05), lo - 1.4, z + s * B0]; const c = ax ? [x + s * B0, lo, z + t * (B0 - 1.9)] : [x + t * (B0 - 1.9), lo, z + s * B0];
    const V = (p) => [p[0], Y + p[1], p[2]]; T.face('stahl', V(b), V(c), V(a), V(a), G, { uv: [0, 0, 0.4, 0.4, 0.2, 0.4, 0.2, 0.4] }); T.face('stahl', V(c), V(b), V(a), V(a), G, { uv: [0, 0, 0.4, 0.4, 0.2, 0.4, 0.2, 0.4] }); void d;
  }
  // Boden der Bühne: vier Platten um den Turm, im Turm ein Podest; die Treppe vom Kai kommt an der Nordseite an
  // (die Fahrbahn läuft entlang x unter dem Portal hindurch und bleibt frei)
  const F0 = PORTAL + 0.8; const y0 = Y + F0; const mx = x - 0.7; // Achse des ersten Laufs im Turm
  S.plate([x - B0, z - B0, x - TB, z + B0], y0, { rand: G, zu: 'w' }); S.plate([x + TB, z - B0, x + B0, z + B0], y0, { rand: G, zu: 'o' });
  S.plate([x - TB, z + TB, x + TB, z + B0], y0, { rand: G }); S.plate([x - TB, z - B0, x + TB, z - TB], y0, { rand: G }); S.plate([x - TB, z - TB, x + TB, z + TB], y0, { rand: G });
  S.rail([[x - B0, y0, z + B0], [x + B0, y0, z + B0]]); S.rail([[x - B0, y0, z - B0], [mx - 0.55, y0, z - B0]]); S.rail([[mx + 0.55, y0, z - B0], [x + B0, y0, z - B0]]);
  // Treppe vom Kai: zwei Läufe entlang x mit Podest
  const tz = z - B0 - 1.15; const ym = Y + F0 / 2;
  S.plate([mx - 0.55, tz - 0.5, mx + 0.55, z - B0], y0, { rand: G, zu: 'n' }); S.rail([[mx - 0.55, y0, tz + 0.5], [mx - 0.55, y0, z - B0]]); S.rail([[mx + 0.55, y0, tz - 0.5], [mx + 0.55, y0, z - B0]]);
  S.flight(tz - 0.5, tz + 0.5, mx - 5.75, mx - 0.55, ym, y0, { wange: G, quer: true });
  S.plate([mx - 6.85, tz - 1.65, mx - 5.75, tz + 0.5], ym, { rand: G, zu: 'ws' }); S.rail([[mx - 6.85, ym, tz - 1.65], [mx - 5.75, ym, tz - 1.65]]);
  S.flight(tz - 1.65, tz - 0.65, mx - 0.55, mx - 5.75, Y + 0.02, ym, { wange: G, quer: true });
  for (const [a, b] of [[mx - 6.8, tz - 1.6], [mx - 6.8, tz + 0.45], [mx - 5.8, tz + 0.45]]) { box(a, b, 0.12, 0.12, 0, F0 / 2 - 0.1, G); hit(a, b, 0.14, 0.14, -1, F0 / 2 - 0.1); }

  // ---------------------------------------------------------- Gitterturm mit Treppe
  const N = 5; const STUFE = (GAL - F0) / N;
  for (const s of [-1, 1]) for (const t of [-1, 1]) { box(x + s * TB, z + t * TB, 0.3, 0.3, F0, DREH - 0.9, G); hit(x + s * TB, z + t * TB, 0.32, 0.32, F0, DREH - 0.9); }
  const seite = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]];
  for (let k = 0; k <= N; k++) {
    const h = F0 + k * STUFE; const h1 = Math.min(DREH - 1.0, h + STUFE);
    seite.forEach(([a, b, c, d], i) => {
      const p = [x + a * TB, z + b * TB]; const q = [x + c * TB, z + d * TB];
      if (k) T.balken('stahl', [p[0], Y + h, p[1]], [q[0], Y + h, q[1]], 0.16, 0.2, G);
      if (k === 0 && i === 0) return; // hier geht es hinein
      if (k === N && !(i % 2)) return;
      const e = k === N ? 0.4 : 0.1; stab([p[0], h + e, p[1]], [q[0], h1 - 0.1, q[1]], 0.06, G); stab([q[0], h + e, q[1]], [p[0], h1 - 0.1, p[1]], 0.06, D);
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; T.block('stahl', m[0], m[1], i % 2 ? 0 : 1, i % 2 ? 1 : 0, 0.42, 0.1, Y + (h + e + h1 - 0.1) / 2 - 0.2, Y + (h + e + h1 - 0.1) / 2 + 0.2, D, nah); // Knotenblech
    });
    for (const [a, b, c, d] of k && k < N ? seite.slice(k === 1 ? 1 : 0) : []) { const p = [x + a * TB, z + b * TB]; const q = [x + c * TB, z + d * TB]; hit((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.abs(q[0] - p[0]) + 0.1, Math.abs(q[1] - p[1]) + 0.1, F0 + k * STUFE - 0.1, F0 + k * STUFE + 1.05, { cam: false }); }
  }
  // Läufe im Turm: hin und her entlang z, Podeste an den Enden
  const L = 1.55; // Beginn der Podeste
  for (let k = 0; k < N; k++) {
    const h = Y + F0 + k * STUFE; const s = k % 2 ? -1 : 1; const a = x + (k % 2 ? 0.1 : -1.3); const auf = s > 0 ? [z - L, z + L] : [z + L, z - L];
    S.flight(a, a + 1.2, auf[0], auf[1], h, h + STUFE, { wange: G, gel: 'wo' });
    if (k < N - 1) S.plate(s > 0 ? [x - 1.5, z + L, x + 1.5, z + TB - 0.15] : [x - 1.5, z - TB + 0.15, x + 1.5, z - L], h + STUFE, { rand: G });
  }
  // ---------------------------------------------------------- Galerie rund um den Turm (oben an der Südseite angekommen)
  const yg = Y + GAL; const R = TB + 1.75;
  S.plate([x - R, z + L, x + R, z + R], yg, { rand: G, zu: 'swo' }); S.plate([x - R, z - R, x + R, z - TB + 0.1], yg, { rand: G, zu: 'nwo' }); S.plate([x - R, z - TB + 0.1, x - TB + 0.1, z + L], yg, { rand: G, zu: 'w' }); S.plate([x + TB - 0.1, z - TB + 0.1, x + R, z + L], yg, { rand: G, zu: 'o' });
  for (const s of [-1, 1]) S.rail([[x + s * (TB - 0.1), yg, z - TB + 0.1], [x + s * (TB - 0.1), yg, z + L]]); S.rail([[x - TB + 0.1, yg, z - TB + 0.1], [x + TB - 0.1, yg, z - TB + 0.1]]); S.rail([[x - TB + 0.1, yg, z + L], [x - 1.35, yg, z + L]]); S.rail([[x - 0.05, yg, z + L], [x + TB - 0.1, yg, z + L]]);
  for (const s of [-1, 1]) for (const t of [-1, 0, 1]) { stab([x + s * (R - 0.1), GAL - 0.15, z + t * (R - 0.5)], [x + s * TB, GAL - 1.7, z + t * TB], 0.05, G); stab([x + t * (R - 0.5), GAL - 0.15, z + s * (R - 0.1)], [x + t * TB, GAL - 1.7, z + s * TB], 0.05, G); }

  // ---------------------------------------------------------- Drehkranz und Aufbau (gedreht um dir)
  const c = Math.cos(dir); const s1 = Math.sin(dir); const p = (u, v, h) => [x + u * c - v * s1, Y + h, z + u * s1 + v * c];
  const gb = (name, u, v, l, w, h0, h1, col, e = {}) => { const q = p(u, v, 0); T.block(name, q[0], q[2], c, s1, l, w, Y + h0, Y + h1, col, { bottom: true, ...e }); };
  const gh = (u, v, l, w, h0, h1, e = {}) => colliders.push(polyCollider([p(u - l / 2, v - w / 2, 0), p(u + l / 2, v - w / 2, 0), p(u + l / 2, v + w / 2, 0), p(u - l / 2, v + w / 2, 0)].map((q) => [q[0], q[2]]), Y + h0, Y + h1, { cam: false, ...e }));
  T.drum('stahl', x, z, [[TB + 0.45, Y + DREH - 1.0], [TB + 0.45, Y + DREH - 0.75], [2.2, Y + DREH - 0.72], [2.2, Y + DREH - 0.32], [2.75, Y + DREH - 0.3], [2.75, Y + DREH - 0.12], [0, Y + DREH - 0.12]], 26, D);
  T.face('stahl', [x - TB - 0.3, Y + DREH - 1.0, z - TB - 0.3], [x + TB + 0.3, Y + DREH - 1.0, z - TB - 0.3], [x + TB + 0.3, Y + DREH - 1.0, z + TB + 0.3], [x - TB - 0.3, Y + DREH - 1.0, z + TB + 0.3], tone(D, 0.6));
  hit(x, z, 2 * TB + 0.6, 2 * TB + 0.6, DREH - 1.0, DREH - 0.12);
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; T.block('stahl', x + Math.cos(a) * 2.74, z + Math.sin(a) * 2.74, -Math.sin(a), Math.cos(a), 0.16, 0.12, Y + DREH - 0.3, Y + DREH - 0.13, FARBE.eisen, nah); }
  // Plattform: Riffelblech mit Rand und Geländer, Loch gibt es keines, die Leiter kommt an der Seite an
  gb('rost', -1.6, 0, 9.6, 5.0, DREH - 0.12, DREH, FARBE.zink); for (const v of [-2.5, 2.5]) gb('stahl', -1.6, v, 9.7, 0.14, DREH - 0.3, DREH + 0.08, G); for (const u of [-6.4, 3.2]) gb('stahl', u, 0, 0.14, 5.0, DREH - 0.3, DREH + 0.08, G);
  gh(-1.6, 0, 9.6, 5.0, DREH - 0.3, DREH);
  const gl = (a, b) => S.rail([p(a[0], a[1], DREH), p(b[0], b[1], DREH)]);
  gl([3.15, -2.45], [2.05, -2.45]); gl([1.15, -2.45], [-6.35, -2.45]); gl([-6.35, -2.45], [-6.35, 2.45]); gl([-6.35, 2.45], [0.2, 2.45]); gl([3.15, -2.45], [3.15, -1.0]);
  // Leiter von der Galerie herauf, mit Rückenbügeln
  { const q = p(1.6, -2.62, 0); addLadder(q[0], q[2], s1, -c, yg, Y + DREH, { tief: 0.3, farbe: '#e3ab1c' }); }
  // Maschinenhaus: gewelltes Blech, Pultdach, Tür, Fenster, Lüfter
  const M0 = DREH; const M1 = DREH + 3.1;
  gb('blech', -3.4, 0, 5.2, 3.3, M0, M1, G); gb('stahl', -3.4, 0, 5.3, 3.4, M0, M0 + 0.25, D); gb('stahl', -3.4, 0, 5.7, 3.8, M1, M1 + 0.16, ROST); gb('stahl', -3.4, 0, 5.2, 0.5, M1 + 0.16, M1 + 0.3, ROST); gh(-3.4, 0, 5.2, 3.3, DREH, M1 + 0.16, { cam: true });
  for (const v of [-1, 1]) { gb('stahl', -1.7, v * 1.67, 0.9, 0.05, M0 + 0.05, M0 + 2.05, CREME); gb('stahl', -1.38, v * 1.71, 0.05, 0.05, M0 + 0.95, M0 + 1.1, FARBE.schwarz, nah); for (const u of [-3.4, -4.9]) { gb('stahl', u, v * 1.67, 1.1, 0.05, M0 + 1.2, M0 + 2.2, CREME); for (const k of [-0.26, 0.26]) gb('glatt', u + k, v * 1.7, 0.44, 0.03, M0 + 1.28, M0 + 2.12, [0.08, 0.12, 0.14]); } }
  for (const v of [-0.8, 0.8]) for (let i = 0; i < 5; i++) gb('stahl', -6.03, v, 0.06, 1.1, M0 + 1.0 + i * 0.22, M0 + 1.14 + i * 0.22, D, nah);
  { const q = p(-4.6, 0.6, 0); T.drum('stahl', q[0], q[2], [[0.12, Y + M1 + 0.2], [0.12, Y + M1 + 1.0], [0.26, Y + M1 + 1.02], [0, Y + M1 + 1.2]], 10, ROST); }
  // Gegengewicht hinten unten
  gb('beton', -6.0, 0, 1.5, 4.2, DREH - 1.75, DREH - 0.3, FARBE.beton); gb('stahl', -6.0, 0, 1.56, 4.26, DREH - 1.15, DREH - 1.0, D, nah); gh(-6.0, 0, 1.5, 4.2, DREH - 1.75, DREH - 0.3);
  T.decal('altkran', p(-6.77, 0, DREH - 0.68), [-s1, 0, c], [0, 1, 0], 2.9, 0.62);
  for (const v of [-1, 1]) T.decal('kran3', p(-3.4, v * 1.655, M0 + 2.62), v > 0 ? [c, 0, s1] : [-c, 0, -s1], [0, 1, 0], 2.7, 0.6);
  // Kabine vorn rechts, ringsum verglast
  { const u = 1.9; const v = 2.05; const h0 = DREH - 0.05; const h1 = DREH + 2.35; const K = CREME; gb('blech', u, v, 2.0, 1.7, h0, h0 + 0.85, K); gb('stahl', u, v, 2.3, 2.0, h1, h1 + 0.14, ROST); gh(u, v, 2.0, 1.7, DREH - 0.1, h1 + 0.1);
    for (const [a, b] of [[-0.96, -0.81], [0.96, -0.81], [0.96, 0.81], [-0.96, 0.81], [0.96, 0]]) gb('stahl', u + a, v + b, 0.09, 0.09, h0 + 0.85, h1, K);
    const g = (a, b) => { const A = p(u + a[0], v + a[1], h0 + 0.85); const C = p(u + b[0], v + b[1], h0 + 0.85); const A2 = [A[0], Y + h1, A[2]]; const C2 = [C[0], Y + h1, C[2]]; B.quad('hX', A, C, C2, A2, rgb('#a9c4cc')); B.quad('hX', C, A, A2, C2, rgb('#a9c4cc')); };
    g([0.98, -0.8], [0.98, 0.8]); g([-0.96, 0.83], [0.96, 0.83]); g([-0.96, -0.83], [0.96, -0.83]); g([-0.98, -0.8], [-0.98, 0.8]);
    gb('stoff', u - 0.3, v, 0.55, 0.55, h0 + 0.5, h0 + 0.98, FARBE.schwarz, nah); gb('stoff', u - 0.55, v, 0.12, 0.52, h0 + 0.98, h0 + 1.65, FARBE.schwarz, nah); for (const w of [-0.45, 0.45]) { const q = p(u + 0.35, v + w, h0 + 0.85); const e = p(u + 0.25, v + w, h0 + 1.3); T.pipe('stahl', q, e, 0.02, 5, FARBE.zink, nah); } }
  // Bock (A-Rahmen) über dem Maschinenhaus, trägt die Ausleger-Seile
  const KOPF = [-2.4, DREH + 9.6];
  for (const v of [-1, 1]) { T.balken('stahl', p(2.4, v * 0.9, DREH), p(KOPF[0], v * 0.45, KOPF[1]), 0.22, 0.26, G); T.balken('stahl', p(-5.7, v * 1.45, M1 + 0.1), p(KOPF[0], v * 0.45, KOPF[1]), 0.18, 0.22, G); }
  for (const k of [0.38, 0.62, 0.84]) { const u = 2.4 + (KOPF[0] - 2.4) * k; const w = 0.9 - 0.45 * k; T.balken('stahl', p(u, -w, DREH + 9.6 * k), p(u, w, DREH + 9.6 * k), 0.14, 0.14, G); }
  T.pipe('stahl', p(KOPF[0], -0.75, KOPF[1] + 0.05), p(KOPF[0], 0.75, KOPF[1] + 0.05), 0.12, 8, FARBE.eisen, { ends: true }); for (const v of [-0.3, 0.3]) T.ring('stahl', p(KOPF[0], v, KOPF[1] + 0.05), [-s1, 0, c], 0.42, 0.07, 18, 5, ROST);

  // ---------------------------------------------------------- Ausleger: vier Gurte, zu den Enden hin schmal, Diagonalen
  const e = [Math.cos(steil), Math.sin(steil)]; const F = [2.9, DREH + 0.55]; const n = 15;
  const quer = (k) => { const t = k / n; const w = Math.min(1, t * 5, (1 - t) * 3.2 + 0.22); return [0.42 + 0.48 * w, 0.18 + 0.62 * w]; }; // halbe Breite, halbe Höhe
  const J = (k, a, b) => { const l = (lang * k) / n; const [w, h] = quer(k); return p(F[0] + e[0] * l - e[1] * h * b, a * w, F[1] + e[1] * l + e[0] * h * b); };
  const EC = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [a, b] of EC) for (let k = 0; k < n; k++) T.pipe('stahl', J(k, a, b), J(k + 1, a, b), 0.075, 5, G);
  for (let k = 0; k < n; k++) EC.forEach(([a, b], i) => { const [a2, b2] = EC[(i + 1) % 4]; const o = k % 2 ? [a, b, a2, b2] : [a2, b2, a, b]; T.pipe('stahl', J(k, o[0], o[1]), J(k + 1, o[2], o[3]), 0.036, 4, D); T.pipe('stahl', J(k + 1, a, b), J(k + 1, a2, b2), 0.036, 4, D, k === n - 1 ? {} : nah); });
  T.pipe('stahl', p(F[0], -1.1, F[1]), p(F[0], 1.1, F[1]), 0.14, 10, FARBE.eisen, { ends: true }); for (const v of [-0.8, 0.8]) gb('stahl', 2.9, v, 0.7, 0.16, DREH, F[1] + 0.2, D);
  const SP = [F[0] + e[0] * (lang + 0.35), F[1] + e[1] * (lang + 0.35)]; for (const v of [-0.16, 0.16]) T.ring('stahl', p(SP[0], v, SP[1]), [-s1, 0, c], 0.38, 0.07, 18, 5, ROST);
  T.pipe('stahl', p(SP[0], -0.45, SP[1]), p(SP[0], 0.45, SP[1]), 0.07, 8, FARBE.eisen, { ends: true });
  // Seile: Halteseile vom Bock zur Spitze, Hubseil den Ausleger entlang und senkrecht hinunter zum Haken
  const SEIL = rgb('#4a4d4f'); for (const v of [-0.35, 0.35]) { T.pipe('stahl', p(KOPF[0], v, KOPF[1] + 0.4), J(n - 0.6, v / 0.6, 1), 0.024, 4, SEIL); T.pipe('stahl', p(KOPF[0], v, KOPF[1] + 0.4), J(n * 0.62, v / 0.8, 1), 0.02, 4, SEIL); T.pipe('stahl', p(KOPF[0], v, KOPF[1] + 0.4), p(-5.4, v, M1 + 0.2), 0.024, 4, SEIL); }
  T.pipe('stahl', p(-1.2, 0, M1), p(KOPF[0] + 0.4, 0, KOPF[1] + 0.1), 0.02, 4, SEIL); T.pipe('stahl', p(KOPF[0] + 0.3, 0, KOPF[1] + 0.4), p(SP[0], 0, SP[1] + 0.4), 0.02, 4, SEIL);
  const hk = 7.4; for (const v of [-0.16, 0.16]) T.pipe('stahl', p(SP[0] + 0.38, v, SP[1]), p(SP[0] + 0.38, v, hk + 0.9), 0.02, 4, SEIL);
  { const u = SP[0] + 0.38; gb('stahl', u, 0, 0.62, 0.3, hk, hk + 0.95, FARBE.gelb); gb('streif', u, 0, 0.64, 0.32, hk + 0.1, hk + 0.4, [1, 1, 1], nah); T.pipe('stahl', p(u, 0, hk), p(u, 0, hk - 0.4), 0.06, 7, FARBE.eisen);
    let q = p(u, 0, hk - 0.4); for (let i = 1; i <= 9; i++) { const a = Math.PI / 2 - (i / 9) * 4.3; const r = p(u + Math.cos(a) * 0.24 * (i < 3 ? 0.6 : 1), 0, hk - 0.7 + Math.sin(a) * 0.27); T.pipe('stahl', q, r, 0.055 - i * 0.003, 6, FARBE.eisen, nah); q = r; } }
  // Laternen am Turm und rotes Warnlicht an der Spitze
  for (const [a, b] of [[-1, -1], [1, 1]]) { const lx = x + a * (R - 0.2); const lz = z + b * (R - 0.2); T.pipe('stahl', [lx, yg, lz], [lx, yg + 2.4, lz], 0.03, 5, G, nah); T.drum('stahl', lx, lz, [[0.2, yg + 2.36], [0.05, yg + 2.5], [0, yg + 2.52]], 9, D, nah); B.cyl(lx, lz, 0.09, 0.09, yg + 2.24, yg + 2.36, 7, [1, 0.88, 0.6], 'hG'); }
  { const q = p(SP[0], 0, SP[1] + 0.55); B.cyl(q[0], q[2], 0.12, 0.1, q[1], q[1] + 0.26, 8, [1, 0.12, 0.08], 'hG'); live.beacons.push({ x: q[0], y: q[1] + 0.14, z: q[2] }); }
  (live.sitz ||= []).push(J(n * 0.4, 0.4, 1), J(n * 0.55, -0.4, 1), p(-3.4, 1.4, M1 + 0.18));
  (live.pools ||= []).push([x, z, 13, Y]);
  (live.metall ||= []).push([x - 7.6, z - 7.4, x + 7, z + 7, Y + 0.6]);
}
