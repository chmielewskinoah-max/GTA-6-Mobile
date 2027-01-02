// Große Karte: Vollbild, Norden oben, mit Finger/Maus verschieben und zoomen.
//
// Zeichnet mit denselben Kartendaten wie die Minimap (Bodenfarbe + Kachel-Renderer), nur in
// eigenen Kacheln mit drei Detailstufen. Gebiete, die man noch nicht gesehen hat, liegen unter
// grauem Nebel; Symbole und Ortsnamen erscheinen erst, wenn man dort war.
// Solange die Karte offen ist, ist das Spiel pausiert.

import { WORLD } from './layout.js';
import { MAP_CONST, drawBlip, leer } from './minimap.js';
import { EXPLORE_CELL, EXPLORE_W, EXPLORE_H } from './explore.js';
import { drawWaypoint, fmtDist, ROUTE_COLOR, ROUTE_EDGE } from './navi.js';

const { BASE_M, BW, BH, PAD_M } = MAP_CONST;
const WW = WORLD.x1 - WORLD.x0;
const WH = WORLD.z1 - WORLD.z0;
const VOID = '#1b2026';

// Kachel-Detailstufen: grob für die Übersicht, feiner beim Hineinzoomen (ppm = Pixel pro Meter)
const LEVELS = [
  { size: 1000, ppm: 0.4 },
  { size: 400, ppm: 1.1 },
  { size: 200, ppm: 2.6 },
];
const MAX_ZOOM = 1.6;     // CSS-Pixel pro Meter (ganz nah)
const OPEN_ZOOM = 0.6;    // höchstens so nah beim ersten Öffnen
const FOG_RES = 2;        // Nebelbild: Pixel pro Erkundungszelle
const FOG_M = EXPLORE_CELL / FOG_RES;

// Ortsnamen (erscheinen, sobald man dort war)
const PLACES = [
  { name: 'Innenstadt', x: 232, z: -20, big: true },
  { name: 'Altstadt', x: 60, z: 236, big: true },
  { name: 'Villenhügel', x: 200, z: -540, big: true },
  { name: 'Nordhang', x: 230, z: -350 },
  { name: 'Strandviertel', x: 505, z: -60 },
  { name: 'Hafen', x: 610, z: 400 },
  { name: 'Weststadt', x: -120, z: 20 },
  { name: 'Fabrikviertel', x: 330, z: 300 },
  { name: 'Flugplatz', x: -1040, z: 300, big: true },
  { name: 'Skidorf', x: -1732, z: 40, big: true },
  { name: 'Vorstadt', x: -348, z: -86 },
  { name: 'Bauernhof', x: -650, z: -250 },
  { name: 'Windpark', x: -740, z: -830 },
  { name: 'Gipfel', x: -2922, z: -95 },
];

const LEGEND = [
  ['repair', 'Werkstatt'],
  ['dealer', 'Autohaus'],
  ['gas', 'Tankstelle'],
  ['food', 'Essen'],
  ['coffee', 'Café'],
  ['gun', 'Waffenladen'],
  ['ski', 'Sporthaus (Ski)'],
  ['home', 'Eigene Wohnung'],
  ['car', 'Dein Auto'],
];

const BLIP_NAMES = Object.fromEntries(LEGEND);

export class BigMap {
  constructor({ minimap, explore, player, carCtl, garage, navi, spawnPoint, survival, onOpen, onClose }) {
    this.mm = minimap;
    this.navi = navi;
    this.spawn = spawnPoint;
    this.survival = survival;
    this.explore = explore;
    this.player = player;
    this.carCtl = carCtl;
    this.garage = garage;
    this.onOpen = onOpen;
    this.onClose = onClose;

    this.el = document.getElementById('bigmap');
    this.canvas = this.el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.statEl = this.el.querySelector('#bm-explored');
    // Auswahl nach dem Antippen (Ziel / Spawnpunkt) und kurze Meldungen
    this.pickEl = this.el.querySelector('.bm-pick');
    this.pickPt = null;
    this.toastEl = this.el.querySelector('.bm-toast');

    this.isOpen = false;
    this.cx = 0;
    this.cz = 0;
    this.zoom = 0;      // CSS-Pixel pro Meter (0 = noch nie geöffnet)
    this.minZoom = 0.1;
    this.w = 1;
    this.h = 1;
    this.dpr = 1;
    this.dirty = true;
    this.anim = null;
    this.pause = 0; // so lange keine Kacheln bauen (ms)

    // Kacheln je Detailstufe (Schlüssel j * n + i)
    this.levels = LEVELS.map((L) => ({ ...L, nx: Math.ceil(WW / L.size), nz: Math.ceil(WH / L.size), tiles: new Map() }));
    this.pool = [];
    for (const p of minimap.world.city?.houses.live.places || []) if (p.id !== 'hafen' && p.id !== 'strand' && !PLACES.some((q) => q.name === p.name)) PLACES.push({ name: p.name, x: p.x, z: p.z, small: true });

    // Nebel: Erkundung weichgezeichnet, grau mit leichter Struktur
    this.fog = document.createElement('canvas');
    this.fog.width = EXPLORE_W * FOG_RES;
    this.fog.height = EXPLORE_H * FOG_RES;
    this.fogCtx = this.fog.getContext('2d', { willReadFrequently: true }); // bleibt im Hauptspeicher (siehe minimap.js)
    this.fogVersion = -1;

    // fertig gerechnete Bodenfarbe -> betroffene Kacheln neu zeichnen
    minimap.onBaseBlock = (x0, z0, x1, z1) => {
      for (const L of this.levels) {
        for (const t of L.tiles.values()) {
          if (t.x0 < x1 && t.x0 + L.size > x0 && t.z0 < z1 && t.z0 + L.size > z0) t.stale = true;
        }
      }
    };

    this.loop = this.loop.bind(this);
    this.bindUI();
  }

