import { EngineSim } from './engine.js';

// Pops & Bangs (Software aus der Werkstatt) und Auspuffflammen des gefahrenen Autos.
// Hier wird entschieden, wann es knallt: beim Gaswegnehmen, beim Hoch- und Runterschalten und am
// Launch-Begrenzer. Den Ton macht audio.js, die Flamme effects.js – beide aus demselben Ereignis.

/**
 * Stufen: run  Dauer des Geknatters nach dem Gaswegnehmen (s)   rate  Knaller je Sekunde
 *         lo/hi Stärke                                          bang  Anteil der ganz tiefen, lauten Knaller
 *         up    Knall beim Hochschalten                         down  Knaller je Runterschalten
 *         lim   Knaller je Sekunde am Launch-Begrenzer          fire  ab dieser Stärke mit Flamme
 */
const LEVELS = [
  null,
  { run: 0.8, rate: 8, lo: 0.26, hi: 0.46, bang: 0, up: 0, down: 1, lim: 0, fire: 9 },
  { run: 1.2, rate: 8, lo: 0.34, hi: 0.6, bang: 0.16, up: 0.55, down: 2, lim: 6, fire: 0.72 },
  { run: 1.8, rate: 8.5, lo: 0.45, hi: 0.78, bang: 0.34, up: 0.95, down: 3, lim: 8, fire: 0.6 },
];

export class Exhaust {
  constructor(traffic) {
    this.traffic = traffic;
    this.onPop = null;  // (Stärke) – Test/Statistik
    this.reset();
  }

  reset() {
    this.hot = 0;    // 0..1: unverbrannter Sprit im heißen Auspuff (steigt mit Last und Drehzahl)
    this.run = 0;    // so lange knattert es noch
    this.next = 0;
    this.queue = 0;  // Knaller vom Runterschalten
    this.tip = 0;
    this.lastGas = 0;
  }

  /** Einmal pro Bild. level: 0..3, eng: EngineSim, c: Auto in der Welt. */
  update(dt, c, eng, level, audio) {
    const L = LEVELS[level];
    const gas = eng.gas;
    const f = eng.frac;
    this.hot += (Math.min(1, gas * f * 1.15) - this.hot) * Math.min(1, dt * (gas > 0.3 ? 4 : 0.9));
    if (!L || eng.gear === 'N') { this.run = this.queue = 0; this.lastGas = gas; return; }
    this.next -= dt;
    const pop = (s) => this.pop(s, L, c, audio);
    // Gas weg nach kräftigem Beschleunigen: erst ein satter Knall, dann Geknatter
    if (gas < 0.1 && this.lastGas > 0.5 && f > 0.4) {
      this.run = L.run * (0.35 + 0.8 * f) * Math.min(1, this.hot * 1.5);
      this.next = 0.12;
      pop(L.bang && f > 0.55 ? L.hi + 0.25 : L.hi);
    }
    if (gas > 0.15) this.run = this.queue = 0;
    // Hochschalten bei Vollgas: kurzer Schlag aus dem Auspuff
    if (eng.shifted > 0 && gas > 0.6 && f > 0.6 && L.up) pop(L.up * (0.9 + Math.random() * 0.25));
    // Runterschalten: das Zwischengas verbrennt im Auspuff
    if (eng.shifted < 0 && gas < 0.1 && this.hot > 0.08) { this.queue = L.down; this.next = 0.07; }
    if (this.next <= 0) {
      if (this.queue > 0) {
        this.queue--;
        pop((L.lo + L.hi) / 2 + (this.queue === 0 && L.bang ? 0.12 : 0));
        this.next = 0.045 + Math.random() * 0.05;
      } else if (this.run > 0 && f > 0.22) {
        const fade = 0.6 + 0.4 * Math.min(1, this.run / (L.run * 0.6)); // wird zum Ende leiser
        pop(Math.random() < L.bang ? L.hi + 0.1 + Math.random() * 0.3 : (L.lo + Math.random() * (L.hi - L.lo)) * fade);
        this.next = this.gap(L.rate);
      } else if (eng.limiter && L.lim && gas > 0.6) {
        // Launch Control: Knallen am Begrenzer
        pop(L.lo + Math.random() * (L.hi - L.lo));
        this.next = this.gap(L.lim);
      }
    }
    this.run = Math.max(0, this.run - dt);
    this.lastGas = gas;
  }

  /** Unregelmäßiger Abstand (mal ein Doppelschlag, mal eine Lücke). */
  gap(rate) {
    return Math.max(0.045, (-Math.log(1 - Math.random() * 0.95) * 0.85 + 0.2) / rate);
  }

  pop(s, L, c, audio) {
    audio?.pop(s);
    this.onPop?.(s);
    if (s >= L.fire) this.flame(c, Math.min(1.3, 0.55 + (s - L.fire) * 1.3));
  }

  /** Flamme aus dem Endrohr (große aus allen, kleine abwechselnd aus einem). */
  flame(c, k) {
    const T = this.traffic;
    const tips = T.types[c.type].tips;
    if (!tips || !T.fx?.backfire) return;
    const all = k > 0.85;
    this.tip = (this.tip + 1) % tips.length;
    const p = { x: 0, z: 0 };
    const sx = Math.sin(c.heading);
    const sz = Math.cos(c.heading);
    const n = Math.max(1, tips.length);
    for (let i = 0; i < n; i++) {
      if (!all && i !== this.tip) continue;
      const [x, y, z, up = 0.08] = tips[i];
      T.toWorld(c, x, z, p);
      const h = Math.hypot(1, up);
      T.fx.backfire(p.x, (c.y || 0) + y + z * Math.sin(c.pitch || 0), p.z, -sx / h, up / h, -sz / h, k,
        sx * c.speed + sz * (c.slip || 0), sz * c.speed - sx * (c.slip || 0));
    }
  }
}

/** Probehören in der Werkstatt: der Motor heult im Stand zweimal auf, dann Gas weg. */
export class RevDemo {
  constructor(motor, vmax) {
    this.engine = new EngineSim();
    this.engine.start(motor, vmax);
    this.t = 0;
    this.boost = 0;
  }

  /** @returns false, wenn fertig */
  update(dt) {
    this.t += dt;
    const t = this.t;
    const gas = (t > 0.9 && t < 1.3) || (t > 1.9 && t < 3) ? 1 : 0;
    this.boost += (gas * 0.95 - this.boost) * Math.min(1, dt * (gas ? 2.6 : 4.5));
    this.engine.update(dt, { kmh: 0, gas, brake: 0, armed: false, launch: false, burn: 0, air: true, dead: false, stutter: false });
    this.engine.limiter = false;
    return t < 5;
  }
}
