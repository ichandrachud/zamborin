// THE JUNCTIONS IN THE GAME (junction-organic, 2026-12-11): the built game, each room at rest on a phone and on a desktop: its
// console's errors, and pictures of the joins shut and open. A check, not the game.
//   node tools/vpinball/junctions-organic/game-check.mjs   PORT=5484  OUT=<folder>  ROOMS=gym,tank,...  SIZES=p390,desk  SHOTS=gym,tank
//   OPEN: the pictures' "open" state sets the room's way open (the gym: g.gateAt in the past; the tank: g.hatchAt)
//   AFTER='<js>' AFTERF=40,70: after the open picture, that js (w, SIM), then pictures after those frame counts
//   PROBE='<js returning a value>': evaluated in the page after the pictures (s: the scene, SIM), printed (a drawing aid)
//   CAMOV='{"tank":{"cy":1040}}': that room's pictures through the game's own camera moved to look at cy (a join), not the ball's
//   rest (the phone: the same lens and tilt, only the camera's y changed)
// The browser: tools/chrome.mjs (the headless shell, muted), over a pipe; the page from YOUR server on YOUR port.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { launch } from '../../chrome.mjs';

const PORT = process.env.PORT || 5484;
const OUT = path.resolve(process.env.OUT || path.join(os.tmpdir(), 'jgame'));
const ROOMS = (process.env.ROOMS || 'gym,tank,hall,pad,tanks,capsule').split(',');
const SIZES_ON = (process.env.SIZES || 'p390,desk').split(',');
const SHOTS = (process.env.SHOTS || 'gym,tank').split(',');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'jgame-'));
const proc = launch(['--headless', '--ignore-gpu-blocklist', '--remote-debugging-pipe', `--user-data-dir=${prof}`, '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const toB = proc.stdio[3], fromB = proc.stdio[4];
let id = 0, buf = Buffer.alloc(0), session = null; const pending = new Map(); let logs = [];
fromB.on('data', (chunk) => {
  buf = Buffer.concat([buf, chunk]); let z;
  while ((z = buf.indexOf(0)) >= 0) {
    const d = JSON.parse(buf.slice(0, z).toString('utf8')); buf = buf.slice(z + 1);
    if (d.id && pending.has(d.id)) { const { res, rej } = pending.get(d.id); pending.delete(d.id); d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result); continue; }
    const p = d.params || {};
    if (d.method === 'Runtime.consoleAPICalled') logs.push({ type: p.type, text: p.args.map((a) => a.value ?? a.description ?? '').join(' ') });
    else if (d.method === 'Runtime.exceptionThrown') logs.push({ type: 'exception', text: p.exceptionDetails.exception?.description || p.exceptionDetails.text });
    else if (d.method === 'Network.responseReceived' && p.response.status >= 400) logs.push({ type: 'http-' + p.response.status, text: p.response.url });
  }
});
const send = (method, params, top) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej });
  const msg = { id: i, method, params: params || {} }; if (session && !top) msg.sessionId = session; toB.write(JSON.stringify(msg) + '\0'); });
