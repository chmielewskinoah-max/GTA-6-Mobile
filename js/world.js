import * as THREE from 'three';

// Flache Stadt: Straßenraster mit Blöcken (Gebäude oder Parks).

export const BLOCK = 50;      // Abstand der Straßenmitten
export const ROAD = 12;       // Straßenbreite
const HALF_BLOCKS = 4;        // 8 x 8 Blöcke
const CITY_HALF = HALF_BLOCKS * BLOCK;
const CURB = 0.15;            // Höhe der Gehwege
const SIDEWALK = 3;
const LOT = BLOCK - ROAD;     // Seitenlänge eines Blocks

function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeWindowTexture(renderer) {
  const size = 256;
  const cell = size / 4;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const rand = mulberry32(7);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, size, size);
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 4; col++) {
      const x = col * cell;
      const y = row * cell;
      g.fillStyle = '#d9d9d9';
      g.fillRect(x, y + cell - 6, cell, 6);
      const grad = g.createLinearGradient(x + 10, y + 10, x + 54, y + 52);
      if (rand() < 0.15) {
        grad.addColorStop(0, '#fff1c4');
        grad.addColorStop(1, '#f1c46a');
      } else {
        const l = 0.8 + rand() * 0.4;
        grad.addColorStop(0, `rgb(${40 * l},${62 * l},${88 * l})`);
        grad.addColorStop(1, `rgb(${100 * l},${135 * l},${165 * l})`);
      }
      g.fillStyle = grad;
      g.fillRect(x + 10, y + 12, cell - 20, cell - 26);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      g.fillRect(x + cell / 2 - 1, y + 12, 2, cell - 26);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return tex;
}

/** Box mit Fenster-UVs in Weltmaßstab (Textur = 12 m x 12 m), Ursprung unten. */
function buildingGeometry(w, h, d) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const uv = geo.attributes.uv;
  const T = 12;
  // Reihenfolge der Flächen: +x, -x, +y, -y, +z, -z (je 4 Vertices)
  for (let face = 0; face < 6; face++) {
    if (face === 2 || face === 3) continue;
    const su = (face < 2 ? d : w) / T;
    const sv = h / T;
    for (let i = 0; i < 4; i++) {
      const idx = face * 4 + i;
      uv.setXY(idx, uv.getX(idx) * su, uv.getY(idx) * sv);
    }
  }
  geo.translate(0, h / 2, 0);
  return geo;
}

