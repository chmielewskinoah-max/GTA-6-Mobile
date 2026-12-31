import { TACHO } from './traffic.js';
import { formatMoney, colorName } from './garage.js';
import {
  PERF_PARTS, FINISHES, rimsOf, RIM_COLORS, spoilersOf, LOWERING, TINTS, NEON_COLORS,
  PAINT_COST, ROOF_COST, RIM_COLOR_COST, NEON_COST,
  normUp, perfPrice, tuneFor, turboOf, sprintTimes, repairCost, needsRepair, damageList,
} from './tuning.js';

// Werkstatt-Menü (rechts, das Spiel läuft weiter und die Kamera zeigt das Auto):
// 1. Reparatur (nur wenn beschädigt), 2. Upgrades (eigenes Auto: Leistung / Optik) bzw.
// Klang mit Probehören, Schutz (Karosserieschutz, Vollkasko), Verkaufen (geklautes Auto), immer „Rausfahren“.
// Auswahl = Vorschau am Auto, „Kaufen“ übernimmt sie.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** Optik-Bereiche (Kamera-Ansicht je Bereich). */
const LOOK_TABS = [
  { key: 'paint', name: 'Lack', view: 'front' },
  { key: 'rims', name: 'Felgen', view: 'side' },
  { key: 'spoiler', name: 'Spoiler', view: 'rear' },
  { key: 'lower', name: 'Fahrwerk', view: 'side' },
  { key: 'tint', name: 'Scheiben', view: 'front' },
  { key: 'neon', name: 'Neon', view: 'low' },
];

export class TuningMenu {
  constructor({ garage, traffic, shop, carCtl, survival }) {
    this.g = garage;
    this.traffic = traffic;
    this.shop = shop;
    this.carCtl = carCtl;
    this.survival = survival;
    this.isOpen = false;
    this.tab = 'repair';
    this.look = 'paint';
    this.sel = null;   // Auswahl (Vorschau), wartet auf „Kaufen“
    this.msg = null;
    this.el = document.getElementById('shop');
    this.el.innerHTML = `
      <div class="sh-panel">
        <div class="sh-head">
          <div class="sh-title"><small></small><b></b></div>
          <div class="sh-wallet"><small>Kontostand</small><b></b></div>
        </div>
        <div class="sh-tabs" role="tablist"></div>
        <div class="sh-body"></div>
        <div class="sh-foot">
          <div class="sh-msg"></div>
          <div class="sh-actions">
            <button class="sh-btn sh-exit" data-act="exit"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M10 6l-6 6 6 6M4.5 12H20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>Rausfahren</button>
            <button class="sh-btn primary sh-buy hidden" data-act="buy"></button>
          </div>
        </div>
      </div>`;
    this.q = (s) => this.el.querySelector(s);
    this.el.addEventListener('click', (e) => this.onClick(e));
    // Wischen im Menü soll nicht die Kamera drehen
    this.el.addEventListener('pointerdown', (e) => e.stopPropagation());
    this.g.moneyListeners.add(() => { if (this.isOpen) this.renderHead(); });
    shop.onArrive = (bay, car) => this.open(bay, car);
    window.addEventListener('resize', () => this.updateShift());
    shop.onLeave = () => this.close();
    shop.onGreet = (bay, car) => this.greeting(bay, car);
  }

  // ---------- Öffnen / Schließen ----------

  get car() {
    return this.shop.car;
  }

  get vehicle() {
    return this.g.vehicleOfCar(this.car);
  }

  /** Womit der Mechaniker einen begrüßt (Art des Satzes, shopvoice.js). */
  greeting(bay, car) {
    const seen = (this.g.data.shops ||= {});
    const v = this.g.vehicleOfCar(car);
    this.brokeSaid = false;
    if (!seen[bay.id]) { seen[bay.id] = 1; this.g.save(); return 'first'; }
    if (!v) return 'stolen';
    const hp = car.dmg ? car.dmg.hp : 100;
    if (hp < 35) return 'wreck';
    if (needsRepair(car.dmg)) return 'damaged';
    if (this.shop.halls.dayNight.isNight && Math.random() < 0.5) return 'night';
    return 'back';
  }

