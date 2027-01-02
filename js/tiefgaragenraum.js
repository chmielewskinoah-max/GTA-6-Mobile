import * as THREE from 'three';
import { paint } from './geom.js';
import { spot, extinguisher, tireStack } from './hallprops.js';

// Die Tiefgarage unter der eigenen Wohnung (gebaut von js/tiefgarage.js): glatter Boden, heller Sichtbeton,
// Stützen mit Farbstreifen, warme Lichtbänder, Holz am Aufzug. Sechs Stellplätze, drei links und drei rechts.
// Koordinaten: Mitte der Fahrgasse im Ursprung, der Aufzug liegt bei +z, das Rolltor bei −z.

const H2 = Math.PI / 2;
export const RAUM = { x0: -10.1, x1: 10.1, z0: -7.7, z1: 8.4, h: 3.05 };
const S = RAUM;
const GASSE = 3.7;            // halbe Breite der Fahrgasse
const REIHE = [2.8, -0.8, -4.4]; // Mitte der Plätze (vom Aufzug aus)
const BREIT = 3.6;
/** Plätze 1–6: links/rechts abwechselnd, die nächsten am Aufzug zuerst. s = Seite, z = Mitte, Nase zur Gasse */
export const PLAETZE = [0, 1, 2, 3, 4, 5].map((i) => ({ s: i % 2 ? 1 : -1, z: REIHE[i >> 1] }));
export const platzLage = (i, laenge) => { const p = PLAETZE[i]; return { x: p.s * (GASSE + 0.15 + laenge / 2), z: p.z, heading: -p.s * H2 }; };

const WARM = '#ffe9c8';
const PETROL = '#1d7f7c';
const HELL = '#cfccc4';
const ANTH = '#2b2e33';
const R = (x, y, w, h) => [x / 1024, y / 512, w / 1024, h / 512];

function schrift(g, t, x, y, font, c, align = 'center') { g.font = font; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); }

