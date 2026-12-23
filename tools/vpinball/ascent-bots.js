/* Ascent, milestone 1 (the training centre): the shot map and the bots.

   They run the game's own SIM (ascent/play.js loads in Node and hands it
   over), so they play exactly what a person plays: the same world, the same
   flippers, the same 480 Hz physics, the same oxygen.

   SHOT MAP, per room
     From a ball cradled on each flipper (held up until it is still), the
     flipper is let go and pressed again after a delay, swept in 4 ms steps.
     Each flip is scored by the first named thing the ball does: neck (into
     the room's exit ramp and up it), neckFail (into it and rolled back), can
     (an oxygen canister), load (up the loading ramp to the centrifuge's
     loading point, with the time it took), scoop, weights, bumpers, suit,
     hatch, screens, fall (down the centre drain to the room below), foot (out
     of the machine's foot), pass (onto the other flipper), nothing.
     In the pool the vents are held on for the map: a vent that is off
     changes the shot, and the aimer waits for one that is on.
     The gym's map is made with its gate open (so it shows the ramp); a second
     map, the DRILL MAP, is made with the gate closed, in 2 ms steps: for each
     flip, which weights and pennants it knocks down, how many dumbbell hits it
     makes, and whether it strikes the gate. That is the gym's reachability
     check: each drill needs a shot from a cradle with a usable window.

   GAME BOTS (seeded; the same seeds for every bot)
     idle      never flips. The floor.
     masher    hammers both flippers at random, 60-120 ms presses, 60-200 ms gaps.
     reflex    flips a side the instant the ball is on, or about to hit, a live
               flipper on that side: perfect reactions, no aim.
     aimer     the reflex player that also catches: it cradles a ball coming
               down, waits for it to settle, picks the shot (the neck; or, by
               its refill policy, a lit canister; in the hall, the loading ramp
               timed to the cup), and fires the middle of that shot's window
               with Gaussian timing noise sigma. In the pool it waits for the
               vent it needs to be on; in the hall it waits for the cup.
               In the gym, while the gate is closed, it does the drills: from
               the drill map it picks the drill and the flip delay that do the
               most of a drill per shot (a standing weight or pennant, or
               dumbbell hits), passing to the other flipper when that side is
               much better, and only then the ramp. Before each launch it uses
               lane change to move an unlit lane under the tube's exit.
     refill policies for the aimer: never, low (below LOW s of oxygen), always.

   Usage:
     node tools/vpinball/ascent-bots.js shots                 the shot map and the gym's drill map
     node tools/vpinball/ascent-bots.js bots [n] [maxS]       every bot and policy, n seeded runs each
     node tools/vpinball/ascent-bots.js play <policy> [n] [first] [maxS] [--sigma=15] [--refill=low]
*/
'use strict';
const SIM = require('../../ascent/play.js');
const K = SIM.K, DT = SIM.DT, HZ = K.HZ;
const LOW = 0.42 * K.O2_MAX;  // the refill-when-low policy's threshold: 42% of a full tank

// ---------- set-ups ----------
function playWorld(x, y, seed) {
  const w = SIM.create({ seed: seed || 1 });
  w.phase = 'play'; w.rail = -1; w.hold = -1; w.x = x; w.y = y; w.vx = 0; w.vy = 0;
  w.px = x; w.py = y; w.ax = x; w.ay = y; w.g.inPlay = true; w.room = SIM.roomOf(y); w.canT.fill(-99);
  w.g.stage = SIM.ROOMS[w.room].stage || 0;
  return w;
}
// THE ROCKET (2026-11-29): a rocket room as the ball finds it there (the rooms below it done long ago: on the pad 1 g, the
// fuel tanks 1.3 g, the capsule 0.6 g), its own gate open or shut
function rocketState(w, room, gate) {
  if (room < 3) return;
  SIM.skipTo(w, room);
  if (gate === 'closed') return;
  const k = room - 3, g = w.g;
  g.drillR[k] = [0, 0, 0]; g.gateRAt[k] = 0; g.gateRNoted[k] = true;
  if (k === 0) { g.igniteAt = g.liftAt = 0; g.igniteNoted = g.liftNoted = true; }
}
const CRADLE_X = { L: 200.4, R: 399.6 }, CRADLE_LY = 866.2;
function cradled(room, side, gate) {
  const y0 = SIM.ROOMS[room].y0;
  const w = playWorld(side === 'L' ? 232 : 368, y0 + 820);
  if (room === 0 && gate !== 'closed') { w.g.drill = [0, 0, 0]; w.g.gateAt = 0; w.g.gateNoted = true; }
  if (room === 1 && gate !== 'closed') { w.g.drillT = [0, 0, 0]; w.g.hatchAt = 0; w.g.hatchNoted = true; }
  if (room === 2 && gate !== 'closed') { w.g.drillH = [0, 0, 0]; w.g.gateHAt = 0; w.g.gateHNoted = true; }
  rocketState(w, room, gate);
  SIM.setKeys(w, side === 'L', side === 'R'); SIM.steps(w, HZ * 2.5);
  return w;
}
const NAMED = new Set(['booth', 'neck', 'neckFail', 'can', 'centrifuge', 'loadMiss', 'loadBack', 'scoop', 'weights', 'bumpers', 'suit', 'hatch', 'screens', 'fall', 'foot', 'gateHit', 'backstroke', 'hatchHit', 'hallHit', 'rocketHit', 'lap', 'trackFail', 'vault']);
// The outcome of one flip: the first named thing after it.
function outcome(w0, side, flipAt, holdMs) {
  const w = SIM.clone(w0), room = w.room, y0 = SIM.ROOMS[room].y0;
  const hold = holdMs || 250;
  SIM.setKeys(w, false, false); w.events.length = 0;
  let wentUp = false;
  for (let i = 0; i < HZ * 4; i++) {
    const tms = i * 1000 / HZ;
    const on = tms >= flipAt && tms < flipAt + hold;
    SIM.setKeys(w, on && side === 'L', on && side === 'R');
    SIM.stepOnce(w);
    // (the capsule's way up since 2026-12-05 is the ride through the window, and under K.ORBIT_WIN 'exam' only the exam's ride
    // wins: off the exam the kicker sends the ball back out, and the map never saw a way up from the capsule. The shot is the
    // ball in the GO lane's mouth)
    if (room === 5 && SIM.RAMP_O && w.rail === SIM.RAMP_O.id) return { shot: 'neck', t: tms - flipAt };
    // (the gym re-divided, 2026-12-08: the way up is the climbing ramp onto the climbing frame's deck, or the locker up into
    // it, with the rope lit: every ball on the deck comes to the rope's kicker in its lowest corner, and the climb from the
    // deck takes longer than this map's 4 s. The shot is the ball onto the deck; the ramp rolled back is neckFail)
    // (junction-organic, 2026-12-11: the way up is THE LEFT RAMP, SIM.CHAN; the shot is the ball into its mouth, open)
    if (room === 0 && SIM.CHAN) for (const e of w.events) if (e === 'S:chanIn' && SIM.gateOpen(w)) return { shot: 'neck', t: tms - flipAt };
    if (room === 0 && SIM.GP.div && !SIM.CHAN) for (const e of w.events) {
      if ((e === 'S:climb' || e === 'S:locker') && SIM.gateOpen(w)) return { shot: 'neck', t: tms - flipAt };
      if (e === 'S:climbFail') return { shot: 'neckFail', t: tms - flipAt };
    }
    for (const e of w.events) if (e === 'S:vent0' || e === 'S:vent1') { if (w.tVent == null) w.tVent = tms - flipAt; }
    for (const e of w.events) if (e.startsWith('S:') && NAMED.has(e.slice(2))) {
      let s = e.slice(2);
      if (s === 'centrifuge' || s === 'loadMiss') return { shot: 'load', t: tms - flipAt };
      if (s === 'booth') s = 'can';      // (pool-div: the control booth at the air line's top, resting, is the tank's canister shot all the same)
      if (w.tVent != null && (s === 'neck' || s === 'can')) return { shot: s, t: w.tVent, via: 'vent' };
      // a shot that only glanced a target on its way: follow it to where it goes, for the ones that matter
      if (s === 'screens' || s === 'hatch' || s === 'bumpers' || s === 'suit' || s === 'weights') { w.firstHit = w.firstHit || s; continue; }
      return { shot: s, t: tms - flipAt, via: w.firstHit };
    }
    w.events.length = 0;
    if (w.phase !== 'play') return { shot: w.phase, t: tms - flipAt };
    if (w.y < y0 + 760) wentUp = true;
    if (wentUp && w.rail < 0 && w.hold < 0 && w.y > y0 + 820 && w.vy > 0 && tms > flipAt + hold) {
      const other = side === 'L' ? w.x > 330 : w.x < 270;
      return { shot: other ? 'pass' : (w.firstHit || 'nothing'), t: tms - flipAt };
    }
  }
  return { shot: w.firstHit || 'nothing', t: 4000 };
}

const SWEEP = [150, 1100], STEPMS = 4;
function shotMap() {
  const out = [];
  const save = K.VENT_FORCE; K.VENT_FORCE = true;
  for (let room = 0; room < SIM.ROOMS.length; room++) for (const side of ['L', 'R']) {
    const w = cradled(room, side), rows = [];
    for (let tf = SWEEP[0]; tf <= SWEEP[1]; tf += STEPMS) { const r = outcome(w, side, tf); rows.push({ tf, shot: r.shot, t: r.t, via: r.via === 'vent' }); }
    const wins = {};
    let start = 0;
    for (let i = 1; i <= rows.length; i++) {
      if (i === rows.length || rows[i].shot !== rows[start].shot) {
        const s = rows[start].shot, seg = rows.slice(start, i);
        (wins[s] = wins[s] || []).push([rows[start].tf, rows[i - 1].tf + STEPMS, seg.reduce((a, r) => a + r.t, 0) / seg.length, seg.filter((r) => r.via).length / seg.length]);
        start = i;
      }
    }
    out.push({ name: SIM.ROOMS[room].key + ' ' + side, room, side, rows, wins });
  }
  K.VENT_FORCE = save;
  return out;
}
// The best timing for each shot from each cradle: the middle of its widest window, and how long the shot takes.
function aimTable(map) {
  const t = {};
  for (const c of map) {
    t[c.name] = {};
    for (const [s, ws] of Object.entries(c.wins)) {
      const best = ws.reduce((a, b) => (b[1] - b[0] > a[1] - a[0] ? b : a));
      t[c.name][s] = { at: (best[0] + best[1]) / 2, width: best[1] - best[0], total: ws.reduce((a, b) => a + b[1] - b[0], 0), travel: best[2], via: best[3] > 0.5 };
    }
  }
  return t;
}
function printShotMap(map) {
  const MAINS = ['neck', 'neckFail', 'load', 'loadBack', 'can', 'scoop', 'weights', 'bumpers', 'suit', 'hatch', 'screens', 'pass', 'fall', 'foot', 'nothing'];
  console.log('SHOT MAP  (window = flip delay in ms after the cradle is let go; ' + STEPMS + ' ms steps; pool vents held on)');
  for (const c of map) {
    console.log('\n' + c.name);
    for (const s of MAINS) {
      const ws = c.wins[s]; if (!ws) continue;
      const total = ws.reduce((a, b) => a + b[1] - b[0], 0), widest = Math.max(...ws.map((x) => x[1] - x[0]));
      console.log('  ' + s.padEnd(10) + ('total ' + total + ' ms').padEnd(15) + ('widest ' + widest).padEnd(12) + ws.map((x) => x[0] + '-' + x[1]).join(' '));
    }
  }
}

