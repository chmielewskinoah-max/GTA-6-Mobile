import * as THREE from 'three';
import { LUCAS, buildTemplate, instantiate, animateRig } from './character.js';
import { Figur } from './figur.js';
import { FigRig } from './figrig.js';
import { Gang } from './gang.js';
import { Schwimmen } from './schwimmen.js';
import { Klettern } from './klettern.js';
import { Aufstieg, ABSTAND, SPROSSE } from './leitern.js';
import { Hochziehen, kante } from './hochziehen.js';
import { bandAt } from './rolltreppe.js';

const RUN_SPEED = 6.5;      // Joystick voll ausgelenkt
const SPRINT_SPEED = 10.5;
const GRAVITY = 28;
const JUMP_VELOCITY = 8.5;
const RADIUS = 0.35;
const STEP_HEIGHT = 0.3;
const LEDGE = 0.6;        // im Sprung: so weit unter den Füßen darf eine Kante sein, um noch draufzukommen
const LAND_SNAP = 0.15;   // beim Herunterfallen so knapp über einer Fläche: schon aufsetzen (schmale Mauern)
const SWIM_DEPTH = 1.25;   // ab dieser Wassertiefe wird geschwommen
const SWIM_SPEED = 3.4;
const SWIM_FAST = 5.75;
const BORD = 1.6;             // Bordwand eines Boots: so hoch über dem Wasser kommt man noch hinüber
const SCHRITT_MAX = 0.2;  // m: längere Wege pro Bild werden geteilt (update)
const NIEDRIG = 1.25;  // so hoch über dem Wasser zieht man sich ohne Leiter hinauf (Steg, Boot, flache Kante)
const BODY_HEIGHT = 1.95;  // Kopfhöhe für Kollisionen (Flügel, Leitwerke)

const _probe = new THREE.Vector3();

