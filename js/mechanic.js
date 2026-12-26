import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildTemplate, instantiate, animateRig } from './character.js';
import { paint } from './geom.js';

// Mechaniker in den Werkstatt-Hallen (halls.js): winkt, redet mit den Händen, geht an seinen Platz,
// schraubt mit dem Schlagschrauber. Eine Figur je Halle, aus denselben Bausteinen wie alle anderen.

const LOOKS = {
  city: {
    body: 'f', skin: '#d8a27e', height: 1,
    hair: { style: 'ponytail', color: '#2a1420' },
    top: { type: 'tank', color: '#17181b' }, bottom: { type: 'pants', color: '#d9622b' }, shoes: { type: 'boots', color: '#1c1c1e', sole: '#3a3a3c' },
    extras: { tied: '#d9622b', gloves: '#22252a', goggles: '#c9a24a', rag: '#8f979e' },
  },
  airfield: {
    body: 'm', skin: '#e9c1a2', height: 1.03,
    hair: { style: 'messy', color: '#b9bcc0' }, beard: { style: 'short', color: '#b9bcc0' },
    top: { type: 'longsleeve', color: '#1d4a7a' }, bottom: { type: 'pants', color: '#1d3f66' }, shoes: { type: 'boots', color: '#3a2a1c', sole: '#1c1c1c' },
    extras: { vest: '#ff7a1f', glasses: '#22252a', muffs: '#f5c21b', gloves: '#c9b38a', watch: true },
  },
  gas: {
    body: 'm', skin: '#e3b08c', height: 1.0,
    hair: { style: 'buzz', color: '#a8a39a' }, beard: { style: 'full', color: '#b5b0a6' },
    top: { type: 'stripe', color: '#a8322a', color2: '#e6dcc4' }, bottom: { type: 'jeans', color: '#3c587e' }, shoes: { type: 'boots', color: '#6b4524', sole: '#2a1c12' },
    extras: { overall: '#3c587e', cap: '#2f5a46', rag: '#b3261e' },
  },
};

/** Schlagschrauber und Klemmbrett (hängen am Unterarm). */
function tool() {
  const b = (w, h, d, x, y, z, c, rx = 0) => paint(new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c);
  const c = (r, l, x, y, z, col) => paint(new THREE.CylinderGeometry(r, r, l, 12).translate(x, y, z), col);
  return mergeGeometries([b(0.05, 0.06, 0.13, 0, -0.33, 0.05, '#22252a'), b(0.085, 0.2, 0.09, 0, -0.42, 0.1, '#d8322c'), b(0.09, 0.05, 0.1, 0, -0.33, 0.1, '#22252a'), c(0.03, 0.09, 0, -0.55, 0.1, '#8f969e'), c(0.022, 0.05, 0, -0.61, 0.1, '#c9ced4'), b(0.07, 0.1, 0.08, 0, -0.33, -0.03, '#22252a')]);
}
function board() {
  const b = (w, h, d, x, y, z, c) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), c);
  return mergeGeometries([b(0.24, 0.012, 0.32, 0, 0, 0, '#6b4a2c'), b(0.21, 0.006, 0.28, 0, 0.009, 0.005, '#f4f2ea'), b(0.08, 0.02, 0.03, 0, 0.012, 0.15, '#c9ced4'), ...[0, 1, 2, 3, 4].map((i) => b(0.15, 0.002, 0.008, -0.01, 0.013, 0.09 - i * 0.045, '#7d8894'))]).rotateX(0.35).rotateY(0.2).translate(-0.06, -0.33, 0.11);
}

