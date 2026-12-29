// Hintergrundgeräusche – komplett synthetisch (Web Audio), keine Sounddateien.
//
//  - Klangbetten: Stadtrauschen, Wind (stärker am Berg und in der Höhe), Blätter, Grillen, Regen
//  - Einzelne Laute aus der Ferne: Hupen, Sirenen, Vögel am Morgen, Hund, Eule, Kirchenglocke
//  - Hafen und Küste: Wellen an der Kaimauer, Möwen, Schiffshorn, klappernde Leinen, Markttreiben
//  - Quellen in der Nähe: vorbeifahrende Autos, Flugzeuge, Windräder, Lifte, Brunnen, Kamin
//  - drinnen dumpfer; im Diner und im Café leise Musik, Schritte je nach Untergrund
//
// Alles hängt am Audio-Kontext des Motorsounds (audio.js); Werte werden nur zehnmal je Sekunde gesetzt.

import { AIRFIELD, TURBINES } from './layout.js';
import { inTown, townOut } from './city/where.js';
import { carsAt } from './schedule.js';
import { WIND } from './nature.js';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = (a) => a[(Math.random() * a.length) | 0];

// Grundpegel (Verhältnis der Geräusche zueinander)
const L = { CITY: 0.15, HUM: 0.05, WIND: 0.32, LEAF: 0.07, CRICKET: 0.016, RAIN: 0.16, SPOT: 0.16, CAR: 0.20, PLANE: 0.5, SHOT: 0.12, SEA: 0.13, STEP: 0.15, MUSIC: 0.030 };

/** Klanggraph; eigene Funktion, damit er sich im Test auch offline rechnen lässt. */
export function buildGraph(ctx, dest) {
  const G = { ctx };
  const gain = (v, to) => { const g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; };
  const filter = (type, f, q, to) => { const b = ctx.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; if (to) b.connect(to); return b; };
  const pan = (to) => { if (!ctx.createStereoPanner) return gain(1, to); const p = ctx.createStereoPanner(); p.connect(to); return p; };
  G.gain = gain;
  G.filter = filter;
  G.pan = pan;

  // Rauschen, nahtlos in Schleife: weiß, rosa, braun
  const N = Math.floor(ctx.sampleRate * 3.7);
  const fade = Math.floor(ctx.sampleRate * 0.3);
  const make = (fn) => {
    const raw = new Float32Array(N + fade);
    let sum = 0;
    for (let i = 0; i < raw.length; i++) { raw[i] = fn(Math.random() * 2 - 1); sum += raw[i] * raw[i]; }
    const k = 0.25 / Math.sqrt(sum / raw.length); // gleicher Effektivwert für alle
    const b = ctx.createBuffer(1, N, ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < N; i++) d[i] = (i < fade ? raw[i] * Math.sqrt(i / fade) + raw[N + i] * Math.sqrt(1 - i / fade) : raw[i]) * k;
    return b;
  };
  G.white = make((w) => w);
  let b0 = 0, b1 = 0, b2 = 0;
  G.pink = make((w) => { b0 = 0.99765 * b0 + w * 0.099; b1 = 0.963 * b1 + w * 0.2965; b2 = 0.57 * b2 + w * 1.0527; return b0 + b1 + b2 + w * 0.1848; });
  let br = 0;
  G.brown = make((w) => (br = br * 0.985 + w * 0.12));
  const loop = (buf, to, rate = 1) => { const s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; s.playbackRate.value = rate; s.connect(to); s.start(0, Math.random() * 3); return s; };
  G.loop = loop;

  G.out = gain(0, dest);
  // draußen: läuft durch einen Filter, der in Gebäuden dumpf macht
  G.muffle = filter('lowpass', 19000, 0.5, G.out);
  G.outdoor = gain(1, G.muffle);
  G.inside = gain(1, G.out);
  // ferner Nachhall zwischen den Häusern
  G.far = gain(1, G.outdoor);
  const d1 = ctx.createDelay(1);
  d1.delayTime.value = 0.23;
  const fb = gain(0.36);
  const dl = filter('lowpass', 1400, 0.5);
  G.far.connect(d1);
  d1.connect(dl).connect(fb).connect(d1);
  fb.connect(G.outdoor);

  // Betten
  G.city = gain(0, G.outdoor);
  loop(G.brown, filter('lowpass', 240, 0.4, G.city));
  G.hum = gain(0, G.outdoor);
  const swell = gain(0, G.hum.gain); // das ferne Rauschen kommt und geht
  G.humSwell = swell;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  lfo.connect(swell);
  lfo.start();
  loop(G.pink, filter('bandpass', 760, 0.5, G.hum), 0.9);
  G.wind = gain(0, G.outdoor);
  G.windF = filter('bandpass', 420, 0.9, G.wind);
  loop(G.pink, G.windF);
  G.leaf = gain(0, G.outdoor);
  loop(G.white, filter('bandpass', 3800, 0.5, G.leaf), 0.8);
  G.rain = gain(0, G.outdoor);
  loop(G.white, filter('bandpass', 2600, 0.35, G.rain));
  loop(G.pink, filter('lowpass', 900, 0.4, G.rain), 1.3);
  // Grillen: hoher Ton, in schnellen Schüben
  G.cricket = gain(0, G.outdoor);
  for (const [f, r, p] of [[4350, 2.3, 27], [4720, 1.7, 31]]) {
    const o = ctx.createOscillator();
    o.frequency.value = f;
    const am = gain(0, G.cricket);
    const fast = ctx.createOscillator();
    fast.frequency.value = p;
    const slow = ctx.createOscillator();
    slow.type = 'square';
    slow.frequency.value = r;
    const slowG = gain(0.5);
    slow.connect(slowG);
    const fastG = gain(0.5, am.gain);
    const gate = gain(0, fastG);
    gate.gain.value = 0.5;
    slowG.connect(gate.gain);
    fast.connect(gate);
    o.connect(am);
    o.start(); fast.start(); slow.start();
  }

  // Wasser an Kaimauer und Strand: Rauschen, das in langsamen Wellen kommt und geht
  G.sea = gain(0, G.outdoor);
  {
    const f = filter('lowpass', 620, 0.4, null);
    const swell = gain(0.55, G.sea);
    f.connect(swell);
    loop(G.pink, f, 0.7);
    for (const [hz, k] of [[0.13, 0.3], [0.21, 0.2]]) {
      const o = ctx.createOscillator();
      o.frequency.value = hz;
      o.connect(gain(k, swell.gain));
      o.start();
    }
  }

  // Quellen mit Ort: Rauschen + tiefer Ton durch einen Filter, links/rechts verteilt
  const spot = (tone) => {
    const S = { p: pan(G.outdoor) };
    S.g = gain(0, S.p);
    S.f = filter('bandpass', 400, 0.6, S.g);
    loop(G.pink, S.f, rnd(0.85, 1.1));
    S.am = gain(0, S.g.gain);
    S.o = ctx.createOscillator();
    S.o.frequency.value = 0.8;
    S.o.connect(S.am);
    S.o.start();
    if (tone) {
      S.tone = ctx.createOscillator();
      S.tone.type = 'sawtooth';
      S.tone.frequency.value = 60;
      S.toneG = gain(0, S.p);
      S.tone.connect(filter('lowpass', 260, 0.7, S.toneG));
      S.tone.start();
    }
    return S;
  };
  G.spot = spot(false);
  G.car = spot(true);
  G.plane = spot(true);
  return G;
}

