import * as THREE from 'three';
import { handQ } from './gunplay.js';

// Fotomodus: das Spiel steht still, die Kamera fliegt frei. Filter laufen in der Vorschau als
// CSS-Filter (kostet nichts extra), beim Auslösen wird das Bild einmal in voller Auflösung gezeichnet
// und dieselbe Farbmatrix auf die Pixel gerechnet. Gezeichnet wird nur, wenn sich etwas ändert.
//
// Bedienung: links unten Stick zum Bewegen, ▲▼ für die Höhe, sonst ziehen = umsehen, zwei Finger = Zoom.
// Tastatur: WASD, Q/E runter/hoch, Maus ziehen, Mausrad, Leertaste/Enter = Auslösen, H = Bedienung ausblenden.

const REACH = 45;        // so weit darf die Kamera von der Startstelle weg (m)
const SPEED = 7;
const FOV0 = 55;

// Filter: Liste aus CSS-Funktionen [Name, Wert]
export const FILTERS = [
  { id: 'none', name: 'Original', f: [] },
  { id: 'vivid', name: 'Kräftig', f: [['saturate', 1.45], ['contrast', 1.08]] },
  { id: 'warm', name: 'Abendgold', f: [['sepia', 0.28], ['saturate', 1.35], ['hue-rotate', -8], ['brightness', 1.03]] },
  { id: 'cold', name: 'Winterblau', f: [['saturate', 0.85], ['hue-rotate', 12], ['contrast', 1.06], ['brightness', 1.03]] },
  { id: 'film', name: 'Kino', f: [['contrast', 1.18], ['saturate', 0.82], ['sepia', 0.14], ['brightness', 0.95]] },
  { id: 'fade', name: 'Verblasst', f: [['contrast', 0.82], ['saturate', 0.75], ['brightness', 1.12]] },
  { id: 'bw', name: 'Schwarzweiß', f: [['grayscale', 1], ['contrast', 1.15]] },
  { id: 'noir', name: 'Krimi', f: [['grayscale', 1], ['contrast', 1.55], ['brightness', 0.88]] },
  { id: 'sepia', name: 'Sepia', f: [['sepia', 0.85], ['contrast', 1.05]] },
  { id: 'dream', name: 'Bonbon', f: [['hue-rotate', -28], ['saturate', 1.35], ['brightness', 1.05]] },
];

const FRAMES = [
  { id: 'none', name: 'Ohne' },
  { id: 'cine', name: 'Kino' },
  { id: 'card', name: 'Sofortbild' },
];

// Haltungen der Figur (nur zu Fuß): Winkel in rad; fehlende Werte bleiben, wie sie sind.
// griffL/griffR: wohin die Hand fasst (p, vom Becken aus), a/f = Lage der Hand (siehe gunplay.js handQ),
// pole = wohin der Ellbogen zeigt; faust = Finger (0 offen … 1 geschlossen); smile = lächeln
const POSES = [
  { name: 'Wie im Spiel' },
  { name: 'Winken', smile: true, armR: [-2.75, -0.5, -0.35], armL: [0.05, 0.12, -0.2], head: [0.02, 0.1] },
  {
    name: 'Verschränkt', faust: 0.35,
    griffR: { p: [0.13, 0.43, 0.2], a: [0, 1, 0.1], f: [1, 0.2, -0.25], pole: [-0.8, -0.7, 0.1] }, griffL: { p: [-0.13, 0.36, 0.17], a: [0, 1, 0], f: [-1, 0.1, -0.25], pole: [0.8, -0.7, 0.1] },
    armR: [-0.85, 0.38, -1.75], armL: [-0.78, -0.38, -1.75], upper: [-0.04, 0.12], head: [0.02, -0.12], thighR: 0.06, kneeR: 0.12,
  },
  { name: 'Jubel', smile: true, faust: 1, armR: [-2.9, -0.42, -0.25], armL: [-2.9, 0.42, -0.25], upper: [-0.12, 0], head: [-0.25, 0] },
  {
    name: 'Hände in den Hüften',
    griffR: { p: [-0.19, 0.1, 0.05], a: [0, 1, 0.3], f: [0.15, -0.35, 1], pole: [-1, 0, -0.45] }, griffL: { p: [0.19, 0.1, 0.05], a: [0, 1, 0.3], f: [-0.15, -0.35, 1], pole: [1, 0, -0.45] },
    armR: [0.32, -0.62, -1.35], armL: [0.32, 0.62, -1.35], upper: [-0.03, 0], head: [-0.04, 0.2],
  },
  { name: 'Handy', faust: 0.55, phone: true, griffR: { p: [-0.08, 0.42, 0.32], a: [-1, 0.1, 0.1], f: [0.3, 1, 0.35], pole: [-0.5, -1, 0] }, armR: [-0.95, 0.1, -1.35], armL: [0.05, 0.1, -0.2], head: [0.32, 0.08] },
  { name: 'Dorthin!', armR: [-1.5, -0.12, -0.08], armL: [0.05, 0.12, -0.3], upper: [0, 0.18], head: [0, 0.12], thighL: -0.25, kneeL: 0.3 },
  { name: 'Hocke', hips: 0.52, thighL: -1.75, kneeL: 2.05, thighR: -0.6, kneeR: 1.95, armR: [-0.95, -0.1, -0.7], armL: [-1.05, 0.1, -0.6], upper: [0.22, 0], head: [-0.1, 0] },
];

