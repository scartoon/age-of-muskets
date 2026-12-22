// Fights hundreds of small battles, man by man, and writes down what comes out: the yardstick for a battle of whole battalions.
//   node tools/measure.mjs <name> [fights] > file.json       names: fire, smoke, stand (third word: metres/nerve, and /g for
//   a general near), charge, walk, flank, square, drill
import { FLEURUS } from '../js/content/scenarios/fleurus.js';
import { setSeed } from '../js/core/random.js';
import { order } from '../js/orders/index.js';
import { Sim } from '../js/sim/sim.js';

const [name, fights = '12', only] = process.argv.slice(2),
  N = +fights,
  TICK = 1 / 30;

// ---------- making a fight ----------
const F0 = FLEURUS.sides[0].units[0],
  D0 = FLEURUS.sides[1].units[0];
/** Descriptions of units for a scenario. */
const guns = (side, men, ranks, at, more) => ({
    ...(side ? D0 : F0),
    name: `guns ${at}`,
    short: 'guns',
    men,
    ranks,
    at,
    steady: 75,
    ...more,
  }),
  pikes = (side, men, at, more) => ({ ...guns(side, men, 5, at), type: 'pike', name: 'pikes', fusils: 0, ...more }),
  horse = (side, men, at, more) => ({
    ...FLEURUS.sides[side].units.find(u => u.type === 'horse'),
    name: 'horse',
    men,
    at,
    back: 0,
    ...more,
  });
/** A battalion: two wings of musketeers and a fifth of pikes in the middle. French five deep, Dutch four. */
function battalion(side, men = 600, at = 0, steady = 75) {
  const ranks = side ? 4 : 5,
    wing = Math.round(men * 0.4),
    P = men - 2 * wing,
    w = Math.ceil(wing / ranks) * 1.12,
    p = Math.ceil(P / 5) * 0.95,
    off = (w + p) / 2 + 0.6;
  return [
    guns(side, wing, ranks, at - off, { steady }),
    pikes(side, P, at, { steady }),
    guns(side, wing, ranks, at + off, { steady }),
  ];
}
function field(seed, french, allied, gap, wind) {
  setSeed(seed);
  const sim = new Sim({
    instant: true,
    scenario: {
      ...FLEURUS,
      gap,
      sides: [
        { ...FLEURUS.sides[0], units: french },
        { ...FLEURUS.sides[1], units: allied },
      ],
    },
  });
  sim.checkEnd = () => {};
  if (wind) sim.wind = wind;
  // the generals stay out of it unless a test wants them
  for (const g of sim.generals) g.z *= 10;
  return sim;
}
/** Puts every man of a unit that has been moved by hand in his place. */
function stand(sim, u) {
  let x = 0,
    z = 0;
  for (let i = u.from; i < u.from + u.n0; i++) {
    const p = sim.slot(u, i);
    x += sim.x[i] = p.x;
    z += sim.z[i] = p.z;
    sim.h[i] = u.h;
  }
  u.cx = x / u.n0;
  u.cz = z / u.n0;
}
const side = (sim, s) => sim.units.filter(u => u.side === s),
  men = L => L.reduce((n, u) => n + u.count, 0),
  start = L => L.reduce((n, u) => n + u.n0, 0),
  up = L => L.filter(u => u.act !== 'rout' && u.act !== 'gone').reduce((n, u) => n + u.count, 0),
  broken = L => up(L) < start(L) * 0.4,
  give = (sim, L, id, data) => sim.issue(L, order(id, data));
function run(sim, seconds, each) {
  const end = sim.t + seconds;
  while (sim.t < end) {
    sim.step(TICK);
    const stop = each?.(sim);
    sim.events.length = 0;
    if (stop) return true;
  }
  return false;
}
const mean = L => (L.length ? L.reduce((a, b) => a + b, 0) / L.length : null),
  dp = (v, n = 2) => (v === null || Number.isNaN(v) ? null : +v.toFixed(n));
