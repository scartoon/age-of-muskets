// Mouse and keyboard on the field.
import { height } from '../content/ground.js';
import { abs, clamp, cos, exp, hypot, max, min, sin } from '../core/maths.js';
import { ORDERS } from '../orders/index.js';
import { $ } from './dom.js';

const FAR = 6; // points the mouse must move before a click becomes a drag

const cur = (d, x, y, f) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='30' height='30' fill='none' stroke-linecap='round' stroke-linejoin='round'><path d='${d}' stroke='#1a1712' stroke-width='5'/><path d='${d}' stroke='${f}' stroke-width='2.4'/></svg>`)}") ${x} ${y}, `;
const CURSOR = {
  march: cur('M15 26V6M8 13l7-8 7 8M8 26h14', 15, 26, '#f3d27a') + 'pointer',
  fire: cur('M15 4v6M15 20v6M4 15h6M20 15h6M15 8a7 7 0 1 0 .01 0', 15, 15, '#ff8a6a') + 'crosshair',
  charge: cur('M5 5l17 17M25 5L8 22M18 24l6-6M12 24l-6-6', 15, 14, '#ff5a3c') + 'crosshair',
  own: 'pointer',
  none: 'default',
};

export class Input {
  constructor(game) {
    this.game = game;
    this.keys = new Set();
    this.mouse = { x: innerWidth / 2, y: innerHeight / 2, in: false };
    this.drag = null;
    this.lookT = 0;
    const cv = (this.cv = game.view.r.domElement),
      on = (type, f, o) => cv.addEventListener(type, f, o);
    on('contextmenu', e => e.preventDefault());
    on('pointerdown', e => game.playing && this.down(e));
    on('pointermove', e => this.move(e));
    on('pointerup', e => this.drag && this.up(e));
    on('pointercancel', () => this.letGo());
    on('pointerleave', () => (this.mouse.in = false));
    on('wheel', e => this.wheel(e), { passive: false });
    addEventListener('keydown', e => this.key(e));
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
  }

  // ---------- mouse ----------
  down(e) {
    const { view } = this.game;
    this.cv.setPointerCapture(e.pointerId);
    this.drag = {
      b: e.button === 0 && e.ctrlKey ? 2 : e.button, // a Mac's control-click is a right-click
      x: e.clientX,
      y: e.clientY,
      x1: e.clientX,
      y1: e.clientY,
      g: view.pick(e.clientX, e.clientY), // the ground there
      yaw: view.goal.yaw,
      tilt: view.goal.tilt,
    };
    document.activeElement?.blur?.();
  }

  move(e) {
    this.mouse = { x: e.clientX, y: e.clientY, in: true };
    const d = this.drag;
    if (!d) return;
    d.x1 = e.clientX;
    d.y1 = e.clientY;
    if (d.b === 1 || (d.b === 0 && e.altKey)) {
      const g = this.game.view.goal;
      g.yaw = d.yaw - (e.clientX - d.x) * 0.005;
      g.tilt = d.tilt + (e.clientY - d.y) * 0.003;
    }
  }

  letGo() {
    this.drag = null;
    $('#box').hidden = true;
  }

  up(e) {
    const { desk, view } = this.game,
      d = this.drag,
      far = hypot(e.clientX - d.x, e.clientY - d.y) > FAR,
      p = view.pick(e.clientX, e.clientY);
    this.letGo();
    if (desk.aiming && !far && p && d.b !== 1) desk.aimedAt(desk.at(p, false));
    else if (d.b === 0 && !e.altKey) this.left(d, e, far, p);
    else if (d.b === 2 && p && d.g) this.right(d, far, p);
  }

  /** Select: a click, or a box. */
  left(d, e, far, p) {
    const { desk } = this.game;
    if (far) {
      if (!e.shiftKey) desk.clear();
      const box = [min(d.x, e.clientX), min(d.y, e.clientY), max(d.x, e.clientX), max(d.y, e.clientY)],
        L = desk.mine().filter(u => desk.fit(u) && this.touches(u, ...box));
      // the general is only taken along when nobody else is in the box, so as never to be swept into a charge
      const g = desk.general;
      if (!L.length && this.within(g.x, g.z, ...box)) L.push(g);
      desk.select(L);
      this.game.answers.picked(L.find(u => u.T.muskets) || L[0]);
    } else if (p) {
      const u = desk.at(p, true);
      if (u) desk.pick(u, e.shiftKey);
      else if (!e.shiftKey) desk.clear();
    }
  }

