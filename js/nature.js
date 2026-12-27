import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inTown } from './city/where.js';

// Wind, Vögel, Fahnen, Kaminrauch und Atemwolken.
//
// Fast alles bewegt sich im Shader (Grafikkarte): Bäume und Palmen wiegen sich, Fahnen wehen, Rauch
// steigt auf, Schwärme kreisen. Die CPU setzt je Bild nur ein paar Zahlen. Einzig die Tauben am
// Boden (höchstens acht) werden hier gerechnet.

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

/** Gemeinsamer Wind: level = Stärke (0,3 ruhig … 1,6 Sturm), gust = Böe 0..1; storm setzt weather.js. */
export const WIND = {
  level: 0.35,
  gust: 0.5,
  storm: 0,
  u: { uWindT: { value: 0 }, uWind: { value: 0.35 }, uWindDir: { value: new THREE.Vector2(0.94, 0.34) } },
};

// ---------------------------------------------------------------- Bäume wiegen sich

/**
 * Instanzen im Wind biegen: height = Höhe, ab der voll gebogen wird, amp = Ausschlag dort (m),
 * flutter = Zittern der Blätter; center = [x, y, z]: Wedel flattern um diesen Punkt (Palmen).
 */
export function sway(mat, { height, amp, flutter = 0.03, center = null }) {
  const own = { uSway: { value: new THREE.Vector3(1 / height, amp, flutter) }, uSwayC: { value: new THREE.Vector3(...(center || [0, 0, 0])) } };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, WIND.u, own);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uWindT;\nuniform float uWind;\nuniform vec2 uWindDir;\nuniform vec3 uSway;\nuniform vec3 uSwayC;')
      .replace('#include <begin_vertex>', /* glsl */`#include <begin_vertex>
      {
        vec3 wp = instanceMatrix[3].xyz;
        float wk = transformed.y * uSway.x;
        wk = wk * wk * uSway.y * uWind;
        float wph = uWindT * 1.35 + wp.x * 0.13 + wp.z * 0.17;
        float wb = sin(wph) * 0.6 + sin(wph * 0.43 + wp.z) * 0.4 + 0.55 * uWind;
        vec3 wd = vec3(uWindDir.x * wb, 0.0, uWindDir.y * wb) + vec3(-uWindDir.y, 0.0, uWindDir.x) * sin(wph * 0.71 + 1.3) * 0.35;
        // Windrichtung in die gedrehte Lage der Instanz umrechnen
        wd = vec3(dot(instanceMatrix[0].xyz, wd), 0.0, dot(instanceMatrix[2].xyz, wd)) / max(1e-4, length(instanceMatrix[0].xyz));
        vec3 wo = transformed - uSwayC;
        float fl = uSway.z * uWind * sin(uWindT * 5.2 + dot(wo, vec3(1.7, 2.3, 1.9)) + wph);
        transformed += wd * wk;
        ${center ? 'float wr = length(wo.xz); transformed.y += fl * wr * wr; transformed.xz += wo.zx * vec2(1.0, -1.0) * fl * 0.35;' : 'transformed += fl * wk / max(0.02, uSway.y * uWind) * vec3(0.8, 0.5, 0.8);'}
      }`);
  };
  mat.customProgramCacheKey = () => (center ? 'swayC' : 'sway');
  return mat;
}

// ---------------------------------------------------------------- Vogel-Modell

/** Vogel, Blick nach +z, Spannweite 2 (Flügel flach); aWing: 0 = Körper, sonst Abstand vom Rumpf (mit Vorzeichen). */
export const TAUBE = { rumpf: '#8f97a2', sitz: '#aab2bd', kopf: '#6f7989', hals: '#5f9a8c', schnabel: '#d8a24a', schwanz: '#4b525d', flug: '#9aa2ac', an: '#c6ccd4', bein: '#c4604f' };
export function birdGeometry(perched = false, F = TAUBE) {
  const parts = [];
  const add = (g, hex, wing = null) => {
    const n = g.index ? g.toNonIndexed() : g;
    n.deleteAttribute('uv');
    const c = new THREE.Color(hex);
    const p = n.attributes.position;
    const col = new Float32Array(p.count * 3);
    const w = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) {
      // Unterseite etwas heller, Rücken dunkler
      const k = 1;
      col.set([c.r * k, c.g * k, c.b * k], i * 3);
      if (wing) w[i] = p.getX(i);
    }
    n.setAttribute('color', new THREE.BufferAttribute(col, 3));
    n.setAttribute('aWing', new THREE.BufferAttribute(w, 1));
    n.computeVertexNormals();
    parts.push(n);
  };
  const body = new THREE.SphereGeometry(0.2, 7, 5).scale(0.8, 0.8, 1.9);
  add(body, perched ? F.sitz : F.rumpf);
  add(new THREE.SphereGeometry(0.12, 6, 4).translate(0, perched ? 0.3 : 0.08, perched ? 0.3 : 0.42), F.kopf);
  if (perched) add(new THREE.CylinderGeometry(0.07, 0.13, 0.26, 6).rotateX(0.35).translate(0, 0.17, 0.25), F.hals); // schillernder Hals
  add(new THREE.ConeGeometry(0.035, 0.13, 4).rotateX(Math.PI / 2).translate(0, perched ? 0.29 : 0.07, perched ? 0.45 : 0.57), F.schnabel);
  const tail = new THREE.BufferGeometry();
  tail.setAttribute('position', new THREE.Float32BufferAttribute([-0.07, 0, -0.3, 0.07, 0, -0.3, 0.13, -0.02, -0.66, -0.07, 0, -0.3, 0.13, -0.02, -0.66, -0.13, -0.02, -0.66], 3));
  add(tail, F.schwanz);
  if (perched) {
    for (const s of [-1, 1]) {
      add(new THREE.SphereGeometry(0.19, 6, 4).scale(0.28, 0.62, 1.75).translate(s * 0.14, 0.02, -0.06), F.an); // angelegte Flügel
      add(new THREE.BoxGeometry(0.025, 0.2, 0.025).translate(s * 0.07, -0.22, 0.02), F.bein);
    }
  } else {
    for (const s of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      const a = [s * 0.1, 0.05, 0.2], b = [s * 0.1, 0.05, -0.2], c = [s * 0.55, 0.05, 0.27], d = [s * 0.55, 0.05, -0.16], e = [s * 1.0, 0.05, -0.12];
      g.setAttribute('position', new THREE.Float32BufferAttribute([a, c, b, b, c, d, c, e, d].flat(), 3));
      add(g, F.flug, true);
    }
  }
  return mergeGeometries(parts);
}

