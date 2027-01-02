import * as THREE from 'three';
import { smooth } from '../carkit.js';
import { Bau, F, rund, schale } from './maschinen.js';

// Bausteine für Boote: Rumpf aus Linien (bootsform.js), Planken, Leisten, Wände mit Fenstern, Reling, Klampen …
// Farbige Flächen tragen eine Maske: Rumpf- und Zierfarbe kommen je Boot aus js/boote.js, Fenster leuchten nachts.

export const MASKE = { keine: 0, rumpf: 255, zier: 170, fenster: 85 };

export class BootBau extends Bau {
  constructor(fein) { super(fein); this.maske = 0; }

  add(g, ...r) {
    super.add(g, ...r);
    const t = this.teile[this.teile.length - 1];
    const n = t.attributes.position.count;
    if (this.maske) { const s = t.attributes.aStoff.array; for (let i = 0; i < n; i++) s[i * 4 + 3] = this.maske; }
    t.setAttribute('aName', new THREE.BufferAttribute(new Uint16Array(n * 2), 2, true));
    return this;
  }

  /** Teile in Rumpf- oder Zierfarbe: b.farbig('zier', () => …) */
  farbig(m, fn) { const o = this.maske; this.maske = MASKE[m]; fn(); this.maske = o; return this; }
}

/** Stellen längs, zum Bug hin dichter, dazu die Ränder der Pforten */
export function stellen(f, N, pforten = []) {
  const S = Array.from({ length: N + 1 }, (_, i) => 1 - (1 - i / N) ** 1.3);
  const P = pforten.flat().map((z) => f.bei(z, 9));
  return [...S.filter((s) => P.every((q) => Math.abs(q - s) > 0.012)), ...P].sort((a, b) => a - b);
}
const inPforte = (z, pforten) => pforten.some(([a, b]) => z > a && z < b);

/** Außenhaut: Reihen [y(s), …] von unten nach oben, dazwischen Bänder { farbe, stoff, maske, bord } (bord = über Deck, an Pforten offen) */
export function haut(b, f, S, reihen, baender, pforten = []) {
  const p = []; const grenzen = [0];
  baender.forEach((B, k) => {
    for (const side of [1, -1]) for (let i = 0; i + 1 < S.length; i++) {
      if (B.bord && inPforte(f.laengs((S[i] + S[i + 1]) / 2, 9), pforten)) continue;
      const a = f.punkt(S[i], reihen[k](S[i]), side); const c = f.punkt(S[i + 1], reihen[k](S[i + 1]), side);
      const d = f.punkt(S[i + 1], reihen[k + 1](S[i + 1]), side); const e = f.punkt(S[i], reihen[k + 1](S[i]), side);
      if (side > 0) p.push(...a, ...e, ...d, ...a, ...d, ...c); else p.push(...a, ...d, ...e, ...a, ...c, ...d);
    }
    const a = f.punkt(0, reihen[k](0), -1); const c = f.punkt(0, reihen[k](0), 1); const d = f.punkt(0, reihen[k + 1](0), 1); const e = f.punkt(0, reihen[k + 1](0), -1);
    p.push(...a, ...d, ...c, ...a, ...e, ...d);
    grenzen.push(p.length);
  });
  const g = smooth(p, 0.55); const N = g.attributes.normal.array; const A = g.attributes.position.array;
  baender.forEach((B, k) => {
    const h = new THREE.BufferGeometry(); const [u, v] = [grenzen[k], grenzen[k + 1]];
    h.setAttribute('position', new THREE.BufferAttribute(A.slice(u, v), 3)); h.setAttribute('normal', new THREE.BufferAttribute(N.slice(u, v), 3));
    b.farbig(B.maske || 'keine', () => b.add(h, B.farbe, B.stoff || 'lack'));
  });
}

