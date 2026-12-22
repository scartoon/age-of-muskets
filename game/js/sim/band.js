// A battalion on the march. Wings, pikes and grenadiers that were given places side by side keep them on the way: the whole line
// advances, wheels on its middle at the pace of its outermost man, or edges sideways, as one body. No graphics in here.
import { PI, abs, atan2, clamp, cos, hypot, max, min, sin, wrap } from '../core/maths.js';
import { slope } from '../content/ground.js';
import { block, overlap } from './space.js';

export const BAND = {
  loose: 14, // metres a unit may be out of its place and still fall in with the others
  edge: 0.5, // speed of a line moving sideways or obliquely, as a share of its walk. Estimate
  word: 12, // seconds a unit waits for its neighbours to hear the order
  catchUp: 1.5, // speed at which a unit regains its place, as a share of the walk
};

const turn = (x, z, a) => ({ x: x * cos(a) + z * sin(a), z: -x * sin(a) + z * cos(a) });

export class Bands {
  constructor(space) {
    this.space = space;
    this.sim = space.sim;
    this.list = [];
    this.t = 0;
  }
  has(u) {
    if (u.band) return this.fit(u);
    if (!this.fit(u)) return false;
    if (u.newPlace !== u.dest) {
      u.newPlace = u.dest;
      this.form();
      u.hearT = 0;
    } // before it takes a step on its own
    return !!u.band || this.others(u);
  }
  // A battalion starts together: a unit whose neighbours are about to hear the same order waits for them.
  others(u) {
    const sim = this.sim;
    if (sim.t < u.hearT) return u.waitsForWord;
    u.hearT = sim.t + 0.4;
    return (u.waitsForWord = sim.units.some(
      q =>
        q !== u &&
        q.corps === u.corps &&
        this.space.formed(q) &&
        sim.pending(q).some(p => p.order.id === 'move' && p.eta < BAND.word && abs(wrap(p.order.h - u.dest.h)) < 0.06),
    ));
  }
  fit(u) {
    return u.act === 'move' && !!u.dest && !u.sq && u.count > 0 && this.space.formed(u);
  }

  step(dt) {
    if ((this.t -= dt) < 0) {
      this.t = 0.4;
      this.form();
    }
    for (const b of this.list) this.march(b, dt);
    this.list = this.list.filter(b => b.members.length > 1 || this.dissolve(b));
  }
  dissolve(b) {
    for (const u of b.members) if (u.band === b) u.band = null;
    return false;
  }

  form() {
    const by = new Map();
    for (const u of this.sim.units) {
      if (u.band && !u.band.members.includes(u)) u.band = null;
      if (u.band || !this.fit(u) || u.through) continue;
      const key = `${u.corps} ${Math.round(u.dest.h * 10)} ${u.pace}`;
      (by.get(key) || by.set(key, []).get(key)).push(u);
    }
    for (const L of by.values()) {
      // Orders reach the units one by one: a late one joins the band already marching.
      const old = this.list.find(
        b => b.members[0].corps === L[0].corps && abs(wrap(b.dest.h - L[0].dest.h)) < 0.06 && b.pace === L[0].pace,
      );
      const all = old ? [...old.members, ...L] : L;
      if (all.length > 1) this.join(all, old);
    }
  }
  join(L, old) {
    // Places in the new line, measured from its middle.
    let X = 0,
      Z = 0,
      x = 0,
      z = 0,
      sx = 0,
      cx = 0;
    for (const u of L) {
      X += u.dest.x / L.length;
      Z += u.dest.z / L.length;
      x += u.x / L.length;
      z += u.z / L.length;
      sx += sin(u.h);
      cx += cos(u.h);
    }
    const H = L[0].dest.h;
    let h = atan2(sx, cx);
    if (hypot(sx, cx) < L.length * 0.9) return; // facing different ways
    const at = u => turn(u.dest.x - X, u.dest.z - Z, -H);
    const off = (u, q) => {
      const p = turn(q.x, q.z, h);
      return hypot(u.x - x - p.x, u.z - z - p.z);
    };
    let places = L.map(at);
    const back = !old && abs(wrap(H - h)) > 2.1;
    if (!back && L.some((u, k) => off(u, places[k]) > BAND.loose)) return;
    if (back) {
      // Sent back the way it came: the line faces about where it stands, so its right becomes its left.
      const about = L.map((_, k) => ({ x: -places[k].x, z: places[k].z }));
      if (
        L.some((u, k) => {
          const p = turn(about[k].x, about[k].z, h + PI);
          return hypot(u.x - x - p.x, u.z - z - p.z) > BAND.loose;
        })
      )
        return;
      places = about;
      for (const u of L) this.sim.flip(u);
      x = z = 0;
      for (const u of L) {
        x += u.x / L.length;
        z += u.z / L.length;
      }
      h = wrap(h + PI);
      L.forEach((u, k) => {
        const p = turn(places[k].x, places[k].z, H);
        u.dest = { x: X + p.x, z: Z + p.z, h: H };
      });
    }
    if (old) {
      this.dissolve(old);
      this.list = this.list.filter(b => b !== old);
    }
    const b = {
      members: L,
      places,
      x,
      z,
      h,
      dest: { x: X, z: Z, h: H },
      pace: L[0].pace,
      side: L[0].side,
      id: min(...L.map(u => u.id)),
      corps: L[0].corps,
      look: L[0].look,
      act: 'move',
      count: 1,
      stuck: 0,
      way: null,
      lookT: 0,
      T: { fileW: 1, rankD: 1 },
    };
    for (const u of L) {
      u.band = b;
      u.way = null;
      u.shift = null;
      u.waits = null;
      u.stuck = 0;
    }
    this.size(b);
    this.list.push(b);
  }
  // The line as one block: its front is the front of the unit furthest forward.
  size(b) {
    let w = 0,
      front = -99,
      back = 99;
    b.members.forEach((u, k) => {
      const p = b.places[k];
      w = max(w, abs(p.x) + (u.files * u.T.fileW) / 2);
      front = max(front, p.z);
      back = min(back, p.z - (u.ranks - 1) * u.T.rankD);
    });
    b.files = 2 * w;
    b.half = w;
    b.ranks = front - back + 1;
    b.front = front;
  }

