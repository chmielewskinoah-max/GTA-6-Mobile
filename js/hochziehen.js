import * as THREE from 'three';

// Hochziehen an Zäunen, Mauern, Containern, Autos …: zweimal Springen drücken.
//
// kante() sucht vor der Figur eine Oberkante in Reichweite. Hochziehen bewegt den Körper dann in Bildern
// (Hände hoch – greifen – Füße gegen die Wand – aufstützen – Knie hoch – aufstehen). Dünne Hindernisse
// (Zäune, schmale Mauern) werden überstiegen: drüber schwingen und auf der anderen Seite loslassen.
// Koordinaten: x = links, y = über der Oberkante, z = von der Figur weg (0 = Vorderkante).

export const REICHT = 3.05;         // höchste Kante über dem Boden, von dem man abspringt
const HANG = -2.1;                  // Füße unter der Kante, wenn man an gestreckten Armen hängt
const DUENN = 0.5;                  // schmaler als das: drübersteigen statt draufstellen

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const soft = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

const _t = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _a = new THREE.Vector3();
const _f = new THREE.Vector3();
const _x = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _p = new THREE.Vector3();

/**
 * Kante vor der Figur: p = Füße, boden = Höhe, von der abgesprungen wurde, (dx, dz) = Richtung.
 * Ergebnis: { x, z (Vorderkante), y, nx, nz (Richtung hinein), tief, zaun, car } oder null.
 */
export function kante(world, p, boden, dx, dz) {
  const yMax = Math.min(boden, p.y) + REICHT;
  const yMin = p.y + 0.5;
  const strahl = (ox, oz, ux, uz, max) => { // Weg bis zur ersten Oberkante
    let vor = null;
    for (let s = 0.05; s <= max; s += 0.05) {
      const h = world.oberkante(p.x + ox + ux * s, p.z + oz + uz * s, p.y, yMax, vor);
      if (h.zu) return null;
      if (h.y >= yMin) return { s, y: h.y, c: h.c, car: h.car };
      vor = h.boden;
    }
    return null;
  };
  if (!strahl(0, 0, dx, dz, 1.05)) return null;
  // quer dazu links und rechts messen: so steht die Figur nachher gerade vor der Wand
  const l = strahl(dz * 0.2, -dx * 0.2, dx, dz, 1.5);
  const r = strahl(-dz * 0.2, dx * 0.2, dx, dz, 1.5);
  let nx = dx;
  let nz = dz;
  if (l && r && Math.abs(l.y - r.y) < 0.3) {
    const w = Math.atan2(r.s - l.s, 0.4);
    if (Math.abs(w) > 1.05) return null;
    nx = dx * Math.cos(w) - dz * Math.sin(w);
    nz = dz * Math.cos(w) + dx * Math.sin(w);
  }
  const k = strahl(0, 0, nx, nz, 1.05);
  if (!k || (k.car && Math.abs(k.car.speed || 0) > 0.6)) return null;
  const x = p.x + nx * (k.s - 0.025);
  const z = p.z + nz * (k.s - 0.025);
  // wie tief ist das Hindernis oben?
  let tief = 0;
  while (tief < 0.8 && world.oberkante(x + nx * (tief + 0.05), z + nz * (tief + 0.05), p.y, k.y + 0.4, null).y > k.y - 0.25) tief += 0.05;
  const drueber = tief < DUENN;
  // Platz oben bzw. dahinter?
  const weit = drueber ? tief + 0.45 : 0.42;
  _p.set(x + nx * weit, k.y + 0.02, z + nz * weit);
  if (drueber) _p.y = Math.max(boden, k.y - 1.1);
  const qx = _p.x;
  const qz = _p.z;
  // dahinter liegt etwas Höheres als der Boden davor (Deck hinter der Bordwand): dort landen
  const deck = drueber && k.c?.boot ? world.supportAt(qx, qz, k.y + 0.05) : -Infinity;
  if (deck > _p.y) _p.y = deck;
  world.resolveCollisions(_p, 0.28, drueber ? 1.5 : 1.7, 0.3);
  const frei = Math.hypot(_p.x - qx, _p.z - qz) < 0.14 && (world.ceilingAt ? world.ceilingAt(qx, qz, k.y) : Infinity) > k.y + 1.8;
  if (!frei) return null;
  return { x, z, y: k.y, nx, nz, tief, drueber, car: k.car || null, boot: k.c?.boot || null, unten: deck > -Infinity ? deck - k.y : null, zaun: k.c?.brk?.type === 'zaun' };
}

