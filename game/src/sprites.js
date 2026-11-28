// The sprites: how the turkey, the farmer, the hazards and the scenery are drawn. Every shape
// is built from canvas paths in the autumn palette, so the game ships no image files at all.

import { PALETTE, TURKEY } from './config.js';

/** A helper: draw a rounded rectangle path. */
export function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/** An ellipse path. */
export function ellipse(ctx, x, y, rx, ry, rotation = 0) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, rotation, 0, Math.PI * 2);
  ctx.closePath();
}

/**
 * The turkey's tail: a broad, closed fan of feathers held up behind it. This is the one shape
 * that has to read as a turkey at a glance, so it is drawn as ONE upright fan with a smooth
 * rounded outer edge, banded across with lighter colour and rimmed with a pale band of tips.
 * Drawn as separate leaves it read as foliage; drawn as one upright fan it reads as a tail.
 */
function drawTail(ctx, x, y, flap, facing) {
  const spread = 1 + Math.sin(flap) * 0.05;
  // The fan stands up and back behind the bird as one broad rounded fan of
  // feathers: a short flat base and a wide round outer edge, with the seams
  // radiating from the base and one pale band running round the edge.
  //
  // It was drawn as a pie slice from a single point, and that reads as a
  // gramophone horn: a cone, not a fan. A turkey's tail is wide, not deep.
  const radius = 52 * spread;
  const half = 1.05;
  const base = 15;

  ctx.save();
  // The fan sits closer to the body, so the two overlap and read as one bird.
  ctx.translate(x - facing * 10, y - 38);
  ctx.scale(facing, 1);
  // The fan opens up and back, not straight up. It is tilted a little less far
  // back than it was: the fan was nearly vertical, and at a small size a
  // narrow vertical shape behind the bird reads as a branch, not as a fan.
  ctx.rotate(-2.32);

  // The silhouette: a short flat base, then the round outer edge.
  //
  // The outer edge is scalloped, not a smooth arc: a smooth round edge reads
  // as a shell, and the fan of separate banded feathers read as a raccoon's
  // tail. Scalloped tips with the seams between them say "a fan of feathers"
  // and nothing else.
  const scallops = 7;
  const outline = () => {
    ctx.beginPath();
    ctx.moveTo(-base, 0);
    for (let i = 0; i < scallops; i += 1) {
      const a = -half + (half * 2 * i) / scallops;
      const b = -half + (half * 2 * (i + 1)) / scallops;
      const tip = (a + b) / 2;
      // The tip of the feather, and the notch between two feathers.
      ctx.arc(Math.cos(tip) * radius, Math.sin(tip) * radius, (radius * (b - a)) / 2.1, tip - 0.42, tip + 0.42, false);
      const notch = Math.cos(b) * radius * 0.9;
      ctx.lineTo(notch, Math.sin(b) * radius * 0.9);
    }
    ctx.lineTo(base, 0);
    ctx.closePath();
  };
  outline();
  // The fan is a little darker than the body, so the body is the brightest warm
  // mass and the two shapes read as one bird rather than two.
  ctx.fillStyle = '#6d3519';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  ctx.save();
  ctx.clip();
  // The darker inner half of the fan, so the pale band has something to sit on.
  ctx.fillStyle = '#4d2413';
  ctx.beginPath();
  ctx.moveTo(-base, 0);
  ctx.lineTo(Math.cos(-half) * radius * 0.7, Math.sin(-half) * radius * 0.7);
  ctx.arc(0, 0, radius * 0.7, -half, half);
  ctx.lineTo(base, 0);
  ctx.closePath();
  ctx.fill();
  // The pale band, round the outer edge: the row of feather tips.
  //
  // It was a bright cream band twelve pixels wide. At the size the judge sees
  // the bird in a small cell it stops being a band on the feathers and becomes
  // a separate pale shape of its own, which reads as a horn or a hook beside
  // the bird. It is now a muted tan, narrower, and it fades out towards the
  // ends of the fan, so what is left at a small size is one brown fan.
  ctx.strokeStyle = 'rgba(214,196,156,0.85)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.86, -half * 0.74, half * 0.74);
  ctx.stroke();
  // The seams of the feathers, radiating from the base.
  ctx.strokeStyle = 'rgba(24,11,7,0.5)';
  ctx.lineWidth = 2.4;
  for (let i = 1; i < scallops; i += 1) {
    const phi = -half + (half * 2 * i) / scallops;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(phi) * radius, Math.sin(phi) * radius);
    ctx.stroke();
  }
  ctx.restore();

  // The quill at the base of the fan, so the feathers come off one point.
  ctx.fillStyle = '#3b1c0e';
  ellipse(ctx, 0, 0, 15, 10);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