/** Sammelbild für Schilder und Tafel */
export function tafelbild(g, w, h) {
  g.fillStyle = '#15191d'; g.fillRect(0, 0, w, h);
  // SKYLINE (0,0,512,128)
  g.fillStyle = '#1b1714'; g.fillRect(0, 0, 512, 128); schrift(g, 'SKYLINE', 256, 58, '600 74px system-ui, sans-serif', '#ffe2ae'); schrift(g, 'T I E F G A R A G E', 256, 108, '600 19px system-ui, sans-serif', '#d8b87e');
  // Ausfahrt (512,0,512,128)
  g.fillStyle = '#0f4f4d'; g.fillRect(512, 0, 512, 128); g.strokeStyle = '#8ff0e6'; g.lineWidth = 6; g.strokeRect(520, 8, 496, 112); schrift(g, 'AUSFAHRT', 740, 68, '700 66px system-ui, sans-serif', '#eafffc');
  g.fillStyle = '#eafffc'; g.beginPath(); g.moveTo(946, 30); g.lineTo(986, 74); g.lineTo(960, 74); g.lineTo(960, 102); g.lineTo(932, 102); g.lineTo(932, 74); g.lineTo(906, 74); g.fill();
  // Aufzug (0,128,256,128)
  g.fillStyle = PETROL; g.fillRect(0, 128, 256, 128); schrift(g, 'AUFZUG', 128, 194, '700 52px system-ui, sans-serif', '#ffffff');
  // Tempo 10 (256,128,128,128)
  g.fillStyle = '#ffffff'; g.fillRect(256, 128, 128, 128); g.strokeStyle = '#c1121f'; g.lineWidth = 13; g.beginPath(); g.arc(320, 192, 50, 0, 7); g.stroke(); schrift(g, '10', 320, 196, '700 56px system-ui, sans-serif', '#17181a');
  // Feuerlöscher (384,128,128,128)
  g.fillStyle = '#c1121f'; g.fillRect(384, 128, 128, 128); g.fillStyle = '#fff'; g.fillRect(432, 170, 30, 66); g.fillRect(440, 154, 14, 18); g.fillRect(428, 152, 30, 7); g.beginPath(); g.moveTo(476, 150); g.bezierCurveTo(500, 180, 470, 210, 492, 240); g.lineTo(480, 240); g.bezierCurveTo(456, 206, 486, 184, 466, 154); g.fill();
  // Stellplatztafel (512,128,320,384)
  g.fillStyle = '#1a1f24'; g.fillRect(512, 128, 320, 384); g.fillStyle = '#23292f'; g.fillRect(524, 188, 296, 312);
  schrift(g, 'STELLPLÄTZE', 672, 160, '700 34px system-ui, sans-serif', '#eafffc');
  for (let i = 0; i < 6; i++) { const x = 538 + (i % 2) * 176; const y = 402 - (i >> 1) * 98 + 0; g.strokeStyle = '#8ff0e6'; g.lineWidth = 4; g.strokeRect(x, y, 92, 78); schrift(g, String(i + 1), x + 46, y + 42, '700 46px system-ui, sans-serif', '#eafffc'); }
  g.fillStyle = '#8ff0e6'; for (let i = 0; i < 4; i++) g.fillRect(669, 220 + i * 66, 6, 34);
  // Zahlen für die Stützen (0,256,512,128): je 85 px
  for (let i = 0; i < 6; i++) { g.fillStyle = PETROL; g.fillRect(i * 85, 256, 85, 128); schrift(g, String(i + 1), i * 85 + 42, 322, '700 78px system-ui, sans-serif', '#ffffff'); }
  // Bedientafel (832,128,96,192)
  g.fillStyle = '#aeb4b9'; g.fillRect(832, 128, 96, 192); [['W', 0], ['S', 1], ['G', 2]].forEach(([t, i]) => { g.fillStyle = i === 2 ? '#ffb14a' : '#f4f4f0'; g.beginPath(); g.arc(880, 164 + i * 58, 20, 0, 7); g.fill(); schrift(g, t, 880, 166 + i * 58, '700 24px system-ui, sans-serif', '#222'); });
  // Etagenanzeige (928,128,96,64)
  g.fillStyle = '#0b0c0e'; g.fillRect(928, 128, 96, 64); schrift(g, 'U1', 976, 162, '700 44px system-ui, sans-serif', '#ffb14a');
  // Stromsäule (928,192,96,128)
  g.fillStyle = '#eef1f2'; g.fillRect(928, 192, 96, 128); g.fillStyle = PETROL; g.beginPath(); g.moveTo(984, 206); g.lineTo(952, 262); g.lineTo(974, 262); g.lineTo(964, 304); g.lineTo(1000, 246); g.lineTo(978, 246); g.fill();
}

