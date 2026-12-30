import { SEA } from './plan.js';
import { PIER, RAND, breite, stegHoehe, anschluss } from './stegplan.js';
import { hafenKit, FARBE } from './hafenteile.js';
import { stegKit } from './stege.js';
import { railCollider } from './ground.js';
import { rgb } from './builder.js';
import { mulberry32 } from '../textures.js';
import { HOLZ } from './sights.js';
import { addLadder } from '../leitern.js';
import { polyCollider } from '../polybox.js';
import { buildRadbau } from './radbau.js';
import { buildBuden } from './buden.js';
import { buildCafe } from './cafe.js';

// Seebrücke mit Riesenrad: nostalgischer Holzsteg am Strand. Lageplan und Höhen: stegplan.js.
// Widerlager mit Rampe und Eingangsbogen, Pfahljoche mit Balken und Streben, Bohlen, weißes Geländer,
// Lichtmasten mit Lichterketten, Strandtreppen, Angelsteg. Riesenrad: radbau.js und ../riesenrad.js.

const TAU = Math.PI * 2;
const WEISS = rgb('#f1eee4');
const GRUEN = rgb('#2f6f68');
const GOLD = rgb('#e0b04a');
const BIRNE = rgb('#f2c26c');
const LACK = [2.3, 2.5, 2.9];    // weiß gestrichenes Holz (auf dem Holzbild)
const PFAHL = [0.92, 0.82, 0.68];
const NASS = [0.42, 0.45, 0.33];

/** Glühbirne: Oktaeder, leuchtet nachts */
export const birneKit = (B, live) => (x, y, z, r = 0.06, c = BIRNE) => {
  live.gluehen.push([x, y, z, r * 13, [c[0] * 0.9, c[1] * 0.9, c[2] * 0.9]]); // Lichtschein (glimmer.js)
  const n = [0, 1, 0]; const N = [n, n, n, n]; // Normale nach oben: auch von unten hell
  const p = (k, h) => { const a = (k / 6) * TAU; return [x + Math.cos(a) * r * 0.87, y + h * r * 0.55, z + Math.sin(a) * r * 0.87]; }; const o = [x, y + r, z]; const u = [x, y - r * 1.15, z];
  for (let k = 0; k < 6; k++) B.smooth('hG', [p(k + 1, -1), p(k, -1), p(k, 1), p(k + 1, 1)], N, c);
  for (let k = 0; k < 6; k += 2) { B.smooth('hG', [o, p(k + 2, 1), p(k + 1, 1), p(k, 1)], N, c); B.smooth('hG', [u, p(k, -1), p(k + 1, -1), p(k + 2, -1)], N, c); }
};

