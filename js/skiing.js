import * as THREE from 'three';
import { SPEED_DISPLAY } from './traffic.js';
import { CELL, CHUNK } from './terrain.js';
import { WORLD } from './layout.js';
import { SKI_MODELS } from './skimodels.js';

export { SKI_MODELS };

// Skifahren: eigene Physik mit festem Zeitschritt (unabhängig von der Bildrate), geglätteter Boden,
// Ski- und Fahrtrichtung getrennt (die Kanten ziehen die Fahrt nach), Carven/Rutschen, Anschieben,
// Abheben an Kanten und Kuppen, Körperhaltung. Zustand 'ski' in driving.js; Steuerung, Kamera,
// Effekte, Tricks und Laden hängen sich über die Schnittstelle unten an.

// ================================================================ Stellwerte
// Alle Fahrwerte an einer Stelle. Geschwindigkeiten in m/s der Spielwelt (Tacho = × 3,6 × 1,5).
export const SKI = {
  DT: 1 / 120,            // fester Physik-Zeitschritt (s)
  G: 9.8,

  // --- Gleiten -------------------------------------------------------------
  FRICTION: 0.03,         // Gleitreibung auf der Piste (× Normalkraft)
  FRICTION_OFF: 0.06,     // im Tiefschnee neben der Piste
  DEEP_DRAG: 0.03,        // Tiefschnee: zusätzlich × v (bremst schnelle Fahrt stärker)
  FRICTION_PLOWED: 0.3,   // geräumte Flächen, Straßen, Wege
  FRICTION_GRASS: 0.55,   // Gras, Erde (kaum Schnee)
  DRAG_UP: 0.0124,        // Luftwiderstand aufrecht (× v²) → 33 % Gefälle ≈ 15 m/s
  DRAG_TUCK: 0.0058,      // in der Hocke (× v²)       → 33 % Gefälle ≈ 22 m/s
  AIR_DRAG: 0.006,        // im Flug (× v²)

  // --- Lenken --------------------------------------------------------------
  STEER_IN: 0.035,        // s: so schnell baut sich die Lenkung auf (Zeitkonstante; sichtbar sofort)
  STEER_OUT: 0.07,        // s: so schnell geht sie zurück
  TURN_SLOW: 2.7,         // rad/s höchste Drehrate der Ski bei wenig Tempo (voll gelenkt)
  TURN_LAT: 24,           // m/s²: bei Tempo dreht man voll gelenkt so scharf, dass diese Querbeschleunigung nötig wäre
                          //       (Drehrate = TURN_LAT / Tempo) → mehr als die Kante hält: rutschen
  HOLD_STEER: 0.52,       // Taste nur halten = so stark gelenkt (sauberes Carven); nach außen ziehen bis 1 (Rutschen)
  GRIP: 1.6,              // Kantengriff: höchste Querbeschleunigung = GRIP × Normalkraft
  CARVE_LOSS: 0.035,      // Carven kostet so viel Tempo je m/s Richtungsänderung
  SKID_LOSS: 0.55,        // Rutschen: zusätzliche Bremsung je m/s Querrutschen (1/s)

  // --- Bremsen, Anschieben, Hocke ------------------------------------------
  BRAKE: 6.5,             // m/s² Bremsen (beide Tasten)
  BRAKE_ANGLE: 1.2,       // rad: so quer stehen die Ski beim Bremsen
  HOLD_STILL: 0.6,        // m/s: darunter bleibt man beim Bremsen stehen (auch am Hang)
  PUSH_V: 3.4,            // m/s: bis zu diesem Tempo schiebt die Figur mit den Stöcken an
  PUSH_A: 2.4,            // m/s² Anschieben
  PUSH_SLOPE: 1.0,        // nur wenn der Hang weniger als so viel antreibt (m/s²)
  UPHILL_TURN: 1.6,       // rad/s: steht man bergauf und kommt nicht weiter, drehen die Ski talwärts
  TUCK_T: 0.14,           // s: in die Hocke / heraus
  TUCK_TURN: 0.82,        // in der Hocke dreht man etwas langsamer

  // --- Springen, Fliegen, Landen -------------------------------------------
  POP: 3.3,               // m/s Absprung (nach oben wischen) → gut einen halben Meter hoch
  POP_LIP: 2.2,           // m/s zusätzlich an der Schanzenkante (die Schanze wirft schon nach oben)
  LIP_WINDOW: 0.15,       // s: auf der Schanzenrampe wird der Absprung bis zur Kante aufgehoben (so lange nach dem Verlassen der Rampe noch)
  COYOTE: 0.12,           // s: nach dem Abheben zählt ein Absprung noch
  LIFT_MARGIN: 1.5,       // m/s²: Abheben erst, wenn der Boden um so viel schneller wegfällt als g
  MICRO_AIR: 0.16,        // s: kürzere Flüge zählen nicht als Sprung (kein Zittern, keine Landung)
  LAND_HARD: 7,           // m/s senkrecht zum Hang: darüber wackelt man und verliert Tempo
  STEP_UP: 0.32,          // m: so hohe Kanten (Bordstein, Wegrand) fährt man hinauf

  // --- Tricks und Landungen (überall möglich, Punkte nur im Funpark) --------
  SPIN_RATE: 8.4,         // rad/s Drehen in der Luft (360° in gut 0,7 s); × Modell
  FLIP_RATE: 7.2,         // rad/s Salto
  ROT_MAX: 1.8,           // geführt: bei knapper Flugzeit bis zu so viel schneller (360° auch an der kleinen Schanze)
  ROT_SLACK: 0.15,        // s: so knapp darf ein Trick noch angesagt werden (danach wird er ignoriert)
  LAND_CLEAN: 0.35,       // rad (20°): bis hier verdreht = saubere Landung (kleiner Schub)
  LAND_CRASH: 1.05,       // rad (60°): mehr verdreht = Sturz (× Modell „land“)
  FLIP_CRASH: 1.25,       // rad (~70°): Salto nicht fertig (Kopf unten) = Sturz
  CLEAN_BOOST: 0.7,       // m/s Schub nach sauberer Landung
  SLOPPY_LOSS: 0.12,      // Anteil Tempo weg bei wackliger Landung
  IMPACT_CRASH: 15,       // m/s senkrecht zum Hang (Klippe): Sturz mit Schaden
  WALL_CRASH: 5.6,        // m/s frontal in Baum, Haus, Stütze, Auto: Sturz (Tacho ≈ 30 km/h)
  WALL_HURT: 9,           // m/s: ab hier tut es weh (Schaden)
  RAIL_SNAP: 0.9,         // m: so nah an Box/Rail wird man beim Draufspringen draufgezogen
  RAIL_FRICTION: 0.7,     // m/s² Bremsen auf Box/Rail
  PIPE_FOLLOW: 7,         // 1/s: in der Halfpipe drehen die Ski mit der Fahrt (Wand hoch, Wand runter)

  // --- Körper ----------------------------------------------------------------
  LEAN_MAX: 0.62,         // rad: höchste Schräglage in Kurven
  RADIUS: 0.32,           // Kollision (m)
  HEIGHT: 1.75,
};

// Ski-Modelle (Daten in skimodels.js, damit Gebäude und Laden sie ohne die Physik laden können)

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const sstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const damp = (cur, tgt, rate, dt) => cur + (tgt - cur) * (1 - Math.exp(-rate * dt));
export const kmh = (v) => Math.round(Math.abs(v) * 3.6 * SPEED_DISPLAY);

// ================================================================ Boden

/**
 * Geglätteter Boden fürs Skifahren. Das Gelände ist ein 4-m-Dreiecksraster – darauf springt die
 * Neigung an jeder Dreieckskante. Hier läuft durch dieselben Rasterpunkte eine glatte Fläche
 * (bikubisch, Catmull-Rom): Höhe und Neigung ändern sich stetig, Figur und Kamera ruckeln nicht.
 * Die Funpark-Elemente (Schanzen, Halfpipe) kommen exakt obendrauf – ihre Kanten bleiben scharf.
 * Brücken, Mauern, Boxen und Rails: wo sie höher sind, zählt ihre Oberfläche.
 */
export class SkiGround {
  constructor(world) {
    this.world = world;
    this.terrain = world.terrain;
    this.ski = world.ski;
    this.N = CHUNK / CELL;
    this.CX = (WORLD.x1 - WORLD.x0) / CHUNK;
    this.CZ = (WORLD.z1 - WORLD.z0) / CHUNK;
    this.MAXI = this.CX * this.N;
    this.MAXJ = this.CZ * this.N;
    this.lastKey = -1;
    this.lastGrid = null;
    this.p = new Float32Array(16);
  }

  /** Höhe des Rasterpunkts (I, J) (dieselben Werte wie das Gelände-Mesh). */
  vtx(I, J) {
    const N = this.N;
    I = I < 0 ? 0 : I > this.MAXI ? this.MAXI : I;
    J = J < 0 ? 0 : J > this.MAXJ ? this.MAXJ : J;
    const ci = Math.min(this.CX - 1, Math.floor(I / N));
    const cj = Math.min(this.CZ - 1, Math.floor(J / N));
    const key = ci * 1000 + cj;
    if (key !== this.lastKey) {
      this.lastKey = key;
      this.lastGrid = this.terrain.grid(ci, cj);
    }
    return this.lastGrid[(J - cj * N) * (N + 1) + (I - ci * N)];
  }

