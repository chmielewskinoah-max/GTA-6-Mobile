import { NIEDRIG } from './player.js';

// Hinweis beim Schwimmen: kleiner Pfeil mit Entfernung zur nächsten Leiter oder zu einer niedrigen Kante (Steg, Boot),
// auf die man sich ohne Leiter ziehen kann. Vor einer hohen Mauer wird er deutlicher.

const WEIT = 90;
const RINGE = [1, 2, 3.5, 5.5, 8, 11];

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

  /** nächste niedrige Kante rundum: { x, z } oder null */
  niedrig(p, wl, max) {
    for (const r of RINGE) {
      if (r > max) break;
      const n = Math.max(8, Math.round(r * 4));
      let best = null;
      for (let i = 0; i < n; i++) {
        // in Blickrichtung zuerst, damit der Pfeil nicht springt
        const a = this.player.heading + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * ((Math.PI * 2) / n);
        const x = p.x + Math.sin(a) * r;
        const z = p.z + Math.cos(a) * r;
        if (this.world.supportAt(x, z, wl + NIEDRIG, 0, 0.45) > wl - 0.1 && this.world.groundHeightAt(x, z, wl) < wl - 0.5) { best = { x, z }; break; }
      }
      if (best) return best;
    }
    return null;
  }

  update(dt, frei) {
    const P = this.player;
    const on = frei && P.swimming && !P.ladder;
    this.t -= dt;
    if (on && this.t <= 0) {
      this.t = 0.4;
      const p = P.position;
      const wl = this.world.waterLevelAt(p.x, p.z);
      const l = wl === null ? null : this.world.ladders.nearest(p.x, p.z, WEIT, (q) => q.y0 < wl && q.y1 > wl);
      this.hoch = wl === null ? null : this.niedrig(p, wl, l ? l.d + 4 : 12);
      this.L = this.hoch || l?.L || null;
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
    const s = `${this.hoch ? 'Hochziehen' : 'Leiter'} ${Math.max(1, Math.round(Math.hypot(dx, dz)))} m`;
    if (s !== this.shown) this.text.textContent = this.shown = s;
    this.el.classList.toggle('wand', !!P.atWall || (!!this.hoch && dx * dx + dz * dz < 5));
  }
}
