// Ascent: CURVE GRACE (the finishing kit, 2026-12-08; the owner's rule "a table is architecture ... curves, not straight
// runs", and mark 13, "globally very sharp"). Every line the ball meets, room by room, read as a curve: the physics' walls and
// guides (SIM.DRAW.walls, as the renderer draws them), the ramps' and rails' paths seen from above (SIM.RAILS: X, Y), and the slings'
// rubber belts (SIM.SLINGS). Three faults:
//   KINK          a stretch whose radius is under the flipper tip's (SIM.FL[0].r2, 7): a corner sharper than the flipper's
//                 own round end. One per corner, however long; its tightest radius is reported.
//   CURVATURE JUMP a place where the bend changes at once instead of easing in: the curvature 3 before and 3 after differ by
//                 more than a straight meeting a circle of radius 4 tips (28). A corner already counted as a kink is not
//                 counted again for its ends.
//   TANGENT BREAK two pieces that meet end to end (their ends within 1.5) and turn there by more than 8 degrees. (An end
//                 that butts into the middle of another piece, a T, is counted apart: often meant, a guide on a wall.)
// Each curve is resampled every 0.5 along its length; its curvature is the turn over 2 (4 samples) divided by 2.
// It is tried first on curves whose answers are known (a circle and an eased spline: nothing; a hexagon and a square with
// fillets of 3: a kink at every corner; a square with fillets of 12: no kink, a jump at each end of each fillet) and stops,
// failing, if any of them reads wrong.
//   node tools/vpinball/ascent-grace.mjs            the known curves, then the six rooms
//   node tools/vpinball/ascent-grace.mjs --list     and every fault's place (room-local x, y)
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const S = require('../../lacerta/play.js');
const TIP = (S.FL && S.FL[0] && S.FL[0].r2) || 7, H = 0.5, WIN = 2, JW = 3, JUMP = 1 / (4 * TIP), JOIN = 1.5, BREAK = 8, LIST = process.argv.includes('--list');
const ROOMS = ['the gym', 'the pool', 'the hall', 'the pad', 'the fuel tanks', 'the capsule'];

