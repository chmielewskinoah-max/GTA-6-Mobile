import * as THREE from 'three';

// Ein- und Aussteigen am Flugzeug mit Animation.
//   Jets:  zur Treppe gehen (ist sie oben, fährt sie erst herunter) → hochsteigen → Tür/Treppe klappt
//          hoch → kurze Schwarzblende → Außenansicht. Aussteigen läuft umgekehrt.
//   Kleinflugzeug: zur Tür gehen, kurze Schwarzblende.
// Wege in Flugzeug-Koordinaten (Nase +z, Tür auf der linken Seite = +x), Maße kommen aus T.stair (jets.js).
// Während der Animation führt eine ruhige Kamera; der Aktionsknopf überspringt alles.

const STAIR_TIME = 1.45;   // Treppe ganz hoch bzw. herunter
const WALK = 2.6;          // m/s bis zur Treppe
const CLIMB = 1.35;        // m/s (waagerecht) auf der Treppe
const BODY = 2.2;          // Höhe der Figur mit Haaren; darüber dem Hüftgelenk: TORSO
const TORSO = 1.25;
const CAM_IN = 0.9;        // Kamera schwenkt hinüber / zurück
const CAM_OUT = 0.7;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = (v) => v * v * (3 - 2 * v);
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _d = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const UP = new THREE.Vector3(0, 1, 0);

export class Boarding {
  constructor({ carCtl, player, world, planes, tpCam, camera, fader, sound = null }) {
    Object.assign(this, { carCtl, player, world, planes, tpCam, camera, fader, sound });
    this.job = null;
    this.camW = 0;          // 0 = normale Kamera, 1 = Kamera am Flugzeug
    this.camPos = new THREE.Vector3();
    this.camQuat = new THREE.Quaternion();
    this.step = 0;
    this.lean = 0;
    this.bent = 0;
  }

  get active() {
    return !!this.job;
  }

  // ---------------------------------------------------------------- Start

  enter(plane) {
    if (this.job || this.fader.active) return;
    const p = this.player;
    const lux = !!plane.stairs;
    p.velocity.set(0, 0, 0);
    p.standCar = null;
    this.begin(plane, lux ? 'go' : 'door', 'in');
    this.job.from = p.position.clone();
    this.job.h0 = p.heading;
    if (lux) this.pickCamera(0);
  }

  exit(plane) {
    if (this.job || this.fader.active) return;
    if (!plane.stairs) {
      this.fader.run(() => { if (this.carCtl.plane === plane && plane.canExit) this.carCtl.exitPlane(); }, { hold: 0.06 });
      return;
    }
    this.fader.run(() => {
      if (this.carCtl.plane !== plane || !plane.canExit) return;
      // Platz am Fuß der Treppe? Sonst ohne Animation daneben aussteigen
      const foot = this.footPoint(plane, _b);
      if (!this.free(plane, foot)) {
        this.carCtl.exitPlane();
        return;
      }
      this.carCtl.exitPlane(true);
      this.begin(plane, 'open', 'out');
      plane.setStair(0);
      this.player.object.visible = false;
      this.placeAt(-0.2, plane.gh + Math.PI / 2);
      this.pickCamera(1);
      const c = this.job.cam;
      if (c) this.tpCam.yaw = Math.atan2(c.from.x - foot.x, c.from.z - foot.z);
    }, { hold: 0.1 });
  }

  begin(plane, phase, dir) {
    this.job = { plane, phase, dir, t: 0, s: 0, cam: null };
    plane.boarding = true;
    this.carCtl.state = 'board';
    this.carCtl.action = null;
    this.step = 0;
    this.lean = 0;
    this.bent = 0;
  }

  // ---------------------------------------------------------------- Wege

  /** Länge des Wegs: Fuß der Treppe (s = 0) → Schwelle (s = up) → innen (s = up + in). */
  static path(S) {
    const up = (S.n + 1) * S.run + 0.35;
    return { up, all: up + S.x - 0.12 };
  }

  footPoint(plane, out) {
    const S = plane.T.stair;
    plane.toWorld(S.x + Boarding.path(S).up, 0, S.z, out);
    out.y = this.world.groundHeightAt(out.x, out.z, plane.pos.y + 1);
    return out;
  }

