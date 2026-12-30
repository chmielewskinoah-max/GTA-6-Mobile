import * as THREE from 'three';
import * as TX from '../textures.js';
import { wetSurface } from '../wet.js';
import { BLOCKS, RIM, NET, LINES, BOX, CURB, SEA, RIVER_BED, RIVER_HW, RIVER_LINE, OUTER_CURB, cellAt, cellBlocks, whatAt, nearestStreet, riverDist, bridgeWalk, slabHeight, amNordkai, anMuendung, AT } from './plan.js';
import { belag, geteilt, kaiGrund, SCHRAEGE } from './hafenplan.js';
import { NORDRAND, NORDKAI } from './streets.js';
import { lengths, offset, resample, inPoly } from './graph.js';
import { addLadder } from '../leitern.js';
import { flussBruecken, bruestungAb, baueBruestungen, gelaenderStueck, pfeiler, quader } from './bruecken.js';
import { Liste } from './liste.js';
import { EINFAHRT, ohneTunnel, zufahrt } from './garageneinfahrt.js';

// Boden der Stadt: Asphalt, Gehwege mit Bordstein, Höfe und Plätze, Flusskanal mit Kaimauern, Brücken
// und Markierungen. Alle Flächen werden an denselben 4-m-Dreiecken geschnitten, aus denen auch die
// Höhenabfrage rechnet – Bild und Physik passen dadurch auf den Zentimeter zusammen.

const Q = 4;                       // Rasterweite des Geländes
const TILE = 200;                  // Bündelung der Netze
const RIVER_CURVE = RIVER_LINE;
const KAI_ECKE = NORDKAI[0];       // Ende der Wasserkante des Nordkais, von der Brücke aus gesehen

/** Sammelt Dreiecke je Material und Kachel. */
export class Bag {
  constructor(heightAt) {
    this.H = heightAt;
    this.m = new Map();
  }
  get(key, x, z) {
    const i = Math.floor(x / TILE);
    const j = Math.floor(z / TILE);
    const k = `${key}|${i}|${j}`;
    let b = this.m.get(k);
    if (!b) this.m.set(k, (b = { key, x: (i + 0.5) * TILE, z: (j + 0.5) * TILE, p: new Liste(), n: new Liste(), u: new Liste() }));
    return b;
  }
  /** Bodennormale aus dem Gelände */
  up(x, z) {
    const H = this.H;
    const dx = (H(x + 2, z) - H(x - 2, z)) / 4;
    const dz = (H(x, z + 2) - H(x, z - 2)) / 4;
    const l = Math.sqrt(1 + dx * dx + dz * dz);
    return [-dx / l, 1 / l, -dz / l];
  }
  /** Dreieck auf dem Boden (Höhe + dy), Textur flach von oben (s = Meter je Kachel) */
  flat(key, a, b, c, dy, s) {
    const cr = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
    if (Math.abs(cr) < 1e-5) return;
    if (cr < 0) [b, c] = [c, b];
    const q = this.get(key, a[0], a[1]);
    for (const p of [a, b, c]) {
      q.p.push(p[0], this.H(p[0], p[1]) + dy, p[1]);
      const n = this.up(p[0], p[1]);
      q.n.push(n[0], n[1], n[2]);
      q.u.push(p[0] / s, -p[1] / s);
    }
  }
  /** waagerechtes Dreieck in fester Höhe (Terrassen) */
  level(key, [a, b, c], y, s) {
    if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) [b, c] = [c, b];
    const q = this.get(key, a[0], a[1]);
    for (const p of [a, b, c]) { q.p.push(p[0], y, p[1]); q.n.push(0, 1, 0); q.u.push(p[0] / s, -p[1] / s); }
  }
  /** beliebiges Viereck (vier Raumpunkte a,b,c,d reihum) mit Texturkoordinaten */
  quad(key, a, b, c, d, uv = [0, 0, 1, 0, 1, 1, 0, 1]) {
    const q = this.get(key, a[0], a[2]);
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = d[0] - a[0]; const vy = d[1] - a[1]; const vz = d[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    for (const [p, i] of [[a, 0], [b, 1], [c, 2], [a, 0], [c, 2], [d, 3]]) {
      q.p.push(p[0], p[1], p[2]);
      q.n.push(nx, ny, nz);
      q.u.push(uv[i * 2], uv[i * 2 + 1]);
    }
  }
  flush(put, mats) {
    for (const [k, b] of this.m) {
      this.m.delete(k);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.p.nimm(), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(b.n.nimm(), 3));
      g.setAttribute('uv', new THREE.BufferAttribute(b.u.nimm(), 2));
      g.userData.eigen = true; // gehört niemandem sonst: darf ohne Kopie weiterverwendet werden
      put(b.x, b.z, b.key, mats[b.key], g);
    }
  }
}

/** Vieleck an der Halbebene a·x + b·z ≥ c abschneiden */
function half(P, a, b, c) {
  const out = [];
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const p = P[i];
    const q = P[(i + 1) % n];
    const dp = a * p[0] + b * p[1] - c;
    const dq = a * q[0] + b * q[1] - c;
    if (dp >= 0) out.push(p);
    if ((dp > 0 && dq < 0) || (dp < 0 && dq > 0)) {
      const t = dp / (dp - dq);
      out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
    }
  }
  return out;
}
function area2(P) {
  let a = 0;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) a += P[j][0] * P[i][1] - P[i][0] * P[j][1];
  return a;
}
function convex(P) {
  const s = Math.sign(area2(P));
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const a = P[i]; const b = P[(i + 1) % n]; const c = P[(i + 2) % n];
    if (((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0])) * s < -1e-7) return false;
  }
  return true;
}
/** Vieleck in Dreiecke zerlegen */
export function triangles(P) {
  const o = [];
  if (P.length < 3 || Math.abs(area2(P)) < 1e-4) return o;
  if (convex(P)) { for (let i = 1; i + 1 < P.length; i++) o.push([P[0], P[i], P[i + 1]]); return o; }
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(P.map((p) => new THREE.Vector2(p[0], p[1])), [])) o.push([P[a], P[b], P[c]]);
  return o;
}
const cellPoly = (x, z) => [[x, z], [x + Q, z], [x + Q, z + Q], [x, z + Q]];

/** Fläche (Vieleck innerhalb einer Zelle) entlang der Zellendiagonale teilen und ablegen */
function emitCell(bag, key, P, x, z, dy, s) {
  if (P.length < 3) return;
  const c = x - z;
  for (const T of triangles(half(P, 1, -1, c))) bag.flat(key, T[0], T[1], T[2], dy, s);
  for (const T of triangles(half(P, -1, 1, -c))) bag.flat(key, T[0], T[1], T[2], dy, s);
}

