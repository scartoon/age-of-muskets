// Music under the fighting: it begins once the fire is heavy, sinks when an officer speaks or drums beat near by, and fades in a lull.
// Our choice, not history. The recordings are credited on the notes page; five of them may only be used without profit.
const MUSIC = 'music/';
const { exp, hypot, max, min } = Math;

export const BATTLE = [
  'battle_muffat',
  'battle_vivaldi',
  'battle_mars',
  'battle_gavotte',
  'battle_victoire',
  'battle_jupiter',
];
export const HEAT = {
  over: 8, // seconds over which shots are counted, so one volley reads as a volley and not as a spike
  shots: 0.5, // shots a minute for each man on the field that count as full battle
  melee: 0.12, // or this share of the men fighting hand to hand
  rise: 6,
  fall: 18, // seconds for the feeling of battle to build and to die away
  start: 0.3,
  stop: 0.06, // it begins above one and fades out below the other, so a lull between volleys does not cut it off
  rest: [8, 20], // seconds of plain battle sound between two pieces
};
export class BattleMusic {
  constructor(vol = 0.3) {
    this.vol = vol;
    this.heat = 0;
    this.a = null;
    this.bag = [];
    this.last = null;
    this.wait = 0;
    this.level = 0;
    this.dip = 0;
    this.fired = 0;
    this.el = new Audio();
    this.el.preload = 'none';
  }
  // Call once inside the click that starts the battle. Safari lets a page start sound later only on a player that a click has already used.
  unlock() {
    const e = this.el;
    e.volume = 0;
    e.src = MUSIC + BATTLE[0] + '.mp3';
    e.play()
      .then(() => {
        if (!this.a) e.pause();
      })
      .catch(() => {});
  }
  setVol(v) {
    this.vol = v;
  }
  shot(n = 1) {
    this.fired += n;
  } // call for every shot, or once a frame with the number of shots
  duck(seconds = 2) {
    this.dip = max(this.dip, seconds);
  } // call when a voice speaks, so the order is heard over the music
  // Call every frame. real: seconds on the clock; game: seconds in the battle (0 while paused); men: men on the field; melee: men fighting hand to hand; drums: true while field drums beat near the camera.
  update(real, game, { men, melee = 0, drums = false }) {
    if (game > 0) {
      this.rate = ((this.rate || 0) + this.fired) * exp(-game / HEAT.over);
      const want = min(
        1,
        max(((this.rate / HEAT.over) * 60) / max(1, men) / HEAT.shots, melee / max(1, men) / HEAT.melee),
      );
      this.heat += (want - this.heat) * (1 - exp(-game / (want > this.heat ? HEAT.rise : HEAT.fall)));
      this.fired = 0;
    }
    this.dip = max(0, this.dip - real);
    const a = this.a;
    if (!a) {
      if (game > 0 && (this.wait -= real) <= 0 && this.heat > HEAT.start) this.begin();
      return;
    }
    if (this.heat < HEAT.stop) this.dying = true;
    if (!(game > 0)) {
      if (!a.paused) a.pause();
      return;
    }
    if (a.paused && !a.ended && this.ready) a.play().catch(() => {});
    const to = this.dying ? 0 : (0.6 + 0.4 * this.heat) * (this.dip > 0 ? 0.45 : 1) * (drums ? 0.35 : 1);
    this.level += (to - this.level) * (1 - exp(-real / (this.dying ? 2 : to < this.level ? 0.25 : 1.5)));
    a.volume = max(0, min(1, this.vol * this.level));
    if (this.dying && this.level < 0.02) this.end();
  }
  next() {
    if (!this.last) return BATTLE[0];
    if (!this.bag.length) {
      this.bag = [...BATTLE];
      for (let i = this.bag.length - 1; i > 0; i--) {
        const j = (Math.random() * (i + 1)) | 0;
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
      if (this.bag.at(-1) === this.last) this.bag.reverse();
    }
    return this.bag.pop();
  }
  begin() {
    const a = (this.a = this.el),
      name = this.next();
    if (!this.last) this.bag = BATTLE.slice(1).sort(() => Math.random() - 0.5);
    this.last = name;
    this.dying = this.ready = false;
    this.level = 0;
    a.volume = 0;
    a.src = MUSIC + name + '.mp3';
    clearInterval(this.fade);
    a.onended = () => {
      if (this.a === a) this.end();
    };
    a.play()
      .then(() => {
        this.ready = true;
      })
      .catch(e => {
        if (this.a === a && e.name !== 'AbortError') {
          console.warn('music', name, e.message);
          this.end();
        }
      });
  }
  end() {
    const a = this.a;
    this.a = null;
    if (a) {
      a.pause();
      a.removeAttribute('src');
    }
    this.wait = HEAT.rest[0] + Math.random() * (HEAT.rest[1] - HEAT.rest[0]);
  }
  // The battle is over or the player leaves it: fade out, forget the heat, and start with the Muffat next time.
  stop() {
    const a = this.a;
    this.a = this.last = null;
    this.bag = [];
    this.heat = this.fired = this.rate = this.wait = 0;
    if (!a) return;
    const from = a.volume,
      t0 = performance.now();
    clearInterval(this.fade);
    this.fade = setInterval(() => {
      const k = (performance.now() - t0) / 2000;
      a.volume = max(0, from * (1 - k));
      if (k >= 1) {
        clearInterval(this.fade);
        a.pause();
        a.removeAttribute('src');
      }
    }, 50);
  }
}

/** Plugs it into the game: see js/ui/parts.js. */
export class FightingMusic extends BattleMusic {
  constructor(game) {
    super(0.3);
    this.game = game;
    this.on = { volley: shots => this.shot(shots.length) };
  }
  begin() {
    this.stop();
    this.unlock();
  }
  leave() {
    this.stop();
  }
  frame(real) {
    const { sim, speed, view, sound } = this.game,
      c = view.cam.position;
    if (sim.over) return;
    let men = 0,
      melee = 0;
    for (const u of sim.units) {
      men += u.count;
      if (u.act === 'melee') melee += u.count;
    }
    const drums = !!sound.drums?.beating.some(d => hypot(d.x - c.x, d.z - c.z) < 80);
    this.update(real, speed ? real * speed : 0, { men, melee, drums });
  }
}
