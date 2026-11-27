// Load the game in a browser with the network cut off from everything but the local server,
// and report every request the page makes, so the entry can be checked to load offline.
import { spawn } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BASE = process.argv[2] ?? 'http://127.0.0.1:8099/';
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

const port = 9900 + Math.floor(Math.random() * 90);
const chrome = spawn(SHELL, [
  '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars', '--mute-audio',
  '--window-size=1280,720', `--remote-debugging-port=${port}`,
  `--user-data-dir=${mkdtempSync(join(tmpdir(), 'net-'))}`, 'about:blank',
], { stdio: ['ignore', 'pipe', 'pipe'] });

const socket = new WebSocket(await endpoint(port));
const pending = new Map();
const requests = [];
const failures = [];
let nextId = 1;
await new Promise((resolve) => socket.addEventListener('open', resolve));
socket.addEventListener('message', (event) => {
  const message = JSON.parse(event.data);
  if (message.id && pending.has(message.id)) {
    const { resolve, reject } = pending.get(message.id);
    pending.delete(message.id);
    if (message.error) reject(new Error(message.error.message));
    else resolve(message.result);
  } else if (message.method === 'Network.requestWillBeSent') {
    requests.push(message.params.request.url);
  } else if (message.method === 'Network.loadingFailed') {
    failures.push(message.params.errorText);
  }
});
const send = (method, params = {}, sessionId) => {
  const id = nextId;
  nextId += 1;
  const payload = { id, method, params };
  if (sessionId) payload.sessionId = sessionId;
  socket.send(JSON.stringify(payload));
  return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
};

const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
const call = (method, params) => send(method, params, sessionId);
await call('Page.enable');
await call('Network.enable');
await call('Page.navigate', { url: BASE });
await sleep(3000);

const base = new URL(BASE).host;
const outside = requests.filter((url) => !url.startsWith(`http://${base}/`) && !url.startsWith('data:') && !url.startsWith('blob:'));
console.log('requests:');
for (const url of requests) console.log('  ', url);
console.log('requests outside the game folder:', outside.length ? outside.join(', ') : 'none');
console.log('failed requests:', failures.length ? failures.join(', ') : 'none');

socket.close();
chrome.kill();
process.exit(outside.length ? 1 : 0);
