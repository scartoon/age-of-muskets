# Dragoons on foot, seen close

The map's battle decides that a squadron of dragoons gets down, where and for how long (its `js/afoot.js`, `u.afoot`). This directory only
shows it. `rules.js` says who is a dragoon and how he stands on foot, `afoot.js` moves the men between their horses and the ranks and draws
the horses and their holders, `clips.js` holds the movements, `shapes.js` the bridle from horse to horse.

Each man stays himself: the same face, dress and horse before, during and after. While the unit is on foot its ranks are an ordinary unit of
`js/field/`; only the horses and the holders are here.

## Evidence

| What is shown                                                                          | Source                                                                                                 | Confidence                                                                    |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Horses tied together by their bridles, "in a fashion that made quick release feasible" | Chandler p. 49                                                                                         | good                                                                          |
| Two or three men of a troop hold them                                                  | Chandler p. 49                                                                                         | good                                                                          |
| Three ranks on foot                                                                    | Chandler pp. 48-49                                                                                     | good for the drill                                                            |
| All have a musket with a flintlock, carried on a sling, and a bayonet; no pikes        | Chandler p. 35 (carbine, bayonet, hatchet, broadsword; "musketeers mounted"); a carbine is a flintlock | good for bayonet and pikes; the full length of the musket and the sling: ours |
| Boots                                                                                  | Chandler p. 35, "heavy boots"                                                                          | good; ours are dark leather to the knee                                       |
| Drummers, and no trumpets                                                              | Chandler p. 45                                                                                         | good                                                                          |
| Small standards of horse, carried on foot by the cornets                               | that dragoons had their own small colours is well known; the pattern is the one our cavalry carries    | the pattern: guess                                                            |
| No chaplain, surgeon, fifer or officers with espontons among them                      | they come with one squadron, not with a battalion                                                      | ours                                                                          |

Nothing says that dragoons fought on foot at Fleurus on 1 July. See the map's SOURCES-dragoons.

## Ours

How a man swings himself down, the seconds for each step, that everybody ties his own horse and then runs to his place, that the front rank
goes first, how close the tied horses stand, that the holder stands before them, how horses are led away, and that men killed on foot leave
horses standing without a rider.

## For others

- `troops.afoot.camps` holds what is on the field: horses with places, men with what they are doing (`stage`).
- A unit whose men are between saddle and ranks has `s.camp`: leave its men alone, the camp moves them.
- `formOf(u, set)`, `filesOf(u, form)` and `dress(u)` in `rules.js` instead of `set[u.type]`, `men0 / ranks` and `LOOKROW[u.look]`.
