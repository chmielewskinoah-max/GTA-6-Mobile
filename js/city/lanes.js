// Fahrspuren der Stadt: Straßenstücke mit Mittellinie, Abbiegewegen, Kurventempo und Vorfahrt.
// Rechnet aus dem Straßennetz (graph.js) und den angeschlossenen Landstraßen das Netz für den
// Verkehr. Ohne three.js – traffic.js fährt darauf, signals.js stellt an den Kreuzungen die Ampeln auf.
//
// Straßenstück (Kante): Punkte im Abstand ds von Knoten a nach b. Richtung dir: +1 = a → b, −1 = b → a.
// Spuren zählen von der Mitte nach außen, Versatz immer nach rechts in Fahrtrichtung.

import { TYPES, bridgeAt } from './plan.js';

const LAT = 2.4;          // erlaubte Querbeschleunigung (m/s²)
const PLAN_BRAKE = 2.4;   // vorausschauendes Bremsen vor Kurven (m/s²)
const PORT = 60;          // so weit laufen die Stadtspuren auf dem Highway mit (m)
const CELL = 40;
const PRIO = { sternplatz: 5 };

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export class LaneNet {
  /** net = Straßennetz der Stadt (mit gemessenen Einmündungen), roads = Landstraßen (roads.js) */
  constructor(net, roads) {
    this.nodes = net.nodes.map((n) => ({ id: n.id, x: n.x, z: n.z, arms: [], real: false, sig: null, hold: new Set() }));
    this.edges = [];
    this.turns = new Map();
    this.ports = [];
    const done = new Set();
    for (const e of net.edges) {
      if (e.line.stub) continue;
      this.edge(e.line, e.P, this.nodes[e.a.id], this.nodes[e.b.id], e.m0, e.m1, e.old);
    }
    // Anschlüsse: Highway (Stadtspuren laufen ein Stück mit), Villenstraße (ganz)
    const ends = [];
    for (const r of roads?.list || []) ends.push([r, 0], [r, r.n - 1]);
    const stubs = net.edges.filter((e) => e.line.stub);
    const roadAt = (e) => {
      const n = e.b.out.length === 1 ? e.b : e.a;
      let best = null;
      for (const [r, i] of ends) {
        const d = Math.hypot(r.x[i] - n.x, r.z[i] - n.z);
        if (d < 26 && (!best || d < best.d)) best = { r, i, d };
      }
      return best;
    };
    for (const e of stubs) {
      if (done.has(e)) continue;
      const hit = roadAt(e);
      if (!hit) continue;
      if (hit.r.name === 'westallee') { // Ampel ja, KI-Verkehr nein
        this.edge(e.line, e.P, this.nodes[e.a.id], this.nodes[e.b.id], e.m0, e.m1, false).closed = true;
        continue;
      }
      const R = hit.r;
      const fwd = e.b.out.length === 1;
      const A = fwd ? e.a : e.b;
      const P = fwd ? e.P.map((p) => [p[0], p[1]]) : [...e.P].reverse().map((p) => [p[0], p[1]]);
      const mouth = fwd ? e.m0 : e.m1;
      const pd = hit.i === 0 ? 1 : -1;
      const push = (i) => {
        const l = P[P.length - 1];
        if ((R.x[i] - l[0]) * R.tx[i] * pd + (R.z[i] - l[1]) * R.tz[i] * pd > 1) P.push([R.x[i], R.z[i]]);
      };
      if (R.def.kind === 'highway') {
        for (let i = hit.i; Math.abs(i - hit.i) * R.ds < PORT; i += pd) push(i);
        const end = { id: this.nodes.length, x: P[P.length - 1][0], z: P[P.length - 1][1], arms: [], real: false, sig: null, hold: new Set() };
        this.nodes.push(end);
        const E = this.edge(e.line, P, this.nodes[A.id], end, mouth, 0, false);
        // Stelle auf dem Highway, die zum Ende des Stücks gehört
        const c = R.closest(end.x, end.z);
        E.port = { road: R, pdir: pd, ps: c.i * R.ds, E };
        this.ports.push(E.port);
      } else {
        for (let i = hit.i; i >= 0 && i < R.n; i += pd) push(i);
        const far = R.n - 1 - hit.i;
        const o = stubs.find((q) => q !== e && !done.has(q) && roadAt(q)?.r === R && roadAt(q).i === far);
        if (!o) continue;
        done.add(o);
        const of = o.b.out.length === 1;
        const Q = of ? [...o.P].reverse() : o.P;
        for (const p of Q) {
          const l = P[P.length - 1];
          if (Math.hypot(p[0] - l[0], p[1] - l[1]) > 1.2) P.push([p[0], p[1]]);
        }
        const E = this.edge({ ...e.line, id: R.name, name: R.def.title || '', speed: 11 }, P, this.nodes[A.id], this.nodes[(of ? o.a : o.b).id], mouth, of ? o.m0 : o.m1, false);
        E.road = R;
      }
      done.add(e);
    }
    this.finish();
    this.index();
  }

  edge(line, P, a, b, m0, m1, old) {
    // gleichmäßige Stützpunkte
    const L = [0];
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    const len = L[L.length - 1];
    const n = Math.max(3, Math.round(len / 2) + 1);
    const ds = len / (n - 1);
    const x = new Float32Array(n);
    const z = new Float32Array(n);
    for (let k = 0, i = 0; k < n; k++) {
      const s = Math.min(len, k * ds);
      while (i < P.length - 2 && L[i + 1] < s) i++;
      const t = (s - L[i]) / (L[i + 1] - L[i] || 1);
      x[k] = P[i][0] + (P[i + 1][0] - P[i][0]) * t;
      z[k] = P[i][1] + (P[i + 1][1] - P[i][1]) * t;
    }
    const tx = new Float32Array(n);
    const tz = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const p = Math.max(0, k - 2);
      const q = Math.min(n - 1, k + 2);
      const l = Math.hypot(x[q] - x[p], z[q] - z[p]) || 1;
      tx[k] = (x[q] - x[p]) / l;
      tz[k] = (z[q] - z[p]) / l;
    }
    const T = TYPES[line.type];
    const oneway = line.id === 'sternplatz' ? -1 : 0; // Kreisverkehr: gegen den Uhrzeigersinn
    const E = {
      id: this.edges.length, line, type: line.type, a, b, n, ds, len, x, z, tx, tz, m0, m1, old: !!old,
      x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z),
      hw: line.hw, lanes: T.lanes, oneway, prio: PRIO[line.id] || T.prio, speed: line.speed || T.speed, port: null, road: null,
    };
    // Tempo in Kurven
    const v = new Float32Array(n);
    for (let k = 0; k < n; k++) {
      const p = Math.max(0, k - 3);
      const q = Math.min(n - 1, k + 3);
      const c = Math.abs(wrap(Math.atan2(tx[q], tz[q]) - Math.atan2(tx[p], tz[p]))) / Math.max(1, (q - p) * ds);
      v[k] = Math.min(E.speed, Math.sqrt(LAT / Math.max(c, 1e-4)));
    }
    E.vF = Float32Array.from(v);
    E.vB = Float32Array.from(v);
    const dv = 2 * PLAN_BRAKE * ds;
    for (let k = n - 2; k >= 0; k--) E.vF[k] = Math.min(E.vF[k], Math.sqrt(E.vF[k + 1] ** 2 + dv));
    for (let k = 1; k < n; k++) E.vB[k] = Math.min(E.vB[k], Math.sqrt(E.vB[k - 1] ** 2 + dv));
    this.edges.push(E);
    const arm = (node, fwd, mouth) => {
      const k = fwd ? Math.min(n - 1, Math.round((mouth + 4) / ds)) : Math.max(0, n - 1 - Math.round((mouth + 4) / ds));
      const s = fwd ? 1 : -1;
      const h = { e: E, fwd, node, mouth, dx: tx[k] * s, dz: tz[k] * s, prio: E.prio, group: 0, stop: 0 };
      h.ang = Math.atan2(h.dz, h.dx);
      node.arms.push(h);
      return h;
    };
    E.armA = arm(a, true, m0);
    E.armB = arm(b, false, m1);
    return E;
  }

  /** Haltelinien, echte Kreuzungen, Ampelgruppen */
  finish() {
    for (const n of this.nodes) {
      n.real = n.arms.length > 2;
      if (!n.real) continue;
      for (const h of n.arms) {
        const e = h.e;
        // mit Zebrastreifen liegt die Haltelinie 4 m hinter der Einmündung
        h.stop = h.mouth + (e.type === 'gasse' || (e.len < 36 && !e.port) || e.line.id === 'sternplatz' || e.line.stub ? 0.7 : 4.1);
        h.stop = Math.min(h.stop, e.len * 0.45);
      }
      // Ampel: mindestens drei größere Straßen, davon eine Allee – oder vier normale Straßen
      const big = n.arms.filter((h) => h.e.type !== 'gasse' && !h.e.road);
      const ring = n.arms.some((h) => h.e.line.id === 'sternplatz');
      const allee = n.arms.filter((h) => h.e.type === 'allee').length;
      n.signal = !ring && ((big.length >= 3 && allee > 0) || big.length >= 4);
      if (!n.signal) continue;
      // Arme, die sich gegenüberliegen, haben zusammen Grün
      const left = [...n.arms];
      let g = 0;
      const pairs = [];
      for (let i = 0; i < left.length; i++) for (let j = i + 1; j < left.length; j++) {
        const d = Math.abs(wrap(left[i].ang - left[j].ang));
        if (d > 2.3) pairs.push([Math.PI - d + (left[i].e.line === left[j].e.line ? -0.6 : 0), left[i], left[j]]);
      }
      pairs.sort((p, q) => p[0] - q[0]);
      const used = new Set();
      for (const [, p, q] of pairs) {
        if (used.has(p) || used.has(q)) continue;
        used.add(p); used.add(q);
        p.group = q.group = g;
        p.pair = q; q.pair = p;
        g++;
      }
      for (const h of left) if (!used.has(h)) h.group = g++;
      n.groups = g;
    }
  }

  /** Raster für die Suche nach Straßenpunkten */
  index() {
    this.cells = new Map();
    for (const e of this.edges) {
      if (e.closed) continue;
      for (let i = 0; i < e.n; i += 2) {
        const k = Math.floor(e.x[i] / CELL) * 4096 + Math.floor(e.z[i] / CELL);
        let l = this.cells.get(k);
        if (!l) this.cells.set(k, (l = []));
        l.push(e.id, i);
      }
    }
  }

  /** Zufälliger Straßenpunkt im Umkreis: { e, s } oder null */
  pick(x, z, rMax, rand) {
    const a = rand() * Math.PI * 2;
    const r = rMax * Math.sqrt(rand());
    const l = this.cells.get(Math.floor((x + Math.cos(a) * r) / CELL) * 4096 + Math.floor((z + Math.sin(a) * r) / CELL));
    if (!l) return null;
    const k = Math.floor(rand() * (l.length / 2)) * 2;
    const e = this.edges[l[k]];
    return { e, s: l[k + 1] * e.ds };
  }

  /** Parkstreifen am Straßenrand: fn(e, s, side, p) je Platz (p = Lage mit Fahrtrichtung), Abstand step */
  kerb(step, gap, fn, ok = null) {
    const p = {};
    for (const e of this.edges) {
      const park = e.line.park;
      if (!park || e.line.stub || e.road || e.closed || e.line.id === 'sternplatz' || (ok && !ok(e))) continue;
      for (const side of [1, -1]) {
        for (let s = e.m0 + gap; s < e.len - e.m1 - gap; s += step) {
          this.at(e, s, side, park, p);
          if (!bridgeAt(p.x, p.z, 7)) fn(e, s, side, p);
        }
      }
    }
  }

  /** Nächster Punkt einer Fahrbahnmitte (bis max m): { e, s, x, z, d } oder null */
  near(x, z, max = 60, ok = null) {
    let best = null;
    const q = Math.ceil(max / CELL);
    const ci = Math.floor(x / CELL);
    const cj = Math.floor(z / CELL);
    for (let i = -q; i <= q; i++) for (let j = -q; j <= q; j++) {
      const l = this.cells.get((ci + i) * 4096 + cj + j);
      if (!l) continue;
      for (let k = 0; k < l.length; k += 2) {
        const e = this.edges[l[k]];
        const m = l[k + 1];
        const d = Math.hypot(e.x[m] - x, e.z[m] - z);
        if (d < max && (!best || d < best.d) && (!ok || ok(e, m * e.ds))) best = { e, s: m * e.ds, x: e.x[m], z: e.z[m], d };
      }
    }
    return best;
  }

  /** Punkt auf der Fahrbahn: Bogenlänge s, Versatz off nach rechts in Fahrtrichtung dir */
  at(e, s, dir, off, out = {}) {
    const f = Math.max(0, Math.min(e.n - 1.0001, s / e.ds));
    const i = Math.floor(f);
    const u = f - i;
    let tx = e.tx[i] + (e.tx[i + 1] - e.tx[i]) * u;
    let tz = e.tz[i] + (e.tz[i + 1] - e.tz[i]) * u;
    const l = (Math.hypot(tx, tz) || 1) * dir;
    tx /= l;
    tz /= l;
    out.x = e.x[i] + (e.x[i + 1] - e.x[i]) * u - tz * off;
    out.z = e.z[i] + (e.z[i + 1] - e.z[i]) * u + tx * off;
    out.tx = tx;
    out.tz = tz;
    return out;
  }

  limit(e, s, dir) {
    const i = Math.max(0, Math.min(e.n - 1, Math.round(s / e.ds)));
    return (dir > 0 ? e.vF : e.vB)[i];
  }

  /** Kreuzung am Ende des Stücks in Fahrtrichtung (als Arm) */
  ahead(e, dir) { return dir > 0 ? e.armB : e.armA; }

  /** Abstand bis zur Knotenmitte */
  toNode(e, s, dir) { return dir > 0 ? e.len - s : s; }

  /** Mögliche Weiterfahrten: [{ arm, ang (>0 = rechts), w }] */
  options(arm) {
    if (arm.opts) return arm.opts;
    const h0 = Math.atan2(-arm.dz, -arm.dx);
    const list = [];
    for (const o of arm.node.arms) {
      if (o === arm || o.e.closed) continue;
      if (o.e.oneway && o.e.oneway !== (o.fwd ? 1 : -1)) continue;
      const ang = wrap(o.ang - h0);       // z zeigt nach Süden: positiv = nach rechts
      const straight = Math.abs(ang) < 0.55;
      let w = (straight ? 1.3 : 0.55) * [0, 0.28, 0.8, 1.3, 1, 1][o.prio];
      if (o.e.line.stub) w = 0.5;
      if (o.e.road && !o.e.port) w = 0.45;
      if (arm.e.oneway && o.e.oneway) w = 0.75; // im Kreisverkehr bleiben oder ausfahren
      if (Math.abs(ang) > 2.45) w *= 0.15;      // sehr spitz: selten
      list.push({ arm: o, ang, w, kind: straight ? 0 : ang > 0 ? 1 : -1 });
    }
    return (arm.opts = list);
  }

  choose(arm, rand) {
    const l = this.options(arm);
    if (!l.length) return null;
    let t = 0;
    for (const o of l) t += o.w;
    let r = rand() * t;
    for (const o of l) { r -= o.w; if (r <= 0) return o; }
    return l[l.length - 1];
  }

  /** Abbiegeweg von Arm a (Spur la) nach Arm b (Spur lb): { n, x, z, s, len, v } */
  turn(a, la, b, lb) {
    const key = ((a.e.id * 2 + (a.fwd ? 1 : 0)) * 4096 + b.e.id * 2 + (b.fwd ? 1 : 0)) * 16 + la * 4 + lb;
    let T = this.turns.get(key);
    if (T) return T;
    // Einfahrt: auf a zum Knoten hin (dir = fwd ? −1 : 1), Ausfahrt vom Knoten weg
    const da = a.fwd ? -1 : 1;
    const db = b.fwd ? 1 : -1;
    const cutA = Math.min(a.mouth, a.e.len * 0.49);
    const cutB = Math.min(b.mouth, b.e.len * 0.49);
    const p = this.at(a.e, a.fwd ? cutA : a.e.len - cutA, da, a.e.lanes[la]);
    const q = this.at(b.e, b.fwd ? cutB : b.e.len - cutB, db, b.e.lanes[lb]);
    const D = Math.hypot(q.x - p.x, q.z - p.z);
    const bend = Math.abs(wrap(Math.atan2(q.tz, q.tx) - Math.atan2(p.tz, p.tx)));
    // Hebel der Kurve: so, dass ein Viertelkreis rund wird
    const k = D * (bend < 0.1 ? 0.333 : Math.min(0.6, (4 / 3) * Math.tan(bend / 4) / (2 * Math.sin(bend / 2))));
    const N = 14;
    T = { a, b, la, lb, n: N + 1, x: new Float32Array(N + 1), z: new Float32Array(N + 1), s: new Float32Array(N + 1), len: 0, v: 20, cutA, cutB };
    const x1 = p.x + p.tx * k; const z1 = p.z + p.tz * k;
    const x2 = q.x - q.tx * k; const z2 = q.z - q.tz * k;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const m = 1 - t;
      T.x[i] = m * m * m * p.x + 3 * m * m * t * x1 + 3 * m * t * t * x2 + t * t * t * q.x;
      T.z[i] = m * m * m * p.z + 3 * m * m * t * z1 + 3 * m * t * t * z2 + t * t * t * q.z;
      if (i) T.s[i] = T.s[i - 1] + Math.hypot(T.x[i] - T.x[i - 1], T.z[i] - T.z[i - 1]);
    }
    T.len = Math.max(0.5, T.s[N]);
    let c = 0;
    for (let i = 1; i < N; i++) {
      const h0 = Math.atan2(T.z[i] - T.z[i - 1], T.x[i] - T.x[i - 1]);
      const h1 = Math.atan2(T.z[i + 1] - T.z[i], T.x[i + 1] - T.x[i]);
      c = Math.max(c, Math.abs(wrap(h1 - h0)) / Math.max(0.2, (T.s[i + 1] - T.s[i - 1]) / 2));
    }
    T.v = Math.max(3.4, Math.min(12, Math.sqrt(2.9 / Math.max(c, 1e-3))));
    T.p = p;
    T.q = q;
    this.turns.set(key, T);
    return T;
  }

  /** Punkt auf dem Abbiegeweg */
  onTurn(T, s, out = {}) {
    let i = 0;
    while (i < T.n - 2 && T.s[i + 1] < s) i++;
    const u = Math.max(0, Math.min(1, (s - T.s[i]) / (T.s[i + 1] - T.s[i] || 1)));
    out.x = T.x[i] + (T.x[i + 1] - T.x[i]) * u;
    out.z = T.z[i] + (T.z[i + 1] - T.z[i]) * u;
    // Richtung weich zwischen den Abschnitten
    const dir = (j) => {
      if (j <= 0) return [T.p.tx, T.p.tz];
      if (j >= T.n - 1) return [T.q.tx, T.q.tz];
      const dx = T.x[j + 1] - T.x[j - 1];
      const dz = T.z[j + 1] - T.z[j - 1];
      const l = Math.hypot(dx, dz) || 1;
      return [dx / l, dz / l];
    };
    const a = dir(i);
    const b = dir(i + 1);
    out.tx = a[0] + (b[0] - a[0]) * u;
    out.tz = a[1] + (b[1] - a[1]) * u;
    return out;
  }
}