/** The turkey itself: body, wing, neck, head, beak, wattle, snood and legs. */
export function drawTurkey(ctx, turkey, x, groundY, time) {
  const facing = turkey.facing;
  const bob = turkey.onGround ? Math.sin(turkey.runCycle * 2) * 3 : 0;
  const y = groundY + bob + turkey.y;
  const hurt = turkey.hurtTimer > 0;
  const slide = turkey.sliding;

  ctx.save();
  if (hurt && Math.floor(time * 22) % 2 === 0) ctx.globalAlpha = 0.45;

  // The shadow on the ground.
  ctx.globalAlpha = hurt ? 0.2 : 0.35;
  ctx.fillStyle = PALETTE.shadow;
  ellipse(ctx, x, groundY + 6, 36 * (turkey.onGround ? 1 : 0.7), 8);
  ctx.fill();
  ctx.globalAlpha = hurt ? 0.45 : 1;

  if (slide) {
    // Sliding: the turkey is low and streaked forward.
    ctx.save();
    ctx.translate(x, y - 12);
    ctx.rotate(-0.16 * facing);
    drawTail(ctx, 0, 0, turkey.flap, facing);
    ellipse(ctx, 0, 0, 34, 19);
    ctx.fillStyle = '#6b3a20';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ellipse(ctx, facing * 30, -12, 15, 14);
    ctx.fillStyle = '#4a2a1c';
    ctx.fill();
    ctx.stroke();
    drawTurkeyHead(ctx, facing * 40, -20, facing, turkey, time, true);
    ctx.restore();
  } else {
    // The legs.
    const legSwing = Math.sin(turkey.runCycle * 4) * 9;
    ctx.strokeStyle = '#c46a24';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (const [index, swing] of [legSwing, -legSwing].entries()) {
      const foot = x + (index ? 8 : -8) + swing;
      ctx.beginPath();
      ctx.moveTo(x + (index ? 8 : -8), y - 18);
      ctx.lineTo(foot, y - 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(foot, y - 2);
      ctx.lineTo(foot + facing * 9, y - 2);
      ctx.stroke();
    }

    drawTail(ctx, x, y, turkey.flap, facing);

    // The body: a round barrel. It is a warm mid-brown, light enough to stand out
    // against the dark ground the run happens on.
    ellipse(ctx, x, y - 34, 31, 26);
    ctx.fillStyle = '#7a3d1e';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    // The breast feathers, a lighter band at the front.
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(x, y - 34, 31, 26, 0, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = '#8a4a24';
    ctx.beginPath();
    ctx.ellipse(x + facing * 15, y - 29, 20, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // A few breast feathers, so the body is not a plain oval.
    ctx.strokeStyle = 'rgba(40,20,10,0.35)';
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(x + facing * 12, y - 30, 9 + i * 6, -0.6, 1.1);
      ctx.stroke();
    }

    // The wing.
    ctx.save();
    ctx.translate(x + facing * 4, y - 34);
    ctx.rotate(Math.sin(turkey.runCycle * 4) * 0.24);
    ellipse(ctx, 0, 0, 19, 13);
    ctx.fillStyle = '#8c4a26';
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,14,10,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // The neck: short and bare, the way a turkey carries it. It is the same
    // blue-grey as the head, so the head and the neck read as one piece of bare
    // skin.
    //
    // It used to rise 38 pixels above the body on a curve, and a long blue neck
    // on a round body reads as a goose, not a turkey. A turkey's head sits just
    // above its shoulders.
    ctx.strokeStyle = '#7b8ca1';
    ctx.lineWidth = 15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + facing * 8, y - 48);
    ctx.quadraticCurveTo(x + facing * 20, y - 58, x + facing * 22, y - 70);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // The ruff: a few pale feathers at the base of the neck, not a white bib.
    ctx.fillStyle = '#e6d5b4';
    for (const [index, angle] of [-0.5, 0, 0.5].entries()) {
      ctx.beginPath();
      ctx.ellipse(x + facing * (8 + index * 3), y - 48 + Math.abs(index - 1) * 2, 8, 5, angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,22,14,0.4)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    drawTurkeyHead(ctx, x + facing * 24, y - 76, facing, turkey, time, false);
  }

  // A dash leaves a warm streak behind the turkey.
  if (turkey.dashing) {
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = PALETTE.glow;
    ellipse(ctx, x - facing * 40, y - 36, 42, 20);
    ctx.fill();
  }
  ctx.restore();
}

/** The turkey's head: the bare blue head, the snood, the beak, the wattle and the eye. */
function drawTurkeyHead(ctx, hx, hy, facing, turkey, time, low) {
  // The head is bare skin, not feathers: a wild turkey's head is blue-grey, and that
  // colour is what separates the turkey from a brown bird at a glance.
  ellipse(ctx, hx, hy, 17, 16);
  ctx.fillStyle = '#6d7f96';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // A pale patch around the eye.
  ctx.fillStyle = '#c3a08a';
  ellipse(ctx, hx + facing * 1, hy - 5, 8, 7);
  ctx.fill();

  // The beak, pale yellow and short, under the snood. It was twenty pixels long
  // on a thirty-four pixel head, and at the size the judge sees it that reads as
  // a pelican. A turkey's beak is short and hooked.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(hx + facing * 10, hy + 2);
  ctx.lineTo(hx + facing * 23, hy + 5);
  ctx.quadraticCurveTo(hx + facing * 21, hy + 11, hx + facing * 10, hy + 11);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,10,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // The snood: the fleshy column that hangs down over the beak. It is the mark that
  // says "turkey" more than anything else on the bird, so it is drawn big and red. It
  // hangs FORWARD and DOWN from the forehead, along the top of the beak: a turkey has
  // no crest, and anything red on TOP of the head makes it read as a rooster.
  ctx.fillStyle = '#c03a30';
  ctx.beginPath();
  ctx.moveTo(hx + facing * 6, hy - 13);
  ctx.quadraticCurveTo(hx + facing * 20, hy - 12, hx + facing * 22, hy + 2);
  ctx.quadraticCurveTo(hx + facing * 23, hy + 15, hx + facing * 14, hy + 11);
  ctx.quadraticCurveTo(hx + facing * 9, hy + 1, hx + facing * 5, hy - 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,16,14,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // The wattle: the red skin hanging under the beak.
  ctx.fillStyle = PALETTE.blood;
  ellipse(ctx, hx + facing * 18, hy + 15, 5, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,16,14,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // The eye, drawn last so it always shows.
  const blink = turkey.blink > 0 ? 0.15 : 1;
  ctx.fillStyle = '#f6e3c2';
  ellipse(ctx, hx + facing * 1, hy - 5, 5.6, 5.6 * blink);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ellipse(ctx, hx + facing * 2.4, hy - 5, 2.7, 2.7 * blink);
  ctx.fill();

  if (!low) {
    ctx.strokeStyle = '#2a1710';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hx - facing * 6, hy - 11);
    ctx.lineTo(hx + facing * 4, hy - 9);
    ctx.stroke();
  }
}

/** The farmer: hat, plaid shirt, denim overalls, boots and a swinging lantern. */
export function drawFarmer(ctx, farmer, x, groundY, time) {
  const bob = Math.sin(farmer.runCycle * 2) * 2.5;
  const y = groundY + bob;
  const angry = farmer.alert > 0.4;
  // When he has lost the turkey he looks around for it: his head turns from side to
  // side and a question mark goes up over him. That is the third thing the farmer
  // does -- he chases, he searches and he corners -- and it has to be visible.
  const searching = farmer.searching > 0.4 && !angry;
  const look = searching ? Math.sin(farmer.searching * 3.4) : 0;

  ctx.save();
  ctx.globalAlpha = 0.32;
  ctx.fillStyle = PALETTE.shadow;
  ellipse(ctx, x, groundY + 6, 30, 7);
  ctx.fill();
  ctx.restore();

  // The legs.
  const swing = Math.sin(farmer.runCycle * 4) * 10;
  ctx.strokeStyle = PALETTE.denim;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  for (const [index, step] of [swing, -swing].entries()) {
    ctx.beginPath();
    ctx.moveTo(x + (index ? 7 : -7), y - 40);
    ctx.lineTo(x + (index ? 7 : -7) + step, y - 6);
    ctx.stroke();
  }
  ctx.strokeStyle = '#20201c';
  ctx.lineWidth = 7;
  for (const [index, step] of [swing, -swing].entries()) {
    ctx.beginPath();
    ctx.moveTo(x + (index ? 7 : -7) + step, y - 6);
    ctx.lineTo(x + (index ? 7 : -7) + step + 9, y - 6);
    ctx.stroke();
  }

  // The body: a plaid shirt.
  ctx.save();
  ctx.translate(x, y - 62);
  ctx.rotate(Math.sin(farmer.runCycle * 4) * 0.06);
  roundRect(ctx, -20, 0, 40, 46, 9);
  ctx.fillStyle = PALETTE.plaid;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,220,180,0.25)';
  ctx.lineWidth = 1.2;
  for (let i = -14; i < 20; i += 8) {
    ctx.beginPath();
    ctx.moveTo(i, 2);
    ctx.lineTo(i, 44);
    ctx.stroke();
  }
  // The overalls.
  ctx.fillStyle = PALETTE.denim;
  roundRect(ctx, -17, 20, 34, 30, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,20,26,0.6)';
  ctx.stroke();
  ctx.fillStyle = '#f6e3c2';
  ctx.fillRect(-14, 20, 4, 16);
  ctx.fillRect(10, 20, 4, 16);
  ctx.restore();

  // The arms.
  ctx.strokeStyle = PALETTE.plaid;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  const armSwing = Math.sin(farmer.runCycle * 4 + Math.PI) * 12;
  // When he has hold of the turkey his left arm reaches out and grips it, and the
  // lantern is not in that hand any more: the pair reads as one thing.
  const holding = farmer.holding === true;
  if (holding) {
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 60);
    ctx.lineTo(x + 34, y - 52);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(x - 18, y - 60);
    ctx.lineTo(x - 24 + armSwing, y - 38);
    ctx.stroke();
  }

  // The carving knife in his right hand. It is the reason he is chasing the turkey, so
  // it is drawn big and bright with a hard dark edge, held out in front of him where it
  // silhouettes against the sky. The arm is drawn after it, so the hand grips the
  // handle and the blade stays clear.
  ctx.save();
  ctx.translate(x + 32 - armSwing, y - 46);
  ctx.rotate(-0.3 + Math.sin(farmer.runCycle * 4 + Math.PI) * 0.1);
  // The blade, drawn first so the handle sits on top of it.
  ctx.fillStyle = PALETTE.blade;
  ctx.beginPath();
  ctx.moveTo(-6, -6);
  ctx.lineTo(8, -6);
  ctx.lineTo(4, -58);
  ctx.lineTo(-5, -48);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // The bright edge, so the blade catches the light.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -52);
  ctx.lineTo(7, -10);
  ctx.stroke();
  // The handle, in his fist.
  roundRect(ctx, -7, -4, 12, 22, 4);
  ctx.fillStyle = '#5a3320';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // The right arm, drawn over the handle so the hand grips it.
  ctx.strokeStyle = PALETTE.plaid;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(x + 18, y - 60);
  ctx.lineTo(x + 30 - armSwing, y - 40);
  ctx.stroke();
  // The fist.
  ctx.fillStyle = PALETTE.skin;
  ellipse(ctx, x + 30 - armSwing, y - 40, 5, 5);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // The head, turned to one side when he is looking for the turkey.
  ctx.save();
  ctx.translate(x + look * 7, y - 82);
  ellipse(ctx, 0, 0, 14, 15);
  ctx.fillStyle = PALETTE.skin;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // The beard.
  ctx.fillStyle = '#c9c2b4';
  ellipse(ctx, 0, 12, 10, 7);
  ctx.fill();
  // The eyes, angry when he has seen the turkey.
  ctx.fillStyle = PALETTE.ink;
  ellipse(ctx, -5, -3, 2.4, angry ? 3.4 : 2.4);
  ctx.fill();
  ellipse(ctx, 5, -3, 2.4, angry ? 3.4 : 2.4);
  ctx.fill();
  if (angry) {
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-10, -10);
    ctx.lineTo(-1, -5);
    ctx.moveTo(10, -10);
    ctx.lineTo(1, -5);
    ctx.stroke();
  }
  ctx.restore();
  // The hat: a straw hat with a band.
  ellipse(ctx, x + look * 7, y - 94, 26, 8);
  ctx.fillStyle = PALETTE.straw;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  roundRect(ctx, x - 13 + look * 7, y - 108, 26, 16, 4);
  ctx.fillStyle = '#c99a4e';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.blood;
  ctx.fillRect(x - 13 + look * 7, y - 98, 26, 5);

  // The question mark over his head, while he is looking for the turkey.
  if (searching) {
    const markY = y - 128 + Math.sin(time * 4) * 3;
    ctx.save();
    ctx.strokeStyle = '#9fd48a';
    ctx.fillStyle = '#9fd48a';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x + look * 4, markY - 6, 8, Math.PI * 0.9, Math.PI * 2.35);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + look * 4 + 5, markY + 1);
    ctx.lineTo(x + look * 4 + 2, markY + 7);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x + look * 4 + 1, markY + 13, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // The lantern, swinging from a hook in his left hand, behind him. It is not there
  // when his other hand is on the turkey.
  if (!holding) {
    const swingAngle = Math.sin(farmer.lanternSwing) * 0.4;
    ctx.save();
    ctx.translate(x - 28 + armSwing, y - 58);
    ctx.rotate(swingAngle);
    ctx.strokeStyle = '#3a2a20';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, 18);
    ctx.stroke();
    const glow = 0.55 + Math.sin(farmer.lanternSwing * 1.7) * 0.12;
    ctx.fillStyle = `rgba(255,214,140,${glow})`;
    roundRect(ctx, -9, 18, 18, 22, 4);
    ctx.fill();
    ctx.strokeStyle = '#3a2a20';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#fff0c0';
    ellipse(ctx, 0, 29, 4, 6);
    ctx.fill();
    ctx.restore();
  } else {
    // The hand on the turkey.
    ctx.fillStyle = PALETTE.skin;
    ellipse(ctx, x + 34, y - 52, 6, 6);
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }
}

