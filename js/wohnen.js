import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { paint } from './geom.js';
import { handLage } from './essen.js';
import { LIED, TAKT } from './lied.js';

// Bewegliches und Benutzbares in der Wohnung (js/apartment.js): Kühlschrank mit zwei Türen, Kaffeemaschine, Sofa und
// Sessel zum Hinsetzen, Flügel mit echten Tasten, Computerplatz mit Drehstuhl.
//
// Zahlen in Raumkoordinaten der Wohnung (x nach Osten, z nach Süden, y über dem Boden).

const ss = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const _v = V(); const _d = V(); const _p = V(); const _a = V(); const _f = V(); const _q = new THREE.Quaternion(); const _q2 = new THREE.Quaternion();
const dreh = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
const kiste = (sx, sy, sz, c, x, y, z, r = 0) => paint(r ? new RoundedBoxGeometry(sx, sy, sz, 2, r) : new THREE.BoxGeometry(sx, sy, sz), c).translate(x, y, z);
const rohr = (r0, r1, h, c, x, y, z, seg = 14) => paint(new THREE.CylinderGeometry(r1, r0, h, seg), c).translate(x, y, z);

// ---------------------------------------------------------------- Küche

const KS = { x: -2.45, z0: 5.265, b: 0.86, y0: 0.02, y1: 2.07 }; // Kühlschrank: Mitte, Vorderkante des Schranks
const TUER = 0.055; const FACH = { x: -2.5, y: 1.23, z: 5.44 };  // hier steht, was man herausnimmt
const VORRAT = [['pizza', 'Kalte Pizza von gestern'], ['saft', 'Orangensaft'], ['sandwich', 'Sandwich'], ['joghurt', 'Joghurt mit Beeren']];
const KAFFEE = { x: -3.7, y: 1.063, z: 5.47, knopf: V(-3.62, 1.342, 5.455) };

