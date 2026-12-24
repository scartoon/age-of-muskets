# Soldiers, shots and flags for the closer view

Made from the 3D game (`game/js/field/` in the repository) with `node tools/field.mjs <folder>`. Change it there, not here.
Needs three.js as `three` in the page's import map. `models/men.json` is 1 file, loaded once.

```js
import { Flags, loadMen, Men, Smoke, Troops, wind } from './field/js/field/index.js';
await loadMen('field/models/');

const men = new Men(scene, height); // height(x, z) in metres
men.begin(figure => (figure === 'horse' ? 4000 : figure === 'pike' ? 1 : 12000)); // room for this many in view
const land = { uniforms: { uH, uSize, uCells }, glsl: 'uniform ...; float groundY(vec2 p){ ... }' }; // the same ground, for the graphics card
const shots = new Smoke({ cam, scale: 1, alpha: 1, land });
shots.begin();
const troops = new Troops(men, shots, height, { flags: new Flags({ scene, height }) });
```

Every picture, after the camera's matrixWorld is set and with t, dt in seconds of battle (dt 0 when paused):

```js
wind.value.set(windX, windZ);
men.start(cam, [18, 70, 190]); // smaller distances are faster
// or men.start(cam, lod, d => size): men at d metres drawn larger than life, fewer of them, in plain blue or red
troops.frame(units, t, dt, eye, seen); // eye: { x, y, z }
men.done();
shots.frame({ t });
```

Draw a unit's block only if `!troops.has(unit)`. Batteries are drawn by `Guns`, below.
Draw `shots.scene` with the same camera into the smoke buffer, after the haze sheet. Set `uDepth`, `uRes` (size of that buffer)
and `uNF` (near, far) in `shots.mesh.material.uniforms`. Its colour is already multiplied by its opacity, as the haze's is.
`time.value` (also exported) moves the flags and heads: add real seconds to it.

`example-view.js` is army-command/with-plan-and-zoom/js/view.js with all this done. It also shows that the shot smoke sits
on top of the haze sheet: thin the haze (`uFade`) near the camera, or the same smoke is seen twice.

## What a unit needs

`id, x, z, h, w, men, men0, type 'foot' | 'horse' | 'gun', side, look, state, speed, seed`, as in battle.js. Units are only read, never changed.

| state                 | what the men do                                                                                                                                                                                                                                                                   |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| steady, moving        | stand, or walk, trot or gallop at the speed they really move                                                                                                                                                                                                                      |
| firing                | the French fire by ranks, those in front kneeling, the Allies by platoons: they level, aim for about 2.5 seconds and fire together at the moment of the shot in `B.shots` (`u.due`, `u.volley`; see volleys.js). Then each man loads at his own pace, 35 to 40 seconds, and waits |
| charging              | gallop                                                                                                                                                                                                                                                                            |
| melee                 | both sides close the last metres and strike                                                                                                                                                                                                                                       |
| broken                | run, scattered; the colours vanish                                                                                                                                                                                                                                                |
| any, when `men` drops | that many fall, mostly in front, and stay where they fell; the men behind step up                                                                                                                                                                                                 |

Settings (`SETTINGS` in troops.js, or the last argument): reach, ranks and spacing, misfires (`VOLLEY` in volleys.js has the times between the words of command), who carries bayonets, colours, and `onShot(x, y, z, unit)` for sound.

## Good to know

- Looks only. Which man falls, or misfires, has no effect on the battle, and hit numbers must come from battle.js or the battle tables.
- Tested in that view with 64,000 men: up to 25 units and 10,000 men near the camera take 1 to 4 ms of processor time a picture, on a
  machine with no graphics card. Not yet tried on a real one.
- Bodies: at most 12,000, oldest go first. Units that lose men out of view leave bodies too.
- Our estimates: misfires (30%, as in battle.js), the share of fusils (6 in a company of 50 is sourced, applied to all), files closing up at once.
  The three ranks firing with those in front kneeling: Chandler pp. 115-116. Most looks and flags are invented, see looks.js and flags.js.
- Batteries: `Guns` (guns.js), called after `troops.frame` with the same arguments. Which pieces stood at Fleurus, the crews' loading time and the recoil are guesses, see js/cannon/data.js. Who does what, where each tool lies and who may hold it: js/cannon/duties.js.
- What a man has in his hands (match, flask, charge, ball, wad, ramrod, bayonet) is drawn only from the step at which he takes it to the step at which he puts it back: `LOADING` in js/draw/load-poses.js, js/draw/kit.js.
- Not here: drummers, squares, pikes, trodden corn, seeing your own men through smoke.

## The whole zoomed-in view: `Film`

`js/film/` draws the battle of the command map as the 3D game does: `new Film(canvas, G, B)` after `loadMen()`, then `draw(camera, metres)` for each picture, `size(w, h)`, `height(x, z)` and `setQuality('low' | 'medium' | 'high')`. G is the ground from the map's `loadGround()`, B its `Battle`.

- `land.js` ground, roads, streams, corn, trodden paths. `growth.js` trees and hedges. `town.js` villages. `vapour.js` banks of smoke. `far.js` everyone more than 340 m away, placed by the graphics card.
- Heights and men are at true scale. Beyond about 1,000 m men are drawn up to 2.2 times too large, or they would flicker.
- The sun stands where it stood on 1 July at the hour of the battle. Weather, wind, hedge plants and house colours are guesses.

Houses and trees: give `Troops` a setting `solid` (`Obstacles` in `obstacles.js`, filled with `add()`), and files part before
anything in their way and close up again behind it; nobody is ever drawn inside. `film/` fills it from its own buildings and trees.

## Pikemen

