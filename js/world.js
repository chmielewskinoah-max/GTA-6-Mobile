import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';

// Flache Stadt: Straßenraster mit Blöcken (Gebäude oder Parks).

export const BLOCK = 50;      // Abstand der Straßenmitten
export const ROAD = 12;       // Straßenbreite
export const HALF_BLOCKS = 4; // 8 x 8 Blöcke
const CITY_HALF = HALF_BLOCKS * BLOCK;
const CURB = 0.15;            // Höhe der Gehwege
const SIDEWALK = 3;
const LOT = BLOCK - ROAD;     // Seitenlänge eines Blocks
const GROUND_FLOOR = 4.5;     // Höhe der Ladenzeile
const FLOOR = 3;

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

function palmGeometry() {
  const H = 7;
  const curve = new THREE.QuadraticBezierCurve3(
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0, H * 0.55, 0),
    new THREE.Vector3(0.9, H, 0)
  );
  const TS = 12;
  const RS = 8;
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
    const g = new THREE.PlaneGeometry(1.4, len, 2, 10);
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

function bushyCrownGeometry() {
  const rand = TX.mulberry32(5);
  const parts = [];
  for (const [x, y, z, r] of [[0, 3.4, 0, 1.5], [0.9, 3.0, 0.3, 1.1], [-0.8, 3.1, -0.4, 1.15], [0.1, 4.2, 0.2, 1.05], [-0.2, 2.8, 0.9, 1.0]]) {
    const g = new THREE.IcosahedronGeometry(r, 2);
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
  const put = (key, material, geo) => {
    if (!buckets.has(key)) buckets.set(key, { material, geos: [] });
    buckets.get(key).geos.push(geo);
  };

  // ---------- Boden ----------
  const grassTex = TX.grassTexture(renderer);
  const roadSize = CITY_HALF * 2 + ROAD;
  // Wiese rund um die Stadt – mit Loch, damit unter dem Asphalt nichts durchflimmern kann
  const grassFar = grassTex.clone();
  grassFar.repeat.set(1 / 4, 1 / 4); // ShapeGeometry-UVs sind in Metern
  const outer = new THREE.Shape();
  outer.moveTo(-800, -800).lineTo(800, -800).lineTo(800, 800).lineTo(-800, 800).lineTo(-800, -800);
  const h = roadSize / 2 - 0.3;
  const hole = new THREE.Path();
  hole.moveTo(-h, -h).lineTo(-h, h).lineTo(h, h).lineTo(h, -h).lineTo(-h, -h);
  outer.holes.push(hole);
  const grass = new THREE.Mesh(
    new THREE.ShapeGeometry(outer),
    new THREE.MeshStandardMaterial({ map: grassFar, roughness: 1 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.02;
  grass.receiveShadow = true;
  scene.add(grass);

  const asphaltTex = TX.asphaltTexture(renderer);
  asphaltTex.repeat.set(roadSize / 8, roadSize / 8);
  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(roadSize, roadSize),
    // polygonOffset verhindert Z-Fighting mit dem Gras darunter bei flachem Blickwinkel
    new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.92, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  scene.add(asphalt);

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
  instancedFlat(dashes, dashMat);
  instancedFlat(stripes, markMat);
  dummy.scale.set(1, 1, 1);

  // ---------- Materialien ----------
  const facades = TX.facadeTextures(renderer);
  // emissiveMap = beleuchtete Fenster / Neonschilder, Stärke steuert der Tag-Nacht-Zyklus
  const facadeMats = facades.map((f) => new THREE.MeshStandardMaterial({
    map: f.map, roughnessMap: f.orm, metalnessMap: f.orm, roughness: 1, metalness: 1,
    emissive: 0xffffff, emissiveMap: f.emit, emissiveIntensity: 0,
  }));
  const shops = TX.storefrontTextures(renderer);
  const shopMats = shops.map((s) => new THREE.MeshStandardMaterial({
    map: s.map, roughnessMap: s.orm, metalnessMap: s.orm, roughness: 1, metalness: 1,
    emissive: 0xffffff, emissiveMap: s.emit, emissiveIntensity: 0,
  }));
  const nightLights = { windows: facadeMats, shops: shopMats };
  const roofMat = new THREE.MeshStandardMaterial({ map: TX.roofTexture(renderer), roughness: 0.95 });
  const propMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });

  const sidewalkTex = TX.sidewalkTexture(renderer);
  sidewalkTex.repeat.set(LOT / 3, LOT / 3);
  const sidewalkMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(LOT, CURB, LOT),
    new THREE.MeshStandardMaterial({ map: sidewalkTex, roughness: 0.95 }),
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

  const wallUV = (w, d, h) => (f, u, v) => [u * (f < 2 ? d : w) / 12, v * h / 12];

  /** Wände + Dach + Dachrand eines Quaders ab Höhe y0. */
  const addMass = (cx, cz, w, d, y0, h, facadeIdx, withShops) => {
    let wallStart = y0;
    if (withShops) {
      const s = (rand() * shops.length) | 0;
      put(`shop${s}`, shopMats[s], boxFaces(w, GROUND_FLOOR, d, [0, 1, 4, 5], (f, u, v) => [u * (f < 2 ? d : w) / 12, v]).translate(cx, y0, cz));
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
      for (let seg = 0; seg + 6 <= side.len; seg += 6) {
        if (rand() < 0.3) continue;
        const [px, pz] = side.at(seg + 2.16);
        const g = propBox(3.9, 0.08, 1.5, color);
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

  const addBuilding = (cx, cz, w, d, h) => {
    h = GROUND_FLOOR + Math.max(1, Math.round((h - GROUND_FLOOR) / FLOOR)) * FLOOR;
    if (h > 32 && rand() < 0.55) {
      // Turm auf Sockelbau
      const podiumH = GROUND_FLOOR + FLOOR * (1 + ((rand() * 2) | 0));
      const podFacade = chooseFacade(12);
      const podTop = addMass(cx, cz, w, d, CURB, podiumH, podFacade, true);
      colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, maxY: podTop, cam: true });
      const tw = w * (0.6 + rand() * 0.15);
      const td = d * (0.6 + rand() * 0.15);
      const top = addMass(cx, cz, tw, td, podTop, h - podiumH, chooseFacade(h), false);
      colliders.push({ minX: cx - tw / 2, maxX: cx + tw / 2, minZ: cz - td / 2, maxZ: cz + td / 2, maxY: top, cam: true });
      addRoofStuff(cx, cz, tw, td, top);
    } else {
      const top = addMass(cx, cz, w, d, CURB, h, chooseFacade(h), true);
      colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, maxY: top, cam: true });
      addRoofStuff(cx, cz, w, d, top);
    }
  };

  // ---------- Blöcke ----------
  const parkLawns = [];
  const treeSpots = [];
  const palmSpots = [];
  const lampSpots = [];
  let blockIndex = 0;

  for (let i = -HALF_BLOCKS; i < HALF_BLOCKS; i++) {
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
  scene.add(sidewalkMesh);

  // zusammengeführte Gebäude-Meshes
  for (const { material, geos } of buckets.values()) {
    const mesh = new THREE.Mesh(mergeGeometries(geos), material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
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
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x5e4630, roughness: 1 }), treeSpots.length);
  const crowns = new THREE.InstancedMesh(bushyCrownGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95 }), treeSpots.length);
  const leafColor = new THREE.Color();
  treeSpots.forEach(([x, z, s], i) => {
    dummy.position.set(x, CURB, z);
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);
    leafColor.setHSL(0.24 + rand() * 0.07, 0.42 + rand() * 0.15, 0.24 + rand() * 0.08);
    crowns.setColorAt(i, leafColor);
    const r = 0.3 * s;
    colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, maxY: 3, cam: false, camPush: true });
    // Krone: nur die Kamera wird herausgeschoben
    const cr = 1.2 * s;
    colliders.push({ minX: x - cr, maxX: x + cr, minZ: z - cr, maxZ: z + cr, minY: 2.4 * s, maxY: 4.6 * s, cam: false, camPush: true, solid: false });
  });

  // Palmen
  const palm = palmGeometry();
  const palmTrunks = new THREE.InstancedMesh(palm.trunk, new THREE.MeshStandardMaterial({ map: TX.palmBarkTexture(renderer), roughness: 0.95 }), palmSpots.length);
  const palmFronds = new THREE.InstancedMesh(palm.fronds, new THREE.MeshStandardMaterial({
    map: TX.frondTexture(renderer), alphaTest: 0.45, side: THREE.DoubleSide, roughness: 0.85,
  }), palmSpots.length);
  palmSpots.forEach(([x, z, s = 0.8 + rand() * 0.45], i) => {
    dummy.position.set(x, CURB, z);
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
      colliders.push({ minX: px - hr, maxX: px + hr, minZ: pz - hr, maxZ: pz + hr, minY: by - 1.0 * s, maxY: by + 0.4, cam: false, camPush: true, solid: false });
    }
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    palmTrunks.setMatrixAt(i, dummy.matrix);
    palmFronds.setMatrixAt(i, dummy.matrix);
    leafColor.setHSL(0, 0, 0.85 + rand() * 0.3);
    palmFronds.setColorAt(i, leafColor);
    colliders.push({ minX: x - 0.3, maxX: x + 0.3, minZ: z - 0.3, maxZ: z + 0.3, maxY: 1.5, cam: false, camPush: true });
  });
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  for (const m of [trunks, crowns, palmTrunks, palmFronds]) {
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
  }

  // Straßenlaternen
  const poleGeo = new THREE.CylinderGeometry(0.06, 0.1, 6, 8);
  poleGeo.translate(0, 3, 0);
  const armGeo = new THREE.BoxGeometry(0.08, 0.08, 1.4);
  armGeo.translate(0, 5.9, 0.65);
  const headGeo = new THREE.BoxGeometry(0.32, 0.12, 0.6);
  headGeo.translate(0, 5.85, 1.3);
  const lampGeo = mergeGeometries([poleGeo, armGeo, headGeo]);
  const poles = new THREE.InstancedMesh(lampGeo, new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.45, metalness: 0.7 }), lampSpots.length);
  lampSpots.forEach(([x, z], i) => {
    dummy.position.set(x, CURB, z);
    const lx = ((x % BLOCK) + BLOCK) % BLOCK;
    const lz = ((z % BLOCK) + BLOCK) % BLOCK;
    const dx = lx < BLOCK / 2 ? -1 : 1;
    const dz = lz < BLOCK / 2 ? -1 : 1;
    dummy.rotation.y = Math.atan2(dx, dz);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    colliders.push({ minX: x - 0.15, maxX: x + 0.15, minZ: z - 0.15, maxZ: z + 0.15, maxY: 6, cam: false, camPush: true });
  });
  dummy.rotation.set(0, 0, 0);
  poles.castShadow = true;
  scene.add(poles);

  // Leuchtende Lampenköpfe + Lichtkegel auf dem Boden (nur nachts sichtbar)
  const headMat = new THREE.MeshBasicMaterial({ color: 0x333333 });
  const lampHeads = new THREE.InstancedMesh(new THREE.BoxGeometry(0.26, 0.04, 0.5).translate(0, 5.78, 1.3), headMat, lampSpots.length);
  const poolMat = new THREE.MeshBasicMaterial({
    map: TX.glowTexture(), color: 0xffc98a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8,
  });
  const pools = new THREE.InstancedMesh(new THREE.PlaneGeometry(11, 11).rotateX(-Math.PI / 2), poolMat, lampSpots.length);
  lampSpots.forEach(([x, z], i) => {
    poles.getMatrixAt(i, dummy.matrix);
    lampHeads.setMatrixAt(i, dummy.matrix);
    // Bodenpunkt unter dem Lampenkopf
    dummy.position.set(0, 0, 1.3).applyMatrix4(dummy.matrix);
    dummy.position.y = 0.17;
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    pools.setMatrixAt(i, dummy.matrix);
  });
  pools.renderOrder = 2;
  pools.visible = false;
  scene.add(lampHeads, pools);
  nightLights.lampHeads = headMat;
  nightLights.pools = pools;

  // ---------- Abfragen ----------
  function groundHeightAt(x, z) {
    if (Math.abs(x) > CITY_HALF || Math.abs(z) > CITY_HALF) return 0;
    const lx = ((x % BLOCK) + BLOCK) % BLOCK;
    const lz = ((z % BLOCK) + BLOCK) % BLOCK;
    const inX = lx > ROAD / 2 && lx < BLOCK - ROAD / 2;
    const inZ = lz > ROAD / 2 && lz < BLOCK - ROAD / 2;
    return inX && inZ ? CURB : 0;
  }

  // Raster für schnelle Nachbarschaftsabfragen (Spieler, Passanten, Autos)
  const CELL = 10;
  const MARGIN = 3; // größter Abfrage-Radius
  const grid = new Map();
  const key = (i, j) => i * 100003 + j;
  for (const c of colliders) {
    if (c.minY === undefined) c.minY = 0;
    for (let i = Math.floor((c.minX - MARGIN) / CELL); i <= Math.floor((c.maxX + MARGIN) / CELL); i++) {
      for (let j = Math.floor((c.minZ - MARGIN) / CELL); j <= Math.floor((c.maxZ + MARGIN) / CELL); j++) {
        const k = key(i, j);
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(c);
      }
    }
  }
  const EMPTY = [];
  const nearby = (x, z) => grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL))) || EMPTY;

  function pushOutOfBox(c, pos, radius) {
    if (pos.x < c.minX - radius || pos.x > c.maxX + radius || pos.z < c.minZ - radius || pos.z > c.maxZ + radius) return false;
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

  /** Schiebt einen Kreis (Spieler, Passant, Auto-Teil) aus allen festen Hindernissen heraus. */
  function resolveCollisions(pos, radius) {
    let hit = false;
    for (let iter = 0; iter < 2; iter++) {
      for (const c of nearby(pos.x, pos.z)) {
        if (c.solid === false || pos.y >= c.maxY - 0.05) continue;
        if (pushOutOfBox(c, pos, radius)) hit = true;
      }
    }
    return hit;
  }

  /** Hält die Kamera (als kleine Kugel) aus Gebäuden, Stämmen und Baumkronen heraus. */
  function pushCamera(pos, radius) {
    for (let iter = 0; iter < 2; iter++) {
      for (const c of nearby(pos.x, pos.z)) {
        if (!(c.cam || c.camPush)) continue;
        if (pos.y > c.maxY + radius || pos.y < c.minY - radius) continue;
        pushOutOfBox(c, pos, radius);
      }
    }
  }

  /** Strahl gegen Gebäude-AABBs, gibt Abstand des ersten Treffers zurück (oder null). */
  function raycast(origin, dir, maxDist) {
    let best = null;
    for (const c of colliders) {
      if (!c.cam) continue;
      let tmin = 0;
      let tmax = maxDist;
      const axes = [
        [origin.x, dir.x, c.minX, c.maxX],
        [origin.y, dir.y, c.minY, c.maxY],
        [origin.z, dir.z, c.minZ, c.maxZ],
      ];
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
    return best;
  }

  return {
    colliders,
    groundHeightAt,
    resolveCollisions,
    pushCamera,
    raycast,
    nightLights,
    spawn: new THREE.Vector3(0, 0, 8),
  };
}
