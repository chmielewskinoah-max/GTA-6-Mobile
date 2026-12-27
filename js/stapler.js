import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cyl, tint, beam, at as move } from './carkit.js';

// Fahrende Gabelstapler (Containerhafen, Lagerhalle): holen Paletten und setzen sie an anderen Stellplätzen wieder ab.
// Fährt rückwärts im Bogen heraus, dann vorwärts zum nächsten Platz; hält an, wenn jemand im Weg ist.
// Die Stellplätze liegen in einer Reihe (x = reihe), der Stapler nimmt sie von Osten auf (Blick nach −x).

const GABEL = 1.72;      // Mitte Stapler → Mitte Palette
const RAUS = 1.2;        // so weit gerade zurück, bis die Gabel frei ist
const R = 2.2;           // Wendekreis
const GELB = '#e0a81c';
const DUNKEL = '#1d1f20';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

function aufbau() {
  const g = [];
  const b = (w, h, d, c, x, y, z, rx = 0) => g.push(tint(move(box(w, h, d), x, y, z, rx), c));
  // Rahmen, Gegengewicht, Motorhaube mit Sitz, Fußraum, Armaturenträger
  b(1.1, 0.27, 1.95, GELB, 0, 0.475, -0.12);
  b(1.12, 0.62, 0.5, DUNKEL, 0, 0.72, -1.0);
  b(1.06, 0.1, 0.42, GELB, 0, 1.08, -0.98);
  b(0.96, 0.36, 0.72, GELB, 0, 0.78, -0.42);
  b(0.5, 0.09, 0.5, DUNKEL, 0, 1.0, -0.44);
  b(0.48, 0.5, 0.09, DUNKEL, 0, 1.27, -0.7, -0.12);
  b(0.96, 0.46, 0.2, GELB, 0, 0.82, 0.68);
  b(0.7, 0.16, 0.12, DUNKEL, 0, 1.11, 0.66);
  g.push(tint(beam([0, 1.12, 0.6], [0, 1.28, 0.36], 0.05), DUNKEL));
  g.push(tint(move(new THREE.TorusGeometry(0.16, 0.017, 6, 18), 0, 1.3, 0.34, -1.05), DUNKEL));
  for (const s of [-1, 1]) {
    // Trittstufe, Schutzdach-Holme, Radkästen, Lampen
    b(0.1, 0.05, 0.42, DUNKEL, s * 0.56, 0.42, 0.2);
    g.push(tint(beam([s * 0.47, 1.0, 0.76], [s * 0.44, 2.5, 0.42], 0.06), DUNKEL), tint(beam([s * 0.47, 1.1, -1.05], [s * 0.44, 2.5, -0.82], 0.06), DUNKEL));
    b(0.24, 0.06, 0.76, GELB, s * 0.56, 0.72, 0.62);
    b(0.13, 0.13, 0.06, '#f4efd8', s * 0.36, 2.42, 0.55);
    b(0.1, 0.08, 0.03, '#c21e1e', s * 0.42, 1.0, -1.255);
    // Hubmast
    b(0.08, 2.1, 0.12, DUNKEL, s * 0.33, 1.25, 1.0);
    b(0.05, 2.0, 0.05, '#8c9196', s * 0.2, 1.2, 1.02);
  }
  for (const y of [0.32, 1.25, 2.26]) b(0.74, 0.08, 0.08, DUNKEL, 0, y, 0.98);
  // Schutzdach aus Streben, Blinkleuchte
  b(0.98, 0.05, 0.07, DUNKEL, 0, 2.5, 0.42);
  b(0.98, 0.05, 0.07, DUNKEL, 0, 2.5, -0.82);
  for (let i = 0; i < 6; i++) b(0.05, 0.04, 1.24, DUNKEL, -0.42 + i * 0.168, 2.51, -0.2);
  g.push(tint(move(cyl(0.05, 0.06, 0.1, 10), 0.3, 2.58, -0.7), '#ff9a1a'));
  g.push(tint(move(cyl(0.13, 0.13, 0.6, 12), 0, 1.24, -1.02, 0, 0, Math.PI / 2), '#9aa1a6')); // Gasflasche
  return mergeGeometries(g);
}
const rad = (r, w, x, z) => {
  const g = [];
  for (const s of [-1, 1]) {
    g.push(tint(move(cyl(r, r, w, 16), s * x, 0, 0, 0, 0, Math.PI / 2), '#17181a'), tint(move(cyl(r * 0.52, r * 0.52, w + 0.015, 10), s * x, 0, 0, 0, 0, Math.PI / 2), '#eceae0'));
    for (let i = 0; i < 3; i++) g.push(tint(move(box(w + 0.03, r * 0.8, 0.045), s * x, 0, 0, (i * Math.PI) / 3), '#c9c6ba'));
  }
  return { geo: mergeGeometries(g), r, z };
};
function gabel() {
  const g = [];
  for (const y of [0.12, 0.42]) g.push(tint(move(box(0.86, 0.09, 0.05), 0, y, 1.1), '#2a2c2e'));
  for (const s of [-1, 1]) g.push(tint(move(box(0.11, 0.5, 0.05), s * 0.27, 0.27, 1.13), '#2a2c2e'), tint(move(box(0.11, 0.045, 1.1), s * 0.27, 0.04, 1.68), '#3a3d40'));
  for (let i = 0; i < 6; i++) g.push(tint(move(box(0.03, 0.62, 0.03), -0.4 + i * 0.16, 0.78, 1.1), '#2a2c2e'));
  g.push(tint(move(box(0.86, 0.04, 0.03), 0, 1.09, 1.1), '#2a2c2e'));
  return mergeGeometries(g);
}
/** Palette mit Kisten; Ursprung unten in der Mitte */
function ladung(k) {
  const g = [];
  const H = '#b48a57';
  for (const x of [-0.52, 0, 0.52]) g.push(tint(move(box(0.1, 0.1, 1.16), x, 0.05, 0), H));
  for (let i = 0; i < 6; i++) g.push(tint(move(box(1.18, 0.022, 0.15), 0, 0.112, -0.49 + i * 0.196), H));
  const F = k ? ['#5f7f96', '#54728a', '#6b8ba3'] : ['#c9a36b', '#bd965c', '#d2ad77'];
  let i = 0;
  for (const y of [0, 1]) for (const x of [-1, 1]) for (const z of [-1, 1]) {
    if (y && k && x > 0 && z > 0) continue;
    g.push(tint(move(box(0.53, 0.46, 0.53), x * 0.275, 0.355 + y * 0.47, z * 0.275), F[i++ % 3]));
    g.push(tint(move(box(0.535, 0.462, 0.07), x * 0.275, 0.356 + y * 0.47, z * 0.275), k ? '#e6e9ea' : '#e6d6b0'));
  }
  return mergeGeometries(g);
}

