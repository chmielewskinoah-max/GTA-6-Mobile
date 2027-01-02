import * as THREE from 'three';
import { makeSink, sinkGeometry, addGeo, loft, cap, rod, airfoil, GLASS, SKIP } from './aircraft.js';

// Zwei Privatjets (frei erfunden), Nase +z, Räder auf y = 0, +x = linke Seite (Tür):
//   „Aurex Empyra 12“ – großer Langstrecken-Luxusjet: lang und schlank, 8 ovale Fenster je Seite
//   „Aurex Velura S“  – sportlicher Midsize-Jet: kürzer, spitzere Nase, 5 Fenster je Seite
// Nase wie bei echten Privatjets: lang und schlank, die Spitze liegt tief (unteres Drittel), oben
// fällt die Linie von der Frontscheibe sanft ab, unten steigt sie nur leicht an.
// Lackierung dunkel metallic mit Gold. Die Fenster sind echte Öffnungen (Glas getönt, aber
// durchsichtig) mit Laibung und Goldrahmen, dahinter eine Luxus-Kabine (Ledersessel, Tische aus
// Nussholz, Teppich, Sofa) und ein Cockpit mit Bildschirmen und Steuerhörnern.
// Flackerfrei: Keine Fläche liegt auf einer anderen – Fensterlöcher werden aus der Rumpfhaut
// ausgeschnitten (Dreiecksnetz im Abwicklungsraum), Zierstreifen liegen auf den Gitterlinien.

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const D2R = Math.PI / 180;

// ---------------------------------------------------------------- Lackierungen

export const JET_LIVERY = {
  jet: { main: '#141518', belly: '#2a2c31', nose: '#0e0f11', accent: '#c9a55c', accent2: '#8c7444', frame: '#c9a55c', trim: '#b9bcc0' },
  jetS: { main: '#2b2f36', belly: '#17181b', nose: '#121315', accent: '#d4b06a', accent2: '#1a1b1e', frame: '#d4b06a', trim: '#c4c7cb' },
};

// Innenraum
const LEATHER = '#e3d3b6';
const LEATHER_D = '#cbb894';
const WOOD = '#5e3a20';
const WOOD_L = '#7a4e2c';
const HEADLINER = '#efe6d6';
const CARPET = '#3f332c';
const GOLD_M = '#b8964f';
const DARK = '#141518';

// ---------------------------------------------------------------- Modelle

const SPECS = {
  jet: {
    // Rumpf: (z, halbe Breite, Oberkante, Unterkante, Rundung); zwischen 5,5 und −3,2 gleich
    keys: [
      [11.35, 0.03, 1.62, 1.56, 2.0],
      [11.29, 0.123, 1.737, 1.486, 2.0],
      [11.15, 0.248, 1.855, 1.41, 2.02],
      [10.85, 0.422, 2.02, 1.306, 2.06],
      [10.35, 0.631, 2.217, 1.18, 2.12],
      [9.85, 0.798, 2.375, 1.08, 2.2],
      [9.4, 0.925, 2.505, 1.01, 2.28],
      [8.9, 1.01, 2.735, 0.965, 2.36],
      [8.4, 1.07, 2.925, 0.94, 2.42],
      [7.85, 1.12, 3.085, 0.925, 2.5],
      [7.2, 1.165, 3.21, 0.92, 2.56],
      [6.5, 1.19, 3.287, 0.92, 2.6],
      [5.5, 1.2, 3.3, 0.92, 2.6],
      [-3.2, 1.2, 3.3, 0.92, 2.6],
      [-4.2, 1.2, 3.3, 0.92, 2.6],
      [-5.6, 1.11, 3.28, 1.03, 2.55],
      [-7.2, 0.87, 3.22, 1.36, 2.4],
      [-8.7, 0.55, 3.15, 1.82, 2.2],
      [-9.9, 0.24, 3.08, 2.36, 2.1],
      [-10.6, 0.05, 3.04, 2.67, 2.0],
    ],
    stations: [11.35, 11.32, 11.29, 11.23, 11.15, 11.02, 10.85, 10.62, 10.35, 10.1, 9.85, 9.62, 9.4, 9.15, 8.9, 8.65, 8.4, 8.12, 7.85, 7.77, 7.4, 7.0, 6.5, 6.1, 5.935, 5.9, 5.0, 4.965, 4.85,
      3.9, 2.8, 1.7, 0.6, -0.5, -1.6, -2.7, -3.75, -3.95, -4.6, -5.3, -6.0, -6.7, -7.4, -8.1, -8.8, -9.4, -9.9, -10.25, -10.5, -10.6],
    noseCone: 10.35,
    shield: { z0: 9.4, z1: 7.85, ang: 62, post: 2.2, frame: [35, 36.9] },
    side: { z0: 7.77, z1: 7.0, a0: 50, a1: 73 },
    floor: 1.32,
    cabin: { z0: 6.1, z1: -4.35 },
    win: { z0: 4.85, z1: -3.95, zs: [4.32, 3.2, 2.08, 0.96, -0.16, -1.28, -2.4, -3.52], y: 2.36, a: 0.27, b: 0.21, frame: 0.035, band: [2.8, 1.9] },
    door: { z0: 5.9, z1: 5.0, yTop: 3.02, yBot: 1.44 },
    stripe: [1.8, 1.72],
    stripe2: [1.64, 1.6],
    bellyY: 1.18,
    wing: { rootX: 0.55, rootLE: 2.35, rootC: 4.5, rootY: 1.05, tipX: 8.45, tipC: 1.28, sweep: 0.63, dihedral: 0.055, t: 0.1 },
    winglet: { h: 1.55, c0: 1.2, c1: 0.5, rake: 0.75 },
    fairing: { y: 0.96, z: -0.15, rx: 1.02, ry: 0.32, rz: 3.7 },
    engine: { x: 2.0, y: 3.05, prof: [[-4.6, 0.55], [-4.72, 0.64], [-4.95, 0.68], [-5.6, 0.69], [-5.78, 0.69], [-6.8, 0.65], [-7.5, 0.56], [-7.95, 0.45]], band: [3, 4] },
    pylon: { x0: 0.75, x1: 1.45, y: 3.02, le: -5.45, c: 1.9 },
    fin: { y: [2.95, 3.35, 4.5, 5.75, 5.95, 6.3, 6.42], c0: 4.1, c1: 1.85, le0: -6.3, le1: -9.45, gold: [4, 5] },
    stab: { y: 6.33, half: 3.75, c0: 1.95, c1: 0.85, le0: -9.45, le1: -10.95 },
    gear: { noseZ: 8.0, noseTop: 1.05, noseR: 0.3, mainZ: -0.9, mainX: 1.95, mainTop: 1.12, mainR: 0.42 },
    stair: true,
    cockpitFloor: 1.3,
    eyeUp: 1.6,
  },
  jetS: {
    keys: [
      [9.0, 0.025, 1.57, 1.51, 2.0],
      [8.94, 0.105, 1.668, 1.445, 2.0],
      [8.8, 0.216, 1.773, 1.376, 2.02],
      [8.5, 0.374, 1.921, 1.277, 2.06],
      [8.0, 0.567, 2.1, 1.157, 2.12],
      [7.55, 0.709, 2.236, 1.069, 2.2],
      [7.15, 0.82, 2.345, 1.01, 2.28],
      [6.7, 0.895, 2.545, 0.98, 2.36],
      [6.2, 0.955, 2.72, 0.96, 2.42],
      [5.7, 1.0, 2.865, 0.945, 2.5],
      [5.2, 1.032, 2.97, 0.935, 2.56],
      [4.6, 1.053, 3.037, 0.93, 2.6],
      [3.8, 1.06, 3.05, 0.93, 2.6],
      [-2.0, 1.06, 3.05, 0.93, 2.6],
      [-2.9, 1.06, 3.05, 0.93, 2.6],
      [-4.2, 0.97, 3.02, 1.05, 2.55],
      [-5.6, 0.74, 2.97, 1.38, 2.4],
      [-6.9, 0.45, 2.91, 1.84, 2.2],
      [-8.0, 0.18, 2.86, 2.32, 2.1],
      [-8.55, 0.04, 2.83, 2.56, 2.0],
    ],
    stations: [9.0, 8.97, 8.94, 8.88, 8.8, 8.67, 8.5, 8.27, 8.0, 7.77, 7.55, 7.35, 7.15, 6.92, 6.7, 6.45, 6.2, 5.95, 5.7, 5.63, 5.3, 4.95, 4.6, 4.3, 4.135, 4.1, 3.3, 3.265, 3.15,
      2.25, 1.35, 0.45, -0.45, -1.35, -2.25, -2.45, -3.1, -3.7, -4.3, -4.9, -5.5, -6.1, -6.7, -7.3, -7.8, -8.2, -8.45, -8.55],
    noseCone: 8.0,
    shield: { z0: 7.15, z1: 5.7, ang: 62, post: 2.2, frame: [35, 36.9] },
    side: { z0: 5.63, z1: 4.95, a0: 50, a1: 73 },
    floor: 1.3,
    cabin: { z0: 4.4, z1: -2.85 },
    win: { z0: 3.15, z1: -2.45, zs: [2.62, 1.52, 0.42, -0.68, -1.78], y: 2.24, a: 0.26, b: 0.2, frame: 0.035, band: [2.64, 1.84] },
    door: { z0: 4.1, z1: 3.3, yTop: 2.8, yBot: 1.42 },
    stripe: [1.76, 1.68],
    stripe2: [1.6, 1.56],
    bellyY: 1.16,
    wing: { rootX: 0.5, rootLE: 1.55, rootC: 3.8, rootY: 1.03, tipX: 7.25, tipC: 1.05, sweep: 0.6, dihedral: 0.06, t: 0.1 },
    winglet: { h: 1.25, c0: 1.0, c1: 0.38, rake: 0.95 },
    fairing: { y: 0.95, z: -0.4, rx: 0.9, ry: 0.3, rz: 3.0 },
    engine: { x: 1.72, y: 2.8, prof: [[-3.35, 0.46], [-3.45, 0.54], [-3.65, 0.58], [-4.2, 0.59], [-4.35, 0.59], [-5.3, 0.55], [-5.9, 0.47], [-6.25, 0.37]], band: [3, 4] },
    pylon: { x0: 0.65, x1: 1.25, y: 2.78, le: -4.15, c: 1.6 },
    fin: { y: [2.7, 3.1, 4.1, 5.15, 5.35, 5.6, 5.72], c0: 3.5, c1: 1.6, le0: -4.95, le1: -7.75, gold: [4, 5] },
    stab: { y: 5.63, half: 3.05, c0: 1.65, c1: 0.7, le0: -7.75, le1: -9.0 },
    gear: { noseZ: 6.1, noseTop: 1.0, noseR: 0.27, mainZ: -0.85, mainX: 1.7, mainTop: 1.08, mainR: 0.38 },
    stair: true,
    cockpitFloor: 1.25,
    eyeUp: 1.5,
  },
};