export class Kueche {
  /** M = Materialien des Raums, gruppe = Gruppe an der Raumecke, essen = js/essen.js */
  constructor({ M, gruppe, essen, player, ort }) {
    Object.assign(this, { essen, player, ort, wahl: (Math.random() * 4) | 0 });
    const zu = (l, mat, wo) => { const m = new THREE.Mesh(mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))), mat); m.castShadow = m.receiveShadow = true; wo.add(m); return m; };
    // Türblätter: Angel außen, Griff innen
    this.tuer = [-1, 1].map((s) => { // −1 = rechte Hand (Figur schaut nach Süden)
      const g = new THREE.Group(); g.position.set(KS.x + s * KS.b / 2, 0, KS.z0 - 0.005); gruppe.add(g); const w = KS.b / 2 - 0.004; const m = -s * w / 2; const h = KS.y1 - KS.y0; const ym = (KS.y0 + KS.y1) / 2;
      zu([kiste(w, h, TUER, '#b9bfc4', m, ym, -TUER / 2, 0.012), kiste(0.02, 0.6, 0.02, '#e3e7ea', -s * (w - 0.055), 1.15, -TUER - 0.035), ...[0.88, 1.42].map((y) => kiste(0.016, 0.02, 0.04, '#e3e7ea', -s * (w - 0.055), y, -TUER - 0.015))], M.steel, g);
      const bord = []; for (const y of [0.35, 0.8, 1.25]) bord.push(kiste(w - 0.06, 0.02, 0.09, '#e9edef', m, y, 0.045), kiste(w - 0.06, 0.06, 0.008, '#dfe6ea', m, y + 0.04, 0.09)); bord.push(kiste(w - 0.03, h - 0.06, 0.012, '#eef1f2', m, ym, 0.004));
      const fl = (dx, y, r, hh, c, deckel) => bord.push(rohr(r, r * 0.92, hh, c, m + dx, y + 0.012 + hh / 2, 0.05), rohr(r * 0.45, r * 0.4, 0.04, deckel, m + dx, y + 0.03 + hh, 0.05));
      if (s < 0) { fl(-0.1, 0.35, 0.036, 0.24, '#3f7a4a', '#d8c25a'); fl(0.0, 0.35, 0.036, 0.24, '#e9e4d6', '#3f6fb0'); fl(0.1, 0.35, 0.034, 0.2, '#b5452f', '#f1eee4'); fl(-0.08, 0.8, 0.028, 0.14, '#c23a26', '#f1eee4'); fl(0.0, 0.8, 0.028, 0.13, '#e8c23a', '#3a2c20'); fl(0.09, 0.8, 0.03, 0.1, '#6b7a3a', '#d8c08a'); } else { fl(-0.09, 0.35, 0.04, 0.25, '#f29a1f', '#f1eee4'); fl(0.03, 0.35, 0.036, 0.26, '#8fc4d2', '#e9edef'); fl(-0.05, 0.8, 0.034, 0.12, '#d9c9a8', '#8a5a36'); for (let i = 0; i < 6; i++) bord.push(paint(new THREE.SphereGeometry(0.024, 10, 8), '#ecd9bd').translate(m - 0.13 + i * 0.052, 1.285, 0.045)); }
      zu(bord, M.gloss, g);
      if (s < 0) { zu([kiste(0.2, 0.28, 0.006, '#14171b', m, 1.55, -TUER - 0.003)], M.gloss, g); zu([kiste(0.12, 0.03, 0.004, '#7fe0ff', m, 1.6, -TUER - 0.008)], M.glow, g); } else zu([kiste(0.1, 0.13, 0.006, '#e8c24a', m + 0.03, 1.42, -TUER - 0.003), kiste(0.09, 0.09, 0.006, '#e7a1a8', m - 0.06, 1.57, -TUER - 0.003), kiste(0.08, 0.11, 0.006, '#a9d0e8', m + 0.08, 1.6, -TUER - 0.003)], M.int, g);
      return { g, s, auf: 0, w };
    });
    this.licht = zu([kiste(0.7, 0.012, 0.3, '#ffffff', KS.x, 2.0, 5.52)], M.lamp, gruppe); this.licht.castShadow = false;
    this.ware = new THREE.Mesh(new THREE.BufferGeometry(), essen.mat); this.ware.position.set(FACH.x, FACH.y, FACH.z); gruppe.add(this.ware);
    // Kaffeemaschine: Tasse und Strahl
    this.tasse = new THREE.Mesh(essen.geo('espresso', 3, this.stufe('espresso')), essen.mat); this.tasse.position.set(KAFFEE.x, KAFFEE.y, KAFFEE.z); gruppe.add(this.tasse);
    this.strahl = zu([-1, 1].map((s) => rohr(0.0025, 0.002, 0.15, '#4a2712', KAFFEE.x + s * 0.011, 1.145, KAFFEE.z, 6)), essen.mat, gruppe); this.strahl.visible = false; this.stelle();
  }

  stufe(art) { return this.essen.speisen[art].stufe; }

  stelle() { for (const T of this.tuer) T.g.rotation.y = -T.s * T.auf * 1.95; const zu = this.tuer.every((T) => T.auf < 0.01); this.licht.visible = !zu; this.ware.visible = !zu && this.liegt === true; }

  /** Punkt an der Tür (Griff) in Raumkoordinaten */
  griff(T, out) { const a = T.g.rotation.y; const lx = -T.s * (T.w - 0.055); const lz = -TUER - 0.035; const c = Math.cos(a); const s = Math.sin(a); return out.set(T.g.position.x + lx * c + lz * s, 1.14, T.g.position.z - lx * s + lz * c); }

  /** Hand s an eine Stelle im Raum (oder fest vor dem Körper: lokal) */
  hand(s, raum, q, w, faust, lokal = null, k = 0) {
    const U = this.player.rig.upper; U.worldToLocal(_p.copy(raum).add(this.ort)); const sx = s === 'L' ? 0.19 : -0.19;
    _p.x -= sx; _p.y -= 0.5; if (_p.length() > 0.64) _p.setLength(0.64); _p.x += sx; _p.y += 0.5; if (lokal) _p.lerp(lokal, k);
    this.essen.hand(s, _p, q, w, faust);
  }

  gehe(x, z, k) { const P = this.player; if (k <= 0 || !this.von) return; const p = P.position; p.x = this.von.x + (this.ort.x + x - this.von.x) * k; p.z = this.von.z + (this.ort.z + z - this.von.z) * k; P.velocity.set(0, 0, 0); P.heading = dreh(this.von.h, 0, k); P.object.position.copy(p); P.object.rotation.set(0, P.heading, 0); P.object.updateMatrixWorld(true); }

  beginne() { const P = this.player; this.von = { x: P.position.x, z: P.position.z, h: P.heading }; }

  /** Kühlschrank auf, etwas herausnehmen, zu. satt(text) nach dem ersten Bissen */
  kuehlschrank(satt) {
    const E = this.essen; if (E.active) return; this.wahl = (this.wahl + 1) % VORRAT.length; const [art, text] = VORRAT[this.wahl]; const H = E.halt(art);
    this.beginne(); this.ware.geometry = E.geo(art, 0, this.stufe(art)); this.liegt = true; const ziel = V(FACH.x, FACH.y, FACH.z).add(H.an); const halt = H.D.clone().add(H.an); const { rig } = this.player; const [R, L] = this.tuer; const nimm = H.s === 'L' ? L : R; const andere = H.s === 'L' ? R : L;
    const GRIFF = { L: handLage(V(0, 1, 0), V(-0.35, 0, 0.94)), R: handLage(V(0, 1, 0), V(0.35, 0, 0.94)) }; let klang = 0;
    const update = (t) => {
      this.gehe(KS.x, 4.6, ss(t / 0.45)); const auf = ss((t - 0.62) / 0.8); const zu = ss((t - 2.25) / 0.75); for (const T of this.tuer) T.auf = Math.min(auf, 1 - (T === andere ? zu : ss((t - 2.35) / 0.8))); this.stelle();
      if (klang === 0 && t > 0.62) { klang = 1; E.sound?.('kuehlAuf'); } if (klang === 1 && t > 2.9) { klang = 2; E.sound?.('kuehlZu'); }
      rig.upper.rotation.x += 0.16 * ss((t - 1.2) / 0.5) * (1 - ss((t - 1.95) / 0.5)); rig.head.rotation.x = 0.18 * ss(t / 0.4) * (1 - ss((t - 2.1) / 0.6)); rig.upper.updateWorldMatrix(true, false);
      // Hand, die nimmt: Griff → ins Fach → vor die Brust
      const n = H.s; const m = n === 'L' ? 'R' : 'L'; const los = ss((t - 1.12) / 0.62); const zur = ss((t - 1.86) / 0.62);
      this.griff(nimm, _v).lerp(ziel, los); _q.copy(GRIFF[n]).slerp(H.q, Math.max(los, zur)); this.hand(n, _v, _q, ss((t - 0.12) / 0.42), t < 1.12 ? ss((t - 0.35) / 0.2) : t < 1.7 ? 0.25 : H.faust, halt, zur);
      if (t > 1.8 && this.liegt) { this.liegt = false; this.stelle(); E.ding.visible = true; E.sound?.('nehmen'); }
      if (!this.liegt) { const h = rig[`arm${n}`].grip; E.ding.position.copy(h.p).sub(H.an); E.ding.quaternion.identity(); }
      // andere Hand: aufziehen, loslassen, wieder zudrücken
      const w = ss((t - 0.12) / 0.42) * (1 - ss((t - 1.2) / 0.35)) + ss((t - 1.95) / 0.35) * (1 - ss((t - 2.85) / 0.3)); this.griff(andere, _v); this.hand(m, _v, GRIFF[m], w, t < 1.3 ? ss((t - 0.35) / 0.2) : 0.35);
    };
    E.start(art, { szene: { dauer: 3.15, update }, satt: () => satt(text), fertig: () => { this.liegt = false; for (const T of this.tuer) T.auf = 0; this.stelle(); } });
  }

  /** Knopf drücken, warten, Tasse nehmen */
  kaffee(satt) {
    const E = this.essen; if (E.active) return; const H = E.halt('espresso'); this.beginne(); const halt = H.D.clone(); const { rig } = this.player; const DRUCK = handLage(V(1, 0.35, 0), V(0, -0.1, 1)); let klang = 0; const tz = V(KAFFEE.x, KAFFEE.y, KAFFEE.z);
    const update = (t) => {
      this.gehe(-3.55, 4.93, ss(t / 0.45)); if (klang === 0 && t > 0.72) { klang = 1; E.sound?.('espresso'); }
      this.strahl.visible = t > 1.45 && t < 2.75; const voll = t > 1.45 ? Math.max(0, 3 - Math.floor((t - 1.45) / 0.42)) : 3; this.tasse.geometry = E.geo('espresso', voll, this.stufe('espresso')); const da = t < 3.32; this.tasse.visible = da;
      const vor = ss((t - 0.25) / 0.4) * (1 - 0.6 * ss((t - 0.95) / 0.4)) + 0.6 * ss((t - 2.7) / 0.4); rig.upper.rotation.x += 0.3 * vor * (1 - ss((t - 3.35) / 0.4)); rig.head.rotation.x = 0.2 * ss(t / 0.4) * (1 - ss((t - 3.3) / 0.4)); rig.upper.updateWorldMatrix(true, false);
      const druck = Math.max(0, 1 - Math.abs(t - 0.74) / 0.12); const zurTasse = ss((t - 2.55) / 0.6); const zur = ss((t - 3.36) / 0.55); _v.copy(KAFFEE.knopf); _v.z -= 0.1 - 0.015 * druck; _v.lerp(tz, zurTasse); _q.copy(DRUCK).slerp(H.q, zurTasse);
      this.hand('R', _v, _q, Math.max(ss((t - 0.15) / 0.45) * (1 - ss((t - 0.95) / 0.4)), ss((t - 2.45) / 0.4)), t < 1.5 ? 0.45 : 0.35 + 0.37 * ss((t - 3.1) / 0.2), halt, zur);
      if (!da) { E.ding.visible = true; E.ding.position.copy(rig.armR.grip.p); E.ding.quaternion.identity(); }
      if (klang === 1 && !da) { klang = 2; E.sound?.('nehmen'); }
    };
    E.start('espresso', { szene: { dauer: 3.95, update }, satt: () => satt('Doppelter Espresso'), fertig: () => { this.strahl.visible = false; this.tasse.visible = true; this.tasse.geometry = E.geo('espresso', 3, this.stufe('espresso')); } });
  }
}

