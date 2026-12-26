// Ascent, milestone 1: every rule driven through the SIM, one check each.
//   node tools/vpinball/ascent-rules-test.js           run the checks
//   node tools/vpinball/ascent-rules-test.js --break   run them on a SIM broken on purpose: every check must fail
'use strict';
const BREAK = process.argv.includes('--break');
// (gym-div) two of the division's breaks are walls left out, and the walls are copied into the SIM's grid as it loads: they
// are asked for before it loads (changing S.SEG afterwards moves nothing a ball meets)
if (BREAK) process.env.ASCENT_GP = JSON.stringify(Object.assign(process.env.ASCENT_GP ? JSON.parse(process.env.ASCENT_GP) : {}, { nullWalls: ['left', 'chute'] }));
const S = require('../../lacerta/play.js');
const K = S.K, HZ = K.HZ, R = S._rules;
// (RULES_BREAK=div: the division's breaks alone, to see that each of its own checks fails for its own break)
// (gym-div, 2026-12-08: the gym re-divided, S.GP.div: its own checks where today's gym's no longer apply; see 'the gym re-divided')
const DIV = !!(S.GP && S.GP.div);
if (BREAK && !['div', 'capb'].includes(process.env.RULES_BREAK)) {
  // each of these breaks one rule; the run must report a failure for each
  // the gym's gate: no door at all, the two banks lighting each other's lamp, and flips that no longer move the lanes
  K.DOOR = false; S.MISSIONS[0][0].steps[0].n = 3; S.MISSIONS[0][1].steps[1].clock = 1e9; K.EXAM_T_GYM = 1e9; S.STANDS[21][7] = 'mark';
  { const setKeys0 = S.setKeys; S.setKeys = (w, L, R) => { const a = w.g.lanes.slice(), b = w.g.lanesP.slice(); setKeys0(w, L, R); w.g.lanes = a; w.g.lanesP = b; }; }
  K.KICK_V = 0; K.KB_V = 0; K.REPS_SET = 1e9; K.RAMP_FRIC_G = 2000; S.LANE_X[1] = -999; S.PENNANTS[0][5] = -1; S.BANKS[1].ids = [3, 4, 0]; if (S.MARKS) S.MARKS[1] = 2;
  // the tank's hatch: no hatch, the suit drill done in one hit, bubbles that never finish, the backstroke flags lighting the pennants' lamp
  // the tank's hatch: no hatch, the suit drill done in one hit, the capsule never done, a lifebuoy that does not light,
  // the suit's boots facing up (struck from below, they do not count), the A I R lanes' R out of the tank
  K.HATCH = false; K.SUIT_HITS = 1; K.EGRESS_HITS = 1e9; S.BUMPERS[4][3] = 2; S.BUMPERS[5][1] = 1290; S.STANDS[1][6] = -1; S.STANDS[8][7] = 'screen'; S.LANES[1].x[2] = -999;
  // balls: one ball a game, and no ball for finishing the stage (the hung lifebuoy above no longer a lifebuoy breaks the extra ball)
  K.BALLS = 1; K.STAGE_BALL = 0;
  // the hall: no gate, a simulator that never finishes, the middle beacon no longer a beacon, the leftmost screen a mark
  K.HALL_DOOR = false; K.SIM_RUNS = 1e9; S.BUMPERS[8][3] = 0; S.STANDS[2][7] = 'mark';
  // the rocket: no gates, a flight that weighs the same all the way (no burn, no float, no lighter upper stage), drills
  // that need no hits, a capsule's drill no longer the capsule's, a game begun at the rocket starting in the gym
  // (2026-12-06) Life support's canister clock no longer waits for the flippers
  K.CAN_WAIT = 0;
  // (2026-12-06, pass 4) the tank's Airlock: the dive hole's clock no longer waits for the flippers
  K.DIVE_WAIT = 0;
  // (2026-12-07, the vault fix's follow-up) Circuit's vault counts in the pennant's own flight again
  S.MISSIONS[0][2].steps[1].aimed = false;
  // (2026-12-06, capsule pass 6) the capsule's dip pulling eight times as hard: it must then trap a ball
  if (S.DIP) S.DIP.k *= 8;
  // (2026-12-06, capsule pass 7) the capsule's walls checked once a step, as everywhere else: a ball driven into the V at the
  // first D O C K fin is left inside the channel's wall
  K.WALLS_AGAIN = 0;
  // ... and its second look at every touch, not only for a ball left inside a wall (pass 7's first version)
  K.WALLS_DEEP = 0;
  // (2026-12-08, house-drain) a flipper house's feed met wall by wall again, in their order: its false corners come back
  K.FEED_CURVE = false;
  // (2026-12-06, capsule pass 7) the docking chute's last drop straight down to its end again, as before its run-out
  if (S.DOCKR) { const r = S.DOCKR; for (let i = 0; i < r.n; i++) if (r.L - r.S[i] < 40) r.Z[i] = Math.max(r.Z[i], 38 * (r.L - r.S[i]) / 40); }
  // (2026-12-10) no trapdoors: a second outlane ball is lost at the kicker, unseen, as before
  K.TRAPDOOR = false;
  K.ROCKET_DOOR = false; K.G_BURN = 1; K.G_FLOAT = 1; K.G_UPPER = 1; K.R_HITS = 0; S.STANDS[S.STARS[0]][7] = 'gone';
  // the engines' rules kit: no ball save, pumps that never spin, no window for the second arm, a fuel line that never
  // counts, a ladder and a multiplier and levels that fall at once, no combo, no skill shot, vents never lit, the gauges
  // short of the drill, the engines' kickbacks always ready, a post that is never there, an extra ball the canister ignores
  // the solid ramps: their walls taken away (2026-11-30)
  K.SOLID_RAMPS = false;
  K.BALL_SAVE = 0; K.PUMP_SPIN = 0; K.UMB_WIN = -1; K.FUEL_RUNS = 1e9; K.LADDER_T = -1; K.MULT_T = -1; K.LVL_T = -1; K.COMBO_T = -1; K.SKILL_T = 0;
  K.VENT_LIT = 0; K.VENT_O2 = 0; S.GAUGES.pop(); S.KIT[3] = false; S.POSTS.forEach((p) => { p.x = -999; }); S.CIRC.filter((c) => c[3] === 2).forEach((c) => { c[0] = -999; }); S.LANES[2].x[1] = -999;
  { const c0 = S.create; S.create = (o) => c0(Object.assign({}, o, { stage: 0 })); }
  // (2026-12-07) the slings' kick 420 (a slow ball's run of hits settles inside the 1 g loop band) and wild (+-150%: some kicks
  // push the ball back into the face)
  // (pool-div, 2026-12-08, the tank re-divided) the chutes' mouths taken off the table, the wing's drop rule 40 inside its foot, the hoist's
  // top that never holds and lets the ball out at a crawl, a dive hole that takes nothing, the suit bank's middle blade facing up
  // and two blades enough, the kickbacks with no gates
  for (const r of S.TUBES) r.gate = [[-999, -999], [-990, -999]];
  K.WING_DY = -40; S.TP.crane.out[0] = -400; S.DROPS[29][5] = -1; S.DROPS[29][6] = -1; S.MISSIONS[1][0].steps[1].n = 2; S.MISSIONS[1][2].steps[1].distinct = false; K.TKICK = 0; S.SAUCERS[1].kick[1] = 0;      // (plan 2: the crane throwing the ball at the wall, two suits enough, one panel six times enough, a control room that lets nothing out)
  // (engines build, 2026-12-07) the pad's missions: Pressure check counting a gauge twice, Umbilicals' second arm with no clock,
  // Fuel the engines counting the fuel line first, the Countdown with no clock, the way up after one mission (choice 3)
  if (K.ENG_MIS) { S.MISSIONS[3][0].steps[0].distinct = false; S.MISSIONS[3][1].steps[1].clock = 1e9; S.MISSIONS[3][2].steps[0].part = 'fuel'; S.MISSIONS[3][3].clock = 1e9; }
  K.EXAM_T_ENG = 1e9; K.MIS_WAY = 1;
  K.SLING_ADD = 420; K.SLING_SPREAD = 1.5; K.O2_DRAIN = 0; K.O2_CAN = 0; K.CAN_DARK = 0; K.WATER_G = 1; K.VENT_V = 0; K.BELT_V = 0; K.CF_WIN = 0; K.NEAR_IN = 2000; K.NEAR_OUT = 2100; if (S.BELTS[0]) S.BELTS[0].v = 0;
}
if (BREAK && DIV) {
  // (gym-div) the division's: the block's face and the chute's inner wall left out (above), the rope's climber with no pull, the
  // locker's kick dead, the ladder's gap shut, the deck's middle T O P lane off the deck, the vault bank's middle target turned
  // to face the box, the right outlane's gate never shutting
  S.ROPE.lift = 0; K.LOCKER_V = 0; S.GYM.gap = [[-999, -999], [-998, -999]]; S.GP.deckLanes.xs[1] = -999; { const V = S.DROPS[S.VAULT_IDS[1]]; V[5] = -V[5]; V[6] = -V[6]; }
  K.GYM_KICK = 'always';
  // (pass 3.1) the pit's kick dead, its count never reaching three
  if (S.GP.v31) { K.PIT_RAIL = false; K.LAP_KICK = [0, 0]; K.PIT_PTS = 0; }
  // the climbing ramp: its loss going up three times today's (a 2,000 shot no longer reaches the deck), and a pit in its first
  // half, 40 below its mouth (a slow ball rolls in and cannot get out either way)
  K.RAMP_FRIC_G = 6000;
  { const r = S.RAMP_G; for (let i = 0; i < r.n; i++) if (r.S[i] > r.L * 0.2 && r.S[i] < r.L * 0.5) r.Y[i] = r.Y[0] + 40; }
  K.SAVE_MAX = 0;      // (VP28)
  // the canister's cup taking a ball 30 off its middle (its mouth is 14)
  S.SAUCERS[0].cap = 30;
  // the plunger too weak to get the ball up its tube
  K.PLUNGE_V = 300;
  // the running track's chute climbing 3,000 more up the screen in its middle (a good shot no longer gets round: the chute
  // already climbs 642 in its 701, and a 2,400 shot still made its lap over 500, 1,500 and 2,500 more; at 3,000 it does not)
  { const r = S.TRACK; for (let i = 0; i < r.n; i++) r.Y[i] -= 3000 * Math.sin(Math.PI * r.S[i] / r.L); }
  // the rope's kicker, dark, with no kick (it holds the ball and lets it drop where it sits)
  K.ROPE_KICK = 0;
  // the vault bank no longer a vault (as today's break makes the vault's nose a mark)
  S.BANKS.find((B) => B.key === 'vault').key = 'none';
  // pockets on the wall bars' face: a post 26 out from it and 20 down, at every third point of it
  // (pass 3.1: on both faces of the frame, the F I T lanes' side and the bay's)
  for (const F of S.GP.v31 ? [S.GYM.faceFit, S.GYM.faceBay] : [S.GYM.left]) for (let i = S.GP.v31 ? 2 : 8; i < F.length - 1; i += 3) { const a = F[i - 1], b = F[i + 1], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty); let nx = ty / l, ny = -tx / l; if (nx < 0) { nx = -nx; ny = -ny; } S.CIRC.push([F[i][0] + nx * 26, F[i][1] + ny * 26 + 20, 8, 0, -1, 0]); }
}
let fails = 0, checks = 0;
// (capsule option B, A6: with ASCENT_CAPB=1 the old capsule's checks below are not run; option B's own are at the end)
const CAPB_OLD = /^(the life support ramp: the checklist|the crew couch|the life support bay|the vent: held|the capsule's D O C K lanes over|the capsule bay's C O 2|the docking port: a ball rolled|the raised channel|a ball coming down the left orbit|the V at the first D O C K fin)/;
const ok = (c, m) => { if (S.CAPB && CAPB_OLD.test(m)) { console.log('  skip', m.slice(0, 60)); return; } checks++; if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };
function at(x, y, vx, vy, seed) {
  const w = S.create({ seed: seed || 3 }); w.phase = 'play'; w.rail = -1; w.hold = -1; w.g.inPlay = true;
  w.x = x; w.y = y; w.vx = vx || 0; w.vy = vy || 0; w.px = x; w.py = y; w.ax = x; w.ay = y; w.room = S.roomOf(y); w.canT.fill(-99);
  return w;
}
// the gym's gate opened, as if all three drills were done long ago
const opened = (w) => { w.g.gateAt = 0; w.g.gateNoted = true; return w; };
// the tank's hatch opened, the same way
const openedT = (w) => { w.g.drillT = [0, 0, 0]; w.g.hatchAt = 0; w.g.hatchNoted = true; return w; };
// and the hall's gate
const openedH = (w) => { w.g.drillH = [0, 0, 0]; w.g.gateHAt = 0; w.g.gateHNoted = true; return w; };
const run = (w, sec, f) => { for (let i = 0; i < HZ * sec; i++) { S.stepOnce(w); if (f && f(w)) return true; if (w.phase !== 'play') break; } return false; };

console.log('oxygen');
{ const w = at(300, 2400); w.x = 300; const o = w.g.o2; for (let i = 0; i < HZ * 10; i++) { S.stepOnce(w); w.x = 300; w.y = 2400; w.vx = w.vy = 0; } ok(Math.abs((o - w.g.o2) - 10 * K.O2_DRAIN) < 0.05 && K.O2_DRAIN > 0, 'drains ' + K.O2_DRAIN + ' a second in play (' + (o - w.g.o2).toFixed(2) + ' in 10 s)'); }
{ const w = S.create({ seed: 1 }); const o = w.g.o2; S.steps(w, HZ * 5); ok(w.g.o2 === o, 'does not drain while the ball waits at the plunger'); }
{ const w = at(300, 2400); w.g.o2 = 50; R.refill(w); ok(w.g.o2 === 50 + K.O2_CAN && K.O2_CAN > 0, 'a canister gives +' + K.O2_CAN + ' s'); w.g.o2 = K.O2_MAX - 10; R.refill(w); ok(w.g.o2 === K.O2_MAX, 'capped at full (' + K.O2_MAX + ' s)'); }
{ const w = at(300, 2400); w.g.o2 = 0.01; run(w, 0.1); ok(w.phase === 'drain' && w.g.balls === K.BALLS - 1 && w.stats.lostAir === 1, 'an empty tank loses that ball (' + w.g.balls + ' left), not the game');
  for (let i = 0; i < HZ * 2; i++) S.stepOnce(w); ok(w.phase === 'ready' && w.g.o2 === K.O2_MAX, 'and the next ball waits at the plunger with its own full tank'); }
{ const w = at(300, 2400); w.g.balls = 1; w.g.o2 = 0.01; run(w, 0.1); ok(w.phase === 'over' && w.stats.end === 'oxygen' && w.g.balls === 0, 'the last ball\'s empty tank ends the game'); }

console.log('canisters');
{ const s = S.CANS[0]; const w = at(s.x, s.y + 60, 0, -500); w.g.o2 = 40; run(w, 0.5, (q) => q.hold >= 0); ok(w.hold === s.i && w.g.o2 === 40 + K.O2_CAN - 0 || (w.hold === s.i && w.g.o2 > 99), 'a ball shot up into a lit canister is held and refilled (' + w.g.o2.toFixed(1) + ')');
  run(w, K.CAN_HOLD + 0.2, (q) => q.hold < 0); ok(w.hold < 0 && w.vx !== 0, 'and kicked out after ' + K.CAN_HOLD + ' s');
  ok(!S.canLit(w, s.i) && K.CAN_DARK > 0, 'it is dark after use'); w.t += K.CAN_DARK; ok(S.canLit(w, s.i), 'and lit again after ' + K.CAN_DARK + ' s'); }
{ const s = S.CANS[0]; const w = at(s.x, s.y - 70, 0, 200); w.g.o2 = 40; run(w, 0.6); ok(w.stats.cans === 0, 'a ball falling onto a canister from above is not taken'); }
{ const s = S.CANS[0]; const w = at(s.x, s.y + 60, 0, -500); w.canT[s.i] = w.t - 1; w.g.o2 = 40; run(w, 0.5); ok(w.stats.cans === 0, 'a dark canister does not take the ball'); }

{ // the gym's canister hangs under the treadmill: a ball shot straight up into its mouth is taken; 22 off its centre it
  // misses the mouth and comes back off the belt
  // (pass 3.1: it stands beside the climbing ramp's right lip, whose nose a ball straight up its middle grazes: it is shot
  // along the right flipper's line, u, from 90 below; the miss 22 to the right of that line)
  const s = S.CANS[0], V31 = !!(S.GP.v31 && DIV), u = V31 ? [-0.115, -0.993] : [0, -1], m = [-u[1], u[0]];
  const w = at(s.x - u[0] * 90, s.y - u[1] * 90, u[0] * 800, u[1] * 800); w.g.o2 = 40; run(w, 0.5, (q) => q.hold >= 0);
  const w2 = at(s.x - u[0] * 90 + m[0] * 22, s.y - u[1] * 90 + m[1] * 22, u[0] * 800, u[1] * 800); w2.g.o2 = 40; let back = false; run(w2, V31 ? 1.2 : 0.6, (q) => { if (q.y < s.y - 30 && q.vy > 0) back = true; return false; }); if (!V31) back = w2.vy > 0;
  ok(s.room === 0 && w.hold === s.i && w2.stats.cans === 0 && back, (DIV ? 'the gym\'s canister, a cup in the open middle: taken from straight below, missed 22 off its mouth (' : 'the gym\'s canister, under the treadmill: taken from straight below, missed 22 off its mouth (') + (back ? 'came back down' : 'did not') + ')'); }

console.log('falls and the foot');
{ const w = at(300, 1960, 0, 200); run(w, 1.5, (q) => q.room === 0 && q.y > 2100); ok(w.room === 0 && w.stats.falls === 1 && w.stats.roomsLost === 1, 'the pool\'s centre drain drops the ball into the gym (a fall, a room lost)'); }
{ const w = at(300, 960, 0, 200); run(w, 20, (q) => q.room === 0 && q.y > 2050); ok(w.stats.falls === 2 && w.stats.roomsLost === 2, 'falls cascade with nobody flipping: the hall to the pool to the gym (' + w.stats.falls + ' falls)'); }
{ const w = opened(at(300, 2985, 0, 300)); w.g.o2 = 120; w.g.points = 5000; run(w, 0.3, (q) => q.phase !== 'play');
  ok(w.phase === 'drain' && w.g.balls === K.BALLS - 1 && w.g.o2 > 119, 'past the gym\'s flippers loses a ball (' + w.g.balls + ' left), and no air');
  for (let i = 0; i < HZ * 2; i++) S.stepOnce(w); ok(w.phase === 'ready' && w.g.o2 === K.O2_MAX && S.gateOpen(w) && w.g.points === 5000, 'the next ball comes to the plunger with a full tank, the gate still open, the points kept'); }
{ const w = at(300, 2985, 0, 300); w.g.balls = 1; run(w, 0.3, (q) => q.phase !== 'play'); ok(w.phase === 'over' && w.stats.end === 'drain' && w.g.balls === 0, 'the last ball past the gym\'s flippers ends the game'); }
{ const w = at(300, 2040, 0, -1400); run(w, 0.5); ok(w.room === 0 && w.y > 2012, 'a ball shot up the gym\'s chute bounces off its flap: no way up through a drain'); }

console.log('flippers');
{ const w = at(205, 2850); S.steps(w, 10); const live = Array.from(w.fn); ok(live[0] === 1 && live[1] === 1 && live.slice(2).every((v) => !v), 'only the ball\'s room\'s flippers are live (' + live.join('') + ')'); }
{ const w = at(300, 2060); S.steps(w, 3); ok(!w.fn[2] && !w.fn[3], 'the pool\'s flippers, 160 above through the floor, stay dead while the ball is in the gym'); }

// (the owner, 2026-12-23: every flipper answers every press, wherever the ball is, at the plunger and between balls too)
{ const up = (w, side) => S.FL.every((f, i) => Math.abs(w.fa[i] - (f.side === side ? f.up : f.rest)) < 1e-6);
  const w = at(300, 2060); S.setKeys(w, true, false); S.steps(w, 60); ok(up(w, 'L'), 'the ball at the top of the gym: every left flipper goes up, no right one');
  S.setKeys(w, false, true); S.steps(w, 60); ok(up(w, 'R'), 'and every right one, the left ones down');
  S.setKeys(w, false, false); S.steps(w, 60); ok(S.FL.every((f, i) => Math.abs(w.fa[i] - f.rest) < 1e-6), 'let go, every flipper comes down'); }
{ const w = S.create(1); ok(w.phase === 'ready', 'a new game waits at the plunger'); S.setKeys(w, true, true); S.steps(w, 60); ok(w.phase === 'ready' && S.FL.every((f, i) => Math.abs(w.fa[i] - f.up) < 1e-6), 'the ball still at the plunger: every flipper goes up'); }

console.log('slingshots');
// every room's lower table as the ball finds it: the rocket's weight 1 g on the pad before liftoff, 1.3 g after it and in
// the fuel tanks, 0.6 g in the capsule
const SL_ROOMS = [[0, 'the gym'], [1, 'the pool'], [2, 'the hall'], [3, 'the pad before liftoff'],
  [3, 'the pad after liftoff', (w) => { w.t = 60; w.at = 60; w.g.igniteAt = 1; w.g.liftAt = 2; w.g.igniteNoted = w.g.liftNoted = true; w.g.gateRNoted[0] = true; }],
  [4, 'the fuel tanks'], [5, 'the capsule']];
// a ball thrown square at the middle of a sling's face at vin, from 1 away (so it meets the face at vin): its speed off the
// face, along the face's normal
const kickOut = (Sl, vin, seed) => {
  const a = Sl.pts[0], c = Sl.pts[2], x = (a[0] + c[0]) / 2 + Sl.n[0] * (K.R + 1), y = (a[1] + c[1]) / 2 + Sl.n[1] * (K.R + 1);
  const w = at(x, y, -Sl.n[0] * vin, -Sl.n[1] * vin, seed); let out = null;
  try { run(w, 0.5, (q) => { const hit = q.events.includes('sling'); q.events.length = 0; q.notes.length = 0; if (hit) out = q.vx * Sl.n[0] + q.vy * Sl.n[1]; return hit; }); } catch (e) { return null; }
  return out;
};
{ // (2026-12-07) THE KICK ADDS TO THE RUBBER'S BOUNCE. The old kick only raised a slow ball to 450, so a ball that came in
  // at 800 left at 496 (the rubber's 0.62 alone), slower than it came. Thrown square at the middle of every face, four
  // times each, a ball at 800, 1000 and 1300 must leave at least 200 faster than the rubber alone would send it, every time
  for (const vin of [800, 1000, 1300]) {
    let least = 1e9, n = 0;
    S.SLINGS.forEach((Sl, si) => { for (let s = 1; s <= 4; s++) { const o = kickOut(Sl, vin, 50 + si * 10 + s); if (o == null) { least = -1e9; continue; } n++; least = Math.min(least, o - K.E_RUBBER * vin); } });
    ok(n === S.SLINGS.length * 4 && least >= 200, 'a ball thrown at a sling at ' + vin + ' leaves at least ' + Math.round(least) + ' faster than the rubber alone sends it (' + Math.round(K.E_RUBBER * vin) + '), ' + n + ' throws');
  }
}
{ // a ball kicked off every sling face, 240 ways a room (eight heights on the face, three kick strengths, five slides along
  // it), nobody flipping: it must reach a flipper within three sling hits. The kick strength is the slings' own for a slow
  // ball (one thrown square at a face at 100: 0.62 x 100 + 330 now; 450 before) x 0.92, 1, 1.08. At the old kick (540) the
  // gym and the hall threw a ball back and forth for 30 s (57 hits). THE CAPSULE: at 0.6 g every ball comes back down, and
  // the post above its right sling (229,633) knocks some straight back onto it: no kick tried (300-420, the old one too)
  // gets every start there to a flipper within three hits. What the capsule must not do is PING-PONG (the old kick, 450,
  // sat in its loop band, 369-442: nine hits in a row): there no ball may be kicked more than three times in a row with
  // nothing else touched between, and its total is reported
  let base = 0, nb = 0; S.SLINGS.forEach((Sl, si) => { for (let s = 1; s <= 2; s++) { const o = kickOut(Sl, 100, 7 + si * 10 + s); if (o != null) { base += o; nb++; } } }); base /= nb || 1;
  for (const [room, name, prep] of SL_ROOMS) {
    let worst = 0, chain = 0, starts = 0, bad = 0;
    S.SLINGS.forEach((Sl, si) => {
      if (Sl.room !== room) return;
      const a = Sl.pts[0], c = Sl.pts[2], tx = c[0] - a[0], ty = c[1] - a[1], L = Math.hypot(tx, ty);
      for (let f = 0.15; f <= 0.851; f += 0.1) for (const ks of [0.92, 1, 1.08]) for (const vt of [-150, -75, 0, 75, 150]) {
        const x = a[0] + tx * f + Sl.n[0] * (K.R + 3), y = a[1] + ty * f + Sl.n[1] * (K.R + 3), wet = y > S.WATER.y0 && y < S.WATER.y1;
        const kk = base * ks, w = at(x, y, Sl.n[0] * kk + tx / L * vt, Sl.n[1] * kk + ty / L * vt, 1 + si * 1000 + starts);
        w.wet = wet; if (prep) prep(w); starts++;
        let n = 0, ch = 0;
        try { run(w, 30, (q) => { if (q.events.includes('sling')) { n++; ch++; chain = Math.max(chain, ch); } else if (q.lastTouch) ch = 0; q.events.length = 0; q.notes.length = 0; return q.onFlip || q.room !== room; }); } catch (e) { bad++; }
        worst = Math.max(worst, n);
      }
    });
    if (room < 5) ok(starts === 240 && !bad && worst <= 3, name + ': a ball between the slings reaches a flipper within ' + worst + ' sling hits (' + starts + ' starts, kicked at ' + Math.round(base) + (bad ? '; ' + bad + ' stopped the SIM' : '') + ')');
    else ok(starts === 240 && !bad && chain <= 3, name + ': no ball kicked off its slings is kicked more than ' + chain + ' times in a row (' + starts + ' starts, kicked at ' + Math.round(base) + '; reaching a flipper took up to ' + worst + ' sling hits' + (bad ? '; ' + bad + ' stopped the SIM' : '') + ')');
  }
}
{ // NO PING-PONG at any speed: a ball thrown off every face at 250 to 1000 (seven speeds, eight heights, five slides, both
  // faces: 560 a room, every room), nobody flipping, is never kicked more than three times in a row with nothing else
  // touched between (the old kick in the capsule: seven)
  let chain = 0, where = '', starts = 0, bad = 0;
  for (const [room, name, prep] of SL_ROOMS) S.SLINGS.forEach((Sl, si) => {
    if (Sl.room !== room) return;
    const a = Sl.pts[0], c = Sl.pts[2], tx = c[0] - a[0], ty = c[1] - a[1], L = Math.hypot(tx, ty);
    for (let v = 250; v <= 1000; v += 125) for (let f = 0.15; f <= 0.851; f += 0.1) for (const vt of [-150, -75, 0, 75, 150]) {
      const w = at(a[0] + tx * f + Sl.n[0] * (K.R + 3), a[1] + ty * f + Sl.n[1] * (K.R + 3), Sl.n[0] * v + tx / L * vt, Sl.n[1] * v + ty / L * vt, 7 + si * 1000 + starts);
      if (prep) prep(w); starts++;
      let ch = 0; try { run(w, 30, (q) => { if (q.events.includes('sling')) { if (++ch > chain) { chain = ch; where = name + ' at ' + v; } } else if (q.lastTouch) ch = 0; q.events.length = 0; q.notes.length = 0; return q.onFlip || q.room !== room; }); } catch (e) { bad++; }
    }
  });
  ok(starts === 560 * 7 && !bad && chain <= 3, 'no ball thrown off a sling at 250-1000 is kicked more than ' + chain + ' times in a row by the slings (' + starts + ' starts, every room; the longest: ' + where + (bad ? '; ' + bad + ' stopped the SIM' : '') + ')');
}

console.log('the climb');
const atMouth = (v, closed) => { const r = S.RAMP_G, w = at(r.X[0] - r.t0[0] * 60, r.Y[0] - r.t0[1] * 60, r.t0[0] * v, r.t0[1] * v); return closed ? w : opened(w); };
if (!DIV) { const w = atMouth(2600); let round = 0; run(w, 6, (q) => { if (q.rail === S.RAMP_G.id) round = Math.max(round, q.rs_); return q.room === 1 && q.rail < 0; });
  ok(w.room === 1 && w.stats.necks[0] === 1 && round > S.RAMP_G.loopS[1], 'the gym\'s way up (its gate open): the climbing ramp, once round the loop over the vault, and up into the tank'); }
if (!DIV) { const w = atMouth(900); let rode = false; run(w, 5, (q) => { if (q.rail === S.RAMP_G.id) rode = true; }); ok(rode && w.stats.necks[0] === 0 && w.room === 0, 'a slow ball onto the ramp rolls back out of its mouth'); }
if (!DIV) { // the loop has a low point (the table tilts): no ball may be caught there. Every speed into the mouth ends in the tank or
  // back out of the mouth, and no ride lasts 4 s (8 balls in 40 games rode it 9 s before the wire rolled freely)
  let caught = 0, longest = 0, ends = 0;
  for (let v = 300; v <= 3000; v += 45) { const w = atMouth(v); let t0 = -1, end = false;
    run(w, 8, (q) => { if (q.rail === S.RAMP_G.id && t0 < 0) t0 = q.t; if (t0 >= 0 && q.rail !== S.RAMP_G.id) { end = true; return true; } return false; });
    if (t0 < 0) continue; if (!end || w.stats.railNudges) caught++; else ends++; longest = Math.max(longest, w.t - t0); }
  ok(caught === 0 && longest < 4, 'no ball is caught in the loop\'s low point: ' + ends + ' speeds, each into the tank or back out, the longest ride ' + longest.toFixed(1) + ' s'); }
if (!DIV) { // the climbing frame, the vault and the wall bars' bay are one solid block: thrown at them, a ball comes back
  let into = 0; for (const [x, y, vx, vy] of [[167, 2470, 0, -1600], [205, 2470, -300, -1500], [170, 2700, -900, -900], [125, 2520, -1400, 0], [300, 2150, -1400, 0]]) {
    const w = at(x, y, vx, vy); let worst = 0; run(w, 1, (q) => { const L = S.GYM.left; let inside = false; for (let i = 0, j = L.length - 1; i < L.length; j = i++) {} void inside;
      if (q.y < 2400 && q.x < 236 && q.y > 2150) worst = 1; if (q.y < 2140 && q.x < 236) worst = 1; return false; }); into += worst; }
  ok(into === 0, 'the climbing frame, the vault and the wall bars stand solid: nothing thrown at them gets in (' + into + ' of 5)'); }
// (junction-organic, 2026-12-11) a ball on the gym floor shot into the LEFT RAMP's mouth at v, its barrier down (lit) or
// standing. (Until then: toKicker, a ball rolling up the deck into the rope's kicker; the rope, its cup and its ride are gone)
const toChan = (v, lit) => { const r = S.CHAN, w = at(r.X[0] - r.t0[0] * 40, r.Y[0] - r.t0[1] * 40, r.t0[0] * v, r.t0[1] * v); return lit ? opened(w) : w; };
if (DIV) { // THE GYM RE-DIVIDED (2026-12-08): one short climbing ramp up onto the deck (the climbing frame's top), the rope from
  // the deck up into the tank (the way up, lit by two missions or the Fitness test), the locker under the floor to the deck, the
  // ladder lane off the deck down the left wall
  const y0 = S.ROOMS[0].y0, RG = S.RAMP_G, LK = S.SAUCERS[S.LOCKER];
  { // the climbing ramp: fast enough, up onto the deck at its far end, the rope dark or lit; too slow, back out of its mouth
    const w = atMouth(2000, true); let rode = false; run(w, 4, (q) => { if (q.rail === RG.id) rode = true; return rode && q.rail < 0; });
    const w2 = atMouth(900, true); let rode2 = false; run(w2, 4, (q) => { if (q.rail === RG.id) rode2 = true; return rode2 && q.rail < 0; });
    ok(rode && w.fl === 1 && w.room === 0 && w.stats.climbs === 1 && rode2 && w2.fl === 0 && w2.stats.climbs === 0 && w2.y > RG.Y[0] - 20, 'the climbing ramp: at 2,000 it carries the ball up onto the deck (floor 1), the rope dark; at 900 it rolls back out of its mouth'); }
  { // nothing is caught on it: every speed into its mouth ends on the deck or back out of the mouth, inside 4 s
    let caught = 0, longest = 0, ends = 0;
    for (let v = 300; v <= 3000; v += 45) { const w = atMouth(v); let t0 = -1, end = false;
      run(w, 8, (q) => { if (q.rail === RG.id && t0 < 0) t0 = q.t; if (t0 >= 0 && q.rail !== RG.id) { end = true; return true; } return false; });
      if (t0 < 0) continue; if (!end || w.stats.railNudges) caught++; else ends++; longest = Math.max(longest, w.t - t0); }
    ok(caught === 0 && ends > 40 && longest < 4, 'no ball is caught on the climbing ramp: ' + ends + ' speeds, each onto the deck or back out, the longest ride ' + longest.toFixed(1) + ' s'); }
  // (junction-organic, 2026-12-11: these two checks were the rope's, lit (the kicker took the ball, the climber hauled it up) and
  // dark (the kicker paid 1,000 and kicked it back up the deck once a visit). The rope is gone; they check the left ramp instead)
  { // the left ramp open: a ball shot into its mouth rides it up the left wall, down into the hatch, under the pool's floor and up
    // through the brass lid into the tank, where it stays; let go straight down the left inlane
    const w = toChan(2400, true); let rode = false, under = false; run(w, 8, (q) => { if (q.rail === S.CHAN.id) rode = true; if (q.rail === S.ROPE.id) under = true; return q.room === 1 && q.rail < 0; });
    const out = { vx: w.vx, vy: w.vy }; let stay = true; run(w, 1.5, (q) => { if (q.room !== 1) stay = false; return !stay; });
    ok(rode && under && w.room === 1 && stay && w.stats.necks[0] === 1 && w.stats.ropes === 1 && out.vx === 0 && out.vy > 0, 'the gym\'s way up, the left ramp open: a ball shot into its mouth rides it up, through the hatch and under the pool\'s floor, and is let go down the left inlane into the tank, where it stays'); }
  { // the left ramp shut: its barrier stands across the mouth; a ball shot at it bounces off and does not ride, at any speed;
    // open, a slow ball rolls back out of the mouth
    let rodeShut = 0, back = 0; for (const v of [900, 1500, 2100, 2700, 3300]) { const w = toChan(v, false); run(w, 1.5, (q) => { if (q.rail === S.CHAN.id) rodeShut++; return q.rail >= 0; }); }
    const w2 = toChan(800, true); let rode2 = false; run(w2, 5, (q) => { if (q.rail === S.CHAN.id) rode2 = true; return rode2 && q.rail < 0; }); if (rode2 && w2.room === 0 && w2.stats.necks[0] === 0) back++;
    ok(rodeShut === 0 && back === 1, 'the left ramp shut: its striped barrier turns back every ball shot at it (5 speeds, ' + rodeShut + ' rode); no way up until it is earned; open, a ball too slow rolls back out of its mouth'); }
  { // the locker: shot up into it, the ball is held, passes under the floor and comes up through the deck, moving up it
    const w = at(LK.x, LK.y + 40, 0, -500); let held = false, out = null; run(w, 3, (q) => { if (q.hold === S.LOCKER) held = true; else if (held) { out = { fl: q.fl, x: q.x, v: Math.hypot(q.vx, q.vy), vy: q.vy }; return true; } return false; });
    ok(held && out && out.fl === 1 && out.x < 240 && out.vy < 0 && out.v > 300 && w.stats.lockers === 1, 'the locker: a ball shot up into it is held, and comes up through the deck (floor 1) moving up it' + (out ? ' (at ' + Math.round(out.v) + ')' : '')); }
  { // (2026-12-09) the locker is a hole: a ball rolling down over it is taken, from any side, slower than LOCKER_SINK; a fast one
    // rolls over it (as the fuel tanks' sinkhole). Placed just above the hole, rolling down-left along the kerb's face toward it
    const roll = (v) => { const w = at(LK.x + 8, LK.y - 16, -0.45 * v, 0.89 * v); let held = false; run(w, 0.4, (q) => { if (q.hold === S.LOCKER) held = true; return held; }); return held; };
    const slow = roll(450), fast = roll(S.K.LOCKER_SINK + 200);
    ok(slow && !fast, 'the locker is a hole: a ball rolling down over it at 450 is taken (' + slow + '), one at ' + (S.K.LOCKER_SINK + 200) + ' rolls over it (' + !fast + ')'); }
  if (S.GP.v31) { // (2026-12-09) no ball rests behind the weight rack or on the climbing ramp's lips: dropped over each (the rack
    // in all eight states of its three targets), none sits still 4 s and needs the table's nudge (K.WEIGHT_TRIM, K.LIP_CAP)
    const y0 = S.ROOMS[0].y0, rest = (x, ly, vx, ds) => { const w = at(x, y0 + ly, vx, 40); w.fl = 0; if (ds) ds.forEach((v, i) => (w.drops[i] = v));
      for (let k = 0; k < HZ * 6 && w.phase === 'play'; k++) { S.stepOnce(w); if (w.stats.nudges) return 1; } return 0; };
    let rack = 0, lips = 0, nr = 0, nl = 0;
    for (let st = 0; st < 8; st++) for (let x = 304; x <= 400; x += 12) { rack += rest(x, 412, (x % 24) - 12, [st & 1, (st >> 1) & 1, (st >> 2) & 1]); nr++; }
    // (junction-organic: drops inside the bay left of the ramp are left out: the bay is the left ramp's body, out of a ball's reach)
    for (let x = 198; x <= 306; x += 6) for (const ly of [450, 488]) { if (S.CHAN && S.CHAN.inBay && S.CHAN.inBay(x, y0 + ly)) continue; lips += rest(x, ly, (x % 18) - 9); nl++; }
    ok(rack === 0 && lips === 0, 'no ball rests behind the weight rack (' + rack + ' of ' + nr + ' need a nudge) or on the climbing ramp\'s lips (' + lips + ' of ' + nl + ')'); }
  { // (2026-12-09) the pool's cradle: a ball dropped on its raised flippers rests where it did before the house (205.6, 864.9),
    // against the feed's end lifted by TP.cradleStop, and where holdBall puts it (heldAt)
    const rest = (side) => { const x = side === 'L' ? 232 : 368, w = at(x, S.ROOMS[1].y0 + 820, 0, 0); S.setKeys(w, side === 'L', side === 'R'); S.steps(w, S.K.HZ * 2.5); return [w.x, w.y - S.ROOMS[1].y0]; };
    const L = rest('L'), R = rest('R'), H = S.heldAt(1, 'L');
    ok(Math.hypot(L[0] - 205.6, L[1] - 864.9) < 0.6 && Math.hypot(R[0] - 394.4, R[1] - 864.9) < 0.6 && Math.hypot(H[0] - L[0], H[1] - S.ROOMS[1].y0 - L[1]) < 0.3, 'the pool\'s cradle: a ball on a raised flipper rests at (' + L.map((v) => v.toFixed(1)).join(', ') + ') and (' + R.map((v) => v.toFixed(1)).join(', ') + '), as before the house, where holdBall puts it'); }
  if (S.HOUSE_ROOMS.includes(2)) { // (the hall's flipper house, 2026-12-09) the hall's cradle, as the pool's: its feed's end lifted by
    // HP.cradleStop, a ball on a raised flipper rests where it did on the thin guides (205.6, 864.9); without the stop, (199.9, 866.3)
    const rest = (side) => { const x = side === 'L' ? 232 : 368, w = at(x, S.ROOMS[2].y0 + 820, 0, 0); S.setKeys(w, side === 'L', side === 'R'); S.steps(w, S.K.HZ * 2.5); return [w.x, w.y - S.ROOMS[2].y0]; };
    const L = rest('L'), R = rest('R'), H = S.heldAt(2, 'L');
    ok(Math.hypot(L[0] - 205.6, L[1] - 864.9) < 0.6 && Math.hypot(R[0] - 394.4, R[1] - 864.9) < 0.6 && Math.hypot(H[0] - L[0], H[1] - S.ROOMS[2].y0 - L[1]) < 0.3, 'the hall\'s cradle: a ball on a raised flipper rests at (' + L.map((v) => v.toFixed(1)).join(', ') + ') and (' + R.map((v) => v.toFixed(1)).join(', ') + '), as on the thin guides, where holdBall puts it'); }
  if (S.GP.v31) { // (pass 3.1) THE PIT: shot up its mouth along every line that reaches it (through the mouth's middle and 15 either side,
    // 30 to 80 degrees up, three speeds), each ball taken is held and kicked back out of the mouth onto the right flipper or its
    // inlane, never into a drain; each visit a lap (1,000), the third four laps and the count starts again
    const P = S.SAUCERS[S.LAP_K], M = S.GP.v31.pit.mouth, y0 = S.ROOMS[0].y0; let taken = 0, home = 0, n = 0, worst = '';
    const mx0 = (M[0][0] + M[1][0]) / 2, my0 = y0 + (M[0][1] + M[1][1]) / 2;
    for (let ang = 30; ang <= 80; ang += 5) for (let off = -15; off <= 15; off += 5) for (const v of [900, 1400, 1900]) {
      const a = ang * Math.PI / 180, ux = Math.cos(a), uy = -Math.sin(a), mx = mx0 - uy * off, my = my0 + ux * off;
      const w = at(mx - ux * 150, my - uy * 150, ux * v, uy * v); n++; let held = false, rel = false, end = null;
      run(w, 5, (q) => { if (q.hold === S.LAP_K) held = true; else if (held) rel = true;
        if (rel && q.y > y0 + 850) { end = { x: q.x, y: q.y }; return true; } return false; });
      if (!held) continue; taken++;
      if (end && end.x > 300 && end.x < 560 && w.phase === 'play') home++; else if (!worst) worst = ' (first miss: ' + ang + ' degrees, ' + off + ' across, ' + v + (end ? ', came down at ' + Math.round(end.x) : ', never came down') + ')';
    }
    ok(taken >= 10 && home === taken, 'the pit: ' + taken + ' of ' + n + ' lines up its mouth taken, all ' + home + ' kicked back out onto the right flipper or inlane' + worst);
    const w = at(P.x, P.y + 30, 0, -300), p0 = w.g.points; const pts = [];
    for (let k = 0; k < 3; k++) { const w1 = at(P.x, P.y + 30, 0, -300); w1.g.lap = w.g.lap; let h = false; const p1 = w1.g.points; run(w1, 1.5, (q) => { if (q.hold === S.LAP_K) h = true; return h; }); pts.push(w1.g.points - p1); w.g.lap = w1.g.lap; }
    ok(pts[0] === K.PIT_PTS && pts[1] === K.PIT_PTS && pts[2] === 4 * K.PIT_PTS && K.PIT_PTS > 0 && (w.g.lap || 0) === 0, 'the pit counts laps: ' + pts.join(', ') + ' (the third four laps, the count back to 0)'); }
  { // the ladder lane: off the deck at its gap by the left wall, down the ladder onto the left inlane (floor 0)
    const g = S.GYM.gap, w = at((g[0][0] + g[1][0]) / 2, g[0][1] - 30, 0, 200); w.fl = 1; let lad = false; run(w, 5, (q) => { if (q.rail === S.LADDER.id) lad = true; return lad && q.rail < 0; });
    ok(lad && w.fl === 0 && w.stats.ladders === 1 && w.x < 120 && w.y > y0 + 690 && w.vy > 0, 'off the deck by the ladder lane: down the left wall onto the left inlane (floor 0), going down to the flipper'); }
  { // the deck's T O P lanes: each lights as the ball rolls through; all three light the rope's jackpot; the next climb up the rope
    // scores it and spends it
    const D = S.GP.deckLanes; let each = 0; for (let i = 0; i < 3; i++) { const w = at(D.xs[i], y0 + D.y - 30, 0, 60); w.fl = 1; run(w, 0.6); if (w.g.lanesD[i] === 1 && w.g.lanesD.reduce((a, b) => a + b) === 1) each++; }
    const w = at(D.xs[2], y0 + D.y - 30, 0, 60); w.fl = 1; w.g.lanesD = [1, 1, 0]; run(w, 0.6); const lit = w.g.jack && w.g.lanesD.join('') === '000';
    const w2 = toChan(2400, true); w2.g.jack = true; const p = w2.g.points; run(w2, 8, (q) => q.room === 1 && q.rail < 0);
    ok(each === 3 && lit && w2.stats.necks[0] === 1 && w2.g.points - p >= 10000 && !w2.g.jack, 'the deck\'s T O P lanes: each lights (' + each + ' of 3), all three light the jackpot, and the next ride up the left ramp (the rope\'s, until 12-11) scores it and spends it'); }
  if (S.GP.v31) { // (pass 3.1) THE FRAME stands solid: thrown at its face from the F I T lanes' side (the deck's right lip, the
    // ramp's) and from the bay (the wall bars' lip), 72 ways, a ball never gets inside a lip or up onto the deck. (Under the ramp's
    // bridge is open floor, the bay's way to the F I T lanes: a ball there is not in.) GYM.solid: inside a lip, off the bridge
    const pick = (F, ys) => ys.map((ly) => F.reduce((a, p) => (Math.abs(p[1] - y0 - ly) < Math.abs(a[1] - y0 - ly) ? p : a)));
    const starts = pick(S.GYM.faceFit, [60, 160, 260, 350, 560]).concat(pick(S.GYM.faceBay, [420, 480, 600, 660])); let into = 0, n = 0;
    for (const [fx, fy] of starts) for (const [ux, uy] of [[-1, 0], [-0.95, -0.3], [-0.8, 0.6], [-0.7, -0.7]]) for (const v of [900, 1800]) {
      const w = at(fx + 45, fy, ux * v, uy * v, 5 + n); n++; let bad = false;
      try { run(w, 1.5, (q) => { if (q.rail >= 0 || q.hold >= 0) return true; if (q.fl === 1 || S.GYM.solid(q.x, q.y)) bad = true; return bad; }); } catch (e) { bad = true; } if (bad) into++; }
    ok(n === 72 && into === 0, 'the climbing frame stands solid: thrown at its face from the F I T lanes\' side and from the bay ' + n + ' ways, nothing gets inside a lip or up onto the deck (' + into + ')'); }
  if (S.GP.v31) { // nothing perches on that face: a ball dropped beside it anywhere rolls off
    // (junction-organic: a drop beside the bay's face, now inside the left ramp's body, is left out)
    const F = S.GYM.faceFit.concat(S.GYM.faceBay); let nud = 0, n = 0; for (let i = 0; i < F.length; i += 2) { const [x, y] = F[i]; if (S.CHAN && S.CHAN.inBay && S.CHAN.inBay(x + 17, y - 4)) continue; const w = at(x + 17, y - 4, 0, 0); n++; try { run(w, 5); nud += w.stats.nudges; } catch (e) { nud += 100; } }
    ok(n >= 20 && nud === 0, 'a ball dropped beside the frame\'s face anywhere (' + n + ' drops) rolls off (nudges ' + nud + ')'); }
  if (!S.GP.v31) { // the block on the left (the climbing frame, its deck, the wall bars below) stands solid: thrown at its face from the floor 72
    // ways, a ball never gets inside it or up onto the deck (the locker's way is its own: a run stops at any rail or cup)
    const F = S.GYM.left, faceX = (y) => { for (let i = 1; i < F.length; i++) { const a = F[i - 1], b = F[i]; if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]); } return null; };
    let into = 0, n = 0;
    for (const ly of [60, 160, 260, 350, 420, 480, 540, 600, 660]) for (const [ux, uy] of [[-1, 0], [-0.95, -0.3], [-0.8, 0.6], [-0.7, -0.7]]) for (const v of [900, 1800]) {
      const w = at(faceX(y0 + ly) + 45, y0 + ly, ux * v, uy * v, 5 + n); n++; let bad = false;
      // (a throw counts as getting in: --break takes pennant 5 out of its bank, and a ball that knocks it down stops the SIM)
      try { run(w, 1.5, (q) => { if (q.rail >= 0 || q.hold >= 0) return true; const fx = faceX(q.y); if ((q.fl === 0 && fx != null && q.x < fx - 3) || q.fl === 1) bad = true; return bad; }); } catch (e) { bad = true; } if (bad) into++; }
    ok(n === 72 && into === 0, 'the climbing frame, its deck and the wall bars stand solid: thrown at their face from the floor ' + n + ' ways, nothing gets in or up onto the deck (' + into + ')'); }
  if (!S.GP.v31) { // nothing perches on that face: a ball dropped down it anywhere rolls off
    const F = S.GYM.left; let nud = 0, n = 0; for (let i = 8; i < F.length - 1; i += 3) { const [x, y] = F[i]; const w = at(x + 17, y - 4, 0, 0); n++; try { run(w, 5); nud += w.stats.nudges; } catch (e) { nud += 100; } }
    ok(n >= 20 && nud === 0, 'a ball dropped down the wall bars\' face anywhere (' + n + ' drops) rolls off (nudges ' + nud + ')'); }
}
// THE TANK (pool-div, 2026-12-08, the re-division): its chutes up the side walls, the ball on its own speed; the wing's drop
// gap. (The bubble tubes, their bells and the glass tank's water are gone: their four checks went with them.)
const chute = (k, v) => { const r = S.TUBES[k]; return at(r.X[0] - r.t0[0] * 40, r.Y[0] - r.t0[1] * 40, r.t0[0] * v, r.t0[1] * v); };
{ const w = openedT(chute(1, 1900)); run(w, 6, (q) => q.room === 2 && q.rail < 0); ok(w.stats.necks[1] === 1 && w.room === 2, 'a ball shot up the escape chute (the hatch open) rides it up the right wall to the hatch and up the bubble line into the hall'); }
{ const w = chute(1, 600); let rode = false; run(w, 3, (q) => { if (q.rail === S.TUBES[1].id) rode = true; return rode && q.rail < 0; }); run(w, 0.3);
  const w2 = chute(1, 1900); let top = false; run(w2, 4, (q) => { if (q.rail === S.TUBES[1].id && q.z > S.TP.deck - 4) top = true; return top; });
  ok(rode && w.rail < 0 && w.fl === 0 && w.room === 1 && w.stats.necks[1] === 0 && w.vy > 0 && top, 'a slow ball up the escape chute rolls back out of its mouth onto the floor; a hard one reaches its top'); }
{ // (the owner, 2026-12-24: "too many of the shots ricochet right back between the flippers") off the station, the hoses and the lights, from
  // either side, at a shot's speeds: how many come straight down between the flippers with nobody playing, and nothing turned hard
  let n = 0, gap = 0, was = 0; const keep = K.GAP_TURN;
  for (const turn of [keep, 0]) { K.GAP_TURN = turn; for (const sx of [215, 240, 360, 385]) for (let a = -34; a <= 34; a += 2) for (const v of [900, 1250]) { const r = a * Math.PI / 180, w = at(sx, 1800, Math.sin(r) * v, -Math.cos(r) * v); let struck = false, free = false, vx = w.vx, vy = w.vy, down = false;
    // (its last bounce up the room, then a clear fall through the gap with nothing touched on the way)
    run(w, 4, (q) => { if (q.room !== 1 || q.hold >= 0 || q.rail >= 0 || q.fl) return true; if (Math.hypot(q.vx - vx, q.vy - vy) > 70) { if (free) return true; struck = true; } vx = q.vx; vy = q.vy; if (struck && vy > 0 && q.y > 1720) free = true; if (free && q.y > 1930) { down = Math.abs(q.x - 300) < 60; return true; } return false; });
    if (turn === keep) { n++; if (down) gap++; } else if (down) was++; } } K.GAP_TURN = keep;
  ok(n === 280 && gap <= 0.05 * n && gap < was * 0.5, 'the tank: of ' + n + ' shots up the room few come straight back down between the flippers (' + gap + '; ' + was + ' without the turn)'); }
{ let n = 0, inn = 0; for (const dx of [-26, -20, -12, 0, 12, 20, 26]) for (const v of [500, 900, 1300]) { const w = at(270 + dx, 1560, 0, -v); n++; run(w, 1, (q) => q.hold >= 0); if (w.hold >= 0 && S.SAUCERS[w.hold].kind === 'airlock') inn++; }
  ok(n === 21 && inn === n, 'the tank: a ball that reaches the airlock\'s lit ring goes in, dead centre or against its edge (' + inn + ' of ' + n + ')'); }
if (!DIV) { const B = S.BELTS[0]; const w = at(B.x0 + 30, B.y - 16, 0, 0); run(w, 0.5); ok(w.x > B.x0 + 80, 'the treadmill carries the ball along (' + Math.round(w.x - B.x0 - 30) + ' in 0.5 s)'); }

console.log('the gym: a building of two floors');
const trackMouth = (v) => { const r = S.TRACK; return at(r.X[0] - r.t0[0] * 50, r.Y[0] - r.t0[1] * 50, r.t0[0] * v, r.t0[1] * v); };
if (!DIV) { const w = trackMouth(2400); let deck = false; run(w, 4, (q) => { if (q.rail === S.TRACK.id && q.z > S.GP.deck) deck = true; return q.hold >= 0; });
  ok(deck && w.hold === S.WATCH && w.stats.laps === 1 && w.fl === 1 && w.g.M[0].menu, 'the running track: off the left flipper up onto the balcony, round to the stopwatch on the pier (a lap), and the mission menu opens'); }
{ const w = trackMouth(1000); let rode = false; run(w, 4, (q) => { if (q.rail === S.TRACK.id) rode = true; return rode && q.rail < 0; });
  ok(rode && w.stats.trackFails === 1 && w.stats.laps === 0 && w.fl === 0, 'a weak shot up the track rolls back out of its mouth onto the gym floor'); }
if (!DIV) { const w = S.create({ seed: 4 }); S.launch(w, 1); let onTrack = false; run(w, 4, (q) => { if (q.rail === S.TRACK.id) onTrack = true; return q.hold >= 0; });
  ok(onTrack && w.hold === S.WATCH && w.stats.laps === 0 && w.g.M[0].menu, 'the plunger: up the tube onto the track\'s last stretch and into the stopwatch (no lap), the menu open'); }
{ // the stopwatch holds the ball while the menu is open, then drops it off the pier into the F I T lanes on the gym floor
  const HOLD = K.TWO_STEP ? K.SCOOP_HOLD : K.MENU_HOLD, w = at(300, 2400); R.toWatch(w, true); const t0 = w.t; let out = -1, fl0 = false, lane = false;
  run(w, 5, (q) => { if (q.hold < 0 && out < 0) out = q.t; if (out > 0 && q.fl === 0) fl0 = true; if (q.events.includes('S:lanes')) lane = true; q.events.length = 0; return lane; });
  ok(Math.abs(out - t0 - HOLD) < 0.01, 'the stopwatch holds the ball ' + HOLD + ' s (' + (out - t0).toFixed(2) + ')');
  ok(fl0 && lane, 'and drops it off the pier onto the gym floor, through a F I T lane'); }
if (!DIV) { // a fall from the tank lands on the pier (the balcony's floor); the lane guides do not catch a ball on the pier
  const w = at(300, 1960, 0, 200); w.room = 1; let pier = false; run(w, 1.2, (q) => { if (q.room === 0 && q.fl === 1) pier = true; return q.hold >= 0 || (pier && q.fl === 0); });
  ok(pier, 'a fall from the tank lands on the finish pier (floor 1)'); }
if (!DIV) { // nothing on the gym floor gets up onto the balcony: thrown up the right side, the ball meets its curved wall
  let up = 0; for (const [x, y] of [[430, 2430], [420, 2300], [410, 2200], [470, 2560]]) { const w = at(x, y, 350, -1600); run(w, 1.2, (q) => { if (q.fl === 1 || q.x > 520 && q.y < 2480) up++; return q.fl === 1; }); }
  ok(up === 0, 'a ball thrown up the right side stays on the gym floor, off the balcony'); }

if (DIV) { // (gym-div) the running track is a chute on the floor up the right wall; there is no balcony or pier
  const y0 = S.ROOMS[0].y0;
  { const w = trackMouth(2400); let rode = false; run(w, 4, (q) => { if (q.rail === S.TRACK.id) rode = true; return q.hold >= 0; });
    ok(rode && w.hold === S.WATCH && w.stats.laps === 1 && !w.g.M[0].menu && w.g.M[0].run < 0 && Math.max(...S.TRACK.Z) < 1, 'the running track: a chute on the floor up the right wall, off the left flipper to the stopwatch at its end (a lap); with no mission chosen it starts nothing'); }
  { // the plunger: up its tube and over the top-right corner, straight down into the stopwatch (no lap), the menu open
    const w = S.create({ seed: 4 }); S.launch(w, 1); let tube = false; run(w, 4, (q) => { if (q.rail === S.TUBE.id) tube = true; return q.hold >= 0; });
    ok(tube && w.hold === S.WATCH && w.stats.laps === 0 && !w.g.M[0].menu, 'the plunger: up the tube, over the top-right corner into the stopwatch (no lap), no menu'); }
  { // the chute's inner wall: thrown at it from the gym floor all along it, the ball comes back; it gets into the chute by its mouth only
    // (pass 3.1: the wall is the kerb's face toward the F I T lanes, taken every 25 along it)
    const V31 = !!S.GP.v31, every = (P, d) => { const o = [P[0]]; let acc = 0; for (let i = 1; i < P.length; i++) { acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); if (acc >= d) { o.push(P[i]); acc = 0; } } return o; };
    const T = S.TRACK, C = V31 ? every(S.GYM.chute[0], 20) : S.GYM.chute[0], W1 = S.GP.chuteW;
    const near = (x, y) => { let d = 1e9, k = 0; for (let i = 0; i < T.n; i++) { const e = Math.hypot(x - T.X[i], y - T.Y[i]); if (e < d) { d = e; k = i; } } return { d, k }; };
    // (pass 3.1: the kerb ends where the track turns over the top (sTop); past it the bend is open to the F I T lanes, as drawn:
    // its own check follows)
    const sTop = V31 ? T.S[near(...C[C.length - 1]).k] : 1e9;
    const clear = (x, y) => S.SEG.every((g) => { const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2)); return Math.hypot(x - g[0] - t * dx, y - g[1] - t * dy) > K.R + (g[6] || 0) + 2; }) && S.CIRC.every((c) => Math.hypot(x - c[0], y - c[1]) > K.R + c[2] + 2);
    let n = 0, into = 0;
    for (let i = V31 ? 1 : 24; i < C.length - (V31 ? 1 : 12); i += V31 ? 1 : 10) { const [cx, cy] = C[i], { k } = near(cx, cy), ox = cx - T.X[k], oy = cy - T.Y[k], ol = Math.hypot(ox, oy), nx = ox / ol, ny = oy / ol;
      if (cy > y0 + 440 && cy < y0 + 600) continue;      // (the vaulting box and the locker stand against the wall there)
      const sx = cx + nx * (K.R + 30), sy = cy + ny * (K.R + 30); if (!clear(sx, sy)) continue;
      for (const [a, v] of [[0, 900], [0, 1800], [0.5, 1400], [-0.5, 1400]]) { const ux = -nx * Math.cos(a) + ny * Math.sin(a), uy = -ny * Math.cos(a) - nx * Math.sin(a);
        const w = at(sx, sy, ux * v, uy * v, 9 + n); n++; let bad = false; run(w, 1, (q) => { const nq = near(q.x, q.y); if (q.rail < 0 && q.hold < 0 && q.fl === 0 && nq.d < W1 - 4 && (!V31 || T.S[nq.k] < sTop - 20)) bad = true; return bad || q.rail >= 0 || q.hold >= 0; }); if (bad) into++; } }
    ok(n >= 32 && into === 0, 'the running track\'s inner wall: thrown at it from the gym floor ' + n + ' ways along it, the ball comes back; it gets into the chute by its mouth only (' + into + ')'); }
  if (S.GP.v31) { // (pass 3.1) THE TRACK's TOP BEND, open to the F I T lanes past the kerb's end: a ball driven up into it comes back
    // round over the top into the lanes or rides on round it; none rests there, none is caught
    let rest = 0, n = 0; for (const [x, ly, vx, vy] of [[441, 328, 0, -1800], [443, 301, -300, -1350], [470, 200, 100, -900], [480, 170, 200, -600], [460, 240, 150, -1200], [490, 180, 0, -700]]) {
      const w = at(x, y0 + ly, vx, vy, 30 + n); n++; let bent = false; run(w, 4, (q) => { if (q.y < y0 + 140 && q.x > 440) bent = true; return q.hold >= 0 || q.rail >= 0; });
      if (!bent || w.stats.nudges || (w.hold < 0 && w.rail < 0 && w.y < y0 + 140 && w.x > 440 && Math.hypot(w.vx, w.vy) < 30)) rest++; }
    ok(rest === 0, 'the running track\'s top bend is open to the F I T lanes (past the kerb\'s end): 6 balls driven up into it come back out round it, none rests or is caught (' + rest + ')'); }
}

console.log('the gym\'s furniture');
{ // the outlanes: a ball down either one is kicked back up, thrown across off the deflector, and comes down on a flipper or an inlane
  let neck = 0, kicks = 0, across = 0, onFlip = 0, runs = 0;
  for (const O of S.OUTLANES.filter((q) => !S.KIT[q.room])) for (let seed = 1; seed <= 60; seed++) {
    const y0 = S.ROOMS[O.room].y0, xw = O.side ? S.ROOMS[O.room].xr : S.ROOMS[O.room].xl, x0 = O.side ? 526 + (xw - 560) / 2 : 74 + (xw - 40) / 2;
    const w = at(x0, y0 + 780, (seed % 7 - 3) * 5, 120, seed); let crossX = null, inRoom = false;
    // (2026-12-09: not a ball the tank's outlane dropped down its drain chute: tankOut puts it at x 300 on its way to the gym, and
    // this counted it as thrown back into the room: the pool's left kickback brought back 0 of 60 and this said 60)
    run(w, 4, (q) => { if (q.stats.tkOuts) return true; if (q.stats.kicks && q.x > 110 && q.x < 490) inRoom = true; if (q.stats.kicks && crossX === null && q.y > y0 + 840 && q.vy > 0) crossX = q.x; return q.phase !== 'play' || q.room !== O.room; });
    runs++; kicks += w.stats.kicks ? 1 : 0; across += inRoom ? 1 : 0; neck += w.stats.necks[0]; if (crossX !== null && (crossX < 255 || crossX > 345)) onFlip++;
  }
  ok(kicks === runs && across === runs, 'every outlane ball meets its kickback and is thrown back into the room (' + kicks + ', ' + across + ' of ' + runs + ')');
  ok(neck === 0, 'a kickback never sends the ball up the neck (' + neck + ' of ' + runs + ')');
  ok(onFlip >= runs * 0.7, 'and it comes back down on a flipper or an inlane, not the gap between them: ' + onFlip + ' of ' + runs); }
{ // the top lanes: each lights as the ball rolls through; the three score and start again; a flip moves them
  const w = at(S.LANE_X[1], 2165, 0, 60); run(w, 0.6); ok(w.g.lanes[1] === 1, 'a ball down a top lane lights it');
  w.room = 0; w.g.lanes = [1, 0, 0]; S.setKeys(w, false, true); S.setKeys(w, false, false); ok(w.g.lanes.join('') === '010', 'a right flip moves the lit lane right (' + w.g.lanes.join('') + ')');
  const w2 = at(S.LANE_X[2], 2165, 0, 60); w2.g.lanes = [1, 1, 0]; const p = w2.g.points; run(w2, 0.6); ok(w2.g.lanes.join('') === '000' && w2.g.points - p >= 6000, 'all three lanes: 5,000 and they start again'); }
const facing = (T, d, v) => at(T[0] + T[5] * d, T[1] + T[6] * d, -T[5] * v, -T[6] * v);
{ // the pennants, on the wall bars' face: each drops when struck from the front; the third down clears the bank
  const w = facing(S.PENNANTS[0], 45, 700); w.canT[0] = w.t; run(w, 0.4); ok(w.drops[3] === 0, 'a pennant struck from the front drops');
  const w2 = facing(S.PENNANTS[1], 45, 700); w2.drops[3] = 0; w2.drops[5] = 0; w2.canT[0] = w2.t; run(w2, 0.4);
  ok(w2.g.bankDone[1] === 1 && !S.canLit(w2, 0), 'the third pennant down clears the bank, and leaves the canister resting'); }
{ // the F I T lanes relight a resting canister
  const w = at(S.LANE_X[1], 2165, 0, 60); w.g.lanes = [1, 0, 1]; w.canT[0] = w.t; run(w, 0.6);
  ok(S.canLit(w, 0) && w.g.laneSets === 1, 'the third F I T lane relights the resting oxygen canister'); }
{ // a dropped pennant or weight leaves no way behind the bank
  let behind = 0; for (const [T, id] of (DIV ? [[S.PENNANTS[1], 4]] : [[S.PENNANTS[1], 4], [S.WEIGHTS[1], 1]])) {      // (gym-div: the rack stands free, open floor behind it)
  const w = T === S.WEIGHTS[1] ? at(400, 2632, 700, 0) : facing(T, 45, 700); w.drops[id] = 0; run(w, 0.5); if (T === S.WEIGHTS[1] ? w.x > 545 : (w.x - T[0]) * T[5] + (w.y - T[1]) * T[6] < -8) behind++; }
  ok(behind === 0, 'a ball thrown at a dropped pennant or weight bounces back off the bank'); }
if (!DIV) { // the standups light the climb's jackpot
  const T0 = S.STANDS[6], T1 = S.STANDS[7], m = (T) => at(T[0] + T[5] * 45, T[1] + T[6] * 45, -T[5] * 700, -T[6] * 700);
  const w = m(T0); run(w, 0.3); const w2 = m(T1); w2.g.marks = w.g.marks.slice(); run(w2, 0.3);
  ok(w.g.marks[0] === 1 && w2.g.jack, 'both standups light the jackpot');
  const w3 = atMouth(2600); w3.g.jack = true; const p = w3.g.points; run(w3, 5, (q) => q.room === 1 && q.rail < 0); ok(w3.g.points - p >= 10000 && !w3.g.jack, 'the next ride up the climbing ramp scores 10,000 and spends it'); }
if (!DIV) { // the vaulting box's padded nose is a target, its face along the nose's lower right (2026-12-07; it faced straight down from
  // under the nose's lowest point until then): struck square on, a vault and the ball comes back; the face is the nose's own
  // normal there, its middle just off the nose
  // (the ball's way back read 20 ms after the hit: at 0.3 s it has met the treadmill's end)
  const T = S.STANDS[S.VAULT_ID], w = facing(T, 60, 800); run(w, 0.3, (q) => q.stats.vaults > 0); run(w, 0.02);
  const V = S.GP.vault, a = V.pad.a * Math.PI / 180, nx = V.by * Math.cos(a), ny = V.ax * Math.sin(a), L = Math.hypot(nx, ny);
  const onNose = Math.abs(T[5] - nx / L) < 1e-9 && Math.abs(T[6] - ny / L) < 1e-9 && Math.abs(Math.hypot(T[0] - V.cx - V.ax * Math.cos(a), T[1] - S.ROOMS[0].y0 - V.cy - V.by * Math.sin(a)) - V.pad.off) < 1e-6;
  ok(w.stats.vaults === 1 && w.vx * T[5] + w.vy * T[6] > 0 && onNose, 'the vault\'s nose, struck square on its face (the nose\'s normal at ' + V.pad.a + ' degrees): a vault, and the ball comes back'); }
if (DIV) { // (gym-div) the kickbacks behind gates, and the vault bank
  const y0 = S.ROOMS[0].y0;
  { // THE KICKBACKS BEHIND GATES (Space Cadet's out-lane kickers): each ball comes with both armed; a ball down an outlane is kicked
    // back into the room and that gate shuts; with it shut, the next one down that outlane is lost; the pennants (all three down)
    // arm the left again, the weight rack the right
    let saved = 0, shut = 0, lost = 0, runs = 0;
    for (const O of S.OUTLANES.filter((q) => q.room === 0)) for (let seed = 1; seed <= 20; seed++) {
      const xw = O.side ? S.ROOMS[0].xr : S.ROOMS[0].xl, x0 = O.side ? 526 + (xw - 560) / 2 : 74 + (xw - 40) / 2;
      const w = at(x0, y0 + 780, (seed % 7 - 3) * 5, 120, seed); let inRoom = false; runs++;
      run(w, 3, (q) => { if (q.stats.kicks && q.x > 110 && q.x < 490) inRoom = true; return inRoom || q.phase !== 'play'; });
      if (inRoom && w.phase === 'play') saved++; if (w.g.kickG[O.side] === 0 && w.g.kickG[1 - O.side] === 1) shut++;
      const w2 = at(x0, y0 + 780, (seed % 7 - 3) * 5, 120, seed); w2.g.kickG[O.side] = 0; run(w2, 3, (q) => q.phase !== 'play'); if (w2.phase === 'drain' && w2.stats.gymOut === 1) lost++;
    }
    // (a throw counts as a failure: --break takes pennant 5 out of its bank)
    const w = at(300, y0 + 400); w.g.kickG = [0, 0]; let left = 'x'; try { for (const k of [3, 4, 5]) R.hitDrop(w, k); left = w.g.kickG.join(''); for (const k of [0, 1, 2]) R.hitDrop(w, k); } catch (e) { w.g.kickG = ['x']; }
    ok(saved === runs && shut === runs && lost === runs && left === '10' && w.g.kickG.join('') === '11', 'the kickbacks behind their gates: armed, every outlane ball is kicked back into the room and that gate shuts (' + saved + ', ' + shut + ' of ' + runs + '); shut, the ball is lost (' + lost + '); the pennants arm the left again, the rack the right (' + left + ', ' + w.g.kickG.join('') + ')'); }
  { // THE VAULT BANK (Space Cadet's booster targets): three targets on the vaulting box against the chute. Each struck square from the
    // front drops and counts a vault; the third down pays the whole vault; a ball thrown at a dropped one comes back off the box
    // (thrown from the table's side of the box, the side away from the chute: a target turned to face the box is then struck
    // from behind, and must not count. Thrown along the target's own normal, the check turned with the target.)
    const out = (T) => { const sg = (300 - T[0]) * T[5] > 0 ? 1 : -1; return [T[5] * sg, T[6] * sg]; };
    const front = (T, d, v) => { const [nx, ny] = out(T); return at(T[0] + nx * d, T[1] + ny * d, -nx * v, -ny * v); };
    let each = 0; for (const id of S.VAULT_IDS) { const T = S.DROPS[id], w = front(T, 45, 700); run(w, 0.3); if (w.drops[id] === 0 && w.stats.vaults === 1) each++; }
    const T = S.DROPS[S.VAULT_IDS[1]], w = front(T, 45, 700); w.drops[S.VAULT_IDS[0]] = 0; w.drops[S.VAULT_IDS[2]] = 0; const p = w.g.points; run(w, 0.3);
    const all = w.g.bankDone[S.BANKS.findIndex((B) => B.key === 'vault' || B.key === 'none')] === 1 && w.g.points - p >= 10000;
    const w2 = front(T, 45, 700); w2.drops[S.VAULT_IDS[1]] = 0; run(w2, 0.5); const back = (w2.x - T[0]) * out(T)[0] + (w2.y - T[1]) * out(T)[1] > 0;
    ok(each === 3 && all && back, 'the vault bank on the vaulting box: each target struck square drops and counts a vault (' + each + ' of 3), the third down pays the whole vault, and a ball thrown at a dropped one comes back off the box'); }
}
{ // the dumbbells count reps: twenty hits make a set
  const w = at(300, 2400); const p = w.g.points, n = K.REPS_SET; for (let i = 0; i < n; i++) R.hitBumper(w, i % 3); ok(n === 20 && w.g.repSets === 1 && w.g.reps === 0 && w.g.points - p === n * 100 + 10000, 'twenty dumbbell hits: 10,000 and the reps start again'); }
{ // the hall's flags relight their own room's canister
  let ok2 = 0; for (const [b, can] of [[3, 2]]) { const B = S.BANKS[b], T = S.DROPS[B.ids[1]], w = at(T[0] + T[5] * (b === 2 ? 50 : 90), T[1], -T[5] * 700, 0); if (b === 2) w.fl = 1; w.drops[B.ids[0]] = 0; w.drops[B.ids[2]] = 0; w.canT[can] = w.t; run(w, 0.5); if (S.canLit(w, can) && w.g.bankDone[b] === 1) ok2++; }
  ok(ok2 === 1, 'the hall\'s flags relight its canister'); }
{ // every room's pop bumpers kick
  // (pad-div: the pad's valves stand on the skirt, floor 1, among its walls: the ball comes at each from the first side with
  // room for it, at 500)
  const clr1 = (x, y) => S.SEG.every((g) => { if (g[7] === 0) return true; const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2)); return Math.hypot(x - g[0] - t * dx, y - g[1] - t * dy) > K.R + g[6] + 2; })
    && S.CIRC.every((c) => c[5] === 0 || Math.hypot(x - c[0], y - c[1]) > K.R + c[2] + 2);
  const DP = S.ENG.deckPoly, onDeck = (x, y) => { let c = false; for (let i = 0, j = DP.length - 1; i < DP.length; j = i++) { const a = DP[i], b = DP[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  // (the right one is tucked under the dome by the stack's flap: no side has 18 clear, so nearer, and on sixteen sides)
  const valveAt = (x, y, r) => { for (const gap of [18, 10, 4]) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, d = r + K.R + gap, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d; if (onDeck(px, py) && clr1(px, py)) { const w = at(px, py, -Math.cos(a) * 500, -Math.sin(a) * 500); w.fl = 1; return w; } } return at(x, y - r - 40, 0, 500); };
  // (the gym's corner one, under the balcony's top beside the pier, is struck from below)
  // (the hall's beacons, on its gallery under the S I M lanes, are struck from the side)
  // (the capsule's top thruster, 2026-12-06: 40 over it is inside the room's top wall, so it is hit from the side, as the hall's are)
  // (gym-div: the dumbbells struck from below, the medicine balls on the deck, floor 1)
  // (capsule option B: the scrubbers stand in a column down the life ride's right wall: each is thrown at from the first of sixteen
  // sides (below first, then round), 12 out, whose whole straight path to it is clear of every floor wall and every other part; the corner one from below)
  // (trio-div, the capsule's model: the thrusters stand in a tight three under the D O C K lanes, so the lowest is struck from
  // below; and the bay's third scrubber is in its top corner, the deck's edge 40 over it, so it is struck from below too)
  // (pass 3.1: the medicine balls stand close on the deck, by the T O P fins and the cup, the dumbbells by the moved rack: each
  // is thrown at from the first side
  // (above, below, left, right; 40 out) where the ball stands clear of every wall, post and other bumper)
  const V31M = !!(DIV && S.GP.v31), clr = (x, y) => S.SEG.every((g) => { const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2)); return Math.hypot(x - g[0] - t * dx, y - g[1] - t * dy) > K.R + (g[6] || 0) + 2; }) && S.CIRC.every((c) => Math.hypot(x - c[0], y - c[1]) > K.R + c[2] + 2) && S.BUMPERS.every((b) => Math.hypot(x - b[0], y - b[1]) > K.R + b[2] + 2)
    && S.DROPS.concat(S.STANDS || []).every((T) => { const ax = T[0] - T[2] * T[4], ay = T[1] - T[3] * T[4], dx = 2 * T[2] * T[4], dy = 2 * T[3] * T[4], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / l2)); return Math.hypot(x - ax - t * dx, y - ay - t * dy) > K.R + 4; });
  const medStart = (x, y, r) => { for (const [ux, uy] of [[0, -1], [0, 1], [-1, 0], [1, 0], [-0.7, -0.7], [0.7, -0.7], [-0.7, 0.7], [0.7, 0.7]]) { const sx = x + ux * (r + 40), sy = y + uy * (r + 40); if (clr(sx, sy)) return [sx, sy, -ux * 550, -uy * 550]; } return [x, y - r - 40, 0, 500]; };
  const fanStart = (x, y, r) => { const sclr = (px, py) => S.SEG.every((g) => { if (g[7] === 1) return true; const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((px - g[0]) * dx + (py - g[1]) * dy) / l2)); return Math.hypot(px - g[0] - t * dx, py - g[1] - t * dy) > K.R + (g[6] || 0) + 1; })
      && S.CIRC.every((c) => c[5] === 1 || (c[0] === x && c[1] === y) || Math.hypot(px - c[0], py - c[1]) > K.R + c[2] + 1);
    for (const k of [0, 1, 15, 2, 14, 3, 13, 4, 12, 5, 11, 6, 10, 7, 9, 8]) { const ux = Math.sin(k * Math.PI / 8), uy = Math.cos(k * Math.PI / 8); let ok2 = true;
      for (let d = r + K.R + 2; d <= r + K.R + 12; d += 2) if (!sclr(x + ux * d, y + uy * d)) { ok2 = false; break; }
      if (ok2) { const d = r + K.R + 12; return [x + ux * d, y + uy * d, -ux * 550, -uy * 550]; } }
    return [x, y + r + 45, 0, -550]; };
  let k = 0; S.BUMPERS.forEach(([x, y, r, rm], i) => { if (x < 0) return; const med = DIV && S.MEDBALLS.includes(i), below = (DIV ? (rm === 0 && !med) || i === 8 : i === 8 || i === 2) || (S.DPORT >= 0 && (i === S.THRUSTERS[2] || i === S.FANS[2])), side = rm === 5 && S.THRUSTERS && i === S.THRUSTERS[0] && !(S.CAPB && S.CPB.lanes), sd = rm === 2 && Math.hypot(x - r - 32 - 300, y - 352) < S.HP.faceR + 20 ? -1 : 1, w = (med || (DIV && rm === 0)) && V31M ? at(...medStart(x, y, r)) : S.CAPB && S.FANS.includes(i) ? at(...fanStart(x, y, r)) : S.GANTRY.includes(i) ? at(x, y + r + 30, 0, -550) : S.VALVES.includes(i) ? valveAt(x, y, r) : rm === 2 || side ? at(x - sd * (r + 32), y, sd * 500, 0) : DIV && rm === 0 && !med ? (() => { const ox = S.BUMPERS.some(([bx, by, br], j) => j !== i && Math.hypot(x - 22 - bx, y + r + 50 - by) < br + K.R + 3) ? 22 : -22, d = Math.hypot(22, r + 50); return at(x + ox, y + r + 50, -ox / d * 600, -(r + 50) / d * 600); })() : at(i === 2 && !DIV ? x - 14 : x, below ? y + r + 55 : y - r - 40, 0, below ? -600 : 500); if (med || S.GANTRY.includes(i) || rm === 2 || S.BOTTLES.includes(i) || (S.FANS.includes(i) && !S.CAPB) || (S.CAPB && S.THRUSTERS.includes(i)) || S.VALVES.includes(i) || (rm === 6 && S.CIRC.some((c) => c[3] === 1 && c[4] === i && c[5] === 1))) w.fl = 1; run(w, 0.3);      /* (the HQ's three stand on its deck) */ if (w.bumpT[i] > 0) k++; }); const onT = S.BUMPERS.filter((b) => b[0] >= 0).length; ok(k === onT, 'all ' + onT + ' pop bumpers kick (' + k + ')' + (onT < S.BUMPERS.length ? ', ' + (S.BUMPERS.length - onT) + ' parked off the table' : '')); }      // (option B round 4: the jets on the deck, floor 1; the fourth scrubber parked)
if (!DIV) { // the ways up end in one-way gates: the ball pushes out into the room above
  const w = atMouth(2600); run(w, 6, (q) => q.room === 1 && q.rail < 0); run(w, 0.3); ok(w.gateT.some((t) => t > 0), 'the gym\'s ramp pushes the ball out through its gate into the tank'); }
{ // a ball rolling down the wall onto an outlane's deflector rolls off its tip, never rests there (the gym's left one is the
  // tail of the wall bars' bay: a ball rolls down the bay's face onto it)
  // (the capsule's left one is under the canister's alcove: nothing rolls down the wall onto it, 2026-12-02)
  // (the fuel tanks' left one is under the leak bank since 2026-12-04: the bank's lowest body covers the wall above it, and this
  // check's drop spot is inside that body. The bank's own drops are the next check.)
  // (the hall's left one is under the G-lane's foot since its rebuild, 2026-12-09: the foot's face covers the wall above it down
  // to y 662, and 640 is inside it. A ball rolling down the face comes down the wall onto it: it drops from 676, under the face)
  // (junction-organic: the gym's left one is not dropped on: its drop spot, 112-126 at 650, is inside the left ramp's bay, out of a
  // ball's reach, and nothing rolls down the bay's face onto it any more)
  let rest = 0; for (const D of S.DEFLECT) for (const dx of [0, 14]) { const gymL = D.room === 0 && D.side === 0, hallL = D.room === 2 && D.side === 0 && S.HP.glane && S.HP.glane.foot; if ((D.room === 5 || D.room === 4) && D.side === 0) continue; if (gymL && S.CHAN && S.CHAN.inBay && S.CHAN.inBay(112 + dx, S.ROOMS[0].y0 + 650)) continue; const w = at(gymL ? 112 + dx : D.side ? 548 - dx : 52 + dx, S.ROOMS[D.room].y0 + (gymL ? 650 : hallL ? 676 : 640), 0, 0); run(w, 5); rest += w.stats.nudges; }
  ok(rest === 0, 'a ball dropped onto either deflector rolls off (nudges ' + rest + ')'); }
{ // the fuel tanks' leak bank: a ball dropped anywhere clear over the left wall's strip, from the vent stack down to the deflector,
  // rolls off (nothing rests on a target's roof, in the gaps between the bodies, or where the lowest body meets the deflector).
  // Only spots clear of every solid: a ball started inside a body would look like a pocket.
  const y0 = S.ROOMS[4].y0, R = K.R, inPoly = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const dseg = (px, py, s) => { const [ax, ay, bx, by] = s, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1, u = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / L2)); return Math.hypot(px - ax - dx * u, py - ay - dy * u); };
  const clear = (x, y) => S.SEG.every((s) => (s[7] !== 0 && s[7] !== -1) || dseg(x, y, s) > R + 2 + (s[6] || 0)) && S.CIRC.every((c) => (c[5] != null && c[5] !== 0 && c[5] !== -1) || Math.hypot(x - c[0], y - c[1]) > c[2] + R + 2) && !S.TNK.leakBody.some((b) => inPoly(x, y, b));
  // (Down to 686, where the lowest body meets the deflector: dropped dead still from further down, straight over the outlane
  // post at (88, 766), a ball balances on its top, which no ball in play does.)
  // (at rest = slower than 4 for 1.5 s, short of the flippers. The nudge count is no test here: it fires only after a ball has
  // sat far longer, and missed the pocket the bare targets made, null-tested 2026-12-04: with the wedges out this finds it.)
  let n = 0, rest = 0; for (let x = 48; x <= 132; x += 8) for (let ly = 470; ly <= 686; ly += 8) { if (!clear(x, y0 + ly)) continue; const w = at(x, y0 + ly, 0, 0); w.fl = 0; n++;
    let still = 0; for (let i = 0; i < HZ * 6; i++) { S.stepOnce(w); if (w.rail >= 0 || w.hold >= 0 || w.room !== 4 || w.phase !== 'play') break; still = Math.hypot(w.vx, w.vy) < 4 ? still + 1 : 0; if (still > HZ * 1.5) { if (w.y - y0 < 840) rest++; break; } } }
  ok(n > 60 && rest === 0, 'a ball dropped anywhere clear over the leak bank rolls off (' + n + ' drops, ' + rest + ' came to rest)'); }
{ // nothing perches on the wall bars' face: a ball dropped down it, high and low, rolls off
  // (the high one from 2445 since 2026-12-07: at 2430 the ball started overlapping the vault's target, the old one and the new)
  // (pass 3.1: the bay's lip, beside it, high, middle and low)
  const gy0 = S.ROOMS[0].y0, BF = S.GP.v31 ? [420, 520, 640].map((ly) => S.GYM.faceBay.reduce((a, q) => (Math.abs(q[1] - gy0 - ly) < Math.abs(a[1] - gy0 - ly) ? q : a))).map(([x, y]) => [x + 17, y - 4]) : [[160, 2445], [150, 2490], [125, 2600]];
  // (junction-organic: a drop inside the bay, the left ramp's body now, is left out)
  let n = 0, nb = 0; for (const [x, y] of BF) { if (S.CHAN && S.CHAN.inBay && S.CHAN.inBay(x, y)) { nb++; continue; } const w = at(x, y, 0, 0); run(w, 5); n += w.stats.nudges; }
  ok(n === 0, 'a ball dropped down the wall bars\' face rolls off (nudges ' + n + (nb ? '; ' + nb + ' drops inside the left ramp\'s bay left out' : '') + ')'); }

console.log('the gym\'s gate, and its missions');
const startMis = (w, r, k) => { w.g.M[r].menu = true; w.g.M[r].sel = k; R.closeMenu(w, r); return w; };
// (VP28) mission k of room r passed, every part done in turn
const passMis = (w, r, k) => { startMis(w, r, k); const M = w.g.M[r]; for (let i = 0; i < 9 && M.run >= 0; i++) R.stepDone(w, r); return w; };
{ const w = S.create({ seed: 5 }); const M = w.g.M[0]; ok(!S.gateOpen(w) && M.run < 0 && !M.menu && S.misPassed(M) === 0, 'a new run starts with the gate closed, no mission running and none passed'); }
if (!DIV) { // the ramp shot that climbs with the gate open, sent at the closed gate
  const w = atMouth(2600, true); let rode = false; run(w, 2, (q) => { if (q.rail === S.RAMP_G.id) rode = true; });
  ok(!rode && w.stats.necks[0] === 0 && w.stats.doorHits >= 1 && w.room === 0 && w.y > S.RAMP_G.Y[0], 'the closed gate turns the ramp shot away: the ball bounces off it and never rides the ramp'); }
if (!DIV) { // a ball falling down the mouth from above (the ramp's side) passes the gate
  const r = S.RAMP_G, w = at(r.X[0] + r.t0[0] * 30, r.Y[0] + r.t0[1] * 30, 0, 100); const shut = !S.gateOpen(w); run(w, 1); ok(shut && w.y > r.Y[0] + 40 && w.stats.nudges === 0, 'a ball dropping onto the closed gate from above falls on through, never rests on it'); }
// (VP28, 2026-12-23) THE TWO STEPS: a target chooses, one fixed shot accepts, nothing starts otherwise; the exam is locked until the
// other three are passed; the way up opens after all four
const home0 = (w) => { w.hold = -1; w.rail = -1; w.fl = 0; w.x = w.px = 300; w.y = w.py = S.ROOMS[0].y0 + 860; w.vx = w.vy = 0; S.stepOnce(w); return w; };
const passAll = (w, r, n) => { for (let k = 0; k < n; k++) { startMis(w, r, k); while (w.g.M[r].run >= 0 && !(k === 3 && S.misStep(w, r).part === 'up')) R.stepDone(w, r); } return w; };
{ const w = at(300, 2400), M = w.g.M[0]; R.toWatch(w, true); const none = M.run < 0 && w.notes.some((n) => n.text === 'Choose a mission first'); w.hold = -1;
  R.hitDrop(w, S.VAULT_IDS[0]); const a = M.pick; w.spent = false; R.hitDrop(w, 3); const b = M.pick; const idle = M.run < 0; R.toWatch(w, false); const plunger = M.run < 0; w.hold = -1; R.toWatch(w, true);
  ok(none && a === 0 && b === 2 && idle && plunger && M.run === 2 && M.pick < 0 && M.step === 0, 'the gym: a lap with nothing chosen starts nothing; the vault chooses Warm-up, a pennant changes it to Circuit, neither starts it, nor does the plunger\'s ball; a lap accepts it, and is not itself a step'); }
{ const w = at(S.RAMP_G.X[0] - S.RAMP_G.t0[0] * 40, S.RAMP_G.Y[0] - S.RAMP_G.t0[1] * 40, S.RAMP_G.t0[0] * 2400, S.RAMP_G.t0[1] * 2400); run(w, 3, (q) => q.g.M[0].pick >= 0);
  ok(w.g.M[0].pick === 1, 'a ball that rides the blue lane to the deck chooses Weights'); }
{ const w = at(300, 2400), M = w.g.M[0], hit = () => { w.spent = false; R.hitDrop(w, S.VAULT_IDS.find((k) => w.drops[k])); w.bankT.fill(-1); w.drops.fill(1); };
  passAll(w, 0, 1); hit(); const same = M.pick; passAll(w, 0, 3); const locked = !S.wayEarned(M) && w.g.gateAt < 0; hit(); const exam = M.pick; R.toWatch(w, true);
  ok(same === -1 && locked && exam === 3 && M.run === 3, 'a passed mission\'s target chooses nothing; three passed leave the gate shut and unlock the exam, which any of the three targets then chooses'); }
// (VP28, 2026-12-23, the owner) ONE CHOICE A FLIP: only the first choosing target after a flipper has hit the ball can choose
{ const T = [['vault', 'pennant'], ['crane', 'hose'], ['loop', 'screen'], ['gauge', 'arm'], ['bolt', 'leak'], ['dport', 'star']], bad = [];
  T.forEach(([a, b], r) => { const w = S.create({ seed: 5, stage: r > 2 ? 1 : 0 }); if (r) S.skipTo(w, r); w.phase = 'play'; w.room = r; const M = w.g.M[r], first = () => M.pick;
    R.pickMis(w, r, a); const one = first(); R.pickMis(w, r, b); const same = first(); w.spent = false; R.pickMis(w, r, b); const two = first();
    if (one < 0 || same !== one || two < 0 || two === one) bad.push('room ' + r + ': ' + [one, same, two]); });
  ok(!bad.length, 'one choice a flip, all six mission rooms: the first target chooses, a second in the same flight changes nothing, and after a flip it does (' + (bad.join('; ') || 'all six') + ')');
  if (S.STATION) { const w = S.create({ seed: 1, stage: 1 }), Q = w.g.S7; S.skipTo(w, 6); w.phase = 'play'; w.room = 6; R.pick7(w, 1); const one = Q.pick; R.pick7(w, 4); const same = Q.pick; w.spent = false; R.pick7(w, 4);
    ok(one === 1 && same === 1 && Q.pick === 4, 'and the HQ\'s badges the same (' + [one, same, Q.pick] + ')'); } }
{ // a target already passed, or met while a mission runs, uses the flip up: the bounce off it chooses nothing
  const w = at(300, 2400), M = w.g.M[0]; passMis(w, 0, 0); w.spent = false; R.pickMis(w, 0, 'vault'); R.pickMis(w, 0, 'pennant'); const p = M.pick;
  startMis(w, 0, 1); w.spent = false; R.pickMis(w, 0, 'pennant'); R.passMis(w, 0); R.pickMis(w, 0, 'pennant'); ok(p === -1 && M.pick === -1, 'the bounce off a passed target, or off the one that ended a mission, chooses nothing (' + [p, M.pick] + ')'); }
{ // what makes a flip, every flipper of the table: a swing into the ball does; a press with the ball away, a ball dropping on a flipper at rest, or on one already up, does not
  const bad = [], put = (f, held, away) => { const w = S.create({ seed: 5, stage: f.room > 2 ? 1 : 0 }); if (f.room) S.skipTo(w, f.room); w.phase = 'play'; w.g.inPlay = true; w.room = f.room; w.fl = f.fl; w.rail = w.hold = w.trap = -1; S.FL.forEach((q, j) => { w.fa[j] = q.rest; w.fw[j] = 0; });
    if (held) { w.x = w.px = 300; w.y = w.py = S.ROOMS[f.room].y0 + 300; S.setKeys(w, f.side === 'L', f.side === 'R'); for (let i = 0; i < HZ * 0.3; i++) { w.x = 300; w.y = S.ROOMS[f.room].y0 + 300; w.vx = w.vy = 0; w.rail = w.hold = w.trap = -1; w.phase = 'play'; w.room = f.room; S.stepOnce(w); } }
    const a = held ? f.up : f.rest, t = 0.6, rad = f.r1 + (f.r2 - f.r1) * t, up = f.side === 'L' ? 1 : -1; w.fl = f.fl; w.rail = w.hold = w.trap = -1; w.phase = 'play'; w.room = f.room;
    w.x = w.px = f.px + Math.cos(a) * f.len * t + up * Math.sin(a) * (rad + K.R + 1); w.y = w.py = f.py + Math.sin(a) * f.len * t - up * Math.cos(a) * (rad + K.R + 1); if (away) { w.y = w.py = w.y - 150; } w.vx = 0; w.vy = away ? -200 : 60; w.spent = true; return w; };
  S.FL.forEach((f, i) => { const L = f.side === 'L', go = (w, press, sec) => { let on = false; if (press) S.setKeys(w, L, !L); for (let q = 0; q < HZ * sec; q++) { S.stepOnce(w); on = on || w.onFlip; if (!w.spent || w.room !== f.room) break; } return [on, w.spent]; };
    const swing = go(put(f, false), true, 0.06), rest = go(put(f, false), false, 0.06), up = go(put(f, true), false, 0.06), away = go(put(f, false, true), true, 0.06);
    if (!swing[0] || swing[1]) bad.push(i + ' swing ' + swing); if (!rest[0] || !rest[1]) bad.push(i + ' rest ' + rest); if (!up[0] || !up[1]) bad.push(i + ' up ' + up); if (away[0] || !away[1]) bad.push(i + ' away ' + away); });
  ok(!bad.length, 'a flip is a flipper swinging into the ball, not a press of the button: all ' + S.FL.length + ' flippers (' + (bad.join('; ') || 'swing, at rest, already up, ball away') + ')'); }
{ // a new ball and a new room start afresh
  const w = at(300, 2400); w.spent = true; R.holdBall ? R.holdBall(w, 0) : 0; const ball = !R.holdBall || !w.spent; const v = at(300, 2400); v.spent = true; v.y = v.py = S.ROOMS[1].y0 + 500; S.stepOnce(v); ok(ball && v.room === 1 && !v.spent, 'a new ball, and a ball come into another room, may choose at once'); }
if (S.STATION) { // and the ride out of the capsule into the HQ, which sets the room itself
  const src = require('fs').readFileSync(require('path').join(__dirname, '../../lacerta/play.js'), 'utf8'), i = src.indexOf("shot(w, 'wayIn'); ev"); ok(i > 0 && /w\.room = 6; w\.spent = false;/.test(src.slice(i - 130, i)), 'the ball that rides into the HQ may choose at once'); }
{ // Warm-up: F, I and T, from dark
  const w = at(300, 2400); w.g.lanes = [1, 1, 0]; startMis(w, 0, 0); const dark = w.g.lanes.join('') === '000'; R.passLane(w, 0, 0); R.passLane(w, 1, 0); const two = w.g.M[0].passed[0] < 0; R.passLane(w, 2, 0);
  ok(dark && two && w.g.M[0].passed[0] >= 0 && !S.gateOpen(w), 'Warm-up: F, I and T, from dark, pass it (two do not)'); }
{ // Weights: two plates, then ten dumbbell hits
  const w = startMis(at(300, 2400), 0, 1); R.hitBumper(w, 0); R.hitDrop(w, 0); const one = w.g.M[0].step; R.hitDrop(w, 1); for (let i = 0; i < 9; i++) R.hitBumper(w, i % 3); const nine = w.g.M[0].passed[1] < 0 && w.g.M[0].cnt === 9; R.hitBumper(w, 0);
  ok(one === 0 && nine && w.g.M[0].passed[1] >= 0 && w.g.post, 'Weights: two plates, then ten dumbbell hits pass it (nine do not); the post between the flippers comes up'); }
{ // T O P: seconds for the exam, and the flippers move them
  const w = at(300, 2400), M = w.g.M[0]; for (let i = 0; i < 3; i++) R.passLaneD(w, i); const s = M.saved; for (let i = 0; i < 3; i++) R.passLaneD(w, i); const cap = M.saved; startMis(w, 0, 3); const lim = S.misClock(M, S.MISSIONS[0][3]);
  w.t = M.t0 + K.EXAM_T_GYM + 19; R.stepMis(w); const on = M.run === 3; w.t += 2; R.stepMis(w); const w2 = at(300, 2400); w2.g.lanesD = [1, 0, 0]; S.setKeys(w2, false, true);
  ok(s === 20 && cap === 20 && lim === K.EXAM_T_GYM + 20 && on && M.run < 0 && M.saved === 0 && w2.g.lanesD.join('') === '010', 'T O P save 20 s, once, for the Fitness test\'s next try (' + lim + ' s); a flip moves their lit letter'); }
{ // the pocket finishes the running step, but never the way up
  const L = S.SAUCERS.find((q) => q.kind === 'lap'); let okp = !!L;
  if (L) { const drop = (w) => { w.hold = -1; w.rail = -1; w.relS = -1; w.fl = L.fl || 0; w.x = w.px = L.x; w.y = w.py = L.y + 4; w.vx = 0; w.vy = -100; S.stepOnce(w); }; const w = startMis(at(300, 2400), 0, 1); drop(w); const st = w.g.M[0].step; const v = at(300, 2400); startMis(v, 0, 3); for (let k = 0; k < 3; k++) R.stepDone(v, 0); drop(v); okp = st === 1 && v.g.M[0].step === 3 && v.g.M[0].passed[3] < 0; }
  ok(okp, 'the pocket: a ball in it finishes the running step, but not the way up'); }
{ // (VP26) a bank a mission step asks for stands up: two plates down when Weights starts, all three up within a second; and the
  // rack's plate has its shot off the left flipper, last plate up or down, as the chute's mouth and the left arm have theirs
  const w = at(300, 2400); w.drops[1] = w.drops[2] = 0; startMis(w, 0, 1); run(w, 1); const w2 = at(300, 2400); w2.drops[1] = 0; run(w2, 1);
  ok(w.drops[0] && w.drops[1] && w.drops[2] && !w2.drops[1], 'a mission that asks for a plate stands the whole rack up; with none asking, a plate down stays down'); }
{ // Circuit: six medicine balls, a pennant, the vault (from the flippers), the canister (it takes the ball resting, for this); an extra ball
  const w = startMis(at(300, 2400), 0, 2); const b = w.g.balls; R.hitDrop(w, 3); const early = w.g.M[0].step; for (let i = 0; i < 6; i++) R.hitBumper(w, S.MEDBALLS[i % 3]); const med = w.g.M[0].step;
  R.hitDrop(w, 4); home0(w); R.hitDrop(w, S.VAULT_IDS[1]); const s = S.CANS[0]; w.canT[s.i] = w.t; w.x = s.x; w.y = s.y + 40; w.vx = 0; w.vy = -600; w.px = w.x; w.py = w.y; run(w, 0.3, (q) => q.hold >= 0);
  ok(early === 0 && med === 1 && w.g.M[0].passed[2] >= 0 && w.g.balls === b + 1, 'Circuit: in order only (a pennant first does nothing), six medicine balls, a pennant, the vault, the resting canister; passing it gives a ball'); }
if (!DIV) { // Circuit's vault counts only from the flippers (2026-12-07, the vault fix's follow-up): the right flipper's shot that knocks
  // a pennant down and goes on into the vault in the same flight passes the pennant step only (the vault scores, but is not
  // the step); the ball back at the flippers, the vault counts. The flip times searched are the vault's window off the
  // pennants (465-493): a flight that does both must be found, or this fails.
  const y0 = S.ROOMS[0].y0, home = (q) => q.phase === 'play' && q.room === 0 && q.rail < 0 && q.hold < 0 && q.fl === 0 && q.y - y0 >= K.FLIP_ZONE;
  let found = -1, after = -1, counted = false, v0 = 0;
  // (a throw counts as a failure: --break takes pennant 5 out of its bank, and a real flight that knocks it down stops there)
  try { for (let tf = 460; tf <= 500 && found < 0; tf += 2) {
    const w = startMis(at(368, y0 + 820), 0, 2); S.setKeys(w, false, true); S.steps(w, HZ * 2.5); v0 = w.stats.vaults;
    let pen = -1, left = false;
    for (let i = 0; i < HZ * 3; i++) {
      const ms = i * 1000 / HZ; S.setKeys(w, false, ms >= tf && ms < tf + 250); S.stepOnce(w);
      if (!home(w)) left = true; else if (left) break;      // (the flight: from the flip until the ball is next back at the flippers)
      if (pen < 0 && [3, 4, 5].some((k) => !w.drops[k])) pen = i;
      if (pen >= 0 && w.stats.vaults > v0) { found = tf; after = w.g.M[0].step; break; }
    }
    if (found >= 0) { S.setKeys(w, false, false); run(w, 8, (q) => !q.g.M[0].wait); const there = home(w); R.hitStand(w, S.VAULT_ID); counted = there && w.g.M[0].step === 2; }
  } } catch (e) { found = -2; }
  ok(found >= 0 && after === 1 && counted, 'Circuit: a pennant and the vault in one flight (right flipper, flip at ' + found + ' ms) pass the pennant only; back at the flippers, the vault counts (step after the flight ' + after + ')'); }
if (DIV) { // (gym-div) Circuit's vault counts only from the flippers: no one flight reaches the pennants and the vault bank (they are on
  // either side of the table), so the rule is driven directly: the bank struck in the pennant's own flight is not the step; the
  // ball back at the flippers, it is
  const y0 = S.ROOMS[0].y0, w = startMis(at(300, y0 + 400), 0, 2); R.stepDone(w, 0); R.hitDrop(w, 3); const wait = !!w.g.M[0].wait; R.hitDrop(w, S.VAULT_IDS[0]); const early = w.g.M[0].step;
  w.x = w.px = 300; w.y = w.py = y0 + 860; w.vx = w.vy = 0; S.stepOnce(w); R.hitDrop(w, S.VAULT_IDS[1]);
  ok(wait && early === 2 && w.g.M[0].step === 3, 'Circuit: the vault bank struck in the pennant\'s own flight is not the step (step ' + early + '); back at the flippers, it counts'); }
{ // all four missions passed drop the gate; then the ramp shot climbs into the tank
  const w = passAll(at(300, 2400), 0, 3), three = S.wayEarned(w.g.M[0]); w.g.M[0].passed[3] = w.t; R.openWay(w, 0, false);
  const hold = (sec) => { for (let i = 0; i < Math.round(K.HZ * sec); i++) { S.stepOnce(w); w.x = 300; w.y = 2400; w.vx = w.vy = 0; w.hold = -1; w.rail = -1; } };
  hold(K.DRILL_TRAVEL + K.GATE_DROP - 0.05); const early = S.gateOpen(w); hold(0.1);
  ok(!three && S.wayEarned(w.g.M[0]) && !early && S.gateOpen(w) && w.notes.some((n) => n.text === 'Gate open'), 'the gate drops ' + (K.DRILL_TRAVEL + K.GATE_DROP).toFixed(1) + ' s later (the light runs, the gate drops), not before');
  if (DIV) { const r = S.CHAN; w.x = w.px = r.X[0] - r.t0[0] * 40; w.y = w.py = r.Y[0] - r.t0[1] * 40; w.vx = r.t0[0] * 2400; w.vy = r.t0[1] * 2400; w.fl = 0; w.rail = -1; w.hold = -1; }      // (junction-organic: the left ramp open, a ball shot into its mouth; it was the rope's kicker)
  else { const r = S.RAMP_G; w.x = r.X[0] - r.t0[0] * 60; w.y = r.Y[0] - r.t0[1] * 60; w.px = w.x; w.py = w.y; w.vx = r.t0[0] * 2600; w.vy = r.t0[1] * 2600; }
  run(w, 6, (q) => q.room === 1 && q.rail < 0); ok(w.room === 1 && w.stats.necks[0] === 1, DIV ? 'and then the left ramp takes the ball up into the tank (the rope, until 12-11)' : 'and then the ramp shot climbs into the tank'); }
{ // the Fitness test: a lap, a plate, a pennant, then the climbing ramp, which it opens itself; too slow and it fails
  const w = startMis(at(300, 2400), 0, 3); R.toWatch(w, true); w.hold = -1; R.hitDrop(w, 0); R.hitDrop(w, 3); const open = S.gateOpen(w);
  if (DIV) { const r = S.CHAN; w.x = w.px = r.X[0] - r.t0[0] * 40; w.y = w.py = r.Y[0] - r.t0[1] * 40; w.vx = r.t0[0] * 2400; w.vy = r.t0[1] * 2400; w.fl = 0; }      // (junction-organic: its last part is the left ramp, opened at once; it was the rope)
  else { const r = S.RAMP_G; w.x = r.X[0] - r.t0[0] * 60; w.y = r.Y[0] - r.t0[1] * 60; w.px = w.x; w.py = w.y; w.vx = r.t0[0] * 2600; w.vy = r.t0[1] * 2600; }
  run(w, 6, (q) => q.room === 1 && q.rail < 0);
  const w2 = startMis(at(300, 2400), 0, 3); R.toWatch(w2, true); w2.hold = -1; w2.t += K.EXAM_T_GYM + 1; R.stepMis(w2);
  // (VP28: once its way up is open the exam has no clock left and is not lost with the ball: only the ride up passes it, and nothing else lets the ball up)
  const w4 = passAll(at(300, 2400), 0, 4); w4.t += 500; R.stepMis(w4); R.failMis(w4, 0, 'lost with the ball'); ok(S.gateOpen(w4) && w4.g.M[0].run === 3 && !S.wayEarned(w4.g.M[0]), 'the Fitness test with its way up open waits for the ride: no clock, not lost with the ball');
  ok(open && w.g.M[0].passed[3] >= 0 && w2.g.M[0].run < 0 && w2.g.M[0].passed[3] < 0, (DIV ? 'the Fitness test: its last part opens the left ramp at once and riding it passes the test; over ' : 'the Fitness test: its last part opens the climbing ramp at once and riding it passes the test; over ') + K.EXAM_T_GYM + ' s it fails'); }
{ // the open gate lasts the run: a fall from the tank back into the gym, and a drain past the gym's flippers, keep it
  const w = opened(at(300, 1960, 0, 200)); w.room = 1; w.t += 5; run(w, 1.5, (q) => q.room === 0 && q.y > 2100);
  const w2 = opened(at(300, 2985, 0, 300)); w2.t += 5; run(w2, 0.3); for (let i = 0; i < K.HZ * 2; i++) S.stepOnce(w2);
  ok(w.room === 0 && S.gateOpen(w) && w2.phase === 'ready' && S.gateOpen(w2), 'the gate stays open after a fall into the gym, and after the foot'); }
{ // (VP26, the owner 12-22) THE CLIMB BACK: "they will always come back to the highest room from where they fell", and an
  // Abandon ball button gives a fallen ball up. (Checked on the old newBall: the first, second, fourth and sixth fail.)
  const foot = (w) => { w.x = w.px = 300; w.y = w.py = 2985; w.vx = 0; w.vy = 300; run(w, 0.4, (q) => q.phase !== 'play'); };
  const settle = (w) => { for (let i = 0; i < HZ * 2; i++) S.stepOnce(w); };
  const held = (w, r) => { const [hx, hy] = S.heldAt(r, 'L'); return w.phase === 'held' && w.room === r && Math.hypot(w.x - hx, w.y - hy) < 1; };
  const w = opened(at(300, 1960, 0, 200)); run(w, 1.5, (q) => q.room === 0 && q.y > 2100); const fell = w.room === 0, offer = S.canAbandon(w); foot(w); settle(w);
  ok(fell && offer && held(w, 1) && S.gateOpen(w) && w.g.balls === K.BALLS - 1, 'up in the tank, a fall into the gym and a drain: the next ball is held in the tank (' + w.phase + ', room ' + w.room + '), the gym\'s way up still open');
  ok(w.g.climbSaveArm && w.g.climbSaveRoom === 1 && !S.canAbandon(w), 'and it gets the climb\'s save from its first flip; Abandon ball is not offered in the highest room');
  const w2 = at(300, 960, 0, 200); run(w2, 20, (q) => q.room === 0 && q.y > 2050); foot(w2); settle(w2);
  ok(held(w2, 2), 'up in the hall, falls to the gym and a drain: the next ball is held in the hall (' + w2.phase + ', room ' + w2.room + ')');
  const w3 = opened(at(300, 1960, 0, 200)); run(w3, 1.5, (q) => q.room === 0 && q.y > 2100); const a3 = S.canAbandon(w3), g3 = S.abandon(w3), b3 = w3.phase === 'drain' && w3.g.balls === K.BALLS - 1; settle(w3);
  const w4 = at(300, 1960, 0, 200); w4.g.balls = 1; run(w4, 1.5, (q) => q.room === 0 && q.y > 2100);
  ok(a3 && g3 && b3 && held(w3, 1) && w4.room === 0 && !S.canAbandon(w4) && !S.abandon(w4) && w4.phase === 'play', 'Abandon ball after a fall into the gym: one ball lost, the next held in the tank; never on the last ball');
  if (S.STATION && S.CAPB) { const w5 = S.create({ seed: 3 }); S.skipTo(w5, 5); S.holdBall(w5, 5); w5.phase = 'play'; w5.g.top = 6; R.loseBall(w5, 'drain'); settle(w5);
    ok(held(w5, 6), 'the rocket: up in the station, lost in the capsule below: the next ball is held in the station (' + w5.phase + ', room ' + w5.room + ')'); } }
{ // lane change: a left flip moves the lit lanes left, a right flip right, also while the ball waits at the plunger and rides up the tube
  const w = at(300, 2400); w.g.lanes = [1, 0, 0]; S.setKeys(w, true, false); S.setKeys(w, false, false); const l1 = w.g.lanes.join('');
  const w2 = S.create({ seed: 2 }); w2.g.lanes = [0, 1, 0]; S.setKeys(w2, false, true); S.setKeys(w2, false, false); const l2 = w2.g.lanes.join('');
  S.launch(w2, 1); S.steps(w2, 60); const onTube = w2.rail === S.TUBE.id; S.setKeys(w2, true, false); S.setKeys(w2, false, false); const l3 = w2.g.lanes.join('');
  ok(l1 === '001' && l2 === '001' && onTube && l3 === '010', 'lane change: left flip ' + l1 + ', right flip at the plunger ' + l2 + ', left flip in the tube ' + l3); }
console.log('the tank: a building of two floors, and its missions');
const tankAt = (x, ly, vx, vy) => at(x, 1000 + ly, vx, vy);
const deckAt = (x, ly, vx, vy) => { const w = tankAt(x, ly, vx, vy); w.fl = 1; return w; };
const seen = (w, sec, f) => { const evs = []; run(w, sec, (q) => { evs.push(...q.events); q.events.length = 0; return f && f(q); }); return evs; };
{ const w = S.create({ seed: 5 }); const M = w.g.M[1]; ok(!S.hatchOpen(w) && M.run < 0 && !M.menu && S.misPassed(M) === 0, 'a new run starts with the hatch shut, no mission running and none passed'); }
{ // (plan 2) the floors: a fall from the hall lands on the deck; a ball on the floor meets the deck's face and never gets up onto it
  const w = at(300, 960, 0, 200); run(w, 1, (q) => q.room === 1 && q.y > 1030);
  let up = 0, top = 1e9; for (const x of [250, 380, 440, 490]) { const w2 = tankAt(x, 370, 0, -1600); run(w2, 1.2, (q) => { top = Math.min(top, q.y - 1000); if (q.fl === 1) up++; }); }
  ok(w.room === 1 && w.fl === 1 && !up && top > 100, 'a fall from the hall lands on the tank\'s deck (floor ' + w.fl + '); a ball shot at the deck from the pool stops at its face (' + Math.round(top) + ')'); }
const mouth = (r, v) => at(r.X[0] - r.t0[0] * 40, r.Y[0] - r.t0[1] * 40, r.t0[0] * v, r.t0[1] * v);
{ // the crane: it takes a ball in at its open side, sets it in the ring on the deck, and lets it go to the left flipper; it chooses Suit up
  let good = 0; const n = 6; let w; for (let i = 0; i < n; i++) { w = mouth(S.HOIST, 500 + 200 * i); let rode = false, near = 1e9; const F = S.FL.find((f) => f.room === 1 && f.fl === 1 && f.side === 'L');
    run(w, 6, (q) => { if (q.rail === S.HOIST.id) rode = true; if (rode && q.rail < 0 && q.fl === 1) near = Math.min(near, Math.hypot(q.x - F.px - 30, q.y - F.py - 0)); return rode && q.rail < 0 && q.fl === 0; }); if (rode && near < 45) good++; }
  ok(good === n && w.g.M[1].pick === 0 && w.g.M[1].run < 0 && w.stats.hoists === 1, 'the crane lifts the ball onto the deck and lets it go to the left flipper (' + good + ' of ' + n + '); it chooses Suit up and starts nothing'); }
{ // choosing and accepting: crane, a hose, a panel; the airlock accepts, and with nothing chosen starts nothing; the exam once three are passed
  const A = S.SAUCERS.find((q) => q.kind === 'airlock'), take = (w) => { w.x = w.px = A.x; w.y = w.py = A.y + 40; w.vx = 0; w.vy = -500; w.fl = 0; w.rail = w.hold = -1; run(w, 0.3, (q) => q.hold >= 0); return w; }, got = [];
  const none = take(tankAt(300, 600)).g.M[1].run;
  for (const [key, k] of [['crane', 0], ['hose', 1], ['panel', 2]]) { const w = tankAt(300, 600), M = w.g.M[1]; if (key === 'crane') R.pickMis(w, 1, key); else R.hitStand(w, key === 'hose' ? S.HOSES1[1] : S.PANELS1[4]); const p = M.pick, r0 = M.run; take(w); got.push(p === k && r0 < 0 && M.run === k); }
  const e = passAll(tankAt(300, 600), 1, 3); e.spent = false; R.hitStand(e, S.PANELS1[0]); const x = e.g.M[1].pick; take(e);
  ok(none < 0 && got.every(Boolean) && x === 3 && e.g.M[1].run === 3 && !S.hatchOpen(e), 'the crane chooses Suit up, a hose Dive check, a panel Repair, and the airlock accepts each (' + got.join(' ') + '); nothing chosen, it starts nothing (' + none + '); three passed, any of them chooses Rescue, and the way up is still shut'); }
{ // the airlock: holds the ball a moment, then lets it roll out down the middle, to the left main flipper
  const A = S.SAUCERS.find((q) => q.kind === 'airlock'); let good = 0; const xs = [];
  for (let i = 0; i < 12; i++) { const w = at(A.x + (i % 5) - 2, A.y + 40, 0, -500 - 40 * i); w.rs = i + 1; run(w, 0.3, (q) => q.hold >= 0); const held = w.hold === A.i, t0 = w.t; run(w, 2, (q) => q.hold < 0); const h = w.t - t0; run(w, 4, (q) => q.y > 1000 + 860); xs.push(Math.round(w.x)); if (held && h > 0.3 && w.room === 1 && w.x > 175 && w.x < 290) good++; }
  ok(good === 12, 'the airlock holds the ball, then rolls it down to the left main flipper (' + good + ' of 12, at x ' + Math.min(...xs) + ' to ' + Math.max(...xs) + ')'); }
{ // the helmets save a second each for Rescue, 20 at most, and light the float gauge one a hit
  const w = tankAt(300, 600); for (let i = 0; i < 7; i++) R.hitBumper(w, 3 + i % 3); const s = w.g.M[1].saved, f = w.g.float; for (let i = 0; i < 40; i++) R.hitBumper(w, 3); const cap = w.g.M[1].saved; startMis(w, 1, 3);
  ok(s === 7 && f === 7 && cap === 20 && S.misClock(w.g.M[1], S.MISSIONS[1][3]) === K.EXAM_T_TANK + 20, 'every helmet hit saves a second for Rescue, 20 at most (' + s + ', ' + cap + '), and lights a lamp of the float gauge (' + f + ')'); }
{ // the deck: a ball let go anywhere on it, nobody flipping, comes down off it between the flippers; each flipper sends a ball up it
  let down = 0, n = 0, gap = 0; for (const x of [60, 110, 160, 210, 260, 330, 400, 450, 490]) for (const ly of [165, 210]) { if (S.wingFell(x, ly) || S.GANTRY.map((b) => [S.BUMPERS[b][0], S.BUMPERS[b][1] - 1000]).some(([a, b]) => Math.hypot(x - a, ly - b) < 36)) continue; const w = deckAt(x, ly, 0, 20); let at0 = null; run(w, 1 / 240); if (w.fl === 0) continue;   // (that spot is past the deck's edge, over the pool)
    n++; run(w, 12, (q) => { if (q.fl === 0 && !at0) at0 = q.x; return q.fl === 0 || q.room !== 1; }); if (w.fl === 0) down++; if (at0 > S.TP.deckGap[0] && at0 < S.TP.deckGap[1]) gap++; }
  ok(n > 10 && down === n && gap === n, 'a ball let go on the tank\'s deck, nobody flipping, comes down off it between the flippers (' + down + ', ' + gap + ' of ' + n + ')');
  const DF = S.FL.filter((f) => f.room === 1 && f.fl === 1); let up = 0;
  for (const f of DF) { const L = f.side === 'L', tx = f.px + Math.cos(f.rest) * f.len * 0.7, ty = f.py - 1000 + Math.sin(f.rest) * f.len * 0.7; const w = deckAt(tx, ty - 24, 0, 0); let top = 1e9; run(w, 0.05); S.setKeys(w, L, !L); run(w, 0.9, (q) => { if (q.fl === 1) top = Math.min(top, q.y - 1000); }); if (top < 190) up++; }
  ok(DF.length === 2 && up === 2, 'the tank\'s deck has two flippers and each sends the ball up the deck (' + up + ' of ' + DF.length + ')'); }
{ // the hoses, the dive lights, the panels: struck on the face each counts
  const T0 = (id) => S.STANDS[id], hit = (id) => { const T = T0(id), j = S.PANELS1.indexOf(id), o = j === 0 || j === 3 ? T[4] * 0.8 * Math.sign(T[2]) * (j ? 1 : -1) : 0, w = tankAt(T[0] + T[2] * o + T[5] * 40, T[1] - 1000 + T[3] * o + T[6] * 40, -T[5] * 600, -T[6] * 600); run(w, 0.3); return w.standT[id] > 0; };
  const h = S.HOSES1.filter(hit).length, l = S.LIGHTS1.filter(hit).length, p = S.PANELS1.filter(hit).length;
  ok(h === 3 && l >= 1 && p === 6, 'a ball at its face strikes each hose (' + h + ' of 3), the dive lights (' + l + ' faces) and each solar panel (' + p + ' of 6)'); }
{ // real shots, off a ball held on each flipper: every part of the room is reached by some flip (tank-shots.js has the windows)
  const T = require('./tank-shots.js'), seen0 = {}; S.FL.forEach((f, k) => { if (f.room !== 1) return; for (const d of f.fl ? [0, 1] : [0]) for (const o of T.shots(k, d)) for (const n of o.seq) seen0[n] = (seen0[n] || 0) + 1; });
  const want = ['airlock', 'crane', 'ramp', 'RAMPTOP', 'light', 'control', 'lane', 'helmet0', 'helmet1', 'helmet2', 'hose0', 'hose1', 'hose2', 'panel0', 'panel1', 'panel2', 'panel3', 'panel4', 'panel5', 'suit0', 'suit1', 'suit2', 'bottle0', 'bottle1', 'bottle2'], thin = want.filter((n) => !(seen0[n] >= 5));
  ok(!thin.length, 'every part of the tank is reached off a flipper in 10 ms of flips or more (' + (thin.map((n) => n + ' ' + (seen0[n] || 0) * 2).join(', ') || 'all ' + want.length) + ')'); }
{ // the way up shut: a hard ball meets its top and rolls back down onto the floor, never onto the deck or the hall
  const w = mouth(S.TUBES[1], 1900); let rode = false, deck = false; run(w, 5, (q) => { if (q.rail === S.RAMP_P.id) rode = true; if (q.fl === 1) deck = true; return q.stats.hatchHits > 0 && q.rail < 0; });
  ok(!rode && !deck && w.stats.necks[1] === 0 && w.stats.hatchHits >= 1 && w.room === 1 && w.fl === 0 && w.rail < 0 && w.vy > 0, 'the way up, shut, turns the ball back down its ramp onto the floor (' + [w.stats.hatchHits, w.fl, w.room].join(' ') + ')'); }
const suitIds = S.BANKS.find((b) => b.key === 'suit').ids;
{ // Suit up: the crane, the three suits, the three lanes, the control room, in that order; the suits stay down till it is reported
  const w = startMis(tankAt(300, 600), 1, 0), M = w.g.M[1]; R.hitDrop(w, suitIds[0]); const first = M.step; w.drops[suitIds[0]] = 1; R.mis(w, 1, 'crane'); R.hitDrop(w, suitIds[0]); R.hitDrop(w, suitIds[1]); const two = M.step; R.hitDrop(w, suitIds[2]); const three = M.step;
  const t = S.clone(w); t.x = 300; t.y = 1600; t.fl = 0; let rose = false; for (let i = 0; i < HZ * 2; i++) { S.stepOnce(t); t.x = 300; t.y = 1600; t.vx = t.vy = 0; if (suitIds.some((k) => t.drops[k])) rose = true; }
  for (let i = 0; i < 3; i++) R.passLane(w, i, 1); const lanes = M.step, p0 = w.g.points; w.g.o2 -= 20; const o2 = w.g.o2; R.mis(w, 1, 'control');
  ok(first === 0 && two === 1 && three === 2 && !rose && lanes === 3 && M.passed[0] >= 0 && w.g.points - p0 >= 25000 && Math.abs(w.g.o2 - Math.min(K.O2_MAX, o2 + K.MIS_O2[0])) < 0.01, 'Suit up: the crane, the three suits, the three lanes, then the control room pass it (' + [first, two, three, lanes].join(' ') + '), the suits lying flat till then'); }
{ // the suits: a ball from the deck lays one flat, one on the floor below cannot; the three down arm both kickbacks; they stand again once the ball is off the deck
  const T = S.DROPS[suitIds[1]], go = (f) => { const w = f(T[0] + T[5] * 50, T[1] - 1000 + T[6] * 50, -T[5] * 700, -T[6] * 700); w.g.tkick = [0, 0]; run(w, 0.3); return w; }, w = go(deckAt), w2 = go(tankAt); const one = w.drops[suitIds[1]] === 0;
  R.hitDrop(w, suitIds[0]); R.hitDrop(w, suitIds[2]); const arm = w.g.tkick.join(''); w.fl = 0; for (let i = 0; i < HZ; i++) { w.x = 300; w.y = 1600; w.vx = w.vy = 0; S.stepOnce(w); }
  ok(one && w2.drops[suitIds[1]] === 1 && arm === '11' && suitIds.every((k) => w.drops[k]), 'a ball on the deck lays a suit flat, one on the floor below never; the three down arm both kickbacks (' + arm + '), and they stand again once the ball is off the deck'); }
{ // the control room: suits down, a ball shot at it is held and let out down the deck
  const s = S.SAUCERS[1]; let good = 0; for (let i = 0; i < 8; i++) { const w = deckAt(s.x + (i % 5) - 2, s.y - 1000 + 60, 0, -500 - 60 * i); for (const k of suitIds) w.drops[k] = 0; run(w, 0.4, (q) => q.hold >= 0); const held = w.hold === s.i; run(w, 6, (q) => q.hold < 0 && q.y > 1000 + 190); if (held && w.y > 1190 && w.fl === 1) good++; }
  ok(good === 8, 'the control room takes a ball shot over the fallen suits and lets it out down the deck (' + good + ' of 8)'); }
{ // (pool-div) the tank's kickbacks, behind their gates: both ready as a game starts (and as a ball comes up into the tank); a
  // ready one fires once and is used up; one not ready lets the outlane take the ball under the apron and down to the gym
  const Q = S.KICKS.find((q) => q.room === 1 && q.side === 0), fresh = S.create({ seed: 5 }).g.tkick.join('');
  const w = at(Q.x, Q.y - 30, 0, 300); w.g.tkick = [1, 1]; run(w, 0.4, (q) => q.vy < -300); const kicked = w.vy < -300 && w.g.tkick[0] === 0 && w.room === 1;
  const w2 = at(Q.x, Q.y - 30, 0, 300); w2.g.tkick = [0, 1]; run(w2, 1.5, (q) => q.room === 0);
  ok(fresh === '11' && kicked && w2.room === 0 && w2.stats.tkOuts === 1, 'the tank\'s kickbacks: both ready at the start; a ready one throws the ball back up and is used; one not ready lets the outlane drop the ball to the gym (' + [fresh, kicked, w2.room, w2.stats.tkOuts].join(' ') + ')'); }
{ // Dive check: the three hoses, each once; the lights twice (their two faces struck in one pass are one hit); the crane; six bottle hits
  const w = startMis(tankAt(300, 600), 1, 1), M = w.g.M[1]; R.hitStand(w, S.LIGHTS1[0]); const early = M.step; for (const k of [0, 0, 1]) { R.hitStand(w, S.HOSES1[k]); } const same = M.step; R.hitStand(w, S.HOSES1[2]); const h = M.step;
  w.t += 1; R.hitStand(w, S.LIGHTS1[0]); R.hitStand(w, S.LIGHTS1[1]); const l1 = M.step; w.t += 1; R.hitStand(w, S.LIGHTS1[1]); const l2 = M.step; R.mis(w, 1, 'crane'); for (let i = 0; i < 5; i++) R.hitBumper(w, S.GANTRY[i % 3]); const five = M.passed[1]; R.hitBumper(w, S.GANTRY[0]);
  ok(early === 0 && same === 0 && h === 1 && l1 === 1 && l2 === 2 && five < 0 && M.passed[1] >= 0 && w.g.post, 'Dive check: the three hoses, the dive lights twice, the crane, six bottle hits pass it (' + [early, same, h, l1, l2].join(' ') + '); the centre post comes up'); }
{ // Repair: eight helmets, the six panels each once, the airlock
  const w = startMis(tankAt(300, 600), 1, 2), M = w.g.M[1], b0 = w.g.balls; R.hitStand(w, S.PANELS1[0]); for (let i = 0; i < 7; i++) R.hitBumper(w, 3 + i % 3); const seven = M.step; R.hitBumper(w, 3); const eight = M.step; for (const k of [0, 0, 1, 2, 3, 4]) R.hitStand(w, S.PANELS1[k]); const five = M.step; R.hitStand(w, S.PANELS1[5]); const six = M.step; R.mis(w, 1, 'airlock');
  ok(seven === 0 && eight === 1 && five === 1 && six === 2 && M.passed[2] >= 0 && w.g.balls === b0 + 1, 'Repair: eight helmet hits, the six solar panels (one struck twice is not two), then the airlock pass it (' + [seven, eight, five, six].join(' ') + '); a grade 3 gives a ball'); }
{ // three passed leave the way up shut; Rescue passed opens it, and it takes the ball up into the hall; out of time, the exam fails
  const still = (w, sec) => { for (let i = 0; i < Math.round(HZ * sec); i++) { S.stepOnce(w); w.x = 300; w.y = 1600; w.vx = w.vy = 0; w.fl = 0; } };
  const w = passAll(tankAt(300, 600), 1, 3); still(w, 2); const shut = S.hatchOpen(w); startMis(w, 1, 3); for (const p of ['helmet', 'airlock', 'crane']) R.mis(w, 1, p); const three = S.hatchOpen(w), flat0 = (S.stepOnce(w), suitIds.every((k) => !w.drops[k])); R.mis(w, 1, 'control'); still(w, K.DRILL_TRAVEL + K.GATE_DROP + 0.1); const open = S.hatchOpen(w);
  const v = startMis(tankAt(300, 600), 1, 3); v.t += K.EXAM_T_TANK + 0.1; R.stepMis(v);
  const r = S.TUBES[1]; w.x = r.X[0] - r.t0[0] * 40; w.y = r.Y[0] - r.t0[1] * 40; w.px = w.x; w.py = w.y; w.fl = 0; w.vx = r.t0[0] * 1900; w.vy = r.t0[1] * 1900; run(w, 6, (q) => q.room === 2 && q.rail < 0);
  ok(!shut && !three && flat0 && open && v.g.M[1].run < 0 && !S.hatchOpen(v), 'Rescue: a helmet, the airlock, the crane, the control room (its suits lie flat for it) open the way up; three missions passed, or Rescue unfinished, do not; out of time (' + K.EXAM_T_TANK + ' s) it fails');
  ok(w.room === 2 && w.stats.necks[1] === 1, 'and then the way up takes the ball up into the hall'); }
{ // the ball lost ends the mission running; a fall from the hall keeps what was passed; a new run starts clean
  const w = startMis(tankAt(300, 600), 1, 0); R.loseBall(w, 'drain'); const lost = w.g.M[1].run; const w3 = at(300, 960, 0, 200); passMis(w3, 1, 0); run(w3, 1.5, (q) => q.room === 1 && q.y > 1030);
  ok(lost < 0 && w3.room === 1 && w3.stats.falls === 1 && w3.g.M[1].passed[0] >= 0 && S.misPassed(S.create({ seed: 5 }).g.M[1]) === 0, 'a ball lost ends the mission running; a fall from the hall keeps the missions passed; a new run starts with none'); }
{ // the helmets stand on the pool, right of the station; each kicks a ball from below
  let k = 0; for (let i = 3; i < 6; i++) { const [x, y, r] = S.BUMPERS[i], w = at(x, y + r + 40, 0, -500); run(w, 0.5); if (w.bumpT[i] > 0) k++; }
  ok(k === 3, 'all three helmets kick a ball from below (' + k + ' of 3)'); }
{ // nobody playing, a ball set down anywhere on the pool or the floor comes down past the station, the helmets, the hoses and the lights
  let bad = 0, n = 0; const where = []; for (let x = 40; x <= 560; x += 13) for (const ly of [360, 505, 610]) { const near = (a, b, d) => Math.hypot(x - a, ly - b) < d; if (S.BUMPERS.slice(3, 6).some((b) => near(b[0], b[1] - 1000, 40)) || (ly === 360 && (x < 130 || x > 490 || S.wingFell(x, ly - 24) === false)) || (ly === 505 && (x < 130 || x > 470 || Math.abs(x - 270) < 45)) || (ly === 610 && x > 540)) continue; n++; const w = tankAt(x, ly, (x % 7) * 12 - 36, 0); if (!run(w, 9, (q) => q.y > 1000 + 700 || q.room !== 1 || q.fl === 1)) { bad++; where.push(x + ',' + ly); } }
  ok(n > 60 && !bad, 'nobody playing, no ball stays behind the station, among the helmets or on the side parts (' + bad + ' of ' + n + (bad ? ': ' + where.join(' ') : '') + ')'); }
{ // the story line follows the mission
  const w = tankAt(300, 600); const a = S.beatText(w); R.pickMis(w, 1, 'hose'); const b = S.beatText(w); R.acceptMis(w, 1); const c = S.beatText(w);
  w.g.hatchAt = 0; w.g.M[1].run = -1; const d = S.beatText(w);
  ok(a === 'Choose: crane, hoses or solar panels' && b === 'Accept Dive check: the airlock' && c.startsWith('Connect the three hoses') && d === 'The way up: the red ramp', 'the story line: "' + [a, b, c, d].join('", "') + '"'); }
{ // the rank: grades add up, ten a rank
  const w = tankAt(300, 600); w.g.rankPts = 9; passMis(w, 1, 0);
  ok(w.g.rankPts === 10 && w.notes.some((n) => n.text === 'Promoted: ' + S.RANKS[1]), 'passed missions add their grades to the rank: ten make ' + S.RANKS[1]); }

console.log('the centrifuge');
// THE CENTRIFUGE CUP ON THE FLOOR (trio-div, 2026-12-08, Space Cadet's division): the way up is a kickout hole under the cup's
// loading point, in place of the loading ramp. Lit (the hall's gate open), it holds a ball until the arm brings the cup round,
// whatever the arm's angle, and the cup takes it there; shut, it kicks the ball back out. (Nulled in trio-div's
// tools/hall-null.js: NULL=cfnohold, the hole takes nothing; NULL=cfopen, the hall's gate always open)
const CFC = S.SAUCERS.find((q) => q.kind === 'cfcup'), SIM_DECK = S.HP.deck;
if (CFC) {
  { let caught = 0, worst = 0, off = 0; const n = 36;
    for (let a = 0; a < 360; a += 360 / n) { const w = openedH(at(CFC.x + 50, CFC.y, -300, 0)); w.cfA = a * Math.PI / 180; let t0 = -1, p = null;
      run(w, K.CF_PERIOD + 1, (q) => { if (q.hold === CFC.i && t0 < 0) t0 = q.t; if (q.phase === 'spin' && !p) p = S.cupPos(q.cfA); return q.phase !== 'play'; });
      if (w.phase === 'spin' && t0 >= 0) { caught++; worst = Math.max(worst, w.t - t0); off = Math.max(off, Math.hypot(p[0] - CFC.x, p[1] - CFC.y)); } }
    ok(caught === n && worst <= K.CF_PERIOD + 0.05 && off < 6, 'the centrifuge cup on the floor, lit: a ball rolled into its hole is held until the arm brings the cup round, and the cup takes it there, from every arm angle (' + caught + ' of ' + n + ', the longest wait ' + worst.toFixed(2) + ' s, the cup ' + off.toFixed(1) + ' from the hole)'); }
  // (the hall's rebuild, 2026-12-09: shut, the cup gives it a gentler ride, over the gallery's rail onto the G-lane's landing,
  // then on as after the G-lane. It replaces 'shut, the same ball is held CAN_HOLD and kicked back out (no ride)')
  { let rides = 0, worst = 0, off = 0, peak = 0, zlo = 1e9, onDeck = 0, low = 0; const n = 36;
    for (let a = 0; a < 360; a += 360 / n) { const w = at(CFC.x + 50, CFC.y, -300, 0); w.cfA = a * Math.PI / 180; let t0 = -1, tc = -1, rel = null;
      for (let i = 0; i < HZ * 10; i++) { const ph = w.phase; S.stepOnce(w); if (w.hold === CFC.i && t0 < 0) t0 = w.t; if (w.phase === 'spin' && tc < 0) { tc = w.t; if (w.cfLow) low++; }
        if (w.phase === 'spin') peak = Math.max(peak, w.cfW); if (ph === 'spin' && w.phase === 'thrown') rel = w.cfA; if (w.phase === 'thrown') zlo = Math.min(zlo, w.cfZ);
        if (ph === 'thrown' && w.phase === 'play') { rides++; worst = Math.max(worst, tc - t0); off = Math.max(off, Math.hypot(w.x - 403.8, w.y - 51.9), Math.abs(rel * 180 / Math.PI - K.CF_LOW_ANG) * 10); if (w.fl === 1 && w.room === 2) onDeck++; break; } } }
    ok(rides === n && low === n && onDeck === n && worst <= K.CF_PERIOD + 0.05 && off < 2 && Math.abs(peak / 2 / Math.PI - K.CF_LOW_TURNS) < 0.01 && zlo >= SIM_DECK - 0.5 && !S.hallOpen(at(300, 600)),
      'shut, a ball in the cup\'s hole waits for the arm and gets the gentler ride from every arm angle (' + rides + ' of ' + n + ', the longest wait ' + worst.toFixed(2) + ' s), ' + (peak / 2 / Math.PI).toFixed(3) + ' turns a second, let go at ' + K.CF_LOW_ANG + ' degrees, set down on the gallery at the landing (' + off.toFixed(2) + ' off), never lower than the deck in flight (' + zlo.toFixed(1) + ')'); }
}
if (!CFC) { // the same shot up the loading ramp, with the arm started at every angle: the cup must take it only inside its window
  let caught = 0, tries = 0;
  for (let a = 0; a < 360; a += 1) { const w = at(S.LOAD.X[0], S.LOAD.Y[0]); w.cfA = a * Math.PI / 180; R.enterRail(w, S.LOAD, 900); run(w, 1.5, (q) => q.phase !== 'play' || q.rail < 0); tries++; if (w.phase === 'spin') caught++; }
  const want = 2 * K.CF_WIN + 1;
  ok(caught > 0 && Math.abs(caught - want) <= 1, 'the cup takes the ball in ' + caught + ' of 360 arm angles (window \u00b1' + K.CF_WIN + ' degrees)'); }
if (!CFC) { const w = at(255, 640); w.cfA = S.CF.loadAng + Math.PI; R.enterRail(w, S.LOAD, 900); run(w, 1.2, (q) => q.phase !== 'play'); ok(w.phase === 'play' && w.stats.loadFails === 1, 'with the cup away, the ball comes back down the ramp'); }
{ const w = at(255, 640); w.cfA = S.CF.loadAng; R.catchBall(w); let maxW = 0; run2(w); function run2(q) { for (let i = 0; i < HZ * 8 && q.phase !== 'won'; i++) { S.stepOnce(q); maxW = Math.max(maxW, q.cfW); } }
  ok(w.phase === 'won' && w.stats.graduated && w.g.o2 === K.O2_MAX, 'it spins up, throws the ball through the roof: training complete, tank full');
  ok(w.g.balls === K.BALLS + K.STAGE_BALL && K.STAGE_BALL > 0, 'finishing the stage gives a ball for the next machine (' + w.g.balls + ')');
  ok(S.heightM(w.g.minY) === 30, 'height at graduation: 30 m'); ok(maxW <= 2 * Math.PI * K.CF_TURNS + 1e-6, 'top spin ' + (maxW / 2 / Math.PI).toFixed(2) + ' turns a second'); }

console.log('the centrifuge let go by the player');
// (2026-12-10, the owner's note 3 and choice B) either flipper button during a ride lets the ball go off the cup, along the
// cup's motion; on the lit ride the roof hatch catches a release near it (K.CF_CATCH): a clean launch, K.CF_CLEAN. A miss
// falls back into the hall with the way up still open; no press, the arm throws itself no sooner than K.CF_AUTO.
// (Nulled in the hall's write-up: K.CF_PRESS 99, K.CF_CATCH 0, K.CF_AUTO 0 each fail their checks)
{ const ride = (lit, deg) => { const w = lit ? openedH(at(255, 640)) : at(255, 640); w.cfA = S.CF.loadAng; if (lit) R.catchBall(w); else R.catchLow(w);
    w.events.length = 0; w.spinT = lit ? K.CF_SPIN : K.CF_LOW_SPIN; w.cfW = 2 * Math.PI * (lit ? K.CF_TURNS : K.CF_LOW_TURNS); w.cfA = S.wrapA(deg * Math.PI / 180); return w; };
  const down = (w) => { for (let i = 0; i < HZ * 5 && w.phase === 'thrown'; i++) S.stepOnce(w); return w; };
  { // a press lets go at once, off the cup, along its motion; no flipper moves
    const w = ride(false, 40), fa = w.fa.slice(), p = S.cupPos(w.cfA), v = S.cupVel(w.cfA, w.cfW); S.setKeys(w, true, false);
    const at0 = w.phase === 'thrown' && Math.hypot(w.x - p[0], w.y - p[1]) < 0.01 && Math.hypot(w.vx - v[0], w.vy - v[1]) < 0.01;
    for (let i = 0; i < HZ * 0.2; i++) { S.setKeys(w, true, false); S.stepOnce(w); }
    ok(at0 && w.fa.every((a, i) => K.FLIP_ALL || a === fa[i]) && !w.events.includes('flip'), 'unlit ride: a press lets the ball go that step, off the cup along its motion (' + v.map((q) => q.toFixed(0)).join(', ') + '), and it counts as no flip');
    down(w); ok(w.phase === 'play' && w.room === 2 && !S.hallOpen(w) && (w.stats.cfPress || 0) === 1, 'and it comes down in the hall and plays on (at ' + w.x.toFixed(0) + ', ' + w.y.toFixed(0) + ')'); }
  { const w = ride(false, 40); w.spinT = K.CF_PRESS - 0.05; S.setKeys(w, false, true); ok(w.phase === 'spin', 'a press in the spin\'s first ' + K.CF_PRESS + ' s does nothing'); }
  { // inside the hatch's window: up, the clean launch paid
    const [d0, d1] = S.CF.window(), w = ride(true, (d0 + d1) / 2), sc = w.g.points; S.setKeys(w, false, true);
    for (let i = 0; i < HZ * 2 && w.phase === 'thrown'; i++) S.stepOnce(w);
    ok(w.phase === 'won' && w.stats.cfClean === 1 && w.g.points - sc >= K.CF_CLEAN && w.notes.some((n) => /Clean launch/.test(n.text)), 'lit ride: a press in the hatch\'s window (' + d0 + '-' + d1 + ' degrees at full spin) goes up through the hatch, a clean launch, ' + K.CF_CLEAN); }
  { // outside it: back into the hall, the way up still open, and the next cup shot rides again
    const w = ride(true, 60); S.setKeys(w, true, false); down(w);
    ok(w.phase === 'play' && w.room === 2 && S.hallOpen(w) && !w.stats.graduated && !w.stats.cfClean && w.stats.cfMissed === 1, 'a press outside it misses: the ball falls back into the hall (at ' + w.x.toFixed(0) + ', ' + w.y.toFixed(0) + '), the way up still open');
    if (CFC) { w.x = CFC.x + 50; w.y = CFC.y; w.vx = -300; w.vy = 0; w.fl = 0; w.cfA = S.CF.loadAng; let lit = null; for (let i = 0; i < HZ * 6 && w.phase === 'play'; i++) { S.stepOnce(w); } lit = w.phase === 'spin' && (S.GUP ? w.cfLow : !w.cfLow);
      // (merged with junction-organic: the G-lane is the way up, so an open hall's cup gives the gentle ride, not the ride up)
      ok(lit, S.GUP ? 'and the next shot into the cup rides again (the gentle ride: the G-lane is the way up)' : 'and the next shot into the cup gives the ride up again'); } }
  { // no press: it throws itself through the hatch, no sooner than CF_AUTO, and pays no clean launch
    const w = openedH(at(255, 640)); w.cfA = S.CF.loadAng; R.catchBall(w); let tAt = -1;
    for (let i = 0; i < HZ * 8 && w.phase !== 'won'; i++) { const ph = w.phase; S.stepOnce(w); if (ph === 'spin' && w.phase === 'thrown') tAt = w.spinT; }
    ok(w.phase === 'won' && tAt >= K.CF_AUTO && tAt < K.CF_AUTO + 1 / K.CF_TURNS + 0.01 && !w.stats.cfClean, 'no press: it throws itself through the hatch at ' + tAt.toFixed(2) + ' s (no sooner than ' + K.CF_AUTO + ' s), no clean launch'); }
  { // never set down inside a part, both rides, a release every 10 degrees
    let n = 0, worst = 1e9;
    for (const lit of [false, true]) for (let d = 0; d < 360; d += 10) { const w = ride(lit, d); S.setKeys(w, true, false); down(w); if (w.phase === 'play') { n++; worst = Math.min(worst, R.cfClr(w.x, w.y, w.fl).m); } }
    ok(n >= 60 && worst >= -0.5, 'a ball let go comes down clear of every part (' + n + ' releases, the least clearance ' + worst.toFixed(2) + ')'); }
}
// (hall-plinth, 2026-12-11, the owner's choice A) THE DROGUE: the brass docking cone in the hall's plinth catches a let-go ball whose
// flight comes down within K.DROGUE_R of its middle, holds it K.DROGUE_HOLD, then its kicker throws it along the top of the deck onto
// the gallery's landing, on into the S I M lanes. Docking's second step. Every check through the game's own input (a flipper button
// pressed during the ride). Each null-tested (DROGUE_NULL=r0 | wide | trap | setdown | step | kick | rolling: each must fail its check)
if (S.DRG) {
  console.log('the drogue (hall-plinth)');
  const DN = process.env.DROGUE_NULL || '';
  if (DN === 'r0') K.DROGUE_R = 0;
  if (DN === 'wide') K.DROGUE_R = 400;
  if (DN === 'trap') K.DROGUE_HOLD = 1e9;
  if (DN === 'step') S.MISSIONS[2][1].steps[1].part = 'beacons';
  if (DN === 'kick') S.DRG.land = [300, 160];
  if (DN === 'rolling') { const s0 = S.SAUCERS[S.DROGUE]; s0.kind = 'stack'; s0.cap = 60; }      // (an ordinary hole that takes a rolling ball, reaching past its wall)
  const D = S.DRG, C = [D.at[0], S.ROOMS[2].y0 + D.at[1]];
  // a ride from the floor cup, as the game starts it; pressed (left button) at spinT tp; stepped until the ball is free again or caught
  const ride = (tp, seed) => { const w = at(S.SAUCERS.find((q) => q.kind === 'cfcup').x, S.SAUCERS.find((q) => q.kind === 'cfcup').y, 0, 0, seed || 3); w.cfA = S.CF.loadAng; R.catchLow(w); S.setKeys(w, false, false);
    for (let i = 0; i < HZ * 8 && w.phase === 'spin'; i++) { if (w.spinT >= tp) { S.setKeys(w, true, false); break; } S.stepOnce(w); }
    return w; };
  const until = (w, f, sec) => { for (let i = 0; i < HZ * (sec || 6); i++) { if (f(w)) return true; S.setKeys(w, false, false); S.stepOnce(w); w.events.length = 0; } return f(w); };
  const caught = (w) => w.cfFly && w.cfFly.kind === 'drogue';
  // the window: every press time on the ride, 2 ms steps
  let auto = null; { const w = ride(99); auto = w.spinT; }
  const hits = []; for (let tp = K.CF_PRESS; tp < auto; tp += 0.002) { const w = ride(tp); if (caught(w)) hits.push(tp); }
  const runs = []; for (const t of hits) { const L = runs[runs.length - 1]; if (L && t - L[1] < 0.0021) L[1] = t; else runs.push([t, t]); }
  const big = runs.reduce((a, r) => (!a || r[1] - r[0] > a[1] - a[0] ? r : a), null);
  ok(hits.length * 2 >= 30 && big && (big[1] - big[0]) * 1000 + 2 >= 30, 'the let-go window: ' + hits.length * 2 + ' ms of press times are caught by the drogue (' + runs.map((r) => r[0].toFixed(3) + '-' + r[1].toFixed(3) + ' s').join(', ') + ' into the ride; it lets go by itself at ' + auto.toFixed(3) + ' s), at least 30');
  const mid = big ? (big[0] + big[1]) / 2 : 2.2;
  { // in the window: drawn in, held in the cone, then thrown onto the landing and on through the S I M lanes
    let n = 0, held = 0, holdOk = 0, landed = 0, lanes = 0, sc = 0; const bad = [];
    for (let k = 0; k < 20; k++) {
      const w = ride(mid + ((k % 5) - 2) * 0.004, 30 + k); n++; if (!caught(w)) { bad.push('not caught'); continue; }
      const p0 = w.g.points;
      if (!until(w, (q) => q.hold === S.DROGUE, 3)) { bad.push('not held'); continue; }
      held++; if (Math.hypot(w.x - C[0], w.y - C[1]) < 0.5 && w.phase === 'play' && w.fl === 1 && w.g.points - p0 >= K.DROGUE_PTS) sc++;
      const t0 = w.t; until(w, (q) => q.hold !== S.DROGUE, K.DROGUE_HOLD + K.DROGUE_FLY + 1);
      const ht = w.t - t0; if (w.hold < 0 && ht >= K.DROGUE_HOLD - 0.01 && ht <= K.DROGUE_HOLD + K.DROGUE_FLY + 0.05) holdOk++;
      if (w.hold < 0 && w.phase === 'play' && w.fl === 1 && Math.hypot(w.x - D.land[0], w.y - S.ROOMS[2].y0 - D.land[1]) < 1) landed++;
      let lane = false; for (let i = 0; i < HZ * 3 && w.phase === 'play'; i++) { S.stepOnce(w); if (w.events.includes('S:lanes')) { lane = true; break; } w.events.length = 0; }
      if (lane) lanes++; else bad.push('no lane, at ' + w.x.toFixed(0) + ', ' + w.y.toFixed(0));
    }
    ok(n === 20 && held === 20 && sc === 20 && holdOk === 20, 'a let-go in the window is drawn into the drogue and held in its middle (' + held + ' of ' + n + '), scores ' + K.DROGUE_PTS + ' (' + sc + '), and is held ' + K.DROGUE_HOLD + ' s before its kicker throws it (' + holdOk + ')' + (bad.length ? ' [' + bad.slice(0, 3).join('; ') + ']' : ''));
    ok(landed === 20 && lanes === 20, 'its kicker throws it along the top of the deck onto the gallery\'s landing (' + landed + ' of 20) and it rolls on through the S I M lanes (' + lanes + ' of 20)'); }
  { // outside the window: not caught (before it, after it, and the ride's own let-go)
    const out = []; for (const tp of [big[0] - 0.03, big[0] - 0.012, big[1] + 0.012, big[1] + 0.03, K.CF_PRESS + 0.1, 1.0, 99]) { const w = ride(tp); if (caught(w) || w.stats.drogueCaught) out.push(tp.toFixed(3)); until(w, (q) => q.phase === 'play', 4); if (q2(w)) out.push('held ' + tp.toFixed(3)); }
    function q2(w) { return w.hold === S.DROGUE; }
    ok(out.length === 0, 'a let-go outside the window is not caught: 12 ms and 30 ms either side of it, early in the ride, and the ride\'s own let-go' + (out.length ? ' (caught: ' + out.join(', ') + ')' : '')); }
  { // Docking's second step: passed by docking, not by the beacons
    const w = startMis(at(300, 500), 2, 1); R.mis(w, 2, 'lanes'); for (const i of [0, 1, 2]) R.hitBumper(w, S.BEACONS[i]);
    const notYet = w.g.M[2].passed[1] < 0 && w.g.M[2].step === 1 && S.misStep(w, 2).part === 'drogue' && /dock/i.test(S.misStep(w, 2).say);
    const v = ride(mid); v.g = w.g; until(v, (q) => q.hold === S.DROGUE, 3);
    ok(notYet && v.g.M[2].passed[1] >= 0 && v.notes.some((n) => /Docking passed/.test(n.text)), 'Docking: S I M lit, the second step is "' + S.MISSIONS[2][1].steps[1].say + '" (three beacons do not pass it); a let-go into the drogue passes it'); }
  { // the drogue never traps a ball: a held ball always leaves; balls rolled at the plinth all round its front from the deck leave it, and none is ever taken into it
    let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    let n = 0, gone = 0, takenR = 0, stuck = 0; const bad = [];
    for (let i = 0; i < 400 && n < 60; i++) {
      const a = (160 - rnd() * 200) * Math.PI / 180, rr = D.r + 3 + K.R + 2 + rnd() * 30, x = C[0] + Math.cos(a) * rr, y = C[1] + Math.sin(a) * rr;
      if (R.cfClr(x, y, 1).m < 0.5 || !R.cfMap().near(x, y, 1, true)) continue;
      const th = Math.atan2(C[1] - y, C[0] - x) + (rnd() - 0.5) * 1.6, v = 80 + rnd() * 500; const w = at(x, y, Math.cos(th) * v, Math.sin(th) * v, 50 + i); w.fl = 1; w.room = 2; n++;
      let took = false; run(w, 5, (q) => { if (q.hold === S.DROGUE) took = true; return false; });
      if (took) takenR++;
      if (w.phase !== 'play' || Math.hypot(w.x - C[0], w.y - C[1]) > D.r + 3 + K.R + 40 || w.fl === 0) gone++; else { stuck++; bad.push(Math.round(w.x) + ',' + Math.round(w.y)); }
    }
    const w = at(C[0], C[1]); w.fl = 1; w.room = 2; w.hold = S.DROGUE; w.holdT = 0; let left = false; for (let i = 0; i < HZ * 5; i++) { S.stepOnce(w); if (w.hold !== S.DROGUE) { left = w.phase === 'play'; break; } }      // (5 s: a hold of 1.2 s and a throw of 0.55; still in play, not drained by its oxygen)
    ok(left && n >= 50 && takenR === 0 && stuck === 0, 'the drogue never traps a ball: a ball it holds always leaves (' + left + '); ' + n + ' balls rolled at the plinth\'s front from the deck, any way, none taken into it (' + takenR + '), all ' + gone + ' away from it in 5 s' + (bad.length ? ' (still there: ' + bad.slice(0, 4).join(' ') + ')' : '')); }
  { // no ball set down inside it: every press time over the whole ride, a ball not caught comes down outside the plinth (its outline
    // as the physics has it, S.JHP.plinth, closed along the roof's edge) and clear of every part
    const PL = DN === 'setdown' ? [[D.land[0] - 30, D.land[1] - 30], [D.land[0] + 30, D.land[1] - 30], [D.land[0] + 30, D.land[1] + 30], [D.land[0] - 30, D.land[1] + 30]] : S.JHP.plinth;
    const inPl = (x, y) => { let c = false; for (let i = 0, j = PL.length - 1; i < PL.length; j = i++) { const a = PL[i], b = PL[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
    let n = 0, inside = 0, worst = 1e9; const bad = [];
    for (let tp = K.CF_PRESS; tp <= auto + 0.01; tp += 0.006) { const w = ride(tp); if (caught(w)) continue; until(w, (q) => q.phase === 'play', 5); if (w.phase !== 'play') continue; n++;
      const ly = w.y - S.ROOMS[2].y0; if (w.fl === 1 && inPl(w.x, ly)) { inside++; bad.push(tp.toFixed(3)); } worst = Math.min(worst, R.cfClr(w.x, w.y, w.fl).m); }
    ok(n >= 300 && inside === 0 && worst >= -0.5, 'no ball set down inside the drogue or its plinth: ' + n + ' let-go balls not caught (a press every 6 ms over the whole ride, and the ride\'s own), ' + inside + ' inside, the least clearance ' + worst.toFixed(2) + (bad.length ? ' (' + bad.slice(0, 4).join(', ') + ')' : '')); }
  { // the drawing's window (HP.drogue.win, the arc lit under the cup's way) is the game's own
    const w2 = S.CF.drogueWin(); ok(w2[0] === D.win[0] && w2[1] === D.win[1], 'the window drawn under the cup\'s way, ' + D.win.join('-') + ' degrees, is the angles the game catches at (' + w2.join('-') + ')'); }
  { // (drogue-hint, 2026-12-11) the amber lights shown from the arc to the cone (CF.drogueLine) are the way a let-go ball flies:
    // let go across the middle of the window, every step of its flight lies within a few px of the line, height too, and the
    // line ends in the cone's mouth. (DROGUE_NULL=line moves the line 30 to the right: it must fail)
    const L = S.CF.drogueLine().map((q) => DN === 'line' ? [q[0] + 30, q[1], q[2]] : q);
    let worst = 0, worstZ = 0, n = 0, steps = 0;
    for (const dt of [-0.006, 0, 0.006]) { const w = ride(mid + dt, 70); if (!caught(w)) continue; n++;
      for (let i = 0; i < HZ * 3 && caught(w); i++) { let b = 1e9, bz = 0; for (const q of L) { const d = Math.hypot(q[0] - w.x, q[1] - w.y); if (d < b) { b = d; bz = Math.abs(q[2] - (w.cfZ || 0)); } }
        worst = Math.max(worst, b); worstZ = Math.max(worstZ, bz); steps++; S.setKeys(w, false, false); S.stepOnce(w); } }
    const end = L.length ? L[L.length - 1] : [1e9, 1e9, 0], endOk = Math.hypot(end[0] - C[0], end[1] - C[1]) < 0.5 && Math.abs(end[2] - D.mouth) < 0.5;
    ok(n === 3 && steps > 60 && worst <= 12 && worstZ <= 12 && endOk, 'the lights from the arc to the drogue are the let-go ball\'s own way: 3 let-goes across the window (' + n + ' caught), every step of their flight (' + steps + ') within ' + worst.toFixed(1) + ' px of the line (12 allowed), its height within ' + worstZ.toFixed(1) + ', the line ending in the cone\'s mouth (' + endOk + ')'); }
}
// (junction-organic, 2026-12-11, the owner's morning note: the way up from the hall is a shot the player makes) THE G-LANE IS THE
// WAY UP: a ball sent up the lane, open, is fired up the launch channel into the roof hatch: training complete; shut, the
// same ball is thrown onto the gallery as before, and the stage goes on; open, the centrifuge's cup gives the gentle ride
// (it no longer throws the ball up). A ball too weak for the lane rolls back out of it, open or shut.
if (S.GUP) {
  const lane = (open, v) => { const w = at(120, 600); if (open) openedH(w); R.enterRail(w, S.LOOP, v); const sh = []; let maxZ = 0, lp = null;
    for (let i = 0; i < HZ * 5 && w.phase === 'play'; i++) { S.stepOnce(w); for (const e of w.events) { if (e.startsWith('S:')) sh.push(e.slice(2)); if (e === 'S:loop' && !lp) lp = { fl: w.fl, room: w.room, phase: w.phase }; } w.events.length = 0; if (w.rail === S.GUP.id) maxZ = Math.max(maxZ, w.z); } return { w, sh, maxZ, lp }; };
  { const { w, sh } = lane(true, 900); ok(w.phase === 'won' && w.stats.graduated && w.wonUp && Math.hypot(w.x - 66, w.y + 20) < 1 && sh.includes('neck') && !sh.includes('glaneKick') && !sh.includes('loop'),
      'open: up the G-lane, the kicker fires the ball up the launch channel into the roof hatch: training complete (' + sh.join(' ') + ')');
    // (v2, 2026-12-11, the owner: "is it obstructed by the flipper when it lands": the hatch moved from (228, -12), under the pad's
    // left flipper's tip, to (66, -20); the ball comes into the pad down its left inlane, no longer straight onto the flipper)
    const b = w.g.balls, went = S.nextStage(w), y3 = S.ROOMS[3].y0, A = S.ARRIVE;
    ok(went && w.g.stage === 1 && w.phase === 'play' && w.room === 3 && w.g.balls === b && w.arriveIn != null && Math.hypot(w.x - A.x, w.y - (y3 + A.ly)) < 1,
      'and on into the rocket: the ball comes up out of the way-in at the top of the pad\'s left inlane (' + w.x.toFixed(1) + ', ' + (w.y - y3).toFixed(1) + ')');
    const fa = w.fa[7]; let moved = false;
    for (let i = 0; i < HZ * 5 && w.phase === 'play'; i++) { S.setKeys(w, i % 8 < 4, i % 8 < 4); S.stepOnce(w); w.events.length = 0; if (Math.abs(w.fa[7] - fa) > 1e-6) moved = true; }
    const [hx, hy] = S.heldAt(3, 'L');
    ok(w.phase === 'held' && Math.hypot(w.x - hx, w.y - hy) < 0.5 && !moved && w.arriveIn == null,
      'it rolls down the inlane onto the raised left flipper and is held in its cradle as every stage\'s ball is; flips through the arrival move no flipper'); }
  // (v5, 2026-12-11, the owner's sketch: shut, the ball comes back out of the lane's side onto the hall's floor, no longer
  // thrown onto the gallery: floor 0 here, was 1)
  { const { w, sh, lp } = lane(false, 900); ok(lp && lp.phase === 'play' && !w.stats.graduated && lp.room === 2 && lp.fl === (S.GLF ? 0 : 1) && sh.includes('glaneKick') && sh.includes('loop') && !sh.includes('neck'),
      'shut: the same shot comes back into play (' + (S.GLF ? 'out of the lane\'s side onto the hall\'s floor' : 'onto the gallery') + '; ' + sh.slice(0, 6).join(' ') + ' ...)'); }
  // (v4, 2026-12-11, the owner's mock: THE FLAP) shut, the ball the kicker fires up the lane meets the flap hanging across it
  // from its hinge on the right wall and is turned along it, out through the opening under the hinge, clear of both of the
  // wall's ends, and back onto the hall's floor (v5); open, the flap hangs along the right wall, filling the opening (v5).
  // The flap check is tried on a flap moved 20 down the lane (null): it must fail there
  if (S.GLF) { const F = S.GLF, y2 = S.ROOMS[2].y0, segD = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - a[0] - dx * u, py - a[1] - dy * u); };
    const w = at(120, 600); R.enterRail(w, S.LOOP, 900); const path = []; let off = null;
    for (let i = 0; i < HZ * 6 && w.phase === 'play'; i++) { S.stepOnce(w); w.events.length = 0; if (w.rail === S.LOOP.id && w.rs_ > S.LOOP.kickS) path.push([w.x, w.y - y2]); else if (path.length && !off && w.rail !== S.LOOP.id) off = { x: w.x, ly: w.y - y2, fl: w.fl, room: w.room }; }
    const lineX = (y) => 63 + (284 - y) * 0.0125;
    const turned = (FF) => { let minF = 1e9, iT = -1; path.forEach(([x, y], i) => { const d = segD(x, y, FF.hinge, FF.tip); if (d < minF) minF = d; if (iT < 0 && d <= F.half + 15 + 0.6) iT = i; }); if (iT < 0) return { minF, hPre: 0, hPost: 0, ok: false };      // (v5: the first touch; past it the way out bends down to the floor)
     
      // touching it (its centre the flap's half-thickness and its own radius off), and turned there: heading up the lane before, along the flap after
      const at_ = path[iT], far = (dir) => { let j = iT; while (path[j + dir] && Math.hypot(path[j][0] - at_[0], path[j][1] - at_[1]) < 12) j += dir; return path[j]; }, pre = far(-1), post = far(1);      // (12 either side: the rail's spline rounds the turn)
      const hPre = Math.atan2(at_[1] - pre[1], at_[0] - pre[0]), hPost = Math.atan2(post[1] - at_[1], post[0] - at_[0]), hF = Math.atan2(FF.hinge[1] - FF.tip[1], FF.hinge[0] - FF.tip[0]);
      return { minF, hPre, hPost, ok: Math.abs(minF - (F.half + 15)) < 0.6 && Math.abs(hPre + Math.PI / 2) < 0.2 && Math.abs(hPost - hF) < 0.2 }; };
    let cross = null, minW = 1e9; for (const [x, y] of path) { if (!cross && x >= lineX(y) + 22) cross = y;
      for (let yy = 120; yy <= 300; yy += 0.5) { if (yy > F.gap[0] && yy < F.gap[1]) continue; const lx = lineX(yy), cx = Math.max(lx + 17, Math.min(lx + 27, x)); minW = Math.min(minW, Math.hypot(x - cx, y - yy)); } }
    const t = turned(F), tn = turned({ hinge: [F.hinge[0], F.hinge[1] + 20], tip: [F.tip[0], F.tip[1] + 20] });
    ok(t.ok && !tn.ok, 'shut: the ball fired up the lane meets the flap (its centre ' + t.minF.toFixed(1) + ' off the flap\'s line, ' + (F.half + 15) + ' is touching) and is turned along it (heading ' + (t.hPre / Math.PI * 180).toFixed(0) + ' then ' + (t.hPost / Math.PI * 180).toFixed(0) + ' deg); null, a flap 20 lower: ' + tn.minF.toFixed(1) + ', ' + (tn.ok ? 'PASSES (check broken)' : 'fails'));
    ok(cross != null && cross > F.gap[0] && cross < F.gap[1] && minW >= 15 - 0.05, 'shut: it leaves the lane through the opening under the hinge (crossing the right wall\'s line at y ' + (cross || 0).toFixed(1) + ', the opening ' + F.gap.join('-') + '), clear of the wall\'s ends (' + minW.toFixed(1) + ', a ball is 15)');
    // (v5) back onto the hall's floor, rolling into play, clear of the warning lights' bank (moved up the pump room's face):
    // 40 seeds (the release speed is random), the ball's centre from each target's line over the first 2 s off the rail, at
    // least 20 (15 its radius, 3 the target, 2 to spare); null: the bank where it stood before (13, 38, 63 along its face)
    const W = S.DROPS.slice(31, 34), oldW = [13, 38, 63].map((d) => { const P = [[152, 198], [122, 220], [88, 238]]; let i = 1, acc = 0; while (i < P.length - 1 && acc + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) < d) { acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); i++; }
      const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, u = d - acc; let nx = -ty, ny = tx; if (ny < 0) { nx = -nx; ny = -ny; } return [a[0] + tx * u + nx * 9, y2 + a[1] + ty * u + ny * 9, tx, ty, 11]; });
    const tD = (x, y, d) => { const u = Math.max(-d[4], Math.min(d[4], (x - d[0]) * d[2] + (y - d[1]) * d[3])); return Math.hypot(x - d[0] - d[2] * u, y - d[1] - d[3] * u); };
    let mNew = 1e9, mOld = 1e9, floor0 = 0, drops = 0;
    for (let sd = 1; sd <= 40; sd++) { const q = at(120, y2 + 600, 0, 0, sd); R.enterRail(q, S.LOOP, 900); let o = -1;
      for (let i = 0; i < HZ * 4 && q.phase === 'play'; i++) { S.stepOnce(q); if (o < 0 && q.events.includes('S:loop')) { o = q.t; if (q.fl === 0 && q.room === 2 && q.rail < 0) floor0++; } if (o >= 0 && q.events.includes('S:warn')) drops++; q.events.length = 0;
        if (o >= 0 && q.t - o < 2) { for (const d of W) mNew = Math.min(mNew, tD(q.x, q.y, d)); for (const d of oldW) mOld = Math.min(mOld, tD(q.x, q.y, d)); } }
      if (o >= 0) for (let k = 0; k < path.length; k += 4) { const [x, ly] = path[k]; for (const d of W) mNew = Math.min(mNew, tD(x, y2 + ly, d)); for (const d of oldW) mOld = Math.min(mOld, tD(x, y2 + ly, d)); } }
    ok(floor0 === 40 && drops === 0 && mNew >= 20 && mOld < 20, 'shut: out of the opening it comes down onto the hall\'s floor and rolls into play (' + floor0 + ' of 40), clear of the warning lights (their bank on the pump room\'s new edge, above the hinge: ' + mNew.toFixed(1) + ' from a target, 0 knocked down; null, the bank where it stood: ' + mOld.toFixed(1) + ')');
    // (v5, the owner's sketch: open, the flap swings DOWN to hang along the right wall's line under the hinge, filling the
    // opening.) The holes left in the right wall's line, from the upper wall's end to the lower's: each under a ball's
    // diameter, so no ball leaves through it; null, the flap at its shut angle leaves the opening
    const holes = (tip) => { const ends = [F.gap[0], F.gap[1]]; const lo = Math.min(F.hinge[1], tip[1]) - F.half, hi = Math.max(F.hinge[1], tip[1]) + F.half, inLine = Math.abs(tip[0] - F.hinge[0]) < 6;
      return inLine ? Math.max(lo - ends[0], ends[1] - hi, 0) : ends[1] - ends[0]; };
    let minO = 1e9; for (let sv = 0; sv < S.GUP.L; sv += 1) { const p = S.railPos(S.GUP, sv); minO = Math.min(minO, segD(p[0], p[1] - y2, F.hinge, F.open)); }
    ok(holes(F.open) < 30 && holes(F.tip) >= 30 && minO >= F.half + 15, 'open: the flap hangs from the hinge along the right wall, filling the opening (the widest hole left ' + holes(F.open).toFixed(1) + ', a ball is 30; null, the flap shut: ' + holes(F.tip).toFixed(1) + '), and the ball going straight up the channel passes it (' + minO.toFixed(1) + ' off, ' + (F.half + 15) + ' touches)');
    // (v5) the warning lights, moved: still knocked down from the right flipper (a ball rolled at each target's face)
    { let n = 0; for (const d of W) { const q = at(d[0] + d[5] * 40, d[1] + d[6] * 40, -d[5] * 500, -d[6] * 500); for (const k of [31, 32, 33]) q.drops[k] = 1; run(q, 0.4, () => false); if ([31, 32, 33].some((k) => !q.drops[k])) n++; }
      ok(n === 3, 'the warning lights in their new place: a ball rolled at each target knocks it down (' + n + ' of 3)'); }
    // (glane-flags, the owner's sketch: "the flags need to be moved up or the gate needs to be moved down") every part of
    // every target (its line's ends and its 5 of thickness) above the flap's hinge, the bank starting right of it, so the
    // opening under the hinge has nothing beside it; null, the bank as v5 left it (36, 58, 80 along the old face): below it
    { const v5 = [36, 58, 80].map((d) => { const P = [[170, 168], [152, 198], [122, 220], [88, 238]]; let i = 1, acc = 0; while (i < P.length - 1 && acc + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) < d) { acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); i++; }
        const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, u = d - acc; let nx = -ty, ny = tx; if (ny < 0) { nx = -nx; ny = -ny; } return [a[0] + tx * u + nx * 9, y2 + a[1] + ty * u + ny * 9, tx, ty, 11]; });
      const lowY = (B) => Math.max(...B.map((d) => Math.max(d[1] + d[3] * d[4], d[1] - d[3] * d[4]) + 5 - y2)), leftX = (B) => Math.min(...B.map((d) => Math.min(d[0] + d[2] * d[4], d[0] - d[2] * d[4]) - 5));
      const lN = lowY(W), lO = lowY(v5), xN = leftX(W);
      ok(lN < F.hinge[1] && xN > F.hinge[0] && lO >= F.hinge[1], 'the warning lights stand above the flap\'s hinge (their lowest part at y ' + lN.toFixed(1) + ', the hinge at ' + F.hinge[1] + '), starting ' + (xN - F.hinge[0]).toFixed(1) + ' right of it; null, the bank as it stood before: ' + lO.toFixed(1) + ', ' + (lO >= F.hinge[1] ? 'below, fails' : 'ABOVE (check broken)')); } }
  { const a = lane(true, 250), b = lane(false, 250); ok(!a.w.stats.graduated && !b.w.stats.graduated && a.sh.includes('loopFail') && b.sh.includes('loopFail') && !a.sh.includes('neck'),
      'a weak shot rolls back out of the lane, open or shut: a miss is a miss'); }
  { const w = openedH(at(CFC.x + 50, CFC.y, -300, 0)); w.cfA = S.CF.loadAng + 1; let low = false; run(w, K.CF_PERIOD + 3, (q) => { if (q.phase === 'spin') low = q.cfLow; return q.phase === 'thrown'; });
    run(w, 4, (q) => q.phase === 'play'); ok(low && !w.stats.graduated && w.room === 2, 'open, the centrifuge\'s cup gives the gentle ride onto the gallery: it no longer carries the ball up'); }
  { const w = at(300, 500); ok(S.beatText(openedH(w)) === 'Up the G-lane' && S.MISSIONS[2][3].steps[3].say === 'The G-lane: up to the pad', 'the story line and the exam\'s last part name the G-lane'); }
}

console.log('the hall\'s gate');
if (!CFC) { const L = S.LOAD, mk = () => at(L.X[0] - L.t0[0] * 50, L.Y[0] - L.t0[1] * 50, L.t0[0] * 900, L.t0[1] * 900);
  const w = mk(); run(w, 0.4, (q) => q.rail >= 0); ok(w.rail < 0 && (w.stats.hallHits || 0) >= 1 && !S.hallOpen(w), 'the shut gate turns a ball away from the loading ramp');
  const w2 = openedH(mk()); run(w2, 0.4, (q) => q.rail >= 0); ok(w2.rail === L.id, 'open, the same shot rides the loading ramp'); }
console.log('the hall: the loop, the simulator and its missions');
{ // the simulator (VP28): nothing chosen, it starts nothing; a screen chooses Docking, and its capsule accepts it, then launches the ball
  // over the beacons, down above S I M
  const L = S.SIMR, go = (pick) => { const w = at(L.X[0] - L.t0[0] * 30, L.Y[0] - L.t0[1] * 30, L.t0[0] * 500, L.t0[1] * 500); if (pick) R.pickMis(w, 2, pick);
    run(w, 2, (q) => q.simHold >= 0); const held = w.simHold >= 0, run_ = w.g.M[2].run; let lane = false, over = 0, beacon = false; run(w, 8, (q) => { if (q.rail === S.SIMFLY.id) over = Math.max(over, q.z); if (q.lastShot === 'lanes') lane = true; if (S.BEACONS.some((i) => q.bumpT[i] === q.t)) beacon = true; return lane && beacon; });
    return { held, run: run_, lane, beacon, over, menu: w.g.M[2].menu }; };
  const a = go(null), b = go('screen');
  ok(a.held && a.run < 0 && !a.menu && b.held && b.run === 1, 'the simulator: with nothing chosen it starts nothing; Docking chosen by a screen, it accepts it (' + a.run + ', ' + b.run + ')');
  ok(b.over > 90 && b.lane && b.beacon, 'and it launches the ball over the beacons (' + b.over.toFixed(0) + ' up), down through S I M and in among them'); }
{ // a weak shot into the simulator is carried in all the same (its chain), as the scoop took any ball that reached it
  const L = S.SIMR, w = at(L.X[0] - L.t0[0] * 24, L.Y[0] - L.t0[1] * 24, L.t0[0] * 300, L.t0[1] * 300);
  run(w, 3, (q) => q.simHold >= 0); ok(w.simHold >= 0, 'a slow ball into the simulator\'s mouth is carried into the capsule'); }
{ // the loop: a good shot rides over the pump room onto the gallery, turning the spinner; a weak one rolls back out
  const L = S.LOOP, mk = (v) => { const w = at(L.X[0] - L.t0[0] * 30, L.Y[0] - L.t0[1] * 30, L.t0[0] * v, L.t0[1] * v); return w; };
  const w = mk(1300); run(w, 3, (q) => q.stats.loops > 0 && q.rail < 0); const w2 = mk(500); run(w2, 3, (q) => q.stats.loopFails > 0);
  ok(w.stats.loops === 1 && (S.GLF ? w.fl === 0 && w.room === 2 && w.y - S.ROOMS[2].y0 > 240 : w.fl === 1 && w.y < 120 && w.x > 250) && (w.stats.spins || 0) >= 8 && w2.stats.loops === 0 && w2.stats.loopFails === 1 && w2.fl === 0, (S.GLF ? 'a loop shot rides up the G-lane and, the way shut, comes back out of the lane\'s side onto the hall\'s floor (v5, the owner\'s sketch; was over onto the gallery) (' : 'a loop shot rides over the top onto the gallery (') + Math.round(w.x) + ', ' + Math.round(w.y) + ', floor ' + w.fl + '), the spinner turns ' + w.stats.spins + '; too weak it rolls back out'); }
{ // the hall as a building (2026-12-01): every ball on the gallery comes back down to the floor, by the drop or the open left
  // wing, none caught (60 balls at rest across the deck)
  const inP = (x, y, P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  let n = 0, down = 0, nudges = 0;
  for (let s = 1; n < 60 && s < 4000; s++) { const x = 180 + (s * 53 % 375), y = 20 + (s * 71 % 300);
    if (Math.hypot(x - 300, y - 352) < S.HP.faceR + 20 || y > S.HALL.dropY(Math.max(x, S.HALL.drop[0][0])) - 6 || inP(x, y, S.HALL.pump)) continue;
    // (junction-organic, hall/pad, 2026-12-11: nor inside the launch chute's plinth, a solid on the deck, or within a ball of it)
    if (S.JHP && (inP(x, y, S.JHP.plinth.concat([[S.JHP.plinth[S.JHP.plinth.length - 1][0], 0], [S.JHP.plinth[0][0], 0]])) || S.JHP.plinth.some((p) => Math.hypot(x - p[0], y - p[1]) < 18))) continue;
    if (S.CIRC.some((c) => c[5] !== 0 && Math.hypot(x - c[0], y - c[1]) < c[2] + 20)) continue;
    if (S.HP.lanes.guides.some((gx) => Math.abs(x - gx) < 20 && y > S.HP.lanes.g0 - 20 && y < S.HP.lanes.g1 + 20)) continue;
    n++; const w = at(x, y, 0, 0, s); w.fl = 1; run(w, 15, (q) => q.fl === 0 && q.y > 400); if (w.fl === 0 && w.y > 400) down++; nudges += w.stats.nudges; }
  ok(n === 60 && down >= 59 && nudges <= 2, 'balls dropped on the gallery come down to the floor: ' + down + ' of ' + n + ' within 15 s, nudged ' + nudges); }
{ // the loop's rides light every one of the S I M lanes (it lets the ball out over S at a range of speeds)
  const L = S.LOOP, lit = [0, 0, 0];
  for (let s = 1; s <= 40; s++) { const v = 1000 + (s * 37 % 600), w = at(L.X[0] - L.t0[0] * 30, L.Y[0] - L.t0[1] * 30, L.t0[0] * v, L.t0[1] * v, s); run(w, 4); [35, 36, 37].forEach((k, j) => { if (w.rollT[k] > 0) lit[j]++; }); }
  // (v5, 2026-12-11: with the owner's flap the shut G-lane ball comes back onto the hall's floor, no longer over S I M; the lanes
  // are fed by the centrifuge's gentle ride, which lets the ball out on the gallery where the loop did: forty of those instead)
  if (S.GLF) { lit.fill(0); for (let s = 1; s <= 40; s++) { const w = at(CFC.x + 50, CFC.y, -300, 0, s); w.cfA = S.CF.loadAng + 1; for (let i = 0; i < HZ * 7; i++) { S.stepOnce(w); w.events.length = 0; } /* (stepped through the ride's spin and throw: run() stops off 'play') */ [35, 36, 37].forEach((k, j) => { if (w.rollT[k] > 0) lit[j]++; }); }
    ok(lit.every((c) => c >= 4), 'forty centrifuge rides roll down every S I M lane (S ' + lit[0] + ', I ' + lit[1] + ', M ' + lit[2] + '): with the flap the G-lane\'s shut ball no longer goes there'); }
  else ok(lit.every((c) => c >= 4), 'forty loop rides roll down every S I M lane (S ' + lit[0] + ', I ' + lit[1] + ', M ' + lit[2] + ')'); }
{ // the screens stand in the gallery's lip: struck from the floor below and from the deck above
  // (the third, at 80 degrees: clear of the beacons and the lanes on the deck behind it)
  const sc = S.HP.screens[2], hx = 300, hy = 352, ux = (hx - sc[0]) / S.HP.faceR, uy = (hy - sc[1]) / S.HP.faceR;
  const w = at(sc[0] + ux * 40, sc[1] + uy * 40, -ux * 400, -uy * 400); run(w, 0.4); const below = w.standT[4] > 0;
  const w2 = at(sc[0] - ux * 40, sc[1] - uy * 40, ux * 300, uy * 300); w2.fl = 1; run(w2, 0.4); const above = w2.standT[4] > 0;
  ok(below && above, 'a screen is struck from the floor (' + below + ') and from the gallery (' + above + ')'); }
{ // the tank's line comes up through the floor at the hatch, onto the hall floor
  const w = at(S.RAMP_P.X[0], S.RAMP_P.Y[0]); w.fl = 1; R.enterRail(w, S.RAMP_P, 420); run(w, 6, (q) => q.rail < 0);
  ok(w.room === 2 && w.fl === 0 && Math.hypot(w.x - S.HP.hatch[0], w.y - S.HP.hatch[1]) < 30, 'the tank\'s line lets the ball out on the hall floor at the hatch (' + Math.round(w.x) + ', ' + Math.round(w.y) + ')'); }
// THE G-LANE (trio-div, 2026-12-08, Space Cadet's division): the loop is a lane on the floor up the left wall now, 1G 2G 3G and
// the spinner on it, to the pump-room kicker, which holds the ball and throws it over onto the gallery (the loop's checks above
// still hold: the ride is LOOP). (Nulled in trio-div's tools/hall-null.js: NULL=glhold, the kicker holds nothing; glroll, no
// rollovers; glwalls, the lane's walls taken away; warnface, the warning lights turned to face the wall)
if (S.HP.glane) {
  const r = S.LOOP, shoot = (v, seed) => at(r.X[0] - r.t0[0] * 30, r.Y[0] - r.t0[1] * 30, r.t0[0] * v, r.t0[1] * v, seed);
  { const w = shoot(1100); let inCup = 0, z = 0, order = [], kicked = false;
    run(w, 5, (q) => { if (q.rail === r.id && q.rs_ < r.kickS - 1) z = Math.max(z, Math.abs(q.z)); if (q.rail === r.id && q.feedHold >= 0) inCup += 1 / HZ; if (q.rail === r.id && q.rs_ > r.kickS + 40) kicked = true;
      q.g.glT.forEach((t, k) => { if (t > 0 && order.indexOf(k) < 0) order.push(k); }); return q.stats.loops > 0 && q.rail < 0; });
    ok(w.stats.loops === 1 && w.fl === (S.GLF ? 0 : 1) && order.join('') === '012' && z < 0.5 && kicked && inCup >= 0.3 && Math.abs(inCup - K.KICK_HOLD) < 2.5 / HZ, 'the G-lane: a shot of 1,100 rolls up it on the floor (' + z.toFixed(2) + ' off it), over 1G, 2G, 3G in turn (' + order.join(',') + '), into the pump-room kicker\'s cup, held ' + inCup.toFixed(3) + ' s (K.KICK_HOLD ' + K.KICK_HOLD + '; a visible pause, 0.3 s or more), then thrown over onto the gallery'); }
  { // nothing gets into the lane but by its mouth: balls thrown about on the floor beside it (seeded), none ever inside its walls
    let seed = 11, n = 0, inside = 0; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const near = (x, y) => { let b = 1e9; for (let i = 0; i < r.n; i++) { if (r.S[i] < 80 || r.S[i] > r.kickS) continue; b = Math.min(b, Math.hypot(r.X[i] - x, r.Y[i] - y)); } return b; };
    for (let k = 0; k < 600 && n < 80; k++) { const sv = 80 + rnd() * (r.kickS - 80), p = S.railPos(r, sv), q = S.railPos(r, sv + 1), dx = q[0] - p[0], dy = q[1] - p[1], dl = Math.hypot(dx, dy) || 1, side = rnd() < 0.5 ? 1 : -1, off = 44 + rnd() * 40;
      const x = p[0] + dy / dl * off * side, y = p[1] - dx / dl * off * side; if (x < 60 || x > 545 || S.CIRC.some((c) => Math.hypot(x - c[0], y - c[1]) < c[2] + 18) || !S.SEG.every((g) => { if (g[7] === 1) return true; const ex = g[2] - g[0], ey = g[3] - g[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * ex + (y - g[1]) * ey) / l2)); return Math.hypot(x - g[0] - t * ex, y - g[1] - t * ey) > K.R + (g[6] || 3) + 2; })) continue;
      n++; const w = at(x, y, (rnd() - 0.5) * 1200, (rnd() - 0.5) * 1200, 3 + k); run(w, 3, (q) => { if (q.rail < 0 && q.hold < 0 && q.fl === 0 && q.room === 2 && near(q.x, q.y) < 12) { inside++; return true; } return false; }); }
    ok(n === 80 && inside === 0, 'the G-lane: ' + n + ' balls thrown about on the floor beside it, none ever inside its walls but by its mouth (' + inside + ')'); }
  // (the hall's rebuild, 2026-12-09) THE FOOT: the slot between the flare's outer wall and the cabinet wall was not dead, as its
  // drawing believed: shots up the left wall went up it and wedged where it narrows, at (50, 563), and stayed until nudged (a
  // ball from (64, 700) at 1,000 up, before the foot: there for good). Its face shuts it: such shots glance off back into play
  if (S.HP.glane.foot) { let n = 0, stuck = 0, above = 0, worst = 0;
    for (let x = 50; x <= 80; x += 6) for (const vy of [-700, -1000, -1300, -1600]) for (const vx of [-200, -80, 0, 80]) {
      n++; const w = at(x, 700, vx, vy); let up = 0, minY = 1e9; run(w, 4, (q) => { if (q.rail < 0 && q.room === 2 && q.x < 92 && q.y < 664) { up += 1 / HZ; minY = Math.min(minY, q.y); } return false; });
      worst = Math.max(worst, up); if (minY < 600) above++; if (w.phase === 'play' && w.stats.nudges > 0) stuck++; }
    ok(above === 0 && stuck === 0 && worst < 0.3, 'the G-lane\'s foot: ' + n + ' shots up the left wall from its outlane\'s top glance off its face, none up into the slot behind it (' + above + '), none at rest (' + stuck + '), the longest beside the face ' + worst.toFixed(2) + ' s'); }
}
// THE WARNING LIGHTS (trio-div): three drop targets on the pump room's lower face, turned toward the right flipper; each goes down
// to a ball from out in the hall, and the three cleared raise the points multiplier
if (S.BANKS.some((b) => b.key === 'warn')) {
  const B = S.BANKS.find((b) => b.key === 'warn'); let down = 0;
  // (each ball rolls at its target along the line from the hall's right flipper, not along the target's own normal: a check that
  // took its approach from the part could not see the part turned the wrong way, and its null passed)
  const RF = S.FL.find((f) => f.room === 2 && f.side === 'R');
  for (const id of B.ids) { const T = S.DROPS[id], dx = RF.px - T[0], dy = RF.py - T[1], dl = Math.hypot(dx, dy), ux = dx / dl, uy = dy / dl, w = at(T[0] + ux * 60, T[1] + uy * 60, -ux * 600, -uy * 600); run(w, 0.4, (q) => !q.drops[id]); if (!w.drops[id]) down++; }
  const w = at(300, 500); w.g.hkick = [0, 0]; B.ids.forEach((id) => R.hitDrop(w, id));
  ok(down === 3 && w.g.hkick[0] === 1 && w.g.hkick[1] === 1 && w.g.M[2].pick === 2, 'the warning buttons: each goes down to a ball from out in the hall (' + down + ' of 3) and chooses Power failure; the three down arm both kickbacks'); }
{ // Centrifuge: three loops
  const w = startMis(at(300, 500), 2, 0); R.mis(w, 2, 'loop'); R.mis(w, 2, 'loop'); const two = w.g.M[2].passed[0]; R.mis(w, 2, 'loop');
  ok(two < 0 && w.g.M[2].passed[0] >= 0, 'Centrifuge: the third loop passes it'); }
{ // Docking: S I M, then the beacons three times within the clock
  const w = startMis(at(300, 500), 2, 1); for (const i of [0, 1, 2]) R.hitBumper(w, S.BEACONS[i]); const early = w.g.M[2].step;
  w.g.lanesH = [1, 1, 0]; R.passLane(w, 2, 2); for (const i of [0, 0, 1]) R.hitBumper(w, S.BEACONS[i]);
  // (hall-plinth, 2026-12-11: its second step is the drogue; the beacons are Re-entry's parachutes alone)
  const mid = w.g.M[2].passed[1]; if (S.DRG) R.mis(w, 2, 'drogue');
  ok(early === 0 && (S.DRG ? mid < 0 : true) && w.g.M[2].passed[1] >= 0, S.DRG ? 'Docking: beacons first count nothing; S I M lit, the beacons still do not pass it, docking in the drogue does' : 'Docking: beacons first count nothing; S I M lit, then three beacon hits pass it'); }
{ // Power failure: the red screen only, then the spinner, then the flags
  const w = startMis(at(300, 500), 2, 2); const red = w.g.M[2].red; R.hitStand(w, 2 + ((red + 1) % 4)); const wrong = w.g.M[2].step; R.hitStand(w, 2 + red);
  R.spin(w, 5 * K.SPIN_PER); const five = w.g.M[2].step; R.spin(w, 5 * K.SPIN_PER); R.hitDrop(w, 10);
  for (let i = 0; i < 9; i++) R.hitBumper(w, S.BEACONS[i % 3]); const nine = w.g.M[2].passed[2] < 0 && w.g.M[2].step === 3; R.hitBumper(w, S.BEACONS[0]);
  ok(wrong === 0 && five === 1 && nine && w.g.M[2].passed[2] >= 0, 'Power failure: another screen counts nothing; the red one, ten spinner turns, a flag, then ten beacon hits pass it (nine do not)'); }
{ // Re-entry: the last part opens the gate at once; the centrifuge taking the ball passes it
  const w = startMis(at(300, 500), 2, 3); R.mis(w, 2, 'loop'); R.spin(w, 10 * K.SPIN_PER); for (const i of [0, 1, 2]) R.hitBumper(w, S.BEACONS[i]);
  const open = S.hallOpen(w) || w.g.gateHAt === w.t;
  // (junction-organic, 2026-12-11: the way up is the G-lane, so its last part is passed by a ball up the launch channel; it was
  // the centrifuge taking the ball)
  if (S.GUP) { w.x = 120; w.y = 600; R.enterRail(w, S.LOOP, 900); for (let i = 0; i < HZ * 5 && w.phase === 'play'; i++) S.stepOnce(w); } else { w.cfA = S.CF.loadAng; R.catchBall(w); }
  ok(open && w.g.M[2].passed[3] >= 0, 'Re-entry: the loop, the spinner, three beacons open the gate at once; ' + (S.GUP ? 'a ball up the G-lane and the launch channel' : 'the centrifuge taking the ball') + ' passes it'); }
{ // (VP28) all four passed open the hall's gate, three do not; the story line
  const w = at(300, 500); const a = S.beatText(w); for (const k of [0, 1, 2]) passMis(w, 2, k); const rest = () => { for (let i = 0; i < HZ * (K.DRILL_TRAVEL + K.GATE_DROP + 0.05); i++) { S.stepOnce(w); w.x = 300; w.y = 500; w.vx = w.vy = 0; } };
  rest(); const three = S.hallOpen(w), ex = S.examReady(w.g.M[2]); passMis(w, 2, 3); rest();
  ok(a === 'Choose: G-lane, screen or red button' && !three && ex && S.hallOpen(w) && S.beatText(w) === 'Up the G-lane', 'the hall: "' + a + '"; three missions unlock the exam and leave the gate shut, the exam opens it: "' + S.beatText(w) + '"'); }
{ // (VP28) the beacons save a second each for Re-entry, SAVE_MAX at most, and its clock has them
  const w = at(300, 500); for (let i = 0; i < 30; i++) R.hitBumper(w, S.BEACONS[i % 3]); const s = w.g.M[2].saved; startMis(w, 2, 3); const c = S.misClock(w.g.M[2], S.MISSIONS[2][3]);
  ok(s === K.SAVE_MAX && c === S.MISSIONS[2][3].clock + K.SAVE_MAX && w.g.M[2].saved === 0, 'thirty beacon hits save ' + s + ' s, and Re-entry starts with ' + c + ' s'); }

console.log('balls');
{ const w = S.create({ seed: 5 }); ok(w.g.balls === 3 && K.BALLS === 3, 'a game starts with ' + w.g.balls + ' balls'); }

console.log('the rocket');
// a ball held still where it is, for the flight's clocks
const hold = (w, sec) => { const x = w.x, y = w.y; for (let i = 0; i < HZ * sec; i++) { S.stepOnce(w); w.x = x; w.y = y; w.vx = w.vy = 0; } };
const rocketAt = (room, x, ly, vx, vy) => { const w = S.create({ seed: 4, stage: 1 }); S.skipTo(w, room); w.phase = 'play'; w.g.inPlay = true; w.rail = -1; w.hold = -1; const y = S.ROOMS[room].y0 + ly;
  w.x = w.px = w.ax = x; w.y = w.py = w.ay = y; w.vx = vx || 0; w.vy = vy || 0; w.room = room; return w; };
{ const w = S.create({ seed: 4, stage: 1 });
  ok(w.g.stage === 1 && w.phase === 'held' && w.room === 3 && w.g.balls === K.BALLS && Math.abs(S.heightM(w.g.minY) - 30) < 0.01, 'a game begun at the rocket: its ball waits on the pad\'s left flipper, ' + w.g.balls + ' balls, 30 m climbed');
  // (engines build, 2026-12-07: 866.3, the cradle in the pad's flipper house (engines-1); 864.9 before it)
  const o = w.g.o2; S.steps(w, HZ * 5); ok(w.phase === 'held' && w.g.o2 === o && Math.abs(w.y - (S.ROOMS[3].y0 + 866.3)) < 0.5, 'held, nothing moves and its tank stays full');
  S.setKeys(w, true, false); S.steps(w, HZ); ok(w.phase === 'play' && w.g.inPlay && Math.abs(w.y - (S.ROOMS[3].y0 + 866.3)) < 3, 'the first flip starts it: the left one keeps it cradled'); }
// (engines build, 2026-12-07: the pad's way up is its missions' (choice 3): two passed, or the Countdown alone; one is not enough)
const startMis3 = (w, k, parts) => { startMis(w, 3, k); for (const [f, a] of parts) R[f](w, ...a); return w; };
const UMBS = () => [['hitDrop', [S.BANKS.find((b) => b.key === 'umbL').ids[0]]], ['hitDrop', [S.BANKS.find((b) => b.key === 'umbR').ids[0]]]];
const GAUS = () => S.STANDS.map((t, i) => (t[7] === 'gauge' ? i : -1)).filter((i) => i >= 0).map((id) => ['hitStand', [id]]).concat(Array.from({ length: 8 }, () => ['hitBumper', [S.VALVES[0]]]));
{ const w = rocketAt(3, 300, 500); w.g.igniteAt = w.g.liftAt = w.g.gateRAt[0] = -1; w.g.igniteNoted = w.g.liftNoted = false;
  startMis3(w, 0, GAUS()); const one = w.g.M[3].passed[0] >= 0 && w.g.igniteAt < 0;
  hold(w, K.DRILL_TRAVEL + K.IGNITE_T + 0.1); const still = !S.rocketOpen(w, 0) && w.g.igniteAt < 0;
  startMis3(w, 1, UMBS()); w.g.M[3].passed[3] = w.t; hold(w, K.DRILL_TRAVEL + K.IGNITE_T + 0.1); const three = !S.rocketOpen(w, 0) && w.g.igniteAt < 0; passMis(w, 3, 2);
  ok(one && still && three && S.misPassed(w.g.M[3]) === 4 && !S.rocketOpen(w, 0) && S.weight(w) === 1, 'one pad mission passed, or three, leaves the way up shut; all four passed: ignition is on its way, still 1 g');
  hold(w, K.DRILL_TRAVEL + 0.05); ok(w.notes.some((n) => n.text === 'Ignition') && !S.rocketOpen(w, 0) && S.beatText(w) === 'Ignition', 'ignition ' + K.DRILL_TRAVEL + ' s later (its light arrived), the gate still shut');
  hold(w, K.IGNITE_T); ok(S.rocketOpen(w, 0) && w.notes.some((n) => n.text === 'Liftoff') && S.beatText(w) === 'The LOX line: up to the tanks', 'liftoff ' + K.IGNITE_T + ' s after ignition: the gate open');
  hold(w, K.LIFT_RAMP + 0.05); ok(Math.abs(S.weight(w) - 1.3) < 1e-6 && K.G_BURN === 1.3, 'in flight the ball weighs ' + S.weight(w).toFixed(2) + ' g while the first stage burns'); }
{ const r = S.RAMP_E, w = rocketAt(3, r.X[0] - r.t0[0] * 50, r.Y[0] - S.ROOMS[3].y0 - r.t0[1] * 50, r.t0[0] * 900, r.t0[1] * 900); w.g.drillR[0] = [-1, -1, -1]; w.g.gateRAt[0] = -1; w.g.liftAt = -1;
  // (pad-div, 2026-12-08: the line lands the ball at the column's foot, it rolls up into the dome hatch, and the hatch, the way up
  // not open, kicks it out onto the skirt. Before, the line's fork turned it down onto the skirt)
  let caught = false; run(w, 4, (q) => { if (q.hold === S.HATCH_E) caught = true; return caught && q.hold < 0; }); run(w, 0.2);
  ok(caught && w.fl === 1 && w.room === 3 && w.stats.rocketHits === 0 && w.stats.necksR[0] === 0, 'before liftoff the LOX line takes the ball all the same (no gate): it lands it at the column\'s foot, the ball rolls up into the dome hatch, and the hatch kicks it out onto the skirt'); }
{ // (engines build, 2026-12-07: the LOX line's mouth takes every ball that crosses its line, at any angle: the flare's walls stand
  // clear of it. Its first flare began 17 along the climbing path, 14.1 in plan past the line, and turned away balls at the
  // mouth's edges coming in at an angle: of 1,002 flips from the cradles 142 rode, against 204 with no flare. 23:15: and at speed,
  // a ball crossing at the mouth's end could meet a wall's end in the very step it crossed (VMAX / HZ is 6.25): so three speeds,
  // the fastest near VMAX; the mouth judges the step by the ball before its collisions, preGate. A ball counts when it crosses
  // the mouth by the game's own rule, crossed(): the step that crosses the line ENDS within the mouth's span. Two of the 225 cross
  // the line inside the span and end the step 0.3 past its end, heading out at 40 degrees: the mouth without a flare passes them
  // by too (the port, 174aad4: 223 of 225, the same two))
  const r = S.RAMP_E, y0 = S.ROOMS[3].y0, [g0, g1] = r.gate, gl = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]), nx = (g1[0] - g0[0]) / gl, ny = (g1[1] - g0[1]) / gl;
  let n = 0, rode = 0, all = 0; const missed = [];
  const side = (x, y) => (g1[0] - g0[0]) * (y - g0[1]) - (g1[1] - g0[1]) * (x - g0[0]), span = (x, y) => ((x - g0[0]) * (g1[0] - g0[0]) + (y - g0[1]) * (g1[1] - g0[1])) / (gl * gl);
  for (const sp of [700, 1800, 2900]) for (let u = -(r.mouth - 2); u <= r.mouth - 2 + 1e-6; u += 4) for (const deg of [-40, -20, 0, 20, 40]) {
    const a = deg * Math.PI / 180, dx = r.t0[0] * Math.cos(a) - r.t0[1] * Math.sin(a), dy = r.t0[0] * Math.sin(a) + r.t0[1] * Math.cos(a);
    const px = r.X[0] + nx * u, py = r.Y[0] + ny * u, w = rocketAt(3, px - dx * 30, py - y0 - dy * 30, dx * sp, dy * sp); let got = false, inSpan = null; all++;
    run(w, 0.4, (q) => { if (q.rail === r.id) got = true;
      else if (inSpan == null && q.qx != null && (side(q.px, q.py) > 0) !== (side(q.qx, q.qy) > 0)) { const t = span(q.qx, q.qy); inSpan = t >= 0 && t <= 1; }
      return got || q.phase !== 'play'; });
    if (got || inSpan) n++;
    if (got) rode++; else if (inSpan) missed.push(u.toFixed(0) + ' at ' + deg + ' deg, ' + sp); }
  ok(rode === n && n >= all - 2, 'the LOX line\'s mouth takes every ball that crosses it, across its width, at up to 40 degrees off straight and at 700, 1,800 and 2,900 a second: ' + rode + ' of ' + n + ' ride (of ' + all + ' rolled, ' + (all - n) + ' end their crossing step past the mouth\'s end)' + (missed.length ? ' (turned away: ' + missed.slice(0, 12).join('; ') + (missed.length > 12 ? '...' : '') + ')' : '') + '; its flare\'s walls begin ' + r.flareS + ' up the path'); }
{ // (pad-div) the dome hatch fires the ball up only if the way up opened FORK_T before it caught it (the hatch is opening till
  // then): the same shot, liftoff timed either side of that. Before, the LOX line's fork decided it, at the fork
  const r = S.RAMP_E, shotAt = (lift) => { const w = rocketAt(3, r.X[0] - r.t0[0] * 50, r.Y[0] - S.ROOMS[3].y0 - r.t0[1] * 50, r.t0[0] * 900, r.t0[1] * 900);
    const t0 = w.t; w.g.drillR[0] = [0, 0, 0]; w.g.igniteAt = 0; w.g.gateRAt[0] = w.g.liftAt = w.t + lift; let catchT = -1;
    run(w, 6, (q) => { if (catchT < 0 && q.hold === S.HATCH_E) catchT = q.t - t0; return catchT >= 0 && q.hold < 0 && q.rail < 0; }); return { w, catchT }; };
  const c = shotAt(100), a = shotAt(c.catchT - K.FORK_T / 2), b = shotAt(c.catchT - 1.5 * K.FORK_T);
  ok(c.catchT > 0 && a.w.room === 3 && a.w.fl === 1 && a.w.stats.necksR[0] === 0 && b.w.room === 4 && b.w.stats.necksR[0] === 1,
    'the dome hatch fires the ball up only ' + K.FORK_T + ' s after liftoff: the LOX shot reaches it ' + c.catchT.toFixed(2) + ' s in; liftoff ' + (K.FORK_T / 2).toFixed(2) + ' s before that, kicked out onto the skirt; ' + (1.5 * K.FORK_T).toFixed(2) + ' s before, up into the fuel tanks'); }
{ const r = S.RAMP_E, w = rocketAt(4, 300, 300); S.skipTo(w, 4); const w2 = rocketAt(3, r.X[0] - r.t0[0] * 50, r.Y[0] - S.ROOMS[3].y0 - r.t0[1] * 50, r.t0[0] * 900, r.t0[1] * 900); S.skipTo(w2, 4);
  run(w2, 6, (q) => q.room === 4 && q.rail < 0); ok(w2.room === 4 && w2.stats.necksR[0] === 1 && Math.abs(S.weight(w2) - K.G_BURN) < 1e-6, 'after liftoff the same shot rides up into the fuel tanks, ' + S.weight(w2).toFixed(2) + ' g'); void w; }
{ const w = rocketAt(4, 300, 940, 0, 300); run(w, 1, (q) => q.phase !== 'play');
  ok(w.phase === 'drain' && w.g.balls === K.BALLS - 1 && w.stats.drainsR[1] === 1 && w.room === 4, 'in flight a ball past the flippers is lost (nothing falls to the room below)');
  S.steps(w, HZ * (K.DRAIN_WAIT + 0.05)); ok(w.phase === 'held' && w.room === 4 && w.g.o2 === K.O2_MAX, 'the next waits on that room\'s left flipper, a full tank'); }
{ // (VP28) the fuel tanks: L O X lit, then six bottles, the gauges and the vent; all four missions arm the separation
  const w = rocketAt(4, 300, 500), a = S.beatText(w); startMis(w, 4, 0); w.g.F.lanes = [1, 1, 0]; R.passLane(w, 2, 4); startMis(w, 4, 1);
  for (let i = 0; i < 6; i++) R.bottleHit(w); for (const k of [0, 1, 2]) for (let i = 0; i < K.GAUGE_N; i++) R.hitBumper(w, S.TGAUGES[k]); R.mis(w, 4, 'vent');
  ok(a === 'Choose: bolt, gauge or leak' && w.g.M[4].passed[0] >= 0 && w.g.M[4].passed[1] >= 0 && !S.rocketOpen(w, 1), 'the fuel tanks: "' + a + '"; Chill-down (L, O and X) and Pressurise (six bottles, three gauges into the red, the vent) passed');
  passMis(w, 4, 2); hold(w, K.DRILL_TRAVEL + K.GATE_DROP + 0.05); const three = S.rocketOpen(w, 1); passMis(w, 4, 3); hold(w, K.DRILL_TRAVEL + K.GATE_DROP + 0.05);
  ok(!three && S.rocketOpen(w, 1) && w.notes.some((n) => n.text === 'Separation armed') && S.beatText(w) === 'The feed chute: up to the capsule', 'three passed leave it unarmed, all four arm it: ' + S.beatText(w)); }
{ // (VP28) a ring frame knocked down saves FRAME_SAVE s for Staging
  const w = rocketAt(4, 300, 500), B = S.BANKS.find((b) => b.key === 'frames'); R.hitDrop(w, B.ids[0]); const one = w.g.M[4].saved; R.hitDrop(w, B.ids[1]); R.hitDrop(w, B.ids[2]);
  ok(one === K.FRAME_SAVE && w.g.M[4].saved === K.SAVE_MAX, 'a ring frame down saves ' + one + ' s for Staging, three ' + w.g.M[4].saved); }
{ const w = rocketAt(4, 300, 500); startMis(w, 4, 2); R.mis(w, 4, 'vent'); const early = w.g.M[4].step; R.mis(w, 4, 'leak'); R.mis(w, 4, 'vent'); R.mis(w, 4, 'pump');
  ok(early === 0 && w.g.M[4].passed[2] >= 0, 'Leak hunt: in order only (the vent first counts nothing); the lit leak, the vent, the pump pass it'); }
{ const w = rocketAt(4, 300, 500); startMis(w, 4, 3); for (const p of ['bolt', 'pump', 'vent']) R.mis(w, 4, p); const open = S.rocketOpen(w, 1) || w.g.gateRAt[1] === w.t;
  R.enterRail(w, S.RAMP_T, 700); run(w, 8, (q) => q.room === 5 && q.rail < 0);
  ok(open && w.room === 5 && w.g.M[4].passed[3] >= 0, 'Staging, the exam: the lit bolt, the pump, the vent open the way at once; up the feed line through the ring passes it'); }
{ const r = S.RAMP_T, w = rocketAt(4, 300, 500); w.g.drillR[1] = [0, 0, 0]; w.g.gateRAt[1] = 0; R.enterRail(w, r, 600);
  // (trio-div, 2026-12-08: the feed line's foot is a floor chute now, ridden on the ball's own speed; this check is about
  // staging, so the ride starts out of the riser kicker, past the chute)
  if (r.kickS != null) { w.rs_ = r.kickS + 1; w.feedDone = true; }
  let wAt = -1; run(w, 8, (q) => { if (q.room === 5 && wAt < 0) wAt = q.t; return q.rail < 0; });
  ok(w.g.staged && w.room === 5 && Math.abs(w.g.stageAt - wAt) < 0.01 && w.notes.some((n) => n.text === 'Staging'), 'riding up into the capsule is staging (the first stage falls away)');
  const f0 = S.weight(w); hold(w, K.FLOAT_T - (w.t - w.g.stageAt) - 0.1); const f1 = S.weight(w); hold(w, 0.2 + K.UPPER_RAMP);
  ok(f0 === K.G_FLOAT && f1 === K.G_FLOAT && Math.abs(S.weight(w) - K.G_UPPER) < 1e-6 && K.G_UPPER === 0.6, 'a float (' + f1 + ' g) for ' + K.FLOAT_T + ' s, then the upper stage: ' + S.weight(w) + ' g'); }
console.log('the capsule: a building of two floors');
// (2026-12-02, the owner's plan: the cabin floor with the upper flipper, the stars and the canister; the life support bay
// raised on the right wall; the orbit round the window)
const capAt = (x, ly, vx, vy, fl) => { const w = rocketAt(5, x, ly, vx, vy); w.g.saveUntil = -1; w.g.staged = true; w.g.stageAt = -99; w.fl = fl || 0; return w; };
{ // the life support ramp: up onto the bay's deck to the checklist, which holds the ball with the menu open; then up into the
  // scrubbers, down to the vent, and its wire to the right inlane
  const r = S.LIFE, w = capAt(r.X[0] - r.t0[0] * 40, r.Y[0] - S.ROOMS[5].y0 - r.t0[1] * 40, r.t0[0] * 700, r.t0[1] * 700);
  let menu = false, deck = false, vent = false; R.pickMis(w, 5, 'star'); run(w, 12, (q) => { if (q.g.M[5].run === 2 && q.hold === S.CLIP) menu = true; if (q.fl === 1 && q.hold < 0 && q.rail < 0) deck = true; if (q.hold === S.VENT5) vent = true; return vent && q.rail < 0 && q.hold < 0 && q.fl === 0; });
  ok(menu && deck && vent && w.fl === 0 && w.x > 440 && w.y - S.ROOMS[5].y0 > 740 && w.stats.lifes === 1, 'the life support ramp: the checklist holds the ball with the menu open, lets it up into the bay; the vent\'s wire sets it down in the right inlane (' + w.x.toFixed(0) + ')'); }
{ // THE CREW COUCH (2026-12-05): its mouth as wide as it is drawn. A ball crossing it anywhere between the noses rides it to the
  // checklist, carried in along its own line (no jump at the mouth), held inside the inner faces with the faces' slope counted
  const r = S.LIFE, t = r.t0, n = [t[1], -t[0]], y5 = S.ROOMS[5].y0, res = [];
  // (the capsule rebuild, 2026-12-09: the drawn mouth is 60 between its walls, the model's 76 could not pass the smoothness check; a
  // ball crosses it clean 15 either side of its middle: 0, 6 and 12 off it, and the room at the mouth over 14)
  const OFFS = S.CP.rb ? [-12, -6, 0, 6, 12] : [-22, -12, 0, 12, 22];
  for (const off of OFFS) { const w = capAt(r.X[0] + n[0] * off - t[0] * 40, r.Y[0] - y5 + n[1] * off - t[1] * 40, t[0] * 700, t[1] * 700);
    let jump = 0, inside = 0, lastFree = null, rode = false;
    run(w, 6, (q) => { if (q.rail === r.id) { if (!rode && lastFree) jump = Math.hypot(q.x - lastFree[0], q.y - lastFree[1]); rode = true;
        const dx = q.x - r.X[0], dy = q.y - r.Y[0], lat = Math.abs(dx * n[0] + dy * n[1]); if (lat > r.room(q.rs_) + 0.01) inside++; }
      else lastFree = [q.x, q.y]; return q.hold === S.CLIP; });
    res.push([off, rode, w.hold === S.CLIP, +jump.toFixed(2), inside]); }
  ok(res.every(([, rode, clip, jump, inside]) => rode && clip && jump < 6 && inside === 0) && r.room(0) > (S.CP.rb ? 14 : 22.5), 'the crew couch: a ball crossing its mouth ' + (S.CP.rb ? '0, 6 or 12' : '0, 12 or 22') + ' off its middle rides to the checklist, carried in along its line, inside the inner faces (' + JSON.stringify(res) + ')'); }
{ // (and rolled back, it comes out of the mouth where it went in, clear of the noses)
  // (the capsule rebuild: 12 off its middle in its 60 mouth, its noses CP.rb.couch.at up the path)
  const RC = S.CP.rb ? S.CP.rb.couch : null, OFF = RC ? 12 : 20;
  const r = S.LIFE, t = r.t0, n = [t[1], -t[0]], y5 = S.ROOMS[5].y0, w = capAt(r.X[0] + n[0] * OFF - t[0] * 30, r.Y[0] - y5 + n[1] * OFF - t[1] * 30, t[0] * 380, t[1] * 380);
  let out = null; run(w, 4, (q) => { if (q.fromRail === r.id && q.rail < 0 && !out) out = [q.x, q.y]; return !!out; });
  const lat = out ? (out[0] - r.X[0]) * n[0] + (out[1] - r.Y[0]) * n[1] : null;
  const noses = RC ? [1, -1].map((sd) => [r.X[0] + t[0] * RC.at + n[0] * sd * RC.half, r.Y[0] + t[1] * RC.at + n[1] * sd * RC.half]) : r.gate;
  ok(out && Math.abs(lat - OFF) < 1.5 && noses.every((g) => Math.hypot(out[0] - g[0], out[1] - g[1]) > K.R + (RC ? RC.nose : S.CP.life.nose) - 0.01), 'the crew couch: a ball too slow for it rolls back out of its mouth where it went in (' + (lat == null ? 'never' : lat.toFixed(1)) + ' off its middle), clear of the noses'); }
{ // (its shell stands on the floor from nose to bay: balls thrown at its sides and its noses from the floor never get inside its
  // outer faces, nor under it)
  const r = S.LIFE, t = r.t0, n = [t[1], -t[0]], y5 = S.ROOMS[5].y0; let worst = 1e9, k = 0;
  // (its faces go by path length, which runs on up the slope: the path length where the plan's distance from the mouth is a)
  const sOf = (a) => { let lo = 0, hi = r.L; for (let j = 0; j < 40; j++) { const m = (lo + hi) / 2, p = S.railPos(r, m); if (Math.hypot(p[0] - r.X[0], p[1] - r.Y[0]) < a) lo = m; else hi = m; } return lo; };
  for (const sv of [-6, 10, 30, 50, 70, 90]) for (const sd of [1, -1]) for (const ang of [-0.6, 0, 0.6]) { const sx = Math.max(0, sv), o = sd * (r.outW(sx) + 40), dir = [-n[0] * sd * Math.cos(ang) + t[0] * Math.sin(ang), -n[1] * sd * Math.cos(ang) + t[1] * Math.sin(ang)];
    const w = capAt(r.X[0] + t[0] * sv + n[0] * o, r.Y[0] - y5 + t[1] * sv + n[1] * o, dir[0] * 600, dir[1] * 600); k++;
    run(w, 1.2, (q) => { if (q.rail >= 0 || q.fl !== 0 || q.room !== 5) return true; const dx = q.x - r.X[0], dy = q.y - r.Y[0], a = dx * t[0] + dy * t[1], b = Math.abs(dx * n[0] + dy * n[1]);
      if (a > 2 && sOf(a) < r.faceS) worst = Math.min(worst, b - (r.outW(sOf(a)) + K.R)); return false; }); }
  ok(worst > -0.1, 'the crew couch: ' + k + ' balls thrown at its sides from the floor stay outside its shell (nearest ' + worst.toFixed(2) + ' from it)'); }
{ // the bay's one way down is the vent: balls dropped all over its deck (seeded)
  const B = S.CP.bay, inP = (x, y) => { let c = false; for (let i = 0, j = B.length - 1; i < B.length; j = i++) { const a = B[i], b = B[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const clear = (x, y) => S.SEG.every((g) => { if (g[7] === 0) return true; const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2)); return Math.hypot(x - g[0] - t * dx, y - g[1] - t * dy) > K.R + g[6] + 1; }) && S.CIRC.every((c) => c[5] === 0 || Math.hypot(x - c[0], y - c[1]) > K.R + c[2] + 1);
  let seed = 7, n = 0, out = 0; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let k = 0; k < 600 && n < 40; k++) { const x = 418 + rnd() * 142, ly = 296 + rnd() * 256; if (!inP(x, ly) || !clear(x, S.ROOMS[5].y0 + ly)) continue; n++;
    const w = capAt(x, ly, (rnd() - 0.5) * 300, (rnd() - 0.5) * 300, 1); run(w, 30, (q) => q.hold === S.VENT5 || q.fl === 0); if (q => 0, w.hold === S.VENT5) out++; }
  ok(n === 40 && out === n, 'the life support bay: 40 balls dropped all over its deck all leave by the vent (' + out + ')'); }
{ // the air grille (2026-12-05): the vent's ride, the chute's middle, stays clear of the deck it crosses and inside the right
  // wall by the chute's half width (17 clear of the ball, a 3.3 wall); held in the vent, the ball rides it and is let go in the
  // right inlane going down
  const VR = S.VENTR, B = S.CP.bay, y5 = S.ROOMS[5].y0, inP = (x, y) => { let c = false; for (let i = 0, j = B.length - 1; i < B.length; j = i++) { const a = B[i], b = B[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  let deckLow = 1e9, wallGap = 1e9; for (let s = 0; s <= VR.L; s += 0.5) { const p = S.railPos(VR, s); if (inP(p[0], p[1] - y5)) deckLow = Math.min(deckLow, p[2] - S.CP.deck); else if (p[2] > 2 * K.R) wallGap = Math.min(wallGap, S.ROOMS[5].xr - p[0]); }
  ok(deckLow >= 0.3, 'the vent: its ride over the deck stays over it (lowest ' + deckLow.toFixed(2) + ' over its top)');
  ok(wallGap >= 20.3, 'the vent: its ride stays the air grille\'s half width inside the right wall (' + wallGap.toFixed(2) + ' >= 20.3)');
  const V = S.SAUCERS[S.VENT5], w = capAt(V.x, V.y - y5, 0, 0, 1); w.hold = V.i; w.holdT = 0; w.x = V.x; w.y = V.y; w.vx = w.vy = 0;
  let rode = false; run(w, 5, (q) => { if (q.rail === VR.id) rode = true; return rode && q.rail < 0; });
  ok(rode && w.rail < 0 && w.fl === 0 && w.vy > 0 && Math.hypot(w.x - VR.X[VR.n - 1], w.y - VR.Y[VR.n - 1]) < 8, 'the vent: held in it, the ball rides the air grille and is let go at its end, going down (' + w.x.toFixed(0) + ', ' + (w.y - y5).toFixed(0) + ')'); }
{ // the capsule's flipper house (2026-12-05): its inlane face is padded, so a flipper held up catches a ball falling down the
  // inlane (it rests in the cradle); a flipper at rest still has it roll on down; the fuel tanks' bare face does not
  const y5 = S.ROOMS[5].y0, catchIn = (room, held) => { const y0 = S.ROOMS[room].y0, w = room === 5 ? capAt(108, 730, 0, 150) : rocketAt(room, 108, 730, 0, 150); w.g.saveUntil = -1;
    S.setKeys(w, held, false); let still = 0, caught = false; run(w, 4, (q) => { still = Math.hypot(q.vx, q.vy) < 4 ? still + 1 / HZ : 0; if (still > 1 && Math.hypot(q.x - 199.9, q.y - y0 - 866.3) < 6) { caught = true; return true; } return false; }); S.setKeys(w, false, false); return caught; };
  ok(S.HOUSE.filter((H) => H.room === 5).length === 2 && S.HOUSE_PAD.includes(5), 'the capsule has the flipper house, its inlane faces padded');
  ok(catchIn(5, true) && !catchIn(5, false) && !catchIn(4, true), 'the capsule\'s padded inlane: a held flipper catches the ball in its cradle; at rest it rolls on; the fuel tanks\' bare face lets it over'); }
{ // staging: the feed line comes up under the capsule's floor and out of the hatch in the middle of the cabin, going up
  const w = rocketAt(4, 300, 500); w.g.gateRAt[1] = 0; R.enterRail(w, S.RAMP_T, 600); w.rs_ = S.RAMP_T.forkS + 5;
  run(w, 8, (q) => q.room === 5 && q.rail < 0);
  ok(w.room === 5 && w.fl === 0 && Math.hypot(w.x - S.CP.hatch[0], w.y - S.ROOMS[5].y0 - S.CP.hatch[1]) < 6 && w.vy < -150 && w.g.staged, 'staging: up out of the hatch in the middle of the cabin, toward the window'); }
{ // the upper flipper: on the left wall, on the left button (a ball resting on it, flipped, goes up the room)
  // (the capsule rebuild: its swing the most it turned while pressed: the drawn floor lane takes the flipped ball up the room
  // fast, out of the flipper's reach, and the flipper falls back before the quarter second is out)
  const i = S.FL.findIndex((f) => f.room === 5 && f.fl === 0 && f.px < 100), w = capAt(92, 506, 0, 0); run(w, 0.25); const a0 = w.fa[i]; S.setKeys(w, true, false); let vy = 0, sw = 0; run(w, 0.25, (q) => { vy = Math.min(vy, q.vy); sw = Math.max(sw, Math.abs(q.fa[i] - a0)); return false; });
  ok(S.FL[i].room === 5 && S.FL[i].side === 'L' && sw > 0.3 && vy < -400, 'the upper flipper: on the left wall, on the left button; a ball on it flipped goes up the room (' + vy.toFixed(0) + ')'); }
{ // the guidance stars: struck from any side
  if (S.CAPB && S.CPB.lanes) {      // (r5: the stars stand on the window's top rim under the deck's edge: struck from below and both lower diagonals)
    let k = 0, n = 0; for (const id of S.STARS) for (const [dx, dy] of [[0, -1], [0.7, -0.7], [-0.7, -0.7]]) { n++; const T = S.STANDS[id], w = capAt(T[0] - dx * 40, T[1] - S.ROOMS[5].y0 - dy * 40, dx * 400, dy * 400); run(w, 0.3); if (w.standT[id] > 0) k++; }
    ok(k === n, 'a guidance star counts from below and from either side below (' + k + ' of ' + n + ')'); }
  else { let k = 0; for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const id = S.STARS[1], T = S.STANDS[id], w = capAt(T[0] - dx * 40, T[1] - S.ROOMS[5].y0 - dy * 40, dx * 400, dy * 400); run(w, 0.3); if (w.standT[id] > 0) k++; }
  ok(k === 4, 'a guidance star counts from any side (' + k + ' of 4)'); } }
{ // (VP28) Comms: the radio dish three times
  const w = capAt(300, 500), id = S.STANDS.findIndex((q) => q[7] === 'dish'); startMis(w, 5, 0); let n = 0; for (; n < 3; n++) { R.hitStand(w, id); w.t += 1; }
  ok(id >= 0 && w.g.M[5].passed[0] >= 0, 'Comms: the radio dish three times passes it'); }
{ // (VP28) the docking port chooses Comms, and each docking arms a kickback, the left one first
  const w = capAt(300, 500); w.g.kick = [0, 0]; R.dockPort(w); const a = w.g.kick.join(''); R.dockPort(w);
  ok(w.g.M[5].pick === 0 && a === '10' && w.g.kick.join('') === '11', 'the docking port chooses Comms, and each docking arms a kickback (' + a + ', ' + w.g.kick.join('') + ')'); }
{ // Life support: the scrubbers five times, then the canister on a clock (too slow: back to the scrubbers)
  const w = capAt(300, 500); startMis(w, 5, 1); for (let k = 0; k < 4; k++) R.fanHit(w); const early = w.g.M[5].step; R.fanHit(w); const s1 = w.g.M[5].step;
  const v = capAt(300, 500); startMis(v, 5, 1); for (let k = 0; k < 5; k++) R.fanHit(v); for (let i = 0; i < Math.round(HZ * ((K.CAN_WAIT || 0) + K.MIS_CLOCK + 0.2)); i++) { S.stepOnce(v); v.x = 300; v.y = S.ROOMS[5].y0 + 500; v.vx = v.vy = 0; }
  R.mis(w, 5, 'can');
  ok(early === 0 && s1 === 1 && w.g.M[5].passed[1] >= 0 && v.g.M[5].step === 0, 'Life support: five scrubber hits, then the canister within ' + K.MIS_CLOCK + ' s pass it; too slow goes back'); }
{ // (2026-12-06) Life support's canister clock starts when the ball is back at the flippers, or after CAN_WAIT s at most: a ball
  // held up by the scrubbers 4.9 s, then at the flippers 9.9 s, is still in time; 0.3 s more and it is back to the scrubbers. A
  // ball that never comes down cannot stall it: CAN_WAIT and the clock later it is back too. The HUD says the clock waits.
  const y0 = S.ROOMS[5].y0, hold = (q, s, ly) => { for (let i = 0; i < Math.round(HZ * s); i++) { S.stepOnce(q); q.x = 300; q.y = y0 + ly; q.vx = q.vy = 0; } };
  const w = capAt(300, 500); startMis(w, 5, 1); for (let k = 0; k < 5; k++) R.fanHit(w);
  const waiting = !!w.g.M[5].wait; hold(w, 4.9, 500); const still = !!w.g.M[5].wait && w.g.M[5].step === 1;
  hold(w, 9.9, 860); const inTime = w.g.M[5].step === 1 && !w.g.M[5].wait; hold(w, 0.3, 860); const late = w.g.M[5].step === 0;
  const v = capAt(300, 500); startMis(v, 5, 1); for (let k = 0; k < 5; k++) R.fanHit(v); hold(v, (K.CAN_WAIT || 0) + 0.1, 500); const capped = !v.g.M[5].wait; hold(v, K.MIS_CLOCK + 0.2, 500);
  // (the other rooms' grade 2 clocks are not changed: the gym's reps still start at the plate)
  // (gym-div: the division's reps wait for the flippers too, its own check above)
  ok(waiting && still && inTime && late && capped && v.g.M[5].step === 0 , 'Life support: the canister\'s ' + K.MIS_CLOCK + ' s clock starts when the ball is back at the flippers (or after ' + K.CAN_WAIT + ' s): 4.9 s up in the bay and 9.9 s at the flippers is in time, 0.3 s more is too slow; a ball that stays up starts it at ' + K.CAN_WAIT + ' s (' + [waiting, still, inTime, late, capped, v.g.M[5].step].join(' ') + ')'); }
{ // the canister: a ball into its alcove is taken (lit or resting)
  const s0 = S.SAUCERS.find((q) => q.room === 5 && q.kind === 'can'), w = capAt(s0.x + 40, s0.y - S.ROOMS[5].y0, -500, -10); w.canT[s0.i] = w.t;
  run(w, 1, (q) => q.hold >= 0); ok(w.hold === s0.i, 'the canister takes a ball shot into its alcove, resting or lit'); }
{ // Star sight: left, centre, right, in order only
  const w = capAt(300, 500); startMis(w, 5, 2); R.starHit(w, 1); const early = w.g.M[5].step; R.starHit(w, 0); R.starHit(w, 1); R.starHit(w, 2);
  for (let i = 0; i < 7; i++) R.hitBumper(w, S.THRUSTERS[i % 4]); const seven = w.g.M[5].passed[2] < 0 && w.g.M[5].step === 3; R.hitBumper(w, S.THRUSTERS[0]);
  ok(early === 0 && seven && w.g.M[5].passed[2] >= 0, 'Star sight: in order only (the centre first counts nothing); left, centre, right, then eight jet hits pass it (seven do not)'); }
{ // Orbit, the exam: a radio switch, the lit star, the life support ramp open the GO gate at once; the orbit passes it
  const w = capAt(300, 500); startMis(w, 5, 3); R.mis(w, 5, 'radio'); w.t = S.K.STAR_T * 2 + 0.1; R.starHit(w, S.starLit(w)); R.mis(w, 5, 'life'); const open = S.rocketOpen(w, 2) || w.g.gateRAt[2] === w.t;
  R.enterRail(w, S.RAMP_O, 600); run(w, 8, (q) => q.phase !== 'play' || q.g.gate7);      // (with the HQ above, since 2026-12-22 in every game, orbit is not the end: it opens the way up)
  ok(open && (S.STATION ? w.phase === 'play' && w.g.gate7 : w.phase === 'won') && w.g.M[5].passed[3] >= 0, 'Orbit, the exam: a radio switch, the lit star, the life support ramp open the GO gate at once; the orbit passes it'); }
{ // (the exam's winning ride, 2026-12-05: it stops at the kicker, under the glass on the shelf)
  const w = capAt(300, 500); startMis(w, 5, 3); R.mis(w, 5, 'radio'); w.t = S.K.STAR_T * 2 + 0.1; R.starHit(w, S.starLit(w)); R.mis(w, 5, 'life'); const b = w.g.balls;
  R.enterRail(w, S.RAMP_O, 600); let at = null; const p0 = w.g.points; run(w, 8, (q) => { if ((q.phase === 'won' || q.g.gate7) && !at) at = [q.x, q.y, q.z]; return q.phase !== 'play' || (at && q.rail < 0); });
  const C = S.CP.window, rr = at && Math.hypot(at[0] - C[0], at[1] - S.ROOMS[5].y0 - C[1]), O = S.ORB.out;
  if (S.STATION) ok(w.phase === 'play' && w.g.gate7 && w.g.points - p0 >= 250000 && at && Math.abs(rr - S.CP.orbit.rS) < 2 && at[2] < -60 && Math.hypot(w.x - O[0], w.y - S.ROOMS[5].y0 - O[1]) < 2 && w.vy > 0,
    'the capsule\'s orbit made (the exam\'s ride): the way up to the HQ opens, 250,000; the ball stopped on the shelf under the glass, ' + (at ? 'r ' + rr.toFixed(1) + ', z ' + at[2].toFixed(1) : 'nowhere') + ', then out of the exit iris, still in play');
  else ok(w.phase === 'won' && w.stats.orbited && w.g.balls === b + K.STAGE_BALL && Math.abs(S.heightM(w.g.minY) - 60) < 0.01 && at && Math.abs(rr - S.CP.orbit.rS) < 2 && at[2] < -60,
    'the capsule\'s orbit made (the exam\'s ride): orbit, a ball more, 60 m; the ball stopped on the shelf under the glass, ' + (at ? 'r ' + rr.toFixed(1) + ', z ' + at[2].toFixed(1) : 'nowhere')); }
{ // THE WINDOW's RIDE (2026-12-05): the GO gate lit by two missions, not the exam: the kicker pops the ball out of the exit iris
  const w = capAt(300, 500); w.g.gateRAt[2] = 0; const p0 = w.g.points; R.enterRail(w, S.RAMP_O, 600); let held = 0;
  run(w, 8, (q) => { if (q.kickHold >= 0) held += 1 / HZ; return q.rail < 0; });
  const O = S.ORB.out;
  ok(w.phase === 'play' && w.rail < 0 && w.stats.orbitRides === 1 && w.g.points - p0 >= K.ORBIT_RIDE_PTS && Math.abs(held - K.KICK_HOLD) < 0.05 && Math.hypot(w.x - O[0], w.y - S.ROOMS[5].y0 - O[1]) < 1 && w.vy > 0 && w.fl === 0,
    'a ride through the window with the GO gate lit by two missions: ' + K.ORBIT_RIDE_PTS + ' points, counted, held ' + held.toFixed(2) + ' s on the kicker, then out of the exit iris heading down'); }
{ // (ORBIT_WIN 'way': any ride wins, as the ring did)
  const W0 = K.ORBIT_WIN; K.ORBIT_WIN = 'way'; const w = capAt(300, 500); w.g.gateRAt[2] = 0; const b = w.g.balls; R.enterRail(w, S.RAMP_O, 600); run(w, 8, (q) => q.phase !== 'play' || q.g.gate7); K.ORBIT_WIN = W0;
  ok(S.STATION ? w.phase === 'play' && w.g.gate7 : w.phase === 'won' && w.g.balls === b + K.STAGE_BALL, 'ORBIT_WIN way: any ride through the window wins'); }
{ // the trough's curbs: a ball rolled across the lane from either side bounces off them and never gets in
  const d = S.ORB.d, M = S.CP.orbit.mouth, mid = [M[0] + d[0] * 100, M[1] + d[1] * 100], nx = -d[1], ny = d[0]; let inside = 0, rode = 0;
  for (const sd of [1, -1]) for (const v of [200, 500, 900]) { const w = capAt(mid[0] + sd * nx * 60, mid[1] + sd * ny * 60, -sd * nx * v, -sd * ny * v);
    run(w, 1.2, (q) => { const ux = q.x - (M[0] + d[0] * 100), uy = q.y - S.ROOMS[5].y0 - (M[1] + d[1] * 100); const sl = 100 + ux * d[0] + uy * d[1]; if (Math.abs(ux * nx + uy * ny) < 18 && sl > 30 && sl < S.ORB.sI + 20 && q.rail < 0) inside++; if (q.rail === S.RAMP_O.id) rode++; return false; }); }
  ok(inside === 0 && rode === 0, 'the GO lane\'s trough: a ball rolled at it from either side, slow or fast, bounces off its curbs (' + inside + ' steps inside)'); }
{ const w = at(255, 640); w.cfA = S.CF.loadAng; R.catchBall(w); for (let i = 0; i < HZ * 8 && w.phase !== 'won'; i++) S.stepOnce(w); const b = w.g.balls;
  const went = S.nextStage(w); ok(went && w.g.stage === 1 && w.phase === 'held' && w.room === 3 && w.g.balls === b && w.g.o2 === K.O2_MAX, 'training complete, on into the rocket: the same game, its ball held on the pad');
  ok(!S.nextStage(Object.assign(w, { phase: 'won' })), 'there is no machine after the rocket yet'); }

console.log('the engines: drills that are chains, and the rules kit');
const E3 = (ly) => S.ROOMS[3].y0 + ly;
const engines = (x, ly, vx, vy) => { const w = rocketAt(3, x, ly, vx, vy); w.g.drillR[0] = [-1, -1, -1]; w.g.igniteAt = w.g.liftAt = w.g.gateRAt[0] = -1; w.g.igniteNoted = w.g.liftNoted = false; w.g.saveUntil = -1; return w; };
const GAU = S.STANDS.map((t, i) => (t[7] === 'gauge' ? i : -1)).filter((i) => i >= 0), VEN = S.STANDS.map((t, i) => (t[7] === 'vent' ? i : -1)).filter((i) => i >= 0);
const BK = (key) => S.BANKS.find((b) => b.key === key);
// (engines build, 2026-12-07: the pad's missions (engines-1), chosen at the vent stack, in place of the three drills AMBER, BLUE, RED)
// Pressure check, the four gauges
{ const w = startMis(engines(300, 500), 3, 0); GAU.slice(0, 3).forEach((id) => R.hitStand(w, id)); R.hitStand(w, GAU[0]); const three = w.g.M[3].passed[0] < 0 && w.g.M[3].cnt === 3; R.hitStand(w, GAU[3]);
  const gauges = w.g.M[3].step === 1 && w.g.M[3].passed[0] < 0; R.hitBumper(w, S.PUMPS[0]); for (let i = 0; i < 7; i++) R.hitBumper(w, S.VALVES[i % 3]); const seven = w.g.M[3].passed[0] < 0; R.hitBumper(w, S.VALVES[0]);
  ok(three && gauges && seven && w.g.M[3].passed[0] >= 0, 'Pressure check: the four gauges, each a different one (three, and one of them again, do not), then eight valve hits pass it (seven, and a turbopump, do not)'); }
{ const G2 = S.STANDS[GAU[2]], w = startMis(engines(G2[0], G2[1] - S.ROOMS[3].y0 + 60, 0, -700), 3, 0); run(w, 0.3, (q) => q.g.M[3].cnt > 0);
  ok(w.g.M[3].cnt === 1 && w.g.M[3].seen.join() === '2', 'a ball shot up into a gauge counts it for Pressure check (1 of 4)'); }
{ // (2026-12-02) a gauge is a solid drum: a ball rolling past it within the drum's reach strikes it; none passes under its dial
  let through = 0, struck = 0;
  for (const off of [-24, -12, 12, 24]) { const G2 = S.STANDS[GAU[3]], w = engines(G2[0] + off, G2[1] - S.ROOMS[3].y0 + 70, 0, -650); let minD = 1e9;
    for (let i = 0; i < HZ * 0.4; i++) { S.stepOnce(w); minD = Math.min(minD, Math.hypot(w.x - G2[0], w.y - G2[1])); }
    if (minD < S.EP.gaugeR + K.R - 1) through++; else struck++; }
  ok(through === 0 && struck === 4, 'a gauge is solid: balls sent past it 12 and 24 either side of its middle all meet its drum (' + struck + ' of 4)'); }
{ // (12-24) the four gauges are bumpers with a job: a slow ball is kicked off any side and its needle goes red; Pressure check keeps the
  // needles red until it is passed; at any other time all four arm a kickback and fall back
  const G2 = S.STANDS[GAU[2]]; let kicked = 0, red = 0;
  for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) { const w = engines(G2[0] + dx * 45, G2[1] - S.ROOMS[3].y0 + dy * 45, -dx * 200, -dy * 200); let v = 0; for (let i = 0; i < HZ * 0.4 && !w.g.E.gred[2]; i++) S.stepOnce(w); v = Math.hypot(w.vx, w.vy); if (v > 300) kicked++; if (w.g.E.gred[2]) red++; }
  const w = engines(300, 500); w.g.kick = [0, 0]; GAU.slice(0, 3).forEach((id) => R.hitStand(w, id)); const no = !w.g.kick[0] && !w.g.kick[1]; R.hitStand(w, GAU[3]); const arm = w.g.kick[0] + w.g.kick[1], back = w.g.E.gred.join('') === '0000';
  const m = startMis(engines(300, 500), 3, 0); GAU.forEach((id) => R.hitStand(m, id)); const stay = m.g.E.gred.join('') === '1111'; for (let i = 0; i < 8; i++) R.hitBumper(m, S.VALVES[0]);
  ok(kicked === 4 && red === 4 && no && arm === 1 && back && stay && m.g.E.gred.join('') === '0000', 'the engines\' gauges kick from all four sides (' + kicked + '), each hit puts its needle in the red (' + red + '), all four arm a kickback (' + arm + '), and in Pressure check they stay red until it is passed'); }
// Umbilicals: a target on one arm, then one on the other within UMB_MIS (the clock runs on the game's own steps)
{ const w = startMis(engines(300, 500), 3, 1); R.hitDrop(w, BK('umbL').ids[0]); const one = w.g.M[3].step === 1 && w.g.M[3].passed[1] < 0; hold(w, K.UMB_MIS - 1); R.hitDrop(w, BK('umbR').ids[2]);
  ok(one && w.g.M[3].passed[1] >= 0, 'Umbilicals: a hit on one umbilical arm, then on the other within ' + K.UMB_MIS + ' s'); }
{ const w = startMis(engines(300, 500), 3, 1); R.hitDrop(w, BK('umbL').ids[0]); hold(w, K.UMB_MIS + 0.5); const back = w.g.M[3].run === 1 && w.g.M[3].step === 0;
  R.hitDrop(w, BK('umbR').ids[0]); const again = w.g.M[3].step === 1; R.hitDrop(w, BK('umbL').ids[1]);
  ok(back && again && w.g.M[3].passed[1] >= 0, 'too slow for the other arm: Umbilicals steps back to its first arm (still running); the late arm is then a first arm, and the other passes it'); }
{ const w = startMis(engines(300, 500), 3, 1); R.hitDrop(w, BK('umbL').ids[0]); w.t += 1; R.hitDrop(w, BK('umbL').ids[1]); ok(w.g.M[3].step === 1 && w.g.M[3].passed[1] < 0, 'two hits on the same arm are not Umbilicals'); }
{ const w = engines(300, 500); BK('umbR').ids.forEach((id) => R.hitDrop(w, id)); ok(w.g.kick[1] === 1 && w.g.kick[0] === 0, 'a whole arm\'s bank cleared arms that side\'s kickback'); }
// Fuel the engines: a pump, then the fuel line while it spins (it carries the ball only then), then I G N
{ const w = engines(300, 500); R.hitBumper(w, S.PUMPS[0]); const on = S.pumpOn(w); w.t += K.PUMP_SPIN + 0.01; ok(on && !S.pumpOn(w), 'a turbopump hit spins it for ' + K.PUMP_SPIN + ' s'); }
{ const r = S.RAMP_F, put = () => engines(r.X[0] - r.t0[0] * 40, r.Y[0] - S.ROOMS[3].y0 - r.t0[1] * 40, r.t0[0] * 600, r.t0[1] * 600);
  const a = put(); run(a, 6, (q) => q.stats.E.fuelRides || q.stats.E.fuelFails);
  ok(a.stats.E.fuelFails === 1 && a.stats.E.fuelRides === 0, 'a soft shot up the fuel line with no pump spinning rolls back out');
  const b = put(); b.g.E.pumpUntil[1] = b.t + K.PUMP_SPIN; run(b, 6, (q) => q.stats.E.fuelRides || q.stats.E.fuelFails);
  ok(b.stats.E.fuelRides === 1 && b.stats.E.pumped === 1, 'the same shot with a turbopump spinning: the line carries it up, a pumped ride');
  // (pad-div: the fuel chute ends in the vent stack's kicker, which lifts the ball onto the skirt's right end, into the valves)
  let deck = false; run(b, 30, (q) => { if (q.fl === 1 && q.rail < 0) deck = true; return deck && q.fl === 0 && q.rail < 0 && q.hold < 0; });
  ok(deck && b.fl === 0 && b.room === 3, 'and the vent stack\'s kicker lifts it onto the skirt, and it comes off it'); }
{ const w = startMis(engines(300, 500), 3, 2); w.g.E.fuelPumped = true; R.fuelRide(w); const early = w.g.M[3].step; R.hitBumper(w, S.PUMPS[0]); const s1 = w.g.M[3].step;
  w.g.E.fuelPumped = true; R.fuelRide(w); const s2 = w.g.M[3].step; w.g.E.lanes = [1, 0, 1]; R.passLane(w, 1, 3);
  ok(early === 0 && s1 === 1 && s2 === 2 && w.g.M[3].passed[2] >= 0, 'Fuel the engines: a turbopump, the fuel line while it spins, then I G N, in that order (the fuel line first counts nothing)'); }
{ const w = startMis(engines(300, 500), 3, 2); R.hitBumper(w, S.PUMPS[0]); w.g.E.fuelPumped = false; R.fuelRide(w); ok(w.g.M[3].step === 1, 'a ride with no pump spinning does not count for Fuel the engines'); }
// the Countdown, the exam: both arms, the vent stack, then the LOX line, against its clock; at the stack the way up opens (choice 3: the
// Countdown alone opens it); lost on its last step, it shuts again
{ const w = startMis3(engines(300, 500), 3, UMBS()); const st = w.g.M[3].step; R.mis(w, 3, 'stack'); const opened = w.g.igniteAt === w.t && w.g.M[3].step === 3; R.mis(w, 3, 'up');
  ok(st === 2 && opened && w.g.M[3].passed[3] >= 0 && S.misPassed(w.g.M[3]) === 1 && w.g.gateRAt[0] >= 0, 'the Countdown on its own: both arms, the vent stack (the way up opens: ignition now, liftoff ' + K.IGNITE_T + ' s on), the LOX line passes it'); }
{ const w = startMis3(engines(300, 500), 3, UMBS()); R.mis(w, 3, 'stack'); const opened = w.g.gateRAt[0] >= 0, clk = S.MISSIONS[3][3].clock; hold(w, Math.min(clk, 120) + 0.5);      // (capped: --break takes the clock away)
  // (junction-organic, 2026-12-11: until then the way up shut again here; the owner, 12-10: "the path, once opened stays open")
  // (VP28: the exam no longer fails once its way up is open: it waits for the ride up)
  ok(opened && w.g.M[3].run === 3 && w.g.igniteAt >= 0 && w.g.gateRAt[0] >= 0, 'the Countdown past its clock (' + clk + ' s) on its last part: the way up it opened stays open, and it waits for the ride'); }
// (rebuild-pad, 2026-12-09) the COUNTDOWN window's five lamps count the Countdown down: none before it, one as it starts, one more
// a step, all five once passed; another mission running lights none
{ const C = (w) => S.ENG.countLit(w).n, w0 = engines(300, 500), before = C(w0), w = startMis(w0, 3, 3), c1 = C(w), nx = S.ENG.countLit(w).next;
  const [a, b] = UMBS(); R[a[0]](w, ...a[1]); const c2 = C(w); R[b[0]](w, ...b[1]); const c3 = C(w); R.mis(w, 3, 'stack'); const c4 = C(w); R.mis(w, 3, 'up');
  const c5 = C(w), other = C(startMis(engines(300, 500), 3, 1));
  ok(before === 0 && c1 === 1 && nx === 1 && c2 === 2 && c3 === 3 && c4 === 4 && c5 === 5 && w.g.M[3].passed[3] >= 0 && other === 0, 'the COUNTDOWN window: none lit, then 1 as the Countdown starts, 2, 3, 4 a step, all 5 once it passes; Umbilicals running lights none (' + [before, c1, c2, c3, c4, c5, other] + ')'); }
// the rides' lens strips (choice 4): lit only when they matter
{ const w = engines(300, 500), a = S.stripLit(w); R.hitBumper(w, S.PUMPS[0]); const b = S.stripLit(w); w.t += K.PUMP_SPIN + 0.01; const c = S.stripLit(w);
  R.openWay(w, 3, true); const d = S.stripLit(w); w.t = w.g.gateRAt[0] + 0.01; const e = S.stripLit(w); w.t = w.g.gateRAt[0] + K.FORK_T + 0.01; const f = S.stripLit(w);
  ok(!a.lox && !a.fuel && b.fuel && !b.lox && !c.fuel && !d.lox && !e.lox && f.lox && !f.fuel,
    'the rides\' lens strips: dark at rest; the fuel line\'s lit while a turbopump spins (' + K.PUMP_SPIN + ' s); the LOX line\'s once it is the way up (the fork turned, ' + K.FORK_T + ' s after liftoff)'); }
// the fuel line's ladder, the combo
{ const w = engines(300, 500); const seen = []; for (let i = 0; i < 5; i++) { R.fuelRide(w); seen.push([w.g.E.rung, w.stats.E.jackpots, w.g.post, w.g.E.extraLit]); w.t += 10; }
  ok(seen[1][1] === 1 && seen[2][2] && seen[3][3] && seen[4][0] === 0 && w.stats.E.rungMax === 5, 'the fuel line\'s ladder: points, the jackpot, the centre post, the extra ball lit, the full payout, and it empties'); }
{ const w = engines(300, 500); R.fuelRide(w); w.t += K.LADDER_T - 1; R.stepKit(w); const still = w.g.E.rung === 1; w.t += 2; R.stepKit(w);
  ok(still && w.g.E.rung === 0, 'a rung is lost ' + K.LADDER_T + ' s after the last ride'); }
{ const w = engines(300, 500); R.fuelRide(w); const p = w.g.points; w.t += K.COMBO_T - 1; R.fuelRide(w);
  ok(w.g.points - p === 2 * 50000 && w.stats.E.combos === 1, 'a ride within ' + K.COMBO_T + ' s of the last is a combo: the jackpot doubled'); }
// the centre post
{ const w = engines(300, 900, 0, 200); w.g.post = true; run(w, 1.5, (q) => q.phase !== 'play');
  ok(w.phase === 'play' && w.g.postHit && w.g.balls === K.BALLS, 'the centre post up: a ball dropping between the flippers is held off the drain');
  w.y = E3(800); R.stepKit(w); ok(!w.g.post && w.stats.E.postSaves === 1, 'and it drops once the ball is back up the room (used up)'); }
{ const w = engines(300, 900, 0, 200); run(w, 1.5, (q) => q.phase !== 'play'); ok(w.phase === 'drain' && w.g.balls === K.BALLS - 1, 'with it down the same ball is lost'); }
// the throttle: the multiplier; it stands free
{ const w = engines(300, 500); BK('throttle').ids.forEach((id) => R.hitDrop(w, id)); const p = w.g.points; R.hitBumper(w, S.VALVES[0]);
  ok(w.g.E.multI === 1 && w.g.points - p === 2 * S.LVL_PTS[0], 'the throttle cleared: points 2x');
  w.t += K.MULT_T - 1; R.stepKit(w); const still = w.g.E.multI === 1; w.t += 2; R.stepKit(w); ok(still && w.g.E.multI === 0, 'it steps back ' + K.MULT_T + ' s after the last clear'); }
{ const T = S.DROPS[19], w = engines(T[0] + T[5] * 60, T[1] - S.ROOMS[3].y0, -T[5] * 600, 0); run(w, 0.3, (q) => !q.drops[19]);
  ok(!w.drops[19], 'a ball driven into the throttle\'s face knocks a target down'); }
// the I G N lanes and the bumpers' level
{ const w = engines(300, 500); [0, 1, 2].forEach((i) => R.passLane(w, i, 3)); const p = w.g.points; R.hitBumper(w, S.VALVES[0]);
  ok(w.g.E.lvl === 1 && w.g.points - p === S.LVL_PTS[1], 'I G N: all three lanes raise the bumpers a level (' + S.LVL_PTS[0] + ' to ' + S.LVL_PTS[1] + ' a hit)');
  w.t += K.LVL_T - 1; R.stepKit(w); const still = w.g.E.lvl === 1; w.t += 2; R.stepKit(w); ok(still && w.g.E.lvl === 0, 'a level is lost ' + K.LVL_T + ' s after the last set'); }
{ const w = engines(300, 500); w.g.E.lanes = [1, 0, 0]; S.setKeys(w, false, true); ok(w.g.E.lanes[1] === 1 && w.g.E.lanes[0] === 0, 'a flip moves the lit I G N lane (lane change)'); }
{ const Ln = S.LANES.find((q) => q.room === 3); let lit = 0;
  // (pad-div: rollovers on the skirt now: the ball rolls on over it, down the column and the LOX line (I), or off the lobe's foot)
  for (let i = 0; i < 3; i++) { const w = engines(Ln.x[i], Ln.y - S.ROOMS[3].y0 - 40, 0, 60); w.fl = 1; run(w, 3, (q) => q.fl === 0 && q.rail < 0); if (w.fl === 0 && w.g.E.lanes[i] === 1 && w.g.E.lanes.filter(Boolean).length === 1) lit++; }
  ok(lit === 3, 'a ball on the skirt rolling down an I G N lane lights that lane, and only it (' + lit + ' of 3)'); }
// (2026-12-09) THE GYM's SAVE: a ball lost between the gym's flippers within K.GYM_SAVE s of the plunger's launch, or of a
// saved ball's first flip, is held on the left flipper with a note; after that it is lost. The outlanes and the rocket's
// rooms are not touched by it (their own tests above and below)
if (K.GYM_SAVE) { const w = S.create({ seed: 4 }); const y0 = S.ROOMS[0].y0, gnote = (q) => q.notes.some((n) => n.text === 'Ball saved');
  const drop = (q) => { q.rail = -1; q.hold = -1; q.x = q.px = 300; q.y = q.py = y0 + 940; q.vx = 0; q.vy = 300; run(q, 1, (r) => r.phase !== 'play'); };
  S.launch(w, 1); S.steps(w, HZ * 1); drop(w);
  const a = w.phase === 'held' && w.room === 0 && w.g.balls === K.BALLS && w.stats.gymSaves === 1 && gnote(w) && w.g.gymSaveArm;
  S.setKeys(w, true, false); S.stepOnce(w); S.setKeys(w, false, false); const open = w.g.gymSaveUntil - w.t; w.t += K.GYM_SAVE - 1; drop(w);
  const b = w.phase === 'held' && w.stats.gymSaves === 2 && Math.abs(open - K.GYM_SAVE) < 0.01;
  S.setKeys(w, true, false); S.stepOnce(w); S.setKeys(w, false, false); w.t += K.GYM_SAVE + 0.1; drop(w);
  const c = w.phase === 'drain' && w.g.balls === K.BALLS - 1 && w.stats.gymSaves === 2;
  const w2 = at(300, y0 + 940, 0, 300); run(w2, 1, (q) => q.phase !== 'play'); const d = w2.phase === 'drain';
  ok(a && b && c && d, 'the gym\'s save: lost between the flippers ' + K.GYM_SAVE + ' s from the launch it is held on the flipper with a note (' + a + '), again from the saved ball\'s first flip (' + b + '), after that lost (' + c + '); a ball not launched has none (' + d + ')'); }
// (2026-12-09) THE CLIMB's SAVE, the pool and the hall: a ball that falls between a room's flippers within K.CLIMB_SAVE s
// of coming up into it (or of a saved ball's first flip there) is held on that room's left flipper with a note; after that it
// falls to the room below as before
if (K.CLIMB_SAVE) for (const room of [1, 2]) { const y0 = S.ROOMS[room].y0, gnote = (q) => q.notes.some((n) => n.text === 'Ball saved');
  const w = at(300, y0 + 500, 0, 0); w.room = room - 1; S.stepOnce(w);      // come up into the room from below
  const drop = (q) => { q.rail = -1; q.hold = -1; q.fl = 0; q.x = q.px = 300; q.y = q.py = y0 + 940; q.vx = 0; q.vy = 300; run(q, 1, (r) => r.phase !== 'play' || r.room !== room); };
  w.t += K.CLIMB_SAVE - 1; drop(w);
  const a = w.phase === 'held' && w.room === room && w.stats.falls === 0 && w.stats.climbSaves === 1 && gnote(w);
  S.setKeys(w, true, false); S.stepOnce(w); S.setKeys(w, false, false); w.t += K.CLIMB_SAVE - 1; drop(w);
  const b = w.phase === 'held' && w.stats.climbSaves === 2;
  S.setKeys(w, true, false); S.stepOnce(w); S.setKeys(w, false, false); w.t += K.CLIMB_SAVE + 0.1; drop(w);
  const c = w.phase === 'play' && w.room === room - 1 && w.stats.falls === 1 && w.g.balls === K.BALLS;
  ok(a && b && c, 'the climb\'s save in ' + ['', 'the pool', 'the hall'][room] + ': a fall between its flippers ' + (K.CLIMB_SAVE - 1) + ' s after coming up is held on its flipper with a note (' + a + '), again from the saved ball\'s first flip (' + b + '); after ' + K.CLIMB_SAVE + ' s it falls (' + c + ')'); }
// earned kickbacks, the ball save, the skill shot
{ const w = engines(64, 780, 0, 120); run(w, 3, (q) => q.phase !== 'play'); ok(w.phase === 'drain' && w.stats.E.outDrains === 1, 'in the engines an outlane with no kickback armed loses the ball'); }
{ const w = engines(64, 780, 0, 120); w.g.kick = [1, 0]; run(w, 1.5, (q) => q.stats.kicks > 0); ok(w.stats.kicks === 1 && w.g.kick[0] === 0 && w.phase === 'play', 'armed, the kickback throws it back in once, and is used up'); }
{ const w = S.create({ seed: 4, stage: 1 }); S.setKeys(w, true, false); S.stepOnce(w); S.setKeys(w, false, false); w.g.post = false;
  w.x = w.px = 300; w.y = w.py = E3(940); w.vx = 0; w.vy = 300; run(w, 1, (q) => q.phase !== 'play');
  ok(w.phase === 'held' && w.g.balls === K.BALLS && w.stats.E.saves === 1, 'ball save: a drain in the first ' + K.BALL_SAVE + ' s of a new ball puts it back on the flipper, nothing lost');
  S.setKeys(w, true, false); S.stepOnce(w); S.setKeys(w, false, false); w.g.post = false; w.x = w.px = 300; w.y = w.py = E3(940); w.vx = 0; w.vy = 300; run(w, 1, (q) => q.phase !== 'play');
  ok(w.phase === 'drain' && w.g.balls === K.BALLS - 1, 'once a ball: the saved ball has no save left'); }
{ const w = S.create({ seed: 4, stage: 1 }); S.setKeys(w, true, false); S.stepOnce(w); w.t += K.BALL_SAVE + 0.1; S.setKeys(w, false, false); w.g.post = false;
  w.x = w.px = 300; w.y = w.py = E3(940); w.vx = 0; w.vy = 300; run(w, 1, (q) => q.phase !== 'play'); ok(w.phase === 'drain' && w.stats.E.saves === 0, 'after ' + K.BALL_SAVE + ' s the drain is a ball lost'); }
{ const w = S.create({ seed: 4, stage: 1 }); S.setKeys(w, true, false); S.stepOnce(w); R.hitStand(w, GAU[S.SKILL_GAUGE]);
  ok(w.stats.E.skill === 1 && w.g.kick[0] === 1, 'skill shot: its gauge within ' + K.SKILL_T + ' s of a new ball\'s first flip arms a kickback');
  const v = S.create({ seed: 4, stage: 1 }); S.setKeys(v, true, false); S.stepOnce(v); v.t += K.SKILL_T + 0.1; R.hitStand(v, GAU[S.SKILL_GAUGE]); ok(v.stats.E.skill === 0, 'later, it is only a gauge'); }
{ const w = S.create({ seed: 4, stage: 1 }); const before = w.g.kick.join() + w.g.post; S.setKeys(w, true, false); S.stepOnce(w);
  ok(before === '0,0false' && w.g.kick[0] && w.g.kick[1] && w.g.post && K.KICK_NEW && K.POST_NEW, 'a new ball\'s first flip in the engines arms both kickbacks and raises the centre post'); }
// the vents, the extra ball
{ const w = engines(300, 500); const s = S.SAUCERS.find((q) => q.room === 3 && q.kind === 'can'); w.t = 1000 * K.VENT_PER + 1; w.canT[s.i] = w.t; w.g.o2 = 50;
  R.hitStand(w, VEN[0]); const got = w.g.o2; R.hitStand(w, VEN[0]); R.ventE(w, 1);
  ok(VEN.length === 1 && got === 50 + K.VENT_O2 && w.g.o2 === got && S.canLit(w, s.i) && w.stats.E.vents === 1, 'a lit vent gives ' + K.VENT_O2 + ' s of air and relights the canister; once a turn; the other vent, dark, nothing'); }
{ const s = S.SAUCERS.find((q) => q.room === 3 && q.kind === 'can'); const w = engines(s.x + 12, s.y - S.ROOMS[3].y0 + 30, 0, -500); w.g.E.extraLit = true;      // (12 out: straight under the cup a ball starts inside the cabinet)
  w.canT[s.i] = w.t; const b = w.g.balls;
  run(w, 0.5, (q) => q.hold >= 0); ok(w.hold === s.i && w.g.balls === b + 1 && !w.g.E.extraLit && w.g.E.extraGot, 'the extra ball lit: the canister takes the ball even while it rests, a ball more (once a game)'); }

{ // the story line says the next shot in words: the vent stack (the missions' start shot), the menu, the mission's part as it goes;
  // then, two passed, ignition and the way up
  const w = engines(300, 500), seen = [], say = () => seen.push(S.beatText(w));
  say(); R.pickMis(w, 3, 'arm'); say(); R.acceptMis(w, 3); say(); R.hitDrop(w, BK('umbL').ids[0]); say(); R.hitDrop(w, BK('umbR').ids[0]); say(); w.t += 4; say();
  w.spent = false; R.pickMis(w, 3, 'pump'); R.acceptMis(w, 3); say(); R.hitBumper(w, S.PUMPS[0]); say(); w.g.E.fuelPumped = true; R.fuelRide(w); say(); R.laneSetE(w); w.t += 4; say();
  passMis(w, 3, 0); w.t += 4; say(); passMis(w, 3, 3); w.t += 4; hold(w, K.DRILL_TRAVEL + 0.05); hold(w, K.IGNITE_T); say();
  ok(seen.join(' / ') === 'Choose: gauge, arm or turbopump / Accept Umbilicals: the vent stack / An umbilical arm / Now the other arm / Umbilicals passed / Choose: gauge or turbopump / Spin a turbopump / The chute, pump on / Light I, G and N / Choose: the gauge / Exam: gauge, arm or turbopump / The LOX line: up to the tanks',
    'the pad\'s story line is the next shot: ' + seen.join(' / ')); }
console.log('the engines: a building of two floors (2026-12-02)');
{ // (pad-div, 2026-12-08) the skirt's ways down are the lobe's foot (the drop onto the bay's floor) and the LOX line, back down to
  // the right flipper: balls dropped all over it (seeded, any way at up to 500), every one leaves, none stuck, none nudged.
  // (Before: through the I G N lanes' gaps, every one lighting a lane, within 5 s)
  const P = S.ENG.deckPoly, inP = (x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const clear = (x, y) => S.SEG.every((g) => { if (g[7] === 0) return true; const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2)); return Math.hypot(x - g[0] - t * dx, y - g[1] - t * dy) > K.R + g[6] + 1; })
    && S.CIRC.every((c) => c[5] === 0 || Math.hypot(x - c[0], y - c[1]) > K.R + c[2] + 1);
  // (and not inside a ride's walled landing, between its two sides: no ball is ever there)
  const inLanding = (x, y) => [[S.STACK_UP, S.ENG.stackIn, S.STACK_UP.L], [S.RAMP_E, S.ENG.loxIn, S.RAMP_E.L]].some(([r, a, b]) => { for (let i = 0; i < r.n; i++) if (r.S[i] >= a && r.S[i] <= b && Math.hypot(x - r.X[i], y - r.Y[i]) < K.R + 6) return true; return false; });
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  let n = 0, out = 0, lox = 0, nudge = 0, hatch = 0; const ts = [];
  for (let k = 0; k < 1000 && n < 120; k++) {
    const x = 125 + rnd() * 350, ly = 50 + rnd() * 290, y = S.ROOMS[3].y0 + ly; if (!inP(x, y) || !clear(x, y) || inLanding(x, y)) continue;
    const a = rnd() * 2 * Math.PI, v = rnd() * 500; n++; const w = engines(x, ly, Math.cos(a) * v, Math.sin(a) * v); w.fl = 1; const t0 = w.t; let back = false;
    run(w, 30, (q) => { if (q.rail === S.RAMP_E.id) back = true; return (q.fl === 0 && q.rail < 0 && q.hold < 0) || q.room !== 3; }); nudge += w.stats.nudges; hatch += w.stats.E.hatch || 0;
    if (w.fl === 0 && w.room === 3) { out++; lox += back; ts.push(w.t - t0); }
  }
  ts.sort((a, b) => a - b); const med = ts[ts.length >> 1] || 0, p90 = ts[Math.floor(ts.length * 0.9)] || 0, worst = ts[ts.length - 1] || 0;
  ok(n >= 100 && out === n && nudge === 0 && hatch === 0, 'the skirt: ' + n + ' balls dropped all over it, any way, all ' + out + ' leave it (' + lox + ' back down the LOX line, the rest off the lobe\'s foot), none stuck (nudges ' + nudge + '), none into the shut hatch (' + hatch + '); median ' + med.toFixed(1) + ' s, 90% ' + p90.toFixed(1) + ', the slowest ' + worst.toFixed(1)); }
{ // a ball on the bay's floor driven up at the lobe's foot meets the skirt's face: never onto the skirt
  let up = 0; for (const x of [250, 280, 310]) { const w = engines(x, 400, 0, -900); run(w, 0.6); if (w.fl !== 0 || w.y < S.ROOMS[3].y0 + 330) up++; }
  ok(up === 0, 'a ball on the floor driven up at the lobe\'s foot meets the skirt\'s face (0 of 3 went up onto it: ' + up + ')'); }
{ // the vent stack: the hole at its foot takes a ball on the left flipper's line, lit gives air, and the kicker lifts it onto the skirt
  const H = S.SAUCERS[S.STACK_HOLE], w = engines(H.x - 0.339 * 90, H.y - S.ROOMS[3].y0 + 0.941 * 90, 0.339 * 700, -0.941 * 700); w.t = w.at = 1000 * K.VENT_PER + K.VENT_PER / 2 + 1; w.g.o2 = 50;
  let menu = false; R.pickMis(w, 3, 'gauge'); run(w, 0.4, (q) => q.hold >= 0); const held = w.hold === S.STACK_HOLE, air = w.g.o2 >= 50 + K.VENT_O2 - 1; menu = w.g.M[3].menu;
  run(w, 3, (q) => q.rail < 0 && q.hold < 0 && q.fl === 1); const f = w.stats.E.fuelRides;
  ok(held && air && w.fl === 1 && f === 0 && w.rail < 0, 'the vent stack: its hole takes the ball (lit: +' + K.VENT_O2 + ' s air), its kicker lifts it onto the skirt\'s right end (no fuel ride)');
  ok(!menu && w.g.M[3].run === 0, 'and it accepts the mission a gauge chose (Pressure check running), no menu'); }
{ // the oxygen locker: the canister holds the ball, then its chute brings it up at the top of the left inlane, to the left flipper
  const s = S.SAUCERS.find((q) => q.room === 3 && q.kind === 'can'), w = engines(s.x + 30, s.y - S.ROOMS[3].y0 + 20, -500, -300); w.canT[s.i] = -999;
  run(w, 0.5, (q) => q.hold >= 0); const held = w.hold === s.i;
  run(w, 4, (q) => q.rail < 0 && q.hold < 0 && q.y > S.ROOMS[3].y0 + 800); const inl = w.x > 88 && w.x < 200 && w.y > S.ROOMS[3].y0 + 800;
  ok(held && inl && w.stats.cans === 1, 'the oxygen locker: the canister takes the ball (air), its chute brings it up the left inlane to the left flipper (' + w.x.toFixed(0) + ', ' + (w.y - S.ROOMS[3].y0).toFixed(0) + ')'); }

console.log('the launch pad re-divided (pad-div, 2026-12-08)');
{ // the dome hatch is shut to any ball but the one the LOX line has just thrown up the column (HATCH_OPEN_T): a ball rolled up
  // the column at it on the skirt rolls on past; the same ball with the line's clock just set (the null), the hatch takes it
  const H = S.SAUCERS[S.HATCH_E], at = (lox) => { const w = engines(H.x, H.y - S.ROOMS[3].y0 + 70, 0, -420); w.fl = 1; if (lox) w.loxT = w.t; let held = false;
    run(w, 0.8, (q) => { if (q.hold === S.HATCH_E) held = true; return held; }); return held; };
  const shut = at(false), open = at(true);
  ok(!shut && open, 'the dome hatch: a ball up the column on its own rolls past it (taken: ' + shut + '); the LOX line\'s ball, the same ball, it takes (' + open + ')'); }
{ // the flame pit: a slow ball drops in, the missions' menu opens, its kicker pipes it under the floor to the vent stack's kicker
  // and onto the skirt; a hard shot flies over it (PIT_V)
  const Pt = S.SAUCERS[S.PIT_E], at = (v) => engines(Pt.x, Pt.y - S.ROOMS[3].y0 + 60, 0, -v);
  const w = at(300); let held = false, menu = false, piped = false;
  run(w, 8, (q) => { if (q.hold === S.PIT_E) held = true; if (q.g.M[3].menu) menu = true; if (q.rail === S.PIT_PIPE.id) piped = true; return piped && q.rail < 0 && q.hold < 0 && q.fl === 1; });
  const h = at(700); let hHeld = false; run(h, 0.8, (q) => { if (q.hold === S.PIT_E) hHeld = true; return false; });
  ok(held && !menu && w.g.M[3].run < 0 && piped && w.fl === 1 && w.room === 3 && !hHeld, 'the flame pit takes a slow ball (300, 60 below it): it starts no mission, its kicker pipes it to the vent stack\'s kicker and onto the skirt; a hard one (700) flies over (taken: ' + hHeld + ')'); }
{ // the fuel chute: a ball into its mouth with a turbopump spinning rides it up the right wall into the vent stack's kicker and
  // onto the skirt, a fuel ride; with none spinning (the null) it rolls back out of it, no ride
  const r = S.RAMP_F, at = (pumped) => { const w = engines(r.X[0] - r.t0[0] * 30, r.Y[0] - S.ROOMS[3].y0 - r.t0[1] * 30, r.t0[0] * 800, r.t0[1] * 800); if (pumped) w.g.E.pumpUntil = [1e9, 1e9];
    let rode = false, up = false; run(w, 8, (q) => { if (q.rail === r.id) rode = true; if (q.rail === S.STACK_UP.id) up = true; return (up && q.rail < 0 && q.fl === 1) || (rode && !up && q.rail < 0 && q.fl === 0); });
    return { rode, up, deck: w.fl === 1, rides: w.stats.E.fuelRides, fails: w.stats.E.fuelFails }; };
  const p = at(true), u = at(false);
  ok(p.rode && p.up && p.deck && p.rides === 1 && u.rode && !u.up && u.rides === 0 && u.fails === 1, 'the fuel chute: pumped, the ball rides it into the vent stack\'s kicker and onto the skirt (a fuel ride); not pumped, it rolls back out (no ride)'); }
{ // the kickbacks behind their gates: a ball falling into an outlane with its kickback armed is thrown back up past the flap; not
  // armed (the null), it is lost; and a ball thrown up inside an outlane, its kickback idle, does not get out past the flap
  const res = [0, 1].map((sd) => [1, 0].map((armed) => { const w = engines(sd === 0 ? 60 : 540, 756, 0, 200), t0 = w.t; w.g.kick[sd] = armed; let up = false;
    run(w, 4, (q) => { if (q.y - S.ROOMS[3].y0 < 740 && q.vy < 0 && q.t - t0 > 0.3) { up = true; return true; } return false; }); return { up, lost: w.stats.ballsLost > 0 || w.phase !== 'play' }; }));
  const esc = [0, 1].map((sd) => { const w = engines(sd === 0 ? 62 : 538, 800, 0, -500); w.g.kick[sd] = 0; return run(w, 2, (q) => q.y - S.ROOMS[3].y0 < 760); });
  ok(res.every(([a, b]) => a.up && !a.lost && !b.up && b.lost) && esc.every((e) => !e) && S.ENG.kbGates.length === 2, 'the kickbacks behind gates: armed, each throws the ball back up past its flap; not armed, the ball is lost; a ball thrown up inside an outlane does not get out (' + esc.join(', ') + ')'); }
console.log('the fuel tanks: a building of three levels (2026-12-02)');
const tanks = (x, ly, vx, vy, fl) => { const w = rocketAt(4, x, ly, vx, vy); w.g.drillR[1] = [-1, -1, -1]; w.g.gateRAt[1] = -1; w.g.saveUntil = -1; w.fl = fl || 0; return w; };
{ // the pump: a ball into its intake waits in the drum (the menu open), then the helix carries it up onto the deck
  const r = S.PUMP, w = tanks(r.X[0] - r.t0[0] * 40, r.Y[0] - S.ROOMS[4].y0 - r.t0[1] * 40, r.t0[0] * 500, r.t0[1] * 500);
  R.pickMis(w, 4, 'bolt'); run(w, 9, (q) => q.rail < 0 && q.fl === 1); let L = false; const out = w.fl === 1 && w.rail < 0; run(w, 1.5, (q) => { L = !!q.g.F.lanes[0]; return L; });
  ok(out && w.g.M[4].run === 0 && L, 'the pump: its drum accepts the mission a bolt chose (Chill-down running), the helix carries the ball onto the deck and up through L'); }
{ // the drain valve (option B, 2026-12-04: the sinkhole in the well's glass): a soft shot drops in, the drain line takes it round
  // the spiral well and up through the hatch into the right inlane; a hard one flies over it
  const V = S.SAUCERS[S.VALVE], d = [0.25, -0.97], at = (v) => tanks(V.x - d[0] * 60, V.y - S.ROOMS[4].y0 - d[1] * 60, d[0] * v, d[1] * v);
  const w = at(560); let held = false, deep = 0; run(w, 6, (q) => { if (q.hold === S.VALVE) held = true; if (q.rail === S.DRAINL.id) deep = Math.min(deep, q.z == null ? 0 : q.z); return q.rail < 0 && q.hold < 0 && q.y - S.ROOMS[4].y0 > 740; });
  const h = at(1100); let hHeld = false; run(h, 0.6, (q) => { if (q.hold === S.VALVE) hHeld = true; return false; });
  ok(held && w.x > 440 && w.stats.valves === 1 && !hHeld && h.stats.valves === 0, 'the sinkhole takes a soft shot (560) round the well and up the right inlane (' + w.x.toFixed(0) + '); a hard one (1100) flies over it'); }
{ // the spiral well: the drain line runs from the sinkhole round the cone, in, and down: under the glass all the way
  const r = S.DRAINL, C = S.FP.well.C, y0 = S.ROOMS[4].y0; let turns = 0, prev = null, inWell = true, below = true;
  for (let i = 0; i < r.n; i++) { const dx = r.X[i] - C[0], dy = r.Y[i] - y0 - C[1], a = Math.atan2(dy, dx); if (Math.hypot(dx, dy) > S.FP.well.R0 && r.Z[i] < -40) inWell = inWell && true;
    if (prev != null && Math.hypot(dx, dy) < S.FP.well.R0 && r.Z[i] > -70) { let da = a - prev; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI; turns += da / (2 * Math.PI); } prev = a;
    if (i < r.n - 1 && r.Z[i] > 0.5) below = false; }
  ok(turns > 1.4 && turns < 1.7 && below, 'the drain line goes round the spiral well ' + turns.toFixed(2) + ' turns, under the floor all the way to the hatch'); }
{ // the spillway's ball (option B: the hood is gone) rolls out across the floor into the sinkhole: Chill-down's part, in view
  const w = tanks(300, 300, 0, 0, 1); R.enterRail(w, S.SPILLW, K.SPILL_V); let rolled = false;
  run(w, 4, (q) => { if (q.rail < 0 && q.hold < 0 && q.fl === 0) rolled = true; return q.hold === S.VALVE; });
  ok(rolled && w.hold === S.VALVE && w.stats.valves === 1, 'the deck\'s spillway sets the ball on the floor, and it rolls into the sinkhole'); }
{ // the gauge bumpers: each hit a notch; GAUGE_N to the red; Pressurise counts each gauge once, in the red; passed, they fall back
  const w = tanks(300, 500); startMis(w, 4, 1); for (let i = 0; i < 6; i++) R.bottleHit(w); for (let i = 0; i < K.GAUGE_N - 1; i++) R.hitBumper(w, S.TGAUGES[0]);
  const st0 = w.g.M[4].cnt; for (let i = 0; i < 3; i++) R.hitBumper(w, S.TGAUGES[0]); const st1 = w.g.M[4].cnt, red0 = w.g.F.gauge[0];
  R.hitBumper(w, S.TGAUGES[1]); for (let i = 0; i < K.GAUGE_N; i++) { R.hitBumper(w, S.TGAUGES[1]); R.hitBumper(w, S.TGAUGES[2]); } const step = w.g.M[4].step; R.mis(w, 4, 'vent');
  ok(st0 === 0 && st1 === 1 && red0 === K.GAUGE_N && step === 2 && w.g.M[4].passed[1] >= 0 && w.g.F.gauge.every((q) => q === 0), 'the gauges: ' + K.GAUGE_N + ' hits put one in the red, each counts once, all three then the vent pass Pressurise, and the needles fall back'); }
{ // the leak targets: only the lit one is the leak; found, it moves to another
  const w = tanks(300, 500); startMis(w, 4, 2); const lit = w.g.F.leak, dark = (lit + 1) % 3; R.hitStand(w, S.LEAKS[dark]); const s0 = w.g.M[4].step;
  R.hitStand(w, S.LEAKS[lit]); ok(s0 === 0 && w.g.M[4].step === 1 && w.g.F.leak !== lit && w.g.F.leak >= 0 && w.g.F.leak < 3, 'the leak targets: a dark one counts nothing; the lit one is Leak hunt\'s, and the leak moves (' + lit + ' -> ' + w.g.F.leak + ')'); }
{ // the leak targets through the physics: a ball rolled at each one's face (lit) strikes it and counts
  const hit = [0, 1, 2].map((k) => { const T = S.STANDS[S.LEAKS[k]], y0 = S.ROOMS[4].y0, w = tanks(T[0] + T[5] * 50, T[1] - y0 + T[6] * 50, -T[5] * 600, -T[6] * 600); startMis(w, 4, 2); w.g.F.leak = k;
    run(w, 1, (q) => q.g.M[4].step > 0); return w.g.M[4].step === 1; });
  ok(hit.every(Boolean), 'a ball rolled at each leak target\'s face strikes it (' + hit.map((q) => q ? 'hit' : 'missed').join(', ') + ')'); }
{ // the deck's one way down is the spillway, into the valve: balls dropped all over it (seeded)
  // (tanks rebuild, 2026-12-09: the deck's edge runs from the face's end down the spill line's weir to its back railing)
  const D = [[40, 12], [500, 12]].concat(S.FP.face, S.FP.spill.slice(1, -1), S.FP.isl, S.FP.slope.slice(1)), inP = (x, y) => { let c = false; for (let i = 0, j = D.length - 1; i < D.length; j = i++) { const a = D[i], b = D[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  const clear = (x, y) => S.SEG.every((g) => { if (g[7] === 0) return true; const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2)); return Math.hypot(x - g[0] - t * dx, y - g[1] - t * dy) > K.R + g[6] + 1; }) && S.CIRC.every((c) => c[5] === 0 || Math.hypot(x - c[0], y - c[1]) > K.R + c[2] + 1);
  let seed = 3, n = 0, out = 0, nud = 0; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  for (let k = 0; k < 300 && n < 60; k++) { const x = 45 + rnd() * 455, ly = 16 + rnd() * 240; if (!inP(x, ly) || !clear(x, S.ROOMS[4].y0 + ly)) continue; n++;
    const w = tanks(x, ly, (rnd() - 0.5) * 400, (rnd() - 0.5) * 300, 1); run(w, 40, (q) => q.rail === S.SPILLW.id || q.fl === 0); nud += w.stats.nudges; if (w.rail === S.SPILLW.id) out++; }
  ok(n === 60 && out === n && nud === 0, 'the fuel deck: ' + n + ' balls dropped all over it all leave by the spillway, into the valve (' + out + '), none stuck'); }
{ // the feed line, before the separation is armed: out of the riser's side onto the deck (a ride: its ladder's first rung)
  // (trio-div, 2026-12-08: up the floor chute on its own speed, so a shot of 1,000, a flipper's (700 was the pumped line's))
  const r = S.RAMP_T, v = r.chute ? 1000 : 700, w = tanks(r.X[0] - r.t0[0] * 40, r.Y[0] - S.ROOMS[4].y0 - r.t0[1] * 40, r.t0[0] * v, r.t0[1] * v);
  run(w, 6, (q) => q.rail < 0 && q.fl === 1); ok(w.fl === 1 && w.room === 4 && w.g.F.rung === 1 && w.stats.feeds === 1, 'the feed line before the separation is armed: up the right side and out of the riser onto the deck (a ladder rung)'); }
// THE FEED CHUTE and THE RISER KICKER (trio-div, 2026-12-08, Space Cadet's division): the way up's foot is a floor chute up the
// right wall, ridden on the ball's own speed, to a kicker at the riser's foot that holds the ball and fires it up the riser.
// (Each nulled in trio-div's tools/chute-null.js: the hold taken away, the pumped line put back, the walls taken away)
if (S.RAMP_T.chute) {
  const r = S.RAMP_T, y4 = S.ROOMS[4].y0, shoot = (v) => tanks(r.X[0] - r.t0[0] * 40, r.Y[0] - y4 - r.t0[1] * 40, r.t0[0] * v, r.t0[1] * v);
  { const w = shoot(1000); let inCup = 0, z = 0, cup = false; run(w, 6, (q) => { if (q.rail === r.id && q.feedHold >= 0) { cup = true; inCup += 1 / HZ; z = Math.max(z, Math.abs(q.z)); } return q.rail === r.id && q.rs_ > r.kickS + 60; });
    ok(cup && inCup >= 0.3 && Math.abs(inCup - K.KICK_HOLD) < 2.5 / HZ && z < 0.5 && w.rail === r.id && w.rv >= K.R_LIFT - 1, 'the feed chute: a flipper\'s shot (1,000) rolls up it on the floor into the kicker\'s cup, is held there ' + inCup.toFixed(3) + ' s (K.KICK_HOLD ' + K.KICK_HOLD + '; a visible pause, 0.3 s or more), then fired up the riser at ' + w.rv.toFixed(0)); }
  { const w = shoot(450); let cup = false, rode = false; run(w, 4, (q) => { if (q.rail === r.id) rode = true; if (q.rail === r.id && q.feedHold >= 0) cup = true; return rode && q.rail < 0 && q.vy > 0; });
    ok(rode && !cup && w.rail < 0 && w.fl === 0 && w.g.F.rung === 0 && (w.stats.chuteFails || 0) === 1 && w.y > r.Y[0], 'the feed chute: a weak shot (450) rolls up part of the way and back out of its mouth onto the floor (no rung, no kick)'); }
  { // nothing gets into the chute but through its mouth: balls dropped on the floor beside it, both sides (seeded), none is ever
    // inside its walls while free (its centre within 14 of the line, from where the side rails end to the cup)
    let seed = 7, n = 0, inside = 0; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
    const near = (x, y) => { let b = 1e9; for (let i = 0; i < r.n; i++) { if (r.S[i] < 30 || r.S[i] > r.kickS) continue; b = Math.min(b, Math.hypot(r.X[i] - x, r.Y[i] - y)); } return b; };
    for (let k = 0; k < 400 && n < 80; k++) { const sv = 30 + rnd() * (r.kickS - 30), p = S.railPos(r, sv), q = S.railPos(r, sv + 1), dx = q[0] - p[0], dy = q[1] - p[1], dl = Math.hypot(dx, dy) || 1, side = rnd() < 0.5 ? 1 : -1, off = 44 + rnd() * 40;
      const x = p[0] + dy / dl * off * side, y = p[1] - dx / dl * off * side; if (x < 60 || x > 545 || !S.SEG.every((g) => { if (g[7] === 1) return true; const ex = g[2] - g[0], ey = g[3] - g[1], l2 = ex * ex + ey * ey || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * ex + (y - g[1]) * ey) / l2)); return Math.hypot(x - g[0] - t * ex, y - g[1] - t * ey) > K.R + g[6] + 1; })) continue;
      n++; const w = tanks(x, y - y4, (rnd() - 0.5) * 1200, (rnd() - 0.5) * 1200); run(w, 3, (q) => { if (q.rail < 0 && q.hold < 0 && q.fl === 0 && near(q.x, q.y) < 14) { inside++; return true; } return false; }); }
    ok(n === 80 && inside === 0, 'the feed chute: ' + n + ' balls thrown about on the floor beside it, none ever inside its walls but by its mouth (' + inside + ')'); }
}
// KICKBACKS BEHIND GATES (trio-div, 2026-12-08): a flap across each outlane (play.js kbGates). From each side: a ball falling
// into the outlane passes it (from 25 over it; the deflector is over that); a ball coming back up the outlane without a kick is stopped by it; the ball its armed kickback
// throws back up goes out through it into the room. mk(x, ly, vx, vy) makes a world in the room with the ball there
const kbChecks = (room, ids, mk, name) => { const y0 = S.ROOMS[room].y0;
  for (const gi of ids) { const G = S.GATES[gi], gy = G.a[1] - y0, cx = (G.a[0] + G.b[0]) / 2, sd = S.KICKS[G.kick].side;
    let low = 0; { const w = mk(cx, gy - 25, 0, 300); w.g.kick = [0, 0]; run(w, 1.5, (q) => { low = Math.max(low, q.y - y0); return q.y - y0 > gy + 30; }); }
    // (until a kickback fires: in the training centre they are always ready, and the kicked ball is the third part's)
    let high = 1e9; { const w = mk(cx, gy + 45, 0, -900); w.g.kick = [0, 0]; run(w, 0.6, (q) => { if (q.kickT.some((t) => t >= 0)) return true; high = Math.min(high, q.y - y0); return false; }); }
    let out = 1e9, kicked = false; { const w = mk(cx, gy + 60, 0, 250); w.g.kick = [1, 1]; run(w, 1.5, (q) => { if (q.kickT[G.kick] >= 0) kicked = true; if (kicked) out = Math.min(out, q.y - y0); return kicked && q.y - y0 < gy - 20; }); }
    // (out 20 above the gate: in the hall the deflector over the outlane turns the kicked ball across 30-40 above it)
    ok(low > gy + 30 && high >= gy && kicked && out < gy - 20, name + ': the ' + ['left', 'right'][sd] + ' kickback behind its gate (' + gy + ' down): a ball falling in passes it (to ' + low.toFixed(0) + '), one coming back up unkicked stops under it (' + high.toFixed(0) + '), the kicked ball goes out through it (to ' + out.toFixed(0) + ')'); } };
if (S.TNK.kbGates) kbChecks(4, S.TNK.kbGates, (x, ly, vx, vy) => tanks(x, ly, vx, vy), 'the fuel tanks');
if (S.HALL.kbGates) kbChecks(2, S.HALL.kbGates, (x, ly, vx, vy) => at(x, S.ROOMS[2].y0 + ly, vx, vy), 'the sim hall');
if (S.CAP.kbGates && S.CAP.kbGates.length) kbChecks(5, S.CAP.kbGates, (x, ly, vx, vy) => capAt(x, ly, vx, vy), 'the capsule');
// THE CAPSULE's MODEL (trio-div, 2026-12-08): THE D O C K LANES over the thrusters, on the right shoulder: a ball dropped
// through each lane lights it, and the four make the set (the lanes reset); THE BAY's C O 2 LANES on its deck: a ball rolled up
// each lane, on the checklist's kick's line, lights it, and the three give the scrubbers' air (K.CO2_AIR) and reset
if (S.CP.trio) {
  const y5 = S.ROOMS[5].y0, DL = S.LANES.find((q) => q.room === 5 && q.word === 'DOCK'), CL = S.LANES.find((q) => q.room === 5 && q.key === 'co2');
  if (!DL) { const w = capAt(300, 860, 0, 0), r = S.EVA, seen = []; w.g.o2 = 30;      // (VP28: E V A stand up the left lane, a ride a letter)
    for (let i = 0; i < 3; i++) { w.phase = 'play'; w.room = 5; w.fl = 0; w.hold = -1; w.x = r.X[0]; w.y = r.Y[0]; R.enterRail(w, r, 900); run(w, 3, (q) => q.rail !== r.id); seen.push(w.g.C.eva.join('')); }
    ok(seen.join(' ') === '100 110 000' && w.g.C.thrLv === 1 && w.g.o2 > K.O2_MAX - 4, 'E V A: each ride up the left lane lights the next letter (' + seen.join(' ') + '), the third fills the tank (' + w.g.o2.toFixed(0) + ' s) and raises the thrusters'); }
  else { let lit = 0; const w = capAt(300, 860, 0, 0);
    for (let i = 0; i < DL.x.length; i++) { const b = capAt(DL.x[i], DL.y[i] - y5 - 24, 0, 160); b.g = w.g; run(b, 0.5, (q) => q.g.C.dock[i] === 1 || q.g.C.dockSets > 0); if (b.g.C.dock[i] === 1 || b.g.C.dockSets > 0) lit++; }
    ok(lit === DL.x.length && w.g.C.dockSets === 1 && w.g.C.dock.every((v) => !v), 'the capsule\'s D O C K lanes over the thrusters: a ball dropped through each lights it (' + lit + ' of ' + DL.x.length + '), the four make the set and reset (' + w.g.C.dockSets + ')'); }
  if (CL) { let lit = 0, air = 0; const w = capAt(300, 860, 0, 0); w.g.o2 = 30;
    // (each from the first way in, round from straight below, 26 out on the deck and clear of the scrubbers by a ball, rolling at it)
    const bay = S.CAP.bay, onDeck = (x, ly) => { let c = false; for (let i = 0, j = bay.length - 1; i < bay.length; j = i++) { const a = bay[i], q = bay[j]; if ((a[1] > ly) !== (q[1] > ly) && x < (q[0] - a[0]) * (ly - a[1]) / (q[1] - a[1]) + a[0]) c = !c; } return c; };
    const fans = S.FANS.map((k) => S.BUMPERS[k]);
    for (let i = 0; i < CL.x.length; i++) { const rx = CL.x[i], ry = CL.y[i] - y5; let st = null;
      for (let da = 0; da <= 180 && !st; da += 5) for (const sg of [1, -1]) { const a = (90 + sg * da) * Math.PI / 180, x = rx + Math.cos(a) * 26, ly = ry + Math.sin(a) * 26;
        if (onDeck(x, ly) && fans.every((f) => Math.hypot(x - f[0], y5 + ly - f[1]) > f[2] + K.R + 1)) { st = [x, ly, -Math.cos(a) * 200, -Math.sin(a) * 200]; break; } }
      const b = capAt(st[0], st[1], st[2], st[3], 1); b.g = w.g; const a0 = b.g.o2;
      run(b, 0.5, (q) => (q.g.C.co2 || [])[i] === 1 || q.g.C.co2T != null); if ((b.g.C.co2 || [])[i] === 1 || b.g.C.co2T != null) lit++; air = b.g.o2 - a0; }
    // (5 s or more, as well as K.CO2_AIR: a check against the constant alone passed with the constant at 0, the null co2air)
    ok(lit === CL.x.length && air >= 5 && Math.abs(air - K.CO2_AIR) < 1 && (w.g.C.co2 || []).every((v) => !v), 'the capsule bay\'s C O 2 lanes: a ball rolled up each lights it (' + lit + ' of ' + CL.x.length + '), the three give ' + K.CO2_AIR + ' s of air (' + air.toFixed(1) + ', 5 or more) and reset'); }
}
{ // the way in from the engines: up through the hatch at the top of the left inlane
  const w = tanks(300, 500); R.enterRail(w, S.RAMP_E2, 400); run(w, 4, (q) => q.rail < 0 && q.y - S.ROOMS[4].y0 > 820);
  ok(w.rail < 0 && w.room === 4 && w.x > 88 && w.x < 200, 'the way in from the engines: up through the hatch at the top of the left inlane, to the left flipper (' + w.x.toFixed(0) + ')'); }
{ // the bolts: lit in turn; the lit one counts for the round; all three in a round arm both kickbacks
  const w = tanks(300, 500); w.g.kick = [0, 0]; const seen = new Set(); for (let i = 0; i < 3; i++) { w.t = (i + 0.5) * K.BOLT_T; seen.add(S.boltLit(w)); R.boltHit(w, S.boltLit(w)); }
  const v = tanks(300, 500); v.t = 0.5 * K.BOLT_T; R.boltHit(v, (S.boltLit(v) + 1) % 3);
  ok(seen.size === 3 && w.g.kick[0] && w.g.kick[1] && v.g.F.round.every((q) => !q), 'the separation bolts are lit in turn; the three lit ones in a round arm both kickbacks; an unlit one counts nothing'); }
{ // the ring frames: their bank cleared raises the multiplier
  const w = tanks(300, 500); S.BANKS.find((b) => b.key === 'frames').ids.forEach((id) => R.hitDrop(w, id)); ok(w.g.E.multI === 1, 'the ring frames cleared: points 2x'); }
{ // L O X lanes: all three raise the bottles a level
  const w = tanks(300, 500); [0, 1, 2].forEach((i) => R.passLane(w, i, 4)); const p = w.g.points; R.hitBumper(w, S.BOTTLES[0]);
  ok(w.g.F.lvl === 1 && w.g.points - p === S.LVL_PTS[1], 'L O X: all three lanes raise the helium bottles a level'); }

console.log('solid ramps');
// (2026-11-30, the owner on the fuel line: "Balls should not travel over solid object". A ramp lower than a ball on the
// table has solid sides; its mouth still takes a ball anywhere across it; and nowhere is a ramp low without them.)
{ const bad = [];
  // (the plunger's tube runs low in its own walled lane; only its end, over the gym, counts)
  for (const r of S.RAILS) { if (!r.solid || r.X[0] < 0) continue;      // (trio-div: the hall's loading ramp is off the table)
    for (let i = 0; i < r.n; i++) if (r.Z[i] < K.RAMP_CLEAR && r.S[i] > r.lowIn && r.S[i] < r.lowOut && r !== S.TUBE) { bad.push(r.name + '@' + r.S[i].toFixed(0)); break; } }
  // (the capsule's orbit since 2026-12-05 is a trough sunk in the floor and a ride under the window's glass, walled by curbs: no
  // longer a ramp over the table)
  // (lacerta-div: the four models' counts together: 11 today; the gym's division takes two off (the tube walled, the track a
  // chute), the pad's fuel line one (pad-div: a chute on the floor, walled on the floor), and trio-div the tanks' feed line
  // (a floor chute to a kicker), the hall's loop (the G-lane) and its loading ramp (off the table), and the capsule's
  // docking ramp (the docking port). Four are left on the table)
  // (the capsule rebuild: the raised channel, the left orbit, a ride walled by the padding and the bolster: one more)
  // (capsule option B: the EVA ramp, two-way, from the upper flipper onto the hull: one more)
  ok(bad.length === 0 && S.RAILS.filter((r) => r.solid && r.X[0] >= 0).length === (S.DOCKR ? 11 : 10) + (S.ORBL ? 1 : 0) + (S.CHAN ? 1 : 0) - (DIV ? 2 : 0) - 1 - (S.RAMP_T.chute ? 1 : 0) - (S.LOOP.chute ? 1 : 0) - (S.LOAD.X[0] < 0 ? 1 : 0) + (S.CAPB ? 1 : 0), (DIV ? '(gym-div: the running track a chute on the floor, the plunger\'s tube walled) ' : '') + 'every ramp (the climbing ramp, the LOX line, the capsule\'s life support ramp and the simulator\'s; the pad\'s fuel line (pad-div), the tanks\' feed line, the hall\'s loop and load and the capsule\'s docking ramp (trio-div) are floor chutes or gone; the hoist, its feed, the lines under the floors and the capsule\'s orbit are lifts) is ' + K.RAMP_CLEAR + ' over the table except at its walled ends' + (bad.length ? ' (low: ' + bad.join(', ') + ')' : '')); }
// a ball thrown at a ramp's low end, square to it, from each side that has room: it comes back, never through
const sideOf = (r, sv) => { const p = S.railPos(r, sv), q = S.railPos(r, sv + 3), a = S.railPos(r, sv - 3), tx = q[0] - a[0], ty = q[1] - a[1], l = Math.hypot(tx, ty); return { p, nx: ty / l, ny: -tx / l }; };
const clearAt = (x, y, rid) => S.SEG.every((g) => { if (g[5] === -2) return true; const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2)); return Math.hypot(x - g[0] - t * dx, y - g[1] - t * dy) > K.R + g[6] + 2; })
  && S.CIRC.every((c) => Math.hypot(x - c[0], y - c[1]) > K.R + c[2] + 2);
for (const [r, mk] of [[S.RAMPS_R[0], (x, y) => engines(x, y - S.ROOMS[3].y0)], [S.LOAD, (x, y) => at(x, y)], [S.RAMP_G, (x, y) => at(x, y)]].filter(([r]) => r.X[0] >= 0)) {
  const sv = (r.skirtIn + r.lowIn) / 2, { p, nx, ny } = sideOf(r, sv); let tried = 0, through = 0;
  for (const sd of [1, -1]) {
    const d0 = (r.sideW || r.skirtW) + K.R + 10, x = p[0] + nx * sd * d0, y = p[1] + ny * sd * d0; if (!clearAt(x, y)) continue;
    tried++; const w = mk(x, y); w.vx = -nx * sd * 380; w.vy = -ny * sd * 380; let minOff = 1e9;
    for (let i = 0; i < HZ * 0.3 && w.phase === 'play' && w.rail < 0; i++) { S.stepOnce(w); minOff = Math.min(minOff, ((w.x - p[0]) * nx + (w.y - p[1]) * ny) * sd); }
    if (minOff < r.skirtW + K.R - 4) through++;
  }
  ok(tried > 0 && through === 0, 'a ball thrown at ' + r.name + '\'s low end, square to it, comes back off its side (' + tried + ' side' + (tried === 1 ? '' : 's') + ')');
}
// the fuel line's mouth (no door) still takes a ball rolling up into it, across the part of it a ball fits (its side rails' edge to edge)
{ const r = S.RAMP_F, nx = r.t0[1], ny = -r.t0[0], half = r.mouth - K.R - 3; let rode = 0;
  for (const off of [-half, 0, half]) { const x = r.X[0] - r.t0[0] * 24 + nx * off, y = r.Y[0] - r.t0[1] * 24 + ny * off, w = engines(x, y - S.ROOMS[3].y0); w.vx = r.t0[0] * 600; w.vy = r.t0[1] * 600;
    run(w, 0.2, (q) => q.rail >= 0); if (w.rail === r.id) rode++; }
  ok(rode === 3, 'the fuel line\'s mouth takes a ball rolling into it on the middle and at either side (' + rode + ' of 3)'); }

console.log('the capsule: the scrubbers\' corner (2026-12-06, pass 2)');
// a ball kicked up into the corner over the lower scrubber, against the right wall, gets out: 2000 drops round it (a fixed seed,
// any way at up to 700), none stays within 60 of (520, 360) on the bay's deck 6 s at a stretch (at 536, 452 the lower
// scrubber closed that corner: 8 of 4000 such drops stayed over 6 s, the longest 7.3 s)
{ let sd = 11, worst = 0; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; }, y5 = S.ROOMS[5].y0, fans = S.FANS.map((i) => S.BUMPERS[i]);
  for (let n = 0; n < 2000; n++) { let x, ly; do { x = 480 + rnd() * 76; ly = 290 + rnd() * 140; } while (fans.some((b) => Math.hypot(b[0] - x, b[1] - y5 - ly) < b[2] + 17));
    const a = rnd() * Math.PI * 2, v = rnd() * 700, w = capAt(x, ly, Math.cos(a) * v, Math.sin(a) * v, 1); let st = 0;
    for (let i = 0; i < HZ * 8; i++) { S.stepOnce(w); if (w.phase !== 'play' || w.rail >= 0 || w.hold >= 0) break; const near = w.fl === 1 && Math.hypot(w.x - 520, w.y - y5 - 360) < 60 && !(S.CAPB && w.onFlip); st = near ? st + 1 / HZ : 0; worst = Math.max(worst, st); } }      // (option B round 4: a ball resting on the glove is its cradle, the player's shot)
  ok(worst < 6, 'no ball circles in the scrubbers\' corner: the longest of 2000 drops ' + worst.toFixed(1) + ' s (under 6)'); }

// THE DOCKING PORT (trio-div, 2026-12-08: the capsule's model, in place of the docking ramp): a ball rolled into the hole at
// the ramp's old mouth on the right flipper's line, slower than its catch speed, is held there a visible moment, scores what
// the ramp's ride gave, and is fired out of the stowage lane up the left orbit, going up on the floor, and on over the top;
// one faster than the catch speed rolls over it
if (S.DPORT >= 0) {
  console.log('the capsule: the docking port (trio-div)');
  const P = S.SAUCERS[S.DPORT], y5 = S.ROOMS[5].y0, RF = S.FL.find((f) => f.room === 5 && f.side === 'R'), D = S.CP.trio.dport;
  const dx = RF.px - P.x, dy = RF.py - P.y, dl = Math.hypot(dx, dy), ux = dx / dl, uy = dy / dl;
  const shoot = (v) => capAt(P.x + ux * 60, P.y - y5 + uy * 60, -ux * v, -uy * v);
  const w = shoot(0.75 * D.vmax), pts = w.g.points; let held = 0, caught = false, out = null, top = false;
  // (the capsule rebuild: the kicker fires it onto the raised channel at its throat (ORBL.kickS), going up; it leaves the channel's top
  // end on the nose's floor, going right toward the D O C K lanes)
  const OL = S.ORBL; let rode = null;
  run(w, 5, (q) => { if (q.hold === S.DPORT) { caught = true; held += 1 / HZ; } else if (OL && caught && rode == null && q.rail === OL.id) rode = { s: q.rs_, v: q.rv }; else if (caught && !out && q.rail < 0) out = { x: q.x, ly: q.y - y5, vx: q.vx, vy: q.vy, fl: q.fl }; if (out && q.y - y5 < 125) top = true; return top; });
  const scored = w.stats.E.dramps === 1 && w.g.points - pts >= K.DRAMP_PTS;
  ok(caught && held >= 0.3 && scored && out && (OL ? rode && Math.abs(rode.s - OL.kickS) < 20 && rode.v > 0 && out.ly < 60 && out.vx > 0 : out.x < 110 && out.vy < 0) && out.fl === 0 && top, 'the docking port: a ball rolled into it on the right flipper\'s line is held ' + held.toFixed(2) + ' s (0.3 or more), scores ' + K.DRAMP_PTS + ', and is fired ' + (OL ? 'up the raised channel from its throat (' + (rode ? rode.s.toFixed(0) + ' of ' + OL.L.toFixed(0) : 'never') + '), out of its top' : 'out of the stowage lane up the left orbit') + (out ? ' (' + out.x.toFixed(0) + ', ' + out.ly.toFixed(0) + ')' : '') + ' and on over the top');
  const f = shoot(1.6 * D.vmax); let fc = false; run(f, 0.4, (q) => { if (q.hold === S.DPORT) fc = true; return fc; });
  ok(!fc, 'the docking port: a ball faster than ' + D.vmax + ' rolls over it');
}
// THE RAISED CHANNEL (the capsule rebuild, 2026-12-09, mark 18: the left orbit's channel climbs to 40 on the wall side): a ball
// rolled up its mouth fast rides over the top and leaves its top end toward the D O C K lanes; one too slow rolls back out of its
// mouth onto the floor; a ball rolling into its top end off the nose's floor rides down it and out of its mouth, and one rolling
// away from the top end is not taken. Each check's predicate is also tried on the other case, which must fail it (its null)
if (S.ORBL) {
  console.log('the capsule: the raised channel (the rebuild)');
  const OL = S.ORBL, y5 = S.ROOMS[5].y0, t0 = OL.t0, e = OL.n - 1, t1 = OL.t1;
  const ride = (w, secs) => { let on = false, maxZ = 0, out = null;
    run(w, secs, (q) => { if (q.rail === OL.id) { on = true; maxZ = Math.max(maxZ, S.railPos(OL, q.rs_)[2]); } else if (on && q.rail < 0) { out = { x: q.x, ly: q.y - y5, vx: q.vx, vy: q.vy }; return true; } return false; });
    return { on, maxZ, out }; };
  const into = (v) => ride(capAt(OL.X[0] - t0[0] * 10, OL.Y[0] - y5 - t0[1] * 10, t0[0] * v, t0[1] * v), 4);
  const over = (r) => r.on && r.maxZ >= K.RAMP_CLEAR && !!r.out && r.out.ly < 70 && r.out.vx > 0;
  const back = (r) => r.on && !!r.out && r.out.ly > 300 && r.out.vy > 0;
  const fast = into(900), slow = into(480);
  ok(over(fast) && !over(slow), 'the raised channel: a ball rolled up its mouth at 900 rides over the top (' + fast.maxZ.toFixed(1) + ' high) and leaves its top end going right' + (fast.out ? ' (at ' + fast.out.x.toFixed(0) + ', ' + fast.out.ly.toFixed(0) + ')' : ' (never left it)') + '; one at 480 does not');
  ok(back(slow) && !back(fast), 'the raised channel: a ball rolled up it at 480 rolls back out of its mouth onto the floor' + (slow.out ? ' (at ' + slow.out.x.toFixed(0) + ', ' + slow.out.ly.toFixed(0) + ', up to ' + slow.maxZ.toFixed(1) + ')' : '') + '; one at 900 does not');
  const ex = OL.X[e] + t1[0] * 30, ey = OL.Y[e] + t1[1] * 30;
  const down = ride(capAt(ex, ey - y5, -t1[0] * 300, -t1[1] * 300), 4), away = ride(capAt(ex, ey - y5, t1[0] * 300, t1[1] * 300), 1);
  ok(back(down) && !away.on, 'the raised channel: a ball rolling into its top end off the nose\'s floor rides down it and out of its mouth' + (down.out ? ' (at ' + down.out.x.toFixed(0) + ', ' + down.out.ly.toFixed(0) + ')' : ' (' + (down.on ? 'never left it' : 'never taken') + ')') + '; one rolling away from it is not taken' + (away.on ? ' (it was)' : ''));
}
if (S.DOCKR || S.DPORT < 0) console.log('the capsule: the docking ramp (model B, pass 3)');
// MODEL B (2026-12-06): a ball rolled into the docking ramp's mouth on its line rides it, scores, and drops off its lip into the
// left orbit going up, over the top to the D O C K lanes; it is lit while a kickback is down ('kick'), the thrusters under 5x
// ('level'), and never with both kickbacks armed
{ const r = S.DOCKR, y5 = S.ROOMS[5].y0;
  let rode = false, off = null, top = false;
  if (r) { const w = capAt(r.X[0] - r.t0[0] * 30, r.Y[0] - y5 - r.t0[1] * 30, r.t0[0] * 900, r.t0[1] * 900); const pts = w.g.points;
    run(w, 4, (q) => { if (q.rail === r.id) rode = true; if (rode && !off && q.rail < 0) off = { x: q.x, ly: q.y - y5, vy: q.vy, z: q.z, fl: q.fl }; if (off && q.y - y5 < 125) top = true; return top; });
    rode = rode && w.stats.E.dramps === 1 && w.g.points - pts >= K.DRAMP_PTS; }
  // (pass 5: the chute LANDS (CP.dramp.land): it leaves the ball on the floor at its end, in the left orbit's channel over the
  // fork, going up, under its end flap; B's dropped it off a lip over the channel at x under 100)
  const land = S.CP.dramp && S.CP.dramp.land, offOk = off && (land ? off.x < 140 && off.ly < 240 : off.x < 100 && off.ly < 330);
  if (S.DPORT < 0) ok(r && rode && offOk && off.vy < 0 && off.fl === 0 && top, 'the docking ramp: a ball up its mouth rides it, scores ' + K.DRAMP_PTS + (land ? ', comes down onto the floor at its end in the left orbit going up' : ', drops off its lip into the left orbit going up') + (off ? ' (' + off.x.toFixed(0) + ', ' + off.ly.toFixed(0) + ')' : '') + ' and goes on over the top');
  const w = capAt(300, 860, 0, 0), was = K.DOCK_WIN, lit = [];
  w.g.kick = [1, 1]; lit.push(S.dockLit ? S.dockLit(w) : null); w.g.kick = [0, 1]; lit.push(S.dockLit ? S.dockLit(w) : null);
  K.DOCK_WIN = 'level'; w.g.C.thrLv = 0; lit.push(S.dockLit ? S.dockLit(w) : null); w.g.C.thrLv = 3; lit.push(S.dockLit ? S.dockLit(w) : null); K.DOCK_WIN = was;
  ok(lit.join() === 'false,true,true,false', 'the docking ' + (S.DPORT >= 0 ? 'port' : 'ramp') + ' is lit while a kickback is down (kick) and the thrusters are under 5x (level), not with both kickbacks armed (' + lit.join() + ')'); }

console.log('the capsule: one chute and the window as a dip (pass 5, deeper in pass 6)');
if (S.CP.dramp && S.CP.dramp.land && (S.DOCKR || S.DPORT >= 0)) {      // (trio-div: with the docking port, the orbit's lane is all the same)
  // the chute's end flap lets the ball out and keeps a ball coming DOWN the left orbit out: 60 balls dropped in the channel
  // over the fork going down (any way down at up to 400) all go down the orbit's lane past the stowage guide's top (x under 100,
  // ly over 340) without riding the chute
  // (only where a ball can be: inside the padding (CAP.pad's line) and clear of every wall and post by a ball; a ball sent
  // down may bounce back up and go over the top to the lanes, which is a clear way too)
  const y5 = S.ROOMS[5].y0, r = S.DOCKR, pad = S.CAP.pad; let sd = 5, lane = 0, top = 0, rode = 0, n = 0; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const padX = (ly) => { for (let i = 1; i < pad.length; i++) { const a = pad[i - 1], b = pad[i]; if ((a[1] - ly) * (b[1] - ly) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (ly - a[1]) / (b[1] - a[1]); } return 40; };
  const dseg = (x, y, q) => { const dx = q[2] - q[0], dy = q[3] - q[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / L2)); return Math.hypot(x - q[0] - t * dx, y - q[1] - t * dy); };
  const segs = S.SEG.filter((q) => (q[7] == null || q[7] <= 0) && Math.min(q[1], q[3]) < y5 + 400 && Math.max(q[1], q[3]) > y5 - 10), circs = S.CIRC.filter((c) => c[1] > y5 - 10 && c[1] < y5 + 400);
  const okAt = (x, ly) => x > padX(ly) + K.R + 3 && segs.every((q) => dseg(x, y5 + ly, q) > K.R + (q[6] || 0) + 1) && circs.every((c) => Math.hypot(x - c[0], y5 + ly - c[1]) > K.R + c[2] + 1);
  while (n < 60) { const x = 55 + rnd() * 40, ly = 90 + rnd() * 110, a = Math.PI * (0.15 + 0.7 * rnd()), v = rnd() * 400; if (!okAt(x, ly)) continue; n++;
    const w = capAt(x, ly, Math.cos(a) * v, Math.sin(a) * v); let k = 0;
    run(w, 5, (q) => { if (r && q.rail === r.id) { rode++; return true; } if (q.rail < 0 && q.y - y5 > 340 && q.x < 100) { k = 1; return true; } if (q.y - y5 < 50 && q.x > 214) { k = 2; return true; } return false; }); if (k === 1) lane++; if (k === 2) top++; }
  ok(lane + top === n && rode === 0 && lane >= n * 0.6, 'a ball coming down the left orbit has a clear way: down its lane past the chute\'s end (' + lane + ') or back over the top (' + top + '), of ' + n + '; none rides the chute (' + rode + ')');
}
if (S.DIP) {
  const y5 = S.ROOMS[5].y0, [cx, cy, cr] = S.CP.window;
  // the dip is only the capsule's window: no pull outside its circle, none on another floor, none in another room; and (pass 6,
  // the owner: "make the dip deeper") its floor is 20 deep or more at its deepest, near its upper rim
  const deepest = Math.max(...Array.from(S.DIP.F));
  ok(!S.DIP.inside(cx + cr + K.R + 1, cy) && S.DIP.depth(cx, cy - cr - 1) === 0 && S.DIP.depth(cx, cy) > 5 && deepest >= 20, 'the dip is in the capsule\'s window only: ' + S.DIP.depth(cx, cy).toFixed(1) + ' deep at its middle, ' + deepest.toFixed(1) + ' at its deepest (20 or more), 0 outside');
  // it never traps: 400 balls dropped over all of it (half at rest, half slow), none rests in it and none stays 6 s
  { let sd = 3, rests = 0, worst = 0, n = 0; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
    const posts = S.CIRC.filter((c) => c[1] > y5 && c[1] < y5 + 1000 && Math.hypot(c[0] - cx, c[1] - y5 - cy) < cr + 20);
    while (n < 400) { const a = rnd() * 6.2832, rr = Math.sqrt(rnd()) * cr, x = cx + Math.cos(a) * rr, ly = cy + Math.sin(a) * rr; if (posts.some((c) => Math.hypot(x - c[0], y5 + ly - c[1]) < K.R + c[2] + 1)) continue; n++;
      const va = rnd() * 6.2832, v = n % 2 ? 0 : rnd() * 80, w = capAt(x, ly, Math.cos(va) * v, Math.sin(va) * v); let st = 0, stay = 0;
      for (let i = 0; i < HZ * 8; i++) { S.stepOnce(w); if (w.phase !== 'play' || w.rail >= 0 || w.hold >= 0 || Math.hypot(w.x - cx, w.y - y5 - cy) >= cr) break; stay += 1 / HZ; st = Math.hypot(w.vx, w.vy) < 3 ? st + 1 / HZ : 0; if (st >= 1) { rests++; break; } }
      worst = Math.max(worst, stay); }
    ok(rests === 0 && worst < 6, 'the dip never traps a ball: 400 dropped over it, none rests, the longest stay ' + worst.toFixed(1) + ' s (under 6)'); }
  // it is real: a ball rolled up into it from its lower rim (on x 340, between the star trackers) runs down into it, so it crosses
  // the middle faster than the same ball on a flat floor (the dip's pull off: DIP.k 0); and climbing out up the steep far wall
  // (from its deepest on that line to near the upper rim, where the ball is 1 deep: pass 6's wall, ly 142 to 124) it loses more
  // speed than the flat floor's ball over that stretch
  let lD = cy, lO = cy; for (let l = cy; l > cy - cr; l--) { if (S.DIP.ball(340, l) > S.DIP.ball(340, lD)) lD = l; if (S.DIP.ball(340, l) >= 1) lO = l; }
  { const throwUp = () => { const w = capAt(340, cy + cr + 15, 0, -760); let vM = null, vD = null, vO = null; run(w, 3, (q) => { const l = q.y - y5, v = Math.hypot(q.vx, q.vy); if (vM == null && l <= cy) vM = v; if (vD == null && l <= lD) vD = v; if (vO == null && l <= lO) { vO = v; return true; } return q.vy > 0 || q.rail >= 0; }); return [vM || 0, vD || 0, vO || 0]; };
    const kk = S.DIP.k, [dM, dD, dO] = throwUp(); S.DIP.k = 0; const [fM, fD, fO] = throwUp(); S.DIP.k = kk;
    ok(dM > fM + 5 && dO > 0 && dD - dO > fD - fO + 5, 'the dip is real: rolled up into it at 760 the ball crosses its middle at ' + dM.toFixed(0) + ' (a flat floor ' + fM.toFixed(0) + '); climbing out of its far side (ly ' + lD + ' to ' + lO + ') it loses ' + (dD - dO).toFixed(0) + ' (flat ' + (fD - fO).toFixed(0) + ')'); }
}


// (pass 7) THE V AT THE FIRST D O C K FIN: the channel's inner wall (CP.top.up) meets the first fin in a V narrower than a ball.
// A ball driven up into it, fast, is pushed out of both and left inside neither: 240 throws from below it at its apex, 700 to
// 2500 a second, and after every step the deepest it lies inside any wall or post there is under 0.05 (before pass 7: 1.8)
if (S.CP.top && S.CP.top.up && S.CP.dock) {
  const y5 = S.ROOMS[5].y0, fx = S.CP.dock.xs[0], ax = fx - S.CP.dock.fin - K.R;
  const segs = S.SEG.filter((s) => s[4] === 0 && !(s[7] >= 1) && Math.min(s[0], s[2]) < fx + 25 && Math.max(s[0], s[2]) > fx - 90 && Math.min(s[1], s[3]) < y5 + 140 && Math.max(s[1], s[3]) > y5 + 20);
  const posts = S.CIRC.filter((c) => c[0] < fx + 25 && c[0] > fx - 90 && c[1] < y5 + 140 && c[1] > y5 + 20);
  const inside = (w) => { let o = 0; for (const s of segs) { const dx = s[2] - s[0], dy = s[3] - s[1], l2 = dx * dx + dy * dy || 1e-9; let t = ((w.x - s[0]) * dx + (w.y - s[1]) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
      o = Math.max(o, K.R + s[6] - Math.hypot(w.x - s[0] - t * dx, w.y - s[1] - t * dy)); }
    for (const c of posts) o = Math.max(o, K.R + c[2] - Math.hypot(w.x - c[0], w.y - c[1])); return o; };
  let worst = 0, at = null, n = 0;
  for (const v of [700, 1300, 1900, 2500]) for (let k = 0; k < 60; k++) {
    const sx = ax - 26 + (k % 10) * 2.8, sly = 104 + Math.floor(k / 10) * 3, tx = ax - 4 + (k % 4) * 2.2, tly = 78 + (k % 5) * 3, d = Math.hypot(tx - sx, tly - sly);
    const w = capAt(sx, sly, v * (tx - sx) / d, v * (tly - sly) / d); n++;
    for (let i = 0; i < 48; i++) { S.stepOnce(w); if (w.phase !== 'play' || w.room !== 5 || w.rail >= 0 || w.hold >= 0) break; const o = inside(w); if (o > worst) { worst = o; at = [v, +w.x.toFixed(1), +(w.y - y5).toFixed(1)]; } } }
  ok(worst < 0.05, 'the V at the first D O C K fin: ' + n + ' balls driven up into it at 700 to 2500, the deepest any is left inside a wall or post ' + worst.toFixed(2) + ' (under 0.05)' + (at ? ' at speed ' + at[0] + ', ' + at[1] + ', ' + at[2] : ''));
}

// (pass 7) ... AND ONLY THERE: the capsule's second look at the walls leaves an ordinary contact alone. 40 balls rolled down its
// inlanes into its flipper houses (a ball along two walls at once), 3 s each with the flippers down, with the second look and
// without it: the same path to the last bit. Only a ball left 0.01 or more inside a wall is pushed out again; a ball a millionth
// inside one is left for the next step, as everywhere else in the game (the first version pushed those too, in about a quarter
// of all steps, and the room played differently)
if (S.CP.dock && K.WALLS_DEEP != null) {
  const keep = K.WALLS_AGAIN; let same = 0, n = 0, moved = 0;
  for (let k = 0; k < 40; k++) {
    const left = k % 2 === 0, x = (left ? 120 : 420) + (k % 10) * 6, ly = 760 + (k % 7) * 6, vx = left ? 60 : -60, vy = 40 + (k % 5) * 30;
    const a = capAt(x, ly, vx, vy), b = capAt(x, ly, vx, vy); n++;
    K.WALLS_AGAIN = 8; for (let i = 0; i < 1440; i++) S.stepOnce(a);
    K.WALLS_AGAIN = 0; for (let i = 0; i < 1440; i++) S.stepOnce(b);
    if (a.x === b.x && a.y === b.y && a.vx === b.vx && a.vy === b.vy) same++;
    if (Math.hypot(a.x - x, a.y - S.ROOMS[5].y0 - ly) > 30) moved++; }
  K.WALLS_AGAIN = keep;
  ok(same === n && moved > n / 2, 'the capsule\'s second look at the walls leaves an ordinary contact alone: ' + same + ' of ' + n + ' balls rolled through its inlanes and flipper houses take the same path to the last bit with it and without it (' + moved + ' of them rolled on)');
}

// (2026-12-08, house-drain) A FLIPPER HOUSE'S FEED IS ONE CURVE. The feed (the guide's last stretch, down onto the resting
// flipper) is built of 24 walls 2.3 long, and a fast ball sinks a unit or so into them in a step, so it overlaps three or four
// at once. Met one by one in their order, the first was often one it touched only at its far end: a corner that is not on the
// curve, whose push points 10-15 degrees (up to 70) off the curve's own face, and a ball coming down into the cradle's corner
// was thrown along the raised flipper and over its tip. Met at its nearest wall only, the ball comes off the curve's face.
// Every house room, both sides: a ball driven at 600 straight into the feed at 4 places on each of its upper 18 walls, 0.4 /
// 0.8 / 1.2 deep after the step's move, wherever it touches the feed alone (more than a ball's radius below the feed's top,
// where the owner's curve's own walls begin); the angle between its way out and the curve's normal where it touches.
// (1234ab2, before the rule: 504 of 528 over 2 degrees, the worst 65.9)
{
  const near = (P, x, y) => { let best = Infinity, n = null; for (let j = 0; j + 1 < P.length; j++) { const [ax, ay] = P[j], [bx, by] = P[j + 1], dx = bx - ax, dy = by - ay; let u = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy); u = Math.max(0, Math.min(1, u)); const qx = ax + u * dx, qy = ay + u * dy, e = Math.hypot(x - qx, y - qy); if (e < best) { best = e; n = [(x - qx) / e, (y - qy) / e]; } } return n; };
  let worst = 0, over = 0, n = 0; const rooms = new Set();
  for (const G of S.GUIDES) {
    if (G.length < 30) continue;      // (thin guides: 3 points)
    const room = S.roomOf(G[0][1]), F = G.slice(G.length - 25); rooms.add(room);
    for (let j = 0; j < 18; j++) for (const u of [0.2, 0.4, 0.6, 0.8]) for (const D of [0.4, 0.8, 1.2]) {
      const [ax, ay] = F[j], [bx, by] = F[j + 1], L = Math.hypot(bx - ax, by - ay), qx = ax + u * (bx - ax), qy = ay + u * (by - ay);
      if (Math.hypot(qx - F[0][0], qy - F[0][1]) < K.R + 1) continue;      // (near the feed's top the ball touches the curve's walls too)
      let nx = -(by - ay) / L, ny = (bx - ax) / L; if (ny > 0) { nx = -nx; ny = -ny; }      // (the face's normal, up off the feed)
      const go = 600 / HZ, m = near(F, qx + nx * (K.R - D), qy + ny * (K.R - D));
      const w = rocketAt(room, qx + nx * (K.R - D + go), 0, -600 * nx, -600 * ny); w.y = w.py = w.ay = qy + ny * (K.R - D + go); w.g.saveUntil = -1; w.fl = 0;
      S.setKeys(w, false, false); S.stepOnce(w);
      const a = Math.abs(Math.atan2(w.vx * m[1] - w.vy * m[0], w.vx * m[0] + w.vy * m[1])) * 180 / Math.PI;
      n++; if (a > 2) over++; worst = Math.max(worst, a);
    }
  }
  ok(n > 0 && over === 0, 'a flipper house\'s feed is one curve: ' + n + ' balls driven into it in rooms ' + [...rooms].join(', ') + ' come off its face, ' + over + ' turned more than 2 degrees (the worst ' + worst.toFixed(2) + ')');
}

// (pass 7) THE DOCKING CHUTE LANDS BEFORE ITS END FLAP: it eases down onto the floor short of its end, so the ball riding out of
// it passes under the flap's bar on the floor, its top no higher than a ball rolling on the floor (30), under a bar 32 high as
// the room's other low flaps (before pass 7 it was still coming down there: its top up to 36.1, the bar 39 high)
if (S.DOCKR && S.CP.dramp && S.CP.dramp.land) {
  const r = S.DOCKR, G = S.GATES.find((g) => g.rail === r.id), ex = (G.a[0] + G.b[0]) / 2, ey = (G.a[1] + G.b[1]) / 2; let top = 0;
  for (let s = r.L - 80; s <= r.L + 1e-9; s += 0.05) { const p = S.railPos(r, s), d = (p[0] - ex) * G.n[0] + (p[1] - ey) * G.n[1]; if (Math.abs(d) < K.R) top = Math.max(top, p[2] + K.R + Math.sqrt(K.R * K.R - d * d)); }
  ok(top <= 30.05 && r.Z[r.n - 1] === 0, 'the docking chute lands before its end flap: the ball\'s top under the flap\'s bar ' + top.toFixed(2) + ' (a ball on the floor: 30; the bar 32 high)');
}

// EVERY OUTLANE'S KICKBACK BRINGS ITS BALL BACK INTO PLAY (2026-12-09, the owner's note 3: "when the ball enters here, the player
// loses the ball even when it enters for the first time", the fuel tanks' right outlane). In every room, both outlanes: a ball
// dropped into the outlane (27 ways: three places across it, three speeds, three slants) at ball start, and just after it has come
// up from the room below by that room's own way up (the launch pad has none: the hall's climb ends the stage, and the pad's first
// ball is held at its plunger, so its second case is that ball; and after liftoff, when it weighs the burn's 1.3, as in the
// tanks). Each must be kicked and come out into the room (its middle 110-490 across), and not be lost, dropped to the room below
// or back down the same outlane before then. Each kick gets its own jitter (w.rs). Before the fix the tanks brought back 11 and 17
// of 108-114 (the 1.3 g ball fell short of the deflector), the pad after liftoff 11, the pool 0 on the left and 49 on the right
// (the rope hatch's lid and the star post; the ball went down the drain chute to the gym). Where they come down is told too: on a
// flipper or an inlane, in the gap between the flippers, or still up in the room 3 s after the kick. (The capsule's 3 s staging
// float, the ball weighing 0.04 just after it comes up, is not in it: a ball dropped in then comes back about half the time, but
// 1 in 160 real arrivals reach an outlane in the float; 'arrive' there drops the ball in once the room's own weight is back.
// fixes/README.md)
// (2026-12-10, the review of fix-notes: a ball the kick drops between the flippers is NOT saved: it drains unless the player
// nudges. Each outlane, each case, on its own: none lost, and at least KB_SAVED of its 27 down on a flipper or an inlane or still
// up in the room; so at most 3 between the flippers. The gym's left kick put 9 there and fails it; aimed, it puts none)
console.log('every outlane\'s kickback brings its ball back into play');
{
  const N = ['gym', 'pool', 'hall', 'pad', 'tanks', 'capsule'];
  const start = (room, seed) => { if (room >= 3) { const w = S.create({ seed, stage: 1 }); S.skipTo(w, room); S.holdBall(w, room); S.setKeys(w, true, false); S.setKeys(w, false, false); return w; }
    const w = S.create({ seed }); w.phase = 'play'; w.g.inPlay = true; w.rail = -1; w.hold = -1; w.room = room; return w; };
  const lifted = (seed) => { const w = start(3, seed); w.t += 10; w.g.drillR[0] = [0, 0, 0]; w.g.igniteAt = w.g.liftAt = w.g.gateRAt[0] = w.t - 9; w.g.igniteNoted = w.g.liftNoted = w.g.gateRNoted[0] = true; return w; };
  const arrive = (room, seed) => { let w;
    if (room === 1) { w = start(0, seed); if (S.CHAN) { w.x = w.px = S.CHAN.X[0]; w.y = w.py = S.CHAN.Y[0]; w.fl = 0; R.enterRail(w, S.ROPE, 300); w.rs_ = S.CHAN.ropeS; } else { w.x = w.px = S.ROPE.X[0]; w.y = w.py = S.ROPE.Y[0]; w.fl = 1; R.enterRail(w, S.ROPE, 300); } }
    else if (room === 2) { w = start(1, seed); w.fl = 1; w.x = w.px = S.RAMP_P.X[0]; w.y = w.py = S.RAMP_P.Y[0]; R.enterRail(w, S.RAMP_P, 420); }
    else if (room === 3) { w = start(2, seed); S.nextStage(w); S.setKeys(w, true, false); S.setKeys(w, false, false); return w; }
    else if (room === 4) { w = start(3, seed); S.skipTo(w, 4); const r = S.RAMP_E; w.x = w.px = r.X[0] - r.t0[0] * 50; w.y = w.py = r.Y[0] - r.t0[1] * 50; w.vx = r.t0[0] * 900; w.vy = r.t0[1] * 900; }
    else { w = start(4, seed); w.g.drillR[1] = [0, 0, 0]; w.g.gateRAt[1] = 0; w.g.gateRNoted[1] = true; R.enterRail(w, S.RAMP_T, 700); w.x = S.RAMP_T.X[0]; w.y = S.RAMP_T.Y[0]; }
    if (!run(w, 12, (q) => q.room === room && q.rail < 0 && q.hold < 0)) return null;
    run(w, room === 5 ? 0.1 + K.FLOAT_T + K.UPPER_RAMP : 0.1); return w.room === room && w.phase === 'play' ? w : null; };
  // one ball into outlane `side` of w0's room: what became of it
  const drop = (w0, side, d, idx) => {
    const w = S.clone(w0), room = w.room, y0 = S.ROOMS[room].y0, Q = S.KICKS.find((q) => q.room === room && q.side === side), sg = side ? -1 : 1;
    w.rs = ((idx + 1) * 2654435761) >>> 0 || 1; w.phase = 'play'; w.rail = -1; w.hold = -1; w.fl = 0; w.at = w.t; w.g.saveUntil = w.g.gymSaveUntil = w.g.climbSaveUntil = -1;
    w.x = w.px = w.ax = (Q.x0 + Q.x1) / 2 + sg * d[0]; w.y = w.py = w.ay = y0 + 760; w.vx = sg * d[1]; w.vy = d[2];
    const k0 = w.stats.kicks || 0, t0 = w.stats.tkOuts || 0; let tk = -1, out = false;
    for (let i = 0; i < HZ * 7; i++) {
      S.stepOnce(w);
      if (tk < 0 && (w.stats.kicks || 0) > k0) tk = w.t;
      if ((w.stats.tkOuts || 0) > t0 || w.phase !== 'play' || w.room !== room) return tk < 0 ? 'never kicked' : out ? 'lost after it came out' : 'fell back';
      if (tk < 0) continue;
      if (!out) { if (w.x > 110 && w.x < 490) out = true; else if ((w.stats.kicks || 0) > k0 + 1) return 'fell back'; else if (w.t - tk > 3) return 'never out'; continue; }
      if (w.t - tk > 3 || w.hold >= 0 || w.rail >= 0) return 'in play';
      if (w.y - y0 > 840 && w.vy > 0 && w.fl === 0) { const O = S.KICKS.find((q) => q.room === room && w.x > q.x0 && w.x < q.x1); return O ? (O.side === side ? 'same outlane' : 'other outlane') : w.x > 255 && w.x < 345 ? 'gap' : 'flipper'; }
    }
    return tk < 0 ? 'never kicked' : 'in play';
  };
  const D = []; for (const dx of [-6, 0, 6]) for (const vy of [80, 400, 800]) for (const vx of [-60, 0, 60]) D.push([dx, vx, vy]);
  const cases = []; for (let r = 0; r < 6; r++) { cases.push([r, 'at ball start', (s) => start(r, s)]); if (r > 0) cases.push([r, r === 3 ? 'after the hall (the next stage\'s new ball)' : 'after coming up', (s) => arrive(r, s)]); if (r === 3) cases.push([r, 'after liftoff', lifted]); }
  cases.forEach(([room, when, make], ci) => {
    const T = { back: 0, n: 0, flipper: 0, gap: 0, inPlay: 0, bad: [], side: [{ saved: 0, n: 0 }, { saved: 0, n: 0 }] }; let made = true;
    for (const side of [0, 1]) { let w0 = null; try { w0 = make(5 + side); } catch (e) { w0 = null; } if (!w0) { made = false; continue; }
      // (each case its own jitter: the same 27 balls into the same room at ball start and after coming up would otherwise be
      // kicked identically, and two rows of the same numbers say nothing about the second)
      D.forEach((d, i) => { let res; try { res = drop(w0, side, d, ci * 1000 + side * 100 + i); } catch (e) { res = 'threw'; }
        T.n++; if (res === 'flipper' || res === 'gap' || res === 'in play' || res === 'other outlane') T.back++; else T.bad.push(['L', 'R'][side] + ':' + res);
        T.side[side].n++; if (res === 'flipper' || res === 'in play' || res === 'other outlane') T.side[side].saved++;
        if (res === 'flipper') T.flipper++; else if (res === 'gap') T.gap++; else if (res === 'in play') T.inPlay++; }); }
    const tally = {}; T.bad.forEach((b) => { tally[b] = (tally[b] || 0) + 1; });
    const KB_SAVED = 24, sv = T.side.map((q) => q.saved + ' of ' + q.n).join(' left, ') + ' right';
    ok(made && T.n === 2 * D.length && T.back === T.n && T.side.every((q) => q.saved >= KB_SAVED), N[room] + ', ' + when + ': saved ' + sv + ' (at least ' + KB_SAVED + ' each; ' + T.flipper + ' come down on a flipper or an inlane, ' + T.inPlay + ' still up in the room, ' + T.gap + ' between the flippers, ' + (T.n - T.back) + ' lost)' + (T.bad.length ? '; NOT: ' + JSON.stringify(tally) : '') + (made ? '' : '; the room\'s ball could not be made'));
  });
}

console.log('trapdoors');
{ // THE TRAPDOORS (2026-12-10, the owner's note 2: a second outlane ball "disappears ... nothing is physically different there").
  // In every room, each side, eight balls down the outlane (sideways -15 to +20): with its kickback lit, each rolls over the shut
  // trapdoor and is kicked; with it used, each drops through the open trapdoor, SEEN: taken with its middle over the hole, and
  // all the way under the floor (its top under it) before it is gone, never through the floor round the hole on the way (where
  // its body crosses the floor, that circle lies inside the hole); then it goes where that room's drain sends a ball: the tank's
  // falls into the gym, the gym's and the rocket's are lost. The trapdoor stands open while its kickback is used, and a kickback
  // lit again shuts it. The hall's kickbacks are always lit: its trapdoors never open, and two balls in a row are both kicked.
  const TR = S.TRAPS || [], KEY = ['kickG', 'tkick', 'hkick', 'kick', 'kick', 'kick'], OFF = !K.TRAPDOOR || !S.trapOpen;
  let n = 0, over = 0, through = 0, seen = 0, where = 0, shut = 0, hall = 0, nh = 0; const bad = [];
  S.KICKS.forEach((Q, k) => {
    const room = Q.room, y0 = S.ROOMS[room].y0, T = TR[k], key = KEY[room], x = (Q.x0 + Q.x1) / 2, nm = ['gym', 'tank', 'hall', 'pad', 'tanks', 'capsule', 'HQ'][room] + (Q.side ? ' R' : ' L');
    for (let seed = 1; seed <= 8; seed++) {
      const vx = (seed % 8 - 3) * 5;
      if (!key) { // the hall: two balls in a row down its outlane, both kicked, the trapdoor never open
        nh++; let kicked = 0, opened = false;
        for (let b = 0; b < 2; b++) { const w = at(x, y0 + 780, vx, 120, seed + 10 * b); if (b) w.kickT = w.kickT && w.kickT.map(() => -9); run(w, 3, (q) => { if (!OFF && S.trapOpen(q, k)) opened = true; return q.stats.kicks > 0 || q.phase !== 'play'; }); if (w.stats.kicks && !w.stats.trapDrops) kicked++; }
        if (kicked === 2 && !opened && T) hall++; else bad.push(nm + ' kicked ' + kicked + (opened ? ' opened' : ''));
        continue;
      }
      n++;
      { const w = at(x, y0 + 780, vx, 120, seed); w.g[key] = [1, 1]; run(w, 3, (q) => q.stats.kicks > 0 || q.phase !== 'play'); if (w.stats.kicks && !w.stats.trapDrops) over++; else bad.push(nm + ' lit: not kicked'); }
      const w = at(x, y0 + 780, vx, 120, seed); w.g[key] = [1, 1]; w.g[key][Q.side] = 0;
      let taken = false, inHole = true, minZ = 0, openAt = false;
      run(w, 5, (q) => {
        if (T && q.trap === k) {
          if (!taken) { taken = true; openAt = !OFF && S.trapOpen(q, k); if (q.x < T.x0 || q.x > T.x1 || q.y < T.y0 || q.y > T.y1) inHole = false; }
          const zc = (q.z || 0) + K.R, rf = zc < K.R ? Math.sqrt(Math.max(0, K.R * K.R - zc * zc)) : 0;      // (its body's circle where it crosses the floor)
          if (zc < K.R && (q.x - rf < T.x0 - 0.5 || q.x + rf > T.x1 + 0.5 || q.y - rf < T.y0 - 0.5 || q.y + rf > T.y1 + 0.5)) inHole = false;
          minZ = Math.min(minZ, q.z || 0);
        }
        return q.phase !== 'play' || (T && T.below >= 0 && q.room === T.below && q.rail < 0 && q.trap < 0);      // (out of the pipe under the floor)
      });
      if (taken && w.stats.trapDrops === 1 && !w.stats.kicks) through++; else bad.push(nm + ' used: ' + (taken ? 'taken' : 'not taken') + ', kicks ' + (w.stats.kicks || 0));
      if (taken && inHole && minZ <= -2 * K.R) seen++; else if (taken) bad.push(nm + ' unseen (in hole ' + inHole + ', down to ' + minZ.toFixed(1) + ')');
      const fell = T && T.below >= 0 ? w.phase === 'play' && w.room === T.below && w.stats.trapFalls === 1 : w.phase === 'drain' && w.g.balls === K.BALLS - 1;
      if (taken && fell) where++; else if (taken) bad.push(nm + ' went to room ' + w.room + ' ' + w.phase);
      w.g[key][Q.side] = 1; if (openAt && !S.trapOpen(w, k)) shut++;
    }
  });
  const nT = 8 * S.KICKS.filter((Q) => KEY[Q.room]).length, nK = 8 * S.KICKS.filter((Q) => !KEY[Q.room]).length;      // (the hall's and the HQ's always kick)
  ok(nT === (KEY[2] ? 96 : 80) && n === nT && over === n && through === n && seen === n && where === n && shut === n && nh === nK && hall === nh,
    'the trapdoors: lit, every outlane ball rolls over the shut trapdoor and is kicked (' + over + ' of ' + n + '); used, every one drops through the open trapdoor (' + through + '), seen over the hole and all the way under the floor (' + seen + '), and goes where its room\'s drain sends a ball (' + where + '); relit, it shuts (' + shut + '); the hall\'s and the HQ\'s never open, two balls in a row kicked (' + hall + ' of ' + nh + ')' + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''));
}

{ // ROUND THE TRAPDOORS, nothing stuck: balls dropped all round each trapdoor (in its outlane from 80 above the hole to 40 below,
  // wherever a ball stands clear of every wall and post on the floor; seeded, any way at up to 500), half with its kickback lit
  // (the trapdoor shut), half used (open): every one leaves within 8 s (taken through the trapdoor, kicked back into the room,
  // or out of the lane), none nudged as stuck, and none taken through a SHUT trapdoor
  const TR = S.TRAPS || [], KEY = ['kickG', 'tkick', 'hkick', 'kick', 'kick', 'kick'];
  const clear = (x, y) => S.SEG.every((g) => { if (g[7] === 1) return true; const dx = g[2] - g[0], dy = g[3] - g[1], l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - g[0]) * dx + (y - g[1]) * dy) / l2)); return Math.hypot(x - g[0] - t * dx, y - g[1] - t * dy) > K.R + (g[6] || 0) + 1; })
    && S.CIRC.every((c) => c[5] === 1 || Math.hypot(x - c[0], y - c[1]) > K.R + c[2] + 1);
  let seed = 11; const rnd = () => ((seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296);
  let n = 0, left = 0, nudge = 0, shutTaken = 0, taken = 0, nOpen = 0; const bad = [];
  S.KICKS.forEach((Q, k) => {
    const T = TR[k], key = KEY[Q.room], nm = ['gym', 'tank', 'hall', 'pad', 'tanks', 'capsule', 'HQ'][Q.room] + (Q.side ? ' R' : ' L');
    if (!T) { bad.push(nm + ': no trapdoor'); return; }
    for (let i = 0, m = 0; i < 2000 && m < 24; i++) {
      const x = Q.x0 + rnd() * (Q.x1 - Q.x0), y = T.y0 - 80 + rnd() * (T.y1 - T.y0 + 120); if (!clear(x, y)) continue;
      const a = rnd() * 2 * Math.PI, v = rnd() * 500, open = key && (m & 1); m++; n++;
      const w = at(x, y, Math.cos(a) * v, Math.sin(a) * v, 100 + i); if (key) { w.g[key] = [1, 1]; if (open) { w.g[key][Q.side] = 0; nOpen++; } }
      let gone = false, inTrap = false;
      // (taken through the trapdoor, it has left once it is out of the hole and the pipe under the floor: lost, or let out below)
      run(w, 8, (q) => { if (q.trap >= 0) inTrap = true; gone = q.trap < 0 && q.rail < 0 && (inTrap || q.stats.kicks > 0 || q.room !== Q.room || Math.abs(q.y - T.cy) > 160 || Math.abs(q.x - T.cx) > 90); return gone; });
      if (gone || w.phase !== 'play') left++; else bad.push(nm + ' at ' + Math.round(x) + ',' + Math.round(y) + (open ? ' open' : ' shut') + ': still there');
      nudge += w.stats.nudges || 0; if (inTrap && !open) { shutTaken++; bad.push(nm + ' taken while shut'); } if (inTrap) taken++;
    }
  });
  ok(n === S.KICKS.length * 24 && left === n && nudge === 0 && shutTaken === 0 && taken > 0, 'round the trapdoors: ' + n + ' balls dropped round them, any way, all ' + left + ' leave (' + taken + ' of the ' + nOpen + ' with it open through it), none stuck (nudges ' + nudge + '), none through a shut one (' + shutTaken + ')' + (bad.length ? ': ' + bad.slice(0, 4).join('; ') : ''));
}

console.log('height');
{ const w = at(DIV && S.GP.v31 ? 170 : 300, 2500); S.stepOnce(w); ok(Math.abs(S.heightM(w.g.minY) - 5) < 0.01, 'a ball at y 2500 has climbed 5.0 m'); }
{ const w = S.create({ seed: 9 }); ok(S.heightM(w.g.minY) === 0, 'a new run starts at 0 m'); }

// (capsule option B, A6: these run only with ASCENT_CAPB=1; RULES_BREAK=capb with --break breaks each one, and each must fail)
if (S.CAPB) {
  console.log('the capsule, option B (the hull)');
  const C = S.CPB, y5 = S.ROOMS[5].y0, G = C.glove, D2R = Math.PI / 180;
  if (BREAK && process.env.RULES_BREAK === 'capb') { C.holdS = 0; C.suit = 1e9; S.EVA.top = [[-999, -999], [-998, -999]]; S.ORBL.L = 1e9;
    const sk = S.setKeys; S.setKeys = (w, L, R) => { const a = w.g.C.dock.slice(); sk(w, L, R); w.g.C.dock.splice(0, 4, ...a); };
    if (C.apex) C.apex.y = -999; C.landHold = 1e9; C.noTop = true; if (C.gate.bar != null) C.gate.bar = -999;      // (r5: the ramp's top zone and the gate's bars broken too) const di = S.STANDS.findIndex((t) => t[7] === 'dish'); if (di >= 0) S.STANDS[di][7] = 'dishX';      // (round 4: no lap, the hatch never lets go, the dish counts for nothing)
    S.THRUSTERS.forEach((i) => { const c = S.CIRC.find((q) => q[4] === i && q[3] === 1); if (c) c[5] = 0; }); const m0 = R.mis; R.mis = (w, ...a) => { m0(w, ...a); if (w.g.C) w.g.C.dock.fill(0); };      // (the jets back on floor 0; the latch lamps never kept)
    S.RAMP_O.holdS = 0; const so = S.stepOnce; S.stepOnce = (w) => { const r0 = w.room; so(w); if (r0 === 6 && w.room === 5) w.fl = 0; }; }      // (A7: the kicker at the ring's start; room 7's drain ball left a floor ball)
  const atB = (x, ly, vx, vy, fl) => { const w = at(x, y5 + ly, vx, vy); w.fl = fl; return w; };
  { const L = S.LIFE, w = atB(L.X[0] - L.t0[0] * 30, L.Y[0] - y5 - L.t0[1] * 30, L.t0[0] * 1100, L.t0[1] * 1100, 0); let hT = -1, kT = -1;
    run(w, 8, (q) => { if (q.hold === S.CLIP && hT < 0) hT = q.t; if (hT >= 0 && q.hold < 0) { kT = q.t; return true; } });
    ok(hT >= 0 && kT - hT > 0.7 && kT - hT < 2 && w.fl === 1, 'the airlock: a ball up the life support ride is held ' + (kT - hT).toFixed(2) + ' s (0.7 to 2.0), then let out onto the hull (floor ' + w.fl + ')'); }      // (r5: the hold an open cup at the lane's end, CPB.holdS)
  { const w = atB(C.airOut[0], C.airOut[1], C.airKick[0], C.airKick[1], 1); if (C.deckF) S.setKeys(w, false, true); let tE = -1; run(w, C.suit + 4, (q) => { if (q.rail === S.EVA.id && tE < 0) tE = q.t; return tE >= 0 && q.rail < 0 && q.fl === 0; });      // (r5: held on the deck flipper, right button down)
    ok(tE > C.suit - 1 && tE < C.suit + 2 && w.fl === 0 && w.phase === 'play', 'the suit-air clock: a ball left resting on the glove is taken back in down the EVA ramp at ' + tE.toFixed(1) + ' s (clock ' + C.suit + ' s), not lost'); }
  { const E = S.EVA, d = E.t0, w = atB(E.X[0] - d[0] * 25, E.Y[0] - y5 - d[1] * 25, d[0] * 900, d[1] * 900, 0), up = run(w, 4, (q) => q.fl === 1 && q.rail < 0);
    const v = atB(72, 250, 0, 60, 1), rode = run(v, 4, (q) => q.rail === E.id), down = rode && run(v, 4, (q) => q.rail < 0 && q.fl === 0);
    ok(up && rode && down, 'the EVA ramp both ways: a ball rolled up its mouth at 900 comes out on the hull (' + !!up + '); one on the hull rolling into its top rides down onto the floor (' + !!down + ')'); }
  { const w = atB(70, C.gate.y0 + 36, 0, -700, 1), r = run(w, 3, (q) => q.rail === S.ORBL.id), back = r && run(w, 3, (q) => q.rail < 0);
    let top = 1e9; run(w, 0.6, (q) => { top = Math.min(top, q.y - y5); });
    ok(r && back && w.fl === 1 && w.x > (C.deckF ? 110 : 200) && !w.g.gate7 && top > (C.deckF ? 0 : 25), 'the gate from the hull, shut: a ball up its lane is turned back onto the deck going right' + (C.deckF ? ', and stays in the capsule' : ' along the collar') + ' (floor ' + w.fl + ', x ' + w.x.toFixed(0) + ' after 0.6 s, top ' + top.toFixed(0) + ')'); }      // (VP26: since r5 the jets stand at the deck's top; a turned ball bounces off them as high as y 24, still on the deck. The property is it stays in the capsule)
  // (round 4, the deck shot map) the glove's loop: the ball out of the airlock rests on the glove (its cradle, the housing its
  // stop); a flip from there goes up the right lane and round the docking collar, a lap, and the jets score more
  // (VP25 r8: held 3.5 s, it was 2, and the flip timed over a window, it was one time, 0.2 s. The ball rocks along the held bat,
  // stop to slope, and settles by 3 s: at 2 s whether it was under 20 was the rocking's phase (r7 passed at 8, r8 failed at 11).
  // From a settled hold no one let-go time hits the dish on both: r7 0.25-0.35 s and 0.5, r8 0.45-0.6 (it rests on the life
  // ramp's lip at 509, 257; r7 on the rail at 504, 257). The table's property is that a timed flip from the hold hits it.)
  if (C.deckF) { const hold = () => { const w = atB(C.airOut[0], C.airOut[1], C.airKick[0], C.airKick[1], 1); S.setKeys(w, false, true); run(w, 3.5); return w; };      // (r5) THE DECK FLIPPER: out of the hold, held, the ball rests on it; let go and flipped as it rolls down the bat it goes up into the dish
    const w0 = hold(), cr = w0.onFlip && w0.fl === 1 && Math.hypot(w0.vx, w0.vy) < 20, hits = [];
    for (let k = 0; k <= 14; k++) { const w = hold(); S.setKeys(w, false, false); run(w, k * 0.05); S.setKeys(w, false, true); let dish = false; run(w, 0.8, (q) => { dish = dish || (q.stats.E.dish || 0) > 0; return dish; }); S.setKeys(w, false, false); if (dish) hits.push((k * 0.05).toFixed(2)); }
    ok(cr && hits.length > 0, 'the deck flipper: out of the hold the ball rests on it held (' + cr + ', at ' + w0.x.toFixed(0) + ', ' + (w0.y - y5).toFixed(0) + '); let go and flipped as it rolls, it hits the dish (let go ' + (hits.join(', ') || 'never') + ' s of 0-0.7)'); }
  else { const w = atB(C.airOut[0], C.airOut[1], C.airKick[0], C.airKick[1], 1); run(w, 2); const cr = w.onFlip && w.fl === 1 && Math.hypot(w.vx, w.vy) < 20;
    S.setKeys(w, true, false); run(w, 0.25); S.setKeys(w, false, false); let top = 1e9; run(w, 2, (q) => { top = Math.min(top, q.y - y5); return !!w.stats.E.laps; });
    ok(cr && w.stats.E.laps === 1 && w.g.C.thrLv === 1 && top < 70, 'the glove\'s loop: out of the airlock the ball rests on the glove (' + cr + '); a flip sends it round the docking collar (top ' + top.toFixed(0) + '), a lap: the jets ' + [1, 2, 3, 5][w.g.C.thrLv || 0] + 'x'); }
  // the jets stand on the deck: a deck ball thrown at each scores it (on floor 0 the deck's ball went through them)
  { let hit = 0; for (const [x, ly, r] of C.jets) { const w = C.deckF ? atB(x, ly - r - 30, 0, 500, 1) : atB(x - r - 30, ly, 500, 0, 1), t0 = w.stats.E.thr; run(w, 0.3); if (w.stats.E.thr > t0) hit++; }
    ok(hit === C.jets.length, 'the jets stand on the deck: a ball on it thrown at each is kicked and scores (' + hit + ' of ' + C.jets.length + ')'); }
  // the radio dish: Comms is the dish three times; a ball thrown at its face from the glove's side counts
  { const D = C.dish, w = atB(300, 500, 0, 0, 1); startMis(w, 5, 0); let n = 0;
    for (let k = 0; k < 3; k++) { Object.assign(w, { x: D.at[0] + D.n[0] * 60, y: y5 + D.at[1] + D.n[1] * 60, vx: -D.n[0] * 600, vy: -D.n[1] * 600, rail: -1, hold: -1, fl: 1 }); w.px = w.ax = w.x; w.py = w.ay = w.y; w.dishT = -9;
      const e0 = w.stats.E.dish || 0; run(w, 0.3); if ((w.stats.E.dish || 0) > e0) n++; }
    ok(n === 3 && w.g.M[5].passed[0] >= 0, 'the radio dish: three balls at its face are three radio calls (' + n + ' of 3), Comms made (' + (w.g.M[5].passed[0] >= 0) + ')'); }
  // D O C K: the four latch lamps are the Orbit exam's four steps; a new try starts them dark
  { const w = capAt(300, 500); startMis(w, 5, 3); const L = [w.g.C.dock.join('')]; R.mis(w, 5, 'radio'); L.push(w.g.C.dock.join('')); R.starHit(w, S.starLit(w)); L.push(w.g.C.dock.join('')); R.mis(w, 5, 'life'); L.push(w.g.C.dock.join(''));
    ok(L.join(' ') === '0000 1000 1100 1110', 'D O C K: the latch lamps light with the Orbit exam\'s steps (' + L.join(' ') + ', 0000 1000 1100 1110)'); }
  // (A7) the ring: in the Orbit exam (its first three parts made, as the old exam checks make them) a ball rolled into the GO
  // lane's mouth goes through the open GO gate down onto the ring, laps the Earth and stops at the kicker (the exam's 'up')
  { const O = S.CP.orbit, d = S.ORB.d, Wn = S.CP.window, kq = S.ORB.shelfAt(S.ORB.span), w = capAt(300, 500); startMis(w, 5, 3); R.mis(w, 5, 'radio'); R.starHit(w, S.starLit(w)); R.mis(w, 5, 'life');
    Object.assign(w, { x: O.mouth[0] - d[0] * 30, y: y5 + O.mouth[1] - d[1] * 30, vx: d[0] * 700, vy: d[1] * 700 }); w.px = w.ax = w.x; w.py = w.ay = w.y;
    let la = null, sw = 0, on = false, end = null;
    run(w, 10, (q) => { if (q.rail === S.RAMP_O.id) on = true; if (q.rail === S.RAMP_O.id && q.z < -40) { const a = Math.atan2(q.y - y5 - Wn[1], q.x - Wn[0]); if (la !== null) sw += ((a - la + 3 * Math.PI) % (2 * Math.PI)) - Math.PI; la = a; }
      if ((q.phase === 'won' || q.kickHold >= 0) && !end) end = [q.x, q.y - y5]; return S.STATION && q.kickHold > 0.5; });
    const deg = Math.abs(sw) * 180 / Math.PI, off = end ? Math.hypot(end[0] - kq[0], end[1] - kq[1]) : 1e9;
    ok(on && deg >= 360 && off < 2 && w.g.M[5].passed[3] >= 0 && (S.STATION ? w.g.gate7 : w.phase === 'won'), 'the ring: in the Orbit exam a ball rolled into the GO lane goes onto the ring, laps the Earth (' + deg.toFixed(0) + ' degrees) and stops at the kicker (' + off.toFixed(1) + ' off), the exam made (' + w.phase + ')'); }
  // (A7) the station's two joins, only with ASCENT_STATION=1 as well: room 7's drain lands on the hull and plays on; the gate open
  if (S.STATION) { const y6 = S.ROOMS[6].y0, L = [];
    for (const x of [280, 300, 320]) { const w = capAt(300, 500), b = w.g.balls; w.room = 6; Object.assign(w, { x, y: y5 - 40, vx: 0, vy: 200, fl: 0 }); w.px = w.ax = w.x; w.py = w.ay = w.y; let land = null;
      let h = false, out = null; run(w, 4, (q) => { if (q.hold === S.LANDH) h = true; if (h && q.hold < 0 && !out) out = q.t; return out && q.t - out > 1; }); L.push(h && out != null && w.fl === 1 && w.phase === 'play' && w.room === 5 && w.g.balls === b); }
    ok(L.every((v) => v), 'room 7\'s drain: down the tube into the landing hatch, held, out among the jets on the deck (floor 1), not lost (' + L.join(' ') + ')');
    const w = atB(70, C.gate.y0 + 36, 0, -700, 1); w.g.gate7 = true; const r = run(w, 3, (q) => q.rail === S.ORBL.id), up = r && run(w, 4, (q) => q.rail < 0);      // (VP26: from below the lane's mouth, as its twin above; at 200, the rail's first point, the ball never took the rail and fell to the floor)
    ok(up && w.room === 6 && Math.hypot(w.x - S.ST7.wayIn[0], w.y - y6 - S.ST7.wayIn[1]) < 30, 'the gate open (gate7): a ball up its lane from the hull goes on up into room 7 at its way-in (room ' + w.room + ', ' + w.x.toFixed(0) + ', ' + (w.y - y6).toFixed(0) + ')'); }
}

{ // (VP27, 2026-12-22) every drop target has a face: the HQ's valves had none, so no hit on them ever counted and the finale could not be won
  const bad = S.DROPS.map((T, i) => (Number.isFinite(T[5]) && Number.isFinite(T[6]) && Math.abs(Math.hypot(T[5], T[6]) - 1) < 0.01 ? -1 : i)).filter((i) => i >= 0);
  ok(bad.length === 0, 'every drop target faces somewhere (' + S.DROPS.length + ' of them; without a face: ' + (bad.join(' ') || 'none') + ')'); }
if (S.STATION) { // (VP28) a badge is chosen, accepted at the airlock, then earned: a ball sent at each valve, by itself, chooses the fuel badge; accepted,
  // the three stand again and light it; and the bank arms the kickbacks
  const w = S.create({ seed: 1, stage: 1 }), Q = w.g.S7; S.skipTo(w, 6); w.phase = 'play'; w.g.inPlay = true; w.g.kick = [0, 0];
  const go = () => S.VALVES7.map((T) => { Object.assign(w, { room: 6, fl: 0, rail: -1, hold: -1, x: T[0] - T[3] * -45, y: T[1] + T[2] * -45, vx: T[3] * -600, vy: T[2] * 600 }); w.px = w.x; w.py = w.y;
    run(w, 0.3, (q) => !q.drops[S.DROPS.indexOf(T)] || Q.badge[4]); return !w.drops[S.DROPS.indexOf(T)] || !!Q.badge[4]; });
  const none = go(), before = Q.badge[4], pick = Q.pick; run(w, 1); w.room = 6; R.st7Airlock(w); const acc = Q.run; Object.assign(w, { x: 300, y: S.ROOMS[6].y0 + 500, vx: 0, vy: 0, room: 6 }); run(w, 0.02); const stand = S.VALVES7.every((T) => w.drops[S.DROPS.indexOf(T)]); const down = go();
  ok(none.every(Boolean) && !before && pick === 4 && acc === 4 && stand && down.every(Boolean) && Q.badge[4] === 1 && w.g.kick[0] === 1, 'the HQ\'s valves: unaccepted they only choose the fuel badge; accepted at the airlock they stand again, and the three down light it (' + [before, pick, acc, stand, Q.badge[4]].join(' ') + ')'); }
if (S.STATION) { // (VP28) the other five badges, each by its own part; nothing counts before the airlock accepts; a ball lost ends the one running
  const w = S.create({ seed: 1, stage: 1 }), Q = w.g.S7, L = []; S.skipTo(w, 6); w.phase = 'play'; w.room = 6; w.g.inPlay = true;
  R.st7Airlock(w); L.push(Q.run);
  const UP = S.BUMPERS.findIndex((b) => b[3] === 6), ride = () => { w.phase = 'play'; w.room = 6; w.fl = 0; w.hold = -1; R.enterRail(w, S.GANGWAY, 900); run(w, 4, (q) => Q.gone); w.rail = -1; }; for (let i = 0; i < 20; i++) R.hitBumper(w, UP); L.push(Q.badge[0]);
  R.pick7(w, 0); R.st7Airlock(w); R.hitBumper(w, UP); const early = Q.cnt; ride(); const say = S.beatText(w); for (let i = 0; i < 14; i++) R.hitBumper(w, UP); const fourteen = Q.badge[0]; R.hitBumper(w, UP); L.push(Q.badge[0]);
  ok(early === 0 && say === 'Fifteen upper bumper hits' && !fourteen, 'the gym badge: the gangway first, then fifteen upper bumper hits; hits before the ride count nothing');
  w.spent = false; R.pick7(w, 1); for (let i = 0; i < 4; i++) { if (i === 3) L.push(Q.badge[1]); R.st7Airlock(w); } L.push(Q.badge[1]);
  w.spent = false; R.pick7(w, 5); R.st7Airlock(w); for (const k of [0, 0, 1, 2]) R.st7Latch(w, k); L.push(Q.badge[5]); R.st7Latch(w, 3); L.push(Q.badge[5]);
  w.spent = false; R.pick7(w, 2); R.st7Airlock(w); R.part7(w, 2); R.loseBall(w, 'drain'); L.push(Q.run, Q.badge.join(''));
  ok(L.join(' ') === '-1 0 1 0 1 0 1 -1 110001', 'the HQ\'s badges: chosen, accepted, then earned (' + L.join(' ') + ')');
  // J E T: the gangway's ball always comes out through T, and each crossing lights the next dark letter; the airlock fills the tank
  const j = S.create({ seed: 1, stage: 1 }), J = j.g.S7, y6 = S.ROOMS[6].y0, seen = []; S.skipTo(j, 6); j.phase = 'play'; j.room = 6; j.g.inPlay = true; J.badge[0] = 1; R.pick7(j, 3); j.g.o2 = 9; R.st7Airlock(j); const air = j.g.o2;
  for (let i = 0; i < 3; i++) { j.phase = 'play'; j.room = 6; j.fl = 0; j.hold = -1; R.enterRail(j, S.GANGWAY, 900); run(j, 4, (q) => q.rail < 0 && q.y < y6 + 90); seen.push(J.jet.join('')); run(j, 0.5); }
  ok(seen.join(' ') === '001 101 000' && J.badge[3] === 1 && air > 100, 'the engines\' badge: three gangway rides light J, E and T (' + seen.join(' ') + '), and the airlock fills the tank as it accepts (' + air.toFixed(0) + ' s)');
  const v = S.create({ seed: 1, stage: 1 }); for (let i = 0; i < 30; i++) R.save7(v); ok(v.g.S7.saved === K.SAVE_MAX, 'the upper bumpers save ' + v.g.S7.saved + ' s for the assault at most'); }
if (S.STATION) { // the assault: a crew ball at the floor's flippers has them live, wherever the world's own ball is
  const w = S.create({ seed: 1, stage: 1 }), y6 = S.ROOMS[6].y0, [hx, hy] = S.heldAt(6, 'L'); S.skipTo(w, 6); w.phase = 'play'; w.g.inPlay = true; w.g.S7.badge = [1, 1, 1, 1, 1, 1]; w.g.S7.dock = 'run'; w.g.S7.until = w.t + 60;
  Object.assign(w, { room: 6, fl: 1, rail: -1, hold: -1, x: 300, y: y6 + 200, vx: 0, vy: 0 }); w.px = w.x; w.py = w.y;
  const b = S.crewBall({}); Object.assign(b, { crew: false, rail: -1, fl: 0, room: 6, x: hx, y: hy - 30, px: hx, py: hy - 30 }); w.mb = [b];
  S.setKeys(w, true, true); run(w, 0.1); const up = [12, 13].map((i) => Math.abs(w.fa[i] - S.FL[i].up) < 0.05);
  ok(up[0] && up[1], 'the assault: with the main ball up on the deck, both floor flippers rise under a crew ball (' + up.join(' ') + ')'); }

console.log(fails ? fails + ' of ' + checks + ' FAILED' : 'all ' + checks + ' rules checks pass');
process.exitCode = BREAK ? (fails > 0 ? 0 : 1) : (fails ? 1 : 0);
