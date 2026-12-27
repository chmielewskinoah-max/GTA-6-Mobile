// Hinweis beim Schwimmen: kleiner Pfeil mit Entfernung zur nächsten Leiter. Vor einer hohen Mauer wird er deutlicher.

const WEIT = 90;

export class LeiterHinweis {
  constructor(player, world, camera) {
    Object.assign(this, { player, world, camera });
    this.el = document.getElementById('ladder-hint');
    this.pfeil = this.el.querySelector('i');
    this.text = this.el.querySelector('span');
    this.t = 0;
    this.L = null;
    this.an = false;
    this.shown = '';
  }

  update(dt, frei) {
    const P = this.player;
    const on = frei && P.swimming && !P.ladder;
    this.t -= dt;
    if (on && this.t <= 0) {
      this.t = 0.4;
      const p = P.position;
      const wl = this.world.waterLevelAt(p.x, p.z);
      this.L = wl === null ? null : this.world.ladders.nearest(p.x, p.z, WEIT, (l) => l.y0 < wl && l.y1 > wl)?.L || null;
    }
    const show = on && !!this.L;
    if (show !== this.an) { this.an = show; this.el.classList.toggle('hidden', !show); if (!show) this.t = 0; }
    if (!show) return;
    const { L } = this;
    const dx = L.x - P.position.x;
    const dz = L.z - P.position.z;
    // Richtung zur Leiter von der Kamera aus gesehen: oben = geradeaus
    const e = this.camera.matrixWorld.elements;
    const a = Math.atan2(dx * e[0] + dz * e[2], -(dx * e[8] + dz * e[10]) / (Math.hypot(e[8], e[10]) || 1));
    this.pfeil.style.transform = `rotate(${Math.round(a * 57.3)}deg)`;
    const s = `Leiter ${Math.max(1, Math.round(Math.hypot(dx, dz)))} m`;
    if (s !== this.shown) this.text.textContent = this.shown = s;
    this.el.classList.toggle('wand', !!P.atWall);
  }
}