`pikes.js` says who carries a pike, where he stands and what he does; the postures are in `../draw/pike-poses.js`, breastplate and drawn sword in `../draw/kit.js`. They are part of the battalion's men. The map's battle decides everything: `danger()` only reads it (`u.alarm`, if it is set, comes first).

| What                                                                                       | Rests on                                                                                       | Confidence                                                                                                                      |
| ------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| One man in five, French                                                                    | 10 pikemen in a company of 50, 1690 (Chandler p. 110; Lynn p. 471)                             | good                                                                                                                            |
| One in five, Allies                                                                        | "most battalions" about 1690 (Chandler p. 110). Boxel, 1673, still has one in three            | fair                                                                                                                            |
| None: Fusiliers, Bombardiers, dragoons on foot (`../afoot/`)                               | the Fusiliers had neither musketeers nor pikemen (Lynn, on the artillery)                      | good; Bombardiers: our guess, also artillery                                                                                    |
| All Germans on the Allied side have pikes                                                  | nothing found on these regiments; the emperor's own army had none in 1687 (Lynn p. 471 n. 103) | guess                                                                                                                           |
| In one body in the middle of the line                                                      | Chandler p. 110; Puysegur in Lynn p. 480: they "always remained massed in the center"          | good. A royal order of the 1670s or 80s puts a quarter on each wing (Lynn p. 479); Puysegur's words suggest it was not followed |
| 4.7 m long                                                                                 | French pattern of 1666, 14 feet 6 inches (Lynn p. 457); Boxel: 15 Rhineland feet               | good, if Lynn's feet are the king's                                                                                             |
| Breastplate, no helmet                                                                     | Giffart's plates, figs 71 to 85; the last corselets went about 1697 (Chandler p. 85)           | fair: many had a leather coat instead by then                                                                                   |
| At the halt heel on the ground; carried upright; on the march sloped on the right shoulder | Giffart, figs 71, 72, 75, 83                                                                   | good for the postures; when which is ours                                                                                       |
| Level at the shoulder against foot, from a hundred paces when attacking                    | Giffart, figs 74, 78; order in Lynn p. 479                                                     | good                                                                                                                            |
| Against horse the heel against the foot behind, the sword drawn and crossed over the pike  | Giffart, figs 79, 80                                                                           | good; two ranks so and the third level: ours                                                                                    |
| Upright while the musketeers fire                                                          | Lynn, on the bayonet: some troops "rest on their pikes while others fired"                     | good                                                                                                                            |
| In the hollow square they stand round the outside, the musketeers sheltered behind         | Chandler p. 111                                                                                | good. One rank is what their number gives. Boxel has three ranks of musketeers outside them                                     |
| Seven in ten throw the pike away in a rout                                                 | the French threw theirs away at Steenkirk, 1692, to take up fusils (Lynn p. 458)               | that it happened, good; share and occasion ours                                                                                 |

## Against horse at the side or back

`brace.js` draws what the map's battle decides in its own `js/brace.js` (`u.brace`); it decides nothing. The far view (`film/far.js`) has the same shapes.

| What one sees                                                                                         | Source                                                                                      | Confidence                                    |
| ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | --------------------------------------------- |
| The end of the line wheels back a quarter circle: an L                                                | Bland, _Treatise of Military Discipline_ (1727), ch. VII, as quoted in the map's `brace.js` | good; not contemporary                        |
| Grenadiers guard the ends                                                                             | the same, ch. VIII; Kane, pp. 110-113                                                       | good; not contemporary                        |
| Fire held until 25 or 30 paces                                                                        | Bland, ch. IX                                                                               | good; not contemporary                        |
| Fire to the sides and the rear, so some must face there                                               | Chandler, p. 103                                                                            | good for 1703; which ranks face about is ours |
| The lane between two fronts back to back, with officers and drummers in it; how many go to the ends   | ours                                                                                        | guess                                         |
| A battalion in divisions, one behind the other: its outer four files face outward, its last one about | ours                                                                                        | guess                                         |

## Round a house

A battalion or squadron that meets a house, a gun, a cart or anything else it cannot walk over keeps its front and its dressing. Only the
files that would walk into it leave their places (`gaps.js`): they fall back behind their neighbours, go round at the nearer side in a
short column, and run up to their places again on the far side, file by file. For a tree or a post a man just steps aside (`obstacles.js`).
The same for men near the camera (`troops.js`) and far away (`film/far.js`, in the vertex shader). The battle itself no longer makes a unit
narrower for one house, only for villages and roads.

| What                                                       | Evidence                                                                                                                                                                                      | Confidence |
| ---------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------- |
| Ranks broken on purpose at a house or wall, formed beyond  | Chandler, Art of Warfare in the Age of Marlborough, about p. 123: the battalion was "broken" and formed again round its colours; Schomberg liked it; it needed good discipline and was a risk | good       |
| Only the files in the way go, the rest keep their dressing | Known from later drill; no text of 1690 found                                                                                                                                                 | fair       |
| Behind which files they go, how fast, how many abreast     | OURS (`GAPS` in gaps.js)                                                                                                                                                                      | guess      |
| Levelled pikes and bayonets of the ranks behind            | Pikes between the files, bayonets held up: OURS, so that nobody is run through by the man behind him. All three ranks level against foot: Giffart; Lynn p. 457                                 | fair       |

**Nobody inside anybody.** `apart.js` keeps men, horses, guns, limbers, carts, the fallen and walls apart, all solved together. Counted in
64 places of four battles, for every 10,000 men and horses drawn near the camera:

|                                   | before | now |
| --------------------------------- | ------ | --- |
| touching another                  | 42     | 5   |
| well inside another               | 21     | 1.3 |
| in a wall                         | 8      | 0   |

What is left: horses in a squadron that turns or closes up, a few officers side by side, horses that stand over the fallen.
