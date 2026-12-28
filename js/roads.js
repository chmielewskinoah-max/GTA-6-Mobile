import * as THREE from 'three';
import { ROADS, AIRFIELD, GORGE } from './layout.js';
import { baseHeight, cityHeight, carveWater, smooth, nearestOnPolyline, snowCover } from './terrain.js';
import { PANORAMA } from './city/streets.js';

// Straßen außerhalb der Stadt: weiche Kurven mit Höhenprofil (folgt geglättet dem Gelände,
// begrenzte Steigung), Brücken, Markierungen, Leitplanken – und die Fahrwege für den Verkehr.

const STEP = 2; // Abstand der Stützpunkte (m)

const lerp = (a, b, t) => a + (b - a) * t;
/** 0 = zweispurige Zubringerstraße an der Stadt, 1 = vierspuriger Highway */
const widen = (s, L) => smooth(150, 250, s) * smooth(150, 250, L - s);

export const DEFS = {
  westallee: {
    kind: 'country', priority: 3, layer: 4, shoulder: 4, blend: 16, smoothWin: 50, grade: 0.07,
    halfW: (s) => (s < 230 ? 6 : 6 - 1.2 * smooth(230, 290, s)),
    start: { y: 0, hold: 30 }, end: { y: AIRFIELD.y, hold: 45 },
    walk: [[0, 240]],
  },
  highway: {
    kind: 'highway', priority: 2, layer: 3, shoulder: 4, blend: 24, smoothWin: 110, grade: 0.055,
    halfW: (s, L) => 6 + 4.5 * widen(s, L),
    start: { y: 0, hold: 40 }, end: { y: 0, hold: 40 },
    over: { westallee: 7.8 }, gorge: true,
    walk: [[0, 145], [-145, 0]],
  },
  lindenweg: {
    kind: 'street', priority: 1, layer: 2, shoulder: 3, blend: 10, smoothWin: 30, grade: 0.06,
    halfW: () => 6, walk: [[0, 1e9]],
  },
  ahornweg: {
    kind: 'street', priority: 1, layer: 2, shoulder: 3, blend: 10, smoothWin: 30, grade: 0.06,
    halfW: () => 6, walk: [[0, 1e9]], culdesac: 11,
  },
  hofweg: {
    kind: 'dirt', priority: 0, layer: 1, shoulder: 1.5, blend: 8, smoothWin: 24, grade: 0.1,
    halfW: () => 2.8,
  },
  strandweg: {
    kind: 'dirt', priority: 0, layer: 1, shoulder: 1.2, blend: 6, smoothWin: 12, grade: 0.12,
    halfW: () => 2.6, town: true, start: { y: 1.84, hold: 3 },
  },
  bergstrasse: {
    kind: 'country', priority: 2.5, layer: 2, shoulder: 2.5, blend: 14, smoothWin: 36, grade: 0.1,
    halfW: () => 3.8, mountain: true,
  },
  // Villenhügel (neue Stadt)
  panorama: {
    kind: 'country', priority: 2.2, layer: 2, shoulder: 3, blend: 12, smoothWin: 40, grade: 0.15, title: 'Panoramastraße',
    halfW: (s, L) => 5 + smooth(26, 6, s) + smooth(26, 6, L - s), town: true, walk: [[0, 1e9]],
  },
  dorfstrasse: {
    kind: 'street', priority: 1.5, layer: 1, shoulder: 2.5, blend: 10, smoothWin: 30, grade: 0.06,
    halfW: () => 3.4, culdesac: 9, end: { hold: 14 },
  },
};

// ---------------------------------------------------------------- Straße

export class Road {
  constructor(name, pts, def, index) {
    this.name = name;
    this.def = def;
    this.index = index;
    const curve = new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal');
    curve.arcLengthDivisions = 2000;
    const L = curve.getLength();
    const segs = Math.max(2, Math.round(L / STEP));
    const P = curve.getSpacedPoints(segs);
    const n = segs + 1;
    this.n = n;
    this.len = L;
    this.ds = L / segs;
    this.x = new Float32Array(n);
    this.z = new Float32Array(n);
    this.tx = new Float32Array(n);
    this.tz = new Float32Array(n);
    this.y = new Float32Array(n);
    this.hw = new Float32Array(n);
    this.wide = new Float32Array(n);    // nur Highway: 0..1
    this.bridge = new Uint8Array(n);
    this.fixed = new Uint8Array(n);
    this.bridges = [];
    for (let i = 0; i < n; i++) {
      this.x[i] = P[i].x;
      this.z[i] = P[i].z;
    }
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1);
      const b = Math.min(n - 1, i + 1);
      const dx = this.x[b] - this.x[a];
      const dz = this.z[b] - this.z[a];
      const l = Math.hypot(dx, dz) || 1;
      this.tx[i] = dx / l;
      this.tz[i] = dz / l;
      const s = i * this.ds;
      this.hw[i] = def.halfW(s, L);
      this.wide[i] = def.kind === 'highway' ? widen(s, L) : 0;
    }
    this.reach = Math.max(...this.hw) + def.shoulder + def.blend;
  }

  /** Index des nächsten Stützpunkts zu (x, z) und Abstand. */
  closest(x, z) {
    let best = Infinity;
    let bi = 0;
    for (let i = 0; i < this.n; i++) {
      const d = (this.x[i] - x) ** 2 + (this.z[i] - z) ** 2;
      if (d < best) { best = d; bi = i; }
    }
    return { i: bi, d: Math.sqrt(best) };
  }

  /** Werte an Bogenlänge s (interpoliert). */
  sample(s, out = {}) {
    const f = Math.max(0, Math.min(this.n - 1.0001, s / this.ds));
    const i = Math.floor(f);
    const u = f - i;
    out.x = lerp(this.x[i], this.x[i + 1], u);
    out.z = lerp(this.z[i], this.z[i + 1], u);
    out.y = lerp(this.y[i], this.y[i + 1], u);
    out.tx = lerp(this.tx[i], this.tx[i + 1], u);
    out.tz = lerp(this.tz[i], this.tz[i + 1], u);
    out.hw = lerp(this.hw[i], this.hw[i + 1], u);
    out.wide = lerp(this.wide[i], this.wide[i + 1], u);
    out.i = i;
    return out;
  }

  smoothY(win, onlyFree) {
    const h = Math.max(1, Math.round(win / 2 / this.ds));
    for (let pass = 0; pass < 2; pass++) {
      const src = Float32Array.from(this.y);
      const pre = new Float64Array(this.n + 1);
      for (let i = 0; i < this.n; i++) pre[i + 1] = pre[i] + src[i];
      for (let i = 0; i < this.n; i++) {
        if (onlyFree && this.fixed[i]) continue;
        const a = Math.max(0, i - h);
        const b = Math.min(this.n - 1, i + h);
        this.y[i] = (pre[b + 1] - pre[a]) / (b - a + 1);
      }
    }
  }

  limitGrade(g) {
    const m = g * this.ds;
    for (let it = 0; it < 4; it++) {
      for (let i = 1; i < this.n; i++) {
        if (this.fixed[i]) continue;
        this.y[i] = Math.max(this.y[i - 1] - m, Math.min(this.y[i - 1] + m, this.y[i]));
      }
      for (let i = this.n - 2; i >= 0; i--) {
        if (this.fixed[i]) continue;
        this.y[i] = Math.max(this.y[i + 1] - m, Math.min(this.y[i + 1] + m, this.y[i]));
      }
    }
  }

  fix(i0, i1, y) {
    for (let i = Math.max(0, i0); i <= Math.min(this.n - 1, i1); i++) {
      this.fixed[i] = 1;
      this.y[i] = y;
    }
  }

  markBridge(i0, i1, kind) {
    i0 = Math.max(0, i0);
    i1 = Math.min(this.n - 1, i1);
    for (let i = i0; i <= i1; i++) this.bridge[i] = 1;
    this.bridges.push({ i0, i1, kind });
  }
}