// ---------- the gym's drill map: the gate closed, 2 ms steps ----------
// For each flip from each cradle: which drop targets go down (0-2 the weights, 3-5 the pennants), how many
// dumbbell hits, whether it strikes the gate, whether it ends at the foot, all before the ball is back down.
// (2026-12-05: to 1000, was 720. In a flipper house the cradle sits 5.7 nearer the pivot, so a ball let go takes longer to roll to
// where it is struck: the capsule's left flipper's life ramp window runs 690-790 ms, and a map cut at 720 saw a third of it. The
// aimer, aiming at the middle of what it saw, missed the mission it was on: orbit 58% with the wider map, 20% without)
const DSTEP = 2, DSWEEP = [150, 1000];
function drillOutcome(w0, side, flipAt, hold) {
  const w = SIM.clone(w0), y0 = SIM.ROOMS[0].y0; hold = hold || 250;
  SIM.setKeys(w, false, false); w.events.length = 0;
  const r = { drops: [], bumps: 0, door: 0, foot: 0, lanes: 0 }; let up = false;
  for (let i = 0; i < HZ * 3; i++) {
    const tms = i * 1000 / HZ, on = tms >= flipAt && tms < flipAt + hold;
    SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
    for (const e of w.events) { if (e === 'bump' && w.room === 0) r.bumps++; else if (e === 'S:gateHit') r.door = 1; else if (e === 'S:lanes') r.lanes++; }
    w.events.length = 0;
    if (w.phase !== 'play') { if (w.phase === 'drain') r.foot = 1; break; }
    if (w.room !== 0) break;
    if (w.y < y0 + 760) up = true;
    if (up && w.rail < 0 && w.y > y0 + 840 && tms > flipAt + hold) break;
  }
  for (let k = 0; k < 6; k++) if (!w.drops[k]) r.drops.push(k);
  return r;
}
function drillMap() {
  const out = {};
  for (const side of ['L', 'R']) {
    const w = cradled(0, side, 'closed'), rows = [];
    for (let tf = DSWEEP[0]; tf <= DSWEEP[1]; tf += DSTEP) rows.push(Object.assign({ tf }, drillOutcome(w, side, tf)));
    out[side] = rows;
  }
  return out;
}
// windows (consecutive flip delays) where f(row) holds
function windowsOf(rows, f) {
  const wins = []; let a = -1;
  for (let i = 0; i <= rows.length; i++) { const on = i < rows.length && f(rows[i]); if (on && a < 0) a = i; if (!on && a >= 0) { wins.push([rows[a].tf, rows[i - 1].tf + DSTEP]); a = -1; } }
  return wins;
}
function printDrillMap(dm) {
  console.log('\nDRILL MAP, the gym with its gate closed  (2 ms steps; a window is the flip delays that do it)');
  const lines = [['weights 0 (top)', (r) => r.drops.includes(0)], ['weights 1', (r) => r.drops.includes(1)], ['weights 2', (r) => r.drops.includes(2)], ['weights, any', (r) => r.drops.some((k) => k < 3)],
    ['pennants 3 (top)', (r) => r.drops.includes(3)], ['pennants 4', (r) => r.drops.includes(4)], ['pennants 5', (r) => r.drops.includes(5)], ['pennants, any', (r) => r.drops.some((k) => k >= 3)],
    ['dumbbells, 1+ hit', (r) => r.bumps >= 1], ['dumbbells, 3+ hits', (r) => r.bumps >= 3], ['the gate', (r) => r.door], ['lanes', (r) => r.lanes], ['foot', (r) => r.foot]];
  for (const side of ['L', 'R']) {
    console.log('\ngym ' + side + '  (mean dumbbell hits a flip ' + (dm[side].reduce((a, r) => a + r.bumps, 0) / dm[side].length).toFixed(2) + ')');
    for (const [name, f] of lines) { const ws = windowsOf(dm[side], f); if (!ws.length) continue; const tot = ws.reduce((a, b) => a + b[1] - b[0], 0), wid = Math.max(...ws.map((x) => x[1] - x[0]));
      console.log('  ' + name.padEnd(20) + ('total ' + tot + ' ms').padEnd(15) + ('widest ' + wid).padEnd(12) + ws.filter((x) => x[1] - x[0] >= 4).map((x) => x[0] + '-' + x[1]).join(' ')); }
  }
}
// ---------- the tank's drill map: the hatch shut, the vents held on, 2 ms steps ----------
// For each flip from each tank cradle: which backstroke flags go down (6-8), how many hits on the suit's boots, the
// rides up each bubble column, whether it bangs the hatch, whether it falls to the gym, all before the ball is back down.
function drillOutcomeT(w0, side, flipAt, hold) {
  const w = SIM.clone(w0), y0 = SIM.ROOMS[1].y0; hold = hold || 250;
  SIM.setKeys(w, false, false); w.events.length = 0;
  const r = { drops: [], suit: 0, rides: [0, 0], hatch: 0, fall: 0, lanes: 0, can: 0, bumps: 0, buoys: [0, 0, 0], capsule: 0 }; let up = false;
  for (let i = 0; i < HZ * 3; i++) {
    const tms = i * 1000 / HZ, on = tms >= flipAt && tms < flipAt + hold;
    SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
    for (let k = 3; k < 6; k++) if (w.bumpT[k] === w.t) r.buoys[k - 3] = 1;
    for (const e of w.events) { if (e === 'S:suit') r.suit++; else if (e === 'bump') r.bumps++; else if (e === 'S:hatch') r.capsule++; else if (e === 'S:ride0') r.rides[0]++; else if (e === 'S:ride1') r.rides[1]++; else if (e === 'S:hatchHit') r.hatch = 1; else if (e === 'S:lanes') r.lanes++; else if (e === 'S:can') r.can = 1; }
    w.events.length = 0;
    if (w.phase !== 'play') break;
    if (w.room !== 1) { if (w.room === 0) r.fall = 1; break; }
    if (w.hold >= 0) break;
    if (w.y < y0 + 760) up = true;
    if (up && w.rail < 0 && w.y > y0 + 840 && tms > flipAt + hold) break;
  }
  for (let k = 6; k < 9; k++) if (!w.drops[k]) r.drops.push(k);
  return r;
}
function drillMapT(vents) {
  const out = {}, save = K.VENT_FORCE; K.VENT_FORCE = vents == null ? true : vents;
  for (const side of ['L', 'R']) {
    const w = cradled(1, side, 'closed'), rows = [];
    for (let tf = DSWEEP[0]; tf <= DSWEEP[1]; tf += DSTEP) rows.push(Object.assign({ tf }, drillOutcomeT(w, side, tf)));
    out[side] = rows;
  }
  K.VENT_FORCE = save;
  return out;
}
function printDrillMapT(dm) {
  console.log('\nDRILL MAP, the tank with its hatch shut, the vents held on  (2 ms steps)');
  const lines = [['backstroke 6 (top)', (r) => r.drops.includes(6)], ['backstroke 7', (r) => r.drops.includes(7)], ['backstroke 8', (r) => r.drops.includes(8)], ['backstroke, any', (r) => r.drops.length > 0],
    ['suit', (r) => r.suit > 0], ['capsule hatch', (r) => r.capsule > 0], ['lifebuoy 1', (r) => r.buoys[0]], ['lifebuoy 2', (r) => r.buoys[1]], ['lifebuoy 3', (r) => r.buoys[2]], ['lifebuoys 3+ hits', (r) => r.bumps >= 3], ['ride, left column', (r) => r.rides[0] > 0], ['ride, right column', (r) => r.rides[1] > 0], ['the hatch', (r) => r.hatch], ['canister', (r) => r.can], ['lanes', (r) => r.lanes], ['fall', (r) => r.fall]];
  for (const side of ['L', 'R']) {
    console.log('\ntank ' + side);
    for (const [name, f] of lines) { const ws = windowsOf(dm[side], f); if (!ws.length) continue; const tot = ws.reduce((a, b) => a + b[1] - b[0], 0), wid = Math.max(...ws.map((x) => x[1] - x[0]));
      console.log('  ' + name.padEnd(20) + ('total ' + tot + ' ms').padEnd(15) + ('widest ' + wid).padEnd(12) + ws.filter((x) => x[1] - x[0] >= 4).map((x) => x[0] + '-' + x[1]).join(' ')); }
  }
}
// THE HALL, the same way (2026-11-28, before its treatment): what each flip delay reaches in the simulator hall, the
// loading ramp still open. Screens by id (2-5), beacon hits, the simulator scoop, the flag bank, the loading ramp.
function drillOutcomeH(w0, side, flipAt, hold) {
  const w = SIM.clone(w0), y0 = SIM.ROOMS[2].y0; hold = hold || 250;
  SIM.setKeys(w, false, false); w.events.length = 0;
  const r = { screens: [], bumps: 0, beacons: [], scoop: 0, flags: [], load: 0, can: 0, fall: 0 }; let up = false;
  for (let i = 0; i < HZ * 3; i++) {
    const tms = i * 1000 / HZ, on = tms >= flipAt && tms < flipAt + hold;
    SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
    for (let k = 2; k < 6; k++) if (w.standT[k] === w.t && !r.screens.includes(k)) r.screens.push(k);
    SIM.BEACONS.forEach((k, j) => { if (w.bumpT[k] === w.t && !r.beacons.includes(j)) r.beacons.push(j); });
    for (const e of w.events) { if (e === 'bump') r.bumps++; else if (e === 'S:scoop') r.scoop = 1; else if (e === 'S:can') r.can = 1; else if (e === 'S:loadMiss' || e === 'S:centrifuge' || e === 'S:loadBack') r.load = 1; }
    w.events.length = 0;
    if (w.rail === SIM.LOAD.id) r.load = 1;
    if (w.phase !== 'play') break;
    if (w.room !== 2) { if (w.room < 2) r.fall = 1; break; }
    if (w.hold >= 0 || w.rail >= 0) break;
    if (w.y < y0 + 760) up = true;
    if (up && w.y > y0 + 840 && tms > flipAt + hold) break;
  }
  for (let k = 9; k < 12; k++) if (!w.drops[k]) r.flags.push(k);
  return r;
}
function drillMapH(gate) {
  gate = gate || 'closed';
  const out = {};
  for (const side of ['L', 'R']) {
    const w = cradled(2, side, gate), rows = [];
    for (let tf = DSWEEP[0]; tf <= DSWEEP[1]; tf += DSTEP) rows.push(Object.assign({ tf }, drillOutcomeH(w, side, tf)));
    out[side] = rows;
  }
  return out;
}
function printDrillMapH(dm) {
  console.log('\nDRILL MAP, the simulator hall with its gate closed  (2 ms steps)');
  const lines = [['screen 2 (left)', (r) => r.screens.includes(2)], ['screen 3', (r) => r.screens.includes(3)], ['screen 4', (r) => r.screens.includes(4)], ['screen 5 (right)', (r) => r.screens.includes(5)], ['screens, any', (r) => r.screens.length > 0],
    ['beacon 6', (r) => r.beacons.includes(0)], ['beacon 7', (r) => r.beacons.includes(1)], ['beacon 8', (r) => r.beacons.includes(2)], ['beacons, 1+ hit', (r) => r.bumps >= 1], ['beacons, 3+ hits', (r) => r.bumps >= 3], ['simulator scoop', (r) => r.scoop], ['flags, any', (r) => r.flags.length > 0], ['loading ramp', (r) => r.load], ['canister', (r) => r.can], ['fall', (r) => r.fall]];
  for (const side of ['L', 'R']) {
    const tot1 = (f) => windowsOf(dm[side], f).reduce((a, b) => a + b[1] - b[0], 0);
    console.log('\nhall ' + side + '  (mean beacon hits a flip ' + (dm[side].reduce((a, r) => a + r.bumps, 0) / dm[side].length).toFixed(2) + ')');
    for (const [name, f] of lines) { const ws = windowsOf(dm[side], f); if (!ws.length) continue; const tot = tot1(f), wid = Math.max(...ws.map((x) => x[1] - x[0]));
      console.log('  ' + name.padEnd(20) + ('total ' + tot + ' ms').padEnd(15) + ('widest ' + wid).padEnd(12) + ws.filter((x) => x[1] - x[0] >= 4).map((x) => x[0] + '-' + x[1]).join(' ')); }
  }
}
// The tank's drills, the same way (from the map with the vents still: a flip that needs a burst is the neck shot's job):
// a suit hit is 1/SUIT_HITS of the suit, an unlit lifebuoy a third of the lifebuoys, a capsule hit 1/EGRESS_HITS of egress.
function drillPickT(dm, side, w) {
  const g = w.g, rows = dm[side];
  const val = rows.map((r) => {
    let v = 0;
    if (g.drillT[0] < 0) v += Math.min(r.suit, K.SUIT_HITS - g.suitHits) / K.SUIT_HITS;
    if (g.drillT[1] < 0) v += [0, 1, 2].filter((k) => r.buoys[k] && !g.buoys[k]).length / 3;
    if (g.drillT[2] < 0) v += Math.min(r.capsule, K.EGRESS_HITS - g.egress) / K.EGRESS_HITS;
    if (r.fall) v -= 0.25;
    return v;
  });
  let best = null;
  for (let i = 0; i < rows.length; i++) {
    let s2 = 0, n = 0;
    for (let j = 0; j < rows.length; j++) { const d = (rows[j].tf - rows[i].tf) / AIM_S; if (Math.abs(d) > 3) continue; const k = Math.exp(-0.5 * d * d); s2 += k * val[j]; n += k; }
    const e = s2 / n; if (!best || e > best.e) best = { tf: rows[i].tf, e };
  }
  return best;
}
// The hall's drills, the same way: a screen still dark is a quarter of the systems check, a beacon still dark a third
// of the beacons, a run in the simulator 1/SIM_RUNS of it; a flip that falls to the tank costs a quarter.
function drillPickH(dm, side, w) {
  const g = w.g, rows = dm[side];
  const val = rows.map((r) => {
    let v = 0;
    if (g.drillH[0] < 0 && r.scoop) v += 1 / K.SIM_RUNS;
    if (g.drillH[1] < 0) v += r.screens.filter((k) => !g.screens[k - 2]).length / 4;
    if (g.drillH[2] < 0) v += r.beacons.filter((j) => !g.beacons[j]).length / 3;
    if (r.fall) v -= 0.25;
    return v;
  });
  let best = null;
  for (let i = 0; i < rows.length; i++) {
    let s2 = 0, n = 0;
    for (let j = 0; j < rows.length; j++) { const d = (rows[j].tf - rows[i].tf) / AIM_S; if (Math.abs(d) > 3) continue; const k = Math.exp(-0.5 * d * d); s2 += k * val[j]; n += k; }
    const e = s2 / n; if (!best || e > best.e) best = { tf: rows[i].tf, e };
  }
  return best;
}
// ---------- THE MISSIONS' map (the tank and the hall, 2026-11-30): for each flip from each cradle, every part it reaches
// in 3 s (a ride up the hoist or round the loop counts as the parts a ride goes on to), 2 ms steps, the way up shut ----------
function misOutcome(w0, side, flipAt) {
  const w = SIM.clone(w0), room = w.room, y0 = SIM.ROOMS[room].y0, r = new Set(); let up = false;
  SIM.setKeys(w, false, false); w.events.length = 0;
  for (let i = 0; i < HZ * 3; i++) {
    const tms = i * 1000 / HZ, on = tms >= flipAt && tms < flipAt + 250;
    SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
    for (const e of w.events) if (e.startsWith('S:')) r.add(e.slice(2));
    SIM.BUMPERS.forEach((b, k) => { if (w.bumpT[k] === w.t && b[3] === room) r.add(SIM.GANTRY.includes(k) ? 'gantry' : room === 1 ? 'buoy' + (k - 3) : 'beacon'); });
    w.events.length = 0;
    // (the tank as a building, 2026-12-01: the hoist is the start shot; the airlock's ride up through the water reaches the
    // gantry too, and the parts on it)
    if (w.rail === SIM.HOIST.id) { r.add('hoistRide'); break; }
    // (the fuel tanks as a building, 2026-12-02: the pump is the start shot; the feed line rides to the deck before the
    // separation is armed; the drain valve sends the ball back to the right flipper)
    if (SIM.PUMP && w.rail === SIM.PUMP.id) { r.add('pumpRide'); break; }
    // (trio-div, 2026-12-08: the feed line's foot is a floor chute ridden on the ball's own speed; a ride is one that reaches
    // the riser kicker's cup: a weak one rolls back out, and the flip goes on)
    if (SIM.PUMP && w.rail === SIM.RAMP_T.id && room === 4 && (SIM.RAMP_T.kickS == null || w.feedHold >= 0 || w.feedDone)) { r.add('feedRide'); break; }
    if (SIM.VALVE != null && w.hold === SIM.VALVE) { r.add('valve'); break; }
    // (the capsule as a building, 2026-12-02: the life support ramp is the start shot; which guidance star, and the lit one)
    if (SIM.LIFE && w.rail === SIM.LIFE.id) { r.add('lifeRide'); break; }
    // (MODEL B, pass 3: the docking ramp, off the right flipper up into the left orbit and over the top)
    if (SIM.DOCKR && w.rail === SIM.DOCKR.id) { r.add('dockRide'); break; }
    if (SIM.STARS) SIM.STARS.forEach((id, k) => { if (w.standT[id] === w.t) { r.add('star' + k); if (k === SIM.starLit(w)) r.add('starLit'); } });
    // (the fuel tanks, option B, 2026-12-04: which gauge bumper, which leak target)
    if (SIM.TGAUGES) SIM.TGAUGES.forEach((b, k) => { if (w.bumpT[b] === w.t) r.add('gauge' + k); });
    if (SIM.LEAKS) SIM.LEAKS.forEach((id, k) => { if (w.standT[id] === w.t) r.add('leak' + k); });
    if (SIM.RADIO && room === 5) for (let k = 0; k < 4; k++) if (w0.drops[24 + k] && !w.drops[24 + k]) r.add('radio' + k);
    if (room === 2) for (const id of SIM.BANKS.find((b) => b.key === 'warn').ids) if (w0.drops[id] && !w.drops[id]) r.add('warn');
    if (room === 5) for (const e of w.events) if (e === 'S:dramp') r.add('dport');
    if (SIM.SUITB && room === 1) for (let k = 0; k < 3; k++) if (w0.drops[28 + k] && !w.drops[28 + k]) r.add('suitT' + k);      // (pool-div: the suit bank)
    if (SIM.VALVES1 && room === 1) { SIM.VALVES1.forEach((id, k) => { if (w.standT[id] === w.t) r.add('airvalve' + k); }); SIM.PANELS1.forEach((id, k) => { if (w.standT[id] === w.t) r.add('panel' + k); }); }      // (tank-plan)
    if (w.rail === SIM.AIRLIFT.id) { r.add('airlift'); break; }
    if (w.rail === SIM.LOOP.id && w.rs_ > SIM.LOOP.L * 0.6) { r.add('loopRide'); break; }
    // (the hall as a building, 2026-12-01: the simulator is a ramp into the capsule, which holds the ball on the ramp)
    if (w.rail === SIM.SIMR.id && w.simHold >= 0) { r.add('scoop'); break; }
    if (w.hold >= 0 && SIM.SAUCERS[w.hold].kind === 'watch') { r.add('lap'); break; }      // (the gym's: the running track to the stopwatch)
    if (w.phase !== 'play') break;
    if (w.room !== room) { r.add(w.room < room ? 'fall' : 'up'); break; }
    if (w.y < y0 + 760) up = true;
    if (up && w.rail < 0 && w.hold < 0 && w.y > y0 + 840 && tms > flipAt + 250) break;
  }
  return r;
}
function misMap(room) {
  const out = {}, save = K.VENT_FORCE; K.VENT_FORCE = false;
  for (const side of ['L', 'R']) { const w = cradled(room, side, 'closed'), rows = []; for (let tf = DSWEEP[0]; tf <= DSWEEP[1]; tf += DSTEP) rows.push({ tf, r: misOutcome(w, side, tf) }); out[side] = rows; }
  K.VENT_FORCE = save;
  return out;
}
// What a flip is worth to the mission running (or, none running, to starting one): the parts a ride goes on to count
// as the ride itself. The way up is the aimer's own shot (the vents' and the cup's timing): 'up' returns null.
function misValue(room, w, r) {
  const M = w.g.M[room], st = SIMmisStep(w, room); let v = 0;
  const ride = room === 0 ? r.has('lap') : room === 1 ? r.has('hoistRide') : room === 4 ? r.has('pumpRide') : room === 5 ? r.has('lifeRide') : r.has('loopRide') || r.has('loop');
  // (VP28: a two-step room, nothing running: the target that picks the mission wanted (the lowest not passed, else the exam), then the
  // shot that accepts it)
  if (!st && M.two) {
    const any = (n, m) => Array.from({ length: m }, (_, k) => n + k).some((q) => r.has(q));
    const hit = room === 0 ? [r.has('vault'), r.has('climb'), r.has('pennants')] : room === 1 ? [any('buoy', 3), r.has('airlock'), r.has('ride0')]
      : room === 2 ? [r.has('loop') || r.has('loopRide'), r.has('screens'), r.has('warn')] : room === 4 ? [r.has('bolt'), any('gauge', 3), any('leak', 3)] : [r.has('dport') || r.has('dockRide'), r.has('fan'), any('star', 3)];
    const want = PICK == null || M.passed[PICK] >= 0 ? [0, 1, 2].find((k) => SIM.picks(M, k) >= 0) : PICK;
    const take = room === 2 ? r.has('scoop') : ride;
    v = M.pick >= 0 && (M.pick === want || SIM.examReady(M)) ? (take ? 1 : 0) : SIM.examReady(M) ? (hit.some(Boolean) ? 1 : 0) : hit[want] ? 1 : 0;
  }
  else if (!st) v = room === 0 ? (r.has('lap') ? 1 : 0) : room === 1 ? (r.has('hoistRide') ? 1 : 0) : room === 4 || room === 5 ? (ride ? 1 : 0) : (r.has('scoop') ? 1 : 0);
  else if (room === 5) {
    // THE CAPSULE's (2026-12-02): the life support ramp puts the ball in the bay among the scrubbers; the stars in order; the
    // lit star is one of three
    // (each switch by itself: the map is made with all four up, and a flip that knocked down one now down hits nothing)
    if (st.part === 'radio') v = r.has('dish') ? 1 : 0;
    else if (st.part === 'fan') v = r.has('fan') ? 1 : 0;      // (the right ramp's ride meets a scrubber 3 times in 100)
    else if (st.part === 'can') v = r.has('can') ? 1 : 0;
    else if (st.part === 'life' || st.part === 'jet') v = ride ? 1 : 0;
    else if (st.part === 'starLit') v = r.has('starLit') ? 1 : ['star0', 'star1', 'star2'].some((k) => r.has(k)) ? 0.33 : 0;
    else if (/^star\d$/.test(st.part)) v = r.has(st.part) ? 1 : 0;
  }
  else if (room === 4) {
    // THE FUEL TANKS' (2026-12-02): the pump's helix and the feed line both put the ball on the deck among the bottles; the
    // lit bolt is one of three (a bolt struck is a third of it)
    const deck = ride || r.has('feedRide');
    if (st.part === 'lox') v = ride ? 1 : 0;
    else if (st.part === 'valve') v = r.has('valve') ? 1 : 0;
    else if (st.part === 'pump') v = ride ? 1 : 0;
    else if (st.part === 'bottle') v = r.has('bottle') ? 1 : deck ? 0.8 : 0;
    else if (st.part === 'vent') v = r.has('vent4') ? 1 : 0;
    else if (st.part === 'frame') v = r.has('frames') ? 1 : 0;
    // (option B, 2026-12-04: a gauge not yet counted, the lit leak; a dark leak is a third of it, as a bolt)
    else if (st.part === 'gauge') v = [0, 1, 2].some((k) => r.has('gauge' + k) && !w.g.M[4].seen.includes(k)) ? 1 : r.has('gauge') ? 0.5 : 0;
    else if (st.part === 'leak') v = r.has('leak' + w.g.F.leak) ? 1 : [0, 1, 2].some((k) => r.has('leak' + k)) ? 0.33 : 0;
    else if (st.part === 'bolt') v = r.has('bolt') ? 0.33 : 0;
  }
  else if (room === 0) {
    // THE GYM's (2026-12-01): a lap is a ride to the stopwatch; the rack, the pennants, the vault, the canister and the
    // dumbbells are shots of their own (a lap drops the ball through the lanes into the dumbbells: a rep, often)
    if (st.part === 'lap') v = ride ? 1 : 0;
    else if (st.part === 'plate') v = r.has('weights') ? 1 : 0;
    else if (st.part === 'pennant') v = r.has('pennants') ? 1 : 0;
    else if (st.part === 'vault') v = r.has('vault') ? 1 : 0;
    else if (st.part === 'can') v = r.has('can') ? 1 : 0;
    else if (st.part === 'rep') v = ride ? 1 : r.has('bumpers') ? 0.4 : 0;      // (VP28: a lap is about three hits)
    else if (st.part === 'fit') v = ride ? 1 : 0;
    else if (st.part === 'medball') v = r.has('climb') || r.has('locker') || r.has('medball') ? 1 : 0;
  } else if (room === 1) {
    // (the gantry's parts: the hoist lets the ball out into the bumpers; the airlock's kicker brings it up among them)
    // (pool-div: Suit check's first part is the suit bank, each target once, as the capsule's radio switches)
    const deck = ride || r.has('airlift');
    if (st.part === 'hoist') v = ride ? 1 : 0;
    else if (st.part === 'suit') v = SIM.SUITB ? ([0, 1, 2].some((k) => w.drops[28 + k] && !M.seen.includes(k) && r.has('suitT' + k)) ? 1 : 0) : ride ? 1 : r.has('airlift') ? 0.3 : 0;
    else if (st.part === 'hook') v = r.has('airlock') || r.has('suitHook') ? 1 : 0;      // (tank-plan: the airlock's lift lets the ball out at it)
    else if (st.part === 'valves' || st.part === 'panels') v = [0, 1].some((k) => !M.seen.includes(k) && r.has((st.part === 'valves' ? 'airvalve' : 'panel') + k)) ? 1 : 0;      // (tank-plan)
    else if (st.part === 'tool') v = ride ? 1 : r.has('airlift') ? 0.6 : 0;      // (tank-plan: off the deck's own flippers; the hoist lets the ball out between them)
    else if (['lanes', 'gantry', 'tool'].includes(st.part)) v = deck ? 1 : (r.has(st.part === 'tool' ? 'backstroke' : st.part) ? 1 : 0);
    else if (st.part === 'airlock') v = r.has('airlock') ? 1 : 0;
    else if (st.part === 'dive') v = r.has('dive') ? 1 : deck ? 0.37 : 0;      // (a visit to the gantry leaves by the dive hole 37% of the time)
    else if (st.part === 'buoys') v = [0, 1, 2].filter((k) => r.has('buoy' + k) && !M.seen.includes(k)).length / 3;
  } else {
    // (the hall as a building, 2026-12-01: the loop lands on the gallery at the S I M lanes; the simulator launches the ball
    // up onto it among the beacons; the screens stand in its lip, struck from the floor or the deck)
    const sim = r.has('scoop');
    if (['loop', 'spin'].includes(st.part)) v = ride ? 1 : 0;
    else if (st.part === 'lanes') v = ride ? 1 : sim ? 0.5 : 0;
    else if (st.part === 'beacons') v = r.has('beacon') ? 1 : sim ? 0.8 : ride ? 0.6 : 0;
    else if (st.part === 'screen') v = r.has('screens') ? 0.5 : ride || sim ? 0.4 : 0;
    else if (st.part === 'flag') v = r.has('flags') ? 1 : 0;      // (it read 'flags', the bank's name, and no step has that part: Power failure's flag was never aimed at)
    // (hall-plinth, 2026-12-11) Docking's second step, the drogue: its shot is the centrifuge's floor cup (then the let-go: letGoKeys)
    else if (st.part === 'drogue') v = r.has('cfHole') ? 1 : 0;
  }
  // (MODEL B, pass 3: the docking ramp, worth DOCK_V while it is lit: what the D O C K lanes give is worth having, a kickback down
  // ('kick') or the thrusters under 5x ('level'). Unlit it is worth nothing to the aimer, as any shot whose reward is not on)
  if (room === 5 && r.has('dockRide') && SIM.dockLit && (DOCK_ALWAYS ? w.phase === 'play' : SIM.dockLit(w))) v = Math.max(v, DOCK_V);
  if (r.has('fall')) v -= 0.25;
  return v;
}
let PICK = null;      // the first mission a policy by number asks for in a two-step room (play sets it)
const DOCK_V = +(process.env.ASCENT_DOCKV || 0.5), DOCK_ALWAYS = !!process.env.ASCENT_DOCKALWAYS;      // (tools: what the hold would be were the ramp always worth taking)
const SIMmisStep = (w, room) => SIM.misStep(w, room);
function misPick(dm, side, w) {
  const rows = dm[side], val = rows.map((q) => misValue(w.room, w, q.r));
  let best = null;
  for (let i = 0; i < rows.length; i++) {
    let s2 = 0, n = 0;
    for (let j = 0; j < rows.length; j++) { const d = (rows[j].tf - rows[i].tf) / AIM_S; if (Math.abs(d) > 3) continue; const k = Math.exp(-0.5 * d * d); s2 += k * val[j]; n += k; }
    const e = s2 / n; if (!best || e > best.e) best = { tf: rows[i].tf, e };
  }
  return best;
}
// The menu: which mission the bot chooses (policy: 'order' the lowest grade not passed; 'exam' the exam first; a number,
// that mission every time, for measuring one grade)
function misChoice(w, room, pol) {
  const M = w.g.M[room], open = [0, 1, 2, 3].filter((k) => M.passed[k] < 0);
  if (typeof pol === 'number') return open.includes(pol) ? pol : open[0];
  if (pol === 'exam' && open.includes(3)) return 3;
  return open[0];
}

