/* Pinball Climb grey box: the shot map and the bots.

   They run the game's own SIM (climb/play.js loads in Node and hands it
   over), so they play exactly what a person plays: the same table, the same
   flippers, the same 480 Hz physics, the same rules.

   SHOT MAP
     From a ball cradled on each flipper (held up until the ball is still), the
     flipper is let go and pressed again after a delay; the delay is swept in
     4 ms steps. From a ball rolling down each inlane, the flip time is swept
     the same way. Each flip is scored by the first named shot the ball makes:
     ramp, orbit, loop, fuel (the fuel line to its top valve), flags, badges,
     booster, truck, wormhole, bumpers, lanes, shield, drain, nothing; and the
     failed tries, rampFail (up the ramp and rolled back out), orbitFail,
     loopFail, fuelFail. A shot's window is the run of delays that make it.

   GAME BOTS (seeded; the same seeds for every bot)
     idle      never flips. The floor.
     masher    hammers both flippers at random, 60-120 ms presses, 60-200 ms gaps.
     reflex    flips a side the instant the ball is on, or about to hit, a live
               flipper on that side: perfect reactions, no aim.
     aimer     the reflex player that also catches: it holds a flipper up to
               cradle a ball coming down on it, waits for it to settle, picks
               the shot the table needs (dock lit: the loop; a mission picked:
               the ramp; a mission running: its shots; low fuel: the fuel line;
               nothing picked: the flags), and fires the centre of that shot's
               window from the shot map. It goes for the skill shot too.
   KILL ROW: if the masher completes at least 70% as many missions as the
   aimer, timing does not decide the game.

   Usage:
     node tools/vpinball/climb-bots.js shots            the shot map
     node tools/vpinball/climb-bots.js bots [n] [maxS]  every bot, n seeded games each
     node tools/vpinball/climb-bots.js play <policy> [n] [firstSeed] [maxS]
*/
'use strict';
const SIM = require('../../climb/play.js');
const K = SIM.K, DT = SIM.DT, HZ = K.HZ;

// ---------- set-ups ----------
function playWorld(x, y, vx, vy, seed) {
  const w = SIM.create({ seed: seed || 1 });
  w.phase = 'play'; w.rail = -1; w.x = x; w.y = y; w.vx = vx || 0; w.vy = vy || 0;
  w.px = x; w.py = y; w.ax = x; w.ay = y;
  w.g.inPlay = true; w.g.saveT = -1; w.g.fuel = 6;
  return w;
}
const keys = (w, side, on) => SIM.setKeys(w, side === 'L' ? on : w.keyL && side !== 'L', side === 'R' ? on : w.keyR && side !== 'R');
// A ball held on a raised flipper until it is still.
function cradled(side) {
  const w = side === 'L' ? playWorld(232, 960) : playWorld(368, 960);
  SIM.setKeys(w, side === 'L', side === 'R');
  SIM.steps(w, HZ * 2);
  return w;
}
// A ball coming down an inlane at a typical feed speed.
function inlane(side, speed) {
  return side === 'L' ? playWorld(120, 925, 0, speed) : playWorld(480, 925, 0, speed);
}

const NAMED = new Set(['ramp', 'rampFail', 'orbit', 'orbitFail', 'loop', 'loopFail', 'fuel', 'fuelFail', 'flags', 'badges',
  'booster', 'truck', 'wormhole', 'drain', 'bumpers', 'lanes', 'shieldL', 'shieldR', 'outlane']);
// The outcome of one flip: the first named shot after it.
function outcome(w0, side, flipAt, holdMs) {
  const w = SIM.clone(w0);
  const hold = holdMs || 250;
  SIM.setKeys(w, false, false);
  w.events.length = 0;
  let wentUp = false;
  const trace = [];
  for (let i = 0; i < HZ * 4; i++) {
    const tms = i * 1000 / HZ;
    if (tms >= flipAt && tms < flipAt + hold) SIM.setKeys(w, side === 'L', side === 'R');
    else SIM.setKeys(w, false, false);
    SIM.stepOnce(w);
    if (i % 3 === 0) trace.push([+w.x.toFixed(1), +w.y.toFixed(1)]);
    for (const e of w.events) if (e.startsWith('S:') && NAMED.has(e.slice(2))) return { shot: e.slice(2), trace, t: tms };
    w.events.length = 0;
    if (w.phase !== 'play') return { shot: w.phase === 'drain' ? 'drain' : w.phase, trace, t: tms };
    if (w.y < 880) wentUp = true;
    if (wentUp && w.rail < 0 && !w.hold && w.y > 930 && w.vy > 0 && tms > flipAt + hold) {
      // came back down: onto the other flipper is a pass
      const other = side === 'L' ? w.x > 330 : w.x < 270;
      return { shot: other ? 'pass' : 'nothing', trace, t: tms };
    }
  }
  return { shot: 'nothing', trace, t: 4000 };
}