// ---- one curve ----
function resample(P, closed) {
  const Q = []; for (const p of P) { const q = Q[Q.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 1e-6) Q.push([p[0], p[1]]); }
  if (closed && Q.length > 1 && Math.hypot(Q[0][0] - Q[Q.length - 1][0], Q[0][1] - Q[Q.length - 1][1]) < 1e-6) Q.pop();
  const L = closed ? Q.concat([Q[0]]) : Q; let total = 0; const cum = [0];
  for (let i = 1; i < L.length; i++) { total += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]); cum.push(total); }
  const n = Math.max(2, Math.round(total / H)), out = []; let j = 1;
  for (let k = 0; k < (closed ? n : n + 1); k++) { const s = total * k / n; while (j < L.length - 1 && cum[j] < s) j++;
    const a = L[j - 1], b = L[j], u = (s - cum[j - 1]) / ((cum[j] - cum[j - 1]) || 1); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); }
  return { pts: out, len: total, h: total / n };
}
function analyse(P, closed) {
  const { pts, len, h } = resample(P, closed), n = pts.length, at = (i) => (closed ? pts[((i % n) + n) % n] : pts[Math.max(0, Math.min(n - 1, i))]);
  if (len < 2 * WIN) return { len, kinks: [], jumps: [], minR: Infinity };
  // the tangent's angle at each sample, unwrapped; the curvature from the turn over WIN either side
  const th = []; for (let i = 0; i < n; i++) { const a = at(i - 1), b = at(i + 1); th.push(Math.atan2(b[1] - a[1], b[0] - a[0])); }
  const turn = (i, k) => { let d = th[((k % n) + n) % n] - th[((i % n) + n) % n]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const w = Math.max(1, Math.round(WIN / 2 / h)), kap = [];
  for (let i = 0; i < n; i++) { const i0 = closed ? i - w : Math.max(0, i - w), i1 = closed ? i + w : Math.min(n - 1, i + w); kap.push(i1 > i0 ? turn(i0, i1) / ((i1 - i0) * h) : 0); }
  const runs = (flag) => { const R = []; let s = -1; for (let i = 0; i < n; i++) { if (flag[i] && s < 0) s = i; if (!flag[i] && s >= 0) { R.push([s, i - 1]); s = -1; } } if (s >= 0) R.push([s, n - 1]);
    if (closed && R.length > 1 && R[0][0] === 0 && R[R.length - 1][1] === n - 1) { const last = R.pop(); R[0] = [last[0] - n, R[0][1]]; } return R; };
  const kf = kap.map((k) => Math.abs(k) > 1 / (TIP * 0.97));
  const kinks = runs(kf).map(([a, b]) => { let mi = a, m = 0; for (let i = a; i <= b; i++) { const v = Math.abs(kap[((i % n) + n) % n]); if (v > m) { m = v; mi = i; } } return { at: at(mi), r: 1 / m }; });
  const nearK = new Uint8Array(n); runs(kf).forEach(([a, b]) => { for (let i = a - Math.round(JW / h) - w; i <= b + Math.round(JW / h) + w; i++) if (closed || (i >= 0 && i < n)) nearK[((i % n) + n) % n] = 1; });
  const jw = Math.max(1, Math.round(JW / h)), jf = [];
  for (let i = 0; i < n; i++) { if (nearK[i] || (!closed && (i < jw + w || i > n - 1 - jw - w))) { jf.push(false); continue; }
    let b = 0, f = 0; for (let k = 1; k <= jw; k++) { b += kap[((i - k) % n + n) % n]; f += kap[(i + k) % n]; } jf.push(Math.abs(f - b) / jw > JUMP); }
  const jumps = runs(jf).map(([a, b]) => { const m = Math.round((a + b) / 2); let bb = 0, ff = 0; for (let k = 1; k <= jw; k++) { bb += kap[((m - k) % n + n) % n]; ff += kap[(m + k) % n]; }
    return { at: at(m), dk: Math.abs(ff - bb) / jw }; });
  let minR = Infinity; for (const k of kap) if (Math.abs(k) > 1e-9) minR = Math.min(minR, 1 / Math.abs(k));
  return { len, kinks, jumps, minR };
}

// ---- the known curves ----
const circle = (r, n) => Array.from({ length: n }, (_, i) => [r * Math.cos(2 * Math.PI * i / n), r * Math.sin(2 * Math.PI * i / n)]);
const bspline = (C, per) => { const out = [], n = C.length; for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) { const t = k / per, p0 = C[(i + n - 1) % n], p1 = C[i], p2 = C[(i + 1) % n], p3 = C[(i + 2) % n];
  const b0 = (1 - t) ** 3 / 6, b1 = (3 * t ** 3 - 6 * t ** 2 + 4) / 6, b2 = (-3 * t ** 3 + 3 * t ** 2 + 3 * t + 1) / 6, b3 = t ** 3 / 6; out.push([b0 * p0[0] + b1 * p1[0] + b2 * p2[0] + b3 * p3[0], b0 * p0[1] + b1 * p1[1] + b2 * p2[1] + b3 * p3[1]]); } return out; };
const filleted = (P, r) => { const out = [], n = P.length; for (let i = 0; i < n; i++) { const a = P[(i + n - 1) % n], v = P[i], b = P[(i + 1) % n], u1 = [a[0] - v[0], a[1] - v[1]], u2 = [b[0] - v[0], b[1] - v[1]], l1 = Math.hypot(...u1), l2 = Math.hypot(...u2);
  u1[0] /= l1; u1[1] /= l1; u2[0] /= l2; u2[1] /= l2; const half = Math.acos(u1[0] * u2[0] + u1[1] * u2[1]) / 2, tl = r / Math.tan(half), bi = [u1[0] + u2[0], u1[1] + u2[1]], bl = Math.hypot(...bi), c = [v[0] + bi[0] / bl * r / Math.sin(half), v[1] + bi[1] / bl * r / Math.sin(half)];
  const p0 = [v[0] + u1[0] * tl, v[1] + u1[1] * tl], p1 = [v[0] + u2[0] * tl, v[1] + u2[1] * tl]; let a0 = Math.atan2(p0[1] - c[1], p0[0] - c[0]), a1 = Math.atan2(p1[1] - c[1], p1[0] - c[0]), d = a1 - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
  const k = Math.max(6, Math.ceil(Math.abs(d) * r / 0.4)); for (let j = 0; j <= k; j++) { const t = a0 + d * j / k; out.push([c[0] + Math.cos(t) * r, c[1] + Math.sin(t) * r]); } } return out; };