// ---------------------------------------------------------------- Querschnitte

const TAN = new WeakMap();
/** Steigungen an den Stützstellen (monoton, Fritsch–Carlson): keine Dellen und Beulen im Verlauf. */
function tangents(K) {
  let M = TAN.get(K);
  if (M) return M;
  const n = K.length;
  M = K.map(() => [0, 0, 0, 0, 0]);
  for (let q = 1; q < 5; q++) {
    const d = [];
    for (let k = 0; k < n - 1; k++) d.push((K[k + 1][q] - K[k][q]) / (K[k + 1][0] - K[k][0]));
    for (let k = 0; k < n; k++) {
      if (k === 0) M[k][q] = d[0];
      else if (k === n - 1) M[k][q] = d[n - 2];
      else if (d[k - 1] * d[k] <= 0) M[k][q] = 0;
      else {
        const h0 = K[k - 1][0] - K[k][0];
        const h1 = K[k][0] - K[k + 1][0];
        const w0 = 2 * h1 + h0;
        const w1 = h1 + 2 * h0;
        M[k][q] = (w0 + w1) / (w0 / d[k - 1] + w1 / d[k]);
      }
    }
  }
  TAN.set(K, M);
  return M;
}

function sectionAt(K, z) {
  let k = 0;
  while (k < K.length - 2 && z < K[k + 1][0]) k++;
  const M = tangents(K);
  const h = K[k + 1][0] - K[k][0];
  const t = clamp((z - K[k][0]) / h, 0, 1);
  const t2 = t * t;
  const t3 = t2 * t;
  const out = [];
  for (let q = 1; q < 5; q++) {
    out.push((2 * t3 - 3 * t2 + 1) * K[k][q] + (t3 - 2 * t2 + t) * h * M[k][q] + (3 * t2 - 2 * t3) * K[k + 1][q] + (t3 - t2) * h * M[k + 1][q]);
  }
  return out; // [hw, top, bot, n]
}

/** Punkt des Querschnitts beim Winkel deg (0 = oben, 90 = links, 180 = unten, 270 = rechts). */
function secPt(sec, deg) {
  const [hw, top, bot, n] = sec;
  const cy = (top + bot) / 2;
  const hh = (top - bot) / 2;
  const e = 2 / n;
  const a = deg * D2R;
  const s = Math.sin(a);
  const c = Math.cos(a);
  return [hw * Math.sign(s) * Math.abs(s) ** e, cy + hh * Math.sign(c) * Math.abs(c) ** e];
}

/** Winkel (0…180) auf der linken Seite, an dem der Querschnitt die Höhe y hat. */
function angForY(sec, y) {
  const [, top, bot, n] = sec;
  const cy = (top + bot) / 2;
  const hh = (top - bot) / 2;
  const t = clamp((y - cy) / hh, -1, 1);
  return Math.acos(Math.sign(t) * Math.abs(t) ** (n / 2)) / D2R;
}

/** Nach außen zeigende Normale des Querschnitts (in der x-y-Ebene). */
function secNormal(sec, deg) {
  const a = secPt(sec, deg - 0.4);
  const b = secPt(sec, deg + 0.4);
  let nx = b[1] - a[1];
  let ny = -(b[0] - a[0]);
  const p = secPt(sec, deg);
  const cy = (sec[1] + sec[2]) / 2;
  if (nx * p[0] + ny * (p[1] - cy) < 0) {
    nx = -nx;
    ny = -ny;
  }
  const l = Math.hypot(nx, ny) || 1;
  return [nx / l, ny / l];
}

// ---------------------------------------------------------------- kleine Bauteile

/** Kasten (Mittelpunkt, Größe, Drehung in Grad um x, y, z). */
function box(s, cx, cy, cz, sx, sy, sz, hex, rx = 0, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  if (rx || ry || rz) g.applyQuaternion(new THREE.Quaternion().setFromEuler(new THREE.Euler(rx * D2R, ry * D2R, rz * D2R, 'YXZ')));
  g.translate(cx, cy, cz);
  addGeo(s, g, hex);
}

/** Dreieck mit gemeinsamer Normale (flach). */
function tri(s, a, b, c, hex, flipTo) {
  const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
  const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  if (flipTo && nx * flipTo[0] + ny * flipTo[1] + nz * flipTo[2] < 0) {
    [b, c] = [c, b];
    nx = -nx; ny = -ny; nz = -nz;
  }
  const l = Math.hypot(nx, ny, nz) || 1;
  const col = new THREE.Color(hex);
  for (const p of [a, b, c]) {
    s.pos.push(p[0], p[1], p[2]);
    s.nor.push(nx / l, ny / l, nz / l);
    s.col.push(col.r, col.g, col.b);
  }
}

/** Dreieck mit eigener Normale je Ecke (glatte Fläche); Ecken = { p, n }. */
function triN(s, A, B, C, hex) {
  const [a, b, c] = [A.p, B.p, C.p];
  const nx = (b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]);
  const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
  const nz = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const back = nx * A.n[0] + ny * A.n[1] + nz * A.n[2] < 0;
  const col = new THREE.Color(hex);
  for (const v of back ? [A, C, B] : [A, B, C]) {
    s.pos.push(v.p[0], v.p[1], v.p[2]);
    s.nor.push(v.n[0], v.n[1], v.n[2]);
    s.col.push(col.r, col.g, col.b);
  }
}

/** Rotationskörper längs z in Abschnitten mit eigener Farbe (keine überlappenden Flächen). */
function lathe(s, cx, cy, prof, colors, seg = 20) {
  for (let k = 0; k < prof.length - 1; k++) {
    const pts = [prof[k], prof[k + 1]].sort((a, b) => a[0] - b[0]).map(([z, r]) => new THREE.Vector2(r, z));
    const g = new THREE.LatheGeometry(pts, seg).rotateX(Math.PI / 2);
    g.translate(cx, cy, 0);
    addGeo(s, g, typeof colors === 'string' ? colors : colors[k] || colors[colors.length - 1]);
  }
}