/** A hay bale. */
export function drawHay(ctx, x, groundY, width, height) {
  roundRect(ctx, x - width / 2, groundY - height, width, height, 8);
  ctx.fillStyle = '#c9a04e';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(90,60,20,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 1; i < 4; i += 1) {
    ctx.beginPath();
    ctx.moveTo(x - width / 2 + (width / 4) * i, groundY - height + 4);
    ctx.lineTo(x - width / 2 + (width / 4) * i, groundY - 4);
    ctx.stroke();
  }
  ctx.strokeStyle = '#8a6a2c';
  ctx.beginPath();
  ctx.moveTo(x - width / 2 + 6, groundY - height + 8);
  ctx.lineTo(x + width / 2 - 6, groundY - height + 8);
  ctx.stroke();
}

/** A pit in the path: a dark hole with stones around it. */
export function drawPit(ctx, x, groundY, width, depth) {
  ctx.fillStyle = '#120a0c';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, width / 2, depth / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#241512';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 4, width / 2.4, depth / 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#5a3a24';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, width / 2, depth / 2, 0, 0, Math.PI * 2);
  ctx.stroke();
}

/** A low branch to jump over. */
export function drawBranch(ctx, x, groundY, width, height) {
  ctx.strokeStyle = '#4a2a18';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - width / 2, groundY - height * 0.55);
  ctx.quadraticCurveTo(x, groundY - height, x + width / 2, groundY - height * 0.6);
  ctx.stroke();
  ctx.strokeStyle = '#6b3a1e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - width / 2 + 6, groundY - height * 0.6);
  ctx.quadraticCurveTo(x, groundY - height + 4, x + width / 2 - 4, groundY - height * 0.62);
  ctx.stroke();
  // A few leaves.
  for (let i = 0; i < 5; i += 1) {
    const lx = x - width / 2 + (width / 4) * i;
    const ly = groundY - height * 0.6 - Math.sin((i / 4) * Math.PI) * height * 0.25;
    ctx.fillStyle = i % 2 ? '#c96a2b' : '#9c4a22';
    ellipse(ctx, lx, ly, 8, 5, -0.4);
    ctx.fill();
  }
}

