/* Ascent: how much of each room has something to hit (the owner, 2026-11-29: "the bumpers and flags and such are not
   using the real estate of the screen. Everything is clustered and almost 80% of the interface is empty").

   For each room, the play area above the slings (wall to wall, local y 12-730) in 10-unit cells. A cell is IN PLAY
   within D (45: a ball and a half) of the outline of something to hit: a bumper, drop or standup target, a canister or
   scoop, a top lane, a ramp's mouth, the treadmill, a bubble column, the centrifuge's ring. A raised ramp's path is not
   a target (the ball runs under it); withRailsPct counts it too. zonesOf12 splits the area into 3 columns x 4 rows and
   counts the zones with a target in them; topHalfTargets counts targets above local y 370.

   Measured 2026-11-29 (D 45): gym 30% in play, 7/12 zones; tank 42%, 9/12; hall 52%, 5/12; the rocket's three grey-box
   rooms 13%, 4-5/12, five targets each, one in the top half.

   Usage: node tools/vpinball/look/space.js        (D=30 node ... for a tighter reach)
*/
const SIM = require('../../../lacerta/play.js');
const D = +(process.env.D || 45);
const names = ['gym', 'tank', 'hall', 'pad', 'tanks', 'capsule'];
const out = [];
for (let r = 0; r < 6; r++) {
  const R0 = SIM.ROOMS[r], y0 = R0.y0, T = [];   // targets: {kind, d(x,y)}
  const seg = (ax, ay, bx, by) => (x, y) => { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9; let t = ((x - ax) * dx + (y - ay) * dy) / L2; t = Math.max(0, Math.min(1, t)); return Math.hypot(x - ax - dx * t, y - ay - dy * t); };
  const circ = (cx, cy, rr) => (x, y) => Math.max(0, Math.hypot(x - cx, y - cy) - rr);
  const inR = (y) => SIM.roomOf(y) === r;
  SIM.BUMPERS.forEach(([x, y, rr, room]) => { if (room === r) T.push({ k: 'bumper', x, y, f: circ(x, y, rr) }); });
  SIM.DROPS.forEach(([x, y, dx, dy, h]) => { if (inR(y)) T.push({ k: 'drop', x, y, f: seg(x - dx * h, y - dy * h, x + dx * h, y + dy * h) }); });
  SIM.STANDS.forEach(([x, y, dx, dy, h]) => { if (inR(y)) T.push({ k: 'stand', x, y, f: seg(x - dx * h, y - dy * h, x + dx * h, y + dy * h) }); });
  SIM.SAUCERS.forEach((s) => { if (s.room === r) T.push({ k: s.kind, x: s.x, y: s.y, f: circ(s.x, s.y, s.cap) }); });
  SIM.LANES.forEach((L) => { if (L.room === r) L.x.forEach((x) => T.push({ k: 'lane', x, y: L.y, f: seg(x, L.y - 20, x, L.y + 20) })); });
  [SIM.RAMP_G, SIM.RAMP_P, SIM.LOAD, SIM.RAMP_E, SIM.RAMP_T, SIM.RAMP_O].forEach((rl) => { if (rl.gate && inR(rl.Y[0])) T.push({ k: 'mouth:' + rl.name, x: rl.X[0], y: rl.Y[0], f: seg(rl.gate[0][0], rl.gate[0][1], rl.gate[1][0], rl.gate[1][1]) }); });
  SIM.BELTS.forEach((B) => { if (B.room === r) T.push({ k: 'belt', x: (B.x0 + B.x1) / 2, y: B.y, f: seg(B.x0, B.y, B.x1, B.y) }); });
  if (r === 1) SIM.VENTS.forEach((V) => T.push({ k: 'vent', x: V.cx, y: (V.y0 + V.y1) / 2, f: (x, y) => Math.hypot(Math.max(V.x0 - x, 0, x - V.x1), Math.max(V.y0 - y, 0, y - V.y1)) }));
  if (r === 2) T.push({ k: 'centrifuge', x: SIM.CF.hx, y: SIM.CF.hy, f: (x, y) => Math.abs(Math.hypot(x - SIM.CF.hx, y - SIM.CF.hy) - SIM.CF.A) - 14 });
  // raised rails crossing this room (anything up off the playfield, z > 8)
  const railPts = []; SIM.RAILS.forEach((rl) => { for (let i = 0; i < rl.n; i += 2) if (rl.Z[i] > 8 && inR(rl.Y[i])) railPts.push([rl.X[i], rl.Y[i]]); });
  const xl = R0.xl, xr = R0.xr, ya = y0 + 12, yb = y0 + 730, C = 10;
  let n = 0, hit = 0, hitR = 0; const zones = new Set(), zonesT = new Set();
  const ZC = 3, ZR = 4;
  for (let y = ya + C / 2; y < yb; y += C) for (let x = xl + C / 2; x < xr; x += C) {
    n++;
    const near = T.some((t) => t.f(x, y) < D);
    const nearR = near || railPts.some(([px, py]) => Math.hypot(px - x, py - y) < 26);
    if (near) hit++; if (nearR) hitR++;
  }
  T.forEach((t) => { if (t.y >= ya && t.y < yb) { const zx = Math.min(ZC - 1, Math.floor((t.x - xl) / (xr - xl) * ZC)), zy = Math.min(ZR - 1, Math.floor((t.y - ya) / (yb - ya) * ZR)); zonesT.add(zy * ZC + zx); } });
  // the top half: how many targets sit in local y 12-370
  const top = T.filter((t) => t.y - y0 < 370).length;
  const kinds = {}; T.forEach((t) => { const k = t.k.split(':')[0]; kinds[k] = (kinds[k] || 0) + 1; });
  out.push({ room: names[r], targets: T.length, kinds, inPlayPct: +(100 * hit / n).toFixed(0), emptyPct: +(100 - 100 * hit / n).toFixed(0), withRailsPct: +(100 * hitR / n).toFixed(0), zonesOf12: zonesT.size, topHalfTargets: top });
}
console.log(JSON.stringify(out, null, 0).replace(/\},\{/g, '},\n{'));
