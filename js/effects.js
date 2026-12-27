import * as THREE from 'three';
import { imNebel } from './nebellicht.js';
import { glowTexture } from './textures.js';

// Effekte für Schäden: Rauch, Feuer, Funken, Wasser, Blätter (Partikel), kleine Trümmer
// (Splitter, Brocken, Glas), herumfliegende Teile (Stoßstangen, Laternenmasten, ...),
// Flecken am Boden (Brandflecken, Blut) und ein Lichtschein für Feuer und Explosionen.
// Alles ist vorab angelegt (feste Puffer, ein Licht), damit im Spiel nichts neu kompiliert wird.

const HIDDEN = new THREE.Matrix4().makeScale(0, 0, 0);
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _s = new THREE.Vector3();
const _c = new THREE.Color();
const _c2 = new THREE.Color();
const rnd = Math.random;

// ---------------------------------------------------------------- Texturen

function canvas(n) {
  const c = document.createElement('canvas');
  c.width = c.height = n;
  return [c, c.getContext('2d')];
}

/** Weiche, unregelmäßige Wolke (Rauch, Staub, Wasser). */
function smokeTexture() {
  const S = 64;
  const [c, g] = canvas(S);
  const img = g.createImageData(S, S);
  const grid = (n, seed) => {
    const a = [];
    let s = seed;
    for (let i = 0; i < (n + 1) * (n + 1); i++) { s = (s * 16807) % 2147483647; a.push(s / 2147483647); }
    return (x, y) => {
      const fx = x * n;
      const fy = y * n;
      const i = Math.min(n - 1, Math.floor(fx));
      const j = Math.min(n - 1, Math.floor(fy));
      const u = fx - i;
      const v = fy - j;
      const su = u * u * (3 - 2 * u);
      const sv = v * v * (3 - 2 * v);
      const k = (ii, jj) => a[jj * (n + 1) + ii];
      return (k(i, j) * (1 - su) + k(i + 1, j) * su) * (1 - sv) + (k(i, j + 1) * (1 - su) + k(i + 1, j + 1) * su) * sv;
    };
  };
  const n1 = grid(4, 11);
  const n2 = grid(9, 23);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const u = x / (S - 1);
      const v = y / (S - 1);
      const d = Math.hypot(u - 0.5, v - 0.5) * 2;
      const noise = n1(u, v) * 0.65 + n2(u, v) * 0.35;
      const edge = Math.max(0, 1 - d * (0.8 + noise * 0.45));
      const a = Math.min(1, edge * edge * (3 - 2 * edge) * (0.6 + noise * 0.7));
      const l = 215 + noise * 40;
      const o = (y * S + x) * 4;
      img.data[o] = l; img.data[o + 1] = l; img.data[o + 2] = l; img.data[o + 3] = a * 255;
    }
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Unregelmäßiger Fleck (Blut, Brandfleck). */
function blotTexture() {
  const S = 128;
  const [c, g] = canvas(S);
  g.fillStyle = 'rgba(255,255,255,0)';
  g.fillRect(0, 0, S, S);
  let s = 77;
  const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let k = 0; k < 14; k++) {
    const a = r() * Math.PI * 2;
    const d = k === 0 ? 0 : r() * 30;
    const rad = k === 0 ? 34 : 10 + r() * 18;
    const x = S / 2 + Math.cos(a) * d;
    const y = S / 2 + Math.sin(a) * d;
    const grad = g.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, 'rgba(255,255,255,0.95)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.75)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.arc(x, y, rad, 0, Math.PI * 2);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---------------------------------------------------------------- Partikel

const P_VERT = /* glsl */`
attribute vec4 aColor;
attribute float aSize;
attribute float aRot;
uniform float uScale;
varying vec4 vColor;
varying float vRot;
varying float vDepth;
void main() {
  vColor = aColor;
  vRot = aRot;
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vDepth = -mv.z;
  gl_PointSize = min(aSize * uScale / max(0.2, vDepth), 700.0);
  gl_Position = projectionMatrix * mv;
}`;

const P_FRAG = /* glsl */`
uniform sampler2D map;
uniform vec3 fogColor;
uniform float fogDensity;
uniform float uAdditive;
varying vec4 vColor;
varying float vRot;
varying float vDepth;
void main() {
  vec2 uv = gl_PointCoord - 0.5;
  float c = cos(vRot);
  float s = sin(vRot);
  uv = vec2(c * uv.x - s * uv.y, s * uv.x + c * uv.y) * 1.15 + 0.5;
  vec4 tex = texture2D(map, clamp(uv, 0.0, 1.0));
  float a = vColor.a * tex.a;
  if (a < 0.004) discard;
  vec3 col = vColor.rgb * tex.rgb;
  float f = 1.0 - exp(-fogDensity * fogDensity * vDepth * vDepth);
  if (uAdditive > 0.5) a *= 1.0 - f; else col = mix(col, fogColor, f);
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Ein Partikelsystem mit festem Puffer (tote Partikel werden durch das letzte ersetzt). */
class ParticlePool {
  constructor(scene, cap, additive, map) {
    this.cap = cap;
    this.n = 0;
    this.keep = 1;   // Anteil der Partikel, die wirklich entstehen (Einstellung „Effekte“)
    this.grow = 1;
    this.boost = 1;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 4);
    this.size = new Float32Array(cap);
    this.rot = new Float32Array(cap);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(this.col, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aRot', new THREE.BufferAttribute(this.rot, 1).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.geo = g;
    // Simulationsdaten
    this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.s0 = new Float32Array(cap);
    this.s1 = new Float32Array(cap);
    this.c0 = new Float32Array(cap * 3);
    this.c1 = new Float32Array(cap * 3);
    this.a0 = new Float32Array(cap);
    this.drag = new Float32Array(cap);
    this.acc = new Float32Array(cap);
    this.spin = new Float32Array(cap);
    this.fade = new Float32Array(cap);
    this.gy = new Float32Array(cap);
    this.mat = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
        map: { value: map }, uScale: { value: 500 }, uAdditive: { value: additive ? 1 : 0 },
      }]),
      vertexShader: P_VERT,
      fragmentShader: P_FRAG,
      transparent: true,
      depthWrite: false,
      fog: true,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.mat.uniforms.map.value = map;
    this.points = new THREE.Points(g, this.mat);
    this.points.frustumCulled = false;
    this.points.userData.effect = true; // auch in der Wohnung zeichnen (rooms.js)
    this.points.renderOrder = additive ? 6 : 5;
    scene.add(this.points);
  }

  /**
   * o: { x,y,z, vx,vy,vz, life, s0, s1, c0, c1 (THREE.Color), a, drag, acc (Auftrieb +, Schwerkraft -),
   *      spin, fade (Anteil Einblenden), gy (Bodenhöhe für Abprallen, -Infinity = keiner) }
   */
  emit(o) {
    // Effekte „Niedrig“: nur ein Teil der Partikel, dafür etwas größer und kräftiger
    if (this.keep < 1 && rnd() > this.keep) return;
    let i = this.n;
    if (i >= this.cap) i = (rnd() * this.cap) | 0; // voll: zufälliges Partikel ersetzen
    else this.n++;
    const i3 = i * 3;
    this.pos[i3] = o.x; this.pos[i3 + 1] = o.y; this.pos[i3 + 2] = o.z;
    this.vel[i3] = o.vx || 0; this.vel[i3 + 1] = o.vy || 0; this.vel[i3 + 2] = o.vz || 0;
    this.life[i] = 0;
    this.max[i] = o.life;
    this.s0[i] = o.s0 * this.grow;
    this.s1[i] = (o.s1 ?? o.s0) * this.grow;
    const c0 = o.c0;
    const c1 = o.c1 || c0;
    this.c0[i3] = c0.r; this.c0[i3 + 1] = c0.g; this.c0[i3 + 2] = c0.b;
    this.c1[i3] = c1.r; this.c1[i3 + 1] = c1.g; this.c1[i3 + 2] = c1.b;
    this.a0[i] = Math.min(1, (o.a ?? 1) * this.boost);
    this.drag[i] = o.drag ?? 1;
    this.acc[i] = o.acc ?? 0;
    this.spin[i] = o.spin ?? (rnd() - 0.5) * 1.5;
    this.rot[i] = rnd() * 6.28;
    this.fade[i] = o.fade ?? 0.12;
    this.gy[i] = o.gy ?? -Infinity;
  }

  update(dt) {
    let i = 0;
    while (i < this.n) {
      this.life[i] += dt;
      if (this.life[i] >= this.max[i]) { this.kill(i); continue; }
      const i3 = i * 3;
      const k = Math.exp(-this.drag[i] * dt);
      this.vel[i3] *= k;
      this.vel[i3 + 2] *= k;
      this.vel[i3 + 1] = this.vel[i3 + 1] * k + this.acc[i] * dt;
      this.pos[i3] += this.vel[i3] * dt;
      this.pos[i3 + 1] += this.vel[i3 + 1] * dt;
      this.pos[i3 + 2] += this.vel[i3 + 2] * dt;
      if (this.pos[i3 + 1] < this.gy[i]) {
        this.pos[i3 + 1] = this.gy[i];
        this.vel[i3 + 1] *= -0.3;
        this.vel[i3] *= 0.6;
        this.vel[i3 + 2] *= 0.6;
      }
      const t = this.life[i] / this.max[i];
      const e = 1 - (1 - t) * (1 - t);
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * e;
      this.rot[i] += this.spin[i] * dt;
      const fade = this.fade[i];
      const a = this.a0[i] * Math.min(1, fade > 0 ? t / fade : 1) * Math.pow(1 - t, 1.3);
      const i4 = i * 4;
      this.col[i4] = this.c0[i3] + (this.c1[i3] - this.c0[i3]) * t;
      this.col[i4 + 1] = this.c0[i3 + 1] + (this.c1[i3 + 1] - this.c0[i3 + 1]) * t;
      this.col[i4 + 2] = this.c0[i3 + 2] + (this.c1[i3 + 2] - this.c0[i3 + 2]) * t;
      this.col[i4 + 3] = a;
      i++;
    }
    const g = this.geo;
    g.setDrawRange(0, this.n);
    this.points.visible = this.n > 0;
    if (this.n > 0) {
      for (const [name, size] of [['position', 3], ['aColor', 4], ['aSize', 1], ['aRot', 1]]) {
        const at = g.attributes[name];
        at.clearUpdateRanges();
        at.addUpdateRange(0, this.n * size);
        at.needsUpdate = true;
      }
    }
  }

  /** Partikel i entfernen: das letzte rückt an seine Stelle. */
  kill(i) {
    const last = --this.n;
    if (i === last) return;
    const i3 = i * 3;
    const l3 = last * 3;
    for (let k = 0; k < 3; k++) {
      this.pos[i3 + k] = this.pos[l3 + k];
      this.vel[i3 + k] = this.vel[l3 + k];
      this.c0[i3 + k] = this.c0[l3 + k];
      this.c1[i3 + k] = this.c1[l3 + k];
    }
    for (let k = 0; k < 4; k++) this.col[i * 4 + k] = this.col[last * 4 + k];
    for (const a of [this.size, this.rot, this.life, this.max, this.s0, this.s1, this.a0, this.drag, this.acc, this.spin, this.fade, this.gy]) a[i] = a[last];
  }
}

// ---------------------------------------------------------------- kleine Trümmer (instanziert)

/** Kleine Teile, die herumfliegen, aufprallen, liegen bleiben und nach einer Weile verschwinden. */
class ChunkPool {
  constructor(scene, geo, mat, cap, shadow = false) {
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.userData.effect = true; // auch in der Wohnung zeichnen (rooms.js)
    this.mesh.castShadow = shadow;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.parts = [];
    for (let i = 0; i < cap; i++) {
      this.mesh.setMatrixAt(i, HIDDEN);
      this.mesh.setColorAt(i, _c.set(0xffffff));
      this.parts.push({ life: 0, max: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), q: new THREE.Quaternion(), w: new THREE.Vector3(), s: new THREE.Vector3(1, 1, 1), rest: false, gy: 0, bounce: 0.3 });
    }
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.next = 0;
    this.active = 0;
    scene.add(this.mesh);
  }

  /** o: { x,y,z, vx,vy,vz, sx,sy,sz, color, life, gy, spin } */
  emit(o) {
    const i = this.next;
    this.next = (this.next + 1) % this.parts.length;
    const p = this.parts[i];
    if (p.life <= 0) this.active++;
    this.mesh.visible = true;
    p.life = o.life ?? 6;
    p.max = p.life;
    p.p.set(o.x, o.y, o.z);
    p.v.set(o.vx || 0, o.vy || 0, o.vz || 0);
    p.q.setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6));
    const sp = o.spin ?? 12;
    p.w.set((rnd() - 0.5) * sp, (rnd() - 0.5) * sp, (rnd() - 0.5) * sp);
    p.s.set(o.sx, o.sy ?? o.sx, o.sz ?? o.sx);
    p.rest = false;
    p.gy = o.gy ?? 0;
    p.bounce = o.bounce ?? 0.3;
    this.mesh.setColorAt(i, o.color instanceof THREE.Color ? o.color : _c.set(o.color ?? 0x777777));
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    // nichts unterwegs: gar nicht erst zeichnen (spart Draw-Calls, auch im Schatten)
    if (this.active <= 0) { this.mesh.visible = false; return; }
    let alive = 0;
    this.parts.forEach((p, i) => {
      if (p.life <= 0) return;
      p.life -= dt;
      if (p.life <= 0) { this.mesh.setMatrixAt(i, HIDDEN); return; }
      alive++;
      if (!p.rest) {
        p.v.y -= 9.8 * dt;
        p.p.addScaledVector(p.v, dt);
        if (p.w.lengthSq() > 1e-4) {
          _v.copy(p.w).multiplyScalar(dt);
          const ang = _v.length();
          _q2.setFromAxisAngle(_v.divideScalar(ang), ang);
          p.q.premultiply(_q2);
        }
        const floor = p.gy + p.s.y * 0.4;
        if (p.p.y < floor) {
          p.p.y = floor;
          if (Math.abs(p.v.y) < 1.2) {
            p.v.y = 0;
            p.v.x *= Math.exp(-dt * 10);
            p.v.z *= Math.exp(-dt * 10);
            p.w.multiplyScalar(Math.exp(-dt * 8));
            if (p.v.lengthSq() < 0.02) p.rest = true;
          } else {
            p.v.y *= -p.bounce;
            p.v.x *= 0.6;
            p.v.z *= 0.6;
            p.w.multiplyScalar(0.6);
          }
        }
      }
      // am Ende kleiner werden
      const k = Math.min(1, p.life / 0.6);
      _s.copy(p.s).multiplyScalar(k);
      _m.compose(p.p, p.q, _s);
      this.mesh.setMatrixAt(i, _m);
    });
    this.active = alive;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// ---------------------------------------------------------------- große Teile (eigene Meshes)

/**
 * Starrer Körper mit Bodenkontakt über die Ecken seines Hüllquaders: Teile kippen,
 * überschlagen sich und kommen flach zur Ruhe. Am Ende sinken sie in den Boden.
 */
class Pieces {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.list = [];
    this.max = 26;
  }

  /**
   * mesh: Objekt mit Geometrie um den Schwerpunkt; o: { p, q, v, w, life, mass, onEnd, bounce }
   * Die Box (halbe Kantenlängen) wird aus der Geometrie gelesen, wenn nicht angegeben.
   */
  add(mesh, o) {
    if (this.list.length >= this.max) this.end(this.list[0]);
    let half = o.half;
    if (!half) {
      const box = new THREE.Box3();
      mesh.traverse((m) => {
        if (!m.geometry) return;
        if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
        box.union(m.geometry.boundingBox);
      });
      half = { min: box.min.clone(), max: box.max.clone() };
    }
    const size = _v.copy(half.max).sub(half.min);
    const L = Math.max(size.x, size.y, size.z, 0.2);
    const piece = {
      mesh,
      p: o.p.clone(),
      q: o.q ? o.q.clone() : new THREE.Quaternion(),
      v: o.v ? o.v.clone() : new THREE.Vector3(),
      w: o.w ? o.w.clone() : new THREE.Vector3(),
      life: o.life ?? 15,
      sink: 0,
      half,
      mass: o.mass ?? 20,
      inertia: (o.mass ?? 20) * L * L / 10,
      bounce: o.bounce ?? 0.25,
      onEnd: o.onEnd,
      rest: 0,
      onHit: o.onHit,
    };
    mesh.position.copy(piece.p);
    mesh.quaternion.copy(piece.q);
    mesh.matrixAutoUpdate = true;
    this.scene.add(mesh);
    this.list.push(piece);
    return piece;
  }

  end(piece) {
    this.scene.remove(piece.mesh);
    const i = this.list.indexOf(piece);
    if (i >= 0) this.list.splice(i, 1);
    piece.onEnd?.(piece);
  }

  update(dt) {
    const corners = [];
    for (const pc of [...this.list]) {
      pc.life -= dt;
      if (pc.life <= 0) {
        // langsam im Boden versinken, dann weg
        pc.sink += dt;
        pc.p.y -= dt * 0.5;
        pc.mesh.position.copy(pc.p);
        if (pc.sink > 2) this.end(pc);
        continue;
      }
      if (pc.rest > 1.5) continue;
      const steps = 2;
      const h = dt / steps;
      for (let s = 0; s < steps; s++) {
        pc.v.y -= 9.8 * h;
        pc.p.addScaledVector(pc.v, h);
        const wl = pc.w.length();
        if (wl > 1e-4) {
          _q2.setFromAxisAngle(_v.copy(pc.w).divideScalar(wl), wl * h);
          pc.q.premultiply(_q2);
          pc.q.normalize();
        }
        // tiefste Ecke suchen
        corners.length = 0;
        let low = null;
        let lowY = Infinity;
        const { min, max } = pc.half;
        for (let k = 0; k < 8; k++) {
          _v.set(k & 1 ? max.x : min.x, k & 2 ? max.y : min.y, k & 4 ? max.z : min.z).applyQuaternion(pc.q);
          const y = pc.p.y + _v.y;
          if (y < lowY) { lowY = y; low = _v2.copy(_v); }
        }
        const gx = pc.p.x + low.x;
        const gz = pc.p.z + low.z;
        const gy = this.world.groundHeightAt(gx, gz, lowY + 0.6);
        if (lowY < gy) {
          pc.p.y += gy - lowY;
          // Geschwindigkeit des Kontaktpunkts: v + w × r
          const r = low;
          const vcx = pc.v.x + pc.w.y * r.z - pc.w.z * r.y;
          const vcy = pc.v.y + pc.w.z * r.x - pc.w.x * r.z;
          const vcz = pc.v.z + pc.w.x * r.y - pc.w.y * r.x;
          if (vcy < 0) {
            const was = -vcy;
            // Normalstoß (n = oben): Hebel r × n = (-r.z, 0, r.x)
            const rnx = -r.z;
            const rnz = r.x;
            const k = 1 / pc.mass + (rnx * rnx + rnz * rnz) / pc.inertia;
            const j = (-(1 + pc.bounce) * vcy) / k;
            pc.v.y += j / pc.mass;
            pc.w.x += (rnx * j) / pc.inertia;
            pc.w.z += (rnz * j) / pc.inertia;
            // Reibung in der Ebene
            const vt = Math.hypot(vcx, vcz);
            if (vt > 1e-3) {
              const jt = Math.min(0.55 * j, vt * pc.mass * 0.5);
              const tx = -vcx / vt;
              const tz = -vcz / vt;
              pc.v.x += (tx * jt) / pc.mass;
              pc.v.z += (tz * jt) / pc.mass;
              // Drehmoment r × (t·jt)
              pc.w.x += (r.y * tz * jt) / pc.inertia;
              pc.w.y += ((r.z * tx - r.x * tz) * jt) / pc.inertia;
              pc.w.z += (-r.y * tx * jt) / pc.inertia;
            }
            if (was > 2.5) pc.onHit?.(pc, was);
          }
          pc.v.x *= Math.exp(-h * 1.5);
          pc.v.z *= Math.exp(-h * 1.5);
          pc.w.multiplyScalar(Math.exp(-h * 2.2));
        }
      }
      // zur Ruhe kommen
      if (pc.v.lengthSq() < 0.04 && pc.w.lengthSq() < 0.06) pc.rest += dt; else pc.rest = 0;
      pc.mesh.position.copy(pc.p);
      pc.mesh.quaternion.copy(pc.q);
    }
  }
}

// ---------------------------------------------------------------- Flecken am Boden

class Decals {
  constructor(scene, cap = 40) {
    this.mat = new THREE.MeshBasicMaterial({
      map: blotTexture(), transparent: true, depthWrite: false, opacity: 0.85,
      polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6,
    });
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), this.mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.userData.effect = true; // auch in der Wohnung zeichnen (rooms.js)
    this.mesh.renderOrder = 1;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.list = [];
    for (let i = 0; i < cap; i++) {
      this.mesh.setMatrixAt(i, HIDDEN);
      this.mesh.setColorAt(i, _c.set(0x000000));
      this.list.push({ t: 0, life: 0, s0: 0, s1: 0, grow: 1, x: 0, y: 0, z: 0, rot: 0 });
    }
    this.next = 0;
    scene.add(this.mesh);
  }

  /** color, Größe am Anfang/Ende, Wachstumszeit, Lebensdauer (Infinity = bleibt) */
  add(x, y, z, color, s0, s1, grow, life = Infinity) {
    const i = this.next;
    this.next = (this.next + 1) % this.list.length;
    Object.assign(this.list[i], { t: 0, life, s0, s1, grow, x, y: y + 0.03, z, rot: rnd() * 6.28, on: true });
    this.mesh.visible = true;
    this.mesh.setColorAt(i, _c.set(color));
    this.mesh.instanceColor.needsUpdate = true;
    return i;
  }

  update(dt) {
    let dirty = false;
    let any = false;
    this.list.forEach((d, i) => {
      if (!d.on) return;
      any = true;
      d.t += dt;
      let s = d.s0 + (d.s1 - d.s0) * Math.min(1, d.t / d.grow);
      if (d.t > d.life) {
        const k = 1 - (d.t - d.life) / 1.5;
        if (k <= 0) { d.on = false; this.mesh.setMatrixAt(i, HIDDEN); dirty = true; return; }
        s *= k;
      } else if (d.t > d.grow + 0.2) return; // fertig gewachsen: nichts mehr zu tun
      _q.setFromAxisAngle(_v.set(0, 1, 0), d.rot);
      _m.compose(_v2.set(d.x, d.y, d.z), _q, _s.set(s, 1, s));
      this.mesh.setMatrixAt(i, _m);
      dirty = true;
    });
    if (dirty) this.mesh.instanceMatrix.needsUpdate = true;
    if (!any) this.mesh.visible = false; // keine Flecken: nicht zeichnen
  }
}

// ---------------------------------------------------------------- Effekte (Schnittstelle)

// ---------------------------------------------------------------- Leuchtspur (instanziert)

const _tq = new THREE.Quaternion();
const _tz = new THREE.Vector3(0, 0, 1);
const _td = new THREE.Vector3();
const _tp = new THREE.Vector3();
const _ts = new THREE.Vector3();
const TRACER_SPEED = 330;   // m/s
const TRACER_LEN = 5;       // Länge des Leuchtstreifens (m)

/** Leuchtspuren von Kugeln: dünne, leuchtende Streifen, die von der Mündung zum Einschlag fliegen. */
class Tracers {
  constructor(scene, cap = 40) {
    const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, -0.5); // Kopf vorne (z = 0), Schweif nach hinten
    const mat = imNebel(new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    this.mesh = new THREE.InstancedMesh(geo, mat, cap);
    this.mesh.frustumCulled = false;
    this.mesh.userData.effect = true; // auch in der Wohnung zeichnen (rooms.js)
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.renderOrder = 6;
    this.list = [];
    for (let i = 0; i < cap; i++) {
      this.mesh.setMatrixAt(i, HIDDEN);
      this.mesh.setColorAt(i, _c.setRGB(0, 0, 0));
      this.list.push({ on: false, ax: 0, ay: 0, az: 0, dx: 0, dy: 0, dz: 0, len: 0, t: 0, k: 1 });
    }
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.next = 0;
    this.active = 0;
    this.mesh.visible = false;
    scene.add(this.mesh);
  }

  add(ax, ay, az, bx, by, bz, k = 1) {
    const dx = bx - ax;
    const dy = by - ay;
    const dz = bz - az;
    const len = Math.hypot(dx, dy, dz);
    if (len < 1.5) return;
    const T = this.list[this.next];
    this.next = (this.next + 1) % this.list.length;
    if (!T.on) this.active++;
    Object.assign(T, { on: true, ax, ay, az, dx: dx / len, dy: dy / len, dz: dz / len, len, t: 0, k });
    this.mesh.visible = true;
  }

  update(dt, cam) {
    if (this.active <= 0) return;
    const M = this.mesh;
    for (let i = 0; i < this.list.length; i++) {
      const T = this.list[i];
      if (!T.on) continue;
      T.t += dt;
      const head = Math.min(T.len, T.t * TRACER_SPEED);
      const tail = Math.max(0, T.t * TRACER_SPEED - TRACER_LEN);
      if (tail >= T.len) {
        T.on = false;
        this.active--;
        M.setMatrixAt(i, HIDDEN);
        continue;
      }
      _tp.set(T.ax + T.dx * head, T.ay + T.dy * head, T.az + T.dz * head);
      // Breite mit dem Abstand zur Kamera, damit der Streifen auch weit weg noch sichtbar ist
      const dc = Math.hypot(_tp.x - cam.x, _tp.y - cam.y, _tp.z - cam.z);
      const w = Math.max(0.014, dc * 0.0034) * T.k;
      _td.set(T.dx, T.dy, T.dz);
      _tq.setFromUnitVectors(_tz, _td);
      _m.compose(_tp, _tq, _ts.set(w, w, Math.max(0.05, head - tail)));
      M.setMatrixAt(i, _m);
      const f = 1 - tail / T.len;
      M.setColorAt(i, _c.setRGB(2.6 * f * T.k, 2.0 * f * T.k, 1.1 * f * T.k));
    }
    M.instanceMatrix.needsUpdate = true;
    M.instanceColor.needsUpdate = true;
    if (this.active <= 0) M.visible = false;
  }
}

const C = (hex) => new THREE.Color(hex);
const COL = {
  smokeLight: C(0xb9b9b5), smokeGrey: C(0x6d6c69), smokeDark: C(0x1c1b1a), smokeBlack: C(0x0b0b0b),
  fireCore: C(0xffd27a).multiplyScalar(2.2), fireMid: C(0xff8a2a).multiplyScalar(2.4), fireEnd: C(0x8a1c06).multiplyScalar(0.8),
  flameBody: C(0xffa63a).multiplyScalar(1.5), flameTip: C(0xc43208), flameSoot: C(0x2a1a12),
  spark: C(0xffc070).multiplyScalar(4), sparkEnd: C(0xff4a10).multiplyScalar(1.5),
  flash: C(0xfff4dc).multiplyScalar(6),
  water: C(0xdbe8f0), waterEnd: C(0xf4f8fb),
  dust: C(0xa89c88), dustEnd: C(0xc8bfae),
};

export class Effects {
  constructor(scene, world, renderer, camera) {
    this.scene = scene;
    this.world = world;
    this.renderer = renderer;
    this.camera = camera;
    const smoke = smokeTexture();
    const glow = glowTexture();
    this.soft = new ParticlePool(scene, 900, false, smoke);
    this.glow = new ParticlePool(scene, 700, true, glow);
    // Brocken/Splitter (Holz, Beton, Lack) und Glas
    this.chunks = new ChunkPool(scene, new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.1 }), 220, true);
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 1, 0.1, 0.3, 0.3, 0, 1], 3));
    tri.computeVertexNormals();
    this.shards = new ChunkPool(scene, tri, new THREE.MeshStandardMaterial({ color: 0xcfe3ee, roughness: 0.08, metalness: 0.4, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), 160);
    this.pieces = new Pieces(scene, world);
    this.decals = new Decals(scene);
    this.tracers = new Tracers(scene);
    this.muzzleT = 0;
    this.muzzlePeak = 0;
    this.muzzlePos = new THREE.Vector3();
    // ein Licht für Feuer/Explosionen (immer in der Szene, Stärke 0 = aus)
    this.light = new THREE.PointLight(0xff8a3a, 0, 26, 1.7);
    this.light.castShadow = false;
    scene.add(this.light);
    this.flashT = 0;
    this.flashPeak = 0;
    this.glowBest = 0;
    this.glowPos = new THREE.Vector3();
    this.shakeAmp = 0;
    this.shakeT = 0;
    this.shakeOffset = new THREE.Vector3();
    this.night = 0; // 0 Tag … 1 Nacht (von main.js gesetzt)
  }

  /**
   * Einstellung „Effekte“: 'low' = halb so viele Rauch-/Funkenpartikel (etwas größer, damit es
   * ähnlich dicht aussieht) und kein Lichtschein von Feuer/Explosionen; 'high' = alles.
   */
  setQuality(q) {
    const low = q === 'low';
    for (const p of [this.soft, this.glow]) {
      p.keep = low ? 0.5 : 1;
      p.grow = low ? 1.22 : 1;
      p.boost = low ? 1.2 : 1;
    }
    this.lightOn = !low;
    if (low && this.light.parent) this.scene.remove(this.light);
    else if (!low && !this.light.parent) this.scene.add(this.light);
  }

  /** Bodenhöhe (für Partikel, die aufschlagen). */
  ground(x, z, y) {
    if (this.gy != null && y > this.gy - 1) return this.gy; // Werkstatt-Halle hoch über der Karte (halls.js)
    return this.world.groundHeightAt(x, z, y + 1);
  }

  // ----- Grundbausteine

  smoke(x, y, z, o = {}) {
    const dark = o.dark ?? 0;
    _c.copy(COL.smokeLight).lerp(COL.smokeDark, Math.min(1, dark));
    if (dark > 1) _c.lerp(COL.smokeBlack, Math.min(1, dark - 1));
    _c2.copy(_c).lerp(COL.smokeGrey, 0.25);
    this.soft.emit({
      x: x + (rnd() - 0.5) * (o.spread ?? 0.3), y, z: z + (rnd() - 0.5) * (o.spread ?? 0.3),
      vx: (o.vx ?? 0) + (rnd() - 0.5) * 0.6, vy: (o.vy ?? 1.6) + rnd() * 0.8, vz: (o.vz ?? 0) + (rnd() - 0.5) * 0.6,
      life: (o.life ?? 3) * (0.8 + rnd() * 0.4), s0: o.s0 ?? 0.5, s1: (o.s1 ?? 3) * (0.8 + rnd() * 0.4),
      c0: _c, c1: _c2, a: o.a ?? 0.55, drag: o.drag ?? 0.8, acc: o.acc ?? 0.6, spin: (rnd() - 0.5) * 0.8, fade: 0.1,
    });
  }

  fire(x, y, z, o = {}) {
    const s = o.size ?? 1;
    const life = o.life ?? 1;
    const px = x + (rnd() - 0.5) * 0.5 * s;
    const pz = z + (rnd() - 0.5) * 0.5 * s;
    const vx = (o.vx ?? 0) + (rnd() - 0.5) * 0.6;
    const vz = (o.vz ?? 0) + (rnd() - 0.5) * 0.6;
    // Flammenkörper (deckend, damit Feuer auch bei Tag orange wirkt) …
    this.soft.emit({
      x: px, y, z: pz, vx, vy: 1.6 + rnd() * 1.4 * s, vz,
      life: (0.5 + rnd() * 0.35) * life, s0: 0.75 * s, s1: 0.35 * s,
      c0: COL.flameBody, c1: rnd() < 0.35 ? COL.flameSoot : COL.flameTip, a: 0.9, drag: 1.2, acc: 2.6, fade: 0.1, spin: (rnd() - 0.5) * 3,
    });
    // … und ein heller Kern
    this.glow.emit({
      x: px, y: y + 0.05, z: pz, vx, vy: 1.8 + rnd() * 1.6 * s, vz,
      life: (0.35 + rnd() * 0.3) * life, s0: 0.65 * s, s1: 0.2 * s,
      c0: COL.fireCore, c1: COL.fireEnd, a: 0.75, drag: 1.2, acc: 2.5, fade: 0.08,
    });
  }

  sparks(x, y, z, n, o = {}) {
    const gy = this.ground(x, z, y);
    for (let i = 0; i < n; i++) {
      const sp = (o.speed ?? 5) * (0.4 + rnd());
      const a = rnd() * Math.PI * 2;
      const dirx = o.dx ?? 0;
      const dirz = o.dz ?? 0;
      this.glow.emit({
        x, y, z,
        vx: Math.cos(a) * sp * 0.6 + dirx * sp, vy: (o.up ?? 2) + rnd() * 3, vz: Math.sin(a) * sp * 0.6 + dirz * sp,
        life: 0.25 + rnd() * 0.45, s0: 0.13, s1: 0.05, c0: COL.spark, c1: COL.sparkEnd, a: 1, drag: 0.6, acc: -14, gy, fade: 0,
      });
    }
  }

  /** Staubwolke am Boden (Aufprall, umfallende Teile). */
  dust(x, y, z, n = 6, size = 1.4) {
    for (let i = 0; i < n; i++) {
      this.soft.emit({
        x: x + (rnd() - 0.5) * size, y: y + 0.2, z: z + (rnd() - 0.5) * size,
        vx: (rnd() - 0.5) * 2.4, vy: 0.4 + rnd() * 0.8, vz: (rnd() - 0.5) * 2.4,
        life: 1.2 + rnd() * 1.2, s0: 0.6 * size, s1: 2.2 * size, c0: COL.dust, c1: COL.dustEnd, a: 0.35, drag: 2, acc: 0.2,
      });
    }
  }

  /** Schnee, den ein Fahrzeug aus dem Wall schiebt: Wölkchen und ein paar Brocken in Richtung (vx, vz). */
  snowSpray(x, y, z, vx, vz, n = 4, chunks = true) {
    _c.set(0xf4f7fb);
    _c2.set(0xdfe6ee);
    const gy = this.ground(x, z, y + 1);
    for (let i = 0; i < n; i++) {
      this.soft.emit({
        x: x + (rnd() - 0.5) * 0.6, y: y + rnd() * 0.3, z: z + (rnd() - 0.5) * 0.6,
        vx: vx * (0.5 + rnd() * 0.7) + (rnd() - 0.5) * 1.2, vy: 1 + rnd() * 1.8, vz: vz * (0.5 + rnd() * 0.7) + (rnd() - 0.5) * 1.2,
        life: 0.7 + rnd() * 0.6, s0: 0.25, s1: 0.9 + rnd() * 0.6, c0: _c, c1: _c2, a: 0.75, drag: 1.6, acc: -3, gy, fade: 0.05,
      });
    }
    // (Skifahren: ohne Brocken – die kleinen Würfel wirken dort wie Dreck)
    for (let i = 0; chunks && i < n >> 1; i++) {
      this.chunks.emit({
        x, y: y + 0.2, z, vx: vx * (0.4 + rnd()) + (rnd() - 0.5), vy: 1.5 + rnd() * 2, vz: vz * (0.4 + rnd()) + (rnd() - 0.5),
        sx: 0.035 + rnd() * 0.045, color: 0xf2f5fa, life: 1.2 + rnd() * 0.6, gy, spin: 6,
      });
    }
  }

  /** Wasserfontäne (abgefahrener Hydrant): ein Schwall pro Aufruf. */
  water(x, y, z, strength = 1) {
    const gy = this.ground(x, z, y);
    for (let i = 0; i < 3; i++) {
      this.soft.emit({
        x: x + (rnd() - 0.5) * 0.12, y, z: z + (rnd() - 0.5) * 0.12,
        vx: (rnd() - 0.5) * 1.6, vy: (7 + rnd() * 3) * strength, vz: (rnd() - 0.5) * 1.6,
        life: 1.4 + rnd() * 0.5, s0: 0.25, s1: 1.1, c0: COL.water, c1: COL.waterEnd, a: 0.55, drag: 0.25, acc: -9.8, gy, fade: 0.05,
      });
    }
  }

  /** Platscher: Tropfenkranz und Gischt (y = Wasseroberfläche) */
  splash(x, y, z, k = 1) {
    const n = Math.round(14 + k * 12);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rnd() * 0.4;
      const v = (1.2 + rnd() * 1.6) * Math.sqrt(k);
      this.soft.emit({
        x: x + Math.cos(a) * 0.35 * k, y: y + 0.05, z: z + Math.sin(a) * 0.35 * k,
        vx: Math.cos(a) * v, vy: (2.2 + rnd() * 3.2) * Math.sqrt(k), vz: Math.sin(a) * v,
        life: 0.8 + rnd() * 0.5, s0: 0.18 * k, s1: 0.7 * k, c0: COL.waterEnd, c1: COL.water, a: 0.6, drag: 0.3, acc: -9.8, gy: y - 0.1, fade: 0.05,
      });
    }
  }

  /** Schwimmzug: kleine Spritzer und etwas Schaum, der auf dem Wasser liegen bleibt (vx, vz = Fahrt der Figur) */
  stroke(x, y, z, k = 1, vx = 0, vz = 0) {
    const n = Math.round(4 + k * 7);
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2;
      const v = 0.3 + rnd() * 0.7;
      this.soft.emit({
        x: x + (rnd() - 0.5) * 0.22, y: y + 0.02, z: z + (rnd() - 0.5) * 0.22,
        vx: vx * 0.5 + Math.cos(a) * v, vy: (0.7 + rnd() * 1.3) * (0.6 + 0.6 * k), vz: vz * 0.5 + Math.sin(a) * v,
        life: 0.4 + rnd() * 0.25, s0: 0.05 + 0.05 * k, s1: 0.2 + 0.16 * k, c0: COL.waterEnd, c1: COL.water, a: 0.55, drag: 0.8, acc: -9.8, gy: y - 0.05, fade: 0.04,
      });
    }
    for (let i = 0; i < 3; i++) {
      this.soft.emit({
        x: x + (rnd() - 0.5) * 0.35, y: y + 0.03, z: z + (rnd() - 0.5) * 0.35, vx: vx * 0.12, vy: 0, vz: vz * 0.12,
        life: 0.9 + rnd() * 0.7, s0: 0.14 + 0.1 * k, s1: 0.5 + 0.35 * k, c0: COL.waterEnd, c1: COL.water, a: 0.24, drag: 1.5, acc: 0, gy: y - 1, fade: 0.12,
      });
    }
  }

  /** Blätter (Hecke) */
  leaves(x, y, z, n = 14, color = 0x3f6a2e) {
    _c.set(color);
    _c2.copy(_c).multiplyScalar(0.8);
    const gy = this.ground(x, z, y);
    for (let i = 0; i < n; i++) {
      this.soft.emit({
        x: x + (rnd() - 0.5) * 1.2, y: y + rnd() * 0.8, z: z + (rnd() - 0.5) * 1.2,
        vx: (rnd() - 0.5) * 4, vy: 1 + rnd() * 2.5, vz: (rnd() - 0.5) * 4,
        life: 1.6 + rnd() * 1.4, s0: 0.22, s1: 0.18, c0: _c, c1: _c2, a: 0.95, drag: 2.2, acc: -3, gy, spin: (rnd() - 0.5) * 8, fade: 0.02,
      });
    }
  }

  /** Brocken: n Stück, Farbe(n), Größe, Grundgeschwindigkeit */
  debris(x, y, z, n, o = {}) {
    const gy = this.ground(x, z, y);
    const colors = Array.isArray(o.color) ? o.color : [o.color ?? 0x777777];
    for (let i = 0; i < n; i++) {
      const s = (o.size ?? 0.12) * (0.5 + rnd());
      const sp = (o.speed ?? 4) * (0.3 + rnd());
      const a = rnd() * Math.PI * 2;
      this.chunks.emit({
        x: x + (rnd() - 0.5) * (o.spread ?? 0.4), y: y + rnd() * (o.spreadY ?? 0.3), z: z + (rnd() - 0.5) * (o.spread ?? 0.4),
        vx: Math.cos(a) * sp + (o.vx ?? 0), vy: (o.up ?? 3) * (0.4 + rnd()), vz: Math.sin(a) * sp + (o.vz ?? 0),
        sx: s * (o.long ?? 1), sy: s * (o.flat ?? 1), sz: s,
        color: colors[(rnd() * colors.length) | 0], life: (o.life ?? 8) * (0.7 + rnd() * 0.6), gy,
      });
    }
  }

  /** Glassplitter: dir = Richtung nach außen (xz) */
  glass(x, y, z, n = 20, dx = 0, dz = 0, carV = null) {
    const gy = this.ground(x, z, y);
    for (let i = 0; i < n; i++) {
      const out = rnd() < 0.6 ? 1 : -0.5;
      const sp = 1 + rnd() * 2.4;
      this.shards.emit({
        x: x + (rnd() - 0.5) * 0.5, y: y + (rnd() - 0.5) * 0.3, z: z + (rnd() - 0.5) * 0.5,
        vx: dx * sp * out + (rnd() - 0.5) * 1.6 + (carV?.x ?? 0) * 0.8, vy: rnd() * 1.8, vz: dz * sp * out + (rnd() - 0.5) * 1.6 + (carV?.z ?? 0) * 0.8,
        sx: 0.025 + rnd() * 0.04, color: 0xffffff, life: 12 + rnd() * 6, gy, bounce: 0.15, spin: 20,
      });
    }
  }

  /** Leuchtpunkt für das Feuerlicht in diesem Bild melden (das stärkste nahe Feuer gewinnt). */
  fireGlow(x, y, z, strength) {
    const cam = this.camera.position;
    const d = Math.hypot(x - cam.x, z - cam.z);
    const score = strength / (1 + d * 0.05);
    if (score > this.glowBest) {
      this.glowBest = score;
      this.glowPos.set(x, y, z);
      this.glowStrength = strength;
    }
  }

  flash(x, y, z, peak) {
    this.light.position.set(x, y, z);
    this.flashPeak = peak;
    this.flashT = 0.45;
  }

  shake(amount) {
    this.shakeAmp = Math.min(1.2, Math.max(this.shakeAmp, amount));
  }

  /** Explosion eines Autos / einer Zapfsäule. scale ~1 */
  explosion(x, y, z, scale = 1, colors = [0x222222]) {
    // Blitz
    this.glow.emit({ x, y: y + 0.5, z, life: 0.35, s0: 9 * scale, s1: 14 * scale, c0: COL.flash, c1: COL.fireMid, a: 1, drag: 0, acc: 0, fade: 0 });
    // Feuerball
    for (let i = 0; i < 46 * scale; i++) {
      const a = rnd() * Math.PI * 2;
      const up = rnd();
      const sp = (3 + rnd() * 7) * scale;
      this.glow.emit({
        x: x + (rnd() - 0.5), y: y + 0.4 + rnd() * 0.8, z: z + (rnd() - 0.5),
        vx: Math.cos(a) * sp * (1 - up * 0.5), vy: 2 + up * 8 * scale, vz: Math.sin(a) * sp * (1 - up * 0.5),
        life: 0.6 + rnd() * 0.8, s0: (2 + rnd() * 2.2) * scale, s1: (0.8 + rnd()) * scale,
        c0: COL.fireCore, c1: COL.fireEnd, a: 0.95, drag: 2.6, acc: 3, fade: 0.05,
      });
      if (i % 2 === 0) {
        this.soft.emit({
          x: x + (rnd() - 0.5), y: y + 0.4 + rnd() * 0.8, z: z + (rnd() - 0.5),
          vx: Math.cos(a) * sp * 0.8, vy: 2 + up * 7 * scale, vz: Math.sin(a) * sp * 0.8,
          life: 0.7 + rnd() * 0.7, s0: (1.8 + rnd() * 1.8) * scale, s1: (2.6 + rnd()) * scale,
          c0: COL.flameBody, c1: COL.flameSoot, a: 0.85, drag: 2.4, acc: 2.5, fade: 0.04,
        });
      }
    }
    // dunkle Rauchwolke
    for (let i = 0; i < 34 * scale; i++) {
      const a = rnd() * Math.PI * 2;
      const sp = (1 + rnd() * 4) * scale;
      this.smoke(x + Math.cos(a) * 0.8, y + 0.6 + rnd() * 1.5, z + Math.sin(a) * 0.8, {
        vx: Math.cos(a) * sp, vy: 2.5 + rnd() * 4, vz: Math.sin(a) * sp, dark: 1.6,
        life: 4.5, s0: 2 * scale, s1: 7 * scale, a: 0.7, drag: 1.4, acc: 0.8, spread: 1.2,
      });
    }
    this.sparks(x, y + 0.6, z, 50 * scale, { speed: 12 * scale, up: 6 });
    // Blechfetzen (flach) und ein paar Brocken
    this.debris(x, y + 0.6, z, Math.round(20 * scale), { color: colors, size: 0.2, flat: 0.18, long: 1.5, speed: 9 * scale, up: 9, life: 14, spread: 1.2 });
    this.debris(x, y + 0.6, z, Math.round(10 * scale), { color: colors, size: 0.09, speed: 7 * scale, up: 7, life: 12, spread: 1 });
    this.dust(x, y, z, 10, 3 * scale);
    this.decals.add(x, this.ground(x, z, y), z, 0x090807, 1.5 * scale, 6.5 * scale, 0.25);
    this.flash(x, y + 1.5, z, 900 * scale);
    const cam = this.camera.position;
    const d = Math.hypot(x - cam.x, y - cam.y, z - cam.z);
    this.shake(Math.max(0, 1 - d / 60) * 1.1 * scale);
  }

  /**
   * Treffer an einer Person: feiner, dunkler Sprühnebel in Schussrichtung (dezent) und
   * gelegentlich ein kleiner Fleck am Boden. k: Stärke 0..1,5
   */
  bloodHit(x, y, z, dx, dy, dz, k = 1) {
    _c.set(0x5a0a0a);
    _c2.set(0x2a0505);
    const n = 3 + Math.round(k * 3);
    for (let i = 0; i < n; i++) {
      const sp = 0.8 + rnd() * 1.6;
      this.soft.emit({
        x, y, z,
        vx: dx * sp + (rnd() - 0.5) * 0.9, vy: dy * sp + (rnd() - 0.3) * 0.9, vz: dz * sp + (rnd() - 0.5) * 0.9,
        life: 0.28 + rnd() * 0.25, s0: 0.06, s1: 0.22 + k * 0.1, c0: _c, c1: _c2, a: 0.75, drag: 3, acc: -4, fade: 0.02,
      });
    }
    if (rnd() < 0.35 + k * 0.2) {
      const gx = x + dx * (0.3 + rnd() * 0.6);
      const gz = z + dz * (0.3 + rnd() * 0.6);
      this.decals.add(gx, this.ground(gx, gz, y), gz, 0x3a0505, 0.05, 0.22 + k * 0.12, 0.4, 14);
    }
  }

  /**
   * Einschlag einer Kugel. d = Schussrichtung; surf: 'metal' | 'wood' | 'stone' | 'dirt' | 'snow' |
   * 'water' | 'flesh' (Personen: Blut kommt vom Treffer selbst).
   */
  bulletImpact(x, y, z, dx, dy, dz, surf) {
    if (surf === 'flesh') return;
    if (surf === 'water') {
      _c.set(0xdde8ee);
      for (let i = 0; i < 5; i++) {
        this.soft.emit({
          x, y: y + 0.02, z, vx: (rnd() - 0.5) * 0.8, vy: 2.2 + rnd() * 1.8, vz: (rnd() - 0.5) * 0.8,
          life: 0.5 + rnd() * 0.3, s0: 0.08, s1: 0.3, c0: _c, a: 0.6, drag: 0.6, acc: -9.8, fade: 0.02,
        });
      }
      return;
    }
    if (surf === 'metal') {
      for (let i = 0; i < 4; i++) {
        const sp = 2 + rnd() * 4;
        this.glow.emit({
          x, y, z,
          vx: -dx * sp * 0.6 + (rnd() - 0.5) * sp, vy: (rnd() - 0.2) * sp, vz: -dz * sp * 0.6 + (rnd() - 0.5) * sp,
          life: 0.12 + rnd() * 0.18, s0: 0.07, s1: 0.03, c0: COL.spark, c1: COL.sparkEnd, a: 1, drag: 0.5, acc: -12, fade: 0,
        });
      }
      return;
    }
    const col = surf === 'wood' ? 0x6b4a2e : surf === 'snow' ? 0xf2f5fa : surf === 'dirt' ? 0x8a7a5e : 0x9a958c;
    _c.set(col);
    _c2.copy(_c).lerp(COL.dustEnd, 0.4);
    // Staubwölkchen gegen die Schussrichtung
    for (let i = 0; i < 3; i++) {
      const sp = 0.6 + rnd() * 1.4;
      this.soft.emit({
        x, y, z,
        vx: -dx * sp + (rnd() - 0.5) * 0.6, vy: -dy * sp + 0.3 + rnd() * 0.5, vz: -dz * sp + (rnd() - 0.5) * 0.6,
        life: 0.5 + rnd() * 0.5, s0: 0.08, s1: 0.45 + rnd() * 0.3, c0: _c, c1: _c2, a: surf === 'snow' ? 0.7 : 0.45, drag: 2.5, acc: 0.2, fade: 0.03,
      });
    }
    // ein paar Splitter
    const gy = this.ground(x, z, y);
    const n = surf === 'snow' ? 0 : 2;
    for (let i = 0; i < n; i++) {
      const sp = 1.5 + rnd() * 2;
      this.chunks.emit({
        x, y, z, vx: -dx * sp + (rnd() - 0.5) * 2, vy: 1 + rnd() * 2, vz: -dz * sp + (rnd() - 0.5) * 2,
        sx: 0.025 + rnd() * 0.02, color: col, life: 1.8 + rnd(), gy, spin: 20,
      });
    }
  }

  // ----- Waffen

  /** Mündungsfeuer: kurzer, heller Blitz mit Flammenzungen in Schussrichtung und etwas Rauch. */
  muzzleFlash(x, y, z, dx, dy, dz, k = 1) {
    this.glow.emit({ x, y, z, life: 0.055, s0: 0.6 * k, s1: 0.22 * k, c0: COL.flash, c1: COL.fireMid, a: 1, drag: 0, acc: 0, fade: 0, spin: 0 });
    for (let i = 0; i < 3; i++) {
      const sp = (4 + rnd() * 6) * k;
      this.glow.emit({
        x: x + dx * 0.05, y: y + dy * 0.05, z: z + dz * 0.05,
        vx: dx * sp + (rnd() - 0.5) * 0.8, vy: dy * sp + (rnd() - 0.5) * 0.8, vz: dz * sp + (rnd() - 0.5) * 0.8,
        life: 0.04 + rnd() * 0.035, s0: 0.24 * k, s1: 0.05, c0: COL.fireCore, c1: COL.fireMid, a: 0.95, drag: 6, acc: 0, fade: 0,
      });
    }
    if (rnd() < 0.6) {
      this.soft.emit({
        x, y, z, vx: dx * 0.9 + (rnd() - 0.5) * 0.3, vy: 0.25 + dy * 0.9, vz: dz * 0.9 + (rnd() - 0.5) * 0.3,
        life: 0.7 + rnd() * 0.4, s0: 0.07 * k, s1: 0.5 * k, c0: COL.smokeLight, c1: COL.smokeGrey, a: 0.16, drag: 2.2, acc: 0.35, fade: 0.05,
      });
    }
    // Lichtblitz (nur bei Effekte „Hoch“)
    if (this.lightOn !== false) {
      this.muzzleT = 0.06;
      this.muzzlePeak = 16 * k;
      this.muzzlePos.set(x, y, z);
    }
  }

  /**
   * Auspuffflamme (Pops & Bangs): kurze, spitze Stichflamme aus dem Endrohr in Richtung d.
   * Fährt mit dem Auto mit (vx/vz = Geschwindigkeit des Autos). k: Größe.
   */
  backfire(x, y, z, dx, dy, dz, k, vx = 0, vz = 0) {
    // Flammenzunge: deckend orange (auch bei Tag gut zu sehen), nach hinten schmaler, darin ein heller Kern
    for (let i = 0; i < 7; i++) {
      const u = i / 6;
      const at = 0.06 + u * 0.62 * k;
      const sp = (1 + u * 3.5 + rnd()) * k;
      const o = {
        x: x + dx * at, y: y + dy * at, z: z + dz * at,
        vx: vx + dx * sp + (rnd() - 0.5) * 0.6, vy: dy * sp + (rnd() - 0.3) * 0.6, vz: vz + dz * sp + (rnd() - 0.5) * 0.6,
        life: 0.09 + rnd() * 0.05, s0: (0.5 - 0.22 * u) * k, s1: (0.34 - 0.2 * u) * k,
        c0: COL.flameBody, c1: COL.flameTip, a: 1, drag: 0.4, acc: 0.8, fade: 0,
      };
      this.soft.emit(o);
      if (i < 5) this.glow.emit({ ...o, s0: o.s0 * 0.85, s1: o.s1 * 0.5, c0: i < 2 ? COL.flash : COL.fireCore, c1: COL.fireMid, a: 0.95 });
    }
    this.glow.emit({ x: x + dx * 0.05, y, z: z + dz * 0.05, vx, vz, life: 0.06, s0: 0.8 * k, s1: 0.35 * k, c0: COL.fireMid, c1: COL.fireEnd, a: 0.8, drag: 0, acc: 0, fade: 0, spin: 0 });
    if (rnd() < 0.35) {
      this.soft.emit({
        x: x + dx * 0.2, y, z: z + dz * 0.2, vx: vx * 0.6 + dx, vy: 0.3, vz: vz * 0.6 + dz,
        life: 0.5 + rnd() * 0.3, s0: 0.12 * k, s1: 0.7 * k, c0: COL.smokeGrey, c1: COL.smokeLight, a: 0.16, drag: 2, acc: 0.4, fade: 0.1,
      });
    }
    if (this.lightOn !== false) {
      this.muzzleT = 0.06;
      this.muzzlePeak = 11 * k;
      this.muzzlePos.set(x + dx * 0.4, y + 0.1, z + dz * 0.4);
    }
  }

  /** Ausgeworfene Hülse (Messing) bzw. Schrotpatrone (rot). */
  casing(x, y, z, vx, vy, vz, shell = false) {
    this.chunks.emit({
      x, y, z, vx, vy, vz,
      sx: shell ? 0.02 : 0.009, sy: shell ? 0.02 : 0.009, sz: shell ? 0.055 : 0.026,
      color: shell ? 0xa8231c : 0xc9a24a, life: 3 + rnd(), gy: this.ground(x, z, y), bounce: 0.4, spin: 28,
    });
  }

  /** Leuchtspur von a nach b (k = Stärke). */
  tracer(ax, ay, az, bx, by, bz, k = 1) {
    this.tracers.add(ax, ay, az, bx, by, bz, k);
  }

  /** Blutfleck (dezent): wächst langsam, verschwindet nach life Sekunden */
  blood(x, y, z, size = 1.1, life = 12) {
    this.decals.add(x, y, z, 0x3a0505, 0.2, size, 2.5, life);
  }

  /** Für den ersten Aufruf alle Shader einmal benutzen (kein Ruckeln beim ersten Unfall). */
  warmUp() {
    this.soft.emit({ x: 0, y: -500, z: 0, life: 0.1, s0: 0.01, c0: COL.dust });
    this.glow.emit({ x: 0, y: -500, z: 0, life: 0.1, s0: 0.01, c0: COL.dust });
    this.chunks.emit({ x: 0, y: -500, z: 0, sx: 0.01, life: 0.1, gy: -600 });
    this.shards.emit({ x: 0, y: -500, z: 0, sx: 0.01, life: 0.1, gy: -600 });
  }

  update(dt) {
    this.soft.update(dt);
    this.glow.update(dt);
    this.chunks.update(dt);
    this.shards.update(dt);
    this.pieces.update(dt);
    this.decals.update(dt);
    const cam = this.camera;
    this.tracers.update(dt, cam.position);
    // Punktgröße: Bildschirmhöhe / Sichtfeld
    const h = this.renderer.domElement.height;
    const scale = (h * 0.5) / Math.tan((cam.fov * Math.PI) / 360);
    this.soft.mat.uniforms.uScale.value = scale;
    this.glow.mat.uniforms.uScale.value = scale;
    // Feuerlicht: Blitz + flackerndes Feuer
    let I = 0;
    if (this.flashT > 0) {
      this.flashT -= dt;
      I = this.flashPeak * (0.45 + 0.55 * this.night) * Math.max(0, this.flashT / 0.45) ** 2;
    }
    // Mündungsblitz (kurz, nachts deutlich heller)
    if (this.muzzleT > 0) {
      this.muzzleT -= dt;
      const mI = this.muzzlePeak * (0.35 + 0.65 * this.night) * Math.max(0, this.muzzleT / 0.06);
      if (mI > I) {
        I = mI;
        this.light.position.copy(this.muzzlePos);
      }
    }
    if (this.glowBest > 0) {
      const flick = 0.8 + Math.sin(performance.now() * 0.023) * 0.12 + rnd() * 0.15;
      // bei Tag kaum sichtbar, nachts ein deutlicher Schein
      const fI = Math.min(90, this.glowStrength * (12 + 30 * this.night)) * flick;
      if (fI > I) {
        I = Math.max(I, fI);
        if (this.flashT <= 0) this.light.position.copy(this.glowPos);
      }
    }
    this.light.intensity = I;
    this.glowBest = 0;
    // Kamerawackeln
    if (this.shakeAmp > 0.001) {
      this.shakeT += dt * 38;
      const a = this.shakeAmp * 0.35;
      this.shakeOffset.set(Math.sin(this.shakeT * 1.3) * a, Math.sin(this.shakeT * 1.7 + 1) * a * 0.7, Math.sin(this.shakeT * 1.1 + 2) * a);
      this.shakeAmp *= Math.exp(-dt * 4);
    } else {
      this.shakeOffset.set(0, 0, 0);
      this.shakeAmp = 0;
    }
  }
}

export { HIDDEN };
