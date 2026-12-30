import * as THREE from 'three';

// Marke Frencini: am Rechner modellierte Autos (tools/auto/skarn.py → export.py → packen.py), die als kompakte
// Datei geladen werden. Beide Modelle teilen sich sieben Felgen; die Räder bestehen aus zwei Teilen:
//   Rad (Reifen, Felge, gelochte Scheibe) dreht sich – Nabenkappe mit dem Stier und Bremssattel nicht.
// Der untere Heckspoiler ist ein eigenes Teil und stellt sich ab 100 km/h auf.

const DATEI = 'modelle/frencini.ocm';

/** Die sieben Felgen (Nummer = Reihenfolge der Entwürfe). */
const FELGEN = [
  { nr: 0, name: 'Gabelspeiche', price: 5000 },
  { nr: 1, name: 'Fünfstern', price: 5500 },
  { nr: 2, name: 'Turbine', price: 6500 },
  { nr: 3, name: 'Kreuzspeiche', price: 8500 },
  { nr: 4, name: 'Klinge', price: 7500 },
  { nr: 5, name: 'Aero', price: 7000 },
  { nr: 6, name: 'Vielspeiche', price: 8000 },
];
/** Auswahl in der Werkstatt: Stufe 0 ist immer die Serienfelge des Modells. */
function auswahl(serie) {
  const s = FELGEN[serie];
  return [{ ...s, name: `${s.name} (Serie)`, price: 0 }, ...FELGEN.filter((f) => f.nr !== serie)];
}
const KLAPPE_AUF = 100;  // km/h (Anzeige): Heckspoiler stellt sich auf …
const KLAPPE_ZU = 75;    // … und legt sich erst darunter wieder an
const KLAPPE_ZEIT = 0.9; // Sekunden

// ---------------------------------------------------------------- Laden

async function lade() {
  for (let versuch = 0; versuch < 2; versuch++) {
    try {
      const r = await fetch(new URL(`../${DATEI}`, import.meta.url));
      if (!r.ok) throw new Error(r.status);
      let b = await r.arrayBuffer();
      const k = new Uint8Array(b, 0, 2);
      if (k[0] === 0x1f && k[1] === 0x8b) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const n = new DataView(b).getUint32(4, true);
      return { b, start: 8 + n, kopf: JSON.parse(new TextDecoder().decode(new Uint8Array(b, 8, n))) };
    } catch (e) {
      console.warn('Frencini-Modelle:', e);
    }
  }
  return null; // ohne die Datei läuft das Spiel mit den übrigen Autos
}
const D = await lade();

const LIN = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; LIN[i] = c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }

/** Teil als Geometrie (mit Dreiecksliste). skal: Radmaße – Räder haben im Spiel Radius 1 und Breite 1. */
function teil(name, farbe = true, skal = null) {
  const [n, ni, op, on, oc, oi] = D.kopf.teile[name];
  const P = new Int16Array(D.b, D.start + op, n * 3);
  const N = new Int8Array(D.b, D.start + on, n * 3);
  const C = new Uint8Array(D.b, D.start + oc, n * 3);
  const p = new Float32Array(n * 3);
  const q = new Float32Array(n * 3);
  const s = skal || [1, 1, 1];
  for (let i = 0; i < n * 3; i += 3) {
    let l = 0;
    for (let k = 0; k < 3; k++) { p[i + k] = (P[i + k] / 10000) * s[k]; q[i + k] = N[i + k] / s[k]; l += q[i + k] ** 2; }
    l = Math.sqrt(l) || 1;
    for (let k = 0; k < 3; k++) q[i + k] /= l;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(q, 3));
  if (farbe) {
    const c = new Float32Array(n * 3);
    for (let i = 0; i < n * 3; i++) c[i] = LIN[C[i]];
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
  }
  g.setIndex(new THREE.BufferAttribute((n < 65536 ? new Uint16Array(D.b, D.start + oi, ni) : new Uint32Array(D.b, D.start + oi, ni)).slice(), 1));
  g.computeBoundingSphere();
  return g;
}

