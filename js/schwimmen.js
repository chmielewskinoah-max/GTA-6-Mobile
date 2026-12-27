import * as THREE from 'three';

// Schwimmen der Spielfigur: Wassertreten (steht im Wasser), Brustschwimmen (normal) und Kraulen (Sprint).
//
// Alle drei Bewegungen sind Tabellen mit Stützstellen über einen Zug. Daraus wird je Bild eine Haltung
// gemischt: Hände als Punkte vor dem Oberkörper (die Arme rechnet der FigRig dazu aus), Beine als Winkel,
// der Körper als Neigung und Tiefe unter der Wasseroberfläche. Längen in Metern (für eine Armlänge von
// 0,6 m), Winkel in Rad. Die Tabellen gelten für den linken Arm bzw. das linke Bein, rechts gespiegelt.

const TAU = Math.PI * 2;
const ARM = 0.6;

// Hand: Stelle u · x zur Seite, y über der Schulterlinie (Richtung Kopf), z vor dem Körper (im Liegen: unten)
// · Fingerrichtung · Handfläche · Richtung des Ellbogens
const BRUST_HAND = [
  [0.0, 0.11, 0.77, 0.13, 0.0, 1, 0.05, 0.25, 0, 1, 0.95, 0, 0.2],
  [0.13, 0.4, 0.62, 0.25, 0.42, 0.88, 0.15, 0.6, -0.25, 0.7, 0.9, 0.2, -0.1],
  [0.25, 0.51, 0.28, 0.36, 0.12, 0.5, 0.82, -0.1, -0.9, 0.4, 0.9, 0.4, -0.2],
  [0.36, 0.25, 0.0, 0.33, -0.6, 0.45, 0.6, -0.55, -0.7, 0.0, 0.95, -0.1, -0.25],
  [0.46, 0.09, 0.04, 0.27, -0.25, 0.95, 0.2, -0.6, 0.1, 0.6, 0.75, -0.65, 0.05],
  [0.57, 0.08, 0.4, 0.21, 0, 1, 0.05, -0.1, 0, 1, 0.75, -0.5, 0.35],
  [0.7, 0.09, 0.76, 0.13, 0, 1, 0, 0.1, 0, 1, 0.95, -0.1, 0.25],
];
// Bein: Hüfte beugen, abspreizen, nach außen drehen, Knie, Fuß strecken, Fuß nach außen
const BRUST_BEIN = [
  [0.0, 0.0, 0.05, 0, 0.08, 0.85, 0],
  [0.3, 0.06, 0.07, 0.02, 0.2, 0.7, 0],
  [0.44, 0.5, 0.34, 0.2, 1.5, 0.0, 0.25],
  [0.54, 0.72, 0.5, 0.42, 2.05, -0.35, 0.6],
  [0.62, 0.4, 0.62, 0.32, 1.1, -0.3, 0.7],
  [0.7, 0.08, 0.34, 0.1, 0.3, 0.35, 0.25],
  [0.78, -0.03, 0.06, 0, 0.05, 0.85, 0],
];
// Körper: Neigung, Tiefe der Hüfte, Brust (− = ins Hohlkreuz), Kopf (− = in den Nacken), Tempo
const BRUST_KOERPER = [
  [0.0, 1.45, 0.08, -0.08, -0.6, 0.95],
  [0.18, 1.35, 0.1, -0.12, -0.78, 0.86],
  [0.36, 1.07, 0.18, -0.24, -0.78, 1.12],
  [0.48, 1.06, 0.19, -0.2, -0.7, 0.84],
  [0.62, 1.33, 0.13, -0.02, -0.48, 0.8],
  [0.74, 1.45, 0.08, -0.02, -0.4, 1.3],
  [0.88, 1.47, 0.07, -0.05, -0.48, 1.16],
];
const KRAUL_HAND = [
  [0.0, 0.17, 0.62, 0.0, 0, 0.95, 0.3, 0, -0.3, 0.95, 0.7, 0.15, -0.7],
  [0.12, 0.17, 0.8, 0.07, 0, 1, 0.1, 0, -0.1, 1, 0.8, 0, -0.6],
  [0.26, 0.21, 0.58, 0.31, 0, 0.5, 0.86, 0, -0.86, 0.5, 0.75, 0.35, -0.55],
  [0.38, 0.15, 0.12, 0.43, -0.3, 0.1, 0.95, 0, -1, 0.1, 0.95, 0.2, -0.3],
  [0.5, 0.18, -0.26, 0.34, 0, -0.25, 0.95, 0, -0.95, -0.25, 0.85, -0.1, -0.5],
  [0.59, 0.28, -0.5, 0.1, 0.05, -0.85, 0.5, -0.8, -0.45, -0.2, 0.5, 0, -0.85],
  [0.67, 0.34, -0.36, -0.03, 0.1, -0.9, 0.3, -1, -0.1, 0, 0.45, 0.1, -0.9],
  [0.79, 0.41, 0.04, 0.0, 0.05, 0.25, 0.95, -0.3, -0.95, 0.25, 0.5, -0.05, -0.95],
  [0.9, 0.3, 0.38, -0.02, 0, 0.75, 0.65, 0, -0.55, 0.8, 0.6, 0.1, -0.8],
];

