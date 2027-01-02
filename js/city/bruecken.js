import { LINES, CURB, RIVER_HW, riverDist, bridgeWalk } from './plan.js';
import { offset, resample } from './graph.js';
import { railCollider } from './ground.js';

// Brüstungen der Flussbrücken: Mauer oder Stahlgeländer genau von Ufer zu Ufer, an jedem Ende ein Pfeiler.
// Die Geländer am Kai (buildRiver) stoßen an dieselben Pfeiler – bruestungAb sagt, wo sie aufhören müssen.

export const GELAENDER = 0.2475;    // so weit hinter der Wasserkante steht das Kaigeländer
const INNEN = 0.175;                // Mitte der Brüstung bis Außenkante der Brücke
const PFEILER = 0.31;               // halbe Breite

/** Linien, die den Fluss queren: { line, idx: Stützpunkte über dem Wasser, P: mit je 12 m Zugabe, W: halbe Breite mit Gehweg } */
let liste = null;
export function flussBruecken() {
  if (liste) return liste;
  liste = [];
  for (const line of LINES) {
    let run = [];
    const flush = () => {
      if (run.length > 4) {
        let a = run[0]; let b = run[run.length - 1]; const l = line.P; const weit = (i, k) => Math.hypot(l[i][0] - l[k][0], l[i][1] - l[k][1]);
        for (let s = 0; a > 0 && s < 12; a--) s += weit(a, a - 1);
        for (let s = 0; b < l.length - 1 && s < 12; b++) s += weit(b, b + 1);
        liste.push({ line, idx: run, P: l.slice(a, b + 1), W: line.hw + bridgeWalk(line) });
      }
      run = [];
    };
    for (let i = 0; i < line.P.length; i++) {
      const [x, z] = line.P[i];
      if (z > -106 && riverDist(x, z) < RIVER_HW + 4) run.push(i);
      else flush();
    }
    flush();
  }
  return liste;
}

/** Abstand von (x, z) zur Mitte der nächsten Brückenbrüstung: kleiner als 0 = zwischen den Brüstungen */
export function bruestungAb(x, z) {
  let best = Infinity;
  for (const { P, W } of flussBruecken()) for (let i = 0; i + 1 < P.length; i++) {
    const ax = P[i][0]; const az = P[i][1]; const bx = P[i + 1][0] - ax; const bz = P[i + 1][1] - az;
    const t = Math.max(0, Math.min(1, ((x - ax) * bx + (z - az) * bz) / (bx * bx + bz * bz || 1)));
    const d = Math.hypot(ax + bx * t - x, az + bz * t - z) - W + INNEN;
    if (d < best) best = d;
  }
  return best;
}

/** Viereck mit Vorderseite in Richtung n */
function seite(bag, key, a, b, c, d, n, uv) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; const v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
  const k = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2];
  if (k >= 0) bag.quad(key, a, b, c, d, uv); else bag.quad(key, d, c, b, a, uv && [uv[6], uv[7], uv[4], uv[5], uv[2], uv[3], uv[0], uv[1]]);
}

/** Quader entlang (ux, uz) */
export function quader(bag, key, x, z, ux, uz, hl, hw, y0, y1, { oben = key, unten = false } = {}) {
  const e = (a, b, y) => [x + ux * a - uz * b, y, z + uz * a + ux * b];
  for (const s of [-1, 1]) {
    seite(bag, key, e(-hl, s * hw, y0), e(hl, s * hw, y0), e(hl, s * hw, y1), e(-hl, s * hw, y1), [-uz * s, 0, ux * s], [0, y0 / 3, (2 * hl) / 3, y0 / 3, (2 * hl) / 3, y1 / 3, 0, y1 / 3]);
    seite(bag, key, e(s * hl, -hw, y0), e(s * hl, hw, y0), e(s * hl, hw, y1), e(s * hl, -hw, y1), [ux * s, 0, uz * s], [0, y0 / 3, (2 * hw) / 3, y0 / 3, (2 * hw) / 3, y1 / 3, 0, y1 / 3]);
  }
  seite(bag, oben, e(-hl, -hw, y1), e(hl, -hw, y1), e(hl, hw, y1), e(-hl, hw, y1), [0, 1, 0]);
  if (unten) seite(bag, oben, e(-hl, -hw, y0), e(hl, -hw, y0), e(hl, hw, y0), e(-hl, hw, y0), [0, -1, 0]);
}

