import * as THREE from 'three';

// Kleinflugzeug (einmotoriger Hochdecker), Nase zeigt nach +z, Räder stehen auf y = 0.
// Der Rumpf ist ein glatter Loft aus Querschnitten (abgerundete Rechtecke), Flügel und
// Leitwerke sind Lofts aus Profilschnitten. Farbflächen (Zierlinie, Bauch, Spitzen) liegen auf
// den Gitterlinien der Lofts – es gibt keine übereinanderliegenden Flächen, die flackern könnten.
// Etwa 1,2-fache Originalgröße, damit die Proportionen zur Spielfigur passen.

const _c = new THREE.Color();
const lerp = (a, b, t) => a + (b - a) * t;

export const PLANE_LIVERIES = [
  { main: '#c8302c', accent: '#1f1f22' },
  { main: '#1f4e79', accent: '#e3a21a' },
  { main: '#2f6b43', accent: '#d9cf9f' },
  { main: '#e3a21a', accent: '#33302c' },
  { main: '#5b2c6f', accent: '#c9a7d8' },
  { main: '#26292d', accent: '#c8302c' },
];

const WHITE = '#f3f3f0';
const BELLY = '#c4c8cc';
export const GLASS = null;
/** loft(): dieses Viereck auslassen (z. B. wo ein eigenes Teil mit Fensterlöchern sitzt) */
export const SKIP = 'skip';

// ---------------------------------------------------------------- Sammler

export function makeSink() {
  return { pos: [], nor: [], col: [] };
}

export function sinkGeometry(s) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(s.pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(s.nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((s.pos.length / 3) * 2), 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(s.col, 3));
  return g;
}

/** Beliebige Three-Geometrie einfarbig in den Sammler übernehmen. */
export function addGeo(s, geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.normal) g.computeVertexNormals();
  _c.set(hex);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    s.pos.push(p.getX(i), p.getY(i), p.getZ(i));
    s.nor.push(n.getX(i), n.getY(i), n.getZ(i));
    s.col.push(_c.r, _c.g, _c.b);
  }
}

function centroid(ring) {
  let x = 0;
  let y = 0;
  let z = 0;
  for (const p of ring) {
    x += p[0];
    y += p[1];
    z += p[2];
  }
  return [x / ring.length, y / ring.length, z / ring.length];
}

/**
 * Loft durch geschlossene Ringe (gleich viele Punkte). Glatte Normalen über die ganze Fläche,
 * Farbe pro Viereck: colorOf(i, j) → Hex-Farbe, GLASS (landet im Glas-Sammler) oder SKIP.
 * inward: Flächen zeigen nach innen (Innenverkleidung).
 */
export function loft(rings, colorOf, body, glass, inward = false) {
  const n = rings.length;
  const m = rings[0].length;
  const pos = new Float32Array(n * m * 3);
  rings.forEach((r, i) => r.forEach((p, j) => pos.set(p, (i * m + j) * 3)));
  const idx = [];
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      const c = (i + 1) * m + ((j + 1) % m);
      const d = (i + 1) * m + j;
      idx.push(a, b, c, a, c, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const nor = g.attributes.normal.array;
  // zeigen die Normalen nach außen? (sonst Wicklung und Normalen umdrehen)
  const mid = Math.floor(n / 2);
  const cen = centroid(rings[mid]);
  let dot = 0;
  for (let j = 0; j < m; j++) {
    const k = (mid * m + j) * 3;
    dot += (pos[k] - cen[0]) * nor[k] + (pos[k + 1] - cen[1]) * nor[k + 1] + (pos[k + 2] - cen[2]) * nor[k + 2];
  }
  const flip = (dot < 0 ? -1 : 1) * (inward ? -1 : 1);
  const emit = (s, hex, tri) => {
    if (hex !== GLASS) _c.set(hex);
    for (const v of tri) {
      s.pos.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]);
      s.nor.push(nor[v * 3] * flip, nor[v * 3 + 1] * flip, nor[v * 3 + 2] * flip);
      s.col.push(_c.r, _c.g, _c.b);
    }
  };
  for (let i = 0; i < n - 1; i++) {
    for (let j = 0; j < m; j++) {
      const a = i * m + j;
      const b = i * m + ((j + 1) % m);
      const c = (i + 1) * m + ((j + 1) % m);
      const d = (i + 1) * m + j;
      const hex = colorOf(i, j);
      if (hex === SKIP) continue;
      const s = hex === GLASS ? glass : body;
      if (hex === GLASS) _c.set('#ffffff');
      if (flip > 0) {
        emit(s, hex, [a, b, c]);
        emit(s, hex, [a, c, d]);
      } else {
        emit(s, hex, [a, c, b]);
        emit(s, hex, [a, d, c]);
      }
    }
  }
}