const SWEEP = { cradle: [0, 900], inlane: [0, 900] }, STEPMS = 4;
function shotMap(opts) {
  const o = opts || {};
  const cases = [];
  for (const side of ['L', 'R']) {
    cases.push({ name: side + ' cradle', side, w: cradled(side), range: SWEEP.cradle });
    cases.push({ name: side + ' inlane', side, w: inlane(side === 'L' ? 'L' : 'R', 420), range: SWEEP.inlane });
  }
  const out = [];
  for (const c of cases) {
    const rows = [];
    for (let tf = c.range[0]; tf <= c.range[1]; tf += STEPMS) {
      const r = outcome(c.w, c.side, tf);
      rows.push({ tf, shot: r.shot, trace: o.traces ? r.trace : null });
    }
    // windows: contiguous runs of the same shot
    const wins = {};
    let start = 0;
    for (let i = 1; i <= rows.length; i++) {
      if (i === rows.length || rows[i].shot !== rows[start].shot) {
        const s = rows[start].shot;
        (wins[s] = wins[s] || []).push([rows[start].tf, rows[i - 1].tf + STEPMS]);
        start = i;
      }
    }
    out.push({ name: c.name, side: c.side, rows, wins });
  }
  return out;
}
// The best timing for each shot from each case: the middle of its widest window.
function aimTable(map) {
  const t = {};
  for (const c of map) {
    t[c.name] = {};
    for (const [s, ws] of Object.entries(c.wins)) {
      const best = ws.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
      t[c.name][s] = { at: (best[0] + best[1]) / 2, width: best[1] - best[0], total: ws.reduce((a, b) => a + b[1] - b[0], 0) };
    }
  }
  return t;
}

function printShotMap(map) {
  const MAINS = ['ramp', 'orbit', 'loop', 'fuel', 'flags', 'badges', 'booster', 'truck', 'wormhole', 'bumpers', 'lanes', 'shieldL', 'shieldR', 'pass',
    'rampFail', 'orbitFail', 'loopFail', 'fuelFail', 'drain', 'outlane', 'nothing'];
  console.log('SHOT MAP  (window = flip delay in ms after the cradle is let go, or after the ball passes the inlane top; ' + STEPMS + ' ms steps)');
  for (const c of map) {
    console.log('\n' + c.name);
    for (const s of MAINS) {
      const ws = c.wins[s]; if (!ws) continue;
      const total = ws.reduce((a, b) => a + b[1] - b[0], 0);
      const widest = Math.max(...ws.map((x) => x[1] - x[0]));
      console.log('  ' + s.padEnd(10) + ('total ' + total + ' ms').padEnd(15) + ('widest ' + widest).padEnd(12) + ws.map((x) => x[0] + '-' + x[1]).join(' '));
    }
  }
}


