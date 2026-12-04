// Ship and rover motion for ARUNIKA: thrust with inertia and drift, gravity wells
// near stars and planets, boost, and a side-view rover that drives over terrain.

export const SHIP_THRUST = 150;
export const SHIP_BOOST_MULT = 2.1;
export const SHIP_TURN = 3.1;
export const SHIP_MAX_SPEED = 420;
export const FUEL_THRUST_PER_SEC = 1.4;
export const FUEL_BOOST_PER_SEC = 3.4;
export const GRAVITY_STAR = 26000;
export const GRAVITY_PLANET = 5200;

/** One physics step for the ship in a star system. Returns events for sound and log. */
export function stepShip(ship, system, sol, input, dt, engineLevel) {
  const events = { thrusting: false, boosting: false, collided: null, burned: false };
  const turn = (input.left ? 1 : 0) - (input.right ? 1 : 0);
  ship.angle += turn * SHIP_TURN * dt;
  const boosting = input.boost && input.thrust && ship.fuel > 0;
  const thrustPower = SHIP_THRUST * (1 + 0.18 * engineLevel) * (boosting ? SHIP_BOOST_MULT : 1);
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * thrustPower * dt;
    ship.vy += Math.sin(ship.angle) * thrustPower * dt;
    ship.fuel -= (boosting ? FUEL_BOOST_PER_SEC : FUEL_THRUST_PER_SEC) * dt;
    if (ship.fuel < 0) ship.fuel = 0;
    events.thrusting = true;
    events.boosting = boosting;
  }

  // Gravity: the star pulls hard up close, planets pull when near.
  const starDist = Math.hypot(ship.x, ship.y);
  if (starDist > 1) {
    const pull = GRAVITY_STAR / Math.max(9000, starDist * starDist);
    ship.vx += (-ship.x / starDist) * pull * dt;
    ship.vy += (-ship.y / starDist) * pull * dt;
    if (starDist < system.starRadius + 26) events.burned = true;
  }
  for (const world of system.worlds) {
    const angle = world.angle0 + world.orbitSpeed * sol * 40;
    const wx = Math.cos(angle) * world.orbitRadius;
    const wy = Math.sin(angle) * world.orbitRadius;
    const dx = wx - ship.x;
    const dy = wy - ship.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1 && dist < world.radius * 9) {
      const pull = GRAVITY_PLANET / Math.max(2500, dist * dist);
      ship.vx += (dx / dist) * pull * dt;
      ship.vy += (dy / dist) * pull * dt;
    }
    if (dist < world.radius + 14) {
      const speed = Math.hypot(ship.vx, ship.vy);
      const nx = dx / dist;
      const ny = dy / dist;
      // Bounce off the surface; a fast hit dents the hull.
      ship.x = wx - nx * (world.radius + 14);
      ship.y = wy - ny * (world.radius + 14);
      const into = ship.vx * nx + ship.vy * ny;
      if (into > 0) {
        ship.vx -= 1.6 * into * nx;
        ship.vy -= 1.6 * into * ny;
      }
      if (speed > 170) events.collided = { world, speed };
    }
  }

  // Gentle drag keeps drift readable without killing it; cap top speed.
  ship.vx *= Math.pow(0.995, dt * 60);
  ship.vy *= Math.pow(0.995, dt * 60);
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP_MAX_SPEED) {
    ship.vx = (ship.vx / speed) * SHIP_MAX_SPEED;
    ship.vy = (ship.vy / speed) * SHIP_MAX_SPEED;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  return events;
}

/** Build a side-view terrain strip for a world from its seed. */
export function buildTerrain(world) {
  let seed = 0;
  for (let i = 0; i < world.name.length; i++) seed = (seed * 31 + world.name.charCodeAt(i)) >>> 0;
  let a = seed;
  const next = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const points = [];
  const width = 2600;
  const step = 40;
  let height = 470;
  for (let x = 0; x <= width; x += step) {
    height += (next() - 0.5) * 90;
    if (height < 380) height = 380;
    if (height > 560) height = 560;
    // Smooth the landing pad area flat.
    if (Math.abs(x - 200) < 160) height = 470;
    points.push({ x, y: height });
  }
  return { points, width };
}

/** Height of the terrain at an x position (linear between points). */
export function terrainHeight(terrain, x) {
  const pts = terrain.points;
  if (x <= pts[0].x) return pts[0].y;
  for (let i = 1; i < pts.length; i++) {
    if (x <= pts[i].x) {
      const a = pts[i - 1];
      const b = pts[i];
      const t = (x - a.x) / (b.x - a.x);
      return a.y + (b.y - a.y) * t;
    }
  }
  return pts[pts.length - 1].y;
}

/** One physics step for the rover on the surface. Returns events for sound and log. */
export function stepRover(rover, terrain, input, dt) {
  const events = { collected: [], mined: [], crashed: false, bounced: false };
  const accel = 420;
  if (input.left) rover.vx -= accel * dt;
  if (input.right) rover.vx += accel * dt;
  rover.vx *= Math.pow(0.94, dt * 60);
  if (rover.vx > 260) rover.vx = 260;
  if (rover.vx < -260) rover.vx = -260;
  rover.x += rover.vx * dt;
  if (rover.x < 30) { rover.x = 30; rover.vx = 0; }
  if (rover.x > terrain.width - 30) { rover.x = terrain.width - 30; rover.vx = 0; }

  // Gravity pulls the rover onto the terrain; hop with W or Space.
  const ground = terrainHeight(terrain, rover.x);
  rover.vy += 900 * dt;
  if ((input.hop) && rover.onGround) {
    rover.vy = -330;
    rover.onGround = false;
  }
  rover.y += rover.vy * dt;
  if (rover.y >= ground - 14) {
    if (!rover.onGround && rover.vy > 520) events.crashed = true;
    rover.y = ground - 14;
    rover.vy = 0;
    rover.onGround = true;
  } else {
    rover.onGround = false;
  }
  return events;
}
