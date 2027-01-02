import * as THREE from 'three';
import { TireMarks } from './marks.js';

// Skifahren: Spuren im Schnee, Schneestaub, Landewolke und ein einfacher synthetischer Ton
// (Fahrtwind, Kantenkratzen, Landung) über die vorhandene Lautstärke (audio.js).

// ---------- Stellschrauben
const FX = {
  TRACK_W: 0.085,     // Breite einer Skispur (m)
  TRACK_GAP: 0.11,    // halber Abstand der beiden Spuren (m)
  TRACKS: 1600,       // so viele Spur-Stücke bleiben liegen (beide Spuren zusammen)
  SMEAR_W: 0.8,       // breite Rutschspur beim Querstellen
  SPRAY_SKID: 1.3,    // ab so viel Querrutschen (m/s) staubt es
  SPRAY_RATE: 24,     // Stöße pro Sekunde bei vollem Rutschen
  POWDER_RATE: 9,     // Tiefschnee: Stöße pro Sekunde bei hohem Tempo
  WIND: 0.3,          // Lautstärke Fahrtwind bei Höchsttempo
  SCRAPE: 0.42,       // Lautstärke Kantenkratzen
  HISS: 0.05,         // leises Gleiten auf der Piste
  THUD: 0.85,         // Landung
};

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Synthetischer Ski-Ton: hängt sich an den Audio-Kontext des Motorsounds (gleiche Lautstärke). */
class SkiSound {
  constructor(audio) {
    this.audio = audio;
    this.ctx = null;
    this.on = false;
  }

  build() {
    const ctx = this.audio.ctx;
    this.ctx = ctx;
    const nb = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = nb.getChannelData(0);
    // leicht gefärbtes Rauschen (weniger zischelig als weißes)
    let last = 0;
    for (let i = 0; i < d.length; i++) {
      last = last * 0.55 + (Math.random() * 2 - 1) * 0.45;
      d[i] = last * 1.6;
    }
    const noise = () => {
      const s = ctx.createBufferSource();
      s.buffer = nb;
      s.loop = true;
      s.loopStart = Math.random();
      s.start(0, Math.random() * 1.5);
      return s;
    };
    const filter = (type, f, q) => {
      const b = ctx.createBiquadFilter();
      b.type = type;
      b.frequency.value = f;
      b.Q.value = q;
      return b;
    };
    const gain = (v) => {
      const g = ctx.createGain();
      g.gain.value = v;
      return g;
    };
    const out = this.audio.master;
    // Fahrtwind: tiefes Rauschen, heller und lauter mit dem Tempo, leicht flatternd
    this.windF = filter('lowpass', 400, 0.6);
    this.windG = gain(0);
    noise().connect(this.windF).connect(this.windG).connect(out);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.7;
    lfo.start();
    this.windM = gain(0);
    lfo.connect(this.windM).connect(this.windG.gain);
    // Gleiten: leises Rauschen im mittleren Bereich
    this.hissF = filter('bandpass', 1600, 0.8);
    this.hissG = gain(0);
    noise().connect(this.hissF).connect(this.hissG).connect(out);
    // Kantenkratzen: hell, rau (Lautstärke wird jedes Bild leicht zufällig gesetzt)
    this.scrF = filter('bandpass', 2800, 1.1);
    this.scrG = gain(0);
    noise().connect(this.scrF).connect(this.scrG).connect(out);
    // Landung: dumpfer Rauschstoß + tiefer Ton
    this.thudF = filter('lowpass', 320, 0.8);
    this.thudG = gain(0);
    noise().connect(this.thudF).connect(this.thudG).connect(out);
    this.boom = ctx.createOscillator();
    this.boom.type = 'sine';
    this.boom.frequency.value = 70;
    this.boom.start();
    this.boomG = gain(0);
    this.boom.connect(this.boomG).connect(out);
  }

  ready() {
    const a = this.audio;
    if (!a.ctx || !a.master || a.ctx.state !== 'running' || a.paused) return false;
    if (this.ctx !== a.ctx) this.build();
    return true;
  }

