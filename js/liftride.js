import * as THREE from 'three';
import { LIFT_RATE, LIFT_TYPES } from './lifts.js';
import { handQ } from './gunplay.js';
import { BUEGEL, buegelLage } from './schlepplift.js';
import { SITZ_X, Steiger } from './liftsteigen.js';

// Hände auf den Oberschenkeln: Lage (siehe handQ) und wohin die Ellbogen zeigen
const STIEL = { q: handQ([0, 0.83, 0.55], [-0.35, 0, 1]), pol: new THREE.Vector3(0.75, -1, -0.2).normalize(), hoch: 0.86 }; // linke Hand am Bügelstiel (m über dem Querholz)
const LAP = {
  l: handQ([-1, 0, 0.25], [-0.2, -0.12, 1]), r: handQ([1, 0, 0.25], [0.2, -0.12, 1]),
  pl: new THREE.Vector3(0.8, -0.2, -0.6).normalize(), pr: new THREE.Vector3(-0.8, -0.2, -0.6).normalize(),
};

// Mitfahren mit den Liften (lifts.js): durchs Drehkreuz in den Einstieg gehen, „Einsteigen“, wenn eine
// Kabine / ein Sessel / ein Bügel in der Zone ist, sitzend (Gondel, Sessel) bzw. stehend gezogen
// (Schlepplift) mitfahren, oben automatisch aussteigen. Talfahrt nur mit der Gondel (oben einsteigen,
// unten aussteigen); Sessel und Schlepplift nur bergauf. Nur zu Fuß – Fahrzeuge können keine Lifte
// benutzen. Kein Aussteigen während der Fahrt.
// Kurz nach der Abfahrt erscheinen zwei Knöpfe: Tempo (1× → 2× → 4× → 8×, der ganze Lift läuft schneller,
// weil alle Kabinen am selben Seil hängen) und Überspringen (abblenden, kurz vor der Ankunft wieder
// aufblenden, normal aussteigen). Beim Aussteigen läuft der Lift wieder mit 1×.
// Die Bewegungen beim Ein- und Aussteigen (Gondel, Sessel) stehen in liftsteigen.js.

const SEAT_DROP = 0.85; // Sitzfläche → Fußpunkt der Figur (Hüfte 0,95 darüber, Oberschenkel ~0,1 dick)
const BOARD_T = 1.25; // Sekunden für das Einsteigen am Schlepplift
const SKI_LIFT = 0.08; // Schlepplift: Figur steht auf den Ski (gezeichneter Hang liegt etwas über der Bodenhöhe)
const SKI_TIEF = 0.045; // so weit sitzen die Ski dabei unter der Schuhsohle
const TOR_ZU = 12.3; // so weit (z) darf eine Kabine höchstens sein, damit man noch einsteigen kann
const SPUR_Z = [2.7, 5.4]; // Sessel: Platz in der Spur
export const LIFT_SPEEDS = [1, 2, 4, 8]; // Tempo-Stufen
const CTL_AFTER = 2.2; // Knöpfe erscheinen so viele Sekunden nach dem Einsteigen (Fahrt läuft schon)
const FADE_T = 0.4; // Abblenden / Aufblenden (s)
const HOLD_T = 0.3; // schwarz
const SKIP_LEAD = 5; // nach dem Überspringen so viele Sekunden (Grundtempo) vor der Ankunft wieder aufblenden

const NAMES = {
  gondola: ['Gondelbahn', 'Bergbahn'],
  chair: ['Sesselbahn', 'Nordhang'],
  tbar: ['Schlepplift', 'Übungshang'],
};

const _q = new THREE.Quaternion();
const _eu = new THREE.Euler(0, 0, 0, 'YXZ');
const _v = new THREE.Vector3();
const _o = { x: 0, y: 0, z: 0, h: 0, neig: 0, roll: 0 };
const _bl = {};
const _hq = new THREE.Quaternion();
const _l = { x: 0, z: 0 };
const _w = { x: 0, z: 0 };
const _s = { side: 0, z: 0 };
const _c = { x: 0, y: 0, z: 0 };
const sstep = (t) => t * t * (3 - 2 * t);

/** Schlepplift: so weit hinter der Klemme steht man (das Seil zieht schräg nach vorn oben). */
const TBAR_BACK = BUEGEL.zug - BUEGEL.vor;
/** Beim Einsteigen zählt der Bügel als „da“, wenn die Klemme so weit vor einem ist. */
const TBAR_LEAD = TBAR_BACK - 1.45;

export class LiftRider {
  constructor({ world, scene }) {
    this.world = world;
    this.scene = scene;
    this.ride = null; // { L, i, seat, end, phase, t, … }
    this.focus = new THREE.Vector3();
    this.gear = null;     // SkiGear (skiing.js) – zeigt die gekauften Ski an den Füßen
    this.skiModel = null; // Ski für diese Fahrt (driving.js setzt es vor dem Einsteigen) oder null
    this.skisOn = false;
    this.steiger = new Steiger();
    this.fade = 0; // 0 … 1 schwarz (Überspringen), liest driving.js
  }