// ---------------------------------------------------------------- Sitzen und Klavier

const FL = { x: -7.35, z: -6.35, a: 0.62 }; const fc = Math.cos(FL.a); const fs = Math.sin(FL.a);
const amFluegel = (lx, lz) => [FL.x + lx * fc + lz * fs, FL.z - lx * fs + lz * fc];
export const STUHL_Z = 4.72; const STUHL = { x: -0.7, vorn: 4.93, dreh: -0.75 }; // Bürostuhl: leer etwas abgerückt und gedreht, besetzt am Tisch
const SITZE = [
  { x: -4.86, z: -4.55, h: 0.49, rot: Math.PI / 2, steh: [-3.7, -4.55], lehn: -0.16, art: 'sofa' },
  { x: -4.86, z: -3.45, h: 0.49, rot: Math.PI / 2, steh: [-3.7, -3.45], lehn: -0.16, art: 'sofa' },
  { x: -1.68, z: -7.04, h: 0.475, rot: -0.5, steh: [-2.05, -6.2], lehn: -0.12, art: 'sessel' },
  { x: amFluegel(0, 0.7)[0], z: amFluegel(0, 0.7)[1], h: 0.5, rot: FL.a + Math.PI, steh: amFluegel(0.72, 0.85), lehn: 0.04, art: 'klavier' },
  { x: STUHL.x, z: STUHL.vorn, h: 0.545, rot: 0, steh: [-1.42, 4.62], lehn: 0.03, art: 'pc' },
];
const SEAT_DROP = 0.85; const SETZEN = 0.85; const AUF = 0.7; const FLUG = 0.55; const AUGE = 0.86;
const POL_L = V(0.75, -0.62, -0.2).normalize(); const POL_R = V(-0.75, -0.62, -0.2).normalize();
const SCHWARZ = [1, 3, 6, 8, 10]; const TON0 = 21; const TASTEN = 88; const BREIT = 0.025; const LINKS = -0.65; const OBEN = 0.783;
/** Mitte einer Taste entlang der Klaviatur */
const tasteX = []; { let w = 0; for (let i = 0; i < TASTEN; i++) { const s = SCHWARZ.includes((i + TON0) % 12); tasteX.push(LINKS + (s ? w * BREIT : (w + 0.5) * BREIT)); if (!s) w++; } }
const schwarz = (m) => SCHWARZ.includes(m % 12);
const HAND = { L: handLage(V(-1, 0.06, 0.05), V(0.06, -0.12, 1)), R: handLage(V(1, 0.06, 0.05), V(-0.06, -0.12, 1)) };

