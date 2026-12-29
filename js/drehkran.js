import * as THREE from 'three';

// Bewegliches am alten Drehkran: die Türen von Maschinenhaus und Kabine (Knopf davor, schwingen auf und zu) und der
// Fahrerstuhl (hinsetzen, umsehen, aufstehen). Gebaut wird der Kran in js/city/altkran.js und js/city/kranaufbau.js.
//
// Der Stuhl hat die gleiche Schnittstelle wie LiftRider, RadFahrt und Fernrohr: driving.js behandelt ihn als `fahrt`.

const ZEIT = 0.95;                      // Sekunden für einmal auf oder zu
const SEAT_DROP = 0.85;                 // Sitzfläche → Fußpunkt der Figur (wie liftride.js)
const SITZEN = 0.8; const AUFSTEHEN = 0.7; const FLUG = 0.55; // Kamera gleitet in Augenhöhe
const AUGE = 0.79;                      // Augen über der Sitzfläche
const FERN = 420;                       // so weit sind die Türblätter zu sehen
const ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const dreh = (a, b, t) => { const d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)) * t; };
const _v = new THREE.Vector3(); const _d = new THREE.Vector3(); const _von = new THREE.Vector3();

export class Drehkran {
  /** plan: aus kranaufbau.js, stoffe: Material je Topf; haltung: LiftRider (Sitzhaltung) */
  constructor({ scene, world, plan, stoffe, haltung, tpCam }) {
    this.haltung = haltung; this.tpCam = tpCam; this.world = world;
    const c = Math.cos(plan.dir); const s = Math.sin(plan.dir); const o = plan.p;
    this.dir = plan.dir;
    this.p = (u, v, h, out = new THREE.Vector3()) => out.set(o[0] + u * c - v * s, o[1] + h, o[2] + u * s + v * c);
    const { HAUS: H, KABINE: K } = plan; this.K = K;
    // Tür: Angel (u, v), zu = Richtung des geschlossenen Blatts (Winkel zu u), auf = Drehung beim Öffnen
    const tuer = (k, u, v, w, auf, teile) => {
      const g = new THREE.Group(); this.p(u, v, 0, g.position);
      for (const [t, geo] of Object.entries(teile)) { const m = new THREE.Mesh(geo, stoffe[t]); m.castShadow = t === 'hH'; m.receiveShadow = true; m.userData.outdoor = true; g.add(m); }
      scene.add(g);
      const m = this.p(u, v - w / 2, 0); // Mitte der Öffnung
      const col = { obb: true, cx: 0, cz: 0, ux: 1, uz: 0, hl: w / 2, hw: 0.05, minX: 0, maxX: 0, minZ: 0, maxZ: 0, minY: o[1] - 0.05, maxY: o[1] + plan.tuerHoch, cam: false, camPush: false };
      world.addDynamic?.(col);
      const it = { x: m.x, y: m.y, z: m.z, r: 1.3, label: 'Tür öffnen', id: `kran:tuer:${k}` }; world.interiors.interactions.push(it);
      const T = { g, w, auf, col, it, t: 0, ziel: 0, zu: this.dir - Math.PI / 2, am: { x: g.position.x, z: g.position.z } }; this.stelle(T); return T;
    };
    this.tueren = [
      tuer(0, H.u1 - 0.03, H.tuer[1], H.tuer[1] - H.tuer[0], 2.86, plan.teile.haus),       // schlägt nach vorn an die Hauswand
      tuer(1, K.u0 + 0.04, K.tuer[1], K.tuer[1] - K.tuer[0], -1.62, plan.teile.kabine),    // schlägt nach hinten ans Geländer
    ];
    this.stand = this.p(K.stuhl[0] - 0.68, K.stuhl[1] - 0.05, 0); // hier steht man vor dem Hinsetzen
    this.stuhlAuf = { x: this.stand.x, y: this.stand.y, z: this.stand.z, r: 0.75, label: 'Hinsetzen', id: 'kran:stuhl' }; world.interiors.interactions.push(this.stuhlAuf);
    this.mitte = this.p(0, 0, 0);
    // Sitzen
    this.S = null; this.innen = true; this.focus = new THREE.Vector3(); this.fade = 0; this.teleported = false; this.speed = 1; this.sound = null;
    this.blick = Math.atan2(-c, -s); // yaw der Kamera beim Blick zum Ausleger
  }

  // ---------------------------------------------------------------- Türen

  /** Blatt und Hindernis nach T.t stellen (0 zu … 1 offen) */
  stelle(T) {
    const a = T.zu + T.auf * ss(T.t); const c = Math.cos(a); const s = Math.sin(a); T.g.rotation.y = -a;
    const C = T.col; C.ux = c; C.uz = s; C.cx = T.am.x + (c * T.w) / 2; C.cz = T.am.z + (s * T.w) / 2;
    const ex = Math.abs(c) * C.hl + Math.abs(s) * C.hw; const ez = Math.abs(s) * C.hl + Math.abs(c) * C.hw; C.minX = C.cx - ex; C.maxX = C.cx + ex; C.minZ = C.cz - ez; C.maxZ = C.cz + ez;
    C.solid = T.t < 0.62; // weit offen steht das Blatt an der Wand und hält niemanden mehr auf
  }

