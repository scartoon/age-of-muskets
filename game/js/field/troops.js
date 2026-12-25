// Turns whole units into men, for the closer view of the command map. The map's battle knows a battalion or squadron as one
// piece with a place, a front, a number of men and a state; this gives each of its men a place in the ranks and something to do.
// It decides nothing: no man here can win or lose anything, and units far from the camera cost next to nothing.
import { C, CLIPS } from '../content/clips.js';
import { F } from '../content/facts.js';
import { GUNS } from '../content/weapons.js';
import { Dismounts } from '../afoot/afoot.js';
import { Grenadiers } from '../grenadiers/grenadiers.js';
import { dragoons, dress, filesOf, formOf, ranked } from '../afoot/rules.js';
import * as alive from '../alive/alive.js';
import { Care } from '../alive/care.js';
import { Loose, LOOSE } from '../alive/loose.js';
import { Rear } from '../alive/rear.js';
import { Strays } from '../alive/strays.js';
import { atan2, cos, floor, hypot, max, min, sin, sqrt, wrap } from '../core/maths.js';
import { Apart, BODY, ground, touch } from './apart.js';
import { FACING, facing } from './facing.js';
import { gaps, tuck } from './gaps.js';
import { keepOut, OPEN, part } from './obstacles.js';
import { closed, divisions, extent, half, square, stand } from './shape.js';
import { arms, handle, tell, slant } from './volleys.js';
import * as pikes from './pikes.js';
import { answer, bend, braced, choose, face } from './brace.js';
import { firer, flashPan, MUZZLE } from '../draw/shot.js';
import { fusil, Harness, Kit } from '../draw/kit.js';
import { HORSE_PLACES, stain } from '../draw/stains.js';
import { hurts, lie } from '../minds/lying.js';
import { Minds } from '../minds/minds.js';
import { byBall, goesDown, moves } from '../minds/struck.js';
import { People } from '../regiment/people.js';
import { STEEL, Steel } from '../steel/steel.js';

const { random } = Math; // looks only
const SPOT = {},
  WAY = {};
const CAP = 16; // flag of Men.put()
const BODIES = 12000; // most dead and wounded kept on the field; the oldest go first
const WHERE = ['head', 'chest', 'chest', 'belly', 'leg']; // for those whose hit nobody saw
const FOOT_FALLS = [C.dieBack, C.dieFront, C.dieSide, C.dieKnees, C.dieDrop];
const GAITS = [
  [0.3, C.hStand, 1],
  [2, C.hWalk, 1],
  [4.6, C.hTrot, 3.8],
  [7, C.hGallop, 6.8],
  [1e9, C.hCharge, 7.5],
]; // up to this speed, movement, the speed it is drawn for (metres a second)

/** What brought him down, as far as the battle tells: 'ball', 'case', 'stone', 'bone', 'steel' or 'shot'. */
const cause = (hit, u) =>
  hit ? (hit.case ? 'case' : hit.bone ? 'bone' : hit.stone ? 'stone' : 'ball') : u.state === 'melee' ? 'steel' : 'shot';

/** The movement of a horse at this speed, and how fast to play it. */
export function gait(v) {
  const [, clip, drawn] = GAITS.find(g => v < g[0]);
  return [clip, clip === C.hStand ? 1 : v / drawn];
}

export const SETTINGS = {
  reach: 460, // metres from the camera within which units are drawn as men
  // the order of battle, as in army-command/js/army.js: metres between files and ranks
  foot: { ranks: 5, file: 0.95, rank: 1.3, long: 0.6 }, // long: from a man's back to his chest, a horse's tail to its nose
  horse: { ranks: 3, file: 1.25, rank: 3.6, long: 2.6 },
  gun: { ranks: 1, rank: 9, long: 18 },
  dead: null, // metres within which the fallen are drawn, if further
  misfire: 0.3, // share of pulls that only flash in the pan, as in battle.js
  bayonets: u => !!u.b?.steel && !u.rests,
  flags: null, // Flags, if units should carry their colours
  colours: u => (u.type === 'horse' || dragoons(u) ? (u.side ? 'horseA' : 'horseF') : u.side ? 'dutch' : 'navarre'), // which of FLAGS a unit carries
  people: true, // officers, sergeants, ensigns, drummers: js/regiment/
  blood: null, // Blood (js/film/blood.js): what a hit looks like
  solid: null, // Obstacles: houses and trees, which men go round
  onShot: null, // (x, y, z, unit) for each musket fired, for sound
  grenades: null, // () => B.grenades.thrown
  onBurst: null, // (x, y, z, t) for each grenade that bursts, for sound
  earth: null, // (x, z, t): earth flies there
};

export class Troops {
  /**
   * men: Men, smoke: Smoke, height(x, z): the ground. set: anything in SETTINGS.
   * full: its front in line; where w is less it stands in divisions behind one another (shape.js).
   * A unit needs: id, x, z, h, w, men, men0, type 'foot' or 'horse', side, look, state, speed, seed (0 to 1).
   */
  constructor(men, smoke, height, set = {}) {
    Object.assign(this, { men, smoke, height, set: { ...SETTINGS, ...set } });
    this.kit = new Kit(men);
    this.arms = new Harness(men);
    this.apart = new Apart(); // nobody inside anybody
    this.people = this.set.people ? new People(this) : null;
    this.minds = new Minds(this); // what each of them notices and feels
    this.steel = new Steel(this); // how they fight hand to hand
    this.loose = new Loose(this.minds); // horses without riders
    this.rear = new Rear(this); // where the surgeons work
    this.care = new Care(this.minds); // who comes to the fallen
    this.strays = new Strays(this); // who leaves the ranks unhurt
    this.afoot = new Dismounts(this); // dragoons who fight on foot, and their horses
    this.grenadiers = new Grenadiers(this);
    this.things = []; // guns, limbers and carts that stand about: as in Obstacles, with side and slim for whoever wants to get at them
    this.about = []; // single riders and carts near the eye: { x, z }
    this.near = new Map(); // units drawn as men at the moment
    this.strength = new Map(); // men each unit had when last looked at
    this.bodies = { n: 0, at: 0, list: [] };
  }

