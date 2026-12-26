import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { paint } from './geom.js';

// Einrichtung der Werkstatt-Hallen (halls.js): Werkzeugwagen, Werkbank, Reifen, Motor, Kompressor …
// Alles sitzt an einem kleinen Bezugspunkt (Mitte am Boden, Drehung), damit man es frei hinstellen kann.

const H2 = Math.PI / 2;

/** Bezugspunkt: Teile in eigenen Koordinaten (Vorderseite +z) an die Stelle x, z (Höhe y) gedreht setzen. */
export function spot(F, x, z, ry = 0, y = 0) {
  const M = F.M;
  const add = (g, mat) => F.geo((g.index ? g.toNonIndexed() : g).rotateY(ry).translate(x, y, z), mat);
  const P = {
    M,
    geo: add,
    box: (lx, ly, lz, sx, sy, sz, c, mat = M.int, rx = 0, rz = 0, r2 = 0) => {
      const g = paint(new THREE.BoxGeometry(sx, sy, sz), c);
      if (rx) g.rotateX(rx);
      if (rz) g.rotateZ(rz);
      if (r2) g.rotateY(r2);
      add(g.translate(lx, ly + sy / 2, lz), mat);
    },
    /** Kasten mit runden Kanten */
    round: (lx, ly, lz, sx, sy, sz, c, mat = M.gloss, r = 0.03, r2 = 0) => {
      const g = paint(new RoundedBoxGeometry(sx, sy, sz, 1, Math.min(r, sx / 2.1, sy / 2.1, sz / 2.1)), c);
      if (r2) g.rotateY(r2);
      add(g.translate(lx, ly + sy / 2, lz), mat);
    },
    cyl: (lx, ly, lz, rt, rb, h, seg, c, mat = M.int, open = false) => add(paint(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), c).translate(lx, ly + h / 2, lz), mat),
    /** liegender Zylinder: axis 'x' oder 'z', Mitte (lx, ly, lz) */
    rod: (lx, ly, lz, r, len, axis, c, mat = M.steel, seg = 8, r2 = r) => {
      const g = paint(new THREE.CylinderGeometry(r2, r, len, seg), c);
      if (axis === 'x') g.rotateZ(H2);
      else if (axis === 'z') g.rotateX(H2);
      add(g.translate(lx, ly, lz), mat);
    },
    /** Stab von a nach b */
    bar: (a, b, r, c, mat = M.steel, seg = 6) => {
      const A = new THREE.Vector3(...a);
      const d = new THREE.Vector3(...b).sub(A);
      const L = d.length();
      const g = paint(new THREE.CylinderGeometry(r, r, L, seg), c).translate(0, L / 2, 0);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(L)));
      add(g.translate(A.x, A.y, A.z), mat);
    },
    ball: (lx, ly, lz, r, c, mat = M.gloss, sx = 1, sy = 1, sz = 1, n = 10) => add(paint(new THREE.SphereGeometry(r, n, Math.max(5, n >> 1)), c).scale(sx, sy, sz).translate(lx, ly, lz), mat),
    ring: (lx, ly, lz, r, t, c, mat = M.gloss, axis = 'y', seg = 18, arc = Math.PI * 2) => {
      const g = paint(new THREE.TorusGeometry(r, t, 6, seg, arc), c);
      if (axis === 'y') g.rotateX(H2);
      else if (axis === 'x') g.rotateY(H2);
      add(g.translate(lx, ly, lz), mat);
    },
    /** Schlauch oder Kabel durch Punkte */
    hose: (pts, r, c, mat = M.gloss, seg = 20) => add(paint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), seg, r, 5), c), mat),
    /** Bildausschnitt [x, y, w, h] (0..1, von oben links) aus einer Sammeltextur; Blick nach +z (ry dreht) */
    decal: (mat, r, lx, ly, lz, w, h, r2 = 0, rx = 0) => {
      const g = new THREE.PlaneGeometry(w, h).toNonIndexed();
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, r[0] + uv.getX(i) * r[2], 1 - r[1] - r[3] + uv.getY(i) * r[3]);
      if (rx) g.rotateX(rx);
      if (r2) g.rotateY(r2);
      add(g.translate(lx, ly, lz), mat);
    },
    /** gleiche Hilfen, um einen weiteren Punkt gedreht */
    at: (lx, lz, r = 0, ly = 0) => {
      const c = Math.cos(ry);
      const s = Math.sin(ry);
      return spot(F, x + lx * c + lz * s, z - lx * s + lz * c, ry + r, y + ly);
    },
  };
  return P;
}

