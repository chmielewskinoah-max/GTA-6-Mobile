import * as THREE from 'three';
import { SPEISEN } from './speisen.js';
import { roomFill } from './character.js';

// Etwas nehmen, essen und trinken – mit den Händen der Figur, an jeder Theke, am Kühlschrank, an den Buden.
//
// Ablauf: zur Theke drehen und danach greifen (dabei steht man kurz) → essen oder trinken, Bissen für Bissen (dabei
// kann man schon weitergehen) → weg damit. Die Hände führt figrig.js (arm.grip); hier stehen nur die Ziele, in
// Koordinaten des Oberkörpers: x = links, y = über der Hüfte, z = vorn.

const NEHMEN = 0.95; const ZUGRIFF = 0.5;              // Sekunden; bei ZUGRIFF liegt es in der Hand
const RUHE = 0.75; const HIN = 0.4; const DORT = 0.42; const WEG = 0.45; // je Bissen
const ENDE = 0.5;
const ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const X = V(1, 0, 0);
const MUND0 = V(0, 0.67, 0.15);                        // ohne Figur (Ersatzfigur)
const POL = { L: V(0.6, -0.75, -0.2).normalize(), R: V(-0.6, -0.75, -0.2).normalize() };
const _m = new THREE.Matrix4(); const _x = V(0, 0, 0); const _q = new THREE.Quaternion(); const _q2 = new THREE.Quaternion(); const _v = V(0, 0, 0); const _w = V(0, 0, 0); const _mund = V(0, 0, 0); const _p = V(0, 0, 0); const _s = V(0, 0, 0); const _h = V(0, 0, 0); const _hq = new THREE.Quaternion();
/** Lage der Hand: a = kleiner Finger → Zeigefinger, f = Handgelenk → Knöchel */
export const handLage = (a, f, out = new THREE.Quaternion()) => { a = a.clone().normalize(); f = f.clone().addScaledVector(a, -f.dot(a)).normalize(); return out.setFromRotationMatrix(_m.makeBasis(a, f, _x.crossVectors(a, f))); };
const FAUST = { R: handLage(V(0, 1, 0.05), V(0.5, 0, 0.87)), L: handLage(V(0, 1, 0.05), V(-0.5, 0, 0.87)) };       // um etwas Senkrechtes
const SEITE = { R: handLage(V(0.1, 0.25, -1), V(0.35, 0.9, 0.2)), L: handLage(V(-0.1, 0.25, -1), V(-0.35, 0.9, 0.2)) }; // links und rechts am Brötchen
const FLACH = { R: handLage(V(0.35, 0.05, 1), V(1, 0.3, -0.3)), L: handLage(V(-0.35, -0.05, -1).negate(), V(-1, 0.25, 0.25)) }; // Handfläche nach oben

