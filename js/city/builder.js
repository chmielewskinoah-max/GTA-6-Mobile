import * as THREE from 'three';
import { triangles } from './ground.js';
import { L, G } from './facade.js';
import { Liste } from './liste.js';

// Baukasten für die Häuser der Stadt: Wände mit Fassaden-Daten, Dächer, Gesimse, Balkone, Aufbauten.
// Alles landet je 200-m-Kachel in vier Netzen: Fassaden, Dächer, Ziegel, Anbauteile (+ feine Details,
// die in der Ferne wegfallen).

const TILE = 200;
const tc = new THREE.Color();
const COL = new Map();
/** Farbe linear als [r, g, b] (0..1) */
export const rgb = (hex) => {
  let c = COL.get(hex);
  if (!c) { tc.set(hex); COL.set(hex, (c = [tc.r, tc.g, tc.b])); }
  return c;
};

/** Dachbeläge: Kies, Bitumen, helle Folie (Faktor auf die graue Dachtextur) */
const ROOFS = [[1.5, 1.42, 1.3], [1.0, 1.0, 1.0], [1.9, 1.88, 1.82], [1.25, 1.12, 0.98], [0.75, 0.77, 0.8], [1.6, 1.45, 1.25]];
const LAYOUT = {
  hF: { uv: 2, w1: 4, w2: 4, tint: 3 }, // Fassaden
  hR: { uv: 2, color: 3 },              // Flachdächer
  hT: { uv: 2, color: 3 },              // Ziegeldächer
  hP: { color: 3 },                     // Anbauteile
  hD: { color: 3 },                     // feine Details (nur in der Nähe)
  hG: { color: 3 },                     // leuchtet nachts in seiner Farbe
  hW: { color: 3 },                     // Wasser in Becken
  hH: { uv: 2, tint: 3, lay: 1 },       // Hafen: gemalte Oberflächen (hafentex.js), Schicht = this.layer
  hDH: { uv: 2, tint: 3, lay: 1 },      // dasselbe für feine Teile (nur in der Nähe)
  hHN: { uv: 2, tint: 3, lay: 1 },      // Lichtmasten: nachts ohne Schatten
  hB: { uv: 2, tint: 3, lay: 1 },       // dasselbe flach auf dem Boden (Linien, Schienen, Kanten), kein Schatten
  hX: { color: 3 },                     // klares Fensterglas (Kran, Schiff), kein Schatten
  hL: { uv: 2, color: 3 },              // Aufschriften, die nachts leuchten
  hS: { uv: 2, color: 3 },              // Aufschriften und Flecken (hafenteile.js), durchsichtig
};

/** Verzeichnis für die nächsten 3 (Dreieck) oder 4 Ecken (Viereck) ergänzen – vor dem Anhängen der Ecken */
function ecken(b, n) {
  const k = b.p.length / 3;
  b.i.push(k, k + 1, k + 2);
  if (n > 3) b.i.push(k, k + 2, k + 3);
}

export class Builder {
  constructor() {
    this.tiles = new Map();
    this.seed = 1;
    this.layer = 0;
    this.licht = [1, 1, 1]; // Farbe des Lampenlichts in Innenräumen (färbt aTint)
    this.raum = 0; // Nummer des Innenraums, dessen feine Teile gerade gebaut werden (T.innen)
    this.sector = null;
    this.auto = false; // true: jede Fläche landet in der Kachel ihrer ersten Ecke
    this.ox = 0;
    this.oz = 0;
  }

  /** Kachel festlegen, in der die folgenden Teile landen (Mittelpunkt des Hauses) */
  at(x, z) {
    const f = this.sector?.(x, z); // eigene Einteilung (Hafen), damit er nicht auf sechs Kacheln verteilt wird
    this.ox = f ? f[0] : Math.floor(x / TILE); this.oz = f ? f[1] : Math.floor(z / TILE); this.nah = this.raum || f?.[2]; // nah: eigenes Netz für feine Teile (Innenraum)
    return this;
  }

