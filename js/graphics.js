// Grafik / Performance: setzt die Einstellungen aus dem Menü am Renderer und an der Welt um.
//
//  - Auflösung (Renderskalierung): wie viele Bildpunkte die Grafikkarte pro Bild berechnet
//  - Schatten: Aus / Niedrig / Hoch (Größe der Schattenkarte, weiche oder harte Kanten, Reichweite)
//  - Detailgrad: ab welcher Entfernung Autos, Bäume und Gelände vereinfacht werden
//  - Effekte: Partikelmenge, Licht von Feuer, Scheinwerferkegel bei Nacht
//  - Gras & Pflanzen: Bodenbewuchs rund um die Kamera (Aus / Nah / Weit)
//  - Bildrate begrenzen: 30 / 60 / unbegrenzt
//  - Voreinstellungen (Niedrig / Mittel / Hoch / Ultra) setzen mehrere Regler auf einmal

import * as THREE from 'three';
import { viewW, viewH } from './viewport.js';

export const SHADOW_LEVELS = {
  off: null,
  low: { size: 1024, type: THREE.PCFShadowMap, range: 35 },
  high: { size: 2048, type: THREE.PCFSoftShadowMap, range: 45 },
  // doppelt so feine Schattenkarte, Schatten deutlich weiter um die Kamera
  ultra: { size: 4096, type: THREE.PCFSoftShadowMap, range: 70 },
};

// Detailgrad: Faktor auf die Entfernungen, ab denen vereinfacht wird
export const DETAIL_LEVELS = { low: 0.6, mid: 0.8, high: 1, ultra: 1.5 };

// Gras & Pflanzen: Umkreis in Metern
export const GROUND_COVER = { off: 0, near: 55, far: 95 };

// Voreinstellungen (Kantenglättung und Bildrate bleiben, wie sie sind)
export const PRESETS = {
  low: { renderScale: 70, shadows: 'off', detail: 'low', effects: 'low', groundCover: 'off', viewDistance: 350, trafficDensity: 25, npcDensity: 25 },
  mid: { renderScale: 85, shadows: 'low', detail: 'mid', effects: 'high', groundCover: 'off', viewDistance: 450, trafficDensity: 40, npcDensity: 40 },
  high: { renderScale: 100, shadows: 'high', detail: 'high', effects: 'high', groundCover: 'off', viewDistance: 600, trafficDensity: 50, npcDensity: 50 },
  ultra: { renderScale: 100, shadows: 'ultra', detail: 'ultra', effects: 'high', groundCover: 'far', viewDistance: 1000, trafficDensity: 50, npcDensity: 50 },
};