/** Farbmatrix (3 × 4, wie die CSS-Filter laut W3C) zu einer Liste von Funktionen. */
export function colorMatrix(list) {
  let M = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  const mul = (A) => {
    const R = new Array(12);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) R[r * 4 + c] = A[r * 4] * M[c] + A[r * 4 + 1] * M[4 + c] + A[r * 4 + 2] * M[8 + c] + (c === 3 ? A[r * 4 + 3] : 0);
    M = R;
  };
  const mix = (a, k) => a.map((v, i) => { const e = i % 5 === 0 && i < 11 ? 1 : 0; return e + (v - e) * k; });
  for (const [n, v] of list) {
    if (n === 'brightness') mul([v, 0, 0, 0, 0, v, 0, 0, 0, 0, v, 0]);
    else if (n === 'contrast') { const o = 127.5 * (1 - v); mul([v, 0, 0, o, 0, v, 0, o, 0, 0, v, o]); }
    else if (n === 'saturate' || n === 'grayscale') {
      const s = n === 'grayscale' ? 1 - v : v;
      mul([0.213 + 0.787 * s, 0.715 - 0.715 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 + 0.285 * s, 0.072 - 0.072 * s, 0, 0.213 - 0.213 * s, 0.715 - 0.715 * s, 0.072 + 0.928 * s, 0]);
    } else if (n === 'sepia') mul(mix([0.393, 0.769, 0.189, 0, 0.349, 0.686, 0.168, 0, 0.272, 0.534, 0.131, 0], v));
    else if (n === 'hue-rotate') {
      const c = Math.cos((v * Math.PI) / 180);
      const s = Math.sin((v * Math.PI) / 180);
      mul([0.213 + c * 0.787 - s * 0.213, 0.715 - c * 0.715 - s * 0.715, 0.072 - c * 0.072 + s * 0.928, 0,
        0.213 - c * 0.213 + s * 0.143, 0.715 + c * 0.285 + s * 0.14, 0.072 - c * 0.072 - s * 0.283, 0,
        0.213 - c * 0.213 - s * 0.787, 0.715 - c * 0.715 + s * 0.715, 0.072 + c * 0.928 + s * 0.072, 0]);
    }
  }
  return M;
}
const cssOf = (list) => list.map(([n, v]) => `${n}(${n === 'hue-rotate' ? `${v}deg` : +v.toFixed(3)})`).join(' ');

const _e = new THREE.Euler(0, 0, 0, 'YXZ');
const _v = new THREE.Vector3();
const _old = new THREE.Vector3();

