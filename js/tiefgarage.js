import * as THREE from 'three';
import { Halls } from './halls.js';
import { TIEF, PLAETZE, platzLage, tafelbild } from './tiefgaragenraum.js';
import { Wahltafel } from './wahltafel.js';

// Tiefgarage der eigenen Wohnung.
//  - Draußen: Rampe mit Rolltor neben dem Hauseingang (js/city/garageneinfahrt.js). Für eigene Autos geht das Tor
//    auf und die Ampel wird grün; ist man auf der Rampe, wird es schwarz und man steht zu Fuß in der Garage.
//  - Drinnen: eigener Raum hoch über der Karte (wie Wohnung und Werkstatt-Hallen) mit sechs Stellplätzen. Dort
//    stehen alle eigenen Autos, die „in der Garage“ sind (garage.js). Einsteigen und Gas geben: schwarz, draußen.
//  - Aufzug: Straße, Tiefgarage und Wohnung (Auswahltafel).
// Welche Autos bei mehr als sechs dort stehen, wählt man an der Tafel neben dem Aufzug (garage.data.stell).

const ORT = { x: 160, z: -10 };  // Mitte des Raums über dem Hochhaus
const TOR_ZEIT = 1.5;            // s zum Öffnen
const NAH = 17;                  // so weit vor der Wand reagiert das Tor (m)
const SCHWARZ = -4.4;            // Auto so weit auf der Rampe: Blende
const WEIT = 160;                // weiter weg: Tor und Ampel ruhen

