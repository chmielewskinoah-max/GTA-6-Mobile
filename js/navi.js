// Navi: Wegpunkt auf der großen Karte setzen, Route über Straßen berechnen, auf Minimap und großer
// Karte anzeigen. Beim Ankommen verschwindet der Wegpunkt von selbst.
//
// Straßengraph: Knoten an Stadtkreuzungen (50-m-Raster), an Enden und Kreuzungen/Einmündungen der
// Landstraßen. Kanten der Landstraßen merken sich ihren Abschnitt, damit die Route der echten
// Straße folgt (nicht der Luftlinie zwischen den Knoten).

import { BLOCK, HALF_BLOCKS } from './world.js';

const CITY = HALF_BLOCKS * BLOCK;   // Straßenmitten der Stadt reichen von -CITY bis +CITY
const HASH = 4;                     // Raster für Straßenpunkte (m)
const ARRIVE_CAR = 24;              // so nah gilt das Ziel im Auto als erreicht (m)
const ARRIVE_FOOT = 9;
const OFF_ROUTE = 28;               // so weit neben der Route wird neu berechnet (m)

export const ROUTE_COLOR = '#b84dff';
export const ROUTE_EDGE = 'rgba(30, 8, 48, 0.85)';

export class Navi {
  constructor(world) {
    this.world = world;
    this.target = null;   // { x, z, name }
    this.route = null;    // { pts: Float32Array [x, z, …], cum: Float32Array, n }
    this.seg = 0;         // Abschnitt der Route, auf dem man gerade ist
    this.px = 0;          // Fortschrittspunkt auf der Route
    this.pz = 0;
    this.remaining = 0;   // Restweg (m)
    this.offT = 0;
    this.rerouteT = 0;
    this.version = 0;     // zählt bei jeder Änderung (Karten zeichnen neu)
    this.onArrive = null;
    this.onChange = null;
    this.buildGraph();
  }

