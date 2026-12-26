// Drehzahl, Gänge und Schaltvorgänge des gefahrenen Autos (Automatik). Bestimmt Anzeige und Motorsound
// und gibt der Fahrphysik (traffic.physics) die Zugpause beim Hochschalten (shiftK) – sonst rechnet die stufenlos.

const LIMIT_HZ = 14;       // so oft pro Sekunde schneidet der Begrenzer die Zündung

/**
 * Getriebearten (cars.js: motor.box).
 * cut  Zugpause beim Hochschalten (s)          dip   Vortrieb in der Pause (0 = keiner)
 * push Nachschub danach (Anteil), pushT (s)    nod   Nicken der Karosserie
 * sync wie schnell die Drehzahl zum neuen Gang wandert (1/s)
 * hold Mindestzeit im neuen Gang (s)           down  Mindestabstand beim Runterschalten (s)
 * blip Dauer des Zwischengas-Stoßes (s)
 */
export const BOXES = {
  dct: { name: 'Doppelkupplung', cut: 0.11, dip: 0.25, push: 0.3, pushT: 0.35, nod: 0.1, sync: 26, hold: 0.5, down: 0.25, blip: 0.17 },
  single: { name: 'Einzelkupplung', cut: 0.23, dip: 0, push: 0.5, pushT: 0.5, nod: 0.24, sync: 13, hold: 0.65, down: 0.36, blip: 0.25 },
  auto: { name: 'Automatik', cut: 0.17, dip: 0.5, push: 0.15, pushT: 0.4, nod: 0.06, sync: 15, hold: 0.55, down: 0.32, blip: 0.22 },
  // (für spätere Alltagsautos: Handschalter mit langer Zugpause)
  manual: { name: 'Handschalter', cut: 0.42, dip: 0, push: 0.2, pushT: 0.45, nod: 0.2, sync: 7, hold: 0.9, down: 0.55, blip: 0.34 },
};

const FIRST = 0.215;       // 1. Gang endet bei diesem Anteil der Höchstgeschwindigkeit
const LAST_STEP = 0.15;    // Gangsprünge werden nach oben kleiner: letzter Sprung relativ zum ersten

export class EngineSim {
  constructor() {
    this.spec = null;
    this.box = BOXES.dct;
    this.rpm = 0;
    this.gear = 1;         // 1..n, 'R' oder 'N'
    this.limiter = false;  // hängt gerade am Drehzahlbegrenzer
    this.cut = 0;          // 0..1: Zugkraftunterbrechung beim Hochschalten (Sound wird kurz leiser)
    this.load = 0;         // 0..1: wie viel Gas der Motor gerade bekommt (auch Zwischengas)
    this.gas = 0;          // 0..1: Gaspedal
    this.shifted = 0;      // +1 / -1 im Frame, in dem geschaltet wurde (für Sound-Effekte)
    this.shiftK = 1;       // Faktor auf den Vortrieb (Zugpause, danach kurzer Nachschub)
  }

  /** Motor anlassen. @param vmax Höchstgeschwindigkeit in km/h (Tacho) */
  start(spec, vmax) {
    this.spec = spec;
    this.box = BOXES[spec.box] || BOXES.dct;
    // Endgeschwindigkeit je Gang bei Nenndrehzahl: unten große, nach oben immer kleinere Sprünge
    // (wie bei echten Sportwagen – so hält jeder Gang spürbar länger als der davor)
    const n = spec.gears;
    const w = Array.from({ length: n - 1 }, (_, i) => 1 - ((1 - LAST_STEP) * i) / Math.max(1, n - 2));
    const k = -Math.log(FIRST) / w.reduce((s, x) => s + x, 0);
    this.top = [vmax * FIRST];
    for (const x of w) this.top.push(this.top[this.top.length - 1] * Math.exp(k * x));
    this.gear = 1;
    this.rpm = 0;
    this.age = 0;
    this.cool = 0;
    this.cut = 0;
    this.upT = Infinity;   // Zeit seit dem letzten Hochschalten unter Gas
    this.blipT = 0;        // Rest des Zwischengas-Stoßes
    this.blipK = 0;
    this.limPh = 0;
    this.limiter = false;
    this.load = 0;
    this.gas = 0;
    this.shiftK = 1;
  }

