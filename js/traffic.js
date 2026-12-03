import * as THREE from 'three';
import { BLOCK, HALF_BLOCKS } from './world.js';
import { buildCarTypes, carMaterials, PAINTS } from './cars.js';
import { mulberry32 } from './textures.js';

// Parkende Autos am Straßenrand + fließender Verkehr (Rechtsverkehr).

export const MAX_TRAFFIC = 30;
const EDGE = HALF_BLOCKS * BLOCK;
const LANE = 2.7;          // Fahrspurmitte, Abstand zur Straßenmitte
const PARK = 4.85;         // Parkspur
const APPROACH = 10;       // Haltelinie vor der Kreuzungsmitte
const SPAWN_MIN = 35;
const SPAWN_MAX = 120;
const DESPAWN = 150;
const ACCEL = 3.5;
const BRAKE = 9;

const _m = new THREE.Matrix4();
const _w = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);
const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);

const headingOf = (axis, dir) => (axis === 'z' ? (dir > 0 ? 0 : Math.PI) : dir > 0 ? Math.PI / 2 : -Math.PI / 2);
function lanePos(axis, line, dir, s) {
  return axis === 'z' ? [line - dir * LANE, s] : [s, line + dir * LANE];
}
function nextNode(s, dir) {
  return dir > 0 ? Math.floor((s + 0.001) / BLOCK) * BLOCK + BLOCK : Math.ceil((s - 0.001) / BLOCK) * BLOCK - BLOCK;
}

export class Traffic {
  constructor(scene, world) {
    this.world = world;
    this.rand = mulberry32(777);
    const rand = this.rand;
    this.types = buildCarTypes();
    const mats = carMaterials();
    this.target = 0;
    this.reserved = new Map();
    this.frustum = new THREE.Frustum();
    this.projScreen = new THREE.Matrix4();

    const pickType = () => {
      const r = rand();
      return r < 0.38 ? 0 : r < 0.62 ? 1 : r < 0.87 ? 2 : 3;
    };
    const color = () => new THREE.Color(PAINTS[(rand() * PAINTS.length) | 0]);

    // ---------- parkende Autos ----------
    this.parked = [];
    for (const axis of ['x', 'z']) {
      for (let k = -HALF_BLOCKS; k <= HALF_BLOCKS; k++) {
        const line = k * BLOCK;
        for (let n = -EDGE; n < EDGE; n += BLOCK) {
          for (const side of [-1, 1]) {
            if (Math.abs(line) === EDGE && Math.sign(line) === side) continue; // Stadtrand: keine Gehwegseite
            for (const off of [13, 19.5, 26, 32.5]) {
              if (rand() > 0.3) continue;
              const s = n + off + (rand() - 0.5) * 1.2;
              const type = pickType();
              let x, z, heading;
              if (axis === 'z') {
                x = line + side * PARK; z = s; heading = side < 0 ? 0 : Math.PI;
              } else {
                z = line + side * PARK; x = s; heading = side > 0 ? Math.PI / 2 : -Math.PI / 2;
              }
              this.parked.push({ type, x, z, heading, color: color(), parked: true, speed: 0, spin: 0, steer: 0 });
            }
          }
        }
      }
    }

    // ---------- Verkehrs-Pool ----------
    this.cars = [];
    for (let i = 0; i < MAX_TRAFFIC; i++) {
      this.cars.push({ type: pickType(), color: color(), active: false, parked: false, x: 0, z: 0, heading: 0, speed: 0, spin: 0, steer: 0 });
    }

    // ---------- Instanced Meshes (pro Typ: Lack, Glas, Anbauteile) ----------
    const all = [...this.parked, ...this.cars];
    const perType = this.types.map(() => 0);
    for (const c of all) c.slot = perType[c.type]++;
    all.forEach((c, i) => { c.wheelSlot = i * 4; });

    this.meshes = [];
    this.types.forEach((t, ti) => {
      const n = Math.max(1, perType[ti]);
      t.paint = new THREE.InstancedMesh(t.paintGeo, mats.paint, n);
      t.glass = new THREE.InstancedMesh(t.glassGeo, mats.glass, n);
      t.trim = new THREE.InstancedMesh(t.trimGeo, mats.trim, n);
      for (const m of [t.paint, t.glass, t.trim]) {
        m.castShadow = true;
        m.receiveShadow = true;
        m.frustumCulled = false; // Instanzen bewegen sich – Hülle wäre sonst veraltet
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        scene.add(m);
        this.meshes.push(m);
      }
    });
    this.wheels = new THREE.InstancedMesh(mats.wheelGeo, mats.wheel, all.length * 4);
    this.wheels.castShadow = true;
    this.wheels.frustumCulled = false;
    this.wheels.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(this.wheels);

    for (const c of all) {
      this.types[c.type].paint.setColorAt(c.slot, c.color);
      this.writeMatrices(c);
    }
    for (const t of this.types) t.paint.instanceColor.needsUpdate = true;
    this.flush();
  }