  /** Is this unit being drawn as men? If not, the map draws its block. */
  has(u) {
    return this.near.has(u);
  }

  /** Before the picture. t, dt: seconds of battle, dt 0 when paused. seen(u): may the player see it? Call men.start() first. */
  frame(units, t, dt, eye, seen = () => true) {
    this.move(units, t, dt, eye, seen);
    this.settle(dt);
    this.show(eye, dt);
  }

  /** The first part of frame(): everybody takes his step. Others who are on the field may then add themselves to 'apart'. */
  move(units, t, dt, eye, seen = () => true) {
    this.t = t;
    this.units = units;
    this.apart.begin();
    this.fresh = false; // has a unit just come into view?
    this.minds.begin(units, eye);
    this.afoot.watch(units, eye, seen);
    this.grenadiers.watch(this.set.grenades?.());
    for (const u of units) {
      if (u.type === 'gun') continue;
      const lost = max(0, floor(this.strength.get(u) ?? u.men + (u.strays || 0)) - floor(u.men + (u.strays || 0))); // men who leave the ranks do not fall
      this.strength.set(u, u.men + (u.strays || 0));
      const on =
        u.state !== 'gone' &&
        u.men > 0 &&
        seen(u) &&
        hypot(u.x - eye.x, u.z - eye.z, this.height(u.x, u.z) - eye.y) - u.w / 2 < this.set.reach;
      let s = this.near.get(u);
      if (!on) {
        if (s) this.leave(s);
        if (u.state !== 'gone') for (let k = 0; k < lost; k++) this.fallUnseen(u);
        continue;
      }
      if (s && s.foot !== (u.type === 'foot')) s = void this.leave(s); // dragoons who have got off their horses, or mounted again
      if (s) {
        const now = lost - this.grenadiers.keeps(s, lost);
        if (!(now && this.steel.owe(s, now))) for (let k = 0; k < now; k++) this.fall(s);
        if (s.doomed > 0) this.grenadiers.late(s);
      } else this.near.set(u, (s = this.muster(u)));
      this.glide(s, dt);
      this.loosen(s, dt);
      s.box = s.foot ? closed(u, t) : 0;
      this.braces(s, t);
      const div = divisions(u, s.div);
      if (div !== s.div) Object.assign(s, { div, breaks: div > s.div });
      const boxed = s.box > 0 && !u.box?.back;
      if (s.pike && boxed !== s.boxed) {
        s.boxed = boxed;
        pikes.arrange(s);
      }
      if (s.foot) pikes.watch(s, units, dt);
      if (s.foot) answer(s, t);
      this.look(s);
      s.camp = this.afoot.leads(u);
      this.strays.count(s, dt);
      if (s.camp) continue; // they get down or up
      this.minds.watch(s, units);
      this.steel.watch(s, dt);
      this.minds.think(s, dt);
      if (u.jumped?.length) this.jump(s);
      this.walk(s, units, dt);
      this.people?.walk(s, units, dt);
    }
    this.things = []; // the guns and carts put themselves down again
    this.minds.notice();
    this.minds.hurt.move(dt);
    this.afoot.move(dt);
    this.loose.move(dt);
    this.strays.move(dt);
    this.care.move(dt);
    this.crowd(units, eye);
  }

  /** The second part: whoever stands in another's way gives way. */
  settle(dt) {
    const { apart } = this;
    this.pressed = apart.solve(this.fresh ? 14 : 7);
    for (const s of this.near.values()) {
      const { grid, near } = s,
        back = s.first >= 0;
      let k = s.first;
      for (const i of grid) {
        if (i < 0) continue;
        if (back) {
          const x = apart.x[k],
            z = apart.z[k++];
          if (near.solid.length && (x !== s.px[i] || z !== s.pz[i])) {
            const p = [x, z];
            keepOut(near, p, s.room * 0.7); // if they are shut in so closely that somebody was left in a wall
            s.px[i] = p[0];
            s.pz[i] = p[1];
          } else {
            s.px[i] = x;
            s.pz[i] = z;
          }
        }
        if (dt > 0) s.v[i] += (min(9, hypot(s.px[i] - s.ox[i], s.pz[i] - s.oz[i]) / dt) - s.v[i]) * min(1, dt * 6);
      }
      if (!s.camp) this.people?.settle(s, back ? k : -1, dt);
    }
    this.minds.hurt.settle(apart);
    this.afoot.settle(apart);
    this.loose.settle(apart);
    this.strays.settle(apart);
    this.care.settle(apart);
  }

  /** The third: each goes on with what he is doing, and is drawn. */
  show(eye, dt) {
    for (const s of this.near.values()) {
      if (s.camp) continue;
      this.act(s, dt);
      this.people?.show(s, dt);
    }
    this.men.bear();
    this.minds.hurt.show(dt);
    this.afoot.show(dt, eye);
    this.loose.show(dt, gait);
    this.strays.show(dt, gait);
    this.care.show(dt);
    this.rear.show(this.units, this.t, eye);
    this.grenadiers.show(dt);
    this.drawBodies(eye, dt);
  }

