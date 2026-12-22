// Each man on his own: walking, facing, and the drill he is going through.
// These are methods of Sim (sim.js), kept in their own file.
import { sin, cos, abs, min, max, hypot, atan2, exp, clamp, wrap } from '../core/maths.js';
import { FIELD } from '../content/ground.js';
import { C, CLIPS } from '../content/clips.js';
import { F } from '../content/facts.js';
import { ST } from './states.js';
import { DRILLS } from './drills.js';
import { goesBack, onWay } from './filing.js';

export const men = {
  play(i, clip, dt, speed = 1) {
    speed *= 0.88 + 0.24 * this.quick[i];
    const list = CLIPS[this.units[this.uid[i]].T.clips];
    if (this.clip[i] !== clip) {
      this.clip[i] = clip;
      this.ct[i] = list[clip].loop ? this.seed[i] * list[clip].dur : 0;
    } else {
      let t = this.ct[i] + dt * speed;
      const L = list[clip];
      if (t >= L.dur) t = L.loop ? t % L.dur : L.dur;
      this.ct[i] = t;
    }
  },

  walkTo(i, tx, tz, sp, dt) {
    const dx = tx - this.x[i],
      dz = tz - this.z[i],
      d = hypot(dx, dz),
      want = min(sp, d / max(dt, 0.12));
    this.v[i] += clamp(want - this.v[i], -9 * dt, (this.units[this.uid[i]].T.mounted ? 4 : 5) * dt);
    if (d < 0.03) {
      this.v[i] = 0;
      return d;
    }
    const s = min(d, this.v[i] * dt);
    this.x[i] += (dx / d) * s;
    this.z[i] += (dz / d) * s;
    return d;
  },

  face(i, h, rate, dt) {
    this.h[i] = wrap(this.h[i] + clamp(wrap(h - this.h[i]), -rate * dt, rate * dt));
  },

  stepMen(u, dt) {
    const T = u.T,
      horse = T.mounted,
      charging = u.act === 'charge' && u.pace === 'run',
      top = u.T.run * u.T.spurt, // men catching up
      cap = u.sq ? 2.1 : u.act === 'charge' ? top : max(u.speed * 1.55, horse ? 3.2 : 1.7),
      o = {},
      now = { moving: false, v: 0, charging, facing: 0, watched: T.watch?.(this, u) };
    let lag = 0,
      m = 0;
    for (let i = u.from, e = u.from + u.n0; i < e; i++) {
      const st = this.st[i],
        H = u.sq ? this.sqh[i] : u.h;
      if (st === ST.GONE || this.impacts.owns(i)) continue;
      if (st === ST.DEAD) {
        this.t0[i] += dt;
        if (this.v[i] > 0.02 && !this.hurt[i]) {
          this.v[i] *= exp(-dt * (horse ? 2.2 : 3.5));
          this.x[i] += sin(this.h[i]) * this.v[i] * dt;
          this.z[i] += cos(this.h[i]) * this.v[i] * dt;
        }
        if (this.hurt[i]) this.stepHurt(i, dt);
        else this.play(i, this.clip[i], dt);
        continue;
      }
      if (this.down[i] > 0) {
        this.stepDown(i, dt);
        continue;
      }
      if (st === ST.ROUT) {
        this.stepRout(u, i, dt);
        continue;
      }
      if (st === ST.MELEE) {
        this.stepFighter(u, i, dt);
        continue;
      }
      this.slot(u, i, o);
      m++;
      if (st === ST.PRESENT) {
        this.stepPresenting(u, i, H, dt);
        continue;
      }
      if (st === ST.FIRED) {
        this.t0[i] += dt;
        this.play(i, this.kneel[i] ? C.kneelFire : C.fire, this.t0[i] < this.lag[i] ? 0 : dt); // the kick comes with the shot, not with the pan
        if (this.t0[i] > 0.9 + this.seed[i] * 1.5) {
          this.st[i] = ST.FORM;
          this.kneel[i] = 0;
        }
        continue;
      }
      const d = this.walkTo(i, o.x, o.z, cap, dt),
        v = this.v[i],
        moving = v > 0.3;
      if (!u.filing) lag += d;
      else if (this.way[i]) onWay(this, u, i, d);
      let dir = H;
      if (u.filing && goesBack(this, i)) dir = atan2(o.x - this.x[i], o.z - this.z[i]);
      else if (moving && d > (u.sq ? 0.6 : 1.6) && (d > 3 || u.speed > 0.1 || u.sq))
        dir = atan2(o.x - this.x[i], o.z - this.z[i]);
      this.face(i, dir, horse ? 2.6 : 4.5, dt);
      now.moving = moving;
      now.v = v;
      now.facing = H;
      T.inRanks(this, u, i, dt, now);
    }
    u.lag = m ? lag / m : 0;
  },

  /** Raising the piece and holding it on the enemy. t0 below zero counts down to this man's own shot; otherwise the officer gives the word. */
  stepPresenting(u, i, H, dt) {
    const own = this.t0[i] < 0,
      sq = u.sq,
      aim = u.aim;
    this.t0[i] += dt;
    this.v[i] = 0;
    if (sq) {
      const q = sq.aims[this.faceOf(sq, i)];
      this.face(i, q ? wrap(H + clamp(wrap(atan2(q.cx - this.x[i], q.cz - this.z[i]) - H), -0.5, 0.5)) : H, 3, dt);
    } else if (aim) this.h[i] = wrap(u.h + clamp(wrap(atan2(aim.cx - u.x, aim.cz - u.z) - u.h), -0.45, 0.45));
    else this.face(i, u.h, 3, dt);
    const late = this.quick[i] * 0.5 + (this.seed[i] > 0.93 ? 0.3 : 0), // no two men raise the piece at the same instant
      now = this.clip[i],
      up = now === C.present || now === C.kneelPresent || now === C.stoopPresent;
    if (!up && this.t0[i] < (own ? late - 2 : late)) {
      this.play(i, C.ready, dt);
      return;
    }
    const standing = u.mode === 'roll' && DRILLS[u.drill].standing && !u.phase,
      r = this.rank[i];
    let clip = C.present;
    if (!standing && !sq) clip = r === 0 && u.ranks > 2 ? C.kneelPresent : r === 1 ? C.stoopPresent : C.present;
    this.play(i, clip, dt, 0.75 + this.seed[i] * 0.5);
    if (own && this.t0[i] >= 0) this.shoot(u, i);
  },

  stepRout(u, i, dt) {
    const horse = u.T.mounted;
    if (this.t0[i] > 0) {
      this.t0[i] -= dt;
      return;
    }
    const f = u.side ? 1 : -1,
      dir = atan2(sin(this.seed[i] * 40 + this.t * 0.13) * 0.55 - this.x[i] * 0.0006, f);
    this.face(i, dir, 5, dt);
    const sp = (horse ? 6.6 : 2.9) * (0.85 + this.seed[i] * 0.4);
    this.v[i] = sp;
    this.x[i] += sin(this.h[i]) * sp * dt;
    this.z[i] += cos(this.h[i]) * sp * dt;
    this.play(i, horse ? C.hGallop : C.flee, dt, horse ? sp / F.gallop : sp / 3.1);
    if (abs(this.z[i]) > FIELD - 20 || abs(this.x[i]) > FIELD + 40) this.st[i] = ST.GONE;
  },
};