/** Flacher Deckel über einen Ring; outward = ungefähre Blickrichtung nach außen. */
export function cap(ring, hex, s, outward) {
  const c = centroid(ring);
  const len = Math.hypot(outward[0], outward[1], outward[2]);
  const nx = outward[0] / len;
  const ny = outward[1] / len;
  const nz = outward[2] / len;
  _c.set(hex);
  for (let j = 0; j < ring.length; j++) {
    let p = ring[j];
    let q = ring[(j + 1) % ring.length];
    const ax = p[0] - c[0]; const ay = p[1] - c[1]; const az = p[2] - c[2];
    const bx = q[0] - c[0]; const by = q[1] - c[1]; const bz = q[2] - c[2];
    const cx = ay * bz - az * by;
    const cy = az * bx - ax * bz;
    const cz = ax * by - ay * bx;
    if (cx * nx + cy * ny + cz * nz < 0) [p, q] = [q, p];
    for (const v of [c, p, q]) {
      s.pos.push(v[0], v[1], v[2]);
      s.nor.push(nx, ny, nz);
      s.col.push(_c.r, _c.g, _c.b);
    }
  }
}

/** Stab von a nach b (Streben, Fahrwerksbeine), elliptischer Querschnitt. */
export function rod(s, a, b, rx, rz, hex, seg = 8) {
  const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(1, 1, len, seg, 1, true).scale(rx, 1, rz);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
  addGeo(s, g, hex);
}

// ---------------------------------------------------------------- Profile

// Profilschnitt (NACA-ähnlich): Punkte [u längs der Sehne ab Nase, v quer], geschlossen,
// von der Hinterkante über die Oberseite zur Nase und unten zurück.
const AIRFOIL_S = [1, 0.8, 0.6, 0.42, 0.27, 0.15, 0.07, 0.025, 0];
export function airfoil(c, t, m) {
  const yt = (s) => 5 * t * c * (0.2969 * Math.sqrt(s) - 0.126 * s - 0.3516 * s * s + 0.2843 * s ** 3 - 0.1036 * s ** 4) + 0.002;
  const yc = (s) => (m === 0 ? 0 : s < 0.4 ? (m * c * (0.8 * s - s * s)) / 0.16 : (m * c * (0.2 + 0.8 * s - s * s)) / 0.36);
  const pts = [];
  for (const s of AIRFOIL_S) pts.push([s * c, yc(s) + yt(s)]);
  for (let k = AIRFOIL_S.length - 2; k >= 0; k--) {
    const s = AIRFOIL_S[k];
    pts.push([s * c, yc(s) - yt(s)]);
  }
  return pts;
}

// Rumpf: Stützquerschnitte (z, halbe Breite, Oberkante, Unterkante, Rundungsexponent)
const FUSE_KEYS = [
  [4.52, 0.4, 1.68, 1.04, 2.2],
  [4.3, 0.52, 1.79, 0.92, 2.3],
  [3.8, 0.6, 1.88, 0.83, 2.5],
  [3.0, 0.645, 1.97, 0.8, 2.7],
  [2.2, 0.67, 2.36, 0.8, 2.9],
  [1.0, 0.68, 2.38, 0.82, 2.9],
  [-0.6, 0.65, 2.36, 0.88, 2.8],
  [-1.4, 0.56, 2.22, 0.99, 2.6],
  [-2.6, 0.4, 2.02, 1.2, 2.4],
  [-3.8, 0.26, 1.9, 1.42, 2.3],
  [-4.7, 0.14, 1.83, 1.58, 2.2],
  [-5.05, 0.07, 1.8, 1.66, 2.2],
];
function fuseAt(z) {
  const K = FUSE_KEYS;
  let k = 0;
  while (k < K.length - 2 && z < K[k + 1][0]) k++;
  const t = Math.min(1, Math.max(0, (K[k][0] - z) / (K[k][0] - K[k + 1][0])));
  const p0 = K[Math.max(0, k - 1)];
  const p1 = K[k];
  const p2 = K[k + 1];
  const p3 = K[Math.min(K.length - 1, k + 2)];
  const out = [];
  for (let q = 1; q < 5; q++) {
    const a = p0[q]; const b = p1[q]; const c = p2[q]; const d = p3[q];
    out.push(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t));
  }
  return out; // [hw, top, bot, n]
}

// Querschnittswinkel (0° = oben), symmetrisch
const HALF_ANG = [0, 14, 28, 42, 52, 64, 76, 86, 96, 106, 116, 130, 148, 164, 180];
const RING_ANG = [...HALF_ANG, ...HALF_ANG.slice(1, -1).reverse().map((a) => 360 - a)];
// Stationen (z); Reihen dazwischen bestimmen Scheiben, Türpfosten usw.
const FUSE_Z = [4.52, 4.42, 4.25, 4.0, 3.6, 3.0, 2.6, 2.25, 2.1, 1.55, 1.0, 0.8, 0.0, -0.75, -1.4, -2.0, -2.6, -3.2, -3.8, -4.3, -4.7, -5.05];
const WINDSHIELD_ROWS = new Set([5, 6]);
const SIDE_WINDOW_ROWS = new Set([8, 9, 11, 12]);

