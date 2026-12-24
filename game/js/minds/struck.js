// How a man or a horse goes down: which way, how far he is carried, and where it hit him. A cannonball goes straight through a man, so it
// gives him little of its own speed: he is knocked down where he stands, a step or two along its way, and never sails through the air.
// Musket balls and case shot do not carry anybody. A horse shot at the gallop goes down with all the speed it had.
import { C } from '../content/clips.js';
import { atan2, cos, hypot, max, min, sin, wrap } from '../core/maths.js';
import { keepOut } from '../field/obstacles.js';

const { PI, random } = Math; // looks only
export const BLOW = {
  // a ball of 3 to 8 pounds loses about a fifth of its way in a man of 65 kg: 0.2 x 3 kg x 250 m/s / 65 kg
  gives: 0.0095, // speed he gets for each metre a second of the ball
  most: 2.6, // metres a second
  spent: 45, // metres a second: a slower ball hops or rolls, and takes his legs
  head: 0.1, // share of the hits in the head, and
  legs: 0.45, // in the legs; the rest in the body
  heavy: 0.16, // what a horse gets of the speed a man would
  haunch: 0.4, // share of the horses struck in the quarters
  drag: 5.5, // metres a second lost each second by a body on grass
  turns: 0.22, // seconds in which the blow turns him
  joins: 0.12, // seconds from what he was doing into the fall
  gallop: 3.2, // metres a second above which a horse goes down head first
};

/** Was he struck by a whole cannonball, not by case shot or a flying stone? */
export const byBall = hit => !!hit && !hit.case && !hit.stone;

/**
 * Settles how body b goes down. hit: the cannonball (js/shots.js) or null; v: the speed at which he was going; h: the way he faced;
 * lives: he is only wounded, and so must come to lie on his back.
 */
export function goesDown(b, hit, { h, v = 0, lives = false, solid = null }) {
  const horse = b.figure === 'horse',
    ball = byBall(hit);
  let vx = 0,
    vz = 0;
  if (horse && v > BLOW.gallop) {
    Object.assign(b, { clip: C.hTumble, h: h + (random() - 0.5) * 0.3 });
    vx = sin(h) * v * 0.8;
    vz = cos(h) * v * 0.8;
  }
  if (ball) {
    const from = wrap(hit.h - h), // 0: it came from behind him; half a turn: in his face; positive: towards his left
      push = min(BLOW.most, hit.v * BLOW.gives) * (0.75 + 0.5 * random()) * (horse ? BLOW.heavy : 1);
    if (horse) {
      if (v <= BLOW.gallop) b.clip = random() < BLOW.haunch ? C.hHaunch : C.hDie;
    } else if (carried(b, hit, from, h, lives)) {
      vx += sin(hit.h) * push;
      vz += cos(hit.h) * push;
    }
  }
  const go = hypot(vx, vz);
  if (go > 0.1)
    b.slide = {
      x: vx / go,
      z: vz / go,
      v: go,
      near: go > 2.6 && solid ? solid.near(b.x, b.z, atan2(vx, vz), 2, go, 0.8) : null,
    };
}

/** A man on foot: how he falls. Returns whether the ball carries him along. */
function carried(b, hit, from, h, lives) {
  const where = lives ? (b.where === 'leg' ? 1 : 0) : hit.v < BLOW.spent ? 1 : random();
  if (where < BLOW.head && !lives) {
    b.clip = random() < 0.6 ? C.dieDrop : C.dieKnees; // all at once, where he stands
    b.where = 'head';
    b.h = h;
    return false;
  }
  const legs = where >= 1 - BLOW.legs,
    front = Math.abs(from) > PI * 0.7,
    back = Math.abs(from) < PI * 0.3;
  b.from = h;
  if (!lives) b.where = legs ? 'leg' : 'chest';
  if (legs) {
    // his feet go with the ball, and he falls the other way
    if (front && !lives) [b.clip, b.h] = [C.knockFront, hit.h + PI];
    else if (front || back) [b.clip, b.h] = [C.knockBack, back ? hit.h : h + (random() - 0.5) * 0.8];
    else [b.clip, b.h] = lives || from > 0 ? [C.knockBack, h - from * 0.3] : [C.knockSide, hit.h + PI / 2];
    return false;
  }
  if (back && !lives) [b.clip, b.h] = [C.knockFront, hit.h];
  else if (front || lives || from < 0) [b.clip, b.h] = [C.knockBack, hit.h + PI];
  else [b.clip, b.h] = [C.knockSide, hit.h - PI / 2];
  b.h += (random() - 0.5) * 0.5;
  return true;
}

/** The body's next moment. Returns the way he faces and how much is left of what he was doing. */
export function moves(b, dt) {
  const { slide: o } = b;
  if (o) {
    const at = [b.x + o.x * o.v * dt, b.z + o.z * o.v * dt];
    if (o.near?.solid.length) keepOut(o.near, at, 0.8);
    [b.x, b.z] = at;
    o.v -= BLOW.drag * (b.figure === 'horse' ? 0.75 : 1) * dt;
    if (o.v <= 0) b.slide = null;
  }
  const k = b.from === undefined ? 1 : min(1, b.t / BLOW.turns);
  return {
    h: k < 1 ? b.from + wrap(b.h - b.from) * k : b.h,
    bl: b.was === undefined ? 0 : max(0, 1 - b.t / BLOW.joins),
  };
}