// ---------------------------------------------------------------- Werkstoffe

/**
 * Anbauteile: ein Material für alles. Die Eckenfarbe verrät den Werkstoff – Carbon ist bläulich dunkel (bekommt ein
 * Köpergewebe), Klavierlack fast schwarz mit warmem Stich (glänzt), übrige dunkle Farben sind Gummi und Kunststoff
 * (matt), helle sind Metall. So bleibt es bei einem einzigen Draw-Call.
 */
export function frenciniStoff(rueckseite = false) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.1, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWerk;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vWerk = position;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWerk;')
      .replace('#include <color_fragment>', `#include <color_fragment>
  float fzR = 0.72;
  float fzM = 0.0;
  {
    vec3 fzC = vColor.rgb;
    float fzH = max(fzC.r, max(fzC.g, fzC.b));
    if (fzC.b > fzC.r * 1.3 && fzH < 0.06) {
      vec3 fzG = floor(vWerk / 0.007);
      float fzW = step(mod(fzG.x + fzG.y + fzG.z, 4.0), 1.5);
      float fzF = 1.0 - smoothstep(0.0015, 0.006, length(fwidth(vWerk)));
      diffuseColor.rgb *= mix(0.95, mix(0.3, 1.9, fzW), fzF);
      fzR = 0.3; fzM = 0.3;
    } else if (fzC.r > fzC.b * 1.25 && fzH < 0.01) {
      fzR = 0.1;
    } else if (fzH > 0.112 && !(fzC.r > 0.5 && fzC.b < fzC.r && fzC.r < fzC.g * 1.02)) {
      fzR = 0.34; fzM = 0.55;
    } else if (fzH > 0.045 && fzC.r < fzC.b * 1.1) {
      fzR = 0.4; fzM = 0.7;
    }
  }${rueckseite ? '\n  if (!gl_FrontFacing) diffuseColor.rgb *= 0.35;' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = fzR;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = fzM;');
  };
  m.customProgramCacheKey = () => (rueckseite ? 'frencini-r' : 'frencini');
  return m;
}

// ---------------------------------------------------------------- Modelle

const RAD_B = 0.343;
const RAD_R = 0.41;
const SK = [1 / RAD_B, 1 / RAD_R, 1 / RAD_R];
let radTeile = null;
/** Gemeinsame Radteile: raeder[0..6], kappe, kappe6 (größer, zur Vielspeiche), sattel vorne / hinten. */
export function radsatz() {
  if (!radTeile && D) {
    radTeile = {
      raeder: FELGEN.map((f) => teil(`rad${f.nr}`, true, SK)),
      kappe: teil('kappe', true, SK), kappe6: teil('kappe6', true, SK),
      sattelV: teil('sattelV', true, SK), sattelH: teil('sattelH', true, SK),
    };
  }
  return radTeile;
}
/** Kappe und Sattel zum Rad i (0 vorne links, 1 hinten links, 2 vorne rechts, 3 hinten rechts): der Sattel zeigt immer zur Wagenmitte. */
export const kappeZu = (felge) => (felge === 6 ? radsatz().kappe6 : radsatz().kappe);
export const sattelZu = (i) => (i === 0 || i === 3 ? radsatz().sattelV : radsatz().sattelH);

const _e = new THREE.Euler();
/** Drehung eines Rades: rollt = mit Raddrehung, sonst nur der Lenkeinschlag. Rechte Räder sind umgedreht (Schauseite außen). */
export function radDrehung(q, wh, spin, steer, rollt) {
  const rechts = wh.x < 0;
  return q.setFromEuler(_e.set(rollt ? (rechts ? -spin : spin) : 0, (wh.front ? steer : 0) + (rechts ? Math.PI : 0), 0, 'YXZ'));
}

const gefaerbt = new Map();
/** Felge in Wunschfarbe: nur die bronzenen Flächen werden umgefärbt. */
export function radFarbig(felge, hex) {
  if (!hex) return radsatz().raeder[felge];
  const key = `${felge}${hex}`;
  let g = gefaerbt.get(key);
  if (!g) {
    g = radsatz().raeder[felge].clone();
    const c = new THREE.Color(hex);
    const a = g.attributes.color.array;
    for (let i = 0; i < a.length; i += 3) if (Math.abs(a[i] - 0.3) < 0.02 && Math.abs(a[i + 1] - 0.145) < 0.02) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; }
    gefaerbt.set(key, g);
  }
  return g;
}

const GRUEN = '#0f4a34';
function modell(nr, d) {
  const info = D.kopf[`info${nr}`];
  const g = (n, farbe) => teil(`${nr}_${n}`, farbe);
  const [ky, kz, kw] = info.klappe;
  const klappe = g('klappe', false).translate(0, -ky, -kz);
  const [zF, zR] = info.achse;
  const wheels = [];
  for (const s of [1, -1]) for (const z of [zF, zR]) wheels.push({ x: s * 0.8915, z, r: RAD_R, w: RAD_B, front: z > 0 });
  // Fernmodell ohne Klappe hätte ein Loch im Heck: sie ist dort im Lack enthalten (export.py)
  return {
    brand: 'Frencini', length: 5.19, width: 2.08,
    seat: { x: 0.39, y: 0.78, z: -0.05 }, door: { x: 1.8, z: 0.1 }, windowPos: { x: 0.95, y: 1.34, z: 0.05 },
    lamps: { hx: 0.67, hy: 0.905, hz: 2.42, tx: 0.74, ty: 0.98, tz: -2.55 },
    engine: 'front', wheelR: RAD_R, base: zF - zR, wheels,
    body: { zF, zR, rF: RAD_R, rR: RAD_R, gap: 0.05, ws: 1.26, rf: 0.4, belt: 1.14, mirror: { x: 1.09, y: 1.2, z: 0.8, root: 0.95 }, ...d.kabine },
    palette: [GRUEN, GRUEN, GRUEN, '#101113', '#e9e8e3', '#5a5e64', '#4a1015', '#13233f', '#6b4a2c'],
    tips: [[0.62, 0.42, -2.62], [-0.62, 0.42, -2.62]],
    hi: { paint: g('nah_lack', false), glass: g('nah_glas', false), trim: g('nah_trim'), lights: g('nah_licht') },
    lo: { paint: g('fern_lack', false), glass: g('fern_glas', false), trim: g('fern_trim'), lights: g('fern_licht') },
    klappe: { geo: klappe, y: ky, z: kz, winkel: kw },
    felgen: auswahl(d.serie), wheelStyle: { color: '#93683f' },
    selten: 0.5, // im Verkehr halb so häufig wie die übrigen Modelle
    ...d, name: `Frencini ${d.model}`,
  };
}

/** Fertige Fahrzeugtypen für traffic.js (gleiche Felder wie buildType in cars.js). */
export function frenciniTypen() {
  if (!D) return [];
  return [
    // Original: flaches Coupé mit Heckdeckel – straff, viel Haftung
    modell(1, {
      model: 'Astado', serie: 6, mass: 2050, kabine: { rr: -1.25, re: -2.05 },
      perf: { Pw: 205, aT: 10.2, vmax: 325, brake: 16.5 },
      motor: { cyl: 8, idle: 800, red: 7200, launch: 4000, gears: 8, sub: 0.5, rasp: 0.6, bright: 0.85, box: 'dct' },
      handling: { grip: 25, maxSteer: 0.58, steerRate: 14, yawResp: 19, driftYaw: 1.9, driftHold: 0.9, driftLose: 2.7, slideGrip: 1.6, power: 0, roll: 0.006 },
    }),
    // GT: Coupé-SUV, die Dachlinie läuft bis ans Heck
    modell(2, {
      model: 'Astado GT', serie: 4, mass: 2120, kabine: { rr: -1.6, re: -2.2 },
      perf: { Pw: 212, aT: 10.4, vmax: 330, brake: 16.5 },
      motor: { cyl: 8, idle: 800, red: 7200, launch: 4000, gears: 8, sub: 0.55, rasp: 0.6, bright: 0.8, box: 'dct' },
      handling: { grip: 24.5, maxSteer: 0.58, steerRate: 13.5, yawResp: 18, driftYaw: 1.9, driftHold: 0.9, driftLose: 2.7, slideGrip: 1.6, power: 0, roll: 0.007 },
    }),
  ];
}

export const zufallsFelge = (rand = Math.random) => (rand() * FELGEN.length) | 0;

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

// ---------------------------------------------------------------- Vorschau / eigenes Modell

/** Ein stehendes Rad als Gruppe (Vorschaubild, abgerissenes Rad). */
export function radGruppe(wh, i, felge, stoff, spin = 0.2, steer = 0) {
  const G = new THREE.Group();
  for (const [geo, rollt] of [[radsatz().raeder[felge], true], [kappeZu(felge), false], [sattelZu(i), false]]) {
    const m = new THREE.Mesh(geo, stoff);
    radDrehung(m.quaternion, wh, spin, steer, rollt);
    m.scale.set(wh.w, wh.r, wh.r);
    G.add(m);
  }
  return G;
}

// ---------------------------------------------------------------- Instanzen (Autos in der Nähe)

const TEILE = ['kappe', 'kappe6', 'sattelV', 'sattelH'];

/** Räder und Heckspoiler aller nahen Frencini: je Felge ein Satz Instanzen, dazu Kappen, Sättel und Klappen. */
export class FrenciniRaeder {
  /** neu(geo, stoff, anzahl, schatten) baut ein Instanz-Netz (traffic.js) */
  constructor(typen, neu, stoff, lack, cap) {
    const R = radsatz();
    this.typen = typen;
    this.netze = [...R.raeder.map((g) => neu(g, stoff, cap * 8, true)), ...TEILE.map((k) => neu(R[k], stoff, cap * 8, false))];
    const weiss = new THREE.Color(1, 1, 1);
    this.klappen = typen.map((t) => {
      const m = neu(t.klappe.geo, lack, cap, false);
      for (let i = 0; i < cap; i++) m.setColorAt(i, weiss);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      return m;
    });
    for (const t of typen) {
      t.radS = new Float32Array(cap * 4 * 16);  // drehend
      t.festS = new Float32Array(cap * 4 * 16); // Kappe und Sattel
      t.radAus = new Uint8Array(cap * 4);
      t.klappeS = new Float32Array(cap * 16);
    }
    this.liste = [];
  }

  beginne() { this.liste.length = 0; }

  /** Auto auf Platz s ist zu sehen (2) oder wirft nur einen Schatten (1). */
  dazu(t, c, s, stufe) { this.liste.push({ t, c, s, stufe }); }

  packe() {
    const alle = [...this.netze, ...this.klappen];
    for (const m of alle) m.count = 0;
    const lege = (m, src, o) => { m.instanceMatrix.array.set(src.subarray(o, o + 16), m.count++ * 16); };
    for (const stufe of [2, 1]) {
      for (const e of this.liste) {
        if (e.stufe !== stufe) continue;
        const { t, c, s } = e;
        const f = c.felge || 0;
        for (let i = 0; i < 4; i++) {
          const k = s * 4 + i;
          if (t.radAus[k]) continue;
          lege(this.netze[f], t.radS, k * 16);
          if (stufe < 2) continue;
          lege(this.netze[f === 6 ? 8 : 7], t.festS, k * 16);
          lege(this.netze[i === 0 || i === 3 ? 9 : 10], t.festS, k * 16);
        }
        if (stufe === 2) {
          const m = this.klappen[this.typen.indexOf(t)];
          c.color.toArray(m.instanceColor.array, m.count * 3);
          lege(m, t.klappeS, s * 16);
        }
      }
      if (stufe === 2) for (const m of alle) m.nView = m.count;
    }
    for (const m of alle) {
      m.nShadow = m.castShadow ? m.count : 0;
      m.visible = m.count > 0;
      if (!m.count) continue;
      m.instanceMatrix.clearUpdateRanges();
      m.instanceMatrix.addUpdateRange(0, m.count * 16);
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
}

