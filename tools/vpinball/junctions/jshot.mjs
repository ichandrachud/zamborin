// THE JUNCTIONS' CAMERA (junction-draw, 2026-12-09): pictures of the six joins between LACERTA's rooms, today and as drawn.
// A drawing tool only: it changes nothing in the game. The drawn junctions are model code (model.js, this folder), added to
// the page's scene after it has loaded, in this tool's page only.
//
//   node tools/vpinball/junctions/jshot.mjs <mode>   PORT=5483  OUT=<folder>  J=0,1,2,3,4,5  [STATE=today|shut|open|all]
//   modes:  cam    each junction through its junction camera (the lower room's game camera, raised to centre the join)
//                  PICK='[[px, py], ...]' also prints what the camera sees at those pixels (the nearest three parts)
//                  PROJ='[[x, y, h], ...]' also prints where those table points land in the picture (pixels)
//           phone  each junction as a phone shows it in play (390 x 844, the score bar on), the ball climbing to the door
//           look   LOOK=ex,ey,eh,tx,ty,th,fov  a close look from any eye (no ball)
//           probe  EXPR='...' evaluated at rest in the lower room
//   STATE: today (the game as it is), shut (the drawn junction, its door shut, lamps counting LIT of N), open (door open),
//          carved (today with only the bar taken out: the colour measure's reference)
//   LIT=1 (how many of the door's lamps are lit when shut; default 1), FRAMES (open animation frames for the clip: CLIP=1)
// The browser: tools/chrome.mjs (the headless shell), over a pipe; the page from YOUR server on YOUR port.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { launch } from '../../chrome.mjs';

const MODE = process.argv[2] || 'cam';
const PORT = process.env.PORT || 5483;
const OUT = path.resolve(process.env.OUT || path.join(os.tmpdir(), 'jshot'));
const KEYS = ['gym', 'pool', 'sim', 'pad', 'tanks', 'capsule'];
const START = { gym: 'gym', pool: 'tank', sim: 'hall', pad: 'pad', tanks: 'tanks', capsule: 'capsule' };
const CAMS = { gym: 'today-gym', pool: 'today-tank', sim: 'today-hall', pad: 'eng-pad', tanks: 'today-tanks', capsule: 'today-capsule' };
const FS = path.join(os.homedir(), 'Library/Mobile Documents/com~apple~CloudDocs/Claude Projects/Zamborin/source-assets/vpinball/sketches/2026-12-05-finish-six');
const JS = (process.env.J || '0,1,2,3,4,5').split(',').filter(Boolean).map(Number);
const STATES = (process.env.STATE || 'today').split(',').filter(Boolean);
const LIT = process.env.LIT != null ? +process.env.LIT : 1;
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'jshot-'));
const proc = launch(['--headless', '--ignore-gpu-blocklist', '--remote-debugging-pipe', `--user-data-dir=${prof}`, '--hide-scrollbars', '--autoplay-policy=no-user-gesture-required', 'about:blank'],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] });
const toB = proc.stdio[3], fromB = proc.stdio[4];
let id = 0, buf = Buffer.alloc(0), session = null; const pending = new Map(); const logs = [];
fromB.on('data', (chunk) => {
  buf = Buffer.concat([buf, chunk]); let z;
  while ((z = buf.indexOf(0)) >= 0) {
    const d = JSON.parse(buf.slice(0, z).toString('utf8')); buf = buf.slice(z + 1);
    if (d.id && pending.has(d.id)) { const { res, rej } = pending.get(d.id); pending.delete(d.id); d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result); continue; }
    const p = d.params || {};
    if (d.method === 'Runtime.consoleAPICalled') logs.push({ type: p.type, text: p.args.map((a) => a.value ?? a.description ?? '').join(' ') });
    else if (d.method === 'Runtime.exceptionThrown') logs.push({ type: 'exception', text: p.exceptionDetails.exception?.description || p.exceptionDetails.text });
    else if (d.method === 'Network.responseReceived' && p.response.status >= 400) logs.push({ type: 'http-' + p.response.status, text: p.response.url });
  }
});
const send = (method, params, top) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej });
  const msg = { id: i, method, params: params || {} }; if (session && !top) msg.sessionId = session; toB.write(JSON.stringify(msg) + '\0'); });
