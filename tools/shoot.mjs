// Take the entry's screenshots: the game's own renders, through its own ?shot= mechanism.
// Usage: node tools/shoot.mjs <base-url> <out-dir>
//
// The scenes are the ones the game itself declares, in game/src/shots.js, so
// the shooter and the game cannot disagree about which frame is which: the
// game says where a scene is taken, and the shooter only asks for it.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { SCENES } from '../game/src/shots.js';

const BASE = process.argv[2] ?? 'http://127.0.0.1:8099/';
const OUT = process.argv[3] ?? 'screenshots';
const SHELL = '/home/muse-newapi/.cache/puppeteer/chrome-headless-shell/linux_arm-157.0.8103.78/chrome-headless-shell-linux-arm64/chrome-headless-shell';

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function endpoint(port) {
  for (let i = 0; i < 80; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${port}/json/version`);
      const info = await response.json();
      if (info.webSocketDebuggerUrl) return info.webSocketDebuggerUrl;
    } catch {
      // The shell is still starting.
    }
    await sleep(200);
  }
  throw new Error('the browser did not start');
}

function connect(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  let nextId = 1;
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', () => resolve());
    socket.addEventListener('error', () => reject(new Error('websocket error')));
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });
  return {
    ready,
    send(method, params = {}, sessionId) {
      const id = nextId;
      nextId += 1;
      const payload = { id, method, params };
      if (sessionId) payload.sessionId = sessionId;
      socket.send(JSON.stringify(payload));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    },
    close: () => socket.close(),
  };
}

const port = 9700 + Math.floor(Math.random() * 200);
const chrome = spawn(SHELL, [
  '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--mute-audio',
  '--window-size=1280,720', `--remote-debugging-port=${port}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'shoot-'))}`, 'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

const client = connect(await endpoint(port));
await client.ready;
const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
const call = (method, params) => client.send(method, params, sessionId);

await call('Page.enable');
await call('Runtime.enable');
await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

for (const scene of SCENES) {
  const query = `?shot=${scene.shot}&seed=${scene.seed}&steps=${scene.steps}`;
  await call('Page.navigate', { url: `${BASE}${query}` });
  await sleep(2600);
  const { data } = await call('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  writeFileSync(join(OUT, scene.file), Buffer.from(data, 'base64'));
  console.log('wrote', scene.file, query);
}

client.close();
chrome.kill();
process.exit(0);
