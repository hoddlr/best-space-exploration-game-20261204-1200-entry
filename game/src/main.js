// ARUNIKA bootstrap: wire canvas, input, audio and the game loop. The game runs
// offline from these files alone — no network request is ever made.

import { createGameState, updateGame } from './game.js';
import { applyShot } from './shots.js';
import { drawHud, drawPause, drawResults, drawSpace, drawSurfaceView, drawTitle, drawUpgrades } from './render.js';
import * as input from './input.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const state = createGameState();
input.attachInput(canvas);

// Deterministic screenshot scenes: ?shot=1 title, 2 flight + scan, 3 surface, 4 results.
const shotParam = Number(new URLSearchParams(window.location.search).get('shot') || 0);
if (shotParam >= 1 && shotParam <= 4) {
  applyShot(state, shotParam);
}

// A small handle for play-testing and debugging (state inspection only).
window.__arunika = {
  state,
  shot: shotParam,
  version: 'arunika-1.0',
};

let lastTime = performance.now();

function renderFrame() {
  if (state.mode === 'title') {
    drawTitle(ctx, state);
  } else if (state.mode === 'surface') {
    drawSurfaceView(ctx, state);
    drawHud(ctx, state);
  } else if (state.mode === 'results') {
    drawResults(ctx, state);
  } else {
    drawSpace(ctx, state);
    drawHud(ctx, state);
  }
  if (state.showUpgrades && state.mode === 'flight') drawUpgrades(ctx, state);
  if (state.paused && state.mode !== 'title' && state.mode !== 'results') drawPause(ctx);
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000 || 0);
  lastTime = now;
  updateGame(state, input, dt);
  renderFrame();
  input.endFrameInput();
  requestAnimationFrame(frame);
}

window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });
requestAnimationFrame(frame);
