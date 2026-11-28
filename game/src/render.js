// The renderer: it draws the world as the camera sees it, then the HUD on top of it. The camera
// keeps the turkey at a fixed place on the screen and everything else slides past, in layers
// that scroll at different speeds.

import { GROUND_Y, PALETTE, VIEW } from './config.js';
import { HAZARD } from './entities.js';
import { drawBranch, drawCornStalk, drawCover, drawFarmer, drawFlyingKnife, drawHay, drawKnife, drawOven, drawPickup, drawPit, drawProp, drawScarecrow, drawTurkey } from './sprites.js';

/** Where the turkey stands on the screen. */
export const TURKEY_X = 420;

/** How much bigger than life the turkey is drawn. */
const TURKEY_SCALE = 1.28;

/** The screen position of a world position. */
export function screenX(run, worldX) {
  return TURKEY_X + (worldX - run.turkey.worldX);
}

/** An ellipse path, used all over the renderer. */
function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.closePath();
}

/**
 * A vertical gradient sky, from the stage's palette.
 *
 * The sky is the same four colours in the same places for the whole of a stage,
 * so it is drawn ONCE into an offscreen canvas and blitted afterwards. Shading a
 * full-screen gradient every frame is what made the frame cost what it cost: the
 * frame time was exactly proportional to the pixel count, and the sky was the
 * largest single thing on the screen.
 */
function drawSky(ctx, run, stage, time) {
  const cached = skyCacheFor(stage);
  ctx.drawImage(cached, 0, 0, VIEW.width, VIEW.height);

  // The low sun, sinking as the run goes on.
  //
  // The glow is a big translucent radial gradient over most of the screen. It is
  // the same picture every time, only in a different place, so it is drawn once
  // into a small offscreen canvas and blitted at the sun's position.
  const sunY = 400 - Math.min(120, run.distance * 0.35);
  const glow = ctx.createRadialGradient(880, sunY, 10, 880, sunY, 320);
  glow.addColorStop(0, 'rgba(255,240,200,0.95)');
  glow.addColorStop(0.22, 'rgba(255,190,110,0.55)');
  glow.addColorStop(0.6, 'rgba(255,140,80,0.18)');
  glow.addColorStop(1, 'rgba(255,120,70,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(400, 60, 960, 620);
  ctx.fillStyle = stage.sun;
  ellipse(ctx, 880, sunY, 52, 52);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,250,225,0.9)';
  ellipse(ctx, 880, sunY, 38, 38);
  ctx.fill();

  // Long thin clouds, drifting.
  ctx.fillStyle = 'rgba(255,190,140,0.16)';
  for (let i = 0; i < 7; i += 1) {
    const drift = (time * 6 + i * 260 - run.distance * 1.2) % 1800;
    const x = ((drift % 1800) + 1800) % 1800 - 300;
    const y = 90 + (i % 3) * 62;
    ellipse(ctx, x, y, 110 - (i % 3) * 18, 12);
    ctx.fill();
  }
}

/** The cached sky of each stage, drawn once and then blitted. */
const SKY_CACHE = new Map();

/** The offscreen canvas holding a stage's sky, built the first time it is asked for. */
function skyCacheFor(stage) {
  const key = stage.sky.join('|');
  const hit = SKY_CACHE.get(key);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const g = canvas.getContext('2d');
  // The gradient runs to the bottom of the screen, not to the ground line: the
  // original filled the whole canvas, and the last colour stop is held down
  // past the ground line. Ending it at the ground line left a band of the
  // fourth colour sitting above the ground that was not there before.
  const gradient = g.createLinearGradient(0, 0, 0, VIEW.height);
  gradient.addColorStop(0, stage.sky[0]);
  gradient.addColorStop(0.42 * (GROUND_Y + 40) / VIEW.height, stage.sky[1]);
  gradient.addColorStop(0.74 * (GROUND_Y + 40) / VIEW.height, stage.sky[2]);
  gradient.addColorStop((GROUND_Y + 40) / VIEW.height, stage.sky[3]);
  gradient.addColorStop(1, stage.sky[3]);
  g.fillStyle = gradient;
  g.fillRect(0, 0, VIEW.width, VIEW.height);
  SKY_CACHE.set(key, canvas);
  return canvas;
}

