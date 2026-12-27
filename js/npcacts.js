import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { animateRig } from './character.js';

// Was Passanten außer Gehen tun: auf Bänken sitzen, an der Haltestelle warten, zu zweit plaudern,
// aufs Handy schauen. Plätze kommen aus world.liveSpots.seats; belegt wird nur, was in der Nähe und
// gerade nicht im Bild ist. Gerechnet werden je Figur nur ein paar Winkel.

const MAX_PHONES = 4;     // Handys mit eigenem Modell (nur die nächsten Figuren)
const MAX_UMBRELLAS = 12;
const UMBRELLA_COLORS = [0x23262c, 0xb3262e, 0x1f4f8a, 0x23262c, 0xe0b23a, 0x2f6b4a, 0x6b3f7a, 0x8a8f96];
const TALK_DIST = 0.95;   // Abstand beim Plaudern
const SHARE = 0.4;        // höchstens dieser Anteil der Passanten sitzt oder steht

const rnd = (a = 0, b = 1) => a + Math.random() * (b - a);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const damp = (c, t, rate, dt) => c + (t - c) * (1 - Math.exp(-rate * dt));

/** Schirm: Ursprung an der Hand, Bespannung oben (Farbe je Figur), Stock dunkel. */
function umbrellaGeometry() {
  const dome = new THREE.SphereGeometry(0.74, 8, 3, 0, Math.PI * 2, 0, 1.02).scale(1, 0.62, 1).translate(0, 0.52, 0).toNonIndexed();
  const stick = new THREE.BoxGeometry(0.022, 1.08, 0.022).translate(0, 0.48, 0).toNonIndexed();
  const grip = new THREE.BoxGeometry(0.035, 0.13, 0.035).translate(0, -0.05, 0).toNonIndexed();
  for (const [g, l] of [[dome, 1], [stick, 0.35], [grip, 0.12]]) {
    g.deleteAttribute('uv');
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(l), 3));
  }
  dome.computeVertexNormals();
  return mergeGeometries([dome, stick, grip]);
}

