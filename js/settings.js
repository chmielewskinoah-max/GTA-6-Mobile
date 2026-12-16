// Einstellungen: hier neue Optionen eintragen – das Menü baut die Regler automatisch.
// Werte werden im Browser gespeichert (localStorage), falls verfügbar.

export const SETTINGS = [
  {
    id: 'volume',
    label: 'Lautstärke',
    hint: 'Motorsound. Ganz links: aus. Auf iPhone/iPad erst nach dem ersten Tippen hörbar (und nicht im Stumm-Modus).',
    type: 'range',
    min: 0,
    max: 100,
    step: 5,
    default: 70,
    format: (v) => (v === 0 ? 'Aus' : `${v} %`),
  },
  {
    id: 'npcDensity',
    label: 'Fußgänger',
    hint: 'Ganz links: aus. Weniger Fußgänger = mehr FPS.',
    type: 'range',
    min: 0,
    max: 100,
    step: 5,
    default: 50,
    format: (v) => (v === 0 ? 'Aus' : `${v} %`),
  },
  {
    id: 'trafficDensity',
    label: 'Verkehr',
    hint: 'Fahrende Autos. Ganz links: aus. Parkende Autos bleiben stehen.',
    type: 'range',
    min: 0,
    max: 100,
    step: 5,
    default: 50,
    format: (v) => (v === 0 ? 'Aus' : `${v} %`),
  },
  {
    id: 'viewDistance',
    label: 'Sichtweite',
    hint: 'Wie weit man ins Umland sieht. Weniger = mehr FPS, vor allem außerhalb der Stadt.',
    type: 'range',
    min: 250,
    max: 1500,
    step: 50,
    default: 600,
    format: (v) => `${v} m`,
  },
  {
    id: 'steerLimit',
    label: 'Lenkbegrenzung bei Tempo',
    hint: 'Wie stark der Lenkeinschlag bei hoher Geschwindigkeit begrenzt wird. Weniger = schärfer lenken bei Tempo, 100 % = sehr stabil.',
    type: 'range',
    min: 30,
    max: 100,
    step: 5,
    default: 80,
    format: (v) => `${v} %`,
  },
  {
    id: 'dayCycle',
    label: 'Tageszyklus',
    hint: 'An: 24 Stunden vergehen in 10 Minuten. Aus: die Uhrzeit bleibt stehen.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'timeOfDay',
    label: 'Tageszeit',
    hint: 'Springt sofort zur gewählten Tageszeit.',
    type: 'choice',
    options: [
      { value: 'morning', label: 'Morgen' },
      { value: 'noon', label: 'Mittag' },
      { value: 'evening', label: 'Abend' },
      { value: 'night', label: 'Nacht' },
    ],
    default: 'evening',
  },
  {
    id: 'driveControls',
    label: 'Fahrzeug-Steuerung',
    hint: 'Tasten: Gas-/Bremspedal und Lenkpfeile. Schieberegler: links hoch = Gas, runter = Bremse; rechts zur Seite schieben = lenken.',
    type: 'choice',
    options: [
      { value: 'buttons', label: 'Tasten' },
      { value: 'sliders', label: 'Schieberegler' },
    ],
    default: 'buttons',
  },
  {
    id: 'pedalLayout',
    label: 'Gas und Bremse',
    hint: 'Nur bei Tasten-Steuerung: Reihenfolge der Pedale unten links. „Gas rechts“ = Bremse links, Gas rechts daneben – wie im echten Auto.',
    type: 'choice',
    options: [
      { value: 'gasLeft', label: 'Gas links' },
      { value: 'gasRight', label: 'Gas rechts' },
    ],
    default: 'gasLeft',
  },
  {
    id: 'swipeButtons',
    label: 'Tasten wechseln durch Wischen',
    hint: 'Nur bei Tasten-Steuerung: Finger von Gas zur Bremse (oder von links nach rechts) ziehen, ohne loszulassen – die Taste unter dem Finger gilt.',
    type: 'toggle',
    default: true,
  },
  {
    id: 'damageLevel',
    label: 'Schaden',
    hint: 'Wie viel Autos (und du darin) aushalten. Robust: steckt sehr viel weg. Mittel: etwa 6–7 schwere Unfälle; frontal mit über 170 km/h ist tödlich.',
    type: 'choice',
    options: [
      { value: 'robust', label: 'Robust' },
      { value: 'medium', label: 'Mittel' },
      { value: 'realistic', label: 'Realistisch' },
    ],
    default: 'medium',
  },
  {
    id: 'respawn',
    label: 'Wiedereinstieg nach dem Tod',
    hint: 'Wo du nach dem Tod weitermachst (kann auf dem Todesbildschirm auch direkt gewählt werden).',
    type: 'choice',
    options: [
      { value: 'city', label: 'Stadt' },
      { value: 'near', label: 'Unfallort' },
      { value: 'random', label: 'Zufällig' },
    ],
    default: 'near',
  },
  {
    id: 'minimap',
    label: 'Minimap',
    hint: 'Karte oben links: dreht sich mit der Kamera und zoomt beim schnellen Fahren heraus.',
    type: 'choice',
    options: [
      { value: 'round', label: 'Rund' },
      { value: 'square', label: 'Quadratisch' },
      { value: 'off', label: 'Aus' },
    ],
    default: 'round',
  },
  {
    id: 'minimapSize',
    label: 'Größe der Minimap',
    hint: 'Größer = mehr Details und etwas mehr Umgebung.',
    type: 'range',
    min: 60,
    max: 160,
    step: 5,
    default: 100,
    format: (v) => `${v} %`,
  },
  {
    id: 'uiScale',
    label: 'Größe der Steuerung',
    hint: 'Joystick und Buttons größer oder kleiner machen.',
    type: 'range',
    min: 60,
    max: 160,
    step: 5,
    default: 100,
    format: (v) => `${v} %`,
  },
  {
    id: 'fpsCounter',
    section: 'Grafik / Performance',
    label: 'FPS-Anzeige',
    hint: 'Klein oben rechts unter dem Kontostand: Bilder pro Sekunde (grün ab 50, gelb ab 28, rot darunter). „Details“ zeigt zusätzlich die Bildzeit, das langsamste Bild und die Rechenzeit des Prozessors pro Bild (in ms). Kostet selbst praktisch nichts.',
    type: 'choice',
    options: [
      { value: 'off', label: 'Aus' },
      { value: 'fps', label: 'An' },
      { value: 'detail', label: 'Details' },
    ],
    default: 'off',
  },
];

const STORAGE_KEY = 'opencity.settings.v1';

export class Settings {
  constructor() {
    this.values = Object.fromEntries(SETTINGS.map((s) => [s.id, s.default]));
    this.listeners = {};
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      for (const s of SETTINGS) {
        if (typeof saved[s.id] === typeof s.default) this.values[s.id] = saved[s.id];
      }
    } catch {
      // privater Modus o. Ä. – Standardwerte verwenden
    }
  }

  get(id) {
    return this.values[id];
  }

  set(id, value) {
    this.values[id] = value;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values));
    } catch {
      // Speichern nicht möglich – Wert gilt trotzdem für diese Sitzung
    }
    (this.listeners[id] || []).forEach((fn) => fn(value));
  }

  /** Ruft fn sofort mit dem aktuellen Wert und bei jeder Änderung auf. */
  watch(id, fn) {
    (this.listeners[id] ||= []).push(fn);
    fn(this.values[id]);
  }
}