  /** Glattes Gelände: out.h, out.gx (dh/dx), out.gz (dh/dz). */
  smooth(x, z, out) {
    const gx = (x - WORLD.x0) / CELL;
    const gz = (z - WORLD.z0) / CELL;
    const I = Math.floor(gx);
    const J = Math.floor(gz);
    const tx = gx - I;
    const tz = gz - J;
    const p = this.p;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) p[j * 4 + i] = this.vtx(I - 1 + i, J - 1 + j);
    const wx = cr(tx, W0);
    const dx = crd(tx, D0);
    const wz = cr(tz, W1);
    const dz = crd(tz, D1);
    let h = 0;
    let hx = 0;
    let hz = 0;
    for (let j = 0; j < 4; j++) {
      let row = 0;
      let rowD = 0;
      for (let i = 0; i < 4; i++) {
        const v = p[j * 4 + i];
        row += wx[i] * v;
        rowD += dx[i] * v;
      }
      h += wz[j] * row;
      hx += wz[j] * rowD;
      hz += dz[j] * row;
    }
    out.h = h;
    out.gx = hx / CELL;
    out.gz = hz / CELL;
    return out;
  }

  /**
   * Boden unter (x, z) für jemanden auf Höhe y: out.h, out.n (Normale), out.feat (Funpark-Höhe
   * über dem Hang), out.kind ('snow' | 'support' | 'deck').
   */
  sample(x, z, y, out, dx = 0, dz = 1) {
    this.smooth(x, z, out);
    let h = out.h;
    let gx = out.gx;
    let gz = out.gz;
    out.kind = 'snow';
    out.feat = 0;
    const S = this.ski;
    if (S?.surfaceAt) {
      const b = S.park?.box;
      if (b && x > b[0] - 1 && x < b[1] + 1 && z > b[2] - 1 && z < b[3] + 1) {
        // Neigung in Fahrtrichtung von hinten gemessen: an einer Kante (Schanze, Tisch) zählt die Fläche,
        // auf der man gerade ist, nicht ein Mittel aus beiden
        const e = 0.05;
        const f0 = S.surfaceAt(x, z);
        const back = (f0 - S.surfaceAt(x - dx * e, z - dz * e)) / e;
        const side = (S.surfaceAt(x + dz * e, z - dx * e) - S.surfaceAt(x - dz * e, z + dx * e)) / (2 * e);
        h += f0;
        gx += back * dx + side * dz;
        gz += back * dz - side * dx;
        out.feat = f0;
      }
    }
    // Brücken und Gelände-Ausnahmen (Felder, Straßen auf Dämmen): dann zählt der echte Boden
    const W = this.world;
    const exact = W.groundHeightAt(x, z, y + 1.2);
    const tri = this.terrain.heightAt(x, z) + out.feat;
    // nah am sichtbaren Gelände bleiben (an scharfen Kanten von Bauplätzen weicht die glatte Fläche ab)
    if (h < tri - 0.04) h = tri - 0.04;
    else if (h > tri + 0.1) h = tri + 0.1;
    if (exact > tri + 0.2) {
      h = exact;
      const e = 0.4;
      gx = (W.groundHeightAt(x + e, z, y + 1.2) - W.groundHeightAt(x - e, z, y + 1.2)) / (2 * e);
      gz = (W.groundHeightAt(x, z + e, y + 1.2) - W.groundHeightAt(x, z - e, y + 1.2)) / (2 * e);
      out.kind = 'deck';
    }
    // Oberkanten fester Hindernisse (Boxen, Rails, Mauern), wenn man darauf ist
    if (W.supportAt) {
      const top = W.supportAt(x, z, y + SKI.STEP_UP, 0.05);
      if (top > h + 0.02) {
        h = top;
        gx = 0;
        gz = 0;
        out.kind = 'support';
      }
    }
    out.h = h;
    out.gx = gx;
    out.gz = gz;
    const inv = 1 / Math.sqrt(1 + gx * gx + gz * gz);
    out.n.set(-gx * inv, inv, -gz * inv);
    return out;
  }
}

// Catmull-Rom-Gewichte und Ableitungen
const W0 = new Float32Array(4);
const W1 = new Float32Array(4);
const D0 = new Float32Array(4);
const D1 = new Float32Array(4);
function cr(t, w) {
  const t2 = t * t;
  const t3 = t2 * t;
  w[0] = (-t3 + 2 * t2 - t) * 0.5;
  w[1] = (3 * t3 - 5 * t2 + 2) * 0.5;
  w[2] = (-3 * t3 + 4 * t2 + t) * 0.5;
  w[3] = (t3 - t2) * 0.5;
  return w;
}
function crd(t, w) {
  const t2 = t * t;
  w[0] = (-3 * t2 + 4 * t - 1) * 0.5;
  w[1] = (9 * t2 - 10 * t) * 0.5;
  w[2] = (-9 * t2 + 8 * t + 1) * 0.5;
  w[3] = (3 * t2 - 2 * t) * 0.5;
  return w;
}

const newSample = () => ({ h: 0, gx: 0, gz: 0, n: new THREE.Vector3(0, 1, 0), feat: 0, kind: 'snow' });

// ================================================================ Physik

const _s = new THREE.Vector3();
const _r = new THREE.Vector3();
const _t = new THREE.Vector3();
const _prev = new THREE.Vector3();
const _col = new THREE.Vector3();
const _pc = { s: 0, l: 0 };
const _e = new THREE.Euler();
const _q0 = new THREE.Quaternion();
const _q1 = new THREE.Quaternion();
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/**
 * Der Skifahrer als Massepunkt am Boden (bzw. in der Luft). Kennt Ski-Richtung (yaw) und
 * Geschwindigkeit getrennt. step(dt, ctl) mit ctl = { steer −1..1 (rechts +), brake, tuck, jump }.
 */
export class Skier {
  constructor(world) {
    this.world = world;
    this.ground = new SkiGround(world);
    this.model = SKI_MODELS.allround;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.n = new THREE.Vector3(0, 1, 0);
    this.gs = newSample();
    this.gs2 = newSample();
    this.yaw = 0;          // Richtung der Ski (vorne = sin, cos)
    this.u = 0;            // geglättete Lenkung
    this.tuck = 0;         // 0 aufrecht … 1 Hocke
    this.air = false;
    this.airT = 0;         // Sekunden in der Luft
    this.groundT = 0;      // Sekunden am Boden
    this.latAcc = 0;       // Querbeschleunigung (+ = Kurve nach rechts) → Schräglage
    this.skid = 0;         // m/s Querrutschen → Schneestaub, Kratzen
    this.carve = 0;        // 0..1 wie sauber die Kante greift
    this.braking = false;
    this.pushing = false;
    this.pushArmed = false; // Anschieben erst nach der ersten Eingabe (nach dem Anschnallen, nach dem Bremsen)
    this.popQueued = 0;    // s: aufgehobener Absprung (kurz vor der Schanzenkante)
    this.coyote = 0;       // s: Absprung nach dem Abheben noch möglich
    this.lipPop = false;
    this.events = [];      // { type: 'takeoff'|'land'|'wall'|'pop', … } – liest Skiing nach jedem Bild
    this.surface = 1;      // 1 Piste … 0 Tiefschnee (für Effekte)
    this.plowed = false;
    this.feat = 0;
    this.featKind = null;  // Funpark-Element unter den Füßen ('kicker' | 'pipe' | null)
    this.takeoff = null;   // { y, feat, kicker, n } beim Abheben
    this.stuckT = 0;
    this.maxY = 0;
    // Tricks in der Luft (geführte Drehung): Ziel und Ist, Drehung um die Hochachse (spin) und
    // die Querachse (flip, + = vorwärts)
    this.baseYaw = 0;
    this.spin = 0;
    this.spinU = 0;        // angesagt (Vielfache von 180°)
    this.autoSpin = 0;     // Halfpipe: halbe Drehung von selbst (zählt nicht als Trick)
    this.flip = 0;
    this.prevFlip = 0;
    this.flipU = 0;        // angesagt (Vielfache von 360°)
    this.grab = false;
    this.grabT = 0;
    this.tLand = 1;        // erwartete Flugzeit (s seit dem Abheben)
    this.predAt = 0;
    this.rail = null;      // { f, s, v, side, … } beim Rutschen auf Box/Rail
    this.railDone = null;  // zuletzt gerutscht (für die Punkte nach der Landung)
    this.crashed = null;   // Sturz: { cause, v, hurt } – Skiing übernimmt
    this.inPipe = false;
  }

  get speed() {
    return this.vel.length();
  }

  /** Auf (x, z) mit Blick yaw abstellen (steht still). */
  reset(x, z, yaw, y = null) {
    const g = this.ground.sample(x, z, y ?? this.world.groundHeightAt(x, z, Infinity), this.gs);
    this.pos.set(x, g.h, z);
    this.vel.set(0, 0, 0);
    this.n.copy(g.n);
    this.yaw = yaw;
    this.u = 0;
    this.tuck = 0;
    this.air = false;
    this.airT = 0;
    this.groundT = 1;
    this.latAcc = 0;
    this.skid = 0;
    this.braking = false;
    this.pushing = false;
    this.pushArmed = false;
    this.popQueued = 0;
    this.coyote = 0;
    this.events.length = 0;
    this.spin = this.spinU = this.autoSpin = this.flip = this.flipU = 0;
    this.grab = false;
    this.grabT = 0;
    this.rail = null;
    this.railDone = null;
    this.crashed = null;
  }

