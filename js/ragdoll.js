import * as THREE from 'three';

// Einfache „Ragdoll“ für Figuren (Passanten und Spieler): Der Körper fliegt als Stab mit
// Schwerpunkt, überschlägt sich, rutscht aus, bleibt auf dem Rücken oder Bauch liegen und
// steht danach mit einer Animation wieder auf (erst aufsetzen, Beine anziehen, aufstehen).
// Gliedmaßen schlackern im Flug und liegen am Boden schlaff.
//
// Orientierung: Gieren (yaw) · Kippen (pitch, -π/2 = liegt, Kopf hinten) · Drehung um die
// Längsachse (axial, 0 = Rücken, π = Bauch). Der Wurzelknochen sitzt an den Füßen.

const G = 22;
const COM = 0.92;      // Schwerpunkt über den Füßen (m)
const HEAD = 0.9;      // Kopf über dem Schwerpunkt
const THICK = 0.13;    // halbe Körperdicke im Liegen
const UP = new THREE.Vector3(0, 1, 0);
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _ax = new THREE.Vector3();
const _v = new THREE.Vector3();
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const rnd = Math.random;

const ease = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * Figur wegschleudern.
 * obj: Object3D der Figur (Position = Füße), rig: Knochen, heading: aktuelle Blickrichtung.
 * o: { vx, vy, vz, spin (Überschlag rad/s, + = nach vorne), axial (Drehung um Längsachse), dead }
 */
export function launch(obj, rig, heading, o) {
  const rd = obj.userData.rd || (obj.userData.rd = {});
  const fresh = !rd.phase || rd.phase === 'getup';
  rd.phase = 'fly';
  rd.t = 0;
  rd.rest = 0;
  rd.dead = !!o.dead;
  if (fresh) {
    rd.yaw = heading;
    rd.pitch = 0;
    rd.axial = 0;
    rd.c = new THREE.Vector3(obj.position.x, obj.position.y + COM, obj.position.z);
    rd.v = new THREE.Vector3();
    rd.seed = rnd() * 10;
  }
  rd.v.set(o.vx || 0, o.vy || 0, o.vz || 0);
  rd.pitchV = o.spin || 0;
  rd.axialV = o.axial || 0;
  rd.yawV = (rnd() - 0.5) * 2;
  rd.grounded = false;
  return rd;
}

/** Ruht die Figur gerade (liegt)? */
export const lying = (rd) => rd && (rd.phase === 'lie' || rd.phase === 'dead');

/**
 * Ein Schritt. Gibt die Phase zurück: 'fly' | 'slide' | 'lie' | 'dead' | 'getup' | 'done'.
 * world: groundHeightAt / resolveCollisions. lieTime: wie lange liegen bleiben.
 */
export function step(obj, rig, dt, world, lieTime = 1.6) {
  const rd = obj.userData.rd;
  if (!rd) return 'done';
  rd.t += dt;
  if (rd.phase === 'fly' || rd.phase === 'slide') {
    simulate(rd, dt, world);
    flail(rig, rd, dt);
    if (rd.phase === 'slide' && rd.v.lengthSq() < 0.15 && Math.abs(rd.pitchV) < 0.6) {
      rd.phase = rd.dead ? 'dead' : 'lie';
      rd.t = 0;
      rd.lieTime = lieTime;
    }
    place(obj, rd);
  } else if (rd.phase === 'lie' || rd.phase === 'dead') {
    // liegen bleiben (schlaff), Tote rühren sich nicht mehr
    settle(rd, dt, world);
    limp(rig, rd, dt, rd.phase === 'dead' ? 6 : 10);
    place(obj, rd);
    if (rd.phase === 'lie' && rd.t > rd.lieTime) startGetUp(obj, rd);
  } else if (rd.phase === 'getup') {
    if (getUp(obj, rig, rd, dt, world)) {
      obj.userData.rd = null;
      return 'done';
    }
  }
  return rd.phase;
}

/** Boden unter dem Körper – auch Zwischendecken, Dächer und die Wohnung hoch oben. */
function groundUnder(world, x, z, y) {
  const g = world.groundHeightAt(x, z, y);
  return world.supportAt ? Math.max(g, world.supportAt(x, z, y - 0.3, 0.05)) : g;
}

function bodyAxis(rd, out) {
  _q.setFromAxisAngle(Y, rd.yaw);
  _q2.setFromAxisAngle(X, rd.pitch);
  _q.multiply(_q2);
  return out.copy(UP).applyQuaternion(_q);
}

