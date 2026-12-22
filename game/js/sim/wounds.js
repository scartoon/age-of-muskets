// What happens to a man who is hit, and how the gap he leaves is filled.
// These are methods of Sim (sim.js), kept in their own file.
import { sin, cos, abs, min, max, atan2, PI, floor, exp, wrap } from '../core/maths.js';
import { random, rnd } from '../core/random.js';
import { FIELD } from '../content/ground.js';
import { C, FOOT } from '../content/clips.js';
import { F } from '../content/facts.js';
import { ST } from './states.js';

export const wounds = {
  kill(j, by, shock = 1, how = 'steel') {
    const e = this.units[this.uid[j]];
    if (this.st[j] >= ST.DEAD) return;
    this.st[j] = ST.DEAD;
    this.t0[j] = 0;
    this.wound(j, e);
    if (!e.T.mounted && this.clip[j] !== C.dieFront) this.v[j] = 0;
    this.down[j] = 0;
    this.ct[j] = 0;
    this.kneel[j] = 0;
    e.lost++;
    e.lossRecent++;
    e.lossSince = (e.lossSince || 0) + 1;
    if (by) by.kills++;
    e.morale -= (100 / e.n0) * (1.15 + min(1.5, (e.lossRecent / e.n0) * 10)) * shock * (e.act === 'melee' ? 0.8 : 1);
    // the gap stays open for some seconds before the man behind sees it and steps up
    this.gaps.push({ e, j, sq: e.sq, rank: this.rank[j], file: this.file[j], at: this.t + rnd(2.5, 6) });
    // one for every man hit. part: head, body, arm or leg; hurt: 0 dead, 1 down, 2 limping, 3 holding an arm; how: shot, steel or horse. Who cries out is for the sound to decide.
    this.events.push({ k: 'cry', i: j, unit: e, x: this.x[j], z: this.z[j], part: this.part, hurt: this.hurt[j], how });
  },

  // Where the ball went decides how he falls. Shares follow how much of a standing man each part presents.
  // hurt: 0 dead, 1 down and wounded, 2 limping to the rear, 3 walking back holding an arm.
  wound(j, e) {
    if (e.T.mounted) {
      this.part = 'horse';
      this.hurt[j] = 0;
      this.clip[j] = C.hDie;
      return;
    }
    const run = this.v[j] > 1.2,
      a = random(),
      b = random(),
      part =
        a < F.hitHead
          ? 'head'
          : a < F.hitHead + F.hitBody
            ? 'body'
            : a < F.hitHead + F.hitBody + F.hitArm
              ? 'arm'
              : 'leg';
    let hurt = 0,
      clip = C.dieDrop;
    if (part === 'head') clip = b < 0.7 ? C.dieDrop : C.dieBack;
    else if (part === 'body') {
      hurt = b < 0.5 ? 0 : 1;
      clip = hurt ? C.dieBack : [C.dieBack, C.dieFront, C.dieSide, C.dieKnees][floor(random() * 4)];
    } else if (part === 'arm') {
      hurt = 3;
      clip = C.stagger;
    } else {
      hurt = b < 0.65 ? 1 : 2;
      clip = hurt === 1 ? C.dieBack : C.stagger;
    }
    if (run && clip !== C.stagger) {
      hurt = 0;
      clip = C.dieFront;
    } // a man hit at a run pitches forward
    this.part = part;
    this.hurt[j] = hurt;
    this.clip[j] = clip;
    if (!hurt) e.dead = (e.dead || 0) + 1;
    if (hurt > 1) this.noArm[j] = 1;
  },

  stepHurt(i, dt) {
    const h = this.hurt[i];
    if (h === 1) {
      this.play(
        i,
        this.t0[i] < 1.95 ? C.dieBack : C.lieHurt,
        dt,
        this.t0[i] < 1.95 ? 1.1 : max(0, 1.1 - this.t0[i] / (60 + this.seed[i] * 90)),
      );
      return;
    } // he stirs less and less
    if (this.t0[i] < 1.5) {
      this.play(i, C.stagger, dt);
      return;
    }
    const u = this.units[this.uid[i]],
      back = u.side ? 0 : PI,
      sp = (h === 2 ? 0.55 : 0.95) * (0.85 + 0.3 * this.quick[i]);
    this.face(i, wrap(back + (this.seed[i] - 0.5) * 0.7), 2, dt);
    this.x[i] += sin(this.h[i]) * sp * dt;
    this.z[i] += cos(this.h[i]) * sp * dt;
    this.play(i, h === 2 ? C.limp : C.armHurt, dt, h === 2 ? 0.8 : 0.95);
    if (abs(this.z[i]) > FIELD - 20) this.st[i] = ST.GONE;
  },

  closeUp({ e, rank, file, j, sq }) {
    if (e.sq) {
      if (e.sq === sq && this.ring[j])
        for (let i = e.from; i < e.from + e.n0; i++)
          if (this.st[i] < ST.ROUT && !this.ring[i]) {
            this.sqx[i] = this.sqx[j];
            this.sqz[i] = this.sqz[j];
            this.sqh[i] = this.sqh[j];
            this.ring[i] = this.ring[j];
            break;
          }
      return;
    }
    if (sq) return;
    if (!this.up(e) || e.act === 'melee') return;
    let me = rank;
    for (let i = e.from; i < e.from + e.n0; i++)
      if (this.file[i] === file && this.rank[i] === rank && this.st[i] < ST.ROUT) return; // the line has been dressed since
    for (let r = rank + 1; r < e.ranks; r++)
      for (let i = e.from; i < e.from + e.n0; i++)
        if (this.file[i] === file && this.rank[i] === r && this.st[i] < ST.ROUT) {
          this.rank[i] = me;
          this.ox[i] += this.seed[i] < 0.5 ? -0.28 : 0.28;
          me = r;
          break;
        } // beside the fallen man, not on him
  },

  // Struck by a horse at speed: thrown aside, lies stunned, then gets up again. A musket ball never does this; it weighs an ounce.
  knock(j, dirx, dirz, v) {
    const s = random() < 0.5 ? -1 : 1,
      k = v * (0.35 + random() * 0.35);
    this.kx[j] = dirx * k + dirz * s * k * 0.5;
    this.kz[j] = dirz * k - dirx * s * k * 0.5;
    this.down[j] = rnd(3, 6);
    this.v[j] = 0;
    this.ct[j] = 0;
    this.clip[j] = cos(wrap(this.h[j] - atan2(dirx, dirz))) > 0 ? C.dieFront : C.dieBack;
    this.events.push({
      k: 'cry',
      i: j,
      unit: this.units[this.uid[j]],
      x: this.x[j],
      z: this.z[j],
      part: 'body',
      hurt: 3,
      how: 'horse',
    });
  },

  stepDown(i, dt) {
    const c = this.clip[i],
      L = FOOT[c],
      q = exp(-dt * 3);
    this.kx[i] *= q;
    this.kz[i] *= q;
    this.x[i] += this.kx[i] * dt;
    this.z[i] += this.kz[i] * dt;
    this.down[i] -= dt;
    this.ct[i] =
      this.down[i] > 1.9 ? min(L.dur, this.ct[i] + dt * 1.6) : max(0, min(L.dur, (this.down[i] / 1.9) * L.dur));
  },
};
