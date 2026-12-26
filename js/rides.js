import * as THREE from 'three';
import { SPEED_DISPLAY } from './traffic.js';
import { buildSnowmobile, buildGroomer } from './snowcraft.js';

// Fahrbare Sonderfahrzeuge im Skigebiet: Schneemobile (Parkplatz an der Gondel-Talstation) und
// Pistenraupen. Eigene, einfache Arcade-Physik (folgt dem Gelände, rutscht in Kurven etwas,
// prallt an Bäumen, Häusern und Liftstützen ab). Die Figur sitzt sichtbar darauf.
// Steuerung (Einstellung „rideControls“):
//   buttons  – Joystick links lenkt, rechts Gas und Bremse/Rückwärts
//   joystick – nur Joystick: zur Seite = lenken, nach vorne = Gas, nach hinten = Bremse/Rückwärts
// Weitere Fahrzeugarten (z. B. Flugzeuge) können dieselbe Schnittstelle nutzen:
//   { kind, x, y, z, heading, speed, root, near(pos), drive(dt, ctl), park(dt), seatPose(rig) … }

const G = 9.8;
const kmhToMs = (k) => k / 3.6 / SPEED_DISPLAY;

/**
 * Fahrzeugdaten. Geschwindigkeiten in km/h wie auf dem Tacho.
 * turnHigh: Drehrate bei Höchsttempo (dazwischen nicht linear, damit es bei mittlerem Tempo so
 * wendig bleibt wie vorher und erst ganz schnell ruhiger wird); turnDrop: Pistenraupe dreht bei
 * Höchsttempo um diesen Anteil langsamer.
 */
export const RIDE_TYPES = {
  sled: {
    name: 'Schneemobil', brand: 'Nordwind', model: 'Kufe 600',
    vmax: kmhToMs(240), accel: 14.4, brake: 24, rev: kmhToMs(25), roll: 1.1, drag: 0.004,
    turn: 1.9, turnHigh: 0.42, yawResp: 7, slideLag: 0.38, grip: 2.6,
    slope: 0.62, cam: 'sled', probes: [[0.75, 0.62], [-0.75, 0.62]], mass: 1,
    enterDist: 2.1, exitSide: 1.25, follow: 0.12,
  },
  groomer: {
    name: 'Pistenraupe', brand: 'Bergbär', model: 'PR 480',
    vmax: kmhToMs(70), accel: 4.6, brake: 12, rev: kmhToMs(15), roll: 2.2, drag: 0,
    turn: 0.78, turnHigh: 0.55, turnDrop: 0.5, yawResp: 3, slideLag: 0, grip: 14, pivot: true,
    slope: 0.22, cam: 'groomer', probes: [[2.35, 2.3], [0, 2.4], [-2.35, 2.3]], mass: 8,
    enterDist: 3.6, exitSide: 3.1, follow: 0.4,
  },
};

/**
 * Drei Schneemobil-Bauformen (Modell in snowcraft.js). Alle gleich schnell; sie unterscheiden sich
 * im Aussehen, in der Wendigkeit und darin, wie gut sie Hänge hinaufkommen (slope).
 */
const SLED_VARIANTS = {
  sport: { model: 'Vektor 600 R' },
  mountain: { model: 'Gipfel 850', turn: 2.05, slope: 0.5, probes: [[0.8, 0.6], [-1.0, 0.6]] },
  touring: { model: 'Fernweh LX', turn: 1.75, turnHigh: 0.38, probes: [[0.8, 0.66], [-0.95, 0.66]] },
};
/** Aufstellung am Parkplatz: Bauform und Farben (Haube, Akzent). */
const SLED_LINEUP = [
  { variant: 'sport', colors: ['#c81e2a', '#f2f2f0'] },
  { variant: 'mountain', colors: ['#9bd21e', '#1b1c1f'] },
  { variant: 'touring', colors: ['#1f5fc8', '#d9dde2'] },
  { variant: 'sport', colors: ['#e8b40e', '#1b1c1f'] },
];

const _p = new THREE.Vector3();
const _v = new THREE.Vector3();

