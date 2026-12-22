// Choosing a target, presenting, firing and where the ball goes.
// These are methods of Sim (sim.js), kept in their own file.
import { sin, cos, abs, max, hypot, atan2, exp, wrap } from '../core/maths.js';
import { random, rnd } from '../core/random.js';
import { groundBlocks } from '../content/ground.js';
import { F } from '../content/facts.js';
import { ST } from './states.js';
import { DRILLS } from './drills.js';
import { stopFiling } from './filing.js';

export const fire = {
  stepBayonet(u, dt) {
    if (!u.T.muskets || u.phase || u.bay === u.bayWant) {
      u.bt = 0;
      return;
    }
    u.bt = (u.bt || 0) + dt;
    if (u.bt > (u.bayWant ? F.fixTime : F.drawTime)) {
      u.bay = u.bayWant;
      u.bt = 0;
    }
  },

  stepFire(u, dt) {
    if (u.sq) {
      this.stepSquareFire(u, dt);
      return;
    }
    if ((u.scan -= dt) < 0) {
      u.scan = 0.5;
      u.aim =
        u.act === 'attack' &&
        u.target &&
        this.near(u.x, u.z, u.target).d < u.range &&
        abs(wrap(atan2(u.target.x - u.x, u.target.z - u.z) - u.h)) < 0.9
          ? u.target
          : this.pick(u, u.range, 0.72);
      u.masked = false;
      if (u.aim) {
        const p = this.near(u.x, u.z, u.aim);
        u.aimD = p.d;
        u.obsc = this.throughSmoke(u.x, u.z, p.x, p.z);
        if (groundBlocks(u.x, u.z, p.x, p.z)) u.aim = null;
        else
          for (const f of this.units)
            if (f !== u && f.side === u.side && f.count && f.act !== 'gone' && f.act !== 'rout') {
              for (const k of [0.3, 0.55, 0.8]) {
                const q = this.near(u.x + (p.x - u.x) * k, u.z + (p.z - u.z) * k, f);
                if (q.d < 3 && hypot(q.x - u.x, q.z - u.z) > 4) u.masked = true;
              }
            }
        if (u.masked) u.aim = null;
      }
    }
    const busy = (u.act === 'move' && u.dest) || u.act === 'charge';
    if (u.filing && (busy || u.mode !== 'roll' || u.bayWant || u.morale < 45 || u.ammo <= 0)) stopFiling(this, u);
    if (u.bay || u.bayWant || u.ammo <= 0) return;
    if (u.phase === 1) {
      u.pt -= dt;
      if (u.pt <= 0) {
        this.word(u, 'fire');
        this.discharge(u, i => this.st[i] === ST.PRESENT, 0.45);
        u.phase = 2;
        u.pt = 1.3;
      }
      return;
    }
    if (u.phase === 2) {
      u.pt -= dt;
      if (u.pt <= 0) u.phase = 0;
      return;
    }
    if (u.filing && !u.aim && (u.filing.idle += dt) > 4) stopFiling(this, u); // nobody left to fire at
    if (!u.aim || busy) {
      u.wait = 0;
      return;
    }
    // frightened men fire without waiting for the word
    if (u.mode === 'hold') {
      if (u.morale < 42 && u.aimD < 70 && u.frac > 0.3 && random() < dt * 0.08) {
        this.say(`${u.name} opens fire without orders`, u.side, 'bad');
        this.present(u, () => true, 1);
      }
      return;
    }
    if (u.dest && u.act === 'attack' && u.aimD > u.range * 0.93) return;
    if (u.mode === 'volley') {
      if (u.frac > 0.5) u.wait += dt;
      if (u.frac > 0.8 && !u.called) {
        u.called = this.t;
        this.word(u, 'ready');
      } // 'make ready' belongs just before the volley
      if (u.called && this.t - u.called > 1.8 && (u.frac > 0.93 || (u.frac > 0.75 && u.wait > 12))) {
        u.called = 0;
        this.present(u, () => true, 2.3);
        u.wait = 0;
      }
    } else if (u.morale < 45) {
      // drill breaks down into a running fire
      for (let i = u.from; i < u.from + u.n0; i++)
        if (this.st[i] === ST.FORM && this.loaded[i] && this.rank[i] < 3 && random() < dt * 0.3) {
          this.st[i] = ST.PRESENT;
          this.t0[i] = -rnd(1, 2.2);
        }
    } else if (DRILLS[u.drill].step) DRILLS[u.drill].step(this, u, dt);
    else if ((u.cyc -= dt) < 0) {
      const drill = DRILLS[u.drill],
        G = drill.turns(u),
        turn = u.grp % G,
        g = drill.next(u, turn);
      let any = 0;
      for (let i = u.from; i < u.from + u.n0; i++)
        if (this.st[i] === ST.FORM && this.loaded[i] && drill.takesPart(this, u, i, g)) {
          any++;
          this.st[i] = ST.PRESENT;
          this.t0[i] = -2 - random() * 0.4;
        }
      if (any && turn === 0) this.word(u, 'fire');
      if (drill.kneelBefore && any) {
        u.duck = g;
        u.duckT = 3.2;
      }
      u.grp++;
      u.cyc = any ? (this.reloadOf(u) * 1.12) / G : 0.8;
    }
    if (u.duckT > 0) u.duckT -= dt;
  },

  reloadOf(u) {
    return u.reload[0] * (1 - u.fusils) + u.reload[1] * u.fusils;
  },

  word(u, cmd) {
    this.events.push({ k: 'word', cmd, unit: u, x: u.x, z: u.z });
  },

  present(u, f, t) {
    this.word(u, 'present');
    u.phase = 1;
    u.pt = t;
    for (let i = u.from; i < u.from + u.n0; i++)
      if (this.st[i] === ST.FORM && this.loaded[i] && this.rank[i] < F.volleyRanks && f(i)) {
        this.st[i] = ST.PRESENT;
        this.t0[i] = 0;
      }
  },

  discharge(u, f, spread) {
    for (let i = u.from; i < u.from + u.n0; i++) if (f(i)) this.t0[i] = -random() * spread;
    for (let i = u.from; i < u.from + u.n0; i++) if (f(i) && this.t0[i] === 0) this.t0[i] = -0.001;
  },

  shoot(u, i) {
    const first = this.first[i],
      flint = this.wp[i],
      gun = u.guns[flint];
    this.st[i] = ST.FIRED;
    this.t0[i] = 0;
    this.kneel[i] =
      !u.sq && this.rank[i] === 0 && u.ranks > 2 && !(u.mode === 'roll' && DRILLS[u.drill].standing) ? 1 : 0;
    if (random() < (flint ? F.misfireFlint : F.misfireMatch) * (first ? 0.7 : 1) * (this.snag[i] ? 0.6 : 1)) {
      this.prog[i] = 0;
      this.loaded[i] = 0;
      this.snag[i]++; // the charge stays in the barrel
      this.lag[i] = 9;
      const pan = random() < F.panFlash;
      if (pan) this.addSmoke(this.x[i], this.z[i], gun.pan);
      this.events.push({ k: 'misfire', pan, gun, x: this.x[i], z: this.z[i], h: this.h[i], i, low: this.kneel[i] });
      return;
    }
    this.loaded[i] = 0;
    this.prog[i] = 0;
    this.snag[i] = 0;
    this.first[i] = 0;
    this.fired[i]++;
    u.ammo -= 1 / max(1, u.count);
    const lag = (this.lag[i] = F.lockDelay * (flint ? 0.7 : 1.2) * (0.5 + random()));
    this.events.push({ k: 'shot', x: this.x[i], z: this.z[i], h: this.h[i], i, low: this.kneel[i], gun, lag });
    this.addSmoke(this.x[i], this.z[i], gun.pan);
    this.addSmoke(this.x[i] + sin(this.h[i]) * 2.5, this.z[i] + cos(this.h[i]) * 2.5, gun.muzzle);
    const e = u.sq ? u.sq.aims[this.faceOf(u.sq, i)] : u.aim;
    if (!e || !e.count) return;
    const d = max(8, hypot(this.x[i] - e.cx, this.z[i] - e.cz) - 3);
    const p =
      F.accuracy *
      u.ball *
      exp(-d / F.accuracyFall) *
      (first ? 1.2 : 1) *
      (0.5 + u.morale / 150) *
      (1 - 0.65 * u.obsc) *
      (e.T.mounted ? 1.35 : 1) *
      (this.up(e) ? 1 : 0.6);
    const roll = random();
    if (roll > p * 1.25) return;
    const graze = roll > p; // a light wound or a ball through the coat: he stays, and is not counted among the losses

    const best = this.struck(i, e);
    if (best >= 0 && graze) {
      if (!e.T.mounted && this.st[best] === ST.FORM) this.flinch[best] = 1.4;
    } else if (best >= 0) {
      const off = abs(wrap(atan2(this.x[i] - e.x, this.z[i] - e.z) - e.h));
      this.kill(best, u, off > 1.2 ? 1.6 : 1, 'shot');
    }
  },

  // Whom does the ball meet? It flies in a straight line at about chest height, so it strikes the first man in its way: mostly the
  // front rank. Men behind are hit through the gaps between the files, over a kneeling man, or when the fire comes in at a slant.
  struck(i, e) {
    const s = sin(this.h[i]),
      c = cos(this.h[i]),
      X = this.x[i],
      Z = this.z[i],
      wide = e.T.mounted ? 0.42 : 0.24;
    let aim = -1,
      as = 1e9;
    for (let j = e.from; j < e.from + e.n0; j++) {
      if (this.st[j] >= ST.DEAD) continue;
      const a = abs(-c * (this.x[j] - X) + s * (this.z[j] - Z)) + this.rank[j];
      if (a < as) {
        as = a;
        aim = j;
      }
    }
    if (aim < 0) return -1;
    for (let k = 0; k < 6; k++) {
      const off = (random() + random() + random() - 1.5) * 8,
        dx = this.x[aim] + c * off - X,
        dz = this.z[aim] - s * off - Z,
        D = hypot(dx, dz) || 1,
        ux = dx / D,
        uz = dz / D;
      let hit = -1,
        near = 1e9;
      for (let j = e.from; j < e.from + e.n0; j++) {
        if (this.st[j] >= ST.DEAD || this.down[j] > 0) continue;
        const px = this.x[j] - X,
          pz = this.z[j] - Z,
          b = px * ux + pz * uz;
        if (b < near && b > 0 && abs(pz * ux - px * uz) < wide && !(this.kneel[j] && random() < 0.4)) {
          near = b;
          hit = j;
        }
      }
      if (hit >= 0) return hit;
    }
    return aim;
  },
};