  /** Knöpfe Tempo / Überspringen anbieten? (kurz nach der Abfahrt, bis zur Ankunft) */
  get canControl() {
    const R = this.ride;
    return !!R && R.phase === 'ride' && R.t > CTL_AFTER && !R.skip && !R.nah;
  }

  /** Aktuelle Tempo-Stufe (1, 2, 4). */
  get speed() {
    return this.ride ? LIFT_SPEEDS[this.ride.mulIdx] : 1;
  }

  /** Nächste Tempo-Stufe (nach 8× wieder 1×); gilt für den ganzen Lift. */
  cycleSpeed() {
    const R = this.ride;
    if (!R || !this.canControl) return this.speed;
    R.mulIdx = (R.mulIdx + 1) % LIFT_SPEEDS.length;
    R.L.mulZiel = LIFT_SPEEDS[R.mulIdx];
    return this.speed;
  }

  /** Fahrt überspringen: abblenden, Lift bis kurz vor die Ankunft vorrücken, aufblenden. */
  skip() {
    if (!this.canControl) return false;
    this.ride.skip = { t: 0, jumped: false };
    return true;
  }

  /** Lift-Sekunden, bis das Fahrzeug des Spielers an der Ausstiegsstelle ist (Suche vorwärts). */
  arrivalAhead() {
    const R = this.ride;
    const L = R.L;
    const o = {};
    for (let a = 0; a < L.Tcyc; a += 0.25) {
      L.poseAhead(R.i, a, o);
      if (this.atExit(o)) return a;
    }
    return 0;
  }

  get sys() {
    return this.world.ski?.liftSys || null;
  }

  get active() {
    return !!this.ride;
  }

  // ---------------------------------------------------------------- zu Fuß

  /**
   * Läuft jedes Bild zu Fuß: Drehkreuze drehen sich, wenn man hindurchgeht.
   * Liefert eine Einsteige-Möglichkeit { L, i, seat, end, d } oder null.
   */
  near(p, onGround) {
    const S = this.sys;
    if (!S) return null;
    let best = null;
    for (const L of S.lines) {
      for (let end = 0; end < 2; end++) {
        const F = L.frames[end];
        const dx = p.x - F.x;
        const dz = p.z - F.z;
        if (dx * dx + dz * dz > 50 * 50) {
          for (const g of L.gates) if (g.st === end) g.target = 0;
          continue;
        }
        const loc = L.toLocal(end, p.x, p.z, _l);
        this.turnstiles(L, end, loc, p);
        if (!onGround) continue;
        const c = this.candidate(L, end, loc, p);
        if (c && (!best || c.d < best.d)) best = c;
      }
    }
    return best;
  }

  /** Drehkreuz-Arme: schwenken in Gehrichtung auf, solange man in der Gasse ist, danach zu. */
  turnstiles(L, end, loc, p) {
    for (const g of L.gates) {
      if (g.st !== end) continue;
      const du = g.quer ? loc.z - g.lz : loc.x - g.lx; // in Gehrichtung
      const dv = g.quer ? loc.x - g.lx : loc.z - g.lz;
      const inLane = Math.abs(du) < 0.85 && Math.abs(dv) < g.w / 2 && Math.abs(p.y - L.frames[end].y - 0.25) < 1.2;
      if (inLane) {
        if (!g.dir) g.dir = (du < 0 ? 1 : -1) * (g.quer ? -1 : 1); // von außen hinein → Arm schwenkt nach innen
        g.target = (g.dir * Math.PI) / 2;
      } else {
        g.dir = 0;
        g.target = 0;
      }
    }
  }

  /** Steht die Figur im Einstiegsbereich eines Lifts (egal ob gerade ein Fahrzeug kommt)? */
  inBoarding(p) {
    const S = this.sys;
    if (!S) return false;
    for (const L of S.lines) {
      for (let end = 0; end < 2; end++) {
        const F = L.frames[end];
        if ((p.x - F.x) ** 2 + (p.z - F.z) ** 2 > 50 * 50) continue;
        if (this.candidate(L, end, L.toLocal(end, p.x, p.z, _l), p, true)) return true;
      }
    }
    return false;
  }

