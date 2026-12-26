// Lebendige Fenster: hinter jeder Scheibe ein unechter Raum mit Tiefe (nur gerechnet, keine Geometrie),
// Zimmerlichter gehen abends nach und nach an und nachts wieder aus, Läden öffnen und schließen
// (Rollladen, Leuchtschild), manche Fernseher flimmern, manche Leuchtreklame flackert.
//
// Alles passiert im Pixel-Shader der vorhandenen Fassaden: keine zusätzlichen Zeichenaufrufe.
// Die Zeit t zählt in Stunden ab 12 Uhr mittags (0 = Mittag, 12 = Mitternacht, 18 = 6 Uhr früh).

import * as THREE from 'three';
import { mulberry32 } from './textures.js';

// ---------------------------------------------------------------- Einrichtung (Bildkarten, je 3 × 3 m)

const C = 256; // Pixel je Karte
const M = C / 3; // Pixel je Meter

/** 16 Karten: 0–3 Wohnung, 4–7 Büro (Rückwände), 8–11 Möbel davor, 12/13 Laden-Rückwand, 14/15 Ladenmitte. */
function drawRooms(g) {
  const R = mulberry32(4711);
  const card = (k, fn) => {
    g.save();
    g.beginPath();
    g.rect((k % 4) * C, ((k / 4) | 0) * C, C, C);
    g.clip();
    g.translate((k % 4) * C, ((k / 4) | 0) * C);
    // Koordinaten in Metern: x von links, y von unten
    fn((x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x * M, C - (y + h) * M, w * M, h * M); },
      (x, y, r, c, ry = r) => { g.fillStyle = c; g.beginPath(); g.ellipse(x * M, C - y * M, r * M, ry * M, 0, 0, 7); g.fill(); });
    g.restore();
  };
  const wall = (b) => { b(0, 0, 3, 3, '#e9e4da'); b(0, 0, 3, 0.12, '#c9c1b2'); };
  const pick = (a) => a[(R() * a.length) | 0];
  const BOOKS = ['#a5452f', '#2f5d7c', '#c9a13b', '#3f6b4a', '#6d4a7a', '#d8d2c4', '#39424d', '#b56a2e'];
  const books = (b, x, y, w, h) => { let u = x; while (u < x + w - 0.05) { const t = 0.035 + R() * 0.045; b(u, y, t - 0.006, h * (0.7 + R() * 0.28), pick(BOOKS)); u += t; if (R() < 0.08) u += 0.12; } };
  // 0 Wohnzimmer: Bild, Sideboard, Tür
  card(0, (b, o) => {
    wall(b);
    b(0.35, 1.45, 1.05, 0.72, '#2c2723'); b(0.4, 1.5, 0.95, 0.62, '#d9b98a'); b(0.4, 1.5, 0.95, 0.26, '#3f6f86'); o(1.05, 1.86, 0.1, '#f3e2b0');
    b(0.2, 0.12, 1.4, 0.5, '#7a4f33'); b(0.22, 0.34, 1.36, 0.02, '#4a2f1e'); b(0.35, 0.62, 0.12, 0.28, '#b9694a'); b(0.6, 0.62, 0.3, 0.06, '#e9e2d2'); o(1.35, 0.78, 0.13, '#5f8a57'); b(1.31, 0.62, 0.08, 0.1, '#eee');
    b(1.95, 0, 0.92, 2.1, '#cfc7b8'); b(2.0, 0, 0.82, 2.05, '#f4f0e8'); b(2.08, 1.15, 0.66, 0.78, '#e2dccf'); b(2.08, 0.2, 0.66, 0.78, '#e2dccf'); o(2.12, 1.02, 0.03, '#8d8674');
  });
  // 1 Küche
  card(1, (b, o) => {
    wall(b);
    b(0, 0.92, 3, 0.55, '#d3dfe0'); for (let i = 0; i < 15; i++) b(i * 0.2, 0.92, 0.008, 0.55, '#b9c6c7'); b(0, 1.19, 3, 0.008, '#b9c6c7');
    b(0, 0, 3, 0.88, '#e8e6df'); b(0, 0.88, 3, 0.05, '#5b4a3b'); for (let i = 0; i < 5; i++) { b(i * 0.6, 0.06, 0.01, 0.8, '#b8b3a6'); b(i * 0.6 + 0.2, 0.76, 0.2, 0.02, '#8f8a7e'); }
    b(0, 1.5, 1.75, 0.75, '#e8e6df'); for (let i = 1; i < 3; i++) b(i * 0.58, 1.5, 0.01, 0.75, '#b8b3a6');
    b(2.25, 0, 0.72, 1.95, '#c9ced1'); b(2.25, 1.2, 0.72, 0.015, '#8a9094'); b(2.33, 1.3, 0.03, 0.4, '#7c8286'); b(2.33, 0.75, 0.03, 0.4, '#7c8286');
    b(0.5, 0.93, 0.18, 0.2, '#b34a36'); o(1.1, 1.0, 0.08, '#d9b23c'); b(1.35, 0.93, 0.28, 0.22, '#33383d'); b(1.8, 0.93, 0.1, 0.3, '#5a7f4f');
  });
  // 2 Schlafzimmer
  card(2, (b, o) => {
    wall(b);
    b(0, 0, 3, 3, 'rgba(70,95,130,0.35)');
    b(0.45, 0.3, 1.9, 0.95, '#6b4a35'); b(0.55, 0.25, 1.7, 0.42, '#f1ece2'); b(0.65, 0.6, 0.7, 0.26, '#fff'); b(1.45, 0.6, 0.7, 0.26, '#fff'); b(0.5, 0.12, 1.8, 0.36, '#44688a'); b(0.5, 0.42, 1.8, 0.05, '#dfe6ec');
    b(0.05, 0.1, 0.34, 0.45, '#7a5a40'); b(0.18, 0.55, 0.05, 0.16, '#c9b48c'); b(0.09, 0.7, 0.23, 0.2, '#ffe9b8'); b(2.45, 0.1, 0.34, 0.45, '#7a5a40'); b(2.58, 0.55, 0.05, 0.16, '#c9b48c'); b(2.5, 0.7, 0.22, 0.2, '#ffe9b8');
    b(0.9, 1.5, 0.45, 0.6, '#3a3330'); b(0.94, 1.54, 0.37, 0.52, '#c97d5c'); b(1.5, 1.5, 0.45, 0.6, '#3a3330'); b(1.54, 1.54, 0.37, 0.52, '#7fa3a8');
  });
  // 3 Bücherwand mit Fernseher
  card(3, (b, o) => {
    wall(b);
    b(0.1, 0.1, 1.45, 2.2, '#6a4630'); for (let r = 0; r < 5; r++) { b(0.16, 0.18 + r * 0.42, 1.33, 0.36, '#3d281b'); books(b, 0.18, 0.18 + r * 0.42, 1.28, 0.32); }
    b(1.75, 0.12, 1.2, 0.42, '#3b3f45'); b(1.8, 0.85, 1.1, 0.64, '#0e1114'); b(1.84, 0.89, 1.02, 0.56, '#27455e'); b(1.84, 0.89, 1.02, 0.18, '#4d7f63'); o(2.6, 1.3, 0.07, '#e8d9a0'); o(1.95, 0.72, 0.14, '#4c7d4b');
  });
  const office = (b) => { b(0, 0, 3, 3, '#e4e7e8'); b(0, 0, 3, 0.1, '#7b8388'); };
  // 4 Whiteboard und Schränke
  card(4, (b) => {
    office(b);
    b(0.3, 1.1, 1.6, 1.0, '#9aa3a8'); b(0.34, 1.14, 1.52, 0.92, '#fbfcfc');
    for (const [x, y, w, c] of [[0.45, 1.85, 0.7, '#c0392b'], [0.45, 1.7, 0.95, '#2c6fa8'], [0.45, 1.58, 0.6, '#444'], [0.45, 1.46, 0.8, '#444'], [1.45, 1.3, 0.06, '#2e8b57'], [1.55, 1.3, 0.06, '#c0392b'], [1.65, 1.3, 0.06, '#2c6fa8']]) b(x, y, w, w < 0.1 ? 0.15 + R() * 0.35 : 0.025, c);
    b(2.1, 0.05, 0.8, 1.9, '#b9c0c4'); b(2.49, 0.05, 0.015, 1.9, '#8b9397'); b(2.42, 0.95, 0.03, 0.2, '#5e666b'); b(2.55, 0.95, 0.03, 0.2, '#5e666b'); b(0.3, 0.05, 1.6, 0.7, '#ccd2d5'); for (let i = 1; i < 4; i++) b(0.3 + i * 0.4, 0.05, 0.012, 0.7, '#959da1');
  });
  // 5 Glaswand zum Flur
  card(5, (b) => {
    office(b);
    b(0, 0, 3, 2.7, '#a9bcc6'); b(0, 0, 3, 0.9, '#8fa1aa'); b(0.5, 1.6, 0.5, 0.35, '#c96f4a'); b(1.3, 1.7, 0.12, 0.12, '#3f8a52');
    for (let i = 0; i <= 3; i++) b(i - 0.025, 0, 0.05, 2.7, '#4d565c'); b(0, 2.65, 3, 0.07, '#4d565c'); b(0, 1.0, 3, 0.18, 'rgba(255,255,255,0.45)'); b(2.1, 1.0, 0.05, 0.35, '#30363a');
  });
  // 6 Regale mit Ordnern
  card(6, (b, o) => {
    office(b);
    for (let c = 0; c < 2; c++) for (let r = 0; r < 5; r++) {
      b(0.15 + c * 1.38, 0.15 + r * 0.42, 1.32, 0.4, '#d6d1c6'); b(0.19 + c * 1.38, 0.18 + r * 0.42, 1.24, 0.34, '#7c776d');
      for (let i = 0; i < 14; i++) if (R() < 0.8) b(0.2 + c * 1.38 + i * 0.087, 0.18 + r * 0.42, 0.075, 0.3, pick(['#2f5d7c', '#e2e2df', '#b03a2e', '#e2e2df', '#4a5157', '#d9a441']));
    }
    o(0.5, 2.42, 0.16, '#4c7d4b'); b(0.42, 2.26, 0.16, 0.1, '#eee');
  });
  // 7 Besprechungsraum: Bildschirm, Pflanze
  card(7, (b, o) => {
    office(b);
    b(0, 0, 3, 3, 'rgba(64,86,100,0.4)');
    b(0.6, 1.05, 1.7, 1.0, '#14181b'); b(0.65, 1.1, 1.6, 0.9, '#d9e6ee'); b(0.75, 1.8, 0.8, 0.07, '#2c6fa8'); for (let i = 0; i < 6; i++) b(0.8 + i * 0.22, 1.2, 0.14, 0.12 + R() * 0.4, i % 2 ? '#2c6fa8' : '#e08a3c');
    b(2.5, 0.08, 0.26, 0.3, '#ddd'); for (let i = 0; i < 9; i++) o(2.63 + (R() - 0.5) * 0.4, 0.6 + R() * 0.6, 0.1 + R() * 0.06, i % 2 ? '#3f7a45' : '#5b9a56');
  });
  // 8 Sofa mit Stehlampe (durchsichtig)
  card(8, (b, o) => {
    b(0.35, 0.1, 1.75, 0.36, '#4e6a78'); b(0.35, 0.36, 1.75, 0.46, '#5b7a89'); b(0.22, 0.1, 0.2, 0.55, '#486270'); b(2.03, 0.1, 0.2, 0.55, '#486270'); b(1.21, 0.38, 0.012, 0.42, '#40586a'); b(0.5, 0.44, 0.34, 0.3, '#d08a3e'); b(1.62, 0.44, 0.34, 0.3, '#ead9b5');
    b(2.62, 0.04, 0.03, 1.5, '#2d2d2d'); b(2.5, 0.02, 0.28, 0.04, '#2d2d2d'); b(2.44, 1.45, 0.4, 0.3, '#ffe2a3');
  });
  // 9 Esstisch mit Hängelampe
  card(9, (b, o) => {
    b(0.55, 0.72, 1.9, 0.06, '#8a5a38'); b(0.7, 0, 0.07, 0.72, '#6d452a'); b(2.23, 0, 0.07, 0.72, '#6d452a');
    for (const x of [0.25, 2.35]) { b(x, 0.42, 0.42, 0.05, '#39424a'); b(x === 0.25 ? x : x + 0.37, 0.42, 0.05, 0.5, '#39424a'); b(x + 0.02, 0, 0.04, 0.42, '#39424a'); b(x + 0.35, 0, 0.04, 0.42, '#39424a'); }
    b(1.35, 0.78, 0.12, 0.2, '#e8e2d6'); o(1.41, 1.06, 0.13, '#c65b4b'); b(1.49, 1.9, 0.015, 1.1, '#222'); b(1.28, 1.7, 0.44, 0.22, '#ffdf9a');
  });
  const person = (b, o, x, top, legs, skin, hair) => { b(x - 0.13, 0.02, 0.11, 0.82, legs); b(x + 0.02, 0.02, 0.11, 0.82, legs); b(x - 0.2, 0.8, 0.4, 0.62, top); b(x - 0.28, 0.82, 0.09, 0.55, top); b(x + 0.19, 0.82, 0.09, 0.55, top); o(x, 1.58, 0.115, skin, 0.14); b(x - 0.12, 1.61, 0.24, 0.12, hair); };
  // 10 jemand steht im Raum, daneben eine Pflanze
  card(10, (b, o) => {
    person(b, o, 1.0, '#b5523f', '#2e3b4d', '#d8a583', '#3a2a20');
    b(2.2, 0.05, 0.3, 0.32, '#e6e0d4'); for (let i = 0; i < 14; i++) o(2.35 + (R() - 0.5) * 0.6, 0.6 + R() * 0.9, 0.12, i % 2 ? '#3c7341' : '#5c9854');
  });
  // 11 Schreibtisch mit Bildschirmen und Stuhl
  card(11, (b, o) => {
    b(0.3, 0.7, 2.1, 0.05, '#cfa877'); b(0.35, 0, 0.05, 0.7, '#8c9296'); b(2.3, 0, 0.05, 0.7, '#8c9296'); b(1.9, 0.1, 0.42, 0.56, '#d9dcde');
    b(0.65, 0.88, 0.62, 0.38, '#14181b'); b(0.68, 0.91, 0.56, 0.32, '#a9d2ee'); b(0.94, 0.75, 0.05, 0.14, '#444'); b(1.36, 0.88, 0.62, 0.38, '#14181b'); b(1.39, 0.91, 0.56, 0.32, '#dfe9f0'); b(1.65, 0.75, 0.05, 0.14, '#444');
    b(1.05, 0.42, 0.5, 0.08, '#2b3036'); b(1.08, 0.5, 0.44, 0.55, '#343b43'); b(1.28, 0.08, 0.05, 0.36, '#777'); b(1.08, 0.04, 0.45, 0.05, '#2b3036'); b(2.05, 0.75, 0.14, 0.12, '#c0563f');
  });
  const shop = (b, c) => { b(0, 0, 3, 3, c); b(0, 0, 3, 0.1, '#8d857a'); };
  const goods = (b, x, y, w, hMax, cols) => { let u = x; while (u < x + w - 0.1) { const t = 0.08 + R() * 0.14; b(u, y, t - 0.015, hMax * (0.5 + R() * 0.45), pick(cols)); u += t; } };
  const BRIGHT = ['#d9483b', '#f0b43c', '#3f8fc4', '#49a35b', '#f4efe4', '#8a5bb0', '#e07fa5', '#2e4a63'];
  // 12 Warenregale
  card(12, (b) => { shop(b, '#efe6d2'); for (let r = 0; r < 5; r++) { b(0.1, 0.2 + r * 0.48, 2.8, 0.44, '#c7b594'); b(0.13, 0.22 + r * 0.48, 2.74, 0.4, '#8f7c5e'); goods(b, 0.16, 0.22 + r * 0.48, 2.68, 0.4, BRIGHT); } });
  // 13 Theke mit Tafel und Regalbrett
  card(13, (b, o) => {
    shop(b, '#d9c7ab');
    b(0.3, 1.75, 1.2, 0.72, '#2a2f2c'); for (let i = 0; i < 5; i++) b(0.4, 2.3 - i * 0.12, 0.4 + R() * 0.55, 0.03, '#e8e6dc'); b(1.7, 1.95, 1.15, 0.05, '#6d452a'); goods(b, 1.72, 2.0, 1.1, 0.34, BRIGHT); b(1.7, 1.5, 1.15, 0.05, '#6d452a'); goods(b, 1.72, 1.55, 1.1, 0.3, BRIGHT);
    b(0.15, 0, 2.7, 1.0, '#7c5236'); b(0.1, 1.0, 2.8, 0.06, '#e6dfd0'); b(0.3, 0.12, 1.3, 0.74, '#bcd3da'); goods(b, 0.34, 0.14, 1.2, 0.3, BRIGHT); goods(b, 0.34, 0.5, 1.2, 0.28, BRIGHT); b(2.1, 1.06, 0.34, 0.26, '#30363a'); person(b, o, 1.85, '#f1f1ee', '#333', '#c98f6c', '#2a1d16'); b(0.15, 0, 2.7, 0.99, 'rgba(124,82,54,0.0)');
  });
  // 14 Schaufensterpuppen (durchsichtig)
  card(14, (b, o) => {
    for (const [x, t, l] of [[0.7, '#c2475a', '#2f3542'], [1.6, '#3d7ea6', '#d8cdb8'], [2.45, '#e0a83a', '#3a3f45']]) { b(x - 0.3, 0, 0.6, 0.12, '#f1efe9'); b(x - 0.12, 0.12, 0.1, 0.75, l); b(x + 0.02, 0.12, 0.1, 0.75, l); b(x - 0.19, 0.82, 0.38, 0.62, t); b(x - 0.27, 0.85, 0.08, 0.55, t); b(x + 0.19, 0.85, 0.08, 0.55, t); o(x, 1.6, 0.1, '#efe9df', 0.14); }
  });
  // 15 Auslagetisch
  card(15, (b, o) => {
    b(0.25, 0, 2.5, 0.62, '#a9784a'); b(0.2, 0.62, 2.6, 0.06, '#d8b98a'); goods(b, 0.28, 0.68, 2.4, 0.42, BRIGHT); b(1.1, 0.68, 0.8, 0.16, '#e9e1d0'); goods(b, 1.12, 0.84, 0.76, 0.42, BRIGHT); o(0.45, 0.95, 0.16, '#5c9854'); b(1.2, 1.5, 0.6, 0.24, '#d9483b'); b(1.28, 1.58, 0.44, 0.07, '#fff'); b(1.27, 1.74, 0.01, 1.2, '#999'); b(1.72, 1.74, 0.01, 1.2, '#999');
  });
}

