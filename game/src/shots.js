// The screenshot scenes behind ?shot=start|play|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (plant, water, harvest, squash pests, pull
// weeds, refill at the pond), so the frame is what a short game really
// looks like and the same seed always gives the same frame.
import { CROPS, GRID, POND, STEP } from './config.js';
import { EVENT_OVER, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 42;
const END_LIMIT_SECONDS = 400;

/** One autopilot decision every quarter second of simulated time. */
const ACT_EVERY = 0.25;

function autopilot(world, lazy) {
  const s = world.state;
  // Refill first: a dry can stops everything.
  if (s.water < 2) {
    world.doAction(POND.x + POND.w / 2, POND.y + POND.h / 2);
    return;
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const plot = s.plots[i];
    const c = world.plotCenter(i);
    if (plot.pest && !lazy) { world.doAction(c.x, c.y); return; }
    if (plot.weed && !lazy) { world.doAction(c.x, c.y); return; }
    if (plot.crop && plot.crop.growth >= 1 && !lazy) { world.doAction(c.x, c.y); return; }
  }
  if (lazy) return;
  for (let i = 0; i < s.plots.length; i += 1) {
    const plot = s.plots[i];
    if (plot.crop && plot.crop.water <= 0 && s.water > 0) {
      const c = world.plotCenter(i);
      world.doAction(c.x, c.y);
      return;
    }
  }
  for (let i = 0; i < s.plots.length; i += 1) {
    const plot = s.plots[i];
    if (plot.crop || plot.weed) continue;
    // Plant the dearest seed the purse allows.
    let pick = 0;
    for (let k = CROPS.length - 1; k >= 0; k -= 1) {
      if (s.coins >= CROPS[k].cost) { pick = k; break; }
    }
    s.selected = pick;
    const c = world.plotCenter(i);
    world.doAction(c.x, c.y);
    return;
  }
}

/**
 * Set `world` to the named scene (start, play or end; any other name is
 * start) and return the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) world.step(STEP, 0, 0, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  const limit = name === 'end' ? END_LIMIT_SECONDS : PLAY_SECONDS;
  const lazy = name === 'end';
  let actT = 0;
  let over = false;
  let won = false;
  for (let index = 0; index < limit / STEP; index += 1) {
    actT += STEP;
    if (actT >= ACT_EVERY) {
      actT = 0;
      autopilot(world, lazy);
    }
    const events = world.step(STEP, 0, 0, false);
    if (events & EVENT_WIN) { won = true; break; }
    if (events & EVENT_OVER) { over = true; break; }
  }
  if (won) return { screen: SCREEN_WIN, best: world.state.score };
  if (over) return { screen: SCREEN_OVER, best: world.state.score };
  return { screen: SCREEN_PLAY, best: world.state.score };
}