  /** Steht die Figur im Einstieg und ist ein Fahrzeug in der Zone? (zoneOnly: nur der Platz zählt) */
  candidate(L, end, loc, p, zoneOnly = false) {
    const T = L.T;
    if (T.key !== 'gondola' && end !== 0) return null; // Sessel und Schlepplift nur bergauf
    const F = L.frames[end];
    if (T.key === 'tbar') {
      const g2 = L.g2;
      if (Math.abs(loc.x + g2) > 1.15 || loc.z < T.board - 3.2 || loc.z > T.board + 0.7) return null;
      if (Math.abs(p.y - this.world.groundHeightAt(p.x, p.z, p.y + 1)) > 0.6) return null;
      if (zoneOnly) return true;
      // auch Bügel, die noch kommen (bis ein Bügelabstand zurück): man wartet dann kurz in der Spur
      const back = T.spacing + 0.5;
      let best = null;
      for (let i = 0; i < L.n; i++) {
        const e = L.e[i] - TBAR_LEAD;
        if (e < loc.z - back || e > loc.z + 0.35) continue;
        const d = Math.abs(e - loc.z);
        if (!best || d < best.d) best = { L, i, seat: 0, end, d };
      }
      return best;
    }
    // Kuppelbahn: Gehweg auf der Abfahrtsseite, an der Lücke im Geländer
    if (Math.abs(p.y - F.y - 0.25) > 0.9) return null;
    const cw = T.key === 'gondola' ? 1.05 : 1.2;
    const rail = L.g2 + cw + 0.3;
    if (loc.x > -rail + 0.6 || loc.x < -T.width / 2) return null;
    if (loc.z < T.board[0] - 0.4 || loc.z > T.board[1] + 0.4) return null;
    if (zoneOnly) return true;
    let best = null;
    const spur = Math.max(SPUR_Z[0], Math.min(SPUR_Z[1], loc.z));
    const ab = T.station + Math.PI * L.g2; // Beginn der Abfahrtsseite
    for (let i = 0; i < L.n; i++) {
      if (L.st[i] !== end) continue;
      const z = L.sd[i] - ab; // < 0: noch in der Kehre
      let d;
      if (T.key === 'gondola') {
        // die nächste Kabine: eine, die gerade vorbeikommt, oder die folgende (man geht ihr entgegen)
        if (L.open[i] < 0.6 || z < Math.max(8.7, loc.z - 3.3) || z > Math.min(TOR_ZU, loc.z + 1.75)) continue;
        d = Math.abs(z - loc.z);
      } else {
        // der nächste Sessel, der noch weit genug weg ist, um vor ihm in die Spur zu gehen
        d = spur - z;
        if (d < 1.15 || d > 6.2) continue;
      }
      if (!best || d < best.d) {
        // Sessel: Platz, der der Figur am nächsten ist (Sitz 0 = außen am Gehweg)
        const seat = T.key === 'chair' ? Math.max(0, Math.min(3, Math.round((loc.x + L.g2 + 0.84) / 0.56))) : 0;
        best = { L, i, seat, end, d };
      }
    }
    return best;
  }

  // ---------------------------------------------------------------- Mitfahren

  /** Einsteigen: Figur gleitet in den Sitz bzw. an den Bügel. */
  board(c, player) {
    const L = c.L;
    const key = L.T.key;
    const o = L.poseAhead(c.i, 0, _o);
    // Startpunkt in Fahrzeug-Koordinaten (wandert mit dem Fahrzeug mit)
    const ch = Math.cos(o.h);
    const sh = Math.sin(o.h);
    const dx = player.position.x - o.x;
    const dz = player.position.z - o.z;
    const from = { x: dx * ch - dz * sh, y: player.position.y - o.y, z: dx * sh + dz * ch };
    this.ride = { L, i: c.i, seat: c.seat, end: c.end, key, phase: 'board', t: 0, from, h0: player.heading, mulIdx: 0, skip: null };
    if (key === 'tbar') {
      // Bügel noch nicht da: in der Spur stehen bleiben, bis er kommt (Phase „wait“)
      const loc = L.toLocal(c.end, player.position.x, player.position.z, {});
      if (L.e[c.i] - TBAR_LEAD < loc.z - 0.9) Object.assign(this.ride, { phase: 'wait', waitZ: loc.z, wpos: player.position.clone() });
    }
    L.mulZiel = 1;
    L.player = { i: c.i, seat: c.seat, cabin: null };
    if (key === 'gondola') {
      const cab = this.sys.cabin();
      cab.visible = true;
      L.player.cabin = cab;
    }
    player.velocity.set(0, 0, 0);
    player.standCar = null;
    if (key !== 'gondola') this.showSkis(player, true);
    if (key !== 'tbar') this.boardPlan(player, c, o);
    this.steiger.start();
    return NAMES[key];
  }

  /** Gondel und Sessel: Weg und Dauer des Einsteigens */
  boardPlan(player, c, o) {
    const R = this.ride;
    const { L } = R;
    const p = player.position;
    R.p0 = p.clone();
    R.steig = p.y;
    if (R.key === 'gondola') {
      R.tuerX = Math.max(-1.5, Math.min(-1.25, R.from.x));
      // die Kabine rollt weiter, während man hingeht
      const v = 0.6 * LIFT_RATE * o.v;
      let t = 0.5;
      for (let k = 0; k < 4; k++) t = Steiger.anlauf(Math.hypot(R.from.x - R.tuerX, R.from.z - v * t));
      R.anlauf = t;
    } else {
      const loc = L.toLocal(c.end, p.x, p.z, {});
      const w = L.toWorld(c.end, -L.g2 + this.anchor('chair', R.seat).x, Math.max(SPUR_Z[0], Math.min(SPUR_Z[1], loc.z)), {});
      R.spur = new THREE.Vector3(w.x, this.world.groundHeightAt(w.x, w.z, p.y + 1), w.z);
      R.anlauf = Steiger.anlauf(Math.hypot(w.x - p.x, w.z - p.z)) + 0.1;
    }
  }

