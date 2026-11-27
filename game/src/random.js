// Seeded randomness: the run is generated from one seed, so the same seed always plays the
// same run. That is what makes the screenshot scenes reproducible.

/** A xorshift generator: returns a function producing floats in [0, 1). */
export function makeRandom(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state / 4294967296;
  };
}

/** A random float in [low, high). */
export function between(random, low, high) {
  return low + random() * (high - low);
}

/** A random whole number in [low, high]. */
export function betweenInt(random, low, high) {
  return Math.floor(between(random, low, high + 1));
}

/** A random item of a list. */
export function pick(random, list) {
  return list[Math.min(list.length - 1, Math.floor(random() * list.length))];
}

/** True with the given chance. */
export function chance(random, probability) {
  return random() < probability;
}