  /** Mit Schwung starten (z. B. oben am Schlepplift). */
  launch(speed) {
    this.vel.set(Math.sin(this.yaw) * speed, 0, Math.cos(this.yaw) * speed);
    this.projectVel(this.n);
    this.pushArmed = true;
  }

  /** Ski-Richtung auf der Hangebene (out) und rechts davon (r). */
  basis(n, s, r) {
    s.set(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    s.addScaledVector(n, -s.dot(n)).normalize();
    r.crossVectors(s, n); // rechts (Modell: +x = links)
  }

  /** Geschwindigkeit in die Hangebene drehen (Betrag bleibt bei kleinen Knicken erhalten). */
  projectVel(n) {
    const v = this.vel;
    const sp = v.length();
    if (sp < 1e-6) return;
    const vn = v.dot(n);
    v.addScaledVector(n, -vn);
    const l = v.length();
    if (l < 1e-6) return;
    // kleiner Knick (Wellen, Übergänge, Halfpipe): Tempo bleibt; großer Knick: Aufprall
    const keep = Math.abs(vn) / sp < 0.42 ? sp : l;
    v.multiplyScalar(keep / l);
  }

  /** Reibung je nach Untergrund (Piste, Tiefschnee, geräumt, Gras); neu bestimmt alle 0,8 m. */
  friction(x, z) {
    const fc = this.fcache ||= { x: Infinity, z: 0, feat: -1, mu: SKI.FRICTION };
    if (Math.abs(x - fc.x) + Math.abs(z - fc.z) < 0.8 && (this.feat > 0.05) === (fc.feat > 0.05) && this.gs.kind === fc.kind) return fc.mu;
    fc.x = x;
    fc.z = z;
    fc.feat = this.feat;
    fc.kind = this.gs.kind;
    fc.mu = this.frictionAt(x, z);
    return fc.mu;
  }

  frictionAt(x, z) {
    const W = this.world;
    const snow = W.snowAt ? W.snowAt(x, z) : { snow: 1, plowed: false };
    const pm = this.pisteAt ? this.pisteAt(x, z) : 1;
    this.surface = pm;
    this.plowed = snow.plowed;
    let mu = SKI.FRICTION_OFF + (SKI.FRICTION - SKI.FRICTION_OFF) * pm;
    if (this.feat > 0.05) mu = SKI.FRICTION; // Funpark-Elemente sind präpariert
    if (snow.plowed && this.gs.kind !== 'support') mu = Math.max(mu, SKI.FRICTION_PLOWED);
    if (snow.snow < 0.6) mu = Math.max(mu, SKI.FRICTION_GRASS * (1 - snow.snow / 0.6) + mu * (snow.snow / 0.6));
    this.deep = (1 - pm) * (snow.plowed ? 0 : 1) * (this.feat > 0.05 ? 0 : 1);
    this.snowK = snow.snow;
    return mu;
  }

  step(dt, c) {
    // Lenkung: baut sich sofort sichtbar und weich auf, geht weich zurück
    const tgt = clamp(c.steer || 0, -1, 1);
    const growing = Math.abs(tgt) > Math.abs(this.u) || Math.sign(tgt) !== Math.sign(this.u);
    const steady = this.model.steady * sstep(8, 24, this.speed);
    const tau = (growing ? SKI.STEER_IN : SKI.STEER_OUT) * (1 + steady * 1.6);
    this.u += (tgt - this.u) * (1 - Math.exp(-dt / tau));
    this.tuck = damp(this.tuck, c.tuck ? 1 : 0, 1 / SKI.TUCK_T, dt);
    if (c.steer || c.tuck || c.jump) this.pushArmed = true;
    if (this.popQueued > 0) this.popQueued -= dt;
    if (this.coyote > 0) this.coyote -= dt;
    if (this.crashed) return;
    this.grab = !!c.grab && this.air;
    if (this.rail) this.stepRail(dt, c);
    else if (this.air) this.stepAir(dt, c);
    else this.stepGround(dt, c);
    if (!this.rail && !this.crashed) this.checkRail(c);
  }

  // ------------------------------------------------------------ Funpark-Lage

  /** s (entlang) und l (quer) im Funpark, oder null außerhalb. */
  parkCoords(x, z, out) {
    const P = this.world.ski?.park;
    if (!P) return null;
    const b = P.box;
    if (x < b[0] || x > b[1] || z < b[2] || z > b[3]) return null;
    const dx = x - P.x0;
    const dz = z - P.z0;
    out.s = dx * P.ux + dz * P.uz;
    out.l = dx * P.lx + dz * P.lz;
    return out;
  }

  /** In der Halfpipe (an einer Wand: wall = Abstand von der Mitte über 3 m)? */
  pipeAt(x, z) {
    const c = this.parkCoords(x, z, _pc);
    if (!c) return null;
    for (const f of this.world.ski.features) {
      if (f.type === 'pipe' && c.s > f.s0 + 6 && c.s < f.s1 - 4 && Math.abs(c.l) < 8.6) return c;
    }
    return null;
  }

  // ------------------------------------------------------------ Tricks

  /** Wann landet man (s ab jetzt)? Flugbahn in kleinen Schritten gegen den Boden. */
  predictLanding() {
    const p = this.pos;
    const v = this.vel;
    const W = this.world;
    for (let t = 0.05; t < 4; t += 0.05) {
      const x = p.x + v.x * t;
      const z = p.z + v.z * t;
      const y = p.y + v.y * t - 0.5 * SKI.G * t * t;
      if (y <= W.groundHeightAt(x, z, y + 0.5)) return t;
    }
    return 4;
  }

  /** Beginn eines Flugs: Trick-Zustand zurücksetzen, Flugzeit schätzen, Halfpipe-Hilfe. */
  beginAir() {
    this.baseYaw = this.yaw;
    this.spin = this.spinU = this.autoSpin = 0;
    this.flip = this.flipU = 0;
    this.grabT = 0;
    // Halfpipe: über die Kante hinaus = senkrecht hoch und zurück in die Pipe, halbe Drehung von selbst
    const pc = this.pipeAt(this.pos.x, this.pos.z);
    if (pc && Math.abs(pc.l) > 5.5) {
      const P = this.world.ski.park;
      const side = Math.sign(pc.l);
      const vl = this.vel.x * P.lx + this.vel.z * P.lz;
      if (vl * side > 0) {
        this.vel.x -= P.lx * vl;
        this.vel.z -= P.lz * vl;
      }
      // Drehung über die Talseite: Blick die Wand hinauf → Blick die Wand hinunter
      // (an der Pipe-Achse gespiegelt; senkrecht hoch = halbe Drehung)
      const down = Math.atan2(P.ux, P.uz);
      const a = wrap(this.yaw - down);
      this.autoSpin = Math.abs(a) < Math.PI / 2 ? -2 * a : Math.PI * (a >= 0 ? 1 : -1);
    }
    this.tLand = this.predictLanding();
    this.predAt = 0;
  }

  /** Geste in der Luft: 'side' (dir ±1) = halbe Drehung mehr, 'up' = Rückwärts-, 'down' = Vorwärtssalto. */
  queueTrick(type, dir = 1) {
    if (!this.air || this.rail || this.crashed) return false;
    const left = this.tLand - this.airT + SKI.ROT_SLACK;
    const m = this.model;
    if (type === 'side') {
      if (this.spinU !== 0 && Math.sign(this.spinU) !== dir) return false;
      const want = this.spinU + dir * Math.PI;
      if (Math.abs(want) > 4 * Math.PI + 0.01) return false;
      const rest = Math.abs(this.autoSpin + want - this.spin);
      if (rest / (SKI.SPIN_RATE * m.spin * SKI.ROT_MAX) > left) return false;
      this.spinU = want;
      return true;
    }
    if (type === 'up' || type === 'down') {
      const d = type === 'down' ? 1 : -1;
      if (this.flipU !== 0 && Math.sign(this.flipU) !== d) return false;
      const want = this.flipU + d * 2 * Math.PI;
      if (Math.abs(want) > 4 * Math.PI + 0.01) return false;
      const rest = Math.abs(want - this.flip);
      if (rest / (SKI.FLIP_RATE * m.spin * SKI.ROT_MAX) > left) return false;
      this.flipU = want;
      return true;
    }
    return false;
  }

  /** Geführte Drehung: so schnell, dass sie vor der Landung fertig ist (fester Zeitschritt). */
  rotateTricks(dt) {
    if (this.airT - this.predAt > 0.15) {
      this.tLand = this.airT + this.predictLanding();
      this.predAt = this.airT;
    }
    const m = this.model;
    const left = Math.max(0.12, this.tLand - this.airT - 0.1);
    let r = this.autoSpin + this.spinU - this.spin;
    if (Math.abs(r) > 1e-4) {
      const w0 = SKI.SPIN_RATE * m.spin;
      const w = clamp(Math.abs(r) / left, w0 * 0.8, w0 * SKI.ROT_MAX);
      this.spin += Math.sign(r) * Math.min(Math.abs(r), w * dt);
    }
    r = this.flipU - this.flip;
    if (Math.abs(r) > 1e-4) {
      const w0 = SKI.FLIP_RATE * m.spin;
      const w = clamp(Math.abs(r) / left, w0 * 0.8, w0 * SKI.ROT_MAX);
      this.flip += Math.sign(r) * Math.min(Math.abs(r), w * dt);
    }
    this.yaw = wrap(this.baseYaw + this.spin);
    if (this.grab) this.grabT += dt;
  }

  /** Was in diesem Flug gezeigt wurde (für Name und Punkte). */
  trickSummary() {
    const spinDone = Math.round(Math.abs(this.spin - this.autoSpin) / Math.PI) * 180;
    const flips = Math.round(Math.abs(this.flip) / (2 * Math.PI));
    return { spin: spinDone, spinDir: Math.sign(this.spin - this.autoSpin), flips, flipDir: Math.sign(this.flip), grabT: this.grabT, pipe: this.autoSpin !== 0 };
  }

  /** Sturz: Physik hält an, Skiing übernimmt (Ragdoll, weiter nach ~2 s). */
  crash(cause, v, hurt = 0) {
    if (this.crashed) return;
    this.crashed = { cause, v, hurt, vel: this.vel.clone() };
    this.rail = null;
    this.events.push({ type: 'crash', cause, v, hurt });
  }

  // ------------------------------------------------------------ Box / Rail

  /** Oberkante von Box/Rail f bei s. */
  railTop(f, s) {
    const P = this.world.ski.park;
    const x = P.x0 + P.ux * s + P.lx * f.l;
    const z = P.z0 + P.uz * s + P.lz * f.l;
    return this.world.terrain.heightAt(x, z) + f.H;
  }

  /** Nah an einer Box/Rail und in ihrer Richtung unterwegs: draufziehen („einfach rutschen“). */
  checkRail(c) {
    const pc = this.parkCoords(this.pos.x, this.pos.z, _pc);
    if (!pc) return;
    const P = this.world.ski.park;
    const v = this.vel;
    const vs = v.x * P.ux + v.z * P.uz;
    const vl = v.x * P.lx + v.z * P.lz;
    if (vs < 2.5 || Math.abs(vl) > vs * 0.84) return; // nicht in Längsrichtung unterwegs (> 40°)
    for (const f of this.world.ski.obstacles) {
      const dl = pc.l - f.l;
      if (Math.abs(dl) > SKI.RAIL_SNAP) continue;
      const top = this.railTop(f, clamp(pc.s, f.s0, f.s1));
      let ok = false;
      if (this.air) {
        // drüber oder knapp darunter (Absprung davor), im vorderen Teil
        // (schon gut einen Meter vor der Stirnseite, sonst prallt man vorher dagegen)
        ok = pc.s > f.s0 - 1.2 && pc.s < f.s1 - 1.5 && this.pos.y > top - 0.7 && this.pos.y < top + 1.6;
      } else {
        // am Anfang draufgefahren: wird hochgehoben (sonst wäre es ein Aufprall)
        ok = Math.abs(dl) < 0.7 && pc.s > f.s0 - 1.0 && pc.s < f.s0 + 0.6;
      }
      if (!ok) continue;
      const along = Math.atan2(P.ux, P.uz);
      // quer drauf rutschen, auf der Seite, zu der die Ski schon zeigen
      const side = wrap(this.yaw - along) >= 0 ? 1 : -1;
      const s0 = Math.max(pc.s, f.s0);
      this.rail = { f, s: s0, s0, v: Math.max(3, Math.hypot(vs, vl)), side, t: 0, along };
      this.air = false;
      this.airT = 0;
      this.spin = this.flip = this.spinU = this.flipU = this.autoSpin = 0;
      this.events.push({ type: 'rail', on: true, kind: f.type });
      return;
    }
  }

  /** Auf Box/Rail: gerade bis zum Ende rutschen (Springen = vorher ab). */
  stepRail(dt, c) {
    const R = this.rail;
    const f = R.f;
    const P = this.world.ski.park;
    const y0 = this.railTop(f, R.s);
    const y1 = this.railTop(f, Math.min(f.s1, R.s + 0.5));
    const slope = (y1 - y0) / 0.5; // < 0 = bergab
    R.v += (-SKI.G * slope / Math.sqrt(1 + slope * slope) - SKI.RAIL_FRICTION) * dt;
    R.v = clamp(R.v, 2.5, 25);
    R.s += R.v * dt;
    R.t += dt;
    this.pos.set(P.x0 + P.ux * R.s + P.lx * f.l, this.railTop(f, Math.min(R.s, f.s1)), P.z0 + P.uz * R.s + P.lz * f.l);
    this.vel.set(P.ux * R.v, slope * R.v, P.uz * R.v);
    this.yaw = wrap(this.yaw + clamp(wrap(R.along + R.side * Math.PI / 2 - this.yaw), -12 * dt, 12 * dt));
    this.n.set(0, 1, 0);
    this.skid = 0;
    this.latAcc = 0;
    this.braking = false;
    this.pushing = false;
    this.groundT += dt;
    if (R.s >= f.s1 || c.jump) {
      // Ende (oder Absprung): weg vom Rail, Ski drehen in der Luft zurück in Fahrtrichtung
      this.rail = null;
      this.railDone = { kind: f.type, len: Math.min(f.s1, R.s) - R.s0, t: R.t };
      this.vel.y = Math.max(this.vel.y, 0) + (c.jump ? SKI.POP * this.model.pop : 1.2);
      this.air = true;
      this.airT = 0;
      this.coyote = 0;
      this.takeoff = { y: this.pos.y, feat: 0, kicker: false, nx: 0, ny: 1, nz: 0 };
      this.maxY = this.pos.y;
      this.beginAir();
      this.baseYaw = R.along;
      this.spin = wrap(this.yaw - R.along);
      this.spinU = 0;
      this.events.push({ type: 'rail', on: false, kind: f.type, t: R.t });
      this.events.push({ type: 'takeoff', kicker: false, rail: true });
    }
  }

  stepGround(dt, c) {
    const S = SKI;
    const M = this.model;
    const v = this.vel;
    const n = this.n;
    const G = S.G;
    this.groundT += dt;
    this.airT = 0;
    let speed = v.length();

    // ---- Ski drehen ----
    this.braking = !!c.brake && speed > 0.05;
    const vYaw = speed > 0.4 ? Math.atan2(v.x, v.z) : this.yaw;
    let yawRate;
    if (c.brake) {
      // Quer stellen (Seite: wohin man gerade lenkt, sonst bergauf drehen)
      if (!this.brakeSide) {
        let side = Math.sign(this.u);
        if (!side) {
          // die Seite, deren Querrichtung bergauf zeigt
          const rx = -Math.cos(vYaw);
          const rz = Math.sin(vYaw);
          side = rx * -n.x + rz * -n.z > 0 ? 1 : -1;
        }
        this.brakeSide = side;
      }
      const target = speed > S.HOLD_STILL ? vYaw - this.brakeSide * S.BRAKE_ANGLE : this.yaw;
      yawRate = clamp(wrap(target - this.yaw) * 9, -5, 5);
    } else {
      this.brakeSide = 0;
      const turn = Math.min(S.TURN_SLOW, S.TURN_LAT / Math.max(0.5, speed)) * M.turn * (1 - (1 - S.TUCK_TURN) * this.tuck);
      yawRate = -this.u * turn;
    }
    // Halfpipe: an den Wänden drehen die Ski mit der Fahrt (hoch, oben umkehren, wieder runter)
    const pc = this.pipeAt(this.pos.x, this.pos.z);
    this.inPipe = !!pc;
    if (pc && !c.brake && speed > 1 && Math.abs(pc.l) > 2.6) {
      yawRate += wrap(vYaw - this.yaw) * S.PIPE_FOLLOW * sstep(2.6, 4, Math.abs(pc.l));
    }
    this.yaw = wrap(this.yaw + yawRate * dt);
    this.yawRate = yawRate;

    // ---- Schwerkraft entlang des Hangs ----
    const N = Math.max(0.25, n.y) * G; // Normalkraft je kg
    v.x += G * n.y * n.x * dt;
    v.y += (-G + G * n.y * n.y) * dt;
    v.z += G * n.y * n.z * dt;

    this.basis(n, _s, _r);
    let vs = v.dot(_s);
    let vl = v.dot(_r);
    const slopeAlong = G * n.y * (n.x * _s.x + n.z * _s.z); // Hangabtrieb entlang der Ski (m/s²)
    const mu = this.friction(this.pos.x, this.pos.z);

    // ---- Kanten: Querrutschen abbauen (bis zum Grip-Limit), sonst rutschen ----
    if (this.braking) {
      // Bremsen: Ski quer, Tempo wird in Fahrtrichtung abgebaut
      speed = Math.hypot(vs, vl);
      const dec = Math.min(speed, S.BRAKE * dt);
      if (speed > 1e-4) {
        const k = (speed - dec) / speed;
        vs *= k;
        vl *= k;
      }
      this.skid = speed;
      this.carve = 0;
      this.latAcc = 0;
    } else {
      const aMax = S.GRIP * M.grip * N * (this.plowed ? 0.7 : 1);
      const dl = clamp(vl, -aMax * dt, aMax * dt);
      vl -= dl;
      // Querbeschleunigung: vl < 0 (Fahrt links der Ski) wird nach rechts gezogen → Kurve rechts (+)
      this.latAcc = damp(this.latAcc, -dl / dt, 30, dt);
      // Carven kostet etwas Tempo, Rutschen deutlich mehr
      const loss = S.CARVE_LOSS * Math.abs(dl) + S.SKID_LOSS * Math.abs(vl) * dt;
      vs -= Math.sign(vs) * Math.min(Math.abs(vs), loss);
      this.skid = Math.abs(vl);
      this.carve = clamp(1 - Math.abs(vl) / 1.5, 0, 1);
    }
    // ---- rückwärts rutschen gibt es nicht: abbremsen, dann dreht man talwärts ----
    if (vs < 0) vs = Math.min(0, vs + 6 * dt);

    // ---- Reibung, Luftwiderstand, Tiefschnee ----
    const fr = (mu * N + S.DEEP_DRAG * this.deep * Math.abs(vs)) * dt;
    vs -= Math.sign(vs) * Math.min(Math.abs(vs), fr);
    const sp2 = vs * vs + vl * vl;
    const cd = (S.DRAG_UP + (S.DRAG_TUCK - S.DRAG_UP) * this.tuck) * M.drag;
    const dk = 1 / (1 + cd * Math.sqrt(sp2) * dt);
    vs *= dk;
    vl *= dk;

    // ---- Stockschub auf Flachstücken und leicht bergauf ----
    this.pushing = false;
    if (!this.braking && this.pushArmed && vs < S.PUSH_V && slopeAlong < S.PUSH_SLOPE && this.tuck < 0.5) {
      vs += S.PUSH_A * (1 - Math.max(0, vs) / S.PUSH_V) * dt;
      this.pushing = true;
    }
    // ---- steht bergauf und kommt nicht weiter: Ski talwärts drehen (nie feststecken) ----
    // (zu steil zum Anschieben, oder trotz Anschieben seit einer Weile kein Vorankommen)
    if (!this.braking && Math.abs(this.u) < 0.1 && vs < 0.6) this.stuckT += dt;
    else this.stuckT = 0;
    if (this.stuckT > 0 && (slopeAlong < -1.4 || (this.stuckT > 0.8 && slopeAlong < -0.3))) {
      const fall = Math.atan2(n.x, n.z);
      this.yaw = wrap(this.yaw + clamp(wrap(fall - this.yaw), -S.UPHILL_TURN * dt, S.UPHILL_TURN * dt));
    }
    // ---- stehen bleiben (beim Bremsen und wenn nichts antreibt) ----
    if (this.braking && Math.hypot(vs, vl) < S.HOLD_STILL) {
      vs = 0;
      vl = 0;
      this.pushArmed = false;
    }

    v.copy(_s).multiplyScalar(vs).addScaledVector(_r, vl);

    // ---- bewegen ----
    _prev.copy(this.pos);
    this.pos.addScaledVector(v, dt);
    this.collide(_prev);

    // ---- Boden folgen oder abheben ----
    const hv = Math.hypot(v.x, v.z);
    const g2 = hv > 0.05
      ? this.ground.sample(this.pos.x, this.pos.z, this.pos.y, this.gs2, v.x / hv, v.z / hv)
      : this.ground.sample(this.pos.x, this.pos.z, this.pos.y, this.gs2, Math.sin(this.yaw), Math.cos(this.yaw));
    const yPlane = this.pos.y;
    const below = yPlane - g2.h; // > 0: Boden fällt weg (Kuppe, Kante)
    if (below > 0) {
      // nötige Abwärtsbeschleunigung, um am Boden zu bleiben
      const need = (2 * below) / (dt * dt);
      if (need > G * n.y + S.LIFT_MARGIN && speed > 2) {
        this.takeOff(g2);
        return;
      }
    }
    this.pos.y = g2.h;
    this.setGround(g2);
    this.projectVel(this.n);
    // aufgehobener Absprung: auf der Rampe bis zur Kante warten, sonst gleich springen
    if (this.popQueued > 0 || c.jump) {
      if (this.onKickerRamp()) this.popQueued = S.LIP_WINDOW;
      else this.pop(false);
    }
  }

  setGround(g) {
    const t = this.gs;
    this.gs = g;
    this.gs2 = t;
    this.n.copy(g.n);
    this.feat = g.feat;
  }

  /** Auf der Rampe einer Schanze, die Kante voraus (für den aufgehobenen Absprung)? */
  onKickerRamp() {
    const P = this.world.ski?.park;
    if (!P || this.feat < 0.05) return false;
    const dx = this.pos.x - P.x0;
    const dz = this.pos.z - P.z0;
    const s = dx * P.ux + dz * P.uz;
    const l = dx * P.lx + dz * P.lz;
    const fwd = Math.sin(this.yaw) * P.ux + Math.cos(this.yaw) * P.uz;
    for (const f of this.world.ski.features) {
      if (f.type !== 'kicker' || s < f.s0 || s > f.s0 + f.ramp || Math.abs(l) > f.w + f.side) continue;
      return fwd > 0.3 && s > f.s0 + f.ramp * 0.25;
    }
    return false;
  }

  /** Abheben (über eine Kante, Kuppe oder per Absprung). */
  takeOff(g) {
    this.air = true;
    this.airT = 0;
    this.coyote = SKI.COYOTE;
    this.takeoff = { y: this.pos.y, feat: this.feat, kicker: this.feat > 0.3, nx: this.n.x, ny: this.n.y, nz: this.n.z };
    this.maxY = this.pos.y;
    if (this.popQueued > 0) {
      this.popQueued = 0;
      this.pop(true);
    }
    this.beginAir();
    this.events.push({ type: 'takeoff', kicker: this.takeoff.kicker, feat: g.feat });
  }

  /** Absprung (nach oben wischen). lip = an der Schanzenkante: höher. */
  pop(lip) {
    const k = (lip ? SKI.POP_LIP : SKI.POP) * this.model.pop;
    const n = this.air ? _t.set(0, 1, 0) : this.n;
    this.vel.addScaledVector(n, k);
    this.popQueued = 0;
    this.coyote = 0;
    if (!this.air) {
      this.air = true;
      this.airT = 0;
      this.takeoff = { y: this.pos.y, feat: this.feat, kicker: lip, nx: this.n.x, ny: this.n.y, nz: this.n.z };
      this.maxY = this.pos.y;
      this.beginAir();
      this.events.push({ type: 'takeoff', kicker: lip, pop: true });
    } else {
      this.tLand = this.airT + this.predictLanding();
      this.predAt = this.airT;
    }
    this.events.push({ type: 'pop', lip });
  }

  stepAir(dt, c) {
    const S = SKI;
    const v = this.vel;
    this.airT += dt;
    this.groundT = 0;
    this.skid = 0;
    this.pushing = false;
    this.braking = false;
    this.latAcc = damp(this.latAcc, 0, 6, dt);
    // kurz nach dem Abheben zählt der Absprung noch
    if (c.jump && this.coyote > 0) this.pop(!!this.takeoff?.kicker);
    this.rotateTricks(dt);
    v.y -= S.G * dt;
    const sp = v.length();
    v.multiplyScalar(1 / (1 + S.AIR_DRAG * sp * dt));
    _prev.copy(this.pos);
    this.pos.addScaledVector(v, dt);
    this.collide(_prev);
    if (this.pos.y > this.maxY) this.maxY = this.pos.y;
    const hv = Math.hypot(v.x, v.z) || 1;
    const g = this.ground.sample(this.pos.x, this.pos.z, this.pos.y, this.gs2, v.x / hv, v.z / hv);
    if (this.pos.y <= g.h) this.land(g);
  }

  /** Landen: Aufprall senkrecht zum Hang abfangen, Ski in Fahrtrichtung, Qualität melden. */
  land(g) {
    const S = SKI;
    const v = this.vel;
    const n = g.n;
    this.pos.y = g.h;
    this.setGround(g);
    const vn = v.dot(n);
    const impact = Math.max(0, -vn);
    v.addScaledVector(n, -vn);
    const air = this.airT;
    const height = this.maxY - Math.min(this.takeoff?.y ?? this.pos.y, this.pos.y);
    this.air = false;
    this.groundT = 0;
    // Ski zur Fahrtrichtung: rückwärts gelandet = umdrehen (Switch)
    const sp = v.length();
    let off = 0;
    let vYaw = this.yaw;
    if (sp > 1) {
      vYaw = Math.atan2(v.x, v.z);
      off = wrap(this.yaw - vYaw);
      if (Math.abs(off) > Math.PI / 2) {
        this.yaw = wrap(this.yaw + Math.PI);
        off = wrap(this.yaw - vYaw);
        this.switchLand = true;
      } else this.switchLand = false;
    }
    const micro = air < S.MICRO_AIR && height < 0.25;
    // Wie gelandet? Verdreht (quer zur Fahrt), Salto nicht fertig, noch im Grab, zu hart
    const tricks = this.trickSummary();
    const L = this.model.land;
    const flipErr = Math.abs(wrap(this.flip));
    const offA = sp > 2 ? Math.abs(off) : 0;
    let quality = 'clean';
    if (!micro) {
      if (flipErr > S.FLIP_CRASH * L || offA > S.LAND_CRASH * L || impact > S.IMPACT_CRASH) quality = 'crash';
      else if (offA > S.LAND_CLEAN * L || flipErr > 0.45 * L || impact > S.LAND_HARD + 2 || (this.grab && this.grabT > 0.1)) quality = 'sloppy';
    }
    this.spin = this.spinU = this.autoSpin = this.flip = this.flipU = 0;
    this.grabT = 0;
    let loss = 0;
    if (impact > S.LAND_HARD) loss = Math.min(0.35, (impact - S.LAND_HARD) * 0.04);
    if (quality === 'sloppy') loss = Math.max(loss, S.SLOPPY_LOSS);
    if (loss) v.multiplyScalar(1 - loss);
    // Landehilfe: Ski weich zur Fahrtrichtung (sauber fast ganz, wacklig zur Hälfte).
    // Nicht bei Mini-Hüpfern über Bodenwellen: dort würde sie das Lenken verschlucken.
    if (quality !== 'crash' && sp > 1 && !micro) {
      this.yaw = wrap(vYaw + off * (quality === 'clean' ? 0.25 : 0.5));
      if (quality === 'clean' && !micro && air > 0.45) v.addScaledVector(v, S.CLEAN_BOOST / Math.max(1, sp));
    }
    const ev = { type: 'land', air, height, impact, off, micro, loss, quality, tricks, rail: this.railDone, switchLand: this.switchLand };
    this.railDone = null;
    this.events.push(ev);
    this.lastLand = ev;
    if (quality === 'crash') this.crash(impact > S.IMPACT_CRASH ? 'impact' : 'land', impact, impact > S.IMPACT_CRASH ? 3 * Math.pow(impact - 13, 1.5) : 0);
  }

  /** Bäume, Häuser, Stützen, Autos: herausschieben, Tempo in die Wand abbauen. */
  collide(prev) {
    const W = this.world;
    _col.copy(this.pos);
    const ox = _col.x;
    const oz = _col.z;
    W.resolveCollisions(_col, SKI.RADIUS, SKI.HEIGHT, SKI.STEP_UP, prev);
    // Autos (geparkt und fahrend)
    const T = this.traffic;
    if (T) {
      for (const list of [T.parked, T.cars]) {
        for (const c of list) {
          if (!T.constructor.present(c) || Math.abs(c.x - _col.x) > 9 || Math.abs(c.z - _col.z) > 9 || Math.abs((c.y || 0) - _col.y) > 3) continue;
          T.pushOut(c, _col, SKI.RADIUS);
        }
      }
    }
    const dx = _col.x - ox;
    const dz = _col.z - oz;
    const d = Math.hypot(dx, dz);
    if (d < 1e-5) return;
    this.pos.x = _col.x;
    this.pos.z = _col.z;
    const nx = dx / d;
    const nz = dz / d;
    const v = this.vel;
    const vn = -(v.x * nx + v.z * nz);
    if (vn > 0) {
      v.x += nx * vn * 1.15;
      v.z += nz * vn * 1.15;
      this.wallHit(vn, nx, nz);
    }
  }

  wallHit(vn, nx, nz) {
    const sp = this.vel.length() + vn;
    const frontal = sp > 0 ? vn / sp : 1;
    if (vn > 1.5) this.events.push({ type: 'wall', vn, frontal, nx, nz });
    // frontal in Baum, Haus, Stütze, Auto: Sturz; erst richtig hart tut es weh
    if (vn > SKI.WALL_CRASH && frontal > 0.55) this.crash('wall', vn, vn > SKI.WALL_HURT ? 1.4 * Math.pow(vn - SKI.WALL_HURT + 2, 1.6) : 0);
  }
}

// ================================================================ Ausrüstung (Ski, Stöcke)

/** Ski und Stöcke an den Knochen der Figur (Knie bzw. Ellbogen). */
export class SkiGear {
  constructor(player) {
    this.player = player;
    this.model = null;
    this.skis = [];
    this.poles = [];
    this.meshes = [];
  }

