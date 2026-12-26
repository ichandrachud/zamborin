/* MOBILE — does a solved sculpture foul itself, AS THE GAME DRAWS IT?

   Shared by pack.js (which builds levels) and rehang.js (which re-hangs the
   shipped ones). The first version of this check lived in pack.js and stood
   every shape in as a circle a half to a third of the size play.js draws it,
   so it passed 39 levels of which 19 had shapes on rods, strings through
   shapes, or shapes through each other (found 2026-12-16).

   So this draws what play.js draws, in model units (play.js multiplies all of
   it by `unit`, which changes nothing about what touches what):
     - rods are the arcs drawSculpture strokes, bowed up by 0.11 of their span,
     - strings end where drawSculpture ends them, on the arc of the rod below,
     - shapes are the real forms from shapes.js, sized by AREA_K and dealt to
       pieces exactly as play.js dealLooks() deals them.
   If play.js changes how it places, sizes or deals anything, change this too.
   __mobile.restFit() in the page measures the drawing itself, and is the
   independent check on this file.

   A solved board can be solved with any piece of the right weight on a string,
   so `every` checks every piece that could hang there, not just one. */
'use strict';

const SHAPES = (() => {
  const g = typeof window !== 'undefined' ? window : (global.window = global.window || {});
  if (!g.MOBILE_SHAPES) require('./shapes.js');
  return g.MOBILE_SHAPES;
})();

const BOW = 0.11;            // drawSculpture: quadraticCurveTo(mx, my - span * 0.11)
const SIZE = 2.05;           // play.js setShapeScale: AREA_K = SIZE^2 / heaviest

// play.js dealLooks(), forms only: the same generator, the same shuffle order
function dealForms(level, n) {
  let seed = (level * 2654435761) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const forms = SHAPES.map((_, i) => i);
  for (let i = forms.length - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [forms[i], forms[j]] = [forms[j], forms[i]]; }
  const out = [];
  for (let i = 0; i < n; i++) out.push(forms[i % forms.length]);
  return out;
}

// play.js place() at rest, unit 1, hung from (0, 0)
function place(tree) {
  const rods = [], hooks = {};
  (function walk(node, x, y, parent) {
    if (node.hook) { hooks[node.id] = { x, y, parent }; return; }
    const lx = x - node.L, rx = x + node.R, span = node.L + node.R;
    const t = (x - lx) / span;
    const r = { node, x, y, lx, rx, span, lift: 2 * (1 - t) * t * span * BOW, parent };
    rods.push(r);
    walk(node.left, lx, y + node.dropL, r);
    walk(node.right, rx, y + node.dropR, r);
  })(tree, 0, 0, null);
  return { rods, hooks };
}

// every line drawSculpture strokes, as segments
function lines(S) {
  const byId = {}; for (const r of S.rods) byId[r.node.id] = r;
  const lift = (n) => (n && !n.hook ? byId[n.id].lift : 0);
  const out = [];
  if (S.rods.length) out.push({ a: [0, -50], b: [0, -S.rods[0].lift], kind: 'string', from: null, to: S.rods[0].node.id, own: null });
  for (const r of S.rods) {
    const mx = (r.lx + r.rx) / 2, my = r.y - r.span * BOW;
    let prev = [r.lx, r.y];
    for (let k = 1; k <= 24; k++) {
      const t = k / 24, u = 1 - t;
      const q = [u * u * r.lx + 2 * u * t * mx + t * t * r.rx, u * u * r.y + 2 * u * t * my + t * t * r.y];
      out.push({ a: prev, b: q, kind: 'rod', rod: r.node.id }); prev = q;
    }
    for (const [x, kid, drop] of [[r.lx, r.node.left, r.node.dropL], [r.rx, r.node.right, r.node.dropR]])
      out.push({ a: [x, r.y], b: [x, r.y + drop - lift(kid)], kind: 'string', from: r.node.id,
                 to: kid.hook ? null : kid.id, own: kid.hook ? kid.id : null });
  }
  return out;
}

