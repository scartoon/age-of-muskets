// The shape a battalion or squadron stands in. In line its files are side by side. Where the map's battle gives it a narrower front it
// breaks into divisions that follow one another, the right-hand one first, and forms line again when there is room. Into how many,
// and how close they follow, is our estimate.
import { PI, ceil, cos, floor, max, min, sin } from '../core/maths.js';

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

// ---------- the hollow square ----------
// Four faces, five ranks deep. From line the second division from the left stays in front, the third goes straight back and faces about, and
// the outer two wheel back to close the sides (after Kane, 1745, pp. 109-113; which division goes where, and the timing, are ours).
const CLOSES = 58, // seconds to form it, and to go back into line
  OPENS = 38;
const smooth = (a, b, x) => {
  const t = max(0, min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** How far a unit u is into its square at time t: 0 in line, 1 closed. u.box from the map's battle: { shut, back }, seconds of battle. */
export const closed = ({ box }, t) =>
  !box ? 0 : max(0, min(1, box.back ? (box.back - t) / OPENS : 1 - (box.shut - 2 - t) / CLOSES));

/** Half the length of its side, metres. */
export const half = (files, { ranks, file, rank }) => (ceil(files / 4) * file) / 2 + ranks * rank;

/** Does file c stand in the face at the back of the square, where the last rank is the outer one? */
export const behind = (files, c) => floor(c / ceil(files / 4)) === 2;

/** The same as stand() for a unit that is p of the way into square; also o.turn, which way the man faces. */
export function square(q, files, { ranks, file, rank }, p, o) {
  const c = q % files,
    r = floor(q / files),
    per = ceil(files / 4),
    k = min(3, floor(c / per)),
    L = per * file,
    R = L / 2 + ranks * rank,
    l = (c - k * per - (min(per, files - k * per) - 1) / 2) * file,
    f = -r * rank,
    s = smooth(k === 1 ? 0.3 : 0.35, 1, p),
    X = (k - 1.5) * L,
    A = ((ranks - 1) / 2) * rank;
  o.row = r;
  o.turn = 0;
  if (k === 1) {
    o.right = X * (1 - s) + l;
    o.back = -(A + (R - A) * s + f);
  } else if (k === 2) {
    // his rear rank is now the outer one, and the first to fire
    o.right = X * (1 - smooth(0.5, 1, p)) + l;
    o.back = -(A + (-L / 2 - rank - A) * smooth(0, 0.6, p) + f);
    if (p > 0.02) {
      o.turn = PI;
      o.row = ranks - 1 - r;
    }
  } else {
    const out = k ? 1 : -1,
      a = (-out * PI * s) / 2,
      inner = (-out * L) / 2, // the end on which it wheels
      x = (X + inner) * (1 - s) + out * R * s,
      y = A * (1 - s) + (L / 2) * s;
    o.right = x + (l - inner) * cos(a) - f * sin(a);
    o.back = -(y + (l - inner) * sin(a) + f * cos(a));
    o.turn = a;
  }
  return o;
}

/** The same for the graphics card: right, back, turn. */
export const SQUARE_GLSL = `vec3 inSquare(float q,float files,float ranks,float file,float rank,float p){
  float c=mod(q,files), r=floor(q/files), per=ceil(files/4.-.001), k=min(3.,floor(c/per)), L=per*file, R=L*.5+ranks*rank;
  float l=(c-k*per-(min(per,files-k*per)-1.)*.5)*file, f=-r*rank, s=smoothstep(k==1.?.3:.35,1.,p), X=(k-1.5)*L, A=(ranks-1.)*.5*rank;
  if(k==1.) return vec3(X*(1.-s)+l,-(A+(R-A)*s+f),0.);
  if(k==2.) return vec3(X*(1.-smoothstep(.5,1.,p))+l,-(A+(-L*.5-rank-A)*smoothstep(0.,.6,p)+f),p>.02?3.14159:0.);
  float o=k>0.?1.:-1., a=-o*1.570796*s, i=-o*L*.5, x=(X+i)*(1.-s)+o*R*s, y=A*(1.-s)+L*.5*s;
  return vec3(x+(l-i)*cos(a)-f*sin(a),-(y+(l-i)*sin(a)+f*cos(a)),a); }`;

/** Half the breadth and half the depth of the whole, metres. */
export const extent = (files, n, { ranks, file, rank }) => [
  (ceil(files / n) * file) / 2,
  ((n * (ranks + GAP) - GAP) * rank) / 2,
];

/** The same as stand(), for the graphics card: x right, y behind. */
export const STAND_GLSL = `vec2 inShape(float q,float files,float n,float ranks,float file,float rank){
  float c=files-1.-mod(q,files), r=floor(q/files), per=ceil(files/n-.001), k=floor(c/per), wide=min(per,files-k*per);
  return vec2(((wide-1.)*.5-(c-k*per))*file,(r+k*(ranks+${GAP}.)-(n*(ranks+${GAP}.)-${GAP}.-1.)*.5)*rank); }`;
