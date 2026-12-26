import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as TX from './textures.js';

// Bushaltestellen in der Stadt: Unterstand mit Glasdach, Bank, Fahrplan und beleuchteter Werbung,
// dazu Haltestellenschild und gelbe Bucht auf der Fahrbahn. Alle Haltestellen zusammen sind nur
// vier Netze. Warteplätze für Passanten landen in `seats` (npcacts.js).

const COUNT = 14;
const NAMES = ['Rathausplatz', 'Alte Post', 'Lindenhof', 'Nordpark', 'Museum', 'Markthalle', 'Kanalstraße', 'Oper', 'Uferweg', 'Stadtbad', 'Gartenstraße', 'Südtor', 'Bibliothek', 'Werftallee'];

// Zeichenfläche: 4 Spalten × 1 Zeile (drei Plakate, ein Fahrplan), darunter das runde Schild
function atlas(renderer) {
  return TX.canvasTexture(renderer, 1024, 512, (g, w, h) => {
    const cw = w / 4;
    const text = (t, x, y, size, col, weight = 'bold') => { g.fillStyle = col; g.font = `${weight} ${size}px sans-serif`; g.textAlign = 'center'; g.fillText(t, x, y); };
    // Plakat 1: Limonade
    let gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#ff9a3c'); gr.addColorStop(1, '#e0385a');
    g.fillStyle = gr; g.fillRect(0, 0, cw, h);
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.arc(cw / 2, 270, 100, 0, 7); g.fill();
    g.fillStyle = '#fff3d6'; g.beginPath(); g.moveTo(84, 180); g.lineTo(172, 180); g.lineTo(160, 390); g.lineTo(96, 390); g.fill();
    g.fillStyle = '#ffb01f'; g.beginPath(); g.moveTo(88, 225); g.lineTo(168, 225); g.lineTo(159, 383); g.lineTo(97, 383); g.fill();
    g.strokeStyle = '#2f8f5b'; g.lineWidth = 9; g.beginPath(); g.moveTo(140, 330); g.lineTo(166, 128); g.stroke();
    g.fillStyle = '#ffe27a'; g.beginPath(); g.arc(94, 182, 28, 0, 7); g.fill();
    text('ZITRO', cw / 2, 80, 62, '#ffffff'); text('eiskalt gepresst', cw / 2, 446, 27, '#ffffff', 'normal');
    // Plakat 2: Skigebiet
    const x2 = cw;
    gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, '#2f7fc4'); gr.addColorStop(0.75, '#bfe2f7');
    g.fillStyle = gr; g.fillRect(x2, 0, cw, h);
    g.fillStyle = '#eef5fb'; g.beginPath(); g.moveTo(x2, 420); g.lineTo(x2 + 90, 190); g.lineTo(x2 + 140, 280); g.lineTo(x2 + 190, 160); g.lineTo(x2 + cw, 330); g.lineTo(x2 + cw, h); g.lineTo(x2, h); g.fill();
    g.fillStyle = '#9fb9cf'; g.beginPath(); g.moveTo(x2 + 90, 190); g.lineTo(x2 + 110, 330); g.lineTo(x2 + 140, 280); g.fill();
    g.strokeStyle = '#d8382f'; g.lineWidth = 8; g.beginPath(); g.moveTo(x2 + 180, 240); g.quadraticCurveTo(x2 + 90, 330, x2 + 170, 400); g.stroke();
    text('AB IN DEN', x2 + cw / 2, 62, 36, '#ffffff'); text('SCHNEE', x2 + cw / 2, 112, 52, '#ffffff'); text('nur 20 Minuten', x2 + cw / 2, 476, 26, '#1f4f7a');
    // Plakat 3: Wohnen
    const x3 = cw * 2;
    g.fillStyle = '#17161f'; g.fillRect(x3, 0, cw, h);
    for (let i = 0; i < 9; i++) {
      const bw = 20 + ((i * 37) % 17);
      const bh = 90 + ((i * 71) % 150);
      g.fillStyle = '#2b2a3a'; g.fillRect(x3 + 12 + i * 26, 400 - bh, bw, bh);
      g.fillStyle = '#e6c26a';
      for (let k = 0; k < 12; k++) if ((i * 7 + k * 5) % 4 === 0) g.fillRect(x3 + 15 + i * 26 + (k % 2) * 8, 400 - bh + 8 + ((k / 2) | 0) * 15, 5, 8);
    }
    text('SKYLINE', x3 + cw / 2, 74, 46, '#e6c26a'); text('RESIDENZ', x3 + cw / 2, 116, 34, '#f4efe2'); text('Wohnen mit Aussicht', x3 + cw / 2, 452, 23, '#f4efe2', 'normal');
    // Fahrplan
    const x4 = cw * 3;
    g.fillStyle = '#f5f4ee'; g.fillRect(x4, 0, cw, h / 2);
    g.fillStyle = '#1f7a4a'; g.fillRect(x4, 0, cw, 42);
    text('Linie 7  ·  12  ·  N3', x4 + cw / 2, 30, 24, '#ffffff');
    g.fillStyle = '#3a3a38';
    for (let r = 0; r < 9; r++) for (let c = 0; c < 6; c++) if ((r * 5 + c * 3) % 7) g.fillRect(x4 + 18 + c * 39, 60 + r * 20, c ? 26 : 16, 8);
    // Haltestellenschild
    g.fillStyle = '#1f7a4a'; g.fillRect(x4, h / 2, cw, h / 2);
    g.fillStyle = '#ffd21f'; g.beginPath(); g.arc(x4 + cw / 2, 384, 116, 0, 7); g.fill();
    g.strokeStyle = '#1f7a4a'; g.lineWidth = 16; g.beginPath(); g.arc(x4 + cw / 2, 384, 96, 0, 7); g.stroke();
    text('H', x4 + cw / 2, 439, 154, '#1f7a4a');
  });
}

