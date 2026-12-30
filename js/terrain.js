import * as THREE from 'three';
import { WORLD, CITY_EDGE, AIRFIELD, BUMPS, FARMLAND, GORGE, POND, ALPS } from './layout.js';
import { landHeight, levelled, carveCity, strandHoehe, coastX, lakeDist, riverDist, whatAt, SEA } from './city/plan.js';
import { levelPlots } from './city/plots.js';

// Gelände: Höhenfunktion (Hügel, Schlucht, Teich, Flugplatz-Ebene, Skigebiet, Berge am Kartenrand),
// ein 4-m-Höhenraster für Physik und Darstellung und Kacheln (200 m) mit drei Detailstufen.

export const CHUNK = 200;
export const CELL = 4;
const N = CHUNK / CELL;                    // Zellen pro Kachel und Richtung
const CHUNKS_X = (WORLD.x1 - WORLD.x0) / CHUNK;
const CHUNKS_Z = (WORLD.z1 - WORLD.z0) / CHUNK;
const LOD_HI = 170;                        // bis zu diesem Abstand volle Auflösung (4 m)
const LOD_MID = 480;                       // danach 8 m, weiter weg 20 m (Schritt muss 50 teilen)

// ---------------------------------------------------------------- Rauschen

export function hash(i, j) {
  let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ 0x5bd1e995;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

/** Wertrauschen -1..1 */
export function vnoise(x, z) {
  const i = Math.floor(x);
  const j = Math.floor(z);
  const fx = x - i;
  const fz = z - j;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash(i, j);
  const b = hash(i + 1, j);
  const c = hash(i, j + 1);
  const d = hash(i + 1, j + 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 2 - 1;
}

export function fbm(x, z, oct = 4) {
  let s = 0;
  let a = 1;
  let f = 1;
  let n = 0;
  for (let o = 0; o < oct; o++) {
    s += vnoise(x * f + o * 31.7, z * f - o * 17.3) * a;
    n += a;
    a *= 0.5;
    f *= 2.03;
  }
  return s / n;
}

export const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
const lerp = (a, b, t) => a + (b - a) * t;

/** Abstand zum flachen Kern in der Kartenmitte (0 innerhalb); darum herum wachsen die Hügel. */
export function cityDistance(x, z) {
  const dx = Math.max(Math.abs(x) - CITY_EDGE, 0);
  const dz = Math.max(Math.abs(z) - CITY_EDGE, 0);
  return Math.hypot(dx, dz);
}

/** Nächster Punkt auf einem Linienzug: { d, t (0..1 über die ganze Länge), seg } */
export function nearestOnPolyline(pts, x, z, lens = null) {
  let best = Infinity;
  let bestT = 0;
  let acc = 0;
  let total = 0;
  if (!lens) {
    lens = [];
    for (let i = 0; i < pts.length - 1; i++) lens.push(Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]));
  }
  for (const l of lens) total += l;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i];
    const [bx, bz] = pts[i + 1];
    const vx = bx - ax;
    const vz = bz - az;
    const l2 = vx * vx + vz * vz;
    let t = ((x - ax) * vx + (z - az) * vz) / l2;
    t = Math.max(0, Math.min(1, t));
    const d = Math.hypot(x - ax - vx * t, z - az - vz * t);
    if (d < best) {
      best = d;
      bestT = (acc + t * lens[i]) / total;
    }
    acc += lens[i];
  }
  return { d: best, t: bestT };
}

const GORGE_LENS = [];
for (let i = 0; i < GORGE.pts.length - 1; i++) GORGE_LENS.push(Math.hypot(GORGE.pts[i + 1][0] - GORGE.pts[i][0], GORGE.pts[i + 1][1] - GORGE.pts[i][1]));
const GORGE_BOX = (() => {
  const xs = GORGE.pts.map((p) => p[0]);
  const zs = GORGE.pts.map((p) => p[1]);
  return { x0: Math.min(...xs) - 120, x1: Math.max(...xs) + 120, z0: Math.min(...zs) - 120, z1: Math.max(...zs) + 120 };
})();