  /** Tells 'apart' of the men who might meet somebody. A unit that keeps its ranks on open ground, with nobody near, is left alone. */
  crowd(units, eye) {
    const { apart, set } = this,
      R = set.reach + 60,
      all = [];
    for (const u of units)
      if (u.state !== 'gone' && u.men > 0 && hypot(u.x - eye.x, u.z - eye.z) - u.w / 2 < R)
        all.push(ground(u, formOf(u, set)));
    all.push(...this.afoot.grounds());
    const down = [];
    for (const b of this.bodies.list) if (!b.taken && (b.x - eye.x) ** 2 + (b.z - eye.z) ** 2 < R * R) down.push(b);
    for (const s of this.near.values()) {
      const { u, foot, grid } = s,
        own = all.find(g => g.u === u),
        loose = u.state === 'broken' ? 20 : 0,
        by = [...this.about, ...this.minds.hurt.list, ...this.loose.shown, ...this.care.list, ...this.strays.list].some(
          b => own && hypot(b.x - u.x, b.z - u.z) < own.a + own.b + loose + 6,
        ),
        litter = down.some(b => own && hypot(b.x - u.x, b.z - u.z) < own.a + own.b + 3);
      s.first = -1;
      if (s.camp) continue;
      if (!(
        !foot ||
        by ||
        litter ||
        loose ||
        s.mess > 0.05 ||
        s.mind.uneasy > 0.25 ||
        s.late > 0.7 ||
        s.near.solid.length ||
        !own ||
        all.some(g => g !== own && touch(own, g, 3 + (g.u.state === 'broken' ? 20 : 0)))
      ))
        continue;
      s.first = apart.n;
      const heavy = foot ? 1 : u.state === 'charging' ? 0.12 : 0.3,
        fights = u.state === 'melee' ? 4 : 0;
      for (const i of grid) {
        if (i < 0) continue;
        const pair = !!s.steel.pair[i], // two who fight know themselves how near they come
          gives = heavy * (pair ? 0.15 : s.off[i] < 0.35 ? 0.4 : 1),
          busy = (s.off[i] > 0.6 ? 1 : 0) | (pair ? 0 : fights);
        const at = foot
          ? apart.man(s.px[i], s.pz[i], gives, busy, u.side)
          : apart.horse(s.px[i], s.pz[i], sin(s.ph[i]), cos(s.ph[i]), gives, busy, u.side);
        apart.near(at, s.near.solid);
      }
      this.people?.crowd(s, heavy, fights);
    }
    this.minds.hurt.crowd(apart);
    this.afoot.crowd(apart);
    this.loose.crowd(apart);
    this.strays.crowd(apart);
    this.care.crowd(apart);
    if (!apart.n) return;
    for (const b of down) {
      const i = apart.body(b.x, b.z, 0, 2),
        l = b.figure === 'horse' ? 0.7 : 0.4,
        r = b.figure === 'horse' ? BODY.horse : BODY.low;
      for (let k = -1; k < 2; k++) apart.circle(i, sin(b.h) * l * k, cos(b.h) * l * k, r);
    }
  }

  /** Forget everything: a new battle. */
  clear() {
    for (const s of this.near.values()) this.leave(s);
    this.strength.clear();
    this.loose.list = [];
    this.afoot.clear();
    this.rear.clear();
    this.care.clear();
    this.strays.clear();
    this.grenadiers.clear();
    this.bodies = { n: 0, at: 0, list: [] };
  }

  // ---------- the unit ----------
  muster(u) {
    const foot = u.type === 'foot',
      form = formOf(u, this.set),
      hand = this.afoot.hand(u), // dragoons who come from their horses, or to them, stay the same men
      n = hand?.n ?? ranked(u),
      files = filesOf(u, form),
      s = {
        u,
        foot,
        form,
        files,
        div: divisions(u),
        x: u.x,
        z: u.z,
        h: u.h,
        from: [u.x, u.z, u.h],
        to: [u.x, u.z, u.h],
        gone: 1,
        mess: u.state === 'broken' ? 1 : 0, // see loosen()
        took: 1,
        since: 0,
        guns: foot ? arms(n, u.state === 'firing') : null,
        grid: new Int32Array(files * form.ranks).fill(-1), // who stands in each place, by ranks from the front
        px: new Float32Array(n),
        pz: new Float32Array(n),
        ox: new Float32Array(n), // where he stood before this step
        oz: new Float32Array(n),
        off: new Float32Array(n), // how far he is from his place
        tuck: new Uint8Array(n), // has he left the line to go round something?
        rank: new Uint8Array(n), // counted from the front of the whole
        first: -1,
        ph: new Float32Array(n),
        v: new Float32Array(n),
        seed: Float32Array.from({ length: n }, (_, i) => (((i + 1) * 0.618034 + u.seed * 7.13) % 1) * 0.998 + 0.001),
        clip: new Uint8Array(n),
        ct: new Float32Array(n),
        pc: new Uint8Array(n),
        pt: new Float32Array(n),
        bl: new Float32Array(n),
        turn: new Float32Array(n), // which way he should face, from the front of his unit
        fired: new Uint8Array(n),
        bay: new Uint8Array(n).fill(this.set.bayonets(u) && u.state !== 'firing' ? 1 : 0), // bayonet in the barrel
      };
    for (let i = 0; i < n; i++) s.grid[i] = i;
    if (foot && dragoons(u)) s.flint = true;
    this.grenadiers.muster(s, n);
    for (let i = 0; i < n; i++) if (hand?.men[i]) s.seed[i] = hand.men[i].seed;
    this.braces(s, this.t);
    this.look(s);
    this.minds.muster(s);
    this.steel.muster(s);
    this.fresh = true;
    if (pikes.has(u)) {
      pikes.arm(s, n);
      s.box = closed(u, this.t);
      s.boxed = s.box > 0 && !u.box?.back;
      if (s.boxed) pikes.arrange(s);
    }
    for (let q = 0; q < s.grid.length; q++) {
      const i = s.grid[q];
      if (i < 0) continue;
      const p = this.place(s, q);
      keepOut(s.near, p, s.room);
      const [x, z] = p;
      s.px[i] = x;
      s.pz[i] = z;
      s.ph[i] = u.h + (s.box || s.brace ? SPOT.turn : 0);
      s.ct[i] = random() * 4;
      s.mind.fx[i] = x - s.x;
      s.mind.fz[i] = z - s.z;
    }
    if (hand) {
      for (const [i, m] of hand.men.entries()) if (hand.placed(m)) [s.px[i], s.pz[i], s.ph[i]] = [m.x, m.z, m.h];
    }
    this.people?.muster(s);
    if (hand) this.afoot.join(s, hand);
    return s;
  }