// ---------------------------------------------------------------- Fahrzeug

class Ride {
  constructor(kind, spot, world, scene, opts = {}) {
    this.kind = kind;
    const variant = kind === 'sled' ? opts.variant || 'sport' : null;
    this.T = variant ? { ...RIDE_TYPES.sled, ...SLED_VARIANTS[variant] } : RIDE_TYPES[kind];
    this.variant = variant;
    this.world = world;
    const built = kind === 'sled' ? buildSnowmobile(variant, ...(opts.colors || SLED_LINEUP[0].colors)) : buildGroomer();
    Object.assign(this, built);
    this.home = { ...spot };
    this.x = spot.x;
    this.z = spot.z;
    this.heading = spot.rot;
    this.speed = 0;
    this.slip = 0;
    this.yawRate = 0;
    this.steer = 0;
    this.vy = 0;
    this.air = false;
    this.pitch = 0;
    this.roll = 0;
    this.trackL = 0;
    this.trackR = 0;
    this.driven = false;
    // Anbaugeräte (z. B. später das Räumschild der Pistenraupe): Objekte mit
    //   update(dt, ride, ctl)  – jeden Fahrschritt (ctl.tool = Bedienung des Geräts, −1..1)
    //   resist?(ride)          – zusätzlicher Fahrwiderstand in m/s² (Schnee schieben)
    // Das Modell liefert dafür this.blade (Gruppe am Drehpunkt vorne; heben/senken/schwenken).
    this.tools = [];
    this.y = world.groundHeightAt(this.x, this.z);
    this.ground(0, true);
    // bewegliches Hindernis für Spieler, Autos, Passanten und die anderen Fahrzeuge
    this.col = { obb: true, cx: 0, cz: 0, ux: 0, uz: 1, hl: this.dims.hl, hw: this.dims.hw, minX: 0, maxX: 0, minZ: 0, maxZ: 0, minY: 0, maxY: 0, cam: false, camPush: false, ride: this };
    this.updateCollider();
    world.addDynamic?.(this.col);
    scene.add(this.root);
    this.place();
  }

  get kmh() {
    return Math.round(Math.hypot(this.speed, this.slip) * 3.6 * SPEED_DISPLAY);
  }

  /** Abstand der Figur zum Fahrzeug (Rand), für den Einsteigen-Button. */
  distTo(pos) {
    const dx = pos.x - this.x;
    const dz = pos.z - this.z;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const lz = Math.abs(dx * fx + dz * fz) - this.dims.hl;
    const lx = Math.abs(dx * fz - dz * fx) - this.dims.hw;
    if (Math.abs(pos.y - this.y) > 2.5) return Infinity;
    return Math.hypot(Math.max(0, lz), Math.max(0, lx));
  }

  /** Bodenhöhe unter einem Punkt (lokal: lz vorne, lx links). */
  groundAt(lz, lx) {
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const x = this.x + fx * lz + fz * lx;
    const z = this.z + fz * lz - fx * lx;
    return this.world.groundHeightAt(x, z, this.y + 1.5);
  }

  /** Neigung aus vier Bodenproben; liefert die Bodenhöhe in der Mitte. */
  ground(dt, snap = false) {
    const { hl, hw } = this.dims;
    const L = hl * 0.75;
    const W = hw * 0.8;
    const hF = this.groundAt(L, 0);
    const hB = this.groundAt(-L, 0);
    const hLft = this.groundAt(0, W);
    const hRgt = this.groundAt(0, -W);
    const hC = this.groundAt(0, 0);
    const pitch = Math.atan2(hF - hB, 2 * L);
    const roll = Math.atan2(hLft - hRgt, 2 * W);
    const k = snap ? 1 : 1 - Math.exp(-dt * (this.air ? 2 : 14));
    if (!this.air) {
      this.pitch += (pitch - this.pitch) * k;
      this.roll += (roll - this.roll) * k;
    }
    const y = Math.max(hC, (hF + hB) / 2, (hLft + hRgt) / 2);
    if (snap) this.y = y;
    this.gPitch = pitch;
    return y;
  }

