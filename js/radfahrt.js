import * as THREE from 'three';
import { RAD } from './riesenrad.js';

// Mitfahren im Riesenrad: aufs Podest, „Einsteigen“, die nächste Gondel hält an, Tür auf, hineingehen und
// hinsetzen. Eine Runde dauert knapp zwei Minuten, ganz oben bleibt das Rad kurz stehen. Unten geht die Tür
// auf: „Aussteigen“ – oder sitzen bleiben für noch eine Runde. Knöpfe während der Fahrt wie im Lift
// (Tempo, Überspringen), dazu „Ansicht“: von außen oder mit eigenen Augen aus der Gondel.
//
// Gleiche Schnittstelle wie LiftRider (liftride.js), driving.js behandelt beide als `fahrt`.

const TEMPO = [1, 2, 4];
const GEH = 1.15;         // Schritttempo (m/s)
const SITZ_X = 0.84;      // Platz gegenüber der Tür (Blick zur Stadt)
const SEAT_DROP = 0.85;   // Sitzfläche → Fußpunkt der Figur (wie liftride.js)
const SITZEN = 0.9; const AUFSTEHEN = 0.8;
const WARTEN = 9;         // so lange bleibt unten die Tür offen (s)
const OBEN = 7;           // Halt ganz oben (s)
const BLENDE = 0.4; const DUNKEL = 0.35;
const AUGE = 0.9; // Augenhöhe im Sitzen über der Sitzfläche (etwas aufgerichtet, damit der Rand nicht stört)

const ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const dreh = (a, b, t) => { const d = b - a; return a + Math.atan2(Math.sin(d), Math.cos(d)) * t; };
const _v = new THREE.Vector3(); const _d = new THREE.Vector3();

export class RadFahrt {
  /** haltung: LiftRider (Sitzhaltung), rad: Riesenrad, podest: { x0, x1, v, y } */
  constructor({ rad, podest, haltung }) {
    this.rad = rad; this.podest = podest; this.haltung = haltung;
    this.ride = null; this.focus = new THREE.Vector3(); this.fade = 0; this.teleported = false;
    this.innen = false;      // Ansicht aus der Gondel
    this.sound = null;
    this.hint = null;        // (Text) – kurzer Hinweis, setzt main.js
  }

  get active() { return !!this.ride; }

  get canControl() { return this.ride?.phase === 'fahrt' && !this.ride.skip; }

  /** Beschriftung des Knopfs, wenn man unten aussteigen kann */
  get aktion() { return this.ride?.phase === 'halt' && this.rad.tuerauf > 0.5 ? 'Aussteigen' : ''; }

  get titel() { return [`Gondel ${this.ride.i + 1}`, 'Riesenrad · eine Runde']; }

  /** Steht die Figur an der Pforte auf dem Podest? */
  near(p, onGround) {
    const Q = this.podest; if (!onGround || this.ride) return null;
    const v = p.z - this.rad.z;
    if (p.x < Q.x1 - 2.3 || p.x > Q.x1 + 0.1 || Math.abs(v) > 1.7 || Math.abs(p.y - Q.y) > 0.5) return null;
    return { rad: true };
  }

  inBoarding() { return false; }

  board(c, player) {
    const W = this.rad; const i = W.naechste(); W.haltAn(i); W.gast = i; W.tuerziel = 0; W.frei = false; W.mul = 2; // die nächste Gondel kommt zügig
    this.ride = { i, phase: 'ruf', t: 0, runden: 0, mul: 0, skip: null, key: 'rad', oben: false };
    player.velocity.set(0, 0, 0); player.standCar = null;
  }

  cycleSpeed() {
    if (this.canControl) { this.ride.mul = (this.ride.mul + 1) % TEMPO.length; this.rad.mul = TEMPO[this.ride.mul]; if (this.ride.mul && this.ride.oben !== true) this.weiterOben(); } // zügig unterwegs: kein Halt oben
    return this.rad.mul;
  }

