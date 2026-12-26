/* ============================================================
   Zamborin · the game page on a phone, and the guide under it

   THE PROBLEM (2026-12-05, the owner, on an iPhone). A swipe on the game
   scrolled the page away, a long press brought up the selection loupe and the
   Copy / Look Up callout, and a pinch or a double tap zoomed the page. Every
   game page did it. chrome.css pins a game page's body under 1152px, but every
   page undid that pin so its written guide (.game-info) could be scrolled to.

   THE OWNER'S CHOICE: the game is locked, the guide is reached by a link.
   - Under 1152px the page stays pinned: no scroll, no selection, no callout,
     no pinch, no double-tap zoom (the CSS is in chrome.css, beside the pin).
   - The rules card carries a "Read the full guide" link, drawn by the game
     with ZAM_GUIDE.drawLink. A tap on it calls ZAM_GUIDE.open(): the page is
     unpinned (body.guide-open) and scrolls to the guide.
   - "Back to the game", at the guide's top and end, or scrolling back up to
     the top, scrolls to the game and pins the page again.

   WHAT A GAME DOES (play.js), all of it behind `window.ZAM_GUIDE &&`, so a
   portal package or an app that does not load this file draws no link:
     1. While laying out the rules card: if ZAM_GUIDE.wanted(), reserve the
        link as the first row of the card's body, ZAM_GUIDE.ROW high with
        ZAM_GUIDE.GAP under it, so it is seen without scrolling.
     2. While drawing it: box = ZAM_GUIDE.drawLink(ctx, cx, rowTop, clip).
        `clip` is the body's visible band { top, bottom } when the body scrolls;
        the box comes back cut to it, or null when the row is out of view.
     3. On a TAP (not a scroll-drag) inside that box while the rules card is
        up: ZAM_GUIDE.open(), and nothing else happens to the card.
     4. ZAM_GUIDE.openRules = () => { ...show the rules card... } so a
        harness can open it (tools/guide-lock.mjs).

   iOS Safari zooms whatever the viewport tag says, so its gesture events and
   any two-finger move are refused while the page is pinned.

   A PAGE THAT KEEPS ITS SCROLL: <body class="game-content-page guide-scrolls">.
   Fold has no rules card to carry the link, and the owner chose (2026-12-05)
   to leave its page scrollable rather than give it one. There the page is
   never pinned and no link is wanted: the guide is reached by scrolling, as
   before. Only the game itself (.game-wrap) still refuses a pinch, a two-finger
   move and the long-press callout; the guide's text selects and zooms.
   ============================================================ */
