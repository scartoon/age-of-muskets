// The cards along the bottom: a plate of the drill book for the general and for each unit.
import { COURIERS } from '../content/rules.js';
import { el, $ } from './dom.js';
import { courier } from './courier-sign.js';
import { Paper } from './paper.js';
import { nerveOf, stateOf, weightsOn } from './state.js';
import { max, round } from '../core/maths.js';

const MOST = 12; // units with a card
const PICTURED = 7; // up to this many the cards carry pictures
const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

export class Cards {
  constructor(game) {
    this.game = game;
    this.list = [];
  }

  begin() {
    const { desk } = this.game,
      box = $('#cards');
    box.replaceChildren();
    const units = desk.mine().slice(0, MOST);
    box.classList.toggle('small', units.length > PICTURED);
    this.list = [desk.general, ...units].map((u, i) => this.card(u, i, box));
  }

  card(u, i, box) {
    const person = u.T.person,
      c = el('button', 'card' + (person ? ' person' : ''), box),
      fig = el('span', 'fig', c),
      plate = el('span', 'plate', c),
      pic = el('img', 'pic', plate),
      o = { c, u, i, plate, n: el('span', 'n', plate) };
    fig.append(person ? 'General ' : `Fig. ${ROMAN[i]} `);
    if (person || i < 10) el('kbd', '', fig).textContent = person ? 'G' : i;
    pic.src = `img/${u.grenadiers ? 'gren' : u.T.picture || 'carry'}.webp`;
    pic.alt = '';
    el('b', '', c).textContent = person ? 'The general' : u.short;
    o.s = el('span', 's', c);
    o.v = el('span', 'v', c);
    if (person) o.n.remove();
    else {
      o.m = el('span', 'bar m', c);
      o.m.title = 'Morale';
      el('i', '', o.m);
      o.l = el('span', 'bar l', c);
      o.l.title = 'Loaded';
      el('i', '', o.l);
      if (!u.T.muskets) o.l.classList.add('none');
    }
    c.title = u.name;
    c.onclick = e => this.game.desk.pick(u, e.shiftKey);
    c.ondblclick = () => this.game.look(u.cx ?? u.x, u.cz ?? u.z, 45);
    return o;
  }

  refresh() {
    const { sim, desk } = this.game;
    for (const { c, u, i, plate, n, m, l, s, v } of this.list) {
      const on = desk.sel.has(u);
      c.setAttribute('aria-pressed', on);
      if (u.T.person) {
        s.textContent = u.dest ? 'Riding' : COURIERS ? `${u.spare} of ${u.T.couriers} couriers` : 'Halted';
        if (COURIERS && v.dataset.n !== String(u.spare)) {
          v.dataset.n = u.spare;
          v.innerHTML = Array.from({ length: u.T.couriers }, (_, k) => courier(k < u.spare ? 'ready' : 'way', 16)).join(
            '',
          );
          v.className = 'v riders';
        }
      } else {
        const up = sim.up(u) && u.count,
          p = up && sim.pending(u)[0],
          nerve = up ? nerveOf(u) : '',
          why = nerve === 'Steady' || !up ? '' : weightsOn(u);
        c.classList.toggle('off', !up);
        s.classList.toggle('wait', !!p);
        n.textContent = up ? u.count : `${u.lost} lost`;
        m.firstChild.style.width = u.morale + '%';
        m.classList.toggle('low', u.morale < 45);
        l.firstChild.style.width = u.frac * 100 + '%';
        const words = !p ? stateOf(u, sim) : p.courier ? `Courier ${max(1, round(p.eta))} s` : 'Writing order';
        if (s.textContent !== words) s.textContent = words;
        v.textContent = nerve + (why ? ': ' + why : '');
        v.title = v.textContent;
        v.className = 'v ' + nerve.toLowerCase();
      }
      Paper.sheet(c, 'card' + i, { r: 4, state: on ? 'on' : '' });
      Paper.frame(plate, 'plate' + i, {});
    }
  }
}
