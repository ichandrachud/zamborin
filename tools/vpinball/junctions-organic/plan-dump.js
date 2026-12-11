/* PLAN DUMP (junction-organic, 2026-12-10): what stands at the gym/pool join today, for the drawing. A drawing aid.
   The physics' walls and posts within the band (their floor), the rails that pass, and the scene's height map (measure2.js).
   Run: J=0 EXPR="$(cat plan-dump.js)" node ../junctions/jshot.mjs probe */
(async () => {
  const W = await import("/tools/vpinball/junctions/measure2.js?v=" + Date.now());
  const a = window.__ascent, S = a.SIM, Y0 = +(window.__Y0 || 1780), Y1 = +(window.__Y1 || 2220);
  const segs = S.SEG.filter((s) => Math.max(s[1], s[3]) >= Y0 && Math.min(s[1], s[3]) <= Y1).map((s) => s.map((v) => typeof v === "number" ? Math.round(v * 10) / 10 : v));
  const circs = S.CIRC.filter((c) => c[1] >= Y0 - 20 && c[1] <= Y1 + 20).map((c) => c.map((v) => Math.round(v * 10) / 10));
  const rails = S.RAILS.map((r) => { const P = []; for (let s = 0; s <= r.L; s += 4) { const p = S.railPos(r, s); if (p[1] >= Y0 && p[1] <= Y1) P.push([Math.round(p[0]), Math.round(p[1]), Math.round(p[2])]); } return [r.id, r.name, P]; }).filter((r) => r[2].length);
  const { scene } = a.r3d.measure.three();
  const H = W.hmap(scene, 0, 600, Y0, Y1, 2);
  const hm = []; for (let j = 0; j < H.H; j++) { const row = []; for (let i = 0; i < H.W; i++) row.push(Math.round(H.h[j * H.W + i])); hm.push(row); }
  const sau = S.SAUCERS.filter((s) => s.y >= Y0 && s.y <= Y1).map((s) => [s.kind, s.x, s.y, s.cap]);
  return { segs, circs, rails, sau, hm: { x0: 0, y0: Y0, res: 2, rows: hm }, flips: S.FL ? S.FL.filter((f) => f.y >= Y0 - 40 && f.y <= Y1).map((f) => ({ x: f.x, y: f.y, len: f.len, side: f.side })) : null };
})()
