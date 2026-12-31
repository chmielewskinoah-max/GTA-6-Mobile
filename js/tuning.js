import * as THREE from 'three';
import { ACCEL_SCALE, SPEED_DISPLAY } from './traffic.js';

// Auto-Upgrades (Werkstatt): Teile, Stufen, Preise und Wirkung.
// Leistungsteile kosten einen Anteil vom Listenpreis des Autos, Optik hat feste Preise.
// Gespeichert wird je eigenem Fahrzeug in garage.js (v.up).

/**
 * Teile mit Stufen: 0 (Serie) bis höchstens 3. share = Anteil vom Listenpreis je Stufe.
 * tab: Bereich im Werkstatt-Menü ('sound' | 'guard', ohne = Leistung).
 */
export const PERF_PARTS = [
  {
    key: 'engine', name: 'Motor', icon: '⚙️', share: [0, 0.04, 0.08, 0.14],
    levels: ['Serie', 'Stufe 1', 'Stufe 2', 'Stufe 3'],
    info: ['Werkszustand', '+8 % Leistung', '+16 % Leistung', '+25 % Leistung, mehr Spitze'],
  },
  {
    key: 'turbo', name: 'Turbo', icon: '🌀', share: [0, 0.05, 0.09, 0.15],
    levels: ['Ohne', 'Stufe 1', 'Stufe 2', 'Stufe 3'],
    info: ['Kein Turbo', 'Mehr Schub beim Beschleunigen', 'Kräftiger Ladedruck', 'Maximaler Ladedruck'],
  },
  {
    key: 'brakes', name: 'Bremsen', icon: '🛑', share: [0, 0.02, 0.04, 0.07],
    levels: ['Serie', 'Sport', 'Rennsport', 'Keramik'],
    info: ['Werkszustand', '+10 % Bremskraft', '+20 % Bremskraft', '+30 % Bremskraft'],
  },
  {
    key: 'tires', name: 'Reifen & Fahrwerk', icon: '🛞', share: [0, 0.03, 0.06, 0.1],
    levels: ['Serie', 'Sport', 'Semi-Slick', 'Rennfahrwerk'],
    info: ['Werkszustand', 'Mehr Grip, straffer', 'Viel Grip, rutscht weniger', 'Maximaler Grip, auch auf Schnee'],
  },
  // --- Klang (eigener Bereich im Menü, keine Wirkung auf die Fahrwerte)
  {
    key: 'exhaust', tab: 'sound', name: 'Auspuffanlage', icon: '🔊', share: [0, 0.025, 0.055],
    levels: ['Serie', 'Sport', 'Rennanlage'],
    info: ['Werkszustand', 'Tiefer und lauter, Pops kräftiger', 'Offen und brachial, Pops am kräftigsten'],
  },
  {
    key: 'pops', tab: 'sound', name: 'Pops & Bangs', icon: '💥', share: [0, 0.008, 0.016, 0.03], software: true,
    levels: ['Ohne', 'Dezent', 'Sport', 'Brachial'],
    info: [
      'Keine Software – der Auspuff bleibt beim Gaswegnehmen ruhig',
      'Leises Blubbern beim Gaswegnehmen und Runterschalten',
      'Kräftiges Knattern, Schlag beim Hochschalten, ab und zu eine Flamme',
      'Tiefe, laute Knaller mit Flammen – auch am Launch-Begrenzer',
    ],
  },
  // --- Schutz (eigener Bereich, zusammen mit der Vollkasko; Wirkung in damage.js über c.guard)
  {
    key: 'armor', tab: 'guard', name: 'Karosserieschutz', icon: '🛡️', share: [0, 0.04, 0.08, 0.14],
    levels: ['Ohne', 'Verstärkt', 'Rallye', 'Panzerung'],
    info: [
      'Kein Schutz – das Auto nimmt normalen Schaden',
      '25 % weniger Schaden, kleinere Dellen',
      '45 % weniger Schaden, Teile halten länger',
      '65 % weniger Schaden, auch bei Beschuss und Explosionen',
    ],
  },
];