  /** Umbau-Szene (Hebebühne, Mechaniker); do_() übernimmt den Kauf mittendrin, after() danach. */
  scene(kind, color, do_, line) {
    let r = null;
    const run = () => { r = do_(); };
    const after = () => {
      if (r?.ok) this.shop.halls.say(line);
      if (this.isOpen) this.render();
    };
    if (!this.shop.work(kind, color, run, after)) { run(); after(); }
  }

  open(bay, car) {
    this.bay = bay;
    this.isOpen = true;
    this.sel = null;
    this.msg = null;
    this.look = 'paint';
    this.tab = needsRepair(car.dmg) ? 'repair' : this.vehicle ? 'perf' : 'sale';
    this.el.classList.remove('hidden');
    document.body.classList.add('shop-menu');
    this.render();
    // Bild so verschieben, dass das Auto mittig im freien Bereich steht
    this.updateShift();
  }

  close() {
    if (!this.isOpen) return;
    this.cancelPreview();
    this.carCtl.stopDemo();
    this.isOpen = false;
    this.el.classList.add('hidden');
    document.body.classList.remove('shop-menu');
    this.shop.setShift(0);
  }

  updateShift() {
    if (!this.isOpen) return;
    // offsetLeft: ohne die Einblend-Animation (transform)
    const left = this.el.offsetLeft;
    const W = window.innerWidth;
    const H = window.innerHeight;
    if (W >= H && left > 0) this.shop.setShift(Math.min(0.3, (W - left) / W / 2));
    else this.shop.setShift(0);
  }

  // ---------- Darstellung ----------

  render() {
    this.renderHead();
    this.renderTabs();
    this.renderBody();
    this.renderFoot();
  }

  renderHead() {
    const t = this.traffic.types[this.car.type];
    this.q('.sh-title small').textContent = this.bay?.name || 'Werkstatt';
    this.q('.sh-title b').textContent = this.vehicle ? t.name : `${t.name} · geklaut`;
    this.q('.sh-wallet b').textContent = formatMoney(this.g.money);
  }

  renderTabs() {
    const tabs = [];
    if (needsRepair(this.car.dmg) || this.tab === 'repair') tabs.push(['repair', 'Reparatur']);
    if (this.vehicle) tabs.push(['perf', 'Leistung'], ['sound', 'Klang'], ['guard', 'Schutz'], ['look', 'Optik']);
    else tabs.push(['sale', 'Verkaufen']);
    this.q('.sh-tabs').innerHTML = tabs.map(([k, n]) => `<button data-tab="${k}" class="${k === this.tab ? 'on' : ''}">${n}</button>`).join('');
  }

  renderBody() {
    const body = this.q('.sh-body');
    const st = body.scrollTop;
    if (this.tab === 'repair') body.innerHTML = this.repairHtml();
    else if (this.tab === 'perf') body.innerHTML = this.perfHtml();
    else if (this.tab === 'sound') body.innerHTML = this.soundHtml();
    else if (this.tab === 'guard') body.innerHTML = this.guardHtml();
    else if (this.tab === 'look') body.innerHTML = this.lookHtml();
    else body.innerHTML = this.saleHtml();
    body.scrollTop = st;
  }

  renderFoot() {
    const m = this.q('.sh-msg');
    m.textContent = this.msg ? this.msg.text : '';
    m.className = `sh-msg${this.msg ? (this.msg.ok ? ' ok' : ' err') : ''}`;
    const b = this.q('.sh-buy');
    const s = this.sel;
    if (s) {
      b.classList.remove('hidden');
      b.innerHTML = s.price ? `${esc(s.verb || 'Kaufen')} · ${formatMoney(s.price)}` : esc(s.verb || 'Übernehmen');
      b.disabled = s.price > this.g.money;
    } else b.classList.add('hidden');
  }

  setMsg(text, ok) {
    this.msg = text ? { text, ok } : null;
    clearTimeout(this.msgT);
    if (text) this.msgT = setTimeout(() => { this.msg = null; if (this.isOpen) this.renderFoot(); }, 3200);
  }

  // ----- Reparatur

