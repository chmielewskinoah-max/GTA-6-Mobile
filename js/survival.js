import * as THREE from 'three';
import * as Rag from './ragdoll.js';
import { SPEED_DISPLAY } from './traffic.js';
import { BLOCK, HALF_BLOCKS } from './world.js';
import { AIRFIELD } from './layout.js';
import { segCylinder } from './combat.js';

// Leben des Spielers, Tod und Wiedereinstieg, Reparatur (Werkstatt / Tankstelle) und alles,
// was bei Unfällen um den Spieler herum passiert: Explosionen mit Druckwelle, Fahrer, die aus
// brennenden Autos fliehen, Passanten, die angefahren werden.

const REGEN_DELAY = 8;      // s ohne Schaden, bis Leben nachwächst
const REGEN_RATE = 1.5;     // Lebenspunkte pro Sekunde
const REPAIR_TIME = 1.2;    // s stillstehen in der Werkstatt
const AUTO_RESPAWN = 9;     // s bis zum automatischen Neustart
const NEUTRAL = { moveX: 0, moveY: 0, lookX: 0, lookY: 0, sprint: false, jump: false, gas: false, brake: false, steer: 0, handbrake: false, launch: false, throttleAxis: null, steerAxis: null };

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _probe = new THREE.Vector3();
const rnd = Math.random;
const kmh = (v) => Math.round(Math.abs(v) * 3.6 * SPEED_DISPLAY);

export class Survival {
  constructor({ player, traffic, npcs, carCtl, world, fx, tpCam, settings, breakables }) {
    Object.assign(this, { player, traffic, npcs, carCtl, world, fx, tpCam, settings, breakables });
    this.hp = 100;
    this.shownHp = 100;
    this.sinceHurt = 99;
    this.dead = false;
    this.deathT = 0;
    this.timeScale = 1;
    this.autoT = 0;
    this.repairT = 0;
    this.toastT = 0;
    this.deathPos = new THREE.Vector3();
    this.lastCause = '';

    const $ = (id) => document.getElementById(id);
    this.el = {
      health: $('bar-health'), car: $('bar-car'), warn: $('hud-warn'), toast: $('hud-toast'), vignette: $('hurt-vignette'),
      death: $('death'), kicker: $('death-kicker'), title: $('death-title'), cause: $('death-cause'), auto: $('death-auto'),
    };
    this.el.healthFill = this.el.health.querySelector('.bar-fill');
    this.el.healthLag = this.el.health.querySelector('.bar-lag');
    this.el.carFill = this.el.car.querySelector('.bar-fill');
    this.el.carLag = this.el.car.querySelector('.bar-lag');
    this.el.death.querySelectorAll('.death-btn').forEach((b) => {
      b.addEventListener('click', (e) => { e.stopPropagation(); this.respawn(b.dataset.spawn); });
      b.addEventListener('pointerdown', (e) => e.stopPropagation());
    });

    // Werkstatt (Stadt) und Tankstelle (Umland): kurz anhalten = repariert
    this.zones = [];
    const ws = world.workshop;
    if (ws) this.zones.push({ name: 'Werkstatt', inside: (x, z) => x > ws.x0 && x < ws.x1 && z > ws.z0 && z < ws.z1 });
    for (const z of world.repairZones || []) this.zones.push(z);
    const gas = world.sites?.gas;
    if (gas) {
      this.zones.push({
        name: 'Tankstelle',
        inside: (x, z) => {
          const lx = (x - gas.cx) * gas.ux + (z - gas.cz) * gas.uz;
          const lz = (x - gas.cx) * gas.dx + (z - gas.cz) * gas.dz;
          return Math.abs(lx) < 12.5 && lz > -9.5 && lz < 3.5;
        },
      });
    }

    // Verkehr meldet Aufpralle, erfasste Personen, Brände und Explosionen
    traffic.onImpact = (c, ev) => this.onCarImpact(c, ev);
    traffic.onHitPerson = (pos, car, sp, isPlayer, npc) => {
      if (isPlayer) this.hitByCar(car, sp);
      else if (npc) this.carHitsNpc(npc, car, sp);
    };
    carCtl.hitNpc = (npc, car, sp) => this.carHitsNpc(npc, car, sp);
    // Schneemobil / Pistenraupe: Aufprall und angefahrene Passanten
    carCtl.onRideImpact = (v, r) => this.rideImpact(v, r);
    carCtl.hitNpcRide = (npc, r, sp) => {
      const vx = Math.sin(r.heading) * r.speed + Math.cos(r.heading) * r.slip;
      const vz = Math.cos(r.heading) * r.speed - Math.sin(r.heading) * r.slip;
      this.npcs.hit(npc, r.x, r.z, vx, vz, sp * (r.T.mass > 2 ? 1.4 : 0.8));
    };
    // Flugzeug: harte Landung, Absturz
    carCtl.onPlaneEvent = (ev, pl) => this.planeEvent(ev, pl);
    traffic.damage.onFire = (c) => this.onCarFire(c);
    traffic.damage.onExplosion = (x, y, z, power, car) => this.explosion(x, y, z, power, car);
    if (breakables) breakables.onExplosion = (x, y, z, power) => this.explosion(x, y, z, power, null);
  }

