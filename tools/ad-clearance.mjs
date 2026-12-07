/* Zamborin · how far is every ad from the game? (2026-12-07)

   Google asks for at least 150px between a content ad and a game, or no ad on
   the page: a player's pointer leaves the canvas mid-move and lands on whatever
   is beside it. shared/chrome.css keeps the slots that far out. This measures
   it, on every game page, at every size in SIZES.

   Ads are off on the site, so each page is put in the state of the day they go
   on: shared/ads.js is run again with stand-in unit ids and the network call
   replaced by a counter. That is ads.js's own path (it sets ads-on, skips a
   slot it cannot see, fills the rest), not a copy of it.

   A size FAILS when, with ads on:
     - a visible slot is under 150px from the game frame (.game-wrap);
     - a visible slot is not filled (an empty "AD" placeholder on show);
     - the frame is narrower than the game's own --canvas-w (squashed);
     - the page scrolls sideways;
     - an "AD · 320 × 50" box is drawn on the canvas (Tessera and Untangle
       used to, on a phone, the moment ads-on was set).

   Serves --root itself (default: this checkout), so the null test is
   --root <the old build>: it must fail there.

     node --experimental-websocket tools/ad-clearance.mjs [--root DIR] [--jobs N] [--scrollbar PX] [--json FILE] [game ...]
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
const ROOT = path.resolve(opt('--root', path.join(HERE, '..')));
const JOBS = +opt('--jobs', 4);
const JSON_OUT = opt('--json', null);
// A classic scrollbar, as Windows draws one, takes its width from the page;
// the headless shell's own scrollbars take none. --scrollbar 17 measures that.
const SCROLLBAR = +opt('--scrollbar', 0);
const CLEAR = 150;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ALL = fs.readdirSync(ROOT).filter((d) => {
  if (['chemistry', 'relic', 'flyover'].includes(d)) return false;   // redirected on the site
  const f = path.join(ROOT, d, 'index.html');
  return fs.existsSync(f) && /<body[^>]*class="[^"]*game-content-page/.test(fs.readFileSync(f, 'utf8'));
}).sort();
const GAMES = args.length ? args : ALL;

// w, h, touch. 1152 is where game pages first show ads; 1259/1260 straddle the
// sidebar's breakpoint; 1366 x 1024 touch is an iPad on its side, which is wide
// enough for the sidebar and lays the game out as a phone.
const SIZES = [
  [1024, 768, false], [1152, 800, false], [1259, 800, false], [1260, 800, false], [1280, 800, false],
  [1366, 768, false], [1440, 900, false], [1536, 864, false], [1920, 1080, false],
  [390, 844, true], [1366, 1024, true],
];

async function serve(root) {
  const port = 5900 + Math.floor(Math.random() * 300);
  const srv = spawn('python3', ['-m', 'http.server', String(port), '--bind', '127.0.0.1', '--directory', root], { stdio: 'ignore' });
  process.on('exit', () => { try { srv.kill('SIGKILL'); } catch (e) {} });
  for (let i = 0; i < 50; i++) { try { await fetch(`http://127.0.0.1:${port}/`); return `http://127.0.0.1:${port}`; } catch (e) { await sleep(100); } }
  throw new Error('server did not start');
}

async function openBrowser() {
  const port = 9300 + Math.floor(Math.random() * 300);
  const dir = `/tmp/ad-clearance-${port}`;
  const chrome = launch(['--headless=new', `--remote-debugging-port=${port}`, '--no-first-run', '--no-default-browser-check',
    `--user-data-dir=${dir}`, '--mute-audio', 'about:blank'], { stdio: 'ignore' });
  const kill = () => { try { chrome.kill('SIGKILL'); } catch (e) {} try { fs.rmSync(dir, { recursive: true, force: true }); } catch (e) {} };
  let page;
  for (let i = 0; i < 100 && !page; i++) {
    try { page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page'); } catch (e) {}
    if (!page) await sleep(100);
  }
  if (!page) { kill(); throw new Error('Chrome did not start'); }
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => { kill(); j(new Error('socket')); }; });
  let id = 0; const pending = new Map();
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); } };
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
  await send('Page.enable'); await send('Runtime.enable');
  // Record every string a canvas draws, from before any page script runs.
  await send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { window.__drawn = new Set();
    const f = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (t, ...a) { if (window.__drawn.size < 5000) window.__drawn.add(String(t)); return f.call(this, t, ...a); }; })()` });
  let touchOn = false;
  const size = async (w, h, touch) => {
    touchOn = touch;
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: touch });
    await send('Emulation.setTouchEmulationEnabled', { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
  };
  const load = async (url) => {
    await send('Page.navigate', { url: 'about:blank' }); await sleep(100);
    await send('Page.navigate', { url });
    // Wait for the cover to lift: a game draws nothing under it, so a check on
    // the canvas made before then can only pass. On a touch screen Marble's and
    // Litmus's covers wait for a tap, which they get.
    let gone = false;
    for (let i = 0; i < 150 && !gone; i++) {
      await sleep(100);
      try { gone = await ev(`document.readyState === 'complete' && !document.getElementById('splash')`); } catch (e) {}
      if (!gone && touchOn && (i === 50 || i === 100)) {
        const c = await ev(`(() => { const s = document.getElementById('splash'); if (!s) return null; const r = s.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`).catch(() => null);
        if (c) { await touch('touchStart', [c]); await sleep(60); await touch('touchEnd', []); }
      }
    }
    await sleep(600);
    return gone;
  };
  const touch = (type, pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], i) => ({ x, y, id: i, radiusX: 2, radiusY: 2, force: 1 })) });
  return { ev, size, load, close() { try { ws.close(); } catch (e) {} kill(); } };
}

// Switch ads on through ads.js itself, then measure.
const MEASURE = `(async () => {
  if (${SCROLLBAR}) {
    const st = document.createElement('style');
    st.textContent = 'html { overflow-y: scroll } ::-webkit-scrollbar { width: ${SCROLLBAR}px; background: #333 }';
    document.head.appendChild(st); void document.body.offsetWidth;
  }
  let src = await (await fetch('/shared/ads.js', { cache: 'no-store' })).text();
  src = src.replace("leaderboard: ''", "leaderboard: '1111111111'").replace("medrec: ''", "medrec: '2222222222'")
           .replace('(window.adsbygoogle = window.adsbygoogle || []).push({});', 'window.__pushes = (window.__pushes || 0) + 1;');
  if (!src.includes('1111111111') || !src.includes('2222222222') || !src.includes('__pushes')) return { error: 'ads.js no longer has the shape this tool stands in for' };
  window.__drawn.clear();
  (0, eval)(src);
  // A canvas that reacts to ads-on does so on its next draw: give it a re-fit
  // (every game redraws on resize) and a few frames.
  dispatchEvent(new Event('resize'));
  await new Promise((r) => setTimeout(r, 600));
  const B = document.body, de = document.documentElement;
  const wrap = document.querySelector('.game-wrap');
  if (!wrap) return { error: 'no .game-wrap' };
  const g = wrap.getBoundingClientRect();
  const gap = (r) => Math.round(Math.hypot(Math.max(0, r.left - g.right, g.left - r.right), Math.max(0, r.top - g.bottom, g.top - r.bottom)));
  const vis = [...document.querySelectorAll('.ad-slot')].filter((el) => el.offsetWidth > 0 && el.offsetHeight > 0);
  const slots = vis.map((el) => ({ kind: el.classList.contains('ad-medrec') ? 'medrec' : 'leaderboard',
    gap: gap(el.getBoundingClientRect()), filled: !!el.querySelector('ins.adsbygoogle') }));
  return {
    adsOn: B.classList.contains('ads-on'),
    mode: B.classList.contains('mode-mobile') ? 'mobile' : 'desktop',
    scrollbar: innerWidth - de.clientWidth,
    canvasW: Math.round(parseFloat(getComputedStyle(B).getPropertyValue('--canvas-w'))) || null,
    gameW: Math.round(g.width), gameTop: Math.round(g.top),
    slots, pushes: window.__pushes || 0,
    sideways: de.scrollWidth - de.clientWidth,
    canvasAd: [...window.__drawn].filter((t) => /^AD\\s*·/.test(t)),
    drawnTexts: window.__drawn.size,
  };
})()`;

function judge(m, touch) {
  const f = [];
  if (m.error) return [m.error];
  if (m.coverStayed) f.push('the cover never lifted, so the canvas was not checked');
  if (!m.drawnTexts) f.push('the canvas drew no text, so the "AD" box check saw nothing');
  if (!m.adsOn) f.push('ads-on was not set');
  for (const s of m.slots) {
    if (s.gap < CLEAR) f.push(`${s.kind} ${s.gap}px from the game`);
    if (!s.filled) f.push(`${s.kind} on show and unfilled`);
  }
  if (m.mode === 'desktop' && m.canvasW && m.gameW < m.canvasW) f.push(`game squashed to ${m.gameW} (frame ${m.canvasW})`);
  if (m.sideways > 0) f.push(`page scrolls sideways ${m.sideways}px`);
  if (m.canvasAd.length) f.push(`canvas draws "${m.canvasAd[0]}"`);
  if (m.pushes !== m.slots.filter((s) => s.filled).length && m.pushes < m.slots.length) f.push(`${m.pushes} ad requests for ${m.slots.length} visible slots`);
  // Keyed on the layout the game chose, not on the touch screen: Mobile lays an
  // iPad on its side out as desktop, with the slots 150px clear as anywhere.
  if (m.mode === 'mobile' && m.slots.length) f.push(`${m.slots.length} slot(s) on show in the phone layout`);
  return f;
}

const base = await serve(ROOT);
const queue = GAMES.flatMap((g) => SIZES.map((s) => [g, s]));
const results = [];
async function worker() {
  const p = await openBrowser();
  try {
    while (queue.length) {
      const [game, [w, h, touch]] = queue.shift();
      let m;
      // A page that had not finished arriving (a 3D cover still up, nothing drawn
      // yet, a fetch that lost a race with four other browsers) is measured
      // again once rather than reported: those say nothing about the ads.
      for (let attempt = 0; attempt < 2; attempt++) {
      try {
        await p.size(w, h, touch);
        const lifted = await p.load(`${base}/${game}/`);
        m = await p.ev(MEASURE);
        if (!lifted) m.coverStayed = true;
      }
      catch (e) { m = { error: String(e.message || e).slice(0, 120) }; }
      if (!(m.error || m.coverStayed || !m.drawnTexts)) break;
      }
      results.push({ game, size: `${w}x${h}${touch ? ' touch' : ''}`, ...m, fails: judge(m, touch) });
    }
  } finally { p.close(); }
}
await Promise.all(Array.from({ length: Math.min(JOBS, queue.length) }, worker));

// One line per size: how many slots showed, the nearest one, and every failure.
console.log(`root ${ROOT}\n${GAMES.length} games x ${SIZES.length} sizes, an ad must stand ${CLEAR}px clear of the game\n`);
for (const [w, h, touch] of SIZES) {
  const key = `${w}x${h}${touch ? ' touch' : ''}`;
  const rs = results.filter((r) => r.size === key);
  const gaps = rs.flatMap((r) => (r.slots || []).map((s) => s.gap));
  const counts = [...new Set(rs.map((r) => (r.slots || []).length))].sort().join('/');
  const bad = rs.filter((r) => r.fails.length);
  console.log(`${key.padEnd(16)} slots shown ${counts.padEnd(5)} nearest ${gaps.length ? Math.min(...gaps) + 'px' : '-'}`.padEnd(52) +
    (bad.length ? `FAIL ${bad.length}/${rs.length}` : `pass ${rs.length}/${rs.length}`) + `  (scrollbar ${rs[0]?.scrollbar ?? '?'}px)`);
  for (const r of bad) console.log(`    ${r.game}: ${r.fails.join('; ')}`);
}
const failed = results.filter((r) => r.fails.length).length;
console.log(`\n${failed ? `FAIL: ${failed} of ${results.length} pages-at-a-size` : `PASS: all ${results.length}`}`);
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(results, null, 2));
process.exit(failed ? 1 : 0);
