// The officers of one side. Told what a body of troops is to do, they do the rest by themselves, unit by unit: they keep the line,
// choose how to fire, turn towards the enemy, form square against horse, take shaken men out of the fight and fill the gap.
// The opposing commander (commander.js) and, if they wish, the player leave this to them. No graphics in here.
//
//   officers.assign(sim, units, task)    gives units a task. A task is one of
//     { kind: 'attack' }                 close with the nearest enemy and drive him off
//     { kind: 'hold' }                   stay where you are, or at { x, z, h } for the middle of the body, and fight what comes
//     { kind: 'support', of: units }     follow behind those units, and take the place of one that breaks or falls back
//   officers.release(unit)               from now on he waits for orders again
//   officers.busy(sim, unit)             the player has given this unit an order of its own: leave it alone until it is carried out
//
// What a unit remembers is in unit.task. An arm may bring its own judgement: 'decide' in js/arms/.
// That battalion officers chose these things themselves is our reading: the books describe the drill, not who decided on the day.
import { order } from '../orders/index.js';
import { PI, abs, atan2, cos, hypot, max, min, sin, wrap } from '../core/maths.js';
import { random } from '../core/random.js';

export const CARE = {
  look: 2.5, // seconds between two looks at the field
  patience: 6, // seconds an order is given to take effect
  again: 30, // before it tries once more to reach a place it could not reach, seconds
  shaken: 33, // below this nerve a unit is taken out of the fight
  fresh: 55, // and brought back once it is steady again
  square: 95, // foot nearer than this would shoot a square to pieces, metres
  last: 45, // an enemy charge this near is met with one full volley, metres
  ahead: 9, // metres a unit may be in front of its neighbours before it slows down
  neighbour: 170, // units further off than this do not dress their line on each other
  behind: 120, // distance of the second line. The French kept about 300 paces; the battles here are smaller. Ours
  counter: 130, // horse ride to meet enemy horse that come this near: they should not be charged standing still
};

const isHorse = u => !!u.T.mounted,
  isFoot = u => !u.T.mounted;

export class Officers {
  constructor(side, delay = 0) {
    this.side = side;
    this.next = delay;
  }

  // ---------- what they are told ----------
  assign(sim, units, task) {
    const L = units.filter(u => u.side === this.side && !u.T.person && u.count);
    if (!L.length) return;
    let shift = { x: 0, z: 0 };
    if (task.kind === 'hold' && task.x !== undefined) {
      const x = L.reduce((s, u) => s + u.x, 0) / L.length,
        z = L.reduce((s, u) => s + u.z, 0) / L.length;
      shift = { x: task.x - x, z: task.z - z };
    }
    for (const u of L) {
      const place = { x: u.x + shift.x, z: u.z + shift.z, h: task.h ?? u.h };
      u.task = { ...task, place, t: 0 };
    }
  }
  release(u) {
    u.task = null;
    u.ease = 1;
  }
  busy(sim, u) {
    if (u.task) u.task.told = true;
  }

  // ---------- looking after everyone ----------
  think(sim, dt) {
    if ((this.next -= dt) > 0 || sim.over) return;
    this.next = CARE.look;
    const mine = sim.units.filter(u => u.side === this.side && sim.up(u) && u.count),
      led = mine.filter(u => u.task),
      foes = sim.units.filter(u => u.side !== this.side && u.count && u.act !== 'gone'),
      standing = foes.filter(e => sim.up(e));
    this.before?.(sim, { mine, foes, standing });
    if (!led.length || !foes.length) return;
    this.dressLines(led);
    this.squares(sim, led.filter(isFoot), standing);
    for (const u of led) {
      if (u.sq || u.act === 'melee' || u.act === 'charge') continue;
      if (sim.pending(u).some(p => p.order.group === 'move')) continue;
      const m = u.task;
      if (m.told) {
        // by the player's own word: once it is done, stay there
        if (u.act !== 'idle') continue;
        m.told = false;
        m.place = { x: u.x, z: u.z, h: u.h };
      }
      if (m.t && sim.t - m.t < CARE.patience) continue;
      const near = list => this.nearest(sim, u, list),
        [e, d] = near(standing.length ? standing : foes)[0],
        now = { m, near, foes, standing, mine, led, e, d };
      if (this.nerve(sim, u, now)) continue;
      if (u.T.muskets) this.firing(sim, u, now);
      if (u.T.decide?.(this, sim, u, now)) continue;
      if (m.kind === 'support' && this.support(sim, u, now)) continue;
      if (m.kind === 'hold') this.hold(sim, u, now);
      else if (m.kind === 'attack') {
        if (u.T.muskets) this.musketeers(sim, u, now);
        else if (u.T.pikes) this.pikemen(sim, u, now);
        else this.horse(sim, u, now);
      }
    }
  }

