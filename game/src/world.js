// The simulation: the run itself. It holds the turkey, the farmer, the hazards, the pickups
// and the scenery, advances them one fixed step at a time and decides what happened: a hit, a
// catch, a pickup, a stage change, the end of the run. Nothing here draws anything.

import {
  CHASE,
  ESCAPE_METRES,
  MOVE,
  PIXELS_PER_METRE,
  SCORE,
  STAGES,
  TURKEY,
} from './config.js';
import { BEAT, HAZARD, makeCover, makeFarmer, makeHazard, makeParticle, makePickup, makePopup, makeProp, makeTurkey } from './entities.js';
import { between, betweenInt, chance, makeRandom, pick } from './random.js';

/** The fixed step the simulation runs at, in seconds. */
export const STEP = 1 / 120;

/** What a step of the simulation can report. */
export const EVENT = {
  NONE: 0,
  JUMP: 1,
  LAND: 2,
  SLIDE: 3,
  DASH: 4,
  PICKUP: 5,
  HIT: 6,
  SPOTTED: 7,
  STAGE: 8,
  ESCAPED: 9,
  CAUGHT: 10,
  WIPE: 11,
  SEARCHING: 12,
};

/** The width of the world slice the turkey can see ahead of itself. */
const VIEW_AHEAD = 1500;

/** The furthest the farmer may fall behind, in pixels. */
const MAX_GAP = 560;

// How much slower the world runs during the hit-stop after a hit.
const SLOW_MOTION_SCALE = 0.25;

/** The run's state. `reset` builds a fresh one from a seed. */
export class Run {
  constructor(seed = 1) {
    this.reset(seed);
  }

  /** Build a fresh run: the yard, the turkey, the farmer and a farmyard of obstacles. */
  reset(seed = 1) {
    this.seed = seed;
    this.random = makeRandom(seed);
    this.time = 0;
    this.score = 0;
    this.lives = 3;
    this.distance = 0;
    this.stage = 0;
    this.stageChanged = 0;
    this.over = false;
    this.result = null;
    this.events = [];
    this.particles = [];
    this.popups = [];
    this.shake = 0;
    this.flash = 0;
    this.slowMotion = 0;
    this.hazards = [];
    this.pickups = [];
    this.covers = [];
    this.props = [];
    this.thrownKnives = [];
    this.turkey = makeTurkey(0);
    this.farmer = makeFarmer(-330);
    this.gap = 330;
    this.alert = 0;
    this.wasSeen = false;
    this.sight = 0;
    this.lastCause = null;
    this.nextHazardAt = 1150;
    this.nextPropAt = 120;
    this.nextCoverAt = 1700;
    this.nextPickupAt = 380;
    this.wipe = 0;
    this.spawnedMetres = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.best = this.best ?? 0;
    this.stat = { corn: 0, golden: 0, feathers: 0, hits: 0, spotted: 0 };
    this.stageIndex();
    return this;
  }

  /** The stage the run is in, from the distance travelled. */
  stageIndex() {
    let index = 0;
    for (let i = 0; i < STAGES.length; i += 1) {
      if (this.distance >= STAGES[i].distance) index = i;
    }
    return index;
  }

  /** The stage definition for the current distance. */
  get stageDef() {
    return STAGES[this.stage];
  }

  /** The base running speed of the current stage. */
  get speed() {
    return this.stageDef.speed;
  }

  /** The turkey's screen-space position, which the renderer reads. */
  get turkeyScreenX() {
    return 420;
  }

  /** Report an event to the rest of the game. */
  emit(type, payload = {}) {
    this.events.push({ type, ...payload });
  }

  /** Add a particle at a screen-ish world position. */
  spawnParticle(x, y, vx, vy, life, colour, size, gravity = 900) {
    if (this.particles.length > 240) this.particles.shift();
    this.particles.push(makeParticle(x, y, vx, vy, life, colour, size, gravity));
  }

  /** Add a rising score or word label. */
  spawnPopup(x, y, text, colour) {
    this.popups.push(makePopup(x, y, text, colour));
  }

