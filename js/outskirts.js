import * as THREE from 'three';
import { LICHT } from './nachtlicht.js';
import { imNebel } from './nebellicht.js';
import { planVillas } from './city/villas.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SITES, AIRFIELD, TURBINES, POND, GORGE, WORLD } from './layout.js';
import { sway } from './nature.js';
import { fbm, vnoise, cityDistance, waterLevelAt, gorgeBed, snowCover, smooth, cityHeight } from './terrain.js';
import * as TX from './textures.js';
import { PROP_GEOS } from './breakables.js';
import { paint, box, cyl, place, flatQuad } from './geom.js';
import { createInteriorKit, buildDiner, buildAirfieldBuildings } from './interiors.js';
import { planSki, buildSki } from './ski.js';
import { shopBoards, shopFloor, shopFront, shopPaint } from './shopfronts.js';
import { buildGunShop } from './gunshops.js';

// Markierungen der Abstellplätze je Flugzeugtyp: [Bugrad vor dem Ursprung, Flügelspitzen-Linie, halbe Linienlänge]
const STAND_MARKS = { prop: [3.95, 7.2, 5.5], jet: [8.0, 9.7, 9.0], jetS: [6.1, 8.5, 7.5] };

// Umland im Westen: Vorstadt (Übergang zur Stadt), Tankstelle, Diner, Bauernhof mit Feldern,
// Flugplatz, Windräder, Teich und Bach, Wälder. Zuerst wird geplant (Grundstücke, die das
// Gelände ebnen), danach gebaut.

const lerp = (a, b, t) => a + (b - a) * t;