const mix = (a, b, t) => a + (b - a) * t;
const damp = (c, t, rate, dt) => c + (t - c) * (1 - Math.exp(-rate * dt));

/** Glatte, geschlossene Kurve durch alle Zeilen einer Tabelle */
function loop(T, u, out) {
  const n = T.length;
  u -= Math.floor(u);
  let i = n - 1;
  while (i > 0 && u < T[i][0]) i--;
  const row = (k) => T[(k + n) % n];
  const at = (k) => row(k)[0] + Math.floor(k / n);
  const h = at(i + 1) - at(i);
  const s = (u - at(i)) / h;
  const s2 = s * s;
  const s3 = s2 * s;
  const h0 = h / (at(i + 1) - at(i - 1));
  const h1 = h / (at(i + 2) - at(i));
  const [a, b, c, d] = [row(i - 1), row(i), row(i + 1), row(i + 2)];
  for (let j = 1; j < b.length; j++) {
    out[j - 1] = (2 * s3 - 3 * s2 + 1) * b[j] + (s3 - 2 * s2 + s) * h0 * (c[j] - a[j]) + (3 * s2 - 2 * s3) * c[j] + (s3 - s2) * h1 * (d[j] - b[j]);
  }
  return out;
}

const _f = new THREE.Vector3();
const _n = new THREE.Vector3();
const _a = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);