  bag(key) {
    const oz = key === 'hDH' && this.nah || this.oz; const k = `${key}_${this.ox}_${oz}`;
    let b = this.tiles.get(k);
    if (!b) {
      b = { key, x: (this.ox + 0.5) * TILE, z: (oz + 0.5) * TILE, p: new Liste(), n: new Liste(), i: new Liste(Uint32Array) };
      for (const a of Object.keys(LAYOUT[key])) b[a] = new Liste();
      this.tiles.set(k, b);
    }
    return b;
  }

  /** Viereck a,b,c,d (gegen den Uhrzeigersinn von außen) in einen Topf mit Farbe */
  quad(key, a, b, c, d, color, uv = null) {
    if (this.auto) this.at(a[0], a[2]);
    const q = this.bag(key);
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const P = [a, b, c, d];
    ecken(q, 4);
    for (let i = 0; i < 4; i++) {
      q.p.push(P[i][0], P[i][1], P[i][2]);
      q.n.push(nx, ny, nz);
      if (q.uv) q.uv.push(uv[i * 2], uv[i * 2 + 1]);
      if (q.color) q.color.push(color[0], color[1], color[2]);
      if (q.lay) { q.lay.push(this.layer); q.tint.push(color[0] * this.licht[0], color[1] * this.licht[1], color[2] * this.licht[2]); }
    }
  }
  /** Viereck mit eigenen Normalen je Ecke (runde Teile) */
  smooth(key, P, N, color, uv) {
    const q = this.bag(key);
    const gleich = (a, b) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
    const E = gleich(P[0], P[1]) ? [0, 2, 3] : gleich(P[2], P[3]) ? [0, 1, 2] : [0, 1, 2, 3]; // Spitzen: nur ein Dreieck
    ecken(q, E.length);
    for (const i of E) {
      q.p.push(P[i][0], P[i][1], P[i][2]);
      q.n.push(N[i][0], N[i][1], N[i][2]);
      if (q.uv) q.uv.push(uv[i * 2], uv[i * 2 + 1]);
      if (q.color) q.color.push(color[0], color[1], color[2]);
      if (q.lay) { q.lay.push(this.layer); q.tint.push(color[0] * this.licht[0], color[1] * this.licht[1], color[2] * this.licht[2]); }
    }
  }
  tri(key, a, b, c, color, uv) {
    if (this.auto) this.at(a[0], a[2]);
    const q = this.bag(key);
    const ux = b[0] - a[0]; const uy = b[1] - a[1]; const uz = b[2] - a[2];
    const vx = c[0] - a[0]; const vy = c[1] - a[1]; const vz = c[2] - a[2];
    let nx = uy * vz - uz * vy; let ny = uz * vx - ux * vz; let nz = ux * vy - uy * vx;
    const l = Math.hypot(nx, ny, nz) || 1;
    ecken(q, 3);
    [a, b, c].forEach((p, i) => {
      q.p.push(p[0], p[1], p[2]);
      q.n.push(nx / l, ny / l, nz / l);
      if (q.uv) q.uv.push(uv ? uv[i * 2] : p[0] / 4, uv ? uv[i * 2 + 1] : p[2] / 4);
      if (q.color) q.color.push(color[0], color[1], color[2]);
      if (q.lay) { q.lay.push(this.layer); q.tint.push(color[0] * this.licht[0], color[1] * this.licht[1], color[2] * this.licht[2]); }
    });
  }

