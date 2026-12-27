// Opens every page of the site in Chrome, in both looks, on a phone and a laptop, and says what is broken: answers from 400 up,
// errors in the console, and pages that are wider than the window. On the new home page it also turns the wheel once,
// which has to end on the next step.
//   npm run smoke                          the site that is live
//   npm run smoke -- http://localhost:4321
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const base = (process.argv[2] ?? 'https://sujaltaneja.com').replace(/\/$/, '');
const SIZES = [[390, 844], [1280, 800]];
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

const index = await (await fetch(`${base}/sitemap-index.xml`)).text();
const maps = [...index.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname);
const pages = ['/tldr']; // only the new look has it, so the sitemap of the other one doesn't name it
for (const map of maps) pages.push(...[...(await (await fetch(base + map)).text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => new URL(m[1]).pathname));
if (!maps.length) {
  console.error(`No sitemap at ${base}. The dev server has none: npm run build, then npm run preview.`);
  process.exit(1);
}

const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'smoke-'));
const chrome = spawn(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--mute-audio', '--no-first-run', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: 'ignore' });
const gone = new Promise((done) => chrome.on('exit', done).on('error', done));

let broken = 0;
try {
  const file = path.join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 60 && !(fs.existsSync(file) && fs.readFileSync(file, 'utf8').includes('\n')); i++) await wait(250);
  const port = fs.readFileSync(file, 'utf8').split('\n')[0];
  const tab = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find((t) => t.type === 'page');
  const socket = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done) => (socket.onopen = done));

  const answers = new Map();
  let count = 0;
  let found = [];
  const ask = (method, params = {}) => new Promise((done) => (answers.set(++count, done), socket.send(JSON.stringify({ id: count, method, params }))));
  socket.onmessage = ({ data }) => {
    const { id, method, params, result } = JSON.parse(data);
    if (id) answers.get(id)?.(result);
    if (method === 'Network.responseReceived' && params.response.status >= 400) found.push(`${params.response.status} ${params.response.url}`);
    if (method === 'Runtime.exceptionThrown') found.push(params.exceptionDetails.exception?.description ?? params.exceptionDetails.text);
    if (method === 'Runtime.consoleAPICalled' && params.type === 'error') found.push(params.args.map((a) => a.value ?? a.description).join(' '));
  };
  for (const domain of ['Page', 'Runtime', 'Network']) await ask(`${domain}.enable`);

  const run = async (expression) => (await ask('Runtime.evaluate', { expression })).result.value;
  const step = async (width, height) => {
    await ask('Input.dispatchMouseEvent', { type: 'mouseWheel', x: width / 2, y: height / 2, deltaX: 0, deltaY: 120 });
    await wait(1200);
    const y = await run('scrollY');
    // the second mark on the right edge leads to the same place
    await run("document.querySelectorAll('.step-tick')[1]?.click()");
    await wait(1200);
    const next = await run('scrollY');
    if (!y || y !== next) found.push(`one notch of the wheel went to ${y}, the next step is at ${next}`);
  };

  const visits = ['old', 'new'].flatMap((look) => SIZES.flatMap((size) => pages.map((page) => ({ look, size, page }))));
  for (const { look, size: [width, height], page } of visits) {
    await ask('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    await ask('Network.setCookie', { name: 'look', value: look, url: base });
    await ask('Page.navigate', { url: 'about:blank' });
    found = [];
    await ask('Page.navigate', { url: base + page });
    await wait(2500);
    const wide = await run('document.documentElement.scrollWidth - document.documentElement.clientWidth');
    if (wide > 0) found.push(`${wide}px too wide`);
    if (page === '/' && look === 'new' && width > 1000 && (await run("!!document.querySelector('[data-projects]')"))) await step(width, height);
    if (!found.length) continue;
    broken++;
    console.log(`${page} at ${width}px, ${look} look\n  ${[...new Set(found)].join('\n  ')}`);
  }
  console.log(`${visits.length} visits to ${pages.length} pages, ${broken || 'nothing'} broken`);
} finally {
  chrome.kill();
  await gone;
  // its helpers write for a moment longer
  for (let i = 0; i < 20 && fs.existsSync(profile); i++) {
    await wait(250);
    try {
      fs.rmSync(profile, { recursive: true, force: true });
    } catch {}
  }
}
process.exit(broken ? 1 : 0);
