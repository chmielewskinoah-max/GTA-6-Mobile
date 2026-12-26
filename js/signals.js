import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeo } from './breakables.js';

// Ampeln an den Kreuzungen im Inneren der Stadt. Je Kreuzung vier Masten (einer pro Zufahrt,
// rechts vor der Kreuzung). Abwechselnd hat die Nord-Süd- und die Ost-West-Richtung Grün.
// Ein umgefahrener Mast schaltet die ganze Kreuzung ab (dann gilt wieder „wer zuerst kommt“).

const CYCLE = 23;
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

/** Zustand einer Richtung (0 grün, 1 gelb, 2 rot) zur Zeit t im Umlauf */
function phase(t, axis) {
  const s = axis === 'z' ? t : (t + CYCLE - (GREEN + YELLOW + ALLRED)) % CYCLE;
  if (s < GREEN) return 0;
  if (s < GREEN + YELLOW) return 1;
  return 2;
}

const SLOT = GREEN + YELLOW + ALLRED;
/** Zustand der Armgruppe g von n Gruppen zur Zeit t (0 grün, 1 gelb, 2 rot) */
function phaseOf(t, g, n) {
  const s = (t + (n - g) * SLOT) % (n * SLOT);
  return s < GREEN ? 0 : s < GREEN + YELLOW ? 1 : 2;
}

export class TrafficSignals {
  constructor(brk, colliders, { BLOCK, ROAD, HALF_BLOCKS, CURB, junctions = null }) {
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
    });
    this.pieceGeo = poleGeo;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = new THREE.Vector3();
    const one = new THREE.Vector3(1, 1, 1);
    const UP = new THREE.Vector3(0, 1, 0);
    const EDGE = HALF_BLOCKS * BLOCK;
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
      sig.heads.push({ group, lenses });
    };
    for (const J of junctions || []) {
      const sig = { key: J.key, x: J.x, z: J.z, groups: J.groups, offset: J.offset, heads: [], broken: false, state: null };
      for (const p of J.poles) pole(sig, p.x, p.y, p.z, p.rot, p.group);
      J.node.sig = sig;
      this.map.set(sig.key, sig);
      this.list.push(sig);
    }
    if (!junctions) for (let i = -HALF_BLOCKS + 1; i < HALF_BLOCKS; i++) {
      for (let j = -HALF_BLOCKS + 1; j < HALF_BLOCKS; j++) {
        const nx = i * BLOCK;
        const nz = j * BLOCK;
        const sig = { key: `${nx},${nz}`, x: nx, z: nz, offset: (((i * 3 + j * 7) % CYCLE) + CYCLE) % CYCLE, heads: [], broken: false, state: null };
        for (const axis of ['z', 'x']) {
          for (const d of [1, -1]) {
            // Mast rechts vor der Kreuzung, Lichter zeigen den ankommenden Autos entgegen
            const along = ROAD / 2 + 2.4;
            const side = ROAD / 2 + 0.6;
            const x = axis === 'z' ? nx - d * side : nx - d * along;
            const z = axis === 'z' ? nz - d * along : nz + d * side;
            const rot = axis === 'z' ? (d > 0 ? Math.PI : 0) : -d * Math.PI / 2;
            q.setFromAxisAngle(UP, rot);
            m.compose(v.set(x, CURB, z), q, one);
            const refs = [brk.inst('signalPole', m)];
            const lenses = [];
            for (let k = 0; k < 3; k++) {
              const lx = Math.sin(rot) * 0.15;
              const lz = Math.cos(rot) * 0.15;
              m.compose(v.set(x + lx, CURB + LENS_Y[k], z + lz), q, one);
              const ref = brk.inst('signalLens', m, OFF[LENS[k]].getHex());
              refs.push(ref);
              lenses.push(ref[1]);
            }
            const it = brk.add({
              type: 'signal', x, z, y: CURB, rot, ux: 1, uz: 0, hl: 0.12, hw: 0.12, h: 3.6, thr: 7, mass: 120, metal: true,
              refs, piece: poleGeo,
            }, colliders);
            it.signal = sig;
            sig.heads.push({ axis, lenses });
          }
        }
        void EDGE;
        this.map.set(sig.key, sig);
        this.list.push(sig);
      }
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
      if (sig.groups) {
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
        continue;
      }
      const t = (this.time + sig.offset) % CYCLE;
      const sz = phase(t, 'z');
      const sx = phase(t, 'x');
      const st = sz * 3 + sx;
      if (st === sig.state) continue;
      sig.state = st;
      for (const h of sig.heads) {
        const s = h.axis === 'z' ? sz : sx;
        const on = s === 0 ? 2 : s === 1 ? 1 : 0; // Linse: 0 rot, 1 gelb, 2 grün
        h.lenses.forEach((i, k) => mesh.setColorAt(i, k === on ? COLORS[LENS[k]] : OFF[LENS[k]]));
      }
      dirty = true;
    }
    if (dirty) mesh.instanceColor.needsUpdate = true;
  }

  /**
   * Darf ein Auto der Richtung axis in die Kreuzung? Gelb: nur, wer nicht mehr halten kann.
   * Kreuzungen ohne (funktionierende) Ampel: immer ja.
   */
  canGo(key, axis, toStop, speed) {
    const sig = this.map.get(key);
    if (!sig || sig.broken) return true;
    const t = (this.time + sig.offset) % CYCLE;
    const s = phase(t, axis);
    if (s === 0) return true;
    if (s === 1) return toStop < 1.5 + speed * speed / 12;
    return false;
  }

  /** Neue Stadt: darf die Armgruppe jetzt fahren? Gelb nur, wer nicht mehr halten kann. */
  go(sig, group, toStop, speed) {
    const p = phaseOf(this.time + sig.offset, group, sig.groups);
    return p === 0 || (p === 1 && toStop < 1.5 + (speed * speed) / 12);
  }
}
