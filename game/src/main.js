// The entry point of the game: it sets up the canvas, builds the game and runs the loop.
// It also serves the screenshot scenes: with `?shot=start`, `?shot=play` or `?shot=end` in the
// address the game stages that scene instead of waiting for a player, which is how the
// screenshots are taken.

import { Game, SCREEN } from './game.js';
import { stageShot } from './shots.js';
import { VIEW } from './config.js';

const canvas = document.getElementById('game');

/** Fit the canvas to the window, keeping the 16:9 stage. */
function resize() {
  const ratio = Math.min(window.innerWidth / VIEW.width, window.innerHeight / VIEW.height);
  const width = Math.floor(VIEW.width * ratio);
  const height = Math.floor(VIEW.height * ratio);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
}

window.addEventListener('resize', resize);
resize();

const game = new Game(canvas);

/** Stage a named screenshot scene, if the address asks for one. */
const shot = new URL(window.location.href).searchParams.get('shot');
if (shot) {
  const staged = stageShot(shot, game.run, 1 / 60);
  game.screen = staged.screen === 'title' ? SCREEN.TITLE : staged.screen === 'over' ? SCREEN.OVER : SCREEN.PLAY;
  game.shotMode = true;
  game.shotName = shot;
  game.shotResult = staged.result ?? null;
}

/** The loop. */
function loop(now) {
  game.frame(now);
  window.requestAnimationFrame(loop);
}

window.requestAnimationFrame(loop);
