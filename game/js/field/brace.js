// Foot with enemy horse at its side or back, as one sees it. The map's battle decides (u.brace in its js/brace.js) what a battalion does:
//   'fold'   the outer quarter of the line wheels back, and the battalion stands in an L; side 1 is its left end, -1 its right end
//   'about'  the two rear ranks face about, back to back with the others; whole: all ranks do
//   'ends'   grenadiers and a few pikes run to both ends and face outward, also on the march
//            tail: on the march with horse behind it, the grenadiers go behind the battalion instead, and face about when it halts
//   'both'   'about' and 'ends'
// A battalion in divisions, one behind the other, has no room for that: its outer files face outward, and its last division about.
// Here are the places of the men, close by and far off, and who levels at the horsemen. Evidence: README.md, "Against horse at the side or back".
import { PI, abs, atan2, ceil, cos, floor, hypot, max, min, sin, wrap } from '../core/maths.js';

export const BRACE = {
  rear: 2, // ranks that face about
  lane: 2.4, // metres they step out, so that officers and drummers have room between the two fronts. OURS
  end: 20, // men taken from the rear rank for each end, and
  pikes: 6, // pikemen
  wide: 10, // files of those who guard an end
  tail: 10, // metres from the rear rank to those who follow behind. OURS
  broad: 13, // their files on each side of the middle
  paces: 21, // metres, 25 to 30 paces of 2.5 feet: they hold their fire until then
  outer: 4, // files on each side of a column that face outward. OURS
  sees: 1, // radians: he fires at those this far from straight before him
};
const KINDS = { fold: 1, about: 2, ends: 3, both: 4 },
  HOME = { fold: 18, about: 6, ends: 6, both: 6 }; // seconds to form line again, as in js/brace.js

const ease = x => {
  const t = max(0, min(1, x));
  return t < 0.5 ? t * (0.7 + 0.6 * t) : 1 - (1 - t) * (0.7 + 0.6 * (1 - t));
}; // nearly even, or the outer man of a wheel would have to run

/** What the unit is about, and how far it is: { kind, side, whole, k: 0 in line to 1 }, or null. */
export function braced(u, t) {
  const b = u.brace;
  if (!b || !KINDS[b.kind] || u.type !== 'foot' || u.box || u.state === 'broken') return null;
  const k = b.back ? (b.back - t) / HOME[b.kind] : (t - b.t) / max(1, b.ready - b.t);
  return { kind: b.kind, side: b.side || 1, whole: !!b.whole, tail: !!b.tail, halted: !(u.speed > 0.2), k: ease(k) };
}

/** Who goes to the ends: a number for each place in the grid. Called when it begins. */
export function choose(s) {
  const { grid, files, form, pike } = s,
    ends = new Map();
  for (const side of [1, -1]) {
    const picked = [],
      col = c => (side > 0 ? c : files - 1 - c),
      take = (c, pikes) => {
        for (let r = form.ranks - 1; r > 1; r--) {
          const q = r * files + col(c),
            i = grid[q];
          if (i >= 0 && !!pike?.[i] === pikes) return void picked.push(q);
        }
      };
    for (let c = 0; c < files / 2 && picked.length < BRACE.pikes; c++) take(c, true);
    const all = picked.length + BRACE.end;
    for (let c = 0; c < files / 2 && picked.length < all; c++) take(c, false);
    picked.forEach((q, n) => ends.set(q, side * (n + 1)));
  }
  return ends;
}

/**
 * Changes the place that stand() has found: o.right, o.back (metres), o.turn, o.row. b: from braced(). end: his number among those at the ends,
 * minus on the right; 0 for all others.
 */
