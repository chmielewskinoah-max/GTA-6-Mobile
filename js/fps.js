// FPS-Anzeige: klein oben rechts unter dem Kontostand (Einstellung „FPS-Anzeige“ unter Grafik / Performance).
//
// Zählt nur Bilder, die wirklich gezeichnet werden (nicht im Pausenmenü), und zeigt zweimal pro
// Sekunde den Mittelwert. „Mit Details“ zeigt zusätzlich die Bildzeit, das langsamste Bild im
// Messfenster und die Rechenzeit des Prozessors pro Bild (ohne die Arbeit der Grafikkarte).

const WINDOW = 500; // ms Messfenster

export class FpsMeter {
  constructor() {
    this.el = document.getElementById('fps');
    this.numEl = this.el.querySelector('b');
    this.detailEl = this.el.querySelector('.fps-detail');
    this.mode = 'off';
    this.reset();
  }

  reset() {
    this.frames = 0;
    this.cpu = 0;
    this.worst = 0;
    this.t0 = 0;
    this.last = 0;
  }

  setMode(m) {
    this.mode = m === 'fps' || m === 'detail' ? m : 'off';
    this.el.classList.toggle('hidden', this.mode === 'off');
    this.el.classList.toggle('detail', this.mode === 'detail');
    this.reset();
    this.numEl.textContent = '–';
    this.detailEl.textContent = '';
  }

  /**
   * Am Ende jedes gezeichneten Bilds aufrufen. start = performance.now() vom Anfang des Bilds.
   */
  frame(start) {
    if (this.mode === 'off') return;
    const now = performance.now();
    const dt = now - this.last;
    this.last = now;
    // erstes Bild nach reset() (Pause: Menü, Karte, App im Hintergrund) – von vorn zählen
    if (!this.t0 || dt > 3000) {
      this.frames = 0;
      this.cpu = 0;
      this.worst = 0;
      this.t0 = now;
      return;
    }
    this.frames++;
    this.cpu += now - start;
    if (dt > this.worst) this.worst = dt;
    const span = now - this.t0;
    if (span < WINDOW) return;
    const fps = (this.frames * 1000) / span;
    this.numEl.textContent = String(Math.round(fps));
    this.el.dataset.level = fps >= 50 ? 'good' : fps >= 28 ? 'ok' : 'bad';
    if (this.mode === 'detail') {
      const ms = span / this.frames;
      this.detailEl.textContent = `${ms.toFixed(1)} ms · max ${Math.round(this.worst)} ms · CPU ${(this.cpu / this.frames).toFixed(1)} ms${this.info?.() || ''}`;
    }
    this.frames = 0;
    this.cpu = 0;
    this.worst = 0;
    this.t0 = now;
  }
}
