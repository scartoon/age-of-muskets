// What is painted on the ground for the player: where units stand and where they are sent, how far they can shoot, whom they are
// going for, the general's reach, and the line being dragged out. Gold: an order on its way. Red: under way. White: selected.
import * as THREE from 'three';
import { PI, atan2, ceil, cos, hypot, min, sin } from '../core/maths.js';

const GOLD = new THREE.Color('#f3d27a'),
  WHITE = new THREE.Color('#fff'),
  RED = new THREE.Color('#ff5a3c'),
  BLUE = new THREE.Color('#9cc4ff');
const GOES = { attack: false, charge: true }; // orders with an enemy; whether it is a charge

export class GroundMarks {
  constructor(game) {
    this.game = game;
    this.aimed = new Map(); // enemies our units have been sent against
  }

  frame() {
    const { desk, view, sim } = this.game,
      w = (this.w = min(1.2, 0.12 + view.eye.dist * 0.0032)),
      { hover: h, sel } = desk;
    if (h && !h.T.person && h.count && !['gone', 'rout', 'melee'].includes(h.act) && !sel.has(h))
      this.stand(h, w * 1.1, h.side === desk.side ? BLUE : RED, 0.8);
    for (const u of sel) if (desk.fit(u)) u.T.person ? this.general(u) : this.selected(u);
    const near = h?.T.person && h.side === desk.side && !sel.has(h);
    if (near) this.ring(h.x, h.z, 3, BLUE, 0.8);
    for (const u of desk.mine()) if (desk.fit(u)) for (const p of sim.pending(u)) this.waiting(u, p);
    this.targets();
    this.dragged();
  }

  stand(u, w, c, a, dash = 0, arrow = 0) {
    const { view, sim } = this.game;
    view.marks.block(u.x, u.z, u.h, sim.front(u), sim.deep(u), w, c, a, dash, arrow);
  }

  selected(u) {
    const { view, sim } = this.game,
      { w } = this;
    if (u.act !== 'melee') this.stand(u, w, WHITE, 0.75, 0, 1);
    if (u.dest && u.act === 'move')
      view.marks.block(u.dest.x, u.dest.z, u.dest.h, sim.front(u), sim.deep(u), w, WHITE, 0.4, 0, 1);
    if (u.T.muskets && !u.bay && !u.sq && u.act !== 'melee') {
      const R = u.range,
        W = sim.front(u) / 2,
        s = sin(u.h),
        c = cos(u.h),
        P = (l, f) => [u.x - c * l + s * f, u.z + s * l + c * f];
      view.marks.line(...P(-W, R), ...P(W, R), w * 0.7, WHITE, 0.3, 1);
    }
  }

  /** The general: a ring as far as the men are steadier. */
  general(g) {
    const { marks } = this.game.view;
    this.ring(g.x, g.z, 3, WHITE, 0.85);
    this.ring(g.x, g.z, g.T.steadies, BLUE, 0.5);
    if (g.dest) {
      this.ring(g.dest.x, g.dest.z, 3, WHITE, 0.5);
      marks.line(g.x, g.z, g.dest.x, g.dest.z, this.w * 0.7, WHITE, 0.4, 1);
    }
  }
  ring(x, z, r, c, a) {
    const n = r > 20 ? 40 : 14;
    for (let k = 0; k < n; k++) {
      const p = (k / n) * 2 * PI,
        q = ((k + 1) / n) * 2 * PI;
      this.game.view.marks.line(x + sin(p) * r, z + cos(p) * r, x + sin(q) * r, z + cos(q) * r, this.w, c, a);
    }
  }

  /** An order that has not arrived yet. */
  waiting(u, { order: o, courier: c }) {
    const { view, sim } = this.game,
      { w } = this;
    if (o.id === 'square') {
      const { x, z, h, half } = o.sq;
      view.marks.block(x + sin(h) * half, z + cos(h) * half, h, half * 2, half * 2, w, GOLD, 0.8, 1, 1);
    }
    if (o.id === 'move')
      view.marks.block(o.x, o.z, o.h, (o.files || u.files) * u.T.fileW, sim.deep(u), w, GOLD, 0.8, 1, 1);
    if (c && !c.dead) view.marks.line(c.x, c.z, u.x, u.z, w * 0.8, GOLD, 0.5, 1);
  }

  /** Whom each unit is going for. A charge is drawn heavier than an advance to fire. */
  targets() {
    const { desk, sim } = this.game,
      aimed = (this.aimed = new Map());
    for (const u of desk.mine()) {
      if (!desk.fit(u) || u.act === 'melee') continue;
      if (u.act in GOES) this.arrow(u, u.target, GOES[u.act], RED);
      for (const { order: o } of sim.pending(u)) if (o.id in GOES) this.arrow(u, o.target, GOES[o.id], GOLD);
    }
    for (const [e, m] of aimed)
      if (e.act !== 'rout' && e.act !== 'melee') this.stand(e, m.W, m.c, m.a, m.charge ? 0 : 1);
  }
  arrow(u, e, charge, c) {
    if (!e?.count || e.act === 'gone') return;
    const { desk, sim, view } = this.game,
      p = sim.near(u.x, u.z, e),
      d = hypot(p.x - u.x, p.z - u.z),
      lit = desk.sel.has(u),
      a = lit ? 0.95 : 0.5,
      W = this.w * (charge ? 1.7 : 0.9);
    view.marks.line(u.x, u.z, p.x, p.z, W, c, a * 0.8, charge ? 0 : 1);
    if (d > 8) {
      const h = atan2(p.x - u.x, p.z - u.z),
        t = min(9, d * 0.3);
      for (const k of [-0.45, 0.45]) view.marks.line(p.x, p.z, p.x - sin(h + k) * t, p.z - cos(h + k) * t, W, c, a);
    }
    const m = this.aimed.get(e);
    if (!m || (lit && !m.lit) || (charge && !m.charge)) this.aimed.set(e, { charge, c, a, lit, W });
  }

  /** The line being dragged out with the right button. */
  dragged() {
    const { desk, view, input } = this.game,
      d = input.drag;
    if (!d || d.b !== 2 || !d.g || !desk.sel.size || hypot(d.x1 - d.x, d.y1 - d.y) <= 6) return;
    const p = view.pick(d.x1, d.y1);
    if (!p) return;
    for (const { u, x, z, h, files } of desk.lineUp(d.g, p)) {
      if (u.T.person) {
        this.ring(x, z, 3, GOLD, 0.95);
        continue;
      }
      const n = files || u.files;
      view.marks.block(x, z, h, n * u.T.fileW, ceil(u.count / n) * u.T.rankD, this.w * 1.2, GOLD, 0.95, 0, 1);
    }
  }
}