/** Scheibe (Kreis) quer zur Längsachse, Blick nach dir (+1 = vorne, −1 = hinten). */
function disc(s, cx, cy, z, r, hex, dir, seg = 20) {
  const g = new THREE.CircleGeometry(r, seg);
  if (dir < 0) g.rotateY(Math.PI);
  g.translate(cx, cy, z);
  addGeo(s, g, hex);
}

// ---------------------------------------------------------------- Rumpf mit Fensterband

function buildFuselage(S, L, sinks, park) {
  const { body, glass, cabin } = sinks;
  const K = S.keys;
  const C = sectionAt(K, 0); // Kabinenquerschnitt
  const A = (y) => angForY(C, y);
  const W = S.win;
  const thA = A(W.band[0]);
  const thB = A(W.band[1]);
  const thW = A(W.y);
  const D = S.door;
  const dT = A(D.yTop);
  const dB = A(D.yBot);
  const s1 = A(S.stripe[0]);
  const s2 = A(S.stripe[1]);
  const s3 = A(S.stripe2[0]);
  const s4 = A(S.stripe2[1]);
  const bel = A(S.bellyY);
  const fl = A(S.floor + 0.02);
  const SEAM = 1.4;
  const half = [...new Set([0, S.shield.post, 12, 24, ...S.shield.frame, S.side.a0, S.shield.ang, S.side.a1, dT - SEAM, dT, thA, (thA + thW) / 2, thW, (thW + thB) / 2, thB,
    s1, s2, s3, s4, dB, dB + SEAM, fl, bel, 150, 166, 180].map((a) => Math.round(a * 1000) / 1000))].sort((a, b) => a - b);
  const FA = [...half, ...half.slice(1, -1).reverse().map((a) => 360 - a)];
  const Z = S.stations;
  const rings = Z.map((z) => {
    const sec = sectionAt(K, z);
    return FA.map((deg) => [...secPt(sec, deg), z]);
  });
  const segInfo = FA.map((a0, j) => {
    const a1 = j + 1 < FA.length ? FA[j + 1] : 360;
    const side = a0 < 180 ? 1 : -1;
    return side > 0 ? { lo: a0, hi: a1, side } : { lo: 360 - a1, hi: 360 - a0, side };
  });
  const e = 1e-3;
  const inZ = (zf, zr, z0, z1) => zr >= z1 - e && zf <= z0 + e; // Zelle [zr, zf] liegt in [z1, z0]
  const inA = (sg, a0, a1) => sg.lo >= a0 - e && sg.hi <= a1 + e;
  const inBand = (zf, zr, sg) => inZ(zf, zr, W.z0, W.z1) && inA(sg, thA, thB);
  const DS = Z.includes(D.z0 + 0.035) ? 0.035 : 0.035;
  const isDoor = (zf, zr, sg) => sg.side > 0 && inZ(zf, zr, D.z0, D.z1) && inA(sg, dT, dB);
  const paintAt = (sg) => {
    if (inA(sg, s1, s2)) return L.accent;
    if (inA(sg, s3, s4)) return L.accent2;
    if (sg.lo >= bel - e) return L.belly;
    return L.main;
  };
  loft(rings, (i, j) => {
    const zf = Z[i];
    const zr = Z[i + 1];
    const sg = segInfo[j];
    if (inBand(zf, zr, sg)) return SKIP;
    // Cockpitscheiben: vorne zwei, daneben je eine (dunkle Rahmen dazwischen), dahinter das Seitenfenster
    if (inZ(zf, zr, S.shield.z0, S.shield.z1) && sg.hi <= S.shield.ang + e) return sg.hi <= S.shield.post + e || inA(sg, ...S.shield.frame) ? DARK : GLASS;
    if (inZ(zf, zr, S.side.z0, S.side.z1) && inA(sg, S.side.a0, S.side.a1)) return GLASS;
    if (zf > S.noseCone + e) return L.nose;
    // Tür (links vorne): Fugen dunkel, geparkt eine echte Öffnung (die Tür ist dann die Treppe)
    if (isDoor(zf, zr, sg)) return park ? SKIP : paintAt(sg);
    if (sg.side > 0 && inZ(zf, zr, D.z0 + DS, D.z1 - DS) && inA(sg, dT - SEAM, dB + SEAM)) return '#08090a';
    return paintAt(sg);
  }, body, glass);
  cap(rings[0], L.nose, body, [0, 0, 1]);
  cap(rings[rings.length - 1], L.main, body, [0, 0, -1]);

  // --- Fensterband je Seite: Haut mit ovalen Löchern, Goldrahmen, Laibung, Glas, Innenverkleidung
  // Abwicklung: u = z, v = Bogenlänge ab thA auf dem Kabinenquerschnitt
  const NS = 96;
  const arcTab = [0];
  for (let k = 1; k <= NS; k++) {
    const p = secPt(C, lerp(thA, thB, (k - 1) / NS));
    const q = secPt(C, lerp(thA, thB, k / NS));
    arcTab.push(arcTab[k - 1] + Math.hypot(q[0] - p[0], q[1] - p[1]));
  }
  const S0 = arcTab[NS];
  const vOf = (deg) => {
    const f = clamp((deg - thA) / (thB - thA), 0, 1) * NS;
    const k = Math.min(NS - 1, Math.floor(f));
    return lerp(arcTab[k], arcTab[k + 1], f - k);
  };
  const degOf = (v) => {
    let k = 0;
    while (k < NS - 1 && arcTab[k + 1] < v) k++;
    const f = clamp((v - arcTab[k]) / (arcTab[k + 1] - arcTab[k] || 1), 0, 1);
    return lerp(thA, thB, (k + f) / NS);
  };
  const cyC = (C[1] + C[2]) / 2;
  const KIN = 1 - 0.1 / C[0]; // Innenverkleidung: 10 cm nach innen
  const map = (u, v, side, inset = 0, inner = false) => {
    const sec = sectionAt(K, u);
    const deg = degOf(v);
    const p = secPt(sec, deg);
    const n = secNormal(sec, deg);
    let x = p[0];
    let y = p[1];
    if (inner) {
      const cy = (sec[1] + sec[2]) / 2;
      x *= KIN;
      y = cy + (y - cy) * KIN;
    }
    x -= n[0] * inset;
    y -= n[1] * inset;
    return { p: [side * x, y, u], n: [side * n[0], n[1], 0] };
  };
  const vW = vOf(thW);
  const ell = (zc, a, b, m = 28) => {
    const pts = [];
    for (let k = 0; k < m; k++) {
      const t = (k / m) * Math.PI * 2;
      pts.push([zc + Math.cos(t) * a, vW + Math.sin(t) * b]);
    }
    return pts;
  };
  // Haut und Innenverkleidung des Bandes: je Fenster ein Feld, dessen Punkte strahlenförmig vom
  // Fensterrand zum Feldrand laufen – folgt so der Rundung und spiegelt glatt (keine Knicke).
  const F = W.frame;
  const nw = W.zs.length;
  const field = (sink, side, inner, hex) => {
    for (let w = 0; w < nw; w++) {
      const zc = W.zs[w];
      const uF = w === 0 ? W.z0 : (W.zs[w - 1] + zc) / 2;
      const uR = w === nw - 1 ? W.z1 : (W.zs[w + 1] + zc) / 2;
      const a = W.a + (inner ? 0 : F);
      const b = W.b + (inner ? 0 : F);
      const ts = [];
      for (let k = 0; k < 28; k++) ts.push((k / 28) * Math.PI * 2);
      // Strahlen genau in die vier Ecken (t so, dass die Ellipse in Richtung der Ecke liegt)
      for (const [u, v] of [[uF, 0], [uF, S0], [uR, 0], [uR, S0]]) {
        const t = Math.atan2(v - vW, u - zc);
        ts.push((t + Math.PI * 2) % (Math.PI * 2));
      }
      ts.sort((x, y) => x - y);
      const LV = inner ? [0, 1] : [0, 0.45, 1];
      const g = ts.map((t) => {
        const c = Math.cos(t);
        const s = Math.sin(t);
        const r0 = 1 / Math.hypot(c / a, s / b); // Fensterrand in dieser Richtung
        const r1 = Math.min(c > 1e-9 ? (uF - zc) / c : c < -1e-9 ? (uR - zc) / c : Infinity, s > 1e-9 ? (S0 - vW) / s : s < -1e-9 ? -vW / s : Infinity);
        return LV.map((f) => {
          const r = lerp(r0, r1, f);
          const m = map(zc + c * r, clamp(vW + s * r, 0, S0), side, 0, inner);
          return inner ? { p: m.p, n: [-m.n[0], -m.n[1], 0] } : m;
        });
      });
      for (let k = 0; k < g.length; k++) {
        const A = g[k];
        const B = g[(k + 1) % g.length];
        for (let l = 0; l < LV.length - 1; l++) {
          triN(sink, A[l], A[l + 1], B[l + 1], hex);
          triN(sink, A[l], B[l + 1], B[l], hex);
        }
      }
    }
  };
  // schmale Streifen knapp unter den Nähten des Bandes: dort treffen verschieden feine Netze
  // aufeinander, ohne Unterlage blitzen einzelne helle Bildpunkte durch
  const under = (side, za, zb, a0, a1, n) => {
    const at = (z, deg) => {
      const nn = secNormal(C, deg);
      const q = secPt(C, deg);
      return { p: [side * (q[0] - nn[0] * 0.006), q[1] - nn[1] * 0.006, z], n: [side * nn[0], nn[1], 0] };
    };
    for (let k = 0; k < n; k++) {
      const d0 = lerp(a0, a1, k / n);
      const d1 = lerp(a0, a1, (k + 1) / n);
      triN(body, at(za, d0), at(zb, d0), at(zb, d1), L.main);
      triN(body, at(za, d0), at(zb, d1), at(za, d1), L.main);
    }
  };
  for (const side of [1, -1]) {
    field(body, side, false, L.main);
    for (const a of [thA, thB]) under(side, W.z0, W.z1, a - 0.7, a + 0.7, 1);
    for (const z of [W.z0, W.z1]) under(side, z + 0.02, z - 0.02, thA, thB, 8);
    field(cabin, side, true, HEADLINER);
    for (const zc of W.zs) {
      const rim = ell(zc, W.a, W.b);
      const out = ell(zc, W.a + F, W.b + F);
      const m = rim.length;
      for (let k = 0; k < m; k++) {
        const k2 = (k + 1) % m;
        // Goldrahmen auf der Haut
        const o1 = map(...out[k], side).p;
        const o2 = map(...out[k2], side).p;
        const r1 = map(...rim[k], side);
        const r2 = map(...rim[k2], side).p;
        tri(body, o1, o2, r2, L.frame, r1.n);
        tri(body, o1, r2, r1.p, L.frame, r1.n);
        // Laibung von der Haut zur Innenverkleidung (zeigt zur Fenstermitte)
        const i1 = map(...rim[k], side, 0, true).p;
        const i2 = map(...rim[k2], side, 0, true).p;
        const mid = map(zc, vW, side, 0.05).p;
        const toC = (p) => [mid[0] - p[0], mid[1] - p[1], mid[2] - p[2]];
        tri(cabin, r1.p, r2, i2, '#e9dfcd', toC(r1.p));
        tri(cabin, r1.p, i2, i1, '#e9dfcd', toC(r1.p));
      }
      // Glas, 3 cm hinter der Außenhaut
      const g0 = map(zc, vW, side, 0.03);
      for (let k = 0; k < m; k++) {
        const a = map(...rim[k], side, 0.03).p;
        const b = map(...rim[(k + 1) % m], side, 0.03).p;
        tri(glass, g0.p, a, b, '#ffffff', g0.n);
      }
    }
  }

  // --- Innenverkleidung der Kabine (ohne Fensterband, oberhalb des Bodens), zeigt nach innen
  const CZ = Z.filter((z) => z <= S.cabin.z0 + e && z >= S.cabin.z1 - e);
  if (CZ[0] < S.cabin.z0 - e) CZ.unshift(S.cabin.z0);
  if (CZ[CZ.length - 1] > S.cabin.z1 + e) CZ.push(S.cabin.z1);
  const innerRings = CZ.map((z) => {
    const sec = sectionAt(K, z);
    const cy = (sec[1] + sec[2]) / 2;
    return FA.map((deg) => {
      const p = secPt(sec, deg);
      return [p[0] * KIN, cy + (p[1] - cy) * KIN, z];
    });
  });
  loft(innerRings, (i, j) => {
    const sg = segInfo[j];
    if (inBand(CZ[i], CZ[i + 1], sg)) return SKIP;
    if (isDoor(CZ[i], CZ[i + 1], sg)) return SKIP; // Türfeld: Innenseite gehört zur Tür
    if (sg.lo >= fl - e) return SKIP; // unter dem Boden
    if (sg.hi <= 12 + e) return '#fbf3e2'; // Lichtband an der Decke
    if (sg.lo >= thB - e && sg.hi <= s2 + e) return WOOD_L; // Holzleiste unter den Fenstern
    if (sg.lo >= thB - e) return LEATHER_D;
    return HEADLINER;
  }, cabin, cabin, true);

  // --- Tür: Innenseite und Rand. Zu: sitzt im Rumpf. Offen: Laibung im Rumpf, die Tür selbst liegt
  // als eigenes Teil (sinks.door) unter der Treppe.
  const doorInside = (s) => loft(innerRings, (i, j) => (isDoor(CZ[i], CZ[i + 1], segInfo[j]) ? '#6d645a' : SKIP), s, s, true);
  const doorRim = (s, hex, out) => {
    const zs = Z.filter((z) => z <= D.z0 + e && z >= D.z1 - e);
    const as = half.filter((a) => a >= dT - 2e-3 && a <= dB + 2e-3);
    const cx = (D.z0 + D.z1) / 2;
    const at = (z, a, k) => {
      const sec = sectionAt(K, z);
      const p = secPt(sec, a);
      const cy = (sec[1] + sec[2]) / 2;
      return [p[0] * k, cy + (p[1] - cy) * k, z];
    };
    const quad = (z1, a1, z2, a2, n) => {
      const q = [at(z1, a1, 1), at(z2, a2, 1), at(z2, a2, KIN), at(z1, a1, KIN)];
      tri(s, q[0], q[1], q[2], hex, n);
      tri(s, q[0], q[2], q[3], hex, n);
    };
    for (let k = 0; k < as.length - 1; k++) for (const z of [D.z0, D.z1]) quad(z, as[k], z, as[k + 1], [0, 0, Math.sign(z - cx) * out]);
    for (let k = 0; k < zs.length - 1; k++) for (const [a, d] of [[as[0], 1], [as[as.length - 1], -1]]) quad(zs[k], a, zs[k + 1], a, [0, d * out, 0]);
  };
  if (park) {
    doorRim(body, '#2b2724', -1);
    if (sinks.door) {
      loft(rings, (i, j) => (isDoor(Z[i], Z[i + 1], segInfo[j]) ? paintAt(segInfo[j]) : SKIP), sinks.door, sinks.door);
      doorInside(sinks.door);
      doorRim(sinks.door, '#2b2724', 1);
    }
  } else doorInside(body);

  // --- Cockpit-Verkleidung (innen, hell oben, dunkel unten; Scheiben frei) bis in die Nasenspitze
  const PZ = Z.filter((z) => z >= S.cabin.z0 - e && sectionAt(K, z)[0] > 0.3);
  if (PZ[PZ.length - 1] > S.cabin.z0 + e) PZ.push(S.cabin.z0);
  const flC = A(S.cockpitFloor + 0.02);
  const pitRings = PZ.map((z) => {
    const sec = sectionAt(K, z);
    const cy = (sec[1] + sec[2]) / 2;
    const k = 1 - 0.08 / sec[0];
    return FA.map((deg) => {
      const p = secPt(sec, deg);
      return [p[0] * k, cy + (p[1] - cy) * k, z];
    });
  });
  loft(pitRings, (i, j) => {
    const zf = PZ[i];
    const zr = PZ[i + 1];
    const sg = segInfo[j];
    if (sg.lo >= flC - e) return SKIP;
    if (inZ(zf, zr, S.shield.z0, S.shield.z1) && sg.hi <= S.shield.ang + e) return SKIP; // Scheiben und Mittelpfosten (außen)
    if (inZ(zf, zr, S.side.z0, S.side.z1) && inA(sg, S.side.a0, S.side.a1)) return SKIP;
    if (zr >= S.shield.z0 - e) return '#2a2b2e'; // Nase innen (unter dem Blendschutz)
    if (sg.hi <= S.shield.ang + 16 + e) return '#d6ccbc';
    return '#4a443e';
  }, cabin, cabin, true);

  // Boden (Teppich mit hellem Läufer) und Schotts
  const fy = S.floor;
  const fx = secPt(C, A(fy))[0] * 0.965; // bis zwischen Innenverkleidung und Haut
  const zA = S.cabin.z0;
  const zB = S.cabin.z1;
  tri(cabin, [-fx, fy, zA], [fx, fy, zA], [fx, fy, zB], CARPET, [0, 1, 0]);
  tri(cabin, [-fx, fy, zA], [fx, fy, zB], [-fx, fy, zB], CARPET, [0, 1, 0]);
  box(cabin, 0, fy + 0.001, (zA + zB) / 2, 0.55, 0.004, zA - zB - 0.2, '#6a5a4c');
  const topY = cyC + (C[1] - cyC) * KIN;
  for (const [z, dir] of [[zA, -1], [zB, 1]]) {
    // Schott mit Durchgang (Holz, Rahmen gold): genau nach dem Rumpfquerschnitt geschnitten, der Rand
    // steckt zwischen Innenverkleidung und Außenhaut – nichts schaut heraus
    const sec = sectionAt(K, zB < z ? zA : zB);
    const cy = (sec[1] + sec[2]) / 2;
    const k = 1 - 0.055 / sec[0];
    const doorH = topY - 0.5;
    const pts = [];
    for (let i = half.length - 1; i >= 0; i--) {
      const p = secPt(sec, half[i]);
      const y = cy + (p[1] - cy) * k;
      if (y < fy) continue;
      if (!pts.length) {
        // Schnittpunkt mit dem Boden
        const q = secPt(sec, half[i + 1]);
        const yq = cy + (q[1] - cy) * k;
        const f = (fy - yq) / (y - yq);
        pts.push([lerp(q[0], p[0], f) * k, fy]);
      }
      pts.push([p[0] * k, y]);
    }
    const outline = [[0.28, fy], ...pts, ...pts.slice(0, -1).reverse().map(([x, y]) => [-x, y]), [-0.28, fy], [-0.28, doorH], [0.28, doorH]];
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.08, bevelEnabled: false });
    addGeo(cabin, g.translate(0, 0, dir > 0 ? z : z - 0.08), WOOD);
    const wz = z + dir * 0.04;
    for (const x of [0.29, -0.29]) box(cabin, x, (fy + doorH) / 2, wz + dir * 0.045, 0.03, doorH - fy, 0.02, GOLD_M);
    box(cabin, 0, doorH + 0.01, wz + dir * 0.045, 0.61, 0.03, 0.02, GOLD_M);
  }
  // hinten: Tür zum Waschraum (zu)
  box(cabin, 0, (fy + topY - 0.5) / 2, zB + 0.03, 0.56, topY - 0.5 - fy, 0.04, WOOD_L);
  box(cabin, 0.2, fy + 1.0, zB + 0.06, 0.04, 0.12, 0.04, GOLD_M);
}

