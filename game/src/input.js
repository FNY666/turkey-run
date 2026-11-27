// Keyboard and mouse: what the player pressed, and what the game asks the player to press.
// The game reads `pressed` for a single frame (jump, dash, restart) and `held` for a key kept
// down (slide).

import { KEY_ACTIONS } from './config.js';

const HELD = new Set();

/** Keys that fired during this frame; cleared by the game loop after it reads them. */
const pressed = new Set();

/** What the mouse did this frame. */
const pointer = { x: 0, y: 0, clicked: false, held: false };

/** Callbacks the screens register, so a click on the canvas can start the game. */
const clickHandlers = [];

/** Callbacks run on the first key the player presses: the sound needs a gesture to start. */
const gestureHandlers = [];

/** True once the player has done something that lets the browser make sound. */
let gestured = false;

/** True when the given action's key is held down. */
export function held(action) {
  for (const code of HELD) {
    if (KEY_ACTIONS[code] === action) return true;
  }
  return false;
}

/** True when the action was pressed during this frame. */
export function justPressed(action) {
  for (const code of pressed) {
    if (KEY_ACTIONS[code] === action) return true;
  }
  return false;
}

/** The mouse position in canvas pixels, and whether it was clicked this frame. */
export function mouse() {
  return pointer;
}

/** Register a function to run when the player clicks or taps anywhere. */
export function onClick(handler) {
  clickHandlers.push(handler);
}

/** Register a function to run on the player's first key press. */
export function onGesture(handler) {
  gestureHandlers.push(handler);
}

/** Run the gesture handlers, once. */
function fireGesture() {
  if (gestured) return;
  gestured = true;
  for (const handler of gestureHandlers) handler();
}

/** Clear the single-frame inputs. Called once at the end of every frame. */
export function endFrame() {
  pressed.clear();
  pointer.clicked = false;
}

/**
 * Listen to the window. `canvas` is used to map a mouse position onto the stage's pixels, so
 * the game's own buttons work whatever size the window is.
 */
export function attachInput(canvas) {
  window.addEventListener('keydown', (event) => {
    const action = KEY_ACTIONS[event.code];
    if (action) {
      fireGesture();
      if (!HELD.has(event.code)) pressed.add(event.code);
      HELD.add(event.code);
      event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    HELD.delete(event.code);
  });

  window.addEventListener('blur', () => {
    HELD.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    const width = rect.width;
    const height = rect.height;
    pointer.x = ((event.clientX - rect.left) / Math.max(1, width)) * 1280;
    pointer.y = ((event.clientY - rect.top) / Math.max(1, height)) * 720;
    pointer.held = true;
  });

  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    fireGesture();
    pointer.clicked = true;
    for (const handler of clickHandlers) handler(pointer.x, pointer.y);
  });

  canvas.addEventListener('mouseup', () => {
    pointer.held = false;
  });

  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    fireGesture();
    pointer.clicked = true;
    for (const handler of clickHandlers) handler(pointer.x, pointer.y);
  }, { passive: false });
}
