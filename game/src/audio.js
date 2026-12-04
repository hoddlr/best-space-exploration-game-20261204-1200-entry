// Synthesised sound for ARUNIKA: every sound is built by Web Audio oscillators and
// filtered noise at run time. No audio files, no network. Mute is a single flag.

let audioCtx = null;
let masterGain = null;
let thrustNodes = null;
let padNodes = null;
let muted = false;

function ensureContext() {
  if (audioCtx) return audioCtx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  audioCtx = new AC();
  masterGain = audioCtx.createGain();
  masterGain.gain.value = muted ? 0 : 0.5;
  masterGain.connect(audioCtx.destination);
  return audioCtx;
}

/** Call from the first user gesture so the browser allows sound. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') ctx.resume();
  startAmbientPad();
}

export function setMuted(value) {
  muted = value;
  if (masterGain && audioCtx) masterGain.gain.setValueAtTime(value ? 0 : 0.5, audioCtx.currentTime);
}

export function isMuted() {
  return muted;
}

function startAmbientPad() {
  if (padNodes || !audioCtx) return;
  const ctx = audioCtx;
  const gain = ctx.createGain();
  gain.gain.value = 0.05;
  gain.connect(masterGain);
  const oscA = ctx.createOscillator();
  oscA.type = 'triangle';
  oscA.frequency.value = 110;
  const oscB = ctx.createOscillator();
  oscB.type = 'sine';
  oscB.frequency.value = 164.81;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.07;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.02;
  lfo.connect(lfoGain);
  lfoGain.connect(gain.gain);
  oscA.connect(gain);
  oscB.connect(gain);
  oscA.start();
  oscB.start();
  lfo.start();
  padNodes = { oscA, oscB, lfo, gain };
}

function blip(freqStart, freqEnd, duration, type, volume) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqStart, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + duration);
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.001, t + duration);
  osc.connect(gain);
  gain.connect(masterGain);
  osc.start(t);
  osc.stop(t + duration + 0.02);
}

/** The scan ping: a bright two-tone ring tone. */
export function playPing() {
  blip(880, 880, 0.18, 'sine', 0.22);
  setTimeout(() => blip(1318, 1318, 0.22, 'sine', 0.14), 90);
}

/** The discovery chime: three rising notes. */
export function playDiscovery() {
  blip(523, 523, 0.16, 'triangle', 0.2);
  setTimeout(() => blip(659, 659, 0.16, 'triangle', 0.2), 110);
  setTimeout(() => blip(784, 784, 0.28, 'triangle', 0.22), 220);
}

/** The landing thud: a low falling tone. */
export function playThud() {
  blip(140, 40, 0.3, 'sine', 0.35);
}

/** A sample collected: a short bright tick. */
export function playCollect() {
  blip(1046, 1568, 0.12, 'sine', 0.18);
}

/** A mined ore chunk: a dull knock. */
export function playMine() {
  blip(220, 110, 0.14, 'square', 0.12);
}

/** A UI click. */
export function playClick() {
  blip(660, 660, 0.06, 'sine', 0.12);
}

/** A warning buzz for low fuel or hull. */
export function playWarning() {
  blip(196, 185, 0.22, 'sawtooth', 0.1);
}

/** Hold-to-thrust rumble: a looped noise buffer through a low-pass filter. */
export function setThrustSound(on, boost) {
  const ctx = ensureContext();
  if (!ctx) return;
  if (on && !thrustNodes) {
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = boost ? 900 : 480;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    gain.gain.linearRampToValueAtTime(boost ? 0.16 : 0.1, ctx.currentTime + 0.15);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(masterGain);
    src.start();
    thrustNodes = { src, filter, gain };
  } else if (on && thrustNodes) {
    thrustNodes.filter.frequency.setTargetAtTime(boost ? 900 : 480, ctx.currentTime, 0.1);
    thrustNodes.gain.gain.setTargetAtTime(boost ? 0.16 : 0.1, ctx.currentTime, 0.1);
  } else if (!on && thrustNodes) {
    const nodes = thrustNodes;
    thrustNodes = null;
    nodes.gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 0.12);
    setTimeout(() => {
      try { nodes.src.stop(); } catch (e) { /* already stopped */ }
    }, 200);
  }
}

/** Silence every looping sound (pause, mode change, game over). */
export function stopAllLoops() {
  setThrustSound(false, false);
}