// ---------------------------------------------------------------- Einrichtung

/** Clubsessel: Blickrichtung dir (+1 = nach vorne/+z, −1 = nach hinten). */
function seat(s, x, fy, z, dir, hex = LEATHER) {
  const d = dir;
  box(s, x, fy + 0.13, z, 0.62, 0.26, 0.6, WOOD); // Sockel
  box(s, x, fy + 0.34, z + d * 0.03, 0.58, 0.16, 0.6, hex); // Sitzkissen
  box(s, x, fy + 0.72, z - d * 0.27, 0.58, 0.68, 0.16, hex, d * 8); // Lehne
  box(s, x, fy + 1.1, z - d * 0.31, 0.36, 0.16, 0.13, LEATHER_D, d * 8); // Kopfstütze
  for (const sx of [-1, 1]) {
    box(s, x + sx * 0.33, fy + 0.5, z, 0.11, 0.2, 0.58, hex); // Armlehnen
    box(s, x + sx * 0.33, fy + 0.605, z + d * 0.05, 0.1, 0.012, 0.4, GOLD_M);
  }
}

function table(s, x, fy, z, w, l) {
  box(s, x, fy + 0.72, z, w, 0.04, l, WOOD_L);
  box(s, x, fy + 0.695, z, w + 0.02, 0.012, l + 0.02, GOLD_M);
  box(s, x, fy + 0.36, z, 0.1, 0.7, 0.1, '#8d8f92');
  box(s, x, fy + 0.02, z, 0.36, 0.03, 0.36, '#8d8f92');
}