// Ladennamen (frei erfunden) mit Schildfarbe und Einrichtung: [Rückwand 12 = Warenregale, 13 = Theke, Mitte: 14 = Puppen,
// 15 = Auslagetisch, 9 = Tisch mit Stühlen, 11 = Schreibtisch]
const SHOPS = [
  ['Bücher Lindholm', '#1f5e8c', 12, 15], ['Bäckerei Krume', '#b56a2e', 13, 15], ['MODA VERDE', '#232323', 12, 14], ['Café Morgenrot', '#b8322c', 13, 9],
  ['Blumen Iris', '#2f7d4a', 13, 15], ['Pizza Tornado', '#c0392b', 13, 9], ['SOHLE 7', '#d79a22', 12, 14], ['Eisdiele Polar', '#0f7d8c', 13, 9],
  ['TechnikEck', '#2c3e74', 12, 11], ['Salon Schnitt', '#c2185b', 13, 11], ['Spielwaren Kobold', '#e07b1f', 12, 15], ['Nudelbar Kato', '#a3302b', 13, 9],
  ['Optik Klarblick', '#16697a', 12, 11], ['Saftladen', '#6aa121', 13, 9], ['RADWERK', '#37474f', 12, 15], ['Döner Palast', '#c98a1b', 13, 9],
  ['Vinyl & Mehr', '#6a3d8f', 12, 15], ['Teehaus Jadeblatt', '#2f6b5a', 13, 9], ['Kiosk Nachteule', '#1d2a5a', 12, 15], ['Uhren Wendt', '#5b4636', 12, 11],
  ['Haus der Farben', '#8c3f8f', 12, 15], ['Burger Brigade', '#b8322c', 13, 9], ['Fundgrube', '#7a5a2a', 12, 15], ['Reisebüro Fernweh', '#1f7fa8', 13, 11],
  ['Zoo Pfote', '#4a8a3a', 12, 15], ['Apotheke Löwe', '#b01f3a', 12, 11], ['Sushi Welle', '#24566b', 13, 9],
];
const SIGN_W = 512;
const SIGN_H = 73;

