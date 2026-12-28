import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { teileEcken } from './sparsam.js';

// Charakter-Baukasten.
// Eine Figur wird aus Primitiven zusammengesetzt und danach zu EINEM SkinnedMesh
// "gebacken" (jedes Teil hängt starr an einem Knochen). So kostet jede Figur nur
// einen Draw-Call – wichtig, damit viele NPCs auf dem Handy flüssig laufen.

// ---------------------------------------------------------------- Hauptcharakter

export const LUCAS = {
  body: 'm',
  height: 1,
  skin: '#c08a62',
  hair: { style: 'messy', color: '#1e1610' },
  beard: { style: 'stubble', color: '#3b2b20' },
  top: { type: 'fieldjacket', color: '#575c64', jacket: '#7a7d55', jacketDark: '#62653f' },
  bottom: { type: 'jeans', color: '#3a475a' },
  shoes: { type: 'boots', color: '#7a4a2a', sole: '#2a1d14' },
  extras: { backpack: { color: '#3d3c37', dark: '#2a2926' }, watch: true, bracelets: true },
};

// ---------------------------------------------------------------- Körperbau

const MALE = {
  sx: 0.3, torsoW: 0.44, torsoD: 0.24, hipW: 0.4, legX: 0.105, thighR: 0.1, shinR: 0.088,
  armR: 0.064, foreR: 0.055, headW: 0.27, headH: 0.31, headD: 0.28, hand: 0.09, sleeve: 0.15,
};
const FEMALE = {
  sx: 0.255, torsoW: 0.36, torsoD: 0.22, hipW: 0.38, legX: 0.098, thighR: 0.094, shinR: 0.078,
  armR: 0.054, foreR: 0.047, headW: 0.25, headH: 0.29, headD: 0.26, hand: 0.076, sleeve: 0.13,
};

let grob = false; // baut gerade die einfache Form für entfernte Figuren (etwa ein Viertel der Dreiecke)
const box = (w, h, d) => (grob && Math.min(w, h, d) < 0.045 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, grob ? 1 : 2, Math.min(w, h, d) * 0.32));
const capsule = (r, len) => new THREE.CapsuleGeometry(r, len, grob ? 2 : 3, grob ? 7 : 10);
const cyl = (rt, rb, h, seg = 10) => new THREE.CylinderGeometry(rt, rb, h, seg);
const darker = (hex, f = 0.75) => `#${new THREE.Color(hex).multiplyScalar(f).getHexString()}`;

/**
 * Baut eine Figur-Vorlage (Geometrie + Knochen-Definition). Vorlagen können von
 * beliebig vielen Figuren gleichzeitig benutzt werden. `fern()` liefert die einfache Form (erst bei Bedarf gebaut).
 */
export function buildTemplate(spec) {
  const T = baue(spec); let F = null;
  T.fernDa = () => !!F;
  T.fern = () => { if (!F) { grob = true; try { F = baue(spec).geometry; } finally { grob = false; } } return F; };
  return T;
}

