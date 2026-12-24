# The battle seen from the field

`film.js` draws the command map's battle close up. This note is about the slip that says who somebody is; the rest is explained at the head of each file.

- `slip.js`: the slip of paper. It tells of a unit, and close by also, in one small line below that, what the one man pointed at is (`title` from `words.js`; its longer sentences are not shown at present). A click or a touch keeps it with him, even when he is hit.
- `who.js`: who is under the pointer, among everybody drawn one by one, and where he is now.
- `words.js`: what is said of him. `ABOUT` is what he was there for; `ranks()`, `people()`, `gunner()`, `rider()` and `fallen()` say what he is doing, read from the same state that moves him; `mood()` from his fear and courage (`minds/`).
- What a man does while he loads is named in `draw/load-poses.js` (`'now'`), beside the movement itself.
- The man pointed at is lit round his edges: `Men.lit`.

`doing.js`: what a unit is doing at this moment and why, in two sentences. It reads `u.state`, `u.does` (the blessing, the hats and so on) and
`u.why`, the reason each commander keeps in the map's `wits.js`. It imports nothing, so the map can use it too. A new `u.why` needs a line in
`REASONS`; without one the slip only says what is seen. Of the enemy the reason is told only where anyone could see it.

Nobody is given a name we do not know. Of the Allies we do not know which regiment stood where, and the slip says so.

| What the slip says                                                           | Source                                                                              | Confidence                                                   |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| One shot a minute is good; as many as half may fail                          | Chandler, p. 76                                                                     | good; half is his upper figure, for damp weather and raw men |
| Hits very little past sixty yards                                            | Chandler, chapter "The Foot", on the matchlock ("over 60 was exceptional")          | good                                                         |
| French pay: musketeer 5 sols a day, trooper 7, dragoons 6                    | Lynn, section on soldiers' pay                                                      | good for the French; not said of the Allies                  |
| Sergeants in their forties, most men in their twenties                       | hospital records of Chartres, 1685-88, in Lynn, pp. 322-323 (average 44 and 28)     | fair: one hospital, French; also said of the Allies          |
| Ensign and cornet the lowest officers with a command                         | Lynn, on regimental command                                                         | good                                                         |
| Chaplain and surgeon paid the same                                           | Lynn, on hospitals; figures of the War of the Spanish Succession                    | fair: some fifteen years later                               |
| Lead balls kept in the mouth                                                 | Ordre op de handelinge van musquet en pieck, 1681, p. 11                            | good for the Dutch                                           |
| Pikes gone within some fifteen years, fusils for all in about ten            | Chandler, on the pikeman ("by about 1703"); Lynn, on the ordinance of December 1699 | good                                                         |
| A trumpeter is sent to summon a town                                         | La Colonie                                                                          | good                                                         |
| One kettledrummer to most regiments of horse                                 | Chandler, "The Horse"                                                               | fair                                                         |
| The work of each gunner                                                      | Saint-Remy in Chandler, see `cannon/duties.js`                                      | good; carrying powder from the rear: ours                    |
| Drivers often hired civilians                                                | Chandler, on the artillery's drivers                                                | good                                                         |
| Brigades bear the name of their brigadier                                    | Beaurain, as used in the map's `army.js`                                            | good for the French; that he was on the spot is assumed      |
| Blessing on their knees before the battle; “Vive le Roy” and hats in the air | Donneau de Visé, Relation (1690), pp. 147-148                                       | good                                                         |
| A general discharge into the air after the victory                           | Relation, pp. 187-189; Sourches III, p. 506                                         | good                                                         |
| That they cheer because the enemy breaks or a flag is taken                  | ours                                                                                | guess                                                        |

The rest (what a surgeon, a chaplain or an aide did in general, the boots, the look of a flag) is general knowledge, not looked up for this.

What he feels is ours: it follows from the rules in `minds/`, not from any record of that man.

## The ground wears

`wear.js` keeps, for every square of 5.6 metres, how much has passed over it. `land.js` draws it: corn is trodden flat at once; under many feet, hooves and wheels
the earth is broken up and really sinks, and within about 80 metres of the eye the mesh itself is uneven. `land.height()` includes the sinking, so men, guns and
everything else stand on it. The battle never reads it. The map draws strokes from the same numbers (`B.wear`).

| What one sees                                                              | Source                                                                  | Confidence |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------- |
| Cannonballs plough furrows and throw up earth; no craters                  | Chandler, p. 183, for the stones and earth; field guns fired solid shot | good       |
| Horse wears the ground more than foot, ploughland more than meadow or road | ours                                                                    | fair       |
| It sinks by 2 to 8 cm at most on dry ground, up to 20 when wet (`G.wet`)   | ours                                                                    | guess      |
| How many must pass before it is broken up                                  | ours                                                                    | guess      |

## Hits, and blood

`blood.js`: what flies when a ball strikes a man or a horse, and the blood on the ground. `draw/stains.js`: the blood on his coat, and a limb that is gone,
both handed to the shader inside the number for dirt. The player chooses `full`, `little` (small stains, no torn limbs) or `none`: `blood.set()`, kept
in the browser. Cost: one draw call for 12,000 patches on the ground; a thousand wounded cost no more than a thousand dead.

| What one sees                                                                              | Source                                                          | Confidence         |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------- | ------------------ |
| Musket ball: small hole in front, larger behind; bits of cloth; little blood at first      | Longmore, _A Treatise on Gunshot Wounds_ (1861), on round balls | good, though later |
| Cannonball: carries away all before it; a limb is taken off level                          | the same                                                        | good, though later |
| A sudden flow at the moment of the wound, then little: torn vessels close                  | the same, on primary hemorrhage                                 | good               |
| Dust from the coat, the sizes of drops, clouds and patches, how fast a stain spreads       | ours                                                            | guess              |
| Neighbours spattered: "my coat was covered"; twelve grenadiers and an officer down at once | La Colonie at the Schellenberg, 1704                            | good               |
| Hats, broken muskets and splinters thrown along the ball's way                             | ours                                                            | fair               |
| No head is shown torn off, though it happened                                              | our choice                                                      |                    |
