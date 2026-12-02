import * as THREE from 'three';
import { createCharacter } from './character.js';

const RUN_SPEED = 6.5;      // Joystick voll ausgelenkt
const SPRINT_SPEED = 10.5;
const GRAVITY = 28;
const JUMP_VELOCITY = 8.5;
const RADIUS = 0.35;
const STEP_HEIGHT = 0.3;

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
  constructor(look) {
    this.object = new THREE.Group();
    this.position = this.object.position;
    this.velocity = new THREE.Vector3();
    this.heading = Math.PI; // Modell schaut nach +Z, PI = nach -Z
    this.onGround = true;
    this.phase = 0;
    this.time = 0;

    this.rig = createCharacter(look);
    this.object.add(this.rig.root);
    this.object.rotation.y = this.heading;
  }

  /**
   * @param mx,mz  gewünschte Bewegungsrichtung in Weltkoordinaten (Länge 0..1)
   */
  update(dt, mx, mz, sprint, jump, world) {
    this.time += dt;
    let mag = Math.hypot(mx, mz);
    if (mag > 1) { mx /= mag; mz /= mag; mag = 1; }

    const maxSpeed = sprint ? SPRINT_SPEED : RUN_SPEED;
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
    world.resolveCollisions(this.position, RADIUS);

    // vertikale Bewegung + Boden
    this.position.y += this.velocity.y * dt;
    const ground = world.groundHeightAt(this.position.x, this.position.z);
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
    this.object.rotation.y = this.heading;

    this.animate(dt, hSpeed);
  }

  animate(dt, speed) {
    const { hips, upper, head, legL, legR, armL, armR } = this.rig;
    const t = Math.min(speed / RUN_SPEED, 1.4); // 0 = steht, 1 = rennt
    const pose = {};

    if (this.onGround) {
      // Schrittfrequenz: längere Schritte bei höherem Tempo
      this.phase += dt * speed * (3.4 / (1 + speed * 0.09));
      const moving = speed > 0.15;
      const amp = 0.15 + 0.6 * Math.min(t, 1.15);
      const s = moving ? Math.sin(this.phase) : 0;
      // Knie beugen sich, während das Bein nach vorne schwingt
      const kneeAmp = moving ? 0.25 + 1.0 * Math.min(t, 1.2) : 0;
      pose.thighL = s * amp;
      pose.thighR = -s * amp;
      pose.kneeL = 0.05 + Math.max(0, Math.sin(this.phase + 0.9)) * kneeAmp;
      pose.kneeR = 0.05 + Math.max(0, Math.sin(this.phase + Math.PI + 0.9)) * kneeAmp;
      pose.armL = -s * amp * 0.85;
      pose.armR = s * amp * 0.85;
      pose.elbow = -(0.12 + 1.0 * Math.min(t, 1.2));
      pose.armOut = 0;
      pose.lean = 0.12 * t;
      pose.twist = s * 0.12 * Math.min(t, 1);
      pose.bob = moving
        ? Math.abs(Math.cos(this.phase)) * 0.05 * Math.min(t, 1.2)
        : Math.sin(this.time * 2.2) * 0.008; // Atmen im Stand
    } else {
      // Sprungpose
      Object.assign(pose, {
        thighL: -0.7, thighR: 0.2, kneeL: 1.1, kneeR: 0.5,
        armL: -0.7, armR: -0.5, elbow: -0.9, armOut: 0.3,
        lean: 0.08, twist: 0, bob: 0,
      });
    }

    const r = 18;
    legL.thigh.rotation.x = damp(legL.thigh.rotation.x, pose.thighL, r, dt);
    legR.thigh.rotation.x = damp(legR.thigh.rotation.x, pose.thighR, r, dt);
    legL.knee.rotation.x = damp(legL.knee.rotation.x, pose.kneeL, r, dt);
    legR.knee.rotation.x = damp(legR.knee.rotation.x, pose.kneeR, r, dt);
    armL.shoulder.rotation.x = damp(armL.shoulder.rotation.x, pose.armL, r, dt);
    armR.shoulder.rotation.x = damp(armR.shoulder.rotation.x, pose.armR, r, dt);
    armL.shoulder.rotation.z = damp(armL.shoulder.rotation.z, 0.1 + pose.armOut, 10, dt);
    armR.shoulder.rotation.z = damp(armR.shoulder.rotation.z, -0.1 - pose.armOut, 10, dt);
    armL.elbow.rotation.x = damp(armL.elbow.rotation.x, pose.elbow, 12, dt);
    armR.elbow.rotation.x = damp(armR.elbow.rotation.x, pose.elbow, 12, dt);
    upper.rotation.x = damp(upper.rotation.x, pose.lean, 8, dt);
    upper.rotation.y = damp(upper.rotation.y, pose.twist, 12, dt);
    head.rotation.y = damp(head.rotation.y, -pose.twist * 0.8, 12, dt);
    // Beim Rennen sinkt die Hüfte durch die gebeugten Knie etwas ab
    const crouch = this.onGround ? 0.03 * Math.min(t, 1.2) : 0;
    hips.position.y = damp(hips.position.y, 0.95 + pose.bob - crouch, 20, dt);
  }
}