  get level() {
    return this.traffic.damage.level;
  }

  /** Eingaben, solange man tot ist oder am Boden liegt: nichts (außer umsehen). */
  filter(input) {
    if (!this.dead && !this.ragdolled) return input;
    return { ...NEUTRAL, lookX: input.lookX, lookY: input.lookY };
  }

  get ragdolled() {
    return !!this.player.object.userData.rd;
  }

  /** Punkt, dem die Kamera folgt (beim Fliegen/Liegen der Schwerpunkt). */
  focus() {
    const rd = this.player.object.userData.rd;
    if (rd && rd.phase !== 'getup') return _v2.set(rd.c.x, rd.c.y - 0.9, rd.c.z);
    return this.player.position;
  }

  // ---------------------------------------------------------------- Schaden

  hurt(amount, cause, detail = '') {
    if (this.dead || amount <= 0) return;
    this.hp = Math.max(0, this.hp - amount);
    this.sinceHurt = 0;
    this.el.vignette.style.opacity = Math.min(1, 0.35 + amount / 40).toFixed(2);
    clearTimeout(this.vigT);
    this.vigT = setTimeout(() => { this.el.vignette.style.opacity = this.hp < 25 ? '0.35' : '0'; }, 220);
    if (this.hp <= 0) this.die(cause, detail);
  }

  /** Aufprall des Spielerautos (vom Verkehr gemeldet). */
  onCarImpact(c, ev) {
    if (!c.player || this.dead) return;
    const lvl = this.level;
    const v = ev.speed;
    if ((ev.source === 'wall' || ev.source === 'car') && v >= lvl.lethal) {
      this.hp = 0;
      this.die('crash', `Aufprall mit ${kmh(v)} km/h`);
      return;
    }
    let dmg = 0.9 * Math.pow(Math.max(0, v - 6), 1.6) * lvl.mult;
    if (ev.source === 'ground') dmg *= 0.5;
    if (ev.source === 'blast') dmg *= 0.6;
    if (dmg > 0.5) this.hurt(dmg, 'crash', `Aufprall mit ${kmh(v)} km/h`);
  }

  /**
   * Aufprall mit Schneemobil oder Pistenraupe. Auf dem Schneemobil sitzt man ungeschützt:
   * tödlich schon bei etwa der Hälfte der Auto-Grenze; die schwere Pistenraupe schützt gut.
   */
  rideImpact(v, r) {
    if (this.dead) return;
    const lvl = this.level;
    const heavy = r.T.mass > 2;
    const name = r.T.name;
    if (!heavy && v >= lvl.lethal * 0.55) {
      this.hp = 0;
      this.die('crash', `${name}: Aufprall mit ${kmh(v)} km/h`);
      return;
    }
    const dmg = (heavy ? 0.4 : 1.4) * Math.pow(Math.max(0, v - (heavy ? 6 : 4)), 1.6) * lvl.mult;
    if (dmg > 0.5) this.hurt(dmg, 'crash', `${name}: Aufprall mit ${kmh(v)} km/h`);
  }

