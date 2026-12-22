// Which sound goes with what happens in the battle.
import { hypot } from '../core/maths.js';
import { DrumMarch } from './music.js';

const { random } = Math;
const SPARES = 0.55; // how often an officer shouts a word aloud once his unit has heard a few; 'fire' always

export class BattleSounds {
  constructor(game) {
    this.game = game;
    this.words = new Map(); // unit: words shouted so far
    const { sound, view } = game;
    this.on = {
      volley: shots => sound.guns?.volley(shots, view, game.speed),
      misfire: e => sound.guns?.misfire(e, view, game.speed),
      impact: e => sound.amb?.impacts?.hit(e),
      cry: e => sound.amb?.cries?.hit(e),
      steel(e) {
        const c = view.cam.position;
        if (sound.on && !sound.amb.fight?.ready && hypot(e.x - c.x, e.z - c.z) < 90)
          sound.at(sound.made.steel[(random() * 3) | 0], e.x, e.z, view, { gain: 0.22, rate: 0.8 + random() * 0.5 });
      },
      word: e => this.word(e),
      drum: e => sound.drum(e.x, e.z, view, 'charge', game.speed),
    };
  }

  begin() {
    this.words.clear();
  }

  word({ unit: u, cmd, x, z }) {
    const { sound, view, sim, speed } = this.game,
      n = (this.words.get(u) || 0) + 1;
    this.words.set(u, n);
    if (cmd === 'fire' || n < 4 || random() < SPARES) sound.voices?.shout(u, cmd, view, sim.stress(u));
    if (cmd === 'march' && !DrumMarch.has(u)) sound.drum(x, z, view, 'march', speed || 1);
  }
}
