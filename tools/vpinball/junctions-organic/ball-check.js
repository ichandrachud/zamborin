/* THE BALL CHECK (junction-organic, 2026-12-10): every place a ball can be TODAY near the gym/pool join, tested against the
   drawn poolside, shut and open; the gym's new ceiling (where its ball first meets the drawing, x by x) against today's; the
   rope's ride up against the open drawing. A drawing aid: nothing in the game changes.
   Places: the POOL's (a flood from (300, 1940) on its floor, y 1700-2000: every cell clear of today's solids (measure2 SOLID
   map), 14 from every wall and post of the floor); the GYM floor's (the same from (300, 2090), y 1985-2130); the gym DECK's
   (its ball at 80: x 55-167, y 2027-2110, clear of today's solids). Solids: the drawing's parts from the floor up as columns;
   the parts with air under them (rails, the rope and the cradle, the lid, the chair, the shower, the towel) in true 3D (nearest triangle).
   Checks of the check: a place known inside the bench must clash, a place known clear must not; the 3D test on a known triangle.
   v3 (2026-12-11): the whole gym deck's places (x 20-260, y 1995-2445, rolling over its 0.9-proud lamp lenses) against the
   rope and the cradle, beside today's rope and gold cup ring and v2's rope (organic-v2-ref.js, built for the comparison); the
   kicked-back ball's path; the cradle hauled up the ride beside the game's own riding ball (out.v3).
   Run: J=0 PROBEOUT=<file> EXPR="$(cat ball-check.js)" node ../junctions/jshot.mjs probe */