  get speed() { return this.rad.mul; }

  skip() { if (!this.canControl) return false; this.ride.skip = { t: 0, da: false }; return true; }

  /** Ansicht wechseln: außen ↔ aus der Gondel */
  ansicht() { this.innen = !this.innen; this.teleported = true; }

  /** Gerade mit eigenen Augen unterwegs? */
  get ich() { return this.innen && !!this.ride && ['fahrt', 'halt'].includes(this.ride.phase); }

  /** Kamera in Augenhöhe; yaw/pitch wie bei der Verfolgerkamera (Blick = −Richtung) */
  kamera(cam, yaw, pitch) {
    this.rad.punkt(this.ride.i, SITZ_X - 0.36, RAD.SITZ + AUGE, 0, cam.position);
    const c = Math.cos(pitch); _d.set(-Math.sin(yaw) * c, -Math.sin(pitch), -Math.cos(yaw) * c);
    cam.lookAt(_v.copy(cam.position).add(_d));
    if (Math.abs(cam.near - 0.08) > 0.005) { cam.near = 0.08; cam.updateProjectionMatrix(); }
  }

  geh(player, x, z, y, face, dt) {
    const p = player.position; const dx = x - p.x; const dz = z - p.z; const d = Math.hypot(dx, dz); const s = Math.min(d, GEH * dt);
    if (d > 0.02) { p.x += (dx / d) * s; p.z += (dz / d) * s; }
    p.y += (y - p.y) * Math.min(1, dt * 9);
    const soll = d > 0.25 ? Math.atan2(dx, dz) : face; player.heading = dreh(player.heading, soll, Math.min(1, dt * 7));
    player.onGround = true; player.animate(dt, d > 0.06 ? GEH : 0);
    return d <= 0.06;
  }

  weiterOben() { this.ride.oben = true; const W = this.rad; W.ziel = this.ride.ende; W.halt = false; }