const quad = (w, h, u0, v0, u1, v1) => {
  const g = new THREE.PlaneGeometry(w, h);
  const uv = g.attributes.uv;
  for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) ? u1 : u0, uv.getY(i) ? v1 : v0);
  return g.toNonIndexed();
};

/**
 * env: { scene, renderer, colliders, propMat, markMat, box(w,h,d,farbe), nightLights, seed, BLOCK, LOT, HALF, CURB, skip(x,z) }
 * @returns {{ list, seats }} list: { x, z, rot, name } je Haltestelle
 */
export function buildStops(env) {
  const { scene, renderer, colliders, propMat, box, nightLights, BLOCK, LOT, HALF, CURB } = env;
  const rand = TX.mulberry32(env.seed || 4711);
  const list = [];
  const seats = [];
  const solid = [];
  const glass = [];
  const print = [];
  const marks = [];
  const busy = (x0, x1, z0, z1) => colliders.some((c) => c.maxX > x0 && c.minX < x1 && c.maxZ > z0 && c.minZ < z1 && !(c.minY > 5));
  const SIDES = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  const { spots = null, H = null } = env;
  if (spots) for (const o of spots) build(o.x, o.z, o.y, o.rot, o.name);
  else for (let tries = 0; tries < 900 && list.length < COUNT; tries++) {
    const i = Math.floor(rand() * HALF * 2) - HALF;
    const j = Math.floor(rand() * HALF * 2) - HALF;
    const [nx, nz] = SIDES[(rand() * 4) | 0];
    const s = (rand() - 0.5) * 16;
    // Stadtrand: dort fährt niemand am Gehweg entlang
    const bx = (i + 0.5) * BLOCK;
    const bz = (j + 0.5) * BLOCK;
    const D = LOT / 2 - 0.85;
    const x = bx + nx * D + Math.abs(nz) * s;
    const z = bz + nz * D + Math.abs(nx) * s;
    if (env.skip?.(x, z)) continue;
    if (list.some((o) => Math.hypot(o.x - x, o.z - z) < 62)) continue;
    const ax = Math.abs(nz) * 3.1 + Math.abs(nx) * 0.75;
    const az = Math.abs(nx) * 3.1 + Math.abs(nz) * 0.75;
    if (busy(x - ax, x + ax, z - az, z + az)) continue;
    build(x, z, CURB, Math.atan2(nx, nz), NAMES[list.length % NAMES.length]);
  }
  function build(x, z, y, rot, name) {
    const nx = Math.sin(rot);
    const nz = Math.cos(rot);
    const k = list.length;
    list.push({ x, z, y, rot, name });
    const M = new THREE.Matrix4().makeRotationY(rot).setPosition(x, y, z);
    const add = (to, g) => {
      g.applyMatrix4(M);
      if (to === marks && H) { // Linien liegen auf der (geneigten) Fahrbahn
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)) + 0.014);
      }
      to.push(g);
    };
    // Gestell: vier Pfosten, Dachrahmen, Bank, Sockel der Werbetafel
    for (const [px, pz] of [[-1.7, -0.45], [1.7, -0.45], [-1.7, 0.4], [1.7, 0.4]]) add(solid, box(0.07, 2.35, 0.07, '#3a4046').translate(px, 0, pz));
    add(solid, box(3.7, 0.07, 0.08, '#3a4046').translate(0, 2.35, -0.55));
    add(solid, box(3.7, 0.12, 0.08, '#2f6b4a').translate(0, 2.33, 0.6));
    for (const px of [-1.81, 1.81]) add(solid, box(0.08, 0.07, 1.2, '#3a4046').translate(px, 2.35, 0.02));
    add(solid, box(3.4, 0.05, 0.05, '#3a4046').translate(0, 0.35, -0.45));
    add(solid, box(1.75, 0.05, 0.38, '#8a6040').translate(-0.6, 0.44, -0.22));
    for (const px of [-1.3, 0.1]) add(solid, box(0.06, 0.44, 0.3, '#2b2d30').translate(px, 0, -0.22));
    // Werbetafel an der linken Seite (Kasten, beide Seiten bedruckt)
    add(solid, box(0.12, 2.0, 0.92, '#2b2d30').translate(-1.7, 0.2, -0.02));
    const p = k % 3;
    for (const side of [1, -1]) add(print, quad(0.8, 1.6, p / 4 + 0.002, 0.002, (p + 1) / 4 - 0.002, 0.998).rotateY((side * Math.PI) / 2).translate(-1.7 + side * 0.066, 1.22, -0.02));
    // Fahrplan an der Rückwand, Schild am Mast
    add(print, quad(0.62, 0.62, 0.752, 0.502, 0.998, 0.998).translate(1.15, 1.45, -0.41));
    add(solid, box(0.06, 2.7, 0.06, '#c9ccd1').translate(2.55, 0, 0.3));
    add(solid, box(0.05, 0.56, 0.56, '#1f7a4a').translate(2.55, 2.42, 0.3));
    for (const side of [1, -1]) add(print, quad(0.52, 0.52, 0.752, 0.002, 0.998, 0.498).rotateY((side * Math.PI) / 2).translate(2.55 + side * 0.03, 2.7, 0.3));
    // Glas: Rückwand, rechte Seite, Dach
    add(glass, quad(3.3, 1.85, 0, 0, 1, 1).translate(0, 1.38, -0.45));
    add(glass, quad(3.6, 1.15, 0, 0, 1, 1).rotateX(-Math.PI / 2).translate(0, 2.4, 0.02));
    // Bucht: gelbe Linien auf der Fahrbahn (vor dem Bordstein)
    const y0 = -CURB + 0.006;
    const curb = 0.85;
    for (const [lx, lz, lw, ld] of [[0, curb + 2.35, 13, 0.14], [-6.5, curb + 1.25, 0.14, 2.3], [6.5, curb + 1.25, 0.14, 2.3]]) add(marks, new THREE.PlaneGeometry(lw, ld, Math.max(1, Math.round(lw / 2)), 1).rotateX(-Math.PI / 2).translate(lx, y0, lz).toNonIndexed());
    for (let q = 0; q < 6; q++) {
      const g = new THREE.PlaneGeometry(2.55, 0.12).rotateX(-Math.PI / 2).rotateY(q % 2 ? 0.75 : -0.75).translate(-5.2 + q * 2.08, y0, curb + 1.25);
      add(marks, g.toNonIndexed());
    }
    // Hindernisse: Rückwand, Werbetafel, Mast (Dach ist begehbar)
    const ux = Math.cos(rot);
    const uz = -Math.sin(rot);
    const wall = (lx, lz, hl, hw, y0c, y1c) => {
      const cx = x + lx * ux + lz * nx;
      const cz = z + lx * uz + lz * nz;
      const ex = Math.abs(ux) * hl + Math.abs(uz) * hw;
      const ez = Math.abs(uz) * hl + Math.abs(ux) * hw;
      colliders.push({ minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez, minY: y + y0c, maxY: y + y1c, cam: false, camPush: true });
    };
    wall(0, -0.45, 1.75, 0.05, -1, 2.4);
    wall(-1.7, -0.02, 0.07, 0.47, -1, 2.3);
    wall(2.55, 0.3, 0.05, 0.05, -1, 2.9);
    wall(-0.6, -0.22, 0.87, 0.18, -1, 0.5);
    // Plätze: zwei auf der Bank, drei stehend; danach außen herum zurück auf den Gehweg
    const at = (lx, lz) => [x + lx * ux + lz * nx, z + lx * uz + lz * nz];
    const via = [at(2.05, -0.05), at(2.1, -1.15)];
    const seat = (kind, lx, lz, w = via) => { const [sx, sz] = at(lx, lz); seats.push({ kind, x: sx, y, z: sz, rot, via: w, stop: k, hy: kind === 'sit' ? -0.02 : 0 }); };
    seat('sit', -1.05, -0.18);
    seat('sit', -0.2, -0.18);
    seat('stand', 0.75, 0.05);
    seat('stand', 1.35, 0.25);
    seat('stand', 2.1, -0.2, [at(2.1, -1.15)]);
  }
  const mesh = (geos, mat, o = {}) => {
    const m = new THREE.Mesh(mergeGeometries(geos), mat);
    m.matrixAutoUpdate = false;
    m.castShadow = !!o.shadow;
    m.receiveShadow = !!o.recv;
    if (o.order) m.renderOrder = o.order;
    m.userData.outdoor = true;
    scene.add(m);
    return m;
  };
  if (list.length) {
    mesh(solid, propMat, { shadow: true, recv: true });
    mesh(marks, env.markMat, { recv: true });
    const tex = atlas(renderer);
    const adMat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
    nightLights.windows.push(adMat);
    mesh(print, adMat);
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfd8dc, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false });
    mesh(glass, glassMat, { order: 1 });
  }
  return { list, seats };
}
