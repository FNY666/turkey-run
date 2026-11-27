// Check the entry against the gate's own rules, locally: the file counts, the paths, the
// screenshot shapes, and that every reference in index.html and the modules it reaches names
// a file inside game/ and nothing over the network.
//
//   node tools/check.mjs <output-dir>
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';

const dir = resolve(process.argv[2] ?? 'out');
const problems = [];
const notes = [];

// The gate's own caps.
const GAME_MAX_FILES = 993;
const GAME_MAX_BYTES = 48 * 1024 * 1024;
const PATH_MAX_BYTES = 1000;
const INDEX_MAX_BYTES = 1024 * 1024;
const SHOT_MAX = 4;
const SHOT_MIN = 3;
const SHOT_MAX_BYTES = 262144;
const SHOT_MAX_SIDE = 1280;
const SHOT_MIN_SIDE = 480;

function walk(root, prefix = '') {
  const files = [];
  for (const name of readdirSync(root)) {
    const full = join(root, name);
    const path = prefix ? `${prefix}/${name}` : name;
    const stats = statSync(full);
    if (stats.isSymbolicLink()) problems.push(`symlink in the output: ${path}`);
    if (stats.isDirectory()) files.push(...walk(full, path));
    else files.push({ path, full, bytes: stats.size });
  }
  return files;
}

// game/ itself.
const gameDir = join(dir, 'game');
const gameFiles = walk(gameDir);
let gameBytes = 0;
for (const file of gameFiles) {
  gameBytes += file.bytes;
  if (Buffer.byteLength(file.path, 'utf8') > PATH_MAX_BYTES) problems.push(`path over ${PATH_MAX_BYTES} bytes: ${file.path}`);
}
const entries = walk(join(dir, 'game')).length + countDirs(gameDir);
notes.push(`game/: ${entries} entries, ${gameBytes} bytes`);
if (entries > GAME_MAX_FILES) problems.push(`game/ has ${entries} entries, over ${GAME_MAX_FILES}`);
if (gameBytes > GAME_MAX_BYTES) problems.push(`game/ is ${gameBytes} bytes, over ${GAME_MAX_BYTES}`);
const index = gameFiles.find((file) => file.path === 'index.html');
if (!index) problems.push('game/index.html is missing');
else if (index.bytes > INDEX_MAX_BYTES) problems.push(`game/index.html is ${index.bytes} bytes, over ${INDEX_MAX_BYTES}`);

// The screenshots.
const shotDir = join(dir, 'screenshots');
const shots = walk(shotDir);
notes.push(`screenshots/: ${shots.length} files`);
if (shots.length < SHOT_MIN || shots.length > SHOT_MAX) problems.push(`screenshots/ holds ${shots.length} files, it must hold ${SHOT_MIN} to ${SHOT_MAX}`);
for (const shot of shots) {
  if (shot.bytes > SHOT_MAX_BYTES) problems.push(`${shot.path} is ${shot.bytes} bytes, over ${SHOT_MAX_BYTES}`);
  if (!/^[A-Za-z0-9._-]{1,128}$/.test(shot.path)) problems.push(`${shot.path} is not a legal screenshot name`);
  const shape = jpegSize(shot.full);
  if (!shape) problems.push(`${shot.path} is not a whole JPEG`);
  else {
    const long = Math.max(shape.width, shape.height);
    const short = Math.min(shape.width, shape.height);
    if (long > SHOT_MAX_SIDE) problems.push(`${shot.path} has a long side of ${long}, over ${SHOT_MAX_SIDE}`);
    if (short < SHOT_MIN_SIDE) problems.push(`${shot.path} has a short side of ${short}, under ${SHOT_MIN_SIDE}`);
    notes.push(`${shot.path}: ${shape.width}x${shape.height}`);
  }
}

// The references: everything index.html and the modules it reaches must name a file inside
// game/, and nothing may load over the network.
const reachable = new Set();
const queue = ['index.html'];
while (queue.length) {
  const path = queue.shift();
  if (reachable.has(path)) continue;
  reachable.add(path);
  const full = join(gameDir, path);
  let source;
  try {
    source = readFileSync(full, 'utf8');
  } catch {
    problems.push(`a reachable module is missing: ${path}`);
    continue;
  }
  for (const specifier of specifiersOf(source, path)) {
    if (/^https?:/i.test(specifier) || specifier.startsWith('//')) {
      problems.push(`${path} names a network URL: ${specifier}`);
      continue;
    }
    if (!specifier.startsWith('.') && !specifier.startsWith('/')) {
      problems.push(`${path} names a bare specifier the page does not map: ${specifier}`);
      continue;
    }
    // A specifier in a module resolves against the folder of the file that names it.
    const base = specifier.startsWith('/') ? gameDir : join(gameDir, path).split(sep).slice(0, -1).join(sep);
    const resolved = resolve(base, specifier.startsWith('/') ? `.${specifier}` : specifier);
    if (!resolved.startsWith(gameDir + sep) && resolved !== gameDir) {
      problems.push(`${path} names a path outside game/: ${specifier}`);
      continue;
    }
    const target = relative(gameDir, resolved);
    if (!exists(resolved)) problems.push(`${path} names a file that is not there: ${specifier}`);
    else if (target.endsWith('.js') || target.endsWith('.mjs')) queue.push(target);
  }
}
notes.push(`reachable modules: ${[...reachable].sort().join(', ')}`);

function specifiersOf(source, path) {
  const found = [];
  if (path.endsWith('.html')) {
    for (const match of source.matchAll(/<script[^>]*\ssrc=["']([^"']+)["']/g)) found.push(match[1]);
    for (const match of source.matchAll(/<link[^>]*\shref=["']([^"']+)["']/g)) found.push(match[1]);
  }
  for (const match of source.matchAll(/(?:^|[\s;}])(?:import|export)[^'"\n]*?from\s*["']([^"']+)["']/g)) found.push(match[1]);
  for (const match of source.matchAll(/\bimport\s*\(\s*["']([^"']+)["']\s*\)/g)) found.push(match[1]);
  for (const match of source.matchAll(/\bimport\s+["']([^"']+)["']/g)) found.push(match[1]);
  return found;
}

function exists(path) {
  try {
    statSync(path);
    return true;
  } catch {
    return false;
  }
}

function countDirs(root) {
  let count = 0;
  for (const name of readdirSync(root)) {
    if (statSync(join(root, name)).isDirectory()) count += 1 + countDirs(join(root, name));
  }
  return count;
}

/** Read a JPEG's size out of its header. */
function jpegSize(file) {
  const buffer = readFileSync(file);
  if (buffer[0] !== 0xff || buffer[1] !== 0xd8) return null;
  let offset = 2;
  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) return null;
    const marker = buffer[offset + 1];
    const length = buffer.readUInt16BE(offset + 2);
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { height: buffer.readUInt16BE(offset + 5), width: buffer.readUInt16BE(offset + 7) };
    }
    offset += 2 + length;
  }
  return null;
}

for (const note of notes) console.log('  ', note);
if (problems.length) {
  console.log('PROBLEMS:');
  for (const problem of problems) console.log('  !', problem);
  process.exit(1);
}
console.log('every check passed');