// ---------------------------------------------------------------- Räder

const TIRE = [[0.66, -0.42], [0.72, -0.5], [0.9, -0.5], [0.98, -0.42], [1, -0.3], [1, 0.3], [0.98, 0.42], [0.9, 0.5], [0.72, 0.5], [0.66, 0.42]];
/** Reifen, liegend (Achse y), Mitte am Ursprung. */
export function tireGeo(r = 0.34, w = 0.24, seg = 18) {
  return new THREE.LatheGeometry(TIRE.map(([a, b]) => new THREE.Vector2(a * r, b * w)), seg);
}

/** Felge, Achse z, Vorderseite +z. kind: 0 fünf Speichen, 1 viele Speichen, 2 Tiefbett, 3 Y-Speichen */
export function rim(P, lx, ly, lz, r, kind, c, lip = '#d9dce0') {
  const M = P.M;
  P.geo(paint(new THREE.CylinderGeometry(r, r * 0.94, 0.16, 22, 1, true).rotateX(H2), '#2a2c30').translate(lx, ly, lz), M.steel);
  P.ring(lx, ly, lz + 0.08, r * 0.985, 0.012, lip, M.steel, 'z', 26);
  P.geo(paint(new THREE.CircleGeometry(r * 0.96, 18), '#141518').translate(lx, ly, lz - 0.05), M.int);
  P.rod(lx, ly, lz + 0.03, r * 0.17, 0.08, 'z', c, M.steel, 12, r * 0.2);
  const n = [5, 14, 10, 5][kind];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + 0.3;
    const put = (g) => P.geo(paint(g, c).rotateZ(a).translate(lx, ly, lz), M.steel);
    if (kind === 3) {
      put(new THREE.BoxGeometry(r * 0.13, r * 0.52, 0.045).translate(0, r * 0.38, 0.045));
      for (const s of [1, -1]) put(new THREE.BoxGeometry(r * 0.09, r * 0.42, 0.04).translate(0, r * 0.2, 0).rotateZ(-s * 0.42).translate(0, r * 0.56, 0.05));
    } else {
      const w = [0.24, 0.07, 0.1][kind];
      const z = kind === 2 ? 0.0 : 0.045;
      put(new THREE.BoxGeometry(r * w, r * 0.84, 0.04).rotateX(kind === 0 ? -0.05 : 0).translate(0, r * 0.53, z));
    }
  }
}

/** Stapel liegender Reifen. */
export function tireStack(P, lx, lz, n, r = 0.34) {
  for (let k = 0; k < n; k++) P.geo(paint(tireGeo(r, 0.23, 18), '#17181a').rotateY(k).translate(lx + ((k * 37) % 5 - 2) * 0.008, 0.12 + k * 0.225, lz + ((k * 23) % 5 - 2) * 0.008), P.M.int);
}

/** Reifenregal (Rohr), Vorderseite +z: rows Etagen, n Reifen nebeneinander. */
export function tireRack(P, len, rows, n, frameC, withRims = false) {
  const h = 0.25 + rows * 0.78;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * len / 2, 0, sz * 0.24, 0.05, h, 0.05, frameC, P.M.gloss);
  for (let r = 0; r < rows; r++) {
    const y = 0.28 + r * 0.78;
    for (const sz of [-0.17, 0.17]) P.rod(0, y, sz, 0.022, len, 'x', frameC, P.M.gloss);
    for (let i = 0; i < n; i++) {
      const x = -len / 2 + (len / n) * (i + 0.5);
      P.geo(paint(tireGeo(0.33, 0.24, 20).rotateX(H2), '#17181a').translate(x, y + 0.31, 0), P.M.int);
      if (withRims && (i + r) % 3 !== 1) rim(P, x, y + 0.31, 0.02, 0.225, (i + r) % 4, ['#c9ccd1', '#2d2f33', '#b08d4a'][(i * 2 + r) % 3]);
    }
  }
}

// ---------------------------------------------------------------- Werkzeug

