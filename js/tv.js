// Fernsehprogramm in der Wohnung: kleine, live gezeichnete Bilder (384 × 216), ~10 Bilder je Sekunde.

export const CHANNELS = ['Kanal 6 Nachrichten', 'Skirennen live', 'Nachtrennen', 'Wetter', 'Aquarium'];

const W = 384;
const H = 216;
const NEWS = ['Neue Skylifte am Firngrat laufen im Probebetrieb', 'Stau auf dem Highway Richtung Westen', 'Skyline Residenz meldet: alle Wohnungen vermietet', 'Flugplatz lädt zum Tag der offenen Tür', 'Diner an der Landstraße feiert Jubiläum', 'Pistenraupen fahren wieder die ganze Nacht'];
const rnd = (i) => { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

function text(g, s, x, y, font, color, align = 'left') {
  g.font = font;
  g.fillStyle = color;
  g.textAlign = align;
  g.textBaseline = 'middle';
  g.fillText(s, x, y);
}

function news(g, t, o) {
  const s = g.createLinearGradient(0, 0, W, H);
  s.addColorStop(0, '#12345c'); s.addColorStop(1, '#0a1a30');
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  // Studiowand mit Skyline
  g.fillStyle = '#1d4a7c'; g.fillRect(196, 22, 168, 108);
  for (let i = 0; i < 12; i++) { g.fillStyle = '#0e2947'; const h = 24 + rnd(i) * 62; g.fillRect(200 + i * 13.6, 130 - h, 11, h); g.fillStyle = 'rgba(255,214,130,.8)'; for (let k = 0; k < 6; k++) if (rnd(i * 9 + k + Math.floor(t / 3)) > 0.5) g.fillRect(203 + i * 13.6 + (k % 2) * 4, 134 - h + (k >> 1) * 9, 2, 3); }
  // Sprecher
  const nod = Math.sin(t * 2.1) * 1.4;
  g.fillStyle = '#22262d'; g.beginPath(); g.ellipse(104, 176, 48, 50, 0, 0, 7); g.fill();
  g.fillStyle = '#f2efe8'; g.beginPath(); g.moveTo(92, 130); g.lineTo(116, 130); g.lineTo(104, 160); g.fill();
  g.fillStyle = '#b5452f'; g.fillRect(101, 134, 6, 24);
  g.fillStyle = '#d7a57e'; g.beginPath(); g.ellipse(104, 100 + nod, 21, 26, 0, 0, 7); g.fill();
  g.fillStyle = '#3a2a1d'; g.beginPath(); g.ellipse(104, 84 + nod, 23, 15, 0, 0, 7); g.fill();
  g.fillStyle = '#1b1b1d'; for (const x of [96, 112]) g.fillRect(x - 2, 99 + nod, 4, 3);
  g.fillStyle = '#8c3b35'; const m = 1.5 + Math.abs(Math.sin(t * 9)) * 3.5; g.fillRect(98, 113 + nod, 12, m);
  g.fillStyle = '#0c1522'; g.fillRect(0, 158, W, 58);
  g.fillStyle = '#c0392b'; g.fillRect(12, 150, 112, 22);
  text(g, 'KANAL 6 NEWS', 68, 161.5, '800 13px system-ui, sans-serif', '#fff', 'center');
  text(g, o.clock || '', W - 14, 162, '700 14px system-ui, sans-serif', '#ffd98a', 'right');
  const list = o.news && o.news.length ? [...o.news, ...NEWS] : NEWS;
  const line = list.join('   +++   ') + '   +++   ';
  g.font = '600 17px system-ui, sans-serif';
  const w = g.measureText(line).width;
  const x = 12 - ((t * 46) % w);
  text(g, line, x, 195, '600 17px system-ui, sans-serif', '#e9edf2');
  text(g, line, x + w, 195, '600 17px system-ui, sans-serif', '#e9edf2');
}

function ski(g, t) {
  g.fillStyle = '#8fc0de'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#dfe8ef'; g.beginPath(); g.moveTo(0, 84); for (let i = 0; i <= 8; i++) g.lineTo(i * 48, 40 + rnd(i) * 44); g.lineTo(W, 120); g.lineTo(0, 120); g.fill();
  g.fillStyle = '#f7f9fc'; g.fillRect(0, 86, W, 130);
  // Tore kommen entgegen
  for (let i = 0; i < 7; i++) {
    const k = ((i / 7 + t * 0.32) % 1);
    const s = k * k;
    const x = W / 2 + (i % 2 ? 1 : -1) * (12 + s * 150);
    const y = 90 + s * 126;
    g.fillStyle = i % 2 ? '#c0392b' : '#2f6fb0';
    g.fillRect(x - 1 - s * 3, y - 6 - s * 60, 2 + s * 6, 6 + s * 60);
    g.fillRect(x - 1 - s * 3, y - 6 - s * 60, (3 + s * 26) * (i % 2 ? -1 : 1), 3 + s * 20);
  }
  for (let i = 0; i < 40; i++) { const k = (rnd(i) + t * 0.6) % 1; g.fillStyle = `rgba(150,175,205,${0.5 * k})`; g.fillRect(W / 2 + (rnd(i + 50) - 0.5) * 60 + (rnd(i + 50) - 0.5) * W * 1.4 * k, 88 + k * k * 128, 2 + k * 14, 1 + k * 2); }
  const c = Math.sin(t * 2.24);
  const x = W / 2 + c * 46;
  g.save(); g.translate(x, 168); g.rotate(c * 0.42);
  g.strokeStyle = '#23262b'; g.lineWidth = 4; g.beginPath(); g.moveTo(-12, 28); g.lineTo(-4, 6); g.moveTo(12, 28); g.lineTo(5, 6); g.stroke();
  g.strokeStyle = '#e0b04e'; g.lineWidth = 3; g.beginPath(); g.moveTo(-20, 32); g.lineTo(0, 22); g.moveTo(4, 32); g.lineTo(24, 22); g.stroke();
  g.fillStyle = '#d2452f'; g.beginPath(); g.ellipse(0, -4, 12, 17, 0, 0, 7); g.fill();
  g.fillStyle = '#1c2a44'; g.beginPath(); g.arc(0, -27, 9, 0, 7); g.fill();
  g.fillStyle = '#e8a23a'; g.fillRect(-7, -29, 14, 5); g.restore();
  g.fillStyle = 'rgba(12,21,34,.85)'; g.fillRect(10, 10, 132, 40);
  const s = 42 + (t % 60);
  text(g, 'FIRNGRAT-CUP', 18, 21, '800 11px system-ui, sans-serif', '#ffd98a');
  text(g, `${Math.floor(s / 60)}:${(s % 60).toFixed(2).padStart(5, '0')}`, 18, 38, '800 17px system-ui, sans-serif', '#fff');
}

function race(g, t) {
  g.fillStyle = '#0b0d1a'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 18; i++) { const h = 20 + rnd(i) * 56; g.fillStyle = '#151a30'; g.fillRect(i * 22, 100 - h, 20, h); g.fillStyle = ['#ff5fa2', '#58d3ff', '#ffc75a'][i % 3]; if (rnd(i + 9) > 0.4) g.fillRect(i * 22 + 5, 104 - h, 9, 2); }
  const bend = Math.sin(t * 0.5) * 60;
  for (let y = 100; y < H; y += 4) {
    const k = (y - 100) / 116;
    const w = 12 + k * 190;
    const cx = W / 2 + bend * (1 - k) * (1 - k);
    const st = Math.floor(8 / (k + 0.06) + t * 14) % 2;
    g.fillStyle = st ? '#15251c' : '#12201a'; g.fillRect(0, y, W, 4);
    g.fillStyle = st ? '#c0392b' : '#e8e8e8'; g.fillRect(cx - w - w * 0.08, y, w * 2.16, 4);
    g.fillStyle = '#2a2d38'; g.fillRect(cx - w, y, w * 2, 4);
    if (st) { g.fillStyle = '#d8d8d8'; g.fillRect(cx - w * 0.02, y, w * 0.04, 4); }
  }
  const car = (x, y, s, c) => { g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(x - 27 * s, y - 2 * s, 54 * s, 7 * s); g.fillStyle = c; g.fillRect(x - 25 * s, y - 15 * s, 50 * s, 14 * s); g.fillRect(x - 17 * s, y - 25 * s, 34 * s, 12 * s); g.fillStyle = '#0c0e14'; g.fillRect(x - 14 * s, y - 23 * s, 28 * s, 8 * s); g.fillStyle = '#ff4a3a'; g.fillRect(x - 24 * s, y - 13 * s, 10 * s, 4 * s); g.fillRect(x + 14 * s, y - 13 * s, 10 * s, 4 * s); };
  car(W / 2 + bend * 0.5 + 18, 126, 0.42, '#2f6fb0');
  car(W / 2 + bend * 0.25 - 40 + Math.sin(t) * 12, 148, 0.8, '#e0b04e');
  car(W / 2 + Math.sin(t * 0.9) * 40 + 40, 196, 1.5, '#c0392b');
  text(g, `RUNDE ${1 + Math.floor(t / 24) % 5}/5`, W - 12, 18, '800 14px system-ui, sans-serif', '#fff', 'right');
  text(g, 'NACHTRENNEN', 12, 18, '800 14px system-ui, sans-serif', '#ff5fa2');
}