function lerpAngle(a, b, t) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function damp(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export class Player {
  constructor(spec = LUCAS) {
    this.object = new THREE.Group();
    this.position = this.object.position;
    this.velocity = new THREE.Vector3();
    this.heading = Math.PI; // Modell schaut nach +Z, PI = nach -Z
    this.onGround = true;
    this.standCar = null;  // Auto, auf dem die Figur steht (fährt mit)
    this.standLocal = { x: 0, z: 0, y: 0, h: 0 };
    this.aimHeading = null; // beim Zielen/Schießen: Blickrichtung zum Ziel (statt Laufrichtung)
    this.speedMul = 1;      // beim Zielen langsamer
    this.swimming = false;
    this.climb = null;      // sich an einer niedrigen Kante aus dem Wasser ziehen: { x, y, z, t, dur, … }
    this.ladder = null;     // Aufstieg (leitern.js), solange die Figur an einer Leiter klettert
    this.hoch = null;       // zieht sich gerade irgendwo hoch: Kante (hochziehen.js)
    this.greifT = 0;        // zweites Mal Springen gedrückt: so lange wird noch nach einer Kante gesucht
    this.absprung = 0;      // Höhe, von der zuletzt abgesprungen wurde
    this.onGriff = null;    // (Kante) – hat zugegriffen
    this.onKante = null;    // vor einer Kante abgesprungen, die nur mit Hochziehen geht (Tipp beim ersten Mal)
    this.griffe = 0;        // zählt Handgriffe beim Hochziehen (Geräusch: ambience.js)
    this.reachFor = null;   // schwimmt gerade an eine Leiter heran
    this.stick = null;      // Joystick hoch/runter (−1 … 1) für die Leiter, setzt main.js
    this.rungs = 0;         // zählt gegriffene Sprossen (Geräusch: ambience.js)
    this.onSplash = null;   // (x, y, z, Stärke)
    this.onStroke = null;   // Schwimmzug: (x, y, z, Stärke, vx, vz)

    this.rig = instantiate(buildTemplate(spec));
    this.object.add(this.rig.root);
    this.object.rotation.y = this.heading;
    // Ansatzpunkte für Dinge an Füßen und Händen (Ski, Stöcke)
    for (const leg of [this.rig.legL, this.rig.legR]) {
      leg.sole = new THREE.Group();
      leg.sole.position.set(0, -0.5, 0);
      leg.knee.add(leg.sole);
    }
    for (const arm of [this.rig.armL, this.rig.armR]) {
      arm.palm = new THREE.Group();
      arm.palm.position.set(0, -0.31, 0.01);
      arm.elbow.add(arm.palm);
    }
    this.fig = null;        // realistische Figur (figur.js), sobald geladen
    this.happyT = 0;
  }

  /** Realistische Figur laden und über das Spielgerüst ziehen. Klappt es nicht, bleibt die einfache. */
  async dress(look) {
    const fig = await new Figur(look).load();
    const { root } = this.rig;
    root.add(fig);
    this.figRig = new FigRig(this.rig, fig);
    this.gang = new Gang(this.rig, this.figRig);
    this.swim = new Schwimmen(this.rig, this.figRig);
    this.kletter = new Klettern(this.rig, this.figRig);
    this.zieh = new Hochziehen(this.rig, this.figRig);
    this.swim.splash = (side, front, k) => {
      const p = this.position;
      const s = Math.sin(this.heading);
      const c = Math.cos(this.heading);
      this.strokes = (this.strokes || 0) + 1; // Geräusch: ambience.js
      this.onStroke?.(p.x + side * c + front * s, this.waterY, p.z - side * s + front * c, k, this.velocity.x, this.velocity.z);
    };
    root.material = new THREE.MeshBasicMaterial({ visible: false });
    root.castShadow = false;
    this.fig = fig;
    return fig;
  }

  /** Kurz lächeln (Erfolg, Essen, neues Outfit …) */
  happy(sec = 4) {
    this.happyT = Math.max(this.happyT, sec);
  }

  /** Gesicht: blinzeln, lächeln (läuft immer, auch im Fahrzeug oder Fotomodus) */
  face(dt, state = 'foot') {
    if (!this.fig) return;
    const F = this.figRig;
    const ski = state === 'ski';
    F.level = ski ? 1 : this.swimming ? 0 : 0.5;
    F.spread = ski ? 0.026 : 0;
    F.point = damp(F.point, 0, 6, dt);
    this.swim?.fade(dt);
    // Hände: um Waffe, Skistock und Lenker geschlossen, beim Rennen locker geballt
    const { armL, armR } = this.rig;
    const hold = ski || state === 'ride' || state === 'fly' ? 1 : state === 'foot' && this.onGround && !this.swimming ? 0.55 * Math.min(1, Math.max(0, Math.hypot(this.velocity.x, this.velocity.z) - 4) / 4) : 0;
    const fist = (g) => g?.faust ?? Math.max(hold, g?.w || 0);
    if (this.ladder || this.hoch) this.fig.grip(armL.zug.faust ?? 1, armR.zug.faust ?? 1, dt);
    else this.fig.grip(fist(armL.grip), fist(armR.grip), dt);
    this.happyT = Math.max(0, this.happyT - dt);
    this.fig.frohZiel = this.happyT > 0 || this.smile ? 1 : 0;
    this.fig.animateFace(dt);
  }

  /**
   * @param mx,mz  gewünschte Bewegungsrichtung in Weltkoordinaten (Länge 0..1)
   */
  /** Höchste Standfläche (Gelände, Mauern, Autos, Ballen) an (x,z) bis yMax. */
  supportBelow(world, x, z, yMax) {
    let y = world.groundHeightAt(x, z, yMax);
    if (world.supportAt) y = Math.max(y, world.supportAt(x, z, yMax));
    const c = world.carSupport ? world.carSupport(x, z, yMax) : null;
    return c ? Math.max(y, c.y) : y;
  }

  /**
   * Bewegung für ein Bild. Läuft das Spiel kurz langsam, wäre der Weg pro Bild im Sprint länger, als eine Stufe hoch sein
   * darf – man rannte dann in die Treppe hinein und fiel hindurch. Große Schritte deshalb in kleine teilen.
   */
  update(dt, mx, mz, sprint, jump, world) {
    const weg = Math.max(Math.hypot(this.velocity.x, this.velocity.z), Math.hypot(mx, mz) > 0.05 ? 1 : 0) * dt;
    const n = Math.min(4, Math.ceil(weg / SCHRITT_MAX)) || 1;
    for (let i = 0; i < n; i++) this.schritt(dt / n, mx, mz, sprint, jump && i === 0, world);
  }

  schritt(dt, mx, mz, sprint, jump, world) {
    // auf einem Auto: mit ihm mitfahren (Position und Drehung)
    const sc = this.standCar;
    if (sc) {
      if (!(sc.parked || sc.active)) this.standCar = null;
      else {
        const L = this.standLocal;
        const sn = Math.sin(sc.heading);
        const cs = Math.cos(sc.heading);
        this.position.x = sc.x + L.x * cs + L.z * sn;
        this.position.z = sc.z - L.x * sn + L.z * cs;
        this.position.y += (sc.y || 0) - L.y;
        this.heading += sc.heading - L.h;
      }
    }
    let mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; mag = 1; }

    // im flachen Wasser (Teich, Bach) langsamer waten
    if (this.climb) return this.updateClimb(dt);
    if (this.ladder) return this.updateLadder(dt, mx, mz, sprint, jump, world);
    if (this.hoch) return this.updateHoch(dt, world);
    const wet = world.waterDepthAt ? world.waterDepthAt(this.position.x, this.position.z, this.position.y + 0.4 - (this.swimming ? this.welle : 0)) : 0;
    if (wet > SWIM_DEPTH) {
      const wl = world.waterLevelAt(this.position.x, this.position.z);
      if (this.swimming || this.position.y < wl - 0.9) return this.updateSwim(dt, mx, mz, mag, sprint, jump, world, wl);
    }
    if (this.swimming) this.stopSwim();
    // unten an einer Leiter: wer darauf zuläuft, klettert hinauf
    if (this.onGround && mag > 0.4 && world.ladders) {
      const L = world.ladders.front(this.position, 0.75);
      if (L && -(mx * L.nx + mz * L.nz) > 0.75 * mag) return this.grab(L);
    }
    const maxSpeed = (sprint ? SPRINT_SPEED : RUN_SPEED) * (wet > 0.15 ? Math.max(0.45, 1 - wet * 0.8) : 1) * this.speedMul;
    const targetSpeed = maxSpeed * mag;
    const tvx = mag > 0 ? (mx / mag) * targetSpeed : 0;
    const tvz = mag > 0 ? (mz / mag) * targetSpeed : 0;

    const accel = this.onGround ? 12 : 2.5;
    this.velocity.x = damp(this.velocity.x, tvx, accel, dt);
    this.velocity.z = damp(this.velocity.z, tvz, accel, dt);
    // oben auf einer Mauer / einem Auto: ohne Eingabe nicht über die Kante rutschen
    if (this.raised && this.onGround && mag < 0.05 && (this.velocity.x || this.velocity.z)) {
      const nx = this.position.x + this.velocity.x * dt * 2;
      const nz = this.position.z + this.velocity.z * dt * 2;
      if (this.supportBelow(world, nx, nz, this.position.y + STEP_HEIGHT) < this.position.y - 0.05) this.velocity.x = this.velocity.z = 0;
    }

    // zweimal Springen vor einem Hindernis: hochklettern (auch kurz bevor man es erreicht)
    if (jump && !this.onGround) this.greifT = 0.4;
    else if (this.greifT > 0) this.greifT -= dt;
    if (this.greifT > 0 && this.zieh && this.greifen(mx, mz, mag, world)) return this.updateHoch(dt, world);
    if (jump && this.onGround) {
      this.velocity.y = JUMP_VELOCITY;
      this.onGround = false;
      this.absprung = this.position.y;
      this.greifT = 0;
      if (this.onKante && this.zieh && world.oberkante) {
        const K = this.vorKante(mx, mz, mag, world);
        if (K && K.y - this.position.y > 1.4) this.onKante();
      }
    }
    this.velocity.y -= GRAVITY * dt;

    // Rolltreppe: die Stufe trägt einen mit (die Beine merken davon nichts)
    const band = this.onGround ? bandAt(this.position.x, this.position.y, this.position.z) : null;
    if (band) {
      this.position.x += band.vx * dt;
      this.position.z += band.vz * dt;
    }

    // horizontale Bewegung + Kollision (niedrige Kanten bis STEP_HEIGHT steigt man hinauf)
    const x0 = this.position.x;
    const z0 = this.position.z;
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    const reach = this.onGround ? STEP_HEIGHT : LEDGE;
    world.resolveCollisions(this.position, RADIUS, BODY_HEIGHT, reach);
    // Wendeltreppe: nicht in eine Stufe hineinlaufen, die zu hoch ist (außer man steckt schon drin)
    if (world.blockedAt) {
      const y = this.position.y;
      if (world.blockedAt(this.position.x, this.position.z, y + reach, y + BODY_HEIGHT) && !world.blockedAt(x0, z0, y + reach, y + BODY_HEIGHT)) {
        this.position.x = x0;
        this.position.z = z0;
      }
    }
    // unter einer Brücke: mit dem Kopf an der Unterseite – nicht weiter
    if (world.ceilingAt && this.position.y + BODY_HEIGHT > world.ceilingAt(this.position.x, this.position.z, this.position.y)) {
      this.position.x = x0;
      this.position.z = z0;
    }

    // vertikale Bewegung + Boden (auch Oberkanten von Mauern, Leitwänden, Zäunen und Autos)
    const y0 = this.position.y;
    this.position.y += this.velocity.y * dt;
    const px = this.position.x;
    const pz = this.position.z;
    const yMax = Math.max(y0, this.position.y) + reach;
    let ground = world.groundHeightAt(px, pz, this.position.y + STEP_HEIGHT);
    const terrain = ground;
    if (world.supportAt) ground = Math.max(ground, world.supportAt(px, pz, yMax));
    let car = null;
    const cs = world.carSupport ? world.carSupport(px, pz, yMax) : null;
    if (cs && cs.y > ground) {
      ground = cs.y;
      car = cs.car;
    }
    if (world.ceilingAt && this.velocity.y > 0) {
      const ceil = world.ceilingAt(px, pz, y0);
      if (this.position.y + BODY_HEIGHT > ceil) {
        this.position.y = Math.max(y0, ceil - BODY_HEIGHT);
        this.velocity.y = 0;
      }
    }
    const wasGround = this.onGround;
    // knapp über einer schmalen Mauer: aufsetzen, wenn man im nächsten Schritt schon darüber hinaus wäre
    let snap = false;
    if (!wasGround && this.velocity.y <= 0 && ground > terrain + 0.3 && this.position.y - ground < LAND_SNAP) {
      snap = this.supportBelow(world, px + this.velocity.x * dt * 2, pz + this.velocity.z * dt * 2, yMax) < ground - 0.05;
    }
    if (this.position.y <= ground || snap) {
      this.position.y = ground;
      this.velocity.y = 0;
      this.onGround = true;
      // gerade noch an der Kante erwischt: Schwung abfangen, sonst fällt man gleich wieder herunter
      if (snap) this.velocity.x = this.velocity.z = 0;
    } else if (this.onGround && this.velocity.y <= 0 && this.position.y - ground < STEP_HEIGHT) {
      // Bordsteinkante runter: am Boden kleben bleiben
      this.position.y = ground;
      this.velocity.y = 0;
    } else {
      this.onGround = false;
    }
    this.raised = this.onGround && ground > terrain + 0.3;
    // Auto unter den Füßen merken (fährt mit); beim Abspringen/Runterlaufen Schwung mitnehmen
    const was = this.standCar;
    this.standCar = this.onGround && car ? car : null;
    if (this.standCar) {
      const c = this.standCar;
      const dx = this.position.x - c.x;
      const dz = this.position.z - c.z;
      const sn = Math.sin(c.heading);
      const cs2 = Math.cos(c.heading);
      Object.assign(this.standLocal, { x: dx * cs2 - dz * sn, z: dx * sn + dz * cs2, y: c.y || 0, h: c.heading });
    } else if (was && (was.parked || was.active)) {
      const fx = Math.sin(was.heading);
      const fz = Math.cos(was.heading);
      const sp = was.speed || 0;
      const sl = was.slip || 0;
      this.velocity.x += fx * sp + fz * sl;
      this.velocity.z += fz * sp - fx * sl;
    }

    // Blickrichtung
    const hSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (this.aimHeading !== null) {
      // Waffe im Anschlag: Körper schaut zum Ziel, gelaufen wird seitwärts/rückwärts
      this.heading = lerpAngle(this.heading, this.aimHeading, 1 - Math.exp(-18 * dt));
    } else if (mag > 0.05) {
      const desired = Math.atan2(mx, mz);
      this.heading = lerpAngle(this.heading, desired, 1 - Math.exp(-14 * dt));
    }
    // ganz setzen (nicht nur y): nach dem Hinfallen dürfen keine Kipp-Winkel übrig bleiben
    this.object.rotation.set(0, this.heading, 0);

    this.animate(dt, hSpeed, world);
  }

  // ---------- Schwimmen

  updateSwim(dt, mx, mz, mag, sprint, jump, world, wl) {
    const p = this.position;
    // mit den Wellen auf und ab (wasser.js)
    const we = world.waveAt ? world.waveAt(p.x, p.z) : 0;
    if (this.swimming) p.y += we - this.welle;
    this.welle = we;
    const oben = wl + we;
    if (!this.swimming) {
      this.swimming = true;
      this.standCar = null;
      this.swimT = 0;
      this.swimLie = 0;
      this.swim?.start();
      this.wetT = 0;
      this.glideT = 0;
      this.onSplash?.(p.x, oben, p.z, Math.min(1.6, 0.5 - this.velocity.y * 0.08));
    }
    if (this.reachFor) return this.reachFor.K ? this.swimToKante(dt, wl) : this.swimToLadder(dt, wl);
    if (world.ladders && (mag > 0.3 || jump)) {
      const L = world.ladders.front(p, 1.7);
      const d = L ? Math.hypot(L.x - p.x, L.z - p.z) || 1 : 1;
      const zu = ((L ? L.x : 0) - p.x) * mx + ((L ? L.z : 0) - p.z) * mz;
      if (L && this.wetT > 0.8 && (jump || zu / d > (d < 0.8 ? 0.05 : 0.35) * mag)) {
        this.reachFor = { L, t: 0, x: p.x, y: p.y, z: p.z, h: this.heading };
        return this.swimToLadder(dt, wl);
      }
    }
    // Steg, Boot oder eine andere niedrige Kante: dagegen schwimmen oder Springen drücken
    if (world.oberkante && this.wetT > 0.6 && (mag > 0.4 || jump)) {
      const K = this.wasserKante(mx, mz, mag, jump, world, wl);
      if (K) {
        this.reachFor = { K, t: 0, x: p.x, y: p.y, z: p.z, h: this.heading };
        return this.swimToKante(dt, wl);
      }
    }
    this.swimT += dt * (0.6 + mag * (sprint ? 1.5 : 1));
    // Zug für Zug: Tempo pulsiert mit Armen und Beinen
    const pull = this.swim ? 0.93 * this.swim.tempo() : 0.82 + 0.3 * Math.max(0, Math.sin(this.swimT * 5));
    const v = (sprint ? SWIM_FAST : SWIM_SPEED) * mag * pull;
    this.velocity.x = damp(this.velocity.x, mag ? (mx / mag) * v : 0, 3.2, dt);
    this.velocity.z = damp(this.velocity.z, mag ? (mz / mag) * v : 0, 3.2, dt);
    p.x += this.velocity.x * dt;
    p.z += this.velocity.z * dt;
    const h0 = this.heading;
    if (mag > 0.05) this.heading = lerpAngle(this.heading, Math.atan2(mx, mz), 1 - Math.exp(-(this.swim ? 4 : 6) * dt));
    this.swimLie = damp(this.swimLie, mag > 0.1 ? 1 : 0, 4, dt);
    // Körperhöhe: aufrecht bis zu den Schultern im Wasser, gestreckt knapp unter der Oberfläche
    const lie = this.swimLie;
    const want = oben - 1.5 + 1.22 * lie + (this.swim ? 0 : Math.sin(this.swimT * 2.2) * 0.05);
    this.velocity.y = damp(this.velocity.y, (want - p.y) * 4, 6, dt);
    p.y += this.velocity.y * dt;
    // Kai, Ufer, Steg: davor bleiben. Auf niedrige Kanten zieht man sich hinauf, an hohen Mauern braucht es
    // eine Leiter (nur wo weit und breit keine ist, geht es weiterhin so)
    const fx = Math.sin(this.heading);
    const fz = Math.cos(this.heading);
    const solid = (d) => {
      const g = world.groundHeightAt(p.x + fx * d, p.z + fz * d, wl + 0.3);
      return g > wl - 0.35 && g < wl + 14 ? g : null;
    };
    const wall = mag > 0.4 || jump ? solid(1.1) : null;
    this.atWall = wall !== null && wall - wl > 1.2;
    if (wall !== null && (!this.atWall || !world.ladders?.nearest(p.x, p.z, 120, (L) => L.y0 < wl && L.y1 > wl))) {
      for (const d of [2, 2.5, 3]) {
        const g = solid(d);
        if (g === null) continue;
        const q = _probe.set(p.x + fx * d, g, p.z + fz * d);
        world.resolveCollisions(q, RADIUS, BODY_HEIGHT, STEP_HEIGHT);
        if (Math.hypot(q.x - p.x - fx * d, q.z - p.z - fz * d) > 0.7 || world.groundHeightAt(q.x, q.z, g + 0.5) < wl) continue;
        this.climb = { x0: p.x + fx * 0.35, y0: p.y, z0: p.z + fz * 0.35, x: q.x, y: world.groundHeightAt(q.x, q.z, g + 0.5), z: q.z, t: 0, dur: 0.55 + Math.max(0, g - wl) * 0.24 };
        break;
      }
    }
    if (!this.climb) {
      const g = world.groundHeightAt(p.x + this.velocity.x * 0.15, p.z + this.velocity.z * 0.15, wl + 0.3);
      if (g > wl - 0.5) { p.x -= this.velocity.x * dt; p.z -= this.velocity.z * dt; this.velocity.x = this.velocity.z = 0; }
      world.resolveCollisions(p, RADIUS, 1.4, 0);
    }
    this.onGround = true;
    this.raised = false;
    this.object.rotation.set(0, this.heading, 0);
    this.waterY = oben;
    this.glideT -= dt;
    if (this.glideT <= 0) { this.glideT = 0.12; this.onGlide?.(p.x, p.z, Math.hypot(this.velocity.x, this.velocity.z)); }
    if (this.swim) {
      const turn = Math.atan2(Math.sin(this.heading - h0), Math.cos(this.heading - h0)) / Math.max(dt, 1e-3);
      // kurz nach dem Eintauchen darf der Körper mit untergehen, danach liegt er genau an der Oberfläche
      this.wetT += dt;
      const q = Math.min(1, Math.max(0, (this.wetT - 0.4) / 0.8));
      this.swim.update(dt, mag, sprint, turn, (1.5 - 1.22 * lie) * (1 - q) + (oben - p.y) * q);
    } else this.poseSwim(dt, lie, mag > 0.1 ? 1 : 0.45);
  }

  /** Niedrige Kante vor dem Schwimmer, auf die er sich ohne Leiter ziehen kann (sonst null) */
  wasserKante(mx, mz, mag, jump, world, wl) {
    const p = this.position;
    const dx = mag > 0.3 ? mx / mag : Math.sin(this.heading);
    const dz = mag > 0.3 ? mz / mag : Math.cos(this.heading);
    _probe.set(p.x, wl - 1.5, p.z);
    const K = kante(world, _probe, wl - 1.5, dx, dz);
    if (!K || K.car || (K.drueber && !K.boot) || K.y < wl - 0.1 || K.y > wl + (K.boot ? BORD : NIEDRIG)) return null;
    // von allein nur, wenn man wirklich darauf zuschwimmt und schon davor ist
    if (!jump && (dx * K.nx + dz * K.nz < 0.7 || (K.x - p.x) * K.nx + (K.z - p.z) * K.nz > 0.8)) return null;
    return K;
  }

  /** Im Wasser vor der Kante aufrichten, dann hochziehen (hochziehen.js) */
  swimToKante(dt, wl) {
    const c = this.reachFor;
    const { K } = c;
    const p = this.position;
    c.t = Math.min(1, c.t + dt / 0.42);
    const e = c.t * c.t * (3 - 2 * c.t);
    p.set(c.x + (K.x - K.nx * 0.42 - c.x) * e, c.y + (wl - 1.3 - c.y) * e, c.z + (K.z - K.nz * 0.42 - c.z) * e);
    this.heading = lerpAngle(c.h, Math.atan2(K.nx, K.nz), Math.min(1, e * 1.25));
    this.object.rotation.set(0, this.heading, 0);
    this.velocity.set(0, 0, 0);
    this.waterY = wl;
    this.swimLie = damp(this.swimLie, 0, 9, dt);
    if (this.swim) this.swim.update(dt, 0, false, 0, wl - p.y);
    else this.poseSwim(dt, this.swimLie, 0.45);
    if (c.t < 1) return;
    this.stopSwim();
    if (!this.zieh) { // Ersatzfigur ohne Hochziehen
      this.climb = { x0: p.x, y0: p.y, z0: p.z, x: K.x + K.nx * 0.42, y: K.y, z: K.z + K.nz * 0.42, t: 0, dur: 0.8 };
      return;
    }
    K.h = this.heading;
    this.hoch = K;
    this.greifT = 0;
    this.standCar = null;
    this.zieh.start(K, p.y - K.y, (p.x - K.x) * K.nx + (p.z - K.z) * K.nz);
  }

  /** Einfache Ersatzfigur: gestreckt nach vorn, Arme ziehen, Beine schlagen (sonst schwimmen.js) */
  poseSwim(dt, lie, k) {
    const R = this.rig;
    const root = R.root;
    root.rotation.x = 1.12 * lie + 0.12;
    root.position.z = -0.85 * lie;
    const s = this.swimT * 5;
    const arm = Math.sin(s);
    R.anim.time += dt;
    const r = 14;
    const kick = Math.sin(this.swimT * 13) * 0.32 * k;
    R.legL.thigh.rotation.x = damp(R.legL.thigh.rotation.x, kick - 0.1, r, dt);
    R.legR.thigh.rotation.x = damp(R.legR.thigh.rotation.x, -kick - 0.1, r, dt);
    R.legL.knee.rotation.x = damp(R.legL.knee.rotation.x, 0.25 - kick * 0.6, r, dt);
    R.legR.knee.rotation.x = damp(R.legR.knee.rotation.x, 0.25 + kick * 0.6, r, dt);
    // Brustschwimmen: vorstrecken, seitlich zurückziehen
    const fwd = -1.6 - 0.9 * lie + (0.75 + 0.45 * lie) * Math.max(0, arm);
    const out = 0.25 + 0.75 * Math.max(0, Math.sin(s + 0.7)) * (0.5 + 0.5 * k);
    for (const [A, side] of [[R.armL, 1], [R.armR, -1]]) {
      A.shoulder.rotation.x = damp(A.shoulder.rotation.x, fwd, r, dt);
      A.shoulder.rotation.z = damp(A.shoulder.rotation.z, side * out, r, dt);
      A.elbow.rotation.x = damp(A.elbow.rotation.x, -0.25 - 0.7 * Math.max(0, arm), r, dt);
    }
    R.upper.rotation.x = damp(R.upper.rotation.x, 0, 8, dt);
    R.upper.rotation.y = damp(R.upper.rotation.y, 0, 8, dt);
    R.head.rotation.x = -0.7 * lie; // Blick nach vorn
    R.hips.position.y = damp(R.hips.position.y, 0.95, 10, dt);
  }

  // ---------- Hochziehen (hochziehen.js)

  /** Kante in Laufrichtung (im Stand: Blickrichtung), an der man sich hochziehen kann */
  vorKante(mx, mz, mag, world) {
    const p = this.position;
    const dx = mag > 0.3 ? mx / mag : Math.sin(this.heading);
    const dz = mag > 0.3 ? mz / mag : Math.cos(this.heading);
    return kante(world, p, this.onGround ? p.y : Math.min(this.absprung, p.y), dx, dz);
  }

  /** Ist eine Kante in Reichweite? Dann zugreifen. */
  greifen(mx, mz, mag, world) {
    if (!world.oberkante || this.aimHeading !== null) return false;
    const p = this.position;
    const K = this.vorKante(mx, mz, mag, world);
    if (!K) return false;
    K.h = this.heading;
    this.hoch = K;
    this.greifT = 0;
    this.standCar = null;
    if (K.car) K.c0 = { x: K.car.x, z: K.car.z };
    this.zieh.start(K, p.y - K.y, (p.x - K.x) * K.nx + (p.z - K.z) * K.nz);
    return true;
  }

  updateHoch(dt, world) {
    const K = this.hoch;
    const Z = this.zieh;
    const p = this.position;
    // Auto fährt weg oder jemand hat die Figur versetzt: loslassen
    if (K.car && Math.hypot(K.car.x - K.c0.x, K.car.z - K.c0.z) > 0.25) return this.lassLos();
    if (Math.hypot(p.x - K.x, p.z - K.z) > 2.5) return this.lassLos();
    if (K.boot) { K.fest ??= K.y - K.boot.hoch; K.y = K.fest + K.boot.hoch; } // das Boot schaukelt
    const J = Z.schritt(dt);
    p.set(K.x + K.nx * J.z, K.y + J.y, K.z + K.nz * J.z);
    this.heading = lerpAngle(this.heading, Math.atan2(K.nx, K.nz), 1 - Math.exp(-14 * dt));
    this.object.rotation.set(0, this.heading, 0);
    this.velocity.set(0, 0, 0);
    this.onGround = true;
    this.raised = false;
    if (!Z.gegriffen && Z.t >= Z.griffT) { Z.gegriffen = true; this.griffe++; this.onGriff?.(K); }
    Z.pose(dt);
    if (Z.t < Z.dauer) return;
    this.lassLos(K.drueber ? 1.6 : 0);
    if (!K.drueber) {
      p.y = Math.max(K.y - 0.3, this.supportBelow(world, p.x, p.z, p.y + 0.4));
      this.onGround = true;
      this.raised = true;
      this.velocity.set(0, 0, 0);
    }
  }

  /** Hochziehen beenden (oben, drüber oder unterbrochen) */
  lassLos(vor = 0) {
    const K = this.hoch;
    if (!K) return;
    this.hoch = null;
    this.greifT = 0;
    this.absprung = this.position.y;
    this.velocity.set(K.nx * vor, 0, K.nz * vor);
    this.onGround = false;
    if (this.gang) { this.rig.walk.b = 0; this.gang.gy.first = true; }
  }

  // ---------- Leitern

  /** Schwimmend an die Leiter heran: aufrichten, umdrehen, zugreifen */
  swimToLadder(dt, wl) {
    const c = this.reachFor;
    const { L } = c;
    const p = this.position;
    c.t = Math.min(1, c.t + dt / 0.75);
    const e = c.t * c.t * (3 - 2 * c.t);
    const at = ABSTAND + 0.06;
    p.set(c.x + (L.x + L.nx * at - c.x) * e, c.y + (wl - 1.35 - c.y) * e, c.z + (L.z + L.nz * at - c.z) * e);
    this.heading = lerpAngle(c.h, Math.atan2(-L.nx, -L.nz), Math.min(1, e * 1.25));
    this.object.rotation.set(0, this.heading, 0);
    this.velocity.set(0, 0, 0);
    this.waterY = wl;
    this.swimLie = damp(this.swimLie, 0, 4, dt);
    if (this.swim) this.swim.update(dt, 0, false, 0, wl - p.y);
    else this.poseSwim(dt, this.swimLie, 0.45);
    if (c.t >= 1) this.grab(L);
  }

  /** Leiter fassen: von unten (Wasser, Boden) oder von oben (top) */
  grab(L, top = false) {
    const p = this.position;
    if (this.swimming) this.stopSwim();
    this.reachFor = null;
    const lo = -L.n;
    const u = top ? 2 : Math.max(lo, Math.min(-2, Math.ceil((p.y - L.y1) / SPROSSE - 0.4)));
    const A = this.ladder = new Aufstieg(L, u);
    const to = A.place(_probe);
    const d = Math.hypot(to.x - p.x, to.z - p.z);
    A.go = { x: p.x, y: p.y, z: p.z, h: this.heading, t: 0, dur: top ? Math.max(0.35, d / 2.4) : 0.28 };
    A.top = top;
    if (top) A.v = -0.5;
    this.standCar = null;
    this.onGround = true;
    if (!top) this.kletter?.start();
  }

  /** Loslassen: abspringen (push) oder einfach fallen */
  dropLadder(push = 0) {
    this.lassLos();
    const A = this.ladder;
    this.reachFor = null;
    if (!A) return;
    this.ladder = null;
    this.kletter?.stop();
    const { L } = A;
    this.velocity.set(L.nx * push, push ? 2.2 : 0, L.nz * push);
    this.onGround = false;
    if (this.gang) { this.rig.walk.b = 0; this.gang.gy.first = true; }
  }

  updateLadder(dt, mx, mz, fast, jump, world) {
    const A = this.ladder;
    const { L } = A;
    const p = this.position;
    const face = Math.atan2(-L.nx, -L.nz);
    const to = A.place(_probe);
    const g = A.go;
    if (!g && p.distanceToSquared(to) > 4) return this.dropLadder(); // woandershin versetzt
    const x0 = p.x;
    const z0 = p.z;
    if (g) {
      g.t = Math.min(1, g.t + dt / g.dur);
      const e = g.t * g.t * (3 - 2 * g.t);
      p.set(g.x + (to.x - g.x) * e, g.y + (to.y - g.y) * e, g.z + (to.z - g.z) * e);
      this.heading = lerpAngle(g.h, face, A.top ? Math.max(0, e * 1.6 - 0.6) : e);
      if (g.t >= 1) { A.go = null; if (A.top) this.kletter?.start(); }
      this.object.rotation.set(0, this.heading, 0);
      if (A.top) { // oben erst an die Kante treten
        this.velocity.set((p.x - x0) / Math.max(dt, 1e-3), 0, (p.z - z0) / Math.max(dt, 1e-3));
        this.animate(dt, Math.hypot(this.velocity.x, this.velocity.z), world);
        if (!A.go) this.velocity.set(0, 0, 0);
        return;
      }
    } else {
      if (jump) return this.dropLadder(3);
      let want = this.stick ?? -(mx * L.nx + mz * L.nz);
      if (A.top) { // nach dem Übersteigen von oben: erst unter die Kante, dann gilt der Joystick
        if (A.u > -1.4) want = -0.7; else if (Math.abs(want) < 0.2 || want < 0 || A.u < -2) A.top = false; else want = 0;
      }
      const end = A.move(dt, want, fast);
      if (A.rung) this.rungs++;
      A.place(p);
      this.heading = face;
      this.object.rotation.set(0, face, 0);
      if (end === 'top') {
        this.ladder = null;
        this.kletter?.stop();
        p.y = Math.max(p.y, this.supportBelow(world, p.x, p.z, p.y + 0.4));
        this.velocity.set(0, 0, 0);
        this.onGround = true;
        if (this.gang) { this.rig.walk.b = 0; this.gang.gy.first = true; }
        return;
      }
      // unten: ins Wasser gleiten oder absteigen
      const wl = world.waterLevelAt ? world.waterLevelAt(p.x, p.z) : null;
      if (wl !== null && A.v < 0 && p.y < wl - 1.25 && world.waterDepthAt(p.x, p.z, p.y) > SWIM_DEPTH) return this.dropLadder();
      if (end === 'bottom' && want < 0) { this.dropLadder(); return; }
      // unter der Leiter liegt ein Boot: auf dem Deck absteigen
      const deck = want < 0 && !A.top && world.bootAt ? world.bootAt(p.x, p.z, p.y + 0.3) : null;
      if (deck && deck.y > p.y - 0.02) {
        this.dropLadder();
        p.y = deck.y;
        this.velocity.set(0, 0, 0);
        this.onGround = true;
        return;
      }
    }
    this.velocity.set(0, 0, 0);
    this.onGround = true;
    this.raised = false;
    if (this.kletter) return this.kletter.update(dt, A.u, Math.max(-1, Math.min(1, A.v / 3)), A.L.griff);
    // einfache Ersatzfigur
    animateRig(this.rig, dt, Math.min(3, Math.abs(A.v)), true, RUN_SPEED);
    const r = Math.sin(A.u * Math.PI) * 0.4;
    this.rig.armL.shoulder.rotation.x = -2.4 + r;
    this.rig.armR.shoulder.rotation.x = -2.4 - r;
  }

  stopSwim() {
    this.swimming = false;
    this.atWall = false;
    this.reachFor = null;
    this.swimLie = 0;
    if (this.swim) return this.swim.stop();
    this.rig.root.rotation.x = 0;
    this.rig.root.position.z = 0;
    this.rig.head.rotation.x = 0;
  }

  /** Aus dem Wasser über eine niedrige Kante: erst an der Wand hoch, dann darüber. */
  updateClimb(dt) {
    const c = this.climb;
    if (this.swimming) this.stopSwim();
    c.t = Math.min(1, c.t + dt / c.dur);
    const up = Math.min(1, c.t / 0.72);
    const over = Math.max(0, (c.t - 0.62) / 0.38);
    const e = over * over * (3 - 2 * over);
    this.position.set(c.x0 + (c.x - c.x0) * e, c.y0 + (c.y - c.y0) * Math.sin((up * Math.PI) / 2) + 0.1 * Math.sin(Math.PI * c.t), c.z0 + (c.z - c.z0) * e);
    this.velocity.set(0, 0, 0);
    this.onGround = true;
    this.object.rotation.set(0, this.heading, 0);
    const R = this.rig;
    animateRig(R, dt, 3.2, true, RUN_SPEED);
    const reach = Math.sin(R.anim.phase) * 0.5;
    R.armL.shoulder.rotation.x = -2.5 + reach + e * 2.2;
    R.armR.shoulder.rotation.x = -2.5 - reach + e * 2.2;
    if (c.t >= 1) {
      this.climb = null;
      this.position.y = c.y;
    }
  }

  /** Gehen, Laufen, Stehen, Springen. Ohne world (Treppe am Jet) läuft die Figur mit speed geradeaus. */
  animate(dt, speed, world = null) {
    if (!this.gang) return animateRig(this.rig, dt, speed, this.onGround, RUN_SPEED);
    const p = this.position;
    const o = this.gangIn || (this.gangIn = {});
    let vx = 0;
    let vz = speed;
    if (world) {
      const s = Math.sin(this.heading);
      const c = Math.cos(this.heading);
      vx = this.velocity.x * c - this.velocity.z * s;
      vz = this.velocity.x * s + this.velocity.z * c;
      this.groundFn ||= (x, z) => this.supportBelow(this.groundWorld, x, z, this.position.y + 0.45);
      this.groundWorld = world;
    }
    Object.assign(o, { onGround: this.onGround, vy: this.velocity.y, heading: this.heading, x: p.x, y: p.y, z: p.z, ground: world && !this.standCar ? this.groundFn : null, still: this.aimHeading !== null });
    this.gang.update(dt, vx, vz, o);
  }
}
