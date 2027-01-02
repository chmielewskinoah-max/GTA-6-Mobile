import * as THREE from 'three';
import { teileEcken } from '../sparsam.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeo } from '../breakables.js';
import { canvasTexture } from '../textures.js';
import { SEA } from './plan.js';
import { Boote } from '../boote.js';
import { Riesenrad } from '../riesenrad.js';
import { Glimmer } from '../glimmer.js';

// Bewegliches an den besonderen Orten der Stadt: Turmuhren (gehen nach der Spielzeit), Brunnen,
// Boote, Leuchtfeuer, das Riesenrad (riesenrad.js) und die wenigen Schilder. Wenige Netze, Lage kommt aus sights.js.

const TAU = Math.PI * 2;
const box = (w, h, d, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
const cyl = (r0, r1, h, n, hex, x = 0, y = 0, z = 0) => paintGeo(new THREE.CylinderGeometry(r0, r1, h, n).translate(x, y, z), hex);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);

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
  ente: { bob: 0.03, geo: () => [paintGeo(new THREE.SphereGeometry(0.2, 8, 6).scale(1.5, 0.8, 1).translate(0, 0.06, 0), '#8a7458'), paintGeo(new THREE.SphereGeometry(0.1, 7, 5).translate(0.26, 0.3, 0), '#2f6b4a'), cyl(0.05, 0.07, 0.2, 6, '#f1efe8', 0.22, 0.18), box(0.12, 0.035, 0.07, '#e0a92e', 0.39, 0.28)] },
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
    this.boote = new Boote(scene, live.boats); // alles zum Draufsteigen: js/boote.js
    if (live.wheel) this.rad = new Riesenrad({ scene, renderer, nightLights, ...live.wheel }); // js/riesenrad.js
    if (live.gluehen?.length) { this.schein = new Glimmer(live.gluehen); scene.add(this.schein.mesh); this.scheinM = this.schein.mesh.geometry.boundingSphere.center; }
    if (live.beam) this.beamBuild(scene);
    for (const b of live.beacons) nightLights.beacons.push({ ...b, p: (b.x * 0.13) % 1, s: 2 });
  }

  /** Für das Mitfahren (js/radfahrt.js) */
  radTeile() { return { rad: this.rad, podest: this.live.wheel.podest }; }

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
      const im = new THREE.InstancedMesh(teileEcken(mergeGeometries(o.geo()), true), mat, list.length);
      im.castShadow = kind !== 'ente'; im.receiveShadow = true; im.frustumCulled = false;
      const c = list.reduce((s, b) => [s[0] + b.x / list.length, s[1] + b.z / list.length], [0, 0]);
      scene.add(im);
      this.fleet.push({ im, list, bob: o.bob, x: c[0], z: c[1], r: Math.max(...list.map((b) => Math.hypot(b.x - c[0], b.z - c[1]))) + 60 });
    }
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
      fragmentShader: 'varying float vT; varying vec3 vN; varying vec3 vP; uniform float k; void main() { float d = length(vP); float e = abs(dot(normalize(vN), vP / d)); float f = 1.0 - vT; float a = k * pow(e, 2.6) * f * f * smoothstep(1.0, 22.0, d) * 0.62; gl_FragColor = vec4(vec3(1.0, 0.9, 0.7) * a, a); }',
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
    this.boote.update(dt, cam, night);
    for (const f of this.fleet) {
      const d = Math.hypot(cam.x - f.x, cam.z - f.z) - f.r;
      f.im.visible = d < 520;
      if (!f.im.visible) continue;
      f.list.forEach((b, i) => {
        let { x, z, rot } = b;
        if (b.drift) { const a = (t * (1.1 / (b.drift + 4))) + i * 2.1; x += Math.cos(a) * b.drift; z += Math.sin(a) * b.drift; rot = -a - Math.PI / 2; } // fährt langsam im Kreis
        b.nx = x; b.nz = z; // Ziel für die Fernrohre
        _e.set(Math.sin(t * 0.9 + i * 1.7) * f.bob * 0.6, rot, Math.sin(t * 0.7 + i) * f.bob * 0.35, 'YXZ');
        // draußen auf See: mit den Wellen heben und neigen; fahrende Boote ziehen Kielwasser
        let hub = 0;
        if (this.wasser && x > 556 && d < 320) { const w = this.wasser; hub = w.welle(x, z) * 0.85; const a = w.welle(x + 2.2, z); const c = w.welle(x, z + 2.2); _e.z = Math.atan2(a - hub, 3) * Math.cos(rot) - Math.atan2(c - hub, 3) * Math.sin(rot) + _e.z; _e.x += Math.atan2(c - hub, 3) * Math.cos(rot) * -0.6; if (b.drift && f.bob > 0.1 && Math.hypot(cam.x - x, cam.z - z) < 170) { const a2 = (t * (1.1 / (b.drift + 4))) + i * 2.1; const v = (1.1 * b.drift) / (b.drift + 4); w.boot(x, z, -Math.sin(a2) * v, Math.cos(a2) * v); } }
        f.im.setMatrixAt(i, _m.compose(_p.set(x, SEA + hub + Math.sin(t * 1.1 + i * 2.3) * f.bob, z), _q.setFromEuler(_e), _s.setScalar(1)));
      });
      f.im.instanceMatrix.needsUpdate = true;
    }
    this.rad?.update(dt, cam, night);
    this.schein?.update(t, night, Math.hypot(cam.x - this.scheinM.x, cam.z - this.scheinM.z) < 900);
    if (this.beam) {
      this.beam.visible = night > 0.25;
      if (this.beam.visible) { this.beam.rotation.y = t * 0.55; this.beam.material.uniforms.k.value = Math.min(1, night); }
    }
  }
}
