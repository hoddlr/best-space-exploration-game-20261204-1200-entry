// Star map data for ARUNIKA: three star systems, fourteen worlds, sixty-eight survey
// sites. Everything here is fixed numbers and seeded generation, so every player and
// every screenshot sees the same map. Outer worlds are richer: going further pays.

import { hashSeed, intRandom, mulberry32, pickRandom, rangeRandom } from './rng.js';

export const QUOTA_DATA = 500;
export const SOL_LIMIT = 30;
export const SOL_SECONDS = 24;

const WORLD_CLASSES = {
  rocky: { traits: ['basalt plains', 'crater fields', 'iron ridges'], color: '#c98a4b', landable: true },
  ice: { traits: ['methane snow', 'frozen sea', 'blue crevasses'], color: '#7fd4e8', landable: true },
  ocean: { traits: ['brine shallows', 'tidal vents', 'coral shoals'], color: '#3fa7d6', landable: true },
  desert: { traits: ['dune seas', 'glass flats', 'dust devils'], color: '#e8b34b', landable: true },
  volcanic: { traits: ['lava flows', 'ash storms', 'obsidian fields'], color: '#e05a3a', landable: true },
  gas: { traits: ['storm bands', 'helium haze', 'lightning decks'], color: '#b48ae0', landable: false },
};

const SITE_KINDS = [
  { kind: 'sample', label: 'Sample field', value: 10 },
  { kind: 'ore', label: 'Ore vein', value: 8 },
  { kind: 'ruins', label: 'Old ruins', value: 18 },
  { kind: 'anomaly', label: 'Anomaly', value: 14 },
  { kind: 'storm', label: 'Storm watch', value: 6 },
];

const SITE_NAMES = [
  'Kawah Biru', 'Lembah Senja', 'Tebing Jingga', 'Danau Kaca', 'Padang Garam',
  'Hutan Kristal', 'Gua Gema', 'Bukit Pelangi', 'Rawa Bintang', 'Puncak Embun',
  'Lorong Angin', 'Teluk Tenang', 'Dataran Api', 'Sungai Perak', 'Karang Tua',
];

function buildWorld(systemName, def, orbitIndex) {
  const cls = WORLD_CLASSES[def.cls];
  const rng = mulberry32(hashSeed(`${systemName}:${def.name}`));
  const richness = 1 + orbitIndex * 0.35;
  const siteCount = def.sites;
  const sites = [];
  const usedNames = new Set();
  for (let i = 0; i < siteCount; i++) {
    const kindDef = SITE_KINDS[i % SITE_KINDS.length];
    let siteName = pickRandom(rng, SITE_NAMES);
    while (usedNames.has(siteName)) siteName = pickRandom(rng, SITE_NAMES);
    usedNames.add(siteName);
    sites.push({
      name: siteName,
      kind: kindDef.kind,
      label: kindDef.label,
      value: Math.round(kindDef.value * richness),
      surveyed: false,
    });
  }
  const traits = [];
  const traitPool = [...cls.traits];
  while (traits.length < 3 && traitPool.length > 0) {
    traits.push(traitPool.splice(Math.floor(rng() * traitPool.length), 1)[0]);
  }
  return {
    name: def.name,
    cls: def.cls,
    color: cls.color,
    landable: cls.landable,
    radius: def.radius,
    orbitRadius: def.orbitRadius,
    angle0: rangeRandom(rng, 0, Math.PI * 2),
    orbitSpeed: rangeRandom(rng, 0.008, 0.02) * (rng() < 0.5 ? 1 : -1),
    traits,
    hazard: def.hazard || (def.cls === 'volcanic' ? 'ash storm' : def.cls === 'gas' ? 'lightning deck' : null),
    sites,
    surveyed: false,
    scanValue: Math.round(14 * richness),
    landValue: Math.round(22 * richness),
    rich: orbitIndex >= 3,
  };
}

function buildSystem(def) {
  return {
    name: def.name,
    starName: def.starName,
    starColor: def.starColor,
    starRadius: def.starRadius,
    worlds: def.worlds.map((w, i) => buildWorld(def.name, w, i)),
  };
}

export const SYSTEMS = [
  buildSystem({
    name: 'Arunika', starName: 'Mentari', starColor: '#ffb347', starRadius: 64,
    worlds: [
      { name: 'Fajar', cls: 'rocky', radius: 26, orbitRadius: 320, sites: 5 },
      { name: 'Rembulan', cls: 'ice', radius: 30, orbitRadius: 560, sites: 5 },
      { name: 'Bayu', cls: 'gas', radius: 52, orbitRadius: 820, sites: 4 },
      { name: 'Gerimis', cls: 'ocean', radius: 34, orbitRadius: 1080, sites: 5 },
      { name: 'Kirana', cls: 'desert', radius: 28, orbitRadius: 1360, sites: 5 },
    ],
  }),
  buildSystem({
    name: 'Senja', starName: 'Lembayung', starColor: '#ff7a9e', starRadius: 58,
    worlds: [
      { name: 'Jingga', cls: 'desert', radius: 27, orbitRadius: 330, sites: 5 },
      { name: 'Mega', cls: 'gas', radius: 50, orbitRadius: 590, sites: 4 },
      { name: 'Ombak', cls: 'ocean', radius: 33, orbitRadius: 850, sites: 5 },
      { name: 'Awan', cls: 'ice', radius: 29, orbitRadius: 1120, sites: 5 },
      { name: 'Sinar', cls: 'rocky', radius: 25, orbitRadius: 1400, sites: 5 },
    ],
  }),
  buildSystem({
    name: 'Pelangi', starName: 'Cakrawala', starColor: '#ffd166', starRadius: 60,
    worlds: [
      { name: 'Purnama', cls: 'ice', radius: 30, orbitRadius: 340, sites: 5 },
      { name: 'Samudra', cls: 'ocean', radius: 35, orbitRadius: 620, sites: 5 },
      { name: 'Bara', cls: 'volcanic', radius: 27, orbitRadius: 900, sites: 5 },
      { name: 'Nusa', cls: 'rocky', radius: 26, orbitRadius: 1200, sites: 5 },
    ],
  }),
];

export const TOTAL_SITES = SYSTEMS.reduce(
  (sum, s) => sum + s.worlds.reduce((w, world) => w + world.sites.length, 0),
  0,
);

export const TOTAL_WORLDS = SYSTEMS.reduce((sum, s) => sum + s.worlds.length, 0);

/** A world's position in its system at a given mission time (in sols). */
export function worldPosition(world, sol) {
  const angle = world.angle0 + world.orbitSpeed * sol * 40;
  return {
    x: Math.cos(angle) * world.orbitRadius,
    y: Math.sin(angle) * world.orbitRadius,
  };
}

/** The nearest world to a point, with its distance, or null when far from all. */
export function nearestWorld(system, x, y, sol) {
  let best = null;
  let bestDist = Infinity;
  for (const world of system.worlds) {
    const pos = worldPosition(world, sol);
    const d = Math.hypot(x - pos.x, y - pos.y);
    if (d < bestDist) {
      bestDist = d;
      best = { world, pos, dist: d };
    }
  }
  return best;
}

/** A short survey hint pointing the player at the richest unsurveyed world. */
export function richestUnsurveyedWorld(systems) {
  let best = null;
  for (const system of systems) {
    for (const world of system.worlds) {
      if (!world.surveyed && (!best || world.landValue > best.world.landValue)) {
        best = { system, world };
      }
    }
  }
  return best;
}
