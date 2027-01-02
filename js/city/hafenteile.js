import * as THREE from 'three';
import { rgb } from './builder.js';
import { HL } from './hafentex.js';

// Baukasten für den Hafen: Flächen, Kästen, Rohre, Drehteile, Reifen, Container und Aufschriften mit den
// gemalten Oberflächen aus hafentex.js. key 'hH' = immer sichtbar, 'hDH' = feine Teile (nur in der Nähe).

const TAU = Math.PI * 2;
export const FARBE = {
  beton: rgb('#c9c4b8'), kante: rgb('#d8d3c8'), gelb: rgb('#e3ab1c'), schwarz: rgb('#26292b'), gummi: rgb('#1d1f20'), zink: rgb('#b9bfc1'),
  weiss: rgb('#eeece6'), rot: rgb('#c23a26'), orange: rgb('#e2601f'), blau: rgb('#2f6d96'), eisen: rgb('#3a3f43'), holz: rgb('#c4a67e'),
};
const CC = ['#b5402f', '#2f6aa0', '#3f8a5c', '#d08a2c', '#8f9498', '#6a3f7a', '#e4dfd2', '#27596b', '#8a2f2a', '#1f4a78'].map(rgb);

/** erfundene Reedereien: Aufschrift (Bogen), Lack, Schriftfarbe */
const LINIEN = [
  { n: 'l0', c: rgb('#2a5f92'), t: [0.96, 0.96, 0.94] }, { n: 'l1', c: rgb('#b0402c'), t: [0.97, 0.95, 0.9] }, { n: 'l2', c: rgb('#dcd7ca'), t: [0.1, 0.28, 0.38] },
  { n: 'l3', c: rgb('#2f7a58'), t: [0.97, 0.93, 0.7] }, { n: 'l4', c: rgb('#d28a24'), t: [0.13, 0.12, 0.12] },
];

