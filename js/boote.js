import * as THREE from 'three';
import { SEA } from './city/plan.js';
import { WIND } from './nature.js';
import { scheibenMaterial } from './fahrzeuge/maschinen.js';
import { BOOTE } from './fahrzeuge/bootsform.js';
import { MODELLE } from './fahrzeuge/bootsbau.js';
import { BootBau } from './fahrzeuge/bootsteile.js';

// Boote auf dem Wasser: Modelle nah und fern, Farben und Namen je Boot, Schaukeln nach Wind, Lichter bei Nacht.
// Angemeldet werden sie in der Stadt: live.boats.push({ kind, x, z, rot, … }); rot = Bug nach +x (0), wie bisher.
// Weitere Angaben: name = Eintrag in NAMEN, farbe = [Rumpf, Zierfarbe], licht = nachts an, y = steht an Land,
// drift = fährt im Kreis, koerper = feste Körper aus bootsform.js (bewegen sich mit).

/** Namen und Kennzeichen (alles erfunden) */
export const NAMEN = [['MÖWE', 'MÖ 14'], ['SEESTERN', 'MÖ 27'], ['KLABAUTER', 'MÖ 8'], ['NORDWIND', 'MÖ 31'], ['TÜMMLER', 'MÖ 5'], ['FLUNDER', 'MÖ 19'], ['HEIMWEH', ''], ['SONNTAG', ''], ['PLANSCH', ''], ['KRÜMEL', ''], ['WINDFANG', ''], ['LIESE', ''], ['PÜTT', ''], ['ZUGVOGEL', '']];
const FARBEN = { kutter: ['#1f5c8c', '#c8502f'], krabbe: ['#8f2f28', '#e9e3d2'], kajuet: ['#f3f1ea', '#1d3f63'], schlauch: ['#8b9297', '#d9541e'], motor: ['#f3f1ea', '#1f5c8c'], jolle: ['#2b5a4a', '#8a5f3c'], ruder: ['#b5483a', '#e8dcc0'] };
const NAH = 27;       // bis hier das volle Modell
const WEIT = 520;
const ZEILEN = 16;

const uNacht = { value: 0 };
const uNamen = { value: null };
let mat = null;

function namensbild() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = ZEILEN * 128;
  const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  const text = (s, x, y, size, max, art = '700') => { g.font = `${art} ${size}px "Arial Narrow", Arial, sans-serif`; g.fillText(s, x, y, max); };
  NAMEN.forEach(([n, k], i) => {
    const y = i * 128;
    if (k) { text(k, 256, y + 44, 74, 440, '800'); text(n, 256, y + 104, 36, 440); } else text(n, 256, y + 66, 76, 470, 'italic 700');
    text(n, 768, y + 44, 66, 470); text('MÖWENKAI', 768, y + 100, 32, 400);
  });
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

export function bootMaterial() {
  if (mat) return mat;
  uNamen.value = namensbild();
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 1 });
  mat.customProgramCacheKey = () => 'boot';
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNacht = uNacht; sh.uniforms.uNamen = uNamen;
    sh.vertexShader = 'attribute vec4 aStoff;\nattribute vec2 aName;\nattribute vec3 aRumpf;\nattribute vec3 aZier;\nattribute vec4 aBoot;\nvarying vec4 vStoff;\nvarying vec3 vNam;\nvarying vec3 vLage;\nvarying vec3 vBoot;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
	vStoff = aStoff; vLage = position; vBoot = aBoot.yzw;
	vNam = vec3(aName.x > 0.05 ? (aName - 0.1) / 0.8 : vec2(-1.0), aBoot.x);
	if (aStoff.w > 0.9) vColor.rgb *= aRumpf; else if (aStoff.w > 0.55) vColor.rgb *= aZier;`);
    sh.fragmentShader = 'uniform float uNacht;\nuniform sampler2D uNamen;\nvarying vec4 vStoff;\nvarying vec3 vNam;\nvarying vec3 vLage;\nvarying vec3 vBoot;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
	float schrift = texture2D(uNamen, vec2(vNam.x, 1.0 - (vNam.z + 1.0 - vNam.y) / ${ZEILEN.toFixed(1)})).r * step(0.0, vNam.x);
	if (vStoff.w > 0.9) { // Schlieren und Schmutz an der Bordwand, unten mehr
		float s = sin(vLage.z * 21.0 + sin(vLage.z * 5.3) * 2.0) * sin(vLage.z * 8.7 + 1.7) * 0.5 + 0.5;
		diffuseColor.rgb *= 1.0 - vBoot.y * (0.30 * smoothstep(0.75, 0.12, vLage.y) * (0.45 + 0.55 * s) + 0.20 * s * s * s);
	}
	diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.02, 0.045, 0.09), vec3(0.9, 0.88, 0.8), vBoot.z), schrift);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(vStoff.x, 0.62, vStoff.w > 0.9 ? vBoot.y * 0.6 : 0.0);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vStoff.y;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
	totalEmissiveRadiance += diffuseColor.rgb * vStoff.z * (0.12 + 2.6 * uNacht * vBoot.x);
	if (vStoff.w > 0.2 && vStoff.w < 0.5) totalEmissiveRadiance += vec3(1.0, 0.66, 0.34) * (0.75 * uNacht * vBoot.x);`);
  };
  return mat;
}