// ---------- the rocket's drill map (the grey box): each room with its gate shut, 2 ms steps ----------
// For each flip from each cradle: which of the room's three drill standups it strikes (and how often), whether it takes
// the canister, strikes the gate, or drains (a ball lost: in flight nothing falls to a room below).
function drillOutcomeR(w0, side, flipAt, hold) {
  const w = SIM.clone(w0), room = w.room, y0 = SIM.ROOMS[room].y0; hold = hold || 250;
  SIM.setKeys(w, false, false); w.events.length = 0;
  const ids = SIM.RCHECKS.filter((q) => q.room === room), r = { hits: [0, 0, 0], can: 0, door: 0, foot: 0 }; let up = false;
  for (let i = 0; i < HZ * 3; i++) {
    const tms = i * 1000 / HZ, on = tms >= flipAt && tms < flipAt + hold;
    SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
    for (const q of ids) if (w.standT[q.id] === w.t) r.hits[q.d]++;
    for (const e of w.events) { if (e === 'S:can') r.can = 1; else if (e === 'S:rocketHit') r.door = 1; }
    w.events.length = 0;
    if (w.phase !== 'play') { if (w.phase === 'drain' || w.phase === 'over') r.foot = 1; break; }
    if (w.hold >= 0 || w.rail >= 0) break;
    if (w.y < y0 + 760) up = true;
    if (up && w.y > y0 + 840 && tms > flipAt + hold) break;
  }
  return r;
}
function drillMapR(room) {
  const out = {};
  for (const side of ['L', 'R']) {
    const w = cradled(room, side, 'closed'), rows = [];
    for (let tf = DSWEEP[0]; tf <= DSWEEP[1]; tf += DSTEP) rows.push(Object.assign({ tf }, drillOutcomeR(w, side, tf)));
    out[side] = rows;
  }
  return out;
}
function printDrillMapR(dm, room) {
  console.log('\nDRILL MAP, ' + SIM.ROOMS[room].name.toLowerCase() + ' with its gate shut  (2 ms steps; weight ' + SIM.weight(cradled(room, 'L', 'closed')).toFixed(2) + ' G)');
  const N = SIM.R_DRILLS[room - 3].map((d) => d.name);
  const lines = [[N[0] + ' (red)', (r) => r.hits[0] > 0], [N[1] + ' (blue)', (r) => r.hits[1] > 0], [N[2] + ' (amber)', (r) => r.hits[2] > 0], ['canister', (r) => r.can], ['the gate', (r) => r.door], ['drain', (r) => r.foot]];
  for (const side of ['L', 'R']) {
    console.log('\n' + SIM.ROOMS[room].key + ' ' + side);
    for (const [name, f] of lines) { const ws = windowsOf(dm[side], f); if (!ws.length) continue; const tot = ws.reduce((a, b) => a + b[1] - b[0], 0), wid = Math.max(...ws.map((x) => x[1] - x[0]));
      console.log('  ' + name.padEnd(20) + ('total ' + tot + ' ms').padEnd(15) + ('widest ' + wid).padEnd(12) + ws.filter((x) => x[1] - x[0] >= 4).map((x) => x[0] + '-' + x[1]).join(' ')); }
  }
}
// ---------- THE ENGINES' MAP (R3): every flip from each cradle, 2 ms steps, and what it does ----------
// The engines' drills are chains over many parts, so the map records each part a flip reaches before the ball comes back
// to the flippers: the gauges lit, the umbilical and throttle targets knocked down, the pumps and valves struck, the fuel
// line (ridden to its end, or in and rolled back), the way up, the canister, the vents, the lanes, and how it ended (an
// outlane, the drain, the door). `pumped`: made with a turbopump spinning (the fuel line then carries the ball);
// `open`: with the gate open (liftoff done), for the way up.
function engOutcome(w0, side, flipAt, hold) {
  const w = SIM.clone(w0), y0 = SIM.ROOMS[3].y0; hold = hold || 250;
  SIM.setKeys(w, false, false); w.events.length = 0;
  const r = { gauges: [0, 0, 0, 0], umb: [0, 0], thr: 0, pumps: [0, 0], valves: 0, fuel: 0, fuelIn: 0, neck: 0, lox: 0, hatch: 0, pit: 0, stack: 0, can: 0, vents: [0, 0], lanes: 0, out: 0, foot: 0, door: 0, t: -1 };
  const d0 = w.drops.slice(); let up = false;
  for (let i = 0; i < HZ * 3.5; i++) {
    const tms = i * 1000 / HZ, on = tms >= flipAt && tms < flipAt + hold;
    SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
    SIM.GAUGES.forEach((id, k) => { if (w.standT[id] === w.t) r.gauges[k]++; });
    SIM.VENTS_E.forEach((id, k) => { if (w.standT[id] === w.t) r.vents[k]++; });
    SIM.PUMPS.forEach((b, k) => { if (w.bumpT[b] === w.t) r.pumps[k]++; });
    SIM.VALVES.forEach((b) => { if (w.bumpT[b] === w.t) r.valves++; });
    for (const e of w.events) {
      if (e === 'S:fuel') { r.fuel = 1; if (r.t < 0) r.t = tms - flipAt; } else if (e === 'S:fuelFail') r.fuelIn = 1; else if (e === 'S:neck') { r.neck = 1; if (r.t < 0) r.t = tms - flipAt; }
      else if (e === 'S:can') r.can = 1; else if (e === 'S:rocketHit') r.door = 1; else if (e === 'S:lanes') r.lanes++;
      else if (e === 'S:stack') { r.stack = 1; r.vents[1] = 1; }      // (the right vent is the vent stack's hole since 2026-12-02)
      else if (e === 'S:pit') r.pit = 1; else if (e === 'S:hatch') r.hatch = 1;      // (pad-div: the flame pit; the dome hatch, unlit)
    }
    w.events.length = 0;
    if (w.phase !== 'play') { if (w.phase === 'drain' || w.phase === 'over') r[w.stats.E.outDrains ? 'out' : 'foot'] = 1; break; }
    // (pad-div, 2026-12-08: the LOX line lands the ball at the column's foot, and it rolls on up into the dome hatch: the flip
    // is followed until the hatch has it, lit (the way up: S:neck, as the hatch fires) or not (S:hatch). Before, the line's
    // fork decided it at the line's mouth)
    if (w.rail === SIM.RAMP_E.id && !r.lox) { r.lox = 1; if (r.t < 0) r.t = tms - flipAt; }
    if (w.hold === SIM.HATCH_E) { if (w.hatchUp) { r.neck = 1; r.t = tms - flipAt; } else r.hatch = 1; break; }
    if (w.hold >= 0 || (w.rail >= 0 && w.rail !== SIM.RAMP_F.id && w.rail !== SIM.RAMP_E.id)) break;
    if (w.y < y0 + 760) up = true;
    if (up && w.rail < 0 && w.y > y0 + 840 && tms > flipAt + hold) break;
  }
  r.umb = [[12, 13, 14], [15, 16, 17]].map((ids) => ids.filter((k) => d0[k] && !w.drops[k]).length);
  r.thr = [18, 19, 20].filter((k) => d0[k] && !w.drops[k]).length;
  return r;
}
function engMap(opt) {
  const o = opt || {}, out = {};
  for (const side of ['L', 'R']) {
    const w = cradled(3, side, o.open ? 'open' : 'closed');
    w.g.saveUntil = -1;
    if (o.pumped) w.g.E.pumpUntil = [1e9, 1e9];
    const rows = [];
    for (let tf = DSWEEP[0]; tf <= DSWEEP[1]; tf += DSTEP) rows.push(Object.assign({ tf }, engOutcome(w, side, tf)));
    out[side] = rows;
  }
  return out;
}
function printEngMap(dm, label) {
  console.log('\nTHE ENGINES\' MAP, ' + label + '  (2 ms steps)');
  const gl = (k) => 'gauge ' + (k + 1) + ' (' + SIM.EP.gauges[k].join(',') + ')';
  const lines = [[gl(0), (r) => r.gauges[0]], [gl(1), (r) => r.gauges[1]], [gl(2), (r) => r.gauges[2]], [gl(3), (r) => r.gauges[3]],
    ['umbilical, left', (r) => r.umb[0]], ['umbilical, right', (r) => r.umb[1]], ['throttle', (r) => r.thr], ['pump, left', (r) => r.pumps[0]], ['pump, right', (r) => r.pumps[1]], ['valves', (r) => r.valves],
    ['fuel chute, ridden', (r) => r.fuel], ['fuel chute, rolled back', (r) => r.fuelIn && !r.fuel], ['way up', (r) => r.neck], ['LOX line', (r) => r.lox], ['dome hatch (shut)', (r) => r.hatch], ['flame pit', (r) => r.pit], ['the gate (shut)', (r) => r.door], ['canister', (r) => r.can],
    ['vent, left', (r) => r.vents[0]], ['vent stack (right)', (r) => r.vents[1]], ['I G N lanes', (r) => r.lanes], ['outlane', (r) => r.out], ['drain', (r) => r.foot]];
  const sum = {};
  for (const side of ['L', 'R']) {
    console.log('\npad ' + side);
    for (const [name, f] of lines) { const ws = windowsOf(dm[side], f); if (!ws.length) continue; const tot = ws.reduce((a, b) => a + b[1] - b[0], 0), wid = Math.max(...ws.map((x) => x[1] - x[0]));
      (sum[name] = sum[name] || {})[side] = wid;
      console.log('  ' + name.padEnd(24) + ('total ' + tot + ' ms').padEnd(15) + ('widest ' + wid).padEnd(12) + ws.filter((x) => x[1] - x[0] >= 4).map((x) => x[0] + '-' + x[1]).join(' ')); }
  }
  return sum;
}
// What a flip at each delay is worth in the engines now: the drills while the gate is shut (a gauge still dark a quarter of
// AMBER; a standing umbilical target a third of half of BLUE, or of all of it while the first arm's window is open; a
// pumped ride half of RED, a pump hit a fifth while no pump spins); after liftoff, by POLICY: 'rush' goes straight up,
// 'arm' first earns what comes up with it (a kickback a side, the ladder to the centre post and the extra ball, the
// extra ball itself at the canister), for up to ARM_T s. A drain (or an outlane with no kickback) costs half.
const ARM_T = 90;
function engGoal(w, pol) {
  const g = w.g, E = g.E;
  if (!SIM.rocketOpen(w, 0)) return K.ENG_MIS ? 'mis' : 'drills';      // (engines-1 model: the engines' missions)
  if (pol !== 'arm' || w.t - g.liftAt > ARM_T) return 'up';
  const need = !g.kick[0] || !g.kick[1] || E.extraLit || (!E.extraGot && E.rung < 4) || (!g.post && E.rung < 3);
  return need ? 'arm' : 'up';
}
function engValue(w, rs, rp, goal) {
  const g = w.g, E = g.E, D = g.drillR[0], pumping = SIM.pumpOn(w) && Math.max(E.pumpUntil[0], E.pumpUntil[1]) - w.t > 1.2;
  const r = pumping ? rp : rs;
  let v = 0;
  if (goal === 'drills') {
    if (D[2] < 0) for (let k = 0; k < 4; k++) if (r.gauges[k] && !E.gauges[k]) v += 0.25;
    if (D[1] < 0) {
      // BLUE: a target on one arm, then one on the other within UMB_WIN: while the window runs, the other arm is worth it all
      const urgent = E.umbSide >= 0 && w.t - E.umbT < K.UMB_WIN - 1.5;
      for (const s of [0, 1]) { const up = SIM.BANKS[4 + s].ids.filter((k) => w.drops[k]).length;
        if (r.umb[s] && up) v += urgent ? (s === 1 - E.umbSide ? 1 : 0) : 0.4; }
    }
    if (D[0] < 0) v += pumping ? (r.fuel ? 0.5 : 0) : (r.pumps[0] || r.pumps[1] ? 0.2 : 0);
  } else if (goal === 'mis') {
    // (engines-1 model: the running mission's part, else its start shot, the vent stack)
    const M = g.M[3], st = SIM.misStep(w, 3), standing = (s) => SIM.BANKS[4 + s].ids.filter((k) => w.drops[k]).length;
    if (!st) { const ready = SIM.examReady(M), want = PICK == null || M.passed[PICK] >= 0 ? [0, 1, 2].find((k) => SIM.picks(M, k) >= 0) : PICK;      // (VP28: choose, then the stack)
      const hit = [r.gauges.some(Boolean), r.umb.some((n, s) => n && standing(s)), r.pumps[0] || r.pumps[1]];
      v += M.pick >= 0 && (ready || M.pick === want) ? (r.vents[1] ? 1 : 0) : (ready ? hit.some(Boolean) : hit[want]) ? 1 : 0; }
    else if (st.part === 'ign') v += r.fuel || r.vents[1] || r.neck || r.lanes ? 1 : 0;
    else if (st.part === 'gauge') { for (let k = 0; k < 4; k++) if (r.gauges[k] && !(st.distinct && M.seen.includes(k))) v += st.distinct ? 0.3 : 1; }
    else if (st.part === 'armA') { for (const s of [0, 1]) if (r.umb[s] && standing(s)) v += 0.6; }
    else if (st.part === 'armB') { const s = 1 - M.armSide; if (r.umb[s] && standing(s)) v += 1; }
    else if (st.part === 'pump') v += r.pumps[0] || r.pumps[1] ? 0.6 : 0;
    else if (st.part === 'fuel') v += pumping ? (r.fuel ? 1 : 0) : (r.pumps[0] || r.pumps[1] ? 0.3 : 0);
    else if (st.part === 'thr') v += r.thr ? 0.8 : 0;
    else if (st.part === 'stack' || st.part === 'valve') v += r.vents[1] ? 1 : 0;      // (the skirt's valves are met off the stack's kicker)
    else if (st.part === 'up') v += r.neck ? 1 : 0;
  } else if (goal === 'arm') {
    if (E.extraLit && r.can) v += 1;
    for (const s of [0, 1]) if (!g.kick[s]) { const up = SIM.BANKS[4 + s].ids.filter((k) => w.drops[k]).length; v += Math.min(r.umb[s], up) / 3 * 0.4; }
    if (E.rung < 4 || !E.extraGot) v += pumping ? (r.fuel ? 0.6 : 0) : (r.fuel ? 0.6 : r.pumps[0] || r.pumps[1] ? 0.15 : 0);
  } else if (r.neck) v += 1;
  if (r.foot || (r.out && !(g.kick[0] && g.kick[1]))) v -= 0.5;
  // the shut gate throws the ball straight back down the middle: a quarter of the engines' drains came off it
  if ((goal === 'drills' || goal === 'mis') && r.door) v -= 0.15;
  return v;
}
function engPick(aim, side, w, goal) {
  const shut = goal === 'drills' || goal === 'mis', rs = (shut ? aim.eng.shut : aim.eng.open)[side], rp = (shut ? aim.eng.pumped : aim.eng.openP)[side];
  const val = rs.map((r, i) => engValue(w, r, rp[i], goal));
  let best = null;
  for (let i = 0; i < rs.length; i++) {
    let s2 = 0, n = 0;
    for (let j = 0; j < rs.length; j++) { const d = (rs[j].tf - rs[i].tf) / AIM_S; if (Math.abs(d) > 3) continue; const kk = Math.exp(-0.5 * d * d); s2 += kk * val[j]; n += kk; }
    const e = s2 / n; if (!best || e > best.e) best = { tf: rs[i].tf, e };
  }
  return best;
}
// a hit on a drill still to do is 1/R_HITS of it (capped at what is left); a drain costs a ball
function drillPickR(dm, side, w) {
  const g = w.g, k = w.room - 3, rows = dm[side];
  const val = rows.map((r) => { let v = 0; for (let d = 0; d < 3; d++) if (g.drillR[k][d] < 0) v += Math.min(r.hits[d], K.R_HITS - g.hitsR[k][d]) / K.R_HITS; if (r.foot) v -= 0.5; return v; });
  let best = null;
  for (let i = 0; i < rows.length; i++) {
    let s2 = 0, n = 0;
    for (let j = 0; j < rows.length; j++) { const d = (rows[j].tf - rows[i].tf) / AIM_S; if (Math.abs(d) > 3) continue; const kk = Math.exp(-0.5 * d * d); s2 += kk * val[j]; n += kk; }
    const e = s2 / n; if (!best || e > best.e) best = { tf: rows[i].tf, e };
  }
  return best;
}
// What a flip at each delay is worth to the drills still to do, smoothed over a player's timing (AIM_S ms):
// a standing target of a drill's bank is a third of that drill; a dumbbell hit is 1/REPS_SET of it (capped at what is left).
const AIM_S = 10;
function drillPick(dm, side, w) {
  const g = w.g, rows = dm[side];
  const need = [0, 1, 2].filter((d) => g.drill[d] < 0);
  const repsLeft = K.REPS_SET - g.reps;
  const val = rows.map((r) => {
    let v = 0;
    if (need.includes(0)) v += r.drops.filter((k) => k < 3 && w.drops[k]).length / 3;
    if (need.includes(1)) v += r.drops.filter((k) => k >= 3 && w.drops[k]).length / 3;
    if (need.includes(2)) v += Math.min(r.bumps, repsLeft) / K.REPS_SET;
    if (r.foot) v -= 0.25;                  // a shot that ends at the foot costs 36 s of air
    return v;
  });
  let best = null;
  for (let i = 0; i < rows.length; i++) {
    let s = 0, n = 0;
    for (let j = 0; j < rows.length; j++) { const d = (rows[j].tf - rows[i].tf) / AIM_S; if (Math.abs(d) > 3) continue; const k = Math.exp(-0.5 * d * d); s += k * val[j]; n += k; }
    const e = s / n; if (!best || e > best.e) best = { tf: rows[i].tf, e };
  }
  return best;
}

