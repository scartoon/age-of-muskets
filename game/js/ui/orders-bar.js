// The page of orders and its tooltips, made from js/orders/. A new order with a 'name' gets its picture, key and tooltip here by itself.
import { ORDERS, canTake } from '../orders/index.js';
import { $, el } from './dom.js';
import { Paper } from './paper.js';

const WAIT = 250; // milliseconds the pointer rests on a button before its tooltip shows
const ofUnits = (v, L) => (typeof v === 'function' ? v(L) : v);

export class OrdersBar {
  constructor(game) {
    this.game = game;
    this.buttons = [];
    const { desk } = game;
    $('#orders').replaceChildren();
    $('#choices').replaceChildren();
    for (const [id, def] of Object.entries(ORDERS)) {
      if (!def.name) continue;
      if (def.choices) {
        const set = el('span', 'choices', $('#choices'));
        set.setAttribute('role', 'group');
        set.setAttribute('aria-label', def.name);
        set.append(def.name + ' ');
        for (const c of def.choices) {
          const { name, title, tip, ...data } = c;
          this.button(set, { id, def, choice: c, title, tip, words: name }, () => desk.send(id, data));
        }
      } else this.button($('#orders'), { id, def, title: def.title, tip: def.tip }, () => desk.press(id));
    }
  }

  button(parent, b, press) {
    b.e = el('button', '', parent);
    b.e.dataset.o = b.id;
    b.takes = [];
    if (b.choice) b.e.textContent = b.words;
    else {
      b.plate = el('span', 'plate', b.e);
      b.pic = el('img', 'pic', b.plate);
      b.pic.alt = '';
      if (b.def.key) el('kbd', '', b.plate).textContent = b.def.key.toUpperCase();
      b.name = el('b', '', b.e);
    }
    b.e.onclick = () => {
      press();
      b.e.blur();
    };
    this.tooltip(b);
    this.buttons.push(b);
  }

  tooltip(b) {
    const tip = $('#tip');
    let timer = 0;
    const show = () => {
        const { side, desk } = this.game;
        tip.replaceChildren();
        el('b', '', tip).textContent = b.title || ofUnits(b.def.name, b.takes);
        if (b.def.key && !b.choice) el('kbd', '', tip).textContent = b.def.key.toUpperCase();
        if (b.def.period && !b.choice && !side) {
          const fr = el('em', '', tip);
          fr.lang = 'fr';
          fr.textContent = b.def.period;
        }
        el('p', '', tip).textContent = ofUnits(b.tip ?? '', side);
        if (!b.takes.length && desk.chosen().length)
          el('p', 'no', tip).textContent = b.def.only || 'The general cannot do that himself.';
        tip.hidden = false;
        const r = b.e.getBoundingClientRect(),
          top = Math.min(r.top, $('#info').getBoundingClientRect().top),
          t = tip.getBoundingClientRect(),
          zoom = tip.currentCSSZoom || 1;
        tip.style.left =
          Math.max(8, Math.min(innerWidth - t.width - 8, r.left + r.width / 2 - t.width / 2)) / zoom + 'px';
        tip.style.top = Math.max(8, top - t.height - 10) / zoom + 'px';
        Paper.sheet(tip, 'tip' + b.id, { r: 4, ghost: 0.16 });
      },
      hide = () => {
        clearTimeout(timer);
        tip.hidden = true;
      };
    b.e.addEventListener('pointerenter', () => {
      timer = setTimeout(show, WAIT);
    });
    b.e.addEventListener('pointerleave', hide);
    b.e.addEventListener('focus', () => b.e.matches(':focus-visible') && show());
    b.e.addEventListener('blur', hide);
    b.e.addEventListener('pointerdown', hide);
  }

  /** Which orders apply to what is selected, and which are in force. A button that does not apply says why when pressed. */
  refresh() {
    const L = this.game.desk.chosen();
    for (const b of this.buttons) {
      const { active, when } = b.def;
      b.takes = L.filter(u => canTake(b.id, u));
      b.e.hidden = !!when && !L.some(when);
      b.e.setAttribute('aria-disabled', !b.takes.length);
      const on = !!active && b.takes.length > 0 && b.takes.every(u => active(u, b.choice));
      if (active) b.e.setAttribute('aria-pressed', on);
      if (b.choice) continue;
      const name = ofUnits(b.def.name, b.takes),
        picture = `img/${ofUnits(b.def.picture || 'carry', b.takes)}.webp`;
      if (b.name.textContent !== name) b.name.textContent = name;
      if (b.pic.getAttribute('src') !== picture) b.pic.src = picture;
      Paper.frame(b.plate, 'order' + b.id, { state: on ? 'on' : '' });
    }
  }
}