export function hafenKit({ B, V, tone, rnd, pick, colliders }) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  let drin = 0; // 32 = Innenraum (hafentex.js): eigenes Licht, kein Regen
  const use = (name) => { const h = HL[name]; B.layer = h[0] + drin; return h; };

  /** Viereck a→b unten (von außen links → rechts), c über b, d über a. Bild läuft in Metern; vy: Höhe, an der das Bild beginnt */
  function face(name, a, b, c, d, color, { key = 'hH', u0 = 0, vy = null, uv = null } = {}) {
    const [, mu, mv] = use(name);
    if (!uv) {
      const w = len(sub(b, a)) / mu;
      if (vy !== null) uv = [u0, (a[1] - vy) / mv, u0 + w, (b[1] - vy) / mv, u0 + w, (c[1] - vy) / mv, u0, (d[1] - vy) / mv];
      else { const h = len(sub(d, a)) / mv; uv = [u0, 0, u0 + w, 0, u0 + w, h, u0, h]; }
    }
    B.quad(key, a, b, c, d, color, uv);
  }
  /** waagerechte Fläche aus vier Punkten [x, z] im Uhrzeigersinn von oben (Umlauf der Blöcke), Bild fest in der Welt */
  function flat(name, P, y, color, { key = 'hH', turn = false } = {}) {
    const [, mu, mv] = use(name);
    const h = (i) => (typeof y === 'function' ? y(P[i]) : y);
    const t = (p) => (turn ? [p[1] / mu, p[0] / mv] : [p[0] / mu, -p[1] / mv]);
    B.quad(key, V(P[3], h(3)), V(P[2], h(2)), V(P[1], h(1)), V(P[0], h(0)), color, [...t(P[3]), ...t(P[2]), ...t(P[1]), ...t(P[0])]);
  }
  /** Kasten: Mitte, Achse, Breite × Tiefe, Höhen. top: anderes Bild für den Deckel; stand: Bild steht senkrecht statt an der Welt ausgerichtet */
  function block(name, cx, cz, ux, uz, w, d, y0, y1, color, { key = 'hH', top = name, topColor = color, bottom = false, turn = false } = {}) {
    const a = w / 2; const b = d / 2;
    const P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [cx + ux * s * a - uz * t * b, cz + uz * s * a + ux * t * b]);
    for (let i = 0; i < 4; i++) {
      const p = P[i]; const q = P[(i + 1) % 4];
      if (turn) { const [, mu, mv] = use(name); const l = Math.hypot(q[0] - p[0], q[1] - p[1]) / mv; const h = (y1 - y0) / mu; B.quad(key, V(q, y0), V(p, y0), V(p, y1), V(q, y1), color, [0, 0, 0, l, h, l, h, 0]); }
      else face(name, V(q, y0), V(p, y0), V(p, y1), V(q, y1), color, { key });
    }
    const [, mu, mv] = use(top);
    B.quad(key, V(P[3], y1), V(P[2], y1), V(P[1], y1), V(P[0], y1), topColor, [0, 0, w / mu, 0, w / mu, d / mv, 0, d / mv]);
    if (bottom) face(name, V(P[0], y0), V(P[1], y0), V(P[2], y0), V(P[3], y0), color, { key });
    return P;
  }
  /** rundes Rohr oder Seil zwischen zwei Raumpunkten */
  function pipe(name, a, b, r, seg, color, { key = 'hH', r1 = r, ends = false } = {}) {
    const [, mu, mv] = use(name);
    const d = norm(sub(b, a)); const l = len(sub(b, a));
    const e = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const n1 = norm(cross(d, e)); const n2 = cross(d, n1);
    const N = (j) => { const w = (j / seg) * TAU; const c = Math.cos(w); const s = Math.sin(w); return [n1[0] * c + n2[0] * s, n1[1] * c + n2[1] * s, n1[2] * c + n2[2] * s]; };
    const at = (p, n, k) => [p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k];
    for (let j = 0; j < seg; j++) {
      const p = N(j); const q = N(j + 1); const u = (j * TAU * r) / seg / mu; const w = ((j + 1) * TAU * r) / seg / mu;
      B.smooth(key, [at(a, p, r), at(a, q, r), at(b, q, r1), at(b, p, r1)], [p, q, q, p], color, [u, 0, w, 0, w, l / mv, u, l / mv]);
      if (ends) { B.tri(key, b, at(b, p, r1), at(b, q, r1), color, [0, 0, 0.1, 0, 0.1, 0.1]); B.tri(key, a, at(a, q, r), at(a, p, r), color, [0, 0, 0.1, 0, 0.1, 0.1]); }
    }
  }
  /** Balken zwischen zwei Raumpunkten, w breit (waagerecht), h hoch; Enden geschlossen */
  function balken(name, a, b, w, h, color, { key = 'hH' } = {}) {
    const d = norm(sub(b, a)); const r = Math.abs(d[1]) > 0.98 ? [1, 0, 0] : norm(cross(d, [0, 1, 0])); const o = cross(r, d);
    const p = (e, s, t) => [0, 1, 2].map((k) => e[k] + (r[k] * s * w) / 2 + (o[k] * t * h) / 2);
    face(name, p(a, 1, -1), p(b, 1, -1), p(b, 1, 1), p(a, 1, 1), color, { key }); face(name, p(b, -1, -1), p(a, -1, -1), p(a, -1, 1), p(b, -1, 1), color, { key });
    face(name, p(a, 1, 1), p(b, 1, 1), p(b, -1, 1), p(a, -1, 1), color, { key }); face(name, p(a, -1, -1), p(b, -1, -1), p(b, 1, -1), p(a, 1, -1), color, { key });
    face(name, p(a, -1, -1), p(a, 1, -1), p(a, 1, 1), p(a, -1, 1), color, { key }); face(name, p(b, 1, -1), p(b, -1, -1), p(b, -1, 1), p(b, 1, 1), color, { key });
  }
  /** Drehteil um die Hochachse: profil = [[Radius, Höhe], …] von unten nach oben; oben offen endend mit Radius 0 */
  function drum(name, x, z, prof, seg, color, { key = 'hH' } = {}) {
    const [, mu, mv] = use(name);
    let v = 0;
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, y0] = prof[i]; const [r1, y1] = prof[i + 1];
      const l = Math.hypot(r1 - r0, y1 - y0); const nr = (y1 - y0) / l; const ny = -(r1 - r0) / l;
      const R = Math.max(r0, r1);
      for (let j = 0; j < seg; j++) {
        const a = (j / seg) * TAU; const b = ((j + 1) / seg) * TAU;
        const C = [Math.cos(a), Math.sin(a)]; const D = [Math.cos(b), Math.sin(b)];
        const na = [C[0] * nr, ny, C[1] * nr]; const nb = [D[0] * nr, ny, D[1] * nr];
        B.smooth(key, [[x + D[0] * r0, y0, z + D[1] * r0], [x + C[0] * r0, y0, z + C[1] * r0], [x + C[0] * r1, y1, z + C[1] * r1], [x + D[0] * r1, y1, z + D[1] * r1]], [nb, na, na, nb], color,
          [(b * R) / mu, v / mv, (a * R) / mu, v / mv, (a * R) / mu, (v + l) / mv, (b * R) / mu, (v + l) / mv]);
      }
      v += l;
    }
  }
  /** Ring (Reifen, Rettungsring): Mitte c, Achse n (Raumrichtung), Radius R, Dicke r; col(i) = Farbe je Stück */
  function ring(name, c, n, R, r, segs, seg, col, { key = 'hDH', flach = 1 } = {}) {
    use(name);
    n = norm(n);
    const e1 = norm(cross(Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], n)); const e2 = cross(n, e1);
    const P = (i, j) => {
      const a = (i / segs) * TAU; const b = (j / seg) * TAU;
      const o = [0, 1, 2].map((k) => e1[k] * Math.cos(a) + e2[k] * Math.sin(a));
      const m = [0, 1, 2].map((k) => o[k] * Math.cos(b) + n[k] * Math.sin(b));
      return [[0, 1, 2].map((k) => c[k] + o[k] * (R + Math.cos(b) * r) + n[k] * Math.sin(b) * r * flach), m];
    };
    for (let i = 0; i < segs; i++) for (let j = 0; j < seg; j++) {
      const [a, na] = P(i, j); const [b, nb] = P(i + 1, j); const [d, nd] = P(i + 1, j + 1); const [e, ne] = P(i, j + 1);
      B.smooth(key, [a, b, d, e], [na, nb, nd, ne], typeof col === 'function' ? col(i) : col, [i * 0.2, j * 0.1, i * 0.2 + 0.2, j * 0.1, i * 0.2 + 0.2, j * 0.1 + 0.1, i * 0.2, j * 0.1 + 0.1]);
    }
  }
  /** Kette aus schmalen Gliedern (abwechselnd gedreht) */
  function chain(a, b, color = FARBE.eisen, w = 0.05) {
    const l = len(sub(b, a)); const n = Math.max(1, Math.round(l / 0.16)); const d = sub(b, a);
    for (let i = 0; i < n; i++) {
      const p = [0, 1, 2].map((k) => a[k] + (d[k] * (i + 0.08)) / n); const q = [0, 1, 2].map((k) => a[k] + (d[k] * (i + 0.92)) / n);
      pipe('stahl', p, q, i % 2 ? w * 0.5 : w * 0.34, 4, color, { key: 'hDH' });
    }
  }
  /** Container (12,19 × 2,44 × 2,59 m), along = längs in z-Richtung; Türen an einem Ende */
  function container(x, z, along, y, color = null, turn = rnd(0, 1) < 0.5) {
    const fest = typeof color === 'number'; // bestimmte Reederei
    const m = fest ? color : color ? -1 : Math.floor(rnd(0, LINIEN.length * 1.6)); const linie = LINIEN[m];
    const c = fest ? linie.c : color || tone(linie ? linie.c : pick(CC), rnd(0.86, 1.08));
    const [ux, uz] = along ? [0, 1] : [1, 0]; const s = turn ? 1 : -1;
    const L = 12.19 / 2; const W = 1.22; const h = 2.59;
    const p = (u, v, k) => [x + ux * u * s - uz * v * s, y + k, z + uz * u * s + ux * v * s];
    B.at(x, z);
    const o = rnd(0, 1) < 0.5 ? 0 : 0.5;
    for (const q of [1, -1]) face('well', p(-L * q, W * q, 0), p(L * q, W * q, 0), p(L * q, W * q, h), p(-L * q, W * q, h), c, { uv: [o, 0, o + 5, 0, o + 5, 1, o, 1] });
    face('tuer', p(L, W, 0), p(L, -W, 0), p(L, -W, h), p(L, W, h), c, { uv: [0, 0, 1, 0, 1, 1, 0, 1] });
    face('well', p(-L, -W, 0), p(-L, W, 0), p(-L, W, h), p(-L, -W, h), c, { uv: [0, 0, 1, 0, 1, 1, 0, 1] });
    face('cdach', p(-L, W, h), p(L, W, h), p(L, -W, h), p(-L, -W, h), c, { uv: [0, 0, 1, 0, 1, 5, 0, 5] });
    if (y > -3.4) face('stahl', p(-L, -W, 0), p(L, -W, 0), p(L, W, 0), p(-L, W, 0), tone(c, 0.5));
    if (linie) {
      const g = p(-1, 0, 0); const r = [(g[0] - x) * -1, 0, (g[2] - z) * -1]; const R2 = [-r[0], 0, -r[2]];
      const u = rnd(-0.8, 0.8);
      decal(linie.n, p(u, W + 0.012, 1.45), r, [0, 1, 0], 5.6, 1.12, linie.t); decal(linie.n, p(-u, -W - 0.012, 1.45), R2, [0, 1, 0], 5.6, 1.12, linie.t);
      const id = `id${Math.floor(rnd(0, 3.99))}`; const e = p(0, 1, 0); const E = [e[0] - x, 0, e[2] - z];
      decal(id, p(L + 0.012, -0.58, 2.2), [-E[0], 0, -E[2]], [0, 1, 0], 0.95, 0.24, linie.t); decal(id, p(L - 0.95, W + 0.012, 2.28), r, [0, 1, 0], 1.25, 0.3, linie.t); decal(id, p(-L + 0.95, -W - 0.012, 2.28), R2, [0, 1, 0], 1.25, 0.3, linie.t);
    }
    // Eckbeschläge
    for (const a of [-1, 1]) for (const b of [-1, 1]) for (const k of [0, h - 0.13]) { const q = p(a * (L - 0.08), b * (W - 0.07), 0); block('stahl', q[0], q[2], ux, uz, 0.2, 0.18, y + k - 0.008, y + k + 0.138, tone(c, 0.72), { key: 'hDH' }); }
    return c;
  }
  /** Aufschrift oder Fleck aus dem Bogen (SCHILD): Mitte c, Richtung nach rechts r, nach oben o, Maße */
  function decal(name, c, r, o, w, h, color = [1, 1, 1], key = 'hS') {
    const S = SCHILD[name]; if (!S) throw new Error(`Schild ${name}`);
    const p = (s, t) => [0, 1, 2].map((k) => c[k] + (r[k] * s * w) / 2 + (o[k] * t * h) / 2);
    B.quad(key, p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), color, [S[0], S[1], S[2], S[1], S[2], S[3], S[0], S[3]]);
  }
  /** Blechschild mit Dicke: vorn die Aufschrift, hinten blankes Blech. Mitte c, waagerechte Richtung nach rechts r */
  function tafel(name, c, r, w, h, { back = FARBE.zink } = {}) {
    const n = [-r[2], r[0]]; // zeigt nach vorn
    block('stahl', c[0] - n[0] * 0.018, c[2] - n[1] * 0.018, r[0], r[2], w - 0.026, 0.028, c[1] - h / 2 + 0.013, c[1] + h / 2 - 0.013, back, { bottom: true });
    decal(name, c, r, [0, 1, 0], w, h);
  }
  /** Zahl aus einzelnen Ziffern */
  function number(n, c, r, o, h, color, key = 'hS') {
    const s = String(n); const w = h * 0.62;
    for (let i = 0; i < s.length; i++) { const t = (i - (s.length - 1) / 2) * w; decal(`z${s[i]}`, [0, 1, 2].map((k) => c[k] + r[k] * t), r, o, w, h, color, key); }
  }
  let nahDraussen = 0;
  return { innen: (an, licht = null, kachel = 0) => { if (an && !B.raum) nahDraussen = B.nah; drin = an ? 32 : 0; B.licht = (an && licht) || [1, 1, 1]; if (kachel || B.raum) { B.raum = an ? kachel : 0; B.nah = B.raum || nahDraussen; } }, lage: (name) => use(name)[0] + drin, schild: (name) => SCHILD[name], face, flat, block, balken, pipe, drum, ring, chain, container, decal, tafel, number, CC, sub, len, norm };
}

