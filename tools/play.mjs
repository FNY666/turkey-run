// Drive the game in a real browser over the Chrome DevTools Protocol, with nothing
// installed: Node 22's own WebSocket talks to the headless shell.
//
//   node tools/play.mjs <url> <out.png> [script]
//
// `script` is a list of steps run against the page:
//   wait:<ms>          wait
//   key:<code>         press and release a key (Space, ArrowDown, ShiftLeft, ...)
//   hold:<code>:<ms>   hold a key down for a while
//   shot:<file>        save a screenshot
// The page's console errors are printed at the end.
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const SHELL = '/home/muse-newapi/.cache/puppeteer/chrome-headless-shell/linux_arm-157.0.8103.78/chrome-headless-shell-linux-arm64/chrome-headless-shell';
const [url, out, script = ''] = process.argv.slice(2);
const profile = mkdtempSync(join(tmpdir(), 'play-'));
const port = 9333 + Math.floor(Math.random() * 400);

const chrome = spawn(SHELL, [
  '--headless',
  '--disable-gpu',
  '--no-sandbox',
  '--hide-scrollbars',
  '--mute-audio',
  '--window-size=1280,720',
  `--remote-debugging-port=${port}`,
  `--user-data-dir=${profile}`,
  'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function endpoint() {
  for (let i = 0; i < 60; i += 1) {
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

/** A tiny CDP client: send a command, wait for its answer. */
function connect(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  const events = [];
  let nextId = 1;
  const ready = new Promise((resolve, reject) => {
    socket.addEventListener('open', () => resolve());
    socket.addEventListener('error', (event) => reject(new Error(`websocket error: ${event.message ?? 'unknown'}`)));
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    } else if (message.method) {
      events.push(message);
    }
  });
  return {
    ready,
    events,
    send(method, params = {}, sessionId) {
      const id = nextId;
      nextId += 1;
      const payload = { id, method, params };
      if (sessionId) payload.sessionId = sessionId;
      socket.send(JSON.stringify(payload));
      return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
    },
    close() {
      socket.close();
    },
  };
}

const client = await connect(await endpoint());
await client.ready;

// A new tab with the game, and the flat-mode session it runs in.
const { targetId } = await client.send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await client.send('Target.attachToTarget', { targetId, flatten: true });
const call = (method, params) => client.send(method, params, sessionId);

await call('Page.enable');
await call('Runtime.enable');
await call('Log.enable');
await call('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
await call('Page.navigate', { url });
await sleep(1800);

async function key(type, code, keyName) {
  await call('Input.dispatchKeyEvent', {
    type,
    code,
    key: keyName,
    windowsVirtualKeyCode: keyCode(code),
    nativeVirtualKeyCode: keyCode(code),
  });
}

function keyCode(code) {
  const codes = { Space: 32, ArrowUp: 38, ArrowDown: 40, ArrowLeft: 37, ArrowRight: 39, Enter: 13, Escape: 27, ShiftLeft: 16, ShiftRight: 16, KeyR: 82, KeyM: 77 };
  return codes[code] ?? 0;
}

for (const raw of script.split(',').map((step) => step.trim()).filter(Boolean)) {
  const [kind, a, b] = raw.split(':');
  if (kind === 'wait') await sleep(Number(a));
  else if (kind === 'key') {
    await key('keyDown', a, a);
    await sleep(40);
    await key('keyUp', a, a);
  } else if (kind === 'hold') {
    await key('keyDown', a, a);
    await sleep(Number(b));
    await key('keyUp', a, a);
  } else if (kind === 'shot') {
    const { data } = await call('Page.captureScreenshot', { format: 'png' });
    writeFileSync(a, Buffer.from(data, 'base64'));
  }
}

if (out && out !== '-') {
  const { data } = await call('Page.captureScreenshot', { format: 'png' });
  writeFileSync(out, Buffer.from(data, 'base64'));
}

const problems = client.events
  .filter((event) => event.method === 'Log.entryAdded' && event.params.entry.level === 'error')
  .map((event) => event.params.entry.text);
const exceptions = client.events
  .filter((event) => event.method === 'Runtime.exceptionThrown')
  .map((event) => event.params.exceptionDetails.exception?.description ?? event.params.exceptionDetails.text);
if (problems.length) console.log('console errors:', problems.slice(0, 10).join(' | '));
if (exceptions.length) console.log('exceptions:', exceptions.slice(0, 10).join(' | '));
if (!problems.length && !exceptions.length) console.log('no console errors');

client.close();
chrome.kill();
process.exit(0);
