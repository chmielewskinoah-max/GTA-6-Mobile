// Stadtplan zum Rechnen: Straßennetz, Häuserblöcke, Viertel, Höhen und die Abfrage „was ist hier?“.
// Ohne three.js. Wird einmal beim Laden gerechnet und von Gelände, Straßen, Häusern, Verkehr,
// Fußgängern, Navi und Karte benutzt.

import { STREETS, STUBS, RIVER, TYPES, SEA, CENTER, SLABS, NORDRAND, NORDKAI, ZUFAHRT, AREAS, HILLS, LAKE, COAST, HARBOR, VILLA_RIDGE } from './streets.js';
import { curve, buildGraph, inset, inPoly, polyArea, offset } from './graph.js';

export { SEA, CENTER, TYPES, HARBOR, LAKE };
export const CURB = 0.15;
export const RIVER_BED = SEA - 3;

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;

const mk = (s, stub = false) => ({ id: s.id, name: s.name || '', type: s.type, ...TYPES[s.type], closed: !!s.closed, stub, P: curve(s.pts || [s.at, s.to], !!s.closed) });
const lines = [...STREETS.map((s) => mk(s)), ...STUBS.map((s) => mk(s, true))];
const river = mk({ id: 'fluss', name: 'Silberfluss', type: 'fluss', pts: RIVER });

/** Straßennetz ohne Fluss (Verkehr, Navi) */
export const NET = buildGraph(lines);
/** Netz mit Fluss: seine Flächen sind die Blöcke */
const FULL = buildGraph([...lines, river]);

// ---------------------------------------------------------------- Punktabstände (Raster über alle Straßenpunkte)

const GRID = 24;
const gkey = (i, j) => i * 8192 + j;
function lineIndex(ls, reach) {
  const m = new Map();
  ls.forEach((l, li) => {
    for (let i = 0; i + 1 < l.P.length; i++) {
      const [ax, az] = l.P[i];
      const [bx, bz] = l.P[i + 1];
      for (let a = Math.floor((Math.min(ax, bx) - reach) / GRID); a <= Math.floor((Math.max(ax, bx) + reach) / GRID); a++) {
        for (let b = Math.floor((Math.min(az, bz) - reach) / GRID); b <= Math.floor((Math.max(az, bz) + reach) / GRID); b++) {
          const k = gkey(a + 200, b + 200);
          let q = m.get(k);
          if (!q) m.set(k, (q = []));
          q.push(li, i);
        }
      }
    }
  });
  return m;
}
const STREET_IDX = lineIndex(lines, 30);
const best = lines.map(() => ({ d: Infinity, x: 0, z: 0, i: 0, t: 0 }));
const touched = [];
/** Nächster Punkt jeder Straße im Umkreis von 30 m (füllt best; gibt die Nummern der Straßen zurück). */
function nearStreets(x, z) {
  for (const li of touched) best[li].d = Infinity;
  touched.length = 0;
  const q = STREET_IDX.get(gkey(Math.floor(x / GRID) + 200, Math.floor(z / GRID) + 200));
  if (!q) return touched;
  for (let k = 0; k < q.length; k += 2) {
    const li = q[k];
    const P = lines[li].P;
    const i = q[k + 1];
    const [ax, az] = P[i];
    const vx = P[i + 1][0] - ax;
    const vz = P[i + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz || 1)));
    const px = ax + vx * t;
    const pz = az + vz * t;
    const d = Math.hypot(x - px, z - pz);
    const b = best[li];
    if (b.d === Infinity) touched.push(li);
    if (d < b.d) { b.d = d; b.x = px; b.z = pz; b.i = i; b.t = t; }
  }
  return touched;
}

/** Nächste Stadtstraße: { line, d, edge (Abstand zum Fahrbahnrand), x, z } oder null (nur bis 30 m) */
export function nearestStreet(x, z) {
  let r = null;
  for (const li of nearStreets(x, z)) {
    const e = best[li].d - lines[li].hw;
    if (!r || e < r.edge) r = { line: lines[li], d: best[li].d, edge: e, x: best[li].x, z: best[li].z };
  }
  return r;
}

