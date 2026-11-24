// Ascent, milestone 1: every rule driven through the SIM, one check each.
//   node tools/vpinball/ascent-rules-test.js           run the checks
//   node tools/vpinball/ascent-rules-test.js --break   run them on a SIM broken on purpose: every check must fail
'use strict';
const S = require('../../ascent/play.js');
const K = S.K, HZ = K.HZ, R = S._rules;
const BREAK = process.argv.includes('--break');
if (BREAK) {
  // each of these breaks one rule; the run must report a failure for each
  K.KICK_V = 0; K.REPS_SET = 1e9; K.RAMP_FRIC_G = 2000; S.GATES[0].n = S.GATES[0].n.map((v) => -v); S.LANE_X[1] = -999; S.PENNANTS[0][5] = -1; S.BANKS[1].ids = [3, 4, 0]; S.MARKS[1] = 2;
  K.O2_DRAIN = 0; K.O2_CAN = 0; K.O2_FOOT = 0; K.CAN_DARK = 0; K.WATER_G = 1; K.VENT_V = 0; K.BELT_V = 0; K.CF_WIN = 0; K.NEAR_IN = 2000; K.NEAR_OUT = 2100; S.BELTS[0].v = 0;
}
let fails = 0, checks = 0;
const ok = (c, m) => { checks++; if (!c) { fails++; console.log('  FAIL', m); } else console.log('  ok  ', m); };
function at(x, y, vx, vy, seed) {
  const w = S.create({ seed: seed || 3 }); w.phase = 'play'; w.rail = -1; w.hold = -1; w.g.inPlay = true;
  w.x = x; w.y = y; w.vx = vx || 0; w.vy = vy || 0; w.px = x; w.py = y; w.ax = x; w.ay = y; w.room = S.roomOf(y); w.canT.fill(-99);
  return w;
}
const run = (w, sec, f) => { for (let i = 0; i < HZ * sec; i++) { S.stepOnce(w); if (f && f(w)) return true; if (w.phase !== 'play') break; } return false; };

console.log('oxygen');
{ const w = at(300, 2400); w.x = 300; const o = w.g.o2; for (let i = 0; i < HZ * 10; i++) { S.stepOnce(w); w.x = 300; w.y = 2400; w.vx = w.vy = 0; } ok(Math.abs((o - w.g.o2) - 10 * K.O2_DRAIN) < 0.05 && K.O2_DRAIN > 0, 'drains ' + K.O2_DRAIN + ' a second in play (' + (o - w.g.o2).toFixed(2) + ' in 10 s)'); }
{ const w = S.create({ seed: 1 }); const o = w.g.o2; S.steps(w, HZ * 5); ok(w.g.o2 === o, 'does not drain while the ball waits at the plunger'); }
{ const w = at(300, 2400); w.g.o2 = 50; R.refill(w); ok(w.g.o2 === 50 + K.O2_CAN && K.O2_CAN > 0, 'a canister gives +' + K.O2_CAN + ' s'); w.g.o2 = K.O2_MAX - 10; R.refill(w); ok(w.g.o2 === K.O2_MAX, 'capped at full (' + K.O2_MAX + ' s)'); }
{ const w = at(300, 2400); w.g.o2 = 0.01; run(w, 0.1); ok(w.phase === 'over' && w.stats.end === 'oxygen', 'an empty tank ends the run'); }