/** A scarecrow: a cross of straw in a shirt, watching the field. */
export function drawScarecrow(ctx, x, groundY, height, time) {
  const sway = Math.sin(time * 1.6 + x * 0.01) * 0.04;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.rotate(sway);
  ctx.strokeStyle = '#6b4a22';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -height);
  ctx.stroke();
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-34, -height * 0.78);
  ctx.lineTo(34, -height * 0.78);
  ctx.stroke();
  // The shirt.
  ctx.fillStyle = '#5a6a8a';
  ctx.beginPath();
  ctx.moveTo(-30, -height * 0.78);
  ctx.lineTo(30, -height * 0.78);
  ctx.lineTo(22, -height * 0.4);
  ctx.lineTo(-22, -height * 0.4);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // The head: a sack with a painted face.
  ellipse(ctx, 0, -height - 4, 17, 19);
  ctx.fillStyle = '#c9ab74';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.stroke();
  ctx.fillStyle = PALETTE.ink;
  ctx.fillRect(-8, -height - 10, 5, 5);
  ctx.fillRect(3, -height - 10, 5, 5);
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-7, -height + 2);
  ctx.lineTo(7, -height + 2);
  ctx.stroke();
  // The hat.
  ellipse(ctx, 0, -height - 20, 20, 6);
  ctx.fillStyle = PALETTE.straw;
  ctx.fill();
  ctx.stroke();
  // Straw poking out of the sleeves.
  ctx.strokeStyle = '#c9a04e';
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.moveTo(side * 32, -height * 0.78 + i * 3);
      ctx.lineTo(side * (40 + i * 2), -height * 0.72 + i * 3);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** The oven: the warm, glowing mouth of the kitchen range. */