function lineDist(P, x, z) {
  let b = Infinity;
  for (let i = 0; i + 1 < P.length; i += 1) {
    const vx = P[i + 1][0] - P[i][0];
    const vz = P[i + 1][1] - P[i][1];
    const t = Math.max(0, Math.min(1, ((x - P[i][0]) * vx + (z - P[i][1]) * vz) / (vx * vx + vz * vz)));
    const dx = x - P[i][0] - vx * t;
    const dz = z - P[i][1] - vz * t;
    const d = dx * dx + dz * dz;
    if (d < b) b = d;
  }
  return Math.sqrt(b);
}
const RIVER_COARSE = river.P.filter((_, i) => i % 4 === 0 || i === river.P.length - 1);
export const riverDist = (x, z) => lineDist(RIVER_COARSE, x, z);
export const RIVER_LINE = river.P;
/** Mündung: die Flussmitte läuft unter Wasser weiter hinaus, bis der Meeresgrund ebenso tief ist */
const MUND = [...RIVER_COARSE.filter((p) => p[0] > 500), [730, 249], [790, 262]];
export const mundDist = (x, z) => lineDist(MUND, x, z);

// ---------------------------------------------------------------- Höhen

/** x-Wert der Wasserkante */
export function coastX(z) {
  const C = COAST;
  if (z <= C[0][0]) return C[0][1];
  for (let i = 0; i + 1 < C.length; i++) {
    if (z <= C[i + 1][0]) {
      const t = (z - C[i][0]) / (C[i + 1][0] - C[i][0]);
      return lerp(C[i][1], C[i + 1][1], t * t * (3 - 2 * t));
    }
  }
  return C[C.length - 1][1];
}

/** Parksee: < 0 im Wasser, Abstand zum Ufer in m (ungefähr) */
export function lakeDist(x, z) {
  const c = Math.cos(LAKE.rot);
  const s = Math.sin(LAKE.rot);
  const dx = x - LAKE.x;
  const dz = z - LAKE.z;
  const u = dx * c + dz * s;
  const v = -dx * s + dz * c;
  const a = Math.atan2(v / LAKE.rz, u / LAKE.rx);
  const wob = 1 + 0.10 * Math.sin(3 * a + 1.2) + 0.06 * Math.sin(5 * a);
  return (Math.hypot(u / LAKE.rx, v / LAKE.rz) / wob - 1) * Math.min(LAKE.rx, LAKE.rz);
}

function villaHill(x, z) {
  let sum = 0;
  const P = VILLA_RIDGE.pts;
  for (let i = 0; i + 1 < P.length; i++) {
    const vx = P[i + 1][0] - P[i][0];
    const vz = P[i + 1][1] - P[i][1];
    const t = Math.max(0, Math.min(1, ((x - P[i][0]) * vx + (z - P[i][1]) * vz) / (vx * vx + vz * vz)));
    const d = Math.hypot(x - P[i][0] - vx * t, z - P[i][1] - vz * t) / VILLA_RIDGE.R;
    if (d >= 1) continue;
    const q = 1 - d * d;
    sum = Math.max(sum, lerp(P[i][2], P[i + 1][2], t) * q * q * (1.0 + 0.15 * d));
  }
  return sum;
}

/** Hügel der Stadt ohne Straßen, Küste und See. */
function hills(x, z) {
  let h = 1.4;
  for (const b of HILLS) {
    const d2 = ((x - b.x) ** 2 + (z - b.z) ** 2) / (b.r * b.r);
    if (d2 < 6) h += b.h * Math.exp(-d2 * 1.6);
  }
  // Norden: die Wohnhänge steigen zum Villenhügel an
  const wob = 40 * Math.sin(x / 95) + 25 * Math.sin(x / 41 + 1.3);
  h += 27 * smooth(-205 + wob * 0.4, -560 + wob, z) * (0.75 + 0.25 * Math.sin(x / 120 + 0.6));
  h += villaHill(x, z) * smooth(-440, -620, z);
  h += 0.7 * Math.sin(x / 37 + z / 61) * Math.cos(z / 43 - x / 83);
  // Flusstal
  const dr = Math.min(riverDist(x, z), lakeDist(x, z) + 26);
  h = lerp(0.5, h, smooth(22, 125, dr));
  return h;
}

/**
 * Höhe im Osten der Karte (ab dem westlichen Stadtrand). oldFn = bisheriges Gelände:
 * am Westrand und weit draußen im Norden und Süden geht es darin über.
 */