// ============================================================
// GAME BOTS
// ============================================================
function rngFrom(seed) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s;
  t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const gauss = (r) => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());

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

// The cup's angle `dt` seconds from now, while it turns at its waiting speed (clockwise: the angle falls).
const cupAt = (w, dt) => SIM.wrapA(w.cfA - (2 * Math.PI / K.CF_PERIOD) * dt);
const RELEASE_K = 4;         // letting go on a moving arm is read by eye: four times the flip's timing error
// What the aimer wants from this room now.
function wants(w, refill) {
  const r = w.room, o2 = w.g.o2;
  const can = SIM.CANS.find((s) => s.room === r);
  const lit = can && SIM.canLit(w, can.i);
  const goCan = lit && (refill === 'always' ? o2 < K.O2_MAX - 5 : refill === 'low' ? o2 < LOW : false);
  const out = [];
  if (goCan) out.push('can');
  // (junction-organic, 2026-12-11: with SIM.GUP the hall's way up is the G-lane, a shot like any other room's: 'neck')
  out.push(r === 2 && !SIM.GUP ? 'load' : 'neck');
  return out;
}
// (hall-plinth, 2026-12-11) THE LET-GO into the drogue: on an unlit ride while Docking's second step is the next, the aimer presses
// as the cup reaches the middle of the drogue's window (SIM.DRG.win, the arm's angles at full speed), read off a moving arm:
// RELEASE_K times its timing error. Worked out at the first step at full speed, for the cup's next pass of the window's middle.
// Otherwise it lets the ride run. ASCENT_NOLETGO=1: never (the bot as it was)
const NOLETGO = !!process.env.ASCENT_NOLETGO;
function letGoKeys(w, st, sigma, r) {
  if (NOLETGO || !SIM.DRG || w.room !== 2 || !w.cfLow) return [false, false];
  const ms = SIM.misStep(w, 2); if (!ms || ms.part !== 'drogue') return [false, false];
  if (!st.lg || w.spinT < st.lg.spin) st.lg = { spin: w.spinT, at: null, done: false };
  st.lg.spin = w.spinT;
  if (st.lg.at == null && w.spinT >= K.CF_LOW_SPIN) {
    const mid = (SIM.DRG.win[0] + SIM.DRG.win[1]) / 2 * Math.PI / 180, ahead = ((w.cfA - mid) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
    st.lg.at = w.t + ahead / w.cfW + (sigma ? gauss(r) * sigma * RELEASE_K / 1000 : 0);
  }
  if (st.lg.at != null && !st.lg.done && w.t >= st.lg.at) { st.lg.done = true; st.lgPress = (st.lgPress || 0) + 1; return [true, false]; }
  return [false, false];
}
function aimerKeys(w, st, aim, sigma, r, refill) {
  if (w.phase === 'spin') { st.still = 0; st.release = null; return letGoKeys(w, st, sigma, r); }
  if (w.room === 1 && w.fl === 1 && SIM.VALVES1) return deckKeys(w, st, sigma, r);
  if (w.phase !== 'play' || w.rail >= 0 || w.hold >= 0) { st.still = 0; st.release = null; return [false, false]; }
  const y0 = SIM.ROOMS[w.room].y0;
  if (st.shot) {
    const t = (w.t - st.shot.t0) * 1000, sh = st.shot;
    if (t < sh.tf) return [false, false];
    if (t < sh.tf + 250) return [sh.side === 'L', sh.side === 'R'];
    st.shot = null; st.cool = w.t + 0.35; return [false, false];
  }
  for (const side of ['L', 'R']) {
    const cx = CRADLE_X[side], cy = y0 + CRADLE_LY;
    if (Math.hypot(w.x - cx, w.y - cy) < 16 && Math.hypot(w.vx, w.vy) < 25) {
      st.still = st.stillSide === side && Math.hypot(w.vx, w.vy) < 4 ? st.still + DT : 0; st.stillSide = side;
      if (st.still < 0.25) return [side === 'L', side === 'R'];
      const key = SIM.ROOMS[w.room].key, here = aim[key + ' ' + side], there = aim[key + ' ' + (side === 'L' ? 'R' : 'L')];
      const usable = (tab, s) => tab[s] && tab[s].width >= 8;
      let pick = null, drillAt = null;
      const want = wants(w, refill);
      // (the gym's drills went on 2026-12-01: its gate is the missions' too)
      // THE MISSIONS (the training rooms): the mission running, by the missions' map; none running, its start shot.
      // The way up is the aimer's own shot below (the vents' and the cup's timing): taken when it is the exam's last part,
      // or when it is open and nothing is running (unless the bot is set to pass every mission first: misAll).
      if (!pick && (w.room <= 2 || w.room >= 4) && aim.mis && aim.mis[w.room] && !(want[0] === 'can' && usable(here, 'can'))) {
        if (w.room === 0 && w.g.gateAt >= 0 && !SIM.gateOpen(w)) return [side === 'L', side === 'R'];     // the gate is dropping: hold
        if (w.room === 4 && w.g.gateRAt[1] >= 0 && !SIM.rocketOpen(w, 1)) return [side === 'L', side === 'R'];     // the separation arming: hold
        if (w.room === 5 && w.g.gateRAt[2] >= 0 && !SIM.rocketOpen(w, 2)) return [side === 'L', side === 'R'];     // the GO gate dropping: hold
        const ms = SIM.misStep(w, w.room), open = w.room === 0 ? SIM.gateOpen(w) : w.room === 1 ? SIM.hatchOpen(w) : w.room === 4 ? SIM.rocketOpen(w, 1) : w.room === 5 ? SIM.rocketOpen(w, 2) : SIM.hallOpen(w);
        const allDone = SIM.misPassed(w.g.M[w.room]) === 4;
        // (the capsule since 2026-12-05 (K.ORBIT_WIN 'exam'): only the Orbit exam's last step wins; any other ride through the window
        // is kicked back out, so the bot rides only for the exam)
        const examOnly = w.room === 5 && SIM.K.ORBIT_WIN === 'exam';
        const goUp = open && (ms ? ms.part === 'up' : !examOnly && (!st.misAll || allDone));
        // the control booth (the tank's canister) is the left bubbles' shot: the aimer's own, timed to a burst
        if (ms && ms.part === 'booth' && usable(here, 'can')) pick = 'can';
        else if (ms && ms.part === 'booth' && usable(there, 'can') && usable(here, 'pass') && !st.passed) pick = 'pass';
        else if (!goUp) {
          const dm = aim.mis[w.room], other = side === 'L' ? 'R' : 'L', bh = misPick(dm, side, w), bt = misPick(dm, other, w);
          if (bt && bh && bt.e > 1.6 * bh.e && bt.e > 0.05 && usable(here, 'pass') && !st.passed) pick = 'pass';
          else if (bh && bh.e > 0) { pick = 'drill'; drillAt = bh.tf; }
        }
      }
      // the rocket with this room's gate shut: its drills by the room's drill map; on the pad, once the third is done,
      // hold the cradle through ignition until the rocket has lifted off
      // the engines (R3): its drills, then by policy (rush, or arm first), by the engines' map
      if (!pick && w.room === 3 && aim.eng && !(want[0] === 'can' && usable(here, 'can') && !(w.g.E.extraLit))) {
        if (w.g.gateRAt[0] >= 0 && !SIM.rocketOpen(w, 0)) return [side === 'L', side === 'R'];       // ignition: hold the cradle
        const goal = engGoal(w, st.policy);
        if (goal !== 'up') {
          const other = side === 'L' ? 'R' : 'L', bh = engPick(aim, side, w, goal), bt = engPick(aim, other, w, goal);
          if (bt && bh && bt.e > 1.6 * bh.e && bt.e > 0.05 && usable(here, 'pass') && !st.passed) pick = 'pass';
          else if (bh && bh.e > 0) { pick = 'drill'; drillAt = bh.tf; }
        } else {
          const other = side === 'L' ? 'R' : 'L', bh = engPick(aim, side, w, 'up'), bt = engPick(aim, other, w, 'up');
          if (bt && bh && bt.e > 1.6 * bh.e && bt.e > 0.05 && usable(here, 'pass') && !st.passed) pick = 'pass';
          else if (bh && bh.e > 0) { pick = 'drill'; drillAt = bh.tf; }
        }
      }
      // (no room has the grey box's drills since the capsule's missions, 2026-12-02)
      if (!pick && w.room >= 6 && aim.drillR && !SIM.rocketOpen(w, w.room - 3) && !(want[0] === 'can' && usable(here, 'can'))) {
        if (w.g.gateRAt[w.room - 3] >= 0) return [side === 'L', side === 'R'];
        const dm = aim.drillR[w.room], other = side === 'L' ? 'R' : 'L', bh = drillPickR(dm, side, w), bt = drillPickR(dm, other, w);
        if (bt && bh && bt.e > 1.6 * bh.e && usable(here, 'pass') && !st.passed) pick = 'pass';
        else if (bh && bh.e > 0) { pick = 'drill'; drillAt = bh.tf; }
      }
      if (!pick) for (const s of want) {
        if (usable(here, s)) { pick = s; break; }
        if (usable(there, s) && usable(here, 'pass') && !st.passed) { pick = 'pass'; break; }
      }
      if (!pick) pick = usable(here, 'pass') && !st.passed ? 'pass' : null;
      if (!pick) { const opts = Object.keys(here).filter((s) => usable(here, s) && s !== 'fall' && s !== 'foot'); pick = opts[0] || 'nothing'; }
      // Time it. The cup must be at the loading point when the ball gets there.
      // The aimer works out when to let go of the cradle, then lets go with a
      // person's error in reading a moving arm: RELEASE_K times sigma.
      if (pick === 'load' && !st.release) {
        const T = here[pick], arrive = (T.at + T.travel) / 1000, om = 2 * Math.PI / K.CF_PERIOD;
        let wait = (((w.cfA - SIM.CF.loadAng) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI)) / om - arrive;
        while (wait < 0.3) wait += K.CF_PERIOD;
        st.release = { at: w.t + wait + (sigma ? gauss(r) * sigma * RELEASE_K / 1000 : 0), pick };
      }
      // In the pool, a shot that rides the bubbles must land in a burst: the right ones for the neck, the left for the canister.
      if (w.room === 1 && here[pick] && here[pick].via && !st.release) {
        const T = here[pick], arrive = (T.at + T.travel) / 1000, V = SIM.VENTS[pick === 'neck' ? 1 : 0], per = K.VENT_ON + K.VENT_OFF;
        const want = 0.25;                                         // land a quarter second into the burst
        let wait = ((want - (w.t + arrive + V.phase)) % per + per) % per;
        while (wait < 0.3) wait += per;
        st.release = { at: w.t + wait + (sigma ? gauss(r) * sigma * RELEASE_K / 1000 : 0), pick };
      }
      if (st.release && st.release.pick === pick) {
        if (w.t < st.release.at) return [side === 'L', side === 'R'];       // hold the cradle and wait for the cup
        st.release = null;
      } else st.release = null;
      st.passed = pick === 'pass';
      st.picks[pick] = (st.picks[pick] || 0) + 1;
      const T = pick === 'drill' ? { at: drillAt } : here[pick] || { at: 400 };
      st.shot = { side, tf: Math.max(0, T.at + (sigma ? gauss(r) * sigma : 0)), t0: w.t, pick, room: w.room };
      st.still = 0;
      return [false, false];
    }
  }
  return catchKeys(w, st);
}
// (tank-plan, 2026-12-23) THE TANK's DECK FLIPPERS: a ball coming onto one is timed as a person times it, no cradle: every let-go
// within the next 0.4 s is tried on a copy (20 ms apart), the middle of the widest run that finds the part wanted is taken, and
// the hand's error (sigma) added; nothing wanted in reach, a drum will do
function deckKeys(w, st, sigma, r) {
  const d = st.deck;
  if (d) { if (w.t < d.at) return [false, false]; if (w.t < d.at + 0.2) return [d.side === 'L', d.side === 'R']; st.deck = null; st.deckCool = w.t + 0.25; return [false, false]; }
  if (w.rail >= 0 || w.hold >= 0 || w.t < (st.deckCool || 0) || w.vy < -60) return [false, false];
  const i = SIM.FL.findIndex((f) => f.room === 1 && f.fl === 1 && Math.abs(w.x - f.px - (f.side === 'L' ? 1 : -1) * 0.35 * f.len) < 0.55 * f.len && f.py - w.y < 60 && w.y - f.py < 30); if (i < 0) return [false, false];
  const side = SIM.FL[i].side, ms = SIM.misStep(w, 1), part = ms ? ms.part : '', ok = [], any = [];
  if (!['gantry', 'tool', 'hook', 'booth'].includes(part)) return [false, false];      // (nothing up here for this step: let the ball go down, as a player would)
  for (let q = 0; q <= 20; q++) { const c = SIM.clone(w), t0 = c.t + q * 0.02; let got = false, drum = false;
    for (let k = 0; k < HZ * 0.9 && !got; k++) { const on = c.t >= t0 && c.t < t0 + 0.2; SIM.setKeys(c, on && side === 'L', on && side === 'R'); SIM.stepOnce(c); if (c.room !== 1 || c.fl !== 1) break; if (c.t < t0) continue;
      if (SIM.GANTRY.some((b) => c.bumpT[b] === c.t)) { drum = true; if (part === 'gantry') got = true; }
      if (part === 'tool' && [6, 7, 8].some((id) => w.drops[id] && !c.drops[id])) got = true;
      if (part === 'hook' && c.standT[1] === c.t) got = true; if (part === 'booth' && c.hold >= 0) got = true; }
    ok.push(got); any.push(drum); }
  const mid = (a) => { let b = null, s0 = -1; for (let q = 0; q <= a.length; q++) { if (a[q] && s0 < 0) s0 = q; if (!a[q] && s0 >= 0) { if (!b || q - s0 > b[1]) b = [s0, q - s0]; s0 = -1; } } return b && b[0] + (b[1] - 1) / 2; };
  const m = mid(ok) != null ? mid(ok) : part === 'gantry' || part === 'tool' ? mid(any) : null; if (m == null) { st.deckCool = w.t + 0.1; return [false, false]; }
  st.deck = { side, at: Math.max(w.t, w.t + m * 0.02 + (sigma ? gauss(r) * sigma / 1000 : 0)) }; st.picks.deck = (st.picks.deck || 0) + 1; return [false, false];
}
// the ball is coming down into the room's foot: raise the flipper it will land on, to catch it; else the reflexes
function catchKeys(w, st) {
  const ly = w.y - SIM.ROOMS[w.room].y0;
  if (w.t > st.cool && ly > 620 && w.vy > -80) {
    const tt = Math.max(0, (870 - ly) / Math.max(200, w.vy + 1));
    const xl = w.x + w.vx * tt;
    if (xl < 290) return [true, false];
    if (xl > 310) return [false, true];
    return reflexStep(w, st.rx);
  }
  st.passed = st.passed && ly > 700;
  return reflexStep(w, st.rx);
}
const newSt = () => ({ rx: newReflex(), cool: 0, passed: false });

function play(policy, seed, maxT, aim, opts) {
  const o = opts || {};
  const w = SIM.create({ seed, stage: o.stage || 0 });
  if (o.room != null) SIM.holdBall(w, o.room);          // (tools: a game begun with the ball held in a training room)
  if (o.below) for (let r = 0; r < o.room; r++) { SIM._rules.openWay(w, r, true); w.g.M[r].passed = [0, 0, 0, 0]; }      // (room-games.js: every room under this one done, as a climb leaves them)
  const r = rngFrom(seed * 7919 + 13);
  const st = { rx: newReflex(), mL: { on: false, until: 0 }, mR: { on: false, until: 0 }, shot: null, still: 0, cool: 0, picks: {}, passed: false, result: {}, release: null, policy: o.arm || 'rush', misAll: !!o.misAll };
  const sigma = o.sigma || 0, refill = o.refill || 'low';
  let readySince = -1;
  while (w.phase !== 'over' && w.phase !== 'won' && w.t < maxT && !(o.until && w.room >= o.until && w.rail < 0)) {
    if (w.phase === 'ready') {
      // lane change before the launch: the tube lets the ball out over the middle lane, so move an unlit lane there
      const ln = w.g.lanes;
      if (policy === 'aimer' && readySince >= 0 && w.t - readySince > 0.1 && ln[1] && (!ln[0] || !ln[2]) && !w.keyL && !w.keyR) {
        SIM.setKeys(w, !ln[2], !!ln[2]); SIM.stepOnce(w); SIM.setKeys(w, false, false); st.laneMoves = (st.laneMoves || 0) + 1; continue;
      }
      SIM.setKeys(w, false, false);
      if (readySince < 0) readySince = w.t;
      if (w.t - readySince > 0.4) { SIM.launch(w, 1); readySince = -1; } else SIM.stepOnce(w);
      continue;
    }
    // a ball held on its flipper (the rocket's every ball): every bot starts it by raising that flipper (a cradle)
    if (w.phase === 'held') { SIM.setKeys(w, policy !== 'idle', false); SIM.stepOnce(w); continue; }
    let keys = [false, false];
    PICK = typeof o.mis === 'number' && o.mis < 3 ? o.mis : null;
    // a mission menu open (the hoist or the simulator has the ball): tap toward the mission the policy wants
    // (and the fuel tanks' pump and the capsule's checklist, 2026-12-05: until then the bot took whatever the menu showed there)
    const Mn = (w.room <= 2 || w.room >= 4 || K.ENG_MIS) && w.g.M[w.room];
    if (w.phase === 'play' && Mn && Mn.menu && policy === 'aimer') {
      const want = misChoice(w, w.room, o.mis == null ? 'order' : o.mis);
      const tap = Mn.sel !== want && !w.keyR && !w.keyL;
      SIM.setKeys(w, false, tap); SIM.stepOnce(w); w.events.length = 0; w.notes.length = 0; continue;
    }
    if (w.phase === 'play') {
      if (policy === 'masher') {
        for (const m of [st.mL, st.mR]) if (w.t >= m.until) { m.on = !m.on; m.until = w.t + (m.on ? 0.06 + r() * 0.06 : 0.06 + r() * 0.14); }
        keys = [st.mL.on, st.mR.on];
      } else if (policy === 'reflex') keys = reflexStep(w, st.rx);
      else if (policy === 'aimer') keys = aimerKeys(w, st, aim, sigma, r, refill);
    } else if (w.phase === 'spin' && policy === 'aimer') keys = aimerKeys(w, st, aim, sigma, r, refill);
    SIM.setKeys(w, keys[0], keys[1]);
    SIM.stepOnce(w);
    // what each aimed shot did
    const tr = st.shot && st.shot !== st.track ? (st.track = st.shot) : st.track;
    if (tr && !tr.done && (w.t - tr.t0) * 1000 > tr.tf) {
      let res = null;
      const glance = tr.pick === 'drill' ? ['screens', 'hatch', 'suit'] : ['screens', 'hatch', 'bumpers', 'suit', 'weights'];
      // (2026-12-09, the climb's play pass: the gym's way up is the ball onto the deck, as the shot map scores it (outcome); its
      // S:neck comes when the rope has carried it into the pool, 4 to 7 s after the flip, and the 5 s limit below counted a way up
      // made as 'none': the gym's aimed neck read 0% of 8 when it was made)
      if (tr.room === 0 && SIM.GP.div && !SIM.CHAN) for (const e of w.events) if ((e === 'S:climb' || e === 'S:locker') && SIM.gateOpen(w)) { res = 'neck'; break; }
      if (tr.room === 0 && SIM.CHAN) for (const e of w.events) if (e === 'S:chanIn' && SIM.gateOpen(w)) { res = 'neck'; break; }
      if (!res) for (const e of w.events) if (e.startsWith('S:') && (NAMED.has(e.slice(2)) || (tr.pick === 'drill' && e === 'S:pennants')) && !glance.includes(e.slice(2))) { res = e.slice(2); break; }
      if (!res && (w.t - tr.t0) > 5) res = 'none';
      if (!res && w.phase !== 'play') res = w.phase;
      if (res) { const k = tr.pick + '>' + res; st.result[k] = (st.result[k] || 0) + 1; tr.done = true; }
    }
    w.events.length = 0; w.notes.length = 0;
  }
  const s = w.stats;
  return { seed, graduated: s.graduated, gradT: s.gradT, maxH: +SIM.heightM(w.g.minY).toFixed(2), maxRoom: s.maxRoom, points: w.g.points,
    falls: s.falls, roomsLost: s.roomsLost, footDrains: s.footDrains, cans: s.cans, o2Gained: s.o2Gained, playT: +s.ballTime.toFixed(1),
    end: s.end || (w.phase === 'won' ? 'graduated' : 'timeout'), nudges: s.nudges, railNudges: s.railNudges, pockets: s.pockets,
    necks: s.necks.slice(), neckFails: s.neckFails.slice(), loads: s.loads, loadFails: s.loadFails, scoops: s.scoops, o2End: +w.g.o2.toFixed(1),
    picks: st.picks, result: st.result, drogue: s.drogue || 0, drogueCaught: s.drogueCaught || 0, lgPress: st.lgPress || 0, cfRides: s.cfRides || 0, gateOpened: s.gateT >= 0, gateT: s.gateT, drillT: s.drillT.slice(), drills: SIM.drillsDone(w.g), doorHits: s.doorHits, laneMoves: st.laneMoves || 0,
    hallOpened: s.gateHT >= 0, hallT: s.gateHT, drillHT: s.drillHT.slice(),
    hatchOpened: s.hatchT >= 0, hatchT: s.hatchT, drillTT: s.drillTT.slice(), drillsT: SIM.drillsDoneT(w.g), hatchHits: s.hatchHits, rides: s.rides.slice(),
    ballsLost: s.ballsLost, t: +w.t.toFixed(1), top: w.room, passT: o.room != null && o.room < 6 ? w.g.M[o.room].passed.map((q) => +q.toFixed(0)) : null, tries: o.room != null && o.room < 6 ? (s.misTries[o.room] || null) : null, lostAir: s.lostAir, extraBalls: s.extraBalls, misTries: s.misTries, misPass: s.misPass, misFail: s.misFail,
    E: Object.assign({}, s.E), engT: s.liftT >= 0 ? s.liftT - (s.rocketT0 > 0 ? s.rocketT0 : 0) : -1,
    stage: w.g.stage, orbited: s.orbited, orbitT: s.orbitT, liftT: s.liftT, stageT: s.stageT, drillRT: s.drillRT.map((a) => a.slice()), roomDrains: s.roomDrains, drainsR: s.drainsR.slice(), necksR: s.necksR.slice(), rocketHits: s.rocketHits };
}

// a quantile of a list (Infinity for a run that never did it), to one decimal
const q = (xs, f) => { if (!xs.length) return null; const a = xs.slice().sort((x, y) => x - y), v = a[Math.min(a.length - 1, Math.floor((a.length - 1) * f + 0.5))]; return v === Infinity ? 'never' : +v.toFixed(1); };
function summarise(label, res) {
  const mean = (f) => res.reduce((a, g) => a + f(g), 0) / res.length;
  const grads = res.filter((g) => g.graduated);
  const ends = {}; res.forEach((g) => { ends[g.end] = (ends[g.end] || 0) + 1; });
  const pk = {}; res.forEach((g) => g.pockets.forEach((p) => { const k = Array.isArray(p) ? p.map((v) => typeof v === 'number' ? Math.round(v / 20) * 20 : v).join(',') : p; pk[k] = (pk[k] || 0) + 1; }));
  return { bot: label, runs: res.length, gradPct: +(100 * grads.length / res.length).toFixed(1), maxH: +mean((g) => g.maxH).toFixed(2),
    medMaxH: +res.map((g) => g.maxH).sort((a, b) => a - b)[Math.floor(res.length / 2)].toFixed(2),
    gradT: grads.length ? +(grads.reduce((a, g) => a + g.gradT, 0) / grads.length).toFixed(1) : null,
    falls: +mean((g) => g.falls).toFixed(2), roomsLost: +mean((g) => g.roomsLost).toFixed(2), footDrains: +mean((g) => g.footDrains).toFixed(2),
    cans: +mean((g) => g.cans).toFixed(2), o2Gained: +mean((g) => g.o2Gained).toFixed(1), playT: +mean((g) => g.playT).toFixed(1),
    reachedPool: +(100 * res.filter((g) => g.maxRoom >= 1).length / res.length).toFixed(0), reachedHall: +(100 * res.filter((g) => g.maxRoom >= 2).length / res.length).toFixed(0),
    gatePct: +(100 * res.filter((g) => g.gateOpened).length / res.length).toFixed(0), drills: +mean((g) => g.drills).toFixed(2),
    gateTmed: q(res.filter((g) => g.gateOpened).map((g) => g.gateT), 0.5), gateTp75: q(res.filter((g) => g.gateOpened).map((g) => g.gateT), 0.75),
    gateTp75all: q(res.map((g) => (g.gateOpened ? g.gateT : Infinity)), 0.75), doorHits: +mean((g) => g.doorHits).toFixed(2),
    drillTmed: [0, 1, 2].map((d) => q(res.map((g) => (g.drillT[d] >= 0 ? g.drillT[d] : Infinity)), 0.5)),
    hatchPct: +(100 * res.filter((g) => g.hatchOpened).length / res.length).toFixed(0), hatchOfReached: +(100 * res.filter((g) => g.hatchOpened).length / Math.max(1, res.filter((g) => g.maxRoom >= 1).length)).toFixed(0),
    hatchTmed: q(res.filter((g) => g.hatchOpened).map((g) => g.hatchT), 0.5), hatchTp75: q(res.filter((g) => g.hatchOpened).map((g) => g.hatchT), 0.75),
    tankDrillTmed: [0, 1, 2].map((d) => q(res.filter((g) => g.maxRoom >= 1).map((g) => (g.drillTT[d] >= 0 ? g.drillTT[d] : Infinity)), 0.5)), hatchHits: +mean((g) => g.hatchHits).toFixed(2),
    hallPct: +(100 * res.filter((g) => g.hallOpened).length / res.length).toFixed(0), hallTmed: q(res.filter((g) => g.hallOpened).map((g) => g.hallT), 0.5),
    hallDrillTmed: [0, 1, 2].map((d) => q(res.filter((g) => g.maxRoom >= 2).map((g) => (g.drillHT[d] >= 0 ? g.drillHT[d] : Infinity)), 0.5)),
    ballsLost: +mean((g) => g.ballsLost).toFixed(2), lostAir: +mean((g) => g.lostAir).toFixed(2), extraPct: +(100 * res.filter((g) => g.extraBalls > 0).length / res.length).toFixed(0),
    gradLostMed: q(res.filter((g) => g.graduated).map((g) => g.ballsLost), 0.5),
    // the rocket
    orbitPct: +(100 * res.filter((g) => g.orbited).length / res.length).toFixed(1), orbitTmed: q(res.filter((g) => g.orbited).map((g) => g.orbitT), 0.5),
    liftPct: +(100 * res.filter((g) => g.liftT >= 0).length / res.length).toFixed(0), liftTmed: q(res.filter((g) => g.liftT >= 0).map((g) => g.liftT), 0.5),
    stagePct: +(100 * res.filter((g) => g.stageT >= 0).length / res.length).toFixed(0), stageTmed: q(res.filter((g) => g.stageT >= 0).map((g) => g.stageT), 0.5),
    rocketDrillTmed: [0, 1, 2].map((k) => [0, 1, 2].map((d) => q(res.map((g) => (g.drillRT && g.drillRT[k][d] >= 0 ? g.drillRT[k][d] : Infinity)), 0.5))),
    roomDrains: +mean((g) => g.roomDrains || 0).toFixed(2), drainsR: [0, 1, 2].map((k) => +mean((g) => (g.drainsR ? g.drainsR[k] : 0)).toFixed(2)),
    // time spent in each rocket room (to the room's way up, or the end), per run that reached it
    reachedR: [3, 4, 5].map((r) => +(100 * res.filter((g) => g.maxRoom >= r).length / res.length).toFixed(0)),
    E: Object.fromEntries(Object.keys(res[0].E || {}).map((k) => [k, +mean((g) => g.E[k]).toFixed(2)])),
    // THE MISSIONS: per room, per mission, passed / tried (a try is a start; one pass a game at most), and the share of
    // the games that reached the room in which it was passed
    missions: Object.fromEntries((K.ENG_MIS ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 4, 5]).map((r) => [{ 0: 'gym', 1: 'tank', 2: 'hall', 3: 'pad', 4: 'tanks', 5: 'capsule' }[r], [0, 1, 2, 3].map((k) => {
      const tr = res.reduce((a, g) => a + (g.misTries ? g.misTries[r][k] : 0), 0), ps = res.filter((g) => g.misPass && g.misPass[r][k] >= 0).length, reached = Math.max(1, res.filter((g) => g.maxRoom >= r).length);
      const fl = [0, 1, 2, 3].map((st) => res.reduce((a, g) => a + ((g.misFail && g.misFail[r][k][st]) || 0), 0));
      return SIM.MISSIONS[r][k].key + ' ' + ps + '/' + tr + ' (' + (tr ? Math.round(100 * ps / tr) : 0) + '% of tries, ' + Math.round(100 * ps / reached) + '% of games; failed at steps ' + fl.join('/') + ')'; })])),
    ends, nudges: +mean((g) => g.nudges).toFixed(3), railNudges: +mean((g) => g.railNudges).toFixed(3),
    pocketsAt: Object.entries(pk).sort((a, b) => b[1] - a[1]).slice(0, 5).map((e) => e[0] + ' x' + e[1]).join('  ') };
}

