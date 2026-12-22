// Whole units moving, turning and charging.
// These are methods of Sim (sim.js), kept in their own file.
import { sin, cos, abs, min, max, hypot, atan2, clamp, wrap } from '../core/maths.js';
import { random, rnd } from '../core/random.js';
import { height, slope } from '../content/ground.js';

export const movement = {
  stepMove(u, dt) {
    u.speed = 0;
    if (u.act === 'attack' || u.act === 'charge') {
      if (!u.target || !u.target.count || u.target.act === 'gone' || (u.act === 'attack' && !this.up(u.target))) {
        u.act = 'idle';
        u.dest = null;
        u.target = null;
        u.bayWant = u.act === 'charge' ? 1 : u.bayWant;
        return;
      }
      const p = this.near(u.x, u.z, u.target),
        h = p.d < 4 ? u.h : atan2(p.x - u.x, p.z - u.z);
      if (u.act === 'attack') {
        const want = u.T.muskets ? u.range * 0.88 : 70;
        if (p.d > (u.dest ? want : want * 1.25)) u.dest = { x: p.x - sin(h) * want, z: p.z - cos(h) * want, h };
        else {
          u.dest = null;
          if (abs(wrap(h - u.h)) > 0.3) u.dest = { x: u.x, z: u.z, h };
        }
      } else if (!this.stepCharge(u, p, h, dt)) return;
    }
    if (this.space.carried(u)) return; // his battalion marches as one line
    const D = this.space.goal(u);
    if (!D) return;
    if (u.phase || u.bay !== u.bayWant) return; // stand still to fire or to fix bayonets
    const dx = D.x - u.x,
      dz = D.z - u.z,
      d = hypot(dx, dz),
      T = u.T;
    let sp = T[u.pace] * (1 - clamp(slope(u.x, u.z, atan2(dx, dz)) * 1.6, -0.08, 0.5)) * (1 - u.fatigue * 0.3);
    if (u.act !== 'charge') sp *= u.ease;
    if (u.lag > (u.act === 'charge' && u.pace === 'run' ? 6 : 2.2)) sp *= 0.45; // men running in do not wait to dress their ranks
    const turnTo = (h, dt) => {
      const w = min(0.9, (sp * 1.25) / max(6, this.front(u) * 0.5)),
        a = wrap(h - u.h);
      u.h = wrap(u.h + clamp(a, -w * dt, w * dt));
      return abs(a);
    };
    if (d > 0.6) {
      const dir = atan2(dx, dz),
        off = abs(wrap(dir - u.h));
      if (d < 16 && off > 0.8) {
        const s = min(d, T.walk * 0.6 * dt);
        u.x += (dx / d) * s;
        u.z += (dz / d) * s;
        u.speed = T.walk * 0.6;
        turnTo(D.h, dt);
        return;
      }
      if (off > 2.1) {
        this.flip(u);
        return;
      }
      turnTo(dir, dt);
      if (off < 0.5) {
        const s = min(d, sp * dt * (1 - off));
        u.x += sin(u.h) * s;
        u.z += cos(u.h) * s;
        if (d < 6) {
          u.x += dx * dt * 0.4;
          u.z += dz * dt * 0.4;
        }
      }
      u.speed = sp;
      if (u.act !== 'charge')
        for (const e of this.foes(u))
          if (this.up(e) && this.gap(u, e) < 9) {
            u.dest = null;
            u.act = 'idle';
            break;
          }
    } else {
      const a = abs(wrap(D.h - u.h));
      if (a > 2.1) this.flip(u);
      else if (a > 0.02) {
        turnTo(D.h, dt);
        u.speed = T.walk;
      } else {
        u.dest = null;
        if (u.act === 'move') u.act = 'idle';
      }
    }
  },

  // Most charges were decided by nerve before anyone crossed bayonets.
  stepCharge(u, p, h, dt) {
    const e = u.target,
      horse = u.T.mounted;
    u.chT += dt;
    if (u.T.muskets && u.bay < 1) return false;
    const gap = this.gap(u, e),
      near = u.T.runFrom;
    u.pace = gap < near ? 'run' : 'quick';
    u.dest = { x: p.x + sin(h) * 6, z: p.z + cos(h) * 6, h };
    if (gap < 260) e.shaken = max(e.shaken, 0);
    if (gap < (horse ? 40 : 22) && u.tested !== e && this.up(e)) {
      u.tested = e;
      const sq = e.sq,
        firm = sq && this.ready(sq) > 0.8,
        flank = sq ? 0 : abs(wrap(atan2(u.x - e.x, u.z - e.z) - e.h)),
        inMelee = e.act === 'melee',
        charging = e.act === 'charge';
      let nerve =
        e.morale +
        (horse &&
        e.T.muskets &&
        this.units.some(q => q.side === e.side && q.T.pikes && this.up(q) && this.gap(q, e) < 12)
          ? 9
          : 0) +
        e.frac * (e.T.muskets && e.mode !== 'hold' ? 10 : 4) +
        rnd(-13, 13) -
        (u.count / max(1, e.count) - 1) * 9 +
        (height(e.x, e.z) - height(u.x, u.z)) * 1.2 +
        (charging ? 14 : 0);
      if (sq)
        nerve += firm ? (horse ? (sq.P ? 32 : 20) : 0) : horse ? -20 : -8; // a square caught half formed is worse off than a line
      else if (e.T.pikes) nerve += horse ? 24 : 8;
      if (!sq && e.T.muskets) nerve += e.bay ? 7 : horse ? -15 : -7;
      if (flank > 1.1 && !inMelee) nerve -= 22;
      if (nerve < 37 && !inMelee) {
        this.say(`${e.name} will not stand to the charge of ${u.name}`, e.side, 'bad');
        this.rout(e);
        e.shaken = 0;
      } else if (
        horse &&
        !e.T.mounted &&
        flank < 1 &&
        !inMelee &&
        random() < (sq ? (firm ? (sq.P ? 0.92 : 0.7) : 0.08) : e.T.pikes ? 0.82 : e.bay ? 0.45 : 0.12)
      ) {
        this.say(`${u.name}: the horses refuse the ${sq ? 'square' : e.T.pikes ? 'pikes' : 'bayonets'}`, u.side, 'bad');
        u.morale -= 10;
        u.refuse = true;
      } else if (u.morale + rnd(-10, 10) < 38) {
        this.say(`${u.name}'s charge falters`, u.side, 'bad');
        u.act = 'idle';
        u.dest = null;
        u.morale -= 4;
        return false;
      }
    }
    if (u.refuse && gap < 14) {
      this.impacts.balk(u, e);
      u.refuse = false;
      const a = u.h;
      u.act = 'move';
      u.pace = 'quick';
      u.target = null;
      u.dest = { x: u.x - sin(a) * 110, z: u.z - cos(a) * 110, h: a };
      return true;
    }
    if (horse && e.T.mounted && gap < 40 && this.up(e)) this.impacts.close(u, e);
    if (gap < (horse ? 3 : 2.4)) {
      if (!this.up(e)) {
        if (u.chT > 40 || !horse) {
          u.act = 'idle';
          u.dest = null;
          u.target = null;
          return false;
        }
      }
      this.startMelee(u);
      if (this.up(e)) this.startMelee(e);
      this.impacts.begin(u, e);
      this.events.push({ k: 'clash', x: u.x, z: u.z });
      return false;
    }
    return true;
  },
};