/** Schraubenschlüssel (flach, Griff nach unten), hängt an einer Wand mit Blick +z. */
export function wrench(P, lx, ly, lz, L, c = '#c3c8ce', rz = 0) {
  const t = 0.012;
  const put = (g) => P.geo(paint(g, c).rotateZ(rz).translate(lx, ly, lz), P.M.steel);
  put(new THREE.BoxGeometry(L * 0.09, L * 0.78, t));
  put(new THREE.TorusGeometry(L * 0.075, L * 0.032, 4, 10).translate(0, -L * 0.45, 0));
  for (const s of [1, -1]) put(new THREE.BoxGeometry(L * 0.055, L * 0.15, t * 1.4).rotateZ(s * 0.25).translate(s * L * 0.065, L * 0.45, 0));
}

/** Werkzeugwand mit echten Werkzeugen, Breite w, Höhe h, Unterkante y; Blick +z. */
export function toolWall(P, w, h, y, back, seed = 1) {
  const M = P.M;
  P.box(0, y, 0, w, h, 0.03, back, M.gloss);
  for (const s of [-1, 1]) P.box(s * w / 2, y - 0.02, 0.01, 0.04, h + 0.04, 0.06, '#3a3d42', M.steel);
  for (const yy of [y - 0.03, y + h - 0.01]) P.box(0, yy, 0.01, w + 0.04, 0.04, 0.06, '#3a3d42', M.steel);
  let x = -w / 2 + 0.16;
  let k = seed;
  while (x < w / 2 - 0.14) {
    const kind = k % 5;
    const top = y + h - 0.12;
    if (kind < 2) {
      // Schlüsselsatz, der Größe nach
      for (let i = 0; i < 6 && x < w / 2 - 0.1; i++, x += 0.085) { const L = 0.44 - i * 0.045; wrench(P, x, top - L / 2, 0.04, L); }
      x += 0.08;
    } else if (kind === 2) {
      // Hämmer
      for (let i = 0; i < 2 && x < w / 2 - 0.14; i++, x += 0.22) {
        P.rod(x, top - 0.02, 0.06, 0.028, 0.16, 'x', '#5c6168', M.steel, 8);
        P.cyl(x, top - 0.4, 0.06, 0.014, 0.018, 0.38, 6, i ? '#c0392b' : '#b98a52', M.gloss);
      }
      x += 0.04;
    } else if (kind === 3) {
      // Schraubendreher mit bunten Griffen
      for (let i = 0; i < 6 && x < w / 2 - 0.08; i++, x += 0.07) {
        P.cyl(x, top - 0.14, 0.045, 0.017, 0.014, 0.13, 8, ['#d8322c', '#f0b429', '#2f6fb0'][i % 3], M.gloss);
        P.cyl(x, top - 0.36, 0.045, 0.005, 0.005, 0.23, 5, '#c3c8ce', M.steel);
      }
      x += 0.08;
    } else {
      // Zange und Säge
      for (const s of [1, -1]) P.box(x + s * 0.02, top - 0.24, 0.04, 0.022, 0.2, 0.016, '#c0392b', M.gloss, 0, s * 0.14);
      P.box(x, top - 0.07, 0.04, 0.03, 0.08, 0.016, '#8f969e', M.steel);
      x += 0.2;
      if (x < w / 2 - 0.3) {
        P.box(x + 0.12, top - 0.16, 0.04, 0.34, 0.07, 0.006, '#cfd4d9', M.steel);
        P.round(x - 0.07, top - 0.2, 0.045, 0.1, 0.13, 0.025, '#e07b24', M.gloss, 0.01);
        x += 0.36;
      }
    }
    // zweite Reihe: Nüsse und Rollen
    k += 1;
  }
  if (h > 0.85) {
    for (let i = 0, n = Math.floor((w - 0.3) / 0.075); i < n; i++) {
      const r = 0.014 + ((i * 7) % 10) * 0.0018;
      P.rod(-w / 2 + 0.2 + i * 0.075, y + 0.3, 0.05, r, 0.055, 'z', '#d5d9de', M.steel, 8);
    }
    P.box(0, y + 0.26, 0.03, w - 0.2, 0.012, 0.05, '#2a2d31', M.steel);
    for (let i = 0; i < 4 && i * 0.32 < w - 0.6; i++) P.ring(-w / 2 + 0.28 + i * 0.32, y + 0.14, 0.05, 0.055, 0.02, ['#22252a', '#d8322c', '#f0b429', '#2f6fb0'][i], M.gloss, 'z', 14);
  }
}