  /** The few units of a list nearest to u, with their distance. */
  nearest(sim, u, list) {
    return list
      .map(e => [e, hypot(e.x - u.x, e.z - u.z)])
      .sort((a, b) => a[1] - b[1])
      .slice(0, 6)
      .map(([e]) => [e, sim.gap(u, e)])
      .sort((a, b) => a[1] - b[1]);
  }
  send(sim, u, id, data) {
    u.task.t = sim.t;
    sim.issue([u], order(id, data, this.side));
  }
  goTo(sim, u, p, pace = 'walk') {
    const m = u.task,
      was = m.went; // friends or the enemy stood in the way a moment ago: do not try the same again at once
    if (was && sim.t - was.t < CARE.again && hypot(was.x - p.x, was.z - p.z) < 15 && abs(wrap(was.h - p.h)) < 0.3)
      return;
    m.went = { ...p, t: sim.t };
    this.send(sim, u, 'move', { x: p.x, z: p.z, h: p.h, pace });
  }

  // ---------- keeping the line ----------
  /** Foot that get ahead of the battalions beside them shorten their step until the others are level. */
  dressLines(led) {
    const line = led.filter(u => isFoot(u) && !u.sq);
    for (const u of line) {
      u.ease = 1;
      if (u.act !== 'attack' && u.act !== 'move') continue;
      const s = sin(u.h),
        c = cos(u.h);
      let lead = 0;
      for (const q of line) {
        if (q === u || q.task.kind !== u.task.kind || abs(wrap(q.h - u.h)) > 0.5) continue;
        if ((q.act !== 'attack' && q.act !== 'move') || q.task.fell || !q.dest) continue; // halted: he is not coming on
        if (abs(-c * (q.x - u.x) + s * (q.z - u.z)) > CARE.neighbour) continue;
        lead = max(lead, -(s * (q.x - u.x) + c * (q.z - u.z)));
      }
      if (lead > CARE.ahead && lead < 80) u.ease = lead > CARE.ahead * 2 ? 0.35 : 0.65;
    }
  }

  // ---------- against horse ----------
  /** Foot threatened by horse form square, if there is still time and no enemy foot near enough to shoot at it. */
  squares(sim, foot, standing) {
    const horse = standing.filter(isHorse);
    const seen = new Set();
    // around the pikes first; foot without pikes trust to their bayonets
    for (const p of [...foot.filter(u => u.T.pikes), ...foot.filter(u => !u.T.pikes)]) {
      const m = p.task;
      if (seen.has(p)) continue;
      if (p.sq) {
        for (const u of p.sq.units) seen.add(u);
        const d = min(999, ...horse.map(e => sim.gap(e, p)));
        if (d > 170 && sim.t - (m.sq || 0) > 40 && !sim.pending(p).length)
          sim.issue(
            p.sq.units.filter(u => u.sq),
            order('line'),
          );
        continue;
      }
      if (m.told || sim.t - (m.sq || -99) < 45 || p.act === 'melee') continue;
      const joins = u => hypot(u.cx - p.cx, u.cz - p.cz) < 80 && !u.sq && u.act !== 'melee' && u.act !== 'charge',
        battalion = p.T.pikes ? foot.filter(u => u === p || joins(u)) : [p],
        threat = horse.find(e => e.act === 'charge' && battalion.includes(e.target) && sim.gap(e, e.target) > 85);
      if (!threat || standing.some(x => isFoot(x) && sim.gap(x, p) < CARE.square)) continue;
      const sq = sim.planSquare(battalion);
      if (!sq) continue;
      for (const u of battalion) {
        u.task.sq = sim.t;
        seen.add(u);
      }
      sim.issue(sq.units, order('square', { sq }));
    }
  }

