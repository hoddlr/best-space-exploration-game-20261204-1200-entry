// All canvas drawing for ARUNIKA: the parallax starfield, chunky vector planets and
// ship, the side-view surface, and the frosted HUD panels. Nothing here loads an
// asset — every shape is drawn by code.

import { TOTAL_SITES, TOTAL_WORLDS, worldPosition } from './data.js';
import { terrainHeight } from './physics.js';
import { UPGRADES } from './survey.js';
import { mulberry32 } from './rng.js';

const W = 1280;
const H = 720;

// Three parallax star layers, generated once from a fixed seed.
const STAR_LAYERS = [0.25, 0.5, 0.85].map((parallax, layer) => {
  const rng = mulberry32(1000 + layer * 77);
  const stars = [];
  for (let i = 0; i < 90 - layer * 20; i++) {
    stars.push({ x: rng() * W, y: rng() * H, r: 0.6 + rng() * (1.6 - layer * 0.4), tw: rng() * Math.PI * 2 });
  }
  return { parallax, stars };
});

const NEBULAE = [
  { x: 180, y: 130, r: 260, color: '45, 212, 191' },
  { x: 1080, y: 560, r: 300, color: '244, 114, 182' },
  { x: 980, y: 110, r: 200, color: '251, 191, 36' },
  { x: 240, y: 600, r: 220, color: '129, 140, 248' },
];

function frostedPanel(ctx, x, y, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 10, 38, 0.72)';
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.save();
  ctx.fillStyle = bg || 'rgba(255,255,255,0.14)';
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
  ctx.restore();
}