function sofa(s, x, fy, z0, z1, side) {
  const l = z0 - z1;
  const zc = (z0 + z1) / 2;
  box(s, x, fy + 0.16, zc, 0.6, 0.32, l, WOOD);
  box(s, x - side * 0.03, fy + 0.4, zc, 0.56, 0.16, l - 0.1, LEATHER);
  box(s, x + side * 0.24, fy + 0.72, zc, 0.14, 0.62, l - 0.1, LEATHER, 0, 0, side * 10);
  for (const zz of [z0 - 0.06, z1 + 0.06]) box(s, x, fy + 0.52, zz, 0.6, 0.26, 0.12, LEATHER_D);
  for (let k = 0; k < 3; k++) box(s, x + side * 0.12, fy + 0.62, lerp(z0, z1, (k + 0.5) / 3), 0.14, 0.26, 0.4, '#c9a55c', 0, 0, side * 12); // Kissen
}

function cabinet(s, x, fy, z0, z1, h = 0.95) {
  const zc = (z0 + z1) / 2;
  box(s, x, fy + h / 2, zc, 0.5, h, z0 - z1, WOOD);
  box(s, x, fy + h + 0.015, zc, 0.52, 0.03, z0 - z1 + 0.02, '#e9e1d3'); // Marmorplatte
  box(s, x, fy + h * 0.55, zc, 0.505, 0.012, z0 - z1 - 0.06, GOLD_M);
}

function furnish(kind, S, s) {
  const fy = S.floor;
  const sx = 0.56;
  if (kind === 'jet') {
    // vorne: Bordküche rechts (gegenüber der Tür)
    cabinet(s, -0.7, fy, 5.95, 4.95, 1.0);
    box(s, -0.63, fy + 1.4, 5.45, 0.38, 0.4, 0.95, WOOD); // Hängeschrank (unter der Deckenrundung)
    // Club 1 (Fenster 1–2) und Club 2 (Fenster 3–4), je mit Tischen
    for (const [za, zb] of [[4.25, 2.95], [2.0, 0.7]]) {
      for (const x of [sx, -sx]) {
        seat(s, x, fy, za, -1);
        seat(s, x, fy, zb, 1);
        table(s, x * 1.05, fy, (za + zb) / 2, 0.52, 0.62);
      }
    }
    // hinten: Sofa links, Sideboard mit Bildschirm rechts, zwei Sessel
    sofa(s, 0.66, fy, -0.4, -3.1, 1);
    cabinet(s, -0.7, fy, -0.5, -1.9, 0.7);
    box(s, -0.88, fy + 1.0, -1.2, 0.04, 0.5, 0.85, '#101418');
    seat(s, -sx, fy, -2.55, 1);
    seat(s, -sx, fy, -3.65, 1);
  } else {
    cabinet(s, -0.6, fy, 4.15, 3.35, 0.95);
    for (const x of [sx * 0.95, -sx * 0.95]) {
      seat(s, x, fy, 2.55, -1);
      seat(s, x, fy, 1.25, 1);
      table(s, x * 1.05, fy, 1.9, 0.5, 0.6);
    }
    sofa(s, 0.6, fy, -0.2, -2.5, 1);
    seat(s, -sx * 0.95, fy, -0.65, 1);
    seat(s, -sx * 0.95, fy, -1.85, 1);
  }
}

