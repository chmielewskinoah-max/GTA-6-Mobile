import * as THREE from 'three';
import { WIND } from './nature.js';
import { WET } from './wet.js';
import { snowCover } from './terrain.js';
import { CITY_EDGE } from './layout.js';
import { NEU } from './city/flag.js';

// Wetter: klar, wolkig, bedeckt, Niesel, Regen, Gewitter und Nebel in der Stadt und auf dem Land;
// im Skigebiet stattdessen Schneefall bis Schneesturm. Zwei Wetterlagen (Tal und Berge) laufen
// unabhängig, dazwischen wird überblendet.
//
// Gezeichnet wird alles mit einem einzigen Teilchenfeld, das der Kamera folgt: Die Lage jedes
// Tropfens rechnet der Vertex-Shader, der Prozessor setzt nur ein paar Zahlen je Bild. Unter
// Dächern und Brücken bleibt es trocken (Raster mit Dachhöhen aus world.coverGrid).

const BOX = new THREE.Vector3(20, 12, 20); // Kasten um die Kamera
const COVER = 32;                          // Dachraster: 32 × 32 m
const MAX = 5200;                          // Teilchen im Puffer
const SPLASH_EVERY = 7;                    // jedes siebte Teilchen ist ein Spritzer am Boden

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const rnd = (a, b) => a + Math.random() * (b - a);

// cloud Bewölkung, dark wie dunkel, fall Niederschlag, fog zusätzlicher Dunst, wind Wind, bolt Blitze;
// t = Dauer in Sekunden, next = mögliche Folgen mit Gewicht
const KINDS = {
  clear: { cloud: 0, dark: 0, fall: 0, fog: 0, wind: 0, t: [200, 360], next: { fair: 6, fog: 1.5, cloudy: 1 } },
  fair: { cloud: 0.35, dark: 0.05, fall: 0, fog: 0.05, wind: 0.12, t: [130, 240], next: { clear: 5, cloudy: 5 } },
  cloudy: { cloud: 0.85, dark: 0.3, fall: 0, fog: 0.35, wind: 0.25, t: [50, 110], next: { fair: 5, drizzle: 3, rain: 4 } },
  drizzle: { cloud: 0.9, dark: 0.38, fall: 0.32, fog: 0.75, wind: 0.2, t: [70, 130], next: { rain: 2.5, cloudy: 2, fair: 5 } },
  rain: { cloud: 1, dark: 0.58, fall: 0.78, fog: 0.95, wind: 0.4, t: [80, 150], next: { storm: 3, drizzle: 2, cloudy: 2, fair: 3 } },
  storm: { cloud: 1, dark: 0.85, fall: 1, fog: 1.25, wind: 1, bolt: 1, t: [80, 150], next: { rain: 2, cloudy: 3, fair: 4 } },
  fog: { cloud: 0.5, dark: 0.1, fall: 0, fog: 4.2, wind: 0, t: [80, 150], next: { fair: 6, clear: 3 } },
};
// im Gebirge ist die Sicht bei Schnee schlechter
const SKI_FOG = { drizzle: 1.0, rain: 1.6, storm: 3.4 };
const LABEL = {
  city: { clear: 'Klar', fair: 'Heiter', cloudy: 'Bedeckt', drizzle: 'Nieselregen', rain: 'Regen', storm: 'Gewitter', fog: 'Nebel' },
  ski: { clear: 'Klar', fair: 'Heiter', cloudy: 'Bedeckt', drizzle: 'Leichter Schneefall', rain: 'Schneefall', storm: 'Schneesturm', fog: 'Nebel' },
};
const FIXED = { off: 'clear', rain: 'rain', storm: 'storm', fog: 'fog' };
const FIELDS = ['cloud', 'dark', 'fall', 'fog', 'wind'];
const RATE = { cloud: 0.10, dark: 0.10, fall: 0.16, fog: 0.09, wind: 0.14 };

