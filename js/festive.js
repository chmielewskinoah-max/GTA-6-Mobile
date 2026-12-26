import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, cyl, paint, place } from './geom.js';
import { canvasTexture, glowTexture } from './textures.js';
import { buildTemplate, instantiate } from './character.js';
import { BLOCK, HALF_BLOCKS } from './world.js';

// Ereignisse nach Datum (echtes Datum des Geräts):
//  - Advent bis Dreikönig: Lichterketten an allen Häusern im Skidorf, Girlanden über der Dorfstraße und
//    in der Innenstadt, geschmückter Baum mit Geschenken, Marktstände mit Punsch, Schneemänner, Türkränze
//  - Silvester und Neujahr: dazu um Mitternacht (Spielzeit) Feuerwerk über der Stadt bzw. dem Skidorf
// Alle Lämpchen sind ein einziges Punkt-Netz je Ort, das Feuerwerk rechnet die Grafikkarte: jeder
// Funke bekommt beim Start Ort, Richtung und Zeit mit, danach fasst ihn die CPU nicht mehr an.
// Außerhalb der Festtage wird nichts davon gebaut.

export const FESTS = {
  xmas: { icon: '🎄', name: 'Adventszeit', text: 'Das Skidorf leuchtet: Lichterketten an allen Häusern, Marktstände auf dem Dorfplatz und Punsch gegen kalte Finger.' },
  newyear: { icon: '🎆', name: 'Silvester', text: 'Um Mitternacht (Spielzeit) steigt das Feuerwerk – in der Stadt und im Skidorf. Am besten von einem Platz mit freier Sicht nach oben!' },
};

/** Welches Fest ist gerade? mode = Einstellung (auto | xmas | newyear | off) */
export function festToday(mode = 'auto', d = new Date()) {
  if (mode === 'off') return null;
  if (mode === 'xmas' || mode === 'newyear') return mode;
  const m = d.getMonth() + 1;
  const t = d.getDate();
  if ((m === 12 && t === 31) || (m === 1 && t === 1)) return 'newyear';
  return m === 12 || (m === 1 && t <= 6) ? 'xmas' : null;
}

export function nextFest(d = new Date()) {
  const at = (id, y, m, t) => ({ id, days: Math.round((new Date(y, m - 1, t, 12) - new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12)) / 864e5) });
  const y = d.getFullYear();
  return [at('xmas', y, 12, 1), at('newyear', y, 12, 31), at('xmas', y + 1, 12, 1)].find((q) => q.days > 0);
}

const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];

// ---------------------------------------------------------------- Lämpchen

const WARM = [1, 0.74, 0.36];
const COLD = [0.72, 0.86, 1];
const RED = [1, 0.2, 0.12];
const GREEN = [0.25, 1, 0.35];
const BLUE = [0.3, 0.5, 1];
const GOLD = [1, 0.8, 0.3];
const SETS = [[WARM], [WARM], [WARM, WARM, GOLD], [COLD], [RED, GREEN, GOLD, BLUE], [WARM, RED]];

class Bulbs {
  constructor() { this.p = []; this.c = []; this.k = []; this.wire = []; }

  /** Lämpchen; s = Durchmesser des Scheins (m), mode 0 = ruhig, 1 = funkelt, 2 = Lauflicht */
  add(x, y, z, c, s = 0.42, mode = 0, phase = Math.random() * 6.28) {
    this.p.push(x, y, z);
    this.c.push(c[0], c[1], c[2], s);
    this.k.push(mode, phase);
  }

  /** Kette entlang von Punkten [x, y, z]; hang = Durchhang, icicle = jede wievielte Lampe einen Zapfen trägt */
  chain(pts, set, { gap = 0.5, sag = 0, mode = 0, s = 0.42, icicle = 0, wire = true } = {}) {
    let n = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay, az] = pts[i];
      const [bx, by, bz] = pts[i + 1];
      const L = Math.hypot(bx - ax, by - ay, bz - az);
      const m = Math.max(1, Math.round(L / gap));
      let px = ax;
      let py = ay;
      let pz = az;
      for (let k = 0; k <= m; k++) {
        const t = k / m;
        const y = ay + (by - ay) * t - sag * 4 * t * (1 - t);
        const x = ax + (bx - ax) * t;
        const z = az + (bz - az) * t;
        if (k && wire) this.wire.push(px, py, pz, x, y, z);
        px = x; py = y; pz = z;
        if (k === m && i < pts.length - 2) continue;
        this.add(x, y - 0.05, z, set[n % set.length], s, mode, mode === 2 ? n * 0.5 : undefined);
        if (icicle && n % icicle === 0) for (let q = 1; q <= 2 + (n % 3); q++) this.add(x, y - 0.05 - q * 0.22, z, set[n % set.length], s * 0.75, 1);
        n++;
      }
    }
  }

  build(mat, wireMat, scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(this.c, 4));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(this.k, 2));
    g.computeBoundingSphere();
    const pts = new THREE.Points(g, mat);
    pts.renderOrder = 3;
    pts.userData.outdoor = true;
    const w = new THREE.BufferGeometry();
    w.setAttribute('position', new THREE.Float32BufferAttribute(this.wire, 3));
    w.computeBoundingSphere();
    const wire = new THREE.LineSegments(w, wireMat);
    wire.userData.outdoor = true;
    scene.add(pts, wire);
    this.n = this.p.length / 3;
    this.p = this.c = this.k = this.wire = null;
    return [pts, wire];
  }
}

const BULB_VS = `attribute vec4 aC; attribute vec2 aK; uniform float uH, uT, uNight, uFar; varying vec3 vC;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    float d = max(-mv.z, 0.5);
    float px = aC.w * mix(0.55, 1.0, uNight) * uH * projectionMatrix[1][1] * 0.5 / d;
    float b = 0.9 + 0.1 * sin(uT * 1.3 + aK.y);
    if (aK.x > 1.5) b = 0.35 + 0.8 * smoothstep(0.2, 1.0, sin(uT * 2.6 - aK.y));
    else if (aK.x > 0.5) b = 0.55 + 0.55 * sin(uT * (2.0 + fract(aK.y * 7.3) * 3.0) + aK.y);
    vC = aC.rgb * b * mix(0.5, 1.25, uNight) * (1.0 - smoothstep(uFar * 0.75, uFar * 1.5, d)) * min(1.0, 0.25 + px * 0.3) * (1.0 - 0.62 * smoothstep(9.0, 42.0, px));
    gl_PointSize = clamp(px, 1.6, 60.0);
  }`;