export class Stapler {
  /** reihe: x der Paletten, platz: drei Stellplätze (z) nebeneinander, Y: Boden, ruhe: zusätzliche Pause zwischen den Fahrten (s) */
  constructor({ scene, world, Y, reihe, platz, ruhe = 0 }) {
    this.ruhe = ruhe;
    this.warte = false;   // Auto in der Nähe: nicht losfahren
    this.Y = Y;
    this.reihe = reihe;
    this.plaetze = platz;
    this.xs = reihe + GABEL;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
    this.obj = new THREE.Group();
    this.obj.rotation.order = 'YXZ';
    const mesh = (geo, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.userData.outdoor = true; parent.add(m); return m; };
    this.rumpf = mesh(aufbau(), this.obj);
    this.gabel = mesh(gabel(), this.obj);
    this.raeder = [rad(0.34, 0.24, 0.5, 0.62), rad(0.27, 0.2, 0.46, -0.85)].map((r) => { const m = mesh(r.geo, this.obj); m.position.set(0, r.r, r.z); m.userData.r = r.r; m.rotation.order = 'YXZ'; return m; });
    scene.add(this.obj);
    this.paletten = [0, 1].map((k) => { const m = mesh(ladung(k), scene); return { m, platz: [0, 2][k], col: this.kasten(world, 0.6, 0.6) }; });
    this.col = this.kasten(world, 1.3, 0.6);
    this.platz = 1;
    this.x = this.xs; this.z = platz[1]; this.h = -Math.PI / 2;
    this.v = 0;
    this.hub = 0.02;      // Höhe der Gabel
    this.hubZiel = 0.02;
    this.trag = null;     // Palette auf der Gabel
    this.weg = null;
    this.s = 0;
    this.pause = 2;
    this.rueck = false;
    this.lenk = 0;
    this.blockT = 0;
    this.an = false;      // Fahrer sitzt drauf und hat Dienst
    this.onHupe = null;
    for (const p of this.paletten) this.stelle(p);
    this.setze();
  }

