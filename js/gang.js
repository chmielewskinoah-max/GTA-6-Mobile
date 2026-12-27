import * as THREE from 'three';

// Gehen, Laufen, Sprinten, Stehen, Springen und Landen der Spielfigur.
//
// Anders als animateRig (character.js, für Passanten) werden hier Füße geführt, nicht Winkel: Ein Fuß am
// Boden bleibt genau stehen, während der Körper darüber hinweggeht, rollt über Ferse und Ballen ab und
// schwingt dann nach vorn. Daraus rechnet der FigRig (figrig.js) Knie und Hüfte zurück. Schrittlänge und
// Schrittfolge kommen aus der Tabelle GANG und passen zum Tempo – die Füße rutschen also nicht.
// Alle Längen in Metern, Winkel der Tabelle in Grad.

const RAD = Math.PI / 180;
const TAU = Math.PI * 2;
// Stützstellen: Fußneigung am Boden (0 = Aufsetzen, 1 = Abstoßen) und Bein in der Luft (0 = Abstoßen, 1 = Aufsetzen)
const ROLL = [0, 0.1, 0.2, 0.4, 0.6, 0.8, 1];
const SWING = [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1];

// v Tempo · L Doppelschritt · D Anteil am Boden · front so weit vor der Hüfte setzt der Fuß auf
// H Hüfthöhe (Anteil der Beinlänge) · bob Auf und Ab (+ = oben, wenn der Fuß unter dem Körper ist)
// spur seitlicher Abstand der Füße · lean Vorlage · twist Schultern · yaw/roll/sway Becken
// arm Schwung, armV Mitte, elb Ellbogen, elbA wie stark er mitschwingt, armZ Abstand, armIn nach innen
// roll7 Fußneigung am Boden (+ = Spitze hoch) · hip/knee/foot Bein in der Luft
const GANG = [
  { v: 0.8, L: 1.02, D: 0.63, front: 0.27, H: 0.984, bob: 0.013, spur: 0.085, aus: 8, lean: 0.02, twist: 0.05, yaw: 0.06, roll: 0.04, sway: 0.026, arm: 0.2, armV: 0.02, elb: -0.3, elbA: 0.06, armZ: 0.09, armIn: 0.25,
    roll7: [15, 4, 0, 0, -4, -20, -44], hip: [4, 13, 20, 24, 25, 24], knee: [44, 50, 42, 28, 13, 5], foot: [-14, -7, -2, 0, 1, 1] },
  { v: 1.7, L: 1.56, D: 0.6, front: 0.36, H: 0.976, bob: 0.02, spur: 0.07, aus: 7, lean: 0.045, twist: 0.09, yaw: 0.09, roll: 0.06, sway: 0.022, arm: 0.38, armV: 0.02, elb: -0.42, elbA: 0.16, armZ: 0.1, armIn: 0.3,
    roll7: [22, 7, 0, 0, -8, -28, -55], hip: [4, 15, 24, 31, 34, 32], knee: [54, 60, 52, 36, 18, 6], foot: [-16, -8, -2, 0, 2, 2] },
  { v: 3.4, L: 2.42, D: 0.37, front: 0.31, H: 0.935, bob: -0.036, spur: 0.05, aus: 5, lean: 0.1, twist: 0.16, yaw: 0.1, roll: 0.07, sway: 0.012, arm: 0.52, armV: 0.06, elb: -1.4, elbA: 0.14, armZ: 0.15, armIn: 0.3,
    roll7: [10, 2, 0, -1, -10, -30, -54], hip: [-7, 10, 27, 38, 42, 37], knee: [52, 78, 88, 76, 48, 19], foot: [-20, -11, -4, 0, 4, 5] },
  { v: 6.5, L: 4.05, D: 0.262, front: 0.37, H: 0.905, bob: -0.036, spur: 0.04, aus: 4, lean: 0.15, twist: 0.22, yaw: 0.13, roll: 0.08, sway: 0.008, arm: 0.86, armV: 0.05, elb: -1.5, elbA: 0.26, armZ: 0.16, armIn: 0.24,
    roll7: [5, 0, 0, -3, -14, -34, -60], hip: [-9, 13, 38, 55, 58, 47], knee: [64, 100, 114, 98, 64, 26], foot: [-24, -14, -6, 0, 4, 3] },
  { v: 10.5, L: 5.1, D: 0.205, front: 0.35, H: 0.895, bob: -0.028, spur: 0.032, aus: 2, lean: 0.21, twist: 0.26, yaw: 0.15, roll: 0.07, sway: 0.004, arm: 1.12, armV: -0.02, elb: -1.5, elbA: 0.42, armZ: 0.16, armIn: 0.2,
    roll7: [-3, -4, -5, -9, -20, -40, -62], hip: [-10, 18, 52, 74, 74, 55], knee: [78, 122, 130, 110, 74, 34], foot: [-24, -16, -8, -2, 0, -4] },
];
const KEYS = Object.keys(GANG[0]);

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const mix = (a, b, t) => a + (b - a) * t;
const soft = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const damp = (c, t, rate, dt) => c + (t - c) * (1 - Math.exp(-rate * dt));