export class Wohnen {
  constructor({ M, gruppe, haltung, tpCam, ort }) {
    this.haltung = haltung; this.tpCam = tpCam; this.ort = ort; this.S = null; this.innen = true; this.focus = V(); this.fade = 0; this.teleported = false; this.speed = 1; this.ton = null; this.onPlus = null; this.fernsehen = () => false; this.onPc = null;
    // Klaviatur: ein Netz, gedrückte Tasten senken ihre Ecken
    const teile = []; this.bereich = []; let n = 0;
    for (let i = 0; i < TASTEN; i++) { const s = schwarz(i + TON0); const g = s ? kiste(0.0125, 0.02, 0.095, '#0c0d10', tasteX[i], OBEN + 0.004, 0.122) : kiste(BREIT - 0.0012, 0.022, 0.15, '#f4f1e8', tasteX[i], OBEN - 0.011, 0.152); this.bereich.push([n, g.attributes.position.count]); n += g.attributes.position.count; teile.push(g); }
    const g = mergeGeometries(teile); g.attributes.position.setUsage(THREE.DynamicDrawUsage); this.ruhe = g.attributes.position.array.slice(); this.tief = new Float32Array(TASTEN); this.geo = g;
    const m = new THREE.Mesh(g, M.gloss); m.position.set(FL.x, 0, FL.z); m.rotation.y = FL.a; m.receiveShadow = true; gruppe.add(m);
    // Bürostuhl: dreht und rollt beim Hinsetzen mit
    const st = this.stuhl = new THREE.Group(); st.position.set(STUHL.x, 0, STUHL_Z); st.rotation.y = STUHL.dreh; gruppe.add(st);
    const teil = (l, mat) => { const n = new THREE.Mesh(mergeGeometries(l.map((x) => (x.index ? x.toNonIndexed() : x))), mat); n.castShadow = n.receiveShadow = true; st.add(n); };
    const lehne = kiste(0.48, 0.64, 0.07, '#2b2e33', 0, 0.32, 0, 0.034).rotateX(-0.1).translate(0, 0.64, -0.245);
    teil([kiste(0.54, 0.095, 0.5, '#2b2e33', 0, 0.51, 0, 0.045), lehne, ...[0, 1, 2, 3, 4].map((k) => kiste(0.05, 0.05, 0.03, '#17181b', 0.27, 0.027, 0, 0.012).rotateY(-k * 1.2566))], M.int);
    teil([rohr(0.03, 0.03, 0.38, '#aeb4b9', 0, 0.27, 0, 10), kiste(0.05, 0.24, 0.02, '#aeb4b9', 0, 0.56, -0.265), kiste(0.05, 0.02, 0.2, '#aeb4b9', 0, 0.452, -0.17), ...[0, 1, 2, 3, 4].map((k) => kiste(0.29, 0.028, 0.045, '#aeb4b9', 0.145, 0.07, 0).rotateY(-k * 1.2566))], M.steel);
    this.haende = { L: { x: -0.2, tx: -0.2, tz: 0, z: 0, druck: 0 }, R: { x: 0.2, tx: 0.2, tz: 0, z: 0, druck: 0 } };
    this.gehalten = new Map(); // Ton → { bis, finger }
    this.lied = null; this.oktave = 0; this.brett = null;
  }

