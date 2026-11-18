/* Pinball climb grey box: the bots.

   They run the game's own SIM (vpinball/play.js loads in Node and hands it
   over), so they play exactly what a person plays: same table, same flippers,
   same 480 Hz physics, three balls, the drain at the bottom.

     idle      never flips. The floor: how far the launch alone gets you.
     masher    hammers both sides at random, 60-120 ms presses, 60-200 ms gaps.
               Kill row 2 of the Question Set: if this climbs at least 70% as
               high as the best timing bot, timing does not decide the game.
     reflex    flips a side the instant the ball is on the top face of a live
               flipper on that side: perfect reactions, no aiming.
     sloppy    the reflex player, every press landing 30-100 ms late: a
               person's reaction and timing error. If it does as well as the
               reflex player, precision does not matter.
     gate      the reflex player, and it also holds a live flipper UP while the
               ball rises toward it from below, so the ball passes the raised
               tip, then lets go to catch it coming down. gatesloppy: the same,
               30-100 ms late.
     planner   every 42 ms it tries six inputs (nothing, a tap left, right or
               both, a hold left or right) on a copy of the world, lets the
               reflex player carry on for 2 s, and takes the input that leaves
               the ball highest: the reflex player plus aiming.

   Usage: node tools/vpinball/bots.js <policy> <games> [firstSeed] [maxSeconds]
   Prints one JSON line per game, then a summary line. */
'use strict';
const SIM = require('../../vpinball/play.js');

const STEP = SIM.DT;
const DEC = 20;                      // steps between decisions (~42 ms)
const TAP = Math.round(0.15 / STEP);

