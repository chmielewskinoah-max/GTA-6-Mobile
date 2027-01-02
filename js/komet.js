import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ladeGlb, gruppen } from './glb.js';
import { Radsatz, felgenAuswahl } from './raeder.js';

// Marke Perihel (erfunden, Wappen: galoppierendes Pferd, tools/auto/perihel_wappen.py): Heckmotor-Coupé mit Sechszylinder-Boxer und Heckantrieb in zwei Fassungen.
// Komet GT mit Schwanenhals-Flügel; Komet GT RS mit großem Flügel, Carbon und Luftöffnungen (tools/auto/komet_rs.py: Lack und Anbauteile, der Rest kommt vom GT).
// Das Grundmodell kommt vom Nutzer; Front, Leuchten, Heck und Zeichen sind neu gebaut (tools/auto/komet_glb.py → glb_packen.mjs).

const [D, R] = await Promise.all([ladeGlb('modelle/komet.glb'), ladeGlb('modelle/komet-rs.glb')]);

const CARBON = new THREE.Color(0.0056, 0.006, 0.0075); // dunkler als bei den anderen Marken (Wunsch)

/** Fertiger Fahrzeugtyp für traffic.js. fremd: Felgen anderer Marken als Nachrüstung [{ name, price, geo }]. */
export function kometTypen(fremd = []) {
  if (!D) return [];
  const [auto, ferne] = D.scenes;
  const { vl: V, hl: H } = auto.userData.raeder;
  const o = (name) => auto.getObjectByName(name);
  const satz = (name, rad, m) => gruppen([o(`${name}_${rad}`)], { bezug: o(`rad_${rad}`), skal: [1 / m.b, 1 / m.r, 1 / m.r], alles: true }).trim;

  let serie = null; // Serienfarbe der Felgen: dunkles Titan
  o('felge_vl').traverse((k) => { if (k.isMesh && k.material.name === 'felge') serie = k.material.color; });
  const nachruest = fremd.map((f) => {
    const g = f.geo.clone();
    const a = g.attributes.color.array;
    for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - 0.3) < 0.02 && Math.abs(a[i + 1] - 0.145) < 0.02) serie.toArray(a, i); // Bronze → Titan
    return g;
  });
  const radsatz = new Radsatz({
    felgen: [satz('felge', 'vl', V), ...nachruest], kappen: [satz('kappe', 'vl', V)], farbton: [serie.r, serie.g],
    sattelV: satz('sattel', 'vl', V), sattelH: satz('sattel', 'hl', H), ring: { felge: 0.8, w: 1.02 },
  });
  const felgen = felgenAuswahl([{ nr: 0, name: 'Komet-Doppelspeiche', price: 7500 }, ...fremd.map((f, i) => ({ nr: i + 1, name: f.name, price: f.price }))], 0);

  const wheels = [];
  for (const s of [1, -1]) for (const [m, front] of [[V, true], [H, false]]) wheels.push({ x: s * m.mitte[0], z: m.mitte[2], r: m.r, w: m.b, front });

  const rumpf = gruppen([o('karosserie'), o('wappen')]);
  const fluegel = gruppen([o('fluegel')]);
  const plus = (a, b) => ({ ...a, ...Object.fromEntries(Object.entries(b).map(([k, g]) => [k, a[k] ? mergeGeometries([a[k], g]) : g])) });

  const typ = {
    name: 'Perihel Komet GT', brand: 'Perihel', model: 'Komet GT', length: 4.78, width: 1.98, mass: 1435,
    seat: { x: 0.33, y: 0.27, z: 0.0 }, door: { x: 1.7, z: 0.25 }, windowPos: { x: 0.8, y: 0.98, z: 0.15 },
    lamps: { hx: 0.72, hy: 0.7, hz: 1.78, tx: 0.55, ty: 0.78, tz: -2.2 },
    engine: 'rear', wheelR: V.r, base: V.mitte[2] - H.mitte[2], wheels,
    body: { zF: V.mitte[2], zR: H.mitte[2], rF: V.r, rR: H.r, gap: 0.04, ws: 1.0, rf: 0.2, rr: -0.75, re: -1.65, belt: 0.86, mirror: { x: 0.92, y: 0.9, z: 0.35, root: 0.8 } },
    palette: ['#1b4a9c', '#1b4a9c', '#e8e8e4', '#c8102e', '#f2c300', '#2c7a4b', '#8d9299', '#141518'],
    tips: [[0.09, 0.29, -2.3], [-0.09, 0.29, -2.3]],
    // Sechszylinder-Boxer im Heck: dreht hoch, viel Grip in der Kurve, beim Gaswegnehmen drückt das Heck leicht nach
    perf: { Pw: 292, aT: 10.4, vmax: 320, brake: 18.2 },
    motor: { cyl: 6, idle: 950, red: 9000, launch: 5200, gears: 7, sub: 0.24, rasp: 0.8, bright: 1.15, box: 'dct' },
    handling: { grip: 27.5, maxSteer: 0.61, steerRate: 17, yawResp: 23, driftYaw: 2.2, driftHold: 0.8, driftLose: 2.3, slideGrip: 1.3, power: 0.22, roll: 0.0035 },
    hi: plus(rumpf, fluegel), lo: gruppen([ferne]),
    stoffe: { trim: 'frencini' }, radsatz, reifen: 'sport', serie: 0, felgen, felgeVerkehr: 1, wheelStyle: { color: '#3e3f43' },
    spoiler: [{ name: 'Schwanenhals-Flügel (Serie)', price: 0 }], spoilerFest: true, // jede Fassung hat nur ihren eigenen Flügel, die Werkstatt bietet keinen an
    selten: 0.6,
  };
  if (!R) return [typ];

  // GT RS: Lack und Anbauteile aus der eigenen Datei, Schweller und Frontlippe werden Carbon
  const teile = gruppen([R.scenes[0]]);
  const trim = rumpf.trim.clone();
  const p = trim.attributes.position;
  const c = trim.attributes.color;
  for (let i = 0; i < p.count; i++) {
    const [x, y, z] = [Math.abs(p.getX(i)), p.getY(i), p.getZ(i)];
    if ((x > 0.6 && y < 0.2 && Math.abs(z) < 0.86) || (y < 0.13 && z > 1.55)) c.setXYZ(i, CARBON.r, CARBON.g, CARBON.b);
  }
  const rs = {
    ...typ, name: 'Perihel Komet GT RS', model: 'Komet GT RS', mass: 1450,
    palette: ['#4b545d', '#4b545d', '#dcd9c2', '#4d5238', '#e8e8e4', '#1b4a9c', '#c8102e', '#141518'],
    // Mehr Leistung und viel mehr Abtrieb: klebt in Kurven, dafür bremst der große Flügel das Höchsttempo
    perf: { Pw: 312, aT: 11.2, vmax: 300, brake: 20.4 },
    motor: { ...typ.motor, rasp: 0.88, bright: 1.2 },
    handling: { ...typ.handling, grip: 32, yawResp: 25, driftHold: 0.74, driftLose: 2.6, slideGrip: 1.36, roll: 0.0028 },
    hi: { ...rumpf, paint: teile.paint, trim: mergeGeometries([trim, teile.trim]) }, lo: gruppen([R.scenes[1]]),
    spoiler: [{ name: 'Zweistufiger RS-Flügel (Serie)', price: 0 }],
    selten: 0.3,
  };
  return [typ, rs];
}