/**
 * Volles und einfaches Modell in einem Netz: gezeichnet wird das volle, den Schatten wirft das einfache.
 * Umgeschaltet wird nur der gezeichnete Ausschnitt (setDrawRange), das kostet nichts.
 */
function doppelt(fein, grob) {
  const g = new THREE.BufferGeometry();
  const n = fein.attributes.position.count;
  for (const k of Object.keys(fein.attributes)) {
    const a = fein.attributes[k];
    const c = grob.attributes[k];
    const w = new a.array.constructor(a.array.length + c.array.length);
    w.set(a.array); w.set(c.array, a.array.length);
    g.setAttribute(k, new THREE.BufferAttribute(w, a.itemSize, a.normalized));
  }
  const i = new Uint32Array(fein.index.count + grob.index.count);
  i.set(fein.index.array);
  for (let k = 0; k < grob.index.count; k++) i[fein.index.count + k] = grob.index.array[k] + n;
  g.setIndex(new THREE.BufferAttribute(i, 1));
  g.userData.teile = [fein.index.count, grob.index.count];
  return g;
}

const vorrat = new Map();
/** Modell einer Art: { koerper, scheiben } */
export function bootModell(kind, fein) {
  const k = kind + fein;
  if (!vorrat.has(k)) vorrat.set(k, MODELLE[kind](new BootBau(fein)).fertig());
  return vorrat.get(k);
}

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const _c = new THREE.Color();
const _bild = new THREE.Frustum();
const _kugel = new THREE.Sphere();

/** ein Satz gleicher Boote in einer Fassung */
function satz(scene, geo, material, n, eigene = true) {
  geo = geo.clone();
  const im = new THREE.InstancedMesh(geo, material, n);
  if (eigene) { for (const [k, s] of [['aRumpf', 3], ['aZier', 3], ['aBoot', 4]]) geo.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(n * s), s)); }
  im.userData.outdoor = true; im.count = 0; im.visible = false; im.receiveShadow = true;
  scene.add(im);
  return im;
}

export class Boote {
  constructor(scene, liste) {
    this.t = 0;
    this.arten = [];
    this.alle = [];
    for (const kind of Object.keys(BOOTE)) {
      const list = liste.filter((b) => b.kind === kind);
      if (!list.length) continue;
      const boote = list.map((b, i) => {
        const farbe = b.farbe || FARBEN[kind];
        return Object.assign(b, { i, nr: this.alle.length + i, art: BOOTE[kind], M: new THREE.Matrix4(), hoch: 0, kipp: { x: b.x, z: b.z, a: 0, b: 0 }, h: b.rot + Math.PI / 2, rumpf: _c.set(farbe[0]).toArray(), zier: _c.set(farbe[1]).toArray(), reihe: Math.max(0, NAMEN.findIndex((q) => q[0] === b.name)), hell: _c.set(farbe[0]).getHSL({}).l < 0.45 ? 1 : 0, fein: null });
      });
      this.alle.push(...boote);
      const fern = bootModell(kind, false);
      const A = { kind, boote, fern: satz(scene, fern.koerper, bootMaterial(), list.length), nah: null, glas: null, scene, an: '' };
      // Hülle um alle Boote der Art, damit sie außerhalb des Bilds nichts kosten
      const box = new THREE.Box3(); for (const b of boote) { const r = 8 + (b.drift || 0); box.expandByPoint(_p.set(b.x - r, (b.y ?? SEA) - 2, b.z - r)); box.expandByPoint(_p.set(b.x + r, (b.y ?? SEA) + 9, b.z + r)); }
      A.kugel = box.getBoundingSphere(new THREE.Sphere()); A.fern.boundingSphere = A.kugel; A.fern.castShadow = true;
      this.arten.push(A);
    }
  }

