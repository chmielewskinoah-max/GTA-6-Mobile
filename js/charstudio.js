import * as THREE from 'three';
import { setRoomLight, roomLight } from './character.js';
import { viewW, viewH } from './viewport.js';

// Fotostudio für die Handy-App „Charakter“: die Spielfigur steht auf einem Podest in einer eigenen kleinen
// Szene mit weichem Licht, das Spiel dahinter ruht. Gezeigt wird immer die echte Figur mit ihrem Outfit –
// sie zieht für die Zeit um (nur das Netz, das Spielgerüst bleibt in der Welt stehen) und danach zurück.
//
// Bedienung neben dem Handy: ziehen = drehen, zwei Finger oder Mausrad = Zoom.

const FOV = 24;
// Bildausschnitte: Mitte (m über dem Boden), Höhe und Breite, die ins freie Feld passen sollen
const VIEWS = {
  kopf: { y: 1.815, h: 0.47, w: 0.40, pitch: 0.02 },
  gesicht: { y: 1.785, h: 0.36, w: 0.31, pitch: 0 },
  ganz: { y: 0.93, h: 2.36, w: 0.95, pitch: 0.06 },
};
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const damp = (a, b, r, dt) => a + (b - a) * (1 - Math.exp(-r * dt));

/** Schlichtes Gerüst mit denselben Gelenken wie im Spiel, nur für die ruhige Haltung hier. */
function standRig() {
  const n = () => new THREE.Object3D();
  const rig = {
    root: n(), hips: n(), upper: n(), head: n(),
    legL: { thigh: n(), knee: n() }, legR: { thigh: n(), knee: n() },
    armL: { shoulder: n(), elbow: n() }, armR: { shoulder: n(), elbow: n() },
  };
  rig.hips.position.y = 0.95;
  return rig;
}

export class CharStudio {
  constructor({ renderer, pmrem, player, draw }) {
    Object.assign(this, { renderer, pmrem, player, draw });
    this.isOpen = false;
    this.rig = standRig();
    this.time = 0;
    this.smile = false;
    this.onFrame = null;      // je Bild, bevor gezeichnet wird (Regler anwenden)
    this.now = { y: 1, h: 2, w: 1, cx: 0, cy: 0 };
    this.want = VIEWS.ganz;
    this.yaw = this.yawTo = 0.42;
    this.pitch = 0;
    this.pitchTo = 0;
    this.zoom = this.zoomTo = 1;
    this.touches = new Map();
  }

  // ---------------------------------------------------------------- Aufbau (erst beim ersten Öffnen)

  build() {
    const s = (this.scene = new THREE.Scene());
    s.background = this.backdrop();
    s.fog = new THREE.FogExp2(0x000000, 0); // nur, damit dieselben Shader wie im Spiel passen
    s.environmentIntensity = 0.62;
    this.camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 40);
    s.add(new THREE.HemisphereLight(0xe8f0ff, 0x6b6258, 0.35));
    const sun = (this.sun = new THREE.DirectionalLight(0xfff1df, 2.7));
    sun.position.set(1.7, 3.6, 3);
    sun.target.position.set(0, 1, 0);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.bias = -0.0006;
    sun.shadow.normalBias = 0.02;
    Object.assign(sun.shadow.camera, { left: -1.25, right: 1.25, top: 1.35, bottom: -1.35, near: 0.5, far: 9 });
    s.add(sun, sun.target);