// ---------------------------------------------------------------- Bewegung

// Bilder: dt = Dauer bis hierher, y/z = Lage der Figur, hip = Hüfte über den Füßen, vor = Oberkörper nach vorn,
// kopf, l/r = Füße [y, z, Neigung], stuetz: 0 = Hände hängen an der Kante, 1 = Hände drücken von oben, los = Hände lassen los
const HOCH = [
  { dt: 0.3, y: HANG, z: -0.36, hip: 0.93, vor: -0.06, kopf: -0.5, l: [-2.02, -0.18, 0.5], r: [-1.86, -0.09, 0.35], stuetz: 0 },
  { dt: 0.3, y: -1.68, z: -0.36, hip: 0.9, vor: 0.06, kopf: -0.42, l: [-1.32, -0.09, 0.15], r: [-1.66, -0.09, 0.4], stuetz: 0 },
  { dt: 0.32, y: -1.06, z: -0.32, hip: 0.92, vor: 0.3, kopf: -0.25, l: [-1.02, -0.1, 0.5], r: [-0.72, -0.09, 0.1], stuetz: 0.45 },
  { dt: 0.3, y: -0.62, z: -0.16, hip: 0.9, vor: 0.72, kopf: -0.3, l: [-0.12, -0.1, 0.1], r: [-0.55, -0.12, 0.55], stuetz: 1 },
  { dt: 0.26, y: -0.32, z: 0.06, hip: 0.8, vor: 0.75, kopf: -0.3, l: [0, 0.3, 0], r: [-0.36, -0.14, 0.7], stuetz: 1 },
  { dt: 0.28, y: -0.06, z: 0.28, hip: 0.72, vor: 0.5, kopf: -0.1, l: [0, 0.34, 0], r: [0.1, 0.12, 0.3], stuetz: 1, los: 0.6 },
  { dt: 0.3, y: 0, z: 0.42, hip: 1, vor: 0.02, kopf: 0, l: [0, 0.36, 0], r: [0, 0.46, 0], stuetz: 1, los: 1 },
];
const DRUEBER = [
  HOCH[0], HOCH[1], HOCH[2],
  { dt: 0.28, y: -0.62, z: -0.14, hip: 0.9, vor: 0.6, kopf: -0.1, l: [-0.05, -0.12, 0.2], r: [-0.55, -0.12, 0.55], stuetz: 1 },
  { dt: 0.26, y: -0.4, z: 0.04, hip: 0.8, vor: 0.62, kopf: 0.1, l: [0.1, 0.2, 0.1], r: [-0.25, -0.2, 0.7], stuetz: 1 },
  { dt: 0.24, y: -0.55, z: 0.26, hip: 0.82, vor: 0.42, kopf: 0.25, l: [-0.4, 0.4, 0.25], r: [0.1, 0.02, 0.5], stuetz: 1, los: 0.15 },
  { dt: 0.22, y: -0.95, z: 0.42, hip: 0.88, vor: 0.16, kopf: 0.3, l: [-0.86, 0.42, 0.4], r: [-0.72, 0.36, 0.5], stuetz: 1, los: 1 },
];

const ZAHLEN = ['y', 'z', 'hip', 'vor', 'kopf', 'stuetz'];

export class Hochziehen {
  constructor(rig, figRig) {
    this.rig = rig;
    this.figRig = figRig;
    this.jetzt = { l: [0, 0, 0], r: [0, 0, 0] };
    this.from = { L: { p: new THREE.Vector3(), q: new THREE.Quaternion(), w: 0 }, R: { p: new THREE.Vector3(), q: new THREE.Quaternion(), w: 0 } };
  }

