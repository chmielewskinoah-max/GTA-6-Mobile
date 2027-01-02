import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { alphaTexture } from './textures.js';
import { AIRFIELD } from './layout.js';

// Drahtzäune, Gittertore und Schranken: Autos fahren sie um (breakables.js). Jedes Zaunfeld reißt einzeln von
// den Pfosten ab und fliegt scheppernd davon; ein Pfosten knickt erst um, wenn beide Nachbarfelder weg sind.
// Ist man eine Weile weit genug weg, steht alles wieder.

export const ZAUN_HOCH = 2.3;
/** Zaun am Flugplatz: trennt Straße und Parkplatz vom Vorfeld. Ein Tor steht offen, zwei sind zu (umfahrbar). */
const FLUG = (() => {
  const y = AIRFIELD.y;
  const Z = (a, b, tor = false) => ({ a, b, y, tor });
  return [
    // Norden: um die Hangars herum
    Z([-999.6, -181], [-966, -181]), Z([-966, -181], [-966, -99]), Z([-966, -99], [-966, -92.5], true), Z([-966, -92.5], [-966, -19.6]), Z([-966, -19.6], [-971, -19.6]),
    // zwischen letztem Hangar und Terminal, dann bis zur Werkstatt: hier steht das Tor offen
    Z([-981.4, -18.8], [-981.4, -9.4]),
    Z([-981.2, 29.6], [-981.2, 32.4]), Z([-981.9, 39.2], [-981.9, 46], true), Z([-981.2, 39.2], [-981.2, 47.2]), Z([-981.2, 47.2], [-978.2, 47.2]),
    // Süden: hinter dem Tower bis zur Flugzeug-Tankstelle
    Z([-978, 65.2], [-978, 73.4]), Z([-990, 84.6], [-990, 138]), Z([-990, 138], [-990, 144.5], true), Z([-990, 144.5], [-990, 189]), Z([-990, 189], [-1034, 189]),
  ];
})();
const FELD = 2.6;                 // Pfostenabstand (ungefähr, passt sich der Länge an)
const ZINK = '#a7aeb0';

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _p = new THREE.Vector3();
const _s = new THREE.Vector3(1, 1, 1);
const UP = new THREE.Vector3(0, 1, 0);
const _c = new THREE.Color();

const farbe = (geo, hex) => {
  _c.set(hex);
  const n = geo.attributes.position.count;
  const a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = _c.r; a[i * 3 + 1] = _c.g; a[i * 3 + 2] = _c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
};
/** Rohr von a nach b (Raumpunkte) */
const rohr = (a, b, r, hex = ZINK, n = 6) => {
  const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
  const l = d.length();
  const g = new THREE.CylinderGeometry(r, r, l, n, 1);
  g.applyQuaternion(_q.setFromUnitVectors(UP, d.normalize()));
  return farbe(g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), hex);
};
/** Maschendraht, w × (y1 − y0), 10 Maschen je Meter; mitte bei x = 0 */
const netz = (w, y0, y1) => {
  const g = new THREE.PlaneGeometry(w, y1 - y0).translate(0, (y0 + y1) / 2, 0);
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * w * 5, uv.getY(i) * (y1 - y0) * 5);
  return farbe(g, '#ffffff');
};

let mats = null;
function stoffe() {
  if (mats) return mats;
  const n = 64;
  const t = alphaTexture(n, n, (x, y) => { // zwei Drahtscharen über Kreuz, je Kachel 2 × 2 Maschen
    const k = n / 2;
    const a = Math.abs((((x + y + 0.5) % k) + k) % k - k / 2);
    const b = Math.abs((((x - y + 0.5) % k) + k) % k - k / 2);
    return Math.max(0, 2.1 - Math.min(a, b) * 0.62);
  }, [184, 191, 193]);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 4;
  mats = {
    draht: new THREE.MeshStandardMaterial({ map: t, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.55, metalness: 0.45 }),
    stahl: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.55 }),
  };
  return mats;
}

/**
 * list: { a: [x, z], b: [x, z], y, h } = Zaun, dazu tor: true = ein Torflügel am Stück,
 * { schranke: [x, z], y, hin: [dx, dz], l, hoch } = Schrankenbaum (hoch = offen, steht schräg nach oben)
 */