/** Glatte Kurve durch die Werte y an den Stellen x; s0/s1 = Steigung an den Enden */
function curve(x, y, t, s0, s1) {
  const n = x.length - 1;
  let i = 0;
  while (i < n - 1 && t > x[i + 1]) i++;
  const h = x[i + 1] - x[i];
  const u = clamp((t - x[i]) / h, 0, 1);
  const m0 = i ? (y[i + 1] - y[i - 1]) / (x[i + 1] - x[i - 1]) : s0;
  const m1 = i < n - 1 ? (y[i + 2] - y[i]) / (x[i + 2] - x[i]) : s1;
  const u2 = u * u;
  const u3 = u2 * u;
  return (2 * u3 - 3 * u2 + 1) * y[i] + (u3 - 2 * u2 + u) * h * m0 + (3 * u2 - 2 * u3) * y[i + 1] + (u3 - u2) * h * m1;
}

export class Gang {
  /** rig = Spielgerüst der Figur, figRig = Übertragung auf die realistische Figur */
  constructor(rig, figRig) {
    this.rig = rig;
    this.figRig = figRig;
    const leg = () => ({ p: new THREE.Vector3(), pitch: 0, yaw: 0, toe: 0 });
    // Vorgabe für den FigRig: Füße, Becken und kleine Zusätze (gilt, solange niemand anders die Beine bewegt)
    this.W = rig.walk = { on: false, b: 0, y: 1, hy: 0.95, px: 0, pz: 0, yaw: 0, roll: 0, lean: 0, headX: 0, drallL: 0, drallR: 0, L: leg(), R: leg(), mark: new Float32Array(6), from: null };
    this.g = { ...GANG[0], roll7: [], hip: [], knee: [], foot: [] };
    this.vx = 0; this.vz = 0; this.vs = 0;   // geglättetes Tempo (links, vorn, gesamt)
    this.ax = 0; this.az = 0;
    this.m = 0;             // 0 = steht, 1 = geht
    this.air = 0;           // 0 = Boden, 1 = in der Luft
    this.airT = 0;
    this.lead = 'L';        // vorderes Bein im Sprung
    this.crouch = 0; this.crouchV = 0; // Landung abfedern
    this.turn = 0; this.heading = null;
    this.low = 0;           // so viel tiefer (oder höher) als die Figur ist der Boden, dem die Hüfte folgt
    this.base = 0;          // dieselbe Höhe in der Welt
    this.gy = { L: 0, R: 0, first: true }; // Bodenhöhe unter den Füßen (Welt)
    this.slope = 0;
    this.tick = 0;
    this.end = {};
    this.out = { z: 0, y: 0, pitch: 0, toe: 0 };
  }

  /** Tabelle für ein Tempo mischen */
  table(v) {
    let i = 0;
    while (i < GANG.length - 2 && v > GANG[i + 1].v) i++;
    const a = GANG[i];
    const b = GANG[i + 1];
    const t = clamp((v - a.v) / (b.v - a.v), 0, 1);
    const g = this.g;
    for (const k of KEYS) {
      if (typeof a[k] === 'number') g[k] = mix(a[k], b[k], t);
      else for (let j = 0; j < a[k].length; j++) g[k][j] = mix(a[k][j], b[k][j], t);
    }
    return g;
  }

