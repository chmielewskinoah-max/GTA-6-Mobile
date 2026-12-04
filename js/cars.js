import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Automodelle aus Primitiven. Jedes Modell besteht aus drei Geometrien
// (Lack, Glas, Anbauteile) plus Rädern, damit alle Autos eines Typs per
// Instancing mit wenigen Draw-Calls gezeichnet werden können.
// Modelle stehen auf y = 0 und schauen nach +Z.

const ni = (g) => (g.index ? g.toNonIndexed() : g);
const rbox = (w, h, d, r = 0.1) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) / 2 - 0.001));
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);

function at(g, x, y, z, rx = 0, ry = 0, rz = 0) {
  g = ni(g);
  if (rx) g.rotateX(rx);
  if (ry) g.rotateY(ry);
  if (rz) g.rotateZ(rz);
  g.translate(x, y, z);
  return g;
}

/** Quader, dessen Oberseite schmaler/kürzer und nach hinten versetzt ist (Fahrgastzelle). */
function taper(wb, wt, lb, lt, h, shiftZ = 0) {
  const g = new THREE.BoxGeometry(wb, h, lb).toNonIndexed();
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    if (p.getY(i) > 0) {
      p.setX(i, (p.getX(i) * wt) / wb);
      p.setZ(i, (p.getZ(i) * lt) / lb + shiftZ);
    }
  }
  g.computeVertexNormals();
  return g;
}

/** Dünner Balken von a nach b (für A-/C-Säulen). */
function beam(a, b, t) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = box(t, len, t).toNonIndexed();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  g.translate(mid.x, mid.y, mid.z);
  return g;
}

const tmp = new THREE.Color();
function tint(g, hex) {
  g = ni(g);
  tmp.set(hex);
  const n = g.attributes.position.count;
  const c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c[i * 3] = tmp.r; c[i * 3 + 1] = tmp.g; c[i * 3 + 2] = tmp.b; }
  g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  return g;
}

// Fahrerfigur: Oberkante des Kopfes (in Modellmaßen) und Skalierung im Auto
export const DRIVER_TOP = 0.83;
export const DRIVER_SCALE = 0.9;

const DEFS = {
  sedan: { L: 4.5, W: 1.8, bodyY: 0.32, bodyH: 0.62, cab: { wb: 1.66, wt: 1.34, lb: 2.45, lt: 1.45, h: 0.5, z: -0.2, shift: -0.12 }, r: 0.33, base: 2.7 },
  hatch: { L: 4.0, W: 1.76, bodyY: 0.32, bodyH: 0.64, cab: { wb: 1.64, wt: 1.36, lb: 2.3, lt: 1.65, h: 0.52, z: -0.75, shift: -0.2 }, r: 0.32, base: 2.5 },
  suv: { L: 4.7, W: 1.92, bodyY: 0.42, bodyH: 0.74, cab: { wb: 1.8, wt: 1.6, lb: 2.9, lt: 2.35, h: 0.62, z: -0.35, shift: -0.12 }, r: 0.39, base: 2.8, rails: true },
  pickup: { L: 5.3, W: 1.95, bodyY: 0.45, bodyH: 0.66, cab: { wb: 1.82, wt: 1.6, lb: 1.9, lt: 1.4, h: 0.62, z: 0.6, shift: -0.1 }, r: 0.4, base: 3.3, bed: true },
};