const square = [[0, 0], [80, 0], [80, 80], [0, 80]];
const KNOWN = [
  ['a circle, radius 40', circle(40, 400), { kinks: 0, jumps: 0 }],
  ['an eased spline (closed cubic B-spline round six points)', bspline([[0, 0], [90, -20], [170, 30], [150, 120], [60, 140], [-20, 80]], 60), { kinks: 0, jumps: 0 }],
  ['a hexagon, side 40', circle(40, 6), { kinks: 6 }],
  ['a square with fillets of 3', filleted(square, 3), { kinks: 4 }],
  ['a square with fillets of 12 (no kink; its fillets meet straights)', filleted(square, 12), { kinks: 0, jumps: 8 }],
];
let bad = 0;
console.log('THE KNOWN CURVES (a check that cannot read these right is not reported):');
for (const [name, P, want] of KNOWN) { const r = analyse(P, true), ok = r.kinks.length === want.kinks && (want.jumps == null || r.jumps.length === want.jumps); if (!ok) bad++;
  console.log('  ' + (ok ? 'ok  ' : 'FAIL') + ' ' + name + ': ' + r.kinks.length + ' kinks, ' + r.jumps.length + ' jumps, tightest radius ' + (isFinite(r.minR) ? r.minR.toFixed(1) : '-') + ' (want ' + want.kinks + ' kinks' + (want.jumps != null ? ', ' + want.jumps + ' jumps' : '') + ')'); }
if (bad) { console.log(bad + ' known curves read wrong: no room is reported'); process.exit(1); }

// ---- the rooms' curves ----
const roomOfPts = (P) => { const c = new Array(6).fill(0); for (let i = 1; i < P.length; i++) { const r = S.roomOf((P[i][1] + P[i - 1][1]) / 2); if (r >= 0 && r < 6) c[r] += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); } return c.indexOf(Math.max(...c)); };
const pieces = [];
for (const wl of S.DRAW.walls) { if (wl.pts.some((p) => p[0] < 0 || p[0] > 600)) continue;      // (as the renderer: off the table, not drawn)
  const P = wl.pts.map((p) => [p[0], p[1]]), closed = P.length > 2 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.01;
  pieces.push({ what: 'wall: ' + (wl.kind || 'wall'), P, closed, room: wl.kind === 'side' ? S.roomOf((Math.min(...P.map((p) => p[1])) + Math.max(...P.map((p) => p[1]))) / 2) : roomOfPts(P), fl: wl.fl }); }
// (a rail: the path the ball rides, as sampled, X and Y; its pts are only its control points)
for (const R of S.RAILS || []) { if (!R.X || R.n < 2) continue; const P = Array.from({ length: R.n }, (_, i) => [R.X[i], R.Y[i]]); pieces.push({ what: 'rail: ' + (R.name || R.id), P, closed: false, room: roomOfPts(P), fl: 'rail', rail: true }); }
for (const Sl of S.SLINGS) { if (!Sl.posts || !Sl.belt) continue; const P = [], C = Sl.posts, N = Sl.belt, RH = Sl.rho;
  for (let i = 0; i < 3; i++) { const n0 = N[(i + 2) % 3], n1 = N[i], a0 = Math.atan2(n0[1], n0[0]); let d = Math.atan2(n1[1], n1[0]) - a0; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    const k = Math.max(8, Math.ceil(Math.abs(d) * RH[i] / 0.4)); for (let j = 0; j <= k; j++) { const t = a0 + d * j / k; P.push([C[i][0] + Math.cos(t) * RH[i], C[i][1] + Math.sin(t) * RH[i]]); } }
  pieces.push({ what: 'sling ' + (Sl.side ? 'right' : 'left') + ' (its rubber)', P, closed: true, room: Sl.room, fl: 0 }); }
for (const p of pieces) Object.assign(p, analyse(p.P, p.closed));
// joins: ends of two pieces of a room within JOIN of each other (rails only with rails, walls with walls)
const endT = (p, first) => { const P = p.P, a = first ? P[0] : P[P.length - 1]; let k = first ? 1 : P.length - 2; while (k > 0 && k < P.length - 1 && Math.hypot(P[k][0] - a[0], P[k][1] - a[1]) < 2) k += first ? 1 : -1;
  const b = P[k], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { a, dir: [(b[0] - a[0]) / l, (b[1] - a[1]) / l] }; };      // dir: from the end into the piece
