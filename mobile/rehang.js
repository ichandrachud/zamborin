/* MOBILE — re-hang the shipped levels so no sculpture fouls itself.

   Found 2026-12-16: the level builder's foul check measured shapes as circles
   a half to a third of their drawn size, so 22 of the 39 shipped sculptures
   have a shape on a rod, a string through a shape, or two shapes through each
   other, counting every piece a player could hang on each string.

   The fix changes ONLY string lengths (dropL, dropR). Balance is weight times
   ARM length; how far down a thing hangs plays no part in it, and play.js uses
   the drops for nothing but placing. So every puzzle stays exactly as it was:
   the same rods, arms, weights, tray and answer, the same test numbers, the
   same level 1 and level 36 the case study quotes.

   HOW. A string length moves things up and down and never sideways. So for
   every pair of things that overlap side to side (shape and shape, shape and
   rod, shape and string, rod and rod, string and rod) the vertical gap they
   need can be worked out once, from the outlines, and after that a set of
   string lengths is judged by arithmetic alone. That makes a real search
   affordable: single and paired changes, many restarts. The outlines are
   widened by MARGIN sideways and up and down, which is stricter than fit.js's
   round margin, and every answer is then confirmed by fit.js's exact check.

   The search wants, in order: nothing fouls; no line crossing the shipped
   level did not already have; as few strings changed as possible; each as
   little as possible; the sculpture no taller than it was. Levels that are
   already clear are not touched.

   Level 11 could not be cleared by strings: rod r274 hung two strings one
   unit apart under pieces wider than that. On 2026-12-16 r274 was lengthened
   by hand from arms 4:3 to 7:5.25, the same ratio, and r274.dropR re-hung
   4 -> 7. Scaling both arms of a rod scales its torque error and play.js's
   lean scale alike, so the winning arrangements (36 of 93,289, checked) and
   every lean are exactly as before. Only the width changed.

   Run:  node mobile/rehang.js          (writes mobile/levels-pack.js)
         node mobile/rehang.js --dry    (reports only) */
'use strict';
const fs = require('fs');
const path = require('path');
const F = require('./fit.js');

const MARGIN = 0.25;                    // model units: about 4 px on a phone
const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? +a.split('=')[1] : d; };
/* String lengths allowed, gentlest first. The shipped levels use 4 to 6. Each
   level takes the first rung that clears it, so a level only gets very short
   or very long strings if nothing milder works. */
const LADDER = process.argv.some(a => a.startsWith('--lo='))
  ? [[arg('lo', 3), arg('hi', 8), arg('restarts', 60)]]
  : [[3, 8, 60], [2.5, 9, 300], [2, 10, 800]];
const range = (lo, hi) => { const v = []; for (let x = lo; x <= hi + 1e-9; x += 0.5) v.push(x); return v; };
const DX = 0.02;                        // sampling across, in model units

global.window = global.window || {};
const packFile = path.join(__dirname, 'levels-pack.js');
eval(fs.readFileSync(packFile, 'utf8'));
const PACK = window.MOBILE_PACK;