  /** 0 = kein Verkehr, 1 = maximal */
  setDensity(d) {
    this.target = Math.round(THREE.MathUtils.clamp(d, 0, 1) * MAX_TRAFFIC);
  }

  get activeCount() {
    return this.cars.filter((c) => c.active).length;
  }

  // ---------- Matrizen ----------

  writeMatrices(c) {
    const t = this.types[c.type];
    if (!c.parked && !c.active) {
      t.paint.setMatrixAt(c.slot, HIDDEN);
      t.glass.setMatrixAt(c.slot, HIDDEN);
      t.trim.setMatrixAt(c.slot, HIDDEN);
      for (let i = 0; i < 4; i++) this.wheels.setMatrixAt(c.wheelSlot + i, HIDDEN);
      return;
    }
    _m.compose(_p.set(c.x, 0, c.z), _q.setFromAxisAngle(UP, c.heading), _s.set(1, 1, 1));
    t.paint.setMatrixAt(c.slot, _m);
    t.glass.setMatrixAt(c.slot, _m);
    t.trim.setMatrixAt(c.slot, _m);
    const r = t.wheelR;
    t.wheels.forEach((wh, i) => {
      _e.set(c.spin, wh.front ? c.steer : 0, 0, 'YXZ');
      _w.compose(_p.set(wh.x, r, wh.z), _q.setFromEuler(_e), _s.set(r, r, r));
      _w.premultiply(_m);
      this.wheels.setMatrixAt(c.wheelSlot + i, _w);
    });
  }

  flush() {
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
    this.wheels.instanceMatrix.needsUpdate = true;
  }

  // ---------- Spawnen ----------

  laneFree(axis, line, dir, s, minGap) {
    for (const o of this.cars) {
      if (!o.active || o.mode !== 'lane' || o.axis !== axis || o.line !== line || o.dir !== dir) continue;
      if (Math.abs(o.s - s) < minGap) return false;
    }
    return true;
  }

  trySpawn(car, pp, requireHidden) {
    const r = this.rand;
    for (let tries = 0; tries < 20; tries++) {
      const axis = r() < 0.5 ? 'x' : 'z';
      const dir = r() < 0.5 ? 1 : -1;
      // Straße in der Nähe des Spielers
      const across = axis === 'z' ? pp.x : pp.z;
      const along = axis === 'z' ? pp.z : pp.x;
      const k = THREE.MathUtils.clamp(Math.round(across / BLOCK + (r() - 0.5) * 4), -HALF_BLOCKS, HALF_BLOCKS);
      const line = k * BLOCK;
      const seg = THREE.MathUtils.clamp(Math.floor(along / BLOCK + (r() - 0.5) * 4), -HALF_BLOCKS, HALF_BLOCKS - 1) * BLOCK;
      const s = seg + 14 + r() * 22;
      const [x, z] = lanePos(axis, line, dir, s);
      const d = Math.hypot(x - pp.x, z - pp.z);
      if (d < (requireHidden ? SPAWN_MIN : 15) || d > SPAWN_MAX) continue;
      if (!this.laneFree(axis, line, dir, s, 16)) continue;
      if (requireHidden && this.frustum.containsPoint(_p.set(x, 1, z)) && tries < 15) continue;
      Object.assign(car, {
        active: true, mode: 'lane', axis, line, dir, s, x, z,
        heading: headingOf(axis, dir),
        node: nextNode(s, dir),
        plan: null,
        maxSpeed: 8 + r() * 4,
        speed: 6,
      });
      return true;
    }
    return false;
  }

