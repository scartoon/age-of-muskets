// What is heard from a man when he is hit, and from the wounded afterwards.
//
// Plug-in points:
//   new Cries(ambience)                     ambience places every sound (see ambience.js)
//   hit(event)                              call for every man hit: { i, unit, x, z, part, hurt, how }
//   update(sim, view, speed, beat)          chooses who is heard; call once every `beat` seconds
//   setWounded(v)                           loudness of the wounded lying on the field, 0 is off
// Recordings are in sounds/melee/, credits in CREDITS.md there.
//
// Most men make little or no noise when hit. Evidence:
// - Kilmer, "First Actions of Wounded Soldiers", Popular Science Monthly, June 1892, by a Civil War veteran: flesh wounds often gave
//   only a burning feeling, and some men marched on without knowing; bone gave numbness first and severe pain soon after.
// - Beecher, 1946, on 215 badly wounded men of the Second World War: about three-quarters reported no great pain.
// Neither counts cries, so the shares below are our estimates, set to agree with them.
// VOICES.outcry in fight.js raises them: the game now has more screaming than the evidence supports, by Simon's choice.
import { height } from '../content/ground.js';
import { VOICES, loadTakes, takeName } from './fight.js';

const { max, min, random, hypot } = Math;
const TAKES = { gasp: 10, hit: 16, scream: 19, cry: 6, moan: 8, fall: 6, squeal: 5 };

export const CRIES = {
  base: 'sounds/melee/',
  voice: 2.4, // loudness of a cry
  carry: 0.5, // cries fade more slowly with distance than in life, so that they are heard from the usual camera behind the line; 0 is the true rate
  fall: 1.0, // loudness of a body coming down
  horse: 2.0,
  wounded: 1, // the wounded lying on the field; 0 is off

  // Shares of men who gasp, cry out shortly, or scream. The rest are silent.
  // Named by where he is hit and what becomes of him: 0 dead, 1 down and wounded, 2 limping, 3 on his feet holding an arm.
  shares: {
    head0: { gasp: 0, hit: 0.08, scream: 0 },
    body0: { gasp: 0.28, hit: 0.18, scream: 0.03 },
    body1: { gasp: 0.27, hit: 0.32, scream: 0.12 },
    leg1: { gasp: 0.17, hit: 0.35, scream: 0.24 }, // often the thigh or shin bone
    leg2: { gasp: 0.3, hit: 0.28, scream: 0.06 },
    arm3: { gasp: 0.3, hit: 0.28, scream: 0.05 },
    horse: { gasp: 0.1, hit: 0.3, scream: 0.08 }, // the rider, going down with his horse
  },
  steel: 0.6, // how silent a man struck by hand is, against a man shot: he sees it coming
  later: 0.3, // share of badly wounded men who cry out once the numbness has gone
  numb: [2, 9], // seconds before they do

  reach: 260, // metres within which a cry is heard
  moans: 90,
  fallReach: 45,
  most: 6, // voices heard at once when outcry is 1; louder settings allow a few more
  fresh: 90, // seconds in which a wounded man grows quieter
};

const LENGTH = { gasp: 0.6, hit: 1, scream: 2, cry: 3.5, moan: 1.6 }; // seconds, for counting voices