/** Kleinster Abstand zwischen zwei Straßen: Indizes in beiden. */
function crossing(a, b) {
  let best = Infinity;
  let ia = 0;
  let ib = 0;
  for (let i = 0; i < a.n; i += 2) {
    for (let j = 0; j < b.n; j += 2) {
      const d = (a.x[i] - b.x[j]) ** 2 + (a.z[i] - b.z[j]) ** 2;
      if (d < best) { best = d; ia = i; ib = j; }
    }
  }
  // fein nachjustieren
  for (let i = Math.max(0, ia - 3); i <= Math.min(a.n - 1, ia + 3); i++) {
    for (let j = Math.max(0, ib - 3); j <= Math.min(b.n - 1, ib + 3); j++) {
      const d = (a.x[i] - b.x[j]) ** 2 + (a.z[i] - b.z[j]) ** 2;
      if (d < best) { best = d; ia = i; ib = j; }
    }
  }
  return { ia, ib, d: Math.sqrt(best) };
}

// ---------------------------------------------------------------- Netz

export function buildRoadNetwork() {
  const list = Object.entries({ ...ROADS, panorama: PANORAMA }).map(([name, pts], i) => new Road(name, pts, DEFS[name], i));
  const byName = Object.fromEntries(list.map((r) => [r.name, r]));
  const order = [...list].sort((a, b) => b.def.priority - a.def.priority);

  for (const road of order) {
    const def = road.def;
    for (let i = 0; i < road.n; i++) road.y[i] = (def.town ? cityHeight : baseHeight)(road.x[i], road.z[i]);
    road.smoothY(def.smoothWin, false);
    const hold = (m) => Math.round(m / road.ds);
    if (def.town) for (const i of [0, road.n - 1]) for (let k = 0; k < 3; k++) { const j = i ? i - k : k; road.fix(j, j, cityHeight(road.x[j], road.z[j])); }
    if (def.start) road.fix(0, hold(def.start.hold), def.start.y);
    if (def.end) road.fix(road.n - 1 - hold(def.end.hold), road.n - 1, def.end.y ?? road.y[road.n - 1]);

    // Überführung über eine wichtigere Straße
    for (const [other, clear] of Object.entries(def.over || {})) {
      const o = byName[other];
      const c = crossing(road, o);
      const y = o.y[c.ib] + clear;
      // Brücke so lang, dass die Böschung der unteren Straße ganz darunter liegt
      const span = o.hw[c.ib] + o.def.shoulder + o.def.blend + 2;
      road.fix(c.ia - hold(span + 4), c.ia + hold(span + 4), y);
      road.markBridge(c.ia - hold(span), c.ia + hold(span), 'over');
      road.overpass = { i: c.ia, other: o, oi: c.ib };
    }
    // Einmündungen / Kreuzungen mit wichtigeren Straßen: gleiche Höhe
    for (const o of order) {
      if (o === road || o.def.priority <= def.priority || (def.over && def.over[o.name])) continue;
      if (o.def.over && o.def.over[road.name]) continue;
      const c = crossing(road, o);
      if (c.d > 4) continue;
      road.fix(c.ia - hold(14), c.ia + hold(14), o.y[c.ib]);
    }
    road.limitGrade(def.grade);
    road.smoothY(14, true);
    road.limitGrade(def.grade * 1.05);

    // Talbrücke über die Schlucht: dort, wo das echte Gelände tief unter der Fahrbahn liegt
    if (def.gorge) {
      let ic = 0;
      let bd = Infinity;
      for (let i = 0; i < road.n; i++) {
        const d = nearestOnPolyline(GORGE.pts, road.x[i], road.z[i]).d;
        if (d < bd) { bd = d; ic = i; }
      }
      if (bd < 5) {
        const deep = (i) => carveWater(road.x[i], road.z[i], baseHeight(road.x[i], road.z[i])) < road.y[i] - 1.2;
        let i0 = ic;
        let i1 = ic;
        while (i0 > 0 && deep(i0 - 1)) i0--;
        while (i1 < road.n - 1 && deep(i1 + 1)) i1++;
        road.markBridge(i0 - 4, i1 + 4, 'gorge');
        road.gorgeBridge = road.bridges[road.bridges.length - 1];
      }
    }
  }

  // ---------- Raster für schnelle Abfragen ----------
  const CELLSZ = 32;
  const key = (i, j) => i * 4096 + j;
  const flat = new Map();    // Abschnitte, die das Gelände formen
  const decks = new Map();   // Brückenabschnitte
  const insert = (map, road, i, R) => {
    const x0 = Math.min(road.x[i], road.x[i + 1]) - R;
    const x1 = Math.max(road.x[i], road.x[i + 1]) + R;
    const z0 = Math.min(road.z[i], road.z[i + 1]) - R;
    const z1 = Math.max(road.z[i], road.z[i + 1]) + R;
    for (let a = Math.floor(x0 / CELLSZ); a <= Math.floor(x1 / CELLSZ); a++) {
      for (let b = Math.floor(z0 / CELLSZ); b <= Math.floor(z1 / CELLSZ); b++) {
        const k = key(a, b);
        let l = map.get(k);
        if (!l) map.set(k, (l = []));
        l.push(road.index, i);
      }
    }
  };
  for (const road of list) {
    for (let i = 0; i < road.n - 1; i++) {
      if (road.bridge[i] && road.bridge[i + 1]) {
        insert(decks, road, i, road.hw[i] + 14);
        // Brückenenden am Widerlager: dort liegt das Gelände fast auf Fahrbahnhöhe – angleichen,
        // damit es nirgends über die Fahrbahn ragt
        const nat = Math.max(
          carveWater(road.x[i], road.z[i], baseHeight(road.x[i], road.z[i])),
          carveWater(road.x[i + 1], road.z[i + 1], baseHeight(road.x[i + 1], road.z[i + 1])),
        );
        if (nat > Math.min(road.y[i], road.y[i + 1]) - 2.5) insert(flat, road, i, road.reach);
      } else {
        insert(flat, road, i, road.reach);
      }
    }
  }

  const nr = list.length;
  const bestD = new Float32Array(nr);
  const bestY = new Float32Array(nr);
  const bestW = new Float32Array(nr);
  const bestS = new Float32Array(nr);
  const bestT = new Float32Array(nr);   // Lage auf dem Abschnitt, ungeklammert (<0 / >1: vor / hinter dem Ende)
  const bestI = new Int32Array(nr);
  const byPriority = [...list].sort((a, b) => a.def.priority - b.def.priority).map((r) => r.index);

  /** Nächster Abschnitt jeder Straße in der Nähe (füllt bestD/bestY/bestW). */
  /**
   * Höhe des Straßenbands an (x, z): zwischen den Querschnitten der Stützpunkte interpoliert, genau wie das Mesh (ribbon).
   * Der Abstand zur Mittellinie allein würde in engen Kehren an jedem Stützpunkt springen.
   */
  function bandY(r, x, z, i) {
    const vor = (k) => (x - r.x[k]) * r.tx[k] + (z - r.z[k]) * r.tz[k];
    let a = vor(i); let b = -vor(i + 1);
    for (let n = 0; n < 4; n++) {
      if (a < 0 && i > 0) { i--; b = -a; a = vor(i); } else if (b < 0 && i + 2 < r.n) { i++; a = -b; b = -vor(i + 1); } else break;
    }
    const u = Math.max(0, Math.min(1, a / (a + b || 1)));
    return r.y[i] + (r.y[i + 1] - r.y[i]) * u;
  }

  function scan(map, x, z) {
    bestD.fill(Infinity);
    const l = map.get(key(Math.floor(x / CELLSZ), Math.floor(z / CELLSZ)));
    if (!l) return false;
    for (let k = 0; k < l.length; k += 2) {
      const r = list[l[k]];
      const i = l[k + 1];
      const ax = r.x[i];
      const az = r.z[i];
      const vx = r.x[i + 1] - ax;
      const vz = r.z[i + 1] - az;
      const tr = ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz);
      const t = tr < 0 ? 0 : tr > 1 ? 1 : tr;
      const dx = x - ax - vx * t;
      const dz = z - az - vz * t;
      const d = Math.sqrt(dx * dx + dz * dz);
      if (d < bestD[r.index]) {
        bestD[r.index] = d;
        // hinter den Enden mit der Steigung weiterführen (Böschungen an Brückenenden passen dann)
        bestY[r.index] = r.y[i] + (r.y[i + 1] - r.y[i]) * (tr < -6 ? -6 : tr > 7 ? 7 : tr);
        bestW[r.index] = r.hw[i] + (r.hw[i + 1] - r.hw[i]) * t;
        bestS[r.index] = (i + t) * r.ds;
        bestT[r.index] = tr;
        bestI[r.index] = i;
      }
    }
    return true;
  }

  return {
    list,
    byName,
    /** Gelände an die Straßen anpassen (flach unter der Fahrbahn, sanfte Böschungen). */
    influence(x, z, h) {
      if (!scan(flat, x, z)) return h;
      for (const ri of byPriority) {
        const d = bestD[ri];
        if (d === Infinity) continue;
        const def = list[ri].def;
        const core = bestW[ri] + def.shoulder;
        const w = d <= core ? 1 : 1 - smooth(core, core + def.blend, d);
        if (w > 0) h += (bestY[ri] - h) * w;
      }
      return h;
    },
    /** Nächste Straße: { road, d (zur Mitte), edge (Abstand zum Fahrbahnrand), y, s } oder null */
    nearest(x, z, maxEdge = Infinity) {
      if (!scan(flat, x, z)) return null;
      let best = null;
      for (let ri = 0; ri < nr; ri++) {
        if (bestD[ri] === Infinity) continue;
        const edge = bestD[ri] - bestW[ri];
        if (edge > maxEdge) continue;
        if (!best || edge < best.edge) best = { road: list[ri], d: bestD[ri], edge, y: bestY[ri], s: bestS[ri], hw: bestW[ri] };
      }
      return best;
    },
    /** Liegt die Fahrbahn einer anderen Straße (nicht road) höchstens maxEdge entfernt? */
    overlaps(x, z, road, maxEdge) {
      if (!scan(flat, x, z)) return false;
      for (let ri = 0; ri < nr; ri++) {
        if (ri === road.index || bestD[ri] === Infinity) continue;
        if (bestD[ri] - bestW[ri] <= maxEdge) return true;
      }
      return false;
    },
    /** Liegt (x, z) im Einflussbereich einer Straße? */
    near(x, z) {
      return flat.has(key(Math.floor(x / CELLSZ), Math.floor(z / CELLSZ)));
    },
    /** Höhe der sichtbaren Fahrbahn (mit dem Versatz ihrer Ebene) oder null abseits der Straßen. */
    surfaceAt(x, z) {
      const n = this.nearest(x, z, 0.3);
      return n ? n.y + LAYER_Y[n.road.def.layer] : null;
    },
    /** Fahrbahnhöhe einer Brücke an dieser Stelle (oder null). */
    deckAt(x, z) {
      if (!scan(decks, x, z)) return null;
      let y = null;
      for (let ri = 0; ri < nr; ri++) {
        if (bestD[ri] > bestW[ri] + 0.6) continue;
        // nicht über die Enden der Brücke hinaus
        const r = list[ri];
        const i = bestI[ri];
        if (bestT[ri] < 0 && !(i > 0 && r.bridge[i - 1])) continue;
        if (bestT[ri] > 1 && !(i + 2 < r.n && r.bridge[i + 2])) continue;
        if (y === null || bestY[ri] > y) y = bestY[ri];
      }
      return y;
    },
    /**
     * Fahrbahn und Gehweg der Panoramastraße: Sie tragen auch dort, wo das Gelände darunter tiefer liegt.
     * Höhe oder null. road.steig[Seite] füllt buildRoadMeshes.
     */
    steigAt(x, z) {
      const b = this.steigBox;
      if (!b || x < b[0] || x > b[1] || z < b[2] || z > b[3] || !scan(flat, x, z)) return null;
      let y = null;
      for (let ri = 0; ri < nr; ri++) {
        const r = list[ri];
        if (!r.steig || bestD[ri] === Infinity) continue;
        const e = bestD[ri] - bestW[ri];
        if (e > GEHWEG) continue;
        const i = bestI[ri];
        const f = bandY(r, x, z, i) + LAYER_Y[r.def.layer];
        if (e < 0) { if (y === null || f > y) y = f; continue; }
        const seite = (x - r.x[i]) * -r.tz[i] + (z - r.z[i]) * r.tx[i] > 0 ? 1 : 0;
        const st = r.steig[seite];
        if (!st[i] || (bestT[ri] < 0 && !st[i - 1]) || (bestT[ri] > 1 && !st[i + 1])) continue; // Enden
        const h = f + 0.035;
        if (y === null || h > y) y = h;
      }
      return y;
    },
    /** Abstand zur nächsten Brücke (für Bäume usw.). */
    bridgeDist(x, z) {
      if (!scan(decks, x, z)) return Infinity;
      let d = Infinity;
      for (let ri = 0; ri < nr; ri++) d = Math.min(d, bestD[ri] - bestW[ri]);
      return d;
    },
  };
}