export function bauZaeune(brk, colliders, list) {
  list = [...(list || []), ...FLUG];
  const M = stoffe();
  const H = ZAUN_HOCH;
  brk.kind('zaunNetz', netz(1, 0.08, H - 0.03), { material: M.draht, shadow: false });
  brk.kind('zaunRohr', mergeGeometries([rohr([-0.5, H - 0.03, 0], [0.5, H - 0.03, 0], 0.024), rohr([-0.5, 0.09, 0], [0.5, 0.09, 0], 0.014, ZINK, 4)]), { material: M.stahl });
  brk.kind('zaunPfosten', mergeGeometries([rohr([0, 0, 0], [0, H, 0], 0.034, ZINK, 8), farbe(new THREE.SphereGeometry(0.045, 8, 5).translate(0, H, 0), ZINK)]), { material: M.stahl });
  const at = (x, y, z, rot, sx = 1) => _m.compose(_p.set(x, y, z), _q.setFromAxisAngle(UP, rot), _s.set(sx, 1, 1));
  const stand = (x, y, z, rot) => ({ x, y, z, n: 0, ref: brk.inst('zaunPfosten', at(x, y, z, rot)), um: null });
  const kasten = (it) => { // Kamera schaut durch den Draht hindurch
    const ex = Math.abs(it.ux) * it.hl + Math.abs(it.uz) * it.hw;
    const ez = Math.abs(it.uz) * it.hl + Math.abs(it.ux) * it.hw;
    it.col = { obb: true, cx: it.x, cz: it.z, ux: it.ux, uz: it.uz, hl: it.hl, hw: it.hw, minX: it.x - ex, maxX: it.x + ex, minZ: it.z - ez, maxZ: it.z + ez, minY: it.y - 0.6, maxY: it.y + it.h, cam: false };
    colliders.push(it.col);
    return brk.add(it, colliders);
  };
  for (const Z of list) {
    const y = Z.y;
    if (Z.schranke) { schranke(brk, kasten, Z, M); continue; }
    const [ax, az] = Z.a;
    const [bx, bz] = Z.b;
    const l = Math.hypot(bx - ax, bz - az);
    const ux = (bx - ax) / l;
    const uz = (bz - az) / l;
    const rot = Math.atan2(-uz, ux);
    const rest = { type: 'zaun', y, rot, ux, uz, hw: 0.05, h: H, thr: 3, metal: true, wieder: true, klang: 'scheppern', pieceMat: [M.draht, M.stahl] };
    if (Z.tor) {
      const g = torRahmen(l);
      const name = `tor${l.toFixed(2)}`;
      brk.kind(`${name}n`, netz(l - 0.1, 0.16, H - 0.04), { material: M.draht, shadow: false });
      brk.kind(name, g, { material: M.stahl });
      const x = (ax + bx) / 2;
      const z = (az + bz) / 2;
      kasten({ ...rest, x, z, hl: l / 2, mass: 70 + l * 9, refs: [brk.inst(`${name}n`, at(x, y, z, rot)), brk.inst(name, at(x, y, z, rot))], piece: () => mergeGeometries([netz(l - 0.1, 0.16, H - 0.04), torRahmen(l)], true) });
      continue;
    }
    const n = Math.max(1, Math.round(l / FELD));
    const w = l / n;
    let vor = stand(ax, y, az, rot);
    for (let i = 0; i < n; i++) {
      const x = ax + ux * w * (i + 0.5);
      const z = az + uz * w * (i + 0.5);
      const nach = stand(ax + ux * w * (i + 1), y, az + uz * w * (i + 1), rot);
      const P = [vor, nach];
      P.forEach((p) => { p.n++; });
      kasten({
        ...rest, x, z, hl: w / 2, mass: 34,
        refs: [brk.inst('zaunNetz', at(x, y, z, rot, w)), brk.inst('zaunRohr', at(x, y, z, rot, w))],
        piece: () => mergeGeometries([netz(w, 0.08, H - 0.03), mergeGeometries([rohr([-w / 2, H - 0.03, 0], [w / 2, H - 0.03, 0], 0.024), rohr([-w / 2, 0.09, 0], [w / 2, 0.09, 0], 0.014, ZINK, 4)])], true),
        bruch: (vx, vz) => P.forEach((p) => knick(p, vx, vz)),
        heil: () => P.forEach((p) => richten(p)),
      });
      vor = nach;
    }
  }

  function knick(p, vx, vz) {
    if (--p.n > 0) return;
    const [k, i] = p.ref;
    p.um = new THREE.Matrix4();
    k.mesh.getMatrixAt(i, p.um);
    const v = Math.hypot(vx, vz) || 1;
    // knapp über dem Boden umgelegt, in Fahrtrichtung
    _q.setFromAxisAngle(_p.set(vz / v, 0, -vx / v), 1.38);
    k.mesh.setMatrixAt(i, _m.compose(_p.set(p.x, p.y, p.z), _q, _s.set(1, 1, 1)));
    k.mesh.instanceMatrix.needsUpdate = true;
  }
  function richten(p) {
    p.n++;
    if (!p.um) return;
    const [k, i] = p.ref;
    k.mesh.setMatrixAt(i, p.um);
    k.mesh.instanceMatrix.needsUpdate = true;
    p.um = null;
  }
}