  /** Jedes Bild beim Skifahren (K = Skier); active false = stumm schalten. */
  update(K, active) {
    if (!this.ready()) return;
    const t = this.ctx.currentTime;
    if (!active) {
      if (this.on) {
        for (const g of [this.windG, this.windM, this.hissG, this.scrG]) g.gain.setTargetAtTime(0, t, 0.08);
        this.on = false;
      }
      return;
    }
    this.on = true;
    const sp = K.speed;
    const w = clamp((sp - 1.5) / 20, 0, 1.25);
    const wind = FX.WIND * w * w * (K.air ? 1.3 : 1);
    this.windG.gain.setTargetAtTime(wind, t, 0.12);
    this.windM.gain.setTargetAtTime(wind * 0.25, t, 0.12);
    this.windF.frequency.setTargetAtTime(260 + sp * 48, t, 0.15);
    const ground = !K.air && K.gs?.kind !== 'support';
    const hiss = ground ? FX.HISS * clamp(sp / 9, 0, 1) * (K.plowed ? 0.4 : 1) : 0;
    this.hissG.gain.setTargetAtTime(hiss, t, 0.08);
    this.hissF.frequency.setTargetAtTime(1100 + sp * 40, t, 0.1);
    let scr = ground ? clamp((K.skid - 0.8) / 5, 0, 1) * clamp(sp / 4, 0, 1) : 0;
    if (ground && K.braking) scr = Math.max(scr, 0.6 * clamp(sp / 4, 0, 1));
    if (K.plowed) scr *= 1.3; // auf geräumtem Boden kratzt es lauter
    // Rutschen auf Box/Rail: helles Schleifen
    if (!K.air && K.gs?.kind === 'support' && sp > 1) scr = Math.max(scr, 0.45);
    this.scrG.gain.setTargetAtTime(FX.SCRAPE * Math.min(1.2, scr) * (0.7 + Math.random() * 0.6), t, 0.03);
    this.scrF.frequency.setTargetAtTime(2300 + Math.random() * 1200 + sp * 25, t, 0.04);
  }

  /** Landung / Aufprall, s 0..1. */
  thud(s) {
    if (!this.ready() || s <= 0.02) return;
    const t = this.ctx.currentTime + 0.005;
    const v = FX.THUD * clamp(s, 0, 1);
    const g = this.thudG.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(0, t);
    g.linearRampToValueAtTime(v, t + 0.008);
    g.setTargetAtTime(0, t + 0.02, 0.07 + 0.05 * s);
    const b = this.boomG.gain;
    b.cancelScheduledValues(t);
    b.setValueAtTime(0, t);
    b.linearRampToValueAtTime(v * 0.7, t + 0.01);
    b.setTargetAtTime(0, t + 0.03, 0.1);
    this.boom.frequency.cancelScheduledValues(t);
    this.boom.frequency.setValueAtTime(85, t);
    this.boom.frequency.exponentialRampToValueAtTime(42, t + 0.22);
  }
}

export class SkiFx {
  constructor({ scene, world, fx, audio, skiing }) {
    this.world = world;
    this.fx = fx;
    this.skiing = skiing;
    const mark = (color, opacity) => new THREE.MeshBasicMaterial({
      color, transparent: true, opacity, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12,
    });
    // zwei schmale Rillen (Carven) und eine breite, blasse Rutschspur (Querstellen, Bremsen)
    this.tracks = new TireMarks(scene, mark(0x8f9cb0, 0.42), FX.TRACKS, FX.TRACK_W, 0.3);
    this.smear = new TireMarks(scene, mark(0xaab6c6, 0.2), 360, FX.SMEAR_W, 0.45);
    this.sound = audio ? new SkiSound(audio) : null;
    this.sprayAcc = 0;
    this.powderAcc = 0;
    this.wasActive = false;
    this.tmp = new THREE.Vector3();
    skiing.listeners.push((ev) => this.onEvent(ev));
  }

