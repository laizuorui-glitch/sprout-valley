// Retake the screenshots in headless Chromium, from shots.json:
// each entry stages its scene (?shot=...&seed=...), waits for the frame,
// and saves a JPEG under screenshots/. Usage: node scripts/shots.mjs
import { chromium } from 'playwright-core';
import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..');
const gameDir = path.join(root, 'game');
const shotsDir = path.join(root, 'screenshots');
const shots = JSON.parse(readFileSync(path.join(root, 'shots.json'), 'utf8'));

const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '');
  const fp = path.join(gameDir, p === '' ? 'index.html' : p);
  if (!fp.startsWith(gameDir) || !existsSync(fp)) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': MIME[path.extname(fp)] || 'application/octet-stream' });
  createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const exe = path.join(process.env.HOME, '.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell');
const browser = await chromium.launch({ executablePath: exe });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

mkdirSync(shotsDir, { recursive: true });
for (const shot of shots) {
  await page.goto(`http://127.0.0.1:${port}/${shot.query}`);
  await page.waitForFunction(() => window.__shotReady, null, { timeout: 15000 });
  await page.waitForTimeout(150);
  const file = path.join(shotsDir, shot.name);
  await page.screenshot({ path: file, type: 'jpeg', quality: 72 });
  console.log(`shot ${shot.name} saved`);
}
await browser.close();
server.close();
if (errors.length) { console.error('ERRORS:', errors); process.exitCode = 1; }
else console.log('shots done, no page errors');