/** Satteldach (First entlang x), Traufe an der Wandoberkante. */
function gableRoof(w, d, rise, over, hex) {
  const hw = w / 2 + over;
  const k = rise / (d / 2);
  const ze = d / 2 + over;
  const ye = -k * over;
  const pos = [];
  const uv = [];
  const slope = Math.hypot(ze, rise - ye);
  const quad = (a, b, c, e) => {
    for (const p of [a, b, c, a, c, e]) pos.push(...p);
    uv.push(0, 0, w / 2, 0, w / 2, slope / 2, 0, 0, w / 2, slope / 2, 0, slope / 2);
  };
  quad([-hw, ye, ze], [hw, ye, ze], [hw, rise, 0], [-hw, rise, 0]);
  quad([hw, ye, -ze], [-hw, ye, -ze], [-hw, rise, 0], [hw, rise, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return paint(g, hex);
}

/** Giebeldreiecke (Wandfarbe) zu gableRoof. */
function gables(w, d, rise, hex) {
  const pos = [];
  for (const s of [-1, 1]) {
    const x = (s * w) / 2;
    if (s > 0) pos.push(x, 0, d / 2, x, 0, -d / 2, x, rise, 0);
    else pos.push(x, 0, -d / 2, x, 0, d / 2, x, rise, 0);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, hex);
}

/** Wände eines Hauses mit dem Fassaden-Atlas (Farbreihe colorIdx). */
function houseWalls(w, d, floors, colorIdx) {
  const rows = TX.HOUSE_COLORS.length;
  const v0 = 1 - (colorIdx + 1) / rows + 0.003;
  const v1 = 1 - colorIdx / rows - 0.003;
  const pos = [];
  const nor = [];
  const uv = [];
  const faces = [
    { o: [0, d / 2], n: [0, 1], t: [1, 0], len: w },
    { o: [0, -d / 2], n: [0, -1], t: [-1, 0], len: w },
    { o: [w / 2, 0], n: [1, 0], t: [0, -1], len: d },
    { o: [-w / 2, 0], n: [-1, 0], t: [0, 1], len: d },
  ];
  for (let f = 0; f < floors; f++) {
    const y0 = f * 3;
    const y1 = y0 + 3;
    for (const F of faces) {
      const ax = F.o[0] - (F.t[0] * F.len) / 2;
      const az = F.o[1] - (F.t[1] * F.len) / 2;
      const bx = F.o[0] + (F.t[0] * F.len) / 2;
      const bz = F.o[1] + (F.t[1] * F.len) / 2;
      const u0 = 0.5 - F.len / 16;
      const u1 = 0.5 + F.len / 16;
      const q = [[ax, y0, az, u0, v0], [bx, y0, bz, u1, v0], [bx, y1, bz, u1, v1], [ax, y1, az, u0, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) {
        pos.push(q[k][0], q[k][1], q[k][2]);
        nor.push(F.n[0], 0, F.n[1]);
        uv.push(q[k][3], q[k][4]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return g;
}

/** Profil (x, y) entlang z extrudieren, mit flachen Normalen. */
function extrude(profile, depth, hex, closeEnds = false) {
  const pos = [];
  const hz = depth / 2;
  for (let i = 0; i < profile.length - 1; i++) {
    const [ax, ay] = profile[i];
    const [bx, by] = profile[i + 1];
    pos.push(ax, ay, hz, bx, by, hz, bx, by, -hz, ax, ay, hz, bx, by, -hz, ax, ay, -hz);
  }
  if (closeEnds) {
    const shape = new THREE.Shape(profile.map(([x, y]) => new THREE.Vector2(x, y)));
    const cap = new THREE.ShapeGeometry(shape).toNonIndexed();
    const p = cap.attributes.position;
    for (const s of [1, -1]) {
      for (let i = 0; i < p.count; i += 3) {
        const tri = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k)]);
        if (s < 0) tri.reverse();
        for (const [x, y] of tri) pos.push(x, y, s * hz);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return paint(g, hex);
}

// ---------------------------------------------------------------- Grundstücke (ebnen das Gelände)

function createPads() {
  const list = [];
  const CELL = 64;
  const map = new Map();
  const key = (i, j) => i * 4096 + j;
  return {
    list,
    add(p) {
      if (p.ux === undefined) { p.ux = 1; p.uz = 0; }
      const R = (p.r ?? Math.hypot(p.hw, p.hd)) + p.blend;
      for (let i = Math.floor((p.cx - R) / CELL); i <= Math.floor((p.cx + R) / CELL); i++) {
        for (let j = Math.floor((p.cz - R) / CELL); j <= Math.floor((p.cz + R) / CELL); j++) {
          const k = key(i, j);
          if (!map.has(k)) map.set(k, []);
          map.get(k).push(p);
        }
      }
      list.push(p);
      return p;
    },
    dist(p, x, z) {
      const dx = x - p.cx;
      const dz = z - p.cz;
      if (p.r !== undefined) return Math.max(0, Math.hypot(dx, dz) - p.r);
      const lx = dx * p.ux + dz * p.uz;
      const lz = -dx * p.uz + dz * p.ux;
      return Math.hypot(Math.max(Math.abs(lx) - p.hw, 0), Math.max(Math.abs(lz) - p.hd, 0));
    },
    influence(x, z, h) {
      const l = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
      if (!l) return h;
      for (const p of l) {
        const d = this.dist(p, x, z);
        if (d >= p.blend) continue;
        if (p.cut && h <= p.y) continue; // nur abtragen
        if (p.fill) { // Böschung unterhalb einer Terrasse: aufschütten, weicher Fuß
          const f = p.y - d * p.fill - d * d * 0.013 - h;
          if (f > -1.2) h += f > 1.2 ? f : (f + 1.2) ** 2 / 4.8;
          continue;
        }
        let b = p.blend;
        if (p.cut) { // zur Straße hin kurz, zum Hang hin sanft
          const lz = -(x - p.cx) * p.uz + (z - p.cz) * p.ux;
          b = 6 + (b - 6) * smooth(-p.hd * 0.4, p.hd, lz);
          if (d >= b) continue;
        }
        const t = d / b;
        const w = 1 - t * t * (3 - 2 * t);
        h += (p.y - h) * w;
      }
      return h;
    },
    inside(x, z, margin = 0) {
      const l = map.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
      if (!l) return false;
      for (const p of l) if (this.dist(p, x, z) <= margin) return true;
      return false;
    },
  };
}

/** Felder (Rechtecke), werden verworfen, wenn sie Straßen, Grundstücke oder Wasser berühren. */
const FIELD_RECTS = [
  [-760, -665, -150, -28], [-636, -560, -145, -28], [-800, -705, -300, -178], [-610, -560, -290, -175],
  [-800, -700, 30, 160], [-690, -580, 30, 160], [-800, -690, 178, 320], [-680, -565, 178, 320],
  [-820, -650, 338, 450], [-560, -500, 40, 150], [-540, -480, 170, 260],
];

export function planOutskirts(net) {
  const rand = TX.mulberry32(2024);
  const pads = createPads();
  const plan = { pads, houses: [], sites: {}, fields: [] };
  const W = net.byName.westallee;

  // Tankstelle und Diner direkt an der Landstraße
  for (const key of ['gas', 'diner']) {
    const st = SITES[key];
    const p = W.sample(st.s);
    const rx = -p.tz;
    const rz = p.tx;
    const off = st.side * (p.hw + 0.4 + st.d / 2);
    const site = {
      cx: p.x + rx * off, cz: p.z + rz * off, ux: p.tx, uz: p.tz, hw: st.w / 2, hd: st.d / 2,
      y: p.y, blend: 12, side: st.side, dx: st.side * rx, dz: st.side * rz,
    };
    pads.add(site);
    plan.sites[key] = site;
  }
  // Bauernhof am Ende des Feldwegs
  const F = net.byName.hofweg;
  const farm = { cx: SITES.farm.x, cz: SITES.farm.z, hw: SITES.farm.w / 2, hd: SITES.farm.d / 2, y: F.y[F.n - 1], blend: 18 };
  pads.add(farm);
  plan.sites.farm = farm;
  // Wendehämmer
  const A = net.byName.ahornweg;
  for (const i of [0, A.n - 1]) pads.add({ cx: A.x[i], cz: A.z[i], r: 13, y: A.y[i], blend: 8 });

  // ---------- Vorstadt: Häuser an den Straßen ----------
  const ranges = [['westallee', 10, 226], ['highway', 12, 142], ['highway', -142, -12], ['lindenweg', 0, 1e9], ['ahornweg', 16, -16]];
  const placed = [];
  for (const [name, a, b] of ranges) {
    const road = net.byName[name];
    const L = road.len;
    const s0 = a < 0 ? L + a : a;
    const s1 = b < 0 ? L + b : Math.min(L, b);
    for (const side of [-1, 1]) {
      let s = s0 + 3 + rand() * 5;
      while (s < s1) {
        const lotW = 17 + rand() * 6;
        const sc = s + lotW / 2;
        if (sc + lotW / 2 > s1 + 2) break;
        s += lotW + rand() * 2;
        const p = road.sample(sc);
        const rx = -p.tz;
        const rz = p.tx;
        const w = 8.5 + rand() * 3.5;
        const d = 8 + rand() * 2.5;
        const setback = 6.5 + rand() * 2.5;
        const front = p.hw + 2.6 + setback;
        const lotD = setback + d + 8;
        const near = p.hw + 2.6;
        const lc = near + lotD / 2;
        const lcx = p.x + rx * side * lc;
        const lcz = p.z + rz * side * lc;
        const corners = [];
        for (const [ca, cb] of [[-1, near + 0.5], [1, near + 0.5], [-1, near + lotD], [1, near + lotD], [0, near + lotD / 2]]) {
          corners.push([p.x + p.tx * ca * (lotW / 2) + rx * side * cb, p.z + p.tz * ca * (lotW / 2) + rz * side * cb]);
        }
        const ok = corners.every(([x, z]) => {
          if (Math.abs(x) < 214 && Math.abs(z) < 214) return false;
          const n = net.nearest(x, z, 2.2);
          if (n) return false;
          return !pads.inside(x, z, 3);
        });
        const r = Math.hypot(lotW, lotD) / 2;
        if (!ok || placed.some((o) => Math.hypot(o.x - lcx, o.z - lcz) < o.r + r - 3)) continue;
        placed.push({ x: lcx, z: lcz, r });
        const fx = -side * rx;
        const fz = -side * rz;
        plan.houses.push({
          x: p.x + rx * side * (front + d / 2), z: p.z + rz * side * (front + d / 2),
          rot: Math.atan2(fx, fz), fx, fz, tx: p.tx, tz: p.tz, w, d,
          floors: rand() < 0.45 ? 2 : 1, color: (rand() * TX.HOUSE_COLORS.length) | 0,
          roof: ['#7a3b2e', '#5b5f66', '#3f4248', '#8a5a3c', '#6b4a3a'][(rand() * 5) | 0],
          garage: rand() < 0.5 ? (rand() < 0.5 ? -1 : 1) : 0, car: rand() < 0.45,
          y: p.y, roadX: p.x, roadZ: p.z, near, setback, lotW, lotD, side, rx, rz,
        });
        pads.add({ cx: lcx, cz: lcz, ux: p.tx, uz: p.tz, hw: lotW / 2, hd: lotD / 2, y: p.y, blend: 7 });
      }
    }
  }

  // ---------- Felder ----------
  for (const [x0, x1, z0, z1] of FIELD_RECTS) {
    let ok = true;
    for (let x = x0; x <= x1 && ok; x += 10) {
      for (let z = z0; z <= z1 && ok; z += 10) {
        if (net.nearest(x, z, 5) || pads.inside(x, z, 4) || waterLevelAt(x, z) !== null) ok = false;
        if (Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.5) ok = false;
      }
    }
    if (ok) plan.fields.push({ x0, x1, z0, z1, kind: (rand() * 4) | 0 });
  }
  // ---------- Skigebiet hinter dem Flugplatz ----------
  plan.ski = planSki(net, pads);
  plan.villas = planVillas(net, pads, cityHeight);
  return plan;
}

// ---------------------------------------------------------------- Bauen

export function buildOutskirts(scene, renderer, ctx) {
  const { net, plan, heightFn, put, colliders, palmSpots, nightLights, mats, brk, bales } = ctx;
  const _m4 = new THREE.Matrix4();
  const _q4 = new THREE.Quaternion();
  const _p4 = new THREE.Vector3();
  const _s4 = new THREE.Vector3();
  const UPV = new THREE.Vector3(0, 1, 0);
  /** Instanz für Zerbrechliches: Fußpunkt, Drehung um y, Skalierung */
  const instAt = (kind, x, y, z, rot, sx = 1, sy = 1, sz = 1) => {
    _q4.setFromAxisAngle(UPV, rot);
    return brk.inst(kind, _m4.compose(_p4.set(x, y, z), _q4, _s4.set(sx, sy, sz)));
  };
  // Hecken (in Abschnitten), Briefkästen, Zaun, Zapfsäulen
  brk.kind('hedge', box(0.9, 1.1, 1, '#3f6a2e'));
  const mailboxColors = ['#2b4b7a', '#b33a2c', '#3a3a3a'];
  const mailboxGeos = mailboxColors.map((c) => mergeGeometries([box(0.08, 1.05, 0.08, '#444444'), box(0.32, 0.25, 0.5, c).translate(0, 1.05, 0)]));
  mailboxGeos.forEach((g, i) => brk.kind(`mailbox${i}`, g));
  brk.kind('fencePost', box(0.15, 1.2, 0.15, '#7a5f44'));
  brk.kind('fenceRails', mergeGeometries([box(1, 0.1, 0.06, '#8b6e50').translate(0.5, 0.9, 0), box(1, 0.1, 0.06, '#8b6e50').translate(0.5, 0.5, 0)]));
  const pumpGeo = PROP_GEOS.pump();
  brk.kind('pump', pumpGeo);
  const rand = TX.mulberry32(99);
  const parking = [];   // { x, z, heading }
  const walks = [];     // Linienzüge für Passanten
  const updaters = [];
  const glows = [];

  // ---------- Materialien ----------
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide });
  // gleiches Material als eigene Kopie für instanzierte Teile (Rotoren, Lift-Sitze) – teilen sich
  // normale und instanzierte Meshes ein Material, muss der Renderer jedes Bild den Shader umschalten
  const propMatInst = propMat.clone();
  const metalMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.75, side: THREE.DoubleSide });
  const atlas = TX.houseAtlas(renderer);
  const houseMat = nightLights.city.facade(new THREE.MeshStandardMaterial({ map: atlas.map, emissiveMap: atlas.mask, roughness: 0.9 }));
  const roofMat = new THREE.MeshStandardMaterial({ map: TX.roofTileTexture(renderer), vertexColors: true, roughness: 0.85, side: THREE.DoubleSide });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x4f6a7c, roughness: 0.06, metalness: 0.9, emissive: 0x6e5a3a, emissiveIntensity: 0, side: THREE.DoubleSide });
  const fieldMats = TX.cropTextures(renderer).map((t) => new THREE.MeshStandardMaterial({ map: t, roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2c5866, roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.84 });
  nightLights.windows.push(glassMat);
  const sign = (text, opts) => {
    const t = TX.signTexture(renderer, text, opts);
    const m = new THREE.MeshStandardMaterial({ map: t.map, emissive: 0xffffff, emissiveMap: t.emit, emissiveIntensity: 0, roughness: 0.6 });
    nightLights.windows.push(m);
    return m;
  };

  const obb = (cx, cz, ux, uz, hl, hw, minY, maxY, cam = true) => {
    const ex = Math.abs(ux) * hl + Math.abs(uz) * hw;
    const ez = Math.abs(uz) * hl + Math.abs(ux) * hw;
    const col = { obb: true, cx, cz, ux, uz, hl, hw, minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY, maxY, cam, camPush: !cam };
    colliders.push(col);
    return col;
  };
  const aabb = (x, z, r, minY, maxY, cam = true) => colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY, maxY, cam, camPush: !cam });
  // eigenes Glas ohne Nachtleuchten (Cockpitscheiben sollen nachts nicht glühen)
  const planeGlassMat = new THREE.MeshStandardMaterial({ color: 0x1d2b37, roughness: 0.12, metalness: 0.6, side: THREE.DoubleSide });
  // Bausatz für begehbare Gebäude (Diner, Flugplatz)
  const K = createInteriorKit(renderer, {
    put, colliders, nightLights, glows, parking, propMat, planeGlassMat,
    keys: [[propMat, 'props'], [metalMat, 'metal'], [mats.concrete, 'concrete'], [mats.lot, 'lot'], [planeGlassMat, 'planeGlass']],
  });

  // ---------- Häuser ----------
  function addHouse(h) {
    const { x, z, rot, w, d, floors, y } = h;
    const wallH = floors * 3;
    const hex = TX.HOUSE_COLORS[h.color];
    put(x, z, 'house', houseMat, place(houseWalls(w, d, floors, h.color), x, y, z, rot));
    put(x, z, 'props', propMat, place(box(w + 0.3, 0.75, d + 0.3, '#9c968c'), x, y - 0.5, z, rot));
    const rise = Math.min(3.2, d * 0.32);
    put(x, z, 'roofT', roofMat, place(gableRoof(w, d, rise, 0.55, h.roof), x, y + wallH, z, rot));
    put(x, z, 'props', propMat, place(gables(w, d, rise, hex), x, y + wallH, z, rot));
    // Tür mit Vordach (vorne = lokales +z)
    put(x, z, 'props', propMat, place(box(1.1, 2.15, 0.12, '#5a3d2b').translate(0, 0, d / 2 + 0.03), x, y, z, rot));
    put(x, z, 'props', propMat, place(box(2, 0.12, 1.2, '#efefea').translate(0, 2.5, d / 2 + 0.55), x, y, z, rot));
    put(x, z, 'props', propMat, place(box(2.2, 0.2, 1.4, '#a29c92').translate(0, 0, d / 2 + 0.7), x, y, z, rot));
    if (rand() < 0.6) put(x, z, 'props', propMat, place(box(0.7, 1.8, 0.7, '#8a5a44').translate(w * 0.25, wallH + rise * 0.4, -d * 0.15), x, y, z, rot));
    obb(x, z, Math.cos(rot), -Math.sin(rot), w / 2, d / 2, y - 1, y + wallH + rise);
    // Garage seitlich
    const lx = Math.cos(rot);
    const lz = -Math.sin(rot);
    let driveOff = -w / 4;
    if (h.garage) {
      const gs = h.garage;
      const gx = x + lx * gs * (w / 2 + 3);
      const gz = z + lz * gs * (w / 2 + 3);
      put(x, z, 'props', propMat, place(box(5.8, 2.9, 6.5, hex).translate(0, 0, (d - 6.5) / 2), gx, y, gz, rot));
      put(x, z, 'props', propMat, place(box(6.2, 0.25, 6.9, '#55524d').translate(0, 2.9, (d - 6.5) / 2), gx, y, gz, rot));
      put(x, z, 'props', propMat, place(box(2.7, 2.2, 0.08, '#e9e6de').translate(0, 0.02, d / 2 + 0.02), gx, y, gz, rot));
      obb(gx, gz, lx, lz, 2.9, 3.25, y - 1, y + 3.1);
      driveOff = gs * (w / 2 + 3);
    }
    // Einfahrt bis zum Gehweg
    const len = h.setback + 0.4;
    const dcx = x + lx * driveOff + h.fx * (d / 2 + len / 2);
    const dcz = z + lz * driveOff + h.fz * (d / 2 + len / 2);
    put(dcx, dcz, 'apron', mats.apron, flatQuad(dcx, dcz, h.fx, h.fz, len / 2, 1.6, y + 0.04, 3));
    if (h.car) parking.push({ x: dcx, z: dcz, heading: Math.atan2(h.fx, h.fz) + (rand() < 0.5 ? Math.PI : 0) });
    // Hecke am Grundstücksrand, Bäume im Garten
    const hs = rand() < 0.5 ? -1 : 1;
    const hx = h.roadX + h.rx * h.side * (h.near + h.lotD / 2) + h.tx * hs * (h.lotW / 2 - 0.5);
    const hz = h.roadZ + h.rz * h.side * (h.near + h.lotD / 2) + h.tz * hs * (h.lotW / 2 - 0.5);
    {
      // in Abschnitten, damit ein Auto nur ein Stück herausreißt
      const len = h.lotD - 1.5;
      const n = Math.max(1, Math.round(len / 2.4));
      const L = len / n;
      for (let k = 0; k < n; k++) {
        const o = -len / 2 + (k + 0.5) * L;
        const sx = hx + h.fx * o;
        const sz = hz + h.fz * o;
        brk.add({ type: 'hedge', x: sx, z: sz, y, rot, ux: h.fx, uz: h.fz, hl: L / 2, hw: 0.45, h: 1.1, thr: 5, mass: 60, refs: [instAt('hedge', sx, y, sz, rot, 1, 1, L)], piece: null }, colliders);
      }
    }
    for (let k = 0; k < 2; k++) {
      if (rand() < 0.35) continue;
      const bx = x - h.fx * (d / 2 + 3.5) + lx * (rand() - 0.5) * w;
      const bz = z - h.fz * (d / 2 + 3.5) + lz * (rand() - 0.5) * w;
      if (rand() < 0.4) palmSpots.push([bx, bz, 0.7 + rand() * 0.35, y]);
      else ctx.treeSpots.push({ x: bx, z: bz, y, s: 0.75 + rand() * 0.3, kind: 0 });
    }
    // Briefkasten
    const mx = x + lx * (driveOff + 2.2 * Math.sign(driveOff || 1)) + h.fx * (d / 2 + h.setback - 0.2);
    const mz = z + lz * (driveOff + 2.2 * Math.sign(driveOff || 1)) + h.fz * (d / 2 + h.setback - 0.2);
    const mc = (rand() * 3) | 0;
    brk.add({
      type: 'mailbox', x: mx, z: mz, y, rot, ux: Math.cos(rot), uz: -Math.sin(rot), hl: 0.2, hw: 0.27, h: 1.3, thr: 3, mass: 12, metal: true,
      refs: [instAt(`mailbox${mc}`, mx, y, mz, rot)], piece: mailboxGeos[mc],
    }, colliders);
  }
  for (const h of plan.houses) addHouse(h);

  // ---------- Grundstücke an der Landstraße ----------
  const frame = (site) => {
    const P = (lx, lz) => [site.cx + site.ux * lx + site.dx * lz, site.cz + site.uz * lx + site.dz * lz];
    const rot = Math.atan2(site.dx, site.dz); // lokales +z zeigt von der Straße weg
    return { P, rot };
  };

  // Tankstelle
  {
    const s = plan.sites.gas;
    const { P, rot } = frame(s);
    const y = s.y;
    put(s.cx, s.cz, 'lot', mats.lot, flatQuad(s.cx, s.cz, s.ux, s.uz, s.hw, s.hd, y + 0.045, 8));
    // Dach über den Zapfsäulen
    const [cx, cz] = P(0, -3);
    put(cx, cz, 'props', propMat, place(box(26, 0.9, 13, '#f2f2f0'), cx, y + 5.2, cz, rot));
    put(cx, cz, 'props', propMat, place(box(26.1, 0.35, 13.1, '#c8302c'), cx, y + 5.75, cz, rot));
    const under = sign(' ', { bg: '#f6f4ea', glow: '#fff6dc', w: 64, h: 64 });
    nightLights.licht.lampe({ x: cx, y, z: cz, rot, r: 21, rl: 13, farbe: LICHT.mast, k: 1.7 }); // helles Licht unter dem Dach
    nightLights.licht.lampe({ x: P(0, -0.4)[0], y, z: P(0, -0.4)[1], rot: rot + Math.PI, art: 'laden', r: 7, rl: 6, farbe: LICHT.laden, k: 0.9 });
    put(cx, cz, 'canopyLight', under, place(paint(new THREE.PlaneGeometry(24, 11).rotateX(Math.PI / 2), '#ffffff'), cx, y + 5.18, cz, rot));
    for (const lx of [-9, 9]) {
      for (const lz of [-6, 0]) {
        const [px, pz] = P(lx, lz);
        put(px, pz, 'props', propMat, place(box(0.5, 5.2, 0.5, '#d9d9d6'), px, y, pz, rot));
        aabb(px, pz, 0.3, y - 1, y + 5.2);
      }
    }
    for (const lx of [-8, 0, 8]) {
      const [px, pz] = P(lx, -3);
      put(px, pz, 'props', propMat, place(box(1.4, 0.22, 4.6, '#b9b5ab'), px, y, pz, rot));
      for (const o of [-1.2, 1.2]) {
        // Zapfsäule: zerbrechlich – fliegt in die Luft
        const [qx, qz] = P(lx, -3 + o);
        brk.add({
          type: 'pump', x: qx, z: qz, y: y + 0.22, rot, ux: Math.cos(rot), uz: -Math.sin(rot), hl: 0.4, hw: 0.28, h: 1.95, thr: 5, mass: 250, metal: true,
          refs: [instAt('pump', qx, y + 0.22, qz, rot)], piece: pumpGeo,
        }, colliders);
      }
      // Insel: nur eine niedrige Kante (Autos fahren drauf, die Säulen darauf brechen)
      obb(px, pz, s.dx, s.dz, 2.3, 0.7, y - 1, y + 0.3);
    }
    // Shop
    const [sx, sz] = P(0, 10);
    put(sx, sz, 'props', propMat, place(box(18, 4.4, 9, '#e6e2d8'), sx, y, sz, rot));
    put(sx, sz, 'props', propMat, place(box(18.4, 0.5, 9.4, '#c8302c'), sx, y + 4.4, sz, rot));
    put(sx, sz, 'glass', glassMat, place(paint(new THREE.PlaneGeometry(12, 2.6), '#fff').translate(0, 1.6, 0).rotateY(Math.PI), sx, y, sz, rot).translate(-s.dx * 4.53, 0, -s.dz * 4.53));
    put(sx, sz, 'signShop', sign('SHOP 24', { bg: '#c8302c', glow: '#ffe2b0' }), place(new THREE.PlaneGeometry(6, 1.5).rotateY(Math.PI).translate(0, 3.6, 0), sx, y, sz, rot).translate(-s.dx * 4.56, 0, -s.dz * 4.56));
    obb(sx, sz, s.ux, s.uz, 9, 4.5, y - 1, y + 4.9);
    // Preismast an der Straße
    const [mx, mz] = P(s.hw - 3, -s.hd + 2.5);
    put(mx, mz, 'props', propMat, place(box(0.4, 7, 0.4, '#777'), mx, y, mz, rot));
    put(mx, mz, 'signGas', sign('TANKE', { bg: '#c8302c', glow: '#fff1c8', w: 256, h: 128, font: 'bold 70px sans-serif' }), place(new THREE.BoxGeometry(3.2, 1.6, 0.3).translate(0, 6.6, 0), mx, y, mz, rot + Math.PI / 2));
    aabb(mx, mz, 0.3, y - 1, y + 7);
    for (const [lx, lz, hd] of [[-12, 9, 0], [12, 9, 0], [8, -3, Math.PI / 2]]) {
      if (rand() < 0.25) continue;
      const [px, pz] = P(lx, lz);
      parking.push({ x: px, z: pz, heading: rot + hd });
    }
    walks.push([P(-13, -11), P(13, -11), P(13, 5), P(2, 5.2), P(-13, 5)].concat([P(-13, -11)]));

    // Werkstatt neben dem Shop: kleine Halle mit Rolltor zur Straße (das Tor baut workshop.js)
    {
      const WX = 19.75;   // Mitte quer zur Straße (lokal x)
      const W = 9;
      const Z0 = 5;       // Front mit Tor (lokal z, die Straße liegt bei −z)
      const D = 11;
      const H = 5;
      const T = 0.3;
      const DW = 4.6;
      const DH = 3.9;
      const wallC = '#b9a67e';
      const bx = (lx, ly, lz, sx, sy, sz, col, mat = propMat, key = 'props') => {
        const [x, z] = P(lx, lz);
        put(x, z, key, mat, place(box(sx, sy, sz, col), x, y + ly, z, rot));
      };
      const wcol = (lx, lz, hx, hz, y1 = H, y0 = -1) => {
        const [x, z] = P(lx, lz);
        return obb(x, z, s.ux, s.uz, hx, hz, y + y0, y + y1);
      };
      // Rückwand, Seitenwände, Dach (mit rotem Rand wie der Shop)
      bx(WX, 0, Z0 + D - T / 2, W, H, T, wallC);
      bx(WX - W / 2 + T / 2, 0, Z0 + D / 2, T, H, D, wallC);
      bx(WX + W / 2 - T / 2, 0, Z0 + D / 2, T, H, D, wallC);
      bx(WX, H, Z0 + D / 2 + 0.15, W + 0.4, 0.3, D + 0.3, '#5a3a24');
      bx(WX, H + 0.3, Z0 + D / 2 + 0.15, W + 0.1, 0.12, D, '#6f7378');
      wcol(WX, Z0 + D - T / 2, W / 2, T / 2);
      wcol(WX - W / 2 + T / 2, Z0 + D / 2, T / 2, D / 2);
      wcol(WX + W / 2 - T / 2, Z0 + D / 2, T / 2, D / 2);
      // Front: Wand mit Toröffnung, Sturz, Torkasten, Führungsschienen
      const seg = (W - DW) / 2;
      for (const sx of [-1, 1]) {
        bx(WX + sx * (DW / 2 + seg / 2), 0, Z0 + T / 2, seg, H, T, wallC);
        wcol(WX + sx * (DW / 2 + seg / 2), Z0 + T / 2, seg / 2, T / 2);
      }
      bx(WX, DH, Z0 + T / 2, DW, H - DH, T, wallC);
      wcol(WX, Z0 + T / 2, DW / 2, T / 2, H, DH);
      const doorCol = wcol(WX, Z0 + 0.12, DW / 2, 0.25, DH);
      // Bretterfront, Schild, Kleinkram und schlichter Raum hinter dem Tor: shopfronts.js (dort zeigt +z nach draußen)
      const boards = shopBoards(renderer, nightLights);
      const [fx0, fz0] = P(WX, Z0);
      shopFront('gas', { W, H, D, DW, DH }, (geo, kind, col) => {
        put(fx0, fz0, ...{ board: ['shopBoard', boards], paint: ['shopPaint', shopPaint(K, nightLights)], room: ['shopRoom', K.M.int], floor: ['shopFloor', shopFloor(K)] }[kind], place(geo, fx0, y, fz0, rot + Math.PI));
        if (col) {
          const [px, pz] = P(WX - col[0], Z0 - col[1]);
          obb(px, pz, s.ux, s.uz, col[2], col[3], y - 1, y + col[4], false);
        }
      });
      const [dx0, dz0] = P(WX, Z0 + 0.12);
      const [sx0, sz0] = P(WX, Z0 + D / 2 + 0.6);
      const [rx0, rz0] = P(WX, Z0 + D / 2);
      K.bays.push({
        id: 'gas', name: 'Werkstatt an der Tankstelle',
        door: { x: dx0, z: dz0, y, nx: -s.dx, nz: -s.dz, w: DW, h: DH },
        stop: { x: sx0, z: sz0 },
        room: { cx: rx0, cz: rz0, ux: s.ux, uz: s.uz, hl: W / 2 - T - 0.3, hw: D / 2 - T - 0.3, y0: y, y1: y + H - 0.3 },
        col: doorCol,
      });
    }
  }

  // Diner
  {
    const s = plan.sites.diner;
    const { P, rot } = frame(s);
    const y = s.y;
    put(s.cx, s.cz, 'lot', mats.lot, flatQuad(s.cx, s.cz, s.ux, s.uz, s.hw, s.hd, y + 0.045, 8));
    // begehbar: Gastraum, Theke, Sitznischen, Küche, WCs, Hinterausgang
    buildDiner(K, s, P, rot, { propMat, metalMat });
    const [bx, bz] = P(0, 7);
    put(bx, bz, 'signDiner', sign('DINER', { bg: '#1b1b22', fg: '#ff5a6e', glow: '#ff4f7a', border: '#7fe8ff' }), place(new THREE.BoxGeometry(9, 2.2, 0.3).translate(0, 5.9, 0), bx, y, bz, rot));
    put(bx, bz, 'props', propMat, place(box(0.3, 1.2, 0.24, '#555').translate(-3, 4.5, 0), bx, y, bz, rot));
    put(bx, bz, 'props', propMat, place(box(0.3, 1.2, 0.24, '#555').translate(3, 4.5, 0), bx, y, bz, rot));
    for (const [lx, lz, r, f, k] of [[0, -5, 8, [1, 0.3, 0.42], 0.5], [0, -13, 13, LICHT.alt, 0.9]]) { const [x, z] = P(lx, lz); nightLights.licht.lampe({ x, y, z, r, farbe: f, k }); } // Leuchtschrift und Parkplatz
    // Parkplätze zwischen Straße und Diner
    for (let k = -4; k <= 4; k++) {
      const [px, pz] = P(k * 3.2 - 1.6, -10.5);
      put(px, pz, 'markW', mats.markWhite, flatQuad(px, pz, s.dx, s.dz, 2.6, 0.07, y + 0.06, 8));
      if (k < 4 && rand() < 0.55) {
        const [cx, cz] = P(k * 3.2, -10.5);
        parking.push({ x: cx, z: cz, heading: rot + (rand() < 0.5 ? 0 : Math.PI) });
      }
    }
    for (const [lx, lz] of [[-s.hw + 2, -s.hd + 2], [s.hw - 2, -s.hd + 2], [-s.hw + 2, s.hd - 2], [s.hw - 2, s.hd - 2]]) {
      const [px, pz] = P(lx, lz);
      palmSpots.push([px, pz, 0.9 + rand() * 0.3, y]);
    }
    walks.push([P(-15, -0.5), P(15, -0.5), P(15, -6), P(-15, -6), P(-15, -0.5)]);
  }

  // ---------- Bauernhof ----------
  {
    const f = plan.sites.farm;
    const y = f.y;
    put(f.cx, f.cz, 'dirtLot', mats.dirt, flatQuad(f.cx, f.cz, 1, 0, f.hw - 4, f.hd - 4, y + 0.04, 8));
    // Scheune mit Mansarddach
    const bx = f.cx - 22;
    const bz = f.cz - 6;
    const wallP = [[-7.5, 0], [-7.5, 5.5], [7.5, 5.5], [7.5, 0]];
    put(bx, bz, 'props', propMat, place(extrude(wallP, 24, '#9c2f24'), bx, y, bz));
    put(bx, bz, 'props', propMat, place(extrude([[-7.5, 0], [-7.5, 5.5], [-5.6, 8.8], [0, 10.4], [5.6, 8.8], [7.5, 5.5], [7.5, 0]], 0.01, '#9c2f24', true).translate(0, 0, 12), bx, y, bz));
    put(bx, bz, 'props', propMat, place(extrude([[-7.5, 0], [-7.5, 5.5], [-5.6, 8.8], [0, 10.4], [5.6, 8.8], [7.5, 5.5], [7.5, 0]], 0.01, '#9c2f24', true).translate(0, 0, -12), bx, y, bz));
    put(bx, bz, 'props', propMat, place(extrude([[-7.9, 5.2], [-5.8, 9.0], [0, 10.75], [5.8, 9.0], [7.9, 5.2]], 24.8, '#4a4744'), bx, y, bz));
    put(bx, bz, 'props', propMat, place(box(5, 4.4, 0.1, '#f0ede4').translate(0, 0, 12.03), bx, y, bz));
    put(bx, bz, 'props', propMat, place(box(4.4, 3.9, 0.12, '#7c241c').translate(0, 0.25, 12.06), bx, y, bz));
    obb(bx, bz, 1, 0, 7.5, 12, y - 1, y + 10.4);
    // Silos
    for (const [sx, sz] of [[f.cx - 40, f.cz - 18], [f.cx - 40, f.cz - 9]]) {
      put(sx, sz, 'metal', metalMat, place(cyl(3.2, 3.2, 14, 18, '#aeb3b6'), sx, y, sz));
      put(sx, sz, 'metal', metalMat, place(paint(new THREE.SphereGeometry(3.25, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2), '#9ea3a6'), sx, y + 14, sz));
      aabb(sx, sz, 3.2, y - 1, y + 17);
    }
    // Wohnhaus
    addHouse({
      x: f.cx + 20, z: f.cz + 14, rot: Math.PI, fx: 0, fz: -1, tx: 1, tz: 0, w: 11, d: 9, floors: 2, color: 4, roof: '#3f4248',
      garage: 0, car: true, y, roadX: f.cx + 20, roadZ: f.cz + 4, near: 0, setback: 5, lotW: 18, lotD: 22, side: 1, rx: 0, rz: 1,
    });
    // Schuppen
    put(f.cx + 22, f.cz - 18, 'props', propMat, place(box(12, 3.6, 8, '#8a6a4a'), f.cx + 22, y, f.cz - 18));
    put(f.cx + 22, f.cz - 18, 'props', propMat, place(box(12.6, 0.25, 8.8, '#56524d').rotateX(-0.12), f.cx + 22, y + 3.9, f.cz - 18));
    obb(f.cx + 22, f.cz - 18, 1, 0, 6, 4, y - 1, y + 4.2);
    // Strohballen im Hof
    // (lose: rollen beim Anschieben, fliegen bei schnellen Treffern – siehe bales.js)
    for (let k = 0; k < 6; k++) {
      const hx = f.cx - 2 + (k % 3) * 1.3;
      const hz = f.cz - 22 + (k > 2 ? 1.6 : 0);
      bales.add(hx, y, hz, 0, 0.75, 0.6);
    }
    // Zaun um den Hof (Einfahrt im Norden zum Feldweg): Felder zu je höchstens 3 m, das letzte
    // Feld einer Seite passend gekürzt; Pfosten an jedem Feldanfang und an der Einfahrt.
    const fx0 = f.cx - f.hw + 3;
    const fx1 = f.cx + f.hw - 3;
    const fz0 = f.cz - f.hd + 3;
    const fz1 = f.cz + f.hd - 3;
    const lines = [[fx0, fz0, fx1, fz0], [fx1, fz0, fx1, fz1], [fx1, fz1, fx0, fz1], [fx0, fz1, fx0, fz0]];
    const gate = (x, z) => Math.abs(x - SITES.farm.x) < 6 && z > f.cz + f.hd - 6;
    for (const [ax, az, cx2, cz2] of lines) {
      const len = Math.hypot(cx2 - ax, cz2 - az);
      const ux = (cx2 - ax) / len;
      const uz = (cz2 - az) / len;
      const rot = Math.atan2(-uz, ux);
      const segs = [];
      for (let t = 0; t < len - 0.05; t += 3) segs.push([t, Math.min(len, t + 3)]);
      segs.forEach(([t0, t1], k) => {
        const L = t1 - t0;
        const mx = ax + ux * (t0 + L / 2);
        const mz = az + uz * (t0 + L / 2);
        if (gate(mx, mz)) return;
        const px = ax + ux * t0;
        const pz = az + uz * t0;
        const refs = [instAt('fenceRails', px, y, pz, rot, L, 1, 1), instAt('fencePost', px, y, pz, rot)];
        const nxt = segs[k + 1];
        const endPost = nxt && gate(ax + ux * (nxt[0] + (nxt[1] - nxt[0]) / 2), az + uz * (nxt[0] + (nxt[1] - nxt[0]) / 2));
        if (endPost) refs.push(instAt('fencePost', ax + ux * t1, y, az + uz * t1, rot));
        brk.add({
          type: 'fence', x: mx, z: mz, y, rot, ux, uz, hl: L / 2, hw: 0.12, h: 1.2, thr: 4, mass: 25,
          refs,
          piece: () => {
            const parts = [
              box(L, 0.1, 0.06, '#8b6e50').translate(0, 0.9, 0), box(L, 0.1, 0.06, '#8b6e50').translate(0, 0.5, 0),
              box(0.15, 1.2, 0.15, '#7a5f44').translate(-L / 2, 0, 0),
            ];
            if (endPost) parts.push(box(0.15, 1.2, 0.15, '#7a5f44').translate(L / 2, 0, 0));
            return mergeGeometries(parts);
          },
        }, colliders);
      });
    }
    parking.push({ x: f.cx + 8, z: f.cz + 18, heading: Math.PI / 2 });
    walks.push([[f.cx - 12, f.cz + 8], [f.cx + 12, f.cz + 8], [f.cx + 12, f.cz - 10], [f.cx - 12, f.cz - 10], [f.cx - 12, f.cz + 8]]);
  }

  // ---------- Felder ----------
  for (const fd of plan.fields) {
    const S = 6;
    const nx = Math.max(1, Math.round((fd.x1 - fd.x0) / S));
    const nz = Math.max(1, Math.round((fd.z1 - fd.z0) / S));
    const pos = [];
    const uv = [];
    const index = [];
    // Höhen merken: der Boden für Räder, Füße und Reifenspuren ist hier die Feldoberfläche
    fd.nx = nx;
    fd.nz = nz;
    fd.h = new Float32Array((nx + 1) * (nz + 1));
    for (let j = 0; j <= nz; j++) {
      for (let i = 0; i <= nx; i++) {
        const x = fd.x0 + ((fd.x1 - fd.x0) * i) / nx;
        const z = fd.z0 + ((fd.z1 - fd.z0) * j) / nz;
        const y = heightFn(x, z) + 0.1;
        fd.h[j * (nx + 1) + i] = y;
        pos.push(x, y, z);
        uv.push(x / 8, z / 8);
        if (i < nx && j < nz) {
          const a = j * (nx + 1) + i;
          index.push(a, a + nx + 1, a + 1, a + 1, a + nx + 1, a + nx + 2);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    g.computeVertexNormals();
    const cxm = (fd.x0 + fd.x1) / 2;
    const czm = (fd.z0 + fd.z1) / 2;
    put(cxm, czm, `field${fd.kind}`, fieldMats[fd.kind], g.toNonIndexed());
    if (fd.kind === 0) {
      for (let k = 0; k < 9; k++) {
        const hx = lerp(fd.x0 + 6, fd.x1 - 6, rand());
        const hz = lerp(fd.z0 + 6, fd.z1 - 6, rand());
        bales.add(hx, heightFn(hx, hz) + 0.1, hz, rand() * Math.PI, 0.8, 0.625); // auf der Feldoberfläche
      }
    }
  }

  // ---------- Flugplatz ----------
  {
    const A = AIRFIELD;
    const y = A.y;
    const rx = A.runwayX;
    const L = A.runwayHalfLen;
    put(rx, 0, 'lot', mats.lot, flatQuad(rx, 0, 0, 1, L, A.runwayHalfW, y + 0.05, 8));
    const white = (cx, cz, hl, hw) => put(cx, cz, 'markW', mats.markWhite, flatQuad(cx, cz, 0, 1, hl, hw, y + 0.065, 8));
    const yellow = (cx, cz, ux, uz, hl, hw) => put(cx, cz, 'markY', mats.markYellow, flatQuad(cx, cz, ux, uz, hl, hw, y + 0.065, 8));
    for (let z = -L + 70; z < L - 70; z += 50) white(rx, z + 15, 15, 0.45);
    for (const s of [-1, 1]) white(rx + s * (A.runwayHalfW - 0.8), 0, L - 2, 0.45);
    for (const end of [-1, 1]) {
      for (let k = 0; k < 4; k++) {
        for (const s of [-1, 1]) white(rx + s * (2 + k * 3.2), end * (L - 22), 15, 0.8);
      }
      for (const s of [-1, 1]) white(rx + s * 7, end * (L - 150), 22, 2);
    }
    // Pistennummern aus Balken (18 im Norden, 36 im Süden)
    const SEG = {
      1: ['b', 'c'], 3: ['a', 'b', 'g', 'c', 'd'], 6: ['a', 'f', 'g', 'e', 'c', 'd'], 8: ['a', 'b', 'c', 'd', 'e', 'f', 'g'],
    };
    const digit = (dgt, ox, oz, ru, rv) => {
      // Ziffer 4 m breit, 9 m hoch; u = rechts, v = oben (aus Sicht des anfliegenden Piloten)
      const segs = { a: [0, 9, 2, 0.5], b: [2, 6.75, 0.5, 2.25], c: [2, 2.25, 0.5, 2.25], d: [0, 0, 2, 0.5], e: [-2, 2.25, 0.5, 2.25], f: [-2, 6.75, 0.5, 2.25], g: [0, 4.5, 2, 0.5] };
      for (const sname of SEG[dgt]) {
        const [u, v, hu, hv] = segs[sname];
        const px = ox + ru[0] * u + rv[0] * v;
        const pz = oz + ru[1] * u + rv[1] * v;
        put(px, pz, 'markW', mats.markWhite, flatQuad(px, pz, rv[0], rv[1], hv, hu, y + 0.065, 8));
      }
    };
    // Norden: Anflug Richtung Süden (+z), rechts = -x
    digit(1, rx + 3, -L + 46, [-1, 0], [0, 1]);
    digit(8, rx - 3, -L + 46, [-1, 0], [0, 1]);
    digit(3, rx - 3, L - 46, [1, 0], [0, -1]);
    digit(6, rx + 3, L - 46, [1, 0], [0, -1]);
    // Rollweg, Verbindungen, Vorfeld
    put(A.taxiX, 0, 'lot', mats.lot, flatQuad(A.taxiX, 0, 0, 1, L - 8, A.taxiHalfW, y + 0.04, 8));
    yellow(A.taxiX, 0, 0, 1, L - 12, 0.15);
    for (const z of [-L + 12, 0, L - 12]) {
      const cx = (rx + A.taxiX) / 2;
      put(cx, z, 'lot', mats.lot, flatQuad(cx, z, 1, 0, (A.taxiX - rx) / 2, 7, y + 0.045, 8));
      yellow(cx + 4, z, 1, 0, (A.taxiX - rx) / 2 - 6, 0.15);
    }
    const ap = A.apron;
    put((ap.x0 + ap.x1) / 2, 0, 'apron', mats.apron, flatQuad((ap.x0 + ap.x1) / 2, 0, 0, 1, (ap.z1 - ap.z0) / 2, (ap.x1 - ap.x0) / 2, y + 0.05, 4));
    // Begehbar: Terminal (Café, Flugschule), Werkstatt + Autohaus, Tower mit Flugleitung, vier Hangars
    buildAirfieldBuildings(K, A, { propMat, metalMat, concrete: mats.concrete, lot: mats.lot, sign, parking, boards: shopBoards(renderer, nightLights), paint: shopPaint(K, nightLights) });
    put(-989, 10, 'signAir', sign('FLUGPLATZ', { bg: '#20456b', glow: '#bfe4ff', font: 'bold 64px sans-serif' }), new THREE.PlaneGeometry(12, 2.2).rotateY(Math.PI / 2).translate(-989 + 8.1, y + 5.6, 10));
    for (const z of [-12, 8, 28]) nightLights.licht.lampe({ x: -974, y, z, r: 13, farbe: LICHT.laden, k: 0.75 }); // vor den Fenstern des Terminals
    for (const z of [-20, 14, 48]) nightLights.licht.lampe({ x: ap.x1 - 9, y, z, r: 17, farbe: LICHT.mast, k: 0.8 }); // Vorfeld
    // Parkplatz am Ende der Westallee
    put(-964, 7, 'lot', mats.lot, flatQuad(-964, 7, 0, 1, 25, 13, y + 0.03, 8));
    for (let k = -4; k <= 4; k++) {
      put(-970, k * 3.2 + 2, 'markW', mats.markWhite, flatQuad(-970, k * 3.2 + 2, 1, 0, 2.6, 0.07, y + 0.045, 8));
      if (k < 4 && rand() < 0.6) parking.push({ x: -970, z: k * 3.2 + 3.6, heading: rand() < 0.5 ? Math.PI / 2 : -Math.PI / 2 });
    }
    // Windsack (der Sack selbst weht im Wind: nature.js)
    put(-1058, -230, 'props', propMat, place(box(0.15, 7, 0.15, '#9a9a9a'), -1058, y, -230));
    aabb(-1058, -230, 0.2, y - 1, y + 7);
    // Flugzeuge auf den Abstellplätzen: fliegbar, siehe planes.js
    // Pisten- und Rollwegbefeuerung: kleine Lampen auf Stielen (tags sichtbar, nachts leuchten die Glows)
    const lampParts = [];
    const lamp = (x, z, hex, c) => {
      lampParts.push(place(cyl(0.05, 0.06, 0.3, 5, '#cfd0cc'), x, y + 0.05, z), place(cyl(0.1, 0.12, 0.1, 6, hex), x, y + 0.35, z));
      glows.push({ x, y: y + 0.45, z, c });
    };
    for (let z = -L; z <= L; z += 60) for (const s of [-1, 1]) lamp(rx + s * (A.runwayHalfW + 1.5), z, '#f2ecd2', [1, 0.92, 0.75]);
    for (const end of [-1, 1]) for (let x = -14; x <= 14; x += 4) lamp(rx + x, end * (L + 2), end < 0 ? '#7fe39a' : '#ef7a6a', end < 0 ? [0.3, 1, 0.45] : [1, 0.2, 0.15]);
    const conn = [-L + 12, 0, L - 12];
    for (let z = -L + 14; z <= L - 14; z += 36) {
      for (const s of [-1, 1]) {
        if (s < 0 && conn.some((c) => Math.abs(z - c) < 10)) continue; // Abzweig zur Piste
        if (s > 0 && ((z > A.apron.z0 - 4 && z < A.apron.z1 + 4) || (z > A.fuel.z0 - 4 && z < A.fuel.z1 + 4))) continue; // Vorfeld, Tankstelle
        lamp(A.taxiX + s * (A.taxiHalfW + 0.8), z, '#6f8ff0', [0.25, 0.45, 1]);
      }
    }
    put(rx, 0, 'props', propMat, mergeGeometries(lampParts));
    // Abstellplätze: gelbe Führungslinie vom Rollweg, Haltebalken am Bugrad, Flügelspitzen-Markierungen
    for (const st of A.stands) {
      // Bugrad-Abstand, Abstand der Flügelspitzen-Linien, deren halbe Länge (wie planes.js / jets.js)
      const [noseZ, half, len] = STAND_MARKS[st.type] || STAND_MARKS.prop;
      const nose = st.x - noseZ;
      yellow((A.apron.x0 + st.x + 6) / 2, st.z, 1, 0, (st.x + 6 - A.apron.x0) / 2, 0.12);
      yellow(nose - 0.6, st.z, 0, 1, 1.6, 0.18);
      for (const s of [-1, 1]) yellow(st.x - 1, st.z + s * half, 1, 0, len, 0.08);
    }

    // Flugzeug-Tankstelle: Betonplatz, Tank auf Sätteln, Zapfsäule mit Schlauchtrommel, Tankwagen, Schild
    {
      const F = A.fuel;
      const fx = (F.x0 + F.x1) / 2;
      const fz = (F.z0 + F.z1) / 2;
      put(fx, fz, 'apron', mats.apron, flatQuad(fx, fz, 0, 1, (F.z1 - F.z0) / 2, (F.x1 - F.x0) / 2, y + 0.05, 4));
      for (const s of [-1, 1]) yellow(fx + s * ((F.x1 - F.x0) / 2 - 0.5), fz, 0, 1, (F.z1 - F.z0) / 2 - 0.5, 0.15);
      for (const zz of [F.z0 + 0.5, F.z1 - 0.5]) yellow(fx, zz, 1, 0, (F.x1 - F.x0) / 2 - 0.5, 0.15);
      yellow(fx - 2, fz - 2, 1, 0, 6, 0.15); // Halteposition für Flugzeuge
      const parts = [];
      // Tank (liegend, längs z) auf zwei Sätteln, mit Leiter und Laufsteg
      const tx = F.x1 - 4.5;
      const tz = F.z1 - 9;
      parts.push(paint(new THREE.CylinderGeometry(1.6, 1.6, 10, 16).rotateX(Math.PI / 2).translate(tx, y + 2.3, tz), '#e9e6dc'));
      for (const e of [-1, 1]) parts.push(paint(new THREE.SphereGeometry(1.6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 1).rotateX(e * Math.PI / 2).translate(tx, y + 2.3, tz + e * 5), '#e9e6dc'));
      parts.push(paint(new THREE.CylinderGeometry(1.62, 1.62, 0.5, 16, 1, true).rotateX(Math.PI / 2).translate(tx, y + 2.3, tz), '#c8302c'));
      for (const e of [-3.2, 3.2]) parts.push(place(box(2.6, 1.1, 0.6, '#8d8f8c'), tx, y + 0.05, tz + e));
      parts.push(place(box(0.5, 0.08, 7, '#6d7073'), tx, y + 3.95, tz));
      for (const s of [-0.25, 0.25]) parts.push(place(box(0.05, 3.9, 0.05, '#6d7073'), tx - 1.75, y + 0.05, tz + 3.6 + s));
      for (let k = 1; k < 9; k++) parts.push(place(box(0.05, 0.04, 0.5, '#6d7073'), tx - 1.75, y + 0.05 + k * 0.45, tz + 3.6));
      // Auffangwanne
      for (const [cx, cz, w, d] of [[tx, tz - 6, 4.2, 0.2], [tx, tz + 6, 4.2, 0.2], [tx - 2.1, tz, 0.2, 12], [tx + 2.1, tz, 0.2, 12]]) parts.push(place(box(w, 0.45, d, '#a9aaa6'), cx, y + 0.05, cz));
      // Zapfsäule auf Insel mit Anfahrschutz
      const px = fx + 3;
      const pz = fz - 2;
      parts.push(place(box(1.4, 0.2, 3.6, '#b7b8b4'), px, y + 0.05, pz));
      parts.push(place(box(0.8, 1.7, 0.6, '#c8302c'), px, y + 0.25, pz - 0.6));
      parts.push(place(box(0.05, 0.4, 0.5, '#20252b'), px - 0.42, y + 1.3, pz - 0.6));
      parts.push(paint(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 14).rotateZ(Math.PI / 2).translate(px, y + 0.95, pz + 0.7), '#2a2b2d'));
      parts.push(paint(new THREE.CylinderGeometry(0.2, 0.2, 0.38, 10).rotateZ(Math.PI / 2).translate(px, y + 0.95, pz + 0.7), '#d8d8d4'));
      for (const e of [-1.6, 1.6]) parts.push(place(cyl(0.1, 0.1, 1.0, 8, '#e3a21a'), px - 0.8, y + 0.05, pz + e));
      // Schild auf zwei Pfosten
      for (const s of [-1.6, 1.6]) parts.push(place(box(0.14, 3.6, 0.14, '#5c5f63'), F.x0 + 1.5, y + 0.05, F.z0 + 6 + s));
      // Tankwagen (Fahrerhaus, Tank, Räder)
      const wx = F.x0 + 6;
      const wz = F.z1 - 7;
      parts.push(place(box(2.3, 0.6, 7.6, '#3a3c40'), wx, y + 0.65, wz));
      parts.push(place(box(2.3, 1.9, 1.9, '#e3a21a'), wx, y + 1.0, wz + 2.75));
      parts.push(place(box(2.2, 0.75, 0.06, '#1d2b37'), wx, y + 2.0, wz + 3.72));
      parts.push(paint(new THREE.CylinderGeometry(1.05, 1.05, 4.9, 14).rotateX(Math.PI / 2).scale(1, 0.85, 1).translate(wx, y + 2.15, wz - 1.0), '#e9e6dc'));
      parts.push(paint(new THREE.CylinderGeometry(1.07, 1.07, 0.3, 14, 1, true).rotateX(Math.PI / 2).scale(1, 0.85, 1).translate(wx, y + 2.15, wz - 1.0), '#c8302c'));
      for (const [ox, oz] of [[-1, 2.7], [1, 2.7], [-1, -1.6], [1, -1.6], [-1, -2.8], [1, -2.8]]) {
        parts.push(paint(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 12).rotateZ(Math.PI / 2).translate(wx + ox * 1.02, y + 0.5, wz + oz), '#1c1c1d'));
      }
      put(fx, fz, 'props', propMat, mergeGeometries(parts));
      put(F.x0 + 1.5, F.z0 + 6, 'signFuel', sign('FLUGBENZIN', { bg: '#c8302c', glow: '#fff1c8', w: 256, h: 64, font: 'bold 40px sans-serif' }),
        new THREE.BoxGeometry(0.25, 1.1, 4.4).translate(F.x0 + 1.5, y + 3.2, F.z0 + 6));
      // Kollision: Tank, Wanne, Säule, Wagen, Schild
      obb(tx, tz, 0, 1, 6.1, 2.2, y - 1, y + 4.1);
      obb(px, pz, 0, 1, 1.8, 0.7, y - 1, y + 2.0);
      obb(wx, wz, 0, 1, 3.8, 1.2, y - 1, y + 3.0);
      obb(F.x0 + 1.5, F.z0 + 6, 0, 1, 2.2, 0.15, y - 1, y + 3.8);
      glows.push({ x: px, y: y + 2.4, z: pz, c: [1, 0.85, 0.6] }, { x: tx - 1.75, y: y + 4.3, z: tz + 3.6, c: [1, 0.85, 0.6] });
    }
    walks.push([[-979, -16], [-979, 42], [-952, 42], [-952, -16], [-979, -16]]);
  }

  // ---------- Windräder ----------
  const rotorGeo = (() => {
    const parts = [paint(new THREE.SphereGeometry(1.2, 12, 8).scale(1, 1, 1.6), '#f2f2f0')];
    for (let k = 0; k < 3; k++) {
      const b = new THREE.BoxGeometry(1.6, 30, 0.3);
      const p = b.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const t = (p.getY(i) + 15) / 30;
        p.setX(i, p.getX(i) * (1 - 0.75 * t));
      }
      b.translate(0, 15.5, 0).rotateZ((k * Math.PI * 2) / 3);
      parts.push(paint(b, '#f4f4f2'));
    }
    return mergeGeometries(parts);
  })();
  const rotors = new THREE.InstancedMesh(rotorGeo, propMatInst, TURBINES.length);
  rotors.castShadow = true;
  const turb = TURBINES.map(([x, z], i) => {
    const y = heightFn(x, z) - 0.5;
    put(x, z, 'props', propMat, place(cyl(1.25, 2.2, 64, 14, '#eeeeec'), x, y, z));
    const yaw = -Math.PI / 2 + (vnoise(i * 3.1, 2) * 0.3);
    put(x, z, 'props', propMat, place(box(2.6, 2.8, 8, '#e6e6e2').translate(0, 0, -1.8), x, y + 63.5, z, yaw));
    aabb(x, z, 2.2, y - 1, y + 64);
    nightLights.beacons.push({ x: x - Math.sin(yaw) * 3, y: y + 67, z: z - Math.cos(yaw) * 3, p: 0.7, s: 3.4 });
    return { x, y: y + 64.9, z, yaw, a: i * 1.3, sp: 1 + 0.2 * i % 0.6 };
  });
  scene.add(rotors);
  const _o = new THREE.Object3D();
  updaters.push((dt) => {
    turb.forEach((t, i) => {
      t.a += dt * t.sp;
      _o.position.set(t.x + Math.sin(t.yaw) * 2.4, t.y, t.z + Math.cos(t.yaw) * 2.4);
      _o.rotation.set(0, t.yaw, t.a, 'YXZ');
      _o.updateMatrix();
      rotors.setMatrixAt(i, _o.matrix);
    });
    rotors.instanceMatrix.needsUpdate = true;
  });

  // ---------- Wasser: Teich und Bach ----------
  {
    const pond = new THREE.Mesh(new THREE.CircleGeometry(POND.r * 1.18, 48).rotateX(-Math.PI / 2), waterMat);
    pond.position.set(POND.x, POND.y, POND.z);
    scene.add(pond);
    const pts = GORGE.pts;
    const pos = [];
    const index = [];
    let total = 0;
    const lens = [];
    for (let i = 0; i < pts.length - 1; i++) { lens.push(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])); total += lens[i]; }
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)));
    const n = Math.round(total / 4);
    const P = curve.getSpacedPoints(n);
    for (let i = 0; i <= n; i++) {
      const a = P[Math.max(0, i - 1)];
      const b = P[Math.min(n, i + 1)];
      const tx = b.x - a.x;
      const tz = b.z - a.z;
      const l = Math.hypot(tx, tz);
      const w = GORGE.halfW + 3;
      const y = gorgeBed(i / n) + 0.12;
      pos.push(P[i].x - (tz / l) * w, y, P[i].z + (tx / l) * w, P[i].x + (tz / l) * w, y, P[i].z - (tx / l) * w);
      if (i < n) index.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(index);
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) g.index.array.reverse();
    g.computeVertexNormals();
    const creek = new THREE.Mesh(g, waterMat);
    scene.add(creek);
    // Schilf am Teichufer
    const reeds = [];
    for (let k = 0; k < 70; k++) {
      const a = rand() * Math.PI * 2;
      const r = POND.r * (0.92 + rand() * 0.22);
      const x = POND.x + Math.cos(a) * r;
      const z = POND.z + Math.sin(a) * r;
      const y = heightFn(x, z);
      for (let b = 0; b < 5; b++) {
        const blade = box(0.06, 1.2 + rand() * 0.9, 0.06, rand() < 0.5 ? '#7d8f45' : '#9a9a58');
        blade.rotateZ((rand() - 0.5) * 0.4).rotateX((rand() - 0.5) * 0.4);
        reeds.push(blade.translate(x + (rand() - 0.5) * 0.8, y - 0.2, z + (rand() - 0.5) * 0.8));
      }
    }
    put(POND.x, POND.z, 'reeds', propMat, mergeGeometries(reeds));
  }

  // ---------- Skigebiet: Lifte, Pisten, Dorf, Hütten, Funpark, Aussichtspunkt ----------
  buildSki(scene, renderer, { plan: plan.ski, heightFn, put, colliders, K, propMat, propMatInst, metalMat, mats, parking, walks, updaters, glows, nightLights });

  // ---------- Waffenläden (Stadt; der im Skidorf entsteht in buildSki) ----------
  const gunShops = (ctx.gunSites || []).map((s) => buildGunShop(K, s, { glows }));
  if (plan.ski.gunShopInfo) gunShops.push(plan.ski.gunShopInfo);

  // ---------- Leuchtpunkte (nachts) ----------
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute('position', new THREE.Float32BufferAttribute(glows.flatMap((g) => [g.x, g.y, g.z]), 3));
  gGeo.setAttribute('color', new THREE.Float32BufferAttribute(glows.flatMap((g) => g.c), 3));
  const glowMat = imNebel(new THREE.PointsMaterial({
    map: TX.glowTexture(), size: 2.2, sizeAttenuation: true, vertexColors: true, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0,
  }));
  const glowPts = new THREE.Points(gGeo, glowMat);
  glowPts.visible = false;
  scene.add(glowPts);
  nightLights.points = [...(nightLights.points || []), glowPts];

  // Gebäude aufteilen: Hülle in die Umland-Kacheln, Einrichtung erst in der Nähe (rooms.js)
  K.finish(ctx.rooms);

  return {
    parking,
    walks,
    kit: K,
    interiors: { zones: K.zones, interactions: K.interactions, repairZones: K.repairZones, bays: K.bays, dealer: K.dealer || null },
    gunShops,
    update(dt, cam) {
      for (const u of updaters) u(dt, cam);
    },
  };
}

