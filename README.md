# ARUNIKA — Land the Rover, Bank the Data

[![make.fun](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/hoddlr/best-space-exploration-game-20261204-1200-entry/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/hoddlr/best-space-exploration-game-20261204-1200-entry/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200)

A 2D top-down space exploration game for the make.fun bounty
**Make the best space exploration game** — 3 systems, 14 worlds, 68 survey
sites, 30 sols to bank 500 DATA before the mothership departs.

Fly the survey vessel ARUNIKA with real thrust, drift and gravity. Scan worlds
from orbit — ping rings answer and reveal traits, value and hazard. Land the
rover on a side-view surface to collect samples and mine ore. Ore refines into
fuel, and every burn is a bet: the outer worlds pay more. Discoveries change
the next move — ruins mark fuel caches, storms warn, rich worlds point onward.
Everything is drawn procedurally by the game's own code, and every sound is
synthesised Web Audio. No external assets, no network.

## Play

Serve the game folder with any static server and open `game/index.html`:

```sh
node serve.mjs
```

Then open http://localhost:8080 in desktop Chrome.

Controls: **W** thrust · **A / D** steer · **SHIFT** boost · **E** scan / mine ·
**L** land / lift off · **F** refine 5 ORE into 25 FUEL · **1–3** jump system ·
**U** upgrades · **M** mute · **P** pause · **R** restart. Menus also work with
the mouse.

## Hand in

The hand-in program copies `game/` and `screenshots/` to `/output` and writes
`/output/dossier.json` with the vendored make.fun library:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

It refuses loudly (stderr + exit 1) when no dossier can be written.

## Layout

- `game/` — the playable game, static files only (`index.html` + `src/*.js`)
- `game/src/` — one clear job per file: `rng`, `data`, `audio`, `input`,
  `physics`, `survey`, `surface`, `render`, `shots`, `game`, `main`
- `screenshots/` — four real renders of the game's own code (`?shot=1..4`)
- `design/DESIGN.md` — design notes and the three visible patterns
- `main.ts` — the hand-in program (Node 22, standard library only)
- `vendor/makefun-game.ts` — the kit's library, copied unchanged

## License

MIT — see `LICENSE`.
