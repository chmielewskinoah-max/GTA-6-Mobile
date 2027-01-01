import * as THREE from 'three';
import { lookActive, lookKey, lowerDrop, rimStyle, roofMask, neonGroup } from './carlook.js';
import { spoilerGeometry } from './spoiler.js';
import { sitzVon, lampenArt } from './kennzeichen.js';
import { wheelGeometry } from './cars.js';
import { altLack, neuLack, altTeile, rostAttribut, vinylFarbe } from './harlan.js';
import { klappenWinkel } from './frencini.js';
import { klarGlas } from './klarglas.js';
import { teileStoff, radStoff, radDrehung } from './raeder.js';

// Schadensmodell für Autos.
//
// Zustand (c.dmg): Zustand 0–100 % (hp), Motor (eng), Dellen, Anbauteile (Stoßstangen, Hauben,
// Türen, Spiegel: fest → lose → ab), Scheiben (heil → gesprungen → zerbrochen), Lichter, Reifen
// (heil → platt → Rad ab), Lenkung zieht, Rauch → Feuer → Explosion.
//
// Darstellung: Beschädigte Autos in der Nähe bekommen ein eigenes Modell (Kopie des detaillierten
// Modells), das an den Aufprallstellen verformt wird. Lose Teile hängen an ihren Scharnieren und
// pendeln, abgerissene Teile fliegen als eigene Körper davon. Weiter weg (oder wenn zu viele
// beschädigte Autos sichtbar sind) zeigt das normale Modell – der Zustand bleibt erhalten und
// das eigene Modell wird beim Näherkommen aus der Liste der Dellen wieder aufgebaut.

// mult: wie viel Zustand ein Aufprall kostet · lethal: Aufprall, der den Fahrer sofort tötet (m/s)
// (Anbauteile, Reifen, Spiegel, Lichter und Scheiben halten entsprechend mehr aus)
export const DAMAGE_LEVELS = {
  robust: { mult: 0.28, lethal: 40 },       // tödlich ab ca. 215 km/h (Anzeige)
  medium: { mult: 0.55, lethal: 31.5 },     // ab ca. 170 km/h
  realistic: { mult: 1, lethal: 22.2 },     // ab ca. 120 km/h
};

export const PART_NAMES = ['body', 'bumperF', 'bumperR', 'hood', 'trunk', 'doorL', 'doorR', 'mirrorL', 'mirrorR'];
const P = Object.fromEntries(PART_NAMES.map((n, i) => [n, i]));
// Schaden, ab dem ein Teil lose wird / abfällt
const LIMIT = [null, [20, 52], [20, 52], [26, 72], [30, 80], [38, 82], [38, 82], [0, 7], [0, 7]];
// Scheiben: 0 Front, 1 Heck, 2 links, 3 rechts · Lichter: 0/1 vorne L/R, 2/3 hinten L/R
const PANE_CRACK = 10;
const PANE_BREAK = 32;
const MAX_DISP = 0.55;       // stärkste Verformung (m)
const MAX_DENTS = 48;
const VIS_CAP = 6;           // eigene Modelle gleichzeitig
const VIS_IN = 55;
const VIS_OUT = 70;
const FIRE_TIME = 15;        // Sekunden Brand bis zur Explosion
const FIRE_GROW = 8;         // so lange wachsen die Flammen bis zur vollen Größe
const WRECK_BURN = 22;       // so lange brennt das Wrack noch
const WRECK_SMOKE = 70;

const LAYERS = ['paint', 'trim', 'glass', 'lights'];
const BURNT = new THREE.Color(0x0d0c0b);
const RUST = new THREE.Color(0x3b2216);
const ASH = new THREE.Color(0x4a4844);
const METAL = new THREE.Color(0x8c8d90);
const PRIMER = new THREE.Color(0x2a2a2b);
const _c = new THREE.Color();
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _m2 = new THREE.Matrix4();
const _m3 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const rnd = Math.random;

// ---------------------------------------------------------------- Rauschen (für Knautschfalten)

function hash3(x, y, z) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(z, 2147483587);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
/** weiches Wertrauschen −1..1 */
function noise3(x, y, z) {
  const xi = Math.floor(x); const yi = Math.floor(y); const zi = Math.floor(z);
  const xf = x - xi; const yf = y - yi; const zf = z - zi;
  const u = xf * xf * (3 - 2 * xf); const v = yf * yf * (3 - 2 * yf); const w = zf * zf * (3 - 2 * zf);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (dx, dy, dz) => hash3(xi + dx, yi + dy, zi + dz);
  return l(
    l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
    l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v), w,
  ) * 2 - 1;
}

// ---------------------------------------------------------------- Materialien

/** Rückseiten dunkel (Innenseite des Blechs, sichtbar durch Löcher und abgerissene Teile). */
function darkBackfaces(mat, key) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n  if (!gl_FrontFacing) diffuseColor.rgb *= 0.1;');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

