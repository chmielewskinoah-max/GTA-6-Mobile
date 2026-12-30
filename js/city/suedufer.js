import { polyCollider } from '../polybox.js';
import { rgb } from './builder.js';
import { drape } from './ground.js';
import { FARBE } from './hafenteile.js';
import { HL } from './hafentex.js';
import { aufDreiecken, kaiGrund } from './hafenplan.js';
import { CURB } from './plan.js';
import { SLABS } from './streets.js';

// Ränder des Hafens zum Land: Südufer mit abbröckelndem Asphalt, großen Steinen, Dünengras, Dünenzaun und
// Strandgut (die Dünen selbst formt plan.js, die Farben des Bodens world.js, den Strandweg roads.js),
// dazu Bäume und Büsche an der Wiese und ein Grünstreifen an der Hafenstraße.

const S = SLABS[0].land;
const X0 = 516; const X1 = 604;       // Südkante von West nach Ost
const WEG = 550.5;                    // hier geht der Strandweg ab

/** verbeultes Zwanzigeck für Steine und Büsche */
const PH = (1 + Math.sqrt(5)) / 2;
const ECK = [[-1, PH, 0], [1, PH, 0], [-1, -PH, 0], [1, -PH, 0], [0, -1, PH], [0, 1, PH], [0, -1, -PH], [0, 1, -PH], [PH, 0, -1], [PH, 0, 1], [-PH, 0, -1], [-PH, 0, 1]].map((p) => p.map((v) => v / Math.hypot(1, PH)));
const FL = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];

/** Kantige Felsbrocken; y = Bodenhöhe an der Stelle */
export function steinKit(kit, T, y) {
  const { B, colliders, rnd, tone, pick } = kit;
  const FELS = ['#cfc9bc', '#b9b5ac', '#ded6c6', '#a9a69f', '#d2c6b4'].map(rgb);
  /** kantiger Brocken: verbeultes Zwanzigeck, r = halbe Größe, sy = flach; fest = Hindernis */
  return (x, z, r, { sy = 0.72, tief = 0.35, key = 'hH', fest = r > 0.55, h = y(x, z) } = {}) => {
    B.at(x, z); const c = tone(pick(FELS), rnd(0.88, 1.12)); const a = rnd(0, 6.28); const ca = Math.cos(a); const sa = Math.sin(a); const sx = rnd(0.85, 1.3); const y0 = h + r * sy * (1 - 2 * tief);
    const P = ECK.map(([px, py, pz]) => { const k = r * rnd(0.82, 1.14); const qx = px * k * sx; const qz = pz * k; return [x + qx * ca - qz * sa, y0 + py * k * sy, z + qx * sa + qz * ca]; });
    for (const [i, j, k] of FL) { if (Math.max(P[i][1], P[j][1], P[k][1]) < h - 0.6) continue; const u = 0.35 * r; T.face('beton', P[i], P[j], P[k], P[k], c, { key, uv: [0, 0, u, 0, u / 2, u, u / 2, u] }); }
    if (fest) { const w = r * 0.78; colliders.push({ minX: x - w * sx, maxX: x + w * sx, minZ: z - w, maxZ: z + w, minY: h - 2, maxY: y0 + r * sy * 0.72, cam: false }); }
  };
}

/** Büsche und Beete mit Bordstein auf der Kaifläche */
export function gruenKit(kit, T) {
  const { B, H, rnd, pick, tone, bag } = kit;
  const kai = aufDreiecken((x, z) => kaiGrund(H, x, z) + CURB);
  const LAUB = ['#5f7f42', '#6d8a48', '#527238', '#7c8f50'].map(rgb);
  const busch = (x, z, r, boden = kai(x, z) + 0.05) => {
    B.at(x, z); const c = pick(LAUB);
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + rnd(0, 1); const o = k ? r * 0.55 : 0; const q = r * (k ? 0.72 : 1); const px = x + Math.cos(a) * o; const pz = z + Math.sin(a) * o; const yy = boden + q * 0.62; const P = ECK.map(([ex, ey, ez]) => { const g = q * rnd(0.86, 1.12); return [px + ex * g, yy + ey * g * 0.8, pz + ez * g]; }); for (const [i, j, m] of FL) { const l = (P[i][1] + P[j][1] + P[m][1]) / 3; T.face('glatt', P[i], P[j], P[m], P[m], tone(c, 0.7 + 0.42 * Math.max(0, Math.min(1, (l - yy + q * 0.7) / (1.5 * q))) + rnd(-0.04, 0.04)), { uv: [0, 0, 0.1, 0, 0.1, 0.1, 0.1, 0.1] }); } }
  };
  /** Grasfläche mit Bordstein ringsum; P = Umlauf [x, z] */
  const beet = (P) => {
    const Q = P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? P.slice().reverse() : P;
    const HB = bag.H; bag.H = (x, z) => kaiGrund(H, x, z); drape(bag, 'cLawn', Q.slice().reverse(), CURB + 0.07, 5); bag.H = HB;
    for (let i = 0; i < Q.length; i++) { // Bordstein ringsum
      const p = Q[i]; const q = Q[(i + 1) % Q.length]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); B.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
      const h = (kai(p[0], p[1]) + kai(q[0], q[1])) / 2; T.block('kai', (p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (q[0] - p[0]) / l, (q[1] - p[1]) / l, l + 0.14, 0.16, h - 0.3, h + 0.13, FARBE.kante);
    }
  };
  return { busch, beet, kai };
}