/** Einzelne Laute; to = Zielknoten, v = Lautstärke, t = Startzeit. */
export const SHOTS = {
  tone(G, to, t, { f, v, len, type = 'sine', a = 0.01, f2 = f, r = len * 0.3, vib = 0 }) {
    const { ctx } = G;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f, t);
    if (f2 !== f) o.frequency.exponentialRampToValueAtTime(f2, t + len);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setTargetAtTime(0, t + Math.max(a, len - r), r * 0.4);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + len + r * 1.6 + 0.05);
    if (vib) {
      const l = ctx.createOscillator();
      const lg = ctx.createGain();
      l.frequency.value = vib;
      lg.gain.value = f * 0.03;
      l.connect(lg).connect(o.frequency);
      l.start(t);
      l.stop(t + len + 0.1);
    }
  },
  noise(G, to, t, { f, q = 0.7, v, len, a = 0.005, type = 'bandpass', f2 = f, buf = 'white' }) {
    const { ctx } = G;
    const s = ctx.createBufferSource();
    s.buffer = G[buf];
    s.loop = true;
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.Q.value = q;
    fl.frequency.setValueAtTime(f, t);
    if (f2 !== f) fl.frequency.exponentialRampToValueAtTime(f2, t + len);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + a);
    g.gain.setTargetAtTime(0, t + a + (len - a) * 0.35, len * 0.2);
    s.connect(fl).connect(g).connect(to);
    s.start(t, Math.random() * 3);
    s.stop(t + len * 1.6 + 0.05);
  },
  horn(G, to, t, v) {
    const f = rnd(330, 430);
    const n = Math.random() < 0.6 ? 1 : 2;
    for (let i = 0; i < n; i++) for (const k of [1, 1.26]) SHOTS.tone(G, to, t + i * 0.3, { f: f * k, v: v * 0.5, len: n > 1 ? 0.16 : rnd(0.25, 0.8), type: 'sawtooth', a: 0.02, r: 0.08 });
  },
  siren(G, to, t, v) {
    // Zweiklang, kommt näher und verschwindet wieder
    const { ctx } = G;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    const len = rnd(7, 11);
    o.type = 'triangle';
    for (let i = 0; i * 0.62 < len; i++) o.frequency.setValueAtTime((i % 2 ? 585 : 440) * (1.02 - 0.05 * (i * 0.62) / len), t + i * 0.62);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(v, t + len * 0.45);
    g.gain.linearRampToValueAtTime(0, t + len);
    o.connect(g).connect(to);
    o.start(t);
    o.stop(t + len + 0.1);
  },
  bird(G, to, t, v) {
    const kind = (Math.random() * 4) | 0;
    if (kind === 0) for (let i = 0; i < 5; i++) SHOTS.tone(G, to, t + i * 0.11, { f: 3900 - i * 160, f2: 3000 - i * 140, v, len: 0.07, a: 0.01, r: 0.03 }); // Triller abwärts
    else if (kind === 1) for (let i = 0; i < 3; i++) { SHOTS.tone(G, to, t + i * 0.34, { f: 3300, f2: 4300, v, len: 0.11, r: 0.04 }); SHOTS.tone(G, to, t + i * 0.34 + 0.14, { f: 2900, f2: 2700, v: v * 0.8, len: 0.13, r: 0.05 }); } // „zi-bäh“
    else if (kind === 2) { const f = rnd(2300, 2800); for (const [d, k] of [[0, 1], [0.18, 1.22], [0.34, 0.94], [0.52, 1.35], [0.74, 1.1]]) SHOTS.tone(G, to, t + d, { f: f * k, f2: f * k * rnd(0.88, 1.15), v: v * 0.8, len: 0.13, a: 0.02, r: 0.05 }); } // Amsel
    else for (let i = 0; i < 9; i++) SHOTS.tone(G, to, t + i * 0.055, { f: 4600 + (i % 2) * 500, v: v * 0.6, len: 0.035, a: 0.006, r: 0.015 }); // Spatzen
  },
  dog(G, to, t, v) { for (let i = 0, n = 2 + ((Math.random() * 3) | 0); i < n; i++) { SHOTS.tone(G, to, t + i * rnd(0.34, 0.42), { f: 420, f2: 210, v, len: 0.13, type: 'sawtooth', a: 0.01, r: 0.05 }); SHOTS.noise(G, to, t + i * 0.38, { f: 900, v: v * 0.7, len: 0.1 }); } },
  owl(G, to, t, v) { for (const [d, l] of [[0, 0.5], [0.85, 0.16], [1.1, 0.16], [1.35, 0.75]]) SHOTS.tone(G, to, t + d, { f: 392, f2: 370, v, len: l, a: 0.06, r: 0.12, vib: 5 }); },
  moewe(G, to, t, v) {
    // Möwe: kurzer Anlauf nach oben, dann langgezogen fallend; mal einzeln, mal als Gelächter
    const lach = Math.random() < 0.4;
    const n = lach ? 5 + ((Math.random() * 4) | 0) : 1 + ((Math.random() * 3) | 0);
    const f0 = rnd(1050, 1320);
    let d = 0;
    for (let i = 0; i < n; i++) {
      const len = lach ? 0.17 : rnd(0.32, 0.55);
      const f = f0 * (lach ? 1.12 - i * 0.025 : rnd(0.95, 1.05));
      for (const [k, w, type] of [[1, 0.55, 'triangle'], [2.01, 0.3, 'triangle'], [3.02, 0.12, 'sine']]) {
        const o = G.ctx.createOscillator();
        const g = G.ctx.createGain();
        o.type = type;
        o.frequency.setValueAtTime(f * k * 0.82, t + d);
        o.frequency.linearRampToValueAtTime(f * k * 1.18, t + d + len * 0.22);
        o.frequency.exponentialRampToValueAtTime(f * k * 0.78, t + d + len);
        g.gain.setValueAtTime(0, t + d);
        g.gain.linearRampToValueAtTime(v * w, t + d + 0.03);
        g.gain.linearRampToValueAtTime(v * w * 0.7, t + d + len * 0.6);
        g.gain.linearRampToValueAtTime(0, t + d + len);
        o.connect(g).connect(to);
        o.start(t + d);
        o.stop(t + d + len + 0.02);
      }
      d += len + (lach ? 0.05 : rnd(0.12, 0.4));
    }
  },
  schiff(G, to, t, v) { // tiefes Schiffshorn, ein oder zwei lange Töne
    const n = Math.random() < 0.6 ? 1 : 2;
    for (let i = 0; i < n; i++) for (const [f, k] of [[92, 0.6], [138.5, 0.45], [185, 0.25], [277, 0.12]]) SHOTS.tone(G, to, t + i * 3.4, { f, f2: f * 0.985, v: v * k, len: n > 1 ? 2.4 : 3.6, type: 'sawtooth', a: 0.25, r: 0.7 });
  },
  scheppern(G, to, t, v) {
    // Zaunfeld oder Tor wird umgerissen: dumpfer Schlag, dann klappern Rohre und Maschendraht nach
    SHOTS.noise(G, to, t, { f: 190, f2: 90, v: v * 2.2, len: 0.16, q: 0.8, buf: 'pink' });
    SHOTS.noise(G, to, t, { f: 2100, f2: 1300, v: v * 1.3, len: 0.09, q: 0.6 });
    for (const [f, k, l] of [[318, 0.5, 0.5], [747, 0.34, 0.42], [1290, 0.22, 0.34], [2230, 0.12, 0.26]]) SHOTS.tone(G, to, t, { f: f * rnd(0.95, 1.05), v: v * k, len: l, a: 0.002, r: l * 0.8 });
    let d = 0.05;
    for (let i = 0; i < 15; i++) {
      const w = v * (1 - i / 17) * rnd(0.35, 1);
      const f = rnd(620, 1500);
      for (const [k, q] of [[1, 0.26], [2.62, 0.16], [4.9, 0.08]]) SHOTS.tone(G, to, t + d, { f: f * k, f2: f * k * 0.99, v: w * q, len: 0.09, a: 0.001, r: 0.07 });
      SHOTS.noise(G, to, t + d, { f: rnd(3400, 6800), v: w * 0.7, len: 0.05, q: 0.9 });
      d += rnd(0.03, 0.1) * (1 + i * 0.09);
    }
  },
  tasse(G, to, t, v) { // Löffel und Tasse
    for (let i = 0, n = 1 + ((Math.random() * 3) | 0); i < n; i++) for (const [f, k] of [[2650, 1], [4180, 0.5], [6900, 0.25]]) SHOTS.tone(G, to, t + i * rnd(0.09, 0.16), { f: f * rnd(0.94, 1.06), v: v * k * 0.3, len: 0.11, a: 0.001, r: 0.1 });
  },
  dosen(G, to, t, v) { // Blechdosen fallen um
    SHOTS.noise(G, to, t, { f: 900, v: v * 0.9, len: 0.05, q: 0.8 });
    let d = 0.02; for (let i = 0; i < 9; i++) { const f = rnd(820, 1900); const w = v * (1 - i / 11) * rnd(0.4, 1); for (const [k, q] of [[1, 0.34], [2.4, 0.2], [4.3, 0.1]]) SHOTS.tone(G, to, t + d, { f: f * k, v: w * q, len: 0.07, a: 0.001, r: 0.06 }); d += rnd(0.03, 0.12) * (1 + i * 0.1); }
  },
  rasseln(G, to, t, v) {
    // kurz am Zaun gerüttelt oder ein Teil schlägt auf
    let d = 0;
    for (let i = 0, n = 5 + ((Math.random() * 3) | 0); i < n; i++) {
      const w = v * (1 - i / (n + 1)) * rnd(0.5, 1);
      const f = rnd(700, 1700);
      for (const [k, q] of [[1, 0.24], [2.7, 0.13]]) SHOTS.tone(G, to, t + d, { f: f * k, v: w * q, len: 0.07, a: 0.001, r: 0.06 });
      SHOTS.noise(G, to, t + d, { f: rnd(3000, 6200), v: w * 0.6, len: 0.045, q: 0.9 });
      d += rnd(0.035, 0.085);
    }
  },
  platsch(G, to, t, v) { SHOTS.noise(G, to, t, { f: rnd(420, 760), f2: rnd(240, 330), v, len: rnd(0.25, 0.5), a: 0.06, q: 1.1, buf: 'pink' }); if (Math.random() < 0.5) SHOTS.tone(G, to, t + 0.12, { f: rnd(300, 420), f2: rnd(520, 700), v: v * 0.25, len: 0.07, a: 0.01, r: 0.04 }); },
  leine(G, to, t, v) { const f = rnd(1500, 2300); for (let i = 0, n = 2 + ((Math.random() * 3) | 0); i < n; i++) for (const [k, w] of [[1, 1], [2.7, 0.45]]) SHOTS.tone(G, to, t + i * rnd(0.22, 0.3), { f: f * k, v: v * w * (1 - i * 0.18), len: 0.12, a: 0.002, r: 0.1 }); },
  piep(G, to, t, v) { SHOTS.tone(G, to, t, { f: 1240, v, len: 0.42, type: 'square', a: 0.01, r: 0.03 }); },
  hupe(G, to, t, v) { for (const f of [415, 523]) SHOTS.tone(G, to, t, { f, v, len: 0.28, type: 'square', a: 0.01, r: 0.05 }); },
  knister(G, to, t, v) { for (let i = 0; i < 7; i++) SHOTS.noise(G, to, t + i * rnd(0.03, 0.06), { f: rnd(2400, 5200), v: v * rnd(0.4, 1), len: 0.03, q: 1.2 }); },
  fluegel(G, to, t, v) { for (let i = 0; i < 6; i++) SHOTS.noise(G, to, t + i * rnd(0.1, 0.13), { f: 620 - i * 40, v: v * 3 * (1 - i / 8), len: 0.08, a: 0.02, q: 0.8 }); },
  pigeon(G, to, t, v) { for (let i = 0; i < 9; i++) SHOTS.noise(G, to, t + i * rnd(0.065, 0.085), { f: 1500 - i * 60, v: v * 4 * (1 - i / 11), len: 0.045, q: 1 }); },
  bell(G, to, t, v, f = 392) {
    // Teiltöne einer Kirchenglocke
    for (const [k, a, d] of [[0.5, 0.55, 5], [1, 0.8, 3.6], [1.19, 0.5, 2.8], [1.5, 0.3, 2.2], [2, 0.6, 1.9], [2.67, 0.22, 1.1], [3.01, 0.18, 0.8], [4.1, 0.1, 0.4]]) {
      const o = G.ctx.createOscillator();
      const g = G.ctx.createGain();
      o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * a, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(to);
      o.start(t);
      o.stop(t + d + 0.05);
    }
  },
  crackle(G, to, t, v) { for (let i = 0; i < 4; i++) SHOTS.noise(G, to, t + rnd(0, 0.6), { f: rnd(900, 3200), v: v * rnd(0.2, 1), len: rnd(0.012, 0.03), q: 1.5 }); },
  gong(G, to, t, v) { [659, 523, 784].forEach((f, i) => SHOTS.tone(G, to, t + i * 0.42, { f, v, len: 0.9, a: 0.01, r: 0.75 })); },
  thunder(G, to, t, v) { SHOTS.noise(G, to, t, { f: 260, f2: 70, v: v * 3, len: 3.4, a: 0.12, type: 'lowpass', buf: 'brown' }); for (let i = 0; i < 4; i++) SHOTS.noise(G, to, t + rnd(0.2, 2.2), { f: 160, v: v * rnd(1, 2.4), len: 0.9, a: 0.08, type: 'lowpass', buf: 'brown' }); },
  key(G, to, t, v, f) { // Klavierton
    for (const [k, a, d] of [[1, 1, 1.6], [2, 0.42, 1.1], [3, 0.2, 0.7], [4.02, 0.09, 0.45]]) {
      const o = G.ctx.createOscillator();
      const g = G.ctx.createGain();
      o.type = k === 1 ? 'triangle' : 'sine';
      o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v * a, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t + d);
      o.connect(g).connect(to);
      o.start(t);
      o.stop(t + d + 0.03);
    }
  },
};

