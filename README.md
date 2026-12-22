# Age of Muskets

A battle game in the browser, set in the age of pike and shot. The first battle is Fleurus, 1 July 1690, in the Nine Years' War, French against Dutch and German troops. You command about 1,000 men a side (up to 20,000 on the field). Orders travel by courier, a matchlock takes about a minute to load, and smoke drifts and blocks sight. Historical accuracy comes before gameplay.

Built with three.js. There is no build step: the browser runs the files in `game/` as they are.

## Run it

```
python3 -m http.server 8000 --directory game
```

Then open http://localhost:8000. Opening `index.html` directly as a file does not work, because browsers block modules loaded that way. The lettering comes from Google Fonts, so without a connection you get plainer fonts.

## Layout

| Where | What |
|---|---|
| `game/index.html`, `game/css/` | The page, menus and battle screen |
| `game/js/data.js` | Every historical number, with its source and how far to trust it; weapons, units and words of command |
| `game/js/sim.js`, `ai.js` | The battle itself: orders, firing, movement, melee, morale; and the enemy commander. Runs without a browser |
| `game/js/field.js` | Ground, crops and buildings |
| `game/js/render.js`, `models.js`, `anim.js`, `clips.js` | Drawing, soldier models, animations and their lengths |
| `game/js/audio.js`, `ambience.js`, `carry.js`, `music.js`, `replies.js` | Gunfire and voices, marching and countryside, how sound travels, music, unit replies |
| `game/js/main.js`, `tips.js` | Start-up, mouse and keys, interface, tooltips |
| `game/models`, `music`, `sounds`, `voices` | Files made by `sources/` |
| `game/lib/` | three.js |
| `sources/` | Scripts and data that make the models, sounds, voices, music and ground. See [sources/README.md](sources/README.md) |
| `CREDITS.md` | Everyone whose work is used, with licences |

## Publish

The game is published as a private Claude artifact, "Fleurus 1690": https://claude.ai/artifact/SZWkRU7qfkQnXzUdqs9f4k. To update it, publish the contents of `game/` to that same artifact, with `index.html` at the top. Use only html, js, css, json and mp3 files: other types, such as `.bin`, do not reach people who open a shared link.

Any other web host works too: upload the contents of `game/`.

## Rules

- Work on a branch and open a pull request. `main` should always hold a version that plays.
- A new historical number goes in `game/js/data.js` with its source and confidence.
- Never commit scanned books, long extracts from them, map scans or original recordings.
- Anything borrowed gets a line in `CREDITS.md`. Names under CC BY and CC BY-SA must also stay visible in the game, under "Sources and controls".
- No licence has been chosen for the game's own code.
