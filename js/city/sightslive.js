import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeo } from '../breakables.js';
import { canvasTexture } from '../textures.js';
import { SEA } from './plan.js';

// Bewegliches an den besonderen Orten der Stadt: Turmuhren (gehen nach der Spielzeit), Brunnen,
// Riesenrad, Boote, Leuchtfeuer und die wenigen Schilder. Wenige Netze, Lage kommt aus sights.js.

const TAU = Math.PI * 2;
const box = (w, h, d, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
const cyl = (r0, r1, h, n, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), hex);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _x = new THREE.Vector3(1, 0, 0);
const _c = new THREE.Color();

/** Bootsrumpf: Länge, Breite, Höhe; Bug = +x, Ursprung = Wasserlinie */
function hull(l, w, h, hex, inner = '#8a6a48', depth = 0.35) {
  const top = [[-0.5, -0.36], [0.05, -0.5], [0.32, -0.34], [0.5, 0], [0.32, 0.34], [0.05, 0.5], [-0.5, 0.36]].map(([x, z]) => [x * l, z * w]);
  const bot = top.map(([x, z]) => [x * 0.86 - l * 0.02, z * 0.62]);
  const p = []; const g = new THREE.BufferGeometry(); const n = top.length;
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; const A = [top[i][0], h, top[i][1]]; const B = [top[j][0], h, top[j][1]]; const C = [bot[j][0], -depth, bot[j][1]]; const D = [bot[i][0], -depth, bot[i][1]]; p.push(...A, ...B, ...C, ...A, ...C, ...D); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals();
  const d = new THREE.ShapeGeometry(new THREE.Shape(top.map(([x, z]) => new THREE.Vector2(x * 0.96, -z * 0.94)))).rotateX(-Math.PI / 2).translate(0, h * 0.55, 0);
  const out = [paintGeo(fix(g), hex), paintGeo(d, inner)];
  // Bordwand innen
  const q = []; for (let i = 0; i < n; i++) { const j = (i + 1) % n; q.push(top[j][0] * 0.97, h, top[j][1] * 0.95, top[i][0] * 0.97, h, top[i][1] * 0.95, top[i][0] * 0.96, h * 0.5, top[i][1] * 0.94, top[j][0] * 0.97, h, top[j][1] * 0.95, top[i][0] * 0.96, h * 0.5, top[i][1] * 0.94, top[j][0] * 0.96, h * 0.5, top[j][1] * 0.94); }
  const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(q, 3)); k.computeVertexNormals(); out.push(paintGeo(fix(k), inner));
  return out;
}
/** paintGeo erwartet uv wie bei den Standardkörpern */
const fix = (g) => { g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g; };

const BOATS = {
  ruder: { bob: 0.05, geo: () => [...hull(3.6, 1.35, 0.34, '#b5483a'), box(0.28, 0.05, 1.0, '#c69a63', -0.7, 0.3), box(0.28, 0.05, 1.1, '#c69a63', 0.4, 0.3), ...[-1, 1].map((s) => paintGeo(new THREE.CylinderGeometry(0.02, 0.02, 2.1, 5).rotateX(Math.PI / 2 - 0.12 * s).translate(0.1, 0.42, s * 0.95), '#d8c08a'))] },
  ente: { bob: 0.03, geo: () => [paintGeo(new THREE.SphereGeometry(0.2, 8, 6).scale(1.5, 0.8, 1).translate(0, 0.06, 0), '#8a7458'), paintGeo(new THREE.SphereGeometry(0.1, 7, 5).translate(0.26, 0.3, 0), '#2f6b4a'), cyl(0.05, 0.07, 0.2, 6, '#f1efe8', 0.22, 0.18), box(0.12, 0.035, 0.07, '#e0a92e', 0.39, 0.28)] },
  fischer: { bob: 0.06, geo: () => [...hull(10.2, 3.3, 1.05, '#2f6d96', '#9a7a58', 0.6), box(0.14, 0.12, 3.2, '#f1efe8', -4.9, 1.05), box(2.5, 1.9, 2.0, '#f1efe8', -0.6, 1.5), box(2.8, 0.14, 2.3, '#b5483a', -0.6, 2.5), box(0.06, 0.7, 1.6, '#2f4552', 0.68, 1.95), box(1.7, 0.6, 2.04, '#2f4552', -0.6, 1.95), cyl(0.06, 0.08, 4.2, 6, '#d8c08a', -2.6, 2.9), cyl(0.04, 0.04, 3.2, 5, '#d8c08a', 1.2, 3.8), box(0.9, 0.5, 0.9, '#e0a92e', 2.4, 0.9), box(0.8, 0.45, 0.7, '#3f8a5c', -3.7, 0.85), cyl(0.35, 0.35, 0.14, 10, '#e8862e', 0.1, 1.6, 1.06)] },
  segel: { bob: 0.16, geo: () => {
    const sail = (pts, hex) => { const p = []; const [a, b, c] = pts; p.push(...a, ...b, ...c, ...c, ...b, ...a); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return paintGeo(fix(g), hex); };
    return [...hull(9, 2.8, 0.95, '#f4f2ec', '#b98a58', 0.7), box(3.2, 0.6, 1.5, '#f4f2ec', 0.2, 1.1), box(2.6, 0.24, 1.54, '#33454f', 0.2, 1.15), cyl(0.05, 0.08, 11.5, 6, '#d5d9dc', 0.8, 6.4), cyl(0.05, 0.05, 4.2, 6, '#d5d9dc', -1.3, 1.95).rotateZ(0), sail([[0.7, 2.1, 0], [0.7, 11.8, 0], [-3.4, 2.1, 0.5]], '#fbfaf5'), sail([[1.0, 10.6, 0], [4.3, 1.1, 0], [1.1, 1.8, 0.45]], '#f3ead2')];
  } },
};

