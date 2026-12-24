// The same as js/bursts.js of the map, which the sound uses: change both or neither.
// When and where the grenades of one throw burst. Everybody who shows or sounds them asks here, so that the flash and the crack belong to the same one.
//   bursts(q)      q: an entry of B.grenades.thrown, { t, unit, foe, x, z, tx, tz, n }
//   gives          [{ i, t, x, z, sx, sz, burst, tb }] for each grenade: leaves the hand at t from sx, sz, lies at x, z from t + FLIGHT, and bursts at tb
//                  (all seconds by the battle's clock). burst false: a dud, or its match went out. The same answer every time for the same throw.
// Evidence: about 7 in 10 burst (GRENADES.bursts in grenades.js, ours). OURS: how long the men take to throw, the flight, the burning of the match, and how far they scatter.
export const FLIGHT = 1.5; // seconds in the air, some 25 metres and high
export const READY = 3.75; // seconds from the word to the throw: the musket is slung, the grenade taken out and lit (js/grenadiers/clips.js of the close view)
const cache = new WeakMap(),
  chance = seed => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let a = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    a = (a + Math.imul(a ^ (a >>> 7), 61 | a)) ^ a;
    return ((a ^ (a >>> 14)) >>> 0) / 4294967296;
  };
export function bursts(q, share = 0.7) {
  let L = cache.get(q);
  if (L) return L;
  const r = chance(Math.round(q.t * 50) * 31 + q.unit * 1009 + q.foe),
    dx = q.tx - q.x,
    dz = q.tz - q.z,
    d = Math.hypot(dx, dz) || 1,
    across = Math.min(16, q.n * 1.1); // metres of front from which they are thrown
  L = [];
  for (let i = 0; i < q.n; i++) {
    const o = (q.n > 1 ? i / (q.n - 1) - 0.5 : 0) * across,
      sx = q.x + (-dz / d) * o,
      sz = q.z + (dx / d) * o,
      far = 0.82 + r() * 0.3,
      side = (r() - 0.5) * 7,
      t = q.t + READY + r() * 1.2,
      burst = r() < share;
    L.push({
      i,
      t,
      sx,
      sz,
      x: sx + dx * far + (-dz / d) * side,
      z: sz + dz * far + (dx / d) * side,
      burst,
      tb: t + FLIGHT + 0.3 + r() * 2.6,
    });
  }
  cache.set(q, L);
  return L;
}
