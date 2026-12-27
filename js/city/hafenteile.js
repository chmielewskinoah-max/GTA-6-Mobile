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

export function hafenKit({ B, V, tone, rnd, pick, colliders }) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const len = (a) => Math.hypot(a[0], a[1], a[2]);
  const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const cross = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
  const use = (name) => { const h = HL[name]; B.layer = h[0]; return h; };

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
      B.smooth(key, [at(a, p, r), at(b, p, r1), at(b, q, r1), at(a, q, r)], [p, p, q, q], color, [u, 0, u, l / mv, w, l / mv, w, 0]);
      if (ends) { B.tri(key, b, at(b, q, r1), at(b, p, r1), color, [0, 0, 0.1, 0, 0.1, 0.1]); B.tri(key, a, at(a, p, r), at(a, q, r), color, [0, 0, 0.1, 0, 0.1, 0.1]); }
    }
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
    const c = color || tone(pick(CC), rnd(0.82, 1.1));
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
  /** Zahl aus einzelnen Ziffern */
  function number(n, c, r, o, h, color, key = 'hS') {
    const s = String(n); const w = h * 0.62;
    for (let i = 0; i < s.length; i++) { const t = (i - (s.length - 1) / 2) * w; decal(`z${s[i]}`, [0, 1, 2].map((k) => c[k] + r[k] * t), r, o, w, h, color, key); }
  }
  return { face, flat, block, pipe, drum, ring, chain, container, decal, number, CC, sub, len, norm };
}

// ---------------------------------------------------------------- Aufschriften, Schilder und Flecken

/** Name → [u0, v0, u1, v1] im gemeinsamen Bogen */
export const SCHILD = {};
const BOGEN = 1024;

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
add('fischer', 330, 100, (g, w, h) => { plate(g, w, h, '#1d4f6e', '#f3f0e4'); text(g, 'FISCHEREIHAFEN', w / 2, h / 2 + 3, 40, '#f3f0e4', w - 36); });
// Flecken und Spuren am Boden (weich)
const soft = (g, x, y, rx, ry, a, col = '18,16,14') => { g.save(); g.translate(x, y); g.scale(rx, ry); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(0.6, `rgba(${col},${a * 0.7})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
for (let k = 0; k < 3; k++) add(`oel${k}`, 160, 160, (g, w, h, R) => { for (let i = 0; i < 9; i++) { const r = 12 + R() * 30; soft(g, 50 + R() * 60, 50 + R() * 60, r, r * (0.7 + R() * 0.5), 0.25 + R() * 0.3); } for (let i = 0; i < 24; i++) { const r = 1.5 + R() * 4; soft(g, 14 + R() * 132, 14 + R() * 132, r, r, 0.6); } });
add('spur', 100, 420, (g, w, h, R) => { for (const x of [22, 78]) for (let y = 14; y < h - 14; y += 5) { const f = Math.min(1, y / 90, (h - y) / 90); g.fillStyle = `rgba(20,19,18,${f * (0.16 + R() * 0.22)})`; g.fillRect(x - 10, y, 5, 4.4); g.fillRect(x - 3, y + 1, 6, 4.4); g.fillRect(x + 5, y, 5, 4.4); } });
add('rostfahne', 90, 200, (g, w, h, R) => { for (let i = 0; i < 9; i++) { const x = 20 + R() * 50; const l = 60 + R() * 120; const q = g.createLinearGradient(0, 6, 0, 6 + l); q.addColorStop(0, `rgba(112,58,24,${0.3 + R() * 0.35})`); q.addColorStop(1, 'rgba(112,58,24,0)'); g.fillStyle = q; g.fillRect(x, 6, 3 + R() * 10, l); } });

/** Bogen malen und Plätze verteilen (Reihen, die höchsten zuerst) */
export function signTexture(renderer, canvasTexture) {
  const order = [...LIST].sort((a, b) => b.h - a.h);
  return canvasTexture(renderer, BOGEN, BOGEN, (g, W, H, R) => {
    let x = 4; let y = 4; let row = 0;
    for (const s of order) {
      if (x + s.w + 4 > W) { x = 4; y += row + 8; row = 0; }
      if (y + s.h > H) throw new Error('Schilderbogen voll');
      row = Math.max(row, s.h);
      const c = document.createElement('canvas'); c.width = s.w; c.height = s.h; const q = c.getContext('2d'); s.draw(q, s.w, s.h, R);
      g.drawImage(c, x, y);
      SCHILD[s.name] = [x / W, 1 - (y + s.h) / H, (x + s.w) / W, 1 - y / H];
      x += s.w + 8;
    }
  }, { seed: 41 });
}

export function signMaterial(renderer, canvasTexture) {
  return new THREE.MeshStandardMaterial({ map: signTexture(renderer, canvasTexture), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -24 });
}
