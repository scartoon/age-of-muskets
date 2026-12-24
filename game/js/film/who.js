// Which single man is under the pointer, and where he is now. It reads everybody who is drawn one by one: the ranks, the people of the
// regiments, the gunners, riders and carters between the lines, the walking wounded and the fallen. It changes nothing.
import { hypot, max, min } from '../core/maths.js';

export const WHO = {
  reach: 130, // metres from the eye within which single men can be told
  small: 15, // and he must be this tall on the screen, in pixels
  near: 5, // pixels beside him that still count
};
const FOOT = 1.8,
  HORSE = 2.5,
  LYING = 0.5;

/** Calls visit(x, z, height, half his breadth, make) for everybody near x, z. make() gives the man himself. */
function everyone(view, x, z, visit) {
  const { troops, guns, between } = view,
    R = WHO.reach,
    close = (p, more = 0) => hypot(p.x - x, p.z - z) < R + more;
  for (const s of troops.near.values()) {
    if (!close(s, s.u.w / 2 + 120)) continue;
    for (const i of s.grid)
      if (i >= 0) visit(s.px[i], s.pz[i], s.foot ? FOOT : HORSE, s.foot ? 0.3 : 0.55, () => ({ is: 'ranks', u: s.u, s, i, seed: s.seed[i] })); // prettier-ignore
    for (const p of s.crew ?? [])
      visit(p.x, p.z, s.foot ? FOOT : HORSE, s.foot ? 0.3 : 0.55, () => ({ is: 'people', u: s.u, s, p, seed: p.seed }));
  }
  for (const s of guns.shown ?? [])
    for (const m of s.men) visit(m.x, m.z, FOOT, 0.32, () => ({ is: 'gunner', u: s.u, s, p: m, seed: m.seed }));
  for (const a of between.shown ?? []) {
    if (!close(a, 10)) continue;
    if (a.kind === 'cart')
      visit(a.man.x, a.man.z, FOOT, 0.3, () => ({ is: 'carter', side: a.side, p: a.man, a, seed: a.man.seed ?? a.seed })); // prettier-ignore
    else visit(a.x, a.z, HORSE, 0.55, () => ({ is: 'rider', u: a.u, side: a.side, p: a, seed: a.seed }));
  }
  for (const l of [troops.rear?.shown, troops.care?.shown, view.train?.shown, troops.afoot?.shown, troops.strays?.shown])
    for (const p of l ?? [])
      if (close(p)) visit(p.x, p.z, p.lies ? LYING : p.rides ? HORSE : FOOT, p.lies ? 0.6 : p.rides ? 0.55 : 0.35, () => ({ is: 'behind', side: p.side, p, seed: p.seed })); // prettier-ignore
  for (const p of troops.minds.hurt.list)
    if (close(p)) visit(p.x, p.z, FOOT, 0.3, () => ({ is: 'hurt', u: p.u, p, seed: p.seed }));
  for (const b of troops.bodies.list)
    if (!b.taken && close(b)) visit(b.x, b.z, LYING, b.figure === 'horse' ? 1.1 : 0.7, () => ({ is: 'fallen', u: b.u, p: b, seed: b.seed })); // prettier-ignore
}

/** Where a place is on the screen: [x, y, metres ahead, pixels to a metre there], or null behind the eye. */
export function onScreen(c, x, y, z) {
  const p = [x - c.eye[0], y - c.eye[1], z - c.eye[2]],
    dot = a => a[0] * p[0] + a[1] * p[1] + a[2] * p[2],
    on = dot(c.f);
  return on < 0.5 ? null : [c.w / 2 + (dot(c.r) / on) * c.k, c.h / 2 - (dot(c.u) / on) * c.k, on, c.k / on];
}

/** The man nearest to the eye whose figure is under this point of the screen, or null. more: pixels to be generous by, for a finger. */
export function manAt(view, c, [X, Y], more = 0) {
  let best = null,
    first = 1e9;
  everyone(view, c.eye[0], c.eye[2], (x, z, tall, wide, make) => {
    const y = view.height(x, z),
      foot = onScreen(c, x, y, z);
    if (!foot || foot[2] > WHO.reach) return;
    const [fx, fy, on, k] = foot;
    if (Math.abs(fx - X) > (wide + 1.2) * k + 40 || k * FOOT < WHO.small) return;
    const head = onScreen(c, x, y + tall, z);
    if (!head) return;
    // how far the point is from the line from his feet to his head
    const dx = head[0] - fx,
      dy = head[1] - fy,
      l = max(0, min(1, ((X - fx) * dx + (Y - fy) * dy) / (dx * dx + dy * dy || 1))),
      off = hypot(X - fx - l * dx, Y - fy - l * dy) - wide * k;
    // he who is hit squarely goes before one who is only grazed
    const rank = on + (off > 0 ? 6 + off : 0);
    if (off > WHO.near + more || rank >= first) return;
    first = rank;
    best = make;
  });
  return best?.() ?? null;
}

/** Is he still what he was? If he has been hit since, he is found again among the wounded or the fallen; if not, null. */
export function follow(view, who) {
  const { troops, guns, between } = view,
    { u, s, seed } = who,
    hurt = troops.minds.hurt.list,
    down = troops.bodies.list;
  if (who.is === 'ranks' && troops.near.get(u) === s && s.grid.includes(who.i)) return who;
  if (who.is === 'people' && troops.near.get(u) === s && s.crew.includes(who.p)) return who;
  if (who.is === 'gunner' && guns.near.get(u) === s && s.men.includes(who.p)) return who;
  if (who.is === 'rider' && !who.p.off && between.shown.includes(who.p)) return who;
  if (who.is === 'carter' && !who.a.off && between.shown.includes(who.a)) return who;
  if (who.is === 'behind')
    return [troops.rear, troops.care, view.train, troops.afoot, troops.strays].some(l => l.shown.includes(who.p))
      ? who
      : null;
  if (who.is === 'hurt' && hurt.includes(who.p)) return who;
  if (who.is === 'fallen') return down.includes(who.p) && !who.p.taken ? who : null;
  if (!u) return null;
  const own = p => p.u === u && p.seed === seed;
  let p = hurt.find(own);
  if (p) return { is: 'hurt', u, p, seed };
  p = [...troops.care.shown, ...troops.strays.shown].find(own); // he has stepped out of the ranks
  if (p) return { is: 'behind', side: p.side, p, seed };
  p = down.find(b => own(b) && b.t < 5);
  return p ? { is: 'fallen', u, p, seed } : null;
}

/** Where he is: { x, z, tall }. */
export function place(who) {
  const { is, s, i, p } = who;
  if (is === 'ranks') return { x: s.px[i], z: s.pz[i], tall: s.foot ? FOOT : HORSE };
  if (is === 'fallen' || p?.lies) return { x: p.x, z: p.z, tall: LYING };
  return { x: p.x, z: p.z, tall: is === 'rider' || p?.rides || (is === 'people' && !s.foot) ? HORSE : FOOT };
}
