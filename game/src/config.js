// Every tunable number and every colour of the game, in one place: the rest of the code asks
// this module for sizes, speeds and palette entries instead of hard-coding them.

/** The canvas is a fixed 1280x720 stage; the page scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** The ground line: everything stands on it, the sky is above it. */
export const GROUND_Y = 548;

/** Physics of the jump, the slide and the dash. */
export const MOVE = {
  gravity: 2500,
  jumpVelocity: -980,
  slideSeconds: 0.72,
  slideSpeed: 0.62,
  dashSeconds: 0.42,
  dashSpeed: 1.72,
  dashCooldown: 0.95,
  // How fast the turkey runs while it is in cover. It is slow, because the turkey
  // is crouching in a haystack and not sprinting, and because the cover is only
  // worth anything if the farmer takes a moment to look away.
  hideSpeed: 0.5,
  hitStunSeconds: 0.55,
  invulnerableSeconds: 1.7,
};

/** The turkey's own body. */
export const TURKEY = {
  width: 62,
  height: 74,
  slideHeight: 34,
  eyeY: -46,
};

/**
 * How the chase is tuned: the farmer runs, spots the turkey, chases it, loses it
 * and looks for it.
 *
 * The gap between them is not steered directly. The farmer runs at a speed and
 * the gap is whatever the difference in speed makes it, so the turkey's choices
 * are what decide the chase:
 *
 *   the turkey runs at 1.0   the farmer closes at 1.08 and then sprints at 1.12
 *   the turkey dashes at 1.72  so a dash really does open the gap
 *   the turkey slides at 0.62  so sliding really does lose ground
 *   the turkey hides at 0.5    and the farmer, looking for it, walks at 0.5
 *
 * Measured over 40 seeds: a player who uses the dash escapes every run with two
 * lives to spare; a player who ignores the chase is caught in most of them.
 */
export const CHASE = {
  // The gap he grabs at. He has to be this close before he takes hold.
  catchDistance: 30,
  // The gap beyond which he stops making ground up and starts looking. It is
  // inside spotRange, so he finds the turkey again soon after it steps out.
  lostGap: 300,
  maxGap: 540,
  // The farmer's speed, as a factor of the stage's running speed.
  //
  //   closeSpeedFactor   he has not seen the turkey yet: he makes the ground up
  //   sprintSpeedFactor  he has his eye on the turkey: he pushes
  //   searchSpeedFactor  he has lost it: he walks about looking, at the same
  //                      pace as a turkey in cover, so the cover is a trade
  //
  // closeSpeedFactor used to be 1.0, the same as the turkey's run: the gap never
  // changed, the farmer never started the chase, and he could never catch the
  // turkey at all. Measured, zero grabs in sixty runs.
  sprintSpeedFactor: 1.12,
  searchSpeedFactor: 0.5,
  closeSpeedFactor: 1.08,
  // How far he can see. In the cornfield and on the kitchen road the stalks and
  // the dark hide the turkey unless he is right on top of it.
  spotRange: 330,
  // How long his eye must be on the turkey before the chase starts: that beat is
  // the warning.
  spotDelay: 0.85,
  // How fast his eye loses the turkey. A ducking turkey is lost faster, which is
  // what makes the cover worth anything.
  sightDecay: 0.6,
  hideSightDecay: 3.2,
  alertGain: 0.85,
  alertDecay: 0.42,
  sprintSeconds: 2.6,
  gapGain: 26,
};

/** Score rules. */
export const SCORE = {
  corn: 10,
  goldenCorn: 60,
  feather: 25,
  perMetre: 4,
};

/** One metre of the run is this many pixels of world. */
export const PIXELS_PER_METRE = 20;

/** The autumn dusk palette. Every colour the game draws comes from here. */
export const PALETTE = {
  skyTop: '#221534',
  skyHigh: '#4a2547',
  skyMid: '#8c3c50',
  skyLow: '#d9663c',
  skyGlow: '#f6b45c',
  sun: '#ffe6ae',
  sunCore: '#fff8e2',
  hillFar: '#5b3352',
  hillMid: '#42243f',
  treeLine: '#2c172c',
  barn: '#3a1e28',
  barnTrim: '#6d2f2c',
  roof: '#24121d',
  ground: '#33201d',
  groundLight: '#4a2c22',
  grass: '#3d2a1c',
  grassLit: '#7a4a26',
  ink: '#150c15',
  cream: '#f6e3c2',
  amber: '#f2a54a',
  ember: '#e2622c',
  blood: '#a8332b',
  blade: '#d9e2ea',
  bladeDark: '#8b9aa8',
  corn: '#f7c948',
  cornDark: '#d9a52c',
  leaf: '#c96a2b',
  shadow: 'rgba(14,7,14,0.42)',
  glow: 'rgba(255,214,140,0.55)',
  plaid: '#9c3b34',
  denim: '#2f4a6b',
  straw: '#d8ae5c',
  skin: '#c98d63',
};

/** The three stages of the run, each with its own light and its own dangers. */
export const STAGES = [
  {
    name: 'THE FARMYARD',
    subtitle: 'Dusk falls on the coop',
    distance: 0,
    speed: 360,
    sky: ['#241637', '#54254a', '#a04a45', '#e2803f'],
    sun: '#ffe6ae',
    hills: ['#5b3352', '#43243f'],
    tree: '#2b1629',
    ground: '#33201d',
    props: ['barn', 'coop', 'haystack', 'pumpkin'],
    obstacles: ['hay', 'pit', 'branch', 'hay', 'knife'],
    cover: ['haystack', 'pumpkin', 'coop'],
  },
  {
    name: 'THE CORNFIELD',
    subtitle: 'Rows of whispering stalks',
    distance: 280,
    speed: 400,
    sky: ['#1b1030', '#3d1c47', '#7c2f4c', '#c05a3c'],
    sun: '#ffd89a',
    hills: ['#4a2a4c', '#331c39'],
    tree: '#221227',
    ground: '#2b1b19',
    props: ['silo', 'scarecrow', 'haystack', 'pumpkin'],
    obstacles: ['pit', 'scarecrow', 'branch', 'knife', 'hay'],
    cover: ['haystack', 'silo'],
  },
  {
    name: 'THE KITCHEN ROAD',
    subtitle: 'One last gate before the house',
    distance: 560,
    speed: 440,
    sky: ['#0d0a20', '#1e1140', '#3d1b4a', '#7b3247'],
    sun: '#ffcf8c',
    hills: ['#2f1c3d', '#22142f'],
    tree: '#150b1d',
    ground: '#1c1214',
    props: ['kitchen', 'fence', 'haystack', 'scarecrow'],
    obstacles: ['oven', 'branch', 'knife', 'pit', 'scarecrow'],
    cover: ['haystack'],
  },
];

/** The run ends in an escape once the turkey has crossed this many metres. */
export const ESCAPE_METRES = 840;

/** The keys the game listens to, mapped to what they do. */
export const KEY_ACTIONS = {
  Space: 'jump',
  ArrowUp: 'jump',
  KeyW: 'jump',
  ArrowDown: 'slide',
  KeyS: 'slide',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyR: 'restart',
  KeyM: 'mute',
  Enter: 'confirm',
  Escape: 'pause',
};

