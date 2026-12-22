// Nerve, fatigue, running away and coming back.
// These are methods of Sim (sim.js), kept in their own file.
import { min, max, PI, hypot, clamp } from '../core/maths.js';
import { random } from '../core/random.js';
import { ST } from './states.js';

export const morale = {
  stepMorale(u, dt) {
    const g = this.generals[u.side],
      near = hypot(g.x - u.x, g.z - u.z) < g.T.steadies,
      loss = 1 - u.count / u.n0;
    const cap = u.base - loss * 75 + (near ? 9 : 0) - u.fatigue * 14;
    u.near = near;
    u.morale = clamp(u.morale + clamp(cap - u.morale, -3, near ? 1.1 : 0.6) * dt, 0, 100);
    const moving = u.speed > u.T.walk * 1.25;
    u.fatigue = clamp(
      u.fatigue +
        (u.act === 'melee' ? 0.008 : moving ? (u.pace === 'run' ? 0.013 : 0.0055) : u.speed > 0.2 ? 0.0004 : -0.0018) *
          dt,
      0,
      1,
    );
    if (u.act === 'rout') {
      u.routT += dt;
      if (u.routT > 14 && u.rallied < 1 && u.count > u.n0 * 0.35) {
        const f = this.foes(u).some(e => this.up(e) && hypot(e.x - u.cx, e.z - u.cz) < 110);
        if (!f && random() < dt * (near ? 0.22 : 0.07)) {
          u.act = 'idle';
          u.rallied++;
          u.morale = 46;
          u.base = max(40, u.base - 14);
          u.x = u.cx;
          u.z = u.cz;
          u.h = u.side ? PI : 0;
          u.dest = null;
          u.mode = 'hold';
          u.phase = 0;
          for (let i = u.from; i < u.from + u.n0; i++)
            if (this.st[i] === ST.ROUT) {
              this.st[i] = ST.FORM;
              this.noArm[i] = 0;
            }
          this.dress(u, u.count / 4);
          this.say(`${u.name} has rallied`, u.side, 'good');
        }
      }
    } else if (u.morale < 19) this.rout(u);
  },

  rout(u) {
    if (!this.up(u)) return;
    if (u.sq) {
      const sq = u.sq,
        half = this.ready(sq) < 0.8;
      for (const q of sq.units) if (q !== u && q.sq === sq) q.morale -= half ? 30 : 14;
      this.breakSquare(sq, false);
      for (const q of sq.units)
        if (q.act === 'square') {
          q.x = q.cx;
          q.z = q.cz;
          q.act = 'idle';
          this.dress(q, q.home.files);
        }
    }
    u.act = 'rout';
    u.routT = 0;
    u.phase = 0;
    u.dest = null;
    u.target = null;
    u.morale = min(u.morale, 18);
    u.bayWant = 0;
    for (let i = u.from; i < u.from + u.n0; i++)
      if (this.st[i] < ST.ROUT) {
        this.st[i] = ST.ROUT;
        this.v[i] = 0;
        this.noArm[i] = random() < 0.55 && !u.T.mounted ? 1 : 0;
        this.t0[i] = random() * 1.2;
      }
    this.say(`${u.name} breaks and runs`, u.side, 'bad');
    this.events.push({ k: 'rout', x: u.x, z: u.z });
    for (const f of this.units)
      if (f !== u && this.up(f)) {
        const d = hypot(f.x - u.x, f.z - u.z);
        if (f.side === u.side && d < 95) f.morale -= 9;
        else if (f.side !== u.side && d < 95) f.morale = min(100, f.morale + 7);
      }
  },

  // 0 calm to 1 desperate: the enemy closing, losses, cartridges running out, nerve going. The voices choose their takes by it.
  stress(u) {
    let d = 400;
    for (const e of this.units) if (e.side !== u.side && this.up(e) && e.count) d = min(d, hypot(e.x - u.x, e.z - u.z));
    const low = u.T.muskets ? 1 - u.ammo / u.rounds : 0;
    return clamp(0.35 * (1 - d / 200) + (1.1 * u.lost) / u.n0 + 0.3 * low * low + 0.4 * (1 - u.morale / 70), 0, 1);
  },
};