/** Dünenzaun: verwitterte Latten am Draht entlang der Punkte P */
export function zaunKit(kit, T, y) {
  const { B, colliders, rnd, tone } = kit; const nah = { key: 'hDH' }; const LATTE = rgb('#a3927a');
  return (P) => {
    for (let k = 0; k + 1 < P.length; k++) {
      const [ax, az] = P[k]; const [bx, bz] = P[k + 1]; const l = Math.hypot(bx - ax, bz - az); const ux = (bx - ax) / l; const uz = (bz - az) / l; const n = Math.round(l / 0.24);
      for (let i = 0; i <= n; i++) {
        const s = (l * i) / n; const x = ax + ux * s; const z = az + uz * s; const h = y(x, z); B.at(x, z); const pf = i % 10 === 0; const kipp = rnd(-0.05, 0.05); const hh = pf ? 1.15 : rnd(0.78, 0.98);
        if (!pf && rnd(0, 1) < 0.07) continue; // hier fehlt eine Latte
        T.balken('holz', [x, h - 0.2, z], [x + ux * kipp * hh, h + hh, z + uz * kipp * hh], pf ? 0.09 : 0.045, pf ? 0.09 : 0.018, tone(LATTE, rnd(0.75, 1.1)), pf ? undefined : nah);
      }
      for (const o of [0.28, 0.68]) T.pipe('stahl', [ax, y(ax, az) + o, az], [bx, y(bx, bz) + o, bz], 0.008, 3, FARBE.eisen, nah);
      const m = [(ax + bx) / 2, (az + bz) / 2]; const h = y(m[0], m[1]);
      colliders.push(polyCollider([[ax - uz * 0.08, az + ux * 0.08], [bx - uz * 0.08, bz + ux * 0.08], [bx + uz * 0.08, bz - ux * 0.08], [ax + uz * 0.08, az - ux * 0.08]], h - 1, h + 0.8, { cam: false }));
    }
  };
}