const BLOCK = ['*googleapis*', '*googlesyndication*', '*gstatic*', '*_vercel*', '*doubleclick*', '*google-analytics*', '*googletagmanager*'];
async function open() {
  const { targetInfos } = await send('Target.getTargets', {}, true);
  const t = targetInfos.find((q) => q.type === 'page');
  ({ sessionId: session } = await send('Target.attachToTarget', { targetId: t.targetId, flatten: true }, true));
  for (const m of ['Runtime.enable', 'Log.enable', 'Page.enable', 'Network.enable']) await send(m);
  await send('Network.setBlockedURLs', { urls: BLOCK });
}
const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text); return r.result.value; };
const STEPS = +(process.env.STEPS || 120);
const SIZES = { p390: [390, 844, true, 2], p664: [390, 664, true, 2], desk: [1280, 900, false, 1] };
const problems = () => logs.filter((l) => l.type !== 'log' && l.type !== 'info' && l.type !== 'debug' && !/_vercel|ERR_ABORTED|adsbygoogle|googlesyndication|willReadFrequently|fonts.googleapis/.test(l.text));

// the page at a room, at rest, its clock stopped (ascent-compare.mjs's boot, kept the same)
async function boot(key, size) {
  const [w, h, mob, dpr] = SIZES[size];
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: mob });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mob, maxTouchPoints: mob ? 5 : 1 });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/lacerta/?harness=1&start=${START[key]}${process.env.EXTRA || ''}&v=${Date.now()}` });
  await sleep(1500);
  for (let i = 0; i < 960; i++) { let ok = false; try { ok = await ev('!!(window.__ascent && window.__ascent.r3d && (window.__ascent.r3d.FX.hold = true, window.__ascent.r3d.ready) && window.__ascent.r3d.painted.every(Boolean))'); } catch (_) {} if (ok) break;
    if (i > 40 && logs.some((l) => l.type === 'exception')) throw new Error(key + ': the page throws while it loads'); if (i === 959) throw new Error(key + ': not ready in 4 minutes'); await sleep(250); }
  await sleep(400);
  await ev(`(() => { const a = window.__ascent; a.manual(true);
    const dn = Date.now; Date.now = () => 1765000000000; try { a.restart(); } finally { Date.now = dn; }
    if (!window.__cmpT) { window.__cmpT = { t: performance.now() }; performance.now = () => window.__cmpT.t; }
    a.render(); a.firstPress && a.firstPress(); a.skipIntro && a.skipIntro(); return 1; })()`);
  await ev(`(() => { const a = window.__ascent, T = window.__cmpT; a.measure.clock(10); for (let i = 0; i < ${STEPS}; i++) { T.t += 1000 / 60; a.step(1000 / 60); }
    a.measure.attract(false); for (let k = 0; k < 4; k++) { T.t += 1000 / 60; a.render(); } return 1; })()`);
}
async function shot(file) { const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false }); fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file; }
const dataUrlTo = (url, file) => fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));

// the junction camera: the lower room's own game camera (its drawing camera file), raised along the table until the join
// (the lower room's top edge, y0) stands at FRAC of the frame's height. Same lens, same tilt: today's camera, moved up.
const FRAC = +(process.env.FRAC || 0.47);
const setJCam = (C, yJ) => `const cam = window.__ascent.r3d.measure.three().camera, M = cam.matrixWorld.constructor, V = cam.position.constructor;
  { const Vi = new M().fromArray(${JSON.stringify(C.Vi)}), P = new M().fromArray(${JSON.stringify(C.P)}), Mw = Vi.clone().invert();
    Mw.decompose(cam.position, cam.quaternion, cam.scale); cam.updateMatrixWorld(true); cam.projectionMatrix.copy(P); cam.projectionMatrixInverse.copy(P).invert(); }
  const z0 = cam.position.z, py = (dz) => { cam.position.z = z0 + dz; cam.updateMatrixWorld(true); return (1 - new V(0, 0, ${yJ} - 1500).project(cam).y) / 2; };
  let lo = -1500, hi = 300; for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (py(m) > ${FRAC}) lo = m; else hi = m; } py((lo + hi) / 2);
  window.__jcam = { pos: cam.position.toArray(), quat: cam.quaternion.toArray(), P: Array.from(cam.projectionMatrix.elements) };`;
const RENDER = `(() => { const r3d = window.__ascent.r3d; r3d.FX.noBall = true; window.__cmpT.t += 1000 / 60; r3d.render(window.__ascent.world);
  return r3d.measure.three().renderer.domElement.toDataURL('image/png'); })()`;
// the drawn junction, from model.js on this server (state: 'shut' | 'open' | a number 0..1 the door's travel)
const JOPT = process.env.JOPT || '';      // (pass 2) the option drawn at hall/pad: '' (pass 1, now A), 'B', 'C'
const MODEL = (j, state, lit) => `(async () => { window.__jopt = ${JSON.stringify(JOPT)}; window.__optOverride = ${process.env.OVR || 'null'}; const J = await import('/tools/vpinball/junctions/model.js?v=' + Date.now()); return J.build(window.__ascent, ${j}, ${JSON.stringify(state)}, ${lit}); })()`;
const TAG = (j) => 'j' + j + JOPT + (process.env.JMOD ? '-' + process.env.JMOD : '');
// (organic, 2026-12-10) JMOD=organic: the drawn junction is ../junctions-organic/organic.js instead, its state by name (its
// STATES: carved | shut | ready | opening | open | climb) or OST='{...}' (a state object of its own)
const JMOD = process.env.JMOD || '';
const ORG = (st) => `(async () => { const O = await import('/tools/vpinball/junctions-organic/organic.js?v=' + Date.now()); return O.build(window.__ascent, ${process.env.OST ? process.env.OST : JSON.stringify(st)}); })()`;
const drawn = (j, st) => (JMOD ? ev(ORG(st)) : ev(MODEL(j, st === 'open' ? 1 : st === 'shut' || st === 'carved' ? 0 : +st, LIT)));

async function cam() {
  for (const j of JSS()) {
    const key = KEYS[j], C = JSON.parse(fs.readFileSync(path.join(FS, 'division/renders', CAMS[key] + '.json'), 'utf8'));
    const yJ = process.env.YJ ? +process.env.YJ : 2000 - 1000 * j;      // the join: the lower room's top edge (organic: YJ, any y)
    for (const st of STATES) {
      logs.length = 0; await boot(key, 'p664');
      let info = null;
      if (st === 'carved' && !JMOD) await ev('window.__carveOnly = true');
      if (st !== 'today') info = await drawn(j, st);
      // (organic, 2026-12-10: the camera set and the picture drawn in ONE evaluation: on b58f345 the page's loading cover
      // re-lays the canvas between two evaluations, which put the game's own camera back)
      const url = await ev(`(() => { ${setJCam(C, yJ)} const r3d = window.__ascent.r3d; r3d.FX.noBall = !window.__jballShow; window.__cmpT.t += 1000 / 60; r3d.render(window.__ascent.world);
        return r3d.measure.three().renderer.domElement.toDataURL('image/png'); })()`); const f = path.join(OUT, `${TAG(j)}-${st}.png`); dataUrlTo(url, f);
      const pr = problems(); console.log('junction', j, st, '->', f, info ? JSON.stringify(info).slice(0, 300) : '', pr.length ? 'PROBLEMS ' + JSON.stringify(pr.slice(0, 3)) : '');
      // (organic v3) PROJ='[[x, y, h], ...]': where those table points land in the picture (pixels), for the sheet's labels
      if (process.env.PROJ) console.log('proj', JSON.stringify(await ev(`(() => { const { camera, renderer } = window.__ascent.r3d.measure.three(), cv = renderer.domElement, V = camera.position.constructor;
        { const J = window.__jcam; camera.position.fromArray(J.pos); camera.quaternion.fromArray(J.quat); camera.updateMatrixWorld(true); camera.projectionMatrix.fromArray(J.P); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }
        return ${process.env.PROJ}.map(([x, y, h]) => { const q = new V(x - 300, h, y - 1500).project(camera); return [Math.round((q.x + 1) / 2 * cv.width), Math.round((1 - q.y) / 2 * cv.height)]; }); })()`)));
      // (organic v2) PICK='[[px, py], ...]': what the camera sees at those picture pixels (a drawing aid: the first three hits)
      if (process.env.PICK) console.log('pick', JSON.stringify(await ev(`(() => { const { scene, camera, renderer } = window.__ascent.r3d.measure.three(), cv = renderer.domElement, V = camera.position.constructor;
        { const J = window.__jcam; camera.position.fromArray(J.pos); camera.quaternion.fromArray(J.quat); camera.updateMatrixWorld(true); camera.projectionMatrix.fromArray(J.P); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); }   // (the page puts its own camera back between evaluations)
        const ms = []; scene.traverse((o) => { if ((o.isMesh) && o.geometry && o.geometry.attributes.position) { let v = true, g = o, org = false; while (g) { if (!g.visible) v = false; if (g.userData && g.userData.organic) org = true; g = g.parent; } if (v) ms.push([o, org]); } });
        return ${process.env.PICK}.map(([px, py]) => { const o = camera.position.clone(), d = new V(px / cv.width * 2 - 1, 1 - py / cv.height * 2, 0.5).unproject(camera).sub(o).normalize(); const hits = [];
          for (const [m, org] of ms) { m.updateMatrixWorld(true); const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count, W = m.matrixWorld;
            const vt = (k) => new V().fromBufferAttribute(P, I ? I.getX(k) : k).applyMatrix4(W); let best = 1e9;
            for (let k = 0; k + 2 < n; k += 3) { const a = vt(k), b = vt(k + 1), c = vt(k + 2), e1 = b.clone().sub(a), e2 = c.clone().sub(a), p = d.clone().cross(e2), det = e1.dot(p); if (Math.abs(det) < 1e-9) continue;
              const t0 = o.clone().sub(a), u = t0.dot(p) / det; if (u < 0 || u > 1) continue; const q = t0.clone().cross(e1), w = d.dot(q) / det; if (w < 0 || u + w > 1) continue; const t = e2.dot(q) / det; if (t > 0 && t < best) best = t; }
            if (best < 1e9) { const h = o.clone().add(d.clone().multiplyScalar(best)), mt = Array.isArray(m.material) ? m.material[0] : m.material; hits.push([best, m.name || m.geometry.type, org ? 'MINE' : 'today', mt && mt.color ? mt.color.getHexString() : '', mt && mt.map ? 'map' : '', [h.x + 300, h.z + 1500, h.y].map(Math.round).join(',')]); } }
          return hits.sort((x, y) => x[0] - y[0]).slice(0, 3).map((h) => h.slice(1)); }); })()`)));
    }
  }
}
// the phone in play: the lower room at rest at 390 x 844, the bar on, the ball put on its way up just under the door
async function phone() {
  for (const j of JSS()) {
    const key = KEYS[j];
    for (const st of STATES) {
      logs.length = 0; await boot(key, 'p390');
      if (!process.env.PHONEREST) await ev('window.__jball = true');
      if (st !== 'today') await drawn(j, st);
      const B = process.env.BALL ? process.env.BALL.split(';')[JSS().indexOf(j)] : '';
      if (B) await ev(`(() => { const w = window.__ascent.world, [x, y] = ${JSON.stringify(B.split(',').map(Number))}; w.x = x; w.y = y; w.vx = 0; w.vy = 0; return 1; })()`);
      // the phone follows a ball riding a ramp between rooms (play.js: target = w.y): the camera is led up the way by a ball
      // held on the route's rail (camRail) for 1.5 s of play; the ball drawn is the model's own, on the route under the door
      if (!process.env.PHONEREST) await ev(`(() => { const a = window.__ascent, T = window.__cmpT, w = a.world, J = window.__junction, cr = J && J.S.camRail; if (!cr && !(J && J.S.camCy)) return 0;
        if (!cr && J && J.S.camCy) { const c = a.view().cam; c.cy = J.S.camCy[0]; c.span *= J.S.camCy[1]; a.r3d.FX.noBall = true; for (let k = 0; k < 3; k++) { T.t += 1000 / 60; a.r3d.render(w, c); }
          // (the phone's apron, drawn by the page over the 3D at rest, fades out as the view rises (play.js drawApron): cleared here)
          for (const cv of document.querySelectorAll('canvas')) { if (cv === a.r3d.measure.three().renderer.domElement) continue; const g = cv.getContext('2d'); if (!g) continue; const top = Math.round(cv.height * 0.6); g.clearRect(0, top, cv.width, cv.height - top); }
          return 2; }
        const r = a.SIM.RAILS[cr[0]], pin = () => { const p = a.SIM.railPos(r, cr[1]); w.rail = r.id; w.rs_ = cr[1]; w.rv = 0; w.x = p[0]; w.y = p[1]; w.vx = 0; w.vy = 0; w.hold = -1; w.phase = "play"; w.cfLow = false; };
        if (w.phase !== 'play') w.phase = 'play';
        for (let k = 0; k < 90; k++) { pin(); T.t += 1000 / 60; a.step(1000 / 60); }
        pin(); a.r3d.FX.noBall = true; for (let k = 0; k < 3; k++) { T.t += 1000 / 60; a.render(); } return 1; })()`);
      if (process.env.PHONEREST) await ev(`(() => { const a = window.__ascent, T = window.__cmpT; a.r3d.FX.noBall = true; for (let k = 0; k < 3; k++) { T.t += 1000 / 60; a.render(); } return 1; })()`);
      const f = path.join(OUT, `${TAG(j)}-${st}-phone${process.env.PHONEREST ? 'rest' : ''}.png`); await shot(f); console.log('phone', j, st, '->', f, problems().length ? JSON.stringify(problems().slice(0, 3)) : '');
    }
  }
}
async function look() {
  for (const j of JSS()) for (const st of STATES) { logs.length = 0; await boot(KEYS[j], 'p664');
    const L = (process.env.LOOKS ? process.env.LOOKS.split(';')[JSS().indexOf(j)] : process.env.LOOK || '').split(',').map(Number);
    if (st !== 'today') await drawn(j, st);
    const url = await ev(`(() => { const r3d = window.__ascent.r3d; r3d.measure.look(${JSON.stringify(L)}); r3d.FX.noBall = true; window.__cmpT.t += 1000 / 60; r3d.render(window.__ascent.world);
      return r3d.measure.three().renderer.domElement.toDataURL('image/png'); })()`);
    const f = path.join(OUT, (process.env.OUTNAME || `${TAG(j)}-${st}-look`) + '.png'); dataUrlTo(url, f); console.log('look', j, st, f, problems().length ? JSON.stringify(problems().slice(0, 3)) : ''); }
}
// a page of this server (PAGE=/path?query) at W x H, shot when window.__done (the room 7 model's page)
async function page() {
  const w = +(process.env.W || 600), h = +(process.env.H || 1000);
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}${process.env.PAGE}&w=${w}&h=${h}&v=${Date.now()}` });
  for (let i = 0; i < 240; i++) { let ok = false; try { ok = await ev('!!window.__done'); } catch (_) {} if (ok) break; await sleep(250); }
  await sleep(800);
  const url = await ev(`document.getElementById('gl').toDataURL('image/png')`); const f = path.join(OUT, process.env.OUTNAME || 'page.png'); dataUrlTo(url, f);
  console.log('page ->', f, JSON.stringify(problems().slice(0, 4)));
}
// a door opening, frame by frame (CLIP=frames): one page, the model rebuilt at each step of the lid's travel, the same look
async function clip() {
  const n = +(process.env.CLIP || 24), j = JSS()[0], L = (process.env.LOOK || '').split(',').map(Number);
  await boot(KEYS[j], 'p664');
  for (let i = 0; i < n; i++) {
    const t = Math.min(1, i / (n - 1) * 1.25), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;    // (ease in and out; the last fifth held open)
    const st = i === n - 1 ? 1 : t >= 1 ? 1 : Math.min(0.999, e);
    await ev(MODEL(j, st, LIT));
    const url = await ev(`(() => { const r3d = window.__ascent.r3d; r3d.measure.look(${JSON.stringify(L)}); r3d.FX.noBall = true; window.__cmpT.t += 1000 / 60; r3d.render(window.__ascent.world);
      return r3d.measure.three().renderer.domElement.toDataURL('image/png'); })()`);
    dataUrlTo(url, path.join(OUT, `clip-${String(i).padStart(3, '0')}.png`));
  }
  console.log('clip', j, n, 'frames ->', OUT, JSON.stringify(problems().slice(0, 3)));
}
// no ball through a solid (check.js): each junction's drawn solid against the ball on its ways through the join
async function check() {
  const all = [];
  for (const j of JSS()) { logs.length = 0; await boot(KEYS[j], 'p664');
    const r = await ev(`(async () => { window.__jopt = ${JSON.stringify(JOPT)}; const C = await import('/tools/vpinball/junctions/check.js?v=' + Date.now()); const out = await C.run(window.__ascent, ${j}); out.opt = window.__jopt || 'A'; out.door = window.__junction.S.door; return out; })()`);
    console.log(JSON.stringify(r)); all.push(r); }
  if (process.env.CHECKOUT) fs.writeFileSync(process.env.CHECKOUT, JSON.stringify(all, null, 1));
}
// (pass 2) the measures of one option at hall/pad (measure2.js): what the junction hides from the junction camera and from the
// phone's (the hall at rest: the ball a room below), the side walls' profile along the table, the door's and lamps' size on
// the phone. STATE: today (the game; its baseline the bar carved out) or shut. MEASOUT=<file.json>
const TODAY_PARTS = { opt: 'today', door: { x: 258, y: -14, h: 64, r: 16, R2: 24 }, lamps: Array.from({ length: 10 }, (_, k) => { const a = k / 10 * Math.PI * 2 + 0.3; return { x: 258 + Math.cos(a) * 20, y: -14 + Math.sin(a) * 20, h: 66, r: 1.9 }; }) };
const MEAS = (st, eyeExpr) => `(async () => { const W = await import('/tools/vpinball/junctions/measure2.js?v=' + Date.now()), a = window.__ascent, { scene, camera } = a.r3d.measure.three();
  const inG = (o) => { let p = o; while (p) { if (p.userData && p.userData.junction) return true; p = p.parent; } return false; };
  const flipOnly = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; const c = m && m.color ? m.color.getHexString() : ''; if (c !== 'f6f2ea' && c !== 'b0201a') return false;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); return b.min.z + 1500 > -140 && b.max.z + 1500 < 0; };
  const BOX = [-40, 640, -330, 70], HB = [40, 560, -200, -2];
  const eye = ${eyeExpr};
  let hAll, hBase;
  if (${JSON.stringify(st)} === 'today') { hAll = W.hmap(scene, ...BOX, 1); window.__carveOnly = true; const J = await import('/tools/vpinball/junctions/model.js?v=' + Date.now()); await J.build(a, 2, 0, 1); window.__carveOnly = false; hBase = W.hmap(scene, ...BOX, 1); }
  else { hAll = W.hmap(scene, ...BOX, 1); hBase = W.hmap(scene, ...BOX, 1, (o) => !inG(o)); }
  const fl = W.hmap(scene, ...BOX, 1, flipOnly);
  const hA = W.hidden(hAll, hBase, fl, eye, HB), hB = W.hidden(hBase, hBase, fl, eye, HB);
  const key = (p) => p[0] + ',' + p[1], sB = new Set(hB.floorPts.map(key)), sBf = new Set(hB.flipPts.map(key));
  const newFloor = hA.floorPts.filter((p) => !sB.has(key(p))), newFlip = hA.flipPts.filter((p) => !sBf.has(key(p)));
  const occ = (h, pts) => pts.map((p) => h.by.get(key(p))).filter(Boolean);
  return { eye: eye.map(Math.round), allFlip: hA.flipPts, allFloor: hA.floorPts, occFlip: occ(hA, newFlip).slice(0, 400), withJ: { floor: hA.floorArea, flip: hA.flipArea }, base: { floor: hB.floorArea, flip: hB.flipArea }, byJ: { floor: newFloor.length, flip: newFlip.length, flipPts: newFlip, floorPts: newFloor.slice(0, 4000) },
    flipCells: fl.h.filter((x) => x > 1).length };
})()`;
const WALLS = `(async () => { const W = await import('/tools/vpinball/junctions/measure2.js?v=' + Date.now()), a = window.__ascent, { scene } = a.r3d.measure.three();
  const band = (o) => { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); return b.min.x + 300 < 52 || b.max.x + 300 > 548; };
  const H = W.hmap(scene, -30, 630, -420, 420, 1, band); return W.walls(H, -30, 46, -400, 400, 4); })()`;