export class Schwimmen {
  constructor(rig, figRig) {
    this.rig = rig;
    this.figRig = figRig;
    for (const arm of [rig.armL, rig.armR]) {
      arm.zug = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pole: new THREE.Vector3(1, 0, 0), w: 0 };
    }
    // Vorgabe für den FigRig: Hüfte fest, Füße strecken und nach außen drehen
    this.M = rig.schwimm = { fest: 0, L: { streck: 0, aus: 0 }, R: { streck: 0, aus: 0 } };
    this.on = false;
    this.lie = 0;       // 0 = aufrecht, 1 = gestreckt
    this.crawl = 0;     // 0 = Brust, 1 = Kraulen
    this.uB = 0.5;
    this.uK = 0;
    this.t = 0;
    this.e = 0;         // Übergang aus der vorigen Haltung
    this.turn = 0;
    this.splash = null; // (Seite, nach vorn, Stärke): Hand taucht ein, Füße schlagen
    this.H = [new Array(12), new Array(12), new Array(12)];
    this.B = [new Array(6), new Array(6), new Array(6)];
    this.K = new Array(5);
  }

  /** Wie stark der Zug gerade schiebt (Mittel etwa 1) */
  tempo() {
    loop(BRUST_KOERPER, this.uB, this.K);
    return mix(this.K[4], 0.98 + 0.06 * Math.cos(2 * TAU * (this.uK - 0.42)), this.crawl);
  }

  start() {
    if (this.on) return;
    this.on = true;
    this.lie = 0;
    this.crawl = 0;
    this.e = 0;
    this.uB = 0.5;
    if (this.rig.walk) this.rig.walk.on = false;
  }

  stop() {
    if (!this.on) return;
    this.on = false;
    const { rig, M } = this;
    rig.root.position.set(0, 0, 0);
    rig.root.rotation.set(0, 0, 0);
    rig.head.rotation.x = 0;
    rig.upper.rotation.z = 0;
    for (const l of [rig.legL, rig.legR]) l.thigh.rotation.y = 0;
    for (const F of [M.L, M.R]) F.streck = F.aus = 0;
  }

  /** Nach dem Schwimmen: Arme gehen weich in die neue Haltung über */
  fade(dt) {
    const { armL, armR } = this.rig;
    if (this.on || !armL.zug.w) return;
    armL.zug.w = armR.zug.w = Math.max(0, armL.zug.w - dt / 0.22);
    this.M.fest = armL.zug.w;
  }

  /**
   * @param mag   Eingabe 0…1 · fast = Kraulen · turn = Drehgeschwindigkeit
   * @param tief  Höhe der Wasseroberfläche über dem Fußpunkt der Figur (deren Lage bleibt Sache des Spielers)
   */
  update(dt, mag, fast, turn, tief) {
    const { rig, figRig } = this;
    this.t += dt;
    rig.anim.time += dt;
    this.e = Math.min(1, this.e + dt / 0.45);
    const go = mag > 0.1;
    if (go && this.lie < 0.08) { this.uB = 0.5; this.uK = 0.02; }   // Start: anziehen und abstoßen
    this.lie = damp(this.lie, go ? 1 : 0, go ? 3.6 : 2.8, dt);
    this.crawl = damp(this.crawl, go && fast ? 1 : 0, 4, dt);
    this.turn = damp(this.turn, turn, 5, dt);
    const lie = this.lie * this.lie * (3 - 2 * this.lie);
    const kr = this.crawl * this.crawl * (3 - 2 * this.crawl);
    const uB0 = this.uB;
    const uK0 = this.uK;
    this.uB += (dt / 1.32) * mix(0.75, 1, mag);
    this.uK += dt / 1.12;

    const wT = 1 - lie;
    const wB = lie * (1 - kr);
    const wK = lie * kr;
    const t = this.t;
    const S = figRig.side.L;
    const k = ((S.l1 + S.l2) * figRig.scale) / ARM;
    const sh = figRig.at('shoulderL');
    const y0 = (sh.y + (figRig.fig.lift || 0)) * figRig.scale - 0.95;
    const z0 = sh.z * figRig.scale;
    const x0 = sh.x * figRig.scale - 0.19;   // breitere Schultern: Hände etwas weiter außen

    const r = this.e >= 1 ? 1 : Math.max(this.e * this.e, 1 - Math.exp(-9 * dt));
    // ---- Hände
    [[rig.armL, 1, 0], [rig.armR, -1, 0.5]].forEach(([arm, sg, off]) => {
      const [T, B, K] = this.H;
      const w = (t * TAU) / 1.7;
      const cs = Math.cos(w);
      const sn = Math.sin(w);
      // Wassertreten: Hände schieben flach nach außen und innen, die Fläche immer etwas zur Bewegung gekippt
      T[0] = 0.4 + 0.15 * sn; T[1] = -0.33 + 0.025 * Math.cos(2 * w); T[2] = 0.33 - 0.05 * sn;
      T[3] = 0.2 + 0.3 * sn; T[4] = 0.12; T[5] = 0.9;
      T[6] = 0.42 * cs; T[7] = -0.9; T[8] = 0.12;
      T[9] = 0.75; T[10] = -0.65; T[11] = -0.35;
      loop(BRUST_HAND, this.uB, B);
      loop(KRAUL_HAND, this.uK + off, K);
      const v = (i) => T[i] * wT + B[i] * wB + K[i] * wK;
      const G = arm.zug;
      G.p.set(sg * (v(0) * k + x0), y0 + v(1) * k, z0 + v(2) * k);
      _f.set(sg * v(3), v(4), v(5)).normalize();
      _n.set(sg * v(6), v(7), v(8));
      _n.addScaledVector(_f, -_n.dot(_f)).normalize();
      if (sg > 0) _n.negate();
      _a.crossVectors(_f, _n);
      G.q.setFromRotationMatrix(_m.makeBasis(_a, _f, _n));
      G.pole.set(sg * v(9), v(10), v(11)).normalize();
      G.w = Math.max(G.w, this.e * this.e * (3 - 2 * this.e));
      // Oberarm des Spielgerüsts zeigt grob mit: Danach hebt sich das Schlüsselbein, und andere Bewegungen gehen von hier weiter
      _n.set(sg * v(0), v(1), v(2)).normalize();
      _q.setFromUnitVectors(DOWN, _n);
      arm.shoulder.quaternion.slerp(_q, r);
      arm.elbow.rotation.set(mix(arm.elbow.rotation.x, -0.5, r), 0, 0);
    });

    // ---- Beine
    [[rig.legL, 1, this.M.L], [rig.legR, -1, this.M.R]].forEach(([leg, sg, F]) => {
      const [T, B, K] = this.B;
      // Wassertreten: Unterschenkel kreisen gegengleich
      const w = (t * TAU) / 1.25 + (sg > 0 ? 0 : Math.PI);
      T[0] = 0.72 + 0.16 * Math.sin(w); T[1] = 0.32 + 0.05 * Math.cos(w); T[2] = 0.12 + 0.3 * Math.sin(w + 0.6);
      T[3] = 1.05 + 0.42 * Math.cos(w); T[4] = 0.25 + 0.2 * Math.sin(w); T[5] = 0.2;
      loop(BRUST_BEIN, this.uB, B);
      // Kraulen: sechs Schläge je Zug, das Knie kommt der Hüfte nach
      const q = 3 * TAU * this.uK + (sg > 0 ? 0 : Math.PI);
      K[0] = 0.04 + 0.13 * Math.sin(q); K[1] = 0.035; K[2] = -0.05;
      K[3] = 0.17 + 0.15 * Math.cos(q + 0.35); K[4] = 0.92 + 0.14 * Math.cos(q + 1.2); K[5] = -0.06;
      const v = (i) => T[i] * wT + B[i] * wB + K[i] * wK;
      const R = leg.thigh.rotation;
      R.set(mix(R.x, -v(0), r), mix(R.y, sg * v(2), r), mix(R.z, sg * v(1), r));
      leg.knee.rotation.x = mix(leg.knee.rotation.x, v(3), r);
      F.streck = mix(F.streck, v(4), r);
      F.aus = mix(F.aus, sg * v(5), r);
    });

    // ---- Körper
    loop(BRUST_KOERPER, this.uB, this.K);
    const [bTh, bD, bUp, bHd] = this.K;
    const bob = Math.sin((t * TAU) / 1.7 + 0.8);
    const u = this.uK;
    const roll = 0.52 * Math.cos(TAU * (u - 0.8)) * wK;      // + = linke Schulter aus dem Wasser
    // jeder zweite Zug: zur linken Seite atmen
    const br = Math.max(0, Math.cos(TAU * (u - 0.76))) ** 1.5 * (Math.floor(u + 0.26) % 2 ? 1 : 0) * wK;
    const th = 0.13 * wT + bTh * wB + 1.47 * wK;
    const depth = (0.65 - 0.028 * bob) * wT + bD * wB + 0.09 * wK;
    const root = rig.root;
    root.rotation.set(mix(root.rotation.x, th, r), roll * 0.72, 0);
    const c = Math.cos(root.rotation.x);
    const s = Math.sin(root.rotation.x);
    // Hüfte an der gewünschten Tiefe über dem Fußpunkt der Figur
    root.position.set(0, mix(root.position.y, tief - depth - 0.95 * c, r), -0.95 * s + 0.1 * lie);
    const set = (o, x, y, z) => o.rotation.set(mix(o.rotation.x, x, r), mix(o.rotation.y, y, r), mix(o.rotation.z, z, r));
    const bend = Math.max(-0.3, Math.min(0.3, this.turn * 0.12)) * lie;
    set(rig.upper, 0.05 * wT + bUp * wB - 0.07 * wK, roll * 0.45, -bend);
    set(rig.head, (-0.08 + 0.02 * bob) * wT + bHd * wB - 0.3 * wK * (1 - br * 0.7), -roll * 1.1 * (1 - br) + br * 0.72, -bend * 0.6);
    rig.hips.position.y = damp(rig.hips.position.y, 0.95, 12, dt);
    rig.hips.rotation.set(0, 0, 0);
    this.M.fest = mix(this.M.fest, 1, r);

    // ---- Wasser spritzt: Hand taucht ein, Füße schlagen, Beinschlag beim Brustschwimmen
    if (this.splash && go) {
      const at = (a, b, x) => Math.floor(b - x) > Math.floor(a - x);
      if (wK > 0.6) {
        if (at(uK0, this.uK, 0.98)) this.splash(0.2, 1.05, 0.9);
        if (at(uK0, this.uK, 0.48)) this.splash(-0.2, 1.05, 0.9);
        if (at(uK0 * 3, this.uK * 3, 0.5)) this.splash(0.06, -0.9, 0.7);
      } else if (wB > 0.6 && at(uB0, this.uB, 0.3)) { this.splash(0.4, 0.55, 0.3); this.splash(-0.4, 0.55, 0.3); }
      else if (wB > 0.6 && at(uB0, this.uB, 0.68)) this.splash(0, -0.95, 0.6);
    }
  }
}
