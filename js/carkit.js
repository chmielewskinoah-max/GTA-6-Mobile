import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Werkzeugkasten für die Automodelle (cars.js):
// - glatte Flächen aus Querschnitten (Surface): pro z ein halbes Profil aus Kontrollpunkten,
//   das per Hermite-Spline zu einer weichen Kontur wird (v = 0 unten Mitte … v = 1 oben Mitte)
// - Gitter über (z, v) mit Zuordnung zu Materialien (Lack, Glas, Anbauteile, Lichter)
// - Aufsätze („Patches“) direkt auf der Fläche: Fenster, Scheinwerfer, Lufteinlässe, Säulen …
// Alle Geometrien sind nicht-indiziert und haben nur position/normal (+ color bei Anbauteilen
// und Lichtern), damit sie per mergeGeometries zusammengeführt werden können.

export const BLACK = '#121315';
export const DARK = '#1c1d20';
export const UNDER = '#0b0b0d';
export const CARBON = '#1a1b1e';
export const CHROME = '#c9ccd1';
export const HEAD = '#fff4dc';
export const TAIL = '#d0101c';
export const AMBER = '#ff9a1a';

// ---------- einfache Geometrie-Helfer ----------

export function clean(g) {
  g = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
export const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export const rbox = (w, h, d, r = 0.1, seg = 2) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
export const cyl = (r1, r2, h, n = 12) => new THREE.CylinderGeometry(r1, r2, h, n);

export function at(g, x, y, z, rx = 0, ry = 0, rz = 0) {
  g = clean(g);
  if (rx || ry || rz) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')));
  g.translate(x, y, z);
  return g;
}

/** Spiegelt eine Geometrie an x = 0 (Dreiecke umdrehen, damit die Vorderseite außen bleibt). */
export function mirrorX(g) {
  g = clean(g.clone());
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)); }
  for (let i = 0; i < p.count; i += 3) {
    for (const a of Object.values(g.attributes)) {
      for (let k = 0; k < a.itemSize; k++) {
        const t = a.array[(i + 1) * a.itemSize + k];
        a.array[(i + 1) * a.itemSize + k] = a.array[(i + 2) * a.itemSize + k];
        a.array[(i + 2) * a.itemSize + k] = t;
      }
    }
  }
  return g;
}

/** Dünner Balken von a nach b (Querschnitt t × t2). */
export function beam(a, b, t, t2 = t) {
  const A = new THREE.Vector3(...a);
  const B = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(B, A);
  const len = dir.length();
  const g = clean(box(t, len, t2));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
  return g;
}

const tmpCol = new THREE.Color();
export function tint(g, hex) {
  g = clean(g);
  tmpCol.set(hex);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = tmpCol.r; c[i * 3 + 1] = tmpCol.g; c[i * 3 + 2] = tmpCol.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/** Fläche aus einem 2D-Umriss (x, y) als dünne Platte (Tiefe d) bei z, nach +z oder -z zeigend. */
export function plate(pts, z, d = 0.01, facing = 1) {
  const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(facing < 0 ? -x : x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false, curveSegments: 6 });
  if (facing < 0) g.rotateY(Math.PI);
  g.translate(0, 0, z);
  return clean(g);
}

/** Profil (y, z) seitlich extrudiert über die Breite w (zentriert bei x). Für Flügel, Splitter … */
export function sideExtrude(pts, w, x = 0) {
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: w, bevelEnabled: false, curveSegments: 6 });
  // Shape liegt in (x=z, y=y), Extrusion entlang +z → drehen, damit Extrusion entlang x läuft
  g.rotateY(-Math.PI / 2);
  g.translate(x + w / 2, 0, 0);
  return clean(g);
}

/** Ellipsen-/Kreisumriss als Punktliste. */
export function ellipse(cx, cy, rx, ry, n = 16, rot = 0) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const x = Math.cos(a) * rx;
    const y = Math.sin(a) * ry;
    pts.push([cx + x * Math.cos(rot) - y * Math.sin(rot), cy + x * Math.sin(rot) + y * Math.cos(rot)]);
  }
  return pts;
}

// ---------- glatte Normalen ----------

/**
 * Normalen aus Dreiecken: gemittelt über alle Dreiecke am selben Punkt, außer an Kanten
 * mit mehr als `crease` (rad) Knick – dort bleibt die Kante scharf.
 */