/** Cockpit: Sitze, Instrumentenbrett mit Bildschirmen und Blendschutz, Mittelkonsole, Steuerhörner. */
function cockpit(S, s) {
  const f = S.cockpitFloor;
  const zc = S.cabin.z0 + 1.3; // Sitze
  const zp = zc + 1.0; // Instrumentenbrett
  // halbe Breite der Innenverkleidung (8 cm innen) in Höhe y bei z (0, wenn dort zu niedrig)
  const innerX = (z, y) => {
    const sec = sectionAt(S.keys, z);
    const k = 1 - 0.08 / sec[0];
    const cy = (sec[1] + sec[2]) / 2;
    const yo = cy + (y - cy) / k;
    if (yo >= sec[1] || yo <= sec[2]) return 0;
    return secPt(sec, angForY(sec, yo))[0] * k;
  };
  // Boden
  const fz0 = S.cabin.z0;
  const fz1 = zp + 0.1;
  for (let k = 0; k < 6; k++) {
    // folgt der Rumpfbreite (ein gerader Kasten schaute vorne unten heraus)
    const z0 = lerp(fz0, fz1, k / 6);
    const z1 = lerp(fz0, fz1, (k + 1) / 6);
    const w0 = innerX(z0, f) + 0.02;
    const w1 = innerX(z1, f) + 0.02;
    tri(s, [-w0, f, z0], [w0, f, z0], [w1, f, z1], '#2a2b2e', [0, 1, 0]);
    tri(s, [-w0, f, z0], [w1, f, z1], [-w1, f, z1], '#2a2b2e', [0, 1, 0]);
  }
  for (const x of [0.45, -0.45]) {
    box(s, x, f + 0.2, zc, 0.5, 0.4, 0.5, '#1c1d20');
    box(s, x, f + 0.48, zc + 0.02, 0.5, 0.14, 0.52, LEATHER);
    box(s, x, f + 0.9, zc - 0.25, 0.5, 0.75, 0.13, LEATHER, -10);
    box(s, x, f + 1.33, zc - 0.3, 0.3, 0.16, 0.12, LEATHER_D, -10);
    box(s, x, f + 0.9, zc - 0.17, 0.02, 0.7, 0.01, GOLD_M, -10);
    // Steuerhorn
    rod(s, [x, f + 0.5, zp - 0.05], [x, f + 0.8, zp - 0.36], 0.03, 0.03, '#202124');
    box(s, x, f + 0.84, zp - 0.38, 0.34, 0.05, 0.05, '#202124');
    box(s, x - 0.16, f + 0.91, zp - 0.38, 0.05, 0.16, 0.05, '#202124');
    box(s, x + 0.16, f + 0.91, zp - 0.38, 0.05, 0.16, 0.05, '#202124');
  }
  // Blendschutz: waagerechte Abdeckung knapp unter der Unterkante der Frontscheibe, bis nach vorne
  // an die Haut – verdeckt die Nase von innen
  const secP = sectionAt(S.keys, zp);
  const yG = secPt(secP, S.shield.ang)[1] - 0.05;
  const up = [0, 1, 0];
  let za = zp;
  let wa = innerX(za, yG);
  for (let z = zp + 0.05; wa > 0; z += 0.05) {
    const wb = innerX(z, yG);
    tri(s, [-wa, yG, za], [wa, yG, za], [wb, yG, z], '#121315', up);
    tri(s, [-wa, yG, za], [wb, yG, z], [-wb, yG, z], '#121315', up);
    za = z;
    wa = wb;
  }
  // Instrumentenbrett (zum Piloten geneigt) mit vier Bildschirmen
  const y0 = f + 0.3;
  const pw = Math.min(innerX(zp, y0), innerX(zp, yG)) * 2 - 0.04;
  box(s, 0, (y0 + yG) / 2, zp + 0.06, pw, yG - y0, 0.14, '#1b1c1f', -8);
  box(s, 0, yG - 0.015, zp - 0.02, pw, 0.03, 0.12, '#121315');
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * (pw / 4);
    const yc = yG - 0.24;
    box(s, x, yc, zp - 0.02, pw / 4 - 0.06, 0.3, 0.012, '#1d3b5c', -8);
    box(s, x, yc + 0.05, zp - 0.028, pw / 4 - 0.1, 0.12, 0.004, '#3f86c4', -8);
  }
  // Mittelkonsole mit Schubhebeln
  box(s, 0, f + 0.35, zp - 0.45, 0.3, 0.5, 0.8, '#1b1c1f');
  box(s, 0, f + 0.61, zp - 0.45, 0.24, 0.02, 0.5, '#26282c');
  for (const x of [-0.05, 0.05]) {
    rod(s, [x, f + 0.62, zp - 0.4], [x, f + 0.8, zp - 0.45], 0.015, 0.015, '#b9bcc0');
    box(s, x, f + 0.81, zp - 0.45, 0.06, 0.04, 0.06, '#d9d9d9');
  }
}

// ---------------------------------------------------------------- Flügel, Leitwerk, Triebwerke

function buildWings(S, L, body) {
  const G = S.wing;
  const sec = (x) => {
    const ax = Math.min(Math.abs(x), G.tipX);
    const f = Math.max(0, (ax - G.rootX) / (G.tipX - G.rootX));
    return { le: G.rootLE - Math.max(0, ax - G.rootX) * G.sweep, c: lerp(G.rootC, G.tipC, f), y: G.rootY + Math.max(0, ax - G.rootX) * G.dihedral, t: lerp(G.t, 0.085, f) };
  };
  const xs = [-G.tipX, -(G.tipX * 0.62), -(G.rootX + 1.2), -G.rootX, G.rootX, G.rootX + 1.2, G.tipX * 0.62, G.tipX];
  const rings = xs.map((x) => {
    const s = sec(x);
    return airfoil(s.c, s.t, 0.02).map(([u, v]) => [x, s.y + v, s.le - u]);
  });
  loft(rings, () => L.main, body, body);
  // Winglets: aus der Flügelspitze nach oben gebogen, nach hinten gepfeilt
  const T = sec(G.tipX);
  const WL = S.winglet;
  for (const sx of [-1, 1]) {
    const hs = [0, 0.12, 0.3, 0.6, WL.h * 0.75, WL.h];
    const wr = hs.map((h, k) => {
      const f = h / WL.h;
      const bend = Math.sin(Math.min(1, h / 0.35) * Math.PI / 2);
      const c = lerp(T.c, WL.c1, Math.min(1, f * 1.1));
      const le = T.le - h * WL.rake;
      const ox = sx * (G.tipX + 0.18 * bend);
      const oy = T.y + h * bend;
      const prof = k === 0 ? airfoil(T.c, T.t, 0.02) : airfoil(c, 0.09, 0);
      return prof.map(([u, v]) => {
        // Profilebene kippt von waagerecht (Flügel) nach senkrecht (Winglet)
        const nx = sx * Math.sin(bend * Math.PI / 2) * -1;
        const ny = Math.cos(bend * Math.PI / 2);
        return [ox + v * -nx, oy + v * ny, le - u];
      });
    });
    loft(wr, (i) => (i >= hs.length - 2 ? L.accent : L.main), body, body);
    cap(wr[wr.length - 1], L.accent, body, [0, 1, 0]);
    addGeo(body, new THREE.BoxGeometry(0.06, 0.08, 0.18).translate(sx * (G.tipX + 0.05), T.y + 0.05, T.le - 0.12), sx > 0 ? '#e0241b' : '#1fbf4a');
  }
  // Rumpf-Flügel-Verkleidung (Bauch)
  const fr = S.fairing;
  addGeo(body, new THREE.SphereGeometry(1, 24, 12).scale(fr.rx, fr.ry, fr.rz).translate(0, fr.y, fr.z), L.belly);
}

function buildTail(S, L, body) {
  const Fn = S.fin;
  const n = Fn.y.length;
  const y0 = Fn.y[0];
  const y1 = Fn.y[n - 1];
  const rings = Fn.y.map((y) => {
    const f = clamp((y - y0) / (y1 - y0), 0, 1);
    const c = lerp(Fn.c0, Fn.c1, f);
    const le = lerp(Fn.le0, Fn.le1, f);
    return airfoil(c, 0.11, 0).map(([u, v]) => [v, y, le - u]);
  });
  loft(rings, (i) => (i >= Fn.gold[0] && i < Fn.gold[1] ? L.accent : L.main), body, body);
  cap(rings[n - 1], L.main, body, [0, 1, 0]);
  const St = S.stab;
  const xs = [-St.half - 0.08, -St.half, -0.35, 0.35, St.half, St.half + 0.08];
  const sr = xs.map((x) => {
    const f = Math.min(1, Math.abs(x) / St.half);
    const tip = Math.abs(x) > St.half;
    const c = tip ? St.c1 * 0.7 : lerp(St.c0, St.c1, f);
    const le = lerp(St.le0, St.le1, f) - (tip ? 0.1 : 0);
    return airfoil(c, 0.09, 0).map(([u, v]) => [x, St.y - Math.abs(x) * 0.015 + v * (tip ? 0.6 : 1), le - u]);
  });
  loft(sr, () => L.main, body, body);
  cap(sr[0], L.accent, body, [-1, 0, 0]);
  cap(sr[sr.length - 1], L.accent, body, [1, 0, 0]);
  // Spitzkörper am Leitwerkskreuz (gold)
  lathe(body, 0, St.y + 0.02, [[St.le0 + 0.25, 0.02], [St.le0 - 0.2, 0.15], [St.le0 - 1.0, 0.17], [St.le1 - 0.6, 0.1], [St.le1 - 0.9, 0.02]], L.accent, 14);
  addGeo(body, new THREE.BoxGeometry(0.08, 0.08, 0.16).translate(0, St.y + 0.02, St.le1 - 0.95), '#f2f2f2'); // Blitzlicht
}