  updateCollider() {
    const c = this.col;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    c.cx = this.x;
    c.cz = this.z;
    c.ux = fx;
    c.uz = fz;
    const ex = Math.abs(fx) * c.hl + Math.abs(fz) * c.hw;
    const ez = Math.abs(fz) * c.hl + Math.abs(fx) * c.hw;
    c.minX = this.x - ex;
    c.maxX = this.x + ex;
    c.minZ = this.z - ez;
    c.maxZ = this.z + ez;
    c.minY = this.y - 0.5;
    c.maxY = this.y + this.dims.h;
  }

  /** Modell an Position/Neigung setzen, Ketten laufen lassen, Kufen/Lenker drehen. */
  place() {
    this.root.position.set(this.x, this.y, this.z);
    this.root.rotation.set(0, this.heading, 0);
    this.tilt.rotation.set(-this.pitch, 0, this.roll, 'YXZ');
    if (this.track) this.track.material.map.offset.y = -this.trackL / this.track.userData.pitch;
    if (this.tracks) {
      this.tracks[0].material.map.offset.y = -this.trackL / this.tracks[0].userData.pitch; // links (+x)
      this.tracks[1].material.map.offset.y = -this.trackR / this.tracks[1].userData.pitch;
    }
    // rechts lenken (steer > 0) = im Uhrzeigersinn von oben = negative Drehung um y
    if (this.skis) for (const s of this.skis) s.rotation.y = -this.steer * 0.38;
    if (this.bar) this.bar.rotation.set(-0.3, -this.steer * 0.45, 0, 'YXZ');
  }

  /**
   * Fahren. ctl: { throttle −1..1, steer −1..1 (rechts positiv) }.
   * @returns stärkster Aufprall (m/s) in diesem Schritt
   */
  drive(dt, ctl) {
    const T = this.T;
    let impact = 0;
    const steps = Math.min(4, Math.max(1, Math.ceil((Math.abs(this.speed) * dt) / 0.6)));
    for (let i = 0; i < steps; i++) impact = Math.max(impact, this.step(dt / steps, ctl));
    return impact;
  }

  /** Abgestellt: ausrollen lassen, am Hang stehen bleiben. */
  park(dt) {
    if (Math.abs(this.speed) < 0.05 && Math.abs(this.slip) < 0.05 && !this.air && Math.abs(this.yawRate) < 0.01) return 0;
    return this.step(dt, { throttle: 0, steer: 0, parked: true });
  }