  // ======================================================== Graph
  buildGraph() {
    const nodes = (this.nodes = []);
    const nodeHash = new Map();
    const addNode = (x, z) => {
      const k = `${Math.round(x)},${Math.round(z)}`;
      let id = nodeHash.get(k);
      if (id === undefined) {
        id = nodes.length;
        nodes.push({ x, z, adj: [] });
        nodeHash.set(k, id);
      }
      return id;
    };
    const link = (a, b, len, geo = null) => {
      if (a === b) return;
      nodes[a].adj.push({ to: b, len, geo, fwd: true });
      nodes[b].adj.push({ to: a, len, geo, fwd: false });
    };

    // neue Stadt: Knoten an den Kreuzungen, Straßenstücke später wie Landstraßen
    const net = this.world.city?.net;
    const cityNode = net ? net.nodes.map((n) => addNode(n.x, n.z)) : null;
    // alte Stadt: Raster
    const N = net ? -1 : HALF_BLOCKS;
    // erst alle Knoten in fester Reihenfolge (nodeIdAt rechnet den Index direkt aus), dann die Kanten
    for (let a = -N; a <= N; a++) for (let b = -N; b <= N; b++) addNode(a * BLOCK, b * BLOCK);
    const cityId = (a, b) => this.nodeIdAt(a * BLOCK, b * BLOCK);
    for (let a = -N; a <= N; a++) {
      for (let b = -N; b <= N; b++) {
        if (a < N) link(cityId(a, b), cityId(a + 1, b), BLOCK);
        if (b < N) link(cityId(a, b), cityId(a, b + 1), BLOCK);
      }
    }

    // Landstraßen
    const lands = this.world.roads?.list || [];
    const roads = [...lands];
    const ends = []; // [Straße der Stadt, Knoten am Anfang, Knoten am Ende]
    for (const e of net?.edges || []) {
      const L = [0];
      for (let i = 1; i < e.P.length; i++) L.push(L[i - 1] + Math.hypot(e.P[i][0] - e.P[i - 1][0], e.P[i][1] - e.P[i - 1][1]));
      const len = L[L.length - 1];
      const n = Math.max(2, Math.round(len / 2.5) + 1);
      const r = { n, ds: len / (n - 1), x: new Float32Array(n), z: new Float32Array(n), y: new Float32Array(n), city: true };
      for (let k = 0, i = 0; k < n; k++) {
        const s = Math.min(len, k * r.ds);
        while (i < e.P.length - 2 && L[i + 1] < s) i++;
        const t = (s - L[i]) / (L[i + 1] - L[i] || 1);
        r.x[k] = e.P[i][0] + (e.P[i + 1][0] - e.P[i][0]) * t;
        r.z[k] = e.P[i][1] + (e.P[i + 1][1] - e.P[i][1]) * t;
      }
      ends[roads.length] = [cityNode[e.a.id], cityNode[e.b.id]];
      roads.push(r);
    }
    this.roads = roads;
    const pts = new Map();
    const hk = (x, z) => Math.floor(x / HASH) * 65536 + Math.floor(z / HASH);
    roads.forEach((r, ri) => {
      for (let i = 0; i < r.n; i++) {
        const k = hk(r.x[i], r.z[i]);
        let l = pts.get(k);
        if (!l) pts.set(k, (l = []));
        l.push(ri, i);
      }
    });
    this.pts = pts;
    this.hk = hk;
    /** nächster Punkt einer anderen Straße im Umkreis rad (gleiche Höhe) */
    const nearOther = (ri, x, z, y, rad) => {
      const r = Math.ceil(rad / HASH);
      const ci = Math.floor(x / HASH);
      const cj = Math.floor(z / HASH);
      let best = null;
      for (let a = ci - r; a <= ci + r; a++) {
        for (let b = cj - r; b <= cj + r; b++) {
          const l = pts.get(a * 65536 + b);
          if (!l) continue;
          for (let k = 0; k < l.length; k += 2) {
            const oi = l[k];
            if (oi === ri || roads[oi].city) continue;
            const o = roads[oi];
            const j = l[k + 1];
            const d = Math.hypot(o.x[j] - x, o.z[j] - z);
            if (d > rad || Math.abs(o.y[j] - y) > 1.8) continue;
            if (!best || d < best.d) best = { oi, j, d };
          }
        }
      }
      return best;
    };

    const req = roads.map((r) => new Set([0, r.n - 1]));
    const joins = [];
    const accepted = new Map();
    const accept = (ri, i, oi, j) => {
      const [A, ia, B, ib] = ri < oi ? [ri, i, oi, j] : [oi, j, ri, i];
      const key = A * 1000 + B;
      const list = accepted.get(key) || [];
      if (list.some(([x, y]) => Math.abs(x - ia) < 15 && Math.abs(y - ib) < 15)) return;
      list.push([ia, ib]);
      accepted.set(key, list);
      req[A].add(ia);
      req[B].add(ib);
      joins.push([A, ia, B, ib]);
    };
    // Kreuzungen auf gleicher Höhe (Überführungen liegen höher und zählen nicht)
    const cand = [];
    lands.forEach((r, ri) => {
      for (let i = 0; i < r.n; i++) {
        const b = nearOther(ri, r.x[i], r.z[i], r.y[i], 2.2);
        if (b) cand.push([b.d, ri, i, b.oi, b.j]);
      }
    });
    cand.sort((p, q) => p[0] - q[0]);
    for (const [, ri, i, oi, j] of cand) accept(ri, i, oi, j);
    // Einmündungen: Straßenende am Rand einer anderen Straße; Anschluss an die Stadt
    const cityLinks = [];
    lands.forEach((r, ri) => {
      for (const e of [0, r.n - 1]) {
        const x = r.x[e];
        const z = r.z[e];
        if (net) {
          // Anschluss an die Stadt: Ende einer Zufahrtsstraße in der Nähe
          let q = null;
          for (const o of net.nodes) {
            if (o.out.length !== 1) continue;
            const d = Math.hypot(o.x - x, o.z - z);
            if (d < 34 && (!q || d < q.d)) q = { d, id: cityNode[o.id] };
          }
          if (q) { cityLinks.push([ri, e, q.id, q.d]); continue; }
        } else if (Math.abs(x) <= CITY + 16 && Math.abs(z) <= CITY + 16) {
          const a = Math.max(-N, Math.min(N, Math.round(x / BLOCK)));
          const b = Math.max(-N, Math.min(N, Math.round(z / BLOCK)));
          const d = Math.hypot(a * BLOCK - x, b * BLOCK - z);
          if (d < 22) { cityLinks.push([ri, e, cityId(a, b), d]); continue; }
        }
        const b = nearOther(ri, x, z, r.y[e], 14);
        if (b && b.d < roads[b.oi].hw[b.j] + 6) accept(ri, e, b.oi, b.j);
      }
    });

    // Knoten entlang der Straßen, Kanten mit Abschnitt
    this.roadNodes = roads.map((r, ri) => {
      const idx = [...req[ri]].sort((p, q) => p - q);
      const ids = ends[ri] || idx.map((i) => addNode(r.x[i], r.z[i]));
      for (let k = 0; k + 1 < idx.length; k++) link(ids[k], ids[k + 1], (idx[k + 1] - idx[k]) * r.ds, { ri, i0: idx[k], i1: idx[k + 1] });
      return { idx, ids };
    });
    const nodeAt = (ri, i) => {
      const R = this.roadNodes[ri];
      return R.ids[R.idx.indexOf(i)];
    };
    for (const [A, ia, B, ib] of joins) {
      const a = nodeAt(A, ia);
      const b = nodeAt(B, ib);
      link(a, b, Math.hypot(nodes[a].x - nodes[b].x, nodes[a].z - nodes[b].z) + 0.1);
    }
    for (const [ri, e, cid, d] of cityLinks) link(nodeAt(ri, e), cid, d + 0.1);
  }

