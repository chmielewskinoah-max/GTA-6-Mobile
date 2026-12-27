import { AT, SEA, coastX, whatAt } from './plan.js';
import { rgb } from './builder.js';
import { railCollider } from './ground.js';
import { buildLadders } from './ladders.js';
import { buildHarbor } from './harbor.js';
import { frame, HELL, HOLZ, GRAU, DUNKEL, ROT, TAU } from './sights.js';

// Küste: Strand mit Seebrücke und Riesenrad. Der Hafen steht in harbor.js.

/** Seebrücke: Achse z, Deckhöhe, Anfang, Plattform mit dem Riesenrad */
export const PIER = { z: -56, y: 1.62, x0: 621.5, x1: 742, w: 11, end: 40, wheel: { x: 768, r: 18.5 } };

export function buildCoast(kit) {
  const { B, colliders, H, rnd, V, prism, place, solid, live, ngon, tone, spire, beam, out } = kit;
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
    for (let z = -340; z < 190; z += rnd(7, 19)) { const x = coastX(z) - rnd(50, 59); if (skip(z) || sand(x, z) <= -0.4) continue;
      const k = rnd(0.85, 1.3);
      // nicht auf Fahrbahn oder Gehweg der Promenade
      if ([[0, 0], [1.3, 0], [-1.3, 0], [0, 1.3], [0, -1.3]].some(([a, b]) => { const w = whatAt(x + a, z + b); return w === AT.ROAD || w === AT.WALK || w === AT.BRIDGE; })) continue;
      out.sandPalms.push([x, z, k, sand(x, z)]);
    }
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

  buildHarbor(kit); // Hafen: harbor.js
  // Segelboote draußen
  for (let i = 0; i < 9; i++) live.boats.push({ kind: 'segel', x: 800 + (i % 3) * 95 + rnd(-30, 30), z: -420 + i * 105 + rnd(-30, 30), rot: rnd(0, 6), drift: 40 + rnd(0, 40) });
  buildLadders(B);
}