// The same man always has the same voice: pitch and recordings come from his own number.
const own = (seed, salt) => {
  const v = Math.sin(seed * 9871.3 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

export class Cries {
  constructor(ambience) {
    this.ambience = ambience;
    this.ready = false;
    this.fresh = []; // hit since the last update
    this.waiting = []; // will cry out when the numbness goes
    this.voices = []; // times at which the voices now sounding will end
    this.last = {};
    this.loading = loadTakes(ambience, CRIES.base, [], TAKES).then(ok => {
      this.ready = ok;
    });
  }

  setWounded(v) {
    CRIES.wounded = v;
  }

  hit(event) {
    if (this.ready) this.fresh.push(event);
  }

  // What this man does, or null if he makes no sound.
  reaction({ part, hurt, how }) {
    const share = CRIES.shares[part === 'horse' ? 'horse' : part + hurt] || CRIES.shares.body1;
    const loud = VOICES.outcry;
    const odds = { scream: share.scream * loud, hit: share.hit * Math.sqrt(loud), gasp: share.gasp };
    const total = odds.scream + odds.hit + odds.gasp;
    const quiet = max(0.05, 1 - total) * (how && how !== 'shot' ? CRIES.steel : 1);
    let roll = random() * (total + quiet);
    for (const kind in odds) if ((roll -= odds[kind]) < 0) return kind;
    return null;
  }

  update(sim, view, speed, beat) {
    if (sim !== this.sim) {
      this.sim = sim;
      this.fresh = [];
      this.waiting = [];
      this.voices = [];
    }
    if (!this.ready || !speed) return;
    const ear = view.cam.position;
    const away = (x, z) => hypot(x - ear.x, z - ear.z, ear.y - height(x, z) - 1.2);
    const time = this.ambience.s.ac.currentTime;
    this.voices = this.voices.filter(end => end > time);
    const heard = this.fresh
      .map(e => ({ ...e, away: away(e.x, e.z) }))
      .filter(e => e.away < CRIES.reach)
      .sort((a, b) => a.away - b.away);
    this.fresh = [];
    for (const e of heard) this.struck(e, sim, view, speed);

    this.waiting = this.waiting.filter(w => {
      if (sim.t < w.at) return true;
      if (away(w.x, w.z) < CRIES.reach) this.speak('cry', w.i, w.x, w.z, 0.3, CRIES.wounded * 0.8, sim, view, speed, 0);
      return false;
    });
    if (CRIES.wounded > 0) this.moans(sim, view, speed, beat * speed, away);
  }

  struck(e, sim, view, speed) {
    if (e.part === 'horse') {
      if (random() < 0.5) this.play('squeal', e.x, e.z, 1.8, CRIES.horse, 1, view, speed, random() * 0.3);
      if (e.away < CRIES.fallReach) this.play('fall', e.x, e.z, 0.3, CRIES.fall * 1.6, 0.85, view, speed, 1.1);
    } else if (e.hurt < 2 && e.away < CRIES.fallReach) {
      this.play('fall', e.x, e.z, 0.2, CRIES.fall, 1, view, speed, 0.9 + random() * 0.3);
    }
    const kind = this.reaction(e);
    if (kind)
      this.speak(
        kind,
        e.i,
        e.x,
        e.z,
        1.5,
        kind === 'gasp' ? 0.5 : kind === 'hit' ? 0.8 : 1,
        sim,
        view,
        speed,
        0.08 + random() ** 2 * 0.7,
      );
    if (e.hurt === 1 && random() < min(0.7, CRIES.later * Math.sqrt(VOICES.outcry))) {
      const [from, to] = CRIES.numb;
      this.waiting.push({ i: e.i, x: e.x, z: e.z, at: sim.t + from + random() * (to - from) });
    }
  }

  // Quiet moaning from men lying wounded: rare, fainter with time, and drowned while there is fighting near.
  moans(sim, view, speed, step, away) {
    const ear = view.cam.position;
    for (const unit of sim.units) {
      if (hypot(unit.x - ear.x, unit.z - ear.z) > CRIES.moans + 200) continue;
      const busy = unit.act === 'melee' ? 0.3 : 1;
      for (let i = unit.from; i < unit.from + unit.n0; i++) {
        if (sim.st[i] !== 5 || sim.hurt[i] !== 1) continue;
        const age = sim.t0[i] / CRIES.fresh;
        if (age < 0.06 || random() > step * 0.05 * max(0.12, 1 - age) * busy) continue;
        if (away(sim.x[i], sim.z[i]) > CRIES.moans) continue;
        this.speak(
          'moan',
          i,
          sim.x[i],
          sim.z[i],
          0.3,
          0.55 * CRIES.wounded * (1 - 0.5 * min(1, age)),
          sim,
          view,
          speed,
          0,
        );
        return;
      }
    }
  }

  speak(kind, i, x, z, up, gain, sim, view, speed, wait) {
    if (this.voices.length >= CRIES.most * Math.sqrt(VOICES.outcry) || gain <= 0) return;
    this.voices.push(this.ambience.s.ac.currentTime + wait / speed + LENGTH[kind]);
    const seed = sim.seed[i];
    const take = (own(seed, kind.length) * TAKES[kind]) | 0;
    this.play(
      kind,
      x,
      z,
      up,
      CRIES.voice * gain * (0.75 + random() * 0.4),
      0.92 + 0.1 * own(seed, 1),
      view,
      speed,
      wait,
      take,
    );
  }

  play(kind, x, z, up, gain, rate, view, speed, wait, take = (random() * TAKES[kind]) | 0) {
    while (take === this.last[kind]) take = (take + 1) % TAKES[kind]; // two men hit together never sound alike
    this.last[kind] = take;
    const ear = view.cam.position;
    if (kind !== 'fall') gain *= max(1, hypot(x - ear.x, z - ear.z) / 12) ** CRIES.carry;
    const node = this.ambience.one(
      takeName(kind, take),
      x,
      z,
      view,
      gain,
      speed,
      0,
      9,
      height(x, z) + up,
      wait / speed,
    );
    node.s.playbackRate.value = rate * (0.98 + random() * 0.04);
  }
}
