// THE SLABS' TOPS (junction-organic v2, 2026-12-10), a drawing aid: each deck's outline and its top (inset by the round, as
// slab() builds it, folded points left out by unfold()) must triangulate to its own area with no crossing; v2's right deck
// covered 2389 of 5455 before unfold (a hole in the deck the picture showed as a dark wedge).   node tri-check.js organic.js
const fs = require('fs'); const src = fs.readFileSync(process.argv[2], 'utf8');
const grab = (name) => { const m = src.match(new RegExp('^function ' + name + '[\\s\\S]*?^}', 'm')); return m[0]; };
const Dsrc = src.match(/^export const D = \{[\s\S]*?^\};/m)[0];
eval(['catmull', 'closedCurve', 'openCurve', 'earcut2', 'unfold'].map(grab).join('\n') + '\n' + Dsrc.replace("export const D", "global.D") + '\nglobal.earcut2=earcut2; global.unfold=unfold; global.closedCurve=closedCurve; global.openCurve=openCurve;');
eval(src.match(/^function DECKR[^\n]*/m)[0].replace('function DECKR', 'global.DECKR = function'));
const area = (P) => { let A = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; } return A / 2; };
for (const [nm, P0] of [['deckR', DECKR()], ['deckL', closedCurve(D.deckLout, 72)], ['pier', closedCurve(D.pier.pts, 72)]]) {
  let P = P0.map((p) => [p[0], p[1]]); if (Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.01) P.pop(); if (area(P) < 0) P.reverse();
  const T = earcut2(P); let s = 0; for (const [i, j, k] of T) s += Math.abs(area([P[i], P[j], P[k]]));
  // self-intersections
  let X = 0; const n = P.length; for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n]; const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) X++; }
  console.log(nm, 'pts', n, 'area', area(P).toFixed(0), 'tris', T.length, 'sum', s.toFixed(0), 'selfX', X);
}
// the slab's TOP: the outline inset by the round (bb 5), as slab() builds it
const inset = (pts, bb) => { let P = pts.map((p) => [p[0], p[1]]); if (Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.01) P.pop(); P = P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 0.6); while (P.length > 3 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.6) P.pop(); if (area(P) < 0) P.reverse(); const n = P.length;
  const N = P.map((p, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n]; const e1 = [p[0] - a[0], p[1] - a[1]], e2 = [c[0] - p[0], c[1] - p[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2]; let m = [n1[0] + n2[0], n1[1] + n2[1]]; const lm = Math.hypot(...m) || 1; m = [m[0] / lm, m[1] / lm]; const k = Math.min(2, 1 / Math.max(0.5, m[0] * n2[0] + m[1] * n2[1])); return [m[0], m[1], k]; });
  return P.map((p, i) => [p[0] - N[i][0] * N[i][2] * bb, p[1] - N[i][1] * N[i][2] * bb]); };
for (const [nm, P0] of [['deckR', DECKR()], ['deckL', closedCurve(D.deckLout, 72)], ['pier', closedCurve(D.pier.pts, 72)]]) {
  const P1 = inset(P0, 5), K = unfold(P0.filter((p, i) => i === 0 || Math.hypot(p[0] - P0[i - 1][0], p[1] - P0[i - 1][1]) > 0.6).slice(0, P1.length), P1), P = K.map((q) => P1[q]); const T = earcut2(P); let s = 0; for (const [i, j, k] of T) s += Math.abs(area([P[i], P[j], P[k]]));
  let X = 0; const n = P.length; for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n]; const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) X++; }
  console.log('TOP', nm, 'area', area(P).toFixed(0), 'tris', T.length, 'sum', s.toFixed(0), 'selfX', X);
}
for (const [nm, P0] of [['deckR', DECKR()], ['deckL', closedCurve(D.deckLout, 72)]]) { const P = inset(P0, 5), n = P.length;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) { if (i === 0 && j === n - 1) continue; const a = P[i], b = P[(i + 1) % n], c = P[j], d = P[(j + 1) % n]; const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) console.log(nm, i, j, a.map(Math.round), b.map(Math.round), c.map(Math.round), d.map(Math.round)); }
  // short edges in the source outline
  let Q = P0.map((p) => [p[0], p[1]]); for (let i = 0; i < Q.length; i++) { const l = Math.hypot(Q[(i + 1) % Q.length][0] - Q[i][0], Q[(i + 1) % Q.length][1] - Q[i][1]); if (l < 0.3) console.log(nm, 'short edge', i, l.toFixed(3), Q[i].map((v) => v.toFixed(1))); } }
