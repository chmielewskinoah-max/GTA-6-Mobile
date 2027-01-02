import * as THREE from 'three';
import { ACHSE, GREIF, heberTeile, SITZ, stelleArm, teileNetz } from './fahrzeuge/heberbau.js';
import { maschinenNetz } from './hafenfahrzeuge.js';

// Containerheber am Terminal: setzt immer wieder einen Container um. Er fährt auf einer Geraden quer über die Gasse
// (Blick nach −x), hebt und senkt den Ausleger, fährt ihn aus und verriegelt den Greifrahmen. Hält an, wenn jemand
// im Weg, unter der Last oder auf dem Container steht. Plätze und Container kommen aus city/terminal.js.

const NAH = 55;                 // ab hier das volle Modell (m)
const HOCH = 2.59;              // Höhe eines Containers
const TEMPO = { x: 2.0, r: 0.55, u: 0.62 }; // Fahren, Ausfahren, Heben (m/s)
const KURZ = 5.6;               // Abstand Mitte Fahrzeug → Container beim Fahren
const HECK = 4.9;               // Überhang nach hinten
const GASSE = 585.4;            // ab hier (Mitte Fahrzeug) hängt der Container frei neben dem Stapel A4
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** Geschwindigkeit v so ändern, dass der Weg rest weich endet */
const sanft = (v, rest, max, dt, zu = 0.5) => { const soll = Math.sign(rest) * Math.min(max, Math.sqrt(2 * zu * Math.abs(rest))); return v + clamp(soll - v, -zu * 1.6 * dt, zu * 1.6 * dt); };

export class Heber {
  constructor({ scene, world, plan }) {
    this.plan = plan;
    this.Y = plan.y;
    this.z = plan.z;
    this.h = -Math.PI / 2;
    this.obj = new THREE.Group();
    this.obj.rotation.order = 'YXZ';
    this.T = teileNetz(heberTeile(), this.obj, maschinenNetz, THREE);
    for (const k of Object.keys(plan.schrift)) this.stueck(plan.schrift[k], plan.stoffe[k], this.T.arm, k);
    scene.add(this.obj);
    this.box = new THREE.Group();
    this.boxTeile = Object.keys(plan.container).map((k) => [k, this.stueck(plan.container[k], plan.stoffe[k], this.box, k)]);
    scene.add(this.box);
    const kasten = (hl, hw) => { const c = { obb: true, cx: 0, cz: 0, ux: 1, uz: 0, hl, hw, minX: 0, maxX: 0, minZ: 0, maxZ: 0, minY: -50, maxY: -49, cam: false, camPush: false }; world.addDynamic?.(c); return c; };
    this.col = { unten: kasten(4.2, 1.95), kabine: kasten(1.0, 0.78), bock: kasten(1.65, 1.45), box: kasten(1.22, 6.09) };
    this.an = false; this.onHupe = this.onKlack = null;
    this.ladung = true;         // Container hängt am Greifer
    this.platz = 0;             // Platz des Containers (Nummer in plan.plaetze)
    this.blockT = 0; this.steht = 0; this.lenk = 0; this.nick = 0; this.rueck = false;
    this.parke();
  }

  stueck(geo, mat, parent, key) {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = key === 'hH';
    m.userData.outdoor = true;
    m.renderOrder = key === 'hS' ? 1 : 0;
    parent.add(m);
    return m;
  }

  /** Ruhestellung: Container abgesetzt, Rahmen knapp darüber */
  parke() {
    const p = this.plan.plaetze[0];
    this.platz = 0; this.ladung = false; this.i = 0; this.pause = 3;
    this.x = p.x + KURZ + 0.5; this.r = KURZ + 0.5; this.u = p.h + HOCH + 0.6;
    this.v = this.vr = this.vu = 0;
    this.schritte = this.runde();
    this.setze(0);
  }

