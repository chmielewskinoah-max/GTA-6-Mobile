import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCK, HALF_BLOCKS } from './world.js';
import { inTown } from './city/where.js';
import { buildTemplate } from './character.js';
import { box, cyl, tint, at as move } from './carkit.js';
import { canvasTexture, glowTexture } from './textures.js';

// Kleine Szenen am Straßenrand: Paketbote lädt aus, Panne mit Warnblinker und Warndreieck,
// Polizeikontrolle mit Blaulicht. Immer nur eine gleichzeitig, in der Nähe des Spielers und so
// aufgebaut, dass man das Erscheinen nicht sieht. Alle Netze gibt es einmal und sie werden
// wiederverwendet; die Autos kommen aus dem Verkehrs-Vorrat.

const EDGE = HALF_BLOCKS * BLOCK;
const PARK = 4.85;           // Mitte der Parkspur (wie traffic.js)
const KERB = 6;              // Bordstein
const SUV = 5;               // Automodell der Polizei
const END = 158;             // so weit weg wird abgebaut
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

/** Lieferwagen: Laderaum hinten offen, Nase nach +z, Räder auf y = 0. */
function vanGeometry() {
  const W = '#f1efe8';
  const OR = '#e8722a';
  const DK = '#26282c';
  const g = [];
  const add = (geo, hex) => g.push(tint(geo, hex));
  const b = (w, h, d, hex, x, y, z, rx = 0) => add(move(box(w, h, d), x, y, z, rx), hex);
  // Rahmen, Laderaum (Boden, Dach, Seiten, Trennwand)
  b(1.9, 0.16, 5.3, DK, 0, 0.42, 0);
  b(2.0, 0.08, 3.5, '#8b8f94', 0, 0.56, -1.05);
  b(2.0, 0.08, 3.5, W, 0, 2.5, -1.05);
  for (const s of [-1, 1]) {
    b(0.07, 1.95, 3.5, W, s * 0.97, 1.5, -1.05);
    b(0.075, 0.2, 3.5, OR, s * 0.971, 0.95, -1.05);
    // offene Hecktüren, nach außen geklappt
    b(0.06, 1.85, 0.92, W, s * 1.04, 1.5, -3.27);
    b(0.05, 0.5, 0.6, '#1f2a33', s * 1.08, 2.0, -3.27);
    // Rückleuchten, Schmutzfänger, Trittstufe
    b(0.1, 0.42, 0.05, '#b0141c', s * 0.94, 1.15, -2.82);
    b(0.3, 0.3, 0.04, DK, s * 0.75, 0.35, -2.3);
  }
  b(1.9, 1.9, 0.06, '#c9c7c0', 0, 1.5, 0.66);
  b(1.95, 0.12, 0.22, DK, 0, 0.45, -2.92);
  // Pakete im Laderaum
  for (const [x, y, z, w, h, d] of [[-0.6, 0.85, 0.1, 0.6, 0.5, 0.6], [0.1, 0.8, 0.2, 0.5, 0.4, 0.5], [0.62, 0.9, 0.05, 0.5, 0.6, 0.7], [-0.55, 1.3, 0.1, 0.5, 0.4, 0.5], [0.6, 1.4, 0.1, 0.45, 0.4, 0.5], [-0.6, 0.8, -0.8, 0.5, 0.4, 0.5], [0.65, 0.78, -1.1, 0.4, 0.36, 0.5]]) b(w, h, d, x * 7 % 2 > 0 ? '#b98a55' : '#c79a63', x, y, z);
  // Fahrerhaus: Seitenprofil als Prisma
  const prof = new THREE.Shape();
  prof.moveTo(0.62, 0.5);
  prof.lineTo(2.62, 0.5); prof.lineTo(2.68, 0.78); prof.lineTo(2.6, 1.12); prof.lineTo(2.1, 1.32); prof.lineTo(1.42, 2.3); prof.lineTo(1.1, 2.5); prof.lineTo(0.62, 2.54);
  const cab = new THREE.ExtrudeGeometry(prof, { depth: 1.98, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(0.99, 0, 0);
  add(cab, W);
  // Windschutzscheibe, Seitenfenster, Grill, Stoßstange, Scheinwerfer, Spiegel
  const ang = Math.atan2(0.68, 0.98);
  b(1.74, 1.02, 0.03, '#17212a', 0, 1.82, 1.775, -ang);
  for (const s of [-1, 1]) {
    b(0.03, 0.62, 0.72, '#17212a', s * 0.995, 1.86, 1.08);
    b(0.03, 0.03, 1.0, '#b9b7b0', s * 0.996, 1.36, 1.1);
    b(0.3, 0.2, 0.05, '#f7f0d8', s * 0.72, 0.98, 2.63);
    b(0.12, 0.32, 0.2, DK, s * 1.12, 1.72, 1.72);
    b(0.02, 0.2, 2.0, OR, s * 0.996, 0.95, 1.62);
  }
  b(1.1, 0.2, 0.04, DK, 0, 0.96, 2.645);
  b(2.0, 0.26, 0.2, DK, 0, 0.56, 2.66);
  for (const z of [1.85, -1.75]) {
    for (const s of [-1, 1]) {
      add(move(cyl(0.36, 0.36, 0.24, 18), s * 0.86, 0.36, z, 0, 0, Math.PI / 2), '#141517');
      add(move(cyl(0.19, 0.19, 0.25, 12), s * 0.862, 0.36, z, 0, 0, Math.PI / 2), '#a9adb2');
    }
  }
  return mergeGeometries(g);
}

export class Scenes {
  constructor({ scene, renderer, world, traffic, npcs, player, camera, dayNight, dots, fx, carCtl }) {
    Object.assign(this, { scene, world, traffic, npcs, player, camera, dayNight, fx, carCtl });
    this.t = 6;
    this.now = null;
    this.frustum = new THREE.Frustum();
    this.m = new THREE.Matrix4();
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 });
    const mesh = (geo, material, parent = scene) => {
      const m = new THREE.Mesh(geo, material);
      m.visible = false;
      m.userData.outdoor = true;
      parent.add(m);
      return m;
    };
    // Lieferwagen mit Aufschrift
    this.van = mesh(vanGeometry(), mat);
    this.van.castShadow = true;
    const logo = canvasTexture(renderer, 512, 256, (g, w, h) => {
      g.fillStyle = '#f1efe8'; g.fillRect(0, 0, w, h);
      g.fillStyle = '#e8722a'; g.beginPath(); g.ellipse(92, 128, 62, 52, 0, 0, 7); g.fill();
      g.fillStyle = '#26282c'; g.beginPath(); g.arc(92, 74, 26, Math.PI, 0); g.fill(); g.fillRect(89, 78, 6, 102);
      for (const [x, y] of [[64, 112], [120, 112], [70, 150], [114, 150]]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
      g.font = 'bold 62px sans-serif'; g.fillText('Paket-', 176, 108); g.fillText('Käfer', 176, 176);
      g.font = '26px sans-serif'; g.fillText('krabbelt bis zur Tür', 176, 218);
    });
    const plate = new THREE.PlaneGeometry(2.3, 1.15);
    const plates = mergeGeometries([1, -1].map((s) => plate.clone().rotateY((s * Math.PI) / 2).translate(s * 1.012, 1.72, -1.1)));
    const sign = new THREE.Mesh(plates, new THREE.MeshStandardMaterial({ map: logo, roughness: 0.6 }));
    this.van.add(sign);
    this.vanCol = { obb: true, cx: 0, cz: 0, ux: 0, uz: 1, hl: 2.85, hw: 1, minX: 0, maxX: 0, minZ: 0, maxZ: 0, minY: -50, maxY: -49, cam: true, camPush: false };
    world.addDynamic?.(this.vanCol);
    // Pakete: eins in der Hand, der Stapel an der Hauswand
    const parcel = tint(box(0.44, 0.34, 0.36), '#bd8f5a');
    const tape = tint(box(0.07, 0.345, 0.365), '#e0cfa8');
    const pg = mergeGeometries([parcel, tape]);
    this.parcel = mesh(pg, mat);
    this.stack = new THREE.InstancedMesh(pg, mat, 6);
    this.stack.count = 0;
    this.stack.visible = false;
    this.stack.castShadow = true;
    this.stack.frustumCulled = false;
    this.stack.userData.outdoor = true;
    scene.add(this.stack);
    // Warndreieck
    const tri = [];
    for (let k = 0; k < 3; k++) tri.push(tint(box(0.56, 0.07, 0.03).translate(0, -0.16, 0).rotateZ((k * 2 * Math.PI) / 3).translate(0, 0.24, 0), '#ff3a22'));
    tri.push(tint(box(0.5, 0.02, 0.2).translate(0, 0.01, 0), '#2b2d30'));
    this.triangle = mesh(mergeGeometries(tri), new THREE.MeshBasicMaterial({ vertexColors: true }));
    // Blaulichtbalken (folgt dem Polizeiauto, auch wenn der Spieler es nimmt)
    const bar = [tint(box(1.15, 0.05, 0.3), '#1c1d20'), tint(box(0.3, 0.12, 0.26).translate(0, 0.085, 0), '#e9ecef')];
    for (const s of [-1, 1]) bar.push(tint(box(0.4, 0.13, 0.27).translate(s * 0.37, 0.09, 0), '#1f4fd8'));
    this.bar = mesh(mergeGeometries(bar), mat);
    this.blueMat = new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0x2a5cff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 });
    this.blue = mesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), this.blueMat);
    this.blue.renderOrder = 2;
    this.roof = this.roofOf(SUV);
    this.police = null;
    // Kleidung: Bote und Polizei
    const worn = (o) => buildTemplate({ body: 'm', height: 1, skin: '#d9a47c', hair: { style: 'short', color: '#2b1d14' }, beard: null, shoes: { type: 'boots', color: '#1c1c1c', sole: '#2c2c2c' }, ...o });
    this.looks = {
      courier: worn({ top: { type: 'tee', color: '#e8722a', color2: '#26282c' }, bottom: { type: 'shorts', color: '#3a3d42' }, extras: { cap: '#26282c' } }),
      officer: worn({ top: { type: 'longsleeve', color: '#1d2b4a', color2: '#1d2b4a' }, bottom: { type: 'pants', color: '#16213a' }, extras: { cap: '#16213a' } }),
      officer2: worn({ skin: '#8d5a3a', top: { type: 'longsleeve', color: '#1d2b4a', color2: '#1d2b4a' }, bottom: { type: 'pants', color: '#16213a' }, extras: { cap: '#16213a', sunglasses: true } }),
    };
    dots.sources.push((d) => this.lights(d));
  }

  /** Dachhöhe eines Modells über dem Fahrersitz. */
  roofOf(type) {
    const T = this.traffic.types[type];
    let y = 1.2;
    for (const g of [T.lo.paint, T.lo.glass]) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) if (Math.abs(p.getZ(i) - T.seat.z + 0.1) < 0.45 && Math.abs(p.getX(i)) < 0.3) y = Math.max(y, p.getY(i));
    }
    return { y, z: T.seat.z - 0.1 };
  }

  // ---------------------------------------------------------------- Ort finden

  hidden(x, z, r = 6) {
    const c = this.camera.position;
    const y = this.world.city ? this.world.groundHeightAt(x, z) : 0;
    _s.center.set(x, y + 1.2, z);
    _s.radius = r;
    if (!this.frustum.intersectsSphere(_s)) return true;
    // im Bild, aber hinter einem Haus?
    if (Math.hypot(x - c.x, z - c.z) < 30) return false;
    for (const o of [-r * 0.7, 0, r * 0.7]) {
      const dx = z - c.z;
      const dz = c.x - x;
      const l = Math.hypot(dx, dz) || 1;
      if (!this.world.segmentHit(c.x, c.y, c.z, x + (dx / l) * o, y + 2, z + (dz / l) * o)) return false;
    }
    return true;
  }

  /** Freie Stelle in der Parkspur: len Meter Platz. */
  spot(len) {
    const pp = this.player.position;
    const city = this.world.city;
    if (!inTown(pp.x, pp.z, 30)) return null;
    for (let tries = 0; tries < 26; tries++) {
      let x; let z; let heading;
      let y = 0;
      let n; // zum Gehweg
      if (city) {
        const q = city.lanes.pick(pp.x, pp.z, 118, Math.random);
        if (!q || !q.e.line.park || q.e.line.stub || q.e.road || q.e.line.id === 'sternplatz') continue;
        const { e, s } = q;
        if (s < e.m0 + 9 + len / 2 || s > e.len - e.m1 - 9 - len / 2) continue;
        const p = city.lanes.at(e, s, Math.random() < 0.5 ? 1 : -1, e.line.park, {});
        ({ x, z } = p);
        y = city.H(x, z);
        heading = Math.atan2(p.tx, p.tz);
        n = [-Math.cos(heading), Math.sin(heading)];
        // eben genug und gerade genug?
        const g = [Math.sin(heading) * len / 2, Math.cos(heading) * len / 2];
        if (Math.abs(city.H(x + g[0], z + g[1]) - city.H(x - g[0], z - g[1])) > len * 0.02) continue;
        const r = city.lanes.at(e, s + len / 2, 1, 0, {});
        if (Math.abs(r.tx * p.tz - r.tz * p.tx) > 0.06) continue;
      } else {
        const axis = Math.random() < 0.5 ? 'x' : 'z';
        const across = axis === 'z' ? pp.x : pp.z;
        const along = axis === 'z' ? pp.z : pp.x;
        const line = THREE.MathUtils.clamp(Math.round(across / BLOCK + rnd(-1.6, 1.6)), -HALF_BLOCKS, HALF_BLOCKS) * BLOCK;
        const seg = THREE.MathUtils.clamp(Math.floor(along / BLOCK + rnd(-2, 2)), -HALF_BLOCKS, HALF_BLOCKS - 1) * BLOCK;
        const side = Math.random() < 0.5 ? 1 : -1;
        if (Math.abs(line) === EDGE && Math.sign(line) === side) continue;
        const s = seg + rnd(13 + len / 2, 37 - len / 2);
        x = axis === 'z' ? line + side * PARK : s;
        z = axis === 'z' ? s : line + side * PARK;
        heading = axis === 'z' ? (side < 0 ? 0 : Math.PI) : side > 0 ? Math.PI / 2 : -Math.PI / 2;
        n = axis === 'z' ? [side, 0] : [0, side];
      }
      const d = Math.hypot(x - pp.x, z - pp.z);
      if (d < 34 || d > 118) continue;
      const f = [Math.sin(heading), Math.cos(heading)];
      const free = (list) => !list.some((c) => {
        if (!(c.parked || c.active)) return false;
        const dx = c.x - x;
        const dz = c.z - z;
        return Math.abs(dx * n[0] + dz * n[1]) < 1.7 && Math.abs(dx * f[0] + dz * f[1]) < len / 2 + 2.8;
      });
      if (!free(this.traffic.parked) || !free(this.traffic.dynamic)) continue;
      if ([-len / 2, 0, len / 2].some((o) => this.world.noParking?.(x + f[0] * o, z + f[1] * o))) continue;
      if (!this.hidden(x, z, len / 2 + 1)) continue;
      return { x, y, z, heading, f, n, len };
    }
    return null;
  }

  /** Auto aus dem Vorrat an den Straßenrand stellen. */
  car(x, z, heading, o = {}) {
    const T = this.traffic;
    const c = T.cars.find((q) => !q.active && (o.type === undefined || q.type === o.type)) || (o.steal && T.cars.find((q) => q.active && q.ai && q.type === o.type && Math.hypot(q.x - this.player.position.x, q.z - this.player.position.z) > 60 && this.hidden(q.x, q.z, 3)));
    if (!c) return null;
    T.release(c);
    T.resetDamage(c);
    Object.assign(c, { active: true, ai: false, driver: !!o.driver, locked: false, broken: false, player: false, x, z, y: this.world.groundHeightAt(x, z), heading, pitch: 0, groll: 0, air: false, vy: 0, road: null, plan: null, mode: 'park', speed: 0, steer: 0, spin: c.spin || 0, blinkT: o.blink ? 30 : 0 });
    if (o.color) {
      c.color = new THREE.Color(o.color);
      T.recolor(c);
    }
    T.writeMatrices(c);
    return c;
  }

  // ---------------------------------------------------------------- Szenen

  delivery() {
    const p = this.spot(8.5);
    if (!p) return null;
    const { x, z, f, n } = p;
    const at = (a, b) => [x + f[0] * a + n[0] * b, z + f[1] * a + n[1] * b];
    // von der Ladekante über den Gehweg bis kurz vor die Hauswand
    const A = at(-3.9, 1.5);
    let B = null;
    for (const a of [-3.5, -1.5, -5.5]) {
      for (let b = 5.6; b > 2.8; b -= 0.4) {
        const q = at(a, b);
        _p.set(q[0], p.y + 0.45, q[1]);
        if (this.world.resolveCollisions(_p, 0.5, 1.6)) continue;
        if (this.world.segmentHit(A[0], p.y + 0.6, A[1], q[0], p.y + 0.6, q[1])) break;
        B = q;
        break;
      }
      if (B) break;
    }
    if (!B) return null;
    const c = this.vanCol;
    this.van.position.set(x, p.y, z);
    this.van.rotation.y = p.heading;
    this.van.visible = true;
    Object.assign(c, { cx: x, cz: z, ux: f[0], uz: f[1], minY: p.y - 1, maxY: p.y + 2.5 });
    const ex = Math.abs(f[0]) * c.hl + Math.abs(f[1]) * c.hw;
    const ez = Math.abs(f[1]) * c.hl + Math.abs(f[0]) * c.hw;
    c.minX = x - ex; c.maxX = x + ex; c.minZ = z - ez; c.maxZ = z + ez;
    const w = this.npcs.place(A[0], A[1], p.heading, { kind: 'work', path: [A, B], pause: 1, next: false }, this.looks.courier);
    w.obj.add(this.parcel);
    this.parcel.position.set(0, 1.18, 0.4);
    const side = at(0, 0);
    this.stack.count = 0;
    this.stack.visible = true;
    return { kind: 'delivery', ...p, people: [w], cars: [], B, n, f, side, laid: 0, wasBack: false };
  }

  breakdown() {
    const p = this.spot(13);
    if (!p) return null;
    const { x, z, f, n } = p;
    const c = this.car(x + f[0] * 3, z + f[1] * 3, p.heading, { blink: true });
    if (!c) return null;
    const L = this.traffic.types[c.type].length;
    const fx = c.x + f[0] * (L / 2 + 0.5);
    const fz = c.z + f[1] * (L / 2 + 0.5);
    const w = this.npcs.place(fx + n[0] * 0.3, fz + n[1] * 0.3, p.heading + Math.PI, { kind: 'stand', pose: 'hood' });
    // Beifahrer telefoniert auf dem Gehweg
    const gx = c.x + n[0] * 2.3 - f[0] * 0.4;
    const gz = c.z + n[1] * 2.3 - f[1] * 0.4;
    const w2 = this.npcs.place(gx, gz, p.heading + rnd(-0.8, 0.8), { kind: 'stand', phone: true, t: 1e9 });
    this.triangle.position.set(x - f[0] * 6.2, this.world.groundHeightAt(x - f[0] * 6.2, z - f[1] * 6.2) + 0.02, z - f[1] * 6.2);
    this.triangle.rotation.y = p.heading;
    this.triangle.visible = true;
    return { kind: 'breakdown', ...p, people: [w, w2], cars: [c], steam: 0 };
  }

  control() {
    if (this.police) return null;
    const p = this.spot(14);
    if (!p) return null;
    const { x, z, f, n } = p;
    const pc = this.car(x - f[0] * 3.9, z - f[1] * 3.9, p.heading, { type: SUV, color: '#e6e9ee', steal: true });
    if (!pc) return null;
    const c = this.car(x + f[0] * 3.6, z + f[1] * 3.6, p.heading, { driver: true });
    if (!c) { this.traffic.deactivate(pc); return null; }
    pc.locked = true;
    const T = this.traffic.types[c.type];
    // Fenster auf der Gehwegseite, zweiter Beamter bei der Motorhaube des Streifenwagens
    const wz = T.seat.z;
    const o1 = this.npcs.place(c.x + f[0] * wz + n[0] * (T.width / 2 + 0.55), c.z + f[1] * wz + n[1] * (T.width / 2 + 0.55), Math.atan2(-n[0], -n[1]), { kind: 'stand', pose: 'window' }, this.looks.officer);
    const o2 = this.npcs.place(x - f[0] * 0.4 + n[0] * 1.9, z - f[1] * 0.4 + n[1] * 1.9, p.heading - 0.3, { kind: 'stand', pose: 'guard' }, this.looks.officer2);
    this.police = pc;
    return { kind: 'control', ...p, people: [o1, o2], cars: [c, pc] };
  }

  start(kind = null) {
    const h = this.dayNight.hour;
    if (!kind) {
      const w = [['delivery', h > 5.5 && h < 19 ? 3 : 0], ['breakdown', 1.6], ['control', this.police ? 0 : h > 20 || h < 5 ? 2.4 : 1.1]];
      let r = Math.random() * w.reduce((s, q) => s + q[1], 0);
      for (const [k, q] of w) { r -= q; if (r <= 0) { kind = k; break; } }
    }
    this.now = this[kind]();
    if (this.now) this.now.age = 0;
    return this.now;
  }

  end() {
    const S = this.now;
    this.now = null;
    this.t = rnd(20, 50);
    this.van.visible = this.triangle.visible = this.stack.visible = false;
    this.vanCol.minY = -50;
    this.vanCol.maxY = -49;
    this.parcel.visible = false;
    this.parcel.removeFromParent();
    for (const n of S.people) {
      if (n.gone) continue;
      n.staff = false;
      if (!n.dead) this.npcs.remove(n);
    }
    for (const c of S.cars) {
      // hat der Spieler das Auto genommen (oder liegt es woanders herum), bleibt es bestehen
      if (!c.active || c.player || c.ai || Math.hypot(c.x - S.x, c.z - S.z) > 12) continue;
      this.traffic.deactivate(c);
    }
  }

  update(dt) {
    const cam = this.camera;
    // Polizeiauto: Balken fährt mit, bis das Auto verschwindet
    const pc = this.police;
    if (pc && (!pc.active || pc.ai || pc.dmg?.dead)) this.police = null;
    this.bar.visible = this.blue.visible = !!this.police;
    if (this.police) {
      const c = this.police;
      const fx = Math.sin(c.heading);
      const fz = Math.cos(c.heading);
      this.bar.position.set(c.x + fx * this.roof.z, (c.y || 0) + this.roof.y + 0.03 + this.roof.z * Math.sin(c.pitch || 0), c.z + fz * this.roof.z);
      this.bar.rotation.set(-(c.pitch || 0), c.heading, 0, 'YXZ');
      const t = this.dayNight.time || 0;
      this.blueMat.opacity = (0.1 + 0.6 * (this.dayNight.night || 0)) * (0.35 + 0.65 * Math.max(flash(t, 0), flash(t, 0.5)));
      this.blue.position.set(c.x, (c.y || 0) + 0.2, c.z);
    }
    const S = this.now;
    if (!S) {
      this.t -= dt;
      if (this.t > 0) return;
      this.t = 3;
      if (this.world.rooms?.inside) return;
      this.look(cam);
      this.start();
      return;
    }
    S.age += dt;
    const d = Math.hypot(S.x - this.player.position.x, S.z - this.player.position.z);
    this.tick -= dt;
    if (!(this.tick > 0)) {
      this.tick = 1;
      this.look(cam);
      if (d > END || (S.age > 200 && d > 40 && this.hidden(S.x, S.z, S.len / 2 + 2))) { this.end(); return; }
    }
    if (d > 120) return;
    if (S.kind === 'delivery') this.runDelivery(S);
    else if (S.kind === 'breakdown') {
      const c = S.cars[0];
      if (c.active && !c.player && !c.ai) {
        c.blinkT = 30 - ((S.age * 1) % 0.9 < 0.45 ? 0.05 : 0.3);
        S.steam -= dt;
        if (S.steam <= 0 && d < 70) {
          S.steam = 0.22;
          const L = this.traffic.types[c.type].length;
          this.fx.smoke(c.x + S.f[0] * (L / 2 - 0.9), c.y + 0.95, c.z + S.f[1] * (L / 2 - 0.9), { s0: 0.25, s1: 1.5, life: 2.2, a: 0.42, vy: 0.9, spread: 0.6 });
        }
      } else if (c.blinkT > 1) c.blinkT = 0;
    }
  }

  runDelivery(S) {
    const w = S.people[0];
    const A = w.act;
    const busy = !w.gone && !w.dead && A?.kind === 'work';
    this.parcel.visible = busy && !!A.carry && (A.ck || 0) > 0.4;
    if (!busy) return;
    if (A.back && !S.wasBack && S.laid < 6) {
      // Paket an der Hauswand abgestellt
      const k = S.laid++;
      const a = (k % 3) * 0.5 - 0.5;
      _p.set(S.B[0] + S.n[0] * 0.35 + S.f[0] * a, this.world.groundHeightAt(S.B[0], S.B[1]) + 0.17 + Math.floor(k / 3) * 0.345, S.B[1] + S.n[1] * 0.35 + S.f[1] * a);
      _q.setFromAxisAngle(_up, S.heading + ((k * 37) % 7) * 0.05);
      this.stack.setMatrixAt(k, _m.compose(_p, _q, _one));
      this.stack.instanceMatrix.needsUpdate = true;
      this.stack.count = S.laid;
    }
    S.wasBack = !!A.back;
    if (S.laid >= 6 && A.back && A.pause > 0) { A.pause = 9; S.laid = 6; } // fertig: Pause am Wagen
  }

  look(cam) {
    this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.m);
  }

  lights(d) {
    const t = this.dayNight.time || 0;
    const S = this.now;
    if (S?.kind === 'delivery' && t % 0.86 < 0.43) {
      for (const s of [-1, 1]) {
        const lx = S.f[1] * s * 0.94;
        const lz = -S.f[0] * s * 0.94;
        d.add(S.x + lx - S.f[0] * 2.86, S.y + 1.3, S.z + lz - S.f[1] * 2.86, 1.3, 0.55, 0.04, 0.8);
        d.add(S.x + lx * 0.85 + S.f[0] * 2.7, S.y + 1.0, S.z + lz * 0.85 + S.f[1] * 2.7, 1.3, 0.55, 0.04, 0.7);
      }
    }
    const c = this.police;
    if (!c) return;
    const n = this.dayNight.night || 0;
    const b = this.bar.position;
    for (const s of [-1, 1]) {
      const f = flash(t, s > 0 ? 0 : 0.5) * (0.8 + n * 0.8);
      if (f < 0.05) continue;
      d.add(b.x + Math.cos(c.heading) * s * 0.37, b.y + 0.1, b.z - Math.sin(c.heading) * s * 0.37, 0.12 * f, 0.3 * f, 1.7 * f, 1.5 + n * 2.2);
    }
  }
}

/** Doppelblitz eines Blaulichts (0..1), o = Phase. */
const flash = (t, o) => {
  const c = (t / 0.9 + o) % 1;
  return c < 0.09 || (c > 0.16 && c < 0.25) ? 1 : 0;
};
const _s = new THREE.Sphere();
const _p = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _m = new THREE.Matrix4();
const _one = new THREE.Vector3(1, 1, 1);
const _up = new THREE.Vector3(0, 1, 0);