export function landHeight(x, z, oldFn) {
  const west = smooth(-208, -118, x);
  if (west <= 0) return oldFn(x, z);
  // Einflussgebiet der Stadt (nach Süden und Norden auslaufend)
  const far = smooth(470, 640, z) + smooth(-880, -1080, z);
  let h = hills(x, z);
  const old = far > 0 || west < 1 ? oldFn(x, z) : 0;
  if (far > 0) h = lerp(h, old, Math.min(1, far));
  h = lerp(old, h, west);
  // Strandebene
  const cx = coastX(z);
  const d = x - cx;
  if (d > -190) {
    const flat = 1.7 + 11 * smooth(-215, -400, z) * (1 - smooth(-900, -1100, z)) + 5 * smooth(520, 700, z);
    h = lerp(h, Math.min(h, flat), smooth(-190, -75, d));
    const prof = d < 0 ? SEA + 0.4 - d * 0.075 : Math.max(-12, SEA + 0.4 - d * 0.07);
    h = lerp(h, prof, smooth(-58, -14, d));
  }
  return h;
}

/** Höhe der Stadt: Straßen liegen quer zur Fahrtrichtung eben (Hügel nur längs). */
export function levelled(x, z, base) {
  let sw = 0;
  let sh = 0;
  let mx = 0;
  for (const li of nearStreets(x, z)) {
    const b = best[li];
    const l = lines[li];
    const inner = l.hw + 1.5;
    const w = 1 - smooth(inner, l.hw + (l.walk || 3) + 9, b.d);
    if (w <= 0) continue;
    const q = (w * w) / (b.d + 1.5);
    sw += q;
    sh += q * base(b.x, b.z);
    if (w > mx) mx = w;
  }
  const h = base(x, z);
  return sw > 0 ? lerp(h, sh / sw, mx) : h;
}

/** Südufer des Hafens: aufgeschüttete Böschung an der Kante der Kaifläche, davor flache Dünen */
function southShore(x, z, h) {
  const S = SLABS[0].land;
  const out = Math.max(0, x - 603);                          // östlich der Kaimauer fällt die Böschung steil ab
  const d = Math.hypot(Math.max(0, z - S), out * 3.2);
  const n = Math.sin(x * 0.19 + z * 0.07) + Math.sin(x * 0.083 - z * 0.13 + 2) + 0.6 * Math.sin(x * 0.31 + z * 0.23 + 1);
  const dune = (0.42 + 0.3 * n) * smooth(4, 13, d) * (1 - smooth(20, 34, d)) * smooth(520, 540, x) * (1 - smooth(588, 600, x));
  const y = 1.66 - 0.02 * Math.min(d, 8) - 0.21 * Math.max(0, d - 8) + dune;
  return lerp(h, Math.max(h, y), smooth(498, 508, z));
}

/** Lage zu einer Linie: { d = Abstand (rechts der Laufrichtung und hinter den Enden positiv), x, z = nächster Punkt } */
const _lage = { d: 0, x: 0, z: 0 };
function lageZu(P, x, z) {
  let m = Infinity;
  for (let i = 0; i + 1 < P.length; i++) {
    const vx = P[i + 1][0] - P[i][0];
    const vz = P[i + 1][1] - P[i][1];
    const s = ((x - P[i][0]) * vx + (z - P[i][1]) * vz) / (vx * vx + vz * vz);
    const t = Math.max(0, Math.min(1, s));
    const px = P[i][0] + vx * t;
    const pz = P[i][1] + vz * t;
    const d = Math.hypot(x - px, z - pz);
    if (d >= m) continue;
    m = d;
    const ende = (s < 0 && i === 0) || (s > 1 && i + 2 === P.length);
    _lage.d = !ende && vx * (z - pz) - vz * (x - px) < 0 ? -d : d;
    _lage.x = px;
    _lage.z = pz;
  }
  return _lage;
}

// ---------------------------------------------------------------- Strandpromenade: Holzweg und Dünen

