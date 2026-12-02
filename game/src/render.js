// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred, the
// margin filled with the backdrop colour. Flat shapes and canvas text for
// the HUD and the panels. Nothing here reads input or advances the world.
import { CROPS, FIELD, FONT, GRID, PALETTE, POND, SEASON_LEN, SEASON_TARGETS } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

const PANEL = { width: 640, top: 150, line: 34, bottom: 76 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('Coins ');
  const scoreLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const finalLabel = cachedLabel('Score ');
  const seasonLabel = cachedLabel('Season ');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function circle(x, y, r, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
    context.fill();
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function drawGrass() {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    // Mown stripes, like a tended lawn.
    context.fillStyle = PALETTE.grassDark;
    for (let i = 0; i < 6; i += 1) {
      context.fillRect(0, i * 120, FIELD.width, 60);
    }
    // The pond, top right.
    context.fillStyle = PALETTE.pondEdge;
    roundRect(POND.x - 6, POND.y - 6, POND.w + 12, POND.h + 12, 24);
    context.fill();
    context.fillStyle = PALETTE.pond;
    roundRect(POND.x, POND.y, POND.w, POND.h, 18);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,.45)';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(POND.x + POND.w / 2, POND.y + POND.h / 2 - 20, 42, 12, 0, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.ellipse(POND.x + POND.w / 2, POND.y + POND.h / 2 + 30, 30, 9, 0, 0, Math.PI * 2);
    context.stroke();
    text('POND', POND.x + POND.w / 2, POND.y + POND.h - 14, 16, 'rgba(255,255,255,.75)', 'center');
  }

  function drawPlant(plot, cx, cy) {
    const crop = CROPS[plot.crop.type];
    const g = plot.crop.growth;
    const baseY = cy + 26;
    if (g < 0.33) {
      // Sprout: two leaves.
      context.strokeStyle = crop.leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(cx, baseY);
      context.quadraticCurveTo(cx - 10, baseY - 14, cx - 16, baseY - 16);
      context.moveTo(cx, baseY);
      context.quadraticCurveTo(cx + 10, baseY - 14, cx + 16, baseY - 16);
      context.stroke();
      return;
    }
    // Stem and leaves.
    const h = 14 + g * 26;
    context.strokeStyle = crop.leaf;
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(cx, baseY);
    context.lineTo(cx, baseY - h);
    context.stroke();
    context.fillStyle = crop.leaf;
    context.beginPath();
    context.ellipse(cx - 12, baseY - h * 0.55, 11, 6, -0.5, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(cx + 12, baseY - h * 0.7, 11, 6, 0.5, 0, Math.PI * 2);
    context.fill();
    // Fruit.
    const fruitR = g >= 1 ? 9 : 4 + g * 4;
    circle(cx - 8, baseY - h - 2, fruitR, crop.fruit);
    circle(cx + 9, baseY - h + 4, fruitR * 0.85, crop.fruit);
    if (g >= 1) circle(cx, baseY - h - 10, fruitR, crop.fruit);
  }

  function drawPlots(state) {
    for (let i = 0; i < state.plots.length; i += 1) {
      const plot = state.plots[i];
      const col = i % GRID.cols;
      const row = Math.floor(i / GRID.cols);
      const x = GRID.x + col * (GRID.plotW + GRID.gapX);
      const y = GRID.y + row * (GRID.plotH + GRID.gapY);
      const wet = plot.crop && plot.crop.water > 0;
      context.fillStyle = PALETTE.soilEdge;
      roundRect(x - 3, y - 3, GRID.plotW + 6, GRID.plotH + 6, 10);
      context.fill();
      context.fillStyle = wet ? PALETTE.soilWet : PALETTE.soil;
      roundRect(x, y, GRID.plotW, GRID.plotH, 8);
      context.fill();
      // Furrows.
      context.strokeStyle = 'rgba(0,0,0,.18)';
      context.lineWidth = 3;
      for (let f = 1; f < 4; f += 1) {
        context.beginPath();
        context.moveTo(x + 8, y + (f * GRID.plotH) / 4);
        context.lineTo(x + GRID.plotW - 8, y + (f * GRID.plotH) / 4);
        context.stroke();
      }
      const cx = x + GRID.plotW / 2;
      const cy = y + GRID.plotH / 2;
      if (plot.weed) {
        context.strokeStyle = PALETTE.weed;
        context.lineWidth = 4;
        for (let s = -1; s <= 1; s += 1) {
          context.beginPath();
          context.moveTo(cx + s * 16, cy + 24);
          context.quadraticCurveTo(cx + s * 20, cy - 6, cx + s * 26, cy - 18);
          context.stroke();
        }
      } else if (plot.crop) {
        drawPlant(plot, cx, cy);
        // Growth bar.
        context.fillStyle = 'rgba(0,0,0,.35)';
        context.fillRect(x + 10, y + GRID.plotH - 12, GRID.plotW - 20, 6);
        context.fillStyle = plot.crop.growth >= 1 ? PALETTE.coin : PALETTE.water;
        context.fillRect(x + 10, y + GRID.plotH - 12, (GRID.plotW - 20) * plot.crop.growth, 6);
        if (plot.crop.growth >= 1) {
          // Ripe: a pulsing ring says "pick me".
          const pulse = 1 + 0.12 * Math.sin(Date.now() / 180);
          context.strokeStyle = PALETTE.coin;
          context.lineWidth = 3;
          context.beginPath();
          context.arc(cx, cy, 34 * pulse, 0, Math.PI * 2);
          context.stroke();
        }
      }
      if (plot.pest) {
        // Aphid: dark body, legs, red warning dot.
        circle(cx + 18, cy - 14, 8, PALETTE.pest);
        context.strokeStyle = PALETTE.pest;
        context.lineWidth = 2;
        for (let l = 0; l < 3; l += 1) {
          context.beginPath();
          context.moveTo(cx + 12 + l * 6, cy - 8);
          context.lineTo(cx + 8 + l * 6, cy + 2);
          context.stroke();
        }
        circle(cx + 18, cy - 26, 4, '#e63946');
      }
    }
  }

  function drawPlayer(state) {
    const p = state.player;
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,.25)';
    context.beginPath();
    context.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
    context.fill();
    // Body.
    circle(p.x, p.y, 14, PALETTE.player);
    // Straw hat.
    context.fillStyle = PALETTE.playerHat;
    context.beginPath();
    context.ellipse(p.x, p.y - 6, 18, 7, 0, 0, Math.PI * 2);
    context.fill();
    circle(p.x, p.y - 9, 9, PALETTE.playerHat);
    // Watering can in hand.
    context.fillStyle = '#8d99ae';
    context.fillRect(p.x + 12, p.y + 2, 10, 8);
  }

  function drawFx(state) {
    for (const p of state.particles) {
      if (!p.active) continue;
      context.globalAlpha = Math.max(0, p.life / p.max);
      circle(p.x, p.y, p.size, p.color);
    }
    context.globalAlpha = 1;
    context.textBaseline = 'alphabetic';
    for (const f of state.floats) {
      if (!f.active) continue;
      context.globalAlpha = Math.max(0, f.life / f.max);
      text(f.text, f.x, f.y, 22, f.color, 'center');
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    // Top bar.
    context.fillStyle = 'rgba(14,26,18,.72)';
    context.fillRect(0, 0, FIELD.width, 104);
    // Sun rides across the bar as the season runs out.
    const sunX = 90 + (FIELD.width - 180) * Math.min(1, state.seasonT / SEASON_LEN);
    circle(sunX, 52, 20, PALETTE.sun);
    text(coinsLabel(state.coins), 24, 30, 30, PALETTE.coin, 'left');
    text(`Target ${SEASON_TARGETS[state.season - 1]}`, 24, 66, 20, PALETTE.muted, 'left');
    // Season progress.
    const barW = 320;
    const bx = FIELD.width / 2 - barW / 2;
    context.fillStyle = 'rgba(255,255,255,.18)';
    context.fillRect(bx, 26, barW, 14);
    context.fillStyle = PALETTE.sun;
    context.fillRect(bx, 26, barW * Math.min(1, state.seasonT / SEASON_LEN), 14);
    text(seasonLabel(state.season), FIELD.width / 2, 66, 22, PALETTE.text, 'center');
    // Water.
    text('Water', FIELD.width - 268, 30, 22, PALETTE.water, 'left');
    for (let i = 0; i < 5; i += 1) {
      circle(FIELD.width - 190 + i * 26, 26, 8, i < state.water ? PALETTE.water : 'rgba(255,255,255,.18)');
    }
    text(scoreLabel(state.score), FIELD.width - 24, 66, 22, PALETTE.text, 'right');
    // Seed selector, bottom left.
    for (let i = 0; i < CROPS.length; i += 1) {
      const crop = CROPS[i];
      const x = 24 + i * 210;
      const y = FIELD.height - 64;
      context.fillStyle = state.selected === i ? 'rgba(242,201,76,.9)' : 'rgba(14,26,18,.72)';
      roundRect(x, y, 196, 52, 10);
      context.fill();
      context.fillStyle = state.selected === i ? '#22331f' : PALETTE.text;
      context.textAlign = 'left';
      context.textBaseline = 'alphabetic';
      text(`${i + 1} ${crop.name}  $${crop.cost} → $${crop.sell}`, x + 12, y + 33, 19, state.selected === i ? '#22331f' : PALETTE.text, 'left');
    }
    text('Click a plot to plant · water · harvest. Click the pond to refill.', FIELD.width - 24, FIELD.height - 30, 16, PALETTE.muted, 'right');
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(34,51,31,.96)';
    roundRect(x, y, PANEL.width, height, 14);
    context.fill();
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.coin, 'center');
  }

  const TITLE_LINES = [
    'Plant seeds, water them, harvest before the season ends.',
    'Pests eat crops — squash them. Weeds block plots — pull them.',
    'WASD / arrows to walk · mouse to tend the garden · 1/2/3 seeds',
    '',
  ];
  const PAUSED_LINES = ['The garden will wait for you.'];
  const OVER_LINES = ['', '', ''];
  const WIN_LINES = ['', '', ''];

  /** Paint one frame: the garden, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGrass();
    drawPlots(state);
    drawPlayer(state);
    drawFx(state);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[3] = bestLabel(best);
      drawPanel('Sprout Valley', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      OVER_LINES[2] = `Harvested ${state.stats.harvested} · squashed ${state.stats.squashed} · pulled ${state.stats.pulled}`;
      drawPanel('Season over', OVER_LINES, 'Press Space or click to play again');
    } else if (screen === SCREEN_WIN) {
      WIN_LINES[0] = finalLabel(state.score);
      WIN_LINES[1] = bestLabel(best);
      WIN_LINES[2] = `Harvested ${state.stats.harvested} · three seasons complete!`;
      drawPanel('Harvest Festival!', WIN_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
