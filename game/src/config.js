// Every tuning number and colour in one place. The playfield is a fixed 1280x720 logical
// area; the renderer scales it to the window, so no rule below depends on the screen size.
// Derby Nusantara: 5v5 top-down street soccer, Garuda Biru (blue, left, human) vs
// Macan Merah (red, right, AI). One match lasts 120 real seconds, shown as 0' to 90'.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** Seconds of real play in one match; the clock shows 0'..90' across it. */
export const MATCH_SECONDS = 120;

/** The pitch rectangle (inside the HUD bar and the touchline margin). */
export const PITCH = { x0: 70, y0: 96, x1: 1210, y1: 688 };
export const GOAL = { halfHeight: 70, depth: 26 };
export const GOAL_Y0 = 320;
export const GOAL_Y1 = 460;

export const PLAYER = {
  radius: 14,
  speed: 252,
  keeperSpeed: 208,
  carrySpeed: 232,
  accel: 2400,
};

export const BALL = {
  radius: 9,
  friction: 0.55,
  maxSpeed: 900,
  shootSpeed: 640,
  passSpeed: 400,
  dribbleGap: 22,
};

export const TEAM_HOME = {
  name: 'GARUDA',
  full: 'Garuda Biru',
  colour: '#2f7fe0',
  dark: '#1c4f96',
  light: '#7db4f2',
  attacksRight: true,
};
export const TEAM_AWAY = {
  name: 'MACAN',
  full: 'Macan Merah',
  colour: '#e0402f',
  dark: '#96221a',
  light: '#f28b7d',
  attacksRight: false,
};

/** Formation slots: [role, x, y] in pitch coordinates, home team attacking right. */
export const FORMATION = [
  ['GK', 116, 392],
  ['DF', 300, 250],
  ['DF', 300, 534],
  ['MF', 520, 392],
  ['FW', 700, 392],
];

export const PALETTE = {
  backdrop: '#0d1f14',
  pitchA: '#2f9e4f',
  pitchB: '#2a8f47',
  line: '#eef6ee',
  hud: '#10231a',
  hudLine: '#1e4630',
  text: '#f2f7f2',
  muted: '#a8c4ae',
  gold: '#f2c94c',
  ball: '#f8faf8',
  banner: '#f2c94c',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'derby-nusantara.best';