  /** Orders: engage an enemy, or march. Twice for haste. */
  right(d, far, p) {
    const { desk } = this.game,
      twice = !far && desk.twice(),
      foe = !far && desk.at(p, false);
    if (foe) desk.engage(foe, twice);
    else desk.march(d.g, far ? p : d.g, twice ? 'quick' : 'walk');
  }

  within(x, z, x0, y0, x1, y1) {
    const q = this.game.view.project(x, height(x, z) + 1, z);
    return q.ok && q.x > x0 && q.x < x1 && q.y > y0 && q.y < y1;
  }
  /** Any part of the unit inside the box will do. */
  touches(u, ...box) {
    const { sim } = this.game,
      W = sim.front(u),
      D = sim.deep(u),
      s = sin(u.h),
      c = cos(u.h);
    for (let i = 0; i <= 30; i++)
      for (let j = 0; j <= 2; j++) {
        const l = (i / 30 - 0.5) * W,
          b = (j / 2) * D;
        if (this.within(u.x - c * l - s * b, u.z + s * l - c * b, ...box)) return true;
      }
    return false;
  }

  wheel(e) {
    e.preventDefault();
    const { camera, view, playing } = this.game;
    if (!e.ctrlKey && abs(e.deltaX) > abs(e.deltaY) * 1.2) {
      view.goal.yaw += clamp(e.deltaX, -60, 60) * 0.0035;
      return;
    }
    const k = exp(clamp(e.deltaMode ? e.deltaY * 30 : e.deltaY, -80, 80) * (e.ctrlKey ? 0.009 : 0.0016)); // ctrl: a pinch
    camera.zoom(k, playing && k < 1 && view.pick(e.clientX, e.clientY));
  }

  // ---------- keys ----------
  key(e) {
    const { desk, game } = { desk: this.game.desk, game: this.game };
    if (e.target.matches?.('input,select') || e.metaKey || !game.playing) return;
    const k = e.key.toLowerCase(),
      order = Object.keys(ORDERS).find(id => ORDERS[id].key === k);
    this.keys.add(k);
    if (e.ctrlKey && k !== 'a') return;
    if (k >= '1' && k <= '9') this.number(desk.mine()[k - 1], e.shiftKey);
    else if (k === 'g') this.number(desk.general, e.shiftKey);
    else if (order) desk.press(order);
    else if (k === 'a' && e.ctrlKey) {
      e.preventDefault();
      desk.select(desk.mine().filter(u => desk.fit(u)));
    } else if (k === ' ') {
      e.preventDefault();
      game.setSpeed(game.speed ? 0 : game.lastSpeed);
    } else if (k === '+' || k === '=') game.setSpeed(min(8, (game.speed || 0.5) * 2));
    else if (k === '-') game.setSpeed(max(1, game.speed / 2));
    else if (k === 'escape') {
      if (this.drag || desk.aiming) {
        this.letGo();
        desk.aiming = null;
      } else desk.clear();
      $('#notes').hidden = true;
    }
    if (k.startsWith('arrow') || k.startsWith('page')) e.preventDefault();
    desk.fresh = true;
  }
  /** The key of a unit: selects it, and a second time looks at it. */
  number(u, add) {
    const { desk, camera } = this.game;
    if (!u) return;
    const again = desk.sel.has(u) && desk.sel.size === 1;
    desk.pick(u, add);
    if (again) camera.look(u.cx ?? u.x, u.cz ?? u.z);
  }

  // ---------- each frame ----------
  frame(dt) {
    const { desk, view } = this.game,
      d = this.drag;
    if (d && d.b === 0) {
      const W = abs(d.x1 - d.x),
        H = abs(d.y1 - d.y),
        b = $('#box');
      if (hypot(W, H) > FAR) {
        b.hidden = false;
        const px = { left: min(d.x, d.x1), top: min(d.y, d.y1), width: W, height: H };
        for (const [k, v] of Object.entries(px)) b.style[k] = v + 'px';
      }
    }
    if ((this.lookT -= dt) > 0) return;
    this.lookT = 0.07;
    const p = this.mouse.in && !d && view.pick(this.mouse.x, this.mouse.y);
    desk.hover = p ? desk.at(p, false) || desk.at(p, true) : null;
    const shape = CURSOR[this.shape(p)];
    if (this.cv.style.cursor !== shape && this.was !== shape) this.cv.style.cursor = this.was = shape;
  }
  shape(ground) {
    const { desk } = this.game;
    if (desk.aiming) return 'charge';
    if (desk.hover && !desk.foe) return 'own';
    if (desk.foe) return desk.troops().length ? 'fire' : 'none';
    return desk.sel.size && ground ? 'march' : 'none';
  }
}