  /** volles Modell erst bauen, wenn man das erste Mal hinkommt */
  fein(A) {
    if (A.nah) return;
    const m = bootModell(A.kind, true);
    A.nah = satz(A.scene, doppelt(m.koerper, bootModell(A.kind, false).koerper), bootMaterial(), A.boote.length);
    { const g = A.nah.geometry; const [voll, einfach] = g.userData.teile; g.setDrawRange(0, voll); A.nah.onBeforeShadow = () => g.setDrawRange(voll, einfach); A.nah.onBeforeRender = () => g.setDrawRange(0, voll); } // sparsam.js zeichnet Schatten gesammelt, darum nicht onAfterShadow
    A.nah.boundingSphere = A.kugel; A.nah.castShadow = true;
    if (m.scheiben) { A.glas = satz(A.scene, m.scheiben, scheibenMaterial(), A.boote.length, false); A.glas.boundingSphere = A.kugel; A.glas.renderOrder = 2; }
  }

  update(dt, cam, nacht) {
    this.t = (this.t + dt) % 36000;
    uNacht.value = nacht;
    const t = this.t; const wind = 1 + 2.4 * (WIND.storm || 0) + 0.5 * (WIND.level || 0) * (WIND.gust || 0);
    for (const A of this.arten) {
      for (const b of A.boote) {
        const d = Math.hypot(cam.x - b.x, cam.z - b.z) - (b.drift || 0);
        b.nah = d < (b.nah ? NAH + 5 : NAH); b.sicht = d < WEIT;
        if (b.nah) this.fein(A);
        if (b.sicht) this.lage(b, t, wind);
        if (b.koerper) this.fest(b, d < 45);
      }
    }
  }