// Lautstärke der Laute mit festem Ort (laut) und Tastkreise für das Wasser (ufer)
const LAUT = { moewe: 0.55, fluegel: 0.5, piep: 0.07, hupe: 0.22, knister: 0.5, platsch: 1, leine: 0.16, scheppern: 0.5, rasseln: 0.32, tasse: 0.3, dosen: 0.36 };
const UFER = [[6, 1], [16, 0.75], [36, 0.42]];

const NOTE = (n) => 440 * 2 ** ((n - 69) / 12);

// Drehorgel: eigener kleiner Walzer in sechzehn Takten. Je Takt: Bass, zwei Akkordtöne, Melodie [Ton, Schläge]
const WALZER = [
  [48, [64, 67], [[76, 1], [79, 1], [76, 1]]], [43, [64, 67], [[74, 2], [72, 1]]], [43, [65, 71], [[74, 1], [77, 1], [74, 1]]], [50, [65, 71], [[71, 2], [67, 1]]],
  [43, [65, 71], [[74, 1], [77, 1], [81, 1]]], [50, [65, 71], [[79, 2], [77, 1]]], [48, [64, 67], [[76, 1], [79, 1], [84, 1]]], [43, [64, 67], [[79, 3]]],
  [53, [65, 69], [[81, 1], [84, 1], [81, 1]]], [48, [64, 67], [[79, 2], [76, 1]]], [50, [65, 69], [[77, 1], [81, 1], [77, 1]]], [48, [64, 67], [[76, 2], [72, 1]]],
  [43, [65, 71], [[74, 1], [76, 1], [77, 1]]], [50, [65, 71], [[81, 1], [79, 1], [71, 1]]], [48, [64, 67], [[72, 1], [76, 1], [79, 1]]], [48, [64, 67], [[84, 2], [79, 1]]],
];
const BARMUSIK = [[41, [57, 60, 64]], [45, [55, 60, 64]], [50, [57, 60, 65]], [43, [59, 62, 65]], [40, [55, 59, 62]], [45, [55, 61, 64]], [50, [53, 57, 60]], [43, [53, 59, 62]]]; // Klavier im Café