// ---- the sculpture, as things that only ever move up and down ----
function build(lv) {
  const slots = [], nodes = [];          // slots: [rodNode, 'dropL'|'dropR']
  (function walk(n, x, parent, slot) {
    const me = nodes.push({ n, x, parent, slot }) - 1;
    if (n.hook) return;
    const iL = slots.push([n, 'dropL']) - 1, iR = slots.push([n, 'dropR']) - 1;
    walk(n.left, x - n.L, me, iL);
    walk(n.right, x + n.R, me, iR);
  })(lv.tree, 0, -1, -1);
  const idx = {}; nodes.forEach((m, k) => { idx[m.n.id] = k; });
  const BOW = F.BOW;
  const rodInfo = (n) => { const span = n.L + n.R, t = n.L / span; return { span, lift: 2 * (1 - t) * t * span * BOW }; };
  const arcAt = (m, x) => { const n = m.n, lx = m.x - n.L, span = n.L + n.R, t = (x - lx) / span; return -2 * (1 - t) * t * span * BOW; };

  // shapes: every piece that could hang on each hook, as top/bottom extents
  // relative to the hook, sampled across and widened by MARGIN
  const heaviest = Math.max(1, ...lv.shapes);
  const formOf = F.dealForms(lv.level, lv.shapes.length);
  const shapes = [];
  lv.hooks.forEach((h, k) => {
    lv.shapes.forEach((w, i) => {
      if (w !== lv.need[k]) return;
      const sh = F.SHAPES[formOf[i]], s = Math.sqrt(w * F.SIZE * F.SIZE / heaviest), m = nodes[idx[h]];
      const pts = sh.pts.map(([x, y]) => [m.x + x * s, -sh.top * s + y * s]);
      let x0 = Infinity, x1 = -Infinity; for (const [x] of pts) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      // raw extents at each sample
      const g0 = Math.floor((x0 - MARGIN) / DX), g1 = Math.ceil((x1 + MARGIN) / DX);
      const raw = new Map();
      for (let g = Math.floor(x0 / DX); g <= Math.ceil(x1 / DX); g++) {
        const x = g * DX; let t = Infinity, b = -Infinity;
        for (let a = 0, c = pts.length - 1; a < pts.length; c = a++) {
          const [xa, ya] = pts[a], [xc, yc] = pts[c];
          if ((xa <= x && x <= xc) || (xc <= x && x <= xa)) {
            const y = xa === xc ? Math.min(ya, yc) : ya + (yc - ya) * (x - xa) / (xc - xa);
            const y2 = xa === xc ? Math.max(ya, yc) : y;
            t = Math.min(t, y); b = Math.max(b, y2);
          }
        }
        if (t <= b) raw.set(g, [t, b]);
      }
      const ext = new Map(), w2 = Math.round(MARGIN / DX);
      for (let g = g0; g <= g1; g++) {
        let t = Infinity, b = -Infinity;
        for (let d = -w2; d <= w2; d++) { const e = raw.get(g + d); if (e) { t = Math.min(t, e[0]); b = Math.max(b, e[1]); } }
        if (t <= b) ext.set(g, [t - MARGIN, b + MARGIN]);
      }
      shapes.push({ hook: idx[h], piece: i, raw, ext, g0, g1 });
    });
  });

  // lines: rods (arcs) and strings
  const rods = nodes.map((m, k) => (m.n.hook ? null : k)).filter(k => k != null);
  const strings = [];
  strings.push({ x: 0, top: null, topConst: -50, bot: idx[lv.tree.id], from: -1, to: idx[lv.tree.id], own: -1 });
  for (const k of rods) {
    const m = nodes[k], n = m.n;
    for (const [kid, x] of [[n.left, m.x - n.L], [n.right, m.x + n.R]]) {
      const c = idx[kid.id];
      strings.push({ x, top: k, bot: c, from: k, to: kid.hook ? -1 : c, own: kid.hook ? c : -1,
                     botLift: kid.hook ? 0 : rodInfo(kid).lift });
    }
  }

  const pairs = [];   // { a, b, lo, hi }: conflict when lo < y[b] - y[a] < hi
  const hullOver = (gs, f) => { let lo = Infinity, hi = -Infinity; for (const g of gs) { const r = f(g); if (r) { lo = Math.min(lo, r[0]); hi = Math.max(hi, r[1]); } } return lo < hi ? [lo, hi] : null; };
  // shape and shape (different pieces on different hooks)
  for (let p = 0; p < shapes.length; p++)
    for (let q = p + 1; q < shapes.length; q++) {
      const A = shapes[p], B = shapes[q];
      if (A.hook === B.hook || A.piece === B.piece) continue;
      const gs = []; for (const g of A.ext.keys()) if (B.raw.has(g)) gs.push(g);
      const r = hullOver(gs, g => { const a = A.ext.get(g), b = B.raw.get(g); return [a[0] - b[1], a[1] - b[0]]; });
      if (r) pairs.push({ a: A.hook, b: B.hook, lo: r[0], hi: r[1], kind: 'shape', key: `s${p}-s${q}` });
    }
  // shape and rod
  for (let p = 0; p < shapes.length; p++)
    for (const k of rods) {
      const A = shapes[p], m = nodes[k], lx = m.x - m.n.L, rx = m.x + m.n.R;
      const gs = []; for (const g of A.ext.keys()) if (g * DX >= lx && g * DX <= rx) gs.push(g);
      const r = hullOver(gs, g => { const a = A.ext.get(g), y = arcAt(m, g * DX); return [a[0] - y, a[1] - y]; });
      if (r) pairs.push({ a: A.hook, b: k, lo: r[0], hi: r[1], kind: 'shape', key: `s${p}-r${k}` });
    }
  // shape and string: the string's two ends move separately, so keep the extents
  const sxs = [];
  for (let p = 0; p < shapes.length; p++)
    strings.forEach((S, j) => {
      const A = shapes[p];
      if (S.own === A.hook) return;
      const e = A.ext.get(Math.round(S.x / DX));
      if (e) sxs.push({ a: A.hook, s: j, t: e[0], b: e[1] });
    });
  // rod and rod: a crossing if their order flips somewhere along the overlap
  const rr = [];
  for (let u = 0; u < rods.length; u++)
    for (let v = u + 1; v < rods.length; v++) {
      const A = nodes[rods[u]], B = nodes[rods[v]];
      const x0 = Math.max(A.x - A.n.L, B.x - B.n.L), x1 = Math.min(A.x + A.n.R, B.x + B.n.R);
      if (x1 <= x0) continue;
      let dmin = Infinity, dmax = -Infinity;
      for (let x = x0; x <= x1 + 1e-9; x += DX) { const d = arcAt(B, x) - arcAt(A, x); dmin = Math.min(dmin, d); dmax = Math.max(dmax, d); }
      rr.push({ a: rods[u], b: rods[v], lo: -dmax, hi: -dmin, key: `r${rods[u]}-r${rods[v]}` });
    }
  // string and rod
  const sr = [];
  strings.forEach((S, j) => {
    for (const k of rods) {
      if (k === S.from || k === S.to) continue;
      const m = nodes[k];
      if (S.x <= m.x - m.n.L || S.x >= m.x + m.n.R) continue;
      sr.push({ s: j, r: k, arc: arcAt(m, S.x), key: `t${j}-r${k}` });
    }
  });

  const y = new Float64Array(nodes.length);
  function place(vals) {
    for (let k = 0; k < nodes.length; k++) { const m = nodes[k]; y[k] = m.parent < 0 ? 0 : y[m.parent] + vals[m.slot]; }
  }
  const sTop = (S) => (S.top == null ? S.topConst : y[S.top]);
  const sBot = (S) => (S.from < 0 ? y[S.bot] - rodInfo(lv.tree).lift : y[S.bot] - (S.botLift || 0));
  function crossings() {
    const out = new Set();
    for (const c of rr) { const rel = y[c.b] - y[c.a]; if (rel > c.lo && rel < c.hi) out.add(c.key); }
    for (const c of sr) { const S = strings[c.s], ry = y[c.r] + c.arc; if (ry > sTop(S) && ry < sBot(S)) out.add(c.key); }
    return out;
  }
  function badness(vals, base) {
    place(vals);
    let bad = 0;
    for (const c of pairs) { const rel = y[c.b] - y[c.a]; if (rel > c.lo && rel < c.hi) bad += Math.min(rel - c.lo, c.hi - rel); }
    for (const c of sxs) {
      const S = strings[c.s], a0 = y[c.a] + c.t, a1 = y[c.a] + c.b, t = sTop(S), b = sBot(S);
      if (a0 < b && a1 > t) bad += Math.min(b - a0, a1 - t);
    }
    for (const k of crossings()) if (!base.has(k)) bad += 5;
    let deepest = 0; for (const s of shapes) deepest = Math.max(deepest, y[s.hook]);
    return { bad, deepest };
  }
  return { slots, badness, crossings, place };
}

