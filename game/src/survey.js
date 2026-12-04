// Survey rules for ARUNIKA: scanning from orbit, landing the rover, banking data,
// discoveries that change the next move, and upgrades bought with ore and data.

import { QUOTA_DATA, SOL_LIMIT, richestUnsurveyedWorld, worldPosition } from './data.js';

export const SCAN_RANGE = 260;
export const LAND_RANGE = 120;
export const LAND_MAX_SPEED = 120;

export const UPGRADES = [
  { id: 'tank', name: 'Fuel Tank +50', desc: 'Bigger tank, longer legs between refines.', costOre: 20, costData: 0 },
  { id: 'engine', name: 'Ion Engine Mk II', desc: 'Thrust +18% per level. Burns less time per burn.', costOre: 0, costData: 30 },
  { id: 'scanner', name: 'Deep Scanner', desc: 'Scan range +40% and twice as fast.', costOre: 0, costData: 25 },
  { id: 'hull', name: 'Hull Plating', desc: 'Repairs the hull to full and hardens it.', costOre: 15, costData: 0 },
];

/** Add a line to the survey log (newest first, capped). */
export function addLog(state, text, kind) {
  state.log.unshift({ sol: Math.max(1, Math.floor(state.sol)), text, kind: kind || 'info' });
  if (state.log.length > 40) state.log.length = 40;
}

/** A short toast under the HUD. */
export function toast(state, text) {
  state.message = { text, until: state.animT + 3.2 };
}

/** Advance the mission clock; returns 'timeout' when the 30 sols run out. */
export function advanceSol(state, dt) {
  state.sol += dt / 24;
  if (state.sol > SOL_LIMIT) return 'timeout';
  return null;
}

/**
 * One scan step: hold E near a world and the ping ring answers. Completing a scan
 * reveals traits, survey value and hazard, banks orbital data, and may trigger a
 * discovery (ruins cache, storm warning, rich-world hint). Returns events.
 */
export function updateScan(state, system, holdingScan, dt) {
  const events = { completed: null, ping: false };
  const ship = state.ship;
  let best = null;
  let bestDist = Infinity;
  for (const world of system.worlds) {
    const pos = worldPosition(world, state.sol);
    const d = Math.hypot(ship.x - pos.x, ship.y - pos.y) - world.radius;
    if (d < bestDist) {
      bestDist = d;
      best = { world, pos, dist: d };
    }
  }
  state.nearest = best;
  const range = SCAN_RANGE * (1 + 0.4 * state.upgrades.scanner);
  if (best && !best.world.surveyed && bestDist < range && holdingScan) {
    state.scanTarget = best.world;
    const rate = (1 + state.upgrades.scanner) / 2.6;
    state.scanProgress += dt * rate;
    if (Math.floor(state.scanProgress * 6) !== Math.floor((state.scanProgress - dt * rate) * 6)) {
      events.ping = true;
    }
    if (state.scanProgress >= 1) {
      state.scanProgress = 0;
      state.scanTarget = null;
      best.world.surveyed = true;
      state.data += best.world.scanValue;
      state.stats.scans++;
      addLog(state, `SURVEYED ${best.world.name} — +${best.world.scanValue} DATA · ${best.world.traits.join(', ')}`, 'survey');
      events.completed = best.world;
      triggerDiscovery(state, best.world);
      checkQuota(state);
    }
  } else {
    if (state.scanProgress > 0 && (!holdingScan || !best || best.world.surveyed)) {
      state.scanProgress = Math.max(0, state.scanProgress - dt * 0.5);
    }
    if (!holdingScan) state.scanTarget = null;
  }
  return events;
}

/** Discoveries change the next move: ruins mark a fuel cache, storms warn, rich worlds hint. */
export function triggerDiscovery(state, world) {
  const ruins = world.sites.find((s) => s.kind === 'ruins');
  if (ruins && !state.caches.some((c) => c.world === world.name)) {
    const angle = world.angle0 + 1.1;
    state.caches.push({
      world: world.name,
      x: Math.cos(angle) * (world.orbitRadius + 190),
      y: Math.sin(angle) * (world.orbitRadius + 190),
      taken: false,
    });
    addLog(state, `RUINS on ${world.name} — old beacon marks a FUEL CACHE nearby`, 'discovery');
    toast(state, `Discovery: ruins on ${world.name} mark a fuel cache — follow the amber beacon`);
  }
  if (world.hazard) {
    addLog(state, `HAZARD on ${world.name} — ${world.hazard}; land with care`, 'hazard');
  }
  if (world.rich) {
    const next = richestUnsurveyedWorld(state.systems);
    if (next) {
      addLog(state, `RICH WORLD ${world.name} — long-range sweep hints at ${next.world.name} in ${next.system.name}`, 'discovery');
    }
  }
}

