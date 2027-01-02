import * as THREE from 'three';
import { Glimmer } from './glimmer.js';

// Das Riesenrad auf der Seebrücke: 24 Gondeln, rund 60 m hoch. Hier steht alles, was sich dreht (Speichenrad,
// Gondeln, Türen, Antriebsräder), dazu Lichterfolge und Antrieb. Stützen und Podest baut js/city/radbau.js,
// Mitfahren regelt js/radfahrt.js.
//
// Maße im Rad: x = Achse, Winkel a = 0 oben; Punkt auf dem Kranz = (y, z) = (cos a, sin a) · R.

const TAU = Math.PI * 2;
export const RAD = {
  R: 27,          // Achse der Gondeln
  N: 24,          // Gondeln
  X: 1.9,         // halber Abstand der beiden Kränze
  RUNDE: 112,     // Sekunden je Umdrehung
  BODEN: -2.95,   // Kabinenboden unter der Gondelachse
  SITZ: -2.5,     // Sitzfläche
  TUER: 0.62,     // halbe Breite der Türöffnung (m, am Kübel)
};
const W0 = TAU / RAD.RUNDE;
const BREMS = W0 / 2.6;   // Bremsen und Anfahren (rad/s²)
const TEIL = TAU / RAD.N;
const NAH = 190;          // so weit sind feine Teile und Birnen da (m)

const LACK = ['#c8402f', '#e7a62d', '#2f7f9a', '#3f8f63', '#d9718a', '#5a5fa8'];
const F = {
  weiss: '#f3f0e8', grau: '#cfd4d4', gruen: '#2f6f68', gold: '#d8a63c', rot: '#b23a2c', creme: '#f6ead0', holz: '#a9794c', eisen: '#4a5054', dunkel: '#2b2f31', birne: '#f7d08a',
};

const _c = new THREE.Color();
const _m = new THREE.Matrix4(); const _m2 = new THREE.Matrix4();
const _q = new THREE.Quaternion(); const _q2 = new THREE.Quaternion();
const _p = new THREE.Vector3(); const _s = new THREE.Vector3(1, 1, 1);
const _x = new THREE.Vector3(1, 0, 0); const _y = new THREE.Vector3(0, 1, 0);

