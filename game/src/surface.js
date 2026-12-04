// The surface mode for ARUNIKA: drop the rover onto a landable world, drive a
// side-view strip of terrain, collect samples, mine ore veins, and get back to the
// lander before the storm or the clock runs you down.

import { buildTerrain, stepRover, terrainHeight } from './physics.js';
import { addLog, checkQuota, toast } from './survey.js';
import { hashSeed, mulberry32 } from './rng.js';

export const SAMPLE_DATA = 10;
export const ORE_PER_VEIN = 6;

/** Open surface mode for a world: terrain, samples, veins and the lander pad. */
export function enterSurface(state, world) {
  const terrain = buildTerrain(world);
  const rng = mulberry32(hashSeed(`surface:${world.name}`));
  const samples = [];
  const veins = [];
  const siteSamples = world.sites.filter((s) => s.kind === 'sample' || s.kind === 'anomaly');
  const siteVeins = world.sites.filter((s) => s.kind === 'ore');
  for (let i = 0; i < siteSamples.length + 2; i++) {
    const x = 320 + rng() * (terrain.width - 560);
    samples.push({ x, y: terrainHeight(terrain, x) - 22, taken: false, value: SAMPLE_DATA });
  }
  for (let i = 0; i < siteVeins.length + 1; i++) {
    const x = 420 + rng() * (terrain.width - 760);
    veins.push({ x, y: terrainHeight(terrain, x) - 16, mined: 0, total: ORE_PER_VEIN });
  }
  state.surface = {
    world,
    terrain,
    rover: { x: 200, y: terrainHeight(terrain, 200) - 14, vx: 0, vy: 0, onGround: true, facing: 1 },
    samples,
    veins,
    landerX: 200,
    stormT: 0,
    stormActive: false,
    collected: 0,
    mined: 0,
    time: 0,
  };
  state.mode = 'surface';
  addLog(state, `LANDED on ${world.name} — rover down, collect samples and mine ore`, 'info');
}

/** One surface step: drive, hop, collect, mine, storm, and return to the lander. */
export function updateSurface(state, input, dt) {
  const surface = state.surface;
  if (!surface) return { thud: false };
  surface.time += dt;
  const events = stepRover(surface.rover, surface.terrain, input, dt);
  const rover = surface.rover;
  if (rover.vx > 20) rover.facing = 1;
  if (rover.vx < -20) rover.facing = -1;

  // Storms sweep the surface on hazardous worlds: visibility drops, hull chips.
  if (surface.world.hazard) {
    surface.stormT += dt;
    const inStorm = (surface.stormT % 18) < 6;
    if (inStorm && !surface.stormActive) {
      surface.stormActive = true;
      toast(state, `Storm on ${surface.world.name} — ${surface.world.hazard}. Hold on.`);
    }
    if (!inStorm) surface.stormActive = false;
    if (surface.stormActive) {
      state.ship.hull -= 1.2 * dt;
    }
  }

  // Drive over a sample to collect it.
  for (const sample of surface.samples) {
    if (!sample.taken && Math.hypot(rover.x - sample.x, rover.y - sample.y) < 34) {
      sample.taken = true;
      surface.collected++;
      state.stats.samples++;
      state.data += sample.value;
      addLog(state, `SAMPLE collected on ${surface.world.name} — +${sample.value} DATA`, 'survey');
      checkQuota(state);
      if (state.mode !== 'surface') return events;
    }
  }

  // Hold E beside a vein to mine ore.
  if (input.mine) {
    for (const vein of surface.veins) {
      if (vein.mined < vein.total && Math.hypot(rover.x - vein.x, rover.y - vein.y) < 60) {
        vein.mined += dt * 1.5;
        if (Math.floor(vein.mined) > Math.floor(vein.mined - dt * 1.5)) {
          state.ore += 1;
          surface.mined++;
          state.stats.oreMined++;
        }
        if (vein.mined >= vein.total) {
          addLog(state, `ORE VEIN emptied on ${surface.world.name} — +${vein.total} ORE`, 'survey');
        }
        break;
      }
    }
  }

  // A hard landing off a hop dents the hull.
  if (events.crashed) {
    state.ship.hull -= 6;
    toast(state, 'Hard landing — hull dented');
  }

  // Back at the lander, press L to lift off and bank the haul.
  if (input.returnToShip && Math.abs(rover.x - surface.landerX) < 70 && rover.onGround) {
    const banked = surface.collected * SAMPLE_DATA;
    state.mode = 'flight';
    state.surface = null;
    state.ship.hull = Math.max(state.ship.hull, 1);
    addLog(state, `LIFT-OFF from ${surface.world.name} — ${surface.collected} samples banked (+${banked} DATA), ${surface.mined} ORE aboard`, 'info');
    toast(state, `Lift-off — ${surface.collected} samples banked, ${surface.mined} ORE aboard`);
    return { ...events, liftedOff: true };
  }
  return events;
}
