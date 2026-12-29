// Motorsound – komplett synthetisch (Web Audio), keine Sounddateien.
// Nur für das Auto, in dem man sitzt: Leerlauf, Hochdrehen unter Last, Schaltpausen, Zwischengas,
// Begrenzer-Stottern (Launch Control), dazu je nach Umbau Auspuffanlage, Turbo und Pops & Bangs
// (wann es knallt, entscheidet exhaust.js – auch für die Flammen).
// iPhone/iPad geben Ton erst nach einer Berührung frei – deshalb wird der Audio-Kontext
// beim ersten Tippen angelegt und bei jedem weiteren Tippen notfalls wieder aufgeweckt.
// Im Stummmodus schaltet iOS den Ton von Webseiten ab, außer sie melden sich als Wiedergabe an (session()).

const LIMIT_HZ = 14;
// Der ganze Motor klingt etwas tiefer als die rechnerische Zündfrequenz (wirkt größer und satter)
const PITCH = 0.84;
/** Auspuffanlage (tuning.js: Serie / Sport / Rennanlage): Lautstärke, Bass, Offenheit, Übersteuerung, Knallen. */
const SYSTEMS = [
  { loud: 1, bass: 1, open: 1, drive: 1, rasp: 1, pop: 1 },
  { loud: 1.2, bass: 1.35, open: 1.22, drive: 1.3, rasp: 1.3, pop: 1.15 },
  { loud: 1.42, bass: 1.6, open: 1.55, drive: 1.7, rasp: 1.75, pop: 1.3 },
];
const WAKE_CHECK = 900;    // ms nach dem Aufwecken: läuft der Ton wirklich?
const MAX_REBUILDS = 3;    // so oft hintereinander wird ein hängender Tonkanal neu angelegt
const POPS = 5;            // so viele verschiedene kurze Patscher …
const BANGS = 4;           // … und lange, tiefe Knaller werden vorberechnet

/** Weiches Übersteuern (macht aus den Obertönen einen kernigen, „dreckigen“ Klang). */
function softClip(k) {
  const n = 1024;
  const c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    c[i] = Math.tanh(k * x) / Math.tanh(k);
  }
  return c;
}

/**
 * Ein Auspuffknall (Rauschen + tiefer Druckstoß), fertig gerechnet in einen Puffer.
 * big: langer, tiefer Knall mit Nachhall, sonst ein kurzer, dumpfer Patscher.
 */
