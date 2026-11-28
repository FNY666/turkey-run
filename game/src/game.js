// The main loop and the state machine: title, run, over. It drives the simulation at a fixed
// step, draws the scene, and handles the input of each state.

import { playBlip, playCaught, playDash, playEscape, playHit, playJump, playLand, playPickup, playSlide, playSpotted, setChaseHeat, startMusic, stopMusic, toggleMute, unlockAudio } from './audio.js';
import { VIEW } from './config.js';
import { attachInput, endFrame, held, justPressed, onClick, onGesture } from './input.js';
import { drawHud, drawScene } from './render.js';
import { drawEnding, drawTitle } from './screens.js';
import { EVENT, Run, STEP } from './world.js';
import { chaseInput } from './shots.js';

/** Where the best score is kept between visits. */
const BEST_KEY = 'dusk-run.best';

/**
 * The clock a staged scene is drawn at.
 *
 * The scene is a fixed picture, so it is drawn at a fixed moment: the clouds
 * drift on the time and the sun sinks on the distance, and a screenshot that
 * changed with the wall clock was not the same picture every time.
 */
const SHOT_CLOCK = 12.5;

/** The states the game is in. */
export const SCREEN = {
  TITLE: 'title',
  PLAY: 'play',
  OVER: 'over',
};

