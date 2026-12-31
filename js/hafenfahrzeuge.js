import * as THREE from 'three';
import { Bau, LAMPEN, maschinenMaterial, scheibenMaterial } from './fahrzeuge/maschinen.js';
import { containerauflieger, frontlenker, hauber, tankauflieger } from './fahrzeuge/lkw.js';
import { staplerKabine, staplerOffen } from './fahrzeuge/staplerbau.js';
import { LKW_SCHILD, lage, satz, zufallsNummer } from './kennzeichen.js';

// Stehende Fahrzeuge am Hafen (angemeldet in city/fahrzeuge.js): Tanklastzug, Sattelzug, geparkte Stapler.
// Nah das volle Modell, weiter weg eine einfache Fassung aus denselben Bauplänen.

const ARTEN = {
  tankzug: (b) => tankauflieger(hauber(b)),
  sattelzug: (b) => containerauflieger(frontlenker(b)),
  staplerOffen, staplerKabine,
};
// Kennzeichen der Lkw: hinten am Rahmen und vorn an der Stoßstange (Halter in fahrzeuge/lkw.js)
const SITZ = {
  tankzug: [[{ y: 0.66, z: -9.597 }, true], [{ y: 0.58, z: 6.188 }, false]],
  sattelzug: [[{ y: 0.66, z: -11.287 }, true], [{ y: 0.78, z: 4.35 }, false]],
};
const NAH = 60;     // ab hier das volle Modell (m)
const WEIT = 420;   // darüber gar nicht

export function maschinenNetz(teil, parent) {
  const m = new THREE.Mesh(teil.koerper, maschinenMaterial());
  m.castShadow = true;
  m.receiveShadow = true;
  m.userData.outdoor = true;
  parent.add(m);
  if (teil.scheiben) {
    const g = new THREE.Mesh(teil.scheiben, scheibenMaterial());
    g.userData.outdoor = true;
    g.renderOrder = 2;
    m.add(g);
  }
  return m;
}

export class Hafenfahrzeuge {
  constructor(scene, liste, schilder) {
    const vorrat = new Map(); // je Art einmal bauen
    const bau = (art, fein) => {
      const k = art + fein;
      if (!vorrat.has(k)) vorrat.set(k, ARTEN[art](new Bau(fein)).fertig());
      return vorrat.get(k);
    };
    this.liste = liste.filter((o) => ARTEN[o.art]).map((o) => {
      const obj = new THREE.Group();
      obj.position.set(o.x, o.y + 0.01, o.z);
      obj.rotation.y = o.h;
      const nah = maschinenNetz(bau(o.art, true), obj);
      const fern = maschinenNetz(bau(o.art, false), obj);
      nah.visible = false;
      scene.add(obj);
      obj.traverse((m) => { m.updateMatrixWorld(); m.matrixAutoUpdate = false; });
      // Zugmaschine und Auflieger haben je ihre eigene Nummer
      for (const [s, hinten] of SITZ[o.art] || []) schilder?.fest(lage(s, hinten).premultiply(obj.matrixWorld), satz(LKW_SCHILD, zufallsNummer(LKW_SCHILD)));
      return { obj, nah, fern };
    });
  }

  update(cam, nacht, da) {
    LAMPEN.value = nacht;
    for (const o of this.liste) {
      const d = Math.hypot(cam.x - o.obj.position.x, cam.z - o.obj.position.z);
      o.obj.visible = da && d < WEIT;
      if (!o.obj.visible) continue;
      const fein = d < (o.nah.visible ? NAH + 6 : NAH);
      o.nah.visible = fein;
      o.fern.visible = !fein;
      o.fern.castShadow = d < 160;
    }
  }
}