export const FLAP = /* glsl */`
vec3 flapWing(vec3 p, float w, float a) {
  // zwei Gelenke: Schulter und Handschwinge
  float s = abs(w);
  float in1 = min(s, 0.55), out1 = max(0.0, s - 0.55);
  float a2 = a * 0.55 - 0.12;
  float r = in1 * cos(a) + out1 * cos(a + a2);
  float h = in1 * sin(a) + out1 * sin(a + a2);
  return s > 0.0 ? vec3(sign(w) * r, p.y + h, p.z) : p;
}`;

/** Kreisende Schwärme: Bahn, Abstand und Flügelschlag rechnet der Shader. */
class Flocks {
  constructor(scene, list) {
    this.list = list;
    const n = list.reduce((a, f) => a + f.n, 0);
    const base = birdGeometry();
    const g = new THREE.InstancedBufferGeometry();
    for (const k of Object.keys(base.attributes)) g.setAttribute(k, base.attributes[k]);
    const A = new Float32Array(n * 4);
    const B = new Float32Array(n * 4);
    const C = new Float32Array(n * 4);
    const D = new Float32Array(n * 3);
    let i = 0;
    for (const f of list) {
      for (let k = 0; k < f.n; k++, i++) {
        A.set([f.x, f.y, f.z, f.r], i * 4);
        // Phase auf der Bahn (Nachzügler), seitlich, Höhe, Größe
        B.set([-(k / f.n) * f.spread / f.r - rnd(0, 0.06), rnd(-1, 1) * f.wide, rnd(-1, 1) * f.wide * 0.45, f.size * rnd(0.9, 1.12)], i * 4);
        C.set([f.speed / f.r, rnd(0, 6.28), f.flap, f.glide], i * 4);
        D.set(new THREE.Color(f.color).multiplyScalar(f.hell ?? 1).toArray(), i * 3);
      }
    }
    g.setAttribute('aA', new THREE.InstancedBufferAttribute(A, 4));
    g.setAttribute('aB', new THREE.InstancedBufferAttribute(B, 4));
    g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 4));
    g.setAttribute('aD', new THREE.InstancedBufferAttribute(D, 3));
    g.instanceCount = n;
    this.u = { uT: { value: 0 }, uShow: { value: 1 }, uLight: { value: 1 } };
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, this.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>
          attribute float aWing;
          attribute vec4 aA; attribute vec4 aB; attribute vec4 aC; attribute vec3 aD;
          uniform float uT; uniform float uShow; uniform float uLight;
          ${FLAP}
          vec3 flockAt(float a, float ph) {
            float r = aA.w * (1.0 + 0.28 * sin(a * 2.0 + aA.x) + 0.12 * sin(a * 3.0));
            return vec3(aA.x + cos(a) * r, aA.y + sin(a * 2.0 + aA.z) * aA.w * 0.07 + sin(uT * 0.6 + ph) * 0.8, aA.z + sin(a) * r * 0.8);
          }`)
        .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz *= aD * uLight * (0.7 + 0.5 * step(0.001, position.y));')
        .replace('#include <begin_vertex>', `
          float an = uT * aC.x + aB.x;
          vec3 p0 = flockAt(an, aC.y);
          vec3 p1 = flockAt(an + 0.02, aC.y);
          vec3 fd = normalize(p1 - p0);
          vec3 sd = normalize(vec3(fd.z, 0.0, -fd.x));
          vec3 ud = cross(fd, sd);
          // Kurvenlage: nach innen neigen
          float bank = 0.35;
          vec3 sb = sd * cos(bank) + ud * sin(bank); ud = ud * cos(bank) - sd * sin(bank); sd = sb;
          float beat = sin(uT * aC.z + aC.y);
          float rest = smoothstep(-0.2, 0.5, sin(uT * 0.55 + aC.y * 2.0) + aC.w * 2.0 - 1.0); // Gleitphasen
          float ang = mix(beat * 0.85 + 0.1, 0.16 + 0.04 * sin(uT + aC.y), rest);
          vec3 lp = flapWing(position, aWing, ang) * aB.w * uShow;
          vec3 transformed = p0 + sd * (lp.x + aB.y) + ud * lp.y + fd * lp.z + vec3(0.0, aB.z, 0.0);`);
    };
    mat.customProgramCacheKey = () => 'flock';
    this.mesh = new THREE.Mesh(g, mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.userData.outdoor = true;
    scene.add(this.mesh);
  }

  update(dt, cam, day, rain) {
    this.u.uT.value += dt;
    const show = clamp(day * 4 - 0.8) * clamp(1.4 - rain * 2);
    this.u.uShow.value = show;
    this.u.uLight.value = 0.25 + 0.75 * day;
    let near = false;
    for (const f of this.list) if (Math.hypot(cam.x - f.x, cam.z - f.z) < f.far) { near = true; break; }
    this.mesh.visible = show > 0.01 && near;
  }
}

// ---------------------------------------------------------------- Tauben am Boden

const PIGEONS = 8;
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _p = new THREE.Vector3();
const _s = new THREE.Vector3();
const _zero = new THREE.Matrix4().makeScale(0, 0, 0);

class Pigeons {
  constructor(scene, world) {
    this.world = world;
    this.list = [];
    this.state = 'none';
    this.t = 0;
    this.onFlutter = null;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    this.sit = new THREE.InstancedMesh(birdGeometry(true), mat, PIGEONS);
    const fg = birdGeometry();
    this.beat = new THREE.InstancedBufferAttribute(new Float32Array(PIGEONS), 1);
    this.beat.setUsage(THREE.DynamicDrawUsage);
    fg.setAttribute('aBeat', this.beat);
    const fmat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
    fmat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\nattribute float aWing;\nattribute float aBeat;\n${FLAP}`)
        .replace('#include <begin_vertex>', 'vec3 transformed = flapWing(position, aWing, aBeat);');
    };
    fmat.customProgramCacheKey = () => 'pigeonFly';
    this.fly = new THREE.InstancedMesh(fg, fmat, PIGEONS);
    for (const m of [this.sit, this.fly]) {
      m.frustumCulled = false;
      m.matrixAutoUpdate = false;
      m.userData.outdoor = true;
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      for (let i = 0; i < PIGEONS; i++) m.setMatrixAt(i, _zero);
      m.visible = false;
      scene.add(m);
    }
    const tint = new THREE.Color();
    for (let i = 0; i < PIGEONS; i++) {
      this.list.push({ x: 0, y: 0, z: 0, h: 0, t: 0, mode: 'peck', vx: 0, vy: 0, vz: 0, s: 1, ph: 0, wait: 0 });
      // graue, helle und braune Tauben
      tint.setHSL(i % 4 === 3 ? 0.07 : 0.6, i % 4 === 3 ? 0.25 : 0.05, [0.95, 0.75, 1.15, 0.8][i % 4]);
      this.sit.setColorAt(i, tint);
      this.fly.setColorAt(i, tint);
    }
  }

  /** Freie ebene Stelle auf Gehweg oder Platz, 18–45 m entfernt und möglichst nicht im Bild. */
  find(P, seen) {
    for (let k = 0; k < 6; k++) {
      const a = rnd(0, Math.PI * 2);
      const r = rnd(18, 45);
      const x = P.x + Math.sin(a) * r;
      const z = P.z + Math.cos(a) * r;
      if (!this.okSpot(x, z)) continue;
      if (seen(x, z)) continue;
      return { x, z };
    }
    return null;
  }

  okSpot(x, z) {
    const W = this.world;
    if (!inTown(x, z)) return false;
    if (!W.city.walkable(x, z)) return false; // nur auf Gehwegen und Plätzen
    return this.free(x, z, 1.5);
  }

  /** Kein Hindernis im Umkreis r, das höher als top ist. */
  free(x, z, r, top = 0) {
    for (const c of this.world.colliders) if (c.minY < 2 && c.maxY > top && x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return false;
    return true;
  }

  settle(spot) {
    this.n = 5 + ((Math.random() * (PIGEONS - 4)) | 0);
    this.x = spot.x;
    this.z = spot.z;
    this.list.forEach((b, i) => {
      b.on = i < this.n;
      for (let k = 0; k < 5; k++) {
        b.x = spot.x + rnd(-1.6, 1.6);
        b.z = spot.z + rnd(-1.6, 1.6);
        if (this.world.groundHeightAt(b.x, b.z) > 0.08) break;
      }
      b.y = this.world.groundHeightAt(b.x, b.z);
      b.h = rnd(0, 6.28);
      b.t = rnd(0, 2);
      b.mode = 'peck';
      b.s = rnd(0.42, 0.5);
      b.ph = rnd(0, 6);
    });
    this.state = 'sit';
    this.sit.visible = true;
  }

  scatter(fx, fz) {
    this.state = 'fly';
    this.t = 0;
    this.fly.visible = true;
    for (const b of this.list) {
      if (!b.on) continue;
      let dx = b.x - fx;
      let dz = b.z - fz;
      const l = Math.hypot(dx, dz) || 1;
      // vom Störer weg, aber nicht in Hauswände: freie Richtung suchen
      const away = Math.atan2(dx / l, dz / l);
      let a = away;
      for (let k = 0; k < 9; k++) {
        a = away + rnd(-0.35, 0.35) + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.7;
        if ([3, 6, 10].every((q) => this.free(b.x + Math.sin(a) * q, b.z + Math.cos(a) * q, 0.4, 2.5 + q * 0.4))) break;
      }
      const v = rnd(4, 6.5);
      b.vx = Math.sin(a) * v;
      b.vz = Math.cos(a) * v;
      b.vy = rnd(2.6, 4.2);
      b.wait = rnd(0, 0.35);
      b.mode = 'wait';
    }
    this.onFlutter?.(this.x, this.z);
  }

  clear() {
    this.state = 'none';
    this.sit.visible = this.fly.visible = false;
  }

  /** seen(x, z) = im Bild?, scare = [{x, z, r}] was sie aufscheucht */
  update(dt, P, day, rain, seen, scare) {
    this.t += dt;
    if (this.state === 'none') {
      if (this.t < 1.5) return;
      this.t = 0;
      if (day < 0.3 || rain > 0.4 || !inTown(P.x, P.z, 10)) return;
      const s = this.find(P, seen);
      if (s) this.settle(s);
      return;
    }
    const d2 = (this.x - P.x) ** 2 + (this.z - P.z) ** 2;
    if (this.state === 'sit') {
      if (d2 > 75 * 75) { this.clear(); return; }
      for (const o of scare) if (Math.hypot(o.x - this.x, o.z - this.z) < o.r + 1.4) { this.scatter(o.x, o.z); break; }
    }
    if (d2 > 60 * 60 && this.state === 'sit') return; // zu weit weg, um etwas zu sehen
    let any = false;
    for (let i = 0; i < PIGEONS; i++) {
      const b = this.list[i];
      let sitM = _zero;
      let flyM = _zero;
      if (b.on) {
        b.t -= dt;
        b.ph += dt;
        if (b.mode === 'wait') { b.wait -= dt; if (b.wait <= 0) b.mode = 'fly'; }
        if (b.mode === 'fly') {
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.z += b.vz * dt;
          b.vx *= 1 + dt * 0.25;
          b.vz *= 1 + dt * 0.25;
          b.vy += (1.6 - b.vy) * dt * 0.6;
          b.h = Math.atan2(b.vx, b.vz);
          _e.set(-0.35, b.h, Math.sin(b.ph * 3) * 0.15);
          const k = b.s * 0.75 * clamp((6 - this.t) * 1.2);
          flyM = _m.compose(_p.set(b.x, b.y + 0.15, b.z), _q.setFromEuler(_e), _s.setScalar(k));
          this.beat.setX(i, Math.sin(b.ph * 34 + i) * 0.95 + 0.15);
          this.fly.setMatrixAt(i, flyM);
          this.sit.setMatrixAt(i, _zero);
          any = true;
          continue;
        }
        if (b.t <= 0 && b.mode !== 'wait') {
          // picken, ein paar Schritte gehen, umschauen
          b.mode = b.mode === 'peck' && Math.random() < 0.55 ? 'walk' : Math.random() < 0.75 ? 'peck' : 'look';
          b.t = b.mode === 'walk' ? rnd(0.5, 1.6) : rnd(0.8, 2.6);
          if (b.mode === 'walk') {
            const back = Math.hypot(b.x - this.x, b.z - this.z) > 1.9;
            b.h = back ? Math.atan2(this.x - b.x, this.z - b.z) + rnd(-0.5, 0.5) : b.h + rnd(-1.3, 1.3);
          }
        }
        let pitch = 0;
        let hop = 0;
        if (b.mode === 'walk') {
          const nx = b.x + Math.sin(b.h) * 0.45 * dt;
          const nz = b.z + Math.cos(b.h) * 0.45 * dt;
          b.x = nx;
          b.z = nz;
          hop = Math.abs(Math.sin(b.ph * 11)) * 0.012;
          pitch = Math.sin(b.ph * 11) * 0.09;
        } else if (b.mode === 'peck') pitch = 0.25 + Math.max(0, Math.sin(b.ph * 6.5)) * 0.75;
        else pitch = -0.08;
        _e.set(pitch, b.h, 0);
        sitM = _m.compose(_p.set(b.x, b.y + 0.32 * b.s + hop, b.z), _q.setFromEuler(_e), _s.setScalar(b.s));
        any = true;
      }
      this.sit.setMatrixAt(i, sitM);
      this.fly.setMatrixAt(i, _zero);
    }
    this.sit.instanceMatrix.needsUpdate = true;
    if (this.state === 'fly') {
      this.fly.instanceMatrix.needsUpdate = true;
      this.beat.needsUpdate = true;
      if (this.t > 6 || !any) this.clear();
    }
  }
}