const rows = [];
for (let room = 0; room < 6; room++) {
  const Ps = pieces.filter((p) => p.room === room), breaks = [], tees = []; let joins = 0;
  for (let i = 0; i < Ps.length; i++) for (const fi of [true, false]) { const p = Ps[i]; if (p.closed) continue; const E = endT(p, fi);
    for (let j = 0; j < Ps.length; j++) { const q = Ps[j]; if (!!q.rail !== !!p.rail) continue;
      if (j > i && !q.closed) for (const fj of [true, false]) { const F = endT(q, fj); if (Math.hypot(E.a[0] - F.a[0], E.a[1] - F.a[1]) > JOIN) continue; joins++;
        const ang = Math.acos(Math.max(-1, Math.min(1, -(E.dir[0] * F.dir[0] + E.dir[1] * F.dir[1])))) * 180 / Math.PI;      // (0: one runs straight on into the other)
        if (ang > BREAK) breaks.push({ at: E.a, ang, what: p.what + ' / ' + q.what }); }
      if (j !== i) { const Q = q.P; for (let k = 1; k < Q.length; k++) { const a = Q[k - 1], b = Q[k], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1, t = ((E.a[0] - a[0]) * dx + (E.a[1] - a[1]) * dy) / L2;
        if (t > 0.02 && t < 0.98 && Math.hypot(E.a[0] - a[0] - dx * t, E.a[1] - a[1] - dy * t) < JOIN && Math.min(Math.hypot(E.a[0] - Q[0][0], E.a[1] - Q[0][1]), Math.hypot(E.a[0] - Q[Q.length - 1][0], E.a[1] - Q[Q.length - 1][1])) > JOIN) { tees.push({ at: E.a, what: p.what + ' into ' + q.what }); break; } } } } }
  const kinks = [].concat(...Ps.map((p) => p.kinks.map((k) => Object.assign({ what: p.what }, k)))), jumps = [].concat(...Ps.map((p) => p.jumps.map((k) => Object.assign({ what: p.what }, k))));
  rows.push({ room, n: Ps.length, len: Ps.reduce((s, p) => s + p.len, 0), kinks, jumps, breaks, tees, joins, by: ['wall', 'rail', 'sling'].map((w) => { const q = Ps.filter((p) => p.what.startsWith(w)); return [w, q.length, q.reduce((s, p) => s + p.kinks.length, 0), q.reduce((s, p) => s + p.jumps.length, 0)]; }) });
}
const y0 = (r) => S.ROOMS[r].y0, loc = (r, p) => Math.round(p[0]) + ',' + Math.round(p[1] - y0(r));
console.log('\nTHE ROOMS (the flipper tip ' + TIP + '; a jump is a bend that changes by over 1/' + Math.round(1 / JUMP) + ' at once; a break, ends meeting at over ' + BREAK + ' degrees):');
console.log('  room             pieces  length  kinks  jumps  breaks (of joins)  tees   kinks / jumps: walls, rails, slings');
for (const r of rows) console.log('  ' + ROOMS[r.room].padEnd(16) + String(r.n).padStart(6) + String(Math.round(r.len)).padStart(8) + String(r.kinks.length).padStart(7) + String(r.jumps.length).padStart(7) + (String(r.breaks.length) + ' (' + r.joins + ')').padStart(18) + String(r.tees.length).padStart(7) + '   ' + r.by.map(([w, n, k, j]) => k + '/' + j).join(', '));
const tot = rows.reduce((s, r) => [s[0] + r.kinks.length, s[1] + r.jumps.length, s[2] + r.breaks.length], [0, 0, 0]);
console.log('  all six: ' + tot[0] + ' kinks, ' + tot[1] + ' curvature jumps, ' + tot[2] + ' tangent breaks');
for (const r of rows) { const tight = r.kinks.slice().sort((a, b) => a.r - b.r).slice(0, LIST ? 1e9 : 3);
  console.log('  ' + ROOMS[r.room] + ': tightest ' + (tight.map((k) => k.what + ' r ' + k.r.toFixed(1) + ' at ' + loc(r.room, k.at)).join('; ') || 'none'));
  if (LIST) { for (const j of r.jumps) console.log('      jump ' + j.what + ' ' + (1 / j.dk).toFixed(0) + ' at ' + loc(r.room, j.at)); for (const b of r.breaks) console.log('      break ' + b.what + ' ' + b.ang.toFixed(0) + ' deg at ' + loc(r.room, b.at)); for (const t of r.tees) console.log('      tee ' + t.what + ' at ' + loc(r.room, t.at)); } }