const PROM = lines.find((l) => l.id === 'promenade');
const PROM_KANTE = PROM.hw + PROM.walk; // Straßenmitte bis Außenkante Gehweg
export const HOLZWEG = { z0: -232, z1: 116, w: 3.4, luecke: [-65.4, -46.6] }; // Lücke: Rampe der Seebrücke
/** Holzstege quer über den Sand (z) */
export const STRANDSTEGE = [-322, -268, -178, -120, -14, 82, 150];
/** Abstand von der Gehwegkante aufs Meer zu; lage.x/z = nächster Punkt der Straßenmitte */
export function promSeite(x, z, out = null) {
  const L = lageZu(PROM.P, x, z);
  if (out) { out.x = L.x; out.z = L.z; }
  return -L.d - PROM_KANTE;
}
/** Punkt s Meter vor der Gehwegkante bei z (Holzweg folgt der Straße) */
export function promPunkt(z, s) {
  const P = PROM.P;
  let i = 0;
  while (i + 2 < P.length && P[i + 1][1] < z) i++;
  const n = (k) => { const a = P[Math.max(0, k - 1)]; const b = P[Math.min(P.length - 1, k + 1)]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; };
  const t = (z - P[i][1]) / (P[i + 1][1] - P[i][1]);
  const a = n(i); const b = n(i + 1);
  const nx = lerp(a[0], b[0], t); const nz = lerp(a[1], b[1], t); const l = Math.hypot(nx, nz);
  return [lerp(P[i][0], P[i + 1][0], t) + (nx / l) * (PROM_KANTE + s), z + (nz / l) * (PROM_KANTE + s)];
}
export const aufHolzweg = (z) => z >= HOLZWEG.z0 && z <= HOLZWEG.z1 && !(z > HOLZWEG.luecke[0] && z < HOLZWEG.luecke[1]);
const _pr = { x: 0, z: 0 };
/** Geländehöhe zwischen Promenade und Strand. base = Höhe ohne Straßen */
export function strandHoehe(x, z, h, base) {
  if (x < 596 || x > 690 || z < -400 || z > 196) return h;
  const s = promSeite(x, z, _pr);
  if (s < -2 || s > 40) return h;
  const w = HOLZWEG.w;
  const k = smooth(HOLZWEG.z0 - 8, HOLZWEG.z0, z) * (1 - smooth(HOLZWEG.z1, HOLZWEG.z1 + 8, z));
  if (k > 0) h = lerp(h, base(_pr.x, _pr.z), k * (1 - smooth(w + 1, w + 7, s)));
  // Dünen im Norden, eine kleine Reihe vor der Flussmündung
  const d = smooth(-238, -252, z) * smooth(-400, -384, z) + smooth(122, 134, z) * (1 - smooth(178, 192, z));
  if (d > 0 && s > 0) {
    const n = Math.sin(x * 0.17 + z * 0.09) + Math.sin(x * 0.07 - z * 0.12 + 2) + 0.6 * Math.sin(x * 0.29 + z * 0.23 + 1);
    let weg = 1;
    for (const q of STRANDSTEGE) weg = Math.min(weg, smooth(1.4, 5.5, Math.abs(z - q)));
    h += d * weg * (0.72 + 0.36 * n) * smooth(1, 7, s) * (1 - smooth(15, 27, s));
  }
  return h;
}

/** Wasser graben: Parksee, Flussmündung vor der Promenade, Hafenbecken. */
export function carveCity(x, z, h) {
  if (x < -170) return h;
  const ld = lakeDist(x, z);
  if (ld < 22) {
    const t = ld < 0 ? SEA - 0.2 + ld * 0.12 : SEA - 0.2 + ld * 0.24;
    h = Math.min(h, Math.max(SEA - 2.6, t));
  }
  if (z < -106 && x < 60 && z > -240) {
    // Flusslauf im Park: flache Ufer statt Kaimauern
    const r = riverDist(x, z);
    if (r < 34) h = lerp(h, Math.min(h, lerp(SEA - 1.6, Math.max(h, SEA), smooth(12, 33, r))), smooth(-106, -122, z));
  }
  if (x > 650) {
    // Die Rinne öffnet sich wie ein Trichter; zum Strand hin läuft das Ufer rund und flach aus
    const r = mundDist(x, z);
    const w = 13.5 + 9 * smooth(660, 720, x);
    const b = 10.5 + (z < 243 ? 24 : 14) * smooth(653, 700, x);
    if (r < w + b) h = Math.min(h, lerp(SEA - 3.2, Math.max(h, SEA - 3.2), smooth(w, w + b, r)));
  }
  if (x > HARBOR.x0 - 14 && z > HARBOR.z0 - 10 && z < HARBOR.z1 + 16) {
    const x0 = HARBOR.x0 + 30 * smooth(HARBOR.z1 - 8, HARBOR.z1 + 6, z); // am Südufer reicht das Land weiter hinaus
    const k = smooth(x0 - 12, x0, x) * smooth(HARBOR.z0 - 8, HARBOR.z0, z) * (1 - smooth(HARBOR.z1, HARBOR.z1 + 16, z));
    h = lerp(h, Math.min(h, HARBOR.y), k);
  }
  // Becken vor dem Nordkai: unter der Kaifläche beginnt der Abfall, an der Mauer ist es schon tief
  if (x > 592 && z > 246 && z < 306) {
    const k = smooth(-5.6, -1.2, -lageZu(NORDKAI, x, z).d) * smooth(246, 252, z);
    if (k > 0) h = lerp(h, Math.min(h, lerp(-7.3, HARBOR.y, smooth(258, 292, z))), k);
  }
  if (z > 496 && z < 600 && x > 500 && x < 640) h = southShore(x, z, h);
  return h;
}