const spread = L => {
  const S = [...L].sort((a, b) => a - b);
  return S.length
    ? { mean: dp(mean(S), 3), low: dp(S[Math.floor(S.length * 0.1)], 3), high: dp(S[Math.floor(S.length * 0.9)], 3) }
    : null;
};
const seeds = fn => Array.from({ length: N }, (_, k) => fn(1000 + k * 7));
const CALM = { x: 0.05, z: 0 },
  ACROSS = { x: 2, z: 0 };

// ---------- the tests ----------
const WAYS = {
    'French by ranks': { side: 0, ranks: 5, mode: 'roll' },
    'French volley': { side: 0, ranks: 5, mode: 'volley' },
    'Dutch platoons': { side: 1, ranks: 4, mode: 'roll' },
    'Dutch platoons, all flintlocks': { side: 1, ranks: 4, mode: 'roll', fusils: 1 },
  },
  steadyNerve = (L, v = 75) => L.forEach(u => (u.morale = v));

/** 240 muskets fire at a target that neither fires nor breaks. Returns hits a minute per 100 muskets, minute by minute. */
function shoot(seed, way, target, d, { wind = ACROSS, minutes = 5, clear = false, nerve = 75 } = {}) {
  const W = WAYS[way],
    mine = [guns(W.side, 240, W.ranks, 0, W.fusils ? { fusils: W.fusils } : {})],
    other =
      target === 'horse' ? [horse(1 - W.side, 140, 0)] : [guns(1 - W.side, 300, target === 'foot, 3 deep' ? 3 : 5, 0)],
    sim = field(seed, W.side ? other : mine, W.side ? mine : other, d, wind),
    [A] = side(sim, W.side),
    B = side(sim, 1 - W.side);
  if (clear) sim.throughSmoke = () => 0;
  A.range = d + 15;
  give(sim, [A], W.mode);
  const hits = [],
    shots = [];
  let lost = 0,
    fired = 0;
  for (let m = 0; m < minutes; m++) {
    run(sim, 60, s => {
      A.ammo = 20;
      steadyNerve([A], nerve);
      steadyNerve(B, 90);
      for (const e of s.events) if (e.k === 'shot') fired++;
    });
    hits.push(((B[0].lost - lost) / 240) * 100);
    shots.push((fired / 240) * 100);
    lost = B[0].lost;
    fired = 0;
  }
  return { hits, shots };
}
const byMinute = (R, key) => R[0][key].map((_, m) => dp(mean(R.map(r => r[key][m])), 2));