/** Sammelt Flächen mit Farbe je Ecke; ton = 1: nimmt die Farbe der Gondel an */
class Netz {
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; }

  farbe(hex, ton = 0) { _c.set(hex); this.f = [_c.r, _c.g, _c.b]; this.ton = ton; return this; }

  ecke(p, n) { this.p.push(p[0], p[1], p[2]); this.n.push(n[0], n[1], n[2]); this.c.push(...this.f); this.t.push(this.ton); }

  tri(a, b, c, na, nb = na, nc = na) { this.ecke(a, na); this.ecke(b, nb); this.ecke(c, nc); }

  /** Viereck gegen den Uhrzeigersinn, Normale je Ecke oder aus der Fläche */
  quad(a, b, c, d, N = null) {
    if (!N) { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]]; const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...n) || 1; const e = n.map((k) => k / l); N = [e, e, e, e]; }
    this.tri(a, b, c, N[0], N[1], N[2]); this.tri(a, c, d, N[0], N[2], N[3]);
  }

  /** Rohr zwischen zwei Punkten */
  rohr(a, b, r, seg = 5, r1 = r) {
    const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const l = Math.hypot(...d) || 1; for (let i = 0; i < 3; i++) d[i] /= l;
    const e = Math.abs(d[0]) > 0.9 ? [0, 1, 0] : [1, 0, 0];
    const n1 = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]]; const l1 = Math.hypot(...n1); for (let i = 0; i < 3; i++) n1[i] /= l1;
    const n2 = [d[1] * n1[2] - d[2] * n1[1], d[2] * n1[0] - d[0] * n1[2], d[0] * n1[1] - d[1] * n1[0]];
    const N = (j) => { const w = (j / seg) * TAU; const c = Math.cos(w); const s = Math.sin(w); return [n1[0] * c + n2[0] * s, n1[1] * c + n2[1] * s, n1[2] * c + n2[2] * s]; };
    const at = (p, n, k) => [p[0] + n[0] * k, p[1] + n[1] * k, p[2] + n[2] * k];
    for (let j = 0; j < seg; j++) { const p = N(j); const q = N(j + 1); this.quad(at(a, p, r), at(a, q, r), at(b, q, r1), at(b, p, r1), [p, q, q, p]); }
  }

  /** Ring quer zur Radachse bei x, Halbmesser R, Rohrdicke r; cy, cz = Mitte */
  reif(x, R, r, segs, seg = 5, cy = 0, cz = 0) {
    const P = (i, j) => { const a = (i / segs) * TAU; const b = (j / seg) * TAU; const cb = Math.cos(b); const sb = Math.sin(b); const c = Math.cos(a); const s = Math.sin(a); return [[x + sb * r, cy + c * (R + cb * r), cz + s * (R + cb * r)], [sb, c * cb, s * cb]]; };
    for (let i = 0; i < segs; i++) for (let j = 0; j < seg; j++) { const [a, na] = P(i, j); const [b, nb] = P(i, j + 1); const [c, nc] = P(i + 1, j + 1); const [d, nd] = P(i + 1, j); this.quad(a, d, c, b, [na, nd, nc, nb]); }
  }

  /** Scheibe quer zur Radachse, Farben wechseln je Feld; nx = Blickrichtung ±1 */
  scheibe(x, r0, r1, segs, nx, farben, ton = 0) {
    for (let i = 0; i < segs; i++) {
      this.farbe(farben[i % farben.length], ton); const a = (i / segs) * TAU; const b = ((i + 1) / segs) * TAU; const p = (r, w) => [x, Math.cos(w) * r, Math.sin(w) * r]; const n = [nx, 0, 0];
      if (nx > 0) this.quad(p(r0, a), p(r1, a), p(r1, b), p(r0, b), [n, n, n, n]); else this.quad(p(r0, b), p(r1, b), p(r1, a), p(r0, a), [n, n, n, n]);
    }
  }

  /** Drehteil um die Hochachse zwischen den Winkeln a0 … a1; prof [[r, y], …] von unten nach oben; innen = Flächen zeigen zur Mitte */
  drehteil(prof, seg, { a0 = 0, a1 = TAU, innen = false, wechsel = null, x = 0, z = 0 } = {}) {
    for (let i = 0; i + 1 < prof.length; i++) {
      const [r0, y0] = prof[i]; const [r1, y1] = prof[i + 1]; const l = Math.hypot(r1 - r0, y1 - y0) || 1; const k = innen ? -1 : 1; const nr = ((y1 - y0) / l) * k; const ny = (-(r1 - r0) / l) * k;
      for (let j = 0; j < seg; j++) {
        if (wechsel) this.farbe(...wechsel[j % wechsel.length]);
        const a = a0 + ((a1 - a0) * j) / seg; const b = a0 + ((a1 - a0) * (j + 1)) / seg; const A = [Math.cos(a), Math.sin(a)]; const B = [Math.cos(b), Math.sin(b)];
        const na = [A[0] * nr, ny, A[1] * nr]; const nb = [B[0] * nr, ny, B[1] * nr]; const p = (q, r, y) => [x + q[0] * r, y, z + q[1] * r];
        if (innen) this.quad(p(A, r0, y0), p(B, r0, y0), p(B, r1, y1), p(A, r1, y1), [na, nb, nb, na]); else this.quad(p(B, r0, y0), p(A, r0, y0), p(A, r1, y1), p(B, r1, y1), [nb, na, na, nb]);
      }
    }
  }

  kasten(x, y, z, w, h, d) {
    const X = [x - w / 2, x + w / 2]; const Y = [y - h / 2, y + h / 2]; const Z = [z - d / 2, z + d / 2];
    this.quad([X[0], Y[0], Z[1]], [X[1], Y[0], Z[1]], [X[1], Y[1], Z[1]], [X[0], Y[1], Z[1]]); this.quad([X[1], Y[0], Z[0]], [X[0], Y[0], Z[0]], [X[0], Y[1], Z[0]], [X[1], Y[1], Z[0]]);
    this.quad([X[1], Y[0], Z[1]], [X[1], Y[0], Z[0]], [X[1], Y[1], Z[0]], [X[1], Y[1], Z[1]]); this.quad([X[0], Y[0], Z[0]], [X[0], Y[0], Z[1]], [X[0], Y[1], Z[1]], [X[0], Y[1], Z[0]]);
    this.quad([X[0], Y[1], Z[1]], [X[1], Y[1], Z[1]], [X[1], Y[1], Z[0]], [X[0], Y[1], Z[0]]); this.quad([X[0], Y[0], Z[0]], [X[1], Y[0], Z[0]], [X[1], Y[0], Z[1]], [X[0], Y[0], Z[1]]);
  }

  /** Birne (Oktaeder), Normale einheitlich */
  birne(x, y, z, r, n = [0, 1, 0]) {
    const N = [n, n, n, n]; const p = (k, h) => { const a = (k / 6) * TAU; return [x + Math.cos(a) * r * 0.87, y + h * r * 0.5, z + Math.sin(a) * r * 0.87]; }; const o = [x, y + r, z]; const u = [x, y - r, z];
    for (let k = 0; k < 6; k++) this.quad(p(k + 1, -1), p(k, -1), p(k, 1), p(k + 1, 1), N);
    for (let k = 0; k < 6; k += 2) { this.quad(o, p(k + 2, 1), p(k + 1, 1), p(k, 1), N); this.quad(u, p(k, -1), p(k + 1, -1), p(k + 2, -1), N); }
  }

  fertig(ton = false) {
    const g = new THREE.BufferGeometry(); const f = (name, a, k) => g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(a), k));
    f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); if (ton) f('ton', this.t, 1);
    g.computeBoundingSphere(); return g;
  }
}

/** Punkt im Rad: Winkel w, Abstand r */
const P = (x, r, w) => [x, Math.cos(w) * r, Math.sin(w) * r];