async function measure() {
  const out = { opt: JOPT || 'A', states: {} }, j = 2, C = JSON.parse(fs.readFileSync(path.join(FS, 'division/renders', CAMS.sim + '.json'), 'utf8'));
  for (const st of STATES) {
    const r = {};
    const op = st === 'open' ? 1 : 0;
    logs.length = 0; await boot('sim', 'p664');
    if (st !== 'today') await ev(MODEL(j, op, LIT));
    await ev(`(() => { ${setJCam(C, 0)} return 1; })()`);
    r.walls = await ev(WALLS);
    r.cam = await ev(MEAS(st, `(() => { const p = camera.position; return [p.x + 300, p.z + 1500, p.y]; })()`));
    logs.length = 0; await boot('sim', 'p390');
    if (st !== 'today') await ev(MODEL(j, op, LIT));
    await ev(`(() => { const a = window.__ascent, T = window.__cmpT; a.r3d.FX.noBall = true; for (let k = 0; k < 3; k++) { T.t += 1000 / 60; a.render(); } return 1; })()`);
    r.phone = await ev(MEAS(st, `(() => { const p = camera.position; return [p.x + 300, p.z + 1500, p.y]; })()`));
    r.px = await ev(`(async () => { const W = await import('/tools/vpinball/junctions/measure2.js?v=' + Date.now()), a = window.__ascent, t = a.r3d.measure.three(), cv = t.renderer.domElement, rc = cv.getBoundingClientRect();
      const parts = ${st === 'today' ? JSON.stringify(TODAY_PARTS) : 'window.__junction.parts'}; const v = a.view ? a.view() : null;
      return Object.assign(W.phonePx(t.camera, rc, parts), { rect: [rc.left, rc.top, rc.width, rc.height], inner: [innerWidth, innerHeight], view: v ? [v.x, v.y, v.w, v.h] : null }); })()`);
    out.states[st] = r; console.log('measure', JOPT || 'A', st, JSON.stringify({ cam: { withJ: r.cam.withJ, base: r.cam.base, byJ: { floor: r.cam.byJ.floor, flip: r.cam.byJ.flip } }, phone: { byJ: { floor: r.phone.byJ.floor, flip: r.phone.byJ.flip } }, px: { door: r.px.door, lamps: r.px.lamps } }), problems().length ? JSON.stringify(problems().slice(0, 3)) : '');
  }
  if (process.env.MEASOUT) fs.writeFileSync(process.env.MEASOUT, JSON.stringify(out));
}
// (pass 2) the side walls' raw heights, both sides (the right one mirrored onto the left), x -30 to 46, y -300 to 300, a unit grid
async function wallgrid() {
  const st = STATES[0]; logs.length = 0; await boot('sim', 'p664');
  if (st !== 'today') await ev(MODEL(2, 0, LIT));
  const g = await ev(`(async () => { const W = await import('/tools/vpinball/junctions/measure2.js?v=' + Date.now()), a = window.__ascent, { scene } = a.r3d.measure.three();
    const H = W.hmap(scene, -30, 630, -300, 300, 1); const L = [], R = [];
    for (let j = 0; j < 600; j++) { const l = [], r = []; for (let i = 0; i < 76; i++) { l.push(Math.round(Math.max(0, H.at(-30 + i + 0.5, -300 + j + 0.5)) * 10) / 10); r.push(Math.round(Math.max(0, H.at(630 - i - 0.5, -300 + j + 0.5)) * 10) / 10); } L.push(l); R.push(r); }
    return { x0: -30, y0: -300, L, R }; })()`);
  fs.writeFileSync(process.env.WALLOUT, JSON.stringify(g)); console.log('wallgrid', JOPT || 'A', st, process.env.WALLOUT);
}
async function probe() { for (const j of JSS()) { await boot(KEYS[j], 'p664'); const r = JSON.stringify(await ev(process.env.EXPR || '1'));
  // (organic: PROBEOUT=<file> writes the answer whole; a long console line is cut off by process.exit)
  if (process.env.PROBEOUT) { fs.writeFileSync(process.env.PROBEOUT, r); console.log(j, 'probe ->', process.env.PROBEOUT, r.length); } else console.log(j, r); } }
function JSS() { return JS; }

try {
  await open();
  if (MODE === 'cam') await cam(); else if (MODE === 'phone') await phone(); else if (MODE === 'look') await look(); else if (MODE === 'probe') await probe(); else if (MODE === 'page') await page(); else if (MODE === 'clip') await clip(); else if (MODE === 'check') await check(); else if (MODE === 'measure') await measure(); else if (MODE === 'wallgrid') await wallgrid(); else console.log('modes: cam | phone | look | probe');
} catch (e) { console.error('ERROR', e); console.error('the page said:', JSON.stringify(problems().slice(0, 8), null, 1)); process.exitCode = 1; }
try { await send('Browser.close', {}, true); } catch (_) {}
proc.kill(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch (_) {}
process.exit();
