// Geräusche der Lifte – komplett synthetisch, hängt am Klanggraph von ambience.js.
//
//  - Antrieb an jedem Umlenkrad, unten und oben: tiefes Motorbrummen, Getriebe, das Rad selbst und die Reifenförderer
//  - Fahrt: das leise Surren des Seils in der Kabine, am Sessel und am Bügel; auf der Strecke lauter als in der Station
//  - Rollen: ein Klacken für jede einzelne Rolle einer Stütze, über die die Klemme läuft – beim Mitfahren und unter der Stütze
//  - Klemme, die sich beim Verlassen der Station ans Seil hängt; Türen, Bügel, Hinsetzen; leises Laufen der Rolltreppen
//
// Alle Tonhöhen folgen dem Tempo des Seils (L.mul, L.run). Die Klacks sind vorberechnete kurze Puffer: je Rolle nur zwei Knoten.

import { SHOTS } from './ambience.js';
import { baender } from './rolltreppe.js';

const klemm = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);

const PEGEL = { MOTOR: 0.15, SURREN: 0.05, KLACK: 0.21, FERN: 0.2, TREPPE: 0.05 };
const WEIT = 70;    // so weit hört man einen Antrieb (m)
const NAHE = 55;    // so weit die Rollen einer Stütze
const VOR = 0.04;   // Klacks werden so viel vorausgeplant (s)
const ENG = 0.035;  // dichter folgen zwei Klacks nie aufeinander (schnelle Stufen)

// Rollen einer Stütze: Abstand und Anzahl (siehe gondel.js, stuetzen in lifts.js)
const ROLLEN = { gondola: { p: 0.5, n: 8 }, chair: { p: 0.42, n: 6 }, tbar: { p: 0.4, n: 4 } };
// Grundton des Surrens, Dumpfheit und Lautstärke beim Mitfahren
const FAHRT = { gondola: { f: 172, tp: 900, v: 1 }, chair: { f: 214, tp: 1500, v: 0.85 }, tbar: { f: 246, tp: 1900, v: 0.5 } };
// Klackarten: [Hz, Stärke, Abklingen s] …, Rauschanteil [Stärke, Abklingen, Glättung]
const KLACK = {
  gondola: { t: [[92, 0.9, 0.05], [183, 0.8, 0.042], [356, 0.6, 0.03], [655, 0.34, 0.02], [1240, 0.1, 0.012]], r: [0.5, 0.006, 0.25] },
  chair: { t: [[148, 0.6, 0.045], [318, 0.7, 0.04], [690, 0.5, 0.03], [1480, 0.26, 0.018], [2750, 0.1, 0.01]], r: [0.6, 0.005, 0.5] },
  tbar: { t: [[240, 0.5, 0.03], [620, 0.55, 0.026], [1390, 0.3, 0.018], [2900, 0.1, 0.01]], r: [0.5, 0.004, 0.6] },
  klemme: { t: [[74, 1, 0.09], [156, 0.9, 0.075], [402, 0.5, 0.055], [910, 0.3, 0.04], [2060, 0.12, 0.025]], r: [0.8, 0.01, 0.4], zwei: 0.07 },
};

/** Kurzer Metallschlag als fertiger Puffer */
function schlag(ctx, { t, r, zwei }, seed) {
  const sr = ctx.sampleRate;
  const N = Math.floor(sr * 0.32);
  const b = ctx.createBuffer(1, N, sr);
  const d = b.getChannelData(0);
  const leg = (t0, k) => {
    let g = 0;
    const i0 = Math.floor(t0 * sr);
    for (let i = i0; i < N; i++) {
      const s = (i - i0) / sr;
      let y = 0;
      t.forEach(([f, a, z], j) => { y += a * Math.sin(2 * Math.PI * f * (1 + 0.03 * Math.sin(seed * 7 + j * 2.3)) * s) * Math.exp(-s / z); });
      g += (Math.random() * 2 - 1 - g) * r[2];
      y += g * r[0] * 2 * Math.exp(-s / r[1]);
      d[i] += y * k * Math.min(1, s / 0.0012);
    }
  };
  leg(0, 1);
  if (zwei) leg(zwei, 0.7);
  let max = 0;
  for (let i = 0; i < N; i++) max = Math.max(max, Math.abs(d[i]));
  const aus = Math.floor(sr * 0.05);
  for (let i = 0; i < N; i++) d[i] *= (0.9 / max) * Math.min(1, (N - i) / aus);
  return b;
}

