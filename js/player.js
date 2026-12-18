import * as THREE from 'three';
import { LUCAS, buildTemplate, instantiate, animateRig } from './character.js';

const RUN_SPEED = 6.5;      // Joystick voll ausgelenkt
const SPRINT_SPEED = 10.5;
const GRAVITY = 28;
const JUMP_VELOCITY = 8.5;
const RADIUS = 0.35;
const STEP_HEIGHT = 0.3;
const LEDGE = 0.6;        // im Sprung: so weit unter den Füßen darf eine Kante sein, um noch draufzukommen
const LAND_SNAP = 0.15;   // beim Herunterfallen so knapp über einer Fläche: schon aufsetzen (schmale Mauern)
const BODY_HEIGHT = 1.95;  // Kopfhöhe für Kollisionen (Flügel, Leitwerke)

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

    this.rig = instantiate(buildTemplate(spec));
    this.object.add(this.rig.root);
    this.object.rotation.y = this.heading;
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

  update(dt, mx, mz, sprint, jump, world) {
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
    const wet = world.waterDepthAt ? world.waterDepthAt(this.position.x, this.position.z) : 0;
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

    if (jump && this.onGround) {
      this.velocity.y = JUMP_VELOCITY;
      this.onGround = false;
    }
    this.velocity.y -= GRAVITY * dt;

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

    this.animate(dt, hSpeed);
  }

  animate(dt, speed) {
    animateRig(this.rig, dt, speed, this.onGround, RUN_SPEED);
  }
}