export class PhotoMode {
  constructor({ renderer, camera, world, player, carCtl, dayNight, weather, gfx, stats, survival, prepare, draw, canOpen, onOpen, onClose, sound }) {
    Object.assign(this, { renderer, camera, world, player, carCtl, dayNight, weather, gfx, stats, survival, prepare, draw, canOpen, onOpen, onClose, sound });
    this.isOpen = false;
    this.pos = new THREE.Vector3();
    this.home = new THREE.Vector3();
    this.keys = new Set();
    this.stick = { x: 0, y: 0 };
    this.lift = 0;
    this.filter = 0;
    this.frameKind = 0;
    this.pose = 0;
    this.onPhoto = null; // ({ canvas, place, clock }) → phone.js legt ein Vorschaubild ab
    this.build();
  }

  // ---------------------------------------------------------------- Oberfläche

  build() {
    const el = (this.el = document.createElement('div'));
    el.id = 'photo';
    el.className = 'hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Fotomodus');
    el.innerHTML = `
      <div class="pm-vig"></div>
      <div class="pm-frame"><span></span></div>
      <div class="pm-ui">
        <button class="pm-btn pm-close" aria-label="Fotomodus beenden">✕</button>
        <div class="pm-info"></div>
        <div class="pm-stick"><i></i></div>
        <div class="pm-lift"><button data-l="1" aria-label="Höher">▲</button><button data-l="-1" aria-label="Tiefer">▼</button></div>
        <div class="pm-side">
          <button class="pm-btn" data-a="more" aria-label="Regler"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M4 7h9M17 7h3M4 17h3M11 17h9" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15" cy="7" r="2.4" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="9" cy="17" r="2.4" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
          <button class="pm-shot" aria-label="Foto aufnehmen"><i></i></button>
          <button class="pm-btn" data-a="pose" aria-label="Haltung der Figur"><svg viewBox="0 0 24 24" width="22" height="22"><circle cx="12" cy="4.6" r="2.4" fill="currentColor"/><path d="M12 8v6M12 14l-3 7M12 14l3 7M12 10l-5-4M12 10l5 3" stroke="currentColor" stroke-width="2" stroke-linecap="round" fill="none"/></svg></button>
          <button class="pm-btn" data-a="frame" aria-label="Rahmen"><svg viewBox="0 0 24 24" width="22" height="22"><rect x="4" y="3" width="16" height="18" rx="1.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="7" y="6" width="10" height="9" fill="currentColor"/></svg></button>
        </div>
        <div class="pm-more hidden"></div>
        <div class="pm-filters"></div>
      </div>
      <div class="pm-flash"></div>
      <div class="pm-result hidden"><img alt="Dein Foto"><div class="pm-result-btns"><button class="pm-save">Sichern / Teilen</button><button class="pm-next">Weiter</button></div><small></small></div>`;
    document.body.append(el);
    const q = (s) => el.querySelector(s);
    this.ui = q('.pm-ui');
    this.info = q('.pm-info');
    this.vig = q('.pm-vig');
    this.frameEl = q('.pm-frame');
    this.more = q('.pm-more');
    this.result = q('.pm-result');
    this.flash = q('.pm-flash');

    q('.pm-close').addEventListener('click', () => this.close());
    q('.pm-shot').addEventListener('click', () => this.shoot());
    q('[data-a="more"]').addEventListener('click', () => this.more.classList.toggle('hidden'));
    q('[data-a="pose"]').addEventListener('click', () => this.nextPose());
    q('[data-a="frame"]').addEventListener('click', () => { this.frameKind = (this.frameKind + 1) % FRAMES.length; this.look(); this.say(`Rahmen: ${FRAMES[this.frameKind].name}`); });
    q('.pm-next').addEventListener('click', () => this.result.classList.add('hidden'));
    q('.pm-save').addEventListener('click', () => this.share());

