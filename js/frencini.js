import { ladeModelle, teilAus } from './ocm.js';
import { ohneReifen } from './reifen.js';
import { Radsatz, felgenAuswahl } from './raeder.js';
import { ohneLeerschild } from './kennzeichen.js';

// Marke Frencini: am Rechner modellierte Autos (tools/auto/skarn.py → export.py → packen.py), die als kompakte
// Datei geladen werden. Beide Modelle teilen sich acht Felgen (Räder und Werkstoff: raeder.js).
// Der untere Heckspoiler ist ein eigenes Teil und stellt sich ab 100 km/h auf.

const DATEI = 'modelle/frencini.ocm';

/** Die acht Felgen (Nummer = Reihenfolge der Entwürfe). */
const FELGEN = [
  { nr: 0, name: 'Gabelspeiche', price: 5000 },
  { nr: 1, name: 'Fünfstern', price: 5500 },
  { nr: 2, name: 'Turbine', price: 6500 },
  { nr: 3, name: 'Kreuzspeiche', price: 8500 },
  { nr: 4, name: 'Klinge', price: 7500 },
  { nr: 5, name: 'Aero', price: 7000 },
  { nr: 6, name: 'Vielspeiche', price: 8000 },
  { nr: 7, name: 'Bronzewabe', price: 12000 }, // aus einer GLB (tools/auto/felge_glb.py), mit eigener Nabenkappe
];
const KLAPPE_AUF = 100;  // km/h (Anzeige): Heckspoiler stellt sich auf …
const KLAPPE_ZU = 75;    // … und legt sich erst darunter wieder an
const KLAPPE_ZEIT = 0.9; // Sekunden

// ---------------------------------------------------------------- Laden

const D = await ladeModelle(DATEI); // null: ohne die Datei läuft das Spiel mit den übrigen Autos
const teil = (name, farbe, skal) => teilAus(D, name, farbe, skal);

// ---------------------------------------------------------------- Modelle

const RAD_B = 0.343;
const RAD_R = 0.41;
const SK = [1 / RAD_B, 1 / RAD_R, 1 / RAD_R];
/** Räder und Reifen der Marke (die Modelldatei enthält noch glatte Reifen: weg damit). kappe6 ist größer und gehört zur Vielspeiche, kappe7 sitzt in der Krone der Bronzewabe. */
const radsatz = () => new Radsatz({
  felgen: FELGEN.map((f) => ohneReifen(teil(`rad${f.nr}`, true, SK), ([r, g, b], q) => (r === 27 && g === 27 && b === 27) || q > 0.95)),
  kappen: ['kappe', 'kappe6', 'kappe7'].map((n) => teil(n, true, SK)), kappeVon: (f) => Math.max(0, f - 5),
  sattelV: teil('sattelV', true, SK), sattelH: teil('sattelH', true, SK), ring: { felge: 0.735, w: 1.01 },
});

const GRUEN = '#0f4a34';
function modell(nr, radsatz, d) {
  const info = D.kopf[`info${nr}`];
  const g = (n, farbe) => teil(`${nr}_${n}`, farbe);
  const [ky, kz, kw] = info.klappe;
  const klappe = g('klappe', false).translate(0, -ky, -kz);
  const [zF, zR] = info.achse;
  const wheels = [];
  for (const s of [1, -1]) for (const z of [zF, zR]) wheels.push({ x: s * 0.8915, z, r: RAD_R, w: RAD_B, front: z > 0 });
  // Fernmodell ohne Klappe hätte ein Loch im Heck: sie ist dort im Lack enthalten (export.py)
  const v = d.versatz || 0; // so viel liegt die Fahrzeugmitte weiter vorn (kürzerer GT)
  return {
    brand: 'Frencini', length: 5.19, width: 2.08,
    seat: { x: 0.39, y: 0.78, z: -0.05 - v }, door: { x: 1.8, z: 0.1 - v }, windowPos: { x: 0.95, y: 1.34, z: 0.05 - v },
    lamps: { hx: 0.67, hy: 0.905, hz: 2.42, tx: 0.74, ty: 0.98, tz: -2.55 },
    engine: 'front', wheelR: RAD_R, base: zF - zR, wheels,
    body: { zF, zR, rF: RAD_R, rR: RAD_R, gap: 0.05, ws: 1.26 - v, rf: 0.4 - v, belt: 1.14, mirror: { x: 1.09, y: 1.2, z: 0.8 - v, root: 0.95 }, ...d.kabine },
    palette: [GRUEN, GRUEN, GRUEN, '#101113', '#e9e8e3', '#5a5e64', '#4a1015', '#13233f', '#6b4a2c'],
    tips: [[0.62, 0.42, -2.62], [-0.62, 0.42, -2.62]],
    hi: { paint: g('nah_lack', false), glass: g('nah_glas', false), trim: ohneLeerschild(g('nah_trim')), lights: g('nah_licht') },
    lo: { paint: g('fern_lack', false), glass: g('fern_glas', false), trim: g('fern_trim'), lights: g('fern_licht') },
    klappe: { geo: klappe, y: ky, z: kz, winkel: kw },
    stoffe: { trim: 'frencini' }, radsatz, felgen: felgenAuswahl(FELGEN, d.serie), wheelStyle: { color: '#93683f' },
    selten: 0.5, // im Verkehr halb so häufig wie die übrigen Modelle
    ...d, name: `Frencini ${d.model}`,
  };
}