const BULB_FS = `varying vec3 vC;
  void main() {
    float r = length(gl_PointCoord - 0.5) * 2.0;
    float a = pow(max(1.0 - r, 0.0), 2.2) * 0.75 + smoothstep(0.34, 0.16, r);
    gl_FragColor = vec4(vC * a, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

// ---------------------------------------------------------------- Feuerwerk

const MAX = 13000;
const GRAV = 9.8;
// aO = Startort + Startzeit, aV = Geschwindigkeit + Lebensdauer, aC = Farbe + Größe (m), aX = Bremsung, Schwerkraft, Funkeln
const FW_VS = `attribute vec4 aO, aV, aC; attribute vec3 aX; uniform float uH, uT; varying vec3 vC;
  void main() {
    float t = uT - aO.w;
    if (t < 0.0 || t > aV.w) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); gl_PointSize = 0.0; vC = vec3(0.0); return; }
    float k = aX.x;
    float e = (1.0 - exp(-k * t)) / k;
    vec3 p = aO.xyz + aV.xyz * e;
    p.y -= aX.y * (t - e) / k;
    vec4 mv = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    float u = t / aV.w;
    float px = aC.w * uH * projectionMatrix[1][1] * 0.5 / max(-mv.z, 1.0);
    float b = smoothstep(1.0, 0.45, u) * mix(0.16, 1.0, smoothstep(0.0, 0.42, t));
    float tw = fract(sin(dot(aO.xyz + aV.xyz, vec3(12.9, 78.2, 37.7))) * 43758.5);
    if (aX.z > 0.0) b *= mix(1.0, step(0.45, fract(t * 9.0 + tw * 7.0)) * 1.9, aX.z * smoothstep(0.25, 0.55, u));
    vC = aC.rgb * b * min(1.0, 0.3 + px * 0.25);
    gl_PointSize = clamp(px * (1.0 - u * 0.4), 1.7, 260.0);
  }`;

export class Festive {
  constructor({ scene, renderer, world, player, camera, dayNight, ambience, survival, stats, messages, weather, heal }) {
    Object.assign(this, { scene, renderer, world, player, camera, dayNight, ambience, survival, stats, messages, weather, heal });
    this.mode = 'auto';
    this.fest = null;
    this.t = 0;
    this.decor = null;
    this.fw = null;
    this.show = null;
    this.shown = false;
    this.seen = 0;
    this.flash = 0;
    this.near = 1;
    this.day = '';
  }

  /** Einstellung geändert (oder Datum gewechselt). */
  setMode(mode) {
    this.mode = mode;
    this.pick();
  }

  pick() {
    this.day = new Date().toDateString();
    const f = festToday(this.mode);
    if (f === this.fest) return;
    this.fest = f;
    this.shown = false;
    this.stop();
    if (f && !this.decor) this.buildDecor();
    if (f === 'newyear' && !this.fw) this.buildFireworks();
    if (this.decor) this.setDecor(!!f);
  }

  // ---------------------------------------------------------------- Schmuck

  buildDecor() {
    const { scene, world } = this;
    const ski = world.ski;
    const gy = (x, z) => world.groundHeightAt(x, z);
    this.u = { uH: { value: 800 }, uT: { value: 0 }, uNight: { value: 0 }, uFar: { value: 600 } };
    const bulbMat = new THREE.ShaderMaterial({ uniforms: this.u, vertexShader: BULB_VS, fragmentShader: BULB_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    const wireMat = new THREE.LineBasicMaterial({ color: 0x1c2a1e });
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 });
    const D = (this.decor = { meshes: [], near: [], cols: [], items: [], vendors: [] });
    const rand = (() => { let s = 77; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const V = new Bulbs();
    const geo = [];

    // ---- Häuser: Ketten an Giebel, Traufe und Balkon, Kranz an der Tür
    const FH = 2.9;
    const house = (b, set, { floors = b.floors, sides = true, balcony = true, mode = 0, icicle = 0 } = {}) => {
      const c = Math.cos(b.rot);
      const s = Math.sin(b.rot);
      const W = (x, y, z) => [b.x + x * c + z * s, b.y + y, b.z - x * s + z * c];
      const H = floors * FH + 0.2;
      const pitch = 0.55;
      const half = b.w / 2 + 0.9;
      const top = H + (b.w / 2) * pitch;
      const yE = top - half * pitch - 0.08;
      const zf = b.d / 2 + 0.96;
      V.chain([W(-half, yE, zf), W(0, top - 0.02, zf), W(half, yE, zf)], set, { gap: 0.42, mode, icicle });
      if (sides) for (const sx of [-1, 1]) V.chain([W(sx * (half + 0.05), yE, zf), W(sx * (half + 0.05), yE, -zf)], set, { gap: 0.62, mode });
      if (balcony && floors >= 2) V.chain([W(-b.w * 0.43, FH + 1.33, b.d / 2 + 1.33), W(-b.w * 0.21, FH + 1.33, b.d / 2 + 1.33), W(0, FH + 1.33, b.d / 2 + 1.33), W(b.w * 0.21, FH + 1.33, b.d / 2 + 1.33), W(b.w * 0.43, FH + 1.33, b.d / 2 + 1.33)], set, { gap: 0.36, sag: 0.18 });
      return W;
    };
    const wreath = (b, z) => {
      const g = [paint(new THREE.TorusGeometry(0.26, 0.085, 6, 14), '#23552f'), paint(new THREE.TorusGeometry(0.26, 0.05, 4, 7).rotateZ(0.2).translate(0, 0, 0.055), '#3a7a45')];
      for (let k = 0; k < 6; k++) g.push(paint(new THREE.IcosahedronGeometry(0.035, 0), '#c8252c').translate(Math.sin(k * 1.05) * 0.26, Math.cos(k * 1.05) * 0.26, 0.1));
      g.push(box(0.24, 0.1, 0.05, '#c8252c').translate(0, -0.33, 0.08), box(0.05, 0.2, 0.04, '#c8252c').rotateZ(0.35).translate(-0.05, -0.52, 0.07), box(0.05, 0.2, 0.04, '#c8252c').rotateZ(-0.35).translate(0.05, -0.52, 0.07));
      geo.push(place(mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q))).translate(0, 1.72, z), b.x, b.y, b.z, b.rot));
    };
    ski.homes.forEach((b, i) => {
      const k = (rand() * SETS.length) | 0;
      house(b, SETS[k], { mode: k === 4 ? 1 : rand() < 0.15 ? 2 : 0, icicle: k === 3 ? 2 : i % 4 === 0 ? 4 : 0 });
      wreath(b, b.d / 2 + 0.12);
    });
    for (const b of [ski.cafe, ski.bakery, ski.store, ski.sportShop]) if (b) {
      const W = house(b, SETS[2], { icicle: 3 });
      V.chain([W(-b.w / 2 + 0.3, 2.66, b.d / 2 + 1.12), W(b.w / 2 - 0.3, 2.66, b.d / 2 + 1.12)], [WARM], { gap: 0.3, wire: false });
    }
    if (ski.hotel) house(ski.hotel, SETS[3], { floors: 3, balcony: false, icicle: 2 });

    // ---- Girlanden über der Dorfstraße (Pfosten beidseits, Stern in der Mitte)
    const star = (B, x, y, z, ux, uz, r, col) => {
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5;
        const q = k % 2 ? r * 0.42 : r;
        B.add(x + ux * Math.sin(a) * q, y + Math.cos(a) * q, z + uz * Math.sin(a) * q, col, 0.5);
      }
      B.add(x, y, z, col, r * 3.4, 0);
    };
    const S = ski.street;
    const gaps = ski.streetGaps || { '-1': [], 1: [] };
    const free = (s) => [-1, 1].every((q) => !gaps[q].some(([c, h]) => Math.abs(s - c) < h + 0.6));
    for (let s = 40; s < S.len - 26; s += 1) {
      if (!free(s)) continue;
      const p = S.sample(s, {});
      const o = p.hw + 2.5;
      const nx = -p.tz;
      const nz = p.tx;
      const E = [-1, 1].map((q) => { const x = p.x + nx * q * o; const z = p.z + nz * q * o; return [x, gy(x, z), z]; });
      const y = p.y + 6.1;
      if (E.some((e) => Math.abs(e[1] - p.y) > 2.2)) continue;
      for (const [x, y0, z] of E) {
        geo.push(cyl(0.06, 0.09, y - y0 + 0.5, 6, '#24442c').translate(x, y0 - 0.3, z), paint(new THREE.IcosahedronGeometry(0.14, 1), '#d8a834').translate(x, y + 0.3, z));
        D.cols.push({ minX: x - 0.1, maxX: x + 0.1, minZ: z - 0.1, maxZ: z + 0.1, minY: y0 - 1, maxY: y, cam: false, camPush: true });
      }
      V.chain([[E[0][0], y, E[0][2]], [p.x, y - 0.55, p.z], [E[1][0], y, E[1][2]]], pick2(rand, [[WARM], [RED, WARM, GREEN, WARM], [WARM, GOLD]]), { gap: 0.4, sag: 0.45, s: 0.5 });
      star(V, p.x, y - 1.35, p.z, nx, nz, 0.62, GOLD);
      s += 23;
    }

    // ---- Baum auf dem Platz: Lichterspirale, Geschenke darunter, warmer Schein auf dem Pflaster
    const glows = [];
    const T = ski.xmasTree;
    const ty = gy(T.x + 3.4, T.z);
    {
      const N = 150;
      const cols = [WARM, WARM, RED, WARM, GOLD, BLUE];
      for (let k = 0; k < N; k++) {
        // unten dichter als oben, genau auf den Ästen (Stufen des Baums wie in ski.js buildSquare)
        const t = 1 - Math.sqrt(1 - (k + 0.5) / N);
        const h = 1.12 + t * 6.6;
        let r = 0;
        for (const [tr, th, y0] of [[2.7, 3.2, 1], [2.1, 2.9, 2.9], [1.45, 2.5, 4.6], [0.75, 1.8, 6.1]]) if (h >= y0) r = Math.max(r, tr * (1 - (h - y0) / th));
        r += 0.1;
        const a = t * 52;
        V.add(T.x + Math.sin(a) * r, ty + h, T.z + Math.cos(a) * r, cols[k % cols.length], 0.34, k % 3 ? 0 : 1);
      }
      V.add(T.x, ty + 8.2, T.z, GOLD, 2.6, 0);
      const col = ['#b3262c', '#2d5fa8', '#d6a12c', '#2f7d4a', '#e8e4da', '#7b3f98'];
      for (let k = 0; k < 11; k++) {
        const a = k * 0.62 + rand() * 0.3;
        const r = 2.1 + rand() * 1.1;
        const w = 0.42 + rand() * 0.5;
        const h = 0.3 + rand() * 0.45;
        const c1 = col[k % 6];
        const c2 = col[(k + 3) % 6];
        geo.push(place(mergeGeometries([box(w, h, w * 0.85, c1), box(w + 0.02, h + 0.01, 0.09, c2), box(0.09, h + 0.01, w * 0.85 + 0.02, c2), box(0.26, 0.09, 0.09, c2).rotateY(0.7).translate(0, h, 0), box(0.26, 0.09, 0.09, c2).rotateY(-0.7).translate(0, h, 0)]), T.x + Math.sin(a) * r, ty - 0.02, T.z + Math.cos(a) * r, a));
      }
      glows.push(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2).translate(T.x, ty + 0.05, T.z));
    }

    // ---- Schneemänner
    const snowman = (x, z, rot, hat) => {
      const y = gy(x, z);
      const g = [
        paint(new THREE.IcosahedronGeometry(0.52, 2), '#f3f6fa').translate(0, 0.42, 0), paint(new THREE.IcosahedronGeometry(0.38, 2), '#f3f6fa').translate(0, 1.1, 0), paint(new THREE.IcosahedronGeometry(0.27, 2), '#f3f6fa').translate(0, 1.63, 0),
        paint(new THREE.ConeGeometry(0.05, 0.3, 6).rotateX(Math.PI / 2), '#e8762a').translate(0, 1.62, 0.38),
        cyl(0.3, 0.3, 0.05, 12, hat).translate(0, 1.83, 0), cyl(0.2, 0.21, 0.32, 12, hat).translate(0, 1.86, 0), cyl(0.215, 0.215, 0.07, 12, '#b3262c').translate(0, 1.89, 0),
        paint(new THREE.TorusGeometry(0.27, 0.06, 5, 14).rotateX(Math.PI / 2), '#b3262c').translate(0, 1.4, 0), box(0.12, 0.42, 0.05, '#b3262c').translate(0.12, 0.98, 0.34),
      ];
      for (const e of [-0.1, 0.1]) g.push(paint(new THREE.IcosahedronGeometry(0.035, 0), '#16171a').translate(e, 1.7, 0.24));
      for (const k of [0, 1, 2]) g.push(paint(new THREE.IcosahedronGeometry(0.035, 0), '#16171a').translate(0, 0.98 + k * 0.13, 0.36));
      for (const e of [-1, 1]) g.push(cyl(0.02, 0.03, 0.7, 4, '#5b3a22').rotateZ(-e * 1.05).translate(e * 0.3, 1.12, 0));
      geo.push(place(mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q))), x, y, z, rot));
      D.cols.push({ minX: x - 0.45, maxX: x + 0.45, minZ: z - 0.45, maxZ: z + 0.45, minY: y - 1, maxY: y + 1.9, cam: false, camPush: true });
    };
    const sq = ski.square;
    snowman(sq.x0 + 4.4, sq.z1 - 12.5, 1.2, '#1d1f24');
    snowman(sq.x0 + 2.2, sq.z0 + 12.6, 1.5, '#3a2b20');

    // ---- Marktstände am Ostrand des Platzes, Blick zum Brunnen
    const names = [['Glühpunsch', '#8e2430'], ['Lebkuchen', '#5e3a1e'], ['Kerzen & Sterne', '#2a4a63']];
    const signs = canvasTexture(this.renderer, 512, 384, (g, w, h) => {
      names.forEach(([t, c], i) => {
        g.fillStyle = c; g.fillRect(0, (i * h) / 3, w, h / 3);
        g.strokeStyle = '#f3d79a'; g.lineWidth = 6; g.strokeRect(9, (i * h) / 3 + 9, w - 18, h / 3 - 18);
        g.fillStyle = '#fbeecb'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = `italic 700 ${t.length > 11 ? 54 : 66}px Georgia, serif`;
        g.fillText(t, w / 2, ((i + 0.5) * h) / 3 + 3);
      });
    });
    const signGeo = [];
    const stalls = [3.4, 10.2, 27].map((z, i) => ({ i, z, x: sq.edge(z) - 3.1, rot: -Math.PI / 2 }));
    for (const st of stalls) {
      const y = gy(st.x, st.z);
      st.y = y;
      const stripe = [['#b3262c', '#f4efe4'], ['#2f6b45', '#f4efe4'], ['#2d5f8f', '#f4efe4']][st.i];
      const g = [
        box(3.4, 0.9, 0.5, '#8b5a33').translate(0, 0, 0.75), box(3.6, 0.07, 0.72, '#a9764a').translate(0, 0.9, 0.78),
        box(3.4, 2.3, 0.08, '#7a4d2b').translate(0, 0, -0.95), box(0.08, 2.3, 1.2, '#7a4d2b').translate(-1.66, 0, -0.4), box(0.08, 2.3, 1.2, '#7a4d2b').translate(1.66, 0, -0.4),
      ];
      for (const sx of [-1.66, 1.66]) g.push(box(0.1, 2.45, 0.1, '#5b3a22').translate(sx, 0, 0.98));
      const roof = [];
      for (let k = 0; k < 8; k++) roof.push(box(0.475, 0.06, 2.65, stripe[k % 2]).translate(-1.66 + k * 0.475, 0, 0));
      g.push(...roof.map((q) => q.rotateX(0.2).translate(0, 2.5, 0.12)), box(3.7, 0.12, 1.5, '#f2f5f8').rotateX(0.2).translate(0, 2.66, -0.42));
      // Ware
      if (st.i === 0) {
        g.push(cyl(0.24, 0.22, 0.42, 14, '#b5642c').translate(-1.05, 0.97, 0.72), cyl(0.25, 0.25, 0.03, 14, '#d99a5a').translate(-1.05, 1.39, 0.72));
        for (let k = 0; k < 7; k++) g.push(cyl(0.055, 0.045, 0.12, 8, k % 2 ? '#2d5f8f' : '#b3262c').translate(-0.45 + k * 0.22, 0.97, 0.88 - (k % 2) * 0.18));
      } else if (st.i === 1) {
        for (let k = 0; k < 9; k++) { const x = -1.3 + (k % 5) * 0.62; const hy = k < 5 ? 1.95 : 1.62; const o = k < 5 ? 0 : 0.31; g.push(cyl(0.15, 0.15, 0.03, 10, '#7a4320').rotateX(Math.PI / 2).translate(x + o, hy, 1.0), cyl(0.1, 0.1, 0.035, 8, k % 2 ? '#e9e2d2' : '#d8587a').rotateX(Math.PI / 2).translate(x + o, hy, 1.0)); }
        for (let k = 0; k < 6; k++) g.push(box(0.3, 0.08, 0.22, ['#7a4320', '#b98a4a'][k % 2]).translate(-1.2 + k * 0.48, 0.97, 0.78));
      } else {
        for (let k = 0; k < 9; k++) { const h = 0.14 + (k % 3) * 0.09; g.push(cyl(0.05, 0.05, h, 8, ['#f0e6cf', '#b3262c', '#d6a12c'][k % 3]).translate(-1.3 + k * 0.32, 0.97, 0.72 + (k % 2) * 0.16)); }
        for (let k = 0; k < 5; k++) g.push(paint(new THREE.OctahedronGeometry(0.13), '#ffd76a').scale(1, 1, 0.4).translate(-1.2 + k * 0.6, 1.9 - (k % 2) * 0.18, 1.0));
      }
      geo.push(place(mergeGeometries(g.map((q) => (q.index ? q.toNonIndexed() : q))), st.x, y, st.z, st.rot));
      const sg = new THREE.PlaneGeometry(2.3, 0.56);
      const uv = sg.attributes.uv;
      for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (st.i + 1 - uv.getY(k)) / 3);
      signGeo.push(place(sg.rotateX(-0.12).translate(0, 2.06, 1.42), st.x, y, st.z, st.rot));
      const L = (x, yy, z) => [st.x - z, y + yy, st.z + x]; // (Drehung −90°)
      V.chain([L(-1.85, 2.26, 1.46), L(-0.6, 2.26, 1.46), L(0.6, 2.26, 1.46), L(1.85, 2.26, 1.46)], [WARM, GOLD], { gap: 0.24, sag: 0.1, s: 0.34 });
      V.add(...L(0, 1.75, 0.2), WARM, 2.6, 0);
      if (st.i === 2) for (let k = 0; k < 9; k++) V.add(...L(-1.3 + k * 0.32, 1.17 + (k % 3) * 0.09, 0.72 + (k % 2) * 0.16), [1, 0.62, 0.22], 0.22, 1);
      D.cols.push({ minX: st.x - 1.25, maxX: st.x + 1.1, minZ: st.z - 1.8, maxZ: st.z + 1.8, minY: y - 1, maxY: y + 2.6, cam: true });
      if (st.i < 2) {
        const it = { x: st.x - 2.05, z: st.z, y, r: 1.6, label: st.i ? 'Lebkuchen kaufen (3 $)' : 'Glühpunsch trinken (4 $)', id: st.i ? 'fest:cookie' : 'fest:punch' };
        D.items.push(it);
      }
      this.vendor(D, st);
      // warmes Licht im Stand (Rückwand, Verkäufer) und davor auf dem Pflaster
      for (const [w, h, py, pz] of [[5.4, 4, 1.35, -0.88], [4.6, 3.4, 1.25, 0.46]]) glows.push(place(new THREE.PlaneGeometry(w, h).translate(0, py, pz), st.x, y, st.z, st.rot));
      glows.push(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2).translate(st.x - 2.6, gy(st.x - 2.6, st.z) + 0.05, st.z));
    }
    {
      const glow = new THREE.Mesh(mergeGeometries(glows), new THREE.MeshBasicMaterial({ map: glowTexture(), color: 0xffa64a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -10 }));
      glow.renderOrder = 2;
      glow.userData.outdoor = true;
      scene.add(glow);
      this.glow = glow;
      D.near.push(glow);
    }
    const signMesh = new THREE.Mesh(mergeGeometries(signGeo), new THREE.MeshStandardMaterial({ map: signs, roughness: 0.7, emissive: 0xffffff, emissiveMap: signs, emissiveIntensity: 0.12 }));
    this.signMat = signMesh.material;
    signMesh.userData.outdoor = true;
    scene.add(signMesh);
    D.near.push(signMesh);

    // ---- Innenstadt: Girlanden mit Sternen über den beiden Hauptstraßen
    const C = new Bulbs();
    const grid = new Float32Array(16);
    const roofAt = (x, z) => { world.coverGrid(x - 2, z - 2, 4, grid); return Math.max(...grid); };
    const city = world.city;
    if (city) {
      let k = 0;
      for (const e of city.lanes.edges) {
        if (e.road || e.line.stub || e.closed || !(e.type === 'gasse' ? e.x1 < 160 && e.z0 > 100 : ['hauptallee', 'diagonale', 'borsen'].includes(e.line.id))) continue;
        for (let s = e.m0 + 14; s < e.len - e.m1 - 12; s += e.type === 'gasse' ? 26 : 34) {
          const p = city.lanes.at(e, s, 1, 0, {});
          const ends = [];
          for (const q of [-1, 1]) for (let o = e.hw + 1; o < e.hw + 9; o += 0.5) if (roofAt(p.x - p.tz * q * o, p.z + p.tx * q * o) > city.H(p.x, p.z) + 8) { ends.push(q * (o - 1.2)); break; }
          if (ends.length < 2) continue;
          const y = city.H(p.x, p.z) + 7.4;
          const at = (o) => [p.x - p.tz * o, p.z + p.tx * o];
          const [a, b, c] = [at(ends[0]), at(0), at(ends[1])];
          C.chain([[a[0], y, a[1]], [b[0], y - 0.5, b[1]], [c[0], y, c[1]]], k % 2 ? [WARM, GOLD] : [COLD, WARM], { gap: 0.5, sag: 0.5, s: 0.6 });
          star(C, b[0], y - 1.5, b[1], -p.tz, p.tx, 0.8, k++ % 2 ? GOLD : COLD);
        }
      }
    } else for (let i = -HALF_BLOCKS; i < HALF_BLOCKS; i++) {
      for (const ax of [0, 1]) {
        const m = (i + 0.5) * BLOCK;
        const at = (o) => (ax ? [m, o] : [o, m]);
        // nur wo auf beiden Seiten ein Haus steht, an dem sie hängen kann
        let ok = true;
        const ends = [];
        for (const q of [-1, 1]) {
          let e = 0;
          for (let o = 7; o < 15 && !e; o += 0.5) if (roofAt(...at(q * o)) > 8) e = o - 1.4;
          if (!e) ok = false;
          ends.push(q * e);
        }
        if (!ok) continue;
        const [x0, z0] = at(ends[0]);
        const [x1, z1] = at(ends[1]);
        const y = 7.6;
        C.chain([[x0, y, z0], [at(0)[0], y - 0.5, at(0)[1]], [x1, y, z1]], i % 2 ? [WARM, GOLD] : [COLD, WARM], { gap: 0.5, sag: 0.5, s: 0.6 });
        star(C, at(0)[0], y - 1.5, at(0)[1], ax ? 0 : 1, ax ? 1 : 0, 0.8, i % 2 ? GOLD : COLD);
      }
    }

    const props = new THREE.Mesh(mergeGeometries(geo.map((q) => (q.index ? q.toNonIndexed() : q))), mat);
    props.castShadow = true;
    props.receiveShadow = true;
    props.userData.outdoor = true;
    scene.add(props);
    D.meshes.push(props, ...V.build(bulbMat, wireMat, scene));
    D.city = C.p.length ? C.build(bulbMat, wireMat, scene) : [];
    this.solid = world.addStatic(D.cols);
    this.bulbs = V.n + (C.n || 0);
    this.center = { x: (sq.x0 + sq.x1) / 2, z: (sq.z0 + sq.z1) / 2 };
  }

  /** Verkäufer im Stand: ein Passanten-Modell, steht hinter der Theke. */
  vendor(D, st) {
    const looks = [
      { body: 'f', top: { type: 'longsleeve', color: '#7a2430', color2: '#7a2430' }, cap: '#b3262c' },
      { body: 'm', top: { type: 'longsleeve', color: '#3e5a3a', color2: '#3e5a3a' }, cap: '#8a5a30' },
      { body: 'f', top: { type: 'longsleeve', color: '#2d4a66', color2: '#2d4a66' }, cap: '#e8e4da' },
    ][st.i];
    const rig = instantiate(buildTemplate({
      body: looks.body, height: 1, skin: ['#e5b48f', '#d09a72', '#f2cdb0'][st.i], hair: { style: 'short', color: ['#4a3020', '#2b1d14', '#a57c4c'][st.i] }, beard: null,
      top: looks.top, bottom: { type: 'pants', color: '#2f3440' }, shoes: { type: 'boots', color: '#1c1c1c', sole: '#2c2c2c' }, extras: { cap: looks.cap },
    }));
    rig.root.position.set(st.x + 0.15, st.y, st.z + (st.i === 1 ? 0.5 : -0.4));
    rig.root.rotation.y = -Math.PI / 2;
    rig.root.userData.outdoor = true;
    rig.root.userData.cullRadius = 2;
    rig.legL.knee.rotation.x = rig.legR.knee.rotation.x = 0.04;
    this.scene.add(rig.root);
    D.vendors.push(rig);
  }

  setDecor(on) {
    const D = this.decor;
    for (const m of [...D.meshes, ...D.city, ...D.near, ...D.vendors.map((r) => r.root)]) m.visible = on;
    this.solid(on);
    const list = this.world.interiors.interactions;
    for (const it of D.items) {
      const i = list.indexOf(it);
      if (on && i < 0) list.push(it);
      else if (!on && i >= 0) list.splice(i, 1);
    }
  }

  /** Aktionspunkte an den Marktständen (main.js leitet „fest:…“ hierher). */
  action(id) {
    const cost = id === 'fest:punch' ? 4 : 3;
    this.heal(id === 'fest:punch' ? '☕ Heißer Punsch – bis in die Zehen warm!' : '🍪 Lebkuchen – schmeckt nach Dezember!', cost);
  }

  // ---------------------------------------------------------------- Feuerwerk

  buildFireworks() {
    const g = new THREE.BufferGeometry();
    const at = (n) => new THREE.BufferAttribute(new Float32Array(MAX * n), n).setUsage(THREE.DynamicDrawUsage);
    this.aO = at(4);
    this.aV = at(4);
    this.aC = at(4);
    this.aX = at(3);
    for (let i = 0; i < MAX; i++) this.aO.array[i * 4 + 3] = 1e9;
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAX * 3), 3));
    g.setAttribute('aO', this.aO);
    g.setAttribute('aV', this.aV);
    g.setAttribute('aC', this.aC);
    g.setAttribute('aX', this.aX);
    this.fu = { uH: { value: 800 }, uT: { value: 0 } };
    const m = new THREE.ShaderMaterial({ uniforms: this.fu, vertexShader: FW_VS, fragmentShader: BULB_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.fw = new THREE.Points(g, m);
    this.fw.frustumCulled = false;
    this.fw.visible = false;
    this.fw.renderOrder = 4;
    this.fw.userData.outdoor = true;
    this.scene.add(this.fw);
    this.head = 0;
    this.lo = this.hi = -1;
    this.ft = 0;
  }

  /** Einen Funken anlegen: Ort, Zeit, Geschwindigkeit, Leben, Farbe, Größe, Bremsung, Schwerkraft, Funkeln. */
  spark(x, y, z, t, vx, vy, vz, life, c, k, s, drag, grav, tw) {
    const i = this.head;
    this.head = (i + 1) % MAX;
    this.aO.setXYZW(i, x, y, z, t);
    this.aV.setXYZW(i, vx, vy, vz, life);
    this.aC.setXYZW(i, c[0] * k, c[1] * k, c[2] * k, s);
    this.aX.setXYZ(i, drag, grav, tw);
    if (this.lo < 0) { this.lo = i; this.count = 0; }
    this.count++;
  }

  /** Neue Funken in den Grafikspeicher schieben (nur der geänderte Bereich). */
  flush() {
    if (this.lo < 0) return;
    for (const a of [this.aO, this.aV, this.aC, this.aX]) {
      const n = a.itemSize;
      // (noch nicht hochgeladene Bereiche bleiben stehen – etwa solange man in einem Raum ist)
      if (this.count >= MAX || a.updateRanges.length > 12) { a.clearUpdateRanges(); a.addUpdateRange(0, MAX * n); }
      else if (this.lo + this.count <= MAX) a.addUpdateRange(this.lo * n, this.count * n);
      else { a.addUpdateRange(this.lo * n, (MAX - this.lo) * n); a.addUpdateRange(0, (this.lo + this.count - MAX) * n); }
      a.needsUpdate = true;
    }
    this.lo = -1;
  }

  /** Rakete: steigt auf und zerplatzt; alles wird sofort eingeplant. */
  rocket(big = 1) {
    const cam = this.camera.position;
    const inSki = cam.x < -1500;
    // meistens dorthin, wo man hinschaut – in der Stadt entlang der Straßenzüge
    const e = this.camera.matrixWorld.elements;
    let a = Math.atan2(-e[8], -e[10]);
    if (Math.random() < 0.72) {
      if (!inSki && Math.abs(cam.x) < 215 && Math.abs(cam.z) < 215) a = Math.round(a / (Math.PI / 2)) * (Math.PI / 2) + rnd(-0.16, 0.16);
      else a += rnd(-0.55, 0.55);
    } else a = rnd(-Math.PI, Math.PI);
    const d = inSki ? rnd(110, 240) : rnd(130, 290);
    const x = cam.x + Math.sin(a) * d;
    const z = cam.z + Math.cos(a) * d;
    const y0 = this.world.groundHeightAt(x, z);
    const h = Math.max(y0 + 60, cam.y + d * rnd(0.32, 0.6) * (0.85 + big * 0.15));
    const t0 = this.ft + rnd(0, 0.25);
    const up = rnd(1.0, 1.35);                 // Flugzeit
    const vy = (h - y0) / up;
    const sx = rnd(-6, 6);
    const sz = rnd(-6, 6);
    for (let k = 0; k < 20; k++) {
      const u = k / 20;
      const tt = t0 + up * u;
      this.spark(x + sx * u * up, y0 + vy * u * up, z + sz * u * up, tt, rnd(-1.5, 1.5), rnd(-4, 1), rnd(-1.5, 1.5), rnd(0.35, 0.7), GOLD, 1.1, rnd(0.5, 0.9), 1.5, GRAV * 0.4, 0.4);
    }
    this.burst(x + sx * up, h, z + sz * up, t0 + up, big, d);
    this.sounds.push({ t: t0, kind: 'whistle', d }, { t: t0 + up + Math.min(1.1, d / 340), kind: 'boom', d, big });
    this.flashes.push({ t: t0 + up, v: 0.1 * big });
  }

  burst(x, y, z, t, big, d) {
    const C = [[1, 0.1, 0.06], [0.08, 1, 0.2], [0.1, 0.28, 1], [1, 0.55, 0.1], [1, 0.14, 0.6], [0.1, 0.85, 1], [1, 0.9, 0.7], [0.5, 0.16, 1]];
    const c1 = pick(C);
    const c2 = pick(C);
    const K = 2.3;
    const s = 2.2 + d * 0.0045;
    const kind = pick(['peony', 'peony', 'peony', 'ring', 'willow', 'palm', 'crackle', 'double', 'heart']);
    // Schweif: derselbe Funke noch einmal, etwas später gestartet und schwächer
    const star = (vx, vy, vz, life, c, tail, lag, drag, grav, tw, size = s) => {
      for (let q = 0; q <= tail; q++) this.spark(x, y, z, t + q * lag, vx, vy, vz, life - q * lag * 0.5, c, K * (1 - q / (tail + 1.2)) ** 1.5, size * (1 - q / (tail + 1) * 0.55), drag, grav, tw);
    };
    const ball = (n, v, f) => { for (let i = 0; i < n; i++) { const u = 1 - (2 * (i + 0.5)) / n; const r = Math.sqrt(1 - u * u); const a = i * 2.39996; f(Math.cos(a) * r * v, u * v, Math.sin(a) * r * v, i); } };
    const b = 0.85 + big * 0.25;
    // heller Kern und weicher Schein am Himmel
    this.spark(x, y, z, t - 0.06, 0, 0, 0, 0.4, [1, 0.95, 0.85], 2.6, 20, 1, 0, 0);
    this.spark(x, y, z, t + 0.04, 0, 0, 0, 0.95, kind === 'willow' ? GOLD : c1, 0.34, 105 * b, 1, 0, 0);
    if (kind === 'ring') {
      const ax = rnd(0, Math.PI);
      const ti = rnd(-0.9, 0.9);
      for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; const u = Math.cos(a) * 46 * b; const w = Math.sin(a) * 46 * b; star(u * Math.cos(ax), w * Math.sin(ti) + 3, u * Math.sin(ax) + w * Math.cos(ti), rnd(1.7, 2.1), c1, 5, 0.06, 1.7, 7, 0); }
      ball(40, 20 * b, (vx, vy, vz) => star(vx, vy, vz, rnd(1.4, 1.9), c2, 1, 0.05, 1.7, 6, 0.6));
    } else if (kind === 'willow') ball(70, 42 * b, (vx, vy, vz) => star(vx * rnd(0.85, 1.1), vy * 0.8 + 6, vz * rnd(0.85, 1.1), rnd(3, 3.9), GOLD, 9, 0.09, 1.5, 11, 0.5, s * 0.85));
    else if (kind === 'palm') ball(16, 46 * b, (vx, vy, vz) => star(vx, Math.abs(vy) * 0.75 + 9, vz, rnd(2.2, 2.7), c1, 12, 0.05, 1.3, 14, 0, s * 1.25));
    else if (kind === 'crackle') { ball(60, 38 * b, (vx, vy, vz) => star(vx, vy, vz, rnd(2, 2.6), c1, 1, 0.05, 1.8, 6, 0)); ball(150, 44 * b, (vx, vy, vz) => this.spark(x, y, z, t, vx * rnd(0.6, 1.1), vy * rnd(0.6, 1.1), vz * rnd(0.6, 1.1), rnd(2.4, 3.3), [1, 0.92, 0.7], K * 0.8, s * 0.7, 1.9, 5, 1)); this.sounds.push({ t: t + 1.2 + d / 340, kind: 'crackle', d }); }
    else if (kind === 'double') { ball(60, 25 * b, (vx, vy, vz) => star(vx, vy, vz, rnd(1.6, 2), c2, 3, 0.06, 1.7, 6, 0)); ball(80, 50 * b, (vx, vy, vz) => star(vx, vy, vz, rnd(1.9, 2.4), c1, 4, 0.06, 1.8, 6, 0)); }
    else if (kind === 'heart') {
      const a = Math.atan2(this.camera.position.x - x, this.camera.position.z - z);
      for (let i = 0; i < 46; i++) { const q = (i / 46) * Math.PI * 2; const hx = 16 * Math.sin(q) ** 3; const hy = 13 * Math.cos(q) - 5 * Math.cos(2 * q) - 2 * Math.cos(3 * q) - Math.cos(4 * q); star(hx * 2.7 * b * Math.cos(a), hy * 2.7 * b + 5, -hx * 2.7 * b * Math.sin(a), rnd(2.1, 2.4), [1, 0.08, 0.14], 1, 0.05, 1.9, 5, 0, s * 1.2); }
    } else ball(120, 48 * b, (vx, vy, vz, i) => { const j = rnd(0.92, 1.06); star(vx * j, vy * j, vz * j, rnd(1.9, 2.6), i % 5 === 0 ? c2 : c1, 5, 0.065, 1.7, 7, 0.25); });
  }

  start() {
    this.shown = true;
    this.show = { t: 0, next: 0 };
    this.seen = 0;
    this.sounds = [];
    this.flashes = [];
    this.fw.visible = true;
    this.messages?.push('news', 'Frohes neues Jahr, Open City! 🎆 Kanal 6 wünscht allen eine unfallfreie Fahrt.');
    this.messages?.push('mila', 'FROHES NEUES! 🥳 Schau nach oben!!', { opts: ['Dir auch! 🎉', 'Wo bist du?'], re: ['Das wird unser Jahr!', 'Direkt unter der größten Rakete!'] });
  }

  stop() {
    this.show = null;
    this.flash = 0;
    if (this.fw) {
      this.fw.visible = false;
      // Reste der letzten Raketen nicht beim nächsten Mal zeigen
      for (let i = 0; i < MAX; i++) this.aO.array[i * 4 + 3] = 1e9;
      this.lo = 0;
      this.count = MAX;
      this.flush();
    }
  }

  fireworks(dt) {
    const h = this.dayNight.hour;
    // Countdown: die letzten fünf Sekunden vor Mitternacht
    if (!this.show) {
      if (h > 3.5 && h < 23) this.shown = false;
      const left = this.dayNight.running && h > 23 ? (24 - h) * 25 : 0;
      const n = left > 0 && left <= 5 ? Math.ceil(left) : 0;
      if (n !== this.counted) {
        this.counted = n;
        if (n) this.survival.flash(`<b style="font-size:26px">${n}</b>`, 1.1);
      }
      if (h < 1.5 && !this.shown) { this.start(); this.survival.flash('<b style="font-size:20px">🎆 Frohes neues Jahr!</b>', 4); }
      return;
    }
    const S = this.show;
    S.t += dt;
    this.ft += dt;
    this.fu.uT.value = this.ft;
    // Ablauf: Auftakt, ruhiger Teil mit Steigerung, Finale
    const T = 78;
    S.next -= dt;
    if (S.next <= 0 && S.t < T - 5) {
      const finale = S.t > T - 17;
      const n = finale ? 2 + ((Math.random() * 2) | 0) : S.t < 4 ? 2 : Math.random() < 0.25 ? 2 : 1;
      for (let i = 0; i < n; i++) this.rocket(finale ? 1.25 : rnd(0.75, 1.15));
      S.next = finale ? rnd(0.35, 0.7) : S.t < 4 ? 0.7 : rnd(1.0, 2.3) - Math.min(0.5, S.t * 0.01);
    }
    for (let i = this.sounds.length - 1; i >= 0; i--) {
      const s = this.sounds[i];
      if (s.t > this.ft) continue;
      this.sounds.splice(i, 1);
      this.ambience.firework(s.kind, THREE.MathUtils.clamp(1.15 - s.d / 420, 0.25, 1) * (s.big || 1));
    }
    this.flash *= Math.exp(-dt * 5);
    for (let i = this.flashes.length - 1; i >= 0; i--) if (this.flashes[i].t <= this.ft) { this.flash = Math.max(this.flash, this.flashes[i].v); this.flashes.splice(i, 1); }
    this.flush();
    if (!this.world.rooms.inside) this.seen += dt;
    if (this.seen > 8) this.stats?.day('newyear');
    if (S.t > T + 1) { this.stop(); this.shown = true; }
  }

  // ---------------------------------------------------------------- je Bild (nach weather.update, vor dayNight.update)

  update(dt) {
    this.near -= dt;
    if (this.near < 0) {
      this.near = 1;
      if (this.mode === 'auto' && this.day !== new Date().toDateString()) this.pick();
      if (this.fest && this.decor) this.lod();
    }
    if (!this.fest) return;
    this.t += dt;
    const night = this.dayNight.night ?? 0;
    this.u.uT.value = this.t;
    this.u.uNight.value = Math.max(night, 0.3 * Math.min(1, this.weather?.now.dark || 0));
    if (this.glow.visible) this.glow.material.opacity = 0.42 * night;
    this.signMat.emissiveIntensity = 0.1 + night * 0.5;
    // Verkäufer: kleine Bewegungen, nur wenn man in der Nähe ist
    if (this.close) this.decor.vendors.forEach((r, i) => {
      const t = this.t + i * 7;
      r.upper.rotation.x = 0.05 + Math.sin(t * 1.6) * 0.012;
      r.head.rotation.y = Math.sin(t * 0.5) * 0.45;
      r.head.rotation.x = 0.05 + Math.max(0, Math.sin(t * 0.9)) * 0.12;
      const w = Math.max(0, Math.sin(t * 0.7));
      r.armL.shoulder.rotation.x = -0.55 - w * 0.35;
      r.armL.elbow.rotation.x = -0.75;
      r.armR.shoulder.rotation.x = -0.6 - Math.max(0, Math.sin(t * 0.7 + 2)) * 0.35;
      r.armR.elbow.rotation.x = -0.7 - Math.sin(t * 1.4) * 0.12;
    });
    if (this.fest === 'newyear') this.fireworks(dt);
    if (this.flash > 0.004) this.dayNight.wx.flash = Math.max(this.dayNight.wx.flash || 0, this.flash);
  }

  /** Zeichenhöhe und Sichtweite (Punktgrößen) – einmal je Bild vor dem Zeichnen. */
  prepare(height, viewDist) {
    if (this.u) { this.u.uH.value = height; this.u.uFar.value = viewDist; }
    if (this.fu) this.fu.uH.value = height;
  }

  /** Kleinteile nur in der Nähe zeigen; Lichterketten auch von weitem (die Pisten schauen aufs Dorf). */
  lod() {
    const D = this.decor;
    const c = this.camera.position;
    const d = Math.hypot(c.x - this.center.x, c.z - this.center.z);
    this.close = d < 70;
    for (const r of D.vendors) r.root.visible = this.close;
    for (const m of D.near) m.visible = d < 220;
    D.meshes[0].visible = d < 420; // Pfosten, Kränze, Stände
    D.meshes[1].visible = d < 1300;
    D.meshes[2].visible = d < 260; // Kabel
    const dc = Math.hypot(c.x, c.z);
    if (D.city.length) { D.city[0].visible = dc < 900; D.city[1].visible = dc < 330; }
    const p = this.player.position;
    if (Math.hypot(p.x - this.center.x, p.z - this.center.z) < 75) this.stats?.day('xmas');
  }
}

const pick2 = (rand, a) => a[(rand() * a.length) | 0];