/** Speichenrad mit allen feinen Teilen */
function radFein() {
  const g = new Netz(); const { R, N, X } = RAD; const RI = R - 1.9; const RM = 14.5;
  for (const s of [-1, 1]) {
    const x = s * X;
    g.farbe(F.weiss); g.reif(x, R, 0.13, 96, 6); g.reif(x, RI, 0.1, 96, 5); g.farbe(F.gruen); g.reif(x, RM, 0.085, 60, 5); g.farbe(F.weiss); g.reif(x, 5.4, 0.07, 36, 5);
    for (let i = 0; i < N * 2; i++) {
      const a = (i / (N * 2)) * TAU; const b = ((i + 1) / (N * 2)) * TAU; const m = (a + b) / 2;
      g.farbe(F.weiss); g.rohr(P(x, RI, a), P(x, R, a), 0.055, 4); g.farbe(F.grau); g.rohr(P(x, RI, a), P(x, R, b), 0.03, 4); g.rohr(P(x, R, a), P(x, RI, b), 0.03, 4);
      // Zierring in jedem Feld
      g.farbe(i % 2 ? F.gold : F.gruen); { const c = P(x, (R + RI) / 2, m); g.reif(x, 0.42, 0.036, 20, 4, c[1], c[2]); }
    }
    for (let i = 0; i < N; i++) {
      const a = (i / N) * TAU;
      if (i % 2) { g.farbe(F.weiss); g.rohr(P(x * 1.0, 1.6, a), P(x, RI, a), 0.045, 5); continue; } // Zugstange
      // Gitterspeiche: zwei Gurte, die nach außen auseinanderlaufen, mit Sprossen und Streben
      const o = (r, k) => { const v = k * (0.16 + (r / RI) * 0.36); const c = Math.cos(a); const q = Math.sin(a); return [x, c * r - q * v, q * r + c * v]; };
      g.farbe(F.weiss); for (const k of [-1, 1]) g.rohr(o(1.6, k), o(RI, k), 0.06, 5);
      g.farbe(F.grau); const n = 13; for (let k = 0; k < n; k++) { const r0 = 1.6 + ((RI - 1.6) * k) / n; const r1 = 1.6 + ((RI - 1.6) * (k + 1)) / n; g.rohr(o(r0, k % 2 ? -1 : 1), o(r1, k % 2 ? 1 : -1), 0.028, 3); if (k) g.rohr(o(r0, -1), o(r0, 1), 0.028, 3); }
    }
    // Nabe: Flansch und Sonnenrosette
    const q = x + s * 0.2; g.scheibe(q, 0.55, 2.9, 24, s, [F.rot, F.creme]); g.scheibe(x - s * 0.02, 0.4, 2.9, 24, -s, [F.grau]); g.farbe(F.gold); g.reif(q, 2.95, 0.1, 40, 5); g.reif(q + s * 0.03, 1.15, 0.07, 28, 5);
    g.scheibe(q + s * 0.06, 0, 1.12, 20, s, [F.gold]);
  }
  // Querrohre zwischen den Kränzen; oben bleibt Platz für die Gondeln
  for (let i = 0; i < N; i++) {
    const a = (i / N) * TAU; g.farbe(F.eisen); g.rohr(P(-X, R, a), P(X, R, a), 0.065, 6);
    if (i % 2 === 0) { g.farbe(F.weiss); g.rohr(P(-X, RM, a), P(X, RM, a), 0.06, 5); g.rohr(P(-X, 20.5, a), P(X, 20.5, a), 0.05, 5); g.farbe(F.grau); g.rohr(P(-X, RM, a), P(X, 20.5, a), 0.03, 4); g.rohr(P(X, RM, a), P(-X, 20.5, a), 0.03, 4); }
  }
  g.farbe(F.gruen); { const seg = 20; for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU; const b = ((i + 1) / seg) * TAU; const n = (w) => [0, Math.cos(w), Math.sin(w)]; g.quad(P(-X, 0.95, b), P(X, 0.95, b), P(X, 0.95, a), P(-X, 0.95, a), [n(b), n(b), n(a), n(a)]); } }
  return g.fertig();
}

/** Speichenrad aus der Ferne: wenige, etwas dickere Stäbe (dünne würden flimmern) */
function radFern() {
  const g = new Netz(); const { R, N, X } = RAD;
  for (const s of [-1, 1]) {
    const x = s * X; g.farbe(F.weiss); g.reif(x, R, 0.2, 60, 4); g.reif(x, R - 1.9, 0.15, 48, 3); g.farbe(F.gruen); g.reif(x, 14.5, 0.12, 36, 3);
    g.farbe('#e4e4de'); for (let i = 0; i < N; i++) g.rohr(P(x, 1.6, (i / N) * TAU), P(x, R - 1.9, (i / N) * TAU), i % 2 ? 0.06 : 0.17, 3);
    for (let i = 0; i < N; i++) g.rohr(P(x, R - 1.9, (i / N) * TAU), P(x, R, ((i + 0.5) / N) * TAU), 0.07, 3);
    g.scheibe(x + s * 0.2, 0, 2.95, 16, s, [F.rot, F.creme]);
  }
  g.farbe(F.eisen); for (let i = 0; i < N; i++) g.rohr(P(-X, R, (i / N) * TAU), P(X, R, (i / N) * TAU), 0.09, 3);
  return g.fertig();
}

const VON = Math.PI + Math.asin(RAD.TUER / 1.2); // Tür zur Stadtseite (−x)
const BIS = Math.PI * 3 - Math.asin(RAD.TUER / 1.2);
const SCHIEB = (VON - (BIS - TAU)) + 0.12;  // so weit läuft die Schiebetür um den Kübel (rad)
const PFORTE = 1.66;                        // Schiebepforte an der Podestkante: Breite und Weg (m)