function buildEngines(S, L, body) {
  const E = S.engine;
  const P = S.pylon;
  for (const sx of [-1, 1]) {
    const cx = sx * E.x;
    // Gondel in Abschnitten: vorne verchromte Lippe, goldener Ring, sonst Hausfarbe
    const pr = E.prof;
    const cols = pr.slice(0, -1).map((_, k) => (k === 0 ? '#d8dadd' : k >= E.band[0] && k < E.band[1] ? L.accent : L.main));
    lathe(body, cx, E.y, pr, cols, 22);
    const z0 = pr[0][0];
    const r0 = pr[0][1];
    disc(body, cx, E.y, z0 - 0.06, r0 * 0.98, '#111214', 1, 22); // Einlauf
    lathe(body, cx, E.y, [[z0 + 0.02, 0.01], [z0 - 0.04, 0.12], [z0 - 0.1, 0.16]], '#b9bcc0', 14); // Spinner
    const zN = pr[pr.length - 1][0];
    const rN = pr[pr.length - 1][1];
    disc(body, cx, E.y, zN + 0.02, rN * 0.98, '#191a1c', -1, 20);
    lathe(body, cx, E.y, [[zN + 0.03, rN * 0.55], [zN - 0.25, rN * 0.35], [zN - 0.4, 0.02]], '#3a3532', 14); // Düsenkegel
    // Pylon zum Rumpf
    const pr2 = [P.x0, (P.x0 + P.x1) / 2, P.x1].map((x) => airfoil(P.c, 0.12, 0).map(([u, v]) => [sx * x, P.y + v, P.le - u]));
    loft(pr2, () => L.main, body, body);
  }
}

// ---------------------------------------------------------------- Fahrwerk und Treppe

function buildGear(S, L) {
  const G = S.gear;
  const nose = makeSink();
  const side = { 1: makeSink(), [-1]: makeSink() };
  const wheel = (g, x, y, z, r, w) => {
    addGeo(g, new THREE.CylinderGeometry(r, r, w, 18).rotateZ(Math.PI / 2).translate(x, y, z), '#1b1b1c');
    addGeo(g, new THREE.CylinderGeometry(r * 0.55, r * 0.55, w + 0.02, 12).rotateZ(Math.PI / 2).translate(x, y, z), '#c3c6ca');
  };
  for (const sx of [-0.15, 0.15]) wheel(nose, sx, G.noseR, G.noseZ, G.noseR, 0.17);
  rod(nose, [0, G.noseTop, G.noseZ + 0.05], [0, G.noseR, G.noseZ], 0.06, 0.06, '#d2d4d7');
  box(nose, 0, G.noseR + 0.12, G.noseZ, 0.34, 0.04, 0.1, '#d2d4d7');
  for (const sx of [-1, 1]) {
    const g = side[sx];
    const x = sx * G.mainX;
    for (const o of [-0.17, 0.17]) wheel(g, x + o, G.mainR, G.mainZ, G.mainR, 0.24);
    rod(g, [x - sx * 0.08, G.mainTop, G.mainZ + 0.1], [x, G.mainR, G.mainZ], 0.08, 0.08, '#d2d4d7');
    box(g, x, G.mainR + 0.05, G.mainZ, 0.62, 0.05, 0.12, '#d2d4d7');
    box(g, x + sx * 0.3, (G.mainTop + G.mainR) / 2 + 0.15, G.mainZ, 0.04, 0.6, 0.62, L.main); // Klappe
  }
  return [
    { geo: sinkGeometry(nose), pivot: [0, G.noseTop, G.noseZ + 0.05], axis: 'x', angle: -Math.PI / 2, hide: false },
    { geo: sinkGeometry(side[1]), pivot: [G.mainX - 0.08, G.mainTop, G.mainZ + 0.1], axis: 'z', angle: -Math.PI * 0.49, hide: false },
    { geo: sinkGeometry(side[-1]), pivot: [-G.mainX + 0.08, G.mainTop, G.mainZ + 0.1], axis: 'z', angle: Math.PI * 0.49, hide: false },
  ];
}

/** Maße der Treppe an der Tür: Schwelle, Stufen, Winkel offen/zu (Drehung um die Schwelle). */
function stairDims(S) {
  const D = S.door;
  const zc = (D.z0 + D.z1) / 2;
  const C = sectionAt(S.keys, zc);
  const sill = secPt(C, angForY(C, D.yBot));
  const top = secPt(C, angForY(C, D.yTop));
  const n = 6;
  const run = 0.28;
  const rise = D.yBot / (n + 1);
  return {
    x: sill[0], y: D.yBot, z: zc, w: D.z0 - D.z1, n, run, rise,
    pitch: Math.hypot(run, rise), open: -Math.atan2(rise, run), closed: Math.atan2(top[1] - sill[1], top[0] - sill[0]),
    floor: S.floor,
  };
}

/**
 * Treppe = heruntergeklappte Tür. Zwei Teile in Türkoordinaten (Schwelle = Ursprung, +x die Treppe
 * hinab, +y nach oben von der Treppe weg): oben Türblatt mit vier Stufen, unten zwei Stufen, die sich
 * beim Schließen hineinschieben.
 */
function buildStairs(S, L, door) {
  const M = stairDims(S);
  const upper = makeSink();
  const lower = makeSink();
  // Türblatt aus der geschlossenen Lage in Türkoordinaten drehen
  const c = Math.cos(-M.closed);
  const s = Math.sin(-M.closed);
  for (let k = 0; k < door.pos.length; k += 3) {
    const x = door.pos[k] - M.x;
    const y = door.pos[k + 1] - M.y;
    upper.pos.push(x * c - y * s, x * s + y * c, door.pos[k + 2] - M.z);
    const nx = door.nor[k];
    const ny = door.nor[k + 1];
    upper.nor.push(nx * c - ny * s, nx * s + ny * c, door.nor[k + 2]);
    upper.col.push(door.col[k], door.col[k + 1], door.col[k + 2]);
  }
  const tilt = -M.open / D2R;
  const P = M.pitch;
  const split = 4;
  const hw = M.w / 2 - 0.07;
  const step = (sink, k, w) => {
    // Stufe k (0 = oben): Mitte auf der Treppenlinie, waagerecht wenn die Treppe unten ist
    const x = (k + 1) * P;
    box(sink, x, 0.05, 0, 0.27, 0.035, w * 2, '#35302c', 0, 0, tilt);
    const nx = Math.cos(tilt * D2R);
    const ny = Math.sin(tilt * D2R);
    box(sink, x + nx * 0.135, 0.05 + ny * 0.135, 0, 0.018, 0.045, w * 2, L.accent, 0, 0, tilt); // Goldkante
  };
  for (let k = 0; k < split; k++) step(upper, k, hw - 0.02);
  for (let k = split; k < M.n; k++) step(lower, k, hw - 0.055);
  const u1 = split * P + 0.16;
  const l0 = (split - 0.6) * P;
  const l1 = M.n * P + 0.2;
  for (const o of [-1, 1]) {
    box(upper, u1 / 2 + 0.03, 0.03, o * hw, u1 - 0.06, 0.15, 0.03, L.main);
    box(lower, (l0 + l1) / 2, 0.03, o * (hw - 0.034), l1 - l0, 0.11, 0.026, '#8d9095');
    box(lower, l1 - 0.02, -0.02, o * (hw - 0.034), 0.08, 0.05, 0.07, '#1b1b1c', 0, 0, tilt); // Gummifuß
    // Geländer: Stützen und Handlauf, der untere Teil schiebt sich mit
    const h = 0.74;
    for (const x of [0.14, u1 - 0.12]) rod(upper, [x, 0.06, o * hw], [x + 0.1, h, o * hw], 0.013, 0.013, '#d2d4d7', 6);
    rod(upper, [0.2, h, o * hw], [u1 + 0.02, h, o * hw], 0.018, 0.018, '#e0c07a', 7);
    rod(lower, [l0 + 0.1, h - 0.03, o * (hw - 0.03)], [l1 - 0.22, h - 0.03, o * (hw - 0.03)], 0.014, 0.014, '#e0c07a', 7);
    rod(lower, [l1 - 0.22, h - 0.03, o * (hw - 0.03)], [l1 - 0.3, 0.05, o * (hw - 0.03)], 0.013, 0.013, '#d2d4d7', 6);
  }
  return { ...M, slide: 2 * P, upper: sinkGeometry(upper), lower: sinkGeometry(lower) };
}