  march(b, dt) {
    const sim = this.sim;
    const n = b.members.length;
    b.stepOut ??= 0;
    for (let k = n - 1; k >= 0; k--) {
      const u = b.members[k];
      if (
        this.fit(u) &&
        u.band === b &&
        hypot(u.dest.x - b.dest.x, u.dest.z - b.dest.z) < 400 &&
        !this.changed(b, u, k)
      )
        continue;
      if (u.band === b) u.band = null;
      b.members.splice(k, 1);
      b.places.splice(k, 1);
    }
    if (b.members.length < 2) return;
    if (b.members.length < n) this.size(b);
    if (b.members.some(u => u.phase || u.bay !== u.bayWant)) return; // the others wait for a unit that is fixing bayonets
    const D = this.space.goal(b);
    if (!D) return;
    let sp = 9,
      lag = 0;
    for (const u of b.members) {
      sp = min(sp, u.T[b.pace] * (1 - clamp(slope(u.x, u.z, u.h) * 1.6, -0.08, 0.5)) * (1 - u.fatigue * 0.3));
      lag = max(lag, u.lag);
    }
    if (lag > 2.2) sp *= 0.45;
    const old = { x: b.x, z: b.z, h: b.h },
      last = !(b.way && b.way.length);
    const dx = D.x - b.x,
      dz = D.z - b.z,
      d = hypot(dx, dz),
      dir = atan2(dx, dz),
      w = min(0.5, (sp * 1.25) / b.half);
    const swing = a => {
      b.h = wrap(b.h + clamp(a, -w * dt, w * dt));
      return abs(a);
    };
    let moved = sp;
    if (b.stepOut > 0) {
      // a neighbour stands too close to wheel: straight out of the line first
      const s = sp * dt;
      b.stepOut -= s;
      b.x += sin(b.h) * s;
      b.z += cos(b.h) * s;
    } else if (d > 0.4) {
      const off = wrap(dir - b.h);
      // Wheel towards the place, march and wheel again, or keep the front and edge across: whichever is sooner.
      const round = (abs(off) + abs(wrap(D.h - dir))) / w + d / sp,
        across = max(d / (sp * BAND.edge), abs(wrap(D.h - b.h)) / w);
      if (last && across < round && abs(off) > 0.12) {
        const s = min(d, sp * BAND.edge * dt);
        b.x += (dx / d) * s;
        b.z += (dz / d) * s;
        swing(wrap(D.h - b.h));
        moved = sp * BAND.edge;
      } else {
        const a = swing(off);
        if (a < 0.35) {
          const s = min(d, sp * dt * (1 - a));
          b.x += sin(b.h) * s;
          b.z += cos(b.h) * s;
          if (d < 8) {
            b.x += dx * dt * 0.3;
            b.z += dz * dt * 0.3;
          }
        }
      }
    } else if (last && swing(wrap(D.h - b.h)) < 0.004) {
      b.done = (b.done || 0) + dt;
    }
    // Friends in the way stop the whole line.
    const now = block(sim, b),
      was = block(sim, b, old.x, old.z, old.h);
    let halt = null;
    for (const q of sim.units) {
      if (q.side !== b.side || q.band === b || !this.space.formed(q) || q.through === b || b.through === q) continue;
      const o = block(sim, q),
        by = overlap(now, o);
      if (by > this.space.allow(b, q) && by > overlap(was, o) + 1e-4) {
        halt = q;
        break;
      }
    }
    b.waits = halt;
    if (halt) {
      b.x = old.x;
      b.z = old.z;
      b.h = old.h;
      b.stuck += dt;
      moved = 0;
      b.stepOut = b.stepOut > 0 || b.stuck < 1 ? 0 : 15;
    } else b.stuck = max(0, b.stuck - dt * 0.5);
    if (b.stuck > 15) {
      this.dissolve(b);
      b.members = [];
      return;
    } // each finds his own way
    // Every unit goes to its place in the line.
    let out = 0;
    b.members.forEach((u, k) => {
      const p = turn(b.places[k].x, b.places[k].z, b.h),
        x = b.x + p.x - u.x,
        z = b.z + p.z - u.z,
        far = hypot(x, z),
        top = sp * BAND.catchUp + w * b.half,
        s = min(far, top * dt);
      if (far > 0.001) {
        u.x += (x / far) * s;
        u.z += (z / far) * s;
      }
      const a = wrap(b.h - u.h);
      u.h = wrap(u.h + clamp(a, -0.25 * dt, 0.25 * dt));
      u.speed = max(moved, far > 0.5 ? sp : 0);
      out = max(out, far, abs(a) * 10);
      if (sim.foes(u).some(e => sim.up(e) && sim.gap(u, e) < 9)) {
        u.dest = null;
        u.act = 'idle';
      }
    });
    if (b.done && out < 0.3) {
      for (const u of b.members) {
        u.dest = null;
        u.act = 'idle';
        u.speed = 0;
        u.band = null;
      }
      b.members = [];
    }
  }
  // A new order gives the unit another destination: then it is no longer part of this march.
  changed(b, u, k) {
    const p = turn(b.places[k].x, b.places[k].z, b.dest.h);
    return hypot(b.dest.x + p.x - u.dest.x, b.dest.z + p.z - u.dest.z) > 1;
  }
}