export class SightsLive {
  constructor({ scene, renderer, live, nightLights }) {
    this.live = live;
    this.t = 0;
    this.minute = -1;
    const plain = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75 });
    this.clocks(scene, renderer, nightLights);
    this.fountains(scene);
    this.signs(scene, renderer, nightLights);
    this.boats(scene, plain);
    if (live.wheel) this.wheelBuild(scene, plain, nightLights);
    if (live.beam) this.beamBuild(scene);
    for (const b of live.beacons) nightLights.beacons.push({ ...b, p: (b.x * 0.13) % 1, s: 2 });
  }

  // ---------- Uhren
  clocks(scene, renderer, nl) {
    const L = this.live.clocks;
    if (!L.length) return;
    const tex = canvasTexture(renderer, 256, 256, (g, w) => {
      const c = w / 2;
      g.fillStyle = '#2b2f33'; g.fillRect(0, 0, w, w);
      g.fillStyle = '#f6efdc'; g.beginPath(); g.arc(c, c, c - 8, 0, TAU); g.fill();
      g.strokeStyle = '#c9a24a'; g.lineWidth = 8; g.beginPath(); g.arc(c, c, c - 7, 0, TAU); g.stroke();
      g.fillStyle = '#23272b';
      for (let i = 0; i < 60; i++) { g.save(); g.translate(c, c); g.rotate((i / 60) * TAU); const big = i % 5 === 0; g.fillRect(big ? -5 : -1.5, -c + 20, big ? 10 : 3, big ? 26 : 9); g.restore(); }
    });
    const face = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffe9c2, emissiveIntensity: 0, roughness: 0.6 });
    nl.windows.push(face);
    this.dial = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 28), face, L.length);
    this.hands = new THREE.InstancedMesh(mergeGeometries([new THREE.BoxGeometry(0.09, 1, 0.03).translate(0, 0.42, 0)]), new THREE.MeshStandardMaterial({ color: 0x1d2023, roughness: 0.6 }), L.length * 2);
    L.forEach((c, i) => { _q.setFromEuler(_e.set(0, c.rot, 0)); this.dial.setMatrixAt(i, _m.compose(_p.set(c.x, c.y, c.z), _q, _s.setScalar(c.r))); });
    for (const m of [this.dial, this.hands]) { m.matrixAutoUpdate = false; scene.add(m); }
    this.setClock(12, 0);
    this.dial.computeBoundingSphere(); this.hands.computeBoundingSphere();
  }
  setClock(h, m) {
    this.live.clocks.forEach((c, i) => {
      const nx = Math.sin(c.rot); const nz = Math.cos(c.rot);
      [[-(((h % 12) + m / 60) / 12) * TAU, 0.55, 1.5], [-(m / 60) * TAU, 0.82, 1]].forEach(([a, len, w], k) => {
        _q.setFromEuler(_e.set(0, c.rot, a, 'YXZ'));
        const d = 0.03 + k * 0.03;
        this.hands.setMatrixAt(i * 2 + k, _m.compose(_p.set(c.x + nx * d, c.y, c.z + nz * d), _q, _s.set(c.r * w, c.r * len, 1)));
      });
    });
    this.hands.instanceMatrix.needsUpdate = true;
  }

  // ---------- Brunnen
  fountains(scene) {
    const p = []; const uv = []; const n = 9;
    for (const J of this.live.jets) {
      for (let k = 0; k < J.n; k++) {
        const a = (k / J.n) * TAU;
        const from = J.y0 ? 1.45 : J.r; const to = J.y0 ? J.r : J.r + J.dir * J.h * 0.62;
        const at = (t) => { const r = from + (to - from) * t; return [J.x + Math.cos(a) * r, J.y + (J.y0 ? J.y0 * (1 - t * t) : J.h * 4 * t * (1 - t)), J.z + Math.sin(a) * r]; };
        const w = (t) => 0.035 + t * (J.y0 ? 0.07 : 0.12);
        for (let i = 0; i < n; i++) {
          const t0 = i / n; const t1 = (i + 1) / n; const A = at(t0); const B = at(t1);
          for (const [dx, dy, dz] of [[-Math.sin(a), 0, Math.cos(a)], [Math.cos(a) * 0.5, 0.86, Math.sin(a) * 0.5]]) {
            const v = (P, s, t) => [P[0] + dx * s * w(t), P[1] + dy * s * w(t), P[2] + dz * s * w(t)];
            p.push(...v(A, -1, t0), ...v(A, 1, t0), ...v(B, 1, t1), ...v(A, -1, t0), ...v(B, 1, t1), ...v(B, -1, t1));
            uv.push(0, t0 + k, 1, t0 + k, 1, t1 + k, 0, t0 + k, 1, t1 + k, 0, t1 + k);
          }
        }
      }
    }
    if (!p.length) return;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(p.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    const m = new THREE.MeshStandardMaterial({ color: 0xeaf6fb, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, roughness: 0.2 });
    this.jetT = { value: 0 };
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uT = this.jetT;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vJ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvJ = uv;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vJ; uniform float uT;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float jt = fract(vJ.y); float jw = 0.5 + 0.5 * sin(jt * 34.0 - uT * 13.0 + floor(vJ.y) * 1.7);
          diffuseColor.a *= (0.35 + 0.65 * jw) * smoothstep(0.0, 0.25, vJ.x) * smoothstep(1.0, 0.75, vJ.x) * (1.0 - 0.55 * jt);`);
    };
    const mesh = new THREE.Mesh(g, m);
    mesh.matrixAutoUpdate = false; mesh.renderOrder = 3;
    scene.add(mesh);
  }

  // ---------- Schilder
  signs(scene, renderer, nl) {
    const S = this.live.signs;
    if (!S.length) return;
    const T = [['KLINIK', '#2f7f7c'], ['STADION AM FLUSS', '#a8412f']];
    const tex = canvasTexture(renderer, 512, 128, (g, w, h) => T.forEach(([t, c], i) => { g.fillStyle = c; g.fillRect(0, i * 64, w, 64); g.fillStyle = '#ffffff'; g.font = '700 40px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, w / 2, i * 64 + 34, w - 30); }));
    const m = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.6 });
    nl.windows.push(m);
    const geos = S.map((s) => {
      const g = new THREE.BoxGeometry(s.w, s.w / 8, 0.18); const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) { const front = i >= 16; uv.setXY(i, front ? uv.getX(i) : 0.01, 1 - (s.text + 1) / 2 + (front ? uv.getY(i) : 0.1) / 2); }
      return g.rotateY(-s.rot).translate(s.p[0], s.y + s.w / 16, s.p[1]);
    });
    const mesh = new THREE.Mesh(mergeGeometries(geos), m); mesh.matrixAutoUpdate = false; mesh.castShadow = true; scene.add(mesh);
  }

  // ---------- Boote
  boats(scene, mat) {
    this.fleet = [];
    for (const [kind, o] of Object.entries(BOATS)) {
      const list = this.live.boats.filter((b) => b.kind === kind);
      if (!list.length) continue;
      const im = new THREE.InstancedMesh(mergeGeometries(o.geo()), mat, list.length);
      im.castShadow = kind !== 'ente'; im.receiveShadow = true; im.frustumCulled = false;
      if (kind === 'fischer' || kind === 'ruder') list.forEach((_, i) => im.setColorAt(i, _c.set(['#ffffff', '#ffd9b0', '#c8ffd8', '#ffe9a8'][i % 4])));
      const c = list.reduce((s, b) => [s[0] + b.x / list.length, s[1] + b.z / list.length], [0, 0]);
      scene.add(im);
      this.fleet.push({ im, list, bob: o.bob, x: c[0], z: c[1], r: Math.max(...list.map((b) => Math.hypot(b.x - c[0], b.z - c[1]))) + 60 });
    }
  }

  // ---------- Riesenrad
  wheelBuild(scene, mat, nl) {
    const { x, y, z, r } = this.live.wheel;
    const N = 16; this.gondolas = N;
    const parts = []; const lights = [];
    const COL = ['#d1493a', '#e9b53c', '#2f7fb5', '#3f9a78'];
    for (const s of [-1, 1]) {
      parts.push(paintGeo(new THREE.TorusGeometry(r, 0.13, 6, 64).rotateY(Math.PI / 2).translate(s * 1.3, 0, 0), '#eef1f2'), paintGeo(new THREE.TorusGeometry(r - 2.2, 0.08, 5, 56).rotateY(Math.PI / 2).translate(s * 1.3, 0, 0), '#d5dadd'));
      for (let i = 0; i < N; i++) {
        const a = (i / N) * TAU;
        parts.push(paintGeo(new THREE.BoxGeometry(0.1, r, 0.1).translate(0, r / 2, 0).rotateX(a).translate(s * 1.3, 0, 0), '#dfe4e6'));
        parts.push(paintGeo(new THREE.BoxGeometry(0.07, 2.4, 0.07).translate(0, 0, 0).rotateX(0.62).translate(0, r - 1.1, 0).rotateX(a + TAU / N / 2).translate(s * 1.3, 0, 0), '#d5dadd'));
        for (let k = 0; k < 4; k++) { const b = a + (k / 4) * (TAU / N); lights.push(paintGeo(new THREE.OctahedronGeometry(0.17).translate(s * 1.46, Math.cos(b) * r, Math.sin(b) * r), k % 2 ? '#ffe6a8' : COL[(i + 1) % 4])); }
        for (let k = 1; k < 5; k++) lights.push(paintGeo(new THREE.OctahedronGeometry(0.11).translate(s * 1.4, Math.cos(a) * r * k / 5, Math.sin(a) * r * k / 5), '#fff1cf'));
      }
    }
    for (let i = 0; i < N; i++) { const a = (i / N) * TAU; parts.push(paintGeo(new THREE.CylinderGeometry(0.07, 0.07, 2.8, 6).rotateZ(Math.PI / 2).translate(0, Math.cos(a) * r, Math.sin(a) * r), '#c4cacd')); }
    parts.push(paintGeo(new THREE.CylinderGeometry(1.0, 1.0, 3.2, 16).rotateZ(Math.PI / 2), '#a8412f'));
    const glow = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: 0, roughness: 0.4 });
    glow.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance *= vColor.rgb * 2.2;'); };
    glow.customProgramCacheKey = () => 'wheelGlow';
    nl.windows.push(glow);
    this.wheel = new THREE.Group();
    this.wheel.position.set(x, y, z);
    const rim = new THREE.Mesh(mergeGeometries(parts), mat); rim.castShadow = true; this.wheel.add(rim);
    this.wheelLights = new THREE.Mesh(mergeGeometries(lights), glow); this.wheel.add(this.wheelLights);
    scene.add(this.wheel);
    const gon = mergeGeometries([
      box(2.0, 0.1, 1.7, '#8f9498', 0, -2.55), box(2.0, 0.75, 0.06, '#ffffff', 0, -2.15, 0.84), box(2.0, 0.75, 0.06, '#ffffff', 0, -2.15, -0.84), box(0.06, 0.75, 1.7, '#ffffff', 0.98, -2.15), box(0.06, 0.75, 1.7, '#ffffff', -0.98, -2.15),
      ...[[-0.95, -0.8], [0.95, -0.8], [-0.95, 0.8], [0.95, 0.8]].map(([a, b]) => box(0.07, 1.4, 0.07, '#e8ecee', a, -1.2, b)), paintGeo(new THREE.CylinderGeometry(0.5, 1.5, 0.45, 8).translate(0, -0.35, 0), '#ffffff'), box(0.1, 0.4, 0.1, '#c4cacd', 0, 0),
      box(1.7, 0.08, 0.4, '#c69a63', 0, -2.1, 0.55), box(1.7, 0.08, 0.4, '#c69a63', 0, -2.1, -0.55),
    ]);
    this.cabins = new THREE.InstancedMesh(gon, mat, N);
    for (let i = 0; i < N; i++) this.cabins.setColorAt(i, _c.set(COL[i % 4]));
    this.cabins.castShadow = true; this.cabins.frustumCulled = false;
    scene.add(this.cabins);
    this.turn = 0;
  }

  // ---------- Leuchtfeuer
  beamBuild(scene) {
    const b = this.live.beam; const len = 190;
    // zwei offene Kegel; zum Rand und nach außen hin weich auslaufend, damit man keine Kante sieht
    const cone = (s) => new THREE.CylinderGeometry(7.5, 0.5, len, 28, 1, true).rotateZ(-s * Math.PI / 2).translate((s * len) / 2, 0, 0);
    const g = mergeGeometries([cone(1), cone(-1)]);
    this.beam = new THREE.Mesh(g, new THREE.ShaderMaterial({
      transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { k: { value: 0 }, len: { value: len } },
      vertexShader: 'varying float vT; varying vec3 vN; varying vec3 vP; uniform float len; void main() { vT = abs(position.x) / len; vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * normal; vP = p.xyz; gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying float vT; varying vec3 vN; varying vec3 vP; uniform float k; void main() { float d = length(vP); float e = abs(dot(normalize(vN), vP / d)); float f = 1.0 - vT; float a = k * pow(e, 2.6) * f * f * smoothstep(1.0, 22.0, d) * 0.42; gl_FragColor = vec4(vec3(1.0, 0.9, 0.7) * a, a); }',
    }));
    this.beam.position.set(b.x, b.y, b.z); this.beam.visible = false; this.beam.renderOrder = 4; this.beam.frustumCulled = false;
    scene.add(this.beam);
  }

  update(dt, cam, hour, night) {
    this.t = (this.t + dt) % 36000;
    const t = this.t;
    if (this.jetT) this.jetT.value = t % 1000;
    const min = Math.floor(hour * 60);
    if (this.dial && min !== this.minute) { this.minute = min; this.setClock(Math.floor(min / 60), min % 60); }
    for (const f of this.fleet) {
      const d = Math.hypot(cam.x - f.x, cam.z - f.z) - f.r;
      f.im.visible = d < 520;
      if (!f.im.visible) continue;
      f.list.forEach((b, i) => {
        let { x, z, rot } = b;
        if (b.drift) { const a = (t * (1.1 / (b.drift + 4))) + i * 2.1; x += Math.cos(a) * b.drift; z += Math.sin(a) * b.drift; rot = -a - Math.PI / 2; } // fährt langsam im Kreis
        _e.set(Math.sin(t * 0.9 + i * 1.7) * f.bob * 0.6, rot, Math.sin(t * 0.7 + i) * f.bob * 0.35, 'YXZ');
        f.im.setMatrixAt(i, _m.compose(_p.set(x, SEA + Math.sin(t * 1.1 + i * 2.3) * f.bob, z), _q.setFromEuler(_e), _s.setScalar(1)));
      });
      f.im.instanceMatrix.needsUpdate = true;
    }
    if (this.wheel) {
      const w = this.live.wheel;
      const near = Math.hypot(cam.x - w.x, cam.z - w.z) < 700;
      this.wheel.visible = this.cabins.visible = near;
      this.turn = (this.turn + dt * TAU / 95) % TAU;
      if (near) {
        this.wheel.quaternion.setFromAxisAngle(_x, this.turn);
        for (let i = 0; i < this.gondolas; i++) {
          const a = (i / this.gondolas) * TAU + this.turn;
          _q.setFromAxisAngle(_x, Math.sin(t * 1.3 + i) * 0.03);
          this.cabins.setMatrixAt(i, _m.compose(_p.set(w.x, w.y + Math.cos(a) * w.r, w.z + Math.sin(a) * w.r), _q, _s.setScalar(1)));
        }
        this.cabins.instanceMatrix.needsUpdate = true;
      }
    }
    if (this.beam) {
      this.beam.visible = night > 0.25;
      if (this.beam.visible) { this.beam.rotation.y = t * 0.55; this.beam.material.uniforms.k.value = Math.min(1, night); }
    }
  }
}
