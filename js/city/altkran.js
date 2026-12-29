import { addLadder } from '../leitern.js';
import { polyCollider } from '../polybox.js';
import { railCollider } from './ground.js';
import { buildAufbau, KABINE } from './kranaufbau.js';
import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';

// Alter Drehkran auf dem Mittelpier, Wahrzeichen des Hafens: genietetes Portal, durch das Autos fahren können,
// Gitterturm mit umlaufender Treppe, Galerie zum Umschauen, von dort eine Leiter genau in der Drehachse durch den
// Drehkranz hinauf. Darüber der drehbare Aufbau mit Maschinenhaus und Kabine (kranaufbau.js) und langem Gitterausleger.
// Alles außer dem Aufbau steht achsparallel zur Karte und bliebe beim Drehen stehen.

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

  // ---------------------------------------------------------- Gitterturm: die Treppe läuft innen an den Wänden herum, die Mitte bleibt frei
  const N = 5; const STUFE = (GAL - F0) / N;
  for (const s of [-1, 1]) for (const t of [-1, 1]) { box(x + s * TB, z + t * TB, 0.3, 0.3, F0, DREH - 0.9, G); hit(x + s * TB, z + t * TB, 0.32, 0.32, F0, DREH - 0.9); }
  const seite = [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]; // Nord, Ost, Süd, West
  for (let k = 0; k <= N; k++) {
    const h = F0 + k * STUFE; const h1 = Math.min(DREH - 1.0, h + STUFE);
    seite.forEach(([a, b, c, d], i) => {
      const p = [x + a * TB, z + b * TB]; const q = [x + c * TB, z + d * TB];
      if (k) { const o = k === N ? 0.15 : 0; T.balken('stahl', [p[0], Y + h - o, p[1]], [q[0], Y + h - o, q[1]], 0.16, 0.2, G); }
      if (k === 0 && i === 0) return; // hier geht es hinein
      if (k === N && i > 1) return;   // oben im Süden und Westen geht es auf die Galerie
      const e = k === N ? 0.4 : 0.1; stab([p[0], h + e, p[1]], [q[0], h1 - 0.1, q[1]], 0.06, G); stab([q[0], h + e, q[1]], [p[0], h1 - 0.1, p[1]], 0.06, D);
      const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; T.block('stahl', m[0], m[1], i % 2 ? 0 : 1, i % 2 ? 1 : 0, 0.42, 0.1, Y + (h + e + h1 - 0.1) / 2 - 0.2, Y + (h + e + h1 - 0.1) / 2 + 0.2, D, nah); // Knotenblech
    });
    for (const [a, b, c, d] of k && k < N ? seite.slice(k === 1 ? 1 : 0) : []) { const p = [x + a * TB, z + b * TB]; const q = [x + c * TB, z + d * TB]; hit((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, Math.abs(q[0] - p[0]) + 0.1, Math.abs(q[1] - p[1]) + 0.1, F0 + k * STUFE - 0.1, F0 + k * STUFE + 1.05, { cam: false }); }
  }
  // Läufe zwischen den Eckpodesten: Ost hinunter nach Süden, dann im Uhrzeigersinn (von oben) weiter hinauf
  const I = 1.32; const A = 2.45; const lauf = { wange: G, gel: 'wo' };
  const ecke = { so: [I, I, A, A], sw: [-A, I, -I, A], nw: [-A, -A, -I, -I], no: [I, -A, A, -I] };
  for (let k = 0; k < N; k++) {
    const a = Y + F0 + k * STUFE; const b = a + STUFE;
    if (k % 4 === 0) S.flight(x + I, x + A, z - I, z + I, a, b, lauf); else if (k === 1) S.flight(z + I, z + A, x + I, x - I, a, b, { ...lauf, quer: true }); else if (k === 2) S.flight(x - A, x - I, z + I, z - I, a, b, lauf); else S.flight(z - A, z - I, x - I, x + I, a, b, { ...lauf, quer: true });
    if (k === N - 1) break; const [w, zu] = [['so', 'os'], ['sw', 'ws'], ['nw', 'wn'], ['no', 'no']][k]; const e = ecke[w]; S.plate([x + e[0], z + e[1], x + e[2], z + e[3]], b, { rand: G, zu });
    { const lx = x + Math.sign(e[0] + e[2]) * (A + 0.02); const lz = z + Math.sign(e[1] + e[3]) * (A - 0.35); T.block('stahl', lx, lz, 0, 1, 0.2, 0.08, b + 2.08, b + 2.3, D, nah); B.box(lx - Math.sign(e[0] + e[2]) * 0.05, lz, 0, 1, 0.14, 0.05, b + 2.1, b + 2.26, [1, 0.88, 0.62], 'hG', true); } // Leuchte über jedem Podest
  }
  // ---------------------------------------------------------- Galerie rund um den Turm; innen ein Podest bis zur Mittelleiter
  const yg = Y + GAL; const R = TB + 1.75; const E = 2.5;
  S.plate([x - R, z + E, x + R, z + R], yg, { rand: G, zu: 'swo' }); S.plate([x - R, z - R, x + R, z - E], yg, { rand: G, zu: 'nwo' }); S.plate([x - R, z - E, x - E, z + E], yg, { rand: G, zu: 'w' }); S.plate([x + E, z - E, x + R, z + E], yg, { rand: G, zu: 'o' });
  S.plate([x - E, z - I, x + I - 0.02, z + I], yg, { rand: G }); S.plate([x - E, z + I, x + E, z + E], yg, { rand: G });
  for (const L of [[[I - 0.02, -I], [I - 0.02, I]], [[-E, -I], [I - 0.02, -I]], [[-E, -E], [E, -E]], [[E, -E], [E, I]], [[-E, -E], [-E, -I]]]) S.rail(L.map(([a, b]) => [x + a, yg, z + b]));
  for (const s of [-1, 1]) for (const t of [-1, 0, 1]) { stab([x + s * (R - 0.1), GAL - 0.15, z + t * (R - 0.5)], [x + s * TB, GAL - 1.7, z + t * TB], 0.05, G); stab([x + t * (R - 0.5), GAL - 0.15, z + s * (R - 0.1)], [x + t * TB, GAL - 1.7, z + s * TB], 0.05, G); }
  { for (const s of [-1, 1]) stab([x - E, GAL - 0.12, z + s * 0.5], [x + I, GAL - 0.12, z + s * 0.5], 0.06, G); }

  // ---------------------------------------------------------- Drehkranz: fest auf dem Turm, in der Mitte ein offenes Rohr mit der Leiter
  const RL = 0.86; const LX = 0.26; // Halbmesser des Rohrs; Sprossen liegen östlich der Mitte, man steigt nach Osten aus
  T.drum('stahl', x, z, [[RL, Y + DREH - 1.0], [TB + 0.45, Y + DREH - 1.0], [TB + 0.45, Y + DREH - 0.75], [2.2, Y + DREH - 0.72], [2.2, Y + DREH - 0.32], [2.75, Y + DREH - 0.3], [2.75, Y + DREH - 0.16], [RL + 0.05, Y + DREH - 0.16]], 28, D);
  T.drum('stahl', x, z, [[RL, Y + DREH + 0.02], [RL, Y + DREH - 1.1]], 28, tone(CREME, 0.9)); T.drum('stahl', x, z, [[RL + 0.07, Y + DREH - 1.1], [RL + 0.07, Y + DREH + 0.02], [RL, Y + DREH + 0.02]], 28, FARBE.gelb); T.drum('stahl', x, z, [[RL, Y + DREH - 1.1], [RL + 0.07, Y + DREH - 1.1]], 28, D, nah);
  for (let i = 0; i < 30; i++) { const a = (i / 30) * Math.PI * 2; T.block('stahl', x + Math.cos(a) * 2.74, z + Math.sin(a) * 2.74, -Math.sin(a), Math.cos(a), 0.16, 0.12, Y + DREH - 0.3, Y + DREH - 0.13, FARBE.eisen, nah); }
  const bogen = (r, von, bis, n) => Array.from({ length: n + 1 }, (_, i) => { const a = von + ((bis - von) * i) / n; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });
  /** halber Ring als Hindernis (Ost- und Westhälfte), innen offen */
  const halb = (r0, r1, h0, h1, e = {}) => { for (const o of [0, Math.PI]) colliders.push(polyCollider([...bogen(r1, o - Math.PI / 2, o + Math.PI / 2, 10), ...bogen(r0, o + Math.PI / 2, o - Math.PI / 2, 8)], Y + h0, Y + h1, { cam: false, ...e })); };
  halb(RL, TB + 0.45, DREH - 1.0, DREH - 0.16);
  // hinter der Leiter eine kleine feste Trittfläche im Rohr, davor bleibt die Luke offen; ringsum ein Bügel
  { const wk = Math.acos((LX + 0.05) / RL); const P = bogen(RL, -wk, wk, 8); for (let i = 0; i < 8; i++) { const a = P[i]; const b = P[i + 1]; T.flat('rost', [[x + LX + 0.05, a[1]], a, b, [x + LX + 0.05, b[1]]], Y + DREH + 0.004, FARBE.zink); T.face('rost', [x + LX + 0.05, Y + DREH - 0.05, a[1]], [a[0], Y + DREH - 0.05, a[1]], [b[0], Y + DREH - 0.05, b[1]], [x + LX + 0.05, Y + DREH - 0.05, b[1]], tone(FARBE.zink, 0.6)); }
    const zk = Math.sqrt(RL * RL - (LX + 0.05) ** 2); T.block('streif', x + LX + 0.04, z, 0, 1, 2 * zk, 0.05, Y + DREH - 0.07, Y + DREH + 0.006, [1, 1, 1]);
    colliders.push(polyCollider(P, Y + DREH - 0.08, Y + DREH + 0.004, { cam: false }));
    const rb = RL + 0.035; const w0 = Math.acos(LX / rb); const Q = bogen(rb, w0, 2 * Math.PI - w0, 12); const GE = FARBE.gelb;
    const steig = (a, ha, b, hb, r = 0.024) => T.pipe('stahl', [a[0], Y + DREH + ha, a[1]], [b[0], Y + DREH + hb, b[1]], r, 6, GE); for (let i = 0; i < 12; i++) { steig(Q[i], 1.02, Q[i + 1], 1.02); steig(Q[i], 0.52, Q[i + 1], 0.52, 0.016); if (i % 2 === 0) steig(Q[i], 0, Q[i], 1.02, 0.022); } steig(Q[12], 0, Q[12], 1.02, 0.022);
    for (const [e, s] of [[Q[0], 1], [Q[12], -1]]) { const b = [x + LX, z + s * 0.245]; steig(e, 1.02, b, 0.63); steig(e, 0.52, b, 0.3, 0.016); }
    for (let i = 0; i < 12; i += 2) railCollider(colliders, Q[i], Q[i + 2], Y + DREH, Y + DREH, 1.05, { hw: 0.04, tief: 0.1 }); for (const [e, s] of [[Q[0], 1], [Q[12], -1]]) railCollider(colliders, e, [x + LX, z + s * 0.25], Y + DREH, Y + DREH, 1.05, { hw: 0.04, tief: 0.1 });
    for (const s of [-1, 1]) { const q = [x - 0.1, z + s * (RL - 0.05)]; B.box(q[0], q[1], 1, 0, 0.16, 0.05, Y + DREH - 0.75, Y + DREH - 0.62, [1, 0.88, 0.62], 'hG', true); T.block('stahl', q[0], q[1] + s * 0.02, 1, 0, 0.22, 0.05, Y + DREH - 0.78, Y + DREH - 0.59, D, nah); }
  }
  addLadder(x + LX, z, -1, 0, yg, Y + DREH, { tief: 0.16, frei: true, farbe: '#e3ab1c' });
  for (const s of [-1, 1]) for (const h of [GAL + 0.9, GAL + 1.8]) stab([x + LX, h, z + s * 0.24], [x + LX + 0.5, h, z + s * 0.24], 0.022, FARBE.gelb, nah); // Halter zu einem Pfosten, der vom Kranz bis zum Podest reicht
  for (const s of [-1, 1]) { stab([x + LX + 0.5, GAL, z + s * 0.24], [x + LX + 0.5, DREH - 1.05, z + s * 0.24], 0.045, G); hit(x + LX + 0.3, z + s * 0.24, 0.55, 0.1, GAL, DREH - 1.1); } T.block('stahl', x + LX + 0.5, z, 0, 1, 0.42, 0.04, yg + 1.98, yg + 2.02, G, { ...nah, bottom: true });

  // ---------------------------------------------------------- drehbarer Aufbau, um dir gedreht; hängt nur an p() – der Turm darunter steht fest
  const c = Math.cos(dir); const s1 = Math.sin(dir); const p = (u, v, h) => [x + u * c - v * s1, Y + h, z + u * s1 + v * c];
  const gb = (name, u, v, l, w, h0, h1, col, e = {}) => { const q = p(u, v, 0); T.block(name, q[0], q[2], c, s1, l, w, Y + h0, Y + h1, col, { bottom: true, ...e }); };
  const gh = (u, v, l, w, h0, h1, e = {}) => colliders.push(polyCollider([p(u - l / 2, v - w / 2, 0), p(u + l / 2, v - w / 2, 0), p(u + l / 2, v + w / 2, 0), p(u - l / 2, v + w / 2, 0)].map((q) => [q[0], q[2]]), Y + h0, Y + h1, { cam: false, ...e }));
  // Plattform: Gitterrost mit rundem Loch in der Mitte, Rand und Geländer
  const U0 = -7.25; const U1 = 3.2; const VB = 2.5; const RP = RL + 0.09; const M1 = DREH + 3.1; const mu = (U0 + U1) / 2; const lu = U1 - U0;
  { const fl = (K) => { const o = K.map(([u, v]) => p(u, v, DREH)); const e = (h, q) => [q[0], Y + h, q[2]]; T.face('rost', o[3], o[2], o[1], o[0], FARBE.zink, { uv: [3, 2, 1, 0].flatMap((i) => [K[i][0], K[i][1]]) }); T.face('rost', ...o.map((q) => e(DREH - 0.1, q)), tone(FARBE.zink, 0.6), { uv: K.flat() }); };
    const q = 1.3; for (const [a, b, d, e] of [[U0, -VB, -q, VB], [q, -VB, U1, VB], [-q, -VB, q, -q], [-q, q, q, VB]]) fl([[a, b], [d, b], [d, e], [a, e]]);
    const K = (a) => { const cs = Math.cos(a); const sn = Math.sin(a); const m = q / Math.max(Math.abs(cs), Math.abs(sn)); return [[cs * RP, sn * RP], [cs * m, sn * m]]; }; for (let i = 0; i < 24; i++) { const [a, a2] = K((i / 24) * Math.PI * 2); const [b, b2] = K(((i + 1) / 24) * Math.PI * 2); fl([a, a2, b2, b]); }
    for (const o of [1, -1]) { const ring = Array.from({ length: 13 }, (_, i) => { const a = Math.PI / 2 - (i / 12) * Math.PI; return [o * Math.cos(a) * RP, Math.sin(a) * RP]; }); const e = o > 0 ? U1 : U0; const P = [[0, -VB], [e, -VB], [e, VB], [0, VB], ...ring].map(([u, v]) => { const w = p(u, v, 0); return [w[0], w[2]]; }); colliders.push(polyCollider(P, Y + DREH - 0.3, Y + DREH, { cam: false })); }
    T.drum('stahl', x, z, [[RP, Y + DREH + 0.006], [RP, Y + DREH - 0.3]], 24, D); }
  gb('stahl', mu, -VB, lu + 0.1, 0.14, DREH - 0.3, DREH + 0.08, G); gb('stahl', U0, 0, 0.14, 5.0, DREH - 0.3, DREH + 0.08, G); // Randträger; unter der Kabine enden sie an deren Boden
  { const u = KABINE.u0; const v = KABINE.v0; gb('stahl', (U0 + u) / 2, VB, u - U0, 0.14, DREH - 0.3, DREH + 0.08, G); gb('stahl', (u + U1) / 2, VB, U1 - u, 0.14, DREH - 0.3, DREH - 0.14, G); gb('stahl', U1, (v - VB) / 2, 0.14, v + VB, DREH - 0.3, DREH + 0.08, G); gb('stahl', U1, (v + VB) / 2, 0.14, VB - v, DREH - 0.3, DREH - 0.14, G); } for (const v of [-1.25, 1.25]) gb('stahl', mu, v, lu, 0.16, DREH - 0.3, DREH - 0.1, D);
  const gl = (a, b) => S.rail([p(a[0], a[1], DREH), p(b[0], b[1], DREH)]); const ur = U0 + 0.05; const vr = VB - 0.05;
  gl([U1 - 0.05, -vr], [ur, -vr]); gl([ur, -vr], [ur, vr]); gl([ur, vr], [KABINE.u0 - 0.02, vr]); gl([U1 - 0.05, -vr], [U1 - 0.05, -1.02]);
  // Gegengewicht hinten unten
  gb('beton', -6.35, 0, 1.5, 4.2, DREH - 1.75, DREH - 0.3, FARBE.beton); gb('stahl', -6.35, 0, 1.56, 4.26, DREH - 1.15, DREH - 1.0, D, nah); gh(-6.35, 0, 1.5, 4.2, DREH - 1.75, DREH - 0.3);
  T.decal('altkran', p(-7.12, 0, DREH - 0.68), [-s1, 0, c], [0, 1, 0], 2.9, 0.62);
  buildAufbau({ kit, T, p, gb, gh, c, s: s1, D0: DREH, G });
  // Bock (A-Rahmen) über dem Maschinenhaus, trägt die Ausleger-Seile
  const KOPF = [-2.4, DREH + 9.6];
  for (const v of [-1, 1]) { T.balken('stahl', p(2.6, v * 0.9, DREH), p(KOPF[0], v * 0.45, KOPF[1]), 0.22, 0.26, G); gh(2.5, v * 0.9, 0.5, 0.26, DREH, DREH + 1.2); T.balken('stahl', p(-5.95, v * 1.45, M1 + 0.1), p(KOPF[0], v * 0.45, KOPF[1]), 0.18, 0.22, G); }
  for (const k of [0.38, 0.62, 0.84]) { const u = 2.6 + (KOPF[0] - 2.6) * k; const w = 0.9 - 0.45 * k; T.balken('stahl', p(u, -w, DREH + 9.6 * k), p(u, w, DREH + 9.6 * k), 0.14, 0.14, G); }
  T.pipe('stahl', p(KOPF[0], -0.75, KOPF[1] + 0.05), p(KOPF[0], 0.75, KOPF[1] + 0.05), 0.12, 8, FARBE.eisen, { ends: true }); for (const v of [-0.3, 0.3]) T.ring('stahl', p(KOPF[0], v, KOPF[1] + 0.05), [-s1, 0, c], 0.42, 0.07, 18, 5, ROST);

  // ---------------------------------------------------------- Ausleger: vier Gurte, zu den Enden hin schmal, Diagonalen
  const e = [Math.cos(steil), Math.sin(steil)]; const F = [2.9, DREH + 0.55]; const n = 15;
  const quer = (k) => { const t = k / n; const w = Math.min(1, t * 5, (1 - t) * 3.2 + 0.22); return [0.42 + 0.48 * w, 0.18 + 0.62 * w]; }; // halbe Breite, halbe Höhe
  const J = (k, a, b) => { const l = (lang * k) / n; const [w, h] = quer(k); return p(F[0] + e[0] * l - e[1] * h * b, a * w, F[1] + e[1] * l + e[0] * h * b); };
  const EC = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (const [a, b] of EC) for (let k = 0; k < n; k++) T.pipe('stahl', J(k, a, b), J(k + 1, a, b), 0.075, 5, G);
  for (let k = 0; k < n; k++) EC.forEach(([a, b], i) => { const [a2, b2] = EC[(i + 1) % 4]; const o = k % 2 ? [a, b, a2, b2] : [a2, b2, a, b]; T.pipe('stahl', J(k, o[0], o[1]), J(k + 1, o[2], o[3]), 0.036, 4, D); T.pipe('stahl', J(k + 1, a, b), J(k + 1, a2, b2), 0.036, 4, D, k === n - 1 ? {} : nah); });
  T.pipe('stahl', p(F[0], -1.1, F[1]), p(F[0], 1.1, F[1]), 0.14, 10, FARBE.eisen, { ends: true }); for (const v of [-0.8, 0.8]) gb('stahl', 2.9, v, 0.7, 0.16, DREH, F[1] + 0.2, D); gh(3.0, 0.15, 0.36, 2.3, DREH, DREH + 1.3);
  const SP = [F[0] + e[0] * (lang + 0.35), F[1] + e[1] * (lang + 0.35)]; for (const v of [-0.16, 0.16]) T.ring('stahl', p(SP[0], v, SP[1]), [-s1, 0, c], 0.38, 0.07, 18, 5, ROST);
  T.pipe('stahl', p(SP[0], -0.45, SP[1]), p(SP[0], 0.45, SP[1]), 0.07, 8, FARBE.eisen, { ends: true });
  // Seile: Halteseile vom Bock zur Spitze, Hubseil den Ausleger entlang und senkrecht hinunter zum Haken
  const SEIL = rgb('#4a4d4f'); for (const v of [-0.35, 0.35]) { T.pipe('stahl', p(KOPF[0], v, KOPF[1] + 0.4), J(n - 0.6, v / 0.6, 1), 0.024, 4, SEIL); T.pipe('stahl', p(KOPF[0], v, KOPF[1] + 0.4), J(n * 0.62, v / 0.8, 1), 0.02, 4, SEIL); T.pipe('stahl', p(KOPF[0], v, KOPF[1] + 0.4), p(-5.65, v, M1 + 0.2), 0.024, 4, SEIL); }
  T.pipe('stahl', p(-4.7, 0.1, M1 + 0.1), p(KOPF[0] - 0.35, 0, KOPF[1] + 0.1), 0.02, 4, SEIL); T.pipe('stahl', p(KOPF[0] + 0.3, 0, KOPF[1] + 0.4), p(SP[0], 0, SP[1] + 0.4), 0.02, 4, SEIL);
  const hk = 7.4; for (const v of [-0.16, 0.16]) T.pipe('stahl', p(SP[0] + 0.38, v, SP[1]), p(SP[0] + 0.38, v, hk + 0.9), 0.02, 4, SEIL);
  { const u = SP[0] + 0.38; gb('stahl', u, 0, 0.62, 0.3, hk, hk + 0.95, FARBE.gelb); gb('streif', u, 0, 0.64, 0.32, hk + 0.1, hk + 0.4, [1, 1, 1], nah); T.pipe('stahl', p(u, 0, hk), p(u, 0, hk - 0.4), 0.06, 7, FARBE.eisen);
    let q = p(u, 0, hk - 0.4); for (let i = 1; i <= 9; i++) { const a = Math.PI / 2 - (i / 9) * 4.3; const r = p(u + Math.cos(a) * 0.24 * (i < 3 ? 0.6 : 1), 0, hk - 0.7 + Math.sin(a) * 0.27); T.pipe('stahl', q, r, 0.055 - i * 0.003, 6, FARBE.eisen, nah); q = r; } }
  // Laternen am Turm und rotes Warnlicht an der Spitze
  for (const [a, b] of [[-1, -1], [1, 1]]) { const lx = x + a * (R - 0.2); const lz = z + b * (R - 0.2); T.pipe('stahl', [lx, yg, lz], [lx, yg + 2.4, lz], 0.03, 5, G, nah); T.drum('stahl', lx, lz, [[0.2, yg + 2.36], [0.05, yg + 2.5], [0, yg + 2.52]], 9, D, nah); B.cyl(lx, lz, 0.09, 0.09, yg + 2.24, yg + 2.36, 7, [1, 0.88, 0.6], 'hG'); }
  { const q = p(SP[0], 0, SP[1] + 0.55); B.cyl(q[0], q[2], 0.12, 0.1, q[1], q[1] + 0.26, 8, [1, 0.12, 0.08], 'hG'); live.beacons.push({ x: q[0], y: q[1] + 0.14, z: q[2] }); }
  (live.sitz ||= []).push(J(n * 0.4, 0.4, 1), J(n * 0.55, -0.4, 1), p(-4.2, 1.4, M1 + 0.18));
  (live.pools ||= []).push([x, z, 13, Y]);
  (live.metall ||= []).push([x - 7.6, z - 7.4, x + 7, z + 7, Y + 0.6]);
}
