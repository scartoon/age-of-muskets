// A plain opposing commander. It uses the same couriers and the same orders as the player.
// Every two and a half seconds it looks at each unit in turn. An arm may bring its own judgement: 'decide' in js/arms/.
import { order } from '../orders/index.js';
import { abs, min, hypot, atan2, PI, wrap } from '../core/maths.js';
import { random } from '../core/random.js';

const isHorse = u => !!u.T.mounted,
  isFoot = u => !u.T.mounted;

export class Commander {
  constructor(side, delay = 14) {
    this.side = side;
    this.next = delay;
    this.memo = new Map(); // what it remembers about each unit
  }

  think(sim, dt) {
    if ((this.next -= dt) > 0 || sim.over) return;
    this.next = 2.5;
    const mine = sim.units.filter(u => u.side === this.side && sim.up(u) && u.count),
      foes = sim.units.filter(u => u.side !== this.side && u.count && u.act !== 'gone'),
      standing = foes.filter(e => sim.up(e));
    if (!foes.length) return;
    this.followFoot(sim, mine.filter(isFoot));
    this.formSquares(sim, mine.filter(isFoot), standing);
    for (const u of mine) {
      if (u.sq || u.act === 'melee' || u.act === 'charge') continue;
      if (sim.pending(u).some(p => p.order.group === 'move')) continue;
      const m = this.recall(u);
      if (m.t && sim.t - m.t < 6) continue; // give the last order time to work
      const near = list => list.map(e => [e, sim.gap(u, e)]).sort((a, b) => a[1] - b[1]),
        pool = standing.length ? standing : foes,
        [e, d] = near(pool)[0];
      const now = { m, near, pool, foes, standing, mine, e, d };
      if (u.morale < 33 && d < 110 && u.act !== 'move' && !m.fell) {
        m.fell = 1;
        this.send(sim, u, 'back');
      } else if (u.T.decide) u.T.decide(this, sim, u, now);
      else if (u.T.muskets) this.musketeers(sim, u, now);
      else if (u.T.pikes) this.pikemen(sim, u, now);
      else this.horse(sim, u, now);
    }
  }

  recall(u) {
    let m = this.memo.get(u);
    if (!m) this.memo.set(u, (m = {}));
    return m;
  }
  send(sim, u, id, data) {
    this.recall(u).t = sim.t;
    sim.issue([u], order(id, data, this.side));
  }

  /** The general keeps behind the middle of the foot. */
  followFoot(sim, foot) {
    const g = sim.generals[this.side];
    if (!foot.length || g.dest) return;
    const x = foot.reduce((s, u) => s + u.x, 0) / foot.length,
      z = foot.reduce((s, u) => s + u.z, 0) / foot.length + (this.side ? 75 : -75);
    if (hypot(x - g.x, z - g.z) > 45) g.dest = { x, z };
  }

  /** Foot threatened by horse form square, if there is still time and no enemy foot near enough to shoot at it. */
  formSquares(sim, foot, standing) {
    const horse = standing.filter(isHorse);
    for (const p of foot.filter(u => u.T.pikes)) {
      const m = this.recall(p);
      if (p.sq) {
        const d = min(999, ...horse.map(e => sim.gap(e, p)));
        if (d > 170 && sim.t - (m.sq || 0) > 40 && !sim.pending(p).length)
          sim.issue(
            p.sq.units.filter(u => u.sq),
            order('line'),
          );
        continue;
      }
      if (sim.t - (m.sq || -99) < 45 || p.act === 'melee') continue;
      const joins = u => hypot(u.cx - p.cx, u.cz - p.cz) < 80 && u.act !== 'melee' && u.act !== 'charge',
        battalion = foot.filter(u => u === p || joins(u)),
        threat = horse.find(e => e.act === 'charge' && battalion.includes(e.target) && sim.gap(e, e.target) > 85);
      if (threat && !standing.some(x => isFoot(x) && sim.gap(x, p) < 95)) {
        m.sq = sim.t;
        const sq = sim.planSquare(battalion);
        if (sq) sim.issue(sq.units, order('square', { sq }));
      }
    }
  }

  /** Close to firing range, keep up the drill of the army, and charge an enemy who is shaken or has just fired. */
  musketeers(sim, u, { near, pool, e, d }) {
    const want = u.drill === 'platoon' ? 'roll' : 'volley';
    if (u.mode !== want && !sim.pending(u).some(p => p.order.group === 'fire'))
      sim.issue([u], order(want, {}, this.side));
    const empty = u.ammo < 0.5 && d < 160,
      steady = d < 65 && isFoot(e) && u.morale > 50 && u.bay === u.bayWant;
    const beaten = () => e.morale < 38 || (e.T.muskets && e.frac < 0.2 && u.morale > e.morale + 12 && random() < 0.12);
    if (empty || (steady && beaten())) {
      this.send(sim, u, 'charge', { target: e });
      return;
    }
    if (u.act !== 'idle') return;
    const [foot, gap] = near(pool.filter(isFoot))[0] || [e, d],
      h = atan2(e.x - u.x, e.z - u.z);
    if (gap > u.range * 0.95) this.send(sim, u, 'attack', { target: foot });
    else if (d < 120 && abs(wrap(h - u.h)) > 0.6) this.send(sim, u, 'move', { x: u.x, z: u.z, h });
  }

  /** Face horse that come near, finish off shaken foot, and otherwise keep level with the nearest musketeers. */
  pikemen(sim, u, { near, standing, mine }) {
    const cav = near(standing.filter(isHorse))[0];
    if (cav && cav[1] < 130) {
      const h = atan2(cav[0].x - u.x, cav[0].z - u.z);
      if (abs(wrap(h - u.h)) > 0.35 && u.act !== 'move') this.send(sim, u, 'move', { x: u.x, z: u.z, h });
      return;
    }
    const soft = near(standing.filter(isFoot))[0];
    if (soft && soft[1] < 75 && soft[0].morale < 48) {
      this.send(sim, u, 'charge', { target: soft[0] });
      return;
    }
    const off = x => hypot(x.x - u.x, x.z - u.z),
      wing = mine.filter(x => x.T.muskets).sort((a, b) => off(a) - off(b))[0];
    if (wing) {
      const z = wing.z + (this.side ? 6 : -6);
      if (abs(z - u.z) > 12 && u.act !== 'move') this.send(sim, u, 'move', { x: u.x, z, h: this.side ? PI : 0 });
    } else if (soft && u.act === 'idle') this.send(sim, u, 'charge', { target: soft[0] });
  }

  /** Wait for an opening: shaken men, an open flank, empty muskets, a square not yet closed. */
  horse(sim, u, { foes, d }) {
    if (sim.t < 70 && d > 150) return;
    let best = null,
      most = 0;
    for (const x of foes) {
      const far = sim.gap(u, x);
      if (far > 330) continue;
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
    if (best && most > 58 && u.fatigue < 0.75) this.send(sim, u, 'charge', { target: best });
  }
}
