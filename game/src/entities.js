// The things that live in the world: the turkey, the farmer, and every obstacle the run puts
// in the turkey's way. Each factory returns a plain object; the simulation in world.js moves
// them and the renderer in render.js draws them.

import { MOVE, TURKEY, PIXELS_PER_METRE } from './config.js';

/** A fresh turkey: the player. */
export function makeTurkey(worldX) {
  return {
    kind: 'turkey',
    worldX,
    y: 0,
    vy: 0,
    onGround: true,
    sliding: false,
    slideTimer: 0,
    dashing: false,
    dashTimer: 0,
    dashCooldown: 0,
    feathers: 2,
    featherTimer: 0,
    hiding: false,
    hurtTimer: 0,
    invulnerable: 0,
    runCycle: 0,
    flap: 0,
    blink: 0,
    facing: 1,
  };
}

/** The farmer: the chase behind the turkey. */
export function makeFarmer(worldX) {
  return {
    kind: 'farmer',
    worldX,
    y: 0,
    vy: 0,
    onGround: true,
    runCycle: 0,
    alert: 0,
    sprintTimer: 0,
    searching: 0,
    throwTimer: 3.2,
    lanternSwing: 0,
    stumble: 0,
  };
}

/** The kinds of obstacle the run throws at the turkey. */
export const HAZARD = {
  HAY: 'hay',
  PIT: 'pit',
  BRANCH: 'branch',
  SCARECROW: 'scarecrow',
  OVEN: 'oven',
  KNIFE: 'knife',
};

/** How each hazard is beaten: jump over it, slide under it, or dash through it. */
export const BEAT = {
  jump: 'jump',
  slide: 'slide',
  dash: 'dash',
};

/**
 * A hazard on the ground: a hay bale, a pit, a scarecrow, an oven or an embedded knife.
 * `beat` says how the turkey gets past it, and `box` is where it stands: `top` and `bottom`
 * are heights above the ground, so a knife's blade is high and a pit's mouth is low.
 */
export function makeHazard(kind, worldX, beat, width, height, extra = {}) {
  return {
    kind,
    worldX,
    y: 0,
    width,
    height,
    beat,
    top: height,
    bottom: 0,
    passed: false,
    hit: false,
    ...extra,
  };
}

/** A collectable: corn, a golden corn or a loose feather. */
export function makePickup(kind, worldX, y, height = 34) {
  return {
    kind: 'pickup',
    pickup: kind,
    worldX,
    y,
    width: 30,
    height,
    taken: false,
    bob: 0,
    spin: 0,
  };
}

/** A place to hide: a haystack, a pumpkin patch or the coop. */
export function makeCover(kind, worldX, width) {
  return {
    kind: 'cover',
    cover: kind,
    worldX,
    width,
    y: 0,
    height: kind === 'coop' ? 120 : 86,
  };
}

/** A piece of the scenery the camera passes: a barn, a silo, a fence, the kitchen. */
export function makeProp(kind, worldX, scale = 1) {
  return {
    kind: 'prop',
    prop: kind,
    worldX,
    scale,
    sway: 0,
  };
}

/** A particle: dust, feathers, corn crumbs, sparks. */
export function makeParticle(x, y, vx, vy, life, colour, size, gravity = 900) {
  return { x, y, vx, vy, life, maxLife: life, colour, size, gravity };
}

/** A floating label that rises and fades, for score and word popups. */
export function makePopup(x, y, text, colour) {
  return { x, y, text, colour, life: 1.1, maxLife: 1.1 };
}

/** How many metres a world distance is. */
export function toMetres(worldX) {
  return Math.floor(worldX / PIXELS_PER_METRE);
}
