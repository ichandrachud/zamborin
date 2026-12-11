// NO BALL THROUGH A SOLID: the drawn junction's solid (the sill, its piers and newels: the height field H the drawing is
// made of) against the ball (radius 15) on every way it moves through the join. A drawing aid; it changes nothing.
//   route  the way up, sampled every unit: up to the door's face, the ball must stand clear of the solid; at the face, its
//          centre must pass within (throat - 15) of the door's axis (else it clips the bezel); past the face it runs in the
//          drawn tunnel (the pier is hollow there), as today it runs under the next room's floor
//   fall   the ball falling back down the drain, run by the game itself: dropped from the upper room's flipper gap (x 264 to
//          336, three speeds across), every frame it spends within 60 of the join, against the drawn solid
//   edge   every place along the lower room's ceiling a ball can be TODAY (its centre 27 in from the join, where today's
//          parts leave a ball room on open floor: probed in today's scene before anything is drawn): clear of the drawn solid
//   the door's throat is a tunnel down its axis (radius r, behind its face): the solid there is hollow
//   known-fail: the route again with the tunnel taken away (it must hit the pier); known-pass: a line across open floor
import { build, JUNCTIONS } from './model.js';
import { heights } from './heights.js';
const R = 15;
function clash(H, x, y, zc, hollow) {     // the deepest the solid stands into the ball at (x, y, zc), over its footprint (0 = clear)
  let worst = 0;
  for (let r = 0; r <= R; r += 1.5) for (let a = 0; a < 2 * Math.PI; a += r ? 0.5 / Math.max(1, r / 3) : 7) {
    const px = x + r * Math.cos(a), py = y + r * Math.sin(a), half = Math.sqrt(Math.max(0, R * R - r * r)), low = zc - half, h = H(px, py);
    if (h <= low + 0.25) continue;
    if (!hollow) { worst = Math.max(worst, h - low); continue; }
    // the column of solid under (px, py), 0..h, less the tunnel: is any of it inside the ball (low .. zc + half)?
    let deep = 0; for (let z = low; z <= Math.min(h, zc + half); z += 0.5) if (!hollow(px, py, z)) deep = Math.max(deep, Math.min(h, zc + half) - z, 0.5);
    worst = Math.max(worst, deep > 0 ? Math.min(h - low, deep) : 0);
  }
  return worst;
}
export async function run(A, j) {
  const S0 = JUNCTIONS[j], yb0 = S0.yb, a = A, w = a.world, T = window.__cmpT;
  // today, before anything is drawn: where along the ceiling a ball has room on open floor
  const xs = []; for (let x = 20; x <= 580; x += 4) xs.push(x);
  const ring = [[0, 0], ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => [7.5 * Math.cos(k * Math.PI / 4), 7.5 * Math.sin(k * Math.PI / 4)]), ...[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((k) => [13.5 * Math.cos(k * Math.PI / 6), 13.5 * Math.sin(k * Math.PI / 6)])];
  const pts = []; for (const x of xs) for (const [dx, dy] of ring) pts.push([x + dx, yb0 + 27 + dy, 60]);
  const hT = heights(A, pts), free = [];
  xs.forEach((x, i) => { const hs = hT.slice(i * ring.length, (i + 1) * ring.length).map((q) => q[2]); const fl = hs[0];
    if (fl > -2 && fl < 3 && hs.every((h) => h < fl + 3)) free.push(x); });
  // the fall, run by the game: the ball dropped from the upper room's flipper gap; its positions near the join
  const fall = [];
  if (S0.throat) for (let x0 = 264; x0 <= 336; x0 += 6) for (const vx of [-60, 0, 60]) {
    Object.assign(w, { phase: 'play', rail: -1, rs_: 0, rv: 0, hold: -1, x: x0, y: yb0 - 70, vx, vy: 120, z: 0 });
    let crossed = false; const P = [];
    for (let k = 0; k < 90 && w.y < yb0 + 70; k++) { T.t += 1000 / 60; a.step(1000 / 60); if (w.phase !== 'play' || w.rail >= 0) break; if (Math.abs(w.y - yb0) < 60) P.push([w.x, w.y]); if (w.y > yb0) crossed = true; }
    if (crossed) fall.push(...P);
  }
  await build(A, j, 0, 1);
  const J = window.__junction, H = J.H, S = J.S, D = S.door, yb = S.yb, SIM = A.SIM, out = { j, route: null, fall: null, edge: null, knownFail: null, knownPass: null };
  const n = D.mount === 'face' || D.mount === 'dome' ? [0, Math.sin(D.lean * Math.PI / 180), Math.cos(D.lean * Math.PI / 180)] : [0, 1, 0];
  const side = (x, y, z) => (y - D.y) * n[2] + (z - D.h) * n[1];       // + in front of the door's face
  const offAx = (x, y, z) => { const dy = y - D.y, dz = z - D.h, s = dy * n[2] + dz * n[1]; return Math.hypot(x - D.x, dy - s * n[2], dz - s * n[1]); };
  // the throat, hollow behind the face: round the door's axis, and on along the ball's own way (as today's rail runs on under the
  // next room's floor, a build bores the pier along it)
  const way = []; const RT = { 0: [2, 0, 420], 1: [5, 0, 200], 4: [9, 250, 560] }[j];
  if (RT) for (let s = RT[1]; s <= RT[2]; s += 1) { const p = SIM.railPos(SIM.RAILS[RT[0]], s); if (side(p[0], p[1], p[2] + R) < 2) way.push([p[0], p[1], p[2] + R]); }
  const nearWay = (x, y, z) => { let m = 1e9; for (const q of way) { const d = (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  const tunnel = (x, y, z) => side(x, y, z) < 0.5 && (offAx(x, y, z) < D.r || nearWay(x, y, z) < D.r);
  const ROUTE = { 0: [2, 0, 420], 1: [5, 0, 200], 4: [9, 250, 560] }[j];
  if (ROUTE) {
    const r = SIM.RAILS[ROUTE[0]], hitAt = []; let hit = 0, worst = 0, crossed = null, prev = null, n0 = 0, hitT = 0;
    for (let s = ROUTE[1]; s <= ROUTE[2]; s += 1) {
      const p = SIM.railPos(r, s), zc = p[2] + R, sd = side(p[0], p[1], zc);
      if (prev && prev[3] > 0 && sd <= 0 && !crossed) { const u = prev[3] / (prev[3] - sd), q = [0, 1, 2].map((i) => prev[i] + ([p[0], p[1], zc][i] - prev[i]) * u);
        const dx = q[0] - D.x, dy = q[1] - D.y, dz = q[2] - D.h; crossed = { at: q.map((v) => Math.round(v * 10) / 10), offAxis: Math.round(Math.hypot(dx, dy - (dy * n[2] + dz * n[1]) * n[2], dz - (dy * n[2] + dz * n[1]) * n[1]) * 10) / 10, allowed: D.r - R }; }
      const c = clash(H, p[0], p[1], zc, tunnel), cT = clash(H, p[0], p[1], zc);
      n0++; if (c > 0) { hit++; worst = Math.max(worst, c); if (hitAt.length < 8) hitAt.push([s, Math.round(p[1] * 10) / 10, Math.round(zc * 10) / 10, Math.round(sd * 10) / 10, Math.round(c * 10) / 10]); }
      if (cT > 0) hitT++;
      prev = [p[0], p[1], zc, sd];
    }
    out.route = { rail: ROUTE[0], samples: n0, hits: hit, deepest: Math.round(worst * 10) / 10, door: crossed, at: hitAt };
    out.knownFail = { what: 'the same route with the drawn tunnel taken away (the pier solid)', hits: hitT };
  } else out.route = { note: { 2: 'thrown straight up through the hatch in the sill (today\'s roof hatch, same centre (258, -14)): the throat is 20, the ball 15', 3: 'the ball drops into the saucer at (201.5, -904) under the door and runs on under the floor (today\'s route, unchanged)', 5: 'the hatch at the arch apex (300, -3004): the way to room 7, not built; the throat is 23' }[j] };
  { const REST = { 2: [[258, -14, 'the hatch\'s axis, the ball dropping in from 40 over the lid to 20 under it', 'axis']], 3: [[201.5, -904, 'the ball at rest in the saucer under the door', 'rest']], 5: [[300, -2972, 'the ball at rest in the saucer proposed under the hatch (room 7, not built)', 'rest'], [300, -3004, 'the ball lifted up the hatch\'s axis from the saucer, out through the throat', 'axis']] }[j] || [];
    out.points = REST.map(([x, y, what, kind]) => { if (kind === 'rest') { const c = clash(H, x, y, R); return { what, hits: c > 0 ? 1 : 0, deepest: Math.round(c * 10) / 10 }; }
      const B = (S.bosses || []).find((b) => Math.hypot(b.x - x, b.y - y) < 10); return { what, throat: D.r, ball: R, clearance: D.r - R, note: 'the drum is turned hollow down its axis (radius ' + D.r + '); the sill field runs under it and is cut there in a build' + (B ? '' : ' (no drum)') }; }); }
  if (S.throat) { let worst = 0, hits = 0; const at = []; for (const [x, y] of fall) { const cc = clash(H, x, y, R); if (cc > 0) { hits++; worst = Math.max(worst, cc); at.push([Math.round(x), Math.round(y - yb), Math.round(cc)]); } }
    const xr = fall.filter((p) => Math.abs(p[1] - yb) < 20).map((p) => p[0]);
    out.fall = fall.length ? { frames: fall.length, across: xr.length ? [Math.round(Math.min(...xr)), Math.round(Math.max(...xr))] : null, throat: S.throat, hits, deepest: Math.round(worst * 10) / 10, at: at.slice(0, 10) }
      : { frames: 0, note: 'no ball falls through this join in the game: a ball drained in a rocket room is lost (play.js ROCKET_DRAIN); the throat is the drain, drawn' }; }
  { let worst = 0, hits = 0, at = []; for (const x of free) { const cc = clash(H, x, yb + 27, R); if (cc > 0) { hits++; worst = Math.max(worst, cc); at.push(x); } }
    out.edge = { placesFreeToday: free.length, of: xs.length, hits, deepest: Math.round(worst * 10) / 10, at: at.slice(0, 12) }; }
  { let hits = 0; for (let x = 120; x <= 480; x += 2) if (clash(H, x, yb + 300, R) > 0) hits++; out.knownPass = { what: 'a line across the lower room\'s open floor, 300 below the join', hits }; }
  return out;
}
