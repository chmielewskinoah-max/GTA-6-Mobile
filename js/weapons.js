// Waffen: Daten (frei erfundene Modelle), Inventar mit Munition und Speicherung.
//
// Jede Waffe hat ein Magazin und eine Reserve. Gekaufte Waffen und Munition bleiben dauerhaft
// (im Browser gespeichert) und gehen auch beim Tod nicht verloren.

const STORAGE_KEY = 'opencity.weapons.v1';

/**
 * Waffendaten.
 *  dmg       Schaden pro Treffer (bei Schrot: pro Kugel)
 *  pellets   Kugeln pro Schuss (Schrot)
 *  rate      Schuss pro Sekunde (gilt auch beim Halten der Feuertaste)
 *  auto      Dauerfeuer beim Halten (sonst: Halten = Schuss im Takt der Feuerrate)
 *  spread    Streuung beim Zielen (rad), hipSpread aus der Hüfte
 *  range     Reichweite (m); ab der halben Reichweite fällt der Schaden bis auf die Hälfte ab
 *  reload    Nachladezeit (s)
 *  recoil    Rückstoß (rad, Kamera nach oben)
 *  force     Wucht (lässt Getroffene stärker taumeln / fallen)
 *  hold      Haltung: 'pistol' (beidhändig vorgestreckt) | 'long' (an der Schulter)
 *  scope     Zielfernrohr (Zoom-Sichtfeld in Grad: [weit, nah])
 *  ammo      Munitionspackung im Laden: { count, price }
 */
export const WEAPONS = [
  {
    id: 'pistol', name: 'Corva P9', kind: 'Pistole', price: 2500,
    mag: 12, reserveMax: 144, ammo: { count: 24, price: 90 },
    dmg: 28, pellets: 1, rate: 4.5, auto: false, spread: 0.008, hipSpread: 0.03, range: 70,
    reload: 1.3, recoil: 0.018, force: 0.6, hold: 'pistol',
    desc: 'Handlich und präzise. Schnell nachgeladen.',
  },
  {
    id: 'smg', name: 'Rask K20', kind: 'Maschinenpistole', price: 7500,
    mag: 30, reserveMax: 300, ammo: { count: 60, price: 180 },
    dmg: 15, pellets: 1, rate: 13, auto: true, spread: 0.026, hipSpread: 0.045, range: 50,
    reload: 1.8, recoil: 0.011, force: 0.4, hold: 'long', short: true,
    desc: 'Sehr hohe Feuerrate auf kurze Distanz. Streut etwas.',
  },
  {
    id: 'rifle', name: 'Valkor S22', kind: 'Sturmgewehr', price: 15000,
    mag: 30, reserveMax: 300, ammo: { count: 60, price: 300 },
    dmg: 26, pellets: 1, rate: 9, auto: true, spread: 0.011, hipSpread: 0.04, range: 140,
    reload: 2.1, recoil: 0.017, force: 0.8, hold: 'long',
    desc: 'Vielseitig: Dauerfeuer, treffsicher auch auf mittlere Distanz.',
  },
  {
    id: 'shotgun', name: 'Grimm 12', kind: 'Schrotflinte', price: 9500,
    mag: 6, reserveMax: 64, ammo: { count: 16, price: 160 },
    dmg: 13, pellets: 9, rate: 1.3, auto: false, spread: 0.07, hipSpread: 0.085, range: 32,
    reload: 2.6, recoil: 0.06, force: 2.4, hold: 'long',
    desc: 'Verheerend aus der Nähe, auf Distanz kaum wirksam.',
  },
  {
    id: 'sniper', name: 'Ostrin LR9', kind: 'Scharfschützengewehr', price: 24000,
    mag: 5, reserveMax: 40, ammo: { count: 10, price: 350 },
    dmg: 115, pellets: 1, rate: 0.75, auto: false, spread: 0.0006, hipSpread: 0.06, range: 450,
    reload: 2.8, recoil: 0.07, force: 2, hold: 'long', long: true, scope: [16, 6],
    desc: 'Zielfernrohr mit Zoom. Ein Treffer genügt meist.',
  },
];
export const WEAPON = Object.fromEntries(WEAPONS.map((w) => [w.id, w]));