    // Podest mit Lichtring und weichem Schatten darunter
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.66, 0.69, 0.07, 72), new THREE.MeshStandardMaterial({ color: 0x3a414d, roughness: 0.55, metalness: 0.1 }));
    disc.position.y = -0.035;
    disc.receiveShadow = true;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.685, 0.007, 8, 96).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd166, toneMapped: false }));
    ring.position.y = -0.045;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(64, 64, 26, 64, 64, 64);
    r.addColorStop(0, 'rgba(0,0,0,.62)');
    r.addColorStop(0.45, 'rgba(0,0,0,.3)');
    r.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 128, 128);
    const blob = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 2.9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    blob.position.y = -0.071;
    s.add(blob, disc, ring);
    this.turn = new THREE.Group();
    s.add(this.turn);
  }

  /** Hintergrund: dunkler Verlauf mit hellerem Schein hinter der Figur */
  backdrop() {
    const c = document.createElement('canvas');
    c.width = c.height = 256;
    const g = c.getContext('2d');
    const r = g.createRadialGradient(128, 112, 8, 128, 128, 178);
    r.addColorStop(0, '#73808f');
    r.addColorStop(0.35, '#4c5766');
    r.addColorStop(0.75, '#262c37');
    r.addColorStop(1, '#171b23');
    g.fillStyle = r;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }

  /** Umgebungslicht: heller Raum mit Leuchtflächen (vorn weich, hinten zwei schmale für den Lichtrand) */
  environment() {
    const s = new THREE.Scene();
    const box = (w, h, d, x, y, z, v, col = 0xffffff) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(v), side: THREE.DoubleSide }));
      m.position.set(x, y, z);
      s.add(m);
    };
    box(12, 8, 12, 0, 2, 0, 0.42, 0xdfe3ea);
    box(11.8, 0.1, 11.8, 0, -1.9, 0, 0.3, 0xcfc4b8);
    box(3.6, 2.6, 0.1, 3.2, 3.4, 5.4, 11, 0xfff3e4);
    box(3, 3.4, 0.1, -3.8, 2.2, 5.2, 4.5, 0xeef4ff);
    box(5, 0.1, 5, 0, 5.8, 0, 6);
    box(0.1, 4.6, 0.9, -5.8, 2.4, -3, 16, 0xe6f0ff);
    box(0.1, 4.6, 0.9, 5.8, 2.4, -3, 16, 0xfff0dc);
    const t = this.pmrem.fromScene(s, 0.03);
    s.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    return t;
  }

  // ---------------------------------------------------------------- Öffnen, Schließen

  /** body = Element des Handys: daneben bzw. darüber steht die Figur */
  open(body) {
    const { fig, figRig } = this.player;
    if (this.isOpen || !fig?.ready || !figRig) return false;
    if (!this.scene) this.build();
    if (!this.env) { this.env = this.environment(); this.scene.environment = this.env.texture; }
    const r = this.renderer;
    this.body = body;
    this.fig = fig;
    this.saved = { parent: fig.parent, rig: figRig.rig, level: figRig.level, spread: figRig.spread, point: figRig.point, exposure: r.toneMappingExposure, room: roomLight() };
    this.turn.scale.copy(fig.parent.scale);
    figRig.rig = this.rig;
    Object.assign(figRig, { level: 0.5, spread: 0.035, point: 0 });
    this.turn.add(fig);
    setRoomLight(0);
    this.isOpen = true;
    this.fresh = true;
    this.smile = false;
    this.zoom = this.zoomTo = 1;
    this.yaw = -0.5;       // dreht sich beim Öffnen einmal herein
    this.yawTo = 0.42;
    this.touches.clear();
    document.body.classList.add('char-studio');
    // Shader einmal vorab bauen, sonst ruckelt das erste Bild; bis dahin steht nur das Podest da
    if (!this.warm) {
      fig.visible = false;
      const show = () => { fig.visible = true; this.warm = true; };
      Promise.race([r.compileAsync(this.scene, this.camera), new Promise((ok) => setTimeout(ok, 2500))]).then(show, show);
    }
    return true;
  }

  close() {
    if (!this.isOpen) return;
    const { figRig } = this.player;
    const S = this.saved;
    this.isOpen = false;
    this.fig.visible = true;
    S.parent.add(this.fig);
    Object.assign(figRig, { rig: S.rig, level: S.level, spread: S.spread, point: S.point });
    setRoomLight(S.room);
    this.renderer.toneMappingExposure = S.exposure;
    this.renderer.shadowMap.needsUpdate = true;
    document.body.classList.remove('char-studio');
    this.draw(); // hinter dem Handy steht wieder die Welt
  }

  /** Grafikspeicher war weg (iOS): Umgebungslicht beim nächsten Öffnen neu rechnen */
  lost() {
    this.env = null;
    if (this.isOpen) { this.env = this.environment(); this.scene.environment = this.env.texture; }
  }

  view(name) {
    const v = VIEWS[name] || VIEWS.ganz;
    if (v === this.want) return;
    this.want = v;
    this.zoomTo = 1;
    this.pitchTo = v.pitch;
  }

  // ---------------------------------------------------------------- Drehen und Zoomen

  bind(el) {
    const T = this.touches;
    const gap = () => { const [a, b] = [...T.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
    el.addEventListener('pointerdown', (e) => {
      if (!this.isOpen || e.target !== el) return;
      e.preventDefault();
      T.set(e.pointerId, { x: e.clientX, y: e.clientY });
      try { el.setPointerCapture(e.pointerId); } catch { /* egal */ }
      if (T.size === 2) this.pinch = { d: gap(), z: this.zoomTo };
      this.spin = 0;
      this.onTouch?.();
    });
    el.addEventListener('pointermove', (e) => {
      const p = T.get(e.pointerId);
      if (!p || !this.isOpen) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      p.x = e.clientX;
      p.y = e.clientY;
      if (T.size === 2) this.zoomTo = clamp((this.pinch.z * this.pinch.d) / gap(), 0.55, 1.5);
      else if (T.size === 1) {
        this.yawTo += dx * 0.0105;
        this.spin = dx * 0.0105;
        this.pitchTo = clamp(this.pitchTo + dy * 0.003, -0.2, 0.5);
      }
    });
    const up = (e) => {
      if (!T.delete(e.pointerId)) return;
      if (!T.size && Math.abs(this.spin) > 0.03) this.yawTo += clamp(this.spin, -0.12, 0.12) * 7; // Schwung
      this.spin = 0;
    };
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('wheel', (e) => { if (this.isOpen && e.target === el) this.zoomTo = clamp(this.zoomTo * Math.exp(e.deltaY * 0.0012), 0.55, 1.5); }, { passive: true });
  }

  // ---------------------------------------------------------------- Bild

  pose(dt) {
    const { rig } = this;
    this.time += dt;
    const t = this.time;
    const b = Math.sin(t * 1.55); // Atmen
    rig.upper.rotation.set(-0.015 + b * 0.007, Math.sin(t * 0.37) * 0.015, 0);
    rig.head.rotation.set(0.01 - b * 0.006 + Math.sin(t * 0.53) * 0.012, Math.sin(t * 0.41) * 0.045, Math.sin(t * 0.29) * 0.012);
    rig.hips.rotation.set(0, 0, Math.sin(t * 0.33) * 0.006);
    rig.legL.thigh.rotation.set(-0.05, 0.1, 0.02);
    rig.legR.thigh.rotation.set(0.01, -0.1, -0.02);
    rig.legL.knee.rotation.x = 0.07;
    rig.legR.knee.rotation.x = 0.02;
    rig.armL.shoulder.rotation.set(0.04 + b * 0.006, 0, 0.12 + b * 0.006);
    rig.armR.shoulder.rotation.set(0.02 + b * 0.006, 0, -0.12 - b * 0.006);
    rig.armL.elbow.rotation.x = -0.2;
    rig.armR.elbow.rotation.x = -0.24;
    this.fig.frohZiel = this.smile ? 1 : 0;
    this.fig.grip(0.12, 0.12, dt);
    this.fig.animateFace(dt);
  }

  frame(dt) {
    this.onFrame?.(dt);
    this.pose(dt);
    const W = viewW();
    const H = viewH();
    const r = this.body.getBoundingClientRect();
    // freies Feld neben (quer) bzw. über dem Handy (hochkant)
    const side = W > H;
    const fw = Math.max(120, side ? r.left : W);
    const fh = Math.max(120, side ? H : r.top);
    const N = this.now;
    const k = this.fresh ? 1e3 : 7;
    const V = this.want;
    N.y = damp(N.y, V.y, k, dt);
    N.h = damp(N.h, V.h, k, dt);
    N.w = damp(N.w, V.w, k, dt);
    N.cx = damp(N.cx, fw / 2, k, dt);
    N.cy = damp(N.cy, side ? H / 2 : fh / 2 + 6, k, dt);
    this.zoom = damp(this.zoom, this.zoomTo, 10, dt);
    this.yaw = damp(this.yaw, this.yawTo, this.touches.size ? 22 : 6, dt);
    this.pitch = damp(this.pitch, this.pitchTo, 10, dt);
    this.fresh = false;
    this.turn.rotation.y = this.yaw;

    const cam = this.camera;
    const tan = Math.tan((FOV * Math.PI) / 360);
    const d = Math.max((Math.max(N.h / (fh * 0.94), N.w / (fw * 0.94)) * H * this.zoom) / (2 * tan), 0.45);
    // beim Heranzoomen am ganzen Körper zum Oberkörper wandern
    const y = N.y + Math.max(0, 1 - this.zoom) * (N.h > 1 ? 1.35 : 0);
    cam.aspect = W / H;
    cam.position.set(0, y + Math.sin(this.pitch) * d, Math.cos(this.pitch) * d);
    cam.lookAt(0, y, 0);
    cam.setViewOffset(W, H, W / 2 - N.cx, H / 2 - N.cy, W, H);
    this.scene.background.offset.set(0.5 - N.cx / W, N.cy / H - 0.5);
    const R = this.renderer;
    R.toneMappingExposure = 0.82;
    R.shadowMap.needsUpdate = true;
    R.render(this.scene, cam);
  }
}