function drawSigns(g) {
  const cell = (i, bg, fg, text, font) => {
    const x = (i % 2) * SIGN_W;
    const y = ((i / 2) | 0) * SIGN_H;
    g.fillStyle = bg;
    g.fillRect(x, y, SIGN_W, SIGN_H);
    g.strokeStyle = 'rgba(255,255,255,0.65)';
    g.lineWidth = 3;
    g.strokeRect(x + 5, y + 5, SIGN_W - 10, SIGN_H - 10);
    g.fillStyle = fg;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    let s = 46;
    do g.font = font(s); while (g.measureText(text).width > SIGN_W - 50 && --s > 20);
    g.fillText(text, x + SIGN_W / 2, y + SIGN_H / 2 + 3);
  };
  const fonts = [(s) => `bold ${s}px sans-serif`, (s) => `italic bold ${s}px Georgia, serif`, (s) => `bold ${s}px Georgia, serif`, (s) => `900 ${s}px "Arial Narrow", Impact, sans-serif`];
  SHOPS.forEach(([n, c], i) => cell(i, c, '#fffaf0', n, fonts[(i * 7) % 4]));
  cell(27, '#7e1f1f', '#ffffff', 'GESCHLOSSEN', fonts[0]);
}

// ---------------------------------------------------------------- Lichter nach Uhrzeit (gleiche Regeln in JS und Shader)

