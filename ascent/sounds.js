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
   an AudioContext: until the player has pressed something, it is silent.
   ============================================================ */
(function (root) {
'use strict';

const VARIANTS = {
  flip: { a: 'Solenoid clack', b: 'Heavy thunk', c: 'Tight snap' },
  hit: { a: 'Rubber and wood', b: 'Steel ball', c: 'Soft and deep' },
  roll: { a: 'Low rumble', b: 'Grainy roll', c: 'Hollow cabinet' },
};

function create(sfx, opts) {
  const o = opts || {};
  // the owner's picks, 2026-11-25: the tight snap, the steel ball, the low rumble
  const pick = Object.assign({ flip: 'c', hit: 'b', roll: 'a' }, o.pick || {});
  let ac = null, out = null, noiseBuf = null, grainBuf = null, R = null, dst = null, bus = null;
  const lastHit = {};

  // the context exists only after a gesture made it (sfx.ensureAudio from the game's input handlers)
  function live() {
    if (!sfx || !sfx.isOn() || !sfx.out()) return false;
    if (!ac) {
      ac = sfx.ensureAudio(); out = sfx.out();
      bus = {}; for (const f of ['flip', 'hit', 'roll']) { bus[f] = ac.createGain(); bus[f].connect(out); }
      const sr = ac.sampleRate, n = sr * 2;
      noiseBuf = ac.createBuffer(1, n, sr); const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      // the grain: sparse clicks, each dying in a fraction of a millisecond, a ball over a wooden board's fibres
      grainBuf = ac.createBuffer(1, n, sr); const q = grainBuf.getChannelData(0); let amp = 0;
      for (let i = 0; i < n; i++) { if (Math.random() < 0.0016) amp = 0.4 + Math.random() * 0.6; amp *= 0.86; q[i] = (Math.random() * 2 - 1) * amp; }
    }
    if (ac.state === 'suspended' && ac.resume) { const pr = ac.resume(); if (pr && pr.catch) pr.catch(() => {}); }
    return true;
  }
  const jit = (k) => 1 + (Math.random() - 0.5) * 2 * k;

  // Each family plays through its own bus, levelled per version so that choosing by ear compares the sound, not its
  // loudness (measured offline through the game's master: tools in the brief). The targets, loudest 50 ms RMS:
  // a flipper -26 dBFS, a hard hit -26, a bumper -24, the ball rolling at full speed -32 (at a walk, about -40).
  // The old tones were -36 to -38: the machine is louder now and the rolling sits under every hit.
  const LEVEL = { flip: { a: 0.42, b: 0.21, c: 0.92 }, hit: { a: 1, b: 1, c: 1 }, roll: { a: 0.21, b: 0.32, c: 0.2 } };
  // the coils are loud by nature; these bring each one to its target
  const KIND = { bumper: 0.32, sling: 0.62, kick: 0.37, plunge: 0.42, steel: 0.75 };
  function level(f) { dst = bus[f]; bus[f].gain.value = (LEVEL[f][pick[f]] || 1) * (o.level ? o.level[f] || 1 : 1); }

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
  function flip(up) { if (!live()) return; level('flip'); const t = ac.currentTime + 0.002; (up ? FLIP[pick.flip].up : FLIP[pick.flip].down)(t); }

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
  function hit(kind, speed) {
    if (!live()) return;
    const now = ac.currentTime;
    if (lastHit[kind] != null && now - lastHit[kind] < 0.03) return;   // one sound a contact, not one a physics step
    lastHit[kind] = now; level('hit');
    if (KIND[kind]) { const kg = ac.createGain(); kg.gain.value = KIND[kind]; kg.connect(bus.hit); dst = kg; }
    const s = Math.max(0, Math.min(1, ((speed || 900) - 200) / 1600)), g = 0.18 + 0.82 * s;
    voice(pick.hit, kind, now + 0.002, g, s);
  }

  // ---- the ball travelling: noise whose colour and level follow its speed ----
  function buildRoll() {
    if (R) { try { R.src.stop(); R.grain.stop(); } catch (_) {} R.out.disconnect(); }
    const src = ac.createBufferSource(); src.buffer = noiseBuf; src.loop = true;
    const grain = ac.createBufferSource(); grain.buffer = grainBuf; grain.loop = true;
    // the table: one filter whose cutoff rises with speed ('c' adds a hollow resonance, 'b' grain)
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.Q.value = 0.9; lp.frequency.value = 200;
    const box = ac.createBiquadFilter(); box.type = 'peaking'; box.frequency.value = 260; box.Q.value = 4; box.gain.value = pick.roll === 'c' ? 12 : 0;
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
    level('roll'); mix.connect(bus.roll);
    src.start(); grain.start();
    R = { src, grain, lp, gTable, gbp, gGrain, gRail, out: mix, v: pick.roll };
  }
  // speed in table units a second; where: 'table', 'rail', 'water' or '' (silent)
  function roll(speed, where) {
    if (!live()) { if (R) { R.gTable.gain.value = 0; R.gGrain.gain.value = 0; R.gRail.gain.value = 0; } return; }
    if (!R || R.v !== pick.roll) buildRoll();
    const t = ac.currentTime, k = Math.max(0, Math.min(1, (speed || 0) / 1400)), tc = 0.05;
    const on = where && k > 0.02 ? 1 : 0, wet = where === 'water', rail = where === 'rail';
    const level = on * Math.pow(k, 1.2);
    const v = pick.roll;
    const cut = wet ? 180 + 120 * k : v === 'c' ? 160 + 380 * k : 140 + 640 * k;
    R.lp.frequency.setTargetAtTime(cut, t, tc);
    const tableG = rail ? 0.05 : (v === 'b' ? 0.16 : v === 'c' ? 0.2 : 0.26) * (wet ? 0.6 : 1);
    R.gTable.gain.setTargetAtTime(level * tableG, t, tc);
    R.gbp.frequency.setTargetAtTime(700 + 900 * k, t, tc);
    R.grain.playbackRate.setTargetAtTime(0.6 + 0.9 * k, t, tc);
    R.gGrain.gain.setTargetAtTime(v === 'b' && !wet && !rail ? level * 0.55 : 0, t, tc);
    R.gRail.gain.setTargetAtTime(rail ? level * 0.3 : 0, t, tc);
  }

  return { flip, hit, roll, pick, VARIANTS, setPick(p) { Object.assign(pick, p); } };
}

root.ASCENT_SOUNDS = { create, VARIANTS };
})(typeof window !== 'undefined' ? window : globalThis);