function rectMask(x, z, x0, x1, z0, z1, blend) {
  const dx = Math.max(x0 - x, 0, x - x1);
  const dz = Math.max(z0 - z, 0, z - z1);
  return 1 - smooth(0, blend, Math.hypot(dx, dz));
}

// ---------------------------------------------------------------- Höhen

/** Natürliches Gelände ohne Wasser und ohne Straßen. */
export function baseHeight(x, z) {
  if (x < -208) return rim(x, z, inland(x, z));
  const h = landHeight(x, z, inland);
  // Randberge laufen zur Küste hin aus
  const c = smooth(30, -160, x - coastX(z));
  return c > 0 ? rim(x, z, h, c) : h;
}

/** Fertige Höhe im Stadtgebiet: Straßen quer eben, Wasser ausgegraben. */
const streetLevel = (x, z) => levelled(x, z, baseHeight);
export const cityHeight = (x, z) => strandHoehe(x, z, carveCity(x, z, levelPlots(x, z, streetLevel(x, z), streetLevel)), baseHeight);

function inland(x, z) {
  const dCity = cityDistance(x, z);
  const ramp = smooth(18, 170, dCity);
  let h = 0;
  if (ramp > 0) {
    const amp = 3 + 10 * smooth(120, 750, dCity);
    let n = fbm(x / 380, z / 380, 4) * amp + vnoise(x / 70 + 9.1, z / 70 - 3.7) * 0.6;
    n += amp * 0.35;
    // der Norden wird hügeliger (dort kommen später die Villen hin)
    n += smooth(250, 900, -z) * 16 * (0.6 + 0.4 * vnoise(x / 300 + 4.2, z / 300));
    for (const b of BUMPS) {
      const d = Math.hypot(x - b.x, z - b.z);
      if (d < b.r) {
        const t = 1 - d / b.r;
        n += b.h * t * t * (3 - 2 * t);
      }
    }
    // Ackerland: sanfter
    const fd = Math.hypot((x - FARMLAND.x) / FARMLAND.rx, (z - FARMLAND.z) / FARMLAND.rz);
    const f = 1 - smooth(0.75, 1.2, fd);
    if (f > 0) n = lerp(n, n * 0.25 + 1.2, f);
    h = n * ramp;
  }
  // Flugplatz-Hochebene
  const a = rectMask(x, z, AIRFIELD.x0, AIRFIELD.x1, AIRFIELD.z0, AIRFIELD.z1, AIRFIELD.blend);
  if (a > 0) h = lerp(h, AIRFIELD.y, a);
  // Skigebiet: Talboden, Talstufe, Hochtal, Bergkessel
  if (x < ALPS.valley.x0 + 40) h = alpine(x, z, h);
  return h;
}

/** Berge am Kartenrand (im Westen höher); k = Anteil */
function rim(x, z, h, k = 1) {
  const e = Math.min(x - WORLD.x0, WORLD.x1 - x, z - WORLD.z0, WORLD.z1 - z);
  if (e < 270) {
    const H = (150 + 150 * smooth(-1300, -1800, x)) * k;
    h += Math.pow((270 - e) / 270, 1.6) * H * (0.8 + 0.25 * vnoise(x / 120, z / 120));
  }
  return h;
}

// ---------------------------------------------------------------- Skigebiet

/** Talstufe: gleichmäßig steil, oben und unten weich auslaufend (0..1 → 0..1). */
function stepProfile(t) {
  const A = 0.2;
  const S = 1 / (1 - A);
  if (t <= 0) return 0;
  if (t >= 1) return 1;
  if (t < A) return (S * t * t) / (2 * A);
  if (t > 1 - A) return 1 - (S * (1 - t) * (1 - t)) / (2 * A);
  return S * (A / 2 + t - A);
}