export class Essen {
  constructor({ player, scene, warm }) {
    this.player = player; this.A = null; this.sound = null; this.guns = null; this.versatz = V(0, 0, 0);
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide });
    this.mat.onBeforeCompile = (sh) => { sh.uniforms.uRoom = roomFill; sh.fragmentShader = `uniform float uRoom;\n${sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uRoom * vec3(1.0, 0.94, 0.84);')}`; };
    this.mat.customProgramCacheKey = () => 'speise'; warm?.(this.mat);
    const U = player.rig.upper; const mesh = () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); m.visible = false; m.castShadow = true; m.userData.roomKeep = true; U.add(m); return m; };
    this.ding = mesh(); this.zwei = mesh(); this.happen = mesh(); this.geos = new Map(); this.szene = scene;
  }

  get active() { return !!this.A; }

  get speisen() { return SPEISEN; }

  /** Beim Zugreifen steht man */
  get fest() { return !!this.A && (this.A.t < 0 || (this.A.t < NEHMEN * 0.9 && !this.A.frei)); }

  geo(name, k, fn) { const key = `${name}:${k}`; let g = this.geos.get(key); if (!g) this.geos.set(key, (g = fn(k))); return g; }

  /**
   * art aus SPEISEN. zu: Punkt der Theke {x, z} (dorthin dreht sich die Figur); von: Stelle in der Welt, an der es steht;
   * szene: { dauer, update(t, dt) } führt die Hände vorher selbst (Kühlschrank, Kaffeemaschine), danach liegt es in der Hand; satt(): nach dem ersten Bissen; fertig(): alles aufgegessen oder abgebrochen
   */
  start(art, { zu = null, von = null, szene = null, satt = null, fertig = null } = {}) {
    if (this.A) return false;
    const S = SPEISEN[art]; if (!S) return false; const P = this.player; const g = this.guns?.arsenal;
    this.A = { art, S, t: szene ? -szene.dauer : 0, n: -1, satt, fertig, von, szene, alt: {}, frei: !!szene, blick: zu ? Math.atan2(zu.x - P.position.x, zu.z - P.position.z) : null, waffe: g?.current?.id || null, w: 0 };
    if (this.A.waffe) g.select(null);
    this.ding.geometry = this.geo(art, 0, S.stufe); if (S.besteck) this.zwei.geometry = this.geo(art, 'b', S.besteck); if (S.bissen) this.happen.geometry = this.geo(art, 'h', S.bissen);
    return true;
  }

  griffe() { this.sound?.('nehmen'); }

  /** Wo ist der Mund? (Kopf der Figur vom letzten Bild, in Koordinaten des Oberkörpers) */
  mund(out) {
    const f = this.player.fig; const b = f?.ready && f.bone?.head; if (!b) return out.copy(MUND0);
    out.set(0, -0.045, 0.112).applyMatrix4(b.matrixWorld); this.player.rig.upper.worldToLocal(out);
    return out.distanceTo(MUND0) > 0.3 ? out.copy(MUND0) : out;
  }

  /** Haltung für die Szenen: wo das Ding vor der Brust ist (D), welche Hand es hält und wo sie daran liegt */
  halt(art) {
    const S = SPEISEN[art]; const f = S.form;
    if (f === 'eine') return { s: 'R', D: V(-0.05, 0.36, 0.36), an: V(0, -0.022, 0.05), q: FLACH.R, faust: 0.2 };
    if (f === 'biss') return { s: 'R', D: V(-0.01, 0.37, 0.31), an: V(-S.breit, 0, S.hinten || 0.012), q: SEITE.R, faust: 0.5 };
    if (f === 'gabel' || f === 'greif') return { s: 'L', D: V(0.07, 0.38, 0.31), an: V(0, 0, 0), q: FAUST.L, faust: 0.6 };
    return { s: 'R', D: V(-0.13, 0.35, 0.32), an: V(0, 0, 0), q: FAUST.R, faust: 0.72 };
  }

  hand(s, p, q, w, faust) {
    const A = this.A; const alt = A?.alt[s];
    if (A && A.t < 0) { (A.alt[s] ||= { p: V(0, 0, 0), q: new THREE.Quaternion(), w: 0 }).p.copy(p); A.alt[s].q.copy(q); A.alt[s].w = w; } else if (alt && A.naht < 0.4) { // von der Szene weich übernehmen
      const n = 1 - ss(A.naht / 0.4); this.versatz.copy(p); p = _h.lerpVectors(p, alt.p, n); q = _hq.copy(q).slerp(alt.q, n); w += (alt.w - w) * n; if (s === A.haelt) this.ding.position.add(p).sub(this.versatz);
    }
    const arm = this.player.rig[`arm${s}`]; const G = arm.grip || (arm.grip = { p: V(0, 0, 0), q: new THREE.Quaternion(), pole: null, w: 0 });
    G.p.copy(p); G.q.copy(q); G.pole = POL[s]; G.w = w; G.faust = faust;
    if (!this.player.fig) { arm.shoulder.rotation.x += (-1.1 - arm.shoulder.rotation.x) * w; arm.elbow.rotation.x += (-1.3 - arm.elbow.rotation.x) * w; }
  }

  /** nach der Laufanimation und den Waffen aufrufen */
  update(dt, zuFuss = true) {
    const A = this.A; if (!A) return; const P = this.player; const { S } = A;
    if (!zuFuss || P.swimming || P.ladder || P.hoch) return this.abbruch();
    const vorher = A.t; A.t += dt; const { rig } = P;
    if (A.szene) {
      if (A.t < 0) { rig.upper.updateWorldMatrix(true, false); A.szene.update(A.t + A.szene.dauer, dt); return undefined; }
      if (vorher < 0) { A.t = ZUGRIFF; A.naht = 0; A.haelt = this.halt(A.art).s; A.hat = true; } else A.naht += dt;
    }
    const { t } = A;
    if (A.blick !== null && t < NEHMEN * 0.9) { // zur Theke drehen
      const d = A.blick - P.heading; P.heading += Math.atan2(Math.sin(d), Math.cos(d)) * (1 - Math.exp(-9 * dt)); P.object.rotation.y = P.heading;
    }
    const takt = RUHE + HIN + DORT + WEG; const lang = NEHMEN + S.n * takt; const beide = S.form !== 'trink' && S.form !== 'halm' && S.form !== 'leck' && S.form !== 'eine';
    if (t >= lang + ENDE) return this.abbruch(true);
    // wie weit am Mund (0 … 1), welcher Bissen
    let m = 0; let k = 0;
    if (t >= NEHMEN && t < lang) { const u = (t - NEHMEN) % takt; k = Math.floor((t - NEHMEN) / takt); m = u < RUHE ? 0 : u < RUHE + HIN ? ss((u - RUHE) / HIN) : u < RUHE + HIN + DORT ? 1 : 1 - ss((u - RUHE - HIN - DORT) / WEG); if (u > RUHE + HIN + DORT * 0.55 && A.n < k) this.biss(k); A.u = u; }
    const ziel = this.mund(_mund);
    const aus = ss((t - lang) / ENDE); const da = t >= ZUGRIFF && aus < 0.55;
    // ---- Greifen: Hand zur Theke, dann vor die Brust
    const hin = A.frei ? 0 : t < ZUGRIFF ? 1 : 1 - ss((t - ZUGRIFF) / (NEHMEN - ZUGRIFF)); const w = (A.frei ? ss((t - ZUGRIFF) / 0.2 + 0.3) : ss(t / (ZUGRIFF * 0.85))) * (1 - ss(aus * 1.4 - 0.4));
    if (A.von) { _v.set(A.von.x, A.von.y, A.von.z); rig.upper.worldToLocal(_v); _w.set(-0.19, 0.5, 0); _v.sub(_w); if (_v.length() > 0.62) _v.setLength(0.62); _v.add(_w); } else _v.set(-0.06, 0.16, 0.56);
    const theke = _w.copy(_v);
    const kipp = S.form === 'trink' ? 0.35 + 0.22 * Math.min(k, 3) : 0; // Becher: je leerer, desto weiter kippen
    this.ding.visible = da; this.zwei.visible = da && !!S.besteck; this.happen.visible = false;
    const D = this.ding.position; const Q = this.ding.quaternion.identity(); const senk = (s) => _s.set(s * 0.24, -0.06, 0.12); // am Ende: Hand sinkt neben den Körper
    if (S.form === 'trink' || S.form === 'halm' || S.form === 'leck') {
      const w0 = S.form === 'trink' ? kipp * m : S.form === 'leck' ? 0.28 * m : 0.05 * m; Q.setFromAxisAngle(X, -w0);
      if (S.form === 'halm') _v.set(0, S.hoch, -S.vor); else _v.set(0, S.hoch, -S.vor); _v.applyQuaternion(Q); const am = D.copy(ziel).sub(_v); if (S.form === 'trink') am.y -= 0.004; if (S.form === 'leck') am.z += 0.012;
      _v.set(-0.13, 0.35, 0.32).lerp(am, m); if (m > 0 && m < 1) _v.z += 0.03 * Math.sin(Math.PI * m); D.copy(_v).lerp(theke, hin).lerp(senk(-1), aus);
      this.hand('R', D, _q.copy(Q).multiply(FAUST.R), w, da ? 0.72 : 0.25);
    } else if (S.form === 'eine') {
      Q.setFromAxisAngle(X, -0.12 * m); _v.set(-0.05, 0.36, 0.36).lerp(_p.set(ziel.x, ziel.y - 0.004, ziel.z + S.vor - 0.022 * k * 0), m); D.copy(_v).lerp(theke, hin).lerp(senk(-1), aus);
      _p.copy(D); _p.y -= 0.022; _p.z += 0.05; this.hand('R', _p, _q.copy(Q).multiply(FLACH.R), w, 0.2);
    } else if (S.form === 'biss') {
      const nach = [0, 0.012, 0.03, 0.055][Math.min(k, 3)] || 0; // mit jedem Bissen rückt das Stück näher
      _v.set(-0.01, 0.37, 0.31).lerp(_p.set(ziel.x, ziel.y - 0.002, ziel.z + S.vor - nach), m); D.copy(_v).lerp(theke, hin).lerp(senk(-1), aus); Q.setFromAxisAngle(X, 0.12 * (1 - m));
      const h = S.hinten || 0.012; const wl = w * (1 - hin) * (1 - ss(aus * 2));
      _p.set(-S.breit, 0, h).applyQuaternion(Q).add(D); this.hand('R', _p, _q.copy(Q).multiply(SEITE.R), w, 0.5); _p.set(S.breit, 0, h).applyQuaternion(Q).add(D); this.hand('L', _p, _q.copy(Q).multiply(SEITE.L), wl, 0.5);
    } else { // links das Gefäß, rechts Gabel, Löffel oder Finger
      _v.set(0.07, 0.38, 0.31); const vl = _w.set(Math.max(0.02, theke.x), theke.y, theke.z); D.copy(_v).lerp(vl, hin).lerp(senk(1), aus); D.y += 0.035 * m;
      const hoch = S.form === 'greif' || S.becher; _p.copy(D); if (!hoch) { _p.y -= 0.024; _p.x += 0.045; } this.hand('L', _p, hoch ? FAUST.L : FLACH.L, w, hoch ? 0.6 : 0.15);
      // Spitze: aus dem Gefäß zum Mund
      const u = A.u || 0; const tief = t >= NEHMEN && t < lang && u < RUHE ? Math.sin(Math.PI * ss(u / RUHE)) : 0; _v.copy(D); _v.y += S.rand + 0.045 - 0.05 * tief; _v.x -= 0.008; _v.z += 0.004;
      const sp = _v.lerp(ziel, m); const len = S.besteck ? 0.098 : 0.03; const a = _w.set(0.55 - 0.12 * m, -0.72 * (1 - m) + 0.12 * m, 0.12 - 0.9 * m).normalize();
      _p.copy(sp).addScaledVector(a, -len).lerp(senk(-1), Math.max(aus, 0)); const wr = w * (1 - hin);
      handLage(a, _x.set(0.3, 0.62 - 0.2 * m, 0.7 - 0.2 * m).clone(), _q); this.hand('R', _p, _q, wr, S.besteck ? 0.85 : 0.6);
      if (S.besteck) { this.zwei.position.copy(_p); this.zwei.quaternion.copy(_q2.setFromUnitVectors(_x.set(0, 1, 0), a)); this.zwei.visible = da && wr > 0.6; }
      const hat = m > 0 && A.n < k && t < lang; this.happen.visible = da && hat; this.happen.position.copy(sp); this.happen.quaternion.copy(_q2.setFromUnitVectors(_x.set(0, 1, 0), a));
    }
    // Kopf und Oberkörper gehen etwas mit
    const nick = S.form === 'trink' ? -0.2 - 0.05 * Math.min(k, 3) : S.form === 'gabel' ? 0.16 : 0.06; A.kopf = m * nick + (t < NEHMEN && !A.frei ? 0.22 * ss(t / 0.3) * hin : 0) + (m === 0 && t < lang && t > NEHMEN && A.u < RUHE ? 0.035 * Math.sin(A.u * 17) * (A.n >= 0 && S.form !== 'trink' && S.form !== 'halm' ? 1 : 0) : 0);
    rig.head.rotation.x = A.kopf * (1 - aus); rig.upper.rotation.x += 0.14 * ss(t / 0.35) * hin * (A.frei ? 0 : 1);
    if (t >= ZUGRIFF && !A.hat) { A.hat = true; if (!A.frei) this.griffe(); }
  }

  /** Ein Bissen oder Schluck */
  biss(k) {
    const A = this.A; const { S } = A; A.n = k; const letzte = k >= S.n - 1;
    const g = letzte && ['biss', 'eine', 'leck'].includes(S.form) ? null : this.geo(A.art, Math.min(k + 1, S.n), S.stufe); if (g) this.ding.geometry = g; else { this.ding.geometry = this.geo(A.art, S.n, S.stufe); }
    this.sound?.(S.form === 'trink' || S.form === 'halm' ? 'schluck' : S.form === 'leck' ? 'schleck' : 'biss');
    if (k === 0) { this.player.happy(5); A.satt?.(); }
  }

  abbruch(fertig = false) {
    const A = this.A; if (!A) return; this.A = null; const { rig } = this.player;
    for (const m of [this.ding, this.zwei, this.happen]) m.visible = false;
    for (const a of [rig.armL, rig.armR]) if (a.grip) { a.grip.w = 0; a.grip.faust = null; }
    rig.head.rotation.x = 0; if (A.waffe && fertig) this.guns?.arsenal.select(A.waffe); A.fertig?.(fertig);
  }
}
