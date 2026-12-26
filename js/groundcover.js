// Bodenbewuchs (Grafik-Option „Gras & Pflanzen“): Grasbüschel, Blumen, Steine und Büsche
// nur im Umkreis der Kamera. Pro 16-m-Zelle wird einmal (immer gleich, aus der Position
// abgeleitet) ausgewürfelt, was dort wächst; gezeichnet wird je Art ein einziges InstancedMesh.
// Am Rand des Umkreises schrumpfen die Pflanzen weich weg (kein Aufploppen), Gras und Blumen
// wiegen sich leicht im Wind.

import * as THREE from 'three';
import { WIND } from './nature.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { hash } from './terrain.js';

const CELL = 16;
const GEN_BUDGET = 2.5; // ms pro Bild für neue Zellen

// ---------------------------------------------------------------- Formen

function paint(geo, top, bottom = top) {
  // Vertexfarbe nach Höhe: unten dunkler (Eigenschatten), oben heller
  const pos = geo.attributes.position;
  geo.computeBoundingBox();
  const y0 = geo.boundingBox.min.y;
  const y1 = geo.boundingBox.max.y || 1;
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    const t = Math.max(0, Math.min(1, (pos.getY(i) - y0) / (y1 - y0 || 1)));
    for (let k = 0; k < 3; k++) col[i * 3 + k] = bottom[k] + (top[k] - bottom[k]) * t;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/** Ein Halm: schmales Dreieck, Spitze etwas zur Seite geneigt. Normalen nach oben (wie der Boden beleuchtet). */
function blades(n, rand, { r = 0.45, h0 = 0.32, h1 = 0.62, w = 0.075 } = {}) {
  const pos = [];
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2;
    const d = Math.sqrt(rand()) * r;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = h0 + rand() * (h1 - h0);
    const ba = rand() * Math.PI; // Ausrichtung der Halmfläche
    const bx = Math.cos(ba) * w * 0.5;
    const bz = Math.sin(ba) * w * 0.5;
    const lean = 0.08 + rand() * 0.14;
    const tx = x + Math.cos(a) * lean;
    const tz = z + Math.sin(a) * lean;
    pos.push(x - bx, 0, z - bz, x + bx, 0, z + bz, tx, h, tz);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  const nor = new Float32Array(pos.length);
  for (let i = 1; i < nor.length; i += 3) nor[i] = 1;
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return geo;
}

function grassGeometry(rand) {
  // Spitzen heller und etwas gelblicher als der Boden, unten dunkel – so heben sich die Büschel ab
  return paint(blades(14, rand, { r: 0.55, h0: 0.34, h1: 0.72, w: 0.09 }), [1.22, 1.24, 0.92], [0.5, 0.55, 0.42]);
}

function flowerGeometry(rand) {
  const stems = paint(blades(4, rand, { r: 0.18, h0: 0.22, h1: 0.36, w: 0.04 }), [0.22, 0.42, 0.12], [0.14, 0.26, 0.08]);
  const heads = [];
  const p = stems.attributes.position;
  // Blüte auf jeder Halmspitze
  for (let i = 2; i < p.count; i += 3) {
    const g = new THREE.OctahedronGeometry(0.075, 0);
    g.scale(1, 0.6, 1);
    g.translate(p.getX(i), p.getY(i) + 0.01, p.getZ(i));
    g.deleteAttribute('uv');
    heads.push(paint(g, [1, 1, 1], [0.85, 0.85, 0.85]));
  }
  stems.deleteAttribute('uv');
  return mergeGeometries([stems, ...heads]);
}

function rockGeometry(rand, snowy = false) {
  const g = new THREE.DodecahedronGeometry(0.34, 0);
  const p = g.attributes.position;
  // unregelmäßig: Ecken leicht verschieben (gleiche Ecken gleich, sonst entstehen Risse)
  const off = new Map();
  for (let i = 0; i < p.count; i++) {
    const k = `${p.getX(i).toFixed(3)},${p.getY(i).toFixed(3)},${p.getZ(i).toFixed(3)}`;
    if (!off.has(k)) off.set(k, 0.8 + rand() * 0.4);
    const f = off.get(k);
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.55, p.getZ(i) * f);
  }
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  g.translate(0, 0.06, 0);
  if (!snowy) return paint(g, [0.78, 0.76, 0.73], [0.5, 0.48, 0.46]);
  // Schneehaube: was nach oben zeigt, ist weiß
  const n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const w = Math.max(0, Math.min(1, (n.getY(i) - 0.35) / 0.3));
    const v = 0.42 + (1.25 - 0.42) * w;
    col[i * 3] = v; col[i * 3 + 1] = v; col[i * 3 + 2] = v + 0.04 * w;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}