  // ======================================================== Öffnen / Schließen
  open() {
    if (this.isOpen) return;
    this.isOpen = true;
    this.pruefen();
    this.el.classList.remove('hidden');
    this.onOpen?.();
    this.resize();
    const p = this.player.position;
    this.cx = p.x;
    this.cz = p.z;
    if (!this.zoom) this.zoom = this.fitZoom(p.x, p.z);
    this.zoom = Math.max(this.minZoom, Math.min(MAX_ZOOM, this.zoom));
    this.clampView();
    this.updateFog();
    const pct = this.explore.fraction * 100;
    this.statEl.textContent = `${pct < 10 ? pct.toFixed(1).replace('.', ',') : Math.round(pct)} % entdeckt`;
    this.routeInfo();
    this.dirty = true;
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(this.loop);
  }

  /** Verlorene Bilder (iOS bei knappem Speicher) neu malen – sonst bliebe die Karte schwarz, bis man hineinzoomt. */
  pruefen() {
    const alle = this.mm.pruefen();
    for (const L of this.levels) {
      for (const [k, t] of L.tiles) {
        if (!alle && !leer(t.canvas)) continue;
        this.release(t.canvas);
        L.tiles.delete(k);
      }
    }
    if (this.fogImg) this.fogCtx.putImageData(this.fogImg, 0, 0);
    for (const [cv, draw] of this.legende || []) {
      cv.width = cv.height; // leeren
      draw(cv.getContext('2d'), cv.width);
    }
    this.dirty = true;
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    cancelAnimationFrame(this.raf);
    this.closePick();
    this.el.classList.add('hidden');
    this.pointers.clear();
    this.anim = null;
    // feine Kacheln freigeben (Speicher) – die Übersicht bleibt für das nächste Öffnen
    for (let l = 1; l < this.levels.length; l++) {
      for (const t of this.levels[l].tiles.values()) this.release(t.canvas);
      this.levels[l].tiles.clear();
    }
    for (const c of this.pool) this.release(c);
    this.pool.length = 0;
    this.onClose?.();
  }

  toggle() {
    if (this.isOpen) this.close();
    else this.open();
  }

  /** Zoom beim ersten Öffnen: alles Entdeckte um den Spieler herum soll draufpassen. */
  fitZoom(px, pz) {
    const b = this.explore.bounds();
    if (!b) return OPEN_ZOOM;
    const dx = Math.max(px - b.x0, b.x1 - px) + 80;
    const dz = Math.max(pz - b.z0, b.z1 - pz) + 80;
    return Math.max(this.minZoom, Math.min(OPEN_ZOOM, this.w / (2 * dx), this.h / (2 * dz)));
  }

  resize() {
    const w = Math.max(1, this.el.clientWidth || window.innerWidth);
    const h = Math.max(1, this.el.clientHeight || window.innerHeight);
    let dpr = Math.min(window.devicePixelRatio || 1, 2);
    // sehr große Bildschirme: Pixelzahl begrenzen
    const maxPx = 4.5e6;
    if (w * h * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (w * h));
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    const cw = Math.round(w * dpr);
    const ch = Math.round(h * dpr);
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    this.minZoom = Math.min(w / WW, h / WH) * 0.96;
    // Abstand zu abgerundeten Ecken / Kerbe (env(safe-area-inset-*))
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;visibility:hidden;padding:0 env(safe-area-inset-right) env(safe-area-inset-bottom) 0';
    document.body.appendChild(probe);
    const cs = getComputedStyle(probe);
    this.safeR = parseFloat(cs.paddingRight) || 0;
    this.safeB = parseFloat(cs.paddingBottom) || 0;
    probe.remove();
    this.dirty = true;
  }

  /** Ansicht innerhalb der Welt halten. */
  clampView() {
    this.zoom = Math.max(this.minZoom, Math.min(MAX_ZOOM, this.zoom));
    const vw = this.w / this.zoom;
    const vh = this.h / this.zoom;
    const cxMid = (WORLD.x0 + WORLD.x1) / 2;
    const czMid = (WORLD.z0 + WORLD.z1) / 2;
    this.cx = vw >= WW ? cxMid : Math.max(WORLD.x0 + vw / 2, Math.min(WORLD.x1 - vw / 2, this.cx));
    this.cz = vh >= WH ? czMid : Math.max(WORLD.z0 + vh / 2, Math.min(WORLD.z1 - vh / 2, this.cz));
  }