function simulate(rd, dt, world) {
  const steps = Math.max(1, Math.ceil(dt / 0.012));
  const h = dt / steps;
  for (let s = 0; s < steps; s++) {
    rd.v.y -= G * h;
    rd.c.addScaledVector(rd.v, h);
    rd.pitch += rd.pitchV * h;
    rd.axial += rd.axialV * h;
    rd.yaw += rd.yawV * h;
    // nicht durch Wände fliegen
    // (Füße nicht unter den Boden, auf dem er liegt – sonst schöbe ihn eine Zwischendecke seitlich hinaus)
    _v.set(rd.c.x, Math.max(rd.c.y - 0.6, Math.min(rd.c.y, (rd.g ?? -Infinity) + 0.05)), rd.c.z);
    if (world.resolveCollisions(_v, 0.3, 1.2)) {
      const dx = _v.x - rd.c.x;
      const dz = _v.z - rd.c.z;
      const l = Math.hypot(dx, dz);
      if (l > 1e-6) {
        const nx = dx / l;
        const nz = dz / l;
        const vn = rd.v.x * nx + rd.v.z * nz;
        if (vn < 0) { rd.v.x -= 1.3 * vn * nx; rd.v.z -= 1.3 * vn * nz; rd.pitchV *= 0.5; }
      }
      rd.c.x = _v.x;
      rd.c.z = _v.z;
    }
    // Bodenkontakt: tiefster Punkt des Körpers (Füße, Kopf oder Rumpf)
    bodyAxis(rd, _ax);
    const g = (rd.g = groundUnder(world, rd.c.x, rd.c.z, rd.c.y + 0.5));
    const low = Math.min(rd.c.y - Math.abs(_ax.y) * Math.max(COM, HEAD), rd.c.y) - THICK;
    if (low < g) {
      rd.c.y += g - low;
      if (rd.v.y < 0) {
        const impact = -rd.v.y;
        rd.v.y = impact > 3 ? impact * 0.22 : 0;
        rd.impact = Math.max(rd.impact || 0, impact);
      }
      // Reibung am Boden, Überschlag wird gebremst, Körper legt sich flach
      const f = Math.exp(-h * 3.2);
      rd.v.x *= f;
      rd.v.z *= f;
      rd.pitchV *= Math.exp(-h * 5);
      rd.axialV *= Math.exp(-h * 2.5);
      rd.yawV *= Math.exp(-h * 4);
      rd.phase = 'slide';
      rd.grounded = true;
      flatten(rd, h);
    } else {
      rd.grounded = false;
    }
  }
}

/** Auf dem Boden: zur nächsten flachen Lage kippen (Rücken oder Bauch). */
function flatten(rd, h) {
  // Kopf nach vorne (pitch > 0) in die gleichwertige Lage mit Kopf hinten umrechnen
  rd.pitch = wrap(rd.pitch);
  if (rd.pitch > 0) {
    rd.yaw += Math.PI;
    rd.pitch = -rd.pitch;
    rd.axial += Math.PI;
    rd.pitchV = -rd.pitchV;
  }
  const target = -Math.PI / 2;
  rd.pitchV += ((target - rd.pitch) * 60 - rd.pitchV * 9) * h;
  // auf Rücken oder Bauch rollen (je nachdem, was näher ist) – Rollen entlang der Längsachse
  rd.axial = wrap(rd.axial);
  const tA = Math.abs(rd.axial) < Math.PI / 2 ? 0 : Math.sign(rd.axial || 1) * Math.PI;
  rd.axialV += ((tA - rd.axial) * 30 - rd.axialV * 6) * h;
}

function settle(rd, dt, world) {
  // flach auf dem Boden liegen bleiben
  rd.pitch += (-Math.PI / 2 - rd.pitch) * Math.min(1, dt * 8);
  const tA = Math.abs(wrap(rd.axial)) < Math.PI / 2 ? 0 : Math.PI;
  rd.axial = wrap(rd.axial);
  let d = wrap(tA - rd.axial);
  rd.axial += d * Math.min(1, dt * 6);
  const g = groundUnder(world, rd.c.x, rd.c.z, rd.c.y + 0.5 + (rd.sink || 0));
  rd.c.y += (g + THICK - (rd.sink || 0) - rd.c.y) * Math.min(1, dt * 10);
}

/** Wurzel (Füße) aus Schwerpunkt und Lage berechnen. */
function place(obj, rd) {
  _q.setFromAxisAngle(Y, rd.yaw);
  _q2.setFromAxisAngle(X, rd.pitch);
  _q.multiply(_q2);
  _q2.setFromAxisAngle(Y, rd.axial);
  _q.multiply(_q2);
  obj.quaternion.copy(_q);
  _ax.copy(UP).applyQuaternion(_q);
  obj.position.copy(rd.c).addScaledVector(_ax, -COM);
}

// ----- Posen

function damp(cur, target, rate, dt) {
  return cur + (target - cur) * (1 - Math.exp(-rate * dt));
}

