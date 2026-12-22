// The battle. No graphics in here, so it can also be run and balanced from the command line.
import { FIELD, height, slope, groundBlocks } from './field.js';
import { C, FOOT, HORSE } from './clips.js';
import { F, TYPES, SCENARIO } from './data.js';

export const ST = { FORM: 0, PRESENT: 1, FIRED: 2, MELEE: 3, ROUT: 4, DEAD: 5, GONE: 6 };
const { sin, cos, abs, min, max, hypot, atan2, PI, random, floor, ceil, exp, round } = Math;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const wrap = a => { a %= 2 * PI; return a > PI ? a - 2 * PI : a < -PI ? a + 2 * PI : a; };
const rnd = (a, b) => a + random() * (b - a);

export class Sim {
  constructor({ copies = 1, instant = false } = {}) {
    this.t = 0; this.instant = instant; this.events = []; this.log = []; this.gaps = []; this.over = null; this.seq = 0;
    this.scenario = SCENARIO;
    this.wind = { x: rnd(-1, 1) * 2.2, z: rnd(-.6, .6) };
    if (abs(this.wind.x) < .7) this.wind.x = .7 * Math.sign(this.wind.x || 1);
    this.units = []; this.riders = []; this.couriers = []; this.generals = [];
    let n = 0;
    SCENARIO.sides.forEach((s, side) => {
      for (let k = 0; k < copies; k++) s.units.forEach((d, i) => {
        const { name, short, type, men: count, ranks, steady: base, look } = d, f = side ? -1 : 1;
        // Extra copies form further lines behind, for the scale test.
        const col = copies > 1 ? (k % 3) - 1 : 0, line = floor(k / 3);
        const T = TYPES[type], files = ceil(count / ranks);
        const x = f * (d.at * (copies > 1 ? .72 : 1) + col * 330);                       // at: metres along the line, negative to the unit's own right
        const u = {
          id: this.units.length, index: i, side, name, short, type, look, drill: s.drill, reload: s.reload, ball: s.ball, colours: d.colours, fusils: d.fusils || 0, n0: count, from: n, count, files, ranks, base, T,
          x, z: -f * (SCENARIO.gap / 2 + line * 45 + (type === 'horse' ? 18 : 0)), h: side ? PI : 0,
          dest: null, pace: 'walk', mode: 'hold', range: 60, act: 'idle', target: null, morale: base, fatigue: 0,
          ammo: s.rounds, bay: 0, bayWant: 0, phase: 0, pt: 0, wait: 0, cyc: 0, grp: 0, obsc: 0, aim: null, scan: random(),
          lossRecent: 0, lost: 0, kills: 0, rallied: 0, routT: 0, frac: 1, lag: 0, speed: 0, seq: 0, status: '', tested: null, lastDress: 0, engaged: 0, shaken: 0,
        };
        this.units.push(u); n += count;
      });
    });
    this.N = n;
    const F = () => new Float32Array(n), B = () => new Uint8Array(n);
    Object.assign(this, { x: F(), z: F(), h: F(), v: F(), file: new Uint16Array(n), rank: B(), st: B(), t0: F(), loaded: B(), first: B(), prog: F(), rate: F(),
      clip: B(), ct: F(), foe: new Int32Array(n).fill(-1), seed: F(), quick: F(), bayOn: B(), noArm: B(), wp: B(), fired: B(), kneel: B(), uid: new Uint16Array(n), ox: F(), oz: F(), sqx: F(), sqz: F(), sqh: F(), ring: B(), down: F(), lag: F(), kx: F(), kz: F(), strike: F(), snag: B(), hurt: B(), flinch: F() });
    for (const u of this.units) for (let j = 0; j < u.count; j++) {
      const i = u.from + j;
      this.uid[i] = u.id; this.seed[i] = random(); this.quick[i] = random();        // each man's own, fixed for the battle
      this.wp[i] = random() < u.fusils ? 1 : 0; this.rate[i] = rnd(.88, 1.22); this.file[i] = j % u.files; this.rank[i] = floor(j / u.files);
      this.ox[i] = (random() + random() - 1) * .17; this.oz[i] = (random() + random() - 1) * .24; this.loaded[i] = u.type === 'musket' ? 1 : 0; this.first[i] = 1; this.h[i] = u.h;
      this.ct[i] = random() * 4;
      const p = this.slot(u, i); this.x[i] = p.x; this.z[i] = p.z;
    }
    // Generals, their aides, and the couriers waiting beside them.
    for (let side = 0; side < 2; side++) {
      const f = side ? -1 : 1, g = { side, x: 12 * f, z: -(SCENARIO.gap / 2 + 85) * f, h: side ? PI : 0, dest: null, spare: 6, queue: [] };
      this.generals.push(g);
    }
    // Smoke: a coarse grid the troops look through. The visible puffs follow the same wind.
    this.G = 160; this.cell = 6; this.smoke = new Float32Array(this.G * this.G); this.smoke2 = new Float32Array(this.G * this.G); this.smokeT = 0;
    this.HG = 400; this.head = new Int32Array(this.HG * this.HG); this.next = new Int32Array(n); this.hashT = 0;
    this.ai = [];
  }
  say(text, side, kind = '') { this.log.push({ t: this.t, text, side, kind }); }

  // ---------- geometry ----------
  slot(u, i, o = {}) {
    if (u.sq) { o.x = this.sqx[i]; o.z = this.sqz[i]; return o; }
    const lat = (this.file[i] - (u.files - 1) / 2) * u.T.fileW + this.ox[i], back = this.rank[i] * u.T.rankD + this.oz[i];
    const s = sin(u.h), c = cos(u.h);
    o.x = u.x - c * lat - s * back; o.z = u.z + s * lat - c * back; return o;
  }
  front(u) { return u.sq ? u.sq.half * 2 : u.files * u.T.fileW; }
  deep(u) { return u.sq ? u.sq.half * 2 : u.ranks * u.T.rankD; }
  // nearest point of a unit's block to (px,pz)
  near(px, pz, u) {
    const s = sin(u.h), c = cos(u.h), dx = px - u.x, dz = pz - u.z, W = this.front(u) / 2, D = this.deep(u);
    const lat = clamp(-c * dx + s * dz, -W, W), back = clamp(-(s * dx + c * dz), 0, D);
    const x = u.x - c * lat - s * back, z = u.z + s * lat - c * back;
    return { x, z, d: hypot(px - x, pz - z) };
  }
  gap(a, b) {
    const s = sin(a.h), c = cos(a.h), W = this.front(a) * .4; let best = 1e9;
    for (const k of [-1, 0, 1]) best = min(best, this.near(a.x - c * W * k, a.z + s * W * k, b).d);
    return best;
  }
  up(u) { return u.act !== 'rout' && u.act !== 'gone'; }
  foes(u) { return this.units.filter(e => e.side !== u.side && e.act !== 'gone' && e.count > 0); }

