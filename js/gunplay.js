// Schießen: Waffe in der Hand, Zielen (Schulterkamera, Zielfernrohr), Feuern, Nachladen,
// Waffenrad, Munitionsanzeige, Fadenkreuz und Effekte (Mündungsfeuer, Hülsen, Leuchtspur).
//
// Geschossen wird nur zu Fuß – nicht im Auto, auf dem Schneemobil, im Lift oder im Flugzeug.
// Die Kugel fliegt vom Schützen zu dem Punkt, auf den das Fadenkreuz zeigt (Treffer: combat.js).
// Zielhilfe (Einstellung): „Automatisch“ rastet beim Zielen auf die nächste Person ein (Wischen
// verschiebt fein), „Manuell“ = freies Fadenkreuz.

import * as THREE from 'three';
import { viewW, viewH } from './viewport.js';
import { gunModel, buildGunMesh, weaponIcon, FIST_ICON } from './gunmodels.js';

const L1 = 0.3;           // Oberarm (Schulter → Ellbogen)
const L2 = 0.31;          // Unterarm (Ellbogen → Handmitte)
const LOCK_CONE = 0.45;   // Auto-Zielen: so weit (rad) neben der Bildmitte wird ein Ziel erfasst
const RELOCK_CONE = 0.2;  // nach einem Treffer: nächstes Ziel nur nahe der Bildmitte
const LOCK_BREAK = 0.15;  // so weit vom Ziel weggewischt: loslassen
const HIP_CONE = 0.62;    // aus der Hüfte (automatisch): Ziel im Umkreis der Blickrichtung
const PITCH_MIN = -0.35;  // wie in camera.js
const ENGAGED = 0.9;      // so lange nach dem letzten Schuss bleibt die Waffe im Anschlag (s)

// Haltung (in Hüft-Koordinaten der Figur: +z vorne, −x rechts). at = Griff (rechte Hand),
// rot = [nach unten, nach links, Rolle], pivot = Drehpunkt beim Hoch-/Runterzielen,
// twist = Oberkörper (− = linke Schulter vor), left = linke Hand an der Waffe.
const POSES = {
  pistol: {
    low: { at: [-0.27, 0.36, 0.16], rot: [1.0, 0.12, 0], twist: 0, left: 0 },
    aim: { at: [-0.08, 0.69, 0.42], pivot: [0, 0.66, 0], rot: [0, 0, 0], twist: -0.15, left: 1 },
  },
  long: {
    low: { at: [-0.14, 0.47, 0.2], rot: [0.6, 0.5, 0.15], twist: -0.12, left: 1 },
    aim: { at: [-0.18, 0.7, 0.3], pivot: [-0.18, 0.76, -0.02], rot: [0, 0, 0], twist: -0.55, left: 1 },
  },
};
for (const hold of Object.values(POSES)) {
  for (const p of Object.values(hold)) {
    p.atV = new THREE.Vector3(...p.at);
    p.pivotV = p.pivot ? new THREE.Vector3(...p.pivot) : null;
    p.q = new THREE.Quaternion().setFromEuler(new THREE.Euler(p.rot[0], p.rot[1], p.rot[2], 'YXZ'));
  }
}
const POLE_R = new THREE.Vector3(-0.6, -1, -0.35).normalize(); // Ellbogen nach außen unten
const POLE_L = new THREE.Vector3(0.7, -1, -0.25).normalize();
const AX_X = new THREE.Vector3(1, 0, 0);
// Lage der Hände an der Waffe (für die realistische Figur): a = Achse durch die Faust (kleiner Finger →
// Zeigefinger), f = Richtung vom Handgelenk zu den Knöcheln
export const handQ = (a, f) => {
  const A = new THREE.Vector3(...a).normalize();
  const F = new THREE.Vector3(...f);
  F.addScaledVector(A, -F.dot(A)).normalize();
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(A, F, new THREE.Vector3().crossVectors(A, F)));
};
const HAND = {
  right: handQ([0.1, 1, 0.22], [0.25, 0, 1]),       // am Pistolengriff
  leftPistol: handQ([-0.15, 1, 0.3], [-0.45, 0, 1]), // stützt die rechte Hand
  leftLong: handQ([0.35, 0, 1], [-1, 0.45, 0.3]),    // unter dem Vorderschaft, Handfläche nach oben
};

// Hilfsobjekte (keine Speicherbelegung pro Bild)
const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _d = new THREE.Vector3();
const _n = new THREE.Vector3();
const _p = new THREE.Vector3();
const _E = new THREE.Vector3();
const _X = new THREE.Vector3();
const _Y = new THREE.Vector3();
const _Z = new THREE.Vector3();
const _o = new THREE.Vector3();
const _s = new THREE.Vector3();
const _u = new THREE.Vector3();
const _w = new THREE.Vector3();
const _muz = new THREE.Vector3();
const _ej = new THREE.Vector3();
const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _q2 = new THREE.Quaternion();
const _q3 = new THREE.Quaternion();
const _qi = new THREE.Quaternion();
const _posL = new THREE.Vector3();
const _posA = new THREE.Vector3();
const _qL = new THREE.Quaternion();
const _qA = new THREE.Quaternion();
const _e = new THREE.Euler();
const UP = new THREE.Vector3(0, 1, 0);

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const damp = (cur, target, rate, dt) => cur + (target - cur) * (1 - Math.exp(-rate * dt));
const lerp = (a, b, t) => a + (b - a) * t;

