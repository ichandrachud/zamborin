/* Zamborin · the phone lock and the guide link, measured (shared/guide.js).

   For each game, at 390x844 as a touch phone:
     - the page cannot scroll: its scrollable extent, a scrollTo and a real
       one-finger swipe on the game all leave scrollY at 0;
     - nothing selects (body user-select), a contextmenu and iOS's gesturestart
       are refused, and a real two-finger move is refused;
     - the rules card (ZAM_GUIDE.openRules) draws "Read the full guide", at
       least 44 high and inside the screen;
     - a scroll-drag that starts on the link does not open the guide; a real
       tap on it does (body.guide-open, the guide at the top of the screen);
     - a real tap on "Back to the game" pins the page again at scrollY 0, and
       so does scrolling back up to the top;
   then, at every size in SIZES, reloaded, the rules card again: the link is
   drawn where the page is pinned and not elsewhere, and ZAM_GUIDE.rulesFit()
   (when the game sets it) says the card fits. Console errors are counted
   throughout, the site's third-party scripts excepted.

   Every touch goes through Input.dispatchTouchEvent, the input path, never a
   call into the game. Serves --root itself (default: this checkout), so a null
   test is: --root <a copy of the old build>.

     node --experimental-websocket tools/guide-lock.mjs [--root DIR] [--quick] [--jobs N] [game ...]
   (the flag is for Node 20; Node 22 has WebSocket built in)

   Needs chrome-headless-shell (tools/chrome.mjs). Instruments, not the site. */
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launch } from './chrome.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const flag = (k) => { const i = args.indexOf(k); if (i < 0) return false; args.splice(i, 1); return true; };
const ROOT = path.resolve(opt('--root', path.join(HERE, '..')));
const JOBS = +opt('--jobs', 3);
const QUICK = flag('--quick');          // the 390x844 checks only, no size sweep
const JSON_OUT = opt('--json', null);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ALL = fs.readdirSync(ROOT).filter((d) => {
  if (d === 'chemistry') return false;   // /chemistry/ redirects to /litmus/ on the site
  const f = path.join(ROOT, d, 'index.html');
  return fs.existsSync(f) && /<body[^>]*class="[^"]*game-content-page/.test(fs.readFileSync(f, 'utf8'));
}).sort();
const GAMES = args.length ? args : ALL;

// w, h, touch phone?  The phone and tablet sizes are touch; the last two are a
// desktop window narrow enough to be pinned (1000) and one that is not (1280).
const SIZES = [
  [390, 844, true], [320, 568, true], [480, 360, true], [667, 375, true], [844, 390, true],
  [768, 1024, true], [1024, 768, true], [1000, 700, false], [1280, 800, false],
];

// ---------- a static server for ROOT ----------
async function serve(root) {
  const port = 5600 + Math.floor(Math.random() * 300);
  const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', root], { stdio: 'ignore' });
  process.on('exit', () => { try { srv.kill('SIGKILL'); } catch (e) {} });
  for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/`); return { base: `http://127.0.0.1:${port}`, srv }; } catch (e) { await sleep(100); } }
  throw new Error('server did not start');
}

// ---------- one headless page ----------
async function openBrowser() {
  const port = 9600 + Math.floor(Math.random() * 300);
  const dir = `/tmp/guide-lock-${port}`;
  const chrome = launch(['--headless=new', `--remote-debugging-port=${port}`, '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${dir}`, '--hide-scrollbars', '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  const kill = () => { try { chrome.kill('SIGKILL'); } catch (e) {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} };
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch (e) {}
    if (!page) await sleep(100);
  }
  if (!page) { kill(); throw new Error('Chrome did not start'); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => { kill(); j(new Error('socket')); }; });
  let id = 0; const pending = new Map(); let errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
    const e = d.params && d.params.entry;
    const third = e && (/_vercel|googlesyndication|adtrafficquality|doubleclick|google\.com|gstatic/.test(e.url || '') || /report-only Content Security Policy/.test(e.text || ''));
    if (d.method === 'Log.entryAdded' && e.level === 'error' && !third) errors.push(e.text + ' ' + (e.url || ''));
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result.exceptionDetails) throw new Error(expr.slice(0, 60) + ' -> ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  const size = async (w, h, touch) => {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: touch });
    await send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
    await send('Emulation.setEmitTouchEventsForMouse', { enabled: touch, configuration: touch ? 'mobile' : 'desktop' });
  };
  // Load a page fresh: no saved progress, the splash gone.
  const load = async (url) => {
    await send('Network.clearBrowserCache').catch(() => {});
    await send('Page.navigate', { url: 'about:blank' }); await sleep(100);
    await send('Page.navigate', { url });
    let gone = false;
    for (let i = 0; i < 200 && !gone; i++) { await sleep(100); try { gone = await ev(`document.readyState !== 'loading' && !document.getElementById('splash')`); } catch (e) {} }
    await sleep(700);
    return gone;
  };
  const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i, radiusX: 2, radiusY: 2, force: 1 })) });
  const tap = async (x, y) => { await touch('touchStart', [[x, y]]); await sleep(60); await touch('touchEnd', []); };
  const drag = async (x, y, x2, y2, steps = 10) => {
    await touch('touchStart', [[x, y]]);
    for (let i = 1; i <= steps; i++) { await sleep(16); await touch('touchMove', [[x + (x2 - x) * i / steps, y + (y2 - y) * i / steps]]); }
    await sleep(30); await touch('touchEnd', []);
  };
  return { send, ev, size, load, touch, tap, drag, get errors() { return errors; }, clearErrors() { errors = []; }, close() { try { ws.close(); } catch (e) {} kill(); } };
}