export class Ambience {
  constructor({ audio, world, traffic, dayNight, player, camera, carCtl }) {
    Object.assign(this, { audio, world, traffic, dayNight, player, camera, carCtl });
    this.G = null;
    this.volume = 0.6;
    this.weather = { rain: 0, wind: 0, snow: 0, storm: 0 }; // setzt weather.js
    this.sources = [];       // bewegte Quellen: { x, y, z, level (0..1), kind: 'jet'|'prop'|… } (Flugverkehr)
    this.musik = [];         // Musikanten: { art: 'orgel'|'klavier', x, y, z, r, v, on(), raum? } (stegleben.js)
    this.t = 0;
    this.slow = 0;
    this.zone = { city: 0, ski: 0, air: 0, land: 0, high: 0 };
    this.next = { horn: 4, siren: 25, bird: 2, dog: 15, owl: 9, gull: 2, lap: 1, line: 3, ship: 30, gong: 20, crackle: 1, bar: 0 };
    this.gust = 0.5;
    this.indoor = 0;
    this.lastHour = dayNight.hour;
    this.step = 0;
    this.bar = 0;
    const ski = world.ski;
    this.spots = [
      ...TURBINES.map(([x, z]) => ({ x, y: world.groundHeightAt(x, z) + 40, z, r: 170, f: 230, q: 0.8, am: 0.5, hz: 0.85, v: 0.8 })),
      ...(ski?.lifts || []).flatMap((l) => {
        const end = l.towers[l.towers.length - 1];
        const s = l.len ?? l.length ?? (end ? end.s : 0);
        return [0, s].map((d) => ({ x: l.ax + l.ux * d, y: null, z: l.az + l.uz * d, r: 75, f: 170, q: 1.4, am: 0.12, hz: 7, v: 0.9, lift: true }));
      }),
    ];
    this.chapel = (ski?.buildings || []).find((b) => b.kind === 'chapel' || b.key === 'chapel' || b.type === 'chapel') || null;
  }

  /** 0..1 */
  setVolume(v) {
    this.volume = clamp(v);
    this.audio.extra = this.volume > 0; // auch ohne Motorsound darf der Ton anlaufen
    this.audio.refresh?.();
    this.applyVolume();
  }

  applyVolume() {
    if (this.G) this.G.out.gain.setTargetAtTime(this.volume * this.volume * 2.2, this.G.ctx.currentTime, 0.2);
  }

  ready() {
    const a = this.audio;
    if (!a.ctx || a.paused || this.volume <= 0 || a.ctx.state !== 'running') return false;
    if (this.G?.ctx !== a.ctx) {
      this.G = buildGraph(a.ctx, a.ctx.destination);
      this.applyVolume();
    }
    return true;
  }

  /** Lautstärke und Links/Rechts einer Quelle an (x, y, z) mit Reichweite r. */
  place(x, y, z, r) {
    const c = this.camera.position;
    const dx = x - c.x;
    const dy = y === null || y === undefined ? 0 : y - c.y;
    const dz = z - c.z;
    const d = Math.hypot(dx, dy, dz);
    const e = this.camera.matrixWorld.elements; // erste Spalte = rechts
    return { d, near: clamp(1 - d / r) ** 2, pan: d > 1 ? clamp((dx * e[0] + dz * e[2]) / d, -1, 1) * 0.8 : 0 };
  }

  /** Ferner Laut aus zufälliger Richtung. */
  shot(kind, v = 1, far = true, pan = rnd(-0.8, 0.8)) {
    if (!this.ready()) return;
    const G = this.G;
    const p = G.pan(far ? G.far : G.outdoor);
    if (p.pan) p.pan.value = pan;
    SHOTS[kind](G, p, G.ctx.currentTime + 0.02, L.SHOT * v);
    setTimeout(() => p.disconnect(), 14000);
  }

  /** Tauben flattern auf. */
  flutter(x, z) {
    const s = this.place(x, null, z, 45);
    if (s.near > 0.01) this.shot('pigeon', Math.sqrt(s.near) * 0.8, false, s.pan);
  }

  /** Einzelner Laut an einem Ort; r = Reichweite. */
  laut(kind, x, y, z, r, v = 1) {
    if (this.world.rooms.inside?.detached) return;
    const s = this.place(x, y, z, r);
    if (s.near > 0.004) this.shot(kind, v * LAUT[kind] * Math.sqrt(s.near), s.d > r * 0.45, s.pan);
  }

