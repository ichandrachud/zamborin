/* EVERY JOIN'S SHOT WINDOW (junction-organic, 2026-12-11): how wide each room's way up is, off each flipper, as the game's own SIM
   plays it. A drawing and checking aid only: the game is unchanged.
   From a ball cradled on each flipper (ascent-bots.js cradled(), the way up OPEN), every flip delay from 150 to 1000 ms in 2 ms
   steps (the gym's shot-B.json sweep). Each flip is followed for 5 s:
     up_ms  the flips that leave the room upward (the next room, the next stage, or the room's won state)
     in_ms  the flips that get onto the way up's first rail at all (its mouth taken; a weak one may roll back): the way's
            first rail is the one the up flips rode first (named in 'rail')
   One flip covers 2 ms, so 50 flips is a 100 ms window. tf: the first and last flip delay that went up.
     node tools/vpinball/junctions-organic/shotwin.js <out.json> [rooms, default 0,1,2,3,4] [--shut]
   CHECK OF THE CHECK: the gym (room 0) was measured at 100 ms off the right flipper and 32 off the left when its channel was
   built (9bb92ca); this must give about that. NULL TEST: --shut must give up_ms 0 in every room. */
'use strict';
const path = require('path'), fs = require('fs');
const B = require(path.join(__dirname, '../ascent-bots.js')), SIM = B.SIM, HZ = SIM.K.HZ;
const out = process.argv[2] || 'shotwin.json';
const rooms = (process.argv[3] && !process.argv[3].startsWith('--') ? process.argv[3] : '0,1,2,3,4').split(',').map(Number);
const shut = process.argv.includes('--shut');
const res = { shut, rooms: {} };
for (const room of rooms) {
  const r = {};
  for (const side of ['L', 'R']) {
    const w0 = B.cradled(room, side, shut ? 'closed' : 'open'), flips = [];
    for (let tf = 150; tf <= 1000; tf += 2) {
      const w = SIM.clone(w0); SIM.setKeys(w, false, false); w.events.length = 0; const st = w.g.stage || 0; let up = false; const rails = [];
      for (let i = 0; i < HZ * 5; i++) { const tms = i * 1000 / HZ, on = tms >= tf && tms < tf + 250;
        SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w); w.events.length = 0;
        if (w.rail >= 0 && !rails.includes(w.rail)) rails.push(w.rail);
        if (w.room > room || (w.g.stage || 0) > st || w.phase === 'won' || w.stats.graduated) { up = true; break; }
        if (w.phase !== 'play') break; }
      flips.push({ tf, up, rails });
    }
    const cnt = {}; for (const f of flips) if (f.up && f.rails.length) cnt[f.rails[0]] = (cnt[f.rails[0]] || 0) + 1;
    const way = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0];
    const ups = flips.filter((f) => f.up), ins = way != null ? flips.filter((f) => f.rails.includes(+way)) : [];
    r[side] = { in_ms: ins.length * 2, up_ms: ups.length * 2, tf: ups.length ? [ups[0].tf, ups[ups.length - 1].tf] : null, rail: way != null ? SIM.RAILS[+way].name : null };
  }
  res.rooms[room] = r; console.log('room', room, shut ? 'SHUT' : 'open', 'L in/up', r.L.in_ms, r.L.up_ms, r.L.rail, ' R in/up', r.R.in_ms, r.R.up_ms, r.R.rail, r.R.tf);
}
fs.writeFileSync(out, JSON.stringify(res, null, 1));
