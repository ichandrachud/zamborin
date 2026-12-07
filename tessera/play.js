/* ============================================================
   TESSERA Words · Desktop · 12-col × 8-row grid
   Falling-letter mechanic. Land tiles into columns; whenever a
   horizontal or vertical run of 3+ letters forms an English
   word, it clears and tiles above fall in.
   All rendering is canvas-drawn vector — no images.
   ============================================================ */
(() => {
  'use strict';

  // NEVER DRAWN (2026-12-07). No ad network can fill a band painted on a
  // canvas, and Google asks for 150px between an ad and the game, so a band
  // inside the frame could never hold a real ad. Until then it followed
  // `body.ads-on`, which ads.js sets the moment a unit is configured: a phone
  // player would have seen an empty "AD" box under the board. The band stays
  // reserved, so the layout is exactly what it has always been.
  const CANVAS_AD = false;

  // ---------- MODE DETECTION ----------
  // Mobile is anything with a coarse pointer (touchscreen) or a narrow viewport.
  // Locked at page load — we don't hot-swap layouts on resize.
  const MODE = (matchMedia('(pointer: coarse)').matches || window.innerWidth < 768)
    ? 'mobile' : 'desktop';
  document.body.classList.add('mode-' + MODE);

  // Per-mode canvas + grid configuration.
  //   Desktop: fixed 760×570 with 12×8 grid (fits any laptop window).
  //   Mobile : LOGICAL canvas = current viewport (innerWidth × innerHeight),
  //            so we always fill 100 % of what the browser actually gives us
  //            — no letterboxing whether the user is in Safari with chrome
  //            visible, in a PWA, or anywhere in between. CELL is then sized
  //            to fit 13 rows of the locked 6-column grid inside the
  //            available vertical space (HUD + hint band + banner reserved).

  // A viewport reading cannot be taken on trust. innerWidth/innerHeight can be
  // 0 or a stale pre-layout value while this script first runs, and some
  // in-app browsers report a layout height far taller than the screen. That
  // matters because chrome.css derives the wrap's WIDTH from
  // --canvas-w / --canvas-h: feed it a height twice the screen and it returns a
  // wrap a fraction of the screen wide, and the game is drawn into a narrow
  // strip. Cross-check against the visual viewport and the document element and
  // take the smallest sane value. (Tailwind, 2026-08-19.)
  // True when the reading below found NOTHING measurable, so the layout that
  // follows was built on a guess. See the blind-boot recovery further down.
  let viewportWasBlind = false;
  function safeViewport() {
    const vv = window.visualViewport;
    const w = [window.innerWidth, vv && vv.width, document.documentElement.clientWidth]
      .filter((v) => typeof v === 'number' && v > 120);
    const h = [window.innerHeight, vv && vv.height, document.documentElement.clientHeight]
      .filter((v) => typeof v === 'number' && v > 120);
    // A frame that is display:none or zero-sized reports 0 for every one of
    // those, the filter empties, and Math.min() of an EMPTY list is Infinity.
    // That went into the logical canvas size and left the drawing transform at
    // scale 0: a canvas of exactly the right size that paints nothing, and goes
    // on painting nothing after the frame is shown. Measured on 2026-08-21 in a
    // hidden iframe revealed at 700x390, which is an ordinary way for a partner
    // site to place a game (a closed accordion, an inactive tab panel).
    if (!w.length || !h.length) { viewportWasBlind = true; return { w: 390, h: 700 }; }
    return { w: Math.round(Math.min(...w)), h: Math.round(Math.min(...h)) };
  }
  function buildMobileCFG() {
    const _vp = safeViewport();
    const vw = _vp.w;
    const vh = _vp.h;
    const HUD_H        = 56;
    const BANNER_H     = 50;
    const BOTTOM_PAD   = 22;
    const HINT_AREA    = 36;          // gap above hint + text band + gap below
    const GRID_TOP_GAP = 8;
    const SIDE_PAD     = 8;
    const gridMaxH = vh - HUD_H - GRID_TOP_GAP - HINT_AREA - BANNER_H - BOTTOM_PAD;
    const cellByH  = Math.floor(gridMaxH / 13);
    const cellByW  = Math.floor((vw - SIDE_PAD * 2) / 6);
    // Cap at 70 so a tablet in mobile mode doesn't grow into giant tiles, and
    // floor at 8: below ~172px of viewport height gridMaxH goes negative, which
    // drove CELL negative and threw on the tile corner radius. Same crash class
    // as Bloom's layout(); a browser can report a 0-height viewport at boot.
    const CELL     = Math.max(8, Math.min(70, cellByH, cellByW));
    // Inline-style CSS vars so .game-wrap renders at the same dimensions.
    document.body.style.setProperty('--canvas-w', vw + 'px');
    document.body.style.setProperty('--canvas-h', vh + 'px');
    return { W: vw, H: vh, COLS: 7, ROWS: 13, CELL, HUD_H, BANNER_W: 320, BANNER_H };
  }
  const CFG = MODE === 'mobile' ? buildMobileCFG() : (() => {
    const desktopCFG = {
      W: 760, H: 600,   // the site-wide desktop frame
      COLS: 12, ROWS: 8, CELL: 56,
      HUD_H: 56,
      BANNER_W: 0, BANNER_H: 0,
    };
    document.body.style.setProperty('--canvas-w', desktopCFG.W + 'px');
    document.body.style.setProperty('--canvas-h', desktopCFG.H + 'px');
    return desktopCFG;
  })();

  // Orientation change → reload so we recompute against the new viewport.
  // Plain resize is ignored (iOS chrome toggle shouldn't restart the game).
  if (MODE === 'mobile') {
    let wasPortrait = window.innerHeight > window.innerWidth;
    window.addEventListener('resize', () => {
      const nowPortrait = window.innerHeight > window.innerWidth;
      if (wasPortrait !== nowPortrait) { wasPortrait = nowPortrait; location.reload(); }
    });
  }

  // Recovery from a blind boot. The layout above was baked from a viewport that
  // could not be read, and every size downstream of CFG is fixed at load, so a
  // reload is the only way to correct it.
  //
  // Nothing event-driven can be trusted to tell us the frame became real.
  // Measured on 2026-08-21: an iframe going from display:none at 0x0 to visible
  // at 700x390 fires ZERO resize events on its own window even though
  // innerWidth goes 0 -> 700, and a ResizeObserver on the document element
  // fired in one of six trials. A display:none document has no layout box and
  // no animation frames, so a short poll is the only reliable signal. It is
  // installed ONLY on a boot that already failed, stops the moment it works,
  // and gives up after a minute so nothing is left running.
  if (viewportWasBlind) {
    let recovered = false;
    const stopAt = 240;                 // 240 x 250ms = 60s
    let ticks = 0;
    const recoverFromBlindBoot = () => {
      if (recovered) return;
      if (window.innerWidth <= 120 || window.innerHeight <= 120) {
        if (++ticks < stopAt) return;
        clearInterval(poll);
        return;
      }
      recovered = true;
      clearInterval(poll);
      location.reload();
    };
    const poll = setInterval(recoverFromBlindBoot, 250);
    window.addEventListener('resize', recoverFromBlindBoot);
    if (window.ResizeObserver) {
      new ResizeObserver(recoverFromBlindBoot).observe(document.documentElement);
    }
  }

  // ---------- CANVAS + SHARP-DPR ----------
  const canvas = document.getElementById('game');
  const ctx    = canvas.getContext('2d');
  const W = CFG.W;
  const H = CFG.H;
  canvas.setAttribute('width', String(W));
  canvas.setAttribute('height', String(H));
  function resizeCanvas() {
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    // Size the backing buffer to the canvas's CURRENT CSS-displayed size × DPR
    // so focus-mode CSS scaling renders at native pixel resolution (no blur).
    const rect = canvas.getBoundingClientRect();
    const displayW = rect.width  || W;
    const displayH = rect.height || H;
    const backingW = Math.round(displayW * dpr);
    const backingH = Math.round(displayH * dpr);
    if (canvas.width !== backingW)  canvas.width  = backingW;
    if (canvas.height !== backingH) canvas.height = backingH;
    // Transform so drawing code keeps using W×H logical coords;
    // aspect is preserved by chrome.css so scaleX ≈ scaleY (take min for safety).
    const scale = Math.min(backingW / W, backingH / H);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    // Tell shared/input.js what coord space we draw in.
    canvas.dataset.logicalW = W;
    canvas.dataset.logicalH = H;
  }
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // ---------- ROBUST FULL-SCREEN FIT (any browser / OS) ----------
  // Desktop focus-mode sizing in shared chrome.css uses 100dvh / 100vw aspect
  // math, which some browsers (notably Firefox) evaluate against the wrong
  // viewport — over-scaling the canvas so the grid is clipped top and bottom.
  // Override the game-wrap with a pixel size derived from JS-measured
  // innerWidth/innerHeight (reliable everywhere): the largest W:H-aspect rect
  // that fits the viewport, centred by the flex container. Mobile auto-focus
  // is left to the CSS as-is (it already fills correctly).
  const gameWrap = canvas.parentElement;
  function fitFullscreen() {
    // Re-publish the vars the CSS sizes the wrap from. CFG's logical W/H are
    // baked at load, so if that first reading was wrong these stayed wrong and
    // the CSS kept computing a strip from them for the whole session.
    if (MODE === 'mobile') {
      const vp = safeViewport();
      document.body.style.setProperty('--canvas-w', vp.w + 'px');
      document.body.style.setProperty('--canvas-h', vp.h + 'px');
    }
    const active = MODE === 'desktop' && document.body.classList.contains('focus-mode');
    if (!active) {
      gameWrap.style.width = '';
      gameWrap.style.height = '';
    } else {
      const vw = window.innerWidth, vh = window.innerHeight, aspect = W / H;
      let cw = vw, ch = Math.round(vw / aspect);
      if (ch > vh) { ch = vh; cw = Math.round(vh * aspect); }
      gameWrap.style.width  = cw + 'px';
      gameWrap.style.height = ch + 'px';
    }
    resizeCanvas();
  }
  window.addEventListener('resize', fitFullscreen);
  // Re-fit on everything a handset actually changes size on. Dispatching the
  // existing resize event reuses every handler already registered above rather
  // than restating their order here. Timers, not rAF: rAF is throttled to
  // nothing in some embedded browsers.
  (() => {
    const refit = () => window.dispatchEvent(new Event('resize'));
    setTimeout(refit, 0);
    setTimeout(refit, 300);
    window.addEventListener('load', refit);
    window.addEventListener('splash-done', refit);
    window.addEventListener('orientationchange', () => setTimeout(refit, 100));
    if (window.visualViewport) window.visualViewport.addEventListener('resize', refit);
  })();

  fitFullscreen();

  // ---------- GRID ----------
  // Geometry derives from the per-mode CFG so the same drawing/logic code
  // serves both desktop (12 × 8) and mobile (6 × 13) layouts.
  //
  // Desktop budget (760 × 570):
  //   HUD 56 · gap 8 · grid 448 · hint band · 28 bottom breathing
  //
  // Mobile budget (393 × 852):
  //   HUD 56 · gap 8 · grid 676 · gap 12 · hint 20 · gap 8 · banner 50 · 22 bottom pad
  const COLS = CFG.COLS;
  const ROWS = CFG.ROWS;
  const CELL = CFG.CELL;
  const GRID_W = COLS * CELL;
  const GRID_H = ROWS * CELL;
  const HUD_H  = CFG.HUD_H;
  const GRID_X = Math.floor((W - GRID_W) / 2);
  const GRID_Y = HUD_H + 8;

  // Four evenly-spread HUD columns: sound · SCORE · WORDS · NEXT. The outer
  // two are inset ~half a tile from the grid's left/right edges so the row
  // spans the full board width; the inner two sit evenly between.
  const HUD_EDGE = 12;
  const HUD_L = GRID_X + HUD_EDGE;
  const HUD_R = GRID_X + GRID_W - HUD_EDGE;
  const HUD_COLS = [0, 1, 2, 3].map(i => HUD_L + (HUD_R - HUD_L) * i / 3);

  // Banner ad slot — only drawn in mobile mode (BANNER_H = 0 on desktop).
  const BANNER_W = CFG.BANNER_W;
  const BANNER_H = CFG.BANNER_H;
  const BANNER_X = Math.floor((W - BANNER_W) / 2);
  const BANNER_Y = H - BANNER_H - 22;   // 22 px bottom safe-area pad on mobile

  // grid[r][c] = { letter, color } or null
  let grid = [];
  function emptyGrid() {
    const g = [];
    for (let r = 0; r < ROWS; r++) {
      const row = [];
      for (let c = 0; c < COLS; c++) row.push(null);
      g.push(row);
    }
    return g;
  }

  // ---------- LETTER BAG (weighted Scrabble-ish frequencies) ----------
  const LETTER_DIST = {
    A: 9, B: 2, C: 2, D: 4, E: 12, F: 2, G: 3, H: 2,
    I: 9, J: 1, K: 1, L: 4, M: 2, N: 6, O: 8, P: 2,
    Q: 1, R: 6, S: 4, T: 6, U: 4, V: 2, W: 2, X: 1,
    Y: 2, Z: 1,
  };
  let bag = [];
  function refillBag() {
    bag = [];
    for (const [l, n] of Object.entries(LETTER_DIST)) {
      for (let i = 0; i < n; i++) bag.push(l);
    }
    // Fisher-Yates
    for (let i = bag.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [bag[i], bag[j]] = [bag[j], bag[i]];
    }
  }
  // Streak-aware draw: never emits more than MAX_STREAK same-type letters
  // in a row (vowel vs consonant). Prevents the Scrabble bag from dealing
  // "AEIOUA…" or "QZXKJ…" runs that lock the player out of word formation.
  // We rummage the bag for an alternate-type letter when the streak is hit,
  // putting the original back into the bag so frequency stays Scrabble-honest.
  const VOWELS = 'AEIOU';
  const MAX_STREAK = 3;
  let vowelStreak = 0;
  let consonantStreak = 0;
  function drawLetter() {
    if (bag.length === 0) refillBag();
    let letter = bag.pop();
    const wantVowel = consonantStreak >= MAX_STREAK;
    const wantConsonant = vowelStreak >= MAX_STREAK;
    if (wantVowel || wantConsonant) {
      const isVowelNow = VOWELS.includes(letter);
      if ((wantVowel && !isVowelNow) || (wantConsonant && isVowelNow)) {
        const match = (l) => wantVowel ? VOWELS.includes(l) : !VOWELS.includes(l);
        let idx = bag.findIndex(match);
        // If the bag has nothing of the needed type left, refill it before retrying.
        if (idx === -1) { refillBag(); idx = bag.findIndex(match); }
        if (idx >= 0) {
          const swap = bag[idx];
          bag.splice(idx, 1);
          bag.unshift(letter);            // recycle the rejected letter
          letter = swap;
        }
      }
    }
    if (VOWELS.includes(letter)) { vowelStreak++; consonantStreak = 0; }
    else { consonantStreak++; vowelStreak = 0; }
    return letter;
  }

  // ---------- WORD LIST (TWL06 Scrabble, 3-7 letters) ----------
  // 51 852 words bundled in ./words.txt — one word per line, uppercase.
  // Loaded asynchronously at startup; no words match until it arrives, which
  // is harmless because the first tile takes seconds to fall.
  const VALID_WORDS = new Set();
  /* If this request fails the set stays empty, and an empty set means NO WORD
     THE PLAYER FORMS WILL EVER SCORE. Tiles keep falling and the game looks
     perfectly alive, so without something on screen the only signal is a
     console error nobody will read. The flag here used to be `dictLoaded`, set
     on success and then read by nothing at all: the state was described and
     never acted on. This one is read, by drawHintRow. */
  let dictFailed = false;
  fetch('./words.txt')
    .then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.text(); })
    .then(text => {
      for (const line of text.split('\n')) {
        const w = line.trim();
        if (w) VALID_WORDS.add(w);
      }
    })
    .catch(err => {
      dictFailed = true;
      console.error('TESSERA Words: dictionary load failed', err);
    });


  // ---------- PALETTE — DARK PORTAL ----------
  // Canvas world matches the page chrome (see play.css). The dark background lets
  // bright candy-colored tiles pop. All text-on-tile combos meet ≥4.5:1 contrast.
  const C = {
    bg:         '#131F36',          // matches gradient mid-stop on .game-wrap
    playfield:  '#1A2A45',          // slightly lighter playfield card
    cellEmpty:  '#1F3052',          // empty grid cell
    cellEmpty2: '#22355A',          // alt checker cell (subtle)
    cellLine:   'rgba(255, 255, 255, 0.06)',
    tileFace:   '#FFFFFF',          // letter glyphs sit on dark tile bodies
    // accent is a FILL under white type (4.85:1). accentHi is coral used as
    // TEXT or as a mark on the dark board (5.88:1). One value cannot do both.
    accent:     '#C24A39',
    accentHi:   '#FF6B5C',
    text:       '#FFFFFF',
    textDim:    '#C5CFE0',
    textMute:   '#8E9CB5',
    aligned:    '#5DD39E',          // mint — win/clear
    panel:      '#1A2A45',
    panel2:     '#22355A',
    flashGood:  '#FFD23F',          // sunshine yellow on clears
    line:       'rgba(255, 255, 255, 0.08)',
  };

  // Six candy palettes — body, then highlight strip — rotates per level.
  // Each pair tuned so the body holds ≥4.5:1 (AA-large) with the white glyph.
  // Burnt orange was originally too light (2.7:1) and got darkened to #D85B0E
  // to clear AA-large; the old #F07F2A now lives on the highlight strip.
  const TILE_PALETTES = [
    ['#E84855', '#FF6B7A'],   // cherry red
    ['#D85B0E', '#F07F2A'],   // burnt orange (darkened for AA contrast)
    ['#3D5AFE', '#6577FF'],   // royal blue
    ['#00897B', '#26A69A'],   // emerald
    ['#7E57C2', '#9575CD'],   // royal purple
    ['#C2185B', '#E91E63'],   // magenta rose
  ];
  let levelIdx = 0;
  function tileColor() { return TILE_PALETTES[levelIdx % TILE_PALETTES.length]; }

  // ---------- ACTIVE TILE — STOP-MOTION CELL STEPPING ----------
  // Tile occupies one grid cell at a time and snaps down by one row every
  // `currentStepInterval()` ms. No pixel-by-pixel drift — feels deliberate
  // and gives the player time to think.
  let active = null;        // { letter, col, row, nextStepAt }
  let nextLetter = null;
  const STEP_BASE_MS  = 750;        // gentle warm-up speed (0 letters dropped)
  const STEP_DELTA_MS = 4;          // ms shaved off per letter
  const STEP_MIN_MS   = 350;        // cap so end-game stays playable
  const FAST_DROP_MS  = 80;         // when player presses ↓ / Space
  function currentStepInterval() {
    return Math.max(STEP_MIN_MS, STEP_BASE_MS - lettersDropped * STEP_DELTA_MS);
  }
  let fastDropActive = false;

  // ---------- AUDIO ----------
  // All synthesis lives in shared/sfx.js. We keep thin per-game wrappers
  // so existing call sites (sfxTick, sfxFall, etc.) don't need to change.
  const sfx = window.ZSFX.create({ storageKey: 'zamborin-tessera.sound' });
  function ensureAudio()  { sfx.ensureAudio(); }
  function setSound(on)   { sfx.setOn(on); }
  function tone(f,d,g,t)  { sfx.tone(f,d,g,t); }
  function sfxTile()      { sfx.play('land'); }
  function sfxTick()      { sfx.play('tick'); }
  function sfxFall()      { sfx.play('drop'); }
  function sfxStart()     { sfx.play('start'); }
  function sfxWord(len)   { sfx.arpeggio(523, 0.06, len - 3); }
  function sfxGameOver()  { sfx.play('fail'); }

  // ---------- GAME STATE ----------
  let score = 0;
  let wordsFound = 0;
  let lettersDropped = 0;
  let gameOver = false;
  let awaitingStart = true;          // true → instructions overlay; false → live game
  // Hit-test rect for the START button drawn during the instructions scene.
  // Filled by drawInstructions() each frame; consumed by the pointer handler.
  const START_BTN = { x: 0, y: 0, w: 0, h: 0 };
  const SOUND_BTN = { x: 0, y: 0, w: 0, h: 0 };
  let clearFlashes = [];    // { cells: [{r,c}], startAt }

  // ---------- INIT ----------
  // ---------- analytics ----------
  // Fire and forget. T() returns a no-op stub when the shared module is absent
  // or blocked, so tracking can never throw into the game loop.
  const NOOP = { init(){}, gameStart(){}, levelStart(){}, levelComplete(){}, levelRestart(){}, hintUsed(){} };
  const T = () => (window.ZAM_TRACK || NOOP);
  T().init('tessera');

  function initGame() {
    grid = emptyGrid();
    refillBag();
    vowelStreak = 0;
    consonantStreak = 0;
    score = 0;
    wordsFound = 0;
    lettersDropped = 0;
    gameOver = false;
    levelIdx = 0;
    clearFlashes = [];
    nextLetter = drawLetter();
    spawnTile();
    requestAnimationFrame(loop);
    T().gameStart(); T().levelStart(1);
  }

  function spawnTile() {
    const col = Math.floor(COLS / 2);
    const letter = nextLetter || drawLetter();
    nextLetter = drawLetter();
    // Active tile starts in row 0; next step (move to row 1) is scheduled
    // one full interval later so the player can read it before it falls.
    active = { letter, col, row: 0, nextStepAt: performance.now() + currentStepInterval() };
    fastDropActive = false;
    // If the spawn cell is already occupied, the stack is full → game over.
    if (grid[0][col] !== null) {
      gameOver = true;
      T().levelComplete(1, score);
    }
  }

  // Get the lowest empty row in this column.
  function lowestEmpty(col) {
    for (let r = ROWS - 1; r >= 0; r--) {
      if (grid[r][col] === null) return r;
    }
    return -1;
  }

  // Lock the active tile into place and run word detection.
  function lockTile() {
    if (!active) return;
    const col = active.col;
    const row = lowestEmpty(col);
    if (row === -1) {
      // Column overflow — game over.
      gameOver = true;
      T().levelComplete(1, score);
      sfxGameOver();
      active = null;
      return;
    }
    const [body, top] = tileColor();
    grid[row][col] = { letter: active.letter, body, top };
    lettersDropped++;
    if (lettersDropped % 10 === 0) levelIdx++;
    active = null;
    sfxTile();
    detectAndClearWords();
    if (!gameOver) spawnTile();
  }

  // Sweep grid for horizontal and vertical word matches (3-6 letters).
  // Greedy left-to-right / top-to-bottom; longest match at each starting cell.
  function detectAndClearWords() {
    const toClear = new Set();
    let longestThisPass = 0;
    // horizontals
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        for (let len = 7; len >= 3; len--) {
          if (c + len > COLS) continue;
          let w = '';
          let ok = true;
          for (let k = 0; k < len; k++) {
            const cell = grid[r][c + k];
            if (!cell) { ok = false; break; }
            w += cell.letter;
          }
          if (!ok) continue;
          if (VALID_WORDS.has(w)) {
            for (let k = 0; k < len; k++) toClear.add(r + ',' + (c + k));
            score += len * len * 10;       // longer = exponentially better
            wordsFound++;
            if (len > longestThisPass) longestThisPass = len;
            break; // longest match at this start, move on
          }
        }
      }
    }
    // verticals
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r < ROWS; r++) {
        for (let len = 7; len >= 3; len--) {
          if (r + len > ROWS) continue;
          let w = '';
          let ok = true;
          for (let k = 0; k < len; k++) {
            const cell = grid[r + k][c];
            if (!cell) { ok = false; break; }
            w += cell.letter;
          }
          if (!ok) continue;
          if (VALID_WORDS.has(w)) {
            for (let k = 0; k < len; k++) toClear.add((r + k) + ',' + c);
            score += len * len * 10;
            wordsFound++;
            if (len > longestThisPass) longestThisPass = len;
            break;
          }
        }
      }
    }
    if (toClear.size === 0) return;
    if (longestThisPass >= 3) sfxWord(longestThisPass);
    const cells = [];
    for (const key of toClear) {
      const [r, c] = key.split(',').map(Number);
      cells.push({ r, c });
    }
    clearFlashes.push({ cells, startAt: performance.now() });
    // Remove tiles and apply gravity
    for (const { r, c } of cells) grid[r][c] = null;
    applyGravity();
  }

  function applyGravity() {
    for (let c = 0; c < COLS; c++) {
      const stack = [];
      for (let r = ROWS - 1; r >= 0; r--) {
        if (grid[r][c]) stack.push(grid[r][c]);
      }
      for (let r = ROWS - 1; r >= 0; r--) {
        grid[r][c] = stack[ROWS - 1 - r] || null;
      }
    }
  }

  // ---------- INPUT ----------
  let keys = { ArrowLeft: false, ArrowRight: false, ArrowDown: false };
  let leftHeld = 0, rightHeld = 0;
  const HORIZ_REPEAT_MS = 110;

  window.addEventListener('keydown', (e) => {
    if (e.key === 'm' || e.key === 'M') {
      ensureAudio();
      setSound(!sfx.isOn());
      if (sfx.isOn()) tone(660, 0.06, 0.04, 'sine');
      return;
    }
    if (awaitingStart && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      ensureAudio();
      awaitingStart = false;
      sfxStart();
      initGame();
      return;
    }
    if (gameOver && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      sfxStart();
      initGame();
      return;
    }
    if (!active) return;
    if (e.key === 'ArrowLeft')  {
      if (active.col > 0) { active.col--; sfxTick(); }
      keys.ArrowLeft = true; e.preventDefault();
    }
    else if (e.key === 'ArrowRight') {
      if (active.col < COLS - 1) { active.col++; sfxTick(); }
      keys.ArrowRight = true; e.preventDefault();
    }
    else if (e.key === 'ArrowDown' || e.key === ' ') {
      // Fast-drop: shorten the next step to FAST_DROP_MS so the tile rains
      // down quickly. The flag persists until keyup so it keeps applying as
      // each step completes.
      fastDropActive = true;
      active.nextStepAt = Math.min(active.nextStepAt, performance.now() + FAST_DROP_MS);
      keys.ArrowDown = true;
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => {
    if (e.key in keys) keys[e.key] = false;
    if (e.key === 'ArrowDown' || e.key === ' ') {
      fastDropActive = false;
    }
  });

  // Pointer / touch — uses shared/input.js. The targetKey() callback tells
  // ZInput what counts as "the same target" for double-tap detection:
  // column index for a tap in the grid area, distinct sentinel strings
  // elsewhere (so tapping the sound button then a grid column never
  // registers as a double-tap).
  function inRect(r, lx, ly) {
    return lx >= r.x && lx <= r.x + r.w && ly >= r.y && ly <= r.y + r.h;
  }
  function tapTarget(p) {
    if (inRect(SOUND_BTN, p.x, p.y)) return 'sound';
    if (awaitingStart) return inRect(START_BTN, p.x, p.y) ? 'start' : 'instructions';
    if (gameOver) return 'gameover';
    if (!active) return 'idle';
    if (p.y > GRID_Y - CELL && p.y < GRID_Y + GRID_H + 40) {
      return 'col:' + Math.max(0, Math.min(COLS - 1, Math.floor((p.x - GRID_X) / CELL)));
    }
    return 'outside';
  }
  window.ZInput.onTap(canvas, ({ x, y, isDouble, event }) => {
    ensureAudio();

    if (inRect(SOUND_BTN, x, y)) {
      setSound(!sfx.isOn());
      if (sfx.isOn()) tone(660, 0.06, 0.04, 'sine');
      return;
    }
    if (awaitingStart && guideBox && ZAM_GUIDE.inBox(guideBox, x, y)) { guideDown = { id: event.pointerId, y }; return; }
    if (awaitingStart) {
      if (inRect(START_BTN, x, y)) {
        awaitingStart = false;
        sfxStart();
        initGame();
      }
      return;
    }
    if (gameOver) { sfxStart(); initGame(); return; }
    if (!active) return;
    if (y > GRID_Y - CELL && y < GRID_Y + GRID_H + 40) {
      const col = Math.max(0, Math.min(COLS - 1, Math.floor((x - GRID_X) / CELL)));
      if (isDouble && col === active.col) { lockTile(); return; }
      if (col !== active.col) {
        active.col = col;
        sfxTick();
      }
    }
  }, { doubleTapMs: 320, targetKey: tapTarget });
  // The guide link: a tap (released on the link, within 8px of where it went down) opens the guide.
  canvas.addEventListener('pointerup', (e) => {
    const g = guideDown; guideDown = null;
    if (!g || g.id !== e.pointerId || !awaitingStart) return;
    const { x, y } = window.ZInput.getXY(canvas, e.clientX, e.clientY);
    if (Math.abs(y - g.y) < 8 && ZAM_GUIDE.inBox(guideBox, x, y)) ZAM_GUIDE.open();
  });
  canvas.addEventListener('pointercancel', () => { guideDown = null; });

  // ---------- RENDERING ----------
  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y,     x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x,     y + h, r);
    ctx.arcTo(x,     y + h, x,     y,     r);
    ctx.arcTo(x,     y,     x + w, y,     r);
    ctx.closePath();
  }

  function drawSoundButton() {
    // First of the four HUD columns. Just the speaker glyph — no background
    // panel — so it reads as a clean icon matching SCORE/WORDS/NEXT. Centred
    // on its column, vertically between the title row (y16) and value row (y38).
    const cx = HUD_COLS[0];
    const cy = 27;
    // Comfortable 32×32 tap target around the glyph.
    SOUND_BTN.x = cx - 16; SOUND_BTN.y = cy - 16; SOUND_BTN.w = 32; SOUND_BTN.h = 32;

    ctx.save();
    ctx.fillStyle = sfx.isOn() ? C.text : C.textMute;
    ctx.strokeStyle = sfx.isOn() ? C.text : C.textMute;
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 3);
    ctx.lineTo(cx - 3, cy - 3);
    ctx.lineTo(cx + 1, cy - 5);
    ctx.lineTo(cx + 1, cy + 5);
    ctx.lineTo(cx - 3, cy + 3);
    ctx.lineTo(cx - 6, cy + 3);
    ctx.closePath();
    ctx.fill();
    if (sfx.isOn()) {
      ctx.beginPath(); ctx.arc(cx + 3, cy, 2.5, -Math.PI / 3, Math.PI / 3); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx + 3, cy, 5,   -Math.PI / 3, Math.PI / 3); ctx.stroke();
    } else {
      ctx.strokeStyle = C.accentHi;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 8, cy + 8);
      ctx.lineTo(cx + 8, cy - 8);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawHUD() {
    // Columns 2–4 of the four-column HUD (column 1 is the sound icon, drawn by
    // drawSoundButton). Each value sits centred directly under its title.
    const colSCORE = HUD_COLS[1];
    const colWORDS = HUD_COLS[2];
    const colNEXT  = HUD_COLS[3];

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Titles
    ctx.font = '700 11px Inter, sans-serif';
    ctx.fillStyle = C.textMute;
    ctx.fillText('SCORE', colSCORE, 16);
    ctx.fillText('WORDS', colWORDS, 16);
    ctx.fillText('NEXT',  colNEXT,  16);

    // SCORE + WORDS values
    ctx.font = '800 24px Inter, sans-serif';
    ctx.fillStyle = C.text;
    ctx.fillText(String(score), colSCORE, 38);
    ctx.fillText(String(wordsFound), colWORDS, 38);

    // NEXT value — the upcoming tile, centred under its title.
    //   Title baseline middle: y=16 (text spans ~10–22)
    //   Tile spans 26–50, so ≥4 px clear of the title above and the playfield
    //   below (playfield card starts at GRID_Y - 10 = 54).
    if (nextLetter) {
      const sz = 24;
      const previewX = colNEXT - sz / 2, previewY = 26;
      const [body, top] = tileColor();
      drawTileAt(previewX, previewY, sz, nextLetter, body, top, 1);
    }
  }

  function drawPlayfield() {
    // Playfield backing — wraps the cells tightly (no protruding outer frame).
    // It only shows through the gaps between cells, keeping the checker look.
    ctx.fillStyle = C.playfield;
    roundRect(GRID_X, GRID_Y, GRID_W, GRID_H, 10);
    ctx.fill();

    // Column hover guide (under active tile)
    if (active && !gameOver) {
      const gx = GRID_X + active.col * CELL;
      ctx.fillStyle = C.accentHi;
      ctx.globalAlpha = 0.08;
      ctx.fillRect(gx, GRID_Y, CELL, GRID_H);
      ctx.globalAlpha = 1;
    }

    // Empty cells (subtle checker)
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c]) continue;
        const x = GRID_X + c * CELL + 2;
        const y = GRID_Y + r * CELL + 2;
        ctx.fillStyle = (r + c) % 2 === 0 ? C.cellEmpty : C.cellEmpty2;
        roundRect(x, y, CELL - 4, CELL - 4, 6);
        ctx.fill();
      }
    }

    // Subtle border
    ctx.strokeStyle = C.cellLine;
    ctx.lineWidth = 1;
    roundRect(GRID_X - 0.5, GRID_Y - 0.5, GRID_W + 1, GRID_H + 1, 8);
    ctx.stroke();
  }

  function drawTileAt(x, y, sz, letter, body, top, opacity) {
    ctx.save();
    ctx.globalAlpha = opacity != null ? opacity : 1;
    // Body
    ctx.fillStyle = body;
    roundRect(x, y, sz, sz, 7);
    ctx.fill();
    // Highlight strip (top quarter)
    ctx.fillStyle = top;
    roundRect(x + 3, y + 3, sz - 6, sz * 0.36, 5);
    ctx.fill();
    // Letter
    ctx.fillStyle = C.tileFace;
    ctx.font = '800 ' + Math.floor(sz * 0.6) + 'px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, x + sz / 2, y + sz / 2 + 2);
    ctx.restore();
  }

  function drawPlacedTiles() {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const t = grid[r][c];
        if (!t) continue;
        const x = GRID_X + c * CELL + 2;
        const y = GRID_Y + r * CELL + 2;
        drawTileAt(x, y, CELL - 4, t.letter, t.body, t.top, 1);
      }
    }
  }

  function drawActiveTile() {
    if (!active || gameOver) return;
    const x = GRID_X + active.col * CELL + 2;
    const y = GRID_Y + active.row * CELL + 2;
    const [body, top] = tileColor();
    // Landing-row preview: faded outline at the cell the tile will lock into.
    const landRow = lowestEmpty(active.col);
    if (landRow !== -1 && landRow !== active.row) {
      const ly = GRID_Y + landRow * CELL + 2;
      ctx.fillStyle = C.accentHi;
      ctx.globalAlpha = 0.2;
      roundRect(x, ly, CELL - 4, CELL - 4, 6);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    drawTileAt(x, y, CELL - 4, active.letter, body, top, 1);
  }

  function drawClearFlashes(now) {
    for (let i = clearFlashes.length - 1; i >= 0; i--) {
      const f = clearFlashes[i];
      const t = (now - f.startAt) / 420;
      if (t >= 1) { clearFlashes.splice(i, 1); continue; }
      const alpha = 1 - t;
      ctx.fillStyle = C.flashGood;
      ctx.globalAlpha = alpha * 0.65;
      for (const { r, c } of f.cells) {
        const x = GRID_X + c * CELL + 2;
        const y = GRID_Y + r * CELL + 2;
        const sz = (CELL - 4) * (1 + t * 0.3);
        const ox = (sz - (CELL - 4)) / 2;
        roundRect(x - ox, y - ox, sz, sz, 8);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawHintRow() {
    // Optically centred between the grid bottom and either the banner top
    // (mobile) or the canvas bottom (desktop). actualBoundingBox* gives the
    // tight glyph rectangle so caps don't drift above true visual centre.
    /* The word list is what the whole game runs on, so its failure is the one
       thing this row should say instead of the controls. */
    const text = dictFailed
      ? 'WORD LIST DID NOT LOAD. REFRESH THE PAGE TO PLAY.'
      : (MODE === 'mobile'
        ? 'TAP A COLUMN TO MOVE THE TILE'
        : '← →  MOVE   ·   ↓ / SPACE  FAST DROP   ·   CLICK A COLUMN TO MOVE');
    const stripTop    = GRID_Y + GRID_H;
    const stripBot    = BANNER_H > 0 ? BANNER_Y : H;
    const stripHeight = stripBot - stripTop;
    ctx.font = (dictFailed ? '700 11px' : '500 11px') + ' Inter, sans-serif';
    ctx.fillStyle = dictFailed ? C.accentHi : C.textMute;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    const m = ctx.measureText(text);
    const ascent  = m.actualBoundingBoxAscent;
    const descent = m.actualBoundingBoxDescent;
    const glyphH  = ascent + descent;
    const baselineY = stripTop + (stripHeight - glyphH) / 2 + ascent;
    ctx.fillText(text, W / 2, baselineY);
  }

  // Banner-ad placeholder, mobile-only. Dashed rectangle with "AD · 320 × 50",
  // matching the desktop ad-slot style so wiring a real ad network later is a
  // visual no-op. Disabled on desktop (BANNER_H === 0), and never drawn while
  // CANVAS_AD (top of file) is false; it once followed `body.ads-on`. Before any guard a phone
  // player saw an empty "AD" box under the board, while every HTML ad slot on
  // the same page stayed hidden. The band stays reserved either way.
  function drawBannerAd() {
    if (BANNER_H === 0) return;
    if (!CANVAS_AD) return;
    ctx.fillStyle = C.panel;
    roundRect(BANNER_X, BANNER_Y, BANNER_W, BANNER_H, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 4]);
    roundRect(BANNER_X + 0.5, BANNER_Y + 0.5, BANNER_W - 1, BANNER_H - 1, 8);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = '700 11px Inter, sans-serif';
    ctx.fillStyle = C.textMute;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AD · 320 × 50', BANNER_X + BANNER_W / 2, BANNER_Y + BANNER_H / 2);
  }

  // Instructions screen — shown once on first load (after splash) and dismissed
  // by the START button. Subsequent restarts (after game-over) skip straight to
  // gameplay since the player already knows the rules.
  // Mobile: image stacked on top of text. Desktop: image left, text right.
  const HOW_TO_PLAY_CYAN = '#4DC3FF';   // brand cyan for the heading
  const instrImgMobile  = new Image();
  const instrImgDesktop = new Image();
  let instrMobileReady  = false;
  let instrDesktopReady = false;
  instrImgMobile.onload  = () => { instrMobileReady  = true; };
  instrImgDesktop.onload = () => { instrDesktopReady = true; };
  instrImgMobile.src  = '../images/tesserainstructions.png';
  instrImgDesktop.src = '../images/tesserainstructions-desktop.png';

  const RULES_LINES = [
    'Tap a column to slide the falling tile there.',
    'Form English words across or down',
    '3 letters minimum',
    'Longer words score exponentially more.',
    'Game gets faster as you play.',
    'Double tap the square to land a tile faster',
  ];

  function drawInstructions() {
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, BANNER_H > 0 ? BANNER_Y - 8 : H);

    if (MODE === 'mobile') drawInstructionsMobile();
    else                   drawInstructionsDesktop();
  }

  /* On a phone the page is pinned under the game (2026-12-05, the owner), so the
     written guide below opens from this screen: 'Read the full guide', first
     under the heading so it is seen at once. shared/guide.js draws it and opens
     it. Its row is a 44 high touch target and never scales. A tap on it opens
     the guide and nothing else; a press that starts on it is held until release. */
  let guideBox = null, guideDown = null;
  const guideLink = () => !!(window.ZAM_GUIDE && ZAM_GUIDE.wanted());

  /* The phone layout, laid out once here so the draw and instrFit() read the
     same numbers. The link's row pushed START off the bottom of a 568-tall
     phone, and on a phone held sideways START was already off the bottom
     before it (its bottom at 406 in a 360 frame). So the heading keeps its
     place at 55% when everything under it fits, and otherwise rises to make
     room, the picture taking whatever is left above it and left out when that
     is too little to read. Only if the heading would then reach the sound
     button does the type shrink, floor 0.72. START never scales. */
  const HUD_BOTTOM = 27 + 16;           // the sound button's touch box (drawSoundButton)
  function instrLayoutMobile() {
    const playBot = BANNER_H > 0 ? BANNER_Y - 8 : H;
    const link = guideLink() ? ZAM_GUIDE.ROW + ZAM_GUIDE.GAP : 0;
    const btnW = 240, btnH = 56, n = RULES_LINES.length;
    let ts = 1, headingY = 0;
    for (;;) {
      const below = 40 * ts + link + n * 22 * ts + 24 * ts + btnH;   // heading centre to START bottom
      headingY = Math.min(Math.floor(playBot * 0.55), Math.floor(H - 8 - below));
      if (headingY - 14 * ts >= HUD_BOTTOM + 4 || ts <= 0.72) break;
      ts = Math.max(0.72, ts - 0.04);
    }
    const lineH = 22 * ts;
    const linkTop = headingY + 40 * ts - lineH / 2;
    const rulesTop = headingY + 40 * ts + link;
    const btnY = rulesTop + n * lineH + 24 * ts;
    let img = null;
    if (instrMobileReady) {
      const imgMaxH = Math.min(Math.floor(playBot * 0.40), Math.floor(headingY - 14 * ts - 12 - 20));
      const imgMaxW = Math.floor(W * 0.86);
      const aspect = instrImgMobile.width / instrImgMobile.height;
      let drawH = imgMaxH;
      let drawW = drawH * aspect;
      if (drawW > imgMaxW) { drawW = imgMaxW; drawH = drawW / aspect; }
      if (drawH >= 48) img = { x: W / 2 - drawW / 2, y: 20, w: drawW, h: drawH };
    }
    return { ts, link, playBot, headingY, lineH, linkTop, rulesTop, btnX: W / 2 - btnW / 2, btnY, btnW, btnH, img };
  }

  function drawInstructionsMobile() {
    const midX = W / 2;
    const L = instrLayoutMobile();

    if (L.img) ctx.drawImage(instrImgMobile, L.img.x, L.img.y, L.img.w, L.img.h);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const headingY = L.headingY;
    ctx.font = '800 ' + (28 * L.ts).toFixed(2) + 'px Inter, sans-serif';
    ctx.fillStyle = HOW_TO_PLAY_CYAN;
    ctx.fillText('HOW TO PLAY', midX, headingY);

    guideBox = null;
    if (L.link) guideBox = ZAM_GUIDE.drawLink(ctx, midX, L.linkTop);

    ctx.font = '500 ' + (15 * L.ts).toFixed(2) + 'px Inter, sans-serif';
    ctx.fillStyle = C.text;
    const lineH = L.lineH;
    const rulesTop = L.rulesTop;
    for (let i = 0; i < RULES_LINES.length; i++) {
      ctx.fillText(RULES_LINES[i], midX, rulesTop + i * lineH);
    }

    const btnW = L.btnW, btnH = L.btnH;
    const btnY = L.btnY;
    const btnX = L.btnX;
    START_BTN.x = btnX; START_BTN.y = btnY; START_BTN.w = btnW; START_BTN.h = btnH;
    ctx.fillStyle = C.accent;
    roundRect(btnX, btnY, btnW, btnH, btnH / 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 14px Inter, sans-serif';
    ctx.fillText('START', midX, btnY + btnH / 2 + 1);
  }

  let instrDesk = null;                 // the desktop screen as last drawn, for instrFit()
  function drawInstructionsDesktop() {
    // Two columns: portrait illustration on the left, text + button on the right.
    // Canvas is 760×570 on desktop.
    const leftColX = 20;
    const leftColW = Math.floor(W * 0.46);          // ~350 px
    const rightColX = leftColW + 40;                // ~390
    const rightColMidX = rightColX + (W - rightColX) / 2;

    if (instrDesktopReady) {
      const imgMaxH = H - 40;                        // 16 px breathing room top + bottom
      const aspect = instrImgDesktop.width / instrImgDesktop.height;
      let drawH = imgMaxH;
      let drawW = drawH * aspect;
      if (drawW > leftColW) { drawW = leftColW; drawH = drawW / aspect; }
      // Vertically centre within the left column.
      const imgY = (H - drawH) / 2;
      ctx.drawImage(instrImgDesktop, leftColX, imgY, drawW, drawH);
    }

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Compute heading + rules + button as a single vertical group, then centre
    // the group on the right column.
    const headingFont = '800 32px Inter, sans-serif';
    const rulesFont   = '500 14px Inter, sans-serif';
    const lineH = 24;
    const headingToRulesGap = 36;
    const rulesToBtnGap = 28;
    const btnW = 240, btnH = 52;
    const link = guideLink() ? ZAM_GUIDE.ROW + ZAM_GUIDE.GAP : 0;   // the guide link, first under the heading

    const groupH = 36 /* heading */ + headingToRulesGap + link
                 + RULES_LINES.length * lineH + rulesToBtnGap + btnH;
    const groupTop = (H - groupH) / 2;

    ctx.font = headingFont;
    ctx.fillStyle = HOW_TO_PLAY_CYAN;
    const headingY = groupTop + 18;
    ctx.fillText('HOW TO PLAY', rightColMidX, headingY);

    guideBox = null;
    if (link) guideBox = ZAM_GUIDE.drawLink(ctx, rightColMidX, headingY + headingToRulesGap - lineH / 2);

    ctx.font = rulesFont;
    ctx.fillStyle = C.text;
    const rulesTop = headingY + headingToRulesGap + link;
    for (let i = 0; i < RULES_LINES.length; i++) {
      ctx.fillText(RULES_LINES[i], rightColMidX, rulesTop + i * lineH);
    }

    const btnY = rulesTop + RULES_LINES.length * lineH + rulesToBtnGap - 12;
    const btnX = rightColMidX - btnW / 2;
    instrDesk = { groupTop, headingBottom: headingY + 16, link, linkTop: headingY + headingToRulesGap - lineH / 2,
                  firstRuleTop: rulesTop - lineH / 2, rulesBottom: rulesTop + (RULES_LINES.length - 0.5) * lineH, btnY, btnH };
    START_BTN.x = btnX; START_BTN.y = btnY; START_BTN.w = btnW; START_BTN.h = btnH;
    ctx.fillStyle = C.accent;
    roundRect(btnX, btnY, btnW, btnH, btnH / 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 14px Inter, sans-serif';
    ctx.fillText('START', rightColMidX, btnY + btnH / 2 + 1);
  }

  // How far a string reaches above its own centre, at the size given. Linear in
  // font size for one face, so one measurement covers every scale.
  function goAscent(px, weight, str) {
    const f = ctx.font, b = ctx.textBaseline;
    ctx.font = weight + ' ' + px + 'px Inter, sans-serif';
    ctx.textBaseline = 'middle';
    const a = ctx.measureText(str).actualBoundingBoxAscent || px * 0.36;
    ctx.font = f; ctx.textBaseline = b;
    return a;
  }

  // The game-over card is a stack of fixed offsets around the middle of the
  // GRID, not of the frame, and the grid is only GRID_H tall. Unscaled it needs
  // GRID_H >= 204, and on a phone held sideways GRID_H comes out around 143, so
  // the card ran out of its own panel top and bottom with the PLAY AGAIN button
  // over the board. Nothing could see it: this is the same shape as Untangle's
  // win card, found in the same sweep on 2026-08-21.
  //
  // Same two-stage rule as the rules cards: shrink, and once shrinking further
  // would go under the legibility floor, drop the decorative eyebrow rather
  // than keep it too small to read. The button never scales.
  const GO_DROP_EYEBROW_BELOW = 0.85;
  const GO_SCALE_FLOOR        = 0.85;   // below this, take the whole frame instead
  function gameOverLayout() {
    const btnW = 280, btnH = 52;
    const PAD  = 1;                       // real clearance, not a knife-edge
    const topWithEyebrow = 80 + goAscent(12, '700', 'STACK FILLED');
    const topScoreOnly   = 24 + goAscent(56, '800', '000');
    const fitIn = (half, topNat) =>
      Math.min(1, (half - PAD) / topNat, (half - PAD - btnH) / 60);

    // Preferred: sit inside the grid panel, so the board stays visible around
    // the card. Scaling alone cannot always get there, because on a short frame
    // the BUTTON on its own is most of the panel's half-height: at a 300px-tall
    // frame the grid is 117 and the button is 52. So when the panel cannot hold
    // it at a legible scale, the card takes the whole frame instead and scrims
    // the lot. Stained settles the same problem the same way, in endBlock().
    const panelHalf = GRID_H / 2 + 10;
    let s = fitIn(panelHalf, topWithEyebrow);
    let showEyebrow = true;
    if (s < GO_DROP_EYEBROW_BELOW) { showEyebrow = false; s = fitIn(panelHalf, topScoreOnly); }

    if (s >= GO_SCALE_FLOOR) {
      return { midY: GRID_Y + GRID_H / 2, half: panelHalf, scale: Math.min(1, s),
               showEyebrow, fullFrame: false, btnW, btnH,
               btnY: GRID_Y + GRID_H / 2 + 60 * Math.min(1, s) };
    }

    const frameHalf = H / 2;
    let fs = fitIn(frameHalf, topWithEyebrow);
    let frameEyebrow = true;
    if (fs < GO_DROP_EYEBROW_BELOW) { frameEyebrow = false; fs = fitIn(frameHalf, topScoreOnly); }
    fs = Math.max(0.72, Math.min(1, fs));
    return { midY: H / 2, half: frameHalf, scale: fs, showEyebrow: frameEyebrow,
             fullFrame: true, btnW, btnH, btnY: H / 2 + 60 * fs };
  }

  function drawGameOver() {
    const L = gameOverLayout(), s = L.scale;
    // Dark-tinted overlay so verdict text reads cleanly over any board state.
    ctx.fillStyle = 'rgba(14, 23, 38, 0.92)';
    if (L.fullFrame) {
      ctx.fillRect(0, 0, W, H);
    } else {
      roundRect(GRID_X - 10, GRID_Y - 10, GRID_W + 20, GRID_H + 20, 14);
      ctx.fill();
    }

    const midX = W / 2;
    const midY = L.midY;
    const px = (base) => Math.max(8, Math.round(base * s));
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (L.showEyebrow) {
      ctx.font = '700 ' + px(12) + 'px Inter, sans-serif';
      ctx.fillStyle = C.accentHi;
      ctx.fillText('STACK FILLED', midX, midY - 80 * s);
    }

    ctx.font = '800 ' + px(56) + 'px Inter, sans-serif';
    ctx.fillStyle = C.text;
    ctx.fillText(String(score), midX, midY - 24 * s);
    ctx.font = '500 ' + px(12) + 'px Inter, sans-serif';
    ctx.fillStyle = C.textDim;
    ctx.fillText('FINAL SCORE', midX, midY + 8 * s);

    ctx.font = '700 ' + px(14) + 'px Inter, sans-serif';
    ctx.fillStyle = C.text;
    ctx.fillText(wordsFound + ' WORDS · ' + lettersDropped + ' LETTERS', midX, midY + 36 * s);

    // Pill button — generous internal padding (≥36 px each side, 14 px top/bottom).
    // Not scaled: it is a house size and a touch target.
    const btnW = L.btnW, btnH = L.btnH;
    const bx = midX - btnW / 2;
    const by = L.btnY;
    ctx.fillStyle = C.accent;
    roundRect(bx, by, btnW, btnH, btnH / 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 13px Inter, sans-serif';
    ctx.fillText('PLAY AGAIN  ·  PRESS ENTER', midX, by + btnH / 2 + 1);
  }

  // ---------- DEBUG HANDLE ----------
  // Tessera had none, which is why nothing ever measured the game-over card.
  window.__tessera = {
    get mode() { return MODE; },
    get score() { return score; },
    // Assertable, so the silent-failure path can be tested rather than argued about.
    get dictFailed() { return dictFailed; },
    get dictWords() { return VALID_WORDS.size; },
    frame() { return { W: W, H: H, GRID_Y: GRID_Y, GRID_H: GRID_H, CELL: CELL }; },
    // The game-over card's real extent against the tinted panel it sits in.
    overFit() {
      const L = gameOverLayout(), s = L.scale;
      const top = L.showEyebrow
        ? L.midY - 80 * s - goAscent(Math.max(8, Math.round(12 * s)), '700', 'STACK FILLED')
        : L.midY - 24 * s - goAscent(Math.max(8, Math.round(56 * s)), '800', String(score || 0));
      const bottom = L.btnY + L.btnH;
      const panelTop = L.fullFrame ? 0 : GRID_Y - 10;
      const panelBot = L.fullFrame ? H : GRID_Y + GRID_H + 10;
      return {
        W: W, H: H, mode: MODE, gridH: GRID_H, fullFrame: L.fullFrame,
        scale: Math.round(s * 1000) / 1000, eyebrow: L.showEyebrow,
        top: Math.round(top), bottom: Math.round(bottom),
        overTop: Math.round(Math.max(0, panelTop - top)),
        overBottom: Math.round(Math.max(0, bottom - panelBot)),
        onCanvas: top >= 0 && bottom <= H,
        fits: top >= panelTop && bottom <= panelBot,
      };
    },
    /* The HOW TO PLAY screen, the card that carries the guide link. It had no
       detector. Everything must sit in the frame in order: heading under the
       sound button, picture (if drawn) above the heading, the link row between
       heading and first rule, the last rule above START, START on the canvas.
       It does not scroll (scrollMax 0). */
    instrFit() {
      if (MODE !== 'mobile') {
        const D = instrDesk;
        if (!D) return { W, H, mode: MODE, drawn: false, scrollMax: 0, fits: false };
        return { W, H, mode: MODE, link: !!D.link, groupTop: Math.round(D.groupTop),
                 btnBottom: Math.round(D.btnY + D.btnH), scrollMax: 0,
                 fits: D.groupTop >= 0 && D.rulesBottom <= D.btnY && D.btnY + D.btnH <= H &&
                       (!D.link || (D.linkTop >= D.headingBottom && D.linkTop + ZAM_GUIDE.ROW <= D.firstRuleTop)) };
      }
      const L = instrLayoutMobile();
      const headingTop = L.headingY - 14 * L.ts, headingBottom = L.headingY + 14 * L.ts;
      const firstRuleTop = L.rulesTop - L.lineH / 2;
      const rulesBottom = L.rulesTop + (RULES_LINES.length - 0.5) * L.lineH;
      const linkOk = !L.link || (L.linkTop >= headingBottom && L.linkTop + ZAM_GUIDE.ROW <= firstRuleTop);
      return {
        W, H, mode: MODE, ts: Math.round(L.ts * 100) / 100, link: !!L.link,
        image: L.img ? Math.round(L.img.h) : 0, imageBottom: L.img ? Math.round(L.img.y + L.img.h) : null,
        headingTop: Math.round(headingTop), linkTop: L.link ? Math.round(L.linkTop) : null,
        rulesBottom: Math.round(rulesBottom), btnTop: Math.round(L.btnY), btnBottom: Math.round(L.btnY + L.btnH),
        aboveBannerReserve: L.btnY + L.btnH <= L.playBot, scrollMax: 0,
        fits: headingTop >= HUD_BOTTOM && (!L.img || L.img.y + L.img.h <= headingTop) && linkOk &&
              rulesBottom <= L.btnY && L.btnY >= 0 && L.btnY + L.btnH <= H,
      };
    },
  };
  if (window.ZAM_GUIDE) {
    // Tessera has no Rules button: HOW TO PLAY is its rules card, shown on arrival (bootToInstructions).
    ZAM_GUIDE.openRules = () => { awaitingStart = true; };
    ZAM_GUIDE.rulesFit = () => window.__tessera.instrFit();
  }

  // ---------- LOOP ----------
  function loop(now) {
    // Background
    ctx.fillStyle = C.bg;
    ctx.fillRect(0, 0, W, H);

    if (awaitingStart) {
      // Instructions scene — no playfield, no HUD, just the rules + START.
      drawInstructions();
      drawSoundButton();
      drawBannerAd();
      requestAnimationFrame(loop);
      return;
    }

    drawHUD();
    drawSoundButton();
    drawPlayfield();
    drawPlacedTiles();
    drawClearFlashes(now);

    // Advance active tile — one row per step interval, with fast-drop override.
    if (active && !gameOver && now >= active.nextStepAt) {
      const landRow = lowestEmpty(active.col);
      if (landRow === -1 || active.row >= landRow) {
        lockTile();
      } else {
        active.row++;
        sfxFall();
        const interval = fastDropActive ? FAST_DROP_MS : currentStepInterval();
        active.nextStepAt = now + interval;
      }
    }
    drawActiveTile();
    drawHintRow();
    drawBannerAd();

    if (gameOver) drawGameOver();

    requestAnimationFrame(loop);
  }

  // ---------- START ----------
  // After splash: show the instructions overlay and start the render loop.
  // initGame() is gated on the player tapping START (handled in the pointer
  // listener above). Restarts after game-over skip the instructions screen.
  function bootToInstructions() {
    awaitingStart = true;
    requestAnimationFrame(loop);
  }
  if (document.getElementById('splash')) {
    window.addEventListener('splash-done', bootToInstructions, { once: true });
  } else {
    bootToInstructions();
  }
})();