// ---------------------------------------------------------------- Bäume im Umland

/** Laubbaum / Nadelbaum in zwei Detailstufen (Vertexfarben). */
function treeGeometries() {
  const trunk = (h, seg) => cyl(0.18, 0.3, h, seg, '#5e4630');
  const crown = (detail, blobs, hex) => {
    const parts = blobs.map(([x, y, z, r]) => paint(new THREE.IcosahedronGeometry(r, detail).translate(x, y, z), hex));
    return parts;
  };
  const decHi = mergeGeometries([trunk(3.2, 7), ...crown(1, [[0, 4.4, 0, 2.2], [1.1, 3.8, 0.4, 1.6], [-0.9, 4.0, -0.5, 1.7], [0.2, 5.4, 0.1, 1.5]], '#5d7f39')]);
  const decLo = mergeGeometries([trunk(3.2, 4), ...crown(0, [[0, 4.5, 0, 2.6]], '#5d7f39')]);
  const conHi = mergeGeometries([
    trunk(2.2, 6),
    paint(new THREE.ConeGeometry(2.6, 4.2, 9).translate(0, 3.6, 0), '#3d5e34'),
    paint(new THREE.ConeGeometry(2.1, 3.6, 9).translate(0, 5.6, 0), '#41643a'),
    paint(new THREE.ConeGeometry(1.4, 3.0, 9).translate(0, 7.6, 0), '#46693c'),
  ]);
  const conLo = mergeGeometries([trunk(2.2, 3), paint(new THREE.ConeGeometry(2.5, 8, 6).translate(0, 5.2, 0), '#3f6137')]);
  // verschneite Tanne: über jedem grünen Kegel eine etwas weitere weiße Haube, unten bleibt ein grüner Saum
  const tier = (r, h, y, seg, green) => [
    paint(new THREE.ConeGeometry(r, h, seg).translate(0, y, 0), green),
    paint(new THREE.ConeGeometry(r * 0.86, h * 0.8, seg).translate(0, y + h * 0.1 + 0.04, 0), '#eef2f7'),
  ];
  const snowHi = mergeGeometries([
    trunk(2.2, 6),
    ...tier(2.6, 4.2, 3.6, 9, '#2f4b2c'),
    ...tier(2.1, 3.6, 5.6, 9, '#33502f'),
    ...tier(1.4, 3.0, 7.6, 9, '#375533'),
  ]);
  const snowLo = mergeGeometries([trunk(2.2, 3), ...tier(2.5, 8, 5.2, 6, '#2f4b2c')]);
  return [[decHi, decLo], [conHi, conLo], [snowHi, snowLo]];
}