  /** Landung (Ruck je nach Sinkrate) oder Absturz: Explosion, Tod, Wiedereinstieg am Flughafen. */
  planeEvent(ev, pl) {
    if (ev.type === 'land') {
      const k = ev.sink / pl.T.sinkMax;
      if (k > 0.45) this.fx.shake(0.15 + k * 0.35);
      return;
    }
    if (ev.type !== 'crash' || this.dead) return;
    const v = ev.speed;
    this.planeDeath = true;
    this.hp = 0;
    this.die('plane', ev.detail || `Absturz mit ${kmh(v)} km/h`);
    // Druckwelle für alles in der Nähe (Passanten, Autos, Requisiten)
    this.explosion(pl.pos.x, pl.wreckY ?? pl.pos.y, pl.pos.z, pl.T.lux ? 1.6 : 1.2, null);
  }

  /** Spieler zu Fuß von einem Auto erfasst. */
  hitByCar(car, sp) {
    if (this.dead) return;
    const rd = this.player.object.userData.rd;
    if (rd && rd.hitCool > 0) return;
    if (sp < 4 && !Rag.lying(rd)) return; // nur angeschubst
    const down = Rag.lying(rd);
    const dmg = down ? 18 + sp * 4 : 2 * Math.pow(Math.max(0, sp - 2), 1.5) * this.level.mult;
    const vel = this.traffic.damage.velocity(car, _v);
    this.hurt(dmg, 'car', `Von einem Auto erfasst (${kmh(sp)} km/h)`);
    const p = this.player.position;
    let sx = p.x - car.x;
    let sz = p.z - car.z;
    const sl = Math.hypot(sx, sz) || 1;
    sx /= sl; sz /= sl;
    const dx = vel.x / (sp || 1) * 0.7 + sx * 0.3;
    const dz = vel.z / (sp || 1) * 0.7 + sz * 0.3;
    const facing = Math.sin(this.player.heading) * dx + Math.cos(this.player.heading) * dz;
    this.throwPlayer(dx * sp * 0.75, down ? 0.5 : Math.min(7, 1.5 + sp * 0.36), dz * sp * 0.75, (facing > 0 ? 1 : -1) * (2.5 + sp * 0.4), 1.4 + dmg * 0.02);
  }

  throwPlayer(vx, vy, vz, spin, lieFor) {
    const obj = this.player.object;
    obj.rotation.order = 'YXZ';
    const rd = Rag.launch(obj, this.player.rig, this.player.heading, { vx, vy, vz, spin, dead: this.dead, axial: (rnd() - 0.5) * 2 });
    rd.lieFor = lieFor;
    rd.hitCool = 0.4;
    this.player.velocity.set(0, 0, 0);
  }

  /** Nach player.update: harte Landung = Sturzschaden. */
  landed(vyBefore, wasOnGround) {
    if (wasOnGround || !this.player.onGround || this.dead) return;
    const v = -vyBefore;
    if (v < 13) return;
    const dmg = 3 * Math.pow(v - 13, 1.5);
    this.hurt(dmg, 'fall', 'Aus großer Höhe gestürzt');
    if (this.dead) this.throwPlayer(this.player.velocity.x, 1, this.player.velocity.z, -2, 2);
  }

  /** Auto erfasst Passanten: Schaden, Ragdoll, das Auto bekommt eine kleine Delle. */
  carHitsNpc(npc, car, sp) {
    const vel = this.traffic.damage.velocity(car, _v);
    const dmg = this.npcs.hit(npc, car.x, car.z, vel.x, vel.z, sp);
    if (dmg > 0 && sp > 7 && !Rag.lying(npc.obj.userData.rd)) {
      const p = npc.obj.position;
      this.traffic.damage.impact(car, { speed: sp * 0.22, x: p.x, z: p.z, nx: -vel.x / sp, nz: -vel.z / sp, source: 'prop', y: 0.75 });
    }
  }

  // ---------------------------------------------------------------- Brand und Explosion