  free(plane, pt) {
    const cols = plane.cols;
    for (const c of cols) c.solid = false;
    const hit = this.world.resolveCollisions(_a.copy(pt), 0.3, BODY, 0.3);
    for (const c of cols) c.solid = true;
    return !hit;
  }

  /** Figur auf den Weg setzen; s = Strecke ab dem Fuß der Treppe (negativ: innen, für „out“). */
  placeAt(s, heading, dt = 0, speed = 0) {
    const { plane } = this.job;
    const S = plane.T.stair;
    const P = Boarding.path(S);
    const p = this.player;
    if (s < 0) s = P.all;
    const x = S.x + P.up - s;
    // Höhe: Boden → Stufen → über die Schwelle → Kabinenboden
    const out = x - S.x;
    const ramp = S.y - (out / S.run) * S.rise + 0.06;
    const k = clamp(-out / 0.35, 0, 1);
    let y = out > 0 ? Math.max(0, ramp) : S.y + 0.06 + (S.floor - S.y - 0.06) * ease(k);
    plane.toWorld(x, y, S.z, p.position);
    if (out > S.n * S.run) p.position.y = Math.max(p.position.y, this.world.groundHeightAt(p.position.x, p.position.z, plane.pos.y + 1));
    this.turn(heading, dt);
    this.animate(dt, speed);
    // an der Tür und in der Kabine bücken (Türhöhe wie beim Vorbild: gut 1,5 m). Der Kopf ist beim
    // Bücken gut einen Meter voraus: hinein also früher bücken, hinaus erst draußen aufrichten
    const T = plane.T;
    const full = this.job.dir === 'in' ? 1.05 : 0.35;
    const k1 = 1 - clamp((out - full) / 0.6, 0, 1);
    const room = out > -0.35 ? T.stairTop - S.y - 0.06 : THREE.MathUtils.lerp(T.stairTop - S.y - 0.06, T.stairCeil - S.floor, clamp((-0.35 - out) / 0.4, 0, 1));
    this.duck(room, ease(k1), dt);
    this.footstep(out < S.n * S.run + 0.1);
  }

  /** Bücken, sodass die Figur unter eine Decke der Höhe room passt (k = 0…1 wie weit schon). */
  duck(room, k, dt) {
    const rig = this.player.rig;
    const need = Math.max(0, BODY + 0.04 - room);
    const low = Math.min(0.2, need * 0.35);
    const want = k * Math.acos(clamp(1 - (need - low) / TORSO, 0.4, 1));
    this.lean = dt ? this.lean + (want - this.lean) * Math.min(1, dt * 11) : want;
    const f = want > 0.01 ? Math.min(1, this.lean / Math.max(want, 0.01)) * k : 0;
    if (this.lean > rig.upper.rotation.x) rig.upper.rotation.x = this.lean;
    rig.head.rotation.x = -this.lean * 0.45;
    rig.hips.position.y = 0.95 - low * f;
    this.bend(f);
  }

  /** Knie beugen (f = 0…1) – vor dem nächsten p.animate() wieder zurück, sonst summiert es sich auf. */
  bend(f) {
    const d = f - this.bent;
    this.bent = f;
    if (!d) return;
    const { legL, legR } = this.player.rig;
    for (const leg of [legL, legR]) {
      leg.thigh.rotation.x -= 0.6 * d;
      leg.knee.rotation.x += 1.1 * d;
    }
  }

  animate(dt, speed) {
    this.bend(0);
    this.player.animate(dt, speed);
  }

  turn(want, dt) {
    const p = this.player;
    let d = want - p.heading;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    p.heading += dt ? d * Math.min(1, dt * 10) : d;
    p.object.rotation.set(0, p.heading, 0);
  }

  footstep(metal) {
    const k = Math.floor(this.player.rig.anim.phase / Math.PI + 0.35);
    if (k === this.step) return;
    this.step = k;
    this.sound?.(metal ? 'tread' : 'stepOut');
  }

  // ---------------------------------------------------------------- Ablauf