  /** What stands in the way of the unit where it is now. */
  look(s) {
    const { solid } = this.set,
      { u, form, files } = s,
      [wide, deep] = s.box
        ? [files, half(files, form)]
        : extent(files, s.div, form).map((q, k, a) => q + (s.brace && s.div === 1 ? (k ? a[0] / 2 : 8) : 0)),
      loose = u.state === 'broken' ? 24 : 0;
    s.room = s.foot ? 0.4 : 0.9; // metres from a man's or a horse's middle to its side, and a little more
    s.line = s.div === 1 && !s.box && !s.brace && !loose; // files break off and come up again; everybody else just makes way
    s.near = solid
      ? solid.near(s.x, s.z, s.h, wide + loose, deep + 2 + loose, s.room, s.late ?? 0, {
          early: s.line ? 45 : 0,
          things: this.things
            .filter(o => (o.x - s.x) ** 2 + (o.z - s.z) ** 2 < 40000)
            .map(o => (o.slim && o.side !== u.side ? o.slim : o)),
          spread: s.foot ? 1.3 : 2.6, // horses are nearly knee to knee already
        })
      : OPEN;
    s.deep = deep;
    s.gaps = s.line && s.near.blocks.length ? gaps(u, s.near.blocks, wide, deep, form, this.t) : [];
    if (s.gaps.length) s.near.blocks = s.near.blocks.filter(e => !s.gaps.some(g => g.ids.includes(e.id)));
  }

  /** Has it horse at its side or back, and what does it do about it? */
  braces(s, t) {
    const b = braced(s.u, t),
      posts = b && s.div === 1 && (b.kind === 'ends' || b.kind === 'both');
    if (!posts) s.ends = null;
    else if (!s.ends) s.ends = choose(s);
    s.brace = b;
  }

  leave(s) {
    for (; s.steel.owes > 0; s.steel.owes--) this.fallUnseen(s.u);
    for (; s.doomed > 0; s.doomed--) this.fallUnseen(s.u);
    this.near.delete(s.u);
    this.people?.leave(s);
  }

  /** The map's battle moves in steps; between two of them the unit glides. */
  glide(s, dt) {
    const { u } = s;
    s.since += dt;
    if (u.x !== s.to[0] || u.z !== s.to[1] || u.h !== s.to[2]) {
      s.from = [s.x, s.z, s.h];
      s.to = [u.x, u.z, u.h];
      s.took = min(1.5, max(0.02, s.since));
      s.since = 0;
      s.gone = 0;
    }
    s.gone = min(1, s.gone + dt / s.took);
    s.x = s.from[0] + (s.to[0] - s.from[0]) * s.gone;
    s.z = s.from[1] + (s.to[1] - s.from[1]) * s.gone;
    s.h = s.from[2] + wrap(s.to[2] - s.from[2]) * s.gone;
  }

  /** How far the ranks have come apart, 0 to 1, where 1 is a broken crowd. It grows and goes in some seconds, so that nobody jumps to a new place. OURS. */
  loosen(s, dt) {
    const { u, foot } = s,
      to = u.state === 'broken' ? 1 : u.state === 'melee' ? (foot ? 0.06 : 0.28) : u.fall ? (foot ? 0.24 : 0.3) : 0;
    s.mess += (to - s.mess) * min(1, dt / (to > s.mess ? 4 : 12));
  }

  /** SPOT: metres to the right of the unit's middle and behind it, the row counted from the front or the outside, and which way he faces. */
  spot(s, q) {
    const { form, files } = s;
    if (s.box) return square(q, files, form, s.box, SPOT);
    stand(q, files, s.div, form, SPOT);
    SPOT.turn = 0;
    if (!s.brace) return SPOT;
    return s.div > 1 ? face(SPOT, q, files, form, s.div, s.brace) : bend(SPOT, q, files, form, s.brace, s.ends?.get(q));
  }

  /** Where the man of place q in the grid belongs. on: metres forward of his place. */
  place(s, q, seed = s.seed[s.grid[q]] ?? 0.5, on = 0) {
    const own = (seed * 917) % 1,
      loose = s.u.state === 'broken' ? 1 : s.mess,
      { right, back } = this.spot(s, q),
      file = right + (seed - 0.5) * (0.22 + 13.8 * loose),
      b = back + (own - 0.5) * (0.24 + 33.8 * loose) - on,
      i = s.grid[q],
      level = s.pike?.[i] && !s.u.fall ? pikes.between(s, i) : 0,
      { right: r, ahead } = this.aside(s, level ? right + (file - right) * 0.4 + level : file, -b),
      k = cos(s.h),
      n = sin(s.h);
    return [s.x - k * r + n * ahead, s.z + n * r + k * ahead];
  }

  /** Files fall out before a house and come up again behind it; for a tree they only part. Returns WAY: right, ahead, tuck. */
  aside(s, right, ahead) {
    tuck(s.gaps, right, ahead, s.deep, s.form, WAY);
    if (!WAY.tuck && s.near.solid.length) WAY.right = part(s.near, WAY.right, WAY.ahead);
    return WAY;
  }

  /** A ball rolls up to them, and some get out of its way (js/shots.js): one step to the side, and back when it has gone by. */
  jump(s) {
    for (const q of s.u.jumped) {
      if (q.seen || q.t < this.t) continue;
      q.seen = true;
      const at = this.manAt(s, q);
      if (at < 0) continue;
      const i = s.grid[at],
        side = (s.px[i] - q.x) * cos(q.h) - (s.pz[i] - q.z) * sin(q.h) > 0 ? 1 : -1,
        far = s.foot ? 0.5 : 0.8;
      (s.jumps ??= new Map()).set(i, { x: cos(q.h) * side * far, z: -sin(q.h) * side * far, until: q.t + 0.35 });
      this.minds.happen('roll', q.x, q.z);
    }
  }

