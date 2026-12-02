# Sprout Valley — build log

Entry for the make.fun bounty `best-gardening-game-20261201-2200`
("Make the best gardening game", $100 pool, deadline 2026-12-03 06:00 Beijing).

## What it is

A tiny original gardening game, hand-written canvas, zero external assets:
plant carrots, tomatoes and sunflowers in a 32-plot garden, keep them
watered (water runs out — refill at the pond), squash the aphids, pull the
weeds, and hit the coin target before each season ends. Three seasons,
then the Harvest Festival. Score, best score (localStorage), synthesized
WebAudio sounds, keyboard + mouse/touch controls, pause, mute.

## Files (all game code written fresh in this session)

- `game/src/config.js` — tuning numbers, crop table, palette
- `game/src/world.js` — rules and state (plant/water/harvest/pest/weed/seasons)
- `game/src/render.js` — all drawing (grass, plots, plants, pond, HUD, panels)
- `game/src/input.js` — keyboard + pointer, field-logical clicks
- `game/src/audio.js` — synthesized sound effects, mute
- `game/src/main.js` — fixed-step loop, screens, `?seed=` / `?shot=` staging
- `game/src/shots.js` — screenshot scenes with a deterministic autopilot
- `game/src/random.js` — seeded RNG (from the kit starter)
- `game/index.html`, `serve.ts`, `vendor/makefun-game.ts`, `LICENSE` — kit files
- `main.ts` — entry program: copies game/ + screenshots/ to the output dir
  and writes dossier.json (fresh compact version of the kit contract)
- `package.json`, `scripts/smoke.mjs`, `scripts/shots.mjs`, `shots.json`
- `screenshots/1-start.jpg`, `2-play.jpg`, `3-end.jpg` (52/65/56 KiB)

## Verification (2026-12-02, headless Chromium)

- `npm run smoke` — 12/12 PASS: title, start, movement, plant, water,
  pond refill, harvest, squash pest, pull weed, season missed -> game over,
  Space restart, season 3 cleared -> win. No page errors.
- `npm run shots` — 3 JPEGs, each under the 256 KiB cap; play frame visually
  checked (garden, pond, HUD, seed selector all render).
- `npm run dossier` — dossier.json builds; text 42,341 bytes (cap 163,840).

## Run it

```sh
python3 -m http.server 8000 --directory game
```

Open http://localhost:8000. WASD / arrows to walk, click a plot to plant /
water / harvest, 1/2/3 to pick seeds, E to tend the plot under you, P to
pause, M to mute.