(async () => {
  const T = await import('/lacerta/assets/three-r186.min.js');
  const O = await import('/tools/vpinball/junctions-organic/organic.js?v=' + Date.now());
  const W = await import('/tools/vpinball/junctions/measure2.js?v=' + Date.now());
  const a = window.__ascent, S = a.SIM, R = 15, sc = () => a.r3d.measure.three().scene, BOX = [0, 600, 1690, 2140];
  const inG = (o) => { let p = o; while (p) { if (p.userData && p.userData.organic) return true; p = p.parent; } return false; };
  const isOver = (o) => { let p = o; while (p) { if (p.userData && p.userData.overhang) return true; p = p.parent; } return false; };
  const flag = (o, k) => { let p = o; while (p) { if (p.userData && p.userData[k]) return true; p = p.parent; } return false; };
  const map = (only) => { W.SOLID.on = true; const H = W.hmap(sc(), ...BOX, 1, only); W.SOLID.on = false; return H; };
  // (v3: any radius Rr, for the cradle: its basket and the rim's tube)
  const clash = (H, x, y, zc, Rr = R) => { let worst = 0; for (let r = 0; r <= Rr; r += 1.5) for (let t = 0; t < 2 * Math.PI; t += r ? 0.5 / Math.max(1, r / 3) : 7) {
    const h = H.at(x + r * Math.cos(t), y + r * Math.sin(t)), low = zc - Math.sqrt(Math.max(0, Rr * Rr - r * r)); if (h > low + 0.25 && h - low > worst) worst = h - low; } return worst; };
  const tris = (pred) => { const L = []; sc().updateMatrixWorld(true); sc().traverse((o) => { if (!o.isMesh || !o.visible || !pred(o) || !o.geometry.attributes.position) return; let vis = true, p = o; while (p) { if (p.visible === false) vis = false; p = p.parent; } if (!vis) return;
    const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count, v = (k) => { const q = new T.Vector3().fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld); return [q.x + 300, q.z + 1500, q.y]; };
    for (let k = 0; k + 2 < n; k += 3) { const A = v(k), B = v(k + 1), C = v(k + 2); L.push([A, B, C, Math.min(A[0], B[0], C[0]), Math.max(A[0], B[0], C[0]), Math.min(A[1], B[1], C[1]), Math.max(A[1], B[1], C[1])]); } }); return L; };
  const sub = (u, w) => [u[0] - w[0], u[1] - w[1], u[2] - w[2]], dot = (u, w) => u[0] * w[0] + u[1] * w[1] + u[2] * w[2], add = (u, w, s) => [u[0] + w[0] * s, u[1] + w[1] * s, u[2] + w[2] * s];
  const cpt = (p, A, B, C) => { const ab = sub(B, A), ac = sub(C, A), ap = sub(p, A), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return A;
    const bp = sub(p, B), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return B; const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(A, ab, d1 / (d1 - d3));
    const cp = sub(p, C), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return C; const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(A, ac, d2 / (d2 - d6));
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(B, sub(C, B), (d4 - d3) / ((d4 - d3) + (d5 - d6)));
    const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return add(add(A, ab, v), ac, w); };
  // how deep the overhanging parts stand into a ball at (x, y, zc): R - the nearest triangle's distance (0: clear)
  const near3 = (L, x, y, zc, Rr = R) => { const c = [x, y, zc]; let m = 1e9; for (const t of L) { if (t[4] < x - Rr || t[3] > x + Rr || t[6] < y - Rr || t[5] > y + Rr) continue; const q = cpt(c, t[0], t[1], t[2]); const dd = Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]); if (dd < m) m = dd; } return Math.max(0, Rr - m); };   // (v2: a degenerate triangle gives NaN; Math.min let it hide every other triangle's answer)
  const selfTest = +near3([[[0, 0, 0], [10, 0, 0], [0, 10, 0], 0, 10, 0, 10]], 2, 2, 5).toFixed(2);       // a ball 5 over a triangle: 10 deep
  // the physics' walls and posts on the floor near the join (fl -1 all floors, 0 the floor)
  const segs = S.SEG.filter((s) => (s[7] === -1 || s[7] === 0 || s[7] == null) && Math.max(s[1], s[3]) > 1680 && Math.min(s[1], s[3]) < 2150);
  const circs = S.CIRC.filter((c) => c[1] > 1680 && c[1] < 2150 && (c[5] == null || c[5] <= 0));
  const dseg = (x, y, s) => { const dx = s[2] - s[0], dy = s[3] - s[1], L2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((x - s[0]) * dx + (y - s[1]) * dy) / L2)); return Math.hypot(x - s[0] - dx * t, y - s[1] - dy * t) - (s[6] || 0); };
  const wallOK = (x, y) => segs.every((s) => dseg(x, y, s) >= 14) && circs.every((c) => Math.hypot(x - c[0], y - c[1]) >= c[2] + 14);
  const HT = map();
  const flood = (seeds, y0, y1) => { const st = 2, key = (x, y) => x * 10000 + y, seen = new Set(), out = []; const q = seeds.slice(); for (const [sx, sy] of seeds) seen.add(key(sx, sy));
    while (q.length) { const [x, y] = q.pop(); if (clash(HT, x, y, R) > 0.25 || !wallOK(x, y)) continue; out.push([x, y]);
      for (const [dx, dy] of [[st, 0], [-st, 0], [0, st], [0, -st]]) { const nx = x + dx, ny = y + dy; if (nx < 20 || nx > 580 || ny < y0 || ny > y1 || seen.has(key(nx, ny))) continue; seen.add(key(nx, ny)); q.push([nx, ny]); } }
    return out; };
  // (seeds: open floor in each room, the pool's above its flippers, the gym's in its top strip and below its island)
  const pool = flood([[300, 1800], [300, 1900], [250, 1720], [350, 1720]], 1700, 2000), gym = flood([[300, 2050], [400, 2045], [240, 2045], [500, 2030], [530, 2040], [552, 2060], [470, 2050]], 1985, 2130);   // (v2: and the running track's top, under the pier)
  const deck = []; for (let x = 55; x <= 167; x += 2) for (let y = 2027; y <= 2110; y += 2) if (clash(HT, x, y, 95) <= 0.25) deck.push([x, y]);
  const BD = [20, 260, 1995, 2445], hexOf = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return m && m.color ? m.color.getHexString() : ''; };
  const mapD = (only) => { W.SOLID.on = true; const H = W.hmap(sc(), ...BD, 1, only); W.SOLID.on = false; return H; };
  const todayRope = (o) => !inG(o) && (hexOf(o) === 'c99a5a' || (hexOf(o) === '8a5a14' && o.geometry.type === 'TorusGeometry'));
  const dsegs = S.SEG.filter((q) => (q[7] === -1 || q[7] === 1) && Math.min(q[0], q[2]) < 270 && Math.max(q[1], q[3]) > 1990 && Math.min(q[1], q[3]) < 2450);
  const dcircs = S.CIRC.filter((c) => c[0] < 270 && c[1] > 1990 && c[1] < 2450 && (c[5] === 1 || c[5] === -1));
  const dWallOK = (x, y) => dsegs.every((q) => dseg(x, y, q) >= 14) && dcircs.every((c) => Math.hypot(x - c[0], y - c[1]) >= c[2] + 14);
  // (today's scene, before anything is drawn or carved; a place may stand over the deck's lamp lenses, 0.9 proud: the 12 round
  // the ROPE cup are, and at 0.25 the flood kept every ball 27 from the cup's centre, out of the cup and off its ring)
  const HTD = mapD((o) => !todayRope(o)), deckAll = [];
  { const st = 2, key = (x, y) => x * 10000 + y, seen = new Set(), q = [[150, 2100], [200, 2300], [140, 2380], [52, 2150], [70, 2300], [120, 2040]]; for (const [x, y] of q) seen.add(key(x, y));
    while (q.length) { const [x, y] = q.pop(); const h = HTD.at(x, y); if (h < 78 || h > 82.5 || clash(HTD, x, y, 95) > 1 || !dWallOK(x, y)) continue; deckAll.push([x, y]);
      for (const [dx, dy] of [[st, 0], [-st, 0], [0, st], [0, -st]]) { const nx = x + dx, ny = y + dy; if (nx < BD[0] + 2 || nx > BD[1] - 2 || ny < BD[2] + 2 || ny > BD[3] - 2 || seen.has(key(nx, ny))) continue; seen.add(key(nx, ny)); q.push([nx, ny]); } } }
  const cost = (L, H) => { let n = 0, worst = 0; const xs = [], ys = [], cells = []; for (const [x, y] of deckAll) { const d = Math.max(L ? near3(L, x, y, 95) : 0, H ? clash(H, x, y, 95) : 0); if (d > 0.8) { n++; worst = Math.max(worst, d); xs.push(x); ys.push(y); if (cells.length < 4000) cells.push([x, y, +d.toFixed(1)]); } }
    return { n, pct: +(100 * n / deckAll.length).toFixed(2), worst: +worst.toFixed(1), x: n ? [Math.min(...xs), Math.max(...xs)] : null, y: n ? [Math.min(...ys), Math.max(...ys)] : null, cells }; };
  const D3 = { places: deckAll.length, placesAt: deckAll.filter((p, i) => i % 3 === 0) };
  D3.today = cost(tris(todayRope)); D3.todayRope = cost(tris((o) => todayRope(o) && hexOf(o) === 'c99a5a')); D3.todayRing = cost(tris((o) => todayRope(o) && hexOf(o) === '8a5a14'));
  // the kicked-back ball's path (shut), and the deck's left lane (x < 66, y 2060-2260: between the deck's wall and its lane guide)
  const lane = deckAll.filter(([x, y]) => x < 66 && y > 2020 && y < 2260); D3.lanePlaces = lane.length;
  const obj = (x) => (x < 112 ? 'landing' : x < 210 ? 'lockers' : x < 262 ? 'bench' : x <= 338 ? 'footbath (the throat)' : x < 474 ? 'shower tongue' : 'pier (chair)');
  const check = (state) => {
    const HD = map((o) => inG(o) && !isOver(o)), L3 = tris((o) => inG(o) && isOver(o));
    const run = (P, zc, thr) => { const hit = {}, cnt = {}; let n = 0, worst = 0, at = null; for (const [x, y] of P) { const d = Math.max(clash(HD, x, y, zc), near3(L3, x, y, zc)); if (d > thr) { n++; const k = obj(x); hit[k] = Math.max(hit[k] || 0, +d.toFixed(1)); cnt[k] = (cnt[k] || 0) + 1; if (window.__bcDump) window.__bcDump.push([x, y, +d.toFixed(1)]); if (d > worst) { worst = d; at = [x, y]; } } } return { places: P.length, clash: n, worstDepth: +worst.toFixed(1), at, byObject: hit, countByObject: cnt }; };
    const r = { state, pool: run(pool, R, 0.8), gymFloor: run(gym, R, 0.8), gymDeck: run(deck, 95, 0.8) };
    // the gym's new ceiling: x by x, the highest place up the table its ball reaches before it first meets anything (today's
    // scene less the bar, and the drawing); against the same scan on today's scene
    const HA = map((o) => !(inG(o) && isOver(o)));
    // (the scan starts in the strip under today's ceiling, at the first clear place of 2045, 2040, 2035, 2030)
    const front = (H, L, x, h) => { const zc = h + R, y0 = [2045, 2050, 2055, 2060, 2040, 2035, 2030].find((y) => clash(H, x, y, zc) <= 0.25 && !(L && near3(L, x, y, zc) > 0.25)); if (y0 == null) return null; let y = y0; while (y > 1985) { const d = Math.max(clash(H, x, y - 0.5, zc), L ? near3(L, x, y - 0.5, zc) : 0); if (d > 0.25) break; y -= 0.5; } return y; };
    r.front = []; for (let x = 55; x <= 545; x += 2) { const h = x <= 167 ? 80 : 0; if (x > 167 && x < 225) continue; r.front.push([x, front(HA, L3, x, h)]); }
    // the rope's ride, the whole way the ball is in the open (from the cup to the hatch's mouth), then its dive
    // (v2: the ride's first 20 are the ball sitting in the rope's brass cup in the gym, depth 2: by design, not counted)
    // (v2: the rope the ball rides is not in its way: with near3's NaN mended, the ride's ball 'touched' its own rope at the cup
    // and along the deck: the hemp is left out of the ride's test)
    if (state === 'open') { const Rp = S.ROPE; const ride = []; let dive = null; const hemp = (o) => flag(o, 'rope') || flag(o, 'cradle'), L3r = tris((o) => inG(o) && isOver(o) && !hemp(o));   // (v3: the rope and the cradle that carry it)
      for (let s = 0; s <= Rp.L; s += 2) { const p = S.railPos(Rp, s); if (p[1] < 1940) break; const d = Math.max(clash(HD, p[0], p[1], p[2] + R), near3(L3r, p[0], p[1], p[2] + R)); ride.push([s, Math.round(p[0]), Math.round(p[1]), Math.round(p[2]), +d.toFixed(1)]); if (d > 0.8 && !dive && s > 20) dive = [s, Math.round(p[0]), Math.round(p[1]), Math.round(p[2])]; }
      r.rope = { firstClash: dive, ride: ride.filter((q, i) => i % 6 === 0 || q[4] > 0.8) };
      // every other ride that passes the join (the running track's top bend, the ladder...): the drawing must not touch it
      r.rails = S.RAILS.filter((q) => q !== Rp).map((q) => { let n = 0, m = 0, k = 0, nan = 0; const hits = []; for (let s = 0; s <= q.L; s += 2) { const p = S.railPos(q, s); if (p[1] < 1940 || p[1] > 2070) continue; k++;
        const dc = clash(HD, p[0], p[1], p[2] + R), d3 = near3(L3, p[0], p[1], p[2] + R), d = Math.max(dc, d3); if (Number.isNaN(dc) || Number.isNaN(d3)) nan++;
        if (d > 0.8) { n++; if (hits.length < 8) hits.push([s, +p[0].toFixed(1), +p[1].toFixed(1), +p[2].toFixed(1), +dc.toFixed(1), +d3.toFixed(1)]); } if (d > m) m = d; } return k ? [q.id, q.name || '', k, n, +m.toFixed(1), nan, hits] : null; }).filter(Boolean); }
    return r;
  };
  const out = { selfTest, places: { pool: pool.length, gymFloor: gym.length, gymDeck: deck.length } };
  out.todayFront = []; for (let x = 55; x <= 545; x += 2) { const h = x <= 167 ? 80 : 0; if (x > 167 && x < 225) continue; const zc = h + R; let y = [2045, 2050, 2055, 2060, 2040, 2035, 2030].find((q) => clash(HT, x, q, zc) <= 0.25); if (y == null) { out.todayFront.push([x, null]); continue; } while (y > 1985 && clash(HT, x, y - 0.5, zc) <= 0.25) y -= 0.5; out.todayFront.push([x, y]); }
  await O.build(a, 'shut');
  { const HD = map((o) => inG(o) && !isOver(o)); out.knownFail = +clash(HD, 236, 2022, R).toFixed(1); out.knownPass = +clash(HD, 300, 2070, R).toFixed(1); }
  out.shut = check('shut');
  await O.build(a, 'open'); out.open = check('open');
  out.outlines = O.outlines();
  // the drawing's whole extent along the table (every part, the floor's strip included)
  { let lo = 1e9, hi = -1e9; sc().updateMatrixWorld(true); sc().traverse((o) => { if (!o.isMesh || !inG(o)) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); lo = Math.min(lo, b.min.z + 1500); hi = Math.max(hi, b.max.z + 1500); }); out.span = [+lo.toFixed(1), +hi.toFixed(1)]; }
  // (v4, 2026-12-11) THE WAY UP IS A CHANNEL: for each option, shut and open, every place on the gym's DECK a ball can be (the
  // flood above, its centre at 95) against the channel's parts (its body, floor, rails, posts, gate): how many places it
  // touches and how deep, beside today's rope (the game's own drawing on the old route) for scale
  {
    const chParts = (o) => inG(o) && flag(o, 'channel');
    for (const opt of ['A', 'B']) for (const stn of ['shut', 'open']) { await O.build(a, opt + stn); D3[opt + stn] = cost(tris(chParts)); }
    out.v4 = D3;
  }
  return out;
})()