  update(dt, skip) {
    const J = this.job;
    if (!J) return;
    const { plane } = J;
    if (plane.destroyed) { this.carCtl.forceExit(); return; }
    if (J.phase === 'fade') return; // wartet auf das schwarze Bild
    if (skip) { this.skip(); return; }
    const p = this.player;
    J.t += dt;
    if (J.phase === 'door') {
      // Kleinflugzeug: zur Tür
      const d = plane.T.doors.reduce((a, b) => (this.localDist(plane, a, J.from) <= this.localDist(plane, b, J.from) ? a : b));
      plane.toWorld(d.x + Math.sign(d.x) * 0.25, 0, d.z, _b);
      if (this.walkTo(_b, plane.gh - Math.sign(d.x) * Math.PI / 2, dt)) this.finishIn();
    } else if (J.phase === 'go') {
      this.footPoint(plane, _b);
      const there = this.walkTo(_b, plane.gh - Math.PI / 2, dt);
      if (plane.stairT < 1 && J.t > 0.2) this.moveStair(1, dt);
      if (there && plane.stairT >= 1) this.phase('climb');
    } else if (J.phase === 'climb') {
      const P = Boarding.path(plane.T.stair);
      J.s = Math.min(P.all, J.s + CLIMB * dt);
      // drinnen nach vorne zum Cockpit drehen
      const inside = J.s > P.up + 0.45;
      this.placeAt(J.s, plane.gh - (inside ? 0 : Math.PI / 2), dt, 2.3);
      if (J.s >= P.all) this.phase('close');
    } else if (J.phase === 'close') {
      // im Gang nach vorne, dann ist die Figur im Cockpit verschwunden
      if (p.object.visible) {
        const S = plane.T.stair;
        const k = J.t * 1.5;
        plane.toWorld(0.12 * (1 - Math.min(1, k)), S.floor, S.z + k, p.position);
        this.turn(plane.gh, dt);
        this.animate(dt, 2.0);
        this.duck(plane.T.stairCeil - S.floor, 1, dt);
        if (k > 0.8) p.object.visible = false;
      }
      if (J.t > 0.3) this.moveStair(0, dt);
      if (plane.stairT <= 0 && !p.object.visible) this.finishIn();
    } else if (J.phase === 'open') {
      if (J.t > 0.25) this.moveStair(1, dt);
      if (plane.stairT >= 1) {
        p.object.visible = true;
        J.s = Boarding.path(plane.T.stair).all;
        this.phase('down');
      }
    } else if (J.phase === 'down') {
      J.s = Math.max(0, J.s - CLIMB * dt);
      this.placeAt(J.s, plane.gh + Math.PI / 2, dt, 2.3);
      if (J.s <= 0) this.finishOut();
    }
  }

  phase(name) {
    this.job.phase = name;
    this.job.t = 0;
  }

  localDist(plane, d, pos) {
    plane.toWorld(d.x, 0, d.z, _a);
    return Math.hypot(_a.x - pos.x, _a.z - pos.z);
  }

  /** Gerade zum Punkt gehen und hindrehen; true, wenn angekommen. */
  walkTo(to, face, dt) {
    const p = this.player;
    const dx = to.x - p.position.x;
    const dz = to.z - p.position.z;
    const d = Math.hypot(dx, dz);
    const step = Math.min(d, WALK * dt);
    if (d > 0.02) {
      p.position.x += (dx / d) * step;
      p.position.z += (dz / d) * step;
    }
    p.position.y = this.world.groundHeightAt(p.position.x, p.position.z, p.position.y + 1);
    const far = d > 0.35;
    this.turn(far ? Math.atan2(dx, dz) : face, dt);
    p.animate(dt, d > 0.05 ? WALK : 0);
    this.footstep(false);
    const off = Math.atan2(Math.sin(face - p.heading), Math.cos(face - p.heading));
    return d <= 0.05 && Math.abs(off) < 0.35;
  }

  moveStair(to, dt) {
    const { plane } = this.job;
    const t0 = plane.stairT;
    if (t0 === to) return;
    if (t0 === 0 || t0 === 1) this.sound?.(to ? 'stairDown' : 'stairUp');
    const v = dt / STAIR_TIME;
    plane.setStair(to > t0 ? Math.min(1, t0 + v) : Math.max(0, t0 - v));
    if (plane.stairT === to) this.sound?.('stairStop');
  }

