// Motorsound – komplett synthetisch (Web Audio), keine Sounddateien.
// Nur für das Auto, in dem man sitzt: Leerlauf, Hochdrehen unter Last, Schaltpausen,
// Begrenzer-Stottern (Launch Control), Patschen beim Gaswegnehmen.
// iPhone/iPad geben Ton erst nach einer Berührung frei – deshalb wird der Audio-Kontext
// beim ersten Tippen angelegt und bei jedem weiteren Tippen notfalls wieder aufgeweckt.

const LIMIT_HZ = 14;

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

export class EngineAudio {
  constructor() {
    this.ctx = null;
    this.volume = 0.7;
    this.paused = false;
    this.active = false;
    this.spec = null;
    this.crackle = 0;
    this.lastLoad = 0;
    this.lastRpm = 0;
    const unlock = () => this.unlock();
    for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) window.addEventListener(ev, unlock, { capture: true, passive: true });
  }

  /** Audio-Kontext anlegen bzw. aufwecken (muss aus einer Berührung heraus passieren). */
  unlock() {
    if (!this.wanted || this.paused) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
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
    if (this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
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
    // Tiefbass unter ~45 Hz hört man auf Handy/Tablet ohnehin nicht – kostet nur Aussteuerung
    const hp = filter('highpass', 45, 0.7);
    this.master.connect(hp).connect(ctx.destination);
    // Motor-Lautstärke (an/aus, Last, Schaltpausen); der Begrenzer moduliert sie zusätzlich
    this.amp = gain(0);
    this.amp.connect(this.master);
    // Resonanz von Auspuff/Karosserie (so hoch, dass auch kleine Lautsprecher sie wiedergeben)
    this.body = filter('peaking', 190, 1.0);
    this.body.gain.value = 4;
    this.body.connect(this.amp);
    this.lp = filter('lowpass', 800, 1.1);
    this.lp.connect(this.body);
    this.shaper = ctx.createWaveShaper();
    this.shaper.curve = softClip(2.4);
    this.shaper.oversample = '2x';
    this.shaper.connect(this.lp);
    const mix = gain(1);
    mix.connect(this.shaper);

    // Grundton: Zündimpulse als Obertonreihe (wie ein Pulszug), Frequenz = Zündfrequenz
    const N = 28;
    const re = new Float32Array(N + 1);
    const im = new Float32Array(N + 1);
    // (flache Obertonreihe, schwacher Grundton: kleine Lautsprecher geben vor allem die Obertöne wieder)
    for (let n = 1; n <= N; n++) im[n] = (1 / n ** 0.55) * (1 + 0.35 * Math.cos(n * 1.7)) * (n === 1 ? 0.55 : 1);
    const pulse = ctx.createPeriodicWave(re, im);
    this.oF = osc(pulse, 60);
    this.gF = gain(0.4);
    this.oF.connect(this.gF).connect(mix);
    // „Blubbern“ (ungleichmäßige Zündung): der Grundton schwankt im Takt der halben Zündfrequenz
    this.oS = osc('sine', 30);
    this.gS = gain(0);
    this.oS.connect(this.gS).connect(this.gF.gain);
    // Auspuff-Rauschen, pulsierend im Takt der Zündung (rau, kernig unter Last)
    this.bp = filter('bandpass', 900, 0.9);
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
    this.lfoD.connect(this.oF.detune);
    this.lfoD.connect(this.oS.detune);
    this.lfoD.connect(this.oAM.detune);

    // Patschen/Knallen im Auspuff (kurze Rauschstöße, an der Klangformung vorbei)
    this.popF = filter('bandpass', 1200, 0.8);
    this.gPop = gain(0);
    noise().connect(this.popF).connect(this.gPop).connect(this.master);

    this.applyVolume();
  }

  applyVolume() {
    if (!this.master) return;
    const v = this.volume;
    this.master.gain.setTargetAtTime(v * v * 1.5, this.ctx.currentTime, 0.05);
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
    if (!this.ctx) return;
    if (!this.wanted && this.ctx.state === 'running') this.ctx.suspend().catch(() => {});
    else if (this.wanted && !this.paused && this.ctx.state !== 'running') this.ctx.resume().catch(() => {});
  }

  /** Spiel pausiert (Menü, App im Hintergrund): Ton komplett anhalten. */
  setPaused(p) {
    this.paused = p;
    if (!this.ctx) return;
    if (p) this.ctx.suspend().catch(() => {});
    else if (this.wanted) this.ctx.resume().catch(() => {});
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

  /** Motor des Autos, in dem man gerade sitzt (spec = cars.js motor). */
  start(spec) {
    this.spec = spec;
    this.active = !!spec;
    this.crackle = 0;
    this.lastRpm = 0;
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
  }

  /** Einmal pro Frame mit dem Zustand aus EngineSim. */
  update(dt, eng) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running' || !this.active || !this.spec) return;
    const e = this.spec;
    const t = ctx.currentTime;
    const rpm = Math.max(0, eng.rpm);
    const rpmN = Math.min(1.05, rpm / e.red);
    const load = eng.load;
    // Begrenzer: Grundfrequenz bleibt auf dem Mittelwert, die LFO-Modulation macht das Stottern
    const F = Math.max(6, ((rpm / 60) * e.cyl) / 2);
    const tc = 0.022;
    this.oF.frequency.setTargetAtTime(F, t, tc);
    this.oS.frequency.setTargetAtTime(F / 2, t, tc);
    this.oAM.frequency.setTargetAtTime(F, t, tc);
    this.bp.frequency.setTargetAtTime(Math.min(6000, 260 + F * 2.6), t, 0.04);
    // heller und lauter unter Last und bei hoher Drehzahl
    // (genug Obertöne auch im Leerlauf: der Grundton liegt dort unter dem, was Handy-Lautsprecher schaffen)
    const fc = Math.min(12000, (420 + F * (3 + 5 * load)) * e.bright);
    this.lp.frequency.setTargetAtTime(fc, t, 0.04);
    this.gS.gain.setTargetAtTime(0.45 * Math.min(0.9, e.sub * 1.4) * (1.1 - 0.6 * rpmN), t, 0.05);
    this.gN.gain.setTargetAtTime(e.rasp * (0.05 + 0.5 * load * (0.3 + rpmN)), t, 0.05);
    let a = rpm < 50 ? 0 : (0.38 + 0.25 * rpmN + 0.4 * load) * (1 - 0.7 * eng.cut);
    if (eng.stutter && Math.random() < 0.35) a *= 0.15;
    // Motor springt an / geht aus: weich ein- und ausblenden
    a *= Math.min(1, rpm / (e.idle * 0.6));
    const lim = eng.limiter ? 1 : 0;
    this.amp.gain.setTargetAtTime(a * (1 - 0.45 * lim), t, eng.cut > 0.5 ? 0.012 : 0.03);
    this.lfoA.gain.setTargetAtTime(a * 0.45 * lim, t, 0.015);
    this.lfoD.gain.setTargetAtTime(-90 * lim, t, 0.015);

    // Gas weg bei hoher Drehzahl: ein paar Fehlzündungen im Auspuff
    if (this.lastLoad > 0.6 && load < 0.1 && rpmN > 0.45) this.crackle = 0.5 + rpmN * 0.6;
    if (eng.shifted > 0 && load > 0.2 && rpmN > 0.6 && Math.random() < 0.6) this.pop(0.5);
    if (this.crackle > 0) {
      this.crackle -= dt;
      if (load > 0.2) this.crackle = 0;
      else if (Math.random() < dt * 11) this.pop(0.25 + Math.random() * 0.35);
    }
    this.lastLoad = load;
    this.lastRpm = rpm;
  }

  pop(strength) {
    const t = this.ctx.currentTime + 0.005;
    const g = this.gPop.gain;
    this.popF.frequency.setValueAtTime(600 + Math.random() * 1600, t);
    g.cancelScheduledValues(t);
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(strength * 0.9, t + 0.003);
    g.exponentialRampToValueAtTime(0.001, t + 0.04 + Math.random() * 0.05);
    g.setValueAtTime(0, t + 0.1);
  }
}