export function smooth(positions, crease = 0.6) {
  const pos = positions instanceof Float32Array ? positions : new Float32Array(positions);
  const triCount = pos.length / 9;
  const fn = new Float32Array(triCount * 3);   // Flächennormale (normiert)
  const fa = new Float32Array(triCount);       // Fläche
  for (let t = 0; t < triCount; t++) {
    const o = t * 9;
    const ux = pos[o + 3] - pos[o], uy = pos[o + 4] - pos[o + 1], uz = pos[o + 5] - pos[o + 2];
    const vx = pos[o + 6] - pos[o], vy = pos[o + 7] - pos[o + 1], vz = pos[o + 8] - pos[o + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz);
    fa[t] = l;
    if (l > 0) { nx /= l; ny /= l; nz /= l; }
    fn[t * 3] = nx; fn[t * 3 + 1] = ny; fn[t * 3 + 2] = nz;
  }
  const key = (i) => `${Math.round(pos[i] * 2000)},${Math.round(pos[i + 1] * 2000)},${Math.round(pos[i + 2] * 2000)}`;
  const map = new Map();
  for (let v = 0; v < triCount * 3; v++) {
    const k = key(v * 3);
    let arr = map.get(k);
    if (!arr) map.set(k, (arr = []));
    arr.push((v / 3) | 0);
  }
  const cd = Math.cos(crease);
  const nor = new Float32Array(pos.length);
  for (let v = 0; v < triCount * 3; v++) {
    const t = (v / 3) | 0;
    const ax = fn[t * 3], ay = fn[t * 3 + 1], az = fn[t * 3 + 2];
    let sx = 0, sy = 0, sz = 0;
    for (const o of map.get(key(v * 3))) {
      const bx = fn[o * 3], by = fn[o * 3 + 1], bz = fn[o * 3 + 2];
      if (ax * bx + ay * by + az * bz >= cd) { sx += bx * fa[o]; sy += by * fa[o]; sz += bz * fa[o]; }
    }
    const l = Math.hypot(sx, sy, sz) || 1;
    nor[v * 3] = sx / l; nor[v * 3 + 1] = sy / l; nor[v * 3 + 2] = sz / l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return g;
}

// ---------- Interpolation ----------

/** Monotone kubische Interpolation (Fritsch–Carlson): weich, ohne Überschwinger. */
function monotone(xs, ys) {
  const n = xs.length;
  if (n === 1) return () => ys[0];
  const d = [];
  for (let i = 0; i < n - 1; i++) d.push((ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]));
  const m = new Array(n);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i];
    const b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) {
      const t = 3 / Math.sqrt(s);
      m[i] = t * a * d[i];
      m[i + 1] = t * b * d[i];
    }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0];
    if (x >= xs[n - 1]) return ys[n - 1];
    let i = 0;
    while (x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t;
    const t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/**
 * Tabelle über z: tab('z a b c', [[z, a, b, c], ...]) → Funktion z → {z, a, b, c}.
 * Zwei Zeilen mit gleichem z = Sprung (scharfe Kante).
 */
export function tab(header, rows) {
  const keys = header.trim().split(/\s+/);
  const zi = keys.indexOf('z');
  rows = [...rows].sort((a, b) => a[zi] - b[zi]);
  const pieces = [];
  let cur = [rows[0]];
  for (let i = 1; i < rows.length; i++) {
    if (rows[i][zi] - rows[i - 1][zi] < 1e-6) { pieces.push(cur); cur = [rows[i]]; } else cur.push(rows[i]);
  }
  pieces.push(cur);
  const fns = pieces.map((p) => ({
    z0: p[0][zi],
    f: keys.map((k, ki) => monotone(p.map((r) => r[zi]), p.map((r) => r[ki]))),
  }));
  const fnAt = (z) => {
    let p = fns[0];
    for (const q of fns) if (z >= q.z0) p = q;
    const o = {};
    keys.forEach((k, ki) => { o[k] = ki === zi ? z : p.f[ki](z); });
    return o;
  };
  fnAt.zs = rows.map((r) => r[zi]);
  fnAt.steps = pieces.slice(1).map((p) => p[0][zi]);
  fnAt.z0 = rows[0][zi];
  fnAt.z1 = rows[rows.length - 1][zi];
  return fnAt;
}

// ---------- Profile & Flächen ----------

function tangent(P, K, sharp, j, seg) {
  const n = P.length;
  if (sharp[j]) {
    const a = P[seg];
    const b = P[seg + 1];
    return [b[0] - a[0], b[1] - a[1]];
  }
  let prev, next, kp, kn;
  if (j > 0) { prev = P[j - 1]; kp = K[j - 1]; } else { prev = [-P[1][0], P[1][1]]; kp = 2 * K[0] - K[1]; }
  if (j < n - 1) { next = P[j + 1]; kn = K[j + 1]; } else { next = [-P[n - 2][0], P[n - 2][1]]; kn = 2 * K[n - 1] - K[n - 2]; }
  const s = (K[seg + 1] - K[seg]) / (kn - kp);
  return [(next[0] - prev[0]) * s, (next[1] - prev[1]) * s];
}

function profileEval(P, K, sharp, v) {
  const n = P.length;
  let i = 0;
  while (i < n - 2 && v > K[i + 1]) i++;
  const h = K[i + 1] - K[i];
  const t = h > 0 ? Math.min(1, Math.max(0, (v - K[i]) / h)) : 0;
  const m0 = tangent(P, K, sharp, i, i);
  const m1 = tangent(P, K, sharp, i + 1, i);
  const t2 = t * t;
  const t3 = t2 * t;
  const h00 = 2 * t3 - 3 * t2 + 1;
  const h10 = t3 - 2 * t2 + t;
  const h01 = -2 * t3 + 3 * t2;
  const h11 = t3 - t2;
  return [
    h00 * P[i][0] + h10 * m0[0] + h01 * P[i + 1][0] + h11 * m1[0],
    h00 * P[i][1] + h10 * m0[1] + h01 * P[i + 1][1] + h11 * m1[1],
  ];
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));