/** Werkzeugwagen mit Schubladen, Vorderseite +z. */
export function toolCart(P, w, c, { drawers = 6, top = true, h = 0.92 } = {}) {
  const M = P.M;
  P.round(0, 0.13, 0, w, h - 0.13, 0.48, c, M.gloss, 0.025);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P.rod(sx * (w / 2 - 0.08), 0.06, sz * 0.18, 0.06, 0.035, 'x', '#1a1b1d', M.int, 10); P.box(sx * (w / 2 - 0.08), 0.1, sz * 0.18, 0.06, 0.04, 0.08, '#8f969e', M.steel); }
  const dh = (h - 0.2) / drawers;
  for (let i = 0; i < drawers; i++) {
    const y = 0.16 + i * dh;
    P.box(0, y + 0.006, 0.243, w - 0.05, dh - 0.014, 0.008, c, M.gloss);
    P.box(0, y + dh - 0.045, 0.255, w - 0.09, 0.022, 0.022, '#c9ced4', M.steel);
  }
  P.box(0, h, 0, w + 0.02, 0.02, 0.5, '#1c1d20', M.int);
  P.rod(-w / 2 - 0.06, h - 0.1, 0, 0.014, 0.4, 'z', '#c9ced4', M.steel);
  if (top) {
    P.round(-w * 0.28, h + 0.02, 0.02, 0.24, 0.05, 0.3, '#d8322c', M.gloss, 0.01, 0.2);
    for (let i = 0; i < 5; i++) P.cyl(w * 0.05 + i * 0.05, h + 0.02, -0.08, 0.014 + i * 0.002, 0.014 + i * 0.002, 0.05, 8, '#d5d9de', M.steel);
    P.cyl(w * 0.36, h + 0.02, 0.08, 0.035, 0.035, 0.2, 10, '#2f6fb0', M.gloss);
    P.cyl(w * 0.36, h + 0.22, 0.08, 0.012, 0.02, 0.05, 8, '#eeeeee', M.gloss);
    P.box(w * 0.12, h + 0.02, 0.12, 0.26, 0.012, 0.03, '#c3c8ce', M.steel, 0, 0, 0.5);
  }
}

/** Werkbank mit Schraubstock, Schubladen und Kleinkram; Länge w, Vorderseite +z. */
export function workbench(P, w, { topC = '#8a5a34', body = '#3c4148', vise = true, clutter = true, wood = false } = {}) {
  const M = P.M;
  P.round(0, 0.86, 0, w, 0.07, 0.74, topC, wood ? M.int : M.gloss, 0.012);
  if (wood) {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * (w / 2 - 0.08), 0, sz * 0.28, 0.1, 0.86, 0.1, body);
    P.box(0, 0.2, 0, w - 0.1, 0.04, 0.6, body);
    P.box(0, 0.72, 0.31, w - 0.12, 0.12, 0.03, body);
  } else {
    const n = Math.max(2, Math.round(w / 0.75));
    const cw = w / n;
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + cw * (i + 0.5);
      P.box(x, 0.08, 0, cw - 0.02, 0.78, 0.66, body, M.gloss);
      if (i % 2) { P.box(x, 0.12, 0.335, cw - 0.08, 0.7, 0.012, body, M.gloss); P.rod(x + cw * 0.32, 0.6, 0.355, 0.009, 0.16, 'y', '#d5d9de'); } else for (let k = 0; k < 3; k++) { P.box(x, 0.12 + k * 0.24, 0.335, cw - 0.08, 0.22, 0.012, body, M.gloss); P.rod(x, 0.29 + k * 0.24, 0.355, 0.009, cw * 0.5, 'x', '#d5d9de'); }
    }
    P.box(0, 0, 0, w - 0.06, 0.08, 0.56, '#17181a');
  }
  if (vise) {
    const x = w / 2 - 0.4;
    P.cyl(x, 0.93, 0.18, 0.08, 0.1, 0.07, 12, '#2f5f94', M.gloss);
    P.round(x, 1.0, 0.18, 0.13, 0.13, 0.2, '#2f5f94', M.gloss, 0.02);
    P.round(x, 1.0, 0.36, 0.13, 0.13, 0.06, '#2f5f94', M.gloss, 0.015);
    P.rod(x, 1.04, 0.42, 0.014, 0.14, 'z', '#c3c8ce');
    P.rod(x, 1.04, 0.48, 0.009, 0.2, 'x', '#c3c8ce');
  }
  if (clutter) {
    const x0 = -w / 2 + 0.3;
    P.round(x0, 0.93, -0.1, 0.42, 0.2, 0.22, '#c0392b', M.gloss, 0.02);
    P.rod(x0, 1.16, -0.1, 0.012, 0.26, 'x', '#2a2d31', M.gloss);
    for (let i = 0; i < 3; i++) P.cyl(x0 + 0.42 + i * 0.13, 0.93, -0.18, 0.045, 0.045, 0.16 + (i % 2) * 0.05, 10, ['#e3b23c', '#2f6fb0', '#3f7d4a'][i], M.gloss);
    P.box(x0 + 0.5, 0.93, 0.14, 0.3, 0.014, 0.05, '#c3c8ce', M.steel, 0, 0, 0.4);
    P.box(x0 + 0.72, 0.93, 0.18, 0.22, 0.014, 0.04, '#c3c8ce', M.steel, 0, 0, -0.5);
    P.round(x0 + 0.95, 0.93, -0.05, 0.26, 0.02, 0.2, '#d9dce0', M.int, 0.006, 0.2);
  }
}