const BLOCK = ['*googleapis*', '*googlesyndication*', '*gstatic*', '*_vercel*', '*doubleclick*', '*google-analytics*', '*googletagmanager*'];
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const SIZES = { p390: [390, 844, true, 2], desk: [1280, 900, false, 1] };
const problems = () => logs.filter((l) => l.type !== 'log' && l.type !== 'info' && l.type !== 'debug' && !/_vercel|ERR_ABORTED|adsbygoogle|googlesyndication|willReadFrequently|fonts.googleapis/.test(l.text));
async function boot(start, size) {
  const [w, h, mob, dpr] = SIZES[size];
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: mob });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mob, maxTouchPoints: mob ? 5 : 1 });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/lacerta/?harness=1&start=${start}&v=${Date.now()}` });
  await sleep(1500);
  for (let i = 0; i < 960; i++) { let ok = false; try { ok = await ev('!!(window.__ascent && window.__ascent.r3d && (window.__ascent.r3d.FX.hold = true, window.__ascent.r3d.ready) && window.__ascent.r3d.painted.every(Boolean))'); } catch (_) {} if (ok) break;
    if (i > 40 && logs.some((l) => l.type === 'exception')) throw new Error(start + ': the page throws while it loads'); if (i === 959) throw new Error(start + ': not ready in 4 minutes'); await sleep(250); }
  await sleep(400);
  await ev(`(() => { const a = window.__ascent; a.manual(true);
    const dn = Date.now; Date.now = () => 1765000000000; try { a.restart(); } finally { Date.now = dn; }
    if (!window.__cmpT) { window.__cmpT = { t: performance.now() }; performance.now = () => window.__cmpT.t; }
    a.render(); a.firstPress && a.firstPress(); a.skipIntro && a.skipIntro(); return 1; })()`);
  await ev(`(() => { const a = window.__ascent, T = window.__cmpT; a.measure.clock(10); for (let i = 0; i < 120; i++) { T.t += 1000 / 60; a.step(1000 / 60); }
    a.measure.attract(false); for (let k = 0; k < 4; k++) { T.t += 1000 / 60; a.render(); } return 1; })()`);
}
const frames = (n) => ev(`(() => { const a = window.__ascent, T = window.__cmpT; for (let i = 0; i < ${n}; i++) { T.t += 1000 / 60; a.step(1000 / 60); } for (let k = 0; k < 3; k++) { T.t += 1000 / 60; a.render(); } return 1; })()`);
async function shot(file) { const r = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; }
const CAMOV = process.env.CAMOV ? JSON.parse(process.env.CAMOV) : {};
const OPEN = { gym: 'w.g.gateAt = w.t - 2', tank: 'w.g.hatchAt = w.t - 2', hall: 'w.g.gateHAt = w.t - 2', pad: 'w.g.igniteAt = w.t - 4.4; w.g.liftAt = w.g.gateRAt[0] = w.t - 2', tanks: 'w.g.gateRAt[1] = w.t - 2', capsule: '' };
const report = [];
try {
  const { targetInfos } = await send('Target.getTargets', {}, true);
  ({ sessionId: session } = await send('Target.attachToTarget', { targetId: targetInfos.find((q) => q.type === 'page').targetId, flatten: true }, true));
  for (const m of ['Runtime.enable', 'Log.enable', 'Page.enable', 'Network.enable']) await send(m);
  await send('Network.setBlockedURLs', { urls: BLOCK });
  for (const size of SIZES_ON) for (const room of ROOMS) {
    logs = [];
    let err = null; try { await boot(room, size); } catch (e) { err = e.message; }
    const info = err ? null : await ev(`(() => { const s = window.__ascent.r3d.measure.three().scene; const j = {}; s.traverse((o) => { if (/^junction/.test(o.name)) j[o.name] = o.children.length; }); return { junctionParts: j }; })()`);
    if (!err && CAMOV[room]) await ev(`(() => { const R = window.__ascent.r3d, o = R.render, ov = ${JSON.stringify(CAMOV[room])}; R.render = (w, c) => o.call(R, w, Object.assign({}, c, ov)); return 1; })()`);
    if (!err && SHOTS.includes(room)) {
      await frames(+(process.env.PRE || 30)); report.push({ file: await shot(path.join(OUT, `${room}-${size}-shut.png`)) });
      if (OPEN[room]) { await ev(`(() => { const w = window.__ascent.world; ${OPEN[room]}; return 1; })()`); await frames(60); report.push({ file: await shot(path.join(OUT, `${room}-${size}-open.png`)) }); }
      // AFTER='<js on w, SIM>' AFTERF=40,70: then that, and a picture after each count of frames (room-size-after-<n>.png)
      if (process.env.AFTER) { await ev(`(() => { const w = window.__ascent.world, SIM = window.__ascent.SIM; ${process.env.AFTER}; return 1; })()`); let done = 0;
        for (const n of (process.env.AFTERF || '40').split(',').map(Number)) { await frames(n - done); done = n; report.push({ file: await shot(path.join(OUT, `${room}-${size}-after-${n}.png`)) }); } }
    }
    if (!err && process.env.PROBE) console.log('probe', JSON.stringify(await ev(`(() => { const s = window.__ascent.r3d.measure.three().scene, SIM = window.__ascent.SIM; ${process.env.PROBE} })()`)));
    const pr = problems(); report.push({ size, room, err, errors: pr.length, list: pr.slice(0, 6).map((l) => l.type + ': ' + String(l.text).slice(0, 300)), info });
    console.log(JSON.stringify(report[report.length - 1]));
  }
} finally { try { proc.kill(); } catch (_) {} fs.rmSync(prof, { recursive: true, force: true }); }
fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 1));