module.exports = { aimerKeys, reflexStep, newReflex, rngFrom, gauss, catchKeys, newSt, misMap, misPick, misValue, misChoice, engMap, printEngMap, engOutcome, SIM, playWorld, cradled, outcome, shotMap, aimTable, play, summarise, reflexSides, printShotMap, drillMap, printDrillMap, drillPick, drillMapT, printDrillMapT, drillPickT, drillMapH, printDrillMapH, drillPickH, drillMapR, printDrillMapR, drillPickR };

if (require.main === module) {
  const argv = process.argv.slice(2), cmd = argv[0] || 'shots';
  const flag = (k, d) => { const a = argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
  const args = argv.slice(1).filter((a) => !a.startsWith('--'));
  if (cmd === 'shots') { const map = shotMap(); printShotMap(map); printDrillMap(drillMap()); printDrillMapT(drillMapT()); if (argv.includes('--aim')) console.log(JSON.stringify(aimTable(map), null, 1)); }
  if (cmd === 'tankmap') printDrillMapT(drillMapT());
  if (cmd === 'hallmap') printDrillMapH(drillMapH());
  if (cmd === 'engmap') { printEngMap(engMap(), 'gate shut, no pump spinning'); printEngMap(engMap({ pumped: true }), 'a pump spinning'); printEngMap(engMap({ open: true }), 'gate open (after liftoff)'); }
  if (cmd === 'rocketmap') { const map = shotMap().filter((c) => c.room >= 3); printShotMap(map); for (const room of [3, 4, 5]) printDrillMapR(drillMapR(room), room); }
  if (argv.includes('--nohatch')) K.HATCH = false;          // the tank as it was before its hatch, for comparison
  if (cmd === 'play' || cmd === 'bots') {
    // (the rocket's weights first: the maps are made at the weights the game is played at)
    if (flag('gburn')) K.G_BURN = +flag('gburn'); if (flag('gupper')) K.G_UPPER = +flag('gupper');
    const map = shotMap(), aim = aimTable(map); aim.drill = drillMap(); aim.drillT = drillMapT(false); aim.drillH = drillMapH('closed'); aim.mis = { 0: misMap(0), 1: misMap(1), 2: misMap(2), 4: misMap(4), 5: misMap(5) };
    aim.drillR = { 3: drillMapR(3), 4: drillMapR(4), 5: drillMapR(5) };
    aim.eng = { shut: engMap(), pumped: engMap({ pumped: true }), open: engMap({ open: true }), openP: engMap({ open: true, pumped: true }) };
    const stage = +flag('stage', 0);
    const n = +(cmd === 'bots' ? args[0] || 100 : args[1] || 100), first = cmd === 'bots' ? 1 : +(args[2] || 1), maxT = +(cmd === 'bots' ? args[1] || 900 : args[3] || 900);
    const runs = cmd === 'bots'
      ? [['idle', 0, 'low'], ['masher', 0, 'low'], ['reflex', 0, 'low'], ['aimer', 0, 'low'], ['aimer', 10, 'low'], ['aimer', 15, 'low'], ['aimer', 20, 'low'], ['aimer', 15, 'never'], ['aimer', 15, 'always']]
      : [[args[0], +flag('sigma', 0), flag('refill', 'low')]];
    for (const [policy, sigma, refill] of runs) {
      const res = [];
      for (let i = 0; i < n; i++) {
        const g = play(policy, first + i, maxT, aim, { sigma, refill, stage, arm: flag('arm', 'rush'), misAll: argv.includes('--misall'), room: flag('room') == null ? null : +flag('room'), mis: flag('mis') == null ? 'order' : isNaN(+flag('mis')) ? flag('mis') : +flag('mis') });
        res.push(g);
        if (argv.includes('--each')) console.log(JSON.stringify(Object.assign({ policy }, g, { pockets: g.pockets.slice(0, 3) })));
      }
      const label = policy + (policy === 'aimer' ? ' s' + sigma + ' ' + refill : '');
      const sum = summarise(label, res);
      if (policy === 'aimer') {
        const add = (key) => { const o2 = {}; res.forEach((g) => Object.entries(g[key]).forEach(([k, v]) => { o2[k] = (o2[k] || 0) + v; })); return o2; };
        const rr = add('result'), by = {};
        for (const [k, v] of Object.entries(rr)) { const [p, oc] = k.split('>'); (by[p] = by[p] || {})[oc] = v; }
        sum.aimed = Object.fromEntries(Object.entries(by).map(([p, oc]) => { const tot = Object.values(oc).reduce((a, b) => a + b, 0);
          const ok = p === 'drill' ? (oc.weights || 0) + (oc.pennants || 0) + (oc.bumpers || 0) : oc[p === 'load' ? 'centrifuge' : p] || 0;
          return [p, (ok / tot * 100).toFixed(0) + '% of ' + tot + ' (' + Object.entries(oc).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k2, v2]) => k2 + ' ' + v2).join(', ') + ')']; }));
      }
      console.log(JSON.stringify(sum));
    }
  }
}
