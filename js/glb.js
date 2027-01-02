import * as THREE from 'three';

// Fremde Automodelle als GLB (tools/auto/fbx_glb.py → glb_packen.mjs): je Teil ein Knoten, der Werkstoff steckt im Material.
// Für das Spiel werden daraus dieselben Gruppen wie bei den gepackten Modellen (ocm.js): Lack, Scheiben, Anbauteile mit Eckenfarbe, Leuchten.

/** Lädt eine GLB mit Meshopt-Kompression. null: ohne die Datei läuft das Spiel mit den übrigen Autos. */
export async function ladeGlb(datei) {
  for (let versuch = 0; versuch < 2; versuch++) {
    try {
      const [{ GLTFLoader }, { MeshoptDecoder }] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]);
      const L = new GLTFLoader();
      L.setMeshoptDecoder(MeshoptDecoder);
      const G = await L.loadAsync(new URL(`../${datei}`, import.meta.url).href);
      for (const s of G.scenes) s.updateMatrixWorld(true);
      return G;
    } catch (e) {
      console.warn(`Automodell ${datei}:`, e);
    }
  }
  return null;
}

const ART = (n) => (n === 'lack' ? 'paint' : n === 'glas' || n === 'klar' ? 'glass' : n.startsWith('licht') ? 'lights' : 'trim');
const _p = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _n = new THREE.Matrix3();

/**
 * Knoten zu Geometrien je Gruppe zusammenfassen. bezug: Lage relativ zu diesem Knoten (Räder: zur Radmitte),
 * skal: Radmaße (Räder haben im Spiel Radius 1 und Breite 1), alles: eine einzige Gruppe „trim“.
 */
export function gruppen(knoten, { bezug = null, skal = [1, 1, 1], alles = false } = {}) {
  const L = {};
  const inv = bezug ? bezug.matrixWorld.clone().invert() : new THREE.Matrix4();
  for (const k of knoten) {
    k.traverse((o) => {
      if (!o.isMesh) return;
      _m.copy(inv).multiply(o.matrixWorld);
      _m.premultiply(new THREE.Matrix4().makeScale(...skal));
      _n.getNormalMatrix(_m);
      const g = (L[alles ? 'trim' : ART(o.material.name)] ||= { p: [], n: [], c: [], i: [], k: [] });
      const klar = o.material.name === 'klar' ? 1 : 0; // Scheinwerferkuppel (klarglas.js)
      const { position: P, normal: N } = o.geometry.attributes;
      const I = o.geometry.index;
      const ab = g.p.length / 3;
      for (let i = 0; i < P.count; i++) {
        _p.fromBufferAttribute(P, i).applyMatrix4(_m); g.p.push(_p.x, _p.y, _p.z);
        _p.fromBufferAttribute(N, i).applyMatrix3(_n).normalize(); g.n.push(_p.x, _p.y, _p.z);
        g.k.push(klar);
        g.c.push(o.material.color.r, o.material.color.g, o.material.color.b);
      }
      for (let i = 0; i < I.count; i++) g.i.push(ab + I.getX(i));
    });
  }
  return Object.fromEntries(Object.entries(L).map(([k, { p, n, c, i, k: klar }]) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    if (k === 'trim' || k === 'lights') g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    if (klar.includes(1)) g.setAttribute('aKlar', new THREE.Float32BufferAttribute(klar, 1));
    g.setIndex(new THREE.BufferAttribute(p.length / 3 < 65536 ? new Uint16Array(i) : new Uint32Array(i), 1));
    g.computeBoundingSphere();
    return [k, g];
  }));
}
