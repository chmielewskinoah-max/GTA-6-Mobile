import * as THREE from 'three';
import { imNebel, alsBoden, RAND } from './nebellicht.js';
import { Nachtlicht, LICHT } from './nachtlicht.js';
import { Wasser, strand } from './wasser.js';
import { Sicht } from './sicht.js';
import { Portionen } from './portionen.js';
import { wetSurface } from './wet.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { teileEcken } from './sparsam.js';
import { shopBoards, shopFloor, shopFront, shopPaint } from './shopfronts.js';
import * as TX from './textures.js';
import { AIRFIELD, ALPS, TURBINES, POND, PLAY } from './layout.js';
import { Terrain, baseHeight, carveWater, waterLevelAt, vnoise, fbm, smooth, snowCover, pisteMask } from './terrain.js';
import { GroundCover } from './groundcover.js';
import { buildRoadNetwork, buildRoadMeshes } from './roads.js';
import { planOutskirts, buildOutskirts, buildTrees } from './outskirts.js';
import { Breakables, PROP_GEOS, paintGeo } from './breakables.js';
import { bauZaeune } from './zaun.js';
import { Bales } from './bales.js';
import { TrafficSignals } from './signals.js';
import { Rooms } from './rooms.js';
import { InstPools } from './instpool.js';
import { buildEntrance } from './apartment.js';
import { buildStops } from './stops.js';
import { CityWindows, Beacons } from './windows.js';
import { sway } from './nature.js';
import { SightsLive } from './city/sightslive.js';
import { LADDERS, Leitern } from './leitern.js';
import { insidePoly, overPoly, pushOutOfPoly, rayPoly } from './polybox.js';
import { cityHeight } from './terrain.js';
import { covered, nearCity, coastX, zoneAt, promSeite } from './city/plan.js';
import { buildCity, cityGround } from './city/build.js';
import { baueEinfahrt, einfahrtBoden, vorEinfahrt } from './city/garageneinfahrt.js';
import { PLOTS } from './city/plots.js';
import { HOME_AT, SLABS } from './city/streets.js';
import { streetSide } from './city/street.js';
import { CITY_PROPS, lanternGeometry, pierLantern } from './city/props.js';
import { stegAt } from './city/stegplan.js';
import { bohleAt } from './city/strandplan.js';
import { halmGeometrie } from './strandgras.js';
import { sandig } from './sand.js';

// Setzt die Welt zusammen: Stadt (js/city/), rundherum Gelände mit Hügeln, Straßen und
// dem Umland (terrain.js, roads.js, outskirts.js), dazu Werkstatt, Laternen und Stadtmöbel.

const CURB = 0.15;            // Höhe der Gehwege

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
    const taper = 1.3 - 0.5 * (i / TS) + 0.55 * Math.max(0, 1 - (i / TS) * 9); // unten verdickt
    for (let j = 0; j <= RS; j++) {
      const k = i * (RS + 1) + j;
      pos.setXYZ(k, c.x + (pos.getX(k) - c.x) * taper, c.y + (pos.getY(k) - c.y) * taper, c.z + (pos.getZ(k) - c.z) * taper);
      uv.setXY(k, j / RS, (i / TS) * 7);
    }
  }
  trunk.computeVertexNormals();

  const top = curve.getPoint(1);
  const fronds = [];
  const n = 11;
  for (let f = 0; f < n; f++) {
    const art = f % 3; // aufrecht, waagerecht, hängend
    const len = [3.1, 3.5, 3.0][art];
    const g = new THREE.PlaneGeometry(1.4, len, FW, FL);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, len / 2);
    const [auf, droop] = [[0.95, 0.24], [0.6, 0.235], [0.12, 0.2]][art];
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const x = p.getX(k);
      const s = p.getZ(k);
      p.setY(k, auf * s - droop * s * s - Math.abs(x) * 0.35);
    }
    g.computeVertexNormals();
    g.rotateY((f / n) * Math.PI * 2 + (f % 2) * 0.2);
    g.translate(top.x, top.y, top.z);
    fronds.push(g);
  }
  // Kokosnüsse unter der Krone (nur im vollen Modell)
  const nuss = TS < 8 ? [] : [0.3, 1.5, 2.5, 3.9, 5.1].map((a, i) => new THREE.SphereGeometry(0.15, 7, 5).translate(top.x + Math.cos(a) * 0.24, top.y - 0.12 - (i % 2) * 0.13, top.z + Math.sin(a) * 0.24));
  return { trunk: nuss.length ? mergeGeometries([trunk, ...nuss]) : trunk, fronds: mergeGeometries(fronds) };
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

/** Teile eines Materials zu einem Netz verbinden, Ecken teilen; ein einzelnes eigenes Teil wird ohne Kopie übernommen */
function buendeln(geos) {
  const mit = geos.filter((g) => g.index).length;
  if (geos.length === 1 && geos[0].userData.eigen) return mit ? geos[0] : teileEcken(geos[0]);
  if (mit === geos.length) return mergeGeometries(geos);
  return teileEcken(mergeGeometries(mit ? geos.map((g) => (g.index ? g.toNonIndexed() : g)) : geos));
}

// ---------------------------------------------------------------- Welt

