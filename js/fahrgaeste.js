import * as THREE from 'three';
import { instantiate } from './character.js';
import { RAD } from './riesenrad.js';

// Fahrgäste in den Gondeln des Riesenrads. Damit das nichts kostet, sind es keine beweglichen Figuren: Sechs
// Haltungen werden einmal in feste, einfache Netze umgerechnet und je Haltung in einem Zug gezeichnet. Besetzte Gondeln
// lässt das Rad beim Einsteigen aus (Riesenrad.voll).

const N = 12;          // Plätze je Haltung
const NAH = 175;       // so weit sieht man sie
const PLATZ = 0.84;    // Abstand vom Mittelpunkt der Gondel
const { sin } = Math;

/** Haltung einer Figur einfrieren: alle Ecken einmal durch die Knochen rechnen */
function erstarrt(vorlage, stelle) {
  const rig = instantiate(vorlage); stelle(rig); const mesh = rig.root; mesh.updateMatrixWorld(true);
  const g = vorlage.fern(); const pos = g.attributes.position; const nor = g.attributes.normal; const si = g.attributes.skinIndex; const sw = g.attributes.skinWeight;
  const K = mesh.skeleton.bones.map((b, i) => new THREE.Matrix4().multiplyMatrices(b.matrixWorld, mesh.skeleton.boneInverses[i]));
  const P = new Float32Array(pos.count * 3); const Q = new Float32Array(pos.count * 3); const v = new THREE.Vector3(); const e = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    let x = 0; let y = 0; let z = 0; let a = 0; let b = 0; let c = 0;
    for (let k = 0; k < 4; k++) {
      const w = sw.getComponent(i, k); if (!w) continue; const m = K[si.getComponent(i, k)];
      v.fromBufferAttribute(pos, i).applyMatrix4(m); x += v.x * w; y += v.y * w; z += v.z * w; e.fromBufferAttribute(nor, i).transformDirection(m); a += e.x * w; b += e.y * w; c += e.z * w;
    }
    const l = Math.hypot(a, b, c) || 1; P.set([x, y, z], i * 3); Q.set([a / l, b / l, c / l], i * 3);
  }
  const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.BufferAttribute(P, 3)); o.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); o.setAttribute('color', g.attributes.color.clone()); if (g.index) o.setIndex(g.index.clone());
  mesh.skeleton.dispose(); return o;
}

const _m = new THREE.Matrix4(); const _r = new THREE.Matrix4(); const _p = new THREE.Vector3(); const _q = new THREE.Quaternion(); const _s = new THREE.Vector3(1, 1, 1); const _y = new THREE.Vector3(0, 1, 0);

export class Fahrgaeste {
  constructor({ scene, npcs, rad }) {
    Object.assign(this, { scene, npcs, rad }); this.netze = null;
    // feste Verteilung: nie zwei volle Gondeln hintereinander, damit der Spieler nicht lange wartet
    this.plan = []; let i = 1;
    while (i < RAD.N - 1) { const n = [2, 1, 2, 3, 2][this.plan.length % 5]; this.plan.push({ i, n, ab: 9.7 + (this.plan.length % 4) * 0.35, bis: 23.2 - (this.plan.length % 3) * 0.5, da: false }); i += this.plan.length % 3 ? 2 : 3; }
  }

  bauen() {
    const T = this.npcs.templates; const A = this.npcs.acts; const mat = this.mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    const H = [ // Haltungen: hinausschauen, zeigen, fotografieren, plaudern
      { headY: 0.75, headX: 0.08 }, { headY: -0.7, headX: 0.05, aR: -1.45, eR: -0.15, zR: -0.35 }, { headY: 0.25, aR: -1.15, eR: -1.05, aL: -1.15, eL: -1.05, zR: 0.14, zL: -0.14 },
      { headY: 0.45, headX: 0.02, aR: -0.6, eR: -1.3 }, { headY: -0.4, headX: 0.12 }, { headY: -0.85, aL: -0.9, eL: -0.35, zL: 0.5 },
    ];
    this.netze ||= []; const k = this.netze.length; const h = H[k]; // je Bild eine Haltung
    const g = erstarrt(T[(k * 5 + 2) % T.length], (rig) => A.animate({ rig, speed: 1.2, umbK: 0, act: { kind: 'sit', ph: k, fn: () => ({ upX: 0.02, aL: -0.62, eL: -0.62, aR: -0.62, eR: -0.62, ...h }) } }, 1, true));
    const im = new THREE.InstancedMesh(g, mat, N); im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.count = 0; im.visible = false; im.userData.outdoor = true; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.scene.add(im); this.netze.push(im);
  }

  update(stunde, regen, cam, d) {
    const W = this.rad; if (!W) return; const weit = d > 160;
    // Ein- und Aussteigen: oben oder wenn niemand hinsieht (die Runde dauert fast zwei Minuten)
    for (const g of this.plan) { const soll = stunde > g.ab && stunde < g.bis && regen < 0.3; if (soll === g.da) continue; const r = W.rest(g.i); if ((weit || !this.lief || (r > 2.6 && r < 3.6)) && W.gast !== g.i) { g.da = soll; if (soll) W.voll.add(g.i); else W.voll.delete(g.i); } }
    this.lief = true;
    const nah = Math.hypot(cam.x - W.x, cam.z - W.z) < NAH && W.voll.size > 0;
    if (!nah) { if (this.netze) for (const m of this.netze) m.visible = false; return; }
    if (!this.netze || this.netze.length < 6) { this.bauen(); return; }
    for (const m of this.netze) m.count = 0;
    let k = 0;
    for (const g of this.plan) {
      if (!g.da) { k += g.n; continue; }
      const o = W.lage(g.i);
      for (let j = 0; j < g.n; j++, k++) {
        const m = this.netze[k % 6]; if (m.count >= N) continue;
        const w = g.n === 1 ? 0.15 : g.n === 2 ? (j ? 0.42 : -0.42) : (j - 1) * 1.45; // 0 = gegenüber der Tür
        const x = Math.cos(w) * PLATZ; const z = sin(w) * PLATZ;
        _r.makeRotationX(o.tilt).setPosition(W.x, o.y, o.z); _m.compose(_p.set(x, RAD.BODEN, z), _q.setFromAxisAngle(_y, Math.atan2(-x, -z)), _s); m.setMatrixAt(m.count++, _m.premultiply(_r));
      }
    }
    for (const m of this.netze) { m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; }
  }
}