function baue(spec) {
  const B = spec.body === 'f' ? FEMALE : MALE;
  const female = spec.body === 'f';
  const joints = [];
  const parts = [];

  const root = new THREE.Object3D();
  root.name = 'root';
  root.userData.joint = 0;
  joints.push(root);

  const joint = (name, parent, x, y, z) => {
    const o = new THREE.Object3D();
    o.name = name;
    o.position.set(x, y, z);
    o.userData.joint = joints.length;
    parent.add(o);
    joints.push(o);
    return o;
  };
  const group = (parent, x, y, z) => {
    const o = new THREE.Object3D();
    o.position.set(x, y, z);
    parent.add(o);
    return o;
  };
  const add = (geo, color, parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    parts.push({ geo, color, parent, pos: [x, y, z], rot: [rx, ry, rz] });
  };

  const skin = spec.skin;
  const top = spec.top;
  const bottom = spec.bottom;
  const shoes = spec.shoes;
  const ex = spec.extras || {};
  const isDress = top.type === 'dress';
  const lowerColor = isDress ? top.color : bottom.color;

  // ---------- Hüfte ----------
  const hips = joint('hips', root, 0, 0.95, 0);
  add(box(B.hipW, 0.2, 0.24), lowerColor, hips, 0, 0.03, 0);
  if (bottom && (bottom.type === 'jeans' || bottom.type === 'pants' || bottom.type === 'shorts') && !isDress) {
    add(box(B.hipW + 0.02, 0.045, 0.26), darker(bottom.color, 0.55), hips, 0, 0.12, 0); // Gürtel
  }

  // ---------- Beine ----------
  const longLegs = !isDress && (bottom.type === 'jeans' || bottom.type === 'pants');
  const thighCovered = longLegs || (!isDress && bottom.type === 'shorts');
  const legs = {};
  for (const [side, n] of [[1, 'L'], [-1, 'R']]) {
    const thigh = joint(`thigh${n}`, hips, B.legX * side, 0, 0);
    add(capsule(B.thighR, 0.27), thighCovered ? bottom.color : skin, thigh, 0, -0.22, 0);
    if (!isDress && bottom.type === 'shorts') {
      add(cyl(B.thighR + 0.012, B.thighR + 0.016, 0.1), bottom.color, thigh, 0, -0.38, 0);
    }
    const knee = joint(`knee${n}`, thigh, 0, -0.45, 0);
    add(capsule(B.shinR, 0.25), longLegs ? bottom.color : skin, knee, 0, -0.2, 0);

    if (shoes.type === 'boots') {
      add(box(0.16, 0.15, 0.2), shoes.color, knee, 0, -0.395, 0);
      add(box(0.155, 0.09, 0.14), shoes.color, knee, 0, -0.425, 0.12);
      add(box(0.17, 0.03, 0.32), shoes.sole, knee, 0, -0.485, 0.045);
      add(box(0.06, 0.1, 0.01), shoes.sole, knee, 0, -0.39, 0.101);
    } else if (shoes.type === 'flats') {
      add(box(0.115, 0.07, 0.25), shoes.color, knee, 0, -0.455, 0.04);
      add(box(0.12, 0.02, 0.26), shoes.sole, knee, 0, -0.49, 0.04);
    } else {
      // Sneaker
      add(box(female ? 0.13 : 0.15, 0.09, female ? 0.26 : 0.28), shoes.color, knee, 0, -0.44, 0.045);
      add(box(female ? 0.14 : 0.16, 0.03, female ? 0.27 : 0.3), shoes.sole, knee, 0, -0.485, 0.045);
    }
    legs[n] = { thigh, knee };
  }

  // Rock / Kleid hängt an der Hüfte
  if (isDress || bottom.type === 'skirt') {
    const len = isDress ? 0.5 : 0.42;
    add(cyl(B.hipW / 2 + 0.01, B.hipW / 2 + 0.09, len, 14), isDress ? top.color : bottom.color, hips, 0, 0.12 - len / 2, 0);
  }

  // ---------- Oberkörper ----------
  const upper = joint('upper', hips, 0, 0, 0);
  const torsoColor = top.type === 'fieldjacket' ? top.color : top.color;
  add(box(B.torsoW, 0.56, B.torsoD), torsoColor, upper, 0, 0.42, 0);

  if (top.type === 'stripe') {
    add(box(B.torsoW + 0.006, 0.08, B.torsoD + 0.006), top.color2, upper, 0, 0.47, 0);
    add(box(B.torsoW + 0.006, 0.04, B.torsoD + 0.006), top.color2, upper, 0, 0.36, 0);
  }
  if (top.type === 'hoodie') {
    add(box(B.torsoW * 0.7, 0.15, 0.1), darker(top.color, 0.85), upper, 0, 0.72, -B.torsoD / 2 - 0.02);
    add(box(B.torsoW * 0.55, 0.11, 0.02), darker(top.color, 0.85), upper, 0, 0.22, B.torsoD / 2 + 0.006);
  }
  if (top.type === 'tank') {
    // Schulterpartie freier: Haut an den Schultern
    for (const s of [1, -1]) add(box(0.1, 0.07, B.torsoD * 0.8), skin, upper, s * (B.torsoW / 2 - 0.05), 0.67, 0);
  }

  if (top.type === 'fieldjacket') {
    const jy = 0.33;
    const jh = 0.76;
    add(box(0.16, jh, 0.27), top.jacket, upper, 0.155, jy, 0);
    add(box(0.16, jh, 0.27), top.jacket, upper, -0.155, jy, 0);
    add(box(0.47, jh, 0.05), top.jacket, upper, 0, jy, -0.115);
    add(box(0.47, 0.07, 0.28), top.jacketDark, upper, 0, jy - jh / 2 + 0.035, 0);
    add(box(0.13, 0.09, 0.05), top.jacketDark, upper, 0.1, 0.72, 0.1, -0.3, 0, 0.35);
    add(box(0.13, 0.09, 0.05), top.jacketDark, upper, -0.1, 0.72, 0.1, -0.3, 0, -0.35);
    add(box(0.32, 0.09, 0.05), top.jacketDark, upper, 0, 0.74, -0.12);
    for (const s of [1, -1]) {
      add(box(0.11, 0.11, 0.02), top.jacket, upper, 0.16 * s, 0.5, 0.142);
      add(box(0.12, 0.035, 0.03), top.jacketDark, upper, 0.16 * s, 0.565, 0.145);
      add(box(0.13, 0.13, 0.02), top.jacket, upper, 0.16 * s, 0.1, 0.142);
      add(box(0.14, 0.035, 0.03), top.jacketDark, upper, 0.16 * s, 0.175, 0.145);
      add(box(0.05, 0.015, 0.14), top.jacketDark, upper, 0.22 * s, 0.705, 0);
    }
  }

  if (ex.vest) {
    // Warnweste mit Reflexstreifen
    const d = B.torsoD;
    add(box(B.torsoW + 0.022, 0.5, d + 0.03), ex.vest, upper, 0, 0.43, 0);
    for (const y of [0.29, 0.43]) add(box(B.torsoW + 0.03, 0.045, d + 0.038), '#e8ecdc', upper, 0, y, 0);
    for (const s of [1, -1]) add(box(0.045, 0.3, d + 0.038), '#e8ecdc', upper, 0.12 * s, 0.56, 0);
    add(box(0.014, 0.48, 0.01), darker(ex.vest, 0.5), upper, 0, 0.43, d / 2 + 0.018);
  }
  if (ex.apron) {
    // Schürze mit Latz, Träger und Band am Rücken
    const d = B.torsoD / 2;
    add(box(B.torsoW * 0.72, 0.36, 0.02), ex.apron, upper, 0, 0.42, d + 0.012);
    add(box(B.hipW + 0.05, 0.62, 0.02), ex.apron, hips, 0, -0.12, 0.155);
    add(box(B.hipW * 0.5, 0.13, 0.012), darker(ex.apron, 0.8), hips, 0, 0.0, 0.17);
    add(box(B.torsoW + 0.014, 0.035, d * 2 + 0.03), darker(ex.apron, 0.75), upper, 0, 0.2, 0);
    for (const s of [1, -1]) add(box(0.03, 0.16, 0.014), darker(ex.apron, 0.75), upper, s * B.torsoW * 0.27, 0.64, d + 0.01);
  }

  if (ex.backpack) {
    const bp = ex.backpack;
    const back = top.type === 'fieldjacket' ? 0.215 : B.torsoD / 2 + 0.085;
    const pack = group(upper, 0, 0.4, -back);
    add(box(0.34, 0.42, 0.15), bp.color, pack);
    add(box(0.35, 0.2, 0.16), bp.dark, pack, 0, 0.13, -0.005);
    add(box(0.24, 0.14, 0.05), bp.color, pack, 0, -0.08, -0.095);
    add(box(0.25, 0.04, 0.055), bp.dark, pack, 0, -0.01, -0.097);
    add(box(0.06, 0.18, 0.12), bp.color, pack, 0.2, -0.06, 0);
    add(box(0.06, 0.18, 0.12), bp.color, pack, -0.2, -0.06, 0);
    const front = top.type === 'fieldjacket' ? 0.15 : B.torsoD / 2 + 0.012;
    for (const s of [1, -1]) {
      add(box(0.035, 0.16, 0.01), bp.dark, pack, 0.08 * s, 0.03, -0.086);
      add(box(0.045, 0.03, 0.015), '#8a8a80', pack, 0.08 * s, -0.04, -0.09);
      add(box(0.055, 0.025, back + front), bp.dark, upper, 0.13 * s * (B.torsoW / 0.44), 0.725, (front - back) / 2);
      add(box(0.055, 0.34, 0.02), bp.dark, upper, 0.13 * s * (B.torsoW / 0.44), 0.53, front);
    }
  }

  if (ex.handbag) {
    // Umhängetasche: Riemen quer über die Brust, Tasche an der rechten Hüfte
    add(box(0.03, 0.62, 0.012), darker(ex.handbag, 0.7), upper, 0, 0.42, B.torsoD / 2 + 0.008, 0, 0, 0.62);
    add(box(0.03, 0.62, 0.012), darker(ex.handbag, 0.7), upper, 0, 0.42, -B.torsoD / 2 - 0.008, 0, 0, -0.62);
    add(box(0.07, 0.2, 0.22), ex.handbag, upper, -(B.torsoW / 2 + 0.04), 0.1, 0);
  }

  if (ex.overall) {
    // Latzhose: Latz mit Tasche, Träger vorne und hinten gekreuzt, Schnallen
    const c = ex.overall;
    const d = darker(c, 0.72);
    const f = B.torsoD / 2;
    const w = B.torsoW;
    add(box(w + 0.012, 0.16, B.torsoD + 0.014), c, upper, 0, 0.2, 0);
    add(box(w * 0.66, 0.34, 0.016), c, upper, 0, 0.42, f + 0.008);
    add(box(w * 0.66, 0.018, 0.02), d, upper, 0, 0.585, f + 0.01);
    add(box(w * 0.34, 0.12, 0.012), d, upper, 0, 0.47, f + 0.019);
    add(box(0.012, 0.09, 0.014), '#c9ced4', upper, 0.035, 0.5, f + 0.027);
    add(box(w * 0.6, 0.2, 0.014), c, upper, 0, 0.34, -f - 0.007);
    for (const s of [1, -1]) {
      add(box(0.045, 0.12, 0.014), c, upper, s * w * 0.27, 0.645, f + 0.007);
      add(box(0.045, 0.014, B.torsoD + 0.02), c, upper, s * w * 0.27, 0.706, 0);
      add(box(0.045, 0.34, 0.012), c, upper, s * w * 0.16, 0.56, -f - 0.007, 0, 0, s * 0.42);
      add(box(0.05, 0.035, 0.012), '#c9a24a', upper, s * w * 0.27, 0.59, f + 0.018);
      add(box(0.012, 0.13, 0.15), d, hips, s * (B.hipW / 2 + 0.004), -0.02, 0.02);
    }
  }
  if (ex.tied) {
    // Overall, Ärmel um die Hüfte geknotet
    const c = ex.tied;
    add(box(B.hipW + 0.07, 0.1, 0.32), c, hips, 0, 0.13, -0.005);
    add(box(B.hipW + 0.03, 0.12, 0.09), darker(c, 0.85), hips, 0, 0.09, -0.15);
    add(box(0.09, 0.075, 0.06), darker(c, 0.8), hips, 0.02, 0.12, 0.165);
    for (const s of [1, -1]) add(box(0.065, 0.24, 0.035), c, hips, 0.02 + s * 0.055, -0.02, 0.172, -0.08, 0, s * 0.2);
  }
  if (ex.vest) {
    // Weste mit Reflexstreifen
    const c = ex.vest;
    const f = B.torsoD / 2 + 0.012;
    for (const s of [1, -1]) { add(box(B.torsoW * 0.42, 0.52, 0.02), c, upper, s * B.torsoW * 0.29, 0.43, f); add(box(0.02, 0.5, B.torsoD + 0.02), c, upper, s * (B.torsoW / 2 + 0.01), 0.41, 0); }
    add(box(B.torsoW + 0.02, 0.54, 0.02), c, upper, 0, 0.43, -f);
    for (const y of [0.3, 0.42]) { for (const s of [1, -1]) add(box(B.torsoW * 0.42, 0.04, 0.024), '#e8edf0', upper, s * B.torsoW * 0.29, y, f); add(box(B.torsoW + 0.022, 0.04, 0.024), '#e8edf0', upper, 0, y, -f); }
    add(box(0.07, 0.1, 0.012), '#f4f4f0', upper, 0.12, 0.56, f + 0.014); add(box(0.05, 0.02, 0.014), '#12395f', upper, 0.12, 0.59, f + 0.015);
  }
  if (ex.rag) add(box(0.09, 0.2, 0.03), ex.rag, hips, -(B.hipW / 2 - 0.03), -0.06, -0.14, 0.1, 0, 0.08);

  add(cyl(0.062, 0.072, 0.1), skin, upper, 0, 0.77, 0);

  // ---------- Kopf ----------
  const head = joint('head', upper, 0, female ? 0.925 : 0.94, 0);
  const hw = B.headW;
  const hh = B.headH;
  const hd = B.headD;
  add(box(hw, hh, hd), skin, head);
  const hair = spec.hair;
  const hc = hair.color;
  const fz = hd / 2;
  const frei = !ex.helm; // unter dem Helm kein Haar auf dem Oberkopf, sonst ragt es durch die Schale
  switch (hair.style) {
    case 'bald':
      break;
    case 'buzz':
      add(box(hw + 0.01, 0.04, hd + 0.01), hc, head, 0, hh / 2 + 0.005, -0.005);
      add(box(hw + 0.01, 0.14, 0.03), hc, head, 0, 0.08, -fz);
      break;
    case 'messy':
      if (frei) {
        add(box(hw + 0.02, 0.07, hd + 0.02), hc, head, 0, hh / 2 + 0.015, -0.005);
        add(box(hw + 0.01, 0.05, 0.08), hc, head, 0, hh / 2 - 0.005, fz - 0.02, 0.25, 0, 0);
        add(box(0.08, 0.05, 0.1), hc, head, 0.06, hh / 2 + 0.045, 0.05, 0.3, 0, 0.2);
        add(box(0.08, 0.05, 0.1), hc, head, -0.05, hh / 2 + 0.045, -0.02, -0.2, 0, -0.15);
      }
      add(box(0.02, 0.12, 0.2), hc, head, hw / 2 + 0.004, 0.09, -0.03);
      add(box(0.02, 0.12, 0.2), hc, head, -hw / 2 - 0.004, 0.09, -0.03);
      add(box(hw + 0.01, 0.2, 0.05), hc, head, 0, 0.07, -fz + 0.01);
      break;
    case 'curly':
      for (let i = 0; i < (frei ? 9 : 0); i++) {
        const a = (i / 9) * Math.PI * 2;
        add(new THREE.IcosahedronGeometry(0.075, 1), hc, head, Math.cos(a) * hw * 0.38, hh / 2 + 0.02, Math.sin(a) * hd * 0.36 - 0.02);
      }
      if (frei) add(new THREE.IcosahedronGeometry(0.11, 1), hc, head, 0, hh / 2 + 0.04, -0.02);
      add(box(hw + 0.03, 0.2, 0.07), hc, head, 0, 0.06, -fz + 0.01);
      break;
    case 'long':
    case 'ponytail':
    case 'bun':
    case 'bob':
    default: {
      // Grundfrisur: Oberkopf, Pony, Seiten, Hinterkopf
      if (frei) {
        add(box(hw + 0.025, 0.07, hd + 0.025), hc, head, 0, hh / 2 + 0.01, -0.005);
        add(box(hw + 0.02, 0.05, 0.06), hc, head, 0, hh / 2 - 0.01, fz - 0.015, 0.3, 0, 0);
      }
      add(box(hw + 0.02, 0.2, 0.06), hc, head, 0, 0.06, -fz + 0.015);
      const sideLen = hair.style === 'long' ? 0.36 : hair.style === 'bob' ? 0.24 : 0.14;
      for (const s of [1, -1]) {
        add(box(0.025, sideLen, hd * 0.75), hc, head, s * (hw / 2 + 0.008), hh / 2 - sideLen / 2 + (frei ? 0.01 : -0.02), -0.035);
      }
      if (hair.style === 'long') add(box(hw + 0.03, 0.42, 0.06), hc, head, 0, -0.08, -fz - 0.005);
      if (hair.style === 'bob') add(box(hw + 0.03, 0.26, 0.06), hc, head, 0, 0.0, -fz - 0.005);
      if (hair.style === 'ponytail') {
        add(box(0.05, 0.05, 0.05), hc, head, 0, 0.08, -fz - 0.03);
        add(capsule(0.045, 0.22), hc, head, 0, -0.09, -fz - 0.06, 0.25, 0, 0);
      }
      if (hair.style === 'bun') add(new THREE.SphereGeometry(0.075, 12, 10), hc, head, 0, frei ? hh / 2 + 0.03 : 0.03, frei ? -fz + 0.02 : -fz - 0.03);
    }
  }

  if (spec.beard) {
    const bc = spec.beard.color;
    const full = spec.beard.style === 'full';
    add(box(hw + 0.005, full ? 0.12 : 0.08, full ? 0.21 : 0.19), bc, head, 0, full ? -0.11 : -0.12, 0.05);
    add(box(0.012, 0.13, 0.15), bc, head, hw / 2 + 0.002, -0.06, 0.05);
    add(box(0.012, 0.13, 0.15), bc, head, -hw / 2 - 0.002, -0.06, 0.05);
    add(box(0.11, 0.02, 0.015), bc, head, 0, -0.05, fz + 0.003);
  }

  // Gesicht
  add(box(0.045, 0.07, 0.05), skin, head, 0, 0.0, fz + 0.01);
  add(box(0.04, 0.07, 0.04), skin, head, hw / 2 + 0.01, 0.01, 0);
  add(box(0.04, 0.07, 0.04), skin, head, -hw / 2 - 0.01, 0.01, 0);
  const ex2 = 0.058 * (hw / 0.27);
  add(box(0.042, 0.026, 0.01), '#15100c', head, ex2, 0.045, fz + 0.002);
  add(box(0.042, 0.026, 0.01), '#15100c', head, -ex2, 0.045, fz + 0.002);
  const browW = female ? 0.06 : 0.075;
  add(box(browW, female ? 0.014 : 0.022, 0.014), hair.style === 'bald' ? darker(skin, 0.5) : hc, head, ex2, 0.083, fz + 0.003, 0, 0, -0.08);
  add(box(browW, female ? 0.014 : 0.022, 0.014), hair.style === 'bald' ? darker(skin, 0.5) : hc, head, -ex2, 0.083, fz + 0.003, 0, 0, 0.08);
  if (female) add(box(0.06, 0.016, 0.01), darker(skin, 0.6), head, 0, -0.085, fz + 0.002); // Lippen

  if (ex.sunglasses) {
    add(box(hw * 0.88, 0.05, 0.02), '#121212', head, 0, 0.045, fz + 0.012);
  }
  if (ex.helm) {
    // Schutzhelm: Schale mit Rippe und Rand, vorn etwas länger
    const shell = new THREE.SphereGeometry(1, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const sp = shell.attributes.position; // im Grundriss fast eckig wie der Kopf
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i); const z = sp.getZ(i); const l = Math.hypot(x, z); if (l > 1e-4) { const k = l / (Math.abs(x) ** 5 + Math.abs(z) ** 5) ** 0.2; sp.setX(i, x * k); sp.setZ(i, z * k); } }
    shell.computeVertexNormals();
    shell.scale(hw / 2 + 0.035, 0.15, hd / 2 + 0.04);
    add(shell, ex.helm, head, 0, hh / 2 - 0.02, -0.005);
    add(cyl(hw / 2 + 0.05, hw / 2 + 0.055, 0.018, 16), ex.helm, head, 0, hh / 2 - 0.02, 0.012);
    add(box(0.05, 0.03, hd * 0.9), darker(ex.helm, 0.85), head, 0, hh / 2 + 0.125, -0.005);
  }
  if (ex.cap) {
    add(box(hw + 0.025, 0.11, hd + 0.02), ex.cap, head, 0, hh / 2 + 0.035, -0.005);
    add(box(hw - 0.02, 0.025, 0.15), darker(ex.cap, 0.7), head, 0, hh / 2 - 0.01, fz + 0.065);
  }

  if (ex.glasses) {
    // Schutzbrille: klare Gläser mit Rahmen
    for (const sx of [1, -1]) {
      const gx = 0.06 * sx * (hw / 0.27);
      for (const y of [0.02, 0.072]) add(box(0.085, 0.009, 0.012), ex.glasses, head, gx, y, fz + 0.022);
      for (const k of [-0.042, 0.042]) add(box(0.009, 0.06, 0.012), ex.glasses, head, gx + k, 0.046, fz + 0.022);
      add(box(0.01, 0.012, hd * 0.75), ex.glasses, head, sx * (hw / 2 + 0.012), 0.055, 0.04);
    }
    add(box(0.03, 0.01, 0.012), ex.glasses, head, 0, 0.055, fz + 0.024);
  }
  if (ex.goggles) {
    // Schweißerbrille, auf die Stirn geschoben
    add(box(hw + 0.035, 0.035, hd + 0.035), '#1b1c1f', head, 0, hh / 2 - 0.03, 0);
    for (const sx of [1, -1]) { add(cyl(0.045, 0.05, 0.05, 12), ex.goggles, head, 0.062 * sx, hh / 2 - 0.02, fz + 0.03, Math.PI / 2 - 0.25); add(cyl(0.036, 0.036, 0.054, 12), '#20303a', head, 0.062 * sx, hh / 2 - 0.02, fz + 0.032, Math.PI / 2 - 0.25); }
  }
  if (ex.muffs) {
    // Gehörschutz um den Hals
    add(new THREE.TorusGeometry(0.115, 0.014, 6, 16, Math.PI), '#1b1c1f', upper, 0, 0.735, -0.01, -Math.PI / 2 - 0.2);
    for (const sx of [1, -1]) add(cyl(0.05, 0.055, 0.05, 12), ex.muffs, upper, 0.115 * sx, 0.735, 0.03, 0, 0, Math.PI / 2);
  }

  // ---------- Arme ----------
  const arms = {};
  const longSleeve = ['longsleeve', 'hoodie', 'blouse'].includes(top.type);
  for (const [side, n] of [[1, 'L'], [-1, 'R']]) {
    const shoulder = joint(`shoulder${n}`, upper, B.sx * side, 0.64, 0);
    shoulder.rotation.z = 0.1 * side;
    if (top.type === 'fieldjacket') {
      add(capsule(0.078, 0.2), top.jacket, shoulder, 0, -0.15, 0);
    } else if (longSleeve) {
      add(capsule(B.armR + 0.012, 0.18), top.color, shoulder, 0, -0.16, 0);
    } else {
      add(capsule(B.armR, 0.18), skin, shoulder, 0, -0.16, 0);
      if (top.type !== 'tank') add(box(B.sleeve, 0.16, B.sleeve + 0.01), top.color, shoulder, 0, -0.07, 0);
    }

    const elbow = joint(`elbow${n}`, shoulder, 0, -0.3, 0);
    if (top.type === 'fieldjacket') {
      add(capsule(0.08, 0.04), top.jacket, elbow, 0, -0.02, 0);
      add(cyl(0.083, 0.08, 0.07), top.jacketDark, elbow, 0, -0.07, 0);
      add(capsule(0.056, 0.17), skin, elbow, 0, -0.17, 0);
    } else if (longSleeve) {
      add(capsule(B.foreR + 0.01, 0.2), top.color, elbow, 0, -0.13, 0);
    } else {
      add(capsule(B.foreR, 0.2), skin, elbow, 0, -0.13, 0);
    }
    add(box(B.hand, 0.1, B.hand * 0.78), ex.gloves || skin, elbow, 0, -0.31, 0.005);
    if (ex.gloves) add(cyl(B.foreR + 0.012, B.foreR + 0.016, 0.05), ex.gloves, elbow, 0, -0.245, 0);
    if (ex.watch && side === 1) {
      add(cyl(0.064, 0.064, 0.035), '#4a3020', elbow, 0, -0.245, 0);
      add(box(0.05, 0.045, 0.02), '#9a9a9a', elbow, 0, -0.245, 0.065);
    }
    if (ex.bracelets && side === -1) {
      add(new THREE.TorusGeometry(0.06, 0.008, 6, 14), '#2a221c', elbow, 0, -0.24, 0, Math.PI / 2);
      add(new THREE.TorusGeometry(0.061, 0.006, 6, 14), '#2a221c', elbow, 0, -0.255, 0, Math.PI / 2);
    }
    arms[n] = { shoulder, elbow };
  }

  // ---------- Backen: alle Teile in ein Mesh mit Knochengewichten ----------
  root.updateMatrixWorld(true);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const color = new THREE.Color();
  const geos = parts.map((p) => {
    m.compose(new THREE.Vector3(...p.pos), q.setFromEuler(new THREE.Euler(...p.rot)), one);
    m.premultiply(p.parent.matrixWorld);
    // alle Teile nicht-indiziert, damit sie sich zusammenführen lassen
    const g = (p.geo.index ? p.geo.toNonIndexed() : p.geo.clone()).applyMatrix4(m);
    let j = p.parent;
    while (j.userData.joint === undefined) j = j.parent;
    const n = g.attributes.position.count;
    color.set(p.color);
    const col = new Float32Array(n * 3);
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b;
      si[i * 4] = j.userData.joint;
      sw[i * 4] = 1;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    return g;
  });
  const geometry = teileEcken(mergeGeometries(geos), true);
  geos.forEach((g) => g.dispose());
  parts.forEach((p) => p.geo.dispose());

  return {
    geometry,
    height: spec.height || 1,
    joints: joints.map((o) => ({
      name: o.name,
      parent: o.parent ? o.parent.userData.joint : -1,
      position: o.position.clone(),
      quaternion: o.quaternion.clone(),
    })),
  };
}