  repairHtml() {
    const c = this.car;
    const D = c.dmg;
    const t = this.traffic.types[c.type];
    if (!needsRepair(D)) {
      return `<div class="sh-card sh-ok"><b>Alles heil</b><small>Das Auto ist in gutem Zustand.</small></div>
        <button class="sh-btn wide" data-act="next">Weiter</button>`;
    }
    const cost = repairCost(D, this.g.listPrice(t.name));
    const hp = Math.max(0, Math.round(D.hp));
    const list = damageList(D);
    return `<div class="sh-card">
        <div class="sh-cond"><span>Zustand</span><b>${hp} %</b></div>
        <div class="sh-meter"><i style="width:${hp}%"></i></div>
        ${list.length ? `<ul class="sh-dmg">${list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      </div>
      <div class="sh-row2">
        <button class="sh-btn primary" data-act="repair" ${cost > this.g.money ? 'disabled' : ''}>Reparieren · ${formatMoney(cost)}</button>
        <button class="sh-btn" data-act="next">${this.vehicle ? 'Ohne Reparatur weiter' : 'Weiter'}</button>
      </div>
      ${cost > this.g.money ? `<div class="sh-note">Dir fehlen ${formatMoney(cost - this.g.money)}.</div>` : ''}`;
  }

  doRepair() {
    const c = this.car;
    const t = this.traffic.types[c.type];
    const cost = repairCost(c.dmg, this.g.listPrice(t.name));
    if (!cost) return;
    if (cost > this.g.money) { this.setMsg(`Nicht genug Geld – die Reparatur kostet ${formatMoney(cost)}.`, false); this.renderFoot(); return; }
    this.scene('repair', null, () => {
      if (!this.g.spend(cost)) return null;
      this.traffic.damage.repair(c);
      c.dmg = null;
      const v = this.vehicle;
      if (v) {
        v.damage = null;
        v.health = 100;
        this.g.refreshCar(v);
        this.g.save();
      }
      this.setMsg(`✓ Repariert für ${formatMoney(cost)}`, true);
      this.tab = v ? 'perf' : 'sale';
      return { ok: true };
    }, 'repaired');
  }

  // ----- Verkaufen (geklaut)

  saleHtml() {
    const o = this.g.saleOffer(this.car);
    let btn = '';
    if (!o || !o.value) btn = `<div class="sh-note">${esc(o?.reason || 'Dieses Auto kauft hier niemand.')}</div>`;
    else if (o.wait > 0) btn = `<button class="sh-btn wide" disabled>Ankäufer beschäftigt · ${o.wait} s</button>`;
    else btn = `<button class="sh-btn primary wide" data-act="sell">Verkaufen · ${formatMoney(o.value)}</button>`;
    return `<div class="sh-card"><b>Geklautes Auto</b><small>Die Werkstatt kauft es dir ab – je besser der Zustand, desto mehr gibt es.
      Upgrades gibt es nur für eigene Fahrzeuge.</small></div>${btn}`;
  }

  doSell() {
    const car = this.car;
    const o = this.g.saleOffer(car);
    if (!o || !o.value || o.wait > 0) { this.setMsg(o?.reason || 'Gerade nicht möglich.', false); this.renderFoot(); return; }
    const r = this.g.sellCar(car, { stay: true });
    if (!r.ok) { this.setMsg(r.msg, false); this.renderFoot(); return; }
    this.close();
    this.shop.endForSale(() => this.survival?.flash?.(`💵 ${r.msg}`, 3));
  }

  // ----- Leistung

  perfHtml() {
    const v = this.vehicle;
    const up = normUp(v.up);
    const t = this.traffic.types[this.car.type];
    const list = this.g.listPrice(v.model);
    // Werte jetzt / mit Auswahl
    const cur = this.stats(t, up);
    const next = this.sel?.kind === 'perf' ? this.stats(t, { ...up, [this.sel.part]: this.sel.value }) : null;
    const fmt = (x, unit) => (x === null ? '—' : `${x.toFixed(unit === 's' ? 1 : 0)}${unit === 's' ? ' s' : ` ${unit}`}`);
    const row = (label, a, b, unit, better) => {
      const diff = next && b !== a && (a === null || b === null || Math.abs(b - a) > 0.05);
      const good = diff && (b === null ? false : a === null ? true : better === 'lower' ? b < a : b > a);
      const short = b == null ? '—' : b.toFixed(unit === 's' ? 1 : 0);
      return `<div class="sh-stat"><span>${label}</span><b>${fmt(a, unit)}</b>${diff ? `<em class="${good ? 'up' : 'down'}">→ ${short}</em>` : ''}</div>`;
    };
    let html = `<div class="sh-stats">
      ${row('0–50 km/h', cur.t100, next?.t100, 's', 'lower')}
      ${row('0–100 km/h', cur.t200, next?.t200, 's', 'lower')}
      ${row('Spitze', cur.vmax * TACHO, next && next.vmax * TACHO, 'km/h')}
      ${row('Bremskraft', cur.brake, next?.brake, '%')}
      ${row('Grip', cur.grip, next?.grip, '%')}
    </div>`;
    for (const P of PERF_PARTS) if (!P.tab) html += this.partHtml(P, up, list);
    return html;
  }

  /** Ein Teil mit seinen Stufen (Leistung und Klang). */
  partHtml(P, up, list) {
    const have = up[P.key];
    const pick = this.sel?.kind === 'perf' && this.sel.part === P.key ? this.sel.value : null;
    const none = P.tab ? P.levels[0] : 'Serie';
    return `<div class="sh-part">
        <div class="sh-part-head"><span class="sh-ico">${P.icon}</span><b>${esc(P.name)}</b><small>${have ? esc(P.levels[have]) : none}</small></div>
        <div class="sh-seg n${P.levels.length}">${P.levels.map((name, i) => {
          const price = perfPrice(P.key, i, list);
          return `<button data-perf="${P.key}" data-lvl="${i}" class="${i === have ? 'have' : ''}${i === pick ? ' pick' : ''}">
            <b>${i ? esc(name) : none}</b><small>${i === have ? '✓' : i > have ? formatMoney(price) : 'kostenlos'}</small></button>`;
        }).join('')}</div>
        <div class="sh-info">${esc(P.info[pick ?? have])}</div>
      </div>`;
  }

  // ----- Klang (Auspuffanlage, Pops & Bangs) mit Probehören

  /** Klang mit der aktuellen Auswahl (noch nicht gekauft) bzw. wie eingebaut. */
  soundUp() {
    const up = normUp(this.vehicle.up);
    return this.sel?.kind === 'perf' ? { ...up, [this.sel.part]: this.sel.value } : up;
  }

  soundHtml() {
    const v = this.vehicle;
    const up = normUp(v.up);
    const list = this.g.listPrice(v.model);
    const S = this.soundUp();
    const [ex, po] = ['exhaust', 'pops'].map((k) => PERF_PARTS.find((p) => p.key === k).levels[S[k]]);
    const mute = !(this.carCtl.audio?.volume > 0);
    return `<button class="sh-btn wide sh-listen" data-act="listen"${mute ? ' disabled' : ''}>▶ Probehören
        <small>${mute ? 'Motorsound ist aus (Einstellungen)' : `${esc(ex)} · Pops ${esc(po)}${S.turbo ? ' · Turbo' : ''}`}</small></button>
      ${PERF_PARTS.filter((P) => P.tab === 'sound').map((P) => this.partHtml(P, up, list)).join('')}`;
  }

  listen() {
    const up = this.soundUp();
    this.shop.look('rear');
    this.carCtl.startDemo({ sys: up.exhaust, pops: up.pops, turbo: turboOf(up) });
  }

  // ----- Schutz (Vollkasko, Karosserieschutz)

  guardHtml() {
    const v = this.vehicle;
    const list = this.g.listPrice(v.model);
    const fee = formatMoney(this.g.baseFee(v));
    const pick = this.sel?.kind === 'kasko';
    const head = `<div class="sh-part-head"><span class="sh-ico">📄</span><b>Vollkasko</b><small>${v.kasko ? '✓ aktiv' : 'nicht abgeschlossen'}</small></div>`;
    const kasko = v.kasko
      ? '<div class="sh-info">Jeder Ersatz nach einem Totalschaden ist kostenlos – anfordern im Fahrzeug-Menü</div>'
      : `<div class="sh-seg n2">
          <button data-act="kasko-off" class="have"><b>Basis</b><small>✓</small></button>
          <button data-act="kasko" class="${pick ? 'pick' : ''}"><b>Vollkasko</b><small>${formatMoney(this.g.kaskoPrice(v))}</small></button></div>
        <div class="sh-info">${pick
          ? 'Einmal zahlen, gilt dauerhaft für dieses Auto: Jeder Ersatz nach einem Totalschaden ist kostenlos'
          : `Ein Totalschaden kostet dich jedes Mal ${fee}`}</div>`;
    return `<div class="sh-part">${head}${kasko}</div>
      ${PERF_PARTS.filter((P) => P.tab === 'guard').map((P) => this.partHtml(P, normUp(v.up), list)).join('')}`;
  }

  pickKasko() {
    const price = this.g.kaskoPrice(this.vehicle);
    this.sel = { kind: 'kasko', price, verb: 'Abschließen' };
    this.broke(price);
    this.render();
  }

  stats(t, up) {
    const T = tuneFor(t, up);
    const P = T ? T.perf : t.perf;
    const sp = sprintTimes(P, T ? T.turbo : 0);
    return {
      t100: sp.t100,
      t200: sp.t200,
      vmax: P.vmax,
      brake: (P.brake / t.perf.brake) * 100,
      grip: ((T ? T.handling.grip : t.handling.grip) / t.handling.grip) * 100,
    };
  }

  pickPerf(part, lvl) {
    const v = this.vehicle;
    const up = normUp(v.up);
    const P = PERF_PARTS.find((p) => p.key === part);
    if (lvl === up[part]) { this.sel = null; this.render(); return; }
    const price = lvl > up[part] ? perfPrice(part, lvl, this.g.listPrice(v.model)) : 0;
    this.sel = {
      kind: 'perf', part, value: lvl, price,
      verb: lvl > up[part] ? `${P.levels[lvl]} ${P.software ? 'aufspielen' : 'einbauen'}`
        : lvl ? `Auf ${P.levels[lvl]} zurück` : P.software ? 'Software entfernen' : P.tab === 'guard' ? 'Schutz ausbauen' : 'Zurück auf Serie',
    };
    this.broke(price);
    this.render();
  }

  // ----- Optik

  lookHtml() {
    const v = this.vehicle;
    let html = `<div class="sh-chips">${LOOK_TABS.map((L) => `<button data-look="${L.key}" class="${L.key === this.look ? 'on' : ''}">${L.name}</button>`).join('')}</div>`;
    const have = normUp(v.up);
    const opt = (part, value, label, price, extra = '') => {
      const isHave = (part === 'color' ? v.color : have[part]) === value;
      const isPick = this.sel?.kind === 'look' && this.sel.part === part && this.sel.value === value;
      return `<button class="sh-opt${isHave ? ' have' : ''}${isPick ? ' pick' : ''}" data-part="${part}" data-val="${value === null ? '' : esc(value)}">
        ${extra}<b>${esc(label)}</b><small>${isHave ? '✓' : price ? formatMoney(price) : 'kostenlos'}</small></button>`;
    };
    const swatch = (part, hex, label, price) => {
      const isHave = (part === 'color' ? v.color : have[part]) === hex;
      const isPick = this.sel?.kind === 'look' && this.sel.part === part && this.sel.value === hex;
      return `<button class="sh-sw${isHave ? ' have' : ''}${isPick ? ' pick' : ''}" data-part="${part}" data-val="${hex || ''}" title="${esc(label)}" aria-label="${esc(label)}"
        style="--c:${hex || 'transparent'}">${hex ? '' : '<span>Aus</span>'}</button>`;
    };
    const L = this.look;
    if (L === 'paint') {
      html += `<div class="sh-sub">Farbe <small>${formatMoney(PAINT_COST)}</small></div>
        <div class="sh-sws">${this.g.colorsFor(v.model).map((c) => swatch('color', c, colorName(c), PAINT_COST)).join('')}</div>
        <div class="sh-sub">Lackart</div>
        <div class="sh-opts">${FINISHES.map((f) => opt('finish', f.key, f.name, f.price)).join('')}</div>
        <div class="sh-sub">Dach in Zweitfarbe <small>${formatMoney(ROOF_COST)}</small></div>
        <div class="sh-sws">${swatch('roof', null, 'Aus', 0)}${['#151618', '#f2f2f0', '#a9adb2', '#c1121f', '#1e4fb8', '#f5c400', '#ff7a00'].map((c) => swatch('roof', c, colorName(c), ROOF_COST)).join('')}</div>`;
    } else if (L === 'rims') {
      html += `<div class="sh-sub">Design</div>
        <div class="sh-opts">${rimsOf(this.traffic.types[this.car.type]).map((r, i) => opt('rims', i, r.name, r.price)).join('')}</div>
        <div class="sh-sub">Farbe <small>${formatMoney(RIM_COLOR_COST)}</small></div>
        <div class="sh-sws">${swatch('rimColor', null, 'Serie', 0)}${RIM_COLORS.map((c) => swatch('rimColor', c.hex, c.name, RIM_COLOR_COST)).join('')}</div>`;
    } else if (L === 'spoiler') {
      html += `<div class="sh-opts">${spoilersOf(this.traffic.types[this.car.type]).map((s, i) => opt('spoiler', i, s.name, s.price)).join('')}</div>`;
    } else if (L === 'lower') {
      html += `<div class="sh-sub">Tieferlegung</div><div class="sh-opts">${LOWERING.map((s, i) => opt('lower', i, s.name, s.price)).join('')}</div>`;
    } else if (L === 'tint') {
      html += `<div class="sh-sub">Getönte Scheiben</div><div class="sh-opts">${TINTS.map((s, i) => opt('tint', i, s.name, s.price)).join('')}</div>`;
    } else if (L === 'neon') {
      html += `<div class="sh-sub">Unterbodenbeleuchtung <small>${formatMoney(NEON_COST)} · leuchtet nachts</small></div>
        <div class="sh-sws">${swatch('neon', null, 'Aus', 0)}${NEON_COLORS.map((c) => swatch('neon', c.hex, c.name, NEON_COST)).join('')}</div>`;
    }
    return html;
  }

  /** Upgrades mit der aktuellen Auswahl (für die Vorschau). */
  previewUp() {
    const up = normUp(this.vehicle?.up);
    const s = this.sel;
    if (s && s.kind === 'look' && s.part !== 'color') up[s.part] = s.value;
    return up;
  }

  pickLook(part, raw) {
    const v = this.vehicle;
    const have = normUp(v.up);
    let value = raw === '' ? null : raw;
    if (['rims', 'spoiler', 'lower', 'tint'].includes(part)) value = Number(raw);
    const cur = part === 'color' ? v.color : have[part];
    if (value === cur) { this.cancelPreview(); this.sel = null; this.render(); return; }
    let price = 0;
    let label = '';
    if (part === 'color') { price = PAINT_COST; label = `Lack ${colorName(value)}`; }
    else if (part === 'finish') { const f = FINISHES.find((x) => x.key === value); price = f.price; label = `Lackart ${f.name}`; }
    else if (part === 'roof') { price = value ? ROOF_COST : 0; label = value ? `Dach ${colorName(value)}` : 'Dach in Wagenfarbe'; }
    else if (part === 'rims') { const R = rimsOf(this.traffic.types[this.car.type])[value]; price = R.price; label = `Felgen ${R.name}`; }
    else if (part === 'rimColor') { price = value ? RIM_COLOR_COST : 0; label = value ? `Felgen ${RIM_COLORS.find((c) => c.hex === value)?.name || ''}` : 'Felgen in Serienfarbe'; }
    else if (part === 'spoiler') { const S = spoilersOf(this.traffic.types[this.car.type])[value]; price = S.price; label = value ? S.name : 'Serien-Heck'; }
    else if (part === 'lower') { price = LOWERING[value].price; label = value ? `Tieferlegung ${LOWERING[value].name}` : 'Serien-Fahrwerk'; }
    else if (part === 'tint') { price = TINTS[value].price; label = value ? `Scheiben ${TINTS[value].name}` : 'Klare Scheiben'; }
    else if (part === 'neon') { price = value ? NEON_COST : 0; label = value ? `Neon ${NEON_COLORS.find((c) => c.hex === value)?.name || ''}` : 'Neon aus'; }
    this.sel = { kind: 'look', part, value, price, label, verb: price ? 'Kaufen' : 'Übernehmen' };
    this.preview();
    this.broke(price);
    this.render();
  }

  /** Auswahl am Auto zeigen (ohne zu speichern). */
  preview() {
    const v = this.vehicle;
    const s = this.sel;
    if (!v || !s || s.kind !== 'look') return;
    const c = this.car;
    const color = s.part === 'color' ? s.value : v.color;
    this.traffic.setLook?.(c, this.previewUp(), color);
  }

  cancelPreview() {
    const v = this.vehicle;
    if (v && this.sel?.kind === 'look') this.g.refreshCar(v);
  }

  // ---------- Kaufen ----------

  buy() {
    const s = this.sel;
    const v = this.vehicle;
    if (!s || !v || s.price > this.g.money) return;
    const run = () => {
      const r = s.kind === 'kasko' ? this.g.buyKasko(v)
        : s.kind === 'perf' ? this.g.buyPerf(v, s.part, s.value)
        : this.g.buyLook(v, s.part === 'color' ? { color: s.value } : { [s.part]: s.value }, s.price, s.label);
      if (r.ok) {
        this.sel = null;
        if (s.kind === 'perf') this.carCtl.refreshTune?.();
      }
      if (r.ok && s.kind === 'kasko') this.shop.halls.say('insured');
      this.setMsg(r.ok ? `✓ ${r.msg}` : r.msg, r.ok);
      return r;
    };
    // kostenlos (zurück auf Serie) oder nur ein Vertrag (Vollkasko): ohne Szene
    if (!s.price || s.kind === 'kasko') { run(); this.render(); return; }
    this.carCtl.stopDemo();
    // die Vorschau erst zurücknehmen: der Umbau erscheint mitten in der Szene
    this.cancelPreview();
    const kind = s.kind === 'perf' ? ({ engine: 'engine', turbo: 'engine', exhaust: 'exhaust', pops: 'software', armor: 'body' }[s.part] || 'wheels')
      : { color: 'paint', finish: 'paint', roof: 'paint', tint: 'glass', rims: 'wheels', rimColor: 'wheels', lower: 'wheels' }[s.part] || 'body';
    this.scene(kind, s.part === 'color' || s.part === 'roof' ? s.value : v.color, run, s.part === 'armor' ? 'armor' : s.kind === 'perf' ? 'power' : 'style');
  }

  /** Zu teuer: der Mechaniker sagt es einmal je Besuch. */
  broke(price) {
    if (price <= this.g.money || this.brokeSaid) return;
    this.brokeSaid = true;
    this.shop.halls.say('broke');
  }

  // ---------- Bedienung ----------

  onClick(e) {
    const btn = e.target.closest('button');
    if (!btn || btn.disabled) return;
    const d = btn.dataset;
    if (d.tab) {
      if (d.tab !== this.tab) {
        this.cancelPreview();
        this.sel = null;
        this.tab = d.tab;
        this.carCtl.stopDemo();
        if (d.tab === 'sound') this.shop.look('rear');
        if (d.tab === 'guard') this.shop.look('front');
        if (d.tab === 'look') this.shop.look(LOOK_TABS.find((l) => l.key === this.look).view);
        this.render();
      }
      return;
    }
    if (d.look) {
      this.cancelPreview();
      this.sel = null;
      this.look = d.look;
      this.shop.look(LOOK_TABS.find((l) => l.key === d.look).view);
      this.render();
      return;
    }
    if (d.perf) { this.pickPerf(d.perf, Number(d.lvl)); return; }
    if (d.part) { this.pickLook(d.part, d.val); return; }
    switch (d.act) {
      case 'exit':
        this.close();
        this.shop.leave();
        break;
      case 'buy': this.buy(); break;
      case 'listen': this.listen(); break;
      case 'kasko': this.pickKasko(); break;
      case 'kasko-off': this.sel = null; this.render(); break;
      case 'repair': this.doRepair(); break;
      case 'sell': this.doSell(); break;
      case 'next':
        this.tab = this.vehicle ? 'perf' : 'sale';
        this.render();
        break;
      default:
    }
  }

  /** Pro Bild: Wartezeit beim Ankäufer mitzählen. */
  update() {
    if (!this.isOpen || this.tab !== 'sale') return;
    const o = this.g.saleOffer(this.car);
    const w = o?.wait || 0;
    if (w !== this.lastWait) {
      this.lastWait = w;
      this.renderBody();
    }
  }
}