function bushGeometry(rand) {
  const parts = [];
  for (let i = 0; i < 4; i++) {
    const r = 0.38 + rand() * 0.22;
    const g = new THREE.IcosahedronGeometry(r, 1);
    g.translate((rand() - 0.5) * 0.7, r * 0.75 + rand() * 0.15, (rand() - 0.5) * 0.7);
    g.deleteAttribute('uv');
    parts.push(g);
  }
  const g = mergeGeometries(parts);
  return paint(g, [0.95, 1.05, 0.8], [0.4, 0.45, 0.33]);
}

// ---------------------------------------------------------------- Shader-Zusatz

/** Ausblenden am Rand (Größe → 0) und Wind. Gemeinsame Uniforms für alle Arten. */
function patchMaterial(mat, shared, sway) {
  const uSway = { value: sway };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uGcCam = shared.uGcCam;
    sh.uniforms.uGcR = shared.uGcR;
    sh.uniforms.uGcTime = shared.uGcTime;
    sh.uniforms.uGcSway = uSway;
    sh.uniforms.uWind = WIND.u.uWind;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uGcCam;\nuniform float uGcR;\nuniform float uGcTime;\nuniform float uGcSway;\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec3 gp = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
          float gd = distance(gp.xz, uGcCam.xz);
          transformed *= 1.0 - smoothstep(uGcR * 0.7, uGcR, gd);
          float ph = uGcTime * 1.9 + gp.x * 0.31 + gp.z * 0.23;
          float gust = (0.55 + uWind) * (0.6 + 0.4 * sin(uGcTime * 0.47 + gp.x * 0.021 - gp.z * 0.017));
          transformed.x += sin(ph) * uGcSway * gust * transformed.y;
          transformed.z += cos(ph * 0.8) * uGcSway * 0.6 * gust * transformed.y;
        }`
      );
    // Halme sind beidseitig: Rückseiten nicht abdunkeln (Normale zeigt immer nach oben wie der Boden)
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize( vNormal );');
  };
  mat.customProgramCacheKey = () => 'groundcover';
  return mat;
}

// ---------------------------------------------------------------- Bodenbewuchs

export class GroundCover {
  /**
   * @param o.heightAt   (x, z) → Höhe der dargestellten Geländeoberfläche
   * @param o.sample     (x, z, out) → schreibt in out: kind ('meadow' | 'forest' | 'rock' | 'snow' | 'lawn' | null), y, color (THREE.Color), dry, flowers
   */
  constructor(scene, { heightAt, sample }) {
    this.scene = scene;
    this.heightAt = heightAt;
    this.sample = sample;
    this.radius = 0;
    this.cells = new Map();
    this.camCell = null;
    this.dirty = false;
    this.uniforms = { uGcCam: { value: new THREE.Vector3() }, uGcR: { value: 1 }, uGcTime: { value: 0 } };
    const rand = mulberry(4242);
    // Arten: Geometrie, Platz (Instanzen), Wind, wirft Schatten
    const mk = (geo, cap, sway, side = THREE.FrontSide) => {
      const mat = patchMaterial(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side }), this.uniforms, sway);
      const m = new THREE.InstancedMesh(geo, mat, cap);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.setColorAt(0, new THREE.Color(1, 1, 1)); // Instanzfarbe von Anfang an (kein Neukompilieren)
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      m.count = 0;
      m.userData.outdoor = true;
      m.frustumCulled = false; // liegt ohnehin rund um die Kamera
      m.receiveShadow = true;
      m.visible = false;
      return { m, cap };
    };
    this.kinds = {
      grass: mk(grassGeometry(rand), 10000, 0.09, THREE.DoubleSide),
      flower: mk(flowerGeometry(rand), 2500, 0.12, THREE.DoubleSide),
      rock: mk(rockGeometry(rand), 1500, 0),
      srock: mk(rockGeometry(rand, true), 600, 0),
      bush: mk(bushGeometry(rand), 900, 0.025),
    };
    this.offsets = [];
    this.genTime = 0;
  }

  /** Umkreis in Metern (0 = aus). */
  setRadius(r) {
    if (r === this.radius) return;
    const on = r > 0;
    this.radius = r;
    this.uniforms.uGcR.value = Math.max(1, r);
    for (const k of Object.values(this.kinds)) {
      if (on && !k.m.parent) this.scene.add(k.m);
      else if (!on && k.m.parent) this.scene.remove(k.m);
    }
    if (!on) this.cells.clear();
    // Zellen im Umkreis, die nächsten zuerst
    const n = Math.ceil(r / CELL) + 1;
    this.offsets = [];
    for (let j = -n; j <= n; j++) {
      for (let i = -n; i <= n; i++) {
        const d = Math.max(0, Math.hypot(i, j) - 0.75) * CELL;
        if (d <= r) this.offsets.push([i, j, d]);
      }
    }
    this.offsets.sort((a, b) => a[2] - b[2]);
    this.camCell = null;
  }

  update(dt, cam) {
    if (!this.radius) return;
    this.uniforms.uGcTime.value += dt * (0.75 + 0.7 * WIND.level);
    this.uniforms.uGcCam.value.copy(cam);
    // hoch in der Luft (Flugzeug) sieht man davon nichts
    const above = cam.y - this.heightAt(cam.x, cam.z);
    const show = above < 70;
    // auch ohne Instanzen sichtbar lassen: so werden die Shader gleich beim Einschalten übersetzt
    for (const k of Object.values(this.kinds)) k.m.visible = show;
    if (!show) return;
    const ci = Math.floor(cam.x / CELL);
    const cj = Math.floor(cam.z / CELL);
    const key = ci * 4096 + cj;
    if (key !== this.camCell) {
      this.camCell = key;
      this.ci = ci;
      this.cj = cj;
      this.dirty = true;
      this.evict();
    }
    // fehlende Zellen nachrechnen (zeitlich begrenzt, die nächsten zuerst)
    const t0 = performance.now();
    let made = 0;
    for (const [i, j] of this.offsets) {
      const k = (this.ci + i) * 4096 + (this.cj + j);
      if (this.cells.has(k)) continue;
      if (made > 0 && performance.now() - t0 > GEN_BUDGET) break;
      this.cells.set(k, this.generate(this.ci + i, this.cj + j));
      made++;
    }
    this.genTime = performance.now() - t0;
    if (made) this.dirty = true;
    if (this.dirty) this.fill();
  }

  /** Weit entfernte Zellen vergessen (Speicher). */
  evict() {
    const lim = (this.radius * 2) / CELL + 2;
    if (this.cells.size < this.offsets.length * 3) return;
    for (const k of this.cells.keys()) {
      const i = Math.round(k / 4096);
      const j = k - i * 4096;
      if (Math.abs(i - this.ci) > lim || Math.abs(j - this.cj) > lim) this.cells.delete(k);
    }
  }

  /** Instanzen aller Zellen im Umkreis in die Meshes schreiben. */
  fill() {
    this.dirty = false;
    const n = {};
    for (const name in this.kinds) n[name] = 0;
    for (const [i, j] of this.offsets) {
      const c = this.cells.get((this.ci + i) * 4096 + (this.cj + j));
      if (!c) continue;
      for (const name in c) {
        const K = this.kinds[name];
        const src = c[name];
        const cnt = Math.min(src.n, K.cap - n[name]);
        if (cnt <= 0) continue;
        K.m.instanceMatrix.array.set(src.mat.subarray(0, cnt * 16), n[name] * 16);
        K.m.instanceColor.array.set(src.col.subarray(0, cnt * 3), n[name] * 3);
        n[name] += cnt;
      }
    }
    for (const name in this.kinds) {
      const m = this.kinds[name].m;
      m.count = n[name];
      m.instanceMatrix.clearUpdateRanges?.();
      m.instanceMatrix.addUpdateRange?.(0, n[name] * 16);
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.clearUpdateRanges?.();
      m.instanceColor.addUpdateRange?.(0, n[name] * 3);
      m.instanceColor.needsUpdate = true;
    }
  }

  /** Was in Zelle (ci, cj) wächst – immer gleich für dieselbe Zelle. */
  generate(ci, cj) {
    const rand = mulberry(Math.floor(hash(ci * 7 + 13, cj * 11 - 5) * 4294967296));
    const out = {};
    const push = (name, x, y, z, s, sy, col) => {
      let b = out[name];
      if (!b) b = out[name] = { n: 0, mat: new Float32Array(64 * 16), col: new Float32Array(64 * 3) };
      if (b.n * 16 >= b.mat.length) {
        const m2 = new Float32Array(b.mat.length * 2); m2.set(b.mat); b.mat = m2;
        const c2 = new Float32Array(b.col.length * 2); c2.set(b.col); b.col = c2;
      }
      const a = rand() * Math.PI * 2;
      const c = Math.cos(a) * s;
      const sn = Math.sin(a) * s;
      const o = b.n * 16;
      const M = b.mat;
      M[o] = c; M[o + 1] = 0; M[o + 2] = -sn; M[o + 3] = 0;
      M[o + 4] = 0; M[o + 5] = sy; M[o + 6] = 0; M[o + 7] = 0;
      M[o + 8] = sn; M[o + 9] = 0; M[o + 10] = c; M[o + 11] = 0;
      M[o + 12] = x; M[o + 13] = y; M[o + 14] = z; M[o + 15] = 1;
      b.col[b.n * 3] = col.r; b.col[b.n * 3 + 1] = col.g; b.col[b.n * 3 + 2] = col.b;
      b.n++;
    };
    const S = this.sampleOut || (this.sampleOut = { kind: null, y: 0, color: new THREE.Color(), dry: 0, flowers: 0, forest: 0 });
    const col = new THREE.Color();
    const x0 = ci * CELL;
    const z0 = cj * CELL;
    // Grasbüschel: dichtes Raster mit Zufallsversatz (≈ 1 pro 3 m²)
    const G = 9;
    const step = CELL / G;
    for (let gj = 0; gj < G; gj++) {
      for (let gi = 0; gi < G; gi++) {
        const x = x0 + (gi + rand()) * step;
        const z = z0 + (gj + rand()) * step;
        this.sample(x, z, S);
        const r = rand();
        if (!S.kind) continue;
        if (S.kind === 'snow') {
          if (r < 0.02) push('srock', x, S.y - 0.05, z, 0.7 + rand() * 1.4, 0.7 + rand() * 0.6, col.copy(SNOW_ROCK).multiplyScalar(0.9 + rand() * 0.2));
          continue;
        }
        if (S.kind === 'rock') {
          if (r < 0.16) push('rock', x, S.y, z, 0.5 + rand() * 1.3, 0.7 + rand() * 0.7, col.copy(S.color).multiplyScalar(0.85 + rand() * 0.3));
          else if (r < 0.4) push('grass', x, S.y, z, 0.6 + rand() * 0.4, 0.6 + rand() * 0.3, col.copy(S.color).lerp(GREEN_DRY, 0.6).multiplyScalar(0.75 + rand() * 0.2));
          continue;
        }
        // Wiese, Wald, Rasen
        const forest = S.kind === 'forest';
        if (forest && r < 0.35) continue; // im Wald lichter
        const tall = 0.85 + S.dry * 0.35 + rand() * 0.4;
        col.copy(S.color).multiplyScalar(0.82 + rand() * 0.3);
        col.r *= 0.95 + rand() * 0.12;
        push('grass', x, S.y, z, 0.8 + rand() * 0.5, tall, col);
        // Blumen in Flecken (nicht im Wald)
        if (!forest && S.flowers > 0 && rand() < S.flowers * 0.55) {
          const fx = x + (rand() - 0.5) * 0.8;
          const fz = z + (rand() - 0.5) * 0.8;
          push('flower', fx, this.heightAt(fx, fz), fz, 0.8 + rand() * 0.5, 0.8 + rand() * 0.4, FLOWERS[Math.floor(rand() * FLOWERS.length)]);
        }
        if (rand() < (forest ? 0.035 : S.kind === 'lawn' ? 0 : 0.006)) {
          push('bush', x, S.y - 0.05, z, 0.7 + rand() * 0.7, 0.75 + rand() * 0.5, col.copy(S.color).multiplyScalar(0.62 + rand() * 0.2));
        }
        if (S.kind !== 'lawn' && rand() < 0.012) push('rock', x, S.y, z, 0.35 + rand() * 0.5, 0.6 + rand() * 0.6, col.copy(ROCK).multiplyScalar(0.8 + rand() * 0.35));
      }
    }
    return out;
  }
}

const GREEN_DRY = new THREE.Color('#9a9658');
const ROCK = new THREE.Color('#8e857a');
const SNOW_ROCK = new THREE.Color('#8a8790');
const FLOWERS = ['#f4f1e8', '#ffd84a', '#f6f2d0', '#c48ee8', '#ff7a8a', '#7fb0ff', '#ffb347'].map((h) => new THREE.Color(h));

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
