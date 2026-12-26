/* BALL, EVERY PLACE (pass 2): every place a ball can rest TODAY within 120 of the hall-to-pad join (on the rooms' floors at 0
   and the hall's gallery at 50, its centre 15 inside the play lines), tested against everything drawn, glass included (the
   ball's map, not the eye's: measure2.js SOLID). The open lid leans over the gallery, so it is tested in true 3D (nearest
   triangle), not as a column. Checks of the check: today against itself (0), a post on the gallery (must hit), the 3D test
   on a known triangle (5). Run: J=2 EXPR="$(cat probes/ball-every-place.js)" node jshot.mjs probe  (a drawing aid) */
(async () => {
  const T = await import("/lacerta/assets/three-r186.min.js");
  const J = await import("/tools/vpinball/junctions/model.js?v=" + Date.now());
  const W = await import("/tools/vpinball/junctions/measure2.js?v=" + Date.now());
  const a = window.__ascent, R = 15, BOX = [20, 580, -140, 140];
  const sc = () => a.r3d.measure.three().scene;
  const map = () => { W.SOLID.on = true; const H = W.hmap(sc(), ...BOX, 1); W.SOLID.on = false; return H; };
  /* the deepest any solid stands into a ball at (x, y, zc), and the cell that does it */
  const clash = (H, x, y, zc) => { let worst = 0, at = null; for (let r = 0; r <= R; r += 1.5) for (let t = 0; t < 2 * Math.PI; t += r ? 0.5 / Math.max(1, r / 3) : 7) {
    const px = x + r * Math.cos(t), py = y + r * Math.sin(t), h = H.at(px, py), low = zc - Math.sqrt(Math.max(0, R * R - r * r)); if (h > low + 0.25 && h - low > worst) { worst = h - low; at = [Math.round(px), Math.round(py), Math.round(h)]; } } return [worst, at]; };
  /* an overhang (the open lid) in true 3D: the nearest of its triangles to the ball's centre */
  const tris = (root) => { const L = []; root.updateMatrixWorld(true); root.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count;
    const v = (k) => { const q = new T.Vector3().fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(o.matrixWorld); return [q.x, q.y, q.z]; }; for (let k = 0; k + 2 < n; k += 3) L.push([v(k), v(k + 1), v(k + 2)]); }); return L; };
  /* the closest point of a triangle to p (Ericson, Real-Time Collision Detection 5.1.5) */
  const sub = (u, w) => [u[0] - w[0], u[1] - w[1], u[2] - w[2]], dot = (u, w) => u[0] * w[0] + u[1] * w[1] + u[2] * w[2], add = (u, w, s) => [u[0] + w[0] * s, u[1] + w[1] * s, u[2] + w[2] * s];
  const cpt = (p, A, B, C) => { const ab = sub(B, A), ac = sub(C, A), ap = sub(p, A), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return A;
    const bp = sub(p, B), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return B; const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(A, ab, d1 / (d1 - d3));
    const cp = sub(p, C), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return C; const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(A, ac, d2 / (d2 - d6));
    const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(B, sub(C, B), (d4 - d3) / ((d4 - d3) + (d5 - d6)));
    const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return add(add(A, ab, v), ac, w); };
  const near = (L, x, y, zc) => { const c = [x - 300, zc, y - 1500]; let m = 1e9; for (const [A, B, C] of L) { const q = cpt(c, A, B, C); m = Math.min(m, Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2])); } return m; };
  /* the 3D test checked on a known case: a unit triangle and a point 5 over its middle */
  const selfTest = near([[[0, 0, 0], [10, 0, 0], [0, 0, 10]]], 302, 1502, 5);
  const HT = map();
  /* the ball's centre stays 15 inside the room's side walls (the play line, x 40 and 560): x 56..544 */
  const free = []; for (let y = -120; y <= 120; y += 2) for (let x = 56; x <= 544; x += 2) { const fl = HT.at(x, y), zc = fl + R; if (!((fl > -2 && fl < 3) || (fl > 48 && fl < 52))) continue; if (clash(HT, x, y, zc)[0] <= 0.5) free.push([x, y, zc]); }
  const test = (H, lidT) => { const hit = []; for (const [x, y, zc] of free) { const [c, at] = clash(H, x, y, zc); let lid = 0; if (lidT && Math.abs(y) < 60 && Math.abs(x - 258) < 70) { const d = near(lidT, x, y, zc); if (d < R - 0.25) lid = R - d; }
      if (c > 0.5 || lid > 0) hit.push({ ball: [x, y, Math.round(zc)], deep: Math.round(Math.max(c, lid) * 10) / 10, by: lid > c ? "the open lid" : at }); }
    const g = {}; for (const h of hit) { const k = h.by === "the open lid" ? "the open lid" : (Math.floor(h.by[0] / 10) * 10) + "," + (Math.floor(h.by[1] / 10) * 10) + " h" + (Math.floor(h.by[2] / 10) * 10); (g[k] = g[k] || []).push(h); }
    return { hits: hit.length, by: Object.entries(g).sort((p, q) => q[1].length - p[1].length).map(([k, v]) => [k, v.length, Math.max(...v.map((h) => h.deep)), v.sort((p, q) => q.deep - p.deep)[0].ball]) }; };
  const out = { selfTest3D_expect5: Math.round(selfTest * 100) / 100, freeToday: free.length, knownPass: test(HT) };
  { const post = new T.Mesh(new T.BoxGeometry(10, 40, 10), new T.MeshStandardMaterial({ color: 0xff00ff })); post.position.set(0, HT.at(300, 90) + 20, 90 - 1500); sc().add(post); out.knownFail = test(map()); sc().remove(post); }
  for (const [name, opt] of [["A", ""], ["B", "B"], ["C", "C"]]) for (const op of [0, 1]) { window.__jopt = opt; await J.build(a, 2, op, 1);
    let lidT = null, hg = null; sc().traverse((o) => { if (o.name === "jLidHinge") hg = o; });
    if (op && hg) { lidT = tris(hg); hg.visible = false; }
    const H = map(); out[name + (op ? " open" : " shut")] = test(H, lidT); if (!op && name !== "A") { out[name + " list"] = free.map(([x, y, zc]) => { const [c, at] = clash(H, x, y, zc); return c > 0.5 ? [x, y, Math.round(zc), Math.round(c * 10) / 10, at] : null; }).filter(Boolean); } if (hg) hg.visible = true; }
  /* today's drain mouth: the free floor places along x at each y, as runs */
  out.todayGap = {}; for (const y of [-60, -50, -40, -30, -22, -16, -12]) { const xs = free.filter((f) => f[1] === y && f[2] < 20).map((f) => f[0]); const runs = []; for (const x of xs) { if (runs.length && x - runs[runs.length - 1][1] <= 2) runs[runs.length - 1][1] = x; else runs.push([x, x]); } out.todayGap[y] = runs; }
  return out;
})()
