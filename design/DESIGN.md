# ARUNIKA — Design Notes

## The game
ARUNIKA is a 2D top-down space exploration game on canvas. You fly the survey
vessel ARUNIKA through three star systems (Arunika, Senja, Pelangi), fourteen
worlds and sixty-eight survey sites. The mission: bank 500 DATA before SOL 30,
when the mothership Kapal Induk departs. Fuel is the map — every burn is a bet —
and the outer worlds pay more, so the route itself is the decision.

## How it plays
- **Fly:** W thrust, A/D steer, SHIFT boost. Inertia and drift are real; stars
  and planets pull the ship, and a fast impact dents the hull.
- **Scan:** hold E near a world. Ping rings answer and reveal traits, survey
  value and hazard. Orbital scans bank part of a world's data.
- **Land:** press L near a landable world, slow and close. The rover drops to a
  side-view surface: drive, hop craters, collect samples (+10 DATA each), hold E
  at a vein to mine ore, and return to the lander to lift off.
- **Fuel:** thrust and boost burn fuel; ore refines into fuel (F, 5 ORE → 25
  FUEL); ruins mark amber fuel caches. No fuel and no ore, drifting, ends the run.
- **Discovery changes the next move:** ruins reveal a cache, storm warnings mark
  hazards, rich worlds point at the next rich world. Every find lands in the
  survey log.
- **Upgrades:** U opens the shop — tank, engine, scanner, hull plating — bought
  with ore and data. Jump between systems with 1–3 (12 FUEL a jump).
- **Sound:** everything is synthesised Web Audio (thrust rumble, scan ping,
  discovery chime, landing thud). M mutes.

## Visual reference
Kenney Space Shooter Redux (https://kenney.nl/assets/space-shooter-redux, CC0)
is the style reference only: flat, bold shapes with strong outlines. All art in
ARUNIKA is drawn procedurally by the game's own code — no asset from that pack
or anywhere else is copied or loaded, and the game makes no network request.

## Three named patterns, visible in the result
1. **Layered parallax starfield** — three star layers drift at different rates
   against the camera, under teal, magenta and amber nebula washes on deep
   indigo. The depth is visible in every flight screenshot.
2. **Chunky vector ship and planet sprites** — the ship is a bold dart with a
   bright cockpit and a flickering engine flame; planets are saturated discs
   with class markings (bands on gas giants, craters on rock, waves on oceans)
   and a bright rim, readable at a glance when the screenshot is shrunk.
3. **Frosted HUD panels** — semi-transparent dark panels sit in the corners and
   never cover the flight path: fuel and hull bars top-left, the DATA quota bar
   top-centre, system info top-right, minimap bottom-left, survey log
   bottom-right. Resource numbers are large and always visible.

## Structure
Each source file has one clear job, named for what it does:

- `src/rng.js` — seeded random streams
- `src/data.js` — star map data: systems, worlds, sites
- `src/audio.js` — synthesised Web Audio sound
- `src/input.js` — keyboard and mouse input
- `src/physics.js` — ship and rover motion, gravity, terrain
- `src/survey.js` — scanning, landing, discoveries, log, upgrades
- `src/surface.js` — the side-view rover mode
- `src/render.js` — all canvas drawing
- `src/shots.js` — deterministic screenshot scenes
- `src/game.js` — game state and the per-frame update
- `src/main.js` — bootstrap and the game loop

## Screenshots
Four renders of the game's own code, staged by `?shot=1..4`:
1-flight (thrust + scan ring near a rich world), 2-title, 3-surface (rover,
samples, ore vein), 4-results (quota met, full survey log). The flight scene
is the cover: it shows the ship, a planet, the scan ring, the full resource
HUD, the survey log and the minimap at once.