/** Laufende Stimmen; eigene Funktion, damit sie sich im Test offline rechnen lassen. */
export function baueStimmen(G) {
  const { ctx } = G;
  const ton = (type, f, v, to) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(G.gain(v, to)); o.start(); return { p: o.frequency, f }; };
  const zittern = (hz, tiefe, param) => ton('sine', hz, tiefe, param);

  const motor = () => {
    const S = { pan: G.pan(G.outdoor) };
    S.g = G.gain(0, S.pan);
    S.toene = [
      ton('triangle', 98, 0.26, S.g),                                   // Netzbrummen des Elektromotors
      ton('sawtooth', 196, 0.24, G.filter('lowpass', 1100, 0.6, S.g)),
      ton('sine', 294, 0.22, S.g),
      ton('triangle', 587, 0.13, S.g),                                  // Getriebe
    ];
    zittern(5.3, 5, S.toene[3].p);
    // Rad und Lager: rumpelt im Takt der Umdrehung
    const rad = G.gain(0.6, S.g);
    G.loop(G.pink, G.filter('bandpass', 260, 0.7, rad), 0.9);
    S.takt = zittern(1.35, 0.16, rad.gain);
    // Reifenförderer: gleichmäßiges Schnurren
    const reifen = G.gain(0.3, S.g);
    G.loop(G.pink, G.filter('bandpass', 1050, 0.8, reifen), 1.2);
    S.lauf = zittern(8.5, 0.07, reifen.gain);
    return S;
  };

  const fahrt = () => {
    const S = { g: G.gain(0, G.inside) };
    const welle = G.gain(0.88, S.g); // das Surren schwillt langsam an und ab
    zittern(0.23, 0.12, welle.gain);
    S.tp = G.filter('lowpass', 900, 0.5, welle);
    S.toene = [ton('sine', 1, 0.36, S.tp), ton('sine', 1.009, 0.09, S.tp), ton('triangle', 2.004, 0.48, S.tp), ton('sine', 2.011, 0.13, S.tp), ton('sine', 3.01, 0.26, S.tp), ton('sine', 4.02, 0.12, S.tp)];
    S.rausch = G.filter('bandpass', 480, 1.6, G.gain(1.3, S.tp));
    G.loop(G.pink, S.rausch, 0.95);
    return S;
  };

  const treppe = () => {
    const S = { pan: G.pan(G.outdoor) };
    S.g = G.gain(0, S.pan);
    ton('triangle', 118, 0.3, S.g);
    ton('sine', 236, 0.2, S.g);
    const n = G.gain(0.5, S.g);
    G.loop(G.pink, G.filter('bandpass', 420, 0.9, n), 0.9);
    zittern(2.34, 0.16, n.gain); // jede Stufe schiebt sich unter die Kammplatte
    return S;
  };

  const klacks = Object.fromEntries(Object.entries(KLACK).map(([k, a]) => [k, [0, 1, 2].map((i) => schlag(ctx, a, i))]));
  return { motoren: [motor(), motor()], fahrt: fahrt(), treppe: treppe(), klacks };
}

export class LiftKlang {
  constructor({ ambience, world, rider }) {
    this.A = ambience;
    this.world = world;
    this.rider = rider;
    this.lines = world.ski?.liftSys?.lines || [];
    this.slow = 0;
    this.V = null;
    this.enden = [];
    this.data = this.lines.map((L) => this.strecke(L));
    for (const L of this.lines) {
      const { lift } = L;
      this.enden.push({ L, x: lift.ax, y: lift.hA, z: lift.az, v: L.T.detach ? 1 : 0.7 }, { L, x: lift.bx, y: lift.hB, z: lift.bz, v: L.T.detach ? 1 : 0.7 });
    }
    rider.sound = (name) => this.event(name);
    if (rider.steiger) rider.steiger.sound = rider.sound;
  }