/** weiter(t): Anteil 0..1 melden; der Browser darf dann kurz zeichnen (Ladebalken, gedrehtes Handy) */
export async function buildWorld(scene, renderer, weiter = async () => {}) {
  const rand = TX.mulberry32(1337);
  const colliders = [];
  const dummy = new THREE.Object3D();
  const buckets = new Map();
  const put = (key, material, geo) => {
    if (!buckets.has(key)) buckets.set(key, { material, geos: [] });
    buckets.get(key).geos.push(geo);
  };
  const putCity = put;
  const instPools = new InstPools(scene); // Palmen, Bäume, Laternen, Stadtmöbel: nur was im Bild ist (instpool.js)
  const brk = new Breakables(scene, instPools);
  const bales = new Bales(scene);
  const rooms = new Rooms(scene, renderer);
  const sicht = new Sicht(scene, renderer); // Verdecktes und Fernes weglassen (sicht.js)

  const dashMat = new THREE.MeshStandardMaterial({ color: 0xe8b93a, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }); // gelbe Bodenmarkierung
  // ---------- Materialien ----------
  const cityWindows = new CityWindows(renderer); // beleuchtete Fenster im Shader (windows.js)
  const nachtlicht = new Nachtlicht(renderer, scene); // Laternenlicht, Lichtschein, nasse Straßen (nachtlicht.js)
  const nightLights = { windows: [], city: cityWindows, beacons: [], licht: nachtlicht };
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

  // ---------- Werkstatt (offene Halle, Einfahrt zur Straße) ----------
  let workshop = null;
  const bays = []; // Werkstätten mit Rolltor (workshop.js): Stadt hier, Flugplatz/Tankstelle aus outskirts.js
  /** site: { x, z (Mitte der offenen Vorderseite), y, rot (lokal +z zeigt zur Straße) } */
  function addWorkshop(site) {
    // gebaut wird um den Ursprung (Tor bei z = 0, Straße in +z), dann an die Stelle gedreht
    const workshopInner = outer.kit.M.int; // Material der Innenräume (mit Grundhelligkeit)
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
    const wall = '#34373d';
    const dark = '#23262b';
    // Wände (hinten, links, rechts), Dach, Torkasten über der Öffnung
    put('wsInner', workshopInner, propBox(W, H, T, wall).translate(cx, y, bz + oz * T / 2));
    put('wsInner', workshopInner, propBox(T, H, D, wall).translate(cx - W / 2 + T / 2, y, cz));
    put('wsInner', workshopInner, propBox(T, H, D, wall).translate(cx + W / 2 - T / 2, y, cz));
    put('props', propMat, propBox(W + 0.3, 0.35, D + 0.3, dark).translate(cx, y + H, cz - 0.15));
    // Front: Wand mit Rolltor (das Tor selbst baut und bewegt workshop.js)
    const DW = 5.2;
    const DH = 4.3;
    const fzW = fz - (oz * T) / 2;
    const segW = (W - DW) / 2;
    for (const sx of [-1, 1]) {
      const scx = cx + sx * (DW / 2 + segW / 2);
      put('wsInner', workshopInner, propBox(segW, H, T, wall).translate(scx, y, fzW));
      colliders.push({ minX: scx - segW / 2, maxX: scx + segW / 2, minZ: fzW - T / 2, maxZ: fzW + T / 2, maxY: y + H + 0.4, cam: true });
    }
    put('wsInner', workshopInner, propBox(DW, H - DH, T, wall).translate(cx, y + DH, fzW));
    solid({ minX: cx - DW / 2, maxX: cx + DW / 2, minZ: fzW - T / 2, maxZ: fzW + T / 2, minY: y + DH, maxY: y + H + 0.4, cam: true });
    const doorCol = solid({ minX: cx - DW / 2, maxX: cx + DW / 2, minZ: fzW - T / 2 - 0.05, maxZ: fzW + T / 2 + 0.05, maxY: y + DH, cam: true });
    // Fassade (Schild, Schaufenster, Leisten, Lampen) und schlichter Raum hinter dem Tor: shopfronts.js
    const boards = shopBoards(renderer, nightLights);
    const paintM = shopPaint(outer.kit, nightLights);
    shopFront('city', { W, H, D, DW, DH }, (geo, kind, col) => {
      geo.translate(0, y, 0);
      put(...{ board: ['shopBoard', boards], paint: ['shopPaint', paintM], room: ['wsInner', workshopInner], floor: ['shopFloor', shopFloor(outer.kit)] }[kind], geo);
      if (col) solid({ minX: col[0] - col[2], maxX: col[0] + col[2], minZ: col[1] - col[3], maxZ: col[1] + col[3], maxY: y + col[4], cam: false });
    });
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

  // ---------- Stadt: Bauplätze und Plätze für Bäume, Palmen und Laternen ----------
  const gunSites = []; // Waffenläden in der Stadt (Bauplätze)
  const treeSpots = [];
  const palmSpots = [];
  const lampSpots = [];
  // Waffenläden: Front an der Baulinie, 10 m tief
  for (const p of PLOTS) if (p.id !== 'werkstatt') gunSites.push({ id: p.id, x: p.x - p.nx * 5.5, z: p.z - p.nz * 5.5, y: cityHeight(p.x, p.z) + CURB, rot: p.rot });

  // ---------- Umland: Gelände, Straßen, Vorstadt, Hof, Flugplatz ----------
  const outer = await buildOuter();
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
  const homeSite = { ...best, y: outer.terrain.heightAt(best.x + best.nx, best.z + best.nz) + CURB, eye: [tx - HOME_AT.r, 84, tz - HOME_AT.r] };

  async function buildOuter() {
    const net = buildRoadNetwork();
    const plan = planOutskirts(net);
    const heightFn = (x, z) => {
      const h = plan.pads.influence(x, z, net.influence(x, z, x > -240 ? cityHeight(x, z) : carveWater(x, z, baseHeight(x, z))));
      // die Fahrbahn selbst bleibt exakt auf Straßenhöhe (Grundstücke daneben dürfen sie nicht anheben)
      // (mit Gehweg: auch der liegt auf Straßenhöhe auf, erst dahinter fällt oder steigt das Gelände)
      const r = net.nearest(x, z, 5.4);
      const g = r && r.road.def.walk && r.road.def.walk[0][1] > 1e8 ? 3 : 0;
      // Panoramastraße: enge Kehren und viel Steigung – dort liegt das Gelände ein Stück tiefer, sonst schaut es durch den Asphalt (Boden: net.steigAt)
      const tief = r && r.road.name === 'panorama' ? 0.14 * smooth(11, 19, Math.min(r.s, r.road.len - r.s)) : 0; // an den Enden trägt es die Stadtstraße
      return plan.villas.gelaende(x, z, r ? h + (r.y - tief - h) * (1 - smooth(g, g ? 5.4 : 3, r.edge)) : h);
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
      if (x > 300) {
        // Strand: heller Sand, zum Wasser hin nass und dunkler
        const d = x - coastX(z);
        let s = smooth(-66 + 8 * vnoise(x / 9, z / 9), -52, d);
        if (x > 596 && x < 640 && z > -392 && z < 200) s = Math.max(s, smooth(-392, -340, z) * (1 - smooth(186, 200, z)) * smooth(-2, 1, promSeite(x, z))); // Sand bis an die Promenade
        s *= (1 - smooth(3.5, 6, h)) * (1 - smooth(-560, -640, z) * 0.0);
        if (s > 0) tc.lerp(sc.set('#e6d3a3').lerp(MUD, 0.45 * smooth(-3.0, -4.2, h)).lerp(sc2.set('#4f5c4e'), smooth(-4.05, -4.9, h)), s);
      }
      if (x > 496 && x < 616 && z > 440 && z < 566) {
        // Rand der Hafenfläche: Schotter, der nach außen in Wiese und Sand übergeht
        const d = Math.hypot(Math.max(0, 516 - x), Math.max(0, z - SLABS[0].land));
        const k = vnoise(x / 6.3, z / 6.3) * 0.6 + 0.4 * vnoise(x / 2.7 + 5, z / 2.7);
        tc.lerp(sc.set('#8f8879'), (1 - smooth(3 + 3 * k, 8 + 7 * k, d)) * 0.92);
        if (z > SLABS[0].land && x > 524) tc.lerp(sc.set('#a3a06a'), 0.55 * smooth(0.1, 0.5, vnoise(x / 7.7 + 11, z / 7.7 - 3)) * smooth(4, 9, d) * (1 - smooth(26, 36, d)) * smooth(-0.6, 0.6, h));
      }
      const n = net.nearest(x, z, 6);
      if (n && n.edge > -0.5) tc.lerp(sn > 0.4 ? PLOWED : GRAVEL, (1 - smooth(n.road.def.shoulder - 1.5, n.road.def.shoulder + 1.5, n.edge)) * 0.85);
      const wl = waterLevelAt(x, z);
      if (wl !== null && x > 300);
      else if (wl !== null && h < wl + 0.8) tc.lerp(MUD, 1 - smooth(wl + 0.2, wl + 0.8, h));
      else if (Math.hypot(x - POND.x, z - POND.z) < POND.r * 1.35) tc.lerp(MUD, 0.5);
      out.r = tc.r; out.g = tc.g; out.b = tc.b;
    };
    const terrainMat = alsBoden(new THREE.MeshStandardMaterial({ vertexColors: true, map: TX.terrainTexture(renderer), roughness: 1 }));
    // zweite, viel größere Lage derselben Textur: sonst sieht man auf Hängen aus der Ferne die Kacheln
    terrainMat.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `
        vec4 tFar = texture2D( map, vMapUv * 0.137 + 0.31 );
        diffuseColor *= mix( texture2D( map, vMapUv ), tFar, 0.3 + 0.55 * smoothstep( 30.0, 220.0, length( vViewPosition ) ) );`);
    };
    terrainMat.customProgramCacheKey = () => 'terrain2';
    sandig(strand(terrainMat));
    const terrain = new Terrain(scene, terrainMat, {
      heightFn,
      colorFn,
      nearRoad: (x, z) => net.near(x, z),
      holeFn: covered,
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
      if (geo.index && !geo.userData.eigen) geo = geo.toNonIndexed();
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
    await weiter(0.12);
    const roadParts = buildRoadMeshes(net, mats, put, heightFn);
    colliders.push(...roadParts.colliders);
    await weiter(0.16);
    const city = await buildCity({ scene, renderer, put, mats, colliders, terrain, nightLights, roads: net, villas: plan.villas, weiter });
    await weiter(0.72);

    const treeSpots = [];
    const out = buildOutskirts(scene, renderer, { net, plan, heightFn, put, colliders, palmSpots, nightLights, mats, treeSpots, brk, bales, gunSites, rooms });

    await weiter(0.82);
    const fields = plan.fields;
    const trees = buildTrees(scene, treeSpots, {
      heightFn,
      colliders,
      exclude: (x, z) => {
        if (net.nearest(x, z, 7) || nearCity(x, z, 5) || x > coastX(z) - 72) return true;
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

    const FLAT = /^(c[A-Z]|h[SLBXG]|road|mark|sidewalk|curb|lot|dirtLot|field|reeds|glassIn)/; // werfen keine Schatten
    const meshes = [];
    for (const b of ob.values()) {
      await weiter(0.86);
      const geo = buendeln(b.geos);
      b.geos = null; // die Einzelteile sofort freigeben: zusammen sind das auf dem Handy über 100 MB
      if (!geo) { console.warn('Umland: Geometrien passen nicht zusammen', b.key); continue; }
      const m = new THREE.Mesh(geo, b.material);
      m.receiveShadow = true;
      m.name = b.key;
      const raum = b.key.startsWith('hDH') ? { 5: 95, 6: 75, 7: 50 }[b.cj] || (b.cj >= 20 && b.cj < 30 ? 115 : 0) : 0; // feine Teile in Räumen (Fischhalle, Buden, Café): kurze Sicht
      m.castShadow = !FLAT.test(b.key) && !(raum && raum < 90); // Buden und Café: Kleinkram ohne Schatten
      if (b.key.startsWith('hHN')) (nightLights.masts ||= []).push(m);
      m.matrixAutoUpdate = false;
      scene.add(m);
      const o = { m, x0: b.ci * b.cell, z0: b.cj * b.cell, x1: (b.ci + 1) * b.cell, z1: (b.cj + 1) * b.cell, far: b.key.startsWith('hD') ? raum || 170 : /^h[SL]/.test(b.key) ? 260 : Infinity }; // feine Hausteile nur in der Nähe
      if (o.far < Infinity || (b.cj >= 20 && b.key.startsWith('h'))) { // echte Ausdehnung: Hafen und Strand teilen ihre Teile anders ein als in Kacheln
        geo.computeBoundingBox();
        const q = geo.boundingBox;
        o.x0 = q.min.x; o.x1 = q.max.x; o.z0 = q.min.z; o.z1 = q.max.z;
      }
      if (geo.index) sicht.kacheln.push(new Portionen(m));
      meshes.push(o);
    }
    return { city, net, plan, terrain, heightFn, colorFn, mapSurf, trees, meshes, lamps: roadParts.lamps, walks: [...roadParts.walks, ...out.walks], parking: [...out.parking, ...(city?.houses.live.cars || [])], interiors: out.interiors, gunShops: out.gunShops, update: out.update, kit: out.kit };
  }

  // Portal der eigenen Wohnung am Hochhaus (apartment.js)
  const homeLight = new THREE.MeshStandardMaterial({ color: 0xf4f1e6, emissive: 0xffe6bc, emissiveIntensity: 0, roughness: 0.5 });
  nightLights.windows.push(homeLight);
  const home = buildEntrance({ put, propMat, lightMat: homeLight, colliders, renderer, nightLights, site: homeSite, hoehe: outer.city.H });
  const einfahrt = baueEinfahrt({ put, colliders, renderer, nightLights, licht: nachtlicht, H: outer.city.H }); // Tiefgarage (tiefgarage.js)
  // alles, was an den Straßen der Stadt steht
  const street = streetSide({ lanes: outer.city.lanes, H: outer.city.H, houses: outer.city.houses, home, zoneOf: zoneAt });
  treeSpots.push(...street.trees);
  palmSpots.push(...street.palms);
  lampSpots.push(...street.lamps);
  // Uhren, Brunnen, Riesenrad, Boote
  const wasser = new Wasser({ renderer, scene, hoehe: (x, z) => outer.terrain.heightFn(x, z), flach: outer.city.waterGeo });
  wasser.sicht = sicht; wasser.pegel = waterLevelAt; wasser.innen = () => rooms.inside?.detached || rooms.sealed; wasser.boden = outer.terrain.mat ?? outer.terrain.material;
  const sightsLive = new SightsLive({ scene, renderer, live: outer.city.houses.live, nightLights });
  sightsLive.wasser = wasser;

  await weiter(0.9);
  // zusammengeführte Gebäude-Meshes
  for (const [key, { material, geos }] of buckets) {
    buckets.delete(key);
    const mesh = new THREE.Mesh(buendeln(geos), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.userData.cityMass = 266; // wirft in der Stadt auch in Räume Schatten (rooms.js)
    scene.add(mesh);
  }

  await weiter(0.93);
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
  /** Aufhellung im Schatten durch hellen Boden und Himmel (nur bei Tag); gras: Halme überall von oben beleuchtet */
  const aufhellen = (mat, k, gras = false) => {
    const alt = mat.onBeforeCompile; const key = mat.customProgramCacheKey();
    mat.onBeforeCompile = (sh) => {
      alt(sh); sh.uniforms.uAvg = nightLights.city.avg;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uAvg;').replace('#include <emissivemap_fragment>', `totalEmissiveRadiance += diffuseColor.rgb * uAvg.z * vec3( ${k.map((v) => v.toFixed(3)).join(', ')} );`);
      if (gras) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );');
    };
    mat.customProgramCacheKey = () => `${key}hell${k}${gras}`;
    return mat;
  };
  aufhellen(sway(frondMat, { height: 7, amp: 0.26, flutter: 0.05, center: [0.9, 7, 0] }), [0.16, 0.17, 0.1]);
  const palmPool = instPools.add({
    n: palmSpots.length, cy: 4.2, r: 5.6, lod: 75, lod2: 200,
    parts: [
      { hi: palm.trunk, lo: palmLo.trunk, xs: palmXs.trunk, mat: aufhellen(sway(new THREE.MeshStandardMaterial({ map: TX.palmBarkTexture(renderer), color: '#ffe9cf', roughness: 0.95 }), { height: 7, amp: 0.26, flutter: 0 }), [0.42, 0.35, 0.26]), shadow: true },
      { hi: palm.fronds, lo: palmLo.fronds, xs: palmXs.fronds, mat: frondMat, shadow: true, colored: true },
    ],
  });
  // Dünengras am Strand (strand.js)
  const halme = outer.city.houses.live.halme || [];
  if (halme.length) {
    const pool = instPools.add({
      n: halme.length, cy: 0.45, r: 0.95, lod: 34, lod2: 80, far: 190,
      parts: [{ hi: halmGeometrie(20), lo: halmGeometrie(9, 1.5), xs: halmGeometrie(5, 2.6), mat: aufhellen(sway(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 1 }), { height: 0.95, amp: 0.16, flutter: 0.02 }), [0.1, 0.1, 0.06], true), shadow: false, colored: true }],
    });
    halme.forEach(([x, y, z, s, rot, hell], i) => {
      dummy.position.set(x, y, z); dummy.rotation.y = rot; dummy.scale.setScalar(s); dummy.updateMatrix(); pool.setMatrixAt(i, dummy.matrix); pool.setColorAt(i, leafColor.setRGB(hell, hell, hell * 0.96));
    });
  }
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
  lampSpots.push(...outer.lamps.map(outer.plan.villas.laterne || ((l) => l)));
  // Bauart 0: moderner Mast mit Ausleger, 1: alte Laterne (Altstadt, Park, Kai)
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.45, metalness: 0.7 });
  const headMat = new THREE.MeshBasicMaterial({ color: 0x333333 });
  const poolMat = imNebel(new THREE.MeshBasicMaterial({
    map: TX.glowTexture(), color: 0xffc98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
  }));
  // Lichtkegel auf dem Boden (nur nachts sichtbar), für beide Bauarten ein Netz; dazu die großen der Lichtmasten am Hafen
  const bigPools = outer.city.houses.live.pools || [];
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), poolMat, lampSpots.length + bigPools.length);
  pools.renderOrder = 2;
  pools.visible = false;
  scene.add(pools);
  const lantern = lanternGeometry();
  const kugeln = pierLantern(); // Seebrücke: drei Kugeln auf grünem Gusseisen
  const gussMat = new THREE.MeshStandardMaterial({ color: 0x2b5a53, roughness: 0.5, metalness: 0.35 });
  const lampH = outer.city.H;
  let poolN = 0;
  /** Laterne beim Nachtlicht anmelden: q = Punkt am Boden unter der Leuchte */
  const lampe = (kind, x, y, z, rot, q) => {
    const c = Math.cos(rot); const s = Math.sin(rot);
    if (kind === 0) return nachtlicht.lampe({ x: q.x, y: q.y, z: q.z, rot, art: 'modern', r: 18, k: 1.25, farbe: LICHT.modern, koepfe: [[q.x, y + 5.74, q.z, 4.4]], fuss: [q.x, y, q.z], kegel: ['kegel', 4.5, 4.5, 4.5] });
    if (kind === 1) return nachtlicht.lampe({ x, y, z, rot, art: 'alt', farbe: LICHT.alt, k: 1.1, koepfe: [[x, y + 3.9, z, 3.8]], fuss: [x, y, z], kegel: ['schein', 3, 3, 3.9] });
    return nachtlicht.lampe({ x, y, z, rot, art: 'alt', farbe: LICHT.steg, k: 1.1, koepfe: [[x, y + 4.08, z, 3.2], [x - 0.56 * c, y + 3.65, z + 0.56 * s, 1.8], [x + 0.56 * c, y + 3.65, z - 0.56 * s, 1.8]], fuss: [x, y, z], kegel: ['schein', 3, 3, 3.9] });
  };
  const thin = (r0, r1, h, y) => new THREE.CylinderGeometry(r0, r1, h, 4, 1, true).translate(0, y, 0);
  const lampFar = [mergeGeometries([thin(0.05, 0.09, 5.9, 2.95), new THREE.BoxGeometry(0.3, 0.12, 1.55).translate(0, 5.85, 0.8)]), mergeGeometries([thin(0.05, 0.1, 3.6, 1.8), thin(0.04, 0.24, 0.22, 4.2)]), mergeGeometries([thin(0.06, 0.12, 4.0, 2.0), new THREE.BoxGeometry(1.1, 0.05, 0.05).translate(0, 3.5, 0)])];
  for (const [kind, geo, headGeo2, height, out] of [[0, lampGeo, new THREE.BoxGeometry(0.26, 0.04, 0.5).translate(0, 5.78, 1.3), 6, 1.3], [1, lantern.pole, lantern.head, 4.3, 0], [2, kugeln.pole, kugeln.head, 4.4, 0]]) {
    const list = lampSpots.filter((q) => (q[4] || 0) === kind);
    if (!list.length) continue;
    const poles = instPools.add({ n: list.length, cy: height / 2, r: height * 0.58, lod: 78, receive: false, parts: [{ hi: geo, lo: lampFar[kind], mat: kind === 2 ? gussMat : poleMat, shadow: true }, { hi: headGeo2, lo: kind === 2 ? kugeln.fern : headGeo2, mat: headMat }] }); // Mast und leuchtender Kopf
    const piece = paintGeo(geo.clone(), kind === 2 ? '#2b5a53' : '#3a3d42'); // Laternen brechen ab, wenn ein Auto schnell genug dagegen fährt
    list.forEach(([x, z, rot, y], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.y = rot;
      dummy.updateMatrix();
      poles.setMatrixAt(i, dummy.matrix);
      const col = { minX: x - 0.15, maxX: x + 0.15, minZ: z - 0.15, maxZ: z + 0.15, minY: y - 1, maxY: y + height, cam: false, camPush: true };
      colliders.push(col);
      // Bodenpunkt unter dem Lampenkopf; an Hängen liegt der Lichtfleck in der Neigung des Bodens
      dummy.position.set(0, 0, out).applyMatrix4(dummy.matrix);
      dummy.position.y = y + 0.02;
      dummy.rotation.set(0, 0, 0);
      if (x > -215 && Math.abs(lampH(x, z) + CURB - y) < 0.03) { // Laterne am Gehweg (auf Kai, Plätzen und Steg gilt die Höhe der Laterne)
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
        refs: [[poles, i], [pools, poolN], [nachtlicht.schalter, lampe(kind, x, y, z, rot, dummy.position)]], piece, col,
      }, colliders);
      poolN++;
    });
  }
  for (const [x, z, d, y] of bigPools) {
    if (d > 40) nachtlicht.lampe({ x, z, y: y + 6, art: 'mast', r: 30, farbe: LICHT.mast, k: 1.3 });
    else nachtlicht.lampe({ x, z, y, r: d * 0.62, farbe: LICHT.steg, k: 0.75 });
    dummy.position.set(x, y + 0.03, z);
    dummy.scale.set(d / 11, 1, d / 11);
    dummy.updateMatrix();
    pools.setMatrixAt(poolN++, dummy.matrix);
  }
  dummy.scale.set(1, 1, 1);

  await weiter(0.96);
  // ---------- Stadtmöbel (Hydranten, Bänke, Mülltonnen, Schilder) und Ampeln ----------
  {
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
    const q = new THREE.Quaternion();
    const m = new THREE.Matrix4();
    const one = new THREE.Vector3(1, 1, 1);
    const UP = new THREE.Vector3(0, 1, 0);
    for (const [name, o] of Object.entries(CITY_PROPS)) {
      DEF[name] = o.def;
      brk.kind(name, (pieces[name] = o.geo()), o.fern ? { fern: o.fern() } : {});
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
  }
  bauZaeune(brk, colliders, outer.city.houses.live.zaeune);
  const signals = new TrafficSignals(brk, colliders, { junctions: street.signals, licht: nachtlicht });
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
        const city = nearCity(x, z);
        const y = f.yy !== undefined ? f.yy : outer.terrain.heightAt(x + ox, z + oz) + (city ? CURB : 0);
        list.push({ x: x + ox, z: z + oz, y: y + h, base: y, w: 2.1, h: 1.3, ...f });
        colliders.push({ minX: x + ox - 0.09, maxX: x + ox + 0.09, minZ: z + oz - 0.09, maxZ: z + oz + 0.09, minY: y - 1, maxY: y + h, cam: false, camPush: true });
        return;
      }
    };
    const [city, air, ski] = liveSpots.flags;
    for (const s of [-1, 1]) poleAt(city, home.door.x + Math.sin(home.rot) * 1.2 + Math.cos(home.rot) * s * 5.2, home.door.z + Math.cos(home.rot) * 1.2 - Math.sin(home.rot) * s * 5.2, 6.5, { art: 'split', c: ['#23262b', '#e6c26a', '#f4efe2'] });
    const seebruecke = (outer.city.houses.live.flags || []).filter((f) => f.steg); // eigene Masten auf Bohlen und Türmen
    seebruecke.forEach((f, i) => { city.push({ x: f.x, z: f.z, y: f.y + f.h, base: f.steg === 2 ? null : f.y, w: f.steg === 2 ? 1.5 : 2.1, h: f.steg === 2 ? 0.9 : 1.3, art: i % 2 ? 'split' : 'tri', c: i % 2 ? ['#e6b43a', '#f7f3ea', '#3a9a90'] : ['#3a9a90', '#f7f3ea', '#e6b43a'] }); if (f.steg === 1) colliders.push({ minX: f.x - 0.09, maxX: f.x + 0.09, minZ: f.z - 0.09, maxZ: f.z + 0.09, minY: f.y - 1, maxY: f.y + f.h, cam: false, camPush: true }); });
    (outer.city.houses.live.flags || []).filter((f) => !f.steg).forEach((f, i) => poleAt(city, f.x, f.z, f.h, f.fix ? { art: 'split', c: ['#a8412f', '#f7f3ea', '#e6b43a'], yy: f.y } : [{ art: 'tri', c: ['#1f4f7a', '#f7f3ea', '#e6b43a'] }, { art: 'split', c: ['#e6b43a', '#1f4f7a', '#f7f3ea'] }][i % 2]));
    for (let k = 0; k < 3; k++) poleAt(air, -977.5, 22 + k * 3.4, 8, [{ art: 'tri', c: ['#20456b', '#f4f4f0', '#e8862e'] }, { art: 'split', c: ['#e8862e', '#20456b', '#bfe4ff'] }, { art: 'tri', c: ['#f4f4f0', '#20456b', '#f4f4f0'] }][k]);
    air.push({ x: -1058, z: -230, y: AIRFIELD.y + 6.6, base: null, art: 'sock', c: ['#ff7a1c', '#f7f3ea'] });
    const sq = outer.plan.ski.square;
    for (let k = 0; k < 3; k++) poleAt(ski, sq.x0 + 2.5, sq.z0 + 6 + k * 3.2, 7.5, [{ art: 'tri', c: ['#a3262c', '#f7f3ea', '#a3262c'] }, { art: 'check', c: ['#1f4f7a', '#f7f3ea'] }, { art: 'split', c: ['#2f6b4a', '#f7f3ea', '#e0b13a'] }][k]);
    const S = ALPS.summit;
    for (const s of [-1, 1]) poleAt(ski, S.x + 9, S.z + s * 7, 5.5, { art: s < 0 ? 'tri' : 'check', c: s < 0 ? ['#a3262c', '#f7f3ea', '#a3262c'] : ['#d8541f', '#f7f3ea'], w: 1.7, h: 1.05 });
  }
  // Bushaltestellen; Sitz- und Warteplätze für Passanten (npcacts.js)
  const busStops = buildStops({
    scene, renderer, colliders, propMat, markMat: dashMat, box: propBox, nightLights, spots: street.stops, H: outer.city.H,
  });
  liveSpots.seats = [...busStops.seats, ...(outer.plan.ski.seats || [])];
  for (const it of brk.items) {
    if (it.type !== 'bench') continue;
    for (const s of [-0.38, 0.38]) liveSpots.seats.push({ kind: 'sit', x: it.x + it.ux * s, y: it.y, z: it.z + it.uz * s, rot: it.rot, it, hy: 0 });
  }
  liveSpots.moewen = outer.city.houses.live.sitz || []; // Poller und Pfähle am Hafen
  liveSpots.feuer = outer.city.houses.live.beam || null; // Leuchtturm
  liveSpots.sights = sightsLive;
  liveSpots.steg = { stuehle: outer.city.houses.live.stuehle || [], fernrohre: outer.city.houses.live.fernrohre || [], moewen: outer.city.houses.live.stegSitz || [] }; // Seebrücke (stegleben.js)
  liveSpots.maschinen = outer.city.houses.live.maschinen || []; // stehende Lastwagen und Stapler am Hafen
  liveSpots.drehkran = { plan: outer.city.houses.live.drehkran, stoffe: outer.city.houses.live.stoffe }; // Türen und Fahrerstuhl (drehkran.js)
  liveSpots.heber = { ...outer.city.houses.live.heber, stoffe: outer.city.houses.live.stoffe }; // Containerheber (heber.js)
  nightLights.beaconLights = new Beacons(scene, nightLights.beacons);
  nightLights.lampHeads = headMat;
  nightLights.pools = pools;
  for (const s of outer.city.houses.shops) { // Schaufenster: Licht fällt auf den Gehweg
    const [nx, nz] = s.n;
    nachtlicht.lampe({ x: s.door[0] + nx * 5.9, z: s.door[1] + nz * 5.9, y: s.y + CURB, rot: Math.atan2(nx, nz), art: 'laden', r: Math.max(4.5, s.w), rl: 6, farbe: LICHT.laden, k: 0.8 });
  }
  outer.city.houses.doors.forEach(([x, z, y], i) => { // Hauseingänge: bei gut der Hälfte brennt Licht
    const h = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
    if (h < 0.55 && i >= 0) nachtlicht.lampe({ x, z, y: (y ?? outer.city.H(x, z)) + CURB, r: 4 + h * 2, farbe: h < 0.4 ? LICHT.laden : LICHT.alt, k: 0.3 + h * 0.4 });
  });
  nachtlicht.fertig();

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
  const etagen = []; // Böden von Räumen hoch über der Karte, auf denen Autos stehen: { x0, x1, z0, z1, y }
  function groundHeightAt(x, z, y = Infinity) {
    if (y > 500 && y < 1e3) for (const e of etagen) if (y > e.y - 1 && y < e.y + 8 && x > e.x0 && x < e.x1 && z > e.z0 && z < e.z1) return e.y;
    const u = einfahrtBoden(terrain.heightAtFn, x, z);
    if (u !== null) return u;
    const g = cityGround(terrain.heightAtFn, x, z, y);
    if (g !== null) return g;
    const h = terrain.heightAt(x, z);
    const deck = net.deckAt(x, z);
    if (deck !== null && deck > h && y >= deck - 1.5) return deck;
    const steg = stegAt(x, z); // Seebrücke
    if (steg !== null && steg > h && y >= steg - 1.5) return steg;
    const bohle = bohleAt(terrain.heightAtFn, x, z); // Holzweg und Stege am Strand
    if (bohle !== null) return Math.max(bohle, h);
    const v = outer.plan.villas.deckAt(x, z, y); // Terrassen am Villenhügel
    if (v !== null && v > h) return v;
    const steig = net.steigAt(x, z); // Panoramastraße: Fahrbahn und Gehweg am Hang
    if (steig !== null && steig > h) return steig;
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
    const wl = waterLevelAt(x, z);
    return wl === null || y > wl + 0.3 ? 0 : Math.max(0, wl - groundHeightAt(x, z, y));
  }

  sicht.horizont.fertig(); // Häuser, Hallen und Container als Sichtblocker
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
      if (!roof && (c.solid === false || c.frei || c.maxY > yMax || c.maxY <= best)) continue; // frei: darauf steht man nicht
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
      if (c.boot) { const k = c.boot.kipp; top += (x - k.x) * k.a + (z - k.z) * k.b; } // schaukelndes Deck
      best = top;
    }
    return best;
  }

  /** Boot, auf dessen Deck man an dieser Stelle steht (Deck höchstens yMax hoch): { boot, y } oder null */
  function bootAt(x, z, yMax) {
    let best = null;
    for (const c of nearby(x, z)) {
      if (!c.boot || c.ceil || c.maxY > yMax || (best && c.maxY <= best.maxY) || !overPoly(c, x, z, 0.1)) continue;
      best = c;
    }
    return best ? { boot: best.boot, y: best.maxY + (x - best.boot.kipp.x) * best.boot.kipp.a + (z - best.boot.kipp.z) * best.boot.kipp.b } : null;
  }

  /**
   * Zum Hochklettern (hochziehen.js): höchste Oberkante über (x, z) bis yMax, auf die jemand mit den Füßen
   * auf Höhe fuss von der Seite hinaufkommt. zu = etwas Höheres versperrt den Weg (Hauswand, Laterne, fahrende Dinge).
   * vor = Bodenhöhe einen Schritt davor: nur ein senkrechter Absatz im Gelände zählt als Kante, kein Hang.
   */
  const _kante = { y: -Infinity, boden: 0, c: null, car: null, zu: false };
  function oberkante(x, z, fuss, yMax, vor = null) {
    const o = _kante;
    o.y = -Infinity; o.c = o.car = null; o.zu = false;
    const boden = o.boden = groundHeightAt(x, z, yMax);
    if (vor !== null && boden - vor > 0.4) o.y = boden;
    const in_ = (c) => {
      if (x < c.minX || x > c.maxX || z < c.minZ || z > c.maxZ) return false;
      if (c.poly) return insidePoly(c, x, z);
      if (!c.obb) return true;
      const dx = x - c.cx;
      const dz = z - c.cz;
      return Math.abs(dx * c.ux + dz * c.uz) <= c.hl && Math.abs(-dx * c.uz + dz * c.ux) <= c.hw;
    };
    let hoch = Infinity; // Unterkante von etwas, das höher ist als erreichbar
    for (const c of nearby(x, z)) {
      if (c.solid === false || c.soft || c.frei || c.maxY <= o.y || !in_(c)) continue;
      if (c.maxY > yMax) { if (c.minY < hoch) hoch = c.minY; continue; }
      if (c.roof !== undefined) { hoch = Math.min(hoch, c.minY); continue; }
      o.y = c.maxY;
      o.c = c;
    }
    for (const c of dynamic) if (c.solid !== false && c.maxY > fuss + 0.4 && c.minY < yMax && in_(c)) o.zu = true;
    const a = welt.carSupport ? welt.carSupport(x, z, yMax) : null;
    if (a && a.y > o.y) { o.y = a.y; o.c = null; o.car = a.car; }
    if (hoch < Math.max(o.y, fuss) + 1.7) o.zu = true;
    return o;
  }

  /**
   * Unterseite einer Brücke über (x, z) für jemanden auf Höhe y darunter (sonst Infinity).
   * Autos und Figuren stoßen erst dort an – direkt unter dem Überbau, nicht schon an der Böschung.
   */
  function ceilingAt(x, z, y) {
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

  /** Läuft der Strahl in eine senkrechte Geländestufe (Kaimauer, Ufermauer)? Abstand bis dorthin oder null. */
  function stufe(o, dir, max) {
    let b = max;
    let gb = groundHeightAt(o.x + dir.x * b, o.z + dir.z * b, o.y + dir.y * b);
    if (gb < o.y + dir.y * b - 0.25) return null; // Kamera frei über dem Boden
    let a = 0;
    let ga = groundHeightAt(o.x, o.z, o.y);
    for (let i = 0; i < 7; i++) {
      const m = (a + b) / 2;
      const y = o.y + dir.y * m;
      const g = groundHeightAt(o.x + dir.x * m, o.z + dir.z * m, y);
      if (g > y - 0.1) { b = m; gb = g; } else { a = m; ga = g; }
    }
    return gb - ga > 1.3 ? b : null; // sanfter Hang: wie bisher darüber hinweg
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
  interiors.zones.push(...(outer.city.houses.live.zones || [])); // Kabinen und Räume am Hafen
  interiors.interactions.push(...(outer.city.houses.live.interact || [])); // Imbiss am Fischmarkt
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
  /** Gitterroste, Stahltreppen, Schiffsdeck: Schritte klingen nach Metall */
  const metall = outer.city.houses.live.metall || [];
  const metalAt = (p) => metall.some((m) => p.x > m[0] && p.x < m[2] && p.z > m[1] && p.z < m[3] && p.y > m[4]);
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
  const gcc = { r: 0, g: 0, b: 0 };
  const gcPlan = outer.plan;
  const groundCover = new GroundCover(scene, {
    heightAt: (x, z) => terrain.heightAt(x, z),
    sample(x, z, S) {
      S.kind = null;
      if (nearCity(x, z, 2)) return; // Stadt: Rasen und Beete kommen aus js/city/
      if (stegAt(x, z - 0.9) !== null || stegAt(x, z + 0.9) !== null || stegAt(x, z) !== null) return; // Seebrücke: nichts wächst durch die Bohlen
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
      if (supportAt(x, z, h + 1.6, 0.1) > h + 0.03) return; // befestigte Fläche über dem Gelände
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
  const BODEN_VOR = 120; // so viel weiter reicht der Boden als die Sichtweite – immer mehr als alles, was darauf steht
  let viewDist = 600;
  let detail = 1; // Detailgrad (Einstellung): 1 = Standard
  let visTimer = 0;
  function update(dt, cam) {
    outer.update(dt, cam);
    sightsLive.update(dt, cam, nightLights.hour ?? 12, nightLights.night ?? 0);
    if (wasser?.quelle) wasser.update(dt, wasser.quelle());
    rooms.update(dt, cam, dt === 0);
    terrain.update(cam, viewDist + BODEN_VOR, 2);
    groundCover.update(dt, cam);
    visTimer -= dt;
    if (visTimer <= 0) {
      visTimer = 0.25;
      outer.trees.update(cam, viewDist, 140 * detail);
      for (const o of outer.meshes) {
        const dx = Math.max(o.x0 - cam.x, 0, cam.x - o.x1);
        const dz = Math.max(o.z0 - cam.z, 0, cam.z - o.z1);
        o.m.visible = Math.hypot(dx, dz) < Math.min(viewDist + RAND, o.far * detail);
      }
    }
  }
  function setViewDistance(d) {
    viewDist = d;
    instPools.fern = d + RAND;
    sicht.fern = d + BODEN_VOR + 20; // etwas hinter dem Rand des Bodens
    instPools.force = true;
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
  terrain.update(new THREE.Vector3(0, 0, 0), viewDist + BODEN_VOR, Infinity);

  const welt = {
    colliders,
    groundHeightAt,
    waterDepthAt,
    waterLevelAt,
    waveAt: (x, z) => (wasser ? wasser.welle(x, z) : 0),
    snowAt,
    /** Präparierte Piste: 1 = mitten drauf, 0 = daneben (Skifahren). */
    pisteAt: (x, z) => (x < -1780 ? pisteMask(x, z) : 0),
    resolveCollisions,
    /** Bewegliches Hindernis anmelden (obb-Kasten; solid = false schaltet es kurz ab). */
    addDynamic: (c) => dynamic.push(c),
    addStatic,
    ladders: new Leitern(LADDERS),
    interiors,
    /** Hochhaus mit der eigenen Wohnung: Portal und Fensterblick (apartment.js) */
    home,
    /** Einfahrt der Tiefgarage (city/garageneinfahrt.js) */
    einfahrt,
    etagen,
    blockedAt,
    metalAt,
    supportAt,
    oberkante,
    bootAt,
    stufe,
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
      wasser?.vor(cam);
      sightsLive.boote.bild(cam); // vor rooms: das blendet drinnen wieder aus
      nachtlicht.zeigen();
      const narrow = rooms.preRender(cam);
      if (rooms.inside?.detached) { sicht.nach(); nachtlicht.nach(); return null; }
      sicht.vor(cam);
      instPools.cull(cam, narrow, rooms.sealed, sicht.horizont.aktiv ? sicht : null);
      if (rooms.sealed) nachtlicht.nach();
      else nachtlicht.vor(cam, sicht);
      return narrow;
    },
    cityGuard: outer.city.guard, // Fassadenbilder nach einem Grafik-Neustart (city/facade.js)
    postRender() { wasser?.nach(); sicht.nach(); rooms.postRender(); nachtlicht.nach(); },
    nachtlicht,
    get wasser() { return wasser; },
    sicht,
    setViewDistance,
    setDetail,
    groundCover,
    spawn: new THREE.Vector3(home.door.x + Math.sin(home.rot) * 1.2, home.door.y, home.door.z + Math.cos(home.rot) * 1.2),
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
    noParking: (x, z) => atWorkshop(x, z, 6.5, 10) || inBusBay(x, z) || vorEinfahrt(x, z, 3),
    /** Daten für die Minimap (Bodenfarbe, Flächen, Felder, Häuser, Parks) */
    map: {
      heightFn: outer.heightFn,
      colorFn: outer.colorFn,
      surfaces: outer.mapSurf,
      fields,
      houses: outer.plan.houses,
      zones: interiors.zones,
      interactions: interiors.interactions,
      city,
    },
  };
  return welt;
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