  /** Advance the run by one fixed step. */
  step(dt, input) {
    this.events.length = 0;
    if (this.over) {
      this.stepEffects(dt);
      return this.events;
    }
    // The hit-stop: for a moment after a hit the world runs slow, so the hit
    // lands. It was set on a hit and decremented every step, but nothing ever
    // read it, so the effect it was meant to have did not exist.
    const time = this.slowMotion > 0 ? dt * SLOW_MOTION_SCALE : dt;
    this.time += time;
    this.shake = Math.max(0, this.shake - dt * 2.6);
    this.flash = Math.max(0, this.flash - dt * 3.4);
    this.comboTimer = Math.max(0, this.comboTimer - dt);
    if (this.comboTimer === 0) this.combo = 0;

    const speed = this.speed;
    const metres = this.distance;
    const newStage = this.stageIndex();
    if (newStage !== this.stage) {
      this.stage = newStage;
      this.stageChanged = 2.4;
      this.wipe = 0.9;
      this.emit(EVENT.STAGE, { stage: newStage });
      this.spawnPopup(420, 300, STAGES[newStage].name, '#f2a54a');
    }

    // The turkey's own motion.
    this.stepTurkey(time, input, speed);
    // The farmer's chase.
    this.stepFarmer(time, speed);
    // What stands in the way, and what can be picked up.
    this.stepHazards(time, speed);
    this.stepPickups(time);
    this.stepProps(time, speed);

    this.distance = metres + (speed * time) / PIXELS_PER_METRE;
    this.score += (speed * time) / PIXELS_PER_METRE * SCORE.perMetre;

    // The farmer's thrown knives, in the later stages.
    this.stepThrownKnives(time, speed);

    this.spawnAhead();
    this.stepEffects(dt);

    if (this.lives <= 0 && !this.over) {
      this.over = true;
      this.result = 'caught';
      this.emit(EVENT.CAUGHT);
    } else if (this.distance >= ESCAPE_METRES && !this.over) {
      this.over = true;
      this.result = 'escaped';
      this.score += 900 + this.lives * 250;
      this.emit(EVENT.ESCAPED);
    }
    return this.events;
  }

  /** The turkey's own movement: run, jump, slide, dash. */
  stepTurkey(dt, input, speed) {
    const turkey = this.turkey;
    // Ducking into straw or a pumpkin patch hides the turkey from the farmer, but the run
    // slows down while it hides: the trade is the farmer's attention for the distance.
    let hiding = false;
    for (const cover of this.covers) {
      if (turkey.worldX > cover.worldX - 30 && turkey.worldX < cover.worldX + cover.width + 30) {
        hiding = true;
        break;
      }
    }
    turkey.hiding = hiding && !turkey.dashing;
    const running = speed * (turkey.dashing ? MOVE.dashSpeed : turkey.sliding ? MOVE.slideSpeed : turkey.hiding ? MOVE.hideSpeed : 1);
    turkey.worldX += running * dt;
    turkey.runCycle += running * dt * 0.06;
    turkey.featherTimer = Math.max(0, turkey.featherTimer - dt);
    turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);
    turkey.hurtTimer = Math.max(0, turkey.hurtTimer - dt);
    turkey.dashCooldown = Math.max(0, turkey.dashCooldown - dt);
    turkey.blink = Math.max(0, turkey.blink - dt);
    turkey.flap += dt * (turkey.onGround ? 0 : 9);

    if (turkey.dashing) {
      turkey.dashTimer -= dt;
      if (turkey.dashTimer <= 0) turkey.dashing = false;
      if (Math.random() < dt * 60) {
        this.spawnParticle(390 + Math.random() * 30, 520 - Math.random() * 40, -180 - Math.random() * 200, -40, 0.45, '#f6e3c2', 4, 240);
      }
    }