  /** Lage jeder Rolle auf dem Umlauf des Seils (m), sortiert; dazu die Stützen */
  strecke(L) {
    const { lift, loop, cum } = L;
    const sAt = loop.map(([x, , z]) => (x - lift.ax) * lift.ux + (z - lift.az) * lift.uz);
    const seite = loop.map(([x, , z]) => Math.sign((x - lift.ax) * lift.rx + (z - lift.az) * lift.rz));
    const finde = (s, rechts) => {
      for (let k = 1; k < loop.length; k++) {
        if (seite[k] !== rechts || seite[k - 1] !== rechts) continue;
        const a = sAt[k - 1];
        const b = sAt[k];
        if ((s - a) * (s - b) <= 0 && a !== b) return cum[k - 1] + ((s - a) / (b - a)) * (cum[k] - cum[k - 1]);
      }
      return null;
    };
    const R = ROLLEN[L.key];
    const punkte = [];
    const masten = lift.towers.map((t) => {
      const M = { x: lift.ax + lift.ux * t.s, y: t.h, z: lift.az + lift.uz * t.s, seiten: [] };
      for (const rechts of [1, -1]) {
        const d = finde(t.s, rechts);
        if (d === null) continue;
        const S = { x: M.x + lift.rx * L.g2 * rechts, z: M.z + lift.rz * L.g2 * rechts, d: [] };
        for (let k = 0; k < R.n; k++) {
          const q = d + (k - (R.n - 1) / 2) * R.p;
          S.d.push(q);
          punkte.push({ d: q, v: k === 0 ? 1 : k === R.n - 1 ? 0.85 : 0.62 + 0.12 * (k % 2), art: L.key });
        }
        M.seiten.push(S);
      }
      return M;
    });
    // beim Verlassen der Station greift die Klemme ins Seil, bei der Einfahrt lässt sie es los
    if (L.T.detach) {
      const s0 = L.T.station - 1.5;
      for (const [s, r, v] of [[s0, 1, 1], [lift.len - s0, 1, 0.8], [lift.len - s0, -1, 1], [s0, -1, 0.8]]) { const d = finde(s, r); if (d !== null) punkte.push({ d, v, art: 'klemme' }); }
    }
    punkte.sort((a, b) => a.d - b.d);
    return { L, punkte, masten, alt: null, nah: null, eigen: NaN, tempo: 0, letzte: 0, fern: 0 };
  }