export function buildWorld(scene, renderer) {
  const rand = mulberry32(1337);
  const colliders = [];
  const dummy = new THREE.Object3D();

  // ---------- Boden ----------
  const grass = new THREE.Mesh(
    new THREE.PlaneGeometry(1600, 1600),
    new THREE.MeshStandardMaterial({ color: 0x6f9a4a, roughness: 1 })
  );
  grass.rotation.x = -Math.PI / 2;
  grass.position.y = -0.05;
  grass.receiveShadow = true;
  scene.add(grass);

  const asphalt = new THREE.Mesh(
    new THREE.PlaneGeometry(CITY_HALF * 2 + ROAD, CITY_HALF * 2 + ROAD),
    // polygonOffset verhindert Z-Fighting mit dem Gras darunter bei flachem Blickwinkel
    new THREE.MeshStandardMaterial({ color: 0x3b3e44, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  );
  asphalt.rotation.x = -Math.PI / 2;
  asphalt.receiveShadow = true;
  scene.add(asphalt);

  // ---------- Straßenmarkierungen ----------
  const markOpts = { roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  const markMat = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, ...markOpts });
  const dashMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, ...markOpts });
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
      dashes.push([c, along, 0.18, 3, false]);  // Straße entlang Z
      dashes.push([along, c, 3, 0.18, true]);   // Straße entlang X
    }
  }
  // Zebrastreifen an jeder Kreuzung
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
  const dashMesh = new THREE.InstancedMesh(stripeGeo, dashMat, dashes.length);
  dashes.forEach(([x, z, sx, sz], i) => {
    dummy.position.set(x, 0.012, z);
    dummy.scale.set(sx, 1, sz);
    dummy.updateMatrix();
    dashMesh.setMatrixAt(i, dummy.matrix);
  });
  dashMesh.receiveShadow = true;
  scene.add(dashMesh);

  const stripeMesh = new THREE.InstancedMesh(stripeGeo, markMat, stripes.length);
  stripes.forEach(([x, z, sx, sz], i) => {
    dummy.position.set(x, 0.012, z);
    dummy.scale.set(sx, 1, sz);
    dummy.updateMatrix();
    stripeMesh.setMatrixAt(i, dummy.matrix);
  });
  stripeMesh.receiveShadow = true;
  scene.add(stripeMesh);
  dummy.scale.set(1, 1, 1);

  // ---------- Blöcke ----------
  const windowTex = makeWindowTexture(renderer);
  const wallColors = [0xe8dcc8, 0xc9d3dc, 0xd9b9a0, 0xb8c4b0, 0xf0e6d8, 0xa9b4c2, 0xd4a593, 0xe2e2e2, 0xf2c6b4, 0x9fb7c9];
  const wallMats = wallColors.map((color) => new THREE.MeshStandardMaterial({ color, map: windowTex, roughness: 0.8 }));
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x5b5f66, roughness: 0.95 });
  const detailMat = new THREE.MeshStandardMaterial({ color: 0x8a8e94, roughness: 0.7, metalness: 0.2 });

  const sidewalkMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(LOT, CURB, LOT),
    new THREE.MeshStandardMaterial({ color: 0xa7a59f, roughness: 0.95 }),
    (HALF_BLOCKS * 2) ** 2
  );
  sidewalkMesh.receiveShadow = true;

  const parkLawns = [];
  const treeSpots = [];
  const lampSpots = [];
  let blockIndex = 0;

  const addBuilding = (cx, cz, w, d, h) => {
    const mat = wallMats[Math.floor(rand() * wallMats.length)];
    const mesh = new THREE.Mesh(buildingGeometry(w, h, d), [mat, mat, roofMat, roofMat, mat, mat]);
    mesh.position.set(cx, CURB, cz);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    colliders.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2, maxY: CURB + h, cam: true });

    // Dachaufbau
    if (h > 14 && rand() < 0.6) {
      const bw = Math.min(w, d) * (0.2 + rand() * 0.25);
      const bh = 1.5 + rand() * 3;
      const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bw), detailMat);
      box.position.set(cx + (rand() - 0.5) * (w - bw) * 0.6, CURB + h + bh / 2, cz + (rand() - 0.5) * (d - bw) * 0.6);
      box.castShadow = true;
      scene.add(box);
    }
  };

  for (let i = -HALF_BLOCKS; i < HALF_BLOCKS; i++) {
    for (let j = -HALF_BLOCKS; j < HALF_BLOCKS; j++) {
      const bx = (i + 0.5) * BLOCK;
      const bz = (j + 0.5) * BLOCK;
      dummy.position.set(bx, CURB / 2, bz);
      dummy.updateMatrix();
      sidewalkMesh.setMatrixAt(blockIndex++, dummy.matrix);

      // Laternen an den Ecken des Gehwegs
      const e = LOT / 2 - 0.8;
      lampSpots.push([bx - e, bz - e], [bx + e, bz - e], [bx - e, bz + e], [bx + e, bz + e]);

      const inner = LOT - SIDEWALK * 2;
      const roll = rand();
      const nearSpawn = Math.abs(i + 0.5) < 1 && Math.abs(j + 0.5) < 1;

      if (roll < 0.2 && !nearSpawn) {
        // Park
        parkLawns.push([bx, bz, inner]);
        const count = 8 + Math.floor(rand() * 8);
        for (let t = 0; t < count; t++) {
          treeSpots.push([bx + (rand() - 0.5) * (inner - 4), bz + (rand() - 0.5) * (inner - 4), 0.8 + rand() * 0.6]);
        }
      } else if (roll < 0.38) {
        // ein großer Turm
        const w = inner * (0.75 + rand() * 0.2);
        const d = inner * (0.75 + rand() * 0.2);
        addBuilding(bx, bz, w, d, 35 + rand() * 55);
      } else {
        // 2x2 Grundstücke
        const q = inner / 2;
        for (const ox of [-1, 1]) {
          for (const oz of [-1, 1]) {
            const r = rand();
            if (r < 0.12) {
              treeSpots.push([bx + ox * q / 2, bz + oz * q / 2, 0.9 + rand() * 0.4]);
              continue;
            }
            const w = q * (0.7 + rand() * 0.25);
            const d = q * (0.7 + rand() * 0.25);
            const h = r < 0.35 ? 5 + rand() * 6 : 9 + rand() * 26;
            // zur Straße hin ausrichten
            const cx = bx + ox * (q - w / 2 - 0.5);
            const cz = bz + oz * (q - d / 2 - 0.5);
            addBuilding(cx, cz, w, d, h);
          }
        }
      }
    }
  }
  scene.add(sidewalkMesh);

  // Rasenflächen
  if (parkLawns.length) {
    const lawn = new THREE.InstancedMesh(
      new THREE.BoxGeometry(1, 0.02, 1),
      new THREE.MeshStandardMaterial({ color: 0x5f9a3e, roughness: 1 }),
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

  // Bäume (instanziert)
  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.24, 2.2, 7);
  trunkGeo.translate(0, 1.1, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1.7, 0);
  crownGeo.translate(0, 3.3, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x6b4a2f, roughness: 1 }), treeSpots.length);
  const crowns = new THREE.InstancedMesh(crownGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, flatShading: true }), treeSpots.length);
  const leafColor = new THREE.Color();
  treeSpots.forEach(([x, z, s], i) => {
    dummy.position.set(x, CURB, z);
    dummy.rotation.y = rand() * Math.PI * 2;
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    crowns.setMatrixAt(i, dummy.matrix);
    leafColor.setHSL(0.25 + rand() * 0.08, 0.45 + rand() * 0.15, 0.3 + rand() * 0.1);
    crowns.setColorAt(i, leafColor);
    const r = 0.3 * s;
    colliders.push({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r, maxY: 3, cam: false });
  });
  dummy.rotation.set(0, 0, 0);
  dummy.scale.set(1, 1, 1);
  trunks.castShadow = crowns.castShadow = true;
  trunks.receiveShadow = crowns.receiveShadow = true;
  scene.add(trunks, crowns);

  // Straßenlaternen (instanziert)
  const poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5.5, 6);
  poleGeo.translate(0, 2.75, 0);
  const headGeo = new THREE.BoxGeometry(0.35, 0.18, 1.3);
  headGeo.translate(0, 5.45, 0.5);
  const poles = new THREE.InstancedMesh(poleGeo, new THREE.MeshStandardMaterial({ color: 0x2d3036, roughness: 0.6, metalness: 0.4 }), lampSpots.length);
  const heads = new THREE.InstancedMesh(headGeo, new THREE.MeshStandardMaterial({ color: 0x2d3036, emissive: 0xfff2c0, emissiveIntensity: 0.15 }), lampSpots.length);
  lampSpots.forEach(([x, z], i) => {
    dummy.position.set(x, CURB, z);
    // Lampenkopf zeigt Richtung nächster Straße
    const lx = ((x % BLOCK) + BLOCK) % BLOCK;
    const lz = ((z % BLOCK) + BLOCK) % BLOCK;
    const dx = lx < BLOCK / 2 ? -1 : 1;
    const dz = lz < BLOCK / 2 ? -1 : 1;
    dummy.rotation.y = Math.atan2(dx, dz);
    dummy.updateMatrix();
    poles.setMatrixAt(i, dummy.matrix);
    heads.setMatrixAt(i, dummy.matrix);
    colliders.push({ minX: x - 0.15, maxX: x + 0.15, minZ: z - 0.15, maxZ: z + 0.15, maxY: 6, cam: false });
  });
  dummy.rotation.set(0, 0, 0);
  poles.castShadow = heads.castShadow = true;
  scene.add(poles, heads);

  // ---------- Abfragen ----------
  function groundHeightAt(x, z) {
    if (Math.abs(x) > CITY_HALF || Math.abs(z) > CITY_HALF) return 0;
    const lx = ((x % BLOCK) + BLOCK) % BLOCK;
    const lz = ((z % BLOCK) + BLOCK) % BLOCK;
    const inX = lx > ROAD / 2 && lx < BLOCK - ROAD / 2;
    const inZ = lz > ROAD / 2 && lz < BLOCK - ROAD / 2;
    return inX && inZ ? CURB : 0;
  }

  /** Schiebt einen Kreis (Spieler) aus allen Hindernissen heraus. */
  function resolveCollisions(pos, radius) {
    for (let iter = 0; iter < 2; iter++) {
      for (const c of colliders) {
        if (pos.y >= c.maxY - 0.05) continue;
        if (pos.x < c.minX - radius || pos.x > c.maxX + radius || pos.z < c.minZ - radius || pos.z > c.maxZ + radius) continue;
        const nx = Math.max(c.minX, Math.min(pos.x, c.maxX));
        const nz = Math.max(c.minZ, Math.min(pos.z, c.maxZ));
        const dx = pos.x - nx;
        const dz = pos.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 > 1e-9) {
          if (d2 < radius * radius) {
            const d = Math.sqrt(d2);
            pos.x = nx + (dx / d) * radius;
            pos.z = nz + (dz / d) * radius;
          }
        } else {
          // Mittelpunkt steckt im Hindernis: entlang kürzester Achse raus
          const pushes = [
            [c.minX - radius - pos.x, 0],
            [c.maxX + radius - pos.x, 0],
            [0, c.minZ - radius - pos.z],
            [0, c.maxZ + radius - pos.z],
          ];
          pushes.sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
          pos.x += pushes[0][0];
          pos.z += pushes[0][1];
        }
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
        [origin.y, dir.y, 0, c.maxY],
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
    raycast,
    spawn: new THREE.Vector3(0, 0, 8),
  };
}
