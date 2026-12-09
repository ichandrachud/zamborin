/* Ascent: does a ball on the TABLE ever pass through a ramp? (2026-11-30, the owner on the fuel line: "Balls should not
   travel over solid object".) Plays the aimer bot (sigma 15) for n seeded games of a stage and counts every frame a
   ball rolling on the table is inside a ramp: inside a wire cage (a tube of radius R+3.5 round the path at height z+R,
   so d^2 + z^2 < (2R+3.5)^2) or between a plastic ramp's walls while its floor is lower than the ball's top. Not
   counted: a ball in front of a mouth, past a ramp's end, on a mouth's flush flap (the first 18 along), or within 0.35 s
   of a ramp letting it out.
   Before solid ramps: 400 such moments in 20 training games and 800 in 20 rocket games. After: none, but for a ball
   bouncing straight back into the open end of the plunger's clear tube (a real tube's end is open).
   (2026-12-02: a ball on a raised deck, the engines' skirt, the fuel tanks' deck or the capsule's bay, is measured from the deck.)
     node tools/vpinball/ascent-ramp-check.js <stage 0|1> [games 20] [seconds 600]
   ROOT=<a copy of the repo> runs it on another version (the before and after).
   (2026-12-09, the climb's play pass: two parts it read as solid that are not. THE PIT's way out (pitOut) is a path along
   the pocket's floor, Z 0 its whole length, no walls of its own, as the running track is: a ball in the pocket, or on the
   floor below its mouth, is beside it, not in it (37 + 11 episodes in 20 training games, every one a ball rolling on the
   floor where the kicker's path runs). And a line that runs BELOW the raised floor a ball is on (the fuel tanks' spillway,
   at the deck's lip, 4 to 15 under it) holds nothing above that floor, as a line under the table holds nothing above the
   table (5 + 4 episodes, the ball on the deck 17.8 to 30 from the line, its channel's edge at 19: the ball's centre at most
   1.2 over the edge, 3 frames each). `node tools/vpinball/ascent-ramp-check.js test` checks the test itself: a ball in the
   climbing ramp, on the floor where the ramp's floor is 14 up, and on the fuel tanks' floor under the spillway are in; under
   the ramp's span 40 up, the pit's pocket, the floor below its mouth and the deck beside the spillway are not.) */