function fuselageRing(z) {
  const [hw, top, bot, n] = fuseAt(z);
  const cy = (top + bot) / 2;
  const hh = (top - bot) / 2;
  const e = 2 / n;
  return RING_ANG.map((deg) => {
    const a = (deg * Math.PI) / 180;
    const s = Math.sin(a);
    const c = Math.cos(a);
    return [hw * Math.sign(s) * Math.abs(s) ** e, cy + hh * Math.sign(c) * Math.abs(c) ** e, z];
  });
}

// ---------------------------------------------------------------- Flugzeug

const WING = { y: 2.4, half: 6.3, root: 0.7, rootLE: 2.15, rootC: 1.75, tipLE: 1.98, tipC: 1.28, dihedral: 0.026 };
function wingSection(x) {
  const ax = Math.abs(x);
  if (ax <= WING.root) return { le: WING.rootLE, c: WING.rootC, y: WING.y };
  const f = Math.min(1, (ax - WING.root) / (WING.half - WING.root));
  return {
    le: lerp(WING.rootLE, WING.tipLE, f),
    c: lerp(WING.rootC, WING.tipC, f),
    y: WING.y + (Math.min(ax, WING.half) - WING.root) * WING.dihedral,
  };
}

/**
 * Baut ein Kleinflugzeug. Gibt { body, glass } zurück (nicht indiziert, mit Vertexfarben).
 * @param {{main:string, accent:string}} livery
 */