  // ======================================================== Bedienung
  bindUI() {
    const c = this.canvas;
    this.pointers = new Map();
    this.lastTap = null;
    let pinch = null;

    const local = (e) => {
      const r = c.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    const pinchState = () => {
      const [a, b] = [...this.pointers.values()];
      return { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2 };
    };

    c.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      try { c.setPointerCapture(e.pointerId); } catch { /* egal */ }
      const [x, y] = local(e);
      this.pointers.set(e.pointerId, { x, y, sx: x, sy: y, t: performance.now(), hadPick: !!this.pickPt });
      this.anim = null;
      pinch = this.pointers.size >= 2 ? pinchState() : null;
      c.classList.add('drag');
    });
    c.addEventListener('pointermove', (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      const [x, y] = local(e);
      if (this.pointers.size === 1) {
        this.cx -= (x - p.x) / this.zoom;
        this.cz -= (y - p.y) / this.zoom;
        p.x = x;
        p.y = y;
      } else {
        p.x = x;
        p.y = y;
        const now = pinchState();
        if (pinch) {
          // Punkt unter der Fingermitte festhalten, Abstand der Finger = Zoom
          const wx = this.cx + (pinch.mx - this.w / 2) / this.zoom;
          const wz = this.cz + (pinch.my - this.h / 2) / this.zoom;
          this.zoom = Math.max(this.minZoom, Math.min(MAX_ZOOM, this.zoom * (now.d / pinch.d)));
          this.cx = wx - (now.mx - this.w / 2) / this.zoom;
          this.cz = wz - (now.my - this.h / 2) / this.zoom;
        }
        pinch = now;
      }
      this.clampView();
      this.dirty = true;
    });
    const up = (e) => {
      const p = this.pointers.get(e.pointerId);
      if (!p) return;
      this.pointers.delete(e.pointerId);
      pinch = this.pointers.size >= 2 ? pinchState() : null;
      if (!this.pointers.size) c.classList.remove('drag');
      // Doppeltippen: hineinzoomen
      if (e.type !== 'pointerup') return;
      const now = performance.now();
      const moved = Math.hypot(p.x - p.sx, p.y - p.sy);
      if (moved > 10 || now - p.t > 350) { this.lastTap = null; return; }
      // einfaches Tippen: Ziel setzen (kurz warten – es könnte ein Doppeltippen werden)
      const lt = this.lastTap;
      clearTimeout(this.tapTimer);
      if (lt && now - lt.t < 350 && Math.hypot(lt.x - p.x, lt.y - p.y) < 40) {
        this.lastTap = null;
        this.zoomTo(this.zoom * 2, p.x, p.y);
      } else {
        this.lastTap = { t: now, x: p.x, y: p.y };
        this.tapTimer = setTimeout(() => {
          this.lastTap = null;
          if (!this.isOpen) return;
          // offene Auswahl: Tippen daneben schließt sie nur
          if (p.hadPick) this.closePick();
          else this.pick(p.x, p.y);
        }, 300);
      }
    };
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) c.addEventListener(ev, up);
    c.addEventListener('wheel', (e) => {
      e.preventDefault();
      const [x, y] = local(e);
      const f = Math.exp(-Math.max(-300, Math.min(300, e.deltaY * (e.deltaMode === 1 ? 33 : 1))) * 0.0018);
      const wx = this.cx + (x - this.w / 2) / this.zoom;
      const wz = this.cz + (y - this.h / 2) / this.zoom;
      this.anim = null;
      this.zoom = Math.max(this.minZoom, Math.min(MAX_ZOOM, this.zoom * f));
      this.cx = wx - (x - this.w / 2) / this.zoom;
      this.cz = wz - (y - this.h / 2) / this.zoom;
      this.clampView();
      this.dirty = true;
    }, { passive: false });
    c.addEventListener('contextmenu', (e) => e.preventDefault());

    // Knöpfe
    const on = (sel, fn) => this.el.querySelector(sel)?.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
    on('.bm-close', () => this.close());
    on('[data-pick="target"]', () => this.pickTarget());
    on('[data-pick="spawn"]', () => this.pickSpawn());
    this.pickEl?.addEventListener('pointerdown', (e) => e.stopPropagation());
    on('.bm-route-x', () => {
      this.navi?.clear();
      this.routeInfo();
      this.dirty = true;
    });
    on('[data-bm="in"]', () => this.zoomBy(1.8));
    on('[data-bm="out"]', () => this.zoomBy(1 / 1.8));
    on('[data-bm="me"]', () => {
      const p = this.player.position;
      this.animateTo(p.x, p.z, Math.max(this.zoom, 0.55));
    });

    // Legende: dieselben Symbole wie auf der Karte
    const leg = this.el.querySelector('.bm-legend');
    if (leg) {
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      this.legende = [];
      const mk = (draw, label) => {
        const s = document.createElement('span');
        const cv = document.createElement('canvas');
        cv.width = cv.height = Math.round(18 * dpr);
        this.legende.push([cv, draw]); // gemalt wird beim Öffnen
        s.append(cv, label);
        leg.append(s);
      };
      for (const [type, label] of LEGEND) mk((g, n) => drawBlip(g, type, n / 2, n / 2, n * 0.42), label);
      mk((g, n) => drawBlip(g, 'spawn', n / 2, n / 2, n * 0.42), 'Spawnpunkt');
      mk((g, n) => drawArrow(g, n / 2, n / 2, 0, n * 0.36, n / 18), 'Du');
    }

    window.addEventListener('resize', () => {
      if (!this.isOpen) return;
      this.resize();
      this.clampView();
    });
  }

  // ======================================================== Wegpunkt und Spawnpunkt
  /**
   * Was liegt unter dem Bildschirmpunkt (sx, sy)? In der Nähe eines Symbols, des eigenen Autos oder
   * eines Ortsnamens dieses Ziel (nur Entdecktes), sonst genau die Stelle als Wegpunkt.
   */
  resolve(sx, sy) {
    let best = null;
    let bd = 24;
    // kind: 'blip' (Symbol), 'car' (eigenes Auto), 'place' (Ortsname)
    const consider = (x, z, name, r, kind) => {
      const [px, py] = this.toScreen(x, z);
      const d = Math.hypot(px - sx, py - sy);
      if (d < Math.min(bd, r)) { bd = d; best = { x, z, name, kind }; }
    };
    for (const bl of this.mm.blips) {
      if (this.explore.known(bl.x, bl.z)) consider(bl.x, bl.z, bl.name || BLIP_NAMES[bl.type] || 'Ziel', 24, 'blip');
    }
    const out = this.garage?.outVehicle?.();
    const pc = out && out.status === 'out' ? this.garage.carOf(out) : null;
    if (pc && pc.parked !== false && this.carCtl.car !== pc) consider(pc.x, pc.z, 'Dein Auto', 24, 'car');
    if (!best) for (const pl of PLACES) if (this.explore.known(pl.x, pl.z)) consider(pl.x, pl.z, pl.name, 30, 'place');
    const wx = this.cx + (sx - this.w / 2) / this.zoom;
    const wz = this.cz + (sy - this.h / 2) / this.zoom;
    return { best, x: wx, z: wz };
  }

  /** Bildschirmpunkt (CSS-Pixel) eines Weltpunkts. */
  toScreen(x, z) {
    return [(x - this.cx) * this.zoom + this.w / 2, (z - this.cz) * this.zoom + this.h / 2];
  }

  /** Antippen (Bildschirmpunkt sx, sy) = Ziel setzen; auf den Wegpunkt = entfernen. */
  tap(sx, sy) {
    const nv = this.navi;
    if (!nv) return;
    const T = nv.target;
    if (T) {
      const [tx, ty] = this.toScreen(T.x, T.z);
      if (Math.hypot(tx - sx, ty - sy) < 24) {
        nv.clear();
        this.routeInfo();
        this.dirty = true;
        return;
      }
    }
    const r = this.resolve(sx, sy);
    const t = r.best || { x: r.x, z: r.z, name: 'Wegpunkt' };
    nv.setTarget(t.x, t.z, t.name, this.player.position);
    this.routeInfo();
    this.dirty = true;
  }

  /**
   * Antippen auf der Karte: kleine Auswahl an der Stelle – „Ziel hierhin“ oder „Spawnpunkt hier“
   * (nur wo man schon war). Auf den Wegpunkt = Ziel entfernen, auf den eigenen Spawnpunkt = Auswahl
   * mit „Spawnpunkt entfernen“ (zurück zum Skidorf).
   */
  pick(sx, sy) {
    const T = this.navi?.target;
    if (T) {
      const [tx, ty] = this.toScreen(T.x, T.z);
      if (Math.hypot(tx - sx, ty - sy) < 24) {
        this.tap(sx, sy);
        return;
      }
    }
    if (!this.pickEl) {
      this.tap(sx, sy);
      return;
    }
    const sp = this.spawn;
    const r = this.resolve(sx, sy);
    // Ziel: Symbol/Ort oder genau die Stelle
    const tgt = r.best || { x: r.x, z: r.z, name: 'Wegpunkt' };
    // Spawnpunkt: genau die Stelle bzw. der Ort/das Symbol (nicht das eigene Auto – das fährt weg).
    // Name: der Ort (Ortsname angetippt oder der nächste in der Nähe), nicht „Essen“ o. Ä.
    const base = r.best && r.best.kind !== 'car' ? { ...r.best } : { x: r.x, z: r.z, name: null };
    if (base.kind === 'blip') base.name = null;
    let onSpawn = false;
    if (sp) {
      const [px, py] = this.toScreen(sp.point.x, sp.point.z);
      onSpawn = Math.hypot(px - sx, py - sy) < 22;
    }
    const known = this.explore.known(base.x, base.z);
    const spawnName = base.name || this.nearName(base.x, base.z);
    this.pickPt = { x: onSpawn ? sp.point.x : tgt.x, z: onSpawn ? sp.point.z : tgt.z, tgt, spawn: { x: base.x, z: base.z, name: spawnName }, onSpawn };
    const el = this.pickEl;
    el.querySelector('.bm-pick-name').textContent = onSpawn ? `Spawnpunkt · ${sp.point.name}` : r.best ? r.best.name : known ? spawnName : 'Unerkundet';
    const btn = el.querySelector('[data-pick="spawn"]');
    const note = el.querySelector('.bm-pick-note');
    btn.classList.toggle('reset', onSpawn && !!sp?.custom);
    if (onSpawn) {
      btn.textContent = sp.custom ? 'Spawnpunkt entfernen' : 'Spawnpunkt hier';
      btn.disabled = !sp.custom;
      note.textContent = sp.custom ? 'Danach spawnst du wieder im Skidorf.' : 'Standard-Spawnpunkt – tippe woanders hin, um einen eigenen zu setzen.';
    } else {
      btn.textContent = 'Spawnpunkt hier';
      btn.disabled = !known || !sp;
      note.textContent = known ? '' : 'Noch nicht erkundet – Spawnpunkte gehen nur, wo du schon warst.';
    }
    el.classList.remove('hidden');
    this.placePick();
    this.dirty = true;
  }

  /** Name für einen Spawnpunkt: nächster entdeckter Ort in der Nähe. */
  nearName(x, z) {
    let best = null;
    let bd = 450;
    for (const pl of PLACES) {
      const d = Math.hypot(pl.x - x, pl.z - z);
      if (d < bd && this.explore.known(pl.x, pl.z)) { bd = d; best = pl; }
    }
    return best ? (bd < 120 ? best.name : `Bei ${best.name}`) : 'Eigener Punkt';
  }

  pickTarget() {
    const P = this.pickPt;
    if (!P) return;
    this.closePick();
    this.navi?.setTarget(P.tgt.x, P.tgt.z, P.tgt.name, this.player.position);
    this.routeInfo();
    this.dirty = true;
  }

  pickSpawn() {
    const P = this.pickPt;
    const sp = this.spawn;
    if (!P || !sp) return;
    this.closePick();
    if (P.onSpawn) {
      if (!sp.custom) return;
      sp.reset();
      this.toast(`Spawnpunkt entfernt – du spawnst wieder im ${sp.point.name}`);
      this.dirty = true;
      return;
    }
    if (!this.explore.known(P.spawn.x, P.spawn.z)) return;
    // freie Stelle am Boden in der Nähe (nicht im Wasser, in Wänden oder Gebäuden)
    const spot = this.survival ? this.survival.spawnSpotNear(P.spawn.x, P.spawn.z) : { x: P.spawn.x, z: P.spawn.z };
    if (!spot || Math.hypot(spot.x - P.spawn.x, spot.z - P.spawn.z) > 60) {
      this.toast('Hier ist kein Platz zum Spawnen – such dir eine andere Stelle');
      return;
    }
    sp.set(spot.x, spot.z, P.spawn.name);
    this.toast(`Spawnpunkt gesetzt: ${P.spawn.name} – hier startest du ab jetzt`);
    this.dirty = true;
  }

  closePick() {
    if (!this.pickPt && this.pickEl?.classList.contains('hidden')) return;
    this.pickPt = null;
    this.pickEl?.classList.add('hidden');
    this.dirty = true;
  }

  /** Auswahl an ihre Stelle auf der Karte hängen (über dem Punkt, sonst darunter). */
  placePick() {
    const P = this.pickPt;
    const el = this.pickEl;
    if (!P || !el) return;
    const [sx, sy] = this.toScreen(P.x, P.z);
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const m = 10;
    const x = Math.max(m, Math.min(this.w - w - 64, sx - w / 2));
    let y = sy - h - 18;
    if (y < 64) y = sy + 18;
    y = Math.max(m, Math.min(this.h - h - m, y));
    el.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
  }

  /** Kurze Meldung oben in der Karte. */
  toast(text) {
    const el = this.toastEl;
    if (!el) return;
    el.textContent = text;
    el.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => el.classList.add('hidden'), 2600);
  }

  /** Ziel und Entfernung oben in der Karte. */
  routeInfo() {
    const box = this.el.querySelector('.bm-route');
    if (!box) return;
    const T = this.navi?.target;
    box.classList.toggle('on', !!T);
    box.querySelector('.bm-route-text').textContent = T
      ? `${T.name} · ${fmtDist(this.navi.remaining || Math.hypot(T.x - this.player.position.x, T.z - this.player.position.z))}`
      : 'Tippe auf die Karte, um ein Ziel zu setzen';
    box.querySelector('.bm-route-x').classList.toggle('hidden', !T);
  }

  /** Tastatur (nur wenn offen): + / − zoomen, Pfeile verschieben. */
  key(code) {
    const step = 120 / this.zoom;
    if (code === 'Equal' || code === 'NumpadAdd' || code === 'BracketRight') this.zoomBy(1.8);
    else if (code === 'Minus' || code === 'NumpadSubtract' || code === 'Slash') this.zoomBy(1 / 1.8);
    else if (code === 'ArrowLeft' || code === 'KeyA') this.animateTo(this.cx - step, this.cz, this.zoom);
    else if (code === 'ArrowRight' || code === 'KeyD') this.animateTo(this.cx + step, this.cz, this.zoom);
    else if (code === 'ArrowUp' || code === 'KeyW') this.animateTo(this.cx, this.cz - step, this.zoom);
    else if (code === 'ArrowDown' || code === 'KeyS') this.animateTo(this.cx, this.cz + step, this.zoom);
  }

  zoomBy(f) {
    const base = this.anim ? this.anim.z1 : this.zoom;
    this.zoomTo(base * f, this.w / 2, this.h / 2);
  }

  /** Weich zoomen, wobei der Punkt (sx, sy) auf dem Bildschirm stehen bleibt. */
  zoomTo(z, sx, sy) {
    const z1 = Math.max(this.minZoom, Math.min(MAX_ZOOM, z));
    const wx = this.cx + (sx - this.w / 2) / this.zoom;
    const wz = this.cz + (sy - this.h / 2) / this.zoom;
    this.animateTo(wx - (sx - this.w / 2) / z1, wz - (sy - this.h / 2) / z1, z1);
  }

  animateTo(cx, cz, zoom) {
    this.anim = { t: 0, x0: this.cx, z0: this.cz, k0: this.zoom, x1: cx, z1v: cz, z1: Math.max(this.minZoom, Math.min(MAX_ZOOM, zoom)) };
    this.dirty = true;
  }

  // ======================================================== pro Bild
  loop(now) {
    if (!this.isOpen) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - (this.lastNow || now)) / 1000);
    this.lastNow = now;
    if (this.anim) {
      const a = this.anim;
      a.t = Math.min(1, a.t + dt / 0.22);
      const e = 1 - (1 - a.t) ** 3;
      // Zoom logarithmisch überblenden (wirkt gleichmäßig)
      this.zoom = a.k0 * (a.z1 / a.k0) ** e;
      this.cx = a.x0 + (a.x1 - a.x0) * e;
      this.cz = a.z0 + (a.z1v - a.z0) * e;
      this.clampView();
      if (a.t >= 1) this.anim = null;
      this.dirty = true;
    }
    this.work();
    if (this.dirty) {
      this.dirty = false;
      this.draw();
    }
  }

  /** Aktuelle Detailstufe: die gröbste, die noch scharf genug ist. */
  levelFor(k) {
    for (let l = 0; l < this.levels.length; l++) if (this.levels[l].ppm * 1.3 >= k) return l;
    return this.levels.length - 1;
  }

  /** Sichtbarer Bereich in Weltkoordinaten (mit Rand). */
  view(margin = 0) {
    const hw = this.w / 2 / this.zoom + margin;
    const hh = this.h / 2 / this.zoom + margin;
    return { x0: this.cx - hw, x1: this.cx + hw, z0: this.cz - hh, z1: this.cz + hh };
  }

  /** Kacheln und Bodenfarbe im Hintergrund weiterbauen – das Sichtbare zuerst. */
  work() {
    const t0 = performance.now();
    const v = this.view();
    const lvl = this.levelFor(this.zoom * this.dpr);
    const ex = this.explore;

    // Bodenfarbe: entdeckte Gebiete im Bild zuerst
    if (this.mm.blocksLeft > 0) {
      const prefer = (x0, z0, x1, z1) => x1 > v.x0 && x0 < v.x1 && z1 > v.z0 && z0 < v.z1 && ex.anyKnown(x0, z0, x1, z1);
      this.mm.work(4, this.cx, this.cz, 4, prefer);
    }

    // Kacheln: fehlende der aktuellen Stufe, dann die der Übersicht, dann veraltete
    const jobs = [];
    const add = (l) => {
      const L = this.levels[l];
      const i0 = Math.max(0, Math.floor((v.x0 - WORLD.x0) / L.size));
      const i1 = Math.min(L.nx - 1, Math.floor((v.x1 - WORLD.x0) / L.size));
      const j0 = Math.max(0, Math.floor((v.z0 - WORLD.z0) / L.size));
      const j1 = Math.min(L.nz - 1, Math.floor((v.z1 - WORLD.z0) / L.size));
      for (let j = j0; j <= j1; j++) {
        for (let i = i0; i <= i1; i++) {
          const t = L.tiles.get(j * L.nx + i);
          if (t && !t.stale) continue;
          const x0 = WORLD.x0 + i * L.size;
          const z0 = WORLD.z0 + j * L.size;
          if (!ex.anyKnown(x0, z0, x0 + L.size, z0 + L.size)) continue; // liegt ganz im Nebel
          const d = Math.hypot(x0 + L.size / 2 - this.cx, z0 + L.size / 2 - this.cz);
          // Reihenfolge: fehlende vor veralteten, feine Stufe vor Übersicht, nahe zuerst
          jobs.push({ l, i, j, t, pri: (t ? 2 : l === lvl ? 0 : 1) * 1e6 + d });
        }
      }
    };
    add(lvl);
    if (lvl > 0) add(0);
    if (!jobs.length || t0 < this.pause) return;
    jobs.sort((a, b) => a.pri - b.pri);
    const budget = this.anim || this.pointers.size ? 7 : 12;
    let n = 0;
    for (const jb of jobs) {
      if (n && performance.now() - t0 > budget) break;
      // veraltete nicht dauernd neu zeichnen (die Bodenfarbe wird Stück für Stück fertig)
      if (jb.t && performance.now() - jb.t.at < 600) continue;
      this.buildTile(jb.l, jb.i, jb.j);
      n++;
    }
    if (n) this.dirty = true;
  }

  buildTile(l, i, j) {
    const L = this.levels[l];
    const k = j * L.nx + i;
    let t = L.tiles.get(k);
    if (!t) {
      // fein: höchstens so viele, wie ungefähr ins Bild passen (+ etwas Vorrat)
      if (l > 0) {
        const fit = (Math.ceil(this.w / this.zoom / L.size) + 2) * (Math.ceil(this.h / this.zoom / L.size) + 2);
        const cap = Math.max(12, fit + 4);
        while (L.tiles.size >= cap) {
          let far = null;
          let fd = -1;
          for (const [kk, tt] of L.tiles) {
            const d = Math.hypot(tt.x0 + L.size / 2 - this.cx, tt.z0 + L.size / 2 - this.cz);
            if (d > fd) { fd = d; far = kk; }
          }
          this.pool.push(L.tiles.get(far).canvas);
          L.tiles.delete(far);
        }
      }
      const px = Math.ceil((L.size + PAD_M * 2) * L.ppm);
      let canvas = this.pool.pop();
      if (!canvas) canvas = document.createElement('canvas');
      if (canvas.width !== px || canvas.height !== px) {
        canvas.width = px;
        canvas.height = px;
      }
      t = { canvas, x0: WORLD.x0 + i * L.size, z0: WORLD.z0 + j * L.size, size: L.size, ppm: L.ppm, stale: true, at: 0 };
      L.tiles.set(k, t);
    }
    this.mm.drawTile(t, this.mm.indexFor(t.x0, t.z0, L.size));
    if (leer(t.canvas)) { // kein Speicher für das Bild bekommen: freigeben und gleich noch einmal versuchen
      this.release(t.canvas);
      L.tiles.delete(k);
      this.pause = performance.now() + 400;
      return;
    }
    t.stale = false;
    t.at = performance.now();
  }

  release(canvas) {
    // Speicher sofort freigeben (iOS hält Leinwände sonst lange fest)
    canvas.width = 0;
    canvas.height = 0;
  }

  /** Nebelbild aus der Erkundung: weich gezeichnet, grau, am Rand etwas dunkler. */
  updateFog() {
    const ex = this.explore;
    if (ex.version === this.fogVersion) return;
    this.fogVersion = ex.version;
    const W = EXPLORE_W * FOG_RES;
    const H = EXPLORE_H * FOG_RES;
    const cells = ex.cells;
    // weichzeichnen in zwei Durchgängen (waagrecht, dann senkrecht), Zeltfilter mit Radius 1,5 Zellen
    const R = 1.5;
    const tmp = this.fogTmp || (this.fogTmp = new Float32Array(W * EXPLORE_H));
    for (let x = 0; x < W; x++) {
      const u = (x + 0.5) / FOG_RES;
      const c0 = Math.floor(u - R - 0.5);
      const c1 = Math.floor(u + R - 0.5) + 1;
      for (let j = 0; j < EXPLORE_H; j++) {
        const row = j * EXPLORE_W;
        let s = 0;
        let sw = 0;
        for (let i = c0; i <= c1; i++) {
          const w = R - Math.abs(i + 0.5 - u);
          if (w <= 0) continue;
          sw += w;
          // außerhalb der Welt: wie die Randzelle (kein grauer Saum am Kartenrand)
          if (cells[row + Math.max(0, Math.min(EXPLORE_W - 1, i))]) s += w;
        }
        tmp[j * W + x] = s / sw;
      }
    }
    const img = this.fogImg || (this.fogImg = this.fogCtx.createImageData(W, H));
    const d = img.data;
    for (let y = 0; y < H; y++) {
      const v = (y + 0.5) / FOG_RES;
      const c0 = Math.floor(v - R - 0.5);
      const c1 = Math.floor(v + R - 0.5) + 1;
      for (let x = 0; x < W; x++) {
        let s = 0;
        let sw = 0;
        for (let j = c0; j <= c1; j++) {
          const w = R - Math.abs(j + 0.5 - v);
          if (w <= 0) continue;
          sw += w;
          s += w * tmp[Math.max(0, Math.min(EXPLORE_H - 1, j)) * W + x];
        }
        const known = s / sw;
        const a = 1 - smooth(0.3, 0.7, known);           // Deckkraft des Nebels
        const e = smooth(0.5, 1, a);                     // 0 am Rand, 1 tief im Nebel
        const n = ((hash(x, y) & 15) - 7.5) * 0.9;        // leichte Wolkenstruktur
        const o = (y * W + x) * 4;
        d[o] = 104 + 46 * e + n;
        d[o + 1] = 109 + 46 * e + n;
        d[o + 2] = 116 + 46 * e + n;
        d[o + 3] = Math.round(a * 255);
      }
    }
    this.fogCtx.putImageData(img, 0, 0);
    this.dirty = true;
  }

  // ======================================================== Zeichnen
  /** Bild, das die Welt abdeckt (Pixel i beginnt bei offX + i·mpp), nur den sichtbaren Teil zeichnen. */
  drawWorldImage(g, img, iw, ih, mpp, offX, offZ, v) {
    const a0 = Math.max(0, Math.floor((v.x0 - offX) / mpp) - 2);
    const a1 = Math.min(iw, Math.ceil((v.x1 - offX) / mpp) + 2);
    const b0 = Math.max(0, Math.floor((v.z0 - offZ) / mpp) - 2);
    const b1 = Math.min(ih, Math.ceil((v.z1 - offZ) / mpp) + 2);
    if (a1 <= a0 || b1 <= b0) return;
    g.drawImage(img, a0, b0, a1 - a0, b1 - b0, offX + a0 * mpp, offZ + b0 * mpp, (a1 - a0) * mpp, (b1 - b0) * mpp);
  }

  draw() {
    const g = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const dpr = this.dpr;
    const k = this.zoom * dpr; // Gerätepixel pro Meter
    const ox = W / 2 - this.cx * k;
    const oz = H / 2 - this.cz * k;
    const v = this.view(2);
    const lvl = this.levelFor(k);

    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = VOID;
    g.fillRect(0, 0, W, H);
    g.setTransform(k, 0, 0, k, ox, oz);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = 'high';

    // 1) Bodenfarbe der ganzen Welt (Platzhalter, bis die Kacheln da sind)
    this.drawWorldImage(g, this.mm.base, BW, BH, BASE_M, WORLD.x0 - BASE_M / 2, WORLD.z0 - BASE_M / 2, v);

    // 2) Kacheln: Übersicht, darüber die feineren Stufen bis zur aktuellen
    for (let l = 0; l <= lvl; l++) {
      const L = this.levels[l];
      const ext = L.size + PAD_M * 2;
      const src = ext * L.ppm;
      for (const t of L.tiles.values()) {
        if (t.x0 > v.x1 || t.x0 + L.size < v.x0 || t.z0 > v.z1 || t.z0 + L.size < v.z0) continue;
        g.drawImage(t.canvas, 0, 0, src, src, t.x0 - PAD_M, t.z0 - PAD_M, ext, ext);
      }
    }

    // 3) Nebel über allem, was man noch nicht gesehen hat
    this.drawWorldImage(g, this.fog, this.fog.width, this.fog.height, FOG_M, WORLD.x0, WORLD.z0, v);

    // 4) Navi-Route (auch durch den Nebel – sie führt ja oft dorthin)
    const nv = this.navi;
    if (nv?.route) {
      g.beginPath();
      if (nv.tracePath(g)) {
        g.lineJoin = 'round';
        g.lineCap = 'round';
        g.strokeStyle = ROUTE_EDGE;
        g.lineWidth = (7 * dpr) / k;
        g.stroke();
        g.strokeStyle = ROUTE_COLOR;
        g.lineWidth = (4 * dpr) / k;
        g.stroke();
      }
    }

    // ---------- Beschriftung und Symbole (Bildschirm, feste Größe) ----------
    g.setTransform(1, 0, 0, 1, 0, 0);
    const toS = (x, z) => [ox + x * k, oz + z * k];
    const ex = this.explore;
    const inView = (sx, sy, m) => sx > -m && sx < W + m && sy > -m && sy < H + m;

    // Ortsnamen (große zuerst; was sich überdecken würde, fällt weg)
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    const boxes = [];
    for (const pl of PLACES) {
      if (!ex.known(pl.x, pl.z)) continue;
      const [sx, sy] = toS(pl.x, pl.z);
      if (!inView(sx, sy, 80 * dpr)) continue;
      const fs = Math.round((pl.big ? 15 : pl.small ? 10.5 : 12.5) * dpr * Math.max(0.85, Math.min(1.15, 0.9 + this.zoom * 0.4)));
      g.font = `italic 800 ${fs}px system-ui, -apple-system, sans-serif`;
      const hw = g.measureText(pl.name.toUpperCase()).width / 2 + 4 * dpr;
      const hh = fs * 0.62;
      if (boxes.some((b) => Math.abs(b.x - sx) < b.hw + hw && Math.abs(b.y - sy) < b.hh + hh)) continue;
      boxes.push({ x: sx, y: sy, hw, hh });
      g.lineWidth = 3.2 * dpr;
      g.strokeStyle = 'rgba(12,14,18,0.8)';
      g.strokeText(pl.name.toUpperCase(), sx, sy);
      g.fillStyle = '#fff';
      g.fillText(pl.name.toUpperCase(), sx, sy);
    }

    // Symbole (nur entdeckte)
    const r = 8.5 * dpr;
    for (const bl of this.mm.blips) {
      if (!ex.known(bl.x, bl.z)) continue;
      const [sx, sy] = toS(bl.x, bl.z);
      if (!inView(sx, sy, r)) continue;
      drawBlip(g, bl.type, sx, sy, r);
    }

    // eigenes Auto (immer – man weiß ja, wo es steht)
    const out = this.garage?.outVehicle?.();
    const pc = out && out.status === 'out' ? this.garage.carOf(out) : null;
    if (pc && pc.parked !== false && this.carCtl.car !== pc) {
      const [sx, sy] = toS(pc.x, pc.z);
      if (inView(sx, sy, r * 1.2)) drawBlip(g, 'car', sx, sy, r * 1.1);
    }

    // Spawnpunkt (immer – auch der Standard im Skidorf)
    if (this.spawn) {
      const sp = this.spawn.point;
      const [qx, qy] = toS(sp.x, sp.z);
      if (inView(qx, qy, r * 1.4)) drawBlip(g, 'spawn', qx, qy, r * 1.1);
    }

    // Wegpunkt
    if (nv?.target) {
      const [wx, wy] = toS(nv.target.x, nv.target.z);
      if (inView(wx, wy, r * 1.4)) drawWaypoint(g, wx, wy, r * 1.25);
    }

    // Spieler
    const car = this.carCtl.driving ? this.carCtl.car : null;
    const p = this.player.position;
    const h = car ? car.heading : this.player.heading;
    const [sx, sy] = toS(p.x, p.z);
    // Blickrichtung (heading = atan2(x, z)); auf dem Bildschirm ist +x rechts, +z unten
    drawArrow(g, sx, sy, Math.atan2(Math.sin(h), -Math.cos(h)), 10 * dpr, dpr);

    // angetippte Stelle (solange die Auswahl offen ist)
    if (this.pickPt) {
      const [ax, ay] = toS(this.pickPt.x, this.pickPt.z);
      g.beginPath();
      g.arc(ax, ay, 7 * dpr, 0, Math.PI * 2);
      g.lineWidth = 3 * dpr;
      g.strokeStyle = 'rgba(12,14,18,0.85)';
      g.stroke();
      g.lineWidth = 1.8 * dpr;
      g.strokeStyle = '#fff';
      g.stroke();
      g.beginPath();
      g.arc(ax, ay, 2.2 * dpr, 0, Math.PI * 2);
      g.fillStyle = '#fff';
      g.fill();
      this.placePick();
    }

    // Maßstab unten rechts
    this.drawScale(g, W, H, dpr, k);
  }

  drawScale(g, W, H, dpr, k) {
    const want = 90 / this.zoom; // Meter für ~90 CSS-Pixel
    const p10 = 10 ** Math.floor(Math.log10(want));
    const m = [1, 2, 5, 10].map((f) => f * p10).filter((x) => x <= want).pop() || p10;
    const len = m * k;
    const x1 = W - (16 + this.safeR) * dpr;
    const x0 = x1 - len;
    const y = H - (18 + this.safeB) * dpr;
    g.lineCap = 'butt';
    g.strokeStyle = 'rgba(12,14,18,0.75)';
    g.lineWidth = 6 * dpr;
    g.beginPath();
    g.moveTo(x0, y); g.lineTo(x1, y);
    g.stroke();
    g.strokeStyle = '#fff';
    g.lineWidth = 2.5 * dpr;
    g.beginPath();
    g.moveTo(x0, y - 4 * dpr); g.lineTo(x0, y); g.lineTo(x1, y); g.lineTo(x1, y - 4 * dpr);
    g.stroke();
    g.font = `700 ${Math.round(12 * dpr)}px system-ui, -apple-system, sans-serif`;
    g.textAlign = 'right';
    g.textBaseline = 'bottom';
    const label = m >= 1000 ? `${m / 1000} km` : `${m} m`;
    g.lineWidth = 3 * dpr;
    g.strokeStyle = 'rgba(12,14,18,0.8)';
    g.strokeText(label, x1, y - 6 * dpr);
    g.fillStyle = '#fff';
    g.fillText(label, x1, y - 6 * dpr);
  }
}

/** Spielerpfeil (Spitze zeigt in Richtung ang; 0 = nach oben). */
function drawArrow(g, x, y, ang, s, px) {
  g.save();
  g.translate(x, y);
  g.rotate(ang);
  g.beginPath();
  g.moveTo(0, -s * 1.15);
  g.lineTo(s * 0.8, s * 0.85);
  g.lineTo(0, s * 0.42);
  g.lineTo(-s * 0.8, s * 0.85);
  g.closePath();
  g.lineJoin = 'round';
  g.lineWidth = 2.6 * px;
  g.strokeStyle = 'rgba(10,12,16,0.9)';
  g.stroke();
  g.fillStyle = '#ffffff';
  g.fill();
  g.restore();
}

const smooth = (a, b, x) => {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const hash = (x, y) => {
  let h = (x * 374761393 + y * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
};
