import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeo } from './breakables.js';
import { LICHT } from './nachtlicht.js';

// Ampeln an den großen Kreuzungen der Stadt: ein Mast pro Zufahrt, rechts vor der Kreuzung.
// Gegenüberliegende Zufahrten bilden eine Gruppe, die Gruppen haben abwechselnd Grün.
// Ein umgefahrener Mast schaltet die ganze Kreuzung ab (dann gilt wieder „wer zuerst kommt“).

const GREEN = 8;
const YELLOW = 2;
const ALLRED = 1.5;
const COLORS = {
  red: new THREE.Color(0xff2a1a).multiplyScalar(2.2),
  yellow: new THREE.Color(0xffb400).multiplyScalar(2),
  green: new THREE.Color(0x29ff7a).multiplyScalar(1.8),
};
const OFF = {
  red: new THREE.Color(0x2a0a08),
  yellow: new THREE.Color(0x2a1f06),
  green: new THREE.Color(0x082a14),
};
const LENS = ['red', 'yellow', 'green'];
const LENS_Y = [3.33, 3.03, 2.73];

const SLOT = GREEN + YELLOW + ALLRED;
/** Zustand der Armgruppe g von n Gruppen zur Zeit t (0 grün, 1 gelb, 2 rot) */
function phaseOf(t, g, n) {
  const s = (t + (n - g) * SLOT) % (n * SLOT);
  return s < GREEN ? 0 : s < GREEN + YELLOW ? 1 : 2;
}

export class TrafficSignals {
  constructor(brk, colliders, { junctions, licht = null }) {
    licht?.quellen.push((L) => this.leuchten(L));
    this.brk = brk;
    this.time = 0;
    this.map = new Map();
    this.list = [];
    const box = (w, h, d, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex);
    const poleGeo = mergeGeometries([
      paintGeo(new THREE.CylinderGeometry(0.065, 0.08, 3.55, 8).translate(0, 1.775, 0), '#3a3d42'),
      box(0.36, 1.0, 0.24, '#17191c', 0, 2.53, 0),
      box(0.4, 1.04, 0.03, '#0f1012', 0, 2.51, -0.13),
      ...LENS_Y.map((y) => box(0.3, 0.05, 0.16, '#17191c', 0, y + 0.1, 0.18)),
    ]);
    const lensGeo = paintGeo(new THREE.CylinderGeometry(0.105, 0.105, 0.03, 14).rotateX(Math.PI / 2), '#ffffff');
    const poleKind = brk.kind('signalPole', poleGeo);
    this.lensKind = brk.kind('signalLens', lensGeo, {
      material: new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), shadow: false, colorable: true,
      fern: paintGeo(new THREE.CircleGeometry(0.105, 8).translate(0, 0, 0.015), '#ffffff'),
    });
    this.pieceGeo = poleGeo;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    const UP = new THREE.Vector3(0, 1, 0);
    /** Mast mit drei Lichtern aufstellen (rot = Richtung, in die die Lichter zeigen) */
    const pole = (sig, x, y, z, rot, group) => {
      q.setFromAxisAngle(UP, rot);
      m.compose(v.set(x, y, z), q, one);
      const refs = [brk.inst('signalPole', m)];
      const lenses = [];
      for (let k = 0; k < 3; k++) {
        m.compose(v.set(x + Math.sin(rot) * 0.15, y + LENS_Y[k], z + Math.cos(rot) * 0.15), q, one);
        const ref = brk.inst('signalLens', m, OFF[LENS[k]].getHex());
        refs.push(ref);
        lenses.push(ref[1]);
      }
      const it = brk.add({ type: 'signal', x, z, y, rot, ux: 1, uz: 0, hl: 0.12, hw: 0.12, h: 3.6, thr: 7, mass: 120, metal: true, refs, piece: poleGeo }, colliders);
      it.signal = sig;
      sig.heads.push({ group, lenses, x: x + Math.sin(rot) * 0.3, y, z: z + Math.cos(rot) * 0.3, nx: Math.sin(rot), nz: Math.cos(rot) });
    };
    for (const J of junctions) {
      const sig = { key: J.key, x: J.x, z: J.z, groups: J.groups, offset: J.offset, heads: [], broken: false, state: null };
      for (const p of J.poles) pole(sig, p.x, p.y, p.z, p.rot, p.group);
      J.node.sig = sig;
      this.map.set(sig.key, sig);
      this.list.push(sig);
    }
    const prev = brk.onBreak;
    brk.onBreak = (it) => {
      prev?.(it);
      if (it.signal) this.disable(it.signal);
    };
    this.kinds = poleKind;
  }

  disable(sig) {
    sig.broken = true;
    sig.state = 'off';
    const mesh = this.lensKind.mesh;
    if (!mesh) return;
    for (const h of sig.heads) h.lenses.forEach((i, k) => mesh.setColorAt(i, OFF[LENS[k]]));
    mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.time += dt;
    const mesh = this.lensKind.mesh;
    if (!mesh) return;
    let dirty = false;
    for (const sig of this.list) {
      if (sig.broken) continue;
      const t = this.time + sig.offset;
      let st = 0;
      for (let g = 0; g < sig.groups; g++) st = st * 3 + phaseOf(t, g, sig.groups);
      if (st === sig.state) continue;
      sig.state = st;
      for (const h of sig.heads) {
        const on = 2 - phaseOf(t, h.group, sig.groups);
        h.lenses.forEach((i, k) => mesh.setColorAt(i, k === on ? COLORS[LENS[k]] : OFF[LENS[k]]));
      }
      dirty = true;
    }
    if (dirty) mesh.instanceColor.needsUpdate = true;
  }

  /** Nachts: Schein, farbiges Licht auf dem Boden und Spiegelstreifen (nachtlicht.js) */
  leuchten(L) {
    const c = L.camPos;
    for (const sig of this.list) {
      if (sig.broken || Math.abs(sig.x - c.x) > 170 || Math.abs(sig.z - c.z) > 170) continue;
      const t = this.time + sig.offset;
      for (const h of sig.heads) {
        const dx = c.x - h.x; const dz = c.z - h.z;
        const vorn = (dx * h.nx + dz * h.nz) / (Math.hypot(dx, dz) + 0.1);
        const on = 2 - phaseOf(t, h.group, sig.groups);
        const f = LICHT[on === 0 ? 'rot' : on === 1 ? 'gelb' : 'gruen'];
        L.boden(h.x + h.nx * 1.6, h.y, h.z + h.nz * 1.6, 0, 'weich', 3.2, 3.2, f, 0.055);
        if (vorn < 0.05) continue;
        const k = Math.min(1, vorn * 1.6);
        L.schein(h.x, h.y + LENS_Y[on], h.z, 1.5, f, 0.9 * k);
        L.streif(h.x, h.y, h.z, LENS_Y[on], f, 1.0 * k, 0.16);
      }
    }
  }

  /** Darf die Armgruppe jetzt fahren? Gelb nur, wer nicht mehr halten kann. */
  go(sig, group, toStop, speed) {
    const p = phaseOf(this.time + sig.offset, group, sig.groups);
    return p === 0 || (p === 1 && toStop < 1.5 + (speed * speed) / 12);
  }
}