function rngFrom(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// The reflex: which sides have the ball sitting on, or about to hit, the top
// face of a live flipper.
const FL = SIM.FL;
function reflexSides(w) {
  let L = false, R = false;
  for (let i = 0; i < FL.length; i++) {
    if (!w.fn[i]) continue;
    const f = FL[i], ca = Math.cos(w.fa[i]), sa = Math.sin(w.fa[i]);
    const dx = w.x - f.px, dy = w.y - f.py;
    const t = (dx * ca + dy * sa) / f.len;             // along the flipper, 0 at the pivot
    if (t < 0.1 || t > 1.15) continue;
    const tc = Math.min(1, t);
    if (w.y > f.py + sa * f.len * tc) continue;        // under the flipper: nothing to hit
    const across = Math.abs(-dx * sa + dy * ca);
    if (across < f.r1 + (f.r2 - f.r1) * tc + SIM.K.R + 7) { if (f.side === 'L') L = true; else R = true; }
  }
  return [L, R];
}
// The gate: hold a live flipper up while the ball is rising toward it from
// below, so it passes under the raised tip instead of hitting the flipper's
// underside; let go once it is past, to catch it on the way down.
function gateSides(w) {
  let L = false, R = false;
  if (w.vy > -120) return [L, R];
  for (let i = 0; i < FL.length; i++) {
    if (!w.fn[i]) continue;
    const f = FL[i];
    const tx = f.px + Math.cos(f.rest) * f.len;
    const x0 = Math.min(f.px, tx) - 45, x1 = Math.max(f.px, tx) + 45;
    if (w.x < x0 || w.x > x1 || w.y < f.py - 5 || w.y > f.py + 130) continue;
    if (f.side === 'L') L = true; else R = true;
  }
  return [L, R];
}
function reflexStep(w, st) {
  // one decision for the reflex player; returns the keys to hold
  const [L, R] = reflexSides(w);
  for (const [side, want] of [['L', L], ['R', R]]) {
    const s = st[side];
    if (w.t < s.until) continue;                       // a press in progress, or its cooldown
    if (s.on) { s.on = false; s.until = w.t + 0.12; }  // release, then 120 ms before the next press
    else if (want) { s.on = true; s.until = w.t + 0.12; }
  }
  return [st.L.on, st.R.on];
}
const newReflex = () => ({ L: { on: false, until: 0 }, R: { on: false, until: 0 } });

const CANDS = [
  { L: 0, R: 0, hold: false }, { L: 1, R: 0, hold: false }, { L: 0, R: 1, hold: false },
  { L: 1, R: 1, hold: false }, { L: 1, R: 0, hold: true }, { L: 0, R: 1, hold: true },
];
const RHORIZON = Math.round(2.0 / STEP);
function rollout(w0, c) {
  const w = SIM.clone(w0), rs = newReflex();
  SIM.setKeys(w, c.L, c.R);
  let minY = w.y, tail = 0, tailN = 0;
  const holdFor = c.hold ? Math.round(0.6 / STEP) : TAP;
  for (let i = 0; i < RHORIZON; i++) {
    if (i === holdFor) SIM.setKeys(w, 0, 0);
    if (i > holdFor && i % DEC === 0) { const k = reflexStep(w, rs); SIM.setKeys(w, k[0], k[1]); }
    SIM.stepOnce(w);
    if (w.phase === 'won') return -1e5 + i;
    if (w.phase === 'drain' || w.phase === 'over') return 3000 + w0.y;
    if (w.phase === 'roll' && w.y < minY) minY = w.y;
    if (i > RHORIZON - 240) { tail += w.y; tailN++; }
  }
  return 0.3 * minY + 0.7 * (tail / (tailN || 1));
}
function plan(w, st) {
  let best = 0, bestS = Infinity;
  for (let k = 0; k < CANDS.length; k++) {
    const s = rollout(w, CANDS[k]) + (k === 0 ? -0.5 : 0);   // ties go to doing nothing
    if (s < bestS) { bestS = s; best = k; }
  }
  return CANDS[best];
}

function play(policy, seed, maxT) {
  const w = SIM.create({ seed });
  const r = rngFrom(seed * 7919 + 13);
  const st = { rx: newReflex(), queue: [], mL: { on: false, until: 0 }, mR: { on: false, until: 0 } };
  let best = 0;
  while (w.phase !== 'over' && w.phase !== 'won' && w.t < maxT) {
    if (w.phase === 'ready') {
      SIM.setKeys(w, 0, 0);
      for (let i = 0; i < 48; i++) SIM.stepOnce(w);       // a beat before the launch
      SIM.launch(w);
    }
    if (policy === 'masher') {
      for (const [side, m] of [['L', st.mL], ['R', st.mR]]) {
        if (w.t >= m.until) { m.on = !m.on; m.until = w.t + (m.on ? 0.06 + r() * 0.06 : 0.06 + r() * 0.14); }
        void side;
      }
      SIM.setKeys(w, st.mL.on, st.mR.on);
    } else if (policy === 'reflex' || policy === 'sloppy') {
      if (w.phase === 'roll') {
        const k = reflexStep(w, st.rx);
        if (policy === 'reflex') SIM.setKeys(w, k[0], k[1]);
        else st.queue.push({ at: w.t + 0.03 + r() * 0.07, L: k[0], R: k[1] });
      } else SIM.setKeys(w, 0, 0);
    } else if (policy === 'gate' || policy === 'gatesloppy') {
      if (w.phase === 'roll') {
        const k = reflexStep(w, st.rx), g = gateSides(w);
        const L = k[0] || g[0], R = k[1] || g[1];
        if (policy === 'gate') SIM.setKeys(w, L, R);
        else st.queue.push({ at: w.t + 0.03 + r() * 0.07, L, R });
      } else SIM.setKeys(w, 0, 0);
    } else if (policy === 'planner') {
      if (w.phase === 'roll') { const c = plan(w, st); SIM.setKeys(w, c.L, c.R); }
      else SIM.setKeys(w, 0, 0);
    }
    for (let i = 0; i < DEC; i++) {
      if (st.queue.length && w.t >= st.queue[0].at) { const q = st.queue.shift(); SIM.setKeys(w, q.L, q.R); }
      SIM.stepOnce(w);
      if (w.phase === 'roll') best = Math.max(best, SIM.progress(w.y));
      if (w.phase === 'won' || w.phase === 'over') break;
    }
    w.events.length = 0;
  }
  if (w.phase === 'won') best = 1;
  return { seed, won: w.phase === 'won', best: +best.toFixed(3), t: +w.t.toFixed(1),
           ball: w.phase === 'won' ? w.ballNo : null, timedOut: w.phase !== 'won' && w.phase !== 'over', ...w.stats };
}

if (require.main === module) {
  const [policy = 'idle', n = '10', first = '1', maxT = '240'] = process.argv.slice(2);
  const res = [];
  for (let i = 0; i < +n; i++) {
    const g = play(policy, +first + i, +maxT);
    res.push(g); console.log(JSON.stringify(Object.assign({ policy }, g)));
  }
  const mean = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1);
  const wins = res.filter((g) => g.won);
  console.log(JSON.stringify({ summary: policy, games: res.length, winRate: +(wins.length / res.length).toFixed(3),
    meanBest: +mean(res.map((g) => g.best)).toFixed(3), medianBest: res.map((g) => g.best).sort((a, b) => a - b)[Math.floor(res.length / 2)],
    meanWinTime: wins.length ? +mean(wins.map((g) => g.t)).toFixed(1) : null, meanNudges: +mean(res.map((g) => g.nudges)).toFixed(2),
    meanHoles: +mean(res.map((g) => g.holes)).toFixed(2), meanBumps: +mean(res.map((g) => g.bumps)).toFixed(1), pockets: res.flatMap((g) => g.pockets), timedOut: res.filter((g) => g.timedOut).length }));
}
module.exports = { play };