/** Profil [[quer, hoch], …] entlang der Punkte [x, y, z] ziehen; quer zeigt nach außen (seite) */
export function leiste(b, P, seite, prof, farbe, stoff = 'matt', enden = true) {
  const S = P.map((q, i) => {
    const a = P[Math.max(0, i - 1)]; const c = P[Math.min(P.length - 1, i + 1)]; const l = Math.hypot(c[0] - a[0], c[2] - a[2]) || 1;
    const nx = (seite * (c[2] - a[2])) / l; const nz = (-seite * (c[0] - a[0])) / l;
    return { z: 0, P: prof.map(([u, v]) => [q[0] + nx * u, q[1] + v, q[2] + nz * u]) };
  });
  return b.add(schale(S, { knick: 0.7, vorn: enden, hinten: enden }), farbe, stoff);
}
/** Profile */
export const FLACH = (w, h) => [[-w / 2, 0], [w / 2, 0], [w / 2, h * 0.7], [w / 2 - h * 0.35, h], [-w / 2 + h * 0.35, h], [-w / 2, h * 0.7]];
export const HALBRUND = (r) => [[-0.02, -r], [r * 0.55, -r * 0.8], [r, 0], [r * 0.55, r * 0.8], [-0.02, r]];

/** Kante der Bordwand als Punktliste, an Pforten unterbrochen: fn(Punkte, Seite) */
export function amBord(f, S, pforten, y, d, fn, bis = 1, von = 0, dazu = null) {
  for (const side of [1, -1]) {
    let P = [];
    const los = () => { if (P.length > 1) fn(P, side); P = []; };
    for (let i = 0; i < S.length; i++) {
      if (S[i] > bis || S[i] < von) continue;
      const q = f.punkt(S[i], y(S[i]), side, d); if (dazu) q.unten = f.punkt(S[i], dazu, side, d); P.push(q);
      if (i + 1 < S.length && inPforte(f.laengs((S[i] + S[i + 1]) / 2, 9), pforten)) los();
    }
    los();
  }
}

/** Bordwand innen, Handlauf, Spanten und Pfosten der Pforten */
export function schanzkleid(b, f, S, D, { pforten = [], innen = '#e3ddcc', rand = '#8a5f3c', stoffRand = 'lack', dick = 0.09, breit = 0.17, spant = 0.85, bis = 1 } = {}) {
  const p = []; const oben = (s) => f.oben(s);
  amBord(f, S, pforten, oben, dick, (P, side) => {
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i]; const c = P[i + 1]; const u = a.unten; const v = c.unten; if (side > 0) p.push(...u, ...c, ...a, ...u, ...v, ...c); else p.push(...u, ...a, ...c, ...u, ...c, ...v); }
  }, bis, 0, D);
  { const a = f.punkt(0, f.oben(0), 1, dick); const z = f.laengs(0, D) + dick; p.push(a[0], D, z, a[0], a[1], z, -a[0], a[1], z, a[0], D, z, -a[0], a[1], z, -a[0], D, z); }
  b.add(smooth(p, 0.5), innen, 'matt');
  const prof = FLACH(breit, 0.055);
  b.farbig(rand === 'zier' ? 'zier' : 'keine', () => {
    amBord(f, S, pforten, (s) => f.oben(s) - 0.012, breit / 2 - 0.035, (P, side) => leiste(b, P, side, prof, rand === 'zier' ? F.weiss : rand, stoffRand), bis);
    const a = f.punkt(0, f.oben(0), 1); b.weich(a[0] * 2 + 0.02, 0.055, breit, 0.02, 0, a[1] + 0.012, a[2] + breit / 2 - 0.035, rand === 'zier' ? F.weiss : rand, stoffRand);
  });
  for (const [z0, z1] of pforten) for (const z of [z0 - 0.02, z1 + 0.02]) { const s = f.bei(z, 9); const y = f.oben(s); b.beide((q) => b.weich(0.13, y - D + 0.05, 0.1, 0.02, q * (f.halb(s, 9) - 0.055), (y + D) / 2 + 0.02, z, innen, 'matt')); }
  if (!b.fein || !spant) return;
  for (let z = f.laengs(0, 9) + spant; z < f.laengs(bis, 9) - 0.5; z += spant) {
    if (pforten.some(([a, c]) => z > a - 0.15 && z < c + 0.15)) continue;
    const s = f.bei(z, 9); const o = f.punkt(s, f.oben(s) - 0.05, 1, dick - 0.01); const u = f.punkt(s, D, 1, dick + 0.09);
    b.beide((q) => b.stab([q * o[0], o[1], o[2]], [q * u[0], D, u[2]], 0.026, innen, 'matt'));
    // Speigatten: schmale Schlitze, durch die Wasser vom Deck abläuft
    const za = f.laengs(f.bei(z + spant / 2, 9), D) - 0.15; const y = D + 0.07; if (za + 0.3 > f.laengs(bis, D) - 1.4 || pforten.some(([a, c]) => za + 0.3 > a - 0.1 && za < c + 0.1)) continue;
    for (const [d, um] of [[-0.006, 1], [dick + 0.006, -1]]) for (const q of [1, -1]) { const a = f.punkt(f.bei(za, y), y - 0.04, q, d); const c = f.punkt(f.bei(za + 0.3, y), y - 0.04, q, d); const p2 = [a, c, [c[0], y + 0.04, c[2]], a, [c[0], y + 0.04, c[2]], [a[0], y + 0.04, a[2]]]; if (q * um > 0) p2.reverse(); b.add(smooth(p2.flat(), 0.5), F.schwarz, 'matt'); }
  }
}