  /** Has he a flintlock? */
  flint(s, i) {
    return s.flint || !!s.gren?.[i] || fusil(s.seed[i], s.u.side);
  }

  // ---------- losses ----------
  /** One man of a unit in view falls, most often in front; those behind him in his file step up. at: his place in the grid, if he was struck hand to hand, or by the grenade that burst at 'blast'. */
  fall(s, at = -1, blast = null) {
    const { grid, files, form } = s,
      hit = this.struck(s.u),
      own = hit ? this.manAt(s, hit) : at;
    for (let tries = 0; tries < 20; tries++) {
      const r = min(form.ranks - 1, floor(-Math.log(1 - random()) * 0.9)),
        q = own >= 0 && !tries ? own : r * files + floor(random() * files),
        i = grid[q];
      if (i < 0) continue;
      const ball = byBall(hit),
        foot = s.foot || this.afoot.down(s, i),
        fate = foot ? (ball && hit.v < 22 ? 1 : this.minds.hurt.fate(s.u, ball)) : 0; // a ball that only rolls breaks feet and legs
      const row = dress(s.u),
        how = blast ? 'case' : at < 0 ? cause(hit, s.u) : 'steel',
        { threat } = s.mind,
        // a musket ball comes from the front, more or less: from those he fights
        way =
          hit?.h ??
          (blast
            ? atan2(s.px[i] - blast.x, s.pz[i] - blast.z)
            : threat
              ? atan2(s.px[i] - threat.x, s.pz[i] - threat.z)
              : s.h + Math.PI) +
            (random() - 0.5) * 0.6;
      let gone = null;
      if (!(fate > 1 && this.minds.hurt.walk(s, i, fate, row))) {
        const b = this.body(s.u, s.px[i], s.pz[i], s.ph[i], s.seed[i], 0, foot);
        if (s.pike?.[i]) b.figure = 'pike';
        if (s.gren?.[i]) b.gren = true;
        gone = b;
        if (foot) b.where = this.minds.hurt.where;
        const lives = !!fate && b.figure === 'musket';
        if (lives) {
          b.clip = C.dieBack;
          hurts(b, b.where, ball, this.t);
        }
        Object.assign(b, { was: s.clip[i], wasT: s.ct[i], bears: this.bears(s, i) });
        goesDown(b, hit, { h: s.ph[i], v: s.v[i], lives, solid: this.set.solid });
        b.by = how;
        if (ball && foot) this.torn(b, hit);
        if (!foot && !ball && random() < (at < 0 ? LOOSE.share : STEEL.loose)) this.unhorse(b, s.mind.threat);
        this.steel.falls(s, i, b);
      } else this.steel.falls(s, i);
      const up = hit?.up ?? { head: 1.6, chest: 1.3, belly: 1.05, leg: 0.7, arm: 1.25 }[this.minds.hurt.where] ?? 1.2;
      this.set.blood?.hit(gone ?? { row }, {
        x: s.px[i],
        z: s.pz[i],
        h: way,
        how,
        up: foot ? up : up + 0.2,
        v: hit?.v,
      });
      if (ball) this.spatter(s, s.px[i], s.pz[i], way);
      this.minds.lost(s, s.px[i], s.pz[i], ball);
      this.people?.hit(s, ball ? hit : null);
      for (let p = q; p < grid.length; p += files) {
        grid[p] = grid[p + files] ?? -1;
        if (grid[p] >= 0) this.minds.steps(s, grid[p]);
      }
      if (s.foot && grid[q % files] < 0) this.closeUp(s, q % files);
      return;
    }
  }

  /** A cannonball takes the limb it strikes, or goes through the body. His hat is gone, and his musket broken: js/film/blood.js throws them. */
  torn(b, hit) {
    b.where = b.where === 'leg' ? 'legGone' : b.where === 'arm' ? 'armGone' : 'torn';
    if (hit.v < 40 && b.where !== 'torn') b.where = b.where === 'legGone' ? 'leg' : 'arm'; // a slow one only breaks it
    if (b.hurt) b.hurt.off = b.where.endsWith('Gone');
    if (this.set.blood) b.bears |= 2;
  }

  /** Those beside him and behind him get some of it. */
  spatter(s, x, z, h) {
    s.gore ??= new Float32Array(s.seed.length);
    for (const i of s.grid) {
      if (i < 0) continue;
      const dx = s.px[i] - x,
        dz = s.pz[i] - z,
        d = hypot(dx, dz);
      if (d > 0.1 && d < 2.6 && dx * sin(h) + dz * cos(h) > d * 0.2) s.gore[i] = max(s.gore[i], 0.35 + 0.65 * random());
    }
  }

  /** A whole file is down, as when a ball goes through it: the last man of the deepest file near by fills the gap. 'Each shot made a street, closed at once' (Relation, 1690, pp. 172-174). */
  closeUp(s, file) {
    const { grid, files } = s;
    let from = -1,
      best = 0;
    for (let k = max(0, file - 6); k < min(files, file + 7); k++) {
      let last = -1,
        n = 0;
      for (let p = k; p < grid.length; p += files) if (grid[p] >= 0) [last, n] = [p, n + 1];
      if (n > 1 && n * 10 - Math.abs(k - file) > best) [best, from] = [n * 10 - Math.abs(k - file), last];
    }
    if (from < 0) return;
    grid[file] = grid[from];
    grid[from] = -1;
    this.minds.steps(s, grid[file]);
  }

  /** What he carries, as flags of Men.put(). Some throw their arms away when they run. */
  bears(s, i) {
    if (!s.foot) return 0;
    const pike = s.pike?.[i],
      lost = s.u.state === 'broken' && this.minds.drops(s, i, pike ? pikes.PIKES.lost : 0.4) ? 2 : 0;
    if (s.gren?.[i]) return s.bay[i] + lost + 4 + (s.u.side ? CAP : 0);
    return pike ? lost : s.bay[i] + lost + (s.u.side ? 0 : 4);
  }