function setPose(rig, p, rate, dt) {
  const d = (o, k, v) => { o[k] = rate ? damp(o[k], v, rate, dt) : v; };
  d(rig.legL.thigh.rotation, 'x', p.thighL);
  d(rig.legR.thigh.rotation, 'x', p.thighR);
  d(rig.legL.thigh.rotation, 'z', p.legOutL ?? 0);
  d(rig.legR.thigh.rotation, 'z', -(p.legOutR ?? p.legOutL ?? 0));
  d(rig.legL.knee.rotation, 'x', p.kneeL);
  d(rig.legR.knee.rotation, 'x', p.kneeR);
  d(rig.armL.shoulder.rotation, 'x', p.armL);
  d(rig.armR.shoulder.rotation, 'x', p.armR);
  d(rig.armL.shoulder.rotation, 'z', p.outL);
  d(rig.armR.shoulder.rotation, 'z', -p.outR);
  d(rig.armL.elbow.rotation, 'x', p.elbowL);
  d(rig.armR.elbow.rotation, 'x', p.elbowR);
  d(rig.upper.rotation, 'x', p.upper);
  d(rig.upper.rotation, 'y', p.twist ?? 0);
  d(rig.head.rotation, 'x', p.headX ?? 0);
  d(rig.head.rotation, 'y', p.headY ?? 0);
  d(rig.hips.position, 'y', p.hipsY ?? 0.95);
}

const _pose = {};
function flail(rig, rd, dt) {
  const t = rd.t * 9 + rd.seed;
  const k = rd.grounded ? 0.4 : 1;
  Object.assign(_pose, {
    thighL: Math.sin(t) * 0.7 * k - 0.2, thighR: Math.sin(t + 2.1) * 0.7 * k - 0.1,
    kneeL: 0.5 + Math.sin(t * 1.3) * 0.4 * k, kneeR: 0.6 + Math.sin(t * 1.1 + 1) * 0.4 * k,
    legOutL: 0.15, armL: Math.sin(t * 1.2) * 1.3 * k - 0.6, armR: Math.sin(t * 1.1 + 2) * 1.3 * k - 0.6,
    outL: 0.9 + Math.sin(t * 0.9) * 0.5 * k, outR: 0.9 + Math.sin(t * 0.8 + 1) * 0.5 * k,
    elbowL: -0.5 - Math.abs(Math.sin(t)) * 0.6, elbowR: -0.5 - Math.abs(Math.sin(t + 1)) * 0.6,
    upper: Math.sin(t * 0.7) * 0.25, twist: Math.sin(t * 0.6) * 0.3, headX: Math.sin(t * 1.5) * 0.3, headY: 0, hipsY: 0.95,
  });
  setPose(rig, _pose, 14, dt);
}

function limp(rig, rd, dt, rate) {
  const s = rd.seed;
  const back = Math.abs(wrap(rd.axial)) < Math.PI / 2;
  Object.assign(_pose, {
    thighL: -0.08 - (s % 1) * 0.15, thighR: 0.05, kneeL: 0.35 + (s % 0.7) * 0.3, kneeR: 0.12,
    legOutL: 0.12 + (s % 0.3), armL: back ? -0.3 : -0.15, armR: back ? 0.2 : -0.35,
    outL: 1.05 + (s % 0.4), outR: 0.6 + (s % 0.9), elbowL: -0.35, elbowR: -0.8,
    upper: 0, twist: back ? 0.12 : -0.1, headX: back ? -0.1 : 0.1, headY: (s % 2 - 1) * 0.7, hipsY: 0.95,
  });
  setPose(rig, _pose, rate, dt);
}

// ----- Aufstehen

function startGetUp(obj, rd) {
  rd.phase = 'getup';
  rd.t = 0;
  // auf dem Bauch: zuerst auf den Rücken rollen
  rd.roll = Math.abs(wrap(rd.axial)) > Math.PI / 2 ? (rnd() < 0.5 ? 1 : -1) : 0;
  rd.axial = wrap(rd.axial);
  rd.axial0 = rd.axial;
  rd.c0 = null;
  rd.rolled = false;
  rd.feet = obj.position.clone();
  rd.feet.y = rd.c.y - THICK;
}

const ROLL = 0.5;
const T1 = 0.5;    // aufsetzen
const T2 = 1.0;    // Beine anziehen
const T3 = 1.7;    // aufstehen