function crackedGlass(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aCrack;\nvarying float vCrack;\nvarying vec3 vObjPos;\nvarying vec3 vObjN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCrack = aCrack; vObjPos = position; vObjN = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vCrack;\nvarying vec3 vObjPos;\nvarying vec3 vObjN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (vCrack > 1.5) discard;
  float crackMask = 0.0;
  float crackEdge = 0.0;
  if (vCrack > 0.5) {
    vec3 an = abs(vObjN);
    vec2 p = an.x > an.y && an.x > an.z ? vObjPos.zy : (an.z > an.y ? vObjPos.xy : vObjPos.xz);
    p *= 11.0;
    vec2 ip = floor(p);
    vec2 fp = fract(p);
    float f1 = 8.0;
    float f2 = 8.0;
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec2 g = vec2(float(i), float(j));
        vec2 o = fract(sin(vec2(dot(ip + g, vec2(127.1, 311.7)), dot(ip + g, vec2(269.5, 183.3)))) * 43758.5453);
        float d = length(g + o - fp);
        if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
      }
    }
    crackMask = 1.0;
    crackEdge = 1.0 - smoothstep(0.0, 0.08, f2 - f1);
    diffuseColor.rgb = mix(diffuseColor.rgb * 1.3 + 0.08, vec3(0.95), crackEdge * 0.9);
    diffuseColor.a = mix(0.78, 0.97, crackEdge);
  }`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = mix(roughnessFactor, 0.55, crackMask * (0.4 + crackEdge * 0.6));')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n  metalnessFactor = mix(metalnessFactor, 0.15, crackMask * crackEdge);');
  };
  mat.customProgramCacheKey = () => 'cracked-glass';
  return klarGlas(mat);
}

// ---------------------------------------------------------------- Einteilung der Modelle

/**
 * Dreiecke an Ebenen aufschneiden, damit Teile (Haube, Türen, Stoßstangen) gerade Kanten bekommen.
 * planes: [{ axis: 0|1|2, d, where(cx, cy, cz) }] – nur Dreiecke, deren Mitte where erfüllt, werden geteilt.
 */
function splitGeometry(src, planes) {
  const pos0 = src.attributes.position.array;
  const nrm0 = src.attributes.normal.array;
  const col0 = src.attributes.color ? src.attributes.color.array : null;
  // Dreiecke als Liste von Eckpunkten [x,y,z,nx,ny,nz,(r,g,b)]
  const stride = col0 ? 9 : 6;
  let tris = [];
  for (let i = 0; i < pos0.length / 3; i += 3) {
    const t = new Float32Array(stride * 3);
    for (let k = 0; k < 3; k++) {
      const o = (i + k) * 3;
      t.set([pos0[o], pos0[o + 1], pos0[o + 2], nrm0[o], nrm0[o + 1], nrm0[o + 2]], k * stride);
      if (col0) t.set([col0[o], col0[o + 1], col0[o + 2]], k * stride + 6);
    }
    tris.push(t);
  }
  const lerpV = (t, a, b, f) => {
    const out = new Float32Array(stride);
    for (let k = 0; k < stride; k++) out[k] = t[a * stride + k] + (t[b * stride + k] - t[a * stride + k]) * f;
    return out;
  };
  const mk = (a, b, c) => {
    const t = new Float32Array(stride * 3);
    t.set(a, 0); t.set(b, stride); t.set(c, stride * 2);
    return t;
  };
  const vert = (t, k) => t.subarray(k * stride, k * stride + stride);
  for (const pl of planes) {
    const out = [];
    for (const t of tris) {
      const cx = (t[0] + t[stride] + t[stride * 2]) / 3;
      const cy = (t[1] + t[stride + 1] + t[stride * 2 + 1]) / 3;
      const cz = (t[2] + t[stride + 2] + t[stride * 2 + 2]) / 3;
      if (pl.where && !pl.where(cx, cy, cz)) { out.push(t); continue; }
      const sd = [0, 1, 2].map((k) => t[k * stride + pl.axis] - pl.d);
      const side = sd.map((v) => v >= 0);
      if (side[0] === side[1] && side[1] === side[2]) { out.push(t); continue; }
      // einzelner Punkt auf der anderen Seite
      const lone = side[0] !== side[1] && side[0] !== side[2] ? 0 : side[1] !== side[0] && side[1] !== side[2] ? 1 : 2;
      const a = lone;
      const b = (lone + 1) % 3;
      const c = (lone + 2) % 3;
      const fb = sd[a] / (sd[a] - sd[b]);
      const fc = sd[a] / (sd[a] - sd[c]);
      if (!(fb > 1e-4 && fb < 1 - 1e-4 && fc > 1e-4 && fc < 1 - 1e-4)) { out.push(t); continue; }
      const i1 = lerpV(t, a, b, fb);
      const i2 = lerpV(t, a, c, fc);
      out.push(mk(vert(t, a), i1, i2), mk(i1, vert(t, b), vert(t, c)), mk(i1, vert(t, c), i2));
    }
    tris = out;
  }
  const n = tris.length * 3;
  const pos = new Float32Array(n * 3);
  const nrm = new Float32Array(n * 3);
  const col = col0 ? new Float32Array(n * 3) : null;
  tris.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const o = (i * 3 + k) * 3;
      const v = k * stride;
      pos[o] = t[v]; pos[o + 1] = t[v + 1]; pos[o + 2] = t[v + 2];
      // Normalen nach dem Teilen wieder normieren
      const l = Math.hypot(t[v + 3], t[v + 4], t[v + 5]) || 1;
      nrm[o] = t[v + 3] / l; nrm[o + 1] = t[v + 4] / l; nrm[o + 2] = t[v + 5] / l;
      if (col) { col[o] = t[v + 6]; col[o + 1] = t[v + 7]; col[o + 2] = t[v + 8]; }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  if (col) g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeBoundingSphere();
  return g;
}

/** Welche Dreiecke gehören zu welchem Teil, welcher Scheibe, welchem Licht? Einmal pro Modell. */
function analyseType(t) {
  if (t.dmgInfo) return t.dmgInfo;
  const L = t.length;
  const W = t.width;
  const b = t.body;
  const lamps = t.lamps;
  const seatZ = t.seat.z;
  const doorFront = b.zF - (b.rF + b.gap) - 0.04;
  const doorRear = Math.max(seatZ - 0.5, b.zR + b.rR + b.gap + 0.08);
  const mir = b.mirror;
  const hoodW = W * 0.33;
  const bfZ = L / 2 - 0.42;
  const bfY = lamps.hy - 0.07;
  const brZ = -L / 2 + 0.42;
  const brY = lamps.ty - 0.08;
  const doorX = W / 2 - 0.25;
  const doorY0 = 0.2;
  const doorY1 = b.belt + 0.03;
  const info = { layers: {}, geos: {}, center: [], hinge: [], extent: [], doorFront, doorRear };
  const sums = PART_NAMES.map(() => ({ n: 0, x: 0, y: 0, z: 0, min: new THREE.Vector3(Infinity, Infinity, Infinity), max: new THREE.Vector3(-Infinity, -Infinity, -Infinity) }));

  const inHoodBox = (cx, cy, cz) => Math.abs(cx) < hoodW + 0.12 && cy > lamps.hy - 0.12 && cz > b.ws - 0.1 && cz < L / 2 - 0.2;
  const inTrunkBox = (cx, cy, cz) => Math.abs(cx) < hoodW + 0.12 && cy > lamps.hy - 0.12 && cz < b.re + 0.1 && cz > -L / 2 + 0.2;
  const inDoorBox = (cx, cy, cz) => Math.abs(cx) > W / 2 - 0.4 && cz < doorFront + 0.15 && cz > doorRear - 0.15 && cy > doorY0 - 0.15 && cy < doorY1 + 0.15;
  const planes = [
    { axis: 2, d: bfZ, where: (cx, cy, cz) => cz > bfZ - 0.3 && cy < bfY + 0.15 },
    { axis: 1, d: bfY, where: (cx, cy, cz) => cz > bfZ - 0.15 },
    { axis: 2, d: brZ, where: (cx, cy, cz) => cz < brZ + 0.3 && cy < brY + 0.15 },
    { axis: 1, d: brY, where: (cx, cy, cz) => cz < brZ + 0.15 },
    { axis: 2, d: b.ws + 0.06, where: inHoodBox },
    { axis: 2, d: L / 2 - 0.3, where: inHoodBox },
    { axis: 0, d: hoodW, where: inHoodBox },
    { axis: 0, d: -hoodW, where: inHoodBox },
    { axis: 2, d: b.re - 0.06, where: inTrunkBox },
    { axis: 2, d: -L / 2 + 0.3, where: inTrunkBox },
    { axis: 0, d: hoodW, where: inTrunkBox },
    { axis: 0, d: -hoodW, where: inTrunkBox },
    { axis: 2, d: doorFront, where: inDoorBox },
    { axis: 2, d: doorRear, where: inDoorBox },
    { axis: 1, d: doorY0, where: inDoorBox },
    { axis: 1, d: doorY1, where: inDoorBox },
    { axis: 0, d: doorX, where: inDoorBox },
    { axis: 0, d: -doorX, where: inDoorBox },
  ];

  const partOf = (cx, cy, cz, nx, ny) => {
    const ax = Math.abs(cx);
    if (mir && ax > W / 2 - 0.12 && Math.hypot(ax - mir.x, cy - mir.y, cz - mir.z) < 0.2) return cx > 0 ? P.mirrorL : P.mirrorR;
    if (cz > bfZ && cy < bfY && cy > 0.04) return P.bumperF;
    if (cz < brZ && cy < brY && cy > 0.04) return P.bumperR;
    if (ny > 0.2 && ax < hoodW && cy > lamps.hy - 0.05) {
      if (cz > b.ws + 0.06 && cz < L / 2 - 0.3) return P.hood;
      if (cz < b.re - 0.06 && cz > -L / 2 + 0.3) return P.trunk;
    }
    if (Math.abs(nx) > 0.35 && ax > doorX && cy > doorY0 && cy < doorY1 && cz < doorFront && cz > doorRear) return cx > 0 ? P.doorL : P.doorR;
    return P.body;
  };
  const paneOf = (cx, cy, cz, nx, ny, nz) => {
    if (Math.abs(nx) > 0.42) return cx > 0 ? 2 : 3;
    if (nz > 0.28) return 0;
    if (nz < -0.28) return 1;
    return cz > (b.rf + b.rr) / 2 ? 0 : 1;
  };
  const lightOf = (cx, cz) => (cz > 0 ? (cx > 0 ? 0 : 1) : (cx > 0 ? 2 : 3));

  for (const kind of LAYERS) {
    let src = t.hi[kind];
    if (!src) continue;
    if (src.index) src = src.toNonIndexed(); // (geladene Modelle teilen sich Ecken)
    const g = kind === 'paint' || kind === 'trim' ? splitGeometry(src, planes) : src;
    info.geos[kind] = g;
    if (t.rost && (kind === 'paint' || kind === 'trim')) rostAttribut(g);
    const pos = g.attributes.position.array;
    const n = pos.length / 3;
    const part = new Uint8Array(n);
    const extra = new Uint8Array(n);
    const lists = PART_NAMES.map(() => []);
    for (let tri = 0; tri < n; tri += 3) {
      const a = tri * 3;
      const ax = pos[a]; const ay = pos[a + 1]; const az = pos[a + 2];
      const bx = pos[a + 3]; const by = pos[a + 4]; const bz = pos[a + 5];
      const cx = pos[a + 6]; const cy = pos[a + 7]; const cz = pos[a + 8];
      let nx = (by - ay) * (cz - az) - (bz - az) * (cy - ay);
      let ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      let nz = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      const l = Math.hypot(nx, ny, nz) || 1;
      nx /= l; ny /= l; nz /= l;
      const mx = (ax + bx + cx) / 3; const my = (ay + by + cy) / 3; const mz = (az + bz + cz) / 3;
      const p = kind === 'glass' ? P.body : partOf(mx, my, mz, nx, ny, nz);
      const kuppel = kind === 'glass' && src.attributes.aKlar && src.attributes.aKlar.array[tri] > 0.5;   // Lampenkuppel: gehört zu keiner Scheibe
      const e = kind === 'glass' ? (kuppel ? 9 : paneOf(mx, my, mz, nx, ny, nz)) : kind === 'lights' ? lightOf(mx, mz) : 0;
      for (let k = 0; k < 3; k++) {
        part[tri + k] = p;
        extra[tri + k] = e;
        lists[p].push(tri + k);
        const s = sums[p];
        const o = (tri + k) * 3;
        s.n++; s.x += pos[o]; s.y += pos[o + 1]; s.z += pos[o + 2];
        s.min.min(_v.set(pos[o], pos[o + 1], pos[o + 2]));
        s.max.max(_v);
      }
    }
    info.layers[kind] = { part, extra, lists: lists.map((a) => Uint32Array.from(a)) };
  }
  sums.forEach((s, i) => {
    info.center[i] = s.n ? new THREE.Vector3(s.x / s.n, s.y / s.n, s.z / s.n) : null;
    info.extent[i] = s.n ? { min: s.min.clone(), max: s.max.clone() } : null;
  });
  // Scharniere (Drehpunkte, lokale Koordinaten)
  const ex = info.extent;
  if (ex[P.hood]) info.hinge[P.hood] = new THREE.Vector3(0, ex[P.hood].max.y, ex[P.hood].min.z);
  if (ex[P.trunk]) info.hinge[P.trunk] = new THREE.Vector3(0, ex[P.trunk].max.y, ex[P.trunk].max.z);
  if (ex[P.doorL]) info.hinge[P.doorL] = new THREE.Vector3(ex[P.doorL].max.x - 0.03, (ex[P.doorL].min.y + ex[P.doorL].max.y) / 2, ex[P.doorL].max.z);
  if (ex[P.doorR]) info.hinge[P.doorR] = new THREE.Vector3(ex[P.doorR].min.x + 0.03, (ex[P.doorR].min.y + ex[P.doorR].max.y) / 2, ex[P.doorR].max.z);
  for (const p of [P.bumperF, P.bumperR, P.mirrorL, P.mirrorR]) if (ex[p]) info.hinge[p] = info.center[p].clone();
  // Motorlage (Rauch/Feuer)
  const eng = t.engine;
  info.engine = eng === 'front' ? new THREE.Vector3(0, 0.75, L / 2 - 0.75) : eng === 'rear' ? new THREE.Vector3(0, 0.75, -L / 2 + 0.6) : new THREE.Vector3(0, 0.78, b.re + 0.15);
  t.dmgInfo = info;
  return info;
}

// ---------------------------------------------------------------- Zustand

function newState() {
  return {
    hp: 100,
    eng: 1,
    dents: [],
    part: new Float32Array(PART_NAMES.length),
    partState: new Uint8Array(PART_NAMES.length),    // 0 fest, 1 lose, 2 ab
    angle: new Float32Array(PART_NAMES.length),
    angV: new Float32Array(PART_NAMES.length),
    hangSide: new Int8Array(PART_NAMES.length),
    paneDmg: new Float32Array(4),
    pane: new Uint8Array(4),                          // 0 heil, 1 gesprungen, 2 kaputt
    light: new Uint8Array(4),                         // 1 = kaputt
    tire: new Uint8Array(4),                          // 0 heil, 1 platt, 2 Rad ab
    pull: 0,
    powerF: 1, vmaxF: 1, rollRes: 0, gripF: 1, tirePull: 0,
    fire: 0,            // > 0: brennt seit … Sekunden
    dead: false,        // explodiert (Wrack)
    wreckT: 0,
    burn: 0,
    cut: 0,             // Motor setzt gerade aus
    smokeAcc: 0,
    fireAcc: 0,
    sparkAcc: 0,
    prevSpeed: 0,
    flip: 0, flipV: 0,
    sag: { y: 0, pitch: 0, roll: 0 },
    changed: true,
  };
}

/** Unbeschädigter Zustand für Autos, die nur wegen ihrer Werkstatt-Optik ein eigenes Modell haben. */
const CLEAN = newState();

// ---------------------------------------------------------------- Eigenes Modell eines beschädigten Autos

class DamageVisual {
  constructor(mgr, c) {
    this.mgr = mgr;
    this.car = c;
    const t = mgr.traffic.types[c.type];
    this.t = t;
    // Nerevo, Kolbrand, Perihel: jeder Heckflügel gehört zur Karosserie. Andere mit Serienflügel: der muss für den neuen weichen
    const form = t.mitSpoiler?.(c.look?.spoiler) || (c.look?.spoiler && t.ohneFluegel?.()) || t;
    this.info = analyseType(form);
    this.group = new THREE.Group();
    this.group.matrixAutoUpdate = false;
    this.wheelGroup = new THREE.Group();
    this.wheelGroup.matrixAutoUpdate = false;
    this.layers = {};
    const D = c.dmg || CLEAN;
    // Werkstatt-Optik (carlook.js): Lackart, Dach, Felgen, Spoiler, Tieferlegung, Scheiben, Neon
    const look = c.look || null;
    this.look = look;
    this.paintMat = mgr.paintMat(look, t);
    this.glassMat = mgr.glassMat(look);
    this.drop = look ? lowerDrop(t, look) : 0;
    for (const kind of LAYERS) {
      const src = this.info.geos[kind];
      if (!src) continue;
      const n = src.attributes.position.count;
      const geo = new THREE.BufferGeometry();
      const orig = src.attributes.position.array;
      const pos = new Float32Array(orig);
      const nrm0 = src.attributes.normal.array;
      const nrm = new Float32Array(nrm0);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      let col = null;
      if (kind === 'paint') {
        col = new Float32Array(n * 3);
        for (let i = 0; i < n; i++) { col[i * 3] = c.color.r; col[i * 3 + 1] = c.color.g; col[i * 3 + 2] = c.color.b; }
        if (look && look.roof) {
          // Dach in Zweitfarbe
          const rc = new THREE.Color(look.roof);
          const mask = roofMask(t, orig, n);
          for (let i = 0; i < n; i++) if (mask[i]) { col[i * 3] = rc.r; col[i * 3 + 1] = rc.g; col[i * 3 + 2] = rc.b; }
        }
      } else if (src.attributes.color) {
        col = new Float32Array(src.attributes.color.array);
        if (t.rost && kind === 'trim' && look?.roof) vinylFarbe(src.attributes.aRost.array, col, new THREE.Color(look.roof));
      }
      if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      if (src.attributes.aRost) geo.setAttribute('aRost', src.attributes.aRost);
      if (src.attributes.aKlar) geo.setAttribute('aKlar', src.attributes.aKlar);
      let crack = null;
      if (kind === 'glass') {
        crack = new Float32Array(n);
        geo.setAttribute('aCrack', new THREE.BufferAttribute(crack, 1));
      }
      if (!src.boundingSphere) src.computeBoundingSphere();
      geo.boundingSphere = src.boundingSphere.clone();
      geo.boundingSphere.radius += 0.6;
      const mesh = new THREE.Mesh(geo, kind === 'paint' ? this.paintMat : kind === 'glass' ? this.glassMat : mgr.mats[t.stoffe?.[kind] || kind]);
      mesh.castShadow = kind === 'paint' || kind === 'trim';
      mesh.receiveShadow = kind !== 'lights';
      this.group.add(mesh);
      this.layers[kind] = {
        kind, geo, mesh, n, orig, pos, nrm0, nrm, col, col0: col ? new Float32Array(col) : null, crack,
        disp: new Float32Array(n * 3), hide: new Uint8Array(n), info: this.info.layers[kind],
      };
    }
    const wheelGeo = t.felgen ? t.radsatz.rad(c.felge || 0, t.reifen, look?.rimColor) : look && (look.rims || look.rimColor) ? mgr.rimGeo(t, look) : t.wheelHi;
    this.radMat = t.felgen ? mgr.mats.frenciniRad : mgr.mats.wheel;
    this.wheels = t.wheels.map(() => {
      const m = new THREE.Mesh(wheelGeo, this.radMat);
      m.castShadow = true;
      m.matrixAutoUpdate = false;
      this.wheelGroup.add(m);
      return m;
    });
    // Eigener Radsatz: Nabenkappe und Bremssattel drehen sich nicht mit; Heckspoiler als eigenes, bewegliches Teil
    this.fest = [];
    if (t.felgen) {
      this.fest = t.wheels.map((wh, i) => [t.radsatz.kappe(c.felge || 0), t.radsatz.sattel(i)].map((geo) => {
        const m = new THREE.Mesh(geo, this.radMat);
        m.matrixAutoUpdate = false;
        this.wheelGroup.add(m);
        return m;
      }));
    }
    if (t.klappe) {
      const g = t.klappe.geo.clone();
      const n = g.attributes.position.count;
      g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
      for (let i = 0; i < n; i++) c.color.toArray(g.attributes.color.array, i * 3);
      this.klappe = new THREE.Mesh(g, this.paintMat);
      this.klappe.position.set(0, t.klappe.y, t.klappe.z);
      this.klappe.receiveShadow = true;
      this.group.add(this.klappe);
    }
    this.pivots = [];
    // Spoiler (fährt mit der Karosserie) und Neon (unter dem Auto, ohne Seitenneigung)
    this.extra = [];
    if (look && look.spoiler && !t.mitSpoiler) {
      const sp = spoilerGeometry(form, look.spoiler, c.color);
      if (sp?.paint) this.addExtra(this.group, t.rost ? rostAttribut(sp.paint) : sp.paint, this.paintMat);
      if (sp?.trim) this.addExtra(this.group, sp.trim, mgr.mats.trim);
    }
    this.neon = look && look.neon ? neonGroup(t, look.neon) : null;
    if (this.neon) this.wheelGroup.add(this.neon.group);
    this.group.userData.vehicle = this.wheelGroup.userData.vehicle = c; // (Werkstatt-Halle: bleibt sichtbar)
    mgr.scene.add(this.group, this.wheelGroup);
    // bisherigen Schaden aufbauen
    for (const d of D.dents) this.addDent(d, false);
    this.flushAll();
    for (let p = 1; p < PART_NAMES.length; p++) if (D.partState[p] === 1) this.loosen(p);
    for (let p = 1; p < PART_NAMES.length; p++) if (D.partState[p] === 2) this.hidePart(p);
    this.syncPanes();
    this.syncLights();
    this.burnShown = -1;
    this.syncBurn();
  }

  /** Kennzeichen: sitzt am nächsten Blech, geht mit dessen Beule, Klappe oder loser Stoßstange mit – und ist mit ihr weg. */
  schilder(K, licht) {
    const c = this.car;
    if (!c.kz || c.dmg?.burn > 0.5) return;
    const sitze = sitzVon(this.t);
    this.schildAn ||= sitze.map((m) => this.naechstes(_v.setFromMatrixPosition(m)));
    sitze.forEach((m, i) => {
      const { L, v, p, um, s } = this.schildAn[i];
      if (p && (c.dmg || CLEAN).partState[p] === 2) return;
      _m2.copy(this.group.matrix);
      const pv = this.pivots[p];
      if (pv) {
        pv.updateMatrix();
        const kind = pv.children[0]?.position;
        const h = this.info.hinge[p];
        _m2.multiply(pv.matrix).multiply(_m3.makeTranslation((kind?.x || 0) - h.x, (kind?.y || 0) - h.y, (kind?.z || 0) - h.z));
      }
      // Schild bleibt gerade: es liegt auf der Ecke auf, die am weitesten vorsteht, statt im verbeulten Blech zu versinken
      let z = L.disp[v * 3 + 2];
      for (const q of um) z = s * Math.max(s * z, s * L.disp[q * 3 + 2]);
      _m2.multiply(_m3.makeTranslation(L.disp[v * 3], L.disp[v * 3 + 1], z)).multiply(m);
      K.setze(_m2, c.kz, licht && i === 0 ? lampenArt(this.t) : 0);
    });
  }

  /** Nächste Ecke des Blechs: { L: Lage, v: Ecke, p: Karosserieteil, um: Ecken rund ums Schild, s: Blickrichtung ±1 } */
  naechstes(o) {
    let best = null;
    let d0 = Infinity;
    for (const kind of ['paint', 'trim']) {
      const L = this.layers[kind];
      if (!L) continue;
      for (let i = 0; i < L.n; i++) {
        const d = (L.orig[i * 3] - o.x) ** 2 + (L.orig[i * 3 + 1] - o.y) ** 2 + (L.orig[i * 3 + 2] - o.z) ** 2;
        if (d < d0) { d0 = d; best = { L, v: i, p: L.info.part[i] }; }
      }
    }
    best.s = Math.sign(o.z) || 1;
    best.um = [];
    const { orig, n, info } = best.L;
    for (let i = 0; i < n && best.um.length < 40; i++) if (info.part[i] === best.p && Math.abs(orig[i * 3] - o.x) < 0.3 && Math.abs(orig[i * 3 + 1] - o.y) < 0.2 && Math.abs(orig[i * 3 + 2] - o.z) < 0.14) best.um.push(i);
    return best;
  }

  /** Zusatzteil (Spoiler) in Modellkoordinaten. */
  addExtra(parent, geo, mat) {
    geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    parent.add(m);
    this.extra.push(m);
  }

  dispose() {
    this.mgr.scene.remove(this.group, this.wheelGroup);
    for (const m of this.extra) m.geometry.dispose();
    this.klappe?.geometry.dispose();
    this.neon?.dispose();
    for (const L of Object.values(this.layers)) L.geo.dispose();
    for (const pv of this.pivots) if (pv) pv.traverse((o) => o.geometry?.dispose());
  }

  // ----- Verformung

  /** Delle anwenden (Positionen, Normalen, Kratzer). flush=false: Upload später gesammelt */
  addDent(d, flush = true) {
    const r2 = d.r * d.r;
    for (const L of Object.values(this.layers)) {
      const { orig, disp, n } = L;
      let touched = false;
      for (let i = 0; i < n; i++) {
        const o = i * 3;
        const ox = orig[o]; const oy = orig[o + 1]; const oz = orig[o + 2];
        const dx = ox - d.x;
        const dy = (oy - d.y) * 0.6;
        const dz = oz - d.z;
        const q2 = dx * dx + dy * dy + dz * dz;
        if (q2 >= r2) continue;
        const q = 1 - q2 / r2;
        const f = q * q;
        // weiches Rauschen (große Beulen) + Falten quer zur Kraftrichtung (Blech knickt in Wellen)
        const nz1 = noise3(ox * 2.4 + d.seed, oy * 2.4, oz * 2.4);
        const nz2 = noise3(ox * 3.1, oy * 3.1 + d.seed, oz * 3.1);
        const along = ox * d.dx + oz * d.dz;
        const fold = Math.sin(along * 10 + d.seed + nz2 * 2);
        const amt = d.depth * f * (0.8 + 0.3 * nz1);
        const up = L.nrm0[o + 1];
        let ddx = d.dx * amt + nz2 * amt * 0.12;
        let ddy = -amt * 0.08 + nz1 * amt * 0.12 + fold * amt * (up > 0.5 ? 0.22 : 0.1);
        let ddz = d.dz * amt - nz2 * amt * 0.12;
        // Gesamtverschiebung begrenzen
        const tx = disp[o] + ddx; const ty = disp[o + 1] + ddy; const tz = disp[o + 2] + ddz;
        const tl = Math.hypot(tx, ty, tz);
        if (tl > MAX_DISP) { const k = MAX_DISP / tl; ddx = tx * k - disp[o]; ddy = ty * k - disp[o + 1]; ddz = tz * k - disp[o + 2]; }
        disp[o] += ddx; disp[o + 1] += ddy; disp[o + 2] += ddz;
        touched = true;
        // Kratzer: blankes Blech / Grundierung an der Außenseite, die zum Aufprall zeigt
        if (L.kind === 'paint' && d.scr > 0 && f > 0.08) {
          const facing = -(L.nrm0[o] * d.dx + L.nrm0[o + 2] * d.dz);
          if (facing > 0.1) {
            const s = Math.min(1, f * d.scr * (0.6 + 0.8 * (noise3(ox * 22, oy * 22, oz * 22 + d.seed) * 0.5 + 0.5)));
            const target = nz1 > 0 ? METAL : PRIMER;
            const col = L.col;
            col[o] += (target.r - col[o]) * s * 0.8;
            col[o + 1] += (target.g - col[o + 1]) * s * 0.8;
            col[o + 2] += (target.b - col[o + 2]) * s * 0.8;
            L.colDirty = true;
          }
        }
      }
      if (touched) L.dirty = true;
    }
    if (flush) this.flushAll();
  }

  /** Positionen und Normalen aus Original + Verschiebung neu schreiben. */
  flushAll() {
    for (const L of Object.values(this.layers)) {
      if (!L.dirty && !L.colDirty) continue;
      if (L.dirty) {
        const { orig, disp, pos, nrm0, nrm, hide, n } = L;
        for (let i = 0; i < n; i++) {
          const o = i * 3;
          if (hide[i]) { pos[o] = pos[o + 1] = pos[o + 2] = 0; continue; }
          pos[o] = orig[o] + disp[o];
          pos[o + 1] = orig[o + 1] + disp[o + 1];
          pos[o + 2] = orig[o + 2] + disp[o + 2];
        }
        // Normalen: Original-Normale um die Änderung der Flächennormale drehen (bleibt weich, zeigt Falten)
        for (let tri = 0; tri < n; tri += 3) {
          const a = tri * 3;
          if (disp[a] === 0 && disp[a + 1] === 0 && disp[a + 2] === 0 && disp[a + 3] === 0 && disp[a + 6] === 0 && disp[a + 4] === 0 && disp[a + 7] === 0) {
            continue;
          }
          const f0 = faceNormal(orig, a, _v);
          const f1 = faceNormal(pos, a, _v2);
          if (!f0 || !f1) continue;
          const ddx = _v2.x - _v.x; const ddy = _v2.y - _v.y; const ddz = _v2.z - _v.z;
          for (let k = 0; k < 9; k += 3) {
            let x = nrm0[a + k] + ddx; let y = nrm0[a + k + 1] + ddy; let z = nrm0[a + k + 2] + ddz;
            const l = Math.hypot(x, y, z) || 1;
            nrm[a + k] = x / l; nrm[a + k + 1] = y / l; nrm[a + k + 2] = z / l;
          }
        }
        L.geo.attributes.position.needsUpdate = true;
        L.geo.attributes.normal.needsUpdate = true;
        L.dirty = false;
      }
      if (L.colDirty) {
        L.geo.attributes.color.needsUpdate = true;
        L.colDirty = false;
      }
    }
  }

  // ----- Teile

  /** Teil aus dem Grundmodell herauslösen und als eigenes, drehbares Stück anhängen. */
  buildPart(p) {
    if (this.pivots[p]) return this.pivots[p];
    const hinge = this.info.hinge[p];
    if (!hinge) return null;
    const pivot = new THREE.Group();
    pivot.position.copy(hinge);
    for (const L of Object.values(this.layers)) {
      const list = L.info.lists[p];
      if (!list || !list.length) continue;
      const n = list.length;
      const pos = new Float32Array(n * 3);
      const nrm = new Float32Array(n * 3);
      const col = L.col ? new Float32Array(n * 3) : null;
      const crack = L.crack ? new Float32Array(n) : null;
      for (let k = 0; k < n; k++) {
        const i = list[k];
        const o = i * 3;
        pos[k * 3] = L.orig[o] + L.disp[o];
        pos[k * 3 + 1] = L.orig[o + 1] + L.disp[o + 1];
        pos[k * 3 + 2] = L.orig[o + 2] + L.disp[o + 2];
        nrm[k * 3] = L.nrm[o]; nrm[k * 3 + 1] = L.nrm[o + 1]; nrm[k * 3 + 2] = L.nrm[o + 2];
        if (col) { col[k * 3] = L.col[o]; col[k * 3 + 1] = L.col[o + 1]; col[k * 3 + 2] = L.col[o + 2]; }
        if (crack) crack[k] = L.crack[i];
        L.hide[i] = 1;
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
      if (col) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      if (crack) geo.setAttribute('aCrack', new THREE.BufferAttribute(crack, 1));
      const rost = L.geo.attributes.aRost?.array;
      if (rost) {
        const r = new Float32Array(n * 4);
        for (let k = 0; k < n; k++) for (let e = 0; e < 4; e++) r[k * 4 + e] = rost[list[k] * 4 + e];
        geo.setAttribute('aRost', new THREE.BufferAttribute(r, 4));
      }
      geo.translate(-hinge.x, -hinge.y, -hinge.z);
      const mesh = new THREE.Mesh(geo, L.mesh.material);
      mesh.castShadow = L.mesh.castShadow;
      mesh.userData.kind = L.kind;
      mesh.userData.list = list;
      pivot.add(mesh);
      L.dirty = true;
    }
    this.flushAll();
    this.group.add(pivot);
    this.pivots[p] = pivot;
    return pivot;
  }

  loosen(p) {
    if (p === P.mirrorL || p === P.mirrorR) return;
    this.buildPart(p);
  }

  /** Teil ist weg (abgerissen, bevor das Modell existierte): nur ausblenden. */
  hidePart(p) {
    for (const L of Object.values(this.layers)) {
      const list = L.info.lists[p];
      if (!list) continue;
      for (const i of list) L.hide[i] = 1;
      L.dirty = true;
    }
    if (this.pivots[p]) { this.group.remove(this.pivots[p]); this.pivots[p].traverse((o) => o.geometry?.dispose()); this.pivots[p] = null; }
    this.flushAll();
  }

  /** Teil abreißen: als eigener Körper wegfliegen lassen. */
  detach(p, vel, push) {
    const pivot = this.buildPart(p);
    if (!pivot) return;
    this.group.updateMatrixWorld(true);
    // Versatz der Kinder (hängende Stoßstange) in die Geometrie übernehmen, dann Schwerpunkt bestimmen
    const box = new THREE.Box3();
    pivot.children.forEach((m) => {
      m.updateMatrix();
      m.geometry.applyMatrix4(m.matrix);
      m.position.set(0, 0, 0);
      m.rotation.set(0, 0, 0);
      m.geometry.computeBoundingBox();
      box.union(m.geometry.boundingBox);
    });
    const ctr = box.getCenter(new THREE.Vector3());
    const piece = new THREE.Group();
    for (const m of [...pivot.children]) {
      m.geometry.translate(-ctr.x, -ctr.y, -ctr.z);
      m.geometry.computeBoundingBox();
      piece.add(m);
    }
    _m.copy(pivot.matrixWorld);
    const p0 = ctr.clone().applyMatrix4(_m);
    _q.setFromRotationMatrix(_m);
    this.group.remove(pivot);
    this.pivots[p] = null;
    const size = box.getSize(new THREE.Vector3());
    const mass = Math.max(3, size.x * size.y * size.z * 120 + 4);
    const v = vel.clone().add(push);
    this.mgr.fx.pieces.add(piece, {
      p: p0, q: _q, v,
      w: new THREE.Vector3((rnd() - 0.5) * 6, (rnd() - 0.5) * 5, (rnd() - 0.5) * 6),
      life: 25, mass, bounce: 0.2,
      onEnd: (pc) => pc.mesh.traverse((o) => o.geometry?.dispose()),
      onHit: (pc, sp) => { if (sp > 4) this.mgr.fx.sparks(pc.p.x, pc.p.y, pc.p.z, 4, { speed: 3 }); },
    });
  }

  // ----- Scheiben, Lichter, Brand

  syncPanes() {
    const L = this.layers.glass;
    if (!L) return;
    const D = this.car.dmg || CLEAN;
    const ex = L.info.extra;
    for (let i = 0; i < L.n; i++) L.crack[i] = D.pane[ex[i]] || 0;
    L.geo.attributes.aCrack.needsUpdate = true;
  }

  syncLights() {
    const L = this.layers.lights;
    if (!L) return;
    const D = this.car.dmg || CLEAN;
    const ex = L.info.extra;
    for (let i = 0; i < L.n; i++) {
      const broken = D.light[ex[i]] || D.burn > 0.5;
      const o = i * 3;
      const k = broken ? 0.05 : 1;
      L.col[o] = L.col0[o] * k; L.col[o + 1] = L.col0[o + 1] * k; L.col[o + 2] = L.col0[o + 2] * k;
    }
    L.geo.attributes.color.needsUpdate = true;
  }

  syncBurn() {
    const D = this.car.dmg || CLEAN;
    const b = Math.round(D.burn * 10) / 10;
    if (b === this.burnShown) return;
    this.burnShown = b;
    const P0 = this.layers.paint;
    if (P0) {
      // ungleichmäßig verkohlt: schwarz, stellenweise Rost und graue Asche
      for (let i = 0; i < P0.n; i++) {
        const o = i * 3;
        const x = P0.orig[o]; const y = P0.orig[o + 1]; const z = P0.orig[o + 2];
        const nz = noise3(x * 3, y * 3, z * 3) * 0.5 + 0.5;
        const n2 = noise3(x * 1.3 + 7, y * 1.3, z * 1.3) * 0.5 + 0.5;
        const k = Math.min(1, b * (0.9 + nz * 0.5));
        _c.copy(BURNT).lerp(RUST, Math.max(0, n2 - 0.45) * 1.6).lerp(ASH, Math.max(0, nz - 0.62) * 1.8);
        P0.col[o] = P0.col0[o] + (_c.r - P0.col0[o]) * k;
        P0.col[o + 1] = P0.col0[o + 1] + (_c.g - P0.col0[o + 1]) * k;
        P0.col[o + 2] = P0.col0[o + 2] + (_c.b - P0.col0[o + 2]) * k;
      }
      P0.geo.attributes.color.needsUpdate = true;
      P0.mesh.material = b > 0.5 ? this.mgr.mats.paintBurnt : this.paintMat;
    }
    const T = this.layers.trim;
    if (T && b > 0) {
      for (let i = 0; i < T.col.length; i++) T.col[i] = T.col0[i] * (1 - b * 0.85) + 0.02 * b;
      T.geo.attributes.color.needsUpdate = true;
    }
    for (const m of [...this.wheels, ...this.fest.flat()]) m.material = b > 0.5 ? this.mgr.mats.wheelBurnt : this.radMat;
    if (this.klappe) this.klappe.material = b > 0.5 ? this.mgr.mats.wheelBurnt : this.paintMat;
    // lose, noch angehängte Teile verkohlen mit
    for (const pv of this.pivots) {
      if (!pv) continue;
      for (const m of pv.children) {
        const kind = m.userData.kind;
        const L = this.layers[kind];
        const col = m.geometry.attributes.color;
        if ((kind === 'paint' || kind === 'trim') && L?.col && col) {
          const list = m.userData.list;
          for (let k = 0; k < list.length; k++) {
            const o = list[k] * 3;
            col.array[k * 3] = L.col[o]; col.array[k * 3 + 1] = L.col[o + 1]; col.array[k * 3 + 2] = L.col[o + 2];
          }
          col.needsUpdate = true;
        }
        if (kind === 'paint') m.material = b > 0.5 ? this.mgr.mats.paintBurnt : this.paintMat;
      }
    }
    this.syncLights();
  }

  /** Position aus dem Auto übernehmen (body = Karosserie-Matrix mit Neigung, base = ohne). */
  sync(body, base) {
    const c = this.car;
    const D = c.dmg || CLEAN;
    const t = this.t;
    this.group.matrix.copy(body);
    if (this.drop) this.group.matrix.multiply(_m2.makeTranslation(0, -this.drop, 0)); // tiefergelegt
    this.group.matrixWorldNeedsUpdate = true;
    if (this.neon) {
      // nachts kräftig, am Tag nur ein Schimmer
      const n = this.mgr.fx?.night ?? 0;
      this.neon.glow.opacity = 0.4 + n * 0.6;
      this.neon.tubes.opacity = 1;
    }
    this.wheelGroup.matrix.copy(base);
    this.wheelGroup.matrixWorldNeedsUpdate = true;
    // Räder
    t.wheels.forEach((wh, i) => {
      const m = this.wheels[i];
      const st = D.tire[i];
      for (const f of this.fest[i] || []) f.visible = st !== 2;
      if (st === 2) { m.visible = false; return; }
      m.visible = true;
      const squash = st === 1 ? 0.84 : 1;
      if (t.felgen) {
        const spin = (c.spin + (wh.front ? 0 : c.spinR || 0)) * (st === 1 ? 0.97 : 1);
        for (const [k, teil] of [m, ...this.fest[i]].entries()) {
          teil.matrix.compose(_v.set(0, 0, 0), radDrehung(_q, wh, spin, c.steer, k === 0), _v2.set(wh.w, wh.r, wh.r));
          if (squash !== 1) teil.matrix.premultiply(_m2.makeScale(1, squash, 1));
          teil.matrix.premultiply(_m2.makeTranslation(wh.x, wh.r * squash, wh.z));
          teil.matrixWorldNeedsUpdate = true;
        }
        return;
      }
      _e.set((c.spin + (wh.front ? 0 : c.spinR || 0)) * (st === 1 ? 0.97 : 1), wh.front ? c.steer : 0, 0, 'YXZ');
      _q.setFromEuler(_e);
      m.matrix.compose(_v.set(0, 0, 0), _q, _v2.set(wh.w, wh.r, wh.r));
      if (squash !== 1) m.matrix.premultiply(_m2.makeScale(1, squash, 1));
      m.matrix.premultiply(_m2.makeTranslation(wh.x, wh.r * squash, wh.z));
      m.matrixWorldNeedsUpdate = true;
    });
    if (this.klappe) {
      this.klappe.visible = D.partState[P.trunk] === 0;
      this.klappe.rotation.x = this.look?.spoiler ? 0 : klappenWinkel(t, c);
    }
    // lose Teile pendeln
    for (let p = 1; p < this.pivots.length; p++) {
      const pv = this.pivots[p];
      if (!pv) continue;
      const a = D.angle[p];
      if (p === P.hood) pv.rotation.set(-a, 0, 0);
      else if (p === P.trunk) pv.rotation.set(a, 0, 0);
      else if (p === P.doorL) pv.rotation.set(0, -a, 0);
      else if (p === P.doorR) pv.rotation.set(0, a, 0);
      else if (p === P.bumperF || p === P.bumperR) {
        // hängt an einer Seite herunter
        const side = D.hangSide[p] || 1;
        const hx = this.info.extent[p];
        const span = (hx.max.x - hx.min.x) / 2;
        const hinge = this.info.hinge[p];
        pv.position.set(hinge.x + side * span * 0.85, hinge.y, hinge.z);
        pv.children.forEach((m) => m.position.set(-side * span * 0.85, 0, 0));
        pv.rotation.set((p === P.bumperF ? 1 : -1) * a * 0.35, 0, side * a);
      }
    }
  }
}

function faceNormal(arr, a, out) {
  const ux = arr[a + 3] - arr[a]; const uy = arr[a + 4] - arr[a + 1]; const uz = arr[a + 5] - arr[a + 2];
  const vx = arr[a + 6] - arr[a]; const vy = arr[a + 7] - arr[a + 1]; const vz = arr[a + 8] - arr[a + 2];
  let x = uy * vz - uz * vy; let y = uz * vx - ux * vz; let z = ux * vy - uy * vx;
  const l = Math.hypot(x, y, z);
  if (l < 1e-10) return null;
  return out.set(x / l, y / l, z / l);
}

// ---------------------------------------------------------------- Verwaltung

export class CarDamage {
  constructor(scene, traffic, fx) {
    this.scene = scene;
    this.traffic = traffic;
    this.fx = fx;
    this.level = DAMAGE_LEVELS.medium;
    this.list = new Set();    // Autos mit Schaden
    this.visuals = new Set();
    this.onExplosion = null;  // (x, y, z, power, car)
    this.onFire = null;       // (car) – Auto fängt Feuer
    const wheelMat = traffic.types[0].hiWheels.material;
    this.mats = {
      paint: darkBackfaces(new THREE.MeshPhysicalMaterial({
        color: 0xffffff, vertexColors: true, roughness: 0.28, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide,
      }), 'dmg-paint'),
      paintBurnt: darkBackfaces(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.15, side: THREE.DoubleSide }), 'dmg-burnt'),
      trim: darkBackfaces(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.25, side: THREE.DoubleSide }), 'dmg-trim'),
      glass: crackedGlass(new THREE.MeshStandardMaterial({ color: 0x7d90a0, roughness: 0.05, metalness: 1, transparent: true, opacity: 0.68, depthWrite: false })),
      lights: traffic.lightsMat,
      frencini: teileStoff(true),
      frenciniRad: radStoff(true),
      harlanLack: altLack(true),
      harlanTrim: altTeile(true),
      // Werkstatt-Lack auf dem Harlan: neuer Glanz, der Rost schlägt weiter durch
      harlanMetallic: neuLack({ roughness: 0.34, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.03 }),
      harlanMatte: neuLack({ roughness: 0.78, metalness: 0.12, clearcoat: 0.001, clearcoatRoughness: 1 }),
      harlanPearl: neuLack({ roughness: 0.26, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [250, 520] }),
      wheel: wheelMat,
      wheelBurnt: new THREE.MeshStandardMaterial({ color: 0x161412, roughness: 0.9, metalness: 0.3 }),
    };
    // Werkstatt: Lackarten (gleicher Shader wie der Serienlack, nur Perleffekt hat einen eigenen)
    const paint = (o) => darkBackfaces(new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, side: THREE.DoubleSide, ...o }), 'dmg-paint');
    this.mats.paintMetallic = paint({ roughness: 0.34, metalness: 0.85, clearcoat: 1, clearcoatRoughness: 0.03 });
    this.mats.paintMatte = paint({ roughness: 0.78, metalness: 0.12, clearcoat: 0.001, clearcoatRoughness: 1 });
    this.mats.paintPearl = paint({
      roughness: 0.26, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.04,
      iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [250, 520],
    });
    // getönte Scheiben (gleicher Shader wie die Serienscheiben)
    const glass = (color, opacity) => crackedGlass(new THREE.MeshStandardMaterial({ color, roughness: 0.05, metalness: 1, transparent: true, opacity, depthWrite: false }));
    this.mats.glassTint = [this.mats.glass, glass(0x56626c, 0.78), glass(0x343c43, 0.87), glass(0x121518, 0.94)];
    this.rimGeos = new Map();
    this.lookCars = new Set(); // Autos mit Werkstatt-Optik (brauchen ein eigenes Modell)
    // Shader vorab benutzen: winziges, unsichtbares Dreieck je Material (kein Ruckeln beim ersten Unfall)
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([0, -400, 0, 0, -400, 0, 0, -400, 0], 3));
    tri.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
    tri.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 1, 1, 1], 3));
    tri.setAttribute('aReifen', new THREE.Float32BufferAttribute(new Float32Array(9), 3));
    tri.setAttribute('aCrack', new THREE.Float32BufferAttribute([0, 0, 0], 1));
    tri.setAttribute('aKlar', new THREE.Float32BufferAttribute([0, 0, 0], 1));
    tri.setAttribute('aRost', new THREE.Float32BufferAttribute(new Float32Array(12), 4));
    for (const k of ['paint', 'paintBurnt', 'trim', 'glass', 'wheelBurnt', 'paintPearl', 'frencini', 'frenciniRad', 'harlanLack', 'harlanTrim']) {
      const m = new THREE.Mesh(tri, this.mats[k]);
      m.frustumCulled = false;
      m.castShadow = k !== 'glass';
      m.userData.warmUp = true; // nach dem Laden ausgeblendet (main.js)
      scene.add(m);
    }
    this.time = 0;
  }

  // ----- Werkstatt-Optik

  paintMat(look, t) {
    const f = look?.finish;
    if (t?.rost) return f === 'metallic' ? this.mats.harlanMetallic : f === 'matte' ? this.mats.harlanMatte : f === 'pearl' ? this.mats.harlanPearl : this.mats.harlanLack;
    return f === 'metallic' ? this.mats.paintMetallic : f === 'matte' ? this.mats.paintMatte : f === 'pearl' ? this.mats.paintPearl : this.mats.paint;
  }

  glassMat(look) {
    return this.mats.glassTint[look?.tint || 0] || this.mats.glass;
  }

  /** Felgen-Geometrie für Modell + Design + Farbe (zwischengespeichert). */
  rimGeo(t, look) {
    const key = `${t.name}|${look.rims || 0}|${look.rimColor || ''}`;
    let g = this.rimGeos.get(key);
    if (!g) {
      g = !look.rims && t.radFarbe ? t.radFarbe(look.rimColor) : wheelGeometry(rimStyle(t, look), true);
      this.rimGeos.set(key, g);
    }
    return g;
  }

  /** Optik eines Autos setzen (null / alles Serie: wieder die normalen Instanzen). */
  setLook(c, up) {
    const look = lookActive(up) ? { ...up } : null;
    // unverändert (gleiche Optik, gleiche Lackfarbe): Modell behalten
    const key = look ? `${lookKey(look)}|${c.color.getHexString()}` : '';
    if (key === (c.lookKey || '') && (!look || c.vis)) return;
    c.lookKey = key;
    c.look = look;
    if (look) this.lookCars.add(c);
    else this.lookCars.delete(c);
    if (c.vis) this.dropVisual(c);
    if ((look || (c.dmg && CarDamage.visible(c.dmg))) && this.traffic.constructor.present(c)) this.wantVisual(c, true);
  }

  setLevel(name) {
    this.level = DAMAGE_LEVELS[name] || DAMAGE_LEVELS.medium;
  }

  state(c) {
    if (!c.dmg) {
      c.dmg = newState();
      this.list.add(c);
    }
    return c.dmg;
  }

  /** Weltgeschwindigkeit des Autos */
  velocity(c, out = new THREE.Vector3()) {
    const fx = Math.sin(c.heading);
    const fz = Math.cos(c.heading);
    const sp = c.speed || 0;
    const sl = c.slip || 0;
    return out.set(fx * sp + fz * sl, c.vy || 0, fz * sp - fx * sl);
  }

  /** Lokale Koordinaten (x links, z vorne) eines Weltpunkts */
  toLocal(c, x, z, out) {
    const dx = x - c.x;
    const dz = z - c.z;
    const cs = Math.cos(c.heading);
    const sn = Math.sin(c.heading);
    out.x = dx * cs - dz * sn;
    out.z = dx * sn + dz * cs;
    return out;
  }

  localToWorld(c, lx, ly, lz, out = new THREE.Vector3()) {
    const cs = Math.cos(c.heading);
    const sn = Math.sin(c.heading);
    return out.set(c.x + lx * cs + lz * sn, (c.y || 0) + ly, c.z - lx * sn + lz * cs);
  }

  /**
   * Aufprall.
   * ev: { speed: Geschwindigkeitsänderung quer zur Wand (m/s), x, z: Kontaktpunkt (Welt),
   *       nx, nz: Richtung der Kraft auf das Auto (Welt, Einheitsvektor), scrape: Rutschgeschwindigkeit
   *       entlang der Wand, source: 'wall' | 'car' | 'ground' | 'blast' | 'prop', y: Höhe (lokal) }
   * @returns Verlust an Zustand (0–100)
   */
  impact(c, ev) {
    const v = ev.speed;
    const scrape = ev.scrape || 0;
    if (v < 2.2 && scrape < 4.5) return 0;
    const D = this.state(c);
    if (D.dead && ev.source !== 'blast') return 0;
    const t = this.traffic.types[c.type];
    const info = analyseType(t);
    const guard = c.guard ?? 1; // Karosserieschutz aus der Werkstatt (tuning.js)
    const mult = this.level.mult * guard;
    // Schwellen für Reifen, Spiegel, Lichter und Scheiben: auf robusten Stufen braucht es mehr Tempo
    const tough = 1 / Math.sqrt(mult);
    const L = t.length;
    const W = t.width;
    // Kontaktpunkt und Kraftrichtung im Auto
    const loc = this.toLocal(c, ev.x, ev.z, {});
    const cs = Math.cos(c.heading);
    const sn = Math.sin(c.heading);
    let fnx = ev.nx * cs - ev.nz * sn;
    let fnz = ev.nx * sn + ev.nz * cs;
    const fl = Math.hypot(fnx, fnz) || 1;
    fnx /= fl; fnz /= fl;
    let lx = THREE.MathUtils.clamp(loc.x, -W / 2 + 0.05, W / 2 - 0.05);
    let lz = THREE.MathUtils.clamp(loc.z, -L / 2 + 0.05, L / 2 - 0.05);
    if (ev.source !== 'ground' && ev.source !== 'blast') {
      // auf die Seite des Autos legen, von der die Kraft kommt
      if (Math.abs(fnz) * (W / L) > Math.abs(fnx) * 0.55) lz = -Math.sign(fnz) * L / 2;
      else lx = -Math.sign(fnx) * W / 2;
    }
    const ly = ev.source === 'ground' ? 0.25 : (ev.y ?? 0.5);

    // kleine Rempler kosten kaum etwas, schwere Unfälle dafür richtig
    let loss = 0.7 * Math.pow(Math.max(0, v - 3.5), 1.5) * mult + Math.max(0, scrape - 5) * 0.1 * mult;
    if (ev.source === 'ground') loss *= 0.5;
    D.hp = Math.max(0, D.hp - loss);
    D.changed = true;

    // Delle(n)
    if (ev.source !== 'ground' && (v > 2.5 || scrape > 4.5)) {
      const vv = Math.max(v, scrape * 0.35);
      const depth = Math.min(0.42, 0.012 * Math.pow(vv, 1.35)) * (0.75 + 0.25 * Math.sqrt(this.level.mult)) * (0.4 + 0.6 * guard);
      const r = Math.min(1.25, 0.42 + 0.035 * vv + (ev.source === 'blast' ? 0.5 : 0));
      const scr = scrape > 3 ? Math.min(1.5, scrape / 10) : v > 4 ? 0.35 : 0;
      const dent = { x: lx, y: ly, z: lz, dx: fnx, dz: fnz, depth, r, scr, seed: (rnd() * 50) | 0 };
      this.pushDent(D, dent);
      if (c.vis) c.vis.addDent(dent);
      // Schrammen entlang der Wand: zwei kleinere Dellen in Rutschrichtung
      if (scrape > 6 && ev.tx !== undefined) {
        const tlx = ev.tx * cs - ev.tz * sn;
        const tlz = ev.tx * sn + ev.tz * cs;
        for (const s of [-0.7, -1.4]) {
          const d2 = { ...dent, x: THREE.MathUtils.clamp(lx + tlx * s, -W / 2, W / 2), z: THREE.MathUtils.clamp(lz + tlz * s, -L / 2, L / 2), depth: depth * 0.45, r: r * 0.8, seed: (rnd() * 50) | 0 };
          this.pushDent(D, d2);
          if (c.vis) c.vis.addDent(d2);
        }
      }
    }

    // Zonen: Anbauteile
    const hit = _v.set(lx, ly, lz);
    for (let p = 1; p < PART_NAMES.length; p++) {
      const ctr = info.center[p];
      if (!ctr || D.partState[p] === 2) continue;
      const isMirror = p === P.mirrorL || p === P.mirrorR;
      const reach = isMirror ? 0.9 : p === P.hood || p === P.trunk ? 1.6 : 1.3;
      const d = hit.distanceTo(ctr);
      if (d > reach) continue;
      const k = 1 - d / reach;
      D.part[p] += (isMirror ? (v + scrape * 0.6) * 1.2 * mult : loss * 1.1 + scrape * 0.4 * mult) * k;
      if (ev.source === 'blast') D.part[p] += loss * 0.8;
      this.checkPart(c, p, lx);
    }
    // Scheiben
    const paneHits = [
      lz > L / 2 - 1.3 ? 0.7 : 0.15,
      lz < -L / 2 + 1.1 ? 0.6 : 0.12,
      lx > W / 2 - 0.3 ? 0.9 : 0.1,
      lx < -W / 2 + 0.3 ? 0.9 : 0.1,
    ];
    for (let i = 0; i < 4; i++) {
      D.paneDmg[i] += loss * paneHits[i] * (ev.source === 'blast' ? 3 : 1) + (v > 10 * tough ? (v - 10 * tough) * 0.6 * paneHits[i] : 0);
      this.checkPane(c, i);
    }
    // Lichter
    const lamps = t.lamps;
    const lightPos = [[lamps.hx, lamps.hz], [-lamps.hx, lamps.hz], [lamps.tx, lamps.tz], [-lamps.tx, lamps.tz]];
    lightPos.forEach(([x, z], i) => {
      if (D.light[i]) return;
      const d = Math.hypot(lx - x, lz - z);
      if ((d < 0.8 && v > 3.5 * tough) || (d < 1.3 && v > 8 * tough) || ev.source === 'blast') {
        D.light[i] = 1;
        const w = this.localToWorld(c, x, i < 2 ? lamps.hy : lamps.ty, z);
        this.fx.glass(w.x, w.y, w.z, 6, 0, 0, null);
        if (c.vis) c.vis.syncLights();
      }
    });
    // Reifen / Räder
    t.wheels.forEach((wh, i) => {
      if (D.tire[i] === 2) return;
      const d = Math.hypot(lx - wh.x, lz - wh.z);
      let burst = 0;
      const vb = 13 * tough; // ab hier kann ein Reifen platzen
      if (ev.source === 'ground') burst = v > vb ? (v - vb) * 0.05 : 0;
      else if (d < 0.8) burst = v > vb ? (v - vb) / 10 : 0;
      if (ev.source === 'blast') burst = Math.max(burst, v > 12 ? 0.5 : 0);
      if (burst > 0 && rnd() < burst) {
        const gone = D.tire[i] === 1 ? v > 15 * tough : v > 20 * tough && rnd() < 0.5;
        this.setTire(c, i, gone ? 2 : 1);
      }
    });
    // Motor
    const ed = hit.distanceTo(info.engine);
    D.eng = Math.max(0, D.eng - (loss / 100) * (ed < 1.4 ? 1.1 : 0.3));
    // Lenkung verzogen (Treffer vorne an der Seite)
    if (lz > L * 0.12 && Math.abs(lx) > 0.25 && ev.source !== 'ground') {
      D.pull = THREE.MathUtils.clamp(D.pull + Math.sign(lx) * loss * 0.005, -0.45, 0.45);
    }
    this.derive(c);

    // Effekte am Kontaktpunkt
    const wp = this.localToWorld(c, lx, ly, lz);
    if (v > 5 || scrape > 7) this.fx.sparks(wp.x, wp.y, wp.z, Math.min(30, Math.round(v * 1.2 + scrape)), { speed: 3 + v * 0.3, dx: -ev.nx * 0.3, dz: -ev.nz * 0.3 });
    if (v > 7) {
      this.fx.debris(wp.x, wp.y, wp.z, Math.min(14, Math.round(v * 0.6)), { color: [c.color.getHex(), 0x1b1b1b, 0x8a8a8a], size: 0.07, speed: 2 + v * 0.2, up: 2.5, life: 10 });
      this.fx.dust(wp.x, (c.y || 0), wp.z, 3, 0.8);
    }
    if (D.hp <= 0 && !D.fire && !D.dead) this.ignite(c);
    this.wantVisual(c);
    return loss;
  }

  pushDent(D, dent) {
    D.dents.push(dent);
    if (D.dents.length > MAX_DENTS) {
      // die flachste ältere Delle opfern
      let k = 0;
      for (let i = 1; i < D.dents.length - 8; i++) if (D.dents[i].depth < D.dents[k].depth) k = i;
      D.dents.splice(k, 1);
    }
  }

  checkPart(c, p, lx = 0) {
    const D = c.dmg;
    const [loose, off] = LIMIT[p];
    if (D.partState[p] < 2 && D.part[p] >= off) this.detachPart(c, p);
    else if (D.partState[p] === 0 && D.part[p] >= loose && loose > 0) {
      D.partState[p] = 1;
      D.angle[p] = p === P.hood || p === P.trunk ? 0.15 : 0.08;
      D.angV[p] = 1.5;
      D.hangSide[p] = lx > 0 ? -1 : 1; // die getroffene Seite fällt herunter
      if (c.vis) c.vis.loosen(p);
    }
  }

  detachPart(c, p) {
    const D = c.dmg;
    if (D.partState[p] === 2) return;
    D.partState[p] = 2;
    if (p === P.doorL) this.breakPane(c, 2);
    if (p === P.doorR) this.breakPane(c, 3);
    if (c.vis) {
      const vel = this.velocity(c);
      const info = analyseType(this.traffic.types[c.type]);
      const ctr = info.center[p];
      // vom Auto weg + etwas hoch
      const out = this.localToWorld(c, ctr.x * 2, 0, ctr.z * 1.2, _v2).sub(_v.set(c.x, c.y || 0, c.z));
      out.y = 0;
      out.normalize().multiplyScalar(1.5 + rnd() * 2).setY(1 + rnd() * 2);
      vel.multiplyScalar(0.85);
      c.vis.detach(p, vel, out);
    }
  }

  breakPane(c, i) {
    const D = c.dmg;
    if (D.pane[i] === 2) return;
    D.pane[i] = 2;
    D.paneDmg[i] = Math.max(D.paneDmg[i], PANE_BREAK);
    const t = this.traffic.types[c.type];
    const b = t.body;
    const W = t.width;
    const at = [[0, b.belt + 0.2, b.ws - 0.2], [0, b.belt + 0.15, b.re + 0.25], [W / 2 - 0.1, b.belt + 0.2, t.seat.z], [-W / 2 + 0.1, b.belt + 0.2, t.seat.z]][i];
    const w = this.localToWorld(c, at[0], at[1], at[2]);
    const out = [[Math.sin(c.heading), Math.cos(c.heading)], [-Math.sin(c.heading), -Math.cos(c.heading)], [Math.cos(c.heading), -Math.sin(c.heading)], [-Math.cos(c.heading), Math.sin(c.heading)]][i];
    this.fx.glass(w.x, w.y, w.z, i < 2 ? 26 : 18, out[0], out[1], this.velocity(c));
    if (c.vis) c.vis.syncPanes();
  }

  checkPane(c, i) {
    const D = c.dmg;
    if (D.pane[i] === 2) return;
    // Front- und Heckscheibe (Verbundglas) springen eher, als dass sie zerbrechen
    if (D.paneDmg[i] >= PANE_BREAK * (i < 2 ? 1.8 : 1)) this.breakPane(c, i);
    else if (D.paneDmg[i] >= PANE_CRACK && D.pane[i] === 0) {
      D.pane[i] = 1;
      if (c.vis) c.vis.syncPanes();
    }
  }

  setTire(c, i, st) {
    const D = c.dmg;
    if (D.tire[i] >= st) return;
    D.tire[i] = st;
    const t = this.traffic.types[c.type];
    const wh = t.wheels[i];
    const w = this.localToWorld(c, wh.x, wh.r, wh.z);
    if (st === 1) {
      this.fx.dust(w.x, c.y || 0, w.z, 4, 0.6);
    } else if (st === 2) {
      // Rad rollt davon
      const mesh = t.felgen ? t.radsatz.gruppe(wh, i, c.felge || 0, this.mats.frenciniRad, t.reifen) : new THREE.Mesh(t.wheelHi, this.mats.wheel);
      mesh.castShadow = true;
      const holder = new THREE.Group();
      if (!t.felgen) mesh.scale.set(wh.w, wh.r, wh.r);
      holder.add(mesh);
      const vel = this.velocity(c);
      const side = Math.sign(wh.x);
      const out = new THREE.Vector3(Math.cos(c.heading) * side, 0.5, -Math.sin(c.heading) * side).multiplyScalar(2 + rnd() * 2);
      _q.setFromEuler(_e.set(0, c.heading, 0));
      this.fx.pieces.add(holder, {
        p: w, q: _q, v: vel.multiplyScalar(0.9).add(out),
        w: new THREE.Vector3(Math.cos(c.heading) * (c.speed || 0) / wh.r, rnd() - 0.5, -Math.sin(c.heading) * (c.speed || 0) / wh.r),
        life: 30, mass: 22, bounce: 0.35,
        half: { min: new THREE.Vector3(-wh.w / 2, -wh.r, -wh.r), max: new THREE.Vector3(wh.w / 2, wh.r, wh.r) },
      });
      this.fx.sparks(w.x, (c.y || 0) + 0.2, w.z, 18, { speed: 5 });
    }
    this.derive(c);
  }

  /** Abgeleitete Fahrwerte und Absenkung des Autos (platter Reifen / fehlendes Rad). */
  derive(c) {
    const D = c.dmg;
    const t = this.traffic.types[c.type];
    // Der Motor steckt einiges weg: erst unter 50 % Motorzustand fehlt spürbar Leistung
    const e = Math.min(1, D.eng / 0.5);
    D.powerF = (0.45 + 0.55 * Math.pow(e, 0.8)) * (D.dead ? 0 : D.fire ? 0.7 : 1);
    D.vmaxF = 0.65 + 0.35 * e;
    let roll = 0; let grip = 1; let tpull = 0;
    const drops = [0, 0, 0, 0];
    t.wheels.forEach((wh, i) => {
      const st = D.tire[i];
      if (!st) return;
      const side = Math.sign(wh.x); // + = links
      roll += st === 1 ? 0.8 : 4.5;
      grip *= st === 1 ? 0.92 : 0.7;
      tpull += side * (st === 1 ? 0.18 : 0.6) * (wh.front ? 1 : 0.6);
      drops[i] = st === 1 ? 0.07 : wh.r * 0.8;
      D.vmaxF *= st === 1 ? 0.92 : 0.55;
    });
    D.rollRes = roll;
    D.gripF = grip;
    D.tirePull = tpull;
    // Absenkung: Ebene durch die vier Ecken – die betroffene Ecke/Seite hängt herunter.
    // (Vorzeichen wie beim Zeichnen: Längsneigung negativ = Nase tiefer, Querneigung negativ = links tiefer)
    const w = t.wheels;
    const front = (drops[0] + drops[2]) / 2;
    const rear = (drops[1] + drops[3]) / 2;
    const left = (drops[0] + drops[1]) / 2;
    const right = (drops[2] + drops[3]) / 2;
    const zF = w[0].z;
    const base = zF - w[1].z || t.base;
    const sp = (rear - front) / base;
    const sr = (right - left) / (Math.abs(w[0].x - w[2].x) || 1.6);
    let y = -front - zF * sp;
    // danach so weit anheben, dass kein vorhandenes Rad im Boden verschwindet
    let lift = 0;
    w.forEach((wh, i) => {
      if (D.tire[i] === 2) return;
      lift = Math.max(lift, -drops[i] - (y + wh.z * sp + wh.x * sr));
    });
    y += lift;
    D.sag.y = y;
    D.sag.pitch = Math.asin(THREE.MathUtils.clamp(sp, -0.5, 0.5));
    D.sag.roll = Math.asin(THREE.MathUtils.clamp(sr, -0.5, 0.5));
  }

  // ----- Feuer und Explosion

  /**
   * Von einer Kugel getroffen (Weltpunkt x/y/z): Scheiben springen oder zerbrechen, Reifen werden
   * platt, der Zustand sinkt etwas – genug Treffer setzen das Auto in Brand.
   */
  shot(c, x, y, z, dmg) {
    const D = this.state(c);
    if (D.dead) return;
    dmg *= c.guard ?? 1;
    const t = this.traffic.types[c.type];
    const b = t.body;
    const loc = this.toLocal(c, x, z, {});
    const ly = y - (c.y || 0);
    // Reifen (seitlich in Radhöhe getroffen)
    let tire = -1;
    t.wheels.forEach((wh, i) => {
      if (tire < 0 && Math.abs(loc.x - wh.x) < wh.w / 2 + 0.12 && Math.abs(loc.z - wh.z) < wh.r * 0.9 && ly < wh.r * 2) tire = i;
    });
    if (tire >= 0) this.setTire(c, tire, 1);
    // Scheiben (über der Gürtellinie, zwischen Frontscheibe und Heckscheibe)
    if (b && ly > b.belt + 0.04 && loc.z < b.ws + 0.15 && loc.z > b.re - 0.15) {
      const i = loc.z > b.ws - 0.45 ? 0 : loc.z < b.re + 0.4 ? 1 : loc.x > 0 ? 2 : 3;
      D.paneDmg[i] += dmg * 1.25;
      this.checkPane(c, i);
    }
    D.hp = Math.max(0, D.hp - dmg * 0.25 * Math.sqrt(this.level.mult));
    D.changed = true;
    if (D.hp <= 0 && !D.fire && !D.dead) this.ignite(c);
  }

  ignite(c) {
    const D = this.state(c);
    if (D.fire || D.dead) return;
    D.fire = 0.001;
    D.hp = 0;
    this.derive(c);
    this.onFire?.(c);
  }

  explode(c) {
    const D = c.dmg;
    if (D.dead) return;
    D.dead = true;
    this.onExplode?.(c); // (Statistik, Handy)
    D.fire = 0;
    D.wreckT = 0;
    D.burn = 1;
    D.hp = 0;
    D.eng = 0;
    const t = this.traffic.types[c.type];
    const info = analyseType(t);
    const w = this.localToWorld(c, 0, 0.6, 0);
    this.fx.explosion(w.x, c.y || 0, w.z, 1, [0x1a1918, 0x2b2a28, c.color.getHex()]);
    // alle Scheiben, Lichter; Teile fliegen weg
    this.wantVisual(c, true);
    for (let i = 0; i < 4; i++) this.breakPane(c, i);
    D.light.fill(1);
    for (const p of [P.hood, P.trunk, P.doorL, P.doorR, P.bumperF, P.bumperR, P.mirrorL, P.mirrorR]) {
      if (D.partState[p] === 2 || !info.center[p]) continue;
      const isMirror = p === P.mirrorL || p === P.mirrorR;
      if (rnd() < (p === P.hood || p === P.trunk ? 0.9 : 0.55)) {
        // fliegt weg: vom Auto nach außen und hoch
        D.partState[p] = 2;
        if (c.vis) {
          const ctr = info.center[p];
          const out = this.localToWorld(c, ctr.x * 1.5, 0, ctr.z, new THREE.Vector3()).sub(_v.set(c.x, c.y || 0, c.z)).setY(0).normalize();
          out.multiplyScalar(3 + rnd() * 5).setY(6 + rnd() * 6);
          c.vis.detach(p, this.velocity(c), out);
        }
      } else if (D.partState[p] === 0 && !isMirror) {
        // aufgesprengt, bleibt hängen
        D.partState[p] = 1;
        D.angle[p] = 0.4;
        D.hangSide[p] = rnd() < 0.5 ? -1 : 1;
        if (c.vis) c.vis.loosen(p);
      }
    }
    for (let i = 0; i < 4; i++) if (rnd() < 0.5) D.tire[i] = Math.max(D.tire[i], 1);
    this.derive(c);
    // Wrack hüpft hoch und dreht sich
    c.air = true;
    c.vy = 6.5 + rnd() * 2.5;
    c.speed = (c.speed || 0) * 0.3;
    c.yawRate = (c.yawRate || 0) + (rnd() - 0.5) * 2.5;
    D.flipV = (rnd() < 0.5 ? -1 : 1) * (1.2 + rnd());
    // Farbe für das vereinfachte Modell (in der Ferne)
    c.color = c.color.clone().lerp(BURNT, 0.92);
    this.traffic.recolor(c);
    if (c.vis) c.vis.syncBurn();
    this.onExplosion?.(w.x, (c.y || 0) + 0.5, w.z, 1, c);
  }

  /** Im tiefen Wasser: Motor aus, kein Feuer, Totalschaden. */
  drown(c) {
    const D = this.state(c);
    if (D.dead) return;
    D.dead = true;
    D.fire = 0;
    D.wreckT = WRECK_SMOKE; // raucht und brennt nicht
    D.hp = 0;
    D.eng = 0;
    this.derive(c);
    this.onDrown?.(c);
  }

  /** Komplett reparieren (Werkstatt / Tankstelle). */
  repair(c) {
    if (!c.dmg || c.dmg.dead) return false;
    this.dropVisual(c);
    this.list.delete(c);
    c.dmg = null;
    if (c.look) this.wantVisual(c, true); // Werkstatt-Optik bleibt
    return true;
  }

  // ----- eigenes Modell

  /** Soll das Auto ein eigenes (verformbares) Modell bekommen? (sofort beim Aufprall in der Nähe) */
  wantVisual(c, force = false) {
    if (c.vis) return;
    const cam = this.traffic.camPos;
    const d = cam ? Math.hypot(c.x - cam.x, c.z - cam.z) : 0;
    if (!force && !c.player && d > VIS_IN) return;
    if (this.visuals.size >= VIS_CAP) {
      // das fernste andere Modell abgeben
      let far = null;
      let farD = -1;
      for (const o of this.visuals) {
        if (o.player) continue;
        const od = cam ? Math.hypot(o.x - cam.x, o.z - cam.z) : 0;
        if (od > farD) { farD = od; far = o; }
      }
      if (!far || (farD < d && !c.player && !force)) return;
      this.dropVisual(far);
    }
    this.makeVisual(c);
  }

  makeVisual(c) {
    c.vis = new DamageVisual(this, c);
    this.visuals.add(c);
    this.traffic.writeMatrices(c);
  }

  dropVisual(c) {
    if (!c.vis) return;
    c.vis.dispose();
    c.vis = null;
    this.visuals.delete(c);
    this.traffic.writeMatrices(c);
  }

  /** Lohnt ein eigenes Modell? (sichtbarer Schaden) */
  static visible(D) {
    return D && (D.dents.length > 0 || D.burn > 0 || D.partState.some((s) => s > 0) || D.pane.some((s) => s > 0) || D.tire.some((s) => s > 0) || D.light.some((s) => s));
  }

  /** Alle paar Augenblicke: eigene Modelle an die nächsten beschädigten Autos verteilen. */
  updateVisuals(cam) {
    for (const c of [...this.visuals]) {
      const d = Math.hypot(c.x - cam.x, c.z - cam.z);
      if (!c.player && (d > VIS_OUT || !this.traffic.constructor.present(c))) this.dropVisual(c);
    }
    // getunte Autos (eigene Optik) in der Nähe immer mit eigenem Modell
    for (const c of this.lookCars) {
      if (c.vis || !c.look || !this.traffic.constructor.present(c)) continue;
      if (Math.hypot(c.x - cam.x, c.z - cam.z) < VIS_IN || c.player) this.wantVisual(c, true);
    }
    let made = 0;
    for (const c of this.list) {
      if (c.vis || made > 0) continue;
      if (!this.traffic.constructor.present(c) || !CarDamage.visible(c.dmg)) continue;
      const d = Math.hypot(c.x - cam.x, c.z - cam.z);
      if (d < VIS_IN && (this.visuals.size < VIS_CAP)) { this.makeVisual(c); made++; }
    }
  }

  // ----- pro Bild

  update(dt) {
    this.time += dt;
    for (const c of this.list) {
      const D = c.dmg;
      if (!D) { this.list.delete(c); continue; }
      if (!this.traffic.constructor.present(c)) continue;
      const t = this.traffic.types[c.type];
      const info = analyseType(t);
      const sp = Math.abs(c.speed || 0);
      const accel = dt > 0 ? ((c.speed || 0) - D.prevSpeed) / dt : 0;
      D.prevSpeed = c.speed || 0;
      const near = this.traffic.camPos ? Math.hypot(c.x - this.traffic.camPos.x, c.z - this.traffic.camPos.z) < 160 : true;

      // Motor stottert bei schwerem Schaden
      if (D.cut > 0) D.cut -= dt;
      else if (!D.dead && !D.fire && D.eng < 0.25 && c.player && rnd() < dt * (D.eng < 0.12 ? 1.2 : 0.5)) D.cut = 0.1 + rnd() * 0.25;

      // Rauch, Feuer
      if (near) {
        const e = this.localToWorld(c, info.engine.x, info.engine.y, info.engine.z, _v);
        if (D.dead) {
          D.wreckT += dt;
          if (D.wreckT < WRECK_BURN) {
            const k = 1 - D.wreckT / WRECK_BURN;
            D.fireAcc += dt * 30 * k;
            while (D.fireAcc > 1) {
              D.fireAcc--;
              // Flammen schlagen aus dem Innenraum (durch die Fenster) und aus dem Motorraum
              const b = t.body;
              let w;
              if (rnd() < 0.6) {
                const px = (rnd() - 0.5) * t.width * 0.55;
                const pz = b.re + rnd() * (b.ws - b.re);
                w = this.localToWorld(c, px, b.belt + rnd() * 0.25, pz, _v2);
              } else {
                w = this.localToWorld(c, info.engine.x + (rnd() - 0.5) * 0.9, info.engine.y + 0.25, info.engine.z + (rnd() - 0.5) * 0.7, _v2);
              }
              this.fx.fire(w.x, w.y, w.z, { size: 0.9 + k * 0.8 });
            }
            this.fx.fireGlow(e.x, e.y + 1.6, e.z, 0.6 + k);
          }
          if (D.wreckT < WRECK_SMOKE) {
            D.smokeAcc += dt * (D.wreckT < WRECK_BURN ? 7 : 3);
            while (D.smokeAcc > 1) {
              D.smokeAcc--;
              this.fx.smoke(e.x, e.y + 0.6, e.z, { dark: 1.5, s0: 1, s1: 5, life: 5, a: 0.5, vy: 2.2, spread: 1 });
            }
          }
          // Wrack kippt in der Luft etwas zur Seite und landet wieder
          if (c.air) D.flip += D.flipV * dt;
          else D.flip *= Math.exp(-dt * 6);
          D.flip = THREE.MathUtils.clamp(D.flip, -0.5, 0.5);
        } else if (D.fire > 0) {
          D.fire += dt;
          const k = Math.min(1, D.fire / FIRE_GROW);
          D.fireAcc += dt * (12 + k * 26);
          while (D.fireAcc > 1) {
            D.fireAcc--;
            this.fx.fire(e.x + (rnd() - 0.5) * 0.6, e.y + 0.1, e.z + (rnd() - 0.5) * 0.6, { size: 0.6 + k * 0.9, vx: -Math.sin(c.heading) * (c.speed || 0) * 0.4, vz: -Math.cos(c.heading) * (c.speed || 0) * 0.4 });
          }
          D.smokeAcc += dt * (5 + k * 6);
          while (D.smokeAcc > 1) {
            D.smokeAcc--;
            this.fx.smoke(e.x, e.y + 0.6, e.z, { dark: 1.4, s0: 0.8, s1: 4, life: 4, a: 0.5, vy: 2 });
          }
          this.fx.fireGlow(e.x, e.y + 0.6, e.z, 0.4 + k * 0.8);
          if (D.fire >= FIRE_TIME) this.explode(c);
        } else if ((D.hp < 60 || D.eng < 0.6) && !c.indoor) {
          // weißer → grauer → schwarzer Rauch
          const sev = Math.max(1 - D.hp / 60, (0.6 - D.eng) / 0.6);
          D.smokeAcc += dt * (1.5 + sev * 9);
          while (D.smokeAcc > 1) {
            D.smokeAcc--;
            this.fx.smoke(e.x, e.y + 0.15, e.z, {
              dark: sev * 1.5, s0: 0.3 + sev * 0.4, s1: 1.6 + sev * 2.6, life: 2 + sev * 2, a: 0.25 + sev * 0.35,
              vx: -Math.sin(c.heading) * (c.speed || 0) * 0.3, vz: -Math.cos(c.heading) * (c.speed || 0) * 0.3,
            });
          }
          if (D.hp < 15 && rnd() < dt * 2) this.fx.fire(e.x, e.y + 0.1, e.z, { size: 0.5, life: 0.6 });
        }
      }
      if (D.dead) continue;

      // Funken von der Felge (fehlendes Rad) und über den Boden schleifende Teile
      if (sp > 4 && !c.air && near) {
        D.sparkAcc += dt * Math.min(30, sp * 1.2);
        while (D.sparkAcc > 1) {
          D.sparkAcc--;
          const idx = [];
          D.tire.forEach((s, i) => { if (s === 2) idx.push(i); });
          if (!idx.length && D.partState[P.bumperF] !== 1 && D.partState[P.bumperR] !== 1) break;
          if (idx.length) {
            const wh = t.wheels[idx[(rnd() * idx.length) | 0]];
            const w = this.localToWorld(c, wh.x, 0.05, wh.z, _v2);
            this.fx.sparks(w.x, w.y, w.z, 2, { speed: 2, dx: -Math.sin(c.heading) * 0.8, dz: -Math.cos(c.heading) * 0.8, up: 1.2 });
          } else if (rnd() < 0.3) {
            const front = D.partState[P.bumperF] === 1;
            const side = D.hangSide[front ? P.bumperF : P.bumperR] || 1;
            const w = this.localToWorld(c, -side * t.width * 0.35, 0.05, front ? t.length / 2 - 0.1 : -t.length / 2 + 0.1, _v2);
            this.fx.sparks(w.x, w.y, w.z, 2, { speed: 2, dx: -Math.sin(c.heading) * 0.8, dz: -Math.cos(c.heading) * 0.8, up: 1 });
          }
        }
      }

      // lose Teile: pendeln (Türen schwingen beim Bremsen auf, Fahrtwind drückt Hauben hoch)
      for (let p = 1; p < PART_NAMES.length; p++) {
        if (D.partState[p] !== 1) continue;
        let a = D.angle[p];
        let w = D.angV[p];
        let acc = 0;
        const flutter = Math.sin(this.time * (13 + p) + p) * 0.5 + (rnd() - 0.5);
        if (p === P.hood || p === P.trunk) {
          const target = Math.min(p === P.hood ? 1.15 : 0.9, 0.12 + sp * (p === P.hood ? 0.045 : 0.025));
          acc = (target - a) * 30 - w * 5 + flutter * sp * 0.25;
          a += (w += acc * dt) * dt;
          if (a < 0.03) { a = 0.03; w = Math.abs(w) * 0.3; }
          if (a > 1.3) { a = 1.3; w = -Math.abs(w) * 0.3; }
        } else if (p === P.doorL || p === P.doorR) {
          const outward = (p === P.doorL ? 1 : -1) * (c.speed || 0) * (c.yawRate || 0); // Fliehkraft nach außen
          acc = -accel * 1.4 - outward * 0.5 - sp * sp * 0.004 * Math.sin(a) * 6 - w * 1.2 + flutter * 0.4;
          a += (w += acc * dt) * dt;
          if (a < 0.04) { a = 0.04; w = Math.abs(w) * 0.35; }
          if (a > 1.25) { a = 1.25; w = -Math.abs(w) * 0.4; }
        } else {
          // Stoßstange hängt und schleift
          const target = 0.18 + Math.min(0.2, sp * 0.008);
          acc = (target - a) * 25 - w * 4 + flutter * sp * 0.15;
          a += (w += acc * dt) * dt;
          a = THREE.MathUtils.clamp(a, 0.02, 0.45);
        }
        D.angle[p] = a;
        D.angV[p] = w;
        // bei Tempo abreißen
        if (sp > 17 && rnd() < dt * (sp - 17) * 0.05 * (p === P.doorL || p === P.doorR ? 0.6 : 1)) this.detachPart(c, p);
      }
    }
  }
}

export { analyseType, P as PART };