/** Beliebiges Vieleck auf dem Boden ausbreiten (an den Geländedreiecken geschnitten) */
export function drape(bag, key, P, dy, s) {
  let x0 = Infinity; let x1 = -Infinity;
  for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
  for (let x = Math.floor(x0 / Q) * Q; x < x1; x += Q) {
    const S = half(half(P, 1, 0, x), -1, 0, -(x + Q));
    if (S.length < 3) continue;
    let z0 = Infinity; let z1 = -Infinity;
    for (const p of S) { z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); }
    for (let z = Math.floor(z0 / Q) * Q; z < z1; z += Q) emitCell(bag, key, half(half(S, 0, 1, z), 0, -1, -(z + Q)), x, z, dy, s);
  }
}

/** Band entlang eines Linienzugs zwischen den Abständen a und b (rechts positiv) */
export function band(bag, key, P, a, b, dy, uvw = 0) {
  const A = offset(P, a);
  const B = offset(P, b);
  const L = uvw ? lengths(P) : null;
  const H = bag.H;
  for (let i = 0; i + 1 < P.length; i++) {
    if (uvw) {
      const v = (p) => [p[0], H(p[0], p[1]) + dy, p[1]];
      bag.quad(key, v(A[i]), v(B[i]), v(B[i + 1]), v(A[i + 1]), [0, L[i] / uvw, 1, L[i] / uvw, 1, L[i + 1] / uvw, 0, L[i + 1] / uvw]);
    } else {
      bag.flat(key, A[i], B[i], B[i + 1], dy, 1);
      bag.flat(key, A[i], B[i + 1], A[i + 1], dy, 1);
    }
  }
}

/** Teilstück eines Linienzugs zwischen den Bogenlängen s0 und s1 */
export function piece(P, L, s0, s1) {
  const at = (s) => {
    let i = 0;
    while (i < P.length - 2 && L[i + 1] < s) i++;
    const t = (s - L[i]) / (L[i + 1] - L[i] || 1);
    return [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t];
  };
  const o = [at(s0)];
  for (let i = 0; i < P.length; i++) if (L[i] > s0 + 0.05 && L[i] < s1 - 0.05) o.push(P[i]);
  o.push(at(s1));
  return o;
}

/** Lage und Richtung auf einem Straßenstück: { x, z, tx, tz } */
export function along(e, s) {
  const f = Math.max(0, Math.min(e.P.length - 1.0001, (s / e.len) * (e.P.length - 1)));
  const i = Math.floor(f);
  const u = f - i;
  const a = e.P[i];
  const b = e.P[i + 1];
  const p = e.P[Math.max(0, i - 1)];
  const q = e.P[Math.min(e.P.length - 1, i + 2)];
  const dx = q[0] - p[0];
  const dz = q[1] - p[1];
  const l = Math.hypot(dx, dz) || 1;
  return { x: a[0] + (b[0] - a[0]) * u, z: a[1] + (b[1] - a[1]) * u, tx: dx / l, tz: dz / l };
}

/**
 * Einmündungstiefe je Halbkante (h.mouth): ab hier liegen links und rechts der Fahrbahn Gehwege.
 * Damit stehen Zebrastreifen, Haltelinien, Ampeln und die Abbiegewege des Verkehrs fest.
 */
export function measureJunctions() {
  for (const n of NET.nodes) {
    for (const h of n.out) {
      const e = h.edge;
      if (n.out.length === 1) { h.mouth = 0; continue; }
      const solid = (v) => v !== AT.ROAD && v !== AT.OUT;
      let d = e.hw * 0.5;
      for (; d < Math.min(e.len * 0.5, 34); d += 0.5) {
        const p = along(e, h.fwd ? d : e.len - d);
        const w = e.hw + 0.8;
        if (solid(whatAt(p.x - p.tz * w, p.z + p.tx * w)) && solid(whatAt(p.x + p.tz * w, p.z - p.tx * w))) break;
      }
      h.mouth = d;
    }
  }
  for (const e of NET.edges) {
    e.m0 = e.a.out.find((h) => h.edge === e && h.fwd).mouth;
    e.m1 = e.b.out.find((h) => h.edge === e && !h.fwd).mouth;
    e.old = zoneOf(e);
  }
}
/** Liegt die ganze Zelle auf einer Altstadtgasse (weit genug weg von asphaltierten Straßen)? */
function oldTown(x, z) {
  if (x > 200 || z < 106) return false;
  for (const [a, b] of [[0, 0], [Q, 0], [0, Q], [Q, Q], [Q / 2, Q / 2]]) if (nearestStreet(x + a, z + b)?.line.type !== 'gasse') return false;
  return true;
}
/** Altstadtgassen bekommen Kopfsteinpflaster */
function zoneOf(e) {
  const p = along(e, e.len / 2);
  return e.line.type === 'gasse' && p.x < 200 && p.z > 110;
}