  /** Tempo der Anlage: beim Ein- und Aussteigen langsamer, damit es passt (lifts.js gleicht weich an) */
  regle(o) {
    const R = this.ride;
    const { L } = R;
    const { T } = L;
    const v = Math.max(0.1, o.v) * LIFT_RATE;
    let ziel = LIFT_SPEEDS[R.mulIdx];
    if (R.phase === 'board' && R.key === 'gondola') {
      const rest = R.anlauf + Steiger.gondelZeit.hinein + 0.25 - R.t;
      const z = L.stationSpot(R.end, o.sd, _s).z;
      ziel = rest > 0 ? Math.max(0.18, Math.min(0.75, (TOR_ZU + 0.15 - z) / (v * rest))) : 0.6;
    } else if (R.phase === 'board' && R.key === 'chair') {
      const rest = R.anlauf - R.t + 0.15;
      ziel = R.da ? 0.7 : rest > 0 ? Math.max(0.2, Math.min(1, (R.rest ?? 1) / (v * rest))) : Math.max(0.6, Math.min(1, (R.rest ?? 1) * 0.8));
    } else if (R.phase === 'exit' && R.key !== 'tbar') ziel = R.key === 'gondola' ? 0.6 : 0.22;
    else if (R.key === 'tbar' && (R.phase === 'wait' || R.phase === 'board')) {
      // sanft anziehen: Bügel kommt langsam, dann nimmt er einen mit
      ziel = R.phase === 'board' ? 0.35 : o.e - TBAR_LEAD > R.waitZ - 2.6 ? 0.35 : 0.8;
    } else if (R.key === 'tbar' && R.phase === 'ride' && o.e > L.R - T.release - 5) { R.nah = true; ziel = this.skisOn ? 0.75 : 0.45; }
    else if (R.key === 'tbar' && R.phase === 'ride' && R.t < 3) ziel = Math.min(ziel, 0.35 + Math.max(0, R.t - BOARD_T) * 0.5);
    else if (R.phase === 'ride' && ziel > 1) {
      // schnelle Stufen: in der Zielstation wieder normal
      const exitEnd = R.key === 'gondola' ? 1 - R.end : 1;
      R.nah = R.key === 'tbar' ? o.e > L.R - L.T.release - 8 : o.st === exitEnd && o.sd > 1;
      if (R.nah) ziel = 1;
    }
    L.mulZiel = ziel;
  }

  /** Sitz- bzw. Standpunkt in Fahrzeug-Koordinaten (x links, y vom Seil, z vorwärts). */
  anchor(key, seat) {
    if (key === 'gondola') return { x: SITZ_X, y: -4.52, z: -0.62 };
    if (key === 'chair') return { x: -0.84 + seat * 0.56, y: -2.58 - (LIFT_TYPES.chair.hang || 0), z: -0.12 };
    return null; // Schlepplift: am Boden hinter dem Bügel (eigene Rechnung)
  }