  /** Beinmaße der Figur in Metern */
  size() {
    const S = this.figRig.side.L;
    const k = this.figRig.scale;
    this.l1 = Math.hypot(S.thighV.y, S.thighV.z) * k;
    this.l2 = Math.hypot(S.shinV.y, S.shinV.z) * k;
    this.ank = -S.heel.y * k;
    this.ferse = -S.heel.z * k;
    this.ballen = (S.ball.z - 0.012) * k;
    this.hipX = Math.abs(S.hipV.x) * k;
    this.len = this.l1 + this.l2 + this.ank;
  }

  /** Hüfthöhe über dem Boden zur Zeit f (0…1 im Doppelschritt des linken Beins) */
  height(f) {
    const g = this.g;
    return g.H * this.len + g.bob * Math.cos(2 * TAU * (f - (g.D / 2 + g.front / g.L) / 2));
  }

  /** Fuß am Boden: Lage des Knöchels zur Hüfte (z in Laufrichtung, y nach oben) */
  ground(f, o) {
    const g = this.g;
    const u = f / g.D;
    const p = curve(ROLL, g.roll7, u, 0, (g.roll7[6] - g.roll7[5]) / 0.2) * RAD * this.fwd;
    // über der Ferse bzw. über dem Ballen kippen
    const a = p > 0 ? this.ferse : -this.ballen;
    const c = Math.cos(p);
    const s = Math.sin(p);
    o.z = this.front - g.L * f - a + a * c - this.ank * s;
    o.y = a * s + this.ank * c - this.height(f);
    o.pitch = p;
    o.toe = clamp(-p, 0, 0.75);
    return o;
  }

  /** Winkel von Oberschenkel (nach vorn) und Knie für einen Knöchel bei z, y */
  solve(z, y) {
    const { l1, l2 } = this;
    const d = clamp(Math.hypot(z, y), 0.2, l1 + l2 - 1e-4);
    const k = Math.acos(clamp((d * d - l1 * l1 - l2 * l2) / (2 * l1 * l2), -1, 1));
    return [Math.atan2(z, -y) + Math.atan2(l2 * Math.sin(k), l1 + l2 * Math.cos(k)), k];
  }

  /** Was am Ende und am Anfang des Bodenkontakts gilt (dort schließt der Schwung glatt an) */
  ends() {
    const g = this.g;
    const o = this.out;
    const e = 0.004;
    const at = (f) => { this.ground(f, o); const [t, k] = this.solve(o.z, o.y); return [t, k, o.pitch]; };
    const a = at(g.D);
    const a0 = at(g.D - e);
    const b = at(0);
    const b1 = at(e);
    const w = (1 - g.D) / e; // Steigung je Schwunglänge
    this.end = { a, b, sa: a.map((v, i) => (v - a0[i]) * w), sb: b.map((v, i) => (b1[i] - v) * w) };
  }

  /** Bein in der Luft */
  swing(w, o) {
    const g = this.g;
    const { a, b, sa, sb } = this.end;
    const y = this.tmp || (this.tmp = new Array(8));
    const get = (i, f) => { y[0] = a[i]; y[7] = b[i]; for (let j = 0; j < 6; j++) y[j + 1] = f(j); return curve(SWING, y, w, sa[i], sb[i]); };
    const t = get(0, (j) => g.hip[j] * RAD);
    const k = Math.max(0.02, get(1, (j) => g.knee[j] * RAD));
    const p = get(2, (j) => (g.hip[j] - g.knee[j] + g.foot[j]) * RAD);
    o.z = this.l1 * Math.sin(t) + this.l2 * Math.sin(t - k);
    o.y = -this.l1 * Math.cos(t) - this.l2 * Math.cos(t - k);
    o.pitch = p;
    o.toe = clamp(0.75 * (1 - w * 5), 0, 0.75) * clamp(-a[2] / 0.75, 0, 1);
    if (this.fwd < 1) {
      // seitwärts und rückwärts: Fuß einfach anheben und in die neue Richtung setzen
      const e = w * w * (3 - 2 * w);
      const A = this.ground(g.D, {});
      const B = this.ground(0, {});
      o.z = mix(mix(A.z, B.z, e), o.z, this.fwd);
      o.y = mix(mix(A.y, B.y, e) + (0.07 + 0.025 * this.vs) * Math.sin(Math.PI * w), o.y, this.fwd);
      o.pitch = mix(-0.25 * Math.sin(Math.PI * w), o.pitch, this.fwd);
    }
    return o;
  }