/** Plays a charge until someone is beaten. A: who charges. */
function clash(seed, french, allied, gap, chargers, prepare) {
  const sim = field(seed, french, allied, gap, ACROSS),
    A = side(sim, chargers),
    B = side(sim, 1 - chargers);
  prepare?.(sim, A, B);
  const aim = u =>
    B.filter(b => sim.up(b) && b.count).sort(
      (p, q) => Math.hypot(p.x - u.x, p.z - u.z) - Math.hypot(q.x - u.x, q.z - u.z),
    )[0];
  for (const u of A) give(sim, [u], 'charge', { target: u.first ?? aim(u) });
  let contact = 0,
    refused = false,
    fled = 0;
  const lossesAt = L => 1 - men(L) / start(L);
  let before = null,
    end = '';
  run(sim, 420, s => {
    if (A.some(u => u.refuse)) refused = true;
    if (!contact && s.events.some(e => e.k === 'clash')) {
      contact = s.t;
      before = [lossesAt(A), lossesAt(B)];
    }
    if (!contact && B.some(u => u.act === 'rout')) fled ||= s.t;
    if (broken(B)) end = 'defender breaks';
    else if (broken(A)) end = 'attacker breaks';
    else if (!A.some(u => u.act === 'charge' || u.act === 'melee')) {
      // charge over: stopped, driven off or victorious
      if (s.t - (s.idle ??= s.t) > 8) end = 'drawn off';
    } else s.idle = undefined;
    return !!end;
  });
  const T = sim.t;
  return {
    how: contact
      ? 'fight'
      : end === 'defender breaks' || fled
        ? 'defender runs before contact'
        : refused
          ? 'horses refuse'
          : 'charge stops short',
    end: end || 'undecided',
    fight: contact ? T - contact : null,
    before: before || [lossesAt(A), lossesAt(B)],
    after: [lossesAt(A), lossesAt(B)],
    routed: [A, B].map(L => 1 - up(L) / men(L)), // share of the living who have run
  };
}
function sumUp(R) {
  const share = f => dp(R.filter(f).length / R.length),
    fought = R.filter(r => r.how === 'fight');
  return {
    fights: R.length,
    runBefore: share(r => r.how === 'defender runs before contact'),
    refuse: share(r => r.how === 'horses refuse'),
    stopShort: share(r => r.how === 'charge stops short'),
    contact: share(r => r.how === 'fight'),
    defenderBreaks: share(r => r.end === 'defender breaks'),
    attackerBreaks: share(r => r.end === 'attacker breaks'),
    drawnOff: share(r => r.end === 'drawn off'),
    undecided: share(r => r.end === 'undecided'),
    fightSeconds: spread(fought.map(r => r.fight)),
    lossOnTheWay: { attacker: dp(mean(R.map(r => r.before[0])), 3), defender: dp(mean(R.map(r => r.before[1])), 3) },
    lossAtEnd: { attacker: dp(mean(R.map(r => r.after[0])), 3), defender: dp(mean(R.map(r => r.after[1])), 3) },
    running: { attacker: dp(mean(R.map(r => r.routed[0]))), defender: dp(mean(R.map(r => r.routed[1]))) },
  };
}

const ready = (sim, B, mode = 'volley', range = 60) => {
    const M = B.filter(u => u.T.muskets);
    for (const u of M) u.range = range;
    if (M.length) give(sim, M, mode);
  },
  nerveOf = v => (sim, A, B) => {
    for (const u of B) u.base = u.morale = v;
    ready(sim, B);
  },
  unloaded = (sim, A, B) => {
    ready(sim, B);
    for (const u of B) if (u.T.muskets) for (let i = u.from; i < u.from + u.n0; i++) sim.loaded[i] = 0;
  };
function makeSquare(sim, B) {
  const sq = sim.planSquare(B);
  give(sim, B, 'square', { sq });
  run(sim, 75);
  for (const u of B) u.mode = 'volley';
}