// ---------------------------------------------------------------- Geometrie

function geometry(pos, nor, uv, index) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (index) g.setIndex(index);
  return g.index ? g.toNonIndexed() : g;
}

/** Waagrechtes Band zwischen zwei seitlichen Abständen (rechts positiv). */
function ribbon(road, i0, i1, offA, offB, yOff, uvScale = 4) {
  const pos = [];
  const nor = [];
  const uv = [];
  const index = [];
  for (let i = i0; i <= i1; i++) {
    const rx = -road.tz[i];
    const rz = road.tx[i];
    const a = typeof offA === 'function' ? offA(i) : offA;
    const b = typeof offB === 'function' ? offB(i) : offB;
    const y = road.y[i] + yOff;
    const ip = Math.min(road.n - 1, i + 1);
    const im = Math.max(0, i - 1);
    const g = (road.y[ip] - road.y[im]) / ((ip - im) * road.ds);
    const l = Math.sqrt(1 + g * g);
    pos.push(road.x[i] + rx * a, y, road.z[i] + rz * a, road.x[i] + rx * b, y, road.z[i] + rz * b);
    nor.push(-g * road.tx[i] / l, 1 / l, -g * road.tz[i] / l, -g * road.tx[i] / l, 1 / l, -g * road.tz[i] / l);
    const s = i * road.ds;
    uv.push(a / uvScale, s / uvScale, b / uvScale, s / uvScale);
    if (i < i1) {
      const k = (i - i0) * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  return geometry(pos, nor, uv, index);
}

/**
 * Festgefahrener Schnee auf der Fahrbahn (Bergstraße oberhalb der Schneegrenze): Band über die
 * ganze Breite, Deckkraft je Stützpunkt aus snow[i], an den Rändern weich auslaufend.
 */
function snowRibbon(road, i0, i1, snow, yOff) {
  const COLS = [-1.14, -0.92, -0.6, 0, 0.6, 0.92, 1.14];
  const ALPHA = [0, 0.8, 1, 1, 1, 0.8, 0];
  const m = COLS.length;
  const pos = [];
  const nor = [];
  const uv = [];
  const col = [];
  const index = [];
  for (let i = i0; i <= i1; i++) {
    const rx = -road.tz[i];
    const rz = road.tx[i];
    const hw = road.hw[i];
    const y = road.y[i] + yOff;
    const ip = Math.min(road.n - 1, i + 1);
    const im = Math.max(0, i - 1);
    const g = (road.y[ip] - road.y[im]) / ((ip - im) * road.ds);
    const l = Math.sqrt(1 + g * g);
    const s = i * road.ds;
    for (let c = 0; c < m; c++) {
      const lat = COLS[c] * hw;
      pos.push(road.x[i] + rx * lat, y, road.z[i] + rz * lat);
      nor.push(-g * road.tx[i] / l, 1 / l, -g * road.tz[i] / l);
      uv.push((COLS[c] + 1) / 2, s / 6);
      col.push(1, 1, 1, Math.min(1, snow[i] * 1.1) * ALPHA[c]);
    }
    if (i < i1) {
      const k = (i - i0) * m;
      for (let c = 0; c < m - 1; c++) index.push(k + c, k + c + 1, k + m + c, k + c + 1, k + m + c + 1, k + m + c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
  geo.setIndex(index);
  return geo.toNonIndexed();
}

/** Querschnitt (Punkte [seitlich, Höhe]) entlang der Straße ziehen. */
function sweep(road, i0, i1, profile, off, yOff = 0, hScale = null) {
  const pos = [];
  const uv = [];
  const index = [];
  const m = profile.length;
  for (let i = i0; i <= i1; i++) {
    const rx = -road.tz[i];
    const rz = road.tx[i];
    const o = typeof off === 'function' ? off(i) : off;
    const hs = hScale ? hScale(i) : 1;
    let acc = 0;
    for (let p = 0; p < m; p++) {
      const [lat, h] = profile[p];
      if (p > 0) acc += Math.hypot(lat - profile[p - 1][0], h - profile[p - 1][1]);
      pos.push(road.x[i] + rx * (o + lat), road.y[i] + yOff + h * hs, road.z[i] + rz * (o + lat));
      uv.push(acc / 2, (i * road.ds) / 2);
    }
    if (i < i1) {
      const k = (i - i0) * m;
      for (let p = 0; p < m - 1; p++) index.push(k + p, k + p + m, k + p + 1, k + p + 1, k + p + m, k + p + m + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g.toNonIndexed();
}

/** Stirnfläche eines gezogenen Profils an Stützpunkt e (dir = -1 Anfang, +1 Ende), Normale nach außen. */
function endCap(road, e, dir, profile, off, yOff = 0, hs = 1) {
  const rx = -road.tz[e];
  const rz = road.tx[e];
  const pts = profile.map(([lat, h]) => [road.x[e] + rx * (off + lat), road.y[e] + yOff + h * hs, road.z[e] + rz * (off + lat)]);
  const pos = [];
  for (let q = 1; q < pts.length - 1; q++) {
    const a = pts[0];
    let b = pts[q];
    let c = pts[q + 1];
    // Wicklung so wählen, dass die Normale in Fahrtrichtung * dir zeigt
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const nz = ux * vy - uy * vx;
    if ((nx * road.tx[e] + nz * road.tz[e]) * dir < 0) [b, c] = [c, b];
    pos.push(...a, ...b, ...c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.computeVertexNormals();
  return g;
}

/** Gestrichelte Linie: Striche als einzelne Vierecke. */
function dashes(road, i0, i1, off, width, dash, gap, yOff) {
  const pos = [];
  const nor = [];
  const uv = [];
  const a = {};
  const b = {};
  const s0 = i0 * road.ds;
  const s1 = i1 * road.ds;
  for (let s = Math.ceil(s0 / (dash + gap)) * (dash + gap); s + dash <= s1; s += dash + gap) {
    road.sample(s, a);
    road.sample(s + dash, b);
    const oa = typeof off === 'function' ? off(a.i) : off;
    const ob = typeof off === 'function' ? off(b.i) : off;
    if (oa === null || ob === null) continue;
    const q = [];
    for (const [p, o] of [[a, oa], [b, ob]]) {
      const rx = -p.tz;
      const rz = p.tx;
      q.push([p.x + rx * (o - width / 2), p.y + yOff, p.z + rz * (o - width / 2)], [p.x + rx * (o + width / 2), p.y + yOff, p.z + rz * (o + width / 2)]);
    }
    // q: a-links, a-rechts, b-links, b-rechts
    for (const k of [0, 1, 2, 1, 3, 2]) {
      pos.push(...q[k]);
      nor.push(0, 1, 0);
      uv.push(0, 0);
    }
  }
  if (!pos.length) return null;
  return geometry(pos, nor, uv, null);
}

/** Abschnitte [i0, i1] einer Bedingung (zusammenhängend). */
function runs(n, test, minLen = 2) {
  const out = [];
  let start = -1;
  for (let i = 0; i <= n; i++) {
    const ok = i < n && test(i);
    if (ok && start < 0) start = i;
    if (!ok && start >= 0) {
      if (i - 1 - start >= minLen) out.push([start, i - 1]);
      start = -1;
    }
  }
  return out;
}

/** Stücke von höchstens max Stützpunkten (für Sichtbarkeit nach Entfernung). */
function pieces(i0, i1, max = 90) {
  const out = [];
  for (let a = i0; a < i1; a += max) out.push([a, Math.min(i1, a + max)]);
  return out;
}

const LAYER_Y = [0.02, 0.03, 0.04, 0.05, 0.06];
const GEHWEG = 2.6; // Breite der Gehwege im Umland

/** Stützmauer unter der Außenkante eines Gehwegs, wo das Gelände daneben tiefer liegt (mit Stirnseiten). */
function stuetzmauer(road, i0, i1, side, y0, heightAt) {
  const pos = [];
  const nor = [];
  const uv = [];
  const at = (i, o) => [road.x[i] - road.tz[i] * side * o, road.z[i] + road.tx[i] * side * o];
  const quad = (a, ya, b, yb, u, v, n) => {
    const P = [[a[0], ya, a[1], u, 0], [b[0], yb, b[1], v, 0], [a[0], ya - a[2], a[1], u, a[2]], [b[0], yb - b[2], b[1], v, b[2]]];
    for (const k of side > 0 ? [0, 1, 2, 1, 3, 2] : [0, 2, 1, 1, 2, 3]) {
      pos.push(P[k][0], P[k][1], P[k][2]);
      nor.push(...n);
      uv.push(P[k][3] / 2, -P[k][4] / 2);
    }
  };
  const tief = (i, o) => { const p = at(i, o); const y = road.y[i] + y0; let t = 0; for (const q of [o, o + 0.5]) { const w = at(i, q); t = Math.max(t, y - heightAt(w[0], w[1])); } return [...p, t > 0.06 ? t + 0.35 : 0]; };
  for (let i = i0; i < i1; i++) {
    const a = tief(i, road.hw[i] + GEHWEG);
    const b = tief(i + 1, road.hw[i + 1] + GEHWEG);
    if (a[2] || b[2]) quad(a, road.y[i] + y0, b, road.y[i + 1] + y0, i * road.ds, (i + 1) * road.ds, [-road.tz[i] * side, 0, road.tx[i] * side]);
  }
  for (const [i, s] of [[i0, -1], [i1, 1]]) {
    const a = tief(i, road.hw[i]);
    const b = tief(i, road.hw[i] + GEHWEG);
    a[2] = b[2] = Math.max(a[2], b[2]);
    if (!b[2]) continue;
    const y = road.y[i] + y0;
    const n = [road.tx[i] * s, 0, road.tz[i] * s];
    if (s > 0) quad(b, y, a, y, 0, GEHWEG, n); else quad(a, y, b, y, 0, GEHWEG, n);
  }
  return pos.length ? geometry(pos, nor, uv) : null;
}

/**
 * Baut alle Straßen-Meshes und gibt Kollisionen, Laternen und Gehwege zurück.
 * put(x, z, key, material, geo) sortiert Geometrie in Kacheln.
 */
export function buildRoadMeshes(net, mats, put, heightAt) {
  const colliders = [];
  const lamps = [];
  const walks = [];
  // Kollision als gedrehter Kasten (Mittelpunkt, Richtung u, halbe Länge hl, halbe Breite hw)
  const obb = (cx, cz, ux, uz, hl, hw, minY, maxY, cam) => {
    const ex = Math.abs(ux) * hl + Math.abs(uz) * hw;
    const ez = Math.abs(uz) * hl + Math.abs(ux) * hw;
    colliders.push({ obb: true, cx, cz, ux, uz, hl, hw, minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY, maxY, cam, camPush: !cam, solid: true });
  };
  /** Wand von a nach b mit halber Dicke r. */
  const seg = (ax, az, bx, bz, r, minY, maxY, cam = false) => {
    const l = Math.hypot(bx - ax, bz - az) || 1e-3;
    obb((ax + bx) / 2, (az + bz) / 2, (bx - ax) / l, (bz - az) / l, l / 2 + 0.05, r, minY, maxY, cam);
  };
  const box = (cx, cz, w, d, rot, y0, y1) => {
    // lokales x (Breite w) nach dem Drehen um rot
    obb(cx, cz, Math.cos(rot), -Math.sin(rot), w / 2, d / 2, y0, y1, true);
  };
  const mid = (road, a, b) => {
    const m = (a + b) >> 1;
    return [road.x[m], road.z[m]];
  };

  for (const road of net.list) {
    const def = road.def;
    const L = road.len;
    const ly = LAYER_Y[def.layer];
    const surf = def.kind === 'dirt' ? mats.dirt : mats.asphalt[def.layer];
    const last = road.n - 1;

    // Fahrbahn
    for (const [a, b] of pieces(0, last)) {
      put(...mid(road, a, b), `road${def.layer}${def.kind === 'dirt' ? 'd' : ''}`, surf, ribbon(road, a, b, (i) => -road.hw[i], (i) => road.hw[i], ly, 8));
    }
    // Bergstraße: oben liegt festgefahrener Schnee auf der Fahrbahn (Markierungen darunter verschwinden)
    let snow = null;
    if (def.mountain && mats.roadSnow) {
      snow = new Float32Array(road.n);
      for (let i = 0; i < road.n; i++) snow[i] = snowCover(road.x[i], road.z[i], road.y[i]);
      for (const [a, b] of pieces(0, last)) {
        let mx = 0;
        for (let i = a; i <= b; i++) mx = Math.max(mx, snow[i]);
        if (mx > 0.03) put(...mid(road, a, b), 'roadSnow', mats.roadSnow, snowRibbon(road, a, b, snow, ly + 0.006));
      }
    }
    const bare = (i) => !snow || snow[i] < 0.35;
    // Wendehammer
    if (def.culdesac) {
      for (const i of [0, last]) {
        if (net.overlaps(road.x[i], road.z[i], road, 1)) continue; // Ende mündet in eine andere Straße
        const g = new THREE.CircleGeometry(def.culdesac, 28).rotateX(-Math.PI / 2);
        g.translate(road.x[i], road.y[i] + ly - 0.004, road.z[i]);
        const uvs = g.attributes.uv;
        const p = g.attributes.position;
        for (let k = 0; k < uvs.count; k++) uvs.setXY(k, p.getX(k) / 8, p.getZ(k) / 8);
        put(road.x[i], road.z[i], `road${def.layer}`, surf, g.toNonIndexed());
      }
    }

    // ---------- Markierungen ----------
    const my = ly + 0.012;
    const mark = (geo, yellow) => geo && put(geo.userData.x, geo.userData.z, yellow ? 'markY' : 'markW', yellow ? mats.markYellow : mats.markWhite, geo);
    const tag = (geo, a, b) => {
      if (geo) { const [x, z] = mid(road, a, b); geo.userData.x = x; geo.userData.z = z; }
      return geo;
    };
    // Kreuzungsbereiche ohne Markierung
    const junctionFree = (i) => !net.overlaps(road.x[i], road.z[i], road, 1.5);
    if (def.kind === 'highway') {
      const eI = (i) => 0.12 + 1.18 * road.wide[i];
      const eO = (i) => 5.4 + 3.1 * road.wide[i];
      const div = (i) => (road.wide[i] > 0.6 ? eI(i) + (eO(i) - eI(i)) / 2 : null);
      for (const [a, b] of pieces(0, last)) {
        for (const [c, d] of runs(b - a + 1, (k) => road.wide[a + k] < 0.04 && junctionFree(a + k))) {
          mark(tag(dashes(road, a + c, a + d, 0, 0.16, 3, 3, my), a, b), true);
        }
        for (const sgn of [-1, 1]) {
          for (const [c, d] of runs(b - a + 1, (k) => road.wide[a + k] >= 0.04)) {
            mark(tag(ribbon(road, a + c, a + d, (i) => sgn * eI(i) - 0.08, (i) => sgn * eI(i) + 0.08, my), a, b), false);
          }
          for (const [c, d] of runs(b - a + 1, (k) => (a + k) * road.ds > 12 && L - (a + k) * road.ds > 12 && junctionFree(a + k))) {
            mark(tag(ribbon(road, a + c, a + d, (i) => sgn * eO(i) - 0.09, (i) => sgn * eO(i) + 0.09, my), a, b), false);
          }
          mark(tag(dashes(road, a, b, (i) => (div(i) === null ? null : sgn * div(i)), 0.16, 6, 12, my), a, b), false);
        }
      }
    } else if (def.kind === 'country') {
      for (const [a, b] of pieces(0, last)) {
        for (const [c, d] of runs(b - a + 1, (k) => junctionFree(a + k) && (a + k) * road.ds > 10 && bare(a + k))) {
          mark(tag(dashes(road, a + c, a + d, 0, 0.16, 3, 5, my), a, b), true);
        }
        for (const sgn of [-1, 1]) {
          for (const [c, d] of runs(b - a + 1, (k) => (a + k) * road.ds > 250 && L - (a + k) * road.ds > 40 && junctionFree(a + k) && bare(a + k))) {
            mark(tag(ribbon(road, a + c, a + d, (i) => sgn * (road.hw[i] - 0.45) - 0.08, (i) => sgn * (road.hw[i] - 0.45) + 0.08, my), a, b), false);
          }
        }
      }
    }

    // ---------- Gehwege, Laternen, Fußwege (Vorstadt) ----------
    if (def.walk) {
      const hang = road.name === 'panorama';
      if (hang) {
        road.steig = [new Uint8Array(road.n), new Uint8Array(road.n)];
        const b = net.steigBox = [Infinity, -Infinity, Infinity, -Infinity];
        for (let i = 0; i < road.n; i++) { b[0] = Math.min(b[0], road.x[i] - 10); b[1] = Math.max(b[1], road.x[i] + 10); b[2] = Math.min(b[2], road.z[i] - 10); b[3] = Math.max(b[3], road.z[i] + 10); }
      }
      for (const [w0, w1] of def.walk) {
        const s0 = w0 < 0 ? L + w0 : w0;
        const s1 = w0 < 0 ? L + w1 : Math.min(L, w1);
        const i0 = Math.round(s0 / road.ds);
        const i1 = Math.round(s1 / road.ds);
        for (const side of [-1, 1]) {
          const clear = (i) => {
            const rx = -road.tz[i];
            const rz = road.tx[i];
            for (const o of [road.hw[i] + 0.3, road.hw[i] + 2.5]) {
              if (net.overlaps(road.x[i] + rx * side * o, road.z[i] + rz * side * o, road, 0.8)) return false;
            }
            return Math.abs(road.x[i] + rx * side * road.hw[i]) > 207.5 || Math.abs(road.z[i] + rz * side * road.hw[i]) > 207.5;
          };
          for (const [a, b] of runs(i1 - i0 + 1, (k) => clear(i0 + k), 3)) {
            if (hang) {
              for (let i = i0 + a; i < i0 + b; i++) road.steig[side > 0 ? 1 : 0][i] = 1;
              const m = stuetzmauer(road, i0 + a, i0 + b, side, ly + 0.035, heightAt);
              if (m) put(...mid(road, i0 + a, i0 + b), 'curb', mats.curb, m);
            }
            for (const [c, d] of pieces(i0 + a, i0 + b)) {
              const inner = (i) => (side > 0 ? road.hw[i] : -road.hw[i] - 2.6);
              const outer = (i) => (side > 0 ? road.hw[i] + 2.6 : -road.hw[i]);
              put(...mid(road, c, d), 'sidewalk', mats.sidewalk, ribbon(road, c, d, inner, outer, ly + 0.035, 3));
              put(...mid(road, c, d), 'curb', mats.curb, ribbon(road, c, d, (i) => (side > 0 ? road.hw[i] : -road.hw[i] - 0.22), (i) => (side > 0 ? road.hw[i] + 0.22 : -road.hw[i]), ly + 0.05, 2));
            }
            // Fußweg für Passanten
            const pts = [];
            for (let i = i0 + a; i <= i0 + b; i += 3) {
              const o = side * (road.hw[i] + 1.4);
              pts.push([road.x[i] - road.tz[i] * o, road.z[i] + road.tx[i] * o]);
            }
            if (pts.length > 3) walks.push(pts);
            // Laternen
            for (let i = i0 + a + 6; i <= i0 + b - 6; i += 17) {
              const o = side * (road.hw[i] + 2.25);
              const lx = road.x[i] - road.tz[i] * o;
              const lz = road.z[i] + road.tx[i] * o;
              lamps.push([lx, lz, Math.atan2(road.tz[i] * side, -road.tx[i] * side), road.y[i] + ly + 0.04]);
            }
          }
        }
      }
    }

    // ---------- Highway: Mittelleitwand, Leitplanken ----------
    if (def.kind === 'highway') {
      const barrier = [[-0.3, -0.05], [-0.28, 0.08], [-0.15, 0.3], [-0.1, 0.82], [0.1, 0.82], [0.15, 0.3], [0.28, 0.08], [0.3, -0.05]];
      // Mittelleitwand mit gelegentlichen Durchlässen (alle 450–600 m, nicht auf Brücken)
      const wall = new Uint8Array(road.n);
      const gapN = Math.round(26 / road.ds);
      const near = (i, r) => {
        for (let q = Math.max(0, i - r); q <= Math.min(road.n - 1, i + r); q++) if (road.bridge[q]) return true;
        return false;
      };
      for (const [a, b] of runs(road.n, (i) => road.wide[i] > 0.85)) {
        for (let i = a; i <= b; i++) wall[i] = 1;
        let i = a + Math.round(240 / road.ds);
        let k = 0;
        while (i + gapN < b - Math.round(140 / road.ds)) {
          if (near(i + (gapN >> 1), gapN + 15)) {
            i += Math.round(30 / road.ds);
            continue;
          }
          for (let q = i; q < i + gapN; q++) wall[q] = 0;
          i += Math.round((450 + ((k * 89) % 150)) / road.ds);
          k++;
        }
      }
      const TAPER = 4; // Stützpunkte, über die das Ende schräg abfällt
      for (const [a, b] of runs(road.n, (i) => wall[i] === 1)) {
        // an Durchlässen schräg auslaufen lassen (nicht dort, wo die Fahrbahn ohnehin schmal wird)
        const ta = a > 0 && road.wide[a - 1] > 0.85;
        const tb = b < road.n - 1 && road.wide[b + 1] > 0.85;
        const hs = (i) => {
          let f = 1;
          if (ta) f = Math.min(f, 0.18 + 0.82 * Math.min(1, (i - a) / TAPER));
          if (tb) f = Math.min(f, 0.18 + 0.82 * Math.min(1, (b - i) / TAPER));
          return f;
        };
        for (const [c, d] of pieces(a, b)) put(...mid(road, c, d), 'concrete', mats.concrete, sweep(road, c, d, barrier, 0, ly, hs));
        for (const [e, dir] of [[a, -1], [b, 1]]) {
          if (!(dir < 0 ? ta : tb)) continue;
          // Stirnfläche schließen
          put(road.x[e], road.z[e], 'concrete', mats.concrete, endCap(road, e, dir, barrier, 0, ly, hs(e)));
        }
        for (let i = a; i < b; i += 2) {
          const j = Math.min(b, i + 2);
          seg(road.x[i], road.z[i], road.x[j], road.z[j], 0.3, road.y[i] - 1, Math.max(road.y[i], road.y[j]) + 0.82 * Math.min(hs(i), hs(j)));
        }
      }
      // Leitplanken, wo die Böschung hoch ist (nicht auf Brücken – dort Brüstungen)
      for (const side of [-1, 1]) {
        const need = new Uint8Array(road.n);
        for (let i = 0; i < road.n; i++) {
          if (road.wide[i] < 0.5 || road.bridge[i]) continue;
          const o = side * (road.hw[i] + 13);
          const gx = road.x[i] - road.tz[i] * o;
          const gz = road.z[i] + road.tx[i] * o;
          if (Math.abs(road.y[i] - heightAt(gx, gz)) > 2.6) need[i] = 1;
        }
        // kurze Lücken schließen, Brückenenden anschließen
        for (const br of road.bridges) {
          for (let i = br.i0 - 20; i <= br.i1 + 20; i++) if (i >= 0 && i < road.n && !road.bridge[i] && road.wide[i] > 0.5) need[i] = 1;
        }
        for (const [a, b] of runs(road.n, (i) => !need[i])) if (b - a < 15 && a > 0 && b < road.n - 1) for (let i = a; i <= b; i++) need[i] = 1;
        for (const [a, b] of runs(road.n, (i) => need[i] === 1, 8)) {
          const off = (i) => side * (road.hw[i] - 0.35);
          for (const [c, d] of pieces(a, b)) {
            put(...mid(road, c, d), 'rail', mats.rail, sweep(road, c, d, [[0, 0.42], [side * 0.08, 0.5], [side * 0.08, 0.68], [0, 0.76]], off, ly));
            // Pfosten
            const posts = [];
            for (let i = c; i <= d; i += 2) {
              const o = off(i) + side * 0.12;
              const g = new THREE.BoxGeometry(0.12, 0.72, 0.1).translate(0, 0.36, 0);
              g.rotateY(Math.atan2(road.tx[i], road.tz[i]));
              g.translate(road.x[i] - road.tz[i] * o, road.y[i] + ly, road.z[i] + road.tx[i] * o);
              posts.push(g.toNonIndexed());
            }
            for (const p of posts) put(...mid(road, c, d), 'post', mats.rail, p);
          }
          for (let i = a; i < b; i += 2) {
            const j = Math.min(b, i + 2);
            const oi = off(i);
            const oj = off(j);
            seg(road.x[i] - road.tz[i] * oi, road.z[i] + road.tx[i] * oi, road.x[j] - road.tz[j] * oj, road.z[j] + road.tx[j] * oj, 0.12, road.y[i] - 1, Math.max(road.y[i], road.y[j]) + 0.78);
          }
        }
      }
    }

    // ---------- Brücken ----------
    for (const br of road.bridges) {
      const { i0, i1 } = br;
      const hwMax = (i) => road.hw[i] + 0.55;
      for (const [c, d] of pieces(i0, i1)) {
        // Überbau (Seiten und Unterseite), Brüstungen
        const w = hwMax(c);
        put(...mid(road, c, d), 'concrete', mats.concrete, sweep(road, c, d, [[-w, 0.02], [-w, -1.6], [-w + 0.3, -1.75], [w - 0.3, -1.75], [w, -1.6], [w, 0.02]], 0, ly));
        for (const side of [-1, 1]) {
          const prof = side < 0 ? [[0, 0], [0, 1.0], [0.38, 1.0], [0.38, 0]] : [[-0.38, 0], [-0.38, 1.0], [0, 1.0], [0, 0]];
          put(...mid(road, c, d), 'concrete', mats.concrete, sweep(road, c, d, prof, (i) => side * hwMax(i), ly));
        }
      }
      // Überbau als Hindernis nur für die Kamera (Autos und Figuren stoßen über die Deckenhöhe an)
      for (let i = i0; i < i1; i += 2) {
        const j = Math.min(i1, i + 2);
        const l = Math.hypot(road.x[j] - road.x[i], road.z[j] - road.z[i]) || 1e-3;
        obb((road.x[i] + road.x[j]) / 2, (road.z[i] + road.z[j]) / 2, (road.x[j] - road.x[i]) / l, (road.z[j] - road.z[i]) / l, l / 2 + 0.05,
          Math.max(hwMax(i), hwMax(j)), Math.min(road.y[i], road.y[j]) - 1.75, Math.max(road.y[i], road.y[j]) + 0.02, true);
        const c = colliders[colliders.length - 1];
        c.solid = false;
        c.noPush = true;
      }
      // Brüstungen an beiden Brückenenden schließen (sonst sieht man in die offene Wand hinein)
      for (const side of [-1, 1]) {
        const prof = side < 0 ? [[0, 0], [0, 1.0], [0.38, 1.0], [0.38, 0]] : [[-0.38, 0], [-0.38, 1.0], [0, 1.0], [0, 0]];
        for (const [e, dir] of [[i0, -1], [i1, 1]]) put(road.x[e], road.z[e], 'concrete', mats.concrete, endCap(road, e, dir, prof, side * hwMax(e), ly));
      }
      for (const side of [-1, 1]) {
        for (let i = i0; i < i1; i += 2) {
          const j = Math.min(i1, i + 2);
          const o = (k) => side * (hwMax(k) - 0.19);
          seg(road.x[i] - road.tz[i] * o(i), road.z[i] + road.tx[i] * o(i), road.x[j] - road.tz[j] * o(j), road.z[j] + road.tx[j] * o(j), 0.19, road.y[i] - 2, Math.max(road.y[i], road.y[j]) + 1.0);
        }
      }
      // Pfeiler
      const spacing = br.kind === 'gorge' ? 16 : 999;
      const cols = road.hw[i0] > 9 ? [-6.5, 0, 6.5] : [-3.5, 3.5];
      for (let i = i0 + spacing; i <= i1 - spacing / 2; i += spacing) {
        const yTop = road.y[i] + ly - 1.75;
        const rot = Math.atan2(road.tx[i], road.tz[i]);
        let yBot = Infinity;
        for (const o of cols) yBot = Math.min(yBot, heightAt(road.x[i] - road.tz[i] * o, road.z[i] + road.tx[i] * o));
        yBot -= 1;
        const hgt = yTop - yBot;
        if (hgt < 2) continue;
        for (const o of cols) {
          const px = road.x[i] - road.tz[i] * o;
          const pz = road.z[i] + road.tx[i] * o;
          const g = new THREE.CylinderGeometry(0.85, 1.05, hgt, 12).translate(px, yBot + hgt / 2, pz);
          put(px, pz, 'concrete', mats.concrete, g.toNonIndexed());
          colliders.push({ minX: px - 1, maxX: px + 1, minZ: pz - 1, maxZ: pz + 1, minY: yBot, maxY: yTop, cam: true });
        }
        const cap = new THREE.BoxGeometry(road.hw[i] * 2 - 2, 1.2, 2.2).translate(0, yTop - 0.6, 0).rotateY(rot);
        cap.translate(road.x[i], 0, road.z[i]);
        put(road.x[i], road.z[i], 'concrete', mats.concrete, cap.toNonIndexed());
      }
      // Widerlager an beiden Enden
      for (const i of [i0, i1]) {
        const rot = Math.atan2(road.tx[i], road.tz[i]);
        const yTop = road.y[i] + ly - 0.02;
        const w = road.hw[i] * 2 + 1.2;
        let yBot = Infinity;
        for (const o of [-w / 2, 0, w / 2]) yBot = Math.min(yBot, heightAt(road.x[i] - road.tz[i] * o, road.z[i] + road.tx[i] * o));
        for (const o of [-w / 2, 0, w / 2]) {
          for (const f of [-3, 3]) yBot = Math.min(yBot, heightAt(road.x[i] - road.tz[i] * o + road.tx[i] * f, road.z[i] + road.tx[i] * o + road.tz[i] * f));
        }
        yBot -= 1.5;
        const g = new THREE.BoxGeometry(w, yTop - yBot, 2.4).translate(0, (yTop + yBot) / 2, 0).rotateY(rot);
        g.translate(road.x[i], 0, road.z[i]);
        put(road.x[i], road.z[i], 'concrete', mats.concrete, g.toNonIndexed());
        box(road.x[i], road.z[i], w, 2.4, rot, yBot, yTop - 0.3);
      }
    }
  }
  return { colliders, lamps, walks };
}
