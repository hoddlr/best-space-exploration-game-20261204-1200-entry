// Screenshot runner for ARUNIKA: serves game/ locally, opens each deterministic
// scene (?shot=1..4) in headless Chromium, and saves 1280x720 JPEGs to screenshots/.
// Not part of the entry — tooling only, lives in work/.

import { chromium } from '/tmp/pw/node_modules/playwright-core/index.mjs';
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';

const dossier = fileURLToPath(new URL('..', import.meta.url));
const gameRoot = join(dossier, 'game');
const shotsDir = join(dossier, 'screenshots');
const PORT = 8091;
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

const SHOTS = [
  { n: 1, name: '1-title.jpg' },
  { n: 2, name: '2-flight.jpg' },
  { n: 3, name: '3-surface.jpg' },
  { n: 4, name: '4-results.jpg' },
];

await new Promise((resolve) => server.listen(PORT, resolve));
const browser = await chromium.launch({
  executablePath: join(homedir(), '.cache/ms-playwright/chromium-1255/chrome-linux64/chrome'),
  args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });

for (const shot of SHOTS) {
  await page.goto(`http://localhost:${PORT}/index.html?shot=${shot.n}`, { waitUntil: 'load' });
  await page.waitForTimeout(2000);
  const out = join(shotsDir, shot.name);
  await page.screenshot({ path: out, type: 'jpeg', quality: 82 });
  const size = (await stat(out)).size;
  console.log(`${shot.name}: ${size} bytes${size > 262144 ? ' — OVER 256 KiB!' : ''}`);
}
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
server.close();