  build(model) {
    if (this.model === model) return;
    this.dispose();
    this.model = model;
    const rig = this.player.rig;
    const [c1, c2, c3] = model.colors;
    const mat = (c, r = 0.45, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
    const top = mat(c1, 0.35);
    const deco = mat(c2, 0.4);
    const edge = mat(c3, 0.6, 0.3);
    // Ski: Länge 1,7 m, Bindung am Fuß; Spitze (bei Freestyle auch das Ende) aufgebogen
    const L = 1.7;
    const back = model.twin ? 0.8 : 0.72;
    const body = new THREE.BoxGeometry(0.085, 0.022, L - 0.2);
    body.translate(0, 0.011, (L - 0.2) / 2 - back + 0.05);
    const stripe = new THREE.BoxGeometry(0.03, 0.004, L - 0.5);
    stripe.translate(0, 0.024, (L - 0.5) / 2 - back + 0.2);
    const tip = new THREE.BoxGeometry(0.085, 0.022, 0.2);
    tip.translate(0, 0.011, 0.1);
    tip.rotateX(-0.42);
    tip.translate(0, 0.0, L - back - 0.15);
    const tail = new THREE.BoxGeometry(0.085, 0.022, 0.14);
    tail.translate(0, 0.011, -0.07);
    tail.rotateX(model.twin ? 0.42 : 0.12);
    tail.translate(0, 0, -back + 0.05);
    const binding = new THREE.BoxGeometry(0.1, 0.06, 0.34);
    binding.translate(0, 0.05, 0.02);
    // Skischuh: Schale umschließt den Schuh, der Schaft sitzt am Schienbein (kippt mit)
    const boot = new THREE.BoxGeometry(0.118, 0.105, 0.35, 1, 2, 4);
    const bp = boot.attributes.position;
    for (let i = 0; i < bp.count; i++) { // Spitze flacher und schmaler, Rist ansteigend
      const z = bp.getZ(i) / 0.175;
      if (bp.getY(i) > 0.04) { bp.setY(i, bp.getY(i) - 0.03 * Math.max(0, z)); bp.setX(i, bp.getX(i) * 0.8); }
      if (z > 0.9) bp.setX(i, bp.getX(i) * 0.72);
    }
    boot.computeVertexNormals();
    boot.translate(0, 0.085, 0.075);
    const cuff = new THREE.CylinderGeometry(0.075, 0.062, 0.24, 10, 1, true);
    cuff.scale(1, 1, 1.18);
    cuff.translate(0, 0.22, -0.02);
    const buckle = new THREE.BoxGeometry(0.1, 0.016, 0.02);
    buckle.translate(0, 0.2, 0.066);
    for (const leg of [rig.legL, rig.legR]) {
      const g = new THREE.Group();
      const parts = [[body, top], [stripe, deco], [tip, top], [tail, top], [binding, edge], [boot, deco]];
      for (const [geo, m] of parts) {
        const mesh = new THREE.Mesh(geo, m);
        mesh.castShadow = true;
        g.add(mesh);
      }
      leg.sole.add(g);
      const c = new THREE.Group();
      const shell = new THREE.Mesh(cuff, deco);
      shell.castShadow = true;
      c.add(shell, new THREE.Mesh(buckle, edge));
      leg.sole.add(c);
      this.skis.push({ g, leg, c });
    }
    // Stöcke: Griff in der Hand, Teller unten
    const shaft = new THREE.CylinderGeometry(0.009, 0.009, 1.12, 5);
    shaft.translate(0, -0.56, 0);
    const grip = new THREE.CylinderGeometry(0.018, 0.016, 0.12, 6);
    grip.translate(0, -0.02, 0);
    const basket = new THREE.CylinderGeometry(0.05, 0.05, 0.01, 8);
    basket.translate(0, -1.02, 0);
    const pm = mat('#c9ced3', 0.3, 0.6);
    for (const arm of [rig.armL, rig.armR]) {
      const g = new THREE.Group();
      for (const [geo, m] of [[shaft, pm], [grip, edge], [basket, edge]]) g.add(new THREE.Mesh(geo, m));
      arm.palm.add(g);
      this.poles.push({ g, arm });
    }
    this.mats = [top, deco, edge, pm];
    this.geos = [body, stripe, tip, tail, binding, boot, cuff, buckle, shaft, grip, basket];
    this.show(false);
  }

  show(on) {
    for (const { g, c } of this.skis) g.visible = c.visible = on;
    for (const { g } of this.poles) g.visible = on;
    this.visible = on;
  }

  /** Ski flach auf dem Boden halten (gegen die Beinwinkel), Stöcke schräg nach hinten. */
  align(polePitch = 0.45) {
    if (!this.visible) return;
    for (const { g, leg } of this.skis) g.rotation.x = -(leg.thigh.rotation.x + leg.knee.rotation.x);
    const up = this.player.rig.upper.rotation.x;
    for (const { g, arm } of this.poles) {
      g.rotation.x = -(arm.shoulder.rotation.x + arm.elbow.rotation.x) - up + polePitch;
      g.rotation.z = -arm.shoulder.rotation.z * 0.8;
    }
  }

  dispose() {
    for (const { g, c } of [...this.skis, ...this.poles]) { g.removeFromParent(); c?.removeFromParent(); }
    this.skis = [];
    this.poles = [];
    for (const m of this.mats || []) m.dispose();
    for (const g of this.geos || []) g.dispose();
    this.mats = null;
    this.geos = null;
    this.model = null;
  }
}

// ================================================================ Haltung

/** Beinwinkel für eine Hockhöhe: Fuß bleibt unter der Hüfte. Liefert Knie- und Hüftwerte. */
function legPose(thigh, out) {
  // Oberschenkel 0,45 m, Unterschenkel bis zur Sohle 0,5 m (character.js)
  const a = Math.asin(clamp((0.45 * Math.sin(-thigh)) / 0.5, -1, 1)); // Schienbein nach vorn geneigt
  out.knee = a - thigh;
  out.hip = 0.45 * Math.cos(thigh) + 0.5 * Math.cos(a);
  return out;
}
const _leg = { knee: 0, hip: 0.95 };

// ================================================================ Verwaltung

/**
 * Skifahren im Spiel: Physik im festen Takt, Figur und Ski darstellen (zwischen zwei Schritten
 * interpoliert), Kamera. Wird von driving.js im Zustand 'ski' aufgerufen.
 */
export class Skiing {
  constructor({ world, player, tpCam, traffic = null, input = null }) {
    this.input = input;          // SkiControls (Buttons an/aus, Hinweise)
    this.world = world;
    this.player = player;
    this.tpCam = tpCam;
    this.skier = new Skier(world);
    this.skier.traffic = traffic;
    this.skier.pisteAt = world.pisteAt || null;
    this.gear = new SkiGear(player);
    this.active = false;
    this.acc = 0;
    this.prevPos = new THREE.Vector3();
    this.prevYaw = 0;
    this.renderPos = new THREE.Vector3();
    this.ctl = { steer: 0, brake: false, tuck: false, jump: false };
    this.jumpPending = false;
    // Darstellung
    this.dispYaw = 0;
    this.lean = 0;
    this.pitch = 0;
    this.roll = 0;
    this.comp = 0;     // Einfedern (Landung, Wellen) 0..1
    this.compV = 0;
    this.pole = 0;     // Stockschub-Phase
    this.focus = new THREE.Vector3();
    this.camSlope = 0;  // Gefälle in Fahrtrichtung (Kamera-Höhe)
    this.camIn = 1;     // 0 nach dem Umsehen, dann weich zurück auf 1
    this.camDist = 0;   // zusätzlicher Abstand mit dem Tempo
    this.camY = NaN;
    this.fovKick = 0;   // zusätzliches Sichtfeld (Grad), main.js
    this.listeners = [];   // (event, skiing) – Effekte, Tricks, Ton
    this.time = 0;
    this.airQueue = [];    // Gesten in der Luft (Tricks)
    this.preQueue = [];    // seitliche Gesten kurz vor dem Absprung (gelten dann in der Luft)
    this.grab = false;
    this.wobble = 0;   // s: Wackeln nach unsauberer Landung
    this.onCrash = null; // (ev) – driving.js: Ragdoll, nach ~2 s weiter
  }