function weather(g, t, o) {
  g.fillStyle = '#1f6f9f'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#8fae6a'; g.beginPath(); g.moveTo(120, 30); g.bezierCurveTo(230, 6, 372, 40, 364, 110); g.bezierCurveTo(372, 190, 240, 200, 170, 180); g.bezierCurveTo(96, 176, 70, 80, 120, 30); g.fill();
  g.fillStyle = '#eef2f6'; g.beginPath(); g.moveTo(112, 110); g.lineTo(138, 62); g.lineTo(158, 90); g.lineTo(176, 56); g.lineTo(206, 112); g.fill();
  const icon = (x, y, k) => {
    if (k === 0) { g.fillStyle = '#ffd24a'; g.beginPath(); g.arc(x, y, 11, 0, 7); g.fill(); g.strokeStyle = '#ffd24a'; g.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i * 0.785 + t * 0.4; g.beginPath(); g.moveTo(x + Math.cos(a) * 15, y + Math.sin(a) * 15); g.lineTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20); g.stroke(); } return; }
    g.fillStyle = '#eef2f6'; for (const [a, b, r] of [[-10, 2, 8], [0, -4, 11], [11, 2, 8]]) { g.beginPath(); g.arc(x + a, y + b, r, 0, 7); g.fill(); }
    if (k === 3) return;
    if (k === 4) { g.fillStyle = 'rgba(238,242,246,.75)'; for (let i = 0; i < 3; i++) g.fillRect(x - 17 + Math.sin(t + i) * 3, y + 14 + i * 5, 34, 2.5); return; }
    if (k === 5 && t % 1.6 < 0.9) { g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(x + 2, y + 6); g.lineTo(x - 6, y + 20); g.lineTo(x, y + 19); g.lineTo(x - 4, y + 32); g.lineTo(x + 8, y + 15); g.lineTo(x + 2, y + 16); g.fill(); return; }
    for (let i = 0; i < 4; i++) { const d = (t * 1.4 + i * 0.27) % 1; g.fillStyle = k !== 2 ? '#5ab4ff' : '#ffffff'; g.fillRect(x - 10 + i * 7, y + 12 + d * 12, k !== 2 ? 2 : 3, k !== 2 ? 6 : 3); }
  };
  const now = o.weather || { city: 0, ski: 2, land: 0 };
  icon(158, 84, now.ski); icon(300, 112, now.city); icon(232, 146, now.land);
  text(g, '-4°', 158, 122, '800 16px system-ui, sans-serif', '#fff', 'center'); text(g, '18°', 300, 150, '800 16px system-ui, sans-serif', '#fff', 'center'); text(g, '15°', 232, 184, '800 16px system-ui, sans-serif', '#fff', 'center');
  text(g, 'Skidorf', 158, 40, '700 12px system-ui, sans-serif', '#12304a', 'center'); text(g, 'Stadt', 300, 84, '700 12px system-ui, sans-serif', '#12304a', 'center');
  g.fillStyle = 'rgba(8,24,40,.85)'; g.fillRect(0, 0, 100, H);
  text(g, 'WETTER', 12, 20, '800 16px system-ui, sans-serif', '#ffd98a'); text(g, o.clock || '', 12, 42, '700 15px system-ui, sans-serif', '#fff');
  ['Mo', 'Di', 'Mi', 'Do'].forEach((d, i) => { text(g, d, 12, 80 + i * 32, '700 14px system-ui, sans-serif', '#cfe0ee'); text(g, `${17 + ((i * 5) % 4)}°`, 88, 80 + i * 32, '700 14px system-ui, sans-serif', '#fff', 'right'); });
}