  /** Vor dem Zeichnen: nur Boote im Bild (mit Rand für die Schatten), nah das volle, fern das einfache Modell */
  bild(camera) {
    camera.updateMatrixWorld();
    _bild.setFromProjectionMatrix(_m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    for (const A of this.arten) {
      let an = '';
      for (const b of A.boote) {
        _kugel.center.setFromMatrixPosition(b.M); _kugel.radius = b.art.M.L / 2 + 5;
        b.da = b.sicht && _bild.intersectsSphere(_kugel);
        an += !b.da ? '-' : b.nah ? 'n' : 'f';
      }
      const neu = an !== A.an; A.an = an;
      let n = 0; let f = 0;
      for (const b of A.boote) {
        if (!b.da) continue;
        const im = b.nah ? A.nah : A.fern; const i = b.nah ? n++ : f++;
        im.setMatrixAt(i, b.M); if (b.nah && A.glas) A.glas.setMatrixAt(i, b.M);
        if (neu) { const G = im.geometry.attributes; G.aRumpf.setXYZ(i, ...b.rumpf); G.aZier.setXYZ(i, ...b.zier); G.aBoot.setXYZW(i, b.reihe, b.licht ? 1 : 0, b.alt ?? (b.kind === 'kutter' || b.kind === 'krabbe' ? 1 : 0.25), b.hell); }
      }
      for (const [im, z] of [[A.nah, n], [A.glas, n], [A.fern, f]]) {
        if (!im) continue;
        im.count = z; im.visible = z > 0;
        if (!z) continue;
        im.instanceMatrix.needsUpdate = true;
        if (neu && im !== A.glas) for (const k of ['aRumpf', 'aZier', 'aBoot']) im.geometry.attributes[k].needsUpdate = true;
      }
    }
  }

  /** Lage auf dem Wasser: heben, rollen, stampfen; b.kipp = Neigung des Decks (Höhe je Meter in x und z) */
  lage(b, t, wind) {
    let { x, z, h } = b;
    if (b.drift) { const a = t * (1.1 / (b.drift + 4)) + b.i * 2.1; x += Math.cos(a) * b.drift; z += Math.sin(a) * b.drift; h = -a; }
    if (b.y !== undefined) { b.M.compose(_p.set(x, b.y, z), _q.setFromEuler(_e.set(0, h, 0, 'YXZ')), _s); return; }
    const [hub, roll, tempo] = b.art.schwanken; const p = b.nr * 1.73; const w = t * tempo;
    b.hoch = hub * wind * (0.7 * Math.sin(w * 1.45 + p) + 0.3 * Math.sin(w * 2.7 + p * 2.1));
    const ro = roll * wind * (0.75 * Math.sin(w * 1.9 + p * 1.3) + 0.25 * Math.sin(w * 3.1 + p)); const st = roll * wind * 0.38 * Math.sin(w * 1.25 + p * 0.7);
    b.M.compose(_p.set(x, SEA + b.hoch, z), _q.setFromEuler(_e.set(st, h, ro, 'YXZ')), _s);
    // Ebene des Decks: Normale (n) → Anstieg in x und z
    const E = b.M.elements; b.kipp.a = -E[4] / E[5]; b.kipp.b = -E[6] / E[5];
  }

  /** feste Körper bewegen sich mit */
  fest(b, nah) {
    if (!nah && b.ruht) return;
    b.ruht = !nah; const dy = nah ? b.hoch : 0;
    if (!nah) b.kipp.a = b.kipp.b = 0;
    for (const c of b.koerper) { c.minY = c.y0 + dy; c.maxY = c.y1 + dy; }
  }

  /** Welt-Lage eines Punkts auf dem Boot (Bootsmaße) */
  ort(b, x, y, z, out) { return out.set(x, y, z).applyMatrix4(b.M); }

  /** Positionslichter bei Nacht: rot backbord, grün steuerbord, weiß am Mast und Heck */
  lichter(d, cam, nacht) {
    if (nacht < 0.25) return;
    for (const b of this.alle) {
      if (!b.licht || !b.sicht || Math.hypot(cam.x - b.x, cam.z - b.z) > 260) continue;
      for (const [x, y, z, r, g, l, s] of LAMPE[b.kind] || []) { this.ort(b, x, y, z, _p); d.add(_p.x, _p.y, _p.z, r * nacht, g * nacht, l * nacht, s); }
    }
  }
}
const KU = BOOTE.kutter; const KR = BOOTE.krabbe; const RO = [2.0, 0.12, 0.1]; const GR = [0.1, 1.6, 0.6]; const WE = [1.7, 1.55, 1.2];
const LAMPE = {
  kutter: [[1.26, KU.D + 2.09, 1.06, ...RO, 0.8], [-1.26, KU.D + 2.09, 1.06, ...GR, 0.8], [0, KU.D + 4.5, 1.98, ...WE, 1.1], [0, KU.D + 3.06, -5.46, ...WE, 0.9]],
  krabbe: [[1.36, KR.D + 2.13, -2.0, ...RO, 0.8], [-1.36, KR.D + 2.13, -2.0, ...GR, 0.8], [0, KR.D + 5.3, 0.8, ...WE, 1.1]],
  kajuet: [[0.66, 1.33, 2.6, ...RO, 0.6], [-0.66, 1.33, 2.6, ...GR, 0.6], [0, 3.05, -0.6, ...WE, 0.8]],
  jolle: [[0, 7.95, 0.82, ...WE, 0.7]],
};

/** Modell-Labor (mlab.js): fns = Art, Art:Farbe:Farbe */
export function labor(scene, T3, fns) {
  uNacht.value = scene.background.r < 0.1 ? 1 : 0; const info = [];
  fns.split(',').forEach((q, i) => {
    const [kind, r, z, name] = q.split(':'); const fein = !kind.startsWith('g_'); const k = kind.replace('g_', '');
    const t0 = performance.now(); const m = bootModell(k, fein); const ms = performance.now() - t0;
    const im = satz(scene, m.koerper, bootMaterial(), 1); const G = im.geometry.attributes; const F = [r || FARBEN[k][0], z || FARBEN[k][1]];
    G.aRumpf.setXYZ(0, ..._c.set(F[0]).toArray()); G.aZier.setXYZ(0, ..._c.set(F[1]).toArray()); G.aBoot.setXYZW(0, +(name || 0), 1, k === 'kutter' || k === 'krabbe' ? 1 : 0.25, _c.set(F[0]).getHSL({}).l < 0.45 ? 1 : 0);
    im.count = 1; im.visible = true; im.castShadow = true; im.setMatrixAt(0, _m.makeTranslation(i * 7, 0, 0));
    if (m.scheiben) { const g = satz(scene, m.scheiben, scheibenMaterial(), 1, false); g.count = 1; g.visible = true; g.setMatrixAt(0, _m); }
    info.push(`${kind}: ${m.koerper.index.count / 3} Dreiecke, ${m.koerper.attributes.position.count} Ecken, ${ms.toFixed(0)} ms`);
  });
  return info.join(' | ');
}