/** Fertige Fahrzeugtypen für traffic.js (gleiche Felder wie buildType in cars.js). */
export function frenciniTypen() {
  if (!D) return [];
  const R = radsatz();
  return [
    // Original: flaches Coupé mit Heckdeckel – straff, viel Haftung
    modell(1, R, {
      model: 'Astado', serie: 6, reifen: 'sport', mass: 2050, kabine: { rr: -1.25, re: -2.05 },
      perf: { Pw: 205, aT: 10.2, vmax: 325, brake: 16.5 },
      motor: { cyl: 8, idle: 800, red: 7200, launch: 4000, gears: 8, sub: 0.5, rasp: 0.6, bright: 0.85, box: 'dct' },
      handling: { grip: 25, maxSteer: 0.58, steerRate: 14, yawResp: 19, driftYaw: 1.9, driftHold: 0.9, driftLose: 2.7, slideGrip: 1.6, power: 0, roll: 0.006 },
    }),
    // GT: kompakter Sport-SUV – Radstand 29 cm kürzer, kleines hinteres Fenster, Dachspoiler, Auspuff tief im Heck
    modell(2, R, {
      model: 'Astado GT', serie: 4, reifen: 'suv', mass: 2120, length: 4.77, versatz: 0.205, kabine: { rr: -1.75, re: -2.27 },
      lamps: { hx: 0.67, hy: 0.905, hz: 2.215, tx: 0.74, ty: 0.98, tz: -2.36 }, tips: [[0.636, 0.355, -2.35], [-0.636, 0.355, -2.35]],
      perf: { Pw: 212, aT: 10.4, vmax: 330, brake: 16.5 },
      motor: { cyl: 8, idle: 800, red: 7200, launch: 4000, gears: 8, sub: 0.55, rasp: 0.6, bright: 0.8, box: 'dct' },
      handling: { grip: 24.5, maxSteer: 0.58, steerRate: 13.5, yawResp: 18, driftYaw: 1.9, driftHold: 0.9, driftLose: 2.7, slideGrip: 1.6, power: 0, roll: 0.007 },
    }),
  ];
}

/** Heckspoiler nachführen (kmh = Anzeige). Gibt true zurück, wenn er sich bewegt hat. */
export function bewegeKlappe(c, kmh, dt) {
  if (kmh > KLAPPE_AUF && !c.klappeFest) c.klappeAuf = true;
  else if (kmh < KLAPPE_ZU || c.klappeFest) c.klappeAuf = false;
  const k0 = c.klappe || 0;
  const k = Math.max(0, Math.min(1, k0 + (c.klappeAuf ? dt : -dt) / KLAPPE_ZEIT));
  c.klappe = k;
  return k !== k0;
}
/** weich anlaufender Winkel */
export const klappenWinkel = (t, c) => { const k = c.klappe || 0; return t.klappe.winkel * k * k * (3 - 2 * k); };