  /** K = Kante, (y, z) = Füße gegenüber der Kante beim Zugreifen */
  start(K, y, z) {
    this.K = K;
    // unten anfangen, wo die Figur gerade ist: Bilder, die tiefer liegen, entfallen
    const alle = K.drueber ? DRUEBER : HOCH;
    const griff = clamp(y, HANG, -0.5);
    const rest = alle.filter((b) => b.y > griff + 0.18);
    const f = clamp((griff - HANG) / 1.1, 0, 1);
    const g = { dt: 0.2 + 0.14 * clamp((HANG - y) / 0.6, 0, 1), y: griff, z: -0.36, hip: 0.92, vor: mix(-0.06, 0.12, f), kopf: mix(-0.5, -0.1, f), l: [griff + 0.05, -0.2, 0.45], r: [griff + 0.22, -0.12, 0.3], stuetz: f * 0.4 };
    this.bilder = [{ dt: 0, y, z, hip: 0.96, vor: 0.02, kopf: -0.2, l: [y + 0.04, z, 0.2], r: [y + 0.02, z - 0.06, 0.3], stuetz: 0, los: 1 }, g, ...rest];
    this.dauer = this.bilder.reduce((s, b) => s + b.dt, 0);
    this.t = 0;
    this.e = 0;
    this.griffT = g.dt * 0.72;
    this.gegriffen = false;
    const { rig } = this;
    if (rig.walk) rig.walk.b = 0;
    for (const s of ['L', 'R']) {
      const Z = (s === 'L' ? rig.armL : rig.armR).zug;
      const F = this.from[s];
      F.w = Z ? Z.w : 0;
      if (Z) { F.p.copy(Z.p); F.q.copy(Z.q); }
    }
  }

  /** Weiterlaufen; liefert die Lage { y, z } zur Kante. fertig, sobald t ≥ dauer. */
  schritt(dt) {
    this.t = Math.min(this.dauer, this.t + dt);
    this.e = Math.min(1, this.e + dt / 0.22);
    const B = this.bilder;
    let i = 0;
    let t = this.t;
    while (i < B.length - 2 && t > B[i + 1].dt) { t -= B[i + 1].dt; i++; }
    const b0 = B[Math.max(0, i - 1)];
    const b1 = B[i];
    const b2 = B[i + 1];
    const b3 = B[Math.min(B.length - 1, i + 2)];
    const k = clamp(t / b2.dt, 0, 1);
    // weiche Kurve durch alle Bilder (Steigung aus den Nachbarn, an den Enden ruhig)
    const kurve = (w0, w1, w2, w3) => {
      const d1 = b1.dt || b2.dt;
      const m1 = i === 0 ? 0 : ((w2 - w0) / (d1 + b2.dt)) * b2.dt;
      const m2 = i + 2 > B.length - 1 ? 0 : ((w3 - w1) / (b2.dt + b3.dt)) * b2.dt;
      const k2 = k * k;
      const k3 = k2 * k;
      return (2 * k3 - 3 * k2 + 1) * w1 + (k3 - 2 * k2 + k) * m1 + (-2 * k3 + 3 * k2) * w2 + (k3 - k2) * m2;
    };
    const J = this.jetzt;
    for (const n of ZAHLEN) J[n] = kurve(b0[n], b1[n], b2[n], b3[n]);
    for (const n of ['l', 'r']) for (let c = 0; c < 3; c++) J[n][c] = kurve(b0[n][c], b1[n][c], b2[n][c], b3[n][c]);
    J.los = mix(b1.los || 0, b2.los || 0, soft(k));
    if (i === 0) J.los = 0;
    if (this.K.drueber && J.z > 0) J.z += this.K.tief * clamp(J.z / 0.3, 0, 1);
    const u = this.K.unten;
    if (u !== null && u !== undefined) { // Füße auf das Deck, nicht hindurch
      if (J.z > 0) J.y = Math.max(J.y, u);
      for (const f of [J.l, J.r]) if (f[1] > 0.05) f[0] = Math.max(f[0], u);
    }
    return J;
  }

