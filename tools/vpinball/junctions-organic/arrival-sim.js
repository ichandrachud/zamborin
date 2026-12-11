/* THE ARRIVAL IN THE POOL (junction-organic, 2026-12-10): the game's own physics, the ball let out of the rope's brass hatch
   (117, 1711) today and as drawn. A drawing aid: the page's walls are changed in this tool's page only (the lid's post taken
   out for the drawn case), and put back.
   Run: J=1 PROBEOUT=<file> EXPR="$(cat arrival-sim.js)" node ../junctions/jshot.mjs probe */
(() => {
  const a = window.__ascent, S = a.SIM, base = a.world, HZ = S.K.HZ, R = S.ROPE;
  const t1 = R.t1, hx = 117, hy = S.ROOMS[1].y0 + 711;
  // the lid's post (play.js THE WALLS: the lid): an upright wall at x ~89 across the hatch's chord
  const post = S.SEG.map((s, i) => [s, i]).filter(([s]) => Math.abs(s[0] - s[2]) < 0.01 && s[0] > 84 && s[0] < 96 && Math.min(s[1], s[3]) > hy - 30 && Math.max(s[1], s[3]) < hy + 30);
  const run = (vx, vy, L, noPost, secs) => {
    const saved = post.map(([s]) => s.slice()); if (noPost) for (const [s] of post) { s[0] = s[2] = -9999; }
    const w = S.clone(base); w.phase = 'play'; w.g.inPlay = true; w.rail = -1; w.hold = -1; w.room = 1;
    w.x = hx; w.y = hy; w.vx = vx; w.vy = vy; w.px = hx; w.py = hy; w.z = 0; w.fl = 0; w.ax = hx; w.ay = hy; w.at = w.t;
    S.setKeys(w, L, false);
    const P = []; let end = 'in play', tEnd = secs, ymax = 0, first = null;
    for (let i = 0; i < HZ * secs; i++) {
      S.stepOnce(w); if (i % (HZ / 20) === 0) P.push([Math.round(w.x), Math.round(w.y)]);
      const ly = w.y - S.ROOMS[1].y0; ymax = Math.max(ymax, ly);
      if (first === null && ly > 860) first = { t: +(i / HZ).toFixed(2), x: Math.round(w.x) };
      if (w.y > S.ROOMS[0].y0 - 2 || w.room !== 1) { end = 'drained to the gym'; tEnd = +(i / HZ).toFixed(2); break; }
      if (w.rail >= 0) { end = 'rail ' + w.rail; tEnd = +(i / HZ).toFixed(2); break; }
      if (w.hold >= 0) { end = 'saucer ' + w.hold; tEnd = +(i / HZ).toFixed(2); break; }
    }
    post.forEach(([s], k) => saved[k].forEach((v, j) => { s[j] = v; }));
    return { end, t: tEnd, ymax: Math.round(ymax), flipperZone: first, at: [Math.round(w.x), Math.round(w.y - S.ROOMS[1].y0)], P };
  };
  const out = { hatch: [hx, hy], t1, post: post.map(([s]) => s.slice(0, 4).map((v) => Math.round(v * 10) / 10)), today: [], drawn: [] };
  for (const v of [160, 200, 240, 280, 320, 360]) for (const L of [false, true])
    out.today.push(Object.assign({ v, L }, run(t1[0] * v, Math.max(40, t1[1] * v), L, false, 3)));
  for (const v of [40, 70, 100, 130]) for (const L of [false, true])
    out.drawn.push(Object.assign({ v, L }, run(0, v, L, true, 3)));
  return out;
})()