  kasten(world, hl, hw) {
    const c = { obb: true, cx: 0, cz: 0, ux: 1, uz: 0, hl, hw, minX: 0, maxX: 0, minZ: 0, maxZ: 0, minY: -50, maxY: -49, cam: false, camPush: false };
    world.addDynamic?.(c);
    return c;
  }

  lage(c, x, z, ux, uz, y0, y1) {
    c.cx = x; c.cz = z; c.ux = ux; c.uz = uz; c.minY = y0; c.maxY = y1;
    const ex = Math.abs(ux) * c.hl + Math.abs(uz) * c.hw;
    const ez = Math.abs(uz) * c.hl + Math.abs(ux) * c.hw;
    c.minX = x - ex; c.maxX = x + ex; c.minZ = z - ez; c.maxZ = z + ez;
  }

  stelle(p) {
    const z = this.plaetze[p.platz];
    p.m.position.set(this.reihe, this.Y, z);
    p.m.rotation.y = -Math.PI / 2;
    this.lage(p.col, this.reihe, z, 1, 0, this.Y - 0.5, this.Y + 1.05);
  }

  /** Strecke von Platz i nach j: gerade zurück, Bogen rückwärts, vorwärts, Bogen, gerade hinein. */
  plan(i, j) {
    const PLATZ = this.plaetze;
    const XS = this.xs;
    const d = Math.sign(PLATZ[j] - PLATZ[i]);
    const za = PLATZ[i];
    const zb = PLATZ[j];
    const xo = XS + RAUS;
    const q = (Math.PI / 2) * R;
    const W = -Math.PI / 2;
    const N = d > 0 ? 0 : -Math.PI;
    const l = Math.abs(zb - za);
    this.weg = [
      { len: RAUS, rueck: true, f: (s) => [XS + s, za, W, 0] },
      { len: q, rueck: true, f: (s) => { const t = s / R; return [xo + R * Math.sin(t), za - d * R + d * R * Math.cos(t), W + d * t, d]; } },
      { len: l, halt: true, f: (s) => [xo + R, za - d * R + d * s, N, 0] },
      { len: q, f: (s) => { const t = s / R; return [xo + R * Math.cos(t), zb - d * R + d * R * Math.sin(t), N - d * t, -d]; } },
      { len: RAUS, f: (s) => [xo - s, zb, W, 0] },
    ];
    this.k = 0;
    this.s = 0;
    this.ziel = j;
  }

  /** Nächster Auftrag, wenn der Stapler steht. */
  auftrag() {
    const hier = this.paletten.find((p) => p.platz === this.platz && p !== this.trag);
    if (this.trag) { // absetzen
      if (this.hub > 0.03) { this.hubZiel = 0.02; return; }
      this.trag.platz = this.platz;
      this.stelle(this.trag);
      this.trag = null;
      this.war = true;
      this.pause = 1.5 + Math.random() * 3 + this.ruhe;
      return;
    }
    if (!this.an) return;
    if (this.warte) { this.pause = 1; return; }
    if (hier && !this.war) { // aufnehmen
      this.trag = hier;
      hier.platz = -1;
      this.hubZiel = 0.28;
      this.pause = 1.2;
      const frei = this.plaetze.findIndex((_, i) => i !== this.platz && !this.paletten.some((p) => p.platz === i));
      this.nach = frei;
      return;
    }
    // leer zur anderen Palette oder beladen los
    this.war = false;
    const p = this.paletten.find((o) => o.platz !== this.platz);
    this.plan(this.platz, p.platz);
  }