  deactivate(car) {
    this.release(car);
    car.active = false;
    this.writeMatrices(car);
  }

  release(car) {
    if (car.resKey && this.reserved.get(car.resKey) === car) this.reserved.delete(car.resKey);
    car.resKey = null;
  }

  // ---------- Kreuzungen ----------

  planManeuver(car) {
    const r = this.rand;
    const { axis, dir, line, node } = car;
    const f = axis === 'z' ? [0, dir] : [dir, 0];
    const options = [];
    if (Math.abs(node + dir * BLOCK) <= EDGE) options.push({ kind: 'straight', w: 0.55 });
    for (const [kind, h, w] of [['right', [-f[1], f[0]], 0.25], ['left', [f[1], -f[0]], 0.2]]) {
      const newAxis = h[0] !== 0 ? 'x' : 'z';
      const newDir = h[0] || h[1];
      if (Math.abs(line + newDir * BLOCK) <= EDGE) options.push({ kind, newAxis, newDir, w });
    }
    let total = options.reduce((a, o) => a + o.w, 0);
    let pick = r() * total;
    let choice = options[0];
    for (const o of options) { pick -= o.w; if (pick <= 0) { choice = o; break; } }

    const [x0, z0] = lanePos(axis, line, dir, node - dir * APPROACH);
    let p2;
    let p1;
    let next;
    if (choice.kind === 'straight') {
      p2 = lanePos(axis, line, dir, node + dir * APPROACH);
      p1 = [(x0 + p2[0]) / 2, (z0 + p2[1]) / 2];
      next = { axis, line, dir, s: node + dir * APPROACH };
    } else {
      p2 = lanePos(choice.newAxis, node, choice.newDir, line + choice.newDir * APPROACH);
      // Schnittpunkt der beiden Fahrspuren als Kontrollpunkt
      p1 = axis === 'z' ? [x0, p2[1]] : [p2[0], z0];
      next = { axis: choice.newAxis, line: node, dir: choice.newDir, s: line + choice.newDir * APPROACH };
    }
    const curve = new THREE.QuadraticBezierCurve(new THREE.Vector2(x0, z0), new THREE.Vector2(...p1), new THREE.Vector2(...p2));
    const key = axis === 'z' ? `${line},${node}` : `${node},${line}`;
    car.plan = { curve, len: curve.getLength(), next, key, turn: choice.kind !== 'straight' };
  }

  /** Darf das Auto in die Kreuzung? Nur das vorderste Auto der Spur, nur bei freier Kreuzung und freier Ausfahrt. */
  canEnter(car) {
    const plan = car.plan;
    const holder = this.reserved.get(plan.key);
    if (holder && holder !== car) return false;
    const stopAt = car.node - car.dir * APPROACH;
    const nx = plan.next;
    for (const o of this.cars) {
      if (o === car || !o.active || o.mode !== 'lane') continue;
      // jemand steht vor mir an derselben Haltelinie
      if (o.axis === car.axis && o.line === car.line && o.dir === car.dir) {
        const ahead = (o.s - car.s) * car.dir;
        if (ahead > 0 && (o.s - stopAt) * car.dir <= 0.01) return false;
      }
      // Ausfahrt zugestaut
      if (o.axis === nx.axis && o.line === nx.line && o.dir === nx.dir) {
        const d = (o.s - nx.s) * nx.dir;
        if (d > -2 && d < this.types[o.type].length + 5) return false;
      }
    }
    return true;
  }

