// The rest of the screen: clock, line of information, messages, news from the field, and the figures for speed.
import { floor, round } from '../core/maths.js';
import { $, $$, el } from './dom.js';
import { Paper } from './paper.js';
import { describe, describeFoe } from './state.js';

const NEWS = 5; // lines of news shown

export class Panels {
  constructor(game) {
    this.game = game;
    this.sayT = 0;
  }

  begin() {
    $('#log').replaceChildren();
    this.logged = 0;
  }

  /** The paper behind the panels that keep their place. */
  dress() {
    Paper.sheet($('#hud header'), 'title', { r: 4 });
    Paper.sheet($('#book'), 'book', { r: 4 });
    Paper.sheet($('#map'), 'map', { r: 4 });
    Paper.frame($('#mapframe'), 'map', {});
    $$('#hud nav button').forEach((e, i) => Paper.sheet(e, 'nav' + i, { r: 3.5 }));
    $$('#cam button').forEach((e, i) => Paper.sheet(e, 'cam' + i, { r: 3, rough: 0.7 }));
  }

  /** A message to the player for a few seconds. */
  say(text) {
    $('#say').textContent = text;
    $('#say').classList.add('on');
    this.sayT = 5;
  }

  frame(dt) {
    if ((this.sayT -= dt) < 0) $('#say').classList.remove('on');
  }

  refresh() {
    this.dress();
    const { sim, desk, side, view, stats } = this.game,
      t = sim.t | 0,
      formed = s => sim.units.reduce((a, u) => a + (u.side === s && sim.up(u) ? u.count : 0), 0);
    $('#clock').textContent = `${floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    $('#force').textContent = `${formed(side)} of ours formed, about ${round(formed(1 - side) / 50) * 50} of theirs`;
    const info = this.info(desk, sim);
    if ($('#info').textContent !== info) $('#info').textContent = $('#info').title = info;
    while (this.logged < sim.log.length) {
      const l = sim.log[this.logged++];
      el('div', `${l.side === side ? 'own' : 'foe'} ${l.kind}`, $('#log')).textContent = l.text + '.';
      while ($('#log').children.length > NEWS) $('#log').firstChild.remove();
    }
    if ($('#log').childElementCount) Paper.sheet($('#log'), 'log', { r: 4, ghost: 0.2 });
    const drawn = view.crowd.shown.toLocaleString('en'),
      cut = view.scale < 1 ? `, ${round(view.scale * 100)}% resolution` : '';
    $('#rate').textContent =
      `${round(stats.fps)} fps\nbattle ${stats.sim.toFixed(1)} ms\ndrawing ${stats.draw.toFixed(1)} ms\n${sim.N.toLocaleString('en')} men, ${drawn} in view\n${view.qName} graphics${cut}`;
    $('#perf').textContent = `${round(stats.fps)} frames a second, ${drawn} men drawn, ${view.qName} graphics`;
  }

  info(desk, sim) {
    const L = desk.chosen();
    if (desk.foe) return describeFoe(desk.foe) + (desk.troops().length ? ' Right-click to engage, C to charge.' : '');
    if (L.length === 1) return describe(L[0], sim);
    if (L.length) return `${L.length} units, ${L.reduce((s, u) => s + (u.T.person ? 0 : u.count), 0)} men.`;
    return 'Click a unit, or press 1 to 6. G picks the general.';
  }
}
