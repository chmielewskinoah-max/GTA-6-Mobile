import * as THREE from 'three';
import { SPEED_DISPLAY, ANZEIGE, ACCEL_SCALE, BRAKE_GAIN } from './traffic.js';
import { EngineSim } from './engine.js';
import { Exhaust, RevDemo } from './exhaust.js';

// Auto übernehmen und fahren:
//  - parkendes, abgeschlossenes Auto: Scheibe einschlagen -> einsteigen
//  - Auto mit Fahrer (steht oder fährt langsam): Fahrer rausziehen -> einsteigen
//  - offenes, leeres Auto: direkt einsteigen
//  - eigenes Auto (gekauft, garage.js): wird beim Herangehen entriegelt – einfach einsteigen
// Im Auto: links Gas & Bremse (Bremse im Stand = rückwärts), rechts Pfeile zum Lenken.

const WALK_TO_DOOR = 0.35;
const SMASH_TIME = 1.05;
const SMASH_HIT = 0.72;
const PULL_TIME = 1.35;
const PULL_YANK = 0.85;
const ENTER_TIME = 0.5;
const EXIT_TIME = 0.35;

const SHARD_COUNT = 48;
// Launch Control
const LC_ARM_KMH = 4;      // nur im Stand (bzw. ganz langsam) scharf schalten
const LC_READY = 0.3;      // so lange (s) muss der Motor am Begrenzer hängen, dann ist der Start bereit
const LC_FADE = [150, 210]; // Boost voll bis ..., ausgeblendet bei ... km/h
const LC_JOLT = 0.45;     // so lange (s) gibt es beim Loslassen einen extra Ruck
const MOTOR_DEFAULT = { cyl: 8, idle: 900, red: 7500, launch: 4000, gears: 7, sub: 0.3, rasp: 0.5, bright: 1 };
const _probe = new THREE.Vector3();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** Glassplitter, die beim Einschlagen der Scheibe herausfliegen. */
class Shards {
  constructor(scene, world) {
    this.world = world;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0.06, 0.01, 0.02, 0.02, 0.0, 0.07], 3));
    g.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({
      color: 0xcfe3ee, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.85, side: THREE.DoubleSide,
    });
    this.mesh = new THREE.InstancedMesh(g, mat, SHARD_COUNT);
    this.mesh.frustumCulled = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.parts = [];
    const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < SHARD_COUNT; i++) {
      this.parts.push({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), rest: false, s: 1 });
      this.mesh.setMatrixAt(i, hidden);
    }
    this.next = 0;
    this.hidden = hidden;
    this.m = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.sv = new THREE.Vector3();
    scene.add(this.mesh);
  }

  /** @param out Richtung aus dem Fenster heraus (Einheitsvektor in xz) */
  burst(x, y, z, outX, outZ, n = 26) {
    for (let k = 0; k < n; k++) {
      const s = this.parts[this.next];
      this.next = (this.next + 1) % SHARD_COUNT;
      s.life = 20;
      s.rest = false;
      this.mesh.visible = true;
      s.s = 0.6 + Math.random() * 1.2;
      s.p.set(x + (Math.random() - 0.5) * 0.5, y + (Math.random() - 0.5) * 0.3, z + (Math.random() - 0.5) * 0.5);
      // teils nach außen, teils ins Auto – vor allem nach unten
      const out = Math.random() < 0.55 ? 1 : -0.6;
      const sp = 1 + Math.random() * 2.2;
      s.v.set(outX * sp * out + (Math.random() - 0.5) * 1.5, Math.random() * 1.6, outZ * sp * out + (Math.random() - 0.5) * 1.5);
      s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      s.w.set((Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20, (Math.random() - 0.5) * 20);
    }
  }

  update(dt) {
    let dirty = false;
    this.parts.forEach((s, i) => {
      if (s.life <= 0) return;
      s.life -= dt;
      dirty = true;
      if (s.life <= 0) { this.mesh.setMatrixAt(i, this.hidden); return; }
      if (!s.rest) {
        s.v.y -= 9.8 * dt;
        s.p.addScaledVector(s.v, dt);
        s.r.x += s.w.x * dt;
        s.r.y += s.w.y * dt;
        s.r.z += s.w.z * dt;
        const g = this.world.groundHeightAt(s.p.x, s.p.z, s.p.y + 0.3) + 0.01;
        if (s.p.y <= g) {
          s.p.y = g;
          s.rest = true;
          s.r.x = -Math.PI / 2 + (Math.random() - 0.5) * 0.2; // flach liegen
          s.r.z = 0;
        }
      }
      this.q.setFromEuler(s.r);
      this.m.compose(s.p, this.q, this.sv.setScalar(s.s));
      this.mesh.setMatrixAt(i, this.m);
    });
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
    else this.mesh.visible = false; // keine Splitter unterwegs: nicht zeichnen
  }
}

/** Beschriftung der Kontext-Aktion an einem Auto (kurz: für die kleinen Buttons). */
function actionLabel(car, short = false) {
  if (car.driver) return 'Rausziehen';
  if (car.personal) return 'Einsteigen'; // eigenes Auto: kein Einbrechen nötig
  if (car.locked) return short ? 'Einschlagen' : 'Scheibe einschlagen';
  return 'Einsteigen';
}

/** Eingaben während der automatischen Werkstatt-Ein-/Ausfahrt: nichts gedrückt. */
const AUTO_INPUT = Object.freeze({
  gas: false, brake: false, handbrake: false, launch: false, steer: 0, steerAxis: null, throttleAxis: null,
  moveX: 0, moveY: 0, lookX: 0, lookY: 0, jump: false, sprint: false, zoom: 1,
});

const SKI_IDLE = Object.freeze({ steer: 0, brake: false, tuck: false, jump: false });

// oben aus Sessel- und Schlepplift mit Ski: so schnell gleitet man los (m/s)
const LIFT_SKI_V0 = 4.5;