const RIDGE_SEGS = [];
for (const r of ALPS.ridges) {
  for (let i = 0; i < r.pts.length - 1; i++) {
    const [ax, az, ah] = r.pts[i];
    const [bx, bz, bh] = r.pts[i + 1];
    RIDGE_SEGS.push({ ax, az, ah, vx: bx - ax, vz: bz - az, vh: bh - ah, l2: (bx - ax) ** 2 + (bz - az) ** 2, R: r.R, k: r.k || 1.6 });
  }
}

/** Hangprofil 1 (Kamm) .. 0 (Fuß); oben abgerundet, unten flach auslaufend. */
function ridgeProfile(q, k) {
  const r = Math.sqrt(q * q + 0.01) - 0.1;
  return r >= 0.905 ? 0 : Math.pow(1 - r / 0.905, k);
}

/** Höhe der Bergkämme über dem Hochtal an der Stelle (weiches Maximum über alle Kämme). */
export function mountainHeight(x, z) {
  let sum = 0;
  let top = 0;
  for (const s of RIDGE_SEGS) {
    let t = ((x - s.ax) * s.vx + (z - s.az) * s.vz) / s.l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - s.ax - s.vx * t, z - s.az - s.vz * t);
    if (d >= s.R) continue;
    const c = (s.ah + s.vh * t - ALPS.step.y) * ridgeProfile(d / s.R, s.k);
    if (c > top) top = c;
    sum += c;
  }
  if (top <= 0) return 0;
  // Potenzmittel: wo sich zwei Kämme treffen, wird es nur wenig höher als der höhere
  let p = 0;
  for (const s of RIDGE_SEGS) {
    let t = ((x - s.ax) * s.vx + (z - s.az) * s.vz) / s.l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - s.ax - s.vx * t, z - s.az - s.vz * t);
    if (d >= s.R) continue;
    const c = (s.ah + s.vh * t - ALPS.step.y) * ridgeProfile(d / s.R, s.k);
    p += (c / top) ** 8;
  }
  return top * Math.pow(p, 1 / 8);
}

/** Höhe des Talbodens / der Talstufe / des Hochtals ohne Berge. */
export function alpineBase(x) {
  const V = ALPS.valley;
  const S = ALPS.step;
  return V.y * smooth(V.x0, V.x1, x) + (S.y - V.y) * stepProfile((S.x0 - x) / (S.x0 - S.x1));
}

function alpine(x, z, low) {
  const S = ALPS.step;
  const V = ALPS.village;
  // das Hügelland läuft am Fuß der Talstufe aus
  const keep = 1 - smooth(S.x0 + 60, S.x0 - 120, x);
  // im Skidorf und auf den Pisten bleibt es ruhig
  const vm = rectMask(x, z, V.x0, V.x1, V.z0, V.z1, V.blend);
  const calm = Math.max(vm, pisteCalm(x, z));
  // Kämme leicht verbogen, damit die Hänge nicht wie Kegel aussehen
  const wx = x + 110 * fbm(x / 620 - 4.1, z / 620 + 2.7, 3);
  const wz = z + 110 * fbm(x / 620 + 8.3, z / 620 - 6.2, 3);
  const m = mountainHeight(wx, wz) * (1 - 0.6 * vm);
  let h = low * keep + alpineBase(x) + m;
  // felsiges Rauschen in den Bergen (große Formen + Details), im Hochtal ruhig
  const hi = smooth(40, 260, m);
  const rough = (4 + 0.05 * m + 12 * hi) * (1 - 0.7 * calm);
  h += fbm(x / 300 + 11, z / 300 - 5, 4) * rough * smooth(S.x0 + 40, S.x0 - 80, x);
  // Grate und Rinnen (gefaltetes Rauschen) in den hohen Lagen
  // (gedrehte Koordinaten, damit das Raster des Rauschens nicht als Kante zu sehen ist)
  const r1 = 1 - Math.abs(vnoise((x * 0.87 + z * 0.5) / 150 + 5.5, (z * 0.87 - x * 0.5) / 150 - 1.7));
  const r2 = 1 - Math.abs(vnoise((x * 0.57 - z * 0.82) / 70 - 2.2, (z * 0.57 + x * 0.82) / 70 + 4.4));
  h += (r1 * r1 * 18 + r2 * r2 * 6 - 9) * hi * (1 - 0.8 * calm);
  h += vnoise(x / 45 + 3.3, z / 45 - 8.1) * 2.2 * hi * (1 - 0.85 * calm);
  return h;
}