/**
 * Wälder und einzelne Bäume. Pro 200-m-Kachel ein InstancedMesh je Baumart und Detailstufe.
 * exclude(x, z) -> true, wenn dort kein Baum stehen darf.
 */
export function buildTrees(scene, extraSpots, { heightFn, exclude, colliders }) {
  const rand = TX.mulberry32(555);
  const CELL = 200;
  const cells = new Map();
  const add = (t) => {
    const k = `${Math.floor(t.x / CELL)},${Math.floor(t.z / CELL)}`;
    if (!cells.has(k)) cells.set(k, { x0: Math.floor(t.x / CELL) * CELL, z0: Math.floor(t.z / CELL) * CELL, trees: [[], [], []] });
    cells.get(k).trees[t.kind].push(t);
  };
  const STEP = 16;
  for (let gx = WORLD.x0 + 20; gx < WORLD.x1 - 20; gx += STEP) {
    for (let gz = WORLD.z0 + 20; gz < WORLD.z1 - 20; gz += STEP) {
      const x = gx + (rand() - 0.5) * STEP * 0.85;
      const z = gz + (rand() - 0.5) * STEP * 0.85;
      const r = rand();
      const dC = cityDistance(x, z);
      if (dC < 24) continue;
      const forest = fbm(x / 260 + 3, z / 260 - 7, 3);
      // in den Bergen (westlich des Flugplatzes) mehr Bergwald
      const alp = smooth(-1180, -1400, x);
      const f = forest + 0.12 * alp;
      let p = f > 0.14 ? 0.62 + 0.2 * alp : f > 0.05 ? 0.16 + 0.12 * alp : 0.035;
      if (dC < 140) p *= 0.45;
      if (r > p) continue;
      if (exclude(x, z)) continue;
      const e = 2.5;
      const h = heightFn(x, z);
      const sl = Math.hypot(heightFn(x + e, z) - heightFn(x - e, z), heightFn(x, z + e) - heightFn(x, z - e)) / (2 * e);
      if (sl > 0.75) continue;
      // Baumgrenze
      if (h > 370 + 30 * vnoise(x / 120, z / 120)) continue;
      const north = z < -450 || Math.max(Math.abs(x), Math.abs(z)) > 1150 || h > 28;
      let kind = rand() < (north || alp > 0.5 ? 0.75 + 0.2 * alp : 0.2) ? 1 : 0;
      if (snowCover(x, z, h) > 0.45 + 0.3 * rand()) kind = 2;
      // Bergfichten sind deutlich größer als die Bäume im Flachland
      const big = kind ? 1 + 0.65 * alp : 1;
      add({ x, z, y: h - 0.3, s: (0.8 + rand() * 0.55) * big, kind });
    }
  }
  for (const t of extraSpots) add({ ...t, y: t.y - 0.05 });

  const geos = treeGeometries();
  const mat = sway(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }), { height: 7, amp: 0.2, flutter: 0.035 });
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();
  const list = [];
  let count = 0;
  for (const cell of cells.values()) {
    const meshes = [];
    cell.trees.forEach((trees, kind) => {
      if (!trees.length) return;
      const hi = new THREE.InstancedMesh(geos[kind][0], mat, trees.length);
      const lo = new THREE.InstancedMesh(geos[kind][1], mat, trees.length);
      trees.forEach((t, i) => {
        dummy.position.set(t.x, t.y, t.z);
        dummy.rotation.set(0, rand() * Math.PI * 2, 0);
        dummy.scale.setScalar(t.s);
        dummy.updateMatrix();
        hi.setMatrixAt(i, dummy.matrix);
        lo.setMatrixAt(i, dummy.matrix);
        if (kind === 2) { const v = 0.9 + rand() * 0.12; col.setRGB(v, v, v + 0.02); }
        else col.setRGB(0.82 + rand() * 0.3, 0.85 + rand() * 0.25, 0.75 + rand() * 0.25);
        hi.setColorAt(i, col);
        lo.setColorAt(i, col);
        const r = 0.32 * t.s;
        colliders.push({ minX: t.x - r, maxX: t.x + r, minZ: t.z - r, maxZ: t.z + r, minY: t.y - 1, maxY: t.y + 3, cam: false, camPush: true });
        const cr = (kind ? 1.6 : 1.9) * t.s;
        colliders.push({ minX: t.x - cr, maxX: t.x + cr, minZ: t.z - cr, maxZ: t.z + cr, minY: t.y + 2.6 * t.s, maxY: t.y + 6 * t.s, cam: false, camPush: true, solid: false });
      });
      for (const m of [hi, lo]) {
        m.computeBoundingSphere();
        m.visible = false;
        m.receiveShadow = true;
        m.matrixAutoUpdate = false; // steht still – Matrix nicht jedes Bild neu berechnen
        scene.add(m);
      }
      hi.castShadow = true;
      meshes.push({ hi, lo });
      count += trees.length;
    });
    list.push({ ...cell, meshes, shown: null });
  }
  return {
    count,
    update(cam, viewDist, hiDist = 140) {
      for (const c of list) {
        const dx = Math.max(c.x0 - cam.x, 0, cam.x - c.x0 - CELL);
        const dz = Math.max(c.z0 - cam.z, 0, cam.z - c.z0 - CELL);
        const d = Math.hypot(dx, dz);
        const want = d > viewDist ? 0 : d < hiDist ? 1 : 2;
        if (want === c.shown) continue;
        c.shown = want;
        for (const m of c.meshes) {
          m.hi.visible = want === 1;
          m.lo.visible = want === 2;
        }
      }
    },
  };
}