function popBuffer(ctx, big) {
  const sr = ctx.sampleRate;
  const n = Math.floor(sr * (big ? 0.5 : 0.2));
  const b = ctx.createBuffer(1, n, sr);
  const d = b.getChannelData(0);
  const r = 0.85 + Math.random() * 0.3;
  const lpK = (f) => 1 - Math.exp((-2 * Math.PI * f) / sr);
  const kBody = lpK((big ? 950 : 1250) * r);
  const kTail = lpK(420);
  const f0 = (big ? 58 : 85) * r;
  const f1 = (big ? 170 : 190) * r;
  let ph = 0;
  let l1 = 0;
  let l2 = 0;
  let t1 = 0;
  let t2 = 0;
  let max = 0;
  for (let i = 0; i < n; i++) {
    const t = i / sr;
    const w = Math.random() * 2 - 1;
    ph += (2 * Math.PI * (f0 + f1 * Math.exp(-t / 0.022))) / sr;
    l1 += (w - l1) * kBody;
    l2 += (l1 - l2) * kBody;
    t1 += (w - t1) * kTail;
    t2 += (t1 - t2) * kTail;
    const thump = Math.sin(ph) * Math.exp(-t / (big ? 0.07 : 0.03)) * (big ? 1.1 : 0.8);
    const body = l2 * (big ? 6.5 : 5.5) * Math.exp(-t / (big ? 0.05 : 0.024));
    const crack = w * 0.55 * Math.exp(-t / 0.0045);
    const tail = big ? t2 * 5 * Math.exp(-t / 0.13) * Math.min(1, t / 0.03) : 0;
    const x = Math.tanh(2.2 * (thump + body + crack + tail)) * Math.min(1, t / 0.0006) * Math.min(1, (n - i) / (sr * 0.02));
    d[i] = x;
    max = Math.max(max, Math.abs(x));
  }
  for (let i = 0; i < n; i++) d[i] /= max;
  return b;
}

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.volume = 0.7;
    this.paused = false;
    this.active = false;
    this.spec = null;
    this.opts = { sys: 0, turbo: 0 };
    this.lastBoost = 0;
    this.silentOk = true;  // Ton auch im Stummmodus (Einstellung)
    this.stuck = false;    // Tonkanal hängt (nach App-Wechsel oder Anruf) – beim nächsten Tippen neu anlegen
    this.rebuilds = 0;
    this.unsure = false;
    this.checkT = 0;
    const unlock = (e) => this.unlock(e);
    for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(ev, unlock, { capture: true, passive: true });
    // war die App im Hintergrund, beim nächsten Tippen auf jeden Fall nachsehen
    document.addEventListener('visibilitychange', () => { if (!document.hidden) { this.unsure = true; this.rebuilds = 0; } });
  }

  /** Audio-Kontext anlegen bzw. aufwecken (muss aus einer Berührung heraus passieren). */
  unlock(e) {
    if (!this.wanted || this.paused) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    // (auf dem Touchscreen gibt iOS den Ton erst beim Loslassen frei, nicht schon beim Aufsetzen des Fingers)
    if (this.stuck && this.ctx && !(e?.type === 'pointerdown' && e.pointerType !== 'mouse')) {
      this.stuck = false;
      clearTimeout(this.checkT);
      this.checkT = 0;
      this.rebuilds++;
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    if (!this.ctx) {
      try {
        this.ctx = new AC({ latencyHint: 'interactive' });
        this.build();
        // ältere iOS-Versionen: ein stiller Puffer gibt die Ausgabe frei
        const b = this.ctx.createBuffer(1, 1, 22050);
        const src = this.ctx.createBufferSource();
        src.buffer = b;
        src.connect(this.ctx.destination);
        src.start(0);
      } catch {
        this.ctx = null;
        return;
      }
    }
    if (this.ctx.state !== 'running' || this.unsure) this.wake();
  }

  /**
   * Ton (wieder) anlaufen lassen und kurz danach nachsehen, ob er wirklich läuft: iOS lässt den Tonkanal nach
   * App-Wechseln oder Anrufen manchmal hängen (Zustand „interrupted“, oder „running“ mit stehender Uhr).
   */
  wake() {
    const ctx = this.ctx;
    ctx.resume().catch(() => {});
    if (this.checkT) return;
    const from = ctx.currentTime;
    this.checkT = setTimeout(() => {
      this.checkT = 0;
      if (this.ctx !== ctx || this.paused || !this.wanted || document.hidden) return;
      const ok = ctx.state === 'running' && ctx.currentTime > from;
      this.unsure = false;
      if (ok) this.rebuilds = 0;
      // (ohne Berührung darf der Ton noch gar nicht anlaufen: dann nicht als hängend werten)
      else this.stuck = this.rebuilds < MAX_REBUILDS && (navigator.userActivation?.hasBeenActive ?? true);
    }, WAKE_CHECK);
  }

  /** Einstellung „Ton auch im Stummmodus“. */
  setSilentOk(on) {
    this.silentOk = on;
    this.session();
  }

  /**
   * iPhone/iPad (ab iOS 17): als „Wiedergabe“ angemeldet, ist das Spiel auch im Stummmodus zu hören; Musik aus
   * anderen Apps hält dafür an. Sonst gilt die Voreinstellung (mischt sich dazu, aber stumm im Stummmodus).
   */
  session() {
    const s = navigator.audioSession;
    if (!s) return;
    const type = this.silentOk && this.wanted ? 'playback' : 'auto';
    try { if (s.type !== type) s.type = type; } catch { /* nicht unterstützt */ }
  }

  build() {
    const ctx = this.ctx;
    const gain = (v) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    const osc = (type, f) => {
      const o = ctx.createOscillator();
      if (typeof type !== 'string') o.setPeriodicWave(type);
      else o.type = type;
      o.frequency.value = f;
      o.start();
      return o;
    };
    const filter = (type, f, q) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    };
    // weißes Rauschen (2 s, in Schleife)
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const noise = () => {
      const s = ctx.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      s.start();
      return s;
    };

    this.master = gain(0);
    // Tiefbass bleibt drin (Kopfhörer); nur was unter ~32 Hz liegt, kostet bloß Aussteuerung
    const hp = filter('highpass', 32, 0.7);
    // Begrenzer am Ausgang: auch bei voller Lautstärke und Knallern übersteuert nichts
    const stop = ctx.createDynamicsCompressor();
    stop.threshold.value = -3;
    stop.knee.value = 2;
    stop.ratio.value = 20;
    stop.attack.value = 0.001;
    stop.release.value = 0.09;
    const out = gain(0.82); // (der Verdichter hebt von sich aus an)
    this.master.connect(hp).connect(stop).connect(out).connect(this.dumpf = filter('lowpass', 20000, 0.5)).connect(ctx.destination);
    // Verdichter: macht den Motor dichter und lauter
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -17;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.14;
    const makeup = gain(0.92);
    // ein Knall im Auspuff drückt den Motor kurz weg, so sticht er heraus
    this.duck = gain(1);
    comp.connect(makeup).connect(this.duck).connect(this.master);
    // Motor-Lautstärke (an/aus, Last, Schaltpausen); der Begrenzer moduliert sie zusätzlich
    this.amp = gain(0);
    this.amp.connect(comp);
    // Resonanzen von Auspuff und Karosserie: eine tiefe (Kopfhörer, Boxen) und eine, die auch
    // kleine Lautsprecher noch wiedergeben (Handy/iPad) – dort hört man den Bass über seine Obertöne
    this.body = filter('peaking', 125, 0.8);
    this.body.gain.value = 2;
    const body2 = filter('peaking', 330, 0.8);
    body2.gain.value = 4;
    this.body.connect(body2).connect(this.amp);
    this.lp = filter('lowpass', 800, 0.9);
    this.lp.connect(this.body);
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = softClip(2.6);
    this.shaper.oversample = '2x';
    this.shaper.connect(this.lp);
    const mix = gain(1);
    this.mix = mix;
    mix.connect(this.shaper);

    // Grundton: Zündimpulse als Obertonreihe. Die Schwingung läuft auf einem Viertel der Zündfrequenz –
    // die Zwischentöne darunter machen den Klang tief und grollend (Form je Motor: voice()).
    this.oF = osc('sine', 20);
    this.gF = gain(0.3);
    this.oF.connect(this.gF).connect(mix);
    // zweite, leicht verstimmte Stimme: dicker, lebendiger Klang
    this.oG = osc('sine', 20);
    this.oG.detune.value = -11;
    const gG = gain(0.17);
    this.oG.connect(gG).connect(mix);
    // „Blubbern“ (unruhiger Leerlauf): Lautstärke schwankt im Takt der Kurbelwelle
    this.oS = osc('sine', 8);
    this.gS = gain(0);
    this.oS.connect(this.gS).connect(this.gF.gain);
    // reiner Bass, an der Klangformung vorbei
    this.lpB = filter('lowpass', 120, 0.8);
    this.gB = gain(0);
    this.lpB.connect(this.gB).connect(this.amp);
    this.oB1 = osc('sine', 30);
    this.oB2 = osc('sine', 15);
    const gB2 = gain(0.9);
    this.oB1.connect(this.lpB);
    this.oB2.connect(gB2).connect(this.lpB);
    // Auspuff-Rauschen, pulsierend im Takt der Zündung (rau, kernig unter Last)
    this.bp = filter('bandpass', 600, 0.7);
    this.nAM = gain(0.5);
    noise().connect(this.bp).connect(this.nAM);
    this.oAM = osc('sine', 60);
    const amDepth = gain(0.5);
    this.oAM.connect(amDepth).connect(this.nAM.gain);
    this.gN = gain(0);
    this.nAM.connect(this.gN).connect(mix);

    // Begrenzer: Zündung wird ~14× pro Sekunde abgeschnitten (Lautstärke + Tonhöhe springen)
    this.lfo = osc('square', LIMIT_HZ);
    this.lfoA = gain(0);
    this.lfo.connect(this.lfoA).connect(this.amp.gain);
    this.lfoD = gain(0);
    this.lfo.connect(this.lfoD);
    for (const o of [this.oF, this.oG, this.oS, this.oB1, this.oB2, this.oAM]) this.lfoD.connect(o.detune);

    // Turbo: Pfeifen mit dem Ladedruck, Abblasen beim Gaswegnehmen
    this.oT = osc('sine', 2000);
    this.gT = gain(0);
    this.oT.connect(this.gT).connect(comp);
    this.bovF = filter('bandpass', 2600, 0.8);
    this.gV = gain(0);
    noise().connect(this.bovF).connect(this.gV).connect(comp);

    // Pops & Bangs
    this.pops = Array.from({ length: POPS + BANGS }, (_, i) => popBuffer(ctx, i >= POPS));

    this.voice();
    this.applyVolume();
  }

  applyVolume() {
    if (!this.master) return;
    const v = this.volume;
    this.master.gain.setTargetAtTime(v * v * 1.5, this.ctx.currentTime, 0.05);
  }

  /** Klangfarbe des Motors: Zündimpulse plus halbe und viertel Zündfolge (tief, je nach Motor mehr oder weniger). */
  voice() {
    const e = this.spec;
    if (!this.oF || !e) return;
    const N = 72;
    const re = new Float32Array(N + 1);
    const im = new Float32Array(N + 1);
    // viele Zylinder zünden so schnell, dass ohne die tieferen Anteile nur ein Sirren bliebe
    const deep = Math.min(1, 0.42 + e.sub * 0.6 + Math.max(0, e.cyl - 8) * 0.05);
    for (let n = 1; n <= N; n++) {
      const fall = 1 / (n / 4) ** 0.46;
      const k = n % 4 === 0 ? 1 : n % 2 === 0 ? 0.8 * deep : 0.3 * deep;
      im[n] = Math.min(1, fall) * k * (1 + 0.3 * Math.cos(n * 1.7));
    }
    const wave = this.ctx.createPeriodicWave(re, im);
    this.oF.setPeriodicWave(wave);
    this.oG.setPeriodicWave(wave);
  }

  /** Wird Ton gebraucht? (Motorsound oder Umgebungsgeräusche: ambience.js setzt extra) */
  get wanted() {
    return this.volume > 0 || !!this.extra;
  }

  /** 0..1 */
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    this.applyVolume();
    this.refresh();
  }

  /** Alles stumm: Kontext anhalten (spart Strom), sonst wieder anlaufen lassen. */
  refresh() {
    this.session();
    if (!this.ctx) return;
    if (!this.wanted && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    else if (this.wanted && !this.paused && this.ctx.state !== 'running') this.wake();
  }

  /** Spiel pausiert (Menü, App im Hintergrund): Ton komplett anhalten. */
  setPaused(p) {
    this.paused = p;
    if (!this.ctx) return;
    if (p) this.ctx.suspend().catch(() => {});
    else if (this.wanted) this.wake();
  }

  /** Kurze Töne direkt an den Ausgang (Funkschlüssel, Kasse) – unabhängig vom Motorsound. */
  beep(freqs, len = 0.07, gap = 0.1, type = 'square', level = 0.07) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.volume <= 0 || this.paused) return;
    const t0 = ctx.currentTime + 0.01;
    const v = level * this.volume;
    freqs.forEach((f, i) => {
      const t = t0 + i * gap;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(v, t + 0.008);
      g.gain.setTargetAtTime(0, t + len * 0.7, len * 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + len + 0.15);
    });
  }

  /** Funkschlüssel: einmal piepen = auf, zweimal = zu. */
  chirp(n = 1) {
    this.beep(n === 1 ? [2350] : [2350, 2350], 0.06, 0.13, 'square', 0.045);
  }

  /** Kasse: Kauf oder Verkauf. */
  chime() {
    this.beep([1046, 1568], 0.16, 0.09, 'sine', 0.12);
  }

  /**
   * Motor des Autos, in dem man gerade sitzt (spec = cars.js motor).
   * opts: sys = Auspuffanlage (0..2), turbo = Turbo-Upgrade (0 = keiner, tuning.js).
   */
  start(spec, opts = {}) {
    this.spec = spec;
    this.active = !!spec;
    this.opts = { sys: opts.sys || 0, turbo: opts.turbo || 0 };
    this.lastBoost = 0;
    if (this.ctx) this.voice();
  }

  /** Aussteigen / Tod: Motor aus. */
  stop() {
    this.active = false;
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.amp.gain.setTargetAtTime(0, t, 0.09);
    this.lfoA.gain.setTargetAtTime(0, t, 0.02);
    this.lfoD.gain.setTargetAtTime(0, t, 0.02);
    this.gN.gain.setTargetAtTime(0, t, 0.09);
    this.gT.gain.setTargetAtTime(0, t, 0.05);
  }

  /** Einmal pro Frame mit dem Zustand aus EngineSim. @param boost Ladedruck 0..1 */
  update(dt, eng, boost = 0) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.active || !this.spec) return;
    const e = this.spec;
    const S = SYSTEMS[this.opts.sys] || SYSTEMS[0];
    const t = ctx.currentTime;
    const rpm = Math.max(0, eng.rpm);
    const rpmN = Math.min(1.05, rpm / e.red);
    const load = eng.load;
    // Begrenzer: Grundfrequenz bleibt auf dem Mittelwert, die LFO-Modulation macht das Stottern
    const F = Math.max(6, (((rpm / 60) * e.cyl) / 2) * PITCH);
    const tc = 0.022;
    this.oF.frequency.setTargetAtTime(F / 4, t, tc);
    this.oG.frequency.setTargetAtTime(F / 4, t, tc);
    this.oS.frequency.setTargetAtTime(Math.max(3, rpm / 120), t, tc);
    this.oB1.frequency.setTargetAtTime(F / 2, t, tc);
    this.oB2.frequency.setTargetAtTime(F / 4, t, tc);
    this.oAM.frequency.setTargetAtTime(F / 2, t, tc);
    this.bp.frequency.setTargetAtTime(Math.min(3200, 170 + F * 1.7), t, 0.04);
    // heller und lauter unter Last und bei hoher Drehzahl
    const fc = Math.min(9000, (560 + F * (3 + 6.5 * load)) * e.bright * S.open);
    this.lp.frequency.setTargetAtTime(fc, t, 0.04);
    this.mix.gain.setTargetAtTime(S.drive * (0.8 + 0.5 * load), t, 0.04);
    this.gS.gain.setTargetAtTime(0.3 * Math.min(1, e.sub * 1.7) * Math.max(0, 1 - 2.2 * rpmN), t, 0.05);
    this.gN.gain.setTargetAtTime(S.rasp * e.rasp * (0.07 + 0.55 * load * (0.3 + rpmN)), t, 0.05);
    this.gB.gain.setTargetAtTime(S.bass * (0.11 + 0.11 * load), t, 0.05);
    let a = rpm < 50 ? 0 : (0.38 + 0.24 * rpmN + 0.5 * load) * (1 - 0.7 * eng.cut) * S.loud;
    if (eng.stutter && Math.random() < 0.35) a *= 0.15;
    // Motor springt an / geht aus: weich ein- und ausblenden
    a *= Math.min(1, rpm / (e.idle * 0.6));
    const lim = eng.limiter ? 1 : 0;
    this.amp.gain.setTargetAtTime(a * (1 - 0.45 * lim), t, eng.cut > 0.5 ? 0.012 : 0.03);
    this.lfoA.gain.setTargetAtTime(a * 0.45 * lim, t, 0.015);
    this.lfoD.gain.setTargetAtTime(-90 * lim, t, 0.015);
    this.turbo(t, eng, boost);
  }

  /** Turbo (Upgrade): pfeift mit dem Ladedruck, bläst beim Gaswegnehmen und beim Schalten ab. */
  turbo(t, eng, boost) {
    const k = this.opts.turbo ? 0.45 + this.opts.turbo * 2 : 0; // Stufe 1..3 → 0,65 .. 1
    const b = k ? boost : 0;
    this.oT.frequency.setTargetAtTime(1250 + 3000 * b * (0.7 + 0.3 * eng.frac), t, 0.06);
    this.gT.gain.setTargetAtTime(eng.gas > 0.3 ? 0.16 * k * b * b : 0, t, 0.05);
    if (k && eng.gas < 0.1 && this.lastGas > 0.5 && boost > 0.35) this.blowOff(t, k * boost, this.opts.turbo > 0.2);
    else if (k && eng.shifted > 0 && eng.gas > 0.5 && boost > 0.5) this.blowOff(t, k * boost * 0.4, false);
    this.lastGas = eng.gas;
  }

  /** „Pschhh“ – beim größten Turbo mit Flattern („stu-tu-tu“). */
  blowOff(t, k, flutter) {
    const g = this.gV.gain;
    const f = this.bovF.frequency;
    const len = 0.16 + 0.3 * k;
    g.cancelScheduledValues(t);
    f.cancelScheduledValues(t);
    f.setValueAtTime(3600, t);
    f.exponentialRampToValueAtTime(1100, t + len);
    g.setValueAtTime(0.0001, t);
    if (flutter) {
      const n = 6;
      for (let i = 0; i < n; i++) {
        const u = t + 0.004 + i * (0.042 + i * 0.006);
        g.setValueAtTime(1.1 * k * (1 - i / (n + 1)), u);
        g.exponentialRampToValueAtTime(0.1 * k, u + 0.03);
      }
      g.setTargetAtTime(0, t + 0.42, 0.03);
    } else {
      g.linearRampToValueAtTime(0.95 * k, t + 0.012);
      g.setTargetAtTime(0, t + 0.05, len * 0.33);
    }
  }

  /** Ein Knall im Auspuff. strength 0..1,3: leise Patscher bis tiefer, langer Knall. */
  pop(strength) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || this.volume <= 0 || this.paused || !this.pops) return;
    const S = SYSTEMS[this.opts.sys] || SYSTEMS[0];
    const big = strength > 0.62;
    const src = ctx.createBufferSource();
    src.buffer = this.pops[big ? POPS + Math.floor(Math.random() * BANGS) : Math.floor(Math.random() * POPS)];
    src.playbackRate.value = (1.12 - 0.12 * this.opts.sys) * (0.9 + Math.random() * 0.25) * (big ? 1 : 1.05);
    const g = ctx.createGain();
    const k = Math.min(1.35, strength * S.pop);
    g.gain.value = k * 1.05;
    src.connect(g).connect(this.master);
    src.start();
    const t = ctx.currentTime;
    this.duck.gain.setTargetAtTime(1 - 0.5 * Math.min(1, k), t, 0.004);
    this.duck.gain.setTargetAtTime(1, t + (big ? 0.07 : 0.03), 0.05);
  }
}
