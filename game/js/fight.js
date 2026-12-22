// The sounds of hand-to-hand fighting: a changing roar for each unit at blows, and single blows close to the camera.
//
// Plug-in points:
//   new FightSounds(ambience)               ambience places every sound (see ambience.js)
//   layers(unit, power, add)                how much of each bed a unit gives; add(name, power)
//   update(sim, view, speed, beat)          single blows; call once every `beat` seconds
// Recordings are in sounds/melee/, credits in CREDITS.md there.
import { C, FOOT, HORSE } from './clips.js';
import { height } from './field.js';

const { max, min, random, hypot, sqrt } = Math;
const clamp01 = v => max(0, min(1, v));
const MELEE = 3; // the soldier state for "at blows" in sim.js

// How much men cry out, in the fight and when hit.
//   1    what the sources suggest (see cries.js)
//   2.5  Simon's choice, 22 December 2026: "more screaming"
// This one number turns all of it back.
export const VOICES = { outcry: 2.5 };

export const FIGHT = {
  base: 'sounds/melee/',

  // Loudness of each bed, for one man at one metre.
  beds: { m_scuffle: 0.6, m_roar: 1.05, m_panic: 1.05, m_scream: 0.75, m_wood: 0.4, m_steel: 0.32 },

  // Loudness of single sounds.
  blow: 0.9,
  effort: 1.2,
  horse: 1.6,
  squeals: 0.003, // how often one horse at blows screams, a second: most are silent. Estimate

  // Men at blows: below `few` there is no roar at all, from `many` it is whole. Estimates.
  few: 12,
  many: 110,

  // Morale: above `steady` the shouting is angry, below `broken` it is desperate. Estimates.
  steady: 55,
  broken: 25,

  reach: 32, // metres within which single blows are heard
  most: 2, // single blows started in one update; the rest are in the beds
};

// How many recordings there are of each single sound.
const TAKES = { knock: 8, butt: 6, thud: 8, scrape: 4, clash: 8, effort: 12, yell: 8, squeal: 5 };

// What each stroke sounds like. `lands` is the moment in the animation (anim.js) when the blow arrives, as a share of its length.
// The shares are estimates: most strokes meet the other man's weapon or his coat, and the rest miss without a sound.
const STROKES = {
  foot: {
    [C.thrust]: { lands: FOOT[C.thrust].dur * 0.42, sounds: { knock: 0.5, thud: 0.3, scrape: 0.1 } },
    [C.club]: { lands: FOOT[C.club].dur * 0.5, sounds: { butt: 0.55, thud: 0.4 } },
    [C.pikeThrust]: { lands: FOOT[C.pikeThrust].dur * 0.45, sounds: { knock: 0.7, thud: 0.2 } },
  },
  horse: {
    [C.hSlash]: { lands: HORSE[C.hSlash].dur * 0.5, sounds: { clash: 0.45, thud: 0.3, knock: 0.15 } },
  },
};

export const fearOf = morale => clamp01((FIGHT.steady - morale) / (FIGHT.steady - FIGHT.broken));

// The mixture for a unit. men: how many are at blows; type: 'musket', 'pike' or 'horse'.
// Weights are for loudness; ambience.js adds up the men, so a bigger fight also grows louder by itself.
export function mixture(men, morale, type) {
  const press = clamp01((men - FIGHT.few) / (FIGHT.many - FIGHT.few)) ** 0.6;
  const fear = fearOf(morale);
  return {
    m_scuffle: 1 - 0.35 * press,
    m_roar: press * sqrt(1 - fear),
    m_panic: max(press, fear * 0.25) * sqrt(fear),
    m_scream: press * clamp01((VOICES.outcry - 1) / 1.5) * (0.6 + 0.4 * fear), // single men screaming above the roar
    m_wood: type === 'pike' ? 1 : type === 'horse' ? 0.15 : 0.5,
    m_steel: type === 'horse' ? 1 : 0.12,
  };
}

// Single sounds are kept in ambience.b as 'melee/knock_3', so that they never clash with another module's names.
export const takeName = (kind, k) => `melee/${kind}_${k}`;