export class Acts {
  constructor(npcs, world, scene) {
    this.npcs = npcs;
    this.world = world;
    this.seats = world.liveSpots?.seats || [];
    this.near = [];
    this.t = 0;
    this.time = 0;
    this.rain = 0; // setzt weather.js
    const U = this.umbrellas = new THREE.InstancedMesh(umbrellaGeometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, side: THREE.DoubleSide }), MAX_UMBRELLAS);
    U.setColorAt(0, new THREE.Color(1, 1, 1));
    U.count = 0;
    U.visible = false;
    U.castShadow = true;
    U.frustumCulled = false;
    U.userData.outdoor = true;
    scene.add(U);
    const geo = new THREE.BoxGeometry(0.075, 0.15, 0.012);
    this.phoneMat = new THREE.MeshBasicMaterial({ color: 0x9fc4e8 });
    this.phones = [];
    for (let i = 0; i < MAX_PHONES; i++) {
      const m = new THREE.Mesh(geo, this.phoneMat);
      m.visible = false;
      m.castShadow = false;
      m.userData.outdoor = true;
      scene.add(m);
      this.phones.push(m);
    }
  }

  taken(s) {
    const n = s.npc;
    return !!n && !n.gone && n.state === 'act' && n.act?.seat === s;
  }

  /** Freier Platz in Reichweite und außer Sicht (sonst null). */
  pickSeat(pp, frustum, min, max) {
    if (!this.near.length) return null;
    for (let k = 0; k < 5; k++) {
      const s = this.near[(Math.random() * this.near.length) | 0];
      if (this.taken(s) || (s.it && s.it.broken)) continue;
      if (this.rain > 0.2 && s.stop === undefined) continue; // nasse Bank
      const d = Math.hypot(s.x - pp.x, s.z - pp.z);
      if (d < min || d > max) continue;
      if (Math.abs(s.y - pp.y) > 40) continue;
      if (frustum && frustum.containsPoint(_v.set(s.x, s.y + 1, s.z)) && d < 70) continue;
      return s;
    }
    return null;
  }

  /** Sind schon genug Leute beschäftigt? */
  get full() {
    let n = 0;
    for (const o of this.npcs.npcs) if (o.state === 'act' && !o.staff) n++;
    return n >= Math.max(2, this.npcs.npcs.length * SHARE);
  }

  /** Figur sofort auf einen Platz setzen (beim Erzeugen, außer Sicht). */
  sit(npc, s) {
    npc.route = null;
    npc.state = 'act';
    npc.act = { kind: s.kind, seat: s, t: rnd(35, 110), ph: rnd(0, 20), phone: Math.random() < 0.4 };
    s.npc = npc;
    npc.heading = s.rot + (s.kind === 'stand' ? rnd(-0.4, 0.4) : 0);
    npc.obj.position.set(s.x, s.y, s.z);
    npc.obj.rotation.set(0, npc.heading, 0, 'YXZ');
    npc.curSpeed = 0;
    this.animate(npc, 1, true);
  }

  /** Zwei Figuren, die sich gegenüberstehen und plaudern. */
  talk(a, b, t = rnd(14, 40)) {
    for (const [n, o, lead] of [[a, b, true], [b, a, false]]) {
      n.act = { kind: 'talk', with: o, t, ph: lead ? 0 : Math.PI, seed: a.speed * 100 };
      n.state = 'act';
    }
  }

  /** Aufstehen bzw. weitergehen. */
  leave(npc) {
    const A = npc.act;
    npc.act = null;
    if (A?.seat) {
      A.seat.npc = null;
      if (A.seat.via) npc.via = A.seat.via.map((p) => [...p]); // erst aus dem Unterstand heraus
      else if (A.kind === 'sit') {
        // einen Schritt vor die Bank
        npc.obj.position.x += Math.sin(npc.heading) * 0.5;
        npc.obj.position.z += Math.cos(npc.heading) * 0.5;
      }
    }
    this.npcs.rejoin(npc);
  }

  /** Einmal je Bild. */
  tick(dt, pp, camera) {
    this.time += dt;
    this.t -= dt;
    const list = this.npcs.npcs;
    if (this.t <= 0) {
      this.t = 0.6;
      this.near.length = 0;
      for (const s of this.seats) if (Math.abs(s.x - pp.x) < 95 && Math.abs(s.z - pp.z) < 95) this.near.push(s);
      if (this.rain < 0.3) this.meet(list, pp);
      this.phoneUsers(list, camera);
    }
    for (const p of this.phones) {
      const n = p.userData.npc;
      if (!n) continue;
      const ok = !n.gone && !n.dead && n.state !== 'rag' && n.state !== 'flee' && this.onPhone(n);
      p.visible = ok;
      if (!ok) { p.userData.npc = null; continue; }
      const hand = n.rig.armR.elbow;
      hand.updateWorldMatrix(true, false);
      p.matrixAutoUpdate = false;
      p.matrix.copy(hand.matrixWorld).multiply(_hand);
      p.matrixWorldNeedsUpdate = true;
    }
  }

  /** Hat die Figur gerade einen Schirm auf? (rund 60 % haben einen dabei) */
  holds(n) {
    if (n.umb === undefined) n.umb = n.staff ? 0 : Math.random() < 0.62 ? 1 + ((Math.random() * UMBRELLA_COLORS.length) | 0) : 0;
    if (!n.umb || this.rain < 0.12 || n.dead) return false;
    if (n.state === 'act') return n.act.kind === 'talk' || (n.act.kind === 'stand' && n.act.seat?.stop === undefined && !n.act.pose);
    return n.state === 'walk' || n.state === 'idle' || n.state === 'cross';
  }

  /** Schirme an die Hände setzen (nur bei Regen oder solange sie zugehen). */
  shade(dt, list, pp) {
    const U = this.umbrellas;
    if (this.rain < 0.02 && !U.visible) return;
    let k = 0;
    for (const n of list) {
      const on = this.holds(n);
      n.umbK = damp(n.umbK || 0, on ? 1 : 0, on ? 4 : 7, dt);
      if (n.umbK < 0.06 || n.state === 'rag' || k >= MAX_UMBRELLAS) continue;
      const q = n.obj.position;
      if (Math.abs(q.x - pp.x) > 70 || Math.abs(q.z - pp.z) > 70) continue;
      const e = n.rig.armL.elbow;
      e.updateWorldMatrix(true, false);
      _v.set(0, -0.3, 0.02).applyMatrix4(e.matrixWorld);
      _q.setFromEuler(_e.set(0.1 + Math.sin(this.time * 2.1 + q.x) * 0.02, n.heading, 0.05, 'YXZ'));
      const o = 0.12 + 0.88 * n.umbK;
      U.setMatrixAt(k, _m.compose(_v, _q, _s.set(o, 1, o)));
      U.setColorAt(k, _c.set(UMBRELLA_COLORS[n.umb - 1]));
      k++;
    }
    U.count = k;
    U.visible = k > 0;
    if (!k) return;
    U.instanceMatrix.needsUpdate = true;
    U.instanceColor.needsUpdate = true;
  }

  /** Linker Arm hält den Schirm. */
  holdArm(npc) {
    const k = npc.umbK || 0;
    if (k < 0.01) return;
    const a = npc.rig.armL;
    a.shoulder.rotation.x += (-0.55 - a.shoulder.rotation.x) * k;
    a.shoulder.rotation.z += (0.02 - a.shoulder.rotation.z) * k;
    a.elbow.rotation.x += (-1.75 - a.elbow.rotation.x) * k;
  }

  onPhone(n) {
    return n.state === 'act' ? !!n.act.phone && n.act.kind !== 'talk' : (n.state === 'walk' || n.state === 'idle') && !!n.phone;
  }

  phoneUsers(list, camera) {
    for (const p of this.phones) { p.userData.npc = null; p.visible = false; }
    let k = 0;
    for (const n of list) {
      if (k >= MAX_PHONES) break;
      if (n.dead || n.state === 'rag' || !this.onPhone(n)) continue;
      const q = n.obj.position;
      if (Math.hypot(q.x - camera.position.x, q.z - camera.position.z) > 24) continue;
      this.phones[k++].userData.npc = n;
    }
  }

  /** Zwei, die sich auf dem Gehweg begegnen, bleiben manchmal stehen und reden. */
  meet(list, pp) {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.state !== 'walk' || a.talkWait > this.time || a.dead) continue;
      const p = a.obj.position;
      if (Math.abs(p.x - pp.x) > 60 || Math.abs(p.z - pp.z) > 60) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.state !== 'walk' || b.talkWait > this.time || b.dead) continue;
        const q = b.obj.position;
        const d = Math.hypot(p.x - q.x, p.z - q.z);
        if (d > 2.2 || d < 0.3) continue;
        // höchstens einmal je Begegnung würfeln
        a.talkWait = b.talkWait = this.time + 25;
        if (Math.random() < 0.3 && !this.full) { this.talk(a, b); return; }
      }
    }
  }

  /** Hin und her gehen: A.path = [Start, …, Ziel] (Punkte [x, z, Pause]), auf dem Hinweg mit Kiste (A.free = ohne, A.y = feste Höhe, z. B. auf einer Rampe). */
  work(npc, dt, pp, dist) {
    const A = npc.act;
    const p = npc.obj.position;
    let want = 0;
    A.carry = !A.back && !A.free;
    if (A.i === undefined) A.i = A.back ? 0 : 1;
    if (A.pause > 0) {
      A.pause -= dt;
      if (A.pause <= 0) { A.back = A.next; if (A.path.length > 2) A.i += A.back ? -1 : 1; else A.i = A.back ? 0 : 1; }
    } else {
      const [tx, tz, stop] = A.path[A.i];
      const dx = tx - p.x;
      const dz = tz - p.z;
      const d = Math.hypot(dx, dz);
      const last = A.i === (A.back ? 0 : A.path.length - 1);
      if (d < 0.25) {
        if (last || stop) { A.pause = stop ? stop * rnd(0.7, 1.3) : rnd(1.2, 3); A.next = last ? !A.back : A.back; }
        else A.i += A.back ? -1 : 1;
      }
      else {
        let diff = Math.atan2(dx, dz) - npc.heading;
        diff = Math.atan2(Math.sin(diff), Math.cos(diff));
        npc.heading += diff * (1 - Math.exp(-7 * dt));
        const ahead = (pp.x - p.x) * Math.sin(npc.heading) + (pp.z - p.z) * Math.cos(npc.heading);
        want = (dist < 1.1 && ahead > 0) || Math.abs(diff) > 1.2 ? 0 : A.v ?? 1.15;
      }
    }
    npc.curSpeed += (want - npc.curSpeed) * (1 - Math.exp(-6 * dt));
    p.x += Math.sin(npc.heading) * npc.curSpeed * dt;
    p.z += Math.cos(npc.heading) * npc.curSpeed * dt;
    p.y += ((A.y ?? this.world.groundHeightAt(p.x, p.z, p.y + 0.5)) - p.y) * Math.min(1, dt * 14);
    npc.obj.rotation.y = npc.heading;
    if (dist > 70) return;
    animateRig(npc.rig, dt, npc.curSpeed, true);
    A.ck = damp(A.ck || 0, A.carry ? 1 : 0, 7, dt);
    for (const [arm, s] of [[npc.rig.armL, 1], [npc.rig.armR, -1]]) {
      arm.shoulder.rotation.x += (-0.75 - arm.shoulder.rotation.x) * A.ck;
      arm.shoulder.rotation.z += (s * 0.12 - arm.shoulder.rotation.z) * A.ck;
      arm.elbow.rotation.x += (-0.85 - arm.elbow.rotation.x) * A.ck;
    }
  }

  /** Eine beschäftigte Figur weiterrechnen; true = fertig mit diesem Bild. */
  step(npc, dt, pp, dist) {
    const A = npc.act;
    if (!A) { this.npcs.rejoin(npc); return; }
    A.t -= dt;
    if (A.kind === 'work') { this.work(npc, dt, pp, dist); return; }
    const p = npc.obj.position;
    if (A.kind === 'talk') {
      const o = A.with;
      if (o.gone || o.dead || o.state !== 'act' || o.act?.with !== npc || A.t <= 0) {
        npc.talkWait = this.time + 40;
        this.leave(npc);
        return;
      }
      const q = o.obj.position;
      const dx = q.x - p.x;
      const dz = q.z - p.z;
      const d = Math.hypot(dx, dz) || 1;
      let diff = Math.atan2(dx, dz) - npc.heading;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      npc.heading += diff * (1 - Math.exp(-6 * dt));
      const k = clamp((d - TALK_DIST) * 0.5, -0.4, 0.6) * dt * 1.6;
      p.x += (dx / d) * k;
      p.z += (dz / d) * k;
    } else {
      if (A.t <= 0 || A.seat?.it?.broken || (this.rain > 0.25 && A.seat && A.seat.stop === undefined && Math.random() < dt * 0.4)) {
        this.leave(npc);
        return;
      }
      // ab und zu das Handy zücken oder wegstecken
      if (!A.pose && Math.random() < dt * 0.03) A.phone = !A.phone;
      if (A.home) { // fester Arbeitsplatz: wieder zurück an die Stelle
        const k = Math.min(1, dt * 1.5);
        p.x += (A.home[0] - p.x) * k;
        p.z += (A.home[1] - p.z) * k;
      }
      if (A.kind === 'stand' && dist < 0.8) {
        // im Weg: einen Schritt zur Seite
        p.x += ((p.x - pp.x) / (dist || 1)) * dt;
        p.z += ((p.z - pp.z) / (dist || 1)) * dt;
      }
    }
    npc.curSpeed = 0;
    npc.obj.rotation.y = npc.heading;
    if (dist < 70) this.animate(npc, dt);
  }

  animate(npc, dt, snap = false) {
    const A = npc.act;
    const { rig } = npc;
    const t = (A.ph += dt);
    const sit = A.kind === 'sit';
    const breathe = Math.sin(t * 1.6) * 0.012;
    // Grundhaltung
    let hips = sit ? 0.56 + (A.seat?.hy || 0) : 0.95 + breathe * 0.6;
    let upX = sit ? 0.02 : 0;
    let thL = sit ? -1.5 : -0.02;
    let thR = thL;
    let knL = sit ? 1.48 : 0.05;
    let knR = knL;
    let aL = sit ? -0.62 : 0.02;
    let aR = aL;
    let eL = sit ? -0.62 : -0.15;
    let eR = eL;
    let headX = 0;
    let headY = Math.sin(t * 0.37 + npc.speed * 9) * 0.5 + Math.sin(t * 0.13) * 0.25;
    if (sit && npc.speed > 1.4) { // manche sitzen mit ausgestreckten Beinen
      thL = -1.32; thR = -1.38; knL = 0.7; knR = 0.95; upX = -0.12;
    }
    if (A.pose === 'window') {
      // am Autofenster: vorgebeugt, spricht
      upX = 0.34; headX = 0.1 + Math.sin(t * 2.3) * 0.06; headY = Math.sin(t * 0.8) * 0.12;
      aL = -0.75; eL = -1.0; aR = -0.6 + Math.sin(t * 2.9) * 0.12; eR = -0.95 + Math.sin(t * 3.7) * 0.2;
    } else if (A.pose === 'hood') {
      // schaut in den Motorraum, kratzt sich ab und zu am Kopf
      upX = 0.3; headX = 0.32; headY = Math.sin(t * 0.6) * 0.35; aL = -0.45; eL = -0.75;
      const scratch = Math.sin(t * 0.55) > 0.45;
      aR = scratch ? -2.25 : -0.4; eR = scratch ? -1.75 + Math.sin(t * 11) * 0.12 : -0.6;
    } else if (A.pose === 'guard') {
      // steht breitbeinig, Hände vor dem Bauch
      aL = -0.42; aR = -0.42; eL = -1.0; eR = -1.0; headY = Math.sin(t * 0.33) * 0.8;
    } else if (A.kind === 'talk') {
      // abwechselnd reden (gestikulieren) und zuhören (nicken)
      const turn = Math.sin(A.t * 0.55 + A.ph * 0 + (A.seed || 0)) * (A.with && npc.speed > A.with.speed ? 1 : -1);
      headY = Math.sin(t * 0.9) * 0.1;
      if (turn > 0) {
        aR = -0.55 + Math.sin(t * 4.3) * 0.28;
        eR = -1.25 + Math.sin(t * 5.1 + 1) * 0.35;
        aL = -0.25 + Math.sin(t * 2.2 + 2) * 0.2;
        eL = -0.9;
        upX = 0.05;
        headX = Math.sin(t * 3) * 0.05;
      } else {
        headX = 0.06 + Math.max(0, Math.sin(t * 2.6)) * 0.12;
        aL = -0.1; eL = -0.35;
      }
    } else if (A.phone) {
      aR = sit ? -0.72 : -0.62; eR = -1.55; headX = 0.42; headY = 0.05;
      if (sit) { aL = -0.7; eL = -1.0; }
    } else if (A.kind === 'stand') {
      // Gewicht verlagern, ab und zu nach dem Bus schauen
      const w = Math.sin(t * 0.3);
      thL = -0.04 - Math.max(0, w) * 0.12; knL = 0.05 + Math.max(0, w) * 0.22;
      thR = -0.04 - Math.max(0, -w) * 0.12; knR = 0.05 + Math.max(0, -w) * 0.22;
      headY = Math.sin(t * 0.41) > 0.35 ? 1.0 : 0.1 + Math.sin(t * 0.7) * 0.2;
      hips -= Math.abs(w) * 0.012;
    }
    let zL = sit ? 0.16 : 0.1;
    let zR = A.phone && A.kind !== 'talk' ? 0.1 : -zL;
    let upY = 0;
    if (A.fn) { // eigene Bewegung (hafenleben.js): nur die genannten Winkel überschreiben
      const o = A.fn(t, A, npc);
      hips = o.hips ?? hips; upX = o.upX ?? upX; upY = o.upY ?? 0; headX = o.headX ?? headX; headY = o.headY ?? headY;
      thL = o.thL ?? thL; thR = o.thR ?? thR; knL = o.knL ?? knL; knR = o.knR ?? knR;
      aL = o.aL ?? aL; aR = o.aR ?? aR; eL = o.eL ?? eL; eR = o.eR ?? eR; zL = o.zL ?? zL; zR = o.zR ?? zR;
    }
    if (A.look !== undefined && A.look !== null) { headY = A.look; headX = Math.min(headX, 0.08); }
    const r = snap ? 1e3 : 7;
    const L = (o, k, v, q = r) => { o[k] = damp(o[k], v, q, dt); };
    L(rig.hips.position, 'y', hips, snap ? 1e3 : 5);
    L(rig.upper.rotation, 'x', upX + breathe);
    L(rig.upper.rotation, 'y', upY);
    L(rig.legL.thigh.rotation, 'x', thL);
    L(rig.legR.thigh.rotation, 'x', thR);
    L(rig.legL.knee.rotation, 'x', knL);
    L(rig.legR.knee.rotation, 'x', knR);
    L(rig.armL.shoulder.rotation, 'x', aL);
    L(rig.armR.shoulder.rotation, 'x', aR);
    L(rig.armL.shoulder.rotation, 'z', zL);
    L(rig.armR.shoulder.rotation, 'z', zR);
    L(rig.armL.elbow.rotation, 'x', eL);
    L(rig.armR.elbow.rotation, 'x', eR);
    L(rig.head.rotation, 'x', headX);
    L(rig.head.rotation, 'y', headY, snap ? 1e3 : 3);
    this.holdArm(npc);
  }

  /** Nach animateRig beim Gehen/Stehen: Handy vor dem Gesicht bzw. Kopf wieder gerade. */
  overlay(npc, dt) {
    const { rig } = npc;
    this.holdArm(npc);
    const on = this.onPhone(npc);
    npc.phoneK = damp(npc.phoneK || 0, on ? 1 : 0, 5, dt);
    const k = npc.phoneK;
    if (k < 0.01) {
      if (rig.head.rotation.x) rig.head.rotation.x = Math.abs(rig.head.rotation.x) < 0.005 ? 0 : damp(rig.head.rotation.x, 0, 6, dt);
      return;
    }
    rig.head.rotation.x = 0.4 * k;
    rig.armR.shoulder.rotation.x += (-0.62 - rig.armR.shoulder.rotation.x) * k;
    rig.armR.shoulder.rotation.z += (0.1 - rig.armR.shoulder.rotation.z) * k;
    rig.armR.elbow.rotation.x += (-1.55 - rig.armR.elbow.rotation.x) * k;
  }
}

const _v = new THREE.Vector3();
const _s = new THREE.Vector3();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _m = new THREE.Matrix4();
const _c = new THREE.Color();
// Lage des Handys in der rechten Hand (am Unterarm)
const _hand = new THREE.Matrix4().compose(new THREE.Vector3(0.01, -0.33, 0.075), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0)), new THREE.Vector3(1, 1, 1));