export function bend(o, q, files, { ranks, file, rank }, b, end = 0) {
  const c = q % files,
    r = floor(q / files),
    { kind, side, k } = b,
    deep = (ranks - 1) / 2;
  o.turn = 0;
  if (b.tail) {
    if (end && k > 0.02) {
      const n = abs(end) - 1,
        row = floor(n / BRACE.broad);
      o.right = (end > 0 ? -1 : 1) * ((n % BRACE.broad) + 0.5) * file;
      o.back = deep * rank + BRACE.tail + row * rank;
      o.turn = b.halted ? -3.1 : 0;
      o.row = b.halted ? 1 - row : row;
    }
    return o;
  }
  if (end && (kind === 'ends' || kind === 'both')) {
    const n = abs(end) - 1,
      out = end > 0 ? -1 : 1, // his left end is where 'right' is less than nothing
      row = floor(n / BRACE.wide);
    if (k > 0.02) {
      o.right = out * ((files * file) / 2 + 3.6 - row * 1.1);
      o.back = ((n % BRACE.wide) - (BRACE.wide - 1) / 2) * file;
      o.turn = (-out * PI) / 2;
      o.row = row;
    }
    return o;
  }
  if (kind === 'fold') {
    const per = floor(files / 4),
      n = side > 0 ? c : files - 1 - c; // from the outer end
    if (n >= per) return o;
    const a = (k * PI) / 2,
      d = (per - n - 0.5) * file, // from the man on whom they wheel
      f = r * rank,
      D = ranks * rank, // the wheeled part stands clear of the line's end, so that nobody is in anybody's place
      hinge = ((files - 1) / 2 - per + 0.5) * file,
      out = hinge + d * cos(a) + (D - f) * sin(a);
    o.right = -side * out;
    o.back = -deep * rank + d * sin(a) + f * cos(a);
    o.turn = side * a;
    return o;
  }
  if (kind === 'about' || kind === 'both') {
    const turns = b.whole ? ranks : BRACE.rear;
    if (r < ranks - turns) return o;
    if (!b.whole) o.back += BRACE.lane * k;
    if (k > 0.15 + 0.5 * ((q * 0.618) % 1)) {
      o.turn = -3.1; // to the right about, each when he has heard it
      o.row = ranks - 1 - r;
    }
  }
  return o;
}

/** The same in a column of n divisions: everyone keeps his place, and those on the side in danger turn. */
export function face(o, q, files, { ranks }, n, b) {
  const c = files - 1 - (q % files),
    r = floor(q / files),
    per = ceil(files / n),
    d = floor(c / per),
    fromRight = c - d * per,
    fromLeft = min(per, files - d * per) - 1 - fromRight,
    { kind, side, k } = b,
    turns = k > 0.15 + 0.5 * ((q * 0.618) % 1),
    both = kind === 'ends' || kind === 'both';
  o.turn = 0;
  if (!turns || b.tail) return o;
  if ((kind === 'about' || kind === 'both') && (b.whole || d === n - 1)) {
    o.turn = -3.1;
    o.row = ranks - 1 - r;
  } else if (fromLeft < BRACE.outer && (both || (kind === 'fold' && side > 0))) {
    o.turn = PI / 2;
    o.row = fromLeft;
  } else if (fromRight < BRACE.outer && (both || (kind === 'fold' && side < 0))) {
    o.turn = -PI / 2;
    o.row = fromRight;
  }
  return o;
}

/** Officers, sergeants and drummers: from behind a rank that has faced about they come to where there is room. Returns the rank and how far behind it. */
export function sheltered(b, ranks, r, back) {
  if (!b || b.k < 0.1 || back <= 0 || (b.kind !== 'about' && b.kind !== 'both') || r < ranks - 1) return [r, back];
  return b.whole ? [0, back] : [ranks - BRACE.rear, min(1.5 + 0.12 * back, 2.2)];
}

/** For the graphics card: the same as numbers. */
export const told = b =>
  b ? [b.kind === 'fold' ? b.side : b.whole ? 5 : b.tail ? (b.halted ? 7 : 6) : KINDS[b.kind], b.k] : [0, 0];