/**
 * Fläche aus Querschnitten: ctrlAt(z) liefert die Kontrollpunkte des halben Profils (x ≥ 0),
 * K die zugehörigen v-Werte (0 … 1), sharp markiert Knicke.
 */
export class Surface {
  constructor(ctrlAt, K, sharp) {
    this.ctrlAt = ctrlAt;
    this.K = K;
    this.sharp = sharp;
    this.cache = new Map();
  }

  ctrl(z) {
    const k = Math.round(z * 20000);
    let c = this.cache.get(k);
    if (!c) { c = this.ctrlAt(z); this.cache.set(k, c); }
    return c;
  }

  xy(z, v) { return profileEval(this.ctrl(z), this.K, this.sharp, clamp01(v)); }

  /** Punkt auf der Fläche (s = +1 linke, -1 rechte Seite), optional entlang der Normalen versetzt. */
  p(z, v, s = 1, off = 0) {
    const [x, y] = this.xy(z, v);
    if (!off) return [s * x, y, z];
    const n = this.n(z, v, s);
    return [s * x + n[0] * off, y + n[1] * off, z + n[2] * off];
  }

  n(z, v, s = 1) {
    const e = 0.0025;
    const v1 = Math.min(1, v + e);
    const v0 = Math.max(0, v - e);
    const a = this.xy(z, v1);
    const b = this.xy(z, v0);
    const c = this.xy(z + e, v);
    const d = this.xy(z - e, v);
    const dvx = a[0] - b[0], dvy = a[1] - b[1];
    const dzx = c[0] - d[0], dzy = c[1] - d[1], dzz = 2 * e;
    // n = dv × dz (zeigt auf der +x-Seite nach außen)
    let nx = dvy * dzz;
    let ny = -dvx * dzz;
    let nz = dvx * dzy - dvy * dzx;
    if (v1 === 1 && Math.abs(this.xy(z, 1)[0]) < 1e-4) nx = 0; // Mittellinie: symmetrisch
    const l = Math.hypot(nx, ny, nz) || 1;
    return [(s * nx) / l, ny / l, nz / l];
  }

  /** Meter pro v-Einheit an (z, v). */
  metricV(z, v) {
    const e = 0.01;
    const v1 = Math.min(1, v + e);
    const v0 = Math.max(0, v - e);
    const a = this.xy(z, v1);
    const b = this.xy(z, v0);
    return Math.max(1e-4, Math.hypot(a[0] - b[0], a[1] - b[1]) / (v1 - v0));
  }

