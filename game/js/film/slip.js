// Point at troops and a small slip of paper says who they are; close by, who that one man is. It only tells: nothing can be ordered from it.
import { abs, cos, hypot, max, min, round, sin } from '../core/maths.js';
import { divisions, extent } from '../field/shape.js';
import { SETTINGS } from '../field/troops.js';
import { doing } from './doing.js';
import { follow, manAt, onScreen, place, WHO } from './who.js';
import { tell } from './words.js';

const REACH = 2600, // metres; from further off the map is shown, which has its own names
  EDGE = 5, // metres round a unit that still count as pointing at it
  EVERY = 120, // milliseconds between looks
  READ = 700, // and between two sentences about the same man
  REST = 15000, // after so long without a movement of the pointer the picture is left alone
  NS = 'http://www.w3.org/2000/svg';
const set = (e, text) => {
  if (e.textContent !== text) e.textContent = text;
  e.hidden = !text;
};
const SIDES = [
  { name: 'French', ink: 'var(--us, #2f5b94)' },
  { name: 'Allied', ink: 'var(--them, #a8321f)' },
];

export class Slip {
  /** view: the Film. */
  constructor(view) {
    this.view = view;
    this.last = this.moved = this.told = 0;
    this.who = this.unit = null;
    const e = (this.el = document.createElement('div')),
      add = (css, to = e) => {
        const o = to.appendChild(document.createElement('div'));
        o.style.cssText = css;
        return o;
      },
      head = "font:400 18px/1.15 var(--fell, 'IM Fell DW Pica', Georgia, serif)";
    e.setAttribute('role', 'status');
    e.style.cssText =
      'position:fixed;left:0;top:0;z-index:5;pointer-events:none;visibility:hidden;width:max-content;max-width:min(330px,86vw);padding:6px 12px 8px;' +
      'background:var(--paper, #e9e0c9);color:var(--ink, #241a12);border-left:5px solid;border-radius:2px;' +
      "box-shadow:0 1px 5px #0007;font:500 15px/1.28 var(--gara, 'EB Garamond', Georgia, serif)";
    // the unit, and below it the one man
    this.troop = ['', '', 'margin-top:4px;font-style:italic', ''].map((css, k) => add(k ? css : head));
    const man = (this.man = add(''));
    this.name = add(head, man);
    this.text = add('', man);
    this.about = add('margin-top:4px', man);
    this.now = add('margin-top:4px;font-style:italic', man);
    this.hint = add('margin-top:5px;font-size:13px;opacity:.72', man);
    // a pen line from the slip to the man, as in the plates of the time
    const svg = (this.pen = document.createElementNS(NS, 'svg'));
    svg.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;visibility:hidden';
    this.lines = ['#241a12aa', '#fff3d2'].map((ink, k) => {
      const p = svg.appendChild(document.createElementNS(NS, 'path'));
      p.setAttribute('fill', 'none');
      p.setAttribute('stroke', ink);
      p.setAttribute('stroke-width', k ? 1.5 : 3.5);
      p.setAttribute('stroke-linecap', 'round');
      return p;
    });
    document.body.append(svg, e);

    const at = q => {
      const on = q.target instanceof HTMLCanvasElement;
      this.at = on && !q.buttons && q.pointerType !== 'touch' ? [q.clientX, q.clientY] : null;
      this.moved = performance.now();
    };
    addEventListener('pointermove', at);
    addEventListener('pointerdown', q => {
      this.down = q.target instanceof HTMLCanvasElement && !q.button ? [q.clientX, q.clientY, performance.now()] : null;
    });
    addEventListener('pointerup', q => {
      at(q);
      const { down, c } = this;
      this.down = null;
      // a click, or a touch: the slip stays with that man, wherever he goes, until one clicks beside him
      if (!down || !c || hypot(q.clientX - down[0], q.clientY - down[1]) > 7 || performance.now() - down[2] > 600)
        return;
      const had = this.held;
      this.held = manAt(this.view, c, [q.clientX, q.clientY], q.pointerType === 'touch' ? 14 : 0);
      if (this.held && !had) this.knows = true;
    });
    addEventListener('keydown', q => q.key === 'Escape' && (this.held = null));
    document.addEventListener('pointerleave', () => (this.at = null));
  }

  hide() {
    this.el.style.visibility = this.pen.style.visibility = 'hidden';
    this.held = this.who = this.unit = this.c = null;
    this.view.men.lit = null;
  }

