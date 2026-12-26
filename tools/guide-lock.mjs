/* Zamborin · the phone lock and the guide link, measured (shared/guide.js).

   For each game, at 390x844 as a touch phone:
     - the page cannot scroll: its scrollable extent, a scrollTo and a real
       one-finger swipe on the game all leave scrollY at 0;
     - nothing selects (body user-select), a contextmenu and iOS's gesturestart
       are refused, and a real two-finger move is refused;
     - the rules card (ZAM_GUIDE.openRules) draws "Read the full guide", at
       least 44 high and inside the screen, at 4.5:1 or more against the
       pixels painted beside it;
     - a scroll-drag that starts on the link does not open the guide, and on
       a card whose body scrolls (its rulesFit says so) it scrolls it; a
       real tap on the link opens the guide (body.guide-open, the guide at
       the top of the screen);
     - a real tap on "Back to the game" pins the page again at scrollY 0, and
       so does scrolling back up to the top;
   then, at every size in SIZES, reloaded, the rules card again: the link is
   drawn where the page is pinned and not elsewhere, and ZAM_GUIDE.rulesFit()
   (when the game sets it) says the card fits. Console errors are counted
   throughout, the site's third-party scripts excepted.

   A page the owner left scrollable (body.guide-scrolls: Fold, which has no
   rules card) is measured as one: the page scrolls down to its guide, a swipe
   on the game does not move it, the game refuses a pinch, a two-finger move
   and the callout while the guide's text answers all three, no link is wanted
   at any size and there is no "Back to the game".

   Every touch goes through Input.dispatchTouchEvent, the input path, never a
   call into the game. Serves --root itself (default: this checkout), so a null
   test is: --root <a copy of the old build>.

     node --experimental-websocket tools/guide-lock.mjs [--root DIR] [--quick] [--jobs N] [--phone WxH] [--sizes WxH,...] [--json FILE] [game ...]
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
const PHONE = opt('--phone', '390x844').split('x').map(Number);   // the size the phone checks run at
const SIZES_ARG = opt('--sizes', null);   // e.g. 568x320,390x844m (m: a mouse, not a touch phone)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ALL = fs.readdirSync(ROOT).filter((d) => {
  if (d === 'chemistry') return false;   // /chemistry/ redirects to /litmus/ on the site
  const f = path.join(ROOT, d, 'index.html');
  return fs.existsSync(f) && /<body[^>]*class="[^"]*game-content-page/.test(fs.readFileSync(f, 'utf8'));
}).sort();
const GAMES = args.length ? args : ALL;

// w, h, touch phone?  The phone and tablet sizes are touch; the last two are a
// desktop window narrow enough to be pinned (1000) and one that is not (1280).
const SIZES = SIZES_ARG ? SIZES_ARG.split(',').map((t) => { const [w, h] = t.split('x'); return [+w, parseInt(h, 10), !/m$/.test(t)]; }) : [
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
  // Every call answers within 30 s or fails: a hung browser must fail the game, not the run.
  const send = (method, params = {}) => new Promise((r, j) => {
    const i = ++id;
    const t = setTimeout(() => { pending.delete(i); j(new Error(`${method}: no answer in 30 s`)); }, 30000);
    pending.set(i, (d) => { clearTimeout(t); r(d); });
    ws.send(JSON.stringify({ id: i, method, params }));
  });
  const ev = async (expr) => {
    const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.result.exceptionDetails) throw new Error(expr.slice(0, 60) + ' -> ' + (r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text));
    return r.result.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  let touchOn = false;
  const size = async (w, h, touch) => {
    touchOn = touch;
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 2, mobile: touch });
    await send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
    await send('Emulation.setEmitTouchEventsForMouse', { enabled: touch, configuration: touch ? 'mobile' : 'desktop' });
  };
  // Load a page fresh: no saved progress, the splash gone.
  const load = async (url) => {
    await send('Network.clearBrowserCache').catch(() => {});
    await send('Page.navigate', { url: 'about:blank' }); await sleep(100);
    await send('Page.navigate', { url });
    // On a touch screen Marble's and Litmus's covers wait for "Tap to play"
    // (their needTap): a cover still up after 6 s gets the tap a player gives it.
    let gone = false;
    for (let i = 0; i < 250 && !gone; i++) {
      await sleep(100);
      try { gone = await ev(`document.readyState !== 'loading' && !document.getElementById('splash')`); } catch (e) {}
      if (!gone && (i === 60 || i === 150) && touchOn) {
        const c = await ev(`(() => { const s = document.getElementById('splash'); if (!s) return null; const r = s.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`).catch(() => null);
        if (c) await tap(c[0], c[1]);
      }
    }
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

const hexRgb = (h) => { h = String(h).trim().replace('#', ''); if (h.length === 3) h = h.split('').map((c) => c + c).join(''); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
const contrast = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const STATE = `({ y: Math.round(window.scrollY), open: document.body.classList.contains('guide-open'),
  ext: Math.max(0, document.scrollingElement.scrollHeight - window.innerHeight),
  infoTop: (() => { const i = document.querySelector('.game-info'); return i ? Math.round(i.getBoundingClientRect().top) : null; })() })`;
const LINK = `(() => { const G = window.ZAM_GUIDE; const L = G && G.link; return L && performance.now() - L.t < 1500 ? L : null; })()`;
const openRules = async (p) => p.ev(`(async () => { const G = window.ZAM_GUIDE; if (!G || typeof G.openRules !== 'function') return false;
  await G.openRules(); await new Promise((r) => setTimeout(r, 450)); return true; })()`);

// A pinch, a callout or a two-finger move that starts on `sel`: refused?
const refusedOn = (sel, type) => `(() => { const t = document.querySelector('${sel}'); if (!t) return null;
  const e = ${type === 'contextmenu' ? "new MouseEvent('contextmenu', { bubbles: true, cancelable: true })" : "new Event('" + type + "', { bubbles: true, cancelable: true })"};
  t.dispatchEvent(e); return e.defaultPrevented; })()`;

// The page the owner left scrollable (body.guide-scrolls).
async function scrollPage(p, base, game, R) {
  const fail = (m) => R.fails.push(m);
  const [W, H] = PHONE;
  R.mode = 'scrolls';
  let s = await p.ev(STATE);
  R.extent = s.ext; if (!(s.ext > 0)) fail('the page does not scroll (the guide cannot be reached)');
  R.wanted = await p.ev(`window.ZAM_GUIDE ? ZAM_GUIDE.wanted() : null`);
  if (R.wanted !== false) fail(`a link is wanted (${R.wanted})`);
  // a swipe that starts on the game does not move the page
  const g = await p.ev(`(() => { const r = document.getElementById('game').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()`);
  const gx = g[0] + g[2] / 2, gy0 = g[1] + g[3] * 0.72, gy1 = g[1] + g[3] * 0.22;
  await p.drag(gx, gy0, gx, gy1, 12); await sleep(400);
  s = await p.ev(STATE); R.swipe = s.y; if (s.y) fail(`a swipe on the game scrolled the page ${s.y}px`);
  await p.ev(`window.scrollTo(0, 0)`); await sleep(100);
  // the guide is reached by scrolling, all the way to its top
  await p.ev(`document.querySelector('.game-info').scrollIntoView({ block: 'start' })`); await sleep(300);
  s = await p.ev(STATE); R.toGuide = { y: s.y, infoTop: s.infoTop };
  if (!(s.y > 100) || Math.abs(s.infoTop) > 40) fail(`the guide is not reached by scrolling (y ${s.y}, guide top ${s.infoTop})`);
  await p.ev(`window.scrollTo(0, 0)`); await sleep(100);
  // the game does not select, call out or zoom; the guide's text does
  R.select = { game: await p.ev(`getComputedStyle(document.querySelector('.game-wrap')).userSelect`),
               guide: await p.ev(`getComputedStyle(document.querySelector('.game-info')).userSelect`) };
  if (R.select.game !== 'none') fail(`the game selects (${R.select.game})`);
  if (R.select.guide === 'none') fail('the guide text does not select');
  R.contextmenu = { game: await p.ev(refusedOn('#game', 'contextmenu')), guide: await p.ev(refusedOn('.game-info p', 'contextmenu')) };
  if (R.contextmenu.game !== true) fail('contextmenu on the game not refused');
  if (R.contextmenu.guide !== false) fail('contextmenu on the guide refused');
  R.gesture = { game: await p.ev(refusedOn('#game', 'gesturestart')), guide: await p.ev(refusedOn('.game-info p', 'gesturestart')) };
  if (R.gesture.game !== true) fail('gesturestart on the game not refused');
  if (R.gesture.guide !== false) fail('gesturestart on the guide refused (the guide cannot be zoomed)');
  await p.ev(`window.__tm2 = null; window.addEventListener('touchmove', (e) => { if (e.touches.length > 1) window.__tm2 = e.defaultPrevented; }, { passive: true })`);
  const cy = g[1] + g[3] / 2;
  await p.touch('touchStart', [[gx - 40, cy], [gx + 40, cy]]); await sleep(20);
  for (let i = 1; i <= 4; i++) { await p.touch('touchMove', [[gx - 40 - i * 15, cy], [gx + 40 + i * 15, cy]]); await sleep(16); }
  await p.touch('touchEnd', []); await sleep(200);
  R.twoFinger = await p.ev(`window.__tm2`);
  if (R.twoFinger !== true) fail(`two-finger move on the game not refused (${R.twoFinger})`);
  R.backLinks = await p.ev(`document.querySelectorAll('.guide-back').length`);
  if (R.backLinks) fail(`${R.backLinks} "Back to the game" on a page with no pin`);
  R.errors = p.errors.slice();
  if (R.errors.length) fail(`${R.errors.length} console errors`);
  return R;
}

async function phone(p, base, game) {
  const R = { game, fails: [] };
  const fail = (m) => R.fails.push(m);
  const [W, H] = PHONE;
  await p.size(W, H, true);
  if (!(await p.load(`${base}/${game}/`))) fail('splash never went');
  p.clearErrors();
  if (await p.ev(`document.body.classList.contains('guide-scrolls')`)) return scrollPage(p, base, game, R);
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
  // its contrast, on the pixels actually painted beside the words (16px 600 is
  // normal text: 4.5:1)
  const ground = await p.ev(`window.ZAM_GUIDE.groundBeside ? window.ZAM_GUIDE.groundBeside() : null`);
  R.contrast = ground && L.ink ? +Math.min(...ground.map((g) => contrast(hexRgb(L.ink), g))).toFixed(2) : null;
  if (R.contrast === null) fail('link contrast not measurable');
  else if (R.contrast < 4.5) fail(`link contrast ${R.contrast}:1 on its ground (${ground.map((g) => 'rgb(' + g + ')').join(', ')})`);
  // Does the card's body scroll? (its own detector says so: more content than view)
  const fit0 = await p.ev(`(() => { const f = window.ZAM_GUIDE.rulesFit; const r = typeof f === 'function' && f(); return r ? JSON.parse(JSON.stringify(r)) : null; })()`);
  R.scrolls = !!fit0 && (fit0.scrollMax > 0 || (fit0.contentH > fit0.viewportH));
  // a scroll-drag that starts on the link is not a tap; on a card whose body
  // scrolls, it scrolls it (DESIGN-SYSTEM 5.3: wheel, drag and touch all scroll)
  await p.drag(L.x + L.w / 2, L.y + L.h / 2, L.x + L.w / 2, L.y + L.h / 2 - 40, 6); await sleep(500);
  s = await p.ev(STATE); R.dragOpened = s.open;
  if (s.open) { fail('a drag on the link opened the guide'); await p.ev('ZAM_GUIDE.close()'); }
  const L2 = await p.ev(`(() => { const L = window.ZAM_GUIDE.link; return L ? Object.assign({}, L) : null; })()`);
  // the link's row went up with the body: gone (cut off) or its bottom edge
  // 20 higher, or as far as the card can scroll when that is less (Ricochet's
  // whole range at 390x844 is 18)
  const range = fit0 ? (fit0.scrollMax > 0 ? fit0.scrollMax : Math.max(0, fit0.contentH - fit0.viewportH)) : 0;
  const need = Math.max(4, Math.min(20, range - 2));
  R.fingerScroll = !L2 || (L2.t !== L.t && L2.y + L2.h < L.y + L.h - need);
  if (R.scrolls && !R.fingerScroll) fail('the rules card scrolls, but not by finger');
  if (R.fingerScroll) { await p.drag(L.x + L.w / 2, L.y + L.h / 2, L.x + L.w / 2, L.y + L.h / 2 + 80, 6); await sleep(400); }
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
    if (await p.ev(`document.body.classList.contains('guide-scrolls')`)) {
      // left scrollable: the guide can be scrolled to and no link is wanted
      row.wanted = await p.ev(`window.ZAM_GUIDE ? ZAM_GUIDE.wanted() : null`);
      row.ext = await p.ev(`Math.max(0, document.scrollingElement.scrollHeight - window.innerHeight)`);
      row.ok = row.wanted === false && row.ext > 0;
      if (!row.ok) row.err = row.wanted !== false ? `link wanted (${row.wanted})` : 'page does not scroll';
      out.push(row); continue;
    }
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
  let p = await openBrowser();
  try {
    while (queue.length) {
      const g = queue.shift();
      let r;
      const limit = (ms) => new Promise((_, j) => setTimeout(() => j(new Error(`no result in ${ms / 1000} s`)), ms));
      try {
        r = await Promise.race([phone(p, base, g), limit(240000)]);
        if (!QUICK) { r.sizes = await Promise.race([sweep(p, base, g), limit(600000)]); r.errors = r.errors.concat(p.errors.filter((e) => !r.errors.includes(e))); }
      } catch (e) {
        r = { game: g, fails: ['harness: ' + e.message] };
        p.close(); p = await openBrowser();          // whatever hung is not left running into the next game
      }
      results.push(r);
      const bad = (r.sizes || []).filter((x) => !x.ok).map((x) => x.size + (x.err ? ` (${x.err})` : x.fits === false ? ' (card does not fit)' : x.link !== x.wanted ? ` (link ${x.link}, wanted ${x.wanted})` : ' (link off screen)'));
      const fitN = (r.sizes || []).filter((x) => x.fits != null).length;
      if (r.mode === 'scrolls') console.log(`${(r.fails.length || bad.length) ? 'FAIL' : 'ok  '} ${g.padEnd(9)} SCROLLS  page ${r.extent ?? '-'}px  guide ${r.toGuide ? (r.toGuide.y > 100 && Math.abs(r.toGuide.infoTop) <= 40 ? 'reached' : 'NOT reached') : '-'}  game-swipe ${r.swipe ?? '-'}  game refuses ${['contextmenu', 'gesture'].filter((k) => r[k] && r[k].game).concat(r.twoFinger ? ['two-finger'] : []).join('+') || 'nothing'}  guide allows ${['contextmenu', 'gesture'].filter((k) => r[k] && r[k].guide === false).join('+') || 'nothing'}  sizes ${r.sizes ? (r.sizes.length - bad.length) + '/' + r.sizes.length : '-'}  errors ${(r.errors || []).length}`);
      else console.log(`${(r.fails.length || bad.length) ? 'FAIL' : 'ok  '} ${g.padEnd(9)} swipe ${r.swipe ?? '-'}  card-scroll ${r.scrolls ? (r.fingerScroll ? 'finger' : 'NO-FINGER') : 'none'}  extent ${r.extent ?? '-'}  link ${r.link ? r.link.w + 'x' + r.link.h : '-'} ${r.contrast ? r.contrast + ':1' : ''}  tap ${r.afterTap ? (r.afterTap.open ? 'opens' : 'NO') : '-'}  back ${r.afterBack ? (!r.afterBack.open && !r.afterBack.y ? 'pins' : 'NO') : '-'}  sizes ${r.sizes ? (r.sizes.length - bad.length) + '/' + r.sizes.length : '-'}  fit-detector ${r.sizes ? (fitN ? fitN + ' sizes' : 'none') : '-'}  errors ${(r.errors || []).length}`);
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
