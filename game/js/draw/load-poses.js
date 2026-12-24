// How a man loads, step by step, and what is in his hands at each step. Postures, order and the way of the ramrod: Giffart, L'Art
// Militaire François (1697), figs 22 to 52. That book is a drill without shot, so ball and wad come from Chandler, p. 76: a ball
// from the pouch, a wad from the hat. The French carry two powder flasks, a large one for the barrel (fourniment) and a small one
// for the pan (poulverin), as he draws them. The Allies take one charge at a time from a bandolier and the ball from
// the mouth (Ordre op de handelinge van musquet en pieck, The Hague 1681, p. 11);
// they and open its lid with their
// teeth (Chandler, pp. 76 and 93). Ours: which of the Allies still did so in 1690, and how long each step takes.
import { LOCK, flat, V } from './pose.js';

// Muzzle up to the left, the lock at the right hip (figs 22 to 28).
export const PORT = {
  ch: [0, -0.12, 0],
  w: [-0.13, 1.04, 0.2],
  d: [0.66, 0.7, 0.2],
  hl: 0.3,
  hr: -0.1,
  // feet well apart, as in every figure of Giffart's
  fl: [0.2, 0.07, 0.15],
  fr: [-0.2, 0.07, -0.08],
};
// Laid flat across the body to prime (figs 36 and 37).
export const LEVEL = {
  ch: [0.05, 0, 0],
  hd: [0.55, -0.1],
  w: [-0.02, 1.0, 0.27],
  d: [0.96, 0.06, 0.2],
  hl: 0.3,
  hr: -0.04,
  fl: PORT.fl,
  fr: PORT.fr,
};
// The lock before his mouth, to blow the pan clean (figs 34 and 38).
const MOUTH = { ...PORT, w: [-0.07, 1.42, 0.25], hd: [0.12, 0], hr: -0.1 };
const LIPS = [-0.02, 1.5, 0.26];
// Butt back past the sword, muzzle before the right shoulder, right foot forward, to charge (figs 39 to 52).
export const CAST = {
  root: [-0.02, 0.9, -0.02],
  ch: [0.08, 0.1, 0],
  hd: [0.2, -0.7],
  w: [0.365, 0.615, 0.06],
  d: [-0.6, 0.74, 0.3],
  hl: 0.4,
  hr: 1.08,
  fl: [0.21, 0.07, -0.27],
  fr: PORT.fr,
};
// Between the two only the left foot moves, and it is lifted.
const STEP = {
  ...CAST,
  w: [0.12, 0.83, 0.16],
  d: [0.05, 0.98, 0.25],
  hr: -0.05,
  hl: 0.35,
  fl: [0.21, 0.15, -0.08],
  hd: [0.2, -0.2],
};
// The same with the muzzle close before the breast: a charge hangs on a short cord.
const NEAR = { ...CAST, w: [0.45, 0.6, 0.1], d: [-0.56, 0.78, 0.28], hl: 0.4 };

const HAT = [-0.13, 1.72, 0.12],
  MINOR = [-0.23, 0.88, 0.12], // the small flask at his right hip, the large one below it, the pouch
  MAJOR = [-0.25, 0.86, 0.06],
  POUCH = [-0.2, 0.98, 0.1],
  BREAST = [-0.03, 1.17, 0.21],
  LONG = 1.03, // the ramrod
  MUZZLE = 1.12;
const axes = p => {
  const D = V(...p.d).normalize(),
    X = V(0, 1, 0).cross(D).normalize();
  return [X, D.clone().cross(X), D];
};
/** A place by the musket: along it from the lock, above it, to its left. */
export function by(p, along, up = -0.02, left = 0) {
  const [X, Y, D] = axes(p);
  return V(...p.w)
    .addScaledVector(D, along)
    .addScaledVector(Y, up)
    .addScaledVector(X, left)
    .toArray();
}
const back = p => p.d.map(v => -v);
// Where the moving parts of the lock are: the jaws of the serpentine, the upper jaw of the cock.
const part = ({ at, turn }, k, [, up, along]) => {
  const a = turn(k);
  return [at[2] + up * Math.sin(a) + along * Math.cos(a), at[1] + up * Math.cos(a) - along * Math.sin(a), at[0]];
};
const jaws = (p, k = 1) =>
  by(
    p,
    ...part(
      LOCK.serpentine,
      k,
      LOCK.jaws.map((v, i) => v - LOCK.serpentine.at[i]),
    ),
  );