  /**
   * @param vx,vz  Geschwindigkeit nach links und nach vorn (aus Sicht der Figur)
   * @param o      onGround, vy (Steigen/Fallen), heading, x/y/z, ground(x, z) → Bodenhöhe, still (bewaffnet: ruhiger stehen)
   */
  update(dt, vx, vz, o) {
    const { rig, W } = this;
    const { anim } = rig;
    this.size();
    anim.time += dt;
    this.tick++;
    const speed = Math.hypot(vx, vz);
    // geglättete Bewegung und Beschleunigung (für die Vorlage)
    const pvx = this.vx;
    const pvz = this.vz;
    this.vx = damp(this.vx, vx, 16, dt);
    this.vz = damp(this.vz, vz, 16, dt);
    const vs = this.vs = Math.hypot(this.vx, this.vz);
    if (dt > 0) {
      this.ax = damp(this.ax, clamp((this.vx - pvx) / dt, -30, 30), 9, dt);
      this.az = damp(this.az, clamp((this.vz - pvz) / dt, -30, 30), 9, dt);
      const dh = this.heading === null ? 0 : Math.atan2(Math.sin(o.heading - this.heading), Math.cos(o.heading - this.heading));
      this.turn = damp(this.turn, clamp(dh / dt, -8, 8), 8, dt);
    }
    this.heading = o.heading;
    const cb = vs > 0.05 ? this.vz / vs : 1;
    const sb = vs > 0.05 ? this.vx / vs : 0;
    this.fwd = soft(0.35, 0.85, cb);

    const g = this.table(vs);
    if (this.fwd < 1) {
      // seitwärts/rückwärts kürzere, breitere Schritte
      const k = mix(0.68, 1, this.fwd);
      g.L *= k; g.front *= k; g.spur += 0.05 * (1 - this.fwd);
      g.H = mix(Math.min(g.H, 0.94), g.H, this.fwd);
      g.D = mix(Math.max(g.D, 0.36), g.D, this.fwd);
      g.lean *= mix(0.3 * cb, 1, this.fwd);
      g.arm *= mix(0.5, 1, this.fwd);
      g.yaw *= this.fwd;
    }
    this.front = mix((g.L * g.D) / 2, g.front, this.fwd);

    // Stehen ↔ Gehen, Boden ↔ Luft
    const go = soft(0.12, 0.6, speed);
    if (go > 0.2 && this.m < 0.03 && o.onGround) {
      // losgehen: abwechselnd mit dem linken oder rechten Bein
      this.start = !this.start;
      anim.phase = (Math.floor(anim.phase / TAU) + 1 + g.D + (this.start ? 0.36 : 0.86)) * TAU;
    }
    this.m = damp(this.m, go, go > this.m ? 14 : 9, dt);
    const m = this.m;
    if (o.onGround) anim.phase += (dt * speed * TAU) / Math.max(0.6, g.L);
    const fL = (((anim.phase / TAU - 0.325) % 1) + 1) % 1; // 0 = linker Fuß setzt auf
    const fR = (fL + 0.5) % 1;
    this.jump(dt, o, vs, fL);

    // ---- Füße
    this.ends();
    const t = anim.time;
    const q = Math.tanh(3.2 * Math.sin((t * TAU) / 15)) * (o.still ? 0.35 : 1); // Gewicht mal links, mal rechts
    const breath = Math.sin(t * 1.75);
    const air = this.air;
    const c = Math.cos(TAU * fL);
    for (const [s, sg, f] of [['L', 1, fL], ['R', -1, fR]]) {
      const F = W[s];
      const r = f < g.D ? this.ground(f, this.out) : this.swing((f - g.D) / (1 - g.D), this.out);
      const H = this.height(f);
      // gehen: Spur neben der Mitte, Schrittweg in Laufrichtung
      let x = sg * g.spur + r.z * sb;
      let z = r.z * mix(cb, 1, this.fwd);
      let y = r.y + H;
      let pitch = r.pitch;
      let toe = r.toe;
      let yaw = sg * g.aus * RAD;
      // stehen: ein Fuß etwas vor dem anderen, Spitzen nach außen
      if (m < 1) {
        x = mix(sg * 0.118, x, m);
        z = mix(sg * 0.05 - 0.012, z, m);
        y = mix(this.ank, y, m);
        pitch *= m;
        toe *= m;
        yaw = mix(sg * (sg > 0 ? 0.17 : 0.22), yaw, m);
      }
      F.p.set(x, y, z);
      F.pitch = pitch;
      F.toe = toe;
      F.yaw = yaw;
    }
    this.floor(dt, o, m, fL);

    // ---- Becken
    const k = 1 - air;
    this.crouchV += (-190 * this.crouch - 22 * this.crouchV) * dt;
    this.crouch = Math.max(-0.02, this.crouch + this.crouchV * dt);
    const cr = this.crouch;
    const run = soft(2.2, 4.5, vs);
    let y = mix(this.len - 0.0055 + breath * 0.0012, this.height(fL), m) - cr;
    y += this.low;
    // Vorlage beim Beschleunigen und Bremsen, Neigung in die Kurve
    const push = clamp(this.az * 0.0125, -0.13, 0.17) * k;
    const armed = Math.max(rig.armL.grip?.w || 0, rig.armR.grip?.w || 0);
    const lean = clamp(this.turn * vs * 0.011, -0.24, 0.24) * k * (1 - armed) * this.fwd;
    W.lean = -lean;
    W.px = (mix(0.045 * q, g.sway * Math.cos(TAU * (fL - 0.25)), m) * k) + Math.sin(lean) * y * 0.75;
    W.pz = mix(-0.004, 0.012 + 0.02 * run, m) + push * 0.22 - cr * 0.12;
    W.yaw = (mix(0.05 * q, -g.yaw * c, m)) * k;
    W.roll = (mix(0.06 * q, g.roll * Math.cos(TAU * (fL - 0.13)), m)) * k * (1 - armed * 0.6);

    // ---- Oberkörper, Kopf
    const twist = (mix(-0.035 * q, g.twist * Math.cos(TAU * (fL - 0.03)), m)) * k;
    let ux = mix(0.012 + 0.009 * breath, g.lean + 0.02 * Math.cos(2 * TAU * (fL - 0.12)), m) + push * 0.9 + cr * 1.5 + this.slope * 0.35 * m;
    // ---- Arme: gegengleich zu den Beinen
    const sw = Math.cos(TAU * (fL - 0.015)); // +1: linkes Bein vorn, linker Arm hinten
    const A = [];
    for (const [sg, d] of [[1, sw], [-1, -sw]]) {
      const vor = -d; // +1 = Arm ganz vorn
      A.push([
        mix(0.03 + 0.012 * breath, g.armV - g.arm * vor * (vor > 0 ? 0.92 : 1.08), m) - push * 0.5,
        sg * (mix(0.085 + 0.008 * breath, g.armZ + 0.05 * (1 - vor) * run * 0.5, m) + cr * 1.6 + 0.12 * Math.max(0, sg * lean)),
        mix(-0.24, g.elb - g.elbA * vor, m) - cr * 1.4,
        -sg * mix(0.3, g.armIn * (0.55 + 0.45 * vor), m),
      ]);
    }
    if (air > 0.001) { ux = this.fly(o, A, ux, air, vs); y = this.flyY(y, air); }

    // ---- ans Spielgerüst weitergeben (dieselben Gelenke wie bisher), der Rest steht in W
    if (!W.on || !this.live) { W.b = 0; W.from = null; }
    this.live = true;
    W.on = true;
    W.b = Math.min(1, W.b + dt / 0.16);
    const b = W.b * W.b * (3 - 2 * W.b);
    const set = (e, key, v) => { e[key] = b >= 1 ? v : mix(e[key], v, Math.max(b, 1 - Math.exp(-14 * dt))); };
    set(rig.upper.rotation, 'x', ux);
    set(rig.upper.rotation, 'y', twist);
    rig.head.rotation.y = damp(rig.head.rotation.y, -twist * 0.92 + (rig.lookYaw || 0) + mix(0.12 * Math.sin(t * 0.37) * Math.sin(t * 0.21), clamp(this.turn * 0.05, -0.3, 0.3), m), 14, dt);
    [[rig.armL, A[0]], [rig.armR, A[1]]].forEach(([arm, v]) => {
      set(arm.shoulder.rotation, 'x', v[0]);
      set(arm.shoulder.rotation, 'z', v[1]);
      set(arm.elbow.rotation, 'x', v[2]);
    });
    W.drallL = A[0][3] * b;
    W.drallR = A[1][3] * b;
    W.headX = -(ux - 0.02) * 0.62 * b;
    W.y = y;
    // Beine: ungefähre Winkel (genau rechnet der FigRig), damit andere Bewegungen von hier aus weitergehen
    for (const [s, sg, leg] of [['L', 1, rig.legL], ['R', -1, rig.legR]]) {
      const p = W[s].p;
      const dy = p.y - y;
      const dx = p.x - sg * this.hipX - W.px;
      const [th, kn] = this.solve(p.z - W.pz, -Math.hypot(dy, dx));
      set(leg.thigh.rotation, 'x', -th);
      set(leg.thigh.rotation, 'z', Math.atan2(dx, -dy));
      set(leg.knee.rotation, 'x', kn);
    }
    rig.hips.position.y = W.hy = 0.95 + (y - this.len);
    const { legL, legR } = rig;
    W.mark.set([legL.thigh.rotation.x, legL.thigh.rotation.z, legL.knee.rotation.x, legR.thigh.rotation.x, legR.thigh.rotation.z, legR.knee.rotation.x]);
  }