// Raumlicht: in beleuchteten Innenräumen (nachts) hellen Figuren in ihrer eigenen Farbe auf
export const roomFill = { value: 0 };
/** Stoff für Figuren mit eigenem Raumlicht `fill` (z. B. Verkäufer in beleuchteten Buden) */
export function figurenStoff(fill) {
  const M = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
  M.onBeforeCompile = (sh) => {
    sh.uniforms.uRoom = fill;
    sh.fragmentShader = 'uniform float uRoom;\n' + sh.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uRoom * vec3(1.0, 0.94, 0.84);',
    );
  };
  return M;
}
export const SHARED_MATERIAL = figurenStoff(roomFill);
/** Stärke des Raumlichts für Figuren (0 = draußen). */
export function setRoomLight(v) {
  roomFill.value = v;
}
export const roomLight = () => roomFill.value;

/** Erzeugt eine animierbare Figur aus einer Vorlage. */
export function instantiate(template) {
  const bones = template.joints.map((j) => {
    const b = new THREE.Bone();
    b.name = j.name;
    b.position.copy(j.position);
    b.quaternion.copy(j.quaternion);
    return b;
  });
  template.joints.forEach((j, i) => { if (j.parent >= 0) bones[j.parent].add(bones[i]); });

  const mesh = new THREE.SkinnedMesh(template.geometry, SHARED_MATERIAL);
  mesh.add(bones[0]);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.scale.setScalar(template.height); mesh.userData.vorlage = template;
  // großzügige Hülle, damit animierte Arme/Beine nicht weggeclippt werden
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1, 0), 1.3);

  const by = Object.fromEntries(bones.map((b) => [b.name, b]));
  return {
    root: mesh,
    hips: by.hips,
    upper: by.upper,
    head: by.head,
    legL: { thigh: by.thighL, knee: by.kneeL },
    legR: { thigh: by.thighR, knee: by.kneeR },
    armL: { shoulder: by.shoulderL, elbow: by.elbowL },
    armR: { shoulder: by.shoulderR, elbow: by.elbowR },
    anim: { phase: Math.random() * 6, time: Math.random() * 10 },
  };
}