export function cityMaterials(renderer, mats) {
  const po = (u) => ({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: u });
  const tex = (w, h, draw, seed = 3) => TX.canvasTexture(renderer, w, h, draw, { repeat: true, seed });
  const cobble = tex(256, 256, (g, w, h, R) => {
    g.fillStyle = '#5c574f'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) {
      const v = 118 + R() * 52;
      g.fillStyle = `rgb(${v + 6},${v},${v - 9})`;
      const x = c * 16 + (r % 2) * 8; const y = r * 16;
      for (const o of [0, -w]) { g.beginPath(); g.roundRect(x + o + 1, y + 1, 14, 14, 4.5); g.fill(); }
      g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 3, y + 3, 8, 3);
    }
  });
  const slabs = tex(256, 256, (g, w, h, R) => {
    g.fillStyle = '#8d8a84'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 2; c++) {
      const v = 186 + R() * 20;
      g.fillStyle = `rgb(${v + 3},${v},${v - 5})`;
      g.fillRect(((c * 128 + (r % 2) * 64) % 256) + 1.5, r * 64 + 1.5, 125, 61);
      if (r % 2 && c === 1) g.fillRect(-64 + 1.5, r * 64 + 1.5, 125, 61);
    }
    for (let k = 0; k < 1500; k++) { g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.08)'; g.fillRect(R() * w, R() * h, 1.5, 1.5); }
  }, 5);
  const quay = tex(256, 256, (g, w, h, R) => {
    g.fillStyle = '#6f6a60'; g.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 5; c++) {
      const v = 138 + R() * 40;
      g.fillStyle = `rgb(${v + 5},${v},${v - 12})`;
      const x = c * 64 - (r % 2) * 32;
      g.fillRect(x + 1.5, r * 32 + 1.5, 61, 29);
      g.fillStyle = 'rgba(0,0,0,0.10)'; g.fillRect(x + 1.5, r * 32 + 26, 61, 4.5);
    }
  }, 9);
  const rail = tex(128, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#23282d';
    g.fillRect(0, 2, w, 6); g.fillRect(0, h - 9, w, 5);
    for (let x = 0; x < w; x += 10.67) g.fillRect(x, 4, 2.6, h - 8);
    g.fillRect(0, 0, 6, h); g.fillRect(w - 5, 0, 5, h);
  });
  // Hafenfläche: 10 m mit vier Betonplatten, Fugen, Rissen, Flecken und Reifenabrieb
  const yard = tex(1024, 1024, (g, w, h, R) => {
    g.fillStyle = '#a19c91'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = (R() - 0.5) * 0.13; g.fillStyle = v > 0 ? `rgba(255,250,240,${v})` : `rgba(0,0,0,${-v})`; g.fillRect(i * 512, j * 512, 512, 512); }
    const blot = (n, r0, r1, cols) => { for (let i = 0; i < n; i++) { const x = R() * w; const y = R() * h; const r = r0 + R() * (r1 - r0); const c = cols[(R() * cols.length) | 0]; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { if (x + dx + r < 0 || x + dx - r > w || y + dy + r < 0 || y + dy - r > h) continue; const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); q.addColorStop(0, `rgba(${c})`); q.addColorStop(1, `rgba(${c.replace(/[\d.]+$/, '0')})`); g.fillStyle = q; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } };
    blot(46, 60, 230, ['64,58,50,0.12', '255,250,238,0.10', '52,48,44,0.10']);
    blot(60, 8, 40, ['38,34,30,0.16', '230,224,210,0.14']);
    // Besenstrich und Zuschlag
    for (let i = 0; i < 2600; i++) { const y = R() * h; const x = R() * w; g.fillStyle = R() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.045)'; g.fillRect(x, y, 40 + R() * 160, 1.2); }
    for (let i = 0; i < 26000; i++) { const v = R(); g.fillStyle = v < 0.5 ? `rgba(40,36,32,${0.05 + R() * 0.22})` : `rgba(236,230,218,${0.05 + R() * 0.2})`; const s = 0.8 + R() * 1.8; g.fillRect(R() * w, R() * h, s, s); }
    // Risse, zum Teil mit Bitumen vergossen
    for (let k = 0; k < 7; k++) { let x = R() * w; let y = R() * h; let d = R() * 7; const tar = k % 3 === 0; g.strokeStyle = tar ? 'rgba(28,26,25,0.72)' : 'rgba(44,40,36,0.5)'; g.lineWidth = tar ? 5 : 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); for (let i = 0; i < 22; i++) { d += (R() - 0.5) * 0.9; x += Math.cos(d) * 13; y += Math.sin(d) * 13; g.lineTo(x, y); } g.stroke(); }
    // Fugen mit Vergussmasse, helle abgefahrene Kanten
    for (const p of [0, 512]) { g.fillStyle = 'rgba(232,226,212,0.24)'; g.fillRect(p - 7, 0, 14, h); g.fillRect(0, p - 7, w, 14); if (!p) { g.fillRect(w - 7, 0, 7, h); g.fillRect(0, h - 7, w, 7); } }
    for (const p of [0, 512]) { g.fillStyle = '#3c3935'; g.fillRect(p - 2.5, 0, 5, h); g.fillRect(0, p - 2.5, w, 5); if (!p) { g.fillRect(w - 2.5, 0, 2.5, h); g.fillRect(0, h - 2.5, w, 2.5); } }
  }, 23);
  // Hafenasphalt: 12 m mit Bahnennähten und Rissen, bewusst ruhig; Flicken und Flecken liegen einzeln darauf (hafenboden.js)
  const tarmac = tex(1024, 1024, (g, w, h, R) => {
    g.fillStyle = '#5f5e5b'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60000; i++) { const v = R(); g.fillStyle = v < 0.52 ? `rgba(18,18,18,${0.06 + R() * 0.24})` : `rgba(206,202,192,${0.05 + R() * 0.17})`; const s = 0.8 + R() * 1.9; g.fillRect(R() * w, R() * h, s, s); }
    for (const x of [6, 342, 684]) { g.fillStyle = 'rgba(20,19,18,0.42)'; g.fillRect(x, 0, 2.4, h); }
    for (let k = 0; k < 8; k++) {
      const x = (((k * 5) % 8) + R()) * (w / 8); const y = (k + R()) * (h / 8); const d = R() * 6.28; g.strokeStyle = 'rgba(24,23,22,0.5)'; g.lineWidth = 1.7; g.lineCap = 'round';
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { let px = x + dx; let py = y + dy; let e = d; g.beginPath(); g.moveTo(px, py); for (let i = 0; i < 12; i++) { e += Math.sin(i * 1.7 + k * 3.1) * 0.6; px += Math.cos(e) * 14; py += Math.sin(e) * 14; g.lineTo(px, py); } g.stroke(); }
    }
  }, 37);
  const lawn = TX.grassTexture(renderer);
  return {
    cRoad: mats.asphalt[1],
    cCobble: wetSurface(new THREE.MeshStandardMaterial({ map: cobble, roughness: 0.9, ...po(-5) }), { puddles: 0.5, dark: 0.6, gloss: 0.4 }),
    cWalk: mats.sidewalk,
    cSlab: wetSurface(new THREE.MeshStandardMaterial({ map: slabs, roughness: 0.85, ...po(-9) }), { puddles: 0.6, dark: 0.62, gloss: 0.38 }),
    cYard: wetSurface(new THREE.MeshStandardMaterial({ map: mats.asphalt[1].map, color: 0xe9e4d8, roughness: 0.95, ...po(-9) }), { puddles: 0.8 }),
    cApron: wetSurface(new THREE.MeshStandardMaterial({ map: mats.sidewalk.map, color: 0xb4b1aa, roughness: 0.95, ...po(-9) }), { puddles: 0.9, dark: 0.6, gloss: 0.4 }),
    cSet: wetSurface(new THREE.MeshStandardMaterial({ map: cobble, color: 0xe6ddcd, roughness: 0.9, ...po(-9) }), { puddles: 0.5, dark: 0.62, gloss: 0.42 }),
    cHafen: wetSurface(new THREE.MeshStandardMaterial({ map: yard, roughness: 0.93, ...po(-9) }), { puddles: 1, dark: 0.58, gloss: 0.36, macro: 0.26 }),
    cHafenA: wetSurface(new THREE.MeshStandardMaterial({ map: tarmac, roughness: 0.94, ...po(-9) }), { puddles: 1, dark: 0.5, gloss: 0.34, macro: 0.42 }),
    cPier: wetSurface(new THREE.MeshStandardMaterial({ map: cobble, color: 0xe6ddcd, roughness: 0.9, ...po(-9) }), { puddles: 0.5, dark: 0.62, gloss: 0.42, macro: 0.2 }),
    cLawn: new THREE.MeshStandardMaterial({ map: lawn, roughness: 1, ...po(-9) }),
    cPath: new THREE.MeshStandardMaterial({ map: TX.terrainTexture(renderer), color: 0xe6cfa2, roughness: 1, ...po(-11) }),
    cSand: new THREE.MeshStandardMaterial({ map: TX.terrainTexture(renderer), color: 0xf4dfae, roughness: 1, ...po(-11) }),
    cTrack: new THREE.MeshStandardMaterial({ color: 0xa8553e, roughness: 0.95, ...po(-11) }),
    cCurb: mats.curb,
    cQuay: new THREE.MeshStandardMaterial({ map: quay, roughness: 0.95, side: THREE.DoubleSide }),
    cBed: new THREE.MeshStandardMaterial({ color: 0x4d5648, roughness: 1 }),
    cRail: new THREE.MeshStandardMaterial({ map: rail, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.4 }),
    cMarkW: mats.markWhite,
    cMarkY: mats.markYellow,
  };
}

