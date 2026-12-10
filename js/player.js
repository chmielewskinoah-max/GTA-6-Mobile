import * as THREE from 'three';
import { LUCAS, buildTemplate, instantiate, animateRig } from './character.js';

const RUN_SPEED = 6.5;      // Joystick voll ausgelenkt
const SPRINT_SPEED = 10.5;
const GRAVITY = 28;
const JUMP_VELOCITY = 8.5;
const RADIUS = 0.35;
const STEP_HEIGHT = 0.3;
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

    this.rig = instantiate(buildTemplate(spec));
    this.object.add(this.rig.root);
    this.object.rotation.y = this.heading;
  }

  /**
   * @param mx,mz  gewünschte Bewegungsrichtung in Weltkoordinaten (Länge 0..1)
   */
  update(dt, mx, mz, sprint, jump, world) {
    let mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; mag = 1; }

    // im flachen Wasser (Teich, Bach) langsamer waten
    const wet = world.waterDepthAt ? world.waterDepthAt(this.position.x, this.position.z) : 0;
    const maxSpeed = (sprint ? SPRINT_SPEED : RUN_SPEED) * (wet > 0.15 ? Math.max(0.45, 1 - wet * 0.8) : 1);
    const targetSpeed = maxSpeed * mag;
    const tvx = mag > 0 ? (mx / mag) * targetSpeed : 0;
    const tvz = mag > 0 ? (mz / mag) * targetSpeed : 0;

    const accel = this.onGround ? 12 : 2.5;
    this.velocity.x = damp(this.velocity.x, tvx, accel, dt);
    this.velocity.z = damp(this.velocity.z, tvz, accel, dt);

    if (jump && this.onGround) {
      this.velocity.y = JUMP_VELOCITY;
      this.onGround = false;
    }
    this.velocity.y -= GRAVITY * dt;

    // horizontale Bewegung + Kollision
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
    world.resolveCollisions(this.position, RADIUS, BODY_HEIGHT);

    // vertikale Bewegung + Boden
    this.position.y += this.velocity.y * dt;
    const ground = world.groundHeightAt(this.position.x, this.position.z, this.position.y + STEP_HEIGHT);
    if (this.position.y <= ground) {
      this.position.y = ground;
      this.velocity.y = 0;
      this.onGround = true;
    } else if (this.onGround && this.velocity.y <= 0 && this.position.y - ground < STEP_HEIGHT) {
      // Bordsteinkante runter: am Boden kleben bleiben
      this.position.y = ground;
      this.velocity.y = 0;
    } else {
      this.onGround = false;
    }

    // Blickrichtung
    const hSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    if (mag > 0.05) {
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
