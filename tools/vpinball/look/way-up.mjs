// THE WAY UP'S ARROW (2026-12-22): with each room's way up open, is the white arrow lit in front of the ride that goes up, and
// does it point into its mouth? (The gym's lay before the old ramp for eleven days after the way up moved.)
// (The tank's escape chute is a lane, not a rail: its mouth is a point read off the table.)
//   node --experimental-websocket cdp3d.mjs way-up.mjs        env ROOMS=0,1  OUT=<path> for a picture of each
export default async ({ page }) => { await page.viewport(390, 760, true, 2); let bad = 0;
  await page.goto(`http://127.0.0.1:${process.env.PORT || 5503}/lacerta/?harness=1&start=gym&v=${Date.now()}`, 5000);
  for (let i = 0; i < 160; i++) { let ok = false; try { ok = await page.eval('!!(window.__ascent && __ascent.r3d) && ![...document.querySelectorAll("[role=progressbar]")].some((e) => e.offsetParent !== null)'); } catch (e) {} if (ok) break; await page.sleep(250); }
  for (const R of (process.env.ROOMS || '0,1,2,3,4,5').split(',').map(Number)) {
    const q = JSON.parse(await page.eval(`(()=>{ const a=__ascent; a.manual(true); const w=a.world, g=w.g, S=a.SIM, R=${R}; g.stage=R>=3?1:0; w.phase='play'; g.inPlay=true; w.rail=-1; w.hold=-1; w.mb=null; if(R>=3) S.skipTo(w,R);
      const M=g.M[R]; M.run=-1; M.menu=false; M.passed[0]=w.t; M.passed[1]=w.t; S._rules.openWay(w,R,true); const [hx,hy]=S.heldAt(R,'L');
      for(let i=0;i<150||(i<900&&/Ignition/.test(S.beatText(w)));i++){ w.phase='play'; w.room=R; w.x=w.px=w.ax=hx; w.y=w.py=w.ay=hy; w.vx=w.vy=0; w.fl=0; w.at=w.t; g.o2=100; w.notes.length=0; a.step(16); a.render(); }
      const r=[S.CHAN,null,S.LOOP,S.RAMP_E,S.RAMP_T,S.EVA][R], m=r?[r.X[0],r.Y[0],r.hwAt?r.hwAt(6):26]:[S.TP.escape[0][0],1000+S.TP.escape[0][1],S.TP.chuteMouth], y0=S.ROOMS[R].y0;
      const lit=a.r3d.measure.cueAudit(R).filter(o=>o.shape==='arrow'&&o.v>=0.9&&(o.col===undefined||!/canister/.test(o.key))).map(o=>{ if(!m) return {key:o.key}; const X=m[0]-o.x, Y=m[1]-y0-o.y, c=Math.cos(o.ang), s=Math.sin(o.ang); return {key:o.key, ahead:Math.round(X*c+Y*s), aside:Math.round(Math.abs(X*s-Y*c))}; });
      return JSON.stringify({beat:S.beatText(w), half:m?Math.round(m[2]):null, lit}); })()`));
    const ok = q.lit.some((o) => o.ahead > 0 && o.ahead < 170 && o.aside <= q.half); if (!ok) bad++;
    console.log((ok ? '  ok   ' : '  FAIL ') + R + ' ' + q.beat + '  mouth half ' + q.half + '  ' + JSON.stringify(q.lit)); if (process.env.OUT) await page.shot(`${process.env.OUT}-${R}.png`, null); }
  console.log(bad ? bad + ' ways up have no arrow into them' : 'every way up has its arrow'); };