const fract = (x) => x - Math.floor(x);
function windowOn(h, t, office) {
  if (office) return t < 6 + h[1] * h[1] * 5 || t > 18.6 + h[0] * 1.6 || h[2] < 0.05;
  if (h[2] > 0.88) return false;
  if (t > 4.6 + h[0] * 4.6 && t < (h[2] < 0.07 ? 18 : 9.6 + h[1] * 4)) return true;
  return h[3] < 0.42 && t > 17.2 + h[0] * 1.4 && t < 19.4 + h[1];
}

export const LIT_GLSL = `
vec4 wHash(vec2 p) {
  vec4 p4 = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099));
  p4 += dot(p4, p4.wzxy + 33.33);
  return fract((p4.xxyz + p4.yzzw) * p4.zywx);
}
float wOn(vec4 h, float t, float office) {
  if (office > 0.5) return (t < 6.0 + h.y * h.y * 5.0 || t > 18.6 + h.x * 1.6 || h.z < 0.05) ? 1.0 : 0.0;
  if (h.z > 0.88) return 0.0;
  if (t > 4.6 + h.x * 4.6 && t < (h.z < 0.07 ? 18.0 : 9.6 + h.y * 4.0)) return 1.0;
  return (h.w < 0.42 && t > 17.2 + h.x * 1.4 && t < 19.4 + h.y) ? 1.0 : 0.0;
}
vec3 wLamp(float k) {
  return k < 0.34 ? vec3(1.0, 0.72, 0.40) : k < 0.62 ? vec3(1.0, 0.80, 0.55) : k < 0.80 ? vec3(1.0, 0.88, 0.72)
    : k < 0.92 ? vec3(0.72, 0.86, 1.0) : k < 0.96 ? vec3(0.97, 0.55, 0.80) : vec3(0.50, 0.88, 1.0);
}`;

