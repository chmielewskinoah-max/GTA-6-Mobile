import * as THREE from 'three';
import { paint } from './geom.js';
import * as TX from './textures.js';
import { buildLightPlane, PLANE_LIVERIES, PLANE_BOXES } from './aircraft.js';
import { shopFront } from './shopfronts.js';

// Begehbare Gebäude: ein kleiner Bausatz (Wände mit Türen und Fenstern, Böden, Decken, Treppen,
// Innenraum-Zonen für die Kamera, Aktionspunkte) und damit gebaut: Diner, Flugplatz-Terminal
// mit Café und Flugschule, Werkstatt mit Autohaus, Tower mit Wendeltreppe und Flugleitung, Hangars.

const SOLID = {};                 // fest, Kamera stößt an
const FURN = { cam: false };      // Möbel: fest, Kamera ignoriert sie

// ---------------------------------------------------------------- Geometrie

/** Ringsektor als Prisma (Winkel von +x Richtung +z), z. B. eine Stufe der Wendeltreppe. */
function sectorGeo(r0, r1, a0, a1, y0, y1, seg = 2) {
  const pos = [];
  const P = (r, a, y) => [r * Math.cos(a), y, r * Math.sin(a)];
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < seg; i++) {
    const b0 = a0 + ((a1 - a0) * i) / seg;
    const b1 = a0 + ((a1 - a0) * (i + 1)) / seg;
    quad(P(r0, b0, y1), P(r0, b1, y1), P(r1, b1, y1), P(r1, b0, y1));
    quad(P(r0, b0, y0), P(r1, b0, y0), P(r1, b1, y0), P(r0, b1, y0));
    quad(P(r1, b0, y0), P(r1, b0, y1), P(r1, b1, y1), P(r1, b1, y0));
    quad(P(r0, b0, y0), P(r0, b1, y0), P(r0, b1, y1), P(r0, b0, y1));
  }
  quad(P(r0, a0, y0), P(r0, a0, y1), P(r1, a0, y1), P(r1, a0, y0));
  quad(P(r0, a1, y0), P(r1, a1, y0), P(r1, a1, y1), P(r0, a1, y1));
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Achteckiger Boden-Ring: innen kreisrund (rIn), außen Achteck mit Seitenmitten auf den Achsen (Abstand ap). */
function ringGeo(rIn, ap, y0, y1) {
  const pos = [];
  const N = 48;
  const step = (Math.PI * 2) / N;
  const rOut = (a) => {
    const k = Math.round(a / (Math.PI / 4));
    return ap / Math.cos(a - k * (Math.PI / 4));
  };
  const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
  for (let i = 0; i < N; i++) {
    const a = i * step;
    const b = (i + 1) * step;
    const ia = [rIn * Math.cos(a), rIn * Math.sin(a)];
    const ib = [rIn * Math.cos(b), rIn * Math.sin(b)];
    const oa = [rOut(a) * Math.cos(a), rOut(a) * Math.sin(a)];
    const ob = [rOut(b) * Math.cos(b), rOut(b) * Math.sin(b)];
    quad([ia[0], y1, ia[1]], [ib[0], y1, ib[1]], [ob[0], y1, ob[1]], [oa[0], y1, oa[1]]);
    quad([ia[0], y0, ia[1]], [oa[0], y0, oa[1]], [ob[0], y0, ob[1]], [ib[0], y0, ib[1]]);
    quad([oa[0], y0, oa[1]], [oa[0], y1, oa[1]], [ob[0], y1, ob[1]], [ob[0], y0, ob[1]]);
    quad([ia[0], y0, ia[1]], [ib[0], y0, ib[1]], [ib[0], y1, ib[1]], [ia[0], y1, ia[1]]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Achteck-Prisma mit Seitenmitten auf den Achsen (Abstand ap). */
const octGeo = (ap, h, open = false) => new THREE.CylinderGeometry(ap / Math.cos(Math.PI / 8), ap / Math.cos(Math.PI / 8), h, 8, 1, open).rotateY(Math.PI / 8);

// ---------------------------------------------------------------- Bausatz

/**
 * ctx: put(x, z, key, material, geo), colliders, nightLights, keys: [[material, key]] (bestehende Töpfe),
 * glows (Leuchtpunkte), parking (parkende Autos).
 */
export function createInteriorKit(renderer, ctx) {
  const { put, colliders, nightLights } = ctx;
  const zones = [];
  const interactions = [];
  const repairZones = [];
  const bays = []; // Werkstätten mit Rolltor (workshop.js)
  const frames = []; // alle Gebäude (finish() teilt sie in Hülle und Einrichtung)

  // Grundhelligkeit innen: Flächen leuchten ein wenig in ihrer eigenen Farbe (nachts mehr).
  // Wirkt wie Raumbeleuchtung, ohne echte Lichtquellen (die auf dem Handy teuer wären).
  const fill = { value: 0.27 };
  const panels = [];
  nightLights.windows.push({
    set emissiveIntensity(v) {
      fill.value = 0.27 + v * 0.55;
      for (const m of panels) m.emissiveIntensity = 0.25 + v * 0.75;
    },
  });
  // Lampen mit Abfall (nur Räume, die ctx.lamps mitbringen): { pos: [Vector4 (Kamerakoordinaten, 1/Reichweite²)], col: [Vector3] }
  // Im Shader gerechnet wie die Grundhelligkeit – keine echten Lichtquellen, keine neuen Shader für den Rest der Welt.
  const lamps = ctx.lamps || null;
  const withFill = (m) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uFill = fill;
      if (lamps) {
        const n = lamps.pos.value.length;
        sh.uniforms.uLp = lamps.pos;
        sh.uniforms.uLc = lamps.col;
        const Z = ctx.wohn; // eigenes Lichtmodell der Wohnung (wohnlicht.js); die Werkstatt-Hallen nutzen dieselben Materialien ohne
        if (Z) Object.assign(sh.uniforms, Z.uniforms);
        sh.fragmentShader = `uniform float uFill;\nuniform vec4 uLp[${n}];\nuniform vec3 uLc[${n}];\n${Z ? Z.KOPF : ''}` + sh.fragmentShader.replace('#include <aomap_fragment>', Z ? Z.aussen : '#include <aomap_fragment>').replace(
          '#include <emissivemap_fragment>',
          `#include <emissivemap_fragment>
          ${Z ? `${Z.RUMPF} else` : ''} {
            vec3 lampSum = uFill * vec3(1.0, 0.95, 0.88);
            for (int i = 0; i < ${n}; i++) {
              vec3 L = uLp[i].xyz + vViewPosition;
              float d2 = dot(L, L);
              float w = 0.3 + 0.7 * max(0.0, dot(normal, L) * inversesqrt(d2 + 0.0001));
              lampSum += uLc[i] * (w / (1.0 + d2 * uLp[i].w));
            }
            totalEmissiveRadiance += diffuseColor.rgb * lampSum;
          }`,
        );
        return;
      }
      sh.fragmentShader = 'uniform float uFill;\n' + sh.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        '#include <emissivemap_fragment>\n\ttotalEmissiveRadiance += diffuseColor.rgb * uFill * vec3(1.0, 0.94, 0.84);',
      );
    };
    m.customProgramCacheKey = () => (lamps ? `interiorLamps${lamps.pos.value.length}${ctx.wohn ? 'W' : ''}` : 'interiorFill');
    return m;
  };
  const tex = (w, h, draw, opts) => TX.canvasTexture(renderer, w, h, draw, opts);
  const floorMat = (draw, rough = 0.6, metal = 0) => withFill(new THREE.MeshStandardMaterial({ map: tex(256, 256, draw, { repeat: true, seed: 7 }), roughness: rough, metalness: metal }));

  const M = {
    int: withFill(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide })),
    gloss: withFill(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.1, side: THREE.DoubleSide })),
    steel: withFill(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.8, side: THREE.DoubleSide })),
    glass: new THREE.MeshStandardMaterial({ color: 0xb8d0dc, roughness: 0.04, metalness: 0.3, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide }),
    lamp: new THREE.MeshBasicMaterial({ color: 0xfff2da }),
    glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
    checker: floorMat((g, w, h) => {
      const n = 4;
      const s = w / n;
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        g.fillStyle = (i + j) % 2 ? '#1d1d20' : '#f1efe9';
        g.fillRect(i * s, j * s, s, s);
      }
    }, 0.35),
    concrete: floorMat((g, w, h, rand) => {
      g.fillStyle = '#b3ada3';
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 1400; k++) {
        const c = 150 + rand() * 50;
        g.fillStyle = `rgba(${c},${c - 4},${c - 10},0.18)`;
        g.fillRect(rand() * w, rand() * h, 2 + rand() * 3, 2 + rand() * 3);
      }
      for (let k = 0; k < 6; k++) {
        g.fillStyle = 'rgba(70,62,52,0.035)';
        g.beginPath();
        g.ellipse(rand() * w, rand() * h, 14 + rand() * 30, 8 + rand() * 18, rand() * 3, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = 'rgba(80,75,68,0.5)';
      g.fillRect(0, 0, w, 2);
      g.fillRect(0, 0, 2, h);
    }, 0.85),
    tile: floorMat((g, w, h, rand) => {
      g.fillStyle = '#e2dcd0';
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 900; k++) {
        g.fillStyle = rand() < 0.5 ? 'rgba(0,0,0,0.035)' : 'rgba(255,255,255,0.05)';
        g.fillRect(rand() * w, rand() * h, 3, 3);
      }
      g.fillStyle = '#bdb5a8';
      for (const p of [0, w / 2]) { g.fillRect(p, 0, 3, h); g.fillRect(0, p, w, 3); }
    }, 0.45),
    wood: floorMat((g, w, h, rand) => {
      const rows = 8;
      const rh = h / rows;
      for (let r = 0; r < rows; r++) {
        let x = -rand() * 120;
        while (x < w) {
          const len = 90 + rand() * 90;
          const c = 120 + rand() * 30;
          g.fillStyle = `rgb(${c + 40},${c},${c - 45})`;
          g.fillRect(x, r * rh, len, rh);
          g.fillStyle = 'rgba(60,35,20,0.5)';
          g.fillRect(x, r * rh, 2, rh);
          x += len;
        }
        g.fillStyle = 'rgba(60,35,20,0.45)';
        g.fillRect(0, r * rh, w, 2);
      }
    }, 0.55),
    polish: floorMat((g, w, h, rand) => {
      g.fillStyle = '#eeeeec';
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 60; k++) {
        g.strokeStyle = 'rgba(150,150,160,0.08)';
        g.beginPath();
        g.moveTo(rand() * w, rand() * h);
        g.lineTo(rand() * w, rand() * h);
        g.stroke();
      }
      g.fillStyle = '#c9c9c6';
      for (const p of [0, w / 2]) { g.fillRect(p, 0, 2, h); g.fillRect(0, p, w, 2); }
    }, 0.12, 0.1),
  };

  /** Tafel/Bildschirm mit eigener Textur; glow = leuchtet immer (Bildschirm). */
  const panel = (w, h, draw, glow = false) => {
    const t = tex(w, h, draw);
    if (glow) return new THREE.MeshBasicMaterial({ map: t });
    const m = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.3, roughness: 0.7 });
    panels.push(m);
    return m;
  };

  // Material → Topf-Schlüssel (gleiches Material = gleicher Topf = ein Draw-Call je Kachel)
  const keyOf = new Map(ctx.keys || []);
  keyOf.set(M.glass, 'glassIn'); // Scheiben werfen keine Schatten (Sonne fällt herein)
  const matKey = (m) => {
    if (!keyOf.has(m)) keyOf.set(m, `in${keyOf.size}`);
    return keyOf.get(m);
  };

  /** Kasten ohne eine Seite (k: 0 +x, 1 −x, 2 +y, 3 −y, 4 +z, 5 −z) – für verdeckte Flächen. */
  function boxWithout(g, k) {
    if (g.index) g = g.toNonIndexed();
    const out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(g.attributes)) {
      const n = a.itemSize;
      const arr = new a.array.constructor(a.array.length - 6 * n);
      arr.set(a.array.subarray(0, 6 * k * n), 0);
      arr.set(a.array.subarray(6 * (k + 1) * n), 6 * k * n);
      out.setAttribute(name, new THREE.BufferAttribute(arr, n, a.normalized));
    }
    g.dispose();
    return out;
  }
  /**
   * Außenhaut: eigenes Material mit Tiefen-Vorrang (polygonOffset). Der Vorrang zählt in Schritten
   * des Tiefenpuffers – nah an der Kamera winzig, in der Ferne entsprechend größer. So gewinnt die
   * Haut auch aus großer Entfernung gegen Wand und Einrichtung dahinter (sonst Flimmern).
   */
  const skinMats = new Map();
  const skinMat = (m) => {
    let c = skinMats.get(m);
    if (!c) {
      c = m.clone();
      c.onBeforeCompile = m.onBeforeCompile;
      c.customProgramCacheKey = m.customProgramCacheKey;
      c.polygonOffset = true;
      c.polygonOffsetFactor = -1;
      c.polygonOffsetUnits = -4;
      skinMats.set(m, c);
    }
    return c;
  };

  /** name: für die Raum-Verwaltung (rooms.js); show = ab dieser Entfernung ist die Einrichtung zu sehen. */
  function frame(x0, z0, rot, y0, name = '', show = 120) {
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    const W = (lx, lz) => [x0 + lx * c + lz * s, z0 - lx * s + lz * c];
    const worldBox = (xa, za, xb, zb, ya, yb) => {
      const [cx, cz] = W((xa + xb) / 2, (za + zb) / 2);
      return { cx, cz, ux: c, uz: -s, hl: (xb - xa) / 2, hw: (zb - za) / 2, minY: y0 + ya, maxY: y0 + yb };
    };
    const F = {
      x0, z0, y0, rot, W, M, name, show,
      items: [],      // { mat, geo, lb (lokale Hülle), shell }
      rooms: [],      // Innenraum-Zonen, lokal [xa, za, xb, zb, ya, yb]
      body: null,     // was als „drinnen“ gilt, lokal wie rooms (Standard: die Zonen)
      seals: null,    // Kästen, in denen die Kamera sicher drinnen ist (Standard: body)
      openings: [],   // Türen und Fenster nach draußen: { q: [4 Ecken], c, n }
      seeThrough: false,
      asShell: false, // gerade gebaute Teile gehören zur Hülle (Außenwände, Decke)
      /** Geometrie in lokalen Koordinaten (y relativ zu y0) einsortieren. */
      geo(g, mat = M.int) {
        if (g.index) g = g.toNonIndexed();
        g.computeBoundingBox();
        F.items.push({ mat, geo: g, lb: g.boundingBox, shell: F.asShell });
        g.boundingBox = null;
        g.rotateY(rot);
        g.translate(x0, y0, z0);
        return g;
      },
      /** Öffnung nach draußen (Tür, Tor, Fenster) in der Ebene von a nach b, Außenseite = Normale (nx, nz) lokal. */
      opening(ax, az, bx, bz, ya, yb, nx, nz) {
        const [x1, z1] = W(ax, az);
        const [x2, z2] = W(bx, bz);
        F.openings.push({
          q: [new THREE.Vector3(x1, y0 + ya, z1), new THREE.Vector3(x2, y0 + ya, z2), new THREE.Vector3(x2, y0 + yb, z2), new THREE.Vector3(x1, y0 + yb, z1)],
          c: { x: (x1 + x2) / 2, y: y0 + (ya + yb) / 2, z: (z1 + z2) / 2 },
          n: { x: nx * c + nz * s, z: -nx * s + nz * c },
          w: Math.hypot(bx - ax, bz - az), h: yb - ya,
        });
      },
      /** Kollisionskasten in beliebiger lokaler Richtung (dx, dz). */
      colDir(lx, lz, dx, dz, hl, hw, ya, yb, o = SOLID) {
        const [cx, cz] = W(lx, lz);
        const ux = dx * c + dz * s;
        const uz = -dx * s + dz * c;
        const ex = Math.abs(ux) * hl + Math.abs(uz) * hw;
        const ez = Math.abs(uz) * hl + Math.abs(ux) * hw;
        const col = {
          obb: true, cx, cz, ux, uz, hl, hw, minX: cx - ex, maxX: cx + ex, minZ: cz - ez, maxZ: cz + ez,
          minY: y0 + ya, maxY: y0 + yb, cam: o.cam ?? true, camPush: false, solid: o.solid ?? true,
        };
        if (o.ceil) col.ceil = true;
        if (o.noPush) col.noPush = true;
        if (o.soft) col.soft = true;
        colliders.push(col);
        return col;
      },
      col(lx, lz, hx, hz, ya, yb, o) {
        return F.colDir(lx, lz, 1, 0, hx, hz, ya, yb, o);
      },
      /** Quader: Mitte (lx, lz), Unterkante ly; o.ry dreht um die eigene Achse, o.col = Kollision. */
      box(lx, ly, lz, sx, sy, sz, color, o = {}) {
        const g = paint(new THREE.BoxGeometry(sx, sy, sz), color);
        if (o.ry) g.rotateY(o.ry);
        g.translate(lx, ly + sy / 2, lz);
        F.geo(g, o.mat || M.int);
        if (o.col) {
          const r = o.ry || 0;
          F.colDir(lx, lz, Math.cos(r), -Math.sin(r), sx / 2, sz / 2, ly, ly + sy, o.col === true ? SOLID : o.col);
        }
      },
      cyl(lx, ly, lz, rt, rb, h, seg, color, o = {}) {
        const g = paint(new THREE.CylinderGeometry(rt, rb, h, seg, 1, !!o.open), color).translate(lx, ly + h / 2, lz);
        F.geo(g, o.mat || M.int);
        if (o.col) {
          const r = Math.max(rt, rb);
          F.col(lx, lz, r, r, ly, ly + h, o.col === true ? SOLID : o.col);
        }
      },
      /**
       * Wand von a nach b (lokal), Dicke t, Höhe h ab y. holes: [{ s (Mitte ab a), w, y0, y1, glass }].
       * skin: { side (+1 links von a→b, -1 rechts), color, mat } = Außenhaut in anderem Material.
       */
      wall(ax, az, bx, bz, o) {
        const L = Math.hypot(bx - ax, bz - az);
        const dx = (bx - ax) / L;
        const dz = (bz - az) / L;
        const y = o.y || 0;
        const H = o.h;
        const t = o.t || 0.2;
        const ang = Math.atan2(-dz, dx);
        const nx = -dz;
        const nz = dx;
        const piece = (s0, s1, ya, yb, isGlass) => {
          if (s1 - s0 < 0.01 || yb - ya < 0.01) return;
          const sm = (s0 + s1) / 2;
          const cx = ax + dx * sm;
          const cz = az + dz * sm;
          // mit Außenhaut: die Wandseite darunter weglassen (sie wäre ohnehin verdeckt und flimmert
          // aus der Ferne durch die nur wenige Zentimeter davor liegende Haut)
          let g = paint(new THREE.BoxGeometry(s1 - s0, yb - ya, isGlass ? 0.03 : t), isGlass ? '#ffffff' : o.color || '#eeeeee');
          if (!isGlass && o.skin) g = boxWithout(g, o.skin.side > 0 ? 4 : 5);
          g.translate(0, (ya + yb) / 2, 0).rotateY(ang).translate(cx, 0, cz);
          F.geo(g, isGlass ? M.glass : o.mat || M.int);
          if (!isGlass && o.skin) {
            const off = (t / 2 + 0.025) * o.skin.side;
            // nur an den Enden der Wand überstehen (Ecken schließen); an Fenstern und Türen stoßen die
            // Stücke genau aneinander – überlappende, deckungsgleiche Flächen würden flimmern
            const e0 = s0 <= 0.001 ? 0.025 : 0;
            const e1 = s1 >= L - 0.001 ? 0.025 : 0;
            const shift = (e1 - e0) / 2;
            let g2 = paint(new THREE.BoxGeometry(s1 - s0 + e0 + e1, yb - ya, 0.05), o.skin.color);
            g2 = boxWithout(g2, o.skin.side > 0 ? 5 : 4); // Innenseite der Haut liegt auf der Wand
            g2.translate(shift, (ya + yb) / 2, 0).rotateY(ang).translate(cx + nx * off, 0, cz + nz * off);
            F.geo(g2, skinMat(o.skin.mat));
          }
          if (o.col !== false) F.colDir(cx, cz, dx, dz, (s1 - s0) / 2, Math.max(t, 0.12) / 2, ya, yb, { cam: o.cam ?? true });
        };
        const holes = (o.holes || []).map((h) => ({ a: h.s - h.w / 2, b: h.s + h.w / 2, y0: h.y0 || 0, y1: h.y1, glass: h.glass })).sort((p, q) => p.a - q.a);
        let s0 = 0;
        const wasShell = F.asShell;
        if (o.skin) F.asShell = true; // Außenwand
        for (const h of holes) {
          if (o.skin) F.opening(ax + dx * h.a, az + dz * h.a, ax + dx * h.b, az + dz * h.b, y + h.y0, y + h.y1, nx * o.skin.side, nz * o.skin.side);
          piece(s0, h.a, y, y + H);
          piece(h.a, h.b, y, y + h.y0);
          piece(h.a, h.b, y + h.y1, y + H);
          // Scheibe ringsum 3 mm kleiner: sonst liegen ihre Kanten (Glas ist beidseitig) genau auf
          // Sturz, Brüstung und Laibung und flimmern
          if (h.glass) piece(h.a + 0.003, h.b - 0.003, y + h.y0 + 0.003, y + h.y1 - 0.003, true);
          s0 = h.b;
        }
        piece(s0, L, y, y + H);
        F.asShell = wasShell;
      },
      /** Bodenbelag (nur Optik), UV in Metern / uvs. */
      floor(xa, za, xb, zb, y, mat, uvs = 1) {
        const g = new THREE.PlaneGeometry(xb - xa, zb - za).rotateX(-Math.PI / 2).translate((xa + xb) / 2, y, (za + zb) / 2);
        const p = g.attributes.position;
        const uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / uvs, p.getZ(i) / uvs);
        F.geo(g, mat);
      },
      /** Halbe Kreisscheibe als Boden/Decke (Mitte cx, Radius r, Winkel a0..a0+π von +x Richtung +z). */
      halfDisc(cx, cz, r, a0, y, mat, color = null, uvs = 1) {
        const g = new THREE.CircleGeometry(r, 18, 0, Math.PI).rotateX(Math.PI / 2).rotateY(-a0).translate(cx, y, cz);
        const p = g.attributes.position;
        const uv = g.attributes.uv;
        for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / uvs, p.getZ(i) / uvs);
        F.geo(color ? paint(g, color) : g, mat);
      },
      /** Begehbare Platte (Zwischendecke, Galerie): Oberkante top. */
      slab(xa, za, xb, zb, top, thick, color, o = {}) {
        if (o.visual !== false) F.box((xa + xb) / 2, top - thick, (za + zb) / 2, xb - xa, thick, zb - za, color, { mat: o.mat });
        F.col((xa + xb) / 2, (za + zb) / 2, (xb - xa) / 2, (zb - za) / 2, top - thick, top, { ceil: true, noPush: true, cam: true });
      },
      /**
       * Dachfläche von oben (Autos landen und fahren darauf, man kann darauf stehen):
       * Rechteck xa..xb × za..zb, Oberkante top; fn(lx, lz) statt top für gewölbte Dächer
       * (lokale Höhe oder null außerhalb), eave = Traufhöhe gewölbter Dächer (darunter Innenraum).
       * Schiebt niemanden weg, die Wände bleiben die Hindernisse.
       */
      roof(xa, za, xb, zb, top, fn = null, eave = null) {
        const col = F.col((xa + xb) / 2, (za + zb) / 2, (xb - xa) / 2, (zb - za) / 2, eave ?? 0, top, { solid: false, cam: false });
        // gewölbtes Dach ab der Traufe: Autos fahren flachere Stellen hinauf wie einen Hügel
        if (eave !== null) col.ramp = true;
        if (!fn) col.roof = y0 + top;
        else {
          col.roof = (x, z) => {
            const dx = x - x0;
            const dz = z - z0;
            const h = fn(dx * c - dz * s, dx * s + dz * c);
            return h === null ? null : y0 + h;
          };
        }
        return col;
      },
      /** Zimmerdecke (nicht begehbar): hält Kamera und Sprünge unten. */
      ceiling(xa, za, xb, zb, y, color = '#f5f3ee', visual = true) {
        if (visual) {
          const was = F.asShell;
          F.asShell = true;
          F.box((xa + xb) / 2, y, (za + zb) / 2, xb - xa, 0.05, zb - za, color);
          F.asShell = was;
        }
        F.col((xa + xb) / 2, (za + zb) / 2, (xb - xa) / 2, (zb - za) / 2, y, y + 0.35, { solid: false, ceil: true, noPush: true, cam: true });
      },
      /** Gerade Treppe ab (lx, lz) in Richtung (dx, dz): n Stufen, massive Blöcke. */
      stairs(lx, lz, dx, dz, width, n, rise, tread, y, color, o = {}) {
        const ang = Math.atan2(-dz, dx);
        for (let k = 0; k < n; k++) {
          const top = y + rise * (k + 1);
          const d = tread * (k + 0.5);
          const cx = lx + dx * d;
          const cz = lz + dz * d;
          const g = paint(new THREE.BoxGeometry(tread + 0.01, top - y, width), color).translate(0, (top + y) / 2, 0).rotateY(ang).translate(cx, 0, cz);
          F.geo(g, o.mat || M.int);
          F.colDir(cx, cz, dx, dz, tread / 2, width / 2, y - 0.5, top, FURN);
        }
      },
      /** Innenraum: Kamera rückt hier auf höchstens dist Meter heran. */
      zone(xa, za, xb, zb, ya, yb, dist) {
        zones.push({ ...worldBox(xa, za, xb, zb, ya, yb), dist });
        F.rooms.push([xa, za, xb, zb, ya, yb]);
      },
      lamp(lx, ly, lz, sx, sz) {
        F.box(lx, ly - 0.05, lz, sx, 0.05, sz, '#ffffff', { mat: M.lamp });
      },
      /** Textur-Tafel; face = Blickrichtung (0 = +z, π/2 = +x, π = -z, -π/2 = -x), ly = Unterkante. */
      panel(mat, lx, ly, lz, w, h, face, crop) {
        const g = new THREE.PlaneGeometry(w, h);
        // crop: Ausschnitt der Textur [x, y von oben, Breite, Höhe] in Anteilen
        if (crop) { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, crop[0] + u.getX(i) * crop[2], 1 - crop[1] - (1 - u.getY(i)) * crop[3]); }
        F.geo(g.rotateY(face).translate(lx, ly + h / 2, lz), mat);
      },
      interact(lx, lz, ly, r, label, id, zu = null) { // zu = [lx, lz]: Theke, zu der man sich dreht
        const [x, z] = W(lx, lz);
        const it = { x, z, y: y0 + ly, r, label, id };
        if (zu) { const [zx, zz] = W(zu[0], zu[1]); it.zu = { x: zx, z: zz }; }
        interactions.push(it);
      },
      repair(xa, za, xb, zb, name) {
        const [cx, cz] = W((xa + xb) / 2, (za + zb) / 2);
        const hl = (xb - xa) / 2;
        const hw = (zb - za) / 2;
        repairZones.push({
          name,
          cx,
          cz,
          inside: (x, z) => {
            const dx = x - cx;
            const dz = z - cz;
            return Math.abs(dx * c - dz * s) < hl && Math.abs(dx * s + dz * c) < hw;
          },
        });
      },
      /** Kleinflugzeug (lokal: Mitte lx/lz, Drehung ry) mit Kollision. */
      plane(lx, lz, ry, livery) {
        const { body, glass } = buildLightPlane(PLANE_LIVERIES[livery % PLANE_LIVERIES.length]);
        const g1 = body.rotateY(ry).translate(lx, 0.05, lz);
        const g2 = glass.rotateY(ry).translate(lx, 0.05, lz);
        F.geo(g1, M.gloss); // mit Grundlicht (Hangar nachts beleuchtet)
        F.geo(g2, ctx.planeGlassMat);
        const cs = Math.cos(ry);
        const sn = Math.sin(ry);
        for (const [px, pz, hx, hz, minY, maxY] of PLANE_BOXES) {
          const cx = lx + px * cs + pz * sn;
          const cz = lz - px * sn + pz * cs;
          F.colDir(cx, cz, cs, -sn, hx, hz, minY, maxY, SOLID);
        }
      },
    };
    F.worldBox = worldBox;
    frames.push(F);
    return F;
  }

  // Materialien der Außenwelt (Fassaden, Dächer, Tore) gehören immer zur Hülle
  const outerMats = new Set((ctx.keys || []).map(([m]) => m).filter((m) => m !== ctx.planeGlassMat));
  // Diese Materialien werfen keine Schatten (wie in den Umland-Kacheln)
  const noShadow = (mat) => /^(glassIn|lot)/.test(matKey(mat));
  /** Beschreibung eines Gebäudes für rooms.js (Hülle/Einrichtung getrennt). */
  function describe(F) {
    const E = 0.02;
    const body = F.body || F.rooms;
    const inRoom = (b) => body.some(([xa, za, xb, zb, ya, yb]) =>
      b.min.x > xa - E && b.max.x < xb + E && b.min.z > za - E && b.max.z < zb + E && b.min.y > ya - E && b.max.y < yb + E);
    const inner = [];
    const shell = [];
    for (const it of F.items) (!it.shell && !outerMats.has(it.mat) && inRoom(it.lb) ? inner : shell).push({ mat: it.mat, geo: it.geo, shadow: !noShadow(it.mat) });
    return {
      name: F.name, show: F.show, inner, shell, openings: F.openings, seeThrough: F.seeThrough,
      boxes: body.map((r) => F.worldBox(...r)), seals: (F.seals || body).map((r) => F.worldBox(...r)),
    };
  }
  /**
   * Alle bisher gebauten Gebäude einsortieren: die Hülle kommt in die Umland-Kacheln (put), die
   * Einrichtung in die Raum-Verwaltung (rooms), die sie erst in der Nähe aufbaut.
   */
  function finish(rooms) {
    for (const F of frames) {
      if (F.rooms.length && rooms) {
        const b = describe(F);
        for (const it of b.shell) put(F.x0, F.z0, matKey(it.mat), it.mat, it.geo);
        rooms.add(b);
      } else for (const it of F.items) put(F.x0, F.z0, matKey(it.mat), it.mat, it.geo);
      F.items = [];
    }
    frames.length = 0;
  }

  return { frame, finish, describe, fill, panels, M, panel, tex, floorMat, zones, interactions, repairZones, bays, glows: ctx.glows, beacons: nightLights.beacons || [], parking: ctx.parking };
}

