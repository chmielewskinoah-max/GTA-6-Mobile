// Waffenmodelle (frei erfunden): einfache Kästen und Zylinder, zu einem Mesh pro Waffe
// zusammengefügt. Dieselben Teile ergeben auch das Symbol (Seitenansicht als SVG) für Anzeige,
// Waffenrad und Laden.
//
// Koordinaten der Waffe: Ursprung = Griff (dort liegt die rechte Hand), +z = Laufrichtung,
// +y = oben, −x = rechte Seite (Hülsenauswurf).

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Teil: [Art ('b' Quader | 'c' Zylinder entlang z), x, y, z, Breite (bzw. Radius), Höhe, Länge,
//        Neigung um x (rad, + = unteres Ende nach hinten), Farbe]
const DARK = '#1b1c1f';
const BLACK = '#141517';
const MODELS = {
  pistol: {
    parts: [
      ['b', 0, 0.062, 0.05, 0.03, 0.034, 0.19, 0, '#2b2d31'],     // Schlitten
      ['b', 0, 0.036, 0.04, 0.028, 0.022, 0.15, 0, DARK],          // Rahmen
      ['b', 0, -0.012, -0.012, 0.027, 0.105, 0.042, 0.22, DARK],   // Griff
      ['b', 0, 0.008, 0.045, 0.006, 0.024, 0.006, 0, DARK],        // Abzug
      ['b', 0, -0.004, 0.05, 0.02, 0.006, 0.05, 0, DARK],          // Abzugsbügel
      ['b', 0, 0.083, 0.13, 0.006, 0.008, 0.008, 0, BLACK],        // Korn
      ['b', 0, 0.083, -0.035, 0.022, 0.008, 0.008, 0, BLACK],      // Kimme
    ],
    muzzle: [0, 0.062, 0.15], eject: [-0.017, 0.072, 0.06], fore: [0.036, -0.026, -0.005], mag: [0, -0.07, -0.025],
    flash: 0.75,
  },
  smg: {
    parts: [
      ['b', 0, 0.072, 0.07, 0.044, 0.064, 0.28, 0, '#26282c'],     // Gehäuse
      ['b', 0, 0.065, 0.24, 0.05, 0.05, 0.08, 0, '#1e2023'],       // Handschutz
      ['c', 0, 0.08, 0.31, 0.011, 0, 0.08, 0, BLACK],              // Lauf
      ['b', 0, -0.035, 0.12, 0.026, 0.15, 0.036, -0.08, DARK],     // Magazin
      ['b', 0, -0.006, 0, 0.028, 0.095, 0.038, 0.25, DARK],        // Griff
      ['b', 0, 0.108, 0.02, 0.012, 0.018, 0.05, 0, BLACK],         // Visier
      ['b', 0.017, 0.075, -0.15, 0.01, 0.012, 0.18, 0, BLACK],     // Schulterstütze
      ['b', -0.017, 0.075, -0.15, 0.01, 0.012, 0.18, 0, BLACK],
      ['b', 0, 0.06, -0.245, 0.044, 0.085, 0.014, 0, DARK],        // Kappe
    ],
    muzzle: [0, 0.08, 0.355], eject: [-0.025, 0.085, 0.08], fore: [0, 0.028, 0.22], mag: [0, -0.09, 0.125],
    flash: 0.85,
  },
  rifle: {
    parts: [
      ['b', 0, 0.078, 0.06, 0.05, 0.08, 0.34, 0, '#34372f'],       // Gehäuse
      ['b', 0, 0.082, 0.36, 0.056, 0.06, 0.26, 0, '#5d5846'],      // Handschutz
      ['c', 0, 0.088, 0.585, 0.011, 0, 0.19, 0, BLACK],            // Lauf
      ['c', 0, 0.088, 0.665, 0.016, 0, 0.04, 0, BLACK],            // Mündungsfeuerdämpfer
      ['b', 0, 0.13, 0.08, 0.02, 0.018, 0.26, 0, DARK],            // Schiene
      ['b', 0, 0.146, -0.02, 0.022, 0.03, 0.04, 0, DARK],          // Kimme
      ['b', 0, 0.128, 0.47, 0.01, 0.05, 0.015, 0, DARK],           // Korn
      ['b', 0, -0.01, 0.15, 0.03, 0.1, 0.046, -0.15, '#26282b'],   // Magazin (oben)
      ['b', 0, -0.088, 0.172, 0.03, 0.075, 0.046, -0.45, '#26282b'], // Magazin (Bogen)
      ['b', 0, -0.006, 0, 0.03, 0.1, 0.04, 0.25, '#26282b'],       // Griff
      ['b', 0, 0.066, -0.225, 0.044, 0.085, 0.23, 0, '#5d5846'],   // Schaft
      ['b', 0, 0.06, -0.345, 0.05, 0.11, 0.02, 0, DARK],           // Schaftkappe
    ],
    muzzle: [0, 0.088, 0.69], eject: [-0.027, 0.09, 0.1], fore: [0, 0.04, 0.27], mag: [0, -0.07, 0.16],
    flash: 1,
  },
  shotgun: {
    parts: [
      ['b', 0, 0.08, 0.06, 0.05, 0.075, 0.22, 0, '#2a2b2e'],       // Gehäuse
      ['c', 0, 0.1, 0.42, 0.014, 0, 0.5, 0, '#1c1d20'],            // Lauf
      ['c', 0, 0.072, 0.37, 0.012, 0, 0.4, 0, '#1c1d20'],          // Röhrenmagazin
      ['b', 0, 0.07, 0.33, 0.048, 0.048, 0.16, 0, '#6e4a2c'],      // Pumpe (Holz)
      ['b', 0, 0.116, 0.655, 0.006, 0.01, 0.006, 0, '#c9c9c9'],    // Korn
      ['b', 0, 0.035, -0.04, 0.032, 0.075, 0.07, 0.45, '#6e4a2c'], // Griffstück
      ['b', 0, 0.05, -0.22, 0.042, 0.085, 0.28, -0.1, '#6e4a2c'],  // Schaft
      ['b', 0, 0.037, -0.365, 0.046, 0.115, 0.02, -0.1, DARK],     // Schaftkappe
      ['b', 0, 0.015, 0.05, 0.006, 0.022, 0.03, 0, DARK],          // Abzugsbügel
    ],
    muzzle: [0, 0.1, 0.675], eject: [-0.027, 0.085, 0.08], fore: [0, 0.035, 0.32], mag: [0, 0.03, 0.12],
    flash: 1.4, shell: true,
  },
  sniper: {
    parts: [
      ['b', 0, 0.085, 0.08, 0.05, 0.065, 0.3, 0, '#2e3336'],       // Gehäuse
      ['c', 0, 0.095, 0.56, 0.012, 0, 0.62, 0, '#17191b'],         // Lauf
      ['c', 0, 0.095, 0.89, 0.018, 0, 0.06, 0, '#17191b'],         // Mündungsbremse
      ['b', 0, 0.058, 0.36, 0.05, 0.05, 0.3, 0, '#4d5a3d'],        // Vorderschaft
      ['b', 0, 0.055, -0.2, 0.045, 0.1, 0.3, 0, '#4d5a3d'],        // Schaft
      ['b', 0, 0.115, -0.17, 0.04, 0.03, 0.15, 0, '#4d5a3d'],      // Wangenauflage
      ['b', 0, 0.05, -0.36, 0.05, 0.12, 0.025, 0, DARK],           // Schaftkappe
      ['b', 0, 0, 0, 0.032, 0.09, 0.04, 0.3, '#4d5a3d'],           // Griff
      ['b', 0, 0.035, 0.12, 0.03, 0.05, 0.07, 0, DARK],            // Magazin
      ['b', 0, 0.123, 0.02, 0.014, 0.03, 0.02, 0, BLACK],          // Montage
      ['b', 0, 0.123, 0.18, 0.014, 0.03, 0.02, 0, BLACK],
      ['c', 0, 0.155, 0.1, 0.02, 0, 0.26, 0, BLACK],               // Zielfernrohr
      ['c', 0, 0.155, 0.26, 0.028, 0, 0.07, 0, BLACK],             // Objektiv
      ['c', 0, 0.155, 0.297, 0.024, 0, 0.004, 0, '#5c7d99'],       // Linse
      ['c', 0, 0.155, -0.065, 0.025, 0, 0.06, 0, BLACK],           // Okular
      ['b', 0, 0.18, 0.1, 0.025, 0.025, 0.03, 0, BLACK],           // Turm
      ['b', -0.04, 0.09, -0.02, 0.05, 0.01, 0.01, 0, '#17191b'],   // Kammerstängel
    ],
    muzzle: [0, 0.095, 0.92], eject: [-0.03, 0.09, 0.05], fore: [0, 0.03, 0.33], mag: [0, 0.0, 0.12],
    flash: 1.5,
  },
};

export function gunModel(id) {
  return MODELS[id] || null;
}

const MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.2 });

