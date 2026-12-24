// Movements of men who are not fighting: the chaplain's blessing before the battle, and the roar of "Vive le Roy" with every hat in the
// air. That they did both is in Donneau de Visé's Relation (1690), pp. 147-148 and 187-189, and in Sourches, vol. 3, p. 506. How a man
// knelt, held his musket and swung his hat is ours: nobody describes it.
// 'hat' takes the hat off his head: see solveMan() in js/draw/pose.js.
export const ALIVE_CLIPS = [
  ['prayDown', 3.4, 0], ['pray', 5, 1], ['prayUp', 3, 0],
  ['pikeDown', 3.4, 0], ['pikePray', 5, 1], ['pikeUp', 3, 0],
  ['hatUp', 1.1, 0], ['hatWave', 1.3, 1], ['hatThrow', 2.6, 0], ['hatOn', 1.3, 0],
  ['pikeHatUp', 1.1, 0], ['pikeHatWave', 1.3, 1], ['pikeHatOn', 1.3, 0],
  ['colWave', 2.8, 1], ['bless', 4.6, 1], ['bare', 5, 1], ['salute', 5, 0],
  ['helps', 1.5, 1], ['helped', 1.5, 1], ['tends', 3, 1], ['sits', 5, 1],
]; // prettier-ignore
export const ALIVE_RIDES = [['hHuzza', 1.2, 1]];

export const SALUTE = 0.5; // how far through 'salute' the musket goes off
const { sin, cos, PI } = Math,
  TURN = 2 * PI;

