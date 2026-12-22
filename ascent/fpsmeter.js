// THE TEST LINK'S COUNTER, only with ?fps=1 in the address (index.html loads this file for nothing else): the seconds from the
// address opened to the cover gone, then 30 s of play counted a second at a time, then a summary that stays up to be read off
// the phone. It sends nothing anywhere. Time a phone over https only: over http iOS runs the script about ten times slower.
(() => {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);top:env(safe-area-inset-top,0);z-index:2147483647;background:#111;color:#fff;font:600 16px/1.35 sans-serif;padding:6px 12px;border-radius:0 0 8px 8px;pointer-events:none;white-space:pre;text-align:center';
  const say = (s) => { if (!box.parentNode && document.body) document.body.appendChild(box); box.textContent = s; };
  const SECS = 30; let ready = 0, t0 = 0, last = 0, n = 0, secN = 0, secAt = 0, worst = 0, slow = 0, hid = false; const per = [];
  const saved = () => { const e = performance.getEntriesByType('resource').find((r) => /render3d\.js/.test(r.name)); return e ? (e.transferSize > 0 ? 'files downloaded' : 'files saved from before') : ''; };
  const wait = setInterval(() => { if (!ready) say('Loading ' + (performance.now() / 1000).toFixed(0) + ' s'); }, 250);
  document.addEventListener('visibilitychange', () => { if (document.hidden && ready && per.length < SECS) hid = true; });
  const tick = (t) => {
    if (!t0) { t0 = secAt = last = t; requestAnimationFrame(tick); return; }
    const d = t - last; last = t; n++; secN++; if (d > worst) worst = d; if (d > 100) slow++;
    if (t - secAt >= 1000) { per.push(secN * 1000 / (t - secAt)); secN = 0; secAt = t; if (per.length < SECS) say('Ready in ' + ready.toFixed(1) + ' s\nPlay on: ' + (SECS - per.length) + ' s left, ' + per[per.length - 1].toFixed(0) + ' frames a second'); }
    if (t - t0 < SECS * 1000) { requestAnimationFrame(tick); return; }
    const low = per.slice().sort((a, b) => a - b);
    say('DONE. Please take a screenshot' + (hid ? '\n(the page was left: run it again)' : '') + '\nReady in ' + ready.toFixed(1) + ' s (' + saved() + ')\nFrames a second: ' + (n * 1000 / (t - t0)).toFixed(0) + ' on average, ' + low[0].toFixed(0) + ' at the lowest\nLongest freeze: ' + (worst / 1000).toFixed(2) + ' s. Freezes over 0.1 s: ' + slow + '\n' + location.protocol.replace(':', ''));
  };
  addEventListener('splash-done', () => { if (ready) return; ready = performance.now() / 1000; clearInterval(wait); requestAnimationFrame(tick); }, { once: true });
})();
