// Ascent: no indicator over another, and none hidden under a part (2026-12-02, the owner on the engines: "can you make sure
// that these indicators don't overlap?"). Two measures in render3d.js:
//   measure.overlaps(room, gap)  every insert, label and strip painted alone on a map of the room, each grown by gap/2: the
//                                pairs that share a spot (a ring's hole is not the ring)
//   measure.hidden(room)         the scene rendered with the floor black and every solid red, from the game's camera: the
//                                inserts and labels a part hides (a ring is its band; a ring round a raised part shows its
//                                near half, about 0.38 hidden, and that is as meant)
// Checked first on the layout that had the owner's overlap: it found it (the gauges' chevrons on the fuel line's ladder).
//   node --experimental-websocket tools/vpinball/look/cdp3d.mjs "$PWD/tools/vpinball/look/inserts-check.mjs"
//   env: PORT (5302), ROOMS (0,1,2,3,4,5), SCENES for the hidden check (pad:3,tanks:4,capsule:5)
export default async ({ page }) => {
  const PORT = process.env.PORT || 5302;
  const load = async (w, h, mob, dpr) => {
    await page.viewport(w, h, mob, dpr);
    await page.goto(`http://127.0.0.1:${PORT}/lacerta/?harness=1&start=pad&v=` + Date.now(), 8000);
    for (let i = 0; i < 120; i++) { let p = null; try { p = await page.eval('JSON.stringify(window.__ascent && window.__ascent.r3d && window.__ascent.r3d.painted)'); } catch (e) {} if (p && p !== 'null' && p !== 'undefined' && JSON.parse(p) && JSON.parse(p).every(Boolean)) break; await page.sleep(250); }
    await page.eval('window.__ascent.manual(true), window.__ascent.firstPress && window.__ascent.firstPress(), window.__ascent.skipIntro && window.__ascent.skipIntro(), 1');
  };
  await load(1280, 900, false, 1);
  for (const r of (process.env.ROOMS || '0,1,2,3,4,5').split(',').map(Number)) {
    const res = JSON.parse(await page.eval(`JSON.stringify(window.__ascent.r3d.measure.overlaps(${r}, 2))`));
    console.log('overlaps, room ' + r + ': ' + res.length + (res.length ? '  ' + res.map((p) => p.a + ' x ' + p.b + ' (' + p.area + ') @' + p.at.join(',')).join(' | ') : ''));
  }
  for (const [sz, w, h, mob, dpr] of [['desktop', 1280, 900, false, 1], ['phone', 390, 844, true, 2]]) {
    if (sz === 'phone') await load(w, h, mob, dpr);
    for (const [sc, room] of (process.env.SCENES || 'pad:3,tanks:4,capsule:5').split(',').map((q) => q.split(':'))) {
      await page.eval(`(() => { const a = window.__ascent; a.scene('${sc}'); for (let i = 0; i < 40; i++) a.step(1000/60); a.render(); a.render(); return 1; })()`);
      const res = JSON.parse(await page.eval(`JSON.stringify(window.__ascent.r3d.measure.hidden(${room}))`));
      console.log('hidden, ' + sz + ' ' + sc + ': ' + res.length + (res.length ? '  ' + res.map((q) => q.name + ' ' + q.hid + ' @' + q.at.join(',')).join(' | ') : ''));
    }
  }
};
