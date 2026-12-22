// The title, the menu, the notes with sources and settings, and the end of the battle.
import { COURIERS } from '../content/rules.js';
import { FACTS } from '../content/facts.js';
import { IMPACT_FACTS } from '../impact/index.js';
import { WORDS } from '../content/words.js';
import { floor, round } from '../core/maths.js';
import { ScreenMusic } from '../sound/music.js';
import { $, $$, el, store } from './dom.js';

const TRUST = { good: 'Stated for about 1690', fair: 'Nearby date or worked out', guess: 'Our estimate' };
const rows = (box, lines) => {
  $(box).replaceChildren(
    ...lines.map(cells => {
      const r = el('tr');
      for (const c of cells) el('td', '', r).append(...[c].flat());
      return r;
    }),
  );
};

export class Screens {
  /** Every group of facts to list in the notes. A part with figures of its own adds them here. */
  static facts = [FACTS, IMPACT_FACTS];

  constructor(game) {
    this.game = game;
    this.tunes = new ScreenMusic(0.4);
    this.notes();
    this.settings();
    $('#go').onclick = () => {
      game.sound.start();
      this.tunes.hush(5);
      game.side = +($('[name=side]:checked')?.value || 0);
      this.setInstant($('[name=ord]:checked')?.value === 'instant');
      game.start(+$('#men').value);
    };
    $('#quit').onclick = $('#again').onclick = () => game.leave();
    $('#enter').onclick = () => ($('#title').hidden = true);
    // browsers keep music silent until the first click or key; Safari does not count pointerdown
    for (const k of ['click', 'keydown'])
      addEventListener(k, e => {
        if (!game.playing && !e.target.closest?.('#go')) this.tunes.play('menu');
      });
    $('#open').onclick = () => ($('#notes').hidden = !$('#notes').hidden);
    $('#open2').onclick = () => ($('#notes').hidden = false);
    $('#close').onclick = () => ($('#notes').hidden = true);
  }

  ready() {
    $('#load').hidden = true;
    $('#start').hidden = false;
    $('#enter').disabled = false;
    $('#enter').textContent = 'Enter';
  }

  show(which) {
    $('#menu').hidden = which !== 'menu';
    $('#hud').hidden = which === 'menu';
    $('#end').hidden = which !== 'end';
    if (which === 'menu') this.tunes.play('menu');
  }

  // ---------- settings ----------
  setInstant(v) {
    const { game } = this;
    if (!COURIERS) v = true;
    game.instant = v;
    if (game.sim) game.sim.instant = v;
    if (COURIERS) store.set('instant', v);
    $('#mode').textContent = v ? 'Orders: instant' : 'Orders: by courier';
    const r = $(`[name=ord][value=${v ? 'instant' : 'courier'}]`);
    if (r) r.checked = true;
  }

  settings() {
    const { game } = this,
      { view } = game,
      q = $('#quality'),
      s = $('#see');
    for (const e of $$('[data-courier]')) e.hidden = !COURIERS;
    this.setInstant(!!store.get('instant'));
    $('#mode').onclick = () => this.setInstant(!game.instant);
    q.value = view.qName;
    q.onchange = () => {
      game.auto = false;
      view.scale = 1;
      view.setQuality(q.value);
      store.set('quality', q.value);
    };
    const rate = $('#showrate');
    rate.checked = !!store.get('rate');
    $('#rate').hidden = !rate.checked;
    rate.onchange = () => {
      $('#rate').hidden = !rate.checked;
      store.set('rate', rate.checked);
    };
    s.checked = view.hidden.on = store.get('see') ?? true;
    s.onchange = () => {
      view.hidden.on = s.checked;
      store.set('see', s.checked);
    };
    $('#vol').oninput = e => game.sound.setVol(+e.target.value);
    $('#mus').oninput = e => this.tunes.setVol(+e.target.value);
    $('#bmus').oninput = e => game.parts.music.setVol(+e.target.value);
    const say = yes => ($('#gpu').textContent = `WebGPU is ${yes ? '' : 'not '}available in this page.`);
    if (navigator.gpu)
      navigator.gpu
        .requestAdapter()
        .then(say)
        .catch(() => {});
    else say(false);
  }

  notes() {
    const value = f => (f.v === true ? 'Yes' : f.unit === '' && f.v < 1 ? round(f.v * 100) + '%' : `${f.v} ${f.unit}`);
    rows(
      '#facts',
      Screens.facts
        .flatMap(Object.values)
        .filter(f => COURIERS || f !== FACTS.courier)
        .map(f => {
          const trust = el('span', 'c ' + f.confidence);
          trust.textContent = TRUST[f.confidence];
          return [f.label, value(f), [trust, f.src]];
        }),
    );
    rows(
      '#words',
      Object.entries(WORDS).flatMap(([language, W]) =>
        Object.values(W).map(w => [w.say, `${w.means} (${language})`, w.src]),
      ),
    );
  }

  // ---------- the end ----------
  end() {
    const { sim, side } = this.game,
      w = sim.over.winner,
      of = s => sim.units.filter(u => u.side === s),
      lost = s => of(s).reduce((a, u) => a + u.lost, 0),
      men = s => of(s).reduce((a, u) => a + u.n0, 0);
    $('#end').hidden = false;
    this.tunes.play(w === side ? 'won' : 'lost');
    $('#end h2').textContent =
      w === side ? 'The field is yours' : w < 0 ? 'Both lines are broken' : 'Your line is broken';
    $('#endt').textContent =
      `It took ${floor(sim.t / 60)} minutes. Killed and wounded: ${lost(side)} of your ${men(side)}, ${lost(1 - side)} of their ${men(1 - side)}.`;
    rows(
      '#endu',
      of(side)
        .slice(0, 12)
        .map(u => [u.short, `${u.lost} of ${u.n0}`, u.kills]),
    );
  }
}
