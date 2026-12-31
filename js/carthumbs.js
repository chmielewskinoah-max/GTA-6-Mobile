import * as THREE from 'three';
import { teileStoff, radStoff } from './raeder.js';
import { reifenStoff } from './reifen.js';
import { altLack, altTeile } from './harlan.js';
import { klarGlas } from './klarglas.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

// Vorschaubilder der Automodelle für das Fahrzeug-Menü (Händler, Garage).
//
// Gezeichnet wird mit dem Renderer des Spiels in eine Ecke der Zeichenfläche, sofort abgeholt
// und danach das Spielbild wieder hergestellt – das passiert im selben Schritt, man sieht davon
// nichts. So braucht es keinen zweiten Grafik-Kontext (auf Handys knapp), und Farben/Tonwerte
// sehen genauso aus wie im Spiel. Fertige Bilder bleiben für die Sitzung im Speicher.

const PARTS = ['paint', 'glass', 'trim', 'lights'];
const OUT_W = 480;
const OUT_H = 300;
const BG_TOP = '#2c3446';
const BG_BOTTOM = '#141821';

export class CarThumbs {
  /**
   * @param restore  zeichnet das Spielbild neu (nach dem Rendern der Vorschaubilder)
   */
  constructor(renderer, traffic, restore) {
    this.renderer = renderer;
    this.traffic = traffic;
    this.restore = restore;
    this.cache = new Map();
    this.scene = null;
    this.dirty = false;
  }

