// THE PIER'S FIT (junction-organic v2, 2026-12-10), a drawing aid: a candidate outline for the pier and the chair's place
// against the tube ride's own path (its ball 15 round; keep the outline 20 clear: the coping and bullnose stand ~4 proud),
// the gym's top band (the front's y at each x: keep it at or above 2011 where the gym's ball runs), the chair's four feet on
// the pier, and the longest level stretch of its front. The ride's path: tube.json from jshot.mjs probe (S.railPos of rail 0).
//   node fit-pier.js '<pier control points>' '[chairX, chairY, turn]' <tube.json>
const fs = require('fs'); const src = fs.readFileSync(require('path').join(__dirname, 'organic.js'), 'utf8');
eval(src.match(/^function catmull[\s\S]*?^}/m)[0].replace('function catmull', 'global.catmull = function'));
const ride = JSON.parse(fs.readFileSync(process.argv[4])).out.map((p) => [p[1], p[2]]);
const R = []; for (let i = 0; i + 1 < ride.length; i++) for (let t = 0; t < 1; t += 0.1) R.push([ride[i][0] + (ride[i + 1][0] - ride[i][0]) * t, ride[i][1] + (ride[i + 1][1] - ride[i][1]) * t]);
const [pier, chair] = [JSON.parse(process.argv[2]), JSON.parse(process.argv[3])];
const c = catmull(pier, true, 900);
let m = 1e9; for (const p of c) for (const r of R) m = Math.min(m, Math.hypot(p[0] - r[0], p[1] - r[1]));
const inside = (x, y) => { let w = false; for (let i = 0, j = c.length - 1; i < c.length; j = i++) { const [xi, yi] = c[i], [xj, yj] = c[j]; if (((yi > y) != (yj > y)) && (x < (xj - xi) * (y - yi) / (yj - yi) + xi)) w = !w; } return w; };
const [cx, cy, t] = chair, a = t * Math.PI / 180;
const legs = [[-27, -24], [27, -24], [-27, 24], [27, 24]].map(([dx, dy]) => [cx + dx * Math.cos(a) + dy * Math.sin(a), cy - dx * Math.sin(a) + dy * Math.cos(a)]);
const feet = legs.map(([x, y]) => [0, 60, 120, 180, 240, 300].every((q) => inside(x + 6 * Math.cos(q * Math.PI / 180), y + 6 * Math.sin(q * Math.PI / 180))));
const front = []; for (let x = 436; x <= 560; x += 6) { const ys = c.filter((p) => Math.abs(p[0] - x) < 0.8).map((p) => p[1]); front.push(x + ':' + (ys.length ? Math.max(...ys).toFixed(0) : '-')); }
const back = []; for (let x = 450; x <= 600; x += 25) { const ys = c.filter((p) => Math.abs(p[0] - x) < 0.8).map((p) => p[1]); back.push(x + ':' + (ys.length ? Math.min(...ys).toFixed(0) : '-')); }
console.log('ride clear', m.toFixed(1), '| feet', feet.join(','), legs.map((l) => l.map(Math.round).join(',')).join(' '));
console.log('front', front.join(' ')); console.log('back', back.join(' '));
// the longest level stretch of the front (y within +-1.5, x 436..600)
{ const F = []; for (let x = 436; x <= 600; x += 1) { const ys = c.filter((p) => Math.abs(p[0] - x) < 0.6).map((p) => p[1]); if (ys.length) F.push([x, Math.max(...ys)]); }
  let best = 0, at = null; for (let i = 0; i < F.length; i++) { let lo = F[i][1], hi = F[i][1], j = i; while (j + 1 < F.length && Math.max(hi, F[j + 1][1]) - Math.min(lo, F[j + 1][1]) <= 3) { j++; lo = Math.min(lo, F[j][1]); hi = Math.max(hi, F[j][1]); } if (F[j][0] - F[i][0] > best) { best = F[j][0] - F[i][0]; at = F[i][0]; } }
  console.log('level run', best, 'from x', at); }
