import * as THREE from 'three';
import { mitReifen, reifenRing, reifenStoff } from './reifen.js';

// Gemeinsames der am Rechner modellierten Autos mit eigenen Felgen (Frencini, Nerevo): Werkstoff der Anbauteile und die Räder.
// Ein Rad besteht aus zwei Teilen: Felge mit Reifen (reifen.js) und gelochter Scheibe dreht sich – Nabenkappe mit dem
// Emblem und Bremssattel nicht. Alle Teile haben Radius 1 und Breite 1 und zeigen die linke Seite.

// ---------------------------------------------------------------- Werkstoff

/**
 * Anbauteile: ein Material für alles. Die Eckenfarbe verrät den Werkstoff – Carbon ist bläulich dunkel (bekommt ein
 * Köpergewebe), Klavierlack fast schwarz mit warmem Stich (glänzt), übrige dunkle Farben sind Gummi und Kunststoff
 * (matt), helle sind Metall. So bleibt es bei einem einzigen Draw-Call.
 */
export function teileStoff(rueckseite = false) {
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

// ---------------------------------------------------------------- Radsatz

/** Werkstoffe der Räder: wie die Anbauteile, dazu Profil und Seitenwand der Reifen. */
export const radStoff = (rueckseite = false) => reifenStoff(teileStoff(rueckseite), rueckseite ? 'frencini-rad-r' : 'frencini-rad');

/** So hell sind tief liegende Flächen einer Felge gegenüber der Serienfarbe: sie werden beim Umfärben mitgenommen. */
const SCHATTEN = 0.45;

/** Alle Räder einer Marke. felgen: Geometrien ohne Reifen, kappen: Nabenkappen, kappeVon: Felge → Nummer der Kappe, ring: Sitz des Reifens, farbton: Serienfarbe (Rot und Grün linear), die sich umfärben lässt. */
export class Radsatz {
  constructor({ felgen, kappen, kappeVon = () => 0, sattelV, sattelH, ring, farbton = [0.3, 0.145] }) {
    this.farbton = farbton;
    this.felgen = felgen;
    this.kappen = kappen;
    this.kappeVon = kappeVon;
    this.saettel = [sattelV, sattelH];
    this.ring = ring;
    this.fertig = {};
    this.gefaerbt = new Map();
  }

  /** Räder mit den Reifen einer Fahrzeugart. */
  raeder(reifen) {
    return (this.fertig[reifen] ||= this.felgen.map((g) => mitReifen(g, reifenRing(reifen, this.ring))));
  }

  /** Rad in Wunschfarbe: nur die Flächen in Serienfarbe (meist Bronze) werden umgefärbt. */
  rad(felge, reifen, hex = null) {
    if (!hex) return this.raeder(reifen)[felge];
    const key = `${reifen}${felge}${hex}`;
    let g = this.gefaerbt.get(key);
    if (!g) {
      g = this.raeder(reifen)[felge].clone();
      const c = new THREE.Color(hex);
      const a = g.attributes.color.array;
      const [fr, fg] = this.farbton;
      for (let i = 0; i < a.length; i += 3) {
        const f = a[i] < fr * 0.6 ? SCHATTEN : 1;
        if (Math.abs(a[i] - fr * f) >= 0.02 * f || Math.abs(a[i + 1] - fg * f) >= 0.02 * f) continue;
        a[i] = c.r * f; a[i + 1] = c.g * f; a[i + 2] = c.b * f;
      }
      this.gefaerbt.set(key, g);
    }
    return g;
  }

  kappe(felge) { return this.kappen[this.kappeVon(felge)]; }

  /** Sattel zum Rad i (0 vorne links, 1 hinten links, 2 vorne rechts, 3 hinten rechts): er zeigt immer zur Wagenmitte. */
  sattel(i) { return this.saettel[sattelNr(i)]; }

  /** Ein stehendes Rad als Gruppe (Vorschaubild, abgerissenes Rad). */
  gruppe(wh, i, felge, stoff, reifen, spin = 0.2, steer = 0) {
    const G = new THREE.Group();
    for (const [geo, rollt] of [[this.rad(felge, reifen), true], [this.kappe(felge), false], [this.sattel(i), false]]) {
      const m = new THREE.Mesh(geo, stoff);
      radDrehung(m.quaternion, wh, spin, steer, rollt);
      m.scale.set(wh.w, wh.r, wh.r);
      G.add(m);
    }
    return G;
  }
}
const sattelNr = (i) => (i === 0 || i === 3 ? 0 : 1);

const _e = new THREE.Euler();
/** Drehung eines Rades: rollt = mit Raddrehung, sonst nur der Lenkeinschlag. Rechte Räder sind umgedreht (Schauseite außen). */
export function radDrehung(q, wh, spin, steer, rollt) {
  const rechts = wh.x < 0;
  return q.setFromEuler(_e.set(rollt ? (rechts ? -spin : spin) : 0, (wh.front ? steer : 0) + (rechts ? Math.PI : 0), 0, 'YXZ'));
}

/** Zufällige Felge für Autos im Verkehr (felgeVerkehr: nur die ersten so vielen der Liste). */
export const zufallsFelge = (t, rand = Math.random) => (rand() * (t.felgeVerkehr || t.felgen.length)) | 0;

/** Auswahl in der Werkstatt: Stufe 0 ist immer die Serienfelge des Modells. */
export function felgenAuswahl(liste, serie) {
  const s = liste[serie];
  return [{ ...s, name: `${s.name} (Serie)`, price: 0 }, ...liste.filter((f) => f.nr !== serie)];
}

// ---------------------------------------------------------------- Instanzen (Autos in der Nähe)

/** Räder und bewegliche Heckspoiler aller nahen Autos mit eigenem Radsatz: je Felge und Reifenart ein Satz Instanzen, dazu Kappen, Sättel und Klappen. */
export class RadInstanzen {
  /** neu(geo, stoff, anzahl, schatten) baut ein Instanz-Netz (traffic.js) */
  constructor(typen, neu, stoff, lack, cap) {
    this.netze = [];
    this.saetze = new Map();
    const netz = (geo, schatten) => { const m = neu(geo, stoff, cap * 4 * 2, schatten); this.netze.push(m); return m; };
    const weiss = new THREE.Color(1, 1, 1);
    for (const t of typen) {
      const R = t.radsatz;
      let S = this.saetze.get(R);
      if (!S) this.saetze.set(R, S = { rad: {}, kappen: R.kappen.map((g) => netz(g, false)), saettel: R.saettel.map((g) => netz(g, false)) });
      S.rad[t.reifen] ||= R.raeder(t.reifen).map((g) => netz(g, true));
      t.radS = new Float32Array(cap * 4 * 16);  // drehend
      t.festS = new Float32Array(cap * 4 * 16); // Kappe und Sattel
      t.radAus = new Uint8Array(cap * 4);
      if (!t.klappe) continue;
      t.klappeS = new Float32Array(cap * 16);
      const m = t.klappeNetz = neu(t.klappe.geo, lack, cap, false);
      for (let i = 0; i < cap; i++) m.setColorAt(i, weiss);
      m.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.netze.push(m);
    }
    this.liste = [];
  }

  beginne() { this.liste.length = 0; }

  /** Auto auf Platz s ist zu sehen (2) oder wirft nur einen Schatten (1). */
  dazu(t, c, s, stufe) { this.liste.push({ t, c, s, stufe }); }

  packe() {
    const alle = this.netze;
    for (const m of alle) m.count = 0;
    const lege = (m, src, o) => { m.instanceMatrix.array.set(src.subarray(o, o + 16), m.count++ * 16); };
    for (const stufe of [2, 1]) {
      for (const e of this.liste) {
        if (e.stufe !== stufe) continue;
        const { t, c, s } = e;
        const S = this.saetze.get(t.radsatz);
        const f = c.felge || 0;
        for (let i = 0; i < 4; i++) {
          const k = s * 4 + i;
          if (t.radAus[k]) continue;
          lege(S.rad[t.reifen][f], t.radS, k * 16);
          if (stufe < 2) continue;
          lege(S.kappen[t.radsatz.kappeVon(f)], t.festS, k * 16);
          lege(S.saettel[sattelNr(i)], t.festS, k * 16);
        }
        if (stufe === 2 && t.klappe) {
          const m = t.klappeNetz;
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
