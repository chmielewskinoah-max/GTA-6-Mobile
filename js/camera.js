import * as THREE from 'three';

// Third-Person-Kamera, die um den Spieler (oder das Auto) kreist und nicht in
// Gebäude, Palmen oder Bäume clippt.

const PITCH_MIN = -0.35;
const PITCH_MAX = 1.25;
const CAM_RADIUS = 0.3;   // "Dicke" der Kamera für die Kollision
// Nahebene: je weiter weg, desto genauer ist der Tiefenpuffer in der Ferne (sonst flackern
// Fenster, Rahmen, Schilder und Straßen auf Gebäuden und Gelände weit weg). Ist etwas nah an der
// Kamera (Wand, Boden, Decke, das eigene Auto), wird sie kleiner, damit nichts abgeschnitten wird.
const NEAR_MAX = 0.7;
const NEAR_MIN = 0.1;
const PROBE = 1.4;        // so weit wird nach Wänden neben der Kamera gesucht

const MODES = {
  foot: { height: 1.6, distance: 5.2, minDist: 0.35 },
  car: { height: 1.7, distance: 8.5, minDist: 1.2 },
  sled: { height: 1.55, distance: 6.6, minDist: 1.2 },      // Schneemobil
  ski: { height: 1.45, distance: 5.6, minDist: 0.8 },       // Skifahren (skiing.js)
  groomer: { height: 3.6, distance: 15, minDist: 3 },       // Pistenraupe: höher und weiter hinten
  // Lifte: weiter weg, zoombar (zwei Finger / Mausrad) und fest mit dem Fahrzeug mitgeführt
  lift: { height: 1.35, distance: 7.5, minDist: 0.8, ride: true },   // Sessel / Schlepplift
  gondola: { height: 1.3, distance: 9.5, minDist: 0.8, ride: true },  // Gondel: Kabine mittig im Bild
  rad: { height: 1.1, distance: 7.5, minDist: 0.8, ride: true },       // Riesenrad (radfahrt.js)
};
const ZOOM_MIN = 0.35;      // Lift-Zoom: Faktor auf den Abstand
const ZOOM_MAX = 2.4;

export class ThirdPersonCamera {
  constructor(camera, world) {
    this.camera = camera;
    this.world = world;
    this.yaw = 0;          // 0 = Kamera steht auf +Z hinter dem Spieler und blickt nach -Z
    this.pitch = 0.28;
    this.mode = MODES.foot;
    this.distance = this.mode.distance;
    this.currentDist = this.distance;
    this.target = new THREE.Vector3();
    this.dir = new THREE.Vector3();
    this.initialized = false;
    this.idle = 0;         // Sekunden ohne Kamera-Wischen (für das Mitdrehen im Auto)
    this.follow = null;    // Blickrichtung, hinter der die Kamera im Auto einschwenkt
    this.indoor = 0;       // > 0: in einem Gebäude – höchstens so weit weg (m)
    this.probe = new THREE.Vector3();
    // Zielen (Waffen): aim 0..1 = näher heran, side = Blickpunkt seitlich neben dem Kopf (m)
    this.aim = 0;
    this.aimDist = 2.8;
    this.side = 0;
    this.sideCur = 0;
    this.frei = false;                  // Riesenrad mit eigenen Augen: auch nach oben schauen
    this.pitchMin = PITCH_MIN;          // beim Zielen weiter nach oben schauen
    this.pivot = new THREE.Vector3();   // Punkt, auf den die Kamera schaut (Bildmitte)
    this.right = new THREE.Vector3();
    this.rideZoom = 1;                  // Lift-Zoom (bleibt für die nächste Fahrt erhalten)
    this.lastFocus = new THREE.Vector3();
  }

  setMode(name) {
    this.mode = MODES[name];
    this.distance = this.mode.distance * (this.mode.ride ? this.rideZoom : 1);
    if (name === 'car' || name === 'sled') this.pitch = Math.min(Math.max(this.pitch, 0.18), 0.4);
    if (name === 'groomer') this.pitch = Math.min(Math.max(this.pitch, 0.25), 0.5);
  }

  /** Lift: heran- (f < 1) oder herauszoomen (f > 1). */
  zoom(f) {
    if (!this.mode.ride || !Number.isFinite(f) || f <= 0 || f === 1) return;
    this.rideZoom = THREE.MathUtils.clamp(this.rideZoom * f, ZOOM_MIN, ZOOM_MAX);
    this.distance = this.mode.distance * this.rideZoom;
  }

