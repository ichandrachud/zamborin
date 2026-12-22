/* The rules test, its top-level blocks shared out over the cores (VP27, 2026-12-22): every check once, the same file, the same SIM.
     node tools/vpinball/rules-parallel.js [workers]
   Each worker walks the whole file; a block ({ ... } or if (...) { ... } at the left margin) is run by the first worker to reach it.
   What stands outside the blocks (helpers, single checks) runs in every worker and is counted in the first only. */
'use strict';
const { Worker, isMainThread, workerData, parentPort } = require('worker_threads'), fs = require('fs'), path = require('path'), os = require('os'), Module = require('module');
const FILE = path.join(__dirname, 'ascent-rules-test.js');
function shared() {
  let n = 0, on = false; const out = [];
  for (const l of fs.readFileSync(FILE, 'utf8').split('\n')) {
    if (l.startsWith('const ok = ')) { on = true; out.push(l.replace('const ok = ', 'const okRaw = ')); out.push('const ok = (c, m) => __count(c, m);'); continue; }
    if (on && l.startsWith('{')) { out.push('if (__claim(' + n++ + ')) ' + l); continue; }
    if (on && l.startsWith('if (')) { let d = 0, i = 3; for (; i < l.length; i++) { if (l[i] === '(') d++; else if (l[i] === ')' && !--d) break; }
      if (/^\) \{/.test(l.slice(i))) { out.push('if ((' + l.slice(4, i) + ') && __claim(' + n++ + ')) ' + l.slice(i + 2)); continue; } }
    if (on && /^(const|let|function|for|ok|run|if)\b/.test(l)) { out.push('__out(); ' + l); continue; }
    out.push(l);
  }
  return { src: out.join('\n'), n };
}
if (isMainThread) {
  const T0 = Date.now(), { n } = shared(), W = Math.min(+(process.argv[2] || 8), os.cpus().length - 2), claims = new SharedArrayBuffer(4 * n), res = []; let left = W, died = 0;
  for (let i = 0; i < W; i++) { const w = new Worker(__filename, { workerData: { i, claims }, stdout: true }); w.stdout.resume();
    w.on('message', (m) => res.push(m)); w.on('error', (e) => { died++; console.log('worker ' + i + ' stopped: ' + e.stack); });
    w.on('exit', () => { if (--left) return; const bad = res.filter((r) => !r.c), un = [...new Int32Array(claims)].filter((q) => !q).length;
      bad.forEach((r) => console.log('FAIL', r.m)); if (process.argv.includes('--list')) res.map((r) => r.m).sort().forEach((m) => console.log(m));
      console.log((bad.length ? bad.length + ' of ' + res.length + ' FAILED' : 'all ' + res.length + ' rules checks pass') + ' (' + n + ' blocks, ' + un + ' never reached or not for this build, ' + W + ' workers, ' + ((Date.now() - T0) / 1000).toFixed(0) + ' s)' + (died ? '  ' + died + ' WORKERS STOPPED' : ''));
      process.exitCode = bad.length || died ? 1 : 0; }); }
} else {
  const C = new Int32Array(workerData.claims); let inBlock = false;
  global.__claim = (k) => { inBlock = Atomics.compareExchange(C, k, 0, 1) === 0; return inBlock; };
  global.__out = () => { inBlock = false; };
  global.__count = (c, m) => { if (!inBlock && workerData.i) return; if (global.__skip && global.__skip(m)) return; parentPort.postMessage({ c: !!c, m }); };
  const m = new Module(FILE, null); m.filename = FILE; m.paths = Module._nodeModulePaths(__dirname);
  const src = shared().src, skip = /^const CAPB_OLD = .*$/m.exec(src); if (skip) m.__x = 1;
  m._compile(src.replace(/^const okRaw = /m, 'global.__skip = (m) => S.CAPB && CAPB_OLD.test(m); const okRaw = '), FILE);
}
