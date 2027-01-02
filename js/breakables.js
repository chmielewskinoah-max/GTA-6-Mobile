import * as THREE from 'three';
import { teileEcken } from './sparsam.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Zerbrechliche Dinge: Laternen, Ampeln, Zäune, Hecken, Briefkästen, Hydranten, Bänke,
// Mülltonnen, Schilder und Zapfsäulen. Fährt ein Auto schnell genug dagegen, brechen sie,
// fliegen als Trümmerteil weg und verschwinden nach ein paar Sekunden. Erst beim
// Neuladen der Welt sind sie wieder da. Langsam dagegen = festes Hindernis (Delle).

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const CELL = 10;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();
const UP = new THREE.Vector3(0, 1, 0);
const rnd = Math.random;
const key = (i, j) => i * 100003 + j;

// ---------------------------------------------------------------- Geometrie-Helfer (Vertexfarben)

export function paintGeo(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  _c.set(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { col[i * 3] = _c.r; col[i * 3 + 1] = _c.g; col[i * 3 + 2] = _c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  if (g.attributes.uv) g.deleteAttribute('uv');
  return g;
}
const box = (w, h, d, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), hex);
const cyl = (r0, r1, h, seg, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.CylinderGeometry(r0, r1, h, seg).translate(x, y + h / 2, z), hex);
const merge = (list) => mergeGeometries(list);

/** Geometrien der Stadtmöbel (Ursprung = Fußpunkt) */
export const PROP_GEOS = {
  hydrant: () => merge([
    cyl(0.19, 0.2, 0.06, 12, '#8e1d1f'),
    cyl(0.13, 0.14, 0.55, 12, '#b8262a', 0, 0.06),
    cyl(0.15, 0.15, 0.05, 12, '#8e1d1f', 0, 0.5),
    paintGeo(new THREE.SphereGeometry(0.11, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.55, 0), '#b8262a'),
    box(0.4, 0.09, 0.09, '#9b1f22', 0, 0.34),
    box(0.09, 0.09, 0.3, '#9b1f22', 0, 0.34, 0.05),
  ]),
  bench: () => merge([
    box(1.6, 0.06, 0.42, '#8a6040', 0, 0.42),
    box(1.6, 0.06, 0.05, '#8a6040', 0, 0.56, -0.2),
    box(1.6, 0.06, 0.05, '#8a6040', 0, 0.7, -0.21),
    box(1.6, 0.06, 0.05, '#8a6040', 0, 0.84, -0.22),
    box(0.06, 0.42, 0.42, '#2b2d30', -0.7),
    box(0.06, 0.42, 0.42, '#2b2d30', 0.7),
    box(0.06, 0.5, 0.05, '#2b2d30', -0.7, 0.45, -0.22),
    box(0.06, 0.5, 0.05, '#2b2d30', 0.7, 0.45, -0.22),
  ]),
  trash: () => merge([
    cyl(0.24, 0.22, 0.82, 12, '#2f4a3a'),
    cyl(0.27, 0.27, 0.06, 12, '#1f2f26', 0, 0.82),
    box(0.16, 0.12, 0.02, '#c8c8c0', 0, 0.5, 0.235),
  ]),
  sign: () => merge([
    cyl(0.035, 0.04, 2.45, 8, '#8b9094'),
    box(0.56, 0.56, 0.03, '#1f4fa0', 0, 1.9),
    box(0.58, 0.58, 0.02, '#e9ecef', 0, 1.89, -0.025),
    // „P“ aus Balken
    box(0.07, 0.38, 0.01, '#ffffff', -0.09, 1.99, 0.02),
    box(0.2, 0.065, 0.01, '#ffffff', -0.01, 2.31, 0.02),
    box(0.2, 0.065, 0.01, '#ffffff', -0.01, 2.13, 0.02),
    box(0.065, 0.2, 0.01, '#ffffff', 0.09, 2.15, 0.02),
  ]),
  mailboxPost: () => box(0.08, 1.05, 0.08, '#444444'),
  mailboxBox: () => box(0.32, 0.25, 0.5, '#ffffff', 0, 1.05),
  pump: () => merge([box(0.75, 1.75, 0.5, '#e8e8e4'), box(0.78, 0.35, 0.53, '#c8302c', 0, 1.6), box(0.5, 0.4, 0.02, '#20262c', 0, 1.05, 0.26), box(0.5, 0.4, 0.02, '#20262c', 0, 1.05, -0.26)]),
};

// ---------------------------------------------------------------- Verwaltung

export class Breakables {
  constructor(scene, pools = null) {
    this.pools = pools;
    this.scene = scene;
    this.items = [];
    this.grid = new Map();
    this.kinds = new Map();
    this.fx = null;
    this.traffic = null;
    this.onExplosion = null;   // (x, y, z, power) – Zapfsäule explodiert
    this.onBreak = null;       // (item) – z. B. Ampel kaputt
    this.onKlang = null;       // (Art, x, y, z, Stärke) – Scheppern von Zaun, Tor, Schranke
    this.auge = null;          // Kamera-Position: abgerissene Zäune stehen erst wieder, wenn man weit weg ist
    this.kaputt = [];          // Zäune und Tore, die später wieder aufgestellt werden
    this.kaputtT = 0;
    this.active = [];          // Wasserfontänen, Brände
    this.pieceMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
    this.pieceGeos = new Map();
  }

  /** Instanzierte Art anlegen (Geometrie mit Vertexfarben). colorable: Farbe je Instanz, fern: einfache Form ab 60 m. */
  kind(name, geo, { material = null, shadow = true, colorable = false, fern = null } = {}) {
    if (!this.kinds.has(name)) {
      this.kinds.set(name, { geo, material: material || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 }), shadow, colorable, fern, mats: [], colors: [], mesh: null });
    }
    return this.kinds.get(name);
  }

  /** Instanz einer Art vormerken; gibt einen Verweis [Art, Index] zurück. */
  inst(name, matrix, color = null) {
    const k = this.kinds.get(name);
    k.mats.push(matrix.clone());
    k.colors.push(color);
    return [k, k.mats.length - 1];
  }

  /**
   * Zerbrechliches Ding eintragen.
   * it: { type, x, z, y, ux, uz (Längsrichtung), hl, hw (halbe Länge/Breite), h (Höhe), thr (Tempo zum Brechen, m/s),
   *       mass, refs: [[Art|Mesh, Index]], piece: Geometrie (Ursprung Fußpunkt) oder null, rot, col (Collider) }
   * colliders: Liste der Welt (der Collider wird angelegt, falls keiner übergeben wird)
   */
  add(it, colliders, cam = false) {
    it.ux ??= 1;
    it.uz ??= 0;
    it.broken = false;
    if (!it.col) {
      const ex = Math.abs(it.ux) * it.hl + Math.abs(it.uz) * it.hw;
      const ez = Math.abs(it.uz) * it.hl + Math.abs(it.ux) * it.hw;
      it.col = {
        obb: true, cx: it.x, cz: it.z, ux: it.ux, uz: it.uz, hl: it.hl, hw: it.hw,
        minX: it.x - ex, maxX: it.x + ex, minZ: it.z - ez, maxZ: it.z + ez, minY: it.y - 1, maxY: it.y + it.h, cam, camPush: !cam,
      };
      colliders.push(it.col);
    }
    it.col.brk = it;
    this.items.push(it);
    const r = Math.max(it.hl, it.hw) + 3;
    for (let i = Math.floor((it.x - r) / CELL); i <= Math.floor((it.x + r) / CELL); i++) {
      for (let j = Math.floor((it.z - r) / CELL); j <= Math.floor((it.z + r) / CELL); j++) {
        const k = key(i, j);
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(it);
      }
    }
    return it;
  }

  /** Nach dem Aufbau der Welt: Instanzen erzeugen. */
  build() {
    for (const k of this.kinds.values()) {
      if (!k.mats.length) continue;
      if (this.pools) {
        // nur Teile im Bild zeichnen, kleine Sachen in der Ferne weglassen (instpool.js)
        k.geo.computeBoundingBox();
        const bb = k.geo.boundingBox;
        const cy = (bb.min.y + bb.max.y) / 2;
        const r = Math.max(Math.hypot(bb.max.x, bb.max.z), Math.hypot(bb.min.x, bb.min.z), Math.hypot(bb.max.x, bb.min.z), Math.hypot(bb.min.x, bb.max.z));
        const R = Math.hypot(r, (bb.max.y - bb.min.y) / 2);
        k.mesh = this.pools.add({ n: k.mats.length, cy, r: R, far: R < 1.3 && !k.colorable ? 280 : Infinity, lod: k.fern ? 60 : 0, parts: [{ hi: k.geo, lo: k.fern, mat: k.material, shadow: k.shadow, colored: k.colorable }] });
        k.mats.forEach((m, i) => k.mesh.setMatrixAt(i, m));
        if (k.colorable) k.colors.forEach((c, i) => k.mesh.setColorAt(i, _c.set(c ?? 0xffffff)));
        k.mats = null;
        continue;
      }
      const mesh = new THREE.InstancedMesh(teileEcken(k.geo, true), k.material, k.mats.length);
      k.mats.forEach((m, i) => mesh.setMatrixAt(i, m));
      if (k.colorable) k.colors.forEach((c, i) => mesh.setColorAt(i, _c.set(c ?? 0xffffff)));
      mesh.castShadow = k.shadow;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.scene.add(mesh);
      k.mesh = mesh;
      k.mats = null;
    }
    // Trümmer-Material einmal benutzen (kein Ruckeln beim ersten Unfall)
    const tri = paintGeo(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, -400, 0, 0, -400, 0, 0, -400, 0], 3)), '#fff');
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    const warm = new THREE.Mesh(tri, this.pieceMat);
    warm.frustumCulled = false;
    warm.castShadow = true;
    warm.userData.warmUp = true; // nach dem Laden ausgeblendet (main.js)
    this.scene.add(warm);
  }

  near(x, z) {
    return this.grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || [];
  }

  /** Auto (Kreis um p mit Radius r) berührt zerbrechliche Dinge: ab genug Tempo brechen sie. */
  sweepCar(c, p, r, traffic) {
    const list = this.near(p.x, p.z);
    if (!list.length) return;
    const sp = Math.hypot(c.speed || 0, c.slip || 0);
    if (sp < 1.5) return;
    for (const it of list) {
      if (it.broken) continue;
      if (p.y > it.y + it.h || p.y < it.y - 1.5) continue;
      const dx = p.x - it.x;
      const dz = p.z - it.z;
      const lx = dx * it.ux + dz * it.uz;
      const lz = -dx * it.uz + dz * it.ux;
      if (Math.abs(lx) > it.hl + r + 0.05 || Math.abs(lz) > it.hw + r + 0.05) continue;
      if (sp < it.thr) continue; // zu langsam: festes Hindernis
      const vel = traffic.damage.velocity(c, _v);
      const M = traffic.massOf(c).m;
      // Auto verliert etwas Tempo, kleine Delle vorne
      const keep = M / (M + it.mass * 1.6);
      c.speed *= keep;
      if (c.slip) c.slip *= keep;
      if (it.mass > 25) {
        traffic.damage.impact(c, { speed: Math.min(9, sp * it.mass / (it.mass + 260)), x: it.x, z: it.z, nx: -vel.x / sp, nz: -vel.z / sp, source: 'prop', y: Math.min(0.9, it.h * 0.5) });
      }
      this.breakItem(it, vel.x, vel.z, sp);
    }
  }

  /** Druckwelle: alles im Umkreis bricht. */
  blast(x, z, R, power = 1) {
    for (const it of this.items) {
      if (it.broken) continue;
      const dx = it.x - x;
      const dz = it.z - z;
      if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
      const d = Math.hypot(dx, dz);
      if (d > R) continue;
      const k = 1 - d / R;
      if (k * 22 * power < it.thr * 0.8) continue;
      const v = k * 14 * power;
      this.breakItem(it, (dx / (d || 1)) * v, (dz / (d || 1)) * v, v, true);
    }
  }

  breakItem(it, vx, vz, sp, blast = false) {
    if (it.broken) return;
    it.broken = true;
    const col = it.col;
    col.solid = false;
    col.cam = false;
    col.camPush = false;
    if (it.wieder) {
      it.alt = (it.refs || []).map(([k, i]) => { const m = new THREE.Matrix4(); (k.mesh || k).getMatrixAt(i, m); return m; });
      it.seit = 0;
      this.kaputt.push(it);
    }
    for (const [k, i] of it.refs || []) {
      const mesh = k.mesh || k;
      mesh.setMatrixAt(i, HIDDEN);
      mesh.instanceMatrix.needsUpdate = true;
    }
    it.hide?.();
    it.bruch?.(vx, vz);
    if (it.klang) this.onKlang?.(it.klang, it.x, it.y + it.h / 2, it.z, Math.min(1, 0.45 + sp / 22));
    const fx = this.fx;
    if (!fx) return;
    const y = it.y;
    // Trümmerteil fliegt weg
    if (it.piece) {
      const geo = typeof it.piece === 'function' ? it.piece() : it.piece;
      const mesh = new THREE.Mesh(geo, it.pieceMat || this.pieceMat);
      mesh.castShadow = true;
      // Schwerpunkt: Geometrie dorthin verschieben
      if (!geo.boundingBox) geo.computeBoundingBox();
      const ctr = geo.boundingBox.getCenter(new THREE.Vector3());
      const g2 = geo.clone().translate(-ctr.x, -ctr.y, -ctr.z);
      if (typeof it.piece === 'function') geo.dispose();
      mesh.geometry = g2;
      _q.setFromAxisAngle(UP, it.rot || 0);
      const p0 = ctr.clone().applyQuaternion(_q).add(_v.set(it.x, y, it.z));
      const vy = blast ? 3 + sp * 0.4 : 1.2 + sp * 0.18;
      // Umkippen: Drehung um die Achse quer zur Stoßrichtung (oben bleibt zurück)
      const l = Math.hypot(vx, vz) || 1;
      const tip = (sp / Math.max(1, it.h)) * 0.8;
      const w = new THREE.Vector3(vz / l, 0, -vx / l).multiplyScalar(-tip).add(new THREE.Vector3((rnd() - 0.5) * 2, (rnd() - 0.5) * 3, (rnd() - 0.5) * 2));
      fx.pieces.add(mesh, {
        p: p0, q: _q, v: new THREE.Vector3(vx * (blast ? 1 : 0.9), vy, vz * (blast ? 1 : 0.9)), w,
        life: (it.wieder ? 13 : 5) + rnd() * 2, mass: it.mass, bounce: 0.2,
        onEnd: () => g2.dispose(),
        onHit: (pc, s) => {
          if (s > 4 && it.metal) fx.sparks(pc.p.x, pc.p.y, pc.p.z, 3, { speed: 2 });
          // Blech und Draht scheppern bei jedem Aufschlag nach
          if (it.klang && s > 1.6 && pc.life < (pc.klangT ?? Infinity) - 0.22) { pc.klangT = pc.life; this.onKlang?.('rasseln', pc.p.x, pc.p.y, pc.p.z, Math.min(1, s / 7)); }
        },
      });
    }
    // Effekte je Art
    const t = it.type;
    if (t === 'lamp' || t === 'signal') {
      fx.sparks(it.x, y + 0.4, it.z, 14, { speed: 4 });
      fx.glass(it.x, y + (t === 'lamp' ? 5.6 : 3.2), it.z, 10, 0, 0, null);
      fx.dust(it.x, y, it.z, 3, 0.6);
    } else if (t === 'fence') {
      fx.debris(it.x, y + 0.6, it.z, 8, { color: [0x8b6e50, 0x6b5440], size: 0.12, long: 3, flat: 0.5, speed: 2 + sp * 0.25, up: 3, life: 6, vx: vx * 0.3, vz: vz * 0.3 });
    } else if (t === 'zaun' || t === 'schranke') {
      fx.sparks(it.x, y + 0.7, it.z, 10, { speed: 3 });
      fx.dust(it.x, y, it.z, 2, 0.5);
    } else if (t === 'hedge') {
      fx.leaves(it.x, y + 0.5, it.z, 26, 0x3f6a2e);
      fx.debris(it.x, y + 0.5, it.z, 8, { color: [0x3f6a2e, 0x2f5222, 0x5b4630], size: 0.1, speed: 2 + sp * 0.2, up: 3, life: 6, vx: vx * 0.3, vz: vz * 0.3 });
    } else if (t === 'hydrant') {
      this.active.push({ type: 'water', x: it.x, y: y + 0.15, z: it.z, t: 10, acc: 0 });
      fx.debris(it.x, y + 0.3, it.z, 5, { color: [0x9b1f22, 0x6d6d6d], size: 0.08, speed: 3, up: 3, life: 6 });
    } else if (t === 'pump') {
      // erst läuft Benzin aus und fängt Feuer, dann fliegt die Säule in die Luft:
      // angefahren nach gut 2,5 s (Zeit zum Wegfahren), durch eine Druckwelle schneller (Kettenreaktion)
      fx.sparks(it.x, y + 0.8, it.z, 20, { speed: 4 });
      const t0 = blast ? 0.5 + rnd() * 0.7 : 2.6;
      this.active.push({ type: 'boom', x: it.x, y, z: it.z, t: t0, t0, acc: 0 });
    } else if (t === 'trash') {
      fx.debris(it.x, y + 0.5, it.z, 10, { color: [0xe8e4d8, 0xc9b28a, 0x7c9a5a, 0x3a3a3a], size: 0.08, flat: 0.15, speed: 2 + sp * 0.2, up: 3.5, life: 7, vx: vx * 0.4, vz: vz * 0.4 });
    } else {
      fx.debris(it.x, y + 0.4, it.z, 5, { color: [0x8a6040, 0x2b2d30, 0x8b9094], size: 0.08, speed: 2 + sp * 0.2, up: 3, life: 6 });
    }
    this.onBreak?.(it);
  }

  /** Abgerissene Zäune und Tore stehen wieder: nach einer Weile, außer Sichtweite, wenn nichts mehr im Weg ist. */
  aufstellen(dt) {
    if ((this.kaputtT -= dt) > 0) return;
    this.kaputtT = 1;
    const A = this.auge;
    for (let n = this.kaputt.length - 1; n >= 0; n--) {
      const it = this.kaputt[n];
      it.seit += 1;
      if (it.seit < 40 || !A || Math.hypot(A.x - it.x, A.z - it.z) < 90) continue;
      const T = this.traffic;
      const frei = (c) => (c.parked || c.active) && Math.hypot(c.x - it.x, c.z - it.z) < it.hl + 3.2;
      if (T && (T.parked.some(frei) || T.cars.some(frei))) continue;
      this.kaputt.splice(n, 1);
      this.heilen(it);
    }
  }

  heilen(it) {
    it.broken = false;
    it.col.solid = true;
    it.refs.forEach(([k, i], j) => {
      const mesh = k.mesh || k;
      mesh.setMatrixAt(i, it.alt[j]);
      mesh.instanceMatrix.needsUpdate = true;
    });
    it.alt = null;
    it.heil?.();
  }

  update(dt) {
    if (this.kaputt.length) this.aufstellen(dt);
    const fx = this.fx;
    if (!fx) return;
    for (let i = this.active.length - 1; i >= 0; i--) {
      const a = this.active[i];
      a.t -= dt;
      if (a.type === 'water') {
        // Wasserfontäne aus dem abgebrochenen Hydranten
        a.acc += dt * 30;
        const s = Math.min(1, a.t / 3) * 1.1;
        while (a.acc > 1) { a.acc--; fx.water(a.x, a.y, a.z, s); }
      } else if (a.type === 'boom' && a.t > 0) {
        // auslaufendes Benzin brennt immer heftiger
        const k = 1 - a.t / a.t0;
        a.acc += dt * (6 + 22 * k);
        while (a.acc > 1) { a.acc--; fx.fire(a.x + (rnd() - 0.5) * (0.6 + k), a.y + 0.1, a.z + (rnd() - 0.5) * (0.6 + k), { size: 0.5 + k * 0.8 }); }
        if (rnd() < dt * 4) fx.sparks(a.x, a.y + 0.9, a.z, 3, { speed: 2 });
        fx.fireGlow(a.x, a.y + 0.8, a.z, 0.3 + k * 0.6);
      } else if (a.type === 'boom') {
        // Zapfsäule fliegt in die Luft und brennt eine Weile
        fx.explosion(a.x, a.y, a.z, 0.9, [0xe8e8e4, 0xc8302c, 0x20262c]);
        this.onExplosion?.(a.x, a.y + 0.6, a.z, 0.9);
        this.active.push({ type: 'fire', x: a.x, y: a.y, z: a.z, t: 14, acc: 0 });
        this.active.splice(i, 1);
        continue;
      } else if (a.type === 'fire') {
        const k = Math.min(1, a.t / 4);
        a.acc += dt * 18 * k;
        while (a.acc > 1) { a.acc--; fx.fire(a.x + (rnd() - 0.5) * 0.8, a.y + 0.2, a.z + (rnd() - 0.5) * 0.8, { size: 0.9 + k * 0.6 }); }
        if (rnd() < dt * 6 * k) fx.smoke(a.x, a.y + 1.4, a.z, { dark: 1.6, s0: 0.8, s1: 4, life: 4, a: 0.5, vy: 2 });
        fx.fireGlow(a.x, a.y + 1.2, a.z, 0.5 + k * 0.7);
      }
      if (a.t <= 0) this.active.splice(i, 1);
    }
  }
}

export { HIDDEN as BRK_HIDDEN };
