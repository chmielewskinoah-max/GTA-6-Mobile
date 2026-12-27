
// KI-Fahrer in der Stadt: fahren auf den Spuren aus lanes.js, halten an Ampeln und Haltelinien,
// geben Vorfahrt, bremsen für alles, was auf ihrem Weg liegt. Gerechnet wird mit dem Weg voraus
// (nicht mit der Blickrichtung) – sonst bremsten sie in Kurven für den Gegenverkehr.

const ACCEL = 3.5;
const BRAKE = 9;
const SPAWN_MIN = 35;
const SPAWN_MAX = 125;
const STEP = 4;            // Abstand der Wegpunkte beim Vorausschauen (m)
const N = 8;
const _a = {};
const _b = {};
const px = new Float32Array(N + 1);
const pz = new Float32Array(N + 1);

const _g = {};
const _k = {};
const _auto = { x: 0, y: 0, z: 0 };
const HALT = 4;            // so lange steht ein angerempeltes Auto, bevor es weiterfährt (s)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class CityDrivers {
  constructor(traffic, net, H) {
    this.T = traffic;
    this.net = net;
    this.H = H;
  }

  off(car) {
    const L = car.e.lanes;
    const f = clamp(car.laneF, 0, L.length - 1);
    const i = Math.min(L.length - 1, Math.floor(f));
    return i + 1 < L.length ? L[i] + (L[i + 1] - L[i]) * (f - i) : L[i];
  }

  /** Auf ein Straßenstück setzen und gleich entscheiden, wohin es an seinem Ende weitergeht. */
  enter(car, e, dir, s, lane) {
    const net = this.net;
    car.e = e;
    car.dir = dir;
    car.s = s;
    car.mode = 'lane';
    car.laneI = car.laneF = Math.min(lane, e.lanes.length - 1);
    car.vMax = 0;
    car.wait = 0;
    const arm = net.ahead(e, dir);
    car.arm = arm;
    car.opt = net.choose(arm, this.T.rand);
    this.lanesFor(car);
  }

  /** passende Spur zum Abbiegen wählen */
  lanesFor(car) {
    const o = car.opt;
    car.turn = null;
    if (!o) return;
    const La = car.e.lanes.length;
    const Lb = o.arm.e.lanes.length;
    if (La > 1 && this.net.toNode(car.e, car.s, car.dir) > 45) car.laneI = o.kind < 0 ? 0 : o.kind > 0 ? La - 1 : car.laneI;
    const lb = o.kind < 0 ? 0 : o.kind > 0 ? Lb - 1 : La > 1 ? Math.min(car.laneI, Lb - 1) : (this.T.rand() * Lb) | 0;
    car.lb = lb;
    car.turn = this.net.turn(car.arm, car.laneI, o.arm, lb);
  }

  release(car) {
    if (car.hold) car.hold.hold.delete(car);
    car.hold = null;
  }

  spawn(car, pp, requireHidden, seen) {
    const T = this.T;
    const r = T.rand;
    for (let tries = 0; tries < 34; tries++) {
      const q = this.net.pick(pp.x, pp.z, SPAWN_MAX, r);
      if (!q) continue;
      const { e, s } = q;
      if (e.type === 'gasse' && r() < 0.55) continue;
      if (s < e.m0 + 12 || s > e.len - e.m1 - 14) continue;
      const dir = e.oneway || (r() < 0.5 ? 1 : -1);
      const lane = (r() * e.lanes.length) | 0;
      const p = this.net.at(e, s, dir, e.lanes[lane], _a);
      const d = Math.hypot(p.x - pp.x, p.z - pp.z);
      if (d < (requireHidden ? SPAWN_MIN : 15) || d > SPAWN_MAX) continue;
      if (!this.free(e, dir, lane, s, 16)) continue;
      const y = this.H(p.x, p.z);
      if (requireHidden && tries < 28 && seen(p.x, y + 1, p.z)) continue;
      T.resetDamage(car);
      Object.assign(car, {
        active: true, ai: true, driver: true, locked: false, broken: false, player: false,
        pitch: 0, groll: 0, air: false, vy: 0, road: null, steer: 0, plan: null, hold: null, block: null, hub: 0, rempler: false,
        speedF: 0.78 + r() * 0.24, speed: 5, x: p.x, z: p.z, y, stuck: 0,
      });
      this.enter(car, e, dir, s, lane);
      this.place(car);
      return true;
    }
    return false;
  }

  free(e, dir, lane, s, gap) {
    for (const o of this.T.cars) {
      if (!o.active || !o.ai || o.e !== e || o.dir !== dir || o.mode === 'path') continue;
      if (Math.abs(o.laneF - lane) < 0.7 && Math.abs(o.s - s) < gap) return false;
    }
    return true;
  }

  /** Lage aus dem Fahrzustand */
  place(car) {
    const p = car.mode === 'turn' ? this.net.onTurn(car.turn, car.t, _a) : this.net.at(car.e, car.s, car.dir, this.off(car), _a);
    car.x = p.x;
    car.z = p.z;
    car.heading = Math.atan2(p.tx, p.tz);
    const l = Math.hypot(p.tx, p.tz) || 1;
    const fx = (p.tx / l) * 1.4;
    const fz = (p.tz / l) * 1.4;
    const a = this.H(p.x + fx, p.z + fz);
    const b = this.H(p.x - fx, p.z - fz);
    car.y = (a + b) / 2;
    if (car.hub) { // nach einem Rempler vom Bordstein herunter: Höhe weich angleichen
      car.y += car.hub;
      car.hub = Math.abs(car.hub) < 0.01 ? 0 : car.hub * 0.92;
    }
    car.pitch = Math.atan2(a - b, 2.8);
    car.groll = 0;
  }

  // ---------- Nach einem Rempler ----------

  /**
   * Angerempeltes Auto mit Fahrer: steht kurz, sucht dann einen Bogen zurück auf eine passende Spur und
   * fährt weiter (sonst blieben die Autos quer auf der Kreuzung stehen und der Verkehr staute sich).
   */
  resume(car, dt) {
    car.schreck = (car.schreck ?? HALT * (0.7 + this.T.rand() * 0.8)) - dt;
    if (car.schreck > 0) return;
    if (this.wayBack(car)) { car.schreck = undefined; car.versuch = 0; return; }
    // kein Weg nach vorn frei: ein Stück zurücksetzen, wenn dahinter Platz ist, und noch einmal schauen
    car.versuch = (car.versuch || 0) + 1;
    car.schreck = 1.6;
    if (car.versuch % 2 && this.clear(car, -1)) car.speed = -4.2;
  }

  /** Platz am Auto entlang (dir 1 vorn, −1 hinten)? */
  clear(car, dir) {
    const l = this.T.types[car.type].length / 2;
    for (const d of [l + 0.6, l + 2.2, l + 3.6]) if (!this.empty(car, car.x + Math.sin(car.heading) * d * dir, car.z + Math.cos(car.heading) * d * dir)) return false;
    return true;
  }

  /** Steht an dieser Stelle nichts im Weg (Mauern, Pfosten, stehende Autos) und ist es eben? */
  empty(car, x, z) {
    const T = this.T;
    if (Math.abs(this.H(x, z) - (car.y || 0)) > 1.1) return false;
    _auto.x = x; _auto.y = (car.y || 0) + 0.5; _auto.z = z;
    T.world.resolveCollisions(_auto, 0.85, 1, 0);
    if (Math.abs(_auto.x - x) + Math.abs(_auto.z - z) > 0.02) return false;
    for (const l of [T.parked, T.cars]) for (const o of l) {
      if (o === car || o.ai || !(o.parked || o.active) || Math.abs(o.x - x) > 5 || Math.abs(o.z - z) > 5 || Math.abs((o.y || 0) - (car.y || 0)) > 3) continue;
      const hx = Math.sin(o.heading); const hz = Math.cos(o.heading); const dx = x - o.x; const dz = z - o.z; const t = T.types[o.type];
      if (Math.abs(dx * hx + dz * hz) < t.length / 2 + 0.8 && Math.abs(dx * hz - dz * hx) < t.width / 2 + 0.85) return false;
    }
    return true;
  }

  wayBack(car) {
    const net = this.net;
    const fx = Math.sin(car.heading);
    const fz = Math.cos(car.heading);
    const list = [];
    net.near(car.x, car.z, 24, (e, s) => {
      if (s < e.m0 + 1 || s > e.len - e.m1 - 9) return false;
      for (const dir of e.oneway ? [e.oneway] : [1, -1]) {
        for (let i = 0; i < e.lanes.length; i++) {
          const p = net.at(e, s, dir, e.lanes[i], _g);
          const dx = p.x - car.x;
          const dz = p.z - car.z;
          const d = Math.hypot(dx, dz);
          const f = dx * fx + dz * fz;
          const c = p.tx * fx + p.tz * fz;
          if (d < 7 || f < d * 0.45 || c < -0.35) continue;
          list.push({ e, s, dir, lane: i, d, w: d * 0.12 + (1 - c) * 2 + (1 - f / d) * 3 });
        }
      }
      return false;
    });
    list.sort((a, b) => a.w - b.w);
    let tries = 0;
    for (const q of list) {
      if (tries >= 10) break;
      if (!this.free(q.e, q.dir, q.lane, q.s, 9)) continue;
      const T = this.arc(car, net.at(q.e, q.s, q.dir, q.e.lanes[q.lane], {}), fx, fz);
      if (!T) continue;
      tries++;
      let ok = true;
      for (let d = 1.5; d < T.len && ok; d += 1.4) { const p = net.onTurn(T, d, _k); ok = this.empty(car, p.x, p.z); }
      if (!ok) continue;
      const fwd = q.dir > 0;
      T.cutB = fwd ? q.s : q.e.len - q.s;
      Object.assign(car, {
        ai: true, mode: 'turn', turn: T, t: 0, opt: { kind: 0, arm: { e: q.e, fwd } }, lb: q.lane, laneF: q.lane, laneI: q.lane,
        speed: 0, slip: 0, yawRate: 0, drift: 0, spinOut: 0, air: false, vy: 0, road: null, hold: null, block: null, stuck: 0, wait: 0,
        rempler: false, hub: (car.y || 0) - this.H(car.x, car.z), speedF: car.speedF || 0.85,
      });
      return true;
    }
    return false;
  }

  /** Bogen vom Auto zum Punkt q auf der Spur (wie net.turn), null wenn zu eng */
  arc(car, q, fx, fz) {
    const D = Math.hypot(q.x - car.x, q.z - car.z);
    const k = D * 0.42;
    const N = 14;
    const T = { n: N + 1, x: new Float32Array(N + 1), z: new Float32Array(N + 1), s: new Float32Array(N + 1), len: 0, v: 4.2, cutA: 0, cutB: 0, p: { tx: fx, tz: fz }, q };
    let h = 0;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const m = 1 - t;
      T.x[i] = m * m * m * car.x + 3 * m * m * t * (car.x + fx * k) + 3 * m * t * t * (q.x - q.tx * k) + t * t * t * q.x;
      T.z[i] = m * m * m * car.z + 3 * m * m * t * (car.z + fz * k) + 3 * m * t * t * (q.z - q.tz * k) + t * t * t * q.z;
      if (!i) continue;
      const dx = T.x[i] - T.x[i - 1];
      const dz = T.z[i] - T.z[i - 1];
      const l = Math.hypot(dx, dz);
      T.s[i] = T.s[i - 1] + l;
      const a = Math.atan2(dx, dz);
      if (i > 1) { const w = a - h; if (Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) > l / 3.4 + 0.02) return null; } // Wendekreis
      h = a;
    }
    T.len = T.s[N];
    return T;
  }

  /** Punkt auf dem Weg in der Entfernung d voraus */
  ahead(car, d, out) {
    const net = this.net;
    let T = car.turn;
    if (car.mode === 'lane') {
      const rem = net.toNode(car.e, car.s, car.dir) - (T ? T.cutA : 0);
      if (d < rem || !T) return net.at(car.e, clamp(car.s + car.dir * d, 0, car.e.len), car.dir, this.off(car), out);
      d -= rem;
    } else d += car.t;
    if (d < T.len) return net.onTurn(T, d, out);
    d -= T.len;
    const b = car.opt.arm;
    return net.at(b.e, b.fwd ? Math.min(b.e.len, T.cutB + d) : Math.max(0, b.e.len - T.cutB - d), b.fwd ? 1 : -1, b.e.lanes[car.lb], out);
  }

  /** Vertragen sich zwei Autos gleichzeitig auf der Kreuzung? */
  compatible(car, o) {
    if (o.arm === car.arm) return true;
    if (car.arm.pair && car.arm.pair === o.arm) return car.opt.kind >= 0 && (o.opt?.kind ?? -1) >= 0 && car.opt.arm !== o.opt.arm;
    return false;
  }

  canEnter(car, arm, toStop) {
    const n = arm.node;
    const T = this.T;
    if (!car.opt) return false;
    const lit = n.sig && !n.sig.broken;
    if (lit && !T.signals.go(n.sig, arm.group, toStop, car.speed)) return false;
    for (const o of n.hold) if (o !== car && !this.compatible(car, o)) return false;
    const out = car.opt.arm;
    const od = out.fwd ? 1 : -1;
    for (const o of T.cars) {
      if (o === car || !o.active || !o.ai || o.mode === 'path') continue;
      if (o.mode === 'lane' && o.e === car.e && o.dir === car.dir) {
        // jemand steht auf derselben Spur vor mir und ist noch nicht dran
        const gap = (o.s - car.s) * car.dir;
        if (gap > 0 && !o.hold && Math.abs(o.laneF - car.laneF) < 0.7) return false;
      }
      if (o.mode === 'lane' && o.e === out.e && o.dir === od && Math.abs(o.laneF - car.lb) < 0.7) {
        // Ausfahrt zugestaut
        const d = out.fwd ? o.s : out.e.len - o.s;
        if (o.speed < 3 && d < car.turn.cutB + T.types[o.type].length + 5.5) return false;
      }
      if (!lit && o.mode === 'lane' && o.arm.node === n && o.arm !== arm && car.wait < 9) {
        // Vorfahrt: Autos auf der größeren Straße (und im Kreisverkehr) zuerst
        if (o.arm.prio > arm.prio && this.net.toNode(o.e, o.s, o.dir) - o.arm.stop < 6 + o.speed * 2 && o.speed > 1) return false;
      }
    }
    return true;
  }

  drive(car, dt, people) {
    const net = this.net;
    const T = this.T;
    const type = T.types[car.type];
    const half = type.length / 2;
    let target;
    if (car.mode === 'lane') {
      target = net.limit(car.e, car.s, car.dir) * car.speedF;
      const arm = car.arm;
      const rem = net.toNode(car.e, car.s, car.dir);
      if (car.turn) {
        const v = car.turn.v;
        target = Math.min(target, Math.sqrt(v * v + 4.8 * Math.max(0, rem - car.turn.cutA)));
      }
      if (arm.node.real && !car.hold) {
        const toStop = rem - arm.stop - half - 0.3;
        if (toStop < 4 + car.speed * 1.6 && this.canEnter(car, arm, toStop)) {
          arm.node.hold.add(car);
          car.hold = arm.node;
        } else {
          target = Math.min(target, Math.sqrt(Math.max(0, 8 * (toStop - 0.15))));
          if (car.speed < 0.5 && toStop < 3) car.wait += dt;
        }
      }
      this.laneShift(car, dt, rem);
    } else target = Math.min(car.turn.v, 13 * car.speedF);

    // ---------- Hindernisse auf dem Weg ----------
    const look = Math.min(N * STEP, half + 5 + car.speed * 1.5);
    const n = Math.min(N, Math.ceil(look / STEP));
    let ready = false;
    const path = () => {
      px[0] = car.x;
      pz[0] = car.z;
      for (let i = 1; i <= n; i++) {
        const p = this.ahead(car, i * STEP, _b);
        px[i] = p.x;
        pz[i] = p.z;
      }
      ready = true;
    };
    let fwd = 0;
    let dirX = 0;
    let dirZ = 0;
    /** seitlicher Abstand eines Punktes zum Weg; setzt fwd (Strecke bis dorthin) */
    const side = (x, z) => {
      if (!ready) path();
      let b = 1e9;
      for (let i = 0; i < n; i++) {
        const vx = px[i + 1] - px[i];
        const vz = pz[i + 1] - pz[i];
        const l2 = vx * vx + vz * vz || 1e-6;
        const u = ((x - px[i]) * vx + (z - pz[i]) * vz) / l2;
        if (i === 0 && u < 0) continue;
        const t = clamp(u, 0, 1);
        const d = (x - px[i] - vx * t) ** 2 + (z - pz[i] - vz * t) ** 2;
        if (d < b) {
          b = d;
          fwd = (i + t) * STEP;
          const l = Math.sqrt(l2);
          dirX = vx / l;
          dirZ = vz / l;
        }
      }
      return Math.sqrt(b);
    };
    const R = look + 6;
    car.block = null;
    for (const o of T.dynamic) {
      if (o === car || !(o.parked || o.active)) continue;
      const dx = o.x - car.x;
      const dz = o.z - car.z;
      if (dx > R || dx < -R || dz > R || dz < -R || Math.abs((o.y || 0) - car.y) > 3) continue;
      const lat = side(o.x, o.z);
      if (lat > 3.4) continue;
      const hx = Math.sin(o.heading);
      const hz = Math.cos(o.heading);
      const c = hx * dirX + hz * dirZ;
      const q = Math.abs(hx * dirZ - hz * dirX);
      const to = T.types[o.type];
      if (lat > 0.95 + Math.abs(c) * to.width * 0.36 + q * to.length * 0.42 - (c < -0.5 ? 0.35 : 0)) continue;
      if (o.ai && o.block === car && car.poolIndex < o.poolIndex) continue; // beide warten aufeinander: einer fährt
      const gap = fwd - half - (Math.abs(c) * to.length + q * to.width) / 2 - 1.8;
      const v = Math.max(0, gap) * 1.2 + (c > 0.5 && gap > 1 ? Math.max(0, o.speed) * 0.35 : 0);
      if (v < target) {
        target = v;
        car.block = o;
      }
    }
    for (const p of people) {
      const dx = p.x - car.x;
      const dz = p.z - car.z;
      if (dx > R || dx < -R || dz > R || dz < -R) continue;
      if (side(p.x, p.z) > 1.5) continue;
      target = Math.min(target, Math.max(0, fwd - half - 2) * 1.1);
    }

    // ---------- Fahren ----------
    const rate = target < car.speed ? BRAKE : ACCEL;
    car.braking = target < car.speed - 0.4 || car.speed < 0.3;
    car.speed += clamp(target - car.speed, -rate * dt, rate * dt);
    let dist = car.speed * dt;
    car.spin += dist / type.wheelR;
    const prev = car.heading;
    if (car.mode === 'lane') {
      const rem = net.toNode(car.e, car.s, car.dir);
      if (car.arm.node.real && !car.hold) {
        const toStop = rem - car.arm.stop - half - 0.3;
        if (dist >= toStop) {
          dist = Math.max(0, toStop);
          car.speed = 0;
        }
      }
      car.s += car.dir * dist;
      const left = rem - dist;
      if (car.e.port && car.arm.node === car.e.b) {
        if (left < 0.6) return this.toHighway(car);
      } else if (car.turn && left <= car.turn.cutA) {
        car.mode = 'turn';
        car.t = car.turn.cutA - left;
      } else if (!car.turn && left < 3) car.speed = 0;
    } else {
      car.t += dist;
      if (car.hold && car.t > car.turn.len * (car.opt.kind < 0 ? 0.85 : 0.7)) this.release(car);
      if (car.t >= car.turn.len) {
        this.release(car);
        const b = car.opt.arm;
        const s = car.turn.cutB + car.t - car.turn.len;
        this.enter(car, b.e, b.fwd ? 1 : -1, b.fwd ? s : b.e.len - s, car.lb);
      }
    }
    this.place(car);
    T.steerFrom(car, prev, dt);
  }

  /** Spurwechsel auf den Alleen (weich, nur in eine freie Lücke) */
  laneShift(car, dt, rem) {
    if (car.laneF === car.laneI) return;
    const start = Math.abs(car.laneF - Math.round(car.laneF)) < 0.02;
    if (start) {
      let ok = true;
      for (const o of this.T.cars) {
        if (o === car || !o.active || !o.ai || o.e !== car.e || o.dir !== car.dir || o.mode === 'path') continue;
        const d = (o.s - car.s) * car.dir;
        if (Math.abs(o.laneF - car.laneI) < 0.8 && d > -9 && d < 10) { ok = false; break; }
      }
      if (!ok || car.speed < 2) {
        if (rem < 24) { // zu spät: von der jetzigen Spur aus abbiegen
          car.laneI = Math.round(car.laneF);
          car.laneF = car.laneI;
          car.turn = car.opt ? this.net.turn(car.arm, car.laneI, car.opt.arm, car.lb) : null;
        }
        return;
      }
    }
    const step = dt * Math.max(0.45, (car.speed * 1.0) / Math.max(4, rem - (car.turn?.cutA || 0) - 6));
    car.laneF += clamp(car.laneI - car.laneF, -step, step);
  }

  toHighway(car) {
    const p = car.e.port;
    this.release(car);
    Object.assign(car, {
      mode: 'path', road: p.road, pdir: p.pdir, ps: p.ps, lane: this.T.rand() < 0.6 ? 1 : 0, laneF: 0, e: null, turn: null,
      speedF: 0.85 + this.T.rand() * 0.2, laneTimer: 3, maxSpeed: 40,
    });
    this.T.placeOnPath(car);
  }

  /** Vom Highway zurück auf die Stadtspur? */
  fromHighway(car) {
    for (const p of this.net.ports) {
      if (p.road !== car.road || p.pdir === car.pdir) continue;
      const over = (car.ps - p.ps) * car.pdir;
      if (over < 0) continue;
      Object.assign(car, { road: null, hold: null, block: null, speedF: 0.8 + this.T.rand() * 0.2 });
      this.enter(car, p.E, -1, Math.max(0, p.E.len - over), 0);
      this.place(car);
      return true;
    }
    return false;
  }
}