  /** Ein Umsetzen: aufnehmen, zum nächsten Platz bringen, absetzen. x/r/u = Fahrzeug, Reichweite, Höhe des Rahmens */
  runde() {
    const P = this.plan.plaetze; const a = P[this.platz]; const n = (this.platz + 1) % P.length; const b = P[n];
    const greif = (p) => (p.x < 575 ? 7.95 : KURZ + 0.5); // hintere Reihe: über die vordere hinweg
    const ra = greif(a); const rb = greif(b);
    const frei = (p) => Math.max(p.h + HOCH + 0.75, p.h > 0 ? p.h + HOCH + 0.75 : 4.1);
    const fahrt = HOCH + 1.35;
    const S = [];
    // aufnehmen
    S.push({ x: a.x + ra, r: ra, u: a.h + HOCH + 0.35 }, { u: a.h + HOCH, warte: 1.3 }, { tu: 'zu', warte: 0.9 }, { u: frei(a), warte: 0.2 });
    // aus dem Stapel heraus, unten halten, hinüberfahren
    if (a.h) { S.push({ r: KURZ }, { x: Math.max(a.x + KURZ + 4.4, GASSE) }); }
    if (b.h) S.push({ r: KURZ, u: a.h ? frei(a) : fahrt, x: Math.max(b.x + KURZ + 4.6, GASSE) }, { u: frei(b) }, { x: b.x + rb, r: rb });
    else S.push({ r: KURZ, u: fahrt }, { x: b.x + rb }, { r: rb });
    // absetzen
    S.push({ u: b.h + HOCH, warte: 1.0 }, { tu: 'auf', warte: 0.8 }, { u: b.h + HOCH + 0.8, warte: 1.5 }, { ende: n });
    return S;
  }

  /** Ist der Weg frei? leute: [{ x, z, y, r }]; fahrt −1/0/1 (rückwärts/steht/vorwärts), senken: Last kommt herunter */
  frei(leute, fahrt, senken) {
    const last = this.ladung || this.u < 4;
    for (const o of leute) {
      const l = this.x - o.x; // nach vorn (−x)
      const q = Math.abs(o.z - this.z);
      const r = o.r || 0.4; const y = (o.y ?? this.Y) - this.Y;
      if (y > 1.2 && y < 12 && q < 6.3 && l > -HECK && l < this.r + 1.4 && (q < 2.1 || l > this.r - 1.4)) return false; // steht oben drauf
      if (y > 1.2) continue;
      const breit = (last ? 6.4 : 2.1) + r;
      if (Math.abs(l - this.r) < 1.7 + r && q < 6.4 + r && (senken || (fahrt && this.u - (this.ladung ? HOCH : 0) < 2.6))) return false; // unter der Last
      if (fahrt > 0 && l > 0 && ((l < 7.6 + r && q < 2.4 + r) || (l > this.r - 1 && l < this.r + 4 + r && q < breit))) return false;
      if (fahrt < 0 && l < 3 && l > -HECK - 3.4 - r && q < 2.4 + r) return false;
      if (fahrt < 0 && last && l < this.r && l > this.r - 3.6 - r && q < breit && q > 2) return false;
    }
    return true;
  }

  update(dt, leute) {
    const s = this.schritte[this.i];
    this.arbeitet = 0;
    if (this.pause > 0) { this.pause -= dt; if (this.an && this.pause <= 0) this.naechster(); this.v = this.vr = this.vu = 0; return this.setze(dt); }
    const zx = s.x ?? this.x; const zr = s.r ?? this.r; const zu = s.u ?? this.u;
    const dx = zx - this.x; const dr = zr - this.r; const du = zu - this.u;
    const fahrt = Math.abs(dx) > 0.004 ? -Math.sign(dx) : 0;
    const los = this.an && this.frei(leute, fahrt, du < -0.02);
    if (los) {
      if (this.blockT > 0) this.blockT = 0;
      this.v = sanft(this.v, dx, TEMPO.x * (fahrt < 0 ? 0.8 : 1), dt, 0.55);
      this.vr = sanft(this.vr, dr, TEMPO.r, dt, 0.4);
      this.vu = sanft(this.vu, du, this.ladung && du < 0 && zu - this.u > -0.5 ? 0.28 : TEMPO.u, dt, 0.4);
    } else {
      const b = Math.exp(-dt * 6); this.v *= b; this.vr *= b; this.vu *= b;
      if (this.an) { this.blockT += dt; if (this.blockT > 1.6) { this.blockT = -5; this.onHupe?.(); } }
    }
    const geh = (w, v, d) => { const n = w + v * dt; return Math.abs(d) < 0.006 || (d > 0 ? n > w + d : n < w + d) ? w + d : n; };
    if (los || Math.abs(this.v) > 0.01) this.x = geh(this.x, this.v, dx);
    if (los) { this.r = geh(this.r, this.vr, dr); this.u = geh(this.u, this.vu, du); this.arbeitet = Math.abs(dr) + Math.abs(du) > 0.02 ? 1 : 0; }
    if (los && this.x === zx && this.r === zr && this.u === zu) { this.v = this.vr = this.vu = 0; if (s.warte) this.pause = s.warte; else this.naechster(); }
    this.setze(dt);
  }