export function buildSeebruecke(kit) {
  const { B, H, colliders, tone, live, place } = kit;
  const Z = PIER.z; const Y = PIER.y; const NAH = { key: 'hDH' };
  const R = mulberry32(5601); const rnd = (a, b) => a + (b - a) * R();
  anschluss(H);
  // drei Teile (Steg, Kopf), feine Teile noch einmal geteilt: gezeichnet wird nur, was im Bild und nah genug ist
  B.sector = (x) => [4, x < PIER.kopf ? 1 : 2, x < 690 ? 3 : x < PIER.kopf ? 4 : 0];
  live.gluehen = []; live.pools ||= [];
  const T = hafenKit({ ...kit, rnd, pick: (a) => a[(R() * a.length) | 0] }); const S = stegKit(kit, T);
  const box = (name, x, v, w, d, y0, y1, c, e = {}) => T.block(name, x, Z + v, 1, 0, w, d, y0, y1, c, { bottom: true, ...e });
  const hit = (x0, x1, v0, v1, y0, y1, e = {}) => colliders.push({ minX: Math.min(x0, x1), maxX: Math.max(x0, x1), minZ: Z + Math.min(v0, v1), maxZ: Z + Math.max(v0, v1), minY: y0, maxY: y1, cam: false, ...e });
  const h = (x, v) => stegHoehe(x, Z + v);
  const sand = (x, v) => H(x, Z + v);
  const birne = birneKit(B, live);

  /** Pfahl: Rundholz mit senkrechter Maserung */
  const pfahl = (x, z, r0, r1, y0, y1, c, n = 8) => {
    B.layer = T.lage('holz'); const k = Math.floor(rnd(0, 8)) / 8 + 0.012; const u0 = rnd(0, 3); const h2 = (y1 - y0) / 2;
    for (let j = 0; j < n; j++) {
      const a = (j / n) * TAU; const b = ((j + 1) / n) * TAU; const A = [Math.cos(a), 0, Math.sin(a)]; const D = [Math.cos(b), 0, Math.sin(b)]; const p = (q, r, y) => [x + q[0] * r, y, z + q[2] * r]; const v = (i) => k + (Math.abs(i - n / 2) / (n / 2)) * 0.1;
      B.smooth('hH', [p(D, r0, y0), p(A, r0, y0), p(A, r1, y1), p(D, r1, y1)], [D, A, A, D], c, [u0, v(j + 1), u0, v(j), u0 + h2, v(j), u0 + h2, v(j + 1)]);
    }
  };

  bohlen(); unterbau(); gelaender(); masten(); bogen(); strandtreppen(); angelsteg(); ausstattung(); fernrohre(); { const alles = { kit, T, S, box, hit, birne, rnd, farben: { WEISS, GRUEN, GOLD, LACK } }; buildRadbau(alles); buildBuden(alles); buildCafe(alles); }
  B.sector = null;

  // ---------------------------------------------------------------- Bohlenbelag
  function bohlen() {
    const G = [1.0, 0.93, 0.83];
    /** Feld aus vier Bohlen (1 m), quer = Bohlen laufen quer zum Steg */
    const feld = (P, quer, dunkel = 1) => {
      const k = rnd(0.86, 1.1) * dunkel; const c = [G[0] * k, G[1] * k * rnd(0.985, 1.01), G[2] * k * rnd(0.96, 1.02)];
      B.layer = T.lage('holz'); const u0 = Math.floor(rnd(0, 16)) / 7; const v0 = Math.floor(rnd(0, 8)) / 8;
      const uv = P.flatMap(([x, v]) => (quer ? [u0 + v / 2, v0 + x / 2] : [u0 + x / 2, v0 + v / 2]));
      B.quad('hH', ...P.map(([x, v]) => [x, h(x, v), Z + v]), c, uv);
    };
    const W = 2.5; // Mitte: Bohlen längs, wie eine Fahrspur; außen quer
    for (let x = PIER.x0; x < PIER.x1 - 0.01;) {
      const e = Math.min(PIER.x1, RAND.reduce((m, [q]) => (q > x + 0.05 && q < m ? q : m), x + 1)); // Schnitt an jedem Knick des Umrisses
      const a = breite(x + 0.001); const b = breite(e - 0.001); B.at((x + e) / 2, Z);
      const rad = x > PIER.kopf + 11.9; const mitte = rad ? 0 : W; // auf dem Kopf durchgehend quer
      for (const s of [-1, 1]) {
        let v = mitte; const m = Math.min(a, b); const teil = rnd(2.4, 6);
        for (let q = v + teil; ; q += rnd(4, 6.5)) {
          const ende = q > m - 1.2; const va = ende ? a : q; const vb = ende ? b : q;
          const P = s > 0 ? [[x, va], [e, vb], [e, v], [x, v]] : [[x, -v], [e, -v], [e, -vb], [x, -va]];
          feld(P, true); if (ende) break; v = q;
        }
      }
      x = e;
    }
    for (let v = -W; v < W; v++) for (let x = PIER.x0; x < PIER.kopf + 12;) { const e = Math.min(PIER.kopf + 12, x + (x < PIER.rampe ? 2.7 : rnd(4, 7))); const q = x < PIER.rampe && e > PIER.rampe ? PIER.rampe : e; B.at((x + q) / 2, Z); feld([[x, v + 1], [q, v + 1], [q, v], [x, v]], false, 0.93); x = q; }
    // Leisten an den Kanten der Fahrspur
    for (const s of [-1, 1]) for (let x = PIER.rampe; x < PIER.kopf + 12; x += 21.5) { const e = Math.min(PIER.kopf + 12, x + 21.5); B.at((x + e) / 2, Z); const v = s * W; T.flat('holz', [[x, Z + v - 0.07], [e, Z + v - 0.07], [e, Z + v + 0.07], [x, Z + v + 0.07]], Y + 0.014, tone(PFAHL, 0.75), { key: 'hB' }); }
    // feste Platten (für Wasser, Regen, Boote); die Höhe selbst kommt aus stegAt
    hit(PIER.rampe, 748, -6.5, 6.5, Y - 0.5, Y);
    for (const i of [[3, 4, 5, 6], [8, 9, 10, 11]]) colliders.push(polyCollider([...i.map((k) => [RAND[k][0], Z - RAND[k][1]]), ...i.reverse().map((k) => [RAND[k][0], Z + RAND[k][1]])], Y - 0.5, Y, { cam: false }));
  }

  // ---------------------------------------------------------------- Unterbau
  function unterbau() {
    const TIEF = 0.62; // Belag + Träger
    // Randbrett ringsum, darunter eine schmale Zierleiste
    for (const s of [-1, 1]) for (let i = 0; i + 1 < RAND.length; i++) {
      const [xa, a] = RAND[i]; const [xb, b] = RAND[i + 1]; B.at((xa + xb) / 2, Z);
      const n = xa < PIER.rampe ? 6 : 1;
      for (let k = 0; k < n; k++) {
        const p = [xa + ((xb - xa) * k) / n, s * (a + ((b - a) * k) / n)]; const q = [xa + ((xb - xa) * (k + 1)) / n, s * (a + ((b - a) * (k + 1)) / n)];
        const [l, r] = s > 0 ? [p, q] : [q, p]; const yl = h(l[0], l[1]); const yr = h(r[0], r[1]);
        T.face('holz', [l[0], yl - TIEF, Z + l[1]], [r[0], yr - TIEF, Z + r[1]], [r[0], yr + 0.02, Z + r[1]], [l[0], yl + 0.02, Z + l[1]], LACK);
        if (xa < PIER.mauer - 1) continue;
        const o = Math.hypot(r[0] - l[0], r[1] - l[1]) / 0.04; const m = (d) => [d[0] - (r[1] - l[1]) / o, d[1] + (r[0] - l[0]) / o]; const L = m(l); const Q = m(r); // 4 cm nach außen
        T.balken('holz', [L[0], Y - 0.1, Z + L[1]], [Q[0], Y - 0.1, Z + Q[1]], 0.1, 0.12, tone(GRUEN, 1.1));
      }
    }
    { B.at(811, Z); T.face('holz', [812, Y - TIEF, Z + 20], [812, Y - TIEF, Z - 20], [812, Y + 0.02, Z - 20], [812, Y + 0.02, Z + 20], LACK); T.balken('holz', [812.04, Y - 0.1, Z - 20], [812.04, Y - 0.1, Z + 20], 0.1, 0.12, tone(GRUEN, 1.1)); }
    // Widerlager: gemauerte Seiten bis in den Sand, Stirnwand
    const STEIN = [1.15, 1.04, 0.86];
    for (const s of [-1, 1]) for (let x = PIER.x0; x < PIER.mauer;) {
      const e = Math.min(PIER.mauer, [634, 636.4].reduce((m, q) => (q > x + 0.01 && q < m ? q : m), x + 4)); const a = breite(x + 0.001) - 0.12; const b = breite(e - 0.001) - 0.12; B.at((x + e) / 2, Z);
      const lo = Math.min(sand(x, s * a), sand(e, s * b)) - 0.8; const [l, r] = s > 0 ? [[x, a], [e, b]] : [[e, -b], [x, -a]];
      T.face('beton', [l[0], lo, Z + l[1]], [r[0], lo, Z + r[1]], [r[0], h(r[0], r[1]) - 0.3, Z + r[1]], [l[0], h(l[0], l[1]) - 0.3, Z + l[1]], STEIN, { vy: 0 }); x = e;
    }
    const m = PIER.mauer; const lo = sand(m, 0) - 1; B.at(m, Z); T.face('beton', [m, lo, Z + 6.4], [m, lo, Z - 6.4], [m, Y - 0.12, Z - 6.4], [m, Y - 0.12, Z + 6.4], STEIN, { vy: 0 });
    for (const s of [-1, 1]) { hit(PIER.x0, 635, s * 8.2, s * 8.6, -1.5, 1.35); hit(634, m, s * 6.1, s * 6.5, -2, Y - 0.05); hit(634, 636.4, s * 6.2, s * 8.5, -1, 1.5); }
    hit(m - 0.4, m, -6.5, 6.5, -3, Y - 0.05);
    // Joche: Pfähle mit Querbalken und Streben
    /** Joch bei x mit Pfählen an den Stellen vs; streben: zwischen welchen Pfählen */
    const joch = (x, vs, streben = 1) => {
      B.at(x, Z); const g = Math.min(...vs.map((v) => sand(x, v)));
      const nass = SEA + 0.9; const ab = Math.max(SEA - 3, g - 1);
      for (const v of vs) {
        const lo2 = Math.max(SEA - 3.2, sand(x, v) - 1); const k = rnd(0.9, 1.08);
        if (lo2 < nass) pfahl(x, Z + v, 0.27, 0.27, lo2, nass, tone(NASS, k));
        pfahl(x, Z + v, 0.25, 0.23, Math.max(nass, lo2), Y - 1.02, tone(PFAHL, k));
        hit(x - 0.27, x + 0.27, v - 0.27, v + 0.27, Math.max(SEA - 9, sand(x, v) - 1), Y - 0.6);
        if (g < SEA) T.drum('stahl', x, Z + v, [[0.29, nass + 1.2], [0.29, nass + 1.3]], 8, FARBE.eisen, NAH);
      }
      const v0 = vs[0]; const v1 = vs[vs.length - 1];
      T.balken('holz', [x, Y - 0.82, Z + v0 - 0.55], [x, Y - 0.82, Z + v1 + 0.55], 0.34, 0.4, tone(PFAHL, 0.92));
      const u = Math.max(nass + 0.35, ab + 1.4); const o = Y - 1.15; if (o - u < 1.2) return;
      for (let i = 0; i + 1 < vs.length; i += streben) for (const [p, q, d] of [[u, o, 0.16], [o, u, -0.16]]) T.balken('holz', [x + d, p, Z + vs[i]], [x + d, q, Z + vs[i + 1]], 0.1, 0.22, tone(PFAHL, 0.8));
      if (g < SEA) T.balken('holz', [x + 0.24, u + 0.1, Z + v0 - 0.4], [x + 0.24, u + 0.1, Z + v1 + 0.4], 0.12, 0.24, tone(PFAHL, 0.76));
    };
    const breit = [-13.4, -9.4, -5.4, 0, 5.4, 9.4, 13.4]; const schmal = [-5.4, 0, 5.4];
    for (const x of [662, 669, 676]) joch(x, schmal);
    for (const x of [686.6, 692.4, 698, 703.6, 709.4]) joch(x, breit, 2);
    for (const x of [717, 724.5, 732, 739.5, 746.5]) joch(x, schmal);
    const kopf = [749.2, 757, 764.6, 772.2, 779.8, 787.4, 795, 802.4, 811];
    for (const x of kopf) { const b = breite(x) - 0.9; const n = Math.round(b / 7.2); joch(x, Array.from({ length: 2 * n + 1 }, (_, i) => ((i - n) * b) / n), x < 750 || x > 810 ? 1 : 3); }
    // Streben längs an den Außenseiten des Kopfes
    for (const s of [-1, 1]) for (let i = 1; i < kopf.length - 2; i++) { const [a, b] = [kopf[i], kopf[i + 1]]; const v = s * 29.1; if (breite(a) < 29 || breite(b) < 29) continue; if (s < 0 && b > PIER.angel.x0 - 9 && a < PIER.angel.x1) continue; B.at((a + b) / 2, Z); for (const [p, q, d] of [[SEA + 1.3, Y - 1.15, 0.2], [Y - 1.15, SEA + 1.3, 0.36]]) T.balken('holz', [a, p, Z + v + s * d], [b, q, Z + v + s * d], 0.1, 0.22, tone(PFAHL, 0.8)); }
    // Unterseite: Längsträger und Bohlen von unten
    for (let i = 2; i + 1 < RAND.length; i++) {
      const xa = Math.max(PIER.mauer, RAND[i][0]); const xb = RAND[i + 1][0]; if (xb - xa < 0.1) continue; const a = breite(xa + 0.001) - 0.1; const b = breite(xb - 0.001) - 0.1; const y = Y - 0.2;
      B.at((xa + xb) / 2, Z); B.layer = T.lage('holz'); B.quad('hH', [xa, y, Z - a], [xb, y, Z - b], [xb, y, Z + b], [xa, y, Z + a], tone(PFAHL, 0.55), [-a / 2, xa / 2, -b / 2, xb / 2, b / 2, xb / 2, a / 2, xa / 2]);
      const w = Math.max(a, b); const n = Math.round((2 * w) / 2.6); // Längsträger, an den Schrägen gekürzt
      for (let k = 0; k <= n; k++) { const v = -w + 0.25 + ((2 * w - 0.5) * k) / n; const f = (q) => (Math.abs(a - b) < 0.1 ? (q < 0 ? xa : xb) : xa + ((xb - xa) * (Math.abs(v) - a)) / (b - a)); let l = xa; let r = xb; if (Math.abs(v) > Math.min(a, b)) { if (b > a) l = f(0); else r = f(0); } if (r - l > 0.4) T.balken('holz', [l, Y - 0.41, Z + v], [r, Y - 0.41, Z + v], 0.2, 0.42, tone(PFAHL, 0.72), NAH); }
    }
  }

  // ---------------------------------------------------------------- Geländer
  function gelaender() {
    /** Geländer entlang [x, v], … mit Pfosten, Handlauf aus Holz und Füllung aus Kreuz und Ring; s = Seite, auf der man läuft */
    const lauf = (P) => {
      for (let i = 0; i + 1 < P.length; i++) {
        const [xa, a] = P[i]; const [xb, b] = P[i + 1]; const l = Math.hypot(xb - xa, b - a); if (l < 0.2) continue;
        const n = Math.max(1, Math.round(l / 2.1)); const q = (t, y) => { const x = xa + (xb - xa) * t; const v = a + (b - a) * t; return [x, h(x, v) + y, Z + v]; };
        const ux = (xb - xa) / l; const uz = (b - a) / l;
        B.at((xa + xb) / 2, Z);
        for (let k = 0; k <= n; k++) {
          if (k === 0 && i > 0) continue; const p = q(k / n, 0);
          T.block('glatt', p[0], p[2], ux, uz, 0.13, 0.13, p[1] - 0.02, p[1] + 1.14, WEISS); T.block('glatt', p[0], p[2], ux, uz, 0.2, 0.2, p[1], p[1] + 0.14, WEISS, NAH);
          T.block('glatt', p[0], p[2], ux, uz, 0.18, 0.18, p[1] + 1.12, p[1] + 1.17, WEISS, NAH); T.drum('glatt', p[0], p[2], [[0.03, p[1] + 1.17], [0.075, p[1] + 1.24], [0.05, p[1] + 1.31], [0, p[1] + 1.33]], 6, GOLD, NAH);
        }
        const st = xa < PIER.rampe && xb > PIER.x0 && Math.abs(b - a) < 0.1 && xb - xa > 3 ? Math.min(n, 3) : 1;
        for (let k = 0; k < st; k++) {
          const s0 = k / st; const s1 = (k + 1) / st;
          T.balken('holz', q(s0, 1.06), q(s1, 1.06), 0.13, 0.07, tone(HOLZ, 1.2)); T.balken('glatt', q(s0, 0.9), q(s1, 0.9), 0.05, 0.05, WEISS); T.balken('glatt', q(s0, 0.16), q(s1, 0.16), 0.06, 0.06, WEISS);
        }
        for (let k = 0; k < n; k++) {
          const m = q((k + 0.5) / n, 0.53); const d = [uz, 0, -ux];
          for (const [y0, y1] of [[0.18, 0.88], [0.88, 0.18]]) T.balken('glatt', q((k + 0.05) / n, y0), q((k + 0.95) / n, y1), 0.028, 0.034, WEISS, NAH);
          T.ring('glatt', m, d, 0.2, 0.022, 10, 3, WEISS, { key: 'hDH' });
        }
        for (let s = 0; s < l - 0.05; s += 12) { const p = q(s / l, 0); const e = q(Math.min(1, (s + 12) / l), 0); railCollider(colliders, [p[0], p[2]], [e[0], e[2]], p[1], e[1], 1.1, { hw: 0.09, tief: 0.4 }); }
      }
    };
    const I = 0.16; // Geländer steht ein Stück innerhalb der Kante
    for (const s of [-1, 1]) {
      const tr = PIER.treppe; const p = (x, v) => [x, s * (v - I)];
      lauf([p(627.4, 8.6), p(634, 8.6), p(636.4, 6.5), p(tr[0], 6.5)]); lauf([p(PIER.x0 + 0.5, 8.6), p(623.5, 8.6)]);
      const teil = [p(tr[1], 6.5), p(682, 6.5), p(686, 14.5), p(710, 14.5), p(714, 6.5)];
      if (s < 0) { lauf([...teil, p(723.5, 6.5)]); lauf([p(724.5, 6.5), [748.16, -6.34], [748.16, -19.9], p(758, 30), p(PIER.angel.x0 - 9.4, 30)]); lauf([p(PIER.angel.x0 - 7.8, 30), p(802, 30), [811.84, -20], [811.84, 0]]); }
      else { lauf([...teil, [748.16, 6.34], [748.16, 19.9], p(758, 30), p(798.1, 30)]); lauf([p(799.1, 30), p(802, 30), [811.84, 20], [811.84, 0]]); }
    }
  }

  // ---------------------------------------------------------------- Lichtmasten und Lichterketten
  function masten() {
    const mast = (x, v, top = 4.9) => {
      B.at(x, Z); const y = h(x, v); const z = Z + v;
      T.drum('glatt', x, z, [[0.13, y - 0.5], [0.13, y + 0.5], [0.075, y + 0.62], [0.06, y + top], [0.1, y + top + 0.04], [0.1, y + top + 0.12], [0.03, y + top + 0.16]], 8, WEISS); T.drum('glatt', x, z, [[0.03, y + top + 0.16], [0.11, y + top + 0.28], [0.08, y + top + 0.4], [0, y + top + 0.44]], 8, GOLD, NAH);
      for (const k of [0.5, 2.2]) T.drum('glatt', x, z, [[0.14, y + k], [0.14, y + k + 0.07]], 8, GRUEN, NAH);
      hit(x - 0.1, x + 0.1, v - 0.1, v + 0.1, y - 0.5, y + top); return [x, y + top, z];
    };
    /** Kette von Mast zu Mast, hängt durch; Birnen alle 0,75 m */
    const kette = (a, b, bunt = false, hang = 0.055) => {
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]); const n = Math.max(3, Math.round(l / 0.78)); const q = (k) => { const t = k / n; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * l * hang, a[2] + (b[2] - a[2]) * t]; };
      B.at((a[0] + b[0]) / 2, Z); const F = ['#f2c26c', '#d9583c', '#f2c26c', '#3f9c8c', '#f2c26c', '#4f7fb8'].map(rgb);
      for (let k = 0; k < n; k++) { const p = q(k); T.pipe('glatt', p, q(k + 1), 0.009, 3, FARBE.schwarz, NAH); if (k) birne(p[0], p[1] - 0.09, p[2], 0.06, bunt ? F[k % 6] : BIRNE); }
    };
    const O = 0.12; // außen am Geländer
    const reihe = (xs, v) => [-1, 1].map((s) => xs.map((x) => mast(x, s * (v + O))));
    const bogenOben = (s) => [PIER.bogen, 6.4, Z + s * 6.9];
    const A = reihe([640, 652, 664, 676], 6.5); const C = reihe([720, 733], 6.5);
    const P = [-1, 1].map((s) => [[687, 14.62], [698, 14.62], [709, 14.62]].map(([x, v]) => mast(x, s * v, 6.6)));
    for (const i of [0, 1]) {
      const s = i ? 1 : -1; kette(bogenOben(s), A[i][0]); for (let k = 0; k < 3; k++) kette(A[i][k], A[i][k + 1]); kette(A[i][3], P[i][0]); kette(P[i][0], P[i][1]); kette(P[i][1], P[i][2]); kette(P[i][2], C[i][0]); kette(C[i][0], C[i][1]);
    }
    for (let k = 0; k < 4; k++) kette(A[0][k], A[1][k], false, 0.045);
    for (const c of C[0].keys()) kette(C[0][c], C[1][c], false, 0.045);
    // Budenplatz: bunte Ketten kreuz und quer; die Mitte bleibt für Autos und den Blick aufs Rad frei
    for (const [a, b] of [[0, 0], [1, 1], [2, 2], [0, 1], [1, 0], [1, 2], [2, 1]]) kette(P[0][a], P[1][b], true, 0.045);
    for (const v of [-5.7, 5.7]) rondell(698, v);
    // Kopf: Masten ringsum mit umlaufender Kette
    const um = [[748.1, 13], [752.9, 25.1], [768, 30.12], [785, 30.12], [801, 30.12], [807.2, 25], [812.12, 11]];
    const K = [-1, 1].map((s) => um.map(([x, v]) => mast(x, s * v)));
    for (const i of [0, 1]) { for (let k = 0; k + 1 < um.length; k++) kette(K[i][k], K[i][k + 1]); kette(C[i][1], K[i][0]); }
    kette(K[0][6], K[1][6]);
    // Birnen am Randbrett des Kopfes, spiegeln sich nachts im Wasser
    const rand = [[748, 6.5], [748, 20], [758, 30], [802, 30], [812, 20], [812, 0]];
    for (const s of [-1, 1]) for (let i = 0; i + 1 < rand.length; i++) { const [a, b] = [rand[i], rand[i + 1]]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); const n = Math.round(l / 1.9); const nx = (a[1] - b[1]) / l; const nv = (b[0] - a[0]) / l; B.at((a[0] + b[0]) / 2, Z); for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; birne(a[0] + (b[0] - a[0]) * t + nx * 0.1, Y - 0.4, Z + s * (a[1] + (b[1] - a[1]) * t + nv * 0.1), 0.07); } }
    // Lichtschein auf den Bohlen
    live.pools ||= [];
    for (const x of [646, 658, 670]) live.pools.push([x, Z, 14, Y]);
    live.pools.push([691, Z, 19, Y], [705, Z, 19, Y], [720, Z, 13, Y], [733, Z, 13, Y]);
    // Laternen auf dem Steg und dem Kopf (Bauart 2: alte Seebrücken-Laterne mit drei Kugeln)
    const lat = (x, v, rot = 0) => live.lamps.push([x, Z + v, rot, Y, 2]);
    for (const [x, v] of [[658, -5.7], [670, 5.7], [726.5, 5.7], [739, -5.7]]) lat(x, v, Math.PI / 2);
    for (const s of [-1, 1]) { lat(755, s * 17, s * 0.8); lat(762, s * 28, 0); lat(776, s * 28, 0); lat(792, s * 28, 0); lat(805.5, s * 19.5, s * 0.8); lat(809.8, s * 6, Math.PI / 2); }
  }

  /** Blumenrondell mit runder Bank */
  function rondell(x, v) {
    const z = Z + v; B.at(x, Z); const n = 12; const p = (r, w, y) => [x + Math.cos(w) * r, Y + y, z + Math.sin(w) * r];
    T.drum('glatt', x, z, [[0.7, Y], [0.7, Y + 0.62], [0.78, Y + 0.64], [0.78, Y + 0.72], [0.66, Y + 0.72], [0.66, Y + 0.66], [0, Y + 0.68]], n, WEISS); T.drum('glatt', x, z, [[0.71, Y + 0.12], [0.71, Y + 0.2]], n, GRUEN, NAH);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU; const b = ((i + 0.95) / n) * TAU; const c = tone(HOLZ, 1.35);
      T.face('holz', p(1.28, b, 0.47), p(1.28, a, 0.47), p(0.8, a, 0.47), p(0.8, b, 0.47), c); T.face('holz', p(1.28, b, 0.41), p(1.28, a, 0.41), p(1.28, a, 0.47), p(1.28, b, 0.47), tone(c, 0.85));
      T.face('holz', p(0.8, b, 0.41), p(0.8, a, 0.41), p(1.28, a, 0.41), p(1.28, b, 0.41), tone(c, 0.5), NAH); if (i % 2 === 0) T.balken('glatt', p(1.1, a + 0.24, 0), p(1.1, a + 0.24, 0.42), 0.06, 0.06, GRUEN, NAH);
    }
    T.drum('glatt', x, z, [[0.62, Y + 0.66], [0.66, Y + 0.86], [0.4, Y + 1.12], [0, Y + 1.22]], 10, rgb('#4f7a3f')); const F = ['#d8483c', '#f4d35e', '#f3f1ea', '#d06aa0'].map(rgb);
    for (let i = 0; i < 26; i++) { const a = i * 2.4; const q = 0.1 + (i / 26) * 0.52; const y = 1.2 - q * q * 0.85; T.drum('glatt', x + Math.cos(a) * q, z + Math.sin(a) * q, [[0.03, Y + y - 0.05], [0.075, Y + y], [0, Y + y + 0.06]], 5, F[i % 4], NAH); }
    hit(x - 0.7, x + 0.7, v - 0.7, v + 0.7, Y - 0.5, Y + 0.9); hit(x - 1.18, x + 1.18, v - 1.18, v + 1.18, Y - 0.5, Y + 0.47);
  }

  // ---------------------------------------------------------------- Eingangsbogen
  function bogen() {
    const X = PIER.bogen; const TV = 6.9; const HT = 5.1; B.at(X, Z); const CREME = rgb('#f2ead4');
    for (const s of [-1, 1]) {
      const v = s * TV; const y = h(X, v) - 0.02; const z = Z + v; const w = 2.3; const b = (ww, y0, y1, c, e) => box('glatt', X, v, ww, ww, y + y0, y + y1, c, e);
      // Turm: Sockel, Bretterwand, Ecken, Gesims
      box('beton', X, v, w + 0.3, w + 0.3, y - 0.6, y + 0.5, [1.15, 1.04, 0.86]); b(w + 0.36, 0.5, 0.6, WEISS); box('glatt', X, v, w, w, y + 0.6, y + HT, CREME);
      for (let k = 0; k < 15; k++) box('glatt', X, v, w + 0.05, w + 0.05, y + 0.62 + k * 0.3, y + 0.655 + k * 0.3, tone(CREME, 0.72), NAH); // Bretterfugen
      for (const a of [-1, 1]) for (const c of [-1, 1]) box('glatt', X + (a * w) / 2, v + (c * w) / 2, 0.2, 0.2, y + 0.6, y + HT, GRUEN);
      b(w + 0.24, 3.55, 3.7, GRUEN); b(w + 0.3, HT, HT + 0.12, WEISS); b(w + 0.62, HT + 0.12, HT + 0.3, GRUEN); b(w + 0.46, HT + 0.3, HT + 0.36, GOLD);
      hit(X - 1.3, X + 1.3, v - 1.3, v + 1.3, y - 1, y + HT + 0.4, { cam: true });
      // Fenster mit Läden, Schaukasten
      for (const d of [-1, 1]) {
        const fx = X + (d * w) / 2; const F = (vv, yy, o) => [fx + d * o, y + yy, z + vv]; const f = (a, c, y0, y1, o, col, key) => { const l = d > 0 ? c : a; const r = d > 0 ? a : c; B.quad(key, F(l, y0, o), F(r, y0, o), F(r, y1, o), F(l, y1, o), col); };
        box('glatt', fx, v, 0.1, 1.24, y + 1.35, y + 3.15, WEISS); f(-0.52, 0.52, 1.45, 3.05, 0.06, rgb('#f0cf8c'), 'hG'); for (const k of [-0.18, 0.18]) box('glatt', fx, v + k, 0.15, 0.05, y + 1.45, y + 3.05, WEISS, NAH); for (const k of [1.95, 2.5]) box('glatt', fx, v, 0.15, 1.04, y + k, y + k + 0.05, WEISS, NAH);
        for (const k of [-1, 1]) { box('blech', fx, v + k * 0.82, 0.1, 0.38, y + 1.4, y + 3.1, GRUEN); } box('glatt', fx + d * 0.1, v, 0.26, 1.1, y + 1.16, y + 1.34, tone(HOLZ, 0.9)); for (let i = 0; i < 6; i++) { const q = -0.44 + i * 0.176; T.drum('glatt', fx + d * 0.14, z + q, [[0.05, y + 1.32], [0.11, y + 1.42], [0, y + 1.52]], 6, rgb(['#d8483c', '#f4d35e', '#f3f1ea'][i % 3]), NAH); }
      }
      // Haube: geschweiftes Kupferdach mit goldener Kugel und Fahne
      T.drum('glatt', X, z, [[1.62, y + HT + 0.36], [1.5, y + HT + 0.62], [0.98, y + HT + 1.15], [0.72, y + HT + 1.75], [0.62, y + HT + 2.1], [0.2, y + HT + 2.75], [0.07, y + HT + 3.3]], 12, GRUEN); T.drum('glatt', X, z, [[1.7, y + HT + 0.3], [1.62, y + HT + 0.4]], 12, GOLD);
      T.drum('glatt', X, z, [[0.05, y + HT + 3.25], [0.2, y + HT + 3.45], [0.15, y + HT + 3.62], [0.02, y + HT + 3.72]], 10, GOLD);
      T.pipe('glatt', [X, y + HT + 3.6, z], [X, y + HT + 5.6, z], 0.028, 6, WEISS); live.flags.push({ x: X, z, y: y + HT + 3.7, h: 1.9, steg: 2 });
      for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; birne(X + Math.cos(a) * 1.68, y + HT + 0.34, z + Math.sin(a) * 1.68, 0.06); }
      live.pools.push([X, z - s * 0.5, 9, h(X, v)]);
    }
    // Bogen: zwei Gurte mit Fachwerk, davor das Schild
    const y = h(X, 0); const p = (t, o) => { const v = -5.75 + 11.5 * t; const b = Math.sin(t * Math.PI); return [y + (o ? 6.35 + b * 1.75 : 5.0 + b * 1.1), Z + v]; }; const n = 14;
    for (const d of [-0.32, 0.32]) for (let i = 0; i < n; i++) {
      const [a0, b0] = p(i / n, 0); const [a1, b1] = p((i + 1) / n, 0); const [c0, e0] = p(i / n, 1); const [c1, e1] = p((i + 1) / n, 1); const P = (yy, zz) => [X + d, yy, zz];
      T.balken('glatt', P(a0, b0), P(a1, b1), 0.12, 0.14, GRUEN); T.balken('glatt', P(c0, e0), P(c1, e1), 0.12, 0.14, GRUEN); T.balken('glatt', i % 2 ? P(a0, b0) : P(c0, e0), i % 2 ? P(c1, e1) : P(a1, b1), 0.06, 0.07, WEISS, NAH);
      T.balken('glatt', P(a0, b0), P(c0, e0), 0.06, 0.07, WEISS); if (d > 0) for (const [yy, zz] of [[a0, b0], [c0, e0]]) T.balken('glatt', [X - 0.32, yy, zz], [X + 0.32, yy, zz], 0.06, 0.06, WEISS, NAH);
      const [m, q] = p((i + 0.5) / n, 1); birne(X + d * 1.35, m + 0.1, q, 0.075); birne(X + d * 1.35, p((i + 0.5) / n, 0)[0] - 0.06, p((i + 0.5) / n, 0)[1], 0.075);
    }
    // Schild auf beiden Seiten: geschwungene Tafel, innen beleuchtet
    for (const d of [-1, 1]) {
      const x = X + d * 0.46; box('glatt', x, 0, 0.12, 7.0, y + 5.62, y + 7.3, WEISS); box('glatt', x + d * 0.02, 0, 0.12, 6.8, y + 5.72, y + 7.2, rgb('#a83a30'));
      T.decal(d < 0 ? 'bogen' : 'bogen2', [x + d * 0.09, y + 6.46, Z], [0, 0, -d], [0, 1, 0], 6.6, 1.42, [1, 1, 1], 'hL');
      for (let i = 0; i <= 16; i++) { const v = -3.42 + (6.84 * i) / 16; for (const k of [5.67, 7.25]) birne(x + d * 0.1, y + k, Z + v, 0.055, GOLD); } for (const v of [-3.45, 3.45]) for (const k of [6.05, 6.45, 6.85]) birne(x + d * 0.1, y + k, Z + v, 0.055, GOLD);
    }
    hit(X - 0.6, X + 0.6, -5.7, 5.7, y + 5, y + 8, { cam: false }); live.pools.push([X - 1, Z, 12, h(X - 1, 0)], [X + 6, Z, 11, h(X + 6, 0)]);
    place('riesenrad', 'Seebrücke', PIER.wheel.x, Z, '🎡');
  }

  // ---------------------------------------------------------------- Treppen zum Strand
  function strandtreppen() {
    const [x0, x1] = PIER.treppe;
    for (const s of [-1, 1]) {
      const v0 = 6.5; const n = 7; const unten = sand((x0 + x1) / 2, s * 8.6) + 0.04; const dy = (Y - unten) / n; B.at((x0 + x1) / 2, Z);
      for (let i = 0; i < n; i++) {
        const y = Y - dy * (i + 0) - dy; const a = v0 + i * 0.3; const m = s * (a + 0.17);
        box('holz', (x0 + x1) / 2, m, x1 - x0, 0.36, y - 0.07, y, tone(HOLZ, 1.2)); box('holz', (x0 + x1) / 2, s * (a + 0.02), x1 - x0 - 0.1, 0.03, y, y + dy - 0.06, tone(HOLZ, 0.8), NAH);
      }
      const e = v0 + n * 0.3; for (const x of [x0 + 0.04, x1 - 0.04]) T.balken('holz', [x, Y - 0.14, Z + s * v0], [x, unten - 0.1, Z + s * (e + 0.1)], 0.09, 0.3, LACK);
      hit(x0, x1, s * v0, s * e, -1, Y, { solid: false, roof: (x, z) => { const t = (Math.abs(z - Z) - v0) / (e - v0); return Y + (unten - Y) * Math.max(0, Math.min(1, t)); } });
      for (const x of [x0 + 0.05, x1 - 0.05]) { const q = (t, y) => [x, Y + (unten - Y) * t + y, Z + s * (v0 - 0.1 + (e - v0 + 0.1) * t)]; for (const t of [0.5, 1]) { const p = q(t, 0); T.block('glatt', p[0], p[2], 1, 0, 0.1, 0.1, p[1] - 0.1, p[1] + 1.05, WEISS); } T.balken('holz', q(0, 1.04), q(1, 1.02), 0.1, 0.07, tone(HOLZ, 1.2)); T.balken('glatt', q(0, 0.55), q(1, 0.55), 0.04, 0.05, WEISS, NAH); const a = q(0, 0); const c = q(1, 0); railCollider(colliders, [a[0], a[2]], [c[0], c[2]], a[1], c[1], 1.05, { hw: 0.05, tief: 0.6 }); }
    }
  }

  // ---------------------------------------------------------------- Angelsteg dicht über dem Wasser
  function angelsteg() {
    const { x0, x1, v0, v1, y } = PIER.angel; B.at(780, Z); const G = [0.86, 0.8, 0.7];
    for (let x = x0; x < x1; x++) { const k = rnd(0.86, 1.08); B.layer = T.lage('holz'); const u = rnd(0, 4); const q = Math.floor(rnd(0, 8)) / 8; B.quad('hH', [x, y, Z + v1], [x + 1, y, Z + v1], [x + 1, y, Z + v0], [x, y, Z + v0], G.map((c) => c * k), [u, q, u, q + 0.5, u + 2.5, q + 0.5, u + 2.5, q]); }
    B.quad('hH', [x0, y - 0.12, Z + v0], [x1, y - 0.12, Z + v0], [x1, y - 0.12, Z + v1], [x0, y - 0.12, Z + v1], tone(PFAHL, 0.5), [0, 0, 10, 0, 10, 2, 0, 2]);
    for (const v of [v0 + 0.05, v1 - 0.05]) T.balken('holz', [x0, y - 0.16, Z + v], [x1, y - 0.16, Z + v], 0.12, 0.36, tone(PFAHL, 0.95)); for (const x of [x0 + 0.05, x1 - 0.05]) T.balken('holz', [x, y - 0.16, Z + v0], [x, y - 0.16, Z + v1], 0.12, 0.36, tone(PFAHL, 0.95));
    hit(x0, x1, v0, v1, y - 0.4, y);
    for (const x of [x0 + 0.6, 778.6, 787.4, x1 - 0.6]) for (const v of [v0 + 0.2, v1 - 0.2]) { const o = v < -33 ? y + 1.0 : Y - 0.7; pfahl(x, Z + v, 0.2, 0.2, SEA - 3, y - 0.1, NASS); pfahl(x, Z + v, 0.19, 0.18, y - 0.1, o, PFAHL); if (v < -33) T.drum('stahl', x, Z + v, [[0.21, o - 0.16], [0.21, o + 0.02], [0, o + 0.05]], 8, WEISS, NAH); hit(x - 0.19, x + 0.19, v - 0.19, v + 0.19, SEA - 8, o); }
    // Taue zwischen den Pollern
    const P = [x0 + 0.6, 778.6, 787.4, x1 - 0.6]; for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { const t = (q) => [P[i] + ((P[i + 1] - P[i]) * q) / 6, y + 0.8 - Math.sin((q / 6) * Math.PI) * 0.3, Z + v0 + 0.2]; T.pipe('glatt', t(k), t(k + 1), 0.025, 4, rgb('#cdb98e'), NAH); }
    // Treppe vom Kopf hinunter: oben westlich, an der Außenseite entlang
    const t0 = x0 - 8.6; S.flight(Z - 32.9, Z - 31.4, x0 + 0.1, t0 + 0.6, y, Y, { quer: true, gel: 'wo', color: tone(HOLZ, 1.3), wange: WEISS, geld: WEISS });
    B.at(761, Z); box('holz', t0 - 0.1, -31.45, 1.5, 3.1, Y - 0.14, Y, tone(HOLZ, 1.25)); hit(t0 - 0.85, t0 + 0.65, -33, -29.9, Y - 0.14, Y); S.rail([[t0 + 0.6, Y, Z - 32.95], [t0 - 0.82, Y, Z - 32.95], [t0 - 0.82, Y, Z - 30]], { color: WEISS }); S.rail([[t0 + 0.6, Y, Z - 31.4], [t0 + 0.6, Y, Z - 30]], { color: WEISS });
    for (const x of [t0 - 0.7, t0 + 0.5]) { pfahl(x, Z - 32.8, 0.16, 0.15, SEA - 3, Y - 0.14, tone(PFAHL, 0.9)); hit(x - 0.15, x + 0.15, -32.95, -32.65, SEA - 6, Y - 0.2); }
    // Leitern aus dem Wasser: Angelsteg, Steg, Kopf (dort Lücken im Geländer)
    for (const [lx, lz, nx, nz, ly] of [[x1 + 0.16, Z - 33.6, 1, 0, y], [724, Z - 6.7, 0, -1, Y], [798.6, Z + 30.2, 0, 1, Y]]) addLadder(lx, lz, nx, nz, SEA - 1.7, ly, { nass: SEA + 0.35, tief: 0.2 });
  }

  // ---------------------------------------------------------------- Münzfernrohre am Geländer (hindurchschauen: fernrohr.js)
  function fernrohre() {
    const GUSS = tone(GRUEN, 1.25); const DUNKEL = rgb('#23282b');
    // x, v, Blickrichtung (Meer: dreht sich zum nächsten Segelboot): aufs Meer, zu beiden Ecken, zum Leuchtturm, zum Strand, zurück zur Stadt
    [[811.2, 0, 0, 1], [806.5, 24.6, 0.79, 1], [806.5, -24.6, -0.79, 1], [774.2, 29.3, 1.835], [778.6, -29.3, -2.3], [750.7, 21.6, 2.75]].forEach(([x, v, w, meer], k) => {
      B.at(x, Z); const c = Math.cos(w); const s = Math.sin(w); const z = Z + v; const p = (a, y, b = 0) => [x + c * a - s * b, Y + y, z + s * a + c * b]; const rund = (prof, seg, f, e = NAH) => T.drum('glatt', x, z, prof.map(([r, y]) => [r, Y + y]), seg, f, e);
      rund([[0.25, 0], [0.25, 0.04], [0.13, 0.1], [0.07, 0.2], [0.055, 0.95], [0.09, 1.02], [0.09, 1.08], [0, 1.09]], 12, GUSS, {}); rund([[0.075, 0.5], [0.085, 0.53], [0.075, 0.56]], 10, GOLD);
      // Gabel, Münzkasten, Rohr mit Sonnenblende, Okular
      for (const e of [-1, 1]) T.balken('glatt', p(0, 1.05, e * 0.105), p(0, 1.44, e * 0.105), 0.05, 0.022, GUSS, NAH); T.balken('glatt', p(0, 1.07, -0.12), p(0, 1.07, 0.12), 0.05, 0.04, GUSS, NAH);
      T.block('glatt', ...((q) => [q[0], q[2]])(p(-0.02, 0)), c, s, 0.17, 0.13, Y + 1.1, Y + 1.27, GOLD, { bottom: true, ...NAH }); T.pipe('glatt', p(-0.34, 1.37), p(0.3, 1.37), 0.082, 12, GUSS, { ...NAH, ends: true }); T.pipe('glatt', p(0.26, 1.37), p(0.46, 1.37), 0.105, 12, GUSS, { ...NAH, ends: true }); T.pipe('glatt', p(0.45, 1.37), p(0.468, 1.37), 0.088, 12, rgb('#2c4a5c'), { ...NAH, ends: true });
      for (const a of [-0.3, 0.24]) T.ring('glatt', p(a, 1.37), [c, 0, s], 0.086, 0.012, 12, 4, GOLD); T.pipe('glatt', p(-0.44, 1.37), p(-0.32, 1.37), 0.045, 9, DUNKEL, { ...NAH, ends: true }); T.pipe('glatt', p(-0.16, 1.32, 0.0), p(-0.38, 1.2, 0.0), 0.014, 5, DUNKEL, { ...NAH, ends: true });
      hit(x - 0.16, x + 0.16, v - 0.16, v + 0.16, Y - 0.3, Y + 1.45);
      (live.fernrohre ||= []).push({ x, y: Y, z, w, meer }); (live.interact ||= []).push({ x: x - c * 0.75, z: z - s * 0.75, y: Y, r: 0.85, label: 'Durchschauen', id: `fernrohr:${k}` });
    });
    // Plätze für Möwen: Mastspitzen, Angelsteg-Pfähle, Bohlen
    const { angel } = PIER; const M = live.stegSitz = [];
    for (const s of [-1, 1]) for (const [x, v, top] of [[640, 6.62, 5.34], [664, 6.62, 5.34], [687, 14.62, 7.04], [709, 14.62, 7.04], [720, 6.62, 5.34], [748.1, 13, 5.34], [752.9, 25.1, 5.34], [785, 30.12, 5.34], [807.2, 25, 5.34], [812.12, 11, 5.34]]) M.push([x, Y + top, Z + s * v]);
    for (const x of [angel.x0 + 0.6, 778.6, 787.4, angel.x1 - 0.6]) M.push([x, angel.y + 1.05, Z + angel.v0 + 0.2]);
    for (const [x, v] of [[671, 1.2], [694, 2.6], [703, -2.2], [716, 4.6], [724, -4.4], [738, 1.6], [760, 20.5], [757.5, -11.5], [783, 21.5], [798, -20.5], [786.5, 11.8], [808.6, -21.4], [764.6, -21.8]]) M.push([x, Y, Z + v, true]);
  }

  // ---------------------------------------------------------------- Bänke, Papierkörbe, Fahnen, Buden
  function ausstattung() {
    const bank = (x, v, rot) => live.props.push(['bench', x, Z + v, rot, Y]);
    for (const [x, v] of [[649, -5.5], [661, 5.5], [667, -5.5], [673, 5.5], [718, 5.5], [730, -5.5], [736, 5.5], [743, -5.5]]) bank(x, v, v < 0 ? Math.PI : 0);
    for (const s of [-1, 1]) { for (const x of [765, 770, 781, 787, 797]) if (s > 0 || x > 765) bank(x, s * 28.6, s < 0 ? Math.PI : 0); for (const v of [12.2, 16.4]) bank(810.4, s * v, -Math.PI / 2); }
    for (const [x, v] of [[655.6, 5.7], [716.4, -5.7], [742, 5.7], [757.5, 20.6], [757.5, -20.6], [784, 28.7], [784, -28.7], [810.6, 10.3]]) live.props.push(['trash', x, Z + v, 0, Y]);
    for (const [x, v] of [[629.6, 7.6], [629.6, -7.6], [632.4, 7.6], [632.4, -7.6]]) live.props.push(['kuebel', x, Z + v, 0, h(x, v)]);
    for (const s of [-1, 1]) for (const [x, v] of [[750, 18.6], [758.8, 28.8], [801.2, 28.8], [810.4, 19]]) live.flags.push({ x, z: Z + s * v, y: Y, h: 9, steg: 1 });
  }
}