// ---------------------------------------------------------------- Blöcke

/** Block: { id, poly (Bordstein), inner (hinter dem Gehweg) | null, use, zone, area, cx, cz, face } */
export const BLOCKS = [];
let OUTER = null;
for (const f of FULL.faces) {
  if (f.area < 0) { if (!OUTER || f.area < OUTER.area) OUTER = f; continue; }
  const poly = inset(f, 0, 6);
  const area = polyArea(poly);
  if (area < 40) continue;
  const walk = Math.max(...f.half.map((h) => h.edge.line.walk || 0));
  BLOCKS.push({ id: BLOCKS.length, face: f, poly, area, walk, use: '', zone: '', inner: null, cx: 0, cz: 0, quay: f.half.some((h) => h.edge.line.water) });
}
/** Mittelpunkt einer Fläche (Schwerpunkt) */
export function centroid(P) {
  let a = 0;
  let x = 0;
  let z = 0;
  for (let i = 0; i < P.length; i++) {
    const q = P[(i + 1) % P.length];
    const c = P[i][0] * q[1] - q[0] * P[i][1];
    a += c;
    x += (P[i][0] + q[0]) * c;
    z += (P[i][1] + q[1]) * c;
  }
  return [x / (3 * a), z / (3 * a)];
}
export function zoneAt(x, z) {
  const r = Math.hypot(x - CENTER.x, z - CENTER.z);
  if (r < 118) return 'zentrum';
  if (z < -248) return 'hang';
  if (r < 196) return 'mitte';
  if (x > 405 && z < 214) return 'strand';
  if (x < 8 && z < 108) return 'west';
  if (x < 150 && z > 100) return 'altstadt';
  if (x > 430 && z > 214) return 'hafen';
  return 'fabrik';
}
/** Fläche hinter dem Gehweg: jede Seite um die eigene Gehwegbreite nach innen */
function innerPoly(b, extra = 0) {
  const old = b.face.half.map((h) => h.edge.hw);
  // Gehwegbreite je Straße (Flussseite: schmaler Uferweg)
  const uniq = new Map();
  for (const h of b.face.half) if (!uniq.has(h.edge)) uniq.set(h.edge, h.edge.hw);
  for (const [e, hw] of uniq) e.hw = hw + (e.line.water ? 3.2 : e.line.walk || 0) + extra;
  const P = inset(b.face, 0, 2.5);
  for (const [e, hw] of uniq) e.hw = hw;
  return polyArea(P) > 60 && polyArea(P) < b.area && old.length ? P : null;
}
for (const b of BLOCKS) {
  [b.cx, b.cz] = centroid(b.poly);
  b.zone = zoneAt(b.cx, b.cz);
  b.inner = innerPoly(b);
  if (b.quay) b.use = 'ufer';
}
for (const a of AREAS) {
  const b = BLOCKS.find((q) => inPoly(q.poly, a.at[0], a.at[1]));
  if (b) b.use = a.use;
  else console.warn('Stadtplan: kein Block für', a.use);
}
for (const s of SLABS) {
  const poly = [];
  s.pts.forEach((p, i) => {
    const q = s.pts[(i + 1) % s.pts.length];
    const n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4));
    for (let k = 0; k < n; k++) poly.push([p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n, -2, -1]);
  });
  const [cx, cz] = centroid(poly);
  BLOCKS.push({ id: BLOCKS.length, poly, area: polyArea(poly), walk: 0, use: s.use, zone: s.use, inner: null, cx, cz, quay: false, slab: s, face: null });
}

// ---------------------------------------------------------------- Stadtrand: Bordstein und Gehweg außen

const outerCurb = inset(OUTER, 0, 6);
const degree1 = new Set(FULL.nodes.filter((n) => n.out.length === 1).map((n) => n.id));
/**
 * Gehwegstreifen am Stadtrand als Vierecke: { a, b (Bordstein), c, d (außen), water }.
 * An offenen Enden (Anschlussstraßen, Flussenden) bleibt er weg.
 */
