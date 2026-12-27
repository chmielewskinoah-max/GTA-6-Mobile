import * as THREE from 'three';

// Überträgt die Haltung des Spielgerüsts auf die realistische Figur.
//
// Alle Bewegungen im Spiel (Laufen, Einsteigen, Waffen, Ski, Lifte, Hinfallen …) drehen weiterhin die
// wenigen Gelenke des alten Gerüsts. Hier bekommt die neue Figur daraus ihre Haltung: mit eigenen
// Proportionen, mehr Gelenken (Brust, Hals, Schlüsselbein, Fuß, Zehen) und Füßen, die da stehen,
// wo die alten standen. Das passiert automatisch vor jedem Zeichnen (updateMatrixWorld).

export const SCALE = 1.07;          // so groß wie die übrigen Leute in der Stadt (1,93 m)
const THIGH = new THREE.Vector3(0, -0.45, 0);   // Maße des Spielgerüsts
const SHIN = new THREE.Vector3(0, -0.5, 0);     // Knie bis Sohle
const DOWN = new THREE.Vector3(0, -1, 0);
const X = new THREE.Vector3(1, 0, 0);
const Y = new THREE.Vector3(0, 1, 0);
const Z = new THREE.Vector3(0, 0, 1);
const ID = new THREE.Quaternion();
const V = () => new THREE.Vector3();
const Q = () => new THREE.Quaternion();
const _a = V(), _b = V(), _c = V(), _d = V(), _n = V(), _p = V(), _s = V(), _e = V();
const _q = Q(), _q2 = Q(), _hip = Q(), _up = Q(), _hd = Q(), _bel = Q(), _nk = Q();
const _m = new THREE.Matrix4();
const _hw = Q(), _hl = Q(), _gp = V(), _fd = V();
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class FigRig {
  /** rig = Spielgerüst (instantiate), fig = Figur (geladen) */
  constructor(rig, fig) {
    this.rig = rig;
    this.fig = fig;
    this.level = 0.5;   // wie sehr sich der Fuß waagerecht hält (0 = starr am Schienbein, 1 = immer flach)
    this.point = 0;     // Fuß strecken (Schwimmen)
    this.spread = 0;    // Beine etwas auseinander (Ski)
    this.side = {};
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      this.side[s] = {
        sg, sh: Q(), el: Q(), th: Q(), kn: Q(), ft: Q(), hand: Q(), aSh: Q(), aEl: Q(),
        // Ansatzpunkte (Ski, Stöcke): hängen jetzt an der Wurzel und folgen der neuen Figur
        sole: (s === 'L' ? rig.legL : rig.legR).sole || new THREE.Group(),
        palm: (s === 'L' ? rig.armL : rig.armR).palm || new THREE.Group(),
      };
      rig.root.add(this.side[s].sole, this.side[s].palm);
    }
    this.measure();
    fig.onShape = () => this.measure();
    fig.scale.setScalar(SCALE);
    const self = this;
    const base = fig.updateMatrixWorld;
    fig.updateMatrixWorld = function update(force) {
      if (fig.ready && self.shown()) self.apply();
      base.call(this, force);
    };
  }

  shown() {
    for (let o = this.fig; o; o = o.parent) if (!o.visible) return false;
    return true;
  }

  /** Längen und Ruherichtungen aus den Gelenken der Figur */
  measure() {
    const f = this.fig;
    const at = (n) => f.joints[f.data.bones.indexOf(n)];
    this.at = at;
    for (const [s, S] of Object.entries(this.side)) {
      S.upperV = V().subVectors(at(`elbow${s}`), at(`shoulder${s}`));
      S.foreV = V().subVectors(at(`hand${s}`), at(`elbow${s}`));
      S.aSh.setFromUnitVectors(_a.copy(S.upperV).normalize(), DOWN);
      S.aEl.setFromUnitVectors(_a.copy(S.foreV).normalize(), DOWN);
      S.l1 = S.upperV.length();
      S.l2 = S.foreV.length();
      // Hand: Mitte des Griffs in der Faust (ab Handgelenk) und Achsen (a = kleiner Finger → Zeigefinger, f = zu den Knöcheln)
      const H = f.outfit.griff[s];
      S.gripV = V().fromArray(H.p);
      _a.fromArray(H.a); _b.fromArray(H.f);
      S.handInv = Q().setFromRotationMatrix(_m.makeBasis(_a, _b, _c.crossVectors(_a, _b))).invert();
      S.thighV = V().subVectors(at(`knee${s}`), at(`thigh${s}`));
      S.shinV = V().subVectors(at(`foot${s}`), at(`knee${s}`));
      S.hipV = V().subVectors(at(`thigh${s}`), at('hips'));
      const h = at(`foot${s}`).y + f.lift;
      S.heel = V().set(0, -h, -0.06);
      S.ball = V().set(at(`toe${s}`).x - at(`foot${s}`).x, -h, at(`toe${s}`).z - at(`foot${s}`).z + 0.02);
    }
  }

  apply() {
    const { rig, fig } = this;
    const B = fig.bone;
    const base = rig.base || ID;
    // ---- Körper: Hüfte, Bauch, Brust, Hals, Kopf
    _hip.copy(base).multiply(rig.hips.quaternion);
    _up.copy(_hip).multiply(rig.upper.quaternion);
    _hd.copy(_up).multiply(rig.head.quaternion);
    // das Becken geht ein Stück mit dem Oberkörper mit, der Bauch vermittelt
    const pel = _q2.copy(ID).slerp(rig.upper.quaternion, 0.12).premultiply(_hip);
    _bel.copy(pel).slerp(_up, 0.5);
    B.hips.quaternion.copy(pel);
    this.local(B.upper, pel, _bel);
    this.local(B.chest, _bel, _up);
    _nk.copy(_up).slerp(_hd, 0.45);
    this.local(B.neck, _up, _nk);
    this.local(B.head, _nk, _hd);

    // ---- Beine
    let low0 = 1e9;
    let low1 = 1e9;
    for (const s of ['L', 'R']) {
      const S = this.side[s];
      const leg = s === 'L' ? rig.legL : rig.legR;
      S.th.copy(_hip).multiply(leg.thigh.quaternion);
      if (this.spread) S.th.multiply(_q.setFromAxisAngle(Z, S.sg * this.spread));
      S.kn.copy(S.th).multiply(leg.knee.quaternion);
      // Fuß: Neigung gegenüber der Senkrechten des Körpers zum Teil ausgleichen
      _a.copy(Z).applyQuaternion(_q.copy(_hip).invert().multiply(S.kn));
      const tilt = Math.asin(clamp(-_a.y, -1, 1)); // + = Spitze nach unten
      const lift = clamp(-tilt * this.level, -0.9, 0.6) + this.point;
      S.ft.copy(S.kn).multiply(_q.setFromAxisAngle(X, lift));
      this.local(B[`thigh${s}`], pel, S.th);
      this.local(B[`knee${s}`], S.th, S.kn);
      this.local(B[`foot${s}`], S.kn, S.ft);
      // tiefster Punkt: altes Gerüst und neue Figur
      _a.copy(THIGH).applyQuaternion(S.th).add(_b.copy(SHIN).applyQuaternion(S.kn));
      low0 = Math.min(low0, _a.y);
      _a.copy(S.hipV).applyQuaternion(pel).add(_b.copy(S.thighV).applyQuaternion(S.th)).add(_b.copy(S.shinV).applyQuaternion(S.kn));
      S.ankle = (S.ankle || V()).copy(_a);
      low1 = Math.min(low1, _a.y + _b.copy(S.heel).applyQuaternion(S.ft).y, _a.y + _b.copy(S.ball).applyQuaternion(S.ft).y);
    }
    const hp = rig.hips.position;
    B.hips.position.set(hp.x / SCALE, (hp.y + low0) / SCALE - low1, hp.z / SCALE);

    // ---- Arme
    // Brustkorb-Ursprung in Wurzel-Koordinaten der Figur
    const at = this.at;
    const chest = _c.copy(B.hips.position)
      .add(_b.subVectors(at('upper'), at('hips')).applyQuaternion(pel))
      .add(_b.subVectors(at('chest'), at('upper')).applyQuaternion(_bel));
    for (const s of ['L', 'R']) {
      const S = this.side[s];
      const arm = s === 'L' ? rig.armL : rig.armR;
      S.sh.copy(_up).multiply(arm.shoulder.quaternion);
      S.el.copy(S.sh).multiply(arm.elbow.quaternion);
      const g = arm.grip;
      const w = g ? g.w : 0;
      // Schlüsselbein: hebt sich mit dem Arm und geht nach vorn mit
      _d.copy(DOWN).applyQuaternion(arm.shoulder.quaternion);
      const up = clamp(Math.acos(clamp(-_d.y, -1, 1)) - 0.5, 0, 2) * 0.24;
      const cl = _q.setFromAxisAngle(Z, S.sg * up * (0.4 + 0.6 * Math.abs(_d.x))).multiply(_q2.setFromAxisAngle(Y, -S.sg * clamp(_d.z, -0.4, 1) * 0.16));
      const clav = _e.subVectors(at(`shoulder${s}`), at(`clav${s}`)).applyQuaternion(cl).add(at(`clav${s}`)).sub(at('chest')).applyQuaternion(_up).add(chest);
      B[`clav${s}`].quaternion.copy(cl);
      const clW = S.clW = (S.clW || Q()).copy(_up).multiply(cl);
      S.sh.multiply(S.aSh);
      S.el.multiply(S.aEl);
      if (w > 0.001) this.reach(S, clav, g, w);
      this.local(B[`shoulder${s}`], clW, S.sh);
      this.local(B[`elbow${s}`], S.sh, S.el);
      const hand = B[`hand${s}`].quaternion;
      if (w > 0.001) hand.copy(S.hand);
      else hand.identity();
      // Griffmitte in der Faust als Ansatzpunkt
      _a.copy(S.upperV).applyQuaternion(S.sh).add(clav).add(_b.copy(S.foreV).applyQuaternion(S.el));
      _a.add(_b.copy(S.gripV).applyQuaternion(_hw.copy(S.el).multiply(hand)));
      S.palm.position.copy(_a).multiplyScalar(SCALE);
      S.palm.quaternion.copy(_q.copy(S.aEl).invert().premultiply(S.el));
      // Sohle als Ansatzpunkt
      S.sole.position.copy(S.ankle).add(B.hips.position).add(_b.set(0, S.heel.y, 0).applyQuaternion(S.ft)).multiplyScalar(SCALE);
      S.sole.quaternion.copy(S.kn);
    }
  }

  /**
   * Arm so beugen, dass die Faust den Griff umschließt. g.p = Griffpunkt, g.q = Lage der Hand dort
   * (Achsen wie oben), beides in Koordinaten des Oberkörpers.
   */
  reach(S, from, g, w) {
    const { rig } = this;
    _hw.copy(_up).multiply(g.q).multiply(S.handInv);
    // Handgelenk = Griffpunkt minus Weg vom Handgelenk zur Griffmitte
    const t = _a.copy(g.p).add(rig.upper.position).applyQuaternion(_up).add(rig.hips.position).divideScalar(SCALE).sub(_gp.copy(S.gripV).applyQuaternion(_hw));
    const d = _d.subVectors(t, from);
    const len = clamp(d.length(), 0.12, S.l1 + S.l2 - 0.004);
    _n.copy(d).normalize();
    const pole = _p.copy(g.pole).applyQuaternion(_up);
    pole.addScaledVector(_n, -pole.dot(_n)).normalize();
    const a = (S.l1 * S.l1 - S.l2 * S.l2 + len * len) / (2 * len);
    const h = Math.sqrt(Math.max(0, S.l1 * S.l1 - a * a));
    const elbow = _s.copy(from).addScaledVector(_n, a).addScaledVector(pole, h);
    // Oberarm: kürzeste Drehung von der jetzigen Richtung zum Ellbogen, Unterarm ebenso
    _b.copy(S.upperV).normalize().applyQuaternion(S.sh);
    _q.setFromUnitVectors(_b, _d.subVectors(elbow, from).normalize());
    _q2.copy(_q).multiply(S.sh);
    S.sh.slerp(_q2, w);
    _fd.copy(S.foreV).normalize();
    _b.copy(_fd).applyQuaternion(S.el);
    _d.copy(from).addScaledVector(_n, len).sub(elbow).normalize();
    _q.setFromUnitVectors(_b, _d);
    _q2.copy(_q).multiply(S.el);
    // Drehung der Hand: die Hälfte übernimmt der Unterarm (Elle und Speiche), den Rest das Handgelenk
    _hl.copy(_q2).invert().multiply(_hw);
    if (_hl.w < 0) _hl.set(-_hl.x, -_hl.y, -_hl.z, -_hl.w);
    const tw = 2 * Math.atan2(_hl.x * _fd.x + _hl.y * _fd.y + _hl.z * _fd.z, _hl.w);
    _q.setFromAxisAngle(_fd, tw * 0.55);
    _q2.multiply(_q);
    _hl.premultiply(_q.invert());
    const bend = 2 * Math.acos(clamp(_hl.w, -1, 1));
    if (bend > 1.35) _hl.slerp(ID, 1 - 1.35 / bend); // weiter knickt kein Handgelenk
    S.el.slerp(_q2, w);
    S.hand.identity().slerp(_hl, w);
  }

  local(bone, parentW, world) {
    bone.quaternion.copy(parentW).invert().multiply(world);
  }
}