  // ---- Schnittstelle „fahrt“ (driving.js)
  get active() { return !!this.S; }

  get canControl() { return false; }

  get aktion() { return this.S?.phase === 'sitz' ? 'Aufstehen' : ''; }

  get klavier() { return this.S?.sitz.art === 'klavier'; }

  get pc() { return this.S?.sitz.art === 'pc'; }

  /** Stuhl an den Tisch (k = 1) oder abgerückt */
  rolle(k) { this.stuhl.position.z = STUHL_Z + (STUHL.vorn - STUHL_Z) * k; this.stuhl.rotation.y = STUHL.dreh * (1 - k); }

  get titel() { return this.pc ? ['Computer', 'Wischen: umsehen'] : this.klavier ? ['Flügel', 'Tippe auf die Tasten'] : [this.S?.sitz.art === 'sessel' ? 'Sessel' : 'Sofa', 'Wischen: umsehen']; }

  get ich() { return !!this.S && this.innen && this.S.phase === 'sitz'; }

  get weit() { return false; }

  get koerper() { return true; }

  /** Beschriftung des zweiten Knopfs */
  get plusText() { return this.pc ? 'COMPUTER' : this.klavier ? (this.lied ? 'STOPP' : 'STÜCK') : 'FERNSEHER'; }

  plus() { if (this.S?.phase !== 'sitz') return; if (this.klavier) this.spiele(!this.lied); else if (this.pc) this.onPc?.(); else this.onPlus?.(); }

  start(k, player) {
    const sitz = SITZE[k]; this.S = { sitz, phase: 'setzen', t: 0, von: player.position.clone(), h0: player.heading, k: 0 }; this.innen = !this.klavier; this.lied = null; this.gehalten.clear();
    player.velocity.set(0, 0, 0); player.standCar = null; this.focus.copy(player.position);
    const H = this.haende; H.L.x = H.L.tx = -0.2; H.R.x = H.R.tx = 0.17;
  }

  blick() { return this.S.sitz.rot + Math.PI; }

  stellung() { const T = this.tpCam; T.initialized = false; T.currentDist = T.distance; if (this.klavier) { T.yaw = this.blick() - 0.95; T.pitch = 0.5; } else { T.yaw = this.blick() + 2.5; T.pitch = 0.14; } }

  ansicht() { if (this.S?.phase !== 'sitz') return; this.innen = !this.innen; if (this.innen) { this.S.k = 1; this.tpCam.yaw = this.blick(); this.tpCam.pitch = this.klavier ? 1.1 : this.pc ? 0.2 : 0.08; } else this.stellung(); }