/** The whole game: the canvas, the run, the state. */
export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.run = new Run(1);
    this.screen = SCREEN.TITLE;
    this.time = 0;
    this.accumulator = 0;
    this.last = 0;
    this.best = this.loadBest();
    this.newBest = false;
    this.paused = false;
    this.muted = false;
    this.endedAt = 0;
    this.shot = this.readShot();
    this.shotMode = false;
    this.shotName = '';
    this.shotResult = null;
    attachInput(canvas);
    // The sound needs a gesture from the player: a click or a key.
    onGesture(() => {
      unlockAudio();
      startMusic();
    });
    onClick(() => {
      unlockAudio();
      if (this.screen !== SCREEN.PLAY) this.startRun();
    });
  }

  /** The `?shot=` query the screenshot tool asks for, or an empty string. */
  readShot() {
    try {
      return new URL(window.location.href).searchParams.get('shot') ?? '';
    } catch {
      return '';
    }
  }

  /**
   * The best score, kept between visits.
   *
   * A run you can beat once and then forget is a run you do not play again, and
   * "a reason to run again" is one of the things the competition asks for. The
   * score was kept in memory only, so it was gone the moment the page closed.
   * localStorage can be refused or full, so every read and write is guarded.
   */
  loadBest() {
    try {
      const stored = window.localStorage.getItem(BEST_KEY);
      const value = Number.parseInt(stored ?? '', 10);
      return Number.isFinite(value) && value > 0 ? value : 0;
    } catch {
      return 0;
    }
  }

  /** Keep the best score, so the next visit starts from it. */
  saveBest(value) {
    try {
      window.localStorage.setItem(BEST_KEY, String(value));
    } catch {
      // A refused or full store is not a reason to stop the game.
    }
  }

  /** Start a fresh run. */
  startRun() {
    this.run.reset(Math.floor(this.time * 1000) % 99991 + 7);
    this.screen = SCREEN.PLAY;
    this.newBest = false;
    this.paused = false;
    unlockAudio();
    startMusic();
    playBlip();
  }

  /** The frame: advance the simulation and draw. */
  frame(now) {
    if (!this.last) this.last = now;
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > 0.25) dt = 0.25;
    // A staged scene is a fixed picture, so its clock does not run: the clouds
    // drift on the time and the sun sinks on the distance, and a screenshot
    // that changed with the clock was not the same picture every time.
    if (!this.shotMode) this.time += dt;
    else if (this.time === 0) this.time = SHOT_CLOCK;

    if (this.screen === SCREEN.PLAY && !this.shotMode) {
      this.updatePlay(dt);
    } else {
      this.updateIdle(dt);
    }

    this.draw();
    endFrame();
  }

  /** The run's own state machine: input, simulation, sound. */
  updatePlay(dt) {
    if (justPressed('restart')) {
      this.startRun();
      return;
    }
    if (justPressed('mute')) {
      this.muted = toggleMute();
    }
    if (justPressed('pause')) {
      this.paused = !this.paused;
    }
    if (this.paused) return;

    const input = {
      jump: justPressed('jump') || justPressed('confirm'),
      slide: held('slide'),
      dash: justPressed('dash'),
    };

    // The music rises with the chase: the drums come in as the farmer closes.
    setChaseHeat(1 - Math.max(0, Math.min(1, this.run.gap / 340)));

    // The simulation runs at a fixed step, however fast the browser draws.
    this.accumulator += dt;
    let guard = 0;
    while (this.accumulator >= STEP && guard < 240) {
      this.accumulator -= STEP;
      guard += 1;
      const events = this.run.step(STEP, input);
      input.jump = false;
      input.dash = false;
      this.handleEvents(events);
      // The run is over: the rest of the frame belongs to the ending screen.
      if (this.screen !== SCREEN.PLAY) break;
    }
  }

  /** What each event of the simulation means to the game. */
  handleEvents(events) {
    for (const event of events) {
      if (event.type === EVENT.JUMP) playJump();
      else if (event.type === EVENT.LAND) playLand();
      else if (event.type === EVENT.SLIDE) playSlide();
      else if (event.type === EVENT.DASH) playDash();
      else if (event.type === EVENT.PICKUP) playPickup(event.kind);
      else if (event.type === EVENT.HIT) {
        playHit();
      } else if (event.type === EVENT.SPOTTED) {
        // He has got his eye on the turkey: the sound of being seen, and the word.
        playSpotted();
        this.run.spawnPopup(420, 250, 'SPOTTED!', '#ff8a5c');
      } else if (event.type === EVENT.SEARCHING) {
        // He has lost the turkey and is looking around: the player can breathe.
        playBlip();
        this.run.spawnPopup(420, 250, 'HE LOST YOU', '#9fd48a');
      } else if (event.type === EVENT.STAGE) {
        playSpotted();
      } else if (event.type === EVENT.CAUGHT) {
        playCaught();
        this.finish('caught');
      } else if (event.type === EVENT.ESCAPED) {
        playEscape();
        this.finish('escaped');
      }
    }
  }

  /** The run is over: show the ending, keep the best score. */
  finish(result) {
    this.screen = SCREEN.OVER;
    this.endedAt = this.time;
    const score = Math.floor(this.run.score);
    if (score > this.best) {
      this.best = score;
      this.newBest = true;
      this.saveBest(score);
    }
    stopMusic();
  }

  /** The title screen and the ending screen: the world keeps drifting behind them. */
  updateIdle(dt) {
    // A staged screenshot scene is frozen: the maker wants that exact frame.
    if (this.shotMode) return;
    if (justPressed('mute')) this.muted = toggleMute();
    if (justPressed('restart') || justPressed('jump') || justPressed('confirm')) {
      unlockAudio();
      this.startRun();
    }
    // The scene behind the menu is a real run, played by the autopilot: the title screen
    // is the game already running.
    this.accumulator += dt;
    let guard = 0;
    while (this.accumulator >= STEP && guard < 240) {
      this.accumulator -= STEP;
      guard += 1;
      this.run.step(STEP, chaseInput(this.run));
      this.run.events.length = 0;
      // The menu scene stays in the farmyard: it starts over before the second stage.
      if (this.run.over || this.run.distance > 190) this.run.reset(this.run.seed);
    }
  }

  /** Draw everything. */
  draw() {
    const ctx = this.ctx;
    ctx.save();
    if (this.run.shake > 0) {
      const amount = this.run.shake * 9;
      // The shake is seeded too: an unseeded shake makes the picture depend on
      // the clock, and a screenshot has to be the same picture every time.
      ctx.translate((this.run.random() - 0.5) * amount, (this.run.random() - 0.5) * amount);
    }
    if (this.screen === SCREEN.TITLE) {
      drawTitle(ctx, this.run, this.time, this.best);
    } else if (this.screen === SCREEN.OVER) {
      const result = this.shotMode && this.shotResult ? this.shotResult : this.run.result;
      drawEnding(ctx, this.run, this.time, result, this.best, this.newBest);
    } else {
      drawScene(ctx, this.run, this.time);
      drawHud(ctx, this.run, this.time, this.muted);
    }
    ctx.restore();

    if (this.run.flash > 0) {
      ctx.fillStyle = `rgba(226,98,44,${this.run.flash * 0.28})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (this.run.wipe > 0) {
      const alpha = Math.min(0.55, this.run.wipe * 0.55);
      ctx.fillStyle = `rgba(20,10,22,${alpha})`;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    }
    if (this.screen === SCREEN.PLAY && this.paused) {
      ctx.fillStyle = 'rgba(16,8,20,0.62)';
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      drawTextAt(ctx, 'PAUSED', VIEW.width / 2, VIEW.height / 2 - 34, 52, '#ffe6ae');
      // The menu shows what the player can do, so the pause is a place to look
      // rather than a dead end.
      drawTextAt(ctx, 'ESC to resume   -   R to restart   -   M to mute', VIEW.width / 2, VIEW.height / 2 + 26, 20, '#f6e3c2');
    }
  }
}

/** Draw text at the centre of the screen, used by the pause screen. */
function drawTextAt(ctx, text, x, y, size, colour) {
  ctx.save();
  ctx.font = `bold ${size}px Georgia, "DejaVu Serif", serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20,8,14,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  ctx.restore();
}
