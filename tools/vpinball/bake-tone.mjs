// Bake each room's graded painting (render3d.js tone()) into lacerta/art/toned/, so the game loads a picture instead of
// grading 2.1 million pixels per painting at load (the owner's iPhone froze 6-17 s on a load, 2026-12-05).
//   node --experimental-websocket tools/vpinball/look/cdp3d.mjs tools/vpinball/bake-tone.mjs          (bake)
//   MODE=check node --experimental-websocket tools/vpinball/look/cdp3d.mjs tools/vpinball/bake-tone.mjs   (is every bake current?)
// env PORT: a server of this worktree's root (default 5301); Q: JPEG quality (default 93).
// The browser hands over each graded painting losslessly (PNG); Python's PIL writes the JPEG with full colour resolution
// (4:4:4): the browser's own JPEG halves the colour's resolution, and the grade's saturated reds lost their edges (measured
// against the live grade, 2026-12-05: 4:2:0 at 97 differed by up to 72 levels at an edge, 4:4:4 at 93 by up to 35, smaller files).
// Run the bake after changing TONE, tone(), a painting, or the hall's overlay. Until then the game grades that room at load
// (as before the bake) and warns in the console. The check also fails when a painting changed under the same name.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import os from 'node:os';
import { spawnSync } from 'node:child_process';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const ASC = path.join(ROOT, 'lacerta'), OUT = path.join(ASC, 'art/toned'), MAN = path.join(OUT, 'manifest.json');
const PORT = process.env.PORT || 5301, Q = +process.env.Q || 93, MODE = process.env.MODE || 'bake';
const sha1 = (f) => crypto.createHash('sha1').update(fs.readFileSync(f)).digest('hex');
const fileOf = (p) => path.join(ASC, p.replace(/^\.\//, ''));

export default async ({ page }) => {
  await page.viewport(390, 844, true, 2);
  const qs = MODE === 'check' ? '' : '&tone=bake';
  await page.goto(`http://127.0.0.1:${PORT}/lacerta/?harness=1${qs}&v=${Date.now()}`, 4000);
  // every painting in (the machine you start in first, the rest after)
  for (let i = 0; i < 120; i++) { const ok = await page.eval(`(() => { const r = window.__ascent && window.__ascent.r3d; return !!(r && r.painted.every(Boolean)); })()`); if (ok) break; await page.sleep(500); }
  const keys = await page.eval(`window.__ascent.measure.bakedKeys()`);
  if (MODE === 'check') {
    const man = fs.existsSync(MAN) ? JSON.parse(fs.readFileSync(MAN, 'utf8')) : { rooms: {} };
    const bad = [];
    for (const k of keys) {
      const f = fileOf(k.path), m = Object.values(man.rooms).find((r) => r.file === k.path);
      if (!fs.existsSync(f)) bad.push(`room ${k.room}: ${k.path} missing (TONE, tone() or the painting's path changed)`);
      else if (!m || m.srcSha1 !== sha1(fileOf(k.src))) bad.push(`room ${k.room}: ${k.src} changed since it was baked`);
    }
    const warns = page.logs.filter((l) => /no baked grade/.test(l.text));
    console.log(bad.length ? 'BAKE STALE, re-run the bake:\n  ' + bad.join('\n  ') : `bake current: ${keys.length} rooms`, warns.length ? `\n(${warns.length} console warnings of a missing bake)` : '');
    if (bad.length) process.exitCode = 1;
    return;
  }
  fs.mkdirSync(OUT, { recursive: true });
  const man = { note: 'Made by tools/vpinball/bake-tone.mjs. Each file is a painting graded by render3d.js tone(); its name carries the key render3d computes.', quality: Q, rooms: {} };
  const keep = new Set(['manifest.json']);
  for (const k of keys) {
    const b = await page.eval(`window.__ascent.measure.baked('image/png')[${k.room}]`); if (!b) throw new Error('room ' + k.room + ' was not graded in bake mode');
    if (b.key !== k.key) throw new Error('room ' + k.room + ' key mismatch ' + b.key + ' / ' + k.key);
    const png = path.join(os.tmpdir(), 'ascent-bake-' + k.room + '-' + process.pid + '.png'), f = fileOf(b.path);
    fs.writeFileSync(png, Buffer.from(b.jpg.split(',')[1], 'base64'));
    const py = spawnSync('python3', ['-c', 'import sys; from PIL import Image; Image.open(sys.argv[1]).convert("RGB").save(sys.argv[2], "JPEG", quality=int(sys.argv[3]), subsampling=0, optimize=True)', png, f, String(Q)], { encoding: 'utf8' });
    fs.unlinkSync(png); if (py.status !== 0) throw new Error('PIL: ' + py.stderr);
    keep.add(path.basename(f));
    man.rooms[k.room] = { file: b.path, key: b.key, src: b.src, srcSha1: sha1(fileOf(b.src)), bytes: fs.statSync(f).size };
    console.log('room', k.room, '->', b.path, (fs.statSync(f).size / 1024).toFixed(0) + ' KB');
  }
  for (const f of fs.readdirSync(OUT)) if (!keep.has(f)) { fs.unlinkSync(path.join(OUT, f)); console.log('removed stale', f); }
  fs.writeFileSync(MAN, JSON.stringify(man, null, 2) + '\n');
};
