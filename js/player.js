import * as THREE from 'three';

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
  constructor() {
    this.object = new THREE.Group();
    this.position = this.object.position;
    this.velocity = new THREE.Vector3();
    this.heading = Math.PI; // Modell schaut nach +Z, PI = nach -Z
    this.onGround = true;
    this.phase = 0;
    this.time = 0;
    this.buildModel();
    this.object.rotation.y = this.heading;
  }

  buildModel() {
    const mat = (color) => new THREE.MeshStandardMaterial({ color, roughness: 0.75 });
    const skin = mat(0xc98d5e);
    const shirt = mat(0xf2f2f2);
    const jacket = mat(0x2f6fd6);
    const pants = mat(0x2a2f3d);
    const shoes = mat(0x16181d);
    const hair = mat(0x241710);
    const dark = mat(0x111111);

    const add = (geo, material, parent, x = 0, y = 0, z = 0) => {
      const m = new THREE.Mesh(geo, material);
      m.position.set(x, y, z);
      m.castShadow = true;
      m.receiveShadow = true;
      parent.add(m);
      return m;
    };

    // Unterkörper (Hüfte + Beine)
    const hips = new THREE.Group();
    hips.position.y = 0.95;
    this.object.add(hips);
    this.hips = hips;
    add(new THREE.BoxGeometry(0.42, 0.2, 0.25), pants, hips, 0, 0.02, 0);

    const legGeo = new THREE.CapsuleGeometry(0.095, 0.7, 4, 10);
    const shoeGeo = new THREE.BoxGeometry(0.17, 0.11, 0.3);
    const makeLeg = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.11 * side, 0, 0);
      hips.add(pivot);
      add(legGeo, pants, pivot, 0, -0.44, 0);
      add(shoeGeo, shoes, pivot, 0, -0.895, 0.05);
      return pivot;
    };
    this.legL = makeLeg(1);
    this.legR = makeLeg(-1);

    // Oberkörper (dreht/neigt sich separat)
    const upper = new THREE.Group();
    hips.add(upper);
    this.upper = upper;
    add(new THREE.BoxGeometry(0.46, 0.56, 0.26), shirt, upper, 0, 0.41, 0);
    // offene Jacke: zwei Hälften links/rechts + Rücken
    add(new THREE.BoxGeometry(0.15, 0.58, 0.29), jacket, upper, 0.17, 0.41, 0);
    add(new THREE.BoxGeometry(0.15, 0.58, 0.29), jacket, upper, -0.17, 0.41, 0);
    add(new THREE.BoxGeometry(0.46, 0.58, 0.05), jacket, upper, 0, 0.41, -0.125);
    add(new THREE.CylinderGeometry(0.07, 0.08, 0.1, 10), skin, upper, 0, 0.74, 0);

    const head = new THREE.Group();
    head.position.y = 0.92;
    upper.add(head);
    this.head = head;
    add(new THREE.BoxGeometry(0.28, 0.32, 0.29), skin, head);
    add(new THREE.BoxGeometry(0.3, 0.09, 0.31), hair, head, 0, 0.17, -0.01);
    add(new THREE.BoxGeometry(0.3, 0.22, 0.07), hair, head, 0, 0.06, -0.13);
    const eyeGeo = new THREE.BoxGeometry(0.05, 0.035, 0.01);
    add(eyeGeo, dark, head, 0.065, 0.03, 0.146);
    add(eyeGeo, dark, head, -0.065, 0.03, 0.146);
    // Sonnenbrille-Steg für etwas Charakter
    add(new THREE.BoxGeometry(0.2, 0.012, 0.01), dark, head, 0, 0.04, 0.147);

    const armGeo = new THREE.CapsuleGeometry(0.065, 0.48, 4, 10);
    const sleeveGeo = new THREE.BoxGeometry(0.16, 0.36, 0.17);
    const handGeo = new THREE.SphereGeometry(0.07, 10, 8);
    const makeArm = (side) => {
      const pivot = new THREE.Group();
      pivot.position.set(0.31 * side, 0.64, 0);
      pivot.rotation.z = 0.08 * side;
      upper.add(pivot);
      add(armGeo, skin, pivot, 0, -0.3, 0);
      add(sleeveGeo, jacket, pivot, 0, -0.16, 0);
      add(handGeo, skin, pivot, 0, -0.62, 0);
      return pivot;
    };
    this.armL = makeArm(1);
    this.armR = makeArm(-1);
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
    const t = Math.min(speed / RUN_SPEED, 1.4); // 0 = steht, 1 = rennt
    let legL, legR, armL, armR, lean, bob, armOut;

    if (this.onGround) {
      // Schrittfrequenz: längere Schritte bei höherem Tempo
      this.phase += dt * speed * (3.4 / (1 + speed * 0.09));
      const amp = 0.15 + 0.6 * Math.min(t, 1.15);
      const s = speed > 0.15 ? Math.sin(this.phase) : 0;
      legL = s * amp;
      legR = -s * amp;
      armL = -s * amp * 0.85;
      armR = s * amp * 0.85;
      lean = 0.12 * t;
      bob = speed > 0.15
        ? Math.abs(Math.cos(this.phase)) * 0.05 * Math.min(t, 1.2)
        : Math.sin(this.time * 2.2) * 0.008; // Atmen im Stand
      armOut = 0;
    } else {
      // Sprungpose
      legL = 0.55;
      legR = -0.25;
      armL = -0.6;
      armR = -0.6;
      lean = 0.05;
      bob = 0;
      armOut = 0.35;
    }

    const r = 18;
    this.legL.rotation.x = damp(this.legL.rotation.x, legL, r, dt);
    this.legR.rotation.x = damp(this.legR.rotation.x, legR, r, dt);
    this.armL.rotation.x = damp(this.armL.rotation.x, armL, r, dt);
    this.armR.rotation.x = damp(this.armR.rotation.x, armR, r, dt);
    this.armL.rotation.z = damp(this.armL.rotation.z, 0.08 + armOut, 10, dt);
    this.armR.rotation.z = damp(this.armR.rotation.z, -0.08 - armOut, 10, dt);
    this.upper.rotation.x = damp(this.upper.rotation.x, lean, 8, dt);
    this.hips.position.y = damp(this.hips.position.y, 0.95 + bob, 20, dt);
  }
}