  // ---------- Update ----------

  update(dt, player, npcs, camera) {
    this.projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreen);
    const pp = player.position;

    // Anzahl anpassen
    let active = this.activeCount;
    let budget = 3;
    for (const car of this.cars) {
      if (active >= this.target || budget <= 0) break;
      if (!car.active) {
        budget--;
        if (this.trySpawn(car, pp, true)) active++;
      }
    }
    if (active > this.target) {
      const sorted = this.cars.filter((c) => c.active).sort((a, b) => Math.hypot(b.x - pp.x, b.z - pp.z) - Math.hypot(a.x - pp.x, a.z - pp.z));
      for (let i = 0; i < active - this.target; i++) this.deactivate(sorted[i]);
    }

    const people = [pp];
    for (const n of npcs.npcs) people.push(n.obj.position);

    for (const car of this.cars) {
      if (!car.active) continue;
      if (Math.hypot(car.x - pp.x, car.z - pp.z) > DESPAWN) {
        this.release(car);
        if (!this.trySpawn(car, pp, true)) this.deactivate(car);
        continue;
      }
      this.drive(car, dt, people);
      car.stuck = car.speed < 0.05 ? (car.stuck || 0) + dt : 0;
      if (car.stuck > 25 && !this.frustum.containsPoint(_p.set(car.x, 1, car.z))) {
        // Sicherheitsnetz gegen Dauerstau: unsichtbar woanders neu einsetzen
        this.release(car);
        car.stuck = 0;
        if (!this.trySpawn(car, pp, true)) { this.deactivate(car); continue; }
      }
      this.writeMatrices(car);
    }

