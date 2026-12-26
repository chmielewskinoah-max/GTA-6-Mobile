import * as THREE from 'three';
import { paint } from './geom.js';
import { buildLightPlane } from './aircraft.js';
import {
  spot, rim, tireRack, tireStack, toolWall, toolCart, workbench, engineOnStand, compressor, drum, weldCart,
  tireMachine, shelf, extinguisher, coveredCar, sofa, tireGeo,
} from './hallprops.js';

// Die drei Werkstatt-Hallen (gebaut von halls.js, in kleinen Schritten beim Heranfahren):
//  city     – edle, dunkle Tuning-Halle mit Lichtwaben
//  airfield – große, helle Technikhalle mit Kran, Regalen und Kleinflugzeug
//  gas      – gemütliche alte Schrauberwerkstatt mit Backstein, Holzbalken und Hund
// Koordinaten: das Auto steht im Ursprung, Nase nach +z, das Rolltor liegt hinter ihm (−z).

const H2 = Math.PI / 2;
const R = (x, y, w, h) => [x / 1024, y / 512, w / 1024, h / 512];

// ---------------------------------------------------------------- Bilder (Sammeltextur je Halle, 1024 × 512)

function carShape(g, x, y, s, c, low = 0) {
  g.fillStyle = c;
  g.beginPath();
  g.moveTo(x, y);
  g.bezierCurveTo(x + 2 * s, y - 16 * s, x + 18 * s, y - 20 * s, x + 34 * s, y - 22 * s);
  g.bezierCurveTo(x + 50 * s, y - 38 * s + low, x + 72 * s, y - 40 * s + low, x + 90 * s, y - 24 * s);
  g.bezierCurveTo(x + 108 * s, y - 22 * s, x + 116 * s, y - 16 * s, x + 116 * s, y);
  g.closePath();
  g.fill();
  for (const k of [24, 92]) {
    g.fillStyle = '#0b0b0d';
    g.beginPath(); g.arc(x + k * s, y, 11 * s, 0, 7); g.fill();
    g.fillStyle = '#9aa0a8';
    g.beginPath(); g.arc(x + k * s, y, 6 * s, 0, 7); g.fill();
  }
}
const text = (g, s, x, y, font, c, align = 'center', max) => { g.font = font; g.fillStyle = c; g.textAlign = align; g.textBaseline = 'middle'; g.fillText(s, x, y, max); };
function clockFace(g, x, y, r, bg, fg) {
  g.fillStyle = fg; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  g.fillStyle = bg; g.beginPath(); g.arc(x, y, r * 0.88, 0, 7); g.fill();
  g.strokeStyle = fg;
  for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; g.lineWidth = i % 3 ? 2 : 5; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.stroke(); }
  g.lineWidth = 5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + r * 0.32, y - r * 0.3); g.stroke();
  g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x - r * 0.1, y - r * 0.68); g.stroke();
}
function plate(g, x, y, w, h, s, bg, fg) {
  g.fillStyle = bg; g.beginPath(); g.roundRect(x + 4, y + 4, w - 8, h - 8, 8); g.fill();
  g.strokeStyle = fg; g.lineWidth = 2; g.beginPath(); g.roundRect(x + 8, y + 8, w - 16, h - 16, 6); g.stroke();
  text(g, s, x + w / 2, y + h / 2 + 2, `900 ${Math.round(h * 0.5)}px sans-serif`, fg, 'center', w - 24);
}
/** Diagnose-Bildschirm: Auto von der Seite, Balken und Kurve. */
function screen(g, x, y, w, h, c, title) {
  g.fillStyle = '#07131c'; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(120,200,255,.13)'; g.lineWidth = 1;
  for (let i = 1; i < 12; i++) { g.beginPath(); g.moveTo(x + (w * i) / 12, y); g.lineTo(x + (w * i) / 12, y + h); g.stroke(); }
  for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x, y + (h * i) / 6); g.lineTo(x + w, y + (h * i) / 6); g.stroke(); }
  carShape(g, x + 14, y + h * 0.68, 0.95, c);
  text(g, title, x + 12, y + 16, '800 14px sans-serif', '#e8f6ff', 'left');
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x + w - 104, y + 24 + i * 17, 90, 8); g.fillStyle = i === 3 ? '#ffb020' : c; g.fillRect(x + w - 104, y + 24 + i * 17, 90 * [0.86, 0.62, 0.94, 0.38, 0.75][i], 8); }
  g.strokeStyle = '#7fe08a'; g.lineWidth = 2; g.beginPath();
  for (let i = 0; i <= 60; i++) { const px = x + 10 + (i / 60) * (w - 20); const py = y + h - 14 - Math.max(0, Math.sin(i * 0.35)) * 9 * (i / 60 + 0.3); if (i) g.lineTo(px, py); else g.moveTo(px, py); }
  g.stroke();
}

function atlasCity(g) {
  g.fillStyle = '#0a0b0e'; g.fillRect(0, 0, 1024, 512);
  // Firmenschild (leuchtet)
  text(g, 'MIRA', 150, 66, 'italic 900 100px sans-serif', '#ffffff');
  text(g, 'CUSTOMS', 384, 50, '800 46px sans-serif', '#ff8a3c');
  text(g, 'PAINT · POWER · PRECISION', 386, 90, '700 15px sans-serif', '#c9d2dc');
  g.fillStyle = '#ff8a3c'; g.fillRect(286, 106, 200, 4);
  screen(g, 512, 0, 256, 128, '#35c8ff', 'SCAN 04 · CHASSIS');
  screen(g, 768, 0, 256, 128, '#ff8a3c', 'DYNO · RUN 12');
  // Plakate
  const P = (x, bg1, bg2, car, a, b, c) => {
    const gr = g.createLinearGradient(x, 128, x + 60, 384); gr.addColorStop(0, bg1); gr.addColorStop(1, bg2);
    g.fillStyle = gr; g.fillRect(x, 128, 192, 256);
    for (let i = 0; i < 9; i++) { g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x + ((i * 53) % 180), 128, 3, 256); }
    carShape(g, x + 14, 292, 1.4, car);
    g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(x, 304, 192, 80);
    text(g, a, x + 96, 170, 'italic 900 36px sans-serif', '#ffffff', 'center', 180);
    text(g, b, x + 96, 200, '800 18px sans-serif', c, 'center', 180);
    text(g, 'EVERY FRIDAY · 11 PM', x + 96, 336, '800 13px sans-serif', '#ffffff', 'center', 176);
    text(g, 'PIER 9 · BRING NOISE', x + 96, 358, '700 12px sans-serif', c, 'center', 176);
  };
  P(0, '#3b0a5a', '#ff3d77', '#ffd84a', 'NIGHT', 'RUNNERS CLUB', '#ffd84a');
  P(192, '#062b3a', '#0fb7a0', '#f2f2f0', 'LOW & SLOW', 'STANCE MEET', '#c6fff2');
  P(384, '#1a1a1f', '#7a1520', '#ff4d4d', 'BOOST', 'TURBO CLINIC', '#ffb0a0');
  // Kunst: Farbkleckse
  g.fillStyle = '#f1efe9'; g.fillRect(576, 128, 192, 256);
  for (let i = 0; i < 70; i++) { g.fillStyle = ['#ff6a3c', '#17324f', '#35c8ff', '#ffd84a', '#111'][i % 5]; g.beginPath(); g.ellipse(576 + 20 + ((i * 67) % 152), 148 + ((i * 97) % 216), 2 + ((i * 13) % 17), 2 + ((i * 7) % 11), i, 0, 7); g.fill(); }
  // Lackfächer
  for (let i = 0; i < 48; i++) { g.fillStyle = `hsl(${(i % 12) * 30} ${i < 36 ? 78 : 8}% ${[28, 46, 62, 74][(i / 12) | 0] - (i > 35 ? (i % 12) * 5 : 0)}%)`; g.fillRect(768 + (i % 12) * 21.3, 128 + ((i / 12) | 0) * 32, 20, 30); }
  // Neon-Schrift
  text(g, 'open late', 896, 318, 'italic 700 54px cursive, sans-serif', '#ff5fa2', 'center', 240);
  g.strokeStyle = '#ff5fa2'; g.lineWidth = 5; g.beginPath(); g.roundRect(776, 268, 240, 104, 28); g.stroke();
  plate(g, 0, 392, 160, 64, 'M1RA', '#111418', '#ff8a3c');
  plate(g, 160, 392, 160, 64, 'B00ST', '#f2f2f0', '#22252a');
  text(g, 'BAY 1', 420, 424, '900 56px sans-serif', '#ffffff');
  text(g, 'MIRA CUSTOMS', 640, 424, '900 30px sans-serif', '#ffb27a');
  g.fillStyle = '#14171c'; g.fillRect(768, 384, 128, 128); clockFace(g, 832, 448, 58, '#15181d', '#e8eaed');
}

function atlasAir(g) {
  g.fillStyle = '#eef1f4'; g.fillRect(0, 0, 1024, 512);
  g.fillStyle = '#12395f'; g.fillRect(0, 0, 512, 128);
  text(g, 'GRAHAM', 170, 50, '900 62px sans-serif', '#ffffff');
  text(g, 'AERO & AUTO TECHNIK', 256, 102, '800 24px sans-serif', '#ffc83d');
  g.fillStyle = '#ffc83d'; g.beginPath(); g.moveTo(330, 74); g.lineTo(480, 26); g.lineTo(440, 50); g.lineTo(490, 58); g.lineTo(420, 66); g.closePath(); g.fill();
  screen(g, 512, 0, 256, 128, '#4fc3ff', 'ENGINE CHECK');
  screen(g, 768, 0, 256, 128, '#9be15d', 'WHEEL ALIGNMENT');
  // Bauplan-Plakate
  const blue = (x, t, f) => { g.fillStyle = '#1c4f86'; g.fillRect(x, 128, 192, 256); g.strokeStyle = 'rgba(255,255,255,.16)'; g.lineWidth = 1; for (let i = 0; i < 20; i++) { g.beginPath(); g.moveTo(x + i * 10, 128); g.lineTo(x + i * 10, 384); g.moveTo(x, 128 + i * 13); g.lineTo(x + 192, 128 + i * 13); g.stroke(); } g.strokeStyle = '#eaf4ff'; g.lineWidth = 2.5; f(); text(g, t, x + 96, 362, '800 16px sans-serif', '#eaf4ff'); };
  blue(0, 'LIGHT AIRCRAFT', () => { g.beginPath(); g.ellipse(96, 240, 14, 80, 0, 0, 7); g.moveTo(10, 216); g.lineTo(182, 216); g.lineTo(182, 236); g.lineTo(10, 236); g.closePath(); g.moveTo(66, 300); g.lineTo(126, 300); g.lineTo(126, 312); g.lineTo(66, 312); g.closePath(); g.stroke(); });
  blue(192, 'DRIVETRAIN', () => { for (const [x, y] of [[238, 180], [338, 180], [238, 310], [338, 310]]) g.strokeRect(x - 11, y - 22, 22, 44); g.beginPath(); g.moveTo(249, 180); g.lineTo(327, 180); g.moveTo(249, 310); g.lineTo(327, 310); g.moveTo(288, 180); g.lineTo(288, 310); g.stroke(); g.strokeRect(266, 158, 44, 44); });
  // Sicherheitstafel
  g.fillStyle = '#ffffff'; g.fillRect(384, 128, 192, 256); g.fillStyle = '#0a7a3d'; g.fillRect(384, 128, 192, 44); text(g, 'SAFETY FIRST', 480, 151, '900 22px sans-serif', '#ffffff');
  ['Wear eye protection', 'Keep the bay clean', 'Check twice, lift once', 'No smoking', 'Ask before you touch'].forEach((s, i) => { g.fillStyle = ['#1565c0', '#f9a825', '#c62828', '#c62828', '#2e7d32'][i]; g.beginPath(); g.arc(404, 198 + i * 38, 11, 0, 7); g.fill(); text(g, s, 424, 199 + i * 38, '700 13px sans-serif', '#22282e', 'left'); });
  // Whiteboard
  g.fillStyle = '#fbfcfd'; g.fillRect(576, 128, 256, 192); g.strokeStyle = '#2456a8'; g.lineWidth = 2;
  text(g, 'THIS WEEK', 640, 150, '800 17px sans-serif', '#b3261e'); ['Mon   propeller balance', 'Tue   brake test', 'Wed   turbo x 2', 'Thu   paint', 'Fri    TEST FLIGHT!'].forEach((s, i) => text(g, s, 592, 180 + i * 25, 'italic 600 15px sans-serif', i === 4 ? '#b3261e' : '#2456a8', 'left')); g.beginPath(); g.ellipse(660, 281, 76, 15, 0, 0, 7); g.stroke();
  // Weltkarte (vereinfacht)
  g.fillStyle = '#cfe3f1'; g.fillRect(832, 128, 192, 128); g.fillStyle = '#8fb388';
  for (const [x, y, a, b, r] of [[874, 166, 22, 14, 0.3], [890, 210, 10, 22, -0.2], [934, 160, 14, 9, 0], [940, 196, 14, 22, 0], [978, 164, 30, 16, 0.1], [998, 216, 12, 8, 0]]) { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); }
  g.strokeStyle = '#c62828'; g.lineWidth = 1.5; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(874, 166); g.quadraticCurveTo(910, 130, 978, 164); g.stroke(); g.setLineDash([]);
  clockFace(g, 880, 306, 40, '#ffffff', '#1d2329'); clockFace(g, 976, 306, 40, '#ffffff', '#1d2329');
  // Warnstreifen
  for (let i = -8; i < 40; i++) { g.fillStyle = i % 2 ? '#1a1b1d' : '#f5c21b'; g.beginPath(); g.moveTo(i * 32, 512); g.lineTo(i * 32 + 32, 512); g.lineTo(i * 32 + 64, 480); g.lineTo(i * 32 + 32, 480); g.closePath(); g.fill(); }
  text(g, '01', 64, 432, '900 86px sans-serif', '#12395f'); text(g, 'BAY 01', 250, 432, '900 54px sans-serif', '#1d2329');
  g.fillStyle = '#c62828'; g.fillRect(384, 392, 256, 80); text(g, 'NO STEP', 512, 434, '900 46px sans-serif', '#ffffff');
  plate(g, 640, 392, 160, 80, 'GR4HAM', '#f2f2f0', '#12395f');
  g.fillStyle = '#12395f'; g.fillRect(800, 392, 224, 80); text(g, 'OFFICE', 912, 434, '800 40px sans-serif', '#ffffff');
}

