// Drehzahl und Gänge des gefahrenen Autos (Automatik). Nur fürs Gefühl – Drehzahlanzeige
// und Motorsound. Die Fahrphysik selbst rechnet stufenlos (traffic.physics).

const LIMIT_HZ = 14;       // so oft pro Sekunde schneidet der Begrenzer die Zündung

export class EngineSim {
  constructor() {
    this.spec = null;
    this.rpm = 0;
    this.gear = 1;         // 1..n, 'R' oder 'N'
    this.limiter = false;  // hängt gerade am Drehzahlbegrenzer
    this.cut = 0;          // 0..1: Zugkraftunterbrechung beim Hochschalten (Sound wird kurz leiser)
    this.load = 0;         // 0..1: wie viel Gas der Motor gerade bekommt
    this.shifted = 0;      // +1 / -1 im Frame, in dem geschaltet wurde (für Sound-Effekte)
  }

  /** Motor anlassen. @param vmax Höchstgeschwindigkeit in km/h (Tacho) */
  start(spec, vmax) {
    this.spec = spec;
    const n = spec.gears;
    // Endgeschwindigkeit je Gang bei Nenndrehzahl: 1. Gang ≈ ein Viertel von vmax, dann gleichmäßig gestuft
    const v1 = vmax * 0.25;
    this.q = (vmax / v1) ** (1 / (n - 1));
    this.top = Array.from({ length: n }, (_, i) => v1 * this.q ** i);
    this.gear = 1;
    this.rpm = 0;
    this.age = 0;
    this.cool = 0;
    this.cut = 0;
    this.limPh = 0;
    this.limiter = false;
    this.load = 0;
  }

  /**
   * @param s { kmh: vorwärts (negativ = rückwärts), gas: 0..1, brake: bool, armed: bool (Launch Control),
   *            launch: bool (Start mit Launch Control läuft),
   *            burn: 0..1 (Burnout), air: bool, dead: bool, stutter: bool }
   */
  update(dt, s) {
    const e = this.spec;
    if (!e) return;
    this.age += dt;
    this.cool -= dt;
    this.cut = Math.max(0, this.cut - dt / 0.11);
    this.shifted = 0;
    const { idle, red } = e;
    const gas = s.dead ? 0 : s.gas;
    const v = Math.abs(s.kmh);
    let target;
    let limit = 0; // > 0: Drehzahl, an der der Begrenzer eingreift
    let rate;
    let free = false; // Motor dreht frei (nicht über die Räder an die Geschwindigkeit gekoppelt)

    if (s.dead) {
      target = 0;
      this.gear = 'N';
    } else if (s.kmh < -1 || (v <= 1 && s.brake && !gas)) {
      // rückwärts: ein Gang, kurz übersetzt
      this.gear = 'R';
      target = Math.max(idle + (e.launch * 0.55 - idle) * (s.brake ? 1 : 0), (red * v) / 60);
    } else {
      if (this.gear === 'R' || this.gear === 'N') this.gear = 1;
      // Automatik: bei Vollgas spät hochschalten, bei wenig Gas früh; Kickdown bei Vollgas
      const rpmIn = (g) => (red * v) / this.top[g - 1];
      if (this.cool <= 0 && !s.air && !s.armed && s.burn < 0.3) {
        const braking = s.brake && gas < 0.05;
        const up = braking ? Infinity : idle + (red * 0.96 - idle) * (0.28 + 0.72 * gas);
        // Gas weg: spät runter; Bremsen: früh runter (mit Zwischengas); Vollgas: Kickdown
        const down = braking ? red * 0.34 : Math.max(idle * 1.2, red * 0.2) + (red * 0.58 - Math.max(idle * 1.2, red * 0.2)) * gas;
        if (this.gear < e.gears && rpmIn(this.gear) > up) this.shift(1, gas);
        else if (this.gear > 1 && rpmIn(this.gear) < down) this.shift(-1, gas, braking);
      }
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

    if (this.age < 0.35) rate = 14;
    else if (!free && !s.dead) rate = 20; // eingekuppelt: Drehzahl folgt den Rädern direkt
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
    this.load = this.limiter ? 0.85 : gas * (this.cut > 0 ? 0.25 : 1);
  }

  shift(dir, gas, quick = false) {
    this.gear += dir;
    this.cool = dir > 0 ? 0.32 : quick ? 0.16 : 0.45;
    if (dir > 0 && gas > 0.4) this.cut = 1;
    this.shifted = dir;
  }

  /** Drehzahl relativ zur Nenndrehzahl (für die Anzeige). */
  get frac() {
    return this.spec ? this.rpm / this.spec.red : 0;
  }
}