  rotate(dx, dy) {
    if (dx || dy) this.idle = 0;
    this.yaw -= dx;
    // unter der Grenze (nach dem Zielen) darf es nur zurück nach oben gehen
    this.pitch = THREE.MathUtils.clamp(this.pitch + dy, Math.min(this.pitchMin - (this.schwimmt ? 0.4 : 0), this.pitch), PITCH_MAX);
  }

  /** Vorwärts- und Rechtsvektor der Kamera auf der Bodenebene. */
  basis() {
    const s = Math.sin(this.yaw);
    const c = Math.cos(this.yaw);
    return { fx: -s, fz: -c, rx: c, rz: -s };
  }

  /**
   * @param focus     Punkt am Boden, um den die Kamera kreist
   * @param followYaw optional: Richtung, in die das Auto fährt – die Kamera schwenkt
   *                  automatisch dahinter, wenn man eine Weile nicht wischt
   * @param extraDist zusätzlicher Abstand (z. B. bei hoher Geschwindigkeit)
   * @param followStrength 0..1: wie kräftig die Kamera einschwenkt (0 = gar nicht)
   */
  update(dt, focus, followYaw = null, extraDist = 0, followStrength = 1) {
    if (!Number.isFinite(focus.x + focus.y + focus.z)) return; // ungültiger Fokus: Bild lieber stehen lassen
    if (!Number.isFinite(this.yaw + this.pitch)) { this.yaw = 0; this.pitch = 0.28; }
    if (!Number.isFinite(this.target.x + this.target.y + this.target.z + this.currentDist)) {
      this.initialized = false;
      this.currentDist = this.distance;
    }
    if (followYaw !== null && !Number.isFinite(followYaw)) followYaw = null;
    if (!Number.isFinite(extraDist)) extraDist = 0;
    this.idle += dt;
    if (followYaw !== null && followStrength > 0 && this.idle > 1.2) {
      let d = followYaw + Math.PI - this.yaw;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      this.yaw += d * (1 - Math.exp(-dt * 3.5 * followStrength));
      this.pitch += (0.26 - this.pitch) * (1 - Math.exp(-dt * 1.5 * followStrength));
    }

    // nach dem Zielen weich zurück in den normalen Bereich
    const pMin = this.pitchMin - (this.schwimmt ? 0.4 : 0); // beim Schwimmen darf die Kamera abtauchen
    if (this.pitch < pMin) this.pitch += (pMin - this.pitch) * (1 - Math.exp(-dt * 5));

    const desiredX = focus.x;
    let desiredY = focus.y + this.mode.height + 0.12 * this.aim; // beim Zielen etwas höher: Waffe über der Schulter sichtbar
    // unter einer Brücke / in Räumen: Blickpunkt unter der Decke halten
    const ceil0 = this.world.ceilingAt ? this.world.ceilingAt(focus.x, focus.z, focus.y) : Infinity;
    if (desiredY > ceil0 - 0.3) desiredY = Math.max(focus.y + 0.6, ceil0 - 0.3);
    const desiredZ = focus.z;

    if (!this.initialized) {
      this.target.set(desiredX, desiredY, desiredZ);
      this.initialized = true;
    } else {
      // im Lift fährt der Blickpunkt fest mit (auch bei 8×) – geglättet wird nur der Rest
      if (this.mode.ride && this.lastFocus.distanceToSquared(focus) < 400) {
        this.target.x += focus.x - this.lastFocus.x;
        this.target.y += focus.y - this.lastFocus.y;
        this.target.z += focus.z - this.lastFocus.z;
      }
      const k = 1 - Math.exp(-dt * 14);
      this.target.x += (desiredX - this.target.x) * k;
      this.target.z += (desiredZ - this.target.z) * k;
      // vertikal etwas träger, damit Sprünge nicht ruckeln
      this.target.y += (desiredY - this.target.y) * (1 - Math.exp(-dt * 8));
    }
    this.lastFocus.copy(focus);

    const cp = Math.cos(this.pitch);
    this.dir.set(Math.sin(this.yaw) * cp, Math.sin(this.pitch), Math.cos(this.yaw) * cp);

    // Schulterblick: Blickpunkt seitlich neben den Kopf – nicht in eine Wand hinein
    const pv = this.pivot.copy(this.target);
    let sideWant = this.side;
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    if (sideWant > 0.001) {
      const wall = this.world.raycast(this.target, this.right, sideWant + 0.35);
      if (wall !== null) sideWant = Math.max(0, wall - 0.35);
    }
    this.sideCur = sideWant < this.sideCur ? sideWant : this.sideCur + (sideWant - this.sideCur) * (1 - Math.exp(-dt * 6));
    if (this.sideCur > 0.001) pv.addScaledVector(this.right, this.sideCur);

    // Kollision: Strahl vom Spieler zur Kamera gegen Gebäude prüfen (in Räumen näher dran)
    const dist0 = this.distance + (Math.min(this.aimDist, this.distance) - this.distance) * this.aim;
    const maxDist = (this.indoor ? Math.min(dist0, this.indoor) : dist0) + extraDist;
    let hit = this.world.raycast(pv, this.dir, maxDist + CAM_RADIUS);
    // unten an einer Kaimauer: vor der Mauer bleiben, nicht oben auf den Kai springen
    const mauer = this.world.stufe ? this.world.stufe(pv, this.dir, maxDist + CAM_RADIUS) : null;
    if (mauer !== null && (hit === null || mauer < hit)) hit = mauer;
    // Abstand zur Wand halten – auch wenn das sehr nah am Spieler bedeutet
    const wanted = hit === null ? maxDist : Math.max(Math.min(this.mode.minDist, maxDist), Math.min(maxDist, hit - CAM_RADIUS - 0.1));
    if (wanted < this.currentDist && !(this.mode.ride && hit === null)) {
      this.currentDist = wanted; // sofort ran, damit man nie in die Wand schaut
    } else {
      // (Lift-Zoom ohne Hindernis: weich in beide Richtungen)
      this.currentDist += (wanted - this.currentDist) * (1 - Math.exp(-dt * (this.mode.ride ? 8 : 4)));
    }

    const cam = this.camera;
    cam.position.copy(pv).addScaledVector(this.dir, this.currentDist);
    // seitlich aus Hindernissen herausschieben (Wände bei flachem Winkel, Palmen, Baumkronen)
    this.world.pushCamera(cam.position, CAM_RADIUS);
    let minY = this.world.groundHeightAt(cam.position.x, cam.position.z, cam.position.y) + 0.25;
    const wl = this.world.waterLevelAt?.(cam.position.x, cam.position.z) ?? null;
    if (wl !== null && minY < wl + 0.3) {
      // Wasser: darüber bleiben. Wer schwimmt und die Kamera weit genug senkt, schaut unter die Oberfläche (nie genau dazwischen)
      const o = wl + (this.world.waveAt?.(cam.position.x, cam.position.z) || 0);
      this.taucht = !!this.schwimmt && minY < o - 0.6 && cam.position.y < o + (this.taucht ? 0.1 : -0.1);
      if (this.taucht) cam.position.y = Math.max(minY, Math.min(cam.position.y, o - 0.4)); else minY = Math.max(minY, o + 0.3);
    } else this.taucht = false;
    if (cam.position.y < minY) cam.position.y = minY;
    // nicht durch Brückenunterseiten und Zimmerdecken nach oben
    let ceil = Infinity;
    if (this.world.ceilingAt) {
      ceil = this.world.ceilingAt(cam.position.x, cam.position.z, focus.y);
      if (cam.position.y > ceil - 0.25) cam.position.y = Math.max(minY, ceil - 0.25);
    }
    cam.lookAt(pv);
    this.updateNear(minY - 0.25, ceil);
  }

