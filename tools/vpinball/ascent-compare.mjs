// THE COMPARISON TOOL's camera (the rebuild's foundation, wave 0, 2026-12-09). Takes the pictures of the GAME that the
// comparison sheet sets beside the owner's approved drawings; the sheet itself is made by compare.py in
// ~/Library/Mobile Documents/com~apple~CloudDocs/Claude Projects/Zamborin/source-assets/vpinball/sketches/2026-12-05-finish-six/redesign/tools-export/
//
//   node tools/vpinball/ascent-compare.mjs shots   ROOMS=gym,pool  PORT=5470  OUT=<folder>  [FLOOR=gym:/abs/floor-gym.jpg] [PLAY=p390,desk]
//   node tools/vpinball/ascent-compare.mjs floor   ROOMS=gym  OUT=<folder>     (each room's floor as the game paints it, before the shadows)
//   node tools/vpinball/ascent-compare.mjs calib   ROOMS=gym  OUT=<folder>     (plain floors of known colours, for the floor's light)
//   node tools/vpinball/ascent-compare.mjs probe   ROOMS=gym  EXPR='...'       (a value read in the page at rest, printed)
//   node tools/vpinball/ascent-compare.mjs look    ROOMS=gym  LOOK=ex,ey,eh,tx,ty,th,fov   (a close look, from any eye)
//   (settings are environment variables: ROOMS=gym,pool node tools/vpinball/ascent-compare.mjs shots)
//
// shots, for each room (the game's keys: gym pool sim pad tanks capsule):
//   <key>-drawcam.png   the room through the DRAWING's own camera (division/renders/<cam>.json: the phone at 390 x 664, its
//                       projection and view matrices set exactly), 780 x 1328, NO score bar (every page element but the 3D
//                       canvas hidden), no ball, at rest, the clock fixed
//   <key>-parts.png     the same camera, every surface standing 1.5 or more above the floor in red (the parts), the floor
//                       black-blue, nothing drawn black: the outline the sheet compares with the drawing's
//   <key>-play-p390.png the room in play at 390 x 844 WITH the score bar, as a player sees it at rest (the ball held)
//   <key>-play-desk.png (PLAY=p390,desk) the same in the desktop frame
//   <key>-console.json  every console problem the page reported
// EXTRA='&fnd=demo' adds to the page's address (here: the foundation's parts, one of each, on the gym's floor).
// CAM=gym:/path/camera.json uses another camera file of the same form (P, Vi, LW, LH, chk) for that room.
// FLOOR=gym:/path.jpg,pool:/path.jpg shows that picture as the room's drawn floor (measure.floorArt, the harness): a room
// agent sees an exported floor in the game before anything is committed.
//
// One browser, through tools/chrome.mjs (the headless shell, the Mac's GPU), driven over a PIPE: it opens no port at all.
// The page is served by YOUR worktree's server on YOUR port (PORT, default 5470).
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { launch } from '../chrome.mjs';

const MODE = process.argv[2] || 'shots';
const PORT = process.env.PORT || 5470;
const OUT = path.resolve(process.env.OUT || path.join(os.tmpdir(), 'ascent-compare'));
const KEYS = ['gym', 'pool', 'sim', 'pad', 'tanks', 'capsule', 'station'];
const START = { gym: 'gym', pool: 'tank', sim: 'hall', pad: 'pad', tanks: 'tanks', capsule: 'capsule', station: 'station' };
const CAMS = { gym: 'today-gym', pool: 'today-tank', sim: 'today-hall', pad: 'eng-pad', tanks: 'today-tanks', capsule: 'today-capsule' };
const FS = path.join(os.homedir(), 'Library/Mobile Documents/com~apple~CloudDocs/Claude Projects/Zamborin/source-assets/vpinball/sketches/2026-12-05-finish-six');
const ROOMS = (process.env.ROOMS || KEYS.join(',')).split(',').filter(Boolean);
const PLAY = (process.env.PLAY || 'p390').split(',').filter(Boolean);
const CAMF = Object.fromEntries((process.env.CAM || '').split(',').filter(Boolean).map((s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; }));
const camFile = (key) => CAMF[key] || path.join(FS, 'division/renders', CAMS[key] + '.json');
const FLOOR = Object.fromEntries((process.env.FLOOR || '').split(',').filter(Boolean).map((s) => { const i = s.indexOf(':'); return [s.slice(0, i), s.slice(i + 1)]; }));
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- the browser, over a pipe ----
const prof = fs.mkdtempSync(path.join(os.tmpdir(), 'ascent-cmp-'));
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
    else if (d.method === 'Log.entryAdded') logs.push({ type: 'log-' + p.entry.level, text: p.entry.text + ' ' + (p.entry.url || '') });
    else if (d.method === 'Network.responseReceived' && p.response.status >= 400) logs.push({ type: 'http-' + p.response.status, text: p.response.url });
    else if (d.method === 'Network.loadingFailed' && !p.blockedReason) logs.push({ type: 'netfail', text: (p.errorText || '') });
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
// (frames stepped before a picture: 120, two seconds, so every light's fade that began while the page loaded has ended)
const STEPS = +(process.env.STEPS || 120);
const SIZES = { p390: [390, 844, true, 2], p664: [390, 664, true, 2], desk: [1280, 900, false, 1] };
const problems = () => logs.filter((l) => l.type !== 'log' && l.type !== 'info' && l.type !== 'debug' && !/_vercel|ERR_ABORTED|adsbygoogle|googlesyndication|willReadFrequently|fonts.googleapis/.test(l.text));