const flintAt = (p, k) => by(p, ...part(LOCK.cock, k, [0, 0.06, -0.004]));
// The states of the lock: serpentine, pan cover, cock, steel. See flat() in pose.js.
const FIRED = [1, 1, 0, 1],
  OPENED = [1, 1, 0.5, 1],
  SHUT = [1, 0, 0.5, 0],
  TRIED = [0, 0, 0.5, 0],
  COCKED = [1, 0, 1, 0];
// Thick end down the barrel, 'deep' from the lock; his hand 'grip' from the lock.
const inside = (deep, grip, o = {}) => ({
  ...CAST,
  free: 1,
  at: by(CAST, deep + LONG, 0.012),
  to: back(CAST),
  hr: by(CAST, grip, 0.012),
  ...o,
});
// In its place under the barrel, drawn out by 'out'.
const under = (out, grip, o = {}) => ({ ...CAST, rod: [0, 0.07 + out], hr: grip, ...o });
// Held in the hand alone: where the hand is, which way it points, how far the hand is from the end that points.
const held = (hand, to, grip, o = {}) => {
  const n = Math.hypot(...to);
  return { ...CAST, free: 1, to, at: hand.map((v, i) => v - (to[i] / n) * (LONG - grip)), hr: hand, ...o };
};
const FAR = [-0.62, 1.42, 0.28],
  SIDE = [-0.21, 1.1, 0.26],
  CHEST = { hd: [0.3, -0.9] }; // eyes on the muzzle

const AIM = { w: [-0.1, 1.36, 0.4], d: [0.02, 0, 1], root: [0, 0.92, 0], ch: [0.03, -0.7, 0], hd: [0.06, 0.62], fl: [0.13, 0.07, 0.2], fr: [-0.14, 0.07, -0.2], hl: 0.2, hr: -0.07, elb: 0.9 }, // prettier-ignore
  READY = { ch: [0, -0.12, 0], w: [-0.06, 1.2, 0.24], d: [0.1, 0.97, 0.2], hl: 0.12, hr: -0.1 },
  DOWN = { hd: [0.5, -0.35] }, // eyes on the lock
  MATCH = { cord: [1, 0], pin: 1 }, // the match between thumb and finger
  AT_COCK = { ...PORT, ...DOWN, hr: jaws(PORT), tip: back(PORT), pin: 1 },
  AT_LEFT = { ...PORT, hr: by(PORT, 0.29, 0.05, -0.04), tip: [0.3, 0.2, 0.9], pin: 1, hd: [0.4, 0.15] };

export const PAN = by(PORT, 0.02, 0.05, -0.03); // two fingers on the pan, against sparks (fig. 27)

