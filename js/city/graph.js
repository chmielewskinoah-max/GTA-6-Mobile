// Straßennetz der Stadt als ebener Graph: aus den gezeichneten Kurven (streets.js) werden Kreuzungen,
// Straßenstücke und die Flächen dazwischen (Häuserblöcke mit runden Bordsteinecken) gerechnet.
// Ohne three.js, damit sich der Plan auch außerhalb des Spiels prüfen lässt.

const STEP = 2;          // Abstand der Stützpunkte (m)
const MERGE = 9;         // Schnittpunkte, die so nah beieinander liegen, werden eine Kreuzung

/** Weiche Kurve durch alle Punkte (Catmull-Rom, zentripetal), gleichmäßig alle STEP Meter abgetastet. */
export function curve(pts, closed = false) {
  const n = pts.length;
  const get = (i) => (closed ? pts[((i % n) + n) % n] : i < 0 ? [2 * pts[0][0] - pts[1][0], 2 * pts[0][1] - pts[1][1]] : i >= n ? [2 * pts[n - 1][0] - pts[n - 2][0], 2 * pts[n - 1][1] - pts[n - 2][1]] : pts[i]);
  const raw = [];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const p = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    const t = [0];
    for (let k = 1; k < 4; k++) t.push(t[k - 1] + Math.max(1e-3, Math.sqrt(Math.hypot(p[k][0] - p[k - 1][0], p[k][1] - p[k - 1][1]))));
    const m = Math.max(4, Math.ceil(Math.hypot(p[2][0] - p[1][0], p[2][1] - p[1][1]) / 1));
    for (let k = 0; k < m; k++) {
      const u = t[1] + ((t[2] - t[1]) * k) / m;
      const mix = (a, b, ta, tb) => [0, 1].map((q) => ((tb - u) * a[q] + (u - ta) * b[q]) / (tb - ta));
      const a1 = mix(p[0], p[1], t[0], t[1]);
      const a2 = mix(p[1], p[2], t[1], t[2]);
      const a3 = mix(p[2], p[3], t[2], t[3]);
      const b1 = mix(a1, a2, t[0], t[2]);
      const b2 = mix(a2, a3, t[1], t[3]);
      raw.push(mix(b1, b2, t[1], t[2]));
    }
  }
  raw.push(closed ? raw[0] : pts[n - 1].slice());
  return resample(raw, STEP);
}

export function lengths(P) {
  const L = [0];
  for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
  return L;
}

/** Linienzug gleichmäßig neu abtasten (Enden bleiben genau erhalten). */
export function resample(P, step) {
  const L = lengths(P);
  const total = L[L.length - 1];
  const n = Math.max(1, Math.round(total / step));
  const out = [P[0].slice()];
  let j = 0;
  for (let i = 1; i < n; i++) {
    const s = (total * i) / n;
    while (L[j + 1] < s) j++;
    const u = (s - L[j]) / (L[j + 1] - L[j] || 1);
    out.push([P[j][0] + (P[j + 1][0] - P[j][0]) * u, P[j][1] + (P[j + 1][1] - P[j][1]) * u]);
  }
  out.push(P[P.length - 1].slice());
  return out;
}

/** Schnitt der Strecken a–b und c–d: [t, u] oder null */
function cut(a, b, c, d) {
  const rx = b[0] - a[0];
  const rz = b[1] - a[1];
  const sx = d[0] - c[0];
  const sz = d[1] - c[1];
  const det = rx * sz - rz * sx;
  if (Math.abs(det) < 1e-9) return null;
  const qx = c[0] - a[0];
  const qz = c[1] - a[1];
  const t = (qx * sz - qz * sx) / det;
  const u = (qx * rz - qz * rx) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}

/**
 * lines: [{ id, P (abgetastet), closed, hw, … }] → { nodes, edges, faces }
 * node: { id, x, z, out: [Halbkante] }, edge: { id, line, a, b, P, L, len, hw }
 * Halbkante: { edge, fwd }, face: { half: [...], area (positiv = innen) }
 */