  onCarFire(c) {
    if (c.player) return; // Warnung zeigt update()
    if (!c.driver) return;
    // Fahrer springt raus und rennt weg
    c.driver = false;
    this.traffic.freeCar(c);
    const t = this.traffic.types[c.type];
    const out = this.traffic.toWorld(c, t.door.x + 0.7, t.door.z, { x: 0, z: 0 });
    const npc = this.npcs.spawnAt(out.x, out.z, c.heading + Math.PI / 2, (c.y || 0) + 1);
    const sp = Math.abs(c.speed || 0);
    if (sp > 5) {
      // aus dem fahrenden Auto gesprungen: rollt sich ab
      const vel = this.traffic.damage.velocity(c, _v);
      this.npcs.throwBody(npc, vel.x * 0.6 + Math.cos(c.heading) * 2, 1.5, vel.z * 0.6 - Math.sin(c.heading) * 2, 2.5, 0.8, false, 3);
      npc.fromX = c.x;
      npc.fromZ = c.z;
    } else {
      this.npcs.scare(npc, c.x, c.z);
      npc.timer = 6;
    }
    this.traffic.writeMatrices(c);
  }

  /** Druckwelle: Spieler, Passanten, Autos (Kettenreaktion) und zerbrechliche Dinge. */
  explosion(x, y, z, power, src) {
    const R = 10 * power;
    // Spieler
    if (!this.dead) {
      const inCar = this.carCtl.driving ? this.carCtl.car : null;
      if (inCar && inCar === src) {
        this.hp = 0;
        this.die('explosion', 'Im brennenden Auto geblieben');
      } else {
        const p = this.focus();
        const d = Math.hypot(p.x - x, p.z - z, (p.y + 0.9 - y) * 0.7);
        if (d < R) {
          const k = 1 - d / R;
          const dmg = 150 * Math.pow(k, 1.3) * power * (inCar ? 0.35 : 1);
          this.hurt(dmg, 'explosion', 'Von einer Explosion erfasst');
          if (!inCar && k > 0.15) {
            const dx = (p.x - x) / (d || 1);
            const dz = (p.z - z) / (d || 1);
            this.throwPlayer(dx * k * 13, 3 + k * 7, dz * k * 13, (rnd() < 0.5 ? 1 : -1) * (3 + k * 6), 1.8);
          }
        }
      }
    }
    // Passanten
    for (const npc of [...this.npcs.npcs]) {
      const p = npc.obj.userData.rd?.c || npc.obj.position;
      const d = Math.hypot(p.x - x, p.z - z);
      if (d > R) continue;
      const k = 1 - d / R;
      const dx = (p.x - x) / (d || 1);
      const dz = (p.z - z) / (d || 1);
      if (k < 0.12) { this.npcs.scare(npc, x, z); continue; }
      npc.hp = (npc.hp ?? 100) - 160 * Math.pow(k, 1.2) * power;
      npc.fromX = x;
      npc.fromZ = z;
      this.npcs.throwBody(npc, dx * k * 13, 3 + k * 7, dz * k * 13, (rnd() < 0.5 ? 1 : -1) * (3 + k * 6), 2.5, npc.hp <= 0, (rnd() - 0.5) * 6);
    }
    // Autos: Delle zur Explosion hin, wegschieben, evtl. Feuer (Kettenreaktion)
    const T = this.traffic;
    for (const list of [T.parked, T.cars]) {
      for (const o of list) {
        if (o === src || !T.constructor.present(o)) continue;
        const d = Math.hypot(o.x - x, o.z - z);
        if (d > R + 2) continue;
        const k = Math.max(0, 1 - Math.max(0, d - 1.5) / R);
        if (k <= 0.05) continue;
        const dx = (o.x - x) / (d || 1);
        const dz = (o.z - z) / (d || 1);
        T.damage.impact(o, { speed: 20 * k * power, x: o.x - dx * 1.2, z: o.z - dz * 1.2, nx: dx, nz: dz, source: 'blast', y: 0.6 });
        T.pushCar(o, dx * k * 7 * power, dz * k * 7 * power, k > 0.55 ? 2 + k * 4 : 0);
      }
    }
    this.breakables?.blast(x, z, R * 0.8, power);
    this.world.bales?.blast(x, y, z, R, power);
  }

