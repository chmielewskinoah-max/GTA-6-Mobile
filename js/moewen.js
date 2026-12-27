import * as THREE from 'three';
import { birdGeometry, FLAP } from './nature.js';

// Möwen am Hafen: sitzen auf Pollern, Pfählen, Dächern und am Fischmarkt, trippeln und picken,
// fliegen auf, wenn jemand zu nah kommt, und landen an einer anderen freien Stelle.
// Zwei InstancedMeshes (sitzend und fliegend); gerechnet wird nur in der Nähe.

const N = 20;
const FAR = 170;       // ab hier ausgeblendet
const MOEWE = { rumpf: '#f4f5f3', sitz: '#f7f7f4', kopf: '#fbfbf8', hals: '#f7f7f4', schnabel: '#eebb2a', schwanz: '#e8eaea', flug: '#aeb8c0', an: '#a3aeb7', bein: '#e0913a' };
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _t = new THREE.Vector3();
const _s = new THREE.Vector3();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

export class Moewen {
  /** plaetze: [x, y, z, Boden?] – Boden = dort wird getrippelt und gepickt */
  constructor(scene, plaetze, mitte) {
    this.plaetze = plaetze.map(([x, y, z, boden]) => ({ x, y, z, boden: !!boden, frei: true }));
    this.mitte = mitte;
    this.onFlug = null;
    // Standard statt Lambert: sonst fehlt das Himmelslicht und weiße Möwen sind im Schatten schwarz
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
    this.sitz = new THREE.InstancedMesh(birdGeometry(true, MOEWE), mat, N);
    const fg = birdGeometry(false, MOEWE);
    this.schlag = new THREE.InstancedBufferAttribute(new Float32Array(N), 1);
    this.schlag.setUsage(THREE.DynamicDrawUsage);
    fg.setAttribute('aBeat', this.schlag);
    const fmat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
    fmat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aWing;\nattribute float aBeat;\n${FLAP}`)
        .replace('#include <begin_vertex>', 'vec3 transformed = flapWing(position, aWing, aBeat);')
        // schwarze Flügelspitzen
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz *= 1.0 - 0.8 * smoothstep(0.62, 0.95, abs(aWing));');
      // dünne Federn leuchten durch: Flügel von unten so hell wie von oben
      sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
    };
    fmat.customProgramCacheKey = () => 'moewe';
    this.flug = new THREE.InstancedMesh(fg, fmat, N);
    for (const m of [this.sitz, this.flug]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.userData.outdoor = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.visible = false;
      scene.add(m);
    }
    this.sitz.castShadow = true;
    this.list = [];
    for (let i = 0; i < N; i++) {
      const b = { i, mode: 'sitz', p: null, x: 0, y: 0, z: 0, h: rnd(0, 6.28), s: rnd(0.44, 0.52), ph: rnd(0, 9), t: rnd(8, 60), k: 0, len: 1, a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), d: new THREE.Vector3() };
      this.list.push(b);
      this.setze(b, this.platz(null, i < N * 0.45));
    }
  }

  /** Freier Platz, möglichst weit genug weg vom Störer. */
  platz(weg, boden) {
    let best = null;
    for (let k = 0; k < 24; k++) {
      const q = this.plaetze[(Math.random() * this.plaetze.length) | 0];
      if (!q.frei) continue;
      if (weg && Math.hypot(q.x - weg.x, q.z - weg.z) < 16) continue;
      if (boden !== undefined && q.boden !== boden && k < 14) continue;
      best = q;
      break;
    }
    return best;
  }

  setze(b, q) {
    if (!q) { b.p = null; b.mode = 'weg'; return; }
    if (b.p) b.p.frei = true;
    q.frei = false;
    b.p = q;
    b.mode = 'sitz';
    b.x = q.x; b.y = q.y; b.z = q.z;
    b.zx = q.x; b.zz = q.z;
    b.t = rnd(20, 90);
  }

  /** Auffliegen: Bogen über einen hohen Punkt zu einem anderen Platz. */
  auf(b, weg) {
    const q = this.platz(weg);
    if (!q) return false;
    if (b.p) b.p.frei = true;
    q.frei = false;
    b.p = q;
    b.mode = 'flug';
    b.k = 0;
    b.a.set(b.x, b.y, b.z);
    b.d.set(q.x, q.y, q.z);
    const dx = q.x - b.x;
    const dz = q.z - b.z;
    const l = Math.hypot(dx, dz) || 1;
    const seit = rnd(8, 20) * (Math.random() < 0.5 ? -1 : 1);
    const hoch = Math.max(b.y, q.y) + rnd(7, 13);
    // erst vom Störer weg nach oben, dann im Bogen zum Ziel
    let ax = dx / l;
    let az = dz / l;
    if (weg) { const e = Math.hypot(b.x - weg.x, b.z - weg.z) || 1; ax = (b.x - weg.x) / e; az = (b.z - weg.z) / e; }
    b.b.set(b.x + ax * 9, hoch, b.z + az * 9);
    b.c.set(q.x - (dz / l) * seit - (dx / l) * 7, hoch, q.z + (dx / l) * seit - (dz / l) * 7);
    b.len = (l + 32) / rnd(7, 9);
    return true;
  }

  /** Ort auf dem Bogen (kubische Kurve). */
  bogen(b, k, out) {
    const u = 1 - k;
    return out.set(0, 0, 0).addScaledVector(b.a, u * u * u).addScaledVector(b.b, 3 * u * u * k).addScaledVector(b.c, 3 * u * k * k).addScaledVector(b.d, k * k * k);
  }

  /** stoerer: [{ x, z, r }] – Spieler und fahrende Autos in der Nähe */
  update(dt, cam, stoerer, nacht, regen) {
    const nah = Math.hypot(cam.x - this.mitte[0], cam.z - this.mitte[1]) < FAR;
    this.sitz.visible = this.flug.visible = nah;
    if (!nah) return;
    let fliegt = 0;
    for (const b of this.list) {
      const i = b.i;
      if (b.mode === 'weg') { this.sitz.setMatrixAt(i, _zero); this.flug.setMatrixAt(i, _zero); this.setze(b, this.platz(null)); continue; }
      if (b.mode === 'sitz') {
        b.ph += dt;
        let hoch = 0;
        let kopf = 0;
        if (b.p.boden) {
          // trippeln und picken
          b.t2 = (b.t2 ?? 0) - dt;
          if (b.t2 <= 0) { b.t2 = rnd(1.2, 5); const a = rnd(0, 6.28); const r = rnd(0, 1.1); b.zx = b.p.x + Math.sin(a) * r; b.zz = b.p.z + Math.cos(a) * r; }
          const dx = b.zx - b.x;
          const dz = b.zz - b.z;
          const d = Math.hypot(dx, dz);
          if (d > 0.06) {
            let w = Math.atan2(dx, dz) - b.h;
            w = Math.atan2(Math.sin(w), Math.cos(w));
            b.h += w * Math.min(1, dt * 7);
            if (Math.abs(w) < 0.9) { b.x += Math.sin(b.h) * dt * 0.55; b.z += Math.cos(b.h) * dt * 0.55; }
            hoch = Math.abs(Math.sin(b.ph * 11)) * 0.018;
          } else kopf = Math.sin(b.ph * 1.3) > 0.55 ? 0.55 + 0.25 * Math.sin(b.ph * 13) : 0;
        } else if (Math.sin(b.ph * 0.31) > 0.9) b.h += dt * 0.9 * Math.sin(b.ph * 0.7 + i); // dreht sich auf dem Pfahl
        // Beine sind 0,32 lang (Modell), Größe s
        _e.set(kopf, b.h, 0);
        this.sitz.setMatrixAt(i, _m.compose(_p.set(b.x, b.y + 0.32 * b.s + hoch, b.z), _q.setFromEuler(_e), _s.setScalar(b.s)));
        this.flug.setMatrixAt(i, _zero);
        b.t -= dt * (nacht > 0.6 || regen > 0.3 ? 0.15 : 1);
        let weg = null;
        for (const s of stoerer) if (Math.hypot(s.x - b.x, s.z - b.z) < s.r && Math.abs(s.y - b.y) < 5) { weg = s; break; }
        if (weg || b.t <= 0) {
          if (this.auf(b, weg)) {
            if (weg) {
              // Schreck: die Nachbarn fliegen mit
              for (const o of this.list) if (o !== b && o.mode === 'sitz' && Math.hypot(o.x - b.x, o.z - b.z) < 3.5) this.auf(o, weg);
              this.onFlug?.(b.x, b.y, b.z);
            }
          } else b.t = 2;
        }
        continue;
      }
      // Flug
      fliegt++;
      b.k += dt / b.len;
      if (b.k >= 1) { this.setze(b, b.p); this.flug.setMatrixAt(i, _zero); continue; }
      const k = b.k + 0.06 * Math.sin(b.k * Math.PI * 2) * -0.5; // langsamer Start, langsames Landen
      this.bogen(b, clamp(k), _p);
      this.bogen(b, clamp(k + 0.01), _t).sub(_p);
      const steil = Math.atan2(_t.y, Math.hypot(_t.x, _t.z));
      const w = Math.atan2(_t.x, _t.z);
      let dw = w - b.h;
      dw = Math.atan2(Math.sin(dw), Math.cos(dw));
      b.h += dw * Math.min(1, dt * 9);
      const land = clamp((b.k - 0.9) / 0.1);
      b.ph += dt * (b.k < 0.3 || b.k > 0.88 ? 17 : 9);
      const gleit = b.k > 0.35 && b.k < 0.86 ? clamp(Math.sin(b.k * 23 + i) + 0.7) : 0;
      this.schlag.array[i] = (Math.sin(b.ph) * 0.8 + 0.12) * (1 - gleit) + 0.16 * gleit;
      _e.set(-steil * 0.55 * (1 - land) - land * 0.5, b.h, clamp(-dw * 0.9, -0.6, 0.6));
      this.flug.setMatrixAt(i, _m.compose(_p, _q.setFromEuler(_e), _s.setScalar(b.s * 1.08)));
      this.sitz.setMatrixAt(i, _zero);
      b.x = _p.x; b.y = _p.y; b.z = _p.z;
    }
    this.sitz.instanceMatrix.needsUpdate = true;
    this.flug.instanceMatrix.needsUpdate = true;
    this.schlag.needsUpdate = true;
    this.flug.visible = fliegt > 0;
  }
}