  sitzPunkt(out) { const s = this.S.sitz; return out.set(this.ort.x + s.x, this.ort.y + s.h - SEAT_DROP, this.ort.z + s.z); }

  stehPunkt(out) { const s = this.S.sitz; return out.set(this.ort.x + s.steh[0], this.ort.y, this.ort.z + s.steh[1]); }

  kamera(cam, yaw, pitch) {
    const S = this.S; const T = this.tpCam; const r = S.sitz.rot; const mitte = r + Math.PI; const d = Math.atan2(Math.sin(yaw - mitte), Math.cos(yaw - mitte)); yaw = T.yaw = mitte + THREE.MathUtils.clamp(d, -1.75, 1.75); T.pitch = pitch = THREE.MathUtils.clamp(pitch, -0.9, this.klavier ? 1.2 : 0.95);
    const c = Math.cos(pitch); _d.set(-Math.sin(yaw) * c, -Math.sin(pitch), -Math.cos(yaw) * c); this.brust = pitch > 0.7 && !this.klavier;
    const lehn = this.klavier ? 0.14 : -0.03; _v.set(this.ort.x + S.sitz.x + Math.sin(r) * lehn, this.ort.y + S.sitz.h + AUGE, this.ort.z + S.sitz.z + Math.cos(r) * lehn); _v.x -= Math.sin(yaw) * 0.13; _v.z -= Math.cos(yaw) * 0.13;
    if (S.k < 1 && S.cam) _v.lerpVectors(S.cam, _v, ss(S.k)); cam.position.copy(_v); cam.lookAt(_v.add(_d)); const nah = 0.06 + 0.14 * ss(S.k); if (Math.abs(cam.near - nah) > 0.002) { cam.near = nah; cam.updateProjectionMatrix(); }
  }

  pose(player, dt, w) {
    this.haltung.pose(player, 'chair', dt, w); const { rig } = player; const { sitz } = this.S; rig.upper.rotation.x = sitz.lehn * w; rig.head.rotation.x = (this.klavier ? 0.32 : this.pc ? 0.14 : 0.08) * w;
    if (this.pc) { this.rolle(w); this.tippe(dt, player, ss(w * 2 - 1)); }
    if (this.klavier) this.finger(dt, player, ss(w * 2 - 1));
  }

  update(dt, player, druck = false) {
    const S = this.S; if (!S) return true; S.t += dt; const p = player.position; const { rot } = S.sitz; const rad = (h) => { player.heading = h; player.object.rotation.set(0, h, 0); };
    if (S.phase === 'setzen') {
      const k = ss(S.t / SETZEN); this.sitzPunkt(_v); p.lerpVectors(S.von, _v, k); p.y += Math.sin(Math.PI * k) * 0.1; rad(dreh(S.h0, rot, Math.min(1, k * 1.7))); this.pose(player, dt, k);
      if (S.t >= SETZEN) { S.phase = 'sitz'; S.k = 0; S.cam = this.tpCam.camera.position.clone(); if (this.innen) { this.tpCam.yaw = dreh(this.tpCam.yaw, this.blick(), 1); this.tpCam.pitch = this.pc ? 0.2 : 0.08; } else this.stellung(); this.zeige(true); }
    } else if (S.phase === 'sitz') {
      this.sitzPunkt(p); rad(rot); if (S.k < 1) { S.k = Math.min(1, S.k + dt / FLUG); if (S.k >= 1 && this.pc && this.innen) this.onPc?.(); } this.pose(player, dt, 1); this.beschrifte();
      if (druck) { S.phase = 'auf'; S.t = 0; this.teleported = true; this.zeige(false); this.spiele(false); this.tpCam.yaw = this.blick(); this.tpCam.pitch = 0.16; }
    } else {
      const k = ss(S.t / AUF); this.sitzPunkt(_v); p.lerpVectors(_v, this.stehPunkt(_d), k); this.pose(player, dt, 1 - k); if (S.t >= AUF) { this.abort(player); return true; }
    }
    const tief = S.phase === 'sitz' ? 1 : S.phase === 'setzen' ? ss(S.t / SETZEN) : 1 - ss(S.t / AUF); this.focus.copy(p); this.focus.y -= (this.klavier ? 0.2 : 0.3) * tief; // (die Kamera schaut 1,6 m über diesen Punkt)
    player.onGround = true; player.velocity.set(0, 0, 0); return false;
  }

  cycleSpeed() {}

  skip() { return false; }