    if (turkey.sliding) {
      turkey.slideTimer -= dt;
      if (turkey.slideTimer <= 0) turkey.sliding = false;
      if (Math.random() < dt * 40) {
        this.spawnParticle(400 + Math.random() * 50, 540 - Math.random() * 10, 120 + Math.random() * 160, -30, 0.4, '#d8ae5c', 3, 500);
      }
    }

    if (input.jump && turkey.onGround && !turkey.sliding) {
      turkey.vy = MOVE.jumpVelocity;
      turkey.onGround = false;
      this.emit(EVENT.JUMP);
      for (let i = 0; i < 6; i += 1) {
        this.spawnParticle(400 + Math.random() * 40, 545, -90 + Math.random() * 180, -60 - Math.random() * 90, 0.4, '#c96a2b', 4, 700);
      }
    }
    if (input.slide && turkey.onGround && !turkey.sliding) {
      turkey.sliding = true;
      turkey.slideTimer = MOVE.slideSeconds;
      this.emit(EVENT.SLIDE);
    }
    if (input.dash && turkey.dashCooldown === 0 && !turkey.sliding) {
      turkey.dashing = true;
      turkey.dashTimer = MOVE.dashSeconds;
      turkey.dashCooldown = MOVE.dashCooldown;
      this.emit(EVENT.DASH);
    }

