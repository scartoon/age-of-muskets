// What hangs over each unit on the field: its strength, its nerve, what its officer calls out, and the courier it waits for.
// Also a tag over the general, and one over each of our couriers with the order carried and the seconds until it arrives.
import { height } from '../content/ground.js';
import { max, min, round } from '../core/maths.js';
import { courier, courierNames } from './courier-sign.js';
import { $, el } from './dom.js';
import { Paper } from './paper.js';
import { about } from './state.js';

const LOST_SHOWN = 4; // seconds the count of the last losses stays up

export class Tags {
  constructor(game) {
    this.game = game;
  }

  begin() {
    const { sim, desk, side } = this.game;
    this.box = $('#tags');
    this.box.replaceChildren();
    this.riders = new Map(); // courier: its tag
    this.list = [...sim.units, sim.generals[side]].map(u => {
      const own = u.side === side,
        e = el('div', `tag ${own ? 'own' : 'foe'}${u.T.person ? ' person' : ''}`, this.box);
      e.innerHTML = '<span class="lab"><b></b></span><i><u></u></i><s></s><em></em>';
      const t = {
        u,
        e,
        own,
        lab: e.firstChild,
        number: e.querySelector('b'),
        nerve: e.children[1].firstChild,
        lost: e.children[2],
        words: e.children[3],
      };
      Object.assign(t, { told: 0, fresh: 0, freshT: 0, sayT: 0, seen: 1 });
      if (u.T.person) {
        t.number.textContent = 'General';
        e.children[1].remove();
      }
      if (own) {
        t.chip = el('span', 'chip', e);
        t.chip.hidden = true;
        t.chip.onclick = ev => {
          ev.stopPropagation();
          this.game.camera.follow(t.chip.rider || sim.generals[side]);
        };
        e.onclick = ev => desk.pick(u, ev.shiftKey);
        e.oncontextmenu = ev => ev.preventDefault();
      } else {
        e.oncontextmenu = ev => {
          ev.preventDefault();
          if (desk.sel.size) desk.engage(u, desk.twice());
        };
      }
      return t;
    });
    this.of = new Map(this.list.map(t => [t.u, t]));
  }

  /** Words over a unit for a few seconds. */
  say(u, words, means, seconds) {
    const t = this.of.get(u);
    if (!t || !words) return;
    t.words.textContent = words;
    t.words.title = means || '';
    t.words.className = 'on';
    t.sayT = seconds;
  }

  place(e, x, z, up) {
    const p = this.game.view.project(x, height(x, z) + up + this.game.view.eye.dist * 0.012, z);
    e.style.display = p.ok ? '' : 'none';
    if (p.ok) e.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) translate(-50%,-100%)`;
    return p.ok;
  }

  /** Every frame: tags follow their units. refresh: also bring the figures up to date. */
  frame(dt, refresh) {
    const { sim, view, desk, marks } = this.game,
      c = view.cam.position;
    for (const t of this.list) {
      const { u, e } = t;
      if (!u.count || u.act === 'gone' || (u.sq && u.sq.units.find(q => q.sq === u.sq && q.count) !== u)) {
        e.style.display = 'none'; // a square has one tag for all its units
        continue;
      }
      const x = u.cx ?? u.x,
        z = u.cz ?? u.z;
      if (!this.place(e, x, z, u.T.mounted ? 4.6 : 3.6)) continue;
      if (!t.own) {
        // smoke hides the enemy from the general's eye as well
        const thick = sim.throughSmoke(c.x, c.z, x, z) * (c.y < 40 ? 1 : 0.4);
        t.seen += ((thick > 0.8 ? 0.12 : 1) - t.seen) * min(1, dt * 2);
        e.style.opacity = t.seen;
      }
      if (refresh) {
        e.classList.toggle('sel', desk.sel.has(u));
        this.paper(t, 'tag' + (u.id ?? 'general'), desk.sel.has(u));
        if (!u.T.person) this.figures(t, sim, marks.aimed.get(u));
      }
      if (!u.T.person) this.losses(t, dt);
      if (t.sayT > 0 && (t.sayT -= dt) <= 0) t.words.className = '';
    }
    this.couriers(sim);
  }

  /** The slip of paper behind the words. Drawn again only when its size or state changes. */
  paper(t, id, on) {
    const key = `${t.lab.textContent.length} ${on}`;
    if (t.key === key || !t.lab.offsetWidth) return;
    t.key = key;
    Paper.sheet(t.lab, id, { r: 3, rough: 0.6, state: on ? 'on' : '' });
  }

  figures(t, sim, aim) {
    const { u, e } = t,
      men = u.sq ? u.sq.units.reduce((s, q) => s + (q.sq === u.sq ? q.count : 0), 0) : u.count;
    t.number.textContent = t.own ? men : '~' + about(men);
    t.nerve.style.width = u.morale + '%';
    e.classList.toggle('run', u.act === 'rout');
    e.classList.toggle('aim', !!aim);
    e.classList.toggle('hot', !!aim?.charge);
    if (!t.own) return;
    const p = sim.up(u) && sim.pending(u)[0];
    t.chip.hidden = !p;
    if (!p) return;
    const state = p.courier ? 'way' : 'wait';
    if (t.chip.dataset.state !== state) {
      t.chip.dataset.state = state;
      t.chip.innerHTML = courier(state, 20) + '<span></span>';
    }
    t.chip.rider = p.courier;
    t.chip.title = `${courierNames[state]}: ${p.order.label}. Click to follow.`;
    t.chip.lastChild.textContent = `${max(1, round(p.eta))} s`;
  }

  /** What the last few seconds cost. */
  losses(t, dt) {
    const { u } = t;
    if (u.lost > t.told) {
      t.fresh = (t.freshT > 0 ? t.fresh : 0) + u.lost - t.told;
      t.told = u.lost;
      t.freshT = LOST_SHOWN;
      t.lost.textContent = `${t.fresh} down`;
      t.lost.className = 'on';
    } else if (t.freshT > 0 && (t.freshT -= dt) <= 0) t.lost.className = '';
  }

  couriers(sim) {
    const { side } = this.game;
    for (const [c, r] of this.riders)
      if (c.done || (c.dead && c.dt > 6) || !sim.couriers.includes(c)) {
        r.e.remove();
        this.riders.delete(c);
      }
    for (const c of sim.couriers) {
      if (c.side !== side || c.done || (c.dead && c.dt > 6)) continue;
      let r = this.riders.get(c);
      if (!r) {
        const e = el('div', 'tag ride', this.box);
        e.innerHTML = '<span class="lab"><span></span><b></b></span>';
        e.onclick = () => this.game.camera.follow(c);
        this.riders.set(
          c,
          (r = { e, lab: e.firstChild, icon: e.querySelector('span span'), text: e.querySelector('b'), state: '' }),
        );
      }
      const state = c.dead ? 'lost' : c.out ? 'way' : 'back';
      if (r.state !== state) {
        r.state = state;
        r.icon.innerHTML = courier(state, 26);
        r.e.className = 'tag ride ' + state;
        r.e.title = courierNames[state];
      }
      const eta = max(0, round(sim.etaOf(c))),
        words = c.dead ? 'Order lost' : c.out ? `${c.order.label}, ${c.wait > 0 ? 'handing over' : `${eta} s`}` : '';
      if (r.text.textContent !== words) r.text.textContent = words;
      if (this.place(r.e, c.x, c.z, 3.6)) this.paper(r, 'ride', false);
    }
  }
}
