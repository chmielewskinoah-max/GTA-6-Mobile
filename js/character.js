import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

// Hauptcharakter "Lucas" – Farben hier anpassen, um das Outfit zu ändern.
export const DEFAULT_LOOK = {
  skin: 0xc08a62,
  hair: 0x1e1610,
  stubble: 0x3b2b20,
  eyes: 0x15100c,
  tee: 0x575c64,
  jacket: 0x7a7d55,
  jacketDark: 0x62653f,
  jeans: 0x3a475a,
  boots: 0x7a4a2a,
  soles: 0x2a1d14,
  backpack: 0x3d3c37,
  backpackDark: 0x2a2926,
  buckle: 0x8a8a80,
  watchBand: 0x4a3020,
  watchFace: 0x9a9a9a,
  bracelet: 0x2a221c,
};

/**
 * Baut den Charakter aus Primitiven. Gibt Gruppe + Gelenke für die Animation zurück.
 * Modell steht auf y = 0 und schaut nach +Z, Größe ca. 1,85 m.
 */
export function createCharacter(look = DEFAULT_LOOK) {
  const mats = {};
  const mat = (key, opts = {}) => {
    if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial({ color: look[key], roughness: key === 'skin' ? 0.6 : 0.85, ...opts });
    return mats[key];
  };

  const add = (geo, material, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  // abgerundete Kanten wirken deutlich weniger klotzig
  const box = (w, h, d) => new RoundedBoxGeometry(w, h, d, 2, Math.min(w, h, d) * 0.32);
  const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);

  const root = new THREE.Group();

  // ---------- Hüfte ----------
  const hips = new THREE.Group();
  hips.position.y = 0.95;
  root.add(hips);
  add(box(0.4, 0.2, 0.24), mat('jeans'), hips, 0, 0.03, 0);

  // ---------- Beine: dunkle Jeans + braune Boots ----------
  const makeLeg = (side) => {
    const thigh = new THREE.Group();
    thigh.position.set(0.105 * side, 0, 0);
    hips.add(thigh);
    add(capsule(0.1, 0.27), mat('jeans'), thigh, 0, -0.22, 0);

    const knee = new THREE.Group();
    knee.position.y = -0.45;
    thigh.add(knee);
    add(capsule(0.09, 0.25), mat('jeans'), knee, 0, -0.2, 0);
    add(box(0.16, 0.15, 0.2), mat('boots'), knee, 0, -0.395, 0);             // Schaft
    add(box(0.155, 0.09, 0.14), mat('boots'), knee, 0, -0.425, 0.12);        // Vorderfuß
    add(box(0.17, 0.03, 0.32), mat('soles'), knee, 0, -0.485, 0.045);        // Sohle
    add(box(0.06, 0.1, 0.01), mat('soles'), knee, 0, -0.39, 0.101);          // Schnürung
    return { thigh, knee };
  };
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  // ---------- Oberkörper: graues Shirt + offene Feldjacke ----------
  const upper = new THREE.Group();
  hips.add(upper);
  add(box(0.42, 0.56, 0.23), mat('tee'), upper, 0, 0.42, 0);

  // Jacke (offen, hüftlang)
  const jy = 0.33;
  const jh = 0.76;
  add(box(0.16, jh, 0.27), mat('jacket'), upper, 0.155, jy, 0);
  add(box(0.16, jh, 0.27), mat('jacket'), upper, -0.155, jy, 0);
  add(box(0.47, jh, 0.05), mat('jacket'), upper, 0, jy, -0.115);
  add(box(0.47, 0.07, 0.28), mat('jacketDark'), upper, 0, jy - jh / 2 + 0.035, 0); // Saum
  // Kragen
  add(box(0.13, 0.09, 0.05), mat('jacketDark'), upper, 0.1, 0.72, 0.1, -0.3, 0, 0.35);
  add(box(0.13, 0.09, 0.05), mat('jacketDark'), upper, -0.1, 0.72, 0.1, -0.3, 0, -0.35);
  add(box(0.32, 0.09, 0.05), mat('jacketDark'), upper, 0, 0.74, -0.12);
  // Brusttaschen mit Klappe
  for (const s of [1, -1]) {
    add(box(0.11, 0.11, 0.02), mat('jacket'), upper, 0.16 * s, 0.5, 0.142);
    add(box(0.12, 0.035, 0.03), mat('jacketDark'), upper, 0.16 * s, 0.565, 0.145);
    add(box(0.13, 0.13, 0.02), mat('jacket'), upper, 0.16 * s, 0.1, 0.142);
    add(box(0.14, 0.035, 0.03), mat('jacketDark'), upper, 0.16 * s, 0.175, 0.145);
    // Schulterklappe
    add(box(0.05, 0.015, 0.14), mat('jacketDark'), upper, 0.22 * s, 0.705, 0);
  }

  // Rucksack
  const pack = new THREE.Group();
  pack.position.set(0, 0.4, -0.215);
  upper.add(pack);
  add(box(0.34, 0.42, 0.15), mat('backpack'), pack);
  add(box(0.35, 0.2, 0.16), mat('backpackDark'), pack, 0, 0.13, -0.005);     // Deckelklappe
  add(box(0.24, 0.14, 0.05), mat('backpack'), pack, 0, -0.08, -0.095);       // Fronttasche
  add(box(0.25, 0.04, 0.055), mat('backpackDark'), pack, 0, -0.01, -0.097);
  add(box(0.06, 0.18, 0.12), mat('backpack'), pack, 0.2, -0.06, 0);          // Seitentaschen
  add(box(0.06, 0.18, 0.12), mat('backpack'), pack, -0.2, -0.06, 0);
  for (const s of [1, -1]) {
    add(box(0.035, 0.16, 0.01), mat('backpackDark'), pack, 0.08 * s, 0.03, -0.086);
    add(box(0.045, 0.03, 0.015), mat('buckle', { metalness: 0.6, roughness: 0.4 }), pack, 0.08 * s, -0.04, -0.09);
    // Schultergurte (oben drüber und vorne runter)
    add(box(0.055, 0.025, 0.3), mat('backpackDark'), upper, 0.13 * s, 0.725, 0.0);
    add(box(0.055, 0.34, 0.02), mat('backpackDark'), upper, 0.13 * s, 0.53, 0.15);
  }

  add(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), mat('skin'), upper, 0, 0.77, 0);

  // ---------- Kopf: kurze dunkle Haare, Dreitagebart ----------
  const head = new THREE.Group();
  head.position.y = 0.94;
  upper.add(head);
  add(box(0.27, 0.31, 0.28), mat('skin'), head);
  // Haare
  add(box(0.29, 0.07, 0.3), mat('hair'), head, 0, 0.17, -0.005);
  add(box(0.28, 0.05, 0.08), mat('hair'), head, 0, 0.15, 0.12, 0.25, 0, 0);  // Stirnpartie
  add(box(0.08, 0.05, 0.1), mat('hair'), head, 0.06, 0.2, 0.05, 0.3, 0, 0.2);  // etwas Volumen
  add(box(0.08, 0.05, 0.1), mat('hair'), head, -0.05, 0.2, -0.02, -0.2, 0, -0.15);
  add(box(0.02, 0.12, 0.2), mat('hair'), head, 0.139, 0.09, -0.03);
  add(box(0.02, 0.12, 0.2), mat('hair'), head, -0.139, 0.09, -0.03);
  add(box(0.28, 0.2, 0.05), mat('hair'), head, 0, 0.07, -0.13);
  // Dreitagebart
  add(box(0.275, 0.08, 0.19), mat('stubble'), head, 0, -0.12, 0.05);
  add(box(0.012, 0.13, 0.15), mat('stubble'), head, 0.137, -0.06, 0.05);
  add(box(0.012, 0.13, 0.15), mat('stubble'), head, -0.137, -0.06, 0.05);
  add(box(0.11, 0.02, 0.015), mat('stubble'), head, 0, -0.05, 0.143);
  // Gesicht
  add(box(0.05, 0.075, 0.05), mat('skin'), head, 0, 0.0, 0.15);              // Nase
  add(box(0.04, 0.07, 0.04), mat('skin'), head, 0.145, 0.01, 0);             // Ohren
  add(box(0.04, 0.07, 0.04), mat('skin'), head, -0.145, 0.01, 0);
  const eye = box(0.045, 0.028, 0.01);
  add(eye, mat('eyes'), head, 0.062, 0.045, 0.142);
  add(eye, mat('eyes'), head, -0.062, 0.045, 0.142);
  const brow = box(0.075, 0.022, 0.014);
  add(brow, mat('hair'), head, 0.062, 0.083, 0.143, 0, 0, -0.08);
  add(brow, mat('hair'), head, -0.062, 0.083, 0.143, 0, 0, 0.08);

  // ---------- Arme: Jackenärmel bis unter den Ellbogen hochgekrempelt ----------
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.3 * side, 0.64, 0);
    shoulder.rotation.z = 0.1 * side;
    upper.add(shoulder);
    add(capsule(0.078, 0.2), mat('jacket'), shoulder, 0, -0.15, 0);

    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);
    add(capsule(0.08, 0.04), mat('jacket'), elbow, 0, -0.02, 0);
    add(new THREE.CylinderGeometry(0.083, 0.08, 0.07, 10), mat('jacketDark'), elbow, 0, -0.07, 0); // Krempe
    add(capsule(0.056, 0.17), mat('skin'), elbow, 0, -0.17, 0);
    add(box(0.09, 0.1, 0.07), mat('skin'), elbow, 0, -0.32, 0.005);          // Hand
    if (side === 1) {
      // Uhr am linken Handgelenk
      add(new THREE.CylinderGeometry(0.064, 0.064, 0.035, 10), mat('watchBand'), elbow, 0, -0.245, 0);
      add(box(0.05, 0.045, 0.02), mat('watchFace', { metalness: 0.7, roughness: 0.35 }), elbow, 0.0, -0.245, 0.065);
    } else {
      // Armbänder rechts
      add(new THREE.TorusGeometry(0.06, 0.008, 6, 14), mat('bracelet'), elbow, 0, -0.24, 0, Math.PI / 2);
      add(new THREE.TorusGeometry(0.061, 0.006, 6, 14), mat('bracelet'), elbow, 0, -0.255, 0, Math.PI / 2);
    }
    return { shoulder, elbow };
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  return { root, hips, upper, head, legL, legR, armL, armR };
}