  // ---------- nerve ----------
  /** Badly shaken men are led off behind the line to recover, once or twice, and then come back to their place. */
  nerve(sim, u, { m, d }) {
    if (m.fell) {
      const time = sim.t - m.fell;
      if (u.act === 'idle' && time > 20 && (u.morale > min(CARE.fresh, u.base - 12) || time > 90)) {
        m.fell = 0;
        if (m.kind === 'hold') this.goTo(sim, u, m.place, 'quick');
        return m.kind === 'hold';
      }
      return true;
    }
    if (u.morale < CARE.shaken && d < 110 && u.act !== 'move' && (m.falls || 0) < 2) {
      m.falls = (m.falls || 0) + 1;
      m.fell = sim.t;
      m.gap = { x: u.x, z: u.z, h: u.h };
      this.send(sim, u, 'back');
      return true;
    }
    return false;
  }

  // ---------- fire ----------
  /** The drill of the army keeps up a steady fire; a charge that comes close is met with everything at once. */
  firing(sim, u, { m, foes }) {
    if (m.ownFire) return; // the player has chosen
    const charged = foes.some(
        e => e.act === 'charge' && e.target === u && sim.gap(e, u) < CARE.last * (isHorse(e) ? 2.4 : 1.3),
      ),
      steady = u.drill === 'platoon' ? 'roll' : 'volley',
      want = charged ? 'volley' : steady;
    if (u.mode !== want && !u.phase && !sim.pending(u).some(p => p.order.group === 'fire'))
      sim.issue([u], order(want, { quiet: true }, this.side));
  }

  /** Close to firing range, and charge an enemy who is shaken or has just fired. */
  musketeers(sim, u, { near, foes, standing, e, d }) {
    const empty = u.ammo < 0.5 && d < 160,
      steady = d < 65 && isFoot(e) && u.morale > 50 && u.bay === u.bayWant;
    const beaten = () => e.morale < 38 || (e.T.muskets && e.frac < 0.2 && u.morale > e.morale + 12 && random() < 0.12);
    if (empty || (steady && beaten())) {
      this.send(sim, u, 'charge', { target: e });
      return;
    }
    if (u.act !== 'idle') return;
    const pool = (standing.length ? standing : foes).filter(isFoot),
      [foot, gap] = near(pool)[0] || [e, d];
    if (gap > u.range * 0.95) this.send(sim, u, 'attack', { target: foot });
    else this.face(sim, u, e, d, 0.6);
  }
  face(sim, u, e, d, off) {
    const h = atan2(e.x - u.x, e.z - u.z);
    if (d > 120 || abs(wrap(h - u.h)) < off || u.act === 'move') return false;
    this.goTo(sim, u, { x: u.x, z: u.z, h });
    return true;
  }

  /** Face horse that come near, finish off shaken foot, and otherwise keep level with the nearest musketeers. */
  pikemen(sim, u, { near, standing, mine }) {
    const cav = near(standing.filter(isHorse))[0];
    if (cav && cav[1] < 130) {
      this.face(sim, u, cav[0], min(cav[1], 119), 0.35);
      return;
    }
    const soft = near(standing.filter(isFoot))[0];
    if (soft && soft[1] < 75 && soft[0].morale < 48) {
      this.send(sim, u, 'charge', { target: soft[0] });
      return;
    }
    const off = x => hypot(x.x - u.x, x.z - u.z),
      wing = mine.filter(x => x.T.muskets && !x.task?.fell).sort((a, b) => off(a) - off(b))[0];
    if (wing) {
      const z = wing.z + (this.side ? 6 : -6);
      if (abs(z - u.z) > 12 && u.act !== 'move') this.goTo(sim, u, { x: u.x, z, h: this.side ? PI : 0 });
    } else if (soft && u.act === 'idle') this.send(sim, u, 'charge', { target: soft[0] });
  }

