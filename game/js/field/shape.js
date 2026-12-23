// The shape a battalion or squadron stands in. In line its files are side by side. Where the map's battle gives it a narrower front it
// breaks into divisions that follow one another, the right-hand one first, and forms line again when there is room. Into how many,
// and how close they follow, is our estimate.
import { ceil, floor, max, min } from '../core/maths.js';

const GAP = 1; // ranks left free between two divisions
/** Seconds that far-off men take from one shape to another; those close by simply walk. */
export const CHANGE = 40;

/** Into how many divisions a unit u breaks. now: into how many it is broken already, so that it does not waver. */
export function divisions(u, now = 0) {
  const share = u.full > 0 ? min(1, u.w / u.full) : 1;
  let n = max(1, now);
  while (n < 12 && 1 / n > share + (now ? 0.04 : 0.02)) n++;
  while (n > 1 && 1 / (n - 1) <= share + 0.005) n--;
  return n;
}

/** Metres to the right of the unit's middle, and behind it, of place q in a grid of so many files. */
export function stand(q, files, n, { ranks, file, rank }, o) {
  const c = q % files,
    r = floor(q / files),
    per = ceil(files / n),
    k = floor((files - 1 - c) / per),
    wide = min(per, files - k * per);
  o.right = ((wide - 1) / 2 - (files - 1 - c - k * per)) * file;
  o.row = r + k * (ranks + GAP); // counted from the front of the whole
  o.back = (o.row - (n * (ranks + GAP) - GAP - 1) / 2) * rank;
  return o;
}

/** Half the breadth and half the depth of the whole, metres. */
export const extent = (files, n, { ranks, file, rank }) => [
  (ceil(files / n) * file) / 2,
  ((n * (ranks + GAP) - GAP) * rank) / 2,
];

/** The same as stand(), for the graphics card: x right, y behind. */
export const STAND_GLSL = `vec2 inShape(float q,float files,float n,float ranks,float file,float rank){
  float c=files-1.-mod(q,files), r=floor(q/files), per=ceil(files/n-.001), k=floor(c/per), wide=min(per,files-k*per);
  return vec2(((wide-1.)*.5-(c-k*per))*file,(r+k*(ranks+${GAP}.)-(n*(ranks+${GAP}.)-${GAP}.-1.)*.5)*rank); }`;