  /** The next man of this unit whom a cannonball has hit (js/shots.js) and who has not been seen to fall: { t, x, z, h, v, case, stone }. */
  struck(u) {
    if (!Array.isArray(u.struck)) return null; // a battle without shots.js keeps one place there, not a list of hits
    const hit = u.struck.find(q => !q.seen && q.t > this.t - 3);
    if (hit) hit.seen = true;
    return hit ?? null;
  }

  /** The place in the grid of the man nearest to where the ball went. */
  manAt(s, { x, z }, d = 5) {
    let best = -1;
    for (let q = 0; q < s.grid.length; q++) {
      const i = s.grid[q];
      if (i < 0) continue;
      const e = hypot(s.px[i] - x, s.pz[i] - z);
      if (e < d) [d, best] = [e, q];
    }
    return best;
  }

  /** Only the rider was struck: he lies there, and his horse runs off without him. */
  unhorse(b, from, unseen = false) {
    this.loose.add(b.u, b.x, b.z, b.h, b.seed, b.row, from, unseen);
    Object.assign(b, {
      figure: 'person',
      clip: C.fromSaddle,
      was: C.fromSaddle,
      wasT: 0,
      slide: null,
      bears: 2,
      t: unseen ? 9 : 0,
    });
  }

  fallUnseen(u) {
    const hit = this.struck(u),
      foot = u.type !== 'horse',
      fate = foot ? this.minds.hurt.fate(u, hit) : 0,
      { where } = this.minds.hurt;
    if (fate > 1) return; // he has walked to the rear
    const lies = b => {
      if (foot) b.where = where;
      if (fate) {
        b.clip = C.dieBack;
        hurts(b, where, !!hit, this.t);
      }
      return b;
    };
    if (hit) return void lies(this.body(u, hit.x, hit.z, u.h, random(), 9));
    const l = (random() - 0.5) * u.w,
      b = (random() - 0.5) * 6;
    const o = lies(
      this.body(u, u.x - cos(u.h) * l - sin(u.h) * b, u.z + sin(u.h) * l - cos(u.h) * b, u.h, random(), 9),
    );
    if (u.type === 'horse' && random() < LOOSE.share) this.unhorse(o, null, true);
  }

  body(u, x, z, h, seed, t, foot = u.type !== 'horse') {
    const horse = !foot,
      near = this.set.solid?.near(x, z, h, 1, 1, horse ? 1.3 : 0.9);
    if (near?.solid.length) {
      const p = [x, z]; // nobody lies in a wall
      keepOut(near, p, horse ? 1.3 : 0.9);
      [x, z] = p;
    }
    return (this.bodies.list[this.bodies.at++ % BODIES] = {
      u,
      figure: horse ? 'horse' : 'musket',
      x,
      z,
      h: h + (random() - 0.5) * 0.8,
      clip: horse ? C.hDie : FOOT_FALLS[floor(random() * FOOT_FALLS.length)],
      t,
      row: dress(u),
      seed,
      born: this.t - (t > 1 ? 60 : 0),
      side: u.side,
      bears: 0, // flags of Men.put(): 2, no weapon lies with him
    });
  }

  drawBodies(eye, dt) {
    const R = (this.set.dead ?? this.set.reach) ** 2;
    for (const b of this.bodies.list) {
      if (b.taken || (b.x - eye.x) ** 2 + (b.z - eye.z) ** 2 > R) continue;
      b.t += dt;
      const { h, bl } = moves(b, dt),
        horse = b.figure === 'horse';
      b.where ??= horse ? HORSE_PLACES[floor(random() * HORSE_PLACES.length)] : WHERE[floor(random() * WHERE.length)];
      const down = b.t >= CLIPS[horse ? 'horse' : 'foot'][b.clip].dur && !b.slide;
      if (down && !b.bled) {
        b.bled = true;
        this.set.blood?.lies(b);
      }
      const now =
        down && b.hurt
          ? lie(b, dt, this) // he lies wounded
          : bl > 0
            ? [b.clip, b.t, b.was, b.wasT, bl]
            : [b.clip, b.t, b.clip, b.t, 0];
      const q = this.men.put(
        b.figure,
        b.x,
        b.z,
        h,
        ...now,
        b.bears,
        b.row,
        b.seed,
        0.5 + stain(b.where, this.t - b.born),
        b.side,
      );
      if (b.figure === 'musket' && !(b.bears & 2))
        this.kit.lock(q, b.gren || dragoons(b.u) || fusil(b.seed, b.side), b.x, b.z, h, ...now, b.row, b.seed);
      if (b.figure === 'pike') this.arms.worn(q, b.x, b.z, h, ...now, b.row, b.seed);
      if (b.thing) this.people.drop(b);
    }
  }