  /** Wait for an opening: shaken men, an open flank, empty muskets, a square not yet closed. */
  horse(sim, u, { foes, d }, reach = 330) {
    if (sim.t < 70 && d > 150) return false;
    let best = null,
      most = 0;
    for (const x of foes) {
      if (hypot(x.x - u.x, x.z - u.z) > reach + 200) continue;
      const far = sim.gap(u, x);
      if (far > reach) continue;
      const flank = abs(wrap(atan2(u.x - x.x, u.z - x.z) - x.h));
      let s = 60 - far * 0.12 + (75 - x.morale) * 0.7 + (x.act === 'melee' ? 14 : 0);
      if (x.T.pikes) s -= 55;
      if (x.T.mounted) s += 14;
      if (x.T.muskets) s += (1 - x.frac) * 30 - (x.bay ? 8 : 0);
      if (flank > 1.2 && !x.sq) s += 26;
      if (x.sq) s += sim.ready(x.sq) > 0.8 ? -60 : 25;
      if (!sim.up(x)) s -= 10;
      if (s > most) {
        most = s;
        best = x;
      }
    }
    if (!best || most <= 58 || u.fatigue >= 0.75) return false;
    this.send(sim, u, 'charge', { target: best });
    return true;
  }

  // ---------- staying put ----------
  /** Hold the ground: face the enemy, ride at horse that come close, finish what has broken in front, then back to the place. */
  hold(sim, u, now) {
    const { m, e, d, foes, near } = now;
    if (isHorse(u)) {
      const [x, gap] = near(foes.filter(q => isHorse(q) && sim.up(q)))[0] || [null, 999];
      if (x && gap < CARE.counter && u.fatigue < 0.75) {
        this.send(sim, u, 'charge', { target: x });
        return;
      }
      if (this.horse(sim, u, now, 110)) return;
    } else if (u.act === 'idle' && this.face(sim, u, e, d, 0.6)) return;
    if (u.act === 'idle' && d > 90 && hypot(m.place.x - u.x, m.place.z - u.z) > 12) this.goTo(sim, u, m.place);
  }

  /** The second line: keep behind the first, and step into a hole in it. */
  support(sim, u, { m, led }) {
    const first = (m.of || []).filter(q => q.count && sim.up(q) && !q.task?.fell),
      hole = (m.of || []).find(q => isHorse(q) === isHorse(u) && !q.filled && (!sim.up(q) || q.task?.fell));
    if (hole) {
      hole.filled = true;
      const p = hole.task?.gap || { x: hole.x, z: hole.z, h: u.h };
      u.task = { kind: hole.task?.kind === 'hold' ? 'hold' : 'attack', place: p, t: 0 };
      this.goTo(sim, u, p, 'quick');
      return true;
    }
    if (!first.length) {
      m.kind = 'attack';
      return false;
    }
    if (u.act !== 'idle' || !led.length) return true;
    const x = first.reduce((s, q) => s + q.x, 0) / first.length,
      z = first.reduce((s, q) => s + q.z, 0) / first.length,
      h = first[0].h;
    m.off ??= -cos(h) * (u.x - x) + sin(h) * (u.z - z); // its own place along the line
    const p = {
      x: x - sin(h) * CARE.behind - cos(h) * m.off,
      z: z - cos(h) * CARE.behind + sin(h) * m.off,
      h,
    };
    if (hypot(p.x - u.x, p.z - u.z) > 25) this.goTo(sim, u, p);
    return true;
  }
}