  /** Knopf an der Tür */
  schalte(id) {
    const T = this.tueren[+id.slice(10)]; if (!T) return;
    T.ziel = T.ziel ? 0 : 1; T.it.label = T.ziel ? 'Tür schließen' : 'Tür öffnen'; this.sound?.(T.ziel ? 'stahltuerAuf' : 'stahltuerZu');
  }

  /** jeden Frame (auch ohne jemanden am Stuhl) */
  tick(dt, cam) {
    const nah = Math.abs(cam.x - this.mitte.x) < FERN && Math.abs(cam.z - this.mitte.z) < FERN;
    for (const T of this.tueren) {
      T.g.visible = nah;
      if (T.t === T.ziel) continue;
      T.t = T.ziel ? Math.min(1, T.t + dt / ZEIT) : Math.max(0, T.t - dt / ZEIT); this.stelle(T);
    }
  }

  // ---------------------------------------------------------------- Stuhl

  get active() { return !!this.S; }

  get canControl() { return false; }

  get aktion() { return this.S?.phase === 'sitz' ? 'Aufstehen' : ''; }

  get titel() { return ['Kran 3', 'Fahrerkabine · Wischen: umsehen']; }

  /** mit eigenen Augen? */
  get ich() { return !!this.S && this.innen && this.S.phase === 'sitz'; }

  /** Ansicht von außen (kein Raum, der die Kamera nah heranholt) */
  get weit() { return !!this.S && !this.innen; }

  start(player) {
    this.S = { phase: 'setzen', t: 0, von: player.position.clone(), h0: player.heading, k: 0 };
    player.velocity.set(0, 0, 0); player.standCar = null; this.innen = true; this.focus.copy(player.position); this.focus.y += 1.4;
  }

  ansicht() {
    if (this.S?.phase !== 'sitz') return;
    this.innen = !this.innen; const T = this.tpCam;
    if (this.innen) { this.S.k = 1; T.yaw = this.blick; T.pitch = 0.06; } else { T.yaw = this.blick + 2.5; T.pitch = 0.1; T.initialized = false; T.currentDist = T.distance; } // von vorn seitlich durch die Scheiben
  }

  sitz(out) { const K = this.K; this.p(K.stuhl[0] + 0.03, K.stuhl[1], K.sitz - SEAT_DROP, out); return out; }

  kamera(cam, yaw, pitch) {
    const S = this.S; const T = this.tpCam; T.pitch = pitch = THREE.MathUtils.clamp(pitch, -0.9, 1.05);
    const c = Math.cos(pitch); _d.set(-Math.sin(yaw) * c, -Math.sin(pitch), -Math.cos(yaw) * c);
    this.p(this.K.stuhl[0] + 0.1, this.K.stuhl[1], this.K.sitz + AUGE, _v); _v.addScaledVector(_d, 0.07);
    if (S.k < 1 && S.cam) _v.lerpVectors(S.cam, _v, ss(S.k)); // aus der Kabine heraus in die Augen gleiten
    cam.position.copy(_v); cam.lookAt(_v.add(_d));
    if (Math.abs(cam.near - 0.06) > 0.005) { cam.near = 0.06; cam.updateProjectionMatrix(); }
  }

  /** true, sobald die Figur wieder frei steht */
  update(dt, player, druck = false) {
    const S = this.S; if (!S) return true;
    S.t += dt; const vorn = Math.PI / 2 - this.dir; const p = player.position; const rad = (h) => { player.heading = h; player.object.rotation.set(0, h, 0); };
    if (S.phase === 'setzen') {
      const k = ss(S.t / SITZEN); this.sitz(_v); p.lerpVectors(S.von, _v, k); p.y += Math.sin(Math.PI * k) * 0.12; rad(dreh(S.h0, vorn, Math.min(1, k * 1.6))); this.haltung.pose(player, 'chair', dt, k);
      if (S.t >= SITZEN) { S.phase = 'sitz'; S.k = 0; S.cam = _von.copy(this.tpCam.camera.position); this.tpCam.yaw = dreh(this.tpCam.yaw, this.blick, 1); this.tpCam.pitch = 0.06; }
    } else if (S.phase === 'sitz') {
      this.sitz(p); rad(vorn); this.haltung.pose(player, 'chair', dt, 1); if (S.k < 1) S.k = Math.min(1, S.k + dt / FLUG);
      if (druck) { S.phase = 'auf'; S.t = 0; this.teleported = true; }
    } else {
      const k = ss(S.t / AUFSTEHEN); this.sitz(_v); p.lerpVectors(_v, this.stand, k); this.haltung.pose(player, 'chair', dt, 1 - k);
      if (S.t >= AUFSTEHEN) { this.abort(player); return true; }
    }
    this.focus.copy(p); this.focus.y += S.phase === 'sitz' ? 1.25 : 1.4; player.onGround = true; player.velocity.set(0, 0, 0);
    return false;
  }

  cycleSpeed() {}

  skip() { return false; }

  abort(player) {
    if (!this.S) return; if (this.S.phase !== 'auf') this.sitz(player.position); player.position.copy(this.stand); this.S = null;
    this.haltung.loese(player); player.velocity.set(0, 0, 0); player.onGround = true; this.tpCam.initialized = false;
  }
}