/** bend() for the far view. l: to the right, k: to the front, turn; b: the two numbers of told(). */
export const BEND_GLSL = `void bend(float q,float files,float ranks,float file,float rank,float n_,vec2 b,float own,inout float l,inout float k,inout float turn){
  if(b.x==0.||b.x>5.5&&n_>1.) return; if(n_>1.){ if(b.y<.15+.5*own) return; float c=files-1.-mod(q,files), per=ceil(files/n_-.001), d=floor(c/per), R=c-d*per, L=min(per,files-d*per)-1.-R;
    if(b.x==5.||(b.x==2.||b.x==4.)&&d==n_-1.) turn=-3.1; else if(L<${BRACE.outer}.&&(b.x==3.||b.x==4.||b.x==1.)) turn=1.5708; else if(R<${BRACE.outer}.&&(b.x==3.||b.x==4.||b.x==-1.)) turn=-1.5708; return; }
  float c=mod(q,files), r=floor(q/files), e=min(c,files-1.-c), out_=c<files*.5?-1.:1.;
  if(abs(b.x)==1.){ float per=floor(files/4.), n=b.x>0.?c:files-1.-c; if(n>=per) return;
    float a=b.y*1.570796, d=(per-n-.5)*file, f=r*rank; l=-b.x*(((files-1.)*.5-per+.5)*file+d*cos(a)+(ranks*rank-f)*sin(a)); k=(ranks-1.)*.5*rank-d*sin(a)-f*cos(a); turn=b.x*a; return; }
  if(b.x>5.5){ if(r==ranks-1.&&e<${(BRACE.end + BRACE.pikes).toFixed(1)}){ float row=floor(e/${BRACE.broad}.); vec2 to=vec2(out_*(mod(e,${BRACE.broad}.)+.5)*file,-(ranks-1.)*.5*rank-${BRACE.tail.toFixed(1)}-row*rank);
    l=mix(l,to.x,b.y); k=mix(k,to.y,b.y); if(b.x>6.5) turn=-3.1*step(.5,b.y); } return; }
  if(b.x>2.5&&b.x<4.5&&r==ranks-1.&&e<${(BRACE.end + BRACE.pikes).toFixed(1)}){ float row=floor(e/${BRACE.wide}.); vec2 to=vec2(out_*(files*file*.5+3.6-row*1.1),-(mod(e,${BRACE.wide}.)-${((BRACE.wide - 1) / 2).toFixed(1)})*file);
    l=mix(l,to.x,b.y); k=mix(k,to.y,b.y); turn=-out_*1.570796*step(.5,b.y); return; }
  if(b.x==3.) return; bool all_=b.x==5.; if(!all_&&r<ranks-${BRACE.rear}.) return; if(!all_) k-=${BRACE.lane.toFixed(1)}*b.y; if(b.y>.15+.5*own) turn=-3.1; }`;

/**
 * Those who face the horsemen level and fire: at 25 to 30 paces when they charge, or when the battle says so (u.brace.due, .foe) at those who
 * hang about. The battle's own volleys for them have no notice, so the moment is reckoned here from how fast they come.
 */
export function answer(s, t) {
  const { u, guns, grid, turn } = s,
    b = u.brace,
    on = s.foe?.type === 'horse' && s.foe.state === 'charging' ? s.foe : null,
    late = b?.foe && b.due > t && b.due - t < 3 ? b.foe : null,
    foe = on ?? late;
  if (!turn || !foe || (!s.brace && !s.boxed)) {
    if (s.aims) {
      // they have turned away: recover your arms
      for (const i of grid) if (i >= 0 && guns.free[i] && !guns.shot[i]) guns.pull[i] = -1;
      s.aims = 0;
    }
    return;
  }
  for (const i of grid) {
    if (i < 0 || s.pike?.[i] || guns.pull[i] > 0 || guns.work[i] >= 0 || s.v[i] > 0.5) continue;
    const row = s.rank[i] - (s.boxed ? 1 : 0),
      dx = foe.x - s.px[i],
      dz = foe.z - s.pz[i];
    if (row > (on ? 2 : 0) || row < 0 || abs(turn[i]) < 0.8 || abs(wrap(atan2(dx, dz) - s.h - turn[i])) > BRACE.sees)
      continue;
    const when = on ? (hypot(dx, dz) - BRACE.paces - (foe.w ?? 0) * 0.1) / max(4, foe.speed || 8) : b.due - t;
    if (when > 3.2) continue;
    guns.pull[i] = t + max(1.7, when) + ((s.seed[i] * 577) % 1) * 0.4;
    guns.stance[i] = on ? 2 - row : 0;
    guns.shot[i] = 0;
    guns.free[i] = 1;
    s.aims = 1;
  }
}