// ---------------------------------------------------------------- große Stücke

/** V8 auf einem Montageständer. */
export function engineOnStand(P, block = '#3b3f45', cover = '#c0392b') {
  const M = P.M;
  // Ständer
  for (const s of [-1, 1]) { P.bar([s * 0.36, 0.07, -0.62], [s * 0.3, 0.07, 0.55], 0.03, '#2f6fb0', M.gloss, 8); P.rod(s * 0.36, 0.05, -0.62, 0.05, 0.04, 'x', '#1a1b1d', M.int, 10); P.rod(s * 0.3, 0.05, 0.55, 0.05, 0.04, 'x', '#1a1b1d', M.int, 10); }
  P.box(0, 0.04, -0.6, 0.76, 0.06, 0.07, '#2f6fb0', M.gloss);
  P.box(0, 0.06, -0.6, 0.09, 0.86, 0.09, '#2f6fb0', M.gloss);
  P.rod(0, 0.86, -0.5, 0.06, 0.18, 'z', '#8f969e', M.steel, 12);
  // Block, Ölwanne, Zylinderköpfe mit Deckeln
  P.round(0, 0.66, -0.02, 0.36, 0.3, 0.72, block, M.steel, 0.03);
  P.round(0, 0.5, -0.02, 0.3, 0.18, 0.6, '#22252a', M.steel, 0.03);
  for (const s of [-1, 1]) {
    const g = (sx, sy, sz, c, d, mat) => P.geo(paint(new RoundedBoxGeometry(sx, sy, sz, 1, 0.02), c).translate(0, d, 0).rotateZ(-s * 0.72).translate(s * 0.1, 0.88, -0.02), mat);
    g(0.24, 0.24, 0.7, block, 0.12, M.steel);
    g(0.2, 0.08, 0.66, cover, 0.28, M.gloss);
    for (let i = 0; i < 4; i++) {
      const z = -0.3 + i * 0.18;
      // Krümmer
      P.hose([[s * 0.24, 0.92, z], [s * 0.36, 0.86, z], [s * 0.38, 0.7, z * 0.7 - 0.05], [s * 0.36, 0.56, -0.3]], 0.024, '#c9a06a', M.steel, 10);
      P.hose([[s * 0.3, 1.1, z], [s * 0.2, 1.2, z], [0, 1.16, z * 0.6 + 0.05]], 0.008, '#d8322c', M.gloss, 8);
    }
    P.rod(s * 0.36, 0.5, -0.38, 0.04, 0.26, 'z', '#c9a06a', M.steel, 10);
  }
  // Ansaugbrücke, Drosselklappen
  P.round(0, 0.98, -0.02, 0.2, 0.12, 0.6, '#c9ced4', M.steel, 0.02);
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) P.cyl(s * 0.06, 1.08, -0.26 + i * 0.16, 0.042, 0.03, 0.12, 10, '#dfe3e7', M.steel, true);
  // Riemen und Scheiben vorne
  const pul = (x, y, r, c) => { P.rod(x, y, 0.38, r, 0.05, 'z', c, M.steel, 18); P.rod(x, y, 0.41, r * 0.4, 0.03, 'z', '#17181a', M.gloss, 10); };
  pul(0, 0.66, 0.11, '#9aa1a8'); pul(0, 0.92, 0.08, '#c9ced4'); pul(0.2, 0.84, 0.055, '#9aa1a8'); pul(-0.2, 0.82, 0.06, '#9aa1a8');
  P.hose([[0, 0.55, 0.38], [0.22, 0.76, 0.38], [0.25, 0.86, 0.38], [0.05, 1.0, 0.38], [-0.08, 0.99, 0.38], [-0.26, 0.84, 0.38], [-0.2, 0.74, 0.38], [0, 0.55, 0.38]], 0.012, '#111214', M.int, 28);
}