/** Werte für die Balken im Kaufmenü (0..1). */
export function weaponStats(w) {
  const clamp = (v) => Math.max(0.04, Math.min(1, v));
  return [
    ['Schaden', clamp((w.dmg * w.pellets) / 120)],
    ['Feuerrate', clamp(Math.log(1 + w.rate) / Math.log(14))],
    ['Reichweite', clamp(Math.log(w.range / 15) / Math.log(450 / 15))],
    ['Präzision', clamp(1 - Math.log(w.spread / 0.0006) / Math.log(0.08 / 0.0006))],
    ['Magazin', clamp(w.mag / 30)],
  ];
}

/** Schadensabfall mit der Entfernung (1 bis zur halben Reichweite, dann bis 0,5). */
export function falloff(w, dist) {
  const h = w.range * 0.5;
  return dist <= h ? 1 : Math.max(0.5, 1 - (0.5 * (dist - h)) / h);
}

/** Inventar: gekaufte Waffen, Magazin- und Reserve-Munition, gewählte Waffe. */
export class Arsenal {
  constructor() {
    this.listeners = new Set();
    this.data = this.load();
    this.dirty = false;
    window.addEventListener('pagehide', () => this.save());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); });
  }

  load() {
    const fresh = { v: 1, owned: {}, current: null };
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return fresh;
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object') return fresh;
      const out = { ...fresh, owned: {} };
      for (const [id, s] of Object.entries(d.owned || {})) {
        const w = WEAPON[id];
        if (!w || !s || typeof s !== 'object') continue;
        const int = (v, max) => (Number.isFinite(v) ? Math.max(0, Math.min(max, Math.round(v))) : 0);
        out.owned[id] = { mag: int(s.mag, w.mag), reserve: int(s.reserve, w.reserveMax) };
      }
      out.current = out.owned[d.current] ? d.current : null;
      return out;
    } catch {
      return fresh; // privater Modus o. Ä.
    }
  }

  save() {
    if (!this.dirty) return;
    this.dirty = false;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // nicht speicherbar – gilt trotzdem für diese Sitzung
    }
  }

  changed(save = true) {
    this.dirty = true;
    if (save) this.save();
    for (const fn of this.listeners) fn();
  }

  /** Gekaufte Waffen in fester Reihenfolge. */
  get list() {
    return WEAPONS.filter((w) => this.data.owned[w.id]);
  }

  owns(id) {
    return !!this.data.owned[id];
  }

  state(id) {
    return this.data.owned[id] || null;
  }

  /** Gewählte Waffe (Daten) oder null = unbewaffnet. */
  get current() {
    return this.data.current ? WEAPON[this.data.current] : null;
  }

  select(id) {
    const next = id && this.owns(id) ? id : null;
    if (next === this.data.current) return;
    this.data.current = next;
    this.changed();
  }

  /** Waffe kaufen: kommt mit vollem Magazin. */
  add(id) {
    const w = WEAPON[id];
    if (!w || this.owns(id)) return false;
    this.data.owned[id] = { mag: w.mag, reserve: 0 };
    this.changed();
    return true;
  }

  /** Munition in die Reserve; gibt die tatsächlich aufgenommene Menge zurück. */
  addAmmo(id, n) {
    const w = WEAPON[id];
    const s = this.state(id);
    if (!w || !s) return 0;
    const room = w.reserveMax - s.reserve;
    const take = Math.max(0, Math.min(room, n));
    if (take > 0) {
      s.reserve += take;
      this.changed();
    }
    return take;
  }

  /** Platz für so viele Schuss in der Reserve. */
  ammoRoom(id) {
    const w = WEAPON[id];
    const s = this.state(id);
    return w && s ? w.reserveMax - s.reserve : 0;
  }

  /** Einen Schuss aus dem Magazin nehmen (gespeichert wird später gebündelt). */
  consume(id) {
    const s = this.state(id);
    if (!s || s.mag <= 0) return false;
    s.mag--;
    this.changed(false);
    return true;
  }

  canReload(id) {
    const w = WEAPON[id];
    const s = this.state(id);
    return !!(w && s && s.mag < w.mag && s.reserve > 0);
  }

  /** Magazin aus der Reserve füllen. */
  refill(id) {
    const w = WEAPON[id];
    const s = this.state(id);
    if (!w || !s) return;
    const n = Math.min(w.mag - s.mag, s.reserve);
    s.mag += n;
    s.reserve -= n;
    this.changed();
  }
}