  /** v um m Meter entlang der Kontur verschieben. */
  vStep(z, v, m) { return clamp01(v + m / this.metricV(z, v)); }

  /** v, an dem die Kontur (zwischen v0 und v1, monoton) die Höhe y bzw. Breite x erreicht. */
  vAt(z, v0, v1, target, axis = 1) {
    let a = v0;
    let b = v1;
    const fa = this.xy(z, a)[axis] - target;
    for (let i = 0; i < 30; i++) {
      const m = (a + b) / 2;
      const fm = this.xy(z, m)[axis] - target;
      if ((fm > 0) === (fa > 0)) a = m; else b = m;
    }
    return (a + b) / 2;
  }
}

/** v-Werte: Kontrollpunkt-Knoten mit `segs[i]` Unterteilungen pro Abschnitt. */
export function vSamples(K, segs) {
  const out = [];
  for (let i = 0; i < K.length - 1; i++) {
    const n = segs[i];
    for (let j = 0; j < n; j++) out.push(K[i] + ((K[i + 1] - K[i]) * j) / n);
  }
  out.push(K[K.length - 1]);
  return out;
}

/** z-Werte: gleichmäßig mit Abstand dz, plus Pflichtstellen (Kanten werden als ±eps-Paar eingefügt). */
export function zSamples(z0, z1, dz, must = [], steps = []) {
  const s = new Set();
  const n = Math.max(1, Math.round((z1 - z0) / dz));
  for (let i = 0; i <= n; i++) s.add(z0 + ((z1 - z0) * i) / n);
  for (const z of must) if (z > z0 && z < z1) s.add(z);
  for (const z of steps) { s.add(z - 0.0015); s.add(z + 0.0015); }
  const arr = [...s].filter((z) => z >= z0 - 1e-9 && z <= z1 + 1e-9).sort((a, b) => a - b);
  // sehr enge Nachbarn (außer Kantenpaaren) zusammenlegen
  const out = [arr[0]];
  for (let i = 1; i < arr.length; i++) {
    const gap = arr[i] - out[out.length - 1];
    if (gap > 0.0025 || steps.some((z) => Math.abs(arr[i] - z) < 0.002)) out.push(arr[i]);
  }
  return out;
}

// ---------- Sammler für die vier Materialgruppen ----------

/**
 * Schlüssel: 'paint' | 'glass' | 'trim:#rrggbb' | 'light:#rrggbb'
 */
export class Parts {
  constructor() {
    this.paint = [];
    this.glass = [];
    this.trim = [];
    this.lights = [];
    this.tris = new Map();
  }

  add(key, g) {
    if (!g) return;
    if (key === 'paint') this.paint.push(clean(g));
    else if (key === 'glass') this.glass.push(clean(g));
    else if (key.startsWith('trim:')) this.trim.push(tint(g, key.slice(5)));
    else if (key.startsWith('light:')) this.lights.push(tint(g, key.slice(6)));
    else throw new Error('unbekannter Schlüssel ' + key);
  }

  /** Dreiecke sammeln (werden in finish() zu glatten Geometrien). crease pro Gruppe. */
  pushTri(key, crease, a, b, c) {
    const k = key + '|' + crease;
    let arr = this.tris.get(k);
    if (!arr) this.tris.set(k, (arr = []));
    arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  }

  flushTris() {
    for (const [k, arr] of this.tris) {
      const [key, crease] = k.split('|');
      if (arr.length) this.add(key, smooth(arr, +crease));
    }
    this.tris.clear();
  }
}

const area2 = (a, b, c) => {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
  const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  return Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
};

/**
 * Gitter (n × m Zellen): pt(i, j) → Punkt auf der +x-Seite. route(i, j) → Schlüssel oder null.
 * i läuft entlang +z, j entlang +v. mirror: rechte Seite gespiegelt dazu.
 */
export function grid(parts, n, m, pt, route, { mirror = true, crease = 0.6, flip = false } = {}) {
  const P = [];
  for (let i = 0; i <= n; i++) {
    const row = [];
    for (let j = 0; j <= m; j++) row.push(pt(i, j));
    P.push(row);
  }
  const mx = (p) => [-p[0], p[1], p[2]];
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < m; j++) {
      const key = typeof route === 'string' ? route : route(i, j);
      if (!key) continue;
      const a = P[i][j], b = P[i + 1][j], c = P[i + 1][j + 1], d = P[i][j + 1];
      const tris = flip ? [[a, c, d], [a, b, c]] : [[a, d, c], [a, c, b]];
      for (const [x, y, z] of tris) {
        if (area2(x, y, z) < 1e-9) continue;
        parts.pushTri(key, crease, x, y, z);
        if (mirror) parts.pushTri(key, crease, mx(x), mx(z), mx(y));
      }
    }
  }
}