/** Kompressor mit liegendem Kessel. */
export function compressor(P, c = '#c0392b') {
  const M = P.M;
  P.rod(0, 0.42, 0, 0.24, 1.0, 'x', c, M.gloss, 18);
  for (const s of [-1, 1]) { P.ball(s * 0.5, 0.42, 0, 0.24, c, M.gloss, 0.35, 1, 1, 14); P.box(s * 0.34, 0, 0, 0.06, 0.24, 0.3, '#26282c', M.gloss); }
  P.box(0, 0.65, 0, 0.8, 0.03, 0.26, '#26282c', M.gloss);
  P.round(-0.2, 0.68, 0, 0.26, 0.24, 0.24, '#4a4f56', M.steel, 0.03);
  for (let i = 0; i < 5; i++) P.box(-0.2, 0.9 + i * 0.025, 0, 0.2, 0.01, 0.2, '#6d747c', M.steel);
  P.rod(0.24, 0.8, 0, 0.1, 0.28, 'x', '#2f3338', M.gloss, 14);
  for (const x of [-0.36]) P.rod(x, 0.8, 0, 0.16, 0.035, 'x', '#1b1c1f', M.gloss, 18);
  P.hose([[-0.1, 1.0, 0.05], [0.05, 1.08, 0.12], [0.3, 0.95, 0.16], [0.35, 0.66, 0.1]], 0.014, '#c9a06a', M.steel, 12);
  P.rod(0.1, 0.7, 0.18, 0.035, 0.02, 'z', '#f2f2f0', M.gloss, 12);
}

/** Ölfass mit Sicken. */
export function drum(P, lx, lz, c, ly = 0) {
  const M = P.M;
  P.cyl(lx, ly, lz, 0.29, 0.29, 0.88, 18, c, M.gloss);
  for (const y of [0.02, 0.3, 0.58, 0.86]) P.ring(lx, ly + y, lz, 0.29, 0.012, c, M.gloss, 'y', 18);
  P.cyl(lx, ly + 0.87, lz, 0.26, 0.26, 0.004, 16, '#202226', M.int);
  P.cyl(lx + 0.16, ly + 0.87, lz, 0.03, 0.03, 0.025, 8, '#c3c8ce', M.steel);
}

/** Gasflaschen auf dem Wagen (Schweißen). */
export function weldCart(P) {
  const M = P.M;
  for (const [s, c] of [[-1, '#2f6fb0'], [1, '#8d1f1f']]) {
    P.cyl(s * 0.14, 0.12, 0, 0.11, 0.11, 1.15, 14, c, M.gloss);
    P.ball(s * 0.14, 1.27, 0, 0.11, c, M.gloss, 1, 0.9, 1, 12);
    P.cyl(s * 0.14, 1.34, 0, 0.03, 0.04, 0.1, 8, '#c9a06a', M.steel);
    P.rod(s * 0.14, 1.42, 0.05, 0.035, 0.02, 'z', '#f2f2f0', M.gloss, 10);
    P.rod(s * 0.2, 0.1, -0.12, 0.1, 0.04, 'x', '#1a1b1d', M.int, 12);
  }
  P.box(0, 0.08, 0, 0.56, 0.03, 0.34, '#2a2d31', M.gloss);
  P.bar([-0.2, 0.1, -0.14], [-0.2, 1.3, -0.2], 0.014, '#2a2d31', M.gloss);
  P.bar([0.2, 0.1, -0.14], [0.2, 1.3, -0.2], 0.014, '#2a2d31', M.gloss);
  P.hose([[-0.14, 1.4, 0.1], [-0.3, 1.0, 0.16], [-0.1, 0.5, 0.2], [0.2, 0.7, 0.18], [0.3, 1.1, 0.12]], 0.013, '#c0392b', M.gloss, 18);
  P.hose([[0.14, 1.4, 0.1], [0.34, 0.9, 0.18], [0.05, 0.42, 0.22], [-0.24, 0.8, 0.2], [0.3, 1.12, 0.14]], 0.013, '#2f6fb0', M.gloss, 18);
}