  /** Wie nah ist Wasser? Tastet rund um die Kamera ab (0 … 1). */
  ufer(c) {
    let best = 0;
    let sum = 0;
    for (const [r, k] of UFER) {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + r;
        if (this.world.waterDepthAt(c.x + Math.sin(a) * r, c.z + Math.cos(a) * r) > 0.5) { best = Math.max(best, k); sum += k / 12; }
      }
    }
    return best ? clamp(best * 0.55 + sum * 0.45) * clamp(1 - (c.y - 8) / 45) : 0;
  }

  /** Metall auf Metall. */
  clank(G, to, t, v) {
    for (const [f, k] of [[1130, 1], [1870, 0.7], [2950, 0.5], [4310, 0.3]]) SHOTS.tone(G, to, t, { f: f * rnd(0.97, 1.03), v: v * k, len: 0.16, a: 0.002, r: 0.14 });
    SHOTS.noise(G, to, t, { f: 3200, v: v * 1.6, len: 0.02, q: 0.8 });
  }

  /** Laute direkt beim Spieler (Wohnung, Menüs). */
  /** Ton auf dem Flügel (MIDI-Nummer, Stärke) */
  klavier(m, v) { if (this.ready()) SHOTS.key(this.G, this.G.inside, this.G.ctx.currentTime + 0.005, v, NOTE(m)); }

  event(name) {
    if (!this.ready()) return;
    const G = this.G;
    const t = G.ctx.currentTime + 0.02;
    const to = G.inside;
    if (name === 'ding') { SHOTS.tone(G, to, t, { f: 988, v: 0.07, len: 0.6, r: 0.5 }); SHOTS.tone(G, to, t + 0.22, { f: 784, v: 0.07, len: 0.9, r: 0.8 }); }
    else if (name === 'click') SHOTS.noise(G, to, t, { f: 2600, v: 0.12, len: 0.02, q: 2 });
    else if (name === 'coffee') {
      SHOTS.noise(G, to, t, { f: 420, v: 0.16, len: 1.1, a: 0.05, buf: 'pink', q: 1.2 });
      SHOTS.tone(G, to, t, { f: 118, v: 0.05, len: 1.0, type: 'sawtooth', a: 0.05 });
      SHOTS.noise(G, to, t + 1.4, { f: 2300, f2: 1500, v: 0.06, len: 1.7, a: 0.3 });
    } else if (name === 'espresso') {
      SHOTS.tone(G, to, t, { f: 132, v: 0.045, len: 0.55, type: 'sawtooth', a: 0.04 }); SHOTS.noise(G, to, t, { f: 480, v: 0.13, len: 0.6, a: 0.04, buf: 'pink', q: 1.2 });
      SHOTS.tone(G, to, t + 0.68, { f: 74, v: 0.05, len: 1.35, type: 'sawtooth', a: 0.08, r: 0.1 }); SHOTS.noise(G, to, t + 0.75, { f: 2300, f2: 1500, v: 0.05, len: 1.3, a: 0.2 });
    } else if (name === 'kuehlAuf') { SHOTS.noise(G, to, t, { f: 900, f2: 300, v: 0.16, len: 0.12, a: 0.01, buf: 'pink' }); for (let i = 0; i < 3; i++) SHOTS.tone(G, to, t + 0.35 + i * 0.09, { f: 2100 + i * 340, v: 0.008, len: 0.05, r: 0.08 }); SHOTS.tone(G, to, t + 0.3, { f: 100, v: 0.012, len: 1.9, a: 0.3, r: 0.4 }); }
    else if (name === 'kuehlZu') { SHOTS.noise(G, to, t, { f: 210, v: 0.32, len: 0.1, type: 'lowpass', buf: 'brown' }); SHOTS.noise(G, to, t + 0.02, { f: 700, v: 0.08, len: 0.07, buf: 'pink' }); }
    else if (name === 'nehmen') { SHOTS.noise(G, to, t, { f: 1500, v: 0.05, len: 0.05, q: 1.2 }); SHOTS.noise(G, to, t + 0.05, { f: 520, v: 0.07, len: 0.05, q: 1.2 }); }
    else if (name === 'biss') { for (let i = 0; i < 4; i++) SHOTS.noise(G, to, t + i * 0.028 + rnd(0, 0.01), { f: rnd(1400, 2600), v: 0.055 * (1 - i * 0.17), len: 0.03, q: 1.4 }); for (let i = 0; i < 3; i++) SHOTS.noise(G, to, t + 0.55 + i * 0.36, { f: rnd(520, 760), v: 0.02, len: 0.09, a: 0.02, q: 1.1 }); }
    else if (name === 'schleck') SHOTS.noise(G, to, t, { f: 900, f2: 1500, v: 0.025, len: 0.18, a: 0.04, q: 1.6 });
    else if (name === 'schluck') { SHOTS.noise(G, to, t - 0.01, { f: 1900, f2: 1100, v: 0.02, len: 0.22, a: 0.05, q: 1.2 }); for (const d of [0.3, 0.5]) SHOTS.tone(G, to, t + d, { f: 190, f2: 118, v: 0.035, len: 0.08, a: 0.01, r: 0.05 }); }
    else if (name === 'shower') SHOTS.noise(G, to, t, { f: 3000, v: 0.12, len: 2.2, a: 0.25, q: 0.4 });
    else if (name === 'piano') {
      const scale = pick([[57, 60, 62, 64, 67, 69, 72, 76], [55, 59, 62, 64, 67, 71, 74, 79], [53, 57, 60, 64, 65, 69, 72, 77]]);
      const beat = rnd(0.2, 0.28);
      SHOTS.key(G, to, t, 0.075, NOTE(scale[0] - 12));
      let i = (Math.random() * 4) | 0;
      for (let k = 0; k < 11; k++) { if (Math.random() < 0.8) SHOTS.key(G, to, t + k * beat, rnd(0.06, 0.1), NOTE(scale[i])); i = clamp(i + pick([-2, -1, -1, 1, 1, 2, 3]), 0, scale.length - 1); if (k === 5) SHOTS.key(G, to, t + k * beat, 0.065, NOTE(scale[2] - 12)); }
      SHOTS.key(G, to, t + 11 * beat, 0.09, NOTE(scale[4])); SHOTS.key(G, to, t + 11 * beat, 0.07, NOTE(scale[0]));
    } else if (name === 'camera') { SHOTS.noise(G, to, t, { f: 3200, v: 0.16, len: 0.03, q: 1 }); SHOTS.noise(G, to, t + 0.07, { f: 2100, v: 0.12, len: 0.04, q: 1 }); }
    else if (name === 'stairDown' || name === 'stairUp') { // Hydraulik der Jet-Treppe
      const [f, f2] = name === 'stairDown' ? [210, 150] : [150, 225];
      SHOTS.tone(G, to, t, { f, f2, v: 0.028, len: 1.35, type: 'sawtooth', a: 0.12, r: 0.25 });
      SHOTS.noise(G, to, t, { f: 900, f2: name === 'stairDown' ? 600 : 1200, v: 0.07, len: 1.4, a: 0.12, q: 1.4, buf: 'pink' });
    } else if (name === 'stairStop') { SHOTS.noise(G, to, t, { f: 260, v: 0.3, len: 0.09, type: 'lowpass', buf: 'brown' }); SHOTS.noise(G, to, t, { f: 1700, v: 0.07, len: 0.03, q: 2 }); }
    else if (name === 'radTuer') { SHOTS.noise(G, to, t, { f: 2300, v: 0.1, len: 0.025, q: 2 }); SHOTS.noise(G, to, t + 0.04, { f: 380, f2: 520, v: 0.09, len: 0.78, q: 0.9, a: 0.12, buf: 'pink' }); SHOTS.noise(G, to, t + 0.84, { f: 900, v: 0.13, len: 0.05, q: 1.5 }); }
    else if (name === 'stahltuerAuf' || name === 'stahltuerZu') { // Drehkran: Klinke, quietschende Bänder, am Ende das Blech
      SHOTS.noise(G, to, t, { f: 1900, v: 0.14, len: 0.03, q: 2 }); SHOTS.tone(G, to, t + 0.1, { f: name === 'stahltuerAuf' ? 420 : 560, f2: name === 'stahltuerAuf' ? 610 : 380, v: 0.018, len: 0.6, r: 0.2, type: 'sawtooth' });
      SHOTS.noise(G, to, t + 0.06, { f: 700, f2: 420, v: 0.05, len: 0.8, q: 1.2, a: 0.1, buf: 'pink' }); const e = t + 0.88; SHOTS.noise(G, to, e, { f: 240, v: name === 'stahltuerZu' ? 0.34 : 0.16, len: 0.16, type: 'lowpass', buf: 'brown' }); SHOTS.noise(G, to, e, { f: 1250, v: 0.09, len: 0.06, q: 1.6 });
    } else if (name === 'tread') { SHOTS.noise(G, to, t, { f: rnd(480, 620), v: L.STEP * 0.9, len: 0.06, q: 1.4 }); SHOTS.tone(G, to, t, { f: rnd(150, 180), f2: 95, v: L.STEP * 0.5, len: 0.08 }); }
    // ---- Werkstatt (halls.js)
    else if (name === 'wrench' || name === 'wrenchFar') { // Schlagschrauber: Rattern mit Druckluft
      const v = name === 'wrench' ? 1 : 0.12;
      const n = 9 + ((Math.random() * 7) | 0);
      for (let i = 0; i < n; i++) { SHOTS.noise(G, to, t + i * 0.034, { f: 2400 + (i % 3) * 500, v: 0.34 * v, len: 0.022, q: 1.6 }); SHOTS.tone(G, to, t + i * 0.034, { f: 190 + i * 5, v: 0.07 * v, len: 0.024, type: 'square', a: 0.002, r: 0.01 }); }
      SHOTS.noise(G, to, t, { f: 5200, v: 0.1 * v, len: n * 0.034 + 0.12, a: 0.02, q: 0.5 });
    } else if (name === 'hammer') for (let i = 0; i < 3; i++) this.clank(G, to, t + i * 0.2, 0.085);
    else if (name === 'gateUp' || name === 'gateDown') { // Rolltor: Motor, klappernde Lamellen, Anschlag
      const up = name === 'gateUp';
      const len = 1.6;
      SHOTS.tone(G, to, t, { f: up ? 72 : 84, f2: up ? 88 : 66, v: 0.035, len, type: 'sawtooth', a: 0.06, r: 0.12 });
      SHOTS.noise(G, to, t, { f: 520, f2: up ? 760 : 420, v: 0.07, len, a: 0.08, q: 0.8, buf: 'pink' });
      for (let i = 0; i < 17; i++) SHOTS.noise(G, to, t + 0.06 + i * 0.088 + rnd(-0.012, 0.012), { f: rnd(1500, 2300), v: 0.075, len: 0.032, q: 1.4 });
      SHOTS.noise(G, to, t + len, { f: 240, v: up ? 0.2 : 0.34, len: 0.13, type: 'lowpass', buf: 'brown' });
      this.clank(G, to, t + len, up ? 0.012 : 0.022);
    } else if (name === 'clank') this.clank(G, to, t, 0.014);
    else if (name === 'air') SHOTS.noise(G, to, t, { f: 4600, f2: 2600, v: 0.016, len: 0.5, a: 0.02, q: 0.5 });
    else if (name === 'spray') { for (const [d, l] of [[0, 0.55], [0.62, 0.8]]) SHOTS.noise(G, to, t + d, { f: 5600, f2: 4800, v: 0.1, len: l, a: 0.04, q: 0.45 }); }
    else if (name === 'liftUp' || name === 'liftDown') {
      const up = name === 'liftUp';
      SHOTS.tone(G, to, t, { f: up ? 96 : 150, f2: up ? 150 : 88, v: 0.045, len: 0.62, type: 'sawtooth', a: 0.05, r: 0.12 });
      SHOTS.noise(G, to, t, { f: up ? 700 : 2600, f2: up ? 1100 : 900, v: up ? 0.05 : 0.09, len: 0.62, a: 0.04, q: 0.9, buf: 'pink' });
      SHOTS.noise(G, to, t + 0.6, { f: 300, v: 0.26, len: 0.08, type: 'lowpass', buf: 'brown' });
    } else if (name === 'stepOut') SHOTS.noise(G, to, t, { f: rnd(1000, 1400), v: L.STEP * 0.6, len: 0.045, q: 0.9 });
    else if (name === 'message') { SHOTS.tone(G, to, t, { f: 1175, v: 0.045, len: 0.12, r: 0.1 }); SHOTS.tone(G, to, t + 0.12, { f: 1568, v: 0.045, len: 0.25, r: 0.2 }); }
    else if (name === 'award') [523, 659, 784, 1047].forEach((f, i) => SHOTS.tone(G, to, t + i * 0.09, { f, v: 0.05, len: i === 3 ? 0.6 : 0.16, r: i === 3 ? 0.5 : 0.08, type: 'triangle' }));
    else if (name === 'firework') { SHOTS.noise(G, G.far, t, { f: 500, f2: 120, v: 0.5, len: 0.7, type: 'lowpass', buf: 'brown' }); for (let i = 0; i < 6; i++) SHOTS.noise(G, G.far, t + 0.2 + rnd(0, 0.7), { f: rnd(2500, 5000), v: 0.05, len: 0.03, q: 2 }); }
  }

  /** Feuerwerk (festive.js): Pfeifen beim Aufstieg, Knall mit Nachhall, Prasseln. v = Lautstärke nach Entfernung. */
  firework(kind, v = 1) {
    if (!this.ready()) return;
    const G = this.G;
    const t = G.ctx.currentTime + 0.01;
    const p = G.pan(G.far);
    if (p.pan) p.pan.value = rnd(-0.7, 0.7);
    if (kind === 'whistle') { if (Math.random() < 0.6) SHOTS.tone(G, p, t, { f: rnd(900, 1300), f2: rnd(2300, 3200), v: 0.018 * v, len: 0.95, a: 0.1, r: 0.2 }); SHOTS.noise(G, p, t, { f: 1800, f2: 3200, v: 0.05 * v, len: 0.9, a: 0.15 }); }
    else if (kind === 'crackle') for (let i = 0; i < 26; i++) SHOTS.noise(G, p, t + rnd(0, 1.2), { f: rnd(2600, 6000), v: rnd(0.03, 0.09) * v, len: 0.02, q: 2 });
    else { SHOTS.noise(G, p, t, { f: 620, f2: 90, v: 0.75 * v, len: 0.55, type: 'lowpass', buf: 'brown' }); SHOTS.noise(G, p, t, { f: 1500, v: 0.12 * v, len: 0.05, q: 0.7 }); }
    setTimeout(() => p.disconnect(), 5000);
  }

  update(dt) {
    this.t += dt;
    this.steps();
    this.slow -= dt;
    if (this.slow > 0) return;
    this.slow = 0.1;
    const h = this.dayNight.hour;
    const bell = this.chapel && this.crossed(h);
    this.lastHour = h;
    if (!this.ready()) return;
    const G = this.G;
    const now = G.ctx.currentTime;
    const set = (p, v, k = 0.4) => p.setTargetAtTime(v, now, k);
    const P = this.player.position;
    const c = this.camera.position;
    const night = this.dayNight.night ?? 0;
    const W = this.weather;
    const home = !!this.world.rooms.inside?.detached;
    const hall = home && this.world.rooms.inside.hall ? this.world.rooms.inside.name : ''; // Werkstatt-Halle (halls.js)
    const room = home || this.world.interiorAt(P.x, P.z, P.y) > 0;
    this.indoor = room ? 1 : 0;

    // ---- Ort
    const out = townOut(c.x, c.z);
    const up = Math.max(0, c.y - 40);
    const Z = this.zone;
    Z.city = home ? 0.35 : clamp(1 - out / 260) * clamp(1 - up / 260, 0.15);
    Z.ski = clamp((-1450 - c.x) / 250);
    Z.air = clamp(1 - Math.hypot(Math.max(0, AIRFIELD.x0 - c.x, c.x - AIRFIELD.x1), Math.max(0, AIRFIELD.z0 - c.z, c.z - AIRFIELD.z1)) / 300);
    Z.land = (1 - Z.city) * (1 - Z.ski);
    const ground = this.world.groundHeightAt(c.x, c.z);
    Z.high = home ? 0 : clamp((c.y - Math.max(ground, 0)) / 70) * 0.6 + clamp((c.y - 150) / 300) * 0.8;

    // ---- Betten
    const busy = carsAt(h);
    set(G.city.gain, L.CITY * Z.city * (0.35 + 0.65 * busy));
    set(G.hum.gain, L.HUM * Z.city * busy);
    set(G.humSwell.gain, 0.35 * L.HUM * Z.city * busy);
    this.gust = WIND.gust;
    const wind = home ? 0.05 : (0.10 + 0.32 * Z.ski + Z.high + W.wind * 0.8 + W.storm * 0.5) * (0.45 + 0.75 * this.gust);
    set(G.wind.gain, L.WIND * Math.min(1.5, wind), 0.6);
    set(G.windF.frequency, 260 + 420 * this.gust + 260 * Math.min(1, Z.high + W.storm), 0.8);
    set(G.leaf.gain, home ? 0 : L.LEAF * (Z.land + Z.city * 0.35) * (0.2 + this.gust * 0.8 + W.wind));
    set(G.cricket.gain, home ? 0 : L.CRICKET * Z.land * clamp((night - 0.6) * 3) * (1 - W.rain) * clamp(1 - Z.high));
    set(G.rain.gain, L.RAIN * W.rain * (home ? 0.5 : 1));
    this.uferT = (this.uferT ?? 0) - 0.1;
    if (this.uferT <= 0) { this.uferT = 0.8; this.nass = home ? 0 : this.ufer(c); }
    set(G.sea.gain, L.SEA * this.nass * (0.75 + 0.5 * this.gust + W.storm), 0.9);
    // Hafen: 1 auf den Kais, 0 ab gut 150 m
    const hafen = home ? 0 : clamp(1.25 - Math.hypot(Math.max(560 - c.x, 0, c.x - 712), Math.max(300 - c.z, 0, c.z - 506)) / 120) * clamp(1 - (c.y - 40) / 90);
    const nass = this.world.wasser?.unter; set(G.muffle.frequency, nass ? 340 : room ? 620 : 19000, 0.12);
    if (this.audio.dumpf) set(this.audio.dumpf.frequency, nass ? 420 : 20000, 0.1);
    set(G.outdoor.gain, room ? (home ? 0.4 : 0.55) : 1, 0.12);

    // ---- Quellen in der Nähe
    this.nearCar(G, set, room);
    this.nearSpot(G, set);
    this.nearPlane(G, set);

    if (this.musik.length) this.musikanten(G, now, room);

    // ---- einzelne Laute
    const N = this.next;
    const due = (k, lo, hi, on) => { N[k] -= 0.1; if (N[k] > 0) return false; N[k] = rnd(lo, hi); return on; };
    if (due('horn', 5, 26, Z.city > 0.25 && Math.random() < 0.25 + busy)) this.shot('horn', Z.city * rnd(0.2, 0.65));
    if (due('siren', 55, 150, Z.city > 0.2)) this.shot('siren', Z.city * rnd(0.2, 0.42));
    const morning = h > 4.6 && h < 9.5 ? 1 : h < 19 && h > 9 ? 0.35 : 0;
    if (due('bird', 1.2, morning === 1 ? 4.5 : 14, !home && morning > 0 && W.rain < 0.4 && c.y - ground < 60)) this.shot('bird', rnd(0.1, 0.4) * (Z.ski > 0.5 ? 0.5 : 1) * (0.4 + 0.6 * morning), Math.random() < 0.5);
    if (due('gull', 1.6, 8, hafen > 0.05 && h > 4.8 && h < 21.5 && W.rain < 0.5)) this.shot('moewe', rnd(0.1, 0.34) * Math.min(1, hafen), Math.random() < 0.65);
    if (due('lap', 0.7, 2.6, this.nass > 0.35 && !room)) this.shot('platsch', rnd(0.4, 0.9) * this.nass, false);
    if (due('line', 2.5, 9, hafen > 0.6 && !room)) this.shot('leine', rnd(0.05, 0.14) * (0.4 + this.gust), Math.random() < 0.5);
    if (due('ship', 70, 200, hafen > 0.02 || (Z.city > 0.6 && c.x > 420))) this.shot('schiff', 0.28 + 0.4 * Math.min(1, hafen));
    if (due('dog', 25, 80, (Z.land > 0.3 || Z.city > 0.3) && !home)) this.shot('dog', rnd(0.08, 0.22));
    if (due('owl', 14, 45, night > 0.8 && (Z.land > 0.5 || Z.ski > 0.5) && !home)) this.shot('owl', rnd(0.15, 0.35));
    if (bell && !home) this.ring();

    // ---- drinnen
    const name = hall || (home ? 'wohnung' : room ? this.world.rooms.inside?.name || '' : '');
    if (due('gong', 32, 70, name.startsWith('terminal'))) SHOTS.gong(G, G.inside, now + 0.05, 0.028);
    if (due('crackle', 0.25, 1.1, home && !hall)) SHOTS.crackle(G, G.inside, now + 0.05, 0.2 * clamp(1.3 - Math.hypot(P.x - 125.8, P.z - 20.4) / 9, 0.1, 1));
    if (hall) this.workshop(G, now, hall, due);
    if (name.startsWith('diner') || name.startsWith('gipfel') || name.startsWith('huette')) this.music(G, now, name.startsWith('diner'));
  }

  /** Werkstatt-Hallen: Radio (Tankstelle), Beat (Stadt), Druckluft und Klappern (Flugplatz). */
  workshop(G, now, hall, due) {
    if (hall === 'halle-gas') {
      this.music(G, now, true, 0.6);
      if (due('crackle', 0.25, 1.1, true)) SHOTS.crackle(G, G.inside, now + 0.05, 0.07);
    } else if (hall === 'halle-city') {
      // leiser, gedämpfter Beat aus den Boxen
      if (!(this.beatT > now)) this.beatT = now + 0.1;
      while (this.beatT < now + 0.35) {
        const n = (this.beatN = ((this.beatN || 0) + 1) % 32);
        const t = this.beatT;
        if (n % 4 === 0) SHOTS.tone(G, G.inside, t, { f: 92, f2: 44, v: 0.05, len: 0.16, a: 0.004, r: 0.12 });
        if (n % 8 === 4) SHOTS.noise(G, G.inside, t, { f: 1900, v: 0.012, len: 0.09, q: 0.8 });
        if (n % 2 === 0) SHOTS.noise(G, G.inside, t, { f: 7200, v: 0.005, len: 0.03, q: 1.2 });
        if (n % 4 === 2 || n % 16 === 15) SHOTS.tone(G, G.inside, t, { f: NOTE([33, 33, 36, 31][(n / 8) | 0]), v: 0.022, len: 0.17, type: 'triangle', a: 0.01, r: 0.08 });
        if (n % 16 === 1) for (const k of [[57, 60, 64], [53, 57, 60]][n >> 4]) SHOTS.tone(G, G.inside, t, { f: NOTE(k), v: 0.006, len: 1.5, type: 'triangle', a: 0.3, r: 0.8 });
        this.beatT += 0.155;
      }
    } else if (due('crackle', 5, 13, true)) this.event(pick(['clank', 'clank', 'air', 'wrenchFar']));
  }

  /** Uhr hat gerade 12 oder 18 Uhr überschritten. */
  crossed(h) {
    const a = this.lastHour;
    for (const x of [12, 18]) if (a < x && h >= x && h - a < 0.5) return true;
    return false;
  }

  /** Kapelle im Skidorf: Mittags- und Abendläuten, im ganzen Hochtal zu hören. */
  ring() {
    const b = this.chapel;
    const s = this.place(b.x, (b.y ?? 0) + 14, b.z, 1100);
    if (s.near < 0.005) return;
    const G = this.G;
    const p = G.pan(G.far);
    if (p.pan) p.pan.value = s.pan * 0.7;
    const t = G.ctx.currentTime + 0.1;
    for (let i = 0; i < 12; i++) SHOTS.bell(G, p, t + i * 1.35 + (i % 2) * 0.1, 0.085 * s.near, i % 2 ? 392 : 466);
    setTimeout(() => p.disconnect(), 26000);
  }

  nearCar(G, set, room) {
    let best = null;
    let val = 0;
    const own = this.carCtl.car;
    for (const c of this.traffic.cars) {
      if (!c.active || c === own) continue;
      const sp = Math.abs(c.speed || 0);
      const dx = c.x - this.camera.position.x;
      const dz = c.z - this.camera.position.z;
      const d2 = dx * dx + dz * dz;
      if (d2 > 3600) continue;
      const v = (0.25 + Math.min(sp, 16) / 13) * (1 - Math.sqrt(d2) / 60) ** 2;
      if (v > val) { val = v; best = c; }
    }
    const S = G.car;
    const drive = this.carCtl.driving ? 0.45 : 1;
    if (best && !this.world.rooms.inside?.detached) {
      const sp = Math.abs(best.speed || 0);
      const s = this.place(best.x, best.y || 0, best.z, 60);
      set(S.g.gain, L.CAR * val * drive * (0.25 + sp / 14), 0.1);
      set(S.toneG.gain, L.CAR * 0.5 * val * drive, 0.1);
      set(S.f.frequency, 500 + sp * 45, 0.1);
      set(S.tone.frequency, 48 + sp * 5, 0.15);
      if (S.p.pan) set(S.p.pan, s.pan, 0.08);
    } else {
      set(S.g.gain, 0, 0.2);
      set(S.toneG.gain, 0, 0.2);
    }
  }

  nearSpot(G, set) {
    let best = null;
    let val = 0;
    let info = null;
    for (const s of this.spots) {
      if ((s.lift && this.liftsOff) || (s.on && !s.on())) continue;
      const i = this.place(s.x, s.y, s.z, s.r);
      if (i.near * s.v > val) { val = i.near * s.v; best = s; info = i; }
    }
    const S = G.spot;
    if (!best || this.world.rooms.inside?.detached) { set(S.g.gain, 0, 0.3); set(S.am.gain, 0, 0.3); return; }
    set(S.g.gain, L.SPOT * val, 0.3);
    set(S.am.gain, L.SPOT * val * best.am, 0.3);
    set(S.f.frequency, best.f, 0.3);
    set(S.o.frequency, best.hz, 0.3);
    if (S.p.pan) set(S.p.pan, info.pan, 0.2);
  }

  nearPlane(G, set) {
    let best = null;
    let val = 0;
    let info = null;
    for (const s of this.sources) {
      const i = this.place(s.x, s.y, s.z, s.r || 900);
      if (i.near * s.level > val) { val = i.near * s.level; best = s; info = i; }
    }
    const S = G.plane;
    if (!best || this.world.rooms.inside?.detached) { set(S.g.gain, 0, 0.5); set(S.toneG.gain, 0, 0.5); return; }
    const jet = best.kind !== 'prop';
    set(S.g.gain, L.PLANE * val * (jet ? 1 : 0.5), 0.25);
    set(S.f.frequency, jet ? 260 + 900 * info.near : 420, 0.4);
    set(S.toneG.gain, L.PLANE * val * (jet ? 0.12 : 0.5), 0.25);
    set(S.tone.frequency, jet ? 74 : 92, 0.4);
    if (S.p.pan) set(S.p.pan, info.pan, 0.2);
  }

  /** Drehorgel und Klavier: taktweise vorausgeplant, solange der Spieler in Hörweite ist */
  musikanten(G, now, room) {
    const P = this.player.position;
    for (const m of this.musik) {
      if ((m.ende || 0) > now + 0.35) continue;
      const s = this.place(m.x, m.y, m.z, m.r);
      const R = m.raum; const drin = R && room && P.x > R[0] && P.x < R[1] && P.z > R[2] && P.z < R[3]; // im selben Raum
      if (s.near < 0.003 || this.world.rooms.inside?.detached || !m.on()) { m.ende = 0; if (drin && !m.on()) this.music(G, now, false, 0.7); continue; } // spielt gerade niemand: leise Musik vom Band
      const p = G.pan(drin ? G.inside : G.outdoor); if (p.pan) p.pan.value = s.pan;
      const v = m.v * Math.sqrt(s.near); const t = Math.max(now + 0.12, m.ende || 0); let lang;
      m.takt = m.takt ?? ((Math.random() * 16) | 0);
      if (m.art === 'orgel') {
        const b = 0.4; const [bass, akkord, lied] = WALZER[m.takt % 16]; lang = b * 3; const k = 0.03 * v;
        SHOTS.tone(G, p, t, { f: NOTE(bass), v: k * 1.5, len: b * 0.8, type: 'triangle', r: 0.12 });
        for (const j of [1, 2]) for (const n of akkord) SHOTS.tone(G, p, t + j * b, { f: NOTE(n), v: k * 0.55, len: b * 0.42, type: 'triangle', a: 0.015, r: 0.08 });
        let q = 0; for (const [n, d] of lied) { const l = d * b * 0.9; const f = NOTE(n) * rnd(0.998, 1.002); SHOTS.tone(G, p, t + q, { f, v: k * 0.95, len: l, type: 'triangle', a: 0.02, r: 0.07, vib: 5.4 }); SHOTS.tone(G, p, t + q, { f: f * 2.004, v: k * 0.34, len: l, type: 'square', a: 0.02, r: 0.06 }); q += d * b; }
      } else {
        const b = 0.52; const [bass, akkord] = BARMUSIK[m.takt % 8]; lang = b * 4; const k = (drin ? 0.05 : 0.036) * v;
        SHOTS.key(G, p, t, k, NOTE(bass)); for (const n of akkord) SHOTS.key(G, p, t + b * 1.02 + rnd(0, 0.03), k * 0.5, NOTE(n)); SHOTS.key(G, p, t + b * 2, k * 0.7, NOTE(bass + 7)); for (const n of akkord.slice(1)) SHOTS.key(G, p, t + b * 3 + rnd(0, 0.03), k * 0.42, NOTE(n));
        for (let j = 0; j < 8; j++) if (Math.random() < (j % 2 ? 0.34 : 0.62)) SHOTS.key(G, p, t + (j * b) / 2 + (j % 2 ? 0.05 : 0), k * rnd(0.7, 1), NOTE(pick(akkord) + 12 + pick([0, 0, 0, 2, 12])));
      }
      m.takt++; m.ende = t + lang; setTimeout(() => p.disconnect(), (t - now + lang + 2.5) * 1000);
    }
  }

  /** Leise Hintergrundmusik in Lokalen: kleine Akkordfolge mit gezupfter Melodie, jeder Takt neu. */
  music(G, now, swing, k = 1) {
    if (this.barEnd > now + 0.35) return;
    const t = Math.max(now + 0.12, this.barEnd || 0);
    const beat = swing ? 0.46 : 0.62;
    const prog = swing ? [[48, 64, 67, 70], [53, 63, 69, 72], [48, 64, 67, 70], [55, 65, 71, 74]] : [[45, 60, 64, 69], [41, 60, 65, 69], [48, 64, 67, 72], [43, 62, 67, 71]];
    const ch = prog[this.bar++ % 4];
    const v = L.MUSIC * k;
    for (const b of [0, 2]) SHOTS.tone(G, G.inside, t + b * beat, { f: NOTE(ch[0] - (b ? 5 : 0)), v: v * 1.4, len: beat * 1.5, type: 'triangle', r: 0.4 });
    for (const b of swing ? [1, 2.66, 3] : [0.5, 1.5, 2.5, 3.5]) for (const n of ch.slice(1)) SHOTS.tone(G, G.inside, t + b * beat, { f: NOTE(n), v: v * 0.35, len: 0.22, r: 0.18 });
    for (let b = 0; b < 4; b += swing ? 0.66 : 1) if (Math.random() < 0.5) SHOTS.key(G, G.inside, t + b * beat, v * 0.9, NOTE(pick(ch.slice(1)) + 12 + pick([0, 0, 2, -2])));
    this.barEnd = t + beat * 4;
  }

  /** Schritte: je halber Laufzyklus ein leiser Tritt, Klang nach Untergrund. */
  steps() {
    const P = this.player;
    if (this.carCtl.state !== 'foot' || !P.onGround || !P.rig) return;
    if (P.swimming) { // Schwimmzüge plätschern leise
      if (P.strokes === this.stroke || !this.ready()) return;
      this.stroke = P.strokes;
      const { G } = this;
      const t = G.ctx.currentTime + 0.005;
      const v = L.STEP * rnd(0.7, 1);
      SHOTS.noise(G, G.inside, t, { f: rnd(700, 950), f2: rnd(300, 420), v, len: 0.26, a: 0.03, q: 0.7, buf: 'pink' });
      SHOTS.noise(G, G.inside, t + rnd(0.04, 0.1), { f: rnd(1500, 2300), f2: 900, v: v * 0.35, len: 0.14, a: 0.02, q: 1.1 });
      return;
    }
    if (P.ladder) { // Sprosse für Sprosse: kurzes helles Metall und der Tritt
      if (P.rungs === this.rung || !this.ready()) return;
      this.rung = P.rungs;
      const { G } = this;
      const t = G.ctx.currentTime + 0.005;
      const v = L.STEP * rnd(0.7, 1);
      const f = rnd(620, 760);
      for (const [m, w, l] of [[1, 0.3, 0.16], [2.76, 0.16, 0.1], [5.4, 0.07, 0.05]]) SHOTS.tone(G, G.inside, t, { f: f * m, f2: f * m * 0.985, v: v * w, len: l, a: 0.002, r: l * 0.8 });
      SHOTS.noise(G, G.inside, t, { f: rnd(260, 380), v: v * 0.55, len: 0.05, q: 0.9 });
      return;
    }
    const k = Math.floor(P.rig.anim.phase / Math.PI + 0.35);
    if (k === this.step) return;
    this.step = k;
    const v2 = P.velocity.x ** 2 + P.velocity.z ** 2;
    if (v2 < 0.5 || !this.ready()) return;
    const G = this.G;
    const t = G.ctx.currentTime + 0.005;
    const p = P.position;
    const v = L.STEP * clamp(0.5 + Math.sqrt(v2) / 9, 0, 1.25) * rnd(0.8, 1.1);
    const to = G.inside;
    if (this.world.metalAt?.(p)) { // Gitterrost und Stahltreppe: dumpfes Scheppern mit hellem Klirren
      const f = rnd(210, 290);
      for (const [m, w, l] of [[1, 0.5, 0.14], [2.4, 0.26, 0.1], [5.1, 0.12, 0.07], [8.7, 0.05, 0.05]]) SHOTS.tone(G, to, t, { f: f * m, f2: f * m * 0.98, v: v * w, len: l, a: 0.002, r: l * 0.7 });
      SHOTS.noise(G, to, t, { f: rnd(1800, 2600), v: v * 0.45, len: 0.05, q: 0.8 });
    } else if (this.indoor) { SHOTS.noise(G, to, t, { f: rnd(700, 950), v: v * 0.9, len: 0.05, q: 1.2 }); SHOTS.tone(G, to, t, { f: 120, f2: 70, v: v * 0.6, len: 0.06 }); }
    else if ((this.world.snowAt?.(p.x, p.z)?.snow ?? 0) > 0.3) { // Schnee knirscht
      for (let i = 0; i < 4; i++) SHOTS.noise(G, to, t + i * rnd(0.018, 0.03), { f: rnd(1500, 3000), v: v * rnd(0.4, 0.9), len: 0.035, q: 1.3 });
    } else if (inTown(p.x, p.z)) SHOTS.noise(G, to, t, { f: rnd(1000, 1400), v: v * 0.75, len: 0.045, q: 0.9 });
    else SHOTS.noise(G, to, t, { f: rnd(550, 900), v: v * 0.8, len: 0.09, a: 0.015, q: 0.6, buf: 'pink' });
  }
}