// Parts of the drill. go(seconds, pose at their end, what happens then: [take, put or sound, its name]).
const matchOut = go => {
  go(1.2, { ...AT_COCK, cord: [0, 1] }, ['now', 'takes the burning match out of the lock, away from the powder']); // prenez la mesche
  go(0.4, { ...AT_COCK, ...MATCH });
  go(1.3, { ...AT_LEFT, ...MATCH }); // mettez la mesche en son lieu
  go(0.4, AT_LEFT);
};
const matchIn = go => {
  const blow = { ...PORT, hr: [-0.05, 1.49, 0.33], tip: [0.35, 0.9, -0.1], hd: [0.12, -0.1] },
    cord = [0, 1];
  go(1, AT_LEFT, ['now', 'blows on his match and fits it back into the lock']);
  go(0.3, { ...AT_LEFT, ...MATCH });
  go(1.1, { ...blow, ...MATCH }, ['sound', 'blow']); // soufflez la mesche, a foot from his mouth
  go(0.8, { ...blow, hd: [0.2, -0.1], ...MATCH });
  go(1.1, { ...AT_COCK, ...MATCH }, ['sound', 'pan']); // mettez-la sur le serpentin
  go(0.3, { ...AT_COCK, cord });
  go.lock = TRIED;
  go(0.7, { ...AT_COCK, hr: jaws(PORT, 0), cord }); // compassez: does the coal meet the pan?
  go.lock = SHUT;
  go(0.6, { ...AT_COCK, cord });
  go(0.6, { ...PORT, ...DOWN, hr: PAN, cord }); // two fingers on the pan, against sparks
};
const cockFlint = go => {
  go(0.9, { ...PORT, ...DOWN, hr: flintAt(PORT, 0.5), tip: back(PORT), pin: 1 }, ['now', 'cocks the flint']);
  go.lock = COCKED;
  go(0.5, { ...PORT, ...DOWN, hr: flintAt(PORT, 1), tip: back(PORT), pin: 1 }, ['sound', 'cock']);
};
const blowPan = go => {
  go(1.1, MOUTH, ['sound', 'blow'], ['now', 'blows stray powder and sparks out of the pan']);
  go(0.9, { ...MOUTH, hd: [0.18, 0] });
};
const prime = go => {
  const hip = { hr: MINOR, tip: [0, 1, 0.1] },
    over = up => ({ ...LEVEL, hr: by(LEVEL, 0.026, up, -0.03), tip: [0.15, -1, 0] });
  go(
    1.3,
    { ...PORT, ...hip, hd: [0.15, -0.2] },
    ['take', 'horn'],
    ['sound', 'reach'],
    ['now', 'puts fine powder in the pan and shuts it'],
  ); // prenez le poulverin
  go(0.4, { ...PORT, ...hip, hd: [0.15, -0.2] });
  go(1, { ...LEVEL, hr: [-0.1, 1.12, 0.38], tip: [0.8, 0.3, -0.3] });
  go(0.7, over(0.075), ['sound', 'pour', 0.4]); // amorcez
  go(0.6, over(0.066));
  go(0.6, over(0.08));
  go(0.6, { ...LEVEL, hr: [-0.12, 1.12, 0.36], tip: [0.8, 0.3, -0.3] });
  go(1.1, { ...LEVEL, ...hip }, ['put', 'horn']);
  go(1.1, { ...LEVEL, hr: by(LEVEL, 0.08, 0.07, -0.04) });
  go.lock = SHUT;
  go(0.4, { ...LEVEL, hr: by(LEVEL, 0.03, 0.05, -0.04) }, ['sound', 'pan']); // fermez le bassinet
  go(0.6, { ...LEVEL, hr: by(LEVEL, -0.06, 0.09, -0.03) }); // and a tap behind it
  go(0.3, { ...LEVEL, hr: by(LEVEL, -0.06, 0.04, -0.03) });
};

/** A misfire: the charge is still in the barrel. He waits, clears the touch-hole with his pricker and primes afresh. The order is ours. */
function clear({ match }, go) {
  go.lock = FIRED;
  const cord = match ? [0, 1] : [0, 0],
    belt = { hr: [-0.06, 1.0, 0.2], tip: [0, -1, 0.2], pin: 1 },
    prick = up => ({ ...LEVEL, hr: by(LEVEL, 0.02, up, -0.05), tip: [0.5, -0.8, 0], pin: 1 });
  go(0, { ...AIM, cord });
  go(1.6, { ...AIM, cord }, ['now', 'has had a misfire: he waits, for it may still go off']); // it may yet go off
  go(1.5, { ...PORT, cord }, ['sound', 'gear']);
  if (match) matchOut(go);
  else {
    go.lock = OPENED;
    go(0.8, { ...PORT, ...DOWN, hr: flintAt(PORT, 0.5), tip: back(PORT), pin: 1 }, ['sound', 'pan']);
  }
  go(
    0.9,
    { ...PORT, ...belt, hd: [0.3, 0] },
    ['take', 'pricker'],
    ['now', 'clears the touch-hole with a needle after a misfire'],
  );
  go(0.9, prick(0.15));
  for (const up of [0.09, 0.14, 0.085, 0.14]) go(0.4, prick(up), ...(up < 0.1 ? [['sound', 'pan']] : []));
  go(0.8, { ...LEVEL, ...belt }, ['put', 'pricker']);
  go(0.7, { ...PORT, hr: -0.1 });
  blowPan(go);
  prime(go);
  if (match) matchIn(go);
  else cockFlint(go);
  go(0.6, { ...PORT, hr: PAN, cord });
}

/**
 * "Charge Breast high, the palm of your hand open against the Butt-end, and your left elbow under", the left toe pointing with the weapon, the
 * right foot fallen back, the body yielded forwards: An Abridgement of the English Military Discipline (1690), for the pike; it gives the
 * same word, Charge, for the musket with the dagger in it. Giffart holds pike and esponton so too (figs 8 and 78). At the hip it came later.
 */