/** Deck aus Planken (dunkle Fugen dazwischen) oder als glatte Fläche */
export function planken(b, f, y, { von = 0, bis = 1, breite = 0.15, farben = ['#b0906a', '#a58561', '#b89870', '#aa8a62'], fuge = '#4b3b2b', rand = 0.08, stoff = 'matt' } = {}) {
  const halb = (s) => Math.max(0, f.halb(s, y) - rand);
  const M = 60; const st = Array.from({ length: M + 1 }, (_, i) => von + ((bis - von) * i) / M);
  const W = st.map(halb); const Z = st.map((s) => f.laengs(s, y) + (s === 0 ? rand : 0) - (s === 1 ? rand : 0)); const wmax = Math.max(...W);
  const mitte = W.indexOf(wmax);
  const ende = (x) => { for (let i = mitte; i < M; i++) if (W[i + 1] < x) { const t = (W[i] - x) / (W[i] - W[i + 1]); return Z[i] + (Z[i + 1] - Z[i]) * t; } return Z[M]; };
  const anf = (x) => { for (let i = mitte; i > 0; i--) if (W[i - 1] < x) { const t = (W[i] - x) / (W[i] - W[i - 1]); return Z[i] + (Z[i - 1] - Z[i]) * t; } return Z[0]; };
  const flaeche = (x0, x1, p) => { // Streifen zwischen x0 und x1
    const a = Math.min(Math.abs(x0), wmax - 1e-4); const c = Math.min(Math.abs(x1), wmax - 1e-4);
    p.push(x0, y, anf(a), x0, y, ende(a), x1, y, ende(c), x0, y, anf(a), x1, y, ende(c), x1, y, anf(c));
  };
  const add = (p, farbe) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); b.add(g, farbe, stoff); };
  if (!b.fein || !fuge) { // grob: breite Streifen in einer Farbe
    const p = []; const n = b.fein ? 24 : 10; for (let i = 0; i < n; i++) flaeche(-wmax + (2 * wmax * i) / n, -wmax + (2 * wmax * (i + 1)) / n, p); add(p, farben[0]); return;
  }
  const T = farben.map(() => []); const G = []; const n = Math.ceil(wmax / breite); const q = 0.008;
  for (let i = -n; i < n; i++) { const x0 = Math.max(-wmax, i * breite); const x1 = Math.min(wmax, (i + 1) * breite); if (x1 - x0 < 0.02) continue; flaeche(x0 + q, x1 - q, T[(i * 7 + 700) % farben.length]); flaeche(x0, x0 + q, G); flaeche(x1 - q, x1, G); }
  T.forEach((p, i) => p.length && add(p, farben[i])); add(G, fuge);
}