const VERT_PARS = `
varying vec3 vWP;
flat varying vec4 vFace;
uniform vec4 uGeo;`;
const VERT = `
vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
{
  vec2 wT = vec2(normal.z, -normal.x);
  // Kennzahl des Hauses und der Wand: jede Fassade bekommt ihre eigenen Räume
  vFace = vec4(normal.x, normal.z, floor((dot(vWP.xz, wT) - uv.x * uGeo.x) * 0.97 + 0.137), floor(dot(vWP.xz, normal.xz) * 0.97 + 0.137));
}`;

const CARD_GLSL = `vec4 wCard(float i, vec2 u, float lod) {
  vec2 c = vec2(mod(i, 4.0), 3.0 - floor(i / 4.0));
  return textureLod(tRooms, (c + clamp(u, 0.008, 0.992)) * 0.25, lod);
}`;
export const ROOM_GLSL = `// Raum hinter der Scheibe: q = Stelle auf der Scheibe (m), S = Breite/Höhe, D = Tiefe, v = Blickrichtung hinein
vec3 wRoom(vec2 q, vec2 S, float D, vec3 v, vec4 h, float back, float mid, vec3 lamp, float day, float lod) {
  vec3 inv = 1.0 / max(abs(v), vec3(0.001));
  float tx = (v.x > 0.0 ? S.x - q.x : q.x) * inv.x;
  float ty = (v.y > 0.0 ? S.y - q.y : q.y) * inv.y;
  float tz = D * inv.z;
  float t = min(tz, min(tx, ty));
  vec3 p = vec3(q + v.xy * t, v.z * t);
  vec3 wall = mix(vec3(0.86, 0.82, 0.76), 0.55 + 0.45 * cos(6.283 * (h.y + vec3(0.0, 0.33, 0.67))), 0.26);
  vec3 a;
  float glow = 0.0;
  if (t == tz) {
    float s = floor(p.x / 3.0);
    a = wCard(back + (uKind == 2.0 ? 0.0 : mod(floor(h.z * 40.0) + s, 4.0)), vec2(fract(p.x / 3.0), p.y / S.y), lod).rgb * mix(wall, vec3(1.0), 0.35) * 1.1;
  } else if (t == tx) {
    a = uKind == 2.0 ? wCard(back == 12.0 ? 12.0 : 0.0, vec2(fract(p.z / 3.0), p.y / S.y), lod).rgb * mix(wall, vec3(1.0), 0.3) * 0.85 : wall * 0.82;
  } else if (v.y > 0.0) {
    vec2 c = vec2(uKind == 1.0 || uKind == 2.0 ? abs(mod(p.x, 1.5) - 0.75) * 2.2 : p.x - S.x * 0.5, uKind == 1.0 ? (mod(p.z, 1.8) - 0.9) * 0.9 : p.z - D * 0.45);
    glow = 1.0 - smoothstep(0.24, 0.34, length(c));
    a = vec3(0.92, 0.91, 0.88);
  } else {
    a = uKind == 1.0 ? vec3(0.34, 0.37, 0.41) : mix(vec3(0.50, 0.34, 0.21), vec3(0.62, 0.55, 0.46), step(0.5, h.w)) * (0.9 + 0.1 * step(0.5, fract(p.x * 3.3)));
  }
  float tm = D * 0.42 * inv.z;
  if (tm < t) {
    vec2 m = q + v.xy * tm;
    float s = floor(m.x / 3.0);
    vec4 f = wCard(mid + (uKind == 1.0 || uKind == 2.0 ? 0.0 : mod(floor(h.x * 40.0) + s, 3.0)), vec2(fract(m.x / 3.0), m.y / S.y), lod);
    float k = smoothstep(0.35, 0.65, f.a) * step(m.y, S.y);
    a = mix(a, f.rgb / max(f.a, 0.35), k);
    glow *= 1.0 - k;
    p = mix(p, vec3(m, D * 0.42), k);
  }
  vec3 d = p - vec3(S.x * 0.5, S.y - 0.3, D * 0.45);
  d.x = max(abs(d.x) - (S.x * 0.5 - 1.2), 0.0);
  float fall = 0.30 + 0.95 / (1.0 + dot(d, d) * 0.28);
  return a * (lamp * fall + vec3(0.82, 0.92, 1.0) * day * exp(-p.z * 0.30)) + lamp * glow * 1.3;
}`;