  /**
   * Der Spieler als Trefferziel (combat.js) – zu Fuß und am Boden liegend. Im Fahrzeug, im Lift
   * und im Flugzeug nicht (dort schützt die Kabine). Gedacht für später: Polizei / Mitspieler.
   */
  shotTarget() {
    const p = this.player;
    return {
      kind: 'player',
      id: 'player',
      test: (S) => {
        if (this.dead || this.carCtl.state !== 'foot') return -1;
        const rd = p.object.userData.rd;
        const x = rd && rd.c ? rd.c.x : p.position.x;
        const z = rd && rd.c ? rd.c.z : p.position.z;
        const y0 = rd && rd.c ? rd.c.y - 0.45 : p.position.y;
        const t = segCylinder(S, x, z, rd ? 0.5 : 0.33, y0, y0 + (rd ? 0.9 : 1.95));
        if (t >= 0) S.part = !rd && S.ay + S.dy * t - y0 > 1.6 ? 'head' : 'body';
        return t;
      },
      hit: (info) => {
        const dmg = info.dmg * (info.part === 'head' ? 2 : 1);
        this.fx.bloodHit?.(info.x, info.y, info.z, info.dx, info.dy, info.dz, Math.min(1.5, dmg / 40));
        this.hurt(dmg, 'shot', info.weapon ? `Getroffen von: ${info.weapon.name}` : 'Angeschossen');
      },
    };
  }

  // ---------------------------------------------------------------- Tod

  die(cause, detail) {
    if (this.dead) return;
    this.dead = true;
    this.deathT = 0;
    this.autoT = AUTO_RESPAWN;
    this.lastCause = cause;
    this.deathPos.copy(this.focus());
    const titles = {
      crash: ['Unfall', 'Totalschaden'],
      car: ['Unfall', 'Überfahren'],
      fall: ['Sturz', 'Zu tief gefallen'],
      explosion: ['Explosion', 'In die Luft geflogen'],
      plane: ['Absturz', 'Flugzeug zerschellt'],
      shot: ['Schusswaffe', 'Niedergeschossen'],
    };
    const [kicker, title] = titles[cause] || ['', 'Du bist gestorben'];
    this.el.kicker.textContent = kicker;
    this.el.title.textContent = title;
    this.el.cause.textContent = detail || '';
    this.el.vignette.style.opacity = '0';
    document.body.classList.add('dying');
    this.carCtl.frozen = true;
    // im Lift: loslassen (Figur fällt vom Sitz)
    if (this.carCtl.state === 'lift') this.carCtl.forceExit(true);
    // im Flugzeug: aus dem Wrack geschleudert; weiter geht es am Flughafen
    this.planeDeath = cause === 'plane';
    if (this.carCtl.state === 'fly') {
      this.carCtl.forceExit(true);
      this.player.velocity.set((rnd() - 0.5) * 4, 3, (rnd() - 0.5) * 4);
    }
    if (this.planeDeath) this.deathPos.set(-972, AIRFIELD.y, 10);
    this.el.nearLabel ||= this.el.death.querySelector('.death-btn[data-spawn="near"]');
    this.el.nearLabel.querySelector('b').textContent = this.planeDeath ? 'Flughafen' : 'Unfallort';
    this.el.nearLabel.querySelector('small').textContent = this.planeDeath ? 'Vor dem Terminal' : 'In der Nähe';
    // vom Schneemobil / aus der Pistenraupe: mit dem Schwung des Fahrzeugs herunterfallen
    if (this.carCtl.state === 'ride') {
      const r = this.carCtl.ride;
      const fx = Math.sin(r.heading);
      const fz = Math.cos(r.heading);
      this.carCtl.forceExit(true);
      this.player.velocity.set((fx * r.speed + fz * r.slip) * 0.8, 0, (fz * r.speed - fx * r.slip) * 0.8);
      this.player.position.y += 0.4;
    }
    // zu Fuß: Körper sackt zusammen (fliegt er schon, bleibt er nach dem Landen liegen)
    const obj = this.player.object;
    if (!this.carCtl.driving) {
      if (obj.userData.rd) obj.userData.rd.dead = true;
      else this.throwPlayer(this.player.velocity.x * 0.5, 0.5, this.player.velocity.z * 0.5, rnd() < 0.5 ? 2 : -2, 99);
    }
  }

  showDeathScreen() {
    const def = this.settings.get('respawn');
    this.el.death.querySelectorAll('.death-btn').forEach((b) => b.classList.toggle('default', b.dataset.spawn === def));
    // Spawnpunkt: Name des Orts darunter (Skidorf, solange kein eigener gesetzt ist)
    const sp = this.el.death.querySelector('.death-btn[data-spawn="spawn"] small');
    if (sp && this.spawnPoint) sp.textContent = this.spawnPoint.point.name;
    this.el.death.classList.remove('hidden');
  }

