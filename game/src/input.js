// Keyboard and pointer input. Held keys give a steering vector; one-shot presses (confirm,
// pause, pass, shoot release) are queued as bit flags and taken once by the loop, so a press
// between two frames is never lost and never counted twice. A mouse click on the pitch is a
// pass aimed at that point.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;

const UP = new Set(['ArrowUp', 'KeyW']);
const DOWN = new Set(['ArrowDown', 'KeyS']);
const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM = new Set(['Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);
const PASS = new Set(['KeyX', 'KeyQ']);
const SHOOT = new Set(['Space']);

export function createInput(canvas) {
  const keys = { up: false, down: false, left: false, right: false, shoot: false };
  let actions = 0;
  let shootCharge = 0;
  let click = null;

  window.addEventListener('keydown', (event) => {
    if (UP.has(event.code)) keys.up = true;
    else if (DOWN.has(event.code)) keys.down = true;
    else if (LEFT.has(event.code)) keys.left = true;
    else if (RIGHT.has(event.code)) keys.right = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (PASS.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PASS;
    } else if (SHOOT.has(event.code)) {
      keys.shoot = true;
      if (!event.repeat) shootCharge = 0;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (UP.has(event.code)) keys.up = false;
    else if (DOWN.has(event.code)) keys.down = false;
    else if (LEFT.has(event.code)) keys.left = false;
    else if (RIGHT.has(event.code)) keys.right = false;
    else if (SHOOT.has(event.code)) {
      keys.shoot = false;
      actions |= ACTION_SHOOT;
    }
  });
  // A key released while the tab is hidden never sends keyup: let go of everything on blur.
  window.addEventListener('blur', () => {
    keys.up = keys.down = keys.left = keys.right = keys.shoot = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * 1280;
    const y = ((event.clientY - rect.top) / rect.height) * 720;
    click = { x, y };
    actions |= ACTION_PASS;
  });

  return {
    /** Steering vector, each component -1, 0 or 1, from the held movement keys. */
    move() {
      return {
        x: (keys.right ? 1 : 0) - (keys.left ? 1 : 0),
        y: (keys.down ? 1 : 0) - (keys.up ? 1 : 0),
      };
    },
    /** True while Space is held (shoot charges). */
    shootHeld() {
      return keys.shoot;
    },
    /** Charge 0..1 while Space is held; resets when the shot is taken. */
    charge(dt) {
      if (keys.shoot) shootCharge = Math.min(1, shootCharge + dt / 0.6);
      return shootCharge;
    },
    resetCharge() {
      shootCharge = 0;
    },
    /** The last click point on the pitch (logical coordinates), if any. */
    takeClick() {
      const c = click;
      click = null;
      return c;
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