export function buildShore(kit, T, Y) {
  const { B, H, rnd, pick, tone, colliders, live, out, bag } = kit;
  const y = aufDreiecken(H);                                     // Gelände, wie es gezeichnet wird
  const kai = aufDreiecken((x, z) => kaiGrund(H, x, z) + CURB);   // Kaifläche
  const nah = { key: 'hDH' };
  const { busch, beet } = gruenKit(kit, T);
  const TEER = [0.112, 0.11, 0.106]; // Asphalt

  // ---------------------------------------------------------- Asphaltkante: läuft ausgefranst in den Kies aus
  const rand = (ax, az, bx, bz, nx, nz, frei) => {
    const l = Math.hypot(bx - ax, bz - az); const n = Math.round(l / 1.5); const ux = (bx - ax) / l; const uz = (bz - az) / l;
    const P = []; for (let i = 0; i <= n; i++) { const s = (l * i) / n; const w = frei(s) ? 0.5 : 0.35 + rnd(0, 1.1) + 0.7 * Math.max(0, Math.sin(s * 0.33 + 1)); P.push([ax + ux * s, az + uz * s, w]); }
    for (let i = 0; i < n; i++) {
      const [px, pz, pw] = P[i]; const [qx, qz, qw] = P[i + 1]; B.at((px + qx) / 2, (pz + qz) / 2);
      const o = (x, z, w) => [x + nx * w, z + nz * w];
      const a = o(px, pz, pw); const b = o(qx, qz, qw); const c = tone(TEER, rnd(0.85, 1.15));
      const ya = Math.max(y(a[0], a[1]) + 0.04, kai(px, pz) - 0.16); const yb = Math.max(y(b[0], b[1]) + 0.04, kai(qx, qz) - 0.16);
      const I = [[px - nx * 0.4, kai(px, pz) + 0.012, pz - nz * 0.4], [qx - nx * 0.4, kai(qx, qz) + 0.012, qz - nz * 0.4]];
      const M = [[a[0], ya, a[1]], [b[0], yb, b[1]]];
      T.face('glatt', M[0], M[1], I[1], I[0], c);
      T.face('glatt', [a[0], ya - 0.9, a[1]], [b[0], yb - 0.9, b[1]], M[1], M[0], tone(c, 0.7));
      // lose Schollen davor
      if (!frei(l * i / n) && rnd(0, 1) < 0.5) {
        const [x, z] = o(px, pz, pw + rnd(0.3, 1.5)); const h = y(x, z); const r = rnd(0.18, 0.5); const w = rnd(0, 3); const t = rnd(-0.12, 0.12);
        const k = [0, 1, 2, 3].map((j) => { const e = w + j * 1.57 + rnd(-0.3, 0.3); return [x + Math.cos(e) * r, h + 0.08 + Math.cos(e) * t, z + Math.sin(e) * r]; });
        T.face('glatt', k[3], k[2], k[1], k[0], c, nah); for (let j = 0; j < 4; j++) { const p = k[(j + 1) % 4]; const q = k[j]; T.face('glatt', [p[0], h - 0.1, p[2]], [q[0], h - 0.1, q[2]], q, p, tone(c, 0.7), nah); }
      }
    }
  };
  rand(X0, S, X1, S, 0, 1, (s) => Math.abs(X0 + s - WEG) < 4.4);
  rand(X0, 446, X0, S, -1, 0, () => false);

  // ---------------------------------------------------------- Steine
  const stein = steinKit(kit, T, y);
  // Steinwurf an der Ostecke, wo das Land steil ins Wasser fällt
  for (let i = 0; i < 46; i++) { const x = 604.9 + rnd(0, 7.5); const z = rnd(507.5, 538); if (z < 509 && x < 606) continue; stein(x, z, rnd(0.7, 1.5) * (x > 609 ? 1.15 : 1), { tief: 0.3 }); }
  for (let i = 0; i < 30; i++) { const z = 538 + rnd(0, 26); stein(603 - (z - 538) * 0.55 + rnd(-3, 4), z, rnd(0.3, 0.95)); }
  // einzelne Findlinge entlang der Kante, damit kein Laster in die Dünen rutscht
  for (let x = 519; x < 603; x += rnd(3.6, 6.2)) if (Math.abs(x - WEG) > 5.5) stein(x, S + rnd(1.9, 3.1), rnd(0.42, 0.85), { tief: 0.25, fest: true });
  for (let i = 0; i < 70; i++) { const x = rnd(518, 602); const z = S + rnd(0.8, 13); if (Math.abs(x - WEG) > 3.6) stein(x, z, rnd(0.07, 0.24), { key: 'hDH', fest: false }); }

  // ---------------------------------------------------------- Dünengras: Büschel aus schmalen Halmen
  const GRAS = ['#a9ad6c', '#c0b87c', '#98a062', '#cfc48c'].map(rgb); const OBEN = [[0, 1, 0], [0, 1, 0], [0, 1, 0], [0, 1, 0]];
  const UV = [0, 0, 0.1, 0, 0.1, 0.1, 0, 0.1];
  const horst = (x, z, k = 1) => {
    B.at(x, z); const h = y(x, z) - 0.05; const n = 15; B.layer = HL.glatt[0];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * 6.283 + rnd(-0.3, 0.3); const r = rnd(0.02, 0.2) * k; const l = rnd(0.55, 1.05) * k; const f = rnd(0.25, 0.6) * l; const ca = Math.cos(a); const sa = Math.sin(a); const w = 0.022 * k; const c = tone(pick(GRAS), rnd(0.85, 1.15));
      const p = [x + ca * r, h, z + sa * r]; const m = [x + ca * (r + f * 0.45), h + l * 0.72, z + sa * (r + f * 0.45)]; const e = [x + ca * (r + f), h + l * 0.92, z + sa * (r + f)];
      const q = (b, s, g) => [b[0] - sa * w * s * g, b[1], b[2] + ca * w * s * g];
      // beide Seiten, beleuchtet wie der Boden
      for (const s of [1, -1]) B.smooth('hDH', [q(p, s, 1), q(p, -s, 1), q(m, -s, 0.8), q(m, s, 0.8)], OBEN, tone(c, 0.62), UV); for (const s of [1, -1]) B.smooth('hDH', [q(m, s, 0.8), q(m, -s, 0.8), e, e], OBEN, c, UV);
    }
  };
  for (let i = 0; i < 230; i++) {
    const x = rnd(530, 602); const z = S + 2.4 + rnd(0, 1) ** 1.4 * 32; if (Math.abs(x - (WEG + Math.max(0, z - 530) * 0.42)) < 4.2 || y(x, z) < -0.6) continue;
    horst(x, z, rnd(0.8, 1.35)); if (rnd(0, 1) < 0.5) horst(x + rnd(-0.8, 0.8), z + rnd(-0.8, 0.8), rnd(0.6, 1));
  }

  // ---------------------------------------------------------- Dünenzaun: verwitterte Latten am Draht, links und rechts vom Weg
  const lattenzaun = zaunKit(kit, T, y);
  lattenzaun([[546.0, 526.5], [546.4, 532.5], [549.0, 539], [552.0, 545.5], [555.6, 551.5]]);
  lattenzaun([[555.0, 526.5], [555.4, 531.5], [558.0, 537.6], [561.0, 543.6], [564.6, 549.4]]);

  // Wegweiser am Beginn des Strandwegs
  { const x = 555.6; const z = S + 2.2; B.at(x, z); const h = y(x, z); T.balken('holz', [x, h - 0.4, z], [x, h + 2.3, z], 0.12, 0.12, tone(FARBE.holz, 0.8)); T.block('holz', x, z - 0.075, 1, 0, 1.5, 0.04, h + 1.72, h + 2.12, tone(FARBE.holz, 0.95)); T.decal('strandweg', [x, h + 1.92, z - 0.1], [-1, 0, 0], [0, 1, 0], 1.42, 0.35); colliders.push({ minX: x - 0.1, maxX: x + 0.1, minZ: z - 0.1, maxZ: z + 0.1, minY: h - 1, maxY: h + 2.3, cam: false }); }

  // ---------------------------------------------------------- Strandgut: alte Tonne, Ruderboot, Treibholz, Autoreifen, Netzknäuel
  { // rostige Fahrwassertonne, liegt halb im Kies
    const x = 584.5; const z = S + 6.2; const h = y(x, z); B.at(x, z); const R = tone(FARBE.rot, 0.8);
    T.pipe('stahl', [x - 1.1, h + 0.62, z - 0.3], [x + 1.0, h + 0.78, z + 0.35], 0.85, 16, R, { ends: true }); T.pipe('stahl', [x + 1.0, h + 0.78, z + 0.35], [x + 2.5, h + 0.95, z + 0.85], 0.42, 10, R, { r1: 0.12, ends: true }); T.pipe('rost', [x - 1.6, h + 0.58, z - 0.45], [x - 1.1, h + 0.62, z - 0.3], 0.16, 8, FARBE.eisen, { ends: true });
    T.ring('rost', [x + 0.1, h + 0.7, z + 0.05], [0.95, 0.07, 0.3], 0.86, 0.05, 18, 5, FARBE.eisen, nah);
    colliders.push({ minX: x - 1.4, maxX: x + 1.6, minZ: z - 0.8, maxZ: z + 0.9, minY: h - 1, maxY: h + 1.45, cam: false });
  }
  { const x = 541.5; const z = S + 15; const h = y(x, z); live.boats.push({ kind: 'ruder', x, z, rot: 0.7, y: h + 0.12 }); colliders.push({ minX: x - 1.2, maxX: x + 1.2, minZ: z - 0.9, maxZ: z + 0.9, minY: h - 1, maxY: h + 0.6, cam: false }); }
  for (const [x, z, a, l, r] of [[569, S + 17, 0.3, 4.2, 0.17], [570.6, S + 18.1, 1.1, 2.6, 0.11], [533, S + 10.5, 2.3, 3.4, 0.14], [588, S + 21, -0.4, 3.0, 0.13]]) { B.at(x, z); const c = Math.cos(a); const s = Math.sin(a); const p = [x - c * l / 2, y(x - c * l / 2, z - s * l / 2) + r * 0.6, z - s * l / 2]; const q = [x + c * l / 2, y(x + c * l / 2, z + s * l / 2) + r * 0.9, z + s * l / 2]; T.pipe('holz', p, q, r, 7, rgb('#b3a794'), { r1: r * 0.6, ends: true }); T.pipe('holz', [x + c * 0.4, p[1] + r, z + s * 0.4], [x + c * 0.95 - s * 0.45, p[1] + r + 0.42, z + s * 0.95 + c * 0.45], r * 0.4, 5, rgb('#a89c88'), { r1: r * 0.15, key: 'hDH' }); }
  for (const [x, z, d] of [[574.5, S + 3.4, 0], [574.9, S + 3.7, 0.2], [592.5, S + 9, 0], [525.6, S + 3.2, 0]]) { B.at(x, z); T.ring('stahl', [x, y(x, z) + 0.1 + d, z], [0.08, 1, 0.05], 0.31, 0.115, 14, 7, FARBE.gummi, nah); }
  // Betonklötze und eine Kabeltrommel auf der Kiesfläche
  for (const [x, z, a] of [[563.5, S + 2.6, 0.1], [566.1, S + 2.8, -0.16], [596.4, S + 3.2, 0.5]]) { const h = y(x, z); B.at(x, z); T.block('beton', x, z, Math.cos(a), Math.sin(a), 1.8, 0.8, h - 0.3, h + 0.72, FARBE.beton); T.ring('stahl', [x, h + 0.74, z], [Math.sin(a), 0, -Math.cos(a)], 0.13, 0.018, 10, 4, FARBE.eisen, nah); colliders.push({ minX: x - 0.95, maxX: x + 0.95, minZ: z - 0.55, maxZ: z + 0.55, minY: h - 1, maxY: h + 0.72, cam: false }); }
  { const x = 529.4; const z = S - 3.4; B.at(x, z); for (const s of [-1, 1]) T.drum('holz', x, z, s < 0 ? [[0, Y + 0.0], [0.95, Y + 0.0], [0.95, Y + 0.09], [0, Y + 0.09]] : [[0, Y + 0.95], [0.95, Y + 0.95], [0.95, Y + 1.04], [0, Y + 1.04]], 18, tone(FARBE.holz, 0.8)); T.drum('stahl', x, z, [[0.6, Y + 0.09], [0.6, Y + 0.95]], 16, FARBE.schwarz); colliders.push({ minX: x - 0.8, maxX: x + 0.8, minZ: z - 0.8, maxZ: z + 0.8, minY: Y - 1, maxY: Y + 1.04, cam: false }); }

  // ---------------------------------------------------------- Bäume und Büsche zur Wiese
  for (const [x, z, s] of [[509.5, 452, 1.05], [511, 463, 0.85], [507.5, 475, 1.15], [510.5, 486.5, 0.95], [508, 499, 1.1], [511.5, 511, 0.8], [506, 523, 1.0], [517, 531, 0.75], [499, 457, 0.9], [497.5, 482, 1.0], [500, 506, 1.1]]) out.sandTrees.push([x, z, s, y(x, z) - 0.1]);
  for (let z = 449; z < 519; z += rnd(2.6, 5.4)) { const x = 512.6 + rnd(-1.6, 0.6); busch(x, z, rnd(0.55, 1.05), y(x, z)); }

  // ---------------------------------------------------------- Grünstreifen an der Hafenstraße, unterbrochen von den Zufahrten
  const west = (z) => (z < 366 ? 531 + (2 * (z - 300)) / 66 : 533 - (6 * (z - 366)) / 74);
  for (const [z0, z1] of [[302, 331], [345, 387], [402, 417]]) {
    const n = Math.ceil((z1 - z0) / 8); const L = []; const R = [];
    for (let i = 0; i <= n; i++) { const z = z0 + ((z1 - z0) * i) / n; L.push([west(z) + 1.7, z]); R.push([west(z) + 6.2, z]); }
    const Q = [...L, ...[...R].reverse()];
    beet(Q);
    for (let z = z0 + 3.5; z < z1 - 2; z += 9.5) out.sandTrees.push([west(z) + 3.9 + rnd(-0.4, 0.4), z, rnd(0.72, 0.95), kai(west(z) + 4, z) + 0.05]);
    for (let z = z0 + 1.5; z < z1 - 1; z += rnd(1.9, 3.4)) busch(west(z) + rnd(4.3, 5.2), z, rnd(0.35, 0.6), kai(west(z) + 4.7, z) + 0.05);
  }
}