  /** Gesten der Steuerung: am Boden springen bzw. für den Absprung merken, in der Luft Tricks. */
  gesture(ev) {
    const K = this.skier;
    // nach oben wischen: springen (auch kurz nach dem Abheben noch); Pfeiltasten nur in der Luft
    if (ev.type === 'up' && !ev.key && (!K.air || K.coyote > 0)) {
      this.jumpPending = true;
      return;
    }
    if (K.air) {
      this.airQueue.push(ev);
      if (this.airQueue.length > 8) this.airQueue.shift();
      K.queueTrick(ev.type, ev.dir || 1);
    } else if (ev.type === 'side') this.preQueue.push({ type: ev.type, dir: ev.dir, at: this.time });
  }

  get speed() {
    return this.skier.speed;
  }

  get kmh() {
    return kmh(this.skier.speed);
  }

  /** Abschnallen möglich: am Boden und (fast) still. */
  canUnstrap() {
    const K = this.skier;
    return this.active && !K.air && K.speed < 1.6;
  }

  /** Anschnallen: Figur steht, Ski in Blickrichtung. */
  /** Anschnallen; v0 = Anfangstempo in Blickrichtung (oben aus dem Lift gleitet man gleich los). */
  start(model, v0 = 0) {
    const p = this.player;
    this.model = model;
    this.skier.model = model;
    this.skier.reset(p.position.x, p.position.z, p.heading, p.position.y);
    if (v0 > 0) this.skier.launch(v0); // mit Schwung, schiebt auf dem Flachen selbst an
    this.prevPos.copy(this.skier.pos);
    this.prevYaw = this.skier.yaw;
    this.dispYaw = this.skier.yaw;
    this.renderPos.copy(this.skier.pos);
    this.acc = 0;
    this.lean = 0;
    this.comp = 0;
    this.compV = 0;
    this.gear.build(model);
    this.gear.show(true);
    this.active = true;
    this.airQueue.length = 0;
    this.preQueue.length = 0;
    this.wobble = 0;
    this.grabK = 0;
    this.input?.setActive(true);
    this.camSlope = 0;
    this.camIn = 1;
    this.camDist = 0;
    this.camY = NaN;
    this.fovKick = 0;
    p.velocity.set(0, 0, 0);
    p.standCar = null;
    p.onGround = true;
  }

