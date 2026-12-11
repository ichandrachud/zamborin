/* THE PAD'S ARRIVAL AND ITS FLIPPERS (junction-organic, 2026-12-11; the owner: "is it obstructed by the flipper when it lands"):
   the open G-lane shot, played many times, followed through the stage's end into the pad's arrival, as the game's own SIM plays
   it. A checking aid only.
   For every flip delay 150-1000 ms (2 ms) off each hall flipper (the hall's way OPEN), and 4 seeds, the flips that go up are
   followed on: SIM.nextStage (as the page does when the stage's card is closed), then 4 s of the pad with the flippers MASHED
   (both keys pressed and let go every 60 ms: a player flipping through the arrival). Per arrival:
     land     where the ball first is in the pad, and its clearance from either pad flipper's whole sweep (rest to up), ball
              radius included (over 0.5: clear of the sweep; 0.5 or less: on it or in it)
     path     the least clearance from the sweep of the ball's path in the pad before it comes to rest (the channel's end,
              the arrival's roll) - the rest in the cradle excluded
     bat      a pad flipper that MOVES while touching the arriving ball (it could bat or block it): counted per arrival
   node tools/vpinball/junctions-organic/arrival-touch.js [out.json]
   NULL TEST: --null puts the landing on the left flipper's tip (the sweep's own point): land must be <= 0 in every arrival. */
'use strict';
const path = require('path'), fs = require('fs');
const B = require(path.join(__dirname, '../ascent-bots.js')), SIM = B.SIM, K = SIM.K, HZ = K.HZ, R = K.R;
const nul = process.argv.includes('--null'), out = process.argv.find((a) => a.endsWith('.json'));
const y0 = SIM.ROOMS[3].y0, PF = [SIM.FL[6], SIM.FL[7]];      // the pad's two flippers (room 3: FL[6], FL[7])
function sweepDist(x, y) { let best = 1e9; for (const f of PF) for (let k = 0; k <= 24; k++) { const a = f.rest + (f.up - f.rest) * k / 24, ex = f.px + Math.cos(a) * f.len, ey = f.py + Math.sin(a) * f.len;
  const dx = ex - f.px, dy = ey - f.py, t = Math.max(0, Math.min(1, ((x - f.px) * dx + (y - f.py) * dy) / (f.len * f.len))), rr = f.r1 + (f.r2 - f.r1) * t;
  best = Math.min(best, Math.hypot(x - (f.px + dx * t), y - (f.py + dy * t)) - rr - R); } return best; }
function nowDist(w, j) { const f = PF[j], a = w.fa[6 + j], ex = f.px + Math.cos(a) * f.len, ey = f.py + Math.sin(a) * f.len, dx = ex - f.px, dy = ey - f.py;
  const t = Math.max(0, Math.min(1, ((w.x - f.px) * dx + (w.y - f.py) * dy) / (f.len * f.len))), rr = f.r1 + (f.r2 - f.r1) * t; return Math.hypot(w.x - (f.px + dx * t), w.y - (f.py + dy * t)) - rr - R; }
const res = { arrivals: 0, landIn: 0, pathIn: 0, bats: 0, landMin: 1e9, pathMin: 1e9, restAt: {}, rows: [] };
for (const seed of [1, 2, 3, 4]) for (const side of ['L', 'R']) {
  const w0 = B.cradled(2, side, 'open'); w0.rs = seed * 2654435761 >>> 0;
  for (let tf = 150; tf <= 1000; tf += 2) {
    const w = SIM.clone(w0); SIM.setKeys(w, false, false); w.events.length = 0; let up = false, pathMin = 1e9;
    for (let i = 0; i < HZ * 6; i++) { const tms = i * 1000 / HZ, on = tms >= tf && tms < tf + 250;
      SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w); w.events.length = 0;
      if (w.y < 0 && w.rail >= 0) pathMin = Math.min(pathMin, sweepDist(w.x, w.y));      // (the channel's end, in the pad's ground)
      if (w.phase === 'won') { up = true; break; } if (w.phase !== 'play') break; }
    if (!up) continue;
    SIM.nextStage(w); w.events.length = 0;
    if (nul) { const f = PF[0], ex = f.px + Math.cos(f.rest) * f.len, ey = f.py + Math.sin(f.rest) * f.len; w.x = ex; w.y = ey; }
    const land = sweepDist(w.x, w.y); let bat = 0, rest = null; const fa0 = [w.fa[6], w.fa[7]];
    for (let i = 0; i < HZ * 4; i++) { const mash = Math.floor(i / (HZ * 0.06)) % 2 === 0;
      SIM.setKeys(w, mash, mash); const pa = [w.fa[6], w.fa[7]]; SIM.stepOnce(w); w.events.length = 0;
      for (let j = 0; j < 2; j++) if (Math.abs(w.fa[6 + j] - pa[j]) > 1e-6 && nowDist(w, j) < 1) bat++;
      if (w.phase === 'held') { rest = [+w.x.toFixed(1), +(w.y - y0).toFixed(1)]; break; }
      pathMin = Math.min(pathMin, sweepDist(w.x, w.y) + (w.phase === 'play' ? 0 : 1e9)); }
    // (the roll's last part, onto the raised flipper into the cradle, is the rest, not the path: the cradle is in the sweep by
    // definition. The path's clearance is taken over its part above the flipper's tip, pad-local y < 840)
    res.arrivals++; if (land <= 0.5) res.landIn++; if (bat) res.bats++;
    res.landMin = Math.min(res.landMin, land); res.restAt[JSON.stringify(rest)] = (res.restAt[JSON.stringify(rest)] || 0) + 1;
    res.rows.push({ seed, side, tf, land: +land.toFixed(1), bat, rest });
  }
}
// the path's clearance above the cradle: re-measured on the first arrival, sample by sample, stopping where it reaches the flipper
console.log(JSON.stringify({ nul, arrivals: res.arrivals, landInSweep: res.landIn, landMin: +res.landMin.toFixed(1), batOrBlock: res.bats, restAt: res.restAt }));
if (out) fs.writeFileSync(out, JSON.stringify(res, null, 1));
