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
| `game/` | The game. `js/` is the code, the other folders are pictures, models and sound |
| [game/ARCHITECTURE.md](game/ARCHITECTURE.md) | How the code is put together, how to add an order, an arm, a battle or a sound, and how to test |
| `sources/` | Scripts and data that make the models, sounds, voices, music and pictures. See [sources/README.md](sources/README.md) |
| `CREDITS.md` | Everyone whose work is used, with licences |

## Publish

The game is published as a private Claude artifact, "Fleurus 1690": https://claude.ai/artifact/SZWkRU7qfkQnXzUdqs9f4k. To update it, run `npm run packs` in `game/`, then publish `index.html`, `css`, `img`, `js`, `lib`, `models`, `music`, `voices` and `sounds` to that same artifact. The single files in `sounds/drill`, `impact`, `melee` and `replies` can stay behind, because the packs hold them. Use only html, js, css, json, mp3 and webp files: other types, such as `.bin`, do not reach people who open a shared link.

Any other web host works too: upload the contents of `game/`.

## Rules

- Work on a branch and open a pull request. `main` should always hold a version that plays.
- A new historical number goes in `game/js/content/facts.js` with its source and confidence.
- Never commit scanned books, long extracts from them, map scans or original recordings.
- Anything borrowed gets a line in `CREDITS.md`. Names under CC BY and CC BY-SA must also stay visible in the game, under "Sources and controls".
- Run `npm test` in `game/` before merging.
- The game must stay free of charge: some of its battle music allows non-commercial use only.
- No licence has been chosen for the game's own code.