/** Boden: Linien, Zahlen, Lichtflecken und Schatten als eine halbdurchsichtige Fläche */
function bodenbild(F, K) {
  const w = S.x1 - S.x0; const d = S.z1 - S.z0;
  const TW = 1536; const TH = Math.round((TW * d) / w);
  const t = K.tex(TW, TH, (g) => {
    g.clearRect(0, 0, TW, TH);
    const k = TW / w;
    const px = (x) => (x - S.x0) * k; const pz = (z) => (z - S.z0) * k;
    const kante = (x0, y0, x1, y1, a) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, TW, TH); };
    const e = 1.3 * k;
    kante(0, 0, e, 0, 0.45); kante(TW, 0, TW - e, 0, 0.45); kante(0, 0, 0, e, 0.45); kante(0, TH, 0, TH - e, 0.4);
    const fleck = (x, z, rx, rz, a, rgb) => { g.save(); g.translate(px(x), pz(z)); g.scale(rx * k, rz * k); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); };
    for (const x of [-1.5, 1.5]) for (const z of [-5, -1.6, 1.8, 5.2]) fleck(x, z, 1.5, 2.4, 0.16, '255,236,205');
    fleck(0, 7.6, 3.4, 1.5, 0.2, '255,214,160');
    // Fahrgasse: ein Ton heller, mit feiner Kante
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(px(-GASSE), 0, 2 * GASSE * k, TH);
    // Platzlinien
    const zOben = REIHE[0] + BREIT / 2; const zUnten = REIHE[2] - BREIT / 2;
    g.fillStyle = 'rgba(236,238,236,.86)';
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) { const z = zOben - i * BREIT; const xa = s < 0 ? S.x0 + 0.2 : GASSE; g.fillRect(px(xa), pz(z) - 0.05 * k, (S.x1 - GASSE - 0.2) * k, 0.1 * k); }
      g.fillRect(px(s < 0 ? S.x0 + 0.2 : S.x1 - 0.3), pz(zUnten), 0.1 * k, (zOben - zUnten) * k);
    }
    // farbiger Streifen an der Gasse, Zahl vor jedem Platz (zur Gasse hin lesbar)
    PLAETZE.forEach((p, i) => {
      g.fillStyle = 'rgba(29,127,124,.95)'; g.fillRect(px(p.s * (GASSE - 0.02)) - 0.06 * k, pz(p.z - BREIT / 2 + 0.25), 0.12 * k, (BREIT - 0.5) * k);
      g.save(); g.translate(px(p.s * (GASSE - 0.62)), pz(p.z)); g.rotate(p.s < 0 ? H2 : -H2); schrift(g, String(i + 1), 0, 0, `700 ${0.72 * k}px system-ui, sans-serif`, 'rgba(236,238,236,.86)'); g.restore();
    });
    // Pfeil zur Ausfahrt
    g.fillStyle = 'rgba(236,238,236,.7)';
    for (const z of [-5.7, -1.2]) { const X = (x) => px(x); const Z = (q) => pz(z + q); g.beginPath(); g.moveTo(X(0), Z(-0.9)); g.lineTo(X(0.42), Z(-0.2)); g.lineTo(X(0.14), Z(-0.2)); g.lineTo(X(0.14), Z(0.9)); g.lineTo(X(-0.14), Z(0.9)); g.lineTo(X(-0.14), Z(-0.2)); g.lineTo(X(-0.42), Z(-0.2)); g.fill(); }
    // Zebrastreifen vor dem Aufzug
    for (let i = 0; i < 7; i++) { g.fillStyle = 'rgba(236,238,236,.8)'; g.fillRect(px(-1.62 + i * 0.5), pz(5.0), 0.26 * k, 1.1 * k); }
  });
  const m = new THREE.MeshBasicMaterial({ map: t, color: 0xe2dfd8, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  F.floor(S.x0, S.z0, S.x1, S.z1, 0.006, m);
  const it = F.items[F.items.length - 1];
  const p = it.geo.attributes.position; const uv = it.geo.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - F.x0 - S.x0) / w, 1 - (p.getZ(i) - F.z0 - S.z0) / d);
  it.flat = true;
}

/** Senkrechte Fläche mit Kacheltextur (Meter / uvs) */
function wand(F, x, z, ry, L, y0, y1, mat, uvs) {
  const g = new THREE.PlaneGeometry(L, y1 - y0); const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * L) / uvs, (y0 + uv.getY(i) * (y1 - y0)) / uvs);
  F.geo(paint(g.rotateY(ry).translate(x, (y0 + y1) / 2, z), '#ffffff'), mat);
}

