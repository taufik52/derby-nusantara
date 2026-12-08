// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_OVER, EVENT_KICK, EVENT_SHOT } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_SHOOT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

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
const audio = createAudio();

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) ?? '';
  } catch {
    return '';
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, value);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best, null, 0);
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

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    audio.unlock();
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.whistle(false);
    announce('Kick off. Garuda Biru versus Macan Merah.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    const s = world.state.score;
    const line = `Best: Garuda ${s[0]} - ${s[1]} Macan`;
    const prevHome = best ? Number.parseInt(best.split(' ')[2] ?? '0', 10) : -1;
    if (s[0] > prevHome) {
      best = line;
      saveBest(line);
    }
    audio.whistle(true);
    announce(`Full time. Garuda ${s[0]}, Macan ${s[1]}.`);
  }

  function handleEvents(events) {
    if (events & EVENT_GOAL) {
      audio.cheer();
      audio.whistle(false);
      const s = world.state.score;
      announce(`Goal! Garuda ${s[0]}, Macan ${s[1]}.`);
    } else if (events & EVENT_SHOT) {
      audio.kick(0.7);
    } else if (events & EVENT_KICK) {
      audio.kick(0.4);
    }
    if (events & EVENT_OVER) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // One queue read per frame: confirm/pause change screens, shoot/pass go to the step.
    const pending = input.takeActions();
    if (pending & ACTION_CONFIRM) {
      audio.unlock();
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (pending & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY) {
      // The click point is taken once per frame and given to the first step.
      const click = input.takeClick();
      let first = true;
      while (accumulator >= STEP) {
        const control = {
          move: input.move(),
          shootHeld: input.shootHeld(),
          charge: input.charge(STEP),
          shootReleased: Boolean(pending & ACTION_SHOOT),
          passPressed: Boolean(pending & ACTION_PASS),
          passTarget: first ? click : null,
        };
        first = false;
        const events = world.step(STEP, control, false);
        handleEvents(events);
        if (screen !== SCREEN_PLAY) break;
        accumulator -= STEP;
      }
      if (screen === SCREEN_PLAY && !input.shootHeld()) input.resetCharge();
    } else {
      accumulator = 0;
      input.takeClick();
    }
    const controlled = screen === SCREEN_PLAY ? world.controlledPlayer() : null;
    const charge = screen === SCREEN_PLAY && world.state.ball.owner === controlled
      ? input.charge(0)
      : 0;
    renderer.draw(world.state, screen, best, controlled, charge);
  }

  // Leaving the tab pauses a running game rather than letting the match run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Derby Nusantara. Press Enter or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
