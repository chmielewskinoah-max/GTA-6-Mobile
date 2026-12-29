import * as THREE from 'three';

// Klettern auf einer Leiter: Hände und Füße greifen und treten echte Sprossen.
//
// Alles hängt nur von der Höhe ab (u = Höhe in Sprossen, 0 = Oberkante der Mauer): Dadurch passt die Haltung
// beim Hoch- und beim Runterklettern, und nichts rutscht. Je Doppelschritt rückt jede Hand und jeder Fuß
// zwei Sprossen weiter, immer die linke Hand mit dem rechten Fuß. Über u = 0 hinaus steigt die Figur
// zwischen den Handläufen hindurch auf die Fläche; bei u = OBEN steht sie.
// Koordinaten hier: x = links, y = über der Oberkante, z = zur Mauer hin (0 = Ebene der Sprossen).

export const SPROSSE = 0.3;
export const OBEN = 2;              // hier ist man oben ausgestiegen
export const ABSTAND = 0.4;         // Körper vor den Sprossen
export const BREIT = 0.23;          // halbe Breite der Leiter
export const GRIFF = 0.65;          // so hoch ragen die Handläufe über die Oberkante
/** so weit reichen die Handläufe hinter die Sprossen (tief = Abstand der Sprossen zur Mauer) */
export const buegel = (tief) => Math.max(0.4, tief + 0.12);
const STEHT = 0.89;                 // so weit hinter den Sprossen steht man oben (hinter dem Bügel)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const soft = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const damp = (c, t, rate, dt) => c + (t - c) * (1 - Math.exp(-rate * dt));

const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _a = new THREE.Vector3();
const _f = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _x = new THREE.Vector3();

/** Lage des Körpers zur Kante: { y, z } (z = hinter den Sprossen) */
export function weg(u, out, luke = 0) {
  out.y = u < -1 ? u * SPROSSE : -SPROSSE * (1 - soft((u + 1) / 1.7));
  out.z = mix(-ABSTAND, STEHT, soft(luke ? (u + 1.7) / 3.2 : (u + 1.3) / (OBEN + 1.3))); // aus der Luke: ein großer Schritt über das Loch
  return out;
}

export class Klettern {
  constructor(rig, figRig) {
    this.rig = rig;
    this.figRig = figRig;
    this.on = false;
    this.e = 1;
    this.root = { y: 0, z: 0 };
    this.dir = 0;
    this.from = { L: { p: new THREE.Vector3(), q: new THREE.Quaternion() }, R: { p: new THREE.Vector3(), q: new THREE.Quaternion() } };
  }

  start() {
    this.on = true;
    this.e = 0;
    const { rig } = this;
    rig.walk.b = 0;
    for (const s of ['L', 'R']) {
      const Z = (s === 'L' ? rig.armL : rig.armR).zug;
      this.from[s].p.copy(Z.p);
      this.from[s].q.copy(Z.q);
      this.from[s].w = Z.w;
    }
  }

  /** Danach gehen die Arme weich in die nächste Bewegung über (Schwimmen.fade) */
  stop() {
    this.on = false;
  }

