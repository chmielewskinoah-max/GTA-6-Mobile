// Laufwege der Fußgänger: Runden auf den Gehwegen um jeden Block, Streifen am Stadtrand und die
// Übergänge an den Kreuzungen. Ohne three.js; npcs.js läuft darauf, survival.js und scenes.js suchen
// hier den nächsten Gehweg.

import { BLOCKS, RIM, NET } from './plan.js';
import { inset, polyArea, inPoly, curve, resample } from './graph.js';
import { along } from './ground.js';
import { PARK_LOOP, PARK_LINKS, RIVER_PATH } from './streets.js';

const CELL = 32;
const K = 0.56;       // Lage auf dem Gehweg (0 = Bordstein, 1 = Hauswand)

/** gerade Stücke zusammenfassen (Abweichung unter 12 cm, höchstens 14 m lang) */
function thin(P, closed) {
  const n = P.length;
  const o = [P[0]];
  let last = 0;
  for (let i = 1; i < n - (closed ? 0 : 1); i++) {
    const a = P[last];
    const b = P[(i + 1) % n];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    let ok = l < 14;
    for (let k = last + 1; ok && k <= i; k++) if (Math.abs((b[0] - a[0]) * (P[k][1] - a[1]) - (b[1] - a[1]) * (P[k][0] - a[0])) / (l || 1) > 0.12) ok = false;
    if (!ok) { o.push(P[i]); last = i; }
  }
  if (!closed) o.push(P[n - 1]);
  return o;
}

