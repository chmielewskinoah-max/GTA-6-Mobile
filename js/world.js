import * as THREE from 'three';
import { wetSurface } from './wet.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';
import { CITY_EDGE, AIRFIELD, ALPS, TURBINES, POND, PLAY } from './layout.js';
import { Terrain, baseHeight, carveWater, waterLevelAt, vnoise, fbm, smooth, cityDistance, snowCover, pisteMask } from './terrain.js';
import { GroundCover } from './groundcover.js';
import { buildRoadNetwork, buildRoadMeshes } from './roads.js';
import { planOutskirts, buildOutskirts, buildTrees } from './outskirts.js';
import { Breakables, PROP_GEOS, paintGeo } from './breakables.js';
import { Bales } from './bales.js';
import { TrafficSignals } from './signals.js';
import { Rooms } from './rooms.js';
import { InstPools } from './instpool.js';
import { buildEntrance, HOME } from './apartment.js';
import { buildStops } from './stops.js';
import { CityWindows, Beacons } from './windows.js';
import { sway } from './nature.js';
import { NEU } from './city/flag.js';
import { SightsLive } from './city/sightslive.js';
import { insidePoly, overPoly, pushOutOfPoly, rayPoly } from './polybox.js';
import { cityHeight } from './terrain.js';
import { covered, nearCity, coastX, zoneAt } from './city/plan.js';
import { buildCity, cityGround } from './city/build.js';
import { PLOTS } from './city/plots.js';
import { HOME_AT } from './city/streets.js';
import { streetSide } from './city/street.js';
import { CITY_PROPS, lanternGeometry } from './city/props.js';

// Stadt (flaches Straßenraster mit Blöcken) in der Mitte, rundherum Gelände mit Hügeln,
// Straßen und dem Umland (terrain.js, roads.js, outskirts.js).

export const BLOCK = 50;      // Abstand der Straßenmitten
export const ROAD = 12;       // Straßenbreite
export const HALF_BLOCKS = 4; // 8 x 8 Blöcke
const CITY_HALF = HALF_BLOCKS * BLOCK;
const CURB = 0.15;            // Höhe der Gehwege
const SIDEWALK = 3;
const LOT = BLOCK - ROAD;     // Seitenlänge eines Blocks
const GROUND_FLOOR = 4.5;     // Höhe der Ladenzeile
const FLOOR = 3;
// Werkstatt in der Stadt: Block (i, j), Viertel (ox, oz) – Einfahrt zur Straße in oz-Richtung
const WORKSHOP = { i: 0, j: 1, ox: 1, oz: -1 };
// Waffenläden in der Stadt: Block (i, j), Viertel (ox, oz); die Front zeigt in ox-Richtung zur Straße
const GUNSHOPS = [
  { id: 'kaliber', i: 1, j: 0, ox: -1, oz: 1 },
  { id: 'zielwerk', i: -2, j: -1, ox: 1, oz: -1 },
];

// ---------------------------------------------------------------- Geometrie-Helfer

/**
 * Nimmt ausgewählte Seiten einer Box (0:+x 1:-x 2:+y 3:-y 4:+z 5:-z) als nicht-indizierte
 * Geometrie mit Ursprung unten mittig. uv(face, u, v) skaliert die Texturkoordinaten.
 */
function boxFaces(w, h, d, faces, uv = (f, u, v) => [u, v]) {
  const src = new THREE.BoxGeometry(w, h, d);
  const pos = src.attributes.position;
  const nor = src.attributes.normal;
  const uvs = src.attributes.uv;
  const P = [];
  const N = [];
  const U = [];
  for (const grp of src.groups) {
    if (!faces.includes(grp.materialIndex)) continue;
    for (let i = grp.start; i < grp.start + grp.count; i++) {
      const v = src.index.getX(i);
      P.push(pos.getX(v), pos.getY(v) + h / 2, pos.getZ(v));
      N.push(nor.getX(v), nor.getY(v), nor.getZ(v));
      U.push(...uv(grp.materialIndex, uvs.getX(v), uvs.getY(v)));
    }
  }
  src.dispose();
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return g;
}

const tmpColor = new THREE.Color();
/** Macht aus beliebiger Geometrie ein einfarbiges Deko-Teil (Vertexfarbe) zum Zusammenführen. */
function colored(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  tmpColor.set(hex);
  const n = g.attributes.position.count;
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    col[i * 3] = tmpColor.r;
    col[i * 3 + 1] = tmpColor.g;
    col[i * 3 + 2] = tmpColor.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function propBox(w, h, d, hex) {
  return colored(boxFaces(w, h, d, [0, 1, 2, 3, 4, 5]), hex);
}

// ---------------------------------------------------------------- Palmen & Bäume

/** Palme; ohne Angaben das volle Modell, mit kleineren Zahlen die vereinfachte für die Ferne. */
function palmGeometry(TS = 12, RS = 8, FL = 10, FW = 2) {
  const H = 7;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, H * 0.55, 0),
    new THREE.Vector3(0.9, H, 0)
  );
  const trunk = new THREE.TubeGeometry(curve, TS, 0.2, RS, false);
  const pos = trunk.attributes.position;
  const uv = trunk.attributes.uv;
  const c = new THREE.Vector3();
  for (let i = 0; i <= TS; i++) {
    curve.getPointAt(i / TS, c);
    const taper = 1.3 - 0.5 * (i / TS);
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * taper, c.y + (pos.getY(k) - c.y) * taper, c.z + (pos.getZ(k) - c.z) * taper);
      uv.setXY(k, j / RS, (i / TS) * 7);
    }
  }
  trunk.computeVertexNormals();

  const top = curve.getPoint(1);
  const fronds = [];
  const n = 10;
  for (let f = 0; f < n; f++) {
    const len = 3.3;
    const g = new THREE.PlaneGeometry(1.4, len, FW, FL);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, len / 2);
    const droop = 0.18 + (f % 3) * 0.05;
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      const s = p.getZ(k);
      p.setY(k, 0.6 * s - droop * s * s - Math.abs(x) * 0.35);
    }
    g.computeVertexNormals();
    g.rotateY((f / n) * Math.PI * 2 + (f % 2) * 0.2);
    g.translate(top.x, top.y, top.z);
    fronds.push(g);
  }
  return { trunk, fronds: mergeGeometries(fronds) };
}

function bushyCrownGeometry(detail = 2) {
  const rand = TX.mulberry32(5);
  const parts = [];
  for (const [x, y, z, r] of [[0, 3.4, 0, 1.5], [0.9, 3.0, 0.3, 1.1], [-0.8, 3.1, -0.4, 1.15], [0.1, 4.2, 0.2, 1.05], [-0.2, 2.8, 0.9, 1.0]]) {
    const g = new THREE.IcosahedronGeometry(r, detail);
    g.translate(x, y, z);
    parts.push(g);
  }
  let g = mergeVertices(mergeGeometries(parts));
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const s = 1 + (rand() - 0.5) * 0.22;
    p.setXYZ(i, p.getX(i) * s, 3.4 + (p.getY(i) - 3.4) * s, p.getZ(i) * s);
  }
  g.computeVertexNormals();
  return g;
}

// ---------------------------------------------------------------- Welt

