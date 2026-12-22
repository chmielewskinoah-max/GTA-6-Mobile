import { SKI_MODELS } from './skimodels.js';
import { formatMoney } from './garage.js';

// Ski kaufen im Sporthaus Firngrat: drei Modelle, einmal gekauft gehören sie einem dauerhaft
// (im Browser gespeichert). Bezahlt wird vom Kontostand (garage.js). Gewählt und angeschnallt wird
// im Skigebiet über das Waffenrad (gunplay.js); die zuletzt gewählten Ski zeigen auch die Lifte.

const STORAGE_KEY = 'opencity.skis.v1';
export const SKI_LIST = [SKI_MODELS.allround, SKI_MODELS.freestyle, SKI_MODELS.race];

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/** Ski-Paar als SVG (schräg, Spitzen oben rechts) in den Farben des Modells. */
export function skiIcon(m, big = false) {
  const [c1, c2, c3] = m.colors;
  const one = (dx) => `
    <g transform="translate(${dx} 0) rotate(-24 60 40)">
      <rect x="6" y="35" width="104" height="9" rx="4.5" fill="${c1}" stroke="${c3}" stroke-width="1.6"/>
      <path d="M104 35 q12 -1 13 -9" fill="none" stroke="${c1}" stroke-width="7.5" stroke-linecap="round"/>
      ${m.twin ? `<path d="M12 35 q-12 -1 -13 -9" fill="none" stroke="${c1}" stroke-width="7.5" stroke-linecap="round"/>` : ''}
      <rect x="20" y="38" width="72" height="3" rx="1.5" fill="${c2}"/>
      <rect x="46" y="31" width="22" height="9" rx="2" fill="${c3}"/>
    </g>`;
  return `<svg viewBox="0 0 124 80" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"${big ? ' class="big"' : ''}>${one(-4)}${one(6)}</svg>`;
}

/** Werte für die Balken im Kaufmenü (0..1). */
function skiStats(m) {
  const clamp = (v) => Math.max(0.08, Math.min(1, v));
  return [
    ['Tempo', clamp(0.55 + (1 - m.drag) * 2.6 + m.steady * 0.3)],
    ['Wendigkeit', clamp(0.5 + (m.turn - 1) * 2.6)],
    ['Kantengriff', clamp(0.5 + (m.grip - 1) * 2.4)],
    ['Drehen in der Luft', clamp(0.45 + (m.spin - 1) * 1.6)],
    ['Verzeiht Fehler', clamp(0.35 + (m.land - 0.9) * 1.9)],
  ];
}

/** Besitz: gekaufte Ski und das zuletzt gewählte Paar. */
export class SkiLocker {
  constructor() {
    this.listeners = new Set();
    this.data = this.load();
  }

  load() {
    const fresh = { v: 1, owned: [], active: null };
    try {
      const d = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
      if (!d || !Array.isArray(d.owned)) return fresh;
      const owned = d.owned.filter((id) => SKI_MODELS[id]);
      return { v: 1, owned: [...new Set(owned)], active: owned.includes(d.active) ? d.active : owned[0] || null };
    } catch {
      return fresh; // privater Modus o. Ä.
    }
  }

  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data)); } catch { /* gilt für diese Sitzung */ }
    for (const fn of this.listeners) fn();
  }

  owns(id) {
    return this.data.owned.includes(id);
  }

  /** Gekaufte Modelle in fester Reihenfolge. */
  get list() {
    return SKI_LIST.filter((m) => this.owns(m.id));
  }

  /** Zuletzt gewähltes Paar (Modell) oder null. */
  get active() {
    return this.data.active ? SKI_MODELS[this.data.active] : null;
  }

  add(id) {
    if (!SKI_MODELS[id] || this.owns(id)) return false;
    this.data.owned.push(id);
    if (!this.data.active) this.data.active = id;
    this.save();
    return true;
  }

  select(id) {
    if (!this.owns(id) || this.data.active === id) return;
    this.data.active = id;
    this.save();
  }
}

/** Kaufmenü an der Kasse (gleicher Aufbau wie im Waffenladen). */
export class SkiShopMenu {
  constructor({ garage, locker, onOpen, onClose }) {
    this.g = garage;
    this.locker = locker;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.isOpen = false;
    this.sel = SKI_LIST[0].id;
    this.msg = null;

    const el = document.createElement('div');
    el.id = 'skishop';
    el.className = 'hidden';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', 'Sporthaus');
    document.body.appendChild(el);
    this.el = el;
    el.innerHTML = `
      <div class="gm-panel gs-panel">
        <div class="gm-head">
          <div class="gs-titles"><div class="gm-title">Sporthaus Firngrat</div><small>Ski · Service · Bekleidung · Skidorf</small></div>
          <div class="gm-wallet"><small>Kontostand</small><b></b></div>
          <button class="gm-close" data-act="close" aria-label="Schließen">✕</button>
        </div>
        <div class="gs-body">
          <div class="gs-list" role="list"></div>
          <div class="gs-detail"></div>
        </div>
      </div>`;
    this.$ = {
      wallet: el.querySelector('.gm-wallet b'),
      list: el.querySelector('.gs-list'),
      detail: el.querySelector('.gs-detail'),
    };
    el.addEventListener('pointerdown', (e) => { if (e.target === el) this.close(); });
    el.addEventListener('click', (e) => this.onClick(e));
    this.g.moneyListeners.add(() => { if (this.isOpen) this.render(); });
    this.locker.listeners.add(() => { if (this.isOpen) this.render(); });
  }

