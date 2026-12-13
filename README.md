# Lantern Wardens

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nanagajah244/makefun-best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/nanagajah244/makefun-best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A turn-based tactics skirmish: five wardens hold a marsh causeway against
seven raiders and keep the lantern shrine lit. Position on hills and in
reedwood, preview every shot (damage, hit %, crit %, counterattack and every
terrain modifier) before you commit, and read the battle log to learn why a
shot missed.

## The game

- **Board:** 12×9 grid, two hand-tuned maps (Marsh Causeway, Flooded Steps),
  terrain with real effects — reedwood +20 evade, hills extend ranged units
  to +1 range and +15 accuracy, marsh costs 3 movement and exposes the
  defender, ruined walls block line of sight, the shrine mends adjacent
  wardens, deep water is impassable.
- **Wardens (5 classes):** Lancer (shove on hit), Archer (range 2–3, never
  adjacent), Warden (Bulwark Aura: adjacent allies take 2 less damage),
  Ember Mage (range 2 with splash), Mender (heal 8 within 2 tiles).
- **Raiders (3 classes):** Brute, Skirmisher and Slinger with readable AI —
  they score every reachable shot, hunt wounded wardens, and will attack the
  shrine itself.
- **Turns:** clear Player/Enemy phase banner, turn-order strip, each unit
  acts once per round, acted units grey out with a check.
- **End:** victory when every raider falls; defeat if the wardens fall or the
  shrine's light goes out. End screen shows turns, survivors and seed, with
  Restart and New Map. Story/Standard/Hard difficulty, deterministic seeded
  RNG (seed shown on screen), generated WebAudio bleeps with a mute toggle.

## Controls

Mouse: click a warden → blue tiles are movement (dotted path shows cost) →
click a raider in red range for the damage preview → Confirm or Cancel.
Undo Move takes a move back before acting.

Keyboard: arrows move the cursor, Enter/Space select or confirm, Tab cycles
unacted wardens, W wait, U undo, E end turn, O overview (terrain letters),
M mute, H help, Esc cancel.

## Run it

Serve the `game/` folder with any static file server and open `index.html`,
for example:

```sh
npx serve game
# or
python3 -m http.server --directory game
```

The game is fully static and offline: no network requests, no build step,
no external assets (all art and sound are generated in code).

Hand-in build (Node 22, standard library only):

```sh
node main.ts
```

This copies `game/` and `screenshots/` to `/output` (or
`MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` via `buildDossier` from
`vendor/makefun-game.ts`. Output is byte-for-byte deterministic.

## Layout

- `game/index.html`, `game/style.css` — page shell and panels
- `game/src/maps.js` — terrain definitions and the two maps
- `game/src/units.js` — warden and raider classes
- `game/src/board.js` — seeded RNG, movement ranges, line of sight
- `game/src/combat.js` — damage preview and resolution
- `game/src/ai.js` — raider decision-making
- `game/src/render.js` — canvas terrain, silhouettes and overlays
- `game/src/audio.js` — generated WebAudio effects
- `game/src/main.js` — game state, input and turn flow
- `main.ts`, `vendor/makefun-game.ts` — deterministic hand-in build

## License

MIT — see [LICENSE](LICENSE).

<sub>Entered on [make.fun](https://make.fun/?ref=71apvwr5&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
