// A plain opposing commander. It uses the same couriers and the same orders as the player.
import { wrap } from './sim.js';
const { hypot, sin, cos, atan2, abs, min, random, PI } = Math;
export class Commander {
  constructor(side, delay = 14) { this.side = side; this.next = delay; this.memo = new Map(); }
  think(sim, dt) {
    if ((this.next -= dt) > 0 || sim.over) return; this.next = 2.5;
    const mine = sim.units.filter(u => u.side === this.side && sim.up(u) && u.count), foes = sim.units.filter(u => u.side !== this.side && u.count && u.act !== 'gone'), standing = foes.filter(e => sim.up(e));
    if (!foes.length) return;
    const g = sim.generals[this.side], foot = mine.filter(u => u.type !== 'horse');
    if (foot.length && !g.dest) { const cx = foot.reduce((s, u) => s + u.x, 0) / foot.length, cz = foot.reduce((s, u) => s + u.z, 0) / foot.length, f = this.side ? 1 : -1; if (hypot(cx - g.x, cz + f * 75 - g.z) > 45) g.dest = { x: cx, z: cz + f * 75 }; }
    // foot threatened by horse form square, if there is still time and no enemy foot near enough to shoot at it
    const horse = standing.filter(e => e.type === 'horse');
    for (const p of foot.filter(u => u.type === 'pike')) {
      const m = this.memo.get(p) || {}; this.memo.set(p, m);
      if (p.sq) { const d = min(999, ...horse.map(e => sim.gap(e, p))); if (d > 170 && sim.t - (m.sq || 0) > 40 && !sim.pending(p).length) sim.issue(p.sq.units.filter(u => u.sq), { kind: 'line', group: 'move', label: 'back into line' }); continue; }
      if (sim.t - (m.sq || -99) < 45 || p.act === 'melee') continue;
      const near = foot.filter(u => u === p || hypot(u.cx - p.cx, u.cz - p.cz) < 80 && u.act !== 'melee' && u.act !== 'charge'), e = horse.find(e => e.act === 'charge' && near.includes(e.target) && sim.gap(e, e.target) > 85);
      if (e && !standing.some(x => x.type !== 'horse' && sim.gap(x, p) < 95)) { m.sq = sim.t; const sq = sim.planSquare(near); if (sq) sim.issue(sq.units, { kind: 'square', sq, group: 'move', label: 'form square' }); }
    }
    for (const u of mine) {
      if (u.sq) continue;
      if (u.act === 'melee' || u.act === 'charge' || sim.pending(u).some(p => p.order.group === 'move')) continue;
      const m = this.memo.get(u) || {}; this.memo.set(u, m);
      if (m.t && sim.t - m.t < 6) continue;
      const send = (o, label) => { m.t = sim.t; sim.issue([u], { group: 'move', label, ...o }); };
      const dist = e => sim.gap(u, e), sorted = list => list.map(e => [e, dist(e)]).sort((a, b) => a[1] - b[1]);
      const pool = standing.length ? standing : foes, [e, d] = sorted(pool)[0];
      if (u.morale < 33 && d < 110 && u.act !== 'move' && !m.fell) { m.fell = 1; send({ kind: 'back' }); continue; }
      if (u.type === 'musket') {
        const want = u.drill === 'platoon' ? 'roll' : 'volley';
        if (u.mode !== want && !sim.pending(u).some(p => p.order.group === 'fire')) sim.issue([u], { kind: 'fire', mode: want, group: 'fire' });
        if (u.ammo < .5 && d < 160) { send({ kind: 'charge', target: e }); continue; }
        if (d < 65 && e.type !== 'horse' && u.morale > 50 && u.bay === u.bayWant && (e.morale < 38 || (e.type === 'musket' && e.frac < .2 && u.morale > e.morale + 12 && random() < .12))) { send({ kind: 'charge', target: e }); continue; }
        const near = sorted(pool.filter(x => x.type !== 'horse'))[0] || [e, d];
        if (u.act === 'idle' && near[1] > u.range * .95) send({ kind: 'attack', target: near[0] });
        else if (u.act === 'idle' && d < 120 && abs(wrap(atan2(e.x - u.x, e.z - u.z) - u.h)) > .6) send({ kind: 'move', x: u.x, z: u.z, h: atan2(e.x - u.x, e.z - u.z) });
      } else if (u.type === 'pike') {
        const cav = sorted(standing.filter(x => x.type === 'horse'))[0];
        if (cav && cav[1] < 130) { const h = atan2(cav[0].x - u.x, cav[0].z - u.z); if (abs(wrap(h - u.h)) > .35 && u.act !== 'move') send({ kind: 'move', x: u.x, z: u.z, h }); continue; }
        const soft = sorted(standing.filter(x => x.type !== 'horse'))[0];
        if (soft && soft[1] < 75 && soft[0].morale < 48) { send({ kind: 'charge', target: soft[0] }); continue; }
        const wing = mine.filter(x => x.type === 'musket').sort((a, b) => hypot(a.x - u.x, a.z - u.z) - hypot(b.x - u.x, b.z - u.z))[0];
        if (wing) { const f = this.side ? 1 : -1, z = wing.z + f * 6; if (abs(z - u.z) > 12 && u.act !== 'move') send({ kind: 'move', x: u.x, z, h: this.side ? PI : 0 }); } else if (soft && u.act === 'idle') send({ kind: 'charge', target: soft[0] });
      } else {
        if (sim.t < 70 && d > 150) continue;
        let best = null, bs = 0;
        for (const x of foes) {
          const dd = dist(x); if (dd > 330) continue;
          const flank = abs(wrap(atan2(u.x - x.x, u.z - x.z) - x.h));
          let s = 60 - dd * .12 + (75 - x.morale) * .7 + (x.act === 'melee' ? 14 : 0);
          if (x.type === 'pike') s -= 55; if (x.type === 'horse') s += 14; if (x.type === 'musket') s += (1 - x.frac) * 30 - (x.bay ? 8 : 0); if (flank > 1.2 && !x.sq) s += 26; if (x.sq) s += sim.ready(x.sq) > .8 ? -60 : 25; if (!sim.up(x)) s -= 10;
          if (s > bs) { bs = s; best = x; }
        }
        if (best && bs > 58 && u.fatigue < .75) send({ kind: 'charge', target: best });
      }
    }
  }
}
