import { rgb, L, G } from './builder.js';
import { railCollider, triangles } from './ground.js';
import { overlap } from './lots.js';
import { planEinfahrt, gelaendeEinfahrt, baueEinfahrt } from './einfahrt.js';
import { frame, STEIN, HELL, HOLZ, GRAU, DUNKEL, GRUENSPAN, GOLD, WASSER, HECKE, TAU } from './sights.js';
import { mulberry32 } from '../textures.js';

// Villenhügel: Grundstücke an der Panoramastraße (auf Terrassen im Hang), Aussichtsplatz und Sternwarte.
// planVillas legt die Terrassen fest (auch für das Gelände), buildVillas baut darauf.

const CUT = 0.3; // so tief liegt das Gelände unter der Terrasse

/** Grundstücke: { id, F (u = entlang der Straße, v = von der Straße weg), w, d, y, down, drive (u der Einfahrt), gap, ya, yb } */
export function planVillas(net, pads, heightAt) {
  const road = net.byName.panorama;
  const lots = [];
  if (!road) return { lots, deckAt: () => null };
  const R = mulberry32(5150);
  const rects = [];
  const p = {};
  const lay = (s, side, w, d, gap, drive) => {
    road.sample(s, p);
    const n = [-p.tz * side, p.tx * side];                      // von der Straße weg
    const F0 = frame(0, 0, Math.atan2(-n[0], n[1]));
    const off = p.hw + gap + d / 2;
    const F = frame(p.x + n[0] * off, p.z + n[1] * off, F0.rot);
    const P = F.rect(0, 0, w, d);
    // Straße frei? (auch andere Kehren)
    for (let i = 0; i < road.n; i += 2) {
      const dx = road.x[i] - F.cx; const dz = road.z[i] - F.cz;
      const u = Math.abs(dx * F.c + dz * F.s) - w / 2; const v = Math.abs(-dx * F.s + dz * F.c) - d / 2;
      if (Math.hypot(Math.max(u, 0), Math.max(v, 0)) < road.hw[i] + 3) return null;
    }
    if (rects.some((Q) => overlap(P, Q, -2.5))) return null;
    // Höhe der Straße an der Einfahrt
    const q = F.p(drive, -d / 2 - gap); const c = road.closest(q[0], q[1]);
    const y = road.y[c.i] + 0.05;
    const back = heightAt(...F.p(0, d / 2 + 8)); 
    const Z = [...P, F.p(0, d / 2), F.p(0, -d / 2)].map((c2) => heightAt(c2[0], c2[1]) - y);
    return { F, P, w, d, gap, y, drive, down: back < y - 1, slope: back - y, s, hi: Math.max(...Z), lo: Math.min(...Z) };
  };
  const add = (id, l, extra = {}) => { rects.push(l.P); lots.push({ id, ...l, ...extra }); };
  const mid = road.closest(206, -621).i * road.ds;
  const best = (list, down) => list.filter((l) => l && l.down === down)[0];
  for (let k = 0; k < 40; k++) { // möglichst weit oben, wo die Straße gerade genug ist
    const v = best([1, -1].map((side) => lay(mid - k * 3, side, 62, 24, 5.4, 0)), true);
    if (v) { add('aussicht', v); break; }
  }
  const o = best([1, -1].map((side) => lay(mid + 4, side, 50, 32, 6.4, -17)), false); if (o) add('sternwarte', o);
  for (const down of [true, false]) {
    for (let s = 44; s < road.len - 40; s += 2) {
      for (const side of [1, -1]) {
        const w = 33 + R() * 8; const d = down ? 29 : 25;
        const l = lay(s, side, w, d, 6.4, -w / 2 + 6);
        if (!l || l.down !== down || Math.abs(l.slope) > 18 || l.lo < -18 || l.hi > (down ? 5 : 17)) continue;
        add(`villa${lots.length}`, l);
      }
    }
  }
  // Böschungen: das Gelände steigt unter den Terrassen an, damit nur ein niedriger Mauersockel bleibt.
  // So steil wie nötig, damit keine andere Kehre verschüttet wird (tiefere Grundstücke tragen danach wieder ab).
  for (const l of lots) {
    if (l.lo > -4) continue;
    const pad = { cx: l.F.cx, cz: l.F.cz, ux: l.F.c, uz: l.F.s, hw: l.w / 2 - 1, hd: l.d / 2 - 1, y: l.y - 2.6 };
    let k = 0.62;
    const need = (x, z, y, r) => { const d = Math.max(0.5, pads.dist(pad, x, z) - r); k = Math.max(k, (pad.y - y) / d); };
    for (let i = 0; i < road.n; i += 2) if (road.y[i] < l.y - 2) need(road.x[i], road.z[i], road.y[i] - 0.6, road.hw[i] + 3.4);
    if (k > 1.9) continue; // zu eng: hohe Mauer
    pad.fill = k; pad.blend = 60;
    pads.add(pad);
  }
  // Gelände unter den Terrassen abtragen, dann die Einfahrten bis an den Gehweg
  for (const l of lots) {
    pads.add({ cx: l.F.cx, cz: l.F.cz, ux: l.F.c, uz: l.F.s, hw: l.w / 2 + 1.6, hd: l.d / 2 + 1.6, y: l.y - CUT, blend: Math.max(6, Math.min(22, l.hi)), cut: true });
  }
  for (const l of lots) {
    const e = l.id === 'aussicht' ? 7 : l.id === 'sternwarte' ? 3 : 3.75;
    l.ramps = [planEinfahrt(l, road, l.drive, e, e + 0.9)];
  }
  /** Gelände an die Einfahrten anpassen (nach allen anderen Eingriffen, js/world.js) */
  const formen = lots.map((l) => gelaendeEinfahrt(l, l.ramps[0]));
  const gelaende = (x, z, h) => { for (const f of formen) if (Math.abs(x - f.x) < f.r && Math.abs(z - f.z) < f.r) h = f.form(x, z, h); return h; };
  /** begehbare und befahrbare Höhe der Terrassen und Einfahrten */
  const box = lots.reduce((b, l) => [Math.min(b[0], l.F.cx - 45), Math.min(b[1], l.F.cz - 45), Math.max(b[2], l.F.cx + 45), Math.max(b[3], l.F.cz + 45)], [1e9, 1e9, -1e9, -1e9]);
  const deckAt = (x, z, y) => {
    if (x < box[0] || z < box[1] || x > box[2] || z > box[3]) return null;
    for (const l of lots) {
      const dx = x - l.F.cx; const dz = z - l.F.cz;
      const u = dx * l.F.c + dz * l.F.s; const v2 = -dx * l.F.s + dz * l.F.c;
      if (Math.abs(u) > l.w / 2 || v2 > l.d / 2 || v2 < -l.d / 2 - 15) continue;
      if (v2 >= -l.d / 2) return y >= l.y - 1.5 ? l.y : null;
      for (const r of l.ramps) {
        if (Math.abs(u - r.u) > r.E || v2 < -l.d / 2 - r.max) continue;
        const h = r.at(u, v2);
        if (h !== null) return y >= h - 1.5 ? h : null;
      }
    }
    return null;
  };
  /** Liegt der Punkt in einer Einfahrt (mit Abstand m daneben)? */
  const inEinfahrt = (x, z, m = 0) => lots.some((l) => l.ramps.some((r) => {
    if (Math.hypot(x - r.x, z - r.z) > r.r + r.max + m) return false;
    const dx = x - l.F.cx; const dz = z - l.F.cz; const v = -dx * l.F.s + dz * l.F.c; const [k, t] = r.kt(dx * l.F.c + dz * l.F.s, v);
    return Math.abs(k) * r.E < r.E + m && t > -0.2 && (t - 1) * r.max < 2.8 + m;
  }));
  /** Straßenlaternen nicht mitten vor eine Einfahrt: an der Straße entlang weiterrücken. l = [x, z, Drehung, y] */
  const laterne = (l) => {
    if (!inEinfahrt(l[0], l[1], 0.7)) return l;
    const c = road.closest(l[0], l[1]).i; const s = (l[0] - road.x[c]) * -road.tz[c] + (l[1] - road.z[c]) * road.tx[c]; const seite = Math.sign(s);
    for (let n = 1; n * road.ds < 14; n++) for (const i of [c + n, c - n]) {
      if (i < 0 || i >= road.n) continue;
      const x = road.x[i] - road.tz[i] * s; const z = road.z[i] + road.tx[i] * s;
      if (!inEinfahrt(x, z, 0.7)) return [x, z, Math.atan2(road.tz[i] * seite, -road.tx[i] * seite), road.y[i] + l[3] - road.y[c]];
    }
    return l;
  };
  return { lots, deckAt, road, inEinfahrt, laterne, gelaende };
}

