// Sounds of horses and men running into one another.
// The simulation sends { k: 'impact', kind, force, x, z, i }, force being the push in kg m/s. This module only listens.
import { height } from '../content/ground.js';
import { loadTakes } from './fight.js';

const { hypot, min, sqrt, random } = Math;

// All loudness and force figures are our estimates, set by measurement and not yet judged by ear.
export const IMPACT = {
  base: 'sounds/impact/',
  // sound; force that gives the stated gain; gain; how far off single impacts are still played, in metres
  kinds: {
    'horse-man': { take: 'man', force: 300, gain: 3, reach: 140 },
    'horse-horse': { take: 'horse', force: 1800, gain: 4.2, reach: 180 },
    'horse-fall': { take: 'down', force: 2500, gain: 3.6, reach: 180 },
    'man-man': { take: 'barge', force: 180, gain: 1.3, reach: 60 },
    check: { take: 'skid', force: 1, gain: 1.3, reach: 70 },
  },
  perLook: 3, // new sounds in one look, hardest and nearest first
  most: 14, // sounding at once
  snorts: 0.6, // share of horses pulled up that snort
  snort: 1.1,
  // Many impacts close together also sound as one mass, which carries further than any single blow.
  mass: { from: 5, within: 0.8, apart: 1.6, gain: 4, full: 40, reach: 700 },
};

const TAKES = { man: 8, horse: 7, down: 5, barge: 7, skid: 5, snort: 6, crush: 3 };
const LENGTH = { man: 0.7, horse: 1, down: 2.1, barge: 0.6, skid: 1.1, snort: 1.1, crush: 3 }; // seconds

export class Impacts {
  constructor(ambience) {
    this.ambience = ambience;
    this.ready = false;
    this.reset(null);
    this.loading = loadTakes(ambience, IMPACT.base, [], TAKES, 'impact').then(ok => {
      this.ready = ok;
    });
  }

  reset(sim) {
    this.sim = sim;
    this.fresh = []; // since the last look
    this.recent = []; // heavy impacts of the last moment, for the sound of the mass
    this.sounding = []; // when the sounds now playing will end
    this.lastMass = -99;
    this.last = {};
  }

  hit(event) {
    if (this.ready && IMPACT.kinds[event.kind]) this.fresh.push(event);
  }

  update(sim, view, speed) {
    if (sim !== this.sim) this.reset(sim);
    if (!this.ready || !speed) {
      this.fresh = [];
      return;
    }
    const ear = view.cam.position;
    const now = this.ambience.s.ac.currentTime;
    this.sounding = this.sounding.filter(end => end > now);

    const heard = [];
    for (const event of this.fresh) {
      const kind = IMPACT.kinds[event.kind];
      const away = hypot(event.x - ear.x, event.z - ear.z, ear.y - height(event.x, event.z) - 1);
      const strength = kind.gain * min(1.5, sqrt((event.force || kind.force) / kind.force));
      if (event.kind.startsWith('horse')) this.recent.push({ x: event.x, z: event.z, at: sim.t });
      if (away < kind.reach) heard.push({ ...event, take: kind.take, strength, rank: strength / (away + 4) });
    }
    this.fresh = [];
    this.mass(sim, view, speed, ear);

    heard.sort((a, b) => b.rank - a.rank);
    for (const e of heard.slice(0, IMPACT.perLook)) {
      this.play(e.take, e.x, e.z, 1, e.strength, view, speed, random() * 0.06);
      if (e.kind === 'check' && random() < IMPACT.snorts)
        this.play('snort', e.x, e.z, 1.8, IMPACT.snort, view, speed, 0.3 + random() * 0.6);
    }
  }

  mass(sim, view, speed, ear) {
    const { from, within, apart, gain, full, reach } = IMPACT.mass;
    this.recent = this.recent.filter(p => sim.t - p.at < within);
    const n = this.recent.length;
    if (n < from || sim.t - this.lastMass < apart) return;
    const x = this.recent.reduce((sum, p) => sum + p.x, 0) / n;
    const z = this.recent.reduce((sum, p) => sum + p.z, 0) / n;
    if (hypot(x - ear.x, z - ear.z) > reach) return;
    this.lastMass = sim.t;
    this.play('crush', x, z, 1, gain * min(1.3, sqrt(n / full) * 1.3), view, speed, 0);
  }

  play(take, x, z, up, gain, view, speed, wait) {
    if (this.sounding.length >= IMPACT.most && take !== 'crush') return;
    let k = (random() * TAKES[take]) | 0;
    if (k === this.last[take]) k = (k + 1) % TAKES[take];
    this.last[take] = k;
    this.sounding.push(this.ambience.s.ac.currentTime + wait / speed + LENGTH[take]);
    this.ambience.one(`impact/${take}_${k}`, x, z, view, gain, speed, 0, 9, height(x, z) + up, wait / speed);
  }
}