  /** Abschnallen: wieder zu Fuß. */
  stop() {
    if (!this.active) return;
    this.active = false;
    this.gear.show(false);
    this.input?.setActive(false);
    const p = this.player;
    const rig = p.rig;
    rig.upper.rotation.set(0, 0, 0);
    rig.hips.position.set(0, 0.95, 0);
    p.heading = this.dispYaw;
    p.object.rotation.set(0, p.heading, 0);
    p.velocity.set(0, 0, 0);
    p.onGround = true;
  }

  /**
   * Jedes Bild (Zustand 'ski'). input wie controls.read(); ctl (optional, Ski-Steuerung) hat
   * Vorrang. Rechnet die Physik in festen Schritten und stellt die Figur dazwischen dar.
   */
  update(dt, ctl) {
    if (!this.active) return;
    const K = this.skier;
    const c = this.ctl;
    c.steer = ctl.steer;
    c.brake = ctl.brake;
    c.tuck = ctl.tuck;
    c.grab = !!ctl.grab;
    this.grab = !!ctl.grab && K.air;
    this.time += dt;
    if (ctl.jump) this.jumpPending = true;
    if (ctl.events) for (const ev of ctl.events) this.gesture(ev);
    // alte Gesten vom Boden verfallen
    while (this.preQueue.length && this.time - this.preQueue[0].at > 0.3) this.preQueue.shift();
    this.acc += Math.min(dt, 0.1);
    const DT = SKI.DT;
    let steps = 0;
    while (this.acc >= DT && steps < 16) {
      this.acc -= DT;
      steps++;
      this.prevPos.copy(K.pos);
      this.prevYaw = K.yaw;
      K.prevFlip = K.flip;
      c.jump = this.jumpPending;
      this.jumpPending = false;
      K.step(DT, c);
    }
    if (steps >= 16) this.acc = 0;
    // Ereignisse weitergeben (Effekte, Tricks, Ton, Schaden)
    if (K.events.length) {
      for (const ev of K.events) {
        if (ev.type === 'land' && !ev.micro) {
          this.bump(clamp(0.25 + ev.impact / 9, 0.25, 1));
          if (ev.quality === 'sloppy') this.wobble = 0.8;
        }
        // seitlich gewischt kurz vor dem Absprung: gilt jetzt in der Luft
        if (ev.type === 'takeoff') {
          for (const q of this.preQueue) K.queueTrick(q.type, q.dir);
          this.preQueue.length = 0;
          this.airQueue.length = 0;
        }
        for (const fn of this.listeners) fn(ev, this);
        if (ev.type === 'crash') this.onCrash?.(ev);
      }
      K.events.length = 0;
    }
    if (!this.active) return; // (Sturz: schon abgeschnallt)
    if (this.wobble > 0) this.wobble = Math.max(0, this.wobble - dt);
    // zwischen den letzten beiden Schritten darstellen
    const a = this.acc / DT;
    this.alpha = a;
    this.renderPos.lerpVectors(this.prevPos, K.pos, a);
    const yaw = this.prevYaw + wrap(K.yaw - this.prevYaw) * a;
    this.pose(dt, yaw);
  }

