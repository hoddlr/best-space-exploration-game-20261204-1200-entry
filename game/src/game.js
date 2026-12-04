// Game state and the per-frame update for ARUNIKA: modes, the mission clock,
// collisions, fuel and hull, and the end conditions. Rendering lives in render.js.

import { QUOTA_DATA, SOL_LIMIT, SYSTEMS } from './data.js';
import { stepShip } from './physics.js';
import { addLog, advanceSol, buyUpgrade, checkCaches, checkQuota, jumpSystem, landingReady, refineFuel, toast, updateScan } from './survey.js';
import { enterSurface, updateSurface } from './surface.js';
import { playDiscovery, playPing, playThud, playWarning, setMuted, setThrustSound, stopAllLoops } from './audio.js';

export const SHIP_START = { x: 0, y: -260, vx: 0, vy: 0, angle: Math.PI / 2 };

/** A fresh game state. Systems are shared read-mostly data; surveyed flags reset per game. */
export function createGameState() {
  for (const system of SYSTEMS) {
    for (const world of system.worlds) {
      world.surveyed = false;
      for (const site of world.sites) site.surveyed = false;
    }
  }
  return {
    systems: SYSTEMS,
    mode: 'title',
    paused: false,
    showUpgrades: false,
    muted: false,
    shot: 0,
    animT: 0,
    sol: 1,
    data: 0,
    ore: 0,
    caches: [],
    log: [],
    message: null,
    ship: {
      x: SHIP_START.x,
      y: SHIP_START.y,
      vx: SHIP_START.vx,
      vy: SHIP_START.vy,
      angle: SHIP_START.angle,
      fuel: 100,
      maxFuel: 100,
      hull: 100,
      maxHull: 100,
    },
    systemIndex: 0,
    zoom: 0.85,
    thrusting: false,
    boosting: false,
    nearest: null,
    navTarget: null,
    scanTarget: null,
    scanProgress: 0,
    surface: null,
    results: null,
    upgrades: { tank: 0, engine: 0, scanner: 0 },
    stats: { scans: 0, landings: 0, samples: 0, oreMined: 0, jumps: 0, caches: 0, refines: 0, upgrades: 0 },
    strandedT: 0,
    lowFuelWarned: false,
    lowHullWarned: false,
  };
}

/** End the game with a reason: quota, timeout, destroyed or stranded. */
export function endGame(state, reason) {
  if (state.mode === 'results') return;
  state.mode = 'results';
  state.results = { won: reason === 'quota', reason };
  stopAllLoops();
  setThrustSound(false, false);
  if (reason === 'destroyed') addLog(state, 'HULL BREACH — ship lost. The log survives.', 'hazard');
  if (reason === 'stranded') addLog(state, 'STRANDED — out of fuel and ore, drifting in the dark.', 'hazard');
  if (reason === 'timeout') addLog(state, 'SOL 30 — the mothership departed without the quota.', 'hazard');
}

/** Read the held keys into one input object for this frame. */
export function readFlightInput(input) {
  return {
    thrust: input.keyHeld('KeyW'),
    left: input.keyHeld('KeyA'),
    right: input.keyHeld('KeyD'),
    boost: input.keyHeld('ShiftLeft') || input.keyHeld('ShiftRight'),
    scan: input.keyHeld('KeyE'),
    mine: input.keyHeld('KeyE'),
    hop: input.keyPressed('KeyW') || input.keyPressed('Space'),
    returnToShip: input.keyPressed('KeyL'),
  };
}

/** One update step. `input` is the input module; `audio` is the audio module. */
export function updateGame(state, input, dt) {
  state.animT += dt;
  if (state.shot) return;

  if (input.keyPressed('KeyM')) {
    state.muted = !state.muted;
    setMuted(state.muted);
  }

  if (state.mode === 'title') {
    if (input.keyPressed('Enter') || input.keyPressed('Space') || input.consumeClick()) {
      state.mode = 'flight';
      addLog(state, 'LAUNCH — survey vessel ARUNIKA away from the mothership', 'info');
      addLog(state, 'MISSION — bank 500 DATA before SOL 30. Outer worlds pay more.', 'info');
    }
    return;
  }

  if (state.mode === 'results') {
    if (input.keyPressed('KeyR')) {
      const fresh = createGameState();
      Object.assign(state, fresh);
      state.mode = 'flight';
    }
    return;
  }

  if (input.keyPressed('KeyP') && (state.mode === 'flight' || state.mode === 'surface')) {
    state.paused = !state.paused;
    if (state.paused) stopAllLoops();
  }
  if (state.paused) return;

  if (input.keyPressed('KeyR') && state.mode !== 'title') {
    const fresh = createGameState();
    Object.assign(state, fresh);
    state.mode = 'flight';
    return;
  }

  if (state.mode === 'flight') {
    updateFlight(state, input, dt);
  } else if (state.mode === 'surface') {
    updateSurfaceMode(state, input, dt);
  }
}