// ---- plane geometry ----
const inside = (q, pts) => {
  let c = false;
  for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) {
    const [xa, ya] = pts[a], [xb, yb] = pts[b];
    if ((ya > q[1]) !== (yb > q[1]) && q[0] < (xb - xa) * (q[1] - ya) / (yb - ya) + xa) c = !c;
  }
  return c;
};
const segD = (q, a, b) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((q[0] - a[0]) * dx + (q[1] - a[1]) * dy) / L));
  return Math.hypot(q[0] - a[0] - t * dx, q[1] - a[1] - t * dy);
};
const polyD = (q, pts) => { let m = Infinity; for (let a = 0, b = pts.length - 1; a < pts.length; b = a++) m = Math.min(m, segD(q, pts[a], pts[b])); return m; };
const cross = (a, b, c, d) => {
  const o = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  return (o(a, b, c) > 0) !== (o(a, b, d) > 0) && (o(c, d, a) > 0) !== (o(c, d, b) > 0);
};
const box = (pts) => {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x, y] of pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return { x0, x1, y0, y1 };
};
// clearance from a shape to a line; negative is how deep the line runs into it
function lineGap(P, L) {
  const lb = { x0: Math.min(L.a[0], L.b[0]), x1: Math.max(L.a[0], L.b[0]), y0: Math.min(L.a[1], L.b[1]), y1: Math.max(L.a[1], L.b[1]) };
  const bg = Math.max(lb.x0 - P.box.x1, P.box.x0 - lb.x1, lb.y0 - P.box.y1, P.box.y0 - lb.y1);
  if (bg > 1) return bg;
  let depth = 0;
  for (let k = 0; k <= 20; k++) {
    const q = [L.a[0] + (L.b[0] - L.a[0]) * k / 20, L.a[1] + (L.b[1] - L.a[1]) * k / 20];
    if (inside(q, P.pts)) depth = Math.max(depth, polyD(q, P.pts));
  }
  if (depth > 0) return -depth;
  let m = Infinity;
  for (let a = 0, b = P.pts.length - 1; a < P.pts.length; b = a++) {
    if (cross(P.pts[a], P.pts[b], L.a, L.b)) return 0;
    m = Math.min(m, segD(P.pts[a], L.a, L.b));
  }
  return Math.min(m, polyD(L.a, P.pts), polyD(L.b, P.pts));
}
function shapeGap(A, B) {
  const bg = Math.max(B.box.x0 - A.box.x1, A.box.x0 - B.box.x1, B.box.y0 - A.box.y1, A.box.y0 - B.box.y1);
  if (bg > 1) return bg;
  let depth = 0;
  for (const q of A.pts) if (inside(q, B.pts)) depth = Math.max(depth, polyD(q, B.pts));
  for (const q of B.pts) if (inside(q, A.pts)) depth = Math.max(depth, polyD(q, A.pts));
  if (depth > 0) return -depth;
  let m = Infinity;
  for (const q of A.pts) m = Math.min(m, polyD(q, B.pts));
  for (const q of B.pts) m = Math.min(m, polyD(q, A.pts));
  return m;
}

/* The check. b is a level: { tree, hooks, shapes, need, level }.
   opts.every (default true): every piece that could hang on each string.
   opts.solve: instead, the pieces __mobile.solveNow() picks, to compare with
   the page. Returns every foul with its clearance (model units; negative is a
   depth), the smallest clearance, and how tall the sculpture hangs. */
function check(b, opts = {}) {
  const S = place(b.tree), L = lines(S);
  const heaviest = Math.max(1, ...b.shapes);
  const formOf = dealForms(b.level, b.shapes.length);
  const outline = (i, hookId) => {
    const sh = SHAPES[formOf[i]], k = Math.sqrt(b.shapes[i] * SIZE * SIZE / heaviest), h = S.hooks[hookId];
    const cy = h.y - sh.top * k;
    const pts = sh.pts.map(([x, y]) => [h.x + x * k, cy + y * k]);
    return { i, id: hookId, pts, box: box(pts) };
  };
  // which pieces may hang on each string
  let cands;
  if (opts.solve) {
    const pool = b.shapes.map((w, i) => ({ w, i }));
    cands = b.hooks.map((h, k) => { const f = pool.findIndex(p => p.w === b.need[k]); const i = pool[f].i; pool.splice(f, 1); return [i]; });
  } else {
    cands = b.hooks.map((h, k) => b.shapes.map((w, i) => (w === b.need[k] ? i : -1)).filter(i => i >= 0));
  }
  const hung = b.hooks.map((h, k) => cands[k].map(i => outline(i, h)));
  const fouls = [];
  let minClear = Infinity, bottom = 0;
  for (const set of hung) for (const P of set) {
    bottom = Math.max(bottom, P.box.y1);
    for (const ln of L) {
      if (ln.own === P.id) continue;
      const g = lineGap(P, ln);
      minClear = Math.min(minClear, g);
      if (g < (opts.margin || 0) || g <= 0) fouls.push({ kind: 'shape-' + ln.kind, shape: P.i, hook: P.id, clear: g });
    }
  }
  for (let a = 0; a < hung.length; a++)
    for (let c = a + 1; c < hung.length; c++)
      for (const A of hung[a]) for (const B of hung[c]) {
        if (A.i === B.i) continue;              // one piece cannot hang in two places
        const g = shapeGap(A, B);
        minClear = Math.min(minClear, g);
        if (g < (opts.margin || 0) || g <= 0) fouls.push({ kind: 'shape-shape', shape: A.i, other: B.i, hook: A.id, clear: g });
      }
  // lines: rods must not cross rods, and a string crosses no rod but the one it
  // hangs from and the one it carries
  const rodsOf = {}; for (const ln of L) if (ln.kind === 'rod') (rodsOf[ln.rod] = rodsOf[ln.rod] || []).push(ln);
  const ids = Object.keys(rodsOf);
  for (let a = 0; a < ids.length; a++)
    for (let c = a + 1; c < ids.length; c++)
      if (rodsOf[ids[a]].some(p => rodsOf[ids[c]].some(q => cross(p.a, p.b, q.a, q.b))))
        fouls.push({ kind: 'rod-rod', rods: [ids[a], ids[c]], clear: -1 });
  for (const s of L) if (s.kind === 'string')
    for (const id of ids) {
      if (id === s.from || id === s.to) continue;
      if (rodsOf[id].some(q => cross(s.a, s.b, q.a, q.b))) fouls.push({ kind: 'string-rod', rod: id, clear: -1 });
    }
  return { fouls, minClear, height: bottom };
}

module.exports = { check, dealForms, place, lines, SHAPES, SIZE, BOW };