  /** Figur auf die Ski stellen: Neigung, Schräglage, Knie, Arme. */
  pose(dt, yaw) {
    const K = this.skier;
    const p = this.player;
    const rig = p.rig;
    // Körperrichtung folgt den Ski (beim Wenden am Rand weich)
    this.dispYaw += wrap(yaw - this.dispYaw) * (1 - Math.exp(-dt * (K.air || K.rail ? 60 : 30)));
    p.heading = this.dispYaw;
    // Hangneigung längs und quer zur Skirichtung
    const n = K.n;
    const sp = K.speed;
    const fx = Math.sin(this.dispYaw);
    const fz = Math.cos(this.dispYaw);
    const along = -(n.x * fx + n.z * fz) / Math.max(0.2, n.y); // Steigung (+ = bergauf)
    const across = (n.x * fz - n.z * fx) / Math.max(0.2, n.y); // + = links höher
    const pitchT = K.air ? this.pitch * 0.98 : Math.atan(along);
    // Schräglage aus der Querbeschleunigung, bei wenig Tempo kaum (da steht man aufrechter)
    let leanT = K.air ? 0 : clamp(Math.atan2(K.latAcc, SKI.G) * (0.25 + 0.75 * sstep(2, 9, sp)), -SKI.LEAN_MAX, SKI.LEAN_MAX);
    // nach einer wackligen Landung: kurz hin und her
    if (this.wobble > 0) leanT += Math.sin(this.wobble * 22) * 0.22 * Math.min(1, this.wobble * 2);
    const rollT = K.air ? 0 : Math.atan(-across) * 0.6;
    this.pitch = damp(this.pitch, pitchT, K.air ? 3 : 14, dt);
    this.lean = damp(this.lean, leanT, 9, dt);
    this.roll = damp(this.roll, rollT, 14, dt);
    // Einfedern: Feder-Dämpfer, angestoßen von Landungen und Wellen
    this.compV += (-this.comp * 120 - this.compV * 16) * dt;
    this.comp = clamp(this.comp + this.compV * dt, -0.2, 1);
    p.position.copy(this.renderPos);
    // Salto: um die Hüfte drehen, nicht um die Füße (Höhe bleibt, der Körper dreht sich in sich)
    const flip = K.air ? K.prevFlip + (K.flip - K.prevFlip) * this.alpha : 0;
    if (Math.abs(flip) > 1e-3) {
      _e.set(-this.pitch, this.dispYaw, this.roll + this.lean, 'YXZ');
      _q0.setFromEuler(_e);
      _e.set(-this.pitch + flip, this.dispYaw, this.roll + this.lean, 'YXZ');
      _q1.setFromEuler(_e);
      _a.set(0, 0.95, 0).applyQuaternion(_q0);
      _b.set(0, 0.95, 0).applyQuaternion(_q1);
      p.position.add(_a).sub(_b);
      p.object.rotation.copy(_e);
    } else p.object.rotation.set(-this.pitch, this.dispYaw, this.roll + this.lean, 'YXZ');
    const grab = this.grab ? 1 : 0;
    this.grabK = damp(this.grabK || 0, grab, 14, dt);
    const gk = this.grabK;
    const rail = K.rail ? 1 : 0;

    // Beine: Grundhaltung leicht gebeugt, Hocke tief, Einfedern
    const tuck = K.tuck;
    const k = Math.min(1, dt * 14);
    const lerp = (o, key, v) => { o[key] += (v - o[key]) * k; };
    const flex = 0.5 + 0.42 * tuck + 0.1 * sstep(8, 20, sp) * (1 - tuck) + 0.35 * Math.max(0, this.comp) + (K.braking ? 0.12 : 0) + (K.air ? 0.15 : 0) + 0.55 * gk + 0.15 * rail;
    const thigh = -clamp(flex, 0.2, 1.35);
    legPose(thigh, _leg);
    // in der Kurve: Innenbein etwas mehr gebeugt
    const inner = clamp(this.lean / SKI.LEAN_MAX, -1, 1) * 0.12;
    lerp(rig.legL.thigh.rotation, 'x', thigh - inner);
    lerp(rig.legR.thigh.rotation, 'x', thigh + inner);
    lerp(rig.legL.knee.rotation, 'x', _leg.knee + inner * 1.6);
    lerp(rig.legR.knee.rotation, 'x', _leg.knee - inner * 1.6);
    const hipY = _leg.hip;
    lerp(rig.hips.position, 'y', hipY);
    // Oberkörper: nach vorn, in der Hocke tief; Kopf schaut voraus
    lerp(rig.upper.rotation, 'x', 0.3 + 0.5 * tuck + 0.1 * Math.max(0, this.comp) + 0.35 * gk);
    lerp(rig.upper.rotation, 'z', -this.lean * 0.25);
    lerp(rig.upper.rotation, 'y', 0);
    lerp(rig.head.rotation, 'y', clamp(-K.u * 0.25, -0.3, 0.3));
    // Arme: Stöcke vorne-außen; Hocke: Hände vor dem Gesicht; Anschieben: Stockschub
    this.pole = K.pushing ? this.pole + dt * 5.5 : 0;
    const push = K.pushing ? Math.sin(this.pole) : 0;
    const sx = -0.45 - 0.55 * tuck + push * 0.6;
    // Rail: Arme seitlich zum Ausbalancieren; Grab: rechte Hand greift den Ski
    const bal = this.lean * 0.5 + (this.wobble > 0 ? Math.sin(this.wobble * 22) * 0.4 : 0);
    lerp(rig.armL.shoulder.rotation, 'x', sx * (1 - 0.5 * rail));
    lerp(rig.armR.shoulder.rotation, 'x', sx * (1 - gk) * (1 - 0.5 * rail) + gk * -0.35);
    lerp(rig.armL.shoulder.rotation, 'z', 0.32 - 0.15 * tuck + Math.max(0, bal) + 0.7 * rail);
    lerp(rig.armR.shoulder.rotation, 'z', -0.32 + 0.15 * tuck + Math.min(0, bal) - 0.7 * rail + 0.15 * gk);
    lerp(rig.armL.elbow.rotation, 'x', -0.7 - 0.7 * tuck);
    lerp(rig.armR.elbow.rotation, 'x', (-0.7 - 0.7 * tuck) * (1 - gk) - 0.1 * gk);
    this.gear.align(K.pushing ? 0.7 - push * 0.5 : 0.55 + 0.4 * tuck + Math.min(0.3, sp * 0.01));
  }