  step(dt, ctl) {
    const T = this.T;
    const thr = THREE.MathUtils.clamp(ctl.throttle || 0, -1, 1);
    const st = THREE.MathUtils.clamp(ctl.steer || 0, -1, 1);
    let sp = this.speed;
    let slip = this.slip;
    const prev = { x: this.x, z: this.z };
    if (!this.air) {
      if (ctl.parked) {
        // Feststellbremse
        sp -= Math.sign(sp) * Math.min(Math.abs(sp), 8 * dt);
      } else if (thr > 0.05) {
        if (sp < -0.3) sp += T.brake * thr * dt;
        else {
          const limit = T.vmax * thr;
          if (sp < limit) sp += T.accel * thr * Math.max(0.15, 1 - (sp / T.vmax) ** 2) * dt;
          else sp -= Math.min(sp - limit, 2 * dt);
        }
      } else if (thr < -0.05) {
        if (sp > 0.3) sp += T.brake * thr * dt;
        else sp = Math.max(sp + T.accel * 0.7 * thr * dt, Math.min(sp, -T.rev * -thr));
      } else {
        sp -= Math.sign(sp) * Math.min(Math.abs(sp), (T.roll + T.drag * sp * sp) * dt);
      }
      for (const t of this.tools) {
        const r = t.resist?.(this) || 0;
        if (r) sp -= Math.sign(sp) * Math.min(Math.abs(sp), r * dt);
      }
      // Hangabtrieb (abgeschwächt: Ketten greifen gut); im Stand mit Bremse bleibt man stehen
      const down = G * Math.sin(this.gPitch ?? this.pitch) * T.slope;
      if (!(ctl.parked && Math.abs(sp) < 0.4 && Math.abs(down) < 4)) sp -= down * dt;
      if (Math.abs(thr) < 0.05 && Math.abs(sp) < 0.25 && Math.abs(down) < 2.5) sp = 0;
    } else {
      sp -= Math.sign(sp) * Math.min(Math.abs(sp), 0.4 * dt);
    }

    // Lenkung: Joystick direkt (leicht geglättet)
    this.steer += (st - this.steer) * Math.min(1, dt * 10);
    const v = Math.abs(sp);
    let yawT;
    if (T.pivot) {
      // Kettenfahrzeug: dreht auch im Stand (Ketten laufen gegenläufig)
      yawT = -this.steer * T.turn * (1 - T.turnDrop * Math.min(1, v / T.vmax)) * (sp < -0.2 ? -1 : 1);
    } else {
      const k = Math.min(1, v / 3.5);
      const hi = Math.min(1, v / T.vmax) ** 0.7;
      yawT = -this.steer * (T.turn + (T.turnHigh - T.turn) * hi) * k * Math.sign(sp || 1);
    }
    if (this.air) this.yawRate *= Math.exp(-dt * 3);
    else this.yawRate += (yawT - this.yawRate) * Math.min(1, dt * T.yawResp);
    const dTheta = this.yawRate * dt;
    this.heading += dTheta;
    // Rutschen: die Bewegungsrichtung folgt der Nase etwas verzögert
    const lag = this.air ? dTheta : dTheta * T.slideLag;
    if (lag) {
      const cs = Math.cos(lag);
      const sn = Math.sin(lag);
      const nsp = sp * cs + slip * sn;
      slip = -sp * sn + slip * cs;
      sp = nsp;
    }
    if (!this.air) slip *= Math.exp(-T.grip * dt);
    if (Math.abs(slip) < 0.01) slip = 0;

    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    this.x += (fx * sp + fz * slip) * dt;
    this.z += (fz * sp - fx * slip) * dt;
    this.speed = sp;
    this.slip = slip;

    // Ketten laufen mit (beim Drehen auf der Stelle gegenläufig)
    const turnV = T.pivot ? this.yawRate * this.dims.hw * 0.75 : 0;
    this.trackL += (sp - turnV) * dt;
    this.trackR += (sp + turnV) * dt;

    for (const t of this.tools) t.update(dt, this, ctl);

    // Kollisionen (Bäume, Gebäude, Liftstützen, Autos, andere Fahrzeuge)
    const impact = this.collide(prev);

    // Boden: folgen; über Kuppen abheben
    const yG = this.ground(dt);
    if (!this.air) {
      const vyG = (yG - this.y) / Math.max(dt, 1e-4);
      if (yG < this.y - 0.25 && vyG < this.vy - G * dt * 2.5 && Math.abs(sp) > 7) {
        this.air = true;
        this.vy = Math.min(this.vy, Math.abs(sp) * Math.sin(this.pitch) * Math.sign(sp));
      } else {
        this.vy = THREE.MathUtils.clamp(vyG, -30, 30);
        this.y = yG;
      }
    }
    let landing = 0;
    if (this.air) {
      this.vy -= G * dt;
      this.y += this.vy * dt;
      // Nase senkt sich im Flug langsam
      this.pitch += (Math.max(-0.5, this.pitch - 0.05) - this.pitch) * Math.min(1, dt * 0.8);
      if (this.y <= yG) {
        // Aufprall senkrecht zum Hang
        const slopeVy = Math.abs(sp) * Math.sin(this.gPitch) * Math.sign(sp);
        landing = Math.max(0, slopeVy - this.vy) * Math.cos(this.gPitch);
        this.y = yG;
        this.air = false;
        this.vy = 0;
      }
    }
    this.updateCollider();
    this.place();
    return Math.max(impact, landing > 10 ? landing * 0.75 : 0);
  }

