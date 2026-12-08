// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the real rules
// forward from a fresh world for a fixed number of steps, with both teams driven by the
// game's own AI, so the frame is what a real match looks like and the same seed always
// gives the same frame.
import { STEP } from './config.js';
import { EVENT_GOAL } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const PLAY_SECONDS = 40;
const GOAL_LIMIT_SECONDS = 110;
const END_LIMIT_SECONDS = 200;

const IDLE_CONTROL = {
  move: { x: 0, y: 0 },
  shootHeld: false,
  charge: 0,
  shootReleased: false,
  passPressed: false,
  passTarget: null,
};

function simulate(world, seconds) {
  const steps = Math.floor(seconds / STEP);
  let events = 0;
  for (let i = 0; i < steps; i += 1) {
    events |= world.step(STEP, IDLE_CONTROL, true);
    if (world.state.phase === 'over') break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, play, goal or end; any other name is start) and
 * return the screen to draw over it and the best result to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    simulate(world, PLAY_SECONDS);
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'goal') {
    let events = 0;
    let seconds = 0;
    while (seconds < GOAL_LIMIT_SECONDS && !(events & EVENT_GOAL)) {
      events |= world.step(STEP, IDLE_CONTROL, true);
      seconds += STEP;
      if (world.state.phase === 'over') break;
    }
    if (!(events & EVENT_GOAL)) {
      // Force the moment: put the ball on the doorstep of the away goal, rolling in.
      const s = world.state;
      s.ball.owner = null;
      s.ball.x = 1150;
      s.ball.y = 392;
      s.ball.vx = 520;
      s.ball.vy = 0;
      for (let i = 0; i < 30; i += 1) {
        events |= world.step(STEP, IDLE_CONTROL, true);
        if (events & EVENT_GOAL) break;
      }
    }
    // A few frames into the celebration, so the banner is up and the score has changed.
    for (let i = 0; i < 24; i += 1) world.step(STEP, IDLE_CONTROL, true);
    return { screen: SCREEN_PLAY, best: '' };
  }
  if (name === 'end') {
    simulate(world, END_LIMIT_SECONDS);
    return { screen: SCREEN_OVER, best: '' };
  }
  return { screen: SCREEN_TITLE, best: '' };
}