  respawn(mode = this.settings.get('respawn')) {
    if (!this.dead) return;
    const spot = this.findSpawn(mode);
    // aus dem Auto (Wrack bleibt stehen)
    if (this.carCtl.state !== 'foot') this.carCtl.forceExit();
    const p = this.player;
    Rag.clear(p.object, p.rig);
    // als Euler setzen: über die Quaternion käme bei Blick nach hinten x = z = 180° heraus,
    // und das spätere rotation.y = heading drehte die Figur dann spiegelverkehrt
    p.object.rotation.set(0, spot.heading, 0);
    p.heading = spot.heading;
    p.position.set(spot.x, this.world.groundHeightAt(spot.x, spot.z, spot.y + 2), spot.z);
    p.velocity.set(0, 0, 0);
    p.onGround = true;
    p.object.visible = true;
    this.tpCam.yaw = spot.heading + Math.PI;
    this.tpCam.pitch = 0.28;
    this.tpCam.initialized = false;
    this.hp = 100;
    this.sinceHurt = 99;
    this.dead = false;
    this.timeScale = 1;
    this.carCtl.frozen = false;
    document.body.classList.remove('dying');
    this.el.death.classList.add('hidden');
    this.el.vignette.style.opacity = '0';
  }

  /** Bodenhöhe, wenn man bei (x, z) frei stehen kann (kein Wasser, keine Wand, kein Auto), sonst null. */
  freeAt(x, z, y = 0) {
    const W = this.world;
    const g = W.groundHeightAt(x, z, y + 3);
    if (!Number.isFinite(g) || (W.waterDepthAt && W.waterDepthAt(x, z) > 0.1)) return null;
    _probe.set(x, g, z);
    if (W.resolveCollisions(_probe, 0.45, 1.9)) return null;
    for (const list of [this.traffic.parked, this.traffic.cars]) {
      for (const c of list) {
        if (this.traffic.constructor.present(c) && Math.abs(c.x - x) < 4 && Math.abs(c.z - z) < 4) return null;
      }
    }
    return g;
  }

  /** Spawnpunkt prüfen: nächste freie Stelle um (x, z) am Boden (nicht auf Brücken oder in Gebäuden). */
  spawnSpotNear(x, z) {
    const ground = this.world.groundHeightAt(x, z, -Infinity);
    return this.spotAround({ x, y: Number.isFinite(ground) ? ground : 0, z }, (a, b, y) => this.freeAt(a, b, y), true);
  }

  /** Freie Stelle zum Wiedereinstieg. */
  findSpawn(mode) {
    const W = this.world;
    const free = (x, z, y = 0) => this.freeAt(x, z, y);
    const ring = (bi, bj, k) => {
      const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      const [sx, sz] = corners[k % 4];
      const e = (BLOCK - 12) / 2 - 1.9;
      return [(bi + 0.5) * BLOCK + sx * e, (bj + 0.5) * BLOCK + sz * e];
    };
    if (mode === 'near') {
      const d = this.deathPos;
      // in der Stadt: nächster freier Punkt auf dem Gehweg (nicht in Gassen oder auf der Fahrbahn)
      const CITY = HALF_BLOCKS * BLOCK + 6;
      if (Math.abs(d.x) < CITY && Math.abs(d.z) < CITY) {
        const cands = [];
        const bi0 = Math.floor(d.x / BLOCK);
        const bj0 = Math.floor(d.z / BLOCK);
        for (let bi = Math.max(-HALF_BLOCKS, bi0 - 1); bi <= Math.min(HALF_BLOCKS - 1, bi0 + 1); bi++) {
          for (let bj = Math.max(-HALF_BLOCKS, bj0 - 1); bj <= Math.min(HALF_BLOCKS - 1, bj0 + 1); bj++) {
            for (let k = 0; k < 4; k++) {
              const [ax, az] = ring(bi, bj, k);
              const [cx, cz] = ring(bi, bj, k + 1);
              for (let t = 0; t < 1; t += 0.08) {
                const x = ax + (cx - ax) * t;
                const z = az + (cz - az) * t;
                const dist = Math.hypot(x - d.x, z - d.z);
                if (dist > 5) cands.push([dist, x, z]);
              }
            }
          }
        }
        cands.sort((a, b) => a[0] - b[0]);
        for (const [, x, z] of cands) {
          const g = free(x, z, 0);
          if (g !== null) return { x, y: g, z, heading: Math.atan2(d.x - x, d.z - z) };
        }
      }
      // nächster freier Punkt um den Unfallort (lieber etwas abseits der Fahrbahn)
      const spot = this.spotAround(d, free, false);
      if (spot) return spot;
    } else if (mode === 'spawn') {
      // eigener Spawnpunkt (auf der Karte gesetzt) bzw. Skidorf
      const sp = this.spawnPoint?.point;
      if (sp) {
        const spot = this.spawnSpotNear(sp.x, sp.z);
        if (spot) {
          spot.heading = sp.heading;
          return spot;
        }
      }
    }
    const s = W.spawn;
    return { x: s.x, y: s.y, z: s.z, heading: Math.PI };
  }