  /**
   * Wandstück von p nach q (Außenseite links der Laufrichtung → im Umlaufsinn der Blöcke außen),
   * unten y0, oben y1. o: { layer, off (Erdgeschoss-Versatz oder −1), kind, tint, seed, n (Achsen), shift, cl, cr }
   * Von außen gesehen liegt q links und p rechts.
   */
  wall(p, q, y0, y1, o) {
    const len = Math.hypot(q[0] - p[0], q[1] - p[1]);
    if (len < 0.02 || y1 - y0 < 0.02) return;
    if (this.auto) this.at(p[0], p[1]);
    const b = this.bag('hF');
    const nx = (q[1] - p[1]) / len;
    const nz = -(q[0] - p[0]) / len;
    const unit = o.kind === 2 ? 6 : 3;
    const n = o.n || Math.max(1, Math.round(len / unit));
    const U = o.U || (o.plain ? len : n * unit);
    const v0 = o.v0 || 0;
    const v1 = v0 + (y1 - y0);
    const c = o.tint;
    const u0 = o.u0 || 0;
    const P = [[q[0], y0, q[1], u0, v0], [p[0], y0, p[1], u0 + U, v0], [p[0], y1, p[1], u0 + U, v1], [q[0], y1, q[1], u0, v1]];
    ecken(b, 4);
    for (const v of P) {
      b.p.push(v[0], v[1], v[2]);
      b.n.push(nx, 0, nz);
      b.uv.push(v[3], v[4]);
      b.w1.push(o.seed || 0, n, o.cl || 0, o.cr || 0);
      b.w2.push(o.layer, o.kind || 0, o.shift || 0, o.off ?? -1);
      b.tint.push(c[0], c[1], c[2]);
    }
  }

  /** Schräge oder verdrehte Wandfläche (Türme): unten a→b, oben d→c; wie wall, aber mit freien Punkten */
  skin(p0, q0, y0, p1, q1, y1, o, v0) {
    const b = this.bag('hF');
    const n = o.n;
    const U = n * 3;
    const A = [q0[0], y0, q0[1]]; const B = [p0[0], y0, p0[1]]; const C = [p1[0], y1, p1[1]]; const D = [q1[0], y1, q1[1]];
    const ux = B[0] - A[0]; const uz = B[2] - A[2];
    const mx = (C[0] + D[0] - A[0] - B[0]) / 2; const my = y1 - y0; const mz = (C[2] + D[2] - A[2] - B[2]) / 2;
    let nx = -uz * my; let ny = uz * mx - ux * mz; let nz = ux * my;
    const l = Math.hypot(nx, ny, nz) || 1;
    nx /= l; ny /= l; nz /= l;
    const v1 = v0 + (y1 - y0);
    const P = [[...A, 0, v0], [...B, U, v0], [...C, U, v1], [...D, 0, v1]];
    ecken(b, 4);
    for (const v of P) {
      b.p.push(v[0], v[1], v[2]);
      b.n.push(nx, ny, nz);
      b.uv.push(v[3], v[4]);
      b.w1.push(o.seed, n, o.cl || 0, o.cr || 0);
      b.w2.push(o.layer, o.kind, 0, -1);
      b.tint.push(o.tint[0], o.tint[1], o.tint[2]);
    }
  }

