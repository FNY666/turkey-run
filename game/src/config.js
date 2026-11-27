// Every tunable number and every colour of the game, in one place: the rest of the code asks
// this module for sizes, speeds and palette entries instead of hard-coding them.

/** The canvas is a fixed 1280x720 stage; the page scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** The ground line: everything stands on it, the sky is above it. */
export const GROUND_Y = 548;

/** Where the turkey sits on the screen, and how far the camera looks ahead of it. */
export const CAMERA_LEAD = 250;

/** Physics of the jump, the slide and the dash. */
export const MOVE = {
  gravity: 2500,
  jumpVelocity: -980,
  slideSeconds: 0.72,
  slideSpeed: 0.62,
  dashSeconds: 0.42,
  dashSpeed: 1.72,
  dashCooldown: 0.95,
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

/** How the chase is tuned: the farmer runs, spots the turkey and sprints. */
export const CHASE = {
  catchDistance: 30,
  closeGap: 46,
  lostGap: 300,
  maxGap: 540,
  chaseSpeedFactor: 1.04,
  sprintSpeedFactor: 1.16,
  spotRange: 330,
  spotDelay: 0.85,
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