function rehang(lv, VALUES, RESTARTS) {
  const M = build(lv);
  const orig = M.slots.map(([n, k]) => n[k]);
  M.place(orig);
  const base = M.crossings();
  const b0 = M.badness(orig, base);
  const cost = (vals) => {
    const r = M.badness(vals, base);
    let changed = 0, moved = 0;
    vals.forEach((v, j) => { if (v !== orig[j]) { changed++; moved += Math.abs(v - orig[j]); } });
    return { bad: r.bad, c: r.bad * 1000 + changed + 0.1 * moved + 0.2 * Math.max(0, r.deepest - b0.deepest), changed };
  };
  let seed = lv.level * 7919;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const descend = (vals) => {
    let cur = cost(vals);
    for (;;) {
      let move = null, mc = cur;
      for (let j = 0; j < vals.length; j++) for (const v of VALUES) {
        if (v === vals[j]) continue;
        const keep = vals[j]; vals[j] = v; const s = cost(vals); vals[j] = keep;
        if (s.c < mc.c - 1e-9) { move = [[j, v]]; mc = s; }
      }
      if (!move && cur.bad > 0) {            // stuck while still fouling: try two strings at once
        for (let j = 0; j < vals.length; j++) for (let k = j + 1; k < vals.length; k++) for (const v of VALUES) for (const w of VALUES) {
          const kj = vals[j], kk = vals[k]; vals[j] = v; vals[k] = w; const s = cost(vals); vals[j] = kj; vals[k] = kk;
          if (s.c < mc.c - 1e-9) { move = [[j, v], [k, w]]; mc = s; }
        }
      }
      if (!move) return cur;
      for (const [j, v] of move) vals[j] = v;
      cur = mc;
    }
  };
  let best = null, bestVals = orig.slice();
  for (let restart = 0; restart < RESTARTS; restart++) {
    const vals = orig.slice();
    if (restart) for (let m = 0; m < 1 + (restart % 8); m++) vals[(rnd() * vals.length) | 0] = VALUES[(rnd() * VALUES.length) | 0];
    const r = descend(vals);
    if (!best || r.c < best.c) { best = r; bestVals = vals.slice(); }
    if (best.bad === 0 && best.changed <= 1) break;
  }
  M.slots.forEach(([n, k], j) => { n[k] = bestVals[j]; });
  return { fast: best, changes: M.slots.map(([n, k], j) => (bestVals[j] !== orig[j] ? `${n.id}.${k} ${orig[j]}->${bestVals[j]}` : null)).filter(Boolean) };
}