  /** Nächste Stelle im Straßennetz: { x, z, d, ends: [[node, len, geoPts]] } */
  snap(x, z) {
    let best = null;
    // Stadt
    if (!this.world.city && Math.abs(x) < CITY + 40 && Math.abs(z) < CITY + 40) {
      const N = HALF_BLOCKS;
      const cx = Math.max(-CITY, Math.min(CITY, x));
      const cz = Math.max(-CITY, Math.min(CITY, z));
      const a = Math.max(-N, Math.min(N, Math.round(x / BLOCK)));
      const b = Math.max(-N, Math.min(N, Math.round(z / BLOCK)));
      // senkrechte Straße x = a·BLOCK
      const vx = a * BLOCK;
      const dv = Math.hypot(x - vx, z - cz);
      // waagrechte Straße z = b·BLOCK
      const hz = b * BLOCK;
      const dh = Math.hypot(x - cx, z - hz);
      const id = (p, q) => this.nodeIdAt(p * BLOCK, q * BLOCK);
      if (dv <= dh) {
        const b0 = Math.max(-N, Math.min(N - 1, Math.floor(cz / BLOCK)));
        best = { x: vx, z: cz, d: dv, ends: [[id(a, b0), Math.abs(cz - b0 * BLOCK), null], [id(a, b0 + 1), Math.abs((b0 + 1) * BLOCK - cz), null]] };
      } else {
        const a0 = Math.max(-N, Math.min(N - 1, Math.floor(cx / BLOCK)));
        best = { x: cx, z: hz, d: dh, ends: [[id(a0, b), Math.abs(cx - a0 * BLOCK), null], [id(a0 + 1, b), Math.abs((a0 + 1) * BLOCK - cx), null]] };
      }
    }
    // Landstraßen: erst in der Nähe suchen, sonst alle Punkte
    let rb = null;
    const consider = (ri, i) => {
      const r = this.roads[ri];
      const d = Math.hypot(r.x[i] - x, r.z[i] - z);
      if (!rb || d < rb.d) rb = { ri, i, d };
    };
    const ci = Math.floor(x / HASH);
    const cj = Math.floor(z / HASH);
    for (let a = ci - 8; a <= ci + 8; a++) {
      for (let b = cj - 8; b <= cj + 8; b++) {
        const l = this.pts.get(a * 65536 + b);
        if (l) for (let k = 0; k < l.length; k += 2) consider(l[k], l[k + 1]);
      }
    }
    if (!rb) this.roads.forEach((r, ri) => { for (let i = 0; i < r.n; i++) consider(ri, i); });
    if (rb && (!best || rb.d < best.d)) {
      const r = this.roads[rb.ri];
      const R = this.roadNodes[rb.ri];
      let k = 0;
      while (k + 1 < R.idx.length - 1 && R.idx[k + 1] <= rb.i) k++;
      const i0 = R.idx[k];
      const i1 = R.idx[k + 1];
      best = {
        x: r.x[rb.i], z: r.z[rb.i], d: rb.d,
        ends: [[R.ids[k], (rb.i - i0) * r.ds, { ri: rb.ri, from: rb.i, to: i0 }], [R.ids[k + 1], (i1 - rb.i) * r.ds, { ri: rb.ri, from: rb.i, to: i1 }]],
      };
    }
    return best;
  }