// Wirkung je Stufe
const ENGINE_P = [1, 1.08, 1.16, 1.25];   // Leistung
const ENGINE_V = [1, 1.03, 1.06, 1.1];    // Höchstgeschwindigkeit
const TURBO = [0, 0.1, 0.18, 0.28];       // zusätzlicher Schub bei vollem Ladedruck
const BRAKE = [1, 1.1, 1.2, 1.3];
const TIRE_G = [1, 1.08, 1.16, 1.25];     // Kurvenhaftung
const TIRE_T = [1, 1.04, 1.08, 1.12];     // Traktion beim Anfahren
const TIRE_SNOW = [1, 0.85, 0.72, 0.6];   // so viel vom Haftungsverlust auf Schnee bleibt
const TIRE_ROLL = [1, 0.8, 0.65, 0.5];    // Seitenneigung (straffer)
const TIRE_CATCH = [1, 1.1, 1.2, 1.3];    // Drift fängt sich schneller
const GUARD = [1, 0.75, 0.55, 0.35];      // so viel vom Schaden kommt noch durch (Karosserieschutz)

/** Lackarten (Preis fest). */
export const FINISHES = [
  { key: 'gloss', name: 'Glanz', price: 0 },
  { key: 'metallic', name: 'Metallic', price: 4000 },
  { key: 'matte', name: 'Matt', price: 6000 },
  { key: 'pearl', name: 'Perleffekt', price: 9000 },
];
export const PAINT_COST = 2500;  // neue Farbe
export const ROOF_COST = 3500;   // Dach in Zweitfarbe
export const PLATE_COST = 400;   // anderes Kennzeichen-Design
export const PLATE_TEXT_COST = 1500; // Wunschtext auf dem Kennzeichen

export const RIMS = [
  { name: 'Serie', price: 0 },
  { name: 'Fünfspeichen', price: 3000, style: { type: 'single', spokes: 5, width: 0.15 } },
  { name: 'Vielspeichen', price: 4500, style: { type: 'single', spokes: 12, width: 0.045 } },
  { name: 'Turbine', price: 5500, style: { type: 'turbine', spokes: 14 } },
  { name: 'Y-Speichen', price: 6000, style: { type: 'y', spokes: 5 } },
  { name: 'Tiefbett', price: 7500, style: { type: 'double', spokes: 6, rim: 0.8, lip: '#e2e4e8' } },
];
/** Felgen, die zu einem Modell passen (die am Rechner modellierten Autos haben eigene). */
export const rimsOf = (t) => t?.felgen || RIMS;
const MAX_RIM = 15; // höchster Platz, den ein Spielstand haben darf (die längste Liste hat 8 Felgen)
export const RIM_COLORS = [
  { name: 'Silber', hex: '#c9ccd1' },
  { name: 'Schwarz', hex: '#1b1c1f' },
  { name: 'Gunmetal', hex: '#4a4f57' },
  { name: 'Gold', hex: '#c9a13b' },
  { name: 'Bronze', hex: '#8a5a32' },
  { name: 'Weiß', hex: '#eeeeea' },
  { name: 'Rot', hex: '#b3161d' },
];
export const RIM_COLOR_COST = 1500;

