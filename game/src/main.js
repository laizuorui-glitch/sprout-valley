// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between five screens:
// title, play, paused, game over and win (the Harvest Festival).
//
// ?seed=N fixes the pest and weed pattern. ?shot=start|play|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, SEASON_TARGETS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_OVER, EVENT_SEASON, EVENT_WIN } from './world.js';
import { ACTION_CONFIRM, ACTION_INTERACT, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';
import { stageShot } from './shots.js';
import { sfx } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // The smoke test and the screenshot stager drive the game through this.
  window.__game = { mode: screen, state: world.state, world };

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function setScreen(next) {
    screen = next;
    window.__game.mode = next;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    input.takeClicks();
    setScreen(SCREEN_PLAY);
    announce('Playing. Plant seeds, water them, harvest before the season ends.');
  }

  function endGame(won) {
    if (won) {
      setScreen(SCREEN_WIN);
      sfx.win();
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
      announce(`Harvest Festival! Score ${world.state.score}. Best ${best}.`);
      return;
    }
    setScreen(SCREEN_OVER);
    sfx.over();
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    announce(`Season over. Score ${world.state.score}. Best ${best}.`);
  }

  function actOn(x, y) {
    const result = world.doAction(x, y);
    if (result === 'plant') sfx.plant();
    else if (result === 'water') sfx.water();
    else if (result === 'harvest') sfx.harvest();
    else if (result === 'squash') sfx.squash();
    else if (result === 'weed') sfx.weed();
    else if (result === 'refill') sfx.refill();
    else if (result === null) sfx.deny();
  }

  function handleActions() {
    const actions = input.takeActions();
    const seed = input.takeSeed();
    if (seed >= 0 && screen === SCREEN_PLAY) world.state.selected = seed;
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER || screen === SCREEN_WIN)) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      setScreen(SCREEN_PLAY);
      announce('Playing.');
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_INTERACT) actOn(world.state.player.x, world.state.player.y);
    for (const click of input.takeClicks()) actOn(click.x, click.y);
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, 0, 0, true);
      return;
    }
    const mv = input.move();
    const events = world.step(STEP, mv.x, mv.y, false);
    if (events & EVENT_WIN) endGame(true);
    else if (events & EVENT_OVER) endGame(false);
    else if (events & EVENT_SEASON) {
      sfx.season();
      announce(`Season ${world.state.season} — target ${SEASON_TARGETS[world.state.season - 1]} coins.`);
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  // Leaving the tab pauses a running game rather than letting a season run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      setScreen(SCREEN_PAUSED);
      announce('Paused.');
    }
  });
  window.addEventListener('keydown', (event) => {
    if (event.code === 'KeyM' && !event.repeat) sfx.toggleMute();
  });

  announce('Sprout Valley. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
