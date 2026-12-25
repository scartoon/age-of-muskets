// Which way a man looks while he walks. A line that goes obliquely keeps its front, but its men turn half right or half left and walk that way:
// nobody glides sideways with his legs going straight on. Who stands, fights or shifts his feet a little keeps his face to the front. OURS: the numbers.
import { abs, atan2, max, min, wrap } from '../core/maths.js';

export const FACING = {
  from: 0.3, // metres a second from which he begins to turn the way he goes, and
  full: 0.7, // where he has turned altogether
  back: 1.9, // radians from his front: beyond this he steps backwards with his face to the front,
  slow: 0.9, // unless he goes faster than this
  horse: 0.7, // radians: a horse in its squadron has no room to turn further
};

/** front: where he would look if he stood; x, z: the way he went; v: how fast. Returns the way he looks. */
export function facing(front, x, z, v, most = 4) {
  const k = min(1, max(0, (v - FACING.from) / (FACING.full - FACING.from)));
  if (!k || abs(x) + abs(z) < 1e-5) return front;
  let a = wrap(atan2(x, z) - front);
  if (v < FACING.slow && abs(a) > FACING.back) a -= a > 0 ? Math.PI : -Math.PI;
  const turned = v >= FACING.slow && abs(a) > FACING.back; // he has faced about, and rides or walks off
  return front + (turned ? a : max(-most, min(most, a))) * k;
}