  /** Ereignisse der Physik: Landung (Wolke + Ton), Absprung, Anprall. */
  onEvent(ev) {
    const K = this.skiing.skier;
    const p = this.skiing.renderPos;
    if (ev.type === 'land') {
      if (ev.micro) return; // kleine Hüpfer über Buckel: Spur läuft durch
      this.tracks.cutAll();
      this.smear.cutAll();
      const s = clamp((ev.impact - 1) / 8 + (ev.height || 0) / 14, 0.15, 1);
      this.sound?.thud(s);
      // Schneewolke rundum, nach vorn etwas mehr (Schwung)
      const n = Math.round(3 + s * 6);
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2;
        const r = 1.6 + s * 2.2;
        this.fx.snowSpray(p.x, p.y + 0.05, p.z, Math.cos(a) * r + K.vel.x * 0.35, Math.sin(a) * r + K.vel.z * 0.35, s > 0.5 ? 3 : 2, false);
      }
    } else if (ev.type === 'takeoff' || ev.type === 'pop') {
      if (ev.type === 'pop' || ev.kicker) this.fx.snowSpray(p.x, p.y, p.z, -K.vel.x * 0.2, -K.vel.z * 0.2, 2, false);
    } else if (ev.type === 'crash') {
      // Sturz: Schneewolke, dumpfer Aufprall
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        this.fx.snowSpray(p.x, p.y + 0.2, p.z, Math.cos(a) * 2.5 + K.vel.x * 0.3, Math.sin(a) * 2.5 + K.vel.z * 0.3, 3, false);
      }
      this.sound?.thud(0.9);
      this.tracks.cutAll();
      this.smear.cutAll();
    } else if (ev.type === 'wall') {
      this.fx.snowSpray(p.x, p.y + 0.4, p.z, -K.vel.x * 0.3, -K.vel.z * 0.3, 3, false);
      this.sound?.thud(0.4);
    }
  }

  /** Jedes Bild (nach carCtl.update). */
  update(dt) {
    const S = this.skiing;
    const active = S.active;
    this.sound?.update(S.skier, active);
    if (!active) {
      if (this.wasActive) {
        this.tracks.cutAll();
        this.smear.cutAll();
        this.wasActive = false;
      }
      this.flush();
      return;
    }
    this.wasActive = true;
    const K = S.skier;
    const p = S.renderPos;
    const sp = K.speed;
    // (ganz kurze Hüpfer über Buckel zählen als Boden, sonst wäre die Spur lauter Striche)
    const airborne = K.air && K.airT > 0.15;
    const onSnow = !airborne && K.gs?.kind !== 'support' && !K.plowed && (K.snowK ?? 1) > 0.5;
    // Spuren unter beiden Ski (Richtung der Ski, nicht der Fahrt)
    const yaw = S.dispYaw;
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const rx = -fz, rz = fx; // rechts
    if (onSnow && sp > 0.4) {
      for (let i = 0; i < 2; i++) {
        const side = i === 0 ? -FX.TRACK_GAP : FX.TRACK_GAP;
        const x = p.x + rx * side, z = p.z + rz * side;
        const prev = this.tracks.prev[i];
        if (prev && Math.abs(x - prev.x) + Math.abs(z - prev.z) < 0.28) continue;
        const gy = this.world.groundHeightAt(x, z, p.y + 1);
        if (Math.abs(gy - p.y) > 0.35) { this.tracks.cut(i); continue; }
        this.tracks.add(i, x, gy + 0.05, z);
      }
      if (K.skid > 1.6 || (K.braking && sp > 1.5)) {
        const prev = this.smear.prev[0];
        if (!prev || Math.abs(p.x - prev.x) + Math.abs(p.z - prev.z) >= 0.4) {
          const gy = this.world.groundHeightAt(p.x, p.z, p.y + 1);
          if (Math.abs(gy - p.y) < 0.35) this.smear.add(0, p.x, gy + 0.04, p.z);
          else this.smear.cut(0);
        }
      } else this.smear.cut(0);
    } else {
      this.tracks.cutAll();
      this.smear.cut(0);
    }
    // Schneestaub beim Querrutschen / Bremsen: fliegt in Rutschrichtung von den Kanten weg
    if (!K.air && sp > 1.5 && K.gs?.kind !== 'support') {
      let k = clamp((K.skid - FX.SPRAY_SKID) / 4, 0, 1);
      if (K.braking) k = Math.max(k, 0.55);
      k *= clamp(sp / 7, 0, 1) * (K.plowed ? 0.3 : 1);
      this.sprayAcc += dt * FX.SPRAY_RATE * k;
      if (this.sprayAcc > 1) {
        // seitlicher Anteil der Geschwindigkeit (quer zu den Ski)
        const vf = K.vel.x * fx + K.vel.z * fz;
        let lx = K.vel.x - fx * vf, lz = K.vel.z - fz * vf;
        const ll = Math.hypot(lx, lz) || 1;
        lx /= ll;
        lz /= ll;
        while (this.sprayAcc > 1) {
          this.sprayAcc -= 1;
          const u = 1.5 + Math.min(5, K.skid) * 0.8;
          this.fx.snowSpray(p.x + lx * 0.35, p.y + 0.05, p.z + lz * 0.35, lx * u + K.vel.x * 0.4, lz * u + K.vel.z * 0.4, 3, false);
        }
      }
    } else this.sprayAcc = 0;
    // Tiefschnee neben der Piste: Pulverfahne hinter den Ski
    const deep = !K.air ? (K.deep || 0) * clamp((sp - 5) / 10, 0, 1) : 0;
    if (deep > 0.05) {
      this.powderAcc += dt * FX.POWDER_RATE * deep;
      while (this.powderAcc > 1) {
        this.powderAcc -= 1;
        this.fx.snowSpray(p.x - fx * 0.6, p.y, p.z - fz * 0.6, K.vel.x * 0.25, K.vel.z * 0.25, 1, false);
      }
    } else this.powderAcc = 0;
    this.flush();
  }

  flush() {
    this.tracks.flush();
    this.smear.flush();
  }
}