export const TIEF = {
  size: S, y: 640, walls: ['#b9b5ab', '#55565a'],
  light: { sun: [0.12, 1, 0.1], sunI: 1.5, sunC: '#fff0d8', sky: '#fff3e2', ground: '#7d776d', hemiI: 0.6, env: 0.85, exposure: 0.95, fill: 0.2, room: 0.24 },
  schatten: 11,
  strips: [[-1.5, 2.9, 0, 0.3, 14, 0, 8, WARM], [1.5, 2.9, 0, 0.3, 14, 0, 8, WARM], [-7, 2.9, 0, 0.25, 11, 0, 6, WARM], [7, 2.9, 0, 0.25, 11, 0, 6, WARM]],
  lamps: [
    ...[-5, -1.6, 1.8, 5.2].map((z) => [0, 2.7, z, 2.6, 0.5, [1, 0.91, 0.76]]),
    ...PLAETZE.map((p) => [p.s * 7, 2.75, p.z, 2.4, 0.46, [1, 0.91, 0.76]]),
    [0, 2.6, 7.4, 1.8, 0.62, [1, 0.8, 0.55]], [-3.2, 2.2, 7.7, 1.5, 0.42, [1, 0.78, 0.5]], [3.2, 2.2, 7.7, 1.5, 0.42, [1, 0.78, 0.5]],
    [0, 2.5, -7, 1.6, 0.3, [0.6, 1, 0.95]],
  ],
  bau(F, K, ex) {
    const M = F.M;
    const P = spot(F, 0, 0);
    const mx = (S.x0 + S.x1) / 2; const mz = (S.z0 + S.z1) / 2; const w = S.x1 - S.x0; const d = S.z1 - S.z0; const h = S.h;
    // ---------- Boden, Wände, Decke
    const epoxid = K.floorMat((g, a, b, rand) => {
      g.fillStyle = '#53575b'; g.fillRect(0, 0, a, b);
      for (let i = 0; i < 2600; i++) { const v = 70 + rand() * 32; g.fillStyle = `rgba(${v},${v + 1},${v + 2},.4)`; g.fillRect(rand() * a, rand() * b, 1 + rand() * 2, 1 + rand() * 2); }
    }, 0.16);
    epoxid.envMapIntensity = 0.75;
    F.floor(S.x0, S.z0, S.x1, S.z1, 0, epoxid, 2.6);
    bodenbild(F, K);
    const beton = K.floorMat((g, a, b, rand) => { // Sichtbeton: Schalungsfugen, Ankerlöcher, leichte Wolken
      g.fillStyle = '#c4c1b9'; g.fillRect(0, 0, a, b);
      for (let i = 0; i < 26; i++) { const x = rand() * a; const y = rand() * b; const r = 24 + rand() * 60; const gr = g.createRadialGradient(x, y, 0, x, y, r); const q = rand() < 0.5 ? '120,117,110' : '225,223,216'; gr.addColorStop(0, `rgba(${q},.16)`); gr.addColorStop(1, `rgba(${q},0)`); g.fillStyle = gr; g.fillRect(0, 0, a, b); }
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,88,82,${rand() * 0.14})`; g.fillRect(rand() * a, rand() * b, 1 + rand() * 1.5, 1 + rand() * 1.5); }
      g.fillStyle = 'rgba(82,80,75,.55)'; g.fillRect(0, 0, 2, b); g.fillRect(0, b - 2, a, 2);
      for (const x of [0.25, 0.75]) for (const y of [0.25, 0.75]) { g.fillStyle = 'rgba(70,68,64,.7)'; g.beginPath(); g.arc(x * a, y * b, 3.2, 0, 7); g.fill(); g.fillStyle = 'rgba(240,238,232,.5)'; g.beginPath(); g.arc(x * a, y * b + 1.6, 3, 0.2, 2.9); g.fill(); }
    }, 0.75);
    wand(F, mx, S.z0, 0, w, 0, h, beton, 2.4); wand(F, mx, S.z1, Math.PI, w, 0, h, beton, 2.4);
    wand(F, S.x0, mz, H2, d, 0, h, beton, 2.4); wand(F, S.x1, mz, -H2, d, 0, h, beton, 2.4);
    F.box(mx, h, mz, w + 0.4, 0.1, d + 0.4, '#a9a69e');
    // Sockel und Leitstreifen rundum (am Tor und am Aufzug unterbrochen)
    const band = (x, z, sx, sz) => { F.box(x, 0, z, sx, 0.14, sz, '#54575b'); F.box(x, 1.0, z, sx + (sx < 0.1 ? 0.004 : 0), 0.24, sz + (sz < 0.1 ? 0.004 : 0), PETROL); };
    for (const s of [-1, 1]) { band(s * (S.x1 - 0.012), mz, 0.024, d); band(s * 6.55, S.z0 + 0.012, 7.1, 0.024); band(s * 7.05, S.z1 - 0.012, 6.1, 0.024); }
    F.col(S.x0 - 0.2, mz, 0.2, d / 2 + 0.4, 0, h, { cam: true }); F.col(S.x1 + 0.2, mz, 0.2, d / 2 + 0.4, 0, h, { cam: true });
    F.col(mx, S.z0 - 0.2, w / 2 + 0.4, 0.2, 0, h, { cam: true }); F.col(mx, S.z1 + 0.2, w / 2 + 0.4, 0.2, 0, h, { cam: true });
    F.col(mx, mz, w / 2, d / 2, h - 0.02, h + 0.4, { cam: true, ceil: true, noPush: true });
    // ---------- Stützen mit Farbstreifen und Nummern, darüber Unterzüge
    const zs = [REIHE[0] + BREIT / 2, REIHE[1] + BREIT / 2, REIHE[2] + BREIT / 2, REIHE[2] - BREIT / 2];
    zs.forEach((z, i) => {
      F.box(0, h - 0.3, z, w, 0.3, 0.36, '#b7b4ac');
      for (const s of [-1, 1]) {
        const x = s * (GASSE + 0.42);
        P.round(x, 0, z, 0.62, h - 0.28, 0.32, HELL, M.int, 0.03);
        P.round(x, 0.95, z, 0.635, 0.5, 0.335, PETROL, M.gloss, 0.032); P.round(x, 0.88, z, 0.632, 0.035, 0.332, '#f1efe8', M.int, 0.016); P.round(x, 1.485, z, 0.632, 0.035, 0.332, '#f1efe8', M.int, 0.016);
        P.round(x, 0, z, 0.66, 0.42, 0.36, '#3a3d42', M.int, 0.04); // Rammschutz
        F.col(x, z, 0.33, 0.18, 0, h, { cam: false });
        if (i < 3) { const n = i * 2 + (s > 0 ? 1 : 0); P.decal(ex.panel, R(n * 85, 256, 85, 128), x - s * 0.324, 2.0, z, 0.24, 0.36, -s * H2); }
      }
    });
    // ---------- Licht: zwei lange Bänder über der Gasse, je eins über jeder Platzreihe
    const leuchte = (x, z, l, b) => { P.box(x, h - 0.4, z, b + 0.08, 0.06, l + 0.08, ANTH, M.gloss); P.box(x, h - 0.415, z, b, 0.02, l, WARM, M.glow); for (const e of [-0.42, 0.42]) P.box(x, h - 0.34, z + e * l, 0.02, 0.34, 0.02, '#70757a', M.steel); };
    for (const x of [-1.5, 1.5]) for (const [z, l] of [[-5.4, 3.4], [-1.0, 3.2], [3.0, 3.2]]) leuchte(x, z, l, 0.12);
    for (const p of PLAETZE) leuchte(p.s * 7, p.z, 2.6, 0.1);
    // Lüftungskanal und Rohre
    P.round(-8.9, h - 0.52, mz, 0.7, 0.34, d - 0.4, '#b4b9bd', M.steel, 0.02); for (let i = 0; i < 6; i++) { P.box(-8.9, h - 0.53, S.z0 + 1.4 + i * 2.6, 0.74, 0.36, 0.04, '#8f959a', M.steel); P.box(-8.54, h - 0.44, S.z0 + 2.7 + i * 2.6, 0.02, 0.16, 0.6, '#3a3d42', M.gloss); }
    P.rod(8.8, h - 0.36, mz, 0.05, d - 0.3, 'z', '#b3261e', M.gloss, 10); P.rod(9.1, h - 0.36, mz, 0.035, d - 0.3, 'z', '#8f959a', M.steel, 8); P.rod(9.3, h - 0.36, mz, 0.035, d - 0.3, 'z', PETROL, M.gloss, 8);
    for (let i = 0; i < 7; i++) { P.box(9.0, h - 0.28, S.z0 + 1 + i * 2.35, 0.75, 0.03, 0.05, '#70757a', M.steel); P.cyl(8.8, h - 0.5, S.z0 + 2 + i * 2.2, 0.018, 0.035, 0.1, 8, '#d9d4c8', M.steel); }
    // ---------- Rolltor zur Rampe
    const T = spot(F, 0, S.z0 + 0.03);
    for (let i = 0; i < 13; i++) T.box(0, i * 0.2, 0.02, 5.4, 0.185, 0.05, i % 2 ? '#b9bec2' : '#aeb4b8', M.steel);
    T.box(0, 0, 0.055, 5.4, 0.1, 0.06, '#1c1d20', M.gloss); for (let i = 0; i < 18; i++) T.box(-2.55 + i * 0.3, 0.02, 0.09, 0.15, 0.06, 0.004, '#e8b923', M.gloss);
    for (const s of [-1, 1]) { T.box(s * 2.78, 0, 0.06, 0.18, 2.66, 0.16, ANTH, M.steel); T.round(s * 3.25, 0, 0.28, 0.16, 0.9, 0.16, '#e8b923', M.gloss, 0.03); T.box(s * 3.25, 0.3, 0.28, 0.164, 0.16, 0.164, '#1b1c1e', M.gloss); T.box(s * 3.25, 0.62, 0.28, 0.164, 0.16, 0.164, '#1b1c1e', M.gloss); F.col(s * 3.25, S.z0 + 0.31, 0.1, 0.1, 0, 0.9, { cam: false }); }
    T.box(0, 2.6, 0.18, 5.74, 0.42, 0.36, ANTH, M.gloss); P.box(0, h - 0.31, REIHE[2] - BREIT / 2 + 0.2, 1.32, 0.33, 0.05, ANTH, M.gloss); P.decal(ex.glow, R(512, 0, 512, 128), 0, h - 0.145, REIHE[2] - BREIT / 2 + 0.23, 1.24, 0.3); // am letzten Unterzug
    T.decal(ex.panel, R(256, 128, 128, 128), 4.0, 1.95, 0.02, 0.6, 0.6); T.ball(-4.3, 2.25, 0.2, 0.36, '#cfd8dd', M.steel, 1, 1, 0.3, 18); T.ring(-4.3, 2.25, 0.18, 0.37, 0.03, '#d2541f', M.gloss, 'z', 24); T.bar([-4.3, 2.25, 0], [-4.3, 2.25, 0.2], 0.02, '#70757a');
    // ---------- Aufzug: Holzlamellen, Tür, Anzeige, Bank, Pflanze
    const A = spot(F, 0, S.z1 - 0.02, Math.PI);
    A.box(0, 0, 0.02, 7.9, h - 0.02, 0.04, '#3a2a20');
    for (let i = 0; i < 52; i++) { const x = -3.86 + i * 0.1515; if (Math.abs(x) < 0.98) { A.box(x, 2.62, 0.06, 0.085, h - 2.64, 0.05, i % 3 ? '#9a6b43' : '#8a5d39'); continue; } A.box(x, 0.1, 0.06, 0.085, h - 0.12, 0.05, i % 3 ? '#9a6b43' : '#8a5d39'); }
    A.box(0, 0, 0.09, 7.9, 0.1, 0.03, ANTH, M.gloss);
    for (const s of [-1, 1]) { A.box(s * 0.82, 0, 0.09, 0.2, 2.5, 0.2, ANTH, M.gloss); A.box(s * 0.36, 0.01, 0.06, 0.71, 2.34, 0.05, '#c4c9cd', M.steel); }
    A.box(0, 2.34, 0.09, 1.84, 0.26, 0.2, ANTH, M.gloss); A.box(0, 0.01, 0.09, 0.012, 2.34, 0.012, '#565c61', M.gloss); A.box(0, 0, 0.12, 1.44, 0.012, 0.24, '#8f959a', M.steel);
    A.decal(ex.glow, R(928, 128, 96, 64), 0, 2.47, 0.195, 0.3, 0.2);
    A.round(1.16, 1.02, 0.1, 0.17, 0.36, 0.04, '#aeb4b9', M.steel, 0.01); A.decal(ex.panel, R(832, 128, 96, 192), 1.16, 1.2, 0.124, 0.15, 0.3);
    A.round(-2.45, 1.95, 0.11, 2.2, 0.6, 0.06, '#1b1714', M.gloss, 0.02); A.decal(ex.glow, R(0, 0, 512, 128), -2.45, 2.25, 0.145, 2.1, 0.525);
    A.box(0, h - 0.07, 0.5, 7.9, 0.05, 0.1, ANTH, M.gloss); A.box(0, h - 0.085, 0.5, 7.7, 0.02, 0.05, '#ffd7a0', M.glow); A.box(0, h - 0.06, 0.25, 7.9, 0.05, 0.5, '#8a5d39');
    A.round(0, 0.004, 0.75, 1.7, 0.016, 1.0, '#3c4a4f', M.int, 0.006);
    // Stellplatz-Tafel rechts vom Aufzug (vom Raum aus)
    A.round(2.5, 0.98, 0.12, 1.06, 1.26, 0.07, '#0f1214', M.gloss, 0.02); A.decal(ex.glow, R(512, 128, 320, 384), 2.5, 1.61, 0.16, 0.98, 1.176); A.box(2.5, 2.28, 0.16, 1.06, 0.03, 0.12, ANTH, M.gloss); A.box(2.5, 2.27, 0.16, 0.96, 0.015, 0.06, WARM, M.glow);
    // Bank mit Holzauflage, Pflanzkübel, Papierkorb
    A.round(-2.5, 0.4, 0.42, 1.7, 0.06, 0.4, '#9a6b43', M.int, 0.015); for (const s of [-1, 1]) A.box(-2.5 + s * 0.7, 0, 0.42, 0.05, 0.4, 0.34, ANTH, M.gloss); F.col(2.5, S.z1 - 0.44, 0.86, 0.22, 0, 0.46, { cam: false });
    for (const x of [-3.72, 3.62]) {
      const G = A.at(x, 0.42, x);
      G.round(0, 0, 0, 0.46, 0.5, 0.46, ANTH, M.gloss, 0.03); G.box(0, 0.48, 0, 0.4, 0.03, 0.4, '#3a2a1e');
      for (let i = 0; i < 15; i++) { const a = i * 2.4; const l = 0.55 + (i % 4) * 0.16; const b = new THREE.PlaneGeometry(0.13, l, 1, 3).translate(0, l / 2, 0); const q = b.attributes.position; for (let k = 0; k < q.count; k++) { const y = q.getY(k) / l; q.setX(k, q.getX(k) * (1 - 0.75 * y * y)); q.setZ(k, 0.42 * y * y * l); } b.computeVertexNormals(); G.geo(paint(b.rotateY(a).translate(Math.sin(a) * 0.05, 0.5, Math.cos(a) * 0.05), ['#4a7a45', '#3d6b3c', '#5a8a4e'][i % 3]), M.int); }
      F.col(-x, S.z1 - 0.44, 0.24, 0.24, 0, 1, { cam: false });
    }
    // ---------- Seitenwände: Ladestationen, Feuerlöscher, Reifen, Radstopper
    for (const p of PLAETZE) {
      const Q = spot(F, p.s * (S.x1 - 0.02), p.z, -p.s * H2);
      Q.round(0, 0.03, 0.62, 1.8, 0.11, 0.16, '#3a3d42', M.int, 0.03); for (const e of [-0.6, 0.6]) Q.box(e, 0.035, 0.62, 0.2, 0.112, 0.164, '#e8b923', M.int);
    }
    for (const s of [-1, 1]) {
      const Q = spot(F, s * (S.x1 - 0.02), REIHE[0], -s * H2);
      Q.round(0, 1.3, 0.09, 0.3, 0.44, 0.14, '#eef1f2', M.gloss, 0.03); Q.decal(ex.panel, R(928, 192, 96, 128), 0, 1.54, 0.163, 0.17, 0.23); Q.box(0, 1.345, 0.163, 0.2, 0.012, 0.004, '#7fe08a', M.glow);
      Q.hose([[0.08, 1.32, 0.1], [0.2, 0.95, 0.12], [0, 0.72, 0.13], [-0.2, 0.95, 0.12], [-0.12, 1.36, 0.17]], 0.016, '#17181a', M.gloss, 18);
      const L = spot(F, s * (S.x1 - 0.02), 6.2, -s * H2);
      extinguisher(L, 0, 0.75, 0.02); L.decal(ex.panel, R(384, 128, 128, 128), 0, 1.8, 0.03, 0.34, 0.34);
      // Türen zu den Nebenräumen
      L.box(s * 1.35, 0, 0.03, 1.02, 2.12, 0.05, '#7b8389', M.gloss); L.box(s * 1.35, 0.02, 0.05, 0.9, 2.04, 0.04, '#9aa2a8', M.gloss); L.box(s * 1.35 + 0.34, 1.0, 0.09, 0.12, 0.025, 0.04, '#d5dade', M.steel);
    }
    tireStack(P, -9.5, 5.15, 4); tireStack(P, -8.75, 5.2, 3); F.col(-9.1, 5.17, 0.75, 0.36, 0, 0.9, { cam: false });
    // Aushang am Aufzug
    A.decal(ex.panel, R(0, 128, 256, 128), 5.6, 2.35, 0.02, 0.7, 0.35);
    // Zone für die Kamera
    F.zone(S.x0, S.z0, S.x1, S.z1, -0.5, h + 0.2, 3.4);
    F.interact(0, S.z1 - 1.0, 0, 1.5, 'Aufzug', 'tief:aufzug');
    F.interact(-2.5, S.z1 - 0.9, 0, 1.0, 'Stellplätze einteilen', 'tief:tafel');
  },
};