export class Graphics {
  constructor({ renderer, scene, camera, sun, world, traffic, fx }) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.sun = sun;
    this.world = world;
    this.traffic = traffic;
    this.fx = fx;
    this.scale = 1;
    this.cap = 0;
    this.next = 0;
    this.shadowLevel = 'high';
    this.lightsOn = true;
    this.compileTimer = 0;
  }

  /** Pixeldichte bei 100 % (mehr als 2 bringt auf Handys kaum etwas). */
  get basePixelRatio() {
    return Math.min(window.devicePixelRatio || 1, 2);
  }

  /**
   * Höchste sinnvolle Auflösung in %: auf Handys mit sehr scharfem Display bis zur vollen
   * Displayauflösung (z. B. 3 statt 2), auf normalen Monitoren bis 150 % (wirkt wie Kantenglättung).
   */
  get maxScale() {
    const dpr = window.devicePixelRatio || 1;
    const top = dpr >= 1.5 ? Math.min(dpr, 3) : 1.5;
    return Math.max(100, Math.min(150, Math.floor(((top / this.basePixelRatio) * 100) / 5) * 5));
  }

  /** Größte Schattenkarte, die die Grafikkarte kann. */
  canShadow(level) {
    const L = SHADOW_LEVELS[level];
    return !L || L.size <= this.renderer.capabilities.maxTextureSize;
  }

  /** Bildpunkte, die bei Skalierung pct gezeichnet werden (für die Info im Menü). */
  pixelsAt(pct) {
    const pr = this.basePixelRatio * (pct / 100);
    return [Math.round(viewW() * pr), Math.round(viewH() * pr)];
  }

  setScale(pct) {
    this.scale = Math.min(pct, this.maxScale) / 100;
    this.resize();
  }

  /** Nach Größenänderung des Fensters und bei neuer Skalierung. */
  resize() {
    this.renderer.setPixelRatio(Math.max(0.35, this.basePixelRatio * this.scale));
    this.renderer.setSize(viewW(), viewH(), false);
  }

  setShadows(level) {
    if (!this.canShadow(level)) level = 'high';
    const L = SHADOW_LEVELS[level] === undefined ? SHADOW_LEVELS.high : SHADOW_LEVELS[level];
    const r = this.renderer;
    const sun = this.sun;
    const wasOn = r.shadowMap.enabled;
    const oldType = r.shadowMap.type;
    if (!L) {
      r.shadowMap.enabled = false;
      sun.castShadow = false;
    } else {
      r.shadowMap.enabled = true;
      r.shadowMap.type = L.type;
      sun.castShadow = true;
      if (sun.shadow.mapSize.x !== L.size) {
        sun.shadow.mapSize.set(L.size, L.size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null; // wird in der neuen Größe angelegt
      }
      const sc = sun.shadow.camera;
      sc.left = -L.range; sc.right = L.range; sc.top = L.range; sc.bottom = -L.range;
      sc.updateProjectionMatrix();
    }
    r.shadowMap.needsUpdate = true;
    this.shadowLevel = level;
    // Schatten an/aus oder andere Filterart: die Shader müssen neu übersetzt werden
    if (wasOn !== r.shadowMap.enabled || (L && oldType !== L.type)) this.materialsChanged();
  }

  setDetail(level) {
    const f = DETAIL_LEVELS[level] ?? 1;
    this.world.setDetail(f);
    this.traffic.setLodScale(f);
    // unechte Räume hinter den Fenstern: Reichweite in Metern
    this.world.nightLights.city.setRange({ low: 0, mid: 60, high: 100, ultra: 160 }[level] ?? 100);
  }

  setGroundCover(level) {
    this.world.groundCover.setRadius(GROUND_COVER[level] ?? 0);
  }

  setEffects(level) {
    const low = level === 'low';
    const had = this.lightsOn;
    this.fx.setQuality(low ? 'low' : 'high');
    // Scheinwerferkegel (echtes Licht) des eigenen Autos bei Nacht
    const spot = this.traffic.headSpot;
    if (low && spot.parent) this.scene.remove(spot, spot.target);
    else if (!low && !spot.parent) this.scene.add(spot, spot.target);
    this.lightsOn = !low;
    // andere Zahl an Lichtern: die Shader müssen neu übersetzt werden
    if (had !== this.lightsOn) this.materialsChanged();
  }

  /** Bildrate begrenzen: 0 = unbegrenzt, sonst Bilder pro Sekunde. */
  setFrameCap(fps) {
    this.cap = fps > 0 ? fps : 0;
    this.next = 0;
  }

  /** Am Anfang jedes requestAnimationFrame: true = dieses Bild auslassen. */
  skip(now) {
    if (!this.cap) return false;
    const iv = 1000 / this.cap;
    // etwas Spielraum, weil die Bildwechsel des Displays leicht schwanken
    if (this.next && now < this.next - 3) return true;
    // gleichmäßiger Takt ohne Wegdriften (nach einer Pause neu anfangen)
    this.next = this.next && now - this.next < iv ? this.next + iv : now + iv;
    return false;
  }

  /** Alle Materialien neu übersetzen lassen – im Hintergrund, solange das Menü offen ist. */
  materialsChanged() {
    const seen = new Set();
    this.scene.traverse((o) => {
      const m = o.material;
      if (!m) return;
      for (const mm of Array.isArray(m) ? m : [m]) {
        if (seen.has(mm)) continue;
        seen.add(mm);
        mm.needsUpdate = true;
      }
    });
    // gleich vorbereiten (sonst ruckelt das erste Bild nach dem Schließen des Menüs)
    clearTimeout(this.compileTimer);
    this.compileTimer = setTimeout(() => {
      try {
        const r = this.renderer;
        // parallel im Hintergrund, wenn der Browser das kann – sonst gleich hier (Menü ist offen)
        if (r.compileAsync && r.extensions.has('KHR_parallel_shader_compile')) r.compileAsync(this.scene, this.camera).catch(() => {});
        else r.compile(this.scene, this.camera);
      } catch {
        // egal – dann eben beim ersten Bild
      }
    }, 60);
  }
}
