# How the game is put together

The browser runs these files as they are. There is no build step.

## The one rule

The simulation knows nothing of the picture, the sound or the screen. It moves men, notes what happened in `sim.events`, and can run in Node without a browser. Everything else reads it and never writes to it, except by giving an order through `sim.issue`. This is why detail can be cut on a slow machine without changing the battle.

```
content  figures, words, scenarios          core  maths, dice
    \                                         /
     arms, orders  ->  sim  ->  events  ->  draw, sound, ui
                        ^                              |
                        +---------- orders ------------+
```

| Folder | What is in it |
|---|---|
| `js/content` | Everything that is fact or wording: `facts.js` (each historical number with its source and how far to trust it), `weapons.js`, `armies.js`, `words.js` (commands), `replies.js` and `answers.js` (what officers say), `ground.js`, `clips.js` (movements and their lengths), `scenarios/` |
| `js/core` | Maths, and the battle's own dice with a seed |
| `js/arms` | One file per arm: musket, pike, horse, and persons (general, courier) |
| `js/orders` | One entry per order. Buttons, keys, tooltips, answers, couriers and the enemy commander all read this list |
| `js/sim` | The battle. `sim.js` holds the men in flat arrays and steps them 30 times a second; each other file is one subject (fire, movement, melee, morale, space between units, smoke...) |
| `js/impact` | The shock of a charge: its simulation, movements, picture and figures together |
| `js/draw` | The picture. `view.js` runs it, `quality.js` holds the graphics levels, `men.js` draws soldiers (`crowd.js` feeds it from the battle) |
| `js/field` | Soldiers, shots and flags for other scenes: the closer view of the command map. `tools/field.mjs` copies it out |
| `js/film` | The command map's battle seen from the ground: this game's picture over kilometres of real country |
| `js/sound` | Guns, voices, marching, how sound carries, music |
| `js/ui` | The screen. `desk.js` holds what is selected and sends orders; the rest shows things or reads the mouse and keys |
| `js/events.js` | The list of everything that can happen, and what each event carries |
| `js/main.js` | Makes all of these and runs the loop |

## Troops that act by themselves

`js/sim/officers.js` leads units without the player: `new Officers(side)` in `sim.ai`, then `assign(sim, units, { kind: 'attack' | 'hold' | 'support' })`. They keep the line, choose how to fire, form square, lead shaken men off and bring them back, and the second line fills gaps. The enemy's `Commander` is built on it. The player's units still wait for orders.

To run a battle without a browser: `const sim = new Sim({ scenario })`, then `sim.step(1 / 30)`, emptying `sim.events` after each step. See `tests/battles.mjs`.

## To add something

| To add | Do this |
|---|---|
| An order | An entry in `js/orders/`, listed in `index.js`. Its button, key, tooltip and courier follow. Give it lines in `content/answers.js`, or it gets a general answer |
| An arm | A file in `js/arms/`, listed in `index.js`. Ask `u.T.mounted`, `u.T.pikes` and so on in the code, never the name of an arm |
| A way of firing | An entry in `js/sim/drills.js`, named by an army in `content/armies.js` |
| A battle | A file in `js/content/scenarios/`, passed to `game.start` in `js/main.js` |
| A weapon | `js/content/weapons.js`: loading, misfires, spread, smoke |
| A movement | A line at the end of the list in `content/clips.js`, and a pose of the same name in `draw/foot-poses.js` or `horse-poses.js` |
| A rule that can be switched off | `js/content/rules.js`. Couriers are there, off for now: orders take effect at once |
| Something in the battle | A part in `js/sim/parts.js`: `begin(sim)`, `step(sim, dt)` |
| Something to see | A part in `js/draw/parts.js` |
| Something to hear | A part in `js/sound/parts.js` |
| Something on the screen | A part in `js/ui/parts.js` |
| A sound in a pack | Put the file in `sounds/<pack>/` and run `npm run packs` |

A part listens to events by having `on = { rout(event) { ... } }`. Each `parts.js` says at the top which methods it may have. Prefer a part to a change in the core.

## Keep in mind

- Only the simulation rolls the dice in `core/random.js`. Drawing and sound use `Math.random`, or the battle would depend on the frame rate.
- `sim.x[i]`, `sim.st[i]` and the like are typed arrays, one value for each man. Do not make objects per man in the loop. Every arm has the same fields in the same order, because Chrome is much faster that way.
- Metres, seconds, radians. A man with heading 0 looks towards +z, and his right hand is towards -x. What is drawn glides between the last two ticks.
- A new number from history goes in a facts list with its source and confidence, and then shows by itself on the page "Sources and controls". A guess is marked as one.
- Voices may be shifted down in pitch, never up.

## Tests

`npm install` once, then:

| Command | What it does |
|---|---|
| `npm run test:battles` | Plays six fixed battles and compares every man with `tests/battles.json`. After a change that is meant to alter the battle, look at what it lists, then run `node tests/battles.mjs record`. Record again too after changing to a new version of Node, whose sines may differ in the last digit |
| `npm run test:screen` | Plays the game in Chromium through the mouse and keys. Set `CHROME` to the browser's path |
| `npm run speed` | Time for one tick with 20,000 and 50,000 men |
| `npm run lint`, `npm run format` | Checks and formats the code |
| `npm test` | Lint, battles and screen |
