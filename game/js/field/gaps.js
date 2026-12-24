// A line that meets a house, a gun or a cart does not change its formation. Its neighbours keep their dressing; only the files that would
// walk into the thing fall back behind them, go round it at the nearer side, and run up to their places again beyond it. Every man knows his
// place and finds his own way there. Evidence and what is ours: README.md, "Round a house".
import { ceil, floor, max, min } from '../core/maths.js';

const { abs, sign } = Math;
export const GAPS = {
  wide: 1.7, // metres, half of what is in the way with room beside it: for less than this a man just steps aside
  lane: 8, // metres of front beside the thing behind which they crowd together
  room: 2.6, // metres left free behind the last rank for the sergeants and officers
  join: 24, // metres: things nearer than this behind one another are passed as one
  pace: 1.15, // metres a second at which files break off, if the unit is not faster
  most: 3, // of a unit drawn far away
};
const KEPT = new WeakMap(); // of each unit: what it is passing. The same for men drawn close by and far away

/** Things behind one another, with no time to form up again between them, are one. */
function joined(list) {
  const q = list.map(({ id, right, ahead, W, A }) => ({
    ids: [id],
    l: right - W,
    r: right + W,
    n: ahead - A,
    f: ahead + A,
  }));
  for (let i = 0; i < q.length; i++)
    for (let j = i + 1; j < q.length; j++) {
      const a = q[i],
        b = q[j];
      if (a.l > b.r + 2 || b.l > a.r + 2 || a.n > b.f + GAPS.join || b.n > a.f + GAPS.join) continue;
      Object.assign(a, {
        ids: a.ids.concat(b.ids),
        l: min(a.l, b.l),
        r: max(a.r, b.r),
        n: min(a.n, b.n),
        f: max(a.f, b.f),
      });
      q.splice(j, 1);
      i = -1;
      break;
    }
  return q;
}

/**
 * What the unit u is passing at time t. blocks: from Obstacles.near(); wide, deep: half its front and depth; form: ranks, file, rank.
 * Returns [{ right, W, cols, into, out }]: metres to the right of its middle, half as wide; how many files stand beside one another in the lane;
 * metres they have gone on their way in, and on their way back.
 */
export function gaps(u, blocks, wide, deep, form, t) {
  const old = KEPT.get(u) ?? { t, list: [] },
    dt = t - old.t,
    fresh = !KEPT.has(u) || dt > 8 || dt < 0,
    list = [],
    back = 2 * deep + GAPS.room,
    on = (u.speed || 0) > 0.2 && !u.about && !u.fall,
    go = max(GAPS.pace, (u.speed || 0) * 1.05) * dt;
  for (const e of joined(blocks.filter(e => e.W > GAPS.wide && abs(e.right) < wide + e.W))) {
    const W = (e.r - e.l) / 2,
      right = (e.r + e.l) / 2,
      was = old.list.find(g => g.ids.some(k => e.ids.includes(k))),
      half = ceil(min(W, 2 * wide) / form.file), // files that have to go to one side
      cols = was?.cols ?? max(2, floor(min(GAPS.lane, W * 1.2) / form.file)),
      rows = ceil(half / cols),
      tail = back + (rows - 1) * (2 * deep + form.rank),
      side = W + cols * form.file,
      far = tail + side,
      home = far + (rows - 1) * (2 * deep + form.rank),
      before = e.n - deep, // metres until the first rank is there
      behind = -deep - back - e.f, // metres since the first of them were past it; those behind them follow in their turn
      g = { ids: e.ids, right, W, cols, into: was?.into ?? 0, out: was?.out ?? -1 };
    const meets = before < (on ? back + W * 1.1 : 0.6) && behind < 0;
    if (meets) {
      if (g.out >= 0) Object.assign(g, { into: max(0, far - g.out), out: -1 });
      g.into = fresh ? far : min(far, g.into + go);
    } else if (behind >= 0) {
      if (g.out < 0) g.out = max(0, far - g.into);
      g.out = fresh || !was ? home : g.out + go;
      if (g.out >= home) continue;
    } else {
      g.into -= fresh ? far : go;
      if (!(g.into > 0)) continue;
    }
    list.push(g);
  }
  // two lanes that lie side by side share the room between them
  list.sort((a, b) => a.right - b.right);
  for (let k = 1; k < list.length; k++) {
    const [a, b] = [list[k - 1], list[k]],
      free = b.right - b.W - a.right - a.W,
      room = floor(free / 2 / form.file);
    if (free < 0) continue; // one behind the other
    for (const g of [a, b]) g.cols = max(1, min(g.cols, room));
  }
  KEPT.set(u, { t, list });
  return list;
}

/**
 * Where the man 'right' and 'ahead' of the unit's middle goes to: o.right, o.ahead, and o.tuck, true if he has left his place in the line.
 * deep: half the depth of the ranks.
 */
export function tuck(list, right, ahead, deep, { file, rank }, o) {
  o.right = right;
  o.ahead = ahead;
  o.tuck = false;
  for (const g of list) {
    const y = right - g.right;
    if (abs(y) >= g.W) continue;
    const way = sign(y) || 1,
      k = floor((g.W - abs(y)) / file),
      row = floor(k / g.cols),
      back = 2 * deep + GAPS.room + row * (2 * deep + rank),
      aside = g.W + (0.5 + (k % g.cols)) * file - abs(y),
      out = max(0, g.out - row * (2 * deep + rank));
    // back first and then aside; afterwards to the side first and then forward
    o.right += way * max(0, min(aside, g.into - back) - (g.out < 0 ? 0 : out * 1.2));
    o.ahead -= max(0, min(back, g.into) - max(0, out - aside / 1.2) * 0.9);
    o.tuck = o.ahead < ahead - 0.5;
    return o;
  }
  return o;
}

/** The same for the graphics card: gap = right, W, metres gone (below 0: on the way back), cols. place: right, ahead. */
export const TUCK_GLSL = `void tuck(vec4 g,float deep,float file,float rank,inout float l,inout float k){
  float y=l-g.x; if(g.y<=0.||abs(y)>=g.y) return; float way=y<0.?-1.:1., n=floor((g.y-abs(y))/file), row=floor(n/g.w), back=2.*deep+${GAPS.room.toFixed(2)}+row*(2.*deep+rank);
  float aside=g.y+(.5+mod(n,g.w))*file-abs(y), into=g.z<0.?1e4:g.z, gone=max(0.,-g.z-row*(2.*deep+rank));
  l+=way*max(0.,min(aside,into-back)-gone*1.2); k-=max(0.,min(back,into)-max(0.,gone-aside/1.2)*.9); }`;

/** For a table of the graphics card: up to GAPS.most gaps, the widest first. */
export const packed = list =>
  [...list]
    .sort((a, b) => b.W - a.W)
    .slice(0, GAPS.most)
    .map(g => [g.right, g.W, g.out >= 0 ? -g.out - 0.001 : g.into, g.cols]);