  /** Landung/Welle: Knie federn ein (k 0..1). */
  bump(k) {
    this.compV += k * 9;
  }

  /**
   * Ski-Kamera: hinter der Figur, Blick in Fahrtrichtung (nicht in Ski-Richtung – Drehungen in der
   * Luft drehen das Bild nicht mit). Schnell: weiter weg und weiteres Sichtfeld (fovKick, main.js).
   * Am Hang so hoch, dass man über die Figur hangabwärts schaut; in der Luft ruhig und etwas höher,
   * damit man die Landung sieht. Wischen im freien Bereich dreht frei, danach schwenkt sie weich zurück.
   */
  updateCamera(dt) {
    const K = this.skier;
    const cam = this.tpCam;
    const hs = Math.hypot(K.vel.x, K.vel.z);
    const k = (rate) => 1 - Math.exp(-dt * rate);
    // Richtung: im Stand die Ski, sonst die Fahrtrichtung (weich überblendet)
    const travel = Math.atan2(K.vel.x, K.vel.z);
    const wTravel = K.air ? 1 : sstep(0.8, 2.5, hs);
    const yawT = this.dispYaw + wrap(travel - this.dispYaw) * wTravel;
    // Gefälle in Fahrtrichtung (geglättet, damit Buckel nicht wackeln); in der Luft bleibt es stehen
    if (!K.air) {
      const fx = Math.sin(yawT), fz = Math.cos(yawT);
      const n = K.n;
      const desc = Math.atan((n.x * fx + n.z * fz) / Math.max(0.3, n.y)); // > 0 = bergab
      this.camSlope += (clamp(desc, -0.35, 0.6) - this.camSlope) * k(3);
    }
    // nach dem Wischen kurz stehen lassen, dann weich zurückschwenken
    const swiped = cam.idle < 0.9;
    this.camIn = swiped ? 0 : Math.min(1, this.camIn + dt * 1.6);
    if (this.camIn > 0) {
      const d = wrap(yawT + Math.PI - cam.yaw);
      const rate = K.air ? 1.4 : 2.4 + Math.min(2.6, hs * 0.16);
      cam.yaw += d * k(rate * this.camIn);
      const s = this.camSlope;
      let pt = 0.2 + (s > 0 ? s * 0.85 : s * 0.5);
      if (K.air) pt = Math.max(pt, 0.2) + 0.16 * sstep(0.15, 0.6, K.airT);
      pt = clamp(pt, 0.1, 0.85);
      cam.pitch += (pt - cam.pitch) * k((K.air ? 1.3 : 2.6) * this.camIn);
    }
    // Abstand und Sichtfeld mit dem Tempo (weich)
    const distT = Math.min(2.8, hs * 0.11) + (K.air ? 0.7 : 0);
    this.camDist += (distT - this.camDist) * k(1.6);
    const fovT = Math.min(11, Math.max(0, hs - 5) * 0.62);
    this.fovKick += (fovT - this.fovKick) * k(1.4);
    // Blickpunkt: in der Luft ruhiger in der Höhe, leicht in Fahrtrichtung voraus
    const p = this.renderPos;
    this.camY = Number.isFinite(this.camY) && Math.abs(this.camY - p.y) < 8 ? this.camY + (p.y - this.camY) * k(K.air ? 3.5 : 22) : p.y;
    const ahead = Math.min(1.1, hs * 0.05);
    this.focus.set(p.x + Math.sin(yawT) * ahead, this.camY, p.z + Math.cos(yawT) * ahead);
    cam.update(dt, this.focus, null, this.camDist);
  }
}