function buildType(name, d) {
  const paint = [];
  const glass = [];
  const trim = [];
  const lights = [];
  const { L, W, bodyY, bodyH, cab } = d;
  const top = bodyY + bodyH;

  // Karosserie
  paint.push(at(rbox(W, bodyH, L, 0.16), 0, bodyY + bodyH / 2, 0));
  // leicht abfallende Motorhaube
  paint.push(at(taper(W - 0.06, W - 0.2, 0.9, 0.9, 0.06, 0), 0, top + 0.02, L / 2 - 0.6));

  // Fahrgastzelle (Glas) + Dach + Säulen
  glass.push(at(taper(cab.wb, cab.wt, cab.lb, cab.lt, cab.h, cab.shift), 0, top + cab.h / 2 - 0.01, cab.z));
  paint.push(at(taper(cab.wt + 0.04, cab.wt - 0.04, cab.lt + 0.06, cab.lt - 0.06, 0.06, 0), 0, top + cab.h + 0.015, cab.z + cab.shift));
  for (const s of [1, -1]) {
    const yb = top - 0.01;
    const yt = top + cab.h;
    // B-Säule (Mitte, nur an den Seiten – innen bleibt die Kabine frei)
    paint.push(beam(new THREE.Vector3(s * (cab.wb / 2 - 0.03), yb, cab.z + cab.shift / 2 - 0.1), new THREE.Vector3(s * (cab.wt / 2 - 0.03), yt, cab.z + cab.shift / 2 - 0.1), 0.1));
    // A-Säule (vorne) und C-Säule (hinten)
    paint.push(beam(new THREE.Vector3(s * cab.wb / 2, yb, cab.z + cab.lb / 2), new THREE.Vector3(s * cab.wt / 2, yt, cab.z + cab.shift + cab.lt / 2), 0.08));
    paint.push(beam(new THREE.Vector3(s * cab.wb / 2, yb, cab.z - cab.lb / 2), new THREE.Vector3(s * cab.wt / 2, yt, cab.z + cab.shift - cab.lt / 2), 0.1));
    // Spiegel
    trim.push(tint(at(rbox(0.12, 0.1, 0.18, 0.03), s * (W / 2 + 0.05), top + 0.08, cab.z + cab.lb / 2 - 0.15), '#1a1a1c'));
    // Türgriffe
    trim.push(tint(at(box(0.02, 0.03, 0.16), s * (W / 2 + 0.005), top - 0.12, cab.z + 0.35), '#2a2a2c'));
    trim.push(tint(at(box(0.02, 0.03, 0.16), s * (W / 2 + 0.005), top - 0.12, cab.z - 0.55), '#2a2a2c'));
    // Seitenschweller
    trim.push(tint(at(box(0.04, 0.1, L * 0.55), s * (W / 2 + 0.005), bodyY + 0.06, 0), '#202022'));
    // Scheinwerfer / Rückleuchten
    lights.push(tint(at(rbox(0.42, 0.11, 0.06, 0.03), s * (W / 2 - 0.3), top - 0.12, L / 2 - 0.02), '#fff4dc'));
    lights.push(tint(at(rbox(0.4, 0.12, 0.06, 0.03), s * (W / 2 - 0.28), top - 0.14, -L / 2 + 0.02), '#d0101c'));
  }
  if (d.rails) {
    for (const s of [1, -1]) paint.push(at(box(0.05, 0.05, cab.lt - 0.2), s * (cab.wt / 2 - 0.1), top + cab.h + 0.07, cab.z + cab.shift));
  }
  if (d.bed) {
    // Ladefläche: Bordwände + dunkle Wanne
    const bedL = L / 2 + cab.z - cab.lb / 2 - 0.05;
    const bz = -L / 2 + bedL / 2 + 0.02;
    trim.push(tint(at(box(W - 0.16, 0.02, bedL - 0.1), 0, top + 0.005, bz), '#1c1c1e'));
    for (const s of [1, -1]) paint.push(at(box(0.07, 0.34, bedL), s * (W / 2 - 0.035), top + 0.17, bz));
    paint.push(at(box(W, 0.34, 0.07), 0, top + 0.17, -L / 2 + 0.035));
  }

  // Innenraum: dunkler Boden auf Höhe der Gürtellinie, Armaturenbrett, Sitze mit Kopfstützen.
  // So sieht man durch die Scheiben eine Kabine statt der Lackoberseite, aus der der Fahrer ragt.
  {
    const seatX = W / 2 - 0.52;
    const seatZ = cab.z + cab.lb * 0.12;
    const IN = '#262321';
    const SEAT = '#2f2b28';
    trim.push(tint(at(box(cab.wb - 0.1, 0.012, cab.lb - 0.12), 0, top + 0.008, cab.z), IN));
    // Armaturenbrett: vorne bis an die Frontscheibe, hinten nicht ins Lenkrad
    const zf = (y) => cab.z + cab.lb / 2 + (cab.shift - (cab.lb - cab.lt) / 2) * (y / cab.h);
    const dashFront = zf(0.17) - 0.04;
    const wheelZ = seatZ + 0.42 * DRIVER_SCALE;
    const dashBack = Math.max(dashFront - 0.45, wheelZ + 0.1);
    if (dashFront - dashBack > 0.08) {
      trim.push(tint(at(box(cab.wb - 0.16, 0.17, dashFront - dashBack), 0, top + 0.085, (dashFront + dashBack) / 2), '#1b1b1d'));
    }
    const seatRow = (z, w, xs) => {
      for (const x of xs) {
        // Lehne (leicht nach hinten geneigt) + Kopfstütze
        trim.push(tint(at(rbox(w, 0.44, 0.11, 0.04), x, top + 0.16, z - 0.2, -0.14), SEAT));
        trim.push(tint(at(rbox(Math.min(w, 0.26), 0.15, 0.09, 0.03), x, top + 0.42, z - 0.24, -0.14), SEAT));
      }
    };
    seatRow(seatZ, 0.5, [seatX, -seatX]);
    // Rückbank (nicht beim Pick-up, dessen Kabine nur eine Reihe hat)
    if (!d.bed) {
      const rz = cab.z - cab.lb * 0.2;
      trim.push(tint(at(rbox(cab.wb - 0.26, 0.4, 0.11, 0.04), 0, top + 0.14, rz - 0.22, -0.16), SEAT));
    }
  }

  // Stoßstangen, Grill, Kennzeichen
  trim.push(tint(at(rbox(W + 0.02, 0.2, 0.22, 0.06), 0, bodyY + 0.08, L / 2 - 0.06), '#2a2b2e'));
  trim.push(tint(at(rbox(W + 0.02, 0.2, 0.22, 0.06), 0, bodyY + 0.08, -L / 2 + 0.06), '#2a2b2e'));
  trim.push(tint(at(box(W * 0.45, 0.14, 0.03), 0, top - 0.16, L / 2 + 0.005), '#16171a'));
  trim.push(tint(at(box(0.52, 0.12, 0.02), 0, bodyY + 0.12, L / 2 + 0.06), '#f2f2ea'));
  trim.push(tint(at(box(0.52, 0.12, 0.02), 0, top - 0.3, -L / 2 - 0.005), '#f2f2ea'));

  const wheels = [];
  const wx = W / 2 - 0.1;
  for (const s of [1, -1]) {
    wheels.push({ x: s * wx, z: d.base / 2, front: true });
    wheels.push({ x: s * wx, z: -d.base / 2, front: false });
  }

  return {
    name,
    length: L,
    width: W,
    // Fahrersitz (links, Blick nach +Z) und Tür zum Ein-/Aussteigen.
    // y = Unterkante der Fahrerfigur, so tief, dass der Kopf unter dem Dach bleibt
    seat: { x: W / 2 - 0.52, y: top + cab.h - 0.1 - DRIVER_TOP * DRIVER_SCALE, z: cab.z + cab.lb * 0.12 },
    door: { x: W / 2 + 0.75, z: cab.z + cab.lb * 0.12 },
    windowPos: { x: W / 2, y: top + cab.h * 0.45, z: cab.z + cab.lb * 0.2 },
    // Leuchtpunkte (rechte Seite; links gespiegelt)
    lamps: { hx: W / 2 - 0.3, hy: top - 0.12, hz: L / 2 + 0.06, tx: W / 2 - 0.28, ty: top - 0.14, tz: -L / 2 - 0.06 },
    wheelR: d.r,
    base: d.base,
    wheels,
    paintGeo: mergeGeometries(paint),
    glassGeo: mergeGeometries(glass),
    trimGeo: mergeGeometries(trim),
    lightsGeo: mergeGeometries(lights),
  };
}

