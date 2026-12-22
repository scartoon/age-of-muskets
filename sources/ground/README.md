# Fleurus battlefield data

Open `viewer/index.html` through a web server to fly over it. Metres. Origin 50.5 N, 4.54 E. **x east, z south.** Square 11,329 x 10,007 m. Loader without graphics: `viewer/js/ground.js` (gives `height(x,z)`, `classAt(x,z)` and all lists). The data is in `viewer/data/`.

| File | Holds | Evidence |
|---|---|---|
| viewer/data/height.png | 567 x 501 heights, (R*256+G)/400+80 m | EU-DEM (about 25 m survey), modern earthworks smoothed (13.8% of the square repaired), brooks cut 1.6 m (our guess) |
| viewer/data/cover.png | 4 m land cover. class = grey>>4, strip shade = grey&15. Classes in fleurus.json | Woods, meadow, orchards: Ferraris 1770s, read by colour. Crops and strips: OUR GUESS, three-field pattern |
| viewer/data/fleurus.json | villages, castle, mill, streams, pond, roads, 1,479 building footprints | Ferraris. Roads traced by eye, main ones only. Church sites, the mill site and all heights and looks of buildings: guess |
| viewer/data/hedges.json | hedge shrubs x, z | Dark lines on Ferraris, read automatically; some are map hatching, not hedges |
| viewer/data/troops-1692.json | battle lines and march | 1692 plan fitted through nine villages; a check gave errors of about 600 to 1,400 m |

Rye and wheat are placed on purpose along the French flank march, because accounts say tall corn hid it.
Not used in the data: Walloon 0.5 m laser terrain (licence not confirmed for a shared game).
Credit for heights: produced using Copernicus data and information funded by the European Union; Mapzen terrain tiles.
Do not redistribute the Ferraris scan itself (SPW copyright notice); only positions were taken from it.

## Close-up detail (viewer)
`ground.js` also gives `brookDistance(x,z)` (metres to the nearest brook, capped at 16) and `crossings` (road over brook). `height()` is the bank level: the 1.2 m deep channel, within 3.4 m of the centre line, is only in the drawn mesh, so a simulation must slow or block men there itself.
Detail levels sit in one table, `DETAIL` in view.js. "High" adds window frames, shutters, fences, hayricks, haycocks and fuller trees. Triangles drawn at 1280 x 760: about 2.4 to 2.6 million on Medium, 3.7 to 4.7 million on High.
Channel size, reeds, bridges, haycocks and dung heaps are OUR GUESS.

## Houses and farms (`village.js`)
No period picture of these exact villages was found. Forms come from:
- Albums de Croy, painted about 1595-1611 (best: farm of la Cattoire at Blicquy, Hainaut, well west of the field; also Cordes, Frasnes-lez-Anvaing, Monceau-Imbrechies pen drawing). Shown: separate buildings of different heights round an open yard; low dwelling with steep roof, two chimneys and dormers; barn with dark thatch and clipped gable ends; timber gate frame; village houses of one low storey, ochre walls, brown thatch, loft hatch in the gable, paling fences. Caution: window counts and colours in these views are unreliable (C. Mathieu, http://cecab-chateaux-bourgogne.fr/Documents/Articles/chateaux-et-atlas/244-267%20Mathieu%20Croy.pdf).
- Same article: ordinary country houses were daub and timber frame; farms begin to use brick and stone from the 17th century; farm dwellings in Hainaut stay low.
- Walloon heritage inventory of Les Bons Villers (Mellet, Frasnes, Villers-Perwin, Wayaux): surviving 17th-century brick and rubble farms, rubble plinths, clipped gables, kicked-out eaves, gate towers, a few two-storey dwellings and round corner towers.
OUR GUESS: which plot had which type, and the shares (most village houses daub or timber, large farms about 60% brick).
Yards of the 124 courtyard farms are now stamped as class 7 (trodden earth) by `ground.js` at load, not in cover.png.

## Key of the 1692 plan (Grandmont Vedeau, published by De Fer; Gallica btv1b84067522)
Original spelling, long s modernised; [..] is lost where the sheet is folded or damaged.

- A. Velaines, où nous vinmes camper apres Froidmont.
- B. Fleurus, où nous couchames apres la bataille.
- C. Vagny, que Mr de Gournai laissa à droite.
- D. Heppenie, où étoit la droite des ennemis.
- E. St Brice, où étoit la gauche des ennemis.
- F. Marbais au dessous duquel nous menames nôtre droite.
- G. St Amant, chateau derriere lequel étoit la gauche des ennemis.
- H. Ligni, chateau aupres duquel on construisit le petit pont.
- I. Seconde ligne de nôtre Cavalerie.
- K. Où on laissa le gros équipage.
- L. Seconde ligne de nôtre Infanterie.
- M. Ligne de nôtre Artillerie.
- N. Premiere ligne de nôtre Infanterie.
- O. Premiere ligne de la Cavalerie; tout cela est l'ordre avec lequel on marcha le jour de la bataille depuis Velaines jusqu'aupres de Fleurus.
- Les points noirs marquez de N.O. en H marquent la marche que Mr de Luxembourg fit faire à la premiere ligne d'Infanterie et de Cavalerie pour aller au pont de Ligni H. Apres quoi on se mit en bataille devant St Amant G. Ensuite on passa sur la droite à la faveur des côteaux, où l'on voit les lignes d'Infanterie et de Cavalerie P. et Q.
- Où nous nous mimes en bataille sous deux lignes R. S.
- Mr de Gournai qui étoit audessous de Fleurus avec les Secondes lignes d'Infanterie et de Cavalerie I. L. alla presque jusqu'au ruisseau d'Heppenie, où il se mit en bataille sous deux lignes 1 et 2, audessous de Vagny.
- T. V. les lignes allant de D en E. G. sont celles sous lesquelles l'armée ennemie étoit en bataille d'abord.
- X et Y marquent comme ils se remirent en bataille se voiant envelopez.
- Les 2 lignes de gros points noirs marquent comme sur la fin de la bataille nos lignes se rejoignirent, et furent en face des ennemis, où nous demeurames maitres du champ de bataille.
- 3 et 11. où les ennemis se retirerent du côté de Nivelle. 4. Farsiene. 5. Charleroy. 6. Gerpines.
- 7. Ham pres duquel on fit le pont sur la Sambre, l'endroit où on [..] marqué par des points longs.
- 8. Froidmont ou on coucha. 9. Où on passa le pont de pierre le matin. 10. la plaine où l'Infanterie se mit en bataille le jour d'auparavant la bataille.
- On the drawing itself: "Baterie ennemie" by a small mound between Fleurus and St Amant.

## Rebuilding
`tools/` ran in the order terr.py (heights), seg.py (reads the map), build.py, troops.py, in a scratch folder `/tmp/f`. seg.py and build.py need a scan of the Ferraris map (`dl/ferr4k.jpg`), which is under the SPW's copyright notice and is not in this repository. The results are, in `viewer/data/`.