  /** Boden unter den Füßen: Schrägen, Stufen, Bordsteine */
  floor(dt, o, m, fL) {
    const { W, gy } = this;
    const flat = !o.ground || !o.onGround;
    if (flat) {
      gy.first = true;
      this.low = damp(this.low, 0, 14, dt);
      this.slope = damp(this.slope, 0, 10, dt);
      return;
    }
    const sn = Math.sin(o.heading);
    const cs = Math.cos(o.heading);
    const at = (x, z) => {
      const h = o.ground(o.x + x * cs + z * sn, o.z - x * sn + z * cs) - o.y;
      return h > 0.45 || h < -0.45 ? 0 : h;
    };
    for (const s of ['L', 'R']) {
      if (!gy.first && (this.tick & 1) === (s === 'L' ? 0 : 1)) continue; // je Bild nur ein Fuß
      const p = W[s].p;
      let h = at(p.x, p.z + 0.05);
      // der schwingende Fuß schaut voraus und hebt sich vor Bordsteinen und Stufen rechtzeitig
      if (m > 0.5 && this.fwd > 0.5 && (s === 'L' ? fL : (fL + 0.5) % 1) > this.g.D) h = Math.max(h, at(p.x, p.z + 0.16 + 0.045 * this.vs));
      gy[s + 't'] = o.y + clamp(h, -0.3, 0.3);
    }
    if (gy.first) { gy.L = gy.Lt; gy.R = gy.Rt; gy.first = false; this.base = o.y + this.low; }
    // Neigung in Blickrichtung (nur auf glattem Gelände, nicht an Stufen)
    if ((this.tick & 3) === 0) {
      const a = at(0, 0.3);
      const b = at(0, -0.3);
      this.slopeT = Math.abs(a + b) < 0.035 ? clamp((a - b) / 0.6, -0.5, 0.5) : 0;
    }
    this.slope = damp(this.slope, this.slopeT || 0, 10, dt);
    const rate = 1 - Math.exp(-(20 + 5 * this.vs) * dt);
    const l = {};
    for (const s of ['L', 'R']) {
      gy[s] += (gy[s + 't'] - gy[s]) * rate;
      l[s] = clamp(gy[s] - o.y, -0.32, 0.32);
      W[s].p.y += l[s];
      W[s].pitch += Math.atan(this.slope);
    }
    // Körperhöhe folgt dem tieferen Fuß, aber weich (Höhensprünge der Figur an Stufen macht die Hüfte nicht mit)
    this.base += this.slope * this.vz * dt;
    this.base = damp(this.base, o.y + Math.min(l.L, l.R) * mix(0.95, 0.75, m), 13 + 1.6 * this.vs, dt);
    this.base = o.y + clamp(this.base - o.y, -0.35, 0.35);
    this.low = this.base - o.y;
  }