const FRAG_PARS = `
varying vec3 vWP;
flat varying vec4 vFace;
uniform vec4 uGeo;   // Meter je Textur (x, y), Breite einer Einheit, Stockwerkshöhe
uniform float uKind; // 0 Wohnhaus, 1 Büro, 2 Laden, 3 Vorstadthaus
uniform vec4 uNow;   // Stunden seit Mittag, Nacht 0..1, Sekunden, unechte Räume an (Reichweite in m)
uniform vec4 uAvg;   // Anteil beleuchteter Fenster (Wohnung, Büro), Tageslicht, Laden offen
uniform sampler2D tRooms;
uniform sampler2D tSigns;
const float SHOP_BACK[27] = float[27](${SHOPS.map((s) => s[2].toFixed(1)).join(', ')});
const float SHOP_MID[27] = float[27](${SHOPS.map((s) => s[3].toFixed(1)).join(', ')});
${LIT_GLSL}
${CARD_GLSL}
${ROOM_GLSL}`;
// nach map_fragment: Fenster, Schild und Rollladen berechnen
const FRAG_MAP = `#include <map_fragment>
vec3 winGlow = vec3(0.0);
float winShut = 0.0;
{
  vec4 mask = texture2D(emissiveMap, vEmissiveMapUv);
  vec2 wm = vMapUv * uGeo.xy;
  vec2 px = fwidth(wm);
  vec3 wV = vWP - cameraPosition;
  float dist = length(wV);
  float t = uNow.x, night = uNow.y;
  float lampI = 0.16 + 0.62 * night;
  float unit = floor(wm.x / uGeo.z);
  float row = floor(wm.y / uGeo.w);
  vec2 q = vec2(wm.x - unit * uGeo.z, wm.y - row * uGeo.w);
  if (uKind == 3.0) row = floor((vWP.y - q.y) * 0.97 + 0.137);
  vec2 seed = vec2(vFace.z * 7.0 + 31.0, vFace.w * 5.0 + row * 3.0 + vFace.x * 11.0);
  vec4 h = wHash(seed + vec2(unit, 0.0));
  if (uKind == 2.0) {
    // ---- Laden: Schild, Öffnungszeiten, Rollladen
    vec2 s = vec2(q.x * 42.667, 192.0 - q.y * 42.667);
    float id = floor(h.x * 26.99);
    vec2 su = (s - 8.0) / vec2(240.0, 34.0);
    vec2 g = px * vec2(42.667 / 240.0 * 0.5, 42.667 / 34.0 / 14.028);
    vec2 cell = vec2(mod(id, 2.0) * 0.5, 1.0 - (floor(id / 2.0) + 1.0) * 0.071289);
    vec3 sign = textureGrad(tSigns, cell + vec2(su.x * 0.5, (1.0 - su.y) * 0.071289), vec2(g.x, 0.0), vec2(0.0, g.y)).rgb;
    diffuseColor.rgb = mix(diffuseColor.rgb, sign, mask.b);
    float sOn = (t < 12.3 + h.y || h.y > 0.6 || t > 18.0) ? 1.0 : 0.12;
    if (h.w > 0.9) { // Wackelkontakt
      float burst = step(0.62, fract(sin(floor(uNow.z * 0.7) * 12.9898 + h.x * 78.0) * 43758.5));
      sOn *= 1.0 - 0.85 * burst * step(0.45, fract(sin(floor(uNow.z * 15.0) * 78.233 + h.y * 37.0) * 24634.6));
    }
    winGlow += sign * mask.b * sOn * night * 0.95;
    float closeT = 7.4 + h.y * 2.6;
    float openT = 19.4 + h.z * 1.6;
    bool always = h.w < 0.16;
    bool shutters = fract(h.w * 13.0) > 0.34;
    float open = (always || t < closeT || t > openT) ? 1.0 : 0.0;
    float down = always || !shutters ? 0.0 : t < 15.0 ? smoothstep(closeT, closeT + 0.16, t) : 1.0 - smoothstep(openT - 0.16, openT, t);
    float inWin = step(12.0, s.x) * step(s.x, 172.0) + step(184.0, s.x) * step(s.x, 246.0);
    winShut = inWin * step(52.0, s.y) * step(s.y, mix(50.0, 187.0, down));
    if (winShut > 0.0) {
      float wave = mix(0.5 + 0.5 * sin(s.y * 1.35), 0.55, smoothstep(0.03, 0.09, px.y));
      vec3 steel = mix(vec3(0.33, 0.35, 0.37), 0.24 + 0.16 * cos(6.283 * (h.x + vec3(0.0, 0.33, 0.67))), step(0.6, h.z) * 0.8);
      diffuseColor.rgb = steel * (0.55 + 0.5 * wave);
      vec2 cu = (s - vec2(50.0, 104.0)) / vec2(84.0, 12.0);
      if (cu.x > 0.0 && cu.x < 1.0 && cu.y > 0.0 && cu.y < 1.0 && dist < 60.0)
      {
        diffuseColor.rgb = textureLod(tSigns, vec2(0.5 + cu.x * 0.5, 1.0 - (13.0 + cu.y) * 0.071289), log2(max(dist * 0.12, 1.0)) + 0.8).rgb;
        winGlow += diffuseColor.rgb * night * 0.22;
      }
    }
    float vis = mask.r * (1.0 - winShut);
    if (vis > 0.01) {
      vec3 lamp = wLamp(fract(h.x * 9.0) * 0.86) * (open > 0.5 ? 1.0 : 0.16);
      vec3 c = lamp * lampI * 0.8;
      float near = uNow.w > 0.0 ? 1.0 - smoothstep(uNow.w * 0.6, uNow.w, dist) : 0.0;
      if (near > 0.0) {
        vec3 v = vec3(dot(wV.xz, vec2(vFace.y, -vFace.x)), wV.y, -dot(wV.xz, vFace.xy)) / dist;
        float f = 0.05 + 0.95 * pow(1.0 - clamp(v.z, 0.0, 1.0), 5.0);
        c = mix(c, wRoom(vec2(q.x, max(q.y - 0.12, 0.0)), vec2(6.0, 3.5), 5.5, v, h, SHOP_BACK[int(id)], SHOP_MID[int(id)], lamp * lampI * 1.25, uAvg.z, log2(max(dist * 0.09, 1.0))) * (1.0 - f), near);
        diffuseColor.rgb *= 1.0 - 0.45 * near * mask.r;
      }
      winGlow += c * vis;
    }
  } else if (mask.r + mask.g > 0.01) {
    // ---- Wohnungen und Büros
    float office = uKind == 1.0 ? 1.0 : 0.0;
    float W = uGeo.z;
    float grp = floor(unit * 0.5);
    vec4 hg = wHash(seed + vec2(grp + 400.0, 0.0));
    vec2 r = q;
    if (hg.x < 0.45) { // zwei Einheiten = ein großer Raum
      h = wHash(seed + vec2(grp + 900.0, 0.0));
      r.x += (unit - grp * 2.0) * W;
      W *= 2.0;
    }
    float on = wOn(h, t, office);
    if (office > 0.5 && t > 7.0 && t < 17.5 && wHash(vec2(row + 7.0, vFace.z * 3.0 + vFace.w)).x < 0.07) on = 1.0; // Putzkolonne im Stockwerk
    vec3 lamp = office > 0.5 ? mix(vec3(0.86, 0.95, 1.0), vec3(1.0, 0.90, 0.74), step(0.55, h.w)) : wLamp(fract(h.w * 7.0));
    if (office < 0.5 && fract(h.x * 23.0) < 0.12 && t > 7.0 && t < 12.6) { // jemand sieht fern
      lamp = vec3(0.42, 0.62, 1.0) * (0.62 + 0.30 * sin(uNow.z * 6.1 + h.y * 40.0) * sin(uNow.z * 2.3 + h.z * 9.0));
      on = 0.75;
    }
    lamp *= on * (0.7 + 0.5 * fract(h.y * 11.0));
    vec3 c = lamp * lampI * (0.44 + 0.08 * r.y);
    float near = uNow.w > 0.0 ? 1.0 - smoothstep(uNow.w * 0.6, uNow.w, dist) : 0.0;
    if (near > 0.0 && mask.r > 0.01) {
      vec3 v = vec3(dot(wV.xz, vec2(vFace.y, -vFace.x)), wV.y, -dot(wV.xz, vFace.xy)) / dist;
      float f = 0.05 + 0.95 * pow(1.0 - clamp(v.z, 0.0, 1.0), 5.0);
      vec3 room = wRoom(vec2(r.x, max(r.y - 0.12, 0.0)), vec2(W, 2.8), office > 0.5 ? 5.0 : 4.0, v, h, office * 4.0, office > 0.5 ? 11.0 : 8.0, lamp * lampI * 1.15, uAvg.z, log2(max(dist * 0.09, 1.0)));
      if (office < 0.5 && h.z < 0.62) { // Vorhänge links und rechts
        float cx = abs(q.x - uGeo.z * 0.5);
        float cu = step(0.80 - 0.36 * h.y, cx) * (1.0 - step(1.3, cx));
        vec3 cloth = (0.6 + 0.35 * cos(6.283 * (h.w + vec3(0.0, 0.33, 0.67)))) * (0.8 + 0.2 * sin(q.x * 42.0));
        room = mix(room, cloth * (lamp * lampI * 0.55 + uAvg.z * 0.8), cu * 0.94);
      }
      c = mix(c, room * (1.0 - f), near);
      diffuseColor.rgb *= 1.0 - 0.35 * near * mask.r;
    }
    // sehr weit weg: Fenster kleiner als ein Bildpunkt – Mittelwert statt Flimmern
    float far = smoothstep(0.7, 1.7, px.x + px.y);
    c = mix(c, vec3(0.86, 0.74, 0.58) * lampI * 0.6 * mix(uAvg.x, uAvg.y, office), far);
    winGlow += c * mask.r + lamp * lampI * 0.42 * mask.g;
  }
}`;

