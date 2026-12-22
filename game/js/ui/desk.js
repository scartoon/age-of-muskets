// The player's desk: what is selected, what the pointer is over, and orders on their way out. The keys, buttons and mouse all come
// here, and so does each order's press() in js/orders/. It knows nothing of how things look on the page.
import { F } from '../content/facts.js';
import { ORDERS, canTake, order } from '../orders/index.js';
import { PI, abs, atan2, ceil, cos, floor, hypot, max, min, round, sin, wrap } from '../core/maths.js';

const DOUBLE = 380; // milliseconds between two right-clicks that count as one double click
const NOBODY = 'Select one of your units first.';

export class Desk {
  /** hooks: say(text), sent(list, order) once orders have gone out, picked(u) when one unit is selected. */
  constructor(hooks) {
    this.hooks = hooks;
    this.sel = new Set();
    this.reset(null, 0);
  }

  reset(sim, side) {
    this.sim = sim;
    this.side = side;
    this.sel.clear();
    this.hover = null; // the unit under the pointer
    this.aiming = null; // an order that waits for an enemy to be pointed out
    this.fresh = true; // something changed: redraw the panels now
  }

  say(text) {
    this.hooks.say(text);
  }

  // ---------- who ----------
  get general() {
    return this.sim.generals[this.side];
  }
  /** Our units, without the general. */
  mine() {
    return this.sim.units.filter(u => u.side === this.side);
  }
  fit(u) {
    return u.T.person || (this.sim.up(u) && u.count > 0);
  }
  /** Everything selected that can still take orders, the general included. */
  chosen() {
    return [...this.sel].filter(u => this.fit(u));
  }
  /** The same without the general. */
  troops() {
    return this.chosen().filter(u => !u.T.person);
  }
  get foe() {
    return this.hover && this.hover.side !== this.side ? this.hover : null;
  }

  /** Selects one unit. add: keep the others, or drop this one if it was selected already. */
  pick(u, add) {
    if (!add) this.sel.clear();
    if (add && this.sel.has(u)) this.sel.delete(u);
    else {
      this.sel.add(u);
      this.hooks.picked(u);
    }
    this.fresh = true;
  }
  select(list) {
    for (const u of list) this.sel.add(u);
    this.fresh = true;
  }
  clear() {
    this.sel.clear();
    this.fresh = true;
  }

  /** The unit of ours, or of theirs, at a point of the ground. */
  at(p, ours) {
    const { sim, side, general: g } = this;
    if (ours && hypot(g.x - p.x, g.z - p.z) < 6) return g;
    let best = null,
      most = ours ? 5 : 9;
    for (const u of sim.units) {
      if ((u.side === side) !== ours || !u.count || u.act === 'gone' || (ours && !sim.up(u))) continue;
      const d = u.act === 'rout' ? hypot(u.cx - p.x, u.cz - p.z) - 14 : sim.near(p.x, p.z, u).d;
      if (d < most) {
        most = d;
        best = u;
      }
    }
    return best;
  }

  /** A right-click: is it the second of a double click, by the same units? */
  twice() {
    const now = performance.now(),
      who = [...this.sel],
      last = this.lastRight,
      same = last && who.length === last.who.length && who.every((u, k) => u === last.who[k]);
    this.lastRight = { at: now, who };
    return !!same && now - last.at < DOUBLE;
  }

  // ---------- orders ----------
  /** The button or key of an order. */
  press(id) {
    const def = ORDERS[id];
    if (!this.chosen().length) {
      this.say(NOBODY);
      return;
    }
    if (def.press) def.press(this);
    else if (def.aim) this.aim(id);
    else this.send(id);
  }

  /** An order that needs an enemy: the one under the pointer, or the next one clicked. Twice goes without. */
  aim(id) {
    if (this.foe) this.send(id, { target: this.foe });
    else if (this.aiming === id) this.send(id);
    else {
      this.aiming = id;
      this.say(ORDERS[id].aim);
      return;
    }
    this.aiming = null;
  }
  /** The click that points out the enemy. */
  aimedAt(foe) {
    const id = this.aiming;
    this.aiming = null;
    if (foe) this.send(id, { target: foe });
    else this.say('No enemy there. The order is called off.');
  }

