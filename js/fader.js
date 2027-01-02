// Schwarzblende für Ortswechsel (Wohnung betreten, schlafen …): abdunkeln, im Schwarzen arbeiten, aufblenden.
// Läuft über die Bildzeit des Spiels, nicht über CSS – so bleibt alles im Takt.

const OUT = 0.22;
const IN = 0.4;

export class Fader {
  constructor() {
    const el = document.createElement('div');
    el.id = 'fade';
    el.innerHTML = '<span></span>';
    document.body.append(el);
    this.el = el;
    this.text = el.firstChild;
    this.phase = null; // out | hold | in
    this.t = 0;
    this.job = null;
  }

  /** Läuft gerade eine Blende (Steuerung ruht)? */
  get active() {
    return this.phase !== null;
  }

  /** Abdunkeln → work() ausführen → mindestens hold Sekunden schwarz (optional mit Text) → aufblenden. */
  run(work, { text = '', hold = 0.12, done = null } = {}) {
    if (this.phase) return false;
    this.job = { work, hold, done, text };
    this.phase = 'out';
    this.t = 0;
    this.text.textContent = text;
    this.el.classList.add('on');
    this.show(0);
    return true;
  }

  show(v) {
    this.el.style.opacity = v.toFixed(3);
  }

  update(dt) {
    if (!this.phase) return;
    this.t += dt;
    const J = this.job;
    if (this.phase === 'out') {
      this.show(Math.min(1, this.t / OUT));
      if (this.t < OUT + 0.02) return; // ein Bild lang wirklich ganz schwarz
      J.work?.();
      this.phase = 'hold';
      this.t = 0;
    } else if (this.phase === 'hold') {
      if (this.t < J.hold) return;
      this.phase = 'in';
      this.t = 0;
    } else {
      this.show(Math.max(0, 1 - this.t / IN));
      if (this.t < IN) return;
      this.phase = null;
      this.job = null;
      this.el.classList.remove('on');
      J.done?.();
    }
  }
}
