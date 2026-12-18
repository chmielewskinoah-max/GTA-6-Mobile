// Spawnpunkt: Dort beginnt das Spiel (und auf Wunsch geht es nach dem Tod dort weiter).
// Auf der großen Karte an einer schon erkundeten Stelle festlegen; ohne eigenen Punkt: Skidorf.
// Wird im Browser gespeichert (localStorage), wie Einstellungen und Garage.

const STORAGE_KEY = 'opencity.spawnpoint.v1';

/** Standard: Dorfplatz im Skidorf, Blick nach Westen zu Kapelle, Pisten und Liften. */
export const DEFAULT_SPAWN = Object.freeze({ x: -1769, z: 16, name: 'Skidorf', heading: -Math.PI / 2, isDefault: true });

export class SpawnPoint {
  constructor() {
    this.custom = null;
    try {
      const s = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (s && Number.isFinite(s.x) && Number.isFinite(s.z)) {
        this.custom = { x: s.x, z: s.z, name: typeof s.name === 'string' && s.name ? s.name : 'Eigener Punkt', heading: Number.isFinite(s.heading) ? s.heading : Math.PI };
      }
    } catch {
      // privater Modus o. Ä. – dann gilt der Standard
    }
  }

  /** Aktueller Spawnpunkt { x, z, name, heading } (eigener oder Skidorf). */
  get point() {
    return this.custom || DEFAULT_SPAWN;
  }

  /** Eigenen Spawnpunkt setzen (Blick nach Norden = auf der Karte nach oben). */
  set(x, z, name = 'Eigener Punkt', heading = Math.PI) {
    this.custom = { x, z, name, heading };
    this.save();
  }

  /** Zurück zum Standard (Skidorf). */
  reset() {
    this.custom = null;
    this.save();
  }

  save() {
    try {
      if (this.custom) localStorage.setItem(STORAGE_KEY, JSON.stringify(this.custom));
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Speichern nicht möglich – gilt trotzdem für diese Sitzung
    }
  }
}
