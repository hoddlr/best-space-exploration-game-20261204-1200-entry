// Seeded random numbers for ARUNIKA: one deterministic stream per world, so the
// star map, terrain and screenshot scenes are the same on every load.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function nextRandom() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A stable integer hash of a short string, used to seed per-world streams. */
export function hashSeed(text) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** Pick one item from a list with a seeded stream. */
export function pickRandom(rng, list) {
  return list[Math.floor(rng() * list.length)];
}

/** A number between min and max from a seeded stream. */
export function rangeRandom(rng, min, max) {
  return min + rng() * (max - min);
}

/** An integer between min and max (inclusive) from a seeded stream. */
export function intRandom(rng, min, max) {
  return min + Math.floor(rng() * (max - min + 1));
}