/** Torflügel: Rahmen aus Rohr mit Strebe und zwei Zwischenpfosten */
function torRahmen(l) {
  const H = ZAUN_HOCH;
  const a = -l / 2 + 0.05;
  const b = l / 2 - 0.05;
  const g = [];
  for (const y of [0.16, H - 0.04]) g.push(rohr([a, y, 0], [b, y, 0], 0.034, ZINK, 7));
  const n = Math.max(2, Math.round(l / 2.2));
  for (let i = 0; i <= n; i++) { const x = a + ((b - a) * i) / n; g.push(rohr([x, 0.16, 0], [x, H - 0.04, 0], i % n ? 0.022 : 0.036, ZINK, 7)); }
  for (let i = 0; i < n; i++) { const x0 = a + ((b - a) * i) / n; const x1 = a + ((b - a) * (i + 1)) / n; g.push(rohr([x0, i % 2 ? H - 0.04 : 0.16, 0], [x1, i % 2 ? 0.16 : H - 0.04, 0], 0.016, ZINK, 5)); }
  for (const x of [a + 0.3, b - 0.3]) g.push(farbe(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 10).rotateX(Math.PI / 2).translate(x, 0.09, 0), '#2b2e31'));
  return mergeGeometries(g);
}

/** Schrankenbaum rot-weiß; Drehpunkt 0,95 m über dem Sockel */
function baum(l) {
  const g = [];
  const n = Math.round(l / 0.6);
  for (let i = 0; i < n; i++) g.push(farbe(new THREE.BoxGeometry(l / n, 0.12, 0.06).translate((l * (i + 0.5)) / n, 0, 0), i % 2 ? '#b3261c' : '#e9e7e0'));
  g.push(farbe(new THREE.BoxGeometry(0.5, 0.24, 0.1).translate(-0.2, 0, 0), '#4a4f53'));
  return mergeGeometries(g);
}

function schranke(brk, kasten, Z, M) {
  const [x, z] = Z.schranke;
  const [dx, dz] = Z.hin;
  const l = Z.l || 4;
  const kipp = Z.hoch ? 1.38 : 0;
  const name = `schranke${l.toFixed(1)}`;
  const geo = baum(l);
  brk.kind(name, geo, { material: M.stahl });
  const rot = Math.atan2(-dz, dx);
  const q = new THREE.Quaternion().setFromAxisAngle(UP, rot).multiply(_q.setFromAxisAngle(_p.set(0, 0, 1), kipp));
  const m = new THREE.Matrix4().compose(new THREE.Vector3(x, Z.y + 0.95, z), q, new THREE.Vector3(1, 1, 1));
  const r = kipp ? 0.25 : l / 2 + 0.2;           // offen: nur der Sockel steht im Weg
  kasten({
    type: 'schranke', x: x + dx * (kipp ? 0 : r - 0.4), z: z + dz * (kipp ? 0 : r - 0.4), y: Z.y, rot, ux: dx, uz: dz, hl: r, hw: 0.08, h: 1.08, thr: 3, mass: 26, metal: true, wieder: true, klang: 'scheppern',
    refs: [brk.inst(name, m)], pieceMat: M.stahl, piece: () => baum(l).rotateZ(kipp).translate(kipp ? 0 : 0.4 - r, 0.95, 0),
  });
}