/** Brustmitte eines Passanten (für Zielhilfe und Sichtprüfung). */
function chest(npc, out) {
  const o = npc.obj.position;
  return out.set(o.x, o.y + 1.25 * npc.obj.scale.y, o.z);
}

/**
 * Zwei-Gelenk-IK für einen Arm im Raum des Oberkörpers: Hand (Mitte) nach target, Ellbogen in
 * Richtung pole. w = Anteil (0 = Animation bleibt, 1 = ganz die Haltung).
 */
function solveArm(arm, target, pole, w) {
  // Griffpunkt merken: die realistische Figur (figrig.js) hat andere Armlängen und greift selbst danach
  const G = arm.grip || (arm.grip = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pole, w: 0 });
  G.p.copy(target);
  G.pole = pole;
  G.faust = null;
  G.w = w;
  if (w <= 0.001) return;
  const S = arm.shoulder.position;
  _d.subVectors(target, S);
  const d = THREE.MathUtils.clamp(_d.length(), 0.12, L1 + L2 - 0.002);
  _n.copy(_d).normalize();
  _p.copy(pole).addScaledVector(_n, -pole.dot(_n)).normalize();
  const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  _E.copy(S).addScaledVector(_n, a).addScaledVector(_p, h);
  // Schulter: lokales −y zeigt zum Ellbogen, der Unterarm knickt Richtung lokales +z ab
  _Y.subVectors(S, _E).normalize();
  _w.copy(S).addScaledVector(_n, d).sub(_E).normalize(); // Unterarm-Richtung
  _Z.copy(_w).addScaledVector(_Y, -_w.dot(_Y));          // senkrecht zum Oberarm (Y = −Oberarm)
  if (_Z.lengthSq() < 1e-6) _Z.copy(_p).negate();
  _Z.normalize();
  _X.crossVectors(_Y, _Z);
  _m.makeBasis(_X, _Y, _Z);
  _q3.setFromRotationMatrix(_m);
  arm.shoulder.quaternion.slerp(_q3, w);
  const cosE = THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - d * d) / (2 * L1 * L2), -1, 1);
  const bend = -(Math.PI - Math.acos(cosE));
  const el = arm.elbow.rotation;
  el.set(lerp(el.x, bend, w), el.y * (1 - w), el.z * (1 - w));
}

export class Guns {
  constructor({ scene, camera, player, tpCam, controls, carCtl, survival, arsenal, combat, npcs, fx }) {
    this.scene = scene;
    this.camera = camera;
    this.player = player;
    this.tpCam = tpCam;
    this.controls = controls;
    this.carCtl = carCtl;
    this.survival = survival;
    this.arsenal = arsenal;
    this.combat = combat;
    this.npcs = npcs;
    this.fx = fx;
    this.playerTarget = null; // Trefferziel des Spielers (wird in main.js gesetzt)
    this.assist = 'auto';     // Zielhilfe: 'auto' | 'manual'
    this.isPaused = () => false;

    this.weapon = null;       // gewählte Waffe (Daten)
    this.wid = undefined;
    this.model = null;
    this.meshes = {};
    // Halter am Oberkörper (Knochen „upper“); darin hängt die gewählte Waffe
    this.holder = new THREE.Group();
    this.holder.name = 'gun-holder';
    player.rig.upper.add(this.holder);

    this.weight = 0;          // 0 = Arme frei, 1 = Waffe in der Hand
    this.poseAim = 0;         // 0 = tief gehalten, 1 = im Anschlag
    this.camAim = 0;          // Schulterkamera (0..1)
    this.aiming = false;      // Zielen (Taste) an
    this.scoped = false;      // Zielfernrohr
    this.zoomIdx = 0;
    this.aimPitch = 0;
    this.aimPoint = new THREE.Vector3();
    this.aimValid = false;
    this.aimTarget = null;
    this.lock = null;         // { npc, oy, op } – eingerastetes Ziel (Zielhilfe)
    this.relockT = 0;
    this.hipTarget = null;
    this.hipT = 0;
    this.cool = 0;            // bis zum nächsten Schuss (s)
    this.drawT = 0;           // Waffe ziehen
    this.reloadT = 0;
    this.reloadDur = 1;
    this.autoReloadT = 0;
    this.kick = 0;
    this.bloom = 0;           // Streuung wächst bei Dauerfeuer
    this.sinceShot = 99;
    this.panicT = 0;
    this.heatT = 0;
    this.hitT = 0;
    this.dryShown = false;
    this.posed = false;
    this.save = { ux: 0, uy: 0, hx: 0, hy: 0, sL: new THREE.Euler(), sR: new THREE.Euler(), eL: 0, eR: 0 };
    this.wheelOpen = false;
    this.skiWheel = null;      // main.js: { list() → gekaufte Ski (nur im Skigebiet), pick(model), icon(model) }
    this.firePtr = null;
    this.fireLast = { x: 0, y: 0 };
    this.bodyCls = {};
    this.hudKey = '';

    this.bindUi();
    arsenal.listeners.add(() => { this.hudKey = ''; });
  }

  // ---------------------------------------------------------------- Bedienung