    this.collidePlayer(pp);
    this.flush();
  }

  drive(car, dt, people) {
    const type = this.types[car.type];
    let target = car.maxSpeed;

    if (car.mode === 'lane') {
      const toApproach = (car.node - car.dir * APPROACH - car.s) * car.dir;
      if (toApproach < 25 && !car.plan) this.planManeuver(car);
      if (car.plan && !car.resKey) {
        if (toApproach < 12 && this.canEnter(car)) {
          this.reserved.set(car.plan.key, car);
          car.resKey = car.plan.key;
        } else {
          // Kreuzung belegt oder Ausfahrt voll: rechtzeitig vor der Haltelinie anhalten
          target = Math.min(target, Math.sqrt(Math.max(0, 2 * BRAKE * 0.5 * (toApproach - 0.5))));
        }
      }
      if (car.plan?.turn) target = Math.min(target, Math.max(4.5, toApproach * 0.6));
    } else {
      target = car.maxSpeed * (car.plan.turn ? 0.5 : 0.9);
    }

    // Hindernisse voraus: andere Autos und Personen
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const look = type.length / 2 + 5 + car.speed * 1.4;
    for (const o of this.cars) {
      if (o === car || !o.active) continue;
      const dx = o.x - car.x;
      const dz = o.z - car.z;
      const fwd = dx * fx + dz * fz;
      if (fwd <= 0 || fwd > look + 4) continue;
      const lat = Math.abs(dx * fz - dz * fx);
      if (lat > 1.7) continue;
      const gap = fwd - (type.length + this.types[o.type].length) / 2 - 1.8;
      target = Math.min(target, Math.max(0, gap) * 1.2);
    }
    for (const p of people) {
      const dx = p.x - car.x;
      const dz = p.z - car.z;
      const fwd = dx * fx + dz * fz;
      if (fwd <= 0 || fwd > look) continue;
      const lat = Math.abs(dx * fz - dz * fx);
      if (lat > 1.5) continue;
      const gap = fwd - type.length / 2 - 2;
      target = Math.min(target, Math.max(0, gap) * 1.1);
    }

    const rate = target < car.speed ? BRAKE : ACCEL;
    car.speed += THREE.MathUtils.clamp(target - car.speed, -rate * dt, rate * dt);
    const dist = car.speed * dt;
    car.spin += dist / type.wheelR;
    const prevHeading = car.heading;

    if (car.mode === 'lane') {
      const stopAt = car.node - car.dir * APPROACH;
      let ns = car.s + car.dir * dist;
      if (car.plan && (ns - stopAt) * car.dir >= 0) {
        if (car.resKey === car.plan.key) {
          car.mode = 'turn';
          car.t = 0;
        } else {
          ns = stopAt; // an der Haltelinie warten
          car.speed = 0;
        }
      }
      car.s = ns;
      if (car.mode === 'lane') {
        [car.x, car.z] = lanePos(car.axis, car.line, car.dir, car.s);
        car.heading = headingOf(car.axis, car.dir);
      }
    }
    if (car.mode === 'turn') {
      const plan = car.plan;
      car.t += dist / plan.len;
      if (car.t > 0.75) this.release(car); // Kreuzung frühzeitig für das nächste Auto freigeben
      if (car.t >= 1) {
        Object.assign(car, plan.next);
        car.mode = 'lane';
        car.node = nextNode(car.s, car.dir);
        car.plan = null;
        this.release(car);
        [car.x, car.z] = lanePos(car.axis, car.line, car.dir, car.s);
        car.heading = headingOf(car.axis, car.dir);
      } else {
        const pt = plan.curve.getPoint(car.t);
        const tan = plan.curve.getTangent(car.t);
        car.x = pt.x;
        car.z = pt.y;
        car.heading = Math.atan2(tan.x, tan.y);
      }
    }

    // Lenkeinschlag der Vorderräder aus der Kursänderung
    let dh = car.heading - prevHeading;
    dh = Math.atan2(Math.sin(dh), Math.cos(dh));
    const steer = car.speed > 0.5 ? THREE.MathUtils.clamp((dh / dt) * 2.8 / car.speed, -0.6, 0.6) : car.steer;
    car.steer += (steer - car.steer) * Math.min(1, dt * 8);
  }

  /** Schiebt den Spieler aus allen Autos heraus (gedrehte Rechtecke). */
  collidePlayer(pos) {
    const R = 0.35;
    const test = (c) => {
      const t = this.types[c.type];
      const dx = pos.x - c.x;
      const dz = pos.z - c.z;
      if (dx * dx + dz * dz > 16) return;
      const sn = Math.sin(c.heading);
      const cs = Math.cos(c.heading);
      const lx = dx * cs - dz * sn;
      const lz = dx * sn + dz * cs;
      const hw = t.width / 2;
      const hl = t.length / 2;
      const nx = THREE.MathUtils.clamp(lx, -hw, hw);
      const nz = THREE.MathUtils.clamp(lz, -hl, hl);
      let ox = lx - nx;
      let oz = lz - nz;
      const d = Math.hypot(ox, oz);
      let px, pz;
      if (d > 1e-6) {
        if (d >= R) return;
        px = nx + (ox / d) * R;
        pz = nz + (oz / d) * R;
      } else {
        // im Auto: zur nächsten Seite hinaus
        const ex = hw + R - Math.abs(lx);
        const ez = hl + R - Math.abs(lz);
        if (ex < ez) { px = Math.sign(lx || 1) * (hw + R); pz = lz; } else { px = lx; pz = Math.sign(lz || 1) * (hl + R); }
      }
      pos.x = c.x + px * cs + pz * sn;
      pos.z = c.z - px * sn + pz * cs;
    };
    for (const c of this.parked) test(c);
    for (const c of this.cars) if (c.active) test(c);
  }
}
