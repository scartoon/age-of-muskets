// The sound of the drill: powder, ramrods, locks, hands on wood, pikes. It reads the animation each man is playing and never changes the battle.
// Close by, every sound belongs to one man's own movement. Further off, a unit is heard as a rustle and clatter through ambience.js.
import { C, FOOT } from '../content/clips.js';
import { height } from '../content/ground.js';
const { hypot, min, random } = Math;
export const DRILL = { base: 'sounds/drill/', single: 0.42, bed: 0.15, reach: 22, most: 2 }; // loudness of one man's sounds and of a unit's; metres; most single sounds at one look
// A breath on the match and powder running into a barrel are faint things beside wood on iron.
const FAINT = { blow: 0.15, pour: 0.12, ball: 0.5, pan: 0.8 };

// When each sound falls, as a share of the clip. These follow the steps in js/draw/foot-poses.js (load, clearMatch, clearFlint, fixBayonet): change both together.
// 1690 loading (Chandler, p. 76; Giffart, figs 22-52): loose powder from a flask or charger, a ball, a wad from the hat, a wooden ramrod. No paper cartridges.
const barrel = [
  [0.3, 'gear'],
  [0.33, 'reach'],
  [0.4, 'pour'],
  [0.445, 'reach'],
  [0.48, 'ball'],
  [0.51, 'reach'],
  [0.575, 'draw'],
  ...[0.637, 0.672, 0.707, 0.742].flatMap(t => [
    [t, 'ram'],
    [t + 0.012, 'ram', 0.35],
  ]),
  [0.815, 'home'],
  [0.86, 'gear'],
];
const STEPS = {
  reloadMatch: [
    [0.04, 'gear'],
    [0.115, 'blow'],
    [0.15, 'reach'],
    [0.205, 'pour', 0.4],
    [0.24, 'pan'],
    [0.26, 'blow'],
    ...barrel,
    [0.905, 'blow'],
    [0.94, 'pan', 0.6],
  ], // match out of the cock, pan, prime; match back and blown on at the end
  reloadFlint: [
    [0.04, 'gear'],
    [0.08, 'pan'],
    [0.12, 'reach'],
    [0.19, 'pour', 0.4],
    [0.25, 'pan'],
    ...barrel,
    [0.9, 'cock'],
  ], // no match to tend, but a steel and a flint to set
  clearMatch: [
    [0.2, 'gear'],
    [0.33, 'blow'],
    [0.43, 'pan', 0.5],
    [0.48, 'pan', 0.5],
    [0.56, 'blow'],
    [0.63, 'reach'],
    [0.73, 'pour', 0.4],
    [0.81, 'pan'],
    [0.94, 'pan', 0.6],
  ],
  clearFlint: [
    [0.24, 'gear'],
    [0.31, 'pan'],
    [0.38, 'pan', 0.5],
    [0.48, 'pan', 0.5],
    [0.57, 'reach'],
    [0.7, 'pour', 0.4],
    [0.82, 'pan'],
    [0.91, 'cock'],
  ],
  fixBayonet: [
    [0.12, 'gear'],
    [0.35, 'steel'],
    [0.55, 'plug'],
    [0.68, 'plug'],
  ],
  present: [[0.15, 'gear']],
  stoopPresent: [[0.15, 'gear']],
  kneelPresent: [[0.2, 'gear']],
  kneel: [[0.4, 'gear']],
  pikeStand: [[0.02, 'pike']],
  pikeLevel: [[0.3, 'clack']],
  pikeBrace: [
    [0.3, 'clack'],
    [0.7, 'pike'],
  ],
};
const LIST = [],
  LEN = [];
for (const n in STEPS) {
  if (C[n] === undefined) continue;
  LIST[C[n]] = STEPS[n];
  LEN[C[n]] = FOOT[C[n]].dur;
}
const LOAD = new Set([C.reloadMatch, C.reloadFlint]),
  CLEAR = new Set([C.clearMatch, C.clearFlint]),
  PIKE = new Set([C.pikeLevel, C.pikeBrace]),
  ARMS = new Set([C.present, C.stoopPresent, C.kneelPresent, C.kneel, C.fixBayonet]);
export const BEDS = ['d_prime', 'd_charge', 'd_ram', 'd_arms', 'd_pike'];