  abort(player) {
    if (!this.S) return; this.stehPunkt(player.position); this.rolle(0); this.spiele(false); this.zeige(false); this.S = null; this.gehalten.clear(); this.tief.fill(0); this.geo.attributes.position.array.set(this.ruhe); this.geo.attributes.position.needsUpdate = true;
    this.haltung.loese(player); player.rig.head.rotation.x = 0; player.fig?.ohneKopf(false); player.velocity.set(0, 0, 0); player.onGround = true; this.tpCam.initialized = false;
  }

  // ---- Computer

  /** Linke Hand auf der Tastatur, rechte auf der Maus */
  tippe(dt, player, w) {
    if (w <= 0) return; const { rig } = player; const U = rig.upper; U.updateWorldMatrix(true, false); _q2.copy(U.quaternion).invert(); this.uhr = (this.uhr || 0) + dt; const t = this.uhr; const ruhig = Math.sin(t * 0.9) > 0.2 ? 1 : 0;
    for (const s of ['L', 'R']) {
      const G = rig[`arm${s}`].grip; if (!G) continue; const tipp = ruhig * Math.abs(Math.sin(t * 11)) * 0.006;
      if (s === 'L') _v.set(-0.63 + ruhig * Math.sin(t * 2.3) * 0.03, 0.93 + tipp, 5.33); else _v.set(-1.09 + Math.sin(t * 1.3) * 0.02, 0.922, 5.375 + Math.sin(t * 1.7) * 0.012);
      _v.add(this.ort); G.p.lerp(U.worldToLocal(_v), w); _q.copy(HAND[s]).premultiply(_q2); G.q.slerp(_q, w); G.pole = s === 'L' ? POL_L : POL_R; G.faust = 0.3 * w; G.w = Math.max(G.w, w);
    }
  }

  // ---- Klavier

  spiele(an) { if (!an) { this.lied = null; for (const h of this.gehalten.values()) if (!h.finger) h.bis = 0; return; } this.lied = { t: -0.5, i: 0 }; }

  /** Ton anschlagen; bis = Sekunden (null: bis zum Loslassen) */
  schlag(m, v, dauer, seite = null) {
    const H = this.haende; const x = tasteX[m - TON0]; if (x === undefined) return; const s = seite || (Math.abs(x - H.L.tx) < Math.abs(x - H.R.tx) ? 'L' : 'R'); this.richte(s, m); H[s].druck = 1; H[s].x += (H[s].tx - H[s].x) * 0.6; this.gehalten.set(m, { bis: dauer, finger: dauer === null }); this.ton?.(m, v);
  }

  lass(m) { const h = this.gehalten.get(m); if (h?.finger) this.gehalten.delete(m); }

  /** Hand s so rücken, dass sie die Taste erreicht (nur so weit wie nötig) */
  richte(s, m) { const h = this.haende[s]; const x = tasteX[m - TON0]; const o = this.haende[s === 'L' ? 'R' : 'L']; const sg = s === 'L' ? -1 : 1; if (x - h.tx > 0.06) h.tx = x - 0.045; else if (x - h.tx < -0.06) h.tx = x + 0.045; if ((h.tx - o.tx) * sg < 0.13) o.tx = h.tx - sg * 0.13; h.tz = schwarz(m) ? 0.035 : 0; }

  finger(dt, player, w) {
    const L = this.lied; const H = this.haende;
    if (L) {
      L.t += dt; for (let i = L.i; i < LIED.length && LIED[i][0] * TAKT < L.t + 0.2; i++) { const n = LIED[i]; if (!n.vor || n.vor !== L) { n.vor = L; this.richte(n[4], n[1]); } }
      while (L.i < LIED.length && LIED[L.i][0] * TAKT <= L.t) { const [, m, len, v, s] = LIED[L.i++]; this.schlag(m, v, len * TAKT * 0.92, s); } if (L.i >= LIED.length && L.t > LIED.ende * TAKT + 1.5) this.lied = null;
    }
    for (const [m, h] of this.gehalten) if (h.bis !== null && (h.bis -= dt) <= 0) this.gehalten.delete(m);
    // Tasten
    const P = this.geo.attributes.position; let neu = false;
    for (let i = 0; i < TASTEN; i++) { const z = this.gehalten.has(i + TON0) ? 1 : 0; if (this.tief[i] === z) continue; const d = this.tief[i] = z ? Math.min(1, this.tief[i] + dt * 28) : Math.max(0, this.tief[i] - dt * 14); const [a, n] = this.bereich[i]; for (let k = a; k < a + n; k++) P.array[k * 3 + 1] = this.ruhe[k * 3 + 1] - 0.0085 * d * Math.min(1, (this.ruhe[k * 3 + 2] - 0.07) / 0.1); neu = true; }
    if (neu) P.needsUpdate = true;
    if (w <= 0) return; const { rig } = player; const U = rig.upper; U.updateWorldMatrix(true, false); _q2.copy(U.quaternion).invert();
    for (const s of ['L', 'R']) {
      const h = H[s]; const alt = h.x; h.x += (h.tx - h.x) * (1 - Math.exp(-13 * dt)); h.z += (h.tz - h.z) * (1 - Math.exp(-12 * dt)); const v = Math.min(1, Math.abs(h.x - alt) / Math.max(1e-3, dt) / 0.8); const haelt = [...this.gehalten.keys()].some((m) => Math.abs(tasteX[m - TON0] - h.x) < 0.09); h.druck = haelt ? Math.max(0.55, h.druck - dt * 5) : Math.max(0, h.druck - dt * 5);
      const lz = 0.285 - h.z; const [x, z] = amFluegel(h.x, lz); _v.set(this.ort.x + x, this.ort.y + OBEN + 0.062 + 0.02 * v - 0.014 * h.druck, this.ort.z + z); const arm = rig[`arm${s}`]; const G = arm.grip; if (!G) continue;
      G.p.lerp(U.worldToLocal(_v), w); _q.copy(HAND[s]); _q.premultiply(_q2); G.q.slerp(_q, w); G.pole = s === 'L' ? POL_L : POL_R; G.faust = 0.3 * w; G.w = Math.max(G.w, w);
    }
  }