/** Geometrie einer Waffe mit Vertexfarben (auch für die Auslage im Waffenladen). */
export function gunGeometry(id) {
  const m = MODELS[id];
  const col = new THREE.Color();
  const geos = m.parts.map(([t, x, y, z, w, h, l, rx, c]) => {
    const g = t === 'c' ? new THREE.CylinderGeometry(w, w, l, 10).rotateX(Math.PI / 2) : new THREE.BoxGeometry(w, h, l);
    if (rx) g.rotateX(rx);
    g.translate(x, y, z);
    col.set(c);
    const n = g.attributes.position.count;
    const a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g;
  });
  const geo = mergeGeometries(geos);
  geos.forEach((g) => g.dispose());
  return geo;
}

/** Mesh einer Waffe (ein Draw-Call). */
export function buildGunMesh(id) {
  const mesh = new THREE.Mesh(gunGeometry(id), MAT);
  mesh.castShadow = true;
  mesh.name = `gun-${id}`;
  return mesh;
}

/**
 * Symbol einer Waffe: Seitenansicht (Lauf nach rechts) als SVG.
 * colored = in den Farben des Modells, sonst einfarbig (currentColor).
 */
export function weaponIcon(id, colored = false) {
  const m = MODELS[id];
  if (!m) return FIST_ICON;
  let x0 = Infinity; let x1 = -Infinity; let y0 = Infinity; let y1 = -Infinity;
  const rects = [];
  for (const [t, , y, z, w, h, l, rx, c] of m.parts) {
    const hh = t === 'c' ? w * 2 : h;
    const cs = Math.cos(rx);
    const sn = Math.sin(rx);
    // Ecken (für die Ausdehnung des Bildes)
    for (const [u, v] of [[-l / 2, -hh / 2], [l / 2, -hh / 2], [l / 2, hh / 2], [-l / 2, hh / 2]]) {
      const px = z + u * cs - v * sn;
      const py = -y + u * sn + v * cs;
      x0 = Math.min(x0, px); x1 = Math.max(x1, px);
      y0 = Math.min(y0, py); y1 = Math.max(y1, py);
    }
    const r = t === 'c' ? ` rx="${(hh / 2).toFixed(4)}"` : ' rx="0.004"';
    rects.push(`<rect x="${(-l / 2).toFixed(4)}" y="${(-hh / 2).toFixed(4)}" width="${l.toFixed(4)}" height="${hh.toFixed(4)}"${r} transform="translate(${z.toFixed(4)} ${(-y).toFixed(4)}) rotate(${((rx * 180) / Math.PI).toFixed(2)})" fill="${colored ? c : 'currentColor'}"/>`);
  }
  const pad = 0.01;
  const vb = `${(x0 - pad).toFixed(3)} ${(y0 - pad).toFixed(3)} ${(x1 - x0 + 2 * pad).toFixed(3)} ${(y1 - y0 + 2 * pad).toFixed(3)}`;
  return `<svg class="gun-icon" viewBox="${vb}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${rects.join('')}</svg>`;
}

/** Faust (unbewaffnet). */
export const FIST_ICON = '<svg class="gun-icon fist" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><rect x="6" y="5" width="3.4" height="8" rx="1.7"/><rect x="9.6" y="4.2" width="3.4" height="8.6" rx="1.7"/><rect x="13.2" y="4.6" width="3.4" height="8.2" rx="1.7"/><rect x="16.8" y="5.8" width="3.1" height="7" rx="1.55"/><path d="M5.6 10.5h14.3v4.8c0 3-2.4 5.4-5.4 5.4h-3.6c-3 0-5.3-2.4-5.3-5.4z"/><rect x="3.4" y="10" width="7.2" height="3.2" rx="1.6" transform="rotate(28 7 11.6)"/></g></svg>';