/** Reifenmontiermaschine. */
export function tireMachine(P, c = '#d8322c') {
  const M = P.M;
  P.round(0, 0, 0, 0.62, 0.62, 0.72, c, M.gloss, 0.04);
  P.cyl(0, 0.62, 0.02, 0.22, 0.12, 0.08, 18, '#8f969e', M.steel);
  P.geo(paint(tireGeo(0.33, 0.23, 20), '#17181a').translate(0, 0.82, 0.02), M.int);
  P.cyl(0, 0.72, 0.02, 0.21, 0.21, 0.16, 16, '#c9ccd1', M.steel);
  P.box(0, 0.3, -0.42, 0.14, 1.45, 0.14, c, M.gloss);
  P.box(0, 1.66, -0.16, 0.09, 0.09, 0.62, '#c3c8ce', M.steel);
  P.cyl(0, 1.0, 0.1, 0.022, 0.022, 0.72, 10, '#dfe3e7', M.steel);
  for (let i = 0; i < 3; i++) P.box(-0.16 + i * 0.16, 0.04, 0.42, 0.1, 0.03, 0.14, '#1c1d20', M.gloss, 0.2);
  P.round(0.42, 0.1, 0.05, 0.16, 0.5, 0.34, '#2a2d31', M.gloss, 0.03);
}

/** Regal mit Kisten, Kanistern und Kartons. */
export function shelf(P, w, h, rows, frameC, seed = 3, bins = null) {
  const M = P.M;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.box(sx * (w / 2 - 0.02), 0, sz * 0.2, 0.04, h, 0.04, frameC, M.gloss);
  let k = seed;
  const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  for (let r = 0; r < rows; r++) {
    const y = 0.12 + (r * (h - 0.16)) / rows;
    P.box(0, y, 0, w, 0.03, 0.44, bins ? '#c9ced4' : frameC, M.steel);
    const room = (h - 0.16) / rows - 0.09;
    let x = -w / 2 + 0.08;
    while (x < w / 2 - 0.14) {
      if (bins) {
        const c = bins[(r + ((x * 9) | 0) + 40) % bins.length];
        P.box(x + 0.09, y + 0.03, 0.03, 0.165, Math.min(0.17, room), 0.34, c, M.gloss);
        P.box(x + 0.09, y + 0.07, 0.203, 0.08, 0.05, 0.004, '#f2f2f0');
        x += 0.185;
        continue;
      }
      const q = rnd();
      if (q < 0.4) { const s = 0.2 + rnd() * 0.16; if (x + s > w / 2 - 0.05) break; P.box(x + s / 2, y + 0.03, (rnd() - 0.5) * 0.06, s, Math.min(room, 0.16 + rnd() * 0.18), 0.3, ['#b98f5e', '#a87d4c', '#c7a274'][(rnd() * 3) | 0]); x += s + 0.03; } else if (q < 0.75) { P.round(x + 0.09, y + 0.03, 0, 0.15, Math.min(room, 0.24), 0.2, ['#d8322c', '#2f6fb0', '#e3b23c', '#2a2d31'][(rnd() * 4) | 0], M.gloss, 0.02); P.cyl(x + 0.05, y + 0.03 + Math.min(room, 0.24), 0.02, 0.02, 0.025, 0.03, 8, '#17181a', M.gloss); x += 0.2; } else { for (let i = 0; i < 2 && x < w / 2 - 0.1; i++, x += 0.12) P.cyl(x + 0.055, y + 0.03, 0.02, 0.048, 0.048, Math.min(room, 0.17), 10, ['#e3b23c', '#3f7d4a', '#c9ced4', '#8d1f1f'][(rnd() * 4) | 0], M.gloss); x += 0.03; }
    }
  }
}

