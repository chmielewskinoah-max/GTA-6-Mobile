import * as THREE from 'three';

// Durch die Fernrohre auf der Seebrücke schauen: runder Ausschnitt, umsehen mit Wischen, näher heran mit zwei
// Fingern oder Mausrad. Die Fernrohre selbst baut js/city/seebruecke.js.
//
// Gleiche Schnittstelle wie LiftRider und RadFahrt: driving.js behandelt es als `fahrt`.

const WEIT = 24; const NAH = 5.5;  // Sichtfeld in Grad
const DREH = 1.45;                 // so weit lässt es sich nach links und rechts drehen
const AUGE = 1.36;
const _d = new THREE.Vector3(); const _v = new THREE.Vector3();

export class Fernrohr {
  /** plaetze: [{ x, y, z, w, meer, auge }] – auge: hier steht die Kamera (Teleskop in der Wohnung: draußen vor dem Hochhaus, damit man die echte Stadt sieht); w = Blickrichtung (Winkel in der x-z-Ebene); boote: Segelboote mit nx, nz */
  constructor({ plaetze, tpCam, boote = [] }) {
    this.plaetze = [...plaetze]; this.onEnde = null; this.tpCam = tpCam; this.boote = boote; this.F = null; this.fov = WEIT; this.focus = new THREE.Vector3(); this.fade = 0; this.teleported = false; this.speed = 1;
  }

  get active() { return !!this.F; }

  get canControl() { return false; }

  get ich() { return !!this.F; }

  get aktion() { return 'Fertig'; }

  get titel() { return [this.F?.auge ? 'Teleskop' : 'Fernrohr', 'Wischen: umsehen · zwei Finger: Zoom']; }

  /** Sichtfeld der Kamera und dazu passend langsameres Umsehen */
  get sichtfeld() { return this.F ? this.fov : 0; }

  get lookMul() { return this.F ? (this.fov / 62) * (this.F.auge ? 0.8 : 1.2) : 1; }

  start(k, player) {
    const F = this.F = this.plaetze[k]; this.fov = WEIT * 0.8;
    const c = Math.cos(F.w); const s = Math.sin(F.w);
    player.velocity.set(0, 0, 0); player.standCar = null; player.position.set(F.x - c * 0.62, F.y, F.z - s * 0.62); player.heading = Math.atan2(c, s); player.object.rotation.set(0, player.heading, 0);
    this.yaw = Math.atan2(-c, -s); this.tpCam.yaw = this.yaw; this.tpCam.pitch = F.auge ? 0.2 : 0;
    if (F.meer) { // gleich auf das nächste Segelboot richten
      let best = 0; let bw = Infinity; for (const b of this.boote) { if (b.nx === undefined) continue; const dx = b.nx - F.x; const dz = b.nz - F.z; let a = Math.atan2(dz, dx) - F.w; a = Math.atan2(Math.sin(a), Math.cos(a)); const p = Math.hypot(dx, dz) * (1 + Math.abs(a)); if (Math.abs(a) < 1.1 && p < bw) { bw = p; best = a; } }
      this.tpCam.yaw -= best;
    } this.focus.copy(player.position); this.focus.y += 1.4;
  }

  zoom(f) { if (Number.isFinite(f) && f > 0 && f !== 1) this.fov = THREE.MathUtils.clamp(this.fov * f, this.F?.auge ? 3.2 : NAH, this.F?.auge ? 32 : WEIT); }

  kamera(cam) {
    const T = this.tpCam; let d = T.yaw - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
    T.yaw = this.yaw + THREE.MathUtils.clamp(d, -DREH, DREH); const F = this.F; T.pitch = THREE.MathUtils.clamp(T.pitch, -0.85, F.auge ? 0.95 : 0.24);
    const c = Math.cos(T.pitch); _d.set(-Math.sin(T.yaw) * c, -Math.sin(T.pitch), -Math.cos(T.yaw) * c);
    cam.position.set(F.x + _d.x * 0.42, F.y + AUGE, F.z + _d.z * 0.42); if (F.auge) cam.position.copy(F.auge); cam.lookAt(_v.copy(cam.position).add(_d));
    if (Math.abs(cam.near - 0.4) > 0.005) { cam.near = 0.4; cam.updateProjectionMatrix(); }
  }

  /** true = fertig, die Figur steht wieder frei */
  update(dt, player, druck = false) {
    player.animate(dt, 0); if (!druck) return false;
    this.abort(player); return true;
  }

  cycleSpeed() {}

  skip() { return false; }

  abort(player) { const { F } = this; this.F = null; if (F) this.onEnde?.(F); player.velocity.set(0, 0, 0); player.onGround = true; this.tpCam.initialized = false; }
}
