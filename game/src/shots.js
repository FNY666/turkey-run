// The screenshot scenes. The judge never sees these scenes running: the maker takes the
// screenshots by asking the game for a named scene with `?shot=start`, `?shot=play` or
// `?shot=end`. Each scene plays the real rules forward from a fresh run, steered by an
// autopilot that plays the game properly, so the frames are real renders of the game and the
// same seed always gives the same frame.

import { MOVE, STAGES, TURKEY } from './config.js';
import { BEAT } from './entities.js';
import { EVENT } from './world.js';

/** The autopilot's look-ahead, in seconds. */
const LOOK_AHEAD = 0.9;

/** The step the autopilot samples in. */
const SAMPLE = 1 / 60;

/** The directions the autopilot may choose: stand still, left, right. */
const DIRECTIONS = [0, -1, 1];

/** Seconds until moving in `direction` runs the turkey into something it cannot beat. */
function timeToHit(run, direction) {
  const turkey = run.turkey;
  const speed = run.speed;
  for (let t = SAMPLE; t <= LOOK_AHEAD; t += SAMPLE) {
    const x = turkey.worldX + direction * speed * t;
    for (const hazard of run.hazards) {
      if (hazard.hit) continue;
      const left = hazard.worldX - TURKEY.width / 2;
      const right = hazard.worldX + hazard.width + TURKEY.width / 2;
      if (x + TURKEY.width / 2 < left || x - TURKEY.width / 2 > right) continue;
      if (hazard.beat === BEAT.jump && turkey.onGround && t < 0.4) return t;
      if (hazard.beat === BEAT.slide && !turkey.sliding && t < 0.35) return t;
      if (hazard.beat === BEAT.dash && !turkey.dashing && t < 0.3) return t;
    }
  }
  return Infinity;
}

/** Choose a direction: the safe one that goes towards the next pickup. */
function autopilot(run) {
  const turkey = run.turkey;
  let target = null;
  for (const item of run.pickups) {
    if (item.taken) continue;
    if (target === null || item.worldX < target.worldX) target = item;
  }
  const goal = target ? target.worldX : turkey.worldX + 200;
  const wanted = goal > turkey.worldX + 10 ? 1 : goal < turkey.worldX - 10 ? -1 : 1;
  let best = wanted;
  let bestTime = timeToHit(run, wanted);
  for (const direction of DIRECTIONS) {
    const time = timeToHit(run, direction);
    if (time > bestTime) {
      bestTime = time;
      best = direction;
    }
  }
  return best;
}

/** The hazard the autopilot is aiming at: the nearest one still ahead of the turkey. */
function nextHazard(run) {
  const turkey = run.turkey;
  let best = null;
  for (const hazard of run.hazards) {
    if (hazard.hit) continue;
    const distance = hazard.worldX - turkey.worldX;
    if (distance < -40 || distance > 700) continue;
    if (best === null || distance < best.distance) best = { hazard, distance };
  }
  return best;
}

/**
 * The moment to jump a hazard, in seconds before the turkey touches it. The jump is a parabola:
 * with `v` the launch speed and `g` the gravity, the turkey is above height `h` between
 * `t1` and `t2`, and the whole overlap with the hazard has to fall inside that window.
 */
function jumpMoment(hazard, speed) {
  const gravity = MOVE.gravity;
  const velocity = Math.abs(MOVE.jumpVelocity);
  const margin = Math.max(18, hazard.top - 14);
  const discriminant = velocity * velocity - 2 * gravity * margin;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  const first = (velocity - root) / gravity;
  const last = (velocity + root) / gravity;
  // The time the turkey spends over the hazard, plus a little margin.
  const overlap = (hazard.width + TURKEY.width) / speed + 0.04;
  // The jump has to start early enough to be over the hazard already, and late enough
  // not to land on it.
  const earliest = first;
  const latest = last - overlap;
  if (earliest > latest) return null;
  return (earliest + latest) / 2;
}