  bindUi() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      fire: $('btn-fire'), aim: $('btn-aim'), reload: $('btn-reload'), zoom: $('btn-zoom'),
      hud: $('hud-weapon'), cross: $('crosshair'), lock: $('lockmark'), hit: $('hitmark'),
      scope: $('scope'), wheel: $('wheel'),
    };
    const E = this.el;
    E.hudIcon = E.hud.querySelector('.hw-icon');
    E.hudMag = E.hud.querySelector('.hw-mag');
    E.hudRes = E.hud.querySelector('.hw-res');
    E.hudName = E.hud.querySelector('.hw-name');
    E.hudBar = E.hud.querySelector('.hw-bar i');
    E.ring = E.wheel.querySelector('.wheel-ring');
    E.center = E.wheel.querySelector('.wheel-center');

    const press = (btn, fn) => {
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('pressed');
        fn();
      });
      const up = () => btn.classList.remove('pressed');
      for (const ev of ['pointerup', 'pointercancel', 'pointerleave']) btn.addEventListener(ev, up);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    press(E.aim, () => this.toggleAim());
    press(E.reload, () => this.reload());
    press(E.zoom, () => this.cycleZoom());
    press(E.hud, () => (this.wheelOpen ? this.closeWheel() : this.openWheel()));

    // Feuertaste: halten = feuern; den Finger darauf verschieben = fein zielen
    const fire = E.fire;
    fire.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (this.firePtr !== null) return;
      this.firePtr = e.pointerId;
      this.fireLast.x = e.clientX;
      this.fireLast.y = e.clientY;
      try { fire.setPointerCapture(e.pointerId); } catch { /* Finger schon weg */ }
      fire.classList.add('pressed');
    });
    fire.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.firePtr) return;
      this.controls.look.x += (e.clientX - this.fireLast.x) * 0.7;
      this.controls.look.y += (e.clientY - this.fireLast.y) * 0.7;
      this.fireLast.x = e.clientX;
      this.fireLast.y = e.clientY;
    });
    const release = () => {
      this.firePtr = null;
      fire.classList.remove('pressed');
    };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) fire.addEventListener(ev, (e) => { if (e.pointerId === this.firePtr) release(); });
    fire.addEventListener('contextmenu', (e) => e.preventDefault());
    // verschluckte Finger / Menü / App im Hintergrund: nichts darf weiterfeuern
    this.controls.ptrReleases.push((id) => { if (id === this.firePtr) release(); });
    this.controls.holdResets.push(release);

    // Waffenrad: Tippen daneben schließt
    E.wheel.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (e.target === E.wheel || e.target === E.ring) this.closeWheel();
    });

    // Tastatur (PC): X feuern (halten), Q zielen, R nachladen, Z Zoom, Tab Waffenrad, 1–6 Waffe
    window.addEventListener('keydown', (e) => {
      if (e.repeat || this.isPaused() || !this.hudOn) return;
      if (e.code === 'Tab') {
        e.preventDefault();
        if (this.wheelOpen) this.closeWheel(); else this.openWheel();
      } else if (e.code === 'KeyQ') this.toggleAim();
      else if (e.code === 'KeyR') this.reload();
      else if (e.code === 'KeyZ') this.cycleZoom();
      else if (/^Digit[1-6]$/.test(e.code)) {
        const list = [null, ...this.arsenal.list];
        const i = +e.code.slice(5) - 1;
        if (i < list.length) this.arsenal.select(list[i] ? list[i].id : null);
      }
    });
  }

  /** Auf dem Boden, am Leben, Waffe gewählt? */
  get armed() {
    return !!this.weapon && this.carCtl.state === 'foot' && !this.survival.dead && !this.survival.ragdolled && !this.carCtl.player.swimming && !this.carCtl.player.ladder && !this.carCtl.player.hoch;
  }

  /** Waffen-Anzeige sichtbar (mindestens eine Waffe gekauft, zu Fuß). */
  get hudOn() {
    return (this.arsenal.list.length > 0 || this.skiItems().length > 0) && this.carCtl.state === 'foot' && !this.survival.dead;
  }

  /** Ski im Waffenrad (im Skigebiet, gekauft). */
  skiItems() {
    return this.skiWheel ? this.skiWheel.list() : [];
  }

  toggleAim() {
    if (!this.armed) return;
    this.setAim(!this.aiming);
  }

  setAim(on) {
    if (on === this.aiming) return;
    this.aiming = on;
    this.lock = null;
    this.relockT = 0;
    this.justAimed = on;
    if (on) {
      this.zoomIdx = 0;
      this.controls.sprintToggle = false;
      this.controls.sprintBtn.classList.remove('on');
    }
  }

  reload() {
    const w = this.weapon;
    if (!w || !this.armed || this.reloadT > 0) return;
    if (!this.arsenal.canReload(w.id)) {
      const s = this.arsenal.state(w.id);
      if (s && s.reserve <= 0 && s.mag < w.mag) this.survival.flash('Keine Reservemunition – im Waffenladen nachkaufen');
      return;
    }
    this.reloadT = w.reload;
    this.reloadDur = w.reload;
    this.bloom = 0;
  }

  cycleZoom() {
    const w = this.weapon;
    if (!w?.scope || !this.scoped) return;
    this.zoomIdx = (this.zoomIdx + 1) % 3;
  }

  /** Sichtfeld der Kamera (Zielen zoomt etwas heran, das Zielfernrohr stark). */
  fov(base) {
    if (this.scoped) {
      const [a, b] = this.weapon.scope;
      return [a, (a + b) / 2, b][this.zoomIdx];
    }
    return base * (1 - 0.2 * this.camAim);
  }

  /** Wisch-Empfindlichkeit (beim Zielen feiner, im Zielfernrohr je nach Zoom). */
  get lookMul() {
    if (this.scoped) return this.fov(62) / 62 * 1.15;
    return 1 - 0.38 * this.camAim;
  }

  /** Zeitlupe, solange das Waffenrad offen ist. */
  get timeScale() {
    return this.wheelOpen ? 0.2 : 1;
  }

  // ---------------------------------------------------------------- Waffenrad

  openWheel() {
    if (this.wheelOpen || !this.hudOn || this.isPaused()) return;
    this.wheelOpen = true;
    this.controls.reset();
    const E = this.el;
    const skis = this.skiItems();
    const items = [null, ...this.arsenal.list, ...skis.map((m) => ({ ski: m }))];
    E.ring.textContent = '';
    const R = Math.min(150, Math.min(window.innerWidth, window.innerHeight) * 0.34);
    const cur = this.arsenal.current;
    items.forEach((w, i) => {
      const a = -Math.PI / 2 + (i * Math.PI * 2) / items.length;
      const b = document.createElement('button');
      b.type = 'button';
      if (w && w.ski) {
        // Ski: wählen = anschnallen (main.js prüft Schnee und Lage)
        const m = w.ski;
        b.className = 'wheel-item ski';
        b.style.transform = `translate(${Math.round(Math.cos(a) * R)}px, ${Math.round(Math.sin(a) * R)}px)`;
        b.innerHTML = `${this.skiWheel.icon(m)}<b>${m.name}</b><small>Ski anschnallen</small>`;
        b.addEventListener('pointerdown', (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.closeWheel();
          this.skiWheel.pick(m);
        });
        E.ring.appendChild(b);
        return;
      }
      b.className = `wheel-item${(w ? w.id : null) === (cur ? cur.id : null) ? ' sel' : ''}`;
      b.style.transform = `translate(${Math.round(Math.cos(a) * R)}px, ${Math.round(Math.sin(a) * R)}px)`;
      const s = w && this.arsenal.state(w.id);
      b.innerHTML = `${w ? weaponIcon(w.id) : FIST_ICON}<b>${w ? w.name : 'Unbewaffnet'}</b><small>${w ? `${s.mag} / ${s.reserve}` : 'Fäuste'}</small>`;
      b.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.arsenal.select(w ? w.id : null);
        this.closeWheel();
      });
      E.ring.appendChild(b);
    });
    E.center.innerHTML = `<b>${cur ? cur.name : 'Unbewaffnet'}</b><small>${cur ? cur.kind : 'Waffe wählen'}</small>`;
    E.wheel.classList.remove('hidden');
  }

  closeWheel() {
    if (!this.wheelOpen) return;
    this.wheelOpen = false;
    this.el.wheel.classList.add('hidden');
  }

  // ---------------------------------------------------------------- Waffe wechseln

  equip(w) {
    this.wid = w ? w.id : null;
    this.weapon = w;
    this.model = w ? gunModel(w.id) : null;
    for (const m of Object.values(this.meshes)) m.visible = false;
    this.reloadT = 0;
    this.autoReloadT = 0;
    this.bloom = 0;
    this.lock = null;
    if (!w) {
      this.setAim(false);
      return;
    }
    if (!this.meshes[w.id]) {
      const m = buildGunMesh(w.id);
      this.meshes[w.id] = m;
      this.holder.add(m);
    }
    this.meshes[w.id].visible = true;
    this.drawT = 0.3;
    this.cool = 0;
    this.weight = Math.min(this.weight, 0.35); // kurz neu anheben
    if (this.aiming && !w.scope) this.zoomIdx = 0;
  }

  // ---------------------------------------------------------------- pro Bild

  /** Vor player.update: Animation der Arme wiederherstellen, Sprint beim Zielen/Feuern aus. */
  pre(dt, input) {
    if (this.posed) this.restore();
    if (this.armed && (this.aiming || this.firePtr !== null || this.sinceShot < 0.5)) input.sprint = false;
  }

  update(dt, input) {
    const cur = this.arsenal.current;
    if ((cur ? cur.id : null) !== this.wid) this.equip(cur);
    const w = this.weapon;
    const armed = this.armed;
    const foot = this.carCtl.state === 'foot' && !this.survival.dead && !this.survival.ragdolled;
    if (!armed) {
      this.setAim(false);
      if (this.wheelOpen && !this.hudOn) this.closeWheel();
    }
    this.drawT = Math.max(0, this.drawT - dt);
    this.sinceShot += dt;
    this.kick = Math.max(0, this.kick - dt * 9);
    this.bloom = Math.max(0, this.bloom - dt * 2.2);
    this.panicT -= dt;
    this.heatT -= dt;
    this.hipT -= dt;

    const fireHeld = armed && !this.wheelOpen && (this.firePtr !== null || this.controls.keys.has('KeyX'));
    const engaged = armed && (this.aiming || fireHeld || this.sinceShot < ENGAGED);

    // Anteile (weich überblenden)
    this.weight = foot ? damp(this.weight, armed ? 1 : 0, armed ? 9 : 14, dt) : 0;
    this.camAim = damp(this.camAim, armed && this.aiming ? 1 : 0, 10, dt);
    this.poseAim = damp(this.poseAim, engaged ? 1 : 0, 13, dt);
    this.scoped = armed && this.aiming && !!w.scope && this.camAim > 0.9;
    const tp = this.tpCam;
    tp.aim = this.camAim;
    tp.side = damp(tp.side, armed ? 0.45 + 0.4 * this.camAim : 0, 7, dt);
    tp.pitchMin = tp.frei ? -1.2 : armed && this.aiming ? -1.05 : PITCH_MIN;

    // Zielfernrohr: Kamera ins Auge der Figur
    if (this.scoped) this.scopeCamera();

    // Ziel unter dem Fadenkreuz / Zielhilfe
    this.aimValid = false;
    this.aimTarget = null;
    if (armed) {
      this.updateLock(dt, input);
      if (engaged) this.computeAim(w, fireHeld);
    } else {
      this.lock = null;
      this.hipTarget = null;
    }

    // Blickrichtung des Körpers: zum Ziel drehen, beim Zielen langsamer gehen
    const P = this.player;
    if (armed && this.aimValid) {
      const dx = this.aimPoint.x - P.position.x;
      const dz = this.aimPoint.z - P.position.z;
      P.aimHeading = dx * dx + dz * dz > 1 ? Math.atan2(dx, dz) : wrap(tp.yaw + Math.PI);
    } else P.aimHeading = null;
    P.speedMul = armed ? (this.aiming ? (this.scoped ? 0.3 : 0.5) : fireHeld ? 0.8 : 1) : 1;

    // Nachladen
    if (this.reloadT > 0 && armed) {
      this.reloadT -= dt;
      if (this.reloadT <= 0) {
        this.reloadT = 0;
        this.arsenal.refill(w.id);
      }
    } else if (!armed) this.reloadT = 0;
    if (this.autoReloadT > 0) {
      this.autoReloadT -= dt;
      if (this.autoReloadT <= 0) this.reload();
    }

    // Haltung (Arme, Oberkörper, Waffe) – vor dem Schuss, damit die Mündung stimmt
    if (this.weight > 0.002 && w && foot) this.pose(dt, w);
    else {
      this.posed = false;
      this.holder.visible = false;
    }
    if (this.scoped) this.player.object.visible = false;

    // Feuern
    this.cool = Math.max(this.cool - dt, -1);
    if (fireHeld) this.trigger(w);
    else {
      this.dryShown = false;
      if (this.cool < 0) this.cool = 0;
    }

    this.syncHud(armed, dt);
  }

  /** Feuertaste gehalten: im Takt der Feuerrate schießen. */
  trigger(w) {
    const s = this.arsenal.state(w.id);
    if (!s) return;
    if (s.mag <= 0) {
      if (this.reloadT <= 0 && this.arsenal.canReload(w.id)) this.reload();
      else if (this.reloadT <= 0 && !this.dryShown) {
        this.dryShown = true;
        this.survival.flash('Keine Munition – im Waffenladen nachkaufen');
      }
      return;
    }
    if (this.reloadT > 0 || this.drawT > 0 || this.wheelOpen) return;
    // erst schießen, wenn die Figur ungefähr in Zielrichtung schaut
    if (this.aimValid && this.player.aimHeading !== null && Math.abs(wrap(this.player.aimHeading - this.player.heading)) > 0.55) return;
    let n = 0;
    while (this.cool <= 0 && s.mag > 0 && n < 3) {
      this.shoot(w);
      this.cool += 1 / w.rate;
      n++;
    }
    if (s.mag <= 0 && this.arsenal.canReload(w.id)) this.autoReloadT = 0.25;
  }

  /** Ein Schuss (bei Schrot mehrere Kugeln). */
  shoot(w) {
    if (!this.arsenal.consume(w.id)) return;
    const P = this.player.position;
    const M = this.model;
    const mesh = this.meshes[w.id];
    this.player.object.updateMatrixWorld(true);
    _muz.fromArray(M.muzzle).applyMatrix4(mesh.matrixWorld);
    // Startpunkt der Kugel: in der Figur (steckt nie in einer Wand), Richtung zum Zielpunkt
    _o.set(P.x, P.y + 1.5, P.z);
    if (this.aimValid) _d.subVectors(this.aimPoint, _o);
    else this.camera.getWorldDirection(_d);
    if (_d.lengthSq() < 1e-6) this.camera.getWorldDirection(_d);
    _d.normalize();
    const moving = Math.hypot(this.player.velocity.x, this.player.velocity.z) > 1.5;
    const spread = (this.poseAim > 0.6 && this.aiming ? w.spread : w.hipSpread) * (moving ? 1.4 : 1) * (1 + this.bloom);
    let hit = null;
    let killed = false;
    for (let i = 0; i < w.pellets; i++) {
      this.cone(_d, spread, _s);
      const R = this.combat.shoot({
        ax: _o.x, ay: _o.y, az: _o.z, dx: _s.x, dy: _s.y, dz: _s.z,
        range: w.range, dmg: w.dmg, force: w.force, weapon: w, source: this.playerTarget, sx: P.x, sz: P.z,
      });
      if (i < 3) this.fx.tracer?.(_muz.x, _muz.y, _muz.z, R.x, R.y, R.z, w.pellets > 1 ? 0.6 : 1);
      if (R.target && R.target.kind !== 'player') {
        hit = R.target;
        if (R.target.kind === 'npc' && R.target.npc.dead) killed = true;
      }
    }
    if (hit) {
      this.hitT = killed ? 0.3 : 0.14;
      this.el.hit.classList.toggle('kill', killed);
    }
    // Mündungsfeuer, Hülse (zur rechten Seite der Waffe hinaus)
    this.fx.muzzleFlash?.(_muz.x, _muz.y, _muz.z, _d.x, _d.y, _d.z, M.flash);
    _ej.fromArray(M.eject).applyMatrix4(mesh.matrixWorld);
    _u.set(-1, 0.9, -0.3).transformDirection(mesh.matrixWorld);
    const sp = 1.6 + Math.random() * 0.8;
    this.fx.casing?.(_ej.x, _ej.y, _ej.z, _u.x * sp + (Math.random() - 0.5) * 0.5, _u.y * sp + 0.6, _u.z * sp + (Math.random() - 0.5) * 0.5, !!M.shell);
    // Rückstoß: Kamera und Waffe nach oben
    const k = this.scoped ? 0.9 : this.aiming ? 0.7 : 0.45;
    this.tpCam.pitch -= w.recoil * k * (0.8 + Math.random() * 0.4);
    this.tpCam.yaw += (Math.random() - 0.5) * w.recoil * 0.5;
    this.kick = 1;
    this.bloom = Math.min(2.2, this.bloom + (w.auto ? 0.22 : 0.5));
    if (w.recoil > 0.05) this.fx.shake(0.12);
    this.sinceShot = 0;
    // Passanten in der Nähe fliehen; Straftat melden (nicht bei jedem Schuss)
    if (this.panicT <= 0) {
      this.panicT = 0.6;
      this.npcs.panic(P.x, P.z, 45, P.x, P.z);
    }
    if (this.heatT <= 0) {
      this.heatT = 2.5;
      this.combat.heat.report('shots', P.x, P.z);
      this.onShots?.();
    }
  }

  /** Zufällige Richtung im Kegel (Streuung) um d. */
  cone(d, spread, out) {
    _u.set(Math.abs(d.y) < 0.9 ? 0 : 1, Math.abs(d.y) < 0.9 ? 1 : 0, 0).cross(d).normalize();
    _w.crossVectors(d, _u);
    const r = spread * Math.sqrt(Math.random());
    const a = Math.random() * Math.PI * 2;
    return out.copy(d).addScaledVector(_u, Math.cos(a) * r).addScaledVector(_w, Math.sin(a) * r).normalize();
  }

  /** Zielpunkt: was unter dem Fadenkreuz liegt (oder das automatisch gewählte Ziel aus der Hüfte). */
  computeAim(w, fireHeld) {
    const P = this.player.position;
    // aus der Hüfte mit Zielhilfe: nächste Person vor dir
    if (this.assist === 'auto' && !this.aiming && fireHeld) {
      if (this.hipT <= 0 || (this.hipTarget && (this.hipTarget.dead || this.hipTarget.state === 'rag'))) {
        this.hipT = 0.3;
        this.hipTarget = this.findTarget(HIP_CONE, Math.min(w.range, 45));
      }
      if (this.hipTarget) {
        chest(this.hipTarget, this.aimPoint);
        this.aimValid = true;
        this.aimTarget = this.hipTarget.target;
        return;
      }
    } else if (!fireHeld) this.hipTarget = null;
    const cam = this.camera.position;
    this.camera.getWorldDirection(_d);
    _v.set(P.x - cam.x, P.y + 1.45 - cam.y, P.z - cam.z);
    const t0 = Math.max(0, _v.dot(_d));
    const ax = cam.x + _d.x * t0;
    const ay = cam.y + _d.y * t0;
    const az = cam.z + _d.z * t0;
    const R = this.combat.trace(ax, ay, az, ax + _d.x * w.range, ay + _d.y * w.range, az + _d.z * w.range, this.playerTarget);
    this.aimPoint.set(R.x, R.y, R.z);
    this.aimValid = true;
    this.aimTarget = R.target;
  }

  /** Zielhilfe beim Zielen: auf eine Person einrasten und ihr folgen; Wischen verschiebt fein. */
  updateLock(dt, input) {
    if (!(this.assist === 'auto' && this.aiming && !this.weapon.scope)) {
      this.lock = null;
      this.justAimed = false;
      return;
    }
    const range = Math.min(this.weapon.range, 70);
    const P = this.player.position;
    if (this.lock) {
      const n = this.lock.npc;
      const o = n.obj.position;
      if (n.dead || n.state === 'rag' || !this.npcs.npcs.includes(n) || Math.hypot(o.x - P.x, o.z - P.z) > range + 8) {
        this.lock = null;
        this.relockT = 0.35;
      }
    }
    if (!this.lock) {
      if (this.justAimed) {
        const n = this.findTarget(LOCK_CONE, range);
        if (n) this.lock = { npc: n, oy: 0, op: 0 };
      } else if (this.relockT > 0) {
        this.relockT -= dt;
        if (this.relockT <= 0) {
          const n = this.findTarget(RELOCK_CONE, range);
          if (n) this.lock = { npc: n, oy: 0, op: 0 };
        }
      }
    }
    this.justAimed = false;
    const L = this.lock;
    if (!L) return;
    // Wischen verschiebt das Fadenkreuz relativ zum Ziel; zu weit = loslassen
    const mul = this.lookMul;
    L.oy -= input.lookX * mul;
    L.op += input.lookY * mul;
    if (Math.abs(L.oy) > LOCK_BREAK || Math.abs(L.op) > LOCK_BREAK) {
      this.lock = null;
      return;
    }
    const tp = this.tpCam;
    const pv = tp.pivot;
    chest(L.npc, _v);
    const hx = pv.x - _v.x;
    const hz = pv.z - _v.z;
    const yawDes = Math.atan2(hx, hz) + L.oy;
    const pitchDes = Math.atan2(pv.y - _v.y, Math.hypot(hx, hz)) + L.op;
    const k = 1 - Math.exp(-dt * 13);
    tp.yaw += wrap(yawDes - tp.yaw) * k;
    tp.pitch += (pitchDes - tp.pitch) * k;
  }

  /** Beste Person im Kegel um die Blickrichtung, die man auch sieht (oder null). */
  findTarget(cone, maxDist) {
    const cam = this.camera.position;
    this.camera.getWorldDirection(_d);
    const P = this.player.position;
    const cands = [];
    const cosMax = Math.cos(cone);
    for (const n of this.npcs.npcs) {
      if (n.dead || n.state === 'rag' || !n.target) continue;
      const o = n.obj.position;
      const dist = Math.hypot(o.x - P.x, o.z - P.z);
      if (dist > maxDist || dist < 0.6) continue;
      chest(n, _v).sub(cam);
      const len = _v.length();
      const c = _v.dot(_d) / len;
      if (c < cosMax) continue;
      cands.push([Math.acos(Math.min(1, c)) + dist * 0.006, n]);
    }
    if (!cands.length) return null;
    cands.sort((a, b) => a[0] - b[0]);
    const ey = P.y + 1.6;
    for (let i = 0; i < Math.min(4, cands.length); i++) {
      const n = cands[i][1];
      chest(n, _v);
      const R = this.combat.trace(P.x, ey, P.z, _v.x, _v.y, _v.z, this.playerTarget);
      if (R.target === n.target) return n;
    }
    return null;
  }

  /** Zielfernrohr: Kamera ins Auge, Blick entlang der Zielrichtung. */
  scopeCamera() {
    const tp = this.tpCam;
    const cam = this.camera;
    const P = this.player.position;
    const d = tp.dir; // vom Blickpunkt zur Kamera
    const hl = Math.hypot(d.x, d.z) || 1;
    cam.position.set(P.x - (d.x / hl) * 0.25, P.y + 1.72, P.z - (d.z / hl) * 0.25);
    _v.copy(cam.position).sub(d);
    cam.lookAt(_v);
    if (Math.abs(cam.near - 0.5) > 0.001) {
      cam.near = 0.5;
      cam.updateProjectionMatrix();
    }
  }

  // ---------------------------------------------------------------- Haltung

  /** Animation der Arme merken (wird vor dem nächsten Animationsschritt wiederhergestellt). */
  store() {
    const r = this.player.rig;
    const S = this.save;
    S.ux = r.upper.rotation.x; S.uy = r.upper.rotation.y;
    S.hx = r.head.rotation.x; S.hy = r.head.rotation.y;
    S.sL.copy(r.armL.shoulder.rotation); S.sR.copy(r.armR.shoulder.rotation);
    S.eL = r.armL.elbow.rotation.x; S.eR = r.armR.elbow.rotation.x;
  }

  restore() {
    const r = this.player.rig;
    const S = this.save;
    r.upper.rotation.x = S.ux; r.upper.rotation.y = S.uy;
    r.head.rotation.x = S.hx; r.head.rotation.y = S.hy;
    r.armL.shoulder.rotation.copy(S.sL); r.armR.shoulder.rotation.copy(S.sR);
    r.armL.elbow.rotation.set(S.eL, 0, 0); r.armR.elbow.rotation.set(S.eR, 0, 0);
    if (r.armL.grip) r.armL.grip.w = r.armR.grip.w = 0;
    this.posed = false;
  }

  pose(dt, w) {
    const r = this.player.rig;
    this.store();
    const W = this.weight;
    const set = POSES[w.hold] || POSES.long;
    const a = this.poseAim;
    // Neigung der Waffe: vom Anschlag zum Zielpunkt
    let pitchT = 0;
    if (this.aimValid) {
      const P = this.player.position;
      const dy = this.aimPoint.y - (P.y + 1.62);
      pitchT = Math.atan2(dy, Math.max(0.5, Math.hypot(this.aimPoint.x - P.x, this.aimPoint.z - P.z)));
      pitchT = THREE.MathUtils.clamp(pitchT, -1.1, 1.1);
    }
    this.aimPitch = damp(this.aimPitch, a > 0.05 ? pitchT : 0, 16, dt);
    const ap = this.aimPitch * a;
    // Oberkörper (Gewehr: linke Schulter vor), Kopf schaut geradeaus/zum Ziel
    const twist = lerp(set.low.twist, set.aim.twist, a);
    r.upper.rotation.y = lerp(r.upper.rotation.y, twist, W);
    r.upper.rotation.x = lerp(r.upper.rotation.x, 0.03 - ap * 0.22, W);
    r.head.rotation.y = lerp(r.head.rotation.y, -twist, W);
    r.head.rotation.x = lerp(r.head.rotation.x, -ap * 0.55, W);

    // Waffe in Hüft-Koordinaten: tief gehalten ↔ im Anschlag (um den Drehpunkt geneigt)
    const lo = set.low;
    const hi = set.aim;
    _posL.copy(lo.atV);
    _qL.copy(lo.q);
    _q.setFromAxisAngle(AX_X, -this.aimPitch);
    _posA.copy(hi.atV).sub(hi.pivotV).applyQuaternion(_q).add(hi.pivotV);
    _qA.copy(_q).multiply(hi.q);
    _posL.lerp(_posA, a);
    _qL.slerp(_qA, a);
    // Rückstoß: nach hinten und mit der Mündung hoch
    const kf = this.kick * this.kick * (0.6 + w.recoil * 8);
    if (kf > 0.001) {
      _v.set(0, 0.008, -0.05).multiplyScalar(kf).applyQuaternion(_qL);
      _posL.add(_v);
      _qL.multiply(_q2.setFromAxisAngle(AX_X, -0.14 * kf));
    }
    // Nachladen: Waffe kippen, linke Hand ans Magazin
    let magW = 0;
    if (this.reloadT > 0) {
      const t = 1 - this.reloadT / this.reloadDur;
      const s = Math.sin(Math.PI * Math.min(1, t * 1.1));
      _qL.multiply(_q2.setFromEuler(_e.set(0.4 * s, 0, 0.45 * s)));
      _posL.y -= 0.05 * s;
      magW = Math.min(1, s * 1.6);
    }
    // Ziehen: kommt von unten
    if (this.drawT > 0) _posL.y -= this.drawT * 0.5;

    // → Koordinaten des Oberkörpers (Halter hängt am Knochen „upper“)
    _qi.copy(r.upper.quaternion).invert();
    this.holder.position.copy(_posL).sub(r.upper.position).applyQuaternion(_qi);
    this.holder.quaternion.copy(_qi).multiply(_qL);
    this.holder.visible = W > 0.05;

    // Hände: rechts am Griff, links am Vorderschaft (beim Nachladen am Magazin)
    const M = this.model;
    _v.copy(this.holder.position);
    solveArm(r.armR, _v, POLE_R, W);
    _v2.fromArray(M.fore);
    if (magW > 0) _v2.lerp(_ej.fromArray(M.mag), magW);
    _v2.applyQuaternion(this.holder.quaternion).add(this.holder.position);
    const leftW = W * lerp(lo.left, hi.left, a);
    solveArm(r.armL, _v2, POLE_L, leftW);
    r.armR.grip.q.copy(this.holder.quaternion).multiply(HAND.right);
    r.armL.grip.q.copy(this.holder.quaternion).multiply(w.hold === 'pistol' ? HAND.leftPistol : HAND.leftLong);
    this.posed = true;
  }

  // ---------------------------------------------------------------- Anzeige

  cls(name, on) {
    if (this.bodyCls[name] === on) return;
    this.bodyCls[name] = on;
    document.body.classList.toggle(name, on);
  }

  syncHud(armed, dt) {
    const E = this.el;
    const w = this.weapon;
    const hudOn = this.hudOn;
    this.cls('gun-hud', hudOn);
    this.cls('gun-armed', armed);
    this.cls('gun-aim', armed && this.aiming && !this.scoped);
    this.cls('gun-scope', this.scoped);
    // Waffe und Munition
    const s = w ? this.arsenal.state(w.id) : null;
    const key = hudOn ? `${w ? w.id : '-'}|${s ? s.mag : ''}|${s ? s.reserve : ''}` : '';
    if (key !== this.hudKey) {
      this.hudKey = key;
      if (hudOn) {
        E.hudIcon.innerHTML = w ? weaponIcon(w.id) : FIST_ICON;
        E.hudName.textContent = w ? w.name : 'Unbewaffnet';
        E.hudMag.textContent = s ? s.mag : '';
        E.hudRes.textContent = s ? `/ ${s.reserve}` : '';
        E.hud.classList.toggle('low', !!s && s.mag <= Math.ceil(w.mag * 0.25));
        E.hud.classList.toggle('empty', !!s && s.mag === 0 && s.reserve === 0);
        E.hud.classList.toggle('unarmed', !w);
      }
    }
    const reloading = this.reloadT > 0;
    this.cls('gun-reloading', reloading);
    if (reloading) E.hudBar.style.transform = `scaleX(${(1 - this.reloadT / this.reloadDur).toFixed(3)})`;

    // Fadenkreuz: Abstand der Striche = Streuung, rot auf Personen / eingerastet
    if (armed) {
      const spread = (this.aiming ? w.spread : w.hipSpread) * (1 + this.bloom);
      const fov = (this.camera.fov * Math.PI) / 180;
      const gap = Math.max(4, Math.min(60, (Math.tan(spread) / Math.tan(fov / 2)) * viewH() * 0.5));
      const g = Math.round(gap);
      if (g !== this.gap) {
        this.gap = g;
        E.cross.style.setProperty('--gap', `${g}px`);
      }
      const onTarget = !!this.lock || (this.aimTarget && this.aimTarget.kind === 'npc');
      E.cross.classList.toggle('target', !!onTarget);
    }
    // Hitmarker
    if (this.hitT > 0) {
      this.hitT -= dt;
      E.hit.classList.add('on');
    } else E.hit.classList.remove('on');
    // Markierung des automatisch gewählten Ziels
    const T = this.lock ? this.lock.npc : armed && !this.aiming && this.hipTarget ? this.hipTarget : null;
    if (T && !T.dead) {
      chest(T, _v).project(this.camera);
      if (_v.z < 1 && Math.abs(_v.x) < 1.2 && Math.abs(_v.y) < 1.2) {
        const x = ((_v.x + 1) / 2) * viewW();
        const y = ((1 - _v.y) / 2) * viewH();
        E.lock.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        this.cls('gun-lock', true);
      } else this.cls('gun-lock', false);
    } else this.cls('gun-lock', false);
  }
}