export function buildGraph(lines) {
  // ---------- Schnittpunkte ----------
  const C = 10;
  const cells = new Map();
  const key = (i, j) => i * 10007 + j;
  lines.forEach((l, li) => {
    for (let i = 0; i + 1 < l.P.length; i++) {
      const [ax, az] = l.P[i];
      const [bx, bz] = l.P[i + 1];
      for (let a = Math.floor(Math.min(ax, bx) / C); a <= Math.floor(Math.max(ax, bx) / C); a++) {
        for (let b = Math.floor(Math.min(az, bz) / C); b <= Math.floor(Math.max(az, bz) / C); b++) {
          const k = key(a, b);
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push([li, i]);
        }
      }
    }
  });
  const S = lines.map((l) => lengths(l.P));
  const cuts = lines.map(() => []); // [s, x, z]
  const seen = new Set();
  for (const list of cells.values()) {
    for (let p = 0; p < list.length; p++) {
      for (let q = p + 1; q < list.length; q++) {
        const [la, i] = list[p];
        const [lb, j] = list[q];
        if (la === lb) continue;
        const id = la < lb ? `${la},${i},${lb},${j}` : `${lb},${j},${la},${i}`;
        if (seen.has(id)) continue;
        seen.add(id);
        const A = lines[la].P;
        const B = lines[lb].P;
        const r = cut(A[i], A[i + 1], B[j], B[j + 1]);
        if (!r) continue;
        const x = A[i][0] + (A[i + 1][0] - A[i][0]) * r[0];
        const z = A[i][1] + (A[i + 1][1] - A[i][1]) * r[0];
        cuts[la].push([S[la][i] + (S[la][i + 1] - S[la][i]) * r[0], x, z]);
        cuts[lb].push([S[lb][j] + (S[lb][j + 1] - S[lb][j]) * r[1], x, z]);
      }
    }
  }
  // Enden: an die nächste Straße andocken (oder Überstand abschneiden)
  lines.forEach((l, li) => {
    if (l.closed) return;
    const total = S[li][S[li].length - 1];
    for (const end of [0, 1]) {
      const s = end ? total : 0;
      if (cuts[li].some((c) => Math.abs(c[0] - s) < 16)) continue;
      const [x, z] = end ? l.P[l.P.length - 1] : l.P[0];
      let best = null;
      lines.forEach((o, oi) => {
        if (oi === li) return;
        o.P.forEach(([ox, oz], k) => {
          const d = Math.hypot(ox - x, oz - z);
          if (d < 16 && (!best || d < best.d)) best = { d, oi, k, x: ox, z: oz };
        });
      });
      if (best) {
        cuts[li].push([s, best.x, best.z]);
        cuts[best.oi].push([S[best.oi][best.k], best.x, best.z]);
      } else cuts[li].push([s, x, z]); // freies Ende
    }
  });

  // ---------- Kreuzungen (nahe Schnittpunkte zusammenfassen) ----------
  const nodes = [];
  const nodeAt = (x, z) => {
    for (const n of nodes) if (Math.hypot(n.x - x, n.z - z) < MERGE) return n;
    const n = { id: nodes.length, x, z, out: [] };
    nodes.push(n);
    return n;
  };
  const edges = [];
  lines.forEach((l, li) => {
    const list = cuts[li].sort((a, b) => a[0] - b[0]);
    const total = S[li][S[li].length - 1];
    const marks = [];
    for (const [s, x, z] of list) {
      const n = nodeAt(x, z);
      const last = marks[marks.length - 1];
      if (last && last.n === n && s - last.s < 40) continue;
      marks.push({ s, n });
    }
    if (l.closed) {
      if (marks.length > 1 && marks[0].n === marks[marks.length - 1].n && marks[0].s + total - marks[marks.length - 1].s < 40) marks.pop();
      if (marks.length) marks.push({ s: marks[0].s + total, n: marks[0].n });
    }
    for (let k = 0; k + 1 < marks.length; k++) {
      const a = marks[k];
      const b = marks[k + 1];
      const P = [[a.n.x, a.n.z]];
      for (let i = 0; i < l.P.length * (l.closed ? 2 : 1); i++) {
        const w = i >= l.P.length ? 1 : 0;
        if (w && i === l.P.length) continue;
        const s = S[li][i % l.P.length] + w * total;
        if (s > a.s + 3 && s < b.s - 3) P.push(l.P[i % l.P.length].slice());
      }
      P.push([b.n.x, b.n.z]);
      // Versatz durch das Zusammenfassen der Kreuzung über 25 m weich verteilen
      const Q = resample(P, STEP);
      const L = lengths(Q);
      const e = { id: edges.length, line: l, a: a.n, b: b.n, P: Q, L, len: L[L.length - 1], hw: l.hw };
      edges.push(e);
      a.n.out.push({ edge: e, fwd: true });
      b.n.out.push({ edge: e, fwd: false });
    }
  });

  // ---------- Halbkanten nach Winkel sortieren, Flächen umlaufen ----------
  const at = (h, d) => {
    const P = h.edge.P;
    const k = Math.min(P.length - 1, Math.max(1, Math.round(d / STEP)));
    return h.fwd ? P[k] : P[P.length - 1 - k];
  };
  for (const n of nodes) {
    for (const h of n.out) {
      const p = at(h, 8);
      h.node = n;
      h.ang = Math.atan2(p[1] - n.z, p[0] - n.x);
    }
    n.out.sort((a, b) => a.ang - b.ang);
    n.out.forEach((h, i) => { h.k = i; });
  }
  for (const e of edges) {
    const f = e.a.out.find((h) => h.edge === e && h.fwd);
    const b = e.b.out.find((h) => h.edge === e && !h.fwd);
    f.twin = b;
    b.twin = f;
  }
  const faces = [];
  for (const n of nodes) {
    for (const h0 of n.out) {
      if (h0.face) continue;
      const half = [];
      let h = h0;
      let guard = 0;
      do {
        h.face = true;
        half.push(h);
        const t = h.twin;                   // am Ziel: nächste Kante gegen den Umlaufsinn
        const l = t.node.out;
        h = l[(t.k - 1 + l.length) % l.length];
      } while (h !== h0 && guard++ < 500);
      let area = 0;
      for (const q of half) {
        const P = q.fwd ? q.edge.P : [...q.edge.P].reverse();
        for (let i = 0; i + 1 < P.length; i++) area += P[i][0] * P[i + 1][1] - P[i + 1][0] * P[i][1];
      }
      const face = { id: faces.length, half, area: area / 2 };
      for (const q of half) q.face = face;
      faces.push(face);
    }
  }
  return { nodes, edges, faces };
}