const _m = new THREE.Matrix4();
/** Rechteck mit runden Ecken als Umriss */
function eckig(o, u0, u1, v0, v1, r) {
  r = Math.min(r, (u1 - u0) / 2 - 0.001, (v1 - v0) / 2 - 0.001);
  o.moveTo(u0 + r, v0); o.lineTo(u1 - r, v0); o.absarc(u1 - r, v0 + r, r, -Math.PI / 2, 0); o.lineTo(u1, v1 - r); o.absarc(u1 - r, v1 - r, r, 0, Math.PI / 2);
  o.lineTo(u0 + r, v1); o.absarc(u0 + r, v1 - r, r, Math.PI / 2, Math.PI); o.lineTo(u0, v0 + r); o.absarc(u0 + r, v0 + r, r, Math.PI, Math.PI * 1.5);
  return o;
}
/**
 * Wand von A nach B ([x, z], von außen gesehen links nach rechts), y0 bis y1, oben um neig nach außen geneigt.
 * loch: [[u0, u1, v0, v1, art], …] (art 'tuer' = ohne Rahmen und Glas), zieh = [links, rechts] oben eingerückt.
 */
export function wand(b, A, B, y0, y1, { loch = [], d = 0.06, farbe = F.weiss, stoff = 'lack', neig = 0, zieh = [0, 0], rahmen = F.schwarz, r = 0.05, glas = true } = {}) {
  const l = Math.hypot(B[0] - A[0], B[1] - A[1]); const U = [(B[0] - A[0]) / l, 0, (B[1] - A[1]) / l]; const h = y1 - y0;
  const N = [-U[2], 0, U[0]]; // nach außen (U × oben)
  const V = [(N[0] * neig) / h, 1, (N[2] * neig) / h];
  const matrix = () => _m.set(U[0], V[0], N[0], A[0], 0, V[1], 0, y0, U[2], V[2], N[2], A[1], 0, 0, 0, 1);
  const pkt = (u, v, n = 0) => [A[0] + U[0] * u + V[0] * v + N[0] * n, y0 + v, A[1] + U[2] * u + V[2] * v + N[2] * n];
  const koerper = (shape, tiefe, vor, f, s) => { const g = new THREE.ExtrudeGeometry(shape, { depth: tiefe, bevelEnabled: false, curveSegments: 3 }); g.translate(0, 0, vor - tiefe); g.applyMatrix4(matrix()); g.computeVertexNormals(); b.add(g, f, s); };
  if (!b.fein) {
    const o = new THREE.Shape([[0, 0], [l, 0], [l - zieh[1], h], [zieh[0], h]].map((q) => new THREE.Vector2(...q)));
    for (const q of loch) if (q[4] === 'tuer') { const w = new THREE.Path(); w.moveTo(q[0], q[2] + 0.01); w.lineTo(q[1], q[2] + 0.01); w.lineTo(q[1], q[3]); w.lineTo(q[0], q[3]); o.holes.push(w); }
    koerper(o, d, 0, farbe, stoff);
    b.farbig('fenster', () => { for (const [u0, u1, v0, v1, art] of loch) if (art !== 'tuer') { const p = [pkt(u0, v0, 0.012), pkt(u1, v0, 0.012), pkt(u1, v1, 0.012), pkt(u0, v1, 0.012)]; b.add(smooth([...p[0], ...p[1], ...p[2], ...p[0], ...p[2], ...p[3]], 0.1), '#25333b', 'plastik'); } });
    return;
  }
  const o = new THREE.Shape([[0, 0], [l, 0], [l - zieh[1], h], [zieh[0], h]].map((q) => new THREE.Vector2(...q)));
  for (const [u0, u1, v0, v1, art] of loch) o.holes.push(eckig(new THREE.Path(), u0, u1, Math.max(0.004, v0), v1, art === 'tuer' ? 0.03 : r));
  koerper(o, d, 0, farbe, stoff);
  for (const [u0, u1, v0, v1, art] of loch) {
    const tuer = art === 'tuer'; const e = tuer ? 0.04 : 0.032; const k = tuer ? 0 : 0.012;
    const ring = eckig(new THREE.Shape(), u0 - e, u1 + e, Math.max(0.002, v0 - e), v1 + e, r + e); ring.holes.push(eckig(new THREE.Path(), u0 + k, u1 - k, Math.max(0.006, v0 + k), v1 - k, r));
    koerper(ring, d + 0.03, 0.015, tuer ? farbe : rahmen, tuer ? stoff : 'gummi');
    if (!tuer && glas) b.scheibe(pkt(u0, v0, -d / 2), pkt(u1, v0, -d / 2), pkt(u1, v1, -d / 2), pkt(u0, v1, -d / 2));
  }
}

