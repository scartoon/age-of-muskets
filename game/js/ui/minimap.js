// The map in the corner: what drawPlan needs to know, and a click that moves the view.
import * as ground from '../content/ground.js';
import { $ } from './dom.js';
import { drawPlan, planCache } from './plan-map.js';

const SIZE = 184; // points on the screen
const SPAN = 640; // metres across

export class MiniMap {
  constructor(game) {
    this.game = game;
    this.c = $('#mini');
    this.c.onclick = e => {
      const r = this.c.getBoundingClientRect(),
        m = game.side ? -1 : 1;
      game.look(-m * ((e.clientX - r.left) / r.width - 0.5) * SPAN, m * (0.5 - (e.clientY - r.top) / r.height) * SPAN);
    };
    document.fonts?.ready.then(() => planCache.clear()); // the lettering was drawn before its font had come
  }

  refresh() {
    const { sim, desk, side, view } = this.game,
      smoke = [],
      { G } = sim;
    for (let j = 0; j < G; j += 2)
      for (let i = 0; i < G; i += 2) {
        const s = sim.smoke[j * G + i];
        if (s > 0.02) smoke.push([(i - G / 2) * 6, (j - G / 2) * 6, s]);
      }
    const g = sim.generals[side],
      units = sim.units.map(u => ({
        x: u.act === 'rout' ? u.cx : u.x,
        z: u.act === 'rout' ? u.cz : u.z,
        h: u.h,
        w: sim.front(u),
        n: u.act === 'gone' ? 0 : u.count,
        side: u.side,
        mounted: u.T.mounted,
        picked: desk.sel.has(u),
      }));
    drawPlan(
      this.c,
      ground,
      {
        side,
        units,
        smoke,
        couriers: sim.couriers.filter(c => !c.dead && c.side === side).map(c => [c.x, c.z]),
        general: { x: g.x, z: g.z, picked: desk.sel.has(g) },
        eye: view.eye,
      },
      { size: SIZE, span: SPAN, bare: true },
    );
  }
}