  /**
   * Nächster freier Punkt um d (x, y, z): erst auf ähnlicher Höhe (Brücke, Galerie), sonst unten am
   * Boden – z. B. nach einem Sturz vom Dach oder einem Crash in der Luft. Nicht in Gebäuden (sonst
   * womöglich im geschlossenen Hangar eingesperrt). exact: zuerst genau den Punkt selbst probieren.
   * Blick zum Punkt hin. null, wenn auch im weiten Umkreis nichts frei ist.
   */
  spotAround(d, free, exact) {
    const W = this.world;
    const ground = W.groundHeightAt(d.x, d.z, -Infinity);
    const radii = exact ? [0, 2.5, 4.5, 7, 11, 16, 22, 30, 40, 55, 75, 100, 140] : [7, 11, 16, 22, 30, 40, 55, 75, 100, 140];
    for (const sameLevel of [true, false]) {
      for (const r of radii) {
        if (sameLevel && r > 40) break;
        const n = r === 0 ? 1 : r > 40 ? 24 : r < 6 ? 8 : 16;
        for (let k = 0; k < n; k++) {
          const a = (k / n) * Math.PI * 2 + r;
          const x = d.x + Math.cos(a) * r;
          const z = d.z + Math.sin(a) * r;
          const g = free(x, z, sameLevel ? d.y : Math.min(d.y, (Number.isFinite(ground) ? ground : d.y) + 2));
          if (g === null || (W.interiorAt && W.interiorAt(x, z, g + 0.5))) continue;
          const heading = r === 0 ? Math.PI : Math.atan2(d.x - x, d.z - z);
          if (sameLevel ? Math.abs(g - d.y) < 6 : g < d.y + 3) return { x, y: g, z, heading };
        }
      }
    }
    return null;
  }

  /** Spielstart: Figur an den Spawnpunkt stellen (Skidorf, solange keiner gesetzt ist). */
  placeAtSpawn() {
    const spot = this.findSpawn('spawn');
    const p = this.player;
    p.position.set(spot.x, this.world.groundHeightAt(spot.x, spot.z, spot.y + 2), spot.z);
    p.heading = spot.heading;
    p.object.rotation.set(0, spot.heading, 0);
    p.velocity.set(0, 0, 0);
    p.onGround = true;
    this.tpCam.yaw = spot.heading + Math.PI;
    this.tpCam.pitch = 0.28;
    this.tpCam.initialized = false;
    return spot;
  }

  // ---------------------------------------------------------------- pro Bild