console.log('canisters');
{ const s = S.CANS[0]; const w = at(s.x, s.y + 60, 0, -500); w.g.o2 = 40; run(w, 0.5, (q) => q.hold >= 0); ok(w.hold === s.i && w.g.o2 === 40 + K.O2_CAN - 0 || (w.hold === s.i && w.g.o2 > 99), 'a ball shot up into a lit canister is held and refilled (' + w.g.o2.toFixed(1) + ')');
  run(w, K.CAN_HOLD + 0.2, (q) => q.hold < 0); ok(w.hold < 0 && w.vx !== 0, 'and kicked out after ' + K.CAN_HOLD + ' s');
  ok(!S.canLit(w, s.i) && K.CAN_DARK > 0, 'it is dark after use'); w.t += K.CAN_DARK; ok(S.canLit(w, s.i), 'and lit again after ' + K.CAN_DARK + ' s'); }
{ const s = S.CANS[0]; const w = at(s.x, s.y - 70, 0, 200); w.g.o2 = 40; run(w, 0.6); ok(w.stats.cans === 0, 'a ball falling onto a canister from above is not taken'); }
{ const s = S.CANS[0]; const w = at(s.x, s.y + 60, 0, -500); w.canT[s.i] = w.t - 1; w.g.o2 = 40; run(w, 0.5); ok(w.stats.cans === 0, 'a dark canister does not take the ball'); }

console.log('falls and the foot');
{ const w = at(300, 1960, 0, 200); run(w, 1.5, (q) => q.room === 0 && q.y > 2100); ok(w.room === 0 && w.stats.falls === 1 && w.stats.roomsLost === 1, 'the pool\'s centre drain drops the ball into the gym (a fall, a room lost)'); }
{ const w = at(300, 960, 0, 200); run(w, 20, (q) => q.room === 0 && q.y > 2050); ok(w.stats.falls === 2 && w.stats.roomsLost === 2, 'falls cascade with nobody flipping: the hall to the pool to the gym (' + w.stats.falls + ' falls)'); }
{ const w = at(300, 2985, 0, 300); w.g.o2 = 120; let before = 0; run(w, 0.3, (q) => { if (q.phase !== 'play') return true; before = q.g.o2; }); ok(w.phase === 'drain' && Math.abs(before - w.g.o2 - K.O2_FOOT) < 0.01 && K.O2_FOOT > 0, 'past the gym\'s flippers costs ' + (before - w.g.o2).toFixed(1) + ' s');
  for (let i = 0; i < HZ * 2; i++) S.stepOnce(w); ok(w.phase === 'ready', 'and the ball comes back to the plunger'); }
{ const w = at(300, 2040, 0, -1400); run(w, 0.5); ok(w.room === 0 && w.y > 2012, 'a ball shot up the gym\'s chute bounces off its flap: no way up through a drain'); }

console.log('flippers');
{ const w = at(205, 2850); S.steps(w, 10); const live = Array.from(w.fn); ok(live[0] === 1 && live[1] === 1 && live.slice(2).every((v) => !v), 'only the ball\'s room\'s flippers are live (' + live.join('') + ')'); }
{ const w = at(300, 2060); S.steps(w, 3); ok(!w.fn[2] && !w.fn[3], 'the pool\'s flippers, 160 above through the floor, stay dead while the ball is in the gym'); }