// ---------------------------------------------------------------- Aufschriften, Schilder und Flecken

/** Name → [u0, v0, u1, v1] im gemeinsamen Bogen */
export const SCHILD = {};
const BOGEN = [2048, 1888];

const LIST = [];
const add = (name, w, h, draw) => LIST.push({ name, w, h, draw });
const FONT = '"Arial Narrow", "Roboto Condensed", "Helvetica Neue", Arial, sans-serif';
const text = (g, t, x, y, size, col, maxW, weight = 800) => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = col; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y, maxW); };
/** Farbe blättert ab */
const worn = (g, w, h, R, k) => { g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < (w * h * k) / 300; i++) { g.fillStyle = `rgba(0,0,0,${0.3 + R() * 0.7})`; const s = 0.6 + R() * R() * 5; g.fillRect(R() * w, R() * h, s * 1.6, s); } g.globalCompositeOperation = 'source-over'; };

for (let i = 0; i < 10; i++) add(`z${i}`, 60, 92, (g, w, h, R) => { text(g, String(i), w / 2, h / 2 + 5, 92, '#fff', w - 4); worn(g, w, h, R, 1.1); });
for (let i = 1; i < 4; i++) add(`kai${i}`, 310, 100, (g, w, h, R) => { text(g, `KAI ${i}`, w / 2, h / 2 + 6, 104, '#fff', w - 10); worn(g, w, h, R, 1.2); });
const plate = (g, w, h, bg, rim) => { g.fillStyle = rim; g.beginPath(); g.roundRect(1, 1, w - 2, h - 2, 9); g.fill(); g.fillStyle = bg; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 6); g.fill(); };
add('ring', 120, 120, (g, w, h) => { plate(g, w, h, '#1d7a45', '#f3f3ee'); g.strokeStyle = '#fff'; g.lineWidth = 15; g.beginPath(); g.arc(w / 2, h / 2, 29, 0, 7); g.stroke(); g.strokeStyle = '#1d7a45'; g.lineWidth = 16; for (let i = 0; i < 4; i++) { g.beginPath(); g.arc(w / 2, h / 2, 29, i * 1.571 + 0.62, i * 1.571 + 0.95); g.stroke(); } });
add('leiter', 120, 120, (g, w, h) => { plate(g, w, h, '#1f5c9c', '#f3f3ee'); g.strokeStyle = '#fff'; g.lineWidth = 7; g.beginPath(); for (const x of [42, 78]) { g.moveTo(x, 20); g.lineTo(x, 100); } for (let y = 32; y < 98; y += 15) { g.moveTo(42, y); g.lineTo(78, y); } g.stroke(); });
add('lasten', 250, 170, (g, w, h) => { plate(g, w, h, '#f2c31c', '#1b1b1b'); g.fillStyle = '#1b1b1b'; g.beginPath(); g.moveTo(62, 26); g.lineTo(108, 104); g.lineTo(16, 104); g.fill(); g.fillStyle = '#f2c31c'; g.beginPath(); g.moveTo(62, 42); g.lineTo(96, 97); g.lineTo(28, 97); g.fill(); g.fillStyle = '#1b1b1b'; g.fillRect(47, 74, 30, 17); g.fillRect(60, 52, 4, 22); text(g, 'SCHWEBENDE', 176, 48, 27, '#1b1b1b', 124); text(g, 'LASTEN', 176, 80, 32, '#1b1b1b', 124); text(g, 'Nicht unter dem Kran aufhalten', w / 2, 136, 20, '#1b1b1b', w - 26, 700); });
add('kante', 250, 120, (g, w, h) => { plate(g, w, h, '#f2efe6', '#b3261c'); text(g, 'ABSTURZGEFAHR', w / 2, 42, 30, '#b3261c', w - 26); text(g, 'Kaikante nicht gesichert', w / 2, 80, 20, '#2a2a2a', w - 30, 600); });
add('zutritt', 250, 170, (g, w, h) => { plate(g, w, h, '#f2efe6', '#1f4a78'); g.fillStyle = '#c0281e'; g.beginPath(); g.arc(52, 62, 34, 0, 7); g.fill(); g.fillStyle = '#fff'; g.fillRect(28, 54, 48, 16); text(g, 'HAFENGELÄNDE', 166, 48, 25, '#1f4a78', 142); text(g, 'Betreten auf', 166, 78, 20, '#2a2a2a', 140, 600); text(g, 'eigene Gefahr', 166, 102, 20, '#2a2a2a', 140, 600); text(g, 'Helm tragen · 20 km/h', w / 2, 142, 21, '#2a2a2a', w - 28, 700); });
add('terminal', 500, 62, (g, w, h, R) => { text(g, 'MÖWENKAI TERMINAL', w / 2, h / 2 + 3, 58, '#fff', w - 8); worn(g, w, h, R, 0.5); });
add('einfahrt', 420, 150, (g, w, h) => { plate(g, w, h, '#1d4f6e', '#f3f0e4'); text(g, 'MÖWENKAI', w / 2, 46, 58, '#f3f0e4', w - 40); g.fillStyle = '#f2c31c'; g.fillRect(28, 80, w - 56, 5); text(g, 'Fischmarkt · Leuchtturm · Terminal', w / 2, 113, 26, '#cfe0ea', w - 40, 600); });
add('fischer', 330, 100, (g, w, h) => { plate(g, w, h, '#1d4f6e', '#f3f0e4'); text(g, 'FISCHEREIHAFEN', w / 2, h / 2 + 3, 40, '#f3f0e4', w - 36); });
// Fahrbahnen: Pfeile (nach oben), STOP, Parkplatz, Lkw-Spur
const spitze = (g, x, y, a, s) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.62, s * 0.25); g.lineTo(-s * 0.62, s * 0.25); g.fill(); g.restore(); };
add('pfeilG', 70, 300, (g, w, h, R) => { g.fillStyle = '#fff'; g.fillRect(w / 2 - 8, 96, 16, h - 100); spitze(g, w / 2, 84, 0, 80); worn(g, w, h, R, 0.9); });
for (const [n, s] of [['L', -1], ['R', 1]]) add(`pfeil${n}`, 130, 300, (g, w, h, R) => { const x = w / 2 - s * 28; g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 16; g.beginPath(); g.moveTo(x, h - 4); g.lineTo(x, 130); g.quadraticCurveTo(x, 84, x + s * 30, 84); g.stroke(); spitze(g, x + s * 34, 84, s * Math.PI / 2, 56); worn(g, w, h, R, 0.9); });
add('stop', 250, 100, (g, w, h, R) => { text(g, 'STOP', w / 2, h / 2 + 5, 106, '#fff', w - 6); worn(g, w, h, R, 1.0); });
add('parken', 96, 122, (g, w, h, R) => { text(g, 'P', w / 2, h / 2 + 6, 124, '#fff', w - 4); worn(g, w, h, R, 1.0); });
add('lkw', 200, 88, (g, w, h, R) => { text(g, 'LKW', w / 2, h / 2 + 4, 92, '#fff', w - 4); worn(g, w, h, R, 1.0); });
add('strandweg', 300, 74, (g, w, h) => { g.fillStyle = '#6d5236'; g.fillRect(0, 0, w, h); text(g, 'STRANDWEG  ›', w / 2, h / 2 + 3, 44, '#f2ead2', w - 30); });
// ausgebesserte Stellen im Asphalt (dunkler, mit Teerkante)
for (let k = 0; k < 2; k++) add(`flick${k}`, 200, 150, (g, w, h, R) => { g.fillStyle = `rgba(28,27,26,${k ? 0.34 : 0.5})`; g.fillRect(4, 4, w - 8, h - 8); for (let i = 0; i < 1500; i++) { g.fillStyle = R() < 0.5 ? 'rgba(10,10,10,0.35)' : 'rgba(190,184,172,0.22)'; g.fillRect(5 + R() * (w - 12), 5 + R() * (h - 12), 1.6, 1.6); } g.strokeStyle = 'rgba(12,12,12,0.7)'; g.lineWidth = 3.5; g.strokeRect(4, 4, w - 8, h - 8); });
// Reedereien und Containernummern (weiß gemalt, Farbe kommt vom Teil)
const ZEICHEN = [
  (g) => { g.beginPath(); g.moveTo(10, 66); g.lineTo(40, 14); g.lineTo(56, 42); g.lineTo(70, 20); g.lineTo(96, 66); g.fill(); }, // Berge
  (g) => { g.lineWidth = 11; for (const r of [14, 32]) { g.beginPath(); g.arc(52, 42, r, 0.4, 5.6); g.stroke(); } }, // Ringe
  (g) => { g.beginPath(); g.ellipse(48, 44, 40, 20, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(80, 44); g.lineTo(104, 20); g.lineTo(100, 60); g.fill(); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(28, 38, 4, 0, 7); g.fill(); g.globalCompositeOperation = 'source-over'; }, // Wal
  (g) => { for (let i = 0; i < 3; i++) { g.save(); g.translate(20 + i * 28, 42); g.transform(1, 0, -0.35, 1, 0, 0); g.fillRect(-8, -28, 17, 56); g.restore(); } }, // Balken
  (g) => { g.lineWidth = 10; g.beginPath(); for (const y of [24, 46, 68]) { g.moveTo(8, y); g.quadraticCurveTo(30, y - 24, 52, y); g.quadraticCurveTo(74, y + 20, 98, y - 4); } g.stroke(); }, // Wellen
];
['KORVANO', 'OSTARIN', 'BLAUWAL', 'TRAVIKO', 'HULVIG'].forEach((n, i) => add(`l${i}`, 440, 88, (g, w, h, R) => { g.fillStyle = g.strokeStyle = '#fff'; ZEICHEN[i](g); text(g, n, 276, h / 2 + 4, 78, '#fff', 318); worn(g, w, h, R, 0.35); }));
['KRVU 482117 6', 'OSTU 730254 1', 'BWLU 118906 3', 'TRKU 905541 8'].forEach((n, i) => add(`id${i}`, 190, 44, (g, w, h) => text(g, n, w / 2, h / 2 + 2, 30, '#fff', w - 6, 700)));
for (const c of 'ABCDE') add(`z${c}`, 60, 92, (g, w, h, R) => { text(g, c, w / 2, h / 2 + 5, 92, '#fff', w - 4); worn(g, w, h, R, 1.1); });
// Zaunfeld (Maschendraht), Schilder am Tor
// Mittelpier, Lagerhalle und Tanklager
add('altkran', 260, 56, (g, w, h, R) => { text(g, 'TRAGLAST 12 t', w / 2, h / 2 + 3, 46, '#f1ead6', w - 10); worn(g, w, h, R, 0.8); });
add('kran3', 260, 56, (g, w, h, R) => { text(g, 'MÖWENKAI  3', w / 2, h / 2 + 3, 48, '#f1ead6', w - 8); worn(g, w, h, R, 0.9); });
// Alter Drehkran: runde Anzeigen, Hauptschalter, Hochspannung, Schaltplan, Lasttabelle
[['V', 'V', 0, 500, 0.02], ['A', 'A', 0, 80, 0.02], ['T', 't', 0, 14, 0.02], ['M', 'm', 6, 30, 0.42]].forEach(([k, einheit, von, bis, zeig]) => add(`skala${k}`, 112, 112, (g) => {
  g.translate(56, 56); g.fillStyle = '#efe9d6'; g.beginPath(); g.arc(0, 0, 55, 0, 7); g.fill(); const w = (t) => Math.PI * (0.75 + 1.5 * t); g.strokeStyle = '#22262a'; g.fillStyle = '#22262a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 12px ${FONT}`;
  for (let i = 0; i <= 20; i++) { const a = w(i / 20); const l = i % 5 ? 5 : 10; g.lineWidth = i % 5 ? 1.4 : 2.6; g.beginPath(); g.moveTo(Math.cos(a) * 48, Math.sin(a) * 48); g.lineTo(Math.cos(a) * (48 - l), Math.sin(a) * (48 - l)); g.stroke(); if (i % 5 === 0) g.fillText(String(Math.round(von + ((bis - von) * i) / 20)), Math.cos(a) * 28, Math.sin(a) * 28); }
  g.strokeStyle = '#c2381f'; g.lineWidth = 4; g.beginPath(); g.arc(0, 0, 50, w(0.85), w(1)); g.stroke(); g.font = `700 15px ${FONT}`; g.fillText(einheit, 0, 34); const a = w(zeig); g.strokeStyle = '#c2381f'; g.lineWidth = 3; g.beginPath(); g.moveTo(-Math.cos(a) * 9, -Math.sin(a) * 9); g.lineTo(Math.cos(a) * 41, Math.sin(a) * 41); g.stroke(); g.beginPath(); g.arc(0, 0, 6, 0, 7); g.fill();
}));
add('kranaus', 150, 80, (g, w, h) => { plate(g, w, h, '#ece8dc', '#26292b'); text(g, 'HAUPTSCHALTER', w / 2, 24, 16, '#26292b', w - 16); text(g, 'AUS · EIN', w / 2, 53, 25, '#b23a26', w - 16); });
add('strom', 110, 110, (g) => { g.fillStyle = '#1b1b1b'; g.beginPath(); g.moveTo(55, 6); g.lineTo(108, 100); g.lineTo(2, 100); g.fill(); g.fillStyle = '#f2c31c'; g.beginPath(); g.moveTo(55, 20); g.lineTo(96, 93); g.lineTo(14, 93); g.fill(); g.fillStyle = '#1b1b1b'; g.beginPath(); g.moveTo(60, 36); g.lineTo(42, 67); g.lineTo(54, 66); g.lineTo(48, 88); g.lineTo(69, 58); g.lineTo(57, 59); g.fill(); });
add('kranplan', 240, 160, (g, w, h) => {
  g.fillStyle = '#e9e2cc'; g.fillRect(0, 0, w, h); g.strokeStyle = '#33383b'; g.lineWidth = 2; g.strokeRect(6, 6, w - 12, h - 12); text(g, 'SCHALTPLAN KRAN 3', w / 2, 20, 14, '#33383b', w - 30); const b = (x, y, t) => { g.strokeRect(x, y, 46, 24); text(g, t, x + 23, y + 13, 11, '#33383b', 42); };
  g.lineWidth = 1.6; b(18, 44, 'NETZ'); b(18, 100, 'GEN.'); b(96, 72, 'SCHALT.'); b(174, 44, 'HUB'); b(174, 100, 'DREH'); g.beginPath(); for (const y of [56, 112]) { g.moveTo(64, y); g.lineTo(80, y); g.lineTo(80, 84); g.lineTo(96, 84); g.moveTo(142, 84); g.lineTo(158, 84); g.lineTo(158, y); g.lineTo(174, y); } g.stroke(); g.strokeStyle = '#b23a26'; g.beginPath(); g.arc(80, 84, 5, 0, 7); g.moveTo(163, 84); g.arc(158, 84, 5, 0, 7); g.stroke(); text(g, 'Erst Generator, dann Hauptschalter!', w / 2, 143, 11, '#b23a26', w - 30, 700);
});
add('lasttafel', 240, 160, (g, w, h) => {
  plate(g, w, h, '#ece8dc', '#26292b'); text(g, 'LASTTABELLE', w / 2, 24, 19, '#26292b', w - 24); g.strokeStyle = '#8d8a80'; g.lineWidth = 1.2; [['Ausladung', 'Last'], ['10 m', '12,0 t'], ['16 m', '8,5 t'], ['22 m', '5,5 t'], ['28 m', '3,5 t']].forEach(([a, b], i) => { const y = 47 + i * 23; const c = i ? '#26292b' : '#b23a26'; text(g, a, w * 0.3, y, 15, c, 100, 700); text(g, b, w * 0.72, y, 15, c, 90, 700); g.beginPath(); g.moveTo(18, y + 11); g.lineTo(w - 18, y + 11); g.stroke(); });
});
add('kiste', 116, 86, (g, w, h, R) => { g.strokeStyle = '#29231d'; g.lineWidth = 5; g.lineCap = 'round'; for (const x of [22, 46]) { g.beginPath(); g.moveTo(x, 60); g.lineTo(x, 16); g.moveTo(x - 9, 27); g.lineTo(x, 15); g.lineTo(x + 9, 27); g.stroke(); } g.beginPath(); g.moveTo(8, 72); g.lineTo(60, 72); g.stroke(); g.beginPath(); g.moveTo(74, 16); g.lineTo(104, 16); g.quadraticCurveTo(104, 40, 89, 44); g.quadraticCurveTo(74, 40, 74, 16); g.moveTo(89, 44); g.lineTo(89, 68); g.moveTo(76, 70); g.lineTo(102, 70); g.stroke(); worn(g, w, h, R, 0.9); });
add('lager2', 420, 78, (g, w, h, R) => { text(g, 'LAGERHALLE 2', w / 2, h / 2 + 4, 76, '#fff', w - 8); worn(g, w, h, R, 0.5); });
add('tanklager', 330, 100, (g, w, h) => { plate(g, w, h, '#1f4a78', '#f3f0e4'); text(g, 'TANKLAGER', w / 2, 38, 44, '#f3f0e4', w - 36); text(g, 'Zutritt nur mit Helm', w / 2, 74, 22, '#f2c31c', w - 40); });
add('feuer', 170, 170, (g, w, h) => { plate(g, w, h, '#f2efe6', '#b3261c'); g.strokeStyle = '#1b1b1b'; g.lineWidth = 9; g.beginPath(); g.moveTo(58, 92); g.lineTo(112, 44); g.stroke(); g.fillStyle = '#e0701c'; g.beginPath(); g.ellipse(117, 36, 8, 13, 0.5, 0, 7); g.fill(); g.strokeStyle = '#c0281e'; g.lineWidth = 10; g.beginPath(); g.arc(85, 66, 44, 0, 7); g.moveTo(54, 35); g.lineTo(116, 97); g.stroke(); text(g, 'FEUERGEFAHR', w / 2, 138, 25, '#b3261c', w - 22); });
add('zaun', 250, 210, (g, w, h) => { g.strokeStyle = 'rgba(176,184,186,0.95)'; g.lineWidth = 1.5; g.beginPath(); for (let i = -h; i < w; i += 10) { g.moveTo(i, 0); g.lineTo(i + h, h); g.moveTo(i + h, 0); g.lineTo(i, h); } g.stroke(); });
add('halt', 170, 170, (g, w, h) => { plate(g, w, h, '#f2efe6', '#b3261c'); text(g, 'HALT', w / 2, 52, 54, '#b3261c', w - 24); text(g, 'Anmeldung', w / 2, 100, 28, '#2a2a2a', w - 24, 700); text(g, 'beim Pförtner', w / 2, 132, 22, '#2a2a2a', w - 24, 600); });
add('tempo', 120, 120, (g, w, h) => { g.fillStyle = '#c0281e'; g.beginPath(); g.arc(60, 60, 58, 0, 7); g.fill(); g.fillStyle = '#f5f3ec'; g.beginPath(); g.arc(60, 60, 44, 0, 7); g.fill(); text(g, '20', 60, 64, 58, '#1b1b1b', 80); });
add('pfoertner', 260, 56, (g, w, h) => { plate(g, w, h, '#1f4a78', '#f3f0e4'); text(g, 'PFÖRTNER', w / 2, h / 2 + 2, 36, '#f3f0e4', w - 30); });
add('tankzug', 560, 66, (g, w, h) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(34, 5); g.bezierCurveTo(48, 26, 58, 36, 58, 46); g.arc(34, 44, 19, 0.1, Math.PI - 0.1); g.bezierCurveTo(10, 36, 20, 26, 34, 5); g.fill(); text(g, 'HALVIK TANKLOGISTIK', w / 2 + 34, h / 2 + 4, 62, '#fff', w - 84); });
add('schiff', 420, 88, (g, w, h) => text(g, 'SOLVANTA', w / 2, h / 2 + 4, 88, '#fff', w - 8));
add('heimat', 260, 48, (g, w, h) => text(g, 'ASTERHAVN', w / 2, h / 2 + 2, 42, '#fff', w - 8, 700));
add('wal', 120, 76, (g) => { g.fillStyle = '#fff'; ZEICHEN[2](g); });
add('karte', 300, 160, (g, w, h, R) => { g.fillStyle = '#dfe8e6'; g.fillRect(0, 0, w, h); g.fillStyle = '#e8d9a8'; g.beginPath(); g.moveTo(0, 0); let y = 60; for (let x = 0; x <= 170; x += 12) { y += (R() - 0.55) * 14; g.lineTo(x, y); } g.lineTo(190, 0); g.fill(); g.beginPath(); g.ellipse(232, 118, 34, 15, 0.4, 0, 7); g.fill(); g.strokeStyle = 'rgba(40,80,110,0.35)'; g.lineWidth = 1; for (let i = 1; i < 10; i++) { g.beginPath(); g.moveTo(i * 30, 0); g.lineTo(i * 30, h); g.moveTo(0, i * 24); g.lineTo(w, i * 24); g.stroke(); } g.strokeStyle = '#a8326c'; g.lineWidth = 2; g.setLineDash([7, 5]); g.beginPath(); g.moveTo(60, 88); g.lineTo(150, 122); g.lineTo(270, 60); g.stroke(); g.setLineDash([]); g.strokeStyle = 'rgba(40,40,40,0.6)'; g.strokeRect(3, 3, w - 6, h - 6); });
// Fischereihafen
const kreide = (g, w, h, R) => { g.fillStyle = '#7a5a3a'; g.fillRect(0, 0, w, h); g.fillStyle = '#23302b'; g.fillRect(5, 5, w - 10, h - 10); for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(230,235,230,${R() * 0.05})`; g.fillRect(6 + R() * (w - 60), 6 + R() * (h - 20), 20 + R() * 40, 3 + R() * 9); } };
add('turm', 240, 134, (g, w, h) => { plate(g, w, h, '#1d4f6e', '#f3f0e4'); text(g, 'LEUCHTTURM', w / 2, 40, 34, '#f3f0e4', w - 30); text(g, 'Aufgang · 84 Stufen', w / 2, 76, 20, '#cfe0ea', w - 30, 600); text(g, 'Aussicht frei', w / 2, 104, 20, '#cfe0ea', w - 30, 600); });
add('halle', 420, 78, (g, w, h, R) => { text(g, 'FISCHHALLE', w / 2, h / 2 + 4, 78, '#fff', w - 8); worn(g, w, h, R, 0.4); });
add('markt', 420, 96, (g, w, h) => { plate(g, w, h, '#a8372a', '#f6ecd2'); text(g, 'FISCHMARKT', w / 2, 40, 48, '#f6ecd2', w - 40); text(g, 'täglich frisch vom Kutter', w / 2, 74, 21, '#f6ecd2', w - 40, 600); });
add('kajuete', 420, 84, (g, w, h) => { plate(g, w, h, '#f4efe0', '#23566f'); text(g, 'KRABBEN-KAJÜTE', w / 2, h / 2 + 3, 48, '#23566f', w - 40); });
add('tafel', 190, 230, (g, w, h, R) => { kreide(g, w, h, R); text(g, 'HEUTE', w / 2, 30, 28, '#f3e6b0', w - 24); [['Fischbrötchen', '4,50'], ['Krabbenbrot', '6,90'], ['Backfisch', '5,80'], ['Fischsuppe', '5,20'], ['Pommes', '3,00'], ['Limo', '2,50']].forEach(([a, b], i) => { g.font = `600 19px ${FONT}`; g.fillStyle = '#eef2ee'; g.textAlign = 'left'; g.fillText(a, 16, 64 + i * 27, 112); g.textAlign = 'right'; g.fillText(b, w - 16, 64 + i * 27); }); });
[['SCHOLLE', '4,90'], ['HERING', '2,20'], ['KRABBEN', '6,50'], ['MUSCHELN', '3,80'], ['MAKRELE', '3,40'], ['DORSCH', '5,60']].forEach(([a, b], i) => add(`preis${i}`, 96, 64, (g, w, h, R) => { kreide(g, w, h, R); text(g, a, w / 2, 22, 18, '#eef2ee', w - 16, 700); text(g, b, w / 2, 46, 26, '#f3e6b0', w - 16); }));
add('auktion', 300, 170, (g, w, h) => { g.fillStyle = '#15191b'; g.beginPath(); g.roundRect(0, 0, w, h, 8); g.fill(); text(g, 'LOS 14 · HERING', w / 2, 32, 27, '#ffb84a', w - 24); text(g, '42 KG', 76, 82, 40, '#7dff9a', 130); text(g, '1,85', 214, 82, 54, '#ff5b46', 130); g.fillStyle = '#ffb84a'; for (let i = 0; i < 24; i++) g.fillRect(14 + i * 11.5, 122, 8, i < 15 ? 26 : 5); });
add('kuehl', 200, 56, (g, w, h) => { plate(g, w, h, '#f2efe6', '#1f5c9c'); text(g, 'KÜHLRAUM', w / 2, h / 2 + 2, 34, '#1f5c9c', w - 26); });
add('steg', 260, 64, (g, w, h) => { plate(g, w, h, '#1d4f6e', '#f3f0e4'); text(g, 'BOOTSSTEG', w / 2, h / 2 + 2, 38, '#f3f0e4', w - 30); });
// Seebrücke: Tafeln am Eingangsbogen
const bogenschild = (g, w, h, oben, unten) => {
  g.fillStyle = '#a83a30'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0d488'; g.lineWidth = 5; g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 16); g.stroke();
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.font = '700 92px Georgia, "Times New Roman", serif'; g.lineWidth = 9; g.strokeStyle = '#4a1512'; g.strokeText(oben, w / 2 + 3, h * 0.42 + 4, w - 70); g.fillStyle = '#fbf0d4'; g.fillText(oben, w / 2, h * 0.42, w - 70);
  g.font = 'italic 600 30px Georgia, "Times New Roman", serif'; g.fillStyle = '#f0cf86'; g.fillText(unten, w / 2, h * 0.79, w - 90);
  for (const s of [-1, 1]) { g.fillStyle = '#e8c878'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 9 : 22; g.lineTo(w / 2 + s * (w / 2 - 44) + Math.cos(a) * r, h * 0.79 + Math.sin(a) * r); } g.fill(); }
};
// Strand: Namen der beiden Bars, Turmschilder
for (const [n, t, u, c] of [['bar0', 'SALZWIND', 'Beachclub', '#2f6f68'], ['bar1', 'KOKOLORES', 'Strandbar', '#b5472f']]) add(n, 420, 112, (g, w, h) => { g.fillStyle = '#e8dcc0'; g.beginPath(); g.roundRect(2, 2, w - 4, h - 4, 14); g.fill(); g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.roundRect(9, 9, w - 18, h - 18, 9); g.stroke(); text(g, t, w / 2, 48, 54, c, w - 50); text(g, u, w / 2, 88, 23, '#5a4a36', w - 60, 600); });
add('turm', 240, 74, (g, w, h) => { g.fillStyle = '#f4efe2'; g.fillRect(0, 0, w, h); text(g, 'STRANDWACHE', w / 2, h / 2 + 2, 34, '#b32d22', w - 18); });
add('bogen', 720, 156, (g, w, h) => bogenschild(g, w, h, 'SEEBRÜCKE', 'Riesenrad  ·  Buden  ·  Café am Meer'));
add('bogen2', 720, 156, (g, w, h) => bogenschild(g, w, h, 'AUF WIEDERSEHEN', 'Bis bald an der Strandpromenade'));
// Riesenrad: Schild am Eingang, Kasse, Preistafel, Warnung
add('radtafel', 560, 130, (g, w, h) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.fillStyle = '#a83a30'; g.fillRect(0, 0, w, h); g.font = '700 84px Georgia, "Times New Roman", serif'; g.lineWidth = 8; g.strokeStyle = '#4a1512'; g.strokeText('RIESENRAD', w / 2 + 2, 52, w - 30); g.fillStyle = '#f7e3ae'; g.fillText('RIESENRAD', w / 2, 50, w - 30); g.font = 'italic 600 25px Georgia, "Times New Roman", serif'; g.fillStyle = '#f0cf86'; g.fillText('60 Meter über dem Meer', w / 2, 111, w - 60); });
add('kasse', 190, 48, (g, w, h) => { g.fillStyle = '#a83a30'; g.fillRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 38px Georgia, "Times New Roman", serif'; g.fillStyle = '#f7e3ae'; g.fillText('KASSE', w / 2, h / 2 + 2, w - 16); });
add('radinfo', 216, 256, (g, w, h) => { g.fillStyle = '#f3ead2'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2f6f68'; g.lineWidth = 4; g.strokeRect(8, 8, w - 16, h - 16); g.textAlign = 'center'; g.textBaseline = 'middle'; const z = (t, y, s, c = '#3a2a20', f = '600') => { g.font = `${f} ${s}px Georgia, "Times New Roman", serif`; g.fillStyle = c; g.fillText(t, w / 2, y, w - 30); }; z('Riesenrad', 36, 34, '#a83a30', '700'); z('24 Gondeln · 60 m hoch', 68, 17); z('Eine Runde: 3 Minuten', 92, 17); g.fillStyle = '#c9a24a'; g.fillRect(34, 110, w - 68, 2); z('Heute: Fahrt frei', 136, 24, '#2f6f68', '700'); z('Bitte sitzen bleiben,', 178, 17); z('bis die Gondel steht.', 200, 17); z('Nicht schaukeln!', 230, 18, '#a83a30', 'italic 700'); });
add('radwarn', 172, 120, (g, w, h) => { plate(g, w, h, '#f2efe6', '#b3261c'); text(g, 'VORSICHT', w / 2, 34, 30, '#b3261c', w - 24); text(g, 'Gondeln in', w / 2, 66, 20, '#2a2a2a', w - 24, 600); text(g, 'Bewegung', w / 2, 90, 20, '#2a2a2a', w - 24, 600); });
// Buden und Café auf der Seebrücke
const SERIF = 'Georgia, "Times New Roman", serif';
const serif = (g, t, x, y, size, col, maxW, font = '700') => { g.font = `${font} ${size}px ${SERIF}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(t, x, y, maxW); };
/** Budenschild: Farbe mit Zierrahmen und kleinen Sternen */
const budenschild = (g, w, h, t, bg, unter) => {
  g.fillStyle = bg; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0d488'; g.lineWidth = 3; g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 10); g.stroke();
  g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; const y = unter ? h * 0.42 : h / 2 + 2; g.font = `700 ${unter ? 46 : 54}px ${SERIF}`; g.lineWidth = 6; g.strokeStyle = 'rgba(30,14,10,0.75)'; g.strokeText(t, w / 2 + 1, y + 2, w - 84); g.fillStyle = '#fbf0d4'; g.fillText(t, w / 2, y, w - 84);
  if (unter) serif(g, unter, w / 2, h * 0.8, 17, '#f0cf86', w - 90, 'italic 600');
  for (const s of [-1, 1]) { g.fillStyle = '#e8c878'; g.beginPath(); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 - Math.PI / 2; const r = i % 2 ? 5 : 12; g.lineTo(w / 2 + s * (w / 2 - 26) + Math.cos(a) * r, h / 2 + Math.sin(a) * r); } g.fill(); }
};
[['ZUCKERWOLKE', '#b8527a', 'frisch gedreht'], ['EIS POLARIA', '#2f7f9a', '24 Sorten'], ['KNUSPERKISTE', '#a83a30', 'Popcorn & gebrannte Mandeln'], ['LIMO-LOTTE', '#4c8a4a', 'frisch gepresst'], ['DOSENWERFEN', '#3d4f8f', 'Drei Würfe – ein Preis'], ['TREIBGUT', '#a8702a', 'Andenken & Strandsachen']].forEach(([t, c, u], i) => add(`bude${i}`, 400, 84, (g, w, h) => budenschild(g, w, h, t, c, u)));
[[['Wolke klein', '2,50'], ['Wolke groß', '4,00'], ['im Beutel', '3,50']], [['1 Kugel', '1,80'], ['2 Kugeln', '3,40'], ['Becher', '6,50']], [['Popcorn', '3,00'], ['Mandeln', '4,50'], ['Tüte groß', '5,50']], [['Zitrone', '3,20'], ['Himbeere', '3,50'], ['Minze', '3,50']], [['3 Würfe', '2,00'], ['8 Würfe', '5,00'], ['alle um =', 'BÄR']], [['Postkarte', '1,00'], ['Eimerset', '7,90'], ['Windrad', '3,50']]].forEach((L, i) => add(`liste${i}`, 128, 96, (g, w, h, R) => { kreide(g, w, h, R); L.forEach(([a, b], k) => { g.font = `600 15px ${FONT}`; g.fillStyle = '#eef2ee'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(a, 11, 24 + k * 25, 70); g.fillStyle = '#f3e6b0'; g.textAlign = 'right'; g.fillText(b, w - 11, 24 + k * 25); }); }));
add('cafe', 640, 116, (g, w, h) => { g.fillStyle = '#255a54'; g.fillRect(0, 0, w, h); g.strokeStyle = '#f0d488'; g.lineWidth = 4; g.beginPath(); g.roundRect(8, 8, w - 16, h - 16, 14); g.stroke(); g.lineJoin = 'round'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `700 62px ${SERIF}`; g.lineWidth = 7; g.strokeStyle = '#0f2b28'; g.strokeText('CAFÉ MÖWENBLICK', w / 2 + 2, 49, w - 60); g.fillStyle = '#fbf0d4'; g.fillText('CAFÉ MÖWENBLICK', w / 2, 47, w - 60); serif(g, 'Kaffee  ·  Kuchen  ·  Terrasse am Meer', w / 2, 92, 22, '#f0cf86', w - 80, 'italic 600'); });
add('cafekarte', 400, 170, (g, w, h, R) => { kreide(g, w, h, R); serif(g, 'Unsere Karte', w / 2, 27, 29, '#f3e6b0', w - 40, 'italic 700'); [['Kaffee', '2,60'], ['Milchkaffee', '3,40'], ['Kakao mit Sahne', '3,80'], ['Tee vom Deich', '2,90'], ['Apfelkuchen', '3,60'], ['Möwentorte', '4,40'], ['Waffel mit Kirschen', '4,90'], ['Käsekuchen', '3,90']].forEach(([a, b], i) => { const x = i < 4 ? 18 : w / 2 + 8; const y = 63 + (i % 4) * 27; g.font = `600 17px ${FONT}`; g.textBaseline = 'middle'; g.fillStyle = '#eef2ee'; g.textAlign = 'left'; g.fillText(a, x, y, 128); g.fillStyle = '#f3e6b0'; g.textAlign = 'right'; g.fillText(b, x + 172, y); }); });
add('cafetafel', 190, 230, (g, w, h, R) => { kreide(g, w, h, R); serif(g, 'Heute', w / 2, 34, 32, '#f3e6b0', w - 24, 'italic 700'); serif(g, 'Möwentorte', w / 2, 82, 27, '#eef2ee', w - 24); serif(g, 'und eine Tasse', w / 2, 112, 19, '#eef2ee', w - 24, '600'); serif(g, 'Kaffee', w / 2, 140, 27, '#eef2ee', w - 24); g.strokeStyle = '#f3e6b0'; g.lineWidth = 3; g.beginPath(); g.moveTo(56, 172); g.lineTo(62, 204); g.lineTo(112, 204); g.lineTo(118, 172); g.closePath(); g.stroke(); g.beginPath(); g.arc(122, 185, 11, -1.4, 1.6); g.stroke(); for (const x of [74, 88, 102]) { g.beginPath(); g.moveTo(x, 164); g.quadraticCurveTo(x + 6, 159, x, 154); g.stroke(); } });
/** Bilder für die Caféwand: Segler bei Sonnenuntergang, Leuchtturm, Dünen */
[0, 1, 2].forEach((k) => add(`gemaelde${k}`, 140, 104, (g, w, h, R) => {
  g.fillStyle = '#8a6430'; g.fillRect(0, 0, w, h); g.save(); g.beginPath(); g.rect(8, 8, w - 16, h - 16); g.clip(); const q = g.createLinearGradient(0, 8, 0, 66); q.addColorStop(0, ['#5a7fae', '#9cc4d8', '#c9dbe0'][k]); q.addColorStop(1, ['#f0a860', '#eef0e2', '#f3e6c8'][k]); g.fillStyle = q; g.fillRect(0, 0, w, 62); g.fillStyle = ['#3d5f7e', '#3f7f93', '#5b97a5'][k]; g.fillRect(0, 60, w, 44);
  for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(255,240,210,${0.1 + R() * 0.25})`; g.fillRect(8 + R() * 120, 62 + R() * 34, 4 + R() * 14, 1.4); }
  if (k === 0) { g.fillStyle = '#ffe2a0'; g.beginPath(); g.arc(98, 56, 9, 0, 7); g.fill(); g.fillStyle = '#f5ecd8'; g.beginPath(); g.moveTo(54, 24); g.lineTo(54, 66); g.lineTo(28, 66); g.fill(); g.beginPath(); g.moveTo(57, 30); g.lineTo(57, 66); g.lineTo(76, 66); g.fill(); g.fillStyle = '#4a2c1c'; g.beginPath(); g.moveTo(28, 69); g.lineTo(80, 69); g.lineTo(72, 78); g.lineTo(36, 78); g.fill(); }
  if (k === 1) { g.fillStyle = '#5d7a4a'; g.beginPath(); g.ellipse(100, 78, 50, 18, 0, 0, 7); g.fill(); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#f3efe4' : '#b3392c'; g.fillRect(92 + i * 0.6, 24 + i * 9, 18 - i * 0.2, 9); } g.fillStyle = '#3a3a3a'; g.fillRect(93, 14, 16, 10); }
  if (k === 2) { g.fillStyle = '#e0c890'; g.beginPath(); g.moveTo(0, 104); g.quadraticCurveTo(40, 54, 84, 82); g.quadraticCurveTo(110, 66, 140, 84); g.lineTo(140, 104); g.fill(); g.strokeStyle = '#7d8f4a'; g.lineWidth = 1.4; for (let i = 0; i < 26; i++) { const x = 20 + R() * 100; const y = 78 + R() * 12; g.beginPath(); g.moveTo(x, y); g.lineTo(x + R() * 8 - 4, y - 10 - R() * 6); g.stroke(); } }
  g.restore(); g.strokeStyle = '#d8b465'; g.lineWidth = 2; g.strokeRect(3, 3, w - 6, h - 6); g.strokeRect(8, 8, w - 16, h - 16);
}));
add('postkarten', 128, 128, (g, w, h, R) => { for (let i = 0; i < 9; i++) { const x = 3 + (i % 3) * 42; const y = 3 + ((i / 3) | 0) * 42; g.fillStyle = '#f6f2e6'; g.fillRect(x, y, 38, 38); g.fillStyle = ['#7fb8d8', '#f0b070', '#8fc0a8', '#e8d090', '#6f9cc8', '#e89a8a', '#a8d0e0', '#c8a8d0', '#f0d870'][i]; g.fillRect(x + 2, y + 2, 34, 18); g.fillStyle = ['#e8d6a0', '#3f6f93', '#e8d6a0', '#3f8f9a', '#d8c08a', '#3a5f80', '#5b9a6a', '#3f6f93', '#4a8fa8'][i]; g.fillRect(x + 2, y + 20, 34, 16); g.fillStyle = '#fff'; const u = x + 8 + R() * 14; g.beginPath(); g.moveTo(u, y + 24); g.lineTo(u + 7, y + 24); g.lineTo(u, y + 9); g.fill(); } });
add('uhr', 128, 128, (g, w, h) => { g.fillStyle = '#d8b465'; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill(); g.fillStyle = '#fbf6e8'; g.beginPath(); g.arc(64, 64, 55, 0, 7); g.fill(); g.strokeStyle = '#2a2420'; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.lineWidth = i % 3 ? 3 : 6; g.beginPath(); g.moveTo(64 + Math.cos(a) * 43, 64 + Math.sin(a) * 43); g.lineTo(64 + Math.cos(a) * 51, 64 + Math.sin(a) * 51); g.stroke(); } g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.moveTo(64, 64); g.lineTo(44, 42); g.stroke(); g.lineWidth = 4; g.beginPath(); g.moveTo(64, 64); g.lineTo(92, 40); g.stroke(); g.fillStyle = '#a83a30'; g.beginPath(); g.arc(64, 64, 5, 0, 7); g.fill(); });
/** Fotowand: zwei Badegäste von anno dazumal, die Gesichter sind ausgeschnitten (heller Fleck) */
add('fotowand', 300, 230, (g, w, h) => {
  const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#8cc3dc'); q.addColorStop(0.55, '#dcebe2'); q.addColorStop(0.56, '#4f96ab'); q.addColorStop(0.72, '#6fb0bd'); q.addColorStop(0.73, '#ecd8a4'); q.addColorStop(1, '#dfc48a'); g.fillStyle = q; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff'; for (const [x, y] of [[40, 34], [58, 28], [76, 36], [232, 44], [250, 38], [266, 46]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
  const figur = (x, haut, anzug, streifen, arm) => { g.lineCap = 'round'; g.strokeStyle = haut; g.lineWidth = 13; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 11, 176); g.lineTo(x + s * 13, 214); g.stroke(); } g.lineWidth = 11; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 23, 108); g.lineTo(x + s * (arm ? 44 : 36), arm ? 88 : 138); if (arm) g.lineTo(x + s * 36, 62); else g.lineTo(x + s * 24, 156); g.stroke(); } g.fillStyle = anzug; g.beginPath(); g.moveTo(x - 25, 100); g.lineTo(x + 25, 100); g.lineTo(x + 20, 150); g.lineTo(x + 24, 184); g.lineTo(x + 3, 184); g.lineTo(x, 172); g.lineTo(x - 3, 184); g.lineTo(x - 24, 184); g.lineTo(x - 20, 150); g.closePath(); g.save(); g.fill(); g.clip(); g.fillStyle = streifen; for (let y = 104; y < 186; y += 14) g.fillRect(x - 30, y, 60, 6); g.restore(); g.strokeStyle = haut; g.lineWidth = 12; g.beginPath(); g.moveTo(x, 98); g.lineTo(x, 88); g.stroke(); g.fillStyle = '#2b2622'; g.beginPath(); g.ellipse(x, 70, 20, 24, 0, 0, 7); g.fill(); };
  figur(96, '#d9a27c', '#b3392c', '#f4eddc', true); figur(204, '#e4b592', '#2f5f8a', '#f4eddc', false); g.fillStyle = '#f0d060'; g.beginPath(); g.ellipse(204, 50, 34, 9, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(204, 42, 18, 12, 0, 0, 7); g.fill();
  serif(g, 'Gruß von der Seebrücke', w / 2, 18, 21, '#a83a30', w - 30, 'italic 700'); g.strokeStyle = '#2f6f68'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
});
// Flecken und Spuren am Boden (weich)
const soft = (g, x, y, rx, ry, a, col = '18,16,14') => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.6, `rgba(${col},${a * 0.7})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
for (let k = 0; k < 3; k++) add(`oel${k}`, 160, 160, (g, w, h, R) => { for (let i = 0; i < 9; i++) { const r = 12 + R() * 30; soft(g, 50 + R() * 60, 50 + R() * 60, r, r * (0.7 + R() * 0.5), 0.25 + R() * 0.3); } for (let i = 0; i < 24; i++) { const r = 1.5 + R() * 4; soft(g, 14 + R() * 132, 14 + R() * 132, r, r, 0.6); } });
add('spur', 100, 420, (g, w, h, R) => { for (const x of [22, 78]) for (let y = 14; y < h - 14; y += 5) { const f = Math.min(1, y / 90, (h - y) / 90); g.fillStyle = `rgba(20,19,18,${f * (0.16 + R() * 0.22)})`; g.fillRect(x - 10, y, 5, 4.4); g.fillRect(x - 3, y + 1, 6, 4.4); g.fillRect(x + 5, y, 5, 4.4); } });
add('rostfahne', 90, 200, (g, w, h, R) => { for (let i = 0; i < 9; i++) { const x = 20 + R() * 50; const l = 60 + R() * 120; const q = g.createLinearGradient(0, 6, 0, 6 + l); q.addColorStop(0, `rgba(112,58,24,${0.3 + R() * 0.35})`); q.addColorStop(1, 'rgba(112,58,24,0)'); g.fillStyle = q; g.fillRect(x, 6, 3 + R() * 10, l); } });

/** Bogen malen und Plätze verteilen: die höchsten zuerst, jedes Schild an die tiefste freie Stelle */
export function signTexture(renderer, canvasTexture) {
  const order = [...LIST].sort((a, b) => b.h - a.h);
  return canvasTexture(renderer, BOGEN[0], BOGEN[1], (g, W, H, R) => {
    const E = 4; const hoch = new Int32Array(W / E).fill(4); // wie weit der Bogen je 4-Pixel-Spalte schon belegt ist
    for (const s of order) {
      const n = Math.ceil((s.w + 8) / E); let x = 0; let y = 1e9;
      for (let i = 1; i + n <= hoch.length; i++) { let m = 0; for (let k = i; k < i + n; k++) m = Math.max(m, hoch[k]); if (m < y) { y = m; x = i * E; } }
      if (y + s.h > H) throw new Error('Schilderbogen voll');
      hoch.fill(y + s.h + 8, x / E, x / E + n);
      const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const q = c.getContext('2d'); s.draw(q, s.w, s.h, R);
      g.drawImage(c, x, y);
      SCHILD[s.name] = [x / W, 1 - (y + s.h) / H, (x + s.w) / W, 1 - y / H];
    }
  }, { seed: 41 });
}

export function signMaterial(renderer, canvasTexture) {
  return new THREE.MeshStandardMaterial({ map: signTexture(renderer, canvasTexture), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -24 });
}
