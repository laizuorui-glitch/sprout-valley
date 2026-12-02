// Gameplay smoke test: play the real game with synthetic input and assert
// the mechanics work (move, plant, water, harvest, pest, weed, season end,
// win, restart). Usage: node scripts/smoke.mjs
import { chromium } from 'playwright-core';
import http from 'node:http';
import { createReadStream, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const gameDir = path.resolve(here, '..', 'game');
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

const state = () => page.evaluate(() => {
  const g = window.__game;
  const s = g.state;
  return {
    mode: g.mode, x: Math.round(s.player.x), y: Math.round(s.player.y),
    coins: s.coins, score: s.score, season: s.season, water: s.water,
    planted: s.plots.filter((p) => p.crop).length,
    ripe: s.plots.filter((p) => p.crop && p.crop.growth >= 1).length,
    stats: { ...s.stats },
  };
});
const check = (name, ok) => console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
// Plot 0 centre in playfield coordinates (viewport is 1280x720, scale 1).
const plot0 = { x: 175, y: 195 };

await page.goto(`http://127.0.0.1:${port}/?seed=7`);
await page.waitForTimeout(800);
check('title screen shows', (await state()).mode === 'title');
await page.mouse.click(640, 400); // start
await page.waitForTimeout(300);
check('click starts the game', (await state()).mode === 'play');

// Move: hold D for 1s, player should travel east.
const s0 = await state();
await page.keyboard.down('KeyD');
await page.waitForTimeout(1000);
await page.keyboard.up('KeyD');
const s1 = await state();
check(`movement (x ${s0.x} -> ${s1.x})`, s1.x > s0.x + 100);

// Plant: click empty plot 0 (carrot, cost 3; starts with 20 coins).
await page.mouse.click(plot0.x, plot0.y);
await page.waitForTimeout(300);
const s2 = await state();
check(`plant seed (coins 20 -> ${s2.coins}, planted ${s2.planted})`, s2.coins === 17 && s2.planted === 4);

// Water: click the same plot again; the can should lose a charge.
await page.mouse.click(plot0.x, plot0.y);
await page.waitForTimeout(300);
const s3 = await state();
check(`water plot (water ${s3.water})`, s3.water === 4);

// Refill: click the pond; the can should be full again.
await page.mouse.click(1160, 225);
await page.waitForTimeout(300);
const s3b = await state();
check(`refill at pond (water ${s3b.water})`, s3b.water === 5);

// Harvest: force the carrot ripe, click it, coins should rise by its price.
await page.evaluate(() => { const g = window.__game; g.state.plots[0].crop.growth = 1; });
await page.mouse.click(plot0.x, plot0.y);
await page.waitForTimeout(300);
const s4 = await state();
check(`harvest (coins ${s3b.coins} -> ${s4.coins}, harvested ${s4.stats.harvested})`, s4.coins === s3b.coins + 7 && s4.stats.harvested === 1);

// Pest: put an aphid on a planted plot, click it, it should be squashed.
await page.evaluate(() => { const g = window.__game; g.state.plots[5].pest = { t: 0 }; });
const pest = { x: 120 + 5 * 122 + 55, y: 150 + 45 };
await page.mouse.click(pest.x, pest.y);
await page.waitForTimeout(300);
const s5 = await state();
check(`squash pest (squashed ${s5.stats.squashed})`, s5.stats.squashed === 1);

// Weed: grow one on an empty plot, click it, it should be pulled.
await page.evaluate(() => { const g = window.__game; g.state.plots[1].weed = true; });
const weed = { x: 120 + 1 * 122 + 55, y: 150 + 45 };
await page.mouse.click(weed.x, weed.y);
await page.waitForTimeout(300);
const s6 = await state();
check(`pull weed (pulled ${s6.stats.pulled})`, s6.stats.pulled === 1);

// Season end below target: coins 0, season almost over -> game over.
await page.evaluate(() => { const g = window.__game; g.state.coins = 0; g.state.seasonT = 149.5; });
await page.waitForTimeout(1200);
check('season missed -> game over screen', (await state()).mode === 'over');

// Restart with Space, then win: season 3, rich, season almost over.
await page.keyboard.press('Space');
await page.waitForTimeout(300);
check('Space restarts into a fresh game', (await state()).mode === 'play');
await page.evaluate(() => { const g = window.__game; g.state.season = 3; g.state.coins = 300; g.state.seasonT = 149.5; });
await page.waitForTimeout(1200);
check('season 3 cleared -> win screen', (await state()).mode === 'win');

await browser.close();
server.close();
if (errors.length) { console.error('ERRORS:', errors); process.exitCode = 1; }
else console.log('smoke done, no page errors');