// Loads recordings into ambience.b. Resolves to true when all have arrived.
export async function loadTakes(ambience, base, beds, takes) {
  const names = [...beds];
  for (const [kind, n] of Object.entries(takes)) for (let k = 0; k < n; k++) names.push(takeName(kind, k));
  const context = ambience.s.ac;
  const load = async name => {
    const response = await fetch(`${base}${name.replace('melee/', '')}.mp3`);
    if (!response.ok) throw new Error(`${name} ${response.status}`);
    return context.decodeAudioData(await response.arrayBuffer());
  };
  try {
    const buffers = await Promise.all(names.map(load));
    names.forEach((name, k) => { ambience.b[name] = buffers[k]; });
    return true;
  } catch (error) {
    console.warn('Sounds not loaded', error);
    return false;
  }
}

export class FightSounds {
  constructor(ambience) {
    this.ambience = ambience;
    this.ready = false; // until then ambience.js plays its own single loop
    this.last = {};
    this.loading = loadTakes(ambience, FIGHT.base, Object.keys(FIGHT.beds), TAKES).then(ok => { this.ready = ok; });
  }

  layers(unit, power, add) {
    const weights = mixture(unit.fighting || 0, unit.morale, unit.type);
    for (const name in weights) if (weights[name] > 0.02) add(name, power * weights[name] ** 2);
  }

  update(sim, view, speed, beat) {
    if (!this.ready || !speed) return;
    const ear = view.cam.position;
    const step = beat * speed;
    const strokes = [];
    for (const unit of sim.units) {
      if (unit.act !== 'melee' || hypot(unit.cx - ear.x, unit.cz - ear.z) > FIGHT.reach + 60) continue;
      const horse = unit.type === 'horse';
      const kinds = horse ? STROKES.horse : STROKES.foot;
      for (let i = unit.from; i < unit.from + unit.n0; i++) {
        if (sim.st[i] !== MELEE) continue;
        const stroke = kinds[sim.clip[i]];
        const left = stroke ? stroke.lands - sim.ct[i] : 0; // seconds until it lands
        const now = left > 0 && left <= step;
        const squeals = horse && random() < step * FIGHT.squeals;
        if (!now && !squeals) continue;
        const x = sim.x[i];
        const z = sim.z[i];
        const away = hypot(x - ear.x, z - ear.z, ear.y - height(x, z) - 1.2);
        if (away < FIGHT.reach) strokes.push({ x, z, away, stroke, left, now, squeals, fear: fearOf(unit.morale) });
      }
    }
    strokes.sort((a, b) => a.away - b.away);
    for (const s of strokes.slice(0, FIGHT.most)) this.strike(s, view, speed);
  }

  strike({ x, z, stroke, left, now, squeals, fear }, view, speed) {
    if (squeals) this.play('squeal', x, z, 2, FIGHT.horse, view, speed, 0);
    if (!now) return;
    let roll = random();
    for (const [kind, share] of Object.entries(stroke.sounds)) {
      if ((roll -= share) >= 0) continue;
      this.play(kind, x, z, 1.2, FIGHT.blow * (0.6 + random() * 0.6), view, speed, left);
      break;
    }
    if (random() < 0.3) {
      const kind = random() < (0.2 + 0.4 * fear) * sqrt(VOICES.outcry) ? 'yell' : 'effort';
      this.play(kind, x, z, 1.6, FIGHT.effort * (0.6 + random() * 0.5), view, speed, max(0, left - 0.12));
    }
  }

  play(kind, x, z, up, gain, view, speed, wait) {
    let k = (random() * TAKES[kind]) | 0;
    if (k === this.last[kind]) k = (k + 1) % TAKES[kind]; // never the same recording twice running
    this.last[kind] = k;
    if (kind === 'yell' && k === 0) k = 1; // recording 0 is too high for a man's voice
    const node = this.ambience.one(takeName(kind, k), x, z, view, gain, speed, 0, 9, height(x, z) + up, wait / speed);
    if (kind === 'yell' || kind === 'effort') node.s.playbackRate.value = 0.82 + random() * 0.12;
  }
}