  /** Steht etwas im Weg? leute: [{x, z, y}] */
  frei(leute, rueck) {
    const s = rueck ? -1 : 1;
    const fx = Math.sin(this.h) * s;
    const fz = Math.cos(this.h) * s;
    const a = rueck ? 1.2 : this.trag ? 2.3 : 1.4;
    for (const o of leute) {
      if (Math.abs((o.y ?? this.Y) - this.Y) > 3) continue;
      const dx = o.x - this.x;
      const dz = o.z - this.z;
      const l = dx * fx + dz * fz;
      const q = Math.abs(dx * fz - dz * fx);
      const r = o.r || 0.4;
      if (l > 0 && l < a + 2.4 + r && q < 0.85 + r) return false;
    }
    return true;
  }

  update(dt, leute) {
    this.hub += clamp(this.hubZiel - this.hub, -dt * 0.35, dt * 0.35);
    this.rueck = false;
    let soll = 0;
    if (this.weg) {
      const w = this.weg[this.k];
      this.rueck = !!w.rueck;
      let rest = w.len - this.s;
      if (this.k === 0 || this.k === 3) rest += this.weg[this.k + 1].len; // Gerade und Bogen am Stück
      if (this.k === 2) rest += 1.2; // geht langsamer in den Bogen
      soll = this.an ? Math.min(w.rueck ? 1.15 : this.k === 2 ? 2.7 : 1.3, Math.sqrt(2 * 0.7 * Math.max(0, rest)) + 0.08) : 0;
      if (soll && !this.frei(leute, w.rueck)) {
        soll = 0;
        this.blockT += dt;
        if (this.blockT > 1.6) { this.blockT = -4; this.onHupe?.(); }
      } else if (this.blockT > 0) this.blockT = 0;
      this.v += clamp(soll - this.v, -dt * 3.2, dt * 1.1);
      this.s += this.v * dt;
      while (this.weg && this.s >= this.weg[this.k].len) {
        const alt = this.weg[this.k];
        this.s -= alt.len;
        this.k++;
        if (this.k >= this.weg.length) {
          this.weg = null; this.v = 0; this.s = 0; this.platz = this.ziel; this.pause = 0.8;
          this.x = this.xs; this.z = this.plaetze[this.platz]; this.h = -Math.PI / 2;
        } else if (!!alt.rueck !== !!this.weg[this.k].rueck) { this.v = 0; this.s = 0; }
      }
      if (this.weg) {
        const [x, z, h, l] = this.weg[this.k].f(this.s);
        this.x = x; this.z = z; this.h = h;
        this.lenk += (l * 0.6 - this.lenk) * Math.min(1, dt * 5);
      }
    } else {
      this.v = 0;
      this.pause -= dt;
      if (this.pause <= 0 && Math.abs(this.hub - this.hubZiel) < 0.005) {
        if (this.trag && this.nach !== undefined) { const n = this.nach; this.nach = undefined; if (!this.an) this.auftrag(); else if (this.warte) { this.nach = n; this.pause = 1; } else this.plan(this.platz, n); } else this.auftrag();
      }
    }
    this.setze(dt);
  }

  setze(dt = 0) {
    const fx = Math.sin(this.h);
    const fz = Math.cos(this.h);
    this.obj.position.set(this.x, this.Y + 0.02, this.z);
    this.obj.rotation.y = this.h;
    this.gabel.position.y = this.hub;
    const dreh = (this.rueck ? -1 : 1) * this.v * dt;
    this.raeder[0].rotation.x += dreh / 0.34;
    this.raeder[1].rotation.x += dreh / 0.27;
    this.raeder[1].rotation.y = this.lenk;
    this.lage(this.col, this.x + fx * 0.05, this.z + fz * 0.05, fx, fz, this.Y - 0.5, this.Y + 2.5);
    if (this.trag) {
      const px = this.x + fx * GABEL;
      const pz = this.z + fz * GABEL;
      this.trag.m.position.set(px, this.Y + 0.02 + this.hub - 0.02, pz);
      this.trag.m.rotation.y = this.h;
      this.lage(this.trag.col, px, pz, fx, fz, this.Y - 0.5, this.Y + 1.3);
    }
  }

  zeige(an) {
    this.obj.visible = an;
    for (const p of this.paletten) p.m.visible = an;
  }
}
