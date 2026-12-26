// THE FIGURE/GROUND CHECK (owner on the pad, 2026-11-29: "hard to differentiate which is the painting on the table and
// which are the objects to hit"). The painting is the ground, the parts the figure: every room must pass this as well as
// the next-shot check. Each room at rest is rendered three ways through measure.layers(): as played, the painting alone
// ('paint'), the parts without lamp light ('parts'); where 'parts' differs from 'paint' is a part. figure-ground.py then
// measures the frame as played. With the game served at localhost:5302 (the vpinball preview):
//   node --experimental-websocket tools/vpinball/look/cdp3d.mjs tools/vpinball/look/figure-ground.mjs
//   python3 tools/vpinball/look/figure-ground.py "$TMPDIR/ascent-look" FG-boxes.json
// env: SCENES=pad:3,... (scene:room), SIZES=p390,desk, PREFIX, OUT (default $TMPDIR/ascent-look), GRADES=file.json (try
// TONE settings first, through measure.retone: [[name, {room: TONE}]]). Needs chrome-headless-shell (Playwright's), numpy, PIL.
// Floors at 406d0ea, edges against clutter on a phone: gym 20.3, tank 12.9, hall 10.2, engines 9.9, fuel tanks 19.7,
// capsule 13.0 (desktop 12.6, 11.7, 7.5, 6.5, 9.8, 6.8). Before the fix the engines were 2.1.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
export default async ({ page }) => {
  const OUT = (process.env.OUT || path.join(os.tmpdir(), 'ascent-look')) + '/'; fs.mkdirSync(OUT, { recursive: true });
  const PREFIX = process.env.PREFIX || 'FG-';
  const DIMS = { desk: [1280, 900, false, 1], p390: [390, 844, true, 2] }, boxes = {};
  const SCN = (process.env.SCENES || 'gym:0,tank:1,hall:2,pad:3,tanks:4,capsule:5').split(',').map((s) => s.split(':'));
  const GR = process.env.GRADES ? JSON.parse(fs.readFileSync(process.env.GRADES)) : [['now', {}]];
  for (const sz of (process.env.SIZES || 'p390').split(',')) {
    const [w, h, mob, dpr] = DIMS[sz];
    await page.viewport(w, h, mob, dpr);
    await page.goto('http://localhost:5302/lacerta/?harness=1&tone=live&v=' + Date.now(), 5000);
    for (let i = 0; i < 80; i++) { const p = await page.eval('JSON.stringify(window.__ascent && window.__ascent.r3d && window.__ascent.r3d.painted)'); if (p && p !== 'null' && p !== 'undefined' && JSON.parse(p) && JSON.parse(p).every(Boolean)) break; await page.sleep(250); }
    await page.eval('window.__ascent.manual(true), window.__ascent.firstPress(), window.__ascent.skipIntro(), 1');
    const r = JSON.parse(await page.eval(`JSON.stringify(document.getElementById('game').getBoundingClientRect())`));
    const clip = mob ? null : { x: r.x, y: r.y, width: r.width, height: r.height };
    for (const [gname, tones] of GR) {
      for (const [k, T] of Object.entries(tones)) { if (k === 'js') await page.eval(T); else await page.eval(`window.__ascent.measure.retone(${k}, ${JSON.stringify(T)}), 1`); }
      for (const [sc, room] of SCN) {
        await page.eval(`(() => { const a = window.__ascent; a.scene('${sc}'); a.measure.clock(10); for (let i = 0; i < 40; i++) a.step(1000/60); a.measure.attract(false); for (let k = 0; k < 4; k++) a.render(); return 1; })()`);
        await page.sleep(60);
        const base = OUT + PREFIX + gname + '-' + sc + '-' + sz;
        await page.shot(base + '.png', clip);
        for (const mode of ['paint', 'parts']) {
          await page.eval(`(() => { const a = window.__ascent; a.measure.layers('${mode}'); for (let k = 0; k < 3; k++) a.render(); return 1; })()`);
          await page.sleep(40); await page.shot(base + '.' + mode + '.png', clip);
        }
        await page.eval(`(() => { const a = window.__ascent; a.measure.layers(null); a.render(); return 1; })()`);
        const y0 = await page.eval(`window.__ascent.SIM.ROOMS[${room}].y0`);
        const box = JSON.parse(await page.eval(`(() => { const a = window.__ascent, p0 = a.project(50, ${y0} + 20, 0), p1 = a.project(550, ${y0} + 960, 0); return JSON.stringify([p0[0], p0[1], p1[0], p1[1]]); })()`));
        const cw = mob ? w : r.width, ch = mob ? h : r.height;
        boxes[PREFIX + gname + '-' + sc + '-' + sz] = [Math.max(0, box[0]), Math.max(0, box[1]), Math.min(cw, box[2]), Math.min(ch, box[3])].map((v) => Math.round(v * dpr));
        await page.eval('window.__ascent.measure.attract(null), 1');
      }
    }
  }
  fs.writeFileSync(OUT + PREFIX + 'boxes.json', JSON.stringify(boxes));
  const errs = page.logs.filter((l) => l.type !== 'log' && !/_vercel|ERR_ABORTED|adsbygoogle|googlesyndication|willReadFrequently/.test(l.text));
  console.log('done', Object.keys(boxes).length, 'console problems', errs.length, JSON.stringify(errs.slice(0, 4)));
};
