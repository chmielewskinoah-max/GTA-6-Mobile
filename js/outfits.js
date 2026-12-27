import { START, OUTFITS } from './figur.js';

// Aussehen der Spielfigur: Outfit (Kleiderschrank in der Wohnung), Frisur, Bart, Farben …
// Wird auf dem Gerät gespeichert.

const LS = 'opencity.figur.v1';

export function loadLook() {
  const look = { ...START, gesicht: {}, koerper: {} };
  try {
    const s = JSON.parse(localStorage.getItem(LS)) || {};
    for (const k of Object.keys(START)) if (typeof s[k] === typeof START[k]) look[k] = s[k];
  } catch { /* privater Modus oder kaputter Eintrag */ }
  if (!OUTFITS.some(([id]) => id === look.outfit)) look.outfit = START.outfit;
  return look;
}

export function saveLook(look) {
  try { localStorage.setItem(LS, JSON.stringify(look)); } catch { /* egal */ }
}

export class Outfits {
  constructor(player) {
    this.player = player;
    this.busy = false;
  }

  /** Nächstes Outfit anziehen; gibt den Anzeigetext zurück (oder null, solange noch umgezogen wird). */
  async next() {
    const fig = this.player.fig;
    if (!fig || this.busy) return null;
    this.busy = true;
    try {
      const i = (OUTFITS.findIndex(([id]) => id === fig.look.outfit) + 1) % OUTFITS.length;
      await fig.wear(OUTFITS[i][0]);
      saveLook(fig.look);
      this.player.happy(3);
      return `${OUTFITS[i][1]} (${i + 1}/${OUTFITS.length})`;
    } finally { this.busy = false; }
  }
}