function atlasGas(g) {
  g.fillStyle = '#5b3a22'; g.fillRect(0, 0, 1024, 512);
  // Holzschild mit Lampenschein
  for (let i = 0; i < 4; i++) { g.fillStyle = ['#7b4e2c', '#74482a', '#805332', '#6f4527'][i]; g.fillRect(0, i * 32, 512, 31); }
  text(g, "EARL'S GARAGE", 256, 56, '900 58px serif', '#f6e3b4', 'center', 480); text(g, 'fixing things since 1974', 256, 102, 'italic 700 22px serif', '#e9b45c');
  // Neon OPEN
  g.fillStyle = '#120d0c'; g.fillRect(512, 0, 256, 128); text(g, 'OPEN', 640, 68, '900 84px sans-serif', '#ff5a3c'); g.strokeStyle = '#4fc3ff'; g.lineWidth = 6; g.beginPath(); g.roundRect(522, 10, 236, 108, 20); g.stroke();
  // Fenster mit Abendlicht und Feldern
  const s = g.createLinearGradient(0, 0, 0, 128); s.addColorStop(0, '#f7b267'); s.addColorStop(0.55, '#ffdf9e'); s.addColorStop(0.6, '#c49a4a'); s.addColorStop(1, '#7d6a2e');
  g.fillStyle = s; g.fillRect(768, 0, 256, 128); g.fillStyle = '#fff3cf'; g.beginPath(); g.arc(920, 58, 14, 0, 7); g.fill(); g.fillStyle = '#4c5a2c'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(780 + i * 32, 78, 17, 7 + (i % 3) * 5, 0, 0, 7); g.fill(); }
  g.fillStyle = '#5b3a22'; g.fillRect(892, 0, 8, 128); g.fillRect(768, 60, 256, 7);
  // Blechschilder
  const tin = (x, bg, a, b, c, f) => { g.fillStyle = bg; g.fillRect(x, 128, 192, 256); g.strokeStyle = 'rgba(255,240,200,.8)'; g.lineWidth = 5; g.strokeRect(x + 9, 137, 174, 238); f?.(); text(g, a, x + 96, 176, '900 34px serif', '#fff3d6', 'center', 160); text(g, b, x + 96, 340, '800 18px serif', c, 'center', 160); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(88,40,14,${0.1 + (i % 4) * 0.08})`; g.beginPath(); g.ellipse(x + ((i * 71) % 192), 128 + ((i * 113) % 256), 2 + (i % 6), 1 + (i % 4), i, 0, 7); g.fill(); } };
  tin(0, '#9c2b20', 'ROOSTER', 'MOTOR OIL', '#ffd27a', () => { g.fillStyle = '#ffd27a'; g.beginPath(); g.arc(96, 256, 46, 0, 7); g.fill(); g.fillStyle = '#9c2b20'; g.beginPath(); g.moveTo(70, 286); g.quadraticCurveTo(60, 236, 92, 236); g.lineTo(104, 216); g.lineTo(122, 226); g.lineTo(112, 244); g.quadraticCurveTo(128, 280, 104, 288); g.closePath(); g.fill(); });
  tin(192, '#23506b', 'BLUE MULE', 'ROOT BEER · ICE COLD', '#d7f0ff', () => { g.fillStyle = '#e9dcc0'; g.fillRect(262, 208, 52, 96); g.fillStyle = '#6b3a1c'; g.fillRect(267, 224, 42, 76); g.strokeStyle = '#e9dcc0'; g.lineWidth = 9; g.beginPath(); g.arc(318, 254, 20, -1.4, 1.4); g.stroke(); });
  tin(384, '#2f5a36', 'ROUTE 12', 'SCENIC DRIVE', '#ffe9b0', () => { g.strokeStyle = '#ffe9b0'; g.lineWidth = 12; g.beginPath(); g.moveTo(410, 316); g.bezierCurveTo(470, 300, 430, 240, 500, 236); g.bezierCurveTo(540, 232, 520, 210, 548, 204); g.stroke(); });
  // Kalender
  g.fillStyle = '#f4ecd8'; g.fillRect(576, 128, 128, 192); const cg = g.createLinearGradient(0, 128, 0, 220); cg.addColorStop(0, '#f2995a'); cg.addColorStop(1, '#5a3f5f'); g.fillStyle = cg; g.fillRect(576, 128, 128, 92); carShape(g, 586, 210, 0.9, '#b3261e');
  for (let i = 0; i < 35; i++) { g.fillStyle = i % 7 > 4 ? '#b3261e' : '#4a4038'; g.fillRect(586 + (i % 7) * 16, 238 + ((i / 7) | 0) * 15, 9, 7); }
  // Dartscheibe
  g.fillStyle = '#2b1c12'; g.fillRect(704, 128, 160, 160); for (let i = 0; i < 20; i++) { g.fillStyle = i % 2 ? '#efe3c4' : '#1b1b1b'; g.beginPath(); g.moveTo(784, 208); g.arc(784, 208, 68, (i * Math.PI) / 10, ((i + 1) * Math.PI) / 10); g.fill(); } for (const [r, c] of [[66, '#b3261e'], [44, '#2f6b3a']]) { g.strokeStyle = c; g.lineWidth = 5; g.beginPath(); g.arc(784, 208, r, 0, 7); g.stroke(); } g.fillStyle = '#b3261e'; g.beginPath(); g.arc(784, 208, 7, 0, 7); g.fill();
  clockFace(g, 944, 208, 72, '#f6ecd2', '#7a1f17');
  plate(g, 704, 292, 160, 80, '4 COWS', '#e8d9a8', '#7a1f17'); plate(g, 864, 292, 160, 80, 'OLD 74', '#2c6b4a', '#f4ecd8');
  plate(g, 0, 392, 160, 80, 'EARL', '#f2efe4', '#23506b'); plate(g, 160, 392, 160, 80, 'HOWDY', '#c9a13b', '#2b1c12');
  // Radio-Front
  g.fillStyle = '#6b3d1f'; g.fillRect(320, 392, 192, 96); g.fillStyle = '#d9b777'; g.fillRect(332, 404, 96, 72); g.strokeStyle = '#6b3d1f'; g.lineWidth = 3; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(332, 410 + i * 8); g.lineTo(428, 410 + i * 8); g.stroke(); } g.fillStyle = '#ffe9a8'; g.fillRect(438, 406, 62, 24); g.fillStyle = '#b3261e'; g.fillRect(462, 406, 3, 24); for (const x of [450, 488]) { g.fillStyle = '#2b1c12'; g.beginPath(); g.arc(x, 456, 12, 0, 7); g.fill(); }
  g.fillStyle = '#efe7d3'; g.fillRect(520, 392, 180, 100); text(g, 'NO CREDIT.', 610, 420, '900 24px serif', '#7a1f17'); text(g, "DON'T ASK.", 610, 446, '900 24px serif', '#7a1f17'); text(g, '— Earl', 640, 474, 'italic 700 18px serif', '#2b1c12');
}

// ---------------------------------------------------------------- Hülle

/** Senkrechte Fläche mit Kacheltextur (Meter / uvs), Blick nach innen. side: 'n' −z, 's' +z, 'w' −x, 'e' +x */
function wallTex(F, side, at, a, b, y0, y1, mat, uvs) {
  const L = b - a;
  const g = new THREE.PlaneGeometry(L, y1 - y0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (a + uv.getX(i) * L) / uvs, (y0 + uv.getY(i) * (y1 - y0)) / uvs);
  const m = (a + b) / 2;
  const y = (y0 + y1) / 2;
  if (side === 'n') g.translate(m, y, at);
  else if (side === 's') g.rotateY(Math.PI).translate(m, y, at);
  else if (side === 'w') g.rotateY(H2).translate(at, y, m);
  else g.rotateY(-H2).translate(at, y, m);
  F.geo(paint(g, '#ffffff'), mat);
}
/** Vier glatte Wände (Kästen) mit Höhe y0..y1 */
function walls(F, S, y0, y1, c, mat = F.M.int, inset = 0) {
  const { x0, x1, z0, z1 } = S;
  const t = 0.2;
  const h = y1 - y0;
  F.box((x0 + x1) / 2, y0, z0 - t / 2 + inset, x1 - x0, h, t, c, { mat });
  F.box((x0 + x1) / 2, y0, z1 + t / 2 - inset, x1 - x0, h, t, c, { mat });
  F.box(x0 - t / 2 + inset, y0, (z0 + z1) / 2, t, h, z1 - z0, c, { mat });
  F.box(x1 + t / 2 - inset, y0, (z0 + z1) / 2, t, h, z1 - z0, c, { mat });
}
/** Rolltor von innen: Lamellen, Führungen, Wickelkasten. */
function gate(F, S, w, h, c, rail, boxC) {
  const z = S.z0 + 0.02;
  const n = Math.round(h * 5);
  for (let i = 0; i < n; i++) {
    F.box(0, (i * h) / n, z + 0.02, w, h / n - 0.02, 0.05, c, { mat: F.M.steel });
    F.box(0, ((i + 1) * h) / n - 0.02, z + 0.01, w, 0.02, 0.03, rail, { mat: F.M.gloss });
  }
  for (const s of [-1, 1]) F.box(s * (w / 2 + 0.07), 0, z + 0.05, 0.16, h + 0.05, 0.16, rail, { mat: F.M.steel });
  F.box(0, h, z + 0.22, w + 0.5, 0.5, 0.5, boxC, { mat: F.M.gloss });
  F.box(0, 0, z + 0.05, w, 0.07, 0.09, '#26282c', { mat: F.M.gloss });
}
/** Boden-Schatten und Lichtflecken: eine halbdurchsichtige Fläche über dem ganzen Boden. */
function groundShade(F, K, S, draw) {
  const w = S.x1 - S.x0;
  const d = S.z1 - S.z0;
  const t = K.tex(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    const px = (x) => ((x - S.x0) / w) * 512;
    const pz = (z) => ((z - S.z0) / d) * 512;
    const edge = (x0, y0, x1, y1, a) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, `rgba(0,0,0,${a})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 512, 512); };
    const k = 1.6;
    edge(0, 0, (k / w) * 512, 0, 0.6); edge(512, 0, 512 - (k / w) * 512, 0, 0.6); edge(0, 0, 0, (k / d) * 512, 0.6); edge(0, 512, 0, 512 - (k / d) * 512, 0.6);
    const blob = (x, z, rx, rz, a, rgb = '0,0,0') => { g.save(); g.translate(px(x), pz(z)); g.scale((rx / w) * 512, (rz / d) * 512); const gr = g.createRadialGradient(0, 0, 0, 0, 0, 1); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(0.55, `rgba(${rgb},${a * 0.55})`); gr.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore(); };
    draw(blob, g, px, pz);
  });
  const m = new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  F.floor(S.x0, S.z0, S.x1, S.z1, 0.006, m);
  // (UV der ganzen Fläche statt je Meter)
  const it = F.items[F.items.length - 1];
  const p = it.geo.attributes.position;
  const uv = it.geo.attributes.uv;
  const c = Math.cos(F.rot);
  const s = Math.sin(F.rot);
  for (let i = 0; i < p.count; i++) {
    const dx = p.getX(i) - F.x0;
    const dz = p.getZ(i) - F.z0;
    uv.setXY(i, (dx * c - dz * s - S.x0) / w, 1 - (dx * s + dz * c - S.z0) / d);
  }
  it.flat = true;
}