  naechster() {
    const s = this.schritte[++this.i];
    if (s.tu) {
      this.ladung = s.tu === 'zu';
      this.onKlack?.(this.ladung);
      this.pause = s.warte;
    } else if (s.ende !== undefined) { this.platz = s.ende; this.schritte = this.runde(); this.i = 0; this.pause = 2.5 + Math.random() * 4; this.i = -1; }
  }

  lage(c, x, z, y0, y1) {
    c.cx = x; c.cz = z; c.minY = y0; c.maxY = y1;
    c.minX = x - c.hl; c.maxX = x + c.hl; c.minZ = z - c.hw; c.maxZ = z + c.hw;
  }

  setze(dt) {
    const T = this.T; const Y = this.Y;
    this.rueck = this.v > 0.05;
    // beim Heben geht der Wagen vorn leicht in die Knie, beim Bremsen nickt er
    const nick = (this.ladung ? 0.006 : 0) - this.v * 0.0016;
    this.nick += (nick - this.nick) * Math.min(1, dt * 2);
    this.obj.position.set(this.x, Y + 0.01, this.z);
    this.obj.rotation.set(this.nick, this.h, 0);
    this.winkel = stelleArm(T, this.r, this.u + GREIF);
    const d = -this.v * dt;
    T.vorn.rotation.x += d / ACHSE.vorn.r;
    this.lenk = Math.sin(this.x * 0.9) * 0.05 * clamp(Math.abs(this.v));
    for (const m of T.hinten) { m.rotation.x += d / ACHSE.hinten.r; m.rotation.y = this.lenk; }
    if (this.ladung) { this.box.position.set(this.x - this.r, Y + 0.01 + this.u - HOCH - 0.006, this.z); this.box.rotation.z = this.nick; } else { const p = this.plan.plaetze[this.ab()]; this.box.position.set(p.x, Y + p.h, this.z); this.box.rotation.z = 0; }
    const b = this.box.position; const C = this.col;
    this.lage(C.box, b.x, b.z, b.y - (b.y < Y + 0.4 ? 1 : 0), b.y + HOCH);
    this.lage(C.unten, this.x + 0.5, this.z, Y - 1, Y + 1.72);
    this.lage(C.kabine, this.x + 0.2, this.z, Y + 1.7, Y + 3.6);
    this.lage(C.bock, this.x + 3.2, this.z, Y + 1.7, Y + 2.62);
  }

  /** Platz, auf dem der abgesetzte Container steht: nach dem Absetzen schon der nächste */
  ab() { return this.i >= 0 && this.schritte.findIndex((s) => s.tu === 'auf') <= this.i ? (this.platz + 1) % this.plan.plaetze.length : this.platz; }

  /** an: überhaupt zeigen; d: Abstand zur Kamera */
  zeige(an, d) {
    this.obj.visible = an;
    this.box.visible = an;
    if (!an) return;
    const T = this.T; const nah = d < (T.rumpf.visible ? NAH + 6 : NAH);
    T.rumpf.visible = T.armNah.visible = T.greiferNah.visible = nah;
    T.fern.visible = T.armFern.visible = T.greiferFern.visible = !nah;
    for (const [k, m] of this.boxTeile) m.visible = k === 'hH' || k === 'hS' ? true : d < 170;
  }
}

export { SITZ };
