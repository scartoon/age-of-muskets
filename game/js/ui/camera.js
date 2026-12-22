// Moving the view: keys, the buttons beside the map, the edge of a full screen, and following a rider.
import { cos, hypot, max, sin } from '../core/maths.js';
import { $$ } from './dom.js';

const EDGE = 3; // points from the edge of a full screen that push the view along

export class CameraMan {
  constructor(game) {
    this.game = game;
    this.on = null; // whom it follows: anything with x and z
    for (const b of $$('[data-cam]')) this.button(b);
  }

  button(b) {
    const goal = this.game.view.goal,
      go = {
        l: () => (goal.yaw += 0.035),
        r: () => (goal.yaw -= 0.035),
        u: () => (goal.tilt += 0.015),
        d: () => (goal.tilt -= 0.015),
        in: () => (goal.dist *= 0.97),
        out: () => (goal.dist *= 1.03),
      }[b.dataset.cam];
    let t = 0;
    const stop = () => {
      clearInterval(t);
      t = 0;
    };
    b.onpointerdown = e => {
      b.setPointerCapture(e.pointerId);
      go();
      stop();
      t = setInterval(go, 16);
    };
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = stop;
    b.onclick = e => {
      if (!e.detail) for (let i = 0; i < 8; i++) go(); // pressed from the keyboard
    };
  }

  look(x, z, dist) {
    this.on = null;
    Object.assign(this.game.view.goal, { x, z }, dist ? { dist } : {});
  }

  follow(who) {
    this.on = who;
    this.game.view.goal.dist = Math.min(this.game.view.goal.dist, 45);
  }

  frame(dt) {
    const { input, view } = this.game,
      { keys, mouse, drag } = input,
      g = view.goal,
      k = (keys.has('shift') ? 2 : 1) * dt * max(7, g.dist * 0.75),
      held = (...names) => (names.some(n => keys.has(n)) ? 1 : 0);
    let f = held('w', 'arrowup') - held('s', 'arrowdown'),
      r = held('d', 'arrowright') - (keys.has('control') ? held('arrowleft') : held('a', 'arrowleft'));
    if (document.fullscreenElement && mouse.in && !drag) {
      if (mouse.x < EDGE) r--;
      if (mouse.x > innerWidth - EDGE) r++;
      if (mouse.y < EDGE) f++;
      if (mouse.y > innerHeight - EDGE) f--;
    }
    if (f || r || (this.on && (this.on.done || this.on.dead))) this.on = null;
    if (this.on) Object.assign(g, { x: this.on.x, z: this.on.z });
    g.x += (sin(g.yaw) * f - cos(g.yaw) * r) * k;
    g.z += (cos(g.yaw) * f + sin(g.yaw) * r) * k;
    g.yaw += (held('q') - held('e')) * dt * 1.4;
    g.tilt += (held('pageup') - held('t', 'pagedown')) * dt * 0.5;
  }

  /** Zoom towards the point p of the ground. k: below 1 is closer. */
  zoom(k, p) {
    const g = this.game.view.goal;
    if (k < 1 && p && hypot(p.x - g.x, p.z - g.z) < g.dist * 3) {
      g.x += (p.x - g.x) * (1 - k) * 1.1;
      g.z += (p.z - g.z) * (1 - k) * 1.1;
      this.on = null;
    }
    g.dist *= k;
  }
}