function label(ctx, text, x, y, size, color, weight, align) {
  ctx.save();
  ctx.font = `${weight || 700} ${size}px "Segoe UI", Verdana, sans-serif`;
  ctx.fillStyle = color || '#ffffff';
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** World-space to screen-space, following the ship. */
function cameraTransform(state) {
  const zoom = state.zoom || 0.85;
  const cx = state.ship.x;
  const cy = state.ship.y;
  return {
    toScreen(x, y) {
      return { x: (x - cx) * zoom + W / 2, y: (y - cy) * zoom + H / 2 };
    },
    zoom,
  };
}

export function drawBackground(ctx, state) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0d0d2e');
  g.addColorStop(0.6, '#0b0b26');
  g.addColorStop(1, '#120e33');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  for (const neb of NEBULAE) {
    const drift = Math.sin(state.animT * 0.08 + neb.x) * 12;
    const rg = ctx.createRadialGradient(neb.x + drift, neb.y, 10, neb.x + drift, neb.y, neb.r);
    rg.addColorStop(0, `rgba(${neb.color}, 0.20)`);
    rg.addColorStop(1, `rgba(${neb.color}, 0)`);
    ctx.fillStyle = rg;
    ctx.fillRect(neb.x - neb.r, neb.y - neb.r, neb.r * 2, neb.r * 2);
  }
  const camX = state.ship.x * 0.05;
  const camY = state.ship.y * 0.05;
  for (const layer of STAR_LAYERS) {
    for (const star of layer.stars) {
      const x = (((star.x - camX * layer.parallax) % W) + W) % W;
      const y = (((star.y - camY * layer.parallax) % H) + H) % H;
      const twinkle = 0.55 + 0.45 * Math.sin(state.animT * 1.6 + star.tw);
      ctx.fillStyle = `rgba(255, 255, 255, ${0.75 * twinkle})`;
      ctx.beginPath();
      ctx.arc(x, y, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

/** A chunky vector planet: bold disc, class markings, bright rim, glow. */
export function drawWorld(ctx, world, sx, sy, zoom, sol, surveyed) {
  const r = Math.max(6, world.radius * zoom);
  const glow = ctx.createRadialGradient(sx, sy, r * 0.4, sx, sy, r * 2.1);
  glow.addColorStop(0, `${world.color}44`);
  glow.addColorStop(1, `${world.color}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sx, sy, r * 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.fillStyle = world.color;
  ctx.fill();
  ctx.clip();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  if (world.cls === 'gas') {
    for (let i = -2; i <= 2; i++) {
      ctx.fillRect(sx - r, sy + i * r * 0.36, r * 2, r * 0.16);
    }
  } else if (world.cls === 'ocean') {
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = Math.max(1.5, r * 0.08);
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.arc(sx, sy + i * r * 0.4, r * 0.55, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else if (world.cls === 'ice') {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = Math.max(1.5, r * 0.07);
    ctx.beginPath();
    ctx.moveTo(sx - r * 0.7, sy - r * 0.4);
    ctx.lineTo(sx + r * 0.2, sy + r * 0.3);
    ctx.lineTo(sx + r * 0.8, sy - r * 0.2);
    ctx.stroke();
  } else if (world.cls === 'volcanic') {
    ctx.fillStyle = 'rgba(255, 80, 20, 0.55)';
    ctx.beginPath();
    ctx.arc(sx - r * 0.3, sy + r * 0.2, r * 0.28, 0, Math.PI * 2);
    ctx.arc(sx + r * 0.35, sy - r * 0.25, r * 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.beginPath();
    ctx.arc(sx - r * 0.35, sy - r * 0.2, r * 0.22, 0, Math.PI * 2);
    ctx.arc(sx + r * 0.3, sy + r * 0.3, r * 0.16, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.ellipse(sx - r * 0.3, sy - r * 0.42, r * 0.55, r * 0.3, -0.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(sx, sy, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
  if (surveyed) {
    ctx.save();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath();
    ctx.arc(sx + r * 0.7, sy - r * 0.7, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#062b16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx + r * 0.7 - 3.5, sy - r * 0.7);
    ctx.lineTo(sx + r * 0.7 - 0.5, sy - r * 0.7 + 3);
    ctx.lineTo(sx + r * 0.7 + 4, sy - r * 0.7 - 3);
    ctx.stroke();
    ctx.restore();
  }
}

/** The survey ship: a chunky vector dart with cockpit, wings and engine flame. */
export function drawShip(ctx, ship, thrusting, boosting, animT) {
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(ship.angle);
  if (thrusting) {
    const flick = 14 + Math.sin(animT * 42) * 5 + (boosting ? 10 : 0);
    ctx.fillStyle = boosting ? '#fde68a' : '#fb923c';
    ctx.beginPath();
    ctx.moveTo(-14, -6);
    ctx.lineTo(-14 - flick, 0);
    ctx.lineTo(-14, 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#e2e8f0';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(22, 0);
  ctx.lineTo(-10, -13);
  ctx.lineTo(-16, -6);
  ctx.lineTo(-16, 6);
  ctx.lineTo(-10, 13);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38bdf8';
  ctx.beginPath();
  ctx.arc(6, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f472b6';
  ctx.fillRect(-14, -3, 6, 6);
  ctx.restore();
}

/** The expanding ping rings of an active scan, plus its progress arc. */
export function drawScanRings(ctx, sx, sy, radius, progress, animT) {
  for (let i = 0; i < 3; i++) {
    const phase = ((animT * 0.7 + i / 3) % 1);
    const r = radius + phase * 90;
    ctx.save();
    ctx.strokeStyle = `rgba(45, 212, 191, ${0.7 * (1 - phase)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.save();
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(sx, sy, radius + 14, -Math.PI / 2, -Math.PI / 2 + progress * Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawSpace(ctx, state) {
  const system = state.systems[state.systemIndex];
  drawBackground(ctx, state);
  const cam = cameraTransform(state);
  // Orbit rings and the star.
  ctx.save();
  for (const world of system.worlds) {
    const c = cam.toScreen(0, 0);
    ctx.strokeStyle = 'rgba(255,255,255,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(c.x, c.y, world.orbitRadius * cam.zoom, 0, Math.PI * 2);
    ctx.stroke();
  }
  const star = cam.toScreen(0, 0);
  const starR = Math.max(20, system.starRadius * cam.zoom);
  const glow = ctx.createRadialGradient(star.x, star.y, starR * 0.3, star.x, star.y, starR * 3);
  glow.addColorStop(0, `${system.starColor}cc`);
  glow.addColorStop(0.35, `${system.starColor}44`);
  glow.addColorStop(1, `${system.starColor}00`);
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(star.x, star.y, starR * 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = system.starColor;
  ctx.beginPath();
  ctx.arc(star.x, star.y, starR, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(star.x - starR * 0.25, star.y - starR * 0.3, starR * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Worlds, fuel caches and the nav marker.
  for (const world of system.worlds) {
    const pos = worldPosition(world, state.sol);
    const s = cam.toScreen(pos.x, pos.y);
    if (s.x < -120 || s.x > W + 120 || s.y < -120 || s.y > H + 120) continue;
    drawWorld(ctx, world, s.x, s.y, cam.zoom, state.sol, world.surveyed);
    label(ctx, world.name, s.x, s.y + world.radius * cam.zoom + 18, 13, '#e2e8f0', 700, 'center');
    if (!world.surveyed && world.rich) {
      label(ctx, 'RICH', s.x, s.y - world.radius * cam.zoom - 14, 11, '#fbbf24', 800, 'center');
    }
  }
  for (const cache of state.caches) {
    if (cache.taken) continue;
    const s = cam.toScreen(cache.x, cache.y);
    const pulse = 1 + Math.sin(state.animT * 3) * 0.15;
    ctx.save();
    ctx.fillStyle = '#fbbf24';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, 10 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    label(ctx, 'FUEL', s.x, s.y - 20, 11, '#fbbf24', 800, 'center');
    ctx.restore();
  }
  if (state.navTarget) {
    const pos = worldPosition(state.navTarget, state.sol);
    const s = cam.toScreen(pos.x, pos.y);
    ctx.save();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.8)';
    ctx.setLineDash([6, 6]);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, state.navTarget.radius * cam.zoom + 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
  // Scan rings around the world being scanned.
  if (state.scanTarget) {
    const pos = worldPosition(state.scanTarget, state.sol);
    const s = cam.toScreen(pos.x, pos.y);
    drawScanRings(ctx, s.x, s.y, state.scanTarget.radius * cam.zoom, state.scanProgress, state.animT);
    label(ctx, `SCANNING ${state.scanTarget.name} ${Math.floor(state.scanProgress * 100)}%`, s.x, s.y - state.scanTarget.radius * cam.zoom - 30, 13, '#2dd4bf', 800, 'center');
  }
  drawShip(ctx, state.ship, state.thrusting, state.boosting, state.animT);
}

/** The side-view surface: sky, terrain, rover, samples, veins and the lander. */
export function drawSurfaceView(ctx, state) {
  const surface = state.surface;
  const world = surface.world;
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#1e1b4b');
  sky.addColorStop(0.55, '#3b2a5e');
  sky.addColorStop(1, world.color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // The home star hangs low in the sky; the mothership waits above.
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(1080, 110, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 209, 102, 0.25)';
  ctx.beginPath();
  ctx.arc(1080, 110, 62, 0, Math.PI * 2);
  ctx.fill();
  label(ctx, 'MOTHERSHIP KAPAL INDUK — departs SOL 30', 1080, 168, 12, '#fef3c7', 700, 'center');
  if (surface.stormActive) {
    ctx.fillStyle = 'rgba(120, 60, 20, 0.28)';
    ctx.fillRect(0, 0, W, H);
    label(ctx, `STORM — ${world.hazard.toUpperCase()}`, W / 2, 90, 22, '#fdba74', 800, 'center');
  }
  const camX = Math.max(0, Math.min(surface.terrain.width - W, surface.rover.x - W / 2));
  const pts = surface.terrain.points;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(-camX + pts[0].x, H);
  for (const p of pts) ctx.lineTo(p.x - camX, p.y);
  ctx.lineTo(-camX + pts[pts.length - 1].x, H);
  ctx.closePath();
  ctx.fillStyle = world.color;
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.45)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i].x - camX, pts[i].y);
    else ctx.lineTo(pts[i].x - camX, pts[i].y);
  }
  ctx.stroke();
  ctx.restore();
  // Lander pad.
  const landerX = surface.landerX - camX;
  const landerY = terrainHeight(surface.terrain, surface.landerX);
  ctx.save();
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(landerX - 46, landerY - 8, 92, 8);
  ctx.fillStyle = '#e2e8f0';
  ctx.fillRect(landerX - 26, landerY - 34, 52, 28);
  ctx.fillStyle = '#38bdf8';
  ctx.fillRect(landerX - 14, landerY - 28, 28, 12);
  if (landerX > 140 && landerX < W - 140) {
    label(ctx, 'LANDER — press L here to lift off', landerX, landerY - 52, 12, '#e2e8f0', 700, 'center');
  }
  ctx.restore();
  // Samples glow amber; veins glow teal until emptied.
  for (const sample of surface.samples) {
    if (sample.taken) continue;
    const sx = sample.x - camX;
    const pulse = 1 + Math.sin(state.animT * 4 + sample.x) * 0.2;
    ctx.save();
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(sx, sample.y, 9 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = 2;
    ctx.stroke();
    label(ctx, '+10 DATA', sx, sample.y - 22, 11, '#fde68a', 800, 'center');
    ctx.restore();
  }
  for (const vein of surface.veins) {
    if (vein.mined >= vein.total) continue;
    const vx = vein.x - camX;
    ctx.save();
    ctx.fillStyle = '#2dd4bf';
    ctx.beginPath();
    ctx.moveTo(vx, vein.y - 14);
    ctx.lineTo(vx + 12, vein.y + 8);
    ctx.lineTo(vx - 12, vein.y + 8);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#134e4a';
    ctx.lineWidth = 2;
    ctx.stroke();
    label(ctx, `ORE ${Math.floor(vein.total - vein.mined)} — hold E`, vx, vein.y - 30, 11, '#99f6e4', 800, 'center');
    ctx.restore();
  }
  // The rover: chunky six-wheel vector buggy.
  const rover = surface.rover;
  const rx = rover.x - camX;
  const ry = rover.y;
  ctx.save();
  ctx.translate(rx, ry);
  ctx.fillStyle = '#f97316';
  ctx.strokeStyle = '#431407';
  ctx.lineWidth = 2;
  roundRect(ctx, -22, -16, 44, 16, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#7dd3fc';
  ctx.fillRect(rover.facing > 0 ? 4 : -16, -13, 12, 8);
  ctx.fillStyle = '#1e293b';
  for (const wx of [-16, 0, 16]) {
    ctx.beginPath();
    ctx.arc(wx, 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  label(ctx, `${world.name.toUpperCase()} SURFACE — samples ${surface.collected} · ore mined ${surface.mined}`, 24, 126, 15, '#ffffff', 800);
  label(ctx, 'A / D drive · W hop · E mine · L lift off at the lander', 24, 150, 13, '#e2e8f0', 600);
}

/** The frosted HUD: fuel, hull, ore, data, sol and the quota bar. */
export function drawHud(ctx, state) {
  const ship = state.ship;
  frostedPanel(ctx, 16, 14, 330, 92);
  label(ctx, 'FUEL', 30, 34, 12, '#fbbf24', 800);
  bar(ctx, 84, 24, 150, 14, ship.fuel / ship.maxFuel, '#f59e0b');
  label(ctx, `${Math.floor(ship.fuel)} / ${ship.maxFuel}`, 242, 34, 13, '#ffffff', 800);
  label(ctx, 'HULL', 30, 60, 12, '#4ade80', 800);
  bar(ctx, 84, 50, 150, 14, ship.hull / ship.maxHull, ship.hull > 30 ? '#4ade80' : '#ef4444');
  label(ctx, `${Math.floor(ship.hull)} / ${ship.maxHull}`, 242, 60, 13, '#ffffff', 800);
  label(ctx, `ORE ${state.ore}`, 30, 88, 13, '#2dd4bf', 800);
  label(ctx, state.muted ? 'MUTED (M)' : 'SOUND ON (M)', 250, 88, 12, '#9fb4d8', 600);

  frostedPanel(ctx, W / 2 - 210, 14, 420, 92);
  label(ctx, `DATA ${state.data} / ${500}`, W / 2, 36, 20, '#ffffff', 800, 'center');
  bar(ctx, W / 2 - 180, 52, 360, 12, state.data / 500, '#f472b6');
  label(ctx, `QUOTA 500 DATA · SOL ${Math.floor(state.sol)} / 30`, W / 2, 82, 12, '#fbcfe8', 700, 'center');

  const system = state.systems[state.systemIndex];
  frostedPanel(ctx, W - 246, 14, 230, 92);
  label(ctx, `${system.name.toUpperCase()} SYSTEM`, W - 232, 34, 13, '#ffffff', 800);
  label(ctx, `Star ${system.starName}`, W - 232, 58, 12, '#fcd34d', 600);
  label(ctx, '1–3 jump · U upgrades', W - 232, 82, 12, '#9fb4d8', 600);

  drawMinimap(ctx, state);
  drawSurveyLog(ctx, state);
  drawWorldInfo(ctx, state);
  if (state.message && state.animT < state.message.until) {
    frostedPanel(ctx, W / 2 - 260, H - 118, 520, 34);
    label(ctx, state.message.text, W / 2, H - 100, 14, '#fef3c7', 700, 'center');
  }
  if (ship.fuel <= 0) {
    label(ctx, 'OUT OF FUEL — press F to refine 5 ORE into fuel', W / 2, H - 140, 15, '#fca5a5', 800, 'center');
  }
  if (state.mode === 'flight' && state.nearest && state.nearest.dist < 300 && !state.nearest.world.surveyed) {
    label(ctx, 'Hold E to scan — get closer for a faster ping', W / 2, H - 164, 13, '#5eead4', 700, 'center');
  }
}

function drawMinimap(ctx, state) {
  const system = state.systems[state.systemIndex];
  frostedPanel(ctx, 16, H - 150, 200, 134);
  label(ctx, `${system.name.toUpperCase()} MAP`, 28, H - 132, 11, '#9fb4d8', 800);
  const cx = 116;
  const cy = H - 78;
  const scale = 52 / 1450;
  ctx.save();
  ctx.fillStyle = system.starColor;
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();
  for (const world of system.worlds) {
    const pos = worldPosition(world, state.sol);
    ctx.fillStyle = world.surveyed ? '#4ade80' : world.color;
    ctx.beginPath();
    ctx.arc(cx + pos.x * scale, cy + pos.y * scale, world.surveyed ? 4 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(cx + state.ship.x * scale, cy + state.ship.y * scale, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  label(ctx, `${system.worlds.filter((w) => w.surveyed).length}/${system.worlds.length} worlds surveyed`, 28, H - 28, 11, '#e2e8f0', 600);
}

function drawSurveyLog(ctx, state) {
  frostedPanel(ctx, W - 346, H - 236, 330, 220);
  label(ctx, 'SURVEY LOG', W - 332, H - 216, 13, '#ffffff', 800);
  const entries = state.log.slice(0, 7);
  entries.forEach((entry, i) => {
    const color = entry.kind === 'discovery' ? '#fbbf24' : entry.kind === 'hazard' ? '#fca5a5' : entry.kind === 'win' ? '#4ade80' : '#cbd5e1';
    ctx.save();
    ctx.font = '600 12px "Segoe UI", Verdana, sans-serif';
    ctx.fillStyle = color;
    const text = `SOL ${entry.sol} — ${entry.text}`;
    ctx.fillText(text.length > 52 ? text.slice(0, 52) + '…' : text, W - 332, H - 192 + i * 24, 302);
    ctx.restore();
  });
  if (state.log.length === 0) {
    label(ctx, 'Nothing surveyed yet — fly close and hold E.', W - 332, H - 190, 12, '#94a3b8', 600);
  }
}

function drawWorldInfo(ctx, state) {
  if (state.mode !== 'flight' || !state.nearest || state.nearest.dist > 420) return;
  const { world, dist } = state.nearest;
  frostedPanel(ctx, 16, 122, 300, 132);
  label(ctx, world.name.toUpperCase(), 30, 142, 16, world.color === '#e8b34b' ? '#fcd34d' : '#ffffff', 800);
  label(ctx, `${world.cls} world · range ${Math.floor(dist)}`, 30, 166, 12, '#e2e8f0', 600);
  label(ctx, `Traits: ${world.traits.join(', ')}`, 30, 188, 12, '#cbd5e1', 600);
  if (world.surveyed) {
    label(ctx, 'SURVEYED — land it for the full haul', 30, 210, 12, '#4ade80', 700);
    if (world.landable) label(ctx, 'Press L when close and slow to land', 30, 232, 12, '#fbbf24', 700);
  } else {
    label(ctx, `Scan value +${world.scanValue} DATA · land +${world.landValue}`, 30, 210, 12, '#fbcfe8', 700);
    if (world.hazard) label(ctx, `Hazard: ${world.hazard}`, 30, 232, 12, '#fca5a5', 700);
  }
}

/** The title screen: the scale, the rule, and the launch button. */
export function drawTitle(ctx, state) {
  drawSpace(ctx, state);
  ctx.fillStyle = 'rgba(5, 5, 25, 0.55)';
  ctx.fillRect(0, 0, W, H);
  label(ctx, 'ARUNIKA', W / 2, 170, 84, '#ffffff', 800, 'center');
  label(ctx, 'Land the rover, bank the data.', W / 2, 232, 26, '#5eead4', 700, 'center');
  label(ctx, `3 SYSTEMS · ${TOTAL_WORLDS} WORLDS · ${TOTAL_SITES} SITES · 30 SOL · BANK 500 DATA`, W / 2, 278, 17, '#fbbf24', 800, 'center');
  frostedPanel(ctx, W / 2 - 330, 310, 660, 118);
  label(ctx, 'Survey worlds from orbit, then land the rover to collect samples and mine', W / 2, 338, 15, '#e2e8f0', 600, 'center');
  label(ctx, 'ore. Ore refines into fuel — every burn is a bet, and the outer worlds', W / 2, 362, 15, '#e2e8f0', 600, 'center');
  label(ctx, 'pay more. Bank 500 DATA before the mothership departs on SOL 30.', W / 2, 386, 15, '#e2e8f0', 600, 'center');
  label(ctx, 'Fuel is the map. Discovery changes the next move.', W / 2, 410, 14, '#f472b6', 700, 'center');
  const pulse = 0.7 + 0.3 * Math.sin(state.animT * 3);
  ctx.save();
  ctx.fillStyle = `rgba(45, 212, 191, ${pulse})`;
  roundRect(ctx, W / 2 - 190, 460, 380, 56, 12);
  ctx.fill();
  ctx.restore();
  label(ctx, 'CLICK OR PRESS ENTER TO LAUNCH', W / 2, 489, 16, '#042f2e', 800, 'center');
  label(ctx, 'W thrust · A / D steer · SHIFT boost · E scan / mine · L land · F refine · 1–3 jump · U upgrades', W / 2, 556, 13, '#9fb4d8', 600, 'center');
  label(ctx, 'Survey vessel ARUNIKA · Captain Raka · Mothership Kapal Induk', W / 2, 586, 12, '#64748b', 600, 'center');
}

/** The results screen: quota met, time out, destroyed or stranded — with the full log. */
export function drawResults(ctx, state) {
  drawBackground(ctx, state);
  ctx.fillStyle = 'rgba(5, 5, 25, 0.6)';
  ctx.fillRect(0, 0, W, H);
  const result = state.results || { won: false, reason: 'timeout' };
  const title = result.won ? 'QUOTA MET — MISSION COMPLETE' : result.reason === 'destroyed' ? 'SHIP LOST' : result.reason === 'stranded' ? 'STRANDED IN THE DARK' : 'THE MOTHERSHIP DEPARTED';
  const titleColor = result.won ? '#4ade80' : '#fca5a5';
  label(ctx, title, W / 2, 84, 40, titleColor, 800, 'center');
  const sub = result.won
    ? `${state.data} DATA banked in ${Math.floor(state.sol)} sols — the mothership carries your survey home.`
    : result.reason === 'destroyed'
      ? 'Hull breached. The survey log survives — the next crew flies on it.'
      : result.reason === 'stranded'
        ? 'Out of fuel, out of ore, drifting far from any world.'
        : `${state.data} of 500 DATA banked when SOL 30 ran out. The mothership left without you.`;
  label(ctx, sub, W / 2, 126, 16, '#e2e8f0', 600, 'center');
  frostedPanel(ctx, W / 2 - 380, 156, 760, 96);
  label(ctx, `DATA ${state.data} / 500`, W / 2 - 340, 184, 20, '#ffffff', 800);
  bar(ctx, W / 2 - 340, 202, 680, 14, Math.min(1, state.data / 500), '#f472b6');
  label(ctx, `SOL ${Math.floor(state.sol)} / 30 · Worlds surveyed ${state.systems.flatMap((s) => s.worlds).filter((w) => w.surveyed).length} / ${TOTAL_WORLDS} · Samples ${state.stats.samples} · Ore mined ${state.stats.oreMined} · Landings ${state.stats.landings} · Jumps ${state.stats.jumps}`, W / 2, 236, 13, '#cbd5e1', 600, 'center');
  frostedPanel(ctx, W / 2 - 380, 268, 760, 330);
  label(ctx, 'SURVEY LOG — WHAT WAS FOUND', W / 2 - 356, 292, 14, '#ffffff', 800);
  const entries = state.log.slice(0, 11);
  entries.forEach((entry, i) => {
    const color = entry.kind === 'discovery' ? '#fbbf24' : entry.kind === 'hazard' ? '#fca5a5' : entry.kind === 'win' ? '#4ade80' : '#cbd5e1';
    label(ctx, `SOL ${entry.sol} — ${entry.text}`, W / 2 - 356, 318 + i * 24, 13, color, 600);
  });
  label(ctx, 'PRESS R TO FLY AGAIN', W / 2, 640, 17, '#5eead4', 800, 'center');
}

/** The upgrade shop overlay, bought with ore and data. */
export function drawUpgrades(ctx, state) {
  ctx.fillStyle = 'rgba(5, 5, 25, 0.65)';
  ctx.fillRect(0, 0, W, H);
  frostedPanel(ctx, W / 2 - 320, 130, 640, 420);
  label(ctx, 'SHIP UPGRADES', W / 2, 164, 24, '#ffffff', 800, 'center');
  label(ctx, `ORE ${state.ore} · DATA ${state.data}`, W / 2, 192, 14, '#fbbf24', 700, 'center');
  UPGRADES.forEach((def, i) => {
    const y = 224 + i * 72;
    const level = state.upgrades[def.id] || 0;
    const cost = `${def.costOre ? `${def.costOre} ORE` : ''}${def.costOre && def.costData ? ' + ' : ''}${def.costData ? `${def.costData} DATA` : ''}`;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.07)';
    roundRect(ctx, W / 2 - 288, y, 576, 60, 8);
    ctx.fill();
    ctx.restore();
    label(ctx, `${i + 1}. ${def.name}${def.id === 'hull' ? '' : `  ·  Lv ${level}/3`}`, W / 2 - 272, y + 22, 15, '#ffffff', 700);
    label(ctx, def.desc, W / 2 - 272, y + 44, 12, '#9fb4d8', 600);
    const afford = state.ore >= def.costOre && state.data >= def.costData;
    label(ctx, cost, W / 2 + 272, y + 30, 14, afford ? '#4ade80' : '#fca5a5', 800, 'right');
  });
  label(ctx, 'Press 1–4 or click to buy · U or ESC to close', W / 2, 516, 13, '#9fb4d8', 600, 'center');
}

/** The pause overlay. */
export function drawPause(ctx) {
  ctx.fillStyle = 'rgba(5, 5, 25, 0.6)';
  ctx.fillRect(0, 0, W, H);
  label(ctx, 'PAUSED', W / 2, H / 2 - 20, 44, '#ffffff', 800, 'center');
  label(ctx, 'Press P to resume · R to restart', W / 2, H / 2 + 30, 15, '#9fb4d8', 600, 'center');
}
