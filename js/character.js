import * as THREE from 'three';

// Eigener Hauptcharakter "Rico" – Farben hier anpassen, um das Outfit zu ändern.
export const DEFAULT_LOOK = {
  skin: 0xb07850,
  hair: 0x1c130d,
  beard: 0x24180f,
  cap: 0xc8302c,
  capBrim: 0x1b1b1f,
  shirt: 0xf1efe9,
  vest: 0x5b6440,
  vestPocket: 0x4b5334,
  jeans: 0x6e8db3,
  belt: 0x2a1f17,
  shoes: 0xf4f4f4,
  soles: 0x2b2b2b,
  watch: 0x222222,
  eyes: 0x15100c,
};

/**
 * Baut den Charakter aus Primitiven. Gibt Gruppe + Gelenke für die Animation zurück.
 * Modell steht auf y = 0 und schaut nach +Z, Größe ca. 1,85 m.
 */
export function createCharacter(look = DEFAULT_LOOK) {
  const mats = {};
  const mat = (key, opts = {}) => {
    if (!mats[key]) mats[key] = new THREE.MeshStandardMaterial({ color: look[key], roughness: 0.75, ...opts });
    return mats[key];
  };

  const add = (geo, material, parent, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, 4, 10);

  const root = new THREE.Group();

  // ---------- Hüfte ----------
  const hips = new THREE.Group();
  hips.position.y = 0.95;
  root.add(hips);
  add(box(0.4, 0.2, 0.24), mat('jeans'), hips, 0, 0.03, 0);
  add(box(0.42, 0.05, 0.26), mat('belt'), hips, 0, 0.12, 0);
  add(box(0.07, 0.05, 0.01), mat('watch', { metalness: 0.8, roughness: 0.3, color: 0xb8b8b8 }), hips, 0, 0.12, 0.131);

  // ---------- Beine (Oberschenkel -> Knie -> Schienbein -> Schuh) ----------
  const makeLeg = (side) => {
    const thigh = new THREE.Group();
    thigh.position.set(0.105 * side, 0, 0);
    hips.add(thigh);
    add(capsule(0.1, 0.27), mat('jeans'), thigh, 0, -0.22, 0);

    const knee = new THREE.Group();
    knee.position.y = -0.45;
    thigh.add(knee);
    add(capsule(0.088, 0.26), mat('jeans'), knee, 0, -0.2, 0);
    add(box(0.15, 0.09, 0.28), mat('shoes'), knee, 0, -0.44, 0.045);
    add(box(0.16, 0.025, 0.3), mat('soles'), knee, 0, -0.4875, 0.045);
    return { thigh, knee };
  };
  const legL = makeLeg(1);
  const legR = makeLeg(-1);

  // ---------- Oberkörper ----------
  const upper = new THREE.Group();
  hips.add(upper);
  add(box(0.44, 0.56, 0.24), mat('shirt'), upper, 0, 0.42, 0);
  // Weste: zwei Vorderteile + Rücken + Taschen
  add(box(0.15, 0.5, 0.27), mat('vest'), upper, 0.155, 0.44, 0);
  add(box(0.15, 0.5, 0.27), mat('vest'), upper, -0.155, 0.44, 0);
  add(box(0.45, 0.5, 0.04), mat('vest'), upper, 0, 0.44, -0.12);
  add(box(0.1, 0.08, 0.02), mat('vestPocket'), upper, 0.15, 0.3, 0.14);
  add(box(0.1, 0.08, 0.02), mat('vestPocket'), upper, -0.15, 0.3, 0.14);
  add(box(0.08, 0.06, 0.02), mat('vestPocket'), upper, 0.15, 0.52, 0.14);
  add(new THREE.CylinderGeometry(0.065, 0.075, 0.1, 10), mat('skin'), upper, 0, 0.74, 0);

  // ---------- Kopf ----------
  const head = new THREE.Group();
  head.position.y = 0.92;
  upper.add(head);
  add(box(0.27, 0.31, 0.28), mat('skin'), head);
  // Bart (Kinn + Wangen + Schnurrbart)
  add(box(0.28, 0.1, 0.2), mat('beard'), head, 0, -0.11, 0.05);
  add(box(0.02, 0.14, 0.16), mat('beard'), head, 0.135, -0.05, 0.04);
  add(box(0.02, 0.14, 0.16), mat('beard'), head, -0.135, -0.05, 0.04);
  add(box(0.12, 0.025, 0.02), mat('beard'), head, 0, -0.045, 0.145);
  // Gesicht
  add(box(0.05, 0.07, 0.05), mat('skin'), head, 0, 0.0, 0.15);                // Nase
  add(box(0.04, 0.07, 0.04), mat('skin'), head, 0.145, 0.01, 0);              // Ohren
  add(box(0.04, 0.07, 0.04), mat('skin'), head, -0.145, 0.01, 0);
  const eye = box(0.045, 0.03, 0.01);
  add(eye, mat('eyes'), head, 0.062, 0.045, 0.142);
  add(eye, mat('eyes'), head, -0.062, 0.045, 0.142);
  const brow = box(0.07, 0.018, 0.012);
  add(brow, mat('hair'), head, 0.062, 0.085, 0.143);
  add(brow, mat('hair'), head, -0.062, 0.085, 0.143);
  add(box(0.28, 0.14, 0.06), mat('hair'), head, 0, 0.06, -0.125);            // Haare hinten
  // Cap
  add(box(0.295, 0.11, 0.3), mat('cap'), head, 0, 0.19, -0.005);
  add(box(0.25, 0.025, 0.15), mat('capBrim'), head, 0, 0.145, 0.205);
  add(box(0.04, 0.02, 0.04), mat('cap'), head, 0, 0.255, -0.005);

  // ---------- Arme (Schulter -> Ellbogen -> Hand) ----------
  const makeArm = (side) => {
    const shoulder = new THREE.Group();
    shoulder.position.set(0.3 * side, 0.64, 0);
    shoulder.rotation.z = 0.1 * side;
    upper.add(shoulder);
    add(box(0.15, 0.17, 0.16), mat('shirt'), shoulder, 0, -0.07, 0);        // Ärmel
    add(capsule(0.062, 0.18), mat('skin'), shoulder, 0, -0.16, 0);

    const elbow = new THREE.Group();
    elbow.position.y = -0.3;
    shoulder.add(elbow);
    add(capsule(0.055, 0.2), mat('skin'), elbow, 0, -0.13, 0);
    add(box(0.09, 0.1, 0.07), mat('skin'), elbow, 0, -0.3, 0.005);           // Hand
    if (side === 1) add(box(0.12, 0.035, 0.12), mat('watch'), elbow, 0, -0.22, 0);
    return { shoulder, elbow };
  };
  const armL = makeArm(1);
  const armR = makeArm(-1);

  return { root, hips, upper, head, legL, legR, armL, armR };
}