/** Gemeinsame Werte für alle Fassaden (ein Satz für die ganze Welt). */
export class CityWindows {
  constructor(renderer) {
    const tex = (w, h, draw, mip = true) => {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      draw(c.getContext('2d'));
      const t = new THREE.CanvasTexture(c);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
      return t;
    };
    this.now = { value: new THREE.Vector4(0, 0, 0, 100) };
    this.avg = { value: new THREE.Vector4() };
    this.rooms = { value: tex(1024, 1024, drawRooms) };
    this.signs = { value: tex(1024, 1024, drawSigns) };
    this.live = [];
    this.range = 100;
    // feste Stichprobe für die Durchschnittswerte
    const R = mulberry32(99);
    this.sample = Array.from({ length: 160 }, () => [R(), R(), R(), R()]);
    this.hour = -1;
  }

  /** Fassadenmaterial umrüsten. emissiveMap = Maske (rot: Glas, grün: Jalousie, blau: Ladenschild). */
  facade(mat, kind) {
    const geo = [[12, 12, 3, 3], [12, 12, 3, 3], [12, 4.5, 6, 4.5], [8, 18, 4, 3]][kind];
    const U = { uGeo: { value: new THREE.Vector4(...geo) }, uKind: { value: kind }, uNow: this.now, uAvg: this.avg, tRooms: this.rooms, tSigns: this.signs };
    mat.emissive.set(0x000000);
    mat.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${VERT_PARS}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${VERT}`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\n${FRAG_PARS}`)
        .replace('#include <map_fragment>', FRAG_MAP)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.5, winShut);')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = mix(metalnessFactor, 0.35, winShut);')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += winGlow;');
    };
    mat.customProgramCacheKey = () => 'cityWindows';
    return mat;
  }

  /**
   * Einfache Fenster (Häuser im Skidorf): ein Wert je Fenster (Attribut aLive, 0 = immer an) schaltet
   * das Leuchten nach der Uhrzeit.
   */
  single(mat) {
    mat.userData.live = true;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uNow = this.now;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLive;\nflat varying float vLive;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLive = aLive;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <clipping_planes_pars_fragment>', `#include <clipping_planes_pars_fragment>\nflat varying float vLive;\nuniform vec4 uNow;\n${LIT_GLSL}`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if (vLive > 0.0) { vec4 h = wHash(vec2(vLive * 977.0, 5.0)); totalEmissiveRadiance *= wOn(h, uNow.x, 0.0) * (0.7 + 0.5 * h.w); }`);
    };
    mat.customProgramCacheKey = () => 'liveWindow';
    return mat;
  }

  /** Reichweite der unechten Räume in Metern (0 = aus). */
  setRange(m) {
    this.range = m;
    this.now.value.w = m;
  }

  update(time, hour, night, day) {
    const N = this.now.value;
    N.x = (hour + 12) % 24;
    N.y = night;
    N.z = time % 1000;
    this.avg.value.z = day;
    if (Math.abs(hour - this.hour) < 0.05) return;
    this.hour = hour;
    let a = 0;
    let b = 0;
    for (const h of this.sample) {
      if (windowOn(h, N.x, false)) a++;
      if (windowOn(h, N.x, true)) b++;
    }
    this.avg.value.x = a / this.sample.length;
    this.avg.value.y = b / this.sample.length;
  }
}

