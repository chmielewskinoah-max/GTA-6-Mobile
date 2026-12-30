import * as THREE from 'three';
import { handQ } from './gunplay.js';

// Ein- und Aussteigen an Gondel, Sessel und Schlepplift – die Bewegungen der Figur für liftride.js.
//
// Gondel:  zur Tür gehen, am Rahmen festhalten, geduckt hinein, umdrehen, hinsetzen; beim Aussteigen aufstehen, zur
//          Tür drehen, festhalten, hinaus auf den Bahnsteig.
// Sessel:  in die Spur gehen, über die Schulter schauen, der Sessel kommt von hinten, hinsetzen, Bügel herunterziehen;
//          oben aufstehen und dem Sessel nach vorn und zur Seite weggehen (mit Ski: weggleiten).
// Die Anlage läuft dabei langsamer (L.mulZiel), so wie es das Personal für Fußgänger macht.
//
// Lage im Fahrzeug: x links, z in Fahrtrichtung, y ab Klemme (Kabine: Tür bei x = −1, Boden bei −4,914).

const BODEN = -4.914;
const TUER_X = -1.0;
export const SITZ_X = 0.21; // Polster rechts von der Tür, mit dem Rücken zur Rückwand
const HUEFTE_Z = -0.62;
const SCHENKEL = 0.45;
const BEUGE = 1.5; // Oberschenkel im Sitzen (rad)
const VOR = SCHENKEL * Math.sin(BEUGE); // so weit stehen die Füße vor der Hüfte
const TEMPO = 1.75; // Gehtempo (m/s)
const T = { hinein: 1.0, dreh: 0.6, setzen: 0.75, auf: 0.7, zurTuer: 0.75, hinaus: 0.6 };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _v = V();
const _w = V();
const _q = new THREE.Quaternion();
const klemm = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const ss = (t) => { t = klemm(t); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
export const dreh = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
/** gleichmäßiges Gehen mit weichem Anfang (Bruchteil a der Zeit) */
const los = (t, a = 0.2) => { t = klemm(t); return t < a ? (t * t) / (2 * a - a * a) : (2 * a * t - a * a) / (2 * a - a * a); };

// Türrahmen: Finger um die senkrechte Kante, Ellbogen nach außen unten
const RAHMEN = { L: handQ([0, 1, 0.1], [-0.35, 0, 1]), R: handQ([0, 1, 0.1], [0.35, 0, 1]) };
// Bügel des Sessels: quer vor dem Körper, von oben gefasst
const BUEGEL = { L: handQ([-1, 0, 0.05], [0, -0.45, 1]), R: handQ([1, 0, 0.05], [0, -0.45, 1]) };
const POL = { L: V(0.8, -0.75, -0.25).normalize(), R: V(-0.8, -0.75, -0.25).normalize() };

export class Steiger {
  constructor() {
    this.alt = V(); // letzter Ort (im Bezug der Füße)
    this.neu = true;
    this.duck = 0;
    this.mal = 0;
  }

  start() { this.neu = true; this.duck = 0; this.klang = {}; }

  /** Punkt in der Welt → Griffpunkt der Hand s ('L' | 'R') mit Stärke w */
  hand(player, s, p, q, w, faust = 1) {
    const { rig } = player;
    const arm = rig[`arm${s}`];
    const G = arm.grip || (arm.grip = { p: V(), q: new THREE.Quaternion(), pole: null, w: 0 });
    if (w <= 0) { G.w = 0; G.faust = null; return; }
    const c = Math.cos(player.heading);
    const si = Math.sin(player.heading);
    const dx = p.x - player.position.x;
    const dz = p.z - player.position.z;
    G.p.set(dx * c - dz * si, p.y - player.position.y, dx * si + dz * c);
    G.p.sub(rig.hips.position).applyQuaternion(_q.copy(rig.upper.quaternion).invert()).sub(rig.upper.position);
    G.q.copy(q);
    G.pole = POL[s];
    G.faust = faust;
    G.w = w;
  }

  /**
   * Gehen bzw. Stehen: Die Füße setzen auf dem Boden auf. fx, fz = Ort im Bezug des Bodens (Kabine oder Welt),
   * hf = Blickrichtung in diesem Bezug, boden(x, z) → Höhe in der Welt (oder null), ducken 0…1.
   */
  gehe(player, dt, fx, fz, hf, boden, ducken = 0) {
    const g = player.gang;
    if (this.neu) { this.alt.set(fx, 0, fz); this.neu = false; }
    const vx = dt > 0 ? (fx - this.alt.x) / dt : 0;
    const vz = dt > 0 ? (fz - this.alt.z) / dt : 0;
    this.alt.set(fx, 0, fz);
    const c = Math.cos(hf);
    const s = Math.sin(hf);
    const p = player.position;
    const { rig } = player;
    if (!g) player.animate(dt, Math.hypot(vx, vz));
    else g.update(dt, vx * c - vz * s, vx * s + vz * c, { onGround: true, vy: 0, heading: player.heading, x: p.x, y: p.y, z: p.z, ground: boden, still: false });
    this.duck += (ducken - this.duck) * Math.min(1, dt * 9);
    this.beuge(rig, this.duck);
  }

  /** Bezug der Füße wechseln (Bahnsteig ↔ Kabine), ohne dass ein Sprung als Schritt zählt */
  bezug(fx, fz) { this.alt.set(fx, 0, fz); this.neu = false; }

  /** Kopf einziehen: Oberkörper vor, etwas in die Knie */
  beuge(rig, d) {
    rig.upper.rotation.x += 0.62 * d;
    rig.head.rotation.x = -0.34 * d;
    rig.hips.position.y -= 0.13 * d;
  }

  /**
   * Hinsetzen / Aufstehen: s = 0 steht … 1 sitzt, füße bleiben stehen. Setzt Beine und Oberkörper; (x, z) der Hüfte
   * gehört VOR · sin hinter die Füße (siehe hueftZurueck), y der Figur = Boden − hueftTiefer(s).
   */
  sitz(player, haltung, key, dt, s, vorlage) {
    haltung.pose(player, key, dt, s);
    const { rig } = player;
    const knie = key === 'chair' ? 1.25 : 1.45;
    for (const leg of [rig.legL, rig.legR]) {
      leg.thigh.rotation.x = -BEUGE * s;
      leg.thigh.rotation.z *= 1 - Math.min(1, dt * 12);
      leg.knee.rotation.x = Math.max(0.03, knie * s + (BEUGE - knie) * s * (1 - s));
    }
    rig.hips.position.y = 0.95;
    rig.upper.rotation.x = vorlage;
    rig.upper.rotation.y *= 1 - Math.min(1, dt * 12);
    rig.head.rotation.x = -0.45 * Math.max(0, vorlage - 0.15);
    // Übergang vom Gehen: die Fußführung klingt aus, statt umzuspringen
    const W = rig.walk;
    if (W?.on && player.figRig) {
      W.b = Math.max(0, W.b - dt / 0.22);
      if (W.b > 0) player.figRig.mark(W); else W.on = false;
    }
  }

  // ---------------------------------------------------------------- Gondel

  /** Dauer des Wegs zur Tür: Abstand (m) */
  static anlauf(d) { return Math.max(0.25, d / TEMPO); }

  static get gondelZeit() { return T; }

  /**
   * Einsteigen in die Gondel zur Zeit R.t. K = { o, toW(x,y,z,out), dt }. Liefert { fertig, k } (k = Kamera 0…1).
   */
  gondelEin(R, player, K, haltung) {
    const { o, toW, dt } = K;
    const tA = R.anlauf;
    const t = R.t;
    const px = R.tuerX;
    const p = player.position;
    const boden = (x, z) => { const l = this.lokal(o, x, z); return l.x > TUER_X - 0.1 ? o.y + BODEN : R.steig; };
    if (t < tA) {
      const k = los(t / tA, 0.3);
      toW(px, BODEN, 0, _v);
      p.set(mix(R.p0.x, _v.x, k), R.steig, mix(R.p0.z, _v.z, k));
      // erst in Laufrichtung, kurz vor der Tür zur Tür drehen
      const weg = Math.atan2(_v.x - R.p0.x, _v.z - R.p0.z);
      const lang = klemm((tA - 0.3) / 0.6);
      const w1 = dreh(R.h0, weg, ss(t / 0.35) * lang);
      player.heading = dreh(w1, o.h + Math.PI / 2, ss((t - tA + 0.45) / 0.45));
      this.gehe(player, dt, p.x, p.z, player.heading, boden, 0);
      R.innen = false;
    } else {
      const a = t - tA;
      const k1 = klemm(a / T.hinein);
      const k2 = klemm((a - T.hinein * 0.72) / T.dreh);
      const s = klemm((a - T.hinein * 0.72 - T.dreh) / T.setzen);
      // Weg der Hüfte in der Kabine: Tür → Mitte → vor den Sitz
      const zS = HUEFTE_Z + VOR;
      let lx = mix(px, -0.12, k1 < 1 ? los(k1, 0.12) : 1);
      let lz = 0.04;
      lx = mix(lx, SITZ_X, ss(k2));
      lz = mix(lz, zS, ss(k2));
      const hs = o.h + Math.PI / 2;
      player.heading = dreh(hs, o.h, ss(k2));
      if (!R.innen) { R.innen = true; const l = this.lokal(o, p.x, p.z); this.bezug(l.x, l.z); }
      if (s <= 0) {
        toW(lx, BODEN, lz, _v);
        const y = lx < TUER_X - 0.2 ? R.steig : mix(R.steig, o.y + BODEN, ss((lx - TUER_X + 0.2) / 0.32));
        p.set(_v.x, y, _v.z);
        this.gehe(player, dt, lx, lz, player.heading - o.h, boden, ss((lx - px + 0.02) / 0.3));
      } else {
        this.sitzen(R, player, K, haltung, 'gondola', ss(s), o.y + BODEN, SITZ_X, zS, 0.62);
        if (s > 0.62) this.einmal('sitz', 'liftSitz');
      }
      // rechte Hand am vorderen Türholm, solange man hindurchsteigt
      const w = ss((a + 0.25) / 0.3) * (1 - ss((lx + 0.42) / 0.3));
      this.hand(player, 'R', toW(-0.98, BODEN + 1.12, 0.53, _w), RAHMEN.R, w, 0.8);
      if (s >= 1) return 1;
    }
    return 0;
  }

  /** Aussteigen aus der Gondel; R.exC = Ziel auf dem Bahnsteig, R.exH = Blick am Ende */
  gondelAus(R, player, K, haltung) {
    const { o, toW, dt } = K;
    const p = player.position;
    const t = R.t;
    const zS = HUEFTE_Z + VOR;
    const boden = (x, z) => { const l = this.lokal(o, x, z); return l.x > TUER_X - 0.1 ? o.y + BODEN : R.steig; };
    if (t < T.auf) {
      const s = 1 - ss(t / T.auf);
      this.sitzen(R, player, K, haltung, 'gondola', s, o.y + BODEN, SITZ_X, zS, 0.62);
      this.bezug(SITZ_X, zS);
      return 0;
    }
    const a = t - T.auf;
    const ax = -1.55;
    if (a < T.zurTuer + T.hinaus) {
      const k1 = klemm(a / T.zurTuer);
      const k2 = klemm((a - T.zurTuer * 0.8) / (T.hinaus + T.zurTuer * 0.2));
      let lx = mix(SITZ_X, -0.62, los(k1, 0.35));
      const lz = mix(zS, 0.04, ss(k1 * 1.15));
      lx = mix(lx, ax, k2);
      toW(lx, BODEN, lz, _v);
      const y = lx < TUER_X - 0.25 ? R.steig : mix(R.steig, o.y + BODEN, ss((lx - TUER_X + 0.25) / 0.3));
      p.set(_v.x, y, _v.z);
      player.heading = dreh(o.h, o.h - Math.PI / 2, ss(a / 0.62));
      this.gehe(player, dt, lx, lz, player.heading - o.h, boden, 1 - ss((-lx - 1.12) / 0.3));
      const w = ss((a - 0.3) / 0.3) * (1 - ss((-lx - 1.2) / 0.3));
      this.hand(player, 'L', toW(-0.98, BODEN + 1.12, 0.53, _w), RAHMEN.L, w, 0.8);
      return 0;
    }
    // auf dem Bahnsteig noch ein, zwei Schritte weiter
    if (!R.ex0) { R.ex0 = { x: p.x, z: p.z, h: player.heading, t: a }; this.bezug(p.x, p.z); R.exT = Math.max(0.35, Math.hypot(R.exC.x - p.x, R.exC.z - p.z) / 1.5); }
    const k = klemm((a - R.ex0.t) / R.exT);
    p.set(mix(R.ex0.x, R.exC.x, k), R.steig, mix(R.ex0.z, R.exC.z, k));
    player.heading = dreh(R.ex0.h, R.exH, ss(k));
    this.gehe(player, dt, p.x, p.z, player.heading, null, 0);
    return k;
  }

  /** Sitzphase in einem Fahrzeug: Füße stehen bei (fx, fz), Höhe bodenY; s 0…1 */
  sitzen(R, player, K, haltung, key, s, bodenY, fx, fz, vor0) {
    const { toW, o, dt } = K;
    const a = haltung.anchor(key, R.seat);
    const w = BEUGE * s;
    toW(fx, 0, fz - SCHENKEL * Math.sin(w), _v);
    toW(a.x, a.y - 0.85, a.z, _w);
    const e = ss((s - 0.55) / 0.45);
    const y = bodenY - SCHENKEL * (1 - Math.cos(w));
    player.position.set(mix(_v.x, _w.x, e), mix(y, _w.y, e), mix(_v.z, _w.z, e));
    player.heading = o.h;
    this.sitz(player, haltung, key, dt, s, mix(vor0, 0.15, ss(s)) + 0.34 * Math.sin(Math.PI * s));
  }

  // ---------------------------------------------------------------- Sessel

  /** Einsteigen am Sessel: R.spur = Platz in der Spur (Welt), der Sessel kommt von hinten */
  sesselEin(R, player, K, haltung, ski) {
    const { o, dt, toW } = K;
    const p = player.position;
    const h = o.h;
    const sx = Math.sin(h);
    const cz = Math.cos(h);
    if (R.t < R.anlauf || !R.da) {
      const k = los(R.t / R.anlauf, 0.3);
      p.set(mix(R.p0.x, R.spur.x, k), mix(R.p0.y, R.spur.y, k) + haltung.skiHoch(R.t / 0.3), mix(R.p0.z, R.spur.z, k));
      const weg = Math.atan2(R.spur.x - R.p0.x, R.spur.z - R.p0.z);
      const lang = klemm((R.anlauf - 0.35) / 0.6) * (ski ? 0.35 : 1);
      player.heading = dreh(dreh(R.h0, weg, ss(R.t / 0.35) * lang), h, ss((R.t - R.anlauf + 0.5) / 0.55));
      // vor der Hüfte liegt noch so viel Weg bis zur Sitzkante
      const vorn = (p.x - o.x) * sx + (p.z - o.z) * cz - 0.4;
      R.rest = vorn;
      if (ski) this.gleiten(player, haltung, dt, 0.35);
      else this.gehe(player, dt, p.x, p.z, player.heading, null, 0);
      // über die Schulter zum Sessel schauen, kurz vorher in die Knie
      const blick = ss((R.t - R.anlauf + 0.1) / 0.3) * ss((vorn - 0.05) / 0.35);
      player.rig.head.rotation.y += (0.95 - player.rig.head.rotation.y) * blick;
      const ober = player.rig.upper.rotation;
      ober.y = (ski ? 0 : ober.y) + 0.28 * blick; // auf Ski setzt niemand sonst die Drehung zurück
      if (R.t >= R.anlauf && vorn <= 0) { R.da = R.t; R.fuss = { x: p.x, z: p.z }; this.einmal('sitz', 'liftSitz'); }
      return 0;
    }
    const k = klemm((R.t - R.da) / 0.62);
    const s = ss(k);
    // Füße bleiben zuerst stehen, dann nimmt der Sessel die Figur mit
    const a = haltung.anchor('chair', R.seat);
    toW(a.x, a.y - 0.85, a.z, _w);
    const w = BEUGE * s;
    const e = ss(k * 1.15);
    p.set(mix(R.fuss.x - sx * SCHENKEL * Math.sin(w), _w.x, e), mix(R.spur.y + haltung.skiHoch(1) - SCHENKEL * (1 - Math.cos(w)), _w.y, e), mix(R.fuss.z - cz * SCHENKEL * Math.sin(w), _w.z, e));
    player.heading = dreh(player.heading, h, Math.min(1, dt * 12));
    this.sitz(player, haltung, 'chair', dt, s, mix(0.05, 0.15, s) + 0.3 * Math.sin(Math.PI * s));
    // die Füße (und Ski) tauchen dabei nie in den Boden
    const { thigh, knee } = player.rig.legL;
    const tief = 0.95 - 0.45 * Math.cos(thigh.rotation.x) - 0.5 * Math.cos(thigh.rotation.x + knee.rotation.x);
    p.y = Math.max(p.y, R.spur.y + haltung.skiHoch(1) - tief);
    return k;
  }

  /** Bügel: Hände greifen ihn, wenn er herunterkommt, und bleiben liegen, bis er wieder aufgeht (auf 0…1). */
  buegel(player, K, seat, auf) {
    const w = 1 - ss((auf - 0.3) / 0.3);
    if (w <= 0) return;
    const a = -1.75 * auf;
    const y = -0.27 * Math.cos(a) - 0.82 * Math.sin(a);
    const z = -0.27 * Math.sin(a) + 0.82 * Math.cos(a);
    const x = -0.84 + seat * 0.56;
    for (const [s, d] of [['L', 0.17], ['R', -0.17]]) this.hand(player, s, K.toW(x + d, -2.78 + y + 0.02, z - 0.42, _w), BUEGEL[s], w, 0.85);
  }

  /** Aussteigen am Sessel: aufstehen, nach vorn und zur Seite weg */
  sesselAus(R, player, K, haltung, ski) {
    const { o, dt, toW } = K;
    const p = player.position;
    const TA = 0.55;
    const sx = Math.sin(o.h);
    const cz = Math.cos(o.h);
    if (R.t < TA) {
      const s = 1 - ss(R.t / TA);
      const a = haltung.anchor('chair', R.seat);
      // Füße vor der Sitzkante aufsetzen
      const w = BEUGE * s;
      toW(a.x, 0, a.z + VOR + 0.12 - SCHENKEL * Math.sin(w), _v);
      toW(a.x, a.y - 0.85, a.z, _w);
      const e = ss((s - 0.5) / 0.5);
      p.set(mix(_v.x, _w.x, e), mix(R.steig + haltung.skiHoch(1) - SCHENKEL * (1 - Math.cos(w)), _w.y, e), mix(_v.z, _w.z, e));
      player.heading = o.h;
      this.sitz(player, haltung, 'chair', dt, s, mix(0.04, 0.15, s) + 0.42 * Math.sin(Math.PI * s));
      this.bezug(p.x, p.z);
      return 0;
    }
    if (!R.ex0) {
      const vor = 1.05;
      R.ex0 = { x: p.x, z: p.z, bx: p.x + sx * vor, bz: p.z + cz * vor, h: player.heading };
      R.exT = (vor * 0.8 + Math.hypot(R.exC.x - R.ex0.bx, R.exC.z - R.ex0.bz)) / (ski ? 2.3 : 1.7);
    }
    const E = R.ex0;
    const k = klemm((R.t - TA) / R.exT);
    const u = 1 - k;
    const x0 = p.x;
    const z0 = p.z;
    p.x = u * u * E.x + 2 * u * k * E.bx + k * k * R.exC.x;
    p.z = u * u * E.z + 2 * u * k * E.bz + k * k * R.exC.z;
    p.y = mix(R.steig, R.exC.y, k) + haltung.skiHoch((1 - k) / 0.2);
    if (Math.hypot(p.x - x0, p.z - z0) > 1e-4) player.heading = dreh(player.heading, dreh(Math.atan2(p.x - x0, p.z - z0), R.exH, ss((k - 0.6) / 0.4)), Math.min(1, dt * 9));
    if (ski) this.gleiten(player, haltung, dt, 0.5 * (1 - k));
    else this.gehe(player, dt, p.x, p.z, player.heading, null, 0);
    return k;
  }

  /** auf Ski stehen und gleiten: locker in den Knien */
  gleiten(player, haltung, dt, w) {
    haltung.pose(player, 'tbar', dt, w);
    for (const s of ['L', 'R']) { const G = player.rig[`arm${s}`].grip; if (G) G.w *= 1 - Math.min(1, dt * 8); }
  }

  einmal(k, name) { if (this.klang[k]) return; this.klang[k] = true; this.sound?.(name); }

  lokal(o, x, z) {
    const c = Math.cos(o.h);
    const s = Math.sin(o.h);
    const dx = x - o.x;
    const dz = z - o.z;
    this.l = this.l || { x: 0, z: 0 };
    this.l.x = dx * c - dz * s;
    this.l.z = dx * s + dz * c;
    return this.l;
  }
}
