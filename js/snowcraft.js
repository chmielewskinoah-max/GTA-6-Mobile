import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, box, cyl } from './geom.js';

// Modelle der Schneefahrzeuge (Schneemobil, Pistenraupe). Lokal: +z = vorne, +x = links, y = 0 am Boden.
// Bewegliche Teile (Kufen, Lenker, Ketten) sind eigene Objekte, damit sie sich drehen bzw. laufen können.

const bodyMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.08 });
const lightMat = new THREE.MeshBasicMaterial({ vertexColors: true });
const shieldMat = new THREE.MeshStandardMaterial({ color: 0x24303a, roughness: 0.1, metalness: 0.4, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false });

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
  } else {
    g.fillStyle = '#18191b';
    g.fillRect(0, 0, 32, 64);
    g.fillStyle = '#3a3c40';
    g.fillRect(0, 6, 32, 8);
    g.fillRect(0, 38, 32, 8);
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

/** Quader von Punkt a nach Punkt b (Querschnitt w × h). */
function strut(ax, ay, az, bx, by, bz, w, h, hex) {
  const L = Math.hypot(bx - ax, by - ay, bz - az);
  const g = paint(new THREE.BoxGeometry(w, h, L), hex);
  const m = new THREE.Matrix4().lookAt(new THREE.Vector3(bx, by, bz), new THREE.Vector3(ax, ay, az), new THREE.Vector3(0, 1, 0));
  g.applyMatrix4(m);
  return g.translate((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
}

const at = (g, x, y, z) => g.translate(x, y, z);

/**
 * Verjüngter Körper aus Querschnitten [z, yUnten, yOben, halbeBreiteUnten, halbeBreiteOben]
 * (Trapeze), mit Deckeln an beiden Enden. Normalen zeigen nach außen.
 */
function loft(sections, hex) {
  const ring = ([z, yb, yt, wb, wt]) => [[-wb, yb, z], [wb, yb, z], [wt, yt, z], [-wt, yt, z]];
  const rings = sections.map(ring);
  const tris = [];
  const centers = sections.map(([z, yb, yt]) => [0, (yb + yt) / 2, z]);
  const push = (a, b, c, ctr) => {
    // Orientierung: Normale weg von der Mittelachse
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const mx = (a[0] + b[0] + c[0]) / 3 - ctr[0], my = (a[1] + b[1] + c[1]) / 3 - ctr[1], mz = (a[2] + b[2] + c[2]) / 3 - ctr[2];
    if (nx * mx + ny * my + nz * mz < 0) tris.push(a, c, b);
    else tris.push(a, b, c);
  };
  for (let i = 0; i < rings.length - 1; i++) {
    const A = rings[i];
    const B = rings[i + 1];
    const ctr = [0, (centers[i][1] + centers[i + 1][1]) / 2, (centers[i][2] + centers[i + 1][2]) / 2];
    for (let k = 0; k < 4; k++) {
      const k2 = (k + 1) % 4;
      push(A[k], A[k2], B[k2], ctr);
      push(A[k], B[k2], B[k], ctr);
    }
  }
  for (const [R, dz] of [[rings[0], -1], [rings[rings.length - 1], 1]]) {
    const ctr = [0, (R[0][1] + R[2][1]) / 2, R[0][2] - dz];
    push(R[0], R[1], R[2], ctr);
    push(R[0], R[2], R[3], ctr);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(tris.flat(), 3));
  g.computeVertexNormals();
  return paint(g, hex);
}

// ================================================================ Schneemobil

/**
 * Schneemobil (≈ 3,2 m lang, 1,2 m breit): Kufen vorne (lenkbar), Raupe hinten, Sitzbank,
 * Lenker, Windschild, Scheinwerfer. Gibt die Teile zurück, die sich bewegen.
 */
export function buildSnowmobile(color, accent = '#f2f2f0') {
  const DARK = '#1b1c1f';
  const GREY = '#5f656c';
  const METAL = '#a4aab0';
  const root = new THREE.Group();
  const tilt = new THREE.Group(); // neigt sich mit dem Gelände
  root.add(tilt);

  const p = [];
  // Tunnel über der Raupe, Trittbretter
  p.push(at(box(0.66, 0.1, 1.85, color), 0, 0.48, -0.68));
  for (const s of [-1, 1]) {
    p.push(at(box(0.3, 0.05, 1.45, DARK), s * 0.47, 0.3, -0.48));
    p.push(at(box(0.05, 0.14, 1.45, color), s * 0.62, 0.27, -0.48));
    // Fußschlaufe
    p.push(at(box(0.04, 0.06, 0.28, DARK), s * 0.56, 0.4, -0.25));
  }
  // Sitzbank (zweistufig) und Haltebügel hinten
  p.push(loft([[-1.4, 0.56, 0.86, 0.26, 0.22], [-1.0, 0.56, 0.84, 0.27, 0.23], [-0.3, 0.56, 0.82, 0.27, 0.22], [-0.08, 0.58, 0.76, 0.22, 0.16]], DARK));
  p.push(at(box(0.5, 0.04, 1.05, '#3a3c42'), 0, 0.555, -0.85));
  p.push(at(box(0.58, 0.05, 0.05, METAL), 0, 0.86, -1.52));
  for (const s of [-1, 1]) p.push(strut(s * 0.27, 0.86, -1.52, s * 0.3, 0.55, -1.38, 0.04, 0.04, METAL));
  // Rücklicht und Schmutzfänger
  p.push(at(box(0.5, 0.32, 0.03, DARK), 0, 0.1, -1.6));
  // Motorhaube: nach vorne flacher und schmaler werdend; Zierstreifen, Bauchschale, Nase
  p.push(loft([
    [0.12, 0.3, 0.8, 0.47, 0.34], [0.5, 0.28, 0.78, 0.49, 0.36], [0.9, 0.28, 0.66, 0.47, 0.31],
    [1.25, 0.3, 0.52, 0.39, 0.23], [1.52, 0.34, 0.42, 0.25, 0.12],
  ], color));
  p.push(loft([[0.2, 0.5, 0.58, 0.495, 0.48], [0.9, 0.48, 0.55, 0.475, 0.45], [1.3, 0.42, 0.47, 0.37, 0.34]], accent));
  p.push(loft([[0.05, 0.12, 0.32, 0.42, 0.47], [0.9, 0.12, 0.3, 0.44, 0.47], [1.35, 0.2, 0.32, 0.34, 0.39], [1.62, 0.3, 0.36, 0.2, 0.25]], DARK));
  // Luftschlitze seitlich
  for (const sd of [-1, 1]) for (const z of [0.55, 0.7, 0.85]) p.push(at(box(0.02, 0.16, 0.06, DARK), sd * 0.47, 0.38, z));
  // Konsole vor dem Lenker mit Instrument
  p.push(loft([[0.22, 0.74, 0.9, 0.3, 0.24], [0.55, 0.72, 0.84, 0.3, 0.2]], color));
  p.push(at(box(0.2, 0.05, 0.14, '#101214'), 0, 0.88, 0.4));
  // Federbeine / Querlenker zu den Kufen
  for (const s of [-1, 1]) {
    p.push(strut(s * 0.22, 0.32, 0.95, s * 0.5, 0.3, 1.05, 0.05, 0.04, GREY));
    p.push(strut(s * 0.22, 0.3, 1.25, s * 0.5, 0.28, 1.08, 0.05, 0.04, GREY));
    p.push(strut(s * 0.25, 0.6, 1.0, s * 0.5, 0.33, 1.06, 0.06, 0.06, '#d2a019'));
  }
  const body = new THREE.Mesh(mergeGeometries(p), bodyMat);
  body.castShadow = true;
  tilt.add(body);

  // Windschild (getönt, leicht durchsichtig)
  const shield = new THREE.BufferGeometry();
  const wsB = [0.36, 0.79, 0.58];
  const wsT = [0.3, 1.12, 0.36];
  shield.setAttribute('position', new THREE.Float32BufferAttribute([
    -wsB[0], wsB[1], wsB[2], wsB[0], wsB[1], wsB[2], wsT[0], wsT[1], wsT[2],
    -wsB[0], wsB[1], wsB[2], wsT[0], wsT[1], wsT[2], -wsT[0], wsT[1], wsT[2],
  ], 3));
  shield.computeVertexNormals();
  const ws = new THREE.Mesh(shield, shieldMat);
  ws.renderOrder = 2;
  tilt.add(ws);

  // Lichter (immer hell): Doppelscheinwerfer vorne, Rücklicht hinten
  const lights = new THREE.Mesh(mergeGeometries([
    at(box(0.15, 0.07, 0.05, '#fff6d6').rotateX(-0.5), 0.12, 0.52, 1.3),
    at(box(0.15, 0.07, 0.05, '#fff6d6').rotateX(-0.5), -0.12, 0.52, 1.3),
    at(box(0.3, 0.06, 0.03, '#d4141a'), 0, 0.56, -1.62),
  ]), lightMat);
  tilt.add(lights);

  // Raupe (läuft)
  const belt = beltGeo(0.48, 0.17, -1.45, 0.05, 0.19, 0.22);
  const track = new THREE.Mesh(belt.geo, trackMaterial('sled'));
  track.userData.pitch = 0.22;
  tilt.add(track);
  // Laufräder seitlich in der Raupe
  const wheels = [];
  for (const z of [-1.45, -0.7, 0.05]) for (const s of [-1, 1]) wheels.push(at(paint(new THREE.CylinderGeometry(0.15, 0.15, 0.04, 10).rotateZ(Math.PI / 2), GREY), s * 0.26, 0.19, z));
  tilt.add(new THREE.Mesh(mergeGeometries(wheels), bodyMat));

  // Kufen (je eine Gruppe, dreht sich um den Achsschenkel)
  const skiGeo = mergeGeometries([
    at(box(0.13, 0.035, 1.2, DARK), 0, 0, -0.05),
    at(box(0.13, 0.035, 0.32, DARK).rotateX(-0.65), 0, 0.1, 0.63),
    at(box(0.04, 0.05, 1.1, METAL), 0, -0.01, -0.05),
    at(box(0.07, 0.3, 0.08, GREY), 0, 0.03, 0),
    at(box(0.05, 0.05, 0.3, color), 0, 0.33, 0),
  ]);
  const skis = [];
  for (const s of [-1, 1]) {
    const g = new THREE.Group();
    g.position.set(s * 0.52, 0, 1.06);
    const m = new THREE.Mesh(skiGeo, bodyMat);
    m.castShadow = true;
    g.add(m);
    tilt.add(g);
    skis.push(g);
  }

  // Lenker (dreht sich mit)
  const bar = new THREE.Group();
  bar.position.set(0, 0.8, 0.32);
  bar.rotation.x = -0.3;
  bar.add(new THREE.Mesh(mergeGeometries([
    at(box(0.06, 0.26, 0.06, GREY), 0, 0, 0),
    at(box(0.74, 0.045, 0.045, METAL), 0, 0.24, -0.04),
    at(box(0.13, 0.06, 0.06, DARK), 0.34, 0.235, -0.04),
    at(box(0.13, 0.06, 0.06, DARK), -0.34, 0.235, -0.04),
    at(box(0.1, 0.14, 0.04, color), 0.3, 0.27, 0.02),
    at(box(0.1, 0.14, 0.04, color), -0.3, 0.27, 0.02),
  ]), bodyMat));
  tilt.add(bar);

  return {
    root, tilt, track, skis, bar,
    // Sitzposition (Hüfte) und Griffe für die Figur
    seat: { y: 0.84, z: -0.5 },
    dims: { hl: 1.6, hw: 0.62, h: 1.25 },
  };
}

// ================================================================ Pistenraupe

/**
 * Pistenraupe (≈ 8,4 m mit Schild): Kabine, je zwei breite Ketten pro Seite, Schild vorne
 * (eigene Gruppe – lässt sich später heben/senken), Fräse und Finisher hinten.
 */
export function buildGroomer() {
  const RED = '#c8202a';
  const DARK = '#1e1f22';
  const GREY = '#5f656c';
  const STEEL = '#7a7f86';
  const root = new THREE.Group();
  const tilt = new THREE.Group();
  root.add(tilt);

  const p = [];
  // Fahrgestell zwischen den Ketten, Motorraum hinten, Kabine vorne
  p.push(at(box(2.3, 0.7, 4.3, RED), 0, 0.62, 0.0));
  p.push(at(box(2.5, 0.1, 4.5, DARK), 0, 0.58, 0.0));
  p.push(at(box(2.4, 1.0, 1.9, RED), 0, 1.3, -1.25));
  for (const s of [-1, 1]) p.push(at(box(0.05, 0.5, 1.2, '#2a2c30'), s * 1.21, 1.45, -1.25)); // Lüftungsgitter
  p.push(at(box(0.18, 0.75, 0.18, '#2f3034'), 0.85, 2.2, -1.7)); // Auspuff
  // Kabine: Säulen, Dach, Fenster (dunkles Glas), Rundumleuchte
  const cab = { x0: -1.08, x1: 1.08, z0: -0.25, z1: 1.75, y0: 1.32, y1: 2.85 };
  p.push(at(box(2.2, 0.45, 2.05, RED), 0, cab.y0, 0.75));
  for (const sx of [-1, 1]) for (const sz of [cab.z0, cab.z1]) p.push(at(box(0.1, 1.1, 0.1, '#2a2c30'), sx * 1.05, cab.y0 + 0.42, sz));
  p.push(at(box(2.3, 0.14, 2.2, '#efefea'), 0, cab.y1 - 0.02, 0.75));
  p.push(at(box(1.5, 0.14, 0.24, '#ff9a1a'), 0, cab.y1 + 0.1, 0.75));
  p.push(at(box(0.6, 0.06, 0.2, '#202226'), 0, cab.y1 + 0.13, 1.6)); // Scheinwerferbügel
  // Ausleger für den Schild (Schild selbst ist ein eigenes Teil)
  for (const s of [-0.85, 0.85]) p.push(strut(s, 0.75, 2.0, s, 0.55, 3.2, 0.22, 0.22, '#4a4f55'));
  p.push(strut(0, 0.95, 1.9, 0, 0.75, 3.15, 0.18, 0.18, '#4a4f55'));
  // Heckträger, Fräse und Finisher
  for (const s of [-0.6, 0.6]) p.push(strut(s, 0.8, -2.0, s, 0.5, -2.75, 0.2, 0.2, '#4a4f55'));
  p.push(at(box(4.5, 0.62, 0.95, STEEL), 0, 0.12, -2.95));
  p.push(at(box(4.5, 0.1, 0.95, '#c9ccd0'), 0, 0.7, -2.95));
  p.push(at(box(4.5, 0.05, 1.3, '#26282b'), 0, 0.03, -4.05));
  // Kettenschürzen und Laufräder
  for (const s of [-1, 1]) {
    p.push(at(box(0.08, 0.36, 4.2, DARK), s * 1.22, 0.42, 0));
    for (const z of [-1.6, -0.55, 0.5, 1.55]) p.push(at(paint(new THREE.CylinderGeometry(0.34, 0.34, 0.12, 12).rotateZ(Math.PI / 2), GREY), s * 1.75, 0.47, z));
    p.push(at(paint(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14).rotateZ(Math.PI / 2), '#3a3d42'), s * 1.75, 0.5, -2.1));
    p.push(at(paint(new THREE.CylinderGeometry(0.45, 0.45, 0.14, 14).rotateZ(Math.PI / 2), '#3a3d42'), s * 1.75, 0.5, 2.1));
  }
  const body = new THREE.Mesh(mergeGeometries(p), bodyMat);
  body.castShadow = true;
  tilt.add(body);

  // Kabinenglas (leicht durchsichtig: die Figur sitzt sichtbar darin)
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x2a3b4a, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.42, depthWrite: false });
  const glass = new THREE.Mesh(mergeGeometries([
    at(new THREE.BoxGeometry(2.1, 1.05, 0.04), 0, cab.y0 + 0.97, cab.z1),
    at(new THREE.BoxGeometry(2.1, 1.05, 0.04), 0, cab.y0 + 0.97, cab.z0),
    at(new THREE.BoxGeometry(0.04, 1.05, 1.95), 1.06, cab.y0 + 0.97, 0.75),
    at(new THREE.BoxGeometry(0.04, 1.05, 1.95), -1.06, cab.y0 + 0.97, 0.75),
  ]), glassMat);
  glass.renderOrder = 2;
  tilt.add(glass);
  // Sitz, Armaturen, Joystick in der Kabine
  tilt.add(new THREE.Mesh(mergeGeometries([
    at(box(0.62, 0.12, 0.6, '#26282c'), 0, cab.y0 + 0.45, 0.45),
    at(box(0.62, 0.75, 0.12, '#26282c').rotateX(-0.15), 0, cab.y0 + 0.5, 0.12),
    at(box(1.9, 0.38, 0.35, '#3a3d42'), 0, cab.y0 + 0.45, 1.5),
    at(box(0.12, 0.22, 0.12, '#1a1b1d'), 0.38, cab.y0 + 0.6, 0.8),
  ]), bodyMat));

  // Lichter
  tilt.add(new THREE.Mesh(mergeGeometries([
    at(box(0.22, 0.14, 0.05, '#fff6d6'), 0.6, cab.y1 + 0.13, 1.71),
    at(box(0.22, 0.14, 0.05, '#fff6d6'), -0.6, cab.y1 + 0.13, 1.71),
    at(box(0.3, 0.12, 0.05, '#fff6d6'), 0.85, 1.05, 2.18),
    at(box(0.3, 0.12, 0.05, '#fff6d6'), -0.85, 1.05, 2.18),
    at(box(0.25, 0.1, 0.04, '#d4141a'), 1.0, 1.6, -2.22),
    at(box(0.25, 0.1, 0.04, '#d4141a'), -1.0, 1.6, -2.22),
  ]), lightMat));

  // Ketten: je Seite zwei Bänder nebeneinander (laufen; links und rechts getrennt fürs Drehen auf der Stelle)
  const tracks = [];
  for (const s of [-1, 1]) {
    const mat = trackMaterial('groomer');
    const parts = [];
    for (const off of [-0.27, 0.27]) parts.push(beltGeo(0.5, 0.47, -2.1, 2.1, 0.5, 0.36, s * 1.75 + off).geo);
    const m = new THREE.Mesh(mergeGeometries(parts), mat);
    m.userData.pitch = 0.36;
    m.castShadow = true;
    tilt.add(m);
    tracks.push(m);
  }

  // Räumschild: eigene Gruppe am vorderen Drehpunkt – lässt sich später heben/senken/schwenken
  const blade = new THREE.Group();
  blade.position.set(0, 0.55, 3.2);
  blade.add(new THREE.Mesh(mergeGeometries([
    at(box(4.8, 1.15, 0.2, STEEL).rotateX(-0.2), 0, -0.45, 0.08),
    at(box(4.8, 0.08, 0.3, '#c9ccd0'), 0, 0.68, 0.0),
    at(box(0.3, 1.0, 0.3, '#4a4f55'), 0, -0.3, -0.15),
    // Seitenbleche 3 cm außerhalb der Schildkante (deckungsgleich mit ihr flimmerten sie)
    at(box(0.06, 1.15, 0.24, '#e6e6e6').rotateX(-0.2), 2.42, -0.45, 0.1),
    at(box(0.06, 1.15, 0.24, '#e6e6e6').rotateX(-0.2), -2.42, -0.45, 0.1),
  ]), bodyMat));
  blade.children[0].castShadow = true;
  tilt.add(blade);

  return {
    root, tilt, tracks, blade,
    seat: { y: cab.y0 + 0.55, z: 0.42 },
    dims: { hl: 4.15, hw: 2.45, h: 3.0 },
  };
}