const atRoad = (x, z, r) => { for (let k = 0; k < 8; k++) if (whatAt(x + Math.cos(k * 0.785) * r, z + Math.sin(k * 0.785) * r) === 1) return true; return false; };

/** Bodenart hinter dem Gehweg */
const YARD = { zentrum: ['cSlab', 3], mitte: ['cSlab', 3], altstadt: ['cSet', 2.6], strand: ['cSlab', 3], hang: ['cLawn', 5], west: ['cSlab', 3], fabrik: ['cApron', 4], hafen: ['cApron', 4] };
const USE_YARD = { park: ['cLawn', 5], gruen: ['cLawn', 5], flusspark: ['cLawn', 5], sternplatz: ['cSlab', 3], markt: ['cSet', 2.6], kirche: ['cSet', 2.6], ufer: ['cSlab', 3], hafen: ['cHafen', 10], stadion: ['cYard', 8], klinik: ['cSlab', 3] };
const BELAG = { stein: ['cPier', 2.6], beton: ['cHafen', 10], asphalt: ['cHafenA', 12] };
export const yardOf = (b) => USE_YARD[b.use] || YARD[b.zone] || ['cSlab', 3];

/**
 * Boden der ganzen Stadt. heightAt = Höhe des Geländes, colliders bekommt Geländer und Brüstungen.
 */
