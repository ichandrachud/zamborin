/* ============================================================
   MOBILE · a Zamborin Game

   A hanging mobile, suspended from a hook. Rods pivot at fixed points, and from
   each end hangs another rod or an empty string. Below is a tray of shapes.
   The area of a shape is its weight. Hang them so the whole thing sits level.

   THIS IS NOT A PUZZLE AND IS NOT TRYING TO BE. It was nearly abandoned for
   failing a deduction gate — a solver with exact weights walks it downhill
   every time. But the design withholds those weights: the shapes are irregular,
   and a piece 20% heavier is only about 9% wider. Measured against people
   instead of solvers (re-run 2026-12-14), at about eight hooks a careful player
   succeeds 63% of the time and a careless one 45%, and an unrealistically good
   eye (53%) adds nothing over an ordinary attentive one. The skill is patience,
   not acuity. See mobile/craft.js, and re-run it rather than quote this.

   WHICH IS WHY THE SETTLING IS SLOW. It is not friction to make guessing
   expensive. Watching a mobile find its level IS the game. Everything sways
   together, because every rod carries whatever hangs beneath it.
   ============================================================ */
(() => {
  'use strict';

  const M = window.MOBILE_MODEL;
  const UI = window.ZAM_UI;          // the shared button system
  const PACK = window.MOBILE_PACK || [];
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  let LW = 390, LH = 844;

  // Every value here is read off mobile/references/mobile.svg rather than
  // chosen. The wires are a hairline grey, not black, and there is a hierarchy
  // of joints: a big soft one where the whole thing hangs, a firm black one at
  // each rod's pivot, and a small grey one at each rod end.
  const INK = '#231F20';
  const WIRE = '#939393', WIRE_W = 0.9;      // hairline, at any size
  const PIVOT = '#231F20', JOINT = '#414042', TOP_PIVOT = '#565656';
  const SHAPES = window.MOBILE_SHAPES || [];
  // The forms arrive as silhouettes, so colour is the game's to give. These are
  // the fills from the reference file plus the orange and black the style reaches
  // for constantly.
  /* M1. The original palette by default, because the colour IS the charm and
     recolouring it permanently would be vandalism. But this is the only LIGHT
     game on the site, a
     #EAEAEA to #FFFFFF ground with a white tray, and four of these fall under
     the 3:1 bar for a graphical object on it: yellow at 1.36, sky at 1.60,
     green at 2.01, orange at 2.02. That is not decorative. The one rule this
     game has is that the AREA of a shape is its weight, so a shape's edge
     carries the only information there is, and a shape you cannot see is a
     shape you cannot weigh.
     So it is a switch, the way Stained and Kaleido offer theirs. The four that
     fail are DARKENED ALONG THEIR OWN HUE rather than replaced, so the second
     second palette reads as a deeper version of the same set rather than a
     different one. All ten clear
     3:1 against both the tray and the ground; the six that already passed are
     untouched. */
  const PALETTE_ORIGINAL = ['#E4E41F', '#E41F1F', '#546AE7', '#8FD7F1', '#952478',
                          '#5DCF37', '#FFA200', '#F6134C', '#231F20', '#414042'];
  const PALETTE_AA     = ['#878712', '#E41F1F', '#546AE7', '#5C8A9A', '#952478',
                          '#429427', '#B67400', '#F6134C', '#231F20', '#414042'];
  const PAL_KEY = 'zamborin-mobile.palette';
  let useAA = (() => { try { return localStorage.getItem(PAL_KEY) === 'aa'; } catch (e) { return false; } })();
  function setPalette(aa) {
    useAA = aa;
    try { localStorage.setItem(PAL_KEY, aa ? 'aa' : 'original'); } catch (e) {}
  }
  const PALETTE = PALETTE_ORIGINAL;   // length only; tint() picks the live one
  // NEXT_RED is a FILL under white type, so it has to hold 4.5:1. #FF0000 measured
  // 4.00. #E4001B measures 4.87 and reads as the same red.
  const TRAY_BG = '#FFFFFF', NEXT_RED = '#E4001B';

  // ---------- sound ----------
  const sfx = window.ZSFX ? window.ZSFX.create({ storageKey: 'zamborin-mobile.sound' }) : null;
  const snd = {
    on: () => !!(sfx && sfx.isOn()),
    ready() { if (sfx) sfx.ensureAudio(); },
    toggle() { if (!sfx) return; sfx.setOn(!sfx.isOn()); if (sfx.isOn()) sfx.tone(880, 0.05, 0.03, 'sine'); },
    lift() { if (sfx) sfx.tone(660, 0.04, 0.012, 'sine'); },
    hang() { if (sfx) { sfx.tone(392, 0.09, 0.020, 'sine'); sfx.noise(0.03, 2400, 1.4, 0.007); } },
    drop() { if (sfx) sfx.tone(294, 0.07, 0.016, 'sine'); },
    settle() { if (sfx) sfx.tone(523.25, 0.14, 0.018, 'sine'); },
    win() { if (sfx) sfx.arpeggio(392, 0.13, 3); },
  };

  // ---------- MODE + CANVAS ----------
  // A touchscreen is not a phone. The old test was `coarse pointer OR narrow`,
  // which sends every touch-capable laptop and every desktop monitor with a
  // touchscreen into the full-bleed phone layout however wide the window is.
  // Width decides; a coarse pointer only tips the balance for mid-size screens
  // like a tablet in landscape.
  const COARSE = matchMedia('(pointer: coarse)').matches;
  const MODE = (window.innerWidth < 768 || (COARSE && window.innerWidth < 1024)) ? 'mobile' : 'desktop';
  document.body.classList.add('mode-' + MODE);
  function setCanvasVars() {
    if (MODE === 'mobile') { LW = window.innerWidth || 390; LH = window.innerHeight || 844; }
    // The site-wide desktop frame, 760x600. These sculptures are portrait, so
    // they do not fill a landscape frame — but one frame across every game
    // matters more than one game filling its own.
    else { LW = 760; LH = 600; }
    document.body.style.setProperty('--canvas-w', LW + 'px');
    document.body.style.setProperty('--canvas-h', LH + 'px');
  }
  function resizeCanvas() {
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const r = canvas.getBoundingClientRect();
    const bW = Math.round((r.width || LW) * dpr), bH = Math.round((r.height || LH) * dpr);
    if (canvas.width !== bW) canvas.width = bW;
    if (canvas.height !== bH) canvas.height = bH;
    const s = Math.min(bW / LW, bH / LH);
    ctx.setTransform(s, 0, 0, s, 0, 0);
  }
  const wrap = canvas.parentElement;
  // The wrap and the canvas ELEMENT have to be given the same box, always.
  // chrome.css sizes #game from --canvas-w / --canvas-h, which are the LOGICAL
  // frame, so any branch here that shrank the wrap without shrinking the canvas
  // to match left a 760x600 canvas inside a smaller wrap under overflow:hidden,
  // and the game was simply cut off. Measured on 2026-08-21 at a 1280x620
  // window: wrap 588x464, canvas still 760x600, so 172px of width and 136px of
  // height were never on screen. Setting both in one place is what makes that
  // class of bug unrepresentable rather than merely fixed.
  function setBox(w, h) {
    w = Math.round(w); h = Math.round(h);
    wrap.style.width = w + 'px';
    wrap.style.height = h + 'px';
    canvas.style.width = w + 'px';
    canvas.style.height = h + 'px';
  }
  function fitFullscreen() {
    if (MODE === 'mobile') { setBox(window.innerWidth, window.innerHeight); return; }
    const a = LW / LH;
    if (document.body.classList.contains('focus-mode')) {
      const vw = window.innerWidth, vh = window.innerHeight;
      let cw = vw, ch = Math.round(vw / a);
      if (ch > vh) { ch = vh; cw = Math.round(vh * a); }
      setBox(cw, ch);
      return;
    }
    // The card is 760 tall and the wrap took that as a fixed height, so on any
    // window with less than that below the header — a laptop with a bookmarks
    // bar, which is most of them — the bottom of the card fell off the screen
    // and took the tray with it. Shrink to whatever height there actually is,
    // keeping the shape. Everything drawn is a fraction of the frame, so it
    // scales without changing the composition.
    const head = document.querySelector('.site-header');
    const top = head ? head.getBoundingClientRect().bottom : 0;
    // 28 either side: the page already puts a gap above the card, so taking
    // only one margin off left it sitting flush against the bottom edge.
    const avail = Math.max(360, window.innerHeight - top - 56);
    const ch = Math.min(LH, avail), cw = ch * a;
    setBox(cw, ch);
  }
  // The tray is packed for one shelf at one size. Repack whenever the layout
  // changes, or a phone's address bar folding away leaves the pieces where the
  // shelf used to be.
  function onResize() { if (MODE === 'mobile') setCanvasVars(); fitFullscreen(); resizeCanvas(); layout(); if (board) packTray(); }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 100));
  window.addEventListener('splash-done', onResize);

  // ---------- state ----------
  let board = null, level = 1, phase = 'play', uiButtons = [], raf = 0;
  let on = {};                 // hook id -> shape index
  let held = null;             // { i, x, y, from }
  let rods = {};               // rod id -> { a, w }  angle and angular velocity
  let unit = 24, anchorX = 195, anchorY = 90, trayY = 700;
  let settledAt = -1e9, wasSettled = false, lastT = 0;
  const LS = 'zamborin-mobile.level';
  const saveLevel = () => { try { localStorage.setItem(LS, String(level)); } catch (e) {} };
  const loadLevel = () => { try { const v = parseInt(localStorage.getItem(LS), 10); return (v >= 1 && v <= 999) ? v : 1; } catch (e) { return 1; } };

  // ---------- shapes ----------
  // Lifted from the Illustrator reference, normalised to unit area. Scaling by
  // sqrt(weight) means the drawn area IS the weight, exactly, which is the only
  // rule the game has. They are deliberate forms with flat tops and swelling
  // bottoms, not noise: a wobble generated from harmonics looked hand-drawn in
  // the wrong sense.
  // The weights are arbitrary numbers — only their RATIOS mean anything — so
  // the scale is set per level from the heaviest piece, and the shapes then
  // sit at the same proportion to the sculpture whatever the numbers happen to
  // be. Measured off the reference: the biggest shape is about a seventh of the
  // top rod's span, which is much bolder than a fixed constant was giving.
  let AREA_K = 0.085;
  function setShapeScale() {
    const heaviest = Math.max(...board.shapes);
    // In the mockups the biggest shape is about half the span of the rod it
    // hangs from, never as wide as one. 2.6 was letting a heavy piece rival its
    // own rod, which reads as clumsy.
    AREA_K = (2.05 * 2.05) / Math.max(1, heaviest);
  }
  // Each piece on a board gets its own form and colour, fixed for that level, so
  // a sculpture never repeats a silhouette if it can help it.
  let formOf = [], tintOf = [];
  function dealLooks() {
    const n = board.shapes.length;
    let seed = (board.level * 2654435761) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    const forms = SHAPES.map((_, i) => i), tints = PALETTE.map((_, i) => i);
    for (const arr of [forms, tints])
      for (let i = arr.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [arr[i], arr[j]] = [arr[j], arr[i]]; }
    formOf = []; tintOf = [];
    for (let i = 0; i < n; i++) { formOf.push(forms[i % forms.length]); tintOf.push(tints[i % tints.length]); }
  }
  const shapeOf = (i) => SHAPES[formOf[i] != null ? formOf[i] : i % Math.max(1, SHAPES.length)];
  const tint = (i) => {
    const P = useAA ? PALETTE_AA : PALETTE_ORIGINAL;
    return P[tintOf[i] != null ? tintOf[i] : i % P.length];
  };
  const shapeK = (i, w) => Math.sqrt(w * AREA_K) * unit;
  // how far the centroid sits below the point the string meets
  function shapeDrop(i, w) { const sh = shapeOf(i); return sh ? -sh.top * shapeK(i, w) : 0; }
  function shapeR(i, w) { const sh = shapeOf(i); return sh ? Math.abs(sh.top) * shapeK(i, w) : shapeK(i, w); }

  /* HOW WIDE A SHAPE ACTUALLY IS. shapeR above is a VERTICAL measure — the top
     extent, which is what the hanging string needs — and bounds() was using it
     as the horizontal half-width too. These are blobs, not circles: 25 of the
     28 forms are wider than that number, and the worst is 2.4x wider. That is
     why shapes hung off the edge of a phone while the fit loop reported the
     sculpture fitting with room to spare. Cached on the form: the polygons are
     fixed for the life of the page and bounds() runs on every resize. */
  function formHalfW(sh) {
    if (sh._halfW == null) {
      let m = 0;
      for (let n = 0; n < sh.pts.length; n++) { const a = Math.abs(sh.pts[n][0]); if (a > m) m = a; }
      sh._halfW = m;
    }
    return sh._halfW;
  }
  function shapeHalfW(i, w) { const sh = shapeOf(i); return sh ? formHalfW(sh) * shapeK(i, w) : shapeK(i, w); }

  function shapePath(i, w, cx, cy) {
    const sh = shapeOf(i);
    if (!sh) return null;
    const k = shapeK(i, w);
    ctx.beginPath();
    for (let n = 0; n < sh.pts.length; n++) {
      const x = cx + sh.pts[n][0] * k, y = cy + sh.pts[n][1] * k;
      n ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath();
    return sh;
  }
  // Draw a shape hanging from (hx, hy): its topmost point meets the string.
  // The string goes down first and the shape is painted over it, so the wire
  // ends at the shape's edge. It used to be drawn on top, running on into the
  // middle of the piece like a line drawn across it; the owner asked for it
  // hidden (2026-12-16). Where the top of a shape is not straight above its
  // hook, the short run of wire from the hook to the edge still shows.
  function drawHanging(i, w, hx, hy, alpha) {
    const sh = shapeOf(i);
    if (!sh) return;
    const cy = hy + shapeDrop(i, w);
    ctx.save();
    if (alpha != null) ctx.globalAlpha = alpha;
    ctx.strokeStyle = WIRE; ctx.lineWidth = WIRE_W;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx, cy); ctx.stroke();
    shapePath(i, w, hx, cy);
    ctx.fillStyle = tint(i); ctx.fill();
    ctx.restore();
  }

  // ---------- geometry ----------
  const weightAt = (id) => (on[id] != null ? board.shapes[on[id]] : 0);
  function totalUnder(node) {
    if (node.hook) return weightAt(node.id);
    return totalUnder(node.left) + totalUnder(node.right);
  }
  // Where everything is, given the current rod angles. Strings hang vertically
  // whatever the rod above is doing, which is what strings do.
  function place(node, x, y, out) {
    if (node.hook) { out.hooks[node.id] = { x, y }; return out; }
    const a = (rods[node.id] || { a: 0 }).a;
    const lx = x - node.L * unit * Math.cos(a), ly = y - node.L * unit * Math.sin(a);
    const rx = x + node.R * unit * Math.cos(a), ry = y + node.R * unit * Math.sin(a);
    out.rods.push({ node, x, y, lx, ly, rx, ry, a });
    place(node.left, lx, ly + node.dropL * unit, out);
    place(node.right, rx, ry + node.dropR * unit, out);
    return out;
  }
  const scene = () => place(board.tree, anchorX, anchorY, { hooks: {}, rods: [] });

  // The sculpture's true bounds at a given unit, at rest, including the shapes
  // hanging off it. Everything about fitting it on screen comes from this.
  function bounds(u) {
    const save = unit; unit = u;
    const zero = {}; forEachRod(board.tree, (n) => zero[n.id] = { a: 0, w: 0 });
    const keep = rods; rods = zero;
    const sc = place(board.tree, 0, 0, { hooks: {}, rods: [] });
    rods = keep;
    const biggest = Math.max(...board.shapes);
    const xs = [], ys = [0];
    for (const r of sc.rods) { xs.push(r.lx, r.rx); ys.push(r.y); }
    /* Any shape can end up on any hook, so the width has to assume the widest
       one at the heaviest weight. The old code asked shapeR for form 0 and used
       it on every hook, which was wrong twice over: the wrong dimension, and
       the wrong form. The vertical term keeps shapeR deliberately — that IS a
       vertical measure and the height behaviour is not what broke. */
    let hw = 0;
    for (let i = 0; i < board.shapes.length; i++) hw = Math.max(hw, shapeHalfW(i, biggest));
    const rr = shapeR(0, biggest);
    for (const id in sc.hooks) {
      xs.push(sc.hooks[id].x - hw, sc.hooks[id].x + hw);
      ys.push(sc.hooks[id].y + rr * 2.2);
    }
    unit = save;
    const x0 = Math.min(...xs), x1 = Math.max(...xs);
    return { w: x1 - x0, h: Math.max(...ys), midx: (x0 + x1) / 2 };
  }

  function layout() {
    if (!board) return;
    // Everything here is a fraction of the mockups, which are 393x852:
    // the tray is a white panel filling the bottom 156 of 852, and the
    // sculpture has the whole of the rest.
    // In the mockups the hanging wire runs from the top edge down to about 95
    // of 852 before the first rod. Starting the sculpture at 24 put its top rod
    // hard against the edge with no wire to hang from.
    const TRAY_F = 156 / 852, TOP_F = 95 / 852;
    trayY = Math.round(LH * (1 - TRAY_F));
    const top = Math.round(LH * TOP_F);
    const availW = LW - 20;
    const availH = (phase === 'play' ? trayY - 14 : LH * 0.88) - top;

    unit = 6;
    for (let u = 40; u >= 6; u--) {
      const b = bounds(u);
      if (b.w <= availW && b.h <= availH) { unit = u; break; }
    }
    const at = bounds(unit);
    anchorX = Math.round(LW / 2 - at.midx);
    anchorY = Math.round(top + Math.max(0, (availH - at.h) * 0.34));
  }

  function forEachRod(node, fn) { if (node.hook) return; fn(node); forEachRod(node.left, fn); forEachRod(node.right, fn); }

  // ---------- physics ----------
  // A rod hangs level when the torques match. Off balance it leans, by an
  // amount that saturates so a wildly wrong rod does not spin. It springs
  // toward that lean and is damped, so hanging a shape sets the whole thing
  // swaying and it takes a few seconds to say what it thinks.
  const MAX_LEAN = 0.30, K = 9, C = 2.2;
  function step(dt) {
    forEachRod(board.tree, (node) => {
      const r = rods[node.id] || (rods[node.id] = { a: 0, w: 0 });
      const wl = totalUnder(node.left), wr = totalUnder(node.right);
      const err = wl * node.L - wr * node.R;
      const scale = Math.max(1, (wl * node.L + wr * node.R) * 0.5);
      const target = -MAX_LEAN * Math.tanh(err / scale);   // left heavy leans left down
      r.w += (-K * (r.a - target) - C * r.w) * dt;
      r.a += r.w * dt;
    });
  }
  const stillMoving = () => Object.values(rods).some(r => Math.abs(r.w) > 0.0015);
  /* Say something the moment the last piece is hung, rather than leaving the
     player to work out from a motionless sculpture whether they have finished.
     Balance is computed from the weights, not from the physics, so the answer
     is known immediately — there is nothing to wait for. Taking a piece back
     off returns to play and the verdict clears. */
  const VERDICT_FADE = 420;
  function verdict() {
    if (phase === 'menu') return;
    if (!allHung()) { if (phase !== 'play') { phase = 'play'; layout(); } return; }
    if (phase === 'won' || phase === 'unbalanced') return;
    settledAt = performance.now();
    if (levelNow()) { phase = 'won'; T().levelComplete(level, 0); snd.win(); }
    else { phase = 'unbalanced'; snd.drop(); }
    layout();
  }
  const allHung = () => board.hooks.every(h => on[h] != null);
  function levelNow() {
    const at = {}; board.hooks.forEach(h => at[h] = weightAt(h));
    return allHung() && M.totalError(board.tree, at) === 0;
  }

  // ---------- render ----------
  function frame(t) {
    const dt = Math.min(0.05, (t - lastT) / 1000 || 0.016); lastT = t;
    if (board && phase !== 'menu') step(dt);
    render(t);
    // The verdict is delivered on the last piece being hung, not on the
    // sculpture coming to rest, so nothing is decided here any more.
    wasSettled = !stillMoving();
    raf = requestAnimationFrame(frame);
  }

  function render(t) {
    uiButtons = [];
    // The mockups carry no title, no counter and no buttons. The sculpture is
    // the whole interface, and the only thing that ever appears is one red pill
    // when the level is done.
    // EAEAEA in the top-right corner easing to FFFFFF in the bottom-left.
    // It used to end at the bottom CENTRE, so the left third never reached white.
    const g2 = ctx.createLinearGradient(LW, 0, 0, LH);
    g2.addColorStop(0, '#EAEAEA'); g2.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = g2; ctx.fillRect(0, 0, LW, LH);

    const s = scene();
    if (phase === 'play') drawTray();
    drawSculpture(s);
    if (held) drawHeld();
    if (phase === 'won') drawNext();
    if (phase === 'unbalanced') drawUnbalanced(t);
    if (phase === 'menu') drawMenu(); else drawMenuHandle();
  }

  function drawSculpture(s) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = WIRE; ctx.lineWidth = WIRE_W;

    // Measured off the mockups: the dots are 2, 3, 4, 5 and 6 pixels ACROSS on
    // a 393-wide frame, and they do not grow with the sculpture. Scaling them by
    // the unit made them twice the size and cost most of the delicacy.
    const F = LW / 393;
    const rEnd = 1.4 * F, rPivot = 2.2 * F, rTop = 3.0 * F;
    /* The rod is an arc bowed up from the chord, but the pivot hangs at r.y,
       which is ON the chord — so the dot sat BELOW the curve and the string
       came down, crossed the rod and stopped in mid air underneath it. In the
       reference the wire runs into the middle of the dot and the dot sits on
       the rod. So: find where the arc actually is above the pivot, put the dot
       there, and end the string that feeds it there too.

       x is linear in t for this curve, because the control point is the chord
       midpoint, so the parameter at the pivot is just how far along it sits. */
    const liftOf = {};
    for (const r of s.rods) {
      const span = Math.hypot(r.rx - r.lx, r.ry - r.ly);
      const dx = r.rx - r.lx;
      const t = Math.abs(dx) < 0.001 ? 0.5 : (r.x - r.lx) / dx;
      liftOf[r.node.id] = 2 * (1 - t) * t * span * 0.11;
    }
    const kidLift = (node) => (node && !node.hook && liftOf[node.id]) || 0;

    // the wire it all hangs from, stopping on the top rod's arc
    ctx.beginPath(); ctx.moveTo(anchorX, 6);
    ctx.lineTo(anchorX, anchorY - (s.rods.length ? liftOf[s.rods[0].node.id] : 0));
    ctx.stroke();

    for (const r of s.rods) {
      const span = Math.hypot(r.rx - r.lx, r.ry - r.ly);
      const mx = (r.lx + r.rx) / 2, my = (r.ly + r.ry) / 2;
      ctx.strokeStyle = WIRE; ctx.lineWidth = WIRE_W;
      ctx.beginPath();
      ctx.moveTo(r.lx, r.ly);
      ctx.quadraticCurveTo(mx, my - span * 0.11, r.rx, r.ry);
      ctx.stroke();
      // the strings down to whatever hangs from each end, stopping on the arc
      // of the rod below rather than punching through it
      ctx.beginPath();
      ctx.moveTo(r.lx, r.ly); ctx.lineTo(r.lx, r.ly + r.node.dropL * unit - kidLift(r.node.left));
      ctx.moveTo(r.rx, r.ry); ctx.lineTo(r.rx, r.ry + r.node.dropR * unit - kidLift(r.node.right));
      ctx.stroke();
      // small grey joints at the ends, a firm black pivot on the arc
      ctx.fillStyle = JOINT;
      ctx.beginPath(); ctx.arc(r.lx, r.ly, rEnd, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.arc(r.rx, r.ry, rEnd, 0, 7); ctx.fill();
      ctx.fillStyle = PIVOT;
      ctx.beginPath(); ctx.arc(r.x, r.y - liftOf[r.node.id], rPivot, 0, 7); ctx.fill();
    }
    // the one it all hangs from is bigger and softer
    if (s.rods.length) {
      const r0 = s.rods[0];
      ctx.fillStyle = TOP_PIVOT;
      ctx.beginPath(); ctx.arc(r0.x, r0.y - liftOf[r0.node.id], rTop, 0, 7); ctx.fill();
    }

    for (const id of board.hooks) {
      const p = s.hooks[id];
      if (on[id] == null) {
        ctx.strokeStyle = 'rgba(147,147,147,0.85)'; ctx.lineWidth = WIRE_W;
        ctx.beginPath(); ctx.arc(p.x, p.y + unit * 0.34, 4.2 * F, 0, 7); ctx.stroke();
        uiButtons.push({ x: p.x - unit, y: p.y - unit * 0.3, w: unit * 2, h: unit * 2, hook: id });
      } else {
        const i = on[id], w = board.shapes[i];
        drawHanging(i, w, p.x, p.y);
        const rr = shapeR(i, w);
        uiButtons.push({ x: p.x - rr, y: p.y, w: rr * 2, h: rr * 2.2, hook: id, take: i });
      }
    }
  }

  // A white shelf across the bottom, with the spare pieces tumbled onto it
  // rather than lined up. Evenly spaced they looked like a specimen drawer;
  // the mockups have them jostling, which is what a box of parts looks like.
  //
  // Jostling, but never touching (2026-12-14). Pieces used to be spaced as
  // circles of radius shapeR, which is the shape's TOP extent: the hanging
  // string's measure, not its width, the same mix-up the sculpture's fit had
  // until e57ef9f. 25 of the 28 forms are wider than that, so on a phone spares
  // covered each other on 26 of 39 levels, and a covered shape cannot be
  // weighed by eye, which is the whole game. Each piece is now spaced by the box
  // its drawn outline actually fills, with a gap, and the corner the "?" handle
  // sits in is kept clear: it covered a spare on level 1 of a 390x844 phone, and
  // as the topmost button it took that spare's taps.
  let trayAt = {};
  const TRAY_GAP = 6;
  function formBox(sh) {
    if (sh._box == null) {
      let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
      for (const [x, y] of sh.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
      sh._box = { x0, x1, y0, y1 };
    }
    return sh._box;
  }
  function packTray() {
    trayAt = {};
    const spare = board.shapes.map((w, i) => i).filter(i => !Object.values(on).includes(i));
    if (!spare.length) return;
    const pad = 10, top = trayY + 10, bot = LH - 12, G = TRAY_GAP, help = helpBox();
    let seed = ((board.level + 1) * 40503) >>> 0;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };

    // seed them across the shelf, biggest first, each carrying its drawn box
    // (x0..x1, y0..y1 around its centroid)
    const order = spare.slice().sort((a, b) => board.shapes[b] - board.shapes[a]);
    const items = order.map((i, k) => {
      const b = formBox(shapeOf(i)), s = shapeK(i, board.shapes[i]);
      return { i, x0: b.x0 * s, x1: b.x1 * s, y0: b.y0 * s, y1: b.y1 * s,
        x: pad + ((k + 0.5) / order.length) * (LW - pad * 2) + (rnd() - 0.5) * 30,
        y: top + (bot - top) * (0.28 + 0.44 * rnd()) };
    });
    // Then each piece, biggest first, takes the free spot nearest to where it
    // was thrown: free meaning its box, grown by the gap, touches no piece
    // already down and not the handle. Pushing pieces apart until they stopped
    // overlapping was tried first and did not settle on crowded levels, because
    // a piece pinned against the shelf edge pushes its neighbour straight back.
    // Spots are tried on a 3px grid, so a free one is found whenever there is
    // one. If a shelf is ever too full for that, the piece takes the spot where
    // it overlaps least, and trayFit() reports it.
    const placed = [{ x0: help.x, x1: help.x + help.w, y0: help.y, y1: help.y + help.h }];
    const STEP = 3;
    for (const p of items) {
      const xa = pad - p.x0, xb = Math.max(xa, LW - pad - p.x1);
      const ya = top - p.y0, yb = Math.max(ya, bot - p.y1);
      const want = { x: Math.max(xa, Math.min(xb, p.x)), y: Math.max(ya, Math.min(yb, p.y)) };
      let best = null, bestD = Infinity, least = null, leastO = Infinity, leastD = Infinity;
      for (let x = xa; x <= xb + 0.01; x += STEP) {
        for (let y = ya; y <= yb + 0.01; y += STEP) {
          const L = x + p.x0, R = x + p.x1, T = y + p.y0, B = y + p.y1;
          let o = 0;
          for (const q of placed) {
            const ox = Math.min(R, q.x1) - Math.max(L, q.x0) + G, oy = Math.min(B, q.y1) - Math.max(T, q.y0) + G;
            if (ox > 0 && oy > 0) o += ox * oy;
          }
          const d = (x - want.x) * (x - want.x) + (y - want.y) * (y - want.y);
          if (o === 0) { if (d < bestD) { bestD = d; best = { x, y }; } }
          else if (!best && (o < leastO || (o === leastO && d < leastD))) { leastO = o; leastD = d; least = { x, y }; }
        }
      }
      const at = best || least || want;
      p.x = at.x; p.y = at.y;
      placed.push({ x0: p.x + p.x0, x1: p.x + p.x1, y0: p.y + p.y0, y1: p.y + p.y1 });
    }
    for (const p of items) trayAt[p.i] = p;
  }

  function drawTray() {
    // The shelf is white on a near-white ground, so without a shadow its top
    // edge simply disappears. It sits in FRONT of the sculpture, so the shadow
    // falls upward onto the background behind it.
    ctx.save();
    ctx.shadowColor = 'rgba(35,31,32,0.30)';
    ctx.shadowBlur = Math.max(10, LW * 0.045);
    ctx.shadowOffsetY = -Math.max(2, LW * 0.006);
    ctx.fillStyle = TRAY_BG;
    ctx.fillRect(0, trayY, LW, LH - trayY + 4);
    ctx.restore();
    // and a hairline along the lip, so the edge stays crisp where the blur is soft
    ctx.strokeStyle = 'rgba(35,31,32,0.16)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(0, trayY + 0.5); ctx.lineTo(LW, trayY + 0.5); ctx.stroke();
    for (const key in trayAt) {
      const i = +key;
      if (held && held.i === i) continue;
      if (on[board.hooks.find(h => on[h] === i)] != null) continue;
      const p = trayAt[i];
      const sh = shapePath(i, board.shapes[i], p.x, p.y);
      if (sh) { ctx.fillStyle = tint(i); ctx.fill(); }
      // the box the shape is drawn in, so the piece seen is the piece grabbed
      uiButtons.push({ x: p.x + p.x0, y: p.y + p.y0, w: p.x1 - p.x0, h: p.y1 - p.y0, tray: i });
    }
  }

  function drawHeld() {
    const sh = shapePath(held.i, board.shapes[held.i], held.x, held.y);
    if (!sh) return;
    ctx.save(); ctx.globalAlpha = 0.92; ctx.fillStyle = tint(held.i); ctx.fill(); ctx.restore();
  }

  function drawHUD() {
    const hs = Math.max(0.72, Math.min(1, LW / 430));
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = INK; ctx.font = '800 ' + Math.round(22 * hs) + 'px Inter, sans-serif';
    ctx.fillText('MOBILE ' + level, 20, 18);
    const hung = board.hooks.filter(h => on[h] != null).length;
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(26,26,30,0.9)'; ctx.font = '600 ' + Math.round(13 * hs) + 'px Inter, sans-serif';
    ctx.fillText(hung + ' of ' + board.hooks.length + ' hung', LW - 20, 24);
    ctx.textAlign = 'left';
  }

  /* Deleted 2026-08-22: a `drawControls()` row of Clear / Rules / Next pills and
     its `pill()` helper, about 40 lines that nothing ever called. render() draws
     the tray, the sculpture and one CTA and never touched them. It mattered
     because the dead code held a Rules button setting `phase = 'menu'`, a phase
     nothing renders and `verdict()` returns early on, so wiring that row up would
     have shipped an unrecoverable soft-lock on its first tap. The mockups carry
     no buttons on purpose, and lifting a piece back off IS the undo here. */

  // the message ease up so the moment reads as the sculpture answering you.
  const verdictFade = (t) => Math.max(0, Math.min(1, (t - settledAt) / VERDICT_FADE));

  /* The rules card. Mobile was the only game of fifteen with no rules screen at
     all, so a new player was never told the one rule it has: the AREA of a shape
     is its weight. It carries the two switches as well, which is where Stained
     and Kaleido put theirs.
     It draws its own controls rather than using shared/ui.js, because those
     pills are white-on-transparent for a dark board and this is the only LIGHT
     game on the site: they would be invisible here. */
  const MENU_KEY = 'zamborin-mobile.seen';
  const MENU_BTN = { x: 0, y: 0, w: 0, h: 0 };
  function lightPill(label, cx, cy, wantW, active) {
    ctx.font = '700 13px Inter, sans-serif';
    const w = wantW || Math.round(ctx.measureText(label).width + 30), h = 34;
    const x = Math.round(cx - w / 2), y = Math.round(cy - h / 2);
    ctx.beginPath(); ctx.roundRect(x, y, w, h, h / 2);
    ctx.fillStyle = active ? 'rgba(35,31,32,0.90)' : 'rgba(35,31,32,0.05)'; ctx.fill();
    ctx.strokeStyle = active ? 'rgba(35,31,32,0.90)' : 'rgba(35,31,32,0.30)';
    ctx.lineWidth = 1.3; ctx.stroke();
    ctx.fillStyle = active ? '#FFFFFF' : 'rgba(35,31,32,0.72)';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    return { x, y, w, h };
  }
  const MENU_LINES = ['Every rod balances: weight times arm length,',
                     'the same on both sides, all the way down.',
                     '',
                     'The bigger a shape looks, the more it weighs.',
                     'That is the only rule.'];
  /* On a phone the page is pinned under the game (2026-12-05, the owner), so the
     written guide below opens from this card: 'Read the full guide', first under
     the title so it is seen at once. shared/guide.js draws it and opens it. Its
     row is a 44 high touch target, so it does not take the card's type scale.
     A tap on it opens the guide and nothing else. */
  let guideBox = null, guideDown = null;
  const guideLink = () => !!(window.ZAM_GUIDE && ZAM_GUIDE.wanted());
  /* Sizing lifted out of the draw so menuFit() can ask exactly the same question
     without one. The first version hard-coded ch = 300 and put PLAY at
     y + ch - 4, which hung the button 21px off the card's own bottom edge: the
     same defect found in six other games this week, made once more by hand. The
     card is now measured from its content and the button is INSIDE it by
     construction. */
  function menuAt(ts) {
    const cw = Math.min(LW - 40, Math.round(420 * Math.max(ts, 0.86)));
    const lineH = 18 * ts, linkTop = 68 * ts - lineH / 2;
    const titleY = 34 * ts, copyTop = 68 * ts + (guideLink() ? ZAM_GUIDE.ROW + ZAM_GUIDE.GAP : 0);
    const copyH = MENU_LINES.length * lineH;
    const labelY = copyTop + copyH + 14 * ts;
    const rowY = labelY + 26 * ts;
    const sndY = rowY + 42 * ts;
    // The BUTTON never scales. It is a house size and a touch target, and every
    // other card on this site holds that line; only the type above it gives.
    const ctaY = sndY + 30 * ts + UI.CTA.h / 2;
    const ch = Math.round(ctaY + UI.CTA.h / 2 + 22 * ts);
    const cx = LW / 2, cy = LH / 2;
    const x = Math.round(cx - cw / 2), y = Math.round(cy - ch / 2);
    return { ts, cw, ch, cx, cy, x, y, titleY, linkTop, copyTop, lineH, labelY, rowY, sndY, ctaY };
  }
  function menuLayout() {
    // Shrink the type until the card is inside the frame, floor 0.72, which is
    // the same floor the other six cards on the site use.
    let ts = 1, L = menuAt(ts);
    for (let i = 0; i < 8 && L.ch + 20 > LH && ts > 0.72; i++) {
      ts = Math.max(0.72, ts - 0.05);
      L = menuAt(ts);
    }
    return L;
  }
  function drawMenu() {
    const L = menuLayout();
    const cw = L.cw, ch = L.ch, cx = L.cx, x = L.x, y = L.y;
    const lines = MENU_LINES;
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.72)'; ctx.fillRect(0, 0, LW, LH);
    ctx.shadowColor = 'rgba(35,31,32,0.18)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 6;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.roundRect(x, y, cw, ch, 18); ctx.fill();
    ctx.restore();
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#231F20'; ctx.font = '800 ' + Math.round(22 * L.ts) + 'px Inter, sans-serif';
    ctx.fillText('Mobile', cx, y + L.titleY);
    guideBox = null;
    // A white card: the darker coral (accent-text on white is 2.80:1, accent 4.85:1).
    if (guideLink()) guideBox = ZAM_GUIDE.drawLink(ctx, cx, y + L.linkTop, null, { light: true });
    ctx.font = '500 ' + Math.round(13 * L.ts) + 'px Inter, sans-serif'; ctx.fillStyle = 'rgba(35,31,32,0.70)';
    let ty = y + L.copyTop;
    for (const l of lines) { if (l) ctx.fillText(l, cx, ty); ty += L.lineH; }
    ctx.font = '700 ' + Math.round(10 * L.ts) + 'px Inter, sans-serif'; ctx.fillStyle = 'rgba(35,31,32,0.42)';
    ctx.fillText('COLOUR', cx, y + L.labelY);
    ctx.restore();
    uiButtons.push(Object.assign(lightPill('Original', cx - 62, y + L.rowY, 112, !useAA),
      { act: () => { setPalette(false); } }));
    uiButtons.push(Object.assign(lightPill('Readable', cx + 62, y + L.rowY, 112, useAA),
      { act: () => { setPalette(true); } }));
    uiButtons.push(Object.assign(lightPill(snd.on() ? 'Sound on' : 'Sound off', cx, y + L.sndY, 150, snd.on()),
      { act: () => { snd.ready(); snd.toggle(); } }));
    ctx.save();
    const b = UI.drawCTA(ctx, 'PLAY', cx, y + L.ctaY, NEXT_RED);
    ctx.restore();
    uiButtons.push(Object.assign(b, { act: () => {
      phase = 'play';
      try { localStorage.setItem(MENU_KEY, '1'); } catch (e) {}
      layout();
    } }));
  }
  // A single quiet mark, bottom left, so the card can be reached again without
  // putting a control row over a sculpture the mockups deliberately leave bare.
  // One box for the handle, read by the handle and by the tray, so the tray
  // cannot put a piece under it.
  const HELP_R = 13;
  function helpBox() {
    const cx = 20 + HELP_R, cy = LH - 20 - HELP_R, m = HELP_R + 6;
    return { x: cx - m, y: cy - m, w: m * 2, h: m * 2, cx, cy };
  }
  function drawMenuHandle() {
    const r = HELP_R, hb = helpBox(), cx = hb.cx, cy = hb.cy;
    MENU_BTN.x = hb.x; MENU_BTN.y = hb.y; MENU_BTN.w = hb.w; MENU_BTN.h = hb.h;
    ctx.save();
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.82)'; ctx.fill();
    ctx.strokeStyle = 'rgba(35,31,32,0.28)'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.fillStyle = 'rgba(35,31,32,0.72)'; ctx.font = '700 14px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', cx, cy + 1);
    ctx.restore();
    uiButtons.push(Object.assign({ x: MENU_BTN.x, y: MENU_BTN.y, w: MENU_BTN.w, h: MENU_BTN.h },
      { act: () => { phase = 'menu'; } }));
  }

  /* THE GAME HAD NO TEXT WRAPPING AT ALL. The one status sentence below was
     drawn as a single fillText centred on LW/2: at 393px it measures 566px, so
     87px fell off each side and it read as "...ced yet. Lift a piece and hang
     it somew...". Measured on seven phones from a 320 SE to a 428 Plus and it
     fitted on none of them.
     Call with the font already set — it measures against the live context. */
  function wrapLines(text, maxW) {
    const words = text.split(' ');
    const out = [];
    let line = '';
    for (let n = 0; n < words.length; n++) {
      const t = line ? line + ' ' + words[n] : words[n];
      if (line && ctx.measureText(t).width > maxW) { out.push(line); line = words[n]; }
      else line = t;
    }
    if (line) out.push(line);
    return out;
  }

  function drawUnbalanced(t) {
    const f = verdictFade(t);
    ctx.save(); ctx.globalAlpha = f;
    const px = Math.round(LH * 0.030);
    ctx.font = '700 ' + px + 'px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // The message lands wherever the sculpture happens to be hanging, and a piece
    // in the near-black or dark grey of the palette puts ink on ink. A white halo
    // rather than a panel: the tray solves the same problem with a white ground,
    // and this keeps the chrome-free look the mockups ask for. Painted twice so
    // the halo is opaque enough to carry any shape behind it.
    const msg = 'Not balanced yet. Lift a piece and hang it somewhere else.';
    /* 20 either side, the same breathing room the tray gives its pieces. Lines
       stack UPWARD from the old baseline, into the open sculpture area, so a
       second or third line can never crowd the SOLVE button underneath — which
       on a short phone sits only about 28px below this text. */
    const lines = wrapLines(msg, LW - 40);
    const lh = Math.round(px * 1.30);
    const yLast = Math.round(LH - 96);
    const at = (i) => yLast - (lines.length - 1 - i) * lh;
    ctx.save();
    ctx.shadowColor = 'rgba(255,255,255,0.98)';
    ctx.shadowBlur = Math.max(6, Math.round(LH * 0.016));
    ctx.fillStyle = '#231F20';
    for (let i = 0; i < lines.length; i++) { ctx.fillText(lines[i], LW / 2, at(i)); ctx.fillText(lines[i], LW / 2, at(i)); }
    ctx.restore();
    ctx.fillStyle = '#231F20';
    for (let i = 0; i < lines.length; i++) ctx.fillText(lines[i], LW / 2, at(i));
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    const b = UI.drawCTA(ctx, 'SOLVE', LW / 2, Math.round(LH - 44), NEXT_RED);
    ctx.restore();
    uiButtons.push({ x: b.x - 12, y: b.y - 12, w: b.w + 24, h: b.h + 24, act: () => { T().hintUsed(level); solveIt(); } });
  }

  function solveIt() {
    const pool = board.shapes.map((w, i) => ({ w, i }));
    board.hooks.forEach((h, k) => {
      const want = board.need[k];
      const f = pool.findIndex(q => q.w === want);
      if (f >= 0) { on[h] = pool[f].i; pool.splice(f, 1); }
    });
    packTray(); nudge();
    phase = 'won'; settledAt = performance.now(); T().levelComplete(level, 0); snd.win(); layout();
  }

  function drawNext() {
    // These used to be fractions of the 393x852 phone mockup — 89/393 wide by
    // 30/852 tall. That is fine on a phone and absurd in the 760x600 desktop
    // frame, where it worked out at 21px tall with a 9px label while every
    // other game drew a 50px button. A button is chrome, not content: it takes
    // its size from the system, not from the frame it happens to be in.
    const cy = Math.round(LH - 44);
    ctx.save(); ctx.globalAlpha = verdictFade(lastT);
    const b = UI.drawCTA(ctx, 'NEXT', LW / 2, cy, NEXT_RED);
    ctx.restore();
    uiButtons.push({ x: b.x - 12, y: b.y - 12, w: b.w + 24, h: b.h + 24, act: () => start(level + 1) });
  }

  // ---------- interaction ----------
  // ---------- analytics ----------
  // Fire and forget. T() returns a no-op stub when the shared module is absent
  // or blocked, so tracking can never throw into the game loop.
  const NOOP = { init(){}, gameStart(){}, levelStart(){}, levelComplete(){}, levelRestart(){}, hintUsed(){} };
  const T = () => (window.ZAM_TRACK || NOOP);
  T().init('mobile');

  function start(n) {
    level = Math.max(1, Math.min(PACK.length, n)); saveLevel();
    board = PACK[level - 1];
    on = {}; held = null; rods = {}; phase = 'play'; wasSettled = false;
    setShapeScale(); dealLooks();
    forEachRod(board.tree, (nd) => rods[nd.id] = { a: 0, w: 0 });
    layout(); packTray();
    T().levelStart(level);
  }
  function nudge() { for (const id in rods) rods[id].w += (Math.random() - 0.5) * 1.2; }

  function pick(e) {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) * (LW / r.width), y: (e.clientY - r.top) * (LH / r.height) };
  }
  canvas.addEventListener('pointerdown', (e) => {
    snd.ready();
    const { x, y } = pick(e);
    if (phase === 'menu' && guideBox && ZAM_GUIDE.inBox(guideBox, x, y)) { e.preventDefault(); guideDown = { id: e.pointerId, y }; return; }
    for (let i = uiButtons.length - 1; i >= 0; i--) {
      const b = uiButtons[i];
      if (!(x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h)) continue;
      if (b.act) { e.preventDefault(); b.act(); return; }
      // 'unbalanced' has to allow lifting, not just 'play'. It did not, and that
      // made the verdict a DEAD END: every hook is full by definition when the
      // verdict fires, so the tray is empty, the hook hit-boxes are still drawn
      // and registered, and tapping one did nothing at all. The card said "keep
      // trying" while the only live control was SOLVE, which hands over the
      // answer. verdict() already returns to 'play' the moment a piece comes off.
      if (phase !== 'play' && phase !== 'unbalanced') return;
      if (b.tray != null) { held = { i: b.tray, x, y, from: null }; snd.lift(); e.preventDefault(); return; }
      if (b.take != null) { held = { i: b.take, x, y, from: b.hook }; delete on[b.hook]; snd.lift(); packTray(); nudge(); verdict(); e.preventDefault(); return; }
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!held) return;
    const p = pick(e); held.x = p.x; held.y = p.y;
  });
  function release() {
    if (!held) return;
    // nearest empty string, if the shape was let go near one
    let best = null, bestD = Infinity;
    const s = scene();
    for (const id of board.hooks) {
      if (on[id] != null) continue;
      const p = s.hooks[id];
      const d = Math.hypot(p.x - held.x, p.y + unit * 0.6 - held.y);
      if (d < bestD) { bestD = d; best = id; }
    }
    if (best && bestD < unit * 2.6) { on[best] = held.i; snd.hang(); }
    else if (held.from != null) snd.drop();
    held = null; packTray(); nudge(); verdict();
  }
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  // The guide link: a tap (released on the link, within 8px of where it went down) opens the guide.
  canvas.addEventListener('pointerup', (e) => {
    const g = guideDown; guideDown = null;
    if (!g || g.id !== e.pointerId || phase !== 'menu') return;
    const { x, y } = pick(e);
    if (Math.abs(y - g.y) < 8 && ZAM_GUIDE.inBox(guideBox, x, y)) ZAM_GUIDE.open();
  });
  canvas.addEventListener('pointercancel', () => { guideDown = null; });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'n') start(level + 1);
    if (e.key === 'r') start(level);
  });

  // ---------- debug ----------
  window.__mobile = {
    get state() {
      const at = {}; board.hooks.forEach(h => at[h] = weightAt(h));
      return { level, hooks: board.hooks.length, shapes: board.shapes.length,
               hung: board.hooks.filter(h => on[h] != null).length,
               error: M.totalError(board.tree, at), level_: levelNow(), phase,
               moving: stillMoving(), need: board.need, tray: board.shapes };
    },
    get geom() { return { LW, LH, unit, anchorX, anchorY, trayY, mode: MODE, bounds: bounds(unit) }; },
    get angles() { return Object.fromEntries(Object.entries(rods).map(([k, v]) => [k, +v.a.toFixed(3)])); },
    hang(hookIdx, shapeIdx) { on[board.hooks[hookIdx]] = shapeIdx; packTray(); nudge(); verdict(); },
    solveNow() {
      const pool = board.shapes.map((w, i) => ({ w, i }));
      board.hooks.forEach((h, k) => {
        const want = board.need[k];
        const f = pool.findIndex(p => p.w === want);
        if (f >= 0) { on[h] = pool[f].i; pool.splice(f, 1); }
      });
      nudge();
      return __mobile.state;
    },
    settle(ms) { for (let t = 0; t < ms; t += 16) step(0.016); return __mobile.angles; },
    /* FO3 said Mobile needed no fit detector because it had no card. It has one
       now, so it needs one: every card on this site that could not be measured
       turned out to be broken. Reports the real number, the gap between the last
       line of copy and the top of the button, and whether the card is inside the
       frame at all. */
    menuFit() {
      const L = menuLayout();
      const copyBottom = L.y + L.copyTop + MENU_LINES.length * L.lineH;
      const ctaTop = L.y + L.ctaY - UI.CTA.h / 2;
      const cardBottom = L.y + L.ch;
      const link = guideLink();
      return { LW, LH, scale: Math.round(L.ts * 100) / 100, cardW: L.cw, cardH: L.ch,
               cardTop: L.y, cardBottom, link,
               linkTop: link ? Math.round(L.y + L.linkTop) : null,
               linkBottom: link ? Math.round(L.y + L.linkTop + ZAM_GUIDE.ROW) : null,
               copyBottom: Math.round(copyBottom), ctaTop: Math.round(ctaTop),
               gapCopyToButton: Math.round(ctaTop - copyBottom),
               buttonInsideCard: ctaTop >= L.y && (L.y + L.ctaY + UI.CTA.h / 2) <= cardBottom + 0.5,
               cardOnCanvas: L.y >= 0 && cardBottom <= LH + 0.5 && L.x >= 0 && L.x + L.cw <= LW + 0.5,
               fits: ctaTop > copyBottom && L.y >= 0 && cardBottom <= LH + 0.5 &&
                     (!link || L.linkTop + ZAM_GUIDE.ROW <= L.copyTop - L.lineH / 2) };
    },
    /* The tray, measured on the polygons that are actually drawn, not on the
       boxes the packer uses, so the check and the thing checked do not share an
       assumption. Before 2026-12-14 the "?" handle sat on a spare shape on level
       1 of a 390x844 phone and took its taps, and spares piled on each other on
       the bigger levels, which hides the one thing the player has to judge.
         overlaps     pairs of spare shapes that touch or cross
         minGap       closest any two spares come, in canvas px
         helpGap      closest any spare comes to the "?" hit box (negative = on it)
         offShelf     spares reaching outside the shelf or the canvas */
    /* Does the sculpture, AS DRAWN, foul itself at rest? Rebuilt line for line
       from drawSculpture: each rod is the arc it is drawn as, each string ends
       where it is drawn to end, each hung shape is its real outline at its real
       size. A shape may touch only its own string. Clearances are in px: 0 or
       less is a foul, and depth says how far the other thing goes into it. */
    restFit() {
      const s = scene();
      const liftOf = {};
      for (const r of s.rods) {
        const span = Math.hypot(r.rx - r.lx, r.ry - r.ly), dx = r.rx - r.lx;
        const t = Math.abs(dx) < 0.001 ? 0.5 : (r.x - r.lx) / dx;
        liftOf[r.node.id] = 2 * (1 - t) * t * span * 0.11;
      }
      const kidLift = (n) => (n && !n.hook && liftOf[n.id]) || 0;
      const lines = [{ a: [anchorX, 6], b: [anchorX, anchorY - (s.rods.length ? liftOf[s.rods[0].node.id] : 0)], kind: 'string', own: null }];
      for (const r of s.rods) {
        const span = Math.hypot(r.rx - r.lx, r.ry - r.ly);
        const mx = (r.lx + r.rx) / 2, my = (r.ly + r.ry) / 2 - span * 0.11;
        let prev = [r.lx, r.ly];
        for (let k = 1; k <= 24; k++) {
          const t = k / 24, u = 1 - t;
          const q = [u * u * r.lx + 2 * u * t * mx + t * t * r.rx, u * u * r.ly + 2 * u * t * my + t * t * r.ry];
          lines.push({ a: prev, b: q, kind: 'rod', own: null }); prev = q;
        }
        lines.push({ a: [r.lx, r.ly], b: [r.lx, r.ly + r.node.dropL * unit - kidLift(r.node.left)], kind: 'string', own: r.node.left.hook ? r.node.left.id : null });
        lines.push({ a: [r.rx, r.ry], b: [r.rx, r.ry + r.node.dropR * unit - kidLift(r.node.right)], kind: 'string', own: r.node.right.hook ? r.node.right.id : null });
      }
      const shapes = board.hooks.filter(id => on[id] != null).map((id) => {
        const i = on[id], w = board.shapes[i], k = shapeK(i, w), p = s.hooks[id];
        const cy = p.y + shapeDrop(i, w);
        return { id, i, w, pts: shapeOf(i).pts.map(([x, y]) => [p.x + x * k, cy + y * k]) };
      });
      const inside = (q, pts) => {
        let c = false;
        for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
          const [xa, ya] = pts[a], [xb, yb] = pts[b];
          if ((ya > q[1]) !== (yb > q[1]) && q[0] < (xb - xa) * (q[1] - ya) / (yb - ya) + xa) c = !c;
        }
        return c;
      };
      const segD = (q, a, b) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L));
        return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
      };
      const polyD = (q, pts) => { let m = Infinity; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) m = Math.min(m, segD(q, pts[a], pts[b])); return m; };
      const cross = (a, b, c, d) => {
        const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
        return (o(a, b, c) > 0) !== (o(a, b, d) > 0) && (o(c, d, a) > 0) !== (o(c, d, b) > 0);
      };
      // clearance between a shape and a line, and how deep the line runs into it
      const lineGap = (P, L) => {
        let depth = 0;
        for (let k = 0; k <= 20; k++) {
          const q = [L.a[0] + (L.b[0] - L.a[0]) * k / 20, L.a[1] + (L.b[1] - L.a[1]) * k / 20];
          if (inside(q, P.pts)) depth = Math.max(depth, polyD(q, P.pts));
        }
        if (depth > 0) return -depth;
        let m = Infinity;
        for (let a = 0, b = P.pts.length - 1; a < P.pts.length; b = a++) {
          if (cross(P.pts[a], P.pts[b], L.a, L.b)) return 0;
          m = Math.min(m, segD(P.pts[a], L.a, L.b));
        }
        return Math.min(m, polyD(L.a, P.pts), polyD(L.b, P.pts));
      };
      const shapeGap = (A, B) => {
        let depth = 0;
        for (const q of A.pts) if (inside(q, B.pts)) depth = Math.max(depth, polyD(q, B.pts));
        for (const q of B.pts) if (inside(q, A.pts)) depth = Math.max(depth, polyD(q, A.pts));
        if (depth > 0) return -depth;
        let m = Infinity;
        for (const q of A.pts) m = Math.min(m, polyD(q, B.pts));
        return m;
      };
      const fouls = [];
      let minClear = Infinity;
      for (const P of shapes) {
        let worstRod = Infinity, worstString = Infinity;
        for (const L of lines) {
          if (L.own === P.id) continue;
          const g = lineGap(P, L);
          if (L.kind === 'rod') worstRod = Math.min(worstRod, g); else worstString = Math.min(worstString, g);
        }
        if (worstRod <= 0) fouls.push({ shape: P.i, w: P.w, with: 'rod', depth: +(-worstRod).toFixed(1) });
        if (worstString <= 0) fouls.push({ shape: P.i, w: P.w, with: 'string', depth: +(-worstString).toFixed(1) });
        minClear = Math.min(minClear, worstRod, worstString);
      }
      for (let a = 0; a < shapes.length; a++)
        for (let b = a + 1; b < shapes.length; b++) {
          const g = shapeGap(shapes[a], shapes[b]);
          if (g <= 0) fouls.push({ shape: shapes[a].i, w: shapes[a].w, with: 'shape ' + shapes[b].i, depth: +(-g).toFixed(1) });
          minClear = Math.min(minClear, g);
        }
      let bottom = 0; for (const P of shapes) for (const q of P.pts) bottom = Math.max(bottom, q[1]);
      return { level, LW, LH, unit: +unit.toFixed(2), hung: shapes.length, fouls, minClear: +minClear.toFixed(1),
               bottom: +bottom.toFixed(1), trayY: +trayY.toFixed(1) };
    },
    trayFit() {
      render(0);
      const polys = Object.keys(trayAt).map((key) => {
        const i = +key, p = trayAt[i], sh = shapeOf(i), k = shapeK(i, board.shapes[i]);
        const pts = sh.pts.map(([x, y]) => [p.x + x * k, p.y + y * k]);
        const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
        return { i, pts, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
      });
      const inside = (q, pts) => {
        let c = false;
        for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
          const [xa, ya] = pts[a], [xb, yb] = pts[b];
          if ((ya > q[1]) !== (yb > q[1]) && q[0] < (xb - xa) * (q[1] - ya) / (yb - ya) + xa) c = !c;
        }
        return c;
      };
      const segD = (q, a, b) => {
        const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L));
        return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
      };
      const polyD = (q, pts) => { let m = Infinity; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) m = Math.min(m, segD(q, pts[a], pts[b])); return m; };
      const boxGap = (A, B) => Math.max(B.x0 - A.x1, A.x0 - B.x1, B.y0 - A.y1, A.y0 - B.y1);
      const gap = (A, B) => {
        const bg = boxGap(A, B);
        if (bg > 12) return bg;
        if (A.pts.some(q => inside(q, B.pts)) || B.pts.some(q => inside(q, A.pts))) return -1;
        let m = Infinity;
        for (const q of A.pts) m = Math.min(m, polyD(q, B.pts));
        return m;
      };
      let overlaps = 0, minGap = Infinity;
      for (let a = 0; a < polys.length; a++)
        for (let b = a + 1; b < polys.length; b++) {
          const g = gap(polys[a], polys[b]);
          if (g <= 0) overlaps++;
          minGap = Math.min(minGap, g);
        }
      const H = { x0: MENU_BTN.x, x1: MENU_BTN.x + MENU_BTN.w, y0: MENU_BTN.y, y1: MENU_BTN.y + MENU_BTN.h };
      const hpts = [[H.x0, H.y0], [H.x1, H.y0], [H.x1, H.y1], [H.x0, H.y1]];
      let helpGap = Infinity;
      for (const P of polys) {
        if (P.pts.some(q => q[0] >= H.x0 && q[0] <= H.x1 && q[1] >= H.y0 && q[1] <= H.y1) || hpts.some(q => inside(q, P.pts))) { helpGap = -1; break; }
        for (const q of hpts) helpGap = Math.min(helpGap, polyD(q, P.pts));
        for (const q of P.pts) helpGap = Math.min(helpGap, Math.max(H.x0 - q[0], q[0] - H.x1, H.y0 - q[1], q[1] - H.y1));
      }
      const offShelf = polys.filter(P => P.x0 < 0 || P.x1 > LW || P.y0 < trayY || P.y1 > LH).length;
      return { level, LW, LH, spares: polys.length, overlaps, minGap: Math.round(minGap * 10) / 10,
               helpGap: Math.round(helpGap * 10) / 10, offShelf };
    },
    // the win flips inside the animation loop, which a hidden tab throttles to
    // nothing, so this is how the finished state gets looked at
    forceWin() { for (let t = 0; t < 15000; t += 16) step(0.016); phase = 'won'; layout(); render(0); return phase; },
    goto: (n) => start(n), levels: PACK.length,
    get buttons() { render(0); return uiButtons.map(b => ({ x: b.x, y: b.y, w: b.w, h: b.h, hook: b.hook, tray: b.tray })); },
  };

  if (window.ZAM_GUIDE) {
    ZAM_GUIDE.openRules = () => { phase = 'menu'; render(performance.now()); };
    // The card does not scroll (scrollMax 0): it shrinks its type to fit.
    ZAM_GUIDE.rulesFit = () => Object.assign({ scrollMax: 0 }, window.__mobile.menuFit());
  }

  // ---------- boot ----------
  setCanvasVars(); resizeCanvas(); fitFullscreen(); resizeCanvas();
  start(loadLevel());
  // First visit opens on the card, because the one rule is not guessable from a
  // hanging sculpture. After that it stays out of the way behind the ? mark.
  try { if (localStorage.getItem(MENU_KEY) !== '1') phase = 'menu'; } catch (e) {}
  raf = requestAnimationFrame(frame);
  setTimeout(onResize, 0); setTimeout(onResize, 300);
  window.addEventListener('load', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
})();
