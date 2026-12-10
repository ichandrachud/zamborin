/* THE GYM'S SHOT FAN (junction-organic v4, 2026-12-11): a drawing aid, the game unchanged. From a ball cradled on each
   flipper (ascent-bots.js cradled(), the gym's way up shut), every flip delay in 2 ms steps (the drill maps' sweep), the
   ball's path for up to 2.5 s after the flip, as the game's own SIM plays it: where a channel's mouth can be put so the
   flippers make it, and how wide its window is. Each flip also carries the parts it reached (misOutcome, the missions' map),
   so the gym's own shots' windows come from the same flips.
     node tools/vpinball/junctions-organic/fan.js <out.json> [--empty=<what>]
   --empty=deck   (scratch only) the walls and posts that a drawn channel would take away are left out of the physics for the
                  fan: the deck's TOP lane guides, the medicine balls, the ROPE rail; the paths then show where a ball goes
                  with them gone. The game's files are never written. */
'use strict';
const path = require('path'), fs = require('fs');
const B = require(path.join(__dirname, '../ascent-bots.js')), SIM = B.SIM, K = SIM.K, HZ = K.HZ;
const out = process.argv[2] || 'fan.json';
const empty = (process.argv.find((a) => a.startsWith('--empty=')) || '').slice(8);
if (empty) {
  // a segment or post is taken out by moving it far off the table (the arrays are the SIM's own; this process only)
  const gone = (s) => { for (let i = 0; i < 4; i++) s[i] = -5000 - i; };
  let n = 0;
  if (empty.includes('deck')) {
    for (const s of SIM.SEG) { const fl = s[7]; if (fl === 1 && Math.max(s[1], s[3]) < 2140 && Math.min(s[1], s[3]) > 2050) { gone(s); n++; } }
    for (const s of SIM.SEG) if (s[6] === 2 && Math.abs(s[0] - 248) < 1 && Math.abs(s[1] - 2297) < 1) { gone(s); n++; }
    for (const c of SIM.CIRC) if (c[5] === 1 && c[1] > 2150 && c[1] < 2270 && c[0] < 160) { c[0] = -5000; c[1] = -5000; n++; }
  }
  console.error('empty', empty, n, 'parts out');
}
const room = 0, y0 = SIM.ROOMS[room].y0;
const res = { room, y0, empty, sides: {} };
for (const side of ['L', 'R']) {
  const w0 = B.cradled(room, side, 'closed'), rows = [];
  for (let tf = 150; tf <= 1000; tf += 2) {
    const w = SIM.clone(w0); SIM.setKeys(w, false, false); w.events.length = 0;
    const P = [], rides = []; let up = false, end = 'time';
    for (let i = 0; i < HZ * 3.5; i++) {
      const tms = i * 1000 / HZ, on = tms >= tf && tms < tf + 250;
      SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w); w.events.length = 0;
      if (tms >= tf && (i % 2 === 0)) P.push([+w.x.toFixed(1), +w.y.toFixed(1), +(w.z || 0).toFixed(1), w.fl, w.rail, Math.round(w.vx), Math.round(w.vy)]);   // (every 2 steps: x, y, z, floor, rail, vx, vy)
      if (w.phase !== 'play') { end = w.phase; break; }
      if (w.room !== room) { end = 'room' + w.room; break; }
      if (w.hold >= 0) { end = 'hold:' + SIM.SAUCERS[w.hold].kind; break; }
      if (w.rail >= 0 && !rides.includes(SIM.RAILS[w.rail].name)) rides.push(SIM.RAILS[w.rail].name);   // (a ride is followed on: the climbing ramp puts the ball on the deck)
      if (w.y < y0 + 760) up = true;
      if (up && w.rail < 0 && w.y > y0 + 840 && tms > tf + 250) { end = 'back'; break; }
      if (tms > tf + 2500) break;
    }
    rows.push({ tf, end, rides, P });
  }
  res.sides[side] = rows;
}
// the parts each flip reached (the missions' map, 2 ms steps, 3 s): the gym's own shots' windows
const mm = B.misMap(room), wins = {};
for (const side of ['L', 'R']) for (const r of mm[side]) for (const p of r.r) { wins[p] = wins[p] || { L: 0, R: 0 }; wins[p][side] += 2; }
res.misWin = wins;
fs.writeFileSync(out, JSON.stringify(res));
console.log('fan ->', out, Object.entries(wins).sort((a, b) => (b[1].L + b[1].R) - (a[1].L + a[1].R)).map(([k, v]) => k + ' ' + v.L + '/' + v.R).join(', '));