  /** Einsteigen fertig: kurz schwarz, dann am Steuer in der Außenansicht. */
  finishIn() {
    const J = this.job;
    J.phase = 'fade';
    this.fader.run(() => {
      if (this.job !== J) return;
      this.end();
      this.camW = 0;
      this.carCtl.enterPlane(J.plane);
    }, { hold: 0.14 });
  }

  finishOut() {
    const { plane } = this.job;
    const p = this.player;
    plane.setStair(1);
    this.footPoint(plane, p.position);
    this.turn(plane.gh + Math.PI / 2, 0);
    p.object.visible = true;
    p.onGround = true;
    p.velocity.set(0, 0, 0);
    this.end();
    this.carCtl.state = 'foot';
    this.tpCam.initialized = false;
  }

  skip() {
    const J = this.job;
    if (J.dir === 'in') {
      this.player.object.visible = false;
      this.finishIn();
    } else this.finishOut();
  }

  end() {
    if (this.job) this.job.plane.boarding = false;
    this.player.rig.head.rotation.x = 0;
    this.bend(0);
    this.lastCam = this.job?.cam || this.lastCam;
    this.job = null;
  }

  /** Abbruch (Tod, Explosion): Figur steht wieder draußen. */
  abort() {
    if (!this.job) return;
    const { plane } = this.job;
    if (!plane.destroyed) {
      plane.setStair(plane.stairT > 0.5 ? 1 : 0);
      if (plane.stairs) this.footPoint(plane, this.player.position);
    }
    this.player.object.visible = true;
    this.end();
    this.camW = 0;
  }

  // ---------------------------------------------------------------- Kamera

  /** Freien Platz für die Kamera schräg vor (oder hinter) der Tür suchen; w0 = 1: sofort dort. */
  pickCamera(w0) {
    const J = this.job;
    const { plane } = J;
    const S = plane.T.stair;
    const far = this.camera.aspect < 1 ? 1.35 : 1;
    plane.toWorld(S.x * 0.75 + 0.35, 1.75, S.z, _d);
    for (const [x, y, z] of [[5.3, 2.25, 4.0], [5.8, 2.6, -3.3], [4.3, 2.1, 3.0], [3.6, 3.2, -2.6]]) {
      plane.toWorld(S.x + x * far, y, S.z + z * far, _a);
      _a.y = Math.max(_a.y, this.world.groundHeightAt(_a.x, _a.z, _a.y + 1) + 0.7);
      _b.subVectors(_a, _d);
      const len = _b.length();
      _b.divideScalar(len);
      const hit = this.world.raycast(_d, _b, len + 0.5);
      if (hit !== null) continue;
      if (this.planes.list.some((o) => o !== plane && o.cols.some((c) => c.solid && _a.y < c.maxY + 0.6 && _a.x > c.minX - 0.8 && _a.x < c.maxX + 0.8 && _a.z > c.minZ - 0.8 && _a.z < c.maxZ + 0.8))) continue;
      J.cam = { from: _a.clone(), look: _d.clone(), t: 0 };
      break;
    }
    this.camW = J.cam ? w0 : 0;
  }

  /** Nach der normalen Kamera: hinüberblenden (beim Einsteigen) bzw. zurück (nach dem Aussteigen). */
  updateCamera(dt) {
    const J = this.job;
    const C = J ? J.cam : this.lastCam;
    if (!C) return;
    if (J) this.camW = Math.min(1, this.camW + dt / CAM_IN);
    else this.camW = Math.max(0, this.camW - dt / CAM_OUT);
    if (this.camW <= 0) { this.lastCam = null; return; }
    C.t += dt;
    // ganz langsam näher heran
    const push = 0.16 * ease(clamp(C.t / 5, 0, 1));
    _a.lerpVectors(C.from, C.look, push);
    _q.setFromRotationMatrix(_m.lookAt(_a, C.look, UP));
    const w = ease(this.camW);
    const cam = this.camera;
    cam.position.lerp(_a, w);
    cam.quaternion.slerp(_q, w);
    if (Math.abs(cam.near - 0.3) > 0.005 && w > 0.5) {
      cam.near = 0.3;
      cam.updateProjectionMatrix();
    }
  }
}