export const RIM = [];
{
  const n = outerCurb.length;
  const isEnd = (p) => p[3] >= 0 && degree1.has(p[3]);
  const wOf = (p) => (p[2] >= 0 ? (FULL.edges[p[2]].line.water ? 4 : FULL.edges[p[2]].line.walk) : 0);
  // Breite an den Ecken aus den Nachbarn
  const W = outerCurb.map(wOf);
  for (let pass = 0; pass < 8; pass++) for (let i = 0; i < n; i++) if (!W[i]) W[i] = W[(i + n - 1) % n] || W[(i + 1) % n];
  const out = outerCurb.map((p, i) => {
    const a = outerCurb[(i + n - 1) % n];
    const b = outerCurb[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [p[0] - ((b[1] - a[1]) / l) * W[i], p[1] + ((b[0] - a[0]) / l) * W[i]];
  });
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    if (isEnd(outerCurb[i]) || isEnd(outerCurb[j])) continue;
    const e = outerCurb[i][2] >= 0 ? outerCurb[i][2] : outerCurb[j][2];
    const a = outerCurb[i];
    const b = outerCurb[j];
    const offen = a[1] > 267 && b[1] > 267 && a[1] < 272 && Math.min(a[0], b[0]) > ZUFAHRT.x0 && Math.max(a[0], b[0]) < ZUFAHRT.x1 - 1;
    const water = e >= 0 && !!FULL.edges[e].line.water;
    // kai: Uferstreifen ohne Gehweg – unter dem Nordkai gilt die Kaifläche, an der Mündung endet die Promenade am Strand
    RIM.push({ a, b, c: out[j], d: out[i], water, offen, kai: water && (amNordkai(b[0], b[1]) || anMuendung(a[0], a[1])) });
  }
}
export const OUTER_CURB = outerCurb;

// ---------------------------------------------------------------- Was ist hier? (Raster 1 m, an Kanten genau)

export const BOX = { x0: -240, z0: -500, x1: 720, z1: 540 };
const RW = BOX.x1 - BOX.x0;
const RH = BOX.z1 - BOX.z0;
/** 0 außen, 1 Fahrbahn, 2 Fluss, 3 Rand-Gehweg, ≥ 10: Block (Nummer + 10), −1: Kante – genau prüfen */
const raster = new Int16Array(RW * RH);
const mixed = new Map(); // Zelle → [Blocknummern / 'R'-Viereckindizes]
{
  const fill = (P, v, only = null) => {
    // Zeilenweise füllen (Zellmitten)
    let z0 = Infinity;
    let z1 = -Infinity;
    for (const p of P) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    for (let j = Math.max(0, Math.floor(z0 - BOX.z0)); j <= Math.min(RH - 1, Math.floor(z1 - BOX.z0)); j++) {
      const z = BOX.z0 + j + 0.5;
      const xs = [];
      for (let i = 0, k = P.length - 1; i < P.length; k = i++) {
        if ((P[i][1] > z) !== (P[k][1] > z)) xs.push(((P[k][0] - P[i][0]) * (z - P[i][1])) / (P[k][1] - P[i][1]) + P[i][0]);
      }
      xs.sort((a, b) => a - b);
      for (let q = 0; q + 1 < xs.length; q += 2) {
        for (let i = Math.max(0, Math.ceil(xs[q] - BOX.x0 - 0.5)); i <= Math.min(RW - 1, Math.floor(xs[q + 1] - BOX.x0 - 0.5)); i++) {
          if (only === null || raster[j * RW + i] === only) raster[j * RW + i] = v;
        }
      }
    }
  };
  const edge = (P, id, closed = true) => {
    const n = P.length;
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const a = P[i];
      const b = P[(i + 1) % n];
      const m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.3));
      for (let k = 0; k <= m; k++) {
        const c = Math.floor(a[0] + ((b[0] - a[0]) * k) / m - BOX.x0);
        const d = Math.floor(a[1] + ((b[1] - a[1]) * k) / m - BOX.z0);
        if (c < 0 || d < 0 || c >= RW || d >= RH) continue;
        const q = d * RW + c;
        let l = mixed.get(q);
        if (!l) { // was vorher die ganze Zelle füllte, gehört weiter dazu
          l = raster[q] >= 10 ? [raster[q] - 10] : [];
          if (raster[q] === 3) { const r = RIM.findIndex((o) => !o.offen && !o.kai && inPoly([o.a, o.b, o.c, o.d], c + BOX.x0 + 0.5, d + BOX.z0 + 0.5)); if (r >= 0) l.push(-1 - r); }
          mixed.set(q, l);
        }
        raster[q] = -1;
        if (!l.includes(id)) l.push(id);
      }
    }
  };
  fill(outerCurb, 1);
  RIM.forEach((r) => { if (!r.offen && !r.kai) fill([r.a, r.b, r.c, r.d], 3, 0); });
  // Fluss: beide Ufer sind versetzte Linien
  const rl = offset(river.P, river.hw);
  const rr = offset(river.P, -river.hw).reverse();
  fill([...rl, ...rr], 2);
  // Brücken: Straßen über dem Fluss sind wieder Fahrbahn
  for (const l of lines) {
    if (!l.P.some(([x, z]) => riverDist(x, z) < 16)) continue;
    for (let i = 0; i < l.P.length; i++) {
      const [x, z] = l.P[i];
      if (riverDist(x, z) > 24) continue;
      const w = l.hw + (l.walk || 0);
      const q = Math.ceil(w) + 1;
      for (let a = -q; a <= q; a++) for (let b = -q; b <= q; b++) {
        const c = Math.floor(x + a - BOX.x0);
        const d = Math.floor(z + b - BOX.z0);
        if (c < 0 || d < 0 || c >= RW || d >= RH) continue;
        if (raster[d * RW + c] === 2 && Math.hypot(a, b) < w + 1) raster[d * RW + c] = 4; // genau: bridgeAt
      }
    }
  }
  BLOCKS.forEach((b) => fill(b.poly, b.id + 10));
  // der Gehweg liegt auf dem Rand der Hafenfläche
  for (const b of BLOCKS) if (b.slab) for (const r of RIM) if (!r.offen && !r.kai) fill([r.a, r.b, r.c, r.d], 3, b.id + 10);
  BLOCKS.forEach((b) => edge(b.poly, b.id));
  RIM.forEach((r, i) => { if (!r.offen && !r.kai) edge([r.a, r.b, r.c, r.d], -1 - i); });
}