  nodeIdAt(x, z) {
    // Stadtknoten wurden zuerst angelegt: Index direkt berechnen
    const N = HALF_BLOCKS;
    const a = Math.round(x / BLOCK) + N;
    const b = Math.round(z / BLOCK) + N;
    return a * (2 * N + 1) + b;
  }

  // ======================================================== Route
  setTarget(x, z, name = 'Wegpunkt', from = null) {
    this.target = { x, z, name };
    this.version++;
    if (from) this.computeRoute(from.x, from.z);
    this.onChange?.();
  }

  clear() {
    if (!this.target) return;
    this.target = null;
    this.route = null;
    this.version++;
    this.onChange?.();
  }

  /** Kürzester Weg über das Straßennetz (Dijkstra; der Graph hat nur einige hundert Knoten). */
  computeRoute(fx, fz) {
    const T = this.target;
    if (!T) return;
    const A = this.snap(fx, fz);
    const B = this.snap(T.x, T.z);
    const out = [];
    const push = (x, z) => {
      const n = out.length;
      if (n >= 2 && Math.abs(out[n - 2] - x) < 0.01 && Math.abs(out[n - 1] - z) < 0.01) return;
      out.push(x, z);
    };
    const direct = Math.hypot(T.x - fx, T.z - fz);
    // kein Netz oder Ziel näher als jede Straße: Luftlinie
    if (!A || !B || direct < A.d + B.d + 30) {
      push(fx, fz);
      push(T.x, T.z);
      return this.setRoute(out);
    }
    const n = this.nodes.length;
    const S = n;       // Start (auf der Straße)
    const E = n + 1;   // Ziel (auf der Straße)
    const dist = new Float64Array(n + 2).fill(Infinity);
    const prev = new Int32Array(n + 2).fill(-1);
    const via = new Array(n + 2).fill(null);
    const done = new Uint8Array(n + 2);
    const endOf = new Map(B.ends.map(([id, len, geo]) => [id, { len, geo }]));
    dist[S] = 0;
    // kleine Warteschlange als Binärheap
    const heap = [[0, S]];
    const pushH = (d, v) => {
      heap.push([d, v]);
      let i = heap.length - 1;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (heap[p][0] <= heap[i][0]) break;
        [heap[p], heap[i]] = [heap[i], heap[p]];
        i = p;
      }
    };
    const popH = () => {
      const top = heap[0];
      const last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let i = 0;
        for (;;) {
          const l = 2 * i + 1;
          const r = l + 1;
          let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]];
          i = m;
        }
      }
      return top;
    };
    const relax = (u, v, len, edge) => {
      const d = dist[u] + len;
      if (d < dist[v]) {
        dist[v] = d;
        prev[v] = u;
        via[v] = edge;
        pushH(d, v);
      }
    };
    // Start und Ziel auf demselben Abschnitt: direkt entlang der Straße
    const sameRoad = A.ends[0][2] && B.ends[0][2] && A.ends[0][2].ri === B.ends[0][2].ri && A.ends[0][0] === B.ends[0][0] && A.ends[1][0] === B.ends[1][0];
    const sameCity = !A.ends[0][2] && !B.ends[0][2] && A.ends[0][0] === B.ends[0][0] && A.ends[1][0] === B.ends[1][0];
    if (sameRoad || sameCity) relax(S, E, Math.hypot(A.x - B.x, A.z - B.z), { kind: 'same' });
    while (heap.length) {
      const [d, u] = popH();
      if (done[u] || d > dist[u]) continue;
      done[u] = 1;
      if (u === E) break;
      if (u === S) {
        for (const [id, len, geo] of A.ends) relax(S, id, len, { kind: 'startEnd', geo });
        continue;
      }
      const e = endOf.get(u);
      if (e) relax(u, E, e.len, { kind: 'toEnd', geo: e.geo });
      for (const ed of this.nodes[u].adj) relax(u, ed.to, ed.len, ed);
    }
    if (!Number.isFinite(dist[E])) {
      push(fx, fz);
      push(T.x, T.z);
      return this.setRoute(out);
    }
    // Pfad zurückverfolgen
    const chain = [];
    for (let v = E; v !== -1 && v !== S; v = prev[v]) chain.push([prev[v], v, via[v]]);
    chain.reverse();
    if (A.d > 3) push(fx, fz);
    push(A.x, A.z);
    const roadPts = (ri, from, to) => {
      const r = this.roads[ri];
      const st = to >= from ? 1 : -1;
      for (let i = from; i !== to + st; i += st) push(r.x[i], r.z[i]);
    };
    for (const [, v, ed] of chain) {
      if (ed.kind === 'same') {
        const g = A.ends[0][2];
        if (g) {
          const from = g.from;
          const to = B.ends[0][2].from;
          roadPts(g.ri, from, to);
        }
        push(B.x, B.z);
      } else if (ed.kind === 'startEnd') {
        if (ed.geo) roadPts(ed.geo.ri, ed.geo.from, ed.geo.to);
        push(this.nodes[v].x, this.nodes[v].z);
      } else if (ed.kind === 'toEnd') {
        if (ed.geo) roadPts(ed.geo.ri, ed.geo.to, ed.geo.from);
        push(B.x, B.z);
      } else if (ed.geo) {
        const g = ed.geo;
        roadPts(g.ri, ed.fwd ? g.i0 : g.i1, ed.fwd ? g.i1 : g.i0);
      } else push(this.nodes[v].x, this.nodes[v].z);
    }
    if (B.d > 3) push(T.x, T.z);
    return this.setRoute(out);
  }

  setRoute(flat) {
    const pts = simplify(flat, 0.9);
    const n = pts.length / 2;
    const cum = new Float32Array(n);
    for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + Math.hypot(pts[i * 2] - pts[i * 2 - 2], pts[i * 2 + 1] - pts[i * 2 - 1]);
    this.route = { pts, cum, n, len: cum[n - 1] || 0 };
    this.seg = 0;
    this.px = pts[0];
    this.pz = pts[1];
    this.remaining = this.route.len;
    this.offT = 0;
    this.version++;
    return this.route;
  }

  /** Pro Bild: Fortschritt, Ankunft, neu berechnen, wenn man von der Route abkommt. */
  update(dt, x, z, inCar) {
    const T = this.target;
    if (!T) return;
    if (Math.hypot(T.x - x, T.z - z) < (inCar ? ARRIVE_CAR : ARRIVE_FOOT)) {
      const name = T.name;
      this.clear();
      this.onArrive?.(name);
      return;
    }
    this.rerouteT -= dt;
    if (!this.route) {
      this.computeRoute(x, z);
      return;
    }
    // nächster Punkt auf der Route (nur um die aktuelle Stelle herum suchen)
    const R = this.route;
    const P = R.pts;
    let bd = Infinity;
    let bs = this.seg;
    let bt = 0;
    const s0 = Math.max(0, this.seg - 3);
    const s1 = Math.min(R.n - 2, this.seg + 60);
    for (let s = s0; s <= s1; s++) {
      const ax = P[s * 2];
      const az = P[s * 2 + 1];
      const vx = P[s * 2 + 2] - ax;
      const vz = P[s * 2 + 3] - az;
      const l2 = vx * vx + vz * vz || 1e-9;
      const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / l2));
      const d = Math.hypot(ax + vx * t - x, az + vz * t - z);
      if (d < bd - 0.01) { bd = d; bs = s; bt = t; }
    }
    if (R.n < 2) bd = 0;
    else {
      this.seg = bs;
      this.px = P[bs * 2] + (P[bs * 2 + 2] - P[bs * 2]) * bt;
      this.pz = P[bs * 2 + 1] + (P[bs * 2 + 3] - P[bs * 2 + 1]) * bt;
      this.remaining = R.len - (R.cum[bs] + (R.cum[bs + 1] - R.cum[bs]) * bt) + Math.min(bd, 50);
    }
    // abgekommen: neu berechnen (gedrosselt)
    this.offT = bd > OFF_ROUTE ? this.offT + dt : 0;
    if (this.offT > 0.8 && this.rerouteT <= 0) {
      this.rerouteT = 1.5;
      this.computeRoute(x, z);
    }
  }

  /** Restliche Route als Linienzug ab der aktuellen Stelle (Weltkoordinaten). */
  tracePath(g) {
    const R = this.route;
    if (!R || R.n < 2) return false;
    g.moveTo(this.px, this.pz);
    for (let i = this.seg + 1; i < R.n; i++) g.lineTo(R.pts[i * 2], R.pts[i * 2 + 1]);
    return true;
  }
}