  // ---- Klaviatur auf dem Bildschirm

  zeige(an) {
    document.body.classList.toggle('in-klavier', an && this.klavier); document.body.classList.toggle('in-sitz', an); if (!an || !this.klavier) { this.finger2?.clear(); return; } if (!this.brett) this.baueBrett(); this.beschrifte();
  }

  beschrifte() { const t = this.plusText; if (t === this.text) return; this.text = t; const b = document.querySelector('#btn-lplus b'); if (b) b.textContent = t; }

  baueBrett() {
    const B = this.brett = document.createElement('div'); B.id = 'klaviatur'; const reihe = document.createElement('div'); reihe.className = 'tasten'; this.finger2 = new Map();
    const knopf = (text, d) => { const k = document.createElement('button'); k.type = 'button'; k.className = 'okt'; k.textContent = text; k.setAttribute('aria-label', d < 0 ? 'Tiefer' : 'Höher'); k.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.oktave = Math.max(-2, Math.min(2, this.oktave + d)); }); return k; };
    let w = 0; for (let i = 0; i <= 24; i++) if (!schwarz(60 + i)) { const t = document.createElement('i'); t.dataset.n = i; reihe.append(t); w++; }
    let k = 0; for (let i = 0; i <= 24; i++) if (schwarz(60 + i)) { const t = document.createElement('i'); t.dataset.n = i; t.className = 's'; t.style.left = `${(k / w) * 100}%`; reihe.append(t); } else k++;
    const nimm = (e) => { const t = document.elementFromPoint(e.clientX, e.clientY); return t?.dataset?.n !== undefined && B.contains(t) ? t : null; };
    const weg = (id) => { const f = this.finger2.get(id); if (!f) return; f.t?.classList.remove('an'); if (f.m) this.lass(f.m); f.m = 0; f.t = null; };
    const an = (e) => { const f = this.finger2.get(e.pointerId); if (!f) return; const t = nimm(e); if (t === f.t) return; weg(e.pointerId); if (!t) return; f.t = t; f.m = 60 + this.oktave * 12 + +t.dataset.n; t.classList.add('an'); this.lied = null; this.schlag(f.m, 0.1, null); };
    reihe.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.finger2.set(e.pointerId, { t: null, m: 0 }); an(e); });
    window.addEventListener('pointermove', (e) => { if (this.finger2.has(e.pointerId)) an(e); });
    for (const n of ['pointerup', 'pointercancel']) window.addEventListener(n, (e) => { weg(e.pointerId); this.finger2.delete(e.pointerId); });
    for (const n of ['touchstart', 'touchmove']) B.addEventListener(n, (e) => { e.stopPropagation(); if (e.cancelable) e.preventDefault(); }, { passive: false });
    B.append(knopf('‹', -1), reihe, knopf('›', 1)); document.body.append(B);
    window.addEventListener('keydown', (e) => { if (!this.klavier || this.S.phase !== 'sitz' || e.repeat) return; const i = '1234567890'.indexOf(e.key); if (i < 0) return; const m = 60 + this.oktave * 12 + [0, 2, 4, 5, 7, 9, 11, 12, 14, 16][i]; this.lied = null; this.schlag(m, 0.1, 0.5); });
  }
}

export const SITZORTE = SITZE.map((s) => ({ x: s.steh[0], z: s.steh[1], art: s.art }));