  /** Aus Hindernissen schieben; Geschwindigkeit in die Wand hinein abbauen. */
  collide(prev) {
    const W = this.world;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    let worst = 0;
    this.col.solid = false; // nicht mit sich selbst
    for (const [off, r] of this.T.probes) {
      _p.set(this.x + fx * off, this.y + 0.3, this.z + fz * off);
      const ox = _p.x;
      const oz = _p.z;
      W.resolveCollisions(_p, r, Math.max(1, this.dims.h - 0.3), 0.35, prev);
      const T = this.traffic;
      if (T) {
        for (const list of [T.parked, T.cars]) {
          for (const c of list) {
            if (!T.constructor.present(c) || Math.abs(c.x - _p.x) > 9 || Math.abs(c.z - _p.z) > 9 || Math.abs((c.y || 0) - this.y) > 3) continue;
            T.pushOut(c, _p, r);
          }
        }
      }
      const dx = _p.x - ox;
      const dz = _p.z - oz;
      const d = Math.hypot(dx, dz);
      if (d < 1e-5) continue;
      this.x += dx;
      this.z += dz;
      const nx = dx / d;
      const nz = dz / d;
      // Geschwindigkeit in Weltkoordinaten
      const vx = fx * this.speed + fz * this.slip;
      const vz = fz * this.speed - fx * this.slip;
      const vn = -(vx * nx + vz * nz);
      if (vn > 0) {
        const bounce = this.T.mass > 2 ? 0.05 : 0.25;
        const nvx = vx + nx * vn * (1 + bounce);
        const nvz = vz + nz * vn * (1 + bounce);
        this.speed = nvx * fx + nvz * fz;
        this.slip = nvx * fz - nvz * fx;
        worst = Math.max(worst, vn);
      }
    }
    this.col.solid = true;
    return worst;
  }

  /** Figur auf den Sitz setzen (Haltung je Fahrzeug). */
  seatPlayer(player, dt) {
    const s = this.seat;
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    // Sitz in Weltkoordinaten (mit Neigung grob mitgenommen)
    const lift = s.z * Math.sin(this.pitch);
    player.position.set(this.x + fx * s.z, this.y + s.y + lift - 0.93, this.z + fz * s.z);
    player.heading = this.heading;
    const o = player.object;
    o.rotation.set(-this.pitch * 0.9, this.heading, this.roll * 0.9, 'YXZ');
    const rig = player.rig;
    const k = Math.min(1, dt * 12);
    const lerp = (obj, key, v) => { obj[key] += (v - obj[key]) * k; };
    const sled = this.kind === 'sled';
    // Oberkörper leicht nach vorne, in Kurven ins Innere lehnen
    lerp(rig.upper.rotation, 'x', sled ? 0.34 : 0.08);
    lerp(rig.upper.rotation, 'z', sled ? this.steer * 0.22 : 0);
    lerp(rig.upper.rotation, 'y', 0);
    lerp(rig.head.rotation, 'y', sled ? -this.steer * 0.25 : 0);
    lerp(rig.hips.position, 'y', 0.95);
    for (const leg of [rig.legL, rig.legR]) {
      lerp(leg.thigh.rotation, 'x', sled ? -1.15 : -1.5);
      lerp(leg.knee.rotation, 'x', sled ? 1.55 : 1.45);
    }
    // Hände am Lenker (Schneemobil) bzw. am Joystick und auf dem Knie (Pistenraupe)
    const sx = this.steer * 0.12;
    if (sled) {
      // nach rechts lenken: linker Griff geht nach vorne, rechter zurück
      lerp(rig.armL.shoulder.rotation, 'x', -1.02 - sx);
      lerp(rig.armR.shoulder.rotation, 'x', -1.02 + sx);
      lerp(rig.armL.shoulder.rotation, 'z', 0.32);
      lerp(rig.armR.shoulder.rotation, 'z', -0.32);
      lerp(rig.armL.elbow.rotation, 'x', -0.55);
      lerp(rig.armR.elbow.rotation, 'x', -0.55);
    } else {
      lerp(rig.armL.shoulder.rotation, 'x', -0.55);
      lerp(rig.armR.shoulder.rotation, 'x', -0.6 - this.steer * 0.1);
      lerp(rig.armL.shoulder.rotation, 'z', 0.12);
      lerp(rig.armR.shoulder.rotation, 'z', -0.12);
      lerp(rig.armL.elbow.rotation, 'x', -1.05);
      lerp(rig.armR.elbow.rotation, 'x', -1.0);
    }
  }

