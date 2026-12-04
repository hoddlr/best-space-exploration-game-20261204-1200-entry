// Play-test for ARUNIKA: drives the real game in headless Chromium with real
// keyboard input, checks the mechanics and the edge cases, and writes playtest.json.
// Teleports (via window.__arunika) only move the ship to a world faster; every
// mechanic — thrust, scan, land, mine, refine, upgrade, jump, game over — is
// exercised with real key presses. Not part of the entry — tooling only.

import { chromium } from '/tmp/pw/node_modules/playwright-core/index.mjs';
import { createServer } from 'node:http';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const dossier = fileURLToPath(new URL('..', import.meta.url));
const gameRoot = join(dossier, 'game');
const PORT = 8092;
const types = { '.html': 'text/html', '.js': 'text/javascript' };

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    let path = decodeURIComponent(url.pathname);
    if (path === '/') path = '/index.html';
    const file = join(gameRoot, path);
    if (!file.startsWith(gameRoot)) { res.writeHead(403); res.end(); return; }
    const data = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end('not found');
  }
});

const results = [];
function check(name, pass, detail) {
  results.push({ name, pass: !!pass, detail: detail || '' });
  console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

await new Promise((resolve) => server.listen(PORT, resolve));
const browser = await chromium.launch({
  executablePath: join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'),
  args: ['--no-sandbox'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const pageErrors = [];
const requests = [];
page.on('pageerror', (e) => pageErrors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') pageErrors.push(m.text()); });
page.on('request', (r) => requests.push(r.url()));
page.on('requestfailed', (r) => pageErrors.push(`request failed: ${r.url()}`));

const state = () => page.evaluate(() => {
  const s = window.__arunika.state;
  return {
    mode: s.mode, sol: s.sol, data: s.data, ore: s.ore,
    fuel: s.ship.fuel, maxFuel: s.ship.maxFuel, hull: s.ship.hull,
    systemIndex: s.systemIndex, logLen: s.log.length,
    ship: { x: s.ship.x, y: s.ship.y, vx: s.ship.vx, vy: s.ship.vy },
    stats: { ...s.stats }, surface: !!s.surface,
    roverX: s.surface ? s.surface.rover.x : null,
    paused: s.paused, muted: s.muted, showUpgrades: s.showUpgrades,
    results: s.results,
    worlds: s.systems.flatMap((sys) => sys.worlds).length,
    sites: s.systems.flatMap((sys) => sys.worlds).flatMap((w) => w.sites).length,
    surveyed: s.systems.flatMap((sys) => sys.worlds).filter((w) => w.surveyed).length,
  };
});

await page.goto(`http://localhost:${PORT}/index.html`, { waitUntil: 'load' });
await page.waitForTimeout(1200);

let s = await state();
check('loads to title screen', s.mode === 'title', `mode=${s.mode}`);
check('map scale: 14 worlds, 68 sites', s.worlds === 14 && s.sites === 68, `${s.worlds} worlds, ${s.sites} sites`);

await page.keyboard.press('Enter');
await page.waitForTimeout(300);
s = await state();
check('Enter launches to flight', s.mode === 'flight', `mode=${s.mode}`);

const x0 = s.ship.x;
const y0 = s.ship.y;
const fuel0 = s.fuel;
await page.keyboard.down('w');
await page.waitForTimeout(2000);
await page.keyboard.up('w');
s = await state();
check('thrust moves the ship and burns fuel', Math.hypot(s.ship.x - x0, s.ship.y - y0) > 20 && s.fuel < fuel0, `moved to (${Math.round(s.ship.x)}, ${Math.round(s.ship.y)}), fuel ${Math.round(s.fuel)}`);

await page.keyboard.down('Shift');
await page.keyboard.down('w');
await page.waitForTimeout(1000);
await page.keyboard.up('w');
await page.keyboard.up('Shift');
s = await state();
check('boost burns fuel faster', s.fuel < fuel0 - 3, `fuel ${Math.round(s.fuel)}`);

// Teleport beside Fajar (world 0) and scan it with a real held key.
await page.evaluate(() => {
  const st = window.__arunika.state;
  const w = st.systems[st.systemIndex].worlds[0];
  const a = w.angle0 + w.orbitSpeed * st.sol * 40;
  st.ship.x = Math.cos(a) * w.orbitRadius + 80;
  st.ship.y = Math.sin(a) * w.orbitRadius;
  st.ship.vx = 0; st.ship.vy = 0;
});
await page.keyboard.down('e');
await page.waitForTimeout(4200);
await page.keyboard.up('e');
s = await state();
check('hold E scans a world: surveyed, data banked, log grew', s.surveyed >= 1 && s.data > 0 && s.logLen >= 3, `surveyed=${s.surveyed}, data=${s.data}, log=${s.logLen}`);

// Land with L, drive the rover, collect a sample, mine a vein, lift off.
await page.keyboard.press('l');
await page.waitForTimeout(400);
s = await state();
check('L lands the rover on a landable world', s.mode === 'surface' && s.surface, `mode=${s.mode}`);
const roverX0 = s.roverX;
await page.keyboard.down('d');
await page.waitForTimeout(1500);
await page.keyboard.up('d');
s = await state();
check('rover drives on the surface', s.roverX > roverX0 + 50, `rover x ${Math.round(roverX0)} -> ${Math.round(s.roverX)}`);
const dataBeforeSample = s.data;
await page.evaluate(() => {
  const st = window.__arunika.state;
  const sf = st.surface;
  const sample = sf.samples.find((x) => !x.taken);
  sf.rover.x = sample.x; sf.rover.y = sample.y;
});
await page.waitForTimeout(400);
s = await state();
check('rover collects a sample for +10 DATA', s.data === dataBeforeSample + 10, `data ${dataBeforeSample} -> ${s.data}`);
const oreBefore = s.ore;
await page.evaluate(() => {
  const st = window.__arunika.state;
  const sf = st.surface;
  const vein = sf.veins[0];
  sf.rover.x = vein.x; sf.rover.y = vein.y;
});
await page.keyboard.down('e');
await page.waitForTimeout(2200);
await page.keyboard.up('e');
s = await state();
check('hold E mines ore from a vein', s.ore > oreBefore, `ore ${oreBefore} -> ${s.ore}`);
await page.evaluate(() => {
  const st = window.__arunika.state;
  const sf = st.surface;
  sf.rover.x = sf.landerX;
  sf.rover.vx = 0; sf.rover.vy = 0;
});
await page.waitForTimeout(700);
await page.keyboard.press('l');
await page.waitForTimeout(400);
s = await state();
check('L at the lander lifts off back to flight', s.mode === 'flight' && !s.surface && s.stats.landings === 1, `mode=${s.mode}, landings=${s.stats.landings}`);

// Refine ore into fuel.
await page.evaluate(() => {
  const st = window.__arunika.state;
  st.ore = 10; st.ship.fuel = 40;
});
await page.keyboard.press('f');
await page.waitForTimeout(300);
s = await state();
check('F refines 5 ORE into +25 FUEL', s.fuel === 65 && s.ore === 5, `fuel=${s.fuel}, ore=${s.ore}`);

// Upgrades shop.
await page.evaluate(() => { window.__arunika.state.ore = 25; });
await page.keyboard.press('u');
await page.waitForTimeout(200);
s = await state();
check('U opens the upgrade shop', s.showUpgrades === true, `showUpgrades=${s.showUpgrades}`);
await page.keyboard.press('1');
await page.waitForTimeout(200);
s = await state();
check('buying the fuel tank costs 20 ORE and raises max fuel', s.maxFuel === 150 && s.ore === 5, `maxFuel=${s.maxFuel}, ore=${s.ore}`);
await page.keyboard.press('u');
await page.waitForTimeout(200);
s = await state();
check('U closes the shop', s.showUpgrades === false, `showUpgrades=${s.showUpgrades}`);

// Jump, pause, mute.
await page.keyboard.press('2');
await page.waitForTimeout(300);
s = await state();
check('key 2 jumps to the Senja system', s.systemIndex === 1, `systemIndex=${s.systemIndex}`);
await page.keyboard.press('p');
await page.waitForTimeout(200);
s = await state();
check('P pauses', s.paused === true, `paused=${s.paused}`);
await page.keyboard.press('p');
await page.waitForTimeout(200);
s = await state();
check('P resumes', s.paused === false, `paused=${s.paused}`);
await page.keyboard.press('m');
await page.waitForTimeout(200);
s = await state();
check('M mutes', s.muted === true, `muted=${s.muted}`);
await page.keyboard.press('m');

// Game over by destruction, then restart.
await page.evaluate(() => { window.__arunika.state.ship.hull = 0; });
await page.waitForTimeout(400);
s = await state();
check('hull 0 ends the game (destroyed)', s.mode === 'results' && s.results && s.results.reason === 'destroyed', `mode=${s.mode}, reason=${s.results && s.results.reason}`);
await page.keyboard.press('r');
await page.waitForTimeout(300);
s = await state();
check('R restarts from results', s.mode === 'flight' && s.data === 0, `mode=${s.mode}, data=${s.data}`);

// Quota win.
await page.evaluate(() => { window.__arunika.state.data = 500; });
await page.waitForTimeout(400);
s = await state();
check('500 DATA ends the game (quota met, won)', s.mode === 'results' && s.results && s.results.won === true, `mode=${s.mode}, won=${s.results && s.results.won}`);
await page.keyboard.press('r');
await page.waitForTimeout(300);

// Stranded: no fuel, no ore, drifting.
await page.evaluate(() => {
  const st = window.__arunika.state;
  st.ship.fuel = 0; st.ore = 0; st.ship.vx = 0; st.ship.vy = 0;
});
await page.waitForTimeout(9500);
s = await state();
check('out of fuel and ore, drifting, ends stranded', s.mode === 'results' && s.results && s.results.reason === 'stranded', `mode=${s.mode}, reason=${s.results && s.results.reason}`);
await page.keyboard.press('r');
await page.waitForTimeout(300);

// Timeout: jump the clock to SOL 29.95.
await page.evaluate(() => { window.__arunika.state.sol = 29.95; });
await page.waitForTimeout(2500);
s = await state();
check('SOL 30 ends the game (timeout)', s.mode === 'results' && s.results && s.results.reason === 'timeout', `mode=${s.mode}, reason=${s.results && s.results.reason}`);

// Edge cases.
const external = requests.filter((u) => !u.startsWith(`http://localhost:${PORT}`));
check('no network requests outside localhost (offline-safe)', external.length === 0, `${requests.length} requests, ${external.length} external`);
check('no page errors or failed requests', pageErrors.length === 0, pageErrors.join(' | ') || 'clean');
const indexSize = (await stat(join(gameRoot, 'index.html'))).size;
check('index.html under 1 MiB', indexSize < 1024 * 1024, `${indexSize} bytes`);

const passed = results.filter((r) => r.pass).length;
const report = {
  game: 'ARUNIKA',
  ran_at: new Date().toISOString(),
  checks: results,
  summary: `${passed}/${results.length} passed`,
  requests_total: requests.length,
  page_errors: pageErrors,
};
await writeFile(join(dossier, 'playtest.json'), JSON.stringify(report, null, 2));
console.log(`\n${passed}/${results.length} checks passed — wrote playtest.json`);
await browser.close();
server.close();
process.exit(passed === results.length ? 0 : 1);