export async function buildGround({ bag, colliders, weiter }) {
  const H = bag.H;
  // ---------- Flächen, Zelle für Zelle ----------
  const strips = new Map(); // Vieleck → Streifen (4 m) → abgeschnittenes Vieleck
  const strip = (id, P, x) => {
    const k = `${id}|${x}`;
    let s = strips.get(k);
    if (s === undefined) strips.set(k, (s = half(half(P, 1, 0, x), -1, 0, -(x + Q))));
    return s;
  };
  const clip = (id, P, x, z) => {
    const S = strip(id, P, x);
    return S.length < 3 ? S : half(half(S, 0, 1, z), 0, -1, -(z + Q));
  };
  const inside = (P, x, z) => inPoly(P, x, z) && inPoly(P, x + Q, z) && inPoly(P, x, z + Q) && inPoly(P, x + Q, z + Q);
  for (let z = Math.floor(BOX.z0 / Q) * Q; z < BOX.z1; z += Q) {
    await weiter(0.18 + (0.24 * (z - BOX.z0)) / (BOX.z1 - BOX.z0));
    for (let x = Math.floor(BOX.x0 / Q) * Q; x < BOX.x1; x += Q) {
      const i0 = x - BOX.x0;
      const j0 = z - BOX.z0;
      let road = false;
      let same = cellAt(i0, j0);
      let blocks = null;
      let rim = false;
      for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) {
        const v = cellAt(i0 + i, j0 + j);
        if (v !== same) same = -2;
        if (v === 1) road = true;
        else if (v >= 10) (blocks ||= new Set()).add(v - 10);
        else if (v === 0 || v === 3) rim = true;
        else if (v === -1) {
          same = -2;
          for (const id of cellBlocks(i0 + i, j0 + j)) (blocks ||= new Set()).add(id);
          if (!road && whatAt(x + i + 0.5, z + j + 0.5) === 1) road = true;
          else if (!road && cellBlocks(i0 + i, j0 + j).some((id) => BLOCKS[id].slab)) road = [[0.05, 0.05], [0.95, 0.05]].some(([a, b]) => whatAt(x + i + a, z + j + b) === 1); // schmaler Zwickel an der Hafenzufahrt
          else if (!road) road = [[0.04, 0.04], [0.96, 0.04], [0.04, 0.96], [0.96, 0.96]].some(([a, b]) => whatAt(x + i + a, z + j + b) === 1); // schmale Reste am Bordstein
        }
      }
      if (same === 0) continue;
      const cell = cellPoly(x, z);
      if (road) {
        let P = cell;
        if (same !== 1) {
          if (rim) P = clip('out', OUTER_CURB, x, z);
          // am Fluss endet der Asphalt an der Kaimauer
          const r = riverDist(x + 2, z + 2);
          if (r < RIVER_HW + 5) {
            const gx = riverDist(x + 3, z + 2) - riverDist(x + 1, z + 2);
            const gz = riverDist(x + 2, z + 3) - riverDist(x + 2, z + 1);
            const l = Math.hypot(gx, gz) || 1;
            P = half(P, gx / l, gz / l, (gx / l) * (x + 2) + (gz / l) * (z + 2) + RIVER_HW - r);
          }
        }
        if (oldTown(x, z)) emitCell(bag, 'cCobble', P, x, z, 0, 2.6);
        else emitCell(bag, 'cRoad', P, x, z, 0, 8);
      }
      if (!blocks) continue;
      for (const id of blocks) {
        const b = BLOCKS[id];
        const [key, size] = yardOf(b);
        const full = same === id + 10;
        const deep = full && b.inner && inside(b.inner, x, z);
        // Einfahrt der Tiefgarage (garageneinfahrt.js): dort kein Hof und kein Gehweg
        const teile = id === EINFAHRT.block ? (k, P, dy, s) => { if (P.length > 2) for (const T of ohneTunnel(P, half)) emitCell(bag, k, T, x, z, dy, s); } : (k, P, dy, s) => emitCell(bag, k, P, x, z, dy, s);
        if (b.slab) {
          bag.H = (px, pz) => kaiGrund(H, px, pz);
          const [k, s] = b.use === 'hafen' ? BELAG[belag(x, z)] : [key, size];
          let P = clip(id, b.poly, x, z);
          if (b.use === 'hafen' && geteilt(x, z)) {
            const { a, b: c, c: d } = SCHRAEGE;
            emitCell(bag, BELAG.beton[0], half(P, -a, -c, -d), x, z, CURB, BELAG.beton[1]);
            P = half(P, a, c, d);
          }
          emitCell(bag, k, P, x, z, CURB, s);
          bag.H = H;
          continue;
        }
        if (deep) { teile(key, cell, CURB + 0.012, size); continue; }
        const shore = b.use === 'park' && riverDist(x + 2, z + 2) < 32 && z < -106 && !atRoad(x + 2, z + 2, 6); // Ufer im Park: Wiese bis ans Wasser
        teile(shore ? 'cLawn' : b.quay || !b.inner ? 'cSlab' : 'cWalk', full ? cell : clip(id, b.poly, x, z), CURB, shore ? 5 : 3);
        if (b.inner && !b.quay && !shore) teile(key, clip(`i${id}`, b.inner, x, z), CURB + 0.012, size);
      }
    }
  }
  strips.clear();
  zufahrt((P) => drape(bag, 'cRoad', P, CURB + 0.018, 8));
  // ---------- Bordsteine ----------
  for (const b of BLOCKS) {
    if (b.slab) { quayWalls(b); continue; }
    const C = sparse(b.poly, H);
    const n = C.length;
    for (let i = 0; i < n; i++) {
      const p = C[i];
      const q = C[(i + 1) % n];
      if ( (b.quay && riverDist((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < RIVER_HW + 0.6)) continue;
      if (b.use === 'park' && riverDist((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) < RIVER_HW + 0.6) continue;
      const y0 = H(p[0], p[1]);
      const y1 = H(q[0], q[1]);
      bag.quad('cCurb', [p[0], y0 - 0.3, p[1]], [p[0], y0 + CURB, p[1]], [q[0], y1 + CURB, q[1]], [q[0], y1 - 0.3, q[1]]);
      // heller Randstein obenauf
      const o = inward(p, q, 0.22);
      bag.quad('cCurb', [p[0], y0 + CURB + 0.004, p[1]], [p[0] + o[0], y0 + CURB + 0.004, p[1] + o[1]], [q[0] + o[0], y1 + CURB + 0.004, q[1] + o[1]], [q[0], y1 + CURB + 0.004, q[1]]);
    }
  }
  function quayWalls(b) {
    const n = b.poly.length;
    const y = (p) => slabHeight(H, p[0], p[1]) + CURB;
    let u = 0;
    for (let i = 0; i < n; i++) {
      const p = b.poly[i];
      const q = b.poly[(i + 1) % n];
      if (b.use === 'hafen' && (Math.min(p[1], q[1]) < 275 || Math.max(p[0], q[0]) > 560 || Math.min(p[1], q[1]) > 445)) continue; // Kaimauer am Wasser: harbor.js, Ränder zum Land: suedufer.js
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
      bag.quad('cQuay', [p[0], b.slab.wall - 0.5, p[1]], [p[0], y(p), p[1]], [q[0], y(q), q[1]], [q[0], b.slab.wall - 0.5, q[1]], [u, (b.slab.wall - 0.5) / 6, u, y(p) / 6, u + l / 6, y(q) / 6, u + l / 6, (b.slab.wall - 0.5) / 6]);
      const o = inward(p, q, 0.6);
      if (p[0] > 560) bag.quad('cCurb', [p[0], y(p) + 0.01, p[1]], [p[0] + o[0], y(p) + 0.01, p[1] + o[1]], [q[0] + o[0], y(q) + 0.01, q[1] + o[1]], [q[0], y(q) + 0.01, q[1]]);
      u += l / 6;
    }
  }
  // ---------- Gehweg am Stadtrand ----------
  for (const r of RIM) {
    if (r.offen) continue; // Zufahrt zum Hafen
    if (r.kai || (r.water && Math.max(H(r.a[0], r.a[1]), H(r.b[0], r.b[1])) < SEA - 0.6)) continue; // Nordkai, versunkenes Ende der Mündung
    const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    if (r.water && RIM.some((q) => q.kai && q.b === r.a && anMuendung(q.a[0], q.a[1]))) promenadeEnde(r);
    const m0 = mid(r.a, r.d);
    const m1 = mid(r.b, r.c);
    const kai = !r.water && m0[0] > 585 && m0[0] < 632 && m0[1] > 255 && m0[1] < 278; // liegt auf der Hafenfläche: ein paar Zentimeter höher, damit der Kai nicht durchschaut
    const hoch = CURB + (kai ? 0.045 : 0);
    for (const [A, B, C, D] of [[r.a, r.b, m1, m0], [m0, m1, r.c, r.d]]) {
      bag.flat('cWalk', A, B, C, hoch, 3);
      bag.flat('cWalk', A, C, D, hoch, 3);
    }
    const y = (p, d) => [p[0], H(p[0], p[1]) + d, p[1]];
    if (!r.water) bag.quad('cCurb', y(r.a, -0.3), y(r.a, hoch), y(r.b, hoch), y(r.b, -0.3));
    bag.quad('cCurb', y(r.c, r.water ? -9 : -0.8), y(r.c, hoch), y(r.d, hoch), y(r.d, r.water ? -9 : -0.8));
    if (kai) bag.quad('cCurb', y(r.d, -0.8), y(r.d, hoch), y(r.c, hoch), y(r.c, -0.8));
  }
  buildRiver(bag, colliders);
  buildBridges(bag, colliders);
  buildMarks(bag);

  /** Abschluss der Promenade zum Strand an der Mündung: Stirnmauer mit Abdeckstein und Geländer */
  function promenadeEnde(r) {
    const [a, d] = [r.a, r.d];
    const l = Math.hypot(d[0] - a[0], d[1] - a[1]);
    const o = [(a[1] - d[1]) / l * 0.5, (d[0] - a[0]) / l * 0.5]; // nach innen
    const s = o[0] > 0 ? -1 : 1;
    const ya = H(a[0], a[1]) + CURB;
    const yd = H(d[0], d[1]) + CURB;
    const lo = RIVER_BED - 0.2;
    bag.quad('cQuay', [d[0], lo, d[1]], [d[0], yd, d[1]], [a[0], ya, a[1]], [a[0], lo, a[1]], [0, lo / 6, 0, yd / 6, l / 6, ya / 6, l / 6, lo / 6]);
    bag.quad('cCurb', [a[0], ya + 0.02, a[1]], [d[0], yd + 0.02, d[1]], [d[0] + o[0] * s, yd + 0.02, d[1] + o[1] * s], [a[0] + o[0] * s, ya + 0.02, a[1] + o[1] * s]);
    const A = [a[0] + o[0] * s * 0.5, a[1] + o[1] * s * 0.5];
    const D = [d[0] + o[0] * s * 0.5, d[1] + o[1] * s * 0.5];
    bag.quad('cRail', [A[0], ya, A[1]], [D[0], yd, D[1]], [D[0], yd + 1.05, D[1]], [A[0], ya + 1.05, A[1]], [0, 0, 2, 0, 2, 1, 0, 1]);
    railCollider(colliders, A, D, ya, yd, 1.15);
  }
}

/** Bordsteinkante ausdünnen: auf geraden, gleichmäßig steilen Stücken reichen längere Abschnitte */
function sparse(P, H) {
  const out = [];
  const n = P.length;
  for (let i = 0; i < n; i++) {
    const a = out[out.length - 1];
    const p = P[i];
    const q = P[(i + 1) % n];
    if (a) {
      const l = Math.hypot(q[0] - a[0], q[1] - a[1]);
      const t = Math.hypot(p[0] - a[0], p[1] - a[1]) / (l || 1);
      const off = Math.abs((q[0] - a[0]) * (p[1] - a[1]) - (q[1] - a[1]) * (p[0] - a[0])) / (l || 1);
      const ya = H(a[0], a[1]);
      if (l < 9 && off < 0.03 && Math.abs(ya + (H(q[0], q[1]) - ya) * t - H(p[0], p[1])) < 0.02) continue;
    }
    out.push(p);
  }
  return out;
}

/** Versatz ins Blockinnere (Blöcke laufen im Uhrzeigersinn von oben gesehen) */
function inward(p, q, d) {
  const dx = q[0] - p[0];
  const dz = q[1] - p[1];
  const l = Math.hypot(dx, dz) || 1;
  return [(-dz / l) * d, (dx / l) * d];
}

// ---------------------------------------------------------------- Fluss

/** Abstand entlang des Flusses, an denen Straßen queren: [{ line, s, half }] */
export const CROSSINGS = [];

function buildRiver(bag, colliders) {
  const H = bag.H;
  const P = resample(RIVER_CURVE, 2);
  const L = lengths(P);
  const park = (z) => z < -104;
  for (const side of [1, -1]) {
    const W = offset(P, RIVER_HW * side);
    const O = offset(P, (RIVER_HW + 0.55) * side);
    const U = offset(P, (RIVER_HW + 3.2) * side);
    const V = offset(P, (RIVER_HW - 0.55) * side);
    let run = null;
    let next = side > 0 ? 16 : 40;             // Leitern in der Kaimauer, auf beiden Seiten versetzt
    const close = (i) => {
      if (!run) return;
      const a = W[run];
      const b = W[i];
      railCollider(colliders, a, b, H(a[0], a[1]), H(b[0], b[1]), 1.15);
      run = null;
    };
    for (let i = 0; i + 1 < P.length; i++) {
      const a = W[i];
      const b = W[i + 1];
      const free = park(a[1]);
      if (anMuendung(b[0], b[1])) { // hinter dem Ende der Promenade: nur noch die Mauer unter dem Sand, davor Steine
        close(i);
        const y = [a, b].map((p) => Math.max(H(p[0], p[1]) + 0.02, RIVER_BED));
        const lo = RIVER_BED - 0.2;
        if (y[0] > SEA - 1) bag.quad('cQuay', [a[0], lo, a[1]], [a[0], y[0], a[1]], [b[0], y[1], b[1]], [b[0], lo, b[1]], [L[i] / 6, lo / 6, L[i] / 6, y[0] / 6, L[i + 1] / 6, y[1] / 6, L[i + 1] / 6, lo / 6]);
        continue;
      }
      if (amNordkai(b[0], b[1]) && !amNordkai(a[0], a[1])) { // unter der Brücke bis an die Ecke des Nordkais, sonst bliebe ein Spalt
        const e = NORDRAND[NORDRAND.length - 1];
        const y = H(a[0], a[1]) + CURB - 0.15;
        bag.quad('cQuay', [a[0], RIVER_BED - 0.2, a[1]], [a[0], y, a[1]], [e[0] + 0.25, y, e[1] + 0.05], [e[0] + 0.25, RIVER_BED - 0.2, e[1] + 0.05], [L[i] / 6, (RIVER_BED - 0.2) / 6, L[i] / 6, y / 6, L[i + 1] / 6, y / 6, L[i + 1] / 6, (RIVER_BED - 0.2) / 6]);
      }
      if (amNordkai(b[0], b[1]) || (!free && Math.max(H(a[0], a[1]), H(b[0], b[1])) < SEA - 0.6)) { close(i); continue; }
      const ya = Math.max(free ? SEA - 1.4 : -Infinity, H(a[0], a[1]) + CURB);
      const yb = Math.max(free ? SEA - 1.4 : -Infinity, H(b[0], b[1]) + CURB);
      const mx = (a[0] + b[0]) / 2;
      const mz = (a[1] + b[1]) / 2;
      const street = onStreet(mx, mz, 0);
      const f = street ? -0.15 : 0; // unter der Brücke
      const lo = RIVER_BED - 0.2;
      const uv = [L[i] / 6, lo / 6, L[i] / 6, ya / 6, L[i + 1] / 6, yb / 6, L[i + 1] / 6, lo / 6];
      bag.quad('cQuay', [a[0], lo, a[1]], [a[0], ya + f, a[1]], [b[0], yb + f, b[1]], [b[0], lo, b[1]], uv);
      if (onStreet(mx, mz, free ? 0 : 2.5)) { // Unterbau hinter der Mauer: schließt die Ecken zwischen Brücke, Fahrbahn und Gehweg
        const q = (onStreet(mx, mz, 0.6) ? [V[i], U[i], U[i + 1], V[i + 1]] : [a, U[i], U[i + 1], b]).map((p) => [p[0], H(p[0], p[1]) - 0.03, p[1]]);
        if (side < 0) q.reverse();
        bag.quad('cWalk', ...q);
      }
      const nah = free ? 99 : bruestungAb(mx, mz);
      if (free || (street && nah > 2.5)) { close(i); continue; }
      // Abdeckstein und Geländer, an Brücken nur bis zum Pfeiler der Brüstung
      let [s0, s1] = [0, 1];
      if (nah < 6) {
        const ab = (t) => bruestungAb(a[0] + (b[0] - a[0]) * t + (O[i][0] - a[0]) * 0.45, a[1] + (b[1] - a[1]) * t + (O[i][1] - a[1]) * 0.45);
        const [d0, d1] = [ab(0), ab(1)];
        if (d0 < 0 && d1 < 0) { close(i); continue; }
        if (d0 < 0 || d1 < 0) {
          let [p, q] = d0 < 0 ? [0, 1] : [1, 0]; // p innerhalb der Brücke, q außerhalb
          for (let n = 0; n < 12; n++) { const m = (p + q) / 2; if (ab(m) < 0) p = m; else q = m; }
          if (d0 < 0) s0 = q; else s1 = q;
        }
      }
      { const l = (p, q, t, y) => [p[0] + (q[0] - p[0]) * t, y, p[1] + (q[1] - p[1]) * t]; const y0 = ya + (yb - ya) * s0 + 0.02; const y1 = ya + (yb - ya) * s1 + 0.02;
        bag.quad('cCurb', l(a, b, s0, y0), l(O[i], O[i + 1], s0, y0), l(O[i], O[i + 1], s1, y1), l(a, b, s1, y1)); }
      const A = [a[0] + (O[i][0] - a[0]) * 0.45, a[1] + (O[i][1] - a[1]) * 0.45];
      const B = [b[0] + (O[i + 1][0] - b[0]) * 0.45, b[1] + (O[i + 1][1] - b[1]) * 0.45];
      const rail = (s, e) => {
        const p = (t) => [A[0] + (B[0] - A[0]) * t, ya + (yb - ya) * t, A[1] + (B[1] - A[1]) * t];
        const [q, r] = [p(s), p(e)];
        bag.quad('cRail', q, r, [r[0], r[1] + 1.05, r[2]], [q[0], q[1] + 1.05, q[2]], [s, 0, e, 0, e, 1, s, 1]);
        return [[q[0], q[2]], [r[0], r[2]]];
      };
      if (s1 - s0 < 1) { // letztes Stück vor einer Brücke
        close(i);
        const [q, r] = rail(s0, s1);
        railCollider(colliders, q, r, ya + (yb - ya) * s0, ya + (yb - ya) * s1, 1.15);
        continue;
      }
      if (L[i] >= next && mx < 640 && !onStreet(mx, mz, 6)) { // nicht an der Mündung (Uferweg mit eigener Brüstung)
        // Lücke im Geländer, davor die Leiter
        next = L[i] + 46;
        close(i);
        const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const n = [((b[1] - a[1]) / l) * side, (-(b[0] - a[0]) / l) * side];
        const in1 = riverDist(mx + n[0], mz + n[1]) < riverDist(mx, mz) ? 1 : -1;
        const top = (ya + yb) / 2 + 0.02;
        addLadder(mx + n[0] * in1 * 0.18, mz + n[1] * in1 * 0.18, n[0] * in1, n[1] * in1, SEA - 1.7, top, { nass: SEA + 0.35 });
        for (const [s, e] of [[0, 0.35], [0.65, 1]]) { const [q, r] = rail(s, e); railCollider(colliders, q, r, ya, yb, 1.15); }
        continue;
      }
      rail(0, 1);
      if (run === null) run = i;
      else if (i - run >= 5) { close(i); run = i; }
    }
    close(P.length - 1);
  }
  // Flussbett
  const A = offset(P, -RIVER_HW);
  const B = offset(P, RIVER_HW);
  // tief unter der Mündung: ohne diesen Boden sähe man durch das Wasser hindurch ins Leere
  bag.quad('cBed', [600, RIVER_BED - 1.4, 262], [704, RIVER_BED - 1.4, 262], [704, RIVER_BED - 1.4, 200], [600, RIVER_BED - 1.4, 200]);
  for (let i = 0; i + 1 < P.length; i += 4) {
    const j = Math.min(P.length - 1, i + 4);
    if (P[i][0] > 662) break; // vor der Küste trägt das Gelände selbst das Flussbett
    bag.quad('cBed', [B[i][0], RIVER_BED, B[i][1]], [B[j][0], RIVER_BED, B[j][1]], [A[j][0], RIVER_BED, A[j][1]], [A[i][0], RIVER_BED, A[i][1]]);
  }
}
function onStreet(x, z, m) {
  for (const l of LINES) {
    if (l.stub) continue;
    for (let i = 0; i < l.P.length; i++) if (Math.hypot(l.P[i][0] - x, l.P[i][1] - z) < l.hw + bridgeWalk(l) + m) return true;
  }
  return false;
}
/** Geländer als gedrehter Kasten: Autos und Figuren bleiben hängen, die Kamera nicht */
export function railCollider(colliders, a, b, ya, yb, h, extra = {}) {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l = Math.hypot(dx, dz);
  if (l < 0.3) return;
  const hw = extra.hw || 0.12;
  const ux = dx / l;
  const uz = dz / l;
  const ex = Math.abs(ux) * l / 2 + Math.abs(uz) * hw;
  const ez = Math.abs(uz) * l / 2 + Math.abs(ux) * hw;
  const cx = (a[0] + b[0]) / 2;
  const cz = (a[1] + b[1]) / 2;
  colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: Math.min(ya, yb) - (extra.tief ?? 1), maxY: Math.max(ya, yb) + h, obb: true, cx, cz, ux, uz, hl: l / 2, hw, cam: false });
}

