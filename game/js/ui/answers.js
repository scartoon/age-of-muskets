// Officers answer the player: when a unit is selected, when an order is sent, and when a unit receives one.
// Never the same words twice running, never everyone at once.
import { ANSWERS, answerKey } from '../content/answers.js';
import { REPLIES } from '../content/replies.js';

const { random } = Math;
const LANG = { French: 'fr', Dutch: 'nl', German: 'de' };
const APART = 1.1; // seconds between two answers
const MOST = 2; // units that answer one order sent to many

export class Answers {
  constructor(game) {
    this.game = game;
    this.begin();
  }

  begin() {
    this.last = {}; // the words last heard, by speaker and occasion
    this.quiet = 0; // seconds until the next may speak
    this.waiting = []; // units that have just received an order
  }

  one(key, L) {
    const fresh = L.length > 1 ? L.filter(r => r.say + r.audio !== this.last[key]) : L,
      r = fresh[(random() * fresh.length) | 0];
    if (r) this.last[key] = r.say + r.audio;
    return r;
  }
  speak(u, r) {
    if (!r) return;
    const { sound, tags, view } = this.game;
    tags.say(u, r.say, r.means, 2.2);
    if (r.audio) sound.voices?.answer(u, r.audio, view);
    this.game.parts.music?.duck();
    this.quiet = APART;
  }

  /** The player selects a unit. */
  picked(u) {
    if (!u?.count || u.T.person || !this.game.sim.up(u) || this.quiet > APART - 0.35) return;
    const T = REPLIES[LANG[u.language]],
      kind = u.grenadiers && T?.grenadier ? 'grenadier' : u.type,
      s = this.game.sim.stress(u),
      mood = s < 0.3 ? 'calm' : s < 0.65 ? 'tense' : 'desperate',
      L = (T?.[kind] || T?.musket || []).filter(r => !r.mood || r.mood === mood);
    this.speak(u, this.one(u.language + kind, L.length ? L : ANSWERS[u.language].any));
  }

  /** An order goes out. By courier the aide answers at once; the units do when it reaches them. */
  sent(list, o) {
    const { sim, desk } = this.game,
      g = desk.general;
    if (sim.instant) {
      this.quiet = 0; // the answer to the newest order cuts in on whatever is being said
      this.waiting = [];
      return;
    }
    if (!sim.units.some(u => sim.pending(u).some(p => p.order.id === o.id && list.includes(u)))) return;
    const language = desk.mine()[0].language;
    this.speak(g, this.pickFor(language, 'sent', g));
  }

  /** A unit has received its order: from the event 'obey'. */
  obey(u, o) {
    if (u.side === this.game.side && this.waiting.length < MOST) this.waiting.push({ u, o });
  }

  pickFor(language, key, u) {
    const A = ANSWERS[language],
      L = A[key] || A.any,
      heard = L.filter(r => r.audio),
      any = A.any.filter(r => r.audio);
    return this.one(`${u.id ?? 'general'} ${key}`, heard.length ? heard : any.length ? any : L);
  }

  frame(dt) {
    this.quiet -= dt;
    if (this.quiet > 0 || !this.waiting.length) return;
    const { u, o } = this.waiting.shift();
    if (u.count && this.game.sim.up(u)) this.speak(u, this.pickFor(u.language, answerKey(o), u));
  }
}
