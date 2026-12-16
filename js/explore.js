// Erkundung: welche Teile der Welt der Spieler schon gesehen hat (für die große Karte).
//
// Die Welt ist in 25-m-Zellen eingeteilt (200 × 120). Um die Figur herum wird ein Kreis
// aufgedeckt. Der Stand wird im Browser gespeichert (localStorage) und beim Neuladen
// wiederhergestellt.

import { WORLD } from './layout.js';

const STORAGE_KEY = 'opencity.explored.v1';
export const EXPLORE_CELL = 25;                                       // Meter pro Zelle
export const EXPLORE_W = Math.ceil((WORLD.x1 - WORLD.x0) / EXPLORE_CELL); // 200
export const EXPLORE_H = Math.ceil((WORLD.z1 - WORLD.z0) / EXPLORE_CELL); // 120
const RADIUS = 140;      // so weit reicht der Blick (Meter)
const STEP = 0.25;       // so oft wird aufgedeckt (Sekunden)
const SAVE_EVERY = 4;    // spätestens nach so vielen Sekunden speichern, wenn sich etwas geändert hat
const MAX_EXTRA = 260;   // in der Luft sieht man weiter – höchstens so viel mehr

export class Exploration {
  constructor() {
    this.cells = new Uint8Array(EXPLORE_W * EXPLORE_H);
    this.count = 0;
    this.version = 0;     // steigt bei jeder Änderung (die Karte zeichnet dann den Nebel neu)
    this.timer = 0;
    this.saveTimer = 0;
    this.dirty = false;
    this.load();
    // beim Verlassen/Wegwischen der App sofort sichern
    const flush = () => { if (this.dirty) this.save(); };
    document.addEventListener('visibilitychange', () => { if (document.hidden) flush(); });
    window.addEventListener('pagehide', flush);
  }

  load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!raw || raw.w !== EXPLORE_W || raw.h !== EXPLORE_H || typeof raw.bits !== 'string') return;
      const bin = atob(raw.bits);
      for (let i = 0; i < this.cells.length; i++) {
        if (bin.charCodeAt(i >> 3) & (1 << (i & 7))) {
          this.cells[i] = 1;
          this.count++;
        }
      }
      this.version++;
    } catch {
      // kein Speicher oder kaputte Daten – dann eben von vorne
    }
  }

  save() {
    this.dirty = false;
    this.saveTimer = 0;
    try {
      const bytes = new Uint8Array(Math.ceil(this.cells.length / 8));
      for (let i = 0; i < this.cells.length; i++) if (this.cells[i]) bytes[i >> 3] |= 1 << (i & 7);
      let s = '';
      for (let i = 0; i < bytes.length; i += 0x4000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x4000));
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ w: EXPLORE_W, h: EXPLORE_H, bits: btoa(s) }));
    } catch {
      // Speicher voll oder gesperrt (privates Fenster) – nicht schlimm
    }
  }

  /** Kreis um (x, z) aufdecken. */
  reveal(x, z, r = RADIUS) {
    const fi = (x - WORLD.x0) / EXPLORE_CELL;
    const fj = (z - WORLD.z0) / EXPLORE_CELL;
    const rc = r / EXPLORE_CELL;
    const i0 = Math.max(0, Math.floor(fi - rc));
    const i1 = Math.min(EXPLORE_W - 1, Math.floor(fi + rc));
    const j0 = Math.max(0, Math.floor(fj - rc));
    const j1 = Math.min(EXPLORE_H - 1, Math.floor(fj + rc));
    let changed = false;
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const k = j * EXPLORE_W + i;
        if (this.cells[k]) continue;
        // Zellmitte im Kreis?
        if ((i + 0.5 - fi) ** 2 + (j + 0.5 - fj) ** 2 > rc * rc) continue;
        this.cells[k] = 1;
        this.count++;
        changed = true;
      }
    }
    if (changed) {
      this.version++;
      this.dirty = true;
    }
    return changed;
  }

  /** Ist die Stelle schon entdeckt? */
  known(x, z) {
    const i = Math.floor((x - WORLD.x0) / EXPLORE_CELL);
    const j = Math.floor((z - WORLD.z0) / EXPLORE_CELL);
    if (i < 0 || j < 0 || i >= EXPLORE_W || j >= EXPLORE_H) return false;
    return this.cells[j * EXPLORE_W + i] === 1;
  }

  /** Ist im Rechteck (Weltkoordinaten) irgendetwas entdeckt? */
  anyKnown(x0, z0, x1, z1) {
    const i0 = Math.max(0, Math.floor((x0 - WORLD.x0) / EXPLORE_CELL));
    const i1 = Math.min(EXPLORE_W - 1, Math.floor((x1 - WORLD.x0) / EXPLORE_CELL));
    const j0 = Math.max(0, Math.floor((z0 - WORLD.z0) / EXPLORE_CELL));
    const j1 = Math.min(EXPLORE_H - 1, Math.floor((z1 - WORLD.z0) / EXPLORE_CELL));
    for (let j = j0; j <= j1; j++) {
      const row = j * EXPLORE_W;
      for (let i = i0; i <= i1; i++) if (this.cells[row + i]) return true;
    }
    return false;
  }

  /** Umriss (Weltkoordinaten) aller entdeckten Stellen, oder null. */
  bounds() {
    let i0 = Infinity, i1 = -1, j0 = Infinity, j1 = -1;
    for (let j = 0; j < EXPLORE_H; j++) {
      for (let i = 0; i < EXPLORE_W; i++) {
        if (!this.cells[j * EXPLORE_W + i]) continue;
        if (i < i0) i0 = i;
        if (i > i1) i1 = i;
        if (j < j0) j0 = j;
        if (j > j1) j1 = j;
      }
    }
    if (i1 < 0) return null;
    return {
      x0: WORLD.x0 + i0 * EXPLORE_CELL, x1: WORLD.x0 + (i1 + 1) * EXPLORE_CELL,
      z0: WORLD.z0 + j0 * EXPLORE_CELL, z1: WORLD.z0 + (j1 + 1) * EXPLORE_CELL,
    };
  }

  /** Anteil der entdeckten Welt (0..1). */
  get fraction() {
    return this.count / this.cells.length;
  }

  /** extra(): zusätzliche Sichtweite in Metern (z. B. hoch oben im Flugzeug), nur bei Bedarf abgefragt. */
  update(dt, x, z, extra = null) {
    this.timer += dt;
    if (this.timer >= STEP) {
      this.timer = 0;
      const e = extra ? extra() : 0;
      this.reveal(x, z, RADIUS + (e > 0 ? Math.min(MAX_EXTRA, e) : 0));
    }
    if (this.dirty) {
      this.saveTimer += dt;
      if (this.saveTimer >= SAVE_EVERY) this.save();
    }
  }
}