// ============================================================
// GAME BOTS
// ============================================================
function rngFrom(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

// The reflex: which sides have the ball on, or about to hit, the top face of a live flipper.
const FL = SIM.FL;
function reflexSides(w) {
  let L = false, R = false;
  for (let i = 0; i < FL.length; i++) {
    if (!w.fn[i]) continue;
    const f = FL[i], ca = Math.cos(w.fa[i]), sa = Math.sin(w.fa[i]);
    const dx = w.x - f.px, dy = w.y - f.py;
    const t = (dx * ca + dy * sa) / f.len;
    if (t < 0.1 || t > 1.15) continue;
    const tc = Math.min(1, t);
    if (w.y > f.py + sa * f.len * tc) continue;
    const across = Math.abs(-dx * sa + dy * ca);
    if (across < f.r1 + (f.r2 - f.r1) * tc + K.R + 7) { if (f.side === 'L') L = true; else R = true; }
  }
  return [L, R];
}
function reflexStep(w, st) {
  const [L, R] = reflexSides(w);
  for (const [side, want] of [['L', L], ['R', R]]) {
    const s = st[side];
    if (w.t < s.until) continue;
    if (s.on) { s.on = false; s.until = w.t + 0.12; }
    else if (want) { s.on = true; s.until = w.t + 0.12; }
  }
  return [st.L.on, st.R.on];
}
const newReflex = () => ({ L: { on: false, until: 0 }, R: { on: false, until: 0 } });

// The pull that stops the plunge on the third countdown lamp: the middle of the range that does.
function skillPull() {
  const ok = [];
  for (let p = 0.2; p <= 0.5; p += 0.0005) {
    const w = SIM.create({ seed: 1 });
    SIM.launch(w, p);
    for (let i = 0; i < HZ * 3 && w.phase !== 'ready'; i++) SIM.stepOnce(w);
    if (w.phase === 'ready' && w.g.tubeTop === 3 && w.g.score > 0) ok.push(p);
  }
  return ok.length ? { pull: (ok[0] + ok[ok.length - 1]) / 2, lo: ok[0], hi: ok[ok.length - 1] } : null;
}

const CRADLE = { L: [205, 1006], R: [395, 1006] };
const SHOT_OF = { fuel: 'fuel', bumpers: 'fuel', ramp: 'ramp', flags: 'flags', badges: 'badges', booster: 'booster', orbit: 'orbit',
  truck: 'truck', loop: 'loop', shieldR: 'shieldR', wormhole: 'wormhole', outlanes: null };
// What the table wants shot next, in order.
function wanted(w) {
  const g = w.g, out = [];
  if (g.altitude >= 12) out.push('loop');
  if (g.mission) { const st = SIM.curStep(g); for (const s of st.shots) if (SHOT_OF[s]) out.push(SHOT_OF[s]); }
  else if (g.selected >= 0 && g.fuel > 0) out.push('ramp');
  else if (g.selected < 0) out.push('flags');
  if (g.fuel <= 2) out.push('ramp', 'fuel', 'truck');
  out.push('orbit', 'ramp', 'loop', 'booster');
  return out;
}
function aimerKeys(w, st, aim, sigma, r) {
  if (w.phase !== 'play' || w.rail >= 0 || w.hold) { st.still = 0; return [false, false]; }
  if (st.shot) {
    const t = (w.t - st.shot.t0) * 1000, sh = st.shot;
    if (t < sh.tf) return [false, false];                          // let go, and wait for it to roll
    if (t < sh.tf + 250) return [sh.side === 'L', sh.side === 'R'];
    st.shot = null; st.cool = w.t + 0.35; return [false, false];
  }
  // in a cradle and still: pick the shot
  for (const side of ['L', 'R']) {
    const c = CRADLE[side];
    if (Math.hypot(w.x - c[0], w.y - c[1]) < 16 && Math.hypot(w.vx, w.vy) < 25) {
      st.still = st.stillSide === side && Math.hypot(w.vx, w.vy) < 4 ? st.still + DT : 0; st.stillSide = side;
      if (st.still < 0.25) return [side === 'L', side === 'R'];
      const here = aim[side + ' cradle'], there = aim[(side === 'L' ? 'R' : 'L') + ' cradle'];
      const usable = (tab, s) => tab[s] && tab[s].width >= 8;
      const want = wanted(w);
      let pick = null;
      for (const s of want) {
        if (usable(here, s)) { pick = s; break; }
        if (usable(there, s) && usable(here, 'pass') && !st.passed) { pick = 'pass'; break; }
      }
      if (!pick) pick = side === 'L' ? 'orbit' : 'ramp';
      st.passed = pick === 'pass';
      st.picks[pick] = (st.picks[pick] || 0) + 1;
      st.shot = { side, tf: Math.max(0, here[pick].at + (sigma ? gauss(r) * sigma : 0)), t0: w.t, pick };
      if (st.onShot) st.onShot(w, st.shot);
      st.still = 0;
      return [false, false];
    }
  }
  // the ball is coming down into the lower field: raise the flipper it will land on, to catch it
  if (w.t > st.cool && w.y > 760 && w.vy > -80) {
    const tt = Math.max(0, (1000 - w.y) / Math.max(200, w.vy + 1));
    const xl = w.x + w.vx * tt;
    if (xl < 290) return [true, false];
    if (xl > 310) return [false, true];
    return reflexStep(w, st.rx);            // dead centre: no catch, flip as it passes
  }
  st.passed = st.passed && w.y > 800;
  return reflexStep(w, st.rx);
}

function play(policy, seed, maxT, aim, opts) {
  const o = opts || {};
  const w = SIM.create({ seed });
  const r = rngFrom(seed * 7919 + 13);
  const st = { rx: newReflex(), mL: { on: false, until: 0 }, mR: { on: false, until: 0 }, shot: null, still: 0, cool: 0, picks: {}, passed: false, result: {}, drainAt: {} };
  let maxAlt = 0, readySince = -1;
  const sigma = o.sigma || 0;
  st.onShot = o.onShot;
  while (w.phase !== 'over' && w.t < maxT) {
    if (w.phase === 'ready') {
      SIM.setKeys(w, false, false);
      if (readySince < 0) readySince = w.t;
      if (w.t - readySince > 0.4) {
        let pull = 1;
        if (policy === 'aimer' && w.g.skillOK && o.skill) pull = o.skill.pull + (sigma ? gauss(r) * sigma / 1000 / K.PULL_T : 0);
        SIM.launch(w, pull); readySince = -1;
      } else { SIM.stepOnce(w); }
      continue;
    }
    let keys = [false, false];
    if (policy === 'masher') {
      for (const m of [st.mL, st.mR]) if (w.t >= m.until) { m.on = !m.on; m.until = w.t + (m.on ? 0.06 + r() * 0.06 : 0.06 + r() * 0.14); }
      keys = [st.mL.on, st.mR.on];
    } else if (policy === 'reflex') {
      keys = w.phase === 'play' ? reflexStep(w, st.rx) : [false, false];
    } else if (policy === 'aimer') {
      keys = aimerKeys(w, st, aim, sigma, r);
    }
    SIM.setKeys(w, keys[0], keys[1]);
    const lx = w.x, ly = w.y;
    SIM.stepOnce(w);
    if (w.g.altitude > maxAlt) maxAlt = w.g.altitude;
    // what each aimed shot actually did: the first named shot after the flip, followed
    // until it happens, the ball is cradled again, or 4 s pass (a pass counts as 'none')
    if (st.shot && st.shot.pick && st.track !== st.shot) st.track = st.shot;
    const tr = st.track;
    if (tr && !tr.done && (w.t - tr.t0) * 1000 > tr.tf) {
      let res = null;
      for (const e of w.events) if (e.startsWith('S:') && e !== 'S:lanes') { res = e.slice(2); break; }
      if (!res && (w.t - tr.t0) > 4) res = 'none';
      if (!res && !st.shot && st.still > 0) res = 'none';
      if (res) { const k = tr.pick + '>' + res; st.result[k] = (st.result[k] || 0) + 1; tr.done = true; }
    }
    if (w.events.indexOf('S:drain') >= 0 || (w.events.indexOf('save') >= 0)) {
      const where = lx < 150 ? 'left outlane' : lx > 450 ? 'right outlane' : 'centre';
      st.drainAt[where] = (st.drainAt[where] || 0) + 1;
    }
    w.events.length = 0; w.notes.length = 0;
  }
  const s = w.stats, balls = s.balls + (w.phase === 'over' ? 0 : 1);
  return { seed, score: w.g.score, missions: s.missions, maxAlt, levels: s.levels, aborts: s.aborts, ballTime: +(s.ballTime / Math.max(1, balls)).toFixed(1),
    playTime: +s.ballTime.toFixed(1), drains: s.drains, drainsPerMin: +(s.drains / Math.max(1e-9, s.ballTime / 60)).toFixed(2), worms: s.worms,
    nudges: s.nudges, railNudges: s.railNudges, pockets: s.pockets, ramps: s.ramps, rampFails: s.rampFails, orbits: s.orbits, loops: s.loops,
    fuelLines: s.fuelLines, skill: s.skill, extraBalls: s.extraBalls, saves: s.saves, kickbacks: s.kickbacks, timedOut: w.phase !== 'over',
    picks: st.picks, result: st.result, drainAt: st.drainAt };
}

function summarise(policy, res) {
  const mean = (k) => res.reduce((a, g) => a + g[k], 0) / res.length;
  const pct = (f) => res.filter(f).length / res.length;
  return { policy, games: res.length, missions: +mean('missions').toFixed(2), anyMission: +pct((g) => g.missions > 0).toFixed(2),
    maxAlt: +mean('maxAlt').toFixed(2), levels: +mean('levels').toFixed(2), anyLevel: +pct((g) => g.levels > 0).toFixed(2),
    aborts: +mean('aborts').toFixed(2), ballTime: +mean('ballTime').toFixed(1), drainsPerMin: +(res.reduce((a, g) => a + g.drains, 0) / (res.reduce((a, g) => a + g.playTime, 0) / 60)).toFixed(2),
    worms: +mean('worms').toFixed(2), ramps: +mean('ramps').toFixed(1), rampFails: +mean('rampFails').toFixed(1), orbits: +mean('orbits').toFixed(1),
    loops: +mean('loops').toFixed(1), fuelLines: +mean('fuelLines').toFixed(1), score: Math.round(mean('score')), nudges: +mean('nudges').toFixed(2),
    railNudges: +mean('railNudges').toFixed(2), timedOut: res.filter((g) => g.timedOut).length, extraBalls: +mean('extraBalls').toFixed(2) };
}

module.exports = { SIM, playWorld, cradled, inlane, outcome, shotMap, aimTable, play, summarise, skillPull, reflexSides };

if (require.main === module) {
  const [cmd = 'shots'] = process.argv.slice(2);
  if (cmd === 'shots') {
    const map = shotMap({ traces: process.argv.includes('--traces') });
    printShotMap(map);
    if (process.argv.includes('--traces')) {
      const fs = require('fs');
      const tr = [];
      const col = { ramp: '#fff', orbit: '#5AA2EE', loop: '#57D38C', fuel: '#E8B22E', flags: '#ff8', badges: '#B79AF2', booster: '#c6f', truck: '#fa0',
        wormhole: '#f44', bumpers: '#F0904A', rampFail: '#888', orbitFail: '#357', loopFail: '#363', fuelFail: '#763', drain: '#f00', nothing: '#444' };
      const pick = process.argv[process.argv.indexOf('--traces') + 1] || 'L cradle';
      for (const c of map) if (c.name === pick) c.rows.forEach((r, i) => { if (i % 2 === 0) tr.push({ pts: r.trace, c: col[r.shot] || '#0ff', w: 1 }); });
      fs.writeFileSync(process.argv[process.argv.length - 1], JSON.stringify(tr));
    }
  }
  if (cmd === 'play' || cmd === 'bots') {
    const args = process.argv.slice(3).filter((a) => !a.startsWith('--'));
    const policies = cmd === 'bots' ? ['idle', 'masher', 'reflex', 'aimer'] : [args.shift()];
    const n = +(args[0] || 100), first = cmd === 'bots' ? 1 : +(args[1] || 1), maxT = +(cmd === 'bots' ? args[1] || 1500 : args[2] || 1500);
    const sigArg = process.argv.find((a) => a.startsWith('--sigma='));
    const sigma = sigArg ? +sigArg.split('=')[1] : 0;
    const map = shotMap(), aim = aimTable(map), skill = skillPull();
    if (process.argv.includes('--aim')) console.log(JSON.stringify(aim, null, 1), skill);
    const rows = [];
    for (const policy of policies) {
      const res = [];
      for (let i = 0; i < n; i++) {
        const g = play(policy, first + i, maxT, aim, { skill, sigma });
        res.push(g);
        if (process.argv.includes('--each')) console.log(JSON.stringify(Object.assign({ policy }, g, { pockets: g.pockets.slice(0, 4) })));
      }
      const sum = summarise(policy + (policy === 'aimer' && sigma ? ' sigma ' + sigma : ''), res);
      rows.push(sum);
      const pk = {}; res.forEach((g) => g.pockets.forEach((p) => { const k = Array.isArray(p) ? p.map((v) => typeof v === 'number' ? Math.round(v / 20) * 20 : v).join(',') : p; pk[k] = (pk[k] || 0) + 1; }));
      sum.pocketsAt = Object.entries(pk).sort((a, b) => b[1] - a[1]).slice(0, 6).map((e) => e[0] + ' x' + e[1]).join('  ');
      const add = (key) => { const o = {}; res.forEach((g) => Object.entries(g[key]).forEach(([k, v]) => { o[k] = (o[k] || 0) + v; })); return o; };
      sum.drainAt = add('drainAt');
      if (policy === 'aimer') {
        sum.picks = add('picks');
        const rr = add('result'), byPick = {};
        for (const [k, v] of Object.entries(rr)) { const [p, o] = k.split('>'); (byPick[p] = byPick[p] || {})[o] = v; }
        sum.aimed = Object.fromEntries(Object.entries(byPick).map(([p, o]) => { const tot = Object.values(o).reduce((a, b) => a + b, 0);
          return [p, ((o[p === 'pass' ? 'none' : p] || 0) / tot * 100).toFixed(0) + '% of ' + tot + ' (' + Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k2, v2]) => k2 + ' ' + v2).join(', ') + ')']; }));
      }
      console.log(JSON.stringify(sum));
    }
  }
}