  /**
   * @param s { kmh: vorwärts (negativ = rückwärts), gas: 0..1, brake: 0..1 (oder bool), armed: bool (Launch Control),
   *            launch: bool (Start mit Launch Control läuft),
   *            burn: 0..1 (Burnout), air: bool, dead: bool, stutter: bool }
   */
  update(dt, s) {
    const e = this.spec;
    if (!e) return;
    const B = this.box;
    this.age += dt;
    this.cool -= dt;
    this.cut = Math.max(0, this.cut - dt / B.cut);
    this.blipT = Math.max(0, this.blipT - dt);
    this.shifted = 0;
    const { idle, red } = e;
    const gas = s.dead ? 0 : s.gas;
    const brake = Number(s.brake) || 0;
    const v = Math.abs(s.kmh);
    let target;
    let limit = 0; // > 0: Drehzahl, an der der Begrenzer eingreift
    let rate;
    let free = false; // Motor dreht frei (nicht über die Räder an die Geschwindigkeit gekoppelt)
    const rpmIn = (g) => (red * v) / this.top[g - 1];

    if (s.dead) {
      target = 0;
      this.gear = 'N';
    } else if (s.kmh < -1 || (v <= 1 && brake && !gas)) {
      // rückwärts: ein Gang, kurz übersetzt
      this.gear = 'R';
      target = Math.max(idle + (e.launch * 0.55 - idle) * (brake ? 1 : 0), (red * v) / 60);
    } else {
      if (this.gear === 'R' || this.gear === 'N') this.gear = 1;
      if (this.cool <= 0 && !s.air && !s.armed && !(s.burn >= 0.3)) this.choose(rpmIn, gas, brake);
      target = rpmIn(this.gear);
      // 1. Gang beim Anfahren: Wandler/Kupplung schlupft, der Motor dreht schon hoch
      //    (nach einem Launch-Start hält die Kupplung die Launch-Drehzahl, bis die Räder nachziehen)
      if (this.gear === 1) target = Math.max(target, s.launch ? e.launch : idle + (e.launch * 0.75 - idle) * gas);
      target = Math.max(idle, Math.min(red, target));
      if (s.air || s.armed) {
        free = true;
        // Räder frei in der Luft / Auto steht auf der Bremse: Motor dreht frei hoch
        const cap = s.armed ? e.launch : red;
        target = idle + (cap - idle) * Math.min(1, gas * 1.15);
        if (gas > 0.6) limit = cap;
      } else if (s.burn > 0) {
        target += (red * 0.82 - target) * s.burn * gas;
        free = s.burn > 0.3;
      }
    }
    // Anlassen: kurz hochdrehen, dann Leerlauf
    if (this.age < 0.9 && !s.dead) target = Math.max(target, idle * (this.age < 0.35 ? 1.9 : 1 + 0.9 * (0.9 - this.age) / 0.55));

    const blip = this.blipT > 0 && !free && !s.dead;
    // Zwischengas: der Motor dreht etwas über die Drehzahl des kleineren Gangs, dann greift die Kupplung
    if (blip) target = Math.min(red * 0.97, target * 1.08 + 120);

    if (this.age < 0.35) rate = 14;
    else if (blip) rate = B.sync;
    else if (!free && !s.dead) rate = this.cut > 0 ? B.sync : 20; // eingekuppelt: Drehzahl folgt den Rädern direkt
    else if (target > this.rpm) rate = 5 + 9 * gas;
    else rate = gas > 0.1 ? 9 : 4.5;
    this.rpm += (target - this.rpm) * (1 - Math.exp(-dt * rate));
    // Begrenzer: Zündung aus, Drehzahl fällt kurz ab, Zündung an – das typische Stottern
    this.limiter = limit > 0 && this.rpm > limit - 260;
    if (this.limiter) {
      this.limPh = (this.limPh + dt * LIMIT_HZ) % 1;
      this.rpm = limit - 40 - 260 * this.limPh;
    }
    // Zündaussetzer (Motorschaden)
    if (s.stutter) this.rpm *= 0.985;
    this.gas = gas;
    this.load = this.limiter ? 0.85 : Math.max(gas * (this.cut > 0 ? 0.25 : 1), blip ? this.blipK : 0);

    // Vortrieb: Zugpause, dann schiebt das Auto mit etwas Nachdruck wieder an
    this.upT += dt;
    if (gas < 0.3) this.upT = Infinity;
    const p = this.upT - B.cut;
    this.shiftK = p < 0 ? B.dip : p < B.pushT ? 1 + B.push * (1 - p / B.pushT) : 1;
  }

  /** Automatik: Vollgas dreht aus, wenig Gas schaltet früh hoch; beim Langsamerwerden geht es rechtzeitig runter. */
  choose(rpmIn, gas, brake) {
    const { idle, red, gears } = this.spec;
    const off = gas < 0.05;
    // ohne Gas bleibt der Gang drin (kein Hochschalten beim Gaswegnehmen)
    const up = off ? red * 0.99 : idle + (red * 0.965 - idle) * (0.3 + 0.7 * gas);
    // so hoch darf der kleinere Gang drehen: beim Bremsen sportlich hoch, beim Ausrollen gemütlich, Vollgas = Kickdown
    const down = off ? red * (brake > 0.05 ? 0.62 + 0.2 * brake : 0.57) : up * (0.66 + 0.11 * gas);
    const lim = (g) => (g === 1 ? down * (off ? 0.68 : 0.72) : down); // in den 1. erst kurz vor dem Stand
    const g = this.gear;
    if (g < gears && rpmIn(g) > up) {
      let to = g + 1;
      while (to < gears && rpmIn(to) > red * 0.99) to++; // in ein rollendes Auto eingestiegen: gleich passend
      this.shift(to, gas, 0);
    } else if (g > 1 && rpmIn(g - 1) < lim(g - 1)) {
      let to = g - 1;
      if (off) { if (to > 1 && rpmIn(to - 1) < lim(to - 1) * 0.85) to--; } // sehr hart gebremst: einen Gang überspringen
      else while (to > 1 && rpmIn(to - 1) < lim(to - 1)) to--;
      this.shift(to, gas, brake);
    }
  }

  shift(to, gas, brake) {
    const B = this.box;
    const dir = Math.sign(to - this.gear);
    this.gear = to;
    this.shifted = dir;
    if (dir > 0) {
      this.cool = B.hold;
      if (gas > 0.4) { this.cut = 1; this.upT = 0; }
    } else {
      this.cool = brake > 0.05 ? B.down : gas > 0.3 ? 0.4 : 0.5;
      if (gas < 0.3) {
        this.blipT = B.blip;
        this.blipK = 0.5 + 0.35 * brake;
      }
    }
  }

  /** Drehzahl relativ zur Nenndrehzahl (für die Anzeige). */
  get frac() {
    return this.spec ? this.rpm / this.spec.red : 0;
  }
}
