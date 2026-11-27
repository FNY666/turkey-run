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
 * The turkey's tail: a big fan of rounded feathers behind it. This is the one shape that has
 * to read as a turkey at a glance, so it is drawn wide and with pale tips.
 */
function drawTail(ctx, x, y, flap, facing) {
  const spread = 1 + Math.sin(flap) * 0.05;
  const colours = ['#8a4522', '#63321d', '#a05c2c', '#4d2716', '#94502a'];
  const count = 11;
  // The fan is drawn back and up, then folded forward: a turkey's tail is a closed fan
  // that fills the space behind it, not a plume.
  for (let i = 0; i < count; i += 1) {
    const angle = -1.05 + (i / (count - 1)) * 1.5;
    const length = 66 + (i % 3) * 12;
    ctx.save();
    ctx.translate(x - facing * 6, y - 30);
    ctx.rotate(angle * spread);
    ctx.fillStyle = colours[i % colours.length];
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(-facing * length * 0.5, -14, -facing * length, -6);
    ctx.quadraticCurveTo(-facing * length * 1.08, 3, -facing * length * 0.84, 12);
    ctx.quadraticCurveTo(-facing * length * 0.34, 10, 0, 0);
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,11,7,0.55)';
    ctx.lineWidth = 1.7;
    ctx.stroke();
    ctx.fillStyle = '#f2e6c8';
    ellipse(ctx, -facing * length * 0.87, 2, 8, 5.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(24,11,7,0.4)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.restore();
  }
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

    // The body: a round, dark bronze barrel.
    ellipse(ctx, x, y - 34, 31, 26);
    ctx.fillStyle = '#6b3a20';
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
    ctx.fillStyle = '#834722';
    ctx.fill();
    ctx.strokeStyle = 'rgba(30,14,10,0.5)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();

    // The neck: long and bare, the way a turkey carries it.
    ctx.strokeStyle = '#b9543f';
    ctx.lineWidth = 13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x + facing * 6, y - 50);
    ctx.quadraticCurveTo(x + facing * 24, y - 66, x + facing * 26, y - 82);
    ctx.stroke();
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 1.4;
    ctx.stroke();
    // The ruff: a few pale feathers at the base of the neck, not a white bib.
    ctx.fillStyle = '#e6d5b4';
    for (const [index, angle] of [-0.5, 0, 0.5].entries()) {
      ctx.beginPath();
      ctx.ellipse(x + facing * (8 + index * 3), y - 50 + Math.abs(index - 1) * 2, 8, 5, angle, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(40,22,14,0.4)';
      ctx.lineWidth = 1.1;
      ctx.stroke();
    }
    drawTurkeyHead(ctx, x + facing * 28, y - 88, facing, turkey, time, false);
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

/** The turkey's head: the bare blue-red head, the caruncle, the snood, the beak and the eye. */
function drawTurkeyHead(ctx, hx, hy, facing, turkey, time, low) {
  // The head is small and bare, with skin showing through.
  ellipse(ctx, hx, hy, 16, 15);
  ctx.fillStyle = '#b9543f';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // A pale patch around the eye.
  ctx.fillStyle = '#d9805c';
  ellipse(ctx, hx + facing * 2, hy - 3, 9, 8);
  ctx.fill();

  // The wattle: the red skin under the beak.
  ctx.fillStyle = PALETTE.blood;
  ellipse(ctx, hx + facing * 13, hy + 12, 6, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,16,14,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // The caruncle: the red lump on top of the head.
  ctx.fillStyle = '#d8483c';
  ellipse(ctx, hx - facing * 1, hy - 15, 8, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,16,14,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // The snood: the fleshy bit that hangs down over the beak.
  ctx.fillStyle = '#c03a30';
  ctx.beginPath();
  ctx.moveTo(hx + facing * 4, hy - 13);
  ctx.quadraticCurveTo(hx + facing * 20, hy - 18, hx + facing * 19, hy - 1);
  ctx.quadraticCurveTo(hx + facing * 18, hy + 9, hx + facing * 12, hy + 5);
  ctx.quadraticCurveTo(hx + facing * 8, hy - 4, hx + facing * 4, hy - 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,16,14,0.6)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // The beak, pale yellow and short.
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.moveTo(hx + facing * 12, hy - 1);
  ctx.lineTo(hx + facing * 27, hy + 3);
  ctx.lineTo(hx + facing * 12, hy + 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,10,0.55)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // The eye.
  const blink = turkey.blink > 0 ? 0.15 : 1;
  ctx.fillStyle = '#f6e3c2';
  ellipse(ctx, hx + facing * 4, hy - 3, 5.6, 5.6 * blink);
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  ellipse(ctx, hx + facing * 5.4, hy - 3, 2.7, 2.7 * blink);
  ctx.fill();

  if (!low) {
    ctx.strokeStyle = '#2a1710';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(hx - facing * 3, hy - 10);
    ctx.lineTo(hx + facing * 9, hy - 7);
    ctx.stroke();
  }
}

/** The farmer: hat, plaid shirt, denim overalls, boots and a swinging lantern. */
export function drawFarmer(ctx, farmer, x, groundY, time) {
  const bob = Math.sin(farmer.runCycle * 2) * 2.5;
  const y = groundY + bob;
  const angry = farmer.alert > 0.4;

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
  ctx.beginPath();
  ctx.moveTo(x - 18, y - 60);
  ctx.lineTo(x - 24 + armSwing, y - 38);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 18, y - 60);
  ctx.lineTo(x + 26 - armSwing, y - 40);
  ctx.stroke();

  // The head.
  ellipse(ctx, x, y - 82, 14, 15);
  ctx.fillStyle = PALETTE.skin;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 2;
  ctx.stroke();
  // The beard.
  ctx.fillStyle = '#c9c2b4';
  ellipse(ctx, x, y - 70, 10, 7);
  ctx.fill();
  // The eyes, angry when he has seen the turkey.
  ctx.fillStyle = PALETTE.ink;
  ellipse(ctx, x - 5, y - 85, 2.4, angry ? 3.4 : 2.4);
  ctx.fill();
  ellipse(ctx, x + 5, y - 85, 2.4, angry ? 3.4 : 2.4);
  ctx.fill();
  if (angry) {
    ctx.strokeStyle = PALETTE.ink;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 10, y - 92);
    ctx.lineTo(x - 1, y - 87);
    ctx.moveTo(x + 10, y - 92);
    ctx.lineTo(x + 1, y - 87);
    ctx.stroke();
  }
  // The hat: a straw hat with a band.
  ellipse(ctx, x, y - 94, 26, 8);
  ctx.fillStyle = PALETTE.straw;
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 1.8;
  ctx.stroke();
  roundRect(ctx, x - 13, y - 108, 26, 16, 4);
  ctx.fillStyle = '#c99a4e';
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = PALETTE.blood;
  ctx.fillRect(x - 13, y - 98, 26, 5);

  // The lantern, swinging from a hook.
  const swingAngle = Math.sin(farmer.lanternSwing) * 0.4;
  ctx.save();
  ctx.translate(x + 24, y - 62);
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
  roundRect(ctx, x - width / 2, groundY - height, width, height, 10);
  ctx.fillStyle = '#3b3b44';
  ctx.fill();
  ctx.strokeStyle = PALETTE.ink;
  ctx.lineWidth = 3;
  ctx.stroke();
  // The oven mouth, glowing.
  const glow = 0.6 + Math.sin(time * 4) * 0.12;
  ctx.fillStyle = `rgba(255,140,60,${glow})`;
  roundRect(ctx, x - width / 2 + 12, groundY - height + 26, width - 24, height - 40, 6);
  ctx.fill();
  ctx.fillStyle = `rgba(255,214,140,${0.5 + glow * 0.3})`;
  roundRect(ctx, x - width / 2 + 22, groundY - height + 38, width - 44, height - 62, 4);
  ctx.fill();
  // The heat shimmer.
  ctx.strokeStyle = 'rgba(255,220,160,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    ctx.beginPath();
    const y = groundY - height + 10 + Math.sin(time * 3 + i) * 4;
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