(function () {
  'use strict';

  var doc = document, root = doc.documentElement;
  var mq = window.matchMedia ? window.matchMedia('(max-width: 1151px)') : { matches: false };
  var reduced = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  function body() { return doc.body; }
  function info() { return doc.querySelector('.game-info'); }
  function isGamePage() { var B = body(); return !!B && B.classList.contains('game-content-page'); }
  function isOpen() { var B = body(); return !!B && B.classList.contains('guide-open'); }
  // A game page the owner left scrollable (Fold): never pinned.
  function scrolls() { var B = body(); return !!B && B.classList.contains('guide-scrolls'); }
  // The page is pinned: a game page under the breakpoint with the guide shut.
  function pinned() { return mq.matches && isGamePage() && !scrolls() && !isOpen(); }
  // Refuse this zoom or callout: anywhere on a pinned page; on a page that
  // scrolls, only on the game.
  function guarded(e) {
    if (pinned()) return true;
    var t = e && e.target;
    return mq.matches && isGamePage() && scrolls() && !!(t && t.closest && t.closest('.game-wrap'));
  }

  var last = null;                // the canvas and points the last link was drawn at
  var api = {
    ROW: 44,                      // the link's row: a 44 high touch target
    GAP: 8,                       // between it and the first rule
    LABEL: 'Read the full guide',
    link: null,                   // the last link drawn, in CSS pixels { x, y, w, h, t } (for a harness)
    openRules: null,              // set by the game: show its rules card (for a harness)

    /* The rules card carries the link only where the page is pinned (so the
       guide cannot be scrolled to) and there is a guide to open. An embed has
       none: embed mode hides .game-info. */
    wanted: function () {
      return mq.matches && isGamePage() && !scrolls() && !root.classList.contains('embed') && !!info();
    },
    pinned: pinned,
    scrolls: scrolls,
    isOpen: isOpen,

    /* Draw the link centred on cx in a row ROW high whose top is y, in the
       ctx's own units. Coral text, underlined, no number: it is a link, not a
       rule. The coral is the accent-text token (#FF6B5C, for a dark card); on a
       light card pass { light: true } for the accent token (#C24A39), because
       accent-text on white is 2.80:1 (DESIGN-SYSTEM 1.4). Returns its touch box
       in the same units, at least 44 high, cut to `clip` ({ top, bottom }) when
       given, or null when none of it is visible. */
    drawLink: function (ctx, cx, y, clip, opts) {
      var light = !!(opts && opts.light), ink = '';
      try { ink = getComputedStyle(root).getPropertyValue(light ? '--accent' : '--accent-text').trim(); } catch (e) { /* no styles yet */ }
      ink = ink || (light ? '#C24A39' : '#FF6B5C');
      ctx.save();
      ctx.font = '600 16px Inter, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = ink;
      var tw = ctx.measureText(api.LABEL).width;
      ctx.fillText(api.LABEL, cx, y + 22);
      ctx.fillRect(cx - tw / 2, y + 32, tw, 1.5);
      var m = null;
      try { m = ctx.getTransform(); } catch (e) { /* very old canvas */ }
      ctx.restore();
      var top = y, bot = y + api.ROW;
      if (clip) { top = Math.max(top, clip.top); bot = Math.min(bot, clip.bottom); }
      if (bot - top < 1) { api.link = null; return null; }
      var box = { x: cx - tw / 2 - 16, y: top, w: tw + 32, h: bot - top };
      api.link = toCss(ctx, box);
      // Where to read the ground the words are painted on: beside them, at
      // their middle, in the padding left and right (for a harness only).
      if (api.link && m) {
        var gy = y + 22, pts = [[cx - tw / 2 - 8, gy], [cx + tw / 2 + 8, gy]].map(function (q) {
          return [m.a * q[0] + m.c * q[1] + m.e, m.b * q[0] + m.d * q[1] + m.f];
        });
        last = { canvas: ctx.canvas, pts: pts };
        api.link.ink = ink;
      }
      return box;
    },
    /* The painted ground beside the last link drawn, as [[r, g, b], ...] (for
       a harness: contrast is measured on the painted pixel). */
    groundBeside: function () {
      if (!last) return null;
      try {
        var c2 = last.canvas.getContext('2d');
        if (!c2) return null;
        return last.pts.map(function (q) { var d = c2.getImageData(Math.round(q[0]), Math.round(q[1]), 1, 1).data; return [d[0], d[1], d[2]]; });
      } catch (e) { return null; }
    },
    inBox: function (box, x, y) {
      return !!box && x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
    },

    open: open,
    close: close
  };

  // A box in the ctx's units to CSS pixels on the page, through the ctx's
  // transform and the canvas's on-screen size. Only for a harness to aim at.
  function toCss(ctx, b) {
    try {
      var c = ctx.canvas;
      if (!c || !c.getBoundingClientRect || !c.isConnected) return null;
      var r = c.getBoundingClientRect(), m = ctx.getTransform();
      var sx = r.width / c.width, sy = r.height / c.height;
      var x0 = m.a * b.x + m.c * b.y + m.e, y0 = m.b * b.x + m.d * b.y + m.f;
      var x1 = m.a * (b.x + b.w) + m.c * (b.y + b.h) + m.e, y1 = m.b * (b.x + b.w) + m.d * (b.y + b.h) + m.f;
      return { x: r.left + x0 * sx, y: r.top + y0 * sy, w: (x1 - x0) * sx, h: (y1 - y0) * sy, t: performance.now() };
    } catch (e) { return null; }
  }

  // ---------- open and close ----------
  var away = false;               // scrolled well down into the guide since it opened

  function open() {
    var el = info();
    if (!el || !isGamePage()) return false;
    body().classList.add('guide-open');
    away = false;
    requestAnimationFrame(function () {
      el.scrollIntoView({ behavior: reduced.matches ? 'auto' : 'smooth', block: 'start' });
    });
    return true;
  }

  function close() {
    if (!isGamePage()) return;
    body().classList.remove('guide-open');
    away = false;
    window.scrollTo(0, 0);
    // The game measures the viewport, and opening the guide may have moved the
    // URL bar; let it fit itself again.
    window.dispatchEvent(new Event('resize'));
  }

  // ---------- while pinned, nothing answers but the game ----------
  ['gesturestart', 'gesturechange', 'gestureend'].forEach(function (ev) {
    doc.addEventListener(ev, function (e) { if (guarded(e)) e.preventDefault(); }, { passive: false });
  });
  doc.addEventListener('touchmove', function (e) {
    if (e.touches && e.touches.length > 1 && guarded(e)) e.preventDefault();
  }, { passive: false });
  doc.addEventListener('contextmenu', function (e) { if (guarded(e)) e.preventDefault(); });

  // Scrolled back up to the game: pin it again.
  window.addEventListener('scroll', function () {
    if (!isOpen()) return;
    if (window.scrollY > 80) away = true;
    else if (away && window.scrollY < 4) close();
  }, { passive: true });

  // ---------- "Back to the game", at the guide's top and end ----------
  function backLink() {
    var a = doc.createElement('a');
    a.className = 'back-link guide-back';
    a.href = '#';
    a.textContent = 'Back to the game';
    a.addEventListener('click', function (e) { e.preventDefault(); close(); });
    return a;
  }
  function addBackLinks() {
    var el = info();
    // A page that scrolls has no pinned game to go back to.
    if (!el || !isGamePage() || scrolls() || el.querySelector('.guide-back')) return;
    el.insertBefore(backLink(), el.firstChild);
    el.appendChild(backLink());
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', addBackLinks);
  else addBackLinks();

  window.ZAM_GUIDE = api;
}());
