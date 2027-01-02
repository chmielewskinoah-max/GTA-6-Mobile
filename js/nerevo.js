import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ladeModelle, teilAus } from './ocm.js';
import { Radsatz, felgenAuswahl } from './raeder.js';
import { ohneLeerschild } from './kennzeichen.js';

// Marke Nerevo (erfunden, Emblem: Manta von oben). Abisso: Hypercar mit Mittelmotor, am Rechner modelliert
// (tools/auto/zaffiro.py → export_nerevo.py → packen.py). Sieben Felgen und vier Heckflügel zum Wechseln in der Werkstatt.

const FELGEN = [
  { nr: 0, name: 'Kralle', price: 9000 },
  { nr: 1, name: 'Doppel-Y', price: 9000 },
  { nr: 2, name: 'Fünfstern', price: 8000 },
  { nr: 3, name: 'Rennspeiche', price: 8500 },
  { nr: 4, name: 'Geflecht', price: 11000 },
  { nr: 5, name: 'Aero-Carbon', price: 14000 },
  { nr: 6, name: 'Doppel-Y fein', price: 10000 },
];
/** Reihenfolge = Nummer des Flügels in der Modelldatei (fl1 … fl4). */
const FLUEGEL = [
  { name: 'Kreuz (Serie)', price: 0 },
  { name: 'Schwinge', price: 12000 },
  { name: 'Bürzel', price: 9000 },
  { name: 'Ringflügel', price: 16000 },
];
const NACHTBLAU = '#12305f';

const D = await ladeModelle('modelle/nerevo.ocm'); // null: ohne die Datei läuft das Spiel mit den übrigen Autos
const teil = (name, farbe, skal) => teilAus(D, name, farbe, skal);

/** Felgen als Nachrüstung für andere Marken (Radius 1, Breite 1). */
export const nerevoFelgen = (nummern) => (D ? nummern.map((nr) => {
  const { rad } = D.kopf.info;
  const { name, price } = FELGEN[nr];
  return { name, price, geo: teil(`rad${nr}`, true, [1 / rad.b[0], 1 / rad.r[0], 1 / rad.r[0]]) };
}) : []);

/** Fertiger Fahrzeugtyp für traffic.js (gleiche Felder wie buildType in cars.js). */
export function nerevoTypen() {
  if (!D) return [];
  const { achse, rad } = D.kopf.info;
  const mass = (k) => [1 / rad.b[k], 1 / rad.r[k], 1 / rad.r[k]];
  const [V, H] = [mass(0), mass(1)];
  const radsatz = new Radsatz({
    felgen: FELGEN.map((f) => teil(`rad${f.nr}`, true, V)),
    kappen: ['kappe', 'kappe5'].map((n) => teil(n, true, V)), kappeVon: (f) => (f === 5 ? 1 : 0), // die Aero-Scheibe liegt weiter außen
    sattelV: teil('sattelV', true, V), sattelH: teil('sattelH', true, H), ring: { felge: 0.818, w: 1.075 },
  });
  const wheels = [];
  for (const s of [1, -1]) for (const k of [0, 1]) wheels.push({ x: s * rad.x[k], z: achse[k], r: rad.r[k], w: rad.b[k], front: k === 0 });
  const ARTEN = { paint: ['lack', false], glass: ['glas', false], trim: ['trim', true], lights: ['licht', true] };
  /** Karosserie mit Heckflügel nr (1 bis 4) */
  const nah = (nr) => Object.fromEntries(Object.entries(ARTEN).map(([k, [n, farbe]]) => {
    const L = [`nah_${n}`, `fl${nr}_nah_${n}`].filter((q) => D.kopf.teile[q]).map((q) => (k === 'trim' ? ohneLeerschild(teil(q, farbe)) : teil(q, farbe)));
    return [k, L.length > 1 ? mergeGeometries(L) : L[0]];
  }));
  const typ = {
    name: 'Nerevo Abisso', brand: 'Nerevo', model: 'Abisso', length: 4.73, width: 2.06, mass: 1380,
    seat: { x: 0.36, y: 0.2, z: -0.16 }, door: { x: 1.75, z: 0.15 }, windowPos: { x: 0.8, y: 0.98, z: 0.1 },
    lamps: { hx: 0.66, hy: 0.66, hz: 1.86, tx: 0.7, ty: 0.79, tz: -2.17 },
    engine: 'mid', wheelR: rad.r[1], base: achse[0] - achse[1], wheels,
    body: { zF: achse[0], zR: achse[1], rF: rad.r[0], rR: rad.r[1], gap: 0.03, ws: 1.2, rf: 0.36, rr: -0.35, re: -0.98, belt: 0.79, mirror: { x: 0.95, y: 0.915, z: 0.94, root: 0.7 } },
    palette: [NACHTBLAU, NACHTBLAU, NACHTBLAU, '#111214', '#e6e6e2', '#5c1418', '#0f4a4c', '#6e7378', '#8a4a16'],
    tips: [[0.078, 0.52, -2.37], [-0.078, 0.52, -2.37], [0, 0.415, -2.37]],
    // V12 hinter den Sitzen: leicht, viel Abtrieb, das schnellste Auto in Kurven
    perf: { Pw: 392, aT: 11.2, vmax: 405, brake: 18.5 },
    motor: { cyl: 12, idle: 950, red: 8900, launch: 4400, gears: 7, sub: 0.24, rasp: 0.55, bright: 1.15, box: 'dct' },
    handling: { grip: 29.5, maxSteer: 0.59, steerRate: 16, yawResp: 23, driftYaw: 2.1, driftHold: 0.8, driftLose: 2.3, slideGrip: 1.2, power: 0.25, roll: 0.003 },
    hi: nah(1),
    lo: Object.fromEntries(Object.entries(ARTEN).map(([k, [n, farbe]]) => [k, teil(`fern_${n}`, farbe)])),
    stoffe: { trim: 'frencini' }, radsatz, reifen: 'sport', serie: 6, felgen: felgenAuswahl(FELGEN, 6), wheelStyle: { color: '#93683f' },
    spoiler: FLUEGEL,
    selten: 0.3, // sehr selten im Verkehr
  };
  // Werkstatt: das eigene Modell eines umgebauten Autos (damage.js) nimmt statt des Serienflügels einen anderen
  const formen = new Map();
  typ.mitSpoiler = (stufe) => {
    if (!stufe) return typ;
    if (!formen.has(stufe)) formen.set(stufe, Object.assign(Object.create(typ), { hi: nah(stufe + 1), dmgInfo: null }));
    return formen.get(stufe);
  };
  return [typ];
}
