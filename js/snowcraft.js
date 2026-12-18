import * as THREE from 'three';
import { makeSink, sinkGeometry, addGeo, loft as loftRings, cap } from './aircraft.js';

// Modelle der Schneefahrzeuge (Schneemobil in drei Varianten, Pistenraupe mit Seilwinde).
// Lokal: +z = vorne, +x = links, y = 0 am Boden.
// Bewegliche Teile (Kufen, Lenker, Ketten, Räumschild) sind eigene Objekte, damit sie sich drehen
// bzw. laufen können. Alles andere wird je Material zu einem Netz zusammengefasst (wenige Draw-Calls).

const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.08 });
const metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.75 });
const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const shieldMat = new THREE.MeshStandardMaterial({ color: 0x24303a, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });
const cabGlassMat = new THREE.MeshStandardMaterial({ color: 0x2a3b4a, roughness: 0.12, metalness: 0.35, transparent: true, opacity: 0.4, depthWrite: false, side: THREE.DoubleSide });

/** Kettenstruktur (Gummi mit Stollen bzw. Stahlstegen) – läuft über eine Texturverschiebung. */
function trackTexture(kind) {
  const c = document.createElement('canvas');
  c.width = 32;
  c.height = 64;
  const g = c.getContext('2d');
  if (kind === 'groomer') {
    // breite Gummibänder mit Stahl-Querstegen
    g.fillStyle = '#1b1c1f';
    g.fillRect(0, 0, 32, 64);
    g.fillStyle = '#9aa0a6';
    g.fillRect(0, 4, 32, 9);
    g.fillRect(0, 36, 32, 9);
    g.fillStyle = '#5c6167';
    g.fillRect(0, 12, 32, 2);
    g.fillRect(0, 44, 32, 2);
    // Greifkanten an den Stegen
    g.fillStyle = '#c4c9ce';
    g.fillRect(0, 4, 32, 2);
    g.fillRect(0, 36, 32, 2);
  } else {
    g.fillStyle = '#18191b';
    g.fillRect(0, 0, 32, 64);
    g.fillStyle = '#3a3c40';
    g.fillRect(0, 6, 32, 8);
    g.fillRect(0, 38, 32, 8);
    // Stollen versetzt
    g.fillStyle = '#4a4d52';
    g.fillRect(4, 8, 8, 4);
    g.fillRect(20, 40, 8, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter;
  return t;
}
const TRACK_TEX = {};
function trackMaterial(kind) {
  TRACK_TEX[kind] ||= trackTexture(kind);
  // eigenes Material je Fahrzeug: die Verschiebung (Lauf der Kette) ist pro Fahrzeug
  const tex = TRACK_TEX[kind].clone();
  tex.needsUpdate = true;
  return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9 });
}

/**
 * Umlaufendes Band (Kette) als „Stadion“-Profil in der y-z-Ebene: zwei Halbkreise (Radius r)
 * um (z0, yc) und (z1, yc), dazwischen gerade. v der Textur = Bogenlänge / pitch.
 */
function beltGeo(width, r, z0, z1, yc, pitch, x = 0) {
  const pts = [];
  const seg = 8;
  // oben von hinten nach vorne, vorne herum, unten zurück, hinten herum
  for (let i = 0; i <= seg; i++) {
    const a = Math.PI / 2 - (i / seg) * Math.PI; // vorne: von oben (π/2) nach unten (−π/2)
    pts.push([z1 + Math.cos(a) * r, yc + Math.sin(a) * r]);
  }
  for (let i = 0; i <= seg; i++) {
    const a = -Math.PI / 2 - (i / seg) * Math.PI; // hinten: von unten nach oben
    pts.push([z0 + Math.cos(a) * r, yc + Math.sin(a) * r]);
  }
  pts.push(pts[0]);
  const pos = [];
  const uv = [];
  const nor = [];
  let s = 0;
  const hw = width / 2;
  for (let i = 0; i < pts.length - 1; i++) {
    const [za, ya] = pts[i];
    const [zb, yb] = pts[i + 1];
    const L = Math.hypot(zb - za, yb - ya);
    if (L < 1e-5) continue;
    // Außennormale: Umlauf oben nach vorne, vorne herum nach unten … – die Außenseite liegt
    // links der Laufrichtung (in der z-y-Ebene). Vorher zeigte sie nach innen: dann wurde die
    // Kette von außen weggeschnitten und man sah nur die Innenseite des unteren Trums.
    const nz = -(yb - ya) / L;
    const ny = (zb - za) / L;
    const va = s / pitch;
    const vb = (s + L) / pitch;
    s += L;
    const quad = [[-hw, ya, za, 0, va], [hw, ya, za, 1, va], [hw, yb, zb, 1, vb], [-hw, ya, za, 0, va], [hw, yb, zb, 1, vb], [-hw, yb, zb, 0, vb]];
    for (const [qx, qy, qz, u, v] of quad) {
      pos.push(qx + x, qy, qz);
      uv.push(u, v);
      nor.push(0, ny, nz);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  // Dreiecksreihenfolge so, dass die Außenseite vorne ist
  const p = g.attributes.position;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  a.fromBufferAttribute(p, 0);
  b.fromBufferAttribute(p, 1);
  c.fromBufferAttribute(p, 2);
  const n = b.sub(a).cross(c.sub(a));
  if (n.y * g.attributes.normal.getY(0) + n.z * g.attributes.normal.getZ(0) < 0) {
    for (let i = 0; i < p.count; i += 3) {
      for (const attr of [g.attributes.position, g.attributes.normal, g.attributes.uv]) {
        const k = attr.itemSize;
        for (let j = 0; j < k; j++) {
          const t = attr.array[(i + 1) * k + j];
          attr.array[(i + 1) * k + j] = attr.array[(i + 2) * k + j];
          attr.array[(i + 2) * k + j] = t;
        }
      }
    }
  }
  return { geo: g, length: s };
}

// ================================================================ Baukasten

const _e = new THREE.Euler();
const _m4 = new THREE.Matrix4();
const _a = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const pw = (v, k) => Math.sign(v) * Math.abs(v) ** k;

/**
 * Querschnitt (Superellipse) in der x-y-Ebene bei S.z: y0…y1 unten/oben, wb/wt halbe Breite unten/oben,
 * e Exponent (2 = Ellipse, größer = kastiger). Punkt j = 0 unten in der Mitte, dann über +x (links) nach oben.
 */
function ring(S, m) {
  const pts = [];
  const cy = (S.y0 + S.y1) / 2;
  const hb = (S.y1 - S.y0) / 2;
  const k = 2 / (S.e ?? 3);
  for (let j = 0; j < m; j++) {
    const t = -Math.PI / 2 + (2 * Math.PI * j) / m;
    const c = Math.cos(t);
    const s = Math.sin(t);
    const w = S.wb + ((S.wt - S.wb) * (1 + s)) / 2;
    pts.push([(S.x0 ?? 0) + w * pw(c, k), cy + hb * pw(s, k), S.z]);
  }
  return pts;
}

/** Sammelt Teile je Material (Karosserie, Metall, Lichter) und macht daraus Netze. */
class Kit {
  constructor() {
    this.body = makeSink();
    this.metal = makeSink();
    this.light = makeSink();
  }

  geo(g, hex, x = 0, y = 0, z = 0, r = null, to = 'body') {
    if (r) g.applyMatrix4(_m4.makeRotationFromEuler(_e.set(r[0] || 0, r[1] || 0, r[2] || 0, 'YXZ')));
    g.translate(x, y, z);
    addGeo(this[to], g, hex);
  }

  /** Quader (Mitte x, y, z), optional gedreht r = [rx, ry, rz]. */
  box(w, h, d, hex, x, y, z, r = null, to = 'body') {
    this.geo(new THREE.BoxGeometry(w, h, d), hex, x, y, z, r, to);
  }

  /** Zylinder entlang einer Achse ('x' | 'y' | 'z'). */
  cyl(r, len, hex, x, y, z, axis = 'y', seg = 12, to = 'body', r2 = r) {
    const g = new THREE.CylinderGeometry(r, r2, len, seg);
    if (axis === 'x') g.rotateZ(Math.PI / 2);
    else if (axis === 'z') g.rotateX(Math.PI / 2);
    this.geo(g, hex, x, y, z, null, to);
  }

  /** Stab von a nach b (geschlossen). */
  rod(a, b, r, hex, seg = 6, to = 'body') {
    _a.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
    const len = _a.length();
    const g = new THREE.CylinderGeometry(r, r, len, seg);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(_up, _a.normalize()));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    addGeo(this[to], g, hex);
  }

  /** Linienzug aus Stäben. */
  path(pts, r, hex, seg = 6, to = 'body') {
    for (let i = 0; i < pts.length - 1; i++) this.rod(pts[i], pts[i + 1], r, hex, seg, to);
  }

  /** Schraubenfeder von a nach b (Radius rad, Drahtstärke wire). */
  spring(a, b, rad, turns, wire, hex, to = 'body') {
    const A = new THREE.Vector3(...a);
    const B = new THREE.Vector3(...b);
    const ax = B.clone().sub(A);
    const len = ax.length();
    ax.normalize();
    const u = new THREE.Vector3(1, 0, 0);
    if (Math.abs(u.dot(ax)) > 0.9) u.set(0, 0, 1);
    const v = new THREE.Vector3().crossVectors(ax, u).normalize();
    u.crossVectors(v, ax).normalize();
    const pts = [];
    const n = Math.round(turns * 8);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const ang = t * turns * Math.PI * 2;
      pts.push(A.clone().addScaledVector(ax, t * len).addScaledVector(u, Math.cos(ang) * rad).addScaledVector(v, Math.sin(ang) * rad));
    }
    this.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n, wire, 4, false), hex, 0, 0, 0, null, to);
  }

  /**
   * Hülle aus Querschnitten (siehe ring). col: Hex-Farbe oder (x, y, z, s, c, i) → Hex, mit s/c =
   * Sinus/Kosinus des Winkels auf dem Umfang (s = −1 unten … 1 oben, c > 0 links). caps: Enden schließen.
   * xf: optionale Umrechnung jedes Punkts (z. B. für gedrehte Teile).
   */
  shell(secs, col, m = 16, caps = [true, true], to = 'body', xf = null) {
    let rings = secs.map((S) => ring(S, m));
    if (xf) rings = rings.map((r) => r.map(xf));
    const colOf = (i, j) => {
      if (typeof col !== 'function') return col;
      const a = rings[i][j];
      const b = rings[i + 1][(j + 1) % m];
      const t = -Math.PI / 2 + (2 * Math.PI * (j + 0.5)) / m;
      return col((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, Math.sin(t), Math.cos(t), i);
    };
    loftRings(rings, colOf, this[to], null);
    const capCol = (r, i) => (typeof col === 'function' ? col(r[0][0], (r[0][1] + r[m / 2][1]) / 2, r[0][2], 0, 0, i) : col);
    const n = rings.length;
    const out0 = rings[0][0].map((v, k) => v - rings[1][0][k]);
    const out1 = rings[n - 1][0].map((v, k) => v - rings[n - 2][0][k]);
    if (caps[0]) cap(rings[0], capCol(rings[0], 0), this[to], out0);
    if (caps[1]) cap(rings[n - 1], capCol(rings[n - 1], n - 2), this[to], out1);
  }

  /** Netz aus einem Sammler (null, wenn leer). */
  mesh(to, mat, shadow = true) {
    if (!this[to].pos.length) return null;
    const m = new THREE.Mesh(sinkGeometry(this[to]), mat);
    m.castShadow = shadow;
    return m;
  }

  /** Alle Netze in eine Gruppe hängen. */
  addTo(group, shadow = true) {
    for (const [to, mat] of [['body', bodyMat], ['metal', metalMat], ['light', lightMat]]) {
      const m = this.mesh(to, mat, shadow && to !== 'light');
      if (m) group.add(m);
    }
  }
}