console.log('the climb');
const atMouth = (v) => { const r = S.RAMP_G; return at(r.X[0] - r.t0[0] * 60, r.Y[0] - r.t0[1] * 60, r.t0[0] * v, r.t0[1] * v); };
{ const w = atMouth(2600); run(w, 5, (q) => q.room === 1 && q.rail < 0); ok(w.room === 1 && w.stats.necks[0] === 1, 'the gym\'s way up: the long plastic ramp, the neck and the corkscrew into the pool'); }
{ const w = atMouth(900); let rode = false; run(w, 5, (q) => { if (q.rail === S.RAMP_G.id) rode = true; }); ok(rode && w.stats.necks[0] === 0 && w.room === 0, 'a slow ball onto the ramp rolls back out of its mouth'); }
{ const N = S.NECKS[0], w = at(167.5, 2300, 0, -1600); run(w, 1.5); ok(w.rail < 0 && w.y > N.y0 + N.bot && w.stats.necks[0] === 0, 'the neck under the bridge is closed: a ball thrown up into it bounces back'); }
{ const w = at(540, 1700); K.VENT_FORCE = true; run(w, 5, (q) => q.room === 2 && q.rail < 0); K.VENT_FORCE = null; ok(w.stats.necks[1] === 1 && w.room === 2, 'the right bubbles carry the ball to the pool\'s neck and up the bubble line into the hall'); }
{ const w = at(540, 1700); K.VENT_FORCE = false; run(w, 2); K.VENT_FORCE = null; ok(w.stats.necks[1] === 0 && w.y > 1600, 'still water: it sinks'); }
{ const w = at(58, 1700); K.VENT_FORCE = true; w.g.o2 = 30; run(w, 2, (q) => q.hold >= 0); K.VENT_FORCE = null; ok(w.stats.cans === 1, 'the left bubbles carry the ball to the pool\'s canister'); }
{ const w = at(300, 1600, 0, 900); let minV = 1e9; run(w, 0.5, (q) => { minV = Math.min(minV, Math.abs(q.vy)); }); ok(Math.abs(w.vy) < 500 && K.WATER_G < 1, 'water slows a falling ball (' + Math.round(w.vy) + ' u/s after 0.5 s)'); }
{ const B = S.BELTS[0]; const w = at(B.x0 + 30, B.y - 16, 0, 0); run(w, 0.5); ok(w.x > B.x0 + 80, 'the treadmill carries the ball along (' + Math.round(w.x - B.x0 - 30) + ' in 0.5 s)'); }