export const CHARGE = {
  root: [0, 0.86, 0],
  rot: [0, -0.3, 0],
  ch: [0.08, -0.72, 0],
  hd: [0.04, 0.95],
  w: [-0.24, 1.27, 0.08],
  d: [0.11, 0.02, 1],
  hl: 0.2,
  hr: -0.41,
  gr: 0.35,
  fl: [0.09, 0.07, 0.3],
  fr: [-0.15, 0.07, -0.36],
};
/** The plug bayonet, from its sheath on the belt to the mouth of the barrel (figs 53 to 55). */
function fix(arms, go) {
  const belt = { ...CAST, ch: [0.12, 0.1, 0], hd: [0.35, 0.35], hr: [0.13, 0.99, 0.19], tip: [0.25, -1, -0.15] };
  go(0, READY);
  go(1.3, belt, ['sound', 'gear'], ['now', 'draws his bayonet']);
  go(0.2, belt, ['take', 'bayonet']);
  go(0.6, { ...belt, hr: [0.06, 1.2, 0.27] }, ['sound', 'steel']); // tirez la bayonnette
  go(0.9, { ...CAST, ...CHEST, hr: by(CAST, MUZZLE + 0.2, 0.012), tip: CAST.d }, [
    'now',
    'pushes the bayonet into the mouth of his barrel, so he can no longer fire',
  ]); // haut la bayonnette
  go(0.5, { ...CAST, ...CHEST, hr: by(CAST, MUZZLE + 0.08, 0.012), tip: CAST.d }, ['sound', 'plug']);
  go(
    0.3,
    { ...CAST, ...CHEST, hr: by(CAST, MUZZLE + 0.06, 0.012), tip: CAST.d },
    ['put', 'bayonet'],
    ['sound', 'plug'],
  );
  go(0.3, { ...CAST, hr: MUZZLE + 0.04 });
  go(1.3, CHARGE);
}