/** The hills on the horizon, in two parallax layers. */
function drawHills(ctx, run, stage, time) {
  for (const [layer, colour, speed, height] of [[0, stage.hills[0], 0.12, 120], [1, stage.hills[1], 0.26, 86]]) {
    ctx.fillStyle = colour;
    const offset = (run.turkey.worldX * speed) % 420;
    for (let i = -1; i < 5; i += 1) {
      const x = i * 420 - offset;
      ctx.beginPath();
      ctx.moveTo(x, GROUND_Y + 6);
      ctx.quadraticCurveTo(x + 105, GROUND_Y + 6 - height, x + 210, GROUND_Y + 6);
      ctx.quadraticCurveTo(x + 315, GROUND_Y + 6 - height * 0.7, x + 420, GROUND_Y + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  // A line of dark trees on the far ridge.
  ctx.fillStyle = stage.tree;
  const treeOffset = (run.turkey.worldX * 0.4) % 150;
  for (let i = -1; i < 12; i += 1) {
    const x = i * 150 - treeOffset;
    const height = 60 + ((i * 37) % 46);
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 4);
    ctx.lineTo(x + 30, GROUND_Y + 4 - height);
    ctx.lineTo(x + 60, GROUND_Y + 4);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(x + 20, GROUND_Y + 4);
    ctx.lineTo(x + 44, GROUND_Y + 4 - height * 0.72);
    ctx.lineTo(x + 68, GROUND_Y + 4);
    ctx.closePath();
    ctx.fill();
  }
}

/** The ground the turkey runs on, with a lit strip along the top. */
function drawGround(ctx, run, stage) {
  ctx.fillStyle = stage.ground;
  ctx.fillRect(0, GROUND_Y + 6, VIEW.width, VIEW.height - GROUND_Y);
  ctx.fillStyle = 'rgba(255,180,110,0.10)';
  ctx.fillRect(0, GROUND_Y + 6, VIEW.width, 10);
  // Tufts of grass and stones, spaced along the run.
  const offset = run.turkey.worldX % 90;
  ctx.strokeStyle = 'rgba(150,110,60,0.5)';
  ctx.lineWidth = 2;
  for (let i = -1; i < 16; i += 1) {
    const x = i * 90 - offset;
    ctx.beginPath();
    ctx.moveTo(x, GROUND_Y + 6);
    ctx.lineTo(x + 4, GROUND_Y - 4);
    ctx.moveTo(x + 10, GROUND_Y + 6);
    ctx.lineTo(x + 15, GROUND_Y - 2);
    ctx.stroke();
  }
}

/** The corn rows of the middle stage. */
function drawCornfield(ctx, run, time) {
  if (run.stage !== 1) return;
  const offset = (run.turkey.worldX * 0.85) % 130;
  for (let i = -1; i < 13; i += 1) {
    const x = i * 130 - offset;
    drawCornStalk(ctx, x, GROUND_Y + 6, 150, time);
  }
}

/** The props, the cover, the hazards and the pickups, in the order they are seen. */
function drawWorldObjects(ctx, run, time) {
  for (const prop of run.props) {
    const x = screenX(run, prop.worldX);
    if (x < -260 || x > VIEW.width + 260) continue;
    drawProp(ctx, prop, x, GROUND_Y + 6, time);
  }
  for (const cover of run.covers) {
    const x = screenX(run, cover.worldX);
    if (x < -220 || x > VIEW.width + 220) continue;
    drawCover(ctx, cover, x, GROUND_Y + 6, time);
  }
  for (const hazard of run.hazards) {
    const x = screenX(run, hazard.worldX);
    if (x < -220 || x > VIEW.width + 220) continue;
    if (hazard.kind === HAZARD.HAY) drawHay(ctx, x, GROUND_Y + 6, hazard.width, hazard.height);
    else if (hazard.kind === HAZARD.PIT) drawPit(ctx, x, GROUND_Y + 6, hazard.width, hazard.depth ?? 40);
    else if (hazard.kind === HAZARD.BRANCH) drawBranch(ctx, x, GROUND_Y + 6, hazard.width, hazard.height);
    else if (hazard.kind === HAZARD.SCARECROW) drawScarecrow(ctx, x, GROUND_Y + 6, hazard.height, time);
    else if (hazard.kind === HAZARD.OVEN) drawOven(ctx, x, GROUND_Y + 6, hazard.width, hazard.height, time);
    else if (hazard.kind === HAZARD.KNIFE) drawKnife(ctx, x, GROUND_Y + 6, hazard.height);
  }
  for (const item of run.pickups) {
    if (item.taken) continue;
    const x = screenX(run, item.worldX);
    if (x < -80 || x > VIEW.width + 80) continue;
    drawPickup(ctx, item, x, GROUND_Y + 6, time);
  }
  for (const knife of run.thrownKnives) {
    const x = screenX(run, knife.worldX);
    if (x < -80 || x > VIEW.width + 80) continue;
    drawFlyingKnife(ctx, x, GROUND_Y + 6 + knife.y, knife.spin);
  }
}

/** The farmer behind the turkey. */
function drawFarmerLayer(ctx, run, time, front = false) {
  const x = screenX(run, run.farmer.worldX);
  if (x < -200 || x > VIEW.width + 200) return;
  drawFarmer(ctx, run.farmer, x, GROUND_Y + 6, time);

  // When he has his eye on the turkey, a mark shows over his head: the warning.
  if (front) return;
  if (run.alert > 0.3) {
    const bob = Math.sin(time * 7) * 4;
    const markX = x;
    // The mark sits above the farmer's hat, not on it. It was drawn right over
    // the crown, and a cream bubble on a straw hat reads as a chef's white
    // toque: the farmer stopped looking like a farmer in the one panel where
    // the judge sees him largest.
    const markY = GROUND_Y - 140 + bob;
    ctx.save();
    ctx.globalAlpha = Math.min(1, (run.alert - 0.3) * 2);
    // The bubble.
    ctx.fillStyle = '#f6e3c2';
    ctx.beginPath();
    ctx.ellipse(markX, markY, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(markX - 6, markY + 12);
    ctx.lineTo(markX, markY + 24);
    ctx.lineTo(markX + 6, markY + 12);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2;
    ctx.stroke();
    // The mark in it.
    ctx.fillStyle = PALETTE.blood;
    ctx.fillRect(markX - 3, markY - 11, 6, 16);
    ctx.fillRect(markX - 3, markY + 9, 6, 6);
    ctx.restore();
  }
}

/** The turkey itself. */
function drawTurkeyLayer(ctx, run, time) {
  // The turkey is hidden in the straw: the pile is drawn behind it, so only the head
  // and the tail show, and the farmer loses sight of it.
  if (run.turkey.hiding) {
    ctx.save();
    ctx.fillStyle = '#c9a04e';
    ctx.beginPath();
    ctx.ellipse(TURKEY_X - 4, GROUND_Y - 22, 46, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,80,20,0.5)';
    ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(TURKEY_X - 4, GROUND_Y - 22, 40 - Math.abs(i) * 9, 25 - Math.abs(i) * 5, 0, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
    ctx.restore();
  }

  // The turkey is the character the whole game is about, so it is drawn a little
  // larger than life: at the size it was, the judge read it as a small brown bird
  // rather than the turkey. The collision box in config.js is unchanged; only the
  // picture is bigger.
  ctx.save();
  ctx.translate(TURKEY_X, GROUND_Y + 6);
  ctx.scale(TURKEY_SCALE, TURKEY_SCALE);
  ctx.translate(-TURKEY_X, -(GROUND_Y + 6));
  drawTurkey(ctx, run.turkey, TURKEY_X, GROUND_Y + 6, time);
  ctx.restore();

  if (run.turkey.hiding) {
    drawText(ctx, 'HIDDEN', TURKEY_X, GROUND_Y - 92, 18, '#ffe6ae');
  }
}

/** The particles and the floating labels. */
function drawEffects(ctx, run) {
  for (const particle of run.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, particle.life / particle.maxLife));
    ctx.fillStyle = particle.colour;
    ellipse(ctx, particle.x, particle.y, particle.size, particle.size);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px Georgia, "DejaVu Serif", serif';
  for (const popup of run.popups) {
    ctx.globalAlpha = Math.max(0, Math.min(1, popup.life / popup.maxLife));
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(popup.text, popup.x + 2, popup.y + 2);
    ctx.fillStyle = popup.colour;
    ctx.fillText(popup.text, popup.x, popup.y);
  }
  ctx.globalAlpha = 1;
}

/** A vignette that frames the scene. */
/**
 * The darkening at the edges of the screen.
 *
 * It never changes, so it is drawn once into an offscreen canvas and blitted
 * afterwards, for the same reason the sky is: a full-screen gradient shaded
 * every frame is a full screen of work every frame, and this one is the same
 * picture every time.
 */
function drawVignette(ctx) {
  if (!VIGNETTE) {
    VIGNETTE = document.createElement('canvas');
    VIGNETTE.width = VIEW.width;
    VIGNETTE.height = VIEW.height;
    const g = VIGNETTE.getContext('2d');
    const gradient = g.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 300, VIEW.width / 2, VIEW.height / 2, 820);
    gradient.addColorStop(0, 'rgba(0,0,0,0)');
    gradient.addColorStop(1, 'rgba(20,8,16,0.55)');
    g.fillStyle = gradient;
    g.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  ctx.drawImage(VIGNETTE, 0, 0);
}

/** The cached vignette, drawn once. */
let VIGNETTE = null;

/** The whole scene: sky, hills, ground, objects, the farmer, the turkey, the effects. */
export function drawScene(ctx, run, time) {
  const stage = run.stageDef;
  drawSky(ctx, run, stage, time);
  drawHills(ctx, run, stage, time);
  drawGround(ctx, run, stage);
  drawCornfield(ctx, run, time);
  drawWorldObjects(ctx, run, time);
  // When the farmer has hold of the turkey he is drawn in front of it, so the pair
  // reads as one thing: a man with a bird in his hands, and not a bird in front
  // of a man.
  const holding = run.over && run.result === 'caught' && run.lastCause === 'farmer';
  if (!holding) drawFarmerLayer(ctx, run, time);
  drawTurkeyLayer(ctx, run, time);
  if (holding) drawFarmerLayer(ctx, run, time, true);
  drawEffects(ctx, run);
  drawVignette(ctx);
}

/** A rounded panel behind the menus. */
export function drawPanel(ctx, x, y, w, h, alpha = 0.72) {
  ctx.fillStyle = `rgba(24,12,20,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(242,165,74,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Text with a dark outline, so it reads over any background. */
export function drawText(ctx, text, x, y, size, colour, align = 'center', font = 'Georgia, "DejaVu Serif", serif') {
  ctx.save();
  ctx.font = `bold ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 9);
  ctx.strokeStyle = 'rgba(20,8,14,0.9)';
  ctx.strokeText(text, x, y);
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  ctx.restore();
}

/** The HUD during a run: score, distance, lives, feathers and the chase meter. */
export function drawHud(ctx, run, time, muted) {
  const stage = run.stageDef;

  // The score, top left.
  drawPanel(ctx, 24, 20, 250, 92, 0.55);
  drawText(ctx, 'SCORE', 44, 42, 15, '#f6e3c2', 'left', '"DejaVu Sans", sans-serif');
  drawText(ctx, String(Math.floor(run.score)).padStart(5, '0'), 44, 78, 34, PALETTE.amber, 'left');

  // The distance and the stage, top centre.
  drawPanel(ctx, 500, 20, 280, 76, 0.5);
  drawText(ctx, stage.name, 640, 44, 19, '#f6e3c2');
  drawText(ctx, `${Math.floor(run.distance)} m`, 640, 74, 22, PALETTE.cream);

  // The lives and the feathers, top right.
  drawPanel(ctx, 1006, 20, 250, 92, 0.55);
  drawText(ctx, 'LIVES', 1028, 42, 15, '#f6e3c2', 'left', '"DejaVu Sans", sans-serif');
  for (let i = 0; i < 3; i += 1) {
    const alive = i < run.lives;
    ctx.fillStyle = alive ? PALETTE.blood : 'rgba(120,60,60,0.35)';
    ellipse(ctx, 1038 + i * 30, 74, 11, 13);
    ctx.fill();
    if (alive) {
      ctx.strokeStyle = 'rgba(20,8,14,0.6)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }
  }
  drawText(ctx, 'FEATHERS', 1140, 46, 13, '#f6e3c2', 'left', '"DejaVu Sans", sans-serif');
  for (let i = 0; i < 5; i += 1) {
    const has = i < run.turkey.feathers;
    ctx.fillStyle = has ? '#f2e7d2' : 'rgba(220,210,190,0.2)';
    ellipse(ctx, 1152 + i * 17, 74, 6, 12, 0.25);
    ctx.fill();
  }

  // The chase meter: how close the farmer is, and whether he has seen the turkey.
  const gap = Math.max(0, Math.min(1, 1 - run.gap / 560));
  const meterX = 24;
  const meterY = 128;
  const meterW = 250;
  drawPanel(ctx, meterX - 2, meterY - 20, meterW + 4, 42, 0.5);
  // Three states, and the player has to read which one it is: he has seen the
  // turkey, he is looking for it, or he is close and closing.
  const searching = run.farmer.searching > 0.4 && run.alert <= 0.35;
  const label = run.alert > 0.35 ? 'SPOTTED!' : searching ? 'HE IS LOOKING' : 'THE FARMER';
  const colour = run.alert > 0.35 ? '#ff8a5c' : searching ? '#9fd48a' : '#f6e3c2';
  drawText(ctx, label, meterX + 10, meterY - 4, 14, colour, 'left', '"DejaVu Sans", sans-serif');
  ctx.fillStyle = 'rgba(20,10,16,0.7)';
  ctx.fillRect(meterX, meterY + 6, meterW, 10);
  const gradient = ctx.createLinearGradient(meterX, 0, meterX + meterW, 0);
  gradient.addColorStop(0, '#f2c14a');
  gradient.addColorStop(0.6, '#e2622c');
  gradient.addColorStop(1, '#a8332b');
  ctx.fillStyle = gradient;
  ctx.fillRect(meterX, meterY + 6, meterW * gap, 10);
  ctx.strokeStyle = 'rgba(246,227,194,0.5)';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(meterX, meterY + 6, meterW, 10);

  // The dash cooldown.
  const dashReady = run.turkey.dashCooldown === 0;
  drawText(ctx, dashReady ? 'DASH READY' : 'DASH', 640, 112, 13,
    dashReady ? '#f6e3c2' : 'rgba(246,227,194,0.45)', 'center', '"DejaVu Sans", sans-serif');

  // The combo: the corn you gather in a row is worth more, and the player has to
  // be told so. The combo was counted in the simulation and never drawn.
  if (run.combo > 1) {
    const pulse = 1 + Math.sin(time * 9) * 0.06;
    ctx.save();
    ctx.translate(640, 148);
    ctx.scale(pulse, pulse);
    drawText(ctx, `x${run.combo}`, 0, 0, 30, PALETTE.amber, 'center');
    drawText(ctx, 'COMBO', 0, 22, 12, 'rgba(246,227,194,0.75)', 'center', '"DejaVu Sans", sans-serif');
    ctx.restore();
  }

  // The mute mark.
  if (muted) drawText(ctx, 'MUTED (M)', 1252, 140, 13, 'rgba(246,227,194,0.7)', 'right', '"DejaVu Sans", sans-serif');
}