  klack(to, t, art, v, pan = 0) {
    const { G } = this.A;
    const { ctx } = G;
    const s = ctx.createBufferSource();
    const P = this.V.klacks[art];
    s.buffer = P[(Math.random() * P.length) | 0];
    s.playbackRate.value = rnd(0.95, 1.05);
    const g = G.gain(v, null);
    s.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p).connect(to); } else g.connect(to);
    s.start(Math.max(ctx.currentTime, t));
    this.zahl = (this.zahl || 0) + 1;
  }

  event(name) {
    if (!this.bereit()) return;
    const { G } = this.A;
    const to = G.inside;
    const t = G.ctx.currentTime + 0.02;
    const n = (dt, o) => SHOTS.noise(G, to, t + dt, o);
    if (name === 'liftSitz') { // Polster und Rahmen geben nach
      n(0, { f: 210, v: 0.17, len: 0.13, a: 0.012, type: 'lowpass', buf: 'pink' });
      n(0.03, { f: 1300, v: 0.03, len: 0.16, a: 0.04, q: 0.6 });
      this.klack(to, t + 0.05, 'gondola', 0.03);
    } else if (name === 'liftBuegelZu') { this.klack(to, t, 'chair', 0.13); this.klack(to, t + 0.055, 'gondola', 0.1); }
    else if (name === 'liftBuegelAuf') { this.klack(to, t, 'tbar', 0.09); SHOTS.tone(G, to, t + 0.04, { f: 520, f2: 760, v: 0.008, len: 0.3, a: 0.08, vib: 9 }); }
    else if (name === 'liftTuerZu') { n(0, { f: 900, f2: 520, v: 0.05, len: 0.85, a: 0.12, q: 0.8, buf: 'pink' }); this.klack(to, t + 0.8, 'gondola', 0.15); n(0.8, { f: 190, v: 0.14, len: 0.12, type: 'lowpass', buf: 'pink' }); }
    else if (name === 'liftTuerAuf') { this.klack(to, t, 'tbar', 0.07); n(0.04, { f: 520, f2: 980, v: 0.05, len: 0.8, a: 0.1, q: 0.8, buf: 'pink' }); }
  }

  bereit() {
    if (!this.A.ready()) return false;
    if (this.V?.G !== this.A.G) { this.V = baueStimmen(this.A.G); this.V.G = this.A.G; }
    return true;
  }

  update(dt) {
    if (!this.lines.length) return;
    const c = this.A.camera.position;
    const R = this.rider.ride;
    // Skigebiet weit weg: gar nichts tun
    if (!R && !this.V && !this.lines.some((L) => Math.hypot(L.cx - c.x, L.cz - c.z) < L.rad + 250)) return;
    if (!this.bereit()) { for (const D of this.data) { D.alt = null; D.eigen = NaN; } return; }
    const still = !!this.world.rooms.inside?.detached;
    if (!still) for (const D of this.data) this.rollen(D, dt, R, c);
    this.slow -= dt;
    if (this.slow > 0) return;
    this.slow = 0.1;
    this.laufend(still, R, c);
  }

  /** Klacken: wessen Klemme ist seit dem letzten Bild über eine Rolle gelaufen? */
  rollen(D, dt, R, c) {
    const { L } = D;
    const { G } = this.A;
    const now = G.ctx.currentTime;
    const ganz = L.total;
    // eigenes Fahrzeug
    const eigen = R && R.L === L ? R.i : -1;
    if (eigen >= 0 && (R.phase === 'ride' || R.phase === 'board' || R.phase === 'exit')) {
      const d = L.d[eigen];
      let weg = d - D.eigen;
      if (weg < -ganz / 2) weg += ganz;
      if (weg > 0 && weg < 7 && dt > 0) {
        const v = weg / dt;
        D.tempo += (v - D.tempo) * Math.min(1, dt * 4);
        const leiser = (0.55 + 0.45 * klemm(v / (L.T.speed * 2))) * (L.mul || 1) ** -0.25;
        const ein = R.phase === 'ride' ? 1 : 0.6;
        for (const p of D.punkte) {
          let vor = d - p.d;
          if (vor < 0) vor += ganz;
          if (vor >= weg) continue;
          const t = now + VOR - vor / v;
          if (t < D.letzte + ENG) continue;
          D.letzte = t;
          this.klack(G.inside, t, p.art, PEGEL.KLACK * p.v * leiser * ein * (p.art === 'tbar' ? 0.55 : 1) * rnd(0.88, 1.08));
        }
      }
      D.eigen = d;
    } else { D.eigen = NaN; D.tempo = 0; }

    // die anderen Fahrzeuge an der nächsten Stütze
    D.such = (D.such || 0) - dt;
    if (D.such <= 0) {
      D.such = 0.4;
      let best = NAHE;
      D.nah = null;
      for (const M of D.masten) { const w = Math.hypot(M.x - c.x, M.y - c.y, M.z - c.z); if (w < best) { best = w; D.nah = M; } }
      if (!D.nah) D.alt = null;
    }
    if (!D.nah || dt <= 0) return;
    if (!D.alt) { D.alt = Float64Array.from(L.d); return; }
    const ort = D.nah.seiten.map((S) => this.A.place(S.x, D.nah.y, S.z, NAHE));
    for (let i = 0; i < L.n; i++) {
      const d = L.d[i];
      const weg = d - D.alt[i];
      D.alt[i] = d;
      if (i === eigen || weg <= 0 || weg > 7) continue;
      D.nah.seiten.forEach((S, k) => {
        const n = S.d.length;
        if (d < S.d[0] || D.alt[i] - weg > S.d[n - 1]) return;
        for (let j = 0; j < n; j++) {
          const vor = d - S.d[j];
          if (vor < 0 || vor >= weg) continue;
          const t = now + VOR - (vor / weg) * dt;
          if (t < D.fern + ENG) continue;
          D.fern = t;
          // beim Mitfahren gehen die anderen im eigenen Fahrgeräusch fast unter
          this.klack(G.outdoor, t, L.key === 'gondola' ? 'chair' : L.key, PEGEL.FERN * ort[k].near * (j === 0 ? 1 : 0.7) * (eigen >= 0 ? 0.4 : 1) * rnd(0.85, 1.1), ort[k].pan);
        }
      });
    }
  }

  /** Dauertöne, zehnmal je Sekunde */
  laufend(still, R, c) {
    const { A, V } = this;
    const now = A.G.ctx.currentTime;
    const set = (p, v, k = 0.25) => p.setTargetAtTime(v, now, k);
    const hoch = (L) => Math.min(1.6, (L.mul || 1) ** 0.32) * (0.3 + 0.7 * (L.run ?? 1));

    // Antriebe: die beiden lautesten Enden bekommen je eine Stimme
    const liste = [];
    for (const E of this.enden) {
      if (Math.abs(E.x - c.x) > WEIT || Math.abs(E.z - c.z) > WEIT) continue;
      const ort = A.place(E.x, E.y, E.z, WEIT);
      const v = ort.near * E.v * Math.min(1, (E.L.run ?? 1) * 1.6);
      if (v > 0.001) liste.push({ E, ort, v });
    }
    liste.sort((a, b) => b.v - a.v);
    liste.length = Math.min(liste.length, 2);
    for (const S of V.motoren) {
      const m = liste.find((l) => l.E === S.E);
      if (!m) { // ausklingen lassen, erst dann darf die Stimme weiterziehen
        set(S.g.gain, 0, 0.12);
        S.frei = (S.frei ?? 9) + 1;
        if (S.frei > 5) S.E = null;
      }
    }
    for (const m of still ? [] : liste) {
      const S = V.motoren.find((s) => s.E === m.E) || V.motoren.find((s) => !s.E);
      if (!S) continue;
      S.E = m.E;
      S.frei = 0;
      const p = hoch(m.E.L);
      set(S.g.gain, PEGEL.MOTOR * m.v * (1 + 0.12 * (p - 1)), 0.2);
      for (const t of S.toene) set(t.p, t.f * p);
      set(S.takt.p, S.takt.f * p * p);
      set(S.lauf.p, S.lauf.f * p);
      if (S.pan.pan) set(S.pan.pan, m.ort.pan, 0.15);
    }
    if (still) for (const S of V.motoren) set(S.g.gain, 0, 0.12);

    // Surren bei der eigenen Fahrt
    const F = V.fahrt;
    const D = R && this.data.find((d) => d.L === R.L);
    if (D && !still && R.phase !== 'wait') {
      const { L } = D;
      const K = FAHRT[L.key];
      const p = hoch(L);
      const schnell = klemm(D.tempo / (L.T.speed * 2 * (L.mul || 1)));
      const v = PEGEL.SURREN * K.v * (0.22 + 0.78 * schnell) * (R.phase === 'ride' ? 1 : 0.35) * (1 + 0.15 * (p - 1));
      set(F.g.gain, v, 0.5);
      set(F.tp.frequency, K.tp * (0.75 + 0.25 * p), 0.4);
      const f = K.f * (0.72 + 0.28 * schnell) * p;
      for (const t of F.toene) set(t.p, t.f * f, 0.35);
      set(F.rausch.frequency, f * 2.4, 0.35);
    } else set(F.g.gain, 0, 0.25);

    // Rolltreppen
    let best = 0;
    let ort = null;
    for (const b of still ? [] : baender()) { const o = A.place(b.mitte.x, b.mitte.y, b.mitte.z, 24); if (o.near > best) { best = o.near; ort = o; } }
    set(V.treppe.g.gain, PEGEL.TREPPE * best, 0.25);
    if (ort && V.treppe.pan.pan) set(V.treppe.pan.pan, ort.pan, 0.2);
  }
}