  /** Nahebene so weit weg wie möglich, ohne Nahes abzuschneiden. */
  updateNear(groundY, ceil) {
    const cam = this.camera;
    const p = cam.position;
    let n = NEAR_MAX;
    if (this.indoor) n = NEAR_MIN;
    // Abstand zum Blickpunkt (Spieler bzw. Auto liegen dazwischen)
    n = Math.min(n, this.currentDist * 0.12);
    // Boden und Decke
    n = Math.min(n, (p.y - groundY) * 0.5, (ceil - p.y) * 0.5);
    // Wände und Hindernisse neben der Kamera: Probe ein Stück herausschieben lassen
    if (n > NEAR_MIN) {
      this.probe.copy(p);
      this.world.pushCamera(this.probe, PROBE);
      const moved = this.probe.distanceTo(p);
      if (moved > 0.001) n = Math.min(n, Math.max(0, PROBE - moved) * 0.5);
    }
    n = THREE.MathUtils.clamp(n, NEAR_MIN, NEAR_MAX);
    if (Math.abs(n - cam.near) > 0.005) {
      cam.near = n;
      cam.updateProjectionMatrix();
    }
  }

  /** true, wenn die Kamera so nah ist, dass sie im Kopf des Spielers stecken würde. */
  get tooClose() {
    return this.camera.position.distanceTo(this.target) < 0.6;
  }
}