// ---------------------------------------------------------------- Rauch, Dampf, Schneefahnen

const S_VERT = /* glsl */`
attribute vec4 aSeed;   // Phase, Zufall, Art (0 Kamin, 1 Schneefahne), Stärke
uniform float uScale, uTime, uSmoke, uPlume, uWind;
uniform vec2 uWindDir;
varying float vA, vDepth, vRot, vSnow;
void main() {
  float snow = step(0.5, aSeed.z);
  float life = fract(uTime * mix(0.16, 0.11, snow) + aSeed.x);
  float r = aSeed.y * 6.283;
  vec3 p = position;
  float bend = 0.4 + 1.1 * uWind;
  // Rauch steigt und wird vom Wind mitgenommen, Schneefahnen ziehen waagrecht vom Grat weg
  vec3 smoke = vec3(uWindDir.x, 0.0, uWindDir.y) * (life * 1.2 + life * life * 5.0) * bend
    + vec3(sin(r + life * 5.0) * 0.45, 0.0, cos(r + life * 4.3) * 0.45) * life
    + vec3(0.0, life * (6.4 - 2.2 * uWind) , 0.0);
  vec3 plume = vec3(uWindDir.x, 0.0, uWindDir.y) * life * 46.0 + vec3(sin(r) * 5.0, 3.0 * sin(life * 3.0) - 5.0 * life * life + cos(r * 2.0) * 1.6, cos(r) * 5.0) * (0.3 + life);
  p += mix(smoke, plume, snow);
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vDepth = -mv.z;
  float size = mix(mix(0.6, 3.6, pow(life, 0.7)), 5.0 + 11.0 * life, snow);
  gl_PointSize = min(size * uScale / max(0.5, vDepth), 420.0);
  vA = smoothstep(0.0, 0.12, life) * pow(1.0 - life, 0.8) * aSeed.w * mix(uSmoke, uPlume, snow);
  // ganz nah an der Kamera ausblenden (große durchsichtige Flächen kosten Leistung)
  vA *= mix(smoothstep(1.0, 6.0, vDepth), smoothstep(14.0, 60.0, vDepth), snow);
  vA *= 1.0 - smoothstep(520.0, 700.0, vDepth) * (1.0 - snow);
  vRot = r + life * 1.6;
  vSnow = snow;
  gl_Position = vA < 0.004 ? vec4(0.0, 0.0, 2.0, 1.0) : projectionMatrix * mv;
}`;
const S_FRAG = /* glsl */`
uniform sampler2D map;
uniform vec3 fogColor, uTint;
uniform float fogDensity;
varying float vA, vDepth, vRot, vSnow;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float c = cos(vRot), s = sin(vRot);
  uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) * 1.15 + 0.5;
  float a = vA * texture2D(map, clamp(uv, 0.0, 1.0)).a;
  if (a < 0.004) discard;
  vec3 col = mix(vec3(0.8), vec3(2.2), vSnow) * uTint;
  float f = 1.0 - exp(-fogDensity * fogDensity * vDepth * vDepth);
  gl_FragColor = vec4(mix(col, fogColor, f), a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

class Smoke {
  constructor(scene, chimneys, ridges, map) {
    const pos = [];
    const seed = [];
    const add = (x, y, z, n, kind, k) => { for (let i = 0; i < n; i++) { pos.push(x, y, z); seed.push((i + rnd(0, 0.5)) / n, Math.random(), kind, k); } };
    for (const c of chimneys) add(c.x, c.y, c.z, 13, 0, c.k ?? 1);
    for (const r of ridges) add(r.x, r.y, r.z, 12, 1, r.k ?? 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 4));
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { map: { value: map }, uScale: { value: 500 }, uTime: { value: 0 }, uSmoke: { value: 0.5 }, uPlume: { value: 0.3 }, uTint: { value: new THREE.Color(1, 1, 1) } }]),
      vertexShader: S_VERT, fragmentShader: S_FRAG, transparent: true, depthWrite: false, fog: true,
    });
    this.mat.uniforms.map.value = map;
    this.mat.uniforms.uWind = WIND.u.uWind;
    this.mat.uniforms.uWindDir = WIND.u.uWindDir;
    this.mesh = new THREE.Points(g, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.matrixAutoUpdate = false;
    this.mesh.renderOrder = 4;
    this.mesh.userData.outdoor = true;
    scene.add(this.mesh);
  }

  update(dt, cam, hour, night, scale) {
    const u = this.mat.uniforms;
    u.uTime.value += dt;
    this.mesh.visible = cam.x < -1000; // nur im Skigebiet und auf dem Weg dorthin
    if (!this.mesh.visible) return;
    // morgens und abends wird geheizt, mittags glimmt es nur
    const heat = clamp(1 - Math.abs(hour - 7.5) / 2.5) + clamp(1 - Math.abs(hour - 19.5) / 4.5) + 0.35;
    u.uSmoke.value = 0.95 * Math.min(1, heat);
    u.uPlume.value = clamp(WIND.level * 0.5 + WIND.storm * 0.3, 0.12, 0.42);
    // tags graublau (hebt sich vom Schnee ab), nachts dunkel
    u.uTint.value.setRGB(0.4 - 0.3 * night, 0.42 - 0.3 * night, 0.48 - 0.32 * night);
    u.uScale.value = scale;
  }
}

// ---------------------------------------------------------------- Fahnen und Windsack

/**
 * list: { x, y (Mastspitze), z, w, h, c: [Farben] , art: 'tri' | 'split' | 'check' | 'sock' }
 */
class Flags {
  constructor(scene, groups) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85 });
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, WIND.u);
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec4 aPole;\nuniform float uWindT;\nuniform float uWind;\nuniform vec2 uWindDir;')
        .replace('#include <begin_vertex>', /* glsl */`
          float fa = position.x;
          float fs = smoothstep(-0.05, 0.62, uWind);
          float fph = uWindT * (3.6 + 2.0 * fs) + aPole.x * 0.7 + aPole.z * 0.9;
          float fd = mix(1.15, 0.1, fs) + 0.12 * sin(uWindT * 0.9 + aPole.z);
          float fw = (1.0 - 0.7 * aPole.w) * min(1.0, fa * 0.9);
          vec3 fdir = vec3(uWindDir.x, 0.0, uWindDir.y);
          vec3 fnor = vec3(-uWindDir.y, 0.0, uWindDir.x);
          float sw = sin(uWindT * 0.6 + aPole.x) * 0.25;
          fdir = normalize(fdir + fnor * sw);
          vec3 transformed = aPole.xyz + fdir * fa * cos(fd) + vec3(0.0, position.y - fa * sin(fd), 0.0)
            + fnor * (position.z + fw * (sin(fa * 3.1 - fph) * 0.17 + sin(fa * 5.3 - fph * 1.7 + position.y * 2.0) * 0.06));
          if (aPole.w > 1.5) transformed = position;`)
        .replace('#include <beginnormal_vertex>', /* glsl */`
          vec3 objectNormal = normalize(vec3(-uWindDir.y, 0.25, uWindDir.x) + vec3(uWindDir.x, 0.0, uWindDir.y) * 0.45 * cos(position.x * 3.1 - uWindT * 5.0 - aPole.x * 0.7 - aPole.z * 0.9));
          if (aPole.w > 1.5) objectNormal = normal;`);
    };
    mat.customProgramCacheKey = () => 'flag';
    for (const list of groups) {
      if (!list.length) continue;
      const parts = list.flatMap((f) => (f.base === null ? [this.flag(f)] : [this.flag(f), this.pole(f)]));
      const g = mergeGeometries(parts);
      const m = new THREE.Mesh(g, mat);
      // Position steckt im Shader: Umkugel von Hand
      const b = new THREE.Box3();
      for (const f of list) b.expandByPoint(_p.set(f.x, f.y, f.z));
      g.boundingSphere = b.getBoundingSphere(new THREE.Sphere());
      g.boundingSphere.radius += 5;
      m.matrixAutoUpdate = false;
      scene.add(m);
    }
  }

  /** Mast mit Kugel (steht still: aPole.w = 2). */
  pole(f) {
    const h = f.y - f.base + 0.12;
    const g = mergeGeometries([
      new THREE.CylinderGeometry(0.035, 0.06, h, 7).translate(0, h / 2 - 0.05, 0),
      new THREE.SphereGeometry(0.09, 7, 5).translate(0, h, 0),
      new THREE.CylinderGeometry(0.17, 0.2, 0.16, 8).translate(0, 0.04, 0),
    ]).translate(f.x, f.base, f.z).toNonIndexed();
    g.deleteAttribute('uv');
    const n = g.attributes.position.count;
    const col = new Float32Array(n * 3).fill(0.62);
    const pole = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) pole[i * 4 + 3] = 2;
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPole', new THREE.BufferAttribute(pole, 4));
    return g;
  }

  flag(f) {
    let g;
    const cols = f.c.map((c) => new THREE.Color(c));
    if (f.art === 'sock') {
      g = new THREE.CylinderGeometry(0.22, 0.5, 3, 12, 5, true).rotateZ(-Math.PI / 2).translate(1.55, 0, 0).toNonIndexed();
    } else {
      g = new THREE.PlaneGeometry(f.w, f.h, 9, f.art === 'check' ? 4 : 3).translate(f.w / 2 + 0.05, -f.h / 2, 0).toNonIndexed();
    }
    g.deleteAttribute('uv');
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3);
    const pole = new Float32Array(p.count * 4);
    for (let i = 0; i < p.count; i += 3) {
      const mx = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3;
      const my = -(p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3;
      let c = cols[0];
      if (f.art === 'sock') c = cols[Math.floor(mx / 0.62) % 2];
      else if (f.art === 'tri') c = cols[Math.min(2, Math.floor((my / f.h) * 3))];
      else if (f.art === 'split') c = mx < f.w / 3 ? cols[0] : cols[1 + Math.min(1, Math.floor((my / f.h) * 3) % 2)];
      else if (f.art === 'check') c = cols[(Math.floor(((mx - 0.05) / f.w) * 9) + Math.floor((my / f.h) * 4)) % 2];
      for (let k = 0; k < 3; k++) {
        c.toArray(col, (i + k) * 3);
        pole.set([f.x, f.y, f.z, f.art === 'sock' ? 1 : 0], (i + k) * 4);
      }
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setAttribute('aPole', new THREE.BufferAttribute(pole, 4));
    return g;
  }
}

// ---------------------------------------------------------------- alles zusammen

export class Nature {
  constructor({ scene, world, fx, player, npcs, traffic, carCtl, dayNight, camera, renderer }) {
    Object.assign(this, { scene, world, fx, player, npcs, traffic, carCtl, dayNight, camera, renderer });
    this.weather = { rain: 0, snow: 0 }; // setzt weather.js
    this.gustTo = 0.5;
    this.slow = 0;
    this.breathT = 1;
    const E = world.liveSpots;
    const ski = world.ski;
    this.flocks = new Flocks(scene, this.flockList(ski));
    this.pigeons = new Pigeons(scene, world);
    this.smoke = new Smoke(scene, E.chimneys, E.ridges, fx.soft.mat.uniforms.map.value);
    this.flags = new Flags(scene, E.flags);
    this.onFlutter = null; // Geräusch (ambience.js)
    this.pigeons.onFlutter = (x, z) => this.onFlutter?.(x, z);
    this.scare = [];
    this._v = new THREE.Vector3();
    this.seen = (x, z) => {
      const v = this._v.set(x, 1, z).project(this.camera);
      return v.z < 1 && Math.abs(v.x) < 1.1 && Math.abs(v.y) < 1.2;
    };
  }

  flockList(ski) {
    // Flughöhe: über allem, was auf der Bahn im Weg steht
    const clear = (x, z, r, min) => {
      let y = min;
      for (const c of this.world.colliders) {
        if (c.maxY === undefined || c.maxY < min - 8 || c.maxY > 400) continue;
        const cx = (c.minX + c.maxX) / 2;
        const cz = (c.minZ + c.maxZ) / 2;
        const d = Math.hypot(cx - x, (cz - z) / 0.8);
        if (d > r * 0.55 && d < r * 1.5) y = Math.max(y, c.maxY + 9);
      }
      return y;
    };
    const H = (x, z) => this.world.groundHeightAt(x, z);
    const F = (o) => ({ n: 10, r: 60, spread: 40, wide: 6, speed: 10, flap: 13, glide: 0.35, size: 0.34, color: '#ffffff', far: 900, ...o });
    const list = [
      F({ x: 40, z: 10, r: 88, y: clear(40, 10, 88, 48), n: 26, spread: 34, wide: 7, speed: 12 }),
      F({ x: -110, z: 95, r: 46, y: clear(-110, 95, 46, 30), n: 12, spread: 24, wide: 5, speed: 10 }),
      F({ x: -480, z: 140, r: 55, y: H(-480, 140) + 24, n: 9, spread: 40, wide: 9, speed: 9, flap: 9, glide: 0.45, size: 0.42, color: '#3a3a40' }), // Krähen über den Feldern
      F({ x: -760, z: -160, r: 70, y: H(-760, -160) + 55, n: 2, spread: 90, wide: 12, speed: 8, flap: 4, glide: 0.93, size: 0.75, color: '#8a6a48' }), // Bussarde
    ];
    // Möwen: über dem Fischereihafen, vor dem Leuchtturm und hinter dem Frachter
    const M = (o) => list.push(F({ wide: 8, flap: 7, glide: 0.72, size: 0.62, hell: 2.1, far: 420, ...o }));
    M({ x: 642, z: 319, r: 24, y: 17.5, n: 8, spread: 70, speed: 8 });
    M({ x: 716, z: 330, r: 26, y: 13, n: 6, spread: 70, speed: 8.5 });
    M({ x: 722, z: 455, r: 20, y: 9, n: 4, spread: 60, speed: 8 });
    if (ski) {
      list.push(
        F({ x: -1760, z: -10, r: 60, y: H(-1760, -10) + 34, n: 8, spread: 40, wide: 8, speed: 10, flap: 9, glide: 0.6, size: 0.4, color: '#2c2c33' }),
        F({ x: -2890, z: -30, r: 48, y: 552 + 22, n: 9, spread: 50, wide: 9, speed: 11, flap: 8, glide: 0.72, size: 0.4, color: '#24242a' }), // Bergdohlen am Gipfel
        F({ x: -2300, z: 180, r: 150, y: Math.max(H(-2300, 180), 320) + 90, n: 1, spread: 1, wide: 0, speed: 11, flap: 3, glide: 0.97, size: 1.15, color: '#6b4c30', far: 1200 }), // Adler
      );
    }
    return list;
  }

  /** Winter dort, wo Schnee liegt (Atemwolken). */
  coldAt(p) {
    return (this.world.snowAt?.(p.x, p.z)?.snow ?? 0) > 0.35 && !this.world.interiorAt(p.x, p.z, p.y);
  }

  breath(x, y, z, h, k) {
    const c = this.breathCol || (this.breathCol = new THREE.Color());
    const n = 1 - 0.8 * (this.dayNight.night ?? 0);
    c.setRGB(1.3 * n, 1.33 * n, 1.4 * n);
    const fx = Math.sin(h);
    const fz = Math.cos(h);
    for (let i = 0; i < 3; i++) {
      this.fx.soft.emit({
        x: x + fx * (0.16 + i * 0.05), y: y + rnd(-0.02, 0.02), z: z + fz * (0.16 + i * 0.05),
        vx: fx * 0.55 + WIND.u.uWindDir.value.x * 0.25, vy: 0.16 + rnd(0, 0.1), vz: fz * 0.55 + WIND.u.uWindDir.value.y * 0.25,
        life: rnd(0.9, 1.4), s0: 0.08, s1: rnd(0.34, 0.52), c0: c, c1: c, a: 0.85 * k, drag: 1.6, acc: 0.12, spin: rnd(-0.6, 0.6), fade: 0.2,
      });
    }
  }

  update(dt) {
    const { camera, dayNight } = this;
    const cam = camera.position;
    const night = dayNight.night ?? 0;
    const home = !!this.world.rooms.inside?.detached;
    // Wind: am Berg und in der Höhe stärker, in Böen
    this.slow -= dt;
    if (this.slow <= 0) {
      this.slow = 0.25;
      if (Math.random() < 0.16) this.gustTo = rnd(0.15, 1);
      const up = clamp((cam.y - 60) / 260);
      this.base = 0.3 + 0.25 * clamp((-1300 - cam.x) / 400) + 0.35 * up + WIND.storm * 0.75;
    }
    WIND.gust += (this.gustTo - WIND.gust) * Math.min(1, dt * 0.55);
    WIND.level = this.base * (0.6 + 0.8 * WIND.gust);
    WIND.u.uWind.value += (WIND.level - WIND.u.uWind.value) * Math.min(1, dt * 1.2);
    // Takt über die Zeit aufsummiert: ändert sich die Stärke, springt nichts
    WIND.u.uWindT.value += dt * (0.75 + 0.75 * WIND.level);
    if (WIND.u.uWindT.value > 6000) WIND.u.uWindT.value = 0;

    const day = 1 - night;
    this.flocks.update(dt, cam, day, this.weather.rain);
    const h = this.renderer.domElement.height;
    this.smoke.update(dt, cam, dayNight.hour, night, (h * 0.5) / Math.tan((camera.fov * Math.PI) / 360));
    if (home) return;

    // Tauben: gehen vor dem Spieler, Passanten in Eile und Autos in die Luft
    const P = this.player.position;
    const S = this.scare;
    S.length = 0;
    const pg = this.pigeons;
    if (pg.state === 'sit') {
      const v = Math.hypot(this.player.velocity.x, this.player.velocity.z);
      S.push({ x: P.x, z: P.z, r: this.carCtl.state === 'foot' ? 1.6 + Math.min(3, v * 0.45) : 5 });
      for (const c of this.traffic.dynamic) if (c.active !== false && Math.abs(c.speed || 0) > 2 && Math.abs(c.x - pg.x) < 9 && Math.abs(c.z - pg.z) < 9) S.push({ x: c.x, z: c.z, r: 3 });
      for (const n of this.npcs.npcs) { const q = n.obj.position; if (Math.abs(q.x - pg.x) < 3 && Math.abs(q.z - pg.z) < 3) S.push({ x: q.x, z: q.z, r: n.state === 'flee' ? 2 : 0.2 }); }
    }
    pg.update(dt, P, day, this.weather.rain, this.seen, S);

    // Atemwolken in der Kälte
    this.breathT -= dt;
    if (this.breathT <= 0) {
      const v = Math.hypot(this.player.velocity.x, this.player.velocity.z);
      this.breathT = v > 4 ? 1.3 : 2.7;
      const st = this.carCtl.state;
      if ((st === 'foot' || st === 'ski' || st === 'lift') && this.player.object.visible && this.coldAt(P)) {
        const r = this.player.rig?.head;
        const h = this.player.fig?.headHolder;
        // vor dem Mund (die Wolke selbst rückt noch ein Stück nach vorn)
        if (h) { h.localToWorld(this._v.set(0, 1.615, 0.1)); this.breath(this._v.x, this._v.y, this._v.z, this.player.heading ?? 0, v > 4 ? 1.25 : 1); }
        else if (r) { r.getWorldPosition(this._v); this.breath(this._v.x, this._v.y - 0.08, this._v.z, this.player.heading ?? 0, v > 4 ? 1.25 : 1); }
      }
      let k = 0;
      for (const n of this.npcs.npcs) {
        if (n.dead || n.state === 'rag' || k >= 5) continue;
        const q = n.obj.position;
        if (Math.hypot(q.x - cam.x, q.z - cam.z) > 26 || Math.random() < 0.35 || !this.coldAt(q)) continue;
        n.rig.head.getWorldPosition(this._v);
        this.breath(this._v.x, this._v.y - 0.08, this._v.z, n.heading, 0.9);
        k++;
      }
    }
  }
}