// --audit: the fast model must flag every level the exact check flags (it is
// the stricter of the two); run it before trusting a search
if (process.argv.includes('--audit')) {
  let missed = 0, extra = 0;
  for (const lv of PACK) {
    const M = build(lv), orig = M.slots.map(([n, k]) => n[k]);
    M.place(orig);
    const fast = M.badness(orig, M.crossings()).bad;
    const exact = F.check(lv, { margin: MARGIN }).fouls.filter(f => f.kind.startsWith('shape')).length;
    const tag = exact && !fast ? 'MISSED' : !exact && fast ? 'stricter' : '';
    if (tag === 'MISSED') missed++; if (tag === 'stricter') extra++;
    console.log(`L${String(lv.level).padStart(2)}  exact fouls ${String(exact).padStart(3)}  fast badness ${fast.toFixed(3)}  ${tag}`);
  }
  console.log(`\nmissed by the fast model: ${missed}; flagged only by the fast model: ${extra}`);
  process.exit(missed ? 1 : 0);
}

const dry = process.argv.includes('--dry');
const only = (process.argv.find(a => a.startsWith('--only=')) || '').slice(7).split(',').filter(Boolean).map(Number);
let fixed = 0; const stuck = [];
for (const lv of PACK) {
  if (only.length && !only.includes(lv.level)) continue;
  const first = F.check(lv, { margin: MARGIN });
  if (!first.fouls.some(f => f.kind.startsWith('shape'))) continue;
  const t0 = Date.now();
  const orig = JSON.stringify(lv.tree);
  let r = null, exact = null, ok = false, rung = null;
  for (const [lo, hi, restarts] of LADDER) {
    lv.tree = JSON.parse(orig);
    r = rehang(lv, range(lo, hi), restarts);
    exact = F.check(lv, { margin: MARGIN });
    ok = r.fast.bad === 0 && !exact.fouls.some(f => f.kind.startsWith('shape'));
    rung = lo + '-' + hi;
    if (ok) break;
  }
  if (ok) fixed++; else { stuck.push(lv.level); }
  console.log(`L${String(lv.level).padStart(2)} ${ok ? 'clear' : 'STILL FOULS (fast ' + r.fast.bad.toFixed(2) + ', exact ' + exact.fouls.filter(f => f.kind.startsWith('shape')).length + ')'}`
    + ` [${rung}]  strings changed ${r.changes.length}  height ${first.height.toFixed(2)} -> ${exact.height.toFixed(2)}`
    + `  min gap ${first.minClear.toFixed(2)} -> ${exact.minClear.toFixed(2)}  (${((Date.now() - t0) / 1000).toFixed(1)}s)`
    + `\n      ${r.changes.join(', ')}`);
  if (!ok) lv.tree = JSON.parse(orig);       // a level that cannot be cleared is left exactly as shipped
}
console.log(`\n${fixed} re-hung clear${stuck.length ? '; left as shipped, still fouling: ' + stuck.join(', ') : ''}`);
if (!dry) {
  fs.writeFileSync(packFile, 'window.MOBILE_PACK = ' + JSON.stringify(PACK) + ';\n');
  console.log('wrote ' + path.relative(process.cwd(), packFile));
}