  /**
   * Jedes Bild im Lift (vor dem Weiterrücken der Lifte, deshalb `dt` voraus).
   * Liefert true, sobald die Figur wieder zu Fuß ist.
   */
  update(dt, player) {
    const R = this.ride;
    if (!R) return true;
    const L = R.L;
    R.t += dt;
    if (R.skip) this.stepSkip(dt);
    // Lage nach diesem Bild (die Lifte rücken danach um dt × Grundtempo × Stufe weiter)
    const o = L.poseAhead(R.i, dt * LIFT_RATE * (L.mul || 1) * (L.run ?? 1), _o, dt);
    const ch = Math.cos(o.h);
    const sh = Math.sin(o.h);
    _q.setFromEuler(_eu.set(o.neig, o.h, o.roll));
    const toW = (lx, ly, lz, out) => {
      _v.set(lx, ly, lz).applyQuaternion(_q); // samt Pendeln der Kabine
      out.x = o.x + _v.x;
      out.y = o.y + _v.y;
      out.z = o.z + _v.z;
      return out;
    };
    this.regle(o);
    const K = { o, toW, dt };
    const S = this.steiger;
    let kam = 1; // Kamera: 0 = bei der Figur, 1 = in der Mitte des Fahrzeugs
    let neig = 0; // so weit macht die Figur das Pendeln mit
    // Zielpunkt der Figur (Fußpunkt) und Blickrichtung
    const tgt = { x: 0, y: 0, z: 0 };
    if (R.key === 'tbar') {
      // hinter dem Bügel, Ski auf dem Boden
      const rx0 = o.x - BUEGEL.aus * ch;
      const rz0 = o.z + BUEGEL.aus * sh;
      const side = -0.3;
      const back = TBAR_BACK;
      tgt.x = rx0 - sh * back + side * ch;
      tgt.z = rz0 - ch * back - side * sh;
      tgt.y = this.world.groundHeightAt(tgt.x, tgt.z, o.y - 4) + SKI_LIFT + (this.skisOn ? SKI_TIEF : 0);
    } else {
      const a = this.anchor(R.key, R.seat);
      toW(a.x, a.y - SEAT_DROP, a.z, tgt);
    }

    if (R.phase === 'wait') {
      // Schlepplift: stehen bleiben, zur Spur drehen, bis der Bügel da ist
      player.position.copy(R.wpos);
      player.position.y += this.skiHoch(R.t / 0.3);
      player.heading = lerpAngle(player.heading, o.h, Math.min(1, dt * 5));
      if (this.skisOn) this.pose(player, 'tbar', dt, 0.2);
      else S.gehe(player, dt, player.position.x, player.position.z, player.heading, null);
      if (o.e - TBAR_LEAD >= R.waitZ - 0.7 || R.t > 8) {
        const ch0 = Math.cos(o.h);
        const sh0 = Math.sin(o.h);
        const dx = player.position.x - o.x;
        const dz = player.position.z - o.z;
        R.from = { x: dx * ch0 - dz * sh0, y: player.position.y - o.y, z: dx * sh0 + dz * ch0 };
        R.h0 = player.heading;
        R.phase = 'board';
        R.t = 0;
      }
    } else if (R.phase === 'board' && R.key !== 'tbar') {
      const k = R.key === 'gondola' ? S.gondelEin(R, player, K, this) : S.sesselEin(R, player, K, this, this.skisOn);
      const sitzt = R.key === 'gondola' ? R.t - R.anlauf - 1.3 : R.da ? R.t - R.da : 0;
      kam = R.key === 'gondola' ? sstep(Math.max(0, Math.min(1, (R.t - R.anlauf) / 1.6))) : k;
      neig = sstep(Math.max(0, Math.min(1, sitzt / 0.6)));
      if (k >= 1) {
        R.phase = 'ride';
        R.t = 0;
      }
    } else if (R.phase === 'board') {
      // Schlepplift: Startpunkt (mitbewegt) → an den Bügel
      const k = sstep(Math.min(1, R.t / BOARD_T));
      const f = R.p0 || (R.p0 = player.position.clone());
      player.position.set(f.x + (tgt.x - f.x) * k, f.y + (tgt.y - f.y) * k, f.z + (tgt.z - f.z) * k);
      player.heading = lerpAngle(R.h0, o.h, k);
      if (!this.skisOn && k < 0.5) S.gehe(player, dt, player.position.x, player.position.z, player.heading, null);
      else {
        this.pose(player, R.key, dt, k);
        this.greife(player, o, sstep(Math.max(0, k * 2 - 1)));
      }
      neig = k;
      if (R.t >= BOARD_T) R.phase = 'ride';
    } else if (R.phase === 'ride') {
      player.position.set(tgt.x, tgt.y, tgt.z);
      player.heading = o.h;
      this.pose(player, R.key, dt, 1);
      if (R.key === 'tbar') this.greife(player, o, 1);
      else {
        // die Pose gilt hier genau, sonst rutschen die Füße vom Hinsetzen nach
        player.rig.head.rotation.x += (0 - player.rig.head.rotation.x) * Math.min(1, dt * 6);
        if (R.key === 'chair') {
          const auf = L.open[R.i];
          S.buegel(player, K, R.seat, auf);
          if (auf < 0.12 && !R.zu) { R.zu = true; this.sound?.('liftBuegelZu'); }
          if (auf > 0.12 && R.zu) { R.zu = false; this.sound?.('liftBuegelAuf'); }
        } else {
          const auf = L.openOf(R.i, false);
          const zu = auf < (R.auf ?? auf) ? true : auf > (R.auf ?? auf) ? false : R.zu; // schließt sie gerade oder öffnet sie?
          if (zu !== R.zu && (zu || R.zu)) this.sound?.(zu ? 'liftTuerZu' : 'liftTuerAuf');
          R.zu = zu;
          R.auf = auf;
        }
      }
      neig = 1;
      if (this.arrived(o)) this.startExit(player, o);
    } else if (R.phase === 'exit' && R.key !== 'tbar') {
      const k = R.key === 'gondola' ? S.gondelAus(R, player, K, this) : S.sesselAus(R, player, K, this, this.skisOn);
      const auf = sstep(Math.min(1, R.t / 0.6));
      neig = 1 - auf;
      kam = R.key === 'gondola' ? 1 - sstep(Math.max(0, Math.min(1, (R.t - 0.6) / 1.4))) : 1 - sstep(Math.min(1, R.t / 1.2));
      if (k >= 1) {
        this.finish(player);
        return true;
      }
    } else if (R.phase === 'exit') {
      const dur = R.exT;
      const q = Math.min(1, R.t / dur);
      const k = q * (R.exS + q * (3 - 2 * R.exS + q * (R.exS - 2))); // mit dem Schwung des Lifts los, dann ausrollen
      const a = R.exA;
      const b = R.exB;
      const c = R.exC;
      const u = 1 - k;
      const x = u * u * a.x + 2 * u * k * b.x + k * k * c.x;
      const z = u * u * a.z + 2 * u * k * b.z + k * k * c.z;
      let y = a.y + (c.y - a.y) * k;
      if (R.key === 'tbar') y = this.world.groundHeightAt(x, z, y + 1) + (SKI_LIFT + (this.skisOn ? SKI_TIEF : 0)) * (1 - k);
      player.position.set(x, y, z);
      player.heading = lerpAngle(R.exH0, R.exH, k);
      if (!this.skisOn && R.t > 0.35) {
        player.rig.armL.grip.w = 0;
        S.gehe(player, dt, x, z, player.heading, null);
      } else {
        S.bezug(x, z);
        this.pose(player, R.key, dt, 1 - k * 0.6);
        this.greife(player, o, sstep(Math.max(0, 1 - R.t / 0.35)));
      }
      if (R.t >= dur) {
        this.finish(player);
        player.object.rotation.set(0, player.heading, 0);
        return true;
      }
    }
    if (R.key === 'tbar') neig = 0;
    player.object.rotation.set(o.neig * neig, player.heading, o.roll * neig, 'YXZ');
    // Kamera: hängt am Seil und pendelt nicht mit, so sieht man das Schaukeln. Mitte der Kabine bzw. des Sessels (beim Ein- und Aussteigen weich von/zur Figur)
    if (R.key === 'tbar' || R.phase === 'wait') {
      this.focus.copy(player.position);
    } else {
      const a = this.anchor(R.key, R.seat);
      const az = R.key === 'gondola' ? 0 : a.z;
      const c = _c;
      c.x = o.x + az * sh;
      c.y = o.y + a.y - SEAT_DROP;
      c.z = o.z + az * ch;
      this.focus.set(c.x, c.y, c.z).lerp(player.position, 1 - kam);
    }
    return false;
  }