export function buildLightPlane(livery, split = false) {
  const body = makeSink();
  const glass = makeSink();
  // split: Fahrwerk (Bugrad, links, rechts) und Propeller als eigene Teile (Einfahren, Drehen) – für
  // fliegbare Flugzeuge
  const gearN = split ? makeSink() : body;
  const gearSide = { 1: split ? makeSink() : body, [-1]: split ? makeSink() : body }; // +x = links
  const propS = split ? makeSink() : body;
  const { main, accent } = livery;

  // --- Rumpf
  const rings = FUSE_Z.map(fuselageRing);
  const angMid = RING_ANG.map((a, j) => {
    const b = j + 1 < RING_ANG.length ? RING_ANG[j + 1] : 360;
    const mid = (a + b) / 2;
    return mid > 180 ? 360 - mid : mid;
  });
  loft(rings, (i, j) => {
    const am = angMid[j];
    if (WINDSHIELD_ROWS.has(i) && am < 52) return GLASS;
    if (SIDE_WINDOW_ROWS.has(i) && am > 42 && am < 86) return GLASS;
    if (i === 4 && am < 28) return '#2d3034'; // Blendschutz vor der Scheibe
    if (am > 96 && am < 106) return accent;
    if (am > 106 && am < 116) return main;
    if (am > 148) return BELLY;
    return WHITE;
  }, body, glass);
  cap(rings[0], '#2b2d30', body, [0, 0, 1]);
  cap(rings[rings.length - 1], WHITE, body, [0, 0, -1]);

  // --- Tragflügel (mit leichter V-Stellung und runden Randbögen)
  const wingX = [-6.42, -6.3, -5.45, -0.7, 0.7, 5.45, 6.3, 6.42];
  const wingRings = wingX.map((x) => {
    const tip = Math.abs(x) > WING.half;
    const sec = wingSection(x);
    const c = tip ? 1.0 : sec.c;
    const le = tip ? sec.le - 0.1 : sec.le;
    const prof = airfoil(c, 0.13, 0.02);
    const k = tip ? 0.45 : 1;
    return prof.map(([u, v]) => [x, sec.y + v * k + (tip ? 0.004 : 0), le - u]);
  });
  loft(wingRings, (i) => (i <= 1 || i >= 5 ? main : WHITE), body, glass);
  cap(wingRings[0], main, body, [-1, 0, 0]);
  cap(wingRings[wingRings.length - 1], main, body, [1, 0, 0]);
  // Positionslichter (links rot, rechts grün – Nase zeigt nach +z, also links = +x)
  for (const [x, hex] of [[6.43, '#e0241b'], [-6.43, '#1fbf4a']]) {
    const sec = wingSection(x);
    addGeo(body, new THREE.BoxGeometry(0.05, 0.07, 0.14).translate(x, sec.y + 0.01, sec.le - 0.2), hex);
  }

  // --- Höhenleitwerk
  const stabX = [-2.02, -1.95, -1.6, 1.6, 1.95, 2.02];
  const stabRings = stabX.map((x) => {
    const f = Math.min(1, Math.abs(x) / 1.95);
    const tip = Math.abs(x) > 1.95;
    const c = tip ? 0.55 : lerp(1.05, 0.72, f);
    const le = tip ? -4.28 : lerp(-3.95, -4.2, f);
    return airfoil(c, 0.1, 0).map(([u, v]) => [x, 1.72 + v * (tip ? 0.5 : 1), le - u]);
  });
  loft(stabRings, (i) => (i === 2 ? WHITE : main), body, glass);
  cap(stabRings[0], main, body, [-1, 0, 0]);
  cap(stabRings[stabRings.length - 1], main, body, [1, 0, 0]);

  // --- Seitenleitwerk (gepfeilt) mit Zierstreifen
  const finY = [1.75, 2.45, 2.65, 3.15, 3.25];
  const finRings = finY.map((y) => {
    const f = Math.min(1, (y - 1.75) / 1.4);
    const tip = y > 3.15;
    const c = tip ? 0.62 : lerp(2.12, 0.82, f);
    const le = tip ? -4.55 : lerp(-2.95, -4.42, f);
    return airfoil(c, 0.11, 0).map(([u, v]) => [v * (tip ? 0.5 : 1), y, le - u]);
  });
  loft(finRings, (i) => (i === 1 ? accent : main), body, glass);
  cap(finRings[finRings.length - 1], main, body, [0, 1, 0]);
  // Rückenflosse als Übergang zum Rumpf
  const dorsal = new THREE.Shape([
    new THREE.Vector2(1.7, 2.12), new THREE.Vector2(3.44, 2.25), new THREE.Vector2(3.44, 1.9), new THREE.Vector2(1.7, 1.9),
  ]);
  addGeo(body, new THREE.ExtrudeGeometry(dorsal, { depth: 0.07, bevelEnabled: false }).translate(0, 0, -0.035).rotateY(Math.PI / 2), main);
  // Blitzlicht oben auf der Flosse
  addGeo(body, new THREE.BoxGeometry(0.07, 0.08, 0.18).translate(0, 3.29, -4.78), '#d0201a');

  // --- Propeller und Spinner
  const noseY = (1.68 + 1.04) / 2;
  const spin = [];
  for (let k = 0; k <= 8; k++) {
    const h = (0.5 * k) / 8;
    spin.push(new THREE.Vector2(0.29 * Math.sqrt(Math.max(0, 1 - (h / 0.5) ** 1.7)), h));
  }
  addGeo(body, new THREE.LatheGeometry(spin, 16).rotateX(Math.PI / 2).translate(0, noseY, 4.5), main);
  for (const k of [0, 1]) {
    const blade = new THREE.BoxGeometry(0.17, 0.95, 0.035, 1, 4, 1);
    const p = blade.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = (p.getY(i) + 0.475) / 0.95;
      p.setX(i, p.getX(i) * (1 - 0.45 * t));
    }
    blade.translate(0, 0.62, 0).rotateY(0.3).rotateZ(0.5 + k * Math.PI);
    const tipG = new THREE.BoxGeometry(0.1, 0.1, 0.038).translate(0, 1.04, 0).rotateY(0.3).rotateZ(0.5 + k * Math.PI);
    if (!split) {
      blade.translate(0, noseY, 4.62);
      tipG.translate(0, noseY, 4.62);
    }
    addGeo(propS, blade, '#2a2b2d');
    addGeo(propS, tipG, '#e8c21a');
  }

  // --- Streben
  for (const s of [-1, 1]) rod(body, [s * 0.62, 1.05, 1.38], [s * 3.1, 2.38, 1.52], 0.055, 0.03, '#e6e6e2');

  // --- Fahrwerk (Bugrad, zwei Haupträder mit Radverkleidungen)
  const wheel = (g, x, y, z, r, w) => {
    addGeo(g, new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2).translate(x, y, z), '#1c1c1d');
    addGeo(g, new THREE.CylinderGeometry(r * 0.45, r * 0.45, w + 0.02, 10).rotateZ(Math.PI / 2).translate(x, y, z), '#9fa3a6');
  };
  for (const s of [-1, 1]) {
    const g = gearSide[s];
    wheel(g, s * 1.28, 0.3, 0.55, 0.3, 0.15);
    addGeo(g, new THREE.SphereGeometry(1, 14, 9).scale(0.14, 0.26, 0.6).translate(s * 1.28, 0.4, 0.47), main);
    rod(g, [s * 0.5, 0.92, 0.66], [s * 1.26, 0.45, 0.56], 0.06, 0.03, '#d8d8d4');
  }
  wheel(gearN, 0, 0.24, 3.95, 0.24, 0.12);
  addGeo(gearN, new THREE.SphereGeometry(1, 12, 8).scale(0.11, 0.21, 0.44).translate(0, 0.32, 3.9), main);
  rod(gearN, [0, 0.95, 3.72], [0, 0.36, 3.9], 0.045, 0.045, '#9a9da0');
  if (split) {
    // Cockpit: Instrumentenbrett, zwei Sitze, Steuerhörner (sichtbar durch die Scheiben und in der Cockpitansicht)
    addGeo(body, new THREE.BoxGeometry(1.2, 0.3, 0.16).translate(0, 1.7, 2.12), '#26282c');
    addGeo(body, new THREE.BoxGeometry(1.15, 0.05, 0.3).translate(0, 1.87, 2.22), '#1b1c1f');
    for (const sx of [-0.34, 0.34]) {
      addGeo(body, new THREE.BoxGeometry(0.48, 0.12, 0.5).translate(sx, 1.12, 1.25), '#5a4a3a');
      addGeo(body, new THREE.BoxGeometry(0.48, 0.62, 0.1).rotateX(-0.15).translate(sx, 1.45, 0.98), '#5a4a3a');
      addGeo(body, new THREE.BoxGeometry(0.28, 0.05, 0.05).translate(sx, 1.66, 1.9), '#1b1c1f');
      addGeo(body, new THREE.BoxGeometry(0.04, 0.04, 0.22).translate(sx, 1.66, 2.0), '#1b1c1f');
    }
    for (let k = 0; k < 5; k++) addGeo(body, new THREE.CylinderGeometry(0.05, 0.05, 0.02, 10).rotateX(Math.PI / 2).translate(-0.4 + k * 0.2, 1.72, 2.03), '#d9e0e6');
  }

  // --- Kleinteile: Auspuff, Antenne, Trittstufen
  rod(body, [0.3, 0.92, 3.75], [0.32, 0.72, 3.55], 0.035, 0.035, '#3a3330');
  addGeo(body, new THREE.BoxGeometry(0.025, 0.3, 0.1).rotateX(-0.25).translate(0, 2.5, -0.35), '#2a2a2a');
  for (const s of [-1, 1]) addGeo(body, new THREE.BoxGeometry(0.22, 0.03, 0.14).translate(s * 0.82, 0.78, 1.25), '#8d9094');

  if (!split) return { body: sinkGeometry(body), glass: sinkGeometry(glass) };
  return {
    body: sinkGeometry(body), glass: sinkGeometry(glass), prop: sinkGeometry(propS), propAxis: [0, noseY, 4.62], propR: 1.06,
    // Fahrwerk: Teile mit Drehpunkt (Flugzeug-Koordinaten); Hauptfahrwerk klappt nach hinten, Bugrad nach vorne
    gear: [
      { geo: sinkGeometry(gearN), pivot: [0, 0.95, 3.72], axis: 'x', angle: -Math.PI / 2, hide: true },
      { geo: sinkGeometry(gearSide[1]), pivot: [0.5, 0.92, 0.62], axis: 'x', angle: Math.PI * 0.45, hide: true },
      { geo: sinkGeometry(gearSide[-1]), pivot: [-0.5, 0.92, 0.62], axis: 'x', angle: Math.PI * 0.45, hide: true },
    ],
  };
}