const VERT = /* glsl */`
attribute vec4 aSeed;
attribute vec3 aQ;            // Ecke x −1/1, y −1/1, z Art (0 Tropfen/Flocke, 1 Spritzer)
uniform vec3 uCenter, uBox, uShift, uVel, uPlane, uCam;
uniform float uSnow, uTime, uPx, uCity;
uniform sampler2D uCover;
uniform vec3 uCov;
varying vec2 vUv;
varying float vA, vKind;
float roof(vec2 p) {
  vec2 c = (p - uCov.xy) / uCov.z;
  if (c.x <= 0.0 || c.y <= 0.0 || c.x >= 1.0 || c.y >= 1.0) return -1000.0;
  return texture2D(uCover, c).r;
}
void main() {
  vUv = aQ.xy;
  vKind = aQ.z;
  vA = 0.0;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vec3 s = aSeed.xyz;
  float w = aSeed.w;
  if (aQ.z > 0.5) {
    if (uSnow > 0.5) return;
    // Spritzer: Ring auf dem Boden, in jedem Durchlauf an einer neuen Stelle
    float tt = uTime * (2.2 + w) + s.y * 40.0;
    float t = fract(tt);
    float n = floor(tt);
    vec2 q = s.xz + fract(vec2(n * 0.3719, n * 0.7177));
    vec2 b = uBox.xz * 0.8;
    vec2 p = uCenter.xz + (fract(q - uCenter.xz / b) - 0.5) * b;
    vec2 road = abs(mod(p + 25.0, 50.0) - 25.0);
    float y = uCity > 0.5 ? (min(road.x, road.y) < 6.0 ? 0.02 : 0.17) : uPlane.x + dot(uPlane.yz, p - uCenter.xz) + 0.05;
    if (roof(p) > y + 0.6) return;
    float r = 0.03 + 0.12 * t;
    float d = distance(p, uCam.xz);
    vA = (1.0 - t) * 0.5 * (1.0 - smoothstep(6.0, 12.0, d));
    gl_Position = projectionMatrix * viewMatrix * vec4(p.x + aQ.x * r, y, p.y + aQ.y * r, 1.0);
    return;
  }
  vec3 q = s + uShift * vec3(1.0, 0.8 + 0.4 * w, 1.0);
  vec3 p = uCenter + (fract(q - uCenter / uBox) - 0.5) * uBox;
  p.xz += uSnow * 0.3 * vec2(sin(uTime * (0.9 + w) + w * 40.0), cos(uTime * (0.8 + w * 0.7) + w * 63.0));
  if (p.y < roof(p.xz)) return;
  vec3 mv = (viewMatrix * vec4(p, 1.0)).xyz;
  float dist = length(mv);
  vec3 rel = abs(p - uCenter) / (uBox * 0.5);
  float edge = 1.0 - smoothstep(0.72, 1.0, max(rel.x, max(rel.y, rel.z)));
  float size = mix(0.0055, 0.012 + 0.026 * w * w, uSnow);
  float half_ = max(size, dist * uPx * 0.62);
  vA = edge * smoothstep(0.7, 2.2, dist) * max(0.4, size / half_);
  vec3 along = (viewMatrix * vec4(uVel * vec3(1.0, 0.8 + 0.4 * w, 1.0), 0.0)).xyz * mix(0.028, 0.012, uSnow);
  vec3 dir = mv / dist;
  vec3 side = cross(along, dir) + vec3(1e-4, 0.0, 0.0);
  side = normalize(side);
  vec3 up = cross(dir, side);
  mv += side * aQ.x * half_ + up * aQ.y * half_ + along * aQ.y * 0.5;
  gl_Position = projectionMatrix * vec4(mv, 1.0);
}`;