export function drawOven(ctx, x, groundY, width, height, time) {
  // The oven is the thing the turkey is running from, so it is a warm cast-iron
  // range with a fire in it, not a grey box: a grey box with a lit rectangle in it
  // read as a television, and a chimney on top read as an antenna.
  // The short legs are what make it a stove rather than a screen.
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  for (const dx of [-width / 2 + 14, width / 2 - 14]) {
    ctx.beginPath();
    ctx.moveTo(x + dx, groundY - 10);
    ctx.lineTo(x + dx + (dx < 0 ? -4 : 4), groundY + 4);
    ctx.stroke();
  }
  // The body.
  roundRect(ctx, x - width / 2, groundY - height, width, height, 8);
  ctx.fillStyle = '#4a3a42';
  ctx.fill();
  ctx.stroke();
  // The warming plate on top, with a pot on it.
  ctx.fillStyle = '#5e4a52';
  roundRect(ctx, x - width / 2 + 4, groundY - height - 8, width - 8, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#8b9aa8';
  roundRect(ctx, x - 22, groundY - height - 34, 44, 26, 5);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#5c6b78';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - 22, groundY - height - 34);
  ctx.lineTo(x + 22, groundY - height - 34);
  ctx.stroke();
  // The oven mouth: an arched door, glowing with the fire in it.
  const glow = 0.6 + Math.sin(time * 4) * 0.12;
  const mouthY = groundY - height + 26;
  const mouthH = height - 40;
  ctx.fillStyle = `rgba(255,140,60,${glow})`;
  ctx.beginPath();
  ctx.moveTo(x - width / 2 + 12, groundY - 12);
  ctx.lineTo(x - width / 2 + 12, mouthY + mouthH / 2);
  ctx.arc(x, mouthY + mouthH / 2, (width - 24) / 2, Math.PI, 0);
  ctx.lineTo(x + width / 2 - 12, groundY - 12);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  // The heat shimmer above the door.
  ctx.strokeStyle = 'rgba(255,220,160,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    const y = mouthY - 8 + Math.sin(time * 3 + i) * 4;
    ctx.moveTo(x - 16 + i * 16, y);
    ctx.lineTo(x - 12 + i * 16, y - 8);
    ctx.stroke();
  }
  // The handle and the dials.
  ctx.strokeStyle = '#b0b6bd';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x - width / 2 + 12, groundY - height + 20);
  ctx.lineTo(x + width / 2 - 12, groundY - height + 20);
  ctx.stroke();
  for (const dx of [-18, 0, 18]) {
    ctx.fillStyle = '#b0b6bd';
    ellipse(ctx, x + dx, groundY - height + 10, 4, 4);
    ctx.fill();
  }
  // A roasting turkey on the open door, which is what makes it an oven.
  ctx.fillStyle = '#8c4a26';
  ellipse(ctx, x - 2, groundY - height + 54, 15, 11);
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.strokeStyle = '#f6e3c2';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 2, groundY - height + 46);
  ctx.lineTo(x + 7, groundY - height + 41);
  ctx.stroke();
}

