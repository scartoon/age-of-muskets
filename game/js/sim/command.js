// Orders on their way from the general to the units. What each order does is in js/orders/.
// These are methods of Sim (sim.js), kept in their own file.
import { sin, cos, max, min, hypot, atan2, PI, clamp, wrap } from '../core/maths.js';
import { random } from '../core/random.js';
import { F } from '../content/facts.js';
import { ORDERS } from '../orders/index.js';

export const command = {
  // Every order goes through here. By courier it takes effect when the rider arrives.
  issue(units, order) {
    units.forEach((u, k) => {
      if (u.T.person) {
        ORDERS[order.id].person?.(this, u, order.each ? { ...order, ...order.each(u, k) } : order);
        return;
      }
      if (!this.up(u) || !u.count) return;
      const o = { ...order, seq: ++this.seq };
      if (order.each) Object.assign(o, order.each(u, k));
      const g = this.generals[u.side];
      if (this.instant || hypot(g.x - u.x, g.z - u.z) < g.T.atHand) {
        this.apply(u, o);
        return;
      }
      const w = g.queue.find(q => q.unit === u && q.order.group === o.group);
      if (w) {
        w.order = o;
        return;
      }
      g.queue.push({ unit: u, order: o, t: 2.2 + g.queue.length * 0.8 });
    });
  },

  pending(u) {
    const q = this.generals[u.side].queue
      .filter(q => q.unit === u)
      .map(q => ({
        order: q.order,
        eta: q.t + hypot(u.x - this.generals[u.side].x, u.z - this.generals[u.side].z) / F.courier + 3,
      }));
    for (const c of this.couriers)
      if (c.unit === u && c.out && !c.dead) q.push({ order: c.order, eta: this.etaOf(c), courier: c });
    return q;
  },
  /** Seconds until a courier has given his order. */
  etaOf(c) {
    return hypot(c.unit.x - c.x, c.unit.z - c.z) / F.courier + max(0.5, this.generals[c.side].T.handover - c.wait);
  },

  /** A unit receives an order. What it does then is in js/orders/. */
  apply(u, o) {
    if (!this.up(u) || (u.seqs ??= {})[o.group] > o.seq) return; // a later order has overtaken this one
    u.seqs[o.group] = o.seq;
    const def = ORDERS[o.id];
    if (!def.takes(u) || (o.group === 'move' && !this.breakOff(u, o, def))) return;
    def.apply(this, u, o);
    this.events.push({ k: 'obey', unit: u, order: o });
  },

  /** Before a unit goes anywhere it must leave what it is doing. False if it cannot. */
  breakOff(u, o, def) {
    if (u.act === 'melee') {
      if (!def.leavesMelee) return false;
      u.morale -= 8;
    }
    if (u.sq) {
      if (def.keepsSquare || o.sq === u.sq) return false;
      this.breakSquare(u.sq);
    } else if (def.onlyInSquare) return false;
    u.tested = null;
    u.target = null;
    u.dest = null;
    u.act = 'idle';
    return true;
  },

  stepRiders(dt) {
    for (const g of this.generals) {
      g.v = 0;
      if (g.dest) {
        const dx = g.dest.x - g.x,
          dz = g.dest.z - g.z,
          d = hypot(dx, dz);
        if (d < 1) g.dest = null;
        else {
          const s = min(d, g.T.pace * dt);
          g.v = g.T.pace;
          g.x += (dx / d) * s;
          g.z += (dz / d) * s;
          g.h = wrap(g.h + clamp(wrap(atan2(dx, dz) - g.h), -3 * dt, 3 * dt));
        }
      } else {
        const w = g.side ? PI : 0;
        g.h = wrap(g.h + clamp(wrap(w - g.h), -dt, dt));
      }
      for (const q of g.queue) q.t -= dt;
      while (g.queue.length && g.queue[0].t <= 0 && g.spare > 0) {
        const q = g.queue.shift();
        g.spare--;
        if (!this.up(q.unit)) {
          g.spare++;
          continue;
        }
        this.couriers.push({
          side: g.side,
          x: g.x - cos(g.h) * 3,
          z: g.z + sin(g.h) * 3,
          h: g.h,
          unit: q.unit,
          order: q.order,
          out: true,
          seed: random(),
          wait: 0,
          v: 0,
          ct: random(),
        });
        this.events.push({ k: 'courier', x: g.x, z: g.z, rider: this.couriers.at(-1) });
      }
    }
    for (const c of this.couriers) {
      c.ct += dt;
      if (c.dead) {
        c.dt += dt;
        continue;
      }
      const g = this.generals[c.side],
        t = c.out ? c.unit : g,
        back = c.out ? this.deep(c.unit) + 3 : 3;
      const tx = t.x - sin(t.h) * back,
        tz = t.z - cos(t.h) * back,
        dx = tx - c.x,
        dz = tz - c.z,
        d = hypot(dx, dz);
      if (d > 2.5) {
        c.v = min(F.courier, c.v + 4 * dt, 2 + d);
        c.h = wrap(c.h + clamp(wrap(atan2(dx, dz) - c.h), -2.6 * dt, 2.6 * dt));
        c.x += (dx / d) * c.v * dt;
        c.z += (dz / d) * c.v * dt;
        // a stray ball can always find a rider close to the firing line
        if ((c.chk = (c.chk || 0) + dt) > 1) {
          c.chk = 0;
          for (const e of this.units)
            if (
              e.side !== c.side &&
              e.T.muskets &&
              e.phase === 2 &&
              hypot(e.x - c.x, e.z - c.z) < 100 &&
              random() < 0.035
            ) {
              c.dead = true;
              c.dt = 0;
              if (c.out) this.say(`Courier killed on the way to ${c.unit.name}. The order is lost`, c.side, 'bad');
              g.spare++;
              this.events.push({ k: 'fallen', rider: c });
              break;
            }
        }
      } else if (c.out) {
        c.v = 0;
        if ((c.wait += dt) > g.T.handover) {
          c.out = false;
          if (this.up(c.unit)) {
            this.apply(c.unit, c.order);
            if (c.unit.side === this.player) {
              this.say(`${c.unit.name}: order received, ${c.order.label || 'move'}`, c.side);
            }
          }
        }
      } else {
        c.done = true;
        g.spare++;
      }
    }
    if (this.couriers.some(c => c.done)) this.couriers = this.couriers.filter(c => !c.done);
  },
};