/**
 * Rote Warnlichter auf hohen Dächern, Masten, Windrädern und Liftstützen: ein einziges Punkte-Objekt,
 * blinkt im Shader (Gruppen leicht versetzt), aus der Ferne nie kleiner als zwei Bildpunkte.
 * list: { x, y, z, p: Phase 0..1, s: Größe in m }
 */
export class Beacons {
  constructor(scene, list) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(list.flatMap((b) => [b.x, b.y, b.z]), 3));
    g.setAttribute('aB', new THREE.Float32BufferAttribute(list.flatMap((b) => [b.p || 0, b.s || 2.6]), 2));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uH: { value: 800 }, uK: { value: 0 }, uFar: { value: 700 } },
      vertexShader: `attribute vec2 aB; uniform float uT, uH, uK, uFar; varying float vA;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = -mv.z;
          float c = fract(uT / 1.8 + aB.x);
          float on = smoothstep(0.0, 0.08, c) * (1.0 - smoothstep(0.42, 0.62, c));
          vA = uK * (0.06 + 0.94 * on) * (1.0 - smoothstep(uFar * 1.0, uFar * 2.2, d));
          gl_PointSize = max(aB.y * uH * projectionMatrix[1][1] * 0.5 / max(d, 1.0), 5.0);
        }`,
      fragmentShader: `varying float vA;
        void main() {
          float r = length(gl_PointCoord - 0.5) * 2.0;
          float a = pow(max(1.0 - r, 0.0), 2.2) + smoothstep(0.36, 0.16, r);
          gl_FragColor = vec4(vec3(1.0, 0.10, 0.05) * a * vA, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    });
    this.points = new THREE.Points(g, this.mat);
    this.points.visible = false;
    this.points.name = 'warnlichter';
    scene.add(this.points);
  }

  update(time, night, height, viewDist) {
    const U = this.mat.uniforms;
    U.uT.value = time % 1800;
    U.uK.value = Math.min(1, night * 1.6);
    U.uH.value = height;
    U.uFar.value = viewDist;
    this.points.visible = night > 0.03;
  }
}

/** Zufallswert je Fenster als Attribut (für CityWindows.single). */
export function liveAttribute(geo, seed) {
  const v = 0.001 + 0.998 * fract(Math.abs(Math.sin(seed * 12.9898) * 43758.5453));
  geo.setAttribute('aLive', new THREE.Float32BufferAttribute(new Float32Array(geo.attributes.position.count).fill(v), 1));
  return geo;
}