const STATE = `({ y: Math.round(window.scrollY), open: document.body.classList.contains('guide-open'),
  ext: Math.max(0, document.scrollingElement.scrollHeight - window.innerHeight),
  infoTop: (() => { const i = document.querySelector('.game-info'); return i ? Math.round(i.getBoundingClientRect().top) : null; })() })`;
const LINK = `(() => { const G = window.ZAM_GUIDE; const L = G && G.link; return L && performance.now() - L.t < 1500 ? L : null; })()`;
const openRules = async (p) => p.ev(`(async () => { const G = window.ZAM_GUIDE; if (!G || typeof G.openRules !== 'function') return false;
  await G.openRules(); await new Promise((r) => setTimeout(r, 450)); return true; })()`);

async function phone(p, base, game) {
  const R = { game, fails: [] };
  const fail = (m) => R.fails.push(m);
  await p.size(390, 844, true);
  if (!(await p.load(`${base}/${game}/`))) fail('splash never went');
  p.clearErrors();
  const W = 390, H = 844;
  // the lock
  let s = await p.ev(STATE);
  R.extent = s.ext; if (s.ext > 0) fail(`page scrolls ${s.ext}px`);
  R.scrollTo = await p.ev(`(() => { window.scrollTo(0, 400); const y = window.scrollY; window.scrollTo(0, 0); return Math.round(y); })()`);
  if (R.scrollTo) fail(`scrollTo moved the page ${R.scrollTo}px`);
  await p.drag(W / 2, H * 0.72, W / 2, H * 0.22, 12); await sleep(400);
  s = await p.ev(STATE); R.swipe = s.y; if (s.y) fail(`a swipe scrolled the page ${s.y}px`);
  await p.ev(`window.scrollTo(0, 0)`);
  R.select = await p.ev(`getComputedStyle(document.body).userSelect || getComputedStyle(document.body).webkitUserSelect`);
  if (R.select !== 'none') fail(`body selects (${R.select})`);
  R.contextmenu = await p.ev(`(() => { const e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); document.getElementById('game').dispatchEvent(e); return e.defaultPrevented; })()`);
  if (!R.contextmenu) fail('contextmenu not refused');
  R.gesture = await p.ev(`(() => { const e = new Event('gesturestart', { bubbles: true, cancelable: true }); document.getElementById('game').dispatchEvent(e); return e.defaultPrevented; })()`);
  if (!R.gesture) fail('gesturestart not refused');
  await p.ev(`window.__tm2 = null; window.addEventListener('touchmove', (e) => { if (e.touches.length > 1) window.__tm2 = e.defaultPrevented; }, { passive: true })`);
  await p.touch('touchStart', [[W / 2 - 40, H / 2], [W / 2 + 40, H / 2]]); await sleep(20);
  for (let i = 1; i <= 4; i++) { await p.touch('touchMove', [[W / 2 - 40 - i * 15, H / 2], [W / 2 + 40 + i * 15, H / 2]]); await sleep(16); }
  await p.touch('touchEnd', []); await sleep(200);
  R.twoFinger = await p.ev(`window.__tm2`);
  if (R.twoFinger !== true) fail(`two-finger move not refused (${R.twoFinger})`);
  // reload, so whatever the swipe and the pinch did to the game is gone
  await p.load(`${base}/${game}/`);
  if (!(await openRules(p))) { fail('no ZAM_GUIDE.openRules'); R.errors = p.errors.slice(); return R; }
  let L = await p.ev(LINK);
  R.link = L && { x: Math.round(L.x), y: Math.round(L.y), w: Math.round(L.w), h: Math.round(L.h) };
  if (!L) { fail('no link drawn on the rules card'); R.errors = p.errors.slice(); return R; }
  if (L.h < 43) fail(`link only ${L.h.toFixed(1)}px high`);
  if (L.x < 0 || L.y < 0 || L.x + L.w > W || L.y + L.h > H) fail('link off the screen');
  // a scroll-drag that starts on the link is not a tap
  await p.drag(L.x + L.w / 2, L.y + L.h / 2, L.x + L.w / 2, L.y + L.h / 2 - 40, 6); await sleep(500);
  s = await p.ev(STATE); R.dragOpened = s.open;
  if (s.open) { fail('a drag on the link opened the guide'); await p.ev('ZAM_GUIDE.close()'); }
  await openRules(p); L = await p.ev(LINK);
  if (!L) { fail('link gone after re-opening the card'); R.errors = p.errors.slice(); return R; }
  // a real tap opens the guide
  await p.tap(L.x + L.w / 2, L.y + L.h / 2); await sleep(1400);
  s = await p.ev(STATE); R.afterTap = s;
  if (!s.open) fail('a tap on the link did not open the guide');
  else if (s.y < 100 || Math.abs(s.infoTop) > 40) fail(`guide not scrolled to (y ${s.y}, guide top ${s.infoTop})`);
  // Back at the guide's top
  const back = await p.ev(`(() => { const b = document.querySelector('.game-info .guide-back'); if (!b) return null; const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, h: r.height, n: document.querySelectorAll('.guide-back').length }; })()`);
  R.back = back && { h: Math.round(back.h), n: back.n };
  if (!back) fail('no Back to the game');
  else if (s.open) {
    if (back.y < 0 || back.y > H) fail(`Back off screen (${Math.round(back.y)})`);
    await p.tap(back.x, back.y); await sleep(500);
    s = await p.ev(STATE); R.afterBack = s;
    if (s.open || s.y || s.ext) fail(`Back did not pin the page (open ${s.open}, y ${s.y}, extent ${s.ext})`);
  }
  // scrolling back up to the top pins it too
  await p.ev(`ZAM_GUIDE.open()`); await sleep(1200);
  await p.ev(`window.scrollTo(0, 900)`); await sleep(250); await p.ev(`window.scrollTo(0, 0)`); await sleep(300);
  s = await p.ev(STATE); R.scrollRepin = !s.open;
  if (s.open) fail('scrolling to the top did not pin the page');
  R.errors = p.errors.slice();
  if (R.errors.length) fail(`${R.errors.length} console errors`);
  return R;
}