  // Men fall in on the nearest free place: used after losses, about-turns and changes of depth.
  dress(u, files = u.files) {
    const L = [], s = sin(u.h), c = cos(u.h);
    for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] < ST.ROUT) { const dx = this.x[i] - u.x, dz = this.z[i] - u.z; L.push([i, -(s * dx + c * dz), -c * dx + s * dz]); }
    if (!L.length) return;
    u.files = clamp(round(files), max(4, ceil(L.length / 8)), max(4, ceil(L.length / 2))); u.ranks = ceil(L.length / u.files);
    L.sort((a, b) => a[1] - b[1]);
    for (let r = 0; r < u.ranks; r++) {
      const row = L.slice(r * u.files, (r + 1) * u.files).sort((a, b) => a[2] - b[2]), off = floor((u.files - row.length) / 2);
      row.forEach((m, k) => { this.rank[m[0]] = r; this.file[m[0]] = k + off; });
    }
    u.lastDress = this.t; u.lossSince = 0;
  }
  flip(u) { const D = (u.ranks - 1) * u.T.rankD; u.x -= sin(u.h) * D; u.z -= cos(u.h) * D; u.h = wrap(u.h + PI); this.dress(u); }

  // ---------- the square ----------
  // Pikes make the four faces, some musketeers stand among them to fire, and the rest shelter in the middle (Chandler, pp. 122-3).
  // Without pikes the faces are musketeers with bayonets fixed, who then cannot fire. Grenadiers go inside with the colours.
  planSquare(units) {
    const L = units.filter(u => u.type !== 'horse' && this.up(u) && u.count); if (!L.length) return null;
    const small = u => u.type === 'musket' && u.count <= 60 && L.length > 1, sum = f => L.filter(f).reduce((s, u) => s + u.count, 0), P = sum(u => u.type === 'pike'), M = sum(u => u.type === 'musket' && !small(u)), n = P + M;
    const x = L.reduce((s, u) => s + u.cx * u.count, 0) / sum(() => 1), z = L.reduce((s, u) => s + u.cz * u.count, 0) / sum(() => 1), h = L[0].h, step = .9, deep = P ? 2 : 3, faces = P ? P + min(M * .22, P * .7) : M, half = max(5, faces * step / (8 * deep) + deep * .5), slots = [];
    for (let r = 0; r < deep; r++) { const H = half - r * 1.05, k = floor(2 * H / step); for (let f = 0; f < 4; f++) for (let q = 0; q < k; q++) slots.push({ f, r, a: (q + .5) / k * 2 * H - H, H }); }
    const s = sin(h), c = cos(h), at = (lat, fwd, face) => ({ x: x - c * lat + s * fwd, z: z + s * lat + c * fwd, h: wrap(h + face * PI / 2) });
    const outer = slots.map(q => { const v = [[q.a, q.H], [-q.H, -q.a], [-q.a, -q.H], [q.H, q.a]][q.f]; return { ...at(v[0], v[1], q.f), r: q.r }; });
    const guns = P ? outer.filter((q, i) => q.r === 0 && i % 3 === 1).slice(0, round(M * .3)) : outer, pikes = P ? outer.filter(q => !guns.includes(q)) : [];
    const inner = [], room = half - deep * 1.05 - .6, need = sum(u => u.type === 'musket') - guns.length + 20, g = min(1.15, max(.62, 2 * room / Math.sqrt(max(1, need)))); for (let a = -room; a <= room; a += g) for (let b = -room; b <= room; b += g) inner.push({ ...at(a, b, 0), out: max(abs(a), abs(b)) }); inner.sort((a, b) => a.out - b.out);
    return { x, z, h, half, units: L, pikes, guns, inner, P, M, small, aims: [null, null, null, null], used: 0 };
  }
  ready(sq) { let a = 0, n = 0; for (const u of sq.units) { if (!u.count || !this.up(u)) continue; n += u.count; if (u.sq === sq) a += (u.inPlace || 0) * u.count; } return n ? a / n : 0; }   // share of men in their places
  joinSquare(u, sq) {
    const L = []; for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] < ST.ROUT) L.push(i); u.home = { x: u.x, z: u.z, h: u.h, files: u.files };
    const even = (S, n) => S.length <= n ? S : Array.from({ length: n }, (_, k) => S[floor((k + .5) * S.length / n)]), ang = (x, z) => atan2(x - sq.x, z - sq.z);
    const put = (men, S, ring) => { men.sort((a, b) => ang(this.x[a], this.z[a]) - ang(this.x[b], this.z[b])); S = [...S].sort((a, b) => ang(a.x, a.z) - ang(b.x, b.z)); men.forEach((i, k) => { const q = S[k]; this.sqx[i] = q.x + this.ox[i] * .5; this.sqz[i] = q.z + this.oz[i] * .5; this.sqh[i] = q.h; this.ring[i] = ring; }); };
    let rest = L;
    if (u.type === 'pike') { const k = sq.units.filter(q => q.type === 'pike'), S = even(sq.pikes.filter((_, i) => i % k.length === k.indexOf(u)), L.length); put(L.slice(0, S.length), S, 2); rest = L.slice(S.length); }
    else if (!sq.small(u)) { const k = sq.units.filter(q => q.type === 'musket' && !sq.small(q)), S = even(sq.guns.filter((_, i) => floor(i / 2) % k.length === k.indexOf(u)), L.length), near = L.map(i => [min(...S.map(q => hypot(q.x - this.x[i], q.z - this.z[i]))), i]).sort((a, b) => a[0] - b[0]).map(q => q[1]); put(near.slice(0, S.length), S, 1); rest = near.slice(S.length); }
    if (rest.length) { let S = sq.inner.splice(0, rest.length); while (S.length < rest.length) S = S.concat(S.length ? S.slice(0, rest.length - S.length) : [{ x: sq.x, z: sq.z, h: sq.h }]); put(rest, S, 0); }
    u.sq = sq; u.inPlace = 0; u.h = sq.h; u.x = sq.x + sin(sq.h) * sq.half; u.z = sq.z + cos(sq.h) * sq.half; u.act = 'square'; u.phase = 0; u.dest = null; u.bayWant = u.type === 'musket' && !sq.P ? 1 : 0;
  }
  breakSquare(sq, restore = true) {
    for (const u of sq.units) if (u.sq === sq) { u.sq = null; if (!restore || !this.up(u)) continue; const o = u.home; u.x = o.x; u.z = o.z; u.h = o.h; u.act = 'idle'; if (!sq.P) u.bayWant = 0; this.dress(u, o.files); }
  }
  stepSquareFire(u, dt) {                                    // one face at a time, all its muskets together
    const sq = u.sq;
    if ((sq.scan = (sq.scan ?? 0) - dt / sq.units.length) < 0) { sq.scan = .4; for (let f = 0; f < 4; f++) { const h = wrap(sq.h + f * PI / 2); let b = null, bd = 75; for (const e of this.foes(u)) { const x = e.cx - sq.x, z = e.cz - sq.z, d = hypot(x, z) - sq.half; if (d < bd && this.up(e) && abs(wrap(atan2(x, z) - h)) < .8 && !groundBlocks(sq.x, sq.z, e.cx, e.cz)) { bd = d; b = e; } } sq.aims[f] = b; } }
    if (u.bay || u.bayWant || u.ammo <= 0) return; u.sqT ??= [0, 0, 0, 0];
    for (let f = 0; f < 4; f++) { if ((u.sqT[f] -= dt) > 0 || !sq.aims[f]) continue; const L = []; let all = 0; for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] === ST.FORM && this.ring[i] === 1 && this.faceOf(sq, i) === f) { all++; if (this.loaded[i] && hypot(this.x[i] - this.sqx[i], this.z[i] - this.sqz[i]) < 1.5) L.push(i); }
      if (L.length && L.length > all * .6) { for (const i of L) { this.st[i] = ST.PRESENT; this.t0[i] = -1.9 - random() * .35; } this.word(u, 'present'); u.sqT[f] = 4; } }
  }
  faceOf(sq, i) { return (round(wrap(this.sqh[i] - sq.h) / (PI / 2)) + 4) % 4; }

  // ---------- orders ----------
  // Every order goes through here. By courier it takes effect when the rider arrives.
  issue(units, order) {
    units.forEach((u, k) => {
      if (!this.up(u) || !u.count) return;
      const o = { ...order, seq: ++this.seq };
      if (order.each) Object.assign(o, order.each(u, k));
      const g = this.generals[u.side];
      if (this.instant || hypot(g.x - u.x, g.z - u.z) < 28) { this.apply(u, o); return; }
      const w = g.queue.find(q => q.unit === u && q.order.group === o.group);
      if (w) { w.order = o; return; }
      g.queue.push({ unit: u, order: o, t: 2.2 + g.queue.length * .8 });
    });
  }
  pending(u) {
    const q = this.generals[u.side].queue.filter(q => q.unit === u).map(q => ({ order: q.order, eta: q.t + hypot(u.x - this.generals[u.side].x, u.z - this.generals[u.side].z) / F.courier + 3 }));
    for (const c of this.couriers) if (c.unit === u && c.out && !c.dead) q.push({ order: c.order, eta: hypot(u.x - c.x, u.z - c.z) / F.courier + 2, courier: c });
    return q;
  }
  apply(u, o) {
    if (!this.up(u) || (u.seqs ??= {})[o.group] > o.seq) return;
    u.seqs[o.group] = o.seq;
    if (o.kind === 'fire') { u.mode = o.mode; if (o.mode === 'hold') this.word(u, 'carry'); u.called = 0; if (u.type === 'musket') u.bayWant = 0; u.wait = 0; if (u.act === 'charge') { u.act = 'idle'; u.dest = null; } return; }
    if (o.kind === 'range') { u.range = o.range; return; }
    if (o.kind === 'bayonet') { if (u.type !== 'musket' || u.act === 'melee' || u.act === 'charge' || u.sq && u.sq.P) return; u.bayWant = o.fix ? 1 : 0; if (o.fix && !u.bay) this.word(u, 'bayonet'); return; }
    if (u.act === 'melee') { if (o.kind !== 'back') return; u.morale -= 8; }
    if (u.sq) { if (o.kind === 'halt' || o.sq === u.sq) return; this.breakSquare(u.sq); if (o.kind === 'line') return; } else if (o.kind === 'line') return;
    if (o.kind === 'square') { u.target = null; u.tested = null; if (u.type !== 'horse') { this.joinSquare(u, o.sq); if (u.type === 'pike') this.word(u, 'pikesHorse'); } return; }
    u.tested = null; u.target = null; u.dest = null; u.act = 'idle';
    if (o.kind === 'move') {
      if (o.files) this.dress(u, o.files);
      u.dest = { x: clamp(o.x, -FIELD, FIELD), z: clamp(o.z, -FIELD, FIELD), h: o.h }; u.pace = o.pace || 'walk'; u.act = 'move'; this.word(u, 'march');
    } else if (o.kind === 'attack') { u.target = o.target; u.act = 'attack'; u.pace = o.pace || 'walk'; }
    else if (o.kind === 'back') {
      const h = u.h; u.dest = { x: u.x - sin(h) * 90, z: u.z - cos(h) * 90, h }; u.pace = 'quick'; u.act = 'move';
    } else if (o.kind === 'charge') {
      const t = o.target && this.up(o.target) ? o.target : this.pick(u, 260, 1.2);
      if (!t) { u.status = 'No enemy to charge'; return; }
      u.target = t; u.act = 'charge'; u.chT = 0; if (u.type === 'musket') { if (!u.bay) this.word(u, 'bayonet'); u.bayWant = 1; } else if (u.type === 'pike') this.word(u, 'pikes');
      this.events.push({ k: 'drum', x: u.x, z: u.z, horse: u.type === 'horse' });
    }
  }
  pick(u, range, arc) {
    let best = null, bs = 1e9;
    for (const e of this.foes(u)) {
      const p = this.near(u.x, u.z, e); if (p.d > range) continue; if (u.sq) arc = 9;
      const off = p.d < 6 ? 0 : abs(wrap(atan2(p.x - u.x, p.z - u.z) - u.h)); if (off > arc) continue;
      const s = p.d * (1 + off * .5) * (this.up(e) ? 1 : 2.2); if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  // ---------- main step ----------
  step(dt) {
    this.t += dt;
    if ((this.smokeT += dt) > .5) { this.driftSmoke(this.smokeT); this.smokeT = 0; }
    if ((this.hashT += dt) > .25) { this.hash(); this.hashT = 0; }
    this.stepRiders(dt);
    while (this.gaps.length && this.gaps[0].at < this.t) this.closeUp(this.gaps.shift());
    for (const u of this.units) if (u.act !== 'gone') this.stepUnit(u, dt);
    for (const a of this.ai) a.think(this, dt);
    if (!this.over) this.checkEnd();
  }
  checkEnd() {
    // an army gives up the field once under a quarter of its men still stand in formed units
    const alive = [0, 1].map(s => { let up = 0, all = 0; for (const u of this.units) if (u.side === s) { all += u.n0; if (this.up(u) && u.count > u.n0 * .2) up += u.count; } return up > all * .25 ? up : 0; });
    if (alive[0] && alive[1]) { this.endT = 0; return; }
    this.endT = this.endT || this.t;
    if (this.t - this.endT > 6) { this.over = { winner: alive[0] ? 0 : alive[1] ? 1 : -1, t: this.t }; this.events.push({ k: 'over' }); }
  }

  stepUnit(u, dt) {
    let n = 0, cx = 0, cz = 0, fit = 0, line = 0, lag = 0;
    for (let i = u.from, e = u.from + u.n0; i < e; i++) {
      if (this.st[i] >= ST.DEAD) continue;
      n++; cx += this.x[i]; cz += this.z[i];
      if (this.rank[i] < (u.mode === 'roll' && u.drill === 'ranks' ? 9 : F.volleyRanks)) { line++; if (this.loaded[i]) fit++; }
    }
    u.count = n; if (!n) { if (u.act !== 'gone') u.act = 'gone'; return; }
    u.cx = cx / n; u.cz = cz / n; u.frac = line ? fit / line : 0; u.line = line;
    if (u.sq) { let k = 0; for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] < ST.ROUT && hypot(this.x[i] - this.sqx[i], this.z[i] - this.sqz[i]) < 1.6) k++; u.inPlace = k / n; }
    u.lossRecent *= exp(-dt / 7);
    this.stepMorale(u, dt);
    if (u.act === 'rout') { u.x = u.cx; u.z = u.cz; }
    else if (u.act === 'melee') this.stepMelee(u, dt);
    else { this.stepMove(u, dt); this.stepBayonet(u, dt); if (u.type === 'musket') this.stepFire(u, dt); }
    if ((u.lossSince || 0) > max(6, n * .06) && this.t - u.lastDress > 9 && u.act !== 'melee' && u.act !== 'rout' && !u.phase && !u.sq) this.dress(u);
    this.stepMen(u, dt);
  }

  stepMorale(u, dt) {
    const g = this.generals[u.side], near = hypot(g.x - u.x, g.z - u.z) < 75, loss = 1 - u.count / u.n0;
    const cap = u.base - loss * 75 + (near ? 9 : 0) - u.fatigue * 14;
    u.near = near;
    u.morale = clamp(u.morale + clamp(cap - u.morale, -3, near ? 1.1 : .6) * dt, 0, 100);
    const moving = u.speed > u.T.walk * 1.25;
    u.fatigue = clamp(u.fatigue + (u.act === 'melee' ? .008 : moving ? (u.pace === 'run' ? .013 : .0055) : u.speed > .2 ? .0004 : -.0018) * dt, 0, 1);
    if (u.act === 'rout') {
      u.routT += dt;
      if (u.routT > 14 && u.rallied < 1 && u.count > u.n0 * .35) {
        const f = this.foes(u).some(e => this.up(e) && hypot(e.x - u.cx, e.z - u.cz) < 110);
        if (!f && random() < dt * (near ? .22 : .07)) {
          u.act = 'idle'; u.rallied++; u.morale = 46; u.base = max(40, u.base - 14); u.x = u.cx; u.z = u.cz; u.h = u.side ? PI : 0; u.dest = null; u.mode = 'hold'; u.phase = 0;
          for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] === ST.ROUT) { this.st[i] = ST.FORM; this.noArm[i] = 0; }
          this.dress(u, u.count / 4); this.say(`${u.name} has rallied`, u.side, 'good');
        }
      }
    } else if (u.morale < 19) this.rout(u);
  }
  rout(u) {
    if (!this.up(u)) return;
    if (u.sq) { const sq = u.sq, half = this.ready(sq) < .8; for (const q of sq.units) if (q !== u && q.sq === sq) q.morale -= half ? 30 : 14; this.breakSquare(sq, false); for (const q of sq.units) if (q.act === 'square') { q.x = q.cx; q.z = q.cz; q.act = 'idle'; this.dress(q, q.home.files); } }
    u.act = 'rout'; u.routT = 0; u.phase = 0; u.dest = null; u.target = null; u.morale = min(u.morale, 18); u.bayWant = 0;
    for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] < ST.ROUT) { this.st[i] = ST.ROUT; this.v[i] = 0; this.noArm[i] = random() < .55 && u.type !== 'horse' ? 1 : 0; this.t0[i] = random() * 1.2; }
    this.say(`${u.name} breaks and runs`, u.side, 'bad'); this.events.push({ k: 'rout', x: u.x, z: u.z });
    for (const f of this.units) if (f !== u && this.up(f)) {
      const d = hypot(f.x - u.x, f.z - u.z);
      if (f.side === u.side && d < 95) f.morale -= 9; else if (f.side !== u.side && d < 95) f.morale = min(100, f.morale + 7);
    }
  }

  // ---------- movement ----------
  stepMove(u, dt) {
    u.speed = 0;
    if (u.act === 'attack' || u.act === 'charge') {
      if (!u.target || !u.target.count || u.target.act === 'gone' || (u.act === 'attack' && !this.up(u.target))) { u.act = 'idle'; u.dest = null; u.target = null; u.bayWant = u.act === 'charge' ? 1 : u.bayWant; return; }
      const p = this.near(u.x, u.z, u.target), h = p.d < 4 ? u.h : atan2(p.x - u.x, p.z - u.z);
      if (u.act === 'attack') {
        const want = u.type === 'musket' ? u.range * .88 : 70;
        if (p.d > (u.dest ? want : want * 1.25)) u.dest = { x: p.x - sin(h) * want, z: p.z - cos(h) * want, h }; else { u.dest = null; if (abs(wrap(h - u.h)) > .3) u.dest = { x: u.x, z: u.z, h }; }
      } else if (!this.stepCharge(u, p, h, dt)) return;
    }
    const D = u.dest; if (!D) return;
    if (u.phase || (u.bay !== u.bayWant)) return;                        // stand still to fire or to fix bayonets
    const dx = D.x - u.x, dz = D.z - u.z, d = hypot(dx, dz), T = u.T;
    let sp = T[u.pace] * (1 - clamp(slope(u.x, u.z, atan2(dx, dz)) * 1.6, -.08, .5)) * (1 - u.fatigue * .3);
    if (u.lag > (u.act === 'charge' && u.pace === 'run' ? 6 : 2.2)) sp *= .45;                    // men running in do not wait to dress their ranks
    const turnTo = (h, dt) => { const w = min(.9, sp * 1.25 / max(6, this.front(u) * .5)), a = wrap(h - u.h); u.h = wrap(u.h + clamp(a, -w * dt, w * dt)); return abs(a); };
    if (d > .6) {
      const dir = atan2(dx, dz), off = abs(wrap(dir - u.h));
      if (d < 16 && off > .8) { const s = min(d, T.walk * .6 * dt); u.x += dx / d * s; u.z += dz / d * s; u.speed = T.walk * .6; turnTo(D.h, dt); return; }
      if (off > 2.1) { this.flip(u); return; }
      turnTo(dir, dt);
      if (off < .5) { const s = min(d, sp * dt * (1 - off)); u.x += sin(u.h) * s; u.z += cos(u.h) * s; if (d < 6) { u.x += dx * dt * .4; u.z += dz * dt * .4; } }
      u.speed = sp;
      if (u.act !== 'charge') for (const e of this.foes(u)) if (this.up(e) && this.gap(u, e) < 9) { u.dest = null; u.act = 'idle'; break; }
    } else {
      const a = abs(wrap(D.h - u.h));
      if (a > 2.1) this.flip(u); else if (a > .02) { turnTo(D.h, dt); u.speed = T.walk; } else { u.dest = null; if (u.act === 'move') u.act = 'idle'; }
    }
  }
  // Most charges were decided by nerve before anyone crossed bayonets.
  stepCharge(u, p, h, dt) {
    const e = u.target, horse = u.type === 'horse'; u.chT += dt;
    if (u.type === 'musket' && u.bay < 1) return false;
    const gap = this.gap(u, e), near = horse ? F.gallopFrom : F.chargeFrom;
    u.pace = gap < near ? 'run' : 'quick';
    u.dest = { x: p.x + sin(h) * 6, z: p.z + cos(h) * 6, h };
    if (gap < 260) e.shaken = max(e.shaken, 0);
    if (gap < (horse ? 40 : 22) && u.tested !== e && this.up(e)) {
      u.tested = e;
      const sq = e.sq, firm = sq && this.ready(sq) > .8, flank = sq ? 0 : abs(wrap(atan2(u.x - e.x, u.z - e.z) - e.h)), inMelee = e.act === 'melee', charging = e.act === 'charge';
      let nerve = e.morale + (horse && e.type === 'musket' && this.units.some(q => q.side === e.side && q.type === 'pike' && this.up(q) && this.gap(q, e) < 12) ? 9 : 0) + e.frac * (e.type === 'musket' && e.mode !== 'hold' ? 10 : 4) + rnd(-13, 13) - (u.count / max(1, e.count) - 1) * 9 + (height(e.x, e.z) - height(u.x, u.z)) * 1.2 + (charging ? 14 : 0);
      if (sq) nerve += firm ? (horse ? (sq.P ? 32 : 20) : 0) : horse ? -20 : -8;              // a square caught half formed is worse off than a line
      else if (e.type === 'pike') nerve += horse ? 24 : 8;
      if (!sq && e.type === 'musket') nerve += e.bay ? 7 : horse ? -15 : -7;
      if (flank > 1.1 && !inMelee) nerve -= 22;
      if (nerve < 37 && !inMelee) { this.say(`${e.name} will not stand to the charge of ${u.name}`, e.side, 'bad'); this.rout(e); e.shaken = 0; }
      else if (horse && e.type !== 'horse' && flank < 1 && !inMelee && random() < (sq ? (firm ? (sq.P ? .92 : .7) : .08) : e.type === 'pike' ? .82 : e.bay ? .45 : .12)) {
        this.say(`${u.name}: the horses refuse the ${sq ? 'square' : e.type === 'pike' ? 'pikes' : 'bayonets'}`, u.side, 'bad'); u.morale -= 10; u.refuse = true;
      } else if (u.morale + rnd(-10, 10) < 38) { this.say(`${u.name}'s charge falters`, u.side, 'bad'); u.act = 'idle'; u.dest = null; u.morale -= 4; return false; }
    }
    if (u.refuse && gap < 14) {
      u.refuse = false; const a = u.h; u.act = 'move'; u.pace = 'quick'; u.target = null; u.dest = { x: u.x - sin(a) * 110, z: u.z - cos(a) * 110, h: a }; return true;
    }
    if (gap < (horse ? 3 : 2.4)) {
      if (!this.up(e)) { if (u.chT > 40 || !horse) { u.act = 'idle'; u.dest = null; u.target = null; return false; } }
      this.startMelee(u, true); if (this.up(e)) this.startMelee(e, false);
      this.events.push({ k: 'clash', x: u.x, z: u.z }); return false;
    }
    return true;
  }
  startMelee(u, impact) {
    if (u.act === 'melee') return;
    if (u.sq) { const sq = u.sq; this.breakSquare(sq, false); for (const q of sq.units) if (q !== u && q.act === 'square') this.startMelee(q, false); }
    u.act = 'melee'; u.mt = 0; u.phase = 0; u.dest = null; u.quiet = 0; u.impact = impact && u.type === 'horse' ? 1.6 : impact ? .6 : 0;
    for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] < ST.ROUT) { this.st[i] = ST.MELEE; this.foe[i] = -1; this.strike[i] = rnd(.1, 1.2); this.t0[i] = 0; }
  }
  stepMelee(u, dt) {
    u.mt += dt; u.impact = max(0, u.impact - dt); u.speed = 1; u.x = u.cx; u.z = u.cz;
    let fighting = 0; for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] === ST.MELEE && this.foe[i] >= 0 && (this.st[this.foe[i]] !== ST.ROUT || u.type === 'horse' && u.mt < 16)) fighting++;
    u.quiet = fighting < 2 ? u.quiet + dt : 0; u.fighting = fighting;
    // the side with fewer men left on its feet loses heart
    let own = u.count, their = 0; for (const e of this.foes(u)) if (e.act === 'melee' && hypot(e.x - u.x, e.z - u.z) < 45) their += e.count * (e.type === 'horse' ? 1.6 : 1);
    if (!their && u.mt > 18) u.quiet = 9;
    if (their) u.morale -= clamp(their / own - .5, .3, 2.4) * 1.9 * dt;
    if (u.quiet > 2.5) {
      u.act = 'idle'; u.target = null; u.dest = null;
      for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] === ST.MELEE) { this.st[i] = ST.FORM; this.foe[i] = -1; }
      this.dress(u, u.files);
    }
  }
  stepBayonet(u, dt) {
    if (u.type !== 'musket' || u.phase || u.bay === u.bayWant) { u.bt = 0; return; }
    u.bt = (u.bt || 0) + dt;
    if (u.bt > (u.bayWant ? F.fixTime : F.drawTime)) { u.bay = u.bayWant; u.bt = 0; }
  }

  // ---------- fire ----------
  stepFire(u, dt) {
    if (u.sq) { this.stepSquareFire(u, dt); return; }
    if ((u.scan -= dt) < 0) {
      u.scan = .5; u.aim = u.act === 'attack' && u.target && this.near(u.x, u.z, u.target).d < u.range && abs(wrap(atan2(u.target.x - u.x, u.target.z - u.z) - u.h)) < .9 ? u.target : this.pick(u, u.range, .72);
      u.masked = false;
      if (u.aim) {
        const p = this.near(u.x, u.z, u.aim); u.aimD = p.d; u.obsc = this.throughSmoke(u.x, u.z, p.x, p.z);
        if (groundBlocks(u.x, u.z, p.x, p.z)) u.aim = null;
        else for (const f of this.units) if (f !== u && f.side === u.side && f.count && f.act !== 'gone' && f.act !== 'rout') {
          for (const k of [.3, .55, .8]) { const q = this.near(u.x + (p.x - u.x) * k, u.z + (p.z - u.z) * k, f); if (q.d < 3 && hypot(q.x - u.x, q.z - u.z) > 4) u.masked = true; }
        }
        if (u.masked) u.aim = null;
      }
    }
    if (u.bay || u.bayWant || u.ammo <= 0) return;
    if (u.phase === 1) { u.pt -= dt; if (u.pt <= 0) { this.word(u, 'fire'); this.discharge(u, i => this.st[i] === ST.PRESENT, .45); u.phase = 2; u.pt = 1.3; } return; }
    if (u.phase === 2) { u.pt -= dt; if (u.pt <= 0) u.phase = 0; return; }
    if (!u.aim || u.act === 'move' && u.dest || u.act === 'charge') { u.wait = 0; return; }
    // frightened men fire without waiting for the word
    if (u.mode === 'hold') {
      if (u.morale < 42 && u.aimD < 70 && u.frac > .3 && random() < dt * .08) { this.say(`${u.name} opens fire without orders`, u.side, 'bad'); this.present(u, () => true, 1); }
      return;
    }
    if (u.dest && u.act === 'attack' && u.aimD > u.range * .93) return;
    if (u.mode === 'volley') {
      if (u.frac > .5) u.wait += dt; if (u.frac > .8 && !u.called) { u.called = this.t; this.word(u, 'ready'); }   // 'make ready' belongs just before the volley
      if (u.called && this.t - u.called > 1.8 && (u.frac > .93 || (u.frac > .75 && u.wait > 12))) { u.called = 0; this.present(u, () => true, 2.3); u.wait = 0; }
    } else if (u.morale < 45) {                                           // drill breaks down into a running fire
      for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] === ST.FORM && this.loaded[i] && this.rank[i] < 3 && random() < dt * .3) { this.st[i] = ST.PRESENT; this.t0[i] = -rnd(1, 2.2); }
    } else if ((u.cyc -= dt) < 0) {
      // French: the rear rank fires first over the kneeling ranks ahead, then the next, up to the front.
      // Dutch and German: platoons spread along the line fire in turn, three ranks at once.
      const byRank = u.drill === 'ranks', G = byRank ? u.ranks : 6, order = [0, 3, 1, 4, 2, 5], g = byRank ? G - 1 - u.grp % G : order[u.grp % 6];
      let any = 0;
      for (let i = u.from; i < u.from + u.n0; i++) {
        const mine = byRank ? this.rank[i] === g : floor(this.file[i] * 6 / u.files) === g && this.rank[i] < F.volleyRanks;
        if (mine && this.st[i] === ST.FORM && this.loaded[i]) { any++; this.st[i] = ST.PRESENT; this.t0[i] = -2 - random() * .4; }
      }
      if (any && (u.grp % G === 0)) this.word(u, 'fire');
      if (byRank && any) { u.duck = g; u.duckT = 3.2; }
      u.grp++; u.cyc = any ? this.reloadOf(u) * 1.12 / G : .8;
    }
    if (u.duckT > 0) u.duckT -= dt;
  }
  reloadOf(u) { return u.reload[0] * (1 - u.fusils) + u.reload[1] * u.fusils; }
  // 0 calm to 1 desperate: the enemy closing, losses, cartridges running out, nerve going. The voices choose their takes by it.
  stress(u) {
    let d = 400; for (const e of this.units) if (e.side !== u.side && this.up(e) && e.count) d = min(d, hypot(e.x - u.x, e.z - u.z));
    const all = this.sideRounds ??= SCENARIO.sides.map(s => s.rounds), low = u.type === 'musket' ? 1 - u.ammo / all[u.side] : 0;
    return clamp(.35 * (1 - d / 200) + 1.1 * u.lost / u.n0 + .3 * low * low + .4 * (1 - u.morale / 70), 0, 1);
  }
  word(u, cmd) { this.events.push({ k: 'word', cmd, unit: u, x: u.x, z: u.z }); }
  present(u, f, t) { this.word(u, 'present'); u.phase = 1; u.pt = t; for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] === ST.FORM && this.loaded[i] && this.rank[i] < F.volleyRanks && f(i)) { this.st[i] = ST.PRESENT; this.t0[i] = 0; } }
  discharge(u, f, spread) { for (let i = u.from; i < u.from + u.n0; i++) if (f(i)) this.t0[i] = -random() * spread; for (let i = u.from; i < u.from + u.n0; i++) if (f(i) && this.t0[i] === 0) this.t0[i] = -.001; }
  shoot(u, i) {
    const first = this.first[i], flint = this.wp[i], gun = SCENARIO.sides[u.side].guns[flint];
    this.st[i] = ST.FIRED; this.t0[i] = 0; this.kneel[i] = !u.sq && this.rank[i] === 0 && u.ranks > 2 && !(u.mode === 'roll' && u.drill === 'ranks') ? 1 : 0;
    if (random() < (flint ? F.misfireFlint : F.misfireMatch) * (first ? .7 : 1) * (this.snag[i] ? .6 : 1)) { this.prog[i] = 0; this.loaded[i] = 0; this.snag[i]++;   // the charge stays in the barrel
      this.lag[i] = 9; const pan = random() < F.panFlash; if (pan) this.addSmoke(this.x[i], this.z[i], gun.pan); this.events.push({ k: 'misfire', pan, gun, x: this.x[i], z: this.z[i], h: this.h[i], i, low: this.kneel[i] }); return; }
    this.loaded[i] = 0; this.prog[i] = 0; this.snag[i] = 0; this.first[i] = 0; this.fired[i]++; u.ammo -= 1 / max(1, u.count);
    const lag = this.lag[i] = F.lockDelay * (flint ? .7 : 1.2) * (.5 + random()); this.events.push({ k: 'shot', x: this.x[i], z: this.z[i], h: this.h[i], i, low: this.kneel[i], gun, lag });
    this.addSmoke(this.x[i], this.z[i], gun.pan); this.addSmoke(this.x[i] + sin(this.h[i]) * 2.5, this.z[i] + cos(this.h[i]) * 2.5, gun.muzzle);
    const e = u.sq ? u.sq.aims[this.faceOf(u.sq, i)] : u.aim; if (!e || !e.count) return;
    const d = max(8, hypot(this.x[i] - e.cx, this.z[i] - e.cz) - 3);
    const p = F.accuracy * u.ball * exp(-d / F.accuracyFall) * (first ? 1.2 : 1) * (.5 + u.morale / 150) * (1 - .65 * u.obsc) * (e.type === 'horse' ? 1.35 : 1) * (this.up(e) ? 1 : .6);
    const roll = random(); if (roll > p * 1.25) return; const graze = roll > p;      // a light wound or a ball through the coat: he stays, and is not counted among the losses
   
    const best = this.struck(i, e);
    if (best >= 0 && graze) { if (e.type !== 'horse' && this.st[best] === ST.FORM) this.flinch[best] = 1.4; }
    else if (best >= 0) { const off = abs(wrap(atan2(this.x[i] - e.x, this.z[i] - e.z) - e.h)); this.kill(best, u, off > 1.2 ? 1.6 : 1, 'shot'); }
  }
  // Whom does the ball meet? It flies in a straight line at about chest height, so it strikes the first man in its way: mostly the
  // front rank. Men behind are hit through the gaps between the files, over a kneeling man, or when the fire comes in at a slant.
  struck(i, e) {
    const s = sin(this.h[i]), c = cos(this.h[i]), X = this.x[i], Z = this.z[i], wide = e.type === 'horse' ? .42 : .24; let aim = -1, as = 1e9;
    for (let j = e.from; j < e.from + e.n0; j++) { if (this.st[j] >= ST.DEAD) continue; const a = abs(-c * (this.x[j] - X) + s * (this.z[j] - Z)) + this.rank[j]; if (a < as) { as = a; aim = j; } }
    if (aim < 0) return -1;
    for (let k = 0; k < 6; k++) {
      const off = (random() + random() + random() - 1.5) * 8, dx = this.x[aim] + c * off - X, dz = this.z[aim] - s * off - Z, D = hypot(dx, dz) || 1, ux = dx / D, uz = dz / D; let hit = -1, near = 1e9;
      for (let j = e.from; j < e.from + e.n0; j++) { if (this.st[j] >= ST.DEAD || this.down[j] > 0) continue; const px = this.x[j] - X, pz = this.z[j] - Z, b = px * ux + pz * uz; if (b < near && b > 0 && abs(pz * ux - px * uz) < wide && !(this.kneel[j] && random() < .4)) { near = b; hit = j; } }
      if (hit >= 0) return hit;
    }
    return aim;
  }
  // Where the ball went decides how he falls. Shares follow how much of a standing man each part presents.
  // hurt: 0 dead, 1 down and wounded, 2 limping to the rear, 3 walking back holding an arm.
  wound(j, e) {
    if (e.type === 'horse') { this.part = 'horse'; this.hurt[j] = 0; this.clip[j] = C.hDie; return; }
    const run = this.v[j] > 1.2, a = random(), b = random(), part = a < F.hitHead ? 'head' : a < F.hitHead + F.hitBody ? 'body' : a < F.hitHead + F.hitBody + F.hitArm ? 'arm' : 'leg'; let hurt = 0, clip = C.dieDrop;
    if (part === 'head') clip = b < .7 ? C.dieDrop : C.dieBack;
    else if (part === 'body') { hurt = b < .5 ? 0 : 1; clip = hurt ? C.dieBack : [C.dieBack, C.dieFront, C.dieSide, C.dieKnees][floor(random() * 4)]; }
    else if (part === 'arm') { hurt = 3; clip = C.stagger; }
    else { hurt = b < .65 ? 1 : 2; clip = hurt === 1 ? C.dieBack : C.stagger; }
    if (run && clip !== C.stagger) { hurt = 0; clip = C.dieFront; }                    // a man hit at a run pitches forward
    this.part = part; this.hurt[j] = hurt; this.clip[j] = clip; if (!hurt) e.dead = (e.dead || 0) + 1; if (hurt > 1) this.noArm[j] = 1;
  }
  closeUp({ e, rank, file, j, sq }) {
    if (e.sq) { if (e.sq === sq && this.ring[j]) for (let i = e.from; i < e.from + e.n0; i++) if (this.st[i] < ST.ROUT && !this.ring[i]) { this.sqx[i] = this.sqx[j]; this.sqz[i] = this.sqz[j]; this.sqh[i] = this.sqh[j]; this.ring[i] = this.ring[j]; break; } return; }
    if (sq) return;
    if (!this.up(e) || e.act === 'melee') return; let me = rank;
    for (let i = e.from; i < e.from + e.n0; i++) if (this.file[i] === file && this.rank[i] === rank && this.st[i] < ST.ROUT) return;      // the line has been dressed since
    for (let r = rank + 1; r < e.ranks; r++) for (let i = e.from; i < e.from + e.n0; i++) if (this.file[i] === file && this.rank[i] === r && this.st[i] < ST.ROUT) { this.rank[i] = me; this.ox[i] += this.seed[i] < .5 ? -.28 : .28; me = r; break; }   // beside the fallen man, not on him
  }
  stepHurt(i, dt) {
    const h = this.hurt[i];
    if (h === 1) { this.play(i, this.t0[i] < 1.95 ? C.dieBack : C.lieHurt, dt, this.t0[i] < 1.95 ? 1.1 : max(0, 1.1 - this.t0[i] / (60 + this.seed[i] * 90))); return; }   // he stirs less and less
    if (this.t0[i] < 1.5) { this.play(i, C.stagger, dt); return; }
    const u = this.units[this.uid[i]], back = u.side ? 0 : PI, sp = (h === 2 ? .55 : .95) * (.85 + .3 * this.quick[i]);
    this.face(i, wrap(back + (this.seed[i] - .5) * .7), 2, dt); this.x[i] += sin(this.h[i]) * sp * dt; this.z[i] += cos(this.h[i]) * sp * dt; this.play(i, h === 2 ? C.limp : C.armHurt, dt, h === 2 ? .8 : .95);
    if (abs(this.z[i]) > FIELD - 20) this.st[i] = ST.GONE;
  }
  kill(j, by, shock = 1, how = 'steel') {
    const e = this.units[this.uid[j]];
    if (this.st[j] >= ST.DEAD) return;
    this.st[j] = ST.DEAD; this.t0[j] = 0; this.wound(j, e); if (e.type !== 'horse' && this.clip[j] !== C.dieFront) this.v[j] = 0; this.down[j] = 0; this.ct[j] = 0; this.kneel[j] = 0;
    e.lost++; e.lossRecent++; e.lossSince = (e.lossSince || 0) + 1; if (by) by.kills++;
    e.morale -= (100 / e.n0) * (1.15 + min(1.5, e.lossRecent / e.n0 * 10)) * shock * (e.act === 'melee' ? .8 : 1);
    // the gap stays open for some seconds before the man behind sees it and steps up
    this.gaps.push({ e, j, sq: e.sq, rank: this.rank[j], file: this.file[j], at: this.t + rnd(2.5, 6) });
    // one for every man hit. part: head, body, arm or leg; hurt: 0 dead, 1 down, 2 limping, 3 holding an arm; how: shot, steel or horse. Who cries out is for the sound to decide.
    this.events.push({ k: 'cry', i: j, unit: e, x: this.x[j], z: this.z[j], part: this.part, hurt: this.hurt[j], how });
  }

  // ---------- smoke the troops look through ----------
  addSmoke(x, z, a) { const G = this.G, i = floor(x / this.cell + G / 2), j = floor(z / this.cell + G / 2); if (i > 0 && j > 0 && i < G && j < G) this.smoke[j * G + i] += a / (this.cell * this.cell * 3.5); }   // light blocked per metre, in a layer 3.5 m deep
  driftSmoke(dt) {
    const G = this.G, a = this.smoke, b = this.smoke2, sx = this.wind.x * dt / this.cell, sz = this.wind.z * dt / this.cell, k = exp(-dt / F.thinning), D = .6 * dt / (this.cell * this.cell);
    const ix = floor(-sx), iz = floor(-sz), fx = -sx - ix, fz = -sz - iz;
    for (let j = 3; j < G - 4; j++) for (let i = 3; i < G - 4; i++) {
      const p = (j + iz) * G + i + ix;
      const v = (a[p] * (1 - fx) + a[p + 1] * fx) * (1 - fz) + (a[p + G] * (1 - fx) + a[p + G + 1] * fx) * fz;
      b[j * G + i] = v > .002 || a[p] > .002 ? (v + D * (a[p + 1] + a[p - 1] + a[p + G] + a[p - G] - 4 * a[p])) * k : 0;
    }
    this.smoke = b; this.smoke2 = a;
  }
  smokeAt(x, z) { const G = this.G, i = floor(x / this.cell + G / 2), j = floor(z / this.cell + G / 2); return i < 0 || j < 0 || i >= G || j >= G ? 0 : this.smoke[j * G + i]; }
  throughSmoke(ax, az, bx, bz) { const d = hypot(bx - ax, bz - az), n = max(1, ceil(d / 5)); let s = 0; for (let k = 0; k <= n; k++) s += this.smokeAt(ax + (bx - ax) * k / n, az + (bz - az) * k / n); return 1 - exp(-s * d / (n + 1)); }

  // ---------- who is near whom ----------
  hash() {
    this.head.fill(-1); const G = this.HG;
    for (const u of this.units) { if (u.act !== 'melee' && u.act !== 'rout') continue;
      for (let i = u.from; i < u.from + u.n0; i++) if (this.st[i] < ST.DEAD) { const a = clamp(floor(this.x[i] / 3 + G / 2), 1, G - 2), b = clamp(floor(this.z[i] / 3 + G / 2), 1, G - 2), k = b * G + a; this.next[i] = this.head[k]; this.head[k] = i; } }
  }
  around(i, r, f) {
    const G = this.HG, a = clamp(floor(this.x[i] / 3 + G / 2), 1, G - 2), b = clamp(floor(this.z[i] / 3 + G / 2), 1, G - 2);
    for (let q = max(1, b - r); q <= min(G - 2, b + r); q++) for (let p = max(1, a - r); p <= min(G - 2, a + r); p++) for (let j = this.head[q * G + p]; j >= 0; j = this.next[j]) if (j !== i && this.st[j] < ST.DEAD) f(j);
  }

  // ---------- each man ----------
  play(i, clip, dt, speed = 1) { speed *= .88 + .24 * this.quick[i]; const list = this.units[this.uid[i]].type === 'horse' ? HORSE : FOOT; if (this.clip[i] !== clip) { this.clip[i] = clip; this.ct[i] = list[clip].loop ? this.seed[i] * list[clip].dur : 0; } else { let t = this.ct[i] + dt * speed; const L = list[clip]; if (t >= L.dur) t = L.loop ? t % L.dur : L.dur; this.ct[i] = t; } }
  walkTo(i, tx, tz, sp, dt) {
    const dx = tx - this.x[i], dz = tz - this.z[i], d = hypot(dx, dz), want = min(sp, d / max(dt, .12));
    this.v[i] += clamp(want - this.v[i], -9 * dt, (this.units[this.uid[i]].type === 'horse' ? 4 : 5) * dt); if (d < .03) { this.v[i] = 0; return d; }
    const s = min(d, this.v[i] * dt); this.x[i] += dx / d * s; this.z[i] += dz / d * s; return d;
  }
  face(i, h, rate, dt) { this.h[i] = wrap(this.h[i] + clamp(wrap(h - this.h[i]), -rate * dt, rate * dt)); }
  stepMen(u, dt) {
    const horse = u.type === 'horse', pike = u.type === 'pike', T = u.T, o = {}, charging = u.act === 'charge' && (u.pace === 'run');
    const topV = horse ? F.gallop * 1.1 : u.T.run * 1.15, cap = u.sq ? 2.1 : u.act === 'charge' ? topV : max(u.speed * 1.55, horse ? 3.2 : 1.7); let lag = 0, m = 0;
    let threat = false; if (pike) { const e = this.pick(u, 45, 1.3); threat = e && this.up(e) && (e.act === 'charge' || e.type === 'horse' || this.gap(u, e) < 22) ? e : false; if (threat && !u.levelled) this.word(u, threat.type === 'horse' ? 'pikesHorse' : 'pikes'); u.levelled = !!threat; }
    if (u.sq && pike) { threat = false; for (const e of this.foes(u)) if (e.type === 'horse' && this.up(e) && hypot(e.cx - u.sq.x, e.cz - u.sq.z) < u.sq.half + 60 && (!threat || hypot(e.cx - u.sq.x, e.cz - u.sq.z) < hypot(threat.cx - u.sq.x, threat.cz - u.sq.z))) threat = e; u.levelled = !!threat; }
    for (let i = u.from, e = u.from + u.n0; i < e; i++) {
      const st = this.st[i], H = u.sq ? this.sqh[i] : u.h;
      if (st === ST.GONE) continue;
      if (st === ST.DEAD) { this.t0[i] += dt; if (this.v[i] > .02 && !this.hurt[i]) { this.v[i] *= exp(-dt * (horse ? 2.2 : 3.5)); this.x[i] += sin(this.h[i]) * this.v[i] * dt; this.z[i] += cos(this.h[i]) * this.v[i] * dt; } if (this.hurt[i]) this.stepHurt(i, dt); else this.play(i, this.clip[i], dt); continue; }
      if (this.down[i] > 0) { this.stepDown(i, dt); continue; }
      if (st === ST.ROUT) { this.stepRout(u, i, dt, horse); continue; }
      if (st === ST.MELEE) { this.stepFighter(u, i, dt, horse, pike); continue; }
      this.slot(u, i, o); m++;
      if (st === ST.PRESENT) {
        const neg = this.t0[i] < 0; this.t0[i] += dt; const k = !u.sq && this.rank[i] === 0 && u.ranks > 2;
        this.v[i] = 0; if (u.sq) { const q = u.sq.aims[this.faceOf(u.sq, i)]; this.face(i, q ? wrap(H + clamp(wrap(atan2(q.cx - this.x[i], q.cz - this.z[i]) - H), -.5, .5)) : H, 3, dt); } else this.face(i, u.aim ? atan2(u.aim.cx - this.x[i], u.aim.cz - this.z[i]) * .25 + wrap(u.h - 0) * .75 : u.h, 3, dt);
        if (u.aim && !u.sq) this.h[i] = wrap(u.h + clamp(wrap(atan2(u.aim.cx - u.x, u.aim.cz - u.z) - u.h), -.45, .45));
        const lag = this.quick[i] * .5 + (this.seed[i] > .93 ? .3 : 0), up = this.clip[i] === C.present || this.clip[i] === C.kneelPresent || this.clip[i] === C.stoopPresent;
        if (!up && this.t0[i] < (neg ? lag - 2 : lag)) { this.play(i, C.ready, dt); continue; }                                              // no two men raise the piece at the same instant
        const byRank = u.mode === 'roll' && u.drill === 'ranks' && !u.phase; this.play(i, byRank ? C.present : k ? C.kneelPresent : !u.sq && this.rank[i] === 1 ? C.stoopPresent : C.present, dt, .75 + this.seed[i] * .5);
        if (neg && this.t0[i] >= 0) this.shoot(u, i); continue;
      }
      if (st === ST.FIRED) { this.t0[i] += dt; this.play(i, this.kneel[i] ? C.kneelFire : C.fire, this.t0[i] < this.lag[i] ? 0 : dt);   /* the kick comes with the shot, not with the pan */ if (this.t0[i] > .9 + this.seed[i] * 1.5) { this.st[i] = ST.FORM; this.kneel[i] = 0; } continue; }
      const d = this.walkTo(i, o.x, o.z, cap, dt); lag += d;
      const v = this.v[i], moving = v > .3;
      let dir = H; if (moving && d > (u.sq ? .6 : 1.6)) { const td = atan2(o.x - this.x[i], o.z - this.z[i]); if (d > 3 || u.speed > .1 || u.sq) dir = td; }
      this.face(i, dir, horse ? 2.6 : 4.5, dt);
      if (horse) { const rearing = u.refuse && u.act === 'charge'; if (rearing && this.seed[i] < .3 && this.clip[i] !== C.hRear) this.play(i, C.hRear, dt); else if (v > 6) this.play(i, charging ? C.hCharge : C.hGallop, dt, v / F.gallop); else if (v > 2.6) this.play(i, charging ? C.hCharge : C.hTrot, dt, v / 4); else if (moving) this.play(i, C.hWalk, dt, v / 1.8); else this.play(i, C.hStand, dt); continue; }
      if (pike) {
        if (u.sq && threat && !moving) this.play(i, abs(wrap(atan2(threat.cx - u.sq.x, threat.cz - u.sq.z) - H)) < 1.2 ? (this.seed[i] < .5 ? C.pikeBrace : C.pikeLevel) : C.pikeStand, dt);
        else if (threat && !moving) this.play(i, threat.type === 'horse' && this.rank[i] < 2 ? C.pikeBrace : this.rank[i] < 3 ? C.pikeLevel : C.pikeStand, dt);
        else if (charging && moving) this.play(i, C.pikeRun, dt, v / 2.6); else if (moving) this.play(i, C.pikeWalk, dt, v / 1.35); else this.play(i, C.pikeStand, dt); continue;
      }
      if (u.duckT > 0 && this.rank[i] < u.duck && !moving) { this.play(i, C.kneel, dt); continue; }
      if (this.flinch[i] > 0) { this.flinch[i] -= dt; this.play(i, C.stagger, dt); continue; }
      if (moving) { this.play(i, charging ? C.chargeRun : v > 2.3 ? C.run : C.walk, dt, charging || v > 2.3 ? v / 3 : v / 1.35); continue; }
      if (u.bay !== u.bayWant) { this.play(i, C.fixBayonet, dt, (u.bayWant ? 1 : F.fixTime / F.drawTime) * (.8 + this.seed[i] * .5)); if (this.ct[i] > 2.6) this.bayOn[i] = u.bayWant; continue; }
      if (this.bayOn[i] !== u.bay) this.bayOn[i] = u.bay;
      if (!this.loaded[i]) {
        const n = this.snag[i], f = this.wp[i], clear = n && n < 3, cl = clear ? (f ? C.clearFlint : C.clearMatch) : f ? C.reloadFlint : C.reloadMatch, L = FOOT[cl];
        this.prog[i] += dt * this.rate[i] / (clear ? (f ? F.clearFlint : F.clearMatch) : n ? F.drawCharge : u.reload[f]) / (1 + this.fired[i] * F.fouling) * (1 - u.fatigue * .25) * (u.morale < 40 ? .8 : 1);
        this.clip[i] = cl; const g = min(1, this.prog[i]); this.ct[i] = (g + .13 * g * (1 - g) * sin(6.283 * (g * 2 + this.seed[i]))) * L.dur;   // a man lingers over some steps and hurries others
        if (this.prog[i] >= 1) { this.loaded[i] = 1; if (n >= 3) this.snag[i] = 0; }
      } else if (u.bay) this.play(i, C.guard, dt); else this.play(i, u.aim && u.mode !== 'hold' || u.frac < 1 && this.first[i] === 0 ? C.ready : C.stand, dt);
    }
    u.lag = m ? lag / m : 0;
  }
  // Struck by a horse at speed: thrown aside, lies stunned, then gets up again. A musket ball never does this; it weighs an ounce.
  knock(j, dirx, dirz, v) {
    const s = random() < .5 ? -1 : 1, k = v * (.35 + random() * .35); this.kx[j] = dirx * k + dirz * s * k * .5; this.kz[j] = dirz * k - dirx * s * k * .5; this.down[j] = rnd(3, 6); this.v[j] = 0; this.ct[j] = 0;
    this.clip[j] = cos(wrap(this.h[j] - atan2(dirx, dirz))) > 0 ? C.dieFront : C.dieBack; this.events.push({ k: 'cry', i: j, unit: this.units[this.uid[j]], x: this.x[j], z: this.z[j], part: 'body', hurt: 3, how: 'horse' });
  }
  stepDown(i, dt) {
    const c = this.clip[i], L = FOOT[c], q = exp(-dt * 3); this.kx[i] *= q; this.kz[i] *= q; this.x[i] += this.kx[i] * dt; this.z[i] += this.kz[i] * dt; this.down[i] -= dt;
    this.ct[i] = this.down[i] > 1.9 ? min(L.dur, this.ct[i] + dt * 1.6) : max(0, min(L.dur, this.down[i] / 1.9 * L.dur));
  }
  stepRout(u, i, dt, horse) {
    if (this.t0[i] > 0) { this.t0[i] -= dt; return; }
    const f = u.side ? 1 : -1, dir = atan2(sin(this.seed[i] * 40 + this.t * .13) * .55 - this.x[i] * .0006, f); this.face(i, dir, 5, dt);
    const sp = (horse ? 6.6 : 2.9) * (.85 + this.seed[i] * .4); this.v[i] = sp;
    this.x[i] += sin(this.h[i]) * sp * dt; this.z[i] += cos(this.h[i]) * sp * dt;
    this.play(i, horse ? C.hGallop : C.flee, dt, horse ? sp / F.gallop : sp / 3.1);
    if (abs(this.z[i]) > FIELD - 20 || abs(this.x[i]) > FIELD + 40) this.st[i] = ST.GONE;
  }
  stepFighter(u, i, dt, horse, pike) {
    this.strike[i] -= dt; let j = this.foe[i];
    if (j < 0 || this.st[j] >= ST.DEAD || (this.t0[i] -= dt) < 0) {
      this.t0[i] = rnd(.5, .9); let b = -1, bd = 1e9; const r = 4;
      this.around(i, r, k => { if (this.units[this.uid[k]].side === u.side || this.st[k] === ST.ROUT && (horse ? u.mt > 16 : hypot(this.x[k] - this.x[i], this.z[k] - this.z[i]) > 3)) return; const d = hypot(this.x[k] - this.x[i], this.z[k] - this.z[i]) * (this.st[k] === ST.ROUT ? 1.6 : 1); if (d < bd) { bd = d; b = k; } });
      j = this.foe[i] = b;
    }
    if (u.impact > 0 && horse) {                                          // horses carry on through
      this.v[i] = max(4.5, this.v[i]); this.x[i] += sin(this.h[i]) * this.v[i] * dt; this.z[i] += cos(this.h[i]) * this.v[i] * dt; this.play(i, C.hCharge, dt);
      if (j >= 0 && this.units[this.uid[j]].type !== 'horse' && !(this.down[j] > 0) && hypot(this.x[j] - this.x[i], this.z[j] - this.z[i]) < 1.3 && random() < dt * 7) { this.knock(j, sin(this.h[i]), cos(this.h[i]), this.v[i]); if (random() < F.trample) this.kill(j, u, 1, 'horse'); this.foe[i] = -1; return; }
      if (j >= 0 && hypot(this.x[j] - this.x[i], this.z[j] - this.z[i]) < 1.5 && random() < dt * F.swordWound * 1.6) { const e = this.units[this.uid[j]]; if (e.type === 'pike' && random() < .6) this.kill(i, e); else this.kill(j, u); }
      return;
    }
    let mx = 0, mz = 0; const rad = horse ? 1.35 : .72;
    this.around(i, 1, k => { const hk = this.units[this.uid[k]].type === 'horse', R = hk ? max(rad, 1.25) : rad, dx = this.x[i] - this.x[k], dz = this.z[i] - this.z[k], d = hypot(dx, dz) + .001; if (d < R) { mx += dx / d * (R - d); mz += dz / d * (R - d); } });
    this.x[i] += clamp(mx * 4, -1.5, 1.5) * dt; this.z[i] += clamp(mz * 4, -1.5, 1.5) * dt;
    if (j < 0) { this.v[i] *= .9; this.play(i, horse ? C.hStand : pike ? C.pikeLevel : u.bay ? C.guard : C.ready, dt); return; }
    const e = this.units[this.uid[j]], dx = this.x[j] - this.x[i], dz = this.z[j] - this.z[i], d = hypot(dx, dz), reach = pike ? 3.3 : horse ? 1.9 : e.type === 'horse' ? 2 : 1.6;
    this.face(i, atan2(dx, dz), horse ? 2.8 : 5, dt);
    const busy = horse ? C.hSlash : pike ? C.pikeThrust : u.bay ? C.thrust : C.club;
    if (this.clip[i] === busy && this.ct[i] < (horse ? HORSE : FOOT)[busy].dur) { this.play(i, busy, dt); return; }
    if (d > reach) {
      const sp = (horse ? 3.6 : 1.9) * (this.rank[i] > 2 ? .7 : 1); this.v[i] = sp; this.x[i] += dx / d * sp * dt; this.z[i] += dz / d * sp * dt;
      this.play(i, horse ? C.hTrot : pike ? C.pikeRun : u.bay ? C.chargeRun : C.run, dt, horse ? .8 : .65); return;
    }
    this.v[i] = 0;
    if (this.strike[i] <= 0) {
      this.strike[i] = rnd(1.5, 2.9) * (1 + u.fatigue * .4); this.clip[i] = busy; this.ct[i] = 0;
      let p = horse ? (e.type === 'horse' ? .15 : .25) : pike ? (e.type === 'horse' ? .27 : d > 1.7 ? .19 : .09) : u.bay ? (e.type === 'horse' ? .15 : .17) : .075;
      if (this.st[j] === ST.ROUT) p *= 1.2; else if (cos(wrap(this.h[j] - this.h[i])) > .2) p *= 1.6;
      if (random() < p * (horse ? F.swordWound : F.pointWound) * (.6 + u.morale / 190)) this.kill(j, u); else if (random() < .25) this.events.push({ k: 'steel', x: this.x[i], z: this.z[i] });
    } else this.play(i, horse ? C.hMelee : pike ? C.pikeLevel : u.bay ? C.guard : C.ready, dt);
  }

  // ---------- general, aides, couriers ----------
  stepRiders(dt) {
    for (const g of this.generals) {
      g.v = 0;
      if (g.dest) { const dx = g.dest.x - g.x, dz = g.dest.z - g.z, d = hypot(dx, dz); if (d < 1) g.dest = null; else { const s = min(d, 6 * dt); g.v = 6; g.x += dx / d * s; g.z += dz / d * s; g.h = wrap(g.h + clamp(wrap(atan2(dx, dz) - g.h), -3 * dt, 3 * dt)); } }
      else { const w = g.side ? PI : 0; g.h = wrap(g.h + clamp(wrap(w - g.h), -dt, dt)); }
      for (const q of g.queue) q.t -= dt;
      while (g.queue.length && g.queue[0].t <= 0 && g.spare > 0) {
        const q = g.queue.shift(); g.spare--; if (!this.up(q.unit)) { g.spare++; continue; }
        this.couriers.push({ side: g.side, x: g.x - cos(g.h) * 3, z: g.z + sin(g.h) * 3, h: g.h, unit: q.unit, order: q.order, out: true, seed: random(), wait: 0, v: 0, ct: random() });
        this.events.push({ k: 'courier', x: g.x, z: g.z });
      }
    }
    for (const c of this.couriers) {
      c.ct += dt; if (c.dead) { c.dt += dt; continue; }
      const g = this.generals[c.side], t = c.out ? c.unit : g, back = c.out ? this.deep(c.unit) + 3 : 3;
      const tx = t.x - sin(t.h) * back, tz = t.z - cos(t.h) * back, dx = tx - c.x, dz = tz - c.z, d = hypot(dx, dz);
      if (d > 2.5) {
        c.v = min(F.courier, c.v + 4 * dt, 2 + d); c.h = wrap(c.h + clamp(wrap(atan2(dx, dz) - c.h), -2.6 * dt, 2.6 * dt));
        c.x += dx / d * c.v * dt; c.z += dz / d * c.v * dt;
        // a stray ball can always find a rider close to the firing line
        if ((c.chk = (c.chk || 0) + dt) > 1) { c.chk = 0; for (const e of this.units) if (e.side !== c.side && e.type === 'musket' && e.phase === 2 && hypot(e.x - c.x, e.z - c.z) < 100 && random() < .035) { c.dead = true; c.dt = 0; if (c.out) this.say(`Courier killed on the way to ${c.unit.name}. The order is lost`, c.side, 'bad'); g.spare++; break; } }
      } else if (c.out) {
        c.v = 0; if ((c.wait += dt) > 1.6) { c.out = false; if (this.up(c.unit)) { this.apply(c.unit, c.order); if (c.unit.side === this.player) { this.say(`${c.unit.name}: order received, ${c.order.label || 'move'}`, c.side); this.events.push({ k: 'ack', unit: c.unit }); } } }
      } else { c.done = true; g.spare++; }
    }
    if (this.couriers.some(c => c.done)) this.couriers = this.couriers.filter(c => !c.done);
  }
}