/** Gondel: Ursprung = Achse, an der sie hängt */
function gondelFein() {
  const g = new Netz(); const B = RAD.BODEN; const S = RAD.SITZ;
  // Aufhängung
  g.farbe(F.eisen); g.rohr([-0.5, 0, 0], [0.5, 0, 0], 0.12, 8); g.farbe(F.gold); for (const s of [-1, 1]) { g.kasten(s * 0.4, -0.16, 0, 0.07, 0.42, 0.13); g.rohr([s * 0.4, -0.3, 0], [s * 0.66, -0.62, 0], 0.035, 5); }
  // Dach: 12 Felder abwechselnd, Blende mit Zacken, Unterseite hell
  const seg = 24; const W = [[F.creme, 0], [F.creme, 0], ['#ffffff', 1], ['#ffffff', 1]];
  g.drehteil([[1.42, -0.86], [0.8, -0.52], [0.14, -0.32], [0, -0.3]], seg, { wechsel: W });
  g.farbe(F.creme); g.drehteil([[1.4, -0.875], [0.78, -0.55], [0.0, -0.36]], 16, { innen: true });
  for (let i = 0; i < seg; i++) { const a = (i / seg) * TAU; const b = ((i + 1) / seg) * TAU; const m = (a + b) / 2; g.farbe(...W[i % 4]); const p = (w, y) => [Math.cos(w) * 1.42, y, Math.sin(w) * 1.42]; const n = [Math.cos(m), 0, Math.sin(m)]; const k = [-n[0], 0, -n[2]]; g.quad(p(b, -0.95), p(a, -0.95), p(a, -0.86), p(b, -0.86), [n, n, n, n]); g.tri(p(b, -0.95), p(m, -1.06), p(a, -0.95), n); g.quad(p(a, -0.95), p(b, -0.95), p(b, -0.86), p(a, -0.86), [k, k, k, k]); g.tri(p(a, -0.95), p(m, -1.06), p(b, -0.95), k); }
  g.farbe(F.gold); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + TAU / 12; g.rohr([Math.cos(a) * 1.16, S + 0.42, Math.sin(a) * 1.16], [Math.cos(a) * 1.16, -0.74, Math.sin(a) * 1.16], 0.027, 6); }
  // Kübel: Schale, Bauch, Zierleisten; Türöffnung ausgespart
  const rand = S + 0.42; const O = { a0: VON, a1: BIS };
  g.farbe(F.creme); g.drehteil([[0, B - 0.42], [0.42, B - 0.38], [0.98, B - 0.2]], 16); g.farbe(F.gold); g.drehteil([[0.98, B - 0.2], [1.12, B - 0.1]], 20); g.farbe('#ffffff', 1); g.drehteil([[1.12, B - 0.1], [1.17, B + 0.02]], 20);
  g.drehteil([[1.17, B + 0.02], [1.24, B + 0.4], [1.24, rand - 0.2]], 20, O); g.farbe(F.creme); g.drehteil([[1.255, rand - 0.2], [1.255, rand - 0.05]], 20, O); g.farbe(F.gold); g.drehteil([[1.24, rand - 0.215], [1.265, rand - 0.2]], 20, O);
  g.farbe(F.creme); g.drehteil([[1.13, B], [1.16, rand - 0.04]], 18, { ...O, innen: true });
  g.farbe(F.holz); g.drehteil([[1.12, rand - 0.05], [1.3, rand - 0.05]].reverse(), 20, O); g.drehteil([[1.3, rand - 0.05], [1.3, rand], [1.12, rand]], 20, O); g.drehteil([[1.12, rand - 0.05], [1.12, rand]], 20, { ...O, innen: true });
  // Rahmen der Türöffnung
  for (const [w, k] of [[VON, 1], [BIS, -1]]) { const c = Math.cos(w); const s = Math.sin(w); const n = [s * k, 0, -c * k]; g.farbe(F.gold); const p = (r, y) => [c * r, y, s * r]; const q = [p(1.12, B), p(1.25, B), p(1.27, rand), p(1.12, rand)]; if (k < 0) g.quad(...q, [n, n, n, n]); else g.quad(q[1], q[0], q[3], q[2], [n, n, n, n]); }
  // Laufschiene der Schiebetür: liegt außen am Kübel
  g.farbe(F.gold); { const q = { a0: BIS - TAU - SCHIEB - 0.04, a1: VON + 0.07 }; g.drehteil([[1.13, B - 0.035], [1.262, B - 0.03], [1.262, B + 0.005], [1.16, B + 0.012]], 26, q); }
  // Boden: Holzdielen
  { const c = ['#8f6a45', '#9c7650']; for (let i = 0; i < 10; i++) { const z0 = -1.13 + i * 0.226; const z1 = z0 + 0.222; const w = (z) => Math.sqrt(Math.max(0, 1.13 * 1.13 - z * z)); g.farbe(c[i % 2]); const n = [0, 1, 0]; g.quad([-w(z0), B, z0], [-w(z1), B, z1], [w(z1), B, z1], [w(z0), B, z0], [n, n, n, n]); } g.farbe(F.gold); g.drehteil([[1.2, B + 0.006], [1.1, B + 0.008]], 24); }
  // Rundbank mit Polster und Lehne
  const D = 0.5; const Q = { a0: VON + D, a1: BIS - D };
  g.farbe(F.holz); g.drehteil([[0.66, B], [0.66, S - 0.09]], 16, { ...Q, innen: true }); g.farbe('#ffffff', 1); g.drehteil([[0.64, S - 0.09], [0.62, S - 0.03], [0.66, S]], 16, { ...Q, innen: true });
  g.drehteil([[1.14, S], [0.66, S]], 16, Q); g.farbe(F.creme); g.drehteil([[1.04, S], [1.07, S + 0.3], [1.13, S + 0.33]], 16, { ...Q, innen: true });
  for (const [w, k] of [[VON + D, 1], [BIS - D, -1]]) { const c = Math.cos(w); const s = Math.sin(w); const n = [s * k, 0, -c * k]; const p = (r, y) => [c * r, y, s * r]; g.farbe(F.holz); const q = [p(0.66, B), p(1.13, B), p(1.13, S), p(0.66, S)]; if (k < 0) g.quad(...q, [n, n, n, n]); else g.quad(q[1], q[0], q[3], q[2], [n, n, n, n]); }
  return g.fertig(true);
}

