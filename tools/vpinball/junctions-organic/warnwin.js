/* THE HALL'S WARNING LIGHTS, HOW HARD TO HIT (junction-organic v5, 2026-12-11: the owner circled the bank as in the way of the
   ball coming back out of the G-lane's opening; it moved up the pump room's face). A checking aid only.
   From a ball cradled on each hall flipper (ascent-bots.js cradled(), the way shut), every flip delay from 150 to 1000 ms in
   2 ms steps; each flip followed 3 s: hit_ms, the flips that knock down any of the bank's three targets (ids 31-33), and
   per target. One flip covers 2 ms.
     node tools/vpinball/junctions-organic/warnwin.js [--null]
   NULL TEST: --null starts every flip with the bank already down (not standing): it must give 0. */
'use strict';
const path = require('path');
const B = require(path.join(__dirname, '../ascent-bots.js')), SIM = B.SIM, HZ = SIM.K.HZ, nul = process.argv.includes('--null');
for (const side of ['L', 'R']) {
  const w0 = B.cradled(2, side, 'closed'); let hits = 0; const per = [0, 0, 0];
  for (let tf = 150; tf <= 1000; tf += 2) {
    const w = SIM.clone(w0); SIM.setKeys(w, false, false); w.events.length = 0; for (const k of [31, 32, 33]) w.drops[k] = nul ? 0 : 1;
    let hit = false;
    for (let i = 0; i < HZ * 3; i++) { const tms = i * 1000 / HZ, on = tms >= tf && tms < tf + 250;
      SIM.setKeys(w, on && side === 'L', on && side === 'R'); const was = [31, 32, 33].map((k) => w.drops[k]); SIM.stepOnce(w); w.events.length = 0;
      [31, 32, 33].forEach((k, j) => { if (was[j] && !w.drops[k]) { hit = true; per[j]++; } }); if (hit || w.phase !== 'play') break; }
    if (hit) hits++; }
  console.log(JSON.stringify({ side, nul, hit_ms: hits * 2, perTarget: per }));
}