/** leicht gewölbtes Dach mit runden Kanten */
export function dach(b, x, z0, z1, y, { h = 0.1, bogen = 0.07, farbe = F.weiss, maske = 'keine', n = 8, stoff = 'lack' } = {}) {
  const ring = (k, u) => [...Array.from({ length: n + 1 }, (_, i) => { const t = 1 - (2 * i) / n; return [t * x * k, y + h * u + bogen * (1 - t * t)]; }), [-x * k, y + h * (1 - u)], [x * k, y + h * (1 - u)]];
  b.farbig(maske, () => b.add(schale([[z0, 0.975, 0.75], [z0 + 0.05, 1, 1], [z1 - 0.05, 1, 1], [z1, 0.975, 0.75]].map(([z, k, u]) => ({ z, P: ring(k, u) }))), farbe, stoff));
}

/** Schriftfeld auf der Bordwand (Text aus dem Namensbild; spalte 0 = Bug, 1 = Heck) */
export function namensfeld(b, f, z0, z1, y0, y1, seite, farbe = F.weiss, maske = 'rumpf') {
  const nx = 7; const ny = 2; const p = []; const w = [];
  const P = (i, k) => { const u = i / nx; const v = k / ny; const z = seite > 0 ? z1 + (z0 - z1) * u : z0 + (z1 - z0) * u; const y = y0 + (y1 - y0) * v; const q = f.punkt(f.bei(z, y), y, seite, -0.007); return [q, [u * 0.5, v]]; };
  for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [q, uv] = P(i + a, k + c); p.push(...q); w.push(...uv); }
  name(b, p, w, farbe, maske);
}
export function heckname(b, f, x, y0, y1, farbe = F.weiss, maske = 'rumpf') {
  const p = []; const w = [];
  const P = (u, v) => { const y = y0 + (y1 - y0) * v; return [[x - 2 * x * u, y, f.laengs(0, y) - 0.007], [0.5 + u * 0.5, v]]; };
  for (const [a, c] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const [q, uv] = P(a, c); p.push(...q); w.push(...uv); }
  name(b, p, w, farbe, maske);
}
function name(b, p, w, farbe, maske) {
  b.farbig(maske, () => b.add(smooth(p, 0.6), farbe, 'lack'));
  const A = b.teile[b.teile.length - 1].attributes.aName; const s = (v) => Math.round((0.1 + 0.8 * v) * 65535);
  for (let i = 0; i < w.length; i++) A.array[i] = s(w[i]);
}

