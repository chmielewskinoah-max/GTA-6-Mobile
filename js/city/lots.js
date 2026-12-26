import { polyArea } from './graph.js';

// Grundstücke: zerlegt die Fläche hinter dem Gehweg in Eck- und Reihengrundstücke, die der Straße folgen.
// Alle Vielecke laufen wie die Blöcke (polyArea > 0): die Straße liegt links der Laufrichtung.

const cross = (ax, az, bx, bz) => ax * bz - az * bx;

/** geschlossenen Zug gleichmäßig neu abtasten */
export function ring(P, step) {
  const n = P.length;
  const L = [0];
  for (let i = 0; i < n; i++) L.push(L[i] + Math.hypot(P[(i + 1) % n][0] - P[i][0], P[(i + 1) % n][1] - P[i][1]));
  const total = L[n];
  const m = Math.max(8, Math.round(total / step));
  const o = [];
  let i = 0;
  for (let k = 0; k < m; k++) {
    const s = (k / m) * total;
    while (i < n - 1 && L[i + 1] < s) i++;
    const t = (s - L[i]) / (L[i + 1] - L[i] || 1);
    const a = P[i]; const b = P[(i + 1) % n];
    o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
  }
  return o;
}

/** Punkt und Innennormale auf einer Seite bei Bogenlänge s */
export function at(side, s) {
  const { P, L } = side;
  const pt = (q) => {
    q = Math.max(0, Math.min(side.len, q));
    let i = 0;
    while (i < P.length - 2 && L[i + 1] < q) i++;
    const t = (q - L[i]) / (L[i + 1] - L[i] || 1);
    return [P[i][0] + (P[i + 1][0] - P[i][0]) * t, P[i][1] + (P[i + 1][1] - P[i][1]) * t];
  };
  const a = pt(s - 2.5); const b = pt(s + 2.5);
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
  const tx = (b[0] - a[0]) / l; const tz = (b[1] - a[1]) / l;
  return { p: pt(s), t: [tx, tz], n: [-tz, tx] };
}

/**
 * Seiten und Ecken einer Fläche: { sides: [{ P, L, len }], corners: [{ C, phi, reflex }] };
 * corners[i] liegt vor sides[i].
 */
export function sidesOf(poly) {
  const Q = ring(poly, 1);
  const n = Q.length;
  const g = (i) => Q[((i % n) + n) % n];
  const k = 4;
  const turn = Q.map((q, i) => {
    const a = g(i - k); const b = g(i + k);
    return Math.atan2(cross(q[0] - a[0], q[1] - a[1], b[0] - q[0], b[1] - q[1]), (q[0] - a[0]) * (b[0] - q[0]) + (q[1] - a[1]) * (b[1] - q[1]));
  });
  let C = [];
  for (let i = 0; i < n; i++) {
    const v = Math.abs(turn[i]);
    if (v < 0.42) continue;
    let top = true;
    for (let j = -7; j <= 7; j++) { const w = Math.abs(turn[(i + j + n) % n]); if (w > v || (w === v && j < 0)) { top = false; break; } }
    if (top) C.push(i);
  }
  if (C.length < 2) return { sides: [], corners: [] };
  const corners = C.map((i) => {
    const a0 = g(i - k - 4); const a1 = g(i - k); const b0 = g(i + k); const b1 = g(i + k + 4);
    const ux = a1[0] - a0[0]; const uz = a1[1] - a0[1]; const vx = b1[0] - b0[0]; const vz = b1[1] - b0[1];
    const det = cross(ux, uz, vx, vz);
    let P = Q[i];
    if (Math.abs(det) > 0.5) {
      const t = cross(b0[0] - a1[0], b0[1] - a1[1], vx, vz) / det;
      const p = [a1[0] + ux * t, a1[1] + uz * t];
      if (Math.hypot(p[0] - Q[i][0], p[1] - Q[i][1]) < 9) P = p;
    }
    const ang = Math.atan2(det, ux * vx + uz * vz);
    return { C: P, phi: Math.PI - ang, reflex: ang < 0, i };
  });
  const sides = corners.map((c, m) => {
    const d = corners[(m + 1) % corners.length];
    const P = [c.C];
    let e = d.i; if (e <= c.i) e += n;
    for (let i = c.i + k + 1; i <= e - k - 1; i++) P.push(g(i));
    P.push(d.C);
    const L = [0];
    for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
    return { P, L, len: L[L.length - 1] };
  });
  return { sides, corners };
}

