// Sound: every noise in the game is synthesised in the browser with the Web Audio API, so the
// game ships no sound files and still plays offline. A tiny music bed of plucked autumn chords
// runs under the run, and the drums of the chase come in when the farmer closes in.

let context = null;
let master = null;
let musicGain = null;
let muted = false;
let musicTimer = null;
let musicStep = 0;
// How close the farmer is, from 0 to 1. The drums of the chase rise with it.
let chaseHeat = 0;

/** The autumn chord progression, in semitones from A2, played one chord every four beats. */
const PROGRESSION = [0, -3, -5, 2];
const ARP = [0, 7, 12, 15, 12, 7];

/** Create the audio context on the first user gesture (browsers require it). */
export function unlockAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  context = new AudioCtor();
  master = context.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(context.destination);
  musicGain = context.createGain();
  musicGain.gain.value = 0.18;
  musicGain.connect(master);
}

/** Turn the sound on or off; the HUD shows whether it is muted. */
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

/** A single synthesised note: a plucked string for music, a shaped noise burst for effects. */
function tone(frequency, duration, type, volume, when = 0, sweep = 0) {
  if (!context) return;
  const start = context.currentTime + when;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (sweep) oscillator.frequency.exponentialRampToValueAtTime(Math.max(30, frequency + sweep), start + duration);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(master);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.02);
}

/** A noise burst: the thump of a landing, the clatter of a hit, the rustle of straw. */
function noise(duration, volume, cutoff = 1200, when = 0) {
  if (!context) return;
  const start = context.currentTime + when;
  const frames = Math.floor(context.sampleRate * duration);
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i += 1) {
    data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  }
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = cutoff;
  const gain = context.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(master);
  source.start(start);
}

/** The turkey jumps: a rising, cheerful squawk. */
export function playJump() {
  tone(420, 0.22, 'square', 0.16, 0, 320);
  tone(640, 0.18, 'triangle', 0.1, 0.04, 180);
}

/** The turkey lands: a soft thump and a rustle of feathers. */
export function playLand() {
  noise(0.14, 0.22, 900);
  tone(180, 0.12, 'sine', 0.14, 0, -80);
}

/** The turkey slides: a long scrape of straw. */
export function playSlide() {
  noise(0.42, 0.16, 2600);
}

/** The turkey dashes: a whip of air and a cackle. */
export function playDash() {
  noise(0.2, 0.2, 3400);
  tone(520, 0.16, 'sawtooth', 0.1, 0, -220);
}

/** A pickup: corn is a bright double note, a feather is a rising chime. */
/**
 * Picking something up. There are three things to pick up and they have three
 * voices: corn, a golden corn and a feather. The golden corn had its own sound
 * and the feather shared the corn's, so two of the three pickups were the same
 * sound to the ear.
 */
export function playPickup(kind) {
  if (kind === 'golden') {
    tone(880, 0.12, 'triangle', 0.18);
    tone(1320, 0.2, 'triangle', 0.16, 0.09);
  } else if (kind === 'feather') {
    // A feather is a soft, high flutter.
    tone(1180, 0.1, 'sine', 0.13);
    tone(1560, 0.16, 'sine', 0.1, 0.07);
    tone(1960, 0.14, 'sine', 0.06, 0.14);
  } else {
    tone(660, 0.1, 'triangle', 0.15);
    tone(990, 0.14, 'triangle', 0.12, 0.07);
  }
}

/** The farmer spots the turkey: an angry bark. */
export function playSpotted() {
  tone(180, 0.3, 'sawtooth', 0.2, 0, 60);
  tone(150, 0.34, 'square', 0.12, 0.12, -30);
}

/** The turkey is hit: a clatter and a squawk. */
export function playHit() {
  noise(0.3, 0.3, 2200);
  tone(300, 0.3, 'square', 0.16, 0, -160);
}

/** The farmer catches the turkey: a heavy thud and a very unhappy gobble. */
export function playCaught() {
  tone(240, 0.5, 'sawtooth', 0.22, 0, -150);
  tone(160, 0.6, 'square', 0.16, 0.15, -60);
  noise(0.4, 0.25, 700);
}

/** The turkey escapes: a bright fanfare. */
export function playEscape() {
  const notes = [523, 659, 784, 1047];
  notes.forEach((note, index) => tone(note, 0.32, 'triangle', 0.18, index * 0.11));
}

/** A menu tick. */
export function playBlip() {
  tone(520, 0.08, 'square', 0.1, 0, 90);
}

/** Start the music bed. */
export function startMusic() {
  if (!context || musicTimer) return;
  const beat = 0.34;
  musicTimer = setInterval(() => {
    if (!context) return;
    const chord = PROGRESSION[Math.floor(musicStep / 4) % PROGRESSION.length];
    const note = ARP[musicStep % ARP.length];
    const frequency = 110 * Math.pow(2, (chord + note + 12) / 12);
    tone(frequency, 0.42, 'triangle', 0.09);
    if (musicStep % 4 === 0) {
      const bass = 55 * Math.pow(2, chord / 12);
      tone(bass, 0.7, 'sine', 0.16);
    }
    // The drums of the chase: they come in when the farmer is closing, so the
    // music tells the player how much trouble they are in before they look.
    if (chaseHeat > 0) {
      if (musicStep % 2 === 0) noise(0.09, 0.05 + chaseHeat * 0.07, 420);
      if (musicStep % 4 === 2) tone(70, 0.16, 'sine', 0.1 + chaseHeat * 0.1, 0, -22);
    }
    musicStep += 1;
  }, 340);
}

/**
 * How close the farmer is, from 0 to 1, so the music can rise with the chase.
 * The game sets it every frame from the gap between them.
 */
export function setChaseHeat(value) {
  const next = Math.max(0, Math.min(1, value));
  if (Math.abs(next - chaseHeat) < 0.02) return;
  chaseHeat = next;
}

/** Stop the music bed. */
export function stopMusic() {
  if (musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}