// ---------------------------------------------------------------- Texturen für Tafeln

function boardText(g, lines, { x = 20, y = 30, dy = 34, font = 'bold 26px sans-serif', color = '#fff' } = {}) {
  g.font = font;
  g.fillStyle = color;
  g.textBaseline = 'middle';
  lines.forEach((l, i) => g.fillText(l, x, y + i * dy));
}

// ---------------------------------------------------------------- Diner

/** Diner an der Landstraße: s = Grundstück, P/rot = Rahmen des Grundstücks, ext = Außenmaterialien. */
export function buildDiner(K, s, P, rot, ext) {
  const [bx, bz] = P(0, 7);
  const F = K.frame(bx, bz, rot, s.y, 'diner');
  const M = K.M;
  const FL = 0.6;   // Fußboden (Sockel)
  const CE = 3.95;  // Decke
  const TOP = 4.2;  // Dach
  const steel = '#d7dade';
  const cream = '#efe3c8';
  const red = '#b7262b';
  const chrome = '#c9ced3';
  const metal = ext.metalMat;
  const prop = ext.propMat;

  // Sockel (begehbar), Windfang-Sockel, Stufen vorne und hinten
  F.box(0, 0, 0, 28, FL, 8.4, '#3a3a3c', { mat: prop });
  F.col(0, 0, 14, 4.2, -1, FL, FURN);
  F.box(0, 0, -5.1, 3.0, FL, 1.8, '#3a3a3c', { mat: prop });
  F.col(0, -5.1, 1.5, 0.9, -1, FL, FURN);
  F.stairs(0, -6.9, 0, 1, 2.4, 3, 0.15, 0.3, 0, '#8d8f93', { mat: prop });
  F.stairs(-8.25, 5.1, 0, -1, 1.4, 3, 0.15, 0.3, 0, '#8d8f93', { mat: prop });

  // Außenwände: innen cremefarben, außen Edelstahl; Fensterband vorne, Tür vorne und hinten
  const H = TOP - FL;
  F.wall(-10, -3.9, 10, -3.9, {
    y: FL, h: H, color: cream, skin: { side: -1, color: steel, mat: metal },
    holes: [{ s: 6.25, w: 5.1, y0: 1.2, y1: 2.7, glass: true }, { s: 10, w: 1.6, y1: 2.3 }, { s: 14.85, w: 7.3, y0: 1.2, y1: 2.7, glass: true }],
  });
  F.wall(-10, 3.9, 10, 3.9, { y: FL, h: H, color: cream, skin: { side: 1, color: steel, mat: metal }, holes: [{ s: 1.75, w: 1.0, y1: 2.2 }] });
  // runde Enden: außen Edelstahl, innen verkleidet, Kollision als Polygon
  for (const sg of [-1, 1]) {
    const outer = paint(new THREE.CylinderGeometry(4, 4, H, 18, 1, true, 0, Math.PI).translate(0, FL + H / 2, 0), steel);
    const top = paint(new THREE.CircleGeometry(4, 18, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2).translate(0, TOP, 0), '#c9cdd2');
    const inner = paint(new THREE.CylinderGeometry(3.8, 3.8, CE - FL, 18, 1, true, 0, Math.PI).translate(0, (FL + CE) / 2, 0), sg < 0 ? '#e8e1d2' : '#e9eef0');
    const ceil = paint(new THREE.CircleGeometry(3.8, 18, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(0, CE, 0), '#f5f3ee');
    for (const [g, m] of [[outer, metal], [top, metal], [inner, M.int], [ceil, M.int]]) {
      if (sg < 0) g.rotateY(Math.PI);
      F.geo(g.translate(sg * 10, 0, 0), m);
    }
    const N = 6;
    for (let k = 0; k < N; k++) {
      const a0 = (k * Math.PI) / N;
      const a1 = ((k + 1) * Math.PI) / N;
      const p0 = [sg * (10 + 3.9 * Math.sin(a0)), sg * 3.9 * Math.cos(a0)];
      const p1 = [sg * (10 + 3.9 * Math.sin(a1)), sg * 3.9 * Math.cos(a1)];
      const l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      F.colDir((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, (p1[0] - p0[0]) / l, (p1[1] - p0[1]) / l, l / 2 + 0.06, 0.15, FL, TOP);
    }
  }
  // Dach, Decke, Böden
  F.box(0, CE + 0.05, 0, 20, TOP - CE - 0.05, 8, steel, { mat: metal });
  F.box(0, TOP, 0, 20.2, 0.3, 8.2, red, { mat: prop });
  // Dachfläche von oben: Mittelteil mit Blende, runde Enden etwas tiefer
  F.roof(-14, -4.1, 14, 4.1, TOP + 0.3, (lx, lz) => {
    if (Math.abs(lx) <= 10.1 && Math.abs(lz) <= 4.1) return TOP + 0.3;
    return Math.hypot(Math.abs(lx) - 10, lz) <= 4 ? TOP : null;
  });
  F.box(0, CE, 0, 20, 0.05, 7.6, '#f5f3ee');
  F.ceiling(-14, -4, 14, 4, CE, '#f5f3ee', false);
  F.floor(-10, -3.8, 10, 3.8, FL + 0.005, M.checker, 1);
  F.halfDisc(10, 0, 3.8, -Math.PI / 2, FL + 0.005, M.tile, null, 1.2);
  F.halfDisc(-10, 0, 3.8, Math.PI / 2, FL + 0.005, M.tile, null, 1.2);
  // rote Zierstreifen außen
  for (const [xa, xb, z] of [[-10, -1.5, -4.08], [1.5, 10, -4.08], [-10, -8.75, 4.08], [-7.75, 10, 4.08]]) {
    F.box((xa + xb) / 2, FL + 0.5, z, xb - xa, 0.5, 0.04, red, { mat: prop });
  }

  // Windfang mit offener Tür
  F.wall(-1.5, -5.65, -1.5, -3.95, { y: FL, h: 3.4, color: cream, skin: { side: 1, color: steel, mat: metal } });
  F.wall(1.5, -3.95, 1.5, -5.65, { y: FL, h: 3.4, color: cream, skin: { side: 1, color: steel, mat: metal } });
  F.wall(-1.5, -5.6, 1.5, -5.6, { y: FL, h: 3.4, color: cream, skin: { side: -1, color: steel, mat: metal }, holes: [{ s: 1.5, w: 1.4, y1: 2.4 }] });
  F.box(0, FL + 3.4, -4.8, 3.2, 0.2, 1.9, steel, { mat: metal });
  F.box(0, CE - 0.4, -4.8, 2.8, 0.04, 1.5, '#f5f3ee');
  F.ceiling(-1.5, -5.6, 1.5, -3.9, CE - 0.4, '#f5f3ee', false);
  F.floor(-1.3, -5.5, 1.3, -3.85, FL + 0.005, M.checker, 1);
  F.box(-0.66, FL, -4.92, 0.05, 2.35, 1.3, '#2a3a46', { mat: M.gloss });

  // Trennwände: Gastraum | Flur mit WCs und Hinterausgang | Küche
  F.wall(-6.5, -3.8, -6.5, 3.8, { y: FL, h: CE - FL, color: cream, holes: [{ s: 5.3, w: 1.0, y1: 2.2 }] });
  F.wall(-10, -3.8, -10, 3.8, { y: FL, h: CE - FL, color: '#e8e1d2', holes: [{ s: 1.8, w: 0.85, y1: 2.1 }, { s: 5.8, w: 0.85, y1: 2.1 }] });
  F.wall(-10, 0, -13.8, 0, { y: FL, h: CE - FL, color: '#e8e1d2' });
  F.wall(10, -3.8, 10, 3.8, { y: FL, h: CE - FL, color: cream, holes: [{ s: 5.6, w: 1.0, y1: 2.2 }, { s: 6.925, w: 0.95, y0: 1.0, y1: 1.75 }] });

  // Theke mit Hockern
  F.box(2, FL, 0.95, 12, 0.15, 0.66, chrome, { mat: M.steel });
  F.box(2, FL + 0.15, 0.95, 12, 0.88, 0.66, red, { mat: M.gloss });
  F.box(2, FL + 1.03, 0.95, 12.1, 0.05, 0.82, '#eef0f2', { mat: M.gloss });
  F.col(2, 0.95, 6.05, 0.41, FL, FL + 1.08, FURN);
  for (let i = 0; i <= 10; i++) {
    const x = -3.4 + i * 1.1;
    F.cyl(x, FL, 0.15, 0.24, 0.24, 0.04, 12, chrome, { mat: M.steel });
    F.cyl(x, FL, 0.15, 0.05, 0.05, 0.7, 8, chrome, { mat: M.steel });
    F.cyl(x, FL + 0.7, 0.15, 0.23, 0.21, 0.1, 14, red, { mat: M.gloss });
    F.col(x, 0.15, 0.2, 0.2, FL, FL + 0.8, FURN);
  }
  // Kasse, Serviettenspender, Zuckerstreuer
  F.box(6.6, FL + 1.08, 1.0, 0.45, 0.25, 0.4, '#2f3135', { mat: M.gloss });
  for (let i = 0; i < 4; i++) F.box(-2.3 + i * 2.6, FL + 1.08, 0.85, 0.14, 0.12, 0.09, chrome, { mat: M.steel });

  // Sitznischen am Fenster
  for (const x of [-5.0, -2.6, 2.8, 5.3, 7.8]) {
    F.box(x, FL + 0.72, -3.15, 0.95, 0.05, 1.25, '#eef0f2', { mat: M.gloss });
    F.cyl(x, FL, -3.15, 0.06, 0.06, 0.72, 8, chrome, { mat: M.steel });
    for (const sd of [-1, 1]) {
      F.box(x + sd * 0.95, FL, -3.12, 0.55, 0.45, 1.3, red, { mat: M.gloss });
      F.box(x + sd * 1.17, FL + 0.45, -3.12, 0.12, 0.65, 1.3, red, { mat: M.gloss });
    }
    F.col(x, -3.15, 1.25, 0.65, FL, FL + 1.1, FURN);
    // Hängelampe
    F.box(x, CE - 0.7, -3.15, 0.02, 0.7, 0.02, '#333333');
    F.cyl(x, CE - 0.95, -3.15, 0.12, 0.22, 0.25, 12, '#ffdf9e', { mat: M.lamp });
  }

  // Rückbuffet: Kaffeemaschinen, Kuchenglocke, Milchshake-Mixer, Regale, Karte, Neon
  F.box(2, FL, 3.5, 12, 0.95, 0.6, '#a72d33', { mat: M.gloss });
  F.box(2, FL + 0.95, 3.5, 12.1, 0.04, 0.64, '#dfe3e6', { mat: M.steel });
  F.col(2, 3.5, 6.05, 0.32, FL, FL + 1.0, FURN);
  for (const x of [-2.6, -1.6]) {
    F.box(x, FL + 0.99, 3.55, 0.55, 0.55, 0.45, '#2b2d30', { mat: M.steel });
    F.cyl(x, FL + 1.12, 3.25, 0.06, 0.06, 0.12, 8, '#f4f4f4');
  }
  F.cyl(0.6, FL + 0.99, 3.5, 0.3, 0.3, 0.03, 16, chrome, { mat: M.steel });
  F.cyl(0.6, FL + 1.02, 3.5, 0.22, 0.22, 0.07, 16, '#d9a35a');
  F.cyl(0.6, FL + 1.03, 3.5, 0.15, 0.28, 0.33, 16, '#ffffff', { mat: M.glass });
  for (const [x, col] of [[3.6, '#7fd1c1'], [4.1, '#f4a6c0']]) F.box(x, FL + 0.99, 3.6, 0.22, 0.5, 0.22, col, { mat: M.gloss });
  const rand = TX.mulberry32(5);
  const goods = ['#f4f4f4', '#e74c3c', '#f1c40f', '#3498db', '#2ecc71', '#e67e22'];
  for (const y of [FL + 1.6, FL + 2.0]) {
    F.box(2, y, 3.66, 9, 0.04, 0.26, chrome, { mat: M.steel });
    for (let x = -2.3; x < 6.4; x += 0.28 + rand() * 0.2) F.box(x, y + 0.04, 3.66, 0.12, 0.14 + rand() * 0.14, 0.12, goods[(rand() * goods.length) | 0], { mat: M.gloss });
  }
  const menu = K.panel(512, 160, (g, w, h) => {
    g.fillStyle = '#1b1b22';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ff5a6e';
    g.lineWidth = 6;
    g.strokeRect(6, 6, w - 12, h - 12);
    boardText(g, ['BURGER  6,90', 'PANCAKES  4,50', 'MILCHSHAKE  3,90'], { x: 26, y: 38, dy: 42, color: '#fff3c4' });
    boardText(g, ['POMMES  2,90', 'APFEL-PIE  3,20', 'KAFFEE  1,80'], { x: 280, y: 38, dy: 42, color: '#fff3c4' });
  });
  F.panel(menu, 2, FL + 2.35, 3.77, 4.2, 1.3, Math.PI);
  F.box(2, FL + 3.15, 3.76, 15, 0.06, 0.04, '#ff4f9a', { mat: M.glow });
  F.box(2, FL + 3.15, -3.76, 15, 0.06, 0.04, '#59e1ff', { mat: M.glow });
  for (const x of [-4.2, -0.8, 2.6, 6.0]) F.cyl(x, CE - 0.06, 1.0, 0.34, 0.34, 0.06, 16, '#ffffff', { mat: M.lamp });

  // Jukebox
  F.box(-6.1, FL, -1.6, 0.6, 1.25, 0.95, '#7a2230', { mat: M.gloss });
  F.geo(paint(new THREE.CylinderGeometry(0.475, 0.475, 0.58, 16).rotateZ(Math.PI / 2).translate(-6.1, FL + 1.25, -1.6), '#8e2b3a'), M.gloss);
  F.box(-5.79, FL + 0.3, -1.6, 0.02, 0.75, 0.62, '#ffb347', { mat: M.glow });
  F.box(-5.785, FL + 1.12, -1.6, 0.02, 0.12, 0.86, '#ff4f9a', { mat: M.glow });
  F.box(-5.785, FL + 0.12, -1.6, 0.02, 0.1, 0.86, '#59e1ff', { mat: M.glow });
  F.col(-6.1, -1.6, 0.3, 0.48, FL, FL + 1.7, FURN);
  F.interact(-1.5, -0.25, FL, 2.3, 'Essen bestellen', 'eat', [-1.5, 4]);
  F.interact(4.6, -0.25, FL, 2.3, 'Essen bestellen', 'eat', [4.6, 4]);

  // Küche (rundes Ende rechts): Grill mit Haube, Fritteuse, Kühlschrank, Arbeitstisch, Durchreiche
  F.box(12.2, FL, -2.0, 1.4, 0.9, 0.8, '#7d8389', { mat: M.steel, col: FURN });
  F.box(12.2, FL + 0.9, -2.0, 1.4, 0.03, 0.8, '#222222', { mat: M.steel });
  F.box(12.1, FL + 2.2, -1.9, 1.4, 0.5, 0.8, '#9aa1a7', { mat: M.steel });
  F.box(12.5, FL, -0.8, 0.8, 0.95, 0.8, '#8a9096', { mat: M.steel, col: FURN });
  F.box(10.6, FL, -3.0, 0.8, 2.0, 0.7, '#e6e8ea', { mat: M.steel, col: FURN });
  F.box(11.6, FL, 1.6, 1.6, 0.9, 0.8, '#c0c6cc', { mat: M.steel, col: FURN });
  F.box(10, FL + 1.0, 3.12, 0.5, 0.04, 0.95, chrome, { mat: M.steel });
  for (let i = 0; i < 3; i++) F.cyl(11.2 + i * 0.5, FL + 0.9, 1.6, 0.16, 0.16, 0.16, 10, '#b0b6bc', { mat: M.steel });
  F.lamp(12, CE, 0, 1.2, 0.4);

  // WCs (rundes Ende links) und Flur mit Hinterausgang
  for (const sd of [-1, 1]) {
    F.box(-12.7, FL, sd * 1.6, 0.6, 0.42, 0.42, '#f4f4f4', { mat: M.gloss, col: FURN });
    F.box(-13.08, FL + 0.42, sd * 1.6, 0.2, 0.42, 0.46, '#f4f4f4', { mat: M.gloss });
    F.box(-11.0, FL + 0.8, sd * 3.25, 0.5, 0.12, 0.38, '#f4f4f4', { mat: M.gloss, col: FURN });
    F.box(-11.0, FL + 1.35, sd * 3.48, 0.5, 0.6, 0.02, '#cfe3ec', { mat: M.steel });
    F.lamp(-11.8, CE, sd * 1.8, 0.6, 0.6);
    // Tür offen nach innen, Schild über der Tür (rosa / blau)
    F.box(-10.53, FL, sd * 2.0 - sd * 0.45, 0.85, 2.05, 0.04, sd < 0 ? '#e8579b' : '#3d7bd9', { mat: M.gloss });
    F.box(-9.88, FL + 2.25, sd * 2.0, 0.02, 0.28, 0.42, sd < 0 ? '#ff7ab8' : '#6fb2ff', { mat: M.glow });
  }
  F.box(-8.25, FL + 2.35, 3.77, 0.6, 0.2, 0.02, '#2ecc71', { mat: M.glow });
  F.lamp(-8.2, CE, 0, 1.2, 0.5);

  F.zone(-14, -5.7, 14, 4.0, FL - 0.7, CE, 2.6);
  // drinnen: Wagen (runde Enden ausgespart) und Windfang
  F.body = [[-14, -3.8, 14, 3.8, FL - 0.02, CE + 0.06], [-1.4, -5.5, 1.4, -3.8, FL - 0.02, CE]];
  F.seals = [[-12.6, -3.8, 12.6, 3.8, FL - 0.02, CE], [-1.4, -5.5, 1.4, -3.8, FL - 0.02, CE]];
}

// ---------------------------------------------------------------- Flugplatz

/** Terminal (mit Café und Flugschule), Werkstatt + Autohaus, Tower mit Flugleitung, vier Hangars. */
export function buildAirfieldBuildings(K, A, ext) {
  buildTerminal(K, A, ext);
  buildWorkshop(K, A, ext);
  buildTower(K, A, ext);
  for (const h of [
    { z: -160, open: false, planes: [[-2.5, 1.5, 3]], tug: [-9, -9], bench: true },
    { z: -118, open: true, planes: [[-3, -7.3, 1], [-3, 7.3, 4]], bench: true },
    { z: -76, open: false, planes: [[-3, -4, 2]], fuel: [2.5, 9.5], bench: true },
    { z: -34, open: true, planes: [[-2.5, -5.5, 5]], tug: [-9, 8.5], fuel: [2.5, 10], bench: true },
  ]) buildHangar(K, A, ext, h);
}

function buildTerminal(K, A, ext) {
  const T = K.frame(-989, 10, 0, A.y, 'terminal', 220);
  const M = K.M;
  const UP = 3.6;
  const CE2 = 6.8;
  const inner = '#f2efe8';
  const outer = '#d8d4cc';
  const prop = ext.propMat;
  const sk = (side) => ({ side, color: outer, mat: prop });

  // ---- Hülle: Erdgeschoss mit großen Fenstern, Obergeschoss mit Fensterband
  T.wall(7.9, -18.9, 7.9, 18.9, {
    h: UP, color: inner, skin: sk(-1),
    holes: [{ s: 9.2, w: 16.6, y0: 0.6, y1: 3.0, glass: true }, { s: 19.8, w: 1.8, y1: 2.6 }, { s: 29.1, w: 15.6, y0: 0.6, y1: 3.0, glass: true }],
  });
  T.wall(7.9, -18.9, 7.9, 18.9, { y: UP, h: 7 - UP, color: inner, skin: sk(-1), holes: [{ s: 6.4, w: 11, y0: 0.6, y1: 2.8, glass: true }, { s: 31.4, w: 11, y0: 0.6, y1: 2.8, glass: true }] });
  T.wall(-7.9, -18.9, -7.9, 18.9, {
    h: UP, color: inner, skin: sk(1),
    holes: [{ s: 3.3, w: 4.8, y0: 0.6, y1: 3.0, glass: true }, { s: 6.9, w: 1.8, y1: 2.6 }, { s: 22.5, w: 28.8, y0: 0.6, y1: 3.0, glass: true }],
  });
  T.wall(-7.9, -18.9, -7.9, 18.9, { y: UP, h: 7 - UP, color: inner, skin: sk(1), holes: [{ s: 6.75, w: 11.7, y0: 0.6, y1: 2.8, glass: true }, { s: 18.9, w: 11.4, y0: 0.6, y1: 2.8, glass: true }, { s: 31.05, w: 11.7, y0: 0.6, y1: 2.8, glass: true }] });
  T.wall(-8, -18.9, 8, -18.9, { h: 7, color: inner, skin: sk(-1) });
  T.wall(-8, 18.9, 8, 18.9, { h: UP, color: inner, skin: sk(1), holes: [{ s: 2.5, w: 4, y0: 0.8, y1: 2.8, glass: true }] });
  T.wall(-8, 18.9, 8, 18.9, { y: UP, h: 7 - UP, color: inner, skin: sk(1), holes: [{ s: 8, w: 12, y0: 0.6, y1: 2.6, glass: true }] });
  // Zwischendecke mit Treppenloch (x -2.6..1.3, z -1.25..0.25 – lang genug für die Kopffreiheit), Dach
  for (const [xa, za, xb, zb] of [[-7.8, -18.8, 7.8, -1.25], [-7.8, 0.25, 7.8, 18.8], [-7.8, -1.25, -2.6, 0.25], [1.3, -1.25, 7.8, 0.25]]) {
    T.slab(xa, za, xb, zb, UP, 0.2, '#f4f2ee');
    T.floor(xa, za, xb, zb, UP + 0.005, M.wood, 2);
  }
  T.ceiling(-7.8, -18.8, 7.8, 18.8, CE2);
  T.box(0, CE2 + 0.05, 0, 16, 0.15, 38, outer, { mat: prop });
  T.box(0, 7, 0, 16.6, 0.5, 38.6, '#7d8790', { mat: prop });
  T.roof(-8.3, -19.3, 8.3, 19.3, 7.5);
  T.floor(-7.8, -18.8, 7.8, 18.8, 0.02, M.tile, 1.2);
  // Eingangstüren (aufgeschoben) und Gate-Tür
  for (const sd of [-1, 1]) T.box(7.9, 0.03, 0.9 + sd * 1.35, 0.06, 2.51, 0.89, '#ffffff', { mat: M.glass });
  T.box(-7.95, 0.03, -12 + 1.35, 0.06, 2.51, 0.89, '#ffffff', { mat: M.glass });

  // ---- Treppe ins Obergeschoss (16 Stufen, Geländer), Geländer um das Treppenloch
  T.stairs(2.2, -0.5, -1, 0, 1.4, 16, UP / 16, 0.3, 0, '#cfd3d6');
  const slope = Math.atan2(UP, 4.8);
  for (const z of [-1.18, 0.18]) {
    T.geo(paint(new THREE.BoxGeometry(6.0, 0.05, 0.05), '#9aa1a8').rotateZ(-slope + Math.PI).translate(-0.2, 1.8 + 0.95, z), M.steel);
    for (let k = 0; k <= 4; k++) {
      const x = 2.0 - k * 1.15;
      const yb = (UP / 16) * Math.max(1, Math.round((2.2 - x) / 0.3));
      T.box(x, yb, z, 0.04, 0.95, 0.04, '#9aa1a8', { mat: M.steel });
    }
  }
  const rail = (xa, za, xb, zb) => {
    const l = Math.hypot(xb - xa, zb - za);
    const dx = (xb - xa) / l;
    const dz = (zb - za) / l;
    const ang = Math.atan2(-dz, dx);
    T.geo(paint(new THREE.BoxGeometry(l, 0.93, 0.03), '#ffffff').rotateY(ang).translate((xa + xb) / 2, UP + 0.485, (za + zb) / 2), M.glass);
    T.geo(paint(new THREE.BoxGeometry(l, 0.05, 0.07), '#9aa1a8').rotateY(ang).translate((xa + xb) / 2, UP + 1.0, (za + zb) / 2), M.steel);
    T.colDir((xa + xb) / 2, (za + zb) / 2, dx, dz, l / 2, 0.06, UP, UP + 1.05, FURN);
  };
  rail(-2.6, -1.3, 1.35, -1.3);
  rail(-2.6, 0.3, 1.35, 0.3);
  rail(1.35, -1.3, 1.35, 0.3);

  // ---- Erdgeschoss: Check-in, Abflugtafel, Wartebereich, Pflanzen
  const ci = K.panel(512, 96, (g, w, h) => {
    g.fillStyle = '#20456b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.font = 'bold 60px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('CHECK-IN', w / 2, h / 2 + 3);
  });
  T.panel(ci, 0, 2.15, -18.78, 5, 0.95, 0);
  for (const x of [-4.5, 0, 4.5]) {
    T.box(x, 0, -16.3, 2.2, 1.05, 0.7, '#3c5a78', { mat: M.gloss });
    T.box(x, 1.05, -16.3, 2.3, 0.04, 0.8, '#e8e8e8', { mat: M.gloss });
    T.box(x - 0.5, 1.09, -16.5, 0.5, 0.36, 0.05, '#1a1a1a', { mat: M.gloss });
    T.box(x - 0.5, 1.12, -16.53, 0.44, 0.28, 0.02, '#7fb8ff', { mat: M.glow });
    T.box(x + 1.55, 0, -16.35, 0.8, 0.35, 0.9, '#55595e', { mat: M.steel });
    T.box(x + 1.55, 0.35, -16.35, 0.75, 0.02, 0.85, '#222222');
    T.col(x + 0.4, -16.3, 1.95, 0.45, 0, 1.1, FURN);
  }
  const board = K.panel(512, 192, (g, w, h) => {
    g.fillStyle = '#0d1b2e';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd34d';
    g.font = 'bold 30px sans-serif';
    g.fillText('ABFLUG', 18, 32);
    g.fillStyle = '#ffffff';
    g.font = '22px monospace';
    const rows = [['09:15', 'NORDHAFEN', 'A1', 'PLANMÄSSIG'], ['10:40', 'SEEBURG', 'A2', 'BOARDING'], ['12:05', 'ALTMARK', 'A1', 'VERSPÄTET'], ['14:30', 'KÜSTENFELD', 'A3', 'PLANMÄSSIG']];
    rows.forEach((r, i) => {
      const y = 70 + i * 32;
      g.fillStyle = '#ffffff';
      g.fillText(r[0], 18, y);
      g.fillText(r[1], 100, y);
      g.fillText(r[2], 290, y);
      g.fillStyle = r[3] === 'VERSPÄTET' ? '#ff6b6b' : r[3] === 'BOARDING' ? '#6bff95' : '#9fd0ff';
      g.fillText(r[3], 340, y);
    });
  }, true);
  T.box(2.5, 2.1, -9, 3.8, 1.2, 0.12, '#222222');
  T.panel(board, 2.5, 2.15, -8.93, 3.6, 1.1, 0);
  T.panel(board, 2.5, 2.15, -9.07, 3.6, 1.1, Math.PI);
  for (const x of [1.0, 4.0]) T.box(x, 3.3, -9, 0.04, 0.1, 0.04, '#555555');
  for (const x of [-6.3, -3.4]) {
    T.box(x, 0.42, -9.5, 0.55, 0.06, 8, '#4b6584', { mat: M.gloss });
    T.box(x + 0.25, 0.45, -9.5, 0.06, 0.45, 8, '#4b6584', { mat: M.gloss });
    for (let z = -13.4; z <= -5.6; z += 0.65) T.box(x, 0.48, z, 0.5, 0.18, 0.04, '#2d3e50');
    for (const z of [-13, -9.5, -6]) T.box(x, 0, z, 0.4, 0.42, 0.06, '#7f8c8d', { mat: M.steel });
    T.col(x + 0.05, -9.5, 0.32, 4.0, 0, 0.92, FURN);
  }
  const plant = (F, x, z, y = 0) => {
    F.cyl(x, y, z, 0.28, 0.22, 0.5, 12, '#8e6e53', { col: FURN });
    F.geo(paint(new THREE.SphereGeometry(0.5, 10, 8).scale(1, 1.3, 1).translate(x, y + 1.05, z), '#3f7d3a'));
  };
  plant(T, 7.0, -2.4);
  plant(T, 7.0, 3.6);
  plant(T, -7.1, -17.9);
  plant(T, -7.1, -1.0);

  // ---- Café im Erdgeschoss (Süden)
  T.box(2, 0, 15.6, 8, 1.05, 0.7, '#6b4a35', { mat: M.gloss });
  T.box(2, 1.05, 15.6, 8.1, 0.04, 0.8, '#ece6dc', { mat: M.gloss });
  T.col(2, 15.6, 4.05, 0.42, 0, 1.1, FURN);
  T.box(-1.2, 1.1, 15.6, 1.4, 0.49, 0.6, '#ffffff', { mat: M.glass }); // 1 cm über der Theke (Boden flimmerte)
  for (let i = 0; i < 4; i++) T.cyl(-1.65 + i * 0.3, 1.12, 15.6, 0.11, 0.11, 0.1, 10, ['#d9a35a', '#7b4a2e', '#f2d3e0', '#e9c46a'][i]);
  T.box(2, 0, 18.4, 8, 0.95, 0.6, '#6b4a35', { mat: M.gloss, col: FURN });
  T.box(1.0, 0.95, 18.4, 0.8, 0.5, 0.5, '#b8bec4', { mat: M.steel });
  T.box(4.4, 0.95, 18.45, 0.4, 0.35, 0.3, '#2b2d30', { mat: M.gloss });
  const cafe = K.panel(512, 160, (g, w, h) => {
    g.fillStyle = '#2e2b28';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffd9a0';
    g.font = 'bold 40px serif';
    g.fillText('CAFÉ', 20, 44);
    boardText(g, ['Espresso 2,20', 'Cappuccino 3,10'], { x: 20, y: 92, dy: 36, font: '24px sans-serif', color: '#ffffff' });
    boardText(g, ['Croissant 2,40', 'Kuchen 3,50'], { x: 270, y: 92, dy: 36, font: '24px sans-serif', color: '#ffffff' });
  });
  T.panel(cafe, 2, 1.55, 18.77, 4, 1.25, Math.PI);
  for (const [x, z] of [[-5.6, 6.2], [-5.6, 9.4], [-5.6, 12.6], [-2.4, 7.8], [-2.4, 11.0], [0.9, 9.4]]) {
    T.cyl(x, 0, z, 0.05, 0.05, 0.72, 8, '#2b2d30', { mat: M.steel });
    T.cyl(x, 0.72, z, 0.42, 0.42, 0.04, 16, '#ece6dc', { mat: M.gloss });
    for (const sd of [-1, 1]) {
      T.box(x + sd * 0.68, 0, z, 0.42, 0.45, 0.42, '#7b4a2e');
      T.box(x + sd * 0.87, 0.45, z, 0.05, 0.45, 0.42, '#7b4a2e');
    }
    T.col(x, z, 1.1, 0.45, 0, 0.9, FURN);
  }
  T.box(7.45, 0.98, 9, 0.6, 0.05, 9, '#6b4a35', { mat: M.gloss });
  T.col(7.45, 9, 0.3, 4.5, 0.95, 1.05, FURN);
  for (const z of [5.5, 7.5, 9.5, 11.5]) {
    T.cyl(6.85, 0, z, 0.04, 0.04, 0.75, 8, '#2b2d30', { mat: M.steel });
    T.cyl(6.85, 0.75, z, 0.2, 0.18, 0.06, 12, '#7b4a2e');
  }
  T.interact(2, 14.4, 0, 2.6, 'Kaffee bestellen', 'coffee', [2, 19]);

  // ---- Obergeschoss: Flugschule (Briefing), Lounge mit Spinden und Küche, Simulatorraum
  T.wall(-7.8, -6, 7.8, -6, { y: UP, h: CE2 - UP, color: '#e9ecef', holes: [{ s: 9.3, w: 1.0, y1: 2.2 }] });
  T.wall(-7.8, 6, 7.8, 6, { y: UP, h: CE2 - UP, color: '#e9ecef', holes: [{ s: 2.8, w: 1.0, y1: 2.2 }] });
  const fs = K.panel(512, 96, (g, w, h) => {
    g.fillStyle = '#1f3b5c';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.font = 'bold 54px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('FLUGSCHULE', w / 2, h / 2 + 3);
  });
  T.panel(fs, 1.5, UP + 2.35, -5.88, 2.6, 0.5, 0);
  // Briefingraum
  const chart = K.panel(512, 256, (g, w, h, rand) => {
    g.fillStyle = '#cfe8c6';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#9fc9e8';
    g.beginPath();
    g.moveTo(0, h * 0.75);
    g.bezierCurveTo(w * 0.3, h * 0.6, w * 0.5, h * 0.95, w, h * 0.7);
    g.lineTo(w, h);
    g.lineTo(0, h);
    g.fill();
    g.strokeStyle = '#7a9a6a';
    for (let k = 0; k < 7; k++) {
      g.beginPath();
      g.ellipse(w * 0.7, h * 0.3, 30 + k * 18, 18 + k * 10, 0.3, 0, Math.PI * 2);
      g.stroke();
    }
    g.strokeStyle = '#c0392b';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(w * 0.2, h * 0.4);
    g.lineTo(w * 0.55, h * 0.25);
    g.lineTo(w * 0.85, h * 0.55);
    g.stroke();
    g.fillStyle = '#2c3e50';
    g.fillRect(w * 0.18, h * 0.38, 26, 6);
    g.strokeStyle = '#8e44ad';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(w * 0.2, h * 0.4, 46, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#2c3e50';
    g.font = 'bold 20px sans-serif';
    g.fillText('SICHTFLUGKARTE', 14, 24);
    for (let k = 0; k < 14; k++) g.fillRect(rand() * w, rand() * h * 0.7, 4, 4);
  });
  T.box(0, UP + 0.75, -18.75, 6.2, 2.3, 0.05, '#5b6770');
  T.panel(chart, 0, UP + 0.8, -18.7, 6.0, 2.2, 0);
  const wb = K.panel(256, 128, (g, w, h) => {
    g.fillStyle = '#fbfbfb';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2d6cdf';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(20, 90); g.lineTo(80, 50); g.lineTo(150, 70); g.lineTo(230, 30);
    g.stroke();
    g.fillStyle = '#2d6cdf';
    g.font = 'bold 18px sans-serif';
    g.fillText('Briefing 09:00', 16, 24);
    g.fillStyle = '#d63031';
    g.fillText('Wind 270/08', 140, 110);
  });
  T.box(5.4, UP + 0.96, -18.76, 2.3, 1.18, 0.04, '#c8ccd0', { mat: M.steel });
  T.panel(wb, 5.4, UP + 1.0, -18.72, 2.2, 1.1, 0);
  for (const z of [-14.6, -12.2, -9.8]) {
    for (const x of [-4.4, 0, 4.4]) {
      T.box(x, UP + 0.72, z, 1.8, 0.04, 0.6, '#d8cfc4', { mat: M.gloss });
      for (const sd of [-1, 1]) T.box(x + sd * 0.8, UP, z, 0.05, 0.72, 0.55, '#7f8c8d', { mat: M.steel });
      for (const sd of [-1, 1]) {
        T.box(x + sd * 0.42, UP, z + 0.62, 0.44, 0.45, 0.42, '#34495e');
        T.box(x + sd * 0.42, UP + 0.45, z + 0.82, 0.44, 0.45, 0.05, '#34495e');
      }
      T.col(x, z + 0.25, 0.92, 0.72, UP, UP + 0.9, FURN);
    }
  }
  T.box(-5.6, UP, -17.2, 0.6, 1.1, 0.5, '#6b4a35', { col: FURN });
  // Lounge: Spinde, Sofas, Küchenzeile, Pflanze
  for (let i = 0; i < 7; i++) {
    const x = -7.2 + i * 0.62;
    T.box(x, UP, -5.65, 0.6, 1.9, 0.5, i % 2 ? '#5d7fa3' : '#56789c', { mat: M.gloss });
    for (let k = 0; k < 3; k++) T.box(x, UP + 1.45 + k * 0.08, -5.39, 0.3, 0.02, 0.01, '#2c3e50');
  }
  T.col(-5.34, -5.65, 2.18, 0.27, UP, UP + 1.9, FURN);
  const sofa = (x, z, ry) => {
    T.box(x, UP, z, 2.4, 0.42, 0.9, '#8e5b4a', { ry, col: FURN });
    const bx = x - Math.sin(ry) * 0.35;
    const bz = z - Math.cos(ry) * 0.35;
    T.box(bx, UP + 0.42, bz, 2.4, 0.45, 0.2, '#7a4b3c', { ry });
  };
  sofa(7.2, -2.5, -Math.PI / 2);
  sofa(4.6, -4.95, 0);
  T.box(4.8, UP, -2.6, 1.2, 0.42, 0.7, '#3d3d3d', { mat: M.gloss, col: FURN });
  T.box(4.2, UP, 5.6, 4.8, 0.92, 0.6, '#ecf0f1', { mat: M.gloss, col: FURN });
  T.box(4.2, UP + 0.92, 5.6, 4.85, 0.04, 0.64, '#7f8c8d', { mat: M.steel });
  T.box(3.0, UP + 0.96, 5.65, 0.4, 0.45, 0.35, '#2b2d30', { mat: M.gloss });
  T.box(5.0, UP + 0.93, 5.6, 0.6, 0.04, 0.45, '#9aa1a8', { mat: M.steel });
  T.box(7.15, UP, 5.55, 0.7, 1.9, 0.65, '#dfe6e9', { mat: M.gloss, col: FURN });
  T.box(4.2, UP + 1.7, 5.75, 4.8, 0.7, 0.35, '#ecf0f1', { mat: M.gloss });
  plant(T, -7.2, 5.2, UP);
  // Simulatorraum: Cockpit mit drei Bildschirmen, Arbeitsplatz, Poster
  const sim = K.panel(512, 128, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#2f6fbf');
    sky.addColorStop(0.55, '#a9d1f5');
    sky.addColorStop(0.56, '#6f8f4e');
    sky.addColorStop(1, '#4e6b36');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#555555';
    g.fillRect(w * 0.45, h * 0.56, w * 0.1, h * 0.44);
    g.fillStyle = '#ffffff';
    g.fillRect(w * 0.497, h * 0.6, 4, h * 0.4);
  }, true);
  T.box(0, UP, 15.2, 3.4, 0.8, 0.8, '#2c3e50', { mat: M.gloss, col: FURN });
  for (const [dx, ry] of [[-1.15, 0.45], [0, 0], [1.15, -0.45]]) {
    T.box(dx, UP + 0.85, 15.45 - Math.abs(dx) * 0.25, 1.1, 0.68, 0.06, '#111111', { ry });
    T.geo(new THREE.PlaneGeometry(1.0, 0.6).rotateY(Math.PI + ry).translate(dx, UP + 1.19, 15.41 - Math.abs(dx) * 0.25), sim);
  }
  T.box(0, UP + 0.8, 14.75, 0.5, 0.06, 0.12, '#333333');
  T.box(0, UP, 13.9, 0.6, 0.5, 0.6, '#c0392b', { col: FURN });
  T.box(0, UP + 0.5, 14.2, 0.6, 0.7, 0.1, '#c0392b');
  T.box(-5, UP, 9, 1.8, 0.75, 0.8, '#d8cfc4', { mat: M.gloss, col: FURN });
  T.box(-5, UP + 0.75, 9.25, 0.6, 0.4, 0.05, '#111111');
  T.box(-5, UP + 0.8, 9.22, 0.52, 0.3, 0.02, '#58a6ff', { mat: M.glow });
  const poster = K.panel(256, 160, (g, w, h) => {
    g.fillStyle = '#f39c12';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(40, 90); g.lineTo(210, 82); g.lineTo(220, 90); g.lineTo(40, 98);
    g.fill();
    g.fillRect(110, 60, 24, 60);
    g.fillRect(190, 72, 8, 24);
    g.font = 'bold 22px sans-serif';
    g.fillText('ABHEBEN!', 20, 34);
  });
  T.panel(poster, 4.5, UP + 1.0, 6.12, 2.0, 1.25, 0);
  // Lampen
  for (const x of [-4, 0, 4]) {
    for (const z of [-15, -10, -5, 5, 10, 15]) {
      T.lamp(x, UP - 0.2, z, 1.2, 0.3);
      T.lamp(x, CE2, z, 1.2, 0.3);
    }
  }
  T.zone(-8, -19, 8, 19, -0.5, 7, 3.2);
}

function buildWorkshop(K, A, ext) {
  const S = K.frame(-964, 56, 0, A.y, 'werkstatt', 200);
  const M = K.M;
  const prop = ext.propMat;
  const wallOut = '#b9b4aa';
  const wallIn = '#e4e1da';
  const sk = (side) => ({ side, color: wallOut, mat: prop });
  // Zufahrt vom Parkplatz
  S.floor(-14, -24, 14, -8.9, 0.03, ext.lot, 8);
  // Hülle: vorne Rolltor (Werkstatt) und Glasfront mit Tür (Autohaus), Glas auch an der Ostseite
  S.wall(-14, -8.9, 14, -8.9, {
    h: 6, color: wallIn, skin: sk(-1),
    holes: [{ s: 5, w: 5, y1: 4.2 }, { s: 16.5, w: 3, y1: 3.2 }, { s: 23, w: 9, y0: 0.3, y1: 5.2, glass: true }],
  });
  S.wall(13.9, -9, 13.9, 9, { h: 6, color: wallIn, skin: sk(-1), holes: [{ s: 7, w: 12, y0: 0.3, y1: 5.2, glass: true }] });
  S.wall(-14, 8.9, 14, 8.9, { h: 6, color: wallIn, skin: sk(1), holes: [{ s: 6, w: 8, y0: 4.0, y1: 5.2, glass: true }] });
  S.wall(-13.9, -9, -13.9, 9, { h: 6, color: wallIn, skin: sk(1) });
  S.wall(0, -8.8, 0, 8.8, { h: 5.8, color: wallIn, holes: [{ s: 13.8, w: 1.0, y1: 2.3 }] });
  S.box(0, 6.0, 0, 28.4, 0.3, 18.4, '#55595e', { mat: prop });
  S.roof(-14.2, -9.2, 14.2, 9.2, 6.3);
  S.ceiling(-13.8, -8.8, 13.8, 8.8, 5.8, '#eceae4');
  S.floor(-13.8, -8.8, 0, 8.8, 0.02, M.concrete, 3);
  S.floor(-11.5, -9.02, -6.5, -8.8, 0.021, M.concrete, 3); // Schwelle am Rolltor
  S.floor(0, -8.8, 13.8, 8.8, 0.02, M.polish, 2);
  // Schilder
  // Werkstatt-Front (Schild, Bänder, Poller, Fenster): shopfronts.js, dort zeigt +z nach draußen und x nach rechts
  shopFront('airfield', { DW: 5, DH: 4.2 }, (geo, kind, col) => {
    S.geo(geo.rotateY(Math.PI).translate(-9, 0, -9.03), kind === 'board' ? ext.boards : ext.paint);
    if (col) S.col(-9 - col[0], -9.03 - col[1], col[2], col[3], 0, col[4], FURN);
  });
  S.box(7.5, 6.3, -8.75, 0.15, 0.6, 0.15, '#555555', { mat: prop });
  S.box(11.5, 6.3, -8.75, 0.15, 0.6, 0.15, '#555555', { mat: prop });
  S.box(9.5, 6.9, -8.75, 7.4, 1.3, 0.25, '#1b1b22', { mat: prop });
  S.panel(ext.sign('AUTOHAUS', { bg: '#14161c', fg: '#ffffff', glow: '#9fdcff', border: '#5ac8fa' }), 9.5, 6.95, -8.9, 7.2, 1.2, Math.PI);

  // ---- Werkstatt
  S.box(-9, 4.25, -8.55, 5.4, 0.55, 0.55, '#8a9096', { mat: M.steel });
  S.geo(paint(new THREE.CylinderGeometry(0.22, 0.22, 5.2, 12).rotateZ(Math.PI / 2).translate(-9, 4.5, -8.55), '#6f777e'), M.steel);
  // Vier-Säulen-Bühne wie in der großen Halle (hallrooms.js), Auffahrschienen, blaues Band
  for (const x of [-10.9, -7.1]) {
    for (const z of [-1.6, 3.6]) S.box(x, 0, z, 0.24, 2.5, 0.24, '#f2c230', { mat: M.gloss, col: FURN });
    S.box(x + Math.sign(-9 - x) * 1.05, 0.03, 1.0, 0.5, 0.08, 5.0, '#1b4f8f', { mat: M.gloss });
  }
  S.box(-7, 3.0, 8.73, 13.4, 0.3, 0.05, '#1b4f8f');
  S.box(-13.72, 3.0, 0, 0.05, 0.3, 17.3, '#1b4f8f');
  S.panel(ext.boards, -9, 3.55, 8.68, 6, 1.2, Math.PI, [0, 184 / 1024, 1, 204 / 1024]);
  const peg = K.panel(256, 128, (g, w, h) => {
    g.fillStyle = '#b08a5b';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#7a5c3a';
    for (let x = 6; x < w; x += 12) for (let y = 6; y < h; y += 12) g.fillRect(x, y, 2, 2);
    g.fillStyle = '#2c3e50';
    for (let k = 0; k < 9; k++) {
      const x = 14 + k * 27;
      g.fillRect(x, 20, 6, 50 + (k % 3) * 12);
      g.fillRect(x - 6, 16, 18, 8);
    }
    g.fillStyle = '#c0392b';
    g.fillRect(30, 90, 60, 18);
    g.fillRect(150, 92, 70, 14);
  });
  S.panel(peg, -13.78, 1.1, 0, 5.6, 1.9, Math.PI / 2);
  S.box(-13.3, 0, 0, 0.8, 0.9, 5, '#6b5a45', { col: FURN });
  S.box(-13.3, 0.9, 0, 0.84, 0.05, 5.04, '#8a9096', { mat: M.steel });
  S.box(-13.25, 0.95, -1.6, 0.25, 0.2, 0.4, '#34495e', { mat: M.steel });
  S.box(-12.9, 0, 4.2, 0.6, 1.0, 1.2, '#c0392b', { mat: M.gloss, col: FURN });
  for (const [x, z] of [[-3.0, 7.6], [-2.2, 7.6]]) {
    for (let k = 0; k < 4; k++) S.cyl(x, k * 0.22, z, 0.34, 0.34, 0.22, 16, '#1e1e1e');
    S.col(x, z, 0.36, 0.36, 0, 0.9, FURN);
  }
  for (const [x, z, c] of [[-1.0, -7.8, '#2471a3'], [-1.7, -8.0, '#c0392b'], [-1.0, -7.1, '#2471a3']]) S.cyl(x, 0, z, 0.3, 0.3, 0.9, 14, c, { mat: M.gloss, col: FURN });
  S.box(-1.4, 0, 3.6, 0.8, 0.9, 0.5, '#e67e22', { mat: M.gloss, col: FURN });
  for (const z of [-5, 0, 5]) S.lamp(-7, 5.8, z, 3, 0.3);
  S.repair(-13.6, -8.6, -0.4, 8.6, 'Werkstatt');
  // Rolltor in der Öffnung (Mitte x = −9, 5 m breit, 4,2 m hoch): workshop.js baut und bewegt es.
  // Halteplatz zwischen den Hebebühnen; Raum für die Kamera = Werkstatthälfte der Halle.
  {
    const [dx, dz] = S.W(-9, -8.78);
    const [ox, oz] = S.W(-9, -9.78);
    const [sx, sz] = S.W(-9, 1.0);
    const [rx, rz] = S.W(-6.95, 0);
    const [ax, az] = S.W(1, 0);
    const [a0x, a0z] = S.W(0, 0);
    K.bays.push({
      id: 'airfield', name: 'Werkstatt am Flugplatz',
      door: { x: dx, z: dz, y: S.y0, nx: ox - dx, nz: oz - dz, w: 5, h: 4.2 },
      stop: { x: sx, z: sz },
      room: { cx: rx, cz: rz, ux: ax - a0x, uz: az - a0z, hl: 6.3, hw: 8.3, y0: S.y0, y1: S.y0 + 5.4 },
      col: S.col(-9, -8.9, 2.5, 0.22, 0, 4.2),
    });
  }

  // ---- Autohaus: zwei ausgestellte Autos (echte, abgeschlossene Autos), Verkaufstisch, Poster
  for (const [x, z, h] of [[7.6, -3.4, Math.PI + 0.55], [8.4, 4.0, Math.PI - 0.7]]) {
    S.cyl(x, 0, z, 3.0, 3.0, 0.03, 32, '#d9d9d9', { mat: M.gloss });
    const [wx, wz] = S.W(x, z);
    ext.parking.push({ x: wx, z: wz, heading: h, showroom: true });
    S.lamp(x, 5.8, z, 0.8, 0.8);
  }
  S.box(11.6, 0, 6.9, 2.2, 0.76, 0.8, '#2c3e50', { mat: M.gloss, col: FURN });
  S.box(11.6, 0.76, 6.9, 2.25, 0.04, 0.85, '#ecf0f1', { mat: M.gloss });
  S.box(11.9, 0.8, 7.1, 0.55, 0.38, 0.05, '#111111');
  S.box(11.9, 0.84, 7.07, 0.48, 0.3, 0.02, '#58a6ff', { mat: M.glow });
  for (const [x, z] of [[11.0, 5.9], [12.2, 5.9], [11.6, 7.8]]) S.box(x, 0, z, 0.45, 0.46, 0.45, '#bdc3c7', { col: FURN });
  // Verkaufstisch: hier kauft man Autos (garage.js); gekaufte Autos stehen danach vorne auf der Zufahrt
  S.interact(11.6, 5.0, 0, 1.7, 'Autos kaufen', 'dealer');
  const [dx, dz] = S.W(9.5, -10.5);
  K.dealer = {
    name: 'Autohaus am Flugplatz',
    x: dx, z: dz,
    // Abholplätze vor der Glasfront (Nase zur Zufahrt)
    spots: [[6, -15], [10.5, -15], [2, -15], [6, -20.5], [10.5, -20.5], [2, -20.5]].map(([lx, lz]) => {
      const [x, z] = S.W(lx, lz);
      return { x, z, heading: Math.PI };
    }),
  };
  const ad = K.panel(256, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, h);
    gr.addColorStop(0, '#1a1a2e');
    gr.addColorStop(1, '#3a0ca3');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e0e0e0';
    g.beginPath();
    g.moveTo(30, 110); g.lineTo(60, 82); g.lineTo(120, 70); g.lineTo(170, 74); g.lineTo(220, 96); g.lineTo(226, 112);
    g.fill();
    g.fillStyle = '#111111';
    for (const x of [72, 190]) { g.beginPath(); g.arc(x, 112, 14, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#ffd166';
    g.font = 'bold 26px sans-serif';
    g.fillText('NEU', 18, 36);
  });
  S.panel(ad, 5, 1.6, 8.77, 2.6, 1.6, Math.PI);
  S.panel(ad, 0.12, 1.6, -3, 2.6, 1.6, Math.PI / 2);
  const plant = (x, z) => {
    S.cyl(x, 0, z, 0.3, 0.24, 0.55, 12, '#ecf0f1', { mat: M.gloss, col: FURN });
    S.geo(paint(new THREE.SphereGeometry(0.55, 10, 8).scale(1, 1.4, 1).translate(x, 1.2, z), '#3f7d3a'));
  };
  plant(13.2, -8.2);
  plant(0.7, 8.2);
  S.zone(-14, -9, 14, 9, -0.5, 6, 3.4);
}

function buildTower(K, A, ext) {
  const T = K.frame(-990, 78, 0, A.y, 'tower', 170);
  const M = K.M;
  const prop = ext.propMat;
  const SH = 17;          // Boden der Kanzel
  const R = 3.35;         // Mitte der Schaftwand
  const NSEG = 20;
  const BAL = 6.6;        // Außenkante des Balkons (Apothema)
  const shaftCol = '#e2ded6';
  const WALL_OUT = 3.8;   // Außenkante der Schaft-Kollision

  // ---- Schaft: Wandsegmente, Tür nach Osten, schmale Fenster
  const slits = { 5: [5, 6.6], 8: [7.2, 8.8], 10: [9.5, 11.1], 13: [11.8, 13.4], 15: [13.6, 15.2], 18: [15.4, 16.6] };
  for (let k = 0; k < NSEG; k++) {
    const phi = (k * Math.PI * 2) / NSEG;
    const cx = R * Math.cos(phi);
    const cz = R * Math.sin(phi);
    const tx = -Math.sin(phi);
    const tz = Math.cos(phi);
    const hw = R * Math.sin(Math.PI / NSEG) + 0.02;
    const holes = [];
    if (k === 0) holes.push({ s: hw, w: hw * 2, y1: 2.4 });
    if (slits[k]) holes.push({ s: hw, w: 0.5, y0: slits[k][0], y1: slits[k][1], glass: true });
    // Optik endet unter dem Kanzelboden (sonst flimmern Wand- und Bodenoberkante übereinander)
    T.wall(cx - tx * hw, cz - tz * hw, cx + tx * hw, cz + tz * hw, { h: SH - 0.3, t: 0.3, color: '#ece7de', holes, skin: { side: -1, color: shaftCol, mat: prop }, col: false });
    // Kollision: innen bündig (r 3.2), nach außen dick (bis 3.8). Wer von einer Stufe nach außen
    // gedrückt wird, landet so immer noch auf der Innenseite der Wandmitte und wird zurückgeschoben.
    const rc = (3.2 + WALL_OUT) / 2;
    // (neben der Tür etwas kürzer, damit die Kästen nicht in die Türöffnung ragen)
    const hl = k === 1 || k === NSEG - 1 ? 0.52 : 0.6;
    T.colDir(rc * Math.cos(phi), rc * Math.sin(phi), tx, tz, hl, (WALL_OUT - 3.2) / 2, k === 0 ? 2.4 : 0, SH);
  }
  T.cyl(0, 0, 0, 3.2, 3.2, 0.02, 24, '#a59f95');
  T.cyl(0, 0, 0, 0.35, 0.35, SH, 12, '#d0cbc2', { col: FURN });
  // Wandlampen im Schaft
  for (const [y, a] of [[2.6, 3.0], [6.0, 1.2], [9.4, 5.0], [12.8, 2.2], [16.0, 4.2]]) T.box(3.12 * Math.cos(a), y, 3.12 * Math.sin(a), 0.1, 0.15, 0.4, '#ffffff', { mat: M.lamp, ry: -a });

  // ---- Wendeltreppe: 72 Stufen bis zur Kanzel, 14 pro Umdrehung
  const N = 72;
  const RISE = SH / N;
  const D = (Math.PI * 2) / 14;
  const T0 = 0.45;
  // Stufen sind "weich": Wer schon drinsteckt, wird nicht herausteleportiert (das konnte nach außen
  // durch die Wand führen) – man kommt nur nicht hinein, solange sie zu hoch sind.
  const bands = [[0.36, 1.2], [1.2, 2.2], [2.2, 3.19]];
  const stepCol = (a0, top, thick) => {
    const am = a0 + D / 2;
    for (const [ra, rb] of bands) {
      const rm = (ra + rb) / 2;
      T.colDir(rm * Math.cos(am), rm * Math.sin(am), Math.cos(am), Math.sin(am), (rb - ra) / 2, rb * Math.tan(D / 2), top - thick, top, { cam: false, ceil: true, soft: true });
    }
  };
  for (let k = 0; k < N; k++) {
    const a0 = T0 + k * D;
    const top = RISE * (k + 1);
    T.geo(paint(sectorGeo(0.35, 3.19, a0, a0 + D, top - 0.18, top), k % 2 ? '#b9b1a5' : '#c6bfb3'));
    stepCol(a0, top, 0.25);
  }
  // Absatz oben (über den Stufen 58..60) und Loch über dem letzten Umlauf
  const L0 = T0 + 72 * D;
  for (let i = 0; i < 3; i++) {
    // dünn, damit man von Stufe 62 darunter noch mit dem Kopf vorbeikommt
    T.geo(paint(sectorGeo(0.35, 3.2, L0 + i * D, L0 + (i + 1) * D, SH - 0.14, SH), '#b0aaa0'));
    stepCol(L0 + i * D, SH, 0.12);
  }
  // Kanzelboden + Balkon als Ring außerhalb des Schafts
  T.geo(paint(ringGeo(3.2, BAL, SH - 0.3, SH), '#b8b2a8'));
  for (let j = 0; j < 8; j++) {
    const psi = (j * Math.PI) / 4;
    T.colDir(((3.2 + BAL) / 2) * Math.cos(psi), ((3.2 + BAL) / 2) * Math.sin(psi), Math.cos(psi), Math.sin(psi), (BAL - 3.2) / 2, BAL * Math.tan(Math.PI / 8), SH - 0.3, SH, { cam: true, ceil: true, noPush: true });
  }
  T.geo(paint(new THREE.CylinderGeometry(BAL / Math.cos(Math.PI / 8), 3.5, 1.2, 8, 1, true).rotateY(Math.PI / 8).translate(0, SH - 0.9, 0), '#7d8790'), prop);
  // Geländer um das Treppenloch
  const railSeg = (xa, za, xb, zb, y, h, col = '#9aa1a8') => {
    const l = Math.hypot(xb - xa, zb - za);
    const dx = (xb - xa) / l;
    const dz = (zb - za) / l;
    const ang = Math.atan2(-dz, dx);
    T.geo(paint(new THREE.BoxGeometry(l + 0.04, 0.05, 0.06), col).rotateY(ang).translate((xa + xb) / 2, y + h, (za + zb) / 2), M.steel);
    T.geo(paint(new THREE.BoxGeometry(l + 0.04, 0.04, 0.04), col).rotateY(ang).translate((xa + xb) / 2, y + h * 0.5, (za + zb) / 2), M.steel);
    T.box(xa, y, za, 0.05, h, 0.05, col, { mat: M.steel });
    T.colDir((xa + xb) / 2, (za + zb) / 2, dx, dz, l / 2, 0.07, y, y + h + 0.05, FURN);
  };
  const H0 = T0 + 5 * D;
  for (let i = 0; i < 11; i++) {
    const a = H0 + i * D;
    const b = a + D;
    railSeg(3.27 * Math.cos(a), 3.27 * Math.sin(a), 3.27 * Math.cos(b), 3.27 * Math.sin(b), SH, 1.0);
  }
  railSeg(0.4 * Math.cos(H0), 0.4 * Math.sin(H0), 3.27 * Math.cos(H0), 3.27 * Math.sin(H0), SH, 1.0);

  // ---- Kanzel: Brüstung, Glas, Tür nach Westen zum Balkon, Dach, Antenne
  const AP = 5.2;
  const side = 2 * AP * Math.tan(Math.PI / 8);
  for (let j = 0; j < 8; j++) {
    const psi = (j * Math.PI) / 4;
    const cx = AP * Math.cos(psi);
    const cz = AP * Math.sin(psi);
    const tx = -Math.sin(psi);
    const tz = Math.cos(psi);
    const holes = j === 4
      ? [{ s: 0.8, w: 1.1, y0: 1.0, y1: 3.2, glass: true }, { s: side / 2, w: 1.0, y1: 2.25 }, { s: side - 0.8, w: 1.1, y0: 1.0, y1: 3.2, glass: true }]
      : [{ s: side / 2, w: side - 0.24, y0: 1.0, y1: 3.2, glass: true }];
    T.wall(cx - (tx * side) / 2, cz - (tz * side) / 2, cx + (tx * side) / 2, cz + (tz * side) / 2, { y: SH, h: 3.4, t: 0.15, color: '#d9dcdf', holes, skin: { side: -1, color: '#5f6870', mat: prop } });
  }
  T.geo(paint(octGeo(AP - 0.05, 0.05).translate(0, SH + 3.35, 0), '#f1f1ee'));
  T.col(0, 0, AP, AP, SH + 3.4, SH + 3.8, { solid: false, ceil: true, noPush: true, cam: true });
  T.geo(paint(octGeo(AP + 0.8, 0.4).translate(0, SH + 3.6, 0), '#5f6870'), prop);
  T.geo(paint(octGeo(AP - 1.0, 0.5).translate(0, SH + 4.05, 0), '#7d8790'), prop);
  T.roof(-AP - 0.8, -AP - 0.8, AP + 0.8, AP + 0.8, SH + 4.55, (lx, lz) => {
    const d = Math.hypot(lx, lz);
    return d <= AP - 1.0 ? SH + 4.55 : d <= AP + 0.8 ? SH + 4.0 : null;
  });
  T.box(0, SH + 4.3, 0, 0.12, 2.6, 0.12, '#777777', { mat: prop });
  K.beacons.push({ x: T.x0, y: T.y0 + SH + 7.0, z: T.z0, p: 0.25, s: 3 });
  for (let j = 0; j < 8; j++) {
    const a = Math.PI / 8 + (j * Math.PI) / 4;
    const r = AP / Math.cos(Math.PI / 8);
    T.box(r * Math.cos(a), SH + 1.0, r * Math.sin(a), 0.12, 2.4, 0.12, '#3b4248', { mat: prop });
  }
  // Balkongeländer
  for (let j = 0; j < 8; j++) {
    const a = Math.PI / 8 + (j * Math.PI) / 4;
    const b = a + Math.PI / 4;
    const r = (BAL - 0.08) / Math.cos(Math.PI / 8);
    railSeg(r * Math.cos(a), r * Math.sin(a), r * Math.cos(b), r * Math.sin(b), SH, 1.1, '#c8cdd2');
  }
  // Einrichtung: Pulte mit Radar, Funkgeräten und Bildschirmen, zwei Stühle, Fernglas
  const radar = K.panel(256, 256, (g, w, h) => {
    g.fillStyle = '#04140a';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2bff88';
    g.lineWidth = 2;
    for (let r = 30; r < 128; r += 30) { g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); }
    g.beginPath(); g.moveTo(128, 8); g.lineTo(128, 248); g.moveTo(8, 128); g.lineTo(248, 128); g.stroke();
    const gr = g.createLinearGradient(128, 128, 230, 60);
    gr.addColorStop(0, 'rgba(43,255,136,0.7)');
    gr.addColorStop(1, 'rgba(43,255,136,0)');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 118, -0.9, -0.4); g.fill();
    g.fillStyle = '#b6ffd2';
    for (const [x, y] of [[80, 70], [170, 150], [60, 180], [190, 90]]) g.fillRect(x, y, 6, 6);
  }, true);
  for (const j of [2, 3]) {
    const psi = (j * Math.PI) / 4;
    const ry = Math.atan2(-Math.cos(psi), -Math.sin(psi));
    const cx = (AP - 0.45) * Math.cos(psi);
    const cz = (AP - 0.45) * Math.sin(psi);
    T.box(cx, SH, cz, 3.0, 0.95, 0.55, '#34495e', { mat: M.gloss, ry, col: FURN });
    T.box(cx, SH + 0.95, cz, 3.05, 0.04, 0.6, '#ecf0f1', { mat: M.gloss, ry });
    const fx = -Math.cos(psi);
    const fz = -Math.sin(psi);
    if (j === 3) {
      T.box(cx + tx(psi) * 1.0, SH + 0.99, cz + tz(psi) * 1.0, 0.22, 0.09, 0.12, '#1b1b1b', { ry }); // Fernglas
      T.geo(new THREE.PlaneGeometry(0.62, 0.62).rotateX(-0.9).rotateY(Math.atan2(fx, fz)).translate(cx + fx * 0.05, SH + 1.2, cz + fz * 0.05), radar);
    } else {
      for (const o of [-0.8, 0, 0.8]) {
        const px = cx + tx(psi) * o;
        const pz = cz + tz(psi) * o;
        T.box(px, SH + 0.99, pz, 0.45, 0.22, 0.3, '#2b2d30', { ry });
        T.box(px + fx * 0.16, SH + 1.03, pz + fz * 0.16, 0.36, 0.12, 0.01, '#ffb347', { mat: M.glow, ry });
      }
    }
    // Stuhl vor dem Pult
    const sx = (AP - 1.3) * Math.cos(psi);
    const sz = (AP - 1.3) * Math.sin(psi);
    T.cyl(sx, SH, sz, 0.05, 0.05, 0.45, 8, '#2b2d30', { mat: M.steel });
    T.box(sx, SH + 0.45, sz, 0.5, 0.08, 0.5, '#2c3e50', { ry });
    T.box(sx + fx * 0.25, SH + 0.53, sz + fz * 0.25, 0.5, 0.55, 0.06, '#2c3e50', { ry });
    T.col(sx, sz, 0.25, 0.25, SH, SH + 1.05, FURN);
  }
  for (const a of [0.4, 2.0, 3.6, 5.2]) T.box(4.3 * Math.cos(a), SH + 3.35, 4.3 * Math.sin(a), 0.8, 0.05, 0.25, '#ffffff', { mat: M.lamp, ry: -a });

  // ---- Flugleitungs-Büro östlich des Turms (Eingang von Osten, Durchgang in den Turm)
  const BH = 3.3;
  const sk = (s) => ({ side: s, color: '#d8d4cc', mat: prop });
  T.wall(3.5, -3.9, 13.4, -3.9, { h: BH, color: '#eef0f2', skin: sk(-1) });
  T.wall(3.5, 3.9, 13.4, 3.9, { h: BH, color: '#eef0f2', skin: sk(1), holes: [{ s: 5.0, w: 7.0, y0: 1.0, y1: 2.4, glass: true }] });
  T.wall(13.3, -4, 13.3, 4, { h: BH, color: '#eef0f2', skin: sk(-1), holes: [{ s: 1.75, w: 2.1, y0: 1.0, y1: 2.4, glass: true }, { s: 4, w: 1.2, y1: 2.4 }, { s: 6.25, w: 2.1, y0: 1.0, y1: 2.4, glass: true }] });
  T.wall(3.6, -4, 3.6, 4, { h: BH, color: '#eef0f2', skin: sk(1), holes: [{ s: 4, w: 1.04, y1: 2.4 }] });
  T.box(8.45, BH, 0, 10.3, 0.25, 8.3, '#7d8790', { mat: prop });
  T.roof(3.3, -4.15, 13.6, 4.15, BH + 0.25);
  T.ceiling(3.7, -3.8, 13.2, 3.8, 3.1, '#f5f3ee');
  T.floor(3.7, -3.8, 13.2, 3.8, 0.02, M.tile, 1.2);
  T.panel(ext.sign('FLUGLEITUNG', { bg: '#20456b', fg: '#ffffff', glow: '#bfe4ff', font: 'bold 64px sans-serif' }), 13.5, 2.55, 0, 3.6, 0.6, Math.PI / 2);
  // Empfang, zwei Funk-Arbeitsplätze, Wetterkarte, Kaffeeküche, Wasserspender
  T.box(11.6, 0, -2.0, 0.7, 1.05, 2.2, '#34495e', { mat: M.gloss, col: FURN });
  T.box(11.6, 1.05, -2.0, 0.8, 0.04, 2.3, '#ecf0f1', { mat: M.gloss });
  T.box(11.75, 1.09, -2.4, 0.05, 0.35, 0.5, '#111111');
  for (const x of [6.0, 8.8]) {
    T.box(x, 0, -3.35, 2.2, 0.75, 0.8, '#7f8c8d', { mat: M.gloss, col: FURN });
    T.box(x - 0.5, 0.75, -3.5, 0.6, 0.3, 0.35, '#2b2d30');
    T.box(x - 0.5, 0.82, -3.32, 0.45, 0.08, 0.01, '#2bff88', { mat: M.glow });
    T.box(x + 0.4, 0.75, -3.55, 0.5, 0.4, 0.05, '#111111');
    T.box(x + 0.4, 0.8, -3.52, 0.44, 0.32, 0.01, '#58a6ff', { mat: M.glow });
    T.box(x, 0, -2.5, 0.5, 0.46, 0.5, '#2c3e50', { col: FURN });
    T.box(x, 0.46, -2.28, 0.5, 0.5, 0.06, '#2c3e50');
  }
  const wx = K.panel(256, 192, (g, w, h) => {
    g.fillStyle = '#e8f1f8';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#7f8c8d';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.ellipse(120, 100, 20 + k * 22, 14 + k * 14, -0.3, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#f1c40f';
    g.beginPath(); g.arc(200, 40, 16, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#95a5a6';
    for (const [x, y] of [[60, 60], [80, 140]]) { g.beginPath(); g.arc(x, y, 14, 0, Math.PI * 2); g.arc(x + 16, y, 12, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#2c3e50';
    g.font = 'bold 18px sans-serif';
    g.fillText('WETTER', 10, 22);
  });
  T.panel(wx, 10.7, 1.1, -3.78, 1.8, 1.35, 0);
  T.box(5.0, 0, 3.45, 2.4, 0.92, 0.6, '#ecf0f1', { mat: M.gloss, col: FURN });
  T.box(4.4, 0.92, 3.5, 0.35, 0.42, 0.3, '#2b2d30', { mat: M.gloss });
  T.cyl(7.0, 0, 3.4, 0.18, 0.18, 1.0, 10, '#ecf0f1', { col: FURN });
  T.cyl(7.0, 1.01, 3.4, 0.16, 0.16, 0.39, 12, '#8fd3fe', { mat: M.glass });
  for (const x of [6, 9, 12]) T.lamp(x, 3.1, 0, 1.2, 0.3);
  T.zone(3.6, -4, 13.4, 4, -0.5, BH, 2.8);
  T.zone(-3.3, -3.3, 3.3, 3.3, -0.5, SH - 0.4, 2.0);
  T.zone(-5.3, -5.3, 5.3, 5.3, SH - 0.4, SH + 3.4, 3.2);
  T.seeThrough = true; // Kanzel rundum verglast
  T.seals = [[3.7, -3.9, 13.2, 3.9, -0.5, BH], [-2.3, -2.3, 2.3, 2.3, -0.5, SH - 0.4]];
}

const tx = (psi) => -Math.sin(psi);
const tz = (psi) => Math.cos(psi);

function buildHangar(K, A, ext, cfg) {
  const H = K.frame(-984, cfg.z, 0, A.y, 'hangar', cfg.open ? 260 : 60);
  const M = K.M;
  const metal = ext.metalMat;
  const prop = ext.propMat;
  const wallC = '#a9aeb2';
  const hw = 15;
  const depth = 26;
  // Wände, Bogendach, Stirnseiten
  const inC = '#cfd3d6';
  H.wall(-13, -14.85, 13, -14.85, { h: 4.5, t: 0.3, color: inC, skin: { side: -1, color: wallC, mat: metal } });
  H.wall(-13, 14.85, 13, 14.85, { h: 4.5, t: 0.3, color: inC, skin: { side: 1, color: wallC, mat: metal } });
  H.wall(12.85, -15, 12.85, 15, { h: 4.5, t: 0.3, color: inC, skin: { side: -1, color: wallC, mat: metal } });
  const arch = paint(new THREE.CylinderGeometry(hw, hw, depth, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), '#8f969c');
  arch.scale(1, 0.48, 1);
  arch.rotateY(Math.PI / 2);
  H.geo(arch.translate(0, 4.5, 0), metal);
  const endCap = paint(new THREE.CircleGeometry(hw, 24, 0, Math.PI).scale(1, 0.48, 1).rotateY(Math.PI / 2), '#a9aeb2');
  H.geo(endCap.clone().translate(-depth / 2 - 0.01, 4.5, 0), metal);
  H.geo(endCap.translate(depth / 2 + 0.01, 4.5, 0), metal);
  // Innenverkleidung (Grundlicht, nachts beleuchtet)
  const lining = paint(new THREE.CylinderGeometry(hw - 0.12, hw - 0.12, depth - 0.1, 24, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), '#c2c7cb');
  lining.scale(1, 0.48, 1);
  lining.rotateY(Math.PI / 2);
  H.geo(lining.translate(0, 4.5, 0));
  const capIn = paint(new THREE.CircleGeometry(hw - 0.12, 24, 0, Math.PI).scale(1, 0.48, 1).rotateY(Math.PI / 2), '#c9cdd1');
  H.geo(capIn.clone().translate(-depth / 2 + 0.12, 4.5, 0));
  H.geo(capIn.translate(depth / 2 - 0.2, 4.5, 0));
  for (const x of [-depth / 2, depth / 2]) H.col(x, 0, 0.2, 15, 4.5, 11.8, { solid: false, cam: true });
  // Bogendach von oben: Autos landen darauf und fahren herunter, man kann darauf stehen
  H.roof(-depth / 2, -hw, depth / 2, hw, 4.5 + 0.48 * hw, (lx, lz) => {
    if (Math.abs(lx) > depth / 2 + 0.05 || Math.abs(lz) > hw) return null;
    return 4.5 + 0.48 * Math.sqrt(hw * hw - lz * lz);
  }, 4.5);
  for (let i = 0; i < 10; i++) {
    const za = -15 + i * 3;
    const zb = za + 3;
    const edge = Math.max(Math.abs(za), Math.abs(zb));
    const y = 4.5 + 0.48 * Math.sqrt(Math.max(0, hw * hw - edge * edge));
    H.col(0, (za + zb) / 2, 13, 1.5, y - 0.1, y + 0.6, { solid: false, ceil: true, noPush: true, cam: true });
  }
  // Torpfosten, Rolltor-Kasten, Tor (zu) oder offen; Seitentür (kommt später)
  for (const sd of [-1, 1]) H.box(-12.9, 0, sd * 14.29, 0.4, 4.5, 1.62, wallC, { mat: metal, col: true });
  H.box(-12.8, 4.0, 0, 0.5, 0.5, 26.96, '#6f777e', { mat: prop });
  H.col(-12.8, 0, 0.25, 13.5, 4.0, 4.5);
  if (cfg.open) H.opening(-13, -13.5, -13, 13.5, 0, 4.0, -1, 0);
  if (!cfg.open) {
    H.box(-12.9, 0, 0, 0.12, 4.0, 27, '#7d858c', { mat: prop, col: true });
    for (let k = 1; k < 10; k++) H.box(-12.97, k * 0.4, 0, 0.03, 0.05, 27, '#6a7178', { mat: prop });
  }
  H.box(-9, 0, 14.68, 1.0, 2.2, 0.04, '#5f676e', { mat: prop });
  H.box(-9, 0, 15.02, 1.0, 2.2, 0.04, '#5f676e', { mat: prop });
  // Boden, Vorfeld bis zum Rollweg
  H.floor(-13, -15, 13, 15, 0.03, M.concrete, 3);
  H.floor(-16.5, -14, -13, 14, 0.04, ext.concrete, 4);
  // Flugzeuge
  for (const [x, z, liv] of cfg.planes) H.plane(x, z, -Math.PI / 2, liv);
  // Büro an der Rückwand mit Galerie darauf, Treppe hoch
  H.wall(7, 5.5, 7, 14.7, { h: 2.8, color: '#dfe3e6', holes: [{ s: 1.5, w: 1.0, y1: 2.15 }, { s: 6, w: 3.6, y0: 1.0, y1: 2.2, glass: true }] });
  H.wall(7, 5.5, 12.7, 5.5, { h: 2.8, color: '#dfe3e6', holes: [{ s: 2.8, w: 2.4, y0: 1.0, y1: 2.2, glass: true }] });
  H.slab(7, 5.5, 12.7, 14.7, 3.05, 0.25, '#a3a8ad');
  H.ceiling(7.1, 5.6, 12.6, 14.6, 2.79, '#f1f1ee', false);
  H.floor(7.1, 5.6, 12.6, 14.6, 0.04, M.tile, 1.2);
  H.box(10.6, 0, 12.8, 1.8, 0.75, 0.8, '#d8cfc4', { mat: M.gloss, col: FURN });
  H.box(10.6, 0.75, 13.0, 0.55, 0.38, 0.05, '#111111');
  H.box(10.6, 0.8, 12.97, 0.48, 0.3, 0.02, '#58a6ff', { mat: M.glow });
  H.box(10.6, 0, 11.9, 0.5, 0.46, 0.5, '#2c3e50', { col: FURN });
  H.box(12.4, 0, 8.5, 0.5, 2.0, 2.4, '#7f8c8d', { mat: M.steel, col: FURN });
  H.lamp(9.8, 2.79, 10, 1.0, 0.4);
  H.stairs(12.15, -0.35, 0, 1, 1.1, 13, 3.05 / 13, 0.45, 0, '#8a9096', { mat: M.steel });
  const rail = (xa, za, xb, zb) => {
    const l = Math.hypot(xb - xa, zb - za);
    const dx = (xb - xa) / l;
    const dz = (zb - za) / l;
    const ang = Math.atan2(-dz, dx);
    H.geo(paint(new THREE.BoxGeometry(l, 0.05, 0.06), '#f1c40f').rotateY(ang).translate((xa + xb) / 2, 3.05 + 1.0, (za + zb) / 2), M.gloss);
    H.geo(paint(new THREE.BoxGeometry(l, 0.04, 0.04), '#f1c40f').rotateY(ang).translate((xa + xb) / 2, 3.05 + 0.5, (za + zb) / 2), M.gloss);
    for (let k = 0; k <= Math.round(l / 1.2); k++) H.box(xa + dx * Math.min(l, k * 1.2), 3.05, za + dz * Math.min(l, k * 1.2), 0.05, 1.0, 0.05, '#f1c40f', { mat: M.gloss });
    H.colDir((xa + xb) / 2, (za + zb) / 2, dx, dz, l / 2, 0.07, 3.05, 3.05 + 1.05, FURN);
  };
  rail(7.05, 5.55, 7.05, 14.7);
  rail(7.05, 5.55, 11.5, 5.55);
  for (const [x, z, c] of [[8.2, 13.6, '#a0522d'], [9.4, 13.8, '#a0522d'], [8.6, 12.4, '#8e6e53']]) H.box(x, 3.05, z, 1.0, 0.8, 1.0, c, { col: FURN });
  H.box(11.9, 3.05, 12.5, 0.6, 1.8, 2.6, '#7f8c8d', { mat: M.steel, col: FURN });
  // Werkbänke, Werkzeugwand, Regale, Fässer, Leiter
  if (cfg.bench) {
    const peg = K.hangarPeg || (K.hangarPeg = K.panel(256, 128, (g, w, h) => {
      g.fillStyle = '#5d6d7e';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#4a5866';
      for (let x = 6; x < w; x += 12) for (let y = 6; y < h; y += 12) g.fillRect(x, y, 2, 2);
      g.fillStyle = '#e5e8e8';
      for (let k = 0; k < 10; k++) {
        const x = 12 + k * 24;
        g.fillRect(x, 18, 5, 44 + (k % 4) * 10);
        g.fillRect(x - 5, 14, 15, 7);
      }
      g.fillStyle = '#e74c3c';
      g.fillRect(24, 92, 70, 16);
      g.fillStyle = '#f1c40f';
      g.fillRect(140, 90, 80, 18);
    }));
    H.panel(peg, 0.5, 1.15, -14.68, 8.6, 1.6, 0);
    for (const x of [-2.2, 3.2]) {
      H.box(x, 0, -14.2, 4.6, 0.88, 0.8, '#6b5a45', { col: FURN });
      H.box(x, 0.88, -14.2, 4.65, 0.05, 0.85, '#7f8c8d', { mat: M.steel });
      H.box(x - 1.6, 0.93, -14.3, 0.3, 0.22, 0.35, '#2c3e50', { mat: M.steel });
    }
    H.box(7.8, 0, -14.2, 3.0, 2.4, 0.7, '#5d6d7e', { mat: M.steel, col: FURN });
    for (let k = 0; k < 3; k++) for (let i = 0; i < 4; i++) H.box(6.7 + i * 0.72, 0.15 + k * 0.8, -14.15, 0.55, 0.45, 0.5, ['#c0392b', '#2980b9', '#7f8c8d', '#e67e22'][(i + k) % 4]);
    for (const [x, z, c] of [[11.4, -13.9, '#2471a3'], [12.1, -13.6, '#c0392b'], [11.6, -13.2, '#27ae60']]) H.cyl(x, 0, z, 0.3, 0.3, 0.9, 14, c, { mat: M.gloss, col: FURN });
    H.box(-6.5, 0, -14.1, 0.6, 1.0, 1.0, '#c0392b', { mat: M.gloss, col: FURN });
    for (const sd of [-1, 1]) H.geo(paint(new THREE.BoxGeometry(0.06, 2.4, 0.5).rotateX(sd * 0.22).translate(-9, 1.15, -13.8 + sd * 0.25), '#d0d3d4'), M.steel);
    H.col(-9, -13.8, 0.2, 0.55, 0, 2.3, FURN);
  }
  // Fahrzeuge: Flugzeugschlepper, kleiner Tankwagen
  if (cfg.tug) {
    const [x, z] = cfg.tug;
    H.box(x, 0.25, z, 2.6, 0.6, 1.5, '#f1c40f', { mat: M.gloss, col: FURN });
    H.box(x + 0.6, 0.85, z, 0.6, 0.45, 0.6, '#2c3e50');
    H.box(x - 1.9, 0.4, z, 1.4, 0.08, 0.12, '#555555', { mat: M.steel });
    for (const [dx, dz] of [[-0.85, -0.8], [0.85, -0.8], [-0.85, 0.8], [0.85, 0.8]]) H.geo(paint(new THREE.CylinderGeometry(0.3, 0.3, 0.22, 14).rotateX(Math.PI / 2).translate(x + dx, 0.3, z + dz), '#1e1e1e'));
  }
  if (cfg.fuel) {
    const [x, z] = cfg.fuel;
    H.box(x + 2.0, 0.45, z, 1.6, 1.8, 2.2, '#ecf0f1', { mat: M.gloss });
    H.box(x + 2.75, 1.3, z, 0.05, 0.7, 1.9, '#1d2b37', { mat: M.gloss });
    H.box(x - 0.7, 0.45, z, 4.0, 0.25, 1.9, '#555555', { mat: M.steel });
    H.geo(paint(new THREE.CylinderGeometry(0.95, 0.95, 3.6, 18).rotateZ(Math.PI / 2).translate(x - 0.7, 1.65, z), '#c0392b'), M.gloss);
    for (const dx of [-2.2, -0.9, 2.1]) for (const dz of [-1.0, 1.0]) H.geo(paint(new THREE.CylinderGeometry(0.42, 0.42, 0.3, 14).rotateX(Math.PI / 2).translate(x + dx, 0.42, z + dz), '#1e1e1e'));
    H.col(x + 0.1, z, 2.9, 1.1, 0, 2.7, FURN);
  }
  // Hängelampen
  for (const x of [-6, 2, 9]) {
    for (const z of [-6, 6]) {
      H.lamp(x, 8.4, z, 1.4, 0.35);
      H.box(x, 8.4, z, 1.5, 0.15, 0.45, '#4a5258', { mat: prop });
      H.box(x, 8.55, z, 0.03, 2.4, 0.03, '#333333');
    }
  }
  H.zone(-13, -15, 13, 15, -0.5, 11.7, 4.5);
}
