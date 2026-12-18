import { WEAPONS, WEAPON, weaponStats } from './weapons.js';
import { weaponIcon } from './gunmodels.js';
import { formatMoney } from './garage.js';
import { GUN_SHOPS } from './gunshops.js';

// Kaufmenü im Waffenladen: links alle Waffen, rechts Bild, Name, Preis, Werte, Kaufen;
// für gekaufte Waffen Munition (Packungen) und „In die Hand nehmen“. Bezahlt wird vom
// Kontostand (garage.js), Waffen und Munition speichert das Inventar (weapons.js).

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export class GunShopMenu {
  constructor({ garage, arsenal, survival, onOpen, onClose }) {
    this.g = garage;
    this.arsenal = arsenal;
    this.survival = survival;
    this.onOpen = onOpen;
    this.onClose = onClose;
    this.isOpen = false;
    this.shop = null;
    this.sel = WEAPONS[0].id;
    this.msg = null;

    this.el = document.getElementById('gunshop');
    this.el.innerHTML = `
      <div class="gm-panel gs-panel">
        <div class="gm-head">
          <div class="gs-titles"><div class="gm-title"></div><small></small></div>
          <div class="gm-wallet"><small>Kontostand</small><b></b></div>
          <button class="gm-close" data-act="close" aria-label="Schließen">✕</button>
        </div>
        <div class="gs-body">
          <div class="gs-list" role="list"></div>
          <div class="gs-detail"></div>
        </div>
      </div>`;
    this.$ = {
      title: this.el.querySelector('.gm-title'),
      sub: this.el.querySelector('.gs-titles small'),
      wallet: this.el.querySelector('.gm-wallet b'),
      list: this.el.querySelector('.gs-list'),
      detail: this.el.querySelector('.gs-detail'),
    };
    this.el.addEventListener('pointerdown', (e) => {
      if (e.target === this.el) this.close();
    });
    this.el.addEventListener('click', (e) => this.onClick(e));
    this.g.moneyListeners.add(() => { if (this.isOpen) this.render(); });
    this.arsenal.listeners.add(() => { if (this.isOpen) this.render(); });
  }

  open(shopId) {
    this.shop = GUN_SHOPS[shopId] || GUN_SHOPS.kaliber;
    this.msg = null;
    // zuerst die erste noch nicht gekaufte Waffe zeigen
    this.sel = (WEAPONS.find((w) => !this.arsenal.owns(w.id)) || WEAPONS[0]).id;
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

  /** Was eine volle Reserve kostet (angefangene Packungen zählen ganz). */
  fillCost(w) {
    const room = this.arsenal.ammoRoom(w.id);
    return Math.ceil(room / w.ammo.count) * w.ammo.price;
  }

  onClick(e) {
    const b = e.target.closest('[data-act]');
    if (!b || b.disabled) return;
    const act = b.dataset.act;
    const w = WEAPON[this.sel];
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
      if (this.arsenal.owns(w.id)) return;
      if (!this.g.spend(w.price)) return say(`Nicht genug Geld – dir fehlen ${formatMoney(w.price - this.g.money)}.`, false);
      this.arsenal.add(w.id);
      this.arsenal.select(w.id);
      say(`${w.name} gekauft – mit vollem Magazin (${w.mag} Schuss). Munition gibt es hier als Packung.`);
    } else if (act === 'ammo' || act === 'fill') {
      const room = this.arsenal.ammoRoom(w.id);
      if (room <= 0) return say('Die Reserve ist schon voll.', false);
      const packs = act === 'fill' ? Math.ceil(room / w.ammo.count) : 1;
      const cost = packs * w.ammo.price;
      if (!this.g.spend(cost)) return say(`Nicht genug Geld – dir fehlen ${formatMoney(cost - this.g.money)}.`, false);
      const got = this.arsenal.addAmmo(w.id, packs * w.ammo.count);
      say(`+${got} Schuss für die ${w.name}.`);
    } else if (act === 'equip') {
      this.arsenal.select(w.id);
      say(`${w.name} ist jetzt in der Hand.`);
    }
  }

  render() {
    if (!this.isOpen) return;
    const S = this.shop;
    this.$.title.textContent = S.name;
    this.$.sub.textContent = `${S.sub} · ${S.where}`;
    this.$.wallet.textContent = formatMoney(this.g.money);
    const money = this.g.money;
    this.$.list.innerHTML = WEAPONS.map((w) => {
      const own = this.arsenal.owns(w.id);
      const st = this.arsenal.state(w.id);
      const price = own
        ? `<em class="gs-own">${st.mag + st.reserve} Schuss</em>`
        : `<em class="${w.price > money ? 'gs-short' : ''}">${formatMoney(w.price)}</em>`;
      return `<button class="gs-item${w.id === this.sel ? ' on' : ''}${own ? ' owned' : ''}" data-act="pick" data-id="${w.id}" role="listitem">
        <span class="gs-ico">${weaponIcon(w.id, true)}</span>
        <span class="gs-txt"><small>${esc(w.kind)}</small><b>${esc(w.name)}</b></span>
        ${price}
      </button>`;
    }).join('');
    const view = `${this.sel}|${this.arsenal.owns(this.sel)}`;
    this.$.detail.innerHTML = this.detailHtml(WEAPON[this.sel], money);
    if (view !== this.view) this.$.detail.scrollTop = 0; // andere Waffe: oben anfangen
    this.view = view;
  }

  detailHtml(w, money) {
    const own = this.arsenal.owns(w.id);
    const st = this.arsenal.state(w.id);
    const bars = weaponStats(w).map(([label, v]) => `<div class="gs-stat"><span>${label}</span><i><b style="width:${Math.round(v * 100)}%"></b></i></div>`).join('');
    const msg = this.msg ? `<div class="gm-msg ${this.msg.ok ? 'ok' : 'err'}">${esc(this.msg.text)}</div>` : '';
    let actions;
    if (!own) {
      const short = w.price - money;
      actions = short > 0
        ? `<div class="gm-actions"><button class="gm-btn primary wide" disabled>Kaufen · ${formatMoney(w.price)}</button></div>
           <p class="gm-tip">Dir fehlen ${formatMoney(short)}. Geld bringt z. B. der Verkauf geklauter Autos in einer Werkstatt.</p>`
        : `<div class="gm-actions"><button class="gm-btn primary wide" data-act="buy">Kaufen · ${formatMoney(w.price)}</button></div>
           <p class="gm-tip">Mit vollem Magazin (${w.mag} Schuss). Munition wird separat verkauft.</p>`;
    } else {
      const room = this.arsenal.ammoRoom(w.id);
      const fill = this.fillCost(w);
      const full = room <= 0;
      const pack = w.ammo;
      const held = this.arsenal.current?.id === w.id;
      actions = `
        <div class="gs-ammo">
          <div class="gs-ammo-head"><span>Munition</span><b>${st.mag} + ${st.reserve}</b><small>/ ${w.mag} + ${w.reserveMax}</small></div>
          <div class="gs-ammo-bar"><b style="width:${Math.round((st.reserve / w.reserveMax) * 100)}%"></b></div>
          <div class="gm-actions">
            <button class="gm-btn" data-act="ammo" ${full || pack.price > money ? 'disabled' : ''}>+${pack.count} Schuss · ${formatMoney(pack.price)}</button>
            <button class="gm-btn" data-act="fill" ${full || fill > money ? 'disabled' : ''}>${full ? 'Reserve voll' : `Auffüllen · ${formatMoney(fill)}`}</button>
          </div>
        </div>
        <div class="gm-actions"><button class="gm-btn primary wide" data-act="equip" ${held ? 'disabled' : ''}>${held ? 'In der Hand' : 'In die Hand nehmen'}</button></div>`;
    }
    return `
      <div class="gs-top">
        <div class="gs-hero">${weaponIcon(w.id, true)}</div>
        <div class="gs-head">
          <div class="gm-brand">${esc(w.kind)}</div>
          <div class="gm-name">${esc(w.name)}</div>
          ${own ? '<span class="gs-badge">Gekauft</span>' : `<div class="gm-price-big">${formatMoney(w.price)}</div>`}
        </div>
      </div>
      <p class="gs-desc">${esc(w.desc)}</p>
      ${actions}
      ${msg}
      <div class="gs-stats">${bars}</div>
      <div class="gm-rows">
        <div class="gm-row"><span>Magazin</span><em>${w.mag} Schuss${w.pellets > 1 ? ` · ${w.pellets} Kugeln je Schuss` : ''}</em></div>
        <div class="gm-row"><span>Feuer</span><em>${w.auto ? 'Dauerfeuer' : 'Einzelschuss'} · ${w.rate.toLocaleString('de-DE')} / s</em></div>
        <div class="gm-row"><span>Reichweite</span><em>${w.range} m</em></div>
      </div>`;
  }
}