async function sweep(p, base, game) {
  const out = [];
  for (const [w, h, touch] of SIZES) {
    await p.size(w, h, touch);
    await p.load(`${base}/${game}/`);
    const row = { size: `${w}x${h}${touch ? '' : ' mouse'}` };
    const ok = await openRules(p);
    if (!ok) { row.err = 'no openRules'; out.push(row); continue; }
    row.wanted = await p.ev(`ZAM_GUIDE.wanted()`);
    const L = await p.ev(LINK);
    row.link = !!L;
    if (L) row.linkIn = L.x >= 0 && L.y >= 0 && L.x + L.w <= w + 0.5 && L.y + L.h <= h + 0.5 && L.h >= 43;
    row.fit = await p.ev(`(() => { const f = window.ZAM_GUIDE.rulesFit; if (typeof f !== 'function') return null; const r = f(); return r && JSON.parse(JSON.stringify(r)); })()`);
    row.fits = row.fit ? !!row.fit.fits : null;
    row.ok = row.link === row.wanted && (!L || row.linkIn) && row.fits !== false;
    out.push(row);
  }
  return out;
}

const { base, srv } = await serve(ROOT);
const results = [];
const queue = GAMES.slice();
await Promise.all(Array.from({ length: Math.min(JOBS, queue.length) }, async () => {
  const p = await openBrowser();
  try {
    while (queue.length) {
      const g = queue.shift();
      let r;
      try { r = await phone(p, base, g); if (!QUICK) { r.sizes = await sweep(p, base, g); r.errors = r.errors.concat(p.errors.filter((e) => !r.errors.includes(e))); } }
      catch (e) { r = { game: g, fails: ['harness: ' + e.message] }; }
      results.push(r);
      const bad = (r.sizes || []).filter((x) => !x.ok).map((x) => x.size + (x.fits === false ? ' (card does not fit)' : x.link !== x.wanted ? ` (link ${x.link}, wanted ${x.wanted})` : ' (link off screen)'));
      const fitN = (r.sizes || []).filter((x) => x.fits !== null).length;
      console.log(`${(r.fails.length || bad.length) ? 'FAIL' : 'ok  '} ${g.padEnd(9)} swipe ${r.swipe ?? '-'}  extent ${r.extent ?? '-'}  link ${r.link ? r.link.w + 'x' + r.link.h : '-'}  tap ${r.afterTap ? (r.afterTap.open ? 'opens' : 'NO') : '-'}  back ${r.afterBack ? (!r.afterBack.open && !r.afterBack.y ? 'pins' : 'NO') : '-'}  sizes ${r.sizes ? (r.sizes.length - bad.length) + '/' + r.sizes.length : '-'}  fit-detector ${r.sizes ? (fitN ? fitN + ' sizes' : 'none') : '-'}  errors ${(r.errors || []).length}`);
      for (const f of r.fails) console.log('       - ' + f);
      for (const b of bad) console.log('       - ' + b);
      for (const e of (r.errors || []).slice(0, 3)) console.log('       ! ' + String(e).slice(0, 160));
    }
  } finally { p.close(); }
}));
srv.kill('SIGKILL');
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(results, null, 1));
const failed = results.filter((r) => r.fails.length || (r.sizes || []).some((x) => !x.ok));
console.log(`\n${results.length - failed.length}/${results.length} games pass`);
process.exit(failed.length ? 1 : 0);