/** Linienzug vereinfachen (Douglas-Peucker, Toleranz tol m) – weniger Punkte zum Zeichnen. */
function simplify(flat, tol) {
  const n = flat.length / 2;
  if (n <= 2) return Float32Array.from(flat);
  const keep = new Uint8Array(n);
  keep[0] = keep[n - 1] = 1;
  const stack = [[0, n - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    const ax = flat[a * 2];
    const az = flat[a * 2 + 1];
    const vx = flat[b * 2] - ax;
    const vz = flat[b * 2 + 1] - az;
    const l = Math.hypot(vx, vz) || 1e-9;
    let md = -1;
    let mi = -1;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs((flat[i * 2] - ax) * vz - (flat[i * 2 + 1] - az) * vx) / l;
      if (d > md) { md = d; mi = i; }
    }
    if (md > tol) {
      keep[mi] = 1;
      stack.push([a, mi], [mi, b]);
    }
  }
  const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(flat[i * 2], flat[i * 2 + 1]);
  return Float32Array.from(out);
}

/** Wegpunkt-Symbol (Fähnchen im violetten Kreis). */
export function drawWaypoint(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = ROUTE_COLOR;
  g.fill();
  g.lineWidth = Math.max(1.5, r * 0.22);
  g.strokeStyle = 'rgba(255,255,255,0.95)';
  g.stroke();
  // Fähnchen
  const s = r * 0.5;
  g.beginPath();
  g.moveTo(x - s * 0.55, y + s * 1.05);
  g.lineTo(x - s * 0.55, y - s * 1.05);
  g.lineTo(x + s * 0.95, y - s * 0.55);
  g.lineTo(x - s * 0.55, y - s * 0.05);
  g.closePath();
  g.fillStyle = '#fff';
  g.fill();
  g.lineWidth = Math.max(1, r * 0.14);
  g.strokeStyle = '#fff';
  g.beginPath();
  g.moveTo(x - s * 0.55, y + s * 1.05);
  g.lineTo(x - s * 0.55, y - s * 1.05);
  g.stroke();
}

/** Entfernung lesbar: „850 m“, „1,4 km“. */
export function fmtDist(m) {
  if (m < 950) return `${Math.max(10, Math.round(m / 10) * 10)} m`;
  return `${(m / 1000).toFixed(1).replace('.', ',')} km`;
}