// ---------------------------------------------------------------- Animation

function damp(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

/**
 * Lauf-/Renn-/Steh-/Sprunganimation.
 * @param speed  horizontale Geschwindigkeit in m/s
 * @param runSpeed  Geschwindigkeit, bei der die volle Rennanimation erreicht ist
 */
export function animateRig(rig, dt, speed, onGround, runSpeed = 6.5) {
  const { hips, upper, head, legL, legR, armL, armR, anim } = rig;
  anim.time += dt;
  const t = Math.min(speed / runSpeed, 1.4);
  const p = {};

  if (onGround) {
    anim.phase += dt * speed * (3.6 / (1 + speed * 0.09));
    const moving = speed > 0.15;
    const amp = moving ? 0.28 + 0.5 * Math.min(t, 1.15) : 0;
    const s = moving ? Math.sin(anim.phase) : 0;
    const kneeAmp = moving ? 0.3 + 0.95 * Math.min(t, 1.2) : 0;
    p.thighL = s * amp;
    p.thighR = -s * amp;
    p.kneeL = 0.05 + Math.max(0, Math.sin(anim.phase + 0.9)) * kneeAmp;
    p.kneeR = 0.05 + Math.max(0, Math.sin(anim.phase + Math.PI + 0.9)) * kneeAmp;
    p.armL = -s * amp * 0.8;
    p.armR = s * amp * 0.8;
    p.elbow = -(0.12 + 1.0 * Math.min(t, 1.2));
    p.armOut = 0;
    p.lean = 0.12 * t;
    p.twist = s * 0.12 * Math.min(t, 1);
    p.bob = moving ? Math.abs(Math.cos(anim.phase)) * 0.05 * Math.min(t + 0.2, 1.2) : Math.sin(anim.time * 2.2) * 0.008;
  } else {
    Object.assign(p, {
      thighL: -0.7, thighR: 0.2, kneeL: 1.1, kneeR: 0.5,
      armL: -0.7, armR: -0.5, elbow: -0.9, armOut: 0.3,
      lean: 0.08, twist: 0, bob: 0,
    });
  }

  const r = 18;
  legL.thigh.rotation.x = damp(legL.thigh.rotation.x, p.thighL, r, dt);
  legR.thigh.rotation.x = damp(legR.thigh.rotation.x, p.thighR, r, dt);
  legL.knee.rotation.x = damp(legL.knee.rotation.x, p.kneeL, r, dt);
  legR.knee.rotation.x = damp(legR.knee.rotation.x, p.kneeR, r, dt);
  armL.shoulder.rotation.x = damp(armL.shoulder.rotation.x, p.armL, r, dt);
  armR.shoulder.rotation.x = damp(armR.shoulder.rotation.x, p.armR, r, dt);
  armL.shoulder.rotation.z = damp(armL.shoulder.rotation.z, 0.1 + p.armOut, 10, dt);
  armR.shoulder.rotation.z = damp(armR.shoulder.rotation.z, -0.1 - p.armOut, 10, dt);
  armL.elbow.rotation.x = damp(armL.elbow.rotation.x, p.elbow, 12, dt);
  armR.elbow.rotation.x = damp(armR.elbow.rotation.x, p.elbow, 12, dt);
  upper.rotation.x = damp(upper.rotation.x, p.lean, 8, dt);
  upper.rotation.y = damp(upper.rotation.y, p.twist, 12, dt);
  head.rotation.y = damp(head.rotation.y, -p.twist * 0.8 + (rig.lookYaw || 0), 6, dt);
  const crouch = onGround ? 0.03 * Math.min(t, 1.2) : 0;
  hips.position.y = damp(hips.position.y, 0.95 + p.bob - crouch, 20, dt);
}

// ---------------------------------------------------------------- Zufällige Passanten

const SKINS = ['#f2cdb0', '#e5b48f', '#d09a72', '#b57d56', '#8d5b3c', '#634029'];
const HAIR = ['#14100c', '#2b1d14', '#4a3020', '#6e4d2e', '#a57c4c', '#d6bb83', '#8c8780', '#5a2418'];
const TOPS = ['#c0392b', '#2c6fbb', '#f2f2f0', '#222326', '#e3b23c', '#5b8c5a', '#8e44ad', '#e67e22', '#16a085', '#d35d6e', '#7f8c8d', '#f1dfc2', '#1f3a5f', '#f4a6b7', '#9fd3c7'];
const BOTTOMS = ['#2f3d55', '#3a4a6a', '#1f1f22', '#c8b89a', '#6b5b4b', '#556b2f', '#8a8f99', '#4d5a73', '#e8e2d4'];
const SHOES = [['#f4f4f4', '#d0d0d0'], ['#1c1c1c', '#f0f0f0'], ['#b3312c', '#f0f0f0'], ['#2c4f80', '#ececec'], ['#7a5a3c', '#3a2a1c'], ['#e8d9bd', '#8a7a60']];

/** Erzeugt ein zufälliges, plausibles Outfit für einen Passanten. */
export function randomSpec(rand, body) {
  const pick = (a) => a[(rand() * a.length) | 0];
  const chance = (p) => rand() < p;
  const skin = pick(SKINS);
  const hairColor = pick(HAIR);
  const [shoeColor, sole] = pick(SHOES);
  let topColor = pick(TOPS);
  const bottomColor = pick(BOTTOMS);
  if (topColor === bottomColor) topColor = pick(TOPS);

  if (body === 'm') {
    const top = { type: pick(['tee', 'tee', 'tank', 'longsleeve', 'hoodie', 'stripe']), color: topColor, color2: pick(TOPS) };
    return {
      body,
      height: 0.95 + rand() * 0.1,
      skin,
      hair: { style: pick(['short', 'buzz', 'bald', 'curly', 'messy', 'buzz']), color: hairColor },
      beard: chance(0.4) ? { style: pick(['stubble', 'full']), color: darker(hairColor, 0.9) } : null,
      top,
      bottom: { type: pick(['jeans', 'jeans', 'pants', 'shorts']), color: bottomColor },
      shoes: { type: chance(0.15) ? 'boots' : 'sneaker', color: shoeColor, sole },
      extras: {
        cap: chance(0.22) ? pick(TOPS) : null,
        sunglasses: chance(0.25),
        backpack: chance(0.15) ? { color: pick(BOTTOMS), dark: '#222' } : null,
        watch: chance(0.4),
      },
    };
  }

  const dress = chance(0.2);
  const top = dress
    ? { type: 'dress', color: pick(TOPS) }
    : { type: pick(['tee', 'tank', 'blouse', 'hoodie', 'stripe', 'tee']), color: topColor, color2: pick(TOPS) };
  return {
    body: 'f',
    height: 0.91 + rand() * 0.07,
    skin,
    hair: { style: pick(['long', 'ponytail', 'bun', 'bob', 'curly', 'long']), color: hairColor },
    beard: null,
    top,
    bottom: { type: dress ? 'skirt' : pick(['jeans', 'skirt', 'shorts', 'pants', 'jeans']), color: bottomColor },
    shoes: { type: chance(0.45) ? 'flats' : 'sneaker', color: shoeColor, sole },
    extras: {
      handbag: chance(0.4) ? pick(['#6b3e26', '#1c1c1c', '#c9a27a', '#8e2b3a', '#e8e2d4']) : null,
      sunglasses: chance(0.3),
      cap: chance(0.08) ? pick(TOPS) : null,
      watch: chance(0.3),
    },
  };
}