    // Gravity and the ground.
    if (!turkey.onGround) {
      turkey.vy += MOVE.gravity * dt;
      turkey.y += turkey.vy * dt;
      if (turkey.y >= 0) {
        turkey.y = 0;
        turkey.vy = 0;
        turkey.onGround = true;
        this.emit(EVENT.LAND);
        for (let i = 0; i < 8; i += 1) {
          this.spawnParticle(400 + Math.random() * 50, 545, -140 + Math.random() * 280, -80 - Math.random() * 60, 0.45, '#4a2c22', 4, 800);
        }
      }
    }
  }

  /** The farmer: he runs, he looks around, he spots the turkey and sprints. */
  stepFarmer(dt, speed) {
    const farmer = this.farmer;
    const turkey = this.turkey;
    this.gap = turkey.worldX - farmer.worldX;

    // He closes in when the turkey is seen, and drifts back when it is not. He needs a
    // moment to get his eye on the turkey before the chase starts: that beat is the warning.
    const inSight = this.turkeySpotted();
    // Losing sight of the turkey takes a moment, and a ducking turkey loses it faster:
    // the cover is only worth anything if the farmer actually looks away.
    //
    // The decay was 0.6/s, so with sight at 3.0 he kept "seeing" a turkey that was
    // sitting in a haystack for 3.6 seconds: measured, hiding LOST 80 pixels of gap.
    const sightDecay = this.turkey.hiding ? CHASE.hideSightDecay : CHASE.sightDecay;
    this.sight = inSight ? this.sight + dt : Math.max(0, this.sight - dt * sightDecay);
    const seen = this.sight > CHASE.spotDelay;
    if (seen) {
      // The first time he gets his eye on the turkey in this chase counts once, and it
      // is the moment the game tells the player: he has been spotted.
      if (!this.wasSeen) {
        this.stat.spotted += 1;
        this.emit(EVENT.SPOTTED);
      }
      this.wasSeen = true;
      this.alert = Math.min(1, this.alert + CHASE.alertGain * dt);
      farmer.sprintTimer = CHASE.sprintSeconds;
      farmer.searching = 0;
    } else {
      if (this.alert < 0.05) this.wasSeen = false;
      this.alert = Math.max(0, this.alert - CHASE.alertDecay * dt);
      farmer.sprintTimer = Math.max(0, farmer.sprintTimer - dt);
      // He has lost the turkey, so he stops chasing and starts looking for it. This is
      // the farmer's third behaviour, and it is the one the player can act on: the gap
      // opens and the HUD says he is searching.
      //
      // It used to wait for the sprint timer to run out first, which meant he kept
      // sprinting for 2.6 seconds after losing sight of a turkey that was hiding, and
      // the cover was a trap: measured, hiding LOST 83 pixels of gap on average.
      const wasSearching = farmer.searching > 0;
      farmer.searching += dt;
      if (!wasSearching && farmer.searching >= 0.5) this.emit(EVENT.SEARCHING);
    }
    farmer.alert = this.alert;

    // The farmer RUNS, and the gap is whatever the difference in speed makes it. That is
    // the whole chase, and it is what makes the turkey's choices mean something: a dashing
    // turkey pulls away, a hiding or sliding one is caught up with, and a free-running one
    // holds what it has.
    //
    // Before this the farmer MOVED to a wanted gap, in absolute pixels, so nothing the
    // turkey did changed the gap at all: the dash and the cover were decoration.
    //
    // He has three paces, and the player learns them by feel:
    //   sprinting  when he has his eye on the turkey: he is faster than a running one
    //   searching  when he has lost it and is close: he is slower, so the gap opens
    //   closing    when he has lost it and is far back: he makes up the ground again
    let factor;
    if (seen) {
      factor = CHASE.sprintSpeedFactor;
    } else if (this.gap > CHASE.lostGap) {
      // He is a long way back, so he runs to make the ground up.
      factor = CHASE.closeSpeedFactor;
    } else {
      // He has lost the turkey: he slows to a walk and looks for it. Slower than a
      // turkey in cover, so the cover really does buy distance.
      factor = CHASE.searchSpeedFactor;
    }
    farmer.worldX += speed * factor * dt;
    // He never runs past the turkey: when he reaches it, that is the grab.
    if (farmer.worldX > turkey.worldX) farmer.worldX = turkey.worldX;
    farmer.runCycle += speed * factor * dt * 0.055;
    farmer.lanternSwing += dt * (farmer.sprintTimer > 0 ? 9 : 4);

    // When he is close enough, he grabs the turkey: it costs a feather of courage and throws
    // him back, but the run goes on until the last one is gone.
    if (!this.over && this.gap < CHASE.catchDistance && !turkey.hiding && turkey.invulnerable === 0) {
      this.lives -= 1;
      this.stat.hits += 1;
      // The grab is the farmer's doing, so the caught screen can name him: without this,
      // `lastCause` was only ever set by a hazard, and the farmer's own catch fell
      // through to the generic line on the ending screen.
      this.lastCause = 'farmer';
      turkey.invulnerable = MOVE.invulnerableSeconds;
      this.shake = 1.4;
      this.flash = 1;
      this.slowMotion = 0.3;
      this.farmer.worldX = turkey.worldX - 380;
      this.farmer.sprintTimer = 0;
      this.alert = 0.2;
      this.emit(EVENT.HIT, { hazard: 'farmer', grabbed: true });
      this.spawnPopup(420, 300, 'GRABBED!', '#e2622c');
      for (let i = 0; i < 18; i += 1) {
        this.spawnParticle(400 + Math.random() * 60, 490 - Math.random() * 90, -300 + Math.random() * 600, -340 + Math.random() * 280, 0.8, '#f6e3c2', 6, 700);
      }
    }

    // He throws a carving knife once he has seen the turkey and is close. The knife arcs
    // over the turkey's head and lands ahead of it, so it is a warning to run faster.
    farmer.throwTimer -= dt;
    if (farmer.throwTimer <= 0 && this.alert > 0.4 && this.gap < 380) {
      farmer.throwTimer = between(this.random, 3.2, 5.0);
      const flight = between(this.random, 0.9, 1.3);
      this.thrownKnives.push({
        worldX: farmer.worldX + 40,
        y: 260,
        vy: -260,
        // It lands about where the turkey will be when it comes down.
        vx: (this.gap + 120) / flight,
        spin: 0,
        landed: false,
        flight,
      });
    }
  }

  /** True when the farmer can see the turkey: close enough, in front of him, and not hidden. */
  turkeySpotted() {
    const gap = this.gap;
    if (gap > CHASE.spotRange) return false;
    if (this.turkey.hiding) return false;
    if (gap < 90) return true;
    // In the cornfield the stalks hide the turkey unless the farmer is right on top of it.
    // The cornfield and the kitchen road are dark and the stalks are tall, so he
    // loses sight of the turkey further away. The distances were 190 and 150, and
    // on the kitchen road the farmer had the turkey in sight for only 13.6% of the
    // time: the last stage, the hardest one, was the stage where the chase stopped.
    if (this.stage === 1 && gap > 230) return false;
    if (this.stage === 2 && gap > 210) return false;
    return true;
  }

  /** The hazards on the ground: the turkey collides with them unless it beats them. */
  stepHazards(dt, speed) {
    const turkey = this.turkey;
    const playerLeft = turkey.worldX - TURKEY.width / 2;
    const playerRight = turkey.worldX + TURKEY.width / 2;
    // The turkey's box, in heights above the ground: it stands, it slides low, or it is in
    // the air.
    const playerBottom = -turkey.y;
    const playerTop = playerBottom + (turkey.sliding ? TURKEY.slideHeight : TURKEY.height);
    for (const hazard of this.hazards) {
      if (hazard.hit) continue;
      const left = hazard.worldX;
      const right = hazard.worldX + hazard.width;
      if (playerRight < left || playerLeft > right) {
        if (!hazard.passed && playerLeft > right) hazard.passed = true;
        continue;
      }
      if (hazard.passed) continue;
      // The two boxes have to overlap for there to be a collision.
      if (playerTop <= hazard.bottom || playerBottom >= hazard.top) {
        // The turkey is over the hazard, or under it: it is past.
        hazard.passed = true;
        continue;
      }
      if (!this.beatsHazard(hazard, turkey)) {
        hazard.hit = true;
        this.onHit(hazard);
      } else {
        hazard.passed = true;
      }
    }
  }

  /** True when the turkey's current pose gets it past the hazard. */
  beatsHazard(hazard, turkey) {
    if (hazard.beat === BEAT.jump) return !turkey.onGround;
    // A sliding turkey is low enough for anything with a gap above the ground.
    if (hazard.beat === BEAT.slide) return turkey.sliding;
    if (hazard.beat === BEAT.dash) return turkey.dashing || (turkey.sliding && hazard.bottom > 0);
    return false;
  }

  /** The turkey is hit: a life is lost, the farmer falls back, the screen shakes. */
  onHit(hazard) {
    const turkey = this.turkey;
    this.lives -= 1;
    this.lastCause = hazard.kind;
    this.stat.hits += 1;
    this.combo = 0;
    this.shake = 1.2;
    this.flash = 0.9;
    this.slowMotion = 0.28;
    turkey.invulnerable = MOVE.invulnerableSeconds;
    turkey.hurtTimer = MOVE.hitStunSeconds;
    this.gap = Math.min(MAX_GAP, this.gap + 260);
    this.farmer.worldX = turkey.worldX - 330;
    this.alert = Math.min(1, this.alert + 0.4);
    this.emit(EVENT.HIT, { hazard: hazard.kind });
    this.spawnPopup(420, 300, this.lives > 0 ? 'OUCH!' : 'CAUGHT!', '#e2622c');
    for (let i = 0; i < 16; i += 1) {
      this.spawnParticle(400 + Math.random() * 60, 500 - Math.random() * 70, -260 + Math.random() * 520, -320 + Math.random() * 260, 0.7, '#8a4a22', 5, 900);
    }
    for (let i = 0; i < 5; i += 1) {
      this.spawnParticle(380 + Math.random() * 50, 480 - Math.random() * 80, -120 + Math.random() * 240, -220, 1.2, '#e8d6b0', 6, 220);
    }
  }

  /** Pickups: corn, golden corn and feathers. */
  stepPickups(dt) {
    const turkey = this.turkey;
    for (const item of this.pickups) {
      if (item.taken) continue;
      item.bob += dt * 4;
      item.spin += dt * 2.2;
      const itemLeft = item.worldX - item.width / 2;
      const itemRight = item.worldX + item.width / 2;
      const playerLeft = turkey.worldX - TURKEY.width / 2;
      const playerRight = turkey.worldX + TURKEY.width / 2;
      const vertical = item.y < turkey.y + (turkey.sliding ? TURKEY.slideHeight : TURKEY.height) && item.y + item.height > turkey.y;
      if (playerRight > itemLeft && playerLeft < itemRight && vertical) {
        item.taken = true;
        this.onPickup(item);
      }
    }
  }

  /** A pickup is collected. */
  onPickup(item) {
    if (item.pickup === 'corn') {
      this.score += SCORE.corn * (1 + this.combo * 0.2);
      this.combo += 1;
      this.comboTimer = 2.2;
      this.stat.corn += 1;
      this.emit(EVENT.PICKUP, { kind: 'corn' });
      this.spawnPopup(item.worldX - this.turkey.worldX + 420, 400, '+10', '#f7c948');
    } else if (item.pickup === 'golden') {
      this.score += SCORE.goldenCorn;
      this.combo += 1;
      this.comboTimer = 3;
      this.stat.golden += 1;
      this.emit(EVENT.PICKUP, { kind: 'golden' });
      this.spawnPopup(item.worldX - this.turkey.worldX + 420, 380, '+60', '#f6b45c');
    } else if (item.pickup === 'feather') {
      this.score += SCORE.feather;
      this.turkey.feathers = Math.min(5, this.turkey.feathers + 1);
      this.stat.feathers += 1;
      this.emit(EVENT.PICKUP, { kind: 'feather' });
      this.spawnPopup(item.worldX - this.turkey.worldX + 420, 380, '+25 FEATHER', '#e8d6b0');
    }
  }

  /** The farmer's thrown carving knives. */
  stepThrownKnives(dt, speed) {
    for (const knife of this.thrownKnives) {
      if (knife.landed) continue;
      knife.vy += 1500 * dt;
      knife.y += knife.vy * dt;
      knife.worldX += knife.vx * dt;
      knife.spin += dt * 9;
      if (knife.y > 470) {
        knife.landed = true;
        knife.y = 470;
        this.spawnParticle(knife.worldX - this.turkey.worldX + 420, 470, 0, -120, 0.4, '#d9e2ea', 4, 700);
        continue;
      }
      const turkey = this.turkey;
      const playerLeft = turkey.worldX - TURKEY.width / 2;
      const playerRight = turkey.worldX + TURKEY.width / 2;
      // The knife only hurts at the height of the turkey's body, and a turkey that is
      // airborne is over it.
      const vertical = knife.y > turkey.y + 12 && knife.y < turkey.y + (turkey.sliding ? TURKEY.slideHeight : TURKEY.height);
      if (playerRight > knife.worldX - 14 && playerLeft < knife.worldX + 14 && vertical && turkey.invulnerable === 0) {
        knife.landed = true;
        this.onHit({ kind: HAZARD.KNIFE });
      }
    }
  }

  /** The scenery the camera passes. */
  stepProps(dt, speed) {
    for (const prop of this.props) {
      prop.sway += dt * 1.4;
    }
  }

  /** Particles, popups and the screen flash. */
  stepEffects(dt) {
    for (const particle of this.particles) {
      particle.life -= dt;
      particle.vy += particle.gravity * dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
    for (const popup of this.popups) {
      popup.life -= dt;
      popup.y -= dt * 44;
    }
    this.popups = this.popups.filter((popup) => popup.life > 0);
    this.wipe = Math.max(0, this.wipe - dt);
    this.stageChanged = Math.max(0, this.stageChanged - dt);
    this.slowMotion = Math.max(0, this.slowMotion - dt);
  }

  /** Fill the world ahead of the turkey with obstacles, pickups, cover and scenery. */
  spawnAhead() {
    const turkey = this.turkey;
    const ahead = turkey.worldX + VIEW_AHEAD;
    const stage = this.stageDef;
    const speed = this.speed;

    // The obstacles come closer together as the run goes on, so the pace keeps rising
    // inside a stage as well as between the stages.
    const pressure = Math.min(1, this.distance / ESCAPE_METRES);
    while (this.nextHazardAt < ahead) {
      const worldX = this.nextHazardAt;
      const kind = pick(this.random, stage.obstacles);
      const hazard = this.buildHazard(kind, worldX);
      this.hazards.push(hazard);
      // The obstacles never stand closer together than one jump, so a single jump can
      // always clear one and land before the next. The jump is about 0.78 seconds long.
      const jumpLength = speed * 0.78;
      const gap = Math.max(jumpLength + 70, between(this.random, 460, 700) - pressure * 140);
      this.nextHazardAt += gap;
    }

    while (this.nextPickupAt < ahead) {
      const worldX = this.nextPickupAt;
      const roll = this.random();
      let kind = 'corn';
      if (roll > 0.9) kind = 'golden';
      else if (roll > 0.78) kind = 'feather';
      const y = kind === 'feather' ? -between(this.random, 90, 190) : -between(this.random, 30, 110);
      this.pickups.push(makePickup(kind, worldX, y, kind === 'feather' ? 40 : 34));
      this.nextPickupAt += between(this.random, 250, 460) - pressure * 60;
    }

    while (this.nextPropAt < ahead) {
      const worldX = this.nextPropAt;
      const kind = pick(this.random, stage.props);
      this.props.push(makeProp(kind, worldX, between(this.random, 0.85, 1.25)));
      this.nextPropAt += between(this.random, 520, 900);
    }

    // Cover places, where the turkey can hide from the farmer for a moment. They are
    // spaced out, so hiding is a choice the player makes rather than a coin toss.
    if (this.nextCoverAt < ahead) {
      const coverKind = pick(this.random, stage.cover);
      const worldX = this.nextCoverAt;
      this.covers.push(makeCover(coverKind, worldX, coverKind === 'coop' ? 190 : 160));
      this.nextCoverAt = worldX + between(this.random, 1500, 2600);
    }

    // Drop what the camera has left far behind.
    const behind = turkey.worldX - 900;
    this.hazards = this.hazards.filter((h) => h.worldX > behind);
    this.pickups = this.pickups.filter((p) => p.worldX > behind);
    this.props = this.props.filter((p) => p.worldX > behind);
    this.covers = this.covers.filter((c) => c.worldX > behind);
    this.thrownKnives = this.thrownKnives.filter((k) => k.worldX > behind);
  }

  /** Build one hazard of the given kind, with the pose that beats it and its own box. */
  buildHazard(kind, worldX) {
    if (kind === HAZARD.HAY) {
      // A hay bale: jump it.
      return makeHazard(HAZARD.HAY, worldX, BEAT.jump, 74, 56, { top: 56, bottom: 0 });
    }
    if (kind === HAZARD.PIT) {
      // A pit in the path: jump across it.
      return makeHazard(HAZARD.PIT, worldX, BEAT.jump, 104, 30, { top: 30, bottom: 0, depth: 44 });
    }
    if (kind === HAZARD.BRANCH) {
      // A branch hung across the path: jump it.
      return makeHazard(HAZARD.BRANCH, worldX, BEAT.jump, 104, 68, { top: 68, bottom: 0 });
    }
    if (kind === HAZARD.SCARECROW) {
      // A scarecrow: dash through it, or slide under its outstretched arms.
      return makeHazard(HAZARD.SCARECROW, worldX, BEAT.dash, 60, 140, { top: 140, bottom: 46 });
    }
    if (kind === HAZARD.OVEN) {
      // The oven's open door: slide under the counter.
      return makeHazard(HAZARD.OVEN, worldX, BEAT.slide, 120, 96, { top: 96, bottom: TURKEY.slideHeight });
    }
    // A carving knife stuck in the ground: jump it.
    return makeHazard(HAZARD.KNIFE, worldX, BEAT.jump, 40, 92, { top: 92, bottom: 0 });
  }
}