/** Höhe des Hafenkais: eben, an der Hafenstraße eine Rampe auf Straßenhöhe (südlich der Straße ganz eben, an der offenen Lagerhalle kürzer) */
export const SLAB_Y = 1.7;
export const STELLPLATZ = 1.64;
/** Länge der Auffahrt vom Straßenrand auf die Höhe des Kais */
const AUFFAHRT = 17;
export const slabHeight = (H, x, z) => {
  const halle = smooth(338, 347, z) * (1 - smooth(397, 406, z));
  let h = lerp(H(Math.min(x, 556), z), SLAB_Y, Math.max(smooth(533.5, lerp(549, 541, halle), x), smooth(442, 456, z)));
  // Stellplatz des Tanklastzugs: eben, damit alle Räder aufstehen
  if (z > 441 && z < 454 && x > 525 && x < 553) h = lerp(h, STELLPLATZ - CURB, smooth(441, 445, z) * (1 - smooth(450, 454, z)) * smooth(525, 529.5, x) * (1 - smooth(549, 553, x)));
  if (z > 290) return h;
  // Norden: Auffahrt von Westufer und Strandpromenade, an der Zufahrt auf den abgesenkten Bordstein
  const { d, x: rx, z: rz } = lageZu(NORDRAND, x, z);
  if (d >= AUFFAHRT) return h;
  return lerp(Math.max(H(rx, rz), H(x, z)), h, smooth(0.9, AUFFAHRT, d)) - (d < 0 && x > ZUFAHRT.x0 && x < ZUFAHRT.x1 ? CURB * Math.min(0.92, -d / 2.8) : 0);
};
/** Ist die Kaifläche hier ganz eben? */
export const kaiEben = (x, z) => (x > 556 || z > 457) && (z > 292 || lageZu(NORDRAND, x, z).d >= AUFFAHRT);
/** Liegt der Punkt unter dem Rand des Gehwegs am Nordrand des Hafens? */
export const unterGehweg = (x, z) => z < 274 && x < 630 && !(x > ZUFAHRT.x0 && x < ZUFAHRT.x1) && lageZu(NORDRAND, x, z).d < (x > ZUFAHRT.x1 ? 2 : 0.9);
/** Stück des Randes (Gehweg, Ufermauer), das der Nordkai ersetzt */
/** Flussmündung am Strand, hinter dem Ende der Promenade */
export function anMuendung(x, z) { return x > 645.9 && z > 212 && z < 236; }
export function amNordkai(x, z) { return x > 628.6 && z > 248 && z < 262; }

