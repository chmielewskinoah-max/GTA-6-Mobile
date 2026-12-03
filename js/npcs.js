import * as THREE from 'three';
import { BLOCK, ROAD, HALF_BLOCKS } from './world.js';
import { buildTemplate, instantiate, animateRig, randomSpec } from './character.js';
import { mulberry32 } from './textures.js';

// Passanten, die auf den Gehwegen um die Blöcke laufen und an den
// Zebrastreifen die Straße überqueren.

export const MAX_NPCS = 40;
const TEMPLATE_COUNT = 18;          // verschiedene Outfits (halb Männer, halb Frauen)
const RING = (BLOCK - ROAD) / 2 - 1.9; // Abstand des Laufwegs von der Blockmitte
const SPAWN_MIN = 28;
const SPAWN_MAX = 85;
const DESPAWN = 115;
const NPC_RADIUS = 0.3;

// Ecken eines Blocks (Vorzeichen), im Uhrzeigersinn von oben gesehen
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
const cornerIndex = (sx, sz) => CORNERS.findIndex(([a, b]) => a === sx && b === sz);

export class NpcManager {
  constructor(scene, world) {
    this.scene = scene;
    this.world = world;
    this.rand = mulberry32(4242);
    this.templates = [];
    for (let i = 0; i < TEMPLATE_COUNT; i++) {
      this.templates.push(buildTemplate(randomSpec(this.rand, i % 2 ? 'f' : 'm')));
    }
    this.npcs = [];
    this.target = 0;
    this.frustum = new THREE.Frustum();
    this.projScreen = new THREE.Matrix4();
    this.firstFill = true;
  }

  /** 0 = aus, 1 = maximale Anzahl */
  setDensity(d) {
    this.target = Math.round(THREE.MathUtils.clamp(d, 0, 1) * MAX_NPCS);
  }

  get count() {
    return this.npcs.length;
  }

  // ---------- Spawnen ----------

  randomRingPoint(playerPos, camera, requireHidden) {
    const r = this.rand;
    let best = null;
    for (let tries = 0; tries < 24; tries++) {
      const bi = Math.floor(playerPos.x / BLOCK + (r() - 0.5) * 4);
      const bj = Math.floor(playerPos.z / BLOCK + (r() - 0.5) * 4);
      if (bi < -HALF_BLOCKS || bi >= HALF_BLOCKS || bj < -HALF_BLOCKS || bj >= HALF_BLOCKS) continue;
      const e = RING + (r() - 0.5) * 0.9;
      const side = (r() * 4) | 0;
      const t = r() * 2 - 1;
      const [ax, az] = CORNERS[side];
      const [bx2, bz2] = CORNERS[(side + 1) % 4];
      const cx = (bi + 0.5) * BLOCK;
      const cz = (bj + 0.5) * BLOCK;
      // Punkt auf der Kante zwischen Ecke side und side+1
      const f = (t + 1) / 2;
      const x = cx + e * (ax + (bx2 - ax) * f);
      const z = cz + e * (az + (bz2 - az) * f);
      const d = Math.hypot(x - playerPos.x, z - playerPos.z);
      const min = requireHidden ? SPAWN_MIN : 6;
      if (d < min || d > SPAWN_MAX) continue;
      const candidate = { bi, bj, e, x, z, side };
      if (!requireHidden) return candidate;
      const visible = this.frustum.containsPoint(new THREE.Vector3(x, 1, z));
      if (!visible) return candidate;
      best = best || candidate;
    }
    return best;
  }

  spawn(playerPos, camera, requireHidden) {
    const spot = this.randomRingPoint(playerPos, camera, requireHidden);
    if (!spot) return null;
    const template = this.templates[(this.rand() * this.templates.length) | 0];
    const rig = instantiate(template);
    const dir = this.rand() < 0.5 ? 1 : -1;
    const npc = {
      rig,
      obj: rig.root,
      bi: spot.bi,
      bj: spot.bj,
      e: spot.e,
      dir,
      // Ziel-Ecke: bei Laufrichtung +1 die nächste Ecke, sonst die aktuelle Kante rückwärts
      corner: dir === 1 ? (spot.side + 1) % 4 : spot.side,
      state: 'walk',
      timer: 0,
      tx: 0,
      tz: 0,
      speed: 1.05 + this.rand() * 0.55,
      curSpeed: 0,
      heading: 0,
    };
    this.setTargetToCorner(npc);
    npc.obj.position.set(spot.x, this.world.groundHeightAt(spot.x, spot.z), spot.z);
    npc.heading = Math.atan2(npc.tx - spot.x, npc.tz - spot.z);
    npc.obj.rotation.y = npc.heading;
    this.scene.add(npc.obj);
    this.npcs.push(npc);
    return npc;
  }

  relocate(npc, playerPos, camera) {
    const spot = this.randomRingPoint(playerPos, camera, true);
    if (!spot) return;
    npc.bi = spot.bi;
    npc.bj = spot.bj;
    npc.e = spot.e;
    npc.corner = npc.dir === 1 ? (spot.side + 1) % 4 : spot.side;
    npc.state = 'walk';
    this.setTargetToCorner(npc);
    npc.obj.position.set(spot.x, this.world.groundHeightAt(spot.x, spot.z), spot.z);
  }