export function alivePoses({ track, gait, flat, REST }) {
  // the hat in the right hand, held by its brim: 'at' from the palm, 'turn' about his left side, up and ahead
  const inHand = (at, turn) => ({ hatOff: 1, hatHand: 1, hatAt: at, hatTurn: turn }),
    flying = (at, turn) => ({ hatOff: 1, hatHand: 0, hatAt: at, hatTurn: turn }),
    BRIM = { hr: [-0.21, 1.78, 0.12], elb: 0.7 }, // his hand at the brim, while it is still on his head
    BREAST = inHand([0.13, -0.07, 0.07], [1.35, 0, 0]),
    HIGH = inHand([0.02, 0.19, 0.03], [1.2, 0, 0.2]),
    OUT = flying([0.47, 1.3, 0.46], [0.5, 0, -1.1]), // the chaplain has his in the left hand
    NEAR = flying([0.1, 1.08, 0.3], [1.3, 0, 0]),
    // on the shoulder: his left hand has the butt (REST). Kneeling he sets it on the ground, upright beside his left knee
    GROUND = { w: [0.29, 0.86, 0.3], d: [0.02, 1, -0.06], hl: 0.22 },
    KNEE = {
      root: [0, 0.52, -0.02],
      fl: [0.13, 0.07, 0.32],
      fr: [-0.12, 0.1, -0.42],
      ch: [0.14, 0, 0],
      hd: [0.42, 0],
      hr: [-0.04, 1.0, 0.24],
      ...BREAST,
    },
    AIR = { w: [-0.08, 1.46, 0.3], d: [0.02, 0.72, 0.69], hl: 0.24, hr: -0.07, elb: 0.6, ch: [-0.12, -0.5, 0], hd: [-0.3, 0.42], cord: [0, 1] }, // prettier-ignore
    BARE = { hr: [-0.16, 1.24, 0.3], ...BREAST },
    wave = (base, up) => t => {
      const a = t * TURN;
      return flat({
        ...REST,
        ...base,
        hr: [-0.3 + 0.16 * sin(a), up + 0.05 * cos(a), 0.08 + 0.13 * cos(a)],
        ...inHand([-0.12 * sin(a), 0.18, 0.03], [1.2 + 0.3 * cos(a), 0, 0.6 * sin(a)]),
        ch: [-0.07, 0.08 * sin(a), 0],
        hd: [-0.26, 0.1 * sin(a)],
        root: [0, 0.93 + 0.018 * Math.abs(sin(a)), 0],
      });
    },
    lift = base =>
      track([
        [0, { ...REST, ...base }],
        [0.42, { ...REST, ...base, ...BRIM }],
        [0.52, { ...REST, ...base, ...BRIM, ...inHand([0.21, -0.02, -0.11], [0, 0, 0]) }],
        [1, { ...REST, ...base, hr: [-0.3, 2.0, 0.21], ...HIGH, hd: [-0.26, 0], ch: [-0.07, 0, 0] }],
      ]),
    settle = base =>
      track([
        [0, { ...REST, ...base, hr: [-0.3, 2.0, 0.21], ...HIGH, hd: [-0.26, 0], ch: [-0.07, 0, 0] }],
        [0.48, { ...REST, ...base, ...BRIM, ...inHand([0.21, 0.0, -0.11], [0, 0, 0]) }],
        [0.6, { ...REST, ...base, ...BRIM }],
        [1, { ...REST, ...base }],
      ]),
    // the pike stands on the ground in his left hand, so that the right one is free
    PIKE = { w: [0.33, 1.32, 0.12], d: [0, 1, 0], hl: 0, fl: [0.15, 0.07, 0.03], fr: [-0.15, 0.07, 0] },
    STAFF = { w: PIKE.w, d: PIKE.d, hl: -0.34 },
    // stand: what he holds standing, low: and on his knee. He bares his head first
    HALF = stand => ({ ...REST, ...(stand.w ? stand : { w: [0.25, 1.36, 0.2], d: [0.04, 0.99, -0.12], hl: 0 }), ...BARE }), // prettier-ignore
    down = (stand, low) =>
      track([
        [0, { ...REST, ...stand }],
        [0.18, { ...REST, ...stand, ...BRIM }],
        [0.23, { ...REST, ...stand, ...BRIM, ...inHand([0.21, -0.02, -0.11], [0, 0, 0]) }],
        [0.42, { ...REST, ...stand, ...BARE }],
        [0.56, HALF(stand)],
        [0.86, { ...REST, ...KNEE, ...low }],
        [1, { ...REST, ...KNEE, ...low }],
      ]),
    kneels = low => t =>
      flat({
        ...REST,
        ...KNEE,
        ...low,
        ch: [0.14 + 0.012 * sin(t * TURN), 0, 0],
        hd: [0.42 + 0.05 * sin(t * TURN + 1), 0.05 * sin(t * TURN)],
      }),
    rise = (stand, low) =>
      track([
        [0, { ...REST, ...KNEE, ...low }],
        [0.36, HALF(stand)],
        [0.55, { ...REST, ...stand, ...BARE }],
        [0.75, { ...REST, ...stand, ...BRIM, ...inHand([0.21, 0, -0.11], [0, 0, 0]) }],
        [0.8, { ...REST, ...stand, ...BRIM }],
        [1, { ...REST, ...stand }],
      ]);

  return {
    prayDown: down({}, GROUND),
    pray: kneels(GROUND),
    prayUp: rise({}, GROUND),
    pikeDown: down(PIKE, STAFF),
    pikePray: kneels(STAFF),
    pikeUp: rise(PIKE, STAFF),
    hatUp: lift({}),
    hatWave: wave({}, 2.02),
    hatOn: settle({}),
    // down, up with a swing, and it goes 2 m above his hand; he looks after it and catches it
    hatThrow: t => {
      const up = { ...REST, hr: [-0.3, 2.0, 0.21], ...HIGH, hd: [-0.26, 0], ch: [-0.07, 0, 0] },
        LOW = { ...REST, hr: [-0.3, 1.2, 0.4], ...inHand([0.02, 0.05, 0.18], [0.3, 0, 0]), hd: [-0.05, 0], root: [0, 0.87, 0], ch: [0.1, 0, 0] }, // prettier-ignore
        SENT = { ...up, hr: [-0.27, 2.03, 0.16], root: [0, 0.95, 0], hd: [-0.5, 0], ch: [-0.14, 0, 0] },
        FROM = 0.3,
        TO = 0.86;
      if (t < FROM) return track([[0, up], [0.55, LOW], [1, SENT]])(t / FROM); // prettier-ignore
      if (t > TO) return track([[0, SENT], [0.3, { ...SENT, hr: [-0.3, 1.8, 0.24], root: [0, 0.9, 0] }], [1, up]])((t - TO) / (1 - TO)); // prettier-ignore
      const k = (t - FROM) / (TO - FROM);
      return flat({
        ...SENT,
        ...flying([-0.26 + 0.12 * sin(k * PI), 2.17 + 4 * 2.1 * k * (1 - k), 0.18 + 0.3 * sin(k * PI)], [1.2 + TURN * 2 * k, 0.6 * sin(k * PI), 0.2]), // prettier-ignore
        hr: [-0.27 + 0.05 * sin(k * PI), 2.03 - 0.25 * sin(k * PI), 0.16 + 0.1 * sin(k * PI)],
        hd: [-0.5 - 0.35 * sin(k * PI), 0],
      });
    },
    pikeHatUp: lift(PIKE),
    pikeHatWave: wave(PIKE, 2.02),
    pikeHatOn: settle(PIKE),
    // whose hands are not free to kneel: he stands with his hat before his breast
    bare: t => flat({ ...REST, ...BARE, w: [0.44, 1.15, 0.38], d: [-0.9, -0.22, 0], hl: 0, hd: [0.36 + 0.04 * sin(t * TURN), 0] }), // prettier-ignore
    // the general discharge after the victory (Relation, p. 188): all at once, into the air. The shot goes off at SALUTE
    salute: track([
      [0, REST],
      [0.14, { ...REST, ...AIR, w: [-0.04, 1.2, 0.3], d: [0.1, 0.95, 0.3] }],
      [0.26, { ...REST, ...AIR }],
      [SALUTE, { ...REST, ...AIR }],
      [SALUTE + 0.02, { ...REST, ...AIR, w: [-0.08, 1.4, 0.27], ch: [-0.16, -0.5, 0] }],
      [0.6, { ...REST, ...AIR }],
      [0.76, { ...REST, ...AIR, w: [-0.04, 1.2, 0.3], d: [0.1, 0.95, 0.3] }],
      [1, REST],
    ]),
    // one leads a wounded comrade to the rear: his left arm round him, and the other's right arm over his shoulder. OURS
    helps: gait({ empty: 1, w: [-0.09, 1.14, -0.17], d: [0.34, 0.93, -0.06], hl: [0.46, 1.2, -0.02], hr: [-0.24, 0.84, 0.08], ch: [0.08, -0.12, -0.05], hd: [0.05, 0.3] }, 0.24, 0.07, 0.03, 0.02, 0), // prettier-ignore
    helped: gait({ empty: 1, hr: [-0.52, 1.42, 0.04], hl: [0.02, 1.02, 0.2], ch: [0.3, 0.05, 0.16], hd: [0.2, 0.1], root: [0, 0.89, 0] }, 0.2, 0.04, 0.05, 0.06, 0), // prettier-ignore
    // the surgeon on his knees, both hands at the wound
    tends: t => {
      const a = sin(t * TURN),
        b = sin(t * TURN * 2 + 1);
      return flat({
        ...REST,
        w: [-0.02, 0.62, -0.02], // the musket of a bearer who kneels, slung on his back
        d: [0.3, 0.75, 0.58],
        root: [0, 0.5, -0.04],
        fl: [0.15, 0.09, -0.42],
        fr: [-0.15, 0.09, -0.42],
        ch: [0.62 + 0.03 * b, 0.06 * a, 0],
        hd: [0.3, 0.08 * a],
        hl: [0.12 + 0.05 * a, 0.36 + 0.03 * b, 0.62],
        hr: [-0.1, 0.38 + 0.05 * a, 0.58 + 0.06 * b],
      });
    },
    // one who sits on the ground, his arms about his knee
    sits: t => {
      const k = 0.5 - 0.5 * cos(t * TURN);
      return flat({
        ...REST,
        w: [-0.55, 0.05, 0.2], // his musket beside him
        d: [0.3, 0, 0.95],
        root: [0, 0.13, 0],
        rot: [-0.12, 0, 0],
        ch: [0.42 + 0.05 * k, 0, 0],
        hd: [0.25 + 0.12 * k, 0.12 * sin(t * TURN)],
        fl: [0.14, 0.07, 0.5],
        fr: [-0.12, 0.07, 0.78],
        hl: [0.12, 0.46, 0.4],
        hr: [0.02, 0.44, 0.42],
      });
    },
    // the ensign sweeps the colour over his head, both hands on the staff, from one side to the other
    colWave: t => {
      const a = t * TURN,
        s = sin(a);
      return flat({
        ...REST,
        w: [0.1 - 0.12 * s, 1.36, 0.36],
        d: [0.72 * s, 0.8, 0.12 + 0.3 * cos(a) * Math.sign(cos(a))],
        hl: 0.24,
        hr: -0.14,
        ch: [-0.03, -0.18 * s, 0.06 * s],
        hd: [-0.22, 0.2 * s],
        fl: [0.18, 0.07, 0.12],
        fr: [-0.18, 0.07, -0.1],
      });
    },
    // the chaplain, arms out over the men, then the sign of the cross over them with his right hand
    bless: track([
      [0, { ...REST, hr: [-0.42, 1.42, 0.42], hl: [0.42, 1.42, 0.42], ...OUT, hd: [-0.1, 0] }],
      [0.36, { ...REST, hr: [-0.46, 1.5, 0.4], hl: [0.46, 1.5, 0.4], ...OUT, hd: [-0.16, 0] }],
      [0.48, { ...REST, hr: [-0.14, 1.8, 0.46], hl: [0.06, 1.2, 0.2], ...NEAR }],
      [0.6, { ...REST, hr: [-0.14, 1.32, 0.52], hl: [0.06, 1.2, 0.2], ...NEAR, hd: [0.1, 0] }],
      [0.68, { ...REST, hr: [0.12, 1.55, 0.48], hl: [0.06, 1.2, 0.2], ...NEAR }],
      [0.8, { ...REST, hr: [-0.42, 1.55, 0.44], hl: [0.06, 1.2, 0.2], ...NEAR }],
      [1, { ...REST, hr: [-0.42, 1.42, 0.42], hl: [0.42, 1.42, 0.42], ...OUT, hd: [-0.1, 0] }],
    ]),
  };
}

/** base: HORSE_POSES. The sword thrust up and shaken; the horse does not like the noise. */
export const aliveRides = base => ({
  hHuzza: t => {
    const a = t * TURN;
    return {
      ...base.hStand(t),
      neck: 0.42 + 0.08 * sin(a),
      hr: [-0.24 + 0.05 * sin(a), 0.93 + 0.05 * cos(a * 2), 0.14],
      sw: [0.12 * sin(a), 0.98, 0.1 * cos(a)],
    };
  },
});
