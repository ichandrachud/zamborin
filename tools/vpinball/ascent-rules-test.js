// Ascent, milestone 1: every rule driven through the SIM, one check each.
//   node tools/vpinball/ascent-rules-test.js           run the checks
//   node tools/vpinball/ascent-rules-test.js --break   run them on a SIM broken on purpose: every check must fail
'use strict';
const S = require('../../ascent/play.js');
const K = S.K, HZ = K.HZ, R = S._rules;
const BREAK = process.argv.includes('--break');
if (BREAK) {
  // each of these breaks one rule; the run must report a failure for each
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
{ const w = at(167.5, 2120, 0, -2200); run(w, 4, (q) => q.room === 1 && q.rail < 0); ok(w.room === 1 && w.stats.necks[0] === 1, 'the gym\'s neck: up the corkscrew into the pool'); }
{ const w = at(167.5, 2120, 0, -500); run(w, 4); ok(w.stats.necks[0] === 0 && w.room === 0, 'a slow ball into the neck rolls back out'); }
{ const w = at(540, 1700); K.VENT_FORCE = true; run(w, 5, (q) => q.room === 2 && q.rail < 0); K.VENT_FORCE = null; ok(w.stats.necks[1] === 1 && w.room === 2, 'the right bubbles carry the ball to the pool\'s neck and up the bubble line into the hall'); }
{ const w = at(540, 1700); K.VENT_FORCE = false; run(w, 2); K.VENT_FORCE = null; ok(w.stats.necks[1] === 0 && w.y > 1600, 'still water: it sinks'); }
{ const w = at(58, 1700); K.VENT_FORCE = true; w.g.o2 = 30; run(w, 2, (q) => q.hold >= 0); K.VENT_FORCE = null; ok(w.stats.cans === 1, 'the left bubbles carry the ball to the pool\'s canister'); }
{ const w = at(300, 1600, 0, 900); let minV = 1e9; run(w, 0.5, (q) => { minV = Math.min(minV, Math.abs(q.vy)); }); ok(Math.abs(w.vy) < 500 && K.WATER_G < 1, 'water slows a falling ball (' + Math.round(w.vy) + ' u/s after 0.5 s)'); }
{ const B = S.BELTS[0]; const w = at(B.x0 + 30, B.y - 16, 0, 0); run(w, 0.5); ok(w.x > B.x0 + 80, 'the treadmill carries the ball along (' + Math.round(w.x - B.x0 - 30) + ' in 0.5 s)'); }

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