/** Überschneiden sich zwei konvexe Vielecke (mit Spielraum m)? */
export function overlap(P, Q, m = 0.3) {
  for (const [A, B] of [[P, Q], [Q, P]]) {
    for (let i = 0; i < A.length; i++) {
      const p = A[i]; const q = A[(i + 1) % A.length];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const nx = (q[1] - p[1]) / l; const nz = -(q[0] - p[0]) / l;
      let min = Infinity;
      for (const b of B) min = Math.min(min, (b[0] - p[0]) * nx + (b[1] - p[1]) * nz);
      if (min > -m) return false;
    }
  }
  return true;
}

export function isConvex(P) {
  for (let i = 0; i < P.length; i++) {
    const a = P[i]; const b = P[(i + 1) % P.length]; const c = P[(i + 2) % P.length];
    if (cross(b[0] - a[0], b[1] - a[1], c[0] - b[0], c[1] - b[1]) < -0.02) return false;
  }
  return polyArea(P) > 0;
}

/**
 * Eckgrundstück: Vieleck, dessen Vorderkanten an beiden Straßen liegen.
 * a = Seite vor der Ecke, b = Seite danach, wa/wb = Länge an den Straßen, D = Tiefe,
 * cut = 0 (spitze Ecke), sonst Länge der Abschrägung; arc > 1 rundet sie mit so vielen Stücken.
 * Ergebnis: { P, kind: ['front' | 'eck' | 'seite' | 'hof', …] }
 */
export function cornerLot(a, c, b, wa, wb, D, cut = 0, arc = 1) {
  const A = at(a, a.len - wa);
  const B = at(b, wb);
  const P = [A.p];
  const kind = ['front'];
  if (cut > 0) {
    const e = Math.min(cut / (2 * Math.sin(c.phi / 2)), Math.min(wa, wb) * 0.7);
    const u = at(a, a.len - Math.min(e, wa - 1)); const v = at(b, Math.min(e, wb - 1));
    const p0 = u.p; const p2 = v.p;
    P.push(p0);
    for (let q = 1; q < arc; q++) {
      const t = q / arc;
      // Kreisbogen angenähert: Bézier über den Eckpunkt, etwas zur Sehne gezogen
      const w = [(1 - t) ** 2, 2 * t * (1 - t), t * t];
      P.push([p0[0] * w[0] + c.C[0] * w[1] + p2[0] * w[2], p0[1] * w[0] + c.C[1] * w[1] + p2[1] * w[2]]);
      kind.push('eck');
    }
    kind.push('eck');
    P.push(p2);
  } else P.push(c.C);
  kind.push('front');
  P.push(B.p);
  // Rückseite
  const det = cross(A.n[0], A.n[1], B.n[0], B.n[1]);
  let X = null;
  if (Math.abs(det) > 0.1) {
    const t = cross(B.p[0] - A.p[0], B.p[1] - A.p[1], B.n[0], B.n[1]) / det;
    const s = cross(B.p[0] - A.p[0], B.p[1] - A.p[1], A.n[0], A.n[1]) / det;
    if (t > 3.5 && s > 3.5 && t < D * 1.3 && s < D * 1.3) X = [A.p[0] + A.n[0] * t, A.p[1] + A.n[1] * t];
  }
  if (X) { P.push(X); kind.push('seite', 'seite'); } else {
    P.push([B.p[0] + B.n[0] * D, B.p[1] + B.n[1] * D], [A.p[0] + A.n[0] * D, A.p[1] + A.n[1] * D]);
    kind.push('seite', 'hof', 'seite');
  }
  return { P, kind };
}

/** Reihengrundstück an einer Seite zwischen s0 und s1 */
export function rowLot(side, s0, s1, D, set = 0) {
  const a = at(side, s0); const b = at(side, s1);
  const q = (u, d) => [u.p[0] + u.n[0] * d, u.p[1] + u.n[1] * d];
  return { P: [q(a, set), q(b, set), q(b, set + D), q(a, set + D)], kind: ['front', 'seite', 'hof', 'seite'] };
}