  /** true, sobald die Figur wieder zu Fuß ist */
  update(dt, player, druck = false) {
    const R = this.ride; if (!R) return true;
    const W = this.rad; W.vor(dt); const Q = this.podest; const z = W.z; const boden = W.punkt(R.i, 0, RAD.BODEN, 0, _v).y;
    const phase = (n) => { R.phase = n; R.t = 0; };
    R.t += dt; if (R.skip) this.blende(dt);
    const stadt = -Math.PI / 2; const see = Math.PI / 2;
    const sitz = () => { const o = W.lage(R.i); W.punkt(R.i, SITZ_X, RAD.SITZ, 0, player.position); player.position.y -= SEAT_DROP; return o.tilt; };
    let neig = 0;
    if (R.phase === 'ruf') { // zur Pforte gehen und warten, bis die Gondel steht
      this.geh(player, Q.x1 - 0.75, z, Q.y, see, dt);
      if (W.halt) { W.tuerziel = 1; this.sound?.('radTuer'); phase('tuer'); }
    } else if (R.phase === 'tuer') {
      this.geh(player, Q.x1 - 0.75, z, Q.y, see, dt); if (W.tuerauf >= 0.98) phase('rein');
    } else if (R.phase === 'rein') {
      if (this.geh(player, W.x + SITZ_X - 0.5, z, player.position.x > W.x - 1.1 ? boden : Q.y, see, dt) || R.t > 5) { R.von = player.position.clone(); R.h0 = player.heading; W.tuerziel = 0; this.sound?.('radTuer'); phase('setzen'); }
    } else if (R.phase === 'setzen') { // umdrehen und hinsetzen
      const k = ss(R.t / SITZEN); sitz(); player.position.lerpVectors(R.von, _v.copy(player.position), k); player.heading = R.h0 + Math.PI * k; // links herum zur Stadt
      this.haltung.pose(player, 'gondola', dt, k); neig = W.lage(R.i).tilt * k;
      if (R.t >= SITZEN && W.tuerauf < 0.02) this.los();
    } else if (R.phase === 'fahrt') {
      neig = sitz(); player.heading = stadt; this.haltung.pose(player, 'gondola', dt, 1);
      if (W.halt) {
        if (R.oben === 'auf') { R.oben = 'halt'; R.obenT = 0; }
        else if (R.oben === 'halt') { R.obenT += dt; if (R.obenT > OBEN) this.weiterOben(); }
        else { R.runden++; W.mul = 1; R.mul = 0; W.tuerziel = 1; this.sound?.('radTuer'); phase('halt'); }
      }
    } else if (R.phase === 'halt') {
      neig = sitz(); player.heading = stadt; this.haltung.pose(player, 'gondola', dt, 1);
      if (druck && W.tuerauf > 0.5) { R.von = player.position.clone(); phase('auf'); }
      else if (R.t > WARTEN) { W.tuerziel = 0; if (W.tuerauf < 0.02) this.los(); }
    } else if (R.phase === 'auf') { // aufstehen
      const k = ss(R.t / AUFSTEHEN); W.tuerziel = 1; _v.set(W.x + SITZ_X - 0.45, boden, z); player.position.lerpVectors(R.von, _v, k); player.heading = stadt; this.haltung.pose(player, 'gondola', dt, 1 - k);
      if (R.t >= AUFSTEHEN && W.tuerauf > 0.95) { this.haltung.loese(player); phase('raus'); }
    } else if (R.phase === 'raus') {
      if (this.geh(player, Q.x1 - 1.35, z, player.position.x > W.x - 1.2 ? boden : Q.y, stadt, dt) || R.t > 6) { player.position.y = Q.y; this.finish(player); player.object.rotation.set(0, player.heading, 0); return true; }
    }
    player.object.rotation.set(0, player.heading, 0);
    if (neig) player.object.rotateOnWorldAxis(_d.set(1, 0, 0), neig);
    // Kamera: Mitte der Gondel, beim Ein- und Aussteigen die Figur
    W.punkt(R.i, 0, RAD.BODEN + 0.35, 0, _v);
    const k = R.phase === 'fahrt' || R.phase === 'halt' ? 1 : R.phase === 'setzen' ? ss(R.t / SITZEN) : R.phase === 'auf' ? 1 - ss(R.t / AUFSTEHEN) : 0;
    this.focus.copy(player.position).lerp(_v, k);
    return false;
  }

  /** Eine Runde beginnt: erst ganz oben kurz halten, dann unten */
  los() {
    const W = this.rad; const R = this.ride; W.mul = 1; W.tuerziel = 0; R.phase = 'fahrt'; R.t = 0; R.ende = W.turn + Math.PI * 2; R.oben = 'auf'; W.ziel = W.turn + Math.PI; W.halt = false;
    if (!R.runden) this.hint?.('🎡 Unten kannst du aussteigen – oder sitzen bleiben');
  }

  blende(dt) {
    const S = this.ride.skip; S.t += dt;
    if (!S.da && S.t >= BLENDE) { S.da = true; S.t = BLENDE; this.ride.oben = true; this.ride.mul = 0; this.rad.mul = 1; this.rad.sprung(this.ride.i); this.teleported = true; }
    if (!S.da) this.fade = S.t / BLENDE;
    else { const k = (S.t - BLENDE - DUNKEL) / BLENDE; this.fade = Math.max(0, Math.min(1, 1 - k)); if (k >= 1) { this.ride.skip = null; this.fade = 0; } }
  }

  finish(player) {
    if (!this.ride) return;
    this.ride = null; this.fade = 0; const W = this.rad; W.mul = 1; W.tuerziel = 0; W.frei = true; // Tür zu, dann dreht es allein weiter
    this.haltung.loese(player); player.velocity.set(0, 0, 0); player.onGround = true;
  }

  /** Sofort heraus (Tod, Neustart) */
  abort(player) { this.finish(player); }
}
