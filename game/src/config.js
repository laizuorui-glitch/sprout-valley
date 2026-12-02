// Sprout Valley — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One season lasts this long; reach the season's coin target before it ends. */
export const SEASON_LEN = 150;

/** Coin targets per season (season 1, 2, 3). Finish season 3 to win. */
export const SEASON_TARGETS = [60, 150, 260];

export const START_COINS = 20;
export const WATER_MAX = 5;

export const PLAYER = { radius: 16, speed: 330 };

export const GRID = {
  cols: 8,
  rows: 4,
  x: 120,
  y: 150,
  plotW: 110,
  plotH: 90,
  gapX: 12,
  gapY: 12,
};

/** The pond the watering can refills from (click it, or stand near it and press E). */
export const POND = { x: 1085, y: 140, w: 150, h: 170 };

/** Seeds: cost to plant, seconds to grow (while watered), coins on harvest. */
export const CROPS = [
  { key: 'carrot', name: 'Carrot', cost: 3, grow: 11, sell: 7, leaf: '#7ec850', fruit: '#ff8c42' },
  { key: 'tomato', name: 'Tomato', cost: 5, grow: 16, sell: 12, leaf: '#4da34d', fruit: '#e63946' },
  { key: 'sunflower', name: 'Sunflower', cost: 8, grow: 24, sell: 20, leaf: '#5a9e4b', fruit: '#f4c542' },
];

/** Seconds of moisture a watering gives a plot; dry plots stop growing. */
export const MOISTURE_TIME = 22;

export const PEST = {
  /** Seconds between pest arrivals; each season gets faster. */
  interval: 8,
  perSeason: 1.2,
  /** Seconds a pest eats before the crop dies. */
  killTime: 14,
  eatRate: 0.02,
};

export const WEED = { interval: 10, perSeason: 1.0 };

/** How many particles / floating texts can exist at once; pools are allocated once. */
export const POOL_SIZE = 96;

export const PALETTE = {
  backdrop: '#0e1a12',
  grass: '#69a84f',
  grassDark: '#5a9244',
  path: '#c9b18a',
  soil: '#7a5230',
  soilWet: '#5d3d22',
  soilEdge: '#4a2f1a',
  pond: '#4fa8c9',
  pondEdge: '#2f7ea6',
  player: '#ffd166',
  playerHat: '#e07b39',
  panel: '#22331f',
  text: '#f4f1e4',
  muted: '#b9c4a8',
  coin: '#f2c94c',
  water: '#59b7e8',
  pest: '#3d2b1f',
  weed: '#2f7d32',
  sun: '#ffd94d',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sprout-valley.best';