  /** Freier Ausstiegspunkt links oder rechts neben dem Fahrzeug. */
  exitPoint() {
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const W = this.world;
    for (const side of [1, -1]) {
      for (const along of [0, -0.8, 0.8]) {
        const x = this.x + fz * side * this.T.exitSide + fx * along;
        const z = this.z - fx * side * this.T.exitSide + fz * along;
        const y = W.groundHeightAt(x, z, this.y + 1.5);
        if (Math.abs(y - this.y) > 1.6) continue;
        _v.set(x, y, z);
        this.col.solid = false;
        const hit = W.resolveCollisions(_v, 0.35, 1.9, 0.3);
        this.col.solid = true;
        if (!hit || Math.hypot(_v.x - x, _v.z - z) < 0.2) return { x: _v.x, y, z: _v.z, side };
      }
    }
    // alles zu: oben drauf / direkt daneben
    const x = this.x + fz * this.T.exitSide;
    const z = this.z - fx * this.T.exitSide;
    return { x, y: W.groundHeightAt(x, z, this.y + 2), z, side: 1 };
  }
}

// ---------------------------------------------------------------- Verwaltung

export class Rides {
  constructor({ scene, world, traffic, npcs }) {
    this.world = world;
    this.npcs = npcs;
    this.list = [];
    const ski = world.ski;
    if (ski) {
      (ski.sleds || []).forEach((s, i) => this.list.push(new Ride('sled', s, world, scene, SLED_LINEUP[i % SLED_LINEUP.length])));
      for (const s of ski.groomers || []) this.list.push(new Ride('groomer', s, world, scene));
    }
    for (const r of this.list) r.traffic = traffic;
    this.active = null;
  }

  /** Nächstes Fahrzeug in Einsteige-Reichweite (oder null). */
  near(pos) {
    let best = null;
    let bd = Infinity;
    for (const r of this.list) {
      if (Math.abs(r.x - pos.x) > 12 || Math.abs(r.z - pos.z) > 12) continue;
      const d = r.distTo(pos);
      if (d < r.T.enterDist && d < bd) {
        bd = d;
        best = r;
      }
    }
    return best ? { ride: best, d: bd } : null;
  }

  /** Jedes Bild: abgestellte Fahrzeuge ausrollen lassen, ferne ausblenden. */
  update(dt, camPos) {
    for (const r of this.list) {
      if (r !== this.active && !r.auto) r.park(dt); // r.auto: Nachtschicht (daily.js)
      const d = Math.hypot(r.x - camPos.x, r.z - camPos.z);
      r.root.visible = d < (r.kind === 'groomer' ? 900 : 500);
    }
  }

  /** Passanten im Weg: anfahren oder zur Seite springen lassen. */
  people(r, hit) {
    const sp = Math.hypot(r.speed, r.slip);
    const fx = Math.sin(r.heading);
    const fz = Math.cos(r.heading);
    for (const npc of this.npcs.npcs) {
      const pos = npc.obj.userData.rd?.c || npc.obj.position;
      if (Math.abs(pos.x - r.x) > 8 || Math.abs(pos.z - r.z) > 8) continue;
      const dx = pos.x - r.x;
      const dz = pos.z - r.z;
      const lz = dx * fx + dz * fz;
      const lx = dx * fz - dz * fx;
      const inside = Math.abs(lz) < r.dims.hl + 0.3 && Math.abs(lx) < r.dims.hw + 0.3 && Math.abs(pos.y - r.y) < 2.5;
      if (inside && !npc.obj.userData.rd) {
        if (sp > 2.5) hit?.(npc, r, sp);
        else this.npcs.scare(npc, r.x, r.z);
      } else if (sp > 5 && lz > 0 && lz < 4 + sp * 0.5 && Math.abs(lx) < r.dims.hw + 1.2) this.npcs.scare(npc, r.x, r.z);
    }
  }
}