/** Linienzug seitlich versetzen (positiv = rechts in Laufrichtung, x nach rechts / z nach unten). */
export function offset(P, d) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[Math.max(0, i - 1)];
    const b = P[Math.min(P.length - 1, i + 1)];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const l = Math.hypot(dx, dz) || 1;
    out.push([P[i][0] - (dz / l) * d, P[i][1] + (dx / l) * d]);
  }
  return out;
}

/**
 * Bordsteinkante einer Fläche: jede Straße um ihre halbe Breite (+ extra) nach innen versetzt, Ecken gerundet.
 * Gibt Punkte zurück: [x, z, edgeId, cornerNodeId | -1]
 */
export function inset(face, extra = 0, R = 6) {
  const runs = face.half.map((h) => {
    const P = h.fwd ? h.edge.P : [...h.edge.P].reverse();
    return { h, P: offset(P, h.edge.hw + extra) };
  });
  const n = runs.length;
  // Schnittpunkte benachbarter Läufe
  for (let k = 0; k < n; k++) {
    const A = runs[k];
    const B = runs[(k + 1) % n];
    const reach = 40;
    let best = null;
    const na = A.P.length;
    for (let i = na - 2; i >= Math.max(0, na - reach); i--) {
      for (let j = 0; j < Math.min(B.P.length - 1, reach); j++) {
        const r = cut(A.P[i], A.P[i + 1], B.P[j], B.P[j + 1]);
        if (r) {
          const score = na - i + j;
          if (!best || score < best.score) best = { score, i, j, t: r[0], u: r[1] };
        }
      }
    }
    if (best && A !== B) {
      A.end = { i: best.i, p: [A.P[best.i][0] + (A.P[best.i + 1][0] - A.P[best.i][0]) * best.t, A.P[best.i][1] + (A.P[best.i + 1][1] - A.P[best.i][1]) * best.t] };
      B.start = { j: best.j + 1, p: A.end.p };
    } else {
      // stumpfe oder überstumpfe Ecke: Bogen um die Kreuzung
      A.end = { i: na - 1, p: null };
      B.start = { j: 0, p: null };
      A.gap = true;
    }
  }
  const out = [];
  for (let k = 0; k < n; k++) {
    const A = runs[k];
    const B = runs[(k + 1) % n];
    const node = A.h.twin.node.id;
    let mid = A.P.slice(A.start.j, A.end.i + 1);
    if (A.start.p) mid.unshift(A.start.p);
    if (A.end.p) mid.push(A.end.p);
    if (mid.length < 2) mid = [mid[0] || A.P[0], mid[0] || A.P[0]];
    A.mid = mid;
    A.node = node;
    A.next = B;
  }
  // Ecken runden: von jedem Lauf vorne/hinten t Meter abschneiden und mit einem Bogen verbinden
  for (const A of runs) {
    const L = lengths(A.mid);
    A.len = L[L.length - 1];
  }
  for (const A of runs) {
    const tA = Math.min(R, A.len * 0.45);
    A.cutEnd = A.end.p ? tA : 0;
    A.next.cutStart = A.end.p ? Math.min(R, A.next.len * 0.45) : 0;
  }
  const trim = (P, s0, s1) => {
    const L = lengths(P);
    const total = L[L.length - 1];
    const pt = (s) => {
      let i = 0;
      while (i < P.length - 2 && L[i + 1] < s) i++;
      const u = (s - L[i]) / (L[i + 1] - L[i] || 1);
      return [P[i][0] + (P[i + 1][0] - P[i][0]) * u, P[i][1] + (P[i + 1][1] - P[i][1]) * u];
    };
    const o = [pt(s0)];
    for (let i = 0; i < P.length; i++) if (L[i] > s0 + 0.2 && L[i] < total - s1 - 0.2) o.push(P[i]);
    o.push(pt(total - s1));
    return o;
  };
  for (const A of runs) {
    const body = trim(A.mid, A.cutStart || 0, A.cutEnd || 0);
    for (const p of body) out.push([p[0], p[1], A.h.edge.id, -1]);
    if (A.end.p) {
      // Bogen (quadratische Kurve über den Eckpunkt)
      const B = A.next;
      const p0 = body[body.length - 1];
      const p2 = trim(B.mid, B.cutStart || 0, B.cutEnd || 0)[0];
      for (let q = 1; q < 6; q++) {
        const t = q / 6;
        const w = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
        out.push([p0[0] * w[0] + A.end.p[0] * w[1] + p2[0] * w[2], p0[1] * w[0] + A.end.p[1] * w[1] + p2[1] * w[2], -1, A.node]);
      }
    } else {
      // außen um die Kreuzung herum
      const nd = A.h.twin.node;
      const p0 = body[body.length - 1];
      const p2 = A.next.P[0];
      let a0 = Math.atan2(p0[1] - nd.z, p0[0] - nd.x);
      let a1 = Math.atan2(p2[1] - nd.z, p2[0] - nd.x);
      while (a1 > a0 + 1e-6) a1 -= Math.PI * 2;
      if (a0 - a1 > Math.PI * 1.7) a1 = a0; // gerade durch
      const r0 = Math.hypot(p0[0] - nd.x, p0[1] - nd.z);
      const r1 = Math.hypot(p2[0] - nd.x, p2[1] - nd.z);
      const m = Math.max(1, Math.ceil((a0 - a1) / 0.35));
      for (let q = 1; q < m; q++) {
        const a = a0 + ((a1 - a0) * q) / m;
        const r = r0 + ((r1 - r0) * q) / m;
        out.push([nd.x + Math.cos(a) * r, nd.z + Math.sin(a) * r, -1, nd.id]);
      }
    }
  }
  // doppelte Punkte entfernen
  const res = [];
  for (const p of out) {
    const l = res[res.length - 1];
    if (l && Math.hypot(l[0] - p[0], l[1] - p[1]) < 0.05) continue;
    res.push(p);
  }
  while (res.length > 1 && Math.hypot(res[0][0] - res[res.length - 1][0], res[0][1] - res[res.length - 1][1]) < 0.05) res.pop();
  return res;
}

export function polyArea(P) {
  let a = 0;
  for (let i = 0; i < P.length; i++) {
    const q = P[(i + 1) % P.length];
    a += P[i][0] * q[1] - q[0] * P[i][1];
  }
  return a / 2;
}

export function inPoly(P, x, z) {
  let r = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    if ((P[i][1] > z) !== (P[j][1] > z) && x < ((P[j][0] - P[i][0]) * (z - P[i][1])) / (P[j][1] - P[i][1]) + P[i][0]) r = !r;
  }
  return r;
}