const damp = (a, b, k) => a + (b - a) * k;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class Mechanic {
  constructor(id, mat) {
    this.rig = instantiate(buildTemplate(LOOKS[id]));
    this.obj = this.rig.root;
    this.obj.visible = false;
    this.tool = new THREE.Mesh(tool(), mat);
    this.board = new THREE.Mesh(board(), mat);
    this.tool.castShadow = true;
    this.rig.armR.elbow.add(this.tool);
    this.rig.armL.elbow.add(this.board);
    this.tool.visible = false;
    this.mode = 'idle';
    this.t = 0;
    this.waveT = 0;
    this.heading = 0;
    this.path = [];
    this.look = null;     // Punkt, zu dem er schaut (Kamera, Auto)
    this.talking = false;
    this.quick = 1;
  }

  /** Sofort hinstellen (Weltkoordinaten). */
  put(x, y, z, heading) {
    this.obj.position.set(x, y, z);
    this.heading = heading;
    this.obj.rotation.set(0, heading, 0);
    this.path.length = 0;
    this.speed = 0;
    this.mode = 'idle';
  }

  wave() { this.waveT = 1.9; }

  /** Weg über Punkte [x, z], danach Blick in Richtung face und Haltung mode. */
  go(points, face, mode = 'idle') {
    this.path = points.map((p) => ({ x: p[0], z: p[1] }));
    this.after = { face, mode };
    this.mode = 'walk';
  }

  setMode(m) { this.mode = m; this.path.length = 0; }

  update(dt) {
    this.t += dt;
    const R = this.rig;
    const o = this.obj;
    if (this.mode === 'walk') {
      const p = this.path[0];
      const v = 1.7 * this.quick;
      const dx = p.x - o.position.x;
      const dz = p.z - o.position.z;
      const d = Math.hypot(dx, dz);
      const want = Math.atan2(dx, dz);
      this.heading += wrap(want - this.heading) * Math.min(1, dt * 9 * this.quick);
      const s = Math.min(d, v * dt * Math.max(0.15, Math.cos(wrap(want - this.heading))));
      if (d > 0.01) { o.position.x += (dx / d) * s; o.position.z += (dz / d) * s; }
      animateRig(R, dt, v, true);
      if (d - s < 0.08) {
        this.path.shift();
        if (!this.path.length) { this.mode = this.after.mode; this.face = this.after.face; }
      }
      this.waveT = 0;
    } else {
      if (this.face !== undefined && this.face !== null) this.heading += wrap(this.face - this.heading) * Math.min(1, dt * 7);
      this.pose(dt);
    }
    o.rotation.y = this.heading;
    this.tool.visible = this.mode === 'work' || (this.mode === 'walk' && this.after?.mode === 'work');
    this.board.visible = !this.tool.visible && this.waveT <= 0 && this.mode !== 'walk' && !!this.hasBoard;
    // Kopf zur Kamera bzw. zum Auto
    let yaw = 0;
    let nod = 0;
    if (this.look && this.mode !== 'work') {
      yaw = wrap(Math.atan2(this.look.x - o.position.x, this.look.z - o.position.z) - this.heading);
      yaw = Math.max(-0.9, Math.min(0.9, yaw));
      const h = Math.hypot(this.look.x - o.position.x, this.look.z - o.position.z) || 1;
      nod = Math.max(-0.35, Math.min(0.4, -(this.look.y - o.position.y - 1.6) / h));
    }
    if (this.mode === 'work') nod = 0.25;
    if (this.talking) { nod += Math.sin(this.t * 8.3) * 0.045 + Math.sin(this.t * 3.1) * 0.04; yaw += Math.sin(this.t * 1.7) * 0.07; }
    const k = Math.min(1, dt * 7);
    R.head.rotation.y = damp(R.head.rotation.y, yaw, k);
    R.head.rotation.x = damp(R.head.rotation.x, nod, k);
    R.head.rotation.z = damp(R.head.rotation.z, this.talking ? Math.sin(this.t * 2.3) * 0.05 : 0, k);
  }

  /** Haltung im Stand: atmen, Klemmbrett, Gesten, Winken, Schrauben. */
  pose(dt) {
    const R = this.rig;
    const t = this.t;
    const br = Math.sin(t * 1.9) * 0.015;
    // Zielwinkel: [Schulter x, z, y, Ellbogen x, z] je Arm
    let L = this.hasBoard ? [-0.45, 0.14, 0.2, -1.35, 0] : [0.05, 0.12, 0, -0.18, 0];
    let Q = [0.04, -0.13, 0, -0.2, 0];
    let lean = 0.015 + br;
    let twist = Math.sin(t * 0.55) * 0.05;
    let hip = 0.95;
    let legs = [0.02, -0.02, 0.05, 0.05];
    if (this.talking) {
      const g = Math.sin(t * 3.4);
      const g2 = Math.sin(t * 2.6 + 1.2);
      Q = [-0.55 + g * 0.16, -0.22 - Math.max(0, g2) * 0.18, 0.1, -1.25 + g2 * 0.3, 0];
      if (!this.hasBoard) L = [-0.42 + g2 * 0.16, 0.22 + Math.max(0, g) * 0.16, -0.1, -1.15 + g * 0.28, 0];
      twist += g2 * 0.05;
    }
    if (this.waveT > 0) {
      this.waveT -= dt;
      Q = [-2.75, -0.42, 0, -0.35, -0.1 + Math.sin(t * 11) * 0.42];
      lean = -0.03;
    }
    let k = Math.min(1, dt * 9);
    if (this.mode === 'work') {
      // vorgebeugt am Rad, beide Hände am Schrauber
      const j = this.shake ? Math.sin(t * 70) * 0.02 : 0;
      Q = [-1.0 + j, -0.02, 0.12, -0.72 - j, 0];
      L = [-0.95 + j, 0.05, -0.55, -0.9, 0];
      lean = 0.42;
      twist = 0;
      hip = 0.8;
      legs = [-0.72, -0.2, 0.95, 0.72];
      k = Math.min(1, dt * 12);
    }
    const arm = (A, v) => { A.shoulder.rotation.x = damp(A.shoulder.rotation.x, v[0], k); A.shoulder.rotation.z = damp(A.shoulder.rotation.z, v[1], k); A.shoulder.rotation.y = damp(A.shoulder.rotation.y, v[2], k); A.elbow.rotation.x = damp(A.elbow.rotation.x, v[3], k); A.elbow.rotation.z = damp(A.elbow.rotation.z, v[4], Math.min(1, dt * 22)); };
    arm(R.armL, L);
    arm(R.armR, Q);
    R.upper.rotation.x = damp(R.upper.rotation.x, lean, k);
    R.upper.rotation.y = damp(R.upper.rotation.y, twist, k);
    R.legL.thigh.rotation.x = damp(R.legL.thigh.rotation.x, legs[0], k);
    R.legR.thigh.rotation.x = damp(R.legR.thigh.rotation.x, legs[1], k);
    R.legL.knee.rotation.x = damp(R.legL.knee.rotation.x, legs[2], k);
    R.legR.knee.rotation.x = damp(R.legR.knee.rotation.x, legs[3], k);
    R.hips.position.y = damp(R.hips.position.y, hip + br * 0.4, k);
  }

  /** Spitze des Schraubers (Weltkoordinaten). */
  tip(out) {
    this.obj.updateMatrixWorld(true);
    return out.set(0, -0.63, 0.1).applyMatrix4(this.rig.armR.elbow.matrixWorld);
  }
}