// ---------------------------------------------------------------- Brücken

function buildBridges(bag, colliders) {
  const H = bag.H;
  for (const b of flussBruecken()) {
    bridge(b.line, b.idx);
    const enden = baueBruestungen(bag, colliders, b);
    if (b.line.id === 'promenade') kaiEcke(enden);
  }
  /** Brücke am Hafen: Das Geländer endet nicht frei auf dem Kai, sondern läuft ein Stück um die Ecke an der Kaikante entlang */
  function kaiEcke(enden) {
    const e = enden.reduce((a, q) => (q.p[0] + q.p[1] > a.p[0] + a.p[1] ? q : a)); // Südosten
    const l = Math.hypot(KAI_ECKE[0] - e.p[0], KAI_ECKE[1] - e.p[1]); const u = [(KAI_ECKE[0] - e.p[0]) / l, (KAI_ECKE[1] - e.p[1]) / l];
    const z = [e.p[0] + u[0] * 3.4, e.p[1] + u[1] * 3.4]; const y = Math.max(H(z[0], z[1]), e.y);
    gelaenderStueck(bag, colliders, e.p, z, e.y, y, 1.1);
    pfeiler(bag, colliders, z, u, y, 1.2, 0.2);
  }
  function bridge(l, idx) {
    const P = resample(idx.map((i) => l.P[i]), 1);
    const walk = bridgeWalk(l);
    const W = l.hw + walk;
    const mid = P[P.length >> 1];
    CROSSINGS.push({ line: l, x: mid[0], z: mid[1], w: W });
    const inR = (p, m = 0) => riverDist(p[0], p[1]) < RIVER_HW + m;
    const deck = P.filter((p) => inR(p, 1.5));
    band(bag, 'cRoad', deck, -l.hw, l.hw, 0);
    const steel = l.type === 'allee';
    for (const s of [1, -1]) {
      band(bag, 'cWalk', deck, s * l.hw, s * (steel ? W : W - 0.12), CURB); // bis unter die Mauer
      const e = offset(deck, s * l.hw);
      const o = offset(deck, s * W);
      const len = lengths(o);
      const total = len[len.length - 1];
      let prev = null;
      for (let i = 0; i < deck.length; i++) {
        const ye = H(e[i][0], e[i][1]);
        const yo = H(o[i][0], o[i][1]);
        // Bogenlinie unter dem Rand
        const t = len[i] / total;
        const arch = steel ? 1.1 + 1.5 * (2 * t - 1) ** 2 : 0.75 + 3.1 * Math.abs(Math.cos(t * Math.PI * 2)) ** 3;
        const c = { ye, yo, b: yo - arch, i };
        if (prev) {
          const k = prev.i;
          bag.quad('cCurb', [e[k][0], prev.ye - 0.05, e[k][1]], [e[k][0], prev.ye + CURB, e[k][1]], [e[i][0], ye + CURB, e[i][1]], [e[i][0], ye - 0.05, e[i][1]]);
          bag.quad('cQuay', [o[k][0], prev.b, o[k][1]], [o[k][0], prev.yo + CURB - 0.01, o[k][1]], [o[i][0], yo + CURB - 0.01, o[i][1]], [o[i][0], c.b, o[i][1]],
            [len[k] / 6, prev.b / 6, len[k] / 6, prev.yo / 6, len[i] / 6, yo / 6, len[i] / 6, c.b / 6]);
        }
        prev = c;
      }
    }
    // Unterseite und Pfeiler
    const A = offset(deck, -W);
    const B = offset(deck, W);
    for (let i = 0; i + 1 < deck.length; i++) {
      const y0 = H(...deck[i]) - 0.75;
      const y1 = H(...deck[i + 1]) - 0.75;
      bag.quad('cQuay', [A[i][0], y0, A[i][1]], [A[i + 1][0], y1, A[i + 1][1]], [B[i + 1][0], y1, B[i + 1][1]], [B[i][0], y0, B[i][1]]);
    }
    if (!steel) {
      const m = deck.length >> 1;
      const [cx, cz] = deck[m];
      const t = [deck[m + 1][0] - deck[m - 1][0], deck[m + 1][1] - deck[m - 1][1]];
      const tl = Math.hypot(...t);
      const ux = t[0] / tl; const uz = t[1] / tl;
      const top = H(cx, cz) - 0.7;
      quader(bag, 'cQuay', cx, cz, ux, uz, 0.9, W + 0.8, RIVER_BED, top, { oben: 'cCurb' });
      colliders.push({ minX: cx - W, maxX: cx + W, minZ: cz - W, maxZ: cz + W, minY: RIVER_BED - 1, maxY: top, obb: true, cx, cz, ux, uz, hl: 0.9, hw: W + 0.8, cam: false });
    }
  }
}