function gondelFern() {
  const g = new Netz(); const B = RAD.BODEN; const rand = RAD.SITZ + 0.42;
  g.drehteil([[1.42, -1.0], [1.42, -0.86], [0, -0.3]], 12, { wechsel: [[F.creme, 0], ['#ffffff', 1]] }); g.farbe('#b9ab8c'); g.drehteil([[1.4, -0.95], [0, -0.45]], 8, { innen: true });
  g.farbe('#ffffff', 1); g.drehteil([[0, B - 0.4], [1.0, B - 0.2], [1.24, B + 0.3], [1.24, rand - 0.2]], 12); g.farbe(F.creme); g.drehteil([[1.25, rand - 0.2], [1.25, rand]], 12); g.farbe(F.holz); g.drehteil([[1.2, B + 0.3], [1.2, rand]], 8, { innen: true }); g.drehteil([[1.2, S0()], [0, S0()]], 8);
  g.farbe(F.gold); for (let i = 0; i < 4; i++) { const a = (i / 4) * TAU + 0.78; g.rohr([Math.cos(a) * 1.16, rand, Math.sin(a) * 1.16], [Math.cos(a) * 1.16, -0.8, Math.sin(a) * 1.16], 0.04, 3); }
  g.farbe(F.eisen); g.rohr([0, 0, 0], [0, -0.35, 0], 0.1, 4);
  return g.fertig(true);
}
const S0 = () => RAD.SITZ - 0.05;

/** Schiebetür: Ursprung = Gondelachse, geschlossen; läuft außen um den Kübel herum und braucht so keinen Platz auf dem Podest */
function tuer() {
  const g = new Netz(); const B = RAD.BODEN; const rand = RAD.SITZ + 0.42; const n = 8; const o = { a0: BIS - TAU - 0.05, a1: VON + 0.05 }; const y0 = B + 0.01; const y1 = rand - 0.055;
  g.farbe('#ffffff', 1); g.drehteil([[1.228, y0], [1.298, B + 0.4], [1.298, rand - 0.2]], n, o); g.farbe(F.creme); g.drehteil([[1.3, rand - 0.2], [1.3, y1 - 0.04]], n, o); g.farbe(F.gold); g.drehteil([[1.298, rand - 0.216], [1.31, rand - 0.2]], n, o);
  g.farbe(F.creme); g.drehteil([[1.203, y0], [1.273, B + 0.4], [1.273, y1 - 0.04]], n, { ...o, innen: true });
  g.farbe(F.holz); g.drehteil([[1.268, y1 - 0.04], [1.335, y1 - 0.04]].reverse(), n, o); g.drehteil([[1.335, y1 - 0.04], [1.335, y1], [1.268, y1]], n, o); g.drehteil([[1.268, y1 - 0.04], [1.268, y1]], n, { ...o, innen: true });
  g.farbe(F.gold); g.drehteil([[1.203, y0], [1.228, y0]].reverse(), n, o);
  for (const [w, k] of [[o.a0, -1], [o.a1, 1]]) { const c = Math.cos(w); const s = Math.sin(w); const m = [-s * k, 0, c * k]; const p = (r, y) => [c * r, y, s * r]; for (const q of [[p(1.203, y0), p(1.228, y0), p(1.298, B + 0.4), p(1.273, B + 0.4)], [p(1.273, B + 0.4), p(1.298, B + 0.4), p(1.3, y1), p(1.273, y1)]]) if (k < 0) g.quad(...q, [m, m, m, m]); else g.quad(q[1], q[0], q[3], q[2], [m, m, m, m]); }
  { const w = VON - 0.16; const p = (r, y) => [Math.cos(w) * r, y, Math.sin(w) * r]; for (const y of [rand - 0.52, rand - 0.28]) g.rohr(p(1.29, y), p(1.335, y), 0.014, 5); g.rohr(p(1.335, rand - 0.55), p(1.335, rand - 0.25), 0.016, 6); } // Griff
  return g.fertig(true);
}

/** Material mit Farbe je Ecke; Gondelfarbe wirkt nur dort, wo ton = 1 ist */
function lack(mit = true) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 });
  if (mit) {
    m.onBeforeCompile = (sh) => { sh.vertexShader = `attribute float ton;\n${sh.vertexShader}`.replace('#include <color_vertex>', 'vColor = color * mix(vec3(1.0), instanceColor, ton);'); };
    m.customProgramCacheKey = () => 'gondellack';
  }
  return m;
}