  /** Lage des Körpers gegenüber dem Fußpunkt der Leiter-Oberkante (siehe weg) */
  /** luke: Halbmesser der Bodenluke, in deren Mitte die Leiter endet (keine Handläufe) – die Hände stützen sich auf den Boden */
  update(dt, u, moving, luke = 0) {
    const { rig, figRig } = this;
    const W = rig.walk;
    const S = figRig.side.L;
    const k = figRig.scale;
    const ank = -S.heel.y * k;
    const ballen = S.ball.z * k;
    this.e = Math.min(1, this.e + dt / 0.3);
    const e = soft(this.e);
    this.dir = damp(this.dir, moving, 6, dt);
    rig.anim.time += dt;
    const root = weg(u, this.root, luke);
    const out = soft((u + 0.6) / 2.2);         // Aussteigen
    const c = u / 2;
    // Stufenfunktion: in der ersten Hälfte rückt das Glied zwei Sprossen weiter, dann bleibt es stehen
    const step = (x) => { const i = Math.floor(x); const t = (x - i) * 2; return [i, t >= 1 ? 1 : t]; };
    const A = step(c);        // linker Fuß, rechte Hand
    const B = step(c - 0.5);  // rechter Fuß, linke Hand
    this.swing = A[1] < 1 && A[1] > 0 ? A[1] : B[1];

    // ---- Füße
    const spot = (r, o) => { // Fläche für Sprosse r (über 0: Boden hinter der Kante)
      if (r <= 0) { o.y = r * SPROSSE + 0.012; o.z = -ballen + 0.012; } else { o.y = 0; o.z = r === 1 ? (luke ? luke + 0.07 : 0.3) : STEHT - 0.02 + (r > 2 ? 0.04 : -0.06); }
      return o;
    };
    const p0 = {}; const p1 = {};
    for (const [s, sg, [i, t], off] of [['L', 1, A, 0], ['R', -1, B, 1]]) {
      const F = W[s];
      spot(2 * i + off, p0);
      spot(2 * i + 2 + off, p1);
      const h = soft(t);
      const arc = Math.sin(Math.PI * t);
      // erst zurück und hoch, dann auf die Sprosse
      const y = mix(p0.y, p1.y, h) + arc * 0.035;
      const z = mix(p0.z, p1.z, soft(t * 1.3 - 0.3)) - arc * 0.1;
      const deck = 2 * i + off + 2 * h > 0.4 ? 1 : 0;
      F.p.set(sg * mix(0.105, 0.115, out), y + ank - root.y, z - root.z);
      F.pitch = mix(0.1, 0, deck) - arc * 0.32;
      F.yaw = sg * mix(0.1, 0.17, out);
      F.toe = arc * 0.2;
    }

    // ---- Becken und Oberkörper
    const tw = Math.sin(c * Math.PI * 2);      // +1: rechte Hand und linker Fuß unterwegs
    const len = (Math.hypot(S.thighV.y, S.thighV.z) + Math.hypot(S.shinV.y, S.shinV.z)) * k + ank;
    const hip = mix(0.925, len - 0.012, out);  // über der unteren Sprosse, oben gestreckt
    W.on = true;
    W.b = Math.min(1, W.b + dt / 0.25);
    W.y = hip;
    W.px = mix(-0.03 * tw, 0, out);
    W.pz = mix(0.015, 0, out);
    W.yaw = mix(0.1 * tw, 0, out);
    W.roll = mix(-0.09 * tw, 0, out);
    W.lean = 0;
    W.drallL = W.drallR = 0;
    W.headX = 0;
    rig.hips.position.y = W.hy = 0.95 + hip - len;
    rig.hips.rotation.set(0, 0, 0);
    const r = e >= 1 ? 1 : 1 - Math.exp(-12 * dt);
    const set = (o, x, y, z) => o.rotation.set(mix(o.rotation.x, x, r), mix(o.rotation.y, y, r), mix(o.rotation.z, z, r));
    set(rig.upper, mix(0.1, 0.12, out) + (luke ? 0.55 * Math.sin(Math.PI * clamp((u + 4.2) / 5.4, 0, 1)) : 0.42 * Math.sin(Math.PI * clamp((u + 1.7) / 2.9, 0, 1))), mix(-0.13 * tw, 0, out), mix(0.04 * tw, 0, out));
    // Blick nach oben, beim Runterklettern über die Schulter nach unten
    set(rig.head, mix(-0.16 - 0.24 * Math.max(0, this.dir) + 0.62 * Math.max(0, -this.dir), 0, out), mix(0.1 * tw + 0.42 * Math.max(0, -this.dir), 0, out), 0);

    // Gelenke des Spielgerüsts zeigen grob mit (andere Bewegungen gehen von hier weiter)
    for (const [s, sg, leg] of [['L', 1, rig.legL], ['R', -1, rig.legR]]) {
      const p = W[s].p;
      const dy = p.y - hip;
      const dz = p.z;
      const d = clamp(Math.hypot(dy, dz), 0.3, len - ank);
      const kn = 2 * Math.acos(clamp(d / (len - ank), -1, 1));
      leg.thigh.rotation.set(-(Math.atan2(dz, -dy) + kn / 2), 0, sg * 0.03);
      leg.knee.rotation.x = kn;
    }
    const { legL, legR } = rig;
    W.mark.set([legL.thigh.rotation.x, legL.thigh.rotation.z, legL.knee.rotation.x, legR.thigh.rotation.x, legR.thigh.rotation.z, legR.knee.rotation.x]);

    // ---- Hände: Sprosse etwa in Schulterhöhe bis eine Armlänge darüber, oben an den Handläufen
    _q.copy(rig.base || _q2.identity()).multiply(rig.hips.quaternion).multiply(rig.upper.quaternion);
    _q2.copy(_q).invert();
    const h0 = {}; const h1 = {};
    const hold = (n, o) => { // Griff für Sprosse n
      const y = n * SPROSSE;
      o.r = n > 0 ? 1 : 0;                      // 1 = Handlauf
      o.y = Math.min(y + (n > 0 ? 0 : 0.004), GRIFF - 0.06 - (n % 2 ? 0.14 : 0));
      return o;
    };
    for (const [s, sg, [i, t], off, arm] of [['R', -1, A, 0, rig.armR], ['L', 1, B, 1, rig.armL]]) {
      hold(2 * i + off + 5, h0);
      hold(2 * i + 2 + off + 5, h1);
      const h = soft(t);
      const arc = Math.sin(Math.PI * t);
      const rail = mix(h0.r, h1.r, h);
      const G = arm.zug;
      const F = this.from[s];
      let y = mix(h0.y, h1.y, h) + arc * 0.03;
      let z = -arc * mix(0.09, 0.03, rail);
      let x = sg * mix(0.155, BREIT, rail);
      // beim Aussteigen gleiten die Hände an den Handläufen herunter und lassen los
      y = mix(y, GRIFF - 0.12, soft(out * 1.4));
      z = mix(z, clamp(root.z + 0.1, 0.02, 0.34), rail);   // … und wandern auf dem Bügel mit nach hinten
      if (luke) { y = mix(h0.r ? 0.05 : h0.y, h1.r ? 0.05 : h1.y, h) + arc * 0.09; z = mix(-arc * 0.09, -0.1, rail); x = sg * mix(0.155, luke + 0.13, rail); }
      _t.set(x, y - root.y, z - root.z).sub(rig.hips.position).applyQuaternion(_q2).sub(rig.upper.position);
      // Hand: über der Sprosse (Handfläche zur Mauer) bzw. seitlich am Handlauf
      _a.set(-sg * (1 - rail), rail, 0).normalize();
      _f.set(0, mix(0.55, 0.1, rail), mix(0.83, 1, rail)).normalize();
      if (luke) { _a.set(-sg * mix(1, 0.85, rail), 0, 0.5 * rail).normalize(); _f.set(sg * 0.5 * rail, mix(0.55, -0.12, rail), 0.84).normalize(); } // flach auf dem Boden
      _f.addScaledVector(_a, -_f.dot(_a)).normalize();
      _q.setFromRotationMatrix(_m.makeBasis(_a, _f, _x.crossVectors(_a, _f))).premultiply(_q2);
      if (F.w > 0.01 && e < 1) { G.p.lerpVectors(F.p, _t, e); G.q.slerpQuaternions(F.q, _q, e); } else { G.p.copy(_t); G.q.copy(_q); }
      G.pole.set(sg * mix(0.42, 0.5, rail), -0.95, -0.3).normalize();
      const los = 1 - soft(luke ? (u + 2.9) / 0.9 : (u + 0.1) / 0.8);    // oben loslassen
      G.w = Math.max(F.w * (1 - e), e) * los;
      G.faust = (t > 0.12 && t < 0.86 ? 0.35 : 1) * los * (luke ? 1 - rail : 1);
      const h2 = soft(luke ? (u + 3.2) / 1.2 : (u + 1.2) / 1.2);         // losgelassen hängen sie schon neben dem Körper
      arm.shoulder.rotation.set(mix(-1.9, 0.1, h2), 0, sg * 0.12);
      arm.elbow.rotation.set(mix(-1.1, -0.35, h2), 0, 0);
    }
  }
}