const _v = new THREE.Vector3();
const weich = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/** Bild des Rolltors: helle Lamellen, Streifen in der Farbe der Garage */
function torbild(w, h) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = Math.round((512 * h) / w);
  const g = c.getContext('2d');
  const n = 15;
  for (let i = 0; i < n; i++) {
    const y = (i * c.height) / n;
    const gr = g.createLinearGradient(0, y, 0, y + c.height / n);
    gr.addColorStop(0, '#8f969b'); gr.addColorStop(0.15, '#d3d7d9'); gr.addColorStop(0.6, '#bcc1c5'); gr.addColorStop(1, '#7d8489');
    g.fillStyle = gr;
    g.fillRect(0, y, 512, c.height / n + 1);
  }
  g.fillStyle = 'rgba(29,127,124,.92)';
  g.fillRect(0, c.height * 0.3, 512, c.height * 0.36);
  g.fillStyle = '#f3f7f6';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '800 78px system-ui, sans-serif';
  g.fillText('P', 92, c.height * 0.485);
  g.font = '700 30px system-ui, sans-serif';
  g.fillText('Nur für eigene', 300, c.height * 0.43);
  g.fillText('Fahrzeuge', 300, c.height * 0.55);
  g.fillStyle = 'rgba(40,44,48,.5)';
  for (let i = 0; i <= n; i++) g.fillRect(0, (i * c.height) / n - 1, 512, 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Tiefgarage {
  /** o: renderer, scene, camera, world, traffic, garage, carCtl, player, survival, fader, tpCam, dayNight, sun, hemi, kit, lamps, apartment, onSound */
  constructor(o) {
    Object.assign(this, o);
    this.E = this.world.einfahrt;
    this.cur = null;         // Raum, wenn man drin ist (Aufbau wie bei halls.js)
    this.H = null;
    this.tafel = new Wahltafel();
    this.offen = 0;
    this.k = 0;
    this.ziel = 0;
    this.solid = true;
    this.gemeldet = false;
    this.sitz = this.blick = null;
    this.bauTor();
    const { x0, x1, z0, z1 } = TIEF.size;
    this.world.etagen.push({ x0: ORT.x + x0 - 0.5, x1: ORT.x + x1 + 0.5, z0: ORT.z + z0 - 0.5, z1: ORT.z + z1 + 0.5, y: TIEF.y });
    this.garage.imHaus = () => this.active;
    this.garage.onChange(() => { if (this.active && !this.fader.active) this.fuellen(); });
  }

  get active() { return !!this.cur; }

  // ---------- draußen: Tor und Ampel ----------

  bauTor() {
    const E = this.E;
    const [x, z] = [E.x - E.nx * E.tor, E.z - E.nz * E.tor];
    const map = (this.bild = torbild(E.w, E.torH));
    const mat = new THREE.MeshStandardMaterial({ map, roughness: 0.5, metalness: 0.2, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.34 });
    this.tor = new THREE.Mesh(new THREE.BoxGeometry(E.w - 0.2, E.torH, 0.06).translate(0, -E.torH / 2, 0), mat);
    this.tor.position.set(x, E.torY, z);
    this.leiste = new THREE.Mesh(new THREE.BoxGeometry(E.w - 0.2, 0.1, 0.1).translate(0, 0.05, 0), new THREE.MeshStandardMaterial({ color: 0x2b2e33, roughness: 0.5, metalness: 0.4 }));
    this.leiste.position.set(x, E.unten, z);
    this.tor.rotation.y = this.leiste.rotation.y = E.rot;
    const licht = (farbe, oben) => {
      const m = new THREE.Mesh(new THREE.CircleGeometry(0.1, 18), new THREE.MeshBasicMaterial({ color: farbe }));
      m.position.set(E.x + E.nx * 0.352 + E.rx * E.amp.l, E.amp.y + oben, E.z + E.nz * 0.352 + E.rz * E.amp.l);
      m.rotation.y = E.rot;
      this.scene.add(m);
      return m;
    };
    this.rot = licht(0x3a0c0c, 0.16);
    this.gruen = licht(0x0a2c18, -0.16);
    this.scene.add(this.tor, this.leiste);
  }

  bewegeTor(dt) {
    const d = this.ziel > this.offen ? 1 : this.ziel < this.offen ? -1 : 0;
    if (d && d !== this.dir && !this.active) this.onSound?.(d > 0 ? 'gateUp' : 'gateDown');
    this.dir = d;
    if (d) this.offen = THREE.MathUtils.clamp(this.offen + (d * dt) / TOR_ZEIT, 0, 1);
    const k = weich(this.offen);
    if (k !== this.k) {
      this.k = k;
      const rest = Math.max(0.02, 1 - k);
      this.tor.scale.y = rest;
      this.bild.repeat.y = rest;
      this.leiste.position.y = this.E.unten + this.E.torH * k;
      this.tor.visible = k < 0.995;
    }
    const solid = this.ziel < 1 && k < 0.8; // fährt es für einen auf, stößt man nicht mehr an
    if (solid !== this.solid) { this.solid = solid; this.E.col.solid = solid; this.E.col.cam = solid; }
    const an = this.ziel > 0;
    if (an !== this.ampel) {
      this.ampel = an;
      this.gruen.material.color.setHex(an ? 0x4dffa0 : 0x0a2c18);
      this.rot.material.color.setHex(an ? 0x3a0c0c : 0xff4a3a);
    }
  }

  /** Auto in der Nähe der Einfahrt: Tor, Hinweis, Schwarzblende */
  draussen(dt) {
    const E = this.E;
    const C = this.carCtl;
    const c = C.driving && !C.auto ? C.car : null;
    this.ziel = 0;
    if (c && Math.abs(c.x - E.x) + Math.abs(c.z - E.z) < 40 && Math.abs((c.y || 0) - E.y) < 4 && !this.survival.dead) {
      const dx = c.x - E.x;
      const dz = c.z - E.z;
      const a = dx * E.nx + dz * E.nz;
      const l = Math.abs(dx * E.rx + dz * E.rz);
      const kopf = -(Math.sin(c.heading) * E.nx + Math.cos(c.heading) * E.nz); // 1 = Nase zur Garage
      const hin = kopf > 0.35 || (kopf < -0.5 && c.speed < -0.5);
      if ((a < NAH && a > 0 && l < E.w / 2 + 5 && hin) || (a <= 0 && a > -E.tief && l < E.w / 2)) {
        const v = c.personal ? this.garage.ownerOf(c) : null;
        const brennt = c.dmg && (c.dmg.dead || c.dmg.fire > 0);
        if (v && !brennt) {
          this.ziel = 1;
          if (a < SCHWARZ && !this.fader.active) this.hinein(c, v);
        } else if (!this.gemeldet && a < 8 && l < E.w / 2 + 1.5) {
          this.gemeldet = true;
          this.survival.flash(brennt ? 'Tiefgarage: brennende Autos dürfen nicht hinein' : 'Tiefgarage: nur für eigene Fahrzeuge', 2.6);
        }
      } else if (a > NAH || l > 9) this.gemeldet = false;
    }
  }

  // ---------- Raum ----------

  bauen() {
    if (this.H) return;
    const K = this.kit;
    const n = { c: this.apartment.colliders.length, z: K.zones.length, i: K.interactions.length };
    const F = K.frame(ORT.x, ORT.z, 0, TIEF.y, 'tiefgarage', 60);
    const atlas = K.panel(1024, 512, tafelbild);
    K.panels.splice(K.panels.indexOf(atlas), 1); // (Helligkeit regelt nicht die Wohnung)
    atlas.emissiveIntensity = 0.25;
    const ex = { panel: atlas, glow: new THREE.MeshBasicMaterial({ map: atlas.map }) };
    TIEF.bau(F, K, ex);
    // Hindernisse, Zonen und Aktionspunkte gehören hierher, nicht zur Wohnung (gleicher Bausatz)
    this.fest = this.world.addStatic(this.apartment.colliders.splice(n.c));
    this.world.interiors.zones.push(...K.zones.splice(n.z));
    const punkte = K.interactions.splice(n.i);
    this.brett = punkte.find((p) => p.id === 'tief:tafel');
    this.brettR = this.brett.r;
    this.world.interiors.interactions.push(...punkte);
    const { x0, x1, z0, z1, h } = TIEF.size;
    const hull = [F.worldBox(x0 - 0.5, z0 - 0.5, x1 + 0.5, z1 + 0.5, -2, h + 0.6)];
    const flach = new Set([K.M.glass, K.M.glow, ex.panel, ex.glow]);
    const room = this.world.rooms.add({
      name: 'tiefgarage', ort: 'Tiefgarage', show: 60, seeThrough: true, detached: true, hall: true, off: true, openings: [], boxes: hull, seals: hull, shell: [],
      vehicles: (o) => !!o.userData.vehicle,
      inner: F.items.map((it) => ({ mat: it.mat, geo: it.geo, shadow: !it.flat && !flach.has(it.mat) && it.lb.max.y < 2.3 && it.lb.max.y > 0.05 })),
    });
    F.items = [];
    this.H = { D: TIEF, F, rot: 0, room };
    this.mirror(this.H);
  }

  /** Hinter der Schwarzblende: Raum an, Autos hinstellen. */
  oeffnen() {
    this.bauen();
    const R = this.world.rooms;
    this.cur = this.H;
    this.fest(true);
    this.H.room.off = false;
    this.fuellen();
    R.prepare(this.H.room);
    R.update(0, _v.set(ORT.x, TIEF.y + 1.5, ORT.z), true);
    this.carCtl.halt = (dt, gas) => this.sitzt(dt, gas);
    this.light();
    this.lampen();
  }

  schliessen() {
    const H = this.cur;
    if (!H) return;
    for (const v of this.garage.vehicles) if (this.steht(v) && !this.garage.busyWith(this.garage.carOf(v))) this.garage.wegstellen(v);
    this.cur = null;
    this.tafel.zu();
    this.fest(false);
    this.carCtl.halt = null;
    H.room.off = true;
    for (const m of H.room.innerMeshes) m.visible = false;
    H.room.want = false;
    H.room.shown = false;
    this.scene.environment = this.dayNight.envTarget.texture;
    const sc = this.sun.shadow.camera;
    if (this.range) { sc.left = sc.bottom = -this.range; sc.right = sc.top = this.range; sc.updateProjectionMatrix(); this.range = 0; }
    this.world.instPools.force = true;
  }

  // ---------- Stellplätze ----------

  /** Steht das Auto gerade sichtbar in der Garage? */
  steht(v) {
    const c = this.garage.carOf(v);
    return !!c && c.pvId === v.id && c.parked && v.status !== 'out' && c.indoor === true;
  }

  /** Belegung ordnen: verkaufte raus, freie Plätze auffüllen; neu = Auto, das auf jeden Fall einen Platz braucht. */
  ordnen(neu = null) {
    const G = this.garage;
    const alt = Array.isArray(G.data.stell) ? G.data.stell : [];
    const st = PLAETZE.map((_, i) => (G.byId(alt[i]) ? alt[i] : null)).map((id, i, a) => (id && a.indexOf(id) === i ? id : null));
    // von selbst aufgefüllt wird nur, wer nicht an der Tafel weggeschickt wurde – außer es ist ohnehin für alle Platz
    const viele = G.vehicles.length > PLAETZE.length;
    const weg = new Set(viele && Array.isArray(G.data.stellWeg) ? G.data.stellWeg.filter((id) => G.byId(id)) : []);
    if (neu) weg.delete(neu.id);
    for (const v of [...(neu ? [neu] : []), ...G.vehicles]) {
      if (st.includes(v.id) || weg.has(v.id)) continue;
      let i = st.indexOf(null);
      if (i < 0 && v === neu) { // alles belegt: ein Platz, dessen Auto gerade nicht da ist, sonst der hinterste
        i = st.findIndex((id) => G.byId(id).status !== 'garage');
        if (i < 0) i = PLAETZE.length - 1;
        weg.add(st[i]);
      }
      if (i >= 0) st[i] = v.id;
    }
    G.data.stell = st;
    G.data.stellWeg = [...weg];
    return st;
  }

  /** Alle Autos, die in der Garage sind, auf ihre Plätze stellen. */
  fuellen(neu = null) {
    const G = this.garage;
    const st = this.ordnen(neu);
    for (const v of G.vehicles) if (!st.includes(v.id) && this.steht(v) && !G.busyWith(G.carOf(v))) G.wegstellen(v);
    st.forEach((id, i) => {
      const v = id && G.byId(id);
      if (!v || v.status !== 'garage') return;
      const c = G.carOf(v);
      const p = this.platz(i, c);
      if (this.steht(v)) { if (Math.hypot(c.x - p.x, c.z - p.z) < 0.5 || G.busyWith(c)) return; G.wegstellen(v); }
      G.hinstellen(v, p);
      c.indoor = true;
    });
    this.brett.r = G.vehicles.length > PLAETZE.length ? this.brettR : -1; // Tafel nur, wenn es etwas zu wählen gibt
  }

  platz(i, c) {
    const p = platzLage(i, this.traffic.types[c.type].length);
    return { x: ORT.x + p.x, z: ORT.z + p.z, heading: p.heading, y: TIEF.y };
  }

  /** Tafel am Aufzug: antippen = hierher stellen oder wegbringen */
  einteilen() {
    const G = this.garage;
    this.ordnen();
    G.data.stellWeg = G.vehicles.filter((v) => !G.data.stell.includes(v.id)).map((v) => v.id); // ab jetzt rückt niemand mehr von selbst nach
    const zusatz = (v) => {
      const i = G.data.stell.indexOf(v.id);
      if (i < 0) return 'im Außenlager';
      return `Platz ${i + 1}${v.status === 'out' ? ' · unterwegs' : v.status === 'garage' ? '' : ' · bei der Versicherung'}`;
    };
    this.tafel.auf(this.player.position, 'Stellplätze (höchstens 6)', () => G.vehicles.map((v) => ({ name: v.name, zusatz: zusatz(v), an: G.data.stell.includes(v.id) })), (i) => {
      const v = G.vehicles[i];
      const k = G.data.stell.indexOf(v.id);
      if (k >= 0) { G.data.stell[k] = null; (G.data.stellWeg ||= []).push(v.id); } else {
        const f = G.data.stell.indexOf(null);
        if (f < 0) { this.survival.flash('Alle sechs Plätze sind belegt – wähle erst ein Auto ab', 2.4); return true; }
        G.data.stell[f] = v.id;
        G.data.stellWeg = (G.data.stellWeg || []).filter((id) => id !== v.id);
      }
      this.onSound?.('click');
      this.fuellen();
      G.save();
      return true;
    });
  }

  // ---------- hinein und hinaus ----------

  /** Eigenes Auto ist auf der Rampe: schwarz, in der Garage zu Fuß weiter. */
  hinein(c, v) {
    const C = this.carCtl;
    // bis es dunkel ist, rollt es ruhig weiter (nicht ins Tor)
    C.auto = (dt) => { c.speed += (THREE.MathUtils.clamp(c.speed, -3, 3) - c.speed) * Math.min(1, dt * 9); this.traffic.physics(c, dt, 0, 0, false, false); };
    this.fader.run(() => {
      C.auto = null;
      if (C.car !== c || this.survival.dead) return;
      C.forceExit(true);
      this.garage.stash(v);
      this.oeffnen();
      this.fuellen(v);
      this.garage.save();
      this.garage.changed();
      this.ziel = this.offen = 0;
      const i = this.garage.data.stell.indexOf(v.id);
      const p = PLAETZE[i];
      this.hinstellen(p.s * 2.3, p.z + 0.2, -p.s * 0.35);
      this.traffic.updateLod(this.camera.position);
    }, { hold: 0.3 });
  }

  /** Spieler zu Fuß in den Raum (lokale Koordinaten) */
  hinstellen(x, z, heading) {
    this.player.position.set(ORT.x + x, TIEF.y, ORT.z + z);
    this.apartment.face(heading);
  }

  /** Man sitzt in einem Auto auf dem Stellplatz: es steht, bis man Gas gibt. */
  sitzt(dt, gas) {
    const c = this.carCtl.car;
    if (!this.active || !c.indoor) return false;
    if (this.sitz !== c) { // gerade eingestiegen: Kamera in der Fahrgasse, schräg vor dem Auto (hinter ihm ist die Wand)
      this.sitz = c;
      this.blick = c.heading + (c.x < ORT.x ? -0.3 : 0.3);
    }
    if (this.blick !== null) {
      const T = this.tpCam;
      if (T.idle < 0.3) this.blick = null; else { // (sobald man selbst schaut, bleibt sie, wo man will)
        const d = Math.atan2(Math.sin(this.blick - T.yaw), Math.cos(this.blick - T.yaw));
        T.yaw += d * (1 - Math.exp(-dt * 5));
        T.pitch += (0.05 - T.pitch) * (1 - Math.exp(-dt * 5));
        if (Math.abs(d) < 0.01) this.blick = null;
      }
    }
    c.speed = c.slip = c.yawRate = c.vy = c.steer = 0;
    if (gas > 0.2 && !this.fader.active && !(c.dmg && c.dmg.dead)) this.hinaus(c);
    return true;
  }

  hinaus(c) {
    const G = this.garage;
    const v = G.vehicleOfCar(c);
    if (!v) return;
    this.fader.run(() => {
      if (this.carCtl.car !== c || !this.active) return;
      const E = this.E;
      G.freeSlotFor(v);
      this.schliessen();
      const a = this.traffic.types[c.type].length / 2 + 0.35;
      const x = E.x + E.nx * a;
      const z = E.z + E.nz * a;
      const y = this.world.groundHeightAt(x, z, E.y + 1);
      const wegda = [];
      G.fits(c.type, x, z, E.rot, { self: c, restore: true, ignorePlayer: true, yHint: E.y + 3, conflicts: wegda });
      for (const o of wegda) if (!o.player) this.traffic.removeCar(o);
      Object.assign(c, { x, y, z, heading: E.rot, pitch: 0, groll: 0, steer: 0, speed: 0, slip: 0, vy: 0, yawRate: 0, air: false, indoor: false, onRoof: false });
      this.traffic.vertical(c, 0.016);
      v.status = 'out';
      v.pos = { x, y, z, heading: E.rot };
      const P = this.player;
      P.position.set(x, c.y, z);
      P.heading = E.rot;
      this.offen = 1; // geht hinter einem zu
      this.ziel = 0;
      const T = this.tpCam;
      T.yaw = E.rot + Math.PI;
      T.pitch = 0.08; // flach, sonst schiebt der Sturz über der Einfahrt sie nach vorn
      T.initialized = false;
      T.currentDist = T.distance;
      T.indoor = 0;
      T.update(0.016, P.position);
      this.world.update(0, this.camera.position);
      this.world.rooms.update(0, this.camera.position, true);
      this.traffic.updateLod(this.camera.position);
      G.save();
      G.changed();
    }, { hold: 0.25 });
  }

  // ---------- Aufzug ----------

  /** von: 'strasse' | 'wohnung' | 'garage' */
  aufzug(von) {
    const A = this.apartment;
    const ziele = {
      wohnung: { name: 'Wohnung', zusatz: 'ganz nach oben', tu: () => A.enter(() => this.schliessen()) },
      strasse: { name: 'Straße', zusatz: 'Haupteingang', tu: () => (von === 'garage' ? A.hinaus(() => this.schliessen()) : A.exit()) },
      garage: { name: 'Tiefgarage', zusatz: 'zu deinen Autos', tu: () => this.betreten() },
    };
    const liste = ['wohnung', 'strasse', 'garage'].filter((k) => k !== von).map((k) => ziele[k]);
    this.onSound?.('click');
    this.tafel.auf(this.player.position, 'Aufzug', liste, (i) => { liste[i].tu(); return false; });
  }

  /** Mit dem Aufzug in die Garage */
  betreten() {
    this.fader.run(() => {
      if (this.apartment.inside) this.apartment.leave();
      this.oeffnen();
      this.hinstellen(0, 6.9, Math.PI);
      this.traffic.updateLod(this.camera.position);
      this.onSound?.('ding');
    }, { hold: 0.3 });
  }

  // ---------- pro Bild ----------

  update(dt) {
    const E = this.E;
    const p = this.player.position;
    if (this.sitz && this.carCtl.car !== this.sitz) this.sitz = null;
    this.tafel.update(p);
    if (this.tafel.offen && this.carCtl.state !== 'foot') this.tafel.zu();
    if (this.active) {
      // gestorben oder anderswo hingesetzt: Garage zu
      if (Math.abs(p.y - TIEF.y) > 12 && !this.fader.active) this.schliessen();
      return;
    }
    if (Math.abs(p.x - E.x) + Math.abs(p.z - E.z) < WEIT || this.offen > 0) { this.draussen(dt); this.bewegeTor(dt); }
  }

  lampen() {
    TIEF.lamps.forEach(([, , , , s, c], i) => this.lamps.col.value[i].set(c[0] * s, c[1] * s, c[2] * s));
    for (let i = TIEF.lamps.length; i < this.lamps.col.value.length; i++) this.lamps.col.value[i].set(0, 0, 0);
  }

  get roomLight() { return this.cur ? TIEF.light.room : 0; }
}

// Licht, Spiegelungen, Sichtkegel und Lampen rechnet die Garage genauso wie die Werkstatt-Hallen
for (const n of ['mirror', 'light', 'frustum', 'beforeDraw']) Tiefgarage.prototype[n] = Halls.prototype[n];
