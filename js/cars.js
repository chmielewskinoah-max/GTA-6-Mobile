import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Sechs eigene Sportwagen-Modelle aus Querschnitten (Loft) und Primitiven.
// Jedes Modell besteht aus vier Geometrien (Lack, Glas, Anbauteile, Lichter)
// plus Rädern, damit alle Autos eines Typs per Instancing gezeichnet werden.
// Modelle stehen auf y = 0 und schauen nach +Z. Lokales +X = links (Fahrerseite).
//
// Fahrleistungen: an echten Daten der jeweiligen Fahrzeugklasse orientiert
// (Leistungsgewicht, 0–100, Vmax). Der Tacho zeigt 1,5-mal die Geschwindigkeit
// in der Spielwelt (SPEED_DISPLAY in traffic.js).

// ---------- Geometrie-Helfer ----------

/** Nicht-indiziert, ohne UVs (Materialien nutzen keine Texturen) – so passt alles für mergeGeometries. */
function clean(g) {
  g = g.index ? g.toNonIndexed() : g;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}
const rbox = (w, h, d, r = 0.1) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function at(g, x, y, z, rx = 0, ry = 0, rz = 0) {
  g = clean(g);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

/** Dünner Balken von a nach b. */
function beam(a, b, t) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = clean(box(t, len, t));
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

const tmp = new THREE.Color();
function tint(g, hex) {
  g = clean(g);
  tmp.set(hex);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

/**
 * Loft: verbindet Querschnitte (gleiche Punktzahl, konvex, gegen den Uhrzeigersinn von vorne
 * gesehen) entlang z zu einer geschlossenen Hülle. Flache Facetten = Low-Poly-Look.
 */
function loft(sections) {
  const pos = [];
  const p3 = (S, k) => [S.pts[k][0], S.pts[k][1], S.z];
  for (let i = 0; i < sections.length - 1; i++) {
    const A = sections[i];
    const B = sections[i + 1];
    const n = A.pts.length;
    for (let k = 0; k < n; k++) {
      const k1 = (k + 1) % n;
      pos.push(...p3(A, k), ...p3(A, k1), ...p3(B, k1));
      pos.push(...p3(A, k), ...p3(B, k1), ...p3(B, k));
    }
  }
  const cap = (S, flip) => {
    for (let k = 1; k < S.pts.length - 1; k++) {
      const tri = [p3(S, 0), p3(S, k), p3(S, k + 1)];
      if (flip) tri.reverse();
      for (const v of tri) pos.push(...v);
    }
  };
  cap(sections[sections.length - 1], false);
  cap(sections[0], true);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Stückweise lineare Interpolation über [[z, wert], ...] (z aufsteigend). */
function curve(points) {
  return (z) => {
    if (z <= points[0][0]) return points[0][1];
    for (let i = 1; i < points.length; i++) {
      const [z1, v1] = points[i];
      if (z <= z1) {
        const [z0, v0] = points[i - 1];
        return v0 + ((v1 - v0) * (z - z0)) / (z1 - z0);
      }
    }
    return points[points.length - 1][1];
  };
}

// Fahrerfigur: Oberkante des Kopfes (in Modellmaßen) und Skalierung im Auto
export const DRIVER_TOP = 0.83;
export const DRIVER_SCALE = 0.9;

const BLACK = '#121315';
const DARK = '#1c1d20';

// ---------- Modelle ----------
// top: Oberkante der Karosserie entlang z, hw: halbe Breite (Anteil von W/2),
// cabin: Glaskuppel [z, y unten, y oben, Breite unten, Breite oben] (Breite als Anteil von W/2).
// perf: Pw = Leistung je kg an den Rädern (W/kg), aT = Traktionsgrenze (m/s²),
//       vmax = echte Höchstgeschwindigkeit (km/h), brake = Bremsverzögerung im Spiel (m/s²).
// handling: grip (Querbeschleunigung), steerRate (Radeinschlag folgt), yawResp (Trägheit),
//       driftYaw, driftHold/driftLose (wie lange ein Drift hält mit/ohne Gas), slideGrip
//       (Querhaftung im Drift), power (Heck kommt bei Vollgas in Kurven), roll (Seitenneigung).
const MODELS = [
  {
    brand: 'Valtora', model: 'Fiamma', // Mittelmotor-Sportwagen, Heckantrieb
    L: 4.57, W: 1.96, r: 0.35, base: 2.6, axleF: 1.235,
    top: [[-2.285, 0.8], [-2.15, 0.87], [-1.6, 0.9], [-0.9, 0.92], [-0.3, 0.88], [0.35, 0.82], [0.9, 0.74], [1.6, 0.67], [2.1, 0.59], [2.285, 0.48]],
    hw: [[-2.285, 0.88], [-2.0, 0.97], [-1.4, 1.0], [-0.6, 0.93], [0.3, 0.93], [1.2, 0.995], [1.9, 0.95], [2.285, 0.82]],
    cabin: [[0.45, 0.79, 0.81, 0.74, 0.72], [-0.15, 0.85, 1.19, 0.8, 0.56], [-0.7, 0.89, 1.17, 0.8, 0.56], [-1.45, 0.89, 0.92, 0.62, 0.6]],
    roof: 'black', pillars: 'black',
    wing: { z: -2.02, y: 1.0, span: 1.5, chord: 0.24, up: 0.1 },
    intake: { z: -0.75, len: 0.55, y: 0.62, h: 0.22 },
    head: 'slit', tail: 'twin', vents: true, seats: 2,
    palette: ['#f5c400', '#f5c400', '#c1121f', '#c1121f', BLACK, '#f2f2f0', '#a9adb2', '#1e4fb8'],
    perf: { Pw: 299, aT: 9.7, vmax: 330, brake: 16.5 },
    handling: { grip: 25, maxSteer: 0.6, steerRate: 15, yawResp: 22, driftYaw: 2.5, driftHold: 0.6, driftLose: 2.0, slideGrip: 1.0, power: 0.5, roll: 0.005 },
  },
  {
    brand: 'Ardenza', model: 'Saetta', // V12-Keil mit großem Flügel, Allrad
    L: 4.94, W: 2.1, r: 0.36, base: 2.7, axleF: 1.37,
    top: [[-2.47, 0.79], [-2.3, 0.87], [-1.6, 0.92], [-0.9, 0.94], [-0.3, 0.88], [0.4, 0.8], [1.2, 0.68], [2.0, 0.56], [2.47, 0.44]],
    hw: [[-2.47, 0.9], [-2.1, 0.98], [-1.4, 1.0], [-0.5, 0.92], [0.3, 0.92], [1.3, 0.97], [2.1, 0.9], [2.47, 0.76]],
    cabin: [[0.78, 0.75, 0.77, 0.72, 0.7], [-0.25, 0.87, 1.14, 0.8, 0.52], [-0.75, 0.9, 1.12, 0.8, 0.52], [-1.85, 0.9, 0.93, 0.6, 0.58]],
    roof: 'paint', pillars: 'black',
    wing: { z: -2.18, y: 1.13, span: 1.9, chord: 0.32, up: 0.12 },
    intake: { z: -0.95, len: 0.75, y: 0.6, h: 0.3 },
    head: 'slit', tail: 'pair', vents: true, seats: 2,
    palette: ['#4cc21a', '#4cc21a', '#ff7a00', '#f2c200', BLACK, '#f2f2f0', '#5b2a86'],
    perf: { Pw: 267, aT: 10.0, vmax: 350, brake: 16.5 },
    handling: { grip: 26, maxSteer: 0.58, steerRate: 13, yawResp: 20, driftYaw: 2.1, driftHold: 1.1, driftLose: 2.6, slideGrip: 1.6, power: 0, roll: 0.005 },
  },
  {
    brand: 'Vossberg', model: 'Sprint RS', // Heckmotor-Coupé, Heckantrieb, sehr präzise
    L: 4.57, W: 1.9, r: 0.355, base: 2.46, axleF: 1.285,
    top: [[-2.285, 0.86], [-2.1, 0.94], [-1.5, 0.97], [-0.8, 0.96], [-0.2, 0.9], [0.4, 0.86], [1.0, 0.8], [1.8, 0.72], [2.2, 0.6], [2.285, 0.5]],
    hw: [[-2.285, 0.86], [-1.9, 0.98], [-1.3, 1.0], [-0.4, 0.9], [0.4, 0.9], [1.2, 0.97], [1.9, 0.93], [2.285, 0.8]],
    cabin: [[0.58, 0.83, 0.85, 0.74, 0.72], [0.0, 0.89, 1.32, 0.82, 0.6], [-0.55, 0.92, 1.3, 0.82, 0.6], [-1.75, 0.95, 0.98, 0.72, 0.7]],
    roof: 'paint', pillars: 'paint',
    wing: { z: -1.98, y: 1.3, span: 1.75, chord: 0.34, up: 0.1, swan: true },
    intake: null,
    head: 'round', tail: 'bar', vents: true, seats: 2,
    palette: ['#b9bdc2', '#b9bdc2', '#f2f2f0', '#c8102e', '#1f6fd1', '#3a8f3a', BLACK, '#f2d000'],
    perf: { Pw: 192, aT: 9.1, vmax: 296, brake: 17 },
    handling: { grip: 27, maxSteer: 0.6, steerRate: 17, yawResp: 24, driftYaw: 2.3, driftHold: 0.65, driftLose: 2.1, slideGrip: 1.0, power: 0.35, roll: 0.004 },
  },
  {
    brand: 'Ashcombe', model: 'Apex R', // Track-Hypercar, Heckantrieb, meisten Grip
    L: 4.74, W: 1.96, r: 0.355, base: 2.67, axleF: 1.34,
    top: [[-2.37, 0.83], [-2.2, 0.91], [-1.5, 0.92], [-0.8, 0.9], [-0.2, 0.82], [0.5, 0.74], [1.2, 0.66], [1.9, 0.56], [2.37, 0.42]],
    hw: [[-2.37, 0.9], [-2.0, 0.99], [-1.4, 1.0], [-0.5, 0.86], [0.4, 0.9], [1.3, 0.98], [2.0, 0.9], [2.37, 0.74]],
    cabin: [[0.85, 0.71, 0.73, 0.66, 0.64], [0.0, 0.81, 1.23, 0.78, 0.5], [-0.55, 0.85, 1.21, 0.78, 0.5], [-1.25, 0.89, 0.93, 0.5, 0.45]],
    roof: 'black', pillars: 'black', scoop: true,
    wing: { z: -2.02, y: 1.45, span: 1.8, chord: 0.36, up: 0.14 },
    intake: { z: -0.65, len: 0.85, y: 0.58, h: 0.36 },
    head: 'slit', tail: 'pair', vents: true, seats: 2,
    palette: ['#ff6a13', '#ff6a13', '#f2f2f0', BLACK, '#1a4fd6', '#5b5f66', '#e8c51a'],
    perf: { Pw: 354, aT: 10.0, vmax: 335, brake: 18 },
    handling: { grip: 29, maxSteer: 0.6, steerRate: 16, yawResp: 24, driftYaw: 2.2, driftHold: 0.7, driftLose: 2.2, slideGrip: 1.1, power: 0.3, roll: 0.003 },
  },
  {
    brand: 'Lamarque', model: 'Orage', // Luxus-Hypercar, Allrad, schwer, extrem schnell
    L: 4.54, W: 2.04, r: 0.37, base: 2.71, axleF: 1.32,
    top: [[-2.27, 0.86], [-2.1, 0.94], [-1.5, 0.98], [-0.9, 0.98], [-0.2, 0.9], [0.4, 0.84], [1.1, 0.77], [1.8, 0.71], [2.27, 0.6]],
    hw: [[-2.27, 0.9], [-1.9, 0.99], [-1.3, 1.0], [-0.4, 0.94], [0.4, 0.94], [1.2, 0.98], [1.9, 0.95], [2.27, 0.84]],
    cabin: [[0.58, 0.83, 0.85, 0.74, 0.72], [-0.05, 0.88, 1.21, 0.8, 0.56], [-0.6, 0.92, 1.19, 0.8, 0.56], [-1.45, 0.96, 0.99, 0.6, 0.58]],
    roof: 'paint', pillars: 'black', spine: true, cline: true,
    wing: { z: -2.02, y: 1.02, span: 1.6, chord: 0.28, up: 0.05 },
    intake: null,
    head: 'quad', tail: 'bar', grille: 'horseshoe', seats: 2,
    palette: ['#1d3fb0', '#1d3fb0', BLACK, '#f2f2f0', '#b0b4b8', '#a3101c'],
    perf: { Pw: 398, aT: 11.6, vmax: 420, brake: 16 },
    handling: { grip: 24, maxSteer: 0.58, steerRate: 12, yawResp: 17, driftYaw: 1.8, driftHold: 1.2, driftLose: 2.8, slideGrip: 1.7, power: 0, roll: 0.004 },
  },
  {
    brand: 'Ardenza', model: 'Vulcano', // Super-SUV, Allrad, schwer, mehr Seitenneigung
    L: 5.11, W: 2.02, r: 0.4, base: 3.0, axleF: 1.575, low: 0.22,
    top: [[-2.555, 1.04], [-2.4, 1.1], [-1.6, 1.12], [-0.8, 1.1], [0.2, 1.06], [0.9, 1.03], [1.6, 0.99], [2.2, 0.93], [2.555, 0.8]],
    hw: [[-2.555, 0.9], [-2.2, 0.98], [-1.4, 1.0], [-0.5, 0.95], [0.5, 0.95], [1.5, 1.0], [2.2, 0.96], [2.555, 0.86]],
    cabin: [[0.88, 1.03, 1.05, 0.82, 0.8], [0.15, 1.06, 1.64, 0.86, 0.7], [-1.3, 1.09, 1.58, 0.86, 0.68], [-2.3, 1.09, 1.14, 0.8, 0.78]],
    roof: 'black', pillars: 'black', hoodBlack: true,
    wing: { z: -1.42, y: 1.59, span: 1.35, chord: 0.18, up: 0.0, roofLip: true },
    intake: null,
    head: 'suv', tail: 'pair', grille: 'suv', seats: 4,
    palette: ['#e39a12', '#e39a12', '#f2c200', BLACK, '#f2f2f0', '#6b6f75', '#3f7f2f'],
    perf: { Pw: 164, aT: 9.5, vmax: 306, brake: 14.5 },
    handling: { grip: 21, maxSteer: 0.58, steerRate: 11, yawResp: 14, driftYaw: 1.9, driftHold: 1.0, driftLose: 2.6, slideGrip: 1.5, power: 0, roll: 0.012 },
  },
];

function buildType(d) {
  const paint = [];
  const glass = [];
  const trim = [];
  const lights = [];
  const { L, W, r } = d;
  const hwOf = curve(d.hw);
  const topOf = curve(d.top);
  const halfW = (z) => (hwOf(z) * W) / 2;
  const y0 = r * 1.15;              // Unterkante der Hauptkarosserie (Radkästen darunter offen)
  const low = d.low ?? 0.13;        // Bodenfreiheit von Schwellern / Stoßfängern
  const axleR = d.axleF - d.base;
  const roofCol = d.roof === 'black' ? BLACK : null;
  const pillarCol = d.pillars === 'black' ? BLACK : null;
  const addAccent = (g) => (pillarCol ? trim.push(tint(g, pillarCol)) : paint.push(g));

  // ----- Hauptkarosserie (Loft mit leicht eingezogenen Flanken und gewölbter Oberseite)
  const zs = new Set([...d.top.map((p) => p[0]), ...d.hw.map((p) => p[0])]);
  for (let z = -L / 2; z < L / 2; z += 0.22) zs.add(+z.toFixed(3));
  zs.add(L / 2);
  const zList = [...zs].filter((z) => z >= -L / 2 && z <= L / 2).sort((a, b) => a - b);
  const body = zList.map((z) => {
    const hw = halfW(z);
    const y1 = Math.max(topOf(z), y0 + 0.05);
    const h = y1 - y0;
    return {
      z,
      pts: [
        [-hw * 0.93, y0], [hw * 0.93, y0], [hw, y0 + h * 0.35], [hw * 0.96, y0 + h * 0.72],
        [hw * 0.8, y1], [0, y1 + 0.02], [-hw * 0.8, y1], [-hw * 0.96, y0 + h * 0.72], [-hw, y0 + h * 0.35],
      ],
    };
  });
  paint.push(loft(body));

  // ----- unterer Bereich: Schweller zwischen den Rädern, Front- und Heckschürze
  const gap = r * 1.08;
  const midLen = d.axleF - gap - (axleR + gap);
  paint.push(at(box(W * 0.93, y0 - low + 0.03, midLen), 0, (y0 + low) / 2, (d.axleF - gap + axleR + gap) / 2));
  const frontLen = L / 2 - 0.05 - (d.axleF + gap);
  paint.push(at(box(W * 0.9, y0 - low + 0.03, frontLen), 0, (y0 + low) / 2, d.axleF + gap + frontLen / 2));
  const rearLen = axleR - gap - (-L / 2 + 0.06);
  paint.push(at(box(W * 0.9, y0 - low - 0.03, rearLen), 0, (y0 + low + 0.06) / 2, -L / 2 + 0.06 + rearLen / 2));
  // Frontsplitter, Lufteinlass, Seitenschweller-Leisten, Diffusor
  trim.push(tint(at(box(W * 0.96, 0.03, 0.3), 0, low, L / 2 - 0.16), BLACK));
  trim.push(tint(at(box(W * 0.62, (y0 - low) * 0.55, 0.04), 0, low + (y0 - low) * 0.45, L / 2 - 0.04), DARK));
  for (const s of [1, -1]) {
    trim.push(tint(at(box(0.05, 0.06, midLen), s * W * 0.47, low + 0.03, (d.axleF + axleR) / 2), BLACK));
  }
  trim.push(tint(at(box(W * 0.72, (y0 - low) * 0.75, 0.05), 0, low + (y0 - low) * 0.4, -L / 2 + 0.04), DARK));
  for (const x of [-0.45, -0.15, 0.15, 0.45]) {
    trim.push(tint(at(box(0.025, 0.16, 0.22), x * W * 0.72, low + 0.08, -L / 2 + 0.12), BLACK));
  }
  // Endrohre
  for (const x of d.seats === 4 ? [-0.62, -0.48, 0.48, 0.62] : [-0.12, 0.12]) {
    trim.push(tint(at(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 10), x, low + 0.12, -L / 2 + 0.03, Math.PI / 2), '#55585e'));
  }

  // ----- Glaskuppel, Dach, Säulen
  const cab = d.cabin.map(([z, yb, yt, fb, ft]) => ({ z, yb, yt, hb: (fb * W) / 2, ht: (ft * W) / 2 }));
  const cabAsc = [...cab].sort((a, b) => a.z - b.z);
  glass.push(loft(cabAsc.map((c) => ({ z: c.z, pts: [[-c.hb, c.yb], [c.hb, c.yb], [c.ht, c.yt], [0, c.yt + 0.015], [-c.ht, c.yt]] }))));
  const [ws, rf, rr, re] = cab; // Frontscheibe unten, Dach vorne, Dach hinten, Heck unten
  // Dachfläche
  const roofG = loft([rr, rf].map((c) => ({ z: c.z, pts: [[-c.ht * 0.94, c.yt - 0.005], [c.ht * 0.94, c.yt - 0.005], [c.ht * 0.92, c.yt + 0.035], [-c.ht * 0.92, c.yt + 0.035]] })));
  if (roofCol) trim.push(tint(roofG, roofCol)); else paint.push(roofG);
  for (const s of [1, -1]) {
    // A-Säulen, Dachkanten, B-Säulen, hintere Kanten
    addAccent(beam(V(s * ws.hb, ws.yb, ws.z), V(s * rf.ht, rf.yt, rf.z), 0.07));
    addAccent(beam(V(s * rf.ht, rf.yt, rf.z), V(s * rr.ht, rr.yt, rr.z), 0.05));
    addAccent(beam(V(s * rr.hb, rr.yb, rr.z), V(s * rr.ht, rr.yt, rr.z), 0.07));
    addAccent(beam(V(s * rr.ht, rr.yt, rr.z), V(s * re.ht, re.yt, re.z), 0.06));
    // Spiegel auf kurzem Arm
    const mz = ws.z - 0.2;
    const mx = s * (halfW(mz) + 0.07);
    trim.push(tint(beam(V(s * (halfW(mz) - 0.05), topOf(mz) + 0.02, mz), V(mx, topOf(mz) + 0.1, mz - 0.02), 0.03), BLACK));
    paint.push(at(rbox(0.1, 0.09, 0.17, 0.03), mx + s * 0.03, topOf(mz) + 0.12, mz - 0.04));
  }
  if (d.scoop) trim.push(tint(at(rbox(0.32, 0.12, 0.5, 0.04), 0, rr.yt + 0.06, (rf.z + rr.z) / 2 - 0.15), BLACK));
  if (d.spine) paint.push(at(box(0.05, 0.08, Math.abs(re.z - rr.z) + 0.6), 0, (rr.yt + re.yt) / 2 + 0.04, (rr.z + re.z) / 2 - 0.25, -0.2));

  // ----- Motorhaube (schwarz beim SUV) und Lüftungsschlitze
  if (d.hoodBlack) {
    const z0 = ws.z + 0.08;
    const z1 = L / 2 - 0.25;
    const hood = [];
    for (let z = z0; z <= z1 + 1e-6; z += (z1 - z0) / 4) {
      const hw = halfW(z) * 0.78;
      const y = topOf(z) + 0.012;
      hood.push({ z, pts: [[-hw, y], [hw, y], [hw * 0.98, y + 0.02], [0, y + 0.035], [-hw * 0.98, y + 0.02]] });
    }
    trim.push(tint(loft(hood), BLACK));
  }
  if (d.vents) {
    for (const s of [1, -1]) {
      const z = d.axleF - 0.05;
      trim.push(tint(at(box(0.32, 0.02, 0.14), s * W * 0.17, topOf(z) + 0.015, z, -0.12), BLACK));
    }
  }

  // ----- seitliche Lufteinlässe hinter den Türen
  if (d.intake) {
    const { z, len, y, h } = d.intake;
    for (const s of [1, -1]) {
      const g = box(0.06, h, len).toNonIndexed();
      // vorne schräg angeschnitten
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0 && p.getY(i) < 0) p.setZ(i, p.getZ(i) - len * 0.35);
      g.computeVertexNormals();
      trim.push(tint(at(g, s * (halfW(z) * 0.985), y, z), BLACK));
    }
  }
  // geschwungene Seitenlinie (Hypercar)
  if (d.cline) {
    for (const s of [1, -1]) {
      const pts = [[0.0, topOf(0.0) - 0.04], [-0.45, topOf(-0.45) - 0.16], [-0.6, (y0 + topOf(-0.6)) / 2], [-0.45, y0 + 0.06], [-0.1, y0 + 0.02]];
      for (let i = 0; i < pts.length - 1; i++) {
        const [za, ya] = pts[i];
        const [zb, yb] = pts[i + 1];
        trim.push(tint(beam(V(s * (halfW(za) * 0.99 + 0.012), ya, za), V(s * (halfW(zb) * 0.99 + 0.012), yb, zb), 0.06), '#d7d9dc'));
      }
    }
  }

  // ----- Heckflügel
  if (d.wing) {
    const w = d.wing;
    const col = BLACK;
    trim.push(tint(at(rbox(w.span, 0.045, w.chord, 0.02), 0, w.y, w.z, -0.08), col));
    for (const s of [1, -1]) {
      trim.push(tint(at(box(0.03, 0.12, w.chord + 0.04), s * w.span / 2, w.y + 0.02, w.z), col)); // Endplatten
      if (!w.roofLip) {
        const base = topOf(w.z + (w.swan ? -0.05 : 0.05));
        const ux = s * w.span * 0.3;
        if (w.swan) trim.push(tint(beam(V(ux, base, w.z - 0.1), V(ux, w.y + 0.02, w.z + 0.08), 0.05), col));
        else trim.push(tint(beam(V(ux, base, w.z + 0.02), V(ux, w.y, w.z), 0.05), col));
      }
    }
  }

  // ----- Kühlergrill
  const frontY = topOf(L / 2 - 0.08);
  if (d.grille === 'horseshoe') {
    trim.push(tint(at(rbox(0.42, Math.max(0.2, frontY - low - 0.06), 0.05, 0.12), 0, (frontY + low) / 2 - 0.02, L / 2 - 0.02), '#cfd2d6'));
    trim.push(tint(at(rbox(0.34, Math.max(0.16, frontY - low - 0.12), 0.05, 0.1), 0, (frontY + low) / 2 - 0.03, L / 2 - 0.005), DARK));
  } else if (d.grille === 'suv') {
    trim.push(tint(at(rbox(W * 0.56, 0.3, 0.05, 0.05), 0, y0 + 0.02, L / 2 - 0.02), DARK));
  }

  // ----- Scheinwerfer und Rückleuchten
  const HEAD = '#fff4dc';
  const TAIL = '#d0101c';
  let lamps;
  const hz = L / 2 - 0.28;
  if (d.head === 'round') {
    for (const s of [1, -1]) {
      const z = L / 2 - 0.42;
      lights.push(tint(at(new THREE.CylinderGeometry(0.115, 0.115, 0.06, 16), s * (W / 2 - 0.34), topOf(z) - 0.03, z + 0.02, Math.PI / 2 - 0.55), HEAD));
    }
    lamps = { hx: W / 2 - 0.34, hy: topOf(L / 2 - 0.42) - 0.02, hz: L / 2 - 0.3 };
  } else if (d.head === 'quad') {
    for (const s of [1, -1]) {
      for (const [dx, dy] of [[0, 0], [0.11, 0], [0, -0.06], [0.11, -0.06]]) {
        lights.push(tint(at(box(0.08, 0.04, 0.06), s * (W / 2 - 0.42 + dx), topOf(hz) - 0.05 + dy, hz + 0.1), HEAD));
      }
    }
    lamps = { hx: W / 2 - 0.36, hy: topOf(hz) - 0.08, hz: hz + 0.16 };
  } else if (d.head === 'suv') {
    for (const s of [1, -1]) {
      lights.push(tint(at(box(0.5, 0.05, 0.1), s * (W / 2 - 0.36), topOf(hz) - 0.06, hz + 0.1, 0, s * 0.28), HEAD));
      lights.push(tint(beam(V(s * (W / 2 - 0.3), topOf(hz) - 0.08, hz + 0.14), V(s * (W / 2 - 0.22), topOf(hz) - 0.22, hz + 0.18), 0.04), HEAD));
    }
    lamps = { hx: W / 2 - 0.36, hy: topOf(hz) - 0.07, hz: hz + 0.2 };
  } else {
    for (const s of [1, -1]) {
      lights.push(tint(at(box(0.46, 0.045, 0.1), s * (W / 2 - 0.34), topOf(hz) - 0.04, hz + 0.05, 0.12, s * 0.32), HEAD));
    }
    lamps = { hx: W / 2 - 0.34, hy: topOf(hz) - 0.05, hz: hz + 0.12 };
  }
  const tY = topOf(-L / 2 + 0.05) - 0.09;
  if (d.tail === 'bar') {
    lights.push(tint(at(box(W * 0.84, 0.045, 0.05), 0, tY, -L / 2 - 0.005), TAIL));
  } else if (d.tail === 'twin') {
    for (const s of [1, -1]) {
      for (const dx of [0.2, 0.42]) lights.push(tint(at(new THREE.CylinderGeometry(0.07, 0.07, 0.05, 14), s * (W / 2 - dx), tY, -L / 2 - 0.005, Math.PI / 2), TAIL));
    }
  } else {
    for (const s of [1, -1]) lights.push(tint(at(box(0.44, 0.055, 0.05), s * (W / 2 - 0.3), tY, -L / 2 - 0.005, 0, 0, s * 0.06), TAIL));
  }
  Object.assign(lamps, { tx: W / 2 - 0.3, ty: tY, tz: -L / 2 - 0.06 });

  // ----- Innenraum: dunkler Boden, Armaturenbrett, Sitze. Der Fahrer sitzt so tief, dass der Kopf unter dem Dach bleibt.
  const roofY = Math.min(rf.yt, rr.yt);
  const seatZ = rr.z + (rf.z - rr.z) * 0.38;
  const seatX = Math.min(W / 2 - 0.52, rf.ht - 0.2);
  const belt = topOf(seatZ);
  const seatY = roofY - 0.1 - DRIVER_TOP * DRIVER_SCALE;
  {
    const IN = '#262321';
    const SEAT = '#2c2826';
    const floorZ0 = re.z + 0.1;
    const floorZ1 = ws.z - 0.05;
    trim.push(tint(at(box(Math.min(ws.hb, rr.hb) * 1.8, 0.012, floorZ1 - floorZ0), 0, belt + 0.008, (floorZ0 + floorZ1) / 2), IN));
    const wheelZ = seatZ + 0.42 * DRIVER_SCALE;
    const dashFront = ws.z - 0.04;
    const dashBack = Math.max(dashFront - 0.45, wheelZ + 0.1);
    if (dashFront - dashBack > 0.08) trim.push(tint(at(box(ws.hb * 1.7, 0.12, dashFront - dashBack), 0, topOf(dashBack) + 0.06, (dashFront + dashBack) / 2), '#1b1b1d'));
    const back = Math.min(0.42, roofY - belt - 0.12);
    for (const x of [seatX, -seatX]) {
      trim.push(tint(at(rbox(0.46, back, 0.1, 0.04), x, belt + back / 2 - 0.04, seatZ - 0.2, -0.2), SEAT));
      if (roofY - belt > 0.5) trim.push(tint(at(rbox(0.24, 0.13, 0.08, 0.03), x, belt + back - 0.02, seatZ - 0.25, -0.2), SEAT));
    }
    if (d.seats === 4) {
      const rz = rr.z - 0.05;
      trim.push(tint(at(rbox(rr.hb * 1.6, back, 0.1, 0.04), 0, topOf(rz) + back / 2 - 0.04, rz - 0.1, -0.2), SEAT));
    }
  }

  const wheels = [];
  const wx = W / 2 - 0.13;
  for (const s of [1, -1]) {
    wheels.push({ x: s * wx, z: d.axleF, front: true });
    wheels.push({ x: s * wx, z: axleR, front: false });
  }

  return {
    name: `${d.brand} ${d.model}`,
    brand: d.brand,
    model: d.model,
    length: L,
    width: W,
    seat: { x: seatX, y: seatY, z: seatZ },
    door: { x: W / 2 + 0.75, z: seatZ },
    windowPos: { x: W / 2, y: belt + (roofY - belt) * 0.45, z: seatZ + 0.15 },
    lamps,
    wheelR: r,
    base: d.base,
    wheels,
    palette: d.palette,
    perf: d.perf,
    handling: d.handling,
    paintGeo: mergeGeometries(paint),
    glassGeo: mergeGeometries(glass),
    trimGeo: mergeGeometries(trim),
    lightsGeo: mergeGeometries(lights),
  };
}

/** Rad mit Radius 1 (wird pro Instanz skaliert), Achse entlang X. Flache Reifenflanke, dunkle Felge. */
function wheelGeometry() {
  const tire = tint(at(new THREE.CylinderGeometry(1, 1, 0.7, 20), 0, 0, 0, 0, 0, Math.PI / 2), '#161618');
  const rim = tint(at(new THREE.CylinderGeometry(0.74, 0.74, 0.72, 16), 0, 0, 0, 0, 0, Math.PI / 2), '#2a2c30');
  // fünf Speichen je Seite, in der Felgenebene (x = Radachse)
  const spokes = [];
  for (const side of [1, -1]) {
    for (let i = 0; i < 5; i++) {
      const g = clean(box(0.04, 0.7, 0.13));
      g.translate(0, 0.37, 0);
      g.rotateX((i / 5) * Math.PI * 2);
      g.translate(side * 0.365, 0, 0);
      spokes.push(tint(g, '#3b3e44'));
    }
  }
  const hub = tint(at(new THREE.CylinderGeometry(0.16, 0.16, 0.76, 8), 0, 0, 0, 0, 0, Math.PI / 2), '#55585e');
  return mergeGeometries([tire, rim, ...spokes, hub]);
}

/**
 * Fahrer als Oberkörper (sitzend, Hände am Lenkrad). Ursprung = Sitzfläche.
 * Weiß = wird per Instanzfarbe eingefärbt (Oberteil), feste Farben für Haut/Haare
 * stecken in einer zweiten Geometrie (Kopf), die per Hautfarbe eingefärbt wird.
 */
export function driverGeometries() {
  const torso = mergeGeometries([
    tint(at(rbox(0.42, 0.5, 0.24, 0.07), 0, 0.27, 0), '#ffffff'),
    tint(at(rbox(0.1, 0.36, 0.1, 0.04), 0.21, 0.36, 0.16, -1.1, 0, 0), '#ffffff'),
    tint(at(rbox(0.1, 0.36, 0.1, 0.04), -0.21, 0.36, 0.16, -1.1, 0, 0), '#ffffff'),
  ]);
  const head = mergeGeometries([
    tint(at(rbox(0.2, 0.24, 0.22, 0.06), 0, 0.66, 0), '#ffffff'),
    tint(at(rbox(0.1, 0.1, 0.1, 0.03), 0, 0.53, 0), '#ffffff'),
    // Haare (dunkel, Hautfarbe wirkt kaum)
    tint(at(rbox(0.22, 0.08, 0.24, 0.04), 0, 0.79, -0.01), '#2a2a2a'),
    tint(at(box(0.22, 0.16, 0.05), 0, 0.71, -0.11), '#2a2a2a'),
    // Lenkrad
    tint(at(new THREE.TorusGeometry(0.16, 0.025, 6, 16), 0, 0.42, 0.42, -0.5, 0, 0), '#1a1a1a'),
  ]);
  return { torso, head };
}

export function buildCarTypes() {
  return MODELS.map((d) => buildType(d));
}

export function carMaterials() {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.28, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.06 }),
    // leicht durchsichtig, damit man Fahrer im Auto erkennt
    glass: new THREE.MeshStandardMaterial({ color: 0x161c22, roughness: 0.05, metalness: 0.85, transparent: true, opacity: 0.74, depthWrite: false }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25 }),
    wheel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.4 }),
    // Scheinwerfer / Rücklichter: unbeleuchtet, Helligkeit steuert der Tag-Nacht-Zyklus
    lights: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xcccccc }),
    wheelGeo: wheelGeometry(),
  };
}
