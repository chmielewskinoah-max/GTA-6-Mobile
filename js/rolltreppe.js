import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint } from './geom.js';

// Fahrende Stufen der Rolltreppen (Talstation der Gondelbahn).
//
// Die Stufen laufen waagrecht mit gleichbleibendem Tempo, kommen unter der Kammplatte hervor, fächern sich in einem
// weichen Bogen zur Treppe auf und legen sich am anderen Ende wieder flach. Wer darauf steht, steht auf genau einer
// Stufe: Die Standfläche ist die Oberkante der Stufe unter den Füßen, und bandAt() trägt die Figur mit (player.js).

export const TEMPO = 0.65; // m/s waagrecht
const BOGEN = 0.42;        // halbe Länge des Übergangs flach → schräg
const HEBT = 0.02;         // Stufen liegen so viel über dem Boden, die Kammplatte noch etwas höher
const NAH = 70;            // nur in der Nähe der Kamera wird bewegt
const BAENDER = [];

const knick = (x) => (x < -BOGEN ? 0 : x > BOGEN ? x : (x + BOGEN) ** 2 / (4 * BOGEN));

/** Eine Stufe: Trittfläche mit Rillen, gelbe Kanten, Setzstufe; Ursprung Mitte der Oberkante. */
function stufeGeo(b, tief, hub) {
  const q = (w, h, d, x, y, z, hex) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex);
  const p = [q(b, hub + 0.03, tief - 0.005, 0, -(hub + 0.03) / 2, 0, '#666d74')];
  const n = 12;
  for (let k = 0; k < n; k++) p.push(paint(new THREE.PlaneGeometry(b / n * 0.5, tief - 0.02).rotateX(-Math.PI / 2).translate(-b / 2 + (b * (k + 0.5)) / n, 0.0025, 0), '#8f979e'));
  for (const s of [-1, 1]) {
    p.push(paint(new THREE.PlaneGeometry(b, 0.028).rotateX(-Math.PI / 2).translate(0, 0.004, s * (tief / 2 - 0.018)), '#e0b020'));
    p.push(paint(new THREE.PlaneGeometry(0.03, tief - 0.006).rotateX(-Math.PI / 2).translate(s * (b / 2 - 0.016), 0.005, 0), '#e0b020'));
  }
  return mergeGeometries(p.map((g) => (g.index ? g.toNonIndexed() : g)));
}

/**
 * Zwei oder mehr Rolltreppen zwischen Boden B (bei z0) und E (bei z1, z0 < z1) im Stationsrahmen F.
 * liste: [{ x, auf }] (auf = fährt nach +z hinauf). flach = waagrechtes Stück an beiden Enden. b = Breite.
 */
export function rolltreppen(F, H, { B, E, z0, z1, flach, b, mat, liste }) {
  const zu = z0 + flach;
  const zo = z1 - flach;
  const m = (E - B) / (zo - zu);
  const hoehe = (z) => B + HEBT + m * (knick(z - zu) - knick(z - zo));
  // Umlauf: beginnt und endet unter den Kammplatten
  const a0 = z0 + 0.3;
  const a1 = z1 - 0.2;
  const n = Math.round((a1 - a0) / 0.278);
  const tief = (a1 - a0) / n;
  const kamm = 0.55;

  const gruppe = new THREE.Group();
  gruppe.position.set(F.x, F.y, F.z);
  gruppe.rotation.y = F.rot;
  const mesh = new THREE.InstancedMesh(stufeGeo(b - 0.02, tief, m * tief), mat, n * liste.length);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.receiveShadow = true;
  const M = mesh.instanceMatrix.array;
  M.fill(0);
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, (B + E) / 2, (z0 + z1) / 2), (z1 - z0) / 2 + 5);
  gruppe.add(mesh);
  H.scene.add(gruppe);

  liste.forEach((R, r) => {
    const v = R.auf ? TEMPO : -TEMPO;
    // Kammplatten mit gelber Kante; am Einstieg grüne, am Ausstieg rote Leuchte
    for (const [za, zb, y, s] of [[z0, z0 + kamm, B, 1], [z1 - kamm + 0.1, z1 + 0.35, E, -1]]) {
      F.box(R.x, y, (za + zb) / 2, b, 0.03, zb - za, '#8b9299', true);
      const zk = s > 0 ? zb : za;
      F.box(R.x, y + 0.004, zk - s * 0.03, b, 0.03, 0.06, '#e0b020');
      for (let k = 0; k < 20; k++) F.box(R.x - b / 2 + (b * (k + 0.5)) / 20, y + 0.012, zk + s * 0.03, 0.02, 0.018, 0.07, '#c9ced2', true);
    }
    const band = {
      phase: 0, v, x: F.x, y: F.y, z: F.z, vx: v * F.s, vz: v * F.c, rand: b / 2 + 0.02, lx: R.x, c: F.c, s: F.s, a: z0 + kamm, e: z1 - kamm + 0.1,
      mitte: (() => { const [x, z] = F.W(R.x, (z0 + z1) / 2); return { x, y: F.y + (B + E) / 2, z }; })(),
      /** Oberkante an der Stelle lz (Stationsrahmen, ohne F.y) */
      oben(lz) {
        if (lz < band.a) return B + 0.03;
        if (lz > band.e) return E + 0.03;
        const k = Math.floor((lz - a0 - band.phase) / tief);
        return hoehe(a0 + band.phase + (k + 0.5) * tief);
      },
      lege(ganz) {
        for (let k = 0; k < n; k++) {
          const o = (r * n + k) * 16;
          let z = (k + 0.5) * tief + band.phase;
          const L = n * tief;
          if (z > L) z -= L;
          z += a0;
          if (ganz) { M[o] = M[o + 5] = M[o + 10] = M[o + 15] = 1; M[o + 12] = R.x; }
          M[o + 13] = hoehe(z);
          M[o + 14] = z;
        }
      },
    };
    band.lege(true);
    BAENDER.push(band);
    // Standfläche statt Hindernis: die Seiten sichern die Verkleidungen
    F.col(R.x, (z0 + z1) / 2, b / 2 + 0.02, (z1 - z0) / 2, B - 1, E + 0.05, { cam: false, solid: false, roof: (wx, wz) => F.y + band.oben((wx - F.x) * F.s + (wz - F.z) * F.c) });
    R.band = band;
  });

  H.updaters.push((dt, cam) => {
    let nah = true;
    if (cam) nah = Math.hypot(cam.x - F.x, cam.z - F.z) < NAH;
    for (const R of liste) {
      const { band } = R;
      band.phase = (((band.phase + band.v * dt) % tief) + tief) % tief;
      if (nah) band.lege(false);
    }
    if (nah) mesh.instanceMatrix.needsUpdate = true;
  });
}

/** Rolltreppe, auf deren Stufen man bei (x, y, z) steht – trägt mit { vx, vz } – oder null */
export function bandAt(x, y, z) {
  for (const b of BAENDER) {
    const dx = x - b.x;
    const dz = z - b.z;
    if (dx * dx + dz * dz > 900) continue;
    if (Math.abs(dx * b.c - dz * b.s - b.lx) > b.rand) continue;
    const lz = dx * b.s + dz * b.c;
    if (lz < b.a || lz > b.e || Math.abs(y - b.y - b.oben(lz)) > 0.3) continue;
    return b;
  }
  return null;
}

/** Alle Rolltreppen (Geräusche) */
export const baender = () => BAENDER;