function getUp(obj, rig, rd, dt, world) {
  let t = rd.t;
  if (rd.roll) {
    if (t < ROLL) {
      // seitlich auf den Rücken rollen
      const k = ease(t / ROLL);
      if (!rd.c0) rd.c0 = rd.c.clone();
      rd.axial = rd.axial0 * (1 - k);
      // beim Rollen wandert der Körper etwas zur Seite
      const side = Math.sign(rd.axial0) * 0.35 * k;
      rd.c.set(rd.c0.x + Math.cos(rd.yaw) * side, rd.c0.y, rd.c0.z - Math.sin(rd.yaw) * side);
      limp(rig, rd, dt, 8);
      place(obj, rd);
      return false;
    }
    t -= ROLL;
    if (!rd.rolled) {
      rd.rolled = true;
      rd.axial = 0;
      rd.feet.copy(obj.position);
      rd.feet.y = rd.c.y - THICK;
    }
  }
  const fx = Math.sin(rd.yaw);
  const fz = Math.cos(rd.yaw);
  const g = groundUnder(world, rd.feet.x, rd.feet.z, rd.feet.y + 0.5);
  const p = _pose;
  if (t < T1) {
    // 1) Oberkörper aufrichten (sitzen), Arme nach vorne
    const k = ease(t / T1);
    _q.setFromAxisAngle(Y, rd.yaw);
    _q2.setFromAxisAngle(X, -Math.PI / 2);
    obj.quaternion.copy(_q.multiply(_q2));
    obj.position.set(rd.feet.x, g + THICK, rd.feet.z);
    Object.assign(p, {
      thighL: lerp(-0.05, -0.15, k), thighR: lerp(0, -0.15, k), kneeL: lerp(0.3, 0.35, k), kneeR: lerp(0.1, 0.35, k), legOutL: 0.06,
      armL: lerp(-0.2, -0.9, k), armR: lerp(-0.2, -0.9, k), outL: lerp(0.9, 0.25, k), outR: lerp(0.7, 0.25, k),
      elbowL: -0.4, elbowR: -0.4, upper: lerp(0, 1.45, k), twist: 0, headX: lerp(0, -0.3, k), headY: 0, hipsY: 0.95,
    });
    setPose(rig, p, t < 0.12 ? 14 : 0, dt);
    return false;
  }
  // 2) und 3): Wurzel an der Hüfte, Körper aufrecht
  obj.quaternion.setFromAxisAngle(Y, rd.yaw);
  const hx = rd.feet.x - fx * COM;
  const hz = rd.feet.z - fz * COM;
  if (t < T2) {
    const k = ease((t - T1) / (T2 - T1));
    obj.position.set(hx, g, hz);
    Object.assign(p, {
      thighL: lerp(-1.72, -2.15, k), thighR: lerp(-1.72, -2.1, k), kneeL: lerp(0.35, 2.35, k), kneeR: lerp(0.35, 2.3, k), legOutL: 0.06,
      armL: lerp(-0.9, -0.35, k), armR: lerp(-0.9, -0.3, k), outL: lerp(0.25, 0.35, k), outR: lerp(0.25, 0.35, k),
      elbowL: -0.3, elbowR: -0.3, upper: lerp(-0.12, 0.55, k), twist: 0, headX: lerp(-0.3, -0.15, k), headY: 0, hipsY: lerp(0.13, 0.32, k),
    });
    setPose(rig, p, 0, dt);
    return false;
  }
  const k = Math.min(1, (t - T2) / (T3 - T2));
  const e = ease(k);
  obj.position.set(hx + fx * 0.28 * e, g, hz + fz * 0.28 * e);
  Object.assign(p, {
    thighL: lerp(-2.15, 0, e), thighR: lerp(-2.1, 0, e), kneeL: lerp(2.35, 0.05, e), kneeR: lerp(2.3, 0.05, e), legOutL: lerp(0.06, 0, e),
    armL: lerp(-0.35, 0, e), armR: lerp(-0.3, 0, e), outL: lerp(0.35, 0.1, e), outR: lerp(0.35, 0.1, e),
    elbowL: lerp(-0.3, -0.12, e), elbowR: lerp(-0.3, -0.12, e), upper: lerp(0.55, 0.05, e) + Math.sin(e * Math.PI) * 0.15, twist: 0,
    headX: lerp(-0.15, 0, e), headY: 0, hipsY: lerp(0.32, 0.95, e),
  });
  setPose(rig, p, 0, dt);
  if (k >= 1) {
    rig.legL.thigh.rotation.z = 0;
    rig.legR.thigh.rotation.z = 0;
    rig.head.rotation.x = 0;
    return true;
  }
  return false;
}

/** Ragdoll sofort beenden (Respawn usw.). */
export function clear(obj, rig) {
  obj.userData.rd = null;
  obj.rotation.set(0, obj.rotation.y, 0);
  rig.legL.thigh.rotation.z = 0;
  rig.legR.thigh.rotation.z = 0;
  rig.head.rotation.x = 0;
  rig.hips.position.y = 0.95;
}

/** Schwerpunkt (für Abstände, Kamera) */
export function center(obj) {
  return obj.userData.rd?.c || obj.position;
}

export const RAGDOLL = { COM, THICK };