  /** Überspringen: Abblenden → Sprung des Lifts → Aufblenden. */
  stepSkip(dt) {
    const R = this.ride;
    const S = R.skip;
    S.t += dt;
    if (!S.jumped && S.t >= FADE_T) {
      // alle Fahrzeuge dieses Lifts rücken gemeinsam vor (Seil), bis kurz vor die Ankunft
      const L = R.L;
      const a = this.arrivalAhead();
      const jump = Math.max(0, a - SKIP_LEAD * LIFT_RATE);
      L.clock = (((L.clock + jump) % L.Tcyc) + L.Tcyc) % L.Tcyc;
      this.teleported = true; // Kamera springt mit (driving.js)
      S.jumped = true;
      S.t = FADE_T;
    }
    if (!S.jumped) this.fade = Math.min(1, S.t / FADE_T);
    else {
      const k = (S.t - FADE_T - HOLD_T) / FADE_T;
      this.fade = Math.max(0, Math.min(1, 1 - k));
      if (k >= 1) {
        R.skip = null;
        this.fade = 0;
      }
    }
  }

  /** Steht das Fahrzeug (Lage o) an der Ausstiegsstelle? */
  atExit(o) {
    const R = this.ride;
    const L = R.L;
    const T = L.T;
    if (R.key === 'tbar') return o.e >= L.R - T.release && o.e < L.R;
    const exitEnd = R.key === 'gondola' ? 1 - R.end : 1;
    if (o.st !== exitEnd) return false;
    const sp = L.stationSpot(exitEnd, o.sd, _s);
    if (sp.side !== 1) return false;
    const mid = (T.unload[0] + T.unload[1]) / 2;
    return sp.z <= mid + (R.key === 'gondola' ? 0.6 : 0);
  }

  /** Oben (bzw. bei der Talfahrt unten) angekommen? */
  arrived(o) {
    const R = this.ride;
    if (R.t < 3 || R.skip) return false;
    if (!this.atExit(o)) return false;
    return R.key !== 'gondola' || R.L.openOf(R.i, false) > 0.85;
  }