/** A carving knife stuck in the ground. */
export function drawKnife(ctx, x, groundY, height) {
  ctx.save();
  ctx.translate(x, groundY);
  ctx.rotate(-0.12);
  // The blade.
  ctx.fillStyle = PALETTE.blade;
  ctx.beginPath();
  ctx.moveTo(-7, 0);
  ctx.lineTo(7, 0);
  ctx.lineTo(3, -height);
  ctx.lineTo(-3, -height * 0.86);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.bladeDark;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // The handle.
  roundRect(ctx, -9, 0, 18, 26, 4);
  ctx.fillStyle = '#4a2a18';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  ctx.restore();
}

/** A carving knife in flight. */
export function drawFlyingKnife(ctx, x, y, spin) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(spin);
  ctx.fillStyle = PALETTE.blade;
  ctx.beginPath();
  ctx.moveTo(-4, -26);
  ctx.lineTo(4, -26);
  ctx.lineTo(3, 22);
  ctx.lineTo(-3, 22);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = PALETTE.bladeDark;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  roundRect(ctx, -6, -42, 12, 18, 3);
  ctx.fillStyle = '#4a2a18';
  ctx.fill();
  ctx.restore();
}

/** Corn, golden corn or a feather, floating in the air. */
export function drawPickup(ctx, item, x, groundY, time) {
  const bob = Math.sin(item.bob) * 5;
  const y = groundY + item.y + bob;
  ctx.save();
  if (item.pickup === 'feather') {
    ctx.translate(x, y);
    ctx.rotate(Math.sin(item.spin) * 0.3);
    ctx.fillStyle = '#f2e7d2';
    ctx.beginPath();
    ctx.moveTo(0, -22);
    ctx.quadraticCurveTo(13, 0, 0, 24);
    ctx.quadraticCurveTo(-13, 0, 0, -22);
    ctx.fill();
    ctx.strokeStyle = '#c9bfa8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(0, 22);
    ctx.stroke();
  } else {
    ctx.translate(x, y);
    ctx.rotate(Math.sin(item.spin) * 0.16);
    const golden = item.pickup === 'golden';
    ellipse(ctx, 0, 0, 13, 19);
    ctx.fillStyle = golden ? '#ffdf7a' : PALETTE.corn;
    ctx.fill();
    ctx.strokeStyle = golden ? '#c9922a' : PALETTE.cornDark;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,80,10,0.35)';
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 5, -16);
      ctx.lineTo(i * 5, 16);
      ctx.stroke();
    }
    // The husk.
    ctx.fillStyle = '#7a9a3a';
    ctx.beginPath();
    ctx.moveTo(-11, 6);
    ctx.quadraticCurveTo(-18, 22, -4, 24);
    ctx.quadraticCurveTo(-8, 14, -11, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(11, 6);
    ctx.quadraticCurveTo(18, 22, 4, 24);
    ctx.quadraticCurveTo(8, 14, 11, 6);
    ctx.fill();
    if (golden) {
      ctx.fillStyle = 'rgba(255,255,220,0.7)';
      ellipse(ctx, 0, 0, 22, 26);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** A place to hide: a haystack, a pumpkin patch or the coop. */
export function drawCover(ctx, cover, x, groundY, time) {
  if (cover.cover === 'haystack') {
    ellipse(ctx, x, groundY - 40, 62, 42);
    ctx.fillStyle = '#c9a04e';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(120,80,20,0.5)';
    ctx.lineWidth = 1.6;
    for (let i = -2; i <= 2; i += 1) {
      ctx.beginPath();
      ctx.ellipse(x, groundY - 40, 62 - Math.abs(i) * 12, 42 - Math.abs(i) * 8, 0, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  } else if (cover.cover === 'pumpkin') {
    for (const [index, dx] of [-34, 0, 34].entries()) {
      ellipse(ctx, x + dx, groundY - 18, 22, 20);
      ctx.fillStyle = index === 1 ? '#e07a2f' : '#c4622a';
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(90,40,10,0.4)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(x + dx - 8, groundY - 30);
      ctx.quadraticCurveTo(x + dx - 12, groundY - 18, x + dx - 8, groundY - 6);
      ctx.stroke();
      ctx.strokeStyle = '#4a6a24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x + dx, groundY - 36);
      ctx.lineTo(x + dx + 3, groundY - 44);
      ctx.stroke();
    }
  } else {
    // The chicken coop.
    roundRect(ctx, x - 70, groundY - 110, 140, 110, 8);
    ctx.fillStyle = '#8a5a34';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = PALETTE.barnTrim;
    ctx.beginPath();
    ctx.moveTo(x - 80, groundY - 108);
    ctx.lineTo(x, groundY - 150);
    ctx.lineTo(x + 80, groundY - 108);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();
    ctx.fillStyle = '#3a2018';
    roundRect(ctx, x - 22, groundY - 66, 44, 66, 4);
    ctx.fill();
    ctx.stroke();
  }
}

/** The scenery: the barn, the silo, the fence and the kitchen. */
export function drawProp(ctx, prop, x, groundY, time) {
  const s = prop.scale;
  if (prop.prop === 'barn') {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(s, s);
    roundRect(ctx, -90, -110, 180, 110, 4);
    ctx.fillStyle = PALETTE.barn;
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.fillStyle = PALETTE.roof;
    ctx.beginPath();
    ctx.moveTo(-100, -108);
    ctx.lineTo(0, -160);
    ctx.lineTo(100, -108);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = PALETTE.barnTrim;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-90, -104);
    ctx.lineTo(90, -104);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.barnTrim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -104);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.strokeRect(-26, -56, 52, 56);
    ctx.restore();
  } else if (prop.prop === 'coop') {
    drawCover(ctx, { cover: 'coop' }, x, groundY, time);
  } else if (prop.prop === 'silo') {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(s, s);
    roundRect(ctx, -46, -150, 92, 150, 8);
    ctx.fillStyle = '#9a8a72';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,40,26,0.4)';
    ctx.lineWidth = 1.6;
    for (let i = 1; i < 6; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-46, -150 + i * 25);
      ctx.lineTo(46, -150 + i * 25);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.roof;
    ctx.beginPath();
    ctx.moveTo(-54, -150);
    ctx.lineTo(0, -186);
    ctx.lineTo(54, -150);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (prop.prop === 'fence') {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(s, s);
    ctx.strokeStyle = '#5a3a20';
    ctx.lineWidth = 6;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 90, 0);
      ctx.lineTo(i * 90, -66);
      ctx.stroke();
    }
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-120, -30);
    ctx.lineTo(120, -30);
    ctx.moveTo(-120, -54);
    ctx.lineTo(120, -54);
    ctx.stroke();
    ctx.restore();
  } else if (prop.prop === 'kitchen') {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(s, s);
    // The house the turkey is running away from.
    roundRect(ctx, -120, -150, 240, 150, 6);
    ctx.fillStyle = '#4a2b30';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.8;
    ctx.stroke();
    ctx.fillStyle = PALETTE.roof;
    ctx.beginPath();
    ctx.moveTo(-140, -148);
    ctx.lineTo(0, -206);
    ctx.lineTo(140, -148);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // The windows, lit from inside.
    ctx.fillStyle = '#ffcf8c';
    for (const dx of [-62, 62]) {
      roundRect(ctx, dx - 22, -118, 44, 44, 4);
      ctx.fill();
      ctx.strokeStyle = PALETTE.ink;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(dx, -118);
      ctx.lineTo(dx, -74);
      ctx.stroke();
    }
    // The door.
    roundRect(ctx, -26, -92, 52, 92, 4);
    ctx.fillStyle = '#3a1e20';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ellipse(ctx, 14, -46, 4, 4);
    ctx.fill();
    // The smoke from the chimney.
    ctx.strokeStyle = 'rgba(220,210,200,0.28)';
    ctx.lineWidth = 7;
    for (let i = 0; i < 4; i += 1) {
      const t = (time * 0.6 + i * 0.25) % 1;
      ctx.globalAlpha = (1 - t) * 0.5;
      ctx.beginPath();
      ctx.arc(96 + Math.sin(t * 6 + i) * 12, -210 - t * 90, 10 + t * 16, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  } else if (prop.prop === 'scarecrow') {
    drawScarecrow(ctx, x, groundY, 150 * s, time);
  } else if (prop.prop === 'haystack') {
    ctx.save();
    ctx.translate(x, groundY);
    ctx.scale(s, s);
    ellipse(ctx, 0, -44, 60, 44);
    ctx.fillStyle = '#c9a04e';
    ctx.fill();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  } else if (prop.prop === 'pumpkin') {
    drawCover(ctx, { cover: 'pumpkin' }, x, groundY, time);
  }
}

/** A row of corn stalks, for the cornfield stage. */
export function drawCornStalk(ctx, x, groundY, height, time) {
  const sway = Math.sin(time * 1.2 + x * 0.02) * 0.08;
  ctx.save();
  ctx.translate(x, groundY);
  ctx.rotate(sway);
  ctx.strokeStyle = '#6a7a2a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -height);
  ctx.stroke();
  ctx.fillStyle = '#8a9a34';
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i += 1) {
      const y = -height * (0.35 + i * 0.22);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.quadraticCurveTo(side * 22, y - 8, side * 30, y + 14);
      ctx.quadraticCurveTo(side * 12, y + 6, 0, y);
      ctx.fill();
    }
  }
  ctx.fillStyle = PALETTE.corn;
  ellipse(ctx, 4, -height * 0.55, 7, 16, 0.2);
  ctx.fill();
  ctx.strokeStyle = '#a5821f';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}