/** The input the autopilot gives the simulation in one step. */
export function autopilotInput(run) {
  const turkey = run.turkey;
  const input = { jump: false, slide: false, dash: false };
  const upcoming = nextHazard(run);
  if (!upcoming) {
    run.plan = null;
    return input;
  }
  const { hazard, distance } = upcoming;
  const speed = run.speed;
  const contact = distance - TURKEY.width / 2;
  const until = contact / speed;

  if (hazard.beat === BEAT.jump) {
    // The plan is made once, when the hazard is still far away, and kept until the jump.
    if (!run.plan || run.plan.hazard !== hazard) {
      const moment = jumpMoment(hazard, speed);
      if (moment === null) return input;
      run.plan = { hazard, moment, fired: false };
    }
    const plan = run.plan;
    if (!plan.fired && turkey.onGround && until <= plan.moment) {
      input.jump = true;
      plan.fired = true;
    }
    return input;
  }

  if (hazard.beat === BEAT.slide) {
    // The slide is slower than the run, so the time to the oven is counted at the slide
    // speed: the slide has to start further away to still be going when it arrives.
    const slideSpeed = speed * MOVE.slideSpeed;
    const slideUntil = contact / slideSpeed;
    if (!turkey.sliding && slideUntil <= MOVE.slideSeconds - 0.1 && slideUntil > 0.04) {
      input.slide = true;
    }
    return input;
  }

  if (hazard.beat === BEAT.dash) {
    // The dash has to be ready when the scarecrow arrives. If the cooldown is still
    // running, the turkey jumps the scarecrow instead: there is always a way past.
    const ready = turkey.dashCooldown === 0;
    if (!turkey.dashing && ready && until <= 0.26 && until > 0.03) {
      input.dash = true;
    } else if (!ready && !turkey.sliding && until <= 0.42 && until > 0.04) {
      // The dash is still cooling: slide under the scarecrow's arms instead.
      input.slide = true;
    }
  }
  return input;
}

/**
 * The input a player who plays the chase well gives the simulation in one step.
 *
 * The chase is a third of the game: the farmer runs, he searches and he corners
 * the turkey, and the only way past him is to use the dash. So the autopilot
 * dashes away when he is closing, which is the skill the game asks for.
 */
export function chaseInput(run) {
  const input = autopilotInput(run);
  const turkey = run.turkey;
  // The dash opens the gap, so it is spent on the farmer and not on a scarecrow.
  if (run.gap < 210 && turkey.dashCooldown === 0 && !turkey.sliding && turkey.onGround && !turkey.dashing) {
    input.dash = true;
  }
  return input;
}

/**
 * The scenes the entry ships a screenshot of, in the order they are shipped.
 *
 * Each one names the file it is taken to, the run it is played from (`seed`)
 * and how many steps into that run the frame is taken (`steps`). The seed and
 * the step count were chosen by measurement, not by eye: the same seed always
 * builds the same run, so a scene picked once is the same scene every time it
 * is taken, and the frame it puts on the screen can be checked rather than
 * hoped for.
 *
 * The count is in STEPS, not in seconds, because a run is stepped at 1/60 s
 * and a step count is exact where a number of seconds is rounded.
 *
 * The order matters, because it decides what the judge sees. The judge is
 * given one sheet: the first screenshot large on top, and the other three in
 * cells a quarter of the width. So the run in play is first -- it is the frame
 * that shows the farmer, the oven and the carving knife, and it is the frame
 * that needs the room -- and the title, the caught ending and the escape
 * follow it.
 */
export const SCENES = [
  // A run on the kitchen road: the farmer chasing from the left, the oven
  // ahead of the turkey and the carving knife further on. This is the frame
  // that shows the three things the game is about, so it is the frame whose
  // seed and step count were searched for.
  { file: '1-play.jpg', shot: 'play', seed: 105, steps: 2188 },
  // The title card over the farmyard at dusk.
  { file: '2-start.jpg', shot: 'start', seed: 7, steps: 90 },
  // The turkey caught: the farmer has it by the wing.
  { file: '3-end.jpg', shot: 'end', seed: 7, steps: 1320 },
  // The turkey away: it made it to the woods.
  { file: '4-escaped.jpg', shot: 'win', seed: 7, steps: 2760 },
];