function load({ match, charges }, go) {
  go.lock = FIRED;
  const cord = match ? [0, 1] : [0, 0];
  go(0, { ...AIM, cord });
  go(2, { ...PORT, cord }, ['sound', 'gear'], ['now', 'has fired and brings his musket down']); // retirez vos armes
  if (match) matchOut(go);
  else {
    go(0.7, { ...PORT, ...DOWN, hr: flintAt(PORT, 0), tip: back(PORT), pin: 1 });
    go.lock = OPENED;
    go(0.5, { ...PORT, ...DOWN, hr: flintAt(PORT, 0.5), tip: back(PORT), pin: 1 }, ['sound', 'pan']); // to the half; the pan is still open
    go(0.3, { ...PORT, ...DOWN, hr: flintAt(PORT, 0.5), tip: back(PORT), pin: 1 });
  }
  go(1, { ...PORT, hr: -0.1 });
  blowPan(go); // soufflez dans le bassinet
  prime(go);
  go(1.2, MOUTH, ['sound', 'blow']);
  go(0.8, { ...MOUTH, hd: [0.18, 0] });
  // ---- charge ----
  go(0.8, STEP, ['sound', 'gear'], ['now', 'swings the musket down to load it from the mouth']); // passez le mousquet du costé de l'épée
  go(1, CAST);
  if (charges) {
    go(
      1.2,
      { ...NEAR, hr: BREAST, tip: [0, 1, 0], hd: [0.45, -0.1] },
      ['take', 'charge'],
      ['sound', 'reach'],
      ['now', 'opens one of the wooden charges on his belt and pours the powder down the barrel'],
    );
    go(1, { ...NEAR, hr: [-0.03, 1.47, 0.24], tip: [0.1, 0.5, -0.8], hd: [0.2, 0] });
    go(0.6, { ...NEAR, hr: [-0.05, 1.45, 0.27], tip: [0.1, 0.5, -0.8], hd: [0, 0.1] });
    go(0.9, { ...NEAR, hr: by(NEAR, MUZZLE + 0.06, 0.09), tip: [0.5, 0.3, -0.6], hd: [0.4, -0.7] });
    go(0.6, { ...NEAR, hr: by(NEAR, MUZZLE + 0.07, 0.015), tip: back(NEAR), hd: [0.4, -0.7] }, ['sound', 'pour']);
    go(2.4, { ...NEAR, hr: by(NEAR, MUZZLE + 0.075, 0.015), tip: back(NEAR), hd: [0.45, -0.7] });
    go(0.9, { ...NEAR, hr: BREAST, tip: [0, 1, 0], hd: [0.3, -0.1] }, ['put', 'charge']);
  } else {
    const spout = { ...CAST, tip: back(CAST), ...CHEST };
    go(
      1.4,
      { ...CAST, hr: MAJOR, tip: [0, 1, 0.15], hd: [0.1, -0.3] },
      ['take', 'flask'],
      ['sound', 'reach'],
      ['now', 'pours powder from his flask down the barrel'],
    ); // prenez le fourniment
    go(0.3, { ...CAST, hr: MAJOR, tip: [0, 1, 0.15], hd: [0.1, -0.3] });
    go(1.2, { ...CAST, hr: by(CAST, MUZZLE + 0.04, 0.02, -0.16), tip: [0.7, 0.2, 0.3], ...CHEST }); // portez le fourniment au canon
    go(0.8, { ...spout, hr: by(CAST, MUZZLE + 0.09, 0.0125) }, ['sound', 'pour']);
    go(2.6, { ...spout, hr: by(CAST, MUZZLE + 0.08, 0.0125), hd: [0.35, -0.95] }); // laissez tomber la poudre
    go(0.7, { ...CAST, hr: by(CAST, MUZZLE + 0.04, 0.02, -0.16), tip: [0.7, 0.2, 0.3], ...CHEST });
    go(1, { ...CAST, hr: MAJOR, tip: [0, 1, 0.15], hd: [0.1, -0.3] }, ['put', 'flask']); // remettez-le en son lieu
  }
  if (charges) {
    go(0.9, { ...CAST, hr: LIPS, hd: [0.12, -0.1], tip: [0, 0.2, -1], pin: 1 }, [
      'now',
      'takes a lead ball out of his mouth, where he keeps some ready',
    ]); // the ball from his mouth (Ordre, 1681)
    go(0.4, { ...CAST, hr: LIPS, hd: [0.02, -0.1], tip: [0, 0.2, -1], pin: 1 }, ['take', 'ball']);
  } else {
    go(
      0.9,
      { ...CAST, hr: POUCH, hd: [0.3, -0.25] },
      ['sound', 'reach'],
      ['now', 'takes a lead ball from his pouch and drops it in'],
    );
    go(0.7, { ...CAST, hr: [-0.2, 0.95, 0.07], hd: [0.3, -0.25], pin: 1 }, ['take', 'ball']);
  }
  go(1.1, { ...CAST, hr: by(CAST, MUZZLE + 0.05, 0.03), tip: back(CAST), pin: 1, ...CHEST });
  go(
    0.4,
    { ...CAST, hr: by(CAST, MUZZLE + 0.012, 0.0125), tip: back(CAST), pin: 1, ...CHEST },
    ['put', 'ball'],
    ['sound', 'ball'],
  );
  go(
    1.1,
    { ...CAST, hr: HAT, tip: [0, 1, 0], pin: 1, hd: [0.15, -0.1] },
    ['take', 'wad'],
    ['sound', 'reach'],
    ['now', 'takes a wad from under his hat to hold the ball down'],
  );
  go(1.1, { ...CAST, hr: by(CAST, MUZZLE + 0.06, 0.0125), tip: back(CAST), pin: 1, ...CHEST });
  go(0.4, { ...CAST, hr: by(CAST, MUZZLE + 0.012, 0.0125), tip: back(CAST), pin: 1, ...CHEST }, ['put', 'wad']);
  // ---- ram ----
  go(0.6, under(0, 1.09, CHEST), ['now', 'pulls out his wooden ramrod']);
  go(0.7, under(0.31, 1.4, CHEST)); // tirez la baguette
  go(0.4, under(0.31, 1.1, CHEST));
  go(0.7, under(0.62, 1.41, CHEST), ['sound', 'draw']);
  go(0.4, under(0.62, 1.14, CHEST));
  go(0.6, under(0.88, 1.4, CHEST));
  go(0.9, held(FAR, [-1, 0.02, 0.1], 0.3, CHEST));
  go(0.8, held(FAR, [-0.05, -1, 0], 0.4, CHEST)); // haut la baguette
  go(0.9, held(SIDE, back(CAST), 0.4)); // raccourcissez
  go(0.5, held([-0.17, 1.0, 0.22], back(CAST), 0.1));
  go(0.9, inside(MUZZLE + 0.01, 1.24, CHEST), ['now', 'rams powder, ball and wad home']); // mettez la baguette dans le canon
  for (const deep of [0.8, 0.48]) {
    go(0.3, inside(deep + 0.32, 1.42, CHEST));
    go(0.45, inside(deep, 1.12, CHEST));
  }
  go(0.3, inside(0.48, 1.42));
  go(0.5, inside(0.17, 1.13), ['sound', 'ram']);
  for (let k = 0; k < 3; k++) {
    go(0.6, inside(0.45, 1.42, { ch: [0.02, 0.28, 0.05] })); // bourrez: a foot out, three times
    go(0.45, inside(k > 1 ? 0.14 : 0.15, 1.12, { ch: [0.13, 0.26, -0.03] }), ['sound', 'ram']);
  }
  go(0.6, inside(0.44, 1.42, CHEST));
  go(0.3, inside(0.44, 1.12, CHEST));
  go(0.5, inside(0.76, 1.43, CHEST), ['now', 'draws the ramrod out and puts it back under the barrel']); // retirez la baguette
  go(0.3, inside(0.76, 1.14, CHEST));
  go(0.5, inside(1.06, 1.43, CHEST));
  go(0.9, held(FAR, [1, -0.02, -0.1], 0.72, CHEST));
  go(0.8, held(FAR, [0.05, 1, 0], 0.62, CHEST));
  go(0.9, held(SIDE, CAST.d, 0.62)); // raccourcissez
  go(0.5, held([-0.17, 1.02, 0.22], CAST.d, 0.9));
  go(0.9, under(1.0, 1.2, CHEST)); // remettez la baguette en son lieu
  go(0.3, under(1.0, 1.42, CHEST));
  go(0.4, under(0.68, 1.12, CHEST));
  go(0.3, under(0.68, 1.42, CHEST));
  go(0.4, under(0.37, 1.12, CHEST));
  go(0.3, under(0.37, 1.42, CHEST));
  go(0.4, under(0, 1.1, CHEST), ['sound', 'home']);
  // ---- make ready ----
  go(0.8, STEP, ['sound', 'gear'], ['now', 'brings his loaded musket up']);
  go(0.9, PORT);
  if (match) matchIn(go);
  else cockFlint(go);
  go(0.6, { ...PORT, hr: PAN, cord });
}

