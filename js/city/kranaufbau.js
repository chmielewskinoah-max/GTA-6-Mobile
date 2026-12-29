import { rgb } from './builder.js';
import { FARBE } from './hafenteile.js';

// Oberer Teil des alten Drehkrans zum Hineingehen: Maschinenhaus (Motor, Seiltrommel, Stromerzeuger, Werkbank) und
// Fahrerkabine (Stuhl, Steuerhebel, Anzeigen). Alles in Kran-Koordinaten u (zum Ausleger), v (quer), h (über dem Kai);
// p(u, v, h) rechnet um – wer den Kran später dreht, braucht nur dieses p. Türen und Stuhl bedient js/drehkran.js.

/** Außenmaße (innen gleich, abzüglich der dünnen Wände); tuer = Öffnung [v0, v1], hoch = bis zur Decke */
export const HAUS = { u0: -7.05, u1: -1.85, v: 1.65, tuer: [-1.2, -0.3], hoch: 3.1 };
export const KABINE = { u0: 1.2, u1: 3.8, v0: 1.35, v1: 3.55, tuer: [1.46, 2.36], hoch: 2.35, stuhl: [2.42, 2.45], sitz: 0.52 };
const TUER = 2.05; // Höhe der Türen

const NAH = { key: 'hDH' };
const ROST = rgb('#8a5a3c'); const ROST2 = rgb('#6f4228'); const CREME = rgb('#d9cfae'); const OLIV = rgb('#5d7263'); const HELL = rgb('#d6d3c0');
const GRAU = rgb('#7d868a'); const STAHL = rgb('#9aa2a5'); const DUN = rgb('#23282b'); const LEDER = rgb('#5d3b28'); const ROT = rgb('#b23a26'); const GELB = FARBE.gelb;

