/* Ascent: does the ball go UP, and does it STAY up? (the owner, 2026-11-30: "all game play seems to be concentrated in
   the bottom half of the screen ... the ball crashes into objects and heads right back to the flipper")

   A preload for ascent-bots.js: it watches every step of the bots' real games (not their shot maps) and reports, per
   room, the share of in-play time the ball spends in the room's top half (room-local y < 500), and its TRIPS: each time
   it leaves the flippers going up (above y 720) until it is back below 760, how high it got and how long it was away.

     node -r ./tools/vpinball/ascent-trips.js tools/vpinball/ascent-bots.js play aimer 12 1 600 --sigma=15
     ... --stage=1 for the rocket

   Baseline, 2026-11-30, aimer s15, 12 games (top half of the time / trips reaching the top half / trips back under
   1.5 s / median trip): gym 32% / 52% / 52% / 1.4 s; tank 18% / 62% / 30% / 2.3 s; hall 10.5% / 19% / 74% / 0.5 s;
   engines 21% / 56% / 54% / 1.4 s; fuel tanks 17% / 70% / 50% / 1.5 s; capsule 17% / 48% / 46% / 2.0 s.
*/
const path = require('path');
const SIM = require(path.join(__dirname, '../../lacerta/play.js'));
const st = {}; let trip = null, lastW = null;
const R = (r) => (st[r] = st[r] || { t: 0, top: 0, trips: [] });
const live = new WeakSet(), oL = SIM.launch, oH = SIM.skipTo;
SIM.launch = function (w) { live.add(w); return oL.apply(this, arguments); };
const orig = SIM.stepOnce;
SIM.stepOnce = function (w) {
  const out = orig.apply(this, arguments);
  if (w !== lastW) { trip = null; lastW = w; }
  if (w.phase === 'held') live.add(w);
  if (!live.has(w) || w.phase !== 'play' || w.rail >= 0) { trip = null; return out; }
  const room = w.room, y = w.y - SIM.ROOMS[room].y0, s = R(room);
  s.t += SIM.DT; if (y < 500) s.top += SIM.DT;
  if (trip && trip.room !== room) trip = null;
  if (!trip && y < 720 && w.vy < 0) trip = { room, t0: w.t, minY: y };
  if (trip) { trip.minY = Math.min(trip.minY, y); if (y > 760) { s.trips.push([trip.minY, w.t - trip.t0]); trip = null; } }
  return out;
};
process.on('exit', () => {
  const q = (a, f) => { const b = a.slice().sort((x, y) => x - y); return b.length ? +b[Math.floor((b.length - 1) * f)].toFixed(2) : null; };
  for (const [r, s] of Object.entries(st)) {
    const n = s.trips.length, hi = s.trips.filter((t) => t[0] < 500).length, short = s.trips.filter((t) => t[1] < 1.5).length;
    console.error('trips room ' + r + ' ' + SIM.ROOMS[r].key + ': in play ' + s.t.toFixed(0) + ' s, top half ' + (s.top / s.t * 100).toFixed(1) + '% of the time; ' + n + ' trips, ' + (hi / n * 100).toFixed(0) + '% reach the top half, ' + (short / n * 100).toFixed(0) + '% back under 1.5 s, median trip ' + q(s.trips.map((t) => t[1]), 0.5) + ' s');
  }
});