/**
 * Schneedecke 0..1: im Skigebiet ab etwa 70 m, auf den übrigen Randbergen weiter oben.
 * (Gleiche Funktion für Bodenfarbe, Bäume, Straßenbelag und Reifenhaftung.)
 */
export function snowCover(x, z, h) {
  const line = 72 + 48 * smooth(-1250, -900, x) + 16 * vnoise(x / 95 + 1.3, z / 95 - 2.9);
  return smooth(line - 16, line + 18, h);
}

/** Präparierte Piste (1 = mitten drauf). */
export function pisteMask(x, z) {
  return pisteCalm(x, z);
}

/** Pisten: 1 = mitten auf der Piste (glatter), 0 = daneben. */
function pisteCalm(x, z) {
  let best = 0;
  for (const p of PISTE_SEGS) {
    if (x < p.x0 || x > p.x1 || z < p.z0 || z > p.z1) continue;
    let t = ((x - p.ax) * p.vx + (z - p.az) * p.vz) / p.l2;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - p.ax - p.vx * t, z - p.az - p.vz * t);
    const c = 1 - smooth(p.w * 0.6, p.w + 25, d);
    if (c > best) best = c;
  }
  return best;
}
const PISTE_SEGS = [];
for (const p of ALPS.pistes || []) {
  for (let i = 0; i < p.pts.length - 1; i++) {
    const [ax, az] = p.pts[i];
    const [bx, bz] = p.pts[i + 1];
    const R = p.w + 25;
    PISTE_SEGS.push({
      ax, az, vx: bx - ax, vz: bz - az, l2: (bx - ax) ** 2 + (bz - az) ** 2 || 1, w: p.w,
      x0: Math.min(ax, bx) - R, x1: Math.max(ax, bx) + R, z0: Math.min(az, bz) - R, z1: Math.max(az, bz) + R,
    });
  }
}

/** Wasserspiegel des Bachs an einer Stelle der Schlucht (t 0..1). */
export function gorgeBed(t) {
  return lerp(GORGE.bed0, GORGE.bed1, Math.pow(t, 0.8));
}

/** Schlucht und Teich in das Gelände graben. */
export function carveWater(x, z, h) {
  if (x > GORGE_BOX.x0 && x < GORGE_BOX.x1 && z > GORGE_BOX.z0 && z < GORGE_BOX.z1) {
    const g = nearestOnPolyline(GORGE.pts, x, z, GORGE_LENS);
    if (g.d < 110) {
      const bed = gorgeBed(g.t);
      const wobble = vnoise(x / 18, z / 18) * 1.5;
      const d = Math.max(0, g.d + wobble);
      const wall = d < GORGE.halfW ? -0.45 * (1 - (d / GORGE.halfW) ** 2) : Math.pow((d - GORGE.halfW) / 58, 1.4) * 52;
      const target = bed + wall;
      if (target < h) h = target;
    }
  }
  const dp = Math.hypot(x - POND.x, z - POND.z) / (POND.r * (1 + 0.12 * vnoise(x / 25, z / 25)));
  if (dp < 2.2) {
    const target = dp < 1 ? POND.y - 0.75 * (1 - dp * dp) : POND.y + (dp - 1) * 3.2;
    h = lerp(target, h, smooth(1.25, 2.2, dp));
  }
  return h;
}