  /** realDt: echte Zeit (für Anzeigen), dt: Spielzeit (Zeitlupe beim Tod) */
  update(dt, realDt) {
    const p = this.player;
    // Körper (fliegt, liegt, steht auf)
    const obj = p.object;
    if (obj.userData.rd) {
      const rd = obj.userData.rd;
      if (rd.hitCool > 0) rd.hitCool -= dt;
      if (this.dead) rd.dead = true;
      const phase = Rag.step(obj, p.rig, dt, this.world, rd.lieFor ?? 1.6);
      if (phase === 'done') {
        p.heading = obj.rotation.y;
        obj.rotation.set(0, p.heading, 0);
        p.velocity.set(0, 0, 0);
        p.onGround = true;
      }
    }

    if (this.dead) {
      this.deathT += realDt;
      // Zeitlupe, dann normal weiter
      this.timeScale = this.deathT < 0.25 ? 1 - this.deathT * 3 : Math.min(1, 0.25 + Math.max(0, this.deathT - 2.2) * 0.5);
      if (this.deathT > 1.6 && this.el.death.classList.contains('hidden')) this.showDeathScreen();
      if (this.deathT > 1.6) {
        this.autoT -= realDt;
        const label = { city: 'Stadt', near: this.planeDeath ? 'Flughafen' : 'Unfallort', spawn: this.spawnPoint?.point.name || 'Spawnpunkt' }[this.settings.get('respawn')] || 'Stadt';
        this.el.auto.textContent = `Automatisch in ${Math.max(0, Math.ceil(this.autoT))} s · ${label}`;
        if (this.autoT <= 0) this.respawn();
      }
    } else {
      this.sinceHurt += dt;
      if (this.sinceHurt > REGEN_DELAY && this.hp < 100) this.hp = Math.min(100, this.hp + REGEN_RATE * dt);
      if (this.hp >= 25 && this.el.vignette.style.opacity === '0.35') this.el.vignette.style.opacity = '0';
    }

    // im brennenden Auto: Hitze, Warnung
    const car = this.carCtl.driving ? this.carCtl.car : null;
    const D = car?.dmg;
    let warn = '';
    if (car && D && D.fire > 0 && !this.dead) {
      // Hitze wird mit der Zeit schlimmer
      this.hurt((1.2 + Math.min(1, D.fire / 15) * 2.3) * dt, 'explosion', 'Im brennenden Auto geblieben');
      warn = 'Auto brennt! Schnell aussteigen';
    }
    if (warn !== this.warnText) {
      this.warnText = warn;
      this.el.warn.textContent = warn;
      this.el.warn.classList.toggle('hidden', !warn);
    }

    // Reparatur: in der Werkstatt / an der Tankstelle kurz stehen bleiben
    let toast = '';
    if (car && D && !D.dead && !this.dead) {
      const zone = this.zones.find((z) => z.inside(car.x, car.z));
      if (zone) {
        if (Math.abs(car.speed) < 0.6) {
          this.repairT += dt;
          const pct = Math.min(100, (this.repairT / REPAIR_TIME) * 100);
          toast = `<span class="ring" style="--p:${pct.toFixed(0)}"></span>${zone.name}: Reparatur …`;
          if (this.repairT >= REPAIR_TIME) {
            this.traffic.damage.repair(car);
            this.repairT = 0;
            this.flash(`✓ Auto repariert`);
          }
        } else {
          this.repairT = 0;
          toast = `${zone.name}: anhalten zum Reparieren`;
        }
      } else this.repairT = 0;
    } else this.repairT = 0;
    if (this.toastT > 0) {
      this.toastT -= realDt;
      toast = this.toastMsg;
    }
    if (toast !== this.toastShown) {
      this.toastShown = toast;
      this.el.toast.innerHTML = toast;
      this.el.toast.classList.toggle('hidden', !toast);
    }

    this.updateBars(car);
  }

  flash(msg, time = 2.2) {
    this.toastMsg = msg;
    this.toastT = time;
  }

  updateBars(car) {
    const h = Math.round(this.hp);
    if (h !== this.shownHp) {
      this.shownHp = h;
      this.el.healthFill.style.transform = `scaleX(${h / 100})`;
      this.el.healthLag.style.transform = `scaleX(${h / 100})`;
      this.el.health.classList.toggle('low', h < 25 && h > 0);
    }
    const D = car?.dmg;
    const ch = car ? Math.round(D ? D.hp : 100) : -1;
    const fire = !!(D && D.fire > 0);
    if (ch !== this.shownCar || fire !== this.shownFire) {
      this.shownCar = ch;
      this.shownFire = fire;
      this.el.car.classList.toggle('hidden', ch < 0);
      if (ch >= 0) {
        this.el.carFill.style.transform = `scaleX(${Math.max(0.02, ch / 100)})`;
        this.el.carLag.style.transform = `scaleX(${Math.max(0.02, ch / 100)})`;
        this.el.car.classList.toggle('low', ch < 25 && !fire);
        this.el.car.classList.toggle('fire', fire);
      }
    }
  }
}