/** Brücke über dem Fluss: { line, d, x, z, tx, tz } wenn (x, z) auf Fahrbahn oder Brückengehweg liegt, sonst null */
export function bridgeAt(x, z, m = 0) {
  if (riverDist(x, z) > river.hw + 0.4 + m) return null;
  let r = null;
  for (const li of nearStreets(x, z)) {
    const l = lines[li];
    const b = best[li];
    if (b.d > l.hw + bridgeWalk(l) + m) continue;
    if (!r || b.d - l.hw < r.d - r.line.hw) {
      const P = l.P;
      const dx = P[b.i + 1][0] - P[b.i][0];
      const dz = P[b.i + 1][1] - P[b.i][1];
      const q = Math.hypot(dx, dz) || 1;
      r = { line: l, d: b.d, x: b.x, z: b.z, tx: dx / q, tz: dz / q };
    }
  }
  return r;
}
export const bridgeWalk = (l) => Math.min(l.walk || 0, 3);

export const AT = { OUT: 0, ROAD: 1, RIVER: 2, WALK: 3, BRIDGE: 4, BLOCK: 10 };
/** Was ist an der Stelle? AT.OUT, AT.ROAD, AT.RIVER, AT.WALK (Gehweg am Stadtrand), AT.BRIDGE oder AT.BLOCK + Blocknummer */
export function whatAt(x, z) {
  const i = Math.floor(x - BOX.x0);
  const j = Math.floor(z - BOX.z0);
  if (i < 0 || j < 0 || i >= RW || j >= RH) return 0;
  const v = raster[j * RW + i];
  if (v === 4) return bridgeAt(x, z) ? 4 : 2;
  if (v !== -1) return v;
  const l = mixed.get(j * RW + i);
  for (const id of l) if (id < 0) { const r = RIM[-1 - id]; if (inPoly([r.a, r.b, r.c, r.d], x, z)) return 3; }
  for (const id of l) if (id >= 0 && inPoly(BLOCKS[id].poly, x, z)) return id + 10;
  if (bridgeAt(x, z)) return 4;
  if (riverDist(x, z) < river.hw) return 2;
  return inPoly(outerCurb, x, z) ? 1 : 0;
}
/** Grobe Prüfung: liegt das Rechteck ganz in der Stadt (nirgends Gelände sichtbar)? */
export function covered(x0, z0, x1, z1) {
  if (x0 < BOX.x0 || z0 < BOX.z0 || x1 > BOX.x1 || z1 > BOX.z1) return false;
  for (let j = Math.floor(z0 - BOX.z0); j < Math.ceil(z1 - BOX.z0); j++) {
    for (let i = Math.floor(x0 - BOX.x0); i < Math.ceil(x1 - BOX.x0); i++) {
      const v = raster[j * RW + i];
      if (v === 0) return false;
      if (v === -1 && mixed.get(j * RW + i).some((id) => id < 0)) {
        for (const [a, b] of [[0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) if (whatAt(BOX.x0 + i + a, BOX.z0 + j + b) === 0) return false;
      }
    }
  }
  return true;
}
export const inCity = (x, z) => whatAt(x, z) !== 0;
/** Stadtgebiet mit Rand m (schnell, nur Rasterzelle) */
export function nearCity(x, z, m = 0) {
  if (x < BOX.x0 - m || z < BOX.z0 - m || x > BOX.x1 + m || z > BOX.z1 + m) return false;
  if (m === 0) return whatAt(x, z) !== 0;
  for (const [a, b] of [[0, 0], [m, 0], [-m, 0], [0, m], [0, -m], [m * 0.7, m * 0.7], [-m * 0.7, m * 0.7], [m * 0.7, -m * 0.7], [-m * 0.7, -m * 0.7]]) if (whatAt(x + a, z + b) !== 0) return true;
  return false;
}
export const LINES = lines;
export { FULL };

/** Rasterzelle (1 m): 0 außen, 1 Straße, 2 Fluss, 3 Randgehweg, 4 Brücke?, ≥ 10 Block, −1 gemischt */
export const cellAt = (i, j) => (i < 0 || j < 0 || i >= RW || j >= RH ? 0 : raster[j * RW + i]);
export const cellBlocks = (i, j) => (mixed.get(j * RW + i) || []).filter((id) => id >= 0);
export const RIVER_HW = river.hw;