/** Wasserspiegel an der Stelle (oder null, wenn kein Wasser). */
export function waterLevelAt(x, z) {
  if (x > -170) {
    if (x > coastX(z) - 40 || lakeDist(x, z) < 24) return SEA;
    if (x > 603.8 && z > 246 && z < 340) return SEA; // Nordkai und Ecke des Fischereibeckens: Wasser bis an die Kaimauer
    if (riverDist(x, z) > 24) return null;
    const w = whatAt(x, z); // Fluss oder Brücke darüber
    return w === 2 || w === 4 || z < -106 || x > 640 ? SEA : null;
  }
  const dp = Math.hypot(x - POND.x, z - POND.z);
  if (dp < POND.r * 1.15) return POND.y;
  if (x > GORGE_BOX.x0 && x < GORGE_BOX.x1 && z > GORGE_BOX.z0 && z < GORGE_BOX.z1) {
    const g = nearestOnPolyline(GORGE.pts, x, z, GORGE_LENS);
    if (g.d < GORGE.halfW + 3) return gorgeBed(g.t) + 0.12;
  }
  return null;
}

// ---------------------------------------------------------------- Gelände-Kacheln

export class Terrain {
  /**
   * @param heightFn (x, z) -> endgültige Höhe (mit Wasser, Straßen, Grundstücken)
   * @param colorFn  (x, z, h, ny, out) -> schreibt Farbe (linear) nach out
   * @param nearRoad (x, z) -> true, wenn eine Straße in der Nähe ist (für grobe Stufen)
   * @param holeFn   (x0, z0, x1, z1) -> true = Zelle weglassen (unter der Stadt)
   */
  constructor(scene, material, { heightFn, colorFn, nearRoad, holeFn }) {
    this.scene = scene;
    this.material = material;
    this.heightFn = heightFn;
    this.colorFn = colorFn;
    this.nearRoad = nearRoad;
    this.holeFn = holeFn;
    this.lodScale = 1; // Detailgrad (Einstellung): kleiner = früher gröber
    this.grids = new Map();
    this.chunks = [];
    for (let cj = 0; cj < CHUNKS_Z; cj++) {
      for (let ci = 0; ci < CHUNKS_X; ci++) {
        const x0 = WORLD.x0 + ci * CHUNK;
        const z0 = WORLD.z0 + cj * CHUNK;
        this.chunks.push({ ci, cj, x0, z0, meshes: {}, shown: null });
      }
    }
    this.builds = 0;
  }

  grid(ci, cj) {
    const k = ci * 1000 + cj;
    let g = this.grids.get(k);
    if (!g) {
      g = new Float32Array((N + 1) * (N + 1));
      const x0 = WORLD.x0 + ci * CHUNK;
      const z0 = WORLD.z0 + cj * CHUNK;
      for (let j = 0; j <= N; j++) {
        for (let i = 0; i <= N; i++) g[j * (N + 1) + i] = this.heightFn(x0 + i * CELL, z0 + j * CELL);
      }
      this.grids.set(k, g);
    }
    return g;
  }

  /** Höhe auf der dargestellten Oberfläche (gleiche Dreiecke wie das Mesh). */
  heightAt(x, z) {
    x = Math.max(WORLD.x0 + 0.001, Math.min(WORLD.x1 - 0.001, x));
    z = Math.max(WORLD.z0 + 0.001, Math.min(WORLD.z1 - 0.001, z));
    const gx = (x - WORLD.x0) / CELL;
    const gz = (z - WORLD.z0) / CELL;
    const ci = Math.floor(gx / N);
    const cj = Math.floor(gz / N);
    const lx = gx - ci * N;
    const lz = gz - cj * N;
    const i = Math.min(N - 1, Math.floor(lx));
    const j = Math.min(N - 1, Math.floor(lz));
    const fx = lx - i;
    const fz = lz - j;
    const g = this.grid(ci, cj);
    const r = N + 1;
    const h00 = g[j * r + i];
    const h11 = g[(j + 1) * r + i + 1];
    if (fx > fz) {
      const h10 = g[j * r + i + 1];
      return h00 + (h10 - h00) * fx + (h11 - h10) * fz;
    }
    const h01 = g[(j + 1) * r + i];
    return h00 + (h11 - h01) * fx + (h01 - h00) * fz;
  }