/** Ganze Fläche über zs × vs, Zuordnung per route(zc, vc, i, j) (Zellmitte). */
export function surfaceMesh(parts, S, zs, vs, route, opts = {}) {
  grid(parts, zs.length - 1, vs.length - 1, (i, j) => S.p(zs[i], vs[j]),
    (i, j) => route((zs[i] + zs[i + 1]) / 2, (vs[j] + vs[j + 1]) / 2, i, j), opts);
}

/** Deckel am Ende der Fläche (front: bei max z nach vorne, sonst nach hinten). */
export function cap(parts, S, z, vs, key, front = true) {
  const ring = vs.map((v) => S.p(z, v, 1));
  const full = [...ring, ...vs.slice(1, -1).reverse().map((v) => S.p(z, v, -1))];
  let cx = 0, cy = 0;
  for (const p of full) { cx += p[0]; cy += p[1]; }
  const c = [cx / full.length, cy / full.length, z];
  for (let k = 0; k < full.length; k++) {
    const a = full[k];
    const b = full[(k + 1) % full.length];
    if (area2(c, a, b) < 1e-9) continue;
    if (front) parts.pushTri(key, 0.01, c, a, b);
    else parts.pushTri(key, 0.01, c, b, a);
  }
}

const fnOf = (f) => (typeof f === 'function' ? f : () => f);

/**
 * Aufsatz über einen z-Bereich: für jedes z läuft v von vA(z) bis vB(z).
 * off: Abstand von der Fläche (m). n/m: Unterteilungen (z/v).
 */
export function patchZ(parts, S, key, { z0, z1, vA, vB, n = 8, m = 3, off = 0.006, mirror = true, crease = 0.6, side = 1 }) {
  const fa = fnOf(vA);
  const fb = fnOf(vB);
  grid(parts, n, m, (i, j) => {
    const z = z0 + ((z1 - z0) * i) / n;
    const a = fa(z);
    const v = a + ((fb(z) - a) * j) / m;
    return S.p(z, v, side, off);
  }, key, { mirror, crease, flip: side < 0 });
}

/** Aufsatz über einen v-Bereich: für jedes v läuft z von zA(v) bis zB(v). */
export function patchV(parts, S, key, { v0, v1, zA, zB, n = 8, m = 3, off = 0.006, mirror = true, crease = 0.6, side = 1 }) {
  const fa = fnOf(zA);
  const fb = fnOf(zB);
  grid(parts, n, m, (i, j) => {
    const v = v0 + ((v1 - v0) * j) / m;
    const a = fa(v);
    return S.p(a + ((fb(v) - a) * i) / n, v, side, off);
  }, key, { mirror, crease, flip: side < 0 });
}

/** Ellipse auf der Fläche um (zc, vc) mit Halbachsen az (m entlang z) und bv (m entlang der Kontur). */
export function patchEllipse(parts, S, key, { zc, vc, az, bv, n = 10, m = 8, off = 0.008, mirror = true }) {
  const bvv = bv / S.metricV(zc, vc);
  patchV(parts, S, key, {
    v0: vc - bvv, v1: vc + bvv, n, m, off, mirror,
    zA: (v) => zc - az * Math.sqrt(Math.max(0, 1 - ((v - vc) / bvv) ** 2)),
    zB: (v) => zc + az * Math.sqrt(Math.max(0, 1 - ((v - vc) / bvv) ** 2)),
  });
}

/** Streifen auf der Fläche entlang einer Linie (z(t), v(t)), t = 0 … 1, Breite w (m). */
export function stripe(parts, S, key, { line, w, n = 12, off = 0.008, mirror = true, side = 1 }) {
  grid(parts, n, 1, (i, j) => {
    const t = i / n;
    const [z, v] = line(t);
    const dv = (w / 2) / S.metricV(z, v);
    return S.p(z, clamp01(v + (j ? dv : -dv)), side, off);
  }, key, { mirror, crease: 0.6 });
}