// The drill goes by "temps": a quick movement, then a moment's rest. The times above are generous; PACE brings them to those of a
// trained man, about 40 s for a matchlock. One shot a minute (Chandler, p. 76) leaves him the rest for waiting, aiming and orders.
const PACE = 0.62;
const gap = (a, b, k) => Math.hypot(a[k] - b[k], a[k + 1] - b[k + 1], a[k + 2] - b[k + 2]);

/** Name of a clip: { keys: [[share of the time, pose]], sounds: [[share, name]], has: [[from, to, thing]], steps: [[from, what he does]] }. */
export const LOADING = Object.fromEntries(
  [
    ['reloadMatch', load, { match: true }],
    ['reloadFlint', load, {}],
    ['reloadMatchB', load, { match: true, charges: true }],
    ['reloadFlintB', load, { charges: true }],
    ['clearMatch', clear, { match: true }],
    ['clearFlint', clear, {}],
    ['fixBayonet', fix, {}],
  ].map(([name, how, arms]) => {
    const list = [];
    const go = (s, pose, ...happens) => list.push([s, { lock: go.lock, ...pose }, happens]);
    go.lock = SHUT;
    how(arms, go);
    const out = { keys: [], sounds: [], has: [], steps: [], seconds: list.reduce((a, [s]) => a + s * PACE, 0) },
      share = t => t / out.seconds,
      taken = {};
    let t = 0,
      was = null;
    for (const [s, pose, happens] of list) {
      const now = flat(pose),
        step = s * PACE,
        far = was ? Math.max(gap(was, now, 17), gap(was, now, 25), gap(was, now, 30)) : 0, // musket, left hand, right hand
        moves = Math.min(step, 0.16 + 0.5 * far);
      was = now;
      out.keys.push([share(t + moves), pose]);
      if (step - moves > 0.05) out.keys.push([share(t + step), pose]);
      for (const [what, thing, loud = 1] of happens) {
        const at = share(t + moves);
        if (what === 'sound') out.sounds.push([at, thing, loud]);
        else if (what === 'now') out.steps.push([share(t), thing]);
        else if (what === 'take') taken[thing] = at;
        else out.has.push([taken[thing], at, thing]);
      }
      t += step;
    }
    return [name, out];
  }),
);
// Out again is the same backwards.
const { keys, has, seconds } = LOADING.fixBayonet,
  turn = list => list.map(([t, ...o]) => [1 - t, ...o]).reverse();
LOADING.drawBayonet = {
  keys: turn(keys),
  has: has.map(([a, b, thing]) => [1 - b, 1 - a, thing]),
  sounds: [
    [0.25, 'plug', 1],
    [0.7, 'steel', 1],
  ],
  steps: [[0, 'pulls the bayonet out of his barrel, so that he can fire again']],
  seconds,
};