'use strict';
const ROOT = process.env.ROOT || require('path').join(__dirname, '..', '..');
const B = require(ROOT + '/tools/vpinball/ascent-bots.js');
const SIM = B.SIM, K = SIM.K, R = K.R, RT = 2 * R + 3.5;
const stage = +(process.argv[2] || 0), n = +(process.argv[3] || 20), maxT = +(process.argv[4] || 600);
const rails = SIM.RAILS;
const plastic = (r) => r.name === 'load' || (r.name === 'rampG' && r.Y.length && true);
// a path along the floor, Z 0 or under it its whole length (the running track, THE PIT's way out): nothing stands above the floor
rails.forEach((r) => { let top = -1e9; for (let i = 0; i < r.n; i++) top = Math.max(top, r.Z[i]); r._floorPath = top <= 0; });
// is a free ball (w) inside rail r? null, or { s, z } where it is
function inside(w, r) {
  if (Math.abs(w.y - r.Y[0]) > 1400 && Math.abs(w.y - r.Y[r.n - 1]) > 1400) return null;
  // in front of the mouth, or past the end: not inside it
  if (r.t0 && (w.x - r.X[0]) * r.t0[0] + (w.y - r.Y[0]) * r.t0[1] < 0) return null;
  if ((w.x - r.X[r.n - 1]) * r.t1[0] + (w.y - r.Y[r.n - 1]) * r.t1[1] > 0) return null;
  // the nearest point of the path; the first 18 past the mouth are its flap, flush with the table
  let bi = -1, bd = 1e9;
  for (let i = 0; i < r.n; i++) { const d = Math.hypot(w.x - r.X[i], w.y - r.Y[i]); if (d < bd) { bd = d; bi = i; } }
  if (bi < 0 || r.S[bi] < 18) return null;
  // (heights from the floor the ball is on: the engines' skirt is 56 up; a line under the floor, a chute or a pipe, holds nothing)
  const z = r.Z[bi] - (w.fl === 1 && w.room === 3 && SIM.EP.deck ? SIM.EP.deck : w.fl === 1 && w.room === 4 && SIM.FP ? SIM.FP.deck : w.fl === 1 && w.room === 5 && SIM.CP ? SIM.CP.deck : 0), d = bd, pl = r.name === 'load' || (r.name === 'rampG' && r.Y[bi] > 2032);
  if (r.Z[bi] < 0 || (r.flat && r.Z[bi] <= 0)) return null;      // (a lift's end flush with the floor is its hatch)
  if (r._floorPath) return null;      // (a path along the floor: the pit's way out, as the track)
  if (z < 0) return null;      // (a line under the raised floor the ball is on: as a line under the table, nothing of it stands above that floor)
  const ins = pl ? (d < (r.skirtW || 33) + R - 2 && z < 2 * R + 3) : (d * d + z * z < RT * RT);
  return ins ? { s: r.S[bi], z } : null;
}
module.exports = { inside };
// the check checked: known cases, each in or out (node tools/vpinball/ascent-ramp-check.js test)
if (process.argv[2] === 'test') {
  const ball = (room, x, ly, fl) => { const w = B.playWorld(x, SIM.ROOMS[room].y0 + ly); w.fl = fl || 0; return w; };
  const R_ = (name) => rails.find((r) => r.name === name);
  const at = (r, sv, side, fl, room) => { let k = 0; while (k < r.n - 1 && r.S[k] < sv) k++; const tx = r.X[k + 1] - r.X[k], ty = r.Y[k + 1] - r.Y[k], l = Math.hypot(tx, ty) || 1;
    return ball(room, r.X[k] + (-ty / l) * side, r.Y[k] - SIM.ROOMS[room].y0 + (tx / l) * side, fl); };
  const cases = [];
  const G = R_('rampG'), P = R_('pitOut'), SP = R_('spillway');
  if (G) { cases.push(['a ball in the climbing ramp, 40 up it', at(G, 40, 0, 0, 0), G, true]); cases.push(['a ball on the floor 26 into the climbing ramp, its floor 14 up', at(G, 26, 0, 0, 0), G, true]); cases.push(['a ball on the floor under the ramp\'s span, 40 up', at(G, 120, 0, 0, 0), G, false]); }
  if (P) { cases.push(['a ball in THE PIT\'s pocket, on the kicker\'s path', at(P, 64, 0, 0, 0), P, false]); cases.push(['a ball on the floor below the pit\'s mouth', at(P, 128, 0, 0, 0), P, false]); }
  if (SP) { cases.push(['a ball on the fuel tanks\' deck beside the spillway (28 from its line, 13 under the deck)', at(SP, 45, 28, 1, 4), SP, false]); cases.push(['a ball on the deck at the spillway channel\'s edge (18 from its line)', at(SP, 45, 18, 1, 4), SP, false]); cases.push(['a ball on the fuel tanks\' floor under the spillway (its floor 33 up)', at(SP, 45, 0, 0, 4), SP, true]); }
  let bad = 0;
  for (const [say, w, r, want] of cases) { const got = !!inside(w, r); if (got !== want) bad++; console.log((got === want ? 'ok   ' : 'FAIL ') + say + ': ' + (got ? 'in' : 'out') + ' (want ' + (want ? 'in' : 'out') + ')'); }
  console.log(bad ? bad + ' wrong' : 'all ' + cases.length + ' right'); process.exit(bad ? 1 : 0);
}
const hits = {}; let lastIn = {}, offRail = -9, wasRail = false;
const step0 = SIM.stepOnce;
SIM.stepOnce = (w) => {
  step0(w);
  if (w.rail >= 0) { wasRail = true; return; }
  if (wasRail) { offRail = w.t; wasRail = false; }
  if (w.phase !== 'play' || w.hold >= 0 || w.t - offRail < 0.35) return;
  rails.forEach((r) => {
    const best = inside(w, r);
    if (!best) return;
    const key = r.name + (best.s > r.L / 2 ? ':exit' : ':entry');
    const h = hits[key] || (hits[key] = { frames: 0, episodes: 0, sMin: 1e9, sMax: 0, samples: [] });
    h.frames++; h.sMin = Math.min(h.sMin, +best.s.toFixed(0)); h.sMax = Math.max(h.sMax, +best.s.toFixed(0));
    if (!lastIn[key] || w.t - lastIn[key] > 0.3) { h.episodes++; if (h.samples.length < 5) h.samples.push([+w.x.toFixed(0), +(w.y - SIM.ROOMS[SIM.roomOf(w.y)].y0).toFixed(0), +best.s.toFixed(0), +best.z.toFixed(0)]); }
    lastIn[key] = w.t;
  });
};
const map = B.shotMap(), aim = B.aimTable(map); aim.drill = B.drillMap(); aim.drillT = B.drillMapT(false); aim.drillH = B.drillMapH('closed');
aim.drillR = { 3: B.drillMapR(3), 4: B.drillMapR(4), 5: B.drillMapR(5) };
aim.eng = { shut: B.engMap(), pumped: B.engMap({ pumped: true }), open: B.engMap({ open: true }), openP: B.engMap({ open: true, pumped: true }) };
for (const k in hits) delete hits[k];
let playT = 0;
for (let i = 0; i < n; i++) { lastIn = {}; offRail = -9; wasRail = false; const g = B.play('aimer', 1 + i, maxT, aim, { sigma: 15, refill: 'low', stage }); playT += g.playT; }
console.log(JSON.stringify({ root: ROOT.slice(-20), stage, n, playT: +playT.toFixed(0) }));
for (const [k, h] of Object.entries(hits).sort()) console.log(k, JSON.stringify(h));