const TESTS = {
  /** Hits by distance, way of firing and target: first minute and the mean of minutes 2 to 5. */
  fire() {
    const out = [];
    for (const way of Object.keys(WAYS).filter(w => !only || w === only))
      for (const target of ['foot, 5 deep', 'foot, 3 deep', 'horse']) {
        if (target !== 'foot, 5 deep' && way !== 'French volley' && way !== 'Dutch platoons') continue;
        for (const d of [20, 40, 60, 80, 100, 150]) {
          const R = seeds(s => shoot(s, way, target, d)),
            hits = byMinute(R, 'hits'),
            clear = target === 'foot, 5 deep' ? byMinute(seeds(s => shoot(s, way, target, d, { clear: true, minutes: 3 })), 'hits') : null; // prettier-ignore
          out.push({
            way,
            target,
            metres: d,
            hitsByMinute: hits,
            shotsByMinute: byMinute(R, 'shots'),
            withoutSmoke: clear,
          });
        }
      }
    return out;
  },
  /** Ten minutes of fire in different winds. */
  smoke() {
    const winds = {
      'still air': CALM,
      'light, along the line, 1 m/s': { x: 1, z: 0 },
      'along the line, 2 m/s': ACROSS,
      'towards the enemy, 1.5 m/s': { x: 0.3, z: 1.5 },
      'into the face, 1.5 m/s': { x: 0.3, z: -1.5 },
    };
    return Object.entries(winds)
      .filter(([w]) => !only || w === only)
      .flatMap(([wind, w]) =>
        ['French by ranks', 'Dutch platoons'].map(way => {
          const W = way.startsWith('Dutch') ? { x: w.x, z: -w.z } : w,
            R = seeds(s => shoot(s, way, 'foot, 5 deep', 60, { wind: W, minutes: 10 }));
          return { wind, way, metres: 60, hitsByMinute: byMinute(R, 'hits'), shotsByMinute: byMinute(R, 'shots') };
        }),
      );
  },
  /** Two battalions of 600 stand and shoot at each other until one breaks. */
  stand() {
    const out = [];
    const [far, nerve, chief] = (only ?? '').split('/');
    for (const d of far ? [+far] : [40, 60, 90])
      for (const steady of nerve ? [+nerve] : [60, 70, 80])
        for (const general of only ? [!!chief] : [false, true]) {
          const R = seeds(s => {
            const sim = field(s, battalion(0, 600, 0, steady), battalion(1, 600, 0, steady), d, ACROSS),
              sides = [side(sim, 0), side(sim, 1)];
            if (general)
              sim.generals.forEach((g, k) => Object.assign(g, { x: 0, z: (k ? 1 : -1) * (d / 2 + 35), dest: null }));
            for (const L of sides) ready(sim, L, 'roll', d + 15);
            const half = [],
              by = []; // losses and nerve every five minutes
            run(sim, 1500, s => {
              if (s.t >= (by.length + 1) * 300) by.push(sides.map(L => [1 - men(L) / 600, mean(L.map(u => u.morale))]));
              for (const k of [0, 1])
                if (!half[k] && broken(sides[k])) half[k] = { t: s.t, loss: 1 - men(sides[k]) / 600 };
              return half[0] || half[1];
            });
            return { by, t: sim.t, first: half[0] ? 0 : half[1] ? 1 : -1, loss: sides.map(L => 1 - men(L) / 600) };
          });
          out.push({
            metres: d,
            quality: steady,
            generalNear: general,
            frenchBreakFirst: dp(R.filter(r => r.first === 0).length / N),
            dutchBreakFirst: dp(R.filter(r => r.first === 1).length / N),
            neitherIn25Minutes: dp(R.filter(r => r.first < 0).length / N),
            minutesUntilOneBreaks: spread(R.filter(r => r.first >= 0).map(r => r.t / 60)),
            // of the fights still going on at 5, 10, 15 and 20 minutes
            every5Minutes: [0, 1, 2, 3].map(m => {
              const L = R.filter(r => r.by[m]).map(r => r.by[m]),
                of = (k, j) => dp(mean(L.map(b => b[k][j])), j ? 1 : 3);
              return {
                still: L.length,
                frenchLoss: of(0, 0),
                dutchLoss: of(1, 0),
                frenchNerve: of(0, 1),
                dutchNerve: of(1, 1),
              };
            }),
            lossOfTheBroken: spread(R.filter(r => r.first >= 0).map(r => r.loss[r.first])),
            lossOfTheOther: spread(R.filter(r => r.first >= 0).map(r => r.loss[1 - r.first])),
          });
        }
    return out;
  },
  charge() {
    const foot = (s, q = 75) => battalion(s, 600, 0, q),
      musketsOnly = s => [guns(s, 480, s ? 4 : 5, 0)],
      sq = n => [horse(0, 140, -45 * (n > 1)), ...(n > 1 ? [horse(0, 140, 45)] : [])],
      turned = (sim, A, B) => {
        for (const u of B) {
          // stand them at right angles to the attack
          const x = u.x;
          u.h = Math.PI / 2;
          u.x = 0;
          u.z = u.z + x;
          stand(sim, u);
        }
        ready(sim, B);
      },
      both = (sim, A, B) => {
        for (const u of B) give(sim, [u], 'charge', { target: A[0] });
      },
      CASES = {
        'foot (French) on foot (Dutch), both steady': [foot(0), foot(1), 200, 0, ready2],
        'foot on foot already shaken (nerve 45)': [foot(0), foot(1), 200, 0, nerveOf(45)],
        'foot on foot with empty muskets': [foot(0), foot(1), 75, 0, unloaded],
        'one squadron on a battalion with pikes, loaded': [sq(1), foot(1), 250, 0, ready2],
        'two squadrons on a battalion with pikes, loaded': [sq(2), foot(1), 250, 0, ready2],
        'two squadrons on a battalion with pikes, empty muskets': [sq(2), foot(1), 150, 0, unloaded],
        'two squadrons on a battalion with pikes, shaken (45)': [sq(2), foot(1), 250, 0, nerveOf(45)],
        'one squadron on musketeers without pikes, loaded': [sq(1), musketsOnly(1), 250, 0, ready2],
        'one squadron on musketeers without pikes, empty': [sq(1), musketsOnly(1), 150, 0, unloaded],
        'two squadrons on the flank of a battalion': [sq(2), foot(1), 250, 0, turned],
        'two squadrons on a square of one battalion': [sq(2), foot(1), 330, 0, (s, A, B) => makeSquare(s, B)],
        'squadron on squadron, both charging': [sq(1), [horse(1, 140, 0, { steady: 82 })], 300, 0, both],
        'squadron on squadron standing still': [sq(1), [horse(1, 140, 0, { steady: 82 })], 300, 0, null],
        'squadron on squadron already shaken (45)': [sq(1), [horse(1, 140, 0)], 300, 0, nerveOf(45)],
      };
    // where the balance tips
    for (const v of [50, 55, 60, 65, 70]) {
      CASES[`foot on foot, nerve ${v}`] = [foot(0), foot(1), 200, 0, nerveOf(v)];
      CASES[`two squadrons on foot with pikes, nerve ${v}`] = [sq(2), foot(1), 250, 0, nerveOf(v)];
    }
    return Object.entries(CASES)
      .filter(([what]) => !only || what.includes(only))
      .map(([what, c]) => ({ what, ...sumUp(seeds(s => clash(s, ...c))) }));
  },
  /** The French way at Fleurus: in with the sword and bayonet, muskets on the shoulder, against platoon fire. */
  walk() {
    const out = [];
    for (const q of only ? [+only] : [65, 75, 85])
      for (const depth of [1, 2]) {
        const R = seeds(s => {
          const back = battalion(0, 600, 0, q).map(u => ({ ...u, back: 60 })),
            fr = depth === 2 ? [...battalion(0, 600, 0, q), ...back] : battalion(0, 600, 0, q),
            sim = field(s, fr, battalion(1, 600, 0, 75), 250, ACROSS),
            A = side(sim, 0).slice(0, 3),
            Z = side(sim, 0).slice(3),
            B = side(sim, 1);
          ready(sim, B, 'roll', 100);
          A.forEach((u, k) => give(sim, [u], 'charge', { target: B[2 - k] }));
          let second = false,
            contact = 0,
            at = null,
            end = '';
          run(sim, 600, s => {
            if (Z.length && !second && s.t > 60 && broken(A)) {
              second = true;
              Z.forEach((u, k) => give(sim, [u], 'charge', { target: B.filter(b => s.up(b))[k % 2] ?? B[0] }));
            }
            if (!contact && s.events.some(e => e.k === 'clash')) {
              contact = s.t;
              at = 1 - men(A) / start(A);
            }
            if (broken(B)) end = 'Dutch break';
            else if (broken(A) && (!Z.length || (second && broken(Z)))) end = 'French break';
            else if (
              ![...A, ...Z].some(u => s.up(u) && (u.act === 'charge' || u.act === 'melee')) &&
              !(Z.length && !second)
            ) {
              if (s.t - (s.idle ??= s.t) > 10) end = 'French halt';
            } else s.idle = undefined;
            return !!end;
          });
          return {
            end,
            contact,
            at,
            loss: [1 - men([...A, ...Z]) / start([...A, ...Z]), 1 - men(B) / start(B)],
            t: sim.t,
          };
        });
        out.push({
          quality: q,
          battalionsDeep: depth,
          reachTheDutchLine: dp(R.filter(r => r.contact).length / N),
          dutchBreak: dp(R.filter(r => r.end === 'Dutch break').length / N),
          frenchBreak: dp(R.filter(r => r.end === 'French break').length / N),
          frenchHalt: dp(R.filter(r => r.end === 'French halt').length / N),
          secondsToContact: spread(R.filter(r => r.contact).map(r => r.contact)),
          lossBeforeContact: spread(R.filter(r => r.contact).map(r => r.at)),
          lossAtEnd: { french: dp(mean(R.map(r => r.loss[0])), 3), dutch: dp(mean(R.map(r => r.loss[1])), 3) },
        });
      }
    return out;
  },
  /** A Dutch battalion shoots it out with one in front while a second comes in on its flank. */
  flank() {
    return ['front only', 'front and flank at once'].map(what => {
      const R = seeds(s => {
        const second = battalion(0, 600, 0, 75).map(u => ({ ...u, back: 200 })),
          sim = field(s, [...battalion(0), ...(what === 'front only' ? [] : second)], battalion(1), 70, ACROSS),
          A = side(sim, 0),
          B = side(sim, 1);
        for (const u of A.slice(3)) {
          const x = u.x;
          u.x = -190;
          u.z = 45 + x;
          u.h = Math.PI / 2;
          stand(sim, u);
        }
        ready(sim, A.slice(0, 3), 'roll', 90);
        ready(sim, B, 'roll', 90);
        for (const u of A.slice(3)) give(sim, [u], 'charge', { target: [...B].sort((a, b) => a.x - b.x)[0] });
        const hit = run(sim, 1200, () => broken(B) || broken(A.slice(0, 3)));
        return { dutch: broken(B), t: hit ? sim.t : null, loss: [1 - men(A) / start(A), 1 - men(B) / start(B)] };
      });
      return {
        what,
        dutchBreak: dp(R.filter(r => r.dutch).length / N),
        minutes: spread(R.filter(r => r.t).map(r => r.t / 60)),
        lossDutch: spread(R.map(r => r.loss[1])),
        lossFrench: spread(R.map(r => r.loss[0])),
      };
    });
  },
  /** Several battalions in one great square. */
  square() {
    const out = [];
    for (const n of [1, 3, 5]) {
      const line = Array.from({ length: n }, (_, k) => battalion(1, 600, (k - (n - 1) / 2) * 170)).flat();
      const formed = [];
      const R = seeds(s => {
        const sim = field(s, [horse(0, 140, -60), horse(0, 140, 0), horse(0, 140, 60)], line, 900, ACROSS),
          A = side(sim, 0),
          B = side(sim, 1);
        for (const u of B) u.z -= 390;
        for (const u of B) stand(sim, u);
        const sq = sim.planSquare(B),
          t0 = sim.t;
        give(sim, B, 'square', { sq });
        run(sim, 400, s => s.ready(sq) > 0.9);
        formed.push(sim.t - t0);
        for (const u of B) u.mode = 'volley';
        for (const u of A) give(sim, [u], 'charge', { target: B[1] });
        let refused = 0,
          end = '';
        const seen = new Set();
        run(sim, 260, s => {
          for (const u of A)
            if (u.refuse && !seen.has(u)) {
              seen.add(u);
              refused++;
            }
          if (broken(B)) end = 'square broken';
          else if (A.every(u => u.act !== 'charge' && u.act !== 'melee')) end = 'horse driven off';
          return !!end;
        });
        return { refused: refused / 3, end, loss: [1 - men(A) / start(A), 1 - men(B) / start(B)] };
      });
      // the same square under musketry from one battalion at 80 m
      const shot = seeds(s => {
        const sim = field(s, battalion(0), line, 900, ACROSS),
          A = side(sim, 0),
          B = side(sim, 1);
        for (const u of B) {
          u.z -= 380;
          stand(sim, u);
        }
        const sq = sim.planSquare(B);
        give(sim, B, 'square', { sq });
        run(sim, 240, s => s.ready(sq) > 0.9);
        const z = sq.z - sq.half - 80;
        for (const u of A) {
          u.z += z - A[0].z;
          stand(sim, u);
        }
        ready(sim, A, 'roll', 110);
        const b0 = men(B),
          a0 = men(A);
        run(sim, 300, () => {
          steadyNerve(A);
          steadyNerve(B);
        });
        return [(b0 - men(B)) / 5, (a0 - men(A)) / 5];
      });
      out.push({
        battalions: n,
        secondsToForm: spread(formed),
        squadronsThatRefuse: dp(mean(R.map(r => r.refused))),
        squareBroken: dp(R.filter(r => r.end === 'square broken').length / N),
        lossHorse: spread(R.map(r => r.loss[0])),
        lossSquare: spread(R.map(r => r.loss[1])),
        underMusketryAt80m: {
          squareLosesPerMinute: dp(mean(shot.map(r => r[0]))),
          attackersLosePerMinute: dp(mean(shot.map(r => r[1]))),
        },
      });
    }
    return out;
  },
  /** Marching, turning, squares and rallying. */
  drill() {
    const time = (sim, limit, fn) => {
      const t = sim.t;
      return run(sim, limit, fn) ? sim.t - t : null;
    };
    const R = seeds(s => {
      const r = {};
      let sim = field(s, battalion(0), battalion(1), 900, ACROSS),
        L = side(sim, 0);
      const go = (f, pace = 'walk') => give(sim, L, 'move', { each: u => ({ ...f(u), pace }) }),
        done = () => L.every(u => u.act === 'idle');
      const z0 = L[1].z;
      go(u => ({ x: u.x, z: u.z + 100, h: 0 }));
      const t1 = time(sim, 400, done);
      r.march = t1 && (L[1].z - z0) / t1;
      go(u => ({ x: u.x, z: u.z + 100, h: 0 }), 'quick');
      const t2 = time(sim, 400, done);
      r.quick = t2 && 100 / t2;
      // a quarter wheel about the middle
      const cx = L[1].x,
        cz = L[1].z;
      go(u => ({ x: cx + (u.z - cz), z: cz - (u.x - cx), h: Math.PI / 2 }));
      r.wheel90 = time(sim, 600, done);
      run(sim, 5);
      const sq = sim.planSquare(L);
      give(sim, L, 'square', { sq });
      r.formSquare = time(sim, 300, () => sim.ready(sq) > 0.9);
      give(sim, L, 'line');
      r.backToLine = time(sim, 300, () => done() && L.every(u => u.lag < 1));
      // breaking, with nobody near
      for (const near of [false, true]) {
        sim = field(s + 1, battalion(0), battalion(1), 700, ACROSS);
        L = side(sim, 0);
        for (const u of L) sim.rout(u);
        const all = [];
        const t0 = sim.t;
        run(sim, 400, () => {
          if (near) Object.assign(sim.generals[0], { x: L[1].cx, z: L[1].cz, dest: null });
          for (const u of L) if (u.act === 'idle' && !all.includes(u)) all.push(u);
          return all.length === 3;
        });
        r[near ? 'rallyGeneral' : 'rally'] = all.length === 3 ? sim.t - t0 : null;
        r[near ? 'rallyGeneralShare' : 'rallyShare'] = all.length / 3;
        r[near ? 'ranGeneral' : 'ran'] = Math.hypot(L[1].cx - 0, L[1].cz + 350);
      }
      return r;
    });
    return Object.fromEntries(Object.keys(R[0]).map(k => [k, { ...spread(R.map(r => r[k]).filter(v => v !== null)), never: R.filter(r => r[k] === null).length }])); // prettier-ignore
  },
};
function ready2(sim, A, B) {
  ready(sim, B);
}
console.log(JSON.stringify({ test: name, fights: N, result: TESTS[name]() }, null, 1));
