import { BLOCKS, CURB, riverDist, lakeDist, RIVER_LINE, RIVER_HW, SEA, whatAt, AT } from './plan.js';
import { inPoly, resample, offset, curve } from './graph.js';
import { shrink, rgb } from './builder.js';
import { drape, railCollider } from './ground.js';
import { PARK_LOOP, PARK_LINKS, RIVER_PATH } from './streets.js';
import { frame, STEIN, HELL, HOLZ, GRUENSPAN, HECKE, ROT, GRAU, GOLD, DUNKEL, TAU } from './sights.js';

// Stadtpark mit See, Park am Fluss, Grünanlage und die Uferpromenaden.

export function buildParks(kit) {
  const { B, bag, colliders, rnd, pick, ground, V, prism, path, disc, hedge, bench, lamp, tree, place, dress, solid, live, ngon, tone, prop, spire, basin, high, low } = kit;
  const near = (P, x, z, r) => P.some((p) => Math.abs(p[0] - x) < r && Math.hypot(p[0] - x, p[1] - z) < r);

  // -------------------------------------------------------------- Stadtpark
  {
    const b = BLOCKS.find((q) => q.use === 'park');
    const I = shrink(b.inner, 1.5);
    const free = [];                                        // hier keine Bäume: [x, z, r]
    const ok = (x, z) => inPoly(I, x, z) && lakeDist(x, z) > 13 && riverDist(x, z) > 22;
    B.at(-80, -240);
    const loop = path(PARK_LOOP, 4.4);
    const links = PARK_LINKS.map((l) => path(l, 3.2, { dy: 0.026 }));
    dress(loop, 4.4, { step: 13, ok, trees: false });
    for (const l of links) dress(l, 3.2, { step: 14, ok, trees: false });
    const ways = [loop, ...links];

    // Holzbrücke über den Fluss (Bogen)
    {
      const a = [-26, -122.5]; const e = [41, -122.5];
      const L = e[0] - a[0]; const n = 22;
      const ya = ground([a[0] - 1, a[1]]); const ye = ground([e[0] + 1, e[1]]);
      const hAt = (x) => { const t = Math.max(0, Math.min(1, (x - a[0]) / L)); return ya + (ye - ya) * t + 2.6 * Math.sin(Math.PI * t); };
      const w = 1.9;
      for (let i = 0; i < n; i++) {
        const x0 = a[0] + (L * i) / n; const x1 = a[0] + (L * (i + 1)) / n; const y0 = hAt(x0); const y1 = hAt(x1); const z = a[1];
        const c = tone(HOLZ, i % 2 ? 1.12 : 1);
        B.quad('hP', [x0, y0, z + w], [x1, y1, z + w], [x1, y1, z - w], [x0, y0, z - w], c);
        B.quad('hP', [x0, y0 - 0.45, z - w], [x1, y1 - 0.45, z - w], [x1, y1 - 0.45, z + w], [x0, y0 - 0.45, z + w], tone(HOLZ, 0.6));
        for (const s of [-1, 1]) {
          const zz = z + s * w; const [p, q] = s > 0 ? [x0, x1] : [x1, x0]; const [yp, yq] = s > 0 ? [y0, y1] : [y1, y0];
          B.quad('hP', [p, yp - 0.45, zz], [q, yq - 0.45, zz], [q, yq, zz], [p, yp, zz], tone(HOLZ, 0.8));
          for (const [u, h] of [[0.98, 0.1], [0.5, 0.08]]) { // Handlauf und Knieleiste, beidseitig sichtbar
            B.quad('hP', [p, yp + u - h, zz], [q, yq + u - h, zz], [q, yq + u, zz], [p, yp + u, zz], tone(HOLZ, 1.2));
            B.quad('hP', [q, yq + u - h, zz], [p, yp + u - h, zz], [p, yp + u, zz], [q, yq + u, zz], tone(HOLZ, 1.05));
          }
          B.box(x0, zz, 1, 0, 0.12, 0.12, y0 - 0.3, y0 + 1.04, tone(HOLZ, 0.9));
          railCollider(colliders, [x0, zz], [x1, zz], y0, y1, 1.0);
        }
      }
      for (const x of [-10, 7.5, 25]) for (const s of [-1.4, 1.4]) { B.cyl(x, a[1] + s, 0.22, 0.2, SEA - 3, hAt(x) - 0.4, 7, tone(HOLZ, 0.7), 'hP', false); }
      colliders.push({ minX: a[0], maxX: e[0], minZ: a[1] - w, maxZ: a[1] + w, minY: 0, maxY: hAt((a[0] + e[0]) / 2), solid: false, cam: false, roof: (x) => hAt(x) });
    }

    // Musikpavillon auf der Wiese
    {
      const x = -112; const z = -152; free.push([x, z, 14]);
      disc(x, z, 9.5, 'cPath', 4, 0.032); path([[-112, -143], [-110, -139.5], [-109, -136.2]], 3, { smooth: false });
      const y = high(ngon(x, z, 5, 8)) + 0.7; const P = ngon(x, z, 5, 8, 0.39);
      prism(P, low(P), y, STEIN, { hit: true }); B.ledge(P, y - 0.18, 0.18, 0.15, HELL);
      for (const p of ngon(x, z, 4.6, 8, 0.39)) { B.cyl(p[0], p[1], 0.13, 0.11, y, y + 3.6, 8, HELL, 'hP', false); colliders.push({ minX: p[0] - 0.15, maxX: p[0] + 0.15, minZ: p[1] - 0.15, maxZ: p[1] + 0.15, minY: y - 1, maxY: y + 3.6, cam: false }); }
      const E = ngon(x, z, 5.6, 8, 0.39); prism(E, y + 3.6, y + 3.95, HELL); B.under(E, y + 3.6, tone(HELL, 0.8)); spire(ngon(x, z, 5.7, 8, 0.39), y + 3.95, 2.6, GRUENSPAN, 'hP', x, z);
      B.cyl(x, z, 0.4, 0.3, y + 6.2, y + 7, 8, HELL); B.cyl(x, z, 0.3, 0.02, y + 7, y + 8.2, 8, GOLD);
      prism(ngon(x, z + 5.3, 1.3, 4, 0.785), y - 1, y - 0.35, HELL, { hit: true });
      for (let i = 0; i < 6; i++) { const a = 0.3 + i * 0.5; bench(x + Math.cos(a) * 8.6, z + Math.sin(a) * 8.6, Math.atan2(-Math.cos(a), -Math.sin(a))); }
    }
    // Rosengarten: Kreise aus Hecken und Beeten um einen Brunnen
    {
      const x = -52; const z = -132; free.push([x, z, 17]);
      disc(x, z, 14.5, 'cPath', 4, 0.032, 36); path([[-52, -146], [-54, -156], [-60, -165]], 3); path([[-66.4, -132], [-74, -132], [-80, -132]], 3);
      const y = high(ngon(x, z, 3, 8)); basin(ngon(x, z, 3, 16), y, 0.5, [{ x, z, n: 8, r: 1.9, h: 1.7, dir: 1 }]);
      for (let q = 0; q < 6; q++) for (const [r0, r1] of [[5.4, 7.8], [9.8, 12.6]]) {
        const a0 = (q / 6) * TAU + 0.16; const a1 = ((q + 1) / 6) * TAU - 0.16;
        const arc = (r) => Array.from({ length: 7 }, (_, i) => { const t = a0 + ((a1 - a0) * i) / 6; return [x + Math.cos(t) * r, z + Math.sin(t) * r]; });
        drape(bag, 'cLawn', [...arc(r1), ...arc(r0).reverse()], CURB + 0.05, 5);
        hedge(arc(r0), 0.38, 0.4); hedge(arc(r1), 0.38, 0.4);
        const c = rgb(pick(['#d9455f', '#f0b9c4', '#f4f1ea', '#e8a43c', '#b03a63']));
        for (let i = 0; i < (r0 > 8 ? 12 : 7); i++) { const t = a0 + (a1 - a0) * rnd(0.08, 0.92); const r = rnd(r0 + 0.5, r1 - 0.5); const p = [x + Math.cos(t) * r, z + Math.sin(t) * r]; const g = ground(p); B.cyl(p[0], p[1], 0.42, 0.25, g, g + 0.38, 6, HECKE, 'hD'); B.cyl(p[0], p[1], 0.36, 0.08, g + 0.34, g + 0.62, 6, tone(c, rnd(0.9, 1.1)), 'hD'); }
      }
      for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + 0.52; bench(x + Math.cos(a) * 13.8, z + Math.sin(a) * 13.8, Math.atan2(-Math.cos(a), -Math.sin(a))); }
    }
    // Spielplatz
    playground(-160, -154, 11); free.push([-160, -154, 15]);
    // Bootshaus mit Steg und Seebühne
    {
      const F = frame(-137, -193, -0.72); free.push([-137, -193, 12]); // +u zum See
      const P = F.rect(-1, 0, 9, 7); const y = high(P) + 0.25;
      prism(P, low(P), y, STEIN, { hit: true });
      const W = rgb('#7f9fae'); const Q = F.rect(-1.4, 0, 7.4, 6.2); prism(Q, y, y + 3, W, { hit: true });
      for (const [i, t, w] of [[1, 0.3, 1.6], [1, 0.7, 1.6], [0, 0.5, 1.4], [2, 0.5, 1.4]]) { const p = Q[i]; const q = Q[(i + 1) % 4]; const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const nx = (q[1] - p[1]) / l; const nz = -(q[0] - p[0]) / l; const c = [p[0] + (q[0] - p[0]) * t + nx * 0.04, p[1] + (q[1] - p[1]) * t + nz * 0.04]; B.box(c[0], c[1], (q[0] - p[0]) / l, (q[1] - p[1]) / l, w, 0.08, y + (i === 1 ? 0.05 : 0.9), y + 2.4, HELL); B.box(c[0] + nx * 0.03, c[1] + nz * 0.03, (q[0] - p[0]) / l, (q[1] - p[1]) / l, w - 0.24, 0.06, y + (i === 1 ? 0.1 : 1.05), y + 2.25, i === 1 ? tone(HOLZ, 0.8) : rgb('#d8b36a'), 'hG'); }
      B.gable([Q[3], Q[2], Q[1], Q[0]].reverse(), y + 3, 2.2, rgb('#7d4636'), W, { over: 0.6, side: 0.5 });
      jetty(F, 3.5, 25, 0, 2.6); jetty(F, 21, 25, 4.2, 6);
      for (let i = 0; i < 4; i++) { const p = F.p(10 + i * 3.4, i % 2 ? 2.6 : -2.6); live.boats.push({ kind: 'ruder', x: p[0], z: p[1], rot: F.rot + (i % 2 ? 0.2 : 2.9) }); }
    }
    live.boats.push({ kind: 'ruder', x: -70, z: -248, rot: 0.6, drift: 9 }, { kind: 'ruder', x: -100, z: -232, rot: 2, drift: 12 });
    for (let i = 0; i < 9; i++) live.boats.push({ kind: 'ente', x: -60 + (i % 3) * 3.4 - i, z: -222 - ((i / 3) | 0) * 4, rot: i, drift: 6 + i });
    // Café am Ostufer
    {
      const F = frame(25, -262, Math.PI / 2 + 0.12); free.push([25, -262, 12], [15, -262, 7]);
      const P = F.rect(0, 0, 12, 7); const y = high(P) + 0.1; const c = rgb('#e6ddc8');
      disc(20, -262, 10.5, 'cSlab', 3, 0.034); prism(P, low(P), y + 3.2, c, { hit: true });
      const f = [P[2], P[3]]; const l = 12; const nx = (f[1][1] - f[0][1]) / l; const nz = -(f[1][0] - f[0][0]) / l;
      for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4; const q = [f[0][0] + (f[1][0] - f[0][0]) * t + nx * 0.05, f[0][1] + (f[1][1] - f[0][1]) * t + nz * 0.05]; B.box(q[0], q[1], F.c, F.s, 2.5, 0.1, y + 0.1, y + 2.6, DUNKEL); B.box(q[0] + nx * 0.04, q[1] + nz * 0.04, F.c, F.s, 2.3, 0.06, y + 0.2, y + 2.5, rgb('#e7c98a'), 'hG'); }
      const R0 = F.rect(0, 0.9, 13.4, 9.6); prism(R0, y + 3.2, y + 3.55, HELL); B.under(R0, y + 3.2, tone(HELL, 0.8)); solid(R0, y + 3.2, y + 3.55);
      for (const [x, z] of [[17, -268], [16, -263.5], [16.5, -259], [18, -254.8]]) prop('tisch', x, z, rnd(0, 3));
    }
    // Denkmal auf der Anhöhe im Norden
    {
      const x = -6; const z = -322; free.push([x, z, 10]); disc(x, z, 7, 'cPath', 4, 0.034); path([[-9, -315.5], [-16, -309], [-24, -304]], 2.6);
      const y = high(ngon(x, z, 2, 8));
      prism(ngon(x, z, 2.4, 8), y - 1.5, y + 0.4, STEIN, { hit: true }); prism(ngon(x, z, 1.7, 8), y + 0.4, y + 0.8, HELL); prism(ngon(x, z, 1.1, 4, 0.785), y + 0.8, y + 3, STEIN, { hit: true }); prism(ngon(x, z, 1.3, 4, 0.785), y + 3, y + 3.25, HELL);
      // Bronze: springender Hirsch, vereinfacht
      const br = rgb('#5f7a68'); B.cyl(x - 0.3, z, 0.07, 0.09, y + 3.25, y + 4.4, 6, br); B.cyl(x + 0.35, z, 0.06, 0.09, y + 3.25, y + 4.6, 6, br); B.box(x, z, 0.96, 0, 1.25, 0.42, y + 4.3, y + 4.9, br, 'hP', true); B.box(x + 0.68, z, 1, 0, 0.3, 0.26, y + 4.7, y + 5.7, br); B.box(x + 0.88, z, 1, 0, 0.6, 0.24, y + 5.6, y + 5.9, br, 'hP', true);
      for (const s of [-1, 1]) { B.cyl(x + 0.7, z + s * 0.16, 0.035, 0.03, y + 5.85, y + 6.6, 5, br); B.box(x + 0.7, z + s * 0.3, 0, 1, 0.36, 0.05, y + 6.25, y + 6.31, br); }
      for (const a of [0.8, 2.3, 4]) bench(x + Math.cos(a) * 5.6, z + Math.sin(a) * 5.6, Math.atan2(-Math.cos(a), -Math.sin(a)));
    }
    // Bäume in Gruppen, Steine und Schilf am Ufer
    const T = [];
    for (let i = 0; i < 900 && T.length < 190; i++) {
      const x = rnd(-197, 66); const z = rnd(-374, -96);
      if (!ok(x, z)) continue;
      const grove = Math.sin(x / 19 + 1.3) * Math.cos(z / 23) + 0.35 * Math.sin(x / 7 + z / 9);
      const edge = !inPoly(shrink(b.inner, 9), x, z);
      if (grove < (edge ? -0.5 : 0.28)) continue;
      if (free.some((f) => Math.hypot(f[0] - x, f[1] - z) < f[2]) || ways.some((w) => near(w, x, z, 4.2)) || T.some((t) => Math.hypot(t[0] - x, t[1] - z) < 4.6)) continue;
      T.push([x, z]); tree(x, z, rnd(0.85, 1.55));
    }
    for (let i = 0; i < 260; i++) {
      const a = rnd(0, TAU); const x = -82 + Math.cos(a) * rnd(50, 80); const z = -236 + Math.sin(a) * rnd(36, 66); const d = lakeDist(x, z);
      const h = ground([x, z]);
      if (d < 3 || d > 15 || h > SEA + 1.4 || h < SEA - 0.7 || riverDist(x, z) < 20 || Math.hypot(x + 128, z + 200) < 16) continue;
      if (i % 4 === 0) { const r = rnd(0.35, 0.95); B.cyl(x, z, r, r * 0.6, h - 0.4, h + r * 0.75, 6, tone(GRAU, rnd(0.75, 1.0))); } else for (let k = 0; k < 6; k++) { const px = x + rnd(-0.8, 0.8); const pz = z + rnd(-0.8, 0.8); B.cyl(px, pz, 0.05, 0.01, h - 0.3, h + rnd(1.1, 1.9), 3, rgb(pick(['#7c8f45', '#8f9a4f', '#6b7f3c'])), 'hD', false); }
    }
    place('park', 'Stadtpark', -90, -205, '🌳');
  }

  /** Holzsteg über dem Wasser, u von u0 bis u1 bei v */
  function jetty(F, u0, u1, v, w) {
    const y = SEA + 0.75; const n = Math.round((u1 - u0) / 1.6);
    // vom Ufer hinunter auf Steghöhe
    const g = (u) => Math.max(y, Math.min(ground(F.p(u, v)) + 0.03, y + Math.max(0, 9 - u) * 0.42));
    for (let i = 0; i < n; i++) {
      const a = u0 + ((u1 - u0) * i) / n; const e = u0 + ((u1 - u0) * (i + 1)) / n;
      const P = [F.p(a, v - w / 2), F.p(e, v - w / 2), F.p(e, v + w / 2), F.p(a, v + w / 2)]; const ya = g(a); const ye = g(e); const c = tone(HOLZ, i % 2 ? 1.15 : 1.02);
      B.quad('hP', V(P[3], ya), V(P[2], ye), V(P[1], ye), V(P[0], ya), c);
      B.quad('hP', V(P[1], ye - 0.25), V(P[0], ya - 0.25), V(P[0], ya), V(P[1], ye), tone(HOLZ, 0.75)); B.quad('hP', V(P[3], ya - 0.25), V(P[2], ye - 0.25), V(P[2], ye), V(P[3], ya), tone(HOLZ, 0.75));
      if (i === n - 1) B.quad('hP', V(P[2], ye - 0.25), V(P[1], ye - 0.25), V(P[1], ye), V(P[2], ye), tone(HOLZ, 0.75));
      if (i % 3 === 0) for (const q of [P[0], P[3]]) B.cyl(q[0], q[1], 0.13, 0.12, SEA - 3, ya + 0.35, 6, tone(HOLZ, 0.65));
      solid(P, Math.min(ya, ye) - 0.3, Math.max(ya, ye), { solid: false, cam: false });
    }
  }

  function playground(x, z, r) {
    disc(x, z, r, 'cSand', 4, 0.034);
    const y = ground([x, z]); const C = ['#d24a3c', '#2f7fb5', '#e8b73a', '#4a9a5b'].map(rgb);
    const rim = ngon(x, z, r, 20); for (let i = 0; i < 20; i++) if (i % 5) hedge([rim[i], rim[(i + 1) % 20]], 0.32, 0.3, HOLZ);
    // Schaukel
    for (const s of [-2.2, 2.2]) for (const d of [-0.9, 0.9]) { const n = 5; for (let i = 0; i < n; i++) B.box(x - 5 + s, z + d * (1 - i / n), 1, 0, 0.12, 0.2, y + (i * 2.5) / n - 0.2, y + ((i + 1) * 2.5) / n, C[1]); }
    B.box(x - 5, z, 1, 0, 4.6, 0.12, y + 2.45, y + 2.57, C[1], 'hP', true);
    for (const s of [-1, 1]) { for (const k of [-0.22, 0.22]) B.box(x - 5 + s + k, z, 1, 0, 0.03, 0.03, y + 0.55, y + 2.45, DUNKEL, 'hD'); B.box(x - 5 + s, z, 1, 0, 0.55, 0.24, y + 0.5, y + 0.56, C[0], 'hP', true); }
    colliders.push({ minX: x - 7.4, maxX: x - 7, minZ: z - 0.9, maxZ: z + 0.9, minY: y - 1, maxY: y + 2.5, cam: false }, { minX: x - 3, maxX: x - 2.6, minZ: z - 0.9, maxZ: z + 0.9, minY: y - 1, maxY: y + 2.5, cam: false });
    // Turm mit Rutsche
    const F = frame(x + 3.4, z - 2.6, 0.5); const P = F.rect(0, 0, 2, 2);
    for (const p of P) B.box(p[0], p[1], F.c, F.s, 0.16, 0.16, y - 0.3, y + 3.1, HOLZ);
    prism(F.rect(0, 0, 2, 2), y + 1.45, y + 1.6, HOLZ, { hit: false }); solid(P, y - 1, y + 1.6); spire(F.rect(0, 0, 2.7, 2.7), y + 3.1, 1.2, C[0], 'hP', x + 3.4, z - 2.6); spire(F.rect(0, 0, 2.7, 2.7).reverse(), y + 3.09, 1.2, tone(C[0], 0.7), 'hP', x + 3.4, z - 2.6);
    const s0 = F.rect(1, 0, 0.01, 0.9); const s1 = F.rect(4.2, 0, 0.01, 0.9); const ya = y + 1.6; const yb = y + 0.25;
    B.quad('hP', V(s0[3], ya), V(s1[3], yb), V(s1[0], yb), V(s0[0], ya), C[2]); B.quad('hP', V(s0[0], ya - 0.06), V(s1[0], yb - 0.06), V(s1[3], yb - 0.06), V(s0[3], ya - 0.06), tone(C[2], 0.7));
    for (const i of [0, 3]) { B.quad('hP', V(s0[i], ya), V(s1[i], yb), V(s1[i], yb + 0.22), V(s0[i], ya + 0.22), C[0]); B.quad('hP', V(s1[i], yb), V(s0[i], ya), V(s0[i], ya + 0.22), V(s1[i], yb + 0.22), C[0]); }
    for (let i = 0; i < 5; i++) { const p = F.p(-1.3, 0); B.box(p[0] - F.c * (0.35 - i * 0.09), p[1] - F.s * (0.35 - i * 0.09), F.s, -F.c, 1, 0.07, y + 0.25 + i * 0.3, y + 0.31 + i * 0.3, C[3]); }
    // Klettergerüst (Halbkugel) und Federtier
    const gx = x + 2; const gz = z + 5; for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const f = (a, e) => [gx + Math.cos(a) * Math.cos(e) * 2, y + Math.sin(e) * 1.9, gz + Math.sin(a) * Math.cos(e) * 2]; const a = (i / 8) * TAU; const p = f(a, (j / 4) * 1.5); const q = f(a, ((j + 1) / 4) * 1.5); const m = f(a + TAU / 8, (j / 4) * 1.5); beam(p, q, 0.05, C[i % 4]); beam(p, m, 0.05, C[i % 4]); }
    solid(ngon(gx, gz, 1.7, 8), y - 1, y + 1.3, { cam: false });
    for (const [a, c] of [[-2, 0], [-4, 2]]) { B.cyl(x + a, z + 5.5, 0.12, 0.12, y, y + 0.4, 6, DUNKEL); B.box(x + a, z + 5.5, 1, 0, 0.8, 0.26, y + 0.4, y + 0.75, C[c]); B.box(x + a + 0.35, z + 5.5, 1, 0, 0.24, 0.2, y + 0.75, y + 1.1, C[c]); }
    for (const a of [0.7, 2.6, 4.2, 5.6]) bench(x + Math.cos(a) * (r + 1.2), z + Math.sin(a) * (r + 1.2), Math.atan2(-Math.cos(a), -Math.sin(a)));
  }
  /** dünner Stab zwischen zwei Raumpunkten (drei Flächen) */
  function beam(p, q, t, color) {
    const dx = q[0] - p[0]; const dy = q[1] - p[1]; const dz = q[2] - p[2]; const l = Math.hypot(dx, dy, dz) || 1; let ax = -dz; let az = dx; const m = Math.hypot(ax, az); if (m < 1e-3) { ax = 1; az = 0; } else { ax /= m; az /= m; }
    const bx = (dy * az) / l; const by = (dz * ax - dx * az) / l; const bz = (-dy * ax) / l;
    const c = [0, 1, 2].map((i) => { const a = (i / 3) * TAU; const u = Math.cos(a) * t; const v = Math.sin(a) * t; return [ax * u + bx * v, by * v, az * u + bz * v]; });
    for (let i = 0; i < 3; i++) { const a = c[i]; const b = c[(i + 1) % 3]; const P = [[p[0] + a[0], p[1] + a[1], p[2] + a[2]], [p[0] + b[0], p[1] + b[1], p[2] + b[2]], [q[0] + b[0], q[1] + b[1], q[2] + b[2]], [q[0] + a[0], q[1] + a[1], q[2] + a[2]]]; B.quad('hP', P[0], P[1], P[2], P[3], color); B.quad('hP', P[3], P[2], P[1], P[0], color); }
  }
  kit.beam = beam;
  kit.jetty = jetty;

  // -------------------------------------------------------------- Park am Fluss
  {
    const b = BLOCKS.find((q) => q.use === 'flusspark'); const I = shrink(b.inner, 1.2);
    B.at(b.cx, b.cz);
    const ok = (x, z) => inPoly(I, x, z);
    const way = path(RIVER_PATH, 2.8);
    path([[330, 133], [326, 141], [330, 149]], 2.4); path([[306, 135], [300, 141], [296, 147]], 2.4);
    dress(way, 2.8, { step: 9.5, ok, lampEvery: 3 });
    playground(320, 142, 5.2 + 0); // kleiner Spielplatz
    for (let i = 0; i < 60; i++) { const x = rnd(250, 420); const z = rnd(118, 175); if (ok(x, z) && !near(way, x, z, 4) && Math.hypot(x - 320, z - 142) > 9 && !kit.out.trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 5)) tree(x, z, rnd(0.8, 1.15)); }
  }
  // -------------------------------------------------------------- Dreieck am Südring
  {
    const b = BLOCKS.find((q) => q.use === 'gruen'); B.at(b.cx, b.cz);
    const I = shrink(b.inner, 1.5); const c = [-125, 391];
    path([[-140, 381], [-125, 391], [-112, 385]], 2.2); path([[-125, 391], [-121, 409]], 2.2); disc(c[0], c[1], 4.6, 'cPath', 4, 0.034);
    const y = high(ngon(c[0], c[1], 1.6, 8)); basin(ngon(c[0], c[1], 1.9, 10), y, 0.5, [{ x: c[0], z: c[1], n: 6, r: 1.1, h: 1.3, dir: 1 }]);
    for (const [x, z] of [[-133, 384], [-117, 386], [-127, 402], [-118, 398], [-133, 393]]) if (inPoly(I, x, z)) tree(x, z, rnd(0.8, 1.1));
    for (const a of [0.2, 2.4, 4.6]) bench(c[0] + Math.cos(a) * 3.9, c[1] + Math.sin(a) * 3.9, Math.atan2(-Math.cos(a), -Math.sin(a)));
  }
  // -------------------------------------------------------------- Uferpromenaden: Bänke mit Blick aufs Wasser, Laternen, Bäume, Blumen
  for (const side of [-1, 1]) {
    const C = resample(RIVER_LINE, 1);
    const E = offset(C, (RIVER_HW + 1.35) * side); const F2 = offset(C, (RIVER_HW + 4.4) * side);
    let k = 0;
    for (let i = 6; i < C.length - 6; i += 9) {
      const [x, z] = E[i];
      const w = whatAt(x, z);
      if (w < AT.BLOCK || BLOCKS[w - AT.BLOCK].use !== 'ufer') continue;
      const dx = C[i][0] - x; const dz = C[i][1] - z;
      k++;
      if (k % 3 === 0) lamp(x, z, 0); else if (k % 3 === 1) bench(x, z, Math.atan2(dx, dz)); else prop('kuebel', x, z, Math.atan2(dx, dz));
      const t = F2[i]; const v = whatAt(t[0], t[1]);
      if (k % 2 && v >= AT.BLOCK && BLOCKS[v - AT.BLOCK].use === 'ufer' && inPoly(shrink(BLOCKS[v - AT.BLOCK].poly, 5.4), t[0], t[1])) tree(t[0], t[1], rnd(0.75, 0.95));
    }
  }
  void curve; void ROT;
}
