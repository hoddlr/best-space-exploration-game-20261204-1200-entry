// Deterministic screenshot scenes for ARUNIKA: ?shot=1..4 stages a fixed moment of
// the game so the screenshots are repeatable renders of the game's own code.

import { addLog } from './survey.js';
import { enterSurface } from './surface.js';
import { terrainHeight } from './physics.js';
import { worldPosition } from './data.js';

/** Stage a screenshot scene on a fresh state. Shot numbers: 1 title, 2 flight + scan, 3 surface, 4 results. */
export function applyShot(state, shot) {
  state.shot = shot;
  state.animT = 2.4;
  if (shot === 1) {
    state.mode = 'title';
    state.ship.x = 300;
    state.ship.y = -180;
    state.ship.vx = 12;
    state.ship.vy = 4;
    state.ship.angle = 0.5;
    state.data = 0;
    state.ore = 0;
    state.sol = 1;
    return;
  }
  if (shot === 2) {
    state.mode = 'flight';
    const system = state.systems[0];
    const world = system.worlds[4];
    const pos = worldPosition(world, 6);
    state.sol = 6;
    state.data = 148;
    state.ore = 23;
    state.ship.fuel = 72;
    state.ship.hull = 88;
    state.ship.x = pos.x - 190;
    state.ship.y = pos.y - 120;
    state.ship.vx = 60;
    state.ship.vy = 26;
    state.ship.angle = 0.6;
    state.thrusting = true;
    state.boosting = false;
    state.scanTarget = world;
    state.scanProgress = 0.55;
    state.nearest = { world, pos, dist: 210 };
    state.navTarget = system.worlds[3];
    system.worlds[0].surveyed = true;
    system.worlds[1].surveyed = true;
    system.worlds[3].surveyed = true;
    addLog(state, 'SURVEYED Gerimis — +28 DATA · brine shallows, tidal vents, coral shoals', 'survey');
    addLog(state, 'SURVEYED Rembulan — +19 DATA · methane snow, frozen sea, blue crevasses', 'survey');
    addLog(state, 'RUINS on Rembulan — old beacon marks a FUEL CACHE nearby', 'discovery');
    addLog(state, 'SURVEYED Fajar — +14 DATA · basalt plains, crater fields, iron ridges', 'survey');
    addLog(state, 'JUMP to Arunika system — star Mentari', 'info');
    return;
  }
  if (shot === 3) {
    state.mode = 'surface';
    state.sol = 9;
    state.data = 236;
    state.ore = 31;
    state.ship.fuel = 58;
    state.ship.hull = 92;
    const world = state.systems[0].worlds[1];
    world.surveyed = true;
    enterSurface(state, world);
    state.surface.rover.x = 900;
    state.surface.rover.y = terrainHeight(state.surface.terrain, 900) - 14;
    state.surface.samples[0].taken = true;
    state.surface.samples[1].taken = true;
    state.surface.collected = 2;
    state.surface.mined = 4;
    state.surface.veins[0].mined = 3;
    addLog(state, 'SAMPLE collected on Rembulan — +10 DATA', 'survey');
    addLog(state, 'SAMPLE collected on Rembulan — +10 DATA', 'survey');
    addLog(state, 'SURVEYED Rembulan — +19 DATA · methane snow, frozen sea, blue crevasses', 'survey');
    return;
  }
  // Shot 4: the results screen with the quota met and a full log.
  state.mode = 'results';
  state.sol = 17;
  state.data = 512;
  state.ore = 42;
  state.ship.fuel = 64;
  state.ship.hull = 81;
  state.results = { won: true, reason: 'quota' };
  state.stats = { scans: 11, landings: 4, samples: 18, oreMined: 27, jumps: 2, caches: 1, refines: 3, upgrades: 2 };
  const worlds = state.systems.flatMap((s) => s.worlds);
  worlds.slice(0, 9).forEach((w) => { w.surveyed = true; });
  addLog(state, 'QUOTA MET — 512 DATA banked. Mothership departs on schedule.', 'win');
  addLog(state, 'FUEL CACHE recovered near Bara — +35 FUEL', 'discovery');
  addLog(state, 'SURVEYED Bara — +31 DATA · lava flows, ash storms, obsidian fields', 'survey');
  addLog(state, 'LIFT-OFF from Samudra — 5 samples banked (+50 DATA), 6 ORE aboard', 'info');
  addLog(state, 'SURVEYED Samudra — +29 DATA · brine shallows, tidal vents, coral shoals', 'survey');
  addLog(state, 'RUINS on Samudra — old beacon marks a FUEL CACHE nearby', 'discovery');
  addLog(state, 'SURVEYED Purnama — +24 DATA · methane snow, frozen sea, blue crevasses', 'survey');
  addLog(state, 'JUMP to Pelangi system — star Cakrawala', 'info');
  addLog(state, 'UPGRADE bought: Deep Scanner', 'info');
  addLog(state, 'SURVEYED Kirana — +26 DATA · dune seas, glass flats, dust devils', 'survey');
}
