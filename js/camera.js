import * as THREE from 'three';

// Third-Person-Kamera, die um den Spieler kreist und nicht in Gebäude clippt.

const PITCH_MIN = -0.35;
const PITCH_MAX = 1.25;
const TARGET_HEIGHT = 1.6;

export class ThirdPersonCamera {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.yaw = 0;          // 0 = Kamera steht auf +Z hinter dem Spieler und blickt nach -Z
    this.pitch = 0.28;
    this.distance = 5.2;
    this.currentDist = this.distance;
    this.target = new THREE.Vector3();
    this.dir = new THREE.Vector3();
    this.initialized = false;
  }

  rotate(dx, dy) {
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy, PITCH_MIN, PITCH_MAX);
  }

  /** Vorwärts- und Rechtsvektor der Kamera auf der Bodenebene. */
  basis() {
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    return { fx: -s, fz: -c, rx: c, rz: -s };
  }

  update(dt, playerPos) {
    const desiredX = playerPos.x;
    const desiredY = playerPos.y + TARGET_HEIGHT;
    const desiredZ = playerPos.z;

    if (!this.initialized) {
      this.target.set(desiredX, desiredY, desiredZ);
      this.initialized = true;
    } else {
      const k = 1 - Math.exp(-dt * 14);
      this.target.x += (desiredX - this.target.x) * k;
      this.target.z += (desiredZ - this.target.z) * k;
      // vertikal etwas träger, damit Sprünge nicht ruckeln
      this.target.y += (desiredY - this.target.y) * (1 - Math.exp(-dt * 8));
    }

    const cp = Math.cos(this.pitch);
    this.dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);

    // Kollision: Strahl vom Spieler zur Kamera gegen Gebäude prüfen
    const hit = this.world.raycast(this.target, this.dir, this.distance);
    const wanted = hit === null ? this.distance : Math.max(0.6, hit - 0.25);
    if (wanted < this.currentDist) {
      this.currentDist = wanted; // sofort ran, damit man nie in die Wand schaut
    } else {
      this.currentDist += (wanted - this.currentDist) * (1 - Math.exp(-dt * 4));
    }

    const cam = this.camera;
    cam.position.copy(this.target).addScaledVector(this.dir, this.currentDist);
    const minY = this.world.groundHeightAt(cam.position.x, cam.position.z) + 0.25;
    if (cam.position.y < minY) cam.position.y = minY;
    cam.lookAt(this.target);
  }
}
