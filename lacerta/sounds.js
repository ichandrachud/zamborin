/* ============================================================
   Ascent's mechanical sounds · A Zamborin Game

   The owner (2026-11-25): "the sounds are too digital", and asked for new
   sounds for the flippers, for the ball hitting things, and a separate sound
   for the ball travelling. Every earlier sound was one oscillator with a
   fade. A machine is made of solenoids, rubber, wood and a steel ball, and
   none of them sounds like a pure tone. So every sound here is built the way
   the real one is made:

     a strike   a burst of noise, about a millisecond to start, filtered to the
                material: high and short for metal, low and soft for rubber
     a body     one or two decaying resonances (modes) that are what the struck
                thing rings at, never in a musical ratio, pitch falling a little
     a thunk    a low sine falling in pitch: a coil's plunger hitting its stop

   The rolling is continuous: noise through filters whose cutoff and level
   follow the ball's speed, a different voice on a wire rail and under water.

   Three versions of each family (flip, hit, roll), 'a' 'b' 'c', so the owner
   can choose by ear. The game takes ?flip= ?hit= ?roll= to try them. The
   owner chose flip c, hit b, roll a (2026-11-25): those are the defaults.

   It rides the shared sfx's context and master (shared/sfx.js out()), so the
   sound switch, the master gain and the limiter all apply. It never creates
   an AudioContext: until the player has pressed something, it is silent. The
   one exception is wake(), which asks the page for a new one (opts.renew) when
   the phone has taken the old one away.
   ============================================================ */
