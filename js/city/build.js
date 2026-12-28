import * as THREE from 'three';
import { alsBoden } from '../nebellicht.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BLOCKS, NET, CURB, SEA, RIVER_BED, RIVER_HW, RIVER_LINE, BOX, whatAt, bridgeAt, slabHeight, AT } from './plan.js';
import { Bag, buildGround, cityMaterials, measureJunctions } from './ground.js';
import { offset, resample } from './graph.js';
import { buildHouses } from './houses.js';
import { LaneNet } from './lanes.js';
import { buildWalks } from './walk.js';
import { facadeMaterial, bounceLight } from './facade.js';
import { harborMaterial } from './hafentex.js';
import { signMaterial } from './hafenteile.js';
import { roofTexture, roofTileTexture, canvasTexture } from '../textures.js';
import { wetSurface } from '../wet.js';

// Neue Stadt: setzt Boden, Häuser und besondere Orte aus dem Lageplan (plan.js) zusammen.

/** Bodenhöhe in der Stadt (null = außerhalb, dort gilt das Gelände). y = Höhe des Fragenden (Brücken). */
export function cityGround(H, x, z, y) {
  if (x < BOX.x0 || x > BOX.x1 || z < BOX.z0 || z > BOX.z1) return null;
  const w = whatAt(x, z);
  if (w === AT.OUT) return null;
  if (w === AT.ROAD) return H(x, z);
  if (w >= AT.BLOCK && BLOCKS[w - AT.BLOCK].slab) return slabHeight(H, x, z) + CURB;
  if (w >= AT.BLOCK || w === AT.WALK) return H(x, z) + CURB;
  if (w === AT.BRIDGE) {
    const b = bridgeAt(x, z);
    const deck = H(x, z) + (b.d > b.line.hw ? CURB : 0);
    if (y >= deck - 1.5) return deck;
  }
  return RIVER_BED;
}

export async function buildCity({ scene, renderer, put, mats, colliders, terrain, nightLights, roads, villas, weiter }) {
  const H = (x, z) => terrain.heightAt(x, z);
  measureJunctions();
  const lanes = new LaneNet(NET, roads);
  const walks = buildWalks();
  const M = cityMaterials(renderer, mats);
  const bag = new Bag(H);
  await buildGround({ bag, colliders, weiter });
  await weiter(0.44);
  const houseMats = houseMaterials(renderer, nightLights);
  await weiter(0.55);
  const houses = await buildHouses({ bag, colliders, H, put, mats: houseMats, beacons: nightLights.beacons, villas, weiter });
  await weiter(0.7);
  bag.flush(put, M);
  // Wasser: ein eigenes Netz für alles
  const wet = new Bag(H);
  const waterMat = waterMaterial();
  water(wet);
  const geos = [];
  wet.flush((x, z, k, m, g) => geos.push(g), {});
  const sea = new THREE.Mesh(mergeGeometries(geos), waterMat);
  sea.name = 'cWater';
  sea.receiveShadow = true;
  sea.matrixAutoUpdate = false;
  sea.renderOrder = 1;
  scene.add(sea);
  const guards = [houseMats.hF, houseMats.hH].map((m) => m.userData.guard);
  /** Gehweg, Platz oder Hof (nicht Fahrbahn, Fluss, Gelände)? */
  const walkable = (x, z) => { const w = whatAt(x, z); return w === 3 || w >= 10; };
  return { net: NET, blocks: BLOCKS, H, waterMat, houses, lanes, walks, walkable, guard: { check: () => guards.map((g) => g.check()).every(Boolean), repaint: () => guards.forEach((g) => g.repaint()) } };
}

function houseMaterials(renderer, nightLights) {
  const hafen = harborMaterial(renderer, nightLights.city);
  return {
    hH: hafen.teile,
    hDH: hafen.teile,
    hHN: hafen.teile, // Lichtmasten: nachts ohne Schatten
    hB: hafen.boden,
    ...schilder(renderer, nightLights),
    hX: new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: 0.2, roughness: 0.06, metalness: 0.3, depthWrite: false }),
    hF: facadeMaterial(renderer, nightLights.city),
    hR: wetSurface(new THREE.MeshStandardMaterial({ map: roofTexture(renderer), vertexColors: true, roughness: 0.95 }), { puddles: 0.5 }),
    hT: bounceLight(new THREE.MeshStandardMaterial({ map: roofTileTexture(renderer), vertexColors: true, roughness: 0.85 }), nightLights.city),
    hP: bounceLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), nightLights.city),
    hG: glow(nightLights),
    hW: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.1 }),
    hD: bounceLight(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }), nightLights.city),
  };
}