console.log('the gym\'s furniture');
{ // the outlanes: a ball down either one is kicked back up, thrown across off the deflector, and comes down on a flipper or an inlane
  let neck = 0, kicks = 0, across = 0, onFlip = 0, runs = 0;
  for (const O of S.OUTLANES) for (let seed = 1; seed <= 60; seed++) {
    const y0 = S.ROOMS[O.room].y0, xw = O.side ? S.ROOMS[O.room].xr : S.ROOMS[O.room].xl, x0 = O.side ? 526 + (xw - 560) / 2 : 74 + (xw - 40) / 2;
    const w = at(x0, y0 + 780, (seed % 7 - 3) * 5, 120, seed); let crossX = null, inRoom = false;
    run(w, 4, (q) => { if (q.stats.kicks && q.x > 110 && q.x < 490) inRoom = true; if (q.stats.kicks && crossX === null && q.y > y0 + 840 && q.vy > 0) crossX = q.x; return q.phase !== 'play' || q.room !== O.room; });
    runs++; kicks += w.stats.kicks ? 1 : 0; across += inRoom ? 1 : 0; neck += w.stats.necks[0]; if (crossX !== null && (crossX < 255 || crossX > 345)) onFlip++;
  }
  ok(kicks === runs && across === runs, 'every outlane ball meets its kickback and is thrown back into the room (' + kicks + ', ' + across + ' of ' + runs + ')');
  ok(neck === 0, 'a kickback never sends the ball up the neck (' + neck + ' of ' + runs + ')');
  ok(onFlip >= runs * 0.7, 'and it comes back down on a flipper or an inlane, not the gap between them: ' + onFlip + ' of ' + runs); }
{ // the plunger lane's gate: out, never back in
  const G = S.GATES[0], w = S.create({ seed: 4 }); S.launch(w, 1); let passed = false; run(w, 3, (q) => { if (q.gateT[0] > 0) passed = true; return passed && q.rail < 0; });
  ok(passed, 'a launched ball pushes through the plunger lane\'s gate');
  const cx = (G.a[0] + G.b[0]) / 2, cy = (G.a[1] + G.b[1]) / 2, w2 = at(cx + G.n[0] * 40, cy + G.n[1] * 40, -G.n[0] * 600, -G.n[1] * 600);
  run(w2, 0.25); ok((w2.x - cx) * G.n[0] + (w2.y - cy) * G.n[1] > 0, 'a ball thrown back at the gate bounces off it'); }
{ // the top lanes: each lights as the ball rolls through; the three score and start again; a flip moves them
  const w = at(S.LANE_X[1], 2110, 0, 60); run(w, 0.6); ok(w.g.lanes[1] === 1, 'a ball down a top lane lights it');
  w.room = 0; w.g.lanes = [1, 0, 0]; S.setKeys(w, false, true); S.setKeys(w, false, false); ok(w.g.lanes.join('') === '010', 'a right flip moves the lit lane right (' + w.g.lanes.join('') + ')');
  const w2 = at(S.LANE_X[2], 2110, 0, 60); w2.g.lanes = [1, 1, 0]; const p = w2.g.points; run(w2, 0.6); ok(w2.g.lanes.join('') === '000' && w2.g.points - p >= 6000, 'all three lanes: 5,000 and they start again'); }
{ // the pennants: each drops when struck from the front; all three relight a resting canister
  const w = at(160, 2440, -700, 0); w.canT[0] = w.t; run(w, 0.4); ok(w.drops[3] === 0, 'a pennant struck from the front drops');
  w.drops[3] = 0; w.drops[5] = 0; w.drops[4] = 1; const w2 = at(160, 2470, -700, 0); w2.drops.set(w.drops); w2.canT[0] = w2.t; run(w2, 0.4);
  ok(S.canLit(w2, 0) && w2.g.bankDone[1] === 1, 'the third pennant down relights the resting canister'); }
{ // a dropped pennant or weight leaves no way behind the bank (the wall is too close for a ball there)
  let behind = 0; for (const [x, y, vx, id] of [[160, 2470, -700, 4], [400, 2632, 700, 1]]) { const w = at(x, y, vx, 0); w.drops[id] = 0; run(w, 0.5); if ((vx < 0 && w.x < 55) || (vx > 0 && w.x > 545)) behind++; }
  ok(behind === 0, 'a ball thrown at a dropped pennant or weight bounces back off the bank'); }
{ // the standups light the neck's jackpot
  const w = at(160, 2552, -700, 0); run(w, 0.3); const w2 = at(160, 2584, -700, 0); w2.g.marks = w.g.marks.slice(); run(w2, 0.3);
  ok(w.g.marks[0] === 1 && w2.g.jack, 'both standups light the neck jackpot');
  const w3 = atMouth(2600); w3.g.jack = true; const p = w3.g.points; run(w3, 4, (q) => q.room === 1 && q.rail < 0); ok(w3.g.points - p >= 10000 && !w3.g.jack, 'the next neck shot scores 10,000 and spends it'); }
{ // the dumbbells count reps: fifty hits make a set
  const w = at(300, 2400); const p = w.g.points; for (let i = 0; i < 50; i++) R.hitBumper(w, i % 3); ok(w.g.repSets === 1 && w.g.reps === 0 && w.g.points - p === 50 * 100 + 10000, 'fifty dumbbell hits: 10,000 and the reps start again'); }
{ // the pool's backstroke flags and the hall's flags relight their own room's canister
  let ok2 = 0; for (const [b, can] of [[2, 1], [3, 2]]) { const B = S.BANKS[b], T = S.DROPS[B.ids[1]], w = at(T[0] + T[5] * 90, T[1], -T[5] * 700, 0); w.drops[B.ids[0]] = 0; w.drops[B.ids[2]] = 0; w.canT[can] = w.t; run(w, 0.5); if (S.canLit(w, can) && w.g.bankDone[b] === 1) ok2++; }
  ok(ok2 === 2, 'the pool\'s backstroke flags and the hall\'s flags each relight their own canister (' + ok2 + ' of 2)'); }
{ // the pool's top lanes light under the hall's chute
  const L = S.LANES[1], w = at(L.x[1], L.y - 40, 0, 80); run(w, 0.8); ok(w.g.lanesP[1] === 1, 'a ball dropping through the pool\'s middle top lane lights it'); }
{ // every room's pop bumpers kick
  let k = 0; S.BUMPERS.forEach(([x, y, r], i) => { const below = i === 8, w = at(x, below ? y + r + 40 : y - r - 40, 0, below ? -500 : 500); run(w, 0.3); if (w.bumpT[i] > 0) k++; }); ok(k === S.BUMPERS.length, 'all ' + S.BUMPERS.length + ' pop bumpers kick (' + k + ')'); }
{ // the ways up end in one-way gates: the ball pushes out into the room above
  const w = atMouth(2600); run(w, 5, (q) => q.room === 1 && q.rail < 0); run(w, 0.3); ok(w.gateT[1] > 0, 'the gym\'s ramp pushes the ball out through its gate into the pool'); }
{ // the third dumbbell is a pop bumper too
  const B = S.BUMPERS[2], w = at(B[0] - 60, B[1], 500, 0); run(w, 0.3); ok(w.bumpT[2] > 0, 'the third dumbbell kicks'); }
{ // a ball rolling down the wall onto an outlane's deflector rolls off its tip, never rests there
  let rest = 0; for (const D of S.DEFLECT) for (const dx of [0, 14]) { const w = at(D.side ? 548 - dx : 52 + dx, S.ROOMS[D.room].y0 + 640, 0, 0); run(w, 5); rest += w.stats.nudges; }
  ok(rest === 0, 'a ball dropped onto either deflector rolls off (nudges ' + rest + ')'); }
{ // nothing perches over the pennants
  const w = at(52, 2370, 0, 0); run(w, 5); ok(w.stats.nudges === 0 && w.y > 2420, 'a ball dropped onto the pennants\' hood rolls off (nudges ' + w.stats.nudges + ')'); }

