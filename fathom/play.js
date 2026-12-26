/* ============================================================
   FATHOM: THE DIG · the page
   ------------------------------------------------------------
   Draws sim.js and nothing else. Every rule lives in the sim so
   the Milestone-2 gate measures the game that ships.

   The chrome here is owner-locked and carried over from the
   open-water build verbatim: full-bleed world, floating
   instrument blocks, one-line DEPTH + bank read-out, DROP CARGO
   in plain words, the fleet card, AIR LOW, and the TOO HEAVY
   banner in SEALED's visual style. What changed below the
   chrome is the world: an ocean with a floor you dig into.

   Layout: two genuinely different ones. Desktop is the
   760 x 600 site frame; mobile is the measured viewport in JS,
   never CSS dvh.
   ============================================================ */
(() => {
  'use strict';

  // ---------- MODE ----------
  const MODE = (matchMedia('(pointer: coarse)').matches ||
                (window.innerWidth > 0 && window.innerWidth < 768))
    ? 'mobile' : 'desktop';
  document.body.classList.add('mode-' + MODE);

  // ---------- CANVAS ----------
  let LW, LH;
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const gameWrap = canvas.parentElement;
  const FRAME_W = 760, FRAME_H = 600;   // the one site-wide desktop frame

  /* THE WINDOW IS THE FRAME wherever the game IS the page: a phone, an embed,
     a portal package and the site's own full screen (DESIGN-SYSTEM 2.2).
     Fathom did this for full screen only, so inside a CrazyGames player it
     drew the 760 x 600 box and let the window letterbox it. That left about
     29% of their 16:9 window empty, which is the thing they rejected Comb
     for; fixed here on 2026-09-20. */
  const fillsWindow = () => MODE === 'mobile' ||
    document.documentElement.classList.contains('embed') ||
    document.body.classList.contains('focus-mode');

  function setCanvasVars() {
    if (fillsWindow()) {
      const vw = window.innerWidth > 0 ? window.innerWidth : FRAME_W;
      const vh = window.innerHeight > 0 ? window.innerHeight : FRAME_H;
      /* A zero reading is a hidden frame's first tick, not a narrow window.
         Narrower than the site frame, the desktop top band cannot hold its
         row of house-size pills, so such a window keeps its own shape but is
         laid out 760 across and scaled down, exactly as Comb does. */
      const k = (MODE === 'desktop' && vw < FRAME_W) ? FRAME_W / vw : 1;
      LW = Math.round(vw * k); LH = Math.round(vh * k);
    } else { LW = FRAME_W; LH = FRAME_H; }
    document.body.style.setProperty('--canvas-w', LW + 'px');
    document.body.style.setProperty('--canvas-h', LH + 'px');
  }
  function resizeCanvas() {
    const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
    const rect = canvas.getBoundingClientRect();
    const bW = Math.round((rect.width || LW) * dpr);
    const bH = Math.round((rect.height || LH) * dpr);
    if (canvas.width !== bW) canvas.width = bW;
    if (canvas.height !== bH) canvas.height = bH;
    const s = Math.min(bW / LW, bH / LH);
    ctx.setTransform(s, 0, 0, s, 0, 0);
  }
  /* Full screen: the frame grows, the drawing scale does not. A scrolling
     world anchors metres-per-pixel to FRAME_W so more world is revealed
     rather than the same picture blown up. */
  // The wrap takes the window too, so the canvas is not contain-fitted inside
  // a box of the old frame's shape.
  function fitFullscreen() {
    if (fillsWindow()) {
      gameWrap.style.width = (window.innerWidth > 0 ? window.innerWidth : LW) + 'px';
      gameWrap.style.height = (window.innerHeight > 0 ? window.innerHeight : LH) + 'px';
      return;
    }
    gameWrap.style.width = ''; gameWrap.style.height = '';
  }
  function onResize() {
    setCanvasVars();
    fitFullscreen();
    resizeCanvas();
    layout();
  }

  // ---------- AUDIO ----------
  /* The fleet is mixed about 4x too quiet; 2.2 is this game's owner-locked
     master gain. The mix IS the noise meter, so held verbs must be smooth:
     one soft blub per quarter second, never a per-frame crackle. */
  const SFX_GAIN = 2.2;
  const sfx = window.ZSFX ? window.ZSFX.create({ storageKey: 'zam.fathom.sfx', gain: SFX_GAIN }) : null;

  /* A phone starts sound only inside a touch that has ENDED, or a click or a
     key. Fathom makes its audio on the drag's pointerdown, which does not
     count, so on an iPhone the context was born suspended and nothing ever
     woke it: no sound at all on a phone (owner, CrazyGames QA, 2026-10-01;
     Marble met the same thing on 2026-09-27). So every lift, tap and key
     resumes it, and starts a one-sample silent buffer, which is what iOS
     wants, until it is running; and again whenever the page comes back. */
  function wakeAudio() {
    const ac = sfx && sfx.ensureAudio();
    if (!ac || ac.state === 'running') return;
    try { ac.resume(); } catch (_) {}
    try {
      const src = ac.createBufferSource();
      src.buffer = ac.createBuffer(1, 1, 22050);
      src.connect(ac.destination); src.start(0);
    } catch (_) {}
  }
  for (const type of ['pointerup', 'touchend', 'click', 'keydown']) {
    window.addEventListener(type, wakeAudio, { capture: true, passive: true });
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) wakeAudio(); });

  /* ---------- PORTAL ----------
     Harmless when there is no portal, which is every visit to zamborin.com.
     An ad silences the MASTER BUS, never sfx.setOn(): setOn writes the
     player's own sound switch to storage, and an ad has no business changing
     it. CrazyGames' muteAudio setting rides the same bus, which is how it
     outranks the switch without touching it. */
  const portal = window.ZAM_PORTAL;
  let adPaused = false, adMuted = false, siteMuted = false;
  function applyMute() {
    const bus = sfx && sfx.out();
    const want = (adMuted || siteMuted) ? 0 : SFX_GAIN;
    if (bus && bus.gain && Math.abs(bus.gain.value - want) > 1e-3) bus.gain.value = want;
  }
  if (portal) {
    portal.init({
      onPause: () => { adPaused = true; },
      onResume: () => { adPaused = false; },
      isMuted: () => adMuted,
      setMuted: (m) => { adMuted = !!m; applyMute(); },
    });
    portal.onSettings((s) => { siteMuted = !!(s && s.muteAudio); applyMute(); });
    /* Bracket the boot, as Comb does: CrazyGames measures load time up to
       gameplayStart, which waits for PLAY on the rules card, so without this
       pair the number includes however long the player spent reading. */
    portal.loadingStart();
    window.addEventListener('splash-done', () => portal.loadingStop(), { once: true });
    if (!document.getElementById('splash')) portal.loadingStop();
  }

  // ---------- BUTTONS / ANALYTICS ----------
  const UI = window.ZAM_UI;
  const NOOP = { init(){}, gameStart(){}, levelStart(){}, levelComplete(){},
                 levelRestart(){}, hintUsed(){}, track(){} };
  const T = () => (window.ZAM_TRACK || NOOP);
  T().init('fathom');

  // ---------- TOKENS ----------
  const C_BG = '#0E1726';                       // --bg (Ground)
  const C_SURFACE = '#131F36';                  // --bg-card (Surface)
  const C_RAISED = '#1A2A45';                   // --bg-panel (Raised)
  const SCRIM = (a) => 'rgba(10,16,28,' + a + ')';
  const TINT = (a) => 'rgba(255,255,255,' + a + ')';
  const INK72 = TINT(0.72), INK82 = TINT(0.82), INK90 = TINT(0.90), INK92 = TINT(0.92);

  /* When a meter starts flashing. AIR is deliberately NOT 0.20 like the other
     two: it already warned at 0.33 and that is the earlier, safer number —
     dropping it to 0.20 would make the game warn LATER than it does today,
     and air is the one meter you cannot recover without a climb. The bar
     turns coral at LOW_FRAC for all three; only the flashing banner uses
     these. Set WARN.air to LOW_FRAC to align them. */
  const LOW_FRAC = 0.20;
  const WARN = { air: 0.33, batt: LOW_FRAC, hull: LOW_FRAC };
  const C_ACCENT = '#C24A39';                   // --accent (fill under white type)
  const C_ACCENT_TEXT = '#FF6B5C';              // --accent-text (coral AS type/marks)
  const C_GREEN = '#5DD39E';
  const C_SUN = '#FFD23F';
  const C_BRAND = '#B0E0E6';

  // ---------- SIM ----------
  const SIM = window.FathomSim;
  const TUNE = SIM.TUNE;
  const TT = SIM.T;                             // cell states
  const TILE = TUNE.TILE;
  const qs = new URLSearchParams(location.search);

  /* ---------- SAVE, SCHEMA v2: the homestead ----------
     One ocean per save. The seed, every tile ever dug out of it, the bank
     and the fleet all persist; a closed tab costs the current dive's cargo
     and nothing else. Written on banking and on purchase, never on unload. */
  const SAVE_KEY = 'zam.fathom.save';
  let acctRead = false;          // CrazyGames' account copy has been read (THE ACCOUNT COPY)
  let savedHere = false;         // this session has written the device's save
  function readSave() {
    try { return JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); } catch (_) { return null; }
  }
  const saved = readSave();
  const seed = qs.has('seed') ? (parseInt(qs.get('seed'), 10) >>> 0)
             : (saved && (saved.v | 0) >= 2 && saved.seed != null) ? (saved.seed >>> 0)
             : ((Math.random() * 1e9) >>> 0);   // boot-time only; the run itself is seeded
  let run = new SIM.Run(seed);
  if (saved && !qs.has('seed')) run.loadWorldState(saved);

  // ---------- GAME SHELL STATE ----------
  /* THE FIRST SCREEN IS THE GAME (DESIGN-SYSTEM 10.1). Fathom used to open on
     a card with a DIVE button: the first thing a new player saw was text on a
     scrim, which is the pattern CrazyGames' QA calls out and the one Comb was
     rejected for. Every player now lands in the water with the boat at the
     surface. The rules stay one tap away on the ? button. */
  let card = null;               // 'rules' | 'fleet' | 'banked' | 'blackout' | 'breach' | null
  let cardData = null;
  let rulesScroll = 0;
  let pricesScroll = 0;
  let started = false;           // first real input -> analytics game_start
  /* THE VERB, SHOWN AT REST. Instead of explaining the controls on that card,
     the move loops beside the boat until the player makes it: on a phone the
     same ring and knob the game draws under a real thumb, sliding down and
     back; on a desktop the arrow keys, with DOWN pressed. It stops at the
     first input and a player with a save never sees it. */
  let tutor = !saved;
  let diveT0 = performance.now();

  // ---------- THE FLEET ----------
  /* Nine submarines, all the owner's models. The stat pips map onto the
     TUNE tiers (pip - 1); SPEED becomes a thrust multiplier, LAMP stretches
     the light, and DRILL — new with the dig — sets the bite rate and opens
     hard rock at 3. The fleet ladder is the region progression. Prices are
     starting guesses for the Milestone-6 gate to re-price. */
  const FLEET = [
    { name: 'Minnow', hull: 'minnow',     file: 'sub-1.png', lenM: 13.5, price: 0,
      st: { AIR: 1, CARGO: 1, BATT: 1, SPEED: 2, LAMP: 1, DRILL: 1 },
      blurb: 'Free, and every meter at its minimum. Cheap mistakes and short trips while you learn the law.' },
    { name: 'Lagoon', hull: 'lagoon',     file: 'sub-2.png', lenM: 14, price: 250,
      st: { AIR: 3, CARGO: 1, BATT: 2, SPEED: 1, LAMP: 2, DRILL: 1 },
      blurb: 'The longest breath at this end of the fleet, bought with the slowest hull in it.' },
    { name: 'Bluefin', hull: 'bluefin',    file: 'sub-3.png', lenM: 14, price: 600,
      st: { AIR: 2, CARGO: 2, BATT: 2, SPEED: 3, LAMP: 1, DRILL: 2 },
      blurb: 'Quick through a gallery, with enough drill for ordinary rock. No weakness and no speciality.' },
    { name: 'Sunfish', hull: 'sunfish',    file: 'sub-4.png', lenM: 14.5, price: 1100,
      st: { AIR: 2, CARGO: 3, BATT: 2, SPEED: 2, LAMP: 2, DRILL: 2 },
      blurb: 'The first hold big enough for a real haul, and steady on every other meter.' },
    { name: 'Dredger', hull: 'dredger',    file: 'sub-5.png', lenM: 15, price: 1800,
      st: { AIR: 2, CARGO: 5, BATT: 2, SPEED: 1, LAMP: 2, DRILL: 3 },
      blurb: 'A hold like a warehouse, and the drill that opens hard rock. Turns like a warehouse too.' },
    { name: 'Ember', hull: 'ember',      file: 'sub-6.png', lenM: 15, price: 2800,
      st: { AIR: 3, CARGO: 2, BATT: 5, SPEED: 3, LAMP: 1, DRILL: 3 },
      blurb: 'Battery for days, so it can cut fresh shafts all dive. Runs hot, and sees badly.' },
    { name: 'Sailfin', hull: 'sailfin',    file: 'sub-7.png', lenM: 15.5, price: 4200,
      st: { AIR: 3, CARGO: 3, BATT: 3, SPEED: 5, LAMP: 2, DRILL: 3 },
      blurb: 'Built to outrun its own bubbles. Everything respectable, speed exceptional.' },
    { name: 'Ghostlight', hull: 'ghostlight', file: 'sub-8.png', lenM: 16, price: 6500,
      st: { AIR: 4, CARGO: 3, BATT: 4, SPEED: 3, LAMP: 5, DRILL: 4 },
      blurb: 'A lamp that empties the dark and a drill that argues with anything. Few secrets left.' },
    { name: 'Poseidon', hull: 'poseidon',   file: 'sub-9.png', lenM: 16.5, price: 10000,
      st: { AIR: 5, CARGO: 5, BATT: 5, SPEED: 4, LAMP: 4, DRILL: 5 },
      blurb: 'Five where it counts and four where it does not. The one the trench tells stories about.' },
  ];
  /* The submersible fits exactly one 8 m block: its longer side is a tile,
     so it fills the shaft it digs instead of overhanging it. Every boat is
     the same size on purpose — a hull that does not fit the tunnel is not a
     mining machine, and the fleet already differentiates by its six stats.

     SUB_FILE stands in for all nine until the rest of the new submersible
     set exists; FLEET keeps each boat's own `file` for when it does. */
  const SUB_BLOCKS = 1;
  /* Every boat has its own hull as of 2026-09-01. The fallback to the Minnow
     stays, because a missing file should show the wrong boat rather than a
     hole in the water. */
  const SUBIMGS = FLEET.map(f => {
    const im = new Image();
    im.onload = () => { im._ok = true; };
    im.src = './assets/hull-' + (f.hull || 'minnow') + '.png?v=1';
    return im;
  });
  // Metres, from the sprite's own proportions. The art is cropped tight, so
  // the longer side IS the block and nothing is lost to transparent padding.
  function subSizeM(im) {
    const w = (im && im._ok && im.width) ? im.width : 800;
    const h = (im && im._ok && im.height) ? im.height : 649;
    const k = (TILE * SUB_BLOCKS) / Math.max(w, h);
    return { w: w * k, h: h * k };
  }
  let owned = [0], curSub = 0, fleetView = 0;
  function takeFleet(s) {
    owned = Array.isArray(s.owned) && s.owned.length
      ? s.owned.filter(n => n >= 0 && n < FLEET.length) : [0];
    if (!owned.includes(0)) owned.unshift(0);
    curSub = owned.includes(s.cur | 0) ? s.cur | 0 : 0;
    run.money = Math.max(0, s.m | 0);
  }
  if (saved) takeFleet(saved);
  function saveMeta() {
    savedHere = true;
    try {
      const s = run.saveState();
      s.owned = owned; s.cur = curSub;
      const json = JSON.stringify(s);
      try { localStorage.setItem(SAVE_KEY, json); } catch (_) {}
      if (acctRead) portal.setItem(SAVE_KEY, json);
    } catch (_) {}
  }
  function loadoutOf(i) {
    const st = FLEET[i].st;
    return { air: st.AIR - 1, cargo: st.CARGO - 1, batt: st.BATT - 1,
             thrustMul: 0.85 + st.SPEED * 0.13, lamp: st.LAMP, drill: st.DRILL };
  }
  function applyFleet() {
    run.applyLoadout(loadoutOf(curSub));
    run.air = run.airMax(); run.batt = run.battMax();
  }
  applyFleet();

  // ---------- SPRITES ----------
  /* The owner's clay models, one family per key, numbered from 1. Every
     draw falls back to painted clay until its image has loaded, so a slow
     connection sees the world, not holes. */
  /* Only what is drawn. plant-1..5 stayed in this list after the pivot and
     were fetched on every load without ever reaching the canvas: 284 KB of
     download for nothing. They come back when the reef needs them at M5. */
  /* Metals, 2026-09-12. Each family is the owner's own clay ore art re-coloured
     by a luminance gradient map, so the shading is theirs and only the metal
     changes: base metals (iron, copper, tungsten) on the rough ore rock,
     precious ones on the faceted nugget, so shape is a second cue beside
     colour. Silver and platinum were measured at 6.3 CIE Lab apart on the
     first pass — the same colour — and pulled to 26.8. */
  const SPRITE_SETS = { iron: 4, copper: 4, tungsten: 4, silver: 4, gold: 4,
                        platinum: 4, neodymium: 4, fish: 5, reef: 4 };
  const IMG = {};
  for (const key of Object.keys(SPRITE_SETS)) {
    IMG[key] = [];
    for (let i = 1; i <= SPRITE_SETS[key]; i++) {
      const im = new Image();
      im.onload = () => { im._ok = true; };
      im.src = './assets/' + key + '-' + i + '.png?v=1';
      IMG[key].push(im);
    }
  }
  /* The owner's tile textures, one per material. JPEG because they are
     full-bleed with no alpha. Each is drawn clipped to the cell's carved
     shape, so the merged-mass silhouette survives the art. */
  /* Two ways to use the owner's tiles, switchable while we decide which the
     world should be. false: the art's own colour, so materials differ hard.
     true: the region's palette wearing the art's relief, so the rock reads as
     one body and the four regions differ instead. */
  let REGION_TINT = true;
  const TILE_ART = {};
  for (const k of ['silt', 'rock', 'hard', 'bedrock', 'magma', 'gas']) {
    const im = new Image();
    im.onload = () => { im._ok = true; };
    im.src = './assets/tile-' + k + '.jpg?v=1';
    TILE_ART[k] = im;
  }
  const TILE_ART_OF = {};
  TILE_ART_OF[TT.SILT] = 'silt'; TILE_ART_OF[TT.ROCK] = 'rock';
  TILE_ART_OF[TT.HARD] = 'hard'; TILE_ART_OF[TT.BED] = 'bedrock';
  TILE_ART_OF[TT.MAGMA] = 'magma'; TILE_ART_OF[TT.GAS] = 'gas';
  for (const k of ['IRON', 'COPPER', 'TUNGSTEN', 'SILVER', 'GOLD', 'PLATINUM', 'NEODYMIUM'])
    TILE_ART_OF[TT[k]] = 'rock';

  /* Relics and salvage intakes are retired (2026-09-12) — no ocean stamps
     either any more. These stay as empty, never-fetched objects so the dormant
     draw paths cannot throw, and the three relic PNGs plus the intake mouth
     are no longer downloaded on every load. */
  const RELIC_ART = {};
  /* Gem art, one file each rather than a family: there are only ever a handful
     in an ocean, so variants would be seen once. */
  const GEM_ART = {};
  for (const k of ['emerald', 'ruby', 'diamond']) {
    const im = new Image();
    im.onload = () => { im._ok = true; };
    im.src = './assets/gem-' + k + '.png?v=1';
    GEM_ART[k] = im;
  }

  const INTAKE_ART = { _ok: false, width: 1, height: 1 };

  /* Owner-locked, 2026-08-30: ore is sized by HEIGHT in metres, because the
     eye compares a chunk to the hull. Do not restate these as a fraction of
     a tile — the tile is not what the player is measuring against. */
  /* Size RISES with depth. The first pass made precious metals smaller, to
     read as dense — and at 548 m, inside the fog with only the lamp to see by,
     gold and platinum came out as a few dim specks at the edge of the light.
     The deeper metals are the prize, so they are the ones that must catch the
     eye in the dark. */
  const ORE_H = { iron: 2.6, copper: 2.7, tungsten: 2.8,
                  silver: 2.9, gold: 3.1, platinum: 3.2, neodymium: 3.3 };
  /* Owner call, 2026-08-31: 20% bigger, and centred in the cell rather than
     resting on its floor. The locked heights above stay as written so the
     ratio between the three ores is untouched and one number carries the
     change. Effective: 3.36 / 3.12 / 4.08 m. */
  const ORE_SCALE = 1.2;
  // what a metal looks like for the frame before its sprite has loaded
  const METAL_TINT = { iron: '#8A4E36', copper: '#D2703A', tungsten: '#565C64',
                       silver: '#C8C6C0', gold: '#E6B024', platinum: '#8EA8CC',
                       neodymium: '#7E5AA4' };

  function pickSprite(key, salt) {
    const arr = IMG[key];
    if (!arr) return null;
    const im = arr[((salt % arr.length) + arr.length) % arr.length];
    return im && im._ok ? im : null;
  }

  /* ---------- THE CLAY ----------
     Tile colour is game art, not chrome, so it carries its own palette —
     but every region gets its own, because a place is not a column.

     Three stops per material, and which one a cell gets is decided by its
     NEIGHBOURS, not by the cell: `lit` is the band along a face the water
     touches, `mid` is clay one step in, `deep` is the mass behind. That is
     the design system's rule — an edge is made of value, never an outline
     — applied to a tiled world, and it is why the clay reads as one carved
     body with tunnels cut through it rather than as a wall of blobs.

     When the owner's tile art lands it replaces this table; the shape code
     below is unchanged. */
  const CLAY = [
    { // The Shelf — sage clay, sunlit-adjacent
      silt: ['#6E9A7E', '#3E5F4E', '#233A31'], rock: ['#5D8494', '#33525E', '#1B3038'],
      hard: ['#5D8494', '#33525E', '#1B3038'], lit: 'rgba(186,232,204,0.5)' },
    { // The Ribs — blue-grey rock and long galleries
      silt: ['#5F8288', '#35505A', '#1D3038'], rock: ['#4E7A93', '#2C4A5C', '#162B36'],
      hard: ['#55708C', '#2F4256', '#19232F'], lit: 'rgba(176,220,232,0.48)' },
    { // Blackreach — violet slate, dense and cold
      silt: ['#6B6F94', '#3B3F5C', '#212436'], rock: ['#5B5F8C', '#333654', '#1B1D2E'],
      hard: ['#7A7FB4', '#43476E', '#262842'], lit: 'rgba(196,196,244,0.46)' },
    { // The Foundry — warm charcoal, heat in the stone
      silt: ['#8A6E5E', '#4E3D34', '#2C221D'], rock: ['#7A5F55', '#443430', '#261C19'],
      hard: ['#9A7458', '#563F30', '#30231B'], lit: 'rgba(248,206,170,0.5)' },
  ];
  const CLAY_SEA = CLAY[0];
  const C_BED = ['#2A3446', '#141F2E', '#0A121D'];
  const C_MAGMA = ['#FFC073', '#FF8A3C', '#C0331B'];

  // ---------- LAYOUT ----------
  const SIDE_PAD = 30;
  const PHONE_PAD = 16;          // the phone's side margin (DESIGN-SYSTEM 2.1)
  const ZOOM_MAX = 1.25;         // how much bigger than the site frame art may be drawn
  const LAMP_ZOOM_MAX = 1.5;     // and how much further the lamp may reach for it
  /* Mobile has no bands. It used to spend 84 px at the top and 96 px at the
     bottom on solid chrome — 180 px of a ~700 px phone, a quarter of the
     screen, not showing the game. Desktop already floated its instruments on
     the water; mobile now does the same, so the world is the whole viewport
     and the chrome sits over it on a scrim. */
  /* NO BANDS ON EITHER LAYOUT (owner, 2026-09-20). Desktop kept a 56 px band
     of Ground across the top for its control row; with the row drawn as round
     icon buttons on a scrim, as the phone draws them, the band is 56 px of the
     ocean given up for nothing. The world is the whole frame now and the
     chrome floats on it. */
  const topBand = () => 0;
  const botBand = () => 0;
  const L = {};                  // everything measured, nothing implicit
  function layout() {
    L.top = topBand(); L.bot = botBand();
    if (MODE === 'desktop') {
      /* The world takes the whole frame; the instruments and the controls
         float on the water (owner round 5 — no side section, no gauge). */
      L.bot = 0;
      L.ocean = { x: 0, y: 0, w: LW, h: LH };
      /* ppm was pinned to the 760 frame so that going full screen WIDENED the
         view rather than scaling the art. That intent is defeated by the fog:
         everything below the seabed is dark except the lamp, and the lamp
         lights a fixed number of METRES. A taller window therefore bought no
         extra sight, only extra fog — measured at 1440x1150, 60% of the frame
         was fogged with one small lit circle in it, which is what "I am losing
         half the screen" is.

         Anchor ppm to the ocean HEIGHT instead. The vertical view stays exactly
         what the 760x600 frame shows, the art scales up with the window, and
         the lamp keeps lighting the same FRACTION of the frame it always did.
         At 760x600 this is arithmetically the old value, so the windowed frame
         is untouched.

         The band went on 2026-09-20 and the ocean grew by its 56 px, so the
         anchor drops the same 56: the art in the 760 frame is the size it has
         always been, and the extra band is extra WATER rather than a 10%
         zoom. */
      /* THE ZOOM STOPS (owner, 2026-09-23). Anchored to the ocean's height
         alone, a taller window magnified the art and never showed more water:
         at 1920x1080 a tile was drawn twice the size it is in the frame, which
         is the "why is it so zoomed in". The scale now stops at 1.25 times the
         site frame's, and every pixel past that is more ocean.

         The lamp grows with the view, or the extra would be fog: it lights the
         same share of the frame it always did, up to 1.5x its own metres. That
         was the reason the anchor moved to the height in the first place. */
      const FRAME_VIEW_H = FRAME_H / (FRAME_W / TUNE.VIEW_W);
      const PPM_FRAME = FRAME_W / TUNE.VIEW_W;
      L.ppm = Math.min(L.ocean.h / FRAME_VIEW_H, PPM_FRAME * ZOOM_MAX);
      L.lampZoom = Math.min(LAMP_ZOOM_MAX, Math.max(1, (L.ocean.h / L.ppm) / FRAME_VIEW_H));
      L.jettison = { cx: LW / 2, cy: LH - 40 };
      // The control row floats where the phone's does, and the instruments
      // hang under it rather than beside it.
      L.rowCy = 30;
      L.instY = 62;
    } else {
      L.ocean = { x: 0, y: 0, w: LW, h: LH };
      L.ppm = LW / TUNE.VIEW_W;
      L.lampZoom = 1;                    // a phone's view is the width, as it was
      /* The control row moved from the bottom edge to the top. At the bottom
         it sat exactly where a thumb rests to drag, and DROP CARGO — which
         throws away the cargo the whole dive was for — was the easiest thing
         on the screen to hit by accident. */
      L.rowCy = 30;
      L.instY = 54;
      L.chromeTop = 54;                  // no drag may START above this
      L.hudBot = 164;                    // where the overlaid chrome ends
      L.jettison = { cx: LW / 2, cy: L.rowCy };
    }
    L.viewWm = L.ocean.w / L.ppm;
    L.viewHm = L.ocean.h / L.ppm;
  }

  // ---------- CAMERA ----------
  const WORLD_W = TUNE.COLS * TILE, WORLD_H = TUNE.ROWS * TILE;
  const cam = { x: 0, y: -20 };
  function camTarget() {
    const vw = L.viewWm, vh = L.viewHm;
    let tx = run.x - vw / 2;
    let ty = run.y - vh * 0.44 + run.vy * 0.22;
    if (vw >= WORLD_W) tx = (WORLD_W - vw) / 2;
    else tx = Math.max(0, Math.min(WORLD_W - vw, tx));
    ty = Math.max(-26, Math.min(WORLD_H - vh, ty));
    return { tx, ty };
  }
  function updateCam(dt) {
    const { tx, ty } = camTarget();
    const a = 1 - Math.exp(-4 * dt);
    cam.x += (tx - cam.x) * a;
    cam.y += (ty - cam.y) * a;
  }
  // The lamp's reach in metres, stretched with the view so a bigger window is
  // more sea to see into rather than more fog.
  const lampM = () => run.lampR() * (L.lampZoom || 1);
  const sx = (wx) => L.ocean.x + (wx - cam.x) * L.ppm;
  const sy = (wy) => L.ocean.y + (wy - cam.y) * L.ppm;

  // ---------- INPUT ----------
  const keys = {};
  const held = { joy: null };
  let joyVec = 0, joyVert = 0;
  /* ONE mobile control: put a thumb anywhere in the ocean and drag. The anchor
     is where the thumb landed, not the sub — a sub-anchored stick slides out
     from under the finger as the sub moves, and it cannot be reached one-handed
     when the sub is at the top of the screen.

     VERT_BIAS is the load-bearing constant. sim.js resolves the dig direction
     with vertical BEFORE horizontal (`down && onFloor` wins over `ax`), so a
     drag that is even slightly downward while running along a tunnel floor
     would dig down instead of moving along. Vertical therefore only engages
     when the drag is meaningfully more vertical than horizontal: at 0.6, a
     drag has to fall more than ~31 degrees below horizontal before it dives.
     Sideways stays analog because thrust is analog; up/down stays binary
     because ballast is a rate, and there is no half-flood. */
  const DRAG_RANGE = 64, DRAG_DEAD_H = 10, DRAG_DEAD_V = 22, VERT_BIAS = 0.6;
  let dragAnchor = null;         // {x,y} where the thumb went down
  let dragNow = null;            // {x,y} where it is, for the on-screen stick
  let wantJettison = false;

  function markStarted() {
    tutor = false;               // the verb has been used; stop showing it
    if (!started) { started = true; T().gameStart(); diveT0 = performance.now(); }
  }

  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowleft', 'arrowright', 'arrowup', 'arrowdown', ' '].includes(k)) e.preventDefault();
    if (sfx) sfx.ensureAudio();
    if (card) {
      if (e.key === 'Escape') { card = null; return; }
      if (card === 'fleet') {
        if (k === 'arrowleft') { fleetView = Math.max(0, fleetView - 1); return; }
        if (k === 'arrowright') { fleetView = Math.min(FLEET.length - 1, fleetView + 1); return; }
      }
      if (e.key === 'Enter' || e.key === ' ') { cardCTA(); e.preventDefault(); }
      return;
    }
    keys[k] = true;
    if (k === 'j') { wantJettison = true; }
    if (['a', 'd', 's', 'w', 'arrowleft', 'arrowright', 'arrowup', 'arrowdown'].includes(k)) markStarted();
  });
  window.addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });

  function ptXY(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: (e.clientX - rect.left) * (LW / rect.width),
             y: (e.clientY - rect.top) * (LH / rect.height) };
  }
  const inRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

  // Hit boxes the renderer fills in each frame.
  const hit = { pills: [], cta: null, reward: null, newOcean: null, rulesBody: null, pricesBody: null };
  let rulesDrag = null;
  let pricesDrag = null;
  /* On a phone the page is pinned under the game (2026-12-05, the owner), so
     the written guide below it opens from the rules card: 'Read the full
     guide', the first row of the body so it is seen without scrolling.
     shared/guide.js draws it and opens it. The body scrolls by dragging, so a
     press on the link still starts the scroll; only a tap (released within 8
     of where it went down, still on the link) opens the guide. */
  let guideBox = null, guidePress = null;
  const guideLink = () => !!(window.ZAM_GUIDE && ZAM_GUIDE.wanted());
  /* GameDistribution wants every ad behind a mouse or touch UP, and on a
     touch screen only the release counts as the player's gesture for a
     video. So there a card's buttons (RECOVER HAUL, DIVE AGAIN, both of
     which can play one) arm on the press and act on the release, inside
     the same button. Everywhere else they act on the press, as before. */
  const onGD = () => !!portal && portal.name === 'gd';
  let armed = null;              // { id: 'reward' | 'cta', pid } awaiting its release

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    if (sfx) sfx.ensureAudio();
    const p = ptXY(e);
    if (card) {
      if (card === 'fleet') {
        if (hit.fleetPrev && inRect(p, hit.fleetPrev)) { fleetView = Math.max(0, fleetView - 1); if (sfx) sfx.play('tick'); return; }
        if (hit.fleetNext && inRect(p, hit.fleetNext)) { fleetView = Math.min(FLEET.length - 1, fleetView + 1); if (sfx) sfx.play('tick'); return; }
        if (hit.fleetClose && inRect(p, hit.fleetClose)) { card = null; return; }
      }
      if (hit.reward && inRect(p, hit.reward)) {
        if (onGD()) { armed = { id: 'reward', pid: e.pointerId }; return; }
        claimReward(); return;
      }
      if (hit.cta && inRect(p, hit.cta)) {
        if (onGD()) { armed = { id: 'cta', pid: e.pointerId }; return; }
        cardCTA(); return;
      }
      if (hit.newOcean && inRect(p, hit.newOcean)) { newOceanTapped(); return; }
      if (card === 'rules' && hit.rulesBody && inRect(p, hit.rulesBody)) {
        rulesDrag = { y: p.y, s: rulesScroll };
        if (guideBox && ZAM_GUIDE.inBox(guideBox, p.x, p.y)) guidePress = { id: e.pointerId, y: p.y };
      }
      if (card === 'prices' && hit.pricesBody && inRect(p, hit.pricesBody)) {
        pricesDrag = { y: p.y, s: pricesScroll };
      }
      return;
    }
    // Chrome pills first.
    for (const pill of hit.pills) {
      if (inRect(p, pill.box)) {
        if (pill.id === 'jettison') { wantJettison = true; }   // instant verb
        else pill.tapped = e.pointerId;                        // act on release
        return;
      }
    }
    if (MODE === 'mobile' && p.y > L.chromeTop) {
      held.joy = e.pointerId;
      dragAnchor = { x: p.x, y: p.y };
      dragNow = { x: p.x, y: p.y };
      joyVec = 0; joyVert = 0;
      markStarted();
      return;
    }
  });
  canvas.addEventListener('pointermove', (e) => {
    const p = ptXY(e);
    if (rulesDrag) { rulesScroll = rulesDrag.s - (p.y - rulesDrag.y); return; }
    if (pricesDrag) { pricesScroll = pricesDrag.s - (p.y - pricesDrag.y); return; }
    if (held.joy === e.pointerId && dragAnchor) {
      dragNow = { x: p.x, y: p.y };
      const dx = p.x - dragAnchor.x, dy = p.y - dragAnchor.y;
      joyVec = Math.abs(dx) < DRAG_DEAD_H ? 0
             : Math.max(-1, Math.min(1, dx / DRAG_RANGE));
      const verticalEnough = Math.abs(dy) > DRAG_DEAD_V &&
                             Math.abs(dy) > Math.abs(dx) * VERT_BIAS;
      joyVert = !verticalEnough ? 0 : dy > 0 ? 1 : -1;
    }
  });
  function endPointer(e) {
    const p = ptXY(e);
    const g = guidePress; guidePress = null;
    if (g && g.id === e.pointerId && e.type === 'pointerup' && card === 'rules' &&
        Math.abs(p.y - g.y) < 8 && ZAM_GUIDE.inBox(guideBox, p.x, p.y)) ZAM_GUIDE.open();
    rulesDrag = null;
    pricesDrag = null;
    if (armed && armed.pid === e.pointerId) {
      const a = armed.id;
      armed = null;
      if (e.type === 'pointerup' && card) {
        if (a === 'reward' && hit.reward && inRect(p, hit.reward)) claimReward();
        else if (a === 'cta' && hit.cta && inRect(p, hit.cta)) cardCTA();
      }
    }
    for (const pill of hit.pills) {
      if (pill.tapped === e.pointerId) {
        pill.tapped = null;
        if (inRect(p, pill.box)) pillAction(pill.id);
      }
    }
    if (held.joy === e.pointerId) {
      held.joy = null; joyVec = 0; joyVert = 0; dragAnchor = null; dragNow = null;
    }
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('wheel', (e) => {
    if (card === 'rules' && hit.rulesBody) { rulesScroll += e.deltaY * 0.6; e.preventDefault(); }
    if (card === 'prices' && hit.pricesBody) { pricesScroll += e.deltaY * 0.6; e.preventDefault(); }
  }, { passive: false });

  function pillAction(id) {
    if (id === 'sound') { if (sfx) { sfx.setOn(!sfx.isOn()); sfx.play('click'); } }
    else if (id === 'rules') { card = 'rules'; rulesScroll = 0; }
    else if (id === 'prices') { card = 'prices'; pricesScroll = 0; }
    else if (id === 'fleet') { fleetView = curSub; card = 'fleet'; }
  }

  /* WHAT IT PAYS. Every mineral, what a kilogram of it fetches, and the depths
     it lies at. Read out of the sim rather than typed here: the prices are
     TUNE.ore / TUNE.gem and the depths come from SIM.BANDS, which the world
     generator builds its scatter from, so the card cannot drift from the game
     the way the guide's hand-typed table once did.

     Value per KILOGRAM is the number, because kilograms are what the player is
     rationing: 300 kg of lift, and the hold comes out of it. */
  /* WHAT THE THING IS CALLED. A 6 kg piece at $40 a kilo is not bullion, and
     calling it "gold" invited the arithmetic (owner, 2026-09-20): what the
     drill cuts out of the wall is ore, and the stones are rough. */
  const mineralName = (key, gem) => key.charAt(0).toUpperCase() + key.slice(1) + (gem ? '' : ' ore');
  // On the price card a stone carries its size; the rate alone does not say
  // what one find is worth. A phone puts it on the second line instead.
  const nameCell = (r, withSize) => mineralName(r.key, r.gem) + (withSize && r.gem ? ', ' + r.size : '');

  function priceRows() {
    const t = TUNE, lastRock = t.ROWS - t.BED_ROWS - 1;
    const depthOf = (row) => Math.round(row * t.TILE + t.TILE / 2);
    const bandText = (b) => {
      const top = t.regionRows[b.from];
      const bot = (b.to + 1 < t.regionRows.length ? t.regionRows[b.to + 1] : lastRock + 1) - 1;
      const names = SIM.REGIONS.slice(b.from, b.to + 1).map(r => r.name).join(', ');
      const depth = depthOf(top) + '-' + depthOf(bot) + ' m';
      return { depth, full: depth + '  ·  ' + names };
    };
    const rows = [];
    const add = (key, o, gem) => {
      const b = SIM.BANDS[key] ? bandText(SIM.BANDS[key]) : { depth: '', full: '' };
      // Ore is priced by the kilo, stones by the carat: the unit each is
      // actually bought in (owner, 2026-09-23).
      rows.push({ key, gem, kg: o.kg, ct: o.ct, val: o.val,
                  rate: gem ? o.val / o.ct : o.val / o.kg,
                  size: gem ? o.ct + ' ct' : o.kg + ' kg',
                  depth: b.depth, where: b.full });
    };
    for (const [key, o] of Object.entries(t.ore)) add(key, o, false);
    for (const [key, g] of Object.entries(t.gem)) add(key, g, true);
    return rows;
  }
  /* One ocean per save, and the current ocean is the default forever. NEW
     OCEAN is a deliberate act: it discards the mine you dug and keeps the
     bank and the fleet, which are yours, not the sea's.

     It asks twice. The homestead is the one thing in this game that cannot
     be re-earned in a dive, and it sits one stray tap from a pill on the
     card every player opens first. */
  let oceanArmed = false;
  function newOceanTapped() {
    if (!oceanArmed) { oceanArmed = true; if (sfx) sfx.play('tick'); return; }
    oceanArmed = false;
    newOcean();
  }
  function newOcean() {
    const money = run.money;
    run = new SIM.Run((Math.random() * 1e9) >>> 0);
    run.money = money;
    applyFleet();
    particles.length = 0; floats.length = 0; jetsam.length = 0; rings.length = 0;
    buildFish();
    card = null; cam.y = -20; cam.x = run.x - L.viewWm / 2;
    saveMeta();
    if (sfx) sfx.play('start');
  }
  /* An ocean that arrived after boot: CrazyGames' account copy, read once
     the SDK is ready (THE ACCOUNT COPY, at the bottom). The same swap as
     newOcean, loading a save instead of rolling a new seed. */
  function adoptSave(s) {
    run = new SIM.Run(s.seed >>> 0);
    run.loadWorldState(s);
    takeFleet(s);
    applyFleet();
    particles.length = 0; floats.length = 0; jetsam.length = 0; rings.length = 0;
    buildFish();
    cam.y = -20; cam.x = run.x - (L.viewWm || 100) / 2;
  }

  /* ---------- ADS ----------
     Two moments, both on the cards between dives and never in the water.
     On zamborin.com neither exists: canReward() is false, and with no portal
     an interstitial is never asked for.

     RECOVER HAUL. A failed dive can hand its lost haul back for one video.
     CrazyGames forbids offering a rewarded video every time a player loses,
     and wants the button hidden when it is not on offer, so it is rationed:
     at most once every four minutes, and only when there was a haul to lose.
     It pays out only when the video finishes.

     BETWEEN DIVES. A video after DIVE AGAIN: never after the first dive of a
     session, never within three minutes of the last ad of either kind.
     CrazyGames enforces its own three-minute cap on top and answers
     `adCooldown` when it disagrees, which portal.js swallows. */
  /* BASIC LAUNCH. CrazyGames switches ads off for the whole of a Basic Launch
     and answers every request with `adsDisabledBasicLaunch`. Nothing can be
     asked beforehand, so the first refusal is how the game finds out: after it
     no haul is offered again this session, because the offer could only fail
     again and their rules forbid paying out on a video that did not play.
     Comb does the same with Skip. */
  let videosOff = false;

  const REWARD_GAP_MS = 240000, BREAK_GAP_MS = 180000;
  let lastAdAt = -Infinity, lastOfferAt = -Infinity;
  let divesEnded = 0;
  let adBusy = false;            // an ad is on screen: the card ignores taps
  let offer = null;              // { val, state: 'open' | 'won' | 'none' }

  function offerFor(ev) {
    const now = Date.now();
    if (videosOff || !portal || !portal.canReward() || !(ev.lostVal > 0) ||
        now - lastOfferAt < REWARD_GAP_MS) return null;
    lastOfferAt = now;
    return { val: ev.lostVal, state: 'open' };
  }
  function claimReward() {
    if (adBusy || !offer || offer.state !== 'open') return;
    const o = offer;
    adBusy = true;
    lastAdAt = Date.now();
    portal.rewarded(() => {
      adBusy = false;
      run.money += o.val;
      o.state = 'won';
      saveMeta();
      if (sfx) sfx.play('success');
    }, (reason) => {
      adBusy = false;
      o.state = 'none';          // no finished video, no haul
      if (reason === 'adsDisabledBasicLaunch') videosOff = true;
    });
  }
  function breakAd(then) {
    const now = Date.now();
    if (!portal || !portal.name || divesEnded < 2 || now - lastAdAt < BREAK_GAP_MS) { then(); return; }
    adBusy = true;
    lastAdAt = now;
    portal.interstitial(() => { adBusy = false; then(); });
  }

  function cardCTA() {
    oceanArmed = false;
    if (adBusy) return;
    if (card === 'rules' || card === 'prices') { card = null; }
    else if (card === 'banked' || card === 'blackout' || card === 'breach' || card === 'stranded') {
      breakAd(() => {
        if (run.mode !== 'dive') run.revive();
        diveT0 = performance.now();
        card = null; offer = null;
      });
    } else if (card === 'fleet') {
      const i = fleetView, f = FLEET[i];
      if (owned.includes(i)) {
        curSub = i; applyFleet(); saveMeta(); card = null;
      } else if (run.money >= f.price) {
        run.money -= f.price;
        owned.push(i); curSub = i; applyFleet(); saveMeta(); card = null;
        T().track('purchase', { boat: f.name.toLowerCase(), price: f.price, drill: f.st.DRILL });
        if (sfx) sfx.play('unlock');
      } else {
        if (sfx) sfx.tone(170, 0.12, 0.03, 'sine');   // not yet affordable
        return;
      }
    }
    if (sfx) sfx.play('click');
  }

  // ---------- PARTICLES (visual only, deterministic per session) ----------
  const vr = SIM.mulberry32(777);
  const particles = [];   // bubbles: {x,y,vy,r,life}
  const floats = [];      // {text,x,y,life,color}
  const jetsam = [];      // {x,y,type,vy,life}
  const rings = [];       // {x,y,r,life}
  const silt = [];        // {x,y,r,life} — the cloud a broken tile leaves
  let shake = 0;

  /* ---------- FISH ----------
     The open sea is where life is. Below the seabed the deep is empty on
     purpose, so that when the reef arrives at M5 and life follows the water
     you let into your own tunnels, it means something.

     Render-only, so the visual RNG is the right one to use here: the brief
     bars Math.random() from game logic, not from decoration. */
  const fish = [];
  function buildFish() {
    fish.length = 0;
    const seabed = TUNE.SEA_ROWS * TILE;
    const add = (x, y, len, spd, dir) => fish.push({
      x, y, len, spd, dir,
      sprite: Math.floor(vr() * 5),
      phase: vr() * 6.283,
      bob: 0.4 + vr() * 1.0,
      shy: 0,
    });
    /* Schools, not a uniform scatter. Twenty fish spread evenly over a 320 m
       ocean means you almost never meet one, and the ones you do meet read
       as debris. A shoal that arrives together reads as life. */
    for (let s = 0; s < 7; s++) {
      const cx = 14 + vr() * (WORLD_W - 28);
      const cy = 13 + vr() * (seabed - 24);
      const dir = vr() < 0.5 ? -1 : 1;
      const spd = 2.4 + vr() * 2.6;
      const n = 3 + Math.floor(vr() * 4);
      for (let i = 0; i < n; i++) {
        add(cx + (vr() - 0.5) * 22, cy + (vr() - 0.5) * 13,
            2.0 + vr() * 1.3, spd * (0.9 + vr() * 0.25), dir);
      }
    }
    // And the loners: bigger, slower, worth looking at on the way down.
    for (let i = 0; i < 9; i++) {
      add(vr() * WORLD_W, 11 + vr() * (seabed - 20),
          3.2 + vr() * 1.6, 1.7 + vr() * 1.8, vr() < 0.5 ? -1 : 1);
    }
  }
  function stepFish(dt) {
    const seabed = TUNE.SEA_ROWS * TILE;
    for (const f of fish) {
      f.phase += dt * (1.1 + f.spd * 0.14);
      /* They scatter from the sub. It is a loud machine and they are the
         first thing in this world that reacts to you at all. */
      const dx = f.x - run.x, dy = f.y - run.y;
      const d = Math.hypot(dx, dy);
      if (d < 17 && run.y < seabed + 10) {
        f.dir = dx >= 0 ? 1 : -1;
        f.shy = Math.min(1, f.shy + dt * 3);
      } else {
        f.shy = Math.max(0, f.shy - dt * 0.7);
      }
      f.x += f.dir * f.spd * (1 + f.shy * 1.6) * dt;
      f.y += Math.sin(f.phase) * f.bob * dt;
      // Turn at the walls, and at any rock they would swim into.
      const nose = f.x + f.dir * f.len * 0.6;
      if (nose < 2 || nose > WORLD_W - 2 || run.world.solidAt(nose, f.y)) f.dir *= -1;
      f.y = Math.max(6, Math.min(seabed - 3, f.y));
      if (run.world.solidAt(f.x, f.y)) f.y = Math.max(6, f.y - 6 * dt);
    }
  }

  /* ---------- FLORA ----------
     Life on the seabed and the lip of the Shelf, where the light still
     reaches. It grows on the top face of any solid cell that has water above
     it, placed from that cell's own hash so a given rock always wears the
     same plant. Nothing to store and nothing to step.

     This is not the M5 reef. That one follows the water into the tunnels you
     dug and ages with your history. This is the ocean simply being alive in
     the part of it you can see, which the player meets on every single dive.

     Drawn BEHIND the rock, on the owner's call. Sitting on top, every stem
     met the ground on the same ruled horizontal line and read as placed
     rather than grown, which the irregular carved top edge made worse. With
     the base hidden behind the tile the eye never sees where the plant meets
     the floor and fills in a root, and the buried depth varies per plant so
     the line itself disappears. */
  const FLORA_TO = TUNE.SEA_ROWS + 6;      // last row that still gets planted
  const FLORA_H = [2.2, 4.2];              // metres, before scale
  const FLORA_SCALE = 1.2;                 // owner call, 2026-08-31: 20% bigger
  function drawFlora(t) {
    const W = run.world, ppm = L.ppm, s = TILE * ppm;
    const r0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    if (r0 > FLORA_TO) return;
    const r1 = Math.min(FLORA_TO, Math.ceil((cam.y + L.viewHm) / TILE) + 1);
    const c0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const c1 = Math.min(TUNE.COLS - 1, Math.ceil((cam.x + L.viewWm) / TILE) + 1);
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        if (!SIM.isSolidType(W.at(cc, rr))) continue;
        if (SIM.isSolidType(W.at(cc, rr - 1))) continue;      // needs open water above
        const h = hsh(cc * 5 + 3, rr * 11 + 7);
        if (h > 0.46) continue;                                // roughly half the ledges
        const im = pickSprite('reef', (cc * 3 + rr * 7));
        const h2 = hsh(cc + 41, rr + 17);
        const ht = (FLORA_H[0] + h2 * (FLORA_H[1] - FLORA_H[0])) * FLORA_SCALE * ppm;
        const wd = im ? ht * (im.width / im.height) : ht * 0.6;
        // rooted on the tile's top face, leaning a little with the water
        const bx = sx(cc * TILE + TILE * (0.2 + h * 1.2));
        /* Sunk into the tile by a share of its own height, varied per plant,
           so no two meet the rock at the same depth and the ruled line goes.

           16 to 42 percent hid too much: on the shorter plants only the tops
           cleared the rock. 6 to 26 raises them about 13 points on average,
           which is enough to read the whole plant while the base stays out of
           sight, which is the entire point of drawing them behind. */
        const bury = ht * (0.06 + hsh(cc + 9, rr + 23) * 0.20);
        const by = sy(rr * TILE) + bury;
        const sway = Math.sin(t * 0.6 + h2 * 6.28) * 0.035;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(sway);
        ctx.globalAlpha = 0.92;
        if (im) ctx.drawImage(im, -wd / 2, -ht, wd, ht);
        else {
          ctx.fillStyle = '#3E7F72';
          ctx.beginPath(); ctx.ellipse(0, -ht * 0.5, wd * 0.3, ht * 0.5, 0, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        ctx.restore();
      }
    }
  }

  function drawFish(t) {
    const ppm = L.ppm;
    // Nothing to draw once the whole view is below the seabed.
    if (cam.y > TUNE.SEA_ROWS * TILE + 4) return;
    for (const f of fish) {
      const px = sx(f.x), py = sy(f.y);
      if (px < -80 || px > LW + 80 || py < L.ocean.y - 60 || py > L.ocean.y + L.ocean.h + 60) continue;
      const im = pickSprite('fish', f.sprite);
      const w = f.len * ppm;
      const h = im ? w * (im.height / im.width) : w * 0.45;
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(f.dir, 1);
      ctx.rotate(Math.sin(f.phase) * 0.09);
      // Depth haze: the further down, the more the water takes them.
      ctx.globalAlpha = Math.max(0.25, 1 - f.y / 150);
      if (im) ctx.drawImage(im, -w / 2, -h / 2, w, h);
      else {
        ctx.fillStyle = '#7FB4C4';
        ctx.beginPath(); ctx.ellipse(0, 0, w * 0.4, h * 0.34, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.restore();
    }
  }

  function floatText(text, wx, wy, color) {
    floats.push({ text, x: wx, y: wy, life: 1.6, color: color || INK92 });
    if (floats.length > 14) floats.shift();
  }
  function spawnBubbles(n, wx, wy, spread, vyMin, vyMax) {
    for (let i = 0; i < n && particles.length < 150; i++) {
      particles.push({ x: wx + (vr() - 0.5) * spread, y: wy + (vr() - 0.5) * 2,
                       vy: -(vyMin + vr() * (vyMax - vyMin)), r: 0.5 + vr() * 1.1,
                       life: 1.1 + vr() * 1.3 });
    }
  }
  function spawnSilt(wx, wy) {
    for (let i = 0; i < 7 && silt.length < 90; i++) {
      silt.push({ x: wx + (vr() - 0.5) * TILE * 0.8, y: wy + (vr() - 0.5) * TILE * 0.8,
                  r: 1 + vr() * 2.4, life: 0.5 + vr() * 0.6, max: 1.1 });
    }
  }
  function stepParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.y += p.vy * dt; p.x += Math.sin(p.y * 0.4) * 2 * dt; p.life -= dt;
      // A bubble that reaches rock stops there rather than passing through it.
      if (p.life <= 0 || p.y < -4 || run.world.solidAt(p.x, p.y)) particles.splice(i, 1);
    }
    for (let i = floats.length - 1; i >= 0; i--) {
      floats[i].y -= 5 * dt; floats[i].life -= dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }
    for (let i = jetsam.length - 1; i >= 0; i--) {
      const j = jetsam[i];
      j.y += j.vy * dt; j.life -= dt;
      if (run.world.solidAt(j.x, j.y + 2)) j.vy = 0;
      if (j.life <= 0) jetsam.splice(i, 1);
    }
    for (let i = rings.length - 1; i >= 0; i--) {
      rings[i].r += 14 * dt; rings[i].life -= dt;
      if (rings[i].life <= 0) rings.splice(i, 1);
    }
    for (let i = silt.length - 1; i >= 0; i--) {
      const s = silt[i];
      s.y -= 3 * dt; s.r += 3 * dt; s.life -= dt;
      if (s.life <= 0) silt.splice(i, 1);
    }
    if (shake > 0) shake = Math.max(0, shake - dt);
    stepFish(dt);
  }

  // ---------- SIM DRIVE ----------
  let lastNow = performance.now();
  let holdFullWas = false, tooHardWas = false;
  let lastBlub = 0, lastGrind = 0;
  let airLowWas = '';

  function inputNow() {
    const axKeys = (keys['a'] || keys['arrowleft'] ? -1 : 0) + (keys['d'] || keys['arrowright'] ? 1 : 0);
    return {
      ax: Math.max(-1, Math.min(1, axKeys + joyVec)),
      down: !!(keys['s'] || keys['arrowdown'] || joyVert > 0),
      up:   !!(keys['w'] || keys['arrowup'] || joyVert < 0),
      jettison: wantJettison,
    };
  }

  /* CrazyGames wants to hear every time play starts and stops: each dive,
     each card, each ad. Reading it off the frame, rather than off the dozen
     places a card opens or closes, means no path can be missed. It is also
     where the mute is re-applied, because the audio bus only exists after
     the player's first tap. */
  let portalLive = false;
  /* Not live until the splash has lifted. CrazyGames times the load up to the
     first gameplayStart, so it has to follow loadingStop, which the splash's
     end sends; on its first frame Fathom used to report play under a splash
     nobody could play through. */
  let splashGone = !document.getElementById('splash');
  window.addEventListener('splash-done', () => { splashGone = true; }, { once: true });
  function syncPortal() {
    applyMute();
    const live = splashGone && !card && !adPaused;
    if (live === portalLive) return;
    portalLive = live;
    if (portal) { if (live) portal.gameplayStart(); else portal.gameplayStop(); }
  }

  function tick(now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    syncPortal();
    if (!card && !adPaused) {
      const inp = inputNow();
      wantJettison = false;
      const events = run.step(inp, dt);
      for (const ev of events) handleEvent(ev);
      audioFeedback(now);
      updateCam(dt);
      stepParticles(dt);
    }
    render(now);
    requestAnimationFrame(tick);
  }

  function audioFeedback(now) {
    /* Moving is the most-held thing in the game; its sound must be a calm
       low bubbling, never a crackle. One soft blub every quarter second,
       whichever way the sub is driving: blowing up, flooding down or
       thrusting sideways (owner, 2026-10-01: "the bubble sound is the right
       sound when going in any direction"). Only the climb used to have it,
       so a dive was silent. A first try gave the dive a wash of noise and
       the thrust a whirr, and short noise bursts read as the hull BANGING
       into something in open water, so every direction shares the blub. Not
       while the drill or a push is working: those have their own voices. */
    const cutting = run._digging || (run.pushTarget && !run.pushTarget.blocked);
    const driving = run._blowing || ((run._flooding || run._thrusting) && !cutting);
    if (driving && sfx && now - lastBlub > 240) {
      lastBlub = now;
      sfx.tone(230 + vr() * 90, 0.09, 0.022, 'sine');
    }
    if (run._blowing) spawnBubbles(2, run.x, run.y - 3, 6, 8, 16);
    if (run._flooding && vr() < 0.35 && rings.length < 12) {
      rings.push({ x: run.x + (vr() - 0.5) * 4, y: run.y + 2.4, r: 1.2, life: 0.6 });
    }
    if (run._thrusting) spawnBubbles(1, run.x - run.facing * 6, run.y + 1, 2, 2, 5);
    /* THE DRILL.
       ---------------------------------------------------------------
       This was one square-wave blip every 90 ms. A square is all odd
       harmonics falling off slowly, so at 96-192 Hz repeated eleven times
       a second it read as a buzzer rather than a tool — and lowering its
       gain would only have made a quieter buzzer. The band is the fix.

       A drill is two things at once: a MOTOR that whirrs, and a BIT that
       abrades. So each grain is a triangle (odd harmonics, but rolling off
       as 1/n^2 instead of 1/n — much softer) under a band of filtered
       noise, which is the part the ear hears as cutting rather than
       beeping.

       Material sets the pitch and the grit. THE BOAT'S DRILL RATING SETS
       HOW EASY IT SOUNDS: a better drill revs higher, bites more often
       (so the grain blurs toward a continuous whirr rather than a chug),
       grinds less, and works quieter. Rating 5 through silt is almost a
       hum; rating 1 through hard rock is a labouring chew. */
    const DR = Math.max(1, Math.min(5, run.drill || 1));
    const ease = (DR - 1) / 4;                     // 0 at rating 1, 1 at rating 5
    const grainMs = 106 - 44 * ease;               // 106 ms -> 62 ms: chug -> whirr
    if (run._digging && sfx && now - lastGrind > grainMs) {
      lastGrind = now;
      const t = run.digTarget ? run.world.at(run.digTarget.c, run.digTarget.r) : TT.ROCK;
      const soft = t === TT.SILT, hard = t === TT.HARD;
      const motor = (soft ? 84 : hard ? 138 : 112) * (1 + 0.45 * ease);
      const band  = (soft ? 700 : hard ? 1600 : 1100) * (1 + 0.55 * ease);
      const q     = soft ? 0.8 : hard ? 1.6 : 1.1;
      // the motor: soft, short, slightly wandering so it never sounds looped
      sfx.tone(motor + vr() * 12, 0.07, 0.019 - 0.005 * ease, 'triangle');
      // the bit in the stone: this is the half that reads as drilling
      sfx.noise(0.05 + 0.02 * (1 - ease), band + vr() * 180, q, 0.030 - 0.016 * ease);
    }
    /* Shoving 900 kg is a lower, slower noise than cutting rock. */
    if (run.pushTarget && !run.pushTarget.blocked && sfx && now - lastGrind > 130) {
      lastGrind = now;
      sfx.tone(58 + vr() * 16, 0.11, 0.03, 'sine');
    }
    if (run.holdFull && !holdFullWas && sfx) sfx.tone(170, 0.12, 0.03, 'sine');
    holdFullWas = run.holdFull;
    if (run.tooHard && !tooHardWas) {
      if (sfx) sfx.tone(140, 0.16, 0.03, 'sine');
      floatText('NEEDS A BIGGER DRILL', run.x, run.y - 9, C_ACCENT_TEXT);
    }
    tooHardWas = run.tooHard;
    /* The Motherload lesson: warn loudly, long before the clock kills. The
       double beep fires on the EDGE, once per crossing, for whichever meter
       crossed — not once per frame, and not once for the whole set. */
    const nowWarn = activeWarnings().join('|');
    if (nowWarn && nowWarn !== airLowWas && sfx) {
      sfx.tone(660, 0.14, 0.035, 'sine');
      setTimeout(() => { if (sfx) sfx.tone(660, 0.14, 0.035, 'sine'); }, 220);
    }
    airLowWas = nowWarn;
  }

  function handleEvent(ev) {
    if (ev.t === 'ore') {
      const gem = TUNE.gem[ev.type];
      if (gem) {
        /* A stone is rare enough to be an event. It gets its name, its own
           bright chime, and a scatter of bubbles rather than a silt cloud. */
        if (sfx) {
          sfx.tone(880, 0.16, 0.05, 'triangle');
          setTimeout(() => { if (sfx) sfx.tone(1320, 0.22, 0.045, 'triangle'); }, 90);
        }
        floatText(ev.type.toUpperCase() + '  ·  $' + ev.val, ev.x, ev.y - 5, C_SUN);
        spawnBubbles(10, ev.x, ev.y, TILE * 0.5, 6, 16);
        T().track('gem_found', { type: ev.type, val: ev.val, depth: Math.round(run.y) });
      } else {
        const vpk = ev.val / ev.kg;
        if (sfx) sfx.tone(480 + 58 * vpk, 0.1, 0.06, 'triangle');
        floatText('+' + ev.kg + ' kg · $' + ev.val, ev.x, ev.y - 4, INK92);
        spawnSilt(ev.x, ev.y);
      }
    } else if (ev.t === 'dug') {
      spawnSilt(ev.x, ev.y);
    } else if (ev.t === 'hold-full') {
      floatText('HOLD FULL', ev.x, ev.y - 4, C_ACCENT_TEXT);
    } else if (ev.t === 'gas') {
      shake = 0.55;
      spawnBubbles(26, ev.x, ev.y, TILE, 14, 34);
      floatText('GAS POCKET', ev.x, ev.y - 6, C_SUN);
      if (sfx) sfx.noise(0.4, 300, 0.8, 0.12);
      T().track('gas_burst', { depth: Math.round(run.y) });
    } else if (ev.t === 'relic-push') {
      if (sfx) sfx.noise(0.18, 90, 0.5, 0.045);
      spawnSilt(ev.x, ev.y + TILE * 0.35);
    } else if (ev.t === 'relic-land') {
      /* One deep thud. It is noise 4 in the sim, the loudest thing short of a
         gas burst, and at M5 it is what the deep hears. */
      shake = Math.max(shake, 0.34);
      if (sfx) { sfx.tone(74, 0.42, 0.06, 'sine'); sfx.noise(0.2, 130, 0.6, 0.05); }
      spawnSilt(ev.x, ev.y + TILE * 0.4);
    } else if (ev.t === 'relic-captured') {
      if (sfx) {
        sfx.play('success');
        setTimeout(() => { if (sfx) sfx.tone(520, 0.3, 0.05, 'triangle'); }, 140);
      }
      floatText(ev.type.toUpperCase() + ' SECURED  ·  $' + ev.val, ev.x, ev.y - 9, C_SUN);
      T().track('relic_recovered', { type: ev.type, val: ev.val, region: Math.max(0, run.regionAt(ev.y)) });
    } else if (ev.t === 'region') {
      floatText(ev.name.toUpperCase(), run.x, run.y - 11, C_BRAND);
      if (sfx) sfx.play('ping');
      T().track('region_first', { region: ev.k, name: ev.name.toLowerCase().replace(/[^a-z]/g, '') });
    } else if (ev.t === 'hull') {
      shake = Math.max(shake, 0.3);
      if (sfx) sfx.noise(0.22, 180, 0.7, 0.07);
      floatText(ev.cause === 'magma' ? 'HEAT' : 'HULL', run.x, run.y - 8, C_ACCENT_TEXT);
    } else if (ev.t === 'banked') {
      /* The whole event, not three fields off it. The old copy dropped `relic`,
         so the card's "salvage claimed" branch tested a value that was always
         undefined and had never once drawn; it now also needs `items`. */
      cardData = ev;
      card = 'banked';
      divesEnded++; offer = null;
      saveMeta();
      T().track('bank', { val: ev.val, kg: ev.kg, depth: ev.depth });
      T().track('dig_tiles', { n: run.digTiles });
      T().track('upgrade_state', { boat: FLEET[curSub].name.toLowerCase(), owned: owned.length,
                                   drill: FLEET[curSub].st.DRILL, money: Math.round(run.money) });
      endRun('banked');
      if (sfx) sfx.play('success');
    } else if (ev.t === 'blackout' || ev.t === 'breach' || ev.t === 'stranded') {
      /* One ending, handled once. The sim runs two fixed sub-steps per 60 Hz
         frame and an empty tank ends the dive on both, so the same blackout
         can arrive twice in one frame. Before this guard it saved twice,
         played its hum twice and logged run_end twice; now it would also
         count the dive twice and ration away its own video offer. */
      if (card === ev.t) return;
      cardData = ev;
      card = ev.t;
      divesEnded++; offer = offerFor(ev);
      saveMeta();                      // the world you dug is kept; the haul is not
      endRun(ev.t);
      // A soft descending hum. The run ends gently; so does its sound.
      if (sfx) {
        sfx.tone(220, 0.5, 0.04, 'sine');
        setTimeout(() => { if (sfx) sfx.tone(150, 0.8, 0.035, 'sine'); }, 380);
      }
    } else if (ev.t === 'jettison') {
      jetsam.push({ x: ev.x, y: ev.y + 4, type: ev.type, vy: 12, life: 6 });
      if (sfx) sfx.play('drop');
      floatText('-' + ev.kg + ' kg', ev.x, ev.y - 8, C_ACCENT_TEXT);
      T().track('drop_cargo', { kg: ev.kg, depth: Math.round(run.y) });
    }
  }

  let tooHeavySeen = false;
  function endRun(cause) {
    T().track('run_end', { depth: Math.round(run.bestDepth), money: Math.round(run.money),
                           cause, seconds: Math.round((performance.now() - diveT0) / 1000),
                           region: Math.max(0, run.regionAt(run.bestDepth)) });
    diveT0 = performance.now();
    tooHeavySeen = false;
  }

  /* ============================================================
     RENDER: THE WORLD
     ============================================================ */
  const WATER_STOPS = [[0, 26, 94, 134], [120, 15, 61, 95], [300, 8, 42, 68],
                       [560, 2, 10, 18], [9999, 2, 10, 18]];
  function waterColorAt(d) {
    for (let i = 1; i < WATER_STOPS.length; i++) {
      if (d <= WATER_STOPS[i][0]) {
        const A = WATER_STOPS[i - 1], B = WATER_STOPS[i];
        const t = Math.max(0, (d - A[0]) / (B[0] - A[0]));
        return 'rgb(' + [1, 2, 3].map(j => Math.round(A[j] + (B[j] - A[j]) * t)).join(',') + ')';
      }
    }
    return '#02080F';
  }
  // Deterministic per-cell hash: the clay's grain, stable as the camera moves.
  const hsh = (a, b) => {
    let h = Math.imul(a, 374761393) + Math.imul(b, 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  };
  const clayOf = (reg) => (reg < 0 ? CLAY_SEA : CLAY[Math.min(3, reg)]);
  /* A rounded rect with a radius per corner. ZAM_UI's takes one radius,
     which is right for chrome and wrong for clay: a tile must round only
     where it meets water and square up where it meets its own kind. */
  function clayPath(x, y, w, h, tl, tr, br, bl) {
    ctx.moveTo(x + tl, y);
    ctx.lineTo(x + w - tr, y);
    if (tr) ctx.arcTo(x + w, y, x + w, y + tr, tr);
    ctx.lineTo(x + w, y + h - br);
    if (br) ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
    ctx.lineTo(x + bl, y + h);
    if (bl) ctx.arcTo(x, y + h, x, y + h - bl, bl);
    ctx.lineTo(x, y + tl);
    if (tl) ctx.arcTo(x, y, x + tl, y, tl);
    ctx.closePath();
  }

  let fogCan = null, fogCtx = null;

  /* ---------- THE WATER'S BODY ----------
     One vertical gradient reads as a printed graphic, not as water. Two
     layers give it depth, and both are anchored to WORLD coordinates rather
     than the screen, so they parallax with the camera instead of sliding
     across it like a decal on the glass.

     Mottling is the slow volume of the water; the motes are what is
     actually suspended in it. There is no third layer of drawn light:
     sun shafts and drifting caustic streaks were both here and both went,
     because a beam or a streak is a SHAPE, and a shape in the water reads
     as a graphic laid over it however softly it is drawn. What is left is
     only depth and matter, which is what the water is. */
  /* Everything the water is made of is clipped to the water. Above y = 0 is
     sky, and mottling drifting through it read as dirty weather. */
  function inWater(draw) {
    const o = L.ocean;
    const top = Math.max(o.y, sy(0));
    if (top >= o.y + o.h) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(o.x, top, o.w, o.y + o.h - top);
    ctx.clip();
    draw();
    ctx.restore();
  }

  const MOTT_CELL = 30;                 // metres per mottling blob
  function drawMottle(t) {
    const ppm = L.ppm;
    // Below the seabed this is tunnels, not open water, and the fog covers it.
    const floor = TUNE.SEA_ROWS * TILE;
    if (cam.y > floor) return;
    const c0 = Math.floor(cam.x / MOTT_CELL) - 1, c1 = Math.ceil((cam.x + L.viewWm) / MOTT_CELL) + 1;
    const r0 = Math.floor(cam.y / MOTT_CELL) - 1, r1 = Math.ceil((cam.y + L.viewHm) / MOTT_CELL) + 1;
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        const h1 = hsh(cc * 17 + 5, rr * 23 + 9), h2 = hsh(cc * 31, rr * 11 + 3);
        const wx = (cc + h1) * MOTT_CELL + Math.sin(t * 0.06 + h2 * 6.28) * 7;
        const wy = (rr + h2) * MOTT_CELL + Math.cos(t * 0.05 + h1 * 6.28) * 5;
        const rad = (14 + h1 * 17) * ppm;
        const px = sx(wx), py = sy(wy);
        if (px < -rad || px > LW + rad || py < -rad || py > LH + rad) continue;
        const light = h2 > 0.5;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        /* Deep enough to see. Two passes of near-invisible blobs left the
           column looking printed; the light ones are the sun still reaching
           down and the dark ones are the water's own body. */
        g.addColorStop(0, light ? 'rgba(158,214,236,0.14)' : 'rgba(0,9,20,0.17)');
        g.addColorStop(0.55, light ? 'rgba(158,214,236,0.05)' : 'rgba(0,9,20,0.06)');
        g.addColorStop(1, light ? 'rgba(158,214,236,0)' : 'rgba(0,9,20,0)');
        ctx.fillStyle = g;
        ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }
    }
  }

  /* Marine snow: what is actually floating in the water. Two parallax
     depths, on a world lattice so the count per frame is bounded by the
     view, not by the size of the ocean. Each mote fades in and out inside
     its own cell so the wrap never pops. */
  const MOTE_CELL = 6.5;
  function drawMotes(t) {
    const ppm = L.ppm;
    /* Under the seabed the fog is 0.9 opaque, so a mote outside the lamp is
       work spent on a pixel nobody sees. Clamp the lattice to the lamp down
       there and leave it full width in the open sea. */
    const floor = TUNE.SEA_ROWS * TILE, lr = lampM() * 1.05;
    const deep = cam.y > floor - L.viewHm * 0.5;
    const xLo = deep ? Math.max(cam.x, run.x - lr) : cam.x;
    const xHi = deep ? Math.min(cam.x + L.viewWm, run.x + lr) : cam.x + L.viewWm;
    const yLo = deep ? Math.max(cam.y, Math.min(floor, run.y - lr)) : cam.y;
    const yHi = deep ? Math.min(cam.y + L.viewHm, run.y + lr) : cam.y + L.viewHm;
    if (xHi < xLo || yHi < yLo) return;
    const c0 = Math.floor(xLo / MOTE_CELL) - 1, c1 = Math.ceil(xHi / MOTE_CELL) + 1;
    const r0 = Math.floor(yLo / MOTE_CELL) - 1, r1 = Math.ceil(yHi / MOTE_CELL) + 1;
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        for (let k = 0; k < 2; k++) {
          const h1 = hsh(cc * 7 + k * 101, rr * 13 + k * 57);
          const h2 = hsh(cc * 3 + k * 211, rr * 5 + k * 19);
          const near = h1 > 0.66;
          const cy = (h2 + t * (near ? 0.028 : 0.012)) % 1;      // drifts, wraps
          const wx = (cc + h1) * MOTE_CELL + Math.sin(t * 0.4 + h2 * 6.28) * 1.3;
          const wy = (rr + cy) * MOTE_CELL;
          const px = sx(wx), py = sy(wy);
          if (px < -6 || px > LW + 6 || py < -6 || py > LH + 6) continue;
          // Fade at the cell's edges so the wrap is invisible.
          const edge = Math.min(1, Math.min(cy, 1 - cy) * 7);
          const a = (near ? 0.34 : 0.16) * edge;
          ctx.fillStyle = 'rgba(214,238,248,' + a.toFixed(3) + ')';
          ctx.beginPath();
          ctx.arc(px, py, (near ? 0.17 : 0.1) * ppm, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }

  function drawWorld(now) {
    const t = now / 1000;
    const o = L.ocean, ppm = L.ppm, W = run.world;

    // Water, coloured by the depth actually on screen.
    const g = ctx.createLinearGradient(0, o.y, 0, o.y + o.h);
    g.addColorStop(0, waterColorAt(Math.max(0, cam.y)));
    g.addColorStop(1, waterColorAt(cam.y + L.viewHm));
    ctx.fillStyle = g;
    ctx.fillRect(o.x, o.y, o.w, o.h);

    ctx.save();
    ctx.beginPath(); ctx.rect(o.x, o.y, o.w, o.h); ctx.clip();
    const shx = shake > 0 ? (vr() - 0.5) * 7 * shake : 0;
    const shy = shake > 0 ? (vr() - 0.5) * 7 * shake : 0;
    ctx.translate(shx, shy);

    // Sky and the waterline, when the surface is on screen.
    if (cam.y < 0) {
      const sg = ctx.createLinearGradient(0, o.y, 0, sy(0));
      sg.addColorStop(0, '#BFE3EC'); sg.addColorStop(1, '#7FB9CD');
      ctx.fillStyle = sg; ctx.fillRect(o.x, o.y, o.w, sy(0) - o.y);
      ctx.strokeStyle = TINT(0.55); ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let px = 0; px <= o.w; px += 8) {
        const yy = sy(0) + Math.sin(px * 0.06 + t * 1.8) * 2.2;
        px === 0 ? ctx.moveTo(o.x + px, yy) : ctx.lineTo(o.x + px, yy);
      }
      ctx.stroke();
    }
    inWater(() => drawMottle(t));
    drawFish(t);
    drawFlora(t);
    drawTiles(t);
    drawIntakes(t);
    drawRelics(t);
    drawPush(t);
    inWater(() => drawMotes(t));
    drawSub(t);
    drawBubbles();
    drawJetsam();
    drawRings();
    drawFog(t);
    drawFloats();
    ctx.restore();
  }

  /* The clay. Rounded and irregular, so the world reads as material and
     never as graph paper; edges made of value, never an outline. */
  function drawTiles(t) {
    const W = run.world, s = TILE * L.ppm;
    const c0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const c1 = Math.min(TUNE.COLS - 1, Math.ceil((cam.x + L.viewWm) / TILE) + 1);
    const r0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const r1 = Math.min(TUNE.ROWS - 1, Math.ceil((cam.y + L.viewHm) / TILE) + 1);

    // Pass 1: magma glow, under the clay, so heat bleeds through the rock.
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        if (W.at(cc, rr) !== TT.MAGMA) continue;
        const px = sx(cc * TILE), py = sy(rr * TILE);
        const gl = ctx.createRadialGradient(px + s / 2, py + s / 2, 0, px + s / 2, py + s / 2, s * 1.9);
        gl.addColorStop(0, 'rgba(255,150,70,0.55)');
        gl.addColorStop(0.45, 'rgba(220,90,40,0.22)');
        gl.addColorStop(1, 'rgba(220,90,40,0)');
        ctx.fillStyle = gl;
        ctx.fillRect(px - s * 1.9, py - s * 1.9, s * 4.8, s * 4.8);
      }
    }

    for (let rr = r0; rr <= r1; rr++)
      for (let cc = c0; cc <= c1; cc++) drawTileAt(cc, rr, t);

    // The tile the drill is on: a bright ring, or a refusal in coral.
    if (run.digTarget) {
      const d = run.digTarget;
      ctx.strokeStyle = d.blocked ? C_ACCENT_TEXT : TINT(0.72);
      ctx.lineWidth = 2;
      ctx.beginPath();
      UI.roundRectPath(ctx, sx(d.c * TILE) + 1, sy(d.r * TILE) + 1, s - 2, s - 2, s * 0.18);
      ctx.stroke();
    }
    // Silt clouds from broken tiles.
    for (const sp of silt) {
      const a = Math.max(0, sp.life / sp.max) * 0.3;
      ctx.fillStyle = 'rgba(150,178,168,' + a.toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(sx(sp.x), sy(sp.y), sp.r * L.ppm, 0, Math.PI * 2); ctx.fill();
    }
  }

  function drawTileAt(cc, rr, t) {
    const W = run.world, s = TILE * L.ppm;
    {
      {
        const ty = W.at(cc, rr);
        if (ty === TT.WATER || ty === TT.AIR) return;
        const pal = clayOf(W.regionOf(rr));
        const px = sx(cc * TILE), py = sy(rr * TILE);
        const h1 = hsh(cc, rr);

        /* Which faces the water touches. The map's side walls and the world
           below the floor count as clay, so the mass squares off against
           them instead of rounding into open space that is not there. */
        const openU = !SIM.isSolidType(W.at(cc, rr - 1));
        const openD = !SIM.isSolidType(W.at(cc, rr + 1));
        const openL = !SIM.isSolidType(W.at(cc - 1, rr));
        const openR = !SIM.isSolidType(W.at(cc + 1, rr));
        const exposed = openU || openD || openL || openR;

        let stops;
        if (ty === TT.BED) stops = C_BED;
        else if (ty === TT.MAGMA) stops = C_MAGMA;
        else if (ty === TT.HARD) stops = pal.hard;
        else if (ty === TT.SILT || ty === TT.GAS) stops = pal.silt;
        else stops = pal.rock;

        /* Only a corner with water on BOTH of its faces rounds. Everything
           else squares up against its neighbour, so the clay is one carved
           body and a lone tile is a boulder. */
        const rad = s * (0.2 + h1 * 0.12);
        const shape = () => {
          ctx.beginPath();
          clayPath(px - 0.4, py - 0.4, s + 0.8, s + 0.8,
                   (openU && openL) ? rad : 0, (openU && openR) ? rad : 0,
                   (openD && openR) ? rad : 0, (openD && openL) ? rad : 0);
        };

        const art = TILE_ART[TILE_ART_OF[ty]];
        if (art && art._ok) {
          /* The owner's texture, clipped to the carved shape. The three
             values that say how deep in the mass a cell sits are kept as a
             wash ON TOP, because they are what makes the rock read as one
             body with tunnels cut through it rather than as a wall of
             stamped squares. The art supplies material; the shading
             supplies structure. */
          ctx.save();
          shape(); ctx.clip();
          /* Mirror the texture per cell, from the cell's own hash. One
             texture stamped the same way into every cell reads as a grid of
             identical bricks, which is the graph paper the brief warns about.
             Mirroring is the one transform that stays continuous at a seam,
             so a seamless tile is still seamless against a flipped neighbour. */
          const fx = hsh(cc, rr + 13) > 0.5 ? -1 : 1;
          const fy = hsh(cc + 7, rr) > 0.5 ? -1 : 1;
          /* Magma is exempt, always. The region tint keeps a texture's
             lightness and replaces its hue, which is right for rock that
             should wear the region's colour and catastrophic for the one
             material whose HUE IS THE INFORMATION. The art is cool teal
             plates with hot orange seams between them; tinted, both collapse
             to the same orange and molten rock reads as dried mud. It is
             also the Foundry's light source, and you cannot tint a light. */
          if (REGION_TINT && ty !== TT.MAGMA) {
            /* Region-led: lay the region's colour down first and take only
               the texture's LIGHTNESS on top. The art keeps all of its relief
               and grain and gives up its hue, which is what makes six very
               differently coloured tiles read as one body of rock, and what
               lets the four regions actually differ. */
            ctx.fillStyle = stops[1];
            ctx.fillRect(px - 0.4, py - 0.4, s + 0.8, s + 0.8);
            ctx.save();
            ctx.globalCompositeOperation = 'luminosity';
            ctx.translate(px + s / 2, py + s / 2);
            ctx.scale(fx, fy);
            ctx.drawImage(art, -(s + 0.8) / 2, -(s + 0.8) / 2, s + 0.8, s + 0.8);
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(px + s / 2, py + s / 2);
            ctx.scale(fx, fy);
            ctx.drawImage(art, -(s + 0.8) / 2, -(s + 0.8) / 2, s + 0.8, s + 0.8);
            ctx.restore();
          }
          /* Then the structure, hard. Over a flat gradient a gentle wash was
             enough; over a busy texture it vanished and the rock stopped
             reading as one carved body. Buried clay goes properly dark so
             that only the faces the water touches are lit. */
          if (!exposed) {
            ctx.fillStyle = 'rgba(3,7,15,0.74)';
            ctx.fillRect(px - 0.4, py - 0.4, s + 0.8, s + 0.8);
          } else if (!openU) {
            ctx.fillStyle = 'rgba(3,7,15,0.46)';
            ctx.fillRect(px - 0.4, py - 0.4, s + 0.8, s + 0.8);
          } else {
            const gg = ctx.createLinearGradient(0, py, 0, py + s);
            gg.addColorStop(0, 'rgba(3,7,15,0)');
            gg.addColorStop(0.5, 'rgba(3,7,15,0.26)');
            gg.addColorStop(1, 'rgba(3,7,15,0.52)');
            ctx.fillStyle = gg;
            ctx.fillRect(px - 0.4, py - 0.4, s + 0.8, s + 0.8);
            // The lamp catching the lip of the tunnel ceiling, as a band of
            // light rather than a drawn line, so it survives the texture.
            const lg = ctx.createLinearGradient(0, py, 0, py + s * 0.3);
            lg.addColorStop(0, pal.lit);
            lg.addColorStop(1, 'rgba(255,255,255,0)');
            ctx.fillStyle = lg;
            ctx.fillRect(px - 0.4, py - 0.4, s + 0.8, s * 0.3);
          }
          ctx.restore();
        } else {
          if (openU) {
            const gg = ctx.createLinearGradient(0, py, 0, py + s * 0.85);
            gg.addColorStop(0, stops[0]); gg.addColorStop(0.34, stops[1]); gg.addColorStop(1, stops[2]);
            ctx.fillStyle = gg;
          } else if (exposed) {
            const gg = ctx.createLinearGradient(0, py, 0, py + s);
            gg.addColorStop(0, stops[1]); gg.addColorStop(1, stops[2]);
            ctx.fillStyle = gg;
          } else {
            ctx.fillStyle = stops[2];
          }
          shape();
          ctx.fill();
        }

        /* The light band along a face the water touches. Value, not an
           outline: it sits inside the clay and stops at the rounded ends. */
        const textured = !!(TILE_ART[TILE_ART_OF[ty]] || {})._ok;
        if (openU && !textured) {
          ctx.strokeStyle = ty === TT.MAGMA ? 'rgba(255,226,180,0.6)' : pal.lit;
          ctx.lineWidth = Math.max(1.6, s * 0.05);
          const inset = ctx.lineWidth * 0.55;
          ctx.beginPath();
          ctx.moveTo(px + (openL ? rad * 0.8 : 0), py + inset);
          ctx.lineTo(px + s - (openR ? rad * 0.8 : 0), py + inset);
          ctx.stroke();
        }
        // A softer echo down a side wall, so a shaft has two lit cheeks.
        if (openL || openR) {
          ctx.strokeStyle = ty === TT.MAGMA ? 'rgba(255,226,180,0.34)' : pal.lit;
          ctx.globalAlpha = 0.42;
          ctx.lineWidth = Math.max(1.2, s * 0.036);
          const ins = ctx.lineWidth * 0.55;
          ctx.beginPath();
          if (openL) { ctx.moveTo(px + ins, py + (openU ? rad * 0.8 : 0)); ctx.lineTo(px + ins, py + s - (openD ? rad * 0.8 : 0)); }
          if (openR) { ctx.moveTo(px + s - ins, py + (openU ? rad * 0.8 : 0)); ctx.lineTo(px + s - ins, py + s - (openD ? rad * 0.8 : 0)); }
          ctx.stroke();
          ctx.globalAlpha = 1;
        }
        // The clay's grain: only where there is no texture to supply it.
        if (h1 > 0.32 && ty !== TT.MAGMA && !(TILE_ART[TILE_ART_OF[ty]] || {})._ok) {
          ctx.fillStyle = h1 > 0.72 ? 'rgba(220,244,232,0.07)' : 'rgba(0,0,0,0.2)';
          ctx.beginPath();
          ctx.arc(px + s * (0.24 + hsh(cc + 3, rr) * 0.52),
                  py + s * (0.3 + hsh(cc, rr + 5) * 0.42), s * 0.062, 0, Math.PI * 2);
          ctx.fill();
        }
        // Magma churn: only over the painted fallback; the texture has its own.
        if (ty === TT.MAGMA && !(TILE_ART.magma || {})._ok) {
          const pulse = 0.55 + 0.45 * Math.sin(t * 1.6 + cc * 1.7 + rr);
          ctx.fillStyle = 'rgba(255,226,170,' + (0.16 + 0.2 * pulse).toFixed(3) + ')';
          ctx.beginPath();
          ctx.ellipse(px + s * 0.5, py + s * (0.42 + 0.1 * pulse), s * 0.26, s * 0.17, 0, 0, Math.PI * 2);
          ctx.fill();
        }
        /* Ore is sized by HEIGHT in metres, not as a fraction of its tile:
           the eye measures a chunk against the hull, and the hull is one
           block. Sized by tile it came out at 5.3 m, nearly as big as the
           submersible, and stopped reading as something you could carry. */
        const oreKey = SIM.ORE_OF[ty];
        if (oreKey) {
          const gem = TUNE.gem[oreKey];
          const im = gem ? ((GEM_ART[oreKey] || {})._ok ? GEM_ART[oreKey] : null)
                         : pickSprite(oreKey, cc * 3 + rr);
          /* Gems carry their own height and skip ORE_SCALE. They are graded by
             size on purpose: emerald 2.0 m up to diamond 2.8 m, a 40% spread, so
             the four are told apart by more than colour alone. */
          const oh = (gem ? gem.h : ORE_H[oreKey] * ORE_SCALE) * L.ppm;
          if (im) {
            const ow = oh * (im.width / im.height);
            ctx.drawImage(im, px + (s - ow) / 2, py + (s - oh) / 2, ow, oh);
          } else {
            ctx.fillStyle = METAL_TINT[oreKey] || '#C98A5A';
            ctx.beginPath();
            ctx.ellipse(px + s * 0.5, py + s * 0.5, oh * 0.55, oh * 0.42, 0, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        /* Gas tells before it traps: seeping bubbles, always, on every gas
           tile. Fairness is a feature. */
        if (ty === TT.GAS) {
          for (let b = 0; b < 2; b++) {
            const bx = px + s * (0.32 + b * 0.36);
            const rise = ((t * 6 + b * 4.5 + cc * 2.3) % 9) / 9;
            const by = py + s * 0.2 - rise * s * 0.9;
            ctx.fillStyle = 'rgba(200,240,250,' + (0.42 * (1 - rise)).toFixed(3) + ')';
            ctx.beginPath(); ctx.arc(bx, by, Math.max(1, s * 0.045), 0, Math.PI * 2); ctx.fill();
          }
        }
        /* Cracks, as the tile gives: short fractures radiating from where
           the drill bites, lengthening with progress. A single zig-zag read
           as a lightning bolt drawn on the rock. */
        const p = run.progress.get(rr * TUNE.COLS + cc);
        if (p) {
          const need = TUNE.hardness[SIM.HARD_KEY[ty]] || 1;
          const frac = Math.min(1, p / need);
          const mx = px + s * 0.5, my = py + s * 0.5;
          ctx.lineCap = 'round';
          const fracture = () => {
            ctx.beginPath();
            for (let k = 0; k < 5; k++) {
              const a = (k / 5) * Math.PI * 2 + hsh(cc, rr + 7) * 6.28;
              const len = s * 0.42 * frac * (0.55 + hsh(cc + k, rr) * 0.7);
              const bend = (hsh(cc, rr + k) - 0.5) * 0.7;
              ctx.moveTo(mx, my);
              ctx.lineTo(mx + Math.cos(a) * len * 0.55, my + Math.sin(a) * len * 0.55);
              ctx.lineTo(mx + Math.cos(a + bend) * len, my + Math.sin(a + bend) * len);
            }
            ctx.stroke();
          };
          /* A fracture is a void with a lit lip: the dark core offset down
             and right of a highlight, because the light is up and left. */
          ctx.save();
          ctx.translate(-s * 0.012, -s * 0.012);
          ctx.strokeStyle = 'rgba(226,244,236,' + (0.1 + frac * 0.17).toFixed(2) + ')';
          ctx.lineWidth = Math.max(1, s * 0.03);
          fracture();
          ctx.restore();
          ctx.strokeStyle = 'rgba(8,13,22,' + (0.24 + frac * 0.34).toFixed(2) + ')';
          ctx.lineWidth = Math.max(1, s * 0.032);
          fracture();
          ctx.lineCap = 'butt';
        }
      }
    }
  }


  /* ---------- RELICS AND BELLS ----------
     No art for these yet, so they are painted: a warm faceted block for the
     treasure, a cold funnel for the bell. Both follow the house rule that an
     edge is made of value and never of an outline.

     The asymmetry is deliberate. A relic does NOT pierce the fog, so finding
     one is still exploring. A bell does, so once you are holding a problem
     you can always see where the answer is. */
  function drawRelics(t) {
    const ppm = L.ppm;
    for (const rl of run.world.relics) {
      if (rl.captured) continue;
      const px = sx(rl.x), py = sy(rl.y);
      if (px < -60 || px > LW + 60 || py < -60 || py > LH + 60) continue;
      const art = RELIC_ART[rl.type];
      const w = 5.0 * ppm, h = 4.4 * ppm;
      // A held-in glow, tight, so it reads as precious rather than lit.
      const gl = ctx.createRadialGradient(px, py, 0, px, py, w * 0.95);
      gl.addColorStop(0, 'rgba(255,206,130,0.30)');
      gl.addColorStop(0.45, 'rgba(255,190,110,0.09)');
      gl.addColorStop(1, 'rgba(255,190,110,0)');
      ctx.fillStyle = gl;
      ctx.beginPath(); ctx.arc(px, py, w * 0.95, 0, Math.PI * 2); ctx.fill();
      if (art && art._ok) {
        // Sized by its longer side, like everything else in this world.
        const k = (5.0 * ppm) / Math.max(art.width, art.height);
        const aw = art.width * k, ah = art.height * k;
        ctx.drawImage(art, px - aw / 2, py - ah / 2, aw, ah);
        continue;
      }
      // The body: light from up and slightly left, as everywhere else.
      const g = ctx.createLinearGradient(px - w * 0.4, py - h * 0.5, px + w * 0.35, py + h * 0.5);
      g.addColorStop(0, '#F6D089'); g.addColorStop(0.45, '#C98F3C'); g.addColorStop(1, '#6E4718');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(px - w * 0.32, py - h * 0.46);
      ctx.lineTo(px + w * 0.32, py - h * 0.46);
      ctx.lineTo(px + w * 0.44, py + h * 0.2);
      ctx.lineTo(px + w * 0.2,  py + h * 0.48);
      ctx.lineTo(px - w * 0.2,  py + h * 0.48);
      ctx.lineTo(px - w * 0.44, py + h * 0.2);
      ctx.closePath(); ctx.fill();
      // One facet catching the lamp.
      ctx.fillStyle = 'rgba(255,240,205,0.28)';
      ctx.beginPath();
      ctx.moveTo(px - w * 0.26, py - h * 0.38);
      ctx.lineTo(px + w * 0.06, py - h * 0.38);
      ctx.lineTo(px - w * 0.1,  py + h * 0.04);
      ctx.closePath(); ctx.fill();
    }
  }

  /* The salvage intake. The owner's note killed the bucket, and the objection
     was right: a bucket winched to the surface implies a clear shaft above it,
     and this world is solid stone. A pipe needs no shaft. It runs behind the
     rock and only its mouth is ever seen, so it can sit anywhere.

     Drawn from the owner's sketch: an elbow turning out of the stone, a bolted
     flange, and a cone of suction over the one cell it will take from. */
  /* ---- THE DRAW ----
     Water going in. Each streak starts at the far edge of the cell the pipe
     takes from, converges on the mouth, and accelerates as it gets close,
     because suction does. Stateless: position comes from time and index, so
     there is nothing to keep and nothing to reset. Called in the mouth's own
     mirrored space by both the painted pipe and the owner's art. */
  function drawDraw(t, s, half, my0, my1, salt) {
    for (let i = 0; i < 18; i++) {
      const h1 = hsh(salt + i * 23, 71), h2 = hsh(salt + i * 37, 83);
      const ph = ((t * (0.42 + h1 * 0.34) + h2) % 1);
      const e = Math.pow(ph, 1.85);
      const x0 = half + s * 1.02, x1 = half + s * 0.06;
      const yStart = (h1 - 0.5) * s * 1.15;
      const yEnd = (h1 - 0.5) * (my1 - my0) * 0.82 + (my0 + my1) / 2;
      const ex = x0 + (x1 - x0) * e, ey = yStart + (yEnd - yStart) * e;
      const eT = Math.max(0, e - 0.085);
      const tx = x0 + (x1 - x0) * eT, ty = yStart + (yEnd - yStart) * eT;
      const a = Math.min(1, ph * 5) * Math.min(1, (1 - ph) * 4.5) * (0.3 + 0.55 * e);
      ctx.strokeStyle = 'rgba(198,232,250,' + a.toFixed(3) + ')';
      ctx.lineWidth = Math.max(0.8, s * (0.012 + 0.016 * e));
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ex, ey); ctx.stroke();
      if (h2 > 0.72) {
        ctx.fillStyle = 'rgba(214,240,252,' + (a * 0.75).toFixed(3) + ')';
        ctx.beginPath(); ctx.arc(ex, ey, Math.max(0.7, s * 0.018), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.lineCap = 'butt';
  }

  function drawIntakes(t) {
    const ppm = L.ppm, s = TILE * ppm;
    for (const ik of run.world.intakes) {
      const cx = sx(ik.c * TILE + TILE / 2), cy = sy(ik.r * TILE + TILE / 2);
      if (cx < -170 || cx > LW + 170 || cy < -130 || cy > LH + 130) continue;
      const dir = ik.dir, half = s / 2;
      const salt = ik.c * 31 + ik.r * 17;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(dir, 1);

      if (INTAKE_ART._ok) {
        /* The owner's pipe stands ON the floor and turns out of it, so its
           mouth sits high in the art rather than centred. These three
           fractions are measured off the art's own alpha, not eyeballed: the
           flange reaches x 0.996, its centre sits at y 0.28, and it spans
           23.7% of the height. Anchor the MOUTH to the cell's facing edge at
           the cell's centre line, and let the column run down past the cell
           into the floor it is bedded in. */
        const MX = 0.996, MY = 0.28, MH = 0.237;
        const ih = s * 1.45, iw = ih * (INTAKE_ART.width / INTAKE_ART.height);
        ctx.drawImage(INTAKE_ART, half - iw * MX, -ih * MY, iw, ih);
        const mh = ih * MH * 0.5;
        drawDraw(t, s, half, -mh, mh, salt);
        ctx.restore();
        continue;
      }
      /* The mirror flips the x axis, so a gradient written in local space
         would light the pipe from the right when the mouth faces left. These
         two keep the key light on the screen's left in both facings, which is
         where every other light in this game comes from. */
      const gA = dir > 0 ? -half : half;      // the lit end
      const gB = dir > 0 ? half : -half;      // the shaded end

      const ox = half, oy = -half;            // the bend's centre of curvature
      const rOut = s * 0.95, rIn = s * 0.44;
      const bandPath = () => {
        ctx.beginPath();
        ctx.arc(ox, oy, rOut, Math.PI * 0.5, Math.PI, false);
        ctx.arc(ox, oy, rIn, Math.PI, Math.PI * 0.5, true);
        ctx.closePath();
      };
      const fy0 = oy + rIn, fy1 = oy + rOut, fw = s * 0.17;

      // Contact shadow: the stone is darker where the pipe pushes out of it.
      const oc = ctx.createRadialGradient(0, 0, s * 0.2, 0, 0, s * 0.95);
      oc.addColorStop(0, 'rgba(0,0,0,0.42)');
      oc.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = oc;
      ctx.fillRect(-half - s * 0.4, -half - s * 0.4, s * 1.8, s * 1.8);

      // ---- the barrel ----
      const pg = ctx.createLinearGradient(gA, -half, gB, half);
      pg.addColorStop(0, '#D3D3EC');
      pg.addColorStop(0.34, '#A9A9CE');
      pg.addColorStop(0.72, '#6E6E93');
      pg.addColorStop(1, '#43435E');
      ctx.fillStyle = pg;
      bandPath(); ctx.fill();

      /* Corrosion, clipped to the barrel: oxide blooms and pitting, seeded off
         the cell so a given pipe always weathers the same way. Painted, not
         outlined, so the metal still reads as a curved surface underneath. */
      ctx.save();
      bandPath(); ctx.clip();
      for (let i = 0; i < 16; i++) {
        const h1 = hsh(salt + i * 7, 3), h2 = hsh(salt + i * 13, 11), h3 = hsh(salt + i, 29);
        const ang = Math.PI * (0.5 + h1 * 0.5);
        const rad = rIn + (rOut - rIn) * h2;
        const bx = ox + Math.cos(ang) * rad, by = oy + Math.sin(ang) * rad;
        const rr = s * (0.06 + h3 * 0.14);
        const warm = h3 > 0.42;
        const cg = ctx.createRadialGradient(bx, by, 0, bx, by, rr);
        cg.addColorStop(0, warm ? 'rgba(150,74,38,0.55)' : 'rgba(38,30,54,0.5)');
        cg.addColorStop(0.6, warm ? 'rgba(122,62,34,0.26)' : 'rgba(30,24,44,0.22)');
        cg.addColorStop(1, 'rgba(120,60,34,0)');
        ctx.fillStyle = cg;
        ctx.beginPath(); ctx.arc(bx, by, rr, 0, Math.PI * 2); ctx.fill();
      }
      // Pitting: small dark bites out of the surface.
      for (let i = 0; i < 22; i++) {
        const h1 = hsh(salt + i * 5 + 91, 7), h2 = hsh(salt + i * 3 + 41, 19);
        const ang = Math.PI * (0.5 + h1 * 0.5);
        const rad = rIn + (rOut - rIn) * h2;
        ctx.fillStyle = 'rgba(24,20,38,' + (0.2 + h2 * 0.3).toFixed(2) + ')';
        ctx.beginPath();
        ctx.arc(ox + Math.cos(ang) * rad, oy + Math.sin(ang) * rad, s * (0.012 + h1 * 0.022), 0, Math.PI * 2);
        ctx.fill();
      }
      // The turn of the barrel: a light band along the outer curve, a shadow
      // along the inner one. Value, not an outline.
      ctx.strokeStyle = 'rgba(238,238,255,0.42)';
      ctx.lineWidth = s * 0.07;
      ctx.beginPath(); ctx.arc(ox, oy, rOut - s * 0.045, Math.PI * 0.52, Math.PI * 0.98); ctx.stroke();
      ctx.strokeStyle = 'rgba(16,14,30,0.4)';
      ctx.lineWidth = s * 0.09;
      ctx.beginPath(); ctx.arc(ox, oy, rIn + s * 0.05, Math.PI * 0.52, Math.PI * 0.98); ctx.stroke();
      ctx.restore();

      // ---- the bore: you can see into the pipe, and it is dark in there ----
      const bore = ctx.createLinearGradient(half - fw * 0.2, 0, half + fw * 0.6, 0);
      bore.addColorStop(0, '#0A0A16');
      bore.addColorStop(1, '#1D1D33');
      ctx.fillStyle = bore;
      ctx.beginPath();
      UI.roundRectPath(ctx, half - fw * 0.3, fy0 + s * 0.045, fw * 0.9, (fy1 - fy0) - s * 0.09, s * 0.05);
      ctx.fill();

      // ---- the flange ----
      const fg = ctx.createLinearGradient(gA, 0, gB, 0);
      fg.addColorStop(0, '#C4C4DE');
      fg.addColorStop(0.5, '#9494B8');
      fg.addColorStop(1, '#5A5A79');
      ctx.fillStyle = fg;
      ctx.fillRect(half - fw * 0.5, fy0, fw, fy1 - fy0);
      // Its own cast shadow, thrown down and away from the key light.
      ctx.fillStyle = 'rgba(8,8,20,0.35)';
      ctx.fillRect(half - fw * 0.5 + s * 0.03 * dir, fy1, fw, s * 0.05);
      // Bolts, each with a highlight above and a rust weep below.
      const bolts = 6;
      for (let i = 0; i < bolts; i++) {
        const by = fy0 + (fy1 - fy0) * ((i + 0.5) / bolts);
        const br = Math.max(1.2, s * 0.03);
        ctx.fillStyle = 'rgba(146,84,44,' + (0.2 + hsh(salt + i, 51) * 0.4).toFixed(2) + ')';
        ctx.fillRect(half - br * 0.5, by, br, s * (0.05 + hsh(salt + i, 61) * 0.1));
        ctx.fillStyle = '#3B3B5C';
        ctx.beginPath(); ctx.arc(half, by, br, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(230,230,250,0.5)';
        ctx.beginPath(); ctx.arc(half - br * 0.28 * dir, by - br * 0.28, br * 0.42, 0, Math.PI * 2); ctx.fill();
      }

      /* A hint of the draw, and only a hint. The pull is shown by the water
         actually moving into it, below; a bright drawn cone would be another
         shape laid over the ocean, which is the thing the sunrays got removed
         for. */
      const cg2 = ctx.createLinearGradient(half, 0, half + s, 0);
      cg2.addColorStop(0, 'rgba(150,206,246,0.1)');
      cg2.addColorStop(1, 'rgba(150,206,246,0.012)');
      ctx.fillStyle = cg2;
      ctx.beginPath();
      ctx.moveTo(half, fy0);
      ctx.lineTo(half + s, -half - s * 0.06);
      ctx.lineTo(half + s, half + s * 0.06);
      ctx.lineTo(half, fy1);
      ctx.closePath(); ctx.fill();

      drawDraw(t, s, half, fy0, fy1, salt);
      ctx.lineCap = 'butt';
      ctx.restore();
    }
  }

  /* What the shove is doing, on the relic itself. Held effort with no visible
     progress reads as a dead control, which is how a working button gets
     reported as broken. */
  function drawPush(t) {
    const p = run.pushTarget;
    if (!p) return;
    const ppm = L.ppm, s = TILE * ppm;
    const dir = Math.sign(run.facing) || 1;
    const cx = sx(p.c * TILE + TILE / 2), cy = sy(p.r * TILE + TILE / 2);
    const ex = cx + dir * s * 0.42;
    ctx.save();
    ctx.strokeStyle = p.blocked ? C_ACCENT_TEXT : 'rgba(240,214,160,0.9)';
    ctx.lineWidth = Math.max(2, s * 0.05);
    ctx.lineCap = 'round';
    if (p.blocked) {
      ctx.beginPath();
      ctx.moveTo(ex, cy - s * 0.22); ctx.lineTo(ex, cy + s * 0.22);
      ctx.stroke();
    } else {
      const h = s * 0.36 * Math.max(0.12, p.frac);
      ctx.beginPath();
      ctx.moveTo(ex, cy - h); ctx.lineTo(ex, cy + h);
      ctx.stroke();
      ctx.fillStyle = 'rgba(240,214,160,' + (0.35 + 0.5 * p.frac).toFixed(2) + ')';
      ctx.beginPath();
      ctx.moveTo(ex + dir * s * 0.1, cy);
      ctx.lineTo(ex - dir * s * 0.03, cy - s * 0.1);
      ctx.lineTo(ex - dir * s * 0.03, cy + s * 0.1);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function drawSub(t) {
    const ppm = L.ppm;
    const px = sx(run.x), py = sy(run.y);
    const im = SUBIMGS[curSub];
    const sz = subSizeM(im);
    const Wp = sz.w * ppm, Hp = sz.h * ppm;
    const tilt = Math.max(-0.17, Math.min(0.17, run.vy * 0.005));

    ctx.save();
    ctx.translate(px, py);
    ctx.scale(run.facing, 1);
    ctx.rotate(tilt);
    /* The lamp's near glow: a thin bright core with a tight feather, per the
       design system. It was a wash at radius lampR/2 and alpha 0.22, and a
       wash sits on the clay AND the water equally — measured on the painted
       pixel, it collapsed the rock-against-tunnel edge from 5:1 to 1.3:1 in
       exactly the place you are drilling. The fog is what lights the world;
       this is only the bulb. */
    const lr = lampM() * ppm * 0.24;
    const lg = ctx.createRadialGradient(Wp * 0.26, 0, 0, Wp * 0.26, 0, lr);
    lg.addColorStop(0, 'rgba(224,246,255,0.3)');
    lg.addColorStop(0.34, 'rgba(224,246,255,0.07)');
    lg.addColorStop(1, 'rgba(224,246,255,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.arc(Wp * 0.26, 0, lr, 0, Math.PI * 2); ctx.fill();
    if (im && im._ok) ctx.drawImage(im, -Wp / 2, -Hp / 2, Wp, Hp);
    else {
      ctx.fillStyle = '#F0C255';
      ctx.beginPath(); ctx.ellipse(0, 0, Wp * 0.45, Hp * 0.4, 0, 0, Math.PI * 2); ctx.fill();
    }
    // Drill sparks while the clay is giving.
    if (run._digging) {
      ctx.fillStyle = 'rgba(255,220,140,' + (0.45 + vr() * 0.35).toFixed(2) + ')';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(Wp * 0.46 + vr() * 5, (vr() - 0.5) * Hp * 0.55, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  /* Past the lamp there is nothing but dark. The tunnels you carve are the
     only map there is, and the memory of the way back is the game. */
  function drawFog(t) {
    const o = L.ocean, ppm = L.ppm;
    const seabedY = TUNE.SEA_ROWS * TILE;
    if (cam.y + L.viewHm < seabedY - 26) return;
    const dpr = canvas.width / LW;
    if (!fogCan || fogCan.width !== canvas.width || fogCan.height !== canvas.height) {
      fogCan = document.createElement('canvas');
      fogCan.width = canvas.width; fogCan.height = canvas.height;
      fogCtx = fogCan.getContext('2d');
    }
    fogCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    fogCtx.clearRect(0, 0, LW, LH);
    /* The dark begins at the seabed, and it has to ARRIVE rather than switch
       on. The solid fill used to start at fogTop and the softening gradient
       was then painted over the top of it, so the two overlapped: one pixel
       above the line carried 0.40 of fog and one pixel below carried 0.94.
       That step was a hard horizontal rule across the whole ocean.

       They no longer overlap. The gradient owns the band and the solid fill
       starts where the gradient has already reached full. */
    const fogTop = sy(seabedY);
    const bandTop = fogTop - 40, bandBot = fogTop + 110;
    fogCtx.fillStyle = 'rgba(2,7,12,0.9)';
    fogCtx.fillRect(0, Math.max(o.y, bandBot), LW, LH);
    const fg = fogCtx.createLinearGradient(0, bandTop, 0, bandBot);
    fg.addColorStop(0, 'rgba(2,7,12,0)');
    fg.addColorStop(1, 'rgba(2,7,12,0.9)');
    fogCtx.fillStyle = fg;
    fogCtx.fillRect(0, bandTop, LW, bandBot - bandTop);

    fogCtx.globalCompositeOperation = 'destination-out';
    const px = sx(run.x), py = sy(run.y), lr = lampM() * ppm;
    const lamp = fogCtx.createRadialGradient(px, py, 0, px, py, lr);
    lamp.addColorStop(0, 'rgba(0,0,0,1)');
    lamp.addColorStop(0.52, 'rgba(0,0,0,0.88)');
    lamp.addColorStop(1, 'rgba(0,0,0,0)');
    fogCtx.fillStyle = lamp;
    fogCtx.beginPath(); fogCtx.arc(px, py, lr, 0, Math.PI * 2); fogCtx.fill();
    // Magma is the Foundry's own light: near it, the fog lifts.
    const W = run.world;
    const c0 = Math.max(0, Math.floor(cam.x / TILE) - 1);
    const c1 = Math.min(TUNE.COLS - 1, Math.ceil((cam.x + L.viewWm) / TILE) + 1);
    const r0 = Math.max(0, Math.floor(cam.y / TILE) - 1);
    const r1 = Math.min(TUNE.ROWS - 1, Math.ceil((cam.y + L.viewHm) / TILE) + 1);
    for (let rr = r0; rr <= r1; rr++) {
      for (let cc = c0; cc <= c1; cc++) {
        if (W.at(cc, rr) !== TT.MAGMA) continue;
        const mx = sx(cc * TILE + TILE / 2), my = sy(rr * TILE + TILE / 2);
        const mr = TILE * ppm * 2.1;
        const mg = fogCtx.createRadialGradient(mx, my, 0, mx, my, mr);
        mg.addColorStop(0, 'rgba(0,0,0,0.92)');
        mg.addColorStop(1, 'rgba(0,0,0,0)');
        fogCtx.fillStyle = mg;
        fogCtx.beginPath(); fogCtx.arc(mx, my, mr, 0, Math.PI * 2); fogCtx.fill();
      }
    }
    /* Intakes read beyond the lamp. Finding a relic stays exploration; knowing
       where to take one should never be. */
    for (const b of W.intakes) {
      const bx = sx((b.c + b.dir * 0.5) * TILE + TILE / 2), by = sy(b.r * TILE + TILE / 2);
      if (bx < -140 || bx > LW + 140 || by < -140 || by > LH + 140) continue;
      const brr = TILE * ppm * 1.5;
      const bgr = fogCtx.createRadialGradient(bx, by, 0, bx, by, brr);
      bgr.addColorStop(0, 'rgba(0,0,0,0.9)');
      bgr.addColorStop(0.5, 'rgba(0,0,0,0.45)');
      bgr.addColorStop(1, 'rgba(0,0,0,0)');
      fogCtx.fillStyle = bgr;
      fogCtx.beginPath(); fogCtx.arc(bx, by, brr, 0, Math.PI * 2); fogCtx.fill();
    }
    fogCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(fogCan, 0, 0, LW, LH);
  }

  function drawBubbles() {
    const ppm = L.ppm;
    ctx.fillStyle = 'rgba(210,240,250,0.45)';
    for (const p of particles) {
      ctx.beginPath();
      ctx.arc(sx(p.x), sy(p.y), Math.max(0.8, p.r * ppm * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  function drawRings() {
    const ppm = L.ppm;
    ctx.strokeStyle = 'rgba(200,230,245,0.22)'; ctx.lineWidth = 1.4;
    for (const r of rings) {
      ctx.globalAlpha = Math.max(0, r.life / 0.6) * 0.8;
      ctx.beginPath(); ctx.arc(sx(r.x), sy(r.y), r.r * ppm, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  function drawJetsam() {
    const ppm = L.ppm;
    for (const j of jetsam) {
      const im = pickSprite(j.type, 1);
      const h = 2.6 * ppm;
      ctx.globalAlpha = Math.min(1, j.life / 1.6);
      if (im) ctx.drawImage(im, sx(j.x) - h * (im.width / im.height) / 2, sy(j.y) - h / 2,
                            h * (im.width / im.height), h);
      ctx.globalAlpha = 1;
    }
  }
  // Float text sits above the fog: a number you must read is never dimmed.
  function drawFloats() {
    ctx.font = '700 13px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life / 0.6);
      ctx.fillStyle = SCRIM(0.5);
      const w = ctx.measureText(f.text).width + 14;
      ctx.beginPath(); UI.roundRectPath(ctx, sx(f.x) - w / 2, sy(f.y) - 10, w, 20, 10); ctx.fill();
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sx(f.x), sy(f.y) + 1);
      ctx.globalAlpha = 1;
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }

  /* ============================================================
     RENDER: CHROME
     ============================================================ */
  function drawBar(x, y, w, h, frac, color) {
    ctx.fillStyle = TINT(0.10);
    ctx.beginPath(); UI.roundRectPath(ctx, x, y, w, h, h / 2); ctx.fill();
    if (frac > 0.005) {
      ctx.fillStyle = color;
      ctx.beginPath(); UI.roundRectPath(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2); ctx.fill();
    }
  }
  function drawPips(x, y, n, of, color) {
    for (let i = 0; i < of; i++) {
      ctx.fillStyle = i < n ? color : TINT(0.14);
      ctx.beginPath(); UI.roundRectPath(ctx, x + i * 11, y, 8, 7, 2.5); ctx.fill();
    }
  }
  const fmtMoney = (n) => '$ ' + String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  /* A rate, not a price: under ten dollars the cents are the whole ladder
     (iron is $0.90 a kilo against copper's $2.13), and rounding flattened
     them to $1 and $2. */
  const fmtRate = (n) => n < 10 ? '$ ' + n.toFixed(2) : fmtMoney(n);
  /* Money shortened, for the one line that has to share a row with the
     controls. A boat costs up to $10 000, so five and six figures are normal
     play, not an edge case. */
  const fmtShortMoney = (n) => {
    if (n < 10000) return fmtMoney(n);
    if (n < 1000000) return '$ ' + (n / 1000).toFixed(n < 100000 ? 1 : 0).replace('.0', '') + 'k';
    return '$ ' + (n / 1000000).toFixed(1).replace('.0', '') + 'M';
  };
  /* The read-out, longest first. Every string that can grow gets a chain of
     shorter forms with the shortest last (DESIGN-SYSTEM 10.3): the bank has
     no ceiling, and at seven figures the full line ran into the control row
     on a 320 phone. */
  const readoutForms = () => {
    /* The bank alone since 2026-09-20: the depth is the gauge down the right
       edge now. It still shortens, because the bank has no ceiling. */
    const m = run.money;
    return [fmtMoney(m), fmtShortMoney(m)];
  };
  const pickForm = (forms, room) => {
    for (const f of forms) if (ctx.measureText(f).width <= room) return f;
    return forms[forms.length - 1];
  };

  /* A floating instrument: a small scrim block with labelled rows, drawn ON
     the water. A row is [label, frac, color, valueText] or, for the hull,
     [label, 'pips', color, n]. */
  function drawIndicators(x, y, w, rows) {
    const h = rows.length * 26 + 10;
    ctx.fillStyle = SCRIM(0.55);
    ctx.beginPath(); UI.roundRectPath(ctx, x, y, w, h, 12); ctx.fill();
    ctx.textBaseline = 'middle';
    for (let i = 0; i < rows.length; i++) {
      const ry = y + 18 + i * 26;
      ctx.fillStyle = INK72; ctx.font = '700 10px Inter, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(rows[i][0], x + 12, ry);
      if (rows[i][1] === 'pips') drawPips(x + 58, ry - 3.5, rows[i][3], TUNE.hullPips, rows[i][2]);
      else {
        drawBar(x + 58, ry - 3.5, w - 58 - 58, 7, rows[i][1], rows[i][2]);
        ctx.fillStyle = INK90; ctx.font = '600 11px Inter, sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(rows[i][3], x + w - 12, ry);
      }
      ctx.textAlign = 'left';
    }
    ctx.textBaseline = 'top';
    return h;
  }

  /* TOO HEAVY: SEALED's heir, in the same visual language. The hold
     outweighs the hull's spare buoyancy, so at an empty tank the sub still
     cannot rise. Informational — DROP CARGO always works, always. */
  function drawTooHeavy(now) {
    const need = run.tooHeavyNeed();
    if (!need || card) return;
    if (!tooHeavySeen) { tooHeavySeen = true; T().track('too_heavy_event', { kg: need, depth: Math.round(run.y) }); }
    const o = L.ocean;
    const msg = 'TOO HEAVY · drop ' + need + ' kg to rise';
    ctx.font = '700 15px Inter, sans-serif';
    const tw = ctx.measureText(msg).width;
    const w = tw + 74, h = 40;
    const x = o.x + o.w / 2 - w / 2, y = o.y + (MODE === 'desktop' ? L.instY + 106 : L.hudBot + 12);
    const pulse = 0.75 + 0.25 * Math.sin(now / 300);
    ctx.fillStyle = SCRIM(0.85);
    ctx.beginPath(); UI.roundRectPath(ctx, x, y, w, h, h / 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,107,92,' + pulse.toFixed(2) + ')';   // --accent-text
    ctx.lineWidth = 1.5;
    ctx.beginPath(); UI.roundRectPath(ctx, x, y, w, h, h / 2); ctx.stroke();
    // Blocked-rise glyph.
    ctx.strokeStyle = C_ACCENT_TEXT; ctx.lineWidth = 2.5;
    const ax = x + 26, ay = y + h / 2;
    ctx.beginPath();
    ctx.moveTo(ax, ay + 7); ctx.lineTo(ax, ay - 4);
    ctx.moveTo(ax - 5, ay + 1); ctx.lineTo(ax, ay - 4); ctx.lineTo(ax + 5, ay + 1);
    ctx.moveTo(ax - 7, ay - 8); ctx.lineTo(ax + 7, ay - 8);
    ctx.stroke();
    ctx.fillStyle = INK92;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(msg, x + 44, y + h / 2 + 1);
    ctx.textBaseline = 'top';
  }

  /* Motherload's FUEL LOW, translated and generalised: a loud, unmissable
     warning long before the thing can kill you. Three meters can be in
     trouble at once, so they stack rather than draw over each other, and
     they sit under the HUD rather than in it — a number going red in a bar
     is easy to miss while you are busy digging. */
  function activeWarnings() {
    const out = [];
    if (run.air < run.airMax() * WARN.air && run.y > TUNE.surfaceY) out.push('AIR LOW');
    if (run.batt < run.battMax() * WARN.batt) out.push('BATTERY LOW');
    if (run.hull <= TUNE.hullPips * WARN.hull) out.push('HULL CRITICAL');
    return out;
  }
  function drawWarnings(now) {
    if (card) return;
    const list = activeWarnings();
    if (!list.length) return;
    const o = L.ocean;
    // below TOO HEAVY when that is up, so the two never collide
    let y = o.y + (MODE === 'desktop' ? L.instY + 106 : L.hudBot + 12) +
            (run.tooHeavyNeed() > 0 ? 52 : 0);
    const pulse = 0.55 + 0.45 * Math.sin(now / 220);
    ctx.font = '800 15px Inter, sans-serif';
    ctx.textBaseline = 'middle';
    for (const msg of list) {
      const tw = ctx.measureText(msg).width;
      const w = tw + 26, x = MODE === 'desktop' ? o.x + SIDE_PAD : o.x + o.w / 2 - w / 2;
      ctx.fillStyle = SCRIM(0.8);
      ctx.beginPath(); UI.roundRectPath(ctx, x, y, w, 32, 16); ctx.fill();
      ctx.globalAlpha = 0.55 + pulse * 0.45;
      ctx.fillStyle = C_ACCENT_TEXT;
      ctx.textAlign = 'left';
      ctx.fillText(msg, x + 13, y + 17);
      ctx.globalAlpha = 1;
      y += 38;
    }
    ctx.textBaseline = 'top';
  }

  function pill(id, label, cx, cy, opts) {
    const box = UI.drawPill(ctx, label, cx, cy, opts);
    let entry = hit.pills.find(p => p.id === id);
    if (!entry) { entry = { id, tapped: null }; hit.pills.push(entry); }
    entry.box = box;
    return box;
  }
  function iconPill(id, cx, cy, draw) {
    const box = pill(id, '', cx, cy, { w: UI.PILL.iconW });
    draw(cx, cy);
    return box;
  }
  // A phone control: the house round button with one drawn icon in it.
  function roundBtn(id, cx, cy, draw) {
    const box = UI.drawRound(ctx, cx, cy);
    let entry = hit.pills.find(p => p.id === id);
    if (!entry) { entry = { id, tapped: null }; hit.pills.push(entry); }
    entry.box = box;
    draw(cx, cy);
    return box;
  }
  /* The prices button: a dollar sign (owner, 2026-09-20). It is the one glyph
     not in the shared icon set, because no other game has prices to show. */
  function priceGlyph(cx, cy) {
    ctx.save();
    ctx.fillStyle = INK92;
    ctx.font = '700 19px Inter, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('$', cx, cy + 1);
    ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }

  function subGlyph(cx, cy) {
    ctx.fillStyle = INK92;
    ctx.beginPath(); ctx.ellipse(cx + 1, cy + 1, 8.5, 4.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx, cy - 4.5, 3, 2.4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 8, cy + 1); ctx.lineTo(cx - 12.5, cy - 3); ctx.lineTo(cx - 12.5, cy + 5);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = C_BG;
    ctx.beginPath(); ctx.arc(cx + 4.5, cy + 0.6, 1.6, 0, Math.PI * 2); ctx.fill();
  }
  function jettisonPill(cx, cy) {
    ctx.font = '700 ' + UI.PILL.font + 'px Inter, sans-serif';
    // Most people do not know what "jettison" means. The button says what it does.
    const label = 'DROP CARGO';
    const w = Math.round(ctx.measureText(label).width + UI.PILL.padX + 10);
    const box = pill('jettison', '', cx, cy, { w });
    const has = run.cargo.length > 0;
    const colr = has ? C_ACCENT_TEXT : UI.PILL.textDim;
    ctx.strokeStyle = colr; ctx.lineWidth = 2.2;
    const ax = cx - w / 2 + 18, ay = cy;
    ctx.beginPath();
    ctx.moveTo(ax, ay - 7); ctx.lineTo(ax, ay + 6);
    ctx.moveTo(ax - 5, ay + 1); ctx.lineTo(ax, ay + 7); ctx.lineTo(ax + 5, ay + 1);
    ctx.stroke();
    ctx.fillStyle = has ? INK92 : UI.PILL.textDim;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(label, cx + 6, cy + 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    return box;
  }

  /* The one move, drawn next to the boat and looping until it is made. No
     text card, no arrow pointing at a button: the gesture itself, in the same
     ring and knob the game draws under a real thumb, so what the player
     copies is what the game shows them later. */
  function drawTutor(now) {
    if (!tutor || card) { L.tutorBox = null; return; }
    const x = sx(run.x), y = sy(run.y);
    const t = (now % 2800) / 2800;
    const k = t < 0.12 ? 0 : t < 0.55 ? (t - 0.12) / 0.43 : t < 0.82 ? 1 : 1 - (t - 0.82) / 0.18;
    const ease = k * k * (3 - 2 * k);
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (MODE === 'mobile') {
      const R = DRAG_RANGE * 0.72;
      /* A boat's length clear of the hull, then clamped: on a short frame the
         ring and its line would otherwise sit under the bottom edge, and near
         a wall the boat is not in the middle of the screen. */
      ctx.font = '600 16px Inter, sans-serif';
      const half = Math.max(ctx.measureText('Hold anywhere and drag down').width / 2, R);
      const ax = Math.min(Math.max(x, PHONE_PAD + half), LW - PHONE_PAD - half);
      const ay = Math.min(y + 104, LH - 40 - R - 34);
      ctx.globalAlpha = t < 0.06 || t > 0.94 ? 0.35 : 0.95;
      ctx.beginPath(); ctx.arc(ax, ay, R, 0, Math.PI * 2);
      ctx.strokeStyle = TINT(0.3); ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(ax, ay, R, Math.PI * 0.25, Math.PI * 0.75);
      ctx.strokeStyle = TINT(0.65); ctx.lineWidth = 3; ctx.stroke();
      ctx.beginPath(); ctx.arc(ax, ay + R * ease, 15, 0, Math.PI * 2);
      ctx.fillStyle = TINT(0.18); ctx.fill();
      ctx.strokeStyle = TINT(0.8); ctx.lineWidth = 2; ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = '#FFFFFF';
      ctx.fillText('Hold anywhere and drag down', ax, ay + R + 34);
      L.tutorBox = { x: ax - half, y: ay - R, w: half * 2, h: 2 * R + 42 };
    } else {
      const K = 30, g = 5, cy0 = y + 6;                 // beside the boat
      ctx.font = '600 16px Inter, sans-serif';
      const half = Math.max(ctx.measureText('Arrow keys steer. Down floods and sinks.').width / 2,
                            K * 1.5 + g);
      const cx0 = Math.min(Math.max(x + 150, L.ocean.x + half + 12),
                           L.ocean.x + L.ocean.w - half - 12);
      const key = (kx, ky, dir, lit) => {
        ctx.beginPath(); UI.roundRectPath(ctx, kx - K / 2, ky - K / 2, K, K, 7);
        ctx.fillStyle = lit ? TINT(0.30) : TINT(0.12); ctx.fill();
        ctx.strokeStyle = lit ? TINT(0.85) : TINT(0.4); ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = lit ? '#FFFFFF' : TINT(0.75);
        ctx.beginPath();
        const a = dir === 'up' ? -Math.PI / 2 : dir === 'down' ? Math.PI / 2 : dir === 'left' ? Math.PI : 0;
        for (let i = 0; i < 3; i++) {
          const th = a + (i === 0 ? 0 : i === 1 ? Math.PI * 0.75 : -Math.PI * 0.75);
          const r = i === 0 ? 7 : 6.5;
          const px = kx + Math.cos(th) * r, py = ky + Math.sin(th) * r;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath(); ctx.fill();
      };
      key(cx0, cy0 - K - g, 'up', false);
      key(cx0 - K - g, cy0, 'left', false);
      key(cx0, cy0, 'down', ease > 0.25);
      key(cx0 + K + g, cy0, 'right', false);
      ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = '#FFFFFF';
      ctx.fillText('Arrow keys steer. Down floods and sinks.', cx0, cy0 + K + 24);
      L.tutorBox = { x: cx0 - half, y: cy0 - K * 1.5 - g, w: half * 2,
                     h: (cy0 + K + 32) - (cy0 - K * 1.5 - g) };
    }
    ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }

  function drawChromeMobile(now) {
    /* A scrim instead of a band: the world runs behind the chrome, so the
       instruments need their own legibility rather than a wall of Ground. */
    const g = ctx.createLinearGradient(0, 0, 0, L.hudBot + 30);
    g.addColorStop(0, SCRIM(0.66));
    g.addColorStop(0.60, SCRIM(0.28));
    g.addColorStop(1, SCRIM(0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LW, L.hudBot + 30);

    /* Row 1: the controls are round house buttons across the top, the fleet's
       shape since 2026-09-16 (DESIGN-SYSTEM 4.2), drawn with the shared icons
       so they are the same ones every game shows.

       Fathom keeps the read-out and the sound switch up here rather than at
       the bottom, which the rule asks for (owner, 2026-09-20). Below
       L.chromeTop every pixel is the steering surface: a bare speaker in the
       bottom corner would sit exactly where a thumb lands to drag, and the
       read-out would sit under it. The top 54 px already refuse a drag.

       DROP CARGO does NOT go on this row. Three buttons plus a 130 px DROP
       CARGO plus the read-out measures ~364 px against 358 px of usable width
       on a 390 px phone, so it gets its own line under the instruments. */
    const cy = L.rowCy;
    ctx.textBaseline = 'middle';
    const D = UI.PILL.iconW;
    const items = [
      ['fleet', subGlyph],
      ['sound', (cx, cyy) => UI.drawIcon(ctx, 'sound', cx, cyy, { on: sfx ? sfx.isOn() : true })],
      ['prices', priceGlyph],
      ['rules', (cx, cyy) => UI.drawIcon(ctx, 'rules', cx, cyy)],
    ];
    /* The row spreads across what the read-out leaves it, not across the whole
       width: four buttons at the rule's 28 px gap plus the read-out measures
       366 px against 320, and the read-out would shrink into the last one. */
    ctx.font = '700 15px Inter, sans-serif';
    const forms = readoutForms();
    const roomRO = Math.min(ctx.measureText(forms[0]).width, (LW - PHONE_PAD * 2) * 0.34);
    const room = LW - PHONE_PAD * 2 - roomRO - 16;
    const gap = Math.max(4, Math.min(28, (room - items.length * D) / (items.length - 1)));
    let bx = PHONE_PAD;
    for (const [id, draw] of items) {
      const box = roundBtn(id, bx + D / 2, cy, draw);
      L.rowRight = box.x + box.w;
      bx += D + gap;
    }

    ctx.font = '700 15px Inter, sans-serif';
    const roomFor = LW - PHONE_PAD - (L.rowRight + 12);
    const ro = pickForm(forms, roomFor);
    const roW = ctx.measureText(ro).width;
    const hs = roW > roomFor ? Math.max(0.62, roomFor / roW) : 1;
    L.roFits = roW * hs <= roomFor + 0.5;
    ctx.save();
    ctx.translate(LW - PHONE_PAD, cy);
    ctx.scale(hs, hs);
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(ro, 0, 1);
    ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';

    // Row 2: two columns of instruments, floating on the water.
    const colW = Math.floor((LW - PHONE_PAD * 2 - 10) / 2);
    const airF = run.air / run.airMax(), battF = run.batt / run.battMax();
    const iy = L.instY;
    drawIndicators(PHONE_PAD, iy, colW, [
      ['AIR', airF, airF < LOW_FRAC ? C_ACCENT_TEXT : C_GREEN, Math.round(run.air) + ''],
      ['BATT', battF, battF < LOW_FRAC ? C_ACCENT_TEXT : C_SUN, Math.round(run.batt) + ''],
    ]);
    drawIndicators(LW - PHONE_PAD - colW, iy, colW, [
      ['CARGO', run.cargoKg / run.cargoMax(), C_ACCENT_TEXT,
       Math.round(run.cargoKg) + '/' + run.cargoMax()],
      ['HULL', 'pips', run.hull <= TUNE.hullPips * LOW_FRAC ? C_ACCENT_TEXT : C_BRAND,
       Math.ceil(run.hull)],
    ]);

    // Row 3: the one destructive verb, on its own line and nowhere near the
    // bottom edge where a thumb rests to drag.
    ctx.font = '700 ' + UI.PILL.font + 'px Inter, sans-serif';
    const jcy = iy + 62 + 26;
    L.jettison = { cx: LW / 2, cy: jcy };
    jettisonPill(LW / 2, jcy);

    drawDepthGauge();
    drawTooHeavy(now);

    /* The stick. Removing the UP/DOWN buttons removed the only visible sign
       that the ocean is a control surface, so the anchor and knob are drawn
       while a thumb is down: a ring where the thumb landed, a knob where it
       has dragged to, and a brighter arc on the axis that is actually engaged.
       It exists only during the drag, so nothing sits over the world at rest. */
    if (dragAnchor && dragNow) {
      const dx = dragNow.x - dragAnchor.x, dy = dragNow.y - dragAnchor.y;
      const R = DRAG_RANGE * 0.72;
      const d = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, d / R);
      const kx = dragAnchor.x + (dx / d) * R * k;
      const ky = dragAnchor.y + (dy / d) * R * k;

      ctx.save();
      ctx.beginPath(); ctx.arc(dragAnchor.x, dragAnchor.y, R, 0, Math.PI * 2);
      ctx.strokeStyle = TINT(0.22); ctx.lineWidth = 2; ctx.stroke();

      // the engaged axis, so the player can see WHY the sub is doing that
      if (joyVert !== 0) {
        ctx.beginPath();
        ctx.arc(dragAnchor.x, dragAnchor.y, R,
                joyVert > 0 ? Math.PI * 0.25 : Math.PI * 1.25,
                joyVert > 0 ? Math.PI * 0.75 : Math.PI * 1.75);
        ctx.strokeStyle = TINT(0.6); ctx.lineWidth = 3; ctx.stroke();
      }
      if (joyVec !== 0) {
        const a = joyVec > 0 ? 0 : Math.PI;
        ctx.beginPath();
        ctx.arc(dragAnchor.x, dragAnchor.y, R, a - Math.PI * 0.22, a + Math.PI * 0.22);
        ctx.strokeStyle = TINT(0.6); ctx.lineWidth = 3; ctx.stroke();
      }

      ctx.beginPath(); ctx.arc(kx, ky, 15, 0, Math.PI * 2);
      ctx.fillStyle = TINT(0.16); ctx.fill();
      ctx.strokeStyle = TINT(0.75); ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
    }
  }

  /* THE DEPTH GAUGE (owner's drawing, 2026-09-20). Depth left the read-out
     line and became a rule down the right edge: the whole dive at a glance,
     with the boat's own dot on it and the number beside it. The faint ticks
     are the four regions, so the scale means something rather than being a
     line with a dot on it.

     It is drawn, never tappable: the phone steers by dragging anywhere, and a
     control at that edge would eat the gesture. */
  function drawDepthGauge() {
    const phone = MODE === 'mobile';
    const x = LW - (phone ? PHONE_PAD : SIDE_PAD);
    const top = (phone ? L.hudBot : L.instY + 116) + 16;
    const bot = LH - (phone ? 30 : 56);
    if (bot - top < 80) { L.gauge = null; return; }
    const depthM = TUNE.ROWS * TUNE.TILE;
    const at = (m) => top + (bot - top) * Math.max(0, Math.min(1, m / depthM));

    ctx.save();
    ctx.strokeStyle = TINT(0.22); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 0.5, top); ctx.lineTo(x + 0.5, bot); ctx.stroke();
    ctx.strokeStyle = TINT(0.16); ctx.lineWidth = 1;
    for (const row of TUNE.regionRows) {
      const y = at(row * TUNE.TILE);
      ctx.beginPath(); ctx.moveTo(x - 5.5, y + 0.5); ctx.lineTo(x + 0.5, y + 0.5); ctx.stroke();
    }
    const dy = at(Math.max(0, run.y));
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath(); ctx.arc(x + 0.5, dy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = SCRIM(0.55); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(x + 0.5, dy, 5, 0, Math.PI * 2); ctx.stroke();
    const label = Math.round(run.y) + ' m';
    ctx.font = '700 14px Inter, sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    const lw = ctx.measureText(label).width;
    ctx.fillStyle = SCRIM(0.6);
    ctx.beginPath(); UI.roundRectPath(ctx, x - 13 - lw - 9, dy - 11, lw + 18, 22, 11); ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(label, x - 13, dy + 1);
    ctx.restore();
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    L.gauge = { x, top, bot, dotY: dy, labelLeft: x - 13 - lw - 9 };
  }

  function drawChromeDesktop(now) {
    /* The phone's shape, on the big frame (owner, 2026-09-20): round house
       buttons at the top left on a scrim, the instruments hanging under them,
       the read-out at the bottom left. The 56 px band of Ground is gone, so
       the water runs behind all of it and the frame is all world.

       Order follows the fleet rule: the way out of the dive first, then the
       sound switch, then the game's own, with the rules last. */
    const g = ctx.createLinearGradient(0, 0, 0, L.instY + 120);
    g.addColorStop(0, SCRIM(0.58));
    g.addColorStop(0.55, SCRIM(0.24));
    g.addColorStop(1, SCRIM(0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, LW, L.instY + 120);

    const cy = L.rowCy, D = UI.PILL.iconW;
    const items = [
      ['fleet', subGlyph],
      ['sound', (cx, cyy) => UI.drawIcon(ctx, 'sound', cx, cyy, { on: sfx ? sfx.isOn() : true })],
      ['prices', priceGlyph],
      ['rules', (cx, cyy) => UI.drawIcon(ctx, 'rules', cx, cyy)],
    ];
    let bx = SIDE_PAD;
    for (const [id, draw] of items) {
      const box = roundBtn(id, bx + D / 2, cy, draw);
      L.rowRight = box.x + box.w;
      bx += D + UI.PILL.gap;
    }

    // Floating instruments on the water, under the row: air, battery and hull
    // left, cargo right. The rest of the frame is world.
    const o = L.ocean;
    drawIndicators(SIDE_PAD, L.instY, 216, [
      ['AIR', run.air / run.airMax(), run.air / run.airMax() < 0.25 ? C_ACCENT_TEXT : C_GREEN,
       Math.round(run.air) + ''],
      ['BATT', run.batt / run.battMax(), C_SUN, Math.round(run.batt) + ''],
      ['HULL', 'pips', run.hull <= 2 ? C_ACCENT_TEXT : C_BRAND, Math.ceil(run.hull)],
    ]);
    drawIndicators(LW - SIDE_PAD - 216, L.instY, 216, [
      ['CARGO', run.cargoKg / run.cargoMax(), C_ACCENT_TEXT,
       Math.round(run.cargoKg) + ' / ' + run.cargoMax() + ' kg'],
    ]);
    jettisonPill(L.jettison.cx, L.jettison.cy);

    /* The bank sits at the top right, on the buttons' line, where the phone
       keeps it. Depth is not here any more: it is the gauge down the right
       edge (owner's drawing, 2026-09-20), so the bottom left is water again. */
    ctx.font = '700 16px Inter, sans-serif';
    const ro = pickForm([fmtMoney(run.money), fmtShortMoney(run.money)],
                        LW - SIDE_PAD - (L.rowRight + 16));
    const roW = ctx.measureText(ro).width;
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillText(ro, LW - SIDE_PAD, L.rowCy + 1);
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    L.deskRead = { x: LW - SIDE_PAD - roW, y: L.rowCy - 10, w: roW, h: 20 };
    L.roFits = L.rowRight + 16 <= LW - SIDE_PAD - roW;

    drawDepthGauge();
    drawTooHeavy(now);
  }

  /* ============================================================
     RENDER: CARDS
     The standard modal: 470 x 420 max, three zones, only the body
     scrolls, the type never shrinks and the CTA never moves.
     ============================================================ */
  function cardBox(maxH) {
    const pw = Math.min(LW - 56, 470);
    const ph = Math.min(LH - 20, maxH || 420);
    const px = Math.round((LW - pw) / 2);
    const py = Math.max(10, Math.round((LH - ph) / 2));
    return { pw, ph, px, py };
  }
  const HEAD_H = 154, FOOT_H = 98;

  function rulesCopy() {
    const move = MODE === 'desktop'
      ? 'Arrow keys steer: down floods and sinks, up blows and lifts, left and right thrust. Let go and the sub hovers where it is. WASD works too.'
      : 'Hold a thumb anywhere and drag: down floods and sinks, up blows and lifts, sideways thrusts. Let go and the sub hovers where it is.';
    const dig = MODE === 'desktop'
      ? 'Lean into rock and the drill eats it: down for the floor, left or right for a wall, up for the ceiling.'
      : 'Drag into rock and the drill eats it: down for the floor, sideways for a wall.';
    return [
      move,
      dig,
      'Metal goes straight into the hold, and metal is weight. Only light things rise. The deeper you dig, the more it is worth.',
      'TOO HEAVY means the hold outweighs the hull. ' +
        (MODE === 'desktop' ? 'J' : 'DROP CARGO') + ' sheds the heaviest piece, always.',
      'Your lamp is the only map. The way home is the shaft you remember digging.',
      'Surface to bank, refill and repair. Run out of air and you lose the haul, never the bank or the mine.',
    ];
  }

  /* ---------- THE LOOPING DEMO ----------
     "Only light things rise" is not guessable from a still, so the card
     carries the whole loop in eight seconds and no words: dig down, drill
     ore, TOO HEAVY, drop, float home. */
  const DEMO_LOOP = 8.0;
  function drawDemo(bx, by, bw, bh, t) {
    const loop = t % DEMO_LOOP;
    const COLS_D = Math.max(7, Math.floor(bw / 30));
    const s = Math.min(bh / 4.2, bw / COLS_D);
    const gw = COLS_D * s;
    const ox = bx + (bw - gw) / 2, oy = by + (bh - s * 4.2) / 2;
    const mid = Math.floor(COLS_D / 2);

    ctx.save();
    ctx.beginPath(); ctx.rect(bx, by, bw, bh); ctx.clip();
    // Water above, clay below: rows 0 (water) then 1..3 (clay).
    ctx.fillStyle = '#0B2233';
    ctx.fillRect(ox, oy, gw, s * 4.2);

    // How much of the shaft has been dug, by phase.
    const dugTo = loop < 0.55 ? 0 : loop < 1.25 ? 1 : loop < 2.1 ? 2 : 3;
    const oreTaken = loop >= 2.1;
    const dropped = loop >= 5.2;

    for (let r = 1; r <= 3; r++) {
      for (let c = 0; c < COLS_D; c++) {
        const isShaft = c === mid && r <= dugTo;
        if (isShaft) continue;
        const px = ox + c * s, py = oy + s + (r - 1) * s;
        const h1 = hsh(c, r + 40);
        const isOre = (c === mid && r === 3);
        const pal = CLAY[0];
        const col = isOre ? pal.rock : (r === 1 ? pal.silt : pal.rock);
        const gg = ctx.createLinearGradient(0, py, 0, py + s);
        gg.addColorStop(0, col[0]); gg.addColorStop(1, col[1]);
        ctx.fillStyle = gg;
        ctx.beginPath(); UI.roundRectPath(ctx, px - 0.4, py - 0.4, s + 0.8, s + 0.8, s * (0.15 + h1 * 0.1));
        ctx.fill();
        if (isOre && !oreTaken) {
          const im = pickSprite('iron', 2);
          const oh = s * 0.66;
          if (im) ctx.drawImage(im, px + (s - oh * (im.width / im.height)) / 2, py + s - oh - s * 0.1,
                                oh * (im.width / im.height), oh);
          else { ctx.fillStyle = '#C98A5A'; ctx.beginPath(); ctx.arc(px + s / 2, py + s * 0.55, s * 0.2, 0, Math.PI * 2); ctx.fill(); }
        }
      }
    }
    // The surface line.
    ctx.strokeStyle = TINT(0.4); ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(ox, oy + s * 0.28); ctx.lineTo(ox + gw, oy + s * 0.28); ctx.stroke();

    // Where the sub is, by phase.
    let subR = 0.35;                                       // in rows below the top
    if (loop < 2.1) subR = 0.35 + (loop / 2.1) * 2.9;      // digging down
    else if (loop < 5.2) subR = 3.25 + Math.sin(loop * 5) * 0.06;   // straining, going nowhere
    else if (loop < 6.0) subR = 3.25;                      // the drop
    else subR = 3.25 - ((loop - 6.0) / 2.0) * 3.1;         // floating home
    const sxp = ox + mid * s + s / 2, syp = oy + s * 0.5 + subR * s;

    // The dropped chunk falls away.
    if (dropped && loop < 6.4) {
      const f = (loop - 5.2) / 1.2;
      const im = pickSprite('iron', 2);
      const oh = s * 0.5;
      ctx.globalAlpha = Math.max(0, 1 - f);
      if (im) ctx.drawImage(im, sxp - oh * (im.width / im.height) / 2, syp + s * 0.3 + f * s * 0.8,
                            oh * (im.width / im.height), oh);
      ctx.globalAlpha = 1;
    }

    const im = SUBIMGS[curSub];
    const Wp = s;                                   // one block, as in the game
    const Hp = Wp * ((im && im._ok) ? im.height / im.width : 0.811);
    if (im && im._ok) ctx.drawImage(im, sxp - Wp / 2, syp - Hp / 2, Wp, Hp);
    else { ctx.fillStyle = '#F0C255'; ctx.beginPath(); ctx.ellipse(sxp, syp, Wp * 0.45, Hp * 0.4, 0, 0, Math.PI * 2); ctx.fill(); }

    // The cargo tag rides with the sub once the ore is aboard.
    if (oreTaken && !dropped) {
      ctx.font = '700 11px Inter, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lab = '+' + TUNE.ore.iron.kg + ' kg';   // the piece it carries, by weight
      const w = ctx.measureText(lab).width + 12;
      ctx.fillStyle = SCRIM(0.7);
      ctx.beginPath(); UI.roundRectPath(ctx, sxp - w / 2, syp - Hp / 2 - 17, w, 15, 7.5); ctx.fill();
      ctx.fillStyle = C_ACCENT_TEXT;
      ctx.fillText(lab, sxp, syp - Hp / 2 - 9);
    }
    // TOO HEAVY, exactly as the game says it.
    if (loop >= 2.6 && loop < 5.2) {
      ctx.font = '800 11px Inter, sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const lab = 'TOO HEAVY';
      const w = ctx.measureText(lab).width + 18;
      const bxx = ox + gw / 2 - w / 2, byy = by + 6;
      ctx.fillStyle = SCRIM(0.85);
      ctx.beginPath(); UI.roundRectPath(ctx, bxx, byy, w, 19, 9.5); ctx.fill();
      ctx.strokeStyle = 'rgba(255,107,92,' + (0.6 + 0.4 * Math.sin(loop * 7)).toFixed(2) + ')';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); UI.roundRectPath(ctx, bxx, byy, w, 19, 9.5); ctx.stroke();
      ctx.fillStyle = C_ACCENT_TEXT;
      ctx.fillText(lab, ox + gw / 2, byy + 10);
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.restore();
  }

  /* The demo never exceeds the body it lives in, so at the 480 x 360 embed
     minimum it shrinks to fit rather than being clipped in half. The rules
     below it still scroll — that is the design, not a fault. */
  const DEMO_H = 100;
  let rulesContentH = 0, lastDemoH = DEMO_H, lastLinkH = 0;
  function drawRulesCard(now) {
    const { pw, ph, px, py } = cardBox();
    ctx.fillStyle = SCRIM(0.88); ctx.fillRect(0, 0, LW, LH);
    ctx.fillStyle = C_SURFACE;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.fill();
    ctx.strokeStyle = TINT(0.12); ctx.lineWidth = 1;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.stroke();
    const cx = px + pw / 2;
    // Header.
    /* Header, fitted. The lede overflowed the card by 16 px a side at 320 px
       wide and 4 px at 344 — both real phones. HEAD_H is fixed, so wrapping
       would push into the scrolling body; the lede shrinks instead. The body
       below still never shrinks, which is the rule that matters. */
    const headW = pw - 44;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFFFFF';
    let hts = 40;
    do { ctx.font = '800 ' + hts + 'px Inter, sans-serif'; hts -= 2; }
    while (ctx.measureText('FATHOM').width > headW && hts >= 26);
    ctx.fillText('FATHOM', cx, py + 34 + 32);

    ctx.fillStyle = INK82;
    const lede = 'Dig anywhere. Only light things rise.';
    let lts = 17;
    do { ctx.font = '600 ' + lts + 'px Inter, sans-serif'; lts -= 1; }
    while (ctx.measureText(lede).width > headW && lts >= 13);
    ctx.fillText(lede, cx, py + 34 + 70);
    // Body: clipped viewport, scrolls.
    const bodyY = py + HEAD_H;
    const bodyH = ph - HEAD_H - FOOT_H;
    hit.rulesBody = { x: px, y: bodyY, w: pw, h: bodyH };
    ctx.save();
    ctx.beginPath(); ctx.rect(px, bodyY, pw, bodyH); ctx.clip();
    const rules = rulesCopy();
    const wrapW = pw - 100;
    /* The demo yields a line of copy before it takes the rest. A body that
       is nothing but demo reads as a card with no rules in it; one visible
       line of rule 1 is what says "there is more below". */
    /* The guide link comes first, so it is counted before the demo takes its
       share. Where even the smallest demo leaves no line of rule 1 under the
       link (a short landscape body), shrinking it buys nothing, so it keeps
       the size it had without the link. */
    const linkH = guideLink() ? ZAM_GUIDE.ROW + ZAM_GUIDE.GAP : 0;
    lastLinkH = linkH;
    const demoRoom = bodyH - 38 - linkH;
    const demoH = Math.max(44, Math.min(DEMO_H, demoRoom >= 44 ? demoRoom : bodyH - 38));
    lastDemoH = demoH;
    ctx.font = '500 16px Inter, sans-serif';
    let contentH = linkH + demoH + 16;
    const rowsWrapped = rules.map(r => {
      const lines = wrapText(r, wrapW);
      contentH += lines.length * 22 + 13;
      return lines;
    });
    contentH -= 13;
    rulesContentH = contentH;
    const scrollMax = Math.max(0, contentH - bodyH);
    rulesScroll = Math.max(0, Math.min(scrollMax, rulesScroll));
    let ry = bodyY - rulesScroll + 2;
    guideBox = null;
    if (linkH) { guideBox = ZAM_GUIDE.drawLink(ctx, cx, ry, { top: bodyY, bottom: bodyY + bodyH }); ry += linkH; }
    // The demo rides at the top of the scroll region, as content.
    drawDemo(px + 24, ry, pw - 48, demoH, now / 1000);
    ry += demoH + 16;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    for (let i = 0; i < rules.length; i++) {
      const lines = rowsWrapped[i];
      ctx.fillStyle = C_ACCENT_TEXT;
      ctx.beginPath(); ctx.arc(px + 43, ry + 11, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C_BG; ctx.font = '800 14px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), px + 43, ry + 12);
      ctx.textAlign = 'left';
      ctx.fillStyle = INK90; ctx.font = '500 16px Inter, sans-serif';
      for (let li = 0; li < lines.length; li++) ctx.fillText(lines[li], px + 66, ry + 11 + li * 22);
      ry += lines.length * 22 + 13;
    }
    ctx.restore();
    // Edge fades where there is more content. No scrollbar, no arrows.
    if (rulesScroll > 2) {
      const fg = ctx.createLinearGradient(0, bodyY, 0, bodyY + 20);
      fg.addColorStop(0, C_SURFACE); fg.addColorStop(1, 'rgba(19,31,54,0)');
      ctx.fillStyle = fg; ctx.fillRect(px + 2, bodyY, pw - 4, 20);
    }
    if (rulesScroll < scrollMax - 2) {
      const fg = ctx.createLinearGradient(0, bodyY + bodyH - 20, 0, bodyY + bodyH);
      fg.addColorStop(0, 'rgba(19,31,54,0)'); fg.addColorStop(1, C_SURFACE);
      ctx.fillStyle = fg; ctx.fillRect(px + 2, bodyY + bodyH - 20, pw - 4, 20);
    }
    // Footer.
    ctx.textAlign = 'center';
    hit.cta = UI.drawCTA(ctx, 'DIVE', cx, py + ph - FOOT_H + 16 + 25, C_ACCENT);
    /* Under the card: a fresh ocean. In a short frame (the 480x360 embed
       minimum) there is no room below the card and it would sit on the CTA,
       so it hides instead. The controls toggle used to live here too; there
       is one mobile control now, so there is nothing to toggle. */
    ctx.textBaseline = 'middle';
    const underY = py + ph + 30;
    if (MODE === 'mobile' && LH - (py + ph) >= 58) {
      const oc = oceanArmed ? 'LOSE THIS MINE?' : 'NEW OCEAN';
      hit.newOcean = UI.drawPill(ctx, oc, LW / 2, underY);
    } else if (MODE === 'desktop' && LH - (py + ph) >= 58) {
      hit.newOcean = UI.drawPill(ctx, oceanArmed ? 'LOSE THIS MINE?' : 'NEW OCEAN', LW / 2, underY);
    } else {
      hit.newOcean = null;
    }
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }

  /* THE RECEIPT.
     ------------------------------------------------------------------
     Surfacing used to report one number. What a player actually wants to
     know is what they were carrying and what each piece fetched — the run
     read back to them, itemised, with its own art beside each line so the
     thing on the card is the thing they dug out of the wall.

     Rows shrink to fit rather than the card growing: it is the one card
     whose length is set by play, and a seven-mineral haul must not push
     DIVE AGAIN off the bottom. Measured by receiptFit(). */
  /* The price card. Same box, header and footer as the rules; the body is a
     row per mineral with its own art beside it, and it scrolls. */
  function drawPricesCard() {
    const { pw, ph, px, py } = cardBox();
    ctx.fillStyle = SCRIM(0.88); ctx.fillRect(0, 0, LW, LH);
    ctx.fillStyle = C_SURFACE;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.fill();
    ctx.strokeStyle = TINT(0.12); ctx.lineWidth = 1;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.stroke();
    const cx = px + pw / 2;

    /* No title (owner, 2026-09-20): the card is a table and the columns say
       what it is. The header is one row of column names, which buys the rows
       their breathing room back. */
    const HEAD = 62;
    const xIcon0 = px + 26, icon = 28;
    const xName = xIcon0 + icon + 12, xRight = px + pw - 26;
    const rows0 = priceRows();

    /* Three columns, laid out from their own widest cell right to left rather
       than from guessed offsets, which is how the first draft ran the piece
       value straight through the rate. What a piece weighs is on the receipt
       after every dive; here the question is what a kilo is worth and how
       deep it lies (owner, 2026-09-20). */
    const GAP = 26;
    const widest = (f, fn) => { ctx.font = f; return Math.max(...rows0.map(r => ctx.measureText(fn(r)).width)); };
    const wRate = Math.max(widest('700 16px Inter, sans-serif', r => fmtRate(r.rate)),
                           (ctx.font = '700 12px Inter, sans-serif',
                            Math.max(ctx.measureText('PER KG').width, ctx.measureText('PER CARAT').width)));
    const wDepth = Math.max(widest('500 15px Inter, sans-serif', r => r.depth),
                            (ctx.font = '700 12px Inter, sans-serif', ctx.measureText('DEPTH').width));
    const wName = (ctx.font = '600 16px Inter, sans-serif',
                   Math.max(...rows0.map(r => ctx.measureText(nameCell(r, true)).width)));

    const xPer = xRight;                                   // right edges
    const xDepth = xPer - wRate - GAP;
    /* A phone's card is 319 px wide and the three columns want 350, so there
       the depth goes under the name instead of beside it. Nothing is dropped
       and nothing is shrunk; the row is simply two lines deep. */
    const stacked = xName + wName + 16 > xDepth - wDepth;

    ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = '700 12px Inter, sans-serif'; ctx.fillStyle = INK72;
    const hy = py + 40;
    ctx.fillText('MINERAL', xName, hy);
    ctx.textAlign = 'right';
    if (!stacked) ctx.fillText('DEPTH', xDepth, hy);
    ctx.fillText('PER KG', xPer, hy);
    ctx.strokeStyle = TINT(0.12); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + 26, hy + 16.5); ctx.lineTo(xRight, hy + 16.5); ctx.stroke();

    const bodyY = py + HEAD, bodyH = ph - HEAD - FOOT_H;
    hit.pricesBody = { x: px, y: bodyY, w: pw, h: bodyH };
    const rows = rows0;
    const ROW_H = 46, SECTION_H = 38;
    const contentH = rows.length * ROW_H + SECTION_H + 8;
    const scrollMax = Math.max(0, contentH - bodyH);
    pricesScroll = Math.max(0, Math.min(scrollMax, pricesScroll));

    ctx.save();
    ctx.beginPath(); ctx.rect(px, bodyY, pw, bodyH); ctx.clip();
    let ry = bodyY - pricesScroll + ROW_H / 2;
    let sectioned = false;
    let gapName = Infinity, gapLine = Infinity, shortened = 0;   // for pricesFit
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      /* The stones start their own section, because they are priced in their
         own unit. One head, not a unit repeated on every line. */
      if (r.gem && !sectioned) {
        sectioned = true;
        ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
        ctx.font = '700 12px Inter, sans-serif'; ctx.fillStyle = INK72;
        ctx.fillText('STONES', xName, ry + 2);
        ctx.textAlign = 'right';
        ctx.fillText('PER CARAT', xPer, ry + 2);
        ctx.strokeStyle = TINT(0.12); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(xName, ry + 18.5); ctx.lineTo(xRight, ry + 18.5); ctx.stroke();
        ry += SECTION_H;
      }
      const im = r.gem ? ((GEM_ART[r.key] || {})._ok ? GEM_ART[r.key] : null) : pickSprite(r.key, 0);
      if (im) {
        const iw = icon * (im.width / im.height);
        ctx.drawImage(im, xIcon0 + (icon - iw) / 2, ry - icon / 2, iw, icon);
      } else {
        ctx.fillStyle = r.gem ? C_SUN : TINT(0.35);
        ctx.beginPath(); ctx.arc(xIcon0 + icon / 2, ry, icon * 0.34, 0, Math.PI * 2); ctx.fill();
      }
      ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      /* Stacked, both lines of a row share its height with the price, so each
         is measured against the row's own price and shortens when it would
         run into it (DESIGN-SYSTEM 10.3). On a 320-wide phone
         "5 ct  ·  708-860 m" met "$ 1 200" and ran under it. */
      ctx.font = '700 16px Inter, sans-serif';
      const rateLeft = xPer - ctx.measureText(fmtRate(r.rate)).width;
      const fits = (s) => xName + ctx.measureText(s).width + 12 <= rateLeft;
      const pick = (forms) => {
        const s = forms.find(fits) || forms[forms.length - 1];
        if (s !== forms[0]) shortened++;
        return s;
      };
      ctx.font = '600 16px Inter, sans-serif';
      ctx.fillStyle = r.gem ? C_SUN : INK90;
      // An ore's shorter form is the metal alone ("Neodymium").
      const name = !stacked ? nameCell(r, true)
        : pick(r.gem ? [nameCell(r, false)] : [nameCell(r, false), mineralName(r.key, true)]);
      ctx.fillText(name, xName, stacked ? ry - 9 : ry);
      if (stacked) gapName = Math.min(gapName, rateLeft - xName - ctx.measureText(name).width);
      ctx.font = '500 15px Inter, sans-serif'; ctx.fillStyle = INK72;
      // Stacked, a stone's line leads with its size: what a carat costs means
      // little until you know how many carats one stone is. The size is the
      // last thing to go.
      if (stacked) {
        const line = pick(r.gem ? [r.size + '  ·  ' + r.depth, r.size + ' · ' + r.depth, r.depth] : [r.depth]);
        ctx.fillText(line, xName, ry + 11);
        gapLine = Math.min(gapLine, rateLeft - xName - ctx.measureText(line).width);
      }
      else { ctx.textAlign = 'right'; ctx.fillText(r.depth, xDepth, ry); }
      ctx.textAlign = 'right';
      ctx.font = '700 16px Inter, sans-serif'; ctx.fillStyle = INK90;
      ctx.fillText(fmtRate(r.rate), xPer, ry);
      if (i < rows.length - 1) {
        ctx.strokeStyle = TINT(0.07); ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(xName, ry + ROW_H / 2 - 0.5); ctx.lineTo(xRight, ry + ROW_H / 2 - 0.5); ctx.stroke();
      }
      ry += ROW_H;
    }
    ctx.restore();
    ctx.textAlign = 'left';

    // The same edge fades the rules card uses, so "there is more" is visible.
    if (pricesScroll > 1) {
      const tg = ctx.createLinearGradient(0, bodyY, 0, bodyY + 20);
      tg.addColorStop(0, C_SURFACE); tg.addColorStop(1, 'rgba(19,31,54,0)');
      ctx.fillStyle = tg; ctx.fillRect(px + 2, bodyY, pw - 4, 20);
    }
    if (pricesScroll < scrollMax - 1) {
      const fg = ctx.createLinearGradient(0, bodyY + bodyH - 20, 0, bodyY + bodyH);
      fg.addColorStop(0, 'rgba(19,31,54,0)'); fg.addColorStop(1, C_SURFACE);
      ctx.fillStyle = fg; ctx.fillRect(px + 2, bodyY + bodyH - 20, pw - 4, 20);
    }

    ctx.textAlign = 'center';
    hit.cta = UI.drawCTA(ctx, 'DIVE', cx, py + ph - FOOT_H + 16 + 25, C_ACCENT);
    hit.newOcean = null;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    L.pricesFit = { rows: rows.length, contentH, bodyH: Math.round(bodyH),
                    scrollMax: Math.round(scrollMax), cardH: ph,
                    widths: { name: Math.round(wName), depth: Math.round(wDepth), rate: Math.round(wRate) },
                    stacked,
                    // Stacked: every drawn line against its own row's price.
                    gaps: stacked ? { name: Math.round(gapName), line: Math.round(gapLine) } : null,
                    shortened,
                    clear: stacked ? gapName >= 12 && gapLine >= 12
                                   : xName + wName + 12 <= xDepth - wDepth && xDepth + 12 <= xPer - wRate,
                    fits: py >= 0 && py + ph <= LH && bodyH > 40 };
  }

  function drawReceiptCard(d) {
    const items0 = (d.items || []);
    /* Height follows the receipt. A two-line haul in a 470 px card left ~200 px
       of empty between the last row and DIVE AGAIN; the CTA stays anchored to
       the bottom either way, so the card shrinks to the table instead of the
       table floating in it. */
    const wanted = 86 + (items0.length + (d.relic > 0 ? 1 : 0) + 2) * 26 + 20 + FOOT_H;
    const { pw, ph, px, py } = cardBox(Math.max(300, Math.min(470, Math.round(wanted))));
    ctx.fillStyle = SCRIM(0.86); ctx.fillRect(0, 0, LW, LH);
    ctx.fillStyle = C_SURFACE;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.fill();
    ctx.strokeStyle = TINT(0.12); ctx.lineWidth = 1;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.stroke();
    const cx = px + pw / 2;
    const items = (d.items || []).slice();
    const hasRelic = d.relic > 0;

    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFFFFF'; ctx.font = '800 30px Inter, sans-serif';
    ctx.fillText('HAUL BANKED', cx, py + 46);
    ctx.fillStyle = INK72; ctx.font = '600 14px Inter, sans-serif';
    ctx.fillText(Math.round(d.kg) + ' kg from ' + d.depth + '\u00A0m', cx, py + 68);

    // the space the table has to live in, between the head and the CTA
    const top = py + 86;
    const bot = py + ph - FOOT_H + 2;
    const lines = items.length + (hasRelic ? 1 : 0) + 2;      // + divider row + total
    /* Reserve 12 px before dividing. Fitting to the last pixel measured as a
       pass at 480x360 with 2 px to spare, which is one font metric away from
       drawing through DIVE AGAIN. */
    let rowH = Math.min(26, Math.floor((bot - top - 12) / Math.max(1, lines)));
    rowH = Math.max(13, rowH);   // 15 was the binding floor at 480x360, not the reserve
    const fs = Math.max(11, Math.min(15, rowH - 8));
    const icon = Math.min(rowH - 3, 20);

    const xIcon = px + 26, xName = px + 26 + icon + 9;
    const xQty = px + pw * 0.56, xEach = px + pw * 0.74, xTot = px + pw - 26;
    let y = top + rowH * 0.72;
    ctx.textBaseline = 'middle';

    for (const it of items) {
      const gem = TUNE.gem[it.type];
      const im = gem ? ((GEM_ART[it.type] || {})._ok ? GEM_ART[it.type] : null)
                     : pickSprite(it.type, 0);
      if (im) {
        const iw = icon * (im.width / im.height);
        ctx.drawImage(im, xIcon + (icon - iw) / 2, y - icon / 2, iw, icon);
      } else {
        ctx.fillStyle = gem ? C_SUN : TINT(0.35);
        ctx.beginPath(); ctx.arc(xIcon + icon / 2, y, icon * 0.34, 0, Math.PI * 2); ctx.fill();
      }
      ctx.font = '600 ' + fs + 'px Inter, sans-serif';
      ctx.fillStyle = gem ? C_SUN : INK90;
      ctx.textAlign = 'left';
      ctx.fillText(mineralName(it.type, !!gem), xName, y);
      ctx.fillStyle = INK72; ctx.textAlign = 'right';
      ctx.fillText('x' + it.n, xQty, y);
      ctx.fillText(fmtMoney(it.each), xEach, y);
      ctx.fillStyle = INK90; ctx.font = '700 ' + fs + 'px Inter, sans-serif';
      ctx.fillText(fmtMoney(it.val), xTot, y);
      y += rowH;
    }
    if (hasRelic) {
      ctx.font = '600 ' + fs + 'px Inter, sans-serif';
      ctx.fillStyle = C_SUN; ctx.textAlign = 'left';
      ctx.fillText('Salvage up the pipe', xName, y);
      ctx.textAlign = 'right'; ctx.font = '700 ' + fs + 'px Inter, sans-serif';
      ctx.fillText(fmtMoney(d.relic), xTot, y);
      y += rowH;
    }
    // the line, then the one number the player came up for
    const ry = y - rowH * 0.45;
    ctx.strokeStyle = TINT(0.16); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(px + 26, ry); ctx.lineTo(px + pw - 26, ry); ctx.stroke();
    y += rowH * 0.18;
    ctx.font = '800 ' + (fs + 3) + 'px Inter, sans-serif';
    ctx.fillStyle = '#FFFFFF'; ctx.textAlign = 'left';
    ctx.fillText('Total', xName, y);
    ctx.textAlign = 'right';
    ctx.fillText(fmtMoney(d.val + d.relic), xTot, y);
    y += rowH;
    ctx.font = '600 ' + fs + 'px Inter, sans-serif';
    ctx.fillStyle = INK72; ctx.textAlign = 'left';
    ctx.fillText('Bank total', xName, y);
    ctx.textAlign = 'right';
    ctx.fillText(fmtMoney(run.money), xTot, y);

    L.receiptFit = {
      rows: items.length, rowH, fontPx: fs,
      tableBottom: Math.round(y + rowH * 0.5),
      ctaTop: Math.round(py + ph - FOOT_H + 2),
      overflowPx: Math.round(Math.max(0, (y + rowH * 0.5) - (py + ph - FOOT_H + 2))),
    };
    ctx.textAlign = 'center';
    hit.cta = UI.drawCTA(ctx, 'DIVE AGAIN', cx, py + ph - FOOT_H + 16 + 25, C_ACCENT);
    hit.newOcean = null;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }

  /* The video offer's button: the house CTA with a video mark beside the
     words, the pair centred together. The mark is a play triangle in a chip,
     drawn and never an emoji; CrazyGames asks every rewarded offer to carry
     a video icon. White on the accent fill, like the label. */
  const VIDEO_MARK_W = 26, VIDEO_MARK_GAP = 10;
  function rewardCTA(label, cx, cy, w) {
    const box = UI.drawCTA(ctx, '', cx, cy, C_ACCENT, w);
    ctx.font = '700 ' + UI.CTA.font + 'px Inter, sans-serif';
    const lw = ctx.measureText(label).width;
    const x0 = cx - (VIDEO_MARK_W + VIDEO_MARK_GAP + lw) / 2;
    const my = box.y + box.h / 2 + 1;
    ctx.fillStyle = TINT(0.2);
    ctx.beginPath(); UI.roundRectPath(ctx, x0, my - 9, VIDEO_MARK_W, 18, 5); ctx.fill();
    const tx = x0 + VIDEO_MARK_W / 2, s = 6;
    ctx.fillStyle = UI.CTA.text;
    ctx.beginPath();
    ctx.moveTo(tx - s * 0.4, my - s * 0.62); ctx.lineTo(tx + s * 0.76, my); ctx.lineTo(tx - s * 0.4, my + s * 0.62);
    ctx.closePath(); ctx.fill();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillText(label, x0 + VIDEO_MARK_W + VIDEO_MARK_GAP, my);
    ctx.textAlign = 'center';
    return box;
  }

  function drawEndCard(title, subtitle, rows) {
    // A video offer stacks a second CTA above DIVE AGAIN, and the card grows by it.
    const offerShown = !!(offer && (offer.state === 'open' || offer.state === 'none'));
    const lift = offerShown ? UI.CTA.h + 12 : 0;
    const { pw, ph, px, py } = cardBox(420 + lift);
    ctx.fillStyle = SCRIM(0.82); ctx.fillRect(0, 0, LW, LH);
    ctx.fillStyle = C_SURFACE;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.fill();
    ctx.strokeStyle = TINT(0.12); ctx.lineWidth = 1;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.stroke();
    const cx = px + pw / 2;
    const innerW = pw - 48;
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';

    /* Nothing here used to be measured: title and subtitle were plain
       fillText calls at a fixed size, so a long one simply ran off both
       edges of the card. Every string on this card is now fitted. */
    ctx.fillStyle = '#FFFFFF';
    let ts = 40;
    do { ctx.font = '800 ' + ts + 'px Inter, sans-serif'; ts -= 2; }
    while (ctx.measureText(title).width > innerW && ts >= 24);
    ctx.fillText(title, cx, py + 34 + 32);

    ctx.fillStyle = INK82;
    let ss = 17, subLines;
    for (;;) {
      ctx.font = '600 ' + ss + 'px Inter, sans-serif';
      subLines = wrapText(subtitle, innerW);
      if (subLines.length <= 2 || ss <= 13) break;
      ss -= 1;
    }
    subLines.forEach((ln, i) => ctx.fillText(ln, cx, py + 34 + 70 + i * (ss + 4)));

    ctx.textBaseline = 'middle';
    let ry = py + HEAD_H + 18 + (subLines.length > 1 ? (subLines.length - 1) * (ss + 4) : 0);
    const ctaY = py + ph - FOOT_H + 16 + 25;
    const topY = (offerShown ? ctaY - lift : ctaY) - UI.CTA.h / 2;   // top of the button stack
    /* A short card gives up content before anything draws through a button:
       the rows close up to 22 px apart, then the last row (the reassurance)
       goes. Measured with the video offer up: at 30 px the rows reached the
       button on viewports under 425 px tall. */
    let list = rows, pitch = 30;
    const lastBottom = () => ry + (list.length - 1) * pitch + 10;
    const closeUp = () => { if (list.length > 1 && lastBottom() > topY - 8) pitch = Math.max(22, (topY - 18 - ry) / (list.length - 1)); };
    closeUp();
    if (list.length > 2 && lastBottom() > topY - 8) { list = list.slice(0, -1); pitch = 30; closeUp(); }
    for (const [k, v] of list) {
      // a long key and a long value must not meet in the middle
      let rs = 16;
      for (;;) {
        ctx.font = '500 ' + rs + 'px Inter, sans-serif';
        if (ctx.measureText(k).width + ctx.measureText(v).width + 24 <= pw - 112 || rs <= 12) break;
        rs -= 1;
      }
      ctx.fillStyle = INK72; ctx.textAlign = 'left';
      ctx.fillText(k, px + 56, ry);
      ctx.fillStyle = INK90; ctx.textAlign = 'right';
      ctx.fillText(v, px + pw - 56, ry);
      ry += pitch;
    }
    // The next thing to want: the cheapest boat you cannot afford yet.
    // Dropped, rather than drawn through a button, when the card is short.
    const next = FLEET.find((f, i) => !owned.includes(i) && f.price > run.money);
    if (next && ry + 6 + 9 <= topY - 8) {
      ctx.textAlign = 'center'; ctx.fillStyle = INK72; ctx.font = '500 15px Inter, sans-serif';
      ctx.fillText(next.name + ' · ' + fmtMoney(next.price - run.money) + ' to go', cx, ry + 6);
    }
    ctx.textAlign = 'center';
    if (offerShown) {
      /* Identical in size, font and colour: CrazyGames requires the way on
         without a video to look exactly like the video offer. */
      const w = Math.max(UI.ctaWidth(ctx, 'RECOVER HAUL') + VIDEO_MARK_W + VIDEO_MARK_GAP,
                         UI.ctaWidth(ctx, 'DIVE AGAIN'));
      if (offer.state === 'open') hit.reward = rewardCTA('RECOVER HAUL', cx, ctaY - lift, w);
      else {
        ctx.fillStyle = INK72; ctx.font = '500 16px Inter, sans-serif'; ctx.textBaseline = 'middle';
        ctx.fillText(videosOff ? 'Videos are not available yet' : 'No video to watch right now',
                     cx, ctaY - lift);
      }
      hit.cta = UI.drawCTA(ctx, 'DIVE AGAIN', cx, ctaY, C_ACCENT, w);
    } else {
      hit.cta = UI.drawCTA(ctx, 'DIVE AGAIN', cx, ctaY, C_ACCENT);
    }
    hit.newOcean = null;
    // For the fit check: the last row's text must clear the top of the buttons.
    const rowsBottom = ry - pitch + 10;
    L.endFit = { rowsBottom: Math.round(rowsBottom), buttonsTop: Math.round(topY),
                 overlapPx: Math.max(0, Math.round(rowsBottom - topY)), cardH: ph,
                 offer: offer ? offer.state : null, rewardBox: hit.reward, ctaBox: hit.cta,
                 rowsShown: list.length, pitch: Math.round(pitch) };
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }

  /* The fleet card: one boat at a time, Tailwind's stat-bar language, the
     model big enough to admire. CTA is contextual: DIVE for the boat you
     are in, SELECT for one you own, BUY for one you can afford. */
  function drawFleetCard() {
    const { pw, ph, px, py } = cardBox(478);
    ctx.fillStyle = SCRIM(0.88); ctx.fillRect(0, 0, LW, LH);
    ctx.fillStyle = C_SURFACE;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.fill();
    ctx.strokeStyle = TINT(0.12); ctx.lineWidth = 1;
    ctx.beginPath(); UI.roundRectPath(ctx, px, py, pw, ph, 22); ctx.stroke();
    const f = FLEET[fleetView];
    const cx = px + pw / 2;
    const compact = ph < 400;
    hit.fleetClose = { x: px + pw - 48, y: py + 8, w: 40, h: 40 };
    ctx.strokeStyle = INK72; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(px + pw - 34, py + 22); ctx.lineTo(px + pw - 22, py + 34);
    ctx.moveTo(px + pw - 22, py + 22); ctx.lineTo(px + pw - 34, py + 34);
    ctx.stroke();
    ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFFFFF'; ctx.font = '800 26px Inter, sans-serif';
    ctx.fillText(f.name.toUpperCase(), cx, py + 44);
    ctx.font = '600 13px Inter, sans-serif';
    const isCur = fleetView === curSub, isOwned = owned.includes(fleetView);
    if (isCur) { ctx.fillStyle = C_GREEN; ctx.fillText('ABOARD', cx, py + 66); }
    else if (isOwned) { ctx.fillStyle = INK72; ctx.fillText('IN YOUR DOCK', cx, py + 66); }
    else {
      ctx.fillStyle = run.money >= f.price ? C_SUN : C_ACCENT_TEXT;
      ctx.fillText(fmtMoney(f.price), cx, py + 66);
    }
    let yTop = py + 78;
    if (!compact) {
      const im = SUBIMGS[fleetView];
      if (im && im._ok) {
        const maxW = pw - 130, maxH = 96;
        const s = Math.min(maxW / im.width, maxH / im.height);
        const iw = im.width * s, ih = im.height * s;
        if (!isOwned) ctx.globalAlpha = 0.55;   // not yours yet: behind glass
        ctx.drawImage(im, cx - iw / 2, yTop + (maxH - ih) / 2, iw, ih);
        ctx.globalAlpha = 1;
      }
      hit.fleetPrev = { x: px + 6, y: yTop, w: 48, h: 96 };
      hit.fleetNext = { x: px + pw - 54, y: yTop, w: 48, h: 96 };
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = fleetView > 0 ? INK92 : UI.PILL.textDim;
      ctx.beginPath();
      ctx.moveTo(px + 36, yTop + 34); ctx.lineTo(px + 24, yTop + 48); ctx.lineTo(px + 36, yTop + 62);
      ctx.stroke();
      ctx.strokeStyle = fleetView < FLEET.length - 1 ? INK92 : UI.PILL.textDim;
      ctx.beginPath();
      ctx.moveTo(px + pw - 36, yTop + 34); ctx.lineTo(px + pw - 24, yTop + 48); ctx.lineTo(px + pw - 36, yTop + 62);
      ctx.stroke();
      yTop += 104;
      for (let i = 0; i < FLEET.length; i++) {
        const dx = cx + (i - (FLEET.length - 1) / 2) * 16;
        ctx.fillStyle = i === fleetView ? '#FFFFFF' : owned.includes(i) ? C_GREEN : TINT(0.25);
        ctx.beginPath(); ctx.arc(dx, yTop, i === fleetView ? 3.5 : 2.5, 0, Math.PI * 2); ctx.fill();
      }
      yTop += 12;
    } else {
      hit.fleetPrev = { x: px + 6, y: py + 20, w: 48, h: 60 };
      hit.fleetNext = { x: px + pw - 54, y: py + 20, w: 48, h: 60 };
      ctx.lineWidth = 2.5; ctx.strokeStyle = INK92;
      ctx.beginPath(); ctx.moveTo(px + 34, py + 36); ctx.lineTo(px + 24, py + 48); ctx.lineTo(px + 34, py + 60); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(px + pw - 34, py + 36); ctx.lineTo(px + pw - 24, py + 48); ctx.lineTo(px + pw - 34, py + 60); ctx.stroke();
    }
    /* The chart: six stats now, two to a row. DRILL is the new bar, and it
       is the one that opens hard rock at 3 — the fleet ladder is the region
       progression, so it gets the accent the others do not. */
    const entries = [['AIR', f.st.AIR], ['CARGO', f.st.CARGO], ['BATT', f.st.BATT],
                     ['SPEED', f.st.SPEED], ['LAMP', f.st.LAMP], ['DRILL', f.st.DRILL]];
    const ROW_H = 27;                         // was 24 — the rows were touching
    const colW = (pw - 96 - 18) / 2;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    entries.forEach(([label, v], i) => {
      const bx = px + 48 + (i % 2) * (colW + 18);
      const by = yTop + 14 + Math.floor(i / 2) * ROW_H;
      ctx.font = '700 10px Inter, sans-serif';
      ctx.fillStyle = INK72;
      ctx.fillText(label, bx, by);
      ctx.fillStyle = TINT(0.13);
      ctx.fillRect(bx, by + 5, colW, 5);
      ctx.fillStyle = label === 'DRILL' ? C_SUN : C_BRAND;
      ctx.fillRect(bx, by + 5, Math.max(3, colW * (v / 5)), 5);
    });
    yTop += 14 + 3 * ROW_H;

    /* The capability tag and the description are TWO different things. The tag
       used to REPLACE the blurb whenever DRILL reached 3, which silently ate
       the description on five of the nine boats — every boat worth buying said
       only "Cuts hard rock". They stack now, and the blurb WRAPS: it was a
       single fillText with no width, so the longer ones ran off the card.

       The type shrinks to fit the space left above the CTA. The CTA does not
       move, and it is never drawn through. */
    const hasTag = f.st.DRILL >= TUNE.hardNeedsDrill;
    const zoneTop = yTop + 4;
    const zoneBot = py + ph - FOOT_H + 6;
    const maxTextW = pw - 56;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';

    /* Fit in a fixed order, so the CTA is never drawn through on a short
       frame: shrink the type first, and only then give up the tag — the
       yellow DRILL bar above already says the same thing, so the tag is the
       redundant half. The description is what the player cannot get anywhere
       else, so it is the last thing to go, and it never does. */
    let fs = 13, tag = hasTag, lines, blurbTop, bottom;
    for (;;) {
      ctx.font = '500 ' + fs + 'px Inter, sans-serif';
      lines = wrapText(f.blurb, maxTextW);
      blurbTop = zoneTop + (tag ? 24 : 6);
      bottom = blurbTop + 8 + (lines.length - 1) * (fs + 4) + fs / 2;
      if (bottom <= zoneBot) break;
      if (fs > 11) { fs -= 1; continue; }
      if (tag) { tag = false; continue; }
      break;
    }
    if (tag) {
      ctx.font = '700 12px Inter, sans-serif';
      ctx.fillStyle = C_SUN;
      ctx.fillText('Cuts hard rock', cx, zoneTop + 8);
    }
    ctx.font = '500 ' + fs + 'px Inter, sans-serif';
    ctx.fillStyle = INK72;
    lines.forEach((ln, i) => ctx.fillText(ln, cx, blurbTop + 8 + i * (fs + 4)));
    L.fleetFit = {
      tagWanted: hasTag, tagShown: tag, fontPx: fs, lines: lines.length,
      textBottom: Math.round(bottom), ctaTop: Math.round(zoneBot),
      widest: Math.round(Math.max(...lines.map(l => ctx.measureText(l).width))),
      maxTextW: Math.round(maxTextW),
    };
    const label = isCur ? 'DIVE' : isOwned ? 'SELECT'
      : run.money >= f.price ? 'BUY · ' + fmtMoney(f.price)
      : 'NEED ' + fmtMoney(f.price - run.money) + ' MORE';
    hit.cta = UI.drawCTA(ctx, label, cx, py + ph - FOOT_H + 16 + 25, C_ACCENT);
    hit.newOcean = null;
    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }

  const wrapCache = new Map();
  function wrapText(text, width) {
    /* The font MUST be part of the key. It was not, so a caller that wrapped
       the same string at two sizes — which the fleet card's shrink-to-fit now
       does — got the first size's line breaks back for the second. */
    const key = text + '|' + width + '|' + ctx.font;
    if (wrapCache.has(key)) return wrapCache.get(key);
    const words = text.split(' ');
    const lines = [];
    let line = '';
    for (const wd of words) {
      const probe = line ? line + ' ' + wd : wd;
      if (ctx.measureText(probe).width > width && line) { lines.push(line); line = wd; }
      else line = probe;
    }
    if (line) lines.push(line);
    wrapCache.set(key, lines);
    return lines;
  }

  // ---------- RENDER ----------
  // The first row of a failed dive's card, which a finished video rewrites.
  function haulRow() {
    return offer && offer.state === 'won'
      ? ['Haul recovered', fmtMoney(offer.val) + ' · banked']
      : ['Haul lost', fmtMoney(cardData.lostVal) + ' · ' + cardData.lostKg + ' kg'];
  }

  function render(now) {
    ctx.clearRect(0, 0, LW, LH);
    // The Portal wash: the one canvas floor, centre 32% width on the top edge.
    const bg = ctx.createRadialGradient(LW * 0.32, 0, 0, LW * 0.32, 0, LW * 1.1);
    bg.addColorStop(0, C_RAISED); bg.addColorStop(0.6, C_SURFACE); bg.addColorStop(1, C_BG);
    ctx.fillStyle = bg; ctx.fillRect(0, 0, LW, LH);

    drawWorld(now);
    drawTutor(now);
    if (MODE === 'mobile') drawChromeMobile(now); else drawChromeDesktop(now);
    drawWarnings(now);

    // Low-air vignette: the warning is ambient before it is terminal.
    if (!card && run.air < 25 && run.y > TUNE.surfaceY) {
      const a = (1 - run.air / 25) * 0.45;
      const vg = ctx.createRadialGradient(LW / 2, LH / 2, LH * 0.3, LW / 2, LH / 2, LH * 0.75);
      vg.addColorStop(0, 'rgba(10,4,4,0)'); vg.addColorStop(1, 'rgba(30,4,4,' + a.toFixed(2) + ')');
      ctx.fillStyle = vg; ctx.fillRect(0, 0, LW, LH);
    }

    hit.cta = null; hit.reward = null;
    if (card === 'rules') drawRulesCard(now);
    else if (card === 'prices') drawPricesCard();
    else if (card === 'fleet') drawFleetCard();
    else if (card === 'banked' && cardData) {
      drawReceiptCard(cardData);
    } else if (card === 'blackout' && cardData) {
      drawEndCard('BLACKOUT', 'The tank ran dry at ' + cardData.depth + '\u00A0m',
        [haulRow(),
         ['Banked money', fmtMoney(run.money) + ' · safe'],
         ['Your mine', 'still there']]);
    } else if (card === 'breach' && cardData) {
      drawEndCard('HULL BREACH', 'The pressure found a way in at ' + cardData.depth + '\u00A0m',
        [haulRow(),
         ['Banked money', fmtMoney(run.money) + ' · safe'],
         ['Your mine', 'still there']]);
    } else if (card === 'stranded' && cardData) {
      /* Named for the cause, not the symptom: the player needs to know it was
         the battery, and that the battery is what buys the way back. */
      drawEndCard('BATTERY DEAD', 'Stranded under rock at ' + cardData.depth + '\u00A0m',
        [haulRow(),
         ['Banked money', fmtMoney(run.money) + ' · safe'],
         ['Your mine', 'still there']]);
    }
  }

  // ---------- DETECTORS ----------
  /* A card is not fixed until something can measure it. */
  function rulesFit() {
    const { pw, ph, px, py } = cardBox();
    const bodyH = ph - HEAD_H - FOOT_H;
    const contentH = rulesContentH || 0;
    return {
      fits: (HEAD_H + bodyH + FOOT_H === ph) && py >= 10 && px >= 0 && bodyH > 40,
      cardH: ph, cardW: pw, frameH: LH, frameW: LW,
      viewportH: bodyH, contentH,
      scrollMax: Math.max(0, contentH - bodyH),
      demoH: lastDemoH,
      demoWhole: lastDemoH <= bodyH,
      // Lines of rule 1 above the fold. Zero means the card looks empty of rules.
      firstRuleLines: Math.floor(Math.max(0, bodyH - lastLinkH - lastDemoH - 16) / 22),
      guideRowH: lastLinkH,
      overlapPx: Math.max(0, HEAD_H + FOOT_H + 40 - ph),
    };
  }
  function fit() {
    return {
      mode: MODE, LW, LH, ppm: L.ppm,
      ocean: L.ocean,
      viewWm: L.viewWm, viewHm: L.viewHm,
      zoom: L.ppm / (FRAME_W / TUNE.VIEW_W), lampZoom: L.lampZoom || 1,
      lampM: run.lampR() * (L.lampZoom || 1),
      tilesAcross: L.viewWm / TILE,
      rowRight: L.rowRight || 0,
      rowReadoutRoom: MODE === 'desktop' ? (LW - SIDE_PAD - ((L.rowRight || 0) + 16)) : null,
      readoutFits: L.roFits !== false,
      readOut: L.deskRead || null,
      gauge: L.gauge || null,
      gaugeInFrame: !L.gauge || (L.gauge.top >= 0 && L.gauge.bot <= LH &&
                                 L.gauge.labelLeft >= 0 && L.gauge.x <= LW),
      tutor: L.tutorBox || null,
      tutorInFrame: !L.tutorBox || (L.tutorBox.x >= 0 && L.tutorBox.y >= 0 &&
                                    L.tutorBox.x + L.tutorBox.w <= LW &&
                                    L.tutorBox.y + L.tutorBox.h <= LH),
    };
  }

  // ---------- HARNESS ----------
  if (qs.get('harness') === '1') {
    window.FATHOM = {
      get run() { return run; },
      TUNE, T: TT, seed, SIM,
      state: () => ({ x: run.x, y: run.y, vx: run.vx, vy: run.vy, net: run.net(),
                      ballast: run.ballast, cargoKg: run.cargoKg, air: run.air,
                      batt: run.batt, hull: run.hull, money: run.money, mode: run.mode,
                      onFloor: run.onFloor, onCeil: run.onCeil,
                      digTarget: run.digTarget, digFrac: run.digFrac,
                      digTiles: run.digTiles, tooHeavy: run.tooHeavyNeed(),
                      region: run.regionAt(run.y), card }),
      step: (frames, inp) => { for (let i = 0; i < frames; i++) run.step(inp || {}, 1 / 60); },
      teleport: (x, y) => { run.x = x; run.y = y; run.vx = 0; run.vy = 0; },
      setCargo: (kg) => { run.cargo = [{ type: 'iron', kg, val: 0 }]; run.cargoKg = kg; },
      newRun: (s) => { run = new SIM.Run(s >>> 0); applyFleet(); },
      tileAt: (c, r) => run.world.at(c, r),
      relics: () => run.world.relics.map(r => ({ type: r.type, c: r.c, r: r.r,
                     x: +r.x.toFixed(1), y: +r.y.toFixed(1), state: r.state,
                     settled: r.settled, captured: r.captured, val: r.val })),
      intakes: () => run.world.intakes.map(b => ({ c: b.c, r: b.r, dir: b.dir, takeC: b.takeC, takeR: b.takeR })),
      pushTarget: () => run.pushTarget,
      dig: (c, r) => { run.world.set(c, r, 0); run._wakeRelics(); },
      pendingRelic: () => run.pendingRelic,
      openCard: (c) => { card = c; },
      closeCard: () => { card = null; },
      setScroll: (v) => { rulesScroll = v; },
      setTint: (v) => { REGION_TINT = !!v; },
      getTint: () => REGION_TINT,
      get cam() { return cam; },
      fleetFit: () => L.fleetFit || null,
      receiptFit: () => L.receiptFit || null,
      endFit: () => L.endFit || null,
      warnings: () => activeWarnings(),
      WARN,
      fleet: { FLEET, get owned() { return owned; }, get cur() { return curSub; },
               setSub: (i) => { curSub = i; if (!owned.includes(i)) owned.push(i); applyFleet(); },
               setMoney: (m) => { run.money = m; } },
      rulesFit, fit,
      hits: () => hit,           // every control's box, so a test presses the button
      pricesFit: () => L.pricesFit || null,
      render: () => render(performance.now()),
      /* The preview pane reports visibilityState 'hidden' and never services
         requestAnimationFrame, so the harness drives frames itself: sim,
         camera and particles at 60 Hz, then one render.

         It builds its input with inputNow(), the same function tick() uses,
         and merges the caller's overrides on top. It used to re-implement
         that merge and quietly omitted the held FLOOD, BLOW and thrust
         buttons, so the held controls measured dead while a real player
         could use it perfectly well. A harness that drives a different input
         path from the player is measuring a different game. */
      drive: (seconds, inp) => {
        const n = Math.round(seconds * 60);
        for (let i = 0; i < n; i++) {
          const base = inp || {};
          const live = inputNow();
          const events = run.step({
            ax: Math.max(-1, Math.min(1, live.ax + (base.ax || 0))),
            down: !!(live.down || base.down),
            up: !!(live.up || base.up),
            jettison: !!(live.jettison || base.jettison),
          }, 1 / 60);
          wantJettison = false;
          for (const ev of events) handleEvent(ev);
          audioFeedback(performance.now());
          updateCam(1 / 60);
          stepParticles(1 / 60);
        }
        render(performance.now());
      },
    };
  }

  // For tools/guide-lock.mjs: open the rules card as the Rules button does, and measure it.
  if (window.ZAM_GUIDE) {
    ZAM_GUIDE.openRules = () => { pillAction('rules'); render(performance.now()); };
    ZAM_GUIDE.rulesFit = rulesFit;
  }

  // ---------- BOOT ----------
  setCanvasVars();
  resizeCanvas();
  fitFullscreen();
  resizeCanvas();
  layout();
  buildFish();
  cam.x = run.x - (L.viewWm || 100) / 2;
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', () => setTimeout(onResize, 100));
  window.addEventListener('splash-done', () => render(performance.now()));
  window.addEventListener('load', onResize);
  window.visualViewport?.addEventListener('resize', onResize);
  setTimeout(onResize, 0);
  setTimeout(onResize, 300);

  /* ---------- THE ACCOUNT COPY ----------
     On CrazyGames the save also lives on the player's account, through their
     data module, which Full Launch requires. It only arrives once the SDK
     has finished init, after the boot above has already read this device's
     localStorage. An account holding a different ocean wins, provided
     nothing has been played yet. If something has, the account is left
     alone for this session rather than overwritten with a save the player
     was never shown. zamborin.com has no account and returns at once.

     Nothing played means the boat has not moved, nothing has been saved,
     and no card but the rules is open. This used to read "still on the
     rules card", which was true of every boot while Fathom opened on one;
     once it landed in the water that card was never up, so an account
     holding a different ocean was never taken up, and nothing was written
     back to it for the rest of the session. */
  if (portal) portal.whenReady(() => {
    if (!portal.name || qs.has('seed')) return;
    let local = null;
    try { local = localStorage.getItem(SAVE_KEY); } catch (_) {}
    const raw = portal.getItem(SAVE_KEY);
    if (raw && raw !== local) {
      if (started || savedHere || (card && card !== 'rules')) return;
      let acct = null;
      try { acct = JSON.parse(raw); } catch (_) {}
      if (!acct || (acct.v | 0) < 2 || acct.seed == null) return;
      adoptSave(acct);
      tutor = false;             // a player with a save never sees the verb
      try { localStorage.setItem(SAVE_KEY, raw); } catch (_) {}
    }
    acctRead = true;
    // Progress Save newly on for a player with a save on this device: carry
    // it up, rather than leave their account empty until the next bank.
    if (!raw && local) portal.setItem(SAVE_KEY, local);
  });

  requestAnimationFrame(tick);
})();