  /** Haltung der realistischen Figur */
  pose(dt) {
    const { rig, figRig, jetzt: J } = this;
    const W = rig.walk;
    const S = figRig.side.L;
    const s1 = figRig.scale;
    const ank = -S.heel.y * s1;
    const len = (Math.hypot(S.thighV.y, S.thighV.z) + Math.hypot(S.shinV.y, S.shinV.z)) * s1 + ank;
    const hip = Math.min(len - 0.012, J.hip);
    rig.anim.time += dt;
    W.on = true;
    W.b = Math.min(1, W.b + dt / 0.18);
    W.y = hip;
    W.px = 0;
    W.pz = -0.05 * Math.sin(clamp(J.vor, 0, 1.2));  // Gesäß bleibt beim Vorbeugen hinten
    const dreh = clamp((J.l[0] - J.r[0]) * 0.35, -0.2, 0.2); // Becken geht mit dem höheren Knie mit
    W.yaw = -dreh * 0.6;
    W.roll = dreh * 0.7;
    W.lean = 0;
    W.drallL = W.drallR = 0;
    W.headX = 0;
    for (const [s, sg, f] of [['L', 1, J.l], ['R', -1, J.r]]) {
      const F = W[s];
      // Fuß bleibt in Reichweite der Hüfte
      const y = Math.max(f[0], J.y + hip - (len - ank) * 0.985);
      const hoch = clamp((f[0] - J.y - 0.2) / 0.6, 0, 1); // angezogenes Knie geht nach außen
      F.p.set(sg * mix(0.11, 0.19, hoch), y + ank - J.y, f[1] - J.z);
      F.pitch = -f[2];
      F.yaw = sg * mix(0.1, 0.35, hoch);
      F.toe = 0;
    }
    rig.hips.position.y = W.hy = 0.95 + hip - len;
    rig.hips.rotation.set(0, 0, 0);
    const r = 1 - Math.exp(-16 * dt);
    const set = (o, x, y, z) => o.rotation.set(mix(o.rotation.x, x, r), mix(o.rotation.y, y, r), mix(o.rotation.z, z, r));
    set(rig.upper, J.vor, dreh * 0.5, 0);
    set(rig.head, J.kopf - J.vor * 0.35, 0, 0);
    // Gelenke des Spielgerüsts zeigen grob mit
    for (const [s, sg, leg] of [['L', 1, rig.legL], ['R', -1, rig.legR]]) {
      const p = W[s].p;
      const dy = p.y - hip;
      const d = clamp(Math.hypot(dy, p.z), 0.3, len - ank);
      const kn = 2 * Math.acos(clamp(d / (len - ank), -1, 1));
      leg.thigh.rotation.set(-(Math.atan2(p.z, -dy) + kn / 2), 0, sg * 0.03);
      leg.knee.rotation.x = kn;
    }
    const { legL, legR } = rig;
    W.mark.set([legL.thigh.rotation.x, legL.thigh.rotation.z, legL.knee.rotation.x, legR.thigh.rotation.x, legR.thigh.rotation.z, legR.knee.rotation.x]);

    // ---- Hände: erst hoch, dann auf der Kante
    _q.copy(rig.base || _q2.identity()).multiply(rig.hips.quaternion).multiply(rig.upper.quaternion);
    _q2.copy(_q).invert();
    const greif = soft(this.t / this.griffT);
    const tz = this.K.drueber ? Math.min(0.05, this.K.tief / 2) : 0.07;
    for (const [s, sg, arm] of [['L', 1, rig.armL], ['R', -1, rig.armR]]) {
      const G = arm.zug;
      const F = this.from[s];
      const stuetz = clamp(J.stuetz, 0, 1);
      // Bogen nach oben: von neben dem Kopf auf die Kante
      const ho = (1 - greif) * 0.16;
      _t.set(sg * mix(0.21, 0.25, stuetz), 0.03 + ho - J.y, tz - ho * 0.9 - J.z).sub(rig.hips.position).applyQuaternion(_q2).sub(rig.upper.position);
      _a.set(-sg, 0, 0);
      _f.set(0, mix(0.8, 0.06, stuetz), mix(0.6, 1, stuetz)).normalize();
      _q.setFromRotationMatrix(_m.makeBasis(_a, _f, _x.crossVectors(_a, _f))).premultiply(_q2);
      const e = soft(this.e);
      if (F.w > 0.01 && e < 1) { G.p.lerpVectors(F.p, _t, e); G.q.slerpQuaternions(F.q, _q, e); } else { G.p.copy(_t); G.q.copy(_q); }
      G.pole.set(sg * mix(0.45, 0.75, stuetz), mix(-0.8, -0.1, stuetz), mix(-0.35, -0.8, stuetz)).normalize();
      const los = 1 - soft(J.los);
      G.w = Math.max(F.w * (1 - e), e) * los;
      G.faust = mix(0.15, mix(0.7, 0.2, stuetz), greif) * los;
      arm.shoulder.rotation.set(mix(-2.7, -0.55, Math.max(stuetz, 1 - los)) * (0.4 + 0.6 * los), 0, sg * 0.08);
      arm.elbow.rotation.set(mix(-0.5, -0.25, 1 - los), 0, 0);
    }
  }
}