// ---------------------------------------------------------------- Zusammenbau

/**
 * Baut einen Privatjet. kind: 'jet' (groß) | 'jetS' (sportlich).
 * @returns {{ body, bodyPark, glass, cabin, gear, stairs, prop: null }}
 *   body/bodyPark: lackierte Teile (Flug: Tür zu; geparkt: Tür offen)
 *   stairs: Treppe (= Türblatt) in zwei beweglichen Teilen samt Maßen, stairs.down = heruntergeklappt
 *   glass: alle Scheiben (getönt, durchsichtig); cabin: Innenraum (matt)
 */
export function buildLuxuryJet(kind, livery) {
  const S = SPECS[kind];
  const L = livery || JET_LIVERY[kind];
  const out = {};
  for (const park of [false, true]) {
    const body = makeSink();
    const glass = makeSink();
    const cabin = makeSink();
    const door = park && S.stair ? makeSink() : null;
    buildFuselage(S, L, { body, glass, cabin, door }, park);
    if (!park) {
      furnish(kind, S, cabin);
      cockpit(S, cabin);
      out.glass = sinkGeometry(glass);
      out.cabin = sinkGeometry(cabin);
    }
    buildWings(S, L, body);
    buildTail(S, L, body);
    buildEngines(S, L, body);
    if (door) {
      const st = buildStairs(S, L, door);
      const M = new THREE.Matrix4().makeRotationZ(st.open).setPosition(st.x, st.y, st.z);
      st.down = [st.upper.clone().applyMatrix4(M), st.lower.clone().applyMatrix4(M)];
      out.stairs = st;
    }
    out[park ? 'bodyPark' : 'body'] = sinkGeometry(body);
  }
  out.gear = buildGear(S, L);
  out.prop = null;
  return out;
}

export const JET_SPECS = SPECS;

/**
 * Maße für Flugmodell und Kollision, aus dem Bauplan abgeleitet (passt so immer zum Modell).
 * Kästen: [x, z, halbe Breite, halbe Länge, minY, maxY] in Flugzeug-Koordinaten.
 */
export function jetLayout(kind) {
  const S = SPECS[kind];
  const K = S.keys;
  const G = S.gear;
  const Wg = S.wing;
  const E = S.engine;
  const Fn = S.fin;
  const St = S.stab;
  const nose = K[0][0];
  const tail = K[K.length - 1][0];
  const C = sectionAt(K, 0);
  // Flügel: Vorder-/Hinterkante bei Spannweite x
  const le = (x) => Wg.rootLE - Math.max(0, x - Wg.rootX) * Wg.sweep;
  const te = (x) => le(x) - lerp(Wg.rootC, Wg.tipC, Math.max(0, (x - Wg.rootX) / (Wg.tipX - Wg.rootX)));
  const wy = (x) => Wg.rootY + Math.max(0, x - Wg.rootX) * Wg.dihedral;
  const xm = Wg.tipX * 0.5;
  const tipY = wy(Wg.tipX);
  const tipZ = (le(Wg.tipX) + te(Wg.tipX)) / 2;
  const ez0 = E.prof[0][0];
  const ez1 = E.prof[E.prof.length - 1][0];
  const er = Math.max(...E.prof.map((p) => p[1]));
  const finTop = Fn.y[Fn.y.length - 1];
  const finZ0 = Fn.le0;
  const finZ1 = Fn.le1 - Fn.c1;
  const stZ0 = St.le0;
  const stZ1 = St.le1 - St.c1;
  const boxes = [
    [0, (nose + tail) / 2, C[0], (nose - tail) / 2 - 0.15, -1, C[1]], // Rumpf
    [0, (le(xm) + te(xm)) / 2 + 0.2, xm, (le(0) - te(xm)) / 2 + 0.1, wy(0) - 0.25, wy(xm) + 0.3], // Flügel innen
    ...[1, -1].map((s) => [s * (xm + Wg.tipX) / 2, (le(xm) + te(Wg.tipX)) / 2, (Wg.tipX - xm) / 2, (le(xm) - te(Wg.tipX)) / 2, wy(xm) - 0.2, tipY + 0.3]),
    ...[1, -1].map((s) => [s * (Wg.tipX + 0.12), tipZ - S.winglet.rake * 0.5, 0.14, (le(Wg.tipX) - te(Wg.tipX)) / 2 + 0.3, tipY, tipY + S.winglet.h + 0.05]), // Winglets
    ...[1, -1].map((s) => [s * E.x, (ez0 + ez1) / 2, er, (ez0 - ez1) / 2, E.y - er, E.y + er]), // Triebwerke
    [0, (finZ0 + finZ1) / 2, 0.25, (finZ0 - finZ1) / 2, Fn.y[0], finTop + 0.05], // Seitenleitwerk
    [0, (stZ0 + stZ1) / 2, St.half + 0.1, (stZ0 - stZ1) / 2, St.y - 0.25, St.y + 0.25], // Höhenleitwerk
  ];
  // Pilotensitz und Augenpunkt (Cockpit), Tür mit Treppe links vorne
  const f = S.cockpitFloor;
  const zc = S.cabin.z0 + 1.3;
  const D = S.door;
  const DC = sectionAt(K, (D.z0 + D.z1) / 2);
  const sill = secPt(DC, angForY(DC, D.yBot))[0];
  const tailBot = (z) => sectionAt(K, z)[2];
  return {
    mainZ: G.mainZ, noseZ: G.noseZ, track: G.mainX * 2, wheelBase: G.noseZ - G.mainZ,
    seat: [0.45, f + 0.55, zc], eye: [0.45, f + S.eyeUp, zc + 0.05], camTilt: 0.1,
    doors: [{ x: sill + 1.75, z: (D.z0 + D.z1) / 2 }],
    stair: S.stair ? stairDims(S) : null, stairTop: D.yTop, stairCeil: (C[1] + C[2]) / 2 + ((C[1] - C[2]) / 2) * (1 - 0.1 / C[0]),
    boxes, hl: (nose - tail) / 2, hw: Wg.tipX + 0.15,
    belly: [[0, sectionAt(K, nose - 2)[2] + 0.02, nose - 2], [0, C[2] + 0.02, 0.5], [0, tailBot(tail * 0.5) + 0.02, tail * 0.5]],
    strikes: [[Wg.tipX, tipY, tipZ], [-Wg.tipX, tipY, tipZ], [0, tailBot(tail + 0.7), tail + 0.7], [0, tailBot(tail * 0.82), tail * 0.82],
      [E.x, E.y - er, (ez0 + ez1) / 2], [-E.x, E.y - er, (ez0 + ez1) / 2]],
    probes: [[0, (K[0][2] + K[0][3]) / 2, nose], [Wg.tipX, tipY, tipZ], [-Wg.tipX, tipY, tipZ], [xm, wy(xm), le(xm)], [-xm, wy(xm), le(xm)],
      [0, finTop, finZ1 + Fn.c1 * 0.5], [St.half, St.y, St.le1 - St.c1 * 0.5], [-St.half, St.y, St.le1 - St.c1 * 0.5],
      [0, C[2], 0.5], [0, C[1], 3], [E.x, E.y + er, (ez0 + ez1) / 2], [-E.x, E.y + er, (ez0 + ez1) / 2],
      [Wg.tipX + 0.15, tipY + S.winglet.h, tipZ - S.winglet.rake], [-(Wg.tipX + 0.15), tipY + S.winglet.h, tipZ - S.winglet.rake]],
  };
}