export class CarController {
  constructor({ scene, world, player, traffic, npcs, tpCam, controls }) {
    this.world = world;
    this.controls = controls;
    this.steerAxis = 0;
    this.player = player;
    this.traffic = traffic;
    this.npcs = npcs;
    this.tpCam = tpCam;
    this.shards = new Shards(scene, world);

    this.state = 'foot';     // foot | action | drive
    this.auto = null;        // Werkstatt: fährt das Auto statt der Fahrphysik (workshop.js)
    this.action = null;      // { kind, car, t, ... }
    this.car = null;         // gefahrenes Auto
    this.candidate = null;   // Auto an der Tür, für den Button
    this.pressed = false;

    this.btn = document.getElementById('btn-action');
    this.btnLabel = this.btn.querySelector('span');
    this.speedo = document.getElementById('speedo');
    this.carName = document.getElementById('car-name');
    // Drehzahl/Gang (Anzeige + Sound), Launch Control
    this.engine = new EngineSim();
    this.exhaust = new Exhaust(traffic); // Pops & Bangs, Auspuffflammen
    this.demo = null;        // Werkstatt: Probehören läuft
    this.audio = null;       // Motorsound (wird von main.js gesetzt)
    this.gearEl = document.getElementById('gear');
    this.revFill = document.getElementById('rev-fill');
    this.lcBtn = document.getElementById('btn-launch');
    this.lcTitle = this.lcBtn.querySelector('b');
    this.lcSub = this.lcBtn.querySelector('small');
    this.lc = { state: 'off', rev: 0, t: 0 }; // off | armed (steht auf der Bremse) | go (Start läuft)
    this.kick = 0;           // 0..1: Kamera-Kick beim Launch (main.js weitet das Sichtfeld)
    this.aF = 0;             // geglättete Längsbeschleunigung (für die Karosserieneigung)
    this.ui = {};
    this.carNameTimer = 0;
    this.btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.pressed = true;
      this.btn.classList.add('pressed');
    });
    const release = () => this.btn.classList.remove('pressed');
    this.btn.addEventListener('pointerup', release);
    this.btn.addEventListener('pointercancel', release);
    this.btn.addEventListener('pointerleave', release);
    window.addEventListener('keydown', (e) => {
      if (e.code === 'KeyE' || e.code === 'KeyF') this.pressed = true;
    });
    // zwischen zwei Autos: zwei kleine Buttons (links / rechts)
    this.pairEl = document.getElementById('enter-pair');
    this.pairBtns = [...this.pairEl.querySelectorAll('.btn-enter')];
    this.pairLabels = this.pairBtns.map((b) => b.querySelector('span'));
    this.pairKey = '';
    this.pick = -1;
    this.pairBtns.forEach((b, i) => {
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.pick = i;
        b.classList.add('pressed');
      });
      const rel = () => b.classList.remove('pressed');
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(ev, rel);
    });
    // Lift: Tempo-Stufe und Überspringen (liftride.js)
    this.liftFade = document.getElementById('lift-fade');
    this.liftSpeedBtn = document.getElementById('btn-lspeed');
    this.liftMulEl = this.liftSpeedBtn.querySelector('.lift-mul');
    this.liftCtl = false;
    const liftTap = (btn, fn) => btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.state !== 'lift') return;
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 140);
      fn();
    });
    liftTap(this.liftSpeedBtn, () => this.liftSpeed());
    liftTap(document.getElementById('btn-lskip'), () => this.fahrt.skip());
    liftTap(document.getElementById('btn-lcam'), () => this.fahrt.ansicht?.());
    liftTap(document.getElementById('btn-lplus'), () => this.fahrt.plus?.());
    window.addEventListener('keydown', (e) => {
      if (this.state !== 'lift' || e.repeat) return;
      if (e.code === 'KeyT') this.liftSpeed();
      if (e.code === 'KeyN') this.fahrt.skip();
      if (e.code === 'KeyC') this.fahrt.ansicht?.();
      if (e.code === 'KeyF') this.fahrt.plus?.();
    });
    this.label = '';
    this.tmp = { x: 0, z: 0 };
    this.hitNpc = null; // (npc, car, speed) – setzt main.js (Schaden, Ragdoll)
    this.onInteract = null; // (id) – Aktionspunkte in Gebäuden (Essen bestellen …), setzt main.js
    this.onPersonal = null; // (event, car) – eigenes Auto: 'unlock' beim Einsteigen, 'exit' beim Aussteigen (garage.js)
    // Sonderfahrzeuge (Schneemobil, Pistenraupe – rides.js): Zustand 'ride'
    this.rides = null;       // setzt main.js
    this.ride = null;        // gerade gefahrenes Sonderfahrzeug
    this.rideScheme = 'buttons'; // Einstellung: 'buttons' (Joystick lenkt, Tasten Gas/Bremse) | 'joystick'
    this.onRideImpact = null;    // (Aufprall m/s, Fahrzeug) – Schaden am Spieler (survival.js)
    // Lifte (liftride.js): Zustand 'lift' – mitfahren ohne Steuerung, Aussteigen automatisch
    this.lifts = null;           // setzt main.js
    this.rad = null;             // Riesenrad (radfahrt.js), gleiche Schnittstelle
    this.fernrohr = null;        // Fernrohre auf der Seebrücke (fernrohr.js), ebenso
    this.fahrt = null;           // womit man gerade fährt: lifts, rad oder fernrohr
    // Flugzeuge (planes.js): Zustand 'fly'
    this.planes = null;          // setzt main.js
    this.plane = null;           // gerade geflogenes Flugzeug
    this.flight = null;          // FlightUI (Gas-Schieber, Tasten, HUD)
    this.planeCam = null;        // Verfolger-/Cockpitkamera
    this.boarding = null;        // Ein-/Aussteigen mit Treppe (boarding.js), Zustand 'board'
    this.onPlaneEvent = null;    // (Ereignis, Flugzeug) – Landung/Absturz (survival.js)
    this.planeWarn = null;       // (Flugzeug) → Warntext (z. B. Kartenrand), setzt main.js
    // Skifahren (skiing.js): Zustand 'ski'
    this.skiing = null;          // setzt main.js
    this.skiInput = null;        // (input) → { steer, brake, tuck, jump } – Ski-Steuerung (setzt main.js)
  }

  get driving() {
    return this.state === 'drive';
  }

  /** Punkt, dem die Kamera folgt. */
  get focus() {
    return this.player.position;
  }

  // ---------- UI ----------

  /** Zwei kleine Buttons für das linke und rechte Auto (oder ausblenden mit null). */
  setPair(a, b) {
    const la = a ? actionLabel(a.car, true) : '';
    const lb = b ? actionLabel(b.car, true) : '';
    const key = a ? `${la}|${lb}` : '';
    if (key === this.pairKey) return;
    this.pairKey = key;
    if (!a) {
      this.pairEl.classList.add('hidden');
      return;
    }
    this.pairLabels[0].textContent = la;
    this.pairLabels[1].textContent = lb;
    this.pairEl.classList.remove('hidden');
  }

  /** use = Aktion in einem Gebäude (anderes Symbol als Einsteigen). */
  setButton(label, use = false) {
    if (label === this.label && use === this.useIcon) return;
    this.label = label;
    this.useIcon = use;
    this.btn.classList.toggle('use', use);
    if (label) {
      this.btnLabel.textContent = label;
      this.btn.classList.remove('hidden');
    } else {
      this.btn.classList.add('hidden');
    }
  }

  // ---------- Haupt-Update ----------

  /**
   * Läuft nach player.update (zu Fuß) bzw. statt dessen (Aktion, Fahren).
   */
  update(dt, input) {
    const pressed = this.pressed && !this.frozen;
    this.pressed = false;
    const pick = this.frozen ? -1 : this.pick;
    this.pick = -1;
    if (this.state !== 'foot' || this.frozen) this.setPair(null);
    if (this.frozen) {
      // tot: keine Aktionen; ein gefahrenes Auto rollt ohne Eingaben aus
      this.setButton('');
      if (this.state === 'drive') this.updateDrive(dt, input);
      else if (this.state === 'ride') this.updateRide(dt, { moveX: 0, moveY: 0, gas: false, brake: false });
      else if (this.state === 'ski') this.updateSki(dt, null);
      this.shards.update(dt);
      return;
    }

    if (this.state === 'foot' && (this.player.ladder || this.player.hoch)) { // auf der Leiter gibt es nur hoch, runter und springen
      this.setPair(null);
      this.setButton('');
      this.shards.update(dt);
      return;
    }
    if (this.state === 'foot') {
      // Lift-Einstieg (dreht nebenbei die Drehkreuze) – hat im Einstiegsbereich Vorrang
      const lift = (this.lifts ? this.lifts.near(this.player.position, this.player.onGround) : null) || this.rad?.near(this.player.position, this.player.onGround);
      if (lift) {
        this.setPair(null);
        this.setButton('Einsteigen');
        if (pressed || pick >= 0) { if (lift.rad) this.enterRad(lift); else this.enterLift(lift, this.skiCarry?.() || null, false); }
        this.shards.update(dt);
        return;
      }
      // Fahrer- oder Beifahrertür; stehen zwei Autos in Reichweite, gibt es je einen Button
      const near = this.player.onGround ? this.traffic.doorsNear(this.player.position) : [];
      this.candidate = near.length ? near[0].car : null;
      if (near.length >= 2) {
        this.setButton('');
        // links / rechts aus Sicht der Kamera
        const { rx, rz } = this.tpCam.basis();
        const p = this.player.position;
        const lat = (e) => (e.car.x - p.x) * rx + (e.car.z - p.z) * rz;
        const [l, r] = lat(near[0]) <= lat(near[1]) ? [near[0], near[1]] : [near[1], near[0]];
        this.setPair(l, r);
        const sel = pick === 0 ? l : pick === 1 ? r : pressed ? near[0] : null;
        if (sel) this.startAction(sel.car, sel.side);
      } else {
        this.setPair(null);
        let e = near[0];
        // Aktionspunkt in einem Gebäude (Theke, Café, Verkaufstisch …) – gilt, wenn er näher ist als
        // die nächste Autotür (z. B. Verkaufstisch neben einem ausgestellten Auto)
        const pp = this.player.position;
        const it = this.player.onGround && this.world.interactAt ? this.world.interactAt(pp) : null;
        if (it && e && Math.hypot(pp.x - it.x, pp.z - it.z) < e.d) e = null;
        // Schneemobil / Pistenraupe / Flugzeug in Reichweite (und näher als Autotür bzw. Aktionspunkt)
        let rn = this.rides && this.player.onGround ? this.rides.near(pp) : null;
        const pn = this.planes && this.player.onGround ? this.planes.near(pp) : null;
        if (pn && (!rn || pn.d < rn.d)) rn = pn;
        if (rn && (!e || rn.d < e.d) && !(it && Math.hypot(pp.x - it.x, pp.z - it.z) < rn.d)) {
          this.setButton('Einsteigen');
          if (pressed || pick >= 0) {
            if (rn.plane) this.boarding.enter(rn.plane);
            else this.enterRide(rn.ride);
          }
        } else if (!e && !it && this.player.onGround && !this.player.swimming && this.world.ladders?.top(pp)) {
          this.setButton('Leiter', true);
          if (pressed || pick >= 0) this.player.grab(this.world.ladders.top(pp), true);
        } else {
          this.setButton(e ? actionLabel(e.car) : it ? it.label : '', !e && !!it);
          if ((pressed || pick >= 0) && e) this.startAction(e.car, e.side);
          else if (pressed && it && this.onInteract) this.onInteract(it.id, it);
        }
      }
    } else if (this.state === 'ride') {
      this.setButton('Aussteigen');
      this.updateRide(dt, input);
      if (pressed) this.exitRide();
    } else if (this.state === 'ski') {
      // im Einstieg eines Lifts: einsteigen (Sessel und Schlepplift mit Ski, Gondel: Ski ab)
      const K = this.skiing.skier;
      const lift = this.lifts && K.speed < 4 ? this.lifts.near(this.player.position, !K.air) : null;
      if (lift) {
        this.setButton('Einsteigen');
        if (pressed) {
          const model = this.skiing.model;
          const keep = lift.L.T.key !== 'gondola';
          this.exitSki();
          this.enterLift(lift, model, keep);
          this.shards.update(dt);
          return;
        }
        this.updateSki(dt, input);
        this.shards.update(dt);
        return;
      }
      // langsam: kleiner Button zum Abschnallen (oder E) – nicht im Einstieg eines Lifts (dort wartet man auf den nächsten Sessel)
      const slow = this.skiing.canUnstrap() && !(this.lifts && K.speed < 4 && this.lifts.inBoarding(this.player.position));
      this.setButton(slow ? 'Ski ab' : '', true);
      if (pressed && slow) this.exitSki();
      else this.updateSki(dt, input);
    } else if (this.state === 'fly') {
      // Aussteigen nur am Boden im Stillstand
      const can = this.plane.canExit;
      this.setButton(can ? 'Aussteigen' : '');
      this.updateFly(dt, input);
      if (pressed && can && this.state === 'fly') this.boarding.exit(this.plane);
    } else if (this.state === 'board') {
      // Animation am Flugzeug (boarding.js) – der Knopf überspringt sie
      this.setButton(this.boarding.fader.active ? '' : 'Überspringen', true);
      this.boarding.update(dt, pressed && !this.boarding.fader.active);
    } else if (this.state === 'lift') {
      // kein Aussteigen während der Fahrt
      this.setButton(this.fahrt.aktion || '', this.fahrt !== this.lifts);
      if (this.fahrt.update(dt, this.player, pressed)) this.exitLift();
      else this.updateLiftUi();
    } else if (this.state === 'action') {
      this.setButton('');
      this.updateAction(dt);
    } else if (this.state === 'drive') {
      // in der Werkstatt (Ein-/Ausfahrt, Menü) kein Aussteigen
      this.setButton(this.auto ? '' : 'Aussteigen');
      this.updateDrive(dt, input);
      if (pressed && !this.auto) this.startExit();
    }
    this.shards.update(dt);
  }

  // ---------- Einbrechen / Rausziehen / Einsteigen ----------

  /** side: 1 = Fahrertür, -1 = Beifahrertür (man rutscht dann über den Beifahrersitz hinüber). */
  startAction(car, side = 1) {
    const kind = car.driver ? 'pull' : car.locked && !car.personal ? 'smash' : 'enter';
    if (car.personal) this.onPersonal?.('unlock', car); // Funkschlüssel: blinkt, piept, Tür offen
    this.traffic.takeOver(car); // Auto bleibt stehen, KI aus
    const door = this.traffic.doorPoint(car, { x: 0, z: 0 }, side);
    this.action = {
      kind,
      car,
      side,
      t: 0,
      fromX: this.player.position.x,
      fromZ: this.player.position.z,
      door,
      // zur Tür schauen (das Auto liegt auf der Seite der Tür in lokaler -side·X-Richtung)
      face: Math.atan2(-side * Math.cos(car.heading), side * Math.sin(car.heading)),
      done: false,
    };
    this.state = 'action';
    this.player.velocity.set(0, 0, 0);
  }

  updateAction(dt) {
    const a = this.action;
    const p = this.player;
    const rig = p.rig;
    a.t += dt;

    // zur Tür gehen und hindrehen
    if (a.kind !== 'exit') {
      const k = Math.min(1, a.t / WALK_TO_DOOR);
      const e = k * k * (3 - 2 * k);
      p.position.x = a.fromX + (a.door.x - a.fromX) * e;
      p.position.z = a.fromZ + (a.door.z - a.fromZ) * e;
      p.position.y = this.world.groundHeightAt(p.position.x, p.position.z, p.position.y + 1);
      let d = a.face - p.heading;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      p.heading += d * Math.min(1, dt * 14);
      p.object.rotation.y = p.heading;
    }
    p.animate(dt, a.t < WALK_TO_DOOR ? 3 : 0);

    if (a.kind === 'smash') {
      const t = a.t - WALK_TO_DOOR;
      if (t > 0) {
        // Ausholen, dann mit dem Ellbogen/Faust gegen die Scheibe
        const wind = Math.min(1, t / (SMASH_HIT - WALK_TO_DOOR));
        const strike = t > SMASH_HIT - WALK_TO_DOOR ? Math.min(1, (t - (SMASH_HIT - WALK_TO_DOOR)) / 0.1) : 0;
        rig.armR.shoulder.rotation.x = -0.4 - wind * 0.5 - strike * 0.9;
        rig.armR.shoulder.rotation.z = -0.25 - wind * 0.3 + strike * 0.3;
        rig.armR.elbow.rotation.x = -2.1 + strike * 1.8;
        rig.upper.rotation.y = wind * 0.45 - strike * 0.8;
      }
      if (!a.done && a.t >= SMASH_HIT) {
        a.done = true;
        this.smashWindow(a.car, a.side);
      }
      if (a.t >= SMASH_TIME) this.beginEnter(a.car);
    } else if (a.kind === 'pull') {
      const t = a.t - WALK_TO_DOOR;
      if (t > 0) {
        const reach = Math.min(1, t / 0.3);
        const yank = a.t > PULL_YANK ? Math.min(1, (a.t - PULL_YANK) / 0.2) : 0;
        for (const arm of [rig.armL, rig.armR]) {
          arm.shoulder.rotation.x = -1.35 * reach + yank * 0.9;
          arm.elbow.rotation.x = -0.35 - yank * 1.1;
        }
        rig.upper.rotation.x = 0.15 * reach - yank * 0.35;
      }
      if (!a.done && a.t >= PULL_YANK) {
        a.done = true;
        this.pullDriver(a.car, a.side);
      }
      if (a.t >= PULL_TIME) this.beginEnter(a.car);
    } else if (a.kind === 'enter') {
      if (a.t >= WALK_TO_DOOR) this.beginEnter(a.car);
    } else if (a.kind === 'climb') {
      // in den Sitz rutschen
      const k = Math.min(1, a.t / ENTER_TIME);
      const t = this.traffic.types[a.car.type];
      const seat = this.traffic.toWorld(a.car, t.seat.x, t.seat.z, this.tmp);
      p.position.x = a.door.x + (seat.x - a.door.x) * k;
      p.position.z = a.door.z + (seat.z - a.door.z) * k;
      rig.legL.thigh.rotation.x = -1.2 * k;
      rig.legR.thigh.rotation.x = -1.2 * k;
      rig.legL.knee.rotation.x = 1.3 * k;
      rig.legR.knee.rotation.x = 1.3 * k;
      if (k >= 1) this.startDrive(a.car);
    } else if (a.kind === 'exit') {
      const k = Math.min(1, a.t / EXIT_TIME);
      p.object.visible = true;
      p.position.x = a.seat.x + (a.door.x - a.seat.x) * k;
      p.position.z = a.seat.z + (a.door.z - a.seat.z) * k;
      p.position.y = this.standY(p.position.x, p.position.z, p.position.y + 1, a.car);
      if (k >= 1) {
        this.world.resolveCollisions(p.position, 0.35, 1.95);
        this.traffic.collidePlayer(p.position);
        this.state = 'foot';
        this.action = null;
      }
    }
  }

  beginEnter(car) {
    const a = this.action;
    a.kind = 'climb';
    a.t = 0;
    a.door = { x: this.player.position.x, z: this.player.position.z };
    car.locked = false;
  }

  smashWindow(car, side = 1) {
    const t = this.traffic.types[car.type];
    const w = this.traffic.toWorld(car, side * t.windowPos.x, t.windowPos.z, { x: 0, z: 0 });
    // Fensterseite zeigt in lokale ±X-Richtung
    const outX = side * Math.cos(car.heading);
    const outZ = -side * Math.sin(car.heading);
    this.shards.burst(w.x, (car.y || 0) + t.windowPos.y, w.z, outX, outZ);
    car.locked = false;
    car.broken = true;
  }

  pullDriver(car, side = 1) {
    car.driver = false;
    this.traffic.writeMatrices(car);
    const t = this.traffic.types[car.type];
    if (side > 0) {
      // Fahrer landet neben dem Spieler auf dem Boden
      const out = this.traffic.toWorld(car, t.door.x + 0.9, t.door.z - 0.6, { x: 0, z: 0 });
      const npc = this.npcs.spawnAt(out.x, out.z, car.heading, (car.y || 0) + 1);
      this.npcs.knock(npc, this.player.position.x, this.player.position.z, 4);
    } else {
      // von der Beifahrerseite: der Fahrer wird zur eigenen Tür hinausgestoßen
      const out = this.traffic.toWorld(car, t.door.x + 0.3, t.door.z, { x: 0, z: 0 });
      const npc = this.npcs.spawnAt(out.x, out.z, car.heading, (car.y || 0) + 1);
      this.npcs.knock(npc, car.x, car.z, 3.5);
    }
  }

  // ---------- Fahren ----------

  startDrive(car) {
    this.state = 'drive';
    this.action = null;
    this.car = car;
    this.traffic.setPlayerCar(car);
    this.player.object.visible = false;
    this.tpCam.setMode('car');
    document.body.classList.add('in-car');
    this.controls.setDriveMode(true);
    this.steerAxis = 0;
    this.speedo.classList.remove('hidden');
    // Modellname kurz einblenden
    const t = this.traffic.types[car.type];
    this.startEngine();
    this.lc.state = 'off';
    this.kick = 0;
    this.aF = 0;
    this.ui = {};
    this.carName.innerHTML = '';
    const brand = document.createElement('small');
    brand.textContent = car.personal ? `${t.brand} · Dein Fahrzeug` : t.brand;
    const model = document.createElement('b');
    model.textContent = t.model;
    this.carName.append(brand, model);
    this.carName.classList.remove('hidden', 'fade');
    clearTimeout(this.carNameTimer);
    this.carNameTimer = setTimeout(() => {
      this.carName.classList.add('fade');
      this.carNameTimer = setTimeout(() => this.carName.classList.add('hidden'), 600);
    }, 2400);
  }

  /** Tiefes Wasser (Fluss, Hafen, Meer): das Auto säuft ab, die Figur taucht auf und schwimmt. */
  sink(dt) {
    const c = this.car;
    const W = this.world;
    const deep = W.waterDepthAt ? W.waterDepthAt(c.x, c.z, (c.y || 0) + 0.5) : 0;
    if (deep < 1.1 || (c.y || 0) > W.waterLevelAt(c.x, c.z) - 0.7) { this.wetT = 0; return false; }
    if (!this.wetT) this.onSplash?.(c.x, W.waterLevelAt(c.x, c.z), c.z, 2.2);
    this.wetT = (this.wetT || 0) + dt;
    if (this.wetT < 0.7) return false;
    this.wetT = 0;
    const wl = W.waterLevelAt(c.x, c.z);
    this.traffic.damage.drown(c);
    this.forceExit(true);
    const P = this.player;
    P.position.set(c.x, wl - 1.6, c.z);
    P.velocity.set(0, 1.5, 0);
    P.onGround = false;
    this.onDrown?.(c);
    return true;
  }

  updateDrive(dt, input) {
    // Werkstatt (workshop.js): das Auto fährt von selbst hinein/hinaus – keine Eingaben
    const auto = this.auto;
    if (auto) input = AUTO_INPUT;
    if (!this.car.indoor && this.sink(dt)) return;
    const c = this.car;
    const t = this.traffic.types[c.type];
    const dead = !!(c.dmg && c.dmg.dead);
    // Pedale: Gas / Bremse (steht das Auto, fährt Bremse rückwärts)
    let throttle = (input.gas ? 1 : 0) - (input.brake ? 1 : 0);
    if (input.throttleAxis !== null && !throttle) throttle = input.throttleAxis;
    const gasIn = input.gas ? 1 : Math.max(0, input.throttleAxis || 0);

    // --- Launch Control: LAUNCH halten (oder Bremse + Gas) im Stand = Auto steht auf der Bremse,
    //     Gas dreht den Motor an den Launch-Begrenzer. Loslassen mit Gas = Start mit etwas mehr Vortrieb.
    const lc = this.lc;
    const kmh0 = Math.hypot(c.speed, c.slip || 0) * 3.6 * SPEED_DISPLAY;
    const lcHold = !!input.launch || (input.gas && input.brake);
    if (lc.state !== 'armed' && lcHold && !t.ohneLaunch && !dead && !c.air && kmh0 < LC_ARM_KMH && !input.handbrake) {
      lc.state = 'armed';
      lc.rev = 0;
    }
    if (lc.state === 'armed') {
      if (dead || c.air || input.handbrake || kmh0 > 8) lc.state = 'off';
      else if (!lcHold) {
        if (gasIn > 0.6 && lc.rev >= LC_READY) {
          lc.state = 'go';
          lc.t = 0;
          c.lspin = 1;
          this.kick = 1;
          this.traffic.fx?.shake(0.3); // kurzer Ruck durchs Bild
        } else lc.state = 'off';
      } else {
        lc.rev = gasIn > 0.6 ? lc.rev + dt : 0;
        throttle = 0;
      }
    }
    if (lc.state === 'go') {
      lc.t += dt;
      const fade = THREE.MathUtils.clamp((LC_FADE[1] - kmh0) / (LC_FADE[1] - LC_FADE[0]), 0, 1);
      // Gas weg, Bremse, Unfall oder schnell genug: Boost vorbei
      if (gasIn < 0.5 || input.brake || input.handbrake || dead || lc.t > 6 || fade <= 0 || (lc.t > 0.6 && kmh0 < 3)) lc.state = 'off';
      // in den ersten Sekundenbruchteilen ein zusätzlicher Ruck (der Wagen wird regelrecht nach vorn geworfen)
      const jolt = Math.max(0, 1 - lc.t / LC_JOLT);
      c.launchK = lc.state === 'go' ? fade + 1.1 * jolt : 0;
    } else c.launchK = 0;
    c.hold = lc.state === 'armed';
    if (c.lspin > 0) c.lspin = c.lspin > 0.02 ? c.lspin * Math.exp(-dt * 1.6) : 0;
    this.kick *= Math.exp(-dt * 1.8);
    if (this.kick < 0.01) this.kick = 0;
    const sp0 = c.speed;

    // Lenkpfeile sind digital – daraus wird eine stufenlose Lenkung:
    // Antippen = sofort ein kleiner Einschlag (feine Korrektur),
    // Halten = Einschlag wächst gleichmäßig weiter, bei Tempo langsamer.
    // Loslassen = Lenkung kehrt zügig zur Mitte zurück.
    const speedFrac = Math.min(1, Math.abs(c.speed) / 25);
    if (input.steerAxis !== null && !input.steer) {
      // Schieberegler: Lenkung folgt dem Finger direkt (leicht geglättet)
      this.steerAxis += (input.steerAxis - this.steerAxis) * Math.min(1, dt * 14);
    } else if (input.steer) {
      if (Math.sign(this.steerAxis) !== input.steer) {
        // Richtungswechsel: nicht erst durch die Mitte „kriechen“
        this.steerAxis = input.steer * 0.22;
      }
      const rampTime = 0.28 + 0.27 * speedFrac; // Sekunden bis Volleinschlag
      this.steerAxis = THREE.MathUtils.clamp(this.steerAxis + (input.steer * dt) / rampTime, -1, 1);
    } else {
      const back = dt / 0.12;
      this.steerAxis = Math.abs(this.steerAxis) <= back ? 0 : this.steerAxis - Math.sign(this.steerAxis) * back;
    }
    // bei hohem Tempo in Teilschritten rechnen (sonst rutscht das Auto durch Wände)
    const steps = Math.min(6, Math.max(1, Math.ceil((Math.abs(c.speed) * dt) / 0.8)));
    if (auto) auto(dt);
    else if (this.halt?.(dt, gasIn)) c.braking = false; // auf dem Stellplatz (tiefgarage.js)
    else for (let i = 0; i < steps; i++) this.traffic.physics(c, dt / steps, throttle, this.steerAxis, false, input.handbrake);
    c.braking = auto ? !!c.autoBrake : (throttle < 0 && c.speed > 0.3) || (input.handbrake && Math.abs(c.speed) > 0.3) || c.hold;

    // Karosserie neigt sich mit der Längsbeschleunigung: Gas = Heck runter, Nase leicht hoch;
    // Bremsen = Nase taucht ein. Launch Control: schon im Stand hinten runter, beim Start noch mehr.
    const aLong = (c.speed - sp0) / Math.max(dt, 1e-3);
    this.aF += (THREE.MathUtils.clamp(aLong, -40, 40) - this.aF) * Math.min(1, dt * 8);
    let sqT = 0;
    if (!c.air && !dead) {
      const aRef = t.perf.aT / ACCEL_SCALE;
      sqT = this.aF > 0 ? Math.min(1.3, this.aF / aRef) * 0.016 : Math.max(-1.2, this.aF / (t.perf.brake * BRAKE_GAIN)) * 0.02;
      if (c.hold) sqT = gasIn > 0.6 ? 0.03 : 0.005;
      sqT += 0.028 * (c.lspin || 0);
      sqT *= t.handling.weich ? 2.3 : 1 + Math.max(0, (t.handling.roll - 0.004) * 90); // SUV federt weicher
    }
    const weich = t.handling.weich; // alte Federn: langsamer und mit Nachschwingen
    c.squatV = (c.squatV || 0) + ((sqT - (c.squat || 0)) * (weich ? 34 : 90) - (c.squatV || 0) * (weich ? 3.4 : 11)) * dt;
    c.squat = (c.squat || 0) + c.squatV * dt;
    if (!Number.isFinite(c.squat + c.squatV)) c.squat = c.squatV = 0;

    // Drehzahl / Gang / Motorsound
    const eng = this.engine;
    eng.update(dt, {
      kmh: c.speed * 3.6 * SPEED_DISPLAY,
      gas: auto ? c.autoGas || 0 : c.hold ? gasIn : Math.max(0, throttle),
      brake: auto ? (c.autoBrake ? 0.4 : 0) : input.brake ? 1 : input.throttleAxis < -0.05 ? -input.throttleAxis : 0,
      armed: c.hold,
      launch: lc.state === 'go',
      burn: c.burn || 0,
      air: !!c.air,
      dead,
      stutter: !!(c.dmg && c.dmg.cut > 0),
    });
    c.shiftK = eng.shiftK;
    // Hochschalten unter Last: Nase nickt kurz ein, dann schiebt das Heck wieder (Stärke je nach Getriebe)
    if (eng.shifted > 0 && eng.cut > 0 && !c.air) c.squatV -= eng.box.nod * (1 + 0.6 * (c.launchK || 0));
    if (!this.demo) {
      this.audio?.update(dt, eng, c.boost || 0);
      this.exhaust.update(dt, c, eng, c.personal && !auto ? c.pops || 0 : 0, this.audio);
    }
    if (this.demo) this.runDemo(dt);
    this.updateDriveUi(dead, kmh0, c);
    if (input.handbrake !== this.hbShown) {
      this.hbShown = input.handbrake;
      document.body.classList.toggle('hb-on', input.handbrake);
    }

    // Spielerposition = Auto (für Spawnen von Passanten/Verkehr, Schattenkamera usw.)
    const p = this.player;
    p.position.set(c.x, c.y || 0, c.z);
    p.heading = c.heading;

    // Passanten im Weg: anfahren (Ragdoll), überrollen oder zur Seite schubsen
    const sp = Math.hypot(c.speed, c.slip || 0);
    for (const npc of this.npcs.npcs) {
      const pos = npc.obj.position;
      const rd = npc.obj.userData.rd;
      const body = rd && rd.phase !== 'getup' ? rd.c : pos;
      if (Math.abs(body.x - c.x) > 5 || Math.abs(body.z - c.z) > 5) continue;
      if (rd && rd.phase !== 'getup') {
        // liegt / fliegt: nur prüfen, ob das Auto darüber rollt (Körper wird nicht verschoben)
        _probe.copy(body);
        if (sp > 3 && Math.abs(body.y - (c.y || 0)) < 1.4 && this.traffic.pushOut(c, _probe, 0.25)) this.hitNpc?.(npc, c, sp);
        continue;
      }
      if (this.traffic.pushOut(c, pos, 0.32)) {
        if (sp > 2.5 && this.hitNpc && !auto) this.hitNpc(npc, c, sp);
        else this.npcs.scare(npc, c.x, c.z);
      } else if (sp > 6) {
        // knapp davor: zur Seite springen
        const fx = Math.sin(c.heading);
        const fz = Math.cos(c.heading);
        const dx = pos.x - c.x;
        const dz = pos.z - c.z;
        const fwd = dx * fx + dz * fz;
        if (fwd > 0 && fwd < 3 + sp * 0.5 && Math.abs(dx * fz - dz * fx) < 1.6) this.npcs.scare(npc, c.x, c.z);
      }
    }

    const kmh = Math.round(Math.hypot(c.speed, c.slip || 0) * ANZEIGE);
    if (kmh !== this.lastKmh) {
      this.lastKmh = kmh;
      this.speedo.firstChild.textContent = kmh;
    }
  }

  /** Nach Upgrades in der Werkstatt: Gänge an die neue Höchstgeschwindigkeit anpassen, Ladedruckanzeige. */
  refreshTune() {
    const c = this.car;
    if (!c || this.state !== 'drive') return;
    const t = this.traffic.types[c.type];
    this.engine.start(t.motor || MOTOR_DEFAULT, (c.perfT || t.perf).vmax);
    this.speedo.classList.toggle('turbo', !!c.turbo);
    this.ui = {};
  }

  /** Gang, Drehzahlband und Launch-Taste aktualisieren (DOM nur bei Änderungen anfassen). */
  updateDriveUi(dead, kmh, c) {
    const ui = this.ui;
    const e = this.engine;
    const g = String(e.gear);
    if (g !== ui.gear) {
      ui.gear = g;
      this.gearEl.textContent = g;
    }
    const f = Math.round(Math.min(1, e.frac) * 200) / 2;
    if (f !== ui.rev) {
      ui.rev = f;
      this.revFill.style.clipPath = `inset(0 ${100 - f}% 0 0)`;
    }
    if (e.limiter !== ui.lim) {
      ui.lim = e.limiter;
      this.speedo.classList.toggle('limit', e.limiter);
    }
    // Ladedruck (Turbo-Upgrade)
    if (c.turbo) {
      const b = Math.round(Math.min(1, c.boost || 0) * 50) * 2;
      if (b !== ui.boost) {
        ui.boost = b;
        this.boostFill ||= document.getElementById('boost-fill');
        this.boostFill.style.clipPath = `inset(0 ${100 - b}% 0 0)`;
      }
    }
    const lc = this.lc;
    let mode = 'none';
    if (lc.state === 'armed') mode = lc.rev >= LC_READY ? 'ready' : 'armed';
    else if (lc.state === 'off' && !dead && !c.air && !this.traffic.types[c.type].ohneLaunch && kmh < LC_ARM_KMH) mode = 'avail';
    this.setLaunchUi(mode);
  }

  setLaunchUi(mode) {
    if (mode === this.ui.lc) return;
    this.ui.lc = mode;
    const b = document.body.classList;
    b.toggle('lc-avail', mode === 'avail');
    b.toggle('lc-armed', mode === 'armed' || mode === 'ready');
    b.toggle('lc-ready', mode === 'ready');
    this.lcTitle.textContent = mode === 'ready' ? 'BEREIT' : 'LAUNCH';
    this.lcSub.textContent = mode === 'ready' ? 'loslassen = Start' : mode === 'armed' ? 'Gas geben' : 'halten + Gas';
  }

  /** Motor an. */
  startEngine() {
    const car = this.car;
    this.demo = null;
    this.exhaust.reset();
    const t = this.traffic.types[car.type];
    const motor = t.motor || MOTOR_DEFAULT;
    this.engine.start(motor, (car.perfT || t.perf).vmax); // (getunte Höchstgeschwindigkeit: Gänge passen sich an)
    this.speedo.classList.toggle('turbo', !!car.turbo);
    this.audio?.start(motor, { sys: car.personal ? car.sys : 0, turbo: car.turbo });
  }

  /** Werkstatt, Probehören: Motor mit dieser Auspuffanlage / Software im Stand hochdrehen. up = tuning.js-Stand. */
  startDemo({ sys, pops, turbo }) {
    const c = this.car;
    if (!c || this.state !== 'drive') return;
    const t = this.traffic.types[c.type];
    const motor = t.motor || MOTOR_DEFAULT;
    this.demo = new RevDemo(motor, t.perf.vmax);
    this.demo.pops = pops;
    this.exhaust.reset();
    this.audio?.start(motor, { sys, turbo });
  }

  stopDemo() {
    if (!this.demo) return;
    this.demo = null;
    this.exhaust.reset();
    this.audio?.stop();
  }

  runDemo(dt) {
    const D = this.demo;
    if (!D.update(dt)) { this.stopDemo(); return; }
    this.audio?.update(dt, D.engine, D.boost);
    this.exhaust.update(dt, this.car, D.engine, D.pops, this.audio);
  }

  /** Motor aus, Launch Control zurück (beim Aussteigen). */
  stopEngine() {
    this.demo = null;
    this.exhaust.reset();
    this.audio?.stop();
    this.lc.state = 'off';
    this.kick = 0;
    this.setLaunchUi('none');
    this.speedo.classList.remove('limit');
  }

  // ---------- Schneemobil / Pistenraupe ----------

  enterRide(r) {
    this.state = 'ride';
    this.ride = r;
    this.rides.active = r;
    r.driven = true;
    const p = this.player;
    p.velocity.set(0, 0, 0);
    p.standCar = null;
    p.object.visible = true;
    this.tpCam.setMode(r.T.cam);
    document.body.classList.add('in-ride', `ride-${r.kind}`);
    this.speedo.classList.remove('hidden');
    this.lastKmh = -1;
    // Name kurz einblenden
    this.carName.innerHTML = '';
    const brand = document.createElement('small');
    brand.textContent = `${r.T.brand} · ${r.T.name}`;
    const model = document.createElement('b');
    model.textContent = r.T.model;
    this.carName.append(brand, model);
    this.carName.classList.remove('hidden', 'fade');
    clearTimeout(this.carNameTimer);
    this.carNameTimer = setTimeout(() => {
      this.carName.classList.add('fade');
      this.carNameTimer = setTimeout(() => this.carName.classList.add('hidden'), 600);
    }, 2400);
  }

  /** Eingaben je nach Steuerungs-Einstellung in Gas und Lenkung übersetzen und fahren. */
  updateRide(dt, input) {
    const r = this.ride;
    const shape = (v, dz = 0.1) => (Math.abs(v) < dz ? 0 : Math.sign(v) * ((Math.abs(v) - dz) / (1 - dz)) ** 1.25);
    const steer = shape(input.moveX || 0);
    let throttle;
    if (this.rideScheme === 'joystick') throttle = shape(-(input.moveY || 0), 0.15);
    else throttle = (input.gas ? 1 : 0) - (input.brake ? 1 : 0);
    // Tastatur (W/S) wirkt in beiden Varianten
    if (!throttle && (input.gas || input.brake)) throttle = (input.gas ? 1 : 0) - (input.brake ? 1 : 0);
    const impact = r.drive(dt, { throttle, steer });
    r.seatPlayer(this.player, dt);
    this.rides.people(r, (npc, rv, sp) => this.hitNpcRide?.(npc, rv, sp));
    if (impact > 0.5) this.onRideImpact?.(impact, r);
    const kmh = r.kmh;
    if (kmh !== this.lastKmh) {
      this.lastKmh = kmh;
      this.speedo.firstChild.textContent = kmh;
    }
  }

  /** Absteigen: Figur neben das Fahrzeug stellen (links, sonst rechts). keepPos: dort bleiben (Unfall). */
  exitRide(keepPos = false) {
    const r = this.ride;
    if (!r) return;
    const p = this.player;
    const ep = r.exitPoint();
    r.driven = false;
    this.rides.active = null;
    this.ride = null;
    this.state = 'foot';
    this.action = null;
    const rig = p.rig;
    rig.upper.rotation.z = 0;
    p.heading = r.heading;
    p.object.rotation.set(0, p.heading, 0);
    if (!keepPos) p.position.set(ep.x, ep.y, ep.z);
    p.velocity.set(0, 0, 0);
    p.onGround = !keepPos;
    p.object.visible = true;
    this.tpCam.setMode('foot');
    document.body.classList.remove('in-ride', 'ride-sled', 'ride-groomer');
    this.speedo.classList.add('hidden');
    clearTimeout(this.carNameTimer);
    this.carName.classList.add('hidden');
  }

  // ---------- Skifahren ----------

  /** Ski anschnallen (zu Fuß auf Schnee). model: Eintrag aus SKI_MODELS. */
  enterSki(model, v0 = 0) {
    if (this.state !== 'foot') return false;
    this.state = 'ski';
    this.action = null;
    this.setPair(null);
    this.skiing.start(model, v0);
    this.tpCam.setMode('ski');
    document.body.classList.add('in-ski');
    this.speedo.classList.remove('hidden');
    this.lastKmh = -1;
    return true;
  }

  /** Steuern (input = null: tot/ohne Eingaben), Tacho. */
  updateSki(dt, input) {
    const ctl = input && this.skiInput ? this.skiInput(input, dt) : SKI_IDLE;
    this.skiing.update(dt, ctl);
    const kmh = this.skiing.kmh;
    if (kmh !== this.lastKmh) {
      this.lastKmh = kmh;
      this.speedo.firstChild.textContent = kmh;
    }
  }

  /** Ski abschnallen: wieder zu Fuß. */
  exitSki() {
    if (this.state !== 'ski') return;
    this.skiing.stop();
    this.state = 'foot';
    this.action = null;
    this.tpCam.setMode('foot');
    document.body.classList.remove('in-ski');
    this.speedo.classList.add('hidden');
  }

  // ---------- Flugzeug ----------

  enterPlane(pl) {
    this.state = 'fly';
    this.plane = pl;
    this.planes.active = pl;
    this.action = null;
    pl.driven = true;
    pl.setStair(0); // Tür zu
    const p = this.player;
    p.velocity.set(0, 0, 0);
    p.standCar = null;
    p.object.visible = true;
    this.flight.show(true, 0);
    this.planeCam.reset();
    this.flight.setCockpit(this.planeCam.mode === 'cockpit');
    pl.setInside(this.planeCam.mode === 'cockpit');
    p.object.visible = this.planeCam.mode !== 'cockpit';
    pl.seatPlayer(p, { pitch: 0, roll: 0 }, 1);
    // Name kurz einblenden
    const T = pl.T;
    this.carName.innerHTML = '';
    const brand = document.createElement('small');
    brand.textContent = `${T.brand} · ${T.name}`;
    const model = document.createElement('b');
    model.textContent = T.model;
    this.carName.append(brand, model);
    this.carName.classList.remove('hidden', 'fade');
    clearTimeout(this.carNameTimer);
    this.carNameTimer = setTimeout(() => {
      this.carName.classList.add('fade');
      this.carNameTimer = setTimeout(() => this.carName.classList.add('hidden'), 600);
    }, 2400);
  }

  /** Steuern, Flugmodell rechnen, Figur auf dem Sitz halten, Anzeigen. */
  updateFly(dt, input) {
    const pl = this.plane;
    const ctl = this.frozen ? { pitch: 0, roll: 0, throttle: 0, brake: true } : this.flight.read(input, dt);
    const ev = pl.fly(dt, ctl);
    if (this.state !== 'fly') return;
    pl.seatPlayer(this.player, ctl, dt);
    this.flight.update(pl, dt, pl.warnText || this.planeWarn?.(pl) || '');
    if (ev) this.onPlaneEvent?.(ev, pl);
  }

  /** Aussteigen (nur am Boden im Stillstand). keepPos: Figur bleibt, wo sie ist (Absturz). */
  exitPlane(keepPos = false) {
    const pl = this.plane;
    if (!pl) return;
    const p = this.player;
    const ep = keepPos ? null : pl.exitPoint();
    pl.driven = false;
    pl.setInside(false);
    if (!pl.destroyed) {
      pl.brake = true;
      pl.thr = 0;
      if (!keepPos) pl.setStair(1);
    }
    this.planes.active = null;
    this.plane = null;
    this.state = 'foot';
    this.action = null;
    const rig = p.rig;
    rig.upper.rotation.z = 0;
    _e.setFromQuaternion(p.object.quaternion, 'YXZ');
    p.heading = ep ? ep.heading : _e.y;
    p.object.rotation.set(0, p.heading, 0);
    if (ep) p.position.set(ep.x, ep.y, ep.z);
    p.velocity.set(0, 0, 0);
    p.onGround = !keepPos;
    p.object.visible = true;
    this.flight.show(false);
    this.flight.setCockpit(false);
    this.tpCam.setMode('foot');
    this.tpCam.yaw = p.heading + Math.PI;
    this.tpCam.initialized = false;
    clearTimeout(this.carNameTimer);
    this.carName.classList.add('hidden');
  }

  // ---------- Lifte ----------

  /**
   * In den Lift: skiModel = Ski an den Füßen (Sessel/Schlepplift; zu Fuß die getragenen Ski),
   * keepSki = oben direkt wieder auf Ski weiter.
   */
  enterLift(c, skiModel = null, keepSki = false) {
    this.lifts.skiModel = c.L.T.key === 'gondola' ? null : skiModel;
    this.liftSki = keepSki && c.L.T.key !== 'gondola' ? skiModel : null;
    const [model, brand] = this.lifts.board(c, this.player);
    const down = c.L.T.key === 'gondola' && c.end === 1;
    this.mitfahren(this.lifts, c.L.T.key === 'gondola' ? 'gondola' : 'lift', model, `${brand} · ${down ? 'Talfahrt' : 'Bergfahrt'}`);
  }

  /** Ins Riesenrad (radfahrt.js) */
  enterRad(c) {
    this.rad.board(c, this.player);
    document.body.classList.add('in-rad');
    this.mitfahren(this.rad, 'rad', ...this.rad.titel);
  }

  /** Auf den Fahrerstuhl des alten Drehkrans (drehkran.js) */
  enterKran() {
    this.drehkran.start(this.player);
    document.body.classList.add('in-kran');
    this.mitfahren(this.drehkran, 'rad', ...this.drehkran.titel);
  }

  /** An ein Fernrohr (fernrohr.js) */
  enterFernrohr(k) {
    this.fernrohr.start(k, this.player);
    document.body.classList.add('in-fernrohr');
    this.mitfahren(this.fernrohr, 'rad', ...this.fernrohr.titel);
  }

  /** Hinsetzen in der Wohnung: Sofa, Sessel, Klavierhocker (wohnen.js) */
  enterSitz(wohnen, k) {
    wohnen.start(k, this.player);
    this.mitfahren(wohnen, 'foot', ...wohnen.titel);
  }

  mitfahren(fahrt, kamera, titel, zeile) {
    this.fahrt = fahrt;
    this.state = 'lift';
    this.action = null;
    this.tpCam.setMode(kamera);
    this.controls.setLookAll(true); // ganzer Bildschirm zum Umsehen, zwei Finger zoomen
    document.body.classList.add('in-lift');
    // Name kurz einblenden, darunter wohin es geht
    this.carName.innerHTML = '';
    const top = document.createElement('small');
    top.textContent = zeile;
    const name = document.createElement('b');
    name.textContent = titel;
    this.carName.append(top, name);
    this.carName.classList.remove('hidden', 'fade');
    clearTimeout(this.carNameTimer);
    this.carNameTimer = setTimeout(() => {
      this.carName.classList.add('fade');
      this.carNameTimer = setTimeout(() => this.carName.classList.add('hidden'), 600);
    }, 2400);
  }

  /** Tempo-Stufe weiterschalten (1× → 2× → 4× → 8× → 1×). */
  liftSpeed() {
    this.fahrt.cycleSpeed();
  }

  /** Knöpfe ein-/ausblenden, Abblenden beim Überspringen, Kamera springt mit. */
  updateLiftUi() {
    const L = this.fahrt;
    if (this.liftMul !== L.speed) { this.liftMul = L.speed; this.liftMulEl.textContent = `${L.speed}×`; this.liftSpeedBtn.classList.toggle('fast', L.speed > 1); }
    if (L.canControl !== this.liftCtl) {
      this.liftCtl = L.canControl;
      document.body.classList.toggle('lift-ctl', this.liftCtl);
    }
    this.liftFade.style.opacity = L.fade > 0 ? L.fade.toFixed(3) : '0';
    if (L.teleported) {
      L.teleported = false;
      this.tpCam.initialized = false;
    }
  }

  /** Oben (bzw. unten) angekommen: wieder zu Fuß – mit Ski eingestiegen: gleich wieder auf Ski. */
  exitLift(resume = true) {
    const ski = resume ? this.liftSki : null;
    this.liftSki = null;
    this.state = 'foot';
    this.action = null;
    this.tpCam.setMode('foot');
    this.controls.setLookAll(false);
    document.body.classList.remove('in-lift', 'lift-ctl', 'in-rad', 'in-fernrohr', 'in-kran', 'in-sitz', 'in-klavier');
    this.liftCtl = false; this.liftMul = 1;
    this.liftFade.style.opacity = '0';
    this.liftMulEl.textContent = '1×';
    this.liftSpeedBtn.classList.remove('fast');
    clearTimeout(this.carNameTimer);
    this.carName.classList.add('hidden');
    if (ski) this.enterSki(ski, LIFT_SKI_V0);
  }

  /** Sofort raus aus dem Auto (Wiedereinstieg nach dem Tod) – ohne Animation. */
  forceExit(keepPos = false) {
    if (this.state === 'fly') {
      this.exitPlane(keepPos);
      return;
    }
    if (this.state === 'board') {
      this.boarding.abort();
      this.state = 'foot';
      this.action = null;
      this.tpCam.setMode('foot');
      return;
    }
    if (this.state === 'ride') {
      this.exitRide(keepPos);
      return;
    }
    if (this.state === 'ski') {
      this.exitSki();
      return;
    }
    if (this.state === 'lift') {
      this.fahrt.abort(this.player);
      this.exitLift(false);
      return;
    }
    if (this.state === 'drive') {
      if (this.car?.personal) this.onPersonal?.('exit', this.car);
      this.traffic.leavePlayerCar();
      this.car = null;
      this.stopEngine();
    }
    this.action = null;
    this.state = 'foot';
    this.tpCam.setMode('foot');
    document.body.classList.remove('in-car', 'hb-on');
    this.hbShown = false;
    this.controls.setDriveMode(false);
    this.speedo.classList.add('hidden');
    clearTimeout(this.carNameTimer);
    this.carName.classList.add('hidden');
    this.player.object.visible = true;
  }

  /**
   * Standhöhe beim Aussteigen: Boden bzw. Brücke – steht das Auto auf einem Dach, das Dach.
   * Endet das Dach neben der Tür, bleibt man auf Höhe des Autos und fällt dann hinunter.
   */
  standY(x, z, yh, car) {
    const W = this.world;
    let y = W.groundHeightAt(x, z, yh);
    if (car && car.onRoof && W.supportAt) {
      const cy = car.y || 0;
      y = Math.max(y, W.supportAt(x, z, cy + 0.6));
      if (y < cy - 1.2) y = cy;
    }
    return y;
  }

  /** Aussteigen zur Fahrerseite – ist die zugestellt (Wand, Auto), zur Beifahrerseite. */
  exitSide(c) {
    const free = (side) => {
      const d = this.traffic.doorPoint(c, { x: 0, z: 0 }, side);
      const W = this.world;
      let y = W.groundHeightAt(d.x, d.z, (c.y || 0) + 1);
      if (c.onRoof && W.supportAt) y = Math.max(y, W.supportAt(d.x, d.z, (c.y || 0) + 0.6));
      if (Math.abs(y - (c.y || 0)) > 1.2) return false; // Abgrund / Böschung
      _probe.set(d.x, y, d.z);
      this.world.resolveCollisions(_probe, 0.35, 1.95);
      this.traffic.collidePlayer(_probe);
      return Math.hypot(_probe.x - d.x, _probe.z - d.z) < 0.15;
    };
    return free(1) || !free(-1) ? 1 : -1;
  }

  startExit() {
    const c = this.car;
    const t = this.traffic.types[c.type];
    const seat = this.traffic.toWorld(c, t.seat.x, t.seat.z, { x: 0, z: 0 });
    const side = this.exitSide(c);
    const door = this.traffic.doorPoint(c, { x: 0, z: 0 }, side);
    if (c.personal) this.onPersonal?.('exit', c);
    this.traffic.leavePlayerCar();
    this.car = null;
    this.stopEngine();
    this.tpCam.setMode('foot');
    document.body.classList.remove('in-car');
    document.body.classList.remove('hb-on');
    this.hbShown = false;
    this.controls.setDriveMode(false);
    this.speedo.classList.add('hidden');
    clearTimeout(this.carNameTimer);
    this.carName.classList.add('hidden');
    const p = this.player;
    p.heading = Math.atan2(side * Math.cos(c.heading), -side * Math.sin(c.heading)); // von der Tür weg
    p.object.rotation.y = p.heading;
    p.velocity.set(0, 0, 0);
    p.onGround = true;
    this.state = 'action';
    this.action = { kind: 'exit', car: c, t: 0, seat, door };
  }
}