  // ---------- the men ----------
  walk(s, units, dt) {
    const { u, foot, grid } = s,
      broken = u.state === 'broken',
      melee = u.state === 'melee',
      on = melee ? this.contact(u, units) : 0,
      // men keep up with the unit, and hurry a little when out of place
      top = max(u.speed * 1.35, foot ? (melee ? 3 : 1.6) : melee ? 5 : 2.6),
      pull = min(1, dt / 0.45),
      brace = s.div === 1 && s.brace;
    s.late = 0;
    for (let q = 0; q < grid.length; q++) {
      const i = grid[q];
      if (i < 0) continue;
      const wx = s.px[i] - s.ox[i], // the way he went since the last picture
        wz = s.pz[i] - s.oz[i];
      s.ox[i] = s.px[i];
      s.oz[i] = s.pz[i];
      if (this.steel.leads(s, i, q, dt)) continue;
      if (this.grenadiers.busy(s, i)) continue;
      if (broken) {
        s.off[i] = 1;
        if (hypot(s.px[i] - s.x, s.pz[i] - s.z) > u.w / 2 + 90) {
          const p = this.place(s, q); // the battle has jumped
          keepOut(s.near, p, s.room);
          s.ox[i] = s.px[i] = p[0];
          s.oz[i] = s.pz[i] = p[1];
          s.mind.fx[i] = p[0] - s.x;
          s.mind.fz[i] = p[1] - s.z;
        }
        if (dt > 0 && this.minds.runs(s, i)) s.late = max(s.late, min(150, this.minds.flee(s, i, dt)));
        continue;
      }
      const seed = s.seed[i],
        rival = melee ? this.minds.gap(s, i) : 99,
        back = s.mind.back[i] - this.minds.closes(s, i, foot && q < s.files * 2 && !s.pike?.[i] ? rival : 99, dt),
        to = this.place(s, q, seed, (on && s.pike?.[i] ? max(0, on - pikes.PIKES.apart) : on) - back),
        jump = s.jumps?.get(i);
      if (jump) {
        if (this.t > jump.until) s.jumps.delete(i);
        else [to[0], to[1]] = [to[0] + jump.x, to[1] + jump.z];
      }
      const [x, z] = to,
        dx = x - s.px[i],
        dz = z - s.pz[i],
        d = hypot(dx, dz);
      if (d > s.late) s.late = min(150, d);
      s.off[i] = d;
      s.tuck[i] = WAY.tuck ? 1 : 0;
      s.rank[i] = WAY.tuck ? s.form.ranks - 1 : SPOT.row;
      s.turn[i] = SPOT.turn;
      if (dt > 0 && (d > 60 || jump || !this.minds.waits(s, i))) {
        if (d > (s.near.solid.length ? 150 : 60)) {
          keepOut(s.near, to, s.room);
          s.px[i] = to[0]; // the battle has jumped, or runs too fast to follow
          s.pz[i] = to[1];
          s.ox[i] = to[0];
          s.oz[i] = to[1];
        } else {
          const ox = s.px[i],
            oz = s.pz[i],
            most = s.near.solid.length
              ? d > 9
                ? max(foot ? 2.8 : 6, top * 1.25)
                : top * 1.25
              : brace && d > 0.6
                ? max(top, s.ends && d > 5 ? 3.2 : 2.4)
                : top, // the way round is longer
            slack = s.mess > 0.12 ? min(1, max(0, (d - 1) / 2)) : 1, // in a crowd nobody insists on his place
            // he takes whole steps, and does not shuffle the last few inches
            go = jump ? min(d, 2.4 * dt) : (d < 0.05 ? 0 : min(d, max(d * pull, 0.4 * dt), most * dt)) * slack,
            [ex, ez] = d > 1.5 && !s.box && !brace && !s.near.solid.length ? this.first(s, dx, dz, d) : [dx, dz],
            k = d > 0.01 ? go / (hypot(ex, ez) || 1) : 0,
            p = [ox + ex * k, oz + ez * k];
          if (s.near.solid.length) keepOut(s.near, p, s.room, d > 0.5 ? to : null, [ox, oz], go);
          s.px[i] = p[0];
          s.pz[i] = p[1];
        }
        // a man who goes round something looks where he is going
        const aside =
            s.near.solid.length && s.v[i] > 0.5 && d > 0.3 ? max(-0.7, min(0.7, wrap(atan2(dx, dz) - s.h))) : 0,
          face =
            s.h +
            aside +
            // in a fight on horseback everyone turns to his own man
            (rival < 7
              ? max(-1.2, min(1.2, wrap(this.minds.bearing(s, i) - s.h)))
              : foot
                ? slant(s, i, this.t)
                : melee
                  ? sin(this.t * (0.2 + seed * 0.35) + seed * 40) * min(0.9, s.mess * 4)
                  : 0) +
            (u.fall || u.about
              ? wrap((u.fall ? atan2(u.fall[0] - u.x, u.fall[1] - u.z) : u.about) - s.h)
              : brace && d > 0.5 && s.v[i] > 0.6 && !(u.speed > 0.1 && d < 3)
                ? wrap(atan2(dx, dz) - s.h) - aside // he turns about and goes to his new place
                : (s.box && d < 4) || s.brace
                  ? SPOT.turn
                  : 0); // beaten men face about
        const fights = rival < 7 || (u.state === 'firing' && d < 1.5),
          looks = fights ? face : facing(face, wx, wz, s.v[i], foot || d > 1.5 ? 4 : FACING.horse);
        s.ph[i] += wrap(looks - s.ph[i]) * min(1, dt * 3);
      }
    }
  }

  /** Divisions that follow one another must not walk through each other: they fall back first, then close in. Into line it is the other way about. */
  first(s, dx, dz, d) {
    const n = sin(s.h),
      c = cos(s.h),
      on = dx * n + dz * c,
      aside = dx * c - dz * n,
      [a, b] = s.breaks ? [on, aside * max(0, 1 - Math.abs(on) / 2)] : [on * max(0, 1 - Math.abs(aside) / 2), aside];
    return hypot(a, b) > 0.1 ? [n * a + c * b, c * a - n * b] : [dx, dz];
  }

