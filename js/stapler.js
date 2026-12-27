import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, tint, at as move } from './carkit.js';
import { HINTEN, KIPP, LENKRAD, SITZ, staplerTeile, VORN } from './fahrzeuge/staplerbau.js';
import { maschinenNetz } from './hafenfahrzeuge.js';

// Fahrende Gabelstapler (Containerhafen, Lagerhalle): holen Paletten und setzen sie an anderen Stellplätzen wieder ab.
// Offen mit Schutzdach oder mit Kabine; Hubmast mit Kette, Neigung, lenkenden Hinterrädern und drehendem Lenkrad.
// Fährt rückwärts im Bogen heraus, dann vorwärts zum nächsten Platz; hält an, wenn jemand im Weg ist.
// Die Stellplätze liegen in einer Reihe (x = reihe), der Stapler nimmt sie von Osten auf (Blick nach −x).

const GABEL = 1.72;      // Mitte Stapler → Mitte Palette
const RAUS = 1.2;        // so weit gerade zurück, bis die Gabel frei ist
const R = 2.2;           // Wendekreis
const NAH = 45;          // ab hier das volle Modell (m)
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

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
  /** reihe: x der Paletten, platz: drei Stellplätze (z) nebeneinander, Y: Boden, ruhe: zusätzliche Pause zwischen den Fahrten (s), kabine/lack: Ausführung */
  constructor({ scene, world, Y, reihe, platz, ruhe = 0, kabine = false, lack = '#e0a81c' }) {
    this.ruhe = ruhe;
    this.warte = false;   // Auto in der Nähe: nicht losfahren
    this.Y = Y;
    this.reihe = reihe;
    this.plaetze = platz;
    this.xs = reihe + GABEL;
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.1 });
    this.obj = new THREE.Group();
    this.obj.rotation.order = 'YXZ';
    const teile = staplerTeile(kabine, lack);
    this.rumpf = maschinenNetz(teile.rumpf, this.obj);
    this.fern = maschinenNetz(teile.fern, this.obj);
    // Hubmast: kippt um die Vorderachse, inneres Gerüst und Gabel fahren hoch
    this.mast = new THREE.Group();
    this.mast.position.set(0, KIPP.y, KIPP.z);
    this.obj.add(this.mast);
    [this.aussen, this.innen, this.gabel] = [teile.aussen, teile.innen, teile.gabel].map((t) => { const m = maschinenNetz(t, this.mast); m.position.set(0, -KIPP.y, -KIPP.z); return m; });
    this.vorn = maschinenNetz(teile.vorn, this.obj);
    this.vorn.position.set(0, VORN.r, VORN.z);
    this.hinten = teile.hinten.map((t, i) => { const m = maschinenNetz(t, this.obj); m.position.set((i ? -1 : 1) * HINTEN.x, HINTEN.r, HINTEN.z); m.rotation.order = 'YXZ'; return m; });
    this.lenkrad = maschinenNetz(teile.lenkrad, this.obj);
    this.lenkrad.position.set(LENKRAD.x, LENKRAD.y, LENKRAD.z);
    this.lenkrad.rotation.set(-LENKRAD.neig, 0, 0);
    this.klein = [this.innen, this.lenkrad];
    this.kipp = 0;
    scene.add(this.obj);
    const mesh = (geo, parent) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; m.userData.outdoor = true; m.rotation.order = 'YXZ'; parent.add(m); return m; };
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
    p.m.rotation.set(0, -Math.PI / 2, 0);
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
    // beladen fährt er mit leicht nach hinten geneigtem Mast
    this.kipp += clamp((this.trag && this.hubZiel > 0.1 && this.hub > 0.12 ? -0.07 : 0) - this.kipp, -dt * 0.12, dt * 0.12);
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
    this.gabel.position.y = this.hub - KIPP.y;
    this.innen.position.y = Math.max(0, this.hub - 0.08) * 0.5 - KIPP.y;
    this.mast.rotation.x = this.kipp;
    const dreh = (this.rueck ? -1 : 1) * this.v * dt;
    this.vorn.rotation.x += dreh / VORN.r;
    for (const m of this.hinten) { m.rotation.x += dreh / HINTEN.r; m.rotation.y = this.lenk; }
    this.lenkrad.rotation.y = -this.lenk * 2.6;
    this.lage(this.col, this.x + fx * 0.05, this.z + fz * 0.05, fx, fz, this.Y - 0.5, this.Y + 2.48);
    if (this.trag) {
      const px = this.x + fx * GABEL;
      const pz = this.z + fz * GABEL;
      const c = Math.cos(this.kipp); const n = Math.sin(this.kipp);
      const ly = this.hub - KIPP.y; const lz = GABEL - KIPP.z;
      const vor = KIPP.z + ly * n + lz * c;
      this.trag.m.position.set(this.x + fx * vor, this.Y + KIPP.y + ly * c - lz * n, this.z + fz * vor);
      this.trag.m.rotation.set(this.kipp, this.h, 0);
      this.lage(this.trag.col, px, pz, fx, fz, this.Y - 0.5, this.Y + 1.3);
    }
  }

  /** an: überhaupt zeigen; d: Abstand zur Kamera (weit weg reicht die einfache Fassung) */
  zeige(an, d = 0) {
    this.obj.visible = an;
    const nah = d < (this.rumpf.visible ? NAH + 5 : NAH);
    this.rumpf.visible = nah;
    this.fern.visible = !nah;
    for (const m of this.klein) m.visible = nah;
    for (const p of this.paletten) p.m.visible = an;
  }
}

export { SITZ };