  /** c: the map's camera(). d: metres from the eye to the place looked at. */
  frame(c, d, seen) {
    const now = performance.now(),
      { view } = this;
    this.c = c;
    if (this.held) this.held = follow(view, this.held);
    if (this.held) {
      const p = place(this.held);
      if (hypot(p.x - c.eye[0], p.z - c.eye[2]) > WHO.reach * 1.6) this.held = null;
    }
    if (now - this.last > EVERY || !this.at || this.held) {
      this.last = now;
      const points = this.at && d < REACH && now - this.moved < REST;
      this.who = this.held ?? (points ? manAt(view, c, this.at) : null);
      this.unit = points && !this.who ? this.find(c, seen) : null;
    } else if (this.who) this.who = follow(view, this.who);
    const { who, unit } = this;
    view.men.lit = who ? { ...place(who), seed: who.seed } : null;
    if (who) this.person(c, who, now);
    else if (unit) this.write(unit);
    this.el.style.visibility = who || unit ? 'visible' : 'hidden';
    this.pen.style.visibility = who ? 'visible' : 'hidden';
    if (!who) this.key = null;
    if (!unit) return;
    // above the middle of the unit, or above the pointer if that is out of the picture
    const [x, y] = this.spot(c, unit) ?? this.at,
      { offsetWidth: w, offsetHeight: h } = this.el;
    this.put(c, x - w / 2, y - h - 12);
  }

  put(c, x, y) {
    const { el } = this,
      X = round(max(6, min(c.w - el.offsetWidth - 6, x))),
      Y = round(max(52, min(c.h - el.offsetHeight - 6, y)));
    el.style.transform = `translate(${X}px,${Y}px)`;
    return [X, Y];
  }

  /** The slip about one man, beside him. */
  person(c, who, now) {
    const key = who.p ?? who.s.seed[who.i] + who.u.id;
    if (key !== this.key || who.is !== this.was || now - this.told > READ) {
      const w = tell(this.view, who);
      if (key !== this.key) this.met = (this.met ?? 0) + 1;
      Object.assign(this, { key, was: who.is, told: now });
      const { u } = who,
        whole = !!u && u.state !== 'gone' && u.men >= 1;
      this.unitPart(whole ? u : null);
      this.man.hidden = false;
      // a line between the two; if his unit is on the slip, he need not say which it is
      this.man.style.cssText = whole ? 'margin-top:7px;padding-top:6px;border-top:1px solid #241a1255' : '';
      set(this.name, w.title);
      set(this.text, whole ? '' : `${w.of}.`);
      set(this.about, w.about);
      set(this.now, w.now);
      this.el.style.borderColor = this.text.style.color = SIDES[w.side].ink;
      set(this.hint, this.knows || this.met > 6 ? '' : 'Click him, and this stays with him.');
    }
    const { x, z, tall } = place(who),
      y = this.view.height(x, z),
      foot = onScreen(c, x, y, z),
      head = onScreen(c, x, y + tall, z);
    if (!foot || !head) return void (this.el.style.visibility = this.pen.style.visibility = 'hidden');
    const [fx, fy, , k] = foot,
      [hx, hy] = head,
      { offsetWidth: w, offsetHeight: h } = this.el,
      wide = (tall > 2 ? 0.8 : tall < 1 ? 0.5 : 0.24) * k, // from his middle to where the line touches him
      gap = wide + 44,
      left = hx + gap + w > c.w - 6,
      [X, Y] = this.put(c, left ? hx - gap - w : hx + gap, hy - h * 0.6),
      side = left ? -1 : 1,
      ex = left ? X + w : X,
      tx = hx + side * wide,
      ty = hy + (fy - hy) * 0.2,
      ey = max(Y + 10, min(Y + h - 10, ty)),
      at = (...a) => a.map(q => q.toFixed(1)).join(' '),
      d = `M${at(ex, ey)}Q${at((ex + tx) / 2, ey)} ${at(tx + side * 3, ty)}m${at(-side * 6, 0)}a3 3 0 1 ${left ? 1 : 0} ${at(side * 6, 0)}a3 3 0 1 ${left ? 1 : 0} ${at(-side * 6, 0)}`;
    for (const p of this.lines) p.setAttribute('d', d);
  }

  /** The slip about a whole unit. */
  write(u) {
    this.man.hidden = true;
    this.unitPart(u);
  }

  /** Who they are, how many are left, what they are doing and why. */
  unitPart(u) {
    const [name, text, now, why] = this.troop;
    if (!u) return this.troop.forEach(e => set(e, ''));
    const side = SIDES[u.side],
      does = doing(u, this.view.B.t, this.view.B);
    // many have no name that we know: 'Squadron, squadron 10'
    set(
      name,
      u.name.replace(/^(?:Squadron|Battalion|Guns), (.)/, (_, first) => first.toUpperCase()),
    );
    set(
      text,
      `${side.name}. ${round(u.men)} ${{ gun: 'gunners', horse: 'riders', foot: 'men' }[u.type]}${u.men < u.men0 - 0.5 ? ` left of ${u.men0}` : ''}.`,
    );
    set(now, does.what);
    set(why, does.why);
    this.el.style.borderColor = text.style.color = side.ink;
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