  act(s, dt) {
    const { u, foot, grid } = s,
      steel = foot && this.set.bayonets(u) && u.state !== 'firing', // plugged into the barrel: nobody fires with it
      row = dress(u),
      broken = u.state === 'broken',
      melee = u.state === 'melee';
    if (foot && u.state === 'firing') tell(s, this.t, this.set.misfire);
    for (const i of grid) {
      if (i < 0) continue;
      const seed = s.seed[i],
        pike = s.pike?.[i],
        r = s.rank[i],
        point = steel && (!!s.brace || r % (s.form.ranks + 1) === 0), // those behind the first rank hold their bayonets up, clear of the backs before them
        moving = s.v[i] > (foot ? 0.25 : 0.3);
      if (this.steel.acts(s, i, dt));
      else if (this.grenadiers.acts(s, i));
      else if (!foot) (u.does && !moving && alive.act(this, s, i, dt)) || this.ride(s, i, dt);
      else if (u.does && !moving && alive.act(this, s, i, dt));
      else if (pike) pikes.handle(this, s, i, r, dt);
      else if (broken && moving) this.play(s, i, C.flee, dt, max(0.5, s.v[i] / 2.6), true);
      else if (moving) {
        const run = s.v[i] > 2.1;
        this.play(s, i, run ? (point ? C.chargeRun : C.run) : melee && steel ? C.portStep : C.walk, dt, run ? s.v[i] / 3 : (this.way(s, i) * s.v[i]) / 1.35, true); // prettier-ignore
      } else if (melee)
        this.play(s, i, point ? C.guard : C.ready, dt, 1, true); // those behind press up
      else if (foot && s.bay[i] !== +steel && s.guns.work[i] < 0) this.plug(s, i, steel, dt);
      else if (foot && handle(this, s, i, r, dt, this.flint(s, i)));
      else this.play(s, i, point ? C.guard : steel ? C.ready : C.stand, dt, 0.9 + seed * 0.2, true);
      if (s.bl[i] > 0) s.bl[i] = max(0, s.bl[i] - dt * 4.5);
      this.minds.bear(s, i);
      const sword = this.steel.sworded(s, i); // in his hand, and no musket
      const near = this.men.put(
        pike ? 'pike' : foot ? 'musket' : 'horse',
        s.px[i],
        s.pz[i],
        s.ph[i],
        s.clip[i],
        s.ct[i],
        s.pc[i],
        s.pt[i],
        s.bl[i],
        sword ? (this.bears(s, i) & (4 | CAP)) | 2 : this.bears(s, i),
        row,
        seed,
        min(1, s.fired[i] / 9) + (s.gore?.[i] ? stain('spatter', 0, s.gore[i]) : 0),
        u.side,
      );
      if (sword || (!foot && s.steel.on)) this.steel.tools(near, s, i, row);
      else if (pike) this.arms.put(near, pikes.sword(s, i), s, i, row);
      else if (foot)
        this.kit.put(
          near,
          {
            flint: this.flint(s, i),
            charges: u.side || s.gren?.[i],
            steel: s.bay[i],
            bare: this.bears(s, i) & 2,
            match: this.grenadiers.busy(s, i),
          },
          s.px[i],
          s.pz[i],
          s.ph[i],
          s.clip[i],
          s.ct[i],
          s.pc[i],
          s.pt[i],
          s.bl[i],
          row,
          seed,
          min(1, s.fired[i] / 9),
        );
      if (s.gren?.[i]) this.grenadiers.put(near, s, i, row);
    }
  }

  /** Moves a man on in a movement, from the start if it is a new one. at: seconds into it, when the drill sets that. */
  play(s, i, clip, dt, rate, loop, at) {
    if (s.clip[i] !== clip) {
      s.pc[i] = s.clip[i];
      s.pt[i] = s.ct[i];
      s.bl[i] = 1;
      s.clip[i] = clip;
      s.ct[i] = loop ? s.seed[i] * 4 : 0;
    }
    const { dur } = CLIPS[s.foot ? 'foot' : 'horse'][clip];
    s.ct[i] = at ?? s.ct[i] + dt * rate;
    if (loop) s.ct[i] = ((s.ct[i] % dur) + dur) % dur;
    return s.ct[i] >= dur;
  }

  /** 1 if he walks forward, -1 if he steps back with his face to the front. */
  way(s, i) {
    return (s.px[i] - s.ox[i]) * sin(s.ph[i]) + (s.pz[i] - s.oz[i]) * cos(s.ph[i]) < 0 ? -1 : 1;
  }

  /** Fixes his bayonet or takes it out. */
  plug(s, i, steel, dt) {
    const name = steel ? 'fixBayonet' : 'drawBayonet';
    if (this.play(s, i, C[name], dt, 0.7 + 0.4 * s.seed[i], false)) s.bay[i] = +steel;
  }

  /** fails: only the priming burns. low: he kneels. */
  shoot(s, i, fails, low, flint) {
    const { smoke, t } = this,
      gun = GUNS[s.u.side ? 'allied' : 'french'][flint ? 1 : 0],
      x = s.px[i],
      z = s.pz[i],
      m = firer(s.seed[i], x, z, s.ph[i], this.height(x, z), low);
    flashPan(smoke, m, t, gun.pan);
    if (fails) return;
    s.fired[i] = min(200, s.fired[i] + 1);
    const p = m.at(...MUZZLE);
    smoke.shot(...p, m.h, t + F.lockDelay * (flint ? 0.7 : 1.2) * (0.5 + random()), gun.muzzle * s.guns.share, gun.jet);
    this.set.onShot?.(...p, s.u);
  }

  ride(s, i, dt) {
    const v = s.v[i];
    if (
      s.u.state !== 'melee' &&
      v < 1 &&
      (s.clip[i] === C.hRear ? s.ct[i] < CLIPS.horse[C.hRear].dur : this.minds.rears(s, i))
    )
      return void this.play(s, i, C.hRear, dt, 1, false);
    const [clip, rate] = gait(v);
    this.play(s, i, clip, dt, rate, true);
  }

  /** In the map's battle two units fight hand to hand with some ground still between them. How far must these men go to meet? */
  contact(u, units) {
    let gap = 80;
    for (const o of units)
      if (o.side !== u.side && o.state !== 'gone' && o.state !== 'broken') {
        const dx = o.x - u.x,
          dz = o.z - u.z,
          ahead = dx * sin(u.h) + dz * cos(u.h),
          aside = sqrt(max(0, dx * dx + dz * dz - ahead * ahead));
        if (ahead > 0 && aside < (o.w + u.w) / 2)
          gap = min(gap, ahead - (o.type === 'horse' ? 4 : 3) - (u.type === 'horse' ? 4 : 3));
      }
    return gap < 80 ? max(0, gap / 2 - 0.5) : 0;
  }
}