(function (root) {
'use strict';

const VARIANTS = {
  flip: { r: 'Recorded snap', f: 'Recorded, with chatter', a: 'Solenoid clack', b: 'Heavy thunk', c: 'Tight snap' },
  hit: { r: 'Recorded', a: 'Rubber and wood', b: 'Steel ball', c: 'Soft and deep' },
  roll: { r: 'Recorded roll', a: 'Low rumble', b: 'Grainy roll', c: 'Hollow cabinet' },
};
// The recorded sounds: real machines, close up with the glass off (BigSoundBank, CC0, public domain; Joseph Sardin):
// s3607 Lord of the Rings, flipper hits; s3614 and s3615 Theater of Magic, gameplay; s3609 Lord of the Rings, gameplay.
// Cut, cleaned and levelled into one file (lacerta/sounds/pinball.mp3, 44.1 kHz mono): a sync click at `sync`, then each
// clip [first sample, length, gain]. The gain brings each clip to its family's loudness before the game's master:
// flips and hard hits -34 dBFS (loudest 50 ms RMS), coils -32, the roll -40 at full speed. The rolls are seamless
// loops with the machines' hum lines notched out. The dings (bellMid0, bellHigh0, ping0, chime0, chimes0): a 1973 Bally
// Nip-It's score bells (relwin, Freesound 172266), a chime unit (bassmosphere, 384699), an arcade ping (Stuart Bowditch
// for Yarmonics, 441843), all CC0. The theme (sounds/theme.mp3, stereo): the opening 6.1 s of Sousa's 'Transit of Venus'
// (1883) by the United States Marine Band, public domain (composition, and a US federal government recording). How to rebuild it, and the cutting tools: iCloud Claude Projects/
// Zamborin/source-assets/ascent-sounds/ (README.md); the measurements: the brief (Update 25).
const REC = { url: './sounds/pinball.mp3', sr: 44100, sync: 2205, clips: {
    flipUp0: [7499, 5072, 0.1166],
    flipFull0: [17863, 18522, 0.1173],
    flipUp1: [41677, 5072, 0.1151],
    flipFull1: [52041, 18522, 0.1154],
    flipUp2: [75855, 5072, 0.1005],
    flipFull2: [86219, 18522, 0.1011],
    flipUp3: [110033, 5072, 0.0911],
    flipFull3: [120397, 18522, 0.0916],
    flipUp4: [144211, 5072, 0.1055],
    flipFull4: [154575, 18522, 0.105],
    bumper0: [178389, 9702, 0.1373],
    bumper1: [193383, 9702, 0.1539],
    bumper2: [208377, 9702, 0.1317],
    bumper3: [223371, 9702, 0.1653],
    sling0: [238365, 7938, 0.1648],
    sling1: [251595, 7938, 0.1454],
    sling2: [264825, 7938, 0.1245],
    target0: [278055, 6615, 0.2405],
    target1: [289962, 6615, 0.0896],
    target2: [301869, 6615, 0.1573],
    target3: [313776, 6615, 0.104],
    rubber0: [325683, 5292, 0.1263],
    rubber1: [336267, 5292, 0.1204],
    rubber2: [346851, 5292, 0.1185],
    rubber3: [357435, 5292, 0.1112],
    rubber4: [368019, 5292, 0.1359],
    wall0: [378603, 5292, 0.1085],
    wall1: [389187, 5292, 0.091],
    wall2: [399771, 5292, 0.0876],
    wall3: [410355, 5292, 0.0949],
    soft0: [420939, 4410, 0.0997],
    soft1: [430641, 4410, 0.0947],
    soft2: [440343, 4410, 0.0854],
    soft3: [450045, 4410, 0.0688],
    bellMid0: [459747, 17640, 0.0974],
    bellHigh0: [482679, 13230, 0.0871],
    ping0: [501201, 12348, 0.0753],
    chime0: [518841, 37044, 0.0714],
    chimes0: [561177, 55125, 0.0736],
    roll0: [621594, 46305, 0.0513],
    roll1: [673191, 26460, 0.0688],
} };

function create(sfx, opts) {
  const o = opts || {};
  // the owner's synthesized picks (2026-11-25: the tight snap, the steel ball, the low rumble) play until the recordings
  // have loaded, and if they never do; the recordings are the defaults
  const pick = Object.assign({ flip: 'r', hit: 'r', roll: 'r' }, o.pick || {});
  const FALLBACK = { flip: 'c', hit: 'b', roll: 'a' };
  let ac = null, out = null, noiseBuf = null, grainBuf = null, R = null, dst = null, bus = null;
  let rec = null, recState = 0, RR = null;          // the decoded recordings; 0 not asked, 1 loading, 2 ready, -1 failed
  const lastHit = {};

  // the context exists only after a gesture made it (sfx.ensureAudio from the game's input handlers)
  // `lean`: the cover's music alone (while the table loads, the recordings would take the line from the game's own files)
  function live(lean) {
    if (!sfx || !sfx.isOn() || !sfx.out()) return false;
    if (!ac) bind();
    poke();
    if (!lean) { loadTheme('open'); loadLaunch(); loadRec(); loadTheme('end'); loadTheme('rank'); }
    return true;
  }
  function bind() {
    ac = sfx.ensureAudio(); out = sfx.out();
    // (taken by the phone, even if the page was never hidden: a quick trip out of the app, a call. It may come back 'running' and silent)
    const c = ac; if (c.addEventListener) c.addEventListener('statechange', () => { if (c === ac && c.state === 'interrupted') stale = true; });
    bus = {}; for (const f of ['flip', 'hit', 'roll', 'ding', 'music', 'bed']) { bus[f] = ac.createGain(); bus[f].connect(out); }
    const sr = ac.sampleRate, n = sr * 2;
    noiseBuf = ac.createBuffer(1, n, sr); const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // the grain: sparse clicks, each dying in a fraction of a millisecond, a ball over a wooden board's fibres
    grainBuf = ac.createBuffer(1, n, sr); const q = grainBuf.getChannelData(0); let amp = 0;
    for (let i = 0; i < n; i++) { if (Math.random() < 0.0016) amp = 0.4 + Math.random() * 0.6; amp *= 0.86; q[i] = (Math.random() * 2 - 1) * amp; }
  }

  // ---- BACK FROM ANOTHER APP (2026-12-26, the owner, on an iPhone: paused, went to another app, came back: "i had lost sound and
  // nothing could bring it back till i refreshed") ----
  // Safari takes the audio away while another app is in front. Its state then reads 'interrupted', not 'suspended' (or, some
  // versions, 'running' with nothing coming out), and a finger's sound is only allowed as the finger LIFTS: a resume asked for
  // as it lands, the only one the game made, is refused. So: on return, ask at once (back); and the first lifted finger
  // after it makes a new context (wake), as a refresh would, with the recordings already in hand. A mouse or a key, on a
  // computer, gets a new one only if the old is truly dead: interrupted, closed, its clock stopped, or a resume that did nothing.
  let stale = false, pokedAt = -1e9, askedAt = -1, seen = null;
  const clock = () => Date.now();
  function resume() { if (!ac || !ac.resume) return; pokedAt = clock(); try { const pr = ac.resume(); if (pr && pr.catch) pr.catch(() => {}); } catch (_) {} }
  // (every sound passes here, the roll every frame: asked at most four times a second)
  function poke() { if (ac.state !== 'running' && ac.state !== 'closed' && clock() - pokedAt > 250) resume(); }
  function away() { stale = true; bedStop(0.05); }                    // the page is hidden
  function back() { if (ac && ac.state !== 'running') resume(); }      // and seen again
  // ---- INSIDE THE APP (2026-12-28, the owner, TestFlight: "It loses sound when I switch between applications") ----
  // The app says when it leaves and comes back (its shell: 'shell-away', 'shell-back'), and needs no finger to start sound. So the
  // context is closed on leaving, letting go of the phone's audio, and a new one made on return, looked at a second later and made
  // again if it does not run. The first lifted finger still makes its own (stale stays set).
  let tries = 0, checkT = 0;
  const shut = (c) => { try { const pr = c && c.close && c.state !== 'closed' && c.close(); if (pr && pr.catch) pr.catch(() => {}); return pr || null; } catch (_) { return null; } };
  function leave() { clearTimeout(checkT); away(); shut(ac); }
  function enter() { if (ac && sfx.isOn() && (stale || ac.state !== 'running')) { tries = 0; fresh(); } }
  function fresh() {
    const c = ac; let done = false;
    const go = () => { if (done || c !== ac) return; done = true; rebuild(); stale = true;
      const n = ac, t = n.currentTime; clearTimeout(checkT);
      checkT = setTimeout(() => { if (n === ac && (n.state !== 'running' || n.currentTime === t) && ++tries < 4) fresh(); }, 1000); };
    const pr = shut(c); if (pr && pr.then) pr.then(go, go); setTimeout(go, 400);
  }
  // inside a gesture that may start sound (a finger lifted, a click, a key); touch: it was a finger. True if a new context was made
  function wake(touch) {
    if (!ac) { if (!sfx || !sfx.out()) return false; bind(); }
    const now = clock(), st = ac.state, frozen = st === 'running' && seen && seen.ac === ac && now - seen.at > 500 && ac.currentTime === seen.t;
    const refused = st !== 'running' && askedAt >= 0 && now - askedAt > 300;
    if ((stale && touch) || st === 'interrupted' || st === 'closed' || frozen || refused) { if (rebuild()) return true; }
    stale = false; seen = { ac, at: now, t: ac.currentTime };
    if (st === 'running') askedAt = -1; else { if (askedAt < 0) askedAt = now; resume(); }
    return false;
  }
  // a new context from the page. The decoded recordings go with it (a buffer belongs to no context); everything timed by the old
  // clock is forgotten, or a hit would wait for the new clock to catch the old one up
  function rebuild() {
    const old = ac; let s = null; shut(old); try { s = o.renew ? o.renew() : null; } catch (_) {}
    if (!s || !s.out()) return false;
    sfx = s; R = RR = null; bedDrop(); themeSrc = themeG = null; launchAt = -9; for (const k in lastHit) delete lastHit[k];
    if (recState !== 2) recState = 0; if (launchState !== 2) launchState = 0;      // (a decode under way on the old one may never end)
    for (const k in TUNES) if (TUNES[k].state !== 2) TUNES[k].state = 0;
    bind(); resume(); stale = false; askedAt = clock(); seen = null;
    return true;
  }
  // the recordings load once, after the first sound is asked for (so never before a gesture, and never in the way of
  // the first paint). The decoder may resample, and an MP3 decoder may shift the start: the sync click finds both.
  function loadRec() {
    if (recState !== 0 || typeof fetch !== 'function') return; recState = 1;
    fetch(o.recUrl || REC.url).then((r) => { if (!r.ok) throw new Error('recordings ' + r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((res, rej) => { const pr = ac.decodeAudioData(b, res, rej); if (pr && pr.then) pr.then(res, rej); }))
      .then((buf) => {
        const k = buf.sampleRate / REC.sr, d = buf.getChannelData(0), lim = Math.min(d.length, Math.round(0.12 * buf.sampleRate));
        let pk = 0, at = 0; for (let i = 0; i < lim; i++) { const a = Math.abs(d[i]); if (a > pk) { pk = a; at = i; } }
        rec = { buf, k, shift: pk > 0.2 ? at - REC.sync * k : 0 }; recState = 2;
      }).catch(() => { recState = -1; });
  }
  const recorded = (f) => recState === 2 && (pick[f] === 'r' || pick[f] === 'f');
  const voiceOf = (f) => (pick[f] === 'r' || pick[f] === 'f' ? FALLBACK[f] : pick[f]);
  // one clip from the file, at time t: its own gain times `gain`, played at `rate`, through a low-pass at lp Hz (if any),
  // panned (if any), into the current bus
  function clip(name, t, gain, rate, lp, pan) {
    const c = REC.clips[name]; if (!c || !rec) return;
    const sr = rec.buf.sampleRate, off = Math.max(0, (c[0] * rec.k + rec.shift) / sr), dur = c[1] * rec.k / sr;
    const s = ac.createBufferSource(); s.buffer = rec.buf; s.playbackRate.value = rate || 1;
    let node = s;
    if (lp) { const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.5; node.connect(f); node = f; }
    const g = ac.createGain(); g.gain.value = c[2] * gain * (REC_TRIM[name.replace(/\d+$/, '')] || 1); node.connect(g); node = g;
    // every positioned hit goes through a panner, the centre too: a centre hit without one would be 3 dB louder
    if (pan != null && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); node = p; }
    node.connect(dst); s.start(t, off, dur);
  }
  // Each set's trim to its target as heard in play (above), on top of the clip's own gain; measured, brief Update 27.
  const REC_TRIM = { flipUp: 1.70, flipFull: 1.70, bumper: 2.37, sling: 2.42, target: 2.45, rubber: 2.34, wall: 2.40, soft: 1.29, roll: 1.54,
    bellMid: 2.17, bellHigh: 2.16, ping: 1.94, chime: 1.8, chimes: 2.0 };
  // the theme: its file is -30 dBFS RMS; at 1.25 it sits at -19 in play (its fanfare chord's loudest 50 ms about -11),
  // just under the hits: the look-up's one sound, not a blast
  const THEME_GAIN = 1.25;
  // the rocket: loudest 50 ms about -15 in play, at the sky
  const OPEN_GAIN = 0.25;
  // the cover's: the whole of the owner's rocket track, under the roar's own level since it can run for ten seconds or more
  const LOAD_GAIN = 0.2;
  // a take from a set (flipUp0..4 and so on), never the same one twice running
  const lastTake = {};
  function take(set, n) { let i = Math.floor(Math.random() * n); if (n > 1 && i === lastTake[set]) i = (i + 1 + Math.floor(Math.random() * (n - 1))) % n; lastTake[set] = i; return set + i; }
  const panOf = (x) => (x == null ? null : Math.max(-1, Math.min(1, (x - 300) / 300)) * 0.45);
  const jit = (k) => 1 + (Math.random() - 0.5) * 2 * k;

  // Each family plays through its own bus, levelled so that choosing by ear compares the sound, not its loudness.
  // Levels are as heard in play (2026-11-25, corrected): loudest 50 ms RMS through the game's master and the shared
  // limiter, the limiter already open. A flipper -20 dBFS, a hard hit -20, a bumper or sling -18, the ball rolling at
  // full speed -26, a target's bell -21, a drill's chord -16.5, the theme -19. (The first measurements started each sound
  // at the very start of a render, inside the limiter's start-up dip, and read 4-10 dB low; they set these too loud
  // for the recordings and too quiet for the rest. Every sound then plays as it measured: a game's first sound only
  // meets the dip once.) The synthesized versions are the fallback, levelled to the same targets.
  const LEVEL = { flip: { a: 0.22, b: 0.11, c: 0.48, r: 1, f: 1 }, hit: { a: 0.58, b: 0.58, c: 0.58, r: 1 }, roll: { a: 0.47, b: 0.70, c: 0.44 } };
  // the coils are loud by nature; these bring each one to its target
  const KIND = { bumper: 0.32, sling: 0.62, kick: 0.37, plunge: 0.42, steel: 0.75 };
  function level(f) { const v = recorded(f) ? pick[f] : voiceOf(f); dst = bus[f]; bus[f].gain.value = (LEVEL[f][v] || 1) * (o.level ? o.level[f] || 1 : 1); }

  // ---- the three building blocks ----
  // a burst of noise through one filter, a fast attack and an exponential fall
  function strike(t, dur, type, f, q, g) {
    const s = ac.createBufferSource(); s.buffer = noiseBuf;
    const fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.0008); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(e); e.connect(dst);
    s.start(t, Math.random() * 1.8, dur + 0.02);
  }
  // a resonance: a sine (or a softer triangle) whose pitch falls from f0 to f1 as it dies
  function body(t, f0, f1, dur, g, type) {
    const s = ac.createOscillator(); s.type = type || 'sine';
    s.frequency.setValueAtTime(f0, t); s.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur * 0.7);
    const e = ac.createGain(); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(g, t + 0.0015); e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(e); e.connect(dst); s.start(t); s.stop(t + dur + 0.03);
  }
  // a metal ring: three inharmonic modes, the higher ones shorter
  function ring(t, f, dur, g) {
    body(t, f, f * 0.995, dur, g); body(t, f * 1.593, f * 1.59, dur * 0.7, g * 0.6); body(t, f * 2.37, f * 2.36, dur * 0.45, g * 0.35);
  }

  // ---- the flippers: the coil fires on the press, and the bat falls back on the release ----
  const FLIP = {
    a: { up(t) { strike(t, 0.012, 'highpass', 2600, 0.7, 0.32); body(t, 112 * jit(0.04), 50, 0.09, 0.6); body(t, 640 * jit(0.03), 590, 0.035, 0.09, 'triangle'); strike(t + 0.003, 0.045, 'bandpass', 950, 1.2, 0.2); },
         down(t) { body(t, 92, 48, 0.06, 0.26); strike(t, 0.01, 'highpass', 2200, 0.7, 0.1); } },
    b: { up(t) { strike(t, 0.06, 'lowpass', 520, 0.8, 0.5); body(t, 82 * jit(0.04), 36, 0.16, 0.85); strike(t, 0.01, 'bandpass', 1800, 1, 0.16); },
         down(t) { body(t, 70, 34, 0.1, 0.35); strike(t, 0.04, 'lowpass', 420, 0.8, 0.18); } },
    c: { up(t) { strike(t, 0.008, 'bandpass', 3200, 3, 0.42); body(t, 172 * jit(0.04), 108, 0.045, 0.42); body(t, 1260 * jit(0.03), 1200, 0.02, 0.06, 'triangle'); },
         down(t) { strike(t, 0.006, 'bandpass', 2800, 3, 0.16); body(t, 150, 100, 0.03, 0.18); } },
  };
  function flip(up) {
    if (!live()) return; level('flip'); const t = ac.currentTime + 0.002;
    if (recorded('flip')) {
      // the coil's snap (with its chatter, 'f'); the release: a snap, softer and darker, the bat falling back to its stop
      if (up) clip(take(pick.flip === 'f' ? 'flipFull' : 'flipUp', 5), t, 1, jit(0.03));
      else clip(take('flipUp', 5), t, 0.3, 0.9 * jit(0.03), 2400);
      return;
    }
    const v = voiceOf('flip'); (up ? FLIP[v].up : FLIP[v].down)(t);
  }

  // ---- the ball hitting things: how hard sets the level and the brightness ----
  // kinds: rubber, wall, post, steel, target, flipper, bumper, sling, kick, rail, plunge
  function voice(set, kind, t, g, s) {
    const m = set === 'c' ? 0.72 : 1;                 // 'soft and deep': every mode lower, every strike darker
    const nf = (f) => (set === 'c' ? Math.min(f, 900 + 900 * s) : f);
    switch (kind) {
      case 'rubber': body(t, (190 + 70 * s) * m * jit(0.05), 140 * m, 0.06, 0.34 * g); strike(t, 0.022, 'lowpass', nf(1100 + 1600 * s), 0.7, 0.3 * g); break;
      case 'post': body(t, 420 * m * jit(0.05), 380 * m, 0.05, 0.26 * g); strike(t, 0.018, 'lowpass', nf(1600 + 1800 * s), 0.7, 0.3 * g); break;
      case 'wall': body(t, 310 * m * jit(0.05), 285 * m, 0.05, 0.26 * g); body(t, 740 * m * jit(0.04), 720 * m, 0.03, 0.1 * g); strike(t, 0.02, 'bandpass', nf(1800), 1, 0.4 * g); break;
      case 'target': body(t, 250 * m * jit(0.05), 220 * m, 0.07, 0.3 * g); strike(t, 0.02, 'bandpass', nf(1400), 1.2, 0.42 * g); break;
      case 'steel': ring(t, 1850 * m * jit(0.03), 0.18, 0.12 * g); strike(t, 0.01, 'highpass', 3000 * m, 0.7, 0.3 * g); body(t, 160 * m, 90 * m, 0.08, 0.3 * g); break;
      case 'flipper': body(t, 260 * m * jit(0.05), 200 * m, 0.05, 0.32 * g); strike(t, 0.016, 'bandpass', nf(2200), 1.4, 0.3 * g); break;
      case 'bumper': body(t, 140 * m * jit(0.03), 58 * m, 0.13, 0.75); body(t, 950 * m * jit(0.04), 700 * m, 0.05, 0.22); strike(t, 0.02, 'bandpass', nf(2500), 2, 0.3); if (set !== 'c') ring(t, 3100, 0.1, 0.045); break;
      case 'sling': strike(t, 0.04, 'bandpass', nf(1100), 1.5, 0.5); body(t, 122 * m * jit(0.04), 58 * m, 0.08, 0.55); strike(t, 0.008, 'highpass', 3000 * m, 0.7, 0.18); break;
      case 'kick': body(t, 96 * m, 42 * m, 0.12, 0.7); strike(t, 0.012, 'highpass', 2400 * m, 0.7, 0.28); strike(t + 0.004, 0.05, 'bandpass', nf(800), 1.2, 0.25); break;
      case 'rail': ring(t, 2300 * m * jit(0.04), 0.12, 0.1 * g); strike(t, 0.012, 'highpass', 3500 * m, 0.7, 0.2 * g); break;
      case 'plunge': strike(t, 0.05, 'lowpass', 700, 0.8, 0.45); body(t, 105 * m, 48 * m, 0.12, 0.6); strike(t, 0.012, 'highpass', 2600, 0.7, 0.2); break;
      default: return;
    }
    // 'steel ball': the ball itself rings, faintly and briefly, on every hard contact
    if (set === 'b' && s > 0.15 && kind !== 'bumper' && kind !== 'steel') ring(t, 3650 * jit(0.02), 0.09, 0.05 * g);
  }
  // the recorded takes for each kind: [set, takes, rate]. Coils play at their own loudness; a contact by how hard, and
  // darker when soft; a gentle contact of any kind is a soft knock. Rails stay synthesized; the plunger is a cue (below),
  // with its synthesized voice here as the fallback until the recordings are in.
  const RK = { bumper: ['bumper', 4, 1, true], sling: ['sling', 3, 1, true], kick: ['bumper', 4, 0.82, true], target: ['target', 4, 1],
    rubber: ['rubber', 5, 1], post: ['rubber', 5, 1.12], wall: ['wall', 4, 1], flipper: ['rubber', 5, 0.9], steel: ['target', 4, 1.25] };
  function hit(kind, speed, x) {
    if (!live()) return;
    const now = ac.currentTime;
    if (lastHit[kind] != null && now - lastHit[kind] < 0.03) return;   // one sound a contact, not one a physics step
    lastHit[kind] = now; level('hit');
    const s = Math.max(0, Math.min(1, ((speed || 900) - 200) / 1600)), g = 0.18 + 0.82 * s;
    const r = RK[kind];
    if (recorded('hit') && r) {
      const t = now + 0.002, pan = panOf(x);
      if (r[3]) clip(take(r[0], r[1]), t, 1, r[2] * jit(0.04), 0, pan);
      else if (s < 0.2) clip(take('soft', 4), t, 0.5 + 2 * s, r[2] * jit(0.05), 2200 + 6000 * s, pan);
      else clip(take(r[0], r[1]), t, g, r[2] * jit(0.05), 1500 + 14000 * Math.pow(s, 1.3), pan);
      return;
    }
    if (KIND[kind]) { const kg = ac.createGain(); kg.gain.value = KIND[kind]; kg.connect(bus.hit); dst = kg; }
    voice(voiceOf('hit'), kind, now + 0.002, g, s);
  }

  // ---- the ball travelling: noise whose colour and level follow its speed ----
  function buildRoll() {
    if (R) { try { R.src.stop(); R.grain.stop(); } catch (_) {} R.out.disconnect(); }
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const grain = ac.createBufferSource(); grain.buffer = grainBuf; grain.loop = true;
    // the table: one filter whose cutoff rises with speed ('c' adds a hollow resonance, 'b' grain)
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.9; lp.frequency.value = 200;
    const box = ac.createBiquadFilter(); box.type = 'peaking'; box.frequency.value = 260; box.Q.value = 4; box.gain.value = voiceOf('roll') === 'c' ? 12 : 0;
    const gTable = ac.createGain(); gTable.gain.value = 0;
    const gbp = ac.createBiquadFilter(); gbp.type = 'bandpass'; gbp.frequency.value = 1000; gbp.Q.value = 1.1;
    const gGrain = ac.createGain(); gGrain.gain.value = 0;
    // the wire rail: two narrow rings over the noise
    const r1 = ac.createBiquadFilter(); r1.type = 'bandpass'; r1.frequency.value = 2600; r1.Q.value = 9;
    const r2 = ac.createBiquadFilter(); r2.type = 'bandpass'; r2.frequency.value = 4100; r2.Q.value = 12;
    const gRail = ac.createGain(); gRail.gain.value = 0;
    const mix = ac.createGain(); mix.gain.value = 1;
    src.connect(lp); lp.connect(box); box.connect(gTable); gTable.connect(mix);
    grain.connect(gbp); gbp.connect(gGrain); gGrain.connect(mix);
    src.connect(r1); src.connect(r2); r1.connect(gRail); r2.connect(gRail); gRail.connect(mix);
    dst = bus.roll; bus.roll.gain.value = LEVEL.roll[voiceOf('roll')] * (o.level ? o.level.roll || 1 : 1); mix.connect(bus.roll);
    src.start(); grain.start();
    R = { src, grain, lp, gTable, gbp, gGrain, gRail, out: mix, v: pick.roll };
  }
  // the recorded roll: one of the two loops, its rate, colour and level following the ball, panned with it
  function buildRecRoll() {
    if (RR) { try { RR.src.stop(); } catch (_) {} RR.out.disconnect(); }
    const c = REC.clips.roll0, sr = rec.buf.sampleRate, off = (c[0] * rec.k + rec.shift) / sr, dur = c[1] * rec.k / sr;
    const src = ac.createBufferSource(); src.buffer = rec.buf; src.loop = true; src.loopStart = off; src.loopEnd = off + dur;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.5; lp.frequency.value = 2000;
    const g = ac.createGain(); g.gain.value = 0;
    let node = g; src.connect(lp); lp.connect(g);
    let pan = null; if (ac.createStereoPanner) { pan = ac.createStereoPanner(); g.connect(pan); node = pan; }
    node.connect(out); src.start(0, off);
    RR = { src, lp, g, pan, out: node, base: c[2] };
  }
  // speed in table units a second; where: 'table', 'rail', 'water' or '' (silent)
  function roll(speed, where, x) {
    if (!live()) { if (R) { R.gTable.gain.value = 0; R.gGrain.gain.value = 0; R.gRail.gain.value = 0; } if (RR) RR.g.gain.value = 0; return; }
    if (!R || R.v !== pick.roll) buildRoll();
    const t = ac.currentTime, k = Math.max(0, Math.min(1, (speed || 0) / 1400)), tc = 0.05;
    const on = where && k > 0.02 ? 1 : 0, wet = where === 'water', rail = where === 'rail';
    const rv = recorded('roll');
    if (rv && !RR) buildRecRoll();
    if (RR) {
      const lvl = rv ? on * Math.pow(k, 1.2) : 0;
      RR.src.playbackRate.setTargetAtTime(rail ? 1.2 + 0.3 * k : 0.75 + 0.6 * k, t, tc);
      RR.lp.frequency.setTargetAtTime(wet ? 500 : 1500 + 9000 * k, t, tc);
      RR.g.gain.setTargetAtTime(RR.base * REC_TRIM.roll * lvl * (wet ? 0.6 : rail ? 0.7 : 1), t, tc);
      if (RR.pan) RR.pan.pan.setTargetAtTime(panOf(x) * 0.9, t, 0.1);
    }
    // under the recorded roll, the synthesized rumble (the recordings were high-passed: the table's weight is this), at
    // the level that keeps the pair at its target
    const level = on * Math.pow(k, 1.2) * (rv ? 0.77 : 1);
    const v = voiceOf('roll');
    const cut = wet ? 180 + 120 * k : v === 'c' ? 160 + 380 * k : 140 + 640 * k;
    R.lp.frequency.setTargetAtTime(cut, t, tc);
    const tableG = rail ? 0.05 : (v === 'b' ? 0.16 : v === 'c' ? 0.2 : 0.26) * (wet ? 0.6 : 1);
    R.gTable.gain.setTargetAtTime(level * tableG, t, tc);
    R.gbp.frequency.setTargetAtTime(700 + 900 * k, t, tc);
    R.grain.playbackRate.setTargetAtTime(0.6 + 0.9 * k, t, tc);
    R.gGrain.gain.setTargetAtTime(v === 'b' && !wet && !rail ? level * 0.55 : 0, t, tc);
    R.gRail.gain.setTargetAtTime(rail ? level * 0.3 : 0, t, tc);
  }

  // ---- THE BED (2026-12-26, the commercial audit: "no music or room ambience during play"): the room's own air, looping under everything ----
  // Made for the game from noise and simple resonances: no samples, no licence (iCloud source-assets/ascent-sounds/beds-2026-12-26, beds.py;
  // three pieces of music are there too, which the owner heard and left out). Each file is its loop with a quarter second of itself again at both
  // ends, so wherever a decoder starts it, any window one loop long joins without a seam. Only the room being played is kept decoded: a loop is
  // 7 MB so, and phones are short of it.
  // in play a room is about -35 dBFS, the hits about -17
  const BED_LOOP = 20, BED_GAIN = 0.10, BED_IN = 1.6, BED_OUT = 0.9;
  let bedOn = null;       // the room's: { name, state 0 loading 1 ready -1 failed, buf, src, g, k }
  function bedStop(secs) {
    const b = bedOn; if (!ac || !b || !b.src) return;
    const t = ac.currentTime, g = b.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + secs); try { b.src.stop(t + secs + 0.05); } catch (_) {} b.src = null; b.k = 0;
  }
  function bedDrop() { if (bedOn) { bedOn.src = null; bedOn.k = 0; if (bedOn.state === 0) bedOn = null; } }      // (a new context: the old one's source is gone with it)
  // asked every frame: the room wanted (null: none), and how much of its level (a card open: less)
  function bed(room, level) {
    if (!ac || !sfx.isOn() || ac.state !== 'running') return;
    if (!room) { bedStop(BED_OUT); return; }
    if (!bedOn || bedOn.name !== room) { bedStop(BED_OUT); bedOn = { name: room, state: 0, buf: null, src: null, g: null, k: 0 }; bedLoad(bedOn); }
    const b = bedOn, k = level * BED_GAIN, t = ac.currentTime; if (b.state !== 1) return;
    if (!b.src) { b.src = ac.createBufferSource(); b.src.buffer = b.buf; b.src.loop = true; b.src.loopStart = 0.12; b.src.loopEnd = 0.12 + BED_LOOP; b.g = ac.createGain(); b.g.gain.value = 0; b.src.connect(b.g); b.g.connect(bus.bed); b.src.start(t, 0.12); }
    if (b.k !== k) { const g = b.g.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(k, t + BED_IN); b.k = k; }
  }
  function bedLoad(b) {
    fetch('./sounds/beds/room-' + b.name + '.mp3').then((r) => { if (!r.ok) throw new Error('bed ' + r.status); return r.arrayBuffer(); })
      .then((q) => new Promise((res, rej) => { const pr = ac.decodeAudioData(q, res, rej); if (pr && pr.then) pr.then(res, rej); }))
      .then((buf) => { b.buf = buf; b.state = 1; }).catch(() => { b.state = -1; });
  }
  const bedNow = () => bedOn && [bedOn.name, bedOn.state, !!bedOn.src, bedOn.k];

  // ---- the dings: real bells, rung for scoring ----
  // lane: a rollover's ping. target: the middle bell. bumper: the higher bell, softly (an old machine's pop bumper rang
  // one). bank (a drill, a set, a bank of targets): the middle bell three times, as a major chord. o2: the ping and the
  // long chime. gate (the gate opens, a way up made, the end): the chime unit's triple chime under the chord.
  // Returns false until the recordings are in, so the game can play its old sound instead.
  function ding(kind, wait) {
    if (!live() || recState !== 2) return false;
    const t = ac.currentTime + 0.002 + (wait || 0); dst = bus.ding;
    const chord = (t0, gap, g) => { [1, 1.26, 1.5].forEach((r, i) => clip('bellMid0', t0 + i * gap, g * (i === 2 ? 1.1 : 0.85), r)); };
    switch (kind) {
      case 'lane': clip('ping0', t, 0.8, jit(0.02)); break;
      case 'target': clip('bellMid0', t, 0.7, jit(0.01)); break;
      case 'bumper': clip('bellHigh0', t, 0.4, jit(0.01)); break;
      case 'bank': chord(t, 0.11, 0.9); break;
      case 'o2': clip('ping0', t, 0.7); clip('chime0', t + 0.05, 1); break;
      case 'gate': clip('chimes0', t, 1); chord(t + 0.08, 0.13, 0.7); break;
      // a mission passed: a run of five bells up to the octave and the chime over the top (nothing else in the game climbs so far)
      case 'pass': [0.75, 1, 1.26, 1.5, 2].forEach((r, i) => clip('bellMid0', t + i * 0.085, i === 4 ? 1.15 : 0.8, r)); clip('chime0', t + 0.36, 0.9); break;
      default: return false;
    }
    return true;
  }

  // ---- the machine's other moments, from the same recordings (2026-11-27: they were the old electronic tones) ----
  // A loss is the bells falling. A fall to the room below: the middle bell, then a fourth lower. The drain (back to the
  // start): the ball dropping into the trough, then the same fall. Out of oxygen: a minor triad falling. Low oxygen: the
  // bell, deep, twice. The rest is the machine's own mechanics, as on a real one: the trough's kicker feeding a ball to
  // the plunger, the plunger's rod striking the ball (harder the further it was pulled), a canister catching the ball,
  // a ball rolling back off the ramp. Returns false until the recordings are in, so the game can play its old sound.
  function cue(kind, x, amt) {
    if (!live()) return false;
    if (kind === 'plunge' && whoosh(amt == null ? 1 : Math.max(0, Math.min(1, amt)))) return true;
    if (kind === 'launch' && ac.currentTime - launchAt < 1.5) return true;      // (the tube's top: the whoosh is still going)
    if (recState !== 2) return false;
    const t = ac.currentTime + 0.002, pan = panOf(x);
    const bells = (t0, rates, gap, g) => { dst = bus.ding; rates.forEach((r, i) => clip('bellMid0', t0 + i * gap, g * (i === rates.length - 1 ? 1.15 : 1), r)); };
    const trough = () => { level('hit'); clip(take('soft', 4), t, CUE.thud, 0.7, 1800, pan); clip(take('wall', 4), t + 0.085, CUE.thud * 0.5, 0.72, 1400, pan); };
    switch (kind) {
      case 'fall': bells(t, [1, 0.75], 0.24, CUE.fall); break;
      case 'drain': trough(); bells(t + 0.22, [1, 0.75], 0.26, CUE.drain); break;
      case 'trough': trough(); break;
      // (pass H) the HQ's blasts: the trough's thud, deeper (half the rate, the low pass lower); the last one deeper again
      case 'blast': case 'blastBig': { level('hit'); const k = kind === 'blastBig' ? 0.75 : 1; clip(take('soft', 4), t, CUE.thud * 1.3, 0.42 * k, 900 * k, pan); clip(take('wall', 4), t + 0.05, CUE.thud * 0.9, 0.36 * k, 650 * k, pan); clip(take('soft', 4), t + 0.16, CUE.thud * 0.6, 0.3 * k, 500, pan); break; }
      case 'over': bells(t + 0.1, [1, 0.841, 0.667], 0.3, CUE.over); break;
      case 'low': bells(t, [0.707, 0.707], 0.32, CUE.low); break;
      case 'feed': level('hit'); clip(take('bumper', 4), t, CUE.feed, 0.7, 1600, 0.4); clip(take('soft', 4), t + 0.12, CUE.feed * 1.6, 0.9, 2400, 0.4); break;
      case 'plunge': { level('hit'); const k = amt == null ? 1 : Math.max(0.2, Math.min(1, amt)); clip(take('rubber', 5), t, CUE.plunge * (0.45 + 0.55 * k), 0.78, 2500 + 6000 * k, 0.4); clip(take('soft', 4), t + 0.004, CUE.plunge * 0.8, 0.6, 1500, 0.4); break; }
      case 'catch': level('hit'); clip(take('soft', 4), t, CUE.catch, 0.72, 2000, pan); break;
      case 'launch': dst = bus.ding; clip('ping0', t, CUE.launch, 0.94); break;
      case 'rampBack': level('hit'); clip(take('soft', 4), t, CUE.rampBack, 0.85, 2400, pan); break;
      // a one-way gate's wire flap: lifted by the ball, it ticks against its stop and swings back once, lighter
      case 'flap': level('hit'); clip(take('target', 4), t, CUE.flap, 1.6, 7000, pan); clip(take('target', 4), t + 0.085, CUE.flap * 0.45, 1.75, 6000, pan); break;
    // the tank (2026-11-28; they were a plain sine beep each): the ball going into the water is a soft dull thump and a
    // wash of spray that dies away; a bubble column taking it is a handful of small rising plops, never the same twice
    case 'splash': {
      level('hit'); const k = amt == null ? 1 : Math.max(0.35, Math.min(1, amt));
      clip(take('soft', 4), t, CUE.splash * k, 0.55, 900, pan);
      strike(t + 0.006, 0.32, 'bandpass', 1300 * jit(0.12), 0.7, CUE.splash * 0.55 * k); strike(t + 0.012, 0.16, 'bandpass', 3400 * jit(0.1), 1.1, CUE.splash * 0.32 * k);
      break;
    }
    case 'bubbles': {
      level('hit');
      for (let i = 0; i < 6; i++) { const ti = t + i * 0.055 + Math.random() * 0.04, f = 330 * jit(0.3) * (1 + i * 0.08); body(ti, f, f * 2.4, 0.045 + Math.random() * 0.02, CUE.bubbles * (1 - i * 0.1)); }
      strike(t, 0.36, 'bandpass', 900, 0.6, CUE.bubbles * 0.25);
      break;
    }
      default: return false;
    }
    return true;
  }
  // ---- the launch: the owner's whoosh (2026-12-22), from the plunger's release to the ball's flight out of the tube ----
  // It stands in for the rod's knock and for the ping at the tube's top. Cut so its swell peaks as the ball comes out (0.64 s
  // at a full pull). A softer pull is quieter. Not loaded yet, the release has its old knock and the top its ping.
  let launchBuf = null, launchState = 0, launchAt = -9;
  function loadLaunch() {
    if (launchState !== 0 || typeof fetch !== 'function') return; launchState = 1;
    fetch(o.launchUrl || './sounds/launch.mp3').then((r) => { if (!r.ok) throw new Error('launch ' + r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((res, rej) => { const pr = ac.decodeAudioData(b, res, rej); if (pr && pr.then) pr.then(res, rej); }))
      .then((buf) => { launchBuf = buf; launchState = 2; }).catch(() => { launchState = -1; });
  }
  function whoosh(k) {
    if (launchState !== 2) return false;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = launchBuf; g.gain.value = LAUNCH_GAIN * (0.35 + 0.65 * k);
    s.connect(g); g.connect(bus.ding); s.start(ac.currentTime + 0.002); launchAt = ac.currentTime; return true;
  }
  // measured in play, off the real key: -14 at a full pull (loudest 50 ms), the game's loudest sound by a little
  const LAUNCH_GAIN = 0.25;
  // their levels, as heard in play (measured like the rest, brief Update 29): a fall -20, the drain -18 (its trough -22),
  // out of oxygen -16.5 (the chord's level), low oxygen -18, the plunger -20 at a full pull, the trough's kicker -24, a
  // canister's catch -22, the launch's ping -24, a ball back off the ramp -24, a gate's flap -27
  const CUE = { thud: 1.23, fall: 0.67, drain: 0.84, over: 0.98, low: 0.83, feed: 0.43, plunge: 0.86, catch: 1.24, launch: 0.55, rampBack: 1.07, flap: 0.55, splash: 0.32, bubbles: 0.063 };

  // ---- the music: the owner's rocket (2026-12-22) with the camera's look up at the start of a run, the brass theme at the end ----
  // Both load with the recordings. Asked for before it has loaded, a piece starts late (if still within 2.5 s), so a run's
  // first look-up after the first press still has it; skipped, it fades out in half a second.
  // 'load' is the same track whole, under the cover's bar (the owner, 12-22: "I would like to hear the ... clip as the game loads"):
  // however late its file comes, it starts at its beginning.
  const TUNES = { load: { url: o.loadUrl || './sounds/loading.mp3', gain: LOAD_GAIN, whole: true }, open: { url: o.openUrl || './sounds/liftoff.mp3', gain: OPEN_GAIN }, end: { url: o.themeUrl || './sounds/theme.mp3', gain: THEME_GAIN } };
  // a promotion: the brass theme's first phrase alone (it breathes at 3.3 s), after the mission's bells
  TUNES.rank = { url: TUNES.end.url, gain: THEME_GAIN * 0.62, wait: 0.75, len: 3.3 };
  for (const k in TUNES) Object.assign(TUNES[k], { buf: null, state: 0, want: -1 });
  let themeSrc = null, themeG = null;
  function loadTheme(k) {
    const T = TUNES[k]; if (T.state !== 0 || typeof fetch !== 'function') return; T.state = 1;
    fetch(T.url).then((r) => { if (!r.ok) throw new Error(k + ' music ' + r.status); return r.arrayBuffer(); })
      .then((b) => new Promise((res, rej) => { const pr = ac.decodeAudioData(b, res, rej); if (pr && pr.then) pr.then(res, rej); }))
      .then((buf) => { T.buf = buf; T.state = 2; if (T.want >= 0) { const late = ac.currentTime - T.want; T.want = -1; if (T.whole) startTheme(k, 0); else if (late < 2.5) startTheme(k, late); } })
      .catch(() => { T.state = -1; });
  }
  function startTheme(k, off) {
    stopTheme(0.05); const T = TUNES[k];
    const s = ac.createBufferSource(); s.buffer = T.buf; const g = ac.createGain(); g.gain.value = T.gain * (o.level ? o.level.music || 1 : 1);
    s.connect(g); g.connect(bus.music); const t0 = ac.currentTime + 0.01 + (T.wait || 0); s.start(t0, Math.max(0, off || 0));
    if (T.len) { g.gain.setValueAtTime(g.gain.value, t0 + T.len - 0.15); g.gain.linearRampToValueAtTime(0, t0 + T.len + 0.25); s.stop(t0 + T.len + 0.3); }
    themeSrc = s; themeG = g; s.onended = () => { if (themeSrc === s) themeSrc = null; };
  }
  function stopTheme(fade) {
    if (!themeSrc || !ac) return; const t = ac.currentTime, g = themeG.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + fade);
    try { themeSrc.stop(t + fade + 0.02); } catch (_) {} themeSrc = null;
  }
  function theme(on, k, fade) {
    if (!on) { for (const q in TUNES) TUNES[q].want = -1; stopTheme(fade || 0.5); return; }
    if (!live(k === 'load')) return; const T = TUNES[k || 'open'];
    if (T.state === 2) startTheme(k || 'open', 0); else { T.want = ac.currentTime; loadTheme(k || 'open'); }
  }
  // a press: makes the context live (it already exists: the game made it on this press) and starts the loading
  function warm() { live(); }

  // one clip by name, as cut (the Sound Lab's clip list): at its family's level, centred
  function playClip(name) {
    if (!live() || recState !== 2) return false;
    const fam = (REC.clips[name] && /^(bell|ping|chime)/.test(name)) ? 'ding' : /^flip/.test(name) ? 'flip' : 'hit';
    if (fam === 'ding') dst = bus.ding; else level(fam);
    clip(name, ac.currentTime + 0.002, 1, 1, 0, /^roll|^bell|^ping|^chime/.test(name) ? null : 0); return true;
  }
  return { flip, hit, roll, ding, cue, theme, bed, bedOff: () => bedStop(0.15), bedNow, warm, away, back, leave, enter, wake, playClip, pick, CUE, VARIANTS, setPick(p) { Object.assign(pick, p); }, recState: () => recState, themeState: () => TUNES.open.state, REC, recInfo: () => (rec ? { shift: rec.shift, k: rec.k, sr: rec.buf.sampleRate, len: rec.buf.length } : null) };
}

root.ASCENT_SOUNDS = { create, VARIANTS, REC };
})(typeof window !== 'undefined' ? window : globalThis);