export const SPOILERS = [
  { name: 'Serie', price: 0 },
  { name: 'Abrisskante', price: 2500 },
  { name: 'Heckflügel', price: 5000 },
  { name: 'GT-Flügel', price: 9000 },
];
/** Heckflügel, die zu einem Modell passen (der Nerevo hat eigene, gleich viele). */
export const spoilersOf = (t) => t?.spoiler || SPOILERS;
export const LOWERING = [
  { name: 'Serie', price: 0, drop: 0 },
  { name: '−3 cm', price: 2000, drop: 0.03 },
  { name: '−6 cm', price: 4000, drop: 0.06 },
];
export const TINTS = [
  { name: 'Klar', price: 0 },
  { name: 'Leicht', price: 800 },
  { name: 'Mittel', price: 1200 },
  { name: 'Limousine', price: 1600 },
];
export const NEON_COLORS = [
  { name: 'Blau', hex: '#2f7bff' },
  { name: 'Türkis', hex: '#19e0e0' },
  { name: 'Grün', hex: '#2bff6a' },
  { name: 'Lila', hex: '#9b45ff' },
  { name: 'Pink', hex: '#ff3fb4' },
  { name: 'Rot', hex: '#ff2b2b' },
  { name: 'Gelb', hex: '#ffd21f' },
  { name: 'Weiß', hex: '#f4f6ff' },
];
export const NEON_COST = 3500;

/** Upgrade-Stand eines Fahrzeugs mit gültigen Werten (fehlende = Serie). */
export function normUp(u) {
  const o = u && typeof u === 'object' ? u : {};
  const lvl = (v, max) => (Number.isInteger(v) && v >= 0 && v <= max ? v : 0);
  const hex = (v) => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : null);
  return {
    engine: lvl(o.engine, 3),
    turbo: lvl(o.turbo, 3),
    brakes: lvl(o.brakes, 3),
    tires: lvl(o.tires, 3),
    exhaust: lvl(o.exhaust, 2),
    pops: lvl(o.pops, 3),
    armor: lvl(o.armor, 3),
    finish: FINISHES.some((f) => f.key === o.finish) ? o.finish : 'gloss',
    roof: hex(o.roof),
    rims: lvl(o.rims, MAX_RIM),
    rimColor: hex(o.rimColor),
    spoiler: lvl(o.spoiler, SPOILERS.length - 1),
    lower: lvl(o.lower, LOWERING.length - 1),
    tint: lvl(o.tint, TINTS.length - 1),
    neon: hex(o.neon),
  };
}

/** Preis einer Leistungsstufe (auf 100 $ gerundet). */
export function perfPrice(part, level, listPrice) {
  const p = PERF_PARTS.find((q) => q.key === part);
  if (!p || !level) return 0;
  return Math.round((listPrice * p.share[level]) / 100) * 100;
}

/**
 * Fahrwerte mit Upgrades (null = alles Serie). Wird am Auto abgelegt (traffic.js liest
 * c.perfT / c.handT / c.turbo / c.snowK).
 */
export function tuneFor(t, up) {
  if (!up || !(up.engine || up.turbo || up.brakes || up.tires)) return null;
  const P = t.perf;
  const H = t.handling;
  const e = up.engine;
  const r = up.tires;
  return {
    perf: { ...P, Pw: P.Pw * ENGINE_P[e], aT: P.aT * TIRE_T[r], vmax: P.vmax * ENGINE_V[e], brake: P.brake * BRAKE[up.brakes] },
    handling: { ...H, grip: H.grip * TIRE_G[r], latK: TIRE_G[r], roll: H.roll * TIRE_ROLL[r], driftLose: H.driftLose * TIRE_CATCH[r] },
    turbo: TURBO[up.turbo],
    snowK: TIRE_SNOW[r],
  };
}

/** Schub des eingebauten Turbos (0 = keiner). */
export function turboOf(up) {
  return TURBO[up.turbo];
}

/** Upgrades (Fahrwerte, Klang und Schutz) an einen Welt-Datensatz hängen bzw. entfernen. */
export function applyTune(c, t, up) {
  const T = tuneFor(t, up);
  c.perfT = T ? T.perf : null;
  c.handT = T ? T.handling : null;
  c.turbo = T ? T.turbo : 0;
  c.snowK = T ? T.snowK : 1;
  if (!c.turbo) c.boost = 0;
  c.sys = up?.exhaust || 0;
  c.pops = up?.pops || 0;
  c.guard = GUARD[up?.armor || 0];
}