  /** Aussteigen beginnen: Weg vom Sitz auf die Plattform (Gondel durch die Tür). */
  startExit(player, o) {
    const R = this.ride;
    const L = R.L;
    const T = L.T;
    const ch = Math.cos(o.h);
    const sh = Math.sin(o.h);
    const a = { x: player.position.x, y: player.position.y, z: player.position.z };
    let b;
    let c;
    let h;
    if (R.key === 'tbar') {
      // Spur biegt oben nach rechts ab: aus der Spur hinausgleiten
      const lift = L.lift;
      const s1 = lift.len - T.release;
      const g = L.g2;
      b = { x: lift.ax + lift.ux * (s1 + 1.8) + lift.rx * (g + 0.4), z: lift.az + lift.uz * (s1 + 1.8) + lift.rz * (g + 0.4) };
      c = { x: lift.ax + lift.ux * (s1 + 3.2) + lift.rx * (g + 3.4), z: lift.az + lift.uz * (s1 + 3.2) + lift.rz * (g + 3.4) };
      c.y = this.world.groundHeightAt(c.x, c.z, a.y + 2);
      h = Math.atan2(c.x - b.x, c.z - b.z);
    } else {
      const exitEnd = R.key === 'gondola' ? 1 - R.end : 1;
      const F = L.frames[exitEnd];
      const cw = R.key === 'gondola' ? 1.05 : 1.2;
      const sp = L.stationSpot(exitEnd, o.sd, _s);
      // vor der Lücke im Geländer bzw. in der Seitenwand (Ausgang) absetzen
      const lz = Math.max(T.exit[0] + 0.7, Math.min(T.exit[1] - 0.7, sp.z - (R.key === 'gondola' ? 1.5 : 1.3)));
      const out = L.toWorld(exitEnd, L.g2 + cw + (R.key === 'gondola' ? 1.1 : 0.9), lz, {});
      R.steig = F.y + (T.floor ?? 0.25);
      c = { x: out.x, y: F.y + (T.floor ?? 0.25), z: out.z };
      // Gondel: über die Tür (Fahrzeug-links = −x zeigt zum Gehweg)
      const dl = R.key === 'gondola' ? -1.35 : -0.2;
      b = { x: o.x + dl * ch + 0.3 * sh, z: o.z - dl * sh + 0.3 * ch };
      h = T.deck && exitEnd === 0 ? Math.atan2(-F.s, -F.c) : Math.atan2(F.c, -F.s); // Blick zum Ausgang: Außenseite (Stations-+x), im Tal zur Treppe (−z)
    }
    R.phase = 'exit';
    R.t = 0;
    if (R.key === 'tbar') {
      const weg = Math.hypot(b.x - a.x, b.z - a.z) * 2;
      const v = Math.max(0.3, o.v) * LIFT_RATE * (L.mul || 1);
      R.exT = Math.max(1.6, Math.min(2.8, (1.5 * weg) / v));
      R.exS = Math.min(2, (v * R.exT) / weg);
    }
    R.exA = a;
    R.exB = b;
    R.exC = c;
    R.exH0 = player.heading;
    R.exH = h;
    this.steiger.start();
    // Fahrzeug freigeben (Schleppbügel schnellt zurück); Kabine und Sessel erst, wenn man draußen ist
    if (R.key === 'tbar') this.release();
  }

  release() {
    const R = this.ride;
    if (!R || R.released) return;
    R.released = true;
    R.L.player = null;
    R.L.mulZiel = 1; // Lift läuft wieder normal
    R.skip = null;
    this.fade = 0;
    const cab = this.sys?.cabin && R.key === 'gondola' ? this.sys.cabin() : null;
    if (cab) cab.visible = false;
  }

  finish(player) {
    this.release();
    this.ride = null;
    this.showSkis(player, false);
    this.loese(player);
    player.object.rotation.set(0, player.heading, 0);
    player.velocity.set(0, 0, 0);
    player.onGround = true;
  }

  /** Sitzhaltung auflösen */
  loese(player) {
    const rig = player.rig;
    rig.upper.rotation.set(0, 0, 0);
    rig.head.rotation.x = 0;
    for (const arm of [rig.armL, rig.armR]) if (arm.grip) { arm.grip.w = 0; arm.grip.faust = null; }
    rig.armL.shoulder.rotation.y = 0; // nur die Sitzhaltung dreht die Schultern um y
    rig.armR.shoulder.rotation.y = 0;
    rig.hips.position.y = 0.95;
    // eine angefangene Landung von vorher nicht nachholen
    if (player.gang) Object.assign(player.gang, { crouch: 0, crouchV: 0, airT: 0, air: 0 });
  }

  /** so viel höher stehen die Schuhe mit Ski darunter (k = 0…1 eingeblendet) */
  skiHoch(k) { return this.skisOn ? (SKI_LIFT + SKI_TIEF) * sstep(Math.max(0, Math.min(1, k))) : 0; }