function updateFlight(state, input, dt) {
  const system = state.systems[state.systemIndex];
  const flight = readFlightInput(input);

  if (input.keyPressed('KeyU')) {
    state.showUpgrades = !state.showUpgrades;
  }
  if (state.showUpgrades) {
    if (input.keyPressed('Escape')) state.showUpgrades = false;
    for (let i = 0; i < 4; i++) {
      if (input.keyPressed(`Digit${i + 1}`)) {
        const ids = ['tank', 'engine', 'scanner', 'hull'];
        buyUpgrade(state, ids[i]);
      }
    }
    return;
  }

  if (input.keyPressed('KeyF')) refineFuel(state);
  for (let i = 0; i < 3; i++) {
    if (input.keyPressed(`Digit${i + 1}`)) jumpSystem(state, i);
  }
  if (input.keyPressed('KeyL')) {
    const world = landingReady(state);
    if (world) {
      state.stats.landings++;
      enterSurface(state, world);
      playThud();
      stopAllLoops();
      return;
    } else if (state.nearest && state.nearest.world.landable) {
      toast(state, 'Too fast or too far to land — slow down and close in');
    }
  }

  const events = stepShip(state.ship, system, state.sol, {
    thrust: flight.thrust,
    left: flight.left,
    right: flight.right,
    boost: flight.boost,
  }, dt, state.upgrades.engine);
  state.thrusting = events.thrusting;
  state.boosting = events.boosting;
  setThrustSound(events.thrusting, events.boosting);

  if (events.collided) {
    const damage = Math.min(22, Math.floor((events.collided.speed - 170) / 12));
    state.ship.hull -= damage;
    addLog(state, `IMPACT on ${events.collided.world.name} — hull -${damage}`, 'hazard');
    playThud();
  }
  if (events.burned) {
    state.ship.hull -= 14 * dt;
    if (!state.lowHullWarned) toast(state, 'Too close to the star — hull burning!');
  }

  const scanEvents = updateScan(state, system, flight.scan, dt);
  if (scanEvents.ping) playPing();
  if (scanEvents.completed) playDiscovery();
  if (checkCaches(state, system)) playDiscovery();

  // Click a world to mark it as the nav target.
  if (input.consumeClick()) {
    const pos = input.mousePosition();
    const cam = { x: state.ship.x, y: state.ship.y, zoom: state.zoom };
    const wx = (pos.x - 640) / cam.zoom + cam.x;
    const wy = (pos.y - 360) / cam.zoom + cam.y;
    let best = null;
    let bestDist = Infinity;
    for (const world of system.worlds) {
      const angle = world.angle0 + world.orbitSpeed * state.sol * 40;
      const d = Math.hypot(wx - Math.cos(angle) * world.orbitRadius, wy - Math.sin(angle) * world.orbitRadius);
      if (d < bestDist) {
        bestDist = d;
        best = world;
      }
    }
    if (best && bestDist < best.radius + 60) {
      state.navTarget = best;
      toast(state, `Nav target set: ${best.name} — ${best.landable ? 'landable' : 'gas giant, scan only'}`);
    }
  }

  if (state.ship.hull <= 0) {
    state.ship.hull = 0;
    endGame(state, 'destroyed');
    return;
  }
  if (state.ship.fuel <= 10 && !state.lowFuelWarned) {
    state.lowFuelWarned = true;
    toast(state, 'Fuel low — refine ore (F) or find a cache');
    playWarning();
  }
  if (state.ship.fuel > 20) state.lowFuelWarned = false;
  if (state.ship.hull <= 25 && !state.lowHullWarned) {
    state.lowHullWarned = true;
    toast(state, 'Hull critical — buy plating (U) or fly gently');
    playWarning();
  }
  if (state.ship.hull > 40) state.lowHullWarned = false;

  // Stranded: no fuel, no ore, barely moving.
  const speed = Math.hypot(state.ship.vx, state.ship.vy);
  if (state.ship.fuel <= 0 && state.ore < 5 && speed < 8) {
    state.strandedT += dt;
    if (state.strandedT > 8) endGame(state, 'stranded');
  } else {
    state.strandedT = 0;
  }

  const timeout = advanceSol(state, dt);
  if (timeout === 'timeout') endGame(state, 'timeout');
  checkQuota(state);
}

function updateSurfaceMode(state, input, dt) {
  const flight = readFlightInput(input);
  const events = updateSurface(state, flight, dt);
  if (events && events.liftedOff) {
    playThud();
    return;
  }
  if (state.mode !== 'surface') return;
  if (state.ship.hull <= 0) {
    state.ship.hull = 0;
    endGame(state, 'destroyed');
    return;
  }
  const timeout = advanceSol(state, dt);
  if (timeout === 'timeout') endGame(state, 'timeout');
}