export function buildVillas(kit, villas) {
  const { B, bag, colliders, H, V, prism, dome, columns, archWindow, live, ngon, tone, out, solid, place, spire } = kit;
  const R = mulberry32(808);
  const rnd = (a, b) => a + (b - a) * R();
  const pick = (a) => a[(R() * a.length) | 0];
  const level = (key, P, y, s) => { for (const T of triangles(P)) bag.level(key, T, y, s); };
  const cars = [];

  // -------------------------------------------------------------- Bausteine
  const spec = {
    glas: { layer: G.lobby[0], off: G.lobby[1], kind: 0 },
    wand: { layer: L.wand, off: -1, plain: true },
    stein: { layer: G.stein[0], off: G.stein[1], plain: true },
    fenster: { layer: L.putz, off: -1, kind: 0 },
    band: { layer: L.balkon, off: -1, kind: 0 },
    klinker: { layer: L.klinker, off: -1, kind: 0 },
    ziegel: { layer: L.ziegel, off: -1, plain: true },
  };
  let seed = 900;
  /** Baukörper: Wände je Seite [Straße, +u, Blick/hinten, −u] */
  function body(F, u, v, w, d, y0, y1, faces, tint, { hit = true, top = null } = {}) {
    const P = F.rect(u, v, w, d); seed++;
    for (let i = 0; i < 4; i++) { const s = spec[faces[i]]; const l = i % 2 ? d : w; B.wall(P[i], P[(i + 1) % 4], y0, y1, { seed, tint: faces[i] === 'glas' ? HELL : tint, ...s, n: s.plain ? undefined : Math.max(1, Math.round(l / 3)) }); }
    if (top) prism(F.rect(u, v, w + top[0] * 2, d + top[0] * 2), y1, y1 + top[1], top[2] || HELL);
    if (top) B.under(F.rect(u, v, w + top[0] * 2, d + top[0] * 2), y1, tone(top[2] || HELL, 0.82));
    if (hit) solid(P, y0 - 1, y1 + (top ? top[1] : 0));
    return P;
  }
  const slab = (F, u, v, w, d, y0, y1, c, hit = false) => { const P = F.rect(u, v, w, d); prism(P, y0, y1, c); B.under(P, y0, tone(c, 0.8)); if (hit) solid(P, y0, y1); };
  const post = (F, u, v, y0, y1, r, c = HELL) => { const p = F.p(u, v); B.cyl(p[0], p[1], r, r, y0, y1, 8, c, 'hP', false); colliders.push({ minX: p[0] - r, maxX: p[0] + r, minZ: p[1] - r, maxZ: p[1] + r, minY: y0 - 1, maxY: y1 }); };
  const wallRow = (F, a, b, y, h, t, c, cap = null) => { // Mauer oder Hecke zwischen zwei örtlichen Punkten
    const p = F.p(...a); const q = F.p(...b); const l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 0.4) return;
    const ux = (q[0] - p[0]) / l; const uz = (q[1] - p[1]) / l; const n = Math.max(1, Math.round(l / 9));
    for (let i = 0; i < n; i++) { const m = (i + 0.5) / n; B.box(p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m, ux, uz, l / n + 0.02, t, y, y + h, cap ? c : tone(c, rnd(0.93, 1.07))); if (cap) B.box(p[0] + (q[0] - p[0]) * m, p[1] + (q[1] - p[1]) * m, ux, uz, l / n + 0.02, t + 0.12, y + h, y + h + 0.1, cap); }
    railCollider(colliders, p, q, y, y, h, { hw: t / 2 });
  };
  const glassRail = (F, a, b, y) => { const p = F.p(...a); const q = F.p(...b); const l = Math.hypot(q[0] - p[0], q[1] - p[1]); const ux = (q[0] - p[0]) / l; const uz = (q[1] - p[1]) / l; const n = Math.ceil(l / 1.8); for (let i = 0; i <= n; i++) B.box(p[0] + ux * l * (i / n), p[1] + uz * l * (i / n), ux, uz, 0.06, 0.06, y, y + 1.02, GRAU); B.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ux, uz, l, 0.08, y + 1.0, y + 1.06, HELL, 'hP', true); for (const h of [0.35, 0.65]) B.box((p[0] + q[0]) / 2, (p[1] + q[1]) / 2, ux, uz, l, 0.03, y + h, y + h + 0.03, GRAU, 'hD', true); railCollider(colliders, p, q, y, y, 1.05); };
  function pool(F, u, v, w, d, y, spa) {
    const P = F.rect(u, v, w, d); const O = F.rect(u, v, w + 0.8, d + 0.8);
    B.cap(P, y + 0.07, 'hW', rgb('#49b3c9'));
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; B.quad('hP', V(O[j], y + 0.12), V(O[i], y + 0.12), V(P[i], y + 0.12), V(P[j], y + 0.12), HELL); B.quad('hP', V(O[j], y), V(O[i], y), V(O[i], y + 0.12), V(O[j], y + 0.12), tone(HELL, 0.9)); B.quad('hP', V(P[i], y + 0.05), V(P[j], y + 0.05), V(P[j], y + 0.12), V(P[i], y + 0.12), tone(HELL, 0.8)); }
    for (const k of [-1, 1]) { const q = F.p(u + w / 2 - 0.5, v + k * 0.28); B.cyl(q[0], q[1], 0.03, 0.03, y, y + 0.8, 5, rgb('#d5dadd'), 'hD'); }
    if (spa) { const c = F.p(u - w / 2 - 2.1, v); prism(ngon(c[0], c[1], 1.35, 14), y, y + 0.55, rgb('#b9b0a0'), { hit: true }); B.cap(ngon(c[0], c[1], 1.1, 14), y + 0.57, 'hW', rgb('#5fc0d2')); }
  }
  const cypress = (F, u, v, y, k = 1) => { const p = F.p(u, v); const c = tone(rgb('#2f5436'), rnd(0.9, 1.15)); B.cyl(p[0], p[1], 0.12, 0.1, y, y + 0.5, 5, HOLZ, 'hP', false); B.cyl(p[0], p[1], 0.62 * k, 0.72 * k, y + 0.4, y + 1.7 * k, 7, c, 'hP', false); B.cyl(p[0], p[1], 0.72 * k, 0.05, y + 1.7 * k, y + 5.6 * k, 7, c); colliders.push({ minX: p[0] - 0.25, maxX: p[0] + 0.25, minZ: p[1] - 0.25, maxZ: p[1] + 0.25, minY: y - 1, maxY: y + 4 * k, cam: false }); };
  const palm = (F, u, v, y) => { const p = F.p(u, v); out.sandPalms.push([p[0], p[1], rnd(0.7, 1.0), y]); };
  const bush = (F, u, v, y, c = HECKE) => { const p = F.p(u, v); const r = rnd(0.5, 0.85); B.cyl(p[0], p[1], r * 0.8, r, y, y + r * 0.7, 7, tone(c, 0.9), 'hP', false); B.cyl(p[0], p[1], r, r * 0.35, y + r * 0.7, y + r * 1.5, 7, tone(c, 1.05)); };
  const garageDoor = (F, u, v, w, y, c) => { const p = F.p(u, v); B.box(p[0], p[1], F.c, F.s, w, 0.1, y + 0.02, y + 2.45, c); for (let i = 1; i < 5; i++) { const q = F.p(u, v - 0.05); B.box(q[0], q[1], F.c, F.s, w - 0.1, 0.03, y + i * 0.49, y + i * 0.49 + 0.03, tone(c, 0.7), 'hD'); } };
  const door = (F, u, v, y, c, side = -1) => { const p = F.p(u, v); B.box(p[0], p[1], F.c, F.s, 1.5, 0.1, y, y + 2.5, tone(HELL, 0.9)); const q = F.p(u, v + side * 0.05); B.box(q[0], q[1], F.c, F.s, 1.15, 0.1, y + 0.02, y + 2.35, c); const k = F.p(u + 0.42, v + side * 0.13); B.box(k[0], k[1], F.c, F.s, 0.05, 0.08, y + 0.8, y + 1.7, GOLD, 'hD'); };
  const hipRoof = (F, u, v, w, d, y, rise, c, wall) => { const o = 0.7; const Q = F.rect(u, v, w, d); B.gable(w >= d ? Q : [Q[1], Q[2], Q[3], Q[0]], y, rise, c, wall, { over: o, hip: Math.min(w, d) * 0.48, side: o }); };

  // -------------------------------------------------------------- Häuser: S = 1: Aussicht hinten (+v), −1: Aussicht zur Straße
  const TYPES = [
    /** Weiße Würfel: gläsernes Erdgeschoss, versetztes Obergeschoss mit Balkon */
    function modern(F, S, u, v, y, w) {
      const wood = rgb('#9a6b43'); const white = pick(['#f4f2ec', '#e9e6de', '#f7f5f0']); const c = rgb(white);
      const f = (road, view) => (S > 0 ? [road, 'wand', view, 'wand'] : [view, 'wand', road, 'wand']);
      body(F, u, v, w, 9.5, y, y + 3.4, f('wand', 'glas'), c, { top: [0.5, 0.3, HELL] });
      body(F, u + w * 0.12, v + S * 1.6, w * 0.66, 9, y + 3.7, y + 6.9, f('fenster', 'glas'), c, { top: [0.7, 0.32, HELL] });
      const bv = v + S * (1.6 + 4.5 + 1.1); slab(F, u + w * 0.12, bv, w * 0.66, 2.2, y + 3.45, y + 3.7, HELL, true); // Balkon
      const q = [u + w * 0.12 - w * 0.33, u + w * 0.12 + w * 0.33]; glassRail(F, [q[0], bv + S * 1.0], [q[1], bv + S * 1.0], y + 3.7);
      for (const k of q) post(F, k - Math.sign(k - u) * 0.3, bv + S * 0.8, y, y + 3.45, 0.13);
      { const p = F.p(u - w * 0.3, v - S * 4.78); B.box(p[0], p[1], F.c, F.s, w * 0.3, 0.12, y, y + 3.4, wood); for (let i = 0; i < 9; i++) { const e = F.p(u - w * 0.44 + (i * w * 0.28) / 8, v - S * 4.86); B.box(e[0], e[1], F.c, F.s, 0.05, 0.05, y, y + 3.4, tone(wood, 0.7), 'hD'); } }
      door(F, u - w * 0.05, v - S * 4.82, y, DUNKEL, -S);
      return { wall: c, roof: null };
    },
    /** Mediterran: Putz, Ziegeldach, Bogengang, Türmchen */
    function toskana(F, S, u, v, y, w) {
      const c = rgb(pick(['#efdcb6', '#eac9a0', '#f0e4cc', '#e2b592'])); const t = rgb(pick(['#a65a3c', '#b4663f', '#93503a']));
      const f = ['fenster', 'fenster', 'fenster', 'fenster'];
      body(F, u, v, w, 10, y, y + 6.2, f, c); hipRoof(F, u, v, w, 10, y + 6.2, 2.5, t, c);
      B.ledge(F.rect(u, v, w, 10), y + 3.05, 0.16, 0.1, HELL);
      const tw = 5; const tu = u + w / 2 - 1.2; const tv = v - S * 2.6; body(F, tu, tv, tw, tw, y, y + 9.4, f, tone(c, 1.03)); spire(F.rect(tu, tv, tw + 1.2, tw + 1.2), y + 9.4, 2.1, t, 'hT'); B.under(F.rect(tu, tv, tw + 1.2, tw + 1.2), y + 9.39, tone(c, 0.75));
      // Bogengang zur Aussicht
      const av = v + S * 6.6; const n = Math.floor((w - 4) / 3); const x0 = u - 1.4 - (n * 3) / 2;
      const p0 = F.p(x0, av); const p1 = F.p(x0 + n * 3, av); void p0; void p1;
      for (let i = 0; i <= n; i++) post(F, x0 + i * 3, av, y, y + 2.9, 0.24, HELL);
      slab(F, u - 1.4, v + S * 5.9, n * 3 + 0.8, 2.2, y + 2.9, y + 3.3, c, true); { const Q = F.rect(u - 1.4, v + S * 5.8, n * 3 + 1.2, 2.6); const hi = S > 0 ? [Q[0], Q[1]] : [Q[2], Q[3]]; const lo = S > 0 ? [Q[2], Q[3]] : [Q[0], Q[1]]; B.quad('hT', V(lo[0], y + 3.25), V(lo[1], y + 3.25), V(hi[0], y + 4.1), V(hi[1], y + 4.1), t, [0, 0, n * 1.25, 0, n * 1.25, 1.1, 0, 1.1]); }
      door(F, u - 1, v - S * 5.02, y, rgb('#5a3a26'), -S);
      return { wall: c, roof: t };
    },
    /** Terrassenhaus aus Sichtbeton und Holz, begrünte Dächer */
    function terrassen(F, S, u, v, y, w) {
      const c = rgb(pick(['#bdb8ae', '#cfcac0'])); const wood = rgb('#8a5f3c'); const g = rgb('#5f7f45');
      const f = (road, view) => (S > 0 ? [road, 'glas', view, 'wand'] : [view, 'glas', road, 'wand']);
      body(F, u, v, w, 10.5, y, y + 3.3, f('wand', 'glas'), c, { top: [0.9, 0.4, c] });
      B.cap(F.rect(u, v, w + 1.2, 11.7), y + 3.74, 'hP', g);
      body(F, u - w * 0.14, v - S * 1.6, w * 0.6, 7, y + 3.7, y + 6.8, f('band', 'glas'), wood, { top: [0.9, 0.35, c] });
      B.cap(F.rect(u - w * 0.14, v - S * 1.6, w * 0.6 + 1.2, 8.2), y + 7.19, 'hP', g);
      for (let i = 0; i < 6; i++) bush(F, u + w * 0.24 + (i % 3) * 1.5, v + S * (i < 3 ? 3.4 : 4.6), y + 3.7, pick([HECKE, rgb('#7a8f4a')]));
      glassRail(F, [u - w / 2 - 0.5, v + S * 5.8], [u + w / 2 + 0.5, v + S * 5.8], y + 3.72);
      { const p = F.p(u + w * 0.2, v - S * 5.32); B.box(p[0], p[1], F.c, F.s, w * 0.34, 0.14, y, y + 3.3, wood); }
      door(F, u - w * 0.08, v - S * 5.34, y, wood, -S);
      return { wall: c, roof: null };
    },
    /** Landhaus: Klinker, steiles Schieferdach, Erker und Säulenvordach */
    function landhaus(F, S, u, v, y, w) {
      const c = rgb(pick(['#a9674d', '#c9a588', '#b98d70'])); const t = rgb(pick(['#4a5058', '#565b60', '#6a5248'])); const k = ['klinker', 'klinker', 'klinker', 'klinker'];
      body(F, u, v, w, 9.5, y, y + 6, k, c); hipRoof(F, u, v, w, 9.5, y + 6, 4.4, t, c);
      B.ledge(F.rect(u, v, w, 9.5), y + 5.7, 0.35, 0.22, HELL); B.ledge(F.rect(u, v, w, 9.5), y - 0.02, 0.5, 0.12, STEIN);
      const gu = u + w * 0.27; const gv = v + S * 4.4; body(F, gu, gv, 5.4, 4, y, y + 6, k, c); { const Q = F.rect(gu, gv, 5.4, 4); B.gable(S > 0 ? [Q[1], Q[2], Q[3], Q[0]] : [Q[3], Q[0], Q[1], Q[2]], y + 6, 3.2, t, c, { over: 0.35, side: 0.4 }); }
      slab(F, u, v - S * 5.7, 4.6, 2.2, y + 3, y + 3.35, HELL, true); for (const e of [-2, 2]) post(F, u + e, v - S * 6.6, y, y + 3, 0.16);
      for (const e of [-0.36, 0.3]) { const p = F.p(u + e * w, v); B.box(p[0], p[1], F.c, F.s, 1.1, 0.8, y + 8, y + 12, tone(c, 0.85)); B.box(p[0], p[1], F.c, F.s, 1.3, 1, y + 12, y + 12.2, STEIN); out.chimneys.push([p[0], y + 12.3, p[1]]); }
      door(F, u, v - S * 4.82, y, rgb('#33503f'), -S);
      return { wall: c, roof: t };
    },
  ];

  function villa(l, i) {
    const { F, w, d, y } = l; const S = l.down ? 1 : -1; const f = -d / 2;
    const hv = l.down ? f + 8.6 : d / 2 - 7.4;               // Haus
    const gu = l.drive; const hw = Math.min(20, w - 16.5); const hu = Math.min(w / 2 - hw / 2 - 1.6, gu + 4.6 + hw / 2 + 0.4);
    B.at(F.cx, F.cz);
    const type = TYPES[i % 4]; const h = type(F, S, hu, hv, y, hw);
    // Garage neben dem Haus
    const gv = l.down ? hv + 0.4 : hv; const gd = 6.4; const gw = 7.6;
    const P = body(F, gu, gv, gw, gd, y, y + 3, ['wand', 'wand', 'wand', 'wand'], h.wall); void P;
    if (h.roof) hipRoof(F, gu, gv, gw, gd, y + 3, 1.7, h.roof, h.wall); else slab(F, gu, gv, gw + 0.7, gd + 0.7, y + 3, y + 3.28, HELL, true);
    for (const e of [-1.85, 1.85]) garageDoor(F, gu + e, gv - gd / 2 - 0.04, 3.2, y, pick([rgb('#f0eee8'), DUNKEL, rgb('#8a6a48')]));
    // Einfahrt und Wege
    const gf = gv - gd / 2; level('cApron', F.rect(gu, (f + gf) / 2, gw + 0.4, gf - f), y + 0.03, 4);
    const nd = S > 0 ? hv - 4.9 : hv + 4.9; void nd;
    level('cSlab', F.rect(hu, l.down ? (f + hv - 4.7) / 2 : hv - 6.4, l.down ? 2.4 : hw + 2, l.down ? hv - 4.7 - f : 4.2), y + 0.03, 3);
    // Terrasse mit Pool zur Aussicht
    const pv = S * (d / 2 - 4.7); const pu = l.down ? hu - 1 : hu + 1; const pw = Math.min(11, hw - 4);
    level('cSlab', F.rect(pu, l.down ? (hv + 4.7 + d / 2 - 1.2) / 2 : pv, l.down ? hw + 3 : pw + 6, l.down ? d / 2 - 1.2 - hv - 4.7 : 7), y + 0.035, 3);
    pool(F, pu, pv, pw, 4.2, y + 0.03, i % 3 === 0);
    for (const e of [-1, 1]) { const q = F.p(pu + e * (pw / 2 - 1.4), pv - S * 3.4); live.props.push([`liege${i % 3}`, q[0], q[1], Math.atan2(-F.s * S, F.c * S), y + 0.03]); }
    { const q = F.p(pu + pw / 2 + 2.4, pv - S * 2.6); live.props.push(['tisch', q[0], q[1], rnd(0, 3), y + 0.03]); }
    // Einfriedung: Mauer mit Hecke zur Straße, Hecken an den Seiten, Geländer an der Hangkante
    const wallC = tone(h.wall, 0.95); const go = 4.1; const gate = [gu - go, gu + go];
    wallRow(F, [-w / 2 + 0.3, f + 0.3], [gate[0], f + 0.3], y, 1.5, 0.36, wallC, STEIN); wallRow(F, [gate[1], f + 0.3], [w / 2 - 0.3, f + 0.3], y, 1.5, 0.36, wallC, STEIN);
    for (const e of gate) { const p = F.p(e, f + 0.3); prism(F.rect(e, f + 0.3, 0.6, 0.6), y, y + 1.95, wallC, { hit: true }); B.cyl(p[0], p[1], 0.17, 0.2, y + 1.95, y + 2.3, 6, rgb('#ffe9bd'), 'hG'); B.cyl(p[0], p[1], 0.26, 0.02, y + 2.3, y + 2.45, 6, DUNKEL); }
    wallRow(F, [gate[1] + 0.8, f + 1.05], [w / 2 - 0.6, f + 1.05], y, l.down ? 2.0 : 1.3, 0.8, HECKE);
    for (const e of [-1, 1]) { wallRow(F, [e * (w / 2 - 0.55), f + 1], [e * (w / 2 - 0.55), d / 2 - 0.6], y, 1.55, 0.8, HECKE); }
    if (l.down) glassRail(F, [-w / 2 + 1, d / 2 - 0.35], [w / 2 - 1, d / 2 - 0.35], y); else wallRow(F, [-w / 2 + 1, d / 2 - 0.4], [w / 2 - 1, d / 2 - 0.4], y, 1.2, 0.5, STEIN);
    // Garten
    const med = i % 4 === 1; const far = S * (d / 2 - 2.4);
    for (const [u, v] of [[-w / 2 + 2.2, far], [w / 2 - 2.2, far], [-w / 2 + 2.2, 0], [w / 2 - 2, S * 4]]) { if (Math.abs(u - gu) < 5 && !l.down) continue; (med || R() < 0.4) ? cypress(F, u, v, y, rnd(0.8, 1.15)) : palm(F, u, v, y); }
    for (let k = 0; k < 7; k++) bush(F, l.down ? rnd(-w / 2 + 2, gu + 3) : rnd(gu + 6, w / 2 - 2), l.down ? rnd(2, d / 2 - 2) : rnd(f + 2, f + 2.8), y, pick([HECKE, rgb('#c86f8f'), rgb('#7a8f4a'), rgb('#d9a5b8')]));
    { const q = F.p(gate[1] + 1.4, f + 2.2); live.lamps.push([q[0], q[1], 0, y, 1]); const q2 = F.p(pu - pw / 2 - 1.6, pv - S * 2.8); live.lamps.push([q2[0], q2[1], 0, y, 1]); }
    { const c = F.p(gu + (i % 2 ? -1.85 : 1.85), l.down ? f + 2.6 : gf - 3.4); cars.push({ x: c[0], z: c[1], heading: Math.atan2(F.s, -F.c) + (i % 2 ? 0 : Math.PI), y }); } // Auto vor der Garage
  }

  // -------------------------------------------------------------- alle Terrassen
  for (const [i, l] of villas.lots.entries()) {
    const { F, w, d, y } = l;
    B.at(F.cx, F.cz);
    const Q = F.rect(0, 0, w, d);
    const lo = Math.min(...Q.map((p) => H(p[0], p[1])), H(...F.p(0, d / 2)), H(...F.p(0, -d / 2))) - 0.8;
    // Stützmauern
    for (let e = 0; e < 4; e++) { const p = Q[e]; const q = Q[(e + 1) % 4]; const base = Math.min(...[0, 0.25, 0.5, 0.75, 1].map((t) => H(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))) - 3.5; for (let t = y; t > base + 0.05; t -= 4.4) B.wall(p, q, Math.max(base, t - 4.4), t, { layer: G.stein[0], off: G.stein[1], plain: true, seed: 5, tint: rgb('#d6c9ad') }); }
    B.ledge(Q, y - 0.16, 0.16, 0.14, STEIN);
    for (let e = 1; e < 4; e++) { // Büsche am Mauerfuß
      const p = Q[e]; const q = Q[(e + 1) % 4]; const sl = Math.hypot(q[0] - p[0], q[1] - p[1]); const ux = (q[0] - p[0]) / sl; const uz = (q[1] - p[1]) / sl;
      for (let t = rnd(0.5, 3); t < sl; t += rnd(1.6, 5.5)) {
        const o = rnd(1.1, 2.2); const x = p[0] + ux * t + uz * o; const z = p[1] + uz * t - ux * o; const g = H(x, z);
        if (y - g < 1.6 || villas.road.closest(x, z).d < 9) continue;
        const r = rnd(0.7, 1.7); const c = pick([HECKE, rgb('#3f6236'), rgb('#5b7a3c'), rgb('#6f8344')]);
        B.cyl(x, z, r * 0.75, r, g - 0.6, g + r * 0.6, 6, tone(c, 0.85), 'hP', false); B.cyl(x, z, r, r * 0.3, g + r * 0.6, g + r * 1.6, 6, c);
      }
    }
    solid(Q, lo - 1, y, { map: false });
    const land = l.id === 'aussicht' || l.id === 'sternwarte';
    level(land ? 'cSlab' : 'cLawn', Q, y, land ? 3 : 5);
    for (const r of l.ramps) baueEinfahrt({ bag, B, colliders, H, V, tone, railCollider }, l, r, rgb('#b9ad95'));
    if (l.id === 'aussicht') viewpoint(l); else if (l.id === 'sternwarte') observatory(l); else villa(l, i);
  }
  parapets();
  planting();

  /** Aussichtsplatz: Parkbuchten, Brüstung, Fernrohre, Kiosk */
  function viewpoint({ F, w, d, y }) {
    const e = d / 2 - 0.4;
    wallRow(F, [-w / 2 + 0.3, e], [w / 2 - 0.3, e], y, 0.95, 0.5, STEIN, HELL); for (const s of [-1, 1]) wallRow(F, [s * (w / 2 - 0.4), -d / 2 + 0.3], [s * (w / 2 - 0.4), e], y, 0.95, 0.5, STEIN, HELL);
    for (const s of [-1, 1]) wallRow(F, [s * 7.6, -d / 2 + 0.4], [s * (w / 2 - 0.8), -d / 2 + 0.4], y, 0.7, 0.7, HECKE);
    level('cApron', F.rect(0, -5.6, w - 2, 11.6), y + 0.025, 4);
    for (let i = 0; i <= 14; i++) { const u = -21 + i * 3; B.cap(F.rect(u, -1.4, 0.12, 4.8), y + 0.045, 'hD', HELL); if (i < 14 && [1, 4, 5, 8, 11].includes(i)) { const c = F.p(u + 1.5, -1.6); cars.push({ x: c[0], z: c[1], heading: Math.atan2(-F.s, F.c), y }); } }
    for (const u of [-24, -8, 8, 24]) { // Münzfernrohre
      const p = F.p(u, e - 1.1); B.cyl(p[0], p[1], 0.26, 0.2, y, y + 0.12, 8, DUNKEL); B.cyl(p[0], p[1], 0.07, 0.07, y + 0.1, y + 1.25, 7, GRUENSPAN); const q = F.p(u, e - 1.0); B.box(q[0], q[1], -F.s, F.c, 0.75, 0.3, y + 1.25, y + 1.55, GRUENSPAN, 'hP', true); const r = F.p(u, e - 0.55); B.box(r[0], r[1], -F.s, F.c, 0.2, 0.36, y + 1.28, y + 1.52, DUNKEL); colliders.push({ minX: p[0] - 0.2, maxX: p[0] + 0.2, minZ: p[1] - 0.2, maxZ: p[1] + 0.2, minY: y - 1, maxY: y + 1.5, cam: false });
    }
    for (const u of [-28, -19, -13, -3, 3, 13, 19, 28]) { const p = F.p(u, e - 2.6); live.props.push(['bench', p[0], p[1], Math.atan2(-F.s, F.c), y]); }
    for (const u of [-26, -10.5, 10.5, 26]) { const p = F.p(u, 3); live.lamps.push([p[0], p[1], 0, y, 1]); prism(F.rect(u + 2, 3, 1.8, 1.8), y, y + 0.6, STEIN, { hit: true }); const t = F.p(u + 2, 3); out.sandTrees.push([t[0], t[1], 0.8, y + 0.4]); }
    // Kiosk
    const K = [22, -9.2]; void K; body(F, 0, 4.6, 6, 3.2, y, y + 2.7, ['wand', 'wand', 'wand', 'wand'], rgb('#f0e6d0'), { top: [0.5, 0.2, GRUENSPAN] }); { const p = F.p(0, 4.6 - 1.66); B.box(p[0], p[1], F.c, F.s, 4.2, 0.1, y + 1.05, y + 2.25, rgb('#f1cb82'), 'hG'); const q = F.p(0, 4.6 - 1.95); B.box(q[0], q[1], F.c, F.s, 4.6, 0.6, y + 0.98, y + 1.05, HOLZ, 'hP', true); }
    for (const u of [-5.4, 5.4]) { const p = F.p(u, 5.6); live.props.push(['tisch', p[0], p[1], 0, y]); }
    for (const u of [-w / 2 + 2, w / 2 - 2]) { const p = F.p(u, e - 1.4); live.flags.push({ x: p[0], z: p[1], y, h: 8, fix: true }); }
    place('aussicht', 'Panoramablick', F.cx, F.cz, '🌆');
  }

  /** Sternwarte: Hauptkuppel, zwei kleine Kuppeln, Flügel mit Bogenfenstern */
  function observatory({ F, w, d, y }) {
    const v = 5; const f = y + 1.2; const wall = rgb('#efe9db'); const cop = rgb('#7fa596');
    prism(F.rect(0, v, 40, 14), y - 0.5, f, STEIN, { hit: true });
    kit.walls(F.rect(0, v + 1, 36, 9), f, f + 5.2, { tint: wall }); solid(F.rect(0, v + 1, 36, 9), f, f + 5.8); B.ledge(F.rect(0, v + 1, 36, 9), f + 4.9, 0.5, 0.4, HELL); B.cap(F.rect(0, v + 1, 36, 9), f + 5.4); B.parapet(F.rect(0, v + 1, 36, 9), f + 5.4, 0.5, HELL);
    const Q = F.rect(0, v + 1, 36, 9); for (const t of [0.1, 0.18, 0.26, 0.74, 0.82, 0.9]) { archWindow(Q[0], Q[1], t, 1.5, f + 0.9, f + 4.1); archWindow(Q[2], Q[3], t, 1.5, f + 0.9, f + 4.1); }
    const c = F.p(0, v); const D = ngon(c[0], c[1], 7.2, 24, F.rot); kit.walls(D, f, f + 9, { tint: wall }); solid(D, f - 1, f + 9); B.ledge(D, f + 5, 0.4, 0.3, HELL); B.ledge(D, f + 8.6, 0.6, 0.5, HELL);
    for (let i = 0; i < 24; i += 2) archWindow(D[i], D[i + 1], 0.5, 1.0, f + 5.9, f + 8.1, { proud: 0.05 });
    dome(c[0], c[1], 7.2, f + 9.2, 6.8, cop, { seg: 28, rings: 7 });
    { // Spalt mit Teleskop
      const dir = F.rot - Math.PI / 2 - 0.5; for (let j = 0; j < 7; j++) { const g = (a, s) => { const r = Math.cos(a) * 7.28; const x = Math.cos(dir) * r - Math.sin(dir) * s; const z = Math.sin(dir) * r + Math.cos(dir) * s; return [c[0] + x, f + 9.2 + Math.sin(a) * 6.88, c[1] + z]; }; const a0 = 0.12 + j * 0.19; const a1 = a0 + 0.19; B.quad('hP', g(a0, 0.95), g(a0, -0.95), g(a1, -0.95), g(a1, 0.95), DUNKEL); }
      const a = 0.72; kit.beam([c[0] + Math.cos(dir) * 3.6, f + 9.2 + 3.2, c[1] + Math.sin(dir) * 3.6], [c[0] + Math.cos(dir) * 7.9, f + 9.2 + 7.0, c[1] + Math.sin(dir) * 7.9], 0.5, rgb('#d9dde0')); void a;
    }
    for (const s of [-1, 1]) { const q = F.p(s * 15.4, v + 1); const E = ngon(q[0], q[1], 3.6, 16, F.rot); kit.walls(E, f, f + 6.6, { tint: wall }); B.ledge(E, f + 6.2, 0.45, 0.35, HELL); dome(q[0], q[1], 3.6, f + 6.7, 3.4, cop, { seg: 18, rings: 5 }); solid(E, f, f + 8); for (const i of [9, 11, 13]) archWindow(E[i], E[i + 1], 0.5, 0.8, f + 1.2, f + 4.2); }
    // Portal und Treppe
    columns(F, [-3.4, -1.2, 1.2, 3.4].map((u) => [u, v - 9.0]), f, f + 4.6, 0.32); slab(F, 0, v - 8.2, 9, 3, f + 4.6, f + 5.3, HELL, true); prism(F.rect(0, v - 8.3, 9.6, 3.4), y - 0.5, f, STEIN, { hit: true });
    { const q = F.p(0, v - 7.25); for (const e of [-0.62, 0.62]) { const k = F.p(e, v - 7.32); B.box(k[0], k[1], F.c, F.s, 1.18, 0.1, f + 0.03, f + 3.15, rgb('#8d6240')); for (const [a, b] of [[0.3, 1.3], [1.6, 2.8]]) { const m = F.p(e, v - 7.38); B.box(m[0], m[1], F.c, F.s, 0.72, 0.04, f + a, f + b, a > 1 ? rgb('#5b7685') : rgb('#a5774f'), 'hP'); } const g = F.p(e * 0.22, v - 7.42); B.box(g[0], g[1], F.c, F.s, 0.05, 0.08, f + 1.1, f + 1.7, GOLD, 'hP'); } B.box(q[0], q[1], F.c, F.s, 2.9, 0.06, f, f + 3.5, HELL); }
    for (let i = 0; i < 7; i++) { const P = F.rect(0, v - 10.15 - i * 0.34, 7, 0.36); const h = f - (i + 1) * 0.17; prism(P, y - 0.3, h, i % 2 ? HELL : tone(HELL, 0.95)); solid(P, y - 1, h); }
    for (const [u, v2] of [[-20, -10], [20, -10], [-10, -12], [10, -12]]) { const q = F.p(u, v2); live.props.push(['bench', q[0], q[1], Math.atan2(F.s, -F.c), y]); const q2 = F.p(u * 0.82, v2 + 1); live.lamps.push([q2[0], q2[1], 0, y, 1]); }
    for (const s of [-1, 1]) for (const u of [23, 20.6]) cypress(F, s * u, u === 23 ? 12 : -4, y, 1.1);
    level('cLawn', F.rect(16, -9, 12, 7), y + 0.03, 5); level('cLawn', F.rect(-4, -12, 6, 4), y + 0.03, 5); cypress(F, 13, -9, y); cypress(F, 19, -9, y);
    wallRow(F, [-w / 2 + 0.4, d / 2 - 0.4], [w / 2 - 0.4, d / 2 - 0.4], y, 1, 0.4, STEIN, HELL);
    live.beacons.push({ x: c[0], y: f + 16.6, z: c[1] });
    place('sternwarte', 'Sternwarte', F.cx, F.cz, '🔭');
  }

  /** Palmen an der Panoramastraße, Büsche und Bäume am Hang */
  function planting() {
    const r = villas.road;
    const free = (x, z, m) => !villas.lots.some((l) => { const dx = x - l.F.cx; const dz = z - l.F.cz; return Math.abs(dx * l.F.c + dz * l.F.s) < l.w / 2 + m && Math.abs(-dx * l.F.s + dz * l.F.c) < l.d / 2 + m + l.gap * 0.5; });
    const roadDist = (x, z) => { let b = 1e9; for (let i = 0; i < r.n; i += 3) b = Math.min(b, (r.x[i] - x) ** 2 + (r.z[i] - z) ** 2); return Math.sqrt(b); };
    for (const side of [-1, 1]) for (let i = 11; i < r.n - 9; i += 8) {
      const o = side * (r.hw[i] + 3.5); const x = r.x[i] - r.tz[i] * o; const z = r.z[i] + r.tx[i] * o;
      if (roadDist(x, z) < r.hw[i] + 2.4 || villas.inEinfahrt(x, z, 1.4)) continue;
      if (villas.lots.some((l) => { const dx = x - l.F.cx; const dz = z - l.F.cz; return Math.abs(dx * l.F.c + dz * l.F.s) < l.w / 2 + 0.5 && Math.abs(-dx * l.F.s + dz * l.F.c) < l.d / 2 + 0.4; })) continue;
      out.sandPalms.push([x, z, rnd(1.15, 1.55), H(x, z) - 0.1]);
    }
    for (let n = 0, k = 0; k < 2600 && n < 330; k++) {
      const x = rnd(-170, 560); const z = rnd(-800, -474);
      if (vnoiseLike(x, z) < 0.42) continue;
      const d = roadDist(x, z); if (d < 11 || !free(x, z, 3)) continue;
      const near = d < 70; const y = H(x, z);
      if (Math.abs(H(x + 2, z) - y) + Math.abs(H(x, z + 2) - y) > 3.4) continue;
      if (R() < (near ? 0.3 : 0.2)) { out.sandTrees.push([x, z, rnd(0.7, 1.15), y - 0.15]); n++; continue; }
      n++;
      const m = 1 + ((R() * 3) | 0); const c = pick([HECKE, rgb('#5d7340'), rgb('#7a8349'), rgb('#466238')]);
      B.at(x, z);
      for (let q = 0; q < m; q++) { const a = R() * TAU; const e = q ? rnd(1, 1.9) : 0; const px = x + Math.cos(a) * e; const pz = z + Math.sin(a) * e; const s = rnd(0.7, 1.5); const g = H(px, pz) - 0.25; B.cyl(px, pz, s * 0.8, s, g, g + s * 0.75, 6, tone(c, 0.88), 'hP', false); B.cyl(px, pz, s, s * 0.3, g + s * 0.75, g + s * 1.45, 6, tone(c, 1.06)); }
    }
  }
  /** ruhiges Rauschen für Buschgruppen */
  function vnoiseLike(x, z) { return 0.5 + 0.25 * Math.sin(x * 0.031 + 1.7 * Math.sin(z * 0.021)) + 0.25 * Math.sin(z * 0.043 + 1.3 * Math.sin(x * 0.027 + 2)); }

  /** Bruchsteinmauer an der Talseite, wo kein Grundstück liegt */
  function parapets() {
    const r = villas.road; const step = 3; const c = rgb('#b9ad95');
    const taken = (x, z) => villas.inEinfahrt(x, z, 0.6) || villas.lots.some((l) => { const dx = x - l.F.cx; const dz = z - l.F.cz; return Math.abs(dx * l.F.c + dz * l.F.s) < l.w / 2 + 0.6 && Math.abs(-dx * l.F.s + dz * l.F.c) < l.d / 2 + l.gap; });
    for (const side of [-1, 1]) for (let i = 14; i + step < r.n - 12; i += step) {
      const at = (k, o) => [r.x[k] - r.tz[k] * o * side, r.z[k] + r.tx[k] * o * side];
      const j = i + step; const a = at(i, r.hw[i] + 3.0); const b = at(j, r.hw[j] + 3.0); const far = at(i, r.hw[i] + 12);
      if (H(far[0], far[1]) > r.y[i] - 2.4 || taken(a[0], a[1]) || taken(b[0], b[1])) continue;
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (l < 0.5) continue;
      const ga = Math.min(r.y[i], H(a[0], a[1])) - 0.7; const gb = Math.min(r.y[j], H(b[0], b[1])) - 0.7;
      const ya = r.y[i]; const yb = r.y[j]; const nx = ((b[1] - a[1]) / l) * 0.2; const nz = (-(b[0] - a[0]) / l) * 0.2; const k = tone(c, rnd(0.92, 1.06)); const t = 0.8;
      const A = [a[0] - nx, a[1] - nz]; const A2 = [a[0] + nx, a[1] + nz]; const Z = [b[0] - nx, b[1] - nz]; const Z2 = [b[0] + nx, b[1] + nz];
      B.quad('hP', V(A, ga), V(Z, gb), V(Z, yb + t), V(A, ya + t), k); B.quad('hP', V(Z2, gb), V(A2, ga), V(A2, ya + t), V(Z2, yb + t), k); for (const [e1, e2, y0, y1] of [[A2, A, ga, ya], [Z, Z2, gb, yb]]) B.quad('hP', V(e1, y0), V(e2, y0), V(e2, y1 + t), V(e1, y1 + t), k); B.quad('hP', V(A, ya + t), V(Z, yb + t), V(Z2, yb + t), V(A2, ya + t), tone(k, 1.12));
      railCollider(colliders, a, b, ya, yb, t, { hw: 0.2 });
    }
  }
  live.cars = cars;
  void TAU; void WASSER;
}
