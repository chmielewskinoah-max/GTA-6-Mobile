// Ski-Steuerung: großer LINKS-Button unten links, RECHTS-Button unten rechts (Querformat).
//  halten = lenken (sauber carven), Finger nach außen ziehen = schärfer (rutschen)
//  beide halten = bremsen bis zum Stillstand, in der Luft = Grab
//  von einem Button nach oben wischen = springen (in der Luft: Rückwärtssalto)
//  nach unten ziehen und halten = Hocke (in der Luft schnell nach unten: Vorwärtssalto)
//  in der Luft seitlich wischen = 180°, zweimal = 360°
// Wischen im freien Bereich dreht die Kamera (touch-layer, wie im Auto).
// PC: A/D lenken, S bremsen, W Hocke, Leertaste springen, Pfeiltasten in der Luft, Shift = Grab.

const SWIPE_PX = 34;     // px (× Größe der Steuerung): so weit in kurzer Zeit = Wischen
const SWIPE_MS = 190;    // ms: Zeitfenster dafür
const SIDE_K = 1.25;     // seitlich muss etwas weiter gewischt werden (Lenken zieht auch zur Seite)
const TUCK_PX = 26;      // so weit nach unten ziehen = Hocke
const UP_CANCEL = 30;    // so weit nach oben: dieser Finger lenkt nicht (Absprung-Wisch)
const FULL_PX = 78;      // so weit nach außen ziehen = voll gelenkt (bei Empfindlichkeit 100 %)
const OUT_DEAD = 8;      // px: kleine Bewegungen nach außen zählen noch nicht
const HINT_KEY = 'opencity.skihints.v1';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export class SkiControls {
  constructor({ controls, holdSteer = 0.52 }) {
    this.controls = controls;
    this.holdSteer = holdSteer;
    this.sens = 1;
    this.fingers = new Map();  // pointerId -> { side, x0, y0, x, y, hist }
    this.events = [];          // { type: 'up'|'down'|'side', dir, key, t }
    this.active = false;
    this.keyHold = { l: 0, r: 0 };
    this.build();
    // Pfeiltasten (in der Luft): als einzelne Gesten
    window.addEventListener('keydown', (e) => {
      if (!this.active || e.repeat) return;
      const map = { ArrowLeft: ['side', -1], ArrowRight: ['side', 1], ArrowUp: ['up', 0], ArrowDown: ['down', 0] };
      const m = map[e.code];
      if (m) this.events.push({ type: m[0], dir: m[1], key: true, t: performance.now() });
    });
    // Sicherheitsnetz der allgemeinen Steuerung: verschluckte Finger, App im Hintergrund
    controls.ptrReleases.push((id) => this.release(id));
    controls.holdResets.push(() => this.releaseAll());
  }

  build() {
    const ui = document.createElement('div');
    ui.id = 'ski-ui';
    const chev = (d) => `<svg viewBox="0 0 24 24"><path d="${d}" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
    ui.innerHTML = `
      <button id="ski-left" class="ski-btn ski-left" aria-label="Links">${chev('M15.5 4.5L7.5 12l8 7.5')}<span>LINKS</span><i></i></button>
      <button id="ski-right" class="ski-btn ski-right" aria-label="Rechts">${chev('M8.5 4.5l8 7.5-8 7.5')}<span>RECHTS</span><i></i></button>`;
    document.body.appendChild(ui);
    this.tip = document.createElement('div');
    this.tip.id = 'ski-tip';
    document.body.appendChild(this.tip);
    this.btn = { l: ui.querySelector('#ski-left'), r: ui.querySelector('#ski-right') };
    for (const side of ['l', 'r']) this.bind(this.btn[side], side);
    this.shown = { l: -1, r: -1, lt: false, rt: false };
  }

  bind(btn, side) {
    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      const t = performance.now();
      this.fingers.set(e.pointerId, { side, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY, hist: [[t, e.clientX, e.clientY]] });
      try { btn.setPointerCapture?.(e.pointerId); } catch { /* Finger schon weg */ }
    });
    btn.addEventListener('pointermove', (e) => {
      const f = this.fingers.get(e.pointerId);
      if (!f) return;
      f.x = e.clientX;
      f.y = e.clientY;
      this.detect(f, performance.now());
    });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) btn.addEventListener(ev, (e) => this.release(e.pointerId));
    btn.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  /** Wischen erkennen: Weg der letzten SWIPE_MS Millisekunden. */
  detect(f, t) {
    const h = f.hist;
    h.push([t, f.x, f.y]);
    while (h.length > 2 && t - h[0][0] > SWIPE_MS) h.shift();
    const dx = f.x - h[0][1];
    const dy = f.y - h[0][2];
    const s = this.controls.scale || 1;
    const px = SWIPE_PX * s;
    let ev = null;
    if (Math.abs(dy) > px && Math.abs(dy) > Math.abs(dx) * 1.2) ev = { type: dy < 0 ? 'up' : 'down', dir: 0 };
    else if (Math.abs(dx) > px * SIDE_K && Math.abs(dx) > Math.abs(dy) * 1.2) ev = { type: 'side', dir: Math.sign(dx) };
    if (!ev) return;
    ev.t = t;
    this.events.push(ev);
    // ab hier neu messen (weiterwischen löst nicht gleich noch einmal aus)
    h.length = 0;
    h.push([t, f.x, f.y]);
  }

  release(id) {
    this.fingers.delete(id);
  }

  releaseAll() {
    this.fingers.clear();
  }

  /** Ski an/aus: Buttons zeigen, Joystick aus (ganzer Bildschirm zum Umsehen). */
  setActive(on) {
    this.active = on;
    this.releaseAll();
    this.events.length = 0;
    this.keyHold.l = this.keyHold.r = 0;
    this.controls.setDriveMode(on);
    if (on) this.hint('basic');
    else {
      clearTimeout(this.tipT);
      this.tip.classList.remove('show');
    }
  }

  /** Lenkwert eines Fingers (0..1). */
  fingerSteer(f) {
    const s = this.controls.scale || 1;
    const up = f.y0 - f.y;
    if (up > UP_CANCEL * s) return 0; // wischt gerade nach oben (Absprung)
    const out = (f.side === 'l' ? f.x0 - f.x : f.x - f.x0) - OUT_DEAD * s;
    const extra = Math.max(0, out) / (FULL_PX * s / this.sens);
    const tuck = f.y - f.y0 > TUCK_PX * s;
    // in der Hocke: geradeaus, nur nach außen ziehen lenkt
    const base = tuck ? 0 : clamp(this.holdSteer * this.sens, 0.2, 0.9);
    return clamp(base + extra * (1 - base * 0.5), 0, 1);
  }

  /**
   * Eingaben für diesen Frame: { steer (−1 links … +1 rechts), brake, tuck, grab, jump, events }.
   * input = controls.read() (Tastatur, Sprungtaste).
   */
  read(input, dt) {
    const s = this.controls.scale || 1;
    let left = 0;
    let right = 0;
    let holdL = false;
    let holdR = false;
    let tuck = false;
    let anyL = false;
    let anyR = false;
    for (const f of this.fingers.values()) {
      const st = this.fingerSteer(f);
      const isTuck = f.y - f.y0 > TUCK_PX * s;
      const isUp = f.y0 - f.y > UP_CANCEL * s;
      if (f.side === 'l') { left = Math.max(left, st); anyL = true; if (!isTuck && !isUp) holdL = true; }
      else { right = Math.max(right, st); anyR = true; if (!isTuck && !isUp) holdR = true; }
      if (isTuck) tuck = true;
    }
    // Tastatur: kurz = carven, länger halten = allmählich schärfer
    const k = this.controls.keys;
    const kl = k.has('KeyA') || k.has('ArrowLeft');
    const kr = k.has('KeyD') || k.has('ArrowRight');
    this.keyHold.l = kl ? this.keyHold.l + dt : 0;
    this.keyHold.r = kr ? this.keyHold.r + dt : 0;
    const keySteer = (t) => clamp(this.holdSteer * this.sens + Math.max(0, t - 0.35) * 0.3, 0, 0.85);
    if (kl) left = Math.max(left, keySteer(this.keyHold.l));
    if (kr) right = Math.max(right, keySteer(this.keyHold.r));
    const brake = (holdL && holdR) || k.has('KeyS');
    const grab = (anyL && anyR) || k.has('ShiftLeft') || k.has('ShiftRight');
    tuck = (tuck || k.has('KeyW')) && !brake;
    const steer = brake ? 0 : right - left;
    // Anzeige: Füllstand = Lenkstärke, Farbe für Hocke
    this.show('l', anyL, left, anyL && tuck);
    this.show('r', anyR, right, anyR && tuck);
    const events = this.events;
    this.events = [];
    return { steer, brake, tuck, grab, jump: !!input.jump, events };
  }

  show(side, pressed, k, tuck) {
    const b = this.btn[side];
    const q = pressed ? Math.round(k * 20) / 20 : -1;
    if (q !== this.shown[side]) {
      this.shown[side] = q;
      b.classList.toggle('pressed', pressed);
      b.style.setProperty('--k', Math.max(0, q));
    }
    if (tuck !== this.shown[side + 't']) {
      this.shown[side + 't'] = tuck;
      b.classList.toggle('tuck', tuck);
    }
  }

  /** Kurze Hinweise beim ersten Mal (danach nie wieder). */
  hint(which) {
    let seen = {};
    try { seen = JSON.parse(localStorage.getItem(HINT_KEY) || '{}') || {}; } catch { /* privat */ }
    if (seen[which]) return;
    seen[which] = true;
    try { localStorage.setItem(HINT_KEY, JSON.stringify(seen)); } catch { /* privat */ }
    const touch = matchMedia('(pointer: coarse)').matches;
    const text = {
      basic: touch
        ? 'LINKS / RECHTS halten = lenken · nach außen ziehen = schärfer<br>beide halten = bremsen · nach oben wischen = springen · nach unten ziehen = Hocke'
        : 'A / D = lenken (länger halten = schärfer) · S = bremsen · W = Hocke · Leertaste = springen',
      air: touch
        ? 'In der Luft: seitlich wischen = Drehung (zweimal = 360°) · hoch = Rückwärtssalto · runter = Vorwärtssalto · beide halten = Grab'
        : 'In der Luft: ← / → = Drehung (zweimal = 360°) · ↑ = Rückwärtssalto · ↓ = Vorwärtssalto · Shift = Grab',
    }[which];
    if (!text) return;
    this.tip.innerHTML = text;
    this.tip.classList.add('show');
    clearTimeout(this.tipT);
    this.tipT = setTimeout(() => this.tip.classList.remove('show'), which === 'basic' ? 7000 : 5500);
  }
}
