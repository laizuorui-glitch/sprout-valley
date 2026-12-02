// Sprout Valley rules and state, with no drawing and no browser in it:
// the gardener, the 8x4 garden plots, crops that grow only while watered,
// pests that eat crops, weeds that block empty plots, the pond, coins and
// the three seasons with their targets. step() advances one fixed step
// and returns what happened as bit flags, so the caller can react without
// the world knowing about screens or sound. Nothing here allocates after
// createWorld returns.
import { CROPS, FIELD, GRID, MOISTURE_TIME, PEST, POND, POOL_SIZE, SEASON_LEN, SEASON_TARGETS, START_COINS, WATER_MAX, WEED } from './config.js';

export const EVENT_HARVEST = 1;
export const EVENT_SEASON = 2;
export const EVENT_OVER = 4;
export const EVENT_WIN = 8;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function createWorld(random) {
  const player = { x: FIELD.width / 2, y: 620 };
  const plots = [];
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    plots.push({ crop: null, weed: false, pest: null });
  }
  const particles = [];
  const floats = [];
  for (let i = 0; i < POOL_SIZE; i += 1) {
    particles.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, max: 1, color: '#fff', size: 3 });
    floats.push({ active: false, x: 0, y: 0, text: '', life: 0, max: 1, color: '#fff' });
  }
  const state = {
    player, plots, particles, floats,
    coins: START_COINS, earned: 0, score: 0,
    season: 1, seasonT: 0, water: WATER_MAX, selected: 0,
    pestTimer: 6, weedTimer: 8,
    stats: { planted: 0, harvested: 0, squashed: 0, pulled: 0, watered: 0 },
  };

  function reset() {
    player.x = FIELD.width / 2;
    player.y = 620;
    for (const plot of plots) {
      plot.crop = null;
      plot.weed = false;
      plot.pest = null;
    }
    // A head start: three plots already growing, so the first season is alive at once.
    const starters = [0, 1, 2];
    for (let i = 0; i < 3; i += 1) {
      const plot = plots[5 + i * 2];
      plot.crop = { type: starters[i], growth: 0.45 + random() * 0.2, water: 0.7 };
    }
    state.coins = START_COINS;
    state.earned = 0;
    state.score = 0;
    state.season = 1;
    state.seasonT = 0;
    state.water = WATER_MAX;
    state.selected = 0;
    state.pestTimer = 6;
    state.weedTimer = 8;
    state.stats.planted = 0;
    state.stats.harvested = 0;
    state.stats.squashed = 0;
    state.stats.pulled = 0;
    state.stats.watered = 0;
    for (const p of particles) p.active = false;
    for (const f of floats) f.active = false;
  }

  function plotCenter(index) {
    const col = index % GRID.cols;
    const row = Math.floor(index / GRID.cols);
    return {
      x: GRID.x + col * (GRID.plotW + GRID.gapX) + GRID.plotW / 2,
      y: GRID.y + row * (GRID.plotH + GRID.gapY) + GRID.plotH / 2,
    };
  }

  function plotAt(x, y) {
    const stepX = GRID.plotW + GRID.gapX;
    const stepY = GRID.plotH + GRID.gapY;
    const col = Math.floor((x - GRID.x) / stepX);
    const row = Math.floor((y - GRID.y) / stepY);
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return -1;
    const px = GRID.x + col * stepX;
    const py = GRID.y + row * stepY;
    if (x < px || x > px + GRID.plotW || y < py || y > py + GRID.plotH) return -1;
    return row * GRID.cols + col;
  }

  function pondAt(x, y) {
    return x >= POND.x && x <= POND.x + POND.w && y >= POND.y && y <= POND.y + POND.h;
  }

  function burst(x, y, color, count) {
    let made = 0;
    for (const p of particles) {
      if (made >= count) break;
      if (p.active) continue;
      p.active = true;
      p.x = x;
      p.y = y;
      const a = random() * Math.PI * 2;
      const sp = 40 + random() * 90;
      p.vx = Math.cos(a) * sp;
      p.vy = Math.sin(a) * sp - 40;
      p.max = 0.5 + random() * 0.4;
      p.life = p.max;
      p.color = color;
      p.size = 2 + random() * 3;
      made += 1;
    }
  }

  function floatText(x, y, text, color) {
    for (const f of floats) {
      if (f.active) continue;
      f.active = true;
      f.x = x;
      f.y = y;
      f.text = text;
      f.max = 1.1;
      f.life = f.max;
      f.color = color;
      return;
    }
  }

  function plant(index) {
    const plot = plots[index];
    const crop = CROPS[state.selected];
    if (plot.crop || plot.weed || state.coins < crop.cost) return null;
    state.coins -= crop.cost;
    plot.crop = { type: state.selected, growth: 0, water: 0.6 };
    state.stats.planted += 1;
    const c = plotCenter(index);
    burst(c.x, c.y, '#8a6d3b', 6);
    return 'plant';
  }

  function waterPlot(index) {
    const plot = plots[index];
    if (!plot.crop || plot.crop.growth >= 1 || state.water <= 0) return null;
    state.water -= 1;
    plot.crop.water = 1;
    state.stats.watered += 1;
    const c = plotCenter(index);
    burst(c.x, c.y, '#59b7e8', 8);
    return 'water';
  }

  function harvest(index) {
    const plot = plots[index];
    if (!plot.crop || plot.crop.growth < 1) return null;
    const crop = CROPS[plot.crop.type];
    plot.crop = null;
    state.coins += crop.sell;
    state.earned += crop.sell;
    state.score += crop.sell + 5;
    state.stats.harvested += 1;
    const c = plotCenter(index);
    burst(c.x, c.y, crop.fruit, 12);
    floatText(c.x, c.y - 20, `+${crop.sell}`, '#f2c94c');
    return 'harvest';
  }

  function squash(index) {
    const plot = plots[index];
    if (!plot.pest) return null;
    plot.pest = null;
    state.score += 2;
    state.stats.squashed += 1;
    const c = plotCenter(index);
    burst(c.x, c.y, '#3d2b1f', 8);
    return 'squash';
  }

  function pullWeed(index) {
    const plot = plots[index];
    if (!plot.weed) return null;
    plot.weed = false;
    state.score += 2;
    state.stats.pulled += 1;
    const c = plotCenter(index);
    burst(c.x, c.y, '#2f7d32', 8);
    return 'weed';
  }

  function refill() {
    if (state.water >= WATER_MAX) return null;
    state.water = WATER_MAX;
    burst(POND.x + POND.w / 2, POND.y + POND.h / 2, '#59b7e8', 10);
    return 'refill';
  }

  /** The one thing a click does at a point: pond, pest, weed, harvest, water, plant. */
  function doAction(x, y) {
    if (pondAt(x, y)) return refill();
    const index = plotAt(x, y);
    if (index < 0) return null;
    const plot = plots[index];
    if (plot.pest) return squash(index);
    if (plot.weed) return pullWeed(index);
    if (plot.crop) {
      if (plot.crop.growth >= 1) return harvest(index);
      return waterPlot(index);
    }
    return plant(index);
  }

  function spawnPest() {
    const planted = [];
    for (let i = 0; i < plots.length; i += 1) {
      if (plots[i].crop && !plots[i].pest) planted.push(i);
    }
    if (planted.length === 0) return;
    const plot = plots[planted[Math.floor(random() * planted.length)]];
    plot.pest = { t: 0 };
  }

  function spawnWeed() {
    const empty = [];
    for (let i = 0; i < plots.length; i += 1) {
      if (!plots[i].crop && !plots[i].weed) empty.push(i);
    }
    if (empty.length === 0) return;
    plots[empty[Math.floor(random() * empty.length)]].weed = true;
  }

  function step(dt, mx, my, harmless) {
    let events = 0;
    const len = Math.hypot(mx, my);
    const nx = len > 0 ? mx / len : 0;
    const ny = len > 0 ? my / len : 0;
    player.x = clamp(player.x + nx * 330 * dt, 24, FIELD.width - 24);
    player.y = clamp(player.y + ny * 330 * dt, 24, FIELD.height - 24);

    for (const plot of plots) {
      if (!plot.crop) continue;
      const crop = CROPS[plot.crop.type];
      if (plot.pest) {
        plot.pest.t += dt;
        plot.crop.growth = Math.max(0, plot.crop.growth - PEST.eatRate * dt);
        if (plot.pest.t > PEST.killTime) {
          plot.crop = null;
          plot.pest = null;
        }
        continue;
      }
      if (plot.crop.water > 0) {
        plot.crop.growth = Math.min(1, plot.crop.growth + dt / crop.grow);
        plot.crop.water = Math.max(0, plot.crop.water - dt / MOISTURE_TIME);
      }
    }

    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) { p.active = false; continue; }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 160 * dt;
    }
    for (const f of floats) {
      if (!f.active) continue;
      f.life -= dt;
      if (f.life <= 0) f.active = false;
      else f.y -= 34 * dt;
    }

    if (harmless) return events;

    state.seasonT += dt;
    state.pestTimer -= dt;
    if (state.pestTimer <= 0) {
      spawnPest();
      state.pestTimer = Math.max(3.5, PEST.interval - PEST.perSeason * (state.season - 1)) + random() * 2;
    }
    state.weedTimer -= dt;
    if (state.weedTimer <= 0) {
      spawnWeed();
      state.weedTimer = Math.max(4, WEED.interval - WEED.perSeason * (state.season - 1)) + random() * 2;
    }

    if (state.seasonT >= SEASON_LEN) {
      if (state.coins >= SEASON_TARGETS[state.season - 1]) {
        if (state.season >= 3) {
          state.score += 100;
          return EVENT_WIN;
        }
        state.season += 1;
        state.seasonT = 0;
        state.score += 50 * state.season;
        events |= EVENT_SEASON;
      } else {
        return EVENT_OVER;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step, doAction, plotAt, pondAt, plotCenter };
}