/** Feuerlöscher an der Wand (Blick +z). */
export function extinguisher(P, lx, ly, lz) {
  const M = P.M;
  P.cyl(lx, ly, lz + 0.1, 0.08, 0.08, 0.42, 14, '#c8161d', M.gloss);
  P.ball(lx, ly + 0.42, lz + 0.1, 0.08, '#c8161d', M.gloss, 1, 0.7, 1, 12);
  P.box(lx, ly + 0.47, lz + 0.1, 0.05, 0.07, 0.05, '#1c1d20', M.gloss);
  P.box(lx, ly + 0.54, lz + 0.13, 0.03, 0.015, 0.16, '#1c1d20', M.gloss);
  P.hose([[lx + 0.03, ly + 0.5, lz + 0.1], [lx + 0.12, ly + 0.42, lz + 0.1], [lx + 0.1, ly + 0.16, lz + 0.12]], 0.011, '#17181a', M.gloss, 10);
  P.box(lx, ly + 0.14, lz + 0.1, 0.12, 0.12, 0.165, '#f2f2f0');
}

/** Auto unter einem Tuch: Höhenprofil, unten etwas weiter, mit leichten Falten. */
export function coveredCar(P, c = '#5a1f2a', L = 4.4, W = 2.0) {
  const prof = [[0, 0.5], [0.05, 0.66], [0.2, 0.76], [0.33, 0.86], [0.45, 1.2], [0.6, 1.24], [0.74, 1.1], [0.86, 0.94], [0.96, 0.84], [1, 0.62]];
  const topAt = (t) => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) { const [a, b] = [prof[i - 1], prof[i]]; const u = (t - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u); } return prof[prof.length - 1][1]; };
  const n = 30;
  const m = 22;
  const pos = [];
  const idx = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const h = topAt(t);
    const end = Math.min(1, Math.min(t, 1 - t) * 9);
    for (let j = 0; j <= m; j++) {
      const u = (j / m) * 2 - 1;
      const a = Math.abs(u);
      const flat = 0.52;
      let x;
      let y;
      if (a < flat) { x = (u / flat) * W * 0.36 * (0.72 + 0.28 * end); y = h - (a / flat) ** 2 * 0.05; } else {
        const v = (a - flat) / (1 - flat);
        x = Math.sign(u) * (W * 0.36 * (0.72 + 0.28 * end) + W * 0.15 * Math.sin(Math.min(1, v * 1.7) * H2) + 0.03 * v * Math.sin(i * 1.9 + Math.sign(u)));
        y = (h - 0.05) * (1 - v ** 1.25);
      }
      const z = (t - 0.5) * L + (i === 0 || i === n ? Math.sign(t - 0.5) * (1 - y / h) * 0.12 : 0) + 0.012 * Math.sin(j * 2.3);
      pos.push(x, Math.max(0.01, y), z);
      if (i < n && j < m) { const k = i * (m + 1) + j; idx.push(k, k + m + 1, k + 1, k + 1, k + m + 1, k + m + 2); }
    }
  }
  // Stirnseiten
  for (const i of [0, n]) for (let j = 0; j < m; j++) {
    const k = i * (m + 1) + j;
    const b = pos.length / 3;
    pos.push(pos[k * 3] * 1.02, 0.01, pos[k * 3 + 2] + (i ? 0.1 : -0.1), pos[k * 3 + 3] * 1.02, 0.01, pos[k * 3 + 5] + (i ? 0.1 : -0.1));
    if (i) idx.push(k, b, k + 1, k + 1, b, b + 1); else idx.push(k, k + 1, b, k + 1, b + 1, b);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  P.geo(paint(g, c), P.M.int);
  // Räder schauen unten hervor
  for (const s of [-1, 1]) for (const z of [-1.32, 1.36]) P.geo(paint(tireGeo(0.32, 0.22, 16).rotateZ(H2), '#17181a').translate(s * 0.84, 0.32, z), P.M.int);
}

/** Sofa, Vorderseite +z. */
export function sofa(P, w, c) {
  const M = P.M;
  P.round(0, 0.1, 0, w, 0.3, 0.86, c, M.gloss, 0.06);
  P.round(0, 0.3, -0.34, w, 0.5, 0.22, c, M.gloss, 0.08);
  for (const s of [-1, 1]) P.round(s * (w / 2 - 0.09), 0.2, 0.02, 0.18, 0.42, 0.88, c, M.gloss, 0.07);
  const n = Math.round((w - 0.36) / 0.7);
  const cw = (w - 0.38) / n;
  for (let i = 0; i < n; i++) P.round(-w / 2 + 0.19 + cw * (i + 0.5), 0.38, 0.06, cw - 0.02, 0.14, 0.64, c, M.gloss, 0.05);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.cyl(sx * (w / 2 - 0.1), 0, sz * 0.32, 0.025, 0.018, 0.1, 8, '#c9ced4', M.steel);
}