/** Rettungsring, Achse x/y/z */
export function rettungsring(b, x, y, z, achse, R = 0.27) {
  const n = b.fein ? 24 : 12; const q = b.fein ? 9 : 5; const rot = achse === 'x' ? [0, Math.PI / 2, 0] : achse === 'y' ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  for (let i = 0; i < 8; i++) b.add(new THREE.TorusGeometry(R, R * 0.21, q, Math.max(1, n / 8), Math.PI / 4).rotateZ((i * Math.PI) / 4), i % 2 ? F.weiss : '#e0531c', 'plastik', x, y, z, ...rot);
}
/** Tauwerk als flache Schnecke */
export function tau(b, x, y, z, r, farbe = '#c9b07a', lagen = 3) {
  for (let k = 0; k < (b.fein ? lagen : 1); k++) b.add(new THREE.TorusGeometry(r - k * 0.012 - (k % 2) * 0.02, 0.035, b.fein ? 7 : 4, b.fein ? 22 : 10).rotateX(Math.PI / 2), farbe, 'stoff', x, y + 0.035 + k * 0.062, z);
}
/** Fender (hängende Wurst oder Reifen) */
export const fender = (b, x, y, z, farbe = F.weiss) => { b.add(new THREE.CapsuleGeometry(0.095, 0.36, b.fein ? 4 : 2, b.fein ? 12 : 6), farbe, 'plastik', x, y, z); if (b.fein) { b.rolle(0.03, 0.08, 'y', x, y + 0.31, z, '#1f5c8c', 'plastik', 8); b.stab([x, y + 0.32, z], [x * 0.965, y + 0.62, z], 0.008, '#e8e4d4', 'stoff', 4); } };
export const reifenfender = (b, x, y, z, seite, R = 0.27) => { b.add(new THREE.TorusGeometry(R, 0.1, b.fein ? 9 : 5, b.fein ? 22 : 10).rotateY(Math.PI / 2), F.gummi, 'gummi', x + seite * 0.07, y, z); if (b.fein) b.beide((s) => b.stab([x + seite * 0.03, y + R * 0.9, z + s * 0.08], [x - seite * 0.05, y + R + 0.42, z + s * 0.16], 0.014, '#c9b07a', 'stoff', 5)); };
/** Klampe zum Festmachen */
export const klampe = (b, x, y, z, laengs = true, k = 1) => { const c = F.chrom; b.kiste(laengs ? 0.05 : 0.12 * k, 0.06, laengs ? 0.12 * k : 0.05, x, y + 0.03, z, c, 'alu'); b.rolle(0.022, 0.3 * k, laengs ? 'z' : 'x', x, y + 0.075, z, c, 'alu', 8); };
/** Doppelpoller */
export const poller = (b, y, z, w = 0.42) => { b.weich(w + 0.2, 0.03, 0.2, 0.01, 0, y + 0.015, z, F.grau, 'stahl'); b.beide((s) => b.dreh([[0.055, 0], [0.055, 0.24], [0.075, 0.26], [0.075, 0.3], [0.001, 0.31]], 'y', s * w / 2, y, z, '#3c4245', 'stahl', 14)); b.rolle(0.028, w + 0.24, 'x', 0, y + 0.15, z, '#3c4245', 'stahl', 10); };
/** Fischkiste mit Inhalt (oder leer) */
export function fischkiste(b, x, y, z, farbe, voll = false, ry = 0) {
  b.add(schale([[0, 0.93], [0.24, 1]].map(([h, k]) => ({ z: h, P: rund(0.72 * k, 0.72 * k, -0.24 * k, 0.24 * k, 0.03, 0.03, 1).map(([u, v]) => [u, h, v]) }))), farbe, 'plastik', x, y, z, 0, ry);
  if (!b.fein) return;
  const c = Math.cos(ry); const s = Math.sin(ry); const o = (u, v) => [x + u * c + v * s, z - u * s + v * c];
  b.add(new THREE.BoxGeometry(0.64, 0.01, 0.4), voll ? '#dfe9ee' : F.dunkel, voll ? 'lack' : 'matt', x, y + 0.243, z, 0, ry);
  if (voll) for (let i = 0; i < 7; i++) { const [fx, fz] = o(-0.24 + i * 0.08, (i % 3 - 1) * 0.04); b.add(new THREE.SphereGeometry(1, 7, 5).scale(0.028, 0.022, 0.15), i % 2 ? '#9fb0b8' : '#7e919b', 'alu', fx, y + 0.262, fz, 0, ry + (i % 2 ? 0.25 : -0.2)); }
}