/**
 * Beschleunigung auf dem Tacho (s) bis 100 und 200 km/h – wie in traffic.js gerechnet
 * (Traktion, Leistung, Luftwiderstand; Turbo mit vollem Ladedruck).
 */
export function sprintTimes(P, turbo = 0) {
  const vdMax3 = (P.vmax / 3.6) ** 3;
  let v = 0;
  let t = 0;
  let t100 = null;
  const dt = 0.01;
  while (t < 60) {
    const vd = Math.max(v * SPEED_DISPLAY, 0.5);
    const drag = (P.Pw * vd * vd) / vdMax3 / ACCEL_SCALE;
    const a = Math.max(0, Math.min(P.aT, (P.Pw * (1 + turbo)) / vd) / ACCEL_SCALE - drag);
    if (a < 0.05) break;
    v += a * dt;
    t += dt;
    const kmh = v * 3.6 * SPEED_DISPLAY;
    if (t100 === null && kmh >= 100) t100 = t;
    if (kmh >= 200) return { t100, t200: t };
  }
  return { t100, t200: null };
}

// ---------------------------------------------------------------- Reparatur

/** Wie stark ist das Auto beschädigt? 0 = heil, ~1 = schwer beschädigt. */
export function damageAmount(D) {
  if (!D || D.dead) return 0;
  let f = Math.max(0, 100 - D.hp) / 100;
  for (let p = 1; p < D.partState.length; p++) f += D.partState[p] === 2 ? 0.06 : D.partState[p] === 1 ? 0.03 : 0;
  for (const s of D.pane) f += s === 2 ? 0.02 : s === 1 ? 0.01 : 0;
  for (const s of D.tire) f += s === 2 ? 0.06 : s === 1 ? 0.03 : 0;
  for (const s of D.light) f += s ? 0.01 : 0;
  f += Math.min(0.1, D.dents.length * 0.004);
  if (D.fire > 0) f += 0.15;
  f += (D.burn || 0) * 0.3;
  return f;
}

/** Braucht das Auto eine Reparatur? */
export function needsRepair(D) {
  return damageAmount(D) > 0.004;
}

/** Reparaturpreis nach Schaden und Listenpreis (auf 50 $ gerundet). */
export function repairCost(D, listPrice) {
  const f = damageAmount(D);
  if (f <= 0.004) return 0;
  return Math.round((150 + listPrice * 0.05 * Math.min(1.5, f)) / 50) * 50;
}

/** Kurze Schadensliste für die Anzeige. */
export function damageList(D) {
  const out = [];
  if (!D) return out;
  const n = (arr, v) => arr.reduce((s, x) => s + (x === v ? 1 : 0), 0);
  if (D.fire > 0) out.push('Motorbrand');
  if (D.eng < 0.7) out.push('Motor angeschlagen');
  const lost = n(D.partState, 2);
  const loose = n(D.partState, 1);
  if (lost) out.push(`${lost} Teil${lost > 1 ? 'e' : ''} abgerissen`);
  if (loose) out.push(`${loose} Teil${loose > 1 ? 'e' : ''} lose`);
  const panes = D.pane.reduce((s, x) => s + (x ? 1 : 0), 0);
  if (panes) out.push(`${panes} Scheibe${panes > 1 ? 'n' : ''} kaputt`);
  const tires = D.tire.reduce((s, x) => s + (x ? 1 : 0), 0);
  if (tires) out.push(`${tires} Reifen platt`);
  const lights = D.light.reduce((s, x) => s + (x ? 1 : 0), 0);
  if (lights) out.push(`${lights} Leuchte${lights > 1 ? 'n' : ''} kaputt`);
  if (D.dents.length) out.push(D.dents.length > 6 ? 'Viele Dellen' : 'Dellen');
  return out;
}

const _c = new THREE.Color();
/** Farbe heller/dunkler (für Vorschau-Knöpfe). */
export function shade(hex, k) {
  _c.set(hex).multiplyScalar(k);
  return `#${_c.getHexString()}`;
}