export class Drill {
  constructor(amb) {
    this.amb = amb;
    this.ready = false;
    this.loading = this.load();
  }
  async load() {
    const ac = this.amb.s.ac,
      get = async n => {
        const r = await fetch(`${DRILL.base}${n}.mp3`);
        if (!r.ok) throw new Error(`${n} ${r.status}`);
        return ac.decodeAudioData(await r.arrayBuffer());
      };
    try {
      const [map, singles, ...beds] = await Promise.all([
        fetch(`${DRILL.base}singles.json`).then(r => r.json()),
        get('singles'),
        ...BEDS.map(get),
      ]);
      this.map = map; // each sound's takes: [start, length, moment of its peak]
      this.lead = {};
      for (const n in map) this.lead[n] = Math.max(...map[n].map(a => a[2]));
      this.last = {};
      this.amb.b.singles = singles;
      BEDS.forEach((n, k) => {
        this.amb.b[n] = beds[k];
      });
      this.ready = true;
    } catch (e) {
      console.warn('Drill sounds not loaded', e);
    }
  }
  // Which of a unit's sounds this man adds to just now.
  bed(sim, i) {
    if (!this.ready) return '';
    const c = sim.clip[i],
      L = LEN[c];
    if (!L) return '';
    const f = sim.ct[i] / L;
    if (LOAD.has(c)) return f < 0.3 ? 'd_prime' : f < 0.54 ? 'd_charge' : f < 0.84 ? 'd_ram' : 'd_prime';
    if (CLEAR.has(c)) return 'd_prime';
    return f >= 1 ? '' : PIKE.has(c) ? 'd_pike' : ARMS.has(c) ? 'd_arms' : '';
  }
  // Single men near the ear. Looks at how fast each man is going through his clip and places the sounds he will reach before the next look.
  frame(sim, view, speed, beat) {
    if (!this.ready || !speed) return;
    if (this.sim !== sim) {
      this.sim = sim;
      this.c = new Int16Array(sim.N).fill(-1);
      this.t = new Float32Array(sim.N);
      this.n = new Uint8Array(sim.N);
    }
    const e = view.cam.position,
      R = DRILL.reach,
      due = [];
    for (const u of sim.units) {
      if (u.T.mounted) continue;
      const m = u.from + (u.n0 >> 1);
      if (hypot(sim.x[m] - e.x, sim.z[m] - e.z) > R + 90 && hypot((u.cx ?? u.x) - e.x, (u.cz ?? u.z) - e.z) > R + 90)
        continue;
      for (let i = u.from, end = u.from + u.n0; i < end; i++) {
        const c = sim.clip[i],
          S = LIST[c],
          t = sim.ct[i],
          old = this.t[i],
          last = this.c[i],
          same = last === c && t >= old - 1;
        this.c[i] = c;
        this.t[i] = t;
        if (!S || sim.st[i] >= 5) continue;
        const L = LEN[c];
        if (!same) {
          let k = 0;
          if (t / L > 0.15) while (k < S.length && S[k][0] * L < t) k++;
          this.n[i] = c === C.pikeStand && last !== C.pikeWalk && last !== C.pikeLevel ? 99 : k;
        } // a pike is grounded only after a march or a levelling
        if (this.n[i] >= S.length) continue;
        const d = hypot(sim.x[i] - e.x, sim.z[i] - e.z, e.y - height(sim.x[i], sim.z[i]) - 1),
          rate = same ? min(4, (t - old) / beat) : 1;
        const early = s => this.lead[s[1]] * speed; // a slide begins before the rod reaches the bottom
        while (this.n[i] < S.length && S[this.n[i]][0] * L < t + rate * (beat + early(S[this.n[i]]))) {
          const s = S[this.n[i]++];
          if (d < R)
            due.push([d, i, s[1], (s[2] || 1) * (FAINT[s[1]] ?? 1), (s[0] * L - t) / Math.max(rate, 0.2) / speed]);
        }
      }
    }
    due.sort((a, b) => a[0] - b[0]);
    for (const [, i, name, g, wait] of due.slice(0, DRILL.most)) {
      const at = this.map[name];
      let k = (random() * at.length) | 0;
      if (k === this.last[name]) k = (k + 1) % at.length;
      this.last[name] = k;
      const [from, len, peak] = at[k];
      this.amb.one(
        'singles',
        sim.x[i],
        sim.z[i],
        view,
        DRILL.single * g * (0.6 + random() * 0.7),
        speed,
        from,
        len,
        undefined,
        Math.max(0, wait - peak),
      );
    }
  }
}