  /** Normale (y-Anteil) für Steigungsabfragen. */
  slopeAt(x, z) {
    const e = 1.5;
    const dx = (this.heightAt(x + e, z) - this.heightAt(x - e, z)) / (2 * e);
    const dz = (this.heightAt(x, z + e) - this.heightAt(x, z - e)) / (2 * e);
    return 1 / Math.sqrt(1 + dx * dx + dz * dz);
  }

  buildMesh(ch, step) {
    const n = N / step;           // Zellen
    const s = CELL * step;        // Kantenlänge einer Zelle
    const r = n + 3;              // Raster mit einem Rand für die Normalen
    const H = new Float32Array(r * r);
    const hi = step === 1;
    const g = hi ? this.grid(ch.ci, ch.cj) : null;
    const drop = step === 1 ? 0 : step === 2 ? 0.25 : 0.7;
    for (let j = -1; j <= n + 1; j++) {
      for (let i = -1; i <= n + 1; i++) {
        const x = ch.x0 + i * s;
        const z = ch.z0 + j * s;
        let h;
        if (hi && i >= 0 && j >= 0 && i <= n && j <= n) h = g[j * (N + 1) + i];
        else {
          h = this.heightFn(x, z);
          // grobe Stufen dürfen Straßen in Einschnitten nicht verdecken: dort das Minimum nehmen
          if (!hi && i >= 0 && j >= 0 && i <= n && j <= n && this.nearRoad(x, z)) {
            const q = s * 0.5;
            for (const [ox, oz] of [[q, 0], [-q, 0], [0, q], [0, -q], [q, q], [-q, -q], [q, -q], [-q, q]]) h = Math.min(h, this.heightFn(x + ox, z + oz));
          }
          h -= drop;
        }
        H[(j + 1) * r + (i + 1)] = h;
      }
    }
    const vcount = (n + 1) * (n + 1) + 4 * (n + 1);
    const pos = new Float32Array(vcount * 3);
    const nor = new Float32Array(vcount * 3);
    const col = new Float32Array(vcount * 3);
    const uv = new Float32Array(vcount * 2);
    const c = { r: 0, g: 0, b: 0 };
    let v = 0;
    const put = (x, y, z, nx, ny, nz) => {
      pos[v * 3] = x; pos[v * 3 + 1] = y; pos[v * 3 + 2] = z;
      nor[v * 3] = nx; nor[v * 3 + 1] = ny; nor[v * 3 + 2] = nz;
      col[v * 3] = c.r; col[v * 3 + 1] = c.g; col[v * 3 + 2] = c.b;
      uv[v * 2] = x / 5; uv[v * 2 + 1] = z / 5;
      return v++;
    };
    const idx = (i, j) => j * (n + 1) + i;
    for (let j = 0; j <= n; j++) {
      for (let i = 0; i <= n; i++) {
        const h = H[(j + 1) * r + (i + 1)];
        const dx = (H[(j + 1) * r + i + 2] - H[(j + 1) * r + i]) / (2 * s);
        const dz = (H[(j + 2) * r + i + 1] - H[j * r + i + 1]) / (2 * s);
        const l = Math.sqrt(1 + dx * dx + dz * dz);
        const x = ch.x0 + i * s;
        const z = ch.z0 + j * s;
        this.colorFn(x, z, h + drop, 1 / l, c);
        put(x, h, z, -dx / l, 1 / l, -dz / l);
      }
    }
    // Schürze an den Kanten gegen Lücken zur Nachbarkachel
    const skirt = step === 1 ? 2.5 : step === 2 ? 5 : 10;
    const edges = [];
    const addEdge = (list) => {
      const start = v;
      for (const k of list) {
        c.r = col[k * 3]; c.g = col[k * 3 + 1]; c.b = col[k * 3 + 2];
        put(pos[k * 3], pos[k * 3 + 1] - skirt, pos[k * 3 + 2], nor[k * 3], nor[k * 3 + 1], nor[k * 3 + 2]);
      }
      edges.push({ list, start });
    };
    const south = [], north = [], west = [], east = [];
    for (let i = 0; i <= n; i++) { north.push(idx(i, 0)); south.push(idx(n - i, n)); }
    for (let j = 0; j <= n; j++) { west.push(idx(0, n - j)); east.push(idx(n, j)); }
    addEdge(north); addEdge(east); addEdge(south); addEdge(west);

    const index = [];
    const hole = new Uint8Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const x = ch.x0 + i * s;
        const z = ch.z0 + j * s;
        if (this.holeFn(x, z, x + s, z + s)) { hole[j * n + i] = 1; continue; }
        const a = idx(i, j);
        const b = idx(i + 1, j);
        const cc = idx(i + 1, j + 1);
        const d = idx(i, j + 1);
        // Diagonale a-cc wie in heightAt
        index.push(a, cc, b, a, d, cc);
      }
    }
    // Zelle hinter jedem Schürzenstück (Reihenfolge wie addEdge): keine Schürze an ausgelassenen Zellen
    const behind = [(k) => k, (k) => k * n + n - 1, (k) => (n - 1) * n + n - 1 - k, (k) => (n - 1 - k) * n];
    for (const [e, { list, start }] of edges.entries()) {
      for (let k = 0; k < list.length - 1; k++) {
        if (hole[behind[e](k)]) continue;
        const a = list[k];
        const b = list[k + 1];
        const as = start + k;
        const bs = start + k + 1;
        index.push(a, b, bs, a, bs, as);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(index);
    geo.computeBoundingSphere();
    const mesh = new THREE.Mesh(geo, this.material);
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.visible = false;
    this.scene.add(mesh);
    this.builds++;
    return mesh;
  }

  /**
   * Detailstufen und Sichtbarkeit der Kacheln nach Kameraabstand.
   * @param budget wie viele Kacheln in diesem Bild höchstens neu gebaut werden
   */
  update(cam, viewDist, budget = 2) {
    for (const ch of this.chunks) {
      const dx = Math.max(ch.x0 - cam.x, 0, cam.x - ch.x0 - CHUNK);
      const dz = Math.max(ch.z0 - cam.z, 0, cam.z - ch.z0 - CHUNK);
      const d = Math.hypot(dx, dz);
      let want = d > viewDist ? 0 : d < LOD_HI * this.lodScale ? 1 : d < LOD_MID * this.lodScale ? 2 : 5;
      if (want && !ch.meshes[want]) {
        if (budget > 0 || !ch.shown) {
          ch.meshes[want] = this.buildMesh(ch, want);
          budget -= want === 1 ? 2 : 1;
        } else {
          want = ch.shown; // vorerst die alte Stufe behalten
        }
      }
      if (want !== ch.shown) {
        if (ch.shown) ch.meshes[ch.shown].visible = false;
        if (want) ch.meshes[want].visible = true;
        ch.shown = want;
      }
      // weit entfernte Detailstufen wieder freigeben
      if (ch.meshes[1] && d > LOD_HI * this.lodScale + 260 && ch.shown !== 1) {
        this.scene.remove(ch.meshes[1]);
        ch.meshes[1].geometry.dispose();
        ch.meshes[1] = null;
      }
      if (ch.meshes[2] && d > Math.max(LOD_MID * this.lodScale, viewDist) + 400 && ch.shown !== 2) {
        this.scene.remove(ch.meshes[2]);
        ch.meshes[2].geometry.dispose();
        ch.meshes[2] = null;
      }
    }
  }
}
