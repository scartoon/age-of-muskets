// Ties it together: makes the picture, the sound and the screen, and runs the loop.
import './sound/packs.js';
import { COURIERS } from './content/rules.js';
import { FLEURUS } from './content/scenarios/fleurus.js';
import { PI, hypot, max, min, sin } from './core/maths.js';
import { Firing } from './draw/firing.js';
import { loadMen } from './draw/models.js';
import { QUALITY } from './draw/quality.js';
import { View } from './draw/view.js';
import { passOn } from './events.js';
import { order, ORDERS } from './orders/index.js';
import { Commander } from './sim/commander.js';
import { Sim } from './sim/sim.js';
import { BattleSounds } from './sound/battle.js';
import { Sound } from './sound/sound.js';
import { Answers } from './ui/answers.js';
import { CameraMan } from './ui/camera.js';
import { Cards } from './ui/cards.js';
import { Desk } from './ui/desk.js';
import { $, $$, store } from './ui/dom.js';
import { Input } from './ui/input.js';
import { GroundMarks } from './ui/marks.js';
import { MiniMap } from './ui/minimap.js';
import { OrdersBar } from './ui/orders-bar.js';
import { Paper } from './ui/paper.js';
import { Panels } from './ui/panels.js';
import { UI_PARTS } from './ui/parts.js';
import { Screens } from './ui/screens.js';
import { Tags } from './ui/tags.js';
import { wordsOf } from './content/words.js';

const TICK = 1 / 30; // the battle advances in steps of this many seconds, however fast the picture is drawn
const REFRESH = 0.2; // seconds between two refreshes of the figures on the screen
const DEMO = location.hash === '#demo'; // the computer plays both sides

/** Everything a part of the screen, the picture or the sound may need. */
const game = {
  sim: null,
  view: null,
  sound: new Sound(),
  side: 0, // the player's: 0 or 1, as in the scenario
  instant: !COURIERS, // units obey at once
  playing: false,
  speed: 1,
  lastSpeed: 1,
  auto: true, // lower the graphics by itself when the picture stutters
  held: false, // set to stop the loop, for tests that step by hand
  meter: null, // set to { time(name, fn) } to measure the parts of a frame. Also set view.meter
  stats: { fps: 60, sim: 0, draw: 0 },

  /** A new battle. copies: each side's units that many times over. */
  start(copies = 1, scenario = FLEURUS) {
    const { side, desk, view, screens } = this,
      sim = (this.sim = new Sim({ scenario, copies, instant: this.instant }));
    sim.player = side;
    sim.ai = [new Commander(1 - side, 16)];
    if (DEMO) sim.ai.push(new Commander(side, 12));
    desk.reset(sim, side);
    view.begin(sim);
    for (const p of this.screen) p.begin?.();
    const g = desk.general;
    Object.assign(view.goal, { x: g.x, z: g.z + (side ? -55 : 55), yaw: side ? PI : 0, dist: 62, tilt: -0.17 });
    Object.assign(view.eye, view.goal);
    screens.show('battle');
    this.playing = true;
    this.owed = 0;
    this.setSpeed(1);
    this.say(
      copies > 1
        ? `Scale test: ${sim.N.toLocaleString('en')} men on the field`
        : `The ${side ? 'French' : 'Allied'} line is ${scenario.gap} m off. Your men hold their fire until you order otherwise.`,
    );
  },
  leave() {
    this.playing = false;
    this.partsLeave();
    this.screens.show('menu');
  },

  partsLeave() {
    for (const p of Object.values(this.parts)) p.leave?.();
  },

  setSpeed(s) {
    this.speed = s;
    if (s) this.lastSpeed = s;
    for (const b of $$('#speed button')) b.setAttribute('aria-pressed', +b.dataset.v === s);
  },
  look(x, z, dist) {
    this.camera.look(x, z, dist);
  },
  say(text) {
    this.panels.say(text);
  },

  // ---------- each frame ----------
  owed: 0, // seconds the battle is behind the clock
  time(name, fn) {
    if (this.meter) this.meter.time(name, fn);
    else fn();
  },

  tick(real, dt = real) {
    const { view, sound } = this,
      t0 = performance.now();
    if (this.playing && this.speed) this.advance(real);
    else if (this.playing)
      this.events(); // orders given while paused are answered at once
    else view.goal.yaw = 2.35 + 0.12 * sin((view.clock = (view.clock || 0) + real * 0.05));
    const t1 = performance.now();
    if (this.playing) this.time('screen', () => this.before(real));
    view.frame(this.sim, dt, min(real, 0.1));
    if (this.playing) this.time('screen', () => this.after(real));
    this.time('sound', () => sound.frame(this.sim, view, this.playing ? this.speed : 0, real));
    this.stats.sim += (t1 - t0 - this.stats.sim) * 0.05;
    this.stats.draw += (performance.now() - t1 - this.stats.draw) * 0.05;
  },
  advance(real) {
    const { sim, view, speed } = this;
    this.owed = min(this.owed + min(real, 0.1) * speed, 0.4 * max(1, speed / 2));
    let n = 0;
    for (; this.owed >= TICK; this.owed -= TICK, n++)
      this.time('sim', () => {
        view.remember(sim);
        sim.step(TICK);
      });
    if (n) this.time('events', () => this.events());
    view.alpha = this.owed / TICK; // the drawing glides between the last two ticks
  },
  events() {
    passOn(this.sim, this.listeners);
  },
  before(real) {
    this.camera.frame(real);
    this.input.frame(real);
    this.marks.frame();
  },
  after(real) {
    this.wait = (this.wait || 0) - real;
    const refresh = this.wait <= 0 || this.desk.fresh;
    if (refresh) {
      this.wait = REFRESH;
      this.desk.fresh = false;
      for (const p of this.screen) p.refresh?.();
    }
    this.panels.frame(real);
    this.answers.frame(real);
    this.tags.frame(real, refresh);
    for (const p of Object.values(this.parts)) p.frame?.(real);
  },
};