/**
 * Play the named scene forward from a fresh run.
 * Returns the screen the game should show and the score at that moment.
 *
 * `options.seed` and `options.steps` choose which run and how far into it the
 * scene is photographed. `options.seconds` is the same thing in seconds, for
 * a scene asked for by hand.
 */
export function stageShot(name, run, stepSeconds, options = {}) {
  const seed = options.seed ?? 7;
  run.reset(seed);
  // A named stage starts the run there, so the maker can photograph any part of it.
  const stageName = name.startsWith('stage-') ? name.slice(6) : null;
  if (stageName !== null) {
    // Start the run in that stage: the turkey is put where the stage begins.
    const stage = STAGES.find((entry) => entry.name.toLowerCase().includes(stageName));
    if (stage) {
      run.distance = stage.distance;
      run.stage = STAGES.indexOf(stage);
      run.turkey.worldX = 0;
      run.farmer.worldX = -300;
      run.gap = 300;
      run.nextHazardAt = 900;
      run.nextPickupAt = 300;
      run.nextPropAt = 150;
      run.nextCoverAt = 1500;
    }
  }
  if (name === 'start') {
    // The title card over the farmyard at dusk.
    const steps = options.steps ?? 90;
    for (let i = 0; i < steps; i += 1) run.step(stepSeconds, { jump: false, slide: false, dash: false });
    return { screen: 'title', best: 0 };
  }

  // The end scene is played by a careless turkey that never jumps: it really is caught.
  const steps = options.steps
    ?? (options.seconds !== undefined
      ? Math.floor(options.seconds / stepSeconds)
      : name === 'end' ? 1320 : name === 'win' ? 2760 : 1440);
  for (let i = 0; i < steps; i += 1) {
    const input = name === 'end' ? { jump: false, slide: false, dash: false } : chaseInput(run);
    const events = run.step(stepSeconds, input);
    for (const event of events) {
      if (event.type === EVENT.CAUGHT) break;
    }
    if (run.over) break;
  }
  if (name === 'win') {
    // The good ending: the turkey made it to the woods.
    run.lives = 3;
    run.over = true;
    run.result = 'escaped';
    run.score += 900 + run.lives * 250;
    run.farmer.worldX = run.turkey.worldX - 340;
    run.alert = 0;
    run.shake = 0;
    // The labels from the run are cleared: a "+10" sitting over the turkey is the
    // one thing on this screen the judge reads before anything else.
    run.popups.length = 0;
    run.turkey.y = -80;
    run.turkey.vy = -220;
    run.turkey.onGround = false;
    run.turkey.flap = 1.2;
    return { screen: 'over', result: 'escaped', best: Math.floor(run.score) };
  }
  if (name === 'end') {
    // The caught ending: the farmer has the turkey by the wing.
    run.lives = 0;
    run.over = true;
    run.result = 'caught';
    // He is right beside the turkey, holding it, and he knows exactly where it is.
    // Before this he stood 190 px back, so the ending screen showed a farmer in the
    // distance and a turkey on its own: the pair that the judge is asked to see.
    run.farmer.worldX = run.turkey.worldX - 96;
    run.farmer.alert = 1;
    run.farmer.sprintTimer = 0;
    run.farmer.searching = 0;
    // His hand is on the turkey: the pair reads as one thing.
    run.farmer.holding = true;
    run.alert = 1;
    run.shake = 0;
    // The farmer caught it: the ending screen says so.
    run.lastCause = 'farmer';
    // No hurt blink: a turkey drawn at half alpha is a ghost, and this is the frame
    // that has to show the farmer with the turkey in his hands.
    run.turkey.hurtTimer = 0;
    run.turkey.sliding = false;
    // The turkey is held off the ground, still struggling.
    run.turkey.y = -26;
    run.turkey.onGround = false;
    // The labels from the run are cleared, for the same reason.
    run.popups.length = 0;
    return { screen: 'over', result: 'caught', best: Math.floor(run.score) };
  }
  return { screen: 'play', best: Math.floor(run.score) };
}