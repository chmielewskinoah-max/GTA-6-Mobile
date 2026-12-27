import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';

// Stückgut für Pier, Lagerhalle und Regale: Paletten mit verschiedener Ladung, große Holzkisten, Fässer,
// Holzbündel, Rohrstapel, Stahlrollen, Säcke. Höhen (y) sind Weltmaße, die Achse (ux, uz) ist frei.

const KARTON = ['#b98f5c', '#a97f4e', '#c39c6b'].map(rgb); const SACK = ['#b9a47c', '#a8977a', '#c6b48c'].map(rgb);
const HOLZ = tone0(rgb('#f2cf9a'), 1.3); // das Holzbild ist dunkel
const FASS = [FARBE.blau, FARBE.rot, rgb('#3c6b4c'), FARBE.gelb, FARBE.schwarz]; const FOLIE = ['#aebcc4', '#93a7b4', '#c2c8c6'].map(rgb);

function tone0(c, k) { return c.map((v) => v * k); }

export function gutKit({ B, colliders, tone, rnd, pick }, T) {
  const NAH = { key: 'hDH' };
  const hit = (x, z, ux, uz, l, w, y0, y1, e = {}) => { const a = (Math.abs(ux) * l + Math.abs(uz) * w) / 2; const b = (Math.abs(uz) * l + Math.abs(ux) * w) / 2; colliders.push({ minX: x - a, maxX: x + a, minZ: z - b, maxZ: z + b, minY: y0, maxY: y1, cam: false, ...e }); };

  /** Palette mit Ladung. art: kartons, saecke, faesser, folie, kiste, leer; h = Höhe der Ladung */
  function palette(x, y, z, art = 'kartons', h = 1.0, { ux = 1, uz = 0, fest = true, key = 'hH', name = 'glatt' } = {}) {
    B.at(x, z); const H = tone(HOLZ, rnd(0.8, 1.05)); const o = { key };
    const at = (u, v) => [x + ux * u - uz * v, z + uz * u + ux * v];
    const box = (u, v, l, w, y0, y1, c, n = name, e = o) => { const p = at(u, v); T.block(n, p[0], p[1], ux, uz, l, w, y + y0, y + y1, c, e); };
    for (const v of [-0.4, 0, 0.4]) box(0, v, 1.2, 0.1, 0, 0.1, H, 'holz', NAH);
    box(0, 0, 1.2, 0.9, 0.1, 0.145, H, 'holz', { key, bottom: true });
    const t = 0.145;
    if (art === 'kartons') { const n = Math.max(1, Math.round(h / 0.34)); const c = pick(KARTON); for (let i = 0; i < n; i++) { const k = 0.34; const s = rnd(-0.02, 0.02); box(s, s, 1.14, 0.86, t + i * k, t + (i + 1) * k - 0.012, tone(c, rnd(0.92, 1.06))); } box(0, 0, 0.07, 0.88, t, t + n * 0.34 - 0.004, tone(c, 1.25), name, NAH); }
    else if (art === 'saecke') { const n = Math.max(1, Math.round(h / 0.17)); const c = pick(SACK); for (let i = 0; i < n; i++) for (const s of [-1, 1]) if (i % 2) box(0, s * 0.215, 1.12, 0.41, t + i * 0.17, t + i * 0.17 + 0.155, tone(c, rnd(0.9, 1.05)), 'glatt'); else box(s * 0.285, 0, 0.55, 0.84, t + i * 0.17, t + i * 0.17 + 0.155, tone(c, rnd(0.9, 1.05)), 'glatt'); }
    else if (art === 'faesser') { const c = pick(FASS); for (const [a, b] of [[-0.3, -0.22], [0.3, -0.22], [-0.3, 0.22], [0.3, 0.22]]) { const p = at(a, b); fass(p[0], y + t, p[1], c, { r: 0.215, h: 0.74, fest: false, key }); } }
    else if (art === 'folie') { const c = pick(FOLIE); box(0, 0, 1.12, 0.84, t, t + h, c, 'glatt'); for (let i = 1; i < 5; i++) box(0, 0, 1.135, 0.855, t + (h * i) / 5, t + (h * i) / 5 + 0.03, tone(c, 1.14), 'glatt', NAH); }
    else if (art === 'kiste') { box(0, 0, 1.1, 0.84, t, t + h, tone(HOLZ, rnd(0.85, 1)), 'holz'); for (const s of [-1, 1]) box(s * 0.46, 0, 0.09, 0.88, t, t + h + 0.02, tone(HOLZ, 0.8), 'holz', NAH); }
    if (fest) hit(x, z, ux, uz, 1.2, 0.9, y - 1, y + t + (art === 'leer' ? 0 : art === 'faesser' ? 0.74 : h));
  }
  function fass(x, y, z, c = pick(FASS), { r = 0.29, h = 0.88, fest = true, key = 'hH' } = {}) {
    B.at(x, z); T.drum('stahl', x, z, [[r, y], [r, y + h * 0.33], [r * 1.05, y + h * 0.35], [r, y + h * 0.37], [r, y + h * 0.64], [r * 1.05, y + h * 0.66], [r, y + h * 0.68], [r, y + h], [r * 0.92, y + h - 0.02], [0, y + h - 0.02]], 12, c, { key });
    if (fest) hit(x, z, 1, 0, 2 * r, 2 * r, y - 1, y + h);
  }
  /** Seekiste aus Brettern mit Rahmen, l × w × h */
  function kiste(x, y, z, l, w, h, { ux = 1, uz = 0, nr = null } = {}) {
    B.at(x, z); const c = tone(HOLZ, rnd(0.82, 1.05)); const d = tone(c, 0.82); const at = (u, v) => [x + ux * u - uz * v, z + uz * u + ux * v];
    for (const u of [-l * 0.36, 0, l * 0.36]) { const p = at(u, 0); T.block('holz', p[0], p[1], ux, uz, 0.14, w, y, y + 0.12, d, { bottom: true }); }
    T.block('holz', x, z, ux, uz, l, w, y + 0.12, y + h, c, { bottom: true });
    for (const s of [-1, 1]) for (const v of [-1, 1]) { const p = at(s * (l / 2 - 0.05), v * (w / 2 - 0.05)); T.block('holz', p[0], p[1], ux, uz, 0.16, 0.16, y + 0.1, y + h + 0.02, d); }
    for (const v of [-1, 1]) { for (const k of [0.12, h - 0.14]) { const p = at(0, v * (w / 2 + 0.01)); T.block('holz', p[0], p[1], ux, uz, l, 0.05, y + k, y + k + 0.14, d, NAH); }
      const e = v * (w / 2 + 0.03); const p = (u, k) => { const q = at(u, e); return [q[0], y + k, q[1]]; }; T.balken('holz', p(-l / 2 + 0.1, 0.24), p(l / 2 - 0.1, h - 0.14), 0.03, 0.13, d, NAH); }
    if (nr !== null) for (const v of [-1, 1]) { const p = at(-l * 0.22, v * (w / 2 + 0.065)); T.decal('kiste', [p[0], y + h * 0.6, p[1]], [ux * v, 0, uz * v], [0, 1, 0], 0.84, 0.62); T.number(nr, [at(l * 0.24, v * (w / 2 + 0.065))[0], y + h * 0.6, at(l * 0.24, v * (w / 2 + 0.065))[1]], [ux * v, 0, uz * v], [0, 1, 0], 0.4, [0.16, 0.14, 0.13]); }
    hit(x, z, ux, uz, l, w, y - 1, y + h, { cam: h > 1.8 });
  }
  /** Bündel aus Kanthölzern, l lang, n × m Hölzer; mit Spannbändern */
  function holz(x, y, z, l, { ux = 1, uz = 0, n = 6, m = 4, d = 0.2 } = {}) {
    B.at(x, z); const at = (u, v) => [x + ux * u - uz * v, z + uz * u + ux * v]; const w = n * d;
    for (const u of [-l * 0.36, l * 0.36]) { const p = at(u, 0); T.block('holz', p[0], p[1], ux, uz, 0.12, w, y, y + 0.1, tone(HOLZ, 0.7)); }
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { if (i && i < n - 1 && k < m - 1) continue; const p = at(rnd(-0.09, 0.09), (i - (n - 1) / 2) * d); T.block('holz', p[0], p[1], ux, uz, l, d - 0.015, y + 0.1 + k * d, y + 0.1 + (k + 1) * d - 0.012, tone(HOLZ, rnd(1.0, 1.25)), { turn: Math.abs(uz) > 0.5 }); }
    for (const u of [-l * 0.3, l * 0.3]) { const p = at(u, 0); T.block('stahl', p[0], p[1], ux, uz, 0.05, w + 0.03, y + 0.09, y + 0.11 + m * d, FARBE.eisen, NAH); }
    hit(x, z, ux, uz, l, w, y - 1, y + 0.1 + m * d);
  }
  /** Rohre auf Lagerhölzern, zu einer Pyramide gestapelt */
  function rohre(x, y, z, l, { ux = 1, uz = 0, r = 0.26, n = 5, c = rgb('#7d8a8f') } = {}) {
    B.at(x, z); const at = (u, v) => [x + ux * u - uz * v, z + uz * u + ux * v];
    for (const u of [-l * 0.34, l * 0.34]) { const p = at(u, 0); T.block('holz', p[0], p[1], ux, uz, 0.16, n * 2 * r + 0.4, y, y + 0.12, tone(HOLZ, 0.7)); for (const s of [-1, 1]) { const q = at(u, s * (n * r + 0.1)); T.block('holz', q[0], q[1], ux, uz, 0.16, 0.12, y + 0.12, y + 0.34, tone(HOLZ, 0.7)); } }
    const lagen = Math.min(3, n - 1);
    for (let k = 0; k < lagen; k++) for (let i = 0; i < n - k; i++) {
      const v = (i - (n - k - 1) / 2) * 2 * r; const h = y + 0.12 + r + k * r * 1.732; const o = rnd(-0.12, 0.12); const a = at(-l / 2 + o, v); const b = at(l / 2 + o, v); const A = [a[0], h, a[1]]; const E = [b[0], h, b[1]];
      T.pipe('stahl', A, E, r * 0.99, 12, tone(c, rnd(0.92, 1.06)), { ends: false });
      for (const [q, s] of [[A, 1], [E, -1]]) { const f = [q[0] + ux * s * 0.02, h, q[2] + uz * s * 0.02]; T.pipe('stahl', f, [f[0] + ux * s * 0.01, h, f[2] + uz * s * 0.01], r * 0.97, 12, [0.06, 0.065, 0.07], { ends: true, key: 'hDH' }); T.ring('stahl', q, [ux, 0, uz], r * 0.93, r * 0.07, 12, 4, tone(c, 1.1)); }
    }
    hit(x, z, ux, uz, l, n * 2 * r, y - 1, y + 0.12 + 2 * r + (lagen - 1) * r * 1.732);
  }
  /** Stahlrolle (Coil), Achse quer */
  function rolle(x, y, z, { ux = 1, uz = 0, r = 0.75, w = 1.3 } = {}) {
    B.at(x, z); const c = rgb('#8d979b'); const a = [x - ux * w / 2, y + r + 0.1, z - uz * w / 2]; const b = [x + ux * w / 2, y + r + 0.1, z + uz * w / 2];
    T.pipe('stahl', a, b, r, 22, c, { ends: true });
    for (const [p, s] of [[a, -1], [b, 1]]) { T.pipe('stahl', p, [p[0] + ux * s * 0.012, p[1], p[2] + uz * s * 0.012], r * 0.42, 16, [0.05, 0.055, 0.06], { ends: true }); for (const k of [0.6, 0.8]) T.ring('stahl', [p[0] + ux * s * 0.004, p[1], p[2] + uz * s * 0.004], [ux, 0, uz], r * k, 0.012, 20, 3, tone(c, 0.7)); }
    for (const s of [-1, 1]) T.block('holz', x - uz * s * r * 0.55, z + ux * s * r * 0.55, ux, uz, w, 0.16, y, y + 0.24, tone(HOLZ, 0.7)); T.ring('stahl', [x, y + r + 0.1, z], [ux, 0, uz], r + 0.005, 0.02, 22, 4, FARBE.eisen);
    hit(x, z, ux, uz, w, 1.7 * r, y - 1, y + 2 * r + 0.1);
  }
  return { palette, fass, kiste, holz, rohre, rolle, hit };
}
