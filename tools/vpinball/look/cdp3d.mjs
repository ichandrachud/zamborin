// Chrome DevTools Protocol driver for chrome-headless-shell, GPU on (Metal via ANGLE).
// node cdp3d.mjs <script.mjs> [--nogpu]   (the script exports default async ({ page }) => {...})
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const CH = path.join(os.homedir(), 'Library/Caches/ms-playwright/chromium_headless_shell-1254/chrome-headless-shell-mac-arm64/chrome-headless-shell');
const PORT = 9400 + Math.floor(Math.random() * 400);
const SP = path.dirname(new URL(import.meta.url).pathname);
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ascent-cdp-'));   // (the browser profile in the system temp folder: nothing lands in the repo)
const gpu = process.argv.includes('--nogpu') ? ['--disable-gpu'] : ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'];
const proc = spawn(CH, ['--headless', '--mute-audio', ...gpu, `--remote-debugging-port=${PORT}`, `--user-data-dir=${prof}`, '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let wsUrl = null;
for (let i = 0; i < 60 && !wsUrl; i++) {
  await sleep(150);
  try { const r = await fetch(`http://127.0.0.1:${PORT}/json`); const j = await r.json(); const p = j.find((t) => t.type === 'page'); if (p) wsUrl = p.webSocketDebuggerUrl; } catch (_) {}
}
if (!wsUrl) { console.error('no chrome'); proc.kill(); process.exit(1); }
const ws = new WebSocket(wsUrl);
await new Promise((r) => ws.addEventListener('open', r));
let id = 0; const pending = new Map(); const logs = [];
ws.addEventListener('message', (m) => {
  const d = JSON.parse(m.data);
  if (d.id && pending.has(d.id)) { const { res, rej } = pending.get(d.id); pending.delete(d.id); d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result); }
  else if (d.method === 'Runtime.consoleAPICalled') logs.push({ type: d.params.type, text: d.params.args.map((a) => a.value ?? a.description ?? '').join(' ') });
  else if (d.method === 'Runtime.exceptionThrown') logs.push({ type: 'exception', text: d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text });
  else if (d.method === 'Log.entryAdded') logs.push({ type: 'log-' + d.params.entry.level, text: d.params.entry.text + ' ' + (d.params.entry.url || '') });
  else if (d.method === 'Network.responseReceived' && d.params.response.status >= 400) logs.push({ type: 'http-' + d.params.response.status, text: d.params.response.url });
  else if (d.method === 'Network.loadingFailed') logs.push({ type: 'netfail', text: (d.params.errorText || '') + ' ' + (d.params.blockedReason || '') });
});
const send = (method, params) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
await send('Runtime.enable'); await send('Log.enable'); await send('Page.enable'); await send('Network.enable');
const page = {
  send, logs, sleep,
  async viewport(w, h, mobile, dpr) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr || (mobile ? 2 : 1), mobile: !!mobile });
    await send('Emulation.setTouchEmulationEnabled', { enabled: !!mobile, maxTouchPoints: mobile ? 5 : 1 });
  },
  async goto(url, wait) { await send('Page.navigate', { url }); await sleep(wait || 2500); },
  async eval(expr) { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; },
  async shot(file, clip) { const r = await send('Page.captureScreenshot', Object.assign({ format: 'png' }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {})); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; },
};
try {
  const mod = await import(path.resolve(process.argv[2]));
  await mod.default({ page, send });
} catch (e) { console.error('SCRIPT ERROR', e); }
ws.close(); proc.kill();
try { fs.rmSync(prof, { recursive: true, force: true }); } catch (_) {}