const FRAG = /* glsl */`
uniform vec3 uColor;
uniform float uSnow, uAlpha;
varying vec2 vUv;
varying float vA, vKind;
void main() {
  float r = length(vUv);
  float a;
  if (vKind > 0.5) a = smoothstep(0.55, 0.8, r) * (1.0 - smoothstep(0.85, 1.0, r));
  else a = mix((1.0 - vUv.x * vUv.x) * (1.0 - vUv.y * vUv.y), 1.0 - smoothstep(0.35, 1.0, r), uSnow);
  a *= vA * uAlpha;
  if (a < 0.004) discard;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/** Ein Blitz: gezacktes Band mit Ästen, nur für einen Augenblick sichtbar. */
class Bolt {
  constructor(scene) {
    this.pos = new Float32Array(40 * 6 * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 5.4, 7), transparent: true, opacity: 0, fog: false, side: THREE.DoubleSide, depthWrite: false });
    this.mesh = new THREE.Mesh(this.geo, this.mat);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.userData.outdoor = true;
    scene.add(this.mesh);
  }

  strike(cam, ang, dist, top, ground) {
    const x = cam.x + Math.sin(ang) * dist;
    const z = cam.z + Math.cos(ang) * dist;
    const sx = Math.cos(ang);
    const sz = -Math.sin(ang);
    const P = this.pos;
    let n = 0;
    const seg = (a, b, w0, w1) => {
      const v = [[a, -w0], [a, w0], [b, w1], [a, -w0], [b, w1], [b, -w1]];
      for (const [q, w] of v) { P[n++] = x + sx * (q[0] + w); P[n++] = q[1]; P[n++] = z + sz * (q[0] + w); }
    };
    const arm = (x0, y0, y1, steps, w, drift, fork) => {
      let p = [x0, y0];
      for (let i = 1; i <= steps && n < P.length - 18; i++) {
        const q = [p[0] + rnd(-1, 1) * (y0 - y1) / steps * 0.75 + drift, y0 + ((y1 - y0) * i) / steps];
        const k = 1 - (i / steps) * 0.6;
        seg(p, q, w * (k + 0.05), w * k);
        if (fork && i > 2 && i < steps - 2 && Math.random() < 0.3) arm(q[0], q[1], q[1] - (y0 - y1) * rnd(0.15, 0.32), 5, w * 0.45, rnd(-1, 1) * 9, false);
        p = q;
      }
    };
    arm(0, top, ground, 15, dist * 0.0032, 0, true);
    this.geo.setDrawRange(0, n / 3);
    this.geo.attributes.position.needsUpdate = true;
  }
}

export class Weather {
  constructor({ scene, world, camera, dayNight, player, nature, ambience, traffic, npcs, carCtl, fx }) {
    Object.assign(this, { scene, world, camera, dayNight, player, nature, ambience, traffic, npcs, carCtl, fx });
    this.mode = 'auto';
    this.quality = 1;
    this.city = this.region('city', 'clear', 170);
    this.ski = this.region('ski', 'fair', 110);
    this.now = { cloud: 0, dark: 0, fall: 0, fog: 0, wind: 0 }; // hier an der Kamera
    this.snow = 0;      // Anteil Schnee (0 Regen … 1 Schnee)
    this.wet = 0;       // Nässe der Straßen
    this.bow = 0;       // Regenbogen
    this.flash = 0;
    this.boltT = 8;
    this.boltAge = 9;
    this.thunders = [];
    this.fast = 0;      // nach dem Umschalten im Menü schneller überblenden
    this.time = 0;
    this.gust = new THREE.Vector2();
    this.shift = new THREE.Vector3();
    this.camV = new THREE.Vector3();
    this.lastCam = camera.position.clone();
    this.slow = 0;
    this.spray = 0;
    this.coverAt = [1e9, 1e9];
    dayNight.wx = { cloud: 0, dark: 0, fog: 0, flash: 0, bow: 0 };
    this.build();
    this.bolt = new Bolt(scene);
  }

  region(id, kind, t) {
    const r = { id, kind, t, v: {} };
    for (const f of FIELDS) r.v[f] = KINDS[kind][f];
    return r;
  }

  build() {
    const g = new THREE.BufferGeometry();
    const seed = new Float32Array(MAX * 4 * 4);
    const q = new Float32Array(MAX * 4 * 3);
    const idx = new Uint16Array(MAX * 6); // (höchstens 65 535 Ecken = 16 383 Teilchen)
    const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let i = 0; i < MAX; i++) {
      const s = [Math.random(), Math.random(), Math.random(), Math.random()];
      for (let k = 0; k < 4; k++) {
        seed.set(s, (i * 4 + k) * 4);
        q.set([corners[k][0], corners[k][1], i % SPLASH_EVERY === 0 ? 1 : 0], (i * 4 + k) * 3);
      }
      idx.set([0, 1, 2, 0, 2, 3].map((v) => v + i * 4), i * 6);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 4 * 3), 3)); // (three erwartet es)
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    g.setAttribute('aQ', new THREE.BufferAttribute(q, 3));
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    this.cover = new Float32Array(COVER * COVER).fill(-1000);
    this.coverTex = new THREE.DataTexture(this.cover, COVER, COVER, THREE.RedFormat, THREE.FloatType);
    this.coverTex.minFilter = this.coverTex.magFilter = THREE.NearestFilter;
    this.coverTex.needsUpdate = true;
    this.u = {
      uCenter: { value: new THREE.Vector3() }, uBox: { value: BOX }, uShift: { value: this.shift }, uVel: { value: new THREE.Vector3() },
      uPlane: { value: new THREE.Vector3() }, uCam: { value: new THREE.Vector3() },
      uSnow: { value: 0 }, uTime: { value: 0 }, uPx: { value: 0.002 }, uCity: { value: 1 }, uAlpha: { value: 0.4 },
      uCover: { value: this.coverTex }, uCov: { value: new THREE.Vector3(0, 0, COVER) }, uColor: { value: new THREE.Color(1, 1, 1) },
    };
    this.field = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    this.field.frustumCulled = false;
    this.field.renderOrder = 7;
    this.field.visible = false;
    this.field.userData.outdoor = true;
    this.scene.add(this.field);
  }

  /** Einstellung: 'auto' wechselnd, 'off' immer klar, sonst festes Wetter. */
  setMode(m, instant = false) {
    this.mode = m;
    const fixed = FIXED[m];
    for (const r of [this.city, this.ski]) {
      if (fixed) r.kind = fixed;
      else if (!instant) r.t = rnd(20, 60);
      if (instant) for (const f of FIELDS) r.v[f] = KINDS[r.kind][f];
    }
    this.fast = instant ? 0 : 14;
  }

  /** Menge der Teilchen (Einstellung „Effekte“, Detailgrad Ultra). */
  setQuality(effects, detail) {
    this.quality = effects === 'low' ? 0.42 : detail === 'ultra' ? 1.6 : 1;
  }

  /** Wetterlage in Worten: { city, ski, land } – land wie Stadt. */
  label(id) { return LABEL[id][this[id].kind]; }

  /** Für die Wetterkarte im Fernseher: 0 Sonne, 1 Regen, 2 Schnee, 3 Wolken, 4 Nebel, 5 Gewitter. */
  codes() {
    const c = (k, ski) => ({ clear: 0, fair: 0, cloudy: 3, drizzle: ski ? 2 : 1, rain: ski ? 2 : 1, storm: ski ? 2 : 5, fog: 4 })[k];
    return { city: c(this.city.kind), land: c(this.city.kind), ski: c(this.ski.kind, true) };
  }

  /** Symbol neben der Uhr: '' (Sonne/Mond), cloud, rain, storm, snow, fog. */
  get icon() {
    const n = this.now;
    if (n.fall > 0.12) return this.snow > 0.5 ? 'snow' : this.local.kind === 'storm' ? 'storm' : 'rain';
    if (n.fog > 1.8) return 'fog';
    return n.cloud > 0.6 ? 'cloud' : '';
  }

  get local() { return this.mix > 0.5 ? this.ski : this.city; }

  step(r, dt) {
    if (this.mode === 'auto') {
      r.t -= dt;
      if (r.t <= 0) {
        const opt = Object.entries(KINDS[r.kind].next);
        const h = this.dayNight.hour;
        // Nebel vor allem nachts und früh am Morgen; im Gebirge schneit es öfter
        const w = opt.map(([k, v]) => (k === 'fog' ? v * (h < 8.5 || h > 21 ? 3 : 0.4) : r.id === 'ski' && (k === 'rain' || k === 'drizzle' || k === 'cloudy') ? v * 1.4 : v));
        let x = Math.random() * w.reduce((a, b) => a + b, 0);
        let i = 0;
        while (i < w.length - 1 && (x -= w[i]) > 0) i++;
        r.kind = opt[i][0];
        r.t = rnd(...KINDS[r.kind].t);
      }
    }
    const K = KINDS[r.kind];
    const f = this.fast > 0 ? 5 : 1;
    for (const k of FIELDS) {
      let want = k === 'fog' && r.id === 'ski' ? SKI_FOG[r.kind] ?? K.fog : K[k];
      if (k === 'fall' && r.v.cloud < 0.6) want = 0; // erst Wolken, dann Regen
      const d = want - r.v[k];
      r.v[k] += Math.sign(d) * Math.min(Math.abs(d), dt * RATE[k] * f * (k === 'fog' ? 2.2 : 1) * (0.25 + Math.min(1, Math.abs(d))));
    }
  }

  update(dt) {
    this.time += dt;
    this.fast = Math.max(0, this.fast - dt);
    this.step(this.city, dt);
    this.step(this.ski, dt);
    const cam = this.camera.position;
    this.mix = smooth(-1100, -1420, cam.x);
    const n = this.now;
    for (const k of FIELDS) n[k] = this.city.v[k] + (this.ski.v[k] - this.city.v[k]) * this.mix;
    // Schnee statt Regen: Höhe der Schneegrenze, nur im Bergland
    this.slow -= dt;
    if (this.slow <= 0) {
      this.slow = 0.25;
      this.wantSnow = smooth(-900, -1150, cam.x) * smooth(0.25, 0.6, snowCover(cam.x, cam.z, cam.y));
      const x = this.u.uCenter.value.x;
      const z = this.u.uCenter.value.z;
      const inCity = !NEU && Math.abs(x) < CITY_EDGE - 9 && Math.abs(z) < CITY_EDGE - 9;
      this.u.uCity.value = inCity ? 1 : 0;
      if (!inCity && n.fall > 0.02 && this.snow < 0.5) {
        const g = this.world.groundHeightAt(x, z, cam.y);
        this.u.uPlane.value.set(g, (this.world.groundHeightAt(x + 4, z, cam.y) - g) / 4, (this.world.groundHeightAt(x, z + 4, cam.y) - g) / 4);
      }
    }
    this.snow += ((this.wantSnow || 0) - this.snow) * Math.min(1, dt * 1.2);
    if (Math.abs(this.snow - (this.wantSnow || 0)) < 0.01) this.snow = this.wantSnow || 0;
    const rain = n.fall * (1 - this.snow);
    const snow = n.fall * this.snow;

    // ---- Straßen: werden in gut 20 s nass und trocknen in rund zwei Minuten
    const wetWant = rain > 0.05 ? Math.min(1, 0.45 + rain) : 0;
    this.wet += clamp(wetWant - this.wet, -dt / 110, (dt / 22) * (this.fast > 0 ? 4 : 1));
    if (this.mode === 'off' && this.fast > 0) this.wet = Math.max(0, this.wet - dt / 8);
    WET.wet.value = this.wet * (1 - this.snow);
    WET.rain.value = rain;
    WET.time.value = this.time;
    this.traffic.wet = WET.wet.value;

    // ---- Regenbogen: wenn es aufklart, solange die Straßen noch nass sind
    const bow = clamp((this.wet - 0.25) * 2) * (1 - n.cloud) * (rain < 0.3 ? 1 : 0.4) * (this.dayNight.sunDir.y > 0.05 ? 1 : 0);
    this.bow += (bow - this.bow) * Math.min(1, dt * 0.4);

    this.lightning(dt, cam);

    const wx = this.dayNight.wx;
    wx.cloud = n.cloud; wx.dark = n.dark; wx.fog = n.fog; wx.flash = this.flash; wx.bow = this.bow;
    WIND.storm = n.wind;
    const N = this.nature.weather;
    N.rain = rain; N.snow = snow;
    const A = this.ambience.weather;
    A.rain = rain; A.snow = snow; A.wind = n.wind * 0.5; A.storm = clamp((n.wind - 0.5) * 2);
    this.npcs.acts.rain = rain;
    this.particles(dt, cam, n.fall);
    this.carSpray(dt, rain);
  }

  lightning(dt, cam) {
    this.boltAge += dt;
    const on = KINDS[this.local.kind].bolt && this.now.fall > 0.7 && this.snow < 0.3;
    if (on) {
      this.boltT -= dt;
      if (this.boltT <= 0) {
        this.boltT = rnd(6, 17);
        const dist = rnd(260, 620);
        const yaw = Math.atan2(-this.camera.matrixWorld.elements[8], -this.camera.matrixWorld.elements[10]);
        const ang = yaw + (Math.random() < 0.6 ? rnd(-0.6, 0.6) : rnd(-Math.PI, Math.PI));
        this.bolt.strike(cam, ang, dist, 260, Math.max(-5, this.world.groundHeightAt(cam.x + Math.sin(ang) * dist, cam.z + Math.cos(ang) * dist)));
        this.boltAge = 0;
        this.thunders.push({ t: dist / 260, v: clamp(1.25 - dist / 620, 0.25, 0.9) });
      }
    }
    // zwei kurze, weiche Zucker
    const a = this.boltAge;
    this.flash = a < 0.9 ? Math.exp(-a * 7) * 0.8 + Math.exp(-Math.abs(a - 0.22) * 14) * 0.5 : 0;
    this.bolt.mesh.visible = a < 0.34;
    this.bolt.mat.opacity = a < 0.34 ? 1 - a / 0.34 : 0;
    for (let i = this.thunders.length - 1; i >= 0; i--) {
      const T = this.thunders[i];
      if ((T.t -= dt) > 0) continue;
      this.ambience.shot('thunder', T.v);
      this.thunders.splice(i, 1);
    }
  }

  particles(dt, cam, fall) {
    const f = this.field;
    const home = this.world.rooms.inside?.detached;
    // Kamerageschwindigkeit (geglättet), damit der Regen beim Fahren entgegenkommt
    if (dt > 0) {
      const d = _v.copy(cam).sub(this.lastCam).divideScalar(dt);
      if (d.lengthSq() < 200 * 200) this.camV.lerp(d, Math.min(1, dt * 6)); else this.camV.set(0, 0, 0);
    }
    this.lastCam.copy(cam);
    f.visible = fall > 0.02 && !home;
    if (!f.visible) return;
    const S = this.snow;
    const U = this.u;
    // Wind mit Böen; Schnee treibt stärker ab als Regen
    const wind = this.now.wind;
    const g = 0.55 + 0.7 * (WIND.gust || 0);
    const wx = WIND.u.uWindDir.value.x;
    const wz = WIND.u.uWindDir.value.y;
    const drift = (0.5 + wind * (3.2 + 4.2 * S)) * g;
    const vy = -(9.2 * (1 - S) + (1.35 + 0.7 * wind) * S);
    this.shift.x += (wx * drift * dt) / BOX.x;
    this.shift.y += (vy * dt) / BOX.y;
    this.shift.z += (wz * drift * dt) / BOX.z;
    U.uVel.value.set(wx * drift, vy, wz * drift).addScaledVector(this.camV, -1);
    // Kasten etwas nach vorn in Blickrichtung, damit mehr Teilchen im Bild sind
    const e = this.camera.matrixWorld.elements;
    U.uCenter.value.set(cam.x - e[8] * 7.5, cam.y - e[9] * 4 + 1.2, cam.z - e[10] * 7.5);
    U.uCam.value.copy(cam);
    U.uSnow.value = S;
    U.uTime.value = this.time % 1000;
    U.uPx.value = (2 * Math.tan((this.camera.fov * Math.PI) / 360)) / this.dayNight.renderer.domElement.height;
    f.geometry.setDrawRange(0, Math.round(MAX * Math.min(1, (0.62 + 0.38 * S) * this.quality) * (0.22 + 0.78 * fall)) * 6);
    // Farbe: vom Dunst abgeleitet, Schnee heller; bei Blitz kurz aufleuchten
    const fog = this.scene.fog.color;
    const l = 0.35 + 0.65 * (1 - (this.dayNight.night || 0));
    U.uColor.value.setRGB(1, 1, 1).multiplyScalar(l * (0.75 + 0.35 * S)).lerp(fog, 0.35 - 0.15 * S).multiplyScalar((1 + this.flash) / Math.max(0.5, this.dayNight.renderer.toneMappingExposure));
    U.uAlpha.value = 0.5 + 0.45 * S;
    this.updateCover(U.uCenter.value);
  }

  updateCover(c) {
    const x = Math.floor(c.x);
    const z = Math.floor(c.z);
    if (Math.abs(x - this.coverAt[0]) < 2 && Math.abs(z - this.coverAt[1]) < 2) return;
    this.coverAt[0] = x;
    this.coverAt[1] = z;
    const x0 = x - COVER / 2;
    const z0 = z - COVER / 2;
    this.world.coverGrid(x0, z0, COVER, this.cover);
    this.coverTex.needsUpdate = true;
    this.u.uCov.value.set(x0, z0, COVER);
  }

  /** Gischt hinter schnellen Autos auf nasser Straße (eigenes Auto und die nächsten). */
  carSpray(dt, rain) {
    this.spray -= dt;
    if (this.spray > 0 || WET.wet.value < 0.4) return;
    this.spray = 0.07;
    const p = this.player.position;
    let k = 0;
    const one = (c) => {
      const sp = Math.abs(c.speed || 0);
      if (sp < 9 || c.air || (c.onSnow || 0) > 0.3) return;
      const d = Math.hypot(c.x - p.x, c.z - p.z);
      if (d > 45) return;
      const T = this.traffic.types[c.type];
      const fx = Math.sin(c.heading) * Math.sign(c.speed);
      const fz = Math.cos(c.heading) * Math.sign(c.speed);
      const b = T.length * 0.46;
      const side = (Math.random() < 0.5 ? -1 : 1) * T.width * 0.36;
      this.fx.smoke(c.x - fx * b + fz * side, (c.y || 0) + 0.25, c.z - fz * b - fx * side, {
        dark: 0, s0: 0.3, s1: 1 + sp * 0.045, life: 0.7, a: Math.min(0.3, 0.06 + sp * 0.007) * WET.wet.value, vy: 0.5 + sp * 0.02, spread: 0.3, vx: fx * sp * 0.35, vz: fz * sp * 0.35, drag: 1.6, acc: -1.2,
      });
      k++;
    };
    const mine = this.carCtl.state === 'drive' ? this.carCtl.car : null;
    if (mine) one(mine);
    for (const c of this.traffic.cars) if (k < 4 && c.active && c !== mine) one(c);
  }
}

const _v = new THREE.Vector3();