  remove(npc) {
    this.scene.remove(npc.obj);
    npc.obj.skeleton.dispose();
    this.npcs.splice(this.npcs.indexOf(npc), 1);
  }

  setTargetToCorner(npc) {
    const [sx, sz] = CORNERS[npc.corner];
    npc.tx = (npc.bi + 0.5) * BLOCK + sx * npc.e;
    npc.tz = (npc.bj + 0.5) * BLOCK + sz * npc.e;
  }

  /** An einer Ecke angekommen: weiterlaufen, warten oder Straße überqueren. */
  onCornerReached(npc) {
    const r = this.rand();
    if (r < 0.12) {
      npc.state = 'idle';
      npc.timer = 1.5 + this.rand() * 3;
      return;
    }
    const [sx, sz] = CORNERS[npc.corner];
    if (r < 0.42) {
      // Straße überqueren: entweder in x- oder in z-Richtung zum Nachbarblock
      const alongX = this.rand() < 0.5;
      const nbi = npc.bi + (alongX ? sx : 0);
      const nbj = npc.bj + (alongX ? 0 : sz);
      if (nbi >= -HALF_BLOCKS && nbi < HALF_BLOCKS && nbj >= -HALF_BLOCKS && nbj < HALF_BLOCKS) {
        npc.bi = nbi;
        npc.bj = nbj;
        npc.corner = cornerIndex(alongX ? -sx : sx, alongX ? sz : -sz);
        this.setTargetToCorner(npc);
        npc.state = 'cross';
        return;
      }
    }
    npc.corner = (npc.corner + npc.dir + 4) % 4;
    this.setTargetToCorner(npc);
    npc.state = 'walk';
  }

  // ---------- Update ----------

  update(dt, player, camera) {
    this.projScreen.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    this.frustum.setFromProjectionMatrix(this.projScreen);
    const pp = player.position;

    // Anzahl an Zielwert anpassen (pro Frame nur wenige, um Ruckler zu vermeiden)
    let budget = this.firstFill ? MAX_NPCS : 2;
    while (this.npcs.length < this.target && budget-- > 0) {
      if (!this.spawn(pp, camera, !this.firstFill)) break;
    }
    if (this.npcs.length >= this.target) this.firstFill = false;
    while (this.npcs.length > this.target) {
      // die am weitesten entfernten zuerst entfernen
      let far = this.npcs[0];
      let farD = -1;
      for (const n of this.npcs) {
        const d = n.obj.position.distanceToSquared(pp);
        if (d > farD) { farD = d; far = n; }
      }
      this.remove(far);
    }

    for (const npc of this.npcs) {
      const pos = npc.obj.position;
      const dist = Math.hypot(pos.x - pp.x, pos.z - pp.z);
      if (dist > DESPAWN) {
        this.relocate(npc, pp, camera);
        continue;
      }

      let wantSpeed = 0;
      if (npc.state === 'idle') {
        npc.timer -= dt;
        npc.rig.lookYaw = Math.sin(npc.timer * 0.8) * 0.6;
        if (npc.timer <= 0) {
          npc.rig.lookYaw = 0;
          npc.state = 'walk';
          npc.corner = (npc.corner + npc.dir + 4) % 4;
          this.setTargetToCorner(npc);
        }
      } else {
        const dx = npc.tx - pos.x;
        const dz = npc.tz - pos.z;
        const d = Math.hypot(dx, dz);
        if (d < 0.25) {
          this.onCornerReached(npc);
        } else {
          wantSpeed = npc.state === 'cross' ? npc.speed * 1.15 : npc.speed;
          const desired = Math.atan2(dx, dz);
          let diff = desired - npc.heading;
          diff = Math.atan2(Math.sin(diff), Math.cos(diff));
          npc.heading += diff * (1 - Math.exp(-8 * dt));
        }
      }

      // Spieler im Weg? Ausweichen und kurz abbremsen
      const px = pos.x - pp.x;
      const pz = pos.z - pp.z;
      const minD = NPC_RADIUS + 0.35;
      if (dist < minD && dist > 1e-4) {
        pos.x = pp.x + (px / dist) * minD;
        pos.z = pp.z + (pz / dist) * minD;
        wantSpeed *= 0.3;
      }

      npc.curSpeed += (wantSpeed - npc.curSpeed) * (1 - Math.exp(-6 * dt));
      pos.x += Math.sin(npc.heading) * npc.curSpeed * dt;
      pos.z += Math.cos(npc.heading) * npc.curSpeed * dt;
      const g = this.world.groundHeightAt(pos.x, pos.z);
      pos.y += (g - pos.y) * Math.min(1, dt * 20);
      npc.obj.rotation.y = npc.heading;

      // weit entfernte Figuren nicht animieren (spart Rechenzeit)
      if (dist < 70) animateRig(npc.rig, dt, npc.curSpeed, true);
    }
  }
}