console.log('the centrifuge');
{ // the same shot up the loading ramp, with the arm started at every angle: the cup must take it only inside its window
  let caught = 0, tries = 0;
  for (let a = 0; a < 360; a += 1) { const w = at(S.LOAD.X[0], S.LOAD.Y[0]); w.cfA = a * Math.PI / 180; R.enterRail(w, S.LOAD, 900); run(w, 1.5, (q) => q.phase !== 'play' || q.rail < 0); tries++; if (w.phase === 'spin') caught++; }
  const want = 2 * K.CF_WIN + 1;
  ok(caught > 0 && Math.abs(caught - want) <= 1, 'the cup takes the ball in ' + caught + ' of 360 arm angles (window \u00b1' + K.CF_WIN + ' degrees)'); }
{ const w = at(255, 640); w.cfA = S.CF.loadAng + Math.PI; R.enterRail(w, S.LOAD, 900); run(w, 1.2, (q) => q.phase !== 'play'); ok(w.phase === 'play' && w.stats.loadFails === 1, 'with the cup away, the ball comes back down the ramp'); }
{ const w = at(255, 640); w.cfA = S.CF.loadAng; R.catchBall(w); let maxW = 0; run2(w); function run2(q) { for (let i = 0; i < HZ * 8 && q.phase !== 'won'; i++) { S.stepOnce(q); maxW = Math.max(maxW, q.cfW); } }
  ok(w.phase === 'won' && w.stats.graduated && w.g.o2 === K.O2_MAX, 'it spins up, throws the ball through the roof: training complete, tank full');
  ok(S.heightM(w.g.minY) === 30, 'height at graduation: 30 m'); ok(maxW <= 2 * Math.PI * K.CF_TURNS + 1e-6, 'top spin ' + (maxW / 2 / Math.PI).toFixed(2) + ' turns a second'); }

console.log('height');
{ const w = at(300, 2500); S.stepOnce(w); ok(Math.abs(S.heightM(w.g.minY) - 5) < 0.01, 'a ball at y 2500 has climbed 5.0 m'); }
{ const w = S.create({ seed: 9 }); ok(S.heightM(w.g.minY) === 0, 'a new run starts at 0 m'); }

console.log(fails ? fails + ' of ' + checks + ' FAILED' : 'all ' + checks + ' rules checks pass');
process.exitCode = BREAK ? (fails > 0 ? 0 : 1) : (fails ? 1 : 0);