  /** Schlepplift: linke Hand greift den Stiel des Bügels, Füße und Ski liegen flach am Hang. */
  greife(player, o, w) {
    const rig = player.rig;
    const L = this.ride.L;
    const boden = (x, z) => this.world.groundHeightAt(x, z, o.y - 4);
    const B = buegelLage(o, L.ext[this.ride.i], boden, _bl);
    const arm = rig.armL;
    const G = arm.grip || (arm.grip = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pole: null, w: 0 });
    const c = Math.cos(player.heading);
    const s = Math.sin(player.heading);
    const dx = B.ax + B.dx * STIEL.hoch - player.position.x;
    const dz = B.az + B.dz * STIEL.hoch - player.position.z;
    G.p.set(dx * c - dz * s, B.ay + B.dy * STIEL.hoch - player.position.y, dx * s + dz * c);
    // Koordinaten des Oberkörpers
    G.p.sub(rig.hips.position).applyQuaternion(_hq.copy(rig.upper.quaternion).invert()).sub(rig.upper.position);
    G.q.copy(STIEL.q);
    G.pole = STIEL.pol;
    G.faust = null;
    G.w = w;
    const sh = Math.sin(o.h);
    const ch = Math.cos(o.h);
    const p = player.position;
    const hang = Math.atan2(boden(p.x + sh * 0.7, p.z + ch * 0.7) - boden(p.x - sh * 0.7, p.z - ch * 0.7), 1.4);
    for (const leg of [rig.legL, rig.legR]) leg.knee.rotation.x = Math.max(0.05, -leg.thigh.rotation.x - hang * w);
    if (this.skisOn) for (const { g, leg } of this.gear.skis) g.rotation.x = -(leg.thigh.rotation.x + leg.knee.rotation.x) - hang * w;
  }

  /** Sofort heraus (Tod, Neustart): Figur bleibt, wo sie ist. */
  abort(player) {
    if (!this.ride) return;
    this.finish(player);
  }

  // ---------------------------------------------------------------- Haltung

  /** Sitzen (Gondel, Sessel) bzw. am Bügel stehen (Schlepplift); w = 0 stehend … 1 ganz. */
  pose(player, key, dt, w) {
    const rig = player.rig;
    const k = Math.min(1, dt * 10);
    const lerp = (obj, prop, v) => {
      obj[prop] += (v - obj[prop]) * k;
    };
    const mix = (stand, ride) => stand + (ride - stand) * w;
    lerp(rig.hips.position, 'y', 0.95);
    if (key === 'tbar') {
      // leicht in die Knie, etwas zurückgelehnt; linke Hand an der Stange
      lerp(rig.upper.rotation, 'x', mix(0, -0.08));
      lerp(rig.upper.rotation, 'z', 0);
      for (const leg of [rig.legL, rig.legR]) {
        lerp(leg.thigh.rotation, 'x', mix(0, -0.32));
        lerp(leg.knee.rotation, 'x', mix(0.05, 0.4));
      }
      lerp(rig.armL.shoulder.rotation, 'x', mix(0, -0.6));
      lerp(rig.armL.shoulder.rotation, 'z', mix(0, 0.1));
      lerp(rig.armL.elbow.rotation, 'x', mix(0, -1.1));
      lerp(rig.armR.shoulder.rotation, 'x', mix(0, -0.25));
      lerp(rig.armR.shoulder.rotation, 'z', mix(0, -0.12));
      lerp(rig.armR.elbow.rotation, 'x', mix(0, -0.35));
    } else {
      const chair = key === 'chair';
      // locker sitzen: Oberkörper leicht nach vorn, Oberarme hängen fast senkrecht, Ellbogen etwas
      // nach außen gedreht und angewinkelt – die Hände liegen auf den Oberschenkeln
      lerp(rig.upper.rotation, 'x', mix(0, 0.15));
      lerp(rig.upper.rotation, 'z', 0);
      for (const leg of [rig.legL, rig.legR]) {
        lerp(leg.thigh.rotation, 'x', mix(0, -1.5));
        lerp(leg.knee.rotation, 'x', mix(0.05, chair ? 1.25 : 1.45));
      }
      for (const [arm, sd] of [[rig.armL, 1], [rig.armR, -1]]) {
        lerp(arm.shoulder.rotation, 'x', mix(0, -0.05));
        lerp(arm.shoulder.rotation, 'y', mix(0, -0.5 * sd));
        lerp(arm.shoulder.rotation, 'z', mix(0.1 * sd, -0.05 * sd));
        lerp(arm.elbow.rotation, 'x', mix(0, -0.9));
        // Hände flach auf die Oberschenkel (nur die realistische Figur wertet das aus)
        const G = arm.grip || (arm.grip = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pole: null, w: 0 });
        G.p.set(0.125 * sd, 0.2, 0.34);
        G.q.copy(sd > 0 ? LAP.l : LAP.r);
        G.pole = sd > 0 ? LAP.pl : LAP.pr;
        G.w += (w - G.w) * k;
        G.faust = 0;
      }
    }
    lerp(rig.head.rotation, 'y', 0);
    if (this.skisOn) {
      for (const { g, leg } of this.gear.skis) g.rotation.x = -(leg.thigh.rotation.x + leg.knee.rotation.x);
    }
  }

  /**
   * Ski an den Füßen (Sessel und Schlepplift): die gekauften Ski (skiModel), ohne Stöcke.
   * Ohne gekaufte Ski fährt man in Schuhen mit.
   */
  showSkis(player, on) {
    const G = this.gear;
    if (!G) return;
    if (on && this.skiModel) {
      G.build(this.skiModel);
      G.show(true);
      for (const { g } of G.poles) g.visible = false;
      for (const { g } of G.skis) g.position.y = -SKI_TIEF; // ganz unter die Schuhsohle
      this.skisOn = true;
    } else if (this.skisOn) {
      for (const { g } of G.skis) g.position.y = 0;
      G.show(false);
      this.skisOn = false;
    }
  }
}

function lerpAngle(a, b, t) {
  let d = b - a;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  return a + d * t;
}