  /** Flache Decke (Vieleck, nach oben) */
  cap(P, y, key = 'hR', color = null, size = 4) {
    if (!color) color = ROOFS[Math.abs(Math.round(P[0][0] * 7 + P[0][1] * 3)) % ROOFS.length];
    for (const T of triangles(P)) {
      let [a, b, c] = T;
      const cr = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
      if (cr < 0) [b, c] = [c, b];
      this.tri(key, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], color, key === 'hP' || key === 'hD' ? null : [a[0] / size, a[1] / size, b[0] / size, b[1] / size, c[0] / size, c[1] / size]);
    }
  }
  /** Unterseite */
  under(P, y, color, key = 'hP') {
    for (const T of triangles(P)) {
      let [a, b, c] = T;
      const cr = (b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]);
      if (cr > 0) [b, c] = [c, b];
      this.tri(key, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], color, null);
    }
  }

  /** Brüstung am Dachrand: außen, oben, innen */
  parapet(P, y, h, color, t = 0.3) {
    const I = shrink(P, t);
    const n = P.length;
    for (let i = 0; i < n; i++) {
      const p = P[i]; const q = P[(i + 1) % n]; const a = I[i]; const b = I[(i + 1) % n];
      this.quad('hP', [q[0], y, q[1]], [p[0], y, p[1]], [p[0], y + h, p[1]], [q[0], y + h, q[1]], color);
      this.quad('hP', [q[0], y + h, q[1]], [p[0], y + h, p[1]], [a[0], y + h, a[1]], [b[0], y + h, b[1]], color);
      this.quad('hP', [a[0], y, a[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [a[0], y + h, a[1]], color);
    }
  }

  /** Gesims: umlaufendes Band, das um d vorsteht. sides = Kanten (Nummern) oder null = alle */
  ledge(P, y, h, d, color, sides = null, key = 'hP') {
    const O = shrink(P, -d);
    const n = P.length;
    for (let i = 0; i < n; i++) {
      if (sides && !sides.includes(i)) continue;
      const p = P[i]; const q = P[(i + 1) % n]; const a = O[i]; const b = O[(i + 1) % n];
      this.quad(key, [b[0], y, b[1]], [a[0], y, a[1]], [a[0], y + h, a[1]], [b[0], y + h, b[1]], color);
      this.quad(key, [b[0], y + h, b[1]], [a[0], y + h, a[1]], [p[0], y + h, p[1]], [q[0], y + h, q[1]], color);
      this.quad(key, [q[0], y, q[1]], [p[0], y, p[1]], [a[0], y, a[1]], [b[0], y, b[1]], color);
      if (sides) { // offene Enden schließen
        if (!sides.includes((i + n - 1) % n)) this.quad(key, [a[0], y, a[1]], [p[0], y, p[1]], [p[0], y + h, p[1]], [a[0], y + h, a[1]], color);
        if (!sides.includes((i + 1) % n)) this.quad(key, [q[0], y, q[1]], [b[0], y, b[1]], [b[0], y + h, b[1]], [q[0], y + h, q[1]], color);
      }
    }
  }

  /** Gedrehter Quader: Mitte (cx, cz), Achse (ux, uz), Maße entlang/quer, y0..y1; faces: ohne Unterseite */
  box(cx, cz, ux, uz, w, d, y0, y1, color, key = 'hP', bottom = false) {
    const a = w / 2; const b = d / 2;
    const c = (s, t) => [cx + ux * s * a - uz * t * b, cz + uz * s * a + ux * t * b];
    const P = [c(-1, -1), c(1, -1), c(1, 1), c(-1, 1)];
    const V = (p, y) => [p[0], y, p[1]];
    for (let i = 0; i < 4; i++) { const p = P[i]; const q = P[(i + 1) % 4]; this.quad(key, V(q, y0), V(p, y0), V(p, y1), V(q, y1), color); }
    this.quad(key, V(P[3], y1), V(P[2], y1), V(P[1], y1), V(P[0], y1), color);
    if (bottom) this.quad(key, V(P[0], y0), V(P[1], y0), V(P[2], y0), V(P[3], y0), color);
  }

  /** Runde Säule oder Kegelstumpf */
  cyl(cx, cz, r0, r1, y0, y1, seg, color, key = 'hP', cap = true) {
    for (let i = 0; i < seg; i++) {
      const a = (i / seg) * Math.PI * 2; const b = ((i + 1) / seg) * Math.PI * 2;
      const A = [cx + Math.cos(a) * r0, y0, cz + Math.sin(a) * r0]; const B = [cx + Math.cos(b) * r0, y0, cz + Math.sin(b) * r0];
      const C = [cx + Math.cos(b) * r1, y1, cz + Math.sin(b) * r1]; const D = [cx + Math.cos(a) * r1, y1, cz + Math.sin(a) * r1];
      if (r1 > 0.01) this.quad(key, B, A, D, C, color, [0, 0, 1, 0, 1, 1, 0, 1]);
      else this.tri(key, B, A, D, color, [0, 0, 1, 0, 0.5, 1]);
      if (cap && r1 > 0.01) this.tri(key, C, D, [cx, y1, cz], color, [0, 0, 1, 0, 0.5, 1]);
    }
  }

  /**
   * Satteldach über einem Viereck [A, B, C, D]: A–B ist die Straßenseite (Umlaufsinn der Blöcke), der First läuft parallel dazu.
   * hip > 0 zieht die Firstenden ein (Walmdach). Giebeldreiecke in Wandfarbe.
   */
  gable(Q, y, rise, color, wallTint, { over = 0.45, hip = 0, tile = 2.4, side = 0 } = {}) {
    const [A, B, C, D] = Q;
    const mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    let r0 = mix(A, D, 0.5); let r1 = mix(B, C, 0.5);
    const rl = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]);
    if (hip) { const h = Math.min(hip, rl * 0.45); const a = mix(r0, r1, h / rl); const b = mix(r1, r0, h / rl); r0 = a; r1 = b; }
    const top = y + rise;
    // Überstand an Traufe (und Ortgang, wenn frei stehend)
    const depth = Math.hypot(A[0] - D[0], A[1] - D[1]) / 2;
    const drop = (rise / depth) * over;
    const O = shrink(Q, [-over, -side, -over, -side]);
    const V = (p, h) => [p[0], h, p[1]];
    const ye = y - drop;
    const f0 = side ? mix(O[0], O[3], 0.5) : r0; const f1 = side ? mix(O[1], O[2], 0.5) : r1;
    const R0 = hip ? r0 : f0; const R1 = hip ? r1 : f1;
    const sl = Math.hypot(depth + over, rise + drop) / tile;
    const slope = (a, b, c, d) => { // Traufe a–b (von außen links → rechts), First c über b, d über a
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) / tile;
      const k = Math.hypot(c[0] - d[0], c[1] - d[1]) / tile;
      const o = (l - k) / 2;
      this.quad('hT', V(a, ye), V(b, ye), V(c, top), V(d, top), color, [0, 0, l, 0, l - o, sl, o, sl]);
      // Unterseite des Überstands / Traufkante
      this.quad('hP', V(b, ye - 0.12), V(a, ye - 0.12), V(a, ye), V(b, ye), wallTint);
      this.quad('hP', V(a, ye - 0.12), V(b, ye - 0.12), V(b, ye + 0.01), V(a, ye + 0.01), [0.32, 0.3, 0.28]);
    };
    slope(O[1], O[0], R0, R1);
    slope(O[3], O[2], R1, R0);
    if (hip) {
      const end = (a, b, r) => this.tri('hT', V(a, ye), V(b, ye), V(r, top), color, [0, 0, Math.hypot(b[0] - a[0], b[1] - a[1]) / tile, 0, Math.hypot(b[0] - a[0], b[1] - a[1]) / tile / 2, sl]);
      end(O[2], O[1], R1);
      end(O[0], O[3], R0);
    } else {
      this.tri('hP', V(C, y), V(B, y), V(r1, top - 0.02), wallTint);
      this.tri('hP', V(A, y), V(D, y), V(r0, top - 0.02), wallTint);
      if (rise > 2.3) for (const [l, r] of [[C, B], [A, D]]) this.attic(l, r, y + rise * 0.24, Math.min(1.25, rise * 0.34));
    }
    return top;
  }

  /** Dachbodenfenster mitten im Giebel (l → r = von außen links nach rechts) */
  attic(l, r, y, h) {
    const len = Math.hypot(r[0] - l[0], r[1] - l[1]);
    const ux = (r[0] - l[0]) / len; const uz = (r[1] - l[1]) / len;
    const V = (t, k, d) => [(l[0] + r[0]) / 2 + ux * t - uz * d, k, (l[1] + r[1]) / 2 + uz * t + ux * d];
    const pane = (w, y0, y1, d, c) => this.quad('hD', V(-w, y0, d), V(w, y0, d), V(w, y1, d), V(-w, y1, d), c);
    pane(0.55, y, y + h, 0.03, [0.84, 0.81, 0.74]);
    for (const s of [-1, 1]) { const m = V(0.225 * s, y, 0); this.quad('hD', ...[[-0.19, 0.1], [0.19, 0.1], [0.19, h - 0.1], [-0.19, h - 0.1]].map(([t, k]) => [m[0] + ux * t - uz * 0.05, y + k, m[2] + uz * t + ux * 0.05]), [0.033, 0.06, 0.078]); }
  }

  /** Bewegliches Stück: fn baut es um den Nullpunkt herum, es landet nicht in der Kachel → { Topf: Geometrie } */
  lose(fn) {
    const alt = [this.tiles, this.sector];
    this.tiles = new Map();
    this.sector = () => [0, 0];
    fn();
    const teile = {};
    this.flush((x, z, k, m, g) => { teile[k.split('_')[0]] = g.toNonIndexed(); }, {});
    [this.tiles, this.sector] = alt;
    return teile;
  }

  /** Alles ausgeben: put(x, z, key, material, geo) */
  flush(put, mats) {
    for (const [k, b] of this.tiles) {
      this.tiles.delete(k); // gleich freigeben, nicht erst am Ende
      if (!b.p.length) continue;
      const platz = b.p.length / 3 < 65535 ? Uint16Array : Uint32Array;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(b.p.nimm(), 3));
      g.setAttribute('normal', new THREE.BufferAttribute(b.n.nimm(), 3));
      if (b.uv) g.setAttribute('uv', new THREE.BufferAttribute(b.uv.nimm(), 2));
      if (b.w1) g.setAttribute('aW1', new THREE.BufferAttribute(b.w1.nimm(), 4));
      if (b.w2) g.setAttribute('aW2', new THREE.BufferAttribute(b.w2.nimm(), 4));
      if (b.lay) g.setAttribute('aLay', new THREE.BufferAttribute(b.lay.nimm(), 1));
      if (b.tint) g.setAttribute('aTint', new THREE.BufferAttribute(b.tint.nimm(), 3));
      if (b.color) g.setAttribute('color', new THREE.BufferAttribute(b.color.nimm(), 3));
      g.setIndex(new THREE.BufferAttribute(new platz(b.i.nimm()), 1));
      g.userData.eigen = true; // gehört niemandem sonst: darf ohne Kopie weiterverwendet werden
      put(b.x, b.z, k, mats[b.key], g);
    }
  }
}

/** Vieleck parallel nach innen versetzen (d < 0: nach außen); d als Zahl oder je Kante */
export function shrink(P, d) {
  const n = P.length;
  const D = (i) => (typeof d === 'number' ? d : d[i % d.length]);
  const E = P.map((p, i) => {
    const q = P[(i + 1) % n];
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
    const nx = -(q[1] - p[1]) / l; const nz = (q[0] - p[0]) / l; // nach innen
    return { x: p[0] + nx * D(i), z: p[1] + nz * D(i), tx: (q[0] - p[0]) / l, tz: (q[1] - p[1]) / l, nx, nz };
  });
  return P.map((p, i) => {
    const a = E[(i + n - 1) % n];
    const b = E[i];
    const det = a.tx * b.tz - a.tz * b.tx;
    if (Math.abs(det) < 0.05) return [p[0] + (a.nx * D((i + n - 1) % n) + b.nx * D(i)) / 2, p[1] + (a.nz * D((i + n - 1) % n) + b.nz * D(i)) / 2];
    const t = ((b.x - a.x) * b.tz - (b.z - a.z) * b.tx) / det;
    return [a.x + a.tx * t, a.z + a.tz * t];
  });
}
export { L, G };