/** Rad mit Radius 1 (wird pro Instanz skaliert), Achse entlang X. */
function wheelGeometry() {
  const tire = tint(at(new THREE.CylinderGeometry(1, 1, 0.68, 18), 0, 0, 0, 0, 0, Math.PI / 2), '#18181a');
  const rim = tint(at(new THREE.CylinderGeometry(0.62, 0.62, 0.7, 14), 0, 0, 0, 0, 0, Math.PI / 2), '#b9bcc0');
  const hub = tint(at(new THREE.CylinderGeometry(0.2, 0.2, 0.72, 8), 0, 0, 0, 0, 0, Math.PI / 2), '#6d7075');
  return mergeGeometries([tire, rim, hub]);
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
  return Object.entries(DEFS).map(([name, d]) => buildType(name, d));
}

export function carMaterials() {
  return {
    paint: new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.08 }),
    // leicht durchsichtig, damit man Fahrer im Auto erkennt
    glass: new THREE.MeshStandardMaterial({ color: 0x1b232b, roughness: 0.05, metalness: 0.85, transparent: true, opacity: 0.72, depthWrite: false }),
    trim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 }),
    wheel: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.3 }),
    // Scheinwerfer / Rücklichter: unbeleuchtet, Helligkeit steuert der Tag-Nacht-Zyklus
    lights: new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xcccccc }),
    wheelGeo: wheelGeometry(),
  };
}

export const PAINTS = [
  '#f2f2f0', '#f2f2f0', '#111214', '#111214', '#a9adb2', '#a9adb2', '#5b5f66',
  '#1d3557', '#8d1b1b', '#c7b89a', '#2f4f3a', '#e0b100', '#4a6fa5', '#6b2d3c',
];