/** Words over a unit as its officer shouts them, and what follows from the battle for the screen. */
const screenEvents = {
  on: {
    word({ unit: u, cmd }) {
      const w = wordsOf(u)[cmd],
        { eye } = game.view;
      if (w && hypot(u.x - eye.x, u.z - eye.z) < 260) game.tags.say(u, w.say, w.means, 2.6);
    },
    obey: ({ unit, order }) => game.answers.obey(unit, order),
    over() {
      game.partsLeave();
      game.screens.end();
    },
  },
};

function build() {
  const { view, sound } = game;
  game.desk = new Desk({
    say: text => game.say(text),
    sent: (list, o) => game.answers.sent(list, o),
    picked: u => game.answers.picked(u),
  });
  game.desk.reset(game.sim, 0);
  game.answers = new Answers(game);
  game.panels = new Panels(game);
  game.tags = new Tags(game);
  game.cards = new Cards(game);
  game.map = new MiniMap(game);
  game.bar = new OrdersBar(game);
  game.camera = new CameraMan(game);
  game.input = new Input(game);
  game.marks = new GroundMarks(game);
  game.sounds = new BattleSounds(game);
  game.screens = new Screens(game);
  game.parts = Object.fromEntries(Object.entries(UI_PARTS).map(([name, Part]) => [name, new Part(game)]));
  game.screen = [game.panels, game.tags, game.cards, game.map, game.bar, game.answers, game.sounds];
  game.screen.push(...Object.values(game.parts));
  const firing = new Firing(game);
  Object.defineProperty(game, 'listeners', {
    get: () => [
      firing,
      ...Object.values(view.parts),
      game.sounds,
      ...Object.values(sound.parts),
      screenEvents,
      ...Object.values(game.parts),
    ],
  });
  $('#speed').onclick = e => {
    const v = e.target.dataset.v;
    if (v === undefined) return;
    game.setSpeed(+v);
    e.target.blur();
  };
  addEventListener('resize', () => view.size());
}

// ---------- loop ----------
let last = 0,
  slow = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const real = min(0.25, (now - last) / 1000 || 0.016);
  last = now;
  if (document.hidden || game.held) return;
  game.stats.fps += (1 / max(real, 0.004) - game.stats.fps) * 0.04;
  game.tick(real);
  if (game.auto && game.playing) easeOff(real);
}

/** Steps the graphics down, never the battle, when the computer cannot keep up. */
function easeOff(real) {
  const { view, stats } = game;
  slow = stats.fps < 27 ? slow + real : 0;
  if (slow < 5) return;
  if (view.qName === 'low') {
    if (view.scale <= 0.55) return;
    view.scale = max(0.55, view.scale - 0.15);
    view.setQuality('low');
    slow = 2;
    return;
  }
  const next = view.qName === 'high' ? 'medium' : 'low';
  view.setQuality(next);
  $('#quality').value = next;
  slow = 0;
  game.say('Graphics set to ' + next + ' to keep the frame rate up.');
}

async function boot() {
  $('#load').textContent = 'Raising the regiments';
  await new Promise(r => setTimeout(r, 30));
  try {
    await Promise.all([loadMen(), Paper.ready('img').catch(() => {})]); // without its pictures the paper is a plain colour
    game.view = new View($('#view'));
  } catch (e) {
    $('#title').hidden = true;
    $('#load').textContent =
      'This browser could not start 3D graphics (WebGL 2). Try a current Chrome, Edge, Firefox or Safari on a computer. ' +
      e.message;
    return;
  }
  const { view } = game,
    q = store.get('quality');
  game.auto = !q;
  view.setQuality(QUALITY[q] ? q : 'medium');
  game.sim = new Sim();
  view.begin(game.sim);
  Object.assign(view.goal, { x: -46, z: -121, yaw: 2.35, dist: 9, tilt: -0.06 }); // a file of men behind the menu
  Object.assign(view.eye, view.goal);
  build();
  game.screens.ready();
  if (DEMO || window.STOP) $('#title').hidden = true;
  Object.assign(game, { ORDERS, order, Commander });
  window.game = game; // for tests, and for looking inside from the browser's console
  if (!window.STOP) requestAnimationFrame(loop);
}
boot();