export function buildWorld(scene, renderer) {
  const rand = TX.mulberry32(1337);
  const colliders = [];
  const dummy = new THREE.Object3D();
  const buckets = new Map();
  let sink = false; // true: Bauteile verwerfen (Zufallsfolge bleibt gleich, Platz für die Werkstatt)
  const put = (key, material, geo) => {
    if (sink) { geo.dispose(); return; }
    if (!buckets.has(key)) buckets.set(key, { material, geos: [] });
    buckets.get(key).geos.push(geo);
  };
  const addCollider = (c) => { if (!sink) colliders.push(c); };
  const putCity = put;
  const instPools = new InstPools(scene); // Palmen, Bäume, Laternen, Stadtmöbel: nur was im Bild ist (instpool.js)
  const brk = new Breakables(scene, instPools);
  const bales = new Bales(scene);
  const rooms = new Rooms(scene, renderer);

  // ---------- Boden ----------
  const grassTex = TX.grassTexture(renderer);
  const roadSize = CITY_HALF * 2 + ROAD;
  // (Rund um die Stadt liegt das Gelände – siehe weiter unten.)

  const asphaltTex = TX.asphaltTexture(renderer);
  asphaltTex.repeat.set(roadSize / 8, roadSize / 8);
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(roadSize, roadSize),
    // polygonOffset verhindert Z-Fighting mit dem Gras darunter bei flachem Blickwinkel
    wetSurface(new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }))
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  if (!NEU) scene.add(asphalt);

  // ---------- Straßenmarkierungen ----------
  const markOpts = { roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  const markMat = new THREE.MeshStandardMaterial({ color: 0xe6e6e0, ...markOpts });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xe8b93a, ...markOpts });
  const stripeGeo = new THREE.PlaneGeometry(1, 1);
  stripeGeo.rotateX(-Math.PI / 2);

  const dashes = [];
  const stripes = [];
  const roadLines = [];
  for (let k = -HALF_BLOCKS; k <= HALF_BLOCKS; k++) roadLines.push(k * BLOCK);

  for (const c of roadLines) {
    for (let s = -CITY_HALF; s < CITY_HALF; s += 6) {
      const along = s + 3;
      const off = ((along % BLOCK) + BLOCK) % BLOCK;
      const distToCross = Math.min(off, BLOCK - off);
      if (distToCross < ROAD / 2 + 4) continue;
      dashes.push([c, along, 0.16, 3]);
      dashes.push([along, c, 3, 0.16]);
    }
  }
  for (const cx of roadLines) {
    for (const cz of roadLines) {
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const px = cx + dx * (ROAD / 2 + 1.8);
        const pz = cz + dz * (ROAD / 2 + 1.8);
        if (Math.abs(px) > CITY_HALF + ROAD / 2 || Math.abs(pz) > CITY_HALF + ROAD / 2) continue;
        for (let i = -4; i <= 4; i++) {
          if (dx !== 0) stripes.push([px, cz + i * 1.2, 3, 0.55]);
          else stripes.push([cx + i * 1.2, pz, 0.55, 3]);
        }
      }
    }
  }
  const instancedFlat = (list, material) => {
    const mesh = new THREE.InstancedMesh(stripeGeo, material, list.length);
    list.forEach(([x, z, sx, sz], i) => {
      dummy.position.set(x, 0.012, z);
      dummy.scale.set(sx, 1, sz);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.receiveShadow = true;
    scene.add(mesh);
  };
  if (!NEU) {
    instancedFlat(dashes, dashMat);
    instancedFlat(stripes, markMat);
  }
  dummy.scale.set(1, 1, 1);

  // ---------- Materialien ----------
  const facades = TX.facadeTextures(renderer);
  // Räume, Lichter, Ladenschilder und Rollläden rechnet windows.js im Shader (emissiveMap = Maske)
  const cityWindows = new CityWindows(renderer);
  const facadeMat = (f, kind) => cityWindows.facade(new THREE.MeshStandardMaterial({
    map: f.map, roughnessMap: f.orm, metalnessMap: f.orm, roughness: 1, metalness: 1, emissiveMap: f.mask,
  }), kind);
  const facadeMats = facades.map((f) => facadeMat(f, f.style === 'glass' || f.style === 'concrete' ? 1 : 0));
  const shopMat = facadeMat(TX.storefrontTextures(renderer), 2);
  const nightLights = { windows: [], city: cityWindows, beacons: [] };
  const roofMat = new THREE.MeshStandardMaterial({ map: TX.roofTexture(renderer), roughness: 0.95 });
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

  const sidewalkTex = TX.sidewalkTexture(renderer);
  sidewalkTex.repeat.set(LOT / 3, LOT / 3);
  const sidewalkMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(LOT, CURB, LOT),
    wetSurface(new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95 }), { puddles: 0.7, dark: 0.62, gloss: 0.45 }),
    (HALF_BLOCKS * 2) ** 2
  );
  sidewalkMesh.receiveShadow = true;

  const FACADE_BY_STYLE = {};
  TX.FACADES.forEach((f, i) => (FACADE_BY_STYLE[f.style] ||= []).push(i));
  const pick = (arr) => arr[(rand() * arr.length) | 0];
  const propColorFor = (i) => {
    const f = TX.FACADES[i];
    if (f.style === 'plaster') return f.pal.trim;
    if (f.style === 'brick') return '#b3a999';
    if (f.style === 'glass') return '#8d949a';
    return f.pal.wall;
  };
  const chooseFacade = (h) => {
    const r = rand();
    if (h <= 17) return pick(r < 0.65 ? FACADE_BY_STYLE.plaster : r < 0.88 ? FACADE_BY_STYLE.brick : FACADE_BY_STYLE.concrete);
    if (h <= 35) return pick(r < 0.35 ? FACADE_BY_STYLE.plaster : r < 0.55 ? FACADE_BY_STYLE.brick : r < 0.8 ? FACADE_BY_STYLE.concrete : FACADE_BY_STYLE.glass);
    return pick(r < 0.6 ? FACADE_BY_STYLE.glass : FACADE_BY_STYLE.concrete);
  };
  const awningColors = ['#a3302b', '#1f4e79', '#2f6b43', '#c98a1b', '#4a4a4a', '#0f6b75', '#7b2d55', '#e8e2d0'];

  // ganze Fenster bzw. Läden je Wand: an den Ecken wird nichts abgeschnitten
  const fit = (len, unit) => Math.max(1, Math.round(len / unit));
  const wallUV = (w, d, h) => (f, u, v) => [(u * fit(f < 2 ? d : w, 3)) / 4, v * h / 12];

  /** Wände + Dach + Dachrand eines Quaders ab Höhe y0. */
  const addMass = (cx, cz, w, d, y0, h, facadeIdx, withShops) => {
    let wallStart = y0;
    if (withShops) {
      rand(); // (früher Auswahl der Ladenzeile – bleibt, damit die Stadt gleich aussieht)
      put('shop', shopMat, boxFaces(w, GROUND_FLOOR, d, [0, 1, 4, 5], (f, u, v) => [(u * fit(f < 2 ? d : w, 6)) / 2, v]).translate(cx, y0, cz));
      wallStart = y0 + GROUND_FLOOR;
      // Gesims über den Läden
      put('props', propMat, propBox(w + 0.3, 0.32, d + 0.3, propColorFor(facadeIdx)).translate(cx, wallStart - 0.12, cz));
      addAwnings(cx, cz, w, d, y0);
    }
    const wh = y0 + h - wallStart;
    put(`fac${facadeIdx}`, facadeMats[facadeIdx], boxFaces(w, wh, d, [0, 1, 4, 5], wallUV(w, d, wh)).translate(cx, wallStart, cz));
    const top = y0 + h;
    put('roof', roofMat, boxFaces(w, 0, d, [2], (f, u, v) => [u * w / 4, v * d / 4]).translate(cx, top, cz));
    // Dachbrüstung
    const pc = propColorFor(facadeIdx);
    const t = 0.25;
    const ph = 0.9;
    put('props', propMat, propBox(w, ph, t, pc).translate(cx, top, cz + d / 2 - t / 2));
    put('props', propMat, propBox(w, ph, t, pc).translate(cx, top, cz - d / 2 + t / 2));
    put('props', propMat, propBox(t, ph, d - 2 * t, pc).translate(cx + w / 2 - t / 2, top, cz));
    put('props', propMat, propBox(t, ph, d - 2 * t, pc).translate(cx - w / 2 + t / 2, top, cz));
    return top;
  };

  const addAwnings = (cx, cz, w, d, y0) => {
    // [Normalenrichtung, Länge der Seite, Position entlang u -> Weltpunkt]
    const sides = [
      { nx: 0, nz: 1, len: w, at: (s) => [cx - w / 2 + s, cz + d / 2] },
      { nx: 0, nz: -1, len: w, at: (s) => [cx + w / 2 - s, cz - d / 2] },
      { nx: 1, nz: 0, len: d, at: (s) => [cx + w / 2, cz + d / 2 - s] },
      { nx: -1, nz: 0, len: d, at: (s) => [cx - w / 2, cz - d / 2 + s] },
    ];
    for (const side of sides) {
      if (rand() < 0.45) continue;
      const color = pick(awningColors);
      const shopW = side.len / fit(side.len, 6);
      for (let seg = 0; seg + 6 <= side.len; seg += 6) {
        if (rand() < 0.3) continue;
        const [px, pz] = side.at((seg / 6 + 0.36) * shopW);
        if (side.nx < 0 && Math.abs(cx - HOME.x) < 1 && Math.abs(pz - HOME.z) < 5) continue; // Portal der Wohnung
        const g = propBox(3.9 * shopW / 6, 0.08, 1.5, color);
        g.translate(0, 0, 0.75);
        g.rotateX(0.35);
        g.rotateY(Math.atan2(side.nx, side.nz));
        g.translate(px, y0 + GROUND_FLOOR - 0.85, pz);
        put('props', propMat, g);
      }
    }
  };

  const addRoofStuff = (cx, cz, w, d, top) => {
    const units = 1 + ((rand() * 4) | 0);
    for (let i = 0; i < units; i++) {
      const uw = 1 + rand() * 1.8;
      const ud = 1 + rand() * 1.4;
      const uh = 0.8 + rand() * 1.2;
      const x = cx + (rand() - 0.5) * (w - uw - 1.5);
      const z = cz + (rand() - 0.5) * (d - ud - 1.5);
      put('props', propMat, propBox(uw, uh, ud, rand() < 0.5 ? '#9a9d9f' : '#b8b9b6').translate(x, top, z));
    }
    if (rand() < 0.35) {
      const r = 1 + rand() * 0.6;
      const tx = cx + (rand() - 0.5) * (w * 0.4);
      const tz = cz + (rand() - 0.5) * (d * 0.4);
      const tank = new THREE.CylinderGeometry(r, r, 2.4, 12);
      tank.translate(tx, top + 2.2, tz);
      put('props', propMat, colored(tank, '#7b6a58'));
      put('props', propMat, propBox(r * 1.4, 1, r * 1.4, '#4a4a4a').translate(tx, top, tz)); // Gestell
    }
    // Treppenhaus
    if (rand() < 0.5) {
      const sw = 3 + rand() * 1.5;
      const sd = 2.5 + rand() * 1.5;
      put('props', propMat, propBox(sw, 3, sd, '#a7a39b').translate(cx + (rand() - 0.5) * (w - sw - 2), top, cz + (rand() - 0.5) * (d - sd - 2)));
    }
  };

  /** Hohe Dächer: Antennenmast mit rotem Warnlicht, an den Ecken kleine Lichter. */
  const addBeacon = (cx, cz, w, d, top) => {
    if (top < 42) return;
    const p = (Math.abs(cx * 7 + cz * 3) % 100) / 100;
    const m = top > 62 ? 9 : 5;
    const x = cx + w * 0.2;
    const z = cz - d * 0.2;
    put('props', propMat, propBox(0.9, 0.5, 0.9, '#6b7075').translate(x, top, z));
    put('props', propMat, colored(new THREE.CylinderGeometry(0.05, 0.14, m, 6), '#c9cdd0').translate(x, top + m / 2, z));
    for (const k of [0.45, 0.68]) put('props', propMat, propBox(0.9, 0.06, 0.06, '#c9cdd0').translate(x, top + m * k, z));
    nightLights.beacons.push({ x, y: top + m + 0.1, z, p, s: 3.4 });
    if (top > 62) for (const [sx, sz] of [[-1, -1], [1, 1]]) nightLights.beacons.push({ x: cx + sx * (w / 2 - 0.2), y: top + 1.15, z: cz + sz * (d / 2 - 0.2), p, s: 1.8 });
  };

  const addBuilding = (cx, cz, w, d, h) => {
    h = GROUND_FLOOR + Math.max(1, Math.round((h - GROUND_FLOOR) / FLOOR)) * FLOOR;
    if (h > 32 && rand() < 0.55) {
      // Turm auf Sockelbau
      const podiumH = GROUND_FLOOR + FLOOR * (1 + ((rand() * 2) | 0));
      const podFacade = chooseFacade(12);
      const podTop = addMass(cx, cz, w, d, CURB, podiumH, podFacade, true);
      addCollider({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, maxY: podTop, cam: true });
      const tw = w * (0.6 + rand() * 0.15);
      const td = d * (0.6 + rand() * 0.15);
      const top = addMass(cx, cz, tw, td, podTop, h - podiumH, chooseFacade(h), false);
      addCollider({ minX: cx - tw / 2, maxX: cx + tw / 2, minZ: cz - td / 2, maxZ: cz + td / 2, maxY: top, cam: true });
      addRoofStuff(cx, cz, tw, td, top);
      addBeacon(cx, cz, tw, td, top);
    } else {
      const top = addMass(cx, cz, w, d, CURB, h, chooseFacade(h), true);
      addCollider({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, maxY: top, cam: true });
      addRoofStuff(cx, cz, w, d, top);
      addBeacon(cx, cz, w, d, top);
    }
  };

  // ---------- Werkstatt (offene Halle, Einfahrt zur Straße) ----------
  let workshop = null;
  const bays = []; // Werkstätten mit Rolltor (workshop.js): Stadt hier, Flugplatz/Tankstelle aus outskirts.js
  const workshopSign = (() => {
    const t = TX.signTexture(renderer, 'WERKSTATT', { bg: '#1f2a36', fg: '#ffd166', glow: '#ffd98a', border: '#ffd166' });
    const m = new THREE.MeshStandardMaterial({ map: t.map, emissive: 0xffffff, emissiveMap: t.emit, emissiveIntensity: 0, roughness: 0.6 });
    nightLights.windows.push(m);
    return m;
  })();
  const workshopLight = new THREE.MeshStandardMaterial({ color: 0xf4f1e6, emissive: 0xfff2d0, emissiveIntensity: 0, roughness: 0.5 });
  nightLights.windows.push(workshopLight);
  // Innenraum der Werkstatt: leicht warm "beleuchtet", sonst wirkt er im Schatten blau und leer
  const workshopInner = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, emissive: 0x2a251d });
  /** site: { x, z (Mitte der offenen Vorderseite), y, rot (lokal +z zeigt zur Straße) } */
  function addWorkshop(site) {
    // gebaut wird um den Ursprung (Tor bei z = 0, Straße in +z), dann an die Stelle gedreht
    const cx = 0;
    const fz = 0;
    const oz = 1;
    const cs = Math.cos(site.rot);
    const sn = Math.sin(site.rot);
    const at = (lx, lz) => ({ x: site.x + lx * cs + lz * sn, z: site.z - lx * sn + lz * cs });
    const put = (key, mat, g) => putCity(key, mat, g.rotateY(site.rot).translate(site.x, 0, site.z));
    const solid = (c) => {
      const p = at((c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2);
      const hl = (c.maxX - c.minX) / 2;
      const hw = (c.maxZ - c.minZ) / 2;
      const ex = Math.abs(cs) * hl + Math.abs(sn) * hw;
      const ez = Math.abs(sn) * hl + Math.abs(cs) * hw;
      const o = { obb: true, cx: p.x, cz: p.z, ux: cs, uz: -sn, hl, hw, minX: p.x - ex, maxX: p.x + ex, minZ: p.z - ez, maxZ: p.z + ez, minY: c.minY ?? y - 1, maxY: c.maxY, cam: c.cam };
      colliders.push(o);
      return o;
    };
    const W = 12;
    const D = 13.5;
    const H = 5.4;
    const T = 0.3;
    const bz = fz - oz * D;           // Rückwand
    const cz = (fz + bz) / 2;
    const y = site.y;
    const wall = '#d9d3c4';
    const dark = '#55595e';
    // Wände (hinten, links, rechts), Dach, Torkasten über der Öffnung
    put('wsInner', workshopInner, propBox(W, H, T, wall).translate(cx, y, bz + oz * T / 2));
    put('wsInner', workshopInner, propBox(T, H, D, wall).translate(cx - W / 2 + T / 2, y, cz));
    put('wsInner', workshopInner, propBox(T, H, D, wall).translate(cx + W / 2 - T / 2, y, cz));
    put('props', propMat, propBox(W + 0.6, 0.35, D + 0.6, dark).translate(cx, y + H, cz));
    // Front: Wand mit Rolltor (das Tor selbst baut und bewegt workshop.js)
    const DW = 5.2;
    const DH = 4.3;
    const fzW = fz - (oz * T) / 2;
    const segW = (W - DW) / 2;
    for (const sx of [-1, 1]) {
      const scx = cx + sx * (DW / 2 + segW / 2);
      put('wsInner', workshopInner, propBox(segW, H, T, wall).translate(scx, y, fzW));
      colliders.push({ minX: scx - segW / 2, maxX: scx + segW / 2, minZ: fzW - T / 2, maxZ: fzW + T / 2, maxY: y + H + 0.4, cam: true });
      // Führungsschienen des Tors
      put('props', propMat, propBox(0.14, DH, 0.16, '#7f868d').translate(cx + sx * (DW / 2 + 0.05), y, fz + oz * 0.08));
    }
    put('wsInner', workshopInner, propBox(DW, H - DH, T, wall).translate(cx, y + DH, fzW));
    solid({ minX: cx - DW / 2, maxX: cx + DW / 2, minZ: fzW - T / 2, maxZ: fzW + T / 2, minY: y + DH, maxY: y + H + 0.4, cam: true });
    // Torkasten außen über der Öffnung
    put('props', propMat, propBox(DW + 0.5, 0.62, 0.5, '#9aa1a8').translate(cx, y + DH, fz + oz * 0.25));
    put('props', propMat, propBox(DW + 0.52, 0.05, 0.52, '#7f868d').translate(cx, y + DH + 0.62, fz + oz * 0.25));
    const doorCol = solid({ minX: cx - DW / 2, maxX: cx + DW / 2, minZ: fzW - T / 2 - 0.05, maxZ: fzW + T / 2 + 0.05, maxY: y + DH, cam: true });
    // Schild über dem Tor
    const signGeo = new THREE.PlaneGeometry(5.2, 1.3);
    if (oz > 0) signGeo.rotateY(0); else signGeo.rotateY(Math.PI);
    put('wsSign', workshopSign, signGeo.translate(cx, y + H + 0.95, fz + oz * 0.02));
    put('props', propMat, propBox(5.5, 1.5, 0.12, '#1f2a36').translate(cx, y + H + 0.2, fz - oz * 0.06));
    // Boden mit Markierung, Hebebühne, Werkbank, Reifenstapel, Lampen
    put('wsInner', workshopInner, propBox(W - 2 * T, 0.02, D - T, '#66686a').translate(cx, y, cz));
    for (const sx of [-1, 1]) {
      put('props', propMat, propBox(0.1, 0.03, D - 3, '#e8b93a').translate(cx + sx * 2.1, y + 0.01, cz));
      put('props', propMat, propBox(0.35, 2.2, 0.35, '#c8302c').translate(cx + sx * 1.6, y, cz - oz * 1.2));
      put('props', propMat, propBox(0.9, 0.08, 1.6, '#c8302c').translate(cx + sx * 1.6, y + 0.02, cz - oz * 1.2));
    }
    put('props', propMat, propBox(3.2, 0.9, 0.7, '#6d4c33').translate(cx - 2.6, y, bz + oz * (T + 0.4)));
    put('props', propMat, propBox(3.2, 1.4, 0.06, '#9aa1a8').translate(cx - 2.6, y + 1.2, bz + oz * (T + 0.05)));
    for (let k = 0; k < 4; k++) {
      const tire = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
      put('props', propMat, colored(tire, '#1d1d1f').translate(cx + 4.4, y + 0.12 + k * 0.25, bz + oz * (T + 0.6)));
    }
    put('props', propMat, colored(new THREE.CylinderGeometry(0.3, 0.3, 0.9, 12), '#2c5d8f').translate(cx + 3.2, y + 0.45, bz + oz * (T + 0.5)));
    for (const sx of [-2.5, 2.5]) put('wsLight', workshopLight, propBox(0.25, 0.06, D - 3, '#f4f1e6').translate(cx + sx, y + H - 0.08, cz));
    // Kollision: Wände (die Öffnung bleibt frei)
    const z0 = Math.min(fz, bz);
    const z1 = Math.max(fz, bz);
    solid({ minX: cx - W / 2, maxX: cx + W / 2, minZ: bz - (oz > 0 ? 0 : T), maxZ: bz + (oz > 0 ? T : 0), maxY: y + H + 0.4, cam: true });
    solid({ minX: cx - W / 2, maxX: cx - W / 2 + T, minZ: z0, maxZ: z1, maxY: y + H + 0.4, cam: true });
    solid({ minX: cx + W / 2 - T, maxX: cx + W / 2, minZ: z0, maxZ: z1, maxY: y + H + 0.4, cam: true });
    workshop = { x: site.x, z: site.z, rot: site.rot };
    bays.push({
      id: 'city', name: 'Werkstatt in der Stadt',
      door: { ...at(0, -0.1), y, nx: sn, nz: cs, w: DW, h: DH },
      stop: at(0, cz - 1.2),
      room: (({ x, z }) => ({ cx: x, cz: z, ux: cs, uz: -sn, hl: W / 2 - T - 0.3, hw: D / 2 - T - 0.3, y0: y, y1: y + H - 0.3 }))(at(0, cz)),
      col: doorCol,
    });
  }

  /** Punkt vor (oder in) der Werkstatt: seitlich bis a, in der Tiefe bis b */
  const atWorkshop = (x, z, a, b) => {
    if (!workshop) return false;
    const dx = x - workshop.x;
    const dz = z - workshop.z;
    const c = Math.cos(workshop.rot);
    const n = Math.sin(workshop.rot);
    return Math.abs(dx * c - dz * n) < a && Math.abs(dx * n + dz * c) < b;
  };

  // ---------- Blöcke ----------
  const parkLawns = [];
  const gunSites = []; // Waffenläden in der Stadt (Bauplätze)
  const treeSpots = [];
  const palmSpots = [];
  const lampSpots = [];
  let blockIndex = 0;

  if (!NEU) for (let i = -HALF_BLOCKS; i < HALF_BLOCKS; i++) {
    for (let j = -HALF_BLOCKS; j < HALF_BLOCKS; j++) {
      const bx = (i + 0.5) * BLOCK;
      const bz = (j + 0.5) * BLOCK;
      dummy.position.set(bx, CURB / 2, bz);
      dummy.updateMatrix();
      sidewalkMesh.setMatrixAt(blockIndex++, dummy.matrix);

      const e = LOT / 2 - 0.8;
      lampSpots.push([bx - e, bz - e], [bx + e, bz - e], [bx - e, bz + e], [bx + e, bz + e]);

      const inner = LOT - SIDEWALK * 2;
      const roll = rand();
      const nearSpawn = Math.abs(i + 0.5) < 1 && Math.abs(j + 0.5) < 1;

      // Straßenpalmen am Gehwegrand
      if (rand() < 0.55) {
        const edge = LOT / 2 - 1.1;
        for (let s = -LOT / 2 + 6; s <= LOT / 2 - 6; s += 8.5) {
          palmSpots.push([bx + s, bz + edge], [bx + s, bz - edge], [bx + edge, bz + s], [bx - edge, bz + s]);
        }
      }

      if (roll < 0.18 && !nearSpawn) {
        parkLawns.push([bx, bz, inner]);
        const count = 10 + Math.floor(rand() * 8);
        for (let t = 0; t < count; t++) {
          const spot = [bx + (rand() - 0.5) * (inner - 4), bz + (rand() - 0.5) * (inner - 4), 0.8 + rand() * 0.5];
          (rand() < 0.5 ? palmSpots : treeSpots).push(spot);
        }
      } else if (roll < 0.36) {
        const w = inner * (0.78 + rand() * 0.17);
        const d = inner * (0.78 + rand() * 0.17);
        addBuilding(bx, bz, w, d, 38 + rand() * 60);
      } else {
        const q = inner / 2;
        for (const ox of [-1, 1]) {
          for (const oz of [-1, 1]) {
            const r = rand();
            const gs = GUNSHOPS.find((g) => g.i === i && g.j === j && g.ox === ox && g.oz === oz);
            if (gs) {
              // hier steht ein Waffenladen (gebaut mit dem Innenraum-Bausatz im Umland-Teil):
              // was sonst hier wäre, nur „verwerfen“ (gleiche Zufallsfolge)
              sink = true;
              if (r < 0.08) rand();
              else {
                const w = q * (0.78 + rand() * 0.2);
                const d = q * (0.78 + rand() * 0.2);
                const h = r < 0.4 ? 8 + rand() * 8 : 14 + rand() * 24;
                addBuilding(bx + ox * (q - w / 2 - 0.3), bz + oz * (q - d / 2 - 0.3), w, d, h);
              }
              sink = false;
              // Front 0,3 m hinter der Gehweg-Kante, Tiefe 10 m, mittig im Viertel
              gunSites.push({ id: gs.id, x: bx + ox * (q - 0.3 - 5), z: bz + oz * (q / 2), y: CURB, rot: Math.atan2(ox, 0) });
              continue;
            }
            if (i === WORKSHOP.i && j === WORKSHOP.j && ox === WORKSHOP.ox && oz === WORKSHOP.oz) {
              // hier steht die Werkstatt: was sonst hier wäre, nur „verwerfen“ (gleiche Zufallsfolge)
              sink = true;
              if (r < 0.08) rand();
              else {
                const w = q * (0.78 + rand() * 0.2);
                const d = q * (0.78 + rand() * 0.2);
                const h = r < 0.4 ? 8 + rand() * 8 : 14 + rand() * 24;
                addBuilding(bx + ox * (q - w / 2 - 0.3), bz + oz * (q - d / 2 - 0.3), w, d, h);
              }
              sink = false;
              addWorkshop({ x: bx + ox * (q / 2), z: bz + oz * (q - 0.5), y: CURB, rot: oz > 0 ? 0 : Math.PI });
              continue;
            }
            if (r < 0.08) {
              treeSpots.push([bx + ox * q / 2, bz + oz * q / 2, 0.9 + rand() * 0.4]);
              continue;
            }
            const w = q * (0.78 + rand() * 0.2);
            const d = q * (0.78 + rand() * 0.2);
            const h = r < 0.4 ? 8 + rand() * 8 : 14 + rand() * 24;
            const cx = bx + ox * (q - w / 2 - 0.3);
            const cz = bz + oz * (q - d / 2 - 0.3);
            addBuilding(cx, cz, w, d, h);
          }
        }
      }
    }
  }
  if (!NEU) scene.add(sidewalkMesh);

  // Waffenläden der neuen Stadt: Front an der Baulinie, 10 m tief
  for (const p of PLOTS) if (p.id !== 'werkstatt') gunSites.push({ id: p.id, x: p.x - p.nx * 5.5, z: p.z - p.nz * 5.5, y: cityHeight(p.x, p.z) + CURB, rot: p.rot });

  // ---------- Umland: Gelände, Straßen, Vorstadt, Hof, Flugplatz ----------
  const outer = buildOuter();
  let homeSite = null;
  if (NEU) {
    const p = PLOTS.find((q) => q.id === 'werkstatt');
    addWorkshop({ x: p.x - p.nx * 0.4, z: p.z - p.nz * 0.4, y: outer.terrain.heightAt(p.x, p.z) + CURB, rot: p.rot });
    // Eingang der eigenen Wohnung: gerades Stück Sockelwand, das dem Wunschpunkt am nächsten liegt
    let best = null;
    for (const o of outer.city.houses.podiums) {
      for (let i = 0; i < o.P.length; i++) {
        const a = o.P[i];
        const b = o.P[(i + 1) % o.P.length];
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (l < 5.6) continue;
        const x = (a[0] + b[0]) / 2;
        const z = (a[1] + b[1]) / 2;
        const d = Math.hypot(x - HOME_AT.x, z - HOME_AT.z);
        if (!best || d < best.d) best = { d, x, z, nx: (b[1] - a[1]) / l, nz: -(b[0] - a[0]) / l };
      }
    }
    const [tx, tz] = HOME_AT.tower;
    homeSite = { ...best, y: outer.terrain.heightAt(best.x + best.nx, best.z + best.nz) + CURB, eye: [tx - HOME_AT.r, 84, tz - HOME_AT.r] };
  }

  function buildOuter() {
    const net = buildRoadNetwork();
    const plan = planOutskirts(net);
    const heightFn = (x, z) => {
      const h = plan.pads.influence(x, z, net.influence(x, z, NEU && x > -240 ? cityHeight(x, z) : carveWater(x, z, baseHeight(x, z))));
      // die Fahrbahn selbst bleibt exakt auf Straßenhöhe (Grundstücke daneben dürfen sie nicht anheben)
      const r = net.nearest(x, z, 3);
      return r ? h + (r.y - h) * (1 - smooth(0, 3, r.edge)) : h;
    };

    // Bodenfarben (Vertexfarben × neutrale Bodentextur)
    const C = (hex) => new THREE.Color(hex);
    const LUSH = C('#6b9247');
    const DRY = C('#9d9b5d');
    const FOREST = C('#4f6c36');
    const ROCK = C('#8e857a');
    const GRAVEL = C('#a59a81');
    const MUD = C('#75664c');
    const AIR = C('#7ca452');
    // Schnee: etwas heller als 1, weil die Bodentextur im Mittel grau ist
    const SNOW = C('#e9eef6').multiplyScalar(1.02);
    const SNOW_STEEP = C('#c3cddc');
    const SNOW_FOREST = C('#d3dbe6');
    const PISTE = C('#f7f9fc').multiplyScalar(1.12);
    const SNOW_ROCK = C('#6a676a');
    const PLOWED = C('#c9ccd0');
    const tc = new THREE.Color();
    const sc = new THREE.Color();
    const sc2 = new THREE.Color();
    const colorFn = (x, z, h, ny, out) => {
      tc.copy(LUSH).lerp(DRY, smooth(-0.15, 0.55, vnoise(x / 140, z / 140)) * 0.75);
      const f = fbm(x / 260 + 3, z / 260 - 7, 3);
      if (f > 0.05) tc.lerp(FOREST, smooth(0.05, 0.2, f) * 0.8);
      if (x > AIRFIELD.x0 - 20 && x < AIRFIELD.x1 + 10 && Math.abs(z) < AIRFIELD.z1 + 20) tc.lerp(AIR, 0.7);
      if (h > 45) tc.lerp(ROCK, smooth(45, 110, h) * 0.8);
      tc.lerp(ROCK, 1 - smooth(0.66, 0.84, ny));
      // Schnee mit der Höhe; auf steilen Felsen bleibt er nicht liegen
      const sn = snowCover(x, z, h);
      if (sn > 0) {
        sc.copy(SNOW);
        if (f > 0.05) sc.lerp(SNOW_FOREST, smooth(0.05, 0.2, f) * 0.7);
        // Wind: leicht wellige Schneeoberfläche, steile Hänge bläulich-grau
        sc.multiplyScalar(0.94 + 0.08 * vnoise(x / 23 + 7.7, z / 23 - 1.9));
        sc.lerp(SNOW_STEEP, (1 - smooth(0.8, 0.96, ny)) * 0.55);
        const pm = x < -1800 ? pisteMask(x, z) : 0;
        if (pm > 0) sc.lerp(PISTE, pm);
        // Fels schaut an steilen Stellen und auf den Graten heraus
        const crag = smooth(0.25, 0.6, vnoise(x / 38 - 4.4, z / 38 + 6.1)) * smooth(330, 420, h);
        sc.lerp(SNOW_ROCK, Math.min(1, (1 - smooth(0.7, 0.84, ny)) + crag * 0.8) * (1 - 0.8 * pm));
        tc.lerp(sc, sn);
      }
      if (NEU && x > 300) {
        // Strand: heller Sand, zum Wasser hin nass und dunkler
        const d = x - coastX(z);
        const s = smooth(-66 + 8 * vnoise(x / 9, z / 9), -52, d) * (1 - smooth(3.5, 6, h)) * (1 - smooth(-560, -640, z) * 0.0);
        if (s > 0) tc.lerp(sc.set('#e6d3a3').lerp(MUD, 0.45 * smooth(-3.0, -4.2, h)).lerp(sc2.set('#5f7f7a'), smooth(-4.4, -8, h)), s);
      }
      const n = net.nearest(x, z, 6);
      if (n && n.edge > -0.5) tc.lerp(sn > 0.4 ? PLOWED : GRAVEL, (1 - smooth(n.road.def.shoulder - 1.5, n.road.def.shoulder + 1.5, n.edge)) * 0.85);
      const wl = waterLevelAt(x, z);
      if (wl !== null && x > 300 && NEU);
      else if (wl !== null && h < wl + 0.8) tc.lerp(MUD, 1 - smooth(wl + 0.2, wl + 0.8, h));
      else if (Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.35) tc.lerp(MUD, 0.5);
      out.r = tc.r; out.g = tc.g; out.b = tc.b;
    };
    const terrainMat = new THREE.MeshStandardMaterial({ vertexColors: true, map: TX.terrainTexture(renderer), roughness: 1 });
    // zweite, viel größere Lage derselben Textur: sonst sieht man auf Hängen aus der Ferne die Kacheln
    terrainMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        vec4 tFar = texture2D( map, vMapUv * 0.137 + 0.31 );
        diffuseColor *= mix( texture2D( map, vMapUv ), tFar, 0.3 + 0.55 * smoothstep( 30.0, 220.0, length( vViewPosition ) ) );`);
    };
    terrainMat.customProgramCacheKey = () => 'terrain2';
    const edge = CITY_EDGE;
    const terrain = new Terrain(scene, terrainMat, {
      heightFn,
      colorFn,
      nearRoad: (x, z) => net.near(x, z),
      holeFn: NEU ? covered : (x0, z0, x1, z1) => x0 >= -edge && x1 <= edge && z0 >= -edge && z1 <= edge,
    });

    // ---------- Gebündelte Meshes in 400-m-Kacheln (nur Sichtbares wird gezeichnet) ----------
    const OCELL = 400;
    const HOUSE = /^h[A-Z]/;
    // flache Flächen (Parkplätze, Gehwege, Hofplatz) merkt sich die Minimap als 2D-Dreiecke
    const MAP_SURF = { lot: 'lot', dirtLot: 'dirt', sidewalk: 'walk', lotPave: 'walk', lotPath: 'walk', lotDrive: 'walk' };
    const mapSurf = { lot: [], dirt: [], walk: [] };
    const ob = new Map();
    const put = (x, z, key, material, geo) => {
      if (!geo) return;
      if (geo.index) geo = geo.toNonIndexed();
      if (material.userData.live && !geo.attributes.aLive) geo.setAttribute('aLive', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
      const sk = MAP_SURF[key];
      if (sk) captureSurface(mapSurf[sk], geo);
      const cell = HOUSE.test(key) ? 200 : OCELL; // Häuser der Stadt: kleinere Kacheln
      const ci = Math.floor(x / cell);
      const cj = Math.floor(z / cell);
      const k = `${key}|${ci}|${cj}`;
      let b = ob.get(k);
      if (!b) ob.set(k, (b = { key, material, ci, cj, cell, geos: [] }));
      b.geos.push(geo);
    };

    const roadTex = TX.asphaltTexture(renderer);
    const sideTex = TX.sidewalkTexture(renderer);
    const po = (units) => ({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: units });
    const mats = {
      asphalt: [0, 1, 2, 3, 4].map((l) => wetSurface(new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92, ...po(-2 - l) }))),
      dirt: new THREE.MeshStandardMaterial({ map: TX.dirtTexture(renderer), roughness: 1, ...po(-2) }),
      lot: wetSurface(new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.92, ...po(-3) })),
      concrete: new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.95, side: THREE.DoubleSide }),
      // offene Betonflächen (Vorfeld, Einfahrten): werden nass; „concrete“ steckt auch in Hallen und Brücken
      apron: wetSurface(new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.95, side: THREE.DoubleSide }), { puddles: 0.8, dark: 0.6, gloss: 0.42 }),
      sidewalk: wetSurface(new THREE.MeshStandardMaterial({ map: sideTex, roughness: 0.95, ...po(-8) }), { puddles: 0.7, dark: 0.62, gloss: 0.45 }),
      curb: new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.9, ...po(-9) }),
      markWhite: new THREE.MeshStandardMaterial({ color: 0xe6e6e0, roughness: 0.7, ...po(-10) }),
      markYellow: new THREE.MeshStandardMaterial({ color: 0xe8b93a, roughness: 0.7, ...po(-10) }),
      rail: new THREE.MeshStandardMaterial({ color: 0xb9bec2, roughness: 0.4, metalness: 0.7, side: THREE.DoubleSide }),
      // festgefahrener Schnee auf der Bergstraße (Deckkraft aus der Vertexfarbe)
      roadSnow: new THREE.MeshStandardMaterial({
        map: TX.canvasTexture(renderer, 128, 256, drawPackedSnow, { repeat: true, seed: 31 }),
        vertexColors: true, transparent: true, depthWrite: false, roughness: 0.85, ...po(-6),
      }),
    };
    const roadParts = buildRoadMeshes(net, mats, put, heightFn);
    colliders.push(...roadParts.colliders);
    const city = NEU ? buildCity({ scene, renderer, put, mats, colliders, terrain, nightLights, roads: net, villas: plan.villas }) : null;

    const treeSpots = [];
    const out = buildOutskirts(scene, renderer, { net, plan, heightFn, put, colliders, palmSpots, nightLights, mats, treeSpots, brk, bales, gunSites, rooms });

    const fields = plan.fields;
    const trees = buildTrees(scene, treeSpots, {
      heightFn,
      colliders,
      exclude: (x, z) => {
        if (net.nearest(x, z, 7) || (NEU && (nearCity(x, z, 5) || x > coastX(z) - 72))) return true;
        if (net.bridgeDist(x, z) < 12) return true;
        if (plan.pads.inside(x, z, 4)) return true;
        if (waterLevelAt(x, z) !== null || Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.3) return true;
        if (x > AIRFIELD.x0 - 15 && x < AIRFIELD.x1 + 15 && z > AIRFIELD.z0 - 15 && z < AIRFIELD.z1 + 15) return true;
        for (const f of fields) if (x > f.x0 - 3 && x < f.x1 + 3 && z > f.z0 - 3 && z < f.z1 + 3) return true;
        for (const [tx, tz] of TURBINES) if (Math.hypot(x - tx, z - tz) < 22) return true;
        if (plan.ski.noTrees(x, z)) return true;
        return false;
      },
    });

    const FLAT = /^(c[A-Z]|road|mark|sidewalk|curb|lot|dirtLot|field|reeds|glassIn)/; // werfen keine Schatten
    const meshes = [];
    for (const b of ob.values()) {
      const geo = mergeGeometries(b.geos);
      if (!geo) { console.warn('Umland: Geometrien passen nicht zusammen', b.key); continue; }
      b.geos.forEach((g) => g.dispose());
      const m = new THREE.Mesh(geo, b.material);
      m.receiveShadow = true;
      m.name = b.key;
      m.castShadow = !FLAT.test(b.key);
      m.matrixAutoUpdate = false;
      scene.add(m);
      meshes.push({ m, x0: b.ci * b.cell, z0: b.cj * b.cell, s: b.cell, far: b.key.startsWith('hD') ? 170 : Infinity }); // feine Hausteile nur in der Nähe
    }
    return { city, net, plan, terrain, heightFn, colorFn, mapSurf, trees, meshes, lamps: roadParts.lamps, walks: [...roadParts.walks, ...out.walks], parking: [...out.parking, ...(city?.houses.live.cars || [])], interiors: out.interiors, gunShops: out.gunShops, update: out.update, kit: out.kit };
  }

  // Portal der eigenen Wohnung am Hochhaus (apartment.js)
  const homeLight = new THREE.MeshStandardMaterial({ color: 0xf4f1e6, emissive: 0xffe6bc, emissiveIntensity: 0, roughness: 0.5 });
  nightLights.windows.push(homeLight);
  const home = buildEntrance({ put, propMat, lightMat: homeLight, colliders, renderer, nightLights, CURB, site: homeSite });
  // alles, was an den Straßen der neuen Stadt steht
  const street = NEU ? streetSide({ lanes: outer.city.lanes, H: outer.city.H, houses: outer.city.houses, home, zoneOf: zoneAt }) : null;
  if (street) {
    treeSpots.push(...street.trees);
    palmSpots.push(...street.palms);
    lampSpots.push(...street.lamps);
  }
  // Uhren, Brunnen, Riesenrad, Boote
  const sightsLive = NEU ? new SightsLive({ scene, renderer, live: outer.city.houses.live, nightLights }) : null;

  // zusammengeführte Gebäude-Meshes
  for (const { material, geos } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.userData.cityMass = CITY_EDGE + 60; // wirft in der Stadt auch in Räume Schatten (rooms.js)
    scene.add(mesh);
    geos.forEach((g) => g.dispose());
  }

  // Rasenflächen
  if (parkLawns.length) {
    const lawnTex = grassTex.clone();
    lawnTex.repeat.set(LOT / 4, LOT / 4);
    const lawn = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.02, 1),
      new THREE.MeshStandardMaterial({ map: lawnTex, roughness: 1 }),
      parkLawns.length
    );
    parkLawns.forEach(([x, z, s], i) => {
      dummy.position.set(x, CURB + 0.01, z);
      dummy.scale.set(s, 1, s);
      dummy.updateMatrix();
      lawn.setMatrixAt(i, dummy.matrix);
    });
    dummy.scale.set(1, 1, 1);
    lawn.receiveShadow = true;
    scene.add(lawn);
  }

  // Laubbäume
  const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 2.6, 8);
  trunkGeo.translate(0, 1.3, 0);
  const trunkLo = new THREE.CylinderGeometry(0.14, 0.24, 2.6, 5, 1, true).translate(0, 1.3, 0);
  const treePool = instPools.add({
    n: treeSpots.length, cy: 2.7, r: 3.3, lod: 85, lod2: 175,
    parts: [
      { hi: trunkGeo, lo: trunkLo, xs: new THREE.CylinderGeometry(0.14, 0.24, 2.6, 3, 1, true).translate(0, 1.3, 0), mat: sway(new THREE.MeshStandardMaterial({ color: 0x5e4630, roughness: 1 }), { height: 4.5, amp: 0.13, flutter: 0 }), shadow: true },
      { hi: bushyCrownGeometry(), lo: bushyCrownGeometry(1), xs: bushyCrownGeometry(0), mat: sway(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), { height: 4.5, amp: 0.13, flutter: 0.045 }), shadow: true, colored: true },
    ],
  });
  const leafColor = new THREE.Color();
  treeSpots.forEach(([x, z, s, y = CURB], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    treePool.setMatrixAt(i, dummy.matrix);
    leafColor.setHSL(0.24 + rand() * 0.07, 0.42 + rand() * 0.15, 0.24 + rand() * 0.08);
    treePool.setColorAt(i, leafColor);
    const r = 0.3 * s;
    colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, minY: y - 1, maxY: y + 3, cam: false, camPush: true });
    // Krone: nur die Kamera wird herausgeschoben
    const cr = 1.2 * s;
    colliders.push({ minX: x - cr, maxX: x + cr, minZ: z - cr, maxZ: z + cr, minY: y + 2.4 * s, maxY: y + 4.6 * s, cam: false, camPush: true, solid: false });
  });

  // Palmen
  const palm = palmGeometry();
  const palmLo = palmGeometry(4, 5, 4, 2);
  const palmXs = palmGeometry(2, 3, 2, 1);
  const frondMat = new THREE.MeshStandardMaterial({
    map: TX.frondTexture(renderer), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85,
  });
  sway(frondMat, { height: 7, amp: 0.26, flutter: 0.05, center: [0.9, 7, 0] });
  const palmPool = instPools.add({
    n: palmSpots.length, cy: 4.2, r: 5.6, lod: 75, lod2: 200,
    parts: [
      { hi: palm.trunk, lo: palmLo.trunk, xs: palmXs.trunk, mat: sway(new THREE.MeshStandardMaterial({ map: TX.palmBarkTexture(renderer), roughness: 0.95 }), { height: 7, amp: 0.26, flutter: 0 }), shadow: true },
      { hi: palm.fronds, lo: palmLo.fronds, xs: palmXs.fronds, mat: frondMat, shadow: true, colored: true },
    ],
  });
  palmSpots.forEach(([x, z, s = 0.8 + rand() * 0.45, py = CURB], i) => {
    dummy.position.set(x, py, z);
    dummy.rotation.y = rand() * Math.PI * 2;
    // gebogener Stamm: in Abschnitten als Kamera-Hindernis (nur Wegschieben, kein Ranzoomen)
    const cy = Math.cos(dummy.rotation.y);
    const sy = Math.sin(dummy.rotation.y);
    for (let k = 1; k <= 5; k++) {
      const t = k / 5;
      const bx = 0.9 * t * t * s;
      const by = (2 * (1 - t) * t * 3.85 + t * t * 7) * s;
      const px = x + bx * cy;
      const pz = z - bx * sy;
      const hr = 0.3 * s;
      colliders.push({ minX: px - hr, maxX: px + hr, minZ: pz - hr, maxZ: pz + hr, minY: py + by - 1.0 * s, maxY: py + by + 0.4, cam: false, camPush: true, solid: false });
    }
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    palmPool.setMatrixAt(i, dummy.matrix);
    leafColor.setHSL(0, 0, 0.85 + rand() * 0.3);
    palmPool.setColorAt(i, leafColor);
    colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, minY: py - 1, maxY: py + 1.5, cam: false, camPush: true });
  });
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);

  // Straßenlaternen
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.1, 6, 8);
  poleGeo.translate(0, 3, 0);
  const armGeo = new THREE.BoxGeometry(0.08, 0.08, 1.4);
  armGeo.translate(0, 5.9, 0.65);
  const headGeo = new THREE.BoxGeometry(0.32, 0.12, 0.6);
  headGeo.translate(0, 5.85, 1.3);
  const lampGeo = mergeGeometries([poleGeo, armGeo, headGeo]);
  for (const spot of lampSpots) {
    if (spot.length > 2) continue;
    const [x, z] = spot;
    const lx = ((x % BLOCK) + BLOCK) % BLOCK;
    const lz = ((z % BLOCK) + BLOCK) % BLOCK;
    spot.push(Math.atan2(lx < BLOCK / 2 ? -1 : 1, lz < BLOCK / 2 ? -1 : 1), CURB);
  }
  lampSpots.push(...outer.lamps);
  // Bauart 0: moderner Mast mit Ausleger, 1: alte Laterne (nur neue Stadt)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.45, metalness: 0.7 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0x333333 });
  const poolMat = new THREE.MeshBasicMaterial({
    map: TX.glowTexture(), color: 0xffc98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
  });
  // Lichtkegel auf dem Boden (nur nachts sichtbar), für beide Bauarten ein Netz
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), poolMat, lampSpots.length);
  pools.renderOrder = 2;
  pools.visible = false;
  scene.add(pools);
  const lantern = lanternGeometry();
  const lampH = NEU ? outer.city.H : null;
  let poolN = 0;
  const thin = (r0, r1, h, y) => new THREE.CylinderGeometry(r0, r1, h, 4, 1, true).translate(0, y, 0);
  const lampFar = [mergeGeometries([thin(0.05, 0.09, 5.9, 2.95), new THREE.BoxGeometry(0.3, 0.12, 1.55).translate(0, 5.85, 0.8)]), mergeGeometries([thin(0.05, 0.1, 3.6, 1.8), thin(0.04, 0.24, 0.22, 4.2)])];
  for (const [kind, geo, headGeo2, height, out] of [[0, lampGeo, new THREE.BoxGeometry(0.26, 0.04, 0.5).translate(0, 5.78, 1.3), 6, 1.3], [1, lantern.pole, lantern.head, 4.3, 0]]) {
    const list = lampSpots.filter((q) => (q[4] || 0) === kind);
    if (!list.length) continue;
    const poles = instPools.add({ n: list.length, cy: height / 2, r: height * 0.58, lod: 78, receive: false, parts: [{ hi: geo, lo: lampFar[kind], mat: poleMat, shadow: true }] });
    const heads = new THREE.InstancedMesh(headGeo2, headMat, list.length); // leuchtende Köpfe
    scene.add(heads);
    const piece = paintGeo(geo.clone(), '#3a3d42'); // Laternen brechen ab, wenn ein Auto schnell genug dagegen fährt
    list.forEach(([x, z, rot, y], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.y = rot;
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      heads.setMatrixAt(i, dummy.matrix);
      const col = { minX: x - 0.15, maxX: x + 0.15, minZ: z - 0.15, maxZ: z + 0.15, minY: y - 1, maxY: y + height, cam: false, camPush: true };
      colliders.push(col);
      // Bodenpunkt unter dem Lampenkopf; an Hängen liegt der Lichtfleck in der Neigung des Bodens
      dummy.position.set(0, 0, out).applyMatrix4(dummy.matrix);
      dummy.position.y = y + 0.02;
      dummy.rotation.set(0, 0, 0);
      if (lampH && x > -215 && Math.abs(lampH(x, z) - y) < 0.6) {
        const px = dummy.position.x;
        const pz = dummy.position.z;
        dummy.position.y = lampH(px, pz) + CURB + 0.02;
        dummy.rotation.set(Math.atan((lampH(px, pz + 3) - lampH(px, pz - 3)) / -6), 0, Math.atan((lampH(px + 3, pz) - lampH(px - 3, pz)) / 6));
      }
      dummy.updateMatrix();
      pools.setMatrixAt(poolN, dummy.matrix);
      dummy.rotation.set(0, 0, 0);
      brk.add({
        type: 'lamp', x, z, y, rot, hl: 0.15, hw: 0.15, h: height, thr: 8, mass: 140, metal: true,
        refs: [[poles, i], [heads, i], [pools, poolN]], piece, col,
      }, colliders);
      poolN++;
    });
  }

  // ---------- Stadtmöbel (Hydranten, Bänke, Mülltonnen, Schilder) und Ampeln ----------
  {
    const prng = TX.mulberry32(777);
    const DEF = {
      // Tempo zum Umfahren (m/s), Masse, Höhe, halbe Länge, halbe Breite
      hydrant: { thr: 4.5, mass: 70, h: 0.75, hl: 0.2, hw: 0.2, metal: true },
      bench: { thr: 4, mass: 45, h: 0.95, hl: 0.8, hw: 0.24 },
      trash: { thr: 2.5, mass: 15, h: 0.88, hl: 0.27, hw: 0.27 },
      sign: { thr: 3.5, mass: 22, h: 2.45, hl: 0.08, hw: 0.08, metal: true },
    };
    const pieces = {};
    for (const name of Object.keys(DEF)) {
      pieces[name] = PROP_GEOS[name]();
      brk.kind(name, pieces[name]);
    }
    const SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0]];
    const D = LOT / 2 - 0.7;
    const q = new THREE.Quaternion();
    const m = new THREE.Matrix4();
    const one = new THREE.Vector3(1, 1, 1);
    const UP = new THREE.Vector3(0, 1, 0);
    if (street) {
      for (const [name, o] of Object.entries(CITY_PROPS)) {
        DEF[name] = o.def;
        brk.kind(name, (pieces[name] = o.geo()));
      }
      for (const [type, x, z, rot, y] of street.props) {
        q.setFromAxisAngle(UP, rot);
        m.compose(dummy.position.set(x, y, z), q, one);
        const d = DEF[type];
        brk.add({
          type, x, z, y, rot, ux: Math.cos(rot), uz: -Math.sin(rot), hl: d.hl, hw: d.hw, h: d.h, thr: d.thr, mass: d.mass, metal: d.metal,
          refs: [brk.inst(type, m)], piece: pieces[type],
        }, colliders);
      }
    } else for (let i = -HALF_BLOCKS; i < HALF_BLOCKS; i++) {
      for (let j = -HALF_BLOCKS; j < HALF_BLOCKS; j++) {
        const bx = (i + 0.5) * BLOCK;
        const bz = (j + 0.5) * BLOCK;
        for (const [nx, nz] of SIDES) {
          let hydrant = false;
          for (const sOff of [-8.5, 0, 8.5]) {
            if (prng() > 0.42) continue;
            const r = prng();
            let type = r < 0.38 ? 'trash' : r < 0.62 ? 'bench' : r < 0.82 ? 'sign' : 'hydrant';
            if (type === 'hydrant' && hydrant) type = 'trash';
            if (type === 'hydrant') hydrant = true;
            const x = bx + nx * D + Math.abs(nz) * sOff;
            const z = bz + nz * D + Math.abs(nx) * sOff;
            if (atWorkshop(x, z, 8, 5)) continue;
            const rot = Math.atan2(nx, nz); // Vorderseite zur Straße
            q.setFromAxisAngle(UP, rot);
            m.compose(dummy.position.set(x, CURB, z), q, one);
            const d = DEF[type];
            brk.add({
              type, x, z, y: CURB, rot, ux: Math.cos(rot), uz: -Math.sin(rot), hl: d.hl, hw: d.hw, h: d.h, thr: d.thr, mass: d.mass, metal: d.metal,
              refs: [brk.inst(type, m)], piece: pieces[type],
            }, colliders);
          }
        }
      }
    }
  }
  const signals = new TrafficSignals(brk, colliders, { BLOCK, ROAD, HALF_BLOCKS, CURB, junctions: street?.signals });
  for (const lift of outer.plan.ski.lifts) {
    lift.towers.forEach((t, i) => { if (i % 2 === 0) nightLights.beacons.push({ x: lift.ax + lift.ux * t.s, y: t.h + 0.6, z: lift.az + lift.uz * t.s, p: 0.5, s: 1.7 }); });
  }
  // Kamine, Schneefahnen und Fahnenmasten (bewegt in nature.js)
  const liveSpots = { chimneys: outer.plan.ski.chimneys, ridges: [], flags: [[], [], []] };
  for (const r of ALPS.ridges.slice(0, 1)) for (const [x, z, h] of r.pts) if (h > 390) liveSpots.ridges.push({ x, y: outer.terrain.heightAt(x, z) + 1, z, k: h > 420 ? 1 : 0.7 });
  {
    const poleAt = (list, x, z, h, f) => {
      // freie Stelle suchen: nicht in Mauern, Bänken oder auf der Fahrbahn
      const free = (px, pz) => !colliders.some((c) => px > c.minX - 0.6 && px < c.maxX + 0.6 && pz > c.minZ - 0.6 && pz < c.maxZ + 0.6);
      for (const [ox, oz] of [[0, 0], [1.5, 0], [-1.5, 0], [0, 1.5], [0, -1.5], [2.5, 2.5], [-2.5, -2.5]]) {
        if (!free(x + ox, z + oz)) continue;
        const city = NEU ? nearCity(x, z) : Math.max(Math.abs(x), Math.abs(z)) < CITY_EDGE;
        const y = f.yy !== undefined ? f.yy : NEU ? outer.terrain.heightAt(x + ox, z + oz) + (city ? CURB : 0) : city ? CURB : outer.terrain.heightAt(x + ox, z + oz);
        list.push({ x: x + ox, z: z + oz, y: y + h, base: y, w: 2.1, h: 1.3, ...f });
        colliders.push({ minX: x + ox - 0.09, maxX: x + ox + 0.09, minZ: z + oz - 0.09, maxZ: z + oz + 0.09, minY: y - 1, maxY: y + h, cam: false, camPush: true });
        return;
      }
    };
    const [city, air, ski] = liveSpots.flags;
    if (home) for (const s of [-1, 1]) poleAt(city, home.door.x + Math.sin(home.rot) * 1.2 + Math.cos(home.rot) * s * 5.2, home.door.z + Math.cos(home.rot) * 1.2 - Math.sin(home.rot) * s * 5.2, 6.5, { art: 'split', c: ['#23262b', '#e6c26a', '#f4efe2'] });
    (outer.city?.houses.live.flags || []).forEach((f, i) => poleAt(city, f.x, f.z, f.h, f.fix ? { art: 'split', c: ['#a8412f', '#f7f3ea', '#e6b43a'], yy: f.y } : [{ art: 'tri', c: ['#1f4f7a', '#f7f3ea', '#e6b43a'] }, { art: 'split', c: ['#e6b43a', '#1f4f7a', '#f7f3ea'] }][i % 2]));
    for (let k = 0; k < 3; k++) poleAt(air, -977.5, 22 + k * 3.4, 8, [{ art: 'tri', c: ['#20456b', '#f4f4f0', '#e8862e'] }, { art: 'split', c: ['#e8862e', '#20456b', '#bfe4ff'] }, { art: 'tri', c: ['#f4f4f0', '#20456b', '#f4f4f0'] }][k]);
    air.push({ x: -1058, z: -230, y: AIRFIELD.y + 6.6, base: null, art: 'sock', c: ['#ff7a1c', '#f7f3ea'] });
    const sq = outer.plan.ski.square;
    for (let k = 0; k < 3; k++) poleAt(ski, sq.x0 + 2.5, sq.z0 + 6 + k * 3.2, 7.5, [{ art: 'tri', c: ['#a3262c', '#f7f3ea', '#a3262c'] }, { art: 'check', c: ['#1f4f7a', '#f7f3ea'] }, { art: 'split', c: ['#2f6b4a', '#f7f3ea', '#e0b13a'] }][k]);
    const S = ALPS.summit;
    for (const s of [-1, 1]) poleAt(ski, S.x + 9, S.z + s * 7, 5.5, { art: s < 0 ? 'tri' : 'check', c: s < 0 ? ['#a3262c', '#f7f3ea', '#a3262c'] : ['#d8541f', '#f7f3ea'], w: 1.7, h: 1.05 });
  }
  // Bushaltestellen; Sitz- und Warteplätze für Passanten (npcacts.js)
  const busStops = buildStops({
    scene, renderer, colliders, propMat, markMat: dashMat, box: propBox, nightLights, BLOCK, LOT, HALF: HALF_BLOCKS, CURB, spots: street?.stops, H: outer.city?.H,
    skip: (x, z) => atWorkshop(x, z, 15, 10) || (home && Math.hypot(x - home.door.x, z - home.door.z) < 14),
  });
  liveSpots.seats = [...busStops.seats, ...(outer.plan.ski.seats || [])];
  for (const it of brk.items) {
    if (it.type !== 'bench') continue;
    for (const s of [-0.38, 0.38]) liveSpots.seats.push({ kind: 'sit', x: it.x + it.ux * s, y: it.y, z: it.z + it.uz * s, rot: it.rot, it, hy: 0 });
  }
  nightLights.beaconLights = new Beacons(scene, nightLights.beacons);
  nightLights.lampHeads = headMat;
  nightLights.pools = pools;

  /** Festgefahrener Schnee: hell, mit vier dunkleren Fahrspuren (u quer über die Fahrbahn). */
  function drawPackedSnow(g, w, h, rand) {
    g.fillStyle = '#e4e8ee';
    g.fillRect(0, 0, w, h);
    for (let k = 0; k < 900; k++) {
      const c = 205 + rand() * 45;
      g.fillStyle = `rgba(${c},${c + 3},${c + 8},0.5)`;
      g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3);
    }
    for (const u of [0.14, 0.38, 0.62, 0.86]) {
      for (let y = 0; y < h; y += 2) {
        const x = u * w + Math.sin((y / h) * Math.PI * 2 * 2 + u * 9) * 1.5;
        const grd = g.createLinearGradient(x - 6, 0, x + 6, 0);
        grd.addColorStop(0, 'rgba(150,156,166,0)');
        grd.addColorStop(0.5, 'rgba(150,156,166,0.55)');
        grd.addColorStop(1, 'rgba(150,156,166,0)');
        g.fillStyle = grd;
        g.fillRect(x - 6, y, 12, 2);
      }
    }
  }

  // ---------- Abfragen ----------
  const { terrain, net, city } = outer;
  terrain.heightAtFn = (x, z) => terrain.heightAt(x, z);
  const skiPlan = outer.plan.ski; // Funpark: Schanzen und Halfpipe liegen auf dem Hang
  /**
   * Bodenhöhe. y = aktuelle Höhe des Objekts: Unter einer Brücke zählt das Gelände,
   * darauf die Fahrbahn (ohne y: die höchste Fläche).
   */
  function groundHeightAt(x, z, y = Infinity) {
    if (NEU) {
      const g = cityGround(terrain.heightAtFn, x, z, y);
      if (g !== null) return g;
    } else if (Math.abs(x) <= CITY_EDGE && Math.abs(z) <= CITY_EDGE) {
      if (Math.abs(x) > CITY_HALF || Math.abs(z) > CITY_HALF) return 0;
      const lx = ((x % BLOCK) + BLOCK) % BLOCK;
      const lz = ((z % BLOCK) + BLOCK) % BLOCK;
      const inX = lx > ROAD / 2 && lx < BLOCK - ROAD / 2;
      const inZ = lz > ROAD / 2 && lz < BLOCK - ROAD / 2;
      return inX && inZ ? CURB : 0;
    }
    const h = terrain.heightAt(x, z);
    const deck = net.deckAt(x, z);
    if (deck !== null && deck > h && y >= deck - 1.5) return deck;
    if (NEU) { const v = outer.plan.villas.deckAt(x, z, y); if (v !== null && v > h) return v; } // Terrassen am Villenhügel
    return fieldTop(x, z, h + skiPlan.surfaceAt(x, z));
  }

  // Felder liegen etwas über dem Gelände: dort zählt ihre Oberfläche (gleiche Dreiecke wie das Mesh)
  const fields = outer.plan.fields.filter((f) => f.h);
  const fieldBox = fields.reduce((b, f) => [Math.min(b[0], f.x0), Math.max(b[1], f.x1), Math.min(b[2], f.z0), Math.max(b[3], f.z1)], [Infinity, -Infinity, Infinity, -Infinity]);
  function fieldTop(x, z, h) {
    if (x < fieldBox[0] || x > fieldBox[1] || z < fieldBox[2] || z > fieldBox[3]) return h;
    for (const f of fields) {
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) continue;
      const gx = ((x - f.x0) / (f.x1 - f.x0)) * f.nx;
      const gz = ((z - f.z0) / (f.z1 - f.z0)) * f.nz;
      const i = Math.min(f.nx - 1, Math.floor(gx));
      const j = Math.min(f.nz - 1, Math.floor(gz));
      const fx = gx - i;
      const fz = gz - j;
      const r = f.nx + 1;
      const H = f.h;
      // Dreiecke wie im Mesh: Diagonale von (i+1, j) nach (i, j+1)
      const top = fx + fz <= 1
        ? H[j * r + i] + (H[j * r + i + 1] - H[j * r + i]) * fx + (H[(j + 1) * r + i] - H[j * r + i]) * fz
        : H[(j + 1) * r + i + 1] + (H[(j + 1) * r + i] - H[(j + 1) * r + i + 1]) * (1 - fx) + (H[j * r + i + 1] - H[(j + 1) * r + i + 1]) * (1 - fz);
      return Math.max(h, top);
    }
    return h;
  }

  /** Schnee unter den Rädern: snow 0..1, plowed = geräumte Straße oder Parkplatz. */
  const _snow = { snow: 0, plowed: false };
  function snowAt(x, z) {
    _snow.snow = 0;
    _snow.plowed = false;
    if (x > -1100) return _snow;
    const s = snowCover(x, z, terrain.heightAt(x, z));
    if (s <= 0.02) return _snow;
    _snow.snow = s;
    _snow.plowed = !!net.nearest(x, z, 0.3) || skiPlan.plowed(x, z);
    return _snow;
  }

  /** Wassertiefe an der Stelle (0 = trocken). y = Höhe des Fragenden: auf einer Brücke ist es trocken. */
  function waterDepthAt(x, z, y = -Infinity) {
    if (!NEU && Math.abs(x) <= CITY_EDGE && Math.abs(z) <= CITY_EDGE) return 0;
    const wl = waterLevelAt(x, z);
    return wl === null || y > wl + 0.3 ? 0 : Math.max(0, wl - groundHeightAt(x, z, y));
  }

  brk.build();
  bales.init({ groundHeightAt, waterDepthAt, resolveCollisions });
  bales.build();

  // Raster für schnelle Nachbarschaftsabfragen (Spieler, Passanten, Autos, Kamera)
  const CELL = 10;
  const MARGIN = 3; // größter Abfrage-Radius
  const grid = new Map();
  const key = (i, j) => i * 100003 + j;
  for (const c of colliders) {
    if (c.minY === undefined) c.minY = -1;
    c.stamp = 0;
    for (let i = Math.floor((c.minX - MARGIN) / CELL); i <= Math.floor((c.maxX + MARGIN) / CELL); i++) {
      for (let j = Math.floor((c.minZ - MARGIN) / CELL); j <= Math.floor((c.maxZ + MARGIN) / CELL); j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
      }
    }
  }
  /**
   * Feste Hindernisse nachträglich (Räume, die erst beim Betreten gebaut werden): gibt einen Schalter
   * zurück – aus = sie sind für alle Abfragen nicht da.
   */
  const addStatic = (list) => {
    let on = false;
    for (const c of list) {
      if (c.minY === undefined) c.minY = -1;
      c.stamp = 0;
    }
    return (want) => {
      if (want === on) return;
      on = want;
      for (const c of list) {
        for (let i = Math.floor((c.minX - MARGIN) / CELL); i <= Math.floor((c.maxX + MARGIN) / CELL); i++) {
          for (let j = Math.floor((c.minZ - MARGIN) / CELL); j <= Math.floor((c.maxZ + MARGIN) / CELL); j++) {
            const k = key(i, j);
            if (!grid.has(k)) grid.set(k, []);
            const cell = grid.get(k);
            if (on) cell.push(c);
            else cell.splice(cell.indexOf(c), 1);
          }
        }
      }
    };
  };
  /** Bucht vor einer Haltestelle: bleibt frei von parkenden Autos. */
  const inBusBay = (x, z) => busStops.list.some((o) => {
    const dx = x - o.x;
    const dz = z - o.z;
    const fz = dx * Math.sin(o.rot) + dz * Math.cos(o.rot);
    return fz > 0 && fz < 4.5 && Math.abs(dx * Math.cos(o.rot) - dz * Math.sin(o.rot)) < 9;
  });
  const EMPTY = [];
  /** Bewegliche Hindernisse (Kästen wie oben, Lage wird laufend aktualisiert). */
  const dynamic = [];
  const nearby = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY;

  function pushOutOfBox(c, pos, radius, overhead = false, ref = null) {
    if (pos.x < c.minX - radius || pos.x > c.maxX + radius || pos.z < c.minZ - radius || pos.z > c.maxZ + radius) return false;
    // dünnes Hindernis (Leitplanke, Mittelleitwand) und ein Bezugspunkt (Mitte des Autos vor diesem Schritt):
    // immer auf dessen Seite schieben. Sonst landet ein Auto quer darauf, die Front wird auf die eine,
    // das Heck auf die andere Seite gedrückt – und es hängt mitten in der Leitplanke fest.
    if (ref) {
      const sx = c.maxX - c.minX;
      const sz = c.maxZ - c.minZ;
      // nur lange, schmale Kästen (Pfosten, Poller usw. bleiben beim normalen Wegschieben)
      if (sz < 2 * radius && sx > 2 * radius && pos.x >= c.minX && pos.x <= c.maxX) {
        const up = ref.z >= (c.minZ + c.maxZ) / 2;
        const z = up ? c.maxZ + radius : c.minZ - radius;
        if (up ? pos.z < z : pos.z > z) { pos.z = z; return true; }
        return false;
      }
      if (sx < 2 * radius && sz > 2 * radius && pos.z >= c.minZ && pos.z <= c.maxZ) {
        const up = ref.x >= (c.minX + c.maxX) / 2;
        const x = up ? c.maxX + radius : c.minX - radius;
        if (up ? pos.x < x : pos.x > x) { pos.x = x; return true; }
        return false;
      }
    }
    const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
    const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
    const dx = pos.x - nx;
    const dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 > 1e-9) {
      if (d2 >= radius * radius) return false;
      const d = Math.sqrt(d2);
      pos.x = nx + (dx / d) * radius;
      pos.z = nz + (dz / d) * radius;
      return true;
    }
    // schon darunter (z. B. beim Hochspringen unter einem Flügel): nicht seitlich wegteleportieren
    if (overhead) return false;
    const pushes = [
      [c.minX - radius - pos.x, 0],
      [c.maxX + radius - pos.x, 0],
      [0, c.minZ - radius - pos.z],
      [0, c.maxZ + radius - pos.z],
    ];
    pushes.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
    pos.x += pushes[0][0];
    pos.z += pushes[0][1];
    return true;
  }

  // gedrehte Kästen (Häuser an Kurven, Leitplanken, Brüstungen): in lokale Koordinaten umrechnen
  const local = { x: 0, z: 0 };
  const localRef = { x: 0, z: 0 };
  const obbBox = { minX: 0, maxX: 0, minZ: 0, maxZ: 0 };
  function pushOut(c, pos, radius, overhead = false, ref = null) {
    if (c.poly) return pushOutOfPoly(c, pos, radius, overhead);
    if (!c.obb) return pushOutOfBox(c, pos, radius, overhead, ref);
    if (pos.x < c.minX - radius || pos.x > c.maxX + radius || pos.z < c.minZ - radius || pos.z > c.maxZ + radius) return false;
    const dx = pos.x - c.cx;
    const dz = pos.z - c.cz;
    local.x = dx * c.ux + dz * c.uz;
    local.z = -dx * c.uz + dz * c.ux;
    if (ref) {
      const rx = ref.x - c.cx;
      const rz = ref.z - c.cz;
      localRef.x = rx * c.ux + rz * c.uz;
      localRef.z = -rx * c.uz + rz * c.ux;
    }
    obbBox.minX = -c.hl; obbBox.maxX = c.hl; obbBox.minZ = -c.hw; obbBox.maxZ = c.hw;
    if (!pushOutOfBox(obbBox, local, radius, overhead, ref ? localRef : null)) return false;
    pos.x = c.cx + local.x * c.ux - local.z * c.uz;
    pos.z = c.cz + local.x * c.uz + local.z * c.ux;
    return true;
  }

  /**
   * Schiebt einen Kreis (Spieler, Passant, Auto-Teil) aus allen festen Hindernissen heraus.
   * height = wie weit der Körper über pos.y reicht (Spieler: bis zum Kopf). Hindernisse, die erst
   * oberhalb von pos.y + 1 beginnen (Flügel, Leitwerk), stoßen nur an ihren Kanten.
   * ref (optional, Autos): Bezugspunkt, auf dessen Seite dünne Hindernisse schieben.
   */
  function resolveCollisions(pos, radius, height = 1, step = 0, ref = null) {
    let hit = false;
    const top = pos.y + height;
    const foot = pos.y + step; // niedrige Kanten (bis step hoch) kann man hinaufsteigen
    for (let iter = 0; iter < 2; iter++) {
      for (const c of nearby(pos.x, pos.z)) {
        if (c.solid === false || foot >= c.maxY - 0.05 || top < c.minY) continue;
        if (pushOut(c, pos, radius, c.soft || c.minY > pos.y + 1, ref)) hit = true;
      }
      // bewegliche Hindernisse (Schneemobile, Pistenraupen …)
      for (const c of dynamic) {
        if (c.solid === false || foot >= c.maxY - 0.05 || top < c.minY) continue;
        if (pushOut(c, pos, radius, false, null)) hit = true;
      }
    }
    // Kartenrand
    if (pos.x < PLAY.x0 || pos.x > PLAY.x1) { pos.x = Math.max(PLAY.x0, Math.min(PLAY.x1, pos.x)); hit = true; }
    if (pos.z < PLAY.z0 || pos.z > PLAY.z1) { pos.z = Math.max(PLAY.z0, Math.min(PLAY.z1, pos.z)); hit = true; }
    return hit;
  }

  /**
   * Oberkante eines festen Hindernisses unter den Füßen (Mittelleitwand, Mauer, Zaun, Hecke …),
   * auf der man stehen kann; nur Oberkanten bis yMax zählen. r = wie weit man über die Kante
   * hinausstehen darf. Ohne Treffer -Infinity.
   * Dazu Dächer von Gebäuden mit Innenraum (c.roof: Höhe oder Funktion, z. B. das Bogendach der Hangars).
   * minHalf (Autos): nur Flächen, die in beiden Richtungen mindestens 2 × minHalf groß sind –
   * auf Leitplanken, Mauern und Pfosten balanciert kein Auto.
   * ramp (Autos, die schon auf einem gewölbten Dach sind): so viel höher darf es dort weitergehen.
   */
  function supportAt(x, z, yMax, r = 0.12, minHalf = 0, ramp = 0) {
    let best = -Infinity;
    for (const c of nearby(x, z)) {
      const roof = c.roof !== undefined;
      if (!roof && (c.solid === false || c.maxY > yMax || c.maxY <= best)) continue;
      if (x < c.minX - r || x > c.maxX + r || z < c.minZ - r || z > c.maxZ + r) continue;
      if (c.poly) { if (!overPoly(c, x, z, r)) continue; } else if (c.obb) {
        const dx = x - c.cx;
        const dz = z - c.cz;
        if (Math.abs(dx * c.ux + dz * c.uz) > c.hl + r || Math.abs(-dx * c.uz + dz * c.ux) > c.hw + r) continue;
        if (minHalf && !roof && (c.hl < minHalf || c.hw < minHalf)) continue;
      } else if (minHalf && !roof && (c.maxX - c.minX < 2 * minHalf || c.maxZ - c.minZ < 2 * minHalf)) continue;
      let top = c.maxY;
      if (roof) {
        top = typeof c.roof === 'function' ? c.roof(x, z) : c.roof;
        if (top === null || top <= best) continue;
        // Auto auf einem gewölbten Dach: höhere Stellen wie an einem Hang hinauf
        if (top > yMax && !(ramp && c.ramp && top <= yMax + ramp)) continue;
      }
      best = top;
    }
    return best;
  }

  /**
   * Unterseite einer Brücke über (x, z) für jemanden auf Höhe y darunter (sonst Infinity).
   * Autos und Figuren stoßen erst dort an – direkt unter dem Überbau, nicht schon an der Böschung.
   */
  function ceilingAt(x, z, y) {
    if (!NEU && Math.abs(x) <= CITY_EDGE && Math.abs(z) <= CITY_EDGE) return Infinity;
    let ceil = Infinity;
    const deck = net.deckAt(x, z);
    if (deck !== null && y < deck - 1.5) ceil = deck - 1.75;
    // Decken in Gebäuden: Zwischendecken, Treppenstufen darüber, Galerien
    for (const c of nearby(x, z)) {
      // gewölbtes Dach (Hangar): von innen ist seine Unterseite die Decke – auch für Autos,
      // die seitlich über der Traufe hineinfliegen würden
      if (c.ramp) {
        if (y < c.minY - 2) continue;
        const top = c.roof(x, z);
        if (top !== null && y < top - 0.5 && top < ceil) ceil = top;
        continue;
      }
      if (!c.ceil || c.minY <= y + 0.5 || c.minY >= ceil) continue;
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
      if (c.poly && !insidePoly(c, x, z)) continue;
      if (c.obb) {
        const dx = x - c.cx;
        const dz = z - c.cz;
        if (Math.abs(dx * c.ux + dz * c.uz) > c.hl || Math.abs(-dx * c.uz + dz * c.ux) > c.hw) continue;
      }
      ceil = c.minY;
    }
    return ceil;
  }

  /**
   * Dachhöhen rund um einen Punkt als Raster (n × n Felder zu 1 m ab x0/z0): Höhe der obersten
   * Fläche, unter der es trocken bleibt (−1000 = freier Himmel). Für Regen und Schnee (weather.js).
   */
  let coverStamp = 0;
  function coverGrid(x0, z0, n, out) {
    out.fill(-1000);
    coverStamp++;
    const mark = (minX, maxX, minZ, maxZ, h, test) => {
      const i0 = Math.max(0, Math.floor(minX - x0 + 0.5));
      const i1 = Math.min(n - 1, Math.ceil(maxX - x0 - 0.5));
      const j0 = Math.max(0, Math.floor(minZ - z0 + 0.5));
      const j1 = Math.min(n - 1, Math.ceil(maxZ - z0 - 0.5));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const y = test ? test(x0 + i + 0.5, z0 + j + 0.5) : h;
          if (y !== null && y > out[j * n + i]) out[j * n + i] = y;
        }
      }
    };
    for (let i = Math.floor(x0 / CELL); i <= Math.floor((x0 + n) / CELL); i++) {
      for (let j = Math.floor(z0 / CELL); j <= Math.floor((z0 + n) / CELL); j++) {
        for (const c of grid.get(key(i, j)) || EMPTY) {
          if (c.coverStamp === coverStamp) continue;
          c.coverStamp = coverStamp;
          if (c.soft || c.maxX - c.minX < 1.4 || c.maxZ - c.minZ < 1.4) continue;
          if (c.obb && Math.min(c.hl, c.hw) < 0.7) continue;
          const fn = typeof c.roof === 'function' ? c.roof : null;
          const top = fn ? 0 : c.ceil ? c.minY + 0.1 : typeof c.roof === 'number' ? c.roof : c.maxY;
          mark(c.minX, c.maxX, c.minZ, c.maxZ, top, fn || c.obb || c.poly ? (x, z) => {
            if (c.poly && !insidePoly(c, x, z)) return null;
            if (c.obb) {
              const dx = x - c.cx;
              const dz = z - c.cz;
              if (Math.abs(dx * c.ux + dz * c.uz) > c.hl || Math.abs(-dx * c.uz + dz * c.ux) > c.hw) return null;
            }
            return fn ? fn(x, z) : top;
          } : null);
        }
      }
    }
    for (const s of busStops.list) {
      if (s.x < x0 - 2 || s.x > x0 + n + 2 || s.z < z0 - 2 || s.z > z0 + n + 2) continue;
      const wide = Math.abs(Math.cos(s.rot)) > 0.5;
      mark(s.x - (wide ? 1.8 : 0.6), s.x + (wide ? 1.8 : 0.6), s.z - (wide ? 0.6 : 1.8), s.z + (wide ? 0.6 : 1.8), CURB + 2.35, null);
    }
    const mid = n / 2;
    if (net.bridgeDist(x0 + mid, z0 + mid) < n) mark(x0, x0 + n, z0, z0 + n, 0, (x, z) => { const d = net.deckAt(x, z); return d === null ? null : d - 0.3; });
  }

  /**
   * Steckt der Punkt in einem "weichen" Hindernis (Wendeltreppen-Stufe), das für den Körper
   * zu hoch ist? foot = Fußhöhe + Steighöhe, top = Kopfhöhe. Solche Hindernisse schieben nicht
   * heraus, man darf nur nicht hineinlaufen.
   */
  function blockedAt(x, z, foot, top) {
    for (const c of nearby(x, z)) {
      if (!c.soft || foot >= c.maxY - 0.05 || top < c.minY) continue;
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) continue;
      const dx = x - c.cx;
      const dz = z - c.cz;
      if (Math.abs(dx * c.ux + dz * c.uz) > c.hl || Math.abs(-dx * c.uz + dz * c.ux) > c.hw) continue;
      return true;
    }
    return false;
  }

  /** Hält die Kamera (als kleine Kugel) aus Gebäuden, Stämmen und Baumkronen heraus. */
  function pushCamera(pos, radius) {
    for (let iter = 0; iter < 2; iter++) {
      for (const c of nearby(pos.x, pos.z)) {
        if (!(c.cam || c.camPush) || c.noPush) continue;
        if (pos.y > c.maxY + radius || pos.y < c.minY - radius) continue;
        pushOut(c, pos, radius);
      }
    }
  }

  /** Strahl gegen Gebäude (achsparallel oder gedreht), gibt Abstand des ersten Treffers zurück (oder null). */
  let rayStamp = 0;
  const axes = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]];
  function raycast(origin, dir, maxDist) {
    let best = null;
    rayStamp++;
    const ex = origin.x + dir.x * maxDist;
    const ez = origin.z + dir.z * maxDist;
    const i0 = Math.floor(Math.min(origin.x, ex) / CELL);
    const i1 = Math.floor(Math.max(origin.x, ex) / CELL);
    const j0 = Math.floor(Math.min(origin.z, ez) / CELL);
    const j1 = Math.floor(Math.max(origin.z, ez) / CELL);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const list = grid.get(key(i, j));
        if (!list) continue;
        for (const c of list) {
          if (!c.cam || c.stamp === rayStamp) continue;
          c.stamp = rayStamp;
          if (c.poly) {
            const t = rayPoly(c, origin.x, origin.y, origin.z, dir.x, dir.y, dir.z, maxDist);
            if (t >= 0 && (best === null || t < best)) best = t;
            continue;
          }
          let ox = origin.x;
          let oz = origin.z;
          let dx = dir.x;
          let dz = dir.z;
          let mnX = c.minX; let mxX = c.maxX; let mnZ = c.minZ; let mxZ = c.maxZ;
          if (c.obb) {
            const rx = ox - c.cx;
            const rz = oz - c.cz;
            ox = rx * c.ux + rz * c.uz;
            oz = -rx * c.uz + rz * c.ux;
            const ddx = dx * c.ux + dz * c.uz;
            dz = -dx * c.uz + dz * c.ux;
            dx = ddx;
            mnX = -c.hl; mxX = c.hl; mnZ = -c.hw; mxZ = c.hw;
          }
          axes[0][0] = ox; axes[0][1] = dx; axes[0][2] = mnX; axes[0][3] = mxX;
          axes[1][0] = origin.y; axes[1][1] = dir.y; axes[1][2] = c.minY; axes[1][3] = c.maxY;
          axes[2][0] = oz; axes[2][1] = dz; axes[2][2] = mnZ; axes[2][3] = mxZ;
          let tmin = 0;
          let tmax = maxDist;
          let hit = true;
          for (const [o, d, mn, mx] of axes) {
            if (Math.abs(d) < 1e-8) {
              if (o < mn || o > mx) { hit = false; break; }
            } else {
              let t1 = (mn - o) / d;
              let t2 = (mx - o) / d;
              if (t1 > t2) [t1, t2] = [t2, t1];
              if (t1 > tmin) tmin = t1;
              if (t2 < tmax) tmax = t2;
              if (tmin > tmax) { hit = false; break; }
            }
          }
          if (hit && (best === null || tmin < best)) best = tmin;
        }
      }
    }
    return best;
  }

  /**
   * Strecke a→b gegen Hindernisse: feste (Gebäude, Mauern, Masten, Liftstützen, Bäume samt Krone,
   * Dächer) und bewegliche (z. B. andere Flugzeuge). Decken von Innenräumen zählen nicht.
   * skip(c) → true überspringt ein Hindernis. Ergebnis: getroffenes Hindernis oder null;
   * segHit.t = Anteil der Strecke bis zum Treffer.
   */
  const segHit = { c: null, t: 1 };
  function segTest(c, ax, ay, az, dx, dy, dz) {
    if (c.poly) return rayPoly(c, ax, ay, az, dx, dy, dz, 1);
    let ox = ax;
    let oz = az;
    let ddx = dx;
    let ddz = dz;
    let mnX = c.minX; let mxX = c.maxX; let mnZ = c.minZ; let mxZ = c.maxZ;
    if (c.obb) {
      const rx = ax - c.cx;
      const rz = az - c.cz;
      ox = rx * c.ux + rz * c.uz;
      oz = -rx * c.uz + rz * c.ux;
      ddx = dx * c.ux + dz * c.uz;
      ddz = -dx * c.uz + dz * c.ux;
      mnX = -c.hl; mxX = c.hl; mnZ = -c.hw; mxZ = c.hw;
    }
    axes[0][0] = ox; axes[0][1] = ddx; axes[0][2] = mnX; axes[0][3] = mxX;
    axes[1][0] = ay; axes[1][1] = dy; axes[1][2] = c.minY; axes[1][3] = c.maxY;
    axes[2][0] = oz; axes[2][1] = ddz; axes[2][2] = mnZ; axes[2][3] = mxZ;
    let tmin = 0;
    let tmax = 1;
    for (const [o, d, mn, mx] of axes) {
      if (Math.abs(d) < 1e-8) {
        if (o < mn || o > mx) return -1;
      } else {
        let t1 = (mn - o) / d;
        let t2 = (mx - o) / d;
        if (t1 > t2) [t1, t2] = [t2, t1];
        if (t1 > tmin) tmin = t1;
        if (t2 < tmax) tmax = t2;
        if (tmin > tmax) return -1;
      }
    }
    return tmin;
  }
  function segmentHit(ax, ay, az, bx, by, bz, skip = null) {
    segHit.c = null;
    segHit.t = 1;
    rayStamp++;
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const i0 = Math.floor(Math.min(ax, bx) / CELL);
    const i1 = Math.floor(Math.max(ax, bx) / CELL);
    const j0 = Math.floor(Math.min(az, bz) / CELL);
    const j1 = Math.floor(Math.max(az, bz) / CELL);
    const yLo = Math.min(ay, by);
    const yHi = Math.max(ay, by);
    for (let i = i0; i <= i1; i++) {
      for (let j = j0; j <= j1; j++) {
        const list = grid.get(key(i, j));
        if (!list) continue;
        for (const c of list) {
          if (c.stamp === rayStamp) continue;
          c.stamp = rayStamp;
          if (c.noPush || c.ceil || yLo > c.maxY || yHi < c.minY || (skip && skip(c))) continue;
          const t = segTest(c, ax, ay, az, dx, dy, dz);
          if (t >= 0 && t < segHit.t) {
            segHit.t = t;
            segHit.c = c;
          }
        }
      }
    }
    for (const c of dynamic) {
      if (c.solid === false || yLo > c.maxY || yHi < c.minY || (skip && skip(c))) continue;
      if (Math.max(ax, bx) < c.minX || Math.min(ax, bx) > c.maxX || Math.max(az, bz) < c.minZ || Math.min(az, bz) > c.maxZ) continue;
      const t = segTest(c, ax, ay, az, dx, dy, dz);
      if (t >= 0 && t < segHit.t) {
        segHit.t = t;
        segHit.c = c;
      }
    }
    return segHit.c;
  }

  // ---------- Innenräume ----------
  const interiors = outer.interiors || { zones: [], interactions: [], repairZones: [] };
  /** Kameraabstand in einem Innenraum (0 = draußen). */
  function interiorAt(x, z, y) {
    let best = 0;
    for (const zn of interiors.zones) {
      if (y < zn.minY || y > zn.maxY) continue;
      const dx = x - zn.cx;
      const dz = z - zn.cz;
      if (Math.abs(dx * zn.ux + dz * zn.uz) > zn.hl || Math.abs(-dx * zn.uz + dz * zn.ux) > zn.hw) continue;
      if (!best || zn.dist < best) best = zn.dist;
    }
    return best;
  }
  /** Nächster Aktionspunkt (Essen bestellen …) in Reichweite oder null. */
  function interactAt(pos) {
    let best = null;
    let bd = Infinity;
    for (const it of interiors.interactions) {
      if (Math.abs(pos.y - it.y) > 1.2) continue;
      const d = Math.hypot(pos.x - it.x, pos.z - it.z);
      if (d < it.r && d < bd) { bd = d; best = it; }
    }
    return best;
  }

  // ---------- Bodenbewuchs (Grafik-Option „Gras & Pflanzen“) ----------
  const LAWN_COL = new THREE.Color('#5d8f3c').multiplyScalar(0.8);
  const gcc = { r: 0, g: 0, b: 0 };
  const gcPlan = outer.plan;
  const inCityBox = NEU ? (x, z, m = 0) => nearCity(x, z, m) : (x, z, m = 0) => Math.abs(x) <= CITY_EDGE + m && Math.abs(z) <= CITY_EDGE + m;
  const groundCover = new GroundCover(scene, {
    heightAt: (x, z) => (inCityBox(x, z) ? CURB + 0.02 : terrain.heightAt(x, z)),
    sample(x, z, S) {
      S.kind = null;
      // Stadt: nur auf den Rasenflächen der Parks
      if (inCityBox(x, z, 2)) {
        if (Math.abs(x) > CITY_HALF || Math.abs(z) > CITY_HALF) return;
        for (const [lx, lz, s] of parkLawns) {
          if (Math.abs(x - lx) < s / 2 - 1 && Math.abs(z - lz) < s / 2 - 1) {
            S.kind = 'lawn';
            S.y = CURB + 0.02;
            S.color.copy(LAWN_COL);
            S.dry = 0.1;
            S.flowers = 0.25 + 0.25 * vnoise(x / 9, z / 9);
            return;
          }
        }
        return;
      }
      // nicht auf Straßen, Bankette, Grundstücke, Felder, Flugplatz, Wasser, Pisten
      const n = net.nearest(x, z, 5);
      if (n && n.edge < n.road.def.shoulder + 0.4) return;
      if (net.bridgeDist(x, z) < 6) return;
      if (gcPlan.pads.inside(x, z, 1)) return;
      if (x > AIRFIELD.x0 && x < AIRFIELD.x1 && z > AIRFIELD.z0 && z < AIRFIELD.z1) return;
      for (const f of gcPlan.fields) if (x > f.x0 - 1 && x < f.x1 + 1 && z > f.z0 - 1 && z < f.z1 + 1) return;
      for (const [tx, tz] of TURBINES) if (Math.hypot(x - tx, z - tz) < 6) return;
      if (gcPlan.ski.noTrees(x, z)) return;
      if (Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.4) return;
      const h = terrain.heightAt(x, z);
      const wl = waterLevelAt(x, z);
      if (wl !== null && h < wl + 0.9) return;
      const ny = terrain.slopeAt(x, z);
      outer.colorFn(x, z, h, ny, gcc);
      S.color.setRGB(gcc.r, gcc.g, gcc.b).multiplyScalar(0.86);
      S.y = h;
      S.dry = smooth(-0.15, 0.55, vnoise(x / 140, z / 140)) * 0.75;
      S.flowers = 0;
      if (snowCover(x, z, h) > 0.35) S.kind = 'snow';
      else if (ny < 0.8 || h > 375) S.kind = 'rock';
      else if (fbm(x / 260 + 3, z / 260 - 7, 3) > 0.12) S.kind = 'forest';
      else {
        S.kind = 'meadow';
        S.flowers = smooth(0.2, 0.6, vnoise(x / 38 + 9.1, z / 38 - 3.7)) * (1 - S.dry);
      }
    },
  });

  // ---------- Sichtweite & Detailstufen ----------
  let viewDist = 600;
  let detail = 1; // Detailgrad (Einstellung): 1 = Standard
  let visTimer = 0;
  function update(dt, cam) {
    outer.update(dt, cam);
    sightsLive?.update(dt, cam, nightLights.hour ?? 12, nightLights.night ?? 0);
    if (city) city.waterMat.userData.time.value = (city.waterMat.userData.time.value + dt) % 3600;
    rooms.update(dt, cam, dt === 0);
    terrain.update(cam, viewDist, 2);
    groundCover.update(dt, cam);
    visTimer -= dt;
    if (visTimer <= 0) {
      visTimer = 0.25;
      outer.trees.update(cam, viewDist, 140 * detail);
      for (const o of outer.meshes) {
        const dx = Math.max(o.x0 - cam.x, 0, cam.x - o.x0 - o.s);
        const dz = Math.max(o.z0 - cam.z, 0, cam.z - o.z0 - o.s);
        o.m.visible = Math.hypot(dx, dz) < Math.min(viewDist + 40, o.far * detail);
      }
    }
  }
  function setViewDistance(d) {
    viewDist = d;
    visTimer = 0;
  }
  /** Detailgrad: ab welcher Entfernung Bäume und Gelände vereinfacht werden (1 = Standard). */
  function setDetail(f) {
    detail = f;
    rooms.detail = f;
    instPools.detail = f;
    instPools.force = true;
    terrain.lodScale = f;
    visTimer = 0;
  }
  // Startzustand ohne Baubudget (alles in Sichtweite sofort)
  terrain.update(new THREE.Vector3(0, 0, 0), viewDist, Infinity);

  return {
    colliders,
    groundHeightAt,
    waterDepthAt,
    waterLevelAt,
    snowAt,
    /** Präparierte Piste: 1 = mitten drauf, 0 = daneben (Skifahren). */
    pisteAt: (x, z) => (x < -1780 ? pisteMask(x, z) : 0),
    resolveCollisions,
    /** Bewegliches Hindernis anmelden (obb-Kasten; solid = false schaltet es kurz ab). */
    addDynamic: (c) => dynamic.push(c),
    addStatic,
    interiors,
    /** Hochhaus mit der eigenen Wohnung: Portal und Fensterblick (apartment.js) */
    home,
    blockedAt,
    supportAt,
    ceilingAt,
    coverGrid,
    carSupport: null, // (x, z, yMax) → { y, car } – Autodächer (setzt main.js)
    pushCamera,
    raycast,
    segmentHit,
    segHit,
    nightLights,
    liveSpots,
    busStops: busStops.list,
    roads: net,
    terrain,
    parking: outer.parking,
    villas: outer.plan.villas,
    walkRoutes: outer.walks,
    update,
    /** Innenräume: Aufbau in der Nähe, Außenwelt drinnen weglassen (rooms.js) */
    rooms,
    instPools,
    /** direkt vor bzw. nach dem Zeichnen aufrufen; gibt den engen Sichtkegel zurück (Blick aus einem Raum) oder null */
    preRender(cam) {
      const narrow = rooms.preRender(cam);
      if (rooms.inside?.detached) return null;
      instPools.cull(cam, narrow, rooms.sealed);
      return narrow;
    },
    postRender: () => rooms.postRender(),
    setViewDistance,
    setDetail,
    groundCover,
    spawn: home && NEU ? new THREE.Vector3(home.door.x + Math.sin(home.rot) * 1.2, home.door.y, home.door.z + Math.cos(home.rot) * 1.2) : new THREE.Vector3(0, 0, 8),
    city,
    breakables: brk,
    bales,
    signals,
    workshop,
    sites: outer.plan.sites,
    /** Skigebiet: Lifte, Dorf (Häuser, Dorfplatz, Sporthaus …). */
    ski: outer.plan.ski,
    fields,
    interiorAt,
    interactAt,
    repairZones: interiors.repairZones,
    /** Werkstätten mit Rolltor: Tor, Halteplatz, Raum (workshop.js) */
    bays: [...bays, ...(interiors.bays || [])],
    dealer: interiors.dealer || null, // Autohaus am Flugplatz (Abholplätze für gekaufte Autos)
    /** Waffenläden: { id, name, sub, where, x, z (vor der Tür), y } */
    gunShops: outer.gunShops || [],
    /** Kein Parken vor der Werkstatt-Einfahrt */
    noParking: (x, z) => atWorkshop(x, z, 6.5, 10) || inBusBay(x, z),
    /** Daten für die Minimap (Bodenfarbe, Flächen, Felder, Häuser, Parks) */
    map: {
      heightFn: outer.heightFn,
      colorFn: outer.colorFn,
      surfaces: outer.mapSurf,
      fields,
      houses: outer.plan.houses,
      lawns: parkLawns.map(([x, z, s]) => ({ x, z, s })),
      zones: interiors.zones,
      interactions: interiors.interactions,
      cityHalf: CITY_HALF + ROAD / 2,
      block: BLOCK,
      lot: LOT,
      halfBlocks: HALF_BLOCKS,
      city,
    },
  };
}

/** Nach oben zeigende Dreiecke einer Weltraum-Geometrie als (x, z)-Liste mit Begrenzung ablegen. */
function captureSurface(list, geo) {
  const p = geo.attributes.position.array;
  const out = [];
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (let i = 0; i + 8 < p.length; i += 9) {
    const ax = p[i], ay = p[i + 1], az = p[i + 2];
    const bx = p[i + 3], by = p[i + 4], bz = p[i + 5];
    const cx = p[i + 6], cy = p[i + 7], cz = p[i + 8];
    // Normale: nur Oberseiten (keine Bordsteinkanten, keine Unterseiten)
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz);
    if (nl < 1e-6 || Math.abs(ny) / nl < 0.6) continue;
    out.push(ax, az, bx, bz, cx, cz);
    minX = Math.min(minX, ax, bx, cx); maxX = Math.max(maxX, ax, bx, cx);
    minZ = Math.min(minZ, az, bz, cz); maxZ = Math.max(maxZ, az, bz, cz);
  }
  if (out.length) list.push({ minX, maxX, minZ, maxZ, t: new Float32Array(out) });
}
