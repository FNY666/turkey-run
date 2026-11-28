// The screens that sit over the game: the title card and the two endings. They are drawn by
// the same renderer, over a live, slowly moving scene, so the title screen is already the
// game running behind it.

import { PALETTE, STAGES, VIEW } from './config.js';
import { drawPanel, drawScene, drawText } from './render.js';

/** The title card: the game's name, its subtitle and how to play. */
export function drawTitle(ctx, run, time, best) {
  drawScene(ctx, run, time);

  // A dark wash so the words read.
  const wash = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  wash.addColorStop(0, 'rgba(16,8,20,0.72)');
  wash.addColorStop(0.55, 'rgba(16,8,20,0.5)');
  wash.addColorStop(1, 'rgba(16,8,20,0.75)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  // The title.
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 88px Georgia, "DejaVu Serif", serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(20,8,14,0.92)';
  ctx.strokeText('DUSK RUN', VIEW.width / 2, 168);
  const gradient = ctx.createLinearGradient(0, 108, 0, 224);
  gradient.addColorStop(0, '#ffe6ae');
  gradient.addColorStop(0.5, '#f2a54a');
  gradient.addColorStop(1, '#e2622c');
  ctx.fillStyle = gradient;
  ctx.fillText('DUSK RUN', VIEW.width / 2, 168);
  ctx.restore();

  drawText(ctx, 'A TURKEY ESCAPE', VIEW.width / 2, 224, 26, '#f6e3c2');

  // The pitch.
  drawText(ctx, 'The farmer is coming with a carving knife.', VIEW.width / 2, 276, 20, '#e8d6b0');
  drawText(ctx, 'Run from the yard to the kitchen road and get away.', VIEW.width / 2, 306, 20, '#e8d6b0');

  // The how-to-play card.
  drawPanel(ctx, 320, 350, 640, 244, 0.6);
  drawText(ctx, 'HOW TO PLAY', 640, 380, 20, PALETTE.amber);
  const rows = [
    ['SPACE  /  UP', 'jump the hay bales, branches and knives'],
    ['DOWN  /  S', 'slide under the carving knives and the oven'],
    ['SHIFT', 'dash - smash through the scarecrows'],
    ['M', 'mute the sound'],
  ];
  // Hiding is not a key -- it is running into a haystack -- so it is a note under
  // the key rows, not a row in the key column: a key column that names a key that
  // does not exist reads as a control the game is missing.
  const notes = [
    'Run into a haystack or a pumpkin patch to hide and lose the farmer.',
    'The cornfield hides you too, until the farmer is right on top of you.',
    'He searches when he loses you, and he corners you when he finds you again.',
  ];
  rows.forEach(([key, what], index) => {
    const y = 412 + index * 25;
    drawText(ctx, key, 356, y, 17, '#f2a54a', 'left', '"DejaVu Sans", sans-serif');
    drawText(ctx, what, 528, y, 17, '#e8d6b0', 'left', '"DejaVu Sans", sans-serif');
  });
  notes.forEach((note, index) => {
    drawText(ctx, note, 640, 522 + index * 21, 14, 'rgba(246,227,194,0.72)', 'center', '"DejaVu Sans", sans-serif');
  });

  // The stages the run passes through.
  STAGES.forEach((stage, index) => {
    const x = 320 + index * 220 + 110;
    drawText(ctx, `${index + 1}. ${stage.name}`, x, 600, 14, 'rgba(246,227,194,0.8)', 'center', '"DejaVu Sans", sans-serif');
  });

  // The prompt.
  const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  drawText(ctx, 'PRESS SPACE TO RUN', VIEW.width / 2, 648, 30, '#ffe6ae');
  ctx.restore();
  if (best > 0) drawText(ctx, `BEST ${best}`, VIEW.width / 2, 686, 18, 'rgba(246,227,194,0.8)');
}

/** The ending: caught by the farmer, or away in the dark. */
export function drawEnding(ctx, run, time, result, best, isNewBest) {
  drawScene(ctx, run, time);

  const wash = ctx.createRadialGradient(VIEW.width / 2, VIEW.height / 2, 120, VIEW.width / 2, VIEW.height / 2, 760);
  wash.addColorStop(0, result === 'escaped' ? 'rgba(18,10,26,0.3)' : 'rgba(40,8,10,0.34)');
  wash.addColorStop(1, result === 'escaped' ? 'rgba(10,6,18,0.72)' : 'rgba(16,4,6,0.76)');
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  const title = result === 'escaped' ? 'YOU GOT AWAY!' : 'CAUGHT!';
  const colour = result === 'escaped' ? '#ffe6ae' : '#e2622c';
  drawText(ctx, title, VIEW.width / 2, 190, 76, colour);
  const line = result === 'escaped'
    ? 'The turkey made it to the woods. Dinner is cancelled.'
    : run.lastCause === 'farmer'
      ? 'The farmer caught the turkey. The oven is warm.'
      : 'The turkey ran out of luck. The oven is warm.';
  drawText(ctx, line, VIEW.width / 2, 246, 22, '#e8d6b0');

  // The score card, off to the right so the caught pair stays in view.
  drawPanel(ctx, 700, 300, 460, 210, 0.68);
  drawText(ctx, 'FINAL SCORE', 930, 332, 18, '#f6e3c2');
  drawText(ctx, String(Math.floor(run.score)), 930, 376, 52, PALETTE.amber);
  const rows = [
    ['Distance', `${Math.floor(run.distance)} m`],
    ['Corn gathered', `${run.stat.corn}`],
    ['Golden corn', `${run.stat.golden}`],
    ['Feathers found', `${run.stat.feathers}`],
    ['Times spotted', `${run.stat.spotted}`],
  ];
  rows.forEach(([label, value], index) => {
    const y = 418 + index * 21;
    drawText(ctx, label, 740, y, 16, '#e8d6b0', 'left', '"DejaVu Sans", sans-serif');
    drawText(ctx, value, 1120, y, 16, '#f6e3c2', 'right', '"DejaVu Sans", sans-serif');
  });

  if (isNewBest) drawText(ctx, 'NEW BEST!', 930, 532, 24, '#ffe6ae');
  else if (best > 0) drawText(ctx, `BEST ${best}`, 930, 532, 20, 'rgba(246,227,194,0.8)');

  const pulse = 0.75 + Math.sin(time * 3.4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  drawText(ctx, 'PRESS SPACE TO RUN AGAIN', VIEW.width / 2, 592, 26, '#ffe6ae');
  ctx.restore();
  drawText(ctx, 'R restarts    M mutes', VIEW.width / 2, 640, 16, 'rgba(246,227,194,0.65)');
}
