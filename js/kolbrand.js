import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ladeGlb, gruppen } from './glb.js';
import { Radsatz, felgenAuswahl } from './raeder.js';
import { ohneLeerschild } from './kennzeichen.js';

// Marke Kolbrand (erfunden, Emblem: geschliffener Stein). Turmalin: V10-Mittelmotor-Coupé mit Allradantrieb. Das Modell kommt vom
// Nutzer als FBX; Logos und Schriftzüge sind entfernt, die Polygone verringert (tools/auto/fbx_glb.py → glb_packen.mjs).

const D = await ladeGlb('modelle/turmalin.glb');

/** Heckflügel in der Werkstatt: der aus der Datei, umgeformt. */
const FLUEGEL = [
  { name: 'Carbonflügel (Serie)', price: 0 },
  { name: 'Ohne Flügel', price: 1500 },
  { name: 'Flügel in Wagenfarbe', price: 4000 },
  { name: 'Hoher Flügel', price: 9000 },
];

/** Fertiger Fahrzeugtyp für traffic.js. fremd: Felgen anderer Marken als Nachrüstung [{ name, price, geo }]. */
export function kolbrandTypen(fremd = []) {
  if (!D) return [];
  const [auto, ferne] = D.scenes;
  const masse = auto.userData.raeder;
  const o = (name) => auto.getObjectByName(name);
  const satz = (name, rad, m) => gruppen([o(`${name}_${rad}`)], { bezug: o(`rad_${rad}`), skal: [1 / m.b, 1 / m.r, 1 / m.r], alles: true }).trim;
  const [V, H] = [masse.vl, masse.hl];

  const felge = satz('felge', 'vl', V);
  const silber = o('felge_vl').getObjectByProperty('isMesh', true).material.color;
  const nachruest = fremd.map((f) => {
    const g = f.geo.clone();
    const a = g.attributes.color.array;
    for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - 0.3) < 0.02 && Math.abs(a[i + 1] - 0.145) < 0.02) silber.toArray(a, i); // Bronze → Silber
    return g;
  });
  const kappe = satz('kappe', 'vl', V);
  const radsatz = new Radsatz({
    felgen: [felge, ...nachruest], kappen: [kappe], farbton: [silber.r, silber.g],
    // am rechten Hinterrad steckt der vordere Sattel und umgekehrt (Räder rechts sind umgedreht)
    sattelV: satz('sattel', 'vl', V), sattelH: satz('sattel', 'hl', H), ring: { felge: 0.818, w: 1.06 },
  });
  const felgen = felgenAuswahl([{ nr: 0, name: 'Netzspeiche', price: 7000 }, ...fremd.map((f, i) => ({ nr: i + 1, name: f.name, price: f.price }))], 0);

  const wheels = [];
  for (const s of [1, -1]) for (const [m, front] of [[V, true], [H, false]]) wheels.push({ x: s * m.mitte[0], z: m.mitte[2], r: m.r, w: m.b, front });

  const rumpf = gruppen([o('karosserie')]);
  rumpf.trim = ohneLeerschild(rumpf.trim, undefined, [0.008, 0.008, 0.009]); // Halter vorn schwarz: dahinter ist der Grill offen
  const fluegel = gruppen([o('fluegel')]).trim;
  const mit = (stufe) => {
    if (stufe === 1) return rumpf;
    const f = fluegel.clone();
    if (stufe === 2) {
      f.deleteAttribute('color');
      return { ...rumpf, paint: mergeGeometries([rumpf.paint, f]) };
    }
    if (stufe === 3) {
      // höher und breiter: am Fuß bleibt er, wo er ist
      f.computeBoundingBox();
      const y0 = f.boundingBox.min.y;
      const p = f.attributes.position;
      for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.06, y0 + (p.getY(i) - y0) * 2.1, p.getZ(i) - (p.getY(i) - y0) * 0.35);
      f.computeVertexNormals();
    }
    return { ...rumpf, trim: mergeGeometries([rumpf.trim, f]) };
  };

  const typ = {
    name: 'Kolbrand Turmalin', brand: 'Kolbrand', model: 'Turmalin', length: 4.43, width: 1.95, mass: 1590,
    seat: { x: 0.35, y: 0.27, z: -0.1 }, door: { x: 1.7, z: 0.2 }, windowPos: { x: 0.8, y: 0.96, z: 0.1 },
    lamps: { hx: 0.68, hy: 0.54, hz: 2.0, tx: 0.65, ty: 0.69, tz: -2.1 },
    engine: 'mid', wheelR: V.r, base: V.mitte[2] - H.mitte[2], wheels,
    body: { zF: V.mitte[2], zR: H.mitte[2], rF: V.r, rR: H.r, gap: 0.04, ws: 1.12, rf: 0.42, rr: -0.6, re: -1.6, belt: 0.82, mirror: { x: 0.95, y: 0.83, z: 0.6, root: 0.82 } },
    palette: ['#c80b2c', '#c80b2c', '#0d5c4c', '#eceae4', '#2c3036', '#101113', '#14418f', '#d9a900'],
    tips: [[0.7, 0.265, -2.1], [-0.7, 0.265, -2.1]],
    // V10 hinter den Sitzen, Allrad: kommt gut vom Fleck, neutral und gutmütig
    perf: { Pw: 288, aT: 10.6, vmax: 331, brake: 17.5 },
    motor: { cyl: 10, idle: 900, red: 8700, launch: 4500, gears: 7, sub: 0.3, rasp: 0.68, bright: 1.05, box: 'dct' },
    handling: { grip: 26.5, maxSteer: 0.6, steerRate: 16, yawResp: 22, driftYaw: 2.0, driftHold: 0.75, driftLose: 2.4, slideGrip: 1.25, power: 0.1, roll: 0.004 },
    hi: mit(0), lo: gruppen([ferne]),
    stoffe: { trim: 'frencini' }, radsatz, reifen: 'sport', serie: 0, felgen, felgeVerkehr: 1, wheelStyle: { color: '#b1b1b4' },
    spoiler: FLUEGEL,
    selten: 0.6,
  };
  const formen = new Map();
  typ.mitSpoiler = (stufe) => {
    if (!stufe) return typ;
    if (!formen.has(stufe)) formen.set(stufe, Object.assign(Object.create(typ), { hi: mit(stufe), dmgInfo: null }));
    return formen.get(stufe);
  };
  return [typ];
}