// ---------------------------------------------------------------- Stadt: MIRA CUSTOMS

const C = { x0: -9.5, x1: 9.5, z0: -9, z1: 8.5, h: 4.9 };
const LED = '#eef6ff';
const ORG = '#ff8a3c';

/** Lichtwaben an der Decke: jede Kante nur einmal. */
function hexGrid(F, cols, rows, r, y, c, t) {
  const seen = new Set();
  const P = spot(F, 0, 0);
  for (let i = -cols; i <= cols; i++) for (let j = -rows; j <= rows; j++) {
    const cx = i * r * 1.5;
    const cz = (j + (i & 1) * 0.5) * r * Math.sqrt(3);
    if (Math.abs(cz) > rows * r * 1.75) continue;
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3;
      const b = a + Math.PI / 3;
      const p = [cx + Math.cos(a) * r, cz + Math.sin(a) * r];
      const q = [cx + Math.cos(b) * r, cz + Math.sin(b) * r];
      const mx = (p[0] + q[0]) / 2;
      const mz = (p[1] + q[1]) / 2;
      const key = `${mx.toFixed(2)},${mz.toFixed(2)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      P.box(mx, y, mz, r * 0.96, 0.035, t, c, F.M.glow, 0, 0, -Math.atan2(q[1] - p[1], q[0] - p[0]));
      P.box(mx, y + 0.035, mz, r * 1.02, 0.05, t * 2.2, '#2a2d33', F.M.int, 0, 0, -Math.atan2(q[1] - p[1], q[0] - p[0]));
    }
  }
}

const CITY = {
  size: C, y: 520, title: 'Mira Customs', floorY: 0.02,
  cam: { x: 6.2, z0: -6.3, z1: 6.1, y1: 4.3 },
  light: { sun: [0.32, 1, 0.42], sunI: 2.3, sunC: '#fff4e6', sky: '#dfe9ff', ground: '#3a3532', hemiI: 0.9, env: 1.2, exposure: 1.02, fill: 0.11, room: 0.18 },
  // Spiegelungen auf dem Lack: [x, y, z, Breite, Tiefe, Drehung (rad), Helligkeit, Farbe]
  strips: [[-2.4, 4, 0, 0.5, 9, 0, 9, '#eef6ff'], [2.4, 4, 0, 0.5, 9, 0, 9, '#eef6ff'], [0, 4, 3.4, 5, 0.4, 0, 7, '#eef6ff'], [0, 4, -3.4, 5, 0.4, 0, 7, '#eef6ff'], [0, 4.2, 0, 1.2, 4, 0, 3, '#ffffff']],
  walls: ['#17191e', '#3a2a20'],
  lamps: [
    [0, 4.4, 0, 2.6, 0.62, [0.9, 0.95, 1]], [-3, 4.4, 3.2, 2.2, 0.4, [0.9, 0.95, 1]], [3, 4.4, 3.2, 2.2, 0.4, [0.9, 0.95, 1]], [-3, 4.4, -3.2, 2.2, 0.4, [0.9, 0.95, 1]], [3, 4.4, -3.2, 2.2, 0.4, [0.9, 0.95, 1]],
    [-8.9, 1.2, 0.4, 1.5, 0.75, [1, 0.78, 0.5]], [-8.9, 2.8, 2.2, 1.4, 0.6, [1, 0.78, 0.5]], [-8.9, 2.8, -1.6, 1.4, 0.6, [1, 0.78, 0.5]],
    [0, 3.5, 7.9, 1.8, 0.95, [1, 0.62, 0.34]], [-4, 2.3, 7.8, 1.5, 0.7, [0.82, 0.92, 1]], [4, 2.3, 7.8, 1.5, 0.7, [0.82, 0.92, 1]],
    [7.6, 2.5, 4.6, 1.7, 0.7, [1, 0.72, 0.45]], [8.9, 2.4, -0.4, 1.5, 0.8, [1, 0.35, 0.62]], [-6.8, 3.8, -6, 1.9, 0.5, [0.82, 0.92, 1]],
    [6.8, 3.8, -6, 1.9, 0.5, [0.82, 0.92, 1]], [0, 0.4, 0, 1.8, 0.3, [1, 0.55, 0.25]],
  ],
  atlas: atlasCity,
  mech: { greet: [2.15, 0.35], route: [[2.5, -3.5], [-2.5, -3.5]], idle: [-2.5, 1.0], work: [-1.62, 1.2] },
  lift: 'scissor',
  steps: [
    (F, K, ex) => { // Hülle
      const M = F.M;
      const floor = K.floorMat((g, w, h, rand) => {
        g.fillStyle = '#26282d'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 2600; i++) { const v = 34 + rand() * 34; g.fillStyle = `rgba(${v},${v + 2},${v + 6},.5)`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2); }
        g.fillStyle = '#1b1c20'; g.fillRect(0, 0, w, 2); g.fillRect(0, 0, 2, h);
      }, 0.26);
      floor.envMapIntensity = 0.3; // (die Spiegelung wandert sonst mit der Kamera über den Boden)
      F.floor(C.x0, C.z0, C.x1, C.z1, 0, floor, 2.4);
      walls(F, C, 0, C.h, '#1f2126');
      F.box(0, C.h, -0.25, 19.2, 0.1, 17.7, '#0f1013');
      // Wandpaneele mit Fugen und Lichtkante
      const pan = (x, z, ry, n, w, skip = () => false) => { const P = spot(F, x, z, ry); for (let i = 0; i < n; i++) if (!skip(i)) { P.round((i - (n - 1) / 2) * w, 0.32, 0.03, w - 0.05, 3.9, 0.06, i % 2 ? '#292c32' : '#25282d', M.gloss, 0.02); } P.box(0, 4.3, 0.09, n * w, 0.05, 0.05, LED, M.glow); P.box(0, 4.24, 0.05, n * w, 0.16, 0.06, '#101114', M.gloss); P.box(0, 0, 0.05, n * w, 0.3, 0.05, '#121317', M.gloss); P.box(0, 0.3, 0.06, n * w, 0.02, 0.03, ORG, M.glow); };
      pan(0, C.z1, Math.PI, 13, 1.46);
      pan(C.x0, -0.25, H2, 12, 1.45);
      pan(C.x1, -0.25, -H2, 12, 1.45);
      pan(-6.2, C.z0, 0, 4, 1.45); pan(6.2, C.z0, 0, 4, 1.45);
      gate(F, C, 5.4, 4.0, '#3a3e45', '#17191d', '#17191d');
    },
    (F, K, ex) => { // Decke: Lichtwaben, Lüftungsrohre, Kabelbahnen
      const M = F.M;
      hexGrid(F, 3, 2, 1.02, 4.42, LED, 0.07);
      const P = spot(F, 0, 0);
      for (const x of [-7.7, 7.7]) {
        P.rod(x, 4.45, -0.3, 0.24, 17, 'z', '#3a3e45', M.steel, 16);
        for (let z = -7.5; z < 8; z += 2.5) { P.ring(x, 4.45, z, 0.25, 0.018, '#5a5f67', M.steel, 'z', 20); P.bar([x, 4.7, z], [x, 4.9, z], 0.012, '#5a5f67'); }
        for (const z of [-4.4, 0.6, 5.2]) P.box(x + (x > 0 ? -0.25 : 0.25), 4.36, z, 0.06, 0.16, 0.6, '#17181b', M.gloss);
      }
      for (const z of [-6.3, 6.3]) { P.box(0, 4.52, z, 15, 0.05, 0.3, '#2c2f35', M.gloss); for (let i = 0; i < 5; i++) P.rod(0, 4.6 + (i % 2) * 0.03, z - 0.1 + i * 0.05, 0.016, 15, 'x', ['#c0392b', '#22252a', '#2f6fb0', '#22252a', '#e3b23c'][i], M.gloss, 5); }
      // Leuchtrahmen im Boden rund um den Platz
      for (const s of [-1, 1]) { P.box(s * 2.35, 0.002, 0, 0.05, 0.008, 6.6, ORG, M.glow); P.box(0, 0.002, s * 3.3, 4.75, 0.008, 0.05, ORG, M.glow); }
      groundShade(F, K, C, (blob) => {
        for (const [x, z] of [[-3, -3], [3, -3], [-3, 3], [3, 3], [0, 0]]) blob(x, z, 3.2, 3.2, 0.16, '205,225,255');
        blob(-8.6, 0.4, 1.8, 4.6, 0.3, '255,170,90'); blob(0, 7.9, 4.2, 1.6, 0.26, '255,150,80'); blob(7.9, 4.6, 2.2, 3, 0.2, '255,180,110'); blob(8.9, -0.6, 1.6, 2.4, 0.26, '255,80,150');
        blob(-7.2, -5.8, 1.7, 3, 0.55); blob(0, 0, 1.5, 3, 0.42);
      });
    },
    (F, K, ex) => { // Stirnwand: Firmenschild, Werkbank, Werkzeugwand, Bildschirme
      const M = F.M;
      const P = spot(F, 0, C.z1 - 0.1, Math.PI);
      P.round(0, 2.95, 0.06, 5.0, 1.3, 0.1, '#0c0d10', M.gloss, 0.04);
      P.decal(ex.glow, R(0, 0, 512, 128), 0, 3.6, 0.125, 4.8, 1.2);
      for (const y of [2.93, 4.27]) P.box(0, y, 0.09, 5.0, 0.025, 0.06, ORG, M.glow);
      const B = P.at(0, 0.45);
      workbench(B, 6.2, { topC: '#2b2d32', body: '#17191d', vise: false, clutter: false });
      const T = P.at(0, 0.08);
      toolWall(T, 6.0, 1.15, 1.25, '#1a1c20', 0);
      T.box(0, 2.46, 0.2, 6.0, 0.04, 0.05, LED, M.glow); T.box(0, 2.48, 0.14, 6.0, 0.05, 0.2, '#0f1013', M.gloss);
      // auf der Werkbank
      B.round(-2.5, 0.93, -0.05, 0.5, 0.26, 0.3, '#ff8a3c', M.gloss, 0.03);
      for (let i = 0; i < 7; i++) B.cyl(-1.7 + i * 0.14, 0.93, -0.14, 0.05, 0.05, 0.17, 10, ['#c1121f', '#f5c400', '#1e4fb8', '#151618', '#f2f2f0', '#0f8a5f', '#7b2cbf'][i], M.gloss);
      B.round(0.2, 0.93, 0.02, 0.7, 0.02, 0.4, '#3a3e45', M.gloss, 0.008); B.cyl(0.05, 0.95, 0.02, 0.11, 0.11, 0.05, 18, '#c9ced4', M.steel); B.cyl(0.36, 0.95, 0.06, 0.06, 0.07, 0.1, 14, '#9aa1a8', M.steel);
      B.round(1.5, 0.93, 0, 0.34, 0.02, 0.24, '#c9ced4', M.steel, 0.006); B.round(2.5, 0.93, -0.06, 0.2, 0.32, 0.26, '#22252a', M.gloss, 0.04);
      // Diagnose links und rechts
      for (const [s, r] of [[-1, R(512, 0, 256, 128)], [1, R(768, 0, 256, 128)]]) {
        const D = P.at(s * 4.55, 0.1);
        D.round(0, 1.5, 0.04, 1.96, 1.06, 0.08, '#0d0e11', M.gloss, 0.03); D.decal(ex.glow, r, 0, 2.03, 0.085, 1.84, 0.94);
        toolCart(P.at(s * 4.55, 0.5), 1.1, s > 0 ? '#c1121f' : '#24272c', { drawers: 6 });
      }
      for (const [s, x] of [[-1, 384], [1, 0]]) { P.round(s * 6.75, 1.42, 0.04, 1.2, 1.56, 0.06, '#0d0e11', M.gloss, 0.02); P.decal(ex.panel, R(x, 128, 192, 256), s * 6.75, 2.2, 0.075, 1.1, 1.46); }
      extinguisher(P, 8.1, 0.7, 0.02);
    },
    (F, K, ex) => { // Felgenwand (rechts), Reifenregal
      const M = F.M;
      const P = spot(F, C.x0 + 0.08, 0.4, H2);
      const cols = 5;
      const w = 1.12;
      P.round(0, 0.42, 0.2, cols * w + 0.2, 3.5, 0.36, '#121317', M.gloss, 0.03);
      const kinds = [0, 3, 1, 2, 1, 2, 0, 3, 0, 1, 3, 1, 0, 2, 3];
      const cl = ['#c9ccd1', '#1b1c1f', '#b08d4a', '#d7dadf', '#7d2027', '#2d2f33', '#c98a3a', '#9aa1a8'];
      for (let r = 0; r < 3; r++) for (let c = 0; c < cols; c++) {
        const x = (c - (cols - 1) / 2) * w;
        const y = 0.52 + r * 1.12;
        P.box(x, y, 0.36, w - 0.08, 1.04, 0.05, '#e8c79a', M.int);
        P.box(x, y + 1.0, 0.44, w - 0.12, 0.03, 0.06, '#ffd9a0', M.glow);
        for (const s of [-1, 1]) P.box(x + s * (w / 2 - 0.02), y, 0.46, 0.04, 1.08, 0.24, '#1a1c20', M.gloss);
        P.box(x, y - 0.04, 0.46, w, 0.05, 0.24, '#1a1c20', M.gloss);
        const i = r * cols + c;
        rim(P, x, y + 0.5, 0.5, 0.42, kinds[i], cl[(i * 3 + r) % cl.length], i % 4 === 1 ? '#c9a24a' : '#d9dce0');
      }
      P.box(0, 3.92, 0.42, cols * w + 0.2, 0.08, 0.3, '#1a1c20', M.gloss);
      P.decal(ex.glow, R(520, 392, 240, 64), 0, 4.12, 0.5, 1.5, 0.36);
      tireRack(spot(F, -8.95, 6.1, H2), 3.0, 3, 6, '#ff8a3c', true);
      coveredCar(spot(F, -7.3, -5.9, 0.06), '#4b1420', 4.5, 2.05);
      const Q = spot(F, -5.2, -8.6);
      Q.round(0, 0, 0.1, 0.9, 1.9, 0.5, '#1c1e22', M.gloss, 0.03); Q.box(0, 1.3, 0.36, 0.7, 0.4, 0.01, '#101215', M.gloss); Q.decal(ex.glow, R(512, 0, 256, 128), 0, 1.5, 0.37, 0.66, 0.36);
      for (let i = 0; i < 3; i++) Q.box(-0.2 + i * 0.2, 1.12, 0.36, 0.08, 0.05, 0.02, ['#ff5a4a', '#ffc83d', '#7fe08a'][i], M.glow);
    },
    (F, K, ex) => { // Lounge (links vorne)
      const M = F.M;
      F.box(7.75, 0, 4.9, 3.4, 0.12, 6.4, '#3b2a1e', { mat: M.gloss });
      F.box(6.03, 0.02, 4.9, 0.03, 0.05, 6.4, ORG, { mat: M.glow });
      F.floor(6.4, 2.3, 9.4, 7.6, 0.125, M.wood, 1.4);
      // Holzlamellen an der Wand
      const W = spot(F, C.x1 - 0.12, 4.9, -H2);
      for (let i = 0; i < 42; i++) W.box(-3.1 + i * 0.151, 0.2, 0.03, 0.07, 3.9, 0.07, i % 3 ? '#7a5233' : '#6b472b', M.int);
      W.round(0, 1.45, 0.1, 2.5, 1.42, 0.07, '#0b0c0e', M.gloss, 0.02); W.decal(ex.glow, R(768, 0, 256, 128), 0, 2.16, 0.14, 2.36, 1.28);
      W.decal(ex.panel, R(576, 128, 192, 256), -2.35, 2.3, 0.1, 1.0, 1.36);
      sofa(spot(F, 6.95, 4.9, H2, 0.12), 2.6, '#3d3f45');
      const T = spot(F, 8.1, 4.9, 0, 0.12);
      T.round(0, 0.36, 0, 0.62, 0.05, 1.2, '#1a1b1e', M.gloss, 0.02); for (const s of [-1, 1]) T.box(0, 0, s * 0.45, 0.5, 0.36, 0.04, '#c9a24a', M.steel);
      T.round(0.05, 0.41, 0.2, 0.22, 0.02, 0.3, '#ff8a3c', M.int, 0.005, 0.3); T.cyl(-0.12, 0.41, -0.25, 0.04, 0.035, 0.09, 12, '#f2f2f0', M.gloss); T.cyl(0.1, 0.41, -0.36, 0.04, 0.035, 0.09, 12, '#f2f2f0', M.gloss);
      // Kaffeebar
      const K2 = spot(F, 9.0, 2.35, -H2, 0.12);
      K2.round(0, 0, 0, 1.3, 0.95, 0.6, '#1c1e22', M.gloss, 0.02); K2.round(0, 0.95, 0, 1.36, 0.05, 0.64, '#c9a07a', M.gloss, 0.015);
      K2.round(-0.25, 1.0, -0.05, 0.42, 0.42, 0.36, '#b3261e', M.gloss, 0.05); K2.box(-0.25, 1.1, 0.14, 0.3, 0.14, 0.02, '#101114', M.gloss); K2.cyl(-0.25, 1.0, 0.16, 0.05, 0.05, 0.01, 12, '#c9ced4', M.steel);
      for (let i = 0; i < 4; i++) K2.cyl(0.25 + (i % 2) * 0.12, 1.0 + ((i / 2) | 0) * 0.085, 0, 0.042, 0.035, 0.08, 12, '#f2efe8', M.gloss);
      // Pflanzen
      for (const [x, z] of [[6.5, 7.7], [9.0, 7.75]]) {
        const G = spot(F, x, z, x, 0.12);
        G.cyl(0, 0, 0, 0.24, 0.18, 0.5, 16, '#e8e4da', M.gloss); G.cyl(0, 0.48, 0, 0.22, 0.22, 0.02, 14, '#3a2a1e');
        for (let i = 0; i < 13; i++) { const a = i * 2.4; const l = 0.55 + (i % 4) * 0.17; const g = new THREE.PlaneGeometry(0.17, l, 1, 3).translate(0, l / 2, 0); const q = g.attributes.position; for (let k = 0; k < q.count; k++) { const y = q.getY(k) / l; q.setX(k, q.getX(k) * (1 - y * y * 0.9)); q.setZ(k, y * y * l * 0.75); } g.computeVertexNormals(); G.geo(paint(g, ['#3f7d4a', '#4f9158', '#35693f'][i % 3]).rotateY(a).translate(Math.sin(a) * 0.05, 0.5 + (i % 3) * 0.12, Math.cos(a) * 0.05), M.int); }
      }
      // Neonschild und Glaswand zur Halle
      const N = spot(F, C.x1 - 0.1, -0.6, -H2);
      N.round(0, 1.9, 0.02, 2.5, 1.14, 0.05, '#0d0e11', M.gloss, 0.03); N.decal(ex.glow, R(768, 260, 256, 118), 0, 2.47, 0.06, 2.3, 1.06);
      F.box(6.06, 0.12, 3.15, 0.03, 1.0, 2.9, '#ffffff', { mat: M.glass }); F.box(6.06, 1.12, 3.15, 0.05, 0.05, 2.95, '#c9ced4', { mat: M.steel });
      for (const z of [1.7, 4.6]) F.box(6.06, 0.1, z, 0.05, 1.05, 0.05, '#c9ced4', { mat: M.steel });
      F.box(6.06, 0.12, 7.0, 0.03, 1.0, 2.0, '#ffffff', { mat: M.glass }); F.box(6.06, 1.12, 7.0, 0.05, 0.05, 2.05, '#c9ced4', { mat: M.steel }); F.box(6.06, 0.1, 6.0, 0.05, 1.05, 0.05, '#c9ced4', { mat: M.steel });
    },
    (F, K, ex) => { // Motor, Lackierecke, Wagen, Kleinteile
      const M = F.M;
      engineOnStand(spot(F, 7.9, -2.5, -H2 - 0.35), '#3b3f45', '#ff8a3c');
      toolCart(spot(F, 8.75, -4.3, -H2), 1.0, '#ff8a3c', { drawers: 5 });
      // Farbregal mit Dosen, Farbfächer
      const L = spot(F, 8.95, -6.6, -H2);
      for (const s of [-1, 1]) L.box(s * 1.2, 0, 0, 0.05, 2.3, 0.4, '#1a1c20', M.gloss);
      for (let r = 0; r < 5; r++) { L.box(0, 0.15 + r * 0.5, 0, 2.4, 0.035, 0.4, '#1a1c20', M.gloss); L.box(0, 0.13 + r * 0.5, 0.2, 2.36, 0.015, 0.015, LED, M.glow); if (r < 4) for (let i = 0; i < 11; i++) { const c = ['#c1121f', '#ff7a00', '#f5c400', '#0f8a5f', '#0a9ad6', '#1e4fb8', '#7b2cbf', '#d63384', '#151618', '#8a9096', '#f2f2f0'][(i + r * 3) % 11]; const x = -1.05 + i * 0.21; L.cyl(x, 0.185 + r * 0.5, 0.02, 0.085, 0.085, 0.2, 14, '#c9ced4', M.steel); L.cyl(x, 0.225 + r * 0.5, 0.02, 0.0865, 0.0865, 0.12, 14, c, M.gloss, true); } }
      L.decal(ex.panel, R(768, 128, 256, 128), 0, 2.75, 0.02, 1.7, 0.85);
      compressor(spot(F, 5.3, -8.35, 0), '#24272c');
      weldCart(spot(F, 7.1, -8.3, 0.2));
      const P = spot(F, 0, 0);
      drum(P, -4.1, -8.45, '#ff8a3c'); tireStack(P, -3.45, -8.3, 4);
      // Lackierpistolen und Schläuche an der Torwand
      const G = spot(F, 6.2, C.z0 + 0.1);
      G.decal(ex.panel, R(192, 128, 192, 256), 1.7, 2.75, 0.06, 1.0, 1.34); G.box(1.7, 2.06, 0.02, 1.1, 1.42, 0.05, '#0d0e11', M.gloss);
      G.decal(ex.glow, R(330, 392, 180, 64), -2.0, 3.6, 0.08, 1.3, 0.46);
      for (const x of [-1.1, -0.2]) { G.ring(x, 2.2, 0.16, 0.26, 0.035, x < -1 ? '#e3b23c' : '#c0392b', M.gloss, 'z', 24); G.ring(x, 2.2, 0.2, 0.2, 0.03, x < -1 ? '#e3b23c' : '#c0392b', M.gloss, 'z', 24); G.rod(x, 2.2, 0.1, 0.1, 0.2, 'z', '#22252a', M.gloss, 14); }
      P.decal(ex.panel, R(768, 384, 128, 128), -6.9, 3.4, C.z1 - 0.16, 0.7, 0.7, Math.PI);
      // Rollhocker, Rollbrett, Lampe auf Stativ
      const S = spot(F, 5.2, 6.6);
      S.cyl(0, 0.42, 0, 0.19, 0.19, 0.07, 18, '#22252a', M.gloss); S.cyl(0, 0.1, 0, 0.025, 0.025, 0.34, 8, '#c9ced4', M.steel); for (let i = 0; i < 5; i++) { const a = i * 1.257; S.bar([0, 0.11, 0], [Math.cos(a) * 0.24, 0.06, Math.sin(a) * 0.24], 0.014, '#c9ced4'); S.ball(Math.cos(a) * 0.24, 0.035, Math.sin(a) * 0.24, 0.035, '#17181a'); }
      for (const [x, z, a] of [[-6.8, 4.0, 2.1], [6.7, -4.9, -0.85]]) {
        const T = spot(F, x, z, a);
        for (let i = 0; i < 3; i++) { const b = i * 2.094; T.bar([0, 0.75, 0], [Math.cos(b) * 0.45, 0, Math.sin(b) * 0.45], 0.013, '#22252a', M.gloss); }
        T.cyl(0, 0.7, 0, 0.016, 0.016, 1.1, 8, '#c9ced4', M.steel); T.round(0, 1.78, 0.03, 0.62, 0.24, 0.08, '#22252a', M.gloss, 0.02); T.box(0, 1.8, 0.075, 0.56, 0.2, 0.01, '#fff4dc', M.glow);
      }
      F.box(3.6, 0.05, -6.6, 0.5, 0.05, 1.1, '#c0392b', { mat: M.gloss, ry: 0.5 });
      for (const [x, z] of [[-0.2, 0.42], [0.2, 0.42], [-0.2, -0.42], [0.2, -0.42]]) { const c = Math.cos(0.5); const n = Math.sin(0.5); F.box(3.6 + x * c + z * n, 0, -6.6 - x * n + z * c, 0.07, 0.06, 0.07, '#17181a', { mat: M.gloss }); }
    },
  ],
};

// ---------------------------------------------------------------- Flugplatz: Graham Aero & Auto

const A = { x0: -12.5, x1: 19.5, z0: -11.5, z1: 13, h: 8 };

/** Triebwerk auf einem Gestell. */
function jetEngine(P) {
  const M = P.M;
  for (const s of [-1, 1]) { P.bar([-0.9, 0.08, s * 0.5], [-0.9, 0.95, s * 0.62], 0.035, '#f5c21b', M.gloss); P.bar([0.9, 0.08, s * 0.5], [0.9, 0.95, s * 0.5], 0.035, '#f5c21b', M.gloss); P.bar([-1.1, 0.1, s * 0.5], [1.1, 0.1, s * 0.5], 0.04, '#f5c21b', M.gloss); for (const x of [-1, 1]) P.rod(x, 0.07, s * 0.5, 0.07, 0.05, 'z', '#1a1b1d', M.int, 12); }
  const prof = [[0.5, -1.25], [0.62, -1.2], [0.68, -1.0], [0.66, -0.5], [0.6, 0.1], [0.5, 0.55], [0.4, 0.95], [0.34, 1.25]];
  P.geo(paint(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28), '#d5dade').rotateZ(H2).translate(0, 1.28, 0), M.steel);
  P.geo(paint(new THREE.LatheGeometry([[0.5, -1.25], [0.47, -1.0], [0.47, -0.6]].map(([r, y]) => new THREE.Vector2(r, y)), 28), '#6d747c').rotateZ(H2).translate(0, 1.28, 0), M.steel);
  // Fächer
  for (let i = 0; i < 22; i++) P.geo(paint(new THREE.BoxGeometry(0.02, 0.36, 0.1).rotateY(0.6).translate(0, 0.28, 0), i % 2 ? '#8f98a1' : '#a9b1b9').rotateX((i / 22) * Math.PI * 2).translate(1.02, 1.28, 0), M.steel);
  P.geo(paint(new THREE.ConeGeometry(0.12, 0.26, 16).rotateZ(-H2), '#2a2d31').translate(1.14, 1.28, 0), M.gloss);
  P.geo(paint(new THREE.CircleGeometry(0.47, 24).rotateY(H2), '#15171a').translate(0.75, 1.28, 0), M.int);
  P.geo(paint(new THREE.ConeGeometry(0.2, 0.7, 16).rotateZ(H2), '#8a7a66').translate(-1.45, 1.28, 0), M.steel);
  for (let i = 0; i < 7; i++) { const a = -0.9 + i * 0.36; P.hose([[0.4, 1.28 + Math.cos(a) * 0.68, Math.sin(a) * 0.68], [0, 1.28 + Math.cos(a) * 0.7, Math.sin(a + 0.15) * 0.7], [-0.6, 1.28 + Math.cos(a) * 0.56, Math.sin(a + 0.1) * 0.56]], 0.016, ['#c9a06a', '#b3261e', '#9aa1a8'][i % 3], M.steel, 12); }
  P.ring(0.3, 1.28, 0, 0.67, 0.02, '#8f98a1', M.steel, 'x', 28); P.ring(-0.35, 1.28, 0, 0.57, 0.02, '#8f98a1', M.steel, 'x', 28);
  P.round(0, 0.6, 0, 0.5, 0.18, 0.3, '#5c6168', M.steel, 0.03);
}

const AIRFIELD = {
  size: A, y: 540, title: 'Graham Aero & Auto', floorY: 0.13,
  cam: { x: 7.4, z0: -7.6, z1: 7.6, y1: 6 },
  light: { sun: [-0.35, 1, 0.35], sunI: 3.2, sunC: '#fffaf0', sky: '#f2f7ff', ground: '#8d8a84', hemiI: 1.15, env: 1.0, exposure: 0.76, fill: 0.18, room: 0.24 },
  strips: [[-4, 7, 0, 1.4, 16, 0, 7, '#f4f9ff'], [0.5, 7, 0, 1.4, 16, 0, 7, '#f4f9ff'], [5, 7, 0, 1.4, 16, 0, 7, '#f4f9ff'], [-9, 4, 0, 3, 14, 1.1, 2.2, '#dfeeff']],
  walls: ['#aeb6bd', '#8b9299'],
  lamps: [
    [-6, 7, -6, 4, 0.36, [1, 0.98, 0.94]], [0, 7, -6, 4, 0.36, [1, 0.98, 0.94]], [6, 7, -6, 4, 0.36, [1, 0.98, 0.94]], [13, 7, -5, 4, 0.36, [1, 0.98, 0.94]],
    [-6, 7, 1, 4, 0.36, [1, 0.98, 0.94]], [0, 7, 1, 4, 0.42, [1, 0.98, 0.94]], [6, 7, 1, 4, 0.36, [1, 0.98, 0.94]], [13, 7, 2, 4, 0.36, [1, 0.98, 0.94]],
    [-6, 7, 8, 4, 0.36, [1, 0.98, 0.94]], [0, 7, 8, 4, 0.36, [1, 0.98, 0.94]], [6, 7, 8, 4, 0.36, [1, 0.98, 0.94]], [13, 7, 9, 4, 0.36, [1, 0.98, 0.94]],
    [-10.6, 4.4, 5, 2.2, 0.5, [1, 0.86, 0.66]], [-4, 1.7, 12.2, 1.5, 0.5, [0.75, 0.9, 1]], [-11.8, 1.6, -2, 1.6, 0.4, [0.9, 0.95, 1]], [0, 2.4, -11, 2, 0.3, [1, 1, 1]],
  ],
  atlas: atlasAir,
  mech: { greet: [2.3, 0.5], route: [[2.6, -3.7], [-2.6, -3.7]], idle: [-2.7, 1.0], work: [-1.68, 1.2] },
  lift: 'posts',
  steps: [
    (F, K, ex) => { // Hülle: heller Boden, Trapezblech, Fensterband
      const M = F.M;
      const floor = K.floorMat((g, w, h, rand) => {
        g.fillStyle = '#a9aeb2'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 1500; i++) { const v = 150 + rand() * 45; g.fillStyle = `rgba(${v},${v + 3},${v + 5},.25)`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3); }
        g.strokeStyle = 'rgba(70,75,80,.18)'; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(rand() * w, rand() * h); g.quadraticCurveTo(rand() * w, rand() * h, rand() * w, rand() * h); g.stroke(); }
        g.fillStyle = 'rgba(70,74,78,.55)'; g.fillRect(0, 0, w, 1.5); g.fillRect(0, 0, 1.5, h);
      }, 0.28);
      F.floor(A.x0, A.z0, A.x1, A.z1, 0, floor, 4);
      walls(F, A, 0, 2.4, '#dfe3e6'); walls(F, A, 2.4, A.h, '#c9ced2');
      walls(F, A, 2.32, 2.5, '#12395f', M.gloss, 0.03); walls(F, A, 0, 0.18, '#5b6168', M.gloss, 0.04);
      F.box(3.5, A.h, 0.75, 32.4, 0.12, 24.9, '#dfe3e6');
      // Trapezblech: senkrechte Rippen
      const rib = (x, z, ry, L) => { const P = spot(F, x, z, ry); for (let i = 0; i * 0.5 < L; i++) P.box(-L / 2 + 0.25 + i * 0.5, 2.55, 0.02, 0.2, 5.4, 0.06, '#d6dade', M.int); };
      rib(3.5, A.z1, Math.PI, 32); rib(3.5, A.z0, 0, 32); rib(A.x0, 0.75, H2, 24.5); rib(A.x1, 0.75, -H2, 24.5);
      gate(F, A, 6.2, 5.0, '#c4cace', '#12395f', '#12395f');
      // Oberlichter in der Stirnwand und rechts (hell)
      const win = (x, z, ry, n) => { const P = spot(F, x, z, ry); for (let i = 0; i < n; i++) { const lx = (i - (n - 1) / 2) * 2.6; P.box(lx, 5.4, 0.06, 2.3, 1.5, 0.06, '#dcecfb', M.glow); P.box(lx, 6.12, 0.1, 2.3, 0.05, 0.05, '#7c848b', M.gloss); P.box(lx, 5.4, 0.1, 0.05, 1.5, 0.05, '#7c848b', M.gloss); for (const s of [-1, 1]) P.box(lx + s * 1.17, 5.35, 0.09, 0.07, 1.6, 0.1, '#7c848b', M.gloss); P.box(lx, 5.33, 0.09, 2.4, 0.07, 0.1, '#7c848b', M.gloss); P.box(lx, 6.88, 0.09, 2.4, 0.07, 0.1, '#7c848b', M.gloss); } };
      win(9.5, A.z1, Math.PI, 7); win(A.x1, 0.75, -H2, 8);
    },
    (F, K, ex) => { // Dachtragwerk, Hallenleuchten, Kran
      const M = F.M;
      const P = spot(F, 0, 0);
      for (let i = 0; i < 6; i++) {
        const z = -9.6 + i * 4.2;
        for (const y of [6.75, 7.75]) P.box(3.5, y, z, 32, 0.12, 0.14, '#f2f4f5', M.gloss);
        for (let k = 0; k < 20; k++) { const x = -12.5 + k * 1.6; P.bar([x, k % 2 ? 6.8 : 7.8, z], [x + 1.6, k % 2 ? 7.8 : 6.8, z], 0.035, '#e6e9eb', M.gloss, 5); }
      }
      for (const x of [-6, 0, 6, 13]) for (const z of [-6, 1, 8]) { P.cyl(x, 6.35, z, 0.12, 0.42, 0.3, 18, '#3a3e45', M.gloss, true); P.cyl(x, 6.36, z, 0.38, 0.38, 0.02, 18, '#ffffff', M.glow); P.bar([x, 6.65, z], [x, 7.95, z], 0.012, '#3a3e45'); }
      // Brückenkran
      const Y = '#f5c21b';
      for (const z of [-10.6, 12.2]) P.box(3.5, 6.0, z, 31.6, 0.3, 0.22, Y, M.gloss);
      P.box(-3.4, 6.25, 0.8, 0.42, 0.5, 23, Y, M.gloss); P.decal(ex.panel, R(256, 480, 512, 32), -3.18, 6.5, 4, 8, 0.44, H2); P.decal(ex.panel, R(384, 392, 256, 80), -3.18, 6.5, -4, 1.3, 0.42, H2);
      P.round(-3.4, 5.75, 4.4, 0.8, 0.5, 0.9, '#c98f10', M.gloss, 0.04); for (const s of [-0.05, 0.05]) P.bar([-3.4 + s, 4.3, 4.4], [-3.4 + s, 5.8, 4.4], 0.008, '#3a3e45'); P.round(-3.4, 4.05, 4.4, 0.18, 0.28, 0.14, Y, M.gloss, 0.03); P.ring(-3.4, 3.92, 4.4, 0.09, 0.022, '#3a3e45', M.steel, 'z', 14, 4.6);
      // Bodenmarkierung
      const mk = (x, z, w, d, c = '#f5c21b') => P.box(x, 0.003, z, w, 0.005, d, c, M.int);
      for (const s of [-1, 1]) { mk(s * 2.9, 0, 0.12, 8.4); mk(0, s * 4.2, 5.92, 0.12); }
      mk(-8.4, 0.75, 0.1, 24); mk(8.0, 0.75, 0.1, 24, '#ffffff'); for (let i = 0; i < 9; i++) mk(13.8, -10.6 + i * 2.8, 0.14, 1.4, '#ffffff');
      P.decal(ex.panel, R(128, 392, 250, 80), 0, 0.012, 5.2, 2.6, 0.84, Math.PI, -H2); // liegt flach auf dem Boden
      groundShade(F, K, A, (blob) => { blob(0, 0, 1.6, 3.2, 0.4); blob(13, 1.2, 4.5, 6, 0.3); blob(-10.6, 5, 2, 4, 0.3); for (const [x, z] of [[-6, -6], [0, -6], [6, -6], [-6, 8], [0, 8], [6, 8], [6, 1]]) blob(x, z, 2.6, 2.6, 0.14, '255,255,255'); });
    },
    (F, K, ex) => { // Kleinflugzeug mit offener Motorhaube, Leiter, Bremsklötze
      const M = F.M;
      const { body, glass } = buildLightPlane({ main: '#12395f', accent: '#f5c21b' });
      F.geo(body.rotateY(-H2).translate(13.4, 0.05, 1.2), M.gloss);
      F.geo(glass.rotateY(-H2).translate(13.4, 0.05, 1.2), M.glass);
      const P = spot(F, 13.4, 1.2);
      for (const [x, z] of [[0.4, -1.28], [0.4, 1.28]]) for (const s of [-1, 1]) P.box(-x + s * 0.3, 0, z, 0.12, 0.13, 0.3, '#f5c21b', M.gloss, 0, s * 0.3);
      // Podest
      const L = spot(F, 9.6, 3.4, H2 + 0.3);
      for (const s of [-1, 1]) { L.bar([s * 0.35, 0, 0.7], [s * 0.35, 1.3, 0], 0.025, '#c9ced4'); L.bar([s * 0.35, 0, -0.5], [s * 0.35, 1.3, -0.4], 0.025, '#c9ced4'); L.bar([s * 0.35, 1.3, -0.45], [s * 0.35, 2.2, -0.45], 0.018, '#f5c21b', M.gloss); }
      for (let i = 1; i < 5; i++) L.box(0, i * 0.26, 0.7 - i * 0.14, 0.7, 0.03, 0.2, '#9aa1a8', M.steel);
      L.box(0, 1.3, -0.2, 0.76, 0.04, 0.56, '#9aa1a8', M.steel); L.bar([-0.35, 2.2, -0.45], [0.35, 2.2, -0.45], 0.018, '#f5c21b', M.gloss);
      jetEngine(spot(F, 9.4, -7.2, 0.35));
      for (const [x, z] of [[8.9, 9.4], [9.5, 9.9], [17.8, -4.6], [8.4, -3.9]]) { const c = spot(F, x, z); c.box(0, 0, 0, 0.34, 0.03, 0.34, '#22252a', M.gloss); c.cyl(0, 0.03, 0, 0.035, 0.13, 0.46, 14, '#ff6a1f', M.gloss); c.cyl(0, 0.2, 0, 0.083, 0.101, 0.09, 14, '#ffffff', M.gloss); }
    },
    (F, K, ex) => { // Hochregale an der Torseite und rechts
      const M = F.M;
      const rack = (x, z, ry, n) => {
        const P = spot(F, x, z, ry);
        for (let i = 0; i <= n; i++) for (const s of [-1, 1]) { P.box((i - n / 2) * 2.6, 0, s * 0.45, 0.09, 4.6, 0.08, '#12395f', M.gloss); if (s > 0) for (let k = 0; k < 4; k++) P.bar([(i - n / 2) * 2.6, 0.2 + k * 1.05, -0.45], [(i - n / 2) * 2.6, 1.0 + k * 1.05, 0.45], 0.014, '#12395f', M.gloss, 5); }
        for (let r = 0; r < 3; r++) for (const s of [-1, 1]) P.box(0, 1.2 + r * 1.35, s * 0.45, n * 2.6, 0.12, 0.05, '#ff7a1f', M.gloss);
        for (let r = 0; r < 4; r++) for (let i = 0; i < n * 2; i++) {
          const y = r ? 1.33 + (r - 1) * 1.35 : 0;
          const lx = (i - n + 0.5) * 1.3;
          const k = (r * 7 + i * 5 + ((ry * 3) | 0)) % 6;
          P.box(lx, y, 0, 1.14, 0.12, 0.86, '#b98f5e');
          if (k < 2) { P.round(lx, y + 0.12, 0, 1.0, 0.72, 0.78, ['#c7a274', '#b88f5c'][k], M.int, 0.01); P.box(lx, y + 0.12, 0.392, 0.12, 0.72, 0.004, '#e6d3b0'); P.box(lx + 0.28, y + 0.5, 0.393, 0.22, 0.16, 0.004, '#f4f4f0'); } else if (k === 2) { for (const s of [-0.26, 0.26]) drum(P, lx + s, 0, s < 0 ? '#2f6fb0' : '#2a6b4a', y + 0.12); } else if (k === 3) { for (let q = 0; q < 6; q++) P.box(lx - 0.36 + (q % 3) * 0.36, y + 0.12 + ((q / 3) | 0) * 0.34, 0, 0.33, 0.31, 0.7, ['#c62828', '#f9a825', '#1565c0'][q % 3], M.gloss); } else if (k === 4) tireStack(P, lx, 0, 3, 0.4); else { P.rod(lx, y + 0.42, 0, 0.3, 0.9, 'x', '#dfe3e6', M.int, 16); P.rod(lx, y + 0.42, 0, 0.1, 0.96, 'x', '#8f7a5a', M.int, 10); }
        }
      };
      rack(-7.6, -10.8, 0, 3); rack(11.4, -10.8, 0, 5);
    },
    (F, K, ex) => { // Stirnwand: Werkbänke, Werkzeugwand, Firmenschild, Bildschirme
      const M = F.M;
      const P = spot(F, 0, A.z1 - 0.06, Math.PI);
      P.round(0, 3.3, 0.02, 6.2, 1.62, 0.08, '#12395f', M.gloss, 0.03); P.decal(ex.panel, R(0, 0, 512, 128), 0, 4.1, 0.07, 6.0, 1.5);
      workbench(P.at(-0.3, 0.45), 6.0, { topC: '#c79a63', body: '#1d5a96', vise: true });
      toolWall(P.at(-0.3, 0.06), 5.8, 1.05, 1.15, '#e9edf0', 1);
      workbench(P.at(6.0, 0.45), 3.6, { topC: '#c9ced4', body: '#1d5a96', vise: false, clutter: false });
      const D = P.at(6.0, 0.3);
      for (const [s, r] of [[-1, R(512, 0, 256, 128)], [1, R(768, 0, 256, 128)]]) { D.round(s * 0.8, 1.15, 0.05, 1.36, 0.78, 0.05, '#17191d', M.gloss, 0.02); D.decal(ex.glow, r, s * 0.8, 1.54, 0.078, 1.28, 0.7); D.box(s * 0.8, 0.93, 0, 0.1, 0.3, 0.08, '#17191d', M.gloss); D.round(s * 0.8, 0.935, 0.3, 0.5, 0.02, 0.17, '#22252a', M.gloss, 0.006); }
      P.decal(ex.panel, R(0, 128, 192, 256), -4.6, 2.0, 0.1, 1.1, 1.46); P.decal(ex.panel, R(192, 128, 192, 256), -5.95, 2.0, 0.1, 1.1, 1.46);
      P.decal(ex.panel, R(576, 128, 256, 192), -8.1, 1.7, 0.1, 2.0, 1.5); P.decal(ex.panel, R(832, 128, 192, 128), 9.6, 1.9, 0.1, 1.9, 1.26);
      P.decal(ex.panel, R(836, 262, 88, 88), 9.1, 3.1, 0.1, 0.7, 0.7); P.decal(ex.panel, R(932, 262, 88, 88), 10.1, 3.1, 0.1, 0.7, 0.7);
      toolCart(P.at(3.35, 0.55), 1.1, '#1d5a96', { drawers: 7, h: 1.05 }); toolCart(P.at(-4.7, 0.55), 1.1, '#c62828', { drawers: 6 });
      extinguisher(P, 3.95, 1.5, 0.04);
      for (const x of [-8, -16]) { const H = P.at(x, 0.3); H.round(0, 0, 0, 1.1, 1.95, 0.5, '#8f979e', M.gloss, 0.02); for (const s of [-1, 1]) { H.box(s * 0.27, 0.06, 0.252, 0.51, 1.84, 0.012, '#a9b1b8', M.gloss); H.rod(s * 0.06, 1.0, 0.28, 0.01, 0.16, 'y', '#22252a'); } }
    },
    (F, K, ex) => { // Büro auf der Galerie (rechts), Kleinteileregal, Prüfwagen
      const M = F.M;
      const P = spot(F, A.x0 + 1.55, 5.4, H2); // +z zeigt in die Halle
      P.box(0, 2.9, 0, 9, 0.2, 3.1, '#8f979e', M.steel); P.box(0, 2.78, 1.5, 9, 0.32, 0.12, '#f5c21b', M.gloss);
      for (const x of [-4.3, 0, 4.3]) P.box(x, 0, 1.35, 0.18, 2.9, 0.18, '#12395f', M.gloss);
      P.box(0, 3.1, -0.9, 9, 2.7, 0.06, '#e9edf0'); P.box(0, 3.1, 0.6, 9, 0.9, 0.08, '#dfe3e6'); P.box(0, 4.0, 0.6, 9, 1.5, 0.03, '#ffffff', M.glass); P.box(0, 5.5, 0, 9.1, 0.14, 1.9, '#dfe3e6');
      for (let i = 0; i <= 6; i++) P.box(-4.5 + i * 1.5, 4.0, 0.6, 0.06, 1.5, 0.08, '#12395f', M.gloss);
      P.box(0, 5.42, -0.1, 7.5, 0.05, 0.3, '#fff1d6', M.glow); P.box(-2, 3.1, -0.4, 1.8, 0.75, 0.7, '#a77a4c', M.gloss); P.box(-2, 3.85, -0.3, 0.7, 0.42, 0.04, '#1a1b1e', M.gloss); P.box(-2, 3.88, -0.275, 0.62, 0.34, 0.01, '#8fd0ff', M.glow); P.box(2, 3.1, -0.6, 1.6, 1.8, 0.4, '#8f979e', M.gloss);
      P.decal(ex.panel, R(800, 392, 224, 80), 3.3, 3.6, 0.65, 1.3, 0.46);
      for (let i = 0; i <= 9; i++) P.cyl(-4.5 + i, 3.1, 1.45, 0.02, 0.02, 1.0, 6, '#f5c21b', M.gloss); for (const y of [3.6, 4.1]) P.rod(0, y, 1.45, 0.022, 9, 'x', '#f5c21b', M.gloss);
      // Treppe zur Galerie
      for (let i = 0; i < 12; i++) P.box(5.0 + i * 0.27, 2.75 - i * 0.24, 0.95, 0.28, 0.04, 0.9, '#9aa1a8', M.steel); for (const z of [0.5, 1.4]) { P.bar([4.8, 2.9, z], [8.2, -0.05, z], 0.05, '#12395f', M.gloss); P.bar([4.8, 3.9, z], [8.2, 0.95, z], 0.022, '#f5c21b', M.gloss); P.bar([8.15, 0, z], [8.15, 0.98, z], 0.022, '#f5c21b', M.gloss); }
      // darunter: Kleinteile in bunten Kästen, Werkbank
      shelf(P.at(-2.6, -1.1), 3.0, 2.3, 6, '#8f979e', 5, ['#c62828', '#1565c0', '#f9a825', '#2e7d32']);
      shelf(P.at(1.6, -1.1), 3.4, 2.3, 4, '#8f979e', 11);
      P.box(0, 2.84, -0.2, 7, 0.05, 0.16, '#ffffff', M.glow);
      const Q = spot(F, A.x0 + 0.1, -3.6, H2);
      Q.decal(ex.panel, R(384, 128, 192, 256), -1.2, 2.0, 0.02, 1.2, 1.6); Q.round(1.6, 1.0, 0.1, 1.5, 1.2, 0.24, '#f2f4f5', M.gloss, 0.03); Q.box(1.6, 1.3, 0.225, 0.5, 0.16, 0.004, '#c62828'); Q.box(1.6, 1.46, 0.225, 0.16, 0.5, 0.004, '#c62828', M.int); Q.box(1.6, 1.3, 0.224, 0.16, 0.3, 0.004, '#c62828');
      tireRack(spot(F, -11.9, -6.8, H2), 3.6, 3, 6, '#12395f'); tireMachine(spot(F, -10.2, -8.3, 0.5), '#1d5a96');
      compressor(spot(F, -11.7, -0.9, H2), '#1d5a96');
    },
    (F, K, ex) => { // Wagen rund ums Auto
      const M = F.M;
      const G = spot(F, -5.6, 7.0, 2.6); // Prüfwagen mit Bildschirm
      G.round(0, 0.12, 0, 0.8, 0.9, 0.6, '#e9edf0', M.gloss, 0.03); for (const sx of [-1, 1]) for (const sz of [-1, 1]) G.rod(sx * 0.32, 0.06, sz * 0.22, 0.06, 0.04, 'x', '#1a1b1d', M.int, 10); G.box(0, 0.3, 0.305, 0.7, 0.5, 0.01, '#1d5a96', M.gloss); G.box(0, 1.02, -0.1, 0.1, 0.3, 0.08, '#22252a', M.gloss); G.round(0, 1.25, -0.08, 1.0, 0.62, 0.06, '#17191d', M.gloss, 0.02); G.decal(ex.glow, R(512, 0, 256, 128), 0, 1.56, -0.045, 0.94, 0.54); G.hose([[0.3, 0.8, 0.3], [0.7, 0.2, 0.5], [1.4, 0.03, 0.9], [2.4, 0.02, 0.4]], 0.014, '#1a1b1d', M.gloss, 24);
      weldCart(spot(F, 5.9, 8.6, -2.4));
      engineOnStand(spot(F, -5.9, -5.6, 0.7), '#8f979e', '#12395f');
      toolCart(spot(F, 6.0, -5.9, -0.8), 1.0, '#f5c21b', { drawers: 5 });
      const J = spot(F, 5.2, 5.6, 0.7); J.box(0, 0.06, 0, 0.24, 0.07, 1.1, '#c62828', M.gloss); for (const s of [-1, 1]) { J.rod(s * 0.13, 0.06, 0.45, 0.06, 0.05, 'x', '#1a1b1d', M.steel, 10); } J.rod(0, 0.13, 0.42, 0.06, 0.03, 'y', '#c9ced4', M.steel, 12); J.bar([0, 0.1, -0.5], [0, 0.85, -0.95], 0.02, '#c9ced4');
      const Z = spot(F, 0, 0); for (const [x, z] of [[-3.4, 4.6], [3.4, 4.6], [-3.4, -4.6], [3.4, -4.6]]) { Z.cyl(x, 0, z, 0.16, 0.18, 0.05, 16, '#22252a', M.gloss); Z.cyl(x, 0.05, z, 0.03, 0.03, 0.9, 10, '#f5c21b', M.gloss); Z.ball(x, 0.97, z, 0.045, '#f5c21b'); }
    },
  ],
};

// ---------------------------------------------------------------- Tankstelle: Earl's Garage

const G0 = { x0: -7.4, x1: 7.4, z0: -7.4, z1: 7.2, h: 4.3 };

/** Schlafender Hund auf seiner Decke. */
export function dog(P) {
  const M = P.M;
  const c = '#a8703c';
  const d = '#6f4522';
  P.ball(0, 0.17, 0, 0.24, c, M.int, 1.05, 0.72, 1.5, 14);
  P.ball(0.02, 0.17, -0.22, 0.2, c, M.int, 1.1, 0.82, 1, 12);
  P.ball(0.2, 0.13, 0.42, 0.125, c, M.int, 1, 0.85, 1.15, 12);
  P.ball(0.27, 0.1, 0.53, 0.07, '#d9b78c', M.int, 1, 0.75, 1.4, 10);
  P.ball(0.31, 0.115, 0.62, 0.024, '#1a1210', M.gloss);
  for (const s of [-1, 1]) P.ball(0.2 + s * 0.11, 0.13, 0.38, 0.06, d, M.int, 0.45, 1.3, 1, 8);
  P.hose([[0.28, 0.05, 0.1], [0.36, 0.045, 0.26], [0.34, 0.045, 0.44]], 0.04, c, M.int, 8);
  P.hose([[0.2, 0.05, -0.3], [0.36, 0.045, -0.22], [0.42, 0.045, -0.06]], 0.045, c, M.int, 8);
  P.hose([[-0.05, 0.12, -0.42], [-0.2, 0.06, -0.52], [-0.34, 0.04, -0.38], [-0.38, 0.035, -0.2]], 0.026, d, M.int, 10);
}

const GAS = {
  size: G0, y: 520, title: "Earl's Garage", floorY: 0.03,
  cam: { x: 5.2, z0: -5.4, z1: 5.2, y1: 3.4 },
  light: { sun: [0.4, 1, -0.3], sunI: 2.5, sunC: '#ffe6c4', sky: '#fff0dc', ground: '#5c4a3c', hemiI: 0.6, env: 0.9, exposure: 0.84, fill: 0.07, room: 0.2 },
  strips: [[-2.3, 3.4, 1.6, 0.9, 0.9, 0, 11, '#ffdca4'], [2.3, 3.4, 1.6, 0.9, 0.9, 0, 11, '#ffdca4'], [-2.3, 3.4, -2.4, 0.9, 0.9, 0, 11, '#ffdca4'], [2.3, 3.4, -2.4, 0.9, 0.9, 0, 11, '#ffdca4'], [-6.5, 2, 1, 1.4, 2.6, 1.4, 5, '#ffc676']],
  walls: ['#4a2d20', '#2a1d14'],
  lamps: [
    [-2.4, 2.9, 1.7, 2.0, 0.9, [1, 0.82, 0.58]], [2.4, 2.9, 1.7, 2.0, 0.9, [1, 0.82, 0.58]], [-2.4, 2.9, -2.5, 2.0, 0.85, [1, 0.82, 0.58]], [2.4, 2.9, -2.5, 2.0, 0.85, [1, 0.82, 0.58]],
    [0, 2.2, 6.5, 1.6, 0.85, [1, 0.84, 0.62]], [-3.5, 2.2, 6.6, 1.3, 0.5, [1, 0.7, 0.4]], [-6.9, 2.0, 1.0, 1.7, 0.8, [1, 0.68, 0.36]], [6.7, 1.6, 4.4, 1.4, 0.6, [1, 0.72, 0.42]],
    [6.8, 2.8, -0.6, 1.5, 0.9, [1, 0.32, 0.2]], [-6.2, 1.2, -5.2, 1.3, 0.6, [1, 0.45, 0.14]], [5.6, 2.6, -5.8, 1.5, 0.5, [1, 0.76, 0.46]], [0, 3.6, 0, 2.2, 0.3, [1, 0.8, 0.55]],
    [-5.4, 2.6, 5.8, 1.3, 0.4, [1, 0.74, 0.45]], [0, 3.2, -6.8, 1.6, 0.35, [1, 0.74, 0.45]], [6.7, 1.7, 6.2, 1.2, 0.5, [0.6, 0.85, 1]], [0, 0.4, 0, 1.6, 0.18, [1, 0.7, 0.4]],
  ],
  atlas: atlasGas,
  mech: { greet: [2.1, 0.35], route: [[2.4, -3.3], [-2.4, -3.3]], idle: [-2.45, 1.0], work: [-1.6, 1.2] },
  lift: 'piston',
  steps: [
    (F, K, ex) => { // Hülle: Backstein, Dielen, Balken
      const M = F.M;
      const brick = K.floorMat((g, w, h, rand) => {
        g.fillStyle = '#7a6f63'; g.fillRect(0, 0, w, h);
        const rows = 12;
        const rh = h / rows;
        for (let r = 0; r < rows; r++) for (let i = -1; i < 5; i++) { const x = (i + (r % 2) * 0.5) * (w / 4); const v = rand(); g.fillStyle = `rgb(${108 + v * 38},${60 + v * 25},${47 + v * 19})`; const p = (xx) => { g.fillRect(xx + 1.5, r * rh + 1.5, w / 4 - 3, rh - 3); }; p(x); if (x < 0) p(x + w); }
        for (let i = 0; i < 700; i++) { g.fillStyle = rand() < 0.5 ? 'rgba(30,14,8,.16)' : 'rgba(255,220,190,.08)'; g.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 2); }
      }, 0.9);
      const floor = K.floorMat((g, w, h, rand) => {
        g.fillStyle = '#5f5a53'; g.fillRect(0, 0, w, h);
        for (let i = 0; i < 2600; i++) { const v = 70 + rand() * 55; g.fillStyle = `rgba(${v + 5},${v},${v - 7},.28)`; g.fillRect(rand() * w, rand() * h, 1 + rand() * 3, 1 + rand() * 3); }
        for (let i = 0; i < 26; i++) { const r = 14 + rand() * 40; const x = rand() * w; const y = rand() * h; for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) { const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r); const dark = i % 3; gr.addColorStop(0, dark ? 'rgba(34,28,22,.13)' : 'rgba(170,160,145,.1)'); gr.addColorStop(1, 'rgba(60,55,50,0)'); g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2); } }
        g.fillStyle = 'rgba(26,22,18,.6)'; g.fillRect(0, 0, w, 1.5); g.fillRect(0, 0, 1.5, h);
      }, 0.62);
      floor.envMapIntensity = 0.5;
      F.floor(G0.x0, G0.z0, G0.x1, G0.z1, 0, floor, 3.6);
      wallTex(F, 'n', G0.z0, G0.x0, G0.x1, 0, G0.h, brick, 1.05); wallTex(F, 's', G0.z1, G0.x0, G0.x1, 0, G0.h, brick, 1.05);
      wallTex(F, 'w', G0.x0, G0.z0, G0.z1, 0, G0.h, brick, 1.05); wallTex(F, 'e', G0.x1, G0.z0, G0.z1, 0, G0.h, brick, 1.05);
      const P = spot(F, 0, 0);
      // Holzdecke mit Balken und Stützen
      for (let i = 0; i < 38; i++) P.box(G0.x0 + 0.2 + i * 0.39, G0.h, -0.1, 0.37, 0.05, 14.6, ['#6b4527', '#5f3c21', '#74502f', '#66411f'][(i * 7) % 4]);
      for (let i = 0; i < 5; i++) { const z = -6.2 + i * 3.05; P.box(0, 3.86, z, 14.8, 0.34, 0.24, '#4d2f19'); for (const s of [-1, 1]) { P.box(s * 7.24, 0, z, 0.26, 4.0, 0.28, '#4d2f19'); P.bar([s * 7.1, 3.1, z], [s * 6.2, 3.92, z], 0.08, '#573619', M.int, 4); } }
      P.box(0, 3.74, 0, 0.22, 0.16, 14.6, '#573619');
      gate(F, G0, 4.8, 3.5, '#8a8174', '#5a3a22', '#6e6457');
      // Sockel aus Holz
      for (const [x, z, ry, L] of [[0, G0.z1 - 0.03, Math.PI, 14.8], [G0.x0 + 0.03, 0, H2, 14.6], [G0.x1 - 0.03, 0, -H2, 14.6]]) { const W = spot(F, x, z, ry); const n = Math.round(L / 0.3); for (let i = 0; i < n; i++) W.box(-L / 2 + (i + 0.5) * (L / n), 0, 0, L / n - 0.015, 1.0, 0.05, ['#6d472a', '#634025', '#745030'][i % 3]); W.box(0, 1.0, 0.02, L, 0.06, 0.1, '#4d2f19', M.gloss); }
      groundShade(F, K, G0, (blob, g, px, pz) => {
        for (const [x, z] of [[-2.4, 1.7], [2.4, 1.7], [-2.4, -2.5], [2.4, -2.5]]) blob(x, z, 2.7, 2.7, 0.2, '255,205,130');
        blob(0, 0, 1.4, 2.8, 0.45); blob(3.6, 3.6, 0.7, 0.45, 0.6, '12,9,7'); blob(-3.4, -3.8, 0.5, 0.7, 0.55, '12,9,7'); blob(1.2, -4.6, 0.35, 0.3, 0.5, '12,9,7'); blob(-6.2, -5.2, 1.6, 1.6, 0.4, '255,120,40');
        // Ölflecken und Risse (nur hier, nicht in der Kacheltextur: sonst wiederholen sie sich)
        for (let i = 0; i < 16; i++) blob(((i * 47) % 130) / 10 - 6.4, ((i * 83) % 128) / 10 - 6.3, 0.2 + (i % 5) * 0.13, 0.15 + (i % 4) * 0.12, 0.42, '16,12,9');
        g.strokeStyle = 'rgba(18,14,11,.55)'; g.lineWidth = 1; for (const [x, z, d] of [[-5.5, 1.5, 1], [3.2, -5.5, -1], [4.4, 5.8, 1], [-1.8, 4.6, -1]]) { let a = x; let b = z; g.beginPath(); g.moveTo(px(a), pz(b)); for (let k = 0; k < 9; k++) { a += 0.16 * d + Math.sin(k * 2.7) * 0.1; b += 0.2 * Math.cos(k * 1.9) + 0.08; g.lineTo(px(a), pz(b)); } g.stroke(); }
        g.strokeStyle = 'rgba(20,16,12,.35)'; g.lineWidth = 8; for (const s of [-0.78, 0.78]) { g.beginPath(); g.moveTo(px(s), pz(-7.2)); g.quadraticCurveTo(px(s * 1.1), pz(-4), px(s), pz(-2.2)); g.stroke(); }
      });
    },
    (F, K, ex) => { // Hängelampen, Stirnwand mit Werkbank
      const M = F.M;
      const P = spot(F, 0, 0);
      for (const x of [-2.4, 2.4]) for (const z of [1.7, -2.5]) { P.bar([x, 3.25, z], [x, 4.3, z], 0.012, '#1a1510', M.gloss); P.cyl(x, 2.98, z, 0.07, 0.36, 0.24, 20, '#2f5a46', M.gloss, true); P.cyl(x, 3.2, z, 0.05, 0.08, 0.1, 10, '#c9a24a', M.steel); P.ball(x, 3.02, z, 0.085, '#fff0c8', M.glow); P.cyl(x, 2.985, z, 0.3, 0.3, 0.006, 18, '#ffe2a6', M.glow); }
      const W = spot(F, 0, G0.z1 - 0.06, Math.PI);
      W.round(0, 2.78, 0.05, 4.0, 1.0, 0.08, '#4d2f19', M.int, 0.02); W.decal(ex.panel, R(0, 0, 512, 128), 0, 3.28, 0.095, 3.86, 0.92);
      for (const s of [-1, 1]) { W.bar([s * 1.2, 3.85, 0.1], [s * 1.2, 3.92, 0.42], 0.014, '#1a1510'); W.cyl(s * 1.2, 3.78, 0.44, 0.03, 0.1, 0.12, 12, '#2f5a46', M.gloss, true); W.ball(s * 1.2, 3.8, 0.44, 0.045, '#fff0c8', M.glow); }
      workbench(W.at(-0.1, 0.48), 4.4, { topC: '#8a5a34', body: '#6d472a', wood: true });
      toolWall(W.at(-0.1, 0.08), 4.2, 1.2, 1.12, '#a37a4c', 2);
      // Radio, Kaffeetasse, Dosen mit Schrauben
      const B = W.at(-0.1, 0.48);
      B.round(0.55, 0.93, -0.08, 0.46, 0.26, 0.2, '#6b3d1f', M.gloss, 0.03); B.decal(ex.glow, R(320, 392, 192, 96), 0.55, 1.06, 0.025, 0.42, 0.21); B.bar([0.74, 1.18, -0.1], [0.98, 1.62, -0.14], 0.005, '#c9ced4');
      B.cyl(1.0, 0.93, 0.12, 0.045, 0.04, 0.1, 14, '#b3261e', M.gloss); for (let i = 0; i < 5; i++) { B.cyl(-0.55 + i * 0.12, 0.93, -0.22, 0.045, 0.045, 0.11, 10, '#cfe3e6', M.glass); B.cyl(-0.55 + i * 0.12, 0.93, -0.22, 0.04, 0.04, 0.05 + (i % 3) * 0.015, 8, '#9a8f7c', M.steel); B.cyl(-0.55 + i * 0.12, 1.04, -0.22, 0.047, 0.047, 0.02, 10, '#b3261e', M.gloss); }
      W.decal(ex.panel, R(576, 128, 128, 192), 2.75, 2.0, 0.06, 0.6, 0.9); W.decal(ex.panel, R(864, 128, 160, 160), 3.75, 2.55, 0.07, 0.72, 0.72); W.decal(ex.panel, R(0, 128, 192, 256), -3.1, 2.0, 0.06, 0.9, 1.2); W.decal(ex.panel, R(192, 128, 192, 256), -4.25, 2.1, 0.06, 0.9, 1.2);
      for (const [r, x, y, rz] of [[R(704, 292, 160, 80), 3.4, 1.55, 0], [R(0, 392, 160, 80), -5.4, 2.6, 0], [R(160, 392, 160, 80), -5.4, 2.2, 0], [R(864, 292, 160, 80), 4.5, 1.7, 0]]) { void rz; W.decal(ex.panel, r, x, y, 0.06, 0.62, 0.31); }
    },
    (F, K, ex) => { // rechte Wand (−x): Fenster mit Abendlicht, Ofen, Reifen
      const M = F.M;
      const W = spot(F, G0.x0 + 0.06, 1.0, H2);
      W.box(0, 1.2, 0, 3.1, 1.6, 0.1, '#4d2f19'); W.decal(ex.glow, R(768, 0, 256, 128), 0, 2.0, 0.06, 2.86, 1.38);
      for (const x of [-1.46, -0.72, 0, 0.72, 1.46]) W.box(x, 1.28, 0.09, 0.06, 1.44, 0.05, '#4d2f19'); for (const y of [1.28, 1.97, 2.66]) W.box(0, y, 0.09, 2.96, 0.06, 0.05, '#4d2f19'); W.box(0, 1.14, 0.14, 3.3, 0.07, 0.24, '#5f3c21', M.gloss);
      W.cyl(-1.0, 1.21, 0.15, 0.09, 0.07, 0.15, 12, '#b5623a'); for (let i = 0; i < 6; i++) W.ball(-1.0 + Math.sin(i * 1.05) * 0.06, 1.42 + (i % 2) * 0.05, 0.15 + Math.cos(i * 1.05) * 0.06, 0.05, '#5b8c4a', M.int); W.cyl(0.9, 1.21, 0.15, 0.04, 0.05, 0.18, 10, '#2f5a46', M.gloss);
      // Kanonenofen mit Rohr
      const O = spot(F, -6.3, -5.2, 0.8);
      O.cyl(0, 0.24, 0, 0.32, 0.36, 0.78, 18, '#25221f', M.gloss); O.cyl(0, 1.02, 0, 0.38, 0.38, 0.05, 18, '#2f2b27', M.gloss); O.cyl(0, 1.07, 0, 0.09, 0.09, 3.2, 12, '#2a2724', M.steel); for (let i = 0; i < 3; i++) { const a = i * 2.1 + 0.5; O.bar([Math.cos(a) * 0.3, 0.26, Math.sin(a) * 0.3], [Math.cos(a) * 0.38, 0, Math.sin(a) * 0.38], 0.025, '#25221f', M.gloss); }
      O.box(0, 0.44, 0.33, 0.34, 0.3, 0.05, '#1a1816', M.gloss); for (let i = 0; i < 4; i++) O.box(-0.1 + i * 0.067, 0.5, 0.358, 0.035, 0.18, 0.01, '#ff9a3c', M.glow); O.cyl(0.12, 1.07, 0.1, 0.1, 0.11, 0.15, 14, '#3f6b8c', M.gloss); O.hose([[0.2, 1.12, 0.14], [0.28, 1.2, 0.2], [0.29, 1.24, 0.22]], 0.02, '#3f6b8c', M.gloss, 6);
      F.box(-6.3, 0, -5.2, 1.5, 0.03, 1.5, '#3a3733', { mat: M.gloss, ry: 0.8 });
      for (let i = 0; i < 9; i++) { const r = i < 4 ? 0 : i < 7 ? 1 : 2; const k = i < 4 ? i - 1.5 : i < 7 ? i - 5 : i - 7.5; spot(F, -6.9, -3.6 + k * 0.23, H2).rod(0, 0.11 + r * 0.19, 0, 0.1, 0.5, 'z', ['#8a6238', '#7a5530', '#946b40'][i % 3], M.int, 9); }
      const P = spot(F, 0, 0);
      tireStack(P, -6.75, 3.7, 5); tireStack(P, -6.7, 4.5, 3, 0.36); drum(P, -6.8, 5.4, '#2f5a46'); drum(P, -6.75, 6.15, '#9c2b20'); drum(P, -6.05, 6.7, '#c98f10');
      weldCart(spot(F, -6.7, -1.9, H2));
      const S = spot(F, G0.x0 + 0.05, 4.8, H2); S.decal(ex.panel, R(384, 128, 192, 256), 0, 2.4, 0.04, 0.95, 1.25);
    },
    (F, K, ex) => { // linke Wand (+x): Sofa, Hund, Kühlschrank, alte Zapfsäule, Neon
      const M = F.M;
      const W = spot(F, G0.x1 - 0.06, 0, -H2); // lokales x = z der Halle
      W.round(-0.6, 2.3, 0.02, 1.9, 1.0, 0.07, '#17100d', M.gloss, 0.03); W.decal(ex.glow, R(512, 0, 256, 128), -0.6, 2.8, 0.075, 1.76, 0.88);
      sofa(spot(F, 6.75, 1.5, -H2), 2.3, '#7a3b22');
      const S = spot(F, 6.75, 1.5, -H2); S.box(-0.5, 0.525, 0.1, 0.5, 0.012, 0.5, '#c9a13b', M.int, 0, 0, 0.1); S.round(0.75, 0.5, -0.12, 0.42, 0.34, 0.16, '#2f5a46', M.int, 0.06, -0.15);
      F.box(5.3, 0.004, 1.5, 1.9, 0.014, 2.6, '#7a2f24'); F.box(5.3, 0.012, 1.5, 1.6, 0.01, 2.3, '#c9a86a'); F.box(5.3, 0.016, 1.5, 1.3, 0.01, 2.0, '#7a2f24');
      // Kühlschrank
      const C2 = spot(F, 6.95, 4.35, -H2);
      C2.round(0, 0.06, 0, 0.8, 1.6, 0.7, '#7fb8a8', M.gloss, 0.09); C2.box(0, 1.16, 0.352, 0.74, 0.012, 0.012, '#4a7a6c', M.gloss); C2.rod(-0.3, 0.86, 0.38, 0.014, 0.3, 'y', '#dfe3e7'); C2.rod(-0.3, 1.34, 0.38, 0.014, 0.18, 'y', '#dfe3e7'); C2.decal(ex.panel, R(160, 392, 160, 80), 0.12, 1.45, 0.356, 0.26, 0.13); C2.decal(ex.panel, R(520, 392, 180, 100), 0.1, 0.92, 0.356, 0.34, 0.19); C2.round(0, 1.67, 0, 0.5, 0.18, 0.4, '#8a5a34', M.int, 0.02);
      // Zapfsäule als Sammlerstück
      const Z = spot(F, 6.8, 6.2, -H2 - 0.35);
      Z.round(0, 0, 0, 0.6, 0.16, 0.5, '#2b2825', M.gloss, 0.03); Z.round(0, 0.16, 0, 0.52, 1.4, 0.42, '#b3261e', M.gloss, 0.08); Z.box(0, 1.02, 0.212, 0.38, 0.32, 0.01, '#f4ecd8', M.int); Z.geo(paint(new THREE.CircleGeometry(0.12, 18), '#2b1c12').translate(0, 1.18, 0.219), M.int); Z.cyl(0, 1.56, 0, 0.09, 0.14, 0.08, 14, '#dfe3e7', M.steel); Z.ball(0, 1.8, 0, 0.2, '#fff3d0', M.glow, 1, 1, 0.45, 18); Z.hose([[0.27, 1.2, 0.05], [0.42, 0.9, 0.12], [0.36, 0.4, 0.14], [0.3, 0.75, 0.16]], 0.024, '#1a1715', M.gloss, 16); Z.box(0.3, 0.75, 0.16, 0.05, 0.22, 0.06, '#c9ced4', M.steel);
      W.decal(ex.panel, R(704, 128, 160, 160), 2.6, 2.3, 0.05, 0.8, 0.8);
      // Hundekorb
      const D = spot(F, 5.05, 3.75, -2.2); D.round(0, 0, 0.02, 1.15, 0.05, 1.5, '#3f5a6b', M.int, 0.02); D.ring(0, 0.07, 0.02, 0.62, 0.075, '#56778c', M.int, 'y', 22);
      const N = spot(F, 5.9, 4.5); N.cyl(0, 0, 0, 0.13, 0.16, 0.07, 14, '#b3261e', M.gloss); N.cyl(0, 0.05, 0, 0.11, 0.11, 0.015, 12, '#6b4a2c');
    },
    (F, K, ex) => { // Torwand und Ecken
      const M = F.M;
      const W = spot(F, 0, G0.z0 + 0.06);
      shelf(spot(F, 4.6, -7.05), 2.6, 2.4, 5, '#6d472a', 21); shelf(spot(F, -4.5, -7.05), 1.9, 2.0, 4, '#6d472a', 9);
      W.decal(ex.panel, R(520, 392, 180, 100), -3.0, 2.3, 0.04, 0.8, 0.44);
      engineOnStand(spot(F, 5.9, -4.9, -0.9), '#6d6a62', '#c98f10');
      compressor(spot(F, 6.75, -2.7, -H2), '#9c2b20');
      toolCart(spot(F, -4.9, 5.7, 2.5), 0.9, '#9c2b20', { drawers: 5 });
      const P = spot(F, 0, 0);
      // Öllache-Wanne, Eimer, Besen, Motorhaube an der Wand, Leiter
      P.cyl(3.4, 0, 4.9, 0.24, 0.2, 0.1, 18, '#22252a', M.gloss, true); P.cyl(3.4, 0.01, 4.9, 0.2, 0.2, 0.03, 16, '#0c0a08', M.gloss); P.cyl(4.0, 0, 5.4, 0.15, 0.12, 0.3, 14, '#8f979e', M.steel, true); P.hose([[3.86, 0.28, 5.4], [4.0, 0.42, 5.4], [4.14, 0.28, 5.4]], 0.006, '#8f979e', M.steel, 10);
      P.bar([4.95, 0.1, 6.95], [5.05, 1.5, 7.05], 0.014, '#b98a52', M.int); P.box(4.94, 0, 6.93, 0.36, 0.12, 0.08, '#c9a13b');
      const L = spot(F, -2.9, -6.9, 0, 0); for (const s of [-1, 1]) L.bar([s * 0.2, 0, 0.25], [s * 0.17, 3.0, -0.25], 0.025, '#b98a52', M.int); for (let i = 1; i < 10; i++) L.rod(0, i * 0.3, 0.25 - i * 0.05, 0.014, 0.38, 'x', '#a37a4c', M.int, 6);
      // Kiste mit Limo, Hocker
      const H = spot(F, 5.7, -3.3, 0.5); H.cyl(0, 0.5, 0, 0.17, 0.17, 0.05, 16, '#9c2b20', M.gloss); for (let i = 0; i < 3; i++) { const a = i * 2.09; H.bar([Math.cos(a) * 0.1, 0.5, Math.sin(a) * 0.1], [Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2], 0.014, '#c9ced4'); }
      const Q = spot(F, 5.2, -6.0, 0.3); for (const [x, y] of [[0, 0], [0.02, 0.26]]) { Q.box(x, y, 0, 0.46, 0.05, 0.34, '#c9a13b'); for (const s of [-1, 1]) { Q.box(x + s * 0.22, y, 0, 0.02, 0.24, 0.34, '#c9a13b'); Q.box(x, y, s * 0.16, 0.46, 0.24, 0.02, '#c9a13b'); } for (let i = 0; i < 8; i++) Q.cyl(x - 0.15 + (i % 4) * 0.1, y + 0.05, -0.07 + ((i / 4) | 0) * 0.14, 0.016, 0.035, 0.24, 8, '#5a3420', M.gloss); }
      P.geo(paint(tireGeo(0.62, 0.3, 20).rotateX(H2 - 0.16), '#1a1a1c').translate(-5.55, 0.62, -6.85), M.int);
    },
  ],
};

export const HALLS = { city: CITY, airfield: AIRFIELD, gas: GAS };