/** A fuel cache floats in a system until the ship flies through it. */
export function checkCaches(state, system) {
  for (const cache of state.caches) {
    if (cache.taken) continue;
    const d = Math.hypot(state.ship.x - cache.x, state.ship.y - cache.y);
    if (d < 46) {
      cache.taken = true;
      state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + 35);
      state.stats.caches++;
      addLog(state, `FUEL CACHE recovered near ${cache.world} — +35 FUEL`, 'discovery');
      toast(state, 'Fuel cache recovered: +35 FUEL');
      return true;
    }
  }
  return false;
}

/** Can the ship land on the nearest world right now? */
export function landingReady(state) {
  const near = state.nearest;
  if (!near || !near.world.landable) return null;
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (near.dist < LAND_RANGE && speed < LAND_MAX_SPEED) return near.world;
  return null;
}

/** Bank data when the quota is met: flip the game to its results screen. */
export function checkQuota(state) {
  if (state.data >= QUOTA_DATA && (state.mode === 'flight' || state.mode === 'surface')) {
    state.surface = null;
    state.mode = 'results';
    state.results = { won: true, reason: 'quota' };
    addLog(state, `QUOTA MET — ${state.data} DATA banked. Mothership departs on schedule.`, 'win');
  }
}

/** Convert ore into fuel: 5 ore becomes 25 fuel. */
export function refineFuel(state) {
  if (state.ore < 5) {
    toast(state, 'Need 5 ORE to refine fuel — mine veins on a surface');
    return false;
  }
  if (state.ship.fuel >= state.ship.maxFuel) {
    toast(state, 'Fuel tank already full');
    return false;
  }
  state.ore -= 5;
  state.ship.fuel = Math.min(state.ship.maxFuel, state.ship.fuel + 25);
  state.stats.refines++;
  addLog(state, 'Refined 5 ORE into +25 FUEL', 'info');
  return true;
}

/** Buy an upgrade with ore or data. Returns true when bought. */
export function buyUpgrade(state, id) {
  const def = UPGRADES.find((u) => u.id === id);
  if (!def) return false;
  const level = state.upgrades[id] || 0;
  if (id !== 'hull' && level >= 3) {
    toast(state, `${def.name} is already at max level`);
    return false;
  }
  if (state.ore < def.costOre || state.data < def.costData) {
    toast(state, `Not enough — ${def.name} costs ${def.costOre ? `${def.costOre} ORE` : ''}${def.costOre && def.costData ? ' + ' : ''}${def.costData ? `${def.costData} DATA` : ''}`);
    return false;
  }
  state.ore -= def.costOre;
  state.data -= def.costData;
  if (id === 'tank') {
    state.upgrades.tank++;
    state.ship.maxFuel += 50;
    state.ship.fuel = state.ship.maxFuel;
  } else if (id === 'engine') {
    state.upgrades.engine++;
  } else if (id === 'scanner') {
    state.upgrades.scanner++;
  } else if (id === 'hull') {
    state.ship.hull = state.ship.maxHull;
  }
  state.stats.upgrades++;
  addLog(state, `UPGRADE bought: ${def.name}`, 'info');
  toast(state, `Upgrade installed: ${def.name}`);
  return true;
}

/** Jump drive between systems: costs fuel, takes the ship to the next star. */
export function jumpSystem(state, index) {
  if (index === state.systemIndex) return false;
  if (state.ship.fuel < 12) {
    toast(state, 'Need 12 FUEL to jump systems — refine ore or find a cache');
    return false;
  }
  state.ship.fuel -= 12;
  state.systemIndex = index;
  state.ship.x = 0;
  state.ship.y = -260;
  state.ship.vx = 0;
  state.ship.vy = 0;
  state.ship.angle = Math.PI / 2;
  state.scanProgress = 0;
  state.scanTarget = null;
  state.stats.jumps++;
  addLog(state, `JUMP to ${state.systems[index].name} system — star ${state.systems[index].starName}`, 'info');
  toast(state, `Jumped to ${state.systems[index].name} — star ${state.systems[index].starName}`);
  return true;
}