/**
 * Kollisionskästen in Flugzeug-Koordinaten: [x, z, halbe Breite (x), halbe Länge (z), minY, maxY].
 * Flügel und Höhenleitwerk liegen hoch genug, dass man darunter durchlaufen kann.
 */
export const PLANE_BOXES = [
  [0, 1.78, 0.72, 3.28, -1, 2.38], // Rumpf vorne, Motor, Propeller
  [0, -3.3, 0.45, 1.8, -1, 2.22], // Heckkonus
  [0, -4.1, 0.1, 1.15, 1.75, 3.3], // Seitenleitwerk
  [0, -4.47, 2.02, 0.53, 1.62, 1.84], // Höhenleitwerk
  [0, 1.275, 6.45, 0.875, 2.3, 2.7], // Tragflügel
  [-1.28, 0.5, 0.14, 0.62, -1, 0.66], // Hauptfahrwerk
  [1.28, 0.5, 0.14, 0.62, -1, 0.66],
  [-1.6, 1.45, 0.98, 0.07, 0.9, 2.4], // Streben (unterer Teil)
  [1.6, 1.45, 0.98, 0.07, 0.9, 2.4],
];

// ---------------------------------------------------------------- Privatjet

export const JET_LIVERIES = [
  { main: '#1d3c66', accent: '#b9975b' },
  { main: '#7a1f2b', accent: '#c9ccd0' },
];