  /** Sends an order to everyone selected who can take it, or to a list. data: what the order needs, see js/orders/. */
  send(id, data = {}, list = this.chosen()) {
    const { sim, side } = this,
      def = ORDERS[id];
    if (!list.length) {
      this.say(NOBODY);
      return;
    }
    const takes = list.filter(u => canTake(id, u));
    if (!takes.length) {
      this.say(def.only || 'The general cannot do that.');
      return;
    }
    const o = order(id, data, side),
      warning = def.warn?.(takes, o);
    if (warning) this.say(warning);
    sim.issue(takes, o);
    this.fresh = true;
    if (!sim.instant && sim.couriers.length + this.general.queue.length > this.general.T.couriers)
      this.say('All six couriers are out. The order waits for one to return.');
    this.hooks.sent(takes, o);
  }

  /** Right-click on an enemy: musketeers close to firing range, horse and pikes go in with cold steel. hard: everyone charges. */
  engage(foe, hard) {
    const L = this.troops();
    if (!L.length) {
      this.say(this.chosen().length ? 'The general does not fight. Select a unit to attack.' : NOBODY);
      return;
    }
    const shoot = L.filter(u => !hard && u.T.muskets),
      charge = L.filter(u => !shoot.includes(u));
    if (charge.length) this.send('charge', { target: foe }, charge);
    if (shoot.length) this.send('attack', { target: foe }, shoot);
  }

  /** Right-click on the ground, or a line dragged out from a to b. */
  march(a, b, pace) {
    const places = this.lineUp(a, b, pace);
    if (!places.length) return;
    const of = new Map(places.map(o => [o.u, o]));
    this.send('move', {
      each: u => {
        const { x, z, h, files, pace } = of.get(u);
        return { x, z, h, files, pace };
      },
    });
  }

  /** Shares a line on the ground between the selected units: [{ u, x, z, h, files, pace }]. A short one keeps them as they stand. */
  lineUp(a, b, pace) {
    const all = this.chosen(),
      L = all.filter(u => !u.T.person),
      persons = all.filter(u => u.T.person),
      W = hypot(b.x - a.x, b.z - a.z);
    if (!L.length) return persons.map(u => ({ u, x: b.x, z: b.z, h: u.h, pace }));
    if (W < 8) {
      const n = L.length,
        cx = L.reduce((s, u) => s + u.x, 0) / n,
        cz = L.reduce((s, u) => s + u.z, 0) / n,
        far = hypot(a.x - cx, a.z - cz) > 40,
        way = atan2(a.x - cx, a.z - cz),
        turn = far && n === 1 && abs(wrap(way - L[0].h)) < 1.9;
      return all.map(u => ({ u, x: a.x + (u.x - cx), z: a.z + (u.z - cz), h: turn ? way : u.h, pace }));
    }
    let dx = (b.x - a.x) / W,
      dz = (b.z - a.z) / W,
      h = atan2(-dz, dx);
    if (cos(h - (this.side ? PI : 0)) < 0) h = wrap(h + PI); // face the enemy's side of the field
    const rx = -cos(h),
      rz = sin(h);
    if (dx * rx + dz * rz < 0) [a, b] = [b, a];
    const battalion = u => u.look.replace(/G$/, ''),
      row = [...L].sort((p, q) => p.x * rx + p.z * rz - (q.x * rx + q.z * rz)), // each keeps its place in the line
      gap = i => {
        const p = row[i],
          q = row[i + 1];
        if (!q) return 0;
        if (p.T.mounted || battalion(p) !== battalion(q)) return F.battalionGap;
        return p.look === q.look ? 0.8 : 5;
      },
      men = row.reduce((s, u) => s + u.files * u.T.fileW, 0),
      k = max(0.2, (W - row.reduce((s, _, i) => s + gap(i), 0)) / men);
    let at = 0;
    const places = row.map((u, i) => {
      const files = max(ceil(u.count / 8), min(floor(u.count / 2), round(u.files * k))),
        w = files * u.T.fileW,
        o = { u, x: a.x + rx * (at + w / 2), z: a.z + rz * (at + w / 2), h, files, pace };
      at += w + gap(i);
      return o;
    });
    const mx = (a.x + b.x) / 2 - sin(h) * 45,
      mz = (a.z + b.z) / 2 - cos(h) * 45;
    return [...places, ...persons.map(u => ({ u, x: mx, z: mz, h, pace }))]; // the general behind the middle
  }
}