export class Riesenrad {
  constructor({ scene, renderer, nightLights, x, y, z }) {
    this.x = x; this.y = y; this.z = z;
    this.turn = 0.1; this.v = W0;      // Drehwinkel und Drehtempo
    this.mul = 1;                      // Tempo-Stufe
    this.ziel = null;                  // Drehwinkel, bei dem das Rad anhalten soll
    this.halt = false;                 // steht (Ein- oder Ausstieg)
    this.frei = false;                 // Gast ist ausgestiegen: Tür zu, dann weiter
    this.schwung = 0; this.schwungV = 0;
    this.tuerauf = 0; this.tuerziel = 0; this.gast = -1; // Gondel des Spielers und ihre Tür (0 zu … 1 auf)
    this.pose = Array.from({ length: RAD.N }, () => ({ y: 0, z: 0, tilt: 0 }));
    this.voll = new Set();             // besetzte Gondeln (fahrgaeste.js)
    this.t = 0;
    const { N, R: R0 } = RAD;
    this.gruppe = new THREE.Group(); this.gruppe.position.set(x, y, z); scene.add(this.gruppe);
    const mat = lack(false);
    this.fein = new THREE.Mesh(radFein(), mat); this.fein.castShadow = true; this.fein.receiveShadow = true;
    this.fern = new THREE.Mesh(radFern(), mat); this.gruppe.add(this.fein, this.fern);
    // Birnen: tagsüber kleine Glaskörper, nachts leuchten sie; dazu der Lichtschein
    const { netz, punkte } = this.birnen();
    const glas = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffd9a0, emissiveIntensity: 0, roughness: 0.3 }); nightLights.windows.push(glas);
    this.glas = new THREE.Mesh(netz, glas); this.gruppe.add(this.glas);
    this.schein = new Glimmer(punkte, { muster: true }); this.gruppe.add(this.schein.mesh);
    // Gondeln
    const gm = lack(); const inst = (geo, m, schatten) => { const im = new THREE.InstancedMesh(geo, m, N); im.frustumCulled = false; im.castShadow = schatten; im.receiveShadow = schatten; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); for (let i = 0; i < N; i++) im.setColorAt(i, _c.set(LACK[i % LACK.length])); scene.add(im); return im; };
    this.gondeln = inst(gondelFein(), gm, true); this.weit = inst(gondelFern(), gm, false); this.tueren = inst(tuer(), gm, false); this.tueren.receiveShadow = true;
    this.nummern(scene, renderer, N);
    // Antrieb: zwei Reifen, die gegen den Kranz drücken
    { const g = new Netz(); g.farbe(F.dunkel); g.drehteil([[0.3, -0.13], [0.4, -0.1], [0.42, 0], [0.4, 0.1], [0.3, 0.13]], 18); g.farbe(F.rot); g.drehteil([[0.05, -0.09], [0.31, -0.09]].reverse(), 12); g.drehteil([[0.31, 0.09], [0.05, 0.09]], 12); g.farbe(F.creme); for (let k = 0; k < 3; k++) { const a = (k / 3) * TAU; g.kasten(Math.cos(a) * 0.19, 0, Math.sin(a) * 0.19, 0.08, 0.22, 0.08); } g.farbe(F.eisen); g.rohr([0, -0.3, 0], [0, 0.16, 0], 0.05, 6);
      this.reifen = new THREE.InstancedMesh(g.fertig(), mat, 2); this.reifen.frustumCulled = false; this.reifen.receiveShadow = true; scene.add(this.reifen); this.reifenW = 0; }
    // Schiebepforte an der Podestkante: läuft mit der Gondeltür auf Rollen am Geländer entlang (Schiene: radbau.js)
    { const g = new Netz(); const b = PFORTE; g.farbe(F.weiss); for (const h of [0.13, 0.98]) g.kasten(0, h, 0, 0.05, 0.06, b); for (let k = 0; k < 10; k++) g.kasten(0, 0.55, -b / 2 + 0.02 + (k * (b - 0.04)) / 9, 0.03, 0.84, 0.03); g.farbe(F.gold); g.kasten(0, 1.03, 0, 0.08, 0.04, b + 0.02);
      g.farbe(F.dunkel); for (const s of [-1, 1]) { g.kasten(0, 0.085, s * (b / 2 - 0.2), 0.03, 0.05, 0.1); g.rohr([-0.02, 0.05, s * (b / 2 - 0.2)], [0.02, 0.05, s * (b / 2 - 0.2)], 0.038, 10); }
      this.pforte = new THREE.Mesh(g.fertig(), mat); this.pforte.castShadow = this.pforte.receiveShadow = true; this.pforte.position.set(x - 1.66, y - R0 + RAD.BODEN - 0.05, z); scene.add(this.pforte); }
    this.stelle(0, true);
  }

  birnen() {
    const g = new Netz(); const p = []; const { R, N, X } = RAD; const W = [1.45, 1.0, 0.52];
    const lampe = (x, r, w, gr) => { const q = P(x, r, w); g.birne(q[0], q[1], q[2], gr, [Math.sign(x) * 0.8, 0.6, 0]); p.push([q[0], q[1], q[2], gr * 19, W, (w / TAU + 1) % 1, r / R]); };
    g.farbe(F.birne);
    for (const s of [-1, 1]) {
      for (let i = 0; i < N * 6; i++) lampe(s * (X + 0.02), R + 0.2, ((i + 0.5) / (N * 6)) * TAU, 0.085);          // außen auf dem Kranz
      for (let i = 0; i < N; i++) for (let k = 1; k < 9; k++) lampe(s * (X + 0.13), 3.2 + (k * (R - 5.6)) / 9, (i / N) * TAU, 0.07); // auf den Speichen
      for (let i = 0; i < N * 2; i++) lampe(s * (X + 0.13), 14.5, ((i + 0.5) / (N * 2)) * TAU, 0.07);
      for (let i = 0; i < 24; i++) lampe(s * (X + 0.3), 2.95, (i / 24) * TAU, 0.08);
    }
    return { netz: g.fertig(), punkte: p };
  }

  /** Nummernschilder: ein kleiner Bogen mit den Zahlen 1–24, je Gondel zwei Schilder */
  nummern(scene, renderer, N) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256; const g = cv.getContext('2d');
    for (let i = 0; i < N; i++) {
      const x = (i % 8) * 64; const y = Math.floor(i / 8) * 64; g.fillStyle = F.gold; g.fillRect(x, y, 64, 64); g.fillStyle = F.creme; g.beginPath(); g.arc(x + 32, y + 32, 28, 0, 7); g.fill(); g.strokeStyle = '#7a2a20'; g.lineWidth = 2.5; g.beginPath(); g.arc(x + 32, y + 32, 24, 0, 7); g.stroke();
      g.fillStyle = '#7a2a20'; g.font = '700 32px Georgia, "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(i + 1), x + 32, y + 34);
    }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const pos = []; const nor = []; const uv = []; const y = RAD.BODEN + 0.55; const r = 0.17;
    for (const a of [Math.PI + 0.98, 0.98]) { // Scheiben vor und hinter der Tür bzw. auf der Seeseite
      const c = Math.cos(a); const s = Math.sin(a); const m = [c * 1.262, y, s * 1.262]; const n = 14;
      for (let i = 0; i < n; i++) for (const w of [null, (i + 1) / n, i / n]) { const u = w === null ? 0 : Math.cos(w * TAU) * r; const v = w === null ? 0 : Math.sin(w * TAU) * r; pos.push(m[0] + s * u * 1, m[1] + v, m[2] - c * u * 1); nor.push(c, 0, s); uv.push(0.5 + (u / r) * 0.44, 0.5 + (v / r) * 0.44); }
    }
    // Umlauf: von außen gesehen gegen den Uhrzeigersinn
    for (let i = 0; i < pos.length; i += 9) { for (let k = 0; k < 3; k++) { [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]]; } }
    for (let i = 0; i < uv.length; i += 6) for (let k = 0; k < 2; k++) [uv[i + 2 + k], uv[i + 4 + k]] = [uv[i + 4 + k], uv[i + 2 + k]];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    const nr = new Float32Array(N); for (let i = 0; i < N; i++) nr[i] = i; geo.setAttribute('nr', new THREE.InstancedBufferAttribute(nr, 1));
    const m = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5 });
    m.onBeforeCompile = (sh) => { sh.vertexShader = `attribute float nr;\n${sh.vertexShader}`.replace('#include <uv_vertex>', 'vMapUv = (uv + vec2(mod(nr, 8.0), floor(nr / 8.0))) * vec2(0.125, 0.25); vMapUv.y = 1.0 - (floor(nr / 8.0) + 1.0 - uv.y) * 0.25;'); };
    m.customProgramCacheKey = () => 'gondelnummer';
    this.schilder = new THREE.InstancedMesh(geo, m, N); this.schilder.frustumCulled = false; scene.add(this.schilder);
  }

  // ---------------------------------------------------------------- Antrieb

  /** Winkel (0 … 2π), um den sich das Rad noch drehen muss, bis Gondel i unten steht */
  rest(i) { const a = i * TEIL + this.turn; return ((((Math.PI - a) % TAU) + TAU) % TAU); }

  /** Weg bis zum Stillstand beim jetzigen Tempo */
  get bremsweg() { return (this.v * this.v) / (2 * BREMS * this.kraft); }

  get kraft() { return this.mul * this.mul; } // bei 4× stärker bremsen, damit der Weg gleich bleibt

  /** Nächste freie Gondel, die unten noch zum Stehen kommt */
  naechste() {
    const b = this.bremsweg + 0.03; let best = 0; let r = 9;
    for (let i = 0; i < RAD.N; i++) { const q = this.rest(i); if (q > b && q < r && !this.voll.has(i)) { r = q; best = i; } }
    return best;
  }

  /** Gondel i unten anhalten (mindestens `runden` ganze Umdrehungen vorher) */
  haltAn(i) { this.ziel = this.turn + this.rest(i); this.halt = false; }

  weiter() { this.ziel = null; this.halt = false; }

  /** Sprung (Überspringen): Gondel i steht gleich unten */
  sprung(i, vor = 0.09) { this.turn = (this.turn + this.rest(i) - vor + TAU) % TAU; this.ziel = this.turn + vor; this.halt = false; }

  dreh(dt) {
    const v0 = this.v; let soll = W0 * this.mul; const a = BREMS * this.kraft;
    if (this.ziel !== null) {
      const d = this.ziel - this.turn;
      soll = Math.min(soll, Math.sqrt(Math.max(0, 2 * a * d)) + 0.0004);
      if (d <= this.v * dt + 1e-5) { this.turn = this.ziel; this.v = 0; this.halt = true; this.ziel = null; }
    }
    if (this.frei && this.tuerauf < 0.02) { this.frei = false; this.weiter(); }
    if (this.halt) this.v = 0;
    else { this.v = this.v < soll ? Math.min(soll, this.v + a * dt) : Math.max(soll, this.v - a * 1.6 * dt); this.turn += this.v * dt; }
    if (this.turn > TAU && this.ziel === null && !this.halt) this.turn -= TAU;
    // Gondeln schwingen nach, wenn das Rad bremst oder anfährt
    const acc = dt > 0 ? THREE.MathUtils.clamp((this.v - v0) / dt, -0.2, 0.2) * RAD.R : 0;
    this.schwungV += (-this.schwung * 4.6 - this.schwungV * 0.7 + acc * 0.28) * dt; this.schwung = THREE.MathUtils.clamp(this.schwung + this.schwungV * dt, -0.12, 0.12);
    this.tuerauf += THREE.MathUtils.clamp(this.tuerziel - this.tuerauf, -dt * 1.15, dt * 1.15);
  }

  /** Lage der Gondel i: Achse (y, z in der Welt) und Neigung um die Radachse */
  lage(i) { return this.pose[i]; }

  /** Punkt in der Gondel → Welt */
  punkt(i, x, y, z, out) { const o = this.pose[i]; const c = Math.cos(o.tilt); const s = Math.sin(o.tilt); return out.set(this.x + x, o.y + y * c - z * s, o.z + y * s + z * c); }

  stelle(t, alles) {
    const { R, N } = RAD;
    for (let i = 0; i < N; i++) { const a = i * TEIL + this.turn; const o = this.pose[i]; o.y = this.y + Math.cos(a) * R; o.z = this.z + Math.sin(a) * R; o.tilt = Math.sin(t * 1.15 + i * 1.9) * 0.012 + this.schwung * Math.cos(a) * (0.8 + 0.2 * Math.sin(i * 2.7)); }
    if (!alles) return;
    this.gruppe.quaternion.setFromAxisAngle(_x, this.turn);
    const fein = this.fein.visible;
    for (let i = 0; i < N; i++) {
      const o = this.pose[i]; _m.compose(_p.set(this.x, o.y, o.z), _q.setFromAxisAngle(_x, o.tilt), _s);
      if (!fein) { this.weit.setMatrixAt(i, _m); continue; }
      this.gondeln.setMatrixAt(i, _m); this.schilder.setMatrixAt(i, _m);
      const auf = i === this.gast ? this.tuerauf : 0; const k = auf * auf * (3 - 2 * auf);
      _m2.makeRotationY(k * SCHIEB); this.tueren.setMatrixAt(i, _m2.premultiply(_m));
    }
    if (fein) {
      this.gondeln.instanceMatrix.needsUpdate = this.schilder.instanceMatrix.needsUpdate = this.tueren.instanceMatrix.needsUpdate = true;
      for (let k = 0; k < 2; k++) { const w = Math.PI + (k ? 1 : -1) * 0.122; const s = 1 - 2 * k; _q.setFromAxisAngle(_x, w - Math.PI); _q2.setFromAxisAngle(_y, this.reifenW); _q.multiply(_q2); this.reifen.setMatrixAt(k, _m.compose(_p.set(this.x + RAD.X + 0.13 + 0.42, this.y + Math.cos(w) * R, this.z + Math.sin(w) * R), _q, _s.set(1, s, 1))); _s.set(1, 1, 1); }
      this.reifen.instanceMatrix.needsUpdate = true;
    } else this.weit.instanceMatrix.needsUpdate = true;
  }

  /**
   * Weiterdrehen für dieses Bild. Wer mitfährt oder drinsitzt, ruft das auf, bevor er die Lage einer Gondel abfragt –
   * sonst säßen Figur und Kamera in der Gondel vom letzten Bild und alles zitterte bei schwankender Bildrate.
   */
  vor(dt) {
    if (this.schon) return;
    this.schon = true; this.t += dt; this.dreh(dt); this.reifenW = (this.reifenW - (this.v * RAD.R * dt) / 0.42) % TAU; this.stelle(this.t, false);
  }

  update(dt, cam, nacht) {
    this.vor(dt); this.schon = false;
    const d = Math.hypot(cam.x - this.x, cam.z - this.z); const da = d < 1900; const nah = d < NAH;
    { const k = this.tuerauf; this.pforte.position.z = this.z + k * k * (3 - 2 * k) * PFORTE; }
    this.gruppe.visible = da; this.pforte.visible = this.fein.visible = this.glas.visible = this.gondeln.visible = this.tueren.visible = this.schilder.visible = this.reifen.visible = da && nah; this.fern.visible = da && !nah; this.weit.visible = da && !nah;
    this.stelle(this.t, da);
    this.schein.update(this.t, Math.min(1, nacht * 1.2), da);
  }
}