// Rumpf: (z, halbe Breite, Oberkante, Unterkante, Rundungsexponent); Nase bei +7,7, Heck bei −8,45
const JET_KEYS = [
  [7.7, 0.06, 1.78, 1.62, 2.0],
  [7.35, 0.4, 2.02, 1.28, 2.1],
  [6.7, 0.7, 2.38, 1.06, 2.3],
  [5.9, 0.9, 2.64, 0.99, 2.5],
  [5.0, 0.99, 2.8, 0.96, 2.7],
  [3.8, 1.02, 2.9, 0.96, 2.8],
  [0.0, 1.02, 2.92, 0.96, 2.8],
  [-3.0, 1.0, 2.9, 1.0, 2.8],
  [-4.8, 0.88, 2.84, 1.2, 2.6],
  [-6.3, 0.62, 2.74, 1.55, 2.4],
  [-7.5, 0.36, 2.64, 1.95, 2.2],
  [-8.2, 0.14, 2.58, 2.3, 2.1],
  [-8.45, 0.05, 2.55, 2.42, 2.0],
];
const JET_Z = [7.7, 7.55, 7.35, 7.0, 6.7, 6.3, 5.9, 5.5, 5.0, 4.6, 4.2, 3.6, 3.1, 2.6, 2.1, 1.6, 1.1, 0.6, 0.1, -0.4, -0.9, -1.4, -2.0, -3.0, -4.0, -4.8, -5.6, -6.3, -7.0, -7.5, -8.0, -8.2, -8.45];

function keyAt(K, z) {
  let k = 0;
  while (k < K.length - 2 && z < K[k + 1][0]) k++;
  const t = Math.min(1, Math.max(0, (K[k][0] - z) / (K[k][0] - K[k + 1][0])));
  const p0 = K[Math.max(0, k - 1)];
  const p1 = K[k];
  const p2 = K[k + 1];
  const p3 = K[Math.min(K.length - 1, k + 2)];
  const out = [];
  for (let q = 1; q < 5; q++) {
    const a = p0[q]; const b = p1[q]; const c = p2[q]; const d = p3[q];
    out.push(0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (-a + 3 * b - 3 * c + d) * t * t * t));
  }
  return out;
}

function jetRing(z) {
  const [hw, top, bot, n] = keyAt(JET_KEYS, z);
  const cy = (top + bot) / 2;
  const hh = (top - bot) / 2;
  const e = 2 / n;
  return RING_ANG.map((deg) => {
    const a = (deg * Math.PI) / 180;
    const s = Math.sin(a);
    const c = Math.cos(a);
    return [hw * Math.sign(s) * Math.abs(s) ** e, cy + hh * Math.sign(c) * Math.abs(c) ** e, z];
  });
}

/** Rotationskörper längs z (Triebwerksgondel): prof = [[z, r], …] von vorne nach hinten. */
export function nacelle(s, cx, cy, prof, hex, seg = 16) {
  // Lathe dreht um y (Profil aufsteigend); rotateX(+90°) legt die Profilhöhe auf +z
  const pts = [...prof].sort((a, b) => a[0] - b[0]).map(([z, r]) => new THREE.Vector2(r, z));
  const g = new THREE.LatheGeometry(pts, seg).rotateX(Math.PI / 2);
  g.translate(cx, cy, 0);
  addGeo(s, g, hex);
}

/**
 * Privatjet (zwei Triebwerke am Heck, T-Leitwerk, Tiefdecker mit Winglets), Nase +z, Räder auf y = 0.
 * Gibt { body, glass, gear, prop: null } zurück – Fahrwerk als eigenes Teil zum Einfahren.
 */
