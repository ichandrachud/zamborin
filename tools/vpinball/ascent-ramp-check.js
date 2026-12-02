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
   ROOT=<a copy of the repo> runs it on another version (the before and after). */
'use strict';
const ROOT = process.env.ROOT || require('path').join(__dirname, '..', '..');
const B = require(ROOT + '/tools/vpinball/ascent-bots.js');
const SIM = B.SIM, K = SIM.K, R = K.R, RT = 2 * R + 3.5;
const stage = +(process.argv[2] || 0), n = +(process.argv[3] || 20), maxT = +(process.argv[4] || 600);
const rails = SIM.RAILS;
const plastic = (r) => r.name === 'load' || (r.name === 'rampG' && r.Y.length && true);
const hits = {}; let lastIn = {}, offRail = -9, wasRail = false;
const step0 = SIM.stepOnce;
SIM.stepOnce = (w) => {
  step0(w);
  if (w.rail >= 0) { wasRail = true; return; }
  if (wasRail) { offRail = w.t; wasRail = false; }
  if (w.phase !== 'play' || w.hold >= 0 || w.t - offRail < 0.35) return;
  rails.forEach((r) => {
    if (Math.abs(w.y - r.Y[0]) > 1400 && Math.abs(w.y - r.Y[r.n - 1]) > 1400) return;
    // in front of the mouth, or past the end: not inside it
    if (r.t0 && (w.x - r.X[0]) * r.t0[0] + (w.y - r.Y[0]) * r.t0[1] < 0) return;
    if ((w.x - r.X[r.n - 1]) * r.t1[0] + (w.y - r.Y[r.n - 1]) * r.t1[1] > 0) return;
    // the nearest point of the path; the first 18 past the mouth are its flap, flush with the table
    let bi = -1, bd = 1e9;
    for (let i = 0; i < r.n; i++) { const d = Math.hypot(w.x - r.X[i], w.y - r.Y[i]); if (d < bd) { bd = d; bi = i; } }
    let best = null;
    if (bi >= 0 && r.S[bi] >= 18) {
      // (heights from the floor the ball is on: the engines' skirt is 56 up; a line under the floor, a chute or a pipe, holds nothing)
      const z = r.Z[bi] - (w.fl === 1 && w.room === 3 && SIM.EP.deck ? SIM.EP.deck : w.fl === 1 && w.room === 4 && SIM.FP ? SIM.FP.deck : w.fl === 1 && w.room === 5 && SIM.CP ? SIM.CP.deck : 0), d = bd, pl = r.name === 'load' || (r.name === 'rampG' && r.Y[bi] > 2032);
      if (r.Z[bi] < 0 || (r.flat && r.Z[bi] <= 0)) return;      // (a lift's end flush with the floor is its hatch)
      const inside = pl ? (d < (r.skirtW || 33) + R - 2 && z < 2 * R + 3) : (d * d + z * z < RT * RT);
      if (inside) best = { s: r.S[bi], z };
    }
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