/** Aufschriften: einfache (hS) und beleuchtete Tafeln (hL) aus demselben Bogen */
function schilder(renderer, nightLights) {
  const hS = signMaterial(renderer, canvasTexture);
  const hL = hS.clone();
  Object.assign(hL, { emissive: new THREE.Color(0xfff0d8), emissiveMap: hS.map, emissiveIntensity: 0 });
  nightLights.windows.push(hL);
  return { hS, hL };
}

/** Fenster und Lampen, die nachts in ihrer eigenen Farbe leuchten */
function glow(nightLights) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, emissive: 0xffe2b0, emissiveIntensity: 0 });
  m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= 0.25 + vColor.rgb * 3.0;'); };
  m.customProgramCacheKey = () => 'cityGlow';
  nightLights.windows.push(m);
  return m;
}

/** Wasserflächen: Meer, Fluss, Parksee */
function water(bag) {
  const y = SEA;
  const rect = (x0, z0, x1, z1) => bag.quad('cWater', [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);
  for (let x = 560; x < 4400; x += x < 1000 ? 220 : 850) for (let z = -3400; z < 3400; z += 850) rect(x, z, x + (x < 1000 ? 220 : 850), z + 850);
  const SEE = [-165, -300, -20, -170];
  rect(...SEE);
  // Der Fluss endet genau am Rand von Meer und See: Zwei Wasserflächen übereinander sähe man als helle Streifen
  const halb = (Q, i, w, s) => { // Vieleck an einer Geraden schneiden (Achse i, Wert w, Seite s)
    const out = [];
    Q.forEach((p, k) => {
      const q = Q[(k + 1) % Q.length];
      const d = (p[i] - w) * s;
      const e = (q[i] - w) * s;
      if (d >= 0) out.push(p);
      if (d * e < 0) out.push(p.map((v, n) => v + (q[n] - v) * (d / (d - e))));
    });
    return out;
  };
  const flaeche = (Q) => { for (let i = 1; i + 1 < Q.length; i += 2) bag.quad('cWater', Q[0], Q[i], Q[i + 1], Q[Math.min(i + 2, Q.length - 1)]); };
  const P = resample(RIVER_LINE, 8);
  const A = offset(P, -RIVER_HW - 20);
  const B = offset(P, RIVER_HW + 20);
  for (let i = 0; i + 1 < P.length; i++) {
    const w = P[i][1] < -108 ? 1 : (RIVER_HW + 0.1) / (RIVER_HW + 20);
    const m = (a, p) => [p[0] + (a[0] - p[0]) * w, y, p[1] + (a[1] - p[1]) * w];
    let Q = halb([m(B[i], P[i]), m(B[i + 1], P[i + 1]), m(A[i + 1], P[i + 1]), m(A[i], P[i])], 0, 560, -1);
    for (const [k, v, s] of [[0, SEE[0], -1], [0, SEE[2], 1], [2, SEE[1], -1], [2, SEE[3], 1]]) {
      const aussen = halb(Q, k, v, s);
      if (aussen.length > 2) flaeche(aussen);
      Q = halb(Q, k, v, -s);
      if (Q.length < 3) break;
    }
  }
}

function waterMaterial() {
  const m = alsBoden(new THREE.MeshStandardMaterial({ color: 0x1f5c70, roughness: 0.12, metalness: 0.2, transparent: true, opacity: 0.93, side: THREE.DoubleSide }));
  const t = { value: 0 };
  m.userData.time = t;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uT = t;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(position, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWPos; uniform float uT;
        vec2 wv(vec2 p, vec2 d, float k, float s) { return d * cos(dot(p, d) * k + uT * s); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          vec2 p = vWPos.xz;
          float dist = length(vViewPosition);
          p += 1.6 * vec2(sin(p.y * 0.11 + uT * 0.3), sin(p.x * 0.13 - uT * 0.25));
          vec2 g = wv(p, vec2(0.86, 0.51), 0.42, 0.9) * 0.05 + wv(p, vec2(-0.4, 0.92), 0.71, 1.3) * 0.045
                 + wv(p, vec2(0.97, -0.24), 1.7, 2.1) * 0.05 * exp(-dist * 0.012) + wv(p, vec2(-0.7, -0.71), 2.9, 2.9) * 0.05 * exp(-dist * 0.03);
          g *= 0.35 + 0.65 * exp(-dist * 0.004);
          normal = normalize((viewMatrix * vec4(normalize(vec3(-g.x, 1.0, -g.y)), 0.0)).xyz);
        }`);
  };
  m.customProgramCacheKey = () => 'cityWater';
  return m;
}