/** Durchsichtige gebogene Scheibe: unten/oben je { y, z (Mitte), zs (Seite), w (halbe Breite) }. */
function shieldGeo(lo, hi, cols = 8) {
  const pos = [];
  const P = (e, u) => [u * e.w, e.y - (e.ys ?? 0) * u * u, e.z - (e.z - e.zs) * u * u];
  for (let i = 0; i < cols; i++) {
    const u0 = -1 + (2 * i) / cols;
    const u1 = -1 + (2 * (i + 1)) / cols;
    const a = P(lo, u0);
    const b = P(lo, u1);
    const c = P(hi, u1);
    const d = P(hi, u0);
    pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

// ================================================================ Schneemobil

/**
 * Drei Bauformen (gleiche Sitz- und Lenkerposition für die Figur):
 *  sport    – flach und kantig, kurzes Windschild, LED-Streifen, Rennstreifen
 *  mountain – lange, hohe Raupe, schmale Spur, Haltebügel am Lenker, Sicherheitsfahne
 *  touring  – hohes Windschild mit Spiegeln, Doppelsitz mit Lehne, Gepäckbox, Chromleiste
 */
const SLED_P = {
  sport: { track: [-1.45, 0.05], r: 0.17, tunnel: [-1.6, 0.12], skiX: 0.52, dims: { hl: 1.65, hw: 0.62, h: 1.25 } },
  mountain: { track: [-2.0, 0.05], r: 0.19, tunnel: [-2.12, 0.12], skiX: 0.47, dims: { hl: 1.95, hw: 0.58, h: 1.2 } },
  touring: { track: [-1.7, 0.05], r: 0.17, tunnel: [-1.98, 0.12], skiX: 0.54, dims: { hl: 1.9, hw: 0.66, h: 1.45 } },
};

export function buildSnowmobile(variant = 'sport', color = '#c81e2a', accent = '#f2f2f0') {
  const V = SLED_P[variant] || SLED_P.sport;
  const sport = variant === 'sport';
  const mtn = variant === 'mountain';
  const tour = variant === 'touring';
  const DARK = '#16171a';
  const BLK = '#222428';
  const GREY = '#5b6168';
  const METAL = '#b9bfc6';
  const SEAT = '#1c1d21';
  const root = new THREE.Group();
  const tilt = new THREE.Group(); // neigt sich mit dem Gelände
  root.add(tilt);
  const K = new Kit();
  const [t0, t1] = V.tunnel;

  // ---- Tunnel über der Raupe, Trittbretter (Gitter), Fußschlaufen
  const tw = 0.31;
  K.box(tw * 2 + 0.02, 0.035, t1 - t0, color, 0, 0.505, (t0 + t1) / 2);
  for (const s of [-1, 1]) {
    K.box(0.025, 0.25, t1 - t0, color, s * tw, 0.39, (t0 + t1) / 2);
    const z0 = mtn ? -1.05 : -1.15;
    const z1 = 0.08;
    const x0 = tw + 0.012;
    const x1 = mtn ? 0.55 : 0.6;
    K.box(0.03, 0.05, z1 - z0, BLK, s * x1, 0.285, (z0 + z1) / 2);
    K.box(x1 - x0, 0.03, 0.05, BLK, (s * (x0 + x1)) / 2, 0.285, z0);
    for (let z = z0 + 0.13; z < z1 - 0.02; z += 0.13) K.box(x1 - x0, 0.02, 0.035, GREY, (s * (x0 + x1)) / 2, 0.285, z);
    // Fußschlaufe vorne
    K.path([[s * 0.36, 0.3, -0.12], [s * 0.36, 0.42, -0.2], [s * 0.36, 0.42, -0.38], [s * 0.36, 0.3, -0.44]], 0.014, BLK);
  }

  // ---- Sitzbank
  const seatSecs = {
    sport: [[-1.24, 0.5, 0.8, 0.19, 0.15], [-1.14, 0.5, 0.89, 0.25, 0.21], [-0.8, 0.5, 0.875, 0.27, 0.22], [-0.35, 0.52, 0.865, 0.26, 0.21], [-0.08, 0.58, 0.82, 0.21, 0.14], [0.02, 0.62, 0.76, 0.14, 0.09]],
    mountain: [[-1.4, 0.5, 0.85, 0.16, 0.13], [-1.3, 0.5, 0.92, 0.21, 0.18], [-0.85, 0.5, 0.885, 0.23, 0.19], [-0.35, 0.52, 0.865, 0.22, 0.18], [-0.08, 0.58, 0.82, 0.19, 0.13], [0.02, 0.62, 0.76, 0.13, 0.08]],
    touring: [[-1.56, 0.52, 0.9, 0.22, 0.19], [-1.48, 0.5, 0.98, 0.27, 0.24], [-1.06, 0.5, 0.98, 0.28, 0.25], [-0.9, 0.5, 0.89, 0.28, 0.24], [-0.35, 0.52, 0.865, 0.27, 0.22], [-0.08, 0.58, 0.82, 0.21, 0.14], [0.02, 0.62, 0.76, 0.14, 0.09]],
  }[variant];
  const seatBand = sport ? accent : mtn ? color : '#3a3d42';
  K.shell(seatSecs.map(([z, y0, y1, wb, wt]) => ({ z, y0, y1, wb, wt, e: 4 })), (x, y, z, s) => (s > 0.62 ? SEAT : s > 0.25 ? seatBand : '#2a2c31'), 20);
  // Naht auf der Sitzfläche (Sport/Mountain) bzw. Stufe (Touring)
  K.box(0.012, 0.012, sport ? 0.9 : 1.0, '#45484e', 0, sport ? 0.884 : 0.872, -0.65);

  // ---- Motorhaube (zweifarbig: Bauchschale unten dunkel)
  const hood = {
    sport: [[-0.02, 0.16, 0.84, 0.46, 0.3], [0.35, 0.13, 0.86, 0.49, 0.31], [0.7, 0.13, 0.76, 0.49, 0.29], [1.0, 0.15, 0.64, 0.45, 0.25], [1.3, 0.2, 0.52, 0.35, 0.18], [1.52, 0.26, 0.44, 0.22, 0.1], [1.64, 0.31, 0.39, 0.1, 0.05]],
    mountain: [[-0.02, 0.17, 0.84, 0.42, 0.27], [0.35, 0.14, 0.85, 0.45, 0.28], [0.7, 0.14, 0.76, 0.45, 0.26], [1.0, 0.16, 0.65, 0.4, 0.22], [1.28, 0.21, 0.54, 0.3, 0.16], [1.48, 0.28, 0.46, 0.18, 0.09], [1.58, 0.33, 0.41, 0.08, 0.04]],
    touring: [[-0.02, 0.16, 0.86, 0.48, 0.32], [0.35, 0.13, 0.9, 0.51, 0.34], [0.7, 0.13, 0.82, 0.51, 0.32], [1.0, 0.15, 0.72, 0.48, 0.29], [1.27, 0.19, 0.62, 0.42, 0.24], [1.45, 0.24, 0.52, 0.32, 0.17], [1.58, 0.3, 0.42, 0.18, 0.09]],
  }[variant];
  const hoodCol = (x, y, z, s, c) => {
    if (s < -0.42) return BLK; // Bauchschale
    if (tour && s < -0.25) return '#c9ced4'; // Chromleiste
    if (mtn && s < -0.05 && z < 0.75) return DARK; // Seitenteil
    if (sport && s > 0.86 && s < 0.97 && z > 0.3 && z < 1.5) return accent; // Rennstreifen
    if (sport && s > -0.42 && s < -0.12 && z < 0.95) return DARK; // Seitenteil
    if (mtn && s > 0.9 && z > 0.35 && z < 1.4) return DARK; // Mittelstreifen
    return color;
  };
  K.shell(hood.map(([z, y0, y1, wb, wt]) => ({ z, y0, y1, wb, wt, e: 3.2 })), hoodCol, 24);
  // Luftschlitze seitlich
  for (const s of [-1, 1]) {
    for (let k = 0; k < 4; k++) K.box(0.02, 0.15, 0.035, DARK, s * 0.47, 0.42, 0.42 + k * 0.09, [0, 0, s * 0.18]);
  }
  // Konsole mit Display
  K.shell([{ z: 0.2, y0: 0.74, y1: 0.92, wb: 0.27, wt: 0.2, e: 4 }, { z: 0.5, y0: 0.72, y1: 0.86, wb: 0.27, wt: 0.17, e: 4 }], BLK, 16);
  K.box(tour ? 0.32 : 0.2, 0.055, 0.13, '#0f1012', 0, 0.9, 0.43, [-0.35, 0, 0]);
  K.box(tour ? 0.28 : 0.16, 0.01, 0.1, '#2f6f9a', 0, 0.931, 0.427, [-0.35, 0, 0], 'light');

  // ---- Scheinwerfer
  if (sport) {
    for (const s of [-1, 1]) {
      K.box(0.2, 0.06, 0.05, DARK, s * 0.17, 0.5, 1.3, [-0.62, s * 0.45, 0]);
      K.box(0.17, 0.022, 0.03, '#fff6d6', s * 0.175, 0.508, 1.32, [-0.62, s * 0.45, 0], 'light');
      K.box(0.1, 0.012, 0.02, '#cfe9ff', s * 0.12, 0.33, 1.5, [-0.3, s * 0.5, 0], 'light'); // Tagfahrlicht
    }
  } else if (mtn) {
    K.box(0.24, 0.09, 0.06, DARK, 0, 0.5, 1.3, [-0.55, 0, 0]);
    K.box(0.2, 0.05, 0.03, '#fff6d6', 0, 0.508, 1.325, [-0.55, 0, 0], 'light');
  } else {
    for (const s of [-1, 1]) {
      K.box(0.2, 0.12, 0.06, METAL, s * 0.17, 0.55, 1.27, [-0.45, s * 0.35, 0], 'metal');
      K.box(0.16, 0.08, 0.03, '#fff6d6', s * 0.172, 0.555, 1.3, [-0.45, s * 0.35, 0], 'light');
    }
    K.box(0.2, 0.014, 0.02, '#cfe9ff', 0, 0.36, 1.53, [-0.3, 0, 0], 'light');
    // Stoßbügel vorne
    K.path([[0.26, 0.3, 1.42], [0.2, 0.36, 1.6], [-0.2, 0.36, 1.6], [-0.26, 0.3, 1.42]], 0.018, METAL, 6, 'metal');
  }

  // ---- Vorderradaufhängung (Querlenker, Federbeine), Stabilisator
  const X = V.skiX;
  const springCol = sport ? '#e3b21b' : mtn ? '#2f9fe0' : '#c9ced4';
  for (const s of [-1, 1]) {
    const end = [s * (X - 0.03), 0.21, 1.06];
    K.rod([s * 0.2, 0.24, 0.88], end, 0.018, GREY);
    K.rod([s * 0.2, 0.24, 1.22], end, 0.018, GREY);
    const up = [s * (X - 0.04), 0.4, 1.06];
    K.rod([s * 0.22, 0.42, 0.93], up, 0.016, GREY);
    K.rod([s * 0.22, 0.42, 1.18], up, 0.016, GREY);
    const a = [s * 0.24, 0.48, 0.95];
    const b = [s * (X - 0.06), 0.3, 1.06];
    K.rod(a, b, 0.022, BLK, 8);
    const m = (t) => a.map((v, k) => v + (b[k] - v) * t);
    K.spring(m(0.35), m(0.92), 0.042, 6, 0.009, springCol);
  }
  K.rod([-0.25, 0.3, 0.86], [0.25, 0.3, 0.86], 0.012, BLK);

  // ---- Windschild
  const ws = {
    sport: [{ y: 0.8, z: 0.56, zs: 0.47, w: 0.32, ys: 0.06 }, { y: 1.0, z: 0.37, zs: 0.31, w: 0.25 }],
    mountain: [{ y: 0.8, z: 0.55, zs: 0.49, w: 0.28, ys: 0.05 }, { y: 0.92, z: 0.45, zs: 0.41, w: 0.22 }],
    touring: [{ y: 0.84, z: 0.6, zs: 0.54, w: 0.4, ys: 0.07 }, { y: 1.36, z: 0.2, zs: 0.14, w: 0.43, ys: 0.04 }],
  }[variant];
  const shield = new THREE.Mesh(shieldGeo(ws[0], ws[1]), shieldMat);
  shield.renderOrder = 2;
  tilt.add(shield);
  // Rahmen unten
  K.path([[-ws[0].w, ws[0].y - (ws[0].ys ?? 0), ws[0].zs], [0, ws[0].y, ws[0].z], [ws[0].w, ws[0].y - (ws[0].ys ?? 0), ws[0].zs]], 0.016, BLK);
  if (tour) {
    // Spiegel an der Scheibe
    for (const s of [-1, 1]) {
      K.rod([s * 0.4, 1.0, 0.42], [s * 0.5, 1.04, 0.44], 0.012, BLK);
      K.box(0.14, 0.08, 0.04, BLK, s * 0.55, 1.05, 0.45, [0, s * 0.2, 0]);
      K.box(0.12, 0.065, 0.01, '#9fb3c2', s * 0.55, 1.05, 0.425, [0, s * 0.2, 0], 'metal');
    }
  }

  // ---- Raupe und Hinterradaufhängung
  const [k0, k1] = V.track;
  const belt = beltGeo(0.46, V.r, k0, k1, V.r + 0.02, 0.22);
  const track = new THREE.Mesh(belt.geo, trackMaterial('sled'));
  track.userData.pitch = 0.22;
  track.castShadow = true;
  tilt.add(track);
  for (const s of [-1, 1]) {
    K.box(0.03, 0.05, k1 - k0, BLK, s * 0.12, 0.13, (k0 + k1) / 2); // Gleitschienen
    K.cyl(0.15, 0.05, '#1a1b1e', s * 0.17, V.r + 0.02, k0, 'x', 14); // hintere Laufräder
    K.cyl(0.07, 0.055, METAL, s * 0.17, V.r + 0.02, k0, 'x', 10, 'metal');
    for (let z = k0 + 0.45; z < k1 - 0.2; z += 0.42) {
      K.cyl(0.07, 0.04, '#1a1b1e', s * 0.235, 0.1, z, 'x', 10);
      K.cyl(0.035, 0.045, METAL, s * 0.235, 0.1, z, 'x', 8, 'metal');
    }
  }

  // ---- Heck
  K.box(0.52, 0.3, 0.015, BLK, 0, 0.24, t0 - 0.03, [0.12, 0, 0]); // Schneelappen
  K.box(0.4, 0.05, 0.016, sport ? accent : color, 0, 0.3, t0 - 0.04, [0.12, 0, 0]);
  if (sport) {
    K.shell([{ z: t0 - 0.02, y0: 0.5, y1: 0.6, wb: 0.26, wt: 0.22, e: 4 }, { z: t0 + 0.22, y0: 0.5, y1: 0.62, wb: 0.3, wt: 0.26, e: 4 }], color, 12);
    K.box(0.4, 0.025, 0.02, '#d4141a', 0, 0.57, t0 - 0.025, null, 'light');
    K.path([[0.27, 0.52, t0 + 0.3], [0.27, 0.62, t0 + 0.08], [-0.27, 0.62, t0 + 0.08], [-0.27, 0.52, t0 + 0.3]], 0.016, METAL, 6, 'metal');
  } else if (mtn) {
    // Heckbügel, Tunneltasche, Sicherheitsfahne
    K.path([[0.3, 0.52, t0 + 0.25], [0.3, 0.6, t0 - 0.02], [-0.3, 0.6, t0 - 0.02], [-0.3, 0.52, t0 + 0.25]], 0.016, BLK);
    K.box(0.26, 0.05, 0.02, '#d4141a', 0, 0.56, t0 - 0.01, null, 'light');
    K.shell([{ z: -1.85, y0: 0.52, y1: 0.74, wb: 0.27, wt: 0.24, e: 5 }, { z: -1.5, y0: 0.52, y1: 0.76, wb: 0.28, wt: 0.25, e: 5 }], (x, y, z, s) => (s > 0.4 ? '#2b2e33' : BLK), 16);
    K.box(0.5, 0.02, 0.03, color, 0, 0.66, -1.84);
    K.rod([-0.26, 0.55, t0 + 0.1], [-0.26, 2.05, t0 + 0.05], 0.007, '#d8d8d8');
    const flag = new THREE.BufferGeometry();
    flag.setAttribute('position', new THREE.Float32BufferAttribute([-0.26, 2.05, t0 + 0.05, -0.26, 1.85, t0 + 0.05, -0.26, 1.95, t0 - 0.28], 3));
    flag.computeVertexNormals();
    const fl = flag.clone();
    fl.setAttribute('position', new THREE.Float32BufferAttribute([-0.26, 2.05, t0 + 0.05, -0.26, 1.95, t0 - 0.28, -0.26, 1.85, t0 + 0.05], 3));
    fl.computeVertexNormals();
    addGeo(K.body, flag, '#ff7a12');
    addGeo(K.body, fl, '#ff7a12');
  } else {
    // Rückenlehne, Haltegriffe, Gepäckbox mit Rücklichtern
    K.shell([{ z: -1.62, y0: 0.9, y1: 1.32, wb: 0.2, wt: 0.17, e: 4 }, { z: -1.5, y0: 0.92, y1: 1.3, wb: 0.21, wt: 0.18, e: 4 }], (x, y, z, s) => (s > -0.2 && z > -1.55 ? SEAT : '#2a2c31'), 16);
    for (const s of [-1, 1]) K.path([[s * 0.3, 0.86, -0.98], [s * 0.33, 0.96, -1.08], [s * 0.33, 0.96, -1.4], [s * 0.29, 0.88, -1.5]], 0.016, BLK);
    K.shell([{ z: t0 - 0.02, y0: 0.52, y1: 0.86, wb: 0.29, wt: 0.27, e: 5 }, { z: t0 + 0.34, y0: 0.52, y1: 0.88, wb: 0.3, wt: 0.28, e: 5 }], (x, y, z, s) => (s > 0.55 ? color : BLK), 16);
    K.box(0.62, 0.03, 0.38, '#c9ced4', 0, 0.87, t0 + 0.16, null, 'metal');
    for (const s of [-1, 1]) K.box(0.12, 0.05, 0.02, '#d4141a', s * 0.2, 0.74, t0 - 0.03, null, 'light');
  }
  K.addTo(tilt);

  // ---- Kufen (je eine Gruppe, dreht sich um den Achsschenkel)
  const SK = new Kit();
  SK.shell([
    { z: -0.66, y0: 0, y1: 0.04, wb: 0.05, wt: 0.045 }, { z: -0.58, y0: 0, y1: 0.06, wb: 0.075, wt: 0.07 },
    { z: 0.36, y0: 0, y1: 0.065, wb: 0.08, wt: 0.072 }, { z: 0.52, y0: 0.02, y1: 0.09, wb: 0.078, wt: 0.07 },
    { z: 0.64, y0: 0.07, y1: 0.14, wb: 0.072, wt: 0.064 }, { z: 0.73, y0: 0.15, y1: 0.22, wb: 0.062, wt: 0.055 },
    { z: 0.78, y0: 0.23, y1: 0.29, wb: 0.05, wt: 0.045 }, { z: 0.8, y0: 0.29, y1: 0.32, wb: 0.04, wt: 0.035 },
  ].map((S) => ({ ...S, e: 6 })), (x, y, z, s) => (s > 0.55 ? (sport ? color : '#2c2e33') : BLK), 10);
  SK.box(0.02, 0.02, 1.0, METAL, 0, -0.005, -0.1); // Stahlkufe
  SK.box(0.1, 0.05, 0.22, BLK, 0, 0.085, 0);
  SK.box(0.07, 0.38, 0.08, GREY, 0, 0.27, 0); // Achsschenkel
  SK.box(0.08, 0.04, 0.09, color, 0, 0.46, 0);
  SK.path([[0.045, 0.07, 0.36], [0.045, 0.27, 0.58], [-0.045, 0.27, 0.58], [-0.045, 0.07, 0.36]], 0.012, BLK);
  const skis = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(s * X, 0, 1.06);
    SK.addTo(g);
    tilt.add(g);
    skis.push(g);
  }

  // ---- Lenker (dreht sich mit)
  const bar = new THREE.Group();
  bar.position.set(0, 0.8, 0.32);
  bar.rotation.x = -0.3;
  const BK = new Kit();
  BK.box(0.06, 0.26, 0.06, GREY, 0, 0.13, 0);
  BK.box(0.12, 0.06, 0.09, mtn ? '#2c2e33' : color, 0, 0.23, -0.03);
  BK.path([[-0.37, 0.25, -0.05], [-0.18, 0.245, -0.04], [0.18, 0.245, -0.04], [0.37, 0.25, -0.05]], 0.017, METAL, 8);
  for (const s of [-1, 1]) {
    BK.cyl(0.027, 0.13, BLK, s * 0.32, 0.25, -0.05, 'x', 10);
    BK.cyl(0.02, 0.02, METAL, s * 0.395, 0.25, -0.05, 'x', 8);
    // Handschützer
    BK.box(0.16, 0.1, 0.018, mtn ? '#2c2e33' : color, s * 0.335, 0.265, 0.055, [-0.15, s * 0.35, 0]);
    BK.box(0.018, 0.07, 0.09, BLK, s * 0.405, 0.255, 0.0);
    BK.rod([s * 0.27, 0.26, 0.08], [s * 0.12, 0.245, 0.0], 0.009, BLK);
  }
  BK.box(0.12, 0.012, 0.02, METAL, 0.27, 0.24, 0.02, [0, 0.3, 0]); // Bremshebel
  BK.box(0.03, 0.05, 0.012, BLK, -0.24, 0.26, 0.0); // Daumengas
  if (mtn) {
    BK.rod([0, 0.25, -0.04], [0, 0.44, -0.02], 0.014, METAL, 6);
    BK.cyl(0.022, 0.12, BLK, 0, 0.45, -0.02, 'x', 8);
  }
  BK.addTo(bar);
  tilt.add(bar);

  return {
    root, tilt, track, skis, bar,
    // Sitzposition (Hüfte) und Griffe für die Figur
    seat: { y: 0.84, z: -0.5 },
    dims: { ...V.dims },
  };
}

// ================================================================ Pistenraupe

/**
 * Pistenraupe (≈ 8,4 m mit Schild): Kabine mit Rundumverglasung, je zwei breite Ketten pro Seite
 * mit Laufrädern und Antriebsrad, Motorhaube mit Lüftungsgittern, Seilwinde hinter der Kabine
 * (Ausleger in Ruhestellung nach vorne über die Kabine gelegt, ohne Funktion), Schild vorne
 * (eigene Gruppe – lässt sich später heben/senken), Fräse und Finisher hinten.
 */
export function buildGroomer() {
  const RED = '#c8202a';
  const REDD = '#9e1820';
  const DARK = '#1d1e21';
  const BLK = '#2a2c30';
  const GREY = '#5f656c';
  const STEEL = '#8a9097';
  const ALU = '#c9ccd0';
  const WHITE = '#eeeeea';
  const YEL = '#f2c12e';
  const RUB = '#141517';
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);
  const K = new Kit();

  // ---- Wanne zwischen den Ketten, Deck, Front mit Scheinwerfern
  K.box(2.3, 0.44, 4.4, DARK, 0, 0.54, 0);
  K.box(2.42, 0.34, 4.5, RED, 0, 0.91, 0);
  K.box(2.5, 0.05, 4.55, BLK, 0, 1.1, 0);
  K.box(2.3, 0.08, 0.6, '#3a3d42', 0, 1.15, 2.0); // Riffelblech vor der Kabine
  K.box(2.3, 0.6, 0.12, RED, 0, 0.84, 2.3, [-0.5, 0, 0]); // schräge Front
  K.box(2.4, 0.18, 0.22, BLK, 0, 0.42, 2.35); // Stoßfänger
  K.box(0.3, 0.12, 0.12, YEL, 0, 0.42, 2.5); // Abschlepphaken
  for (const s of [-1, 1]) {
    K.box(0.34, 0.16, 0.08, BLK, s * 0.72, 0.9, 2.33, [-0.5, 0, 0]);
    K.box(0.28, 0.11, 0.04, '#fff6d6', s * 0.72, 0.905, 2.37, [-0.5, 0, 0], 'light');
    K.box(0.12, 0.08, 0.04, '#ff9a1a', s * 1.02, 0.9, 2.35, [-0.5, 0, 0], 'light');
  }
  // weiße Zierlinie an der Wanne
  for (const s of [-1, 1]) K.box(0.012, 0.07, 4.3, WHITE, s * 1.215, 0.98, 0);

  // ---- Laufwerk: Laufräder (je zwei Reifen mit Alufelge), Leitrad vorne, Antriebsrad hinten
  for (const s of [-1, 1]) {
    const xc = s * 1.75;
    for (const z of [-1.15, -0.4, 0.35, 1.1]) {
      for (const off of [-0.27, 0.27]) K.cyl(0.33, 0.36, RUB, xc + off, 0.4, z, 'x', 16);
      K.cyl(0.2, 0.03, ALU, xc + s * 0.46, 0.4, z, 'x', 14, 'metal');
      K.cyl(0.07, 0.06, STEEL, xc + s * 0.48, 0.4, z, 'x', 8, 'metal');
      K.cyl(0.07, 0.5, DARK, s * 1.3, 0.45, z, 'x', 8); // Achse zur Wanne
    }
    // Leitrad vorne
    for (const off of [-0.27, 0.27]) K.cyl(0.42, 0.36, RUB, xc + off, 0.5, 2.1, 'x', 18);
    K.cyl(0.27, 0.03, ALU, xc + s * 0.46, 0.5, 2.1, 'x', 16, 'metal');
    K.cyl(0.09, 0.06, STEEL, xc + s * 0.48, 0.5, 2.1, 'x', 8, 'metal');
    // Antriebsrad hinten mit Zähnen
    for (const off of [-0.27, 0.27]) {
      K.cyl(0.38, 0.1, STEEL, xc + off, 0.5, -2.1, 'x', 18, 'metal');
      for (let k = 0; k < 12; k++) {
        const a = (k / 12) * Math.PI * 2;
        K.box(0.1, 0.09, 0.08, STEEL, xc + off, 0.5 + Math.sin(a) * 0.41, -2.1 + Math.cos(a) * 0.41, [a, 0, 0], 'metal');
      }
    }
    K.cyl(0.24, 1.05, DARK, xc, 0.5, -2.1, 'x', 14);
    K.cyl(0.24, 0.6, DARK, s * 1.35, 0.5, -2.1, 'x', 12); // Getriebe
  }

  // ---- Motorhaube hinter der Kabine (abgerundet), Gitter, Auspuff, Ansaugrohr, Haltegriffe
  K.shell([
    { z: -2.32, y0: 1.08, y1: 1.98, wb: 1.18, wt: 1.04, e: 6 },
    { z: -2.2, y0: 1.08, y1: 2.02, wb: 1.2, wt: 1.08, e: 6 },
    { z: -0.32, y0: 1.08, y1: 2.02, wb: 1.2, wt: 1.08, e: 6 },
  ], (x, y, z, s) => (s < -0.6 ? BLK : RED), 24);
  for (const s of [-1, 1]) {
    K.box(0.02, 0.07, 1.9, WHITE, s * 1.205, 1.32, -1.27); // Zierlinie
    K.box(0.03, 0.42, 0.95, DARK, s * 1.2, 1.66, -1.45); // Lüftungsgitter
    for (let k = 0; k < 6; k++) K.box(0.04, 0.025, 0.9, GREY, s * 1.215, 1.5 + k * 0.065, -1.45, [0, 0, s * 0.5]);
    // gelbe Haltegriffe oben
    K.path([[s * 0.95, 2.02, -1.95], [s * 0.95, 2.14, -1.85], [s * 0.95, 2.14, -0.95], [s * 0.95, 2.02, -0.85]], 0.022, YEL);
  }
  // Kühlergitter hinten, Rück- und Arbeitslichter
  K.box(1.5, 0.55, 0.03, DARK, 0, 1.58, -2.335);
  for (let k = 0; k < 7; k++) K.box(1.42, 0.022, 0.04, GREY, 0, 1.36 + k * 0.075, -2.345);
  for (const s of [-1, 1]) {
    K.box(0.22, 0.12, 0.04, BLK, s * 0.95, 1.5, -2.33);
    K.box(0.18, 0.08, 0.02, '#d4141a', s * 0.95, 1.5, -2.35, null, 'light');
    K.box(0.1, 0.06, 0.02, '#ff9a1a', s * 0.95, 1.38, -2.345, null, 'light');
  }
  // Auspuff mit Hitzeschild und Regenklappe
  K.cyl(0.07, 0.9, STEEL, 0.95, 2.4, -2.17, 'y', 10, 'metal');
  K.cyl(0.1, 0.4, GREY, 0.95, 2.2, -2.17, 'y', 10);
  K.box(0.16, 0.02, 0.16, DARK, 0.95, 2.86, -2.15, [-0.35, 0, 0]);
  // Ansaugrohr mit Pilzkopf
  K.cyl(0.1, 0.8, BLK, -1.0, 2.35, -0.55, 'y', 10);
  K.cyl(0.17, 0.12, BLK, -1.0, 2.79, -0.55, 'y', 12);

  // ---- Kabine: Brüstung, Säulen, Rahmen, Dach mit Lichtleiste, Rundumleuchten, Spiegel, Türgriff
  const cab = { x0: -1.08, x1: 1.08, z0: -0.25, z1: 1.75, y0: 1.32, y1: 2.85 };
  K.box(2.2, 0.4, 2.05, RED, 0, 1.26, 0.75);
  K.box(2.22, 0.04, 2.07, DARK, 0, 1.47, 0.75);
  for (const sx of [-1, 1]) {
    // A-Säule (schräg), B-Säule (Türrahmen), C-Säule
    K.rod([sx * 1.06, 1.47, 1.8], [sx * 1.04, 2.78, 1.62], 0.045, DARK, 6);
    K.box(0.08, 1.33, 0.08, DARK, sx * 1.06, 2.13, 0.55);
    K.box(0.08, 1.33, 0.08, DARK, sx * 1.06, 2.13, -0.22);
    K.box(0.06, 0.06, 2.0, DARK, sx * 1.06, 2.77, 0.72);
  }
  K.box(2.12, 0.06, 0.06, DARK, 0, 2.78, 1.62);
  K.box(2.12, 0.06, 0.06, DARK, 0, 2.78, -0.24);
  K.box(2.12, 0.05, 0.05, DARK, 0, 1.49, 1.8);
  // Türe links (Rahmen, Griff), Trittstufe und Haltegriff
  K.box(0.05, 0.05, 0.75, DARK, 1.07, 2.1, 0.17);
  K.box(0.03, 0.03, 0.14, ALU, 1.1, 1.75, -0.08, null, 'metal');
  K.box(0.5, 0.04, 0.4, '#3a3d42', 1.4, 1.12, 0.1);
  K.path([[1.12, 1.55, -0.32], [1.16, 1.6, -0.36], [1.16, 2.5, -0.36], [1.12, 2.55, -0.32]], 0.02, YEL);
  // Dach (weiß, mit Sonnenblende), Lichtleiste, Rundumleuchten, Antenne
  K.shell([
    { z: -0.4, y0: 2.8, y1: 2.94, wb: 1.12, wt: 1.04, e: 5 },
    { z: -0.3, y0: 2.8, y1: 2.97, wb: 1.15, wt: 1.08, e: 5 },
    { z: 1.75, y0: 2.8, y1: 2.97, wb: 1.15, wt: 1.08, e: 5 },
    { z: 1.9, y0: 2.82, y1: 2.93, wb: 1.1, wt: 1.0, e: 5 },
  ], WHITE, 20);
  K.box(2.0, 0.04, 0.2, DARK, 0, 2.8, 1.88); // Sonnenblende
  K.box(1.8, 0.1, 0.16, BLK, 0, 3.02, 1.74);
  for (const x of [-0.75, -0.45, -0.15, 0.15, 0.45, 0.75]) K.box(0.2, 0.07, 0.02, '#fff6d6', x, 3.02, 1.825, null, 'light');
  for (const s of [-1, 1]) {
    K.box(0.22, 0.09, 0.1, BLK, s * 0.62, 3.01, -0.36);
    K.box(0.18, 0.06, 0.02, '#fff6d6', s * 0.62, 3.01, -0.415, null, 'light');
    K.cyl(0.11, 0.05, BLK, s * 0.85, 2.995, 0.1, 'y', 12);
    K.cyl(0.085, 0.13, '#ff8a00', s * 0.85, 3.08, 0.1, 'y', 12, 'light');
    // Spiegel
    K.rod([s * 1.08, 2.45, 1.6], [s * 1.38, 2.42, 1.7], 0.022, DARK);
    K.box(0.07, 0.32, 0.18, BLK, s * 1.42, 2.36, 1.7);
    K.box(0.01, 0.28, 0.15, '#9fb3c2', s * 1.385, 2.36, 1.7, null, 'metal');
  }
  K.rod([-0.4, 2.97, -0.05], [-0.42, 3.55, -0.1], 0.008, DARK);
  // Scheibenwischer
  for (const x of [-0.45, 0.45]) K.rod([x, 1.55, 1.79], [x + 0.12, 2.25, 1.705], 0.012, DARK);

  // ---- Innenraum: Sitz mit Armlehnen und Joystick, Lenkrad, Armaturen mit Bildschirmen
  K.shell([{ z: 0.15, y0: 1.72, y1: 1.88, wb: 0.32, wt: 0.3, e: 4 }, { z: 0.72, y0: 1.72, y1: 1.88, wb: 0.32, wt: 0.3, e: 4 }], '#2a2c31', 12);
  K.box(0.6, 0.75, 0.13, '#2a2c31', 0, 2.25, 0.1, [-0.15, 0, 0]);
  K.box(0.4, 0.2, 0.1, '#2a2c31', 0, 2.72, 0.04, [-0.15, 0, 0]);
  for (const s of [-1, 1]) K.box(0.1, 0.08, 0.45, '#3a3d42', s * 0.38, 2.02, 0.45);
  K.cyl(0.03, 0.18, DARK, -0.38, 2.14, 0.6, 'y', 8);
  K.box(1.9, 0.38, 0.3, '#2e3035', 0, 1.9, 1.55);
  K.box(1.9, 0.06, 0.38, DARK, 0, 2.1, 1.52);
  K.box(0.3, 0.2, 0.02, '#3d7fb0', 0.35, 2.02, 1.38, [-0.4, 0, 0], 'light');
  K.box(0.22, 0.16, 0.02, '#3d9a6a', -0.35, 2.0, 1.38, [-0.4, 0, 0], 'light');
  K.rod([0, 1.9, 1.42], [0, 2.08, 1.1], 0.035, DARK);
  K.geo(new THREE.TorusGeometry(0.19, 0.02, 6, 16), BLK, 0, 2.1, 1.08, [-0.9, 0, 0]);

  // ---- Seilwinde hinter der Kabine: Drehkranz, Trommel mit Seil, Ausleger nach vorne über die Kabine
  K.cyl(0.72, 0.16, DARK, 0, 2.1, -1.35, 'y', 20);
  K.box(1.5, 0.24, 1.4, RED, 0, 2.3, -1.35);
  for (const s of [-1, 1]) {
    K.box(0.08, 0.95, 1.05, RED, s * 0.62, 2.82, -1.4);
    K.cyl(0.12, 0.06, STEEL, s * 0.67, 2.85, -1.45, 'x', 10, 'metal');
    K.cyl(0.5, 0.06, REDD, s * 0.53, 2.85, -1.45, 'x', 20);
  }
  K.cyl(0.42, 1.0, '#3c3f44', 0, 2.85, -1.45, 'x', 20); // aufgewickeltes Seil
  for (let k = -4; k <= 4; k++) K.cyl(0.425, 0.012, '#2a2c2f', k * 0.11, 2.85, -1.45, 'x', 20);
  // Lagerbock des Auslegers auf einer Traverse zwischen den Seitenschilden
  K.box(1.3, 0.2, 0.22, RED, 0, 3.18, -0.98);
  K.box(0.5, 0.22, 0.42, RED, 0, 3.12, -0.98);
  // Ausleger: Kastenprofil, verjüngt, rot mit Warnstreifen an der Spitze
  const P0 = [0, 3.28, -0.95];
  const P1 = [0, 3.68, 3.25];
  const L = Math.hypot(P1[1] - P0[1], P1[2] - P0[2]);
  const pitch = Math.atan2(P1[1] - P0[1], P1[2] - P0[2]);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const boomXf = ([x, y, z]) => [x + P0[0], P0[1] + y * cp + z * sp, P0[2] - y * sp + z * cp];
  const bh = (d) => 0.2 - 0.08 * Math.min(1, Math.max(0, d / L)); // halbe Höhe
  const bw = (d) => 0.17 - 0.06 * Math.min(1, Math.max(0, d / L)); // halbe Breite
  const ds = [-0.15, 0.5, L * 0.5, L - 0.62, L - 0.5, L - 0.38, L - 0.26, L - 0.14, L - 0.05];
  K.shell(ds.map((d) => ({ z: d, y0: -bh(d), y1: bh(d), wb: bw(d), wt: bw(d), e: 10 })), (x, y, z) => {
    const d = (z - P0[2]) * cp + (y - P0[1]) * sp; // Abstand entlang des Auslegers
    if (d > L - 0.5) return Math.floor((d - (L - 0.5)) / 0.12) % 2 ? DARK : YEL;
    return RED;
  }, 16, [true, true], 'body', boomXf);
  // Fachwerk-Verstärkungen seitlich
  for (const s of [-1, 1]) {
    for (let k = 0; k < 6; k++) {
      const d0 = 0.3 + k * 0.55;
      K.rod(boomXf([s * (bw(d0) + 0.01), -bh(d0) + 0.05, d0]), boomXf([s * (bw(d0 + 0.25) + 0.01), bh(d0 + 0.25) - 0.05, d0 + 0.25]), 0.018, REDD, 4);
    }
    // Rollenkopf: Seitenwangen an der Spitze
    K.box(0.04, 0.42, 0.44, RED, s * 0.1, P1[1], P1[2] - 0.02, [-pitch, 0, 0]);
  }
  // Seilrollen an der Spitze und hinten über dem Lagerbock
  K.cyl(0.17, 0.12, STEEL, P1[0], P1[1], P1[2], 'x', 16, 'metal');
  const R0 = boomXf([0, bh(0) + 0.12, -0.05]);
  K.cyl(0.11, 0.1, STEEL, 0, R0[1], R0[2], 'x', 14, 'metal');
  for (const s of [-1, 1]) K.box(0.03, 0.2, 0.2, RED, s * 0.07, R0[1] - 0.07, R0[2], [-pitch, 0, 0]);
  // Seil: von der Trommel über die Rolle, den Ausleger entlang, über die Spitze und herab zum Haken
  const top = (d) => boomXf([0, bh(d) + 0.025, d]);
  K.path([[0, 3.27, -1.45], [0, R0[1] + 0.05, R0[2] - 0.09], [0, R0[1] + 0.11, R0[2]], top(0.4), top(L - 0.3), [0, P1[1] + 0.17, P1[2]]], 0.02, '#2b2b2b', 5);
  K.rod([0, P1[1] - 0.05, P1[2] + 0.16], [0, P1[1] - 0.66, P1[2] + 0.2], 0.02, '#2b2b2b', 5);
  K.box(0.14, 0.18, 0.12, YEL, 0, P1[1] - 0.74, P1[2] + 0.2);
  K.geo(new THREE.TorusGeometry(0.07, 0.022, 6, 10, Math.PI * 1.4), YEL, 0, P1[1] - 0.88, P1[2] + 0.2, [0, Math.PI / 2, 2.2]);
  // Auflage auf dem Kabinendach (der Ausleger liegt in Ruhestellung darauf)
  const zr = 1.45;
  const dr = (zr - P0[2]) / cp;
  const yb = P0[1] + Math.tan(pitch) * (zr - P0[2]) - bh(dr) / cp;
  for (const s of [-1, 1]) K.rod([s * 0.42, 2.96, zr], [s * 0.2, yb - 0.04, zr], 0.035, DARK, 6);
  K.box(0.5, 0.05, 0.16, DARK, 0, yb - 0.045, zr);
  K.box(0.32, 0.03, 0.14, RUB, 0, yb - 0.01, zr);
  for (const s of [-1, 1]) K.box(0.04, 0.2, 0.14, DARK, s * (bw(dr) + 0.04), yb + 0.08, zr, [0, 0, s * 0.25]);

  // ---- Schubrahmen und Hydraulik für das Schild
  for (const s of [-0.85, 0.85]) K.rod([s, 0.72, 2.05], [s, 0.45, 3.05], 0.11, '#4a4f55', 6);
  for (const s of [-0.45, 0.45]) {
    K.rod([s, 1.15, 2.2], [s, 0.95, 2.6], 0.07, RED, 8);
    K.rod([s, 0.95, 2.6], [s, 0.72, 3.0], 0.035, ALU, 8, 'metal');
  }

  // ---- Fräse und Finisher hinten
  for (const s of [-0.6, 0.6]) K.rod([s, 0.8, -2.3], [s * 0.7, 0.72, -2.8], 0.1, '#4a4f55', 6);
  K.rod([0, 1.3, -2.32], [0, 1.05, -2.65], 0.07, RED, 8);
  K.rod([0, 1.05, -2.65], [0, 0.82, -2.85], 0.035, ALU, 8, 'metal');
  // Fräsenhaube (Profil quer zur Fahrtrichtung)
  const tillerRings = [];
  const tillerProf = [[0.12, -2.62], [0.55, -2.65], [0.78, -2.85], [0.74, -3.15], [0.45, -3.38], [0.18, -3.4], [0.2, -3.2], [0.48, -3.15], [0.58, -2.9], [0.45, -2.78], [0.15, -2.78]];
  for (const x of [-2.25, -1.2, 1.2, 2.25]) tillerRings.push(tillerProf.map(([y, z]) => [x, y, z]));
  loftRings(tillerRings, () => RED, K.body, null);
  for (const x of [-2.25, 2.25]) cap(tillerRings[x < 0 ? 0 : 3], DARK, K.body, [x, 0, 0]);
  K.box(4.5, 0.05, 0.1, WHITE, 0, 0.62, -3.29, [-0.9, 0, 0]);
  // Finisher: Gummimatte mit Kamm
  K.box(4.4, 0.03, 0.75, RUB, 0, 0.12, -3.72, [-0.28, 0, 0]);
  for (let k = 0; k < 40; k++) K.box(0.05, 0.03, 0.12, '#2e3034', -2.15 + k * 0.11, 0.025, -4.12);
  for (const s of [-1, 1]) K.rod([s * 1.6, 0.45, -3.35], [s * 1.6, 0.2, -3.75], 0.03, STEEL, 6, 'metal');
  K.addTo(tilt);

  // ---- Kabinenglas (leicht durchsichtig: die Figur sitzt sichtbar darin)
  const gl = makeSink();
  const quad = (a, b, c, d) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3));
    g.computeVertexNormals();
    addGeo(gl, g, '#ffffff');
  };
  quad([-1.03, 1.5, 1.79], [1.03, 1.5, 1.79], [1.01, 2.76, 1.63], [-1.01, 2.76, 1.63]); // Front (schräg)
  quad([-1.03, 1.5, -0.23], [1.03, 1.5, -0.23], [1.03, 2.76, -0.23], [-1.03, 2.76, -0.23]);
  for (const s of [-1, 1]) quad([s * 1.06, 1.5, -0.2], [s * 1.06, 1.5, 1.78], [s * 1.06, 2.76, 1.62], [s * 1.06, 2.76, -0.2]);
  const glass = new THREE.Mesh(sinkGeometry(gl), cabGlassMat);
  glass.renderOrder = 2;
  tilt.add(glass);

  // ---- Ketten: je Seite zwei Bänder nebeneinander (laufen; links und rechts getrennt fürs Drehen auf der Stelle)
  const tracks = [];
  for (const s of [-1, 1]) {
    const parts = [];
    for (const off of [-0.27, 0.27]) parts.push(beltGeo(0.5, 0.47, -2.1, 2.1, 0.5, 0.36, s * 1.75 + off).geo);
    const g = new THREE.BufferGeometry();
    const merged = parts.reduce((acc, p) => {
      for (const k of ['position', 'normal', 'uv']) acc[k].push(...p.attributes[k].array);
      return acc;
    }, { position: [], normal: [], uv: [] });
    g.setAttribute('position', new THREE.Float32BufferAttribute(merged.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(merged.normal, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(merged.uv, 2));
    const m = new THREE.Mesh(g, trackMaterial('groomer'));
    m.userData.pitch = 0.36;
    m.castShadow = true;
    tilt.add(m);
    tracks.push(m);
  }

  // ---- Räumschild: eigene Gruppe am vorderen Drehpunkt – lässt sich später heben/senken/schwenken.
  // Mittelteil gerade, Seitenflügel nach vorne angewinkelt (12-Wege-Schild), gewölbt, Schneidkante.
  const blade = new THREE.Group();
  blade.position.set(0, 0.55, 3.2);
  const BK = new Kit();
  const prof = [[0.71, 0.16], [0.65, 0.04], [0.35, -0.04], [-0.05, -0.02], [-0.35, 0.06], [-0.47, 0.14], [-0.47, 0.06], [-0.35, -0.03], [-0.05, -0.09], [0.35, -0.11], [0.65, -0.03], [0.69, 0.1]];
  const bladeRings = [];
  for (const [x, dz] of [[-2.42, 0.38], [-1.45, 0], [1.45, 0], [2.42, 0.38]]) bladeRings.push(prof.map(([y, z]) => [x, y, z + dz]));
  loftRings(bladeRings, (i, j) => (j < 5 ? '#d9dcdf' : RED), BK.body, null);
  cap(bladeRings[0], RED, BK.body, [-1, 0, 0]);
  cap(bladeRings[3], RED, BK.body, [1, 0, 0]);
  // Schneidkante, Gummilippe oben
  BK.box(2.9, 0.07, 0.06, STEEL, 0, -0.45, 0.12);
  BK.box(2.9, 0.05, 0.08, RUB, 0, 0.72, 0.14);
  for (const s of [-1, 1]) {
    const wa = Math.atan2(0.38, 0.97);
    BK.box(1.0, 0.07, 0.06, STEEL, s * 1.93, -0.45, 0.31, [0, -s * wa, 0]);
    BK.box(1.0, 0.05, 0.08, RUB, s * 1.93, 0.72, 0.33, [0, -s * wa, 0]);
    // Seitenbleche mit Reflektor, Markierungsstab
    BK.box(0.06, 1.2, 0.36, WHITE, s * 2.45, 0.12, 0.48, [0.1, 0, 0]);
    BK.box(0.07, 0.12, 0.12, '#e0242a', s * 2.47, 0.45, 0.5);
    for (let k = 0; k < 6; k++) BK.box(0.04, 0.14, 0.04, k % 2 ? WHITE : '#ff6a00', s * 2.42, 0.79 + k * 0.14, 0.35);
    // Gelenk und Schwenkzylinder des Flügels
    BK.cyl(0.07, 1.0, STEEL, s * 1.45, 0.12, -0.12, 'y', 10);
    BK.rod([s * 0.9, 0.05, -0.3], [s * 1.9, 0.05, 0.06], 0.05, RED, 8);
  }
  BK.box(2.0, 0.3, 0.3, DARK, 0, 0.05, -0.25); // Rahmen hinten
  BK.box(0.4, 0.8, 0.3, DARK, 0, 0.1, -0.3);
  BK.addTo(blade);
  tilt.add(blade);

  return {
    root, tilt, tracks, blade,
    seat: { y: cab.y0 + 0.55, z: 0.42 },
    dims: { hl: 4.15, hw: 2.45, h: 3.8 },
  };
}
