// Bedienung und Anzeigen im Flugzeug:
//   – linker Joystick: Nicken (zu sich ziehen = Nase hoch) und Rollen; am Boden lenkt er das Bugrad
//   – rechts ein senkrechter Gas-Schieber 0–100 %, der seine Stellung hält
//   – Tasten: Bremse (halten), Fahrwerk (ein/aus), Kamera (Verfolger/Cockpit)
//   – HUD: Tempo, Höhe, Steigen/Sinken, Gas, Fahrwerk und Warnungen; im Cockpit Rundinstrumente
// Tastatur: W/S nicken, A/D rollen, Shift/R mehr Gas, Strg/Q weniger, Leertaste/B Bremse,
// G Fahrwerk, C Kamera, E aussteigen.

import { SPEED_DISPLAY } from './traffic.js';

const $ = (id) => document.getElementById(id);
const shape = (v, dz = 0.06) => (Math.abs(v) < dz ? 0 : Math.sign(v) * ((Math.abs(v) - dz) / (1 - dz)) ** 1.5);

export class FlightUI {
  constructor(controls) {
    this.controls = controls;
    this.active = false;
    this.throttle = 0;
    this.brakeOn = false;
    this.onGear = null;   // () – Fahrwerk umschalten (setzt main.js / driving.js)
    this.onCam = null;    // () – Kamera umschalten
    this.cockpit = false;
    this.el = {
      ui: $('fly-ui'), track: $('fly-thr'), thumb: document.querySelector('#fly-thr .fly-thumb'), fill: document.querySelector('#fly-thr .fly-fill'),
      thrVal: document.querySelector('#fly-thr .fly-val'), brake: $('btn-fbrake'), gear: $('btn-gear'), cam: $('btn-fcam'),
      hud: $('fly-hud'), spd: document.querySelector('#fly-hud .fh-spd b'), alt: document.querySelector('#fly-hud .fh-alt b'),
      agl: document.querySelector('#fly-hud .fh-agl'), vs: document.querySelector('#fly-hud .fh-vs'), thr: document.querySelector('#fly-hud .fh-thr'),
      gearLbl: document.querySelector('#fly-hud .fh-gear'), warn: $('fly-warn'), panel: $('fly-panel'),
    };
    this.last = {};
    // Gas-Schieber: Finger setzt den Wert direkt (oben 100 %, unten 0 %), er bleibt beim Loslassen stehen
    const tr = this.el.track;
    let tid = null;
    const setFrom = (e) => {
      const r = tr.getBoundingClientRect();
      const pad = r.height * 0.1;
      this.throttle = Math.max(0, Math.min(1, 1 - (e.clientY - r.top - pad) / (r.height - 2 * pad)));
      if (this.throttle < 0.03) this.throttle = 0;
      if (this.throttle > 0.97) this.throttle = 1;
    };
    tr.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      tid = e.pointerId;
      try { tr.setPointerCapture?.(e.pointerId); } catch { /* Finger schon weg */ }
      tr.classList.add('active');
      setFrom(e);
    });
    tr.addEventListener('pointermove', (e) => { if (e.pointerId === tid) setFrom(e); });
    const end = (e) => {
      if (e.pointerId !== tid) return;
      tid = null;
      tr.classList.remove('active');
    };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) tr.addEventListener(ev, end);
    tr.addEventListener('contextmenu', (e) => e.preventDefault());
    // Bremse halten
    const br = this.el.brake;
    const brIds = new Set();
    const syncBr = () => {
      this.brakeHeld = brIds.size > 0;
      br.classList.toggle('pressed', this.brakeHeld);
    };
    br.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      brIds.add(e.pointerId);
      try { br.setPointerCapture?.(e.pointerId); } catch { /* egal */ }
      syncBr();
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) br.addEventListener(ev, (e) => { brIds.delete(e.pointerId); syncBr(); });
    window.addEventListener('blur', () => { brIds.clear(); syncBr(); });
    this.brakeHeld = false;
    // Fahrwerk und Kamera antippen
    const tap = (btn, fn) => btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      btn.classList.add('pressed');
      setTimeout(() => btn.classList.remove('pressed'), 140);
      fn();
    });
    tap(this.el.gear, () => this.onGear?.());
    tap(this.el.cam, () => this.onCam?.());
    window.addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      if (e.code === 'KeyG') this.onGear?.();
      if (e.code === 'KeyC') this.onCam?.();
    });
    // Cockpit-Instrumente
    this.ctx = this.el.panel.getContext('2d');
    this.panelT = 0;
  }

  show(on, throttle = 0) {
    this.active = on;
    this.throttle = throttle;
    document.body.classList.toggle('in-plane', on);
    this.el.hud.classList.toggle('hidden', !on);
    if (!on) {
      this.el.warn.classList.add('hidden');
      this.el.panel.classList.add('hidden');
      this.last = {};
    }
  }

  setCockpit(on) {
    this.cockpit = on;
    document.body.classList.toggle('plane-cockpit', on && this.active);
    this.el.panel.classList.toggle('hidden', !on || !this.active);
    this.el.hud.classList.toggle('hidden', on || !this.active);
  }

  /** Eingaben in Steuerbefehle übersetzen. */
  read(input, dt) {
    const k = this.controls.keys;
    if (k.has('ShiftLeft') || k.has('ShiftRight') || k.has('KeyR')) this.throttle = Math.min(1, this.throttle + dt * 0.6);
    if (k.has('ControlLeft') || k.has('ControlRight') || k.has('KeyQ')) this.throttle = Math.max(0, this.throttle - dt * 0.6);
    return {
      pitch: shape(input.moveY || 0),
      roll: shape(input.moveX || 0),
      throttle: this.throttle,
      brake: this.brakeHeld || k.has('Space') || k.has('KeyB'),
    };
  }

  /** Warnung oben in der Mitte (leer = aus). */
  warn(text) {
    if (text === this.last.warn) return;
    this.last.warn = text;
    this.el.warn.textContent = text;
    this.el.warn.classList.toggle('hidden', !text);
  }

  /** Anzeigen aktualisieren. extraWarn: z. B. „Kehre um!“ (hat Vorrang). */
  update(plane, dt, extraWarn = '') {
    const el = this.el;
    const L = this.last;
    const T = plane.T;
    const V = plane.vel.length();
    const kmh = Math.round(V * 3.6 * SPEED_DISPLAY);
    const alt = Math.round(plane.pos.y);
    const agl = Math.max(0, Math.round(plane.agl()));
    const vs = plane.onGround ? 0 : plane.vel.y;
    const thr = Math.round(this.throttle * 100);
    const g = plane.gearT;
    const gearState = g > 0.99 ? 'down' : g < 0.01 ? 'up' : 'move';
    // Schieber
    if (thr !== L.thr) {
      L.thr = thr;
      el.thumb.style.bottom = `calc(${(10 + this.throttle * 80).toFixed(1)}% - var(--thumb-h) / 2)`;
      el.fill.style.height = `${(10 + this.throttle * 80).toFixed(1)}%`;
      el.thrVal.textContent = `${thr} %`;
      el.thr.textContent = `GAS ${thr} %`;
    }
    if (gearState !== L.gear) {
      L.gear = gearState;
      el.gear.dataset.state = gearState;
      el.gear.querySelector('small').textContent = gearState === 'down' ? 'ausgefahren' : gearState === 'up' ? 'eingefahren' : 'fährt …';
      el.gearLbl.textContent = gearState === 'down' ? 'FAHRWERK ▼' : gearState === 'up' ? 'FAHRWERK ▲' : 'FAHRWERK …';
      el.gearLbl.dataset.state = gearState;
    }
    if (kmh !== L.kmh) { L.kmh = kmh; el.spd.textContent = kmh; }
    if (alt !== L.alt) { L.alt = alt; el.alt.textContent = alt; }
    const aglTxt = plane.onGround ? 'am Boden' : `${agl} m über Grund`;
    if (aglTxt !== L.agl) { L.agl = aglTxt; el.agl.textContent = aglTxt; }
    const vsr = Math.round(vs * 10) / 10;
    if (vsr !== L.vs) {
      L.vs = vsr;
      el.vs.textContent = `${vsr > 0.05 ? '▲' : vsr < -0.05 ? '▼' : '•'} ${Math.abs(vsr).toFixed(1)} m/s`;
      el.vs.dataset.dir = vsr > 0.5 ? 'up' : vsr < -0.5 ? 'down' : '';
    }
    // Warnungen
    let w = extraWarn;
    if (!w && !plane.onGround && !plane.destroyed) {
      const sinkT = vs < -1 ? agl / -vs : Infinity;
      const approach = plane.gearT > 0.98 && V < T.vs * 1.6 && -vs < T.sinkMax * 1.3;
      if (plane.stalled || (V < T.vs * 1.06 && plane.airT > 1.5)) w = 'STALL – Nase runter, Gas geben!';
      else if (sinkT < 5 && agl < 150 && !approach) w = 'ZU TIEF – HOCHZIEHEN!';
      else if (plane.gearT < 0.98 && agl < 60 && vs < -0.5 && V < T.vs * 1.7) w = 'FAHRWERK AUSFAHREN!';
      else if (plane.gearT > 0.98 && agl < 25 && -vs > T.sinkMax * 0.85) w = 'SINKRATE!';
    }
    this.warn(w);
    // Cockpit-Instrumente (gedrosselt)
    if (this.cockpit) {
      this.panelT -= dt;
      if (this.panelT <= 0) {
        this.panelT = 1 / 20;
        this.drawPanel(plane, kmh, vs, gearState);
      }
    }
  }

  drawPanel(plane, kmh, vs, gearState) {
    const cv = this.el.panel;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = cv.clientWidth;
    const h = cv.clientHeight;
    if (!w || !h) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) {
      cv.width = Math.round(w * dpr);
      cv.height = Math.round(h * dpr);
    }
    const g = this.ctx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const T = plane.T;
    const n = 5;
    const r = Math.min(h * 0.44, w / n / 2 - 5);
    const cy = h / 2;
    const cx = (i) => (w / n) * (i + 0.5);
    const dial = (x) => {
      g.fillStyle = '#121417';
      g.beginPath();
      g.arc(x, cy, r + 3, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#5b6168';
      g.lineWidth = 2;
      g.stroke();
    };
    const needle = (x, a, len, col = '#f2f2f0', wd = 2.5) => {
      g.strokeStyle = col;
      g.lineWidth = wd;
      g.beginPath();
      g.moveTo(x, cy);
      g.lineTo(x + Math.sin(a) * len, cy - Math.cos(a) * len);
      g.stroke();
    };
    const ticks = (x, nT, col = '#c8ccd0', from = 0, span = Math.PI * 2) => {
      g.strokeStyle = col;
      g.lineWidth = 1.5;
      for (let k = 0; k < nT; k++) {
        const a = from + (k / nT) * span;
        g.beginPath();
        g.moveTo(x + Math.sin(a) * r * 0.82, cy - Math.cos(a) * r * 0.82);
        g.lineTo(x + Math.sin(a) * r * 0.97, cy - Math.cos(a) * r * 0.97);
        g.stroke();
      }
    };
    const label = (x, t, y, size = 0.22, col = '#f2f2f0') => {
      g.fillStyle = col;
      g.font = `700 ${Math.round(r * size)}px system-ui, sans-serif`;
      g.textAlign = 'center';
      g.fillText(t, x, y);
    };
    // 1) Fahrtmesser (grüner Bogen ab Mindestgeschwindigkeit)
    const vmaxK = T.vmax * 3.6 * SPEED_DISPLAY * 1.1;
    const vsK = T.vs * 3.6 * SPEED_DISPLAY;
    const ang = (v) => -Math.PI * 0.8 + (Math.min(v, vmaxK) / vmaxK) * Math.PI * 1.6;
    let x = cx(0);
    dial(x);
    g.lineWidth = r * 0.1;
    g.strokeStyle = '#2fa84f';
    g.beginPath();
    g.arc(x, cy, r * 0.88, ang(vsK * 1.1) - Math.PI / 2, ang(vmaxK * 0.85) - Math.PI / 2);
    g.stroke();
    g.strokeStyle = '#d23a2a';
    g.beginPath();
    g.arc(x, cy, r * 0.88, ang(vmaxK * 0.9) - Math.PI / 2, ang(vmaxK) - Math.PI / 2);
    g.stroke();
    ticks(x, 10, '#c8ccd0', -Math.PI * 0.8, Math.PI * 1.6);
    needle(x, ang(kmh), r * 0.8);
    label(x, `${kmh}`, cy + r * 0.55, 0.3);
    label(x, 'km/h', cy - r * 0.32, 0.18, '#9aa0a6');
    // 2) Künstlicher Horizont
    x = cx(1);
    const att = plane.attitude();
    g.save();
    g.beginPath();
    g.arc(x, cy, r, 0, Math.PI * 2);
    g.clip();
    g.translate(x, cy);
    g.rotate(-att.bank);
    const pitch = att.pitch;
    const off = pitch * r * 2;
    g.fillStyle = '#3d7fc4';
    g.fillRect(-r * 2, -r * 3 + off, r * 4, r * 3);
    g.fillStyle = '#8a5a32';
    g.fillRect(-r * 2, off, r * 4, r * 3);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(-r * 2, off);
    g.lineTo(r * 2, off);
    for (const p of [-20, -10, 10, 20]) {
      const yy = off - (p * Math.PI / 180) * r * 2;
      g.moveTo(-r * 0.22, yy);
      g.lineTo(r * 0.22, yy);
    }
    g.stroke();
    g.restore();
    g.strokeStyle = '#ffc400';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x - r * 0.55, cy);
    g.lineTo(x - r * 0.18, cy);
    g.lineTo(x - r * 0.1, cy + r * 0.1);
    g.moveTo(x + r * 0.55, cy);
    g.lineTo(x + r * 0.18, cy);
    g.lineTo(x + r * 0.1, cy + r * 0.1);
    g.stroke();
    g.strokeStyle = '#5b6168';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, cy, r + 1, 0, Math.PI * 2);
    g.stroke();
    // 3) Höhenmesser (ein Umlauf = 100 m)
    x = cx(2);
    dial(x);
    ticks(x, 10);
    const alt = plane.pos.y;
    needle(x, (alt / 1000) * Math.PI * 2, r * 0.5, '#f2f2f0', 4);
    needle(x, ((alt % 100) / 100) * Math.PI * 2, r * 0.82);
    label(x, `${Math.round(alt)} m`, cy + r * 0.55, 0.26);
    label(x, 'HÖHE', cy - r * 0.32, 0.18, '#9aa0a6');
    // 4) Kurs (Kompass)
    x = cx(3);
    dial(x);
    // Norden = −z; Kurs im Uhrzeigersinn: Osten (+x) = 90°
    const course = Math.atan2(Math.sin(att.heading), -Math.cos(att.heading));
    g.save();
    g.translate(x, cy);
    g.rotate(-course);
    g.fillStyle = '#f2f2f0';
    g.font = `800 ${Math.round(r * 0.26)}px system-ui, sans-serif`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['N', 'O', 'S', 'W'].forEach((t, k) => {
      const a = (k * Math.PI) / 2;
      g.fillStyle = k === 0 ? '#ff6b4a' : '#f2f2f0';
      g.fillText(t, Math.sin(a) * r * 0.66, -Math.cos(a) * r * 0.66);
    });
    g.restore();
    g.textBaseline = 'alphabetic';
    g.fillStyle = '#ffc400';
    g.beginPath();
    g.moveTo(x, cy - r * 0.42);
    g.lineTo(x - r * 0.12, cy + r * 0.2);
    g.lineTo(x + r * 0.12, cy + r * 0.2);
    g.fill();
    label(x, `${String(Math.round(((course * 180) / Math.PI + 360) % 360)).padStart(3, '0')}°`, cy + r * 0.62, 0.22);
    // 5) Variometer + Gas + Fahrwerk
    x = cx(4);
    dial(x);
    ticks(x, 8, '#c8ccd0', -Math.PI * 0.75 - Math.PI / 2, Math.PI * 1.5);
    const vsA = -Math.PI / 2 + Math.max(-1, Math.min(1, vs / 15)) * Math.PI * 0.75;
    needle(x, vsA, r * 0.8, vs < -6 ? '#ff6b4a' : '#f2f2f0');
    label(x, `${vs >= 0 ? '+' : ''}${vs.toFixed(1)} m/s`, cy + r * 0.58, 0.2);
    // Fahrwerkslampen
    const col = gearState === 'down' ? '#2fdc5a' : gearState === 'up' ? '#3a3d42' : '#ffb020';
    for (let k = -1; k <= 1; k++) {
      g.fillStyle = col;
      g.beginPath();
      g.arc(x + k * r * 0.22, cy - r * 0.35, r * 0.08, 0, Math.PI * 2);
      g.fill();
    }
    // Gas-Balken links neben dem Variometer
    const bx = x - r - 8;
    g.fillStyle = '#121417';
    g.fillRect(bx - 4, cy - r, 6, r * 2);
    g.fillStyle = '#ffc400';
    g.fillRect(bx - 4, cy + r - r * 2 * this.throttle, 6, r * 2 * this.throttle);
  }
}