  setup() {
    if (this.scene) return;
    const r = this.renderer;
    const scene = new THREE.Scene();
    // Studio: Raum-Umgebung für Spiegelungen im Lack, dazu Haupt- und Kantenlicht
    const pm = new THREE.PMREMGenerator(r);
    this.envRT = pm.fromScene(new RoomEnvironment(), 0.04);
    pm.dispose();
    scene.environment = this.envRT.texture;
    scene.environmentIntensity = 0.85;
    // Hintergrund: senkrechter Verlauf (passt zu den Karten im Menü)
    const bg = document.createElement('canvas');
    bg.width = 4;
    bg.height = 128;
    const g = bg.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, BG_TOP);
    grad.addColorStop(1, BG_BOTTOM);
    g.fillStyle = grad;
    g.fillRect(0, 0, 4, 128);
    this.bgTex = new THREE.CanvasTexture(bg);
    this.bgTex.colorSpace = THREE.SRGBColorSpace;
    scene.background = this.bgTex;
    scene.add(new THREE.HemisphereLight(0xe8f0ff, 0x30343c, 1.1));
    const key = new THREE.DirectionalLight(0xffffff, 3.2);
    key.position.set(4, 7, 6);
    const rim = new THREE.DirectionalLight(0xbcd2ff, 2.2);
    rim.position.set(-6, 4, -5);
    scene.add(key, rim);
    // weicher Schatten unter dem Auto
    const sh = document.createElement('canvas');
    sh.width = sh.height = 128;
    const s = sh.getContext('2d');
    const rg = s.createRadialGradient(64, 64, 4, 64, 64, 64);
    rg.addColorStop(0, 'rgba(0,0,0,0.85)');
    rg.addColorStop(0.55, 'rgba(0,0,0,0.45)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    s.fillStyle = rg;
    s.fillRect(0, 0, 128, 128);
    this.shadowTex = new THREE.CanvasTexture(sh);
    this.shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false }),
    );
    this.shadow.position.y = 0.01;
    scene.add(this.shadow);
    // Materialkopien (Lack bekommt die Wunschfarbe, keine Instanzfarben)
    const m = this.traffic.mats;
    this.mats = {
      paint: m.paint.clone(),
      glass: klarGlas(m.glass.clone()),
      trim: m.trim.clone(),
      lights: m.lights.clone(),
      wheel: reifenStoff(m.wheel.clone()),
      frencini: teileStoff(),
      frenciniRad: radStoff(),
      harlanLack: altLack(),
      harlanTrim: altTeile(),
    };
    this.mats.lights.color.set(0xffffff);
    this.car = new THREE.Group();
    scene.add(this.car);
    this.camera = new THREE.PerspectiveCamera(26, OUT_W / OUT_H, 0.1, 100);
    this.out = document.createElement('canvas');
    this.out.width = OUT_W;
    this.out.height = OUT_H;
    this.ctx = this.out.getContext('2d');
    this.scene = scene;
  }

  /** Auto eines Modells aufstellen (Räder leicht eingeschlagen). */
  build(type) {
    const t = this.traffic.types[type];
    this.car.clear();
    for (const part of PARTS) this.car.add(new THREE.Mesh(t.hi[part], this.mats[t.stoffe?.[part] || part]));
    if (t.klappe) {
      const k = new THREE.Mesh(t.klappe.geo, this.mats.paint);
      k.position.set(0, t.klappe.y, t.klappe.z);
      this.car.add(k);
    }
    const e = new THREE.Euler();
    t.wheels.forEach((wh, i) => {
      if (t.felgen) {
        const r = t.radsatz.gruppe(wh, i, t.serie, this.mats.frenciniRad, t.reifen, 0.4, 0.32);
        r.position.set(wh.x, wh.r, wh.z);
        this.car.add(r);
        return;
      }
      const w = new THREE.Mesh(t.wheelHi, this.mats.wheel);
      e.set(0.4, wh.front ? 0.32 : 0, 0, 'YXZ');
      w.position.set(wh.x, wh.r, wh.z);
      w.quaternion.setFromEuler(e);
      w.scale.set(wh.w, wh.r, wh.r);
      this.car.add(w);
    });
    this.shadow.scale.set(t.width * 1.9, 1, t.length * 1.35);
    // Kamera schräg von vorne (Front zeigt in +z), Abstand passend zur Größe
    const L = t.length;
    const d = L * 1.42 + 1.3;
    const a = 0.72; // Winkel zur Längsachse
    this.camera.position.set(Math.sin(a) * d, 0.32 * d + 0.4, Math.cos(a) * d);
    this.camera.lookAt(0, 0.5, -0.04 * L);
    this.camera.updateMatrixWorld();
  }

  /** Bild-URL für Modell + Farbe (aus dem Speicher oder neu gezeichnet). */
  get(type, color) {
    const key = `${type}|${color}`;
    const hit = this.cache.get(key);
    if (hit) return hit;
    this.setup();
    const r = this.renderer;
    const canvas = r.domElement;
    const pr = r.getPixelRatio();
    // Bereich in CSS-Pixeln (so groß wie möglich, höchstens so groß wie die Zeichenfläche)
    const size = r.getSize(new THREE.Vector2());
    const w = Math.max(1, Math.min(OUT_W / pr, size.x));
    const h = Math.max(1, Math.min(OUT_H / pr, size.y));
    this.build(type);
    this.mats.paint.color.set(color);
    this.mats.harlanLack.color.set(color);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    const exposure = r.toneMappingExposure;
    const shadowAuto = r.shadowMap.autoUpdate;
    r.toneMappingExposure = 0.85;
    r.shadowMap.autoUpdate = false;
    r.setScissorTest(true);
    r.setViewport(0, 0, w, h);
    r.setScissor(0, 0, w, h);
    r.render(this.scene, this.camera);
    // Bereich unten links abholen (WebGL zählt von unten, das Canvas von oben)
    const dw = Math.round(w * pr);
    const dh = Math.round(h * pr);
    this.ctx.drawImage(canvas, 0, canvas.height - dh, dw, dh, 0, 0, OUT_W, OUT_H);
    r.setScissorTest(false);
    r.setViewport(0, 0, size.x, size.y);
    r.toneMappingExposure = exposure;
    r.shadowMap.autoUpdate = shadowAuto;
    let url = '';
    try {
      url = this.out.toDataURL('image/jpeg', 0.88);
    } catch {
      url = '';
    }
    this.cache.set(key, url);
    this.dirty = true;
    return url;
  }

  /** Nach einer Reihe von Vorschaubildern: Spielbild wieder herstellen. */
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.car?.clear();
    this.restore?.();
  }
}