function aquarium(g, t) {
  const s = g.createLinearGradient(0, 0, 0, H);
  s.addColorStop(0, '#2aa0c8'); s.addColorStop(1, '#0a3658');
  g.fillStyle = s; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 5; i++) { g.fillStyle = 'rgba(255,255,255,.05)'; const x = 40 + i * 80 + Math.sin(t * 0.4 + i) * 18; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 34, 0); g.lineTo(x + 70, H); g.lineTo(x - 30, H); g.fill(); }
  g.fillStyle = '#c9b27c'; g.fillRect(0, 194, W, 22);
  for (let i = 0; i < 14; i++) { g.strokeStyle = i % 2 ? '#3f9a5a' : '#2f7a55'; g.lineWidth = 5; const x = 14 + i * 27; g.beginPath(); g.moveTo(x, 198); g.quadraticCurveTo(x + Math.sin(t + i) * 12, 170, x + Math.sin(t * 1.3 + i) * 16, 150 - rnd(i) * 34); g.stroke(); }
  for (let i = 0; i < 9; i++) {
    const dir = i % 2 ? 1 : -1;
    const v = 16 + rnd(i) * 26;
    const x = ((rnd(i + 3) * 460 + t * v * dir) % 460 + 460) % 460 - 38;
    const y = 30 + rnd(i + 7) * 130 + Math.sin(t * 1.2 + i) * 6;
    const k = 0.7 + rnd(i + 11) * 0.9;
    g.fillStyle = ['#ff9a3c', '#ffd24a', '#ff5f6b', '#9be2ff'][i % 4];
    g.beginPath(); g.ellipse(x, y, 13 * k, 7 * k, 0, 0, 7); g.fill();
    const w = Math.sin(t * 8 + i) * 3; g.beginPath(); g.moveTo(x - dir * 11 * k, y); g.lineTo(x - dir * 21 * k, y - 7 * k + w); g.lineTo(x - dir * 21 * k, y + 7 * k + w); g.fill();
    g.fillStyle = '#10202c'; g.beginPath(); g.arc(x + dir * 7 * k, y - 2 * k, 1.6 * k, 0, 7); g.fill();
  }
  for (let i = 0; i < 16; i++) { const k = (rnd(i) + t * 0.14) % 1; g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.beginPath(); g.arc(60 + rnd(i + 30) * 280 + Math.sin(t * 2 + i) * 4, 196 - k * 196, 1.5 + rnd(i) * 3, 0, 7); g.stroke(); }
}

export function drawChannel(g, ch, t, o = {}) {
  [news, ski, race, weather, aquarium][ch % CHANNELS.length](g, t, o);
}