/** Konvexe Hülle */
function hull(P) {
  const S = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const run = (L) => { const o = []; for (const p of L) { while (o.length > 1 && cr(o[o.length - 2], o[o.length - 1], p) <= 0) o.pop(); o.push(p); } o.pop(); return o; };
  return [...run(S), ...run(S.reverse())];
}

// ---------------------------------------------------------------- Markierungen

function buildMarks(bag) {
  // Gassenkreuzungen: Fläche zwischen den Einmündungen pflastern
  for (const n of NET.nodes) {
    if (n.out.length < 3 || !n.out.every((h) => h.edge.old)) continue;
    const pts = [];
    for (const h of n.out) {
      const p = along(h.edge, h.fwd ? h.mouth : h.edge.len - h.mouth);
      for (const s of [1, -1]) pts.push([p.x - p.tz * s * (h.edge.hw + 0.3), p.z + p.tx * s * (h.edge.hw + 0.3)]);
    }
    drape(bag, 'cCobble', hull(pts), 0.009, 2.6);
  }
  const put = (key, P, a, b) => band(bag, key, P, a, b, 0.012);
  const dash = (key, P, L, s0, s1, off, on, gap, w = 0.075) => {
    const n = Math.max(1, Math.round((s1 - s0 + gap) / (on + gap)));
    const step = (s1 - s0 + gap) / n;
    for (let k = 0; k < n; k++) put(key, piece(P, L, s0 + k * step, s0 + k * step + step - gap), off - w, off + w);
  };
  for (const e of NET.edges) {
    const t = e.line.type;
    const { P, L, len } = e;
    const X = 4.4;                 // Platz für Zebrastreifen und Haltelinie
    const c0 = e.a.out.length > 2; // echte Kreuzung (nicht nur eine Kurve)?
    const c1 = e.b.out.length > 2;
    const s0 = e.m0 + (c0 ? X + 0.6 : 0);
    const s1 = len - e.m1 - (c1 ? X + 0.6 : 0);
    if (e.old) {
      // Pflaster von Einmündung zu Einmündung, an reinen Gassenkreuzungen bis in die Mitte
      const pure = (n) => n.out.every((h) => h.edge.old);
      const Z = resample(piece(P, L, pure(e.a) ? 0 : e.m0, pure(e.b) ? len : len - e.m1), 6);
      const A = offset(Z, -e.hw - 0.3);
      const B = offset(Z, e.hw + 0.3);
      for (let i = 0; i + 1 < Z.length; i++) drape(bag, 'cCobble', [A[i], B[i], B[i + 1], A[i + 1]], 0.006, 2.6);
      continue;
    }
    if (s1 - s0 > 4 && !e.line.stub) {
      if (t === 'allee') {
        for (const o of [-0.17, 0.17]) put('cMarkY', piece(P, L, s0, s1), o - 0.06, o + 0.06);
        for (const o of [-3.6, 3.6]) dash('cMarkW', P, L, s0, s1, o, 2.6, 3.6);
      } else if (t === 'str') dash(e.line.id === 'sternplatz' ? 'cMarkW' : 'cMarkY', P, L, s0, s1, 0, 3, 3);
    }
    if (t === 'gasse' || e.line.stub) continue;
    // Zebrastreifen und Haltelinien
    for (const [on, m, dir] of [[c0, e.m0, 1], [c1, len - e.m1, -1]]) {
      if (!on || e.len < 36 || e.line.id === 'sternplatz') continue;
      const Z = piece(P, L, Math.min(m + dir * 0.5, m + dir * 3.3), Math.max(m + dir * 0.5, m + dir * 3.3));
      const n = Math.floor((e.hw - 0.4) / 1.1);
      for (let k = -n; k <= n; k++) put('cMarkW', Z, k * 1.1 - 0.28, k * 1.1 + 0.28);
      const S = piece(P, L, Math.min(m + dir * 4, m + dir * 4.35), Math.max(m + dir * 4, m + dir * 4.35));
      // die rechte Spur kommt an: am Ende der Kante fährt man in Laufrichtung, am Anfang entgegen
      if (dir < 0) put('cMarkW', S, 0.25, e.hw - 0.4);
      else put('cMarkW', S, -e.hw + 0.4, -0.25);
    }
  }
}