  open() {
    this.msg = null;
    this.sel = (SKI_LIST.find((m) => !this.locker.owns(m.id)) || this.locker.active || SKI_LIST[0]).id;
    if (!this.isOpen) {
      this.isOpen = true;
      this.el.classList.remove('hidden');
      this.onOpen?.();
    }
    this.render();
  }

  close() {
    if (!this.isOpen) return;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.onClose?.();
  }

  onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    const m = SKI_MODELS[this.sel];
    const say = (text, ok = true) => {
      this.msg = { text, ok };
      this.render();
    };
    if (act === 'close') this.close();
    else if (act === 'pick') {
      this.sel = b.dataset.id;
      this.msg = null;
      this.render();
    } else if (act === 'buy') {
      if (this.locker.owns(m.id)) return;
      if (!this.g.spend(m.price)) return say(`Nicht genug Geld – dir fehlen ${formatMoney(m.price - this.g.money)}.`, false);
      this.locker.add(m.id);
      this.locker.select(m.id);
      say(`${m.name} gekauft! Draußen auf dem Schnee im Waffenrad wählen – dann sind sie angeschnallt.`);
    } else if (act === 'choose') {
      this.locker.select(m.id);
      say(`${m.name} sind jetzt deine Ski fürs Waffenrad und die Lifte.`);
    }
  }

  render() {
    if (!this.isOpen) return;
    const money = this.g.money;
    this.$.wallet.textContent = formatMoney(money);
    const act = this.locker.active;
    this.$.list.innerHTML = SKI_LIST.map((m) => {
      const own = this.locker.owns(m.id);
      const price = own
        ? `<em class="gs-own">${act && act.id === m.id ? 'Gewählt' : 'Gekauft'}</em>`
        : `<em class="${m.price > money ? 'gs-short' : ''}">${formatMoney(m.price)}</em>`;
      return `<button class="gs-item${m.id === this.sel ? ' on' : ''}${own ? ' owned' : ''}" data-act="pick" data-id="${m.id}" role="listitem">
        <span class="gs-ico">${skiIcon(m)}</span>
        <span class="gs-txt"><small>${esc(m.kind)}</small><b>${esc(m.name)}</b></span>
        ${price}
      </button>`;
    }).join('');
    const view = `${this.sel}|${this.locker.owns(this.sel)}`;
    this.$.detail.innerHTML = this.detailHtml(SKI_MODELS[this.sel], money);
    if (view !== this.view) this.$.detail.scrollTop = 0;
    this.view = view;
  }

  detailHtml(m, money) {
    const own = this.locker.owns(m.id);
    const chosen = this.locker.active?.id === m.id;
    const bars = skiStats(m).map(([label, v]) => `<div class="gs-stat"><span>${label}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
    const msg = this.msg ? `<div class="gm-msg ${this.msg.ok ? 'ok' : 'err'}">${esc(this.msg.text)}</div>` : '';
    let actions;
    if (!own) {
      const short = m.price - money;
      actions = short > 0
        ? `<div class="gm-actions"><button class="gm-btn primary wide" disabled>Kaufen · ${formatMoney(m.price)}</button></div>
           <p class="gm-tip">Dir fehlen ${formatMoney(short)}. Geld bringt z. B. der Verkauf geklauter Autos in einer Werkstatt.</p>`
        : `<div class="gm-actions"><button class="gm-btn primary wide" data-act="buy">Kaufen · ${formatMoney(m.price)}</button></div>
           <p class="gm-tip">Mit Stöcken und Schuhen. Gehört dir danach für immer.</p>`;
    } else {
      actions = `<div class="gm-actions"><button class="gm-btn primary wide" data-act="choose" ${chosen ? 'disabled' : ''}>${chosen ? 'Deine Ski' : 'Diese Ski nehmen'}</button></div>
        <p class="gm-tip">Im Skigebiet sind deine Ski immer dabei: draußen auf dem Schnee im Waffenrad wählen = anschnallen. Abschnallen im Stand mit „Ski ab“.</p>`;
    }
    return `
      <div class="gs-top">
        <div class="gs-hero ski-hero">${skiIcon(m, true)}</div>
        <div class="gs-head">
          <div class="gm-brand">${esc(m.kind)}</div>
          <div class="gm-name">${esc(m.name)}</div>
          ${own ? `<span class="gs-badge">${chosen ? 'Gewählt' : 'Gekauft'}</span>` : `<div class="gm-price-big">${formatMoney(m.price)}</div>`}
        </div>
      </div>
      <p class="gs-desc">${esc(m.info)}</p>
      ${actions}
      ${msg}
      <div class="gs-stats">${bars}</div>`;
  }
}