/** Runden: [{ id, P: [[x, z]], closed, n: [[nx, nz]], link: Map(Punkt → { ring, i }), len, block }] */
export function buildWalks() {
  const rings = [];
  const add = (P, closed, block = null) => {
    if (P.length < (closed ? 4 : 2)) return;
    rings.push({ id: rings.length, P: thin(P.map((p) => [p[0], p[1]]), closed), closed, block, link: new Map(), cuts: [], n: null, len: 0 });
  };
  for (const b of BLOCKS) {
    if (!b.face) continue;
    const uniq = new Map();
    for (const h of b.face.half) if (!uniq.has(h.edge)) uniq.set(h.edge, h.edge.hw);
    for (const [e, hw] of uniq) e.hw = hw + (e.line.water ? 2.0 : (e.line.walk || 0) * K);
    const P = inset(b.face, 0, 2.5);
    for (const [e, hw] of uniq) e.hw = hw;
    const a = polyArea(P);
    if (a < 25 || a > b.area || P.some((p) => !inPoly(b.poly, p[0], p[1]))) continue;
    add(P, true, b);
  }
  // Stadtrand: Streifen zwischen den Lücken (Anschlussstraßen, Fluss)
  let run = [];
  const m = (a, b) => [a[0] + (b[0] - a[0]) * K, a[1] + (b[1] - a[1]) * K];
  const flush = () => { if (run.length > 6) add(run, false); run = []; };
  let last = null;
  for (const r of RIM) {
    if (r.water || (last && Math.hypot(r.a[0] - last[0], r.a[1] - last[1]) > 0.5)) flush();
    if (r.water) { last = null; continue; }
    if (!run.length) run.push(m(r.a, r.d));
    run.push(m(r.b, r.c));
    last = r.b;
  }
  flush();
  // Parkwege
  const ways = [];
  for (const [P, links] of [[PARK_LOOP, PARK_LINKS], [RIVER_PATH, []]]) { add(resample(curve(P, false), 6), false); ways.push([rings[rings.length - 1], links]); }

  // ---------- Übergänge ----------
  const cross = [];
  /** nächste Stelle auf den Runden: { ring, i (Abschnitt), t, x, z, d } */
  const nearest = (x, z, max, ok = (r) => !ways.some((w) => w[0] === r)) => {
    let best = null;
    for (const r of rings) {
      if (!ok(r)) continue;
      const n = r.P.length;
      for (let i = 0; i < (r.closed ? n : n - 1); i++) {
        const a = r.P[i];
        const b = r.P[(i + 1) % n];
        if (Math.min(a[0], b[0]) - max > x || Math.max(a[0], b[0]) + max < x || Math.min(a[1], b[1]) - max > z || Math.max(a[1], b[1]) + max < z) continue;
        const vx = b[0] - a[0];
        const vz = b[1] - a[1];
        const t = Math.max(0, Math.min(1, ((x - a[0]) * vx + (z - a[1]) * vz) / (vx * vx + vz * vz || 1)));
        const d = Math.hypot(x - a[0] - vx * t, z - a[1] - vz * t);
        if (d < max && (!best || d < best.d)) best = { ring: r, i, t, x: a[0] + vx * t, z: a[1] + vz * t, d };
      }
    }
    return best;
  };
  for (const n of NET.nodes) {
    if (n.out.length < 3) continue;
    for (const h of n.out) {
      const e = h.edge;
      if (e.line.stub || (e.len < 36 && e.line.type !== 'gasse')) continue;
      const s = h.mouth + 1.9;
      if (s > e.len * 0.45) continue;
      const p = along(e, h.fwd ? s : e.len - s);
      const w = e.hw + (e.line.walk || 2) * K;
      const A = nearest(p.x - p.tz * w, p.z + p.tx * w, 2.4);
      const B = nearest(p.x + p.tz * w, p.z - p.tx * w, 2.4);
      if (A && B && A.ring !== B.ring) cross.push([A, B]);
    }
  }
  // Zugänge der Parkwege zum nächsten Gehweg
  for (const [ring, links] of ways) for (const l of links) {
    const ends = [l[0], l[l.length - 1]].map((p) => ({ in: nearest(p[0], p[1], 4, (r) => r === ring), out: nearest(p[0], p[1], 16, (r) => r.block) }));
    const A = ends.find((e) => e.in)?.in; const B = ends.find((e) => !e.in && e.out)?.out;
    if (A && B) cross.push([A, B]);
  }
  for (const c of cross) for (const q of c) q.ring.cuts.push(q);
  for (const r of rings) {
    r.cuts.sort((a, b) => a.i - b.i || a.t - b.t);
    const P = [];
    let k = 0;
    r.P.forEach((p, i) => {
      const cut = r.cuts[k];
      const near = (q) => q && q.i === i;
      // liegt der Übergang fast auf dem Punkt, ersetzt er ihn
      if (!(near(cut) && Math.hypot(cut.x - p[0], cut.z - p[1]) < 0.4)) P.push(p);
      while (near(r.cuts[k])) { r.cuts[k].at = P.length; P.push([r.cuts[k].x, r.cuts[k].z]); k++; }
    });
    r.P = P;
    const n = P.length;
    r.n = P.map((p, i) => {
      const a = P[r.closed ? (i + n - 1) % n : Math.max(0, i - 1)];
      const b = P[r.closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
    });
  }
  for (const [A, B] of cross) {
    A.ring.link.set(A.at, { ring: B.ring, i: B.at });
    B.ring.link.set(B.at, { ring: A.ring, i: A.at });
  }

  // ---------- Suche ----------
  const cells = new Map();
  for (const r of rings) {
    delete r.cuts;
    const n = r.P.length;
    for (let i = 0; i < (r.closed ? n : n - 1); i++) {
      const a = r.P[i];
      const b = r.P[(i + 1) % n];
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      r.len += l;
      const m = Math.max(1, Math.round(l / 5));
      for (let q = 0; q < m; q++) {
        const t = (q + 0.5) / m;
        const x = a[0] + (b[0] - a[0]) * t;
        const z = a[1] + (b[1] - a[1]) * t;
        const c = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL);
        let list = cells.get(c);
        if (!list) cells.set(c, (list = []));
        list.push({ ring: r, i, x, z });
      }
    }
  }
  return {
    rings,
    /** zufällige Stelle auf einem Gehweg im Umkreis (oder null) */
    pick(x, z, rMax, rand) {
      const a = rand() * Math.PI * 2;
      const d = rMax * Math.sqrt(rand());
      const l = cells.get(Math.floor((x + Math.cos(a) * d) / CELL) * 4096 + Math.floor((z + Math.sin(a) * d) / CELL));
      return l ? l[(rand() * l.length) | 0] : null;
    },
    /** alle Stellen im Umkreis, nächste zuerst: [{ x, z, d, ring, i }] */
    around(x, z, max) {
      const out = [];
      const q = Math.ceil(max / CELL);
      const ci = Math.floor(x / CELL);
      const cj = Math.floor(z / CELL);
      for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) {
        for (const s of cells.get((ci + i) * 4096 + cj + j) || []) {
          const d = Math.hypot(s.x - x, s.z - z);
          if (d < max) out.push({ x: s.x, z: s.z, ring: s.ring, i: s.i, d });
        }
      }
      return out.sort((a, b) => a.d - b.d);
    },
    /** nächste Stelle auf einem Gehweg (bis max m) */
    near(x, z, max = 80) {
      let best = null;
      let bd = max;
      const q = Math.ceil(max / CELL);
      const ci = Math.floor(x / CELL);
      const cj = Math.floor(z / CELL);
      for (let r = 0; r <= q; r++) {
        if (best && bd < (r - 1) * CELL) break;
        for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) {
          if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
          for (const s of cells.get((ci + i) * 4096 + cj + j) || []) {
            const d = Math.hypot(s.x - x, s.z - z);
            if (d < bd) { bd = d; best = s; }
          }
        }
      }
      return best;
    },
  };
}
