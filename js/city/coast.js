import { BLOCKS, CURB, SEA, coastX, slabHeight } from './plan.js';
import { inPoly } from './graph.js';
import { shrink, rgb, L, G } from './builder.js';
import { railCollider } from './ground.js';
import { frame, STEIN, HELL, HOLZ, GRAU, DUNKEL, ROT, TAU } from './sights.js';

// Küste: Strand mit Seebrücke und Riesenrad, Hafen mit Kränen, Containern, Schiffen und Leuchtturm.

/** Seebrücke: Achse z, Deckhöhe, Anfang, Plattform mit dem Riesenrad */
export const PIER = { z: -56, y: 1.62, x0: 621.5, x1: 742, w: 11, end: 40, wheel: { x: 768, r: 18.5 } };

export function buildCoast(kit) {
  const { B, colliders, H, rnd, pick, V, prism, walls, place, solid, live, ngon, tone, house, style, spire, beam, out } = kit;
  const sand = (x, z) => H(x, z);
  const COL = ['#d1493a', '#2f7fb5', '#e9b53c', '#3f9a78', '#f1efe8', '#7b5aa6'].map(rgb);

  // -------------------------------------------------------------- Strand
  {
    const chunk = (x, z) => B.at(x, z);
    const skip = (z) => Math.abs(z - PIER.z) < 14;
    // Liegen mit Schirmen in Gruppen
    let g = 0;
    for (let z = -322; z < 178; z += 34 + rnd(0, 12), g++) {
      const cols = 3 + ((rnd(0, 3)) | 0); const kind = `liege${g % 3}`;
      for (let i = 0; i < cols; i++) for (let j = 0; j < 3; j++) {
        const zz = z + i * 5.4; const x = coastX(zz) - 43 + j * 6.6 + rnd(-0.3, 0.3);
        if (skip(zz) || rnd(0, 1) < 0.12 || sand(x, zz) < -2.9) continue;
        live.props.push([kind, x, zz, Math.PI / 2 + rnd(-0.06, 0.06), sand(x, zz)]);
      }
    }
    // Palmen am oberen Strand
    for (let z = -340; z < 190; z += rnd(7, 19)) { const x = coastX(z) - rnd(50, 59); if (!skip(z) && sand(x, z) > -0.4) out.sandPalms.push([x, z, rnd(0.85, 1.3), sand(x, z)]); }
    // Rettungstürme
    for (const [z, n] of [[-292, 1], [-168, 2], [22, 3], [142, 4]]) {
      const x = coastX(z) - 21; chunk(x, z); const y = sand(x, z); const F = frame(x, z, 0); const c = [COL[0], COL[2], COL[1], COL[3]][n - 1];
      for (const p of F.rect(0, 0, 2.6, 2.6)) B.box(p[0], p[1], 1, 0, 0.18, 0.18, y - 0.6, y + 2.3, HOLZ);
      const D = F.rect(-0.3, 0, 4, 3.6); prism(D, y + 2.2, y + 2.4, tone(HOLZ, 1.2)); B.under(D, y + 2.2, tone(HOLZ, 0.7)); solid(D, y + 2.15, y + 2.4); solid(F.rect(0, 0, 2.6, 2.6), y - 1, y + 2.2);
      const W = F.rect(0, 0, 2.5, 2.7); prism(W, y + 2.4, y + 4.6, c, { hit: true }); B.box(x + 1.28, z, 0, 1, 1.9, 0.06, y + 3.2, y + 4.2, rgb('#3a4d59'), 'hD'); B.box(x, z - 1.38, 1, 0, 1.6, 0.06, y + 3.3, y + 4.2, rgb('#3a4d59'), 'hD'); B.box(x, z + 1.38, 1, 0, 1.6, 0.06, y + 3.3, y + 4.2, rgb('#3a4d59'), 'hD');
      B.box(x, z, 1, 0, 3.4, 3.5, y + 4.6, y + 4.78, HELL, 'hP', true); B.box(x, z, 1, 0, 0.06, 0.06, y + 4.7, y + 7, GRAU); B.box(x, z + 0.55, 0, 1, 1.0, 0.03, y + 6.2, y + 6.9, COL[2]);
      for (let i = 0; i < 8; i++) { const t = i / 8; const P = F.rect(-2.3 - (1 - t) * 4 + 0.3, 0, 0.56, 1.1); const h = y + 2.4 * (t + 0.125); prism(P, h - 0.12, h, tone(HOLZ, 1.05)); solid(P, y - 1, h); }
    }
    // Volleyballfelder
    for (const z of [-246, -118, 72]) {
      const x = coastX(z) - 17; chunk(x, z); const y = sand(x, z);
      for (const s of [-1, 1]) { B.cyl(x, z + s * 4.8, 0.06, 0.06, sand(x, z + s * 4.8) - 0.5, y + 2.5, 6, COL[2]); colliders.push({ minX: x - 0.08, maxX: x + 0.08, minZ: z + s * 4.8 - 0.08, maxZ: z + s * 4.8 + 0.08, minY: y - 1, maxY: y + 2.5, cam: false }); }
      for (let i = 0; i <= 5; i++) B.box(x, z, 0, 1, 9.6, 0.02, y + 1.5 + i * 0.18, y + 1.52 + i * 0.18, i === 5 || !i ? HELL : DUNKEL, 'hD', true);
      for (let i = 0; i <= 24; i++) B.box(x, z - 4.8 + i * 0.4, 0, 1, 0.02, 0.02, y + 1.5, y + 2.4, DUNKEL, 'hD');
    }
    // Strandbars mit Schilfdach
    for (const [z, name] of [[-212, 'Strandbar'], [104, 'Strandbar']]) {
      const x = coastX(z) - 52; chunk(x, z); const y = sand(x, z) + 0.35; const F = frame(x, z, 0);
      prism(ngon(x + 1, z, 6.8, 12), y - 1.6, y, tone(HOLZ, 1.15), { hit: true });
      prism(ngon(x, z, 2.5, 12), y, y + 1.12, tone(HOLZ, 0.9)); prism(ngon(x, z, 2.75, 12), y + 1.12, y + 1.2, tone(HOLZ, 1.3)); solid(ngon(x, z, 2.6, 12), y - 1, y + 1.2, { cam: false });
      B.cyl(x, z, 0.8, 0.8, y, y + 2.6, 8, tone(HOLZ, 0.7)); for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU; B.cyl(x + Math.cos(a) * 0.9, z + Math.sin(a) * 0.9, 0.06, 0.03, y + 1.5, y + 1.85, 5, COL[i % 6], 'hD'); }
      for (const p of ngon(x, z, 3.5, 6)) { B.cyl(p[0], p[1], 0.1, 0.1, y - 0.2, y + 2.9, 6, HOLZ); colliders.push({ minX: p[0] - 0.12, maxX: p[0] + 0.12, minZ: p[1] - 0.12, maxZ: p[1] + 0.12, minY: y - 1, maxY: y + 2.8, cam: false }); }
      const TH = rgb('#b79a5c'); spire(ngon(x, z, 5.2, 14), y + 2.5, 2.9, TH, 'hP', x, z); spire(ngon(x, z, 5.2, 14).reverse(), y + 2.48, 2.86, tone(TH, 0.6), 'hP', x, z); spire(ngon(x, z, 2.4, 14), y + 4.2, 1.9, tone(TH, 1.1), 'hP', x, z);
      for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + 0.2; const sx = x + Math.cos(a) * 3.15; const sz = z + Math.sin(a) * 3.15; B.cyl(sx, sz, 0.05, 0.05, y, y + 0.72, 5, GRAU); B.cyl(sx, sz, 0.2, 0.2, y + 0.72, y + 0.8, 8, COL[g % 4]); }
      for (const a of [-0.9, 0.1, 1.1]) live.props.push(['tisch', x + 1 + Math.cos(a) * 5.4, z + Math.sin(a) * 5.4, rnd(0, 3), y]);
      place(`bar${z}`, name, x, z, '🍹'); void F;
    }
    // Surfbretter am Ständer
    for (const z of [-226, 90]) { const x = coastX(z) - 50; chunk(x, z); const y = sand(x, z); B.box(x, z, 0, 1, 5, 0.08, y + 1.1, y + 1.2, HOLZ, 'hP', true); for (const s of [-2.4, 2.4]) B.box(x, z + s, 1, 0, 0.1, 0.1, y - 0.3, y + 1.2, HOLZ); for (let i = 0; i < 6; i++) { const zz = z - 2 + i * 0.8; const c = COL[(i * 5 + 1) % 6]; prism([[x + 0.12, zz - 0.24], [x + 0.2, zz - 0.24], [x + 0.2, zz + 0.24], [x + 0.12, zz + 0.24]], y + 0.05, y + 1.7, c); B.tri('hP', [x + 0.2, y + 1.7, zz + 0.24], [x + 0.2, y + 1.7, zz - 0.24], [x + 0.17, y + 2.2, zz], c); B.tri('hP', [x + 0.12, y + 1.7, zz - 0.24], [x + 0.12, y + 1.7, zz + 0.24], [x + 0.17, y + 2.2, zz], c); } }
    place('strand', 'Stadtstrand', 664, -150, '🏖️');
  }

  // -------------------------------------------------------------- Seebrücke mit Riesenrad
  {
    const { z, y, x0, x1, w, end } = PIER;
    const wood = tone(HOLZ, 1.25);
    const deck = (ax, bx, hw, dz = 0) => {
      const n = Math.max(1, Math.round((bx - ax) / 6));
      for (let i = 0; i < n; i++) { const p = ax + ((bx - ax) * i) / n; const q = ax + ((bx - ax) * (i + 1)) / n; B.at(p, z); const c = tone(wood, i % 2 ? 0.96 : 1.04);
        B.quad('hP', [p, y, z + dz + hw], [q, y, z + dz + hw], [q, y, z + dz - hw], [p, y, z + dz - hw], c); B.quad('hP', [p, y - 0.5, z + dz - hw], [q, y - 0.5, z + dz - hw], [q, y - 0.5, z + dz + hw], [p, y - 0.5, z + dz + hw], tone(HOLZ, 0.5));
        for (let k = 1; k < 6; k++) { const u = p + ((q - p) * k) / 6; B.quad('hD', [u, y + 0.012, z + dz + hw], [u + 0.05, y + 0.012, z + dz + hw], [u + 0.05, y + 0.012, z + dz - hw], [u, y + 0.012, z + dz - hw], tone(HOLZ, 0.7)); }
        for (const s of [-1, 1]) for (const f of hw > 12 ? [1, 0.35] : [1]) { const zz = z + dz + s * hw * 0.92 * f; const lo = Math.max(SEA - 9, sand(p + 1, zz) - 1); B.cyl(p + 1, zz, 0.28, 0.28, lo, y - 0.4, 7, tone(HOLZ, 0.6), 'hP', false); colliders.push({ minX: p + 0.7, maxX: p + 1.3, minZ: zz - 0.3, maxZ: zz + 0.3, minY: lo, maxY: y - 0.5, cam: false }); }
        for (const s of [-1, 1]) { const zz = z + dz + s * hw; const [a, b] = s > 0 ? [p, q] : [q, p]; B.quad('hP', [a, y - 0.5, zz], [b, y - 0.5, zz], [b, y, zz], [a, y, zz], tone(HOLZ, 0.8)); } }
      colliders.push({ minX: ax, maxX: bx, minZ: z + dz - hw, maxZ: z + dz + hw, minY: y - 0.5, maxY: y, cam: false });
    };
    const rail = (p, q) => {
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const ux = (q[0] - p[0]) / l; const uz = (q[1] - p[1]) / l; const n = Math.ceil(l / 2.4); const W = HELL; B.at(p[0], p[1]);
      for (let i = 0; i <= n; i++) B.box(p[0] + ux * l * (i / n), p[1] + uz * l * (i / n), ux, uz, 0.1, 0.1, y - 0.1, y + 1.08, W);
      for (const h of [0.35, 0.7, 1.05]) B.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ux, uz, l, 0.06, y + h - 0.06, y + h, W, h > 1 ? 'hP' : 'hD', true);
      for (let s = 0; s < l; s += 12) { const e = Math.min(l, s + 12); railCollider(colliders, [p[0] + ux * s, p[1] + uz * s], [p[0] + ux * e, p[1] + uz * e], y, y, 1.05); }
    };
    const hw = w / 2; const e0 = x1; const e1 = x1 + end; const eh = 21;
    deck(x0, x1, hw); deck(e0, e1, eh);
    // Rampe vom Gehweg
    for (let i = 0; i < 4; i++) { const h = y - 0.09 * (4 - i); const P = [[x0 - 1.6 + i * 0.4, z - hw], [x0, z - hw], [x0, z + hw], [x0 - 1.6 + i * 0.4, z + hw]]; B.at(x0, z); prism(P, h - 0.4, h, wood, { hit: true }); }
    rail([x0 + 1, z - hw], [x1, z - hw]); rail([x0 + 1, z + hw], [x1, z + hw]);
    rail([e0, z - hw], [e0, z - eh]); rail([e0, z + hw], [e0, z + eh]); rail([e0, z - eh], [e1, z - eh]); rail([e0, z + eh], [e1, z + eh]); rail([e1, z - eh], [e1, z + eh]);
    for (let x = x0 + 9; x < x1; x += 15) { live.lamps.push([x, z - hw + 0.5, 0, y, 1], [x + 7.5, z + hw - 0.5, 0, y, 1]); live.props.push(['bench', x + 4, z - hw + 0.8, Math.PI, y], ['bench', x + 11, z + hw - 0.8, 0, y]); }
    for (const [x, d] of [[e0 + 4, -19], [e0 + 4, 19], [e1 - 4, -19], [e1 - 4, 19]]) live.lamps.push([x, z + d, 0, y, 1]);
    // Kioske mit gestreiften Dächern
    for (const [x, d, c, rot] of [[672, -3.4, COL[0], 0], [704, 3.4, COL[1], Math.PI], [e0 + 7, -14, COL[3], 0], [e0 + 7, 14, COL[2], Math.PI], [e0 + 15, -16, COL[1], 0]]) {
      const F = frame(x, z + d, rot); B.at(x, z); const P = F.rect(0, 0, 4, 2.6); prism(P, y, y + 2.5, rgb('#f0e8d6'), { hit: true });
      const q = F.p(0, 1.32); B.box(q[0], q[1], F.c, F.s, 3, 0.08, y + 1.05, y + 2.15, rgb('#efc77a'), 'hG'); const t = F.p(0, 1.5); B.box(t[0], t[1], F.c, F.s, 3.3, 0.5, y + 0.98, y + 1.05, HOLZ, 'hP', true);
      for (let i = 0; i < 8; i++) { const u0 = -2.3 + (i * 4.6) / 8; const u1 = u0 + 4.6 / 8; const cc = i % 2 ? HELL : c; const a = (u, v, h) => V(F.p(u, v), h); B.quad('hP', a(u0, 2.3, y + 2.35), a(u1, 2.3, y + 2.35), a(u1, 0, y + 3.1), a(u0, 0, y + 3.1), cc); B.quad('hP', a(u1, -1.6, y + 2.5), a(u0, -1.6, y + 2.5), a(u0, 0, y + 3.1), a(u1, 0, y + 3.1), cc); B.quad('hP', a(u1, 2.3, y + 2.33), a(u0, 2.3, y + 2.33), a(u0, 0, y + 3.08), a(u1, 0, y + 3.08), tone(cc, 0.7)); }
    }
    // Stützen des Riesenrads (das Rad dreht sich, sightslive.js)
    const wx = PIER.wheel.x; const r = PIER.wheel.r; const hub = y + r + 3.4; B.at(wx, z); const W = rgb('#e8ecee');
    for (const s of [-1, 1]) { for (const d of [-9.5, 9.5]) { const p = [wx + s * 3.4, y, z + d]; const q = [wx + s * 2.0, hub, z]; beam(p, q, 0.42, W); colliders.push({ minX: p[0] - 0.6, maxX: p[0] + 0.6, minZ: p[2] - 0.8, maxZ: p[2] + 0.8, minY: y - 1, maxY: y + 4 }); } beam([wx + s * 2.75, y + 9, z - 5.6], [wx + s * 2.75, y + 9, z + 5.6], 0.2, W); }
    prism(ngon(wx, z, 0.1, 4), hub, hub + 0.01, W); beam([wx - 2.4, hub, z], [wx + 2.4, hub, z], 0.6, ROT);
    { const F = frame(wx, z, 0); prism(F.rect(0, 0, 7, 7), y, y + 0.5, tone(HOLZ, 0.95), { hit: true }); }
    live.wheel = { x: wx, y: hub, z, r };
    place('riesenrad', 'Riesenrad', wx, z, '🎡');
  }

  // -------------------------------------------------------------- Hafen
  {
    const b = BLOCKS.find((q) => q.use === 'hafen'); const Y = 1.7 + CURB;
    const gy = (x, z) => (x > 556 ? Y : slabHeight(H, x, z) + CURB);
    const steel = rgb('#d0802c'); const blue = rgb('#2f6d96');
    // Container
    const CC = ['#b5402f', '#2f6aa0', '#3f8a5c', '#d08a2c', '#8f9498', '#6a3f7a', '#e4dfd2', '#27596b'].map(rgb);
    const container = (x, z, along, y) => {
      const c = tone(pick(CC), rnd(0.85, 1.08)); const [ux, uz] = along ? [0, 1] : [1, 0]; B.at(x, z); B.box(x, z, ux, uz, 12.1, 2.44, y, y + 2.58, c);
      for (let i = 0; i < 15; i++) { const u = -5.6 + i * 0.8; for (const s of [-1, 1]) { const px = x + ux * u - uz * s * 1.235; const pz = z + uz * u + ux * s * 1.235; B.box(px, pz, ux, uz, 0.36, 0.05, y + 0.15, y + 2.45, tone(c, 0.82), 'hD'); } }
      for (const s of [-1, 1]) for (const v of [-0.6, 0.6]) { const px = x + ux * s * 6.08 - uz * v; const pz = z + uz * s * 6.08 + ux * v; B.box(px, pz, uz, ux, 0.06, 0.06, y + 0.15, y + 2.45, GRAU, 'hD'); }
    };
    const stack = (x, z, along, n, y = Y) => { for (let i = 0; i < n; i++) container(x, z, along, y + i * 2.6); const [ex, ez] = along ? [1.22, 6.05] : [6.05, 1.22]; colliders.push({ minX: x - ex, maxX: x + ex, minZ: z - ez, maxZ: z + ez, minY: y - 1, maxY: y + n * 2.6 - 0.02 }); };
    for (const x of [571, 573.6, 576.2, 588, 590.6]) for (let z = 341; z < 432; z += 13.2) { const n = (rnd(0, 4.4)) | 0; if (n && !(z > 385 && z < 392)) stack(x, z, true, n); }
    for (const z of [410, 412.6]) for (const x of [612, 625, 650, 663]) { const n = (rnd(0.6, 3.4)) | 0; if (n) stack(x, z, false, n); }
    // Lagerhallen
    const lot = (F, u, v, w, d) => { const Q = F.rect(u, v, w, d); return [Q[0], Q[1], Q[2], Q[3]]; };
    for (const [x, z, w, d, t] of [[553, 316, 17, 38, '#9a5b45'], [556, 372, 18, 34, '#8a6a58'], [553, 418, 17, 30, '#a07a5c']]) {
      const F = frame(x, z, Math.PI / 2); const P = lot(F, 0, 0, d, w); if (!P.every((p) => inPoly(b.poly, p[0], p[1]))) continue;
      const y = Math.max(...P.map((p) => gy(p[0], p[1]))) + 0.02; B.at(x, z);
      for (let i = 0; i < 4; i++) { const p = P[i]; const q = P[(i + 1) % 4]; const lo = Math.min(gy(p[0], p[1]), gy(q[0], q[1])) - 0.6; B.wall(p, q, lo, y, { layer: G.stein[0], off: G.stein[1], tint: STEIN, plain: true, seed: 1 }); B.wall(p, q, y, y + 4.5, { layer: G.tor[0], off: G.tor[1], tint: rgb(t), seed: 7 + i, kind: 0 }); B.wall(p, q, y + 4.5, y + 7.5, { layer: L.loft, tint: rgb(t), seed: 9 + i, off: -1 }); }
      B.gable(P, y + 7.5, 3.4, rgb('#6f6a64'), rgb(t), { over: 0.5, side: 0.4 }); solid(P, y - 3, y + 7.5, { roof: (px) => y + 7.5 + Math.max(0, 3.4 * (1 - Math.abs(px - x) / (w / 2))) });
      out.doors.push([P[0][0], P[0][1], y]);
    }
    // Containerbrücken auf dem Südpier
    const crane = (x) => {
      B.at(x, 404); const z0 = 396.5; const z1 = 415; const top = Y + 27; const c = blue;
      for (const s of [-1, 1]) for (const z of [z0, z1]) { B.box(x + s * 7, z, 1, 0, 1.1, 1.1, Y, top, c); B.box(x + s * 7, z, 1, 0, 2.6, 1.6, Y, Y + 1.3, steel); colliders.push({ minX: x + s * 7 - 1.3, maxX: x + s * 7 + 1.3, minZ: z - 0.8, maxZ: z + 0.8, minY: Y - 1, maxY: Y + 12 }); }
      for (const z of [z0, z1]) for (const h of [Y + 9, top - 1.2]) B.box(x, z, 1, 0, 14, 0.9, h, h + 1.2, c, 'hP', true);
      for (const s of [-1, 1]) { B.box(x + s * 7, (z0 + z1) / 2, 0, 1, z1 - z0, 0.9, Y + 9, Y + 10.2, c, 'hP', true); beam([x + s * 7, Y + 10, z0], [x + s * 7, top - 1, z1], 0.28, c); }
      for (const s of [-1, 1]) { B.box(x + s * 2.2, 385, 0, 1, 82, 1, top, top + 1.6, c, 'hP', true); beam([x + s * 2.2, top + 13, z0], [x + s * 2.2, top + 1.6, 348], 0.16, GRAU); beam([x + s * 2.2, top + 13, z0], [x + s * 2.2, top + 1.6, 372], 0.16, GRAU); beam([x + s * 2.2, top + 13, z0], [x + s * 2.2, top + 1.6, 424], 0.16, GRAU); beam([x + s * 2.2, top + 1, z0], [x + s * 2.2, top + 13.4, z0], 0.35, c); beam([x + s * 2.2, top + 1, z1], [x + s * 2.2, top + 13, z0], 0.25, c); }
      for (let z = 346; z < 425; z += 6) B.box(x, z, 1, 0, 4, 0.4, top + 0.5, top + 1, c, 'hP', true);
      B.box(x, z1 - 2, 1, 0, 5, 7, top + 1.6, top + 5, HELL); const t = 366; B.box(x, t, 1, 0, 5, 3, top - 0.6, top, steel, 'hP', true); B.box(x + 1.2, t + 3, 1, 0, 1.8, 2, top - 2.8, top - 0.2, rgb('#dfe5e8'), 'hP', true); B.box(x + 1.2, t + 1.98, 1, 0, 1.5, 0.06, top - 2.2, top - 0.9, DUNKEL);
      const h = top - 12; for (const [u, v] of [[-1, -0.8], [1, -0.8], [-1, 0.8], [1, 0.8]]) B.box(x + u, t + v, 1, 0, 0.06, 0.06, h + 0.5, top, DUNKEL, 'hD'); B.box(x, t, 1, 0, 12, 2.2, h, h + 0.5, steel, 'hP', true); container(x, t, false, h - 2.6);
      live.beacons.push({ x, y: top + 14, z: z0 });
    };
    crane(632); crane(664);
    // Frachtschiff am Südpier
    {
      const cx = 652; const cz = 380.6; const len = 82; const bw = 7; const deck = SEA + 6.6; const sea = SEA - 2.5; B.at(cx, cz);
      const shape = (f, k) => [[-len / 2, -bw * f * 0.86], [len / 2 - 17, -bw * f], [len / 2 - 6, -bw * f * 0.62], [len / 2 + k, 0], [len / 2 - 6, bw * f * 0.62], [len / 2 - 17, bw * f], [-len / 2, bw * f * 0.86]].map(([u, v]) => [cx + u, cz + v]);
      const lvl = [[0.82, -5, sea], [0.9, -3, SEA + 0.5], [0.98, 0, SEA + 4], [1, 2.4, deck], [1.01, 3.2, deck + 1.2]]; const col = [rgb('#8f3428'), rgb('#22384a'), rgb('#22384a'), rgb('#e8e4da')];
      for (let j = 0; j < 4; j++) { const A = shape(lvl[j][0], lvl[j][1]); const C = shape(lvl[j + 1][0], lvl[j + 1][1]); for (let i = 0; i < 7; i++) { const n = (i + 1) % 7; if (j === 3 && i !== 1 && i !== 2 && i !== 3 && i !== 4 && i !== 6) continue; B.quad('hP', V(A[n], lvl[j][2]), V(A[i], lvl[j][2]), V(C[i], lvl[j + 1][2]), V(C[n], lvl[j + 1][2]), col[j]); if (j === 3) B.quad('hP', V(A[i], lvl[j][2]), V(A[n], lvl[j][2]), V(C[n], lvl[j + 1][2]), V(C[i], lvl[j + 1][2]), tone(col[3], 0.8)); } }
      const D = shape(1, 2.4); B.cap(D, deck, 'hP', rgb('#7a4a3a')); solid(D, sea - 2, deck);
      const box = (u, w, d, y0, y1, c) => { const P = frame(cx + u, cz, 0).rect(0, 0, w, d); prism(P, y0, y1, c, { hit: true }); };
      box(-31, 12, 12, deck, deck + 5, HELL); box(-32, 9, 11, deck + 5, deck + 10.5, HELL); box(-31.5, 7, 13.4, deck + 10.5, deck + 13, HELL); box(-37, 3, 3.4, deck + 5, deck + 14.5, steel);
      B.box(cx - 27.95, cz, 0, 1, 12.6, 0.08, deck + 11.1, deck + 12.4, rgb('#33454f')); for (let f = 0; f < 3; f++) for (let i = 0; i < 5; i++) B.box(cx - (f ? 27.46 : 24.96), cz - 4 + i * 2, 0, 1, 0.8, 0.06, deck + 2 + f * 2.6, deck + 2.9 + f * 2.6, rgb('#e9c98d'), 'hG');
      B.box(cx - 31.5, cz, 1, 0, 0.3, 0.3, deck + 13, deck + 18, HELL); B.box(cx - 31.5, cz, 0, 1, 4, 0.2, deck + 16, deck + 16.2, HELL);
      for (const u of [-17, -4, 9]) for (const v of [-4.9, -2.45, 0, 2.45, 4.9]) stack(cx + u, cz + v, false, 1 + ((rnd(0, 2.9)) | 0), deck);
      // Landgang
      const gx = cx - 22; const P = [[gx - 0.8, 386.6], [gx + 0.8, 386.6], [gx + 0.8, 392.6], [gx - 0.8, 392.6]]; const h = (z) => deck + ((Y - deck) * (z - 386.6)) / 6; for (let i = 0; i < 6; i++) { const z = 386.6 + i; const q = (zz, x) => [x, h(zz), zz]; B.quad('hP', q(z + 1, gx - 0.8), q(z + 1, gx + 0.8), q(z, gx + 0.8), q(z, gx - 0.8), GRAU); B.quad('hP', q(z, gx - 0.8), q(z, gx + 0.8), q(z + 1, gx + 0.8), q(z + 1, gx - 0.8), tone(GRAU, 0.6)); } colliders.push({ minX: P[0][0], maxX: P[1][0], minZ: 386.6, maxZ: 392.6, minY: Y - 0.5, maxY: deck, solid: false, cam: false, roof: (x, z) => h(z) });
      for (const s of [-1, 1]) railCollider(colliders, [gx + s * 0.85, 386.6], [gx + s * 0.85, 392.4], deck, Y, 0.9);
    }
    // Leuchtturm am Ende des Nordpiers
    {
      const x = 681; const z = 317; B.at(x, z); const s = ROT; prism(ngon(x, z, 4.2, 16), Y, Y + 0.8, STEIN, { hit: true });
      const n = 5; for (let i = 0; i < n; i++) { const r = (t) => 2.6 - t * 0.85; B.cyl(x, z, r(i / n), r((i + 1) / n), Y + 0.8 + i * 3.6, Y + 0.8 + (i + 1) * 3.6, 18, i % 2 ? HELL : s, 'hP', false); }
      const t = Y + 18.8; prism(ngon(x, z, 2.7, 16), t, t + 0.35, HELL); B.under(ngon(x, z, 2.7, 16), t, GRAU); for (const p of ngon(x, z, 2.55, 14)) B.box(p[0], p[1], 1, 0, 0.06, 0.06, t + 0.35, t + 1.3, DUNKEL, 'hD'); B.cyl(x, z, 1.25, 1.25, t + 0.35, t + 2.5, 12, rgb('#ffe9b0'), 'hG'); B.cyl(x, z, 1.7, 0.1, t + 2.5, t + 4, 12, s); solid(ngon(x, z, 2.5, 12), Y - 1, t + 0.3);
      B.box(x - 2.55, z, 0, 1, 1.1, 0.2, Y + 0.8, Y + 3, tone(HOLZ, 0.7)); live.beam = { x, y: t + 1.4, z };
      place('leuchtturm', 'Leuchtturm', x, z, '🗼');
    }
    // Fischhalle und Fischerboote am Nordpier
    { const F = frame(628, 310.5, 0); const P = F.rect(0, 0, 26, 8); B.at(628, 310); prism(P, Y, Y + 4, rgb('#5f8ea3'), { hit: true }); for (let i = 0; i < 6; i++) { const q = F.p(-10.8 + i * 4.3, 4.05); B.box(q[0], q[1], 1, 0, 3, 0.1, Y + 0.1, Y + 3.1, i % 2 ? HELL : rgb('#46707f')); } B.gable(P, Y + 4, 2, rgb('#74797c'), rgb('#5f8ea3'), { over: 0.6, side: 0.4 }); }
    for (const [x, z, r] of [[618, 334, 0], [634, 334.3, 0.04], [651, 334, -0.03], [667, 334.4, 0.03], [614, 300, 3.1], [640, 300.2, 3.16]]) { live.boats.push({ kind: 'fischer', x, z, rot: r }); colliders.push({ minX: x - 5, maxX: x + 5, minZ: z - 1.6, maxZ: z + 1.6, minY: SEA - 3, maxY: SEA + 1.1 }); }
    // Poller, Kisten, Laternen, Büro
    for (let x = 612; x < 684; x += 9) for (const z of [305, 329, 393, 417]) { B.at(x, z); B.cyl(x, z, 0.22, 0.2, Y, Y + 0.5, 8, DUNKEL); B.cyl(x, z, 0.32, 0.32, Y + 0.5, Y + 0.62, 8, DUNKEL); colliders.push({ minX: x - 0.25, maxX: x + 0.25, minZ: z - 0.25, maxZ: z + 0.25, minY: Y - 1, maxY: Y + 0.62, cam: false }); }
    for (let i = 0; i < 26; i++) { const x = rnd(606, 672); const z = pick([322, 324, 326]) + rnd(-0.6, 0.6); const s = rnd(0.7, 1.1); B.at(x, z); B.box(x, z, Math.cos(i), Math.sin(i), s, s, Y, Y + s * 0.8, tone(HOLZ, rnd(0.8, 1.3))); colliders.push({ minX: x - s / 2, maxX: x + s / 2, minZ: z - s / 2, maxZ: z + s / 2, minY: Y - 1, maxY: Y + s * 0.8, cam: false }); }
    for (const [x, z] of [[600, 296], [601, 338], [601, 362], [601, 384], [600, 430], [640, 306], [668, 306], [640, 416], [672, 416], [582, 334], [582, 436], [583, 390]]) live.lamps.push([x, z, z > 390 ? Math.PI : -Math.PI / 2, Y, 0]);
    place('hafen', 'Hafen', 590, 345, '⚓');
    void shrink; void house; void style; void walls;
  }
  // Segelboote draußen
  for (let i = 0; i < 9; i++) live.boats.push({ kind: 'segel', x: 800 + (i % 3) * 95 + rnd(-30, 30), z: -420 + i * 105 + rnd(-30, 30), rot: rnd(0, 6), drift: 40 + rnd(0, 40) });
}
