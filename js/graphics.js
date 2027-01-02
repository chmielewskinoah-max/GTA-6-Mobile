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
  low: { renderScale: 60, shadows: 'off', detail: 'low', effects: 'low', groundCover: 'off', nachtlicht: 'off', wasser: 'low', viewDistance: 300, trafficDensity: 20, npcDensity: 20 },
  mid: { renderScale: 80, shadows: 'low', detail: 'mid', effects: 'low', groundCover: 'off', nachtlicht: 'on', wasser: 'on', viewDistance: 450, trafficDensity: 35, npcDensity: 35 },
  high: { renderScale: 100, shadows: 'high', detail: 'high', effects: 'high', groundCover: 'off', nachtlicht: 'on', wasser: 'on', viewDistance: 600, trafficDensity: 50, npcDensity: 50 },
  ultra: { renderScale: 100, shadows: 'ultra', detail: 'ultra', effects: 'high', groundCover: 'far', nachtlicht: 'ultra', wasser: 'ultra', viewDistance: 1000, trafficDensity: 50, npcDensity: 50 },
};

// iPads mit der Anzeige „Mehr Fläche“ melden mehr Bildpunkte, als das Display hat (3180 statt 2752 beim 13-Zoll-iPad),
// und iPadOS rechnet das Bild danach wieder herunter. Lange Kante der echten Displays:
const IPAD = [2048, 2160, 2224, 2266, 2360, 2388, 2420, 2732, 2752];

/** Anteil der gemeldeten Bildpunkte, die das Display wirklich zeigen kann (sonst 1). */
export function displayAnteil(touch = navigator.maxTouchPoints, ua = navigator.userAgent, w = screen.width, h = screen.height, dpr = window.devicePixelRatio) {
  if (!(touch > 1) || !/Mac|iPad/.test(ua)) return 1;
  const lang = Math.max(w, h) * dpr;
  if (IPAD.some((n) => Math.abs(n - lang) <= 4)) return 1;
  const echt = IPAD.map((n) => n / lang).filter((f) => Math.abs(f - 0.86) < 0.018);
  return echt.length ? Math.max(...echt) : 1;
}

// Auflösung automatisch anpassen: Stufen, wenn die Bildrate nicht reicht
const STUFEN = [1, 0.92, 0.85, 0.78];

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
    this.auto = { an: false, stufe: 0, last: 0, sum: 0, n: 0, langsam: 0, gut: 0, warte: 0, pause: 24, probe: null };
    this.shadowLevel = 'high';
    this.lightsOn = true;
    this.compileTimer = 0;
  }

  /** Pixeldichte bei 100 % (mehr als 2 bringt auf Handys kaum etwas). */
  get basePixelRatio() {
    return Math.min(window.devicePixelRatio || 1, 2) * displayAnteil();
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
    this.renderer.setPixelRatio(Math.max(0.35, this.basePixelRatio * this.scale * STUFEN[this.auto.stufe]));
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
    this.fx.setQuality(level === 'low' ? 'low' : 'high');
    this.effects = level;
    this.spot();
  }

  /** Nachtlicht: 'off' | 'on' | 'ultra' (nachtlicht.js) */
  setNachtlicht(v) {
    this.world.nachtlicht.setStufe(v);
    this.spot();
  }

  /** Scheinwerferkegel (echtes Licht) des eigenen Autos: nur ohne Lichtkarte, die leuchtet sonst für alle Autos */
  spot() {
    const low = this.effects === 'low' || this.world.nachtlicht.an;
    const had = this.lightsOn;
    const spot = this.traffic.headSpot;
    if (low && spot.parent) this.scene.remove(spot, spot.target);
    else if (!low && !spot.parent) this.scene.add(spot, spot.target);
    this.lightsOn = !low;
    // andere Zahl an Lichtern: die Shader müssen neu übersetzt werden
    if (had !== this.lightsOn) this.materialsChanged();
  }

  // ---------- Auflösung automatisch anpassen

  /** Gerade gerechnete Auflösung in % der eingestellten */
  get autoPct() { return Math.round(STUFEN[this.auto.stufe] * 100); }

  setAuto(an) {
    const A = this.auto;
    A.an = an;
    A.sum = A.n = A.langsam = A.gut = A.warte = 0;
    A.probe = null;
    if (!an && A.stufe) { A.stufe = 0; this.resize(); }
  }

  /**
   * Einmal je gezeichnetem Bild. Ist es länger als drei Sekunden zu langsam, wird eine Stufe gröber gerechnet. Bringt das
   * nichts (der Prozessor bremst, nicht die Grafik), geht es sofort zurück; läuft es wieder flüssig, nach einer Weile auch.
   */
  takt(now) {
    const A = this.auto;
    const d = now - A.last;
    A.last = now;
    if (!A.an || !(d > 0 && d < 200)) return;
    A.sum += d;
    if (++A.n < 20 || A.sum < 1500) return;
    const ms = A.sum / A.n;
    A.sum = A.n = 0;
    if (A.warte > 0) { A.warte--; return; }
    const ziel = 1000 / Math.min(this.cap || 60, 60);
    if (A.probe) {
      const half = ms < A.probe * 0.96;
      A.probe = null;
      if (!half) { A.warte = 40; return this.stufe(A.stufe - 1); }
    }
    A.langsam = ms > ziel * 1.18 ? A.langsam + 1 : 0;
    A.gut = ms < ziel * 1.05 ? A.gut + 1 : 0;
    if (A.langsam >= 2 && A.stufe < STUFEN.length - 1) {
      if (A.gerade) A.pause = Math.min(160, A.pause * 2); // eben erst schärfer gestellt: nächstes Mal länger warten
      A.probe = ms;
      this.stufe(A.stufe + 1);
    } else if (A.stufe && A.gut >= A.pause) {
      this.stufe(A.stufe - 1);
      A.gerade = 8;
    } else if (A.gerade) A.gerade--;
  }

  stufe(s) {
    const A = this.auto;
    A.stufe = Math.max(0, s);
    A.langsam = A.gut = A.gerade = 0;
    this.resize();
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