/** Pfeiler mit Abdeckplatte */
export function pfeiler(bag, colliders, [x, z], [ux, uz], y, h = 1.28, r = PFEILER) {
  quader(bag, 'cQuay', x, z, ux, uz, r, r, y - 0.7, y + h);
  quader(bag, 'cCurb', x, z, ux, uz, r + 0.06, r + 0.06, y + h, y + h + 0.12, { unten: true });
  colliders.push({ minX: x - r * 1.42, maxX: x + r * 1.42, minZ: z - r * 1.42, maxZ: z + r * 1.42, minY: y - 0.7, maxY: y + h + 0.12, obb: true, cx: x, cz: z, ux, uz, hl: r, hw: r, cam: false });
}

/** Geländerstück zwischen zwei Punkten [x, z] auf Höhe ya, yb – mit Kollision */
export function gelaenderStueck(bag, colliders, a, b, ya, yb, h = 1.05) {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.05) return;
  bag.quad('cRail', [a[0], ya, a[1]], [b[0], yb, b[1]], [b[0], yb + h, b[1]], [a[0], ya + h, a[1]], [0, 0, l / 2, 0, l / 2, 1, 0, 1]);
  railCollider(colliders, a, b, ya, yb, h + 0.1);
}

/** Beide Brüstungen einer Brücke, von Kaigeländer zu Kaigeländer */
export function baueBruestungen(bag, colliders, b) {
  const H = bag.H; const stahl = b.line.type === 'allee'; const h = stahl ? 1.1 : 1.0;
  const P = resample(b.P, 1); const lim = RIVER_HW + GELAENDER;
  const enden = [];
  for (const s of [1, -1]) {
    const R = offset(P, s * (b.W - INNEN));
    let m = 0; R.forEach((p, i) => { if (riverDist(p[0], p[1]) < riverDist(R[m][0], R[m][1])) m = i; });
    if (riverDist(R[m][0], R[m][1]) > lim) continue;
    const ende = (dir) => {
      let i = m; while (i + dir >= 0 && i + dir < R.length && riverDist(R[i + dir][0], R[i + dir][1]) < lim) i += dir;
      const q = R[i + dir]; if (!q) return { i, p: R[i] };
      let a = 0; let c = 1; for (let n = 0; n < 12; n++) { const t = (a + c) / 2; if (riverDist(R[i][0] + (q[0] - R[i][0]) * t, R[i][1] + (q[1] - R[i][1]) * t) < lim) a = t; else c = t; }
      return { i, p: [R[i][0] + (q[0] - R[i][0]) * a, R[i][1] + (q[1] - R[i][1]) * a] };
    };
    const e0 = ende(-1); const e1 = ende(1);
    const L = [e0.p, ...R.slice(e0.i, e1.i + 1).filter((p) => Math.hypot(p[0] - e0.p[0], p[1] - e0.p[1]) > 0.35 && Math.hypot(p[0] - e1.p[0], p[1] - e1.p[1]) > 0.35), e1.p];
    const y = L.map((p) => H(p[0], p[1]) + CURB);
    const I = offset(L, -s * INNEN); const O = offset(L, s * (INNEN + 0.012)); // knapp vor der Kante des Gehwegs
    let u = 0;
    for (let i = 0; i + 1 < L.length; i++) {
      const l = Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]); const v = u + l;
      const at = (Q, k, dy) => [Q[k][0], y[k] + dy, Q[k][1]];
      if (stahl) bag.quad('cRail', at(L, i, 0), at(L, i + 1, 0), at(L, i + 1, h), at(L, i, h), [u / 2, 0, v / 2, 0, v / 2, 1, u / 2, 1]);
      else {
        const uv = [u / 6, 0, v / 6, 0, v / 6, h / 6, u / 6, h / 6];
        bag.quad('cQuay', at(I, i, -0.03), at(I, i + 1, -0.03), at(I, i + 1, h), at(I, i, h), uv);
        bag.quad('cQuay', at(O, i, -0.03), at(O, i + 1, -0.03), at(O, i + 1, h), at(O, i, h), uv);
        seite(bag, 'cCurb', at(I, i, h), at(I, i + 1, h), at(O, i + 1, h), at(O, i, h), [0, 1, 0]);
      }
      u = v;
    }
    // Kollision in höchstens 7 m langen Stücken (folgt Bogen und Steigung)
    const n = Math.max(1, Math.round(u / 7)); const k = (j) => Math.round((j / n) * (L.length - 1));
    for (let j = 0; j < n; j++) railCollider(colliders, L[k(j)], L[k(j + 1)], y[k(j)], y[k(j + 1)], h + 0.1, { hw: stahl ? 0.12 : INNEN });
    for (const [p, q, yy] of [[L[0], L[1], y[0]], [L[L.length - 1], L[L.length - 2], y[y.length - 1]]]) {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]); pfeiler(bag, colliders, p, [(q[0] - p[0]) / l, (q[1] - p[1]) / l], yy); enden.push({ p, y: yy, s });
    }
  }
  return enden;
}