    // Filter
    const row = q('.pm-filters');
    FILTERS.forEach((f, i) => {
      const b = document.createElement('button');
      b.textContent = f.name;
      b.addEventListener('click', () => { this.filter = i; this.look(); b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); });
      row.append(b);
    });
    this.chips = [...row.children];

    // Regler: [Schlüssel, Name, von, bis, Schritt, Anzeige]
    this.sliders = {};
    for (const [key, name, min, max, step, fmt] of [
      ['zoom', 'Zoom', 1, 5, 0.05, (v) => `${v.toFixed(1).replace('.', ',')}×`],
      ['roll', 'Neigen', -25, 25, 1, (v) => `${v}°`],
      ['light', 'Helligkeit', 0.6, 1.5, 0.02, (v) => `${Math.round(v * 100)} %`],
      ['vig', 'Vignette', 0, 1, 0.05, (v) => `${Math.round(v * 100)} %`],
      ['hour', 'Uhrzeit', 0, 23.9, 0.1, (v) => `${String(Math.floor(v)).padStart(2, '0')}:${String(Math.floor((v % 1) * 60)).padStart(2, '0')}`],
    ]) {
      const l = document.createElement('label');
      l.innerHTML = `<span>${name}<output></output></span><input type="range" min="${min}" max="${max}" step="${step}">`;
      const input = l.querySelector('input');
      const out = l.querySelector('output');
      const S = (this.sliders[key] = { v: 0, set: (v) => { S.v = v; input.value = v; out.textContent = fmt(v); input.style.setProperty('--p', `${((v - min) / (max - min)) * 100}%`); } });
      input.addEventListener('input', () => { S.set(Number(input.value)); this.changed(key); });
      this.more.append(l);
    }

    // Stick
    const stick = q('.pm-stick');
    const knob = stick.firstElementChild;
    let sid = null;
    const move = (e) => {
      const r = stick.getBoundingClientRect();
      const R = r.width / 2;
      let x = (e.clientX - r.left - R) / R;
      let y = (e.clientY - r.top - R) / R;
      const l = Math.hypot(x, y);
      if (l > 1) { x /= l; y /= l; }
      this.stick.x = x;
      this.stick.y = y;
      knob.style.transform = `translate(${x * R * 0.6}px, ${y * R * 0.6}px)`;
    };
    const end = (e) => { if (e.pointerId !== sid) return; sid = null; this.stick.x = this.stick.y = 0; knob.style.transform = ''; };
    this.resetStick = () => { sid = null; this.stick.x = this.stick.y = 0; knob.style.transform = ''; };
    stick.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (sid !== null) return; sid = e.pointerId; stick.setPointerCapture?.(sid); move(e); });
    stick.addEventListener('pointermove', (e) => { if (e.pointerId === sid) move(e); });
    stick.addEventListener('pointerup', end);
    stick.addEventListener('pointercancel', end);
    for (const b of el.querySelectorAll('.pm-lift button')) {
      const off = () => { this.lift = 0; b.classList.remove('on'); };
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); b.setPointerCapture?.(e.pointerId); this.lift = Number(b.dataset.l); b.classList.add('on'); });
      b.addEventListener('pointerup', off);
      b.addEventListener('pointercancel', off);
    }

    // Umsehen und Zoom auf der freien Fläche
    const pts = new Map();
    this.pts = pts;
    el.addEventListener('pointerdown', (e) => {
      if (e.target !== el && e.target !== this.vig && e.target !== this.ui && !this.frameEl.contains(e.target)) return;
      e.preventDefault();
      el.setPointerCapture?.(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
    });
    el.addEventListener('pointermove', (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (pts.size === 1) {
        const k = (this.camera.fov / 62) * 0.0042;
        this.yaw += dx * k; // Bild „anfassen“: nach rechts ziehen dreht nach links
        this.pitch = THREE.MathUtils.clamp(this.pitch + dy * k, -1.5, 1.5);
        this.dirty = true;
      } else if (pts.size === 2) {
        const o = [...pts.entries()].find(([id]) => id !== e.pointerId)[1];
        const a = Math.hypot(p.x - o.x, p.y - o.y);
        const b = Math.hypot(e.clientX - o.x, e.clientY - o.y);
        if (a > 20 && b > 20) this.zoomBy(b / a);
      }
      p.x = e.clientX;
      p.y = e.clientY;
    });
    const up = (e) => pts.delete(e.pointerId);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.zoomBy(Math.exp(-e.deltaY * 0.0012)); }, { passive: false });

    window.addEventListener('keydown', (e) => {
      if (!this.isOpen) return;
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyO') { if (this.result.classList.contains('hidden')) this.close(); else this.result.classList.add('hidden'); }
      else if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (this.result.classList.contains('hidden')) this.shoot(); }
      else if (e.code === 'KeyH') this.ui.classList.toggle('off');
      else this.keys.add(e.code);
    }, true);
    window.addEventListener('keyup', (e) => { if (this.isOpen) this.keys.delete(e.code); }, true);
  }

  say(text) {
    this.info.textContent = text;
    this.info.classList.add('on');
    clearTimeout(this.sayT);
    this.sayT = setTimeout(() => this.info.classList.remove('on'), 1800);
  }

  zoomBy(f) {
    const S = this.sliders.zoom;
    S.set(THREE.MathUtils.clamp(S.v * f, 1, 5));
    this.changed('zoom');
  }

  changed(key) {
    if (key === 'hour') {
      this.dayNight.setHour(this.sliders.hour.v);
      this.dayNight.update(0, this.player.position);
    }
    if (key === 'light' || key === 'vig') this.look();
    this.dirty = true;
  }

  /** Aktive Filter-Funktionen inkl. Helligkeit. */
  chain() {
    const l = this.sliders.light.v;
    return l === 1 ? FILTERS[this.filter].f : [...FILTERS[this.filter].f, ['brightness', l]];
  }

  look() {
    this.renderer.domElement.style.filter = cssOf(this.chain());
    this.chips.forEach((b, i) => b.classList.toggle('on', i === this.filter));
    this.vig.style.opacity = this.sliders.vig.v;
    this.frameEl.dataset.kind = FRAMES[this.frameKind].id;
    this.frameEl.firstElementChild.textContent = this.caption();
  }

  caption() {
    return `${this.placeName} · ${new Date().toLocaleDateString('de-DE')}`;
  }

  // ---------------------------------------------------------------- Öffnen / Schließen

  open() {
    if (this.isOpen || !this.canOpen()) return false;
    this.isOpen = true;
    this.onOpen?.();
    const c = this.camera;
    this.pos.copy(c.position);
    this.home.copy(c.position);
    _e.setFromQuaternion(c.quaternion, 'YXZ');
    this.pitch = _e.x;
    this.yaw = _e.y;
    this.fov0 = c.fov;
    this.room = this.world.rooms.sealAt(c.position);
    this.hour0 = this.dayNight.hour;
    this.seen = this.player.object.visible;
    const at = this.stats.place();
    this.placeName = this.world.rooms.inside?.detached && !this.world.rooms.inside.hall ? 'Skyline Residenz' : this.world.rooms.inside?.ort || at.name;
    this.keys.clear();
    this.pts.clear();
    this.resetStick();
    this.lift = 0;
    this.sliders.zoom.set(1);
    this.sliders.roll.set(0);
    this.sliders.light.set(1);
    this.sliders.vig.set(0);
    this.sliders.hour.set(Math.floor(this.hour0 * 10) / 10);
    this.filter = 0;
    this.pose = 0;
    this.savePose();
    this.poseBtn = this.el.querySelector('[data-a="pose"]');
    this.poseBtn.classList.toggle('hidden', !this.canPose());
    this.more.classList.add('hidden');
    this.result.classList.add('hidden');
    this.ui.classList.remove('off');
    document.body.classList.add('photo');
    this.flash.classList.remove('go'); // (sonst blitzt es beim Öffnen noch einmal)
    this.el.classList.remove('hidden');
    this.look();
    this.say('Ziehen: umsehen · Zwei Finger: Zoom');
    this.dirty = true;
    return true;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.restorePose();
    this.player.object.visible = this.seen;
    if (Math.abs(this.dayNight.hour - this.hour0) > 1e-4) {
      this.dayNight.setHour(this.hour0);
      this.dayNight.update(0, this.player.position);
    }
    const c = this.camera;
    c.fov = this.fov0;
    c.updateProjectionMatrix();
    c.position.copy(this.home);
    this.renderer.domElement.style.filter = '';
    document.body.classList.remove('photo');
    this.el.classList.add('hidden');
    this.drop();
    this.onClose?.();
  }

  // ---------------------------------------------------------------- Figur

  canPose() {
    return this.carCtl.state === 'foot' && !this.survival.ragdolled && !this.survival.dead && !this.player.swimming && !this.player.ladder && !this.player.hoch && this.seen;
  }

  joints() {
    const r = this.player.rig;
    return [r.upper, r.head, r.legL.thigh, r.legL.knee, r.legR.thigh, r.legR.knee, r.armL.shoulder, r.armL.elbow, r.armR.shoulder, r.armR.elbow];
  }

  savePose() {
    const { rig } = this.player;
    this.gun = rig.upper.getObjectByName('gun-holder');
    this.saved = {
      h: rig.hips.position.y, q: this.joints().map((b) => b.quaternion.clone()), gun: this.gun?.visible,
      grip: [rig.armL, rig.armR].map(({ grip: g }) => (g ? { ...g, p: g.p.clone(), q: g.q.clone() } : null)),
    };
  }

  restorePose() {
    if (!this.saved) return;
    this.player.rig.hips.position.y = this.saved.h;
    this.hands(null);
    if (this.gun) this.gun.visible = this.saved.gun;
    this.joints().forEach((b, i) => b.quaternion.copy(this.saved.q[i]));
  }

  /** Hände, Finger und Gesicht zur Haltung (null = wieder wie im Spiel) */
  hands(P) {
    const { player } = this;
    for (const [arm, k] of [[player.rig.armL, 'griffL'], [player.rig.armR, 'griffR']]) {
      const g = P?.[k];
      const G = arm.grip || (arm.grip = { p: new THREE.Vector3(), q: new THREE.Quaternion(), pole: null, w: 0 });
      const old = P ? null : this.saved.grip[k === 'griffL' ? 0 : 1];
      if (old) { G.p.copy(old.p); G.q.copy(old.q); G.pole = old.pole; }
      G.w = g ? 1 : old?.w || 0;
      if (g) { G.p.fromArray(g.p); G.q.copy(handQ(g.a, g.f)); G.pole = new THREE.Vector3(...g.pole).normalize(); }
      G.faust = P?.faust ?? (g ? 0 : null);
    }
    if (P?.phone && !this.phone) { // Handy in der Hand (nur für diese Haltung)
      this.phone = new THREE.Mesh(new THREE.BoxGeometry(0.076, 0.158, 0.009), [0, 0, 0, 0, 0x101216, 0xbcd4ee].map((c, i) => (i === 5 ? new THREE.MeshBasicMaterial({ color: c }) : new THREE.MeshStandardMaterial({ color: 0x15171b, roughness: 0.35, metalness: 0.4 }))));
      this.phone.position.set(-0.075, 0.455, 0.305);
      this.phone.rotation.set(-0.42, 0, 0);
    }
    if (this.phone) {
      if (P?.phone) player.rig.upper.add(this.phone);
      else this.phone.removeFromParent();
    }
    player.smile = !!P?.smile;
    player.face(1);
  }

  nextPose() {
    if (!this.canPose()) return;
    this.pose = (this.pose + 1) % (POSES.length + 1);
    this.restorePose();
    const hide = this.pose === POSES.length;
    this.player.object.visible = !hide;
    if (hide) this.say('Figur ausgeblendet');
    else {
      const P = POSES[this.pose];
      this.say(`Haltung: ${P.name}`);
      const r = this.player.rig;
      if (this.pose) {
        // Grundstellung, dann die Haltung
        r.upper.rotation.set(0, 0, 0);
        r.head.rotation.set(0, 0, 0);
        for (const [leg, th, kn] of [[r.legL, P.thighL, P.kneeL], [r.legR, P.thighR, P.kneeR]]) { leg.thigh.rotation.x = th ?? 0; leg.knee.rotation.x = kn ?? 0.05; }
        r.hips.position.y = P.hips ?? 0.95;
        if (P.upper) { r.upper.rotation.x = P.upper[0]; r.upper.rotation.y = P.upper[1]; }
        if (P.head) { r.head.rotation.x = P.head[0]; r.head.rotation.y = P.head[1]; }
        for (const [arm, a] of [[r.armL, P.armL], [r.armR, P.armR]]) { arm.shoulder.rotation.set(a[0], 0, a[1]); arm.elbow.rotation.set(a[2], 0, 0); }
        this.hands(P);
        if (this.gun) this.gun.visible = false;
      }
    }
    this.dirty = true;
  }

  // ---------------------------------------------------------------- je Bild

  frame(dt) {
    const k = this.keys;
    const on = (...c) => (c.some((x) => k.has(x)) ? 1 : 0);
    let mx = this.stick.x + on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
    let mz = this.stick.y + on('KeyS', 'ArrowDown') - on('KeyW', 'ArrowUp');
    const my = this.lift + on('KeyE') - on('KeyQ');
    if (mx || mz || my) {
      const v = SPEED * dt * (this.room ? 0.35 : 1) * (0.35 + 0.65 * (this.camera.fov / 62)) * (on('ShiftLeft') ? 2.5 : 1);
      _old.copy(this.pos);
      const s = Math.sin(this.yaw);
      const c = Math.cos(this.yaw);
      this.pos.x += (mx * c + mz * s) * v;
      this.pos.z += (-mx * s + mz * c) * v;
      this.pos.y += my * v * 0.7;
      if (this.room) {
        // im Raum bleiben: je Richtung mit Abstand zu Wänden, Scheiben und Decke, daran entlanggleiten
        for (const [k, gap] of [['x', 0.6], ['y', 0.25], ['z', 0.6]]) {
          const to = this.pos[k];
          const d = to - _old[k];
          if (!d) continue;
          _v.copy(_old);
          _v[k] = to + Math.sign(d) * gap;
          if (this.world.rooms.sealAt(_v) === this.room && !(k === 'y' && to < this.home.y - 1.3)) _old[k] = to;
        }
        this.pos.copy(_old);
      }
      else {
        _v.subVectors(this.pos, this.home);
        if (_v.length() > REACH) this.pos.copy(this.home).add(_v.setLength(REACH));
        const floor = this.world.groundHeightAt(this.pos.x, this.pos.z, _old.y + 0.4) + 0.25;
        if (this.pos.y < floor) this.pos.y = floor;
      }
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.render();
  }

  aim() {
    const c = this.camera;
    c.position.copy(this.pos);
    c.quaternion.setFromEuler(_e.set(this.pitch, this.yaw, (this.sliders.roll.v * Math.PI) / 180, 'YXZ'));
    const base = Math.min(this.fov0, 78) < FOV0 ? this.fov0 : Math.max(FOV0, this.fov0);
    c.fov = (Math.atan(Math.tan((base * Math.PI) / 360) / this.sliders.zoom.v) * 360) / Math.PI;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
  }

  render() {
    this.aim();
    this.world.update(0, this.camera.position);
    this.weather.update(0);
    this.dayNight.follow(this.camera.position);
    this.prepare(); // Punktgrößen (Lichter) hängen an der Bildhöhe
    this.draw();
  }

  // ---------------------------------------------------------------- Auslösen

  /** Einmal in voller Bildschirmauflösung zeichnen und mit Filter, Vignette und Rahmen ablegen. */
  shoot() {
    if (!this.isOpen || this.busy) return;
    this.busy = true;
    this.sound?.('camera');
    this.flash.classList.remove('go');
    void this.flash.offsetWidth;
    this.flash.classList.add('go');
    try {
      const canvas = this.capture();
      this.drop();
      const img = this.result.querySelector('img');
      canvas.toBlob((blob) => {
        this.busy = false;
        if (!blob || !this.isOpen) return;
        this.blob = blob;
        this.url = URL.createObjectURL(blob);
        img.src = this.url;
        this.result.querySelector('small').textContent = `${canvas.width} × ${canvas.height} · ${this.caption()}`;
        this.result.classList.remove('hidden');
      }, 'image/jpeg', 0.93);
      this.stats.count('photos');
      this.onPhoto?.({ canvas, place: this.placeName, clock: this.dayNight.clock });
    } catch (err) {
      this.busy = false;
      this.say('Das hat nicht geklappt');
      console.warn('Foto:', err);
    }
  }

  capture() {
    const R = this.renderer;
    const src = R.domElement;
    const w0 = src.clientWidth || window.innerWidth;
    const h0 = src.clientHeight || window.innerHeight;
    let pr = Math.min(3, Math.max(R.getPixelRatio(), window.devicePixelRatio || 1));
    pr = Math.min(pr, Math.sqrt(7e6 / (w0 * h0)), 4096 / Math.max(w0, h0));
    const prev = R.getPixelRatio();
    let pic;
    try {
      if (pr > prev * 1.05) R.setPixelRatio(pr);
      this.render();
      const w = src.width;
      const h = src.height;
      pic = document.createElement('canvas');
      const kind = FRAMES[this.frameKind].id;
      const m = kind === 'card' ? Math.round(Math.min(w, h) * 0.045) : 0;
      const foot = kind === 'card' ? Math.round(Math.min(w, h) * 0.13) : 0;
      pic.width = w + m * 2;
      pic.height = h + m + (foot || m);
      const g = pic.getContext('2d', { willReadFrequently: true });
      g.drawImage(src, m, m);
      this.grade(g, m, m, w, h);
      if (this.sliders.vig.v > 0) {
        const v = g.createRadialGradient(m + w / 2, m + h / 2, 0, m + w / 2, m + h / 2, Math.hypot(w, h) / 2);
        v.addColorStop(0.45, 'rgba(0,0,0,0)');
        v.addColorStop(1, `rgba(0,0,0,${0.85 * this.sliders.vig.v})`);
        g.fillStyle = v;
        g.fillRect(m, m, w, h);
      }
      if (kind === 'cine') {
        const bar = Math.max(h * 0.06, (h - w / 2.39) / 2);
        g.fillStyle = '#000';
        g.fillRect(0, 0, w, bar);
        g.fillRect(0, h - bar, w, bar);
      } else if (kind === 'card') {
        g.fillStyle = '#f7f4ec';
        g.fillRect(0, 0, pic.width, m);
        g.fillRect(0, 0, m, pic.height);
        g.fillRect(pic.width - m, 0, m, pic.height);
        g.fillRect(0, m + h, pic.width, foot);
        g.fillStyle = '#3a3834';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.font = `italic 600 ${Math.round(foot * 0.36)}px "Bradley Hand", "Segoe Print", cursive`;
        g.fillText(this.caption(), pic.width / 2, m + h + foot / 2);
      }
    } finally {
      if (R.getPixelRatio() !== prev) this.gfx.resize();
      this.render();
    }
    return pic;
  }

  grade(g, x, y, w, h) {
    const list = this.chain();
    if (!list.length) return;
    const M = colorMatrix(list);
    const rows = 512; // in Streifen, damit der Speicher auf dem Handy klein bleibt
    for (let y0 = 0; y0 < h; y0 += rows) {
      const img = g.getImageData(x, y + y0, w, Math.min(rows, h - y0));
      const d = img.data; // (Uint8Clamped: rundet und begrenzt selbst)
      for (let i = 0; i < d.length; i += 4) {
        const r = d[i];
        const gr = d[i + 1];
        const b = d[i + 2];
        d[i] = M[0] * r + M[1] * gr + M[2] * b + M[3];
        d[i + 1] = M[4] * r + M[5] * gr + M[6] * b + M[7];
        d[i + 2] = M[8] * r + M[9] * gr + M[10] * b + M[11];
      }
      g.putImageData(img, x, y + y0);
    }
  }

  drop() {
    if (this.url) URL.revokeObjectURL(this.url);
    this.url = null;
    this.blob = null;
  }

  /** Teilen-Menü des Geräts (dort auch „Bild sichern“), sonst herunterladen. */
  async share() {
    if (!this.blob) return;
    const file = new File([this.blob], `open-city-${Date.now()}.jpg`, { type: 'image/jpeg' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file] }); return; }
    } catch (err) {
      if (err?.name === 'AbortError') return; // abgebrochen
    }
    const a = document.createElement('a');
    a.href = this.url;
    a.download = file.name;
    a.click();
  }
}
