// Point at troops and a small slip of paper says who they are. It only tells: nothing can be ordered from it.
import { abs, cos, max, min, round, sin } from '../core/maths.js';
import { divisions, extent } from '../field/shape.js';
import { SETTINGS } from '../field/troops.js';

const REACH = 2600, // metres; from further off the map is shown, which has its own names
  EDGE = 5, // metres round a unit that still count as pointing at it
  EVERY = 120; // milliseconds between looks
const SIDES = [
  { name: 'French', ink: 'var(--us, #2f5b94)' },
  { name: 'Allied', ink: 'var(--them, #a8321f)' },
];
const STATES = {
  steady: 'standing',
  moving: 'on the march',
  firing: 'firing',
  melee: 'fighting hand to hand',
  broken: 'broken and running',
};

export class Slip {
  /** view: the Film. */
  constructor(view) {
    this.view = view;
    this.last = 0;
    const e = (this.el = document.createElement('div'));
    e.setAttribute('role', 'status');
    e.style.cssText =
      'position:fixed;left:0;top:0;z-index:5;pointer-events:none;visibility:hidden;max-width:300px;padding:5px 11px 6px;' +
      'background:var(--paper, #e9e0c9);color:var(--ink, #241a12);border-left:5px solid;border-radius:2px;' +
      "box-shadow:0 1px 5px #0007;font:500 15px/1.25 var(--gara, 'EB Garamond', Georgia, serif)";
    this.name = e.appendChild(document.createElement('div'));
    this.name.style.cssText = "font:400 18px/1.15 var(--fell, 'IM Fell DW Pica', Georgia, serif)";
    this.text = e.appendChild(document.createElement('div'));
    document.body.append(e);
    const at = q => {
      this.at = q.target instanceof HTMLCanvasElement && !q.buttons ? [q.clientX, q.clientY] : null;
    };
    addEventListener('pointermove', at);
    addEventListener('pointerup', at);
    document.addEventListener('pointerleave', () => (this.at = null));
  }

  /** c: the map's camera(). d: metres from the eye to the place looked at. */
  frame(c, d, seen) {
    const now = performance.now();
    if (now - this.last > EVERY || !this.at) {
      this.last = now;
      this.unit = this.at && d < REACH ? this.find(c, seen) : null;
      if (this.unit) this.write(this.unit);
    }
    const { el, unit: u } = this;
    el.style.visibility = u ? 'visible' : 'hidden';
    if (!u) return;
    // above the middle of the unit, or above the pointer if that is out of the picture
    const [x, y] = this.spot(c, u) ?? this.at,
      w = el.offsetWidth,
      h = el.offsetHeight;
    el.style.transform = `translate(${round(max(6, min(c.w - w - 6, x - w / 2)))}px,${round(max(52, min(c.h - h - 6, y - h - 12)))}px)`;
  }

  write(u) {
    const side = SIDES[u.side],
      // many have no name that we know: 'Squadron, squadron 10'
      name = u.name.replace(/^(?:Squadron|Battalion|Guns), (.)/, (_, first) => first.toUpperCase()),
      // what the map's battle says it is about, for the player's own side; what the enemy means to do he has to guess
      doing = (!u.side && u.why) || (STATES[u.state] ?? u.state),
      text = `${side.name}. ${round(u.men)} ${u.type === 'gun' ? 'gunners' : u.type === 'horse' ? 'riders' : 'men'}${
        u.men < u.men0 - 0.5 ? ` left of ${u.men0}` : ''
      }, ${doing}.`;
    if (this.name.textContent !== name) this.name.textContent = name;
    if (this.text.textContent !== text) this.text.textContent = text;
    this.el.style.borderColor = side.ink;
    this.text.style.color = side.ink;
  }

  /** Where on the screen the air above the unit's middle is. */
  spot(c, u) {
    const p = [u.x - c.eye[0], this.view.height(u.x, u.z) + 4 - c.eye[1], u.z - c.eye[2]],
      dot = a => a[0] * p[0] + a[1] * p[1] + a[2] * p[2],
      z = dot(c.f);
    if (z < 1) return null;
    const x = c.w / 2 + (dot(c.r) / z) * c.k,
      y = c.h / 2 - (dot(c.u) / z) * c.k;
    return x > 0 && y > 0 && x < c.w && y < c.h ? [x, y] : null;
  }

  /** The first unit that a line from the eye through the pointer meets at the height of a man. */
  find(c, seen) {
    const a = (this.at[0] - c.w / 2) / c.k,
      b = (c.h / 2 - this.at[1]) / c.k,
      ray = [0, 1, 2].map(i => c.f[i] + c.r[i] * a + c.u[i] * b),
      list = this.view.B.units.filter(u => u.state !== 'gone' && u.men > 0 && seen(u));
    for (let t = 2; t < 9000; t += max(0.6, t * 0.012)) {
      const x = c.eye[0] + ray[0] * t,
        y = c.eye[1] + ray[1] * t,
        z = c.eye[2] + ray[2] * t,
        above = y - this.view.height(x, z),
        tall = max(3, t * 0.006); // far off, a line of men is hard to hit
      if (above > tall) continue;
      for (const u of list) if (this.within(u, x, z, max(EDGE, t * 0.008))) return u;
      if (above < 0) return null;
    }
    return null;
  }

  within(u, x, z, edge) {
    const dx = x - u.x,
      dz = z - u.z,
      form = SETTINGS[u.type],
      deep = form ? extent(Math.ceil(u.men0 / form.ranks), divisions(u), form)[1] : 8;
    return abs(dx * cos(u.h) - dz * sin(u.h)) < u.w / 2 + edge && abs(dx * sin(u.h) + dz * cos(u.h)) < deep + edge;
  }
}