// the page at a room, at rest, its own clock stopped and the harness's fixed (as the kit's and the bar's tools do)
async function boot(key, size, extra) {
  const [w, h, mob, dpr] = SIZES[size];
  await send('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: mob });
  await send('Emulation.setTouchEmulationEnabled', { enabled: mob, maxTouchPoints: mob ? 5 : 1 });
  await send('Page.navigate', { url: `http://127.0.0.1:${PORT}/lacerta/?harness=1&start=${START[key]}${extra || ''}${process.env.EXTRA || ''}&v=${Date.now()}` });
  await sleep(1500);
  // (up to 4 minutes on a loaded Mac; but a page that keeps throwing is broken, not slow: given up on after 10 s of that)
  for (let i = 0; i < 960; i++) { let ok = false; try { ok = await ev('!!(window.__ascent && window.__ascent.r3d && (window.__ascent.r3d.FX.hold = true, window.__ascent.r3d.ready) && window.__ascent.r3d.painted.every(Boolean))'); } catch (_) {} if (ok) break;
    if (i > 40 && logs.some((l) => l.type === 'exception')) throw new Error(key + ': the page throws while it loads'); if (i === 959) throw new Error(key + ': not ready in 4 minutes'); await sleep(250); }
  await sleep(400);
  // THE SAME MOMENT EVERY TIME: the page's own loop stopped; the game begun again with one fixed seed (its seed is the
  // clock's, and its loop ran for however long the load took: the hall's arm stood at a different angle in every run); and
  // the page's clock (performance.now) replaced by one that moves only when this tool steps it, 1/60 s a frame, so every
  // breath, chase and fade stands where it stood the last time. (Only in this tool's page; the game is not changed.)
  await ev(`(() => { const a = window.__ascent; a.manual(true);
    const dn = Date.now; Date.now = () => 1765000000000; try { a.restart(); } finally { Date.now = dn; }
    if (!window.__cmpT) { window.__cmpT = { t: performance.now() }; performance.now = () => window.__cmpT.t; }
    a.render();   // (one frame on the new clock first: the renderer's next step is then exactly the tool's, not the load's last gap)
    a.firstPress && a.firstPress(); a.skipIntro && a.skipIntro(); return 1; })()`);
  if (FLOOR[key]) {
    const b64 = fs.readFileSync(FLOOR[key]).toString('base64'), ext = /\.png$/i.test(FLOOR[key]) ? 'png' : 'jpeg';
    const ok = await ev(`window.__ascent.measure.floorArt ? window.__ascent.measure.floorArt(${KEYS.indexOf(key)}, 'data:image/${ext};base64,${b64}') : 'no floorArt in this build'`);
    if (ok !== true) console.log('FLOOR', key, ok);
  }
  await ev(`(() => { const a = window.__ascent, T = window.__cmpT; a.measure.clock(10); for (let i = 0; i < ${STEPS}; i++) { T.t += 1000 / 60; a.step(1000 / 60); }
    a.measure.attract(false); for (let k = 0; k < 4; k++) { T.t += 1000 / 60; a.render(); } return 1; })()`);
  const q = await ev('JSON.stringify({ glow: window.__ascent.r3d.FX.glow, sh: (window.__ascent.r3d.measure.shadows() || {}).lvl })');
  const qq = JSON.parse(q); if (qq.glow === false || qq.sh > 0) console.log('QUALITY STEPPED DOWN', q);
}
async function shot(file, clip) {
  const r = await send('Page.captureScreenshot', Object.assign({ format: 'png', captureBeyondViewport: false }, clip ? { clip: Object.assign({ scale: 1 }, clip) } : {}));
  fs.writeFileSync(file, Buffer.from(r.data, 'base64')); return file;
}
const dataUrlTo = (url, file) => fs.writeFileSync(file, Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'));

// the drawing's camera, set exactly: its view matrix (world to camera) and projection, as camera.py reads them. Set, checked,
// drawn and read back in ONE task of the page's: a late re-fit of the page (a resize, an image arriving) puts the game's own
// camera back, and between two calls it did (the pad and the fuel deck came out 25 px apart in two runs)
const setCam = (C) => `const cam = window.__ascent.r3d.measure.three().camera, M = cam.matrixWorld.constructor, V = cam.position.constructor;
  { const Vi = new M().fromArray(${JSON.stringify(C.Vi)}), P = new M().fromArray(${JSON.stringify(C.P)}), Mw = Vi.clone().invert();
    Mw.decompose(cam.position, cam.quaternion, cam.scale); cam.updateMatrixWorld(true); cam.projectionMatrix.copy(P); cam.projectionMatrixInverse.copy(P).invert(); }
  const camErr = Math.max(...${JSON.stringify(C.chk)}.map(([x, y, h, px, py]) => { const p = new V(x - 300, h, y - 1500).project(cam);
    return Math.hypot((p.x + 1) / 2 * ${C.LW} - px, (1 - p.y) / 2 * ${C.LH} - py); }));`;
// the room through that camera, no ball, the canvas read straight back (its own pixels: no page element can be in it)
const DRAWCAM = (C) => `(() => { ${setCam(C)} const r3d = window.__ascent.r3d; r3d.FX.noBall = true; window.__cmpT.t += 1000 / 60; r3d.render(window.__ascent.world);
  return { camErr, url: r3d.measure.three().renderer.domElement.toDataURL('image/png') }; })()`;
// a parts picture through the camera as it stands: every surface's height read in a shader of its own (red where it stands
// PART_H or more above the floor, green its height / 2, blue 255 where anything is drawn); glows, the ball and its blob left out
const PARTS = (C) => `(async () => {
  const T = await import('/lacerta/assets/three-r186.min.js'); ${setCam(C)} const { scene, camera, renderer, ball, ballBlob } = window.__ascent.r3d.measure.three();
  const mat = new T.ShaderMaterial({ side: T.DoubleSide,
    vertexShader: 'varying float vH;\\n#include <common>\\nvoid main() {\\n#include <begin_vertex>\\n#include <project_vertex>\\nvec4 wp = vec4(transformed, 1.0);\\n#ifdef USE_INSTANCING\\nwp = instanceMatrix * wp;\\n#endif\\nvH = (modelMatrix * wp).y;\\n}',
    fragmentShader: 'varying float vH;\\nvoid main() { gl_FragColor = vec4(vH >= 1.5 ? 1.0 : 0.0, clamp(vH / 510.0, 0.0, 1.0), 1.0, 1.0); }' });
  const hid = []; scene.traverse((o) => { if (!o.visible || !(o.isMesh || o.isInstancedMesh || o.isLine || o.isPoints || o.isSprite)) return; const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (o === ball || o === ballBlob || o.isSprite || o.isPoints || (m && m.blending === T.AdditiveBlending)) { o.visible = false; hid.push(o); } });
  const W = renderer.domElement.width, H = renderer.domElement.height, rt = new T.WebGLRenderTarget(W, H), cc = renderer.getClearColor(new T.Color()), ca = renderer.getClearAlpha(), bg = scene.background;
  scene.background = null; scene.overrideMaterial = mat; renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera);
  renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); scene.overrideMaterial = null; scene.background = bg; hid.forEach((o) => (o.visible = true));
  const px = new Uint8Array(W * H * 4); renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); rt.dispose(); mat.dispose();
  const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'), id = g.createImageData(W, H);
  for (let y = 0; y < H; y++) id.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
  g.putImageData(id, 0, 0); return { camErr, url: c.toDataURL('image/png') }; })()`;
async function shots() {
  for (const key of ROOMS) {
    const t0 = Date.now(); logs.length = 0; let camErr;
    // 1. the drawing's camera, no bar, no ball
    const C = JSON.parse(fs.readFileSync(camFile(key), 'utf8'));
    await boot(key, 'p664');
    const lay = JSON.parse(await ev('JSON.stringify(window.__ascent.view())'));
    if (lay.LW !== C.LW || lay.LH !== C.LH) console.log(key, 'CANVAS', lay.LW, 'x', lay.LH, 'is not the drawing camera\'s', C.LW, 'x', C.LH);
    const dc = await ev(DRAWCAM(C)); dataUrlTo(dc.url, path.join(OUT, key + '-drawcam.png'));
    const pc = await ev(PARTS(C)); dataUrlTo(pc.url, path.join(OUT, key + '-parts.png'));
    camErr = Math.max(dc.camErr, pc.camErr); if (camErr > 0.5) console.log(key, 'CAMERA OFF the drawing\'s by', camErr.toFixed(2), 'px');
    // 2. in play, with the bar
    for (const size of PLAY) {
      await boot(key, size);
      await shot(path.join(OUT, key + '-play-' + size + '.png'));
    }
    const pr = problems(); fs.writeFileSync(path.join(OUT, key + '-console.json'), JSON.stringify(pr, null, 1));
    console.log(key, 'done in', ((Date.now() - t0) / 1000).toFixed(1), 's; camera within', camErr.toFixed(3), 'px of the drawing\'s;', pr.length, 'console problems', pr.length ? JSON.stringify(pr.slice(0, 3)) : '');
  }
}
// each room's floor as the game paints it (its painting graded, or its drawn floor), before the parts' shadows are laid on
async function floor() {
  for (const key of ROOMS) {
    await boot(key, 'p390');
    const url = await ev(`window.__ascent.measure.floorCanvas ? window.__ascent.measure.floorCanvas(${KEYS.indexOf(key)}) : null`);
    if (!url) { console.log(key, 'this build has no measure.floorCanvas'); continue; }
    dataUrlTo(url, path.join(OUT, key + '-floor.png')); console.log(key, 'floor written');
  }
}
// THE FLOOR's LIGHT: the room's floor replaced by plain colours of known value, each seen through the drawing's camera
// (no ball, no bar), so calib.py can fit how the game shows a floor colour (calib-<key>-<n>.png, calib-<key>.json)
const CAL = [[0, 0, 0], [0.1, 0.1, 0.1], [0.2, 0.2, 0.2], [0.35, 0.35, 0.35], [0.5, 0.5, 0.5], [0.65, 0.65, 0.65], [0.8, 0.8, 0.8], [1, 1, 1],
  [0.8, 0.25, 0.15], [0.2, 0.65, 0.3], [0.15, 0.3, 0.85], [0.9, 0.75, 0.3], [0.45, 0.2, 0.6]];
async function calib() {
  for (const key of ROOMS) {
    const C = JSON.parse(fs.readFileSync(camFile(key), 'utf8'));
    await boot(key, 'p664');
    for (let n = 0; n < CAL.length; n++) {
      const [r, g, b] = CAL[n].map((v) => Math.round(v * 255));
      const ok = await ev(`(() => { const c = document.createElement('canvas'); c.width = 64; c.height = 107; const g = c.getContext('2d'); g.fillStyle = 'rgb(${r},${g},${b})'; g.fillRect(0, 0, 64, 107);
        return window.__ascent.measure.floorArt ? window.__ascent.measure.floorArt(${KEYS.indexOf(key)}, c) : 'no floorArt in this build'; })()`);
      if (ok !== true) { console.log('calib needs measure.floorArt:', ok); return; }
      dataUrlTo((await ev(DRAWCAM(C))).url, path.join(OUT, `calib-${key}-${n}.png`));
    }
    fs.writeFileSync(path.join(OUT, `calib-${key}.json`), JSON.stringify({ key, levels: CAL }));
    console.log(key, 'calibration pictures', CAL.length, ';', problems().length, 'console problems');
  }
}

// a close look: LOOK='ex,ey,eh,tx,ty,th,fov' (the eye and the point it looks at, in table x, y and height; the lens's
// field in degrees) for each room, no ball, no bar, at 390 x 664: <key>-look.png (or OUTNAME)
async function look() {
  const L = (process.env.LOOK || '').split(',').map(Number);
  if (L.length < 6 || L.some((v) => !isFinite(v))) { console.log('LOOK=ex,ey,eh,tx,ty,th[,fov]'); return; }
  for (const key of ROOMS) { await boot(key, 'p664');
    const url = await ev(`(() => { const r3d = window.__ascent.r3d; r3d.measure.look(${JSON.stringify(L)}); r3d.FX.noBall = true; window.__cmpT.t += 1000 / 60; r3d.render(window.__ascent.world);
      return r3d.measure.three().renderer.domElement.toDataURL('image/png'); })()`);
    dataUrlTo(url, path.join(OUT, (process.env.OUTNAME || key + '-look') + '.png')); console.log(key, 'look written;', problems().length, 'console problems'); }
}

// a look inside: EXPR evaluated in the page once the room is at rest (at 390 x 664), its value printed
async function probe() {
  for (const key of ROOMS) { await boot(key, 'p664'); console.log(key, JSON.stringify(await ev(process.env.EXPR || '1'))); }
}

try {
  await open();
  if (MODE === 'shots') await shots(); else if (MODE === 'floor') await floor(); else if (MODE === 'calib') await calib(); else if (MODE === 'probe') await probe(); else if (MODE === 'look') await look(); else console.log('modes: shots | floor | calib | probe | look');
} catch (e) { console.error('ERROR', e); console.error('the page said:', JSON.stringify(problems().slice(0, 8), null, 1)); process.exitCode = 1; }
try { await send('Browser.close', {}, true); } catch (_) {}
proc.kill(); try { fs.rmSync(prof, { recursive: true, force: true }); } catch (_) {}
process.exit();