export function buildJet(livery) {
  const body = makeSink();
  const glass = makeSink();
  const gearN = makeSink();
  const gearSide = { 1: makeSink(), [-1]: makeSink() };
  const { main, accent } = livery;
  const W = '#f4f4f2';
  // --- Rumpf
  const rings = JET_Z.map(jetRing);
  const angMid = RING_ANG.map((a, j) => {
    const b = j + 1 < RING_ANG.length ? RING_ANG[j + 1] : 360;
    const mid = (a + b) / 2;
    return mid > 180 ? 360 - mid : mid;
  });
  const winRows = new Set([12, 14, 16, 18, 20]);
  loft(rings, (i, j) => {
    const am = angMid[j];
    const z = JET_Z[i];
    if (i >= 4 && i <= 6 && am < 64) return GLASS; // Frontscheiben
    if (i === 7 && am > 50 && am < 74) return GLASS; // Cockpit-Seitenfenster
    if (winRows.has(i) && am > 60 && am < 78) return GLASS; // Kabinenfenster
    if (i <= 1) return '#2b2e33'; // Radom
    if (am > 88 && am < 95 && z < 6.4) return main; // Zierlinie
    if (am > 95 && am < 105 && z < 6.4) return accent;
    if (am > 150) return '#c9cdd1';
    if (z < -5.6 && am < 92) return main; // Heck in Hausfarbe
    return W;
  }, body, glass);
  cap(rings[0], '#2b2e33', body, [0, 0, 1]);
  cap(rings[rings.length - 1], main, body, [0, 0, -1]);

  // --- Tragflügel (gepfeilt, V-Stellung) mit Winglets
  const wingX = [-6.75, -6.6, -4.2, -1.0, 1.0, 4.2, 6.6, 6.75];
  const wsec = (x) => {
    const ax = Math.min(Math.abs(x), 6.6);
    const f = Math.max(0, (ax - 1.0) / 5.6);
    return { le: lerp(1.75, -0.65, f), c: lerp(3.3, 1.15, f), y: 1.12 + Math.max(0, ax - 1.0) * 0.055 };
  };
  const wingRings = wingX.map((x) => {
    const sec = wsec(x);
    const tip = Math.abs(x) > 6.6;
    const prof = airfoil(tip ? sec.c * 0.9 : sec.c, 0.12, 0.02);
    return prof.map(([u, v]) => [x, sec.y + v * (tip ? 0.6 : 1), sec.le - u]);
  });
  loft(wingRings, (i) => (i === 0 || i === 6 ? main : W), body, glass);
  cap(wingRings[0], main, body, [-1, 0, 0]);
  cap(wingRings[wingRings.length - 1], main, body, [1, 0, 0]);
  for (const sx of [-1, 1]) {
    const base = wsec(6.6);
    const wl = [0, 0.3, 1.05, 1.15].map((h) => {
      const f = h / 1.15;
      const c = lerp(1.0, 0.45, f);
      const le = base.le - 0.1 - h * 0.55;
      return airfoil(c, 0.1, 0).map(([u, v]) => [sx * (6.66 + h * 0.06) + v, base.y + h, le - u]);
    });
    loft(wl, () => main, body, glass);
    cap(wl[wl.length - 1], main, body, [0, 1, 0]);
    // Positionslicht an der Flügelspitze (links rot, rechts grün)
    addGeo(body, new THREE.BoxGeometry(0.06, 0.08, 0.16).translate(sx * 6.7, base.y + 0.02, base.le - 0.15), sx > 0 ? '#e0241b' : '#1fbf4a');
  }

  // --- Triebwerke am Heck mit Pylonen
  for (const sx of [-1, 1]) {
    const cx = sx * 1.62;
    const cy = 2.62;
    nacelle(body, cx, cy, [[-3.85, 0.36], [-3.95, 0.45], [-4.3, 0.49], [-5.4, 0.48], [-6.3, 0.4], [-6.75, 0.3]], main);
    addGeo(body, new THREE.CylinderGeometry(0.38, 0.38, 0.05, 16).rotateX(Math.PI / 2).translate(cx, cy, -3.9), '#1a1b1d'); // Einlauf
    addGeo(body, new THREE.CylinderGeometry(0.15, 0.15, 0.06, 10).rotateX(Math.PI / 2).translate(cx, cy, -3.92), '#9aa1a8'); // Spinner
    addGeo(body, new THREE.CylinderGeometry(0.27, 0.27, 0.05, 14).rotateX(Math.PI / 2).translate(cx, cy, -6.74), '#3a3330'); // Düse
    addGeo(body, new THREE.BoxGeometry(0.75, 0.12, 1.4).translate(sx * 1.08, 2.5, -5.0), W); // Pylon
  }

  // --- Seitenleitwerk mit Höhenleitwerk oben (T-Leitwerk)
  const finY = [2.45, 2.9, 3.55, 3.8, 4.85, 4.98];
  const finRings = finY.map((y) => {
    const f = Math.min(1, (y - 2.45) / 2.4);
    const c = lerp(2.7, 1.45, f);
    const le = lerp(-5.55, -7.35, f);
    return airfoil(c, 0.11, 0).map(([u, v]) => [v, y, le - u]);
  });
  loft(finRings, (i) => (i === 2 ? accent : main), body, glass);
  cap(finRings[finRings.length - 1], main, body, [0, 1, 0]);
  const stabX = [-2.75, -2.65, -0.3, 0.3, 2.65, 2.75];
  const stabRings = stabX.map((x) => {
    const f = Math.min(1, Math.abs(x) / 2.65);
    const tip = Math.abs(x) > 2.65;
    const c = tip ? 0.55 : lerp(1.55, 0.8, f);
    const le = lerp(-7.25, -8.0, f);
    return airfoil(c, 0.1, 0).map(([u, v]) => [x, 4.95 + Math.abs(x) * 0.04 + v * (tip ? 0.5 : 1), le - u]);
  });
  loft(stabRings, () => main, body, glass);
  cap(stabRings[0], main, body, [-1, 0, 0]);
  cap(stabRings[stabRings.length - 1], main, body, [1, 0, 0]);
  addGeo(body, new THREE.BoxGeometry(0.08, 0.08, 0.2).translate(0, 5.06, -8.55), '#d0201a'); // Blitzlicht

  // --- Tür (Umriss) und Trittstufen-Andeutung links vorne
  addGeo(body, new THREE.BoxGeometry(0.03, 1.35, 0.06).translate(1.0, 1.85, 4.55), '#9aa1a8');
  addGeo(body, new THREE.BoxGeometry(0.03, 1.35, 0.06).translate(1.0, 1.85, 3.75), '#9aa1a8');

  // --- Cockpit innen: Instrumentenbrett, Sitze, Steuerhörner
  addGeo(body, new THREE.BoxGeometry(1.4, 0.36, 0.2).translate(0, 1.95, 5.75), '#24262a');
  addGeo(body, new THREE.BoxGeometry(1.4, 0.05, 0.5).translate(0, 2.15, 5.85), '#18191b');
  for (let k = 0; k < 4; k++) addGeo(body, new THREE.BoxGeometry(0.26, 0.18, 0.02).translate(-0.48 + k * 0.32, 2.0, 5.64), '#1f5f8f');
  for (const sx of [-0.42, 0.42]) {
    addGeo(body, new THREE.BoxGeometry(0.5, 0.14, 0.52).translate(sx, 1.3, 4.6), '#c9b89a');
    addGeo(body, new THREE.BoxGeometry(0.5, 0.7, 0.12).rotateX(-0.12).translate(sx, 1.66, 4.3), '#c9b89a');
    addGeo(body, new THREE.BoxGeometry(0.3, 0.05, 0.05).translate(sx, 1.82, 5.3), '#18191b');
  }
  // Kabine: Clubsessel
  for (const z of [2.6, 1.0, -0.6]) for (const sx of [-0.5, 0.5]) {
    addGeo(body, new THREE.BoxGeometry(0.55, 0.16, 0.55).translate(sx, 1.3, z), '#d8cbb2');
    addGeo(body, new THREE.BoxGeometry(0.55, 0.6, 0.12).translate(sx, 1.46, z - 0.3), '#d8cbb2');
  }

  // --- Fahrwerk: Bugfahrwerk (Doppelrad), Hauptfahrwerk unter den Flügeln
  const wheel = (g, x, y, z, r, w) => {
    addGeo(g, new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2).translate(x, y, z), '#1c1c1d');
    addGeo(g, new THREE.CylinderGeometry(r * 0.5, r * 0.5, w + 0.02, 10).rotateZ(Math.PI / 2).translate(x, y, z), '#b9bec3');
  };
  for (const sx of [-0.13, 0.13]) wheel(gearN, sx, 0.28, 5.6, 0.28, 0.16);
  rod(gearN, [0, 1.02, 5.62], [0, 0.3, 5.6], 0.06, 0.06, '#c9ccd0');
  for (const sx of [-1, 1]) {
    const g = gearSide[sx];
    wheel(g, sx * 2.05, 0.36, 0.05, 0.36, 0.22);
    rod(g, [sx * 1.95, 1.18, 0.15], [sx * 2.0, 0.38, 0.05], 0.08, 0.08, '#c9ccd0');
    addGeo(g, new THREE.BoxGeometry(0.06, 0.5, 0.5).translate(sx * 2.2, 0.75, 0.1), '#d8dbde'); // Fahrwerksklappe
  }
  return {
    body: sinkGeometry(body), glass: sinkGeometry(glass), prop: null,
    // Hauptfahrwerk klappt nach innen unter den Rumpf, Bugrad nach vorne in die Nase
    gear: [
      { geo: sinkGeometry(gearN), pivot: [0, 1.02, 5.62], axis: 'x', angle: -Math.PI / 2, hide: false },
      { geo: sinkGeometry(gearSide[1]), pivot: [1.95, 1.18, 0.15], axis: 'z', angle: -Math.PI * 0.49, hide: false },
      { geo: sinkGeometry(gearSide[-1]), pivot: [-1.95, 1.18, 0.15], axis: 'z', angle: Math.PI * 0.49, hide: false },
    ],
  };
}

/** Kollisionskästen des Jets (Flugzeug-Koordinaten, wie PLANE_BOXES). */
export const JET_BOXES = [
  [0, -0.4, 1.02, 8.05, -1, 2.95], // Rumpf
  [0, 1.4, 3.8, 1.6, 0.9, 1.45], // Flügel innen
  [-5.3, -0.1, 1.5, 1.2, 1.05, 1.6], // Flügel außen
  [5.3, -0.1, 1.5, 1.2, 1.05, 1.6],
  [-1.62, -5.3, 0.5, 1.5, 2.1, 3.12], // Triebwerke
  [1.62, -5.3, 0.5, 1.5, 2.1, 3.12],
  [0, -7.0, 0.15, 1.45, 2.6, 5.0], // Seitenleitwerk
  [0, -7.9, 2.75, 0.6, 4.85, 5.15], // Höhenleitwerk
];
