// The entry point of the game: it sets up the canvas, builds the game and runs the loop.
// It also serves the screenshot scenes: with `?shot=start`, `?shot=play` or `?shot=end` in the
// address the game stages that scene instead of waiting for a player, which is how the
// screenshots are taken.

import { Game, SCREEN } from './game.js';
import { SCENES, stageShot } from './shots.js';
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
const params = new URL(window.location.href).searchParams;
const shot = params.get('shot');
if (shot) {
  // A scene may be named (`?shot=play`) or numbered (`?shot=3`, the number of
  // the screenshot in the order they are shipped), so the page the site opens
  // for screenshot n stages screenshot n.
  const wanted = SCENES.find((scene) => scene.shot === shot || scene.file === shot)
    ?? SCENES[Number.parseInt(shot, 10) - 1];
  // The seed and the step count may be asked for too, so a scene can be
  // photographed at a run chosen by measurement and taken again the same way.
  const seed = Number.parseInt(params.get('seed') ?? '', 10);
  const steps = Number.parseInt(params.get('steps') ?? '', 10);
  if (wanted) {
    const staged = stageShot(wanted.shot, game.run, 1 / 60, {
      seed: Number.isFinite(seed) ? seed : wanted.seed,
      steps: Number.isFinite(steps) ? steps : wanted.steps,
    });
    game.screen = staged.screen === 'title' ? SCREEN.TITLE : staged.screen === 'over' ? SCREEN.OVER : SCREEN.PLAY;
    game.shotMode = true;
    game.shotName = wanted.shot;
    game.shotResult = staged.result ?? null;
  }
}

/** The loop. */
function loop(now) {
  game.frame(now);
  // A staged scene is ready once it has been drawn: the smoke test waits for
  // this flag before it takes the frame, so the frame it gets is the scene and
  // not a moment of the loading.
  if (game.shotMode && window.__shotReady !== true) window.__shotReady = true;
  window.requestAnimationFrame(loop);
}

window.requestAnimationFrame(loop);