  /** Absprung und Landung erkennen */
  jump(dt, o, vs, fL) {
    if (!o.onGround) {
      if (this.airT === 0) this.lead = fL > 0.5 ? 'L' : 'R'; // das Bein, das gerade nach vorn schwingt
      this.airT += dt;
      this.fallV = o.vy;
    } else if (this.airT > 0) {
      // Landung: in die Knie gehen, je nach Wucht
      if (this.airT > 0.12) {
        this.crouchV += clamp(-this.fallV * 0.34, 0, 5.2);
        if (vs > 1.5) this.rig.anim.phase = (Math.floor(this.rig.anim.phase / TAU) + 1 + 0.325 + (this.lead === 'L' ? 0.02 : 0.52)) * TAU;
      }
      this.airT = 0;
    }
    // kurze Unebenheiten (Bordstein) sind noch kein Sprung
    const want = !o.onGround && (this.airT > 0.07 || o.vy > 3) ? 1 : 0;
    this.air = want ? Math.min(1, damp(this.air, 1.05, 17, dt)) : Math.max(0, damp(this.air, -0.05, 20, dt));
  }

  /** Haltung in der Luft: Abdrücken, Knie anziehen, Beine zur Landung strecken */
  fly(o, A, ux, air, vs) {
    const { W } = this;
    const vy = this.airT > 0 ? o.vy : this.fallV;
    const a = clamp(vy / 8, -1, 1);
    const up = Math.max(0, a);
    const dn = Math.max(0, -a);
    const mid = 1 - Math.abs(a);
    const run = soft(1.5, 5.5, vs);
    const long = soft(9, 15, -vy);  // tiefer Fall: rudern und strampeln
    const tt = this.rig.anim.time;
    const H = this.len * 0.985;
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      const lead = s === this.lead;
      // Oberschenkel nach vorn, Knie, Fuß (Grad): Abdrücken | oben | Landung
      const P = lead
        ? [mix(34, 58, run) * up + mix(52, 66, run) * mid + mix(16, 34, run) * dn, mix(58, 74, run) * up + mix(80, 82, run) * mid + 24 * dn, -22 * up - 14 * mid + 2 * dn]
        : [mix(-3, -20, run) * up + mix(34, -12, run) * mid + mix(9, -4, run) * dn, mix(8, 22, run) * up + mix(70, 66, run) * mid + mix(17, 34, run) * dn, -48 * up - 34 * mid - 6 * dn];
      const pedal = long * Math.sin(tt * 7 + (sg > 0 ? 0 : Math.PI));
      const t = (P[0] + 24 * pedal) * RAD;
      const k = (P[1] + 20 * long * (0.6 - 0.4 * pedal)) * RAD;
      const F = W[s];
      const z = this.l1 * Math.sin(t) + this.l2 * Math.sin(t - k);
      const y = Math.max(this.ank + 0.005, H - this.l1 * Math.cos(t) - this.l2 * Math.cos(t - k));
      F.p.lerp(_v.set(sg * mix(0.1, 0.07, run), y, z), air);
      F.pitch = mix(F.pitch, (P[0] - P[1] + P[2]) * RAD * 0.55 + P[2] * RAD * 0.35, air);
      F.toe *= 1 - air;
      F.yaw = mix(F.yaw, sg * 0.07, air);
    }
    const wave = long * Math.sin(tt * 9);
    A.forEach((v, i) => {
      const sg = i ? -1 : 1;
      const lead = (i ? 'R' : 'L') === this.lead;
      // stehend abgesprungen: beide Arme schwingen hoch; aus dem Lauf: gegengleich
      const x = mix(-1.35 * up - 0.75 * mid - 0.2 * dn, lead ? 0.5 * up + 0.3 * mid - 0.1 * dn : -0.95 * up - 0.75 * mid - 0.45 * dn, run) - 0.5 * long + 0.55 * wave * sg;
      const z = sg * (mix(0.4, 0.2, run) * up + mix(0.8, 0.45, run) * mid + mix(0.95, 0.75, run) * dn + 0.35 * long);
      const e = -1.45 * up - 1.25 * mid - 0.85 * dn;
      v[0] = mix(v[0], x, air);
      v[1] = mix(v[1], z, air);
      v[2] = mix(v[2], e, air);
      v[3] = mix(v[3], -sg * 0.25, air);
    });
    return mix(ux, 0.1 * up + mix(0.2, 0.14, run) * mid + 0.13 * dn, air);
  }

  flyY(y, air) { return mix(y, this.len * 0.985, air); }
}
const _v = new THREE.Vector3();