/** k: { kit, T, p, gb, gh, c, s, D0 (Höhe des Bodens über dem Kai), G (Kranfarbe) } */
export function buildAufbau(k) {
  const { kit, T, p, gb, gh, c, s, D0, G } = k; const { B, tone, live } = kit;
  const D = tone(G, 0.7); let raum = null; const im = (f) => { T.innen(true, raum); f(); T.innen(false); };
  const rohr = (a, b, r, col, seg = 8, e = NAH) => T.pipe('stahl', p(...a), p(...b), r, seg, col, e);
  const walze = (a, b, r, col, seg = 16, e = {}) => T.pipe('stahl', p(...a), p(...b), r, seg, col, { ends: true, ...e }); // liegende oder stehende Walze
  const latte = (name, a, b, w, h, col, e = NAH) => T.balken(name, p(...a), p(...b), w, h, col, e);
  const kugel = (u, v, h, r, col) => { const q = p(u, v, h); T.drum('glatt', q[0], q[2], [[0, q[1] - r], [r * 0.8, q[1] - r * 0.6], [r, q[1]], [r * 0.8, q[1] + r * 0.6], [0, q[1] + r]], 8, col, NAH); };
  const steh = (u, v, prof, col, seg = 10, name = 'stahl') => { const q = p(u, v, 0); T.drum(name, q[0], q[2], prof.map(([r, h]) => [r, q[1] + h]), seg, col, NAH); };
  const leucht = (u, v, l, w, h0, h1, col) => { const q = p(u, v, 0); B.box(q[0], q[2], c, s, l, w, q[1] + h0, q[1] + h1, col, 'hG', true); };
  const schild = (name, u, v, h, dir, w, hh, col) => T.decal(name, p(u, v, h), dir === 'u-' ? [-s, 0, c] : dir === 'u+' ? [s, 0, -c] : dir === 'v-' ? [-c, 0, -s] : [c, 0, s], [0, 1, 0], w, hh, col); // dir = wohin das Schild zeigt
  const scheibe = (a, b, h0, h1) => { const A = p(a[0], a[1], h0); const C = p(b[0], b[1], h0); const A2 = p(a[0], a[1], h1); const C2 = p(b[0], b[1], h1); const g = rgb('#a9c4cc'); B.quad('hX', A, C, C2, A2, g); B.quad('hX', C, A, A2, C2, g); };
  const raumZone = (u, v, hl, hw, dist, h1) => { const q = p(u, v, 0); (live.zones ||= []).push({ cx: q[0], cz: q[2], ux: c, uz: s, hl, hw, minY: q[1] + D0 - 0.4, maxY: q[1] + D0 + h1, dist }); };

  /**
   * Wandstück von (u0, v0) nach (u1, v1): außen Blech, innen gestrichen (unten dunkel, oben hell). n = Richtung nach innen.
   */
  function wand(u0, u1, v0, v1, h0, h1, n, { aussen = G, name = 'blech', sockel = 1.12, unten = OLIV, oben = HELL } = {}) {
    const u = (u0 + u1) / 2; const v = (v0 + v1) / 2; const l = Math.abs(u1 - u0) || 0.08; const w = Math.abs(v1 - v0) || 0.08;
    gb(name, u + n[0] * 0.04, v + n[1] * 0.04, l, w, D0 + h0, D0 + h1, aussen);
    im(() => { for (const [a, b, col] of [[h0, Math.min(h1, sockel), unten], [Math.max(h0, sockel), h1, oben]]) if (b - a > 0.01) gb('stahl', u + n[0] * 0.088, v + n[1] * 0.088, n[0] ? 0.016 : l, n[1] ? 0.016 : w, D0 + a, D0 + b, col); });
  }
  const voll = (u0, u1, v0, v1, h1, e = {}) => gh((u0 + u1) / 2, (v0 + v1) / 2, Math.max(0.14, u1 - u0), Math.max(0.14, v1 - v0), D0 - 0.05, D0 + h1, e);

  /** Fensteröffnung in einer Längswand (v fest): Rahmen, Kreuz, Glas */
  function fensterV(u, v, l, h0, h1, col, kreuz = true) {
    for (const h of [h0, h1]) gb('stahl', u, v, l + 0.12, 0.13, D0 + h - 0.035, D0 + h + 0.035, col); for (const q of [-1, 1]) gb('stahl', u + q * (l / 2 + 0.03), v, 0.07, 0.13, D0 + h0 - 0.035, D0 + h1 + 0.035, col);
    if (kreuz) gb('stahl', u, v, 0.035, 0.05, D0 + h0, D0 + h1, col, NAH); scheibe([u - l / 2, v], [u + l / 2, v], D0 + h0, D0 + h1);
  }

  /** Gitterlampe an der Decke */
  function lampe(u, v, h) { gb('stahl', u, v, 0.34, 0.15, h - 0.05, h, DUN, NAH); leucht(u, v, 0.28, 0.1, h - 0.11, h - 0.05, [1, 0.9, 0.68]); for (const i of [-0.1, 0, 0.1]) gb('stahl', u + i, v, 0.012, 0.16, h - 0.135, h - 0.05, GRAU, NAH); for (const i of [-0.05, 0.05]) gb('stahl', u, v + i, 0.32, 0.012, h - 0.135, h - 0.12, GRAU, NAH); }

  /** Anschlagleiste innen am Türrahmen: kein Lichtspalt, wenn die Tür zu ist */
  const falz = (u, [a, b], col) => { gb('stahl', u, (a + b) / 2, 0.03, b - a, D0 + TUER - 0.06, D0 + TUER + 0.01, col, NAH); for (const v of [a + 0.015, b - 0.015]) gb('stahl', u, v, 0.03, 0.045, D0, D0 + TUER, col, NAH); };
  falz(HAUS.u1 - 0.075, HAUS.tuer, CREME); falz(KABINE.u0 + 0.085, KABINE.tuer, tone(CREME, 0.86));
  maschinenhaus(); kabine();
  live.drehkran = { p: p(0, 0, D0), dir: Math.atan2(s, c), HAUS, KABINE, tuerHoch: TUER, teile: { haus: tuerblatt(HAUS.tuer[1] - HAUS.tuer[0], G, false), kabine: tuerblatt(KABINE.tuer[1] - KABINE.tuer[0], CREME, true) } };

  // ---------------------------------------------------------------- Türblatt um die Angel: +x vom Scharnier weg, Dicke um z = 0
  function tuerblatt(w, col, fenster) {
    return B.lose(() => {
      const bl = (x, z, l, d, y0, y1, f, e = {}) => T.block('stahl', x, z, 1, 0, l, d, y0, y1, f, { bottom: true, ...e }); const h = TUER - 0.03; const y = 0.025; const m = w / 2;
      const flaeche = (y0, y1, x0 = 0.01, x1 = w - 0.01) => bl((x0 + x1) / 2, 0, x1 - x0, 0.045, y0, y1, col);
      if (fenster) { flaeche(y, 1.0); flaeche(1.85, h); flaeche(1.0, 1.85, 0.01, 0.13); flaeche(1.0, 1.85, w - 0.13, w - 0.01); const a = [0.13, 1.0, 0]; const b = [w - 0.13, 1.0, 0]; const o = (q) => [q[0], 1.85, 0]; const g = rgb('#a9c4cc'); B.quad('hX', a, b, o(b), o(a), g); B.quad('hX', b, a, o(a), o(b), g); } else {
        flaeche(y, h); for (const z of [-1, 1]) { for (const [y0, y1] of [[0.14, 0.92], [1.06, 1.9]]) bl(m, z * 0.026, w - 0.2, 0.012, y0, y1, tone(col, 0.86), NAH); }
        for (let i = 0; i < 5; i++) for (const z of [-1, 1]) bl(m, z * 0.034, w - 0.36, 0.014, 0.28 + i * 0.1, 0.34 + i * 0.1, tone(col, 0.7), NAH); // Lüftungsschlitze
      }
      for (const z of [-1, 1]) { T.pipe('stahl', [w - 0.09, 1.02, z * 0.02], [w - 0.09, 1.02, z * 0.075], 0.013, 6, STAHL, NAH); T.pipe('stahl', [w - 0.09, 1.02, z * 0.075], [w - 0.22, 1.02, z * 0.075], 0.012, 6, STAHL, NAH); bl(w - 0.09, z * 0.026, 0.06, 0.01, 0.9, 1.12, tone(STAHL, 0.8), NAH); }
      for (const q of [0.25, 1.75]) T.pipe('stahl', [0, q, 0.02], [0, q + 0.14, 0.02], 0.02, 6, DUN, NAH); // Bänder
    });
  }

  // ---------------------------------------------------------------- Maschinenhaus
  function maschinenhaus() {
    const { u0, u1, v: V, tuer, hoch } = HAUS; const M1 = D0 + hoch; const um = (u0 + u1) / 2; const L = u1 - u0; const H = hoch;
    B.at(...[0, 2].map((i) => p(um, 0, 0)[i])); raum = [1.5, 1.38, 1.14];
    const FE = [-3.25, -5.35]; const fw = 1.1; // Fenster in beiden Längswänden
    for (const q of [-1, 1]) {
      const n = [0, -q]; const v = q * V; const kanten = [u1, FE[0] + fw / 2, FE[0] - fw / 2, FE[1] + fw / 2, FE[1] - fw / 2, u0];
      for (const i of [0, 2, 4]) wand(kanten[i + 1], kanten[i], v, v, 0, H, n); for (const f of FE) { wand(f - fw / 2, f + fw / 2, v, v, 0, 1.2, n); wand(f - fw / 2, f + fw / 2, v, v, 2.2, H, n); fensterV(f, v - q * 0.045, fw, 1.2, 2.2, CREME); }
      voll(u0, u1, v - 0.07, v + 0.07, H, { cam: true });
      schild('kran3', um, v + q * 0.008, D0 + 2.64, q > 0 ? 'v+' : 'v-', 2.7, 0.6);
    }
    wand(u0, u0, -V, V, 0, H, [1, 0]); voll(u0 - 0.07, u0 + 0.07, -V, V, H, { cam: true });
    wand(u1, u1, -V, tuer[0], 0, H, [-1, 0]); wand(u1, u1, tuer[1], V, 0, H, [-1, 0]); wand(u1, u1, tuer[0], tuer[1], TUER, H, [-1, 0]); voll(u1 - 0.07, u1 + 0.07, -V, tuer[0], H, { cam: true }); voll(u1 - 0.07, u1 + 0.07, tuer[1], V, H, { cam: true });
    for (const q of tuer) gb('stahl', u1 - 0.03, q + (q === tuer[0] ? -0.03 : 0.03), 0.14, 0.06, D0, D0 + TUER + 0.06, CREME); gb('stahl', u1 - 0.03, (tuer[0] + tuer[1]) / 2, 0.14, tuer[1] - tuer[0] + 0.12, D0 + TUER, D0 + TUER + 0.06, CREME); gb('streif', u1 + 0.0, (tuer[0] + tuer[1]) / 2, 0.16, tuer[1] - tuer[0], D0 - 0.02, D0 + 0.014, [1, 1, 1], NAH);
    for (const [u, v] of [[u0, -V], [u0, V], [u1, -V], [u1, V]]) gb('stahl', u, v, 0.12, 0.12, D0, M1, D); gb('stahl', um, V + 0.012, L, 0.04, D0, D0 + 0.22, D); gb('stahl', um, -V - 0.012, L, 0.04, D0, D0 + 0.22, D); gb('stahl', u0 - 0.012, 0, 0.04, 2 * V, D0, D0 + 0.22, D);
    schild('lasten', u1 + 0.012, 1.18, D0 + 1.5, 'u+', 0.62, 0.42);
    // Dach
    gb('stahl', um, 0, L + 0.5, 2 * V + 0.5, M1, M1 + 0.16, ROST); gb('stahl', um, 0, L, 0.5, M1 + 0.16, M1 + 0.3, ROST); gh(um, 0, L + 0.5, 2 * V + 0.5, M1, M1 + 0.18, { ceil: true });
    for (const v of [-0.8, 0.8]) for (let i = 0; i < 5; i++) gb('stahl', u0 - 0.03, v, 0.06, 1.1, D0 + 1.0 + i * 0.22, D0 + 1.14 + i * 0.22, D, NAH); // Lamellen hinten
    { const q = p(-5.2, -0.9, 0); T.drum('stahl', q[0], q[2], [[0.12, q[1] + M1 + 0.14], [0.12, q[1] + M1 + 1.0], [0.26, q[1] + M1 + 1.02], [0, q[1] + M1 + 1.2]], 10, ROST); }

    im(() => {
      // Boden (Riffelblech), Decke mit Trägern
      gb('deck', um, 0, L - 0.16, 2 * V - 0.16, D0, D0 + 0.012, rgb('#7b807c')); gb('stahl', um, 0, L - 0.1, 2 * V - 0.1, M1 - 0.02, M1 - 0.012, tone(HELL, 0.85)); for (const u of [-2.9, -4.3, -5.7]) gb('stahl', u, 0, 0.1, 2 * V - 0.16, M1 - 0.16, M1 - 0.02, tone(OLIV, 0.9));
      for (const [u, v, n] of [[-3.4, -0.55, 0], [-4.95, 0.35, 1], [-6.35, -0.7, 2]]) { const q = p(u, v, 0); T.decal(`oel${n}`, [q[0], q[1] + D0 + 0.016, q[2]], [c, 0, s], [s, 0, -c], 0.9, 0.7); }
    });
    lampe(-3.6, -0.55, M1 - 0.16); lampe(-5.7, -0.1, M1 - 0.16);
    im(() => { rohr([-1.95, -0.1, D0 + 2.75], [-6.9, -0.1, D0 + 2.86], 0.014, GRAU, 5); rohr([-2.2, 1.3, D0 + 1.9], [-2.2, 1.3, D0 + 2.8], 0.016, GRAU, 5); rohr([-2.2, 1.3, D0 + 2.8], [-2.2, -0.1, D0 + 2.8], 0.014, GRAU, 5); });
    im(winde); im(erzeuger); im(schaltschrank); im(werkbank); im(schrott);

    /** Hubwerk: Elektromotor, Kupplung, Getriebe, Seiltrommel auf gemeinsamem Rahmen */
    function winde() {
      const v = 0.72; const h = D0 + 0.62; const BLAU = rgb('#4f6b7a');
      for (const o of [-0.36, 0.36]) { gb('stahl', -4.45, v + o, 3.5, 0.12, D0 + 0.01, D0 + 0.05, ROST2); gb('stahl', -4.45, v + o, 3.5, 0.04, D0 + 0.05, D0 + 0.17, ROST2); gb('stahl', -4.45, v + o, 3.5, 0.12, D0 + 0.17, D0 + 0.2, ROST2); } for (const u of [-6.1, -5.0, -3.9, -2.8]) gb('stahl', u, v, 0.1, 0.72, D0 + 0.05, D0 + 0.18, ROST2, NAH);
      // Motor mit Kühlrippen, Lüfterhaube, Klemmkasten, Füßen
      walze([-3.42, v, h], [-2.8, v, h], 0.28, BLAU, 20); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2; const y = Math.sin(a) * 0.295; const o = Math.cos(a) * 0.295; if (y > 0.24) continue; latte('stahl', [-3.38, v + o, h + y], [-2.84, v + o, h + y], 0.016, 0.05, tone(BLAU, 0.85)); }
      walze([-2.8, v, h], [-2.62, v, h], 0.3, tone(BLAU, 0.8), 20); for (let i = 0; i < 4; i++) T.ring('stahl', p(-2.612, v, h), [c, 0, s], 0.07 + i * 0.06, 0.008, 18, 4, DUN, NAH); walze([-3.46, v, h], [-3.42, v, h], 0.31, tone(BLAU, 0.75), 20, NAH);
      gb('stahl', -3.1, v, 0.3, 0.24, h + 0.26, h + 0.42, tone(BLAU, 0.9)); gb('stahl', -3.1, v, 0.32, 0.26, h + 0.42, h + 0.44, tone(BLAU, 0.7), NAH); rohr([-3.0, v + 0.12, h + 0.34], [-2.9, 1.5, h + 0.5], 0.018, DUN, 6); for (const u of [-3.34, -2.9]) gb('stahl', u, v, 0.1, 0.62, D0 + 0.2, D0 + 0.4, tone(BLAU, 0.75));
      gb('stahl', -3.1, v - 0.285, 0.16, 0.012, h - 0.05, h + 0.05, STAHL, NAH); // Typenschild
      // Welle, Bremsscheibe mit Schutzhaube
      walze([-3.9, v, h], [-3.46, v, h], 0.055, STAHL, 10, NAH); walze([-3.66, v, h], [-3.58, v, h], 0.2, ROST, 18, NAH); gb('streif', -3.62, v, 0.22, 0.46, h + 0.0, h + 0.26, [1, 1, 1]);
      // Getriebe: Gehäuse mit Deckel, Schrauben, Ölauge
      gb('stahl', -4.2, v, 0.56, 0.62, D0 + 0.2, h + 0.06, OLIV); gb('stahl', -4.2, v, 0.64, 0.7, h + 0.06, h + 0.1, tone(OLIV, 0.8)); gb('stahl', -4.2, v, 0.5, 0.54, h + 0.1, h + 0.3, OLIV); gb('stahl', -4.2, v, 0.3, 0.3, h + 0.3, h + 0.34, tone(OLIV, 0.75), NAH); walze([-4.2, v, h + 0.34], [-4.2, v, h + 0.42], 0.035, GELB, 8, NAH);
      for (const a of [-0.28, -0.1, 0.1, 0.28]) for (const o of [-0.32, 0.32]) steh(-4.2 + a, v + o, [[0.016, h + 0.1], [0.016, h + 0.125], [0, h + 0.13]], STAHL, 6); walze([-4.05, v - 0.33, h - 0.12], [-4.05, v - 0.31, h - 0.12], 0.035, [0.9, 0.7, 0.2], 10, NAH);
      // Seiltrommel mit Bordscheiben, Seillagen, Lagerböcken und großem Zahnrad
      walze([-5.75, v, h + 0.05], [-4.75, v, h + 0.05], 0.27, tone(D, 0.9), 20); for (const u of [-5.8, -4.72]) { walze([u - 0.025, v, h + 0.05], [u + 0.025, v, h + 0.05], 0.44, D, 24); } for (let i = 0; i < 15; i++) T.ring('stahl', p(-5.68 + i * 0.062, v, h + 0.05), [c, 0, s], 0.29, 0.03, 18, 4, tone(rgb('#5a5650'), i % 2 ? 1 : 0.86), NAH);
      zahnrad([-4.6, v, h + 0.05], 0.38, 0.05, 22, ROST2); walze([-4.72, v, h + 0.05], [-4.48, v, h + 0.05], 0.05, STAHL, 8, NAH); for (const u of [-6.0, -4.52]) { gb('stahl', u, v, 0.14, 0.34, D0 + 0.2, h + 0.0, OLIV); walze([u - 0.08, v, h + 0.05], [u + 0.08, v, h + 0.05], 0.11, OLIV, 12); } walze([-6.0, v, h + 0.05], [-5.8, v, h + 0.05], 0.05, STAHL, 8, NAH);
      T.pipe('stahl', p(-5.2, v - 0.28, h + 0.1), p(-4.7, 0.1, D0 + H), 0.014, 5, rgb('#4a4d4f'), NAH); // Hubseil hinauf durchs Dach
      // Schutzgeländer
      for (const u of [-6.15, -4.5, -2.6]) rohr([u, 0.2, D0], [u, 0.2, D0 + 0.9], 0.018, GELB, 6); for (const q of [0.9, 0.48]) rohr([-6.15, 0.2, D0 + q], [-2.6, 0.2, D0 + q], q > 0.8 ? 0.02 : 0.014, GELB, 6);
      gh(-4.4, 0.9, 3.65, 1.45, D0, D0 + 1.3);
    }

    /** Zahnrad mit Achse längs u */
    function zahnrad([u, v, h], R, d, n, col, achse = [c, 0, s]) {
      const m = p(u, v, h); const e1 = [0, 1, 0]; const e2 = [achse[2], 0, -achse[0]]; T.ring('stahl', m, achse, R - 0.05, 0.035, 22, 4, col, { ...NAH, flach: d / 0.05 });
      const at = (a, r) => [0, 1, 2].map((i) => m[i] + (e1[i] * Math.cos(a) + e2[i] * Math.sin(a)) * r); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; T.balken('stahl', at(a, R - 0.02), at(a, R + 0.035), d, (R * 2.6) / n, col, NAH); } for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; T.balken('stahl', at(a, 0.03), at(a, R - 0.05), d * 0.6, 0.05, tone(col, 0.9), NAH); }
      T.pipe('stahl', [0, 1, 2].map((i) => m[i] - achse[i] * d * 0.8), [0, 1, 2].map((i) => m[i] + achse[i] * d * 0.8), 0.07, 10, tone(col, 0.8), { ...NAH, ends: true });
    }

    /** kleiner Stromerzeuger auf Rädern, hinten links */
    function erzeuger() {
      const u = -6.45; const v = -0.98; const h = D0 + 0.02; const R = (a, b, r = 0.018) => rohr([u + a[0], v + a[1], h + a[2]], [u + b[0], v + b[1], h + b[2]], r, GELB, 6);
      for (const y of [-0.3, 0.3]) { R([-0.4, y, 0.12], [-0.4, y, 0.66]); R([0.4, y, 0.12], [0.4, y, 0.66]); R([-0.4, y, 0.12], [0.4, y, 0.12]); R([-0.4, y, 0.66], [0.4, y, 0.66]); } for (const x of [-0.4, 0.4]) for (const z of [0.12, 0.66]) R([x, -0.3, z], [x, 0.3, z]);
      gb('stahl', u - 0.16, v, 0.34, 0.34, h + 0.15, h + 0.46, ROT); for (let i = 0; i < 5; i++) gb('stahl', u - 0.16, v, 0.38, 0.38, h + 0.3 + i * 0.034, h + 0.312 + i * 0.034, tone(STAHL, 0.8), NAH); walze([u + 0.02, v, h + 0.32], [u + 0.36, v, h + 0.32], 0.16, DUN, 14); // Motorblock und Generator
      gb('glatt', u - 0.02, v, 0.66, 0.46, h + 0.5, h + 0.64, ROT); steh(u - 0.2, v, [[0.05, h + 0.64], [0.05, h + 0.675], [0, h + 0.68]], DUN); // Tank mit Deckel
      gb('stahl', u + 0.2, v + 0.295, 0.36, 0.03, h + 0.2, h + 0.46, GRAU); for (const a of [0.1, 0.24]) { const q = p(u + a, v + 0.312, h + 0.3); T.ring('stahl', q, [-s, 0, c], 0.036, 0.01, 12, 4, DUN, NAH); } leucht(u + 0.33, v + 0.312, 0.025, 0.01, h + 0.4, h + 0.425, [0.5, 0.08, 0.05]); // Steckdosen
      T.ring('stahl', p(u - 0.36, v, h + 0.3), [c, 0, s], 0.1, 0.018, 14, 5, DUN, NAH); rohr([u - 0.37, v + 0.02, h + 0.38], [u - 0.37, v + 0.14, h + 0.4], 0.014, DUN, 6); // Seilzugstarter
      rohr([u - 0.16, v - 0.2, h + 0.4], [u - 0.16, v - 0.44, h + 0.5], 0.03, ROST, 8); rohr([u - 0.16, v - 0.44, h + 0.5], [u - 0.16, v - 0.5, h + 1.7], 0.03, ROST, 8); // Auspuff zur Wand
      for (const y of [-0.34, 0.34]) { walze([u - 0.3, v + y - 0.03, h + 0.1], [u - 0.3, v + y + 0.03, h + 0.1], 0.1, FARBE.gummi, 14, NAH); } gb('stahl', u + 0.34, v, 0.05, 0.5, h, h + 0.12, DUN, NAH);
      // Kabel zum Schaltschrank
      let a = [u + 0.24, v + 0.33, h + 0.28]; for (const b of [[-6.0, -0.5, D0 + 0.03], [-5.4, -0.02, D0 + 0.03], [-4.2, 0.1, D0 + 0.03], [-2.7, 0.08, D0 + 0.03], [-2.3, 0.6, D0 + 0.03], [-2.2, 1.2, D0 + 0.05]]) { rohr(a, b, 0.012, DUN, 5); a = b; }
      gh(u, v, 0.95, 0.75, D0, D0 + 0.75);
    }

    /** Schaltschrank neben der Tür: Anzeigen, Lämpchen, Hauptschalter (AUS) */
    function schaltschrank() {
      const u = -2.17; const v = 1.13; const h = D0; const f = u - 0.215; // zeigt nach hinten (−u)
      gb('stahl', u, v, 0.4, 0.82, h + 0.1, h + 1.85, GRAU); gb('stahl', u, v, 0.36, 0.78, h, h + 0.1, DUN); gb('stahl', f, v, 0.016, 0.76, h + 0.16, h + 1.8, tone(GRAU, 1.12)); gb('stahl', f - 0.012, v - 0.3, 0.02, 0.03, h + 0.8, h + 1.0, DUN, NAH);
      for (const [y, n] of [[-0.2, 'skalaV'], [0.12, 'skalaA']]) { const q = p(f - 0.014, v + y, h + 1.52); T.ring('stahl', q, [c, 0, s], 0.085, 0.012, 18, 5, DUN, NAH); schild(n, f - 0.012, v + y, h + 1.52, 'u-', 0.17, 0.17); }
      [[0.8, 0.12, 0.08], [0.5, 0.35, 0.05], [0.08, 0.28, 0.1]].forEach((col, i) => leucht(f - 0.014, v - 0.18 + i * 0.12, 0.016, 0.04, h + 1.28, h + 1.32, col));
      gb('stahl', f - 0.03, v + 0.2, 0.05, 0.2, h + 0.95, h + 1.25, ROT, NAH); latte('stahl', [f - 0.07, v + 0.2, h + 1.08], [f - 0.17, v + 0.2, h + 0.92], 0.05, 0.03, DUN); schild('kranaus', f - 0.012, v - 0.1, h + 1.1, 'u-', 0.3, 0.16); schild('strom', f - 0.012, v, h + 0.6, 'u-', 0.24, 0.24);
      gh(u, v, 0.44, 0.9, D0, D0 + 1.9);
      // Feuerlöscher und Schaltplan neben der Tür
      steh(-2.05, -1.42, [[0.07, h + 0.35], [0.075, h + 0.38], [0.075, h + 0.8], [0.03, h + 0.87], [0.03, h + 0.93], [0, h + 0.94]], ROT, 12); rohr([-2.05, -1.42, h + 0.9], [-2.05, -1.33, h + 0.6], 0.01, DUN, 5); schild('kranplan', -1.95, 0.28, h + 1.5, 'u-', 0.62, 0.42);
    }

    /** Werkbank unter dem Fenster: Schraubstock, offener Werkzeugkoffer, Ölkanne; darüber die Lochwand */
    function werkbank() {
      const v = -1.32; const h = D0 + 0.86; const HOLZ = rgb('#a88457');
      gb('holz', -4.3, v, 1.75, 0.5, h - 0.05, h, HOLZ); for (const u of [-5.1, -3.5]) for (const y of [-0.2, 0.2]) gb('stahl', u, v + y, 0.05, 0.05, D0, h - 0.05, OLIV); gb('stahl', -4.3, v - 0.02, 1.6, 0.42, D0 + 0.22, D0 + 0.25, tone(OLIV, 0.85)); gb('stahl', -4.3, v + 0.23, 1.65, 0.03, h - 0.13, h - 0.05, OLIV, NAH);
      gh(-4.3, v - 0.05, 1.8, 0.62, D0, h);
      // Koffer: offener Deckel, Einlage mit Schraubendrehern, Steckschlüssel
      { const u = -4.2; const w = 0.52; const a = v + 0.02; gb('stahl', u, a, w, 0.34, h, h + 0.012, ROT); for (const y of [-0.165, 0.165]) gb('stahl', u, a + y, w, 0.012, h, h + 0.075, ROT, NAH); for (const x of [-0.255, 0.255]) gb('stahl', u + x, a, 0.012, 0.34, h, h + 0.075, ROT, NAH); gb('glatt', u, a, w - 0.03, 0.31, h + 0.012, h + 0.045, DUN, NAH);
        const b = [u, a - 0.175, h + 0.075]; latte('stahl', b, [u, a - 0.27, h + 0.4], w, 0.014, ROT, {}); latte('stahl', [u, a - 0.17, h + 0.1], [u, a - 0.255, h + 0.38], w - 0.05, 0.012, tone(ROT, 0.6)); // Deckel
        [['#d8432c', 0.11], ['#e0a21c', 0.12], ['#2f6da8', 0.13], ['#d8432c', 0.14], ['#2c8a4a', 0.12], ['#e0a21c', 0.1], ['#33383b', 0.13]].forEach(([col, l], i) => { const x = u - 0.21 + i * 0.05; rohr([x, a + 0.13, h + 0.055], [x, a + 0.04, h + 0.055], 0.014, rgb(col), 7); rohr([x, a + 0.04, h + 0.055], [x, a + 0.04 - l, h + 0.055], 0.005, STAHL, 5); });
        for (let i = 0; i < 6; i++) steh(u + 0.17 + (i % 2) * 0.045, a - 0.1 + (i >> 1) * 0.07, [[0.012 + i * 0.0012, h + 0.045], [0.012 + i * 0.0012, h + 0.075], [0, h + 0.076]], STAHL, 7);
      }
      // Schraubstock
      { const u = -4.9; gb('stahl', u, v + 0.05, 0.14, 0.18, h, h + 0.03, tone(BLAUGRAU, 0.8)); gb('stahl', u, v + 0.05, 0.09, 0.12, h + 0.03, h + 0.1, BLAUGRAU); for (const y of [0.0, 0.13]) gb('stahl', u, v + y, 0.16, 0.05, h + 0.09, h + 0.19, BLAUGRAU); rohr([u, v + 0.15, h + 0.12], [u, v + 0.29, h + 0.12], 0.014, STAHL, 6); rohr([u - 0.08, v + 0.28, h + 0.12], [u + 0.08, v + 0.28, h + 0.12], 0.008, STAHL, 5); }
      // Ölkanne, Dose mit Pinseln, Lappen, Schraubenglas
      steh(-3.72, v - 0.02, [[0.06, h], [0.06, h + 0.08], [0.015, h + 0.15], [0.012, h + 0.17]], rgb('#3f6d58'), 10); rohr([-3.72, v - 0.02, h + 0.16], [-3.6, v + 0.02, h + 0.27], 0.006, STAHL, 5); steh(-3.56, v - 0.14, [[0.045, h], [0.045, h + 0.11]], STAHL, 10); for (const [a, b] of [[0.01, 0.02], [-0.02, 0.0], [0.0, -0.02]]) rohr([-3.56, v - 0.14, h + 0.05], [-3.56 + a * 3, v - 0.14 + b * 3, h + 0.24], 0.007, HOLZ, 5);
      gb('glatt', -3.62, v + 0.14, 0.2, 0.14, h, h + 0.018, rgb('#a34a3a'), NAH); gb('glatt', -3.66, v + 0.1, 0.1, 0.12, h + 0.018, h + 0.032, rgb('#b85a48'), NAH); steh(-4.62, v - 0.14, [[0.038, h], [0.038, h + 0.09], [0.03, h + 0.1]], rgb('#9fb5b0'), 9, 'glatt'); steh(-4.62, v - 0.14, [[0.034, h + 0.1], [0.034, h + 0.115], [0, h + 0.116]], ROT, 9);
      // Lochwand zwischen den Fenstern: Hammer, Zange, Schraubenschlüssel nach Größe
      { const u = -4.3; const y = v - 0.225; gb('glatt', u, y, 0.8, 0.02, h + 0.34, h + 1.24, rgb('#c9b48a')); const z = y + 0.022;
        for (let i = 0; i < 6; i++) { const x = u - 0.33 + i * 0.075; const l = 0.2 + i * 0.022; latte('stahl', [x, z, h + 1.15 - l], [x, z, h + 1.15], 0.014, 0.008, STAHL); for (const q of [1.15 - l, 1.15]) T.ring('stahl', p(x, z, h + q), [-s, 0, c], 0.014 + i * 0.0012, 0.006, 8, 4, STAHL, NAH); }
        rohr([u + 0.2, z + 0.01, h + 0.86], [u + 0.2, z + 0.01, h + 1.14], 0.012, HOLZ, 6); gb('stahl', u + 0.2, z + 0.012, 0.13, 0.04, h + 1.13, h + 1.17, DUN, NAH); for (const q of [-1, 1]) { latte('stahl', [u + 0.32 + q * 0.03, z, h + 0.9], [u + 0.32, z, h + 1.05], 0.016, 0.012, ROT); latte('stahl', [u + 0.32, z, h + 1.05], [u + 0.32 + q * 0.012, z, h + 1.12], 0.014, 0.012, STAHL); }
        latte('stahl', [u - 0.34, z, h + 0.5], [u + 0.1, z, h + 0.5], 0.012, 0.03, STAHL); latte('holz', [u + 0.1, z + 0.008, h + 0.5], [u + 0.22, z + 0.008, h + 0.5], 0.02, 0.06, HOLZ); // Säge
      }
      // unter der Bank: Kiste, Fettdose, Seilrolle
      gb('holz', -4.75, v, 0.5, 0.36, D0 + 0.25, D0 + 0.5, HOLZ); for (let i = 0; i < 4; i++) T.ring('stahl', p(-3.95, v, D0 + 0.285 + i * 0.045), [0, 1, 0], 0.13, 0.022, 14, 5, rgb('#b9a27a'), NAH); steh(-3.6, v, [[0.09, D0 + 0.25], [0.09, D0 + 0.44], [0, D0 + 0.441]], rgb('#8c3f2a'), 12);
      // Hocker
      steh(-3.05, -1.2, [[0.15, D0 + 0.46], [0.155, D0 + 0.49], [0.14, D0 + 0.51], [0, D0 + 0.512]], LEDER, 14, 'glatt'); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; rohr([-3.05 + Math.cos(a) * 0.09, -1.2 + Math.sin(a) * 0.09, D0 + 0.46], [-3.05 + Math.cos(a) * 0.16, -1.2 + Math.sin(a) * 0.16, D0], 0.012, OLIV, 5); }
    }

    /** rostige Altteile in der hinteren rechten Ecke */
    function schrott() {
      zahnrad([-6.86, 0.55, D0 + 0.33], 0.29, 0.06, 18, ROST); zahnrad([-6.72, 1.12, D0 + 0.21], 0.17, 0.07, 13, ROST2); T.ring('stahl', p(-6.5, 1.3, D0 + 0.05), [0, 1, 0], 0.2, 0.045, 16, 6, ROST, NAH);
      T.chain(p(-6.62, 0.2, D0 + 0.03), p(-6.35, 0.62, D0 + 0.03), ROST2, 0.05); T.chain(p(-6.35, 0.62, D0 + 0.03), p(-6.6, 0.85, D0 + 0.03), ROST2, 0.05); for (const [a, b] of [[0.28, 0.2], [0.36, 0.06]]) rohr([-6.6, a, D0 + 0.02], [-6.93, a + b, D0 + 1.6], 0.026, ROST, 7);
      gb('holz', -6.55, 1.42, 0.5, 0.26, D0, D0 + 0.22, rgb('#8f6f4a')); for (let i = 0; i < 9; i++) { const u = -6.75 + (i * 0.37) % 0.42; const v = 1.34 + (i * 0.23) % 0.16; steh(u, v, [[0.022, D0 + 0.2], [0.022, D0 + 0.24 + (i % 3) * 0.012], [0, D0 + 0.241 + (i % 3) * 0.012]], i % 2 ? ROST : ROST2, 6); }
      gh(-6.72, 1.0, 0.55, 1.2, D0, D0 + 0.6);
    }
    raumZone(um, 0, L / 2 - 0.06, V - 0.06, 2.1, 1.3);
  }

  // ---------------------------------------------------------------- Fahrerkabine
  function kabine() {
    const { u0, u1, v0, v1, tuer, hoch, stuhl } = KABINE; const um = (u0 + u1) / 2; const vm = (v0 + v1) / 2; const L = u1 - u0; const W = v1 - v0; const H = hoch; const BR = 0.92; const K = CREME;
    B.at(...[0, 2].map((i) => p(um, vm, 0)[i])); raum = [1.3, 1.26, 1.16]; const F = { aussen: K, sockel: BR, unten: rgb('#a3b5a2'), oben: rgb('#ece8d8') };
    // Boden mit Trägern und Streben (die Kabine ragt über die Plattform hinaus)
    gb('stahl', um, vm, L, W, D0 - 0.14, D0 - 0.002, D); for (const u of [u0 + 0.3, u1 - 0.5]) { gb('stahl', u, (1.0 + v1) / 2, 0.14, v1 - 1.0, D0 - 0.34, D0 - 0.14, G); T.balken('stahl', p(u - (u > 3 ? 0.3 : 0), 1.7, D0 - 0.95), p(u, v1 - 0.2, D0 - 0.32), 0.1, 0.1, G); T.balken('stahl', p(u - (u > 3 ? 0.3 : 0), 1.7, D0 - 0.95), p(u - (u > 3 ? 0.3 : 0), 1.7, D0 - 0.2), 0.1, 0.1, G); }
    gh(um, vm, L, W, D0 - 0.14, D0);
    // Wände: Brüstung ringsum, vorn niedrig, hinten Tür; darüber Glas
    wand(u0, u1, v0, v0, 0, BR, [0, 1], F); wand(u0, u1, v1, v1, 0, BR, [0, -1], F); wand(u1, u1, v0, v1, 0, 0.34, [-1, 0], F); wand(u0, u0, v0, tuer[0], 0, H, [1, 0], F); wand(u0, u0, tuer[1], v1, 0, BR, [1, 0], F); wand(u0, u0, tuer[0], tuer[1], TUER, H, [1, 0], F); wand(u0, u0, tuer[1], v1, 2.12, H, [1, 0], F);
    for (const v of [v0, v1]) wand(u0, u1, v, v, 2.12, H, [0, v === v0 ? 1 : -1], F); wand(u1, u1, v0, v1, 2.12, H, [-1, 0], F);
    const pfosten = (u, v, h0 = 0) => gb('stahl', u, v, 0.09, 0.09, D0 + h0, D0 + H, tone(K, 0.86)); for (const u of [u0 + 0.03, u1 - 0.03]) for (const v of [v0 + 0.03, v1 - 0.03]) pfosten(u, v); for (const v of [v0 + 0.04, v1 - 0.04]) pfosten(um + 0.15, v, BR); pfosten(u0 + 0.04, tuer[1] + 0.05); for (const o of [-0.68, 0.68]) gb('stahl', u1 - 0.04, vm + o, 0.07, 0.05, D0 + 0.34, D0 + 2.12, tone(K, 0.86)); // die Mitte bleibt frei: Blick auf den Haken
    const gl = 0.045; scheibe([u0, v0 + gl], [u1, v0 + gl], D0 + BR, D0 + 2.12); scheibe([u0, v1 - gl], [u1, v1 - gl], D0 + BR, D0 + 2.12); scheibe([u1 - gl, v0], [u1 - gl, v1], D0 + 0.34, D0 + 2.12); scheibe([u0 + gl, tuer[1]], [u0 + gl, v1], D0 + BR, D0 + 2.12);
    for (const h of [BR, 2.12]) { gb('stahl', um, v0 + 0.03, L, 0.1, D0 + h - 0.02, D0 + h + 0.02, tone(K, 0.8), NAH); gb('stahl', um, v1 - 0.03, L, 0.1, D0 + h - 0.02, D0 + h + 0.02, tone(K, 0.8), NAH); } gb('stahl', u1 - 0.03, vm, 0.1, W, D0 + 0.95, D0 + 0.99, tone(K, 0.8), NAH); gb('stahl', u1 - 0.03, vm, 0.1, W, D0 + 0.32, D0 + 0.36, tone(K, 0.8), NAH);
    rohr([u1 + 0.03, vm - 0.05, D0 + 2.08], [u1 + 0.03, vm + 0.52, D0 + 1.78], 0.009, DUN, 4); rohr([u1 + 0.028, vm + 0.36, D0 + 1.6], [u1 + 0.028, vm + 0.6, D0 + 1.98], 0.012, DUN, 4); // Scheibenwischer
    rohr([u0 - 0.06, tuer[1] + 0.12, D0 + 0.85], [u0 - 0.06, tuer[1] + 0.12, D0 + 1.7], 0.018, GELB, 6); schild('zutritt', u0 - 0.012, tuer[1] + 0.6, D0 + 0.5, 'u-', 0.5, 0.34);
    // Dach mit Überstand, Regenrinne, Suchscheinwerfer
    gb('stahl', um + 0.05, vm, L + 0.4, W + 0.35, D0 + H, D0 + H + 0.13, ROST); gb('stahl', um + 0.05, vm, L + 0.44, W + 0.39, D0 + H + 0.03, D0 + H + 0.08, D, NAH); gh(um + 0.05, vm, L + 0.4, W + 0.35, D0 + H, D0 + H + 0.15, { ceil: true });
    for (const v of [v0 + 0.35, v1 - 0.35]) { gb('stahl', u1 + 0.05, v, 0.12, 0.1, D0 + H + 0.13, D0 + H + 0.24, DUN); walze([u1 - 0.02, v, D0 + H + 0.34], [u1 + 0.2, v, D0 + H + 0.28], 0.12, DUN, 12); { const a = p(u1 + 0.205, v, D0 + H + 0.279); const n = [c * 0.965, -0.26, s * 0.965]; const r = [-s, 0, c]; const o = [c * 0.26, 0.965, s * 0.26]; const q = (x, y) => [0, 1, 2].map((i) => a[i] + n[i] * 0.004 + r[i] * x * 0.085 + o[i] * y * 0.085); B.quad('hG', q(1, -1), q(-1, -1), q(-1, 1), q(1, 1), [1, 0.96, 0.85]); } }
    // Kollisionen
    voll(u0, u1, v0 - 0.07, v0 + 0.07, H); voll(u0, u1, v1 - 0.07, v1 + 0.07, H); voll(u1 - 0.07, u1 + 0.07, v0, v1, H); voll(u0 - 0.07, u0 + 0.07, v0, tuer[0], H); voll(u0 - 0.07, u0 + 0.07, tuer[1], v1, H);

    im(() => {
      gb('glatt', um, vm, L - 0.18, W - 0.18, D0, D0 + 0.008, rgb('#82877f')); gb('glatt', um - 0.1, vm + 0.05, 1.5, 0.9, D0 + 0.008, D0 + 0.018, rgb('#4c5152')); for (let i = 0; i < 11; i++) gb('glatt', um - 0.8 + i * 0.14, vm + 0.05, 0.02, 0.88, D0 + 0.018, D0 + 0.024, rgb('#5d6263'), NAH); // Gummimatte
      gb('glatt', um, vm, L - 0.1, W - 0.1, D0 + H - 0.02, D0 + H - 0.012, tone(HELL, 0.95)); for (let i = 1; i < 5; i++) gb('holz', u0 + (i * L) / 5, vm, 0.03, W - 0.18, D0 + H - 0.035, D0 + H - 0.02, tone(CREME, 0.8), NAH);
      stuhlBauen(); pulte(); vorn(); wandkram();
    });
    lampe(um - 0.35, vm, D0 + H - 0.02);
    raumZone(um, vm, L / 2 - 0.05, W / 2 - 0.05, 1.7, 1.3);

    /** Fahrerstuhl aus Leder auf Drehsäule, Blick zum Ausleger (+u) */
    function stuhlBauen() {
      const [u, v] = stuhl; const h = D0 + KABINE.sitz; const st = (a, b, l, w, y0, y1, col = LEDER) => gb('glatt', u + a, v + b, l, w, y0, y1, col);
      steh(u, v, [[0.24, D0 + 0.01], [0.24, D0 + 0.04], [0.06, D0 + 0.07], [0.05, h - 0.14]], DUN, 16); st(0, 0, 0.44, 0.44, h - 0.14, h - 0.09, DUN); st(0.02, 0, 0.5, 0.5, h - 0.09, h - 0.01); st(0.03, 0, 0.42, 0.42, h - 0.01, h + 0.015, tone(LEDER, 1.15)); st(0.26, 0, 0.05, 0.46, h - 0.08, h, tone(LEDER, 0.85));
      const lehne = (a, b, y0, y1, w, d, col) => latte('glatt', [u + a, v, h + y0], [u + b, v, h + y1], w, d, col, {}); lehne(-0.24, -0.31, 0.02, 0.62, 0.48, 0.09, LEDER); lehne(-0.2, -0.265, 0.08, 0.56, 0.38, 0.03, tone(LEDER, 1.15)); lehne(-0.32, -0.33, 0.66, 0.86, 0.28, 0.07, LEDER); for (const o of [-0.09, 0.09]) rohr([u - 0.315, v + o, h + 0.6], [u - 0.325, v + o, h + 0.7], 0.012, STAHL, 6);
      for (const o of [-0.16, 0, 0.16]) for (const q of [0.2, 0.42]) kugel(u - 0.2 - q * 0.12 + 0.02, v + o, h + q, 0.012, tone(LEDER, 0.6)); // Knöpfe der Polsterung
      for (const q of [-1, 1]) { gb('stahl', u - 0.2, v + q * 0.27, 0.04, 0.03, h - 0.08, h + 0.2, DUN); st(-0.04, q * 0.28, 0.36, 0.07, h + 0.2, h + 0.24, tone(LEDER, 0.8)); }
      gh(u - 0.05, v, 0.62, 0.62, D0, D0 + 1.2);
    }

    /** Pulte links und rechts vom Stuhl: Steuerhebel mit Kugelgriff, Knöpfe, Drehschalter, Lämpchen */
    function pulte() {
      const [u, v] = stuhl; const h = D0 + 0.7;
      for (const q of [-1, 1]) {
        const y = v + q * 0.52; const m = u + 0.24; gb('stahl', m, y, 0.62, 0.26, D0, h - 0.06, rgb('#8ba08d')); gb('stahl', m, y, 0.68, 0.3, h - 0.06, h, tone(GRAU, 1.1)); gb('stahl', m + 0.02, y, 0.56, 0.24, h, h + 0.008, DUN);
        // Hebel in geschlitzter Kulisse
        for (const [a, col, neig] of q < 0 ? [[0.16, DUN, 0.05], [0.0, ROT, -0.04]] : [[0.14, DUN, -0.03]]) { gb('stahl', m + a, y, 0.1, 0.16, h + 0.008, h + 0.02, STAHL, NAH); gb('glatt', m + a, y, 0.018, 0.13, h + 0.02, h + 0.022, DUN, NAH); rohr([m + a, y, h + 0.01], [m + a + 0.01, y + neig, h + 0.26], 0.011, STAHL, 8); kugel(m + a + 0.012, y + neig, h + 0.285, 0.032, col); }
        for (let i = 0; i < 6; i++) { const x = m - 0.21 + (i % 3) * 0.06; const z = y - 0.05 + (i > 2 ? 0.09 : 0); steh(x, z, [[0.018, h + 0.008], [0.018, h + 0.022], [0, h + 0.023]], [ROT, GELB, rgb('#2c8a4a'), HELL, DUN, rgb('#2f6da8')][(i + (q > 0 ? 2 : 0)) % 6], 9, 'glatt'); }
        leucht(m + 0.27, y - 0.07, 0.022, 0.022, h + 0.008, h + 0.02, [0.55, 0.07, 0.05]); leucht(m + 0.27, y, 0.022, 0.022, h + 0.008, h + 0.02, [0.08, 0.3, 0.1]);
        gh(m, y, 0.66, 0.3, D0, h);
      }
      // roter Pilzknopf rechts
      steh(u + 0.42, v + 0.56, [[0.03, h + 0.008], [0.03, h + 0.03], [0.045, h + 0.035], [0.04, h + 0.055], [0, h + 0.06]], ROT, 12, 'glatt');
    }

    /** vorn unter der Scheibe: schmales Brett mit runden Anzeigen, Pedale, Funkgerät, Kaffeebecher */
    function vorn() {
      const u = u1 - 0.24; const h = D0 + 0.62; gb('stahl', u, vm, 0.3, W - 0.24, h - 0.04, h, rgb('#8ba08d')); for (const v of [v0 + 0.3, vm, v1 - 0.3]) gb('stahl', u + 0.08, v, 0.05, 0.05, D0, h - 0.04, DUN, NAH);
      gb('stahl', u + 0.04, vm + 0.02, 0.12, 0.74, h, h + 0.2, tone(GRAU, 1.1)); ['skalaT', 'skalaM', 'skalaV'].forEach((n, i) => { const v = vm - 0.22 + i * 0.24; T.ring('stahl', p(u - 0.026, v, h + 0.1), [c, 0, s], 0.082, 0.011, 18, 5, DUN, NAH); schild(n, u - 0.024, v, h + 0.1, 'u-', 0.165, 0.165); });
      // Funkgerät mit Handmikrofon
      { const v = v0 + 0.36; gb('stahl', u, v, 0.18, 0.26, h, h + 0.1, DUN); gb('glatt', u - 0.094, v - 0.04, 0.006, 0.1, h + 0.045, h + 0.08, [0.1, 0.16, 0.1], NAH); for (const o of [0.05, 0.095]) walze([u - 0.11, v + o, h + 0.06], [u - 0.09, v + o, h + 0.06], 0.014, STAHL, 8, NAH); gb('glatt', u - 0.05, v + 0.2, 0.1, 0.055, h, h + 0.035, DUN, NAH); let a = [u - 0.02, v + 0.18, h + 0.02]; for (let i = 1; i <= 8; i++) { const b = [u - 0.02 + Math.sin(i * 1.6) * 0.025, v + 0.18 - i * 0.012, h + 0.015 + Math.abs(Math.sin(i * 0.8)) * 0.02]; rohr(a, b, 0.004, DUN, 4); a = b; } rohr([u + 0.05, v - 0.1, h + 0.1], [u + 0.07, v - 0.12, h + 0.5], 0.004, STAHL, 4); }
      // Becher, Thermoskanne, kleiner Ventilator
      { const v = v1 - 0.34; steh(u - 0.03, v - 0.12, [[0.034, h], [0.04, h + 0.09], [0.034, h + 0.088], [0.032, h + 0.07], [0, h + 0.069]], HELL, 12, 'glatt'); T.ring('glatt', p(u - 0.03, v - 0.17, h + 0.048), [c, 0, s], 0.024, 0.006, 10, 5, HELL, NAH); steh(u + 0.03, v + 0.06, [[0.045, h], [0.045, h + 0.2], [0.036, h + 0.22], [0.036, h + 0.27], [0, h + 0.271]], rgb('#2f6d5a'), 14, 'glatt'); }
      { const v = v0 + 0.16; const w = [u1 - 0.18, v, D0 + 1.98]; rohr([u1 - 0.08, v, D0 + 2.1], w, 0.01, DUN, 6); T.ring('stahl', p(...w), [c, 0, s], 0.095, 0.006, 16, 4, STAHL, NAH); T.ring('stahl', p(...w), [c, 0, s], 0.05, 0.004, 12, 4, STAHL, NAH); for (let i = 0; i < 3; i++) { const a = i * 2.094; latte('glatt', [w[0], w[1], w[2]], [w[0], w[1] + Math.cos(a) * 0.08, w[2] + Math.sin(a) * 0.08], 0.05, 0.006, tone(GRAU, 0.9)); } }
      for (const v of [stuhl[1] - 0.16, stuhl[1] + 0.16]) { latte('stahl', [u - 0.36, v, D0 + 0.03], [u - 0.2, v, D0 + 0.12], 0.11, 0.015, STAHL); for (let i = 0; i < 4; i++) latte('glatt', [u - 0.335 + i * 0.035, v - 0.05, D0 + 0.052 + i * 0.02], [u - 0.335 + i * 0.035, v + 0.05, D0 + 0.052 + i * 0.02], 0.01, 0.008, DUN); } // Pedale
      gh(u + 0.02, vm, 0.34, W, D0, h);
    }

    /** Wände: Lasttabelle, Jacke und Helm am Haken, Heizung, Klemmbrett, Verbandskasten */
    function wandkram() {
      schild('lasttafel', u0 + 0.098, tuer[1] + 0.62, D0 + 0.62, 'u+', 0.62, 0.42); // hinten unter dem Fenster
      { const u = u0 + 0.13; const v = v1 - 0.2; for (const o of [0, 0.24]) rohr([u - 0.05, v - o, D0 + 2.04], [u + 0.03, v - o, D0 + 2.06], 0.008, STAHL, 5); const WE = rgb('#e2701c'); gb('glatt', u + 0.02, v, 0.1, 0.3, D0 + 1.32, D0 + 1.92, WE); gb('glatt', u + 0.02, v, 0.08, 0.16, D0 + 1.92, D0 + 2.02, tone(WE, 0.9)); for (const q of [1.45, 1.62]) gb('glatt', u + 0.022, v, 0.108, 0.31, D0 + q, D0 + q + 0.05, [0.85, 0.86, 0.8], NAH); for (const o of [-0.17, 0.17]) latte('glatt', [u + 0.02, v + o * 0.9, D0 + 1.9], [u + 0.03, v + o * 1.1, D0 + 1.4], 0.08, 0.09, tone(WE, 0.92));
        steh(u + 0.05, v - 0.3, [[0.15, D0 + 1.9], [0.15, D0 + 1.915], [0.115, D0 + 1.92], [0.11, D0 + 1.98], [0.075, D0 + 2.04], [0, D0 + 2.06]], rgb('#e8c02a'), 14, 'glatt'); }
      { const u = u0 + 0.75; const v = v1 - 0.17; gb('stahl', u, v, 0.55, 0.12, D0 + 0.08, D0 + 0.5, tone(GRAU, 1.1)); for (let i = 0; i < 8; i++) gb('stahl', u - 0.23 + i * 0.066, v - 0.065, 0.03, 0.014, D0 + 0.13, D0 + 0.45, DUN, NAH); } // Heizkörper
      gb('glatt', u0 + 1.5, v1 - 0.1, 0.24, 0.05, D0 + 0.55, D0 + 0.75, HELL); gb('glatt', u0 + 1.5, v1 - 0.128, 0.12, 0.006, D0 + 0.635, D0 + 0.665, ROT, NAH); gb('glatt', u0 + 1.5, v1 - 0.128, 0.03, 0.006, D0 + 0.59, D0 + 0.71, ROT, NAH); // Verbandskasten
      { const u = u0 + 0.6; const v = v0 + 0.1; gb('holz', u, v, 0.24, 0.014, D0 + 0.45, D0 + 0.8, rgb('#9a774a'), NAH); gb('glatt', u, v + 0.01, 0.2, 0.006, D0 + 0.47, D0 + 0.76, HELL, NAH); gb('stahl', u, v + 0.014, 0.08, 0.012, D0 + 0.76, D0 + 0.79, STAHL, NAH); for (let i = 0; i < 6; i++) gb('glatt', u - 0.01, v + 0.0145, 0.15 - (i % 3) * 0.03, 0.003, D0 + 0.51 + i * 0.036, D0 + 0.516 + i * 0.036, tone(GRAU, 0.7), NAH); }
    }
  }
}
const BLAUGRAU = rgb('#4d6470');
