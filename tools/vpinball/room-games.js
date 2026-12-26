/* How hard is a room? (VP28, 2026-12-23) Robot games that begin in one room with everything under it open, and end when the ball is up in
   the next room, the balls are gone, or the time is up.
     node tools/vpinball/room-games.js <room 0-5> [--n=16] [--s=10,25] [--maxT=900] [--w=8]     (s: ms of timing error, one standard deviation) */
'use strict';
const { fork } = require('child_process'), fs = require('fs'), path = require('path'), os = require('os'), v8 = require('v8');
const flag = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
const room = +process.argv[2], n = +flag('n', 16), S = flag('s', '10,25').split(',').map(Number), maxT = +flag('maxT', 900);
const src = ['../../lacerta/play.js', 'ascent-bots.js'].map((f) => fs.statSync(path.join(__dirname, f)).mtimeMs | 0).join('-'), file = (k) => path.join(os.tmpdir(), 'room-aim-' + src + '-' + k + '.v8');
const PARTS = { map: (B) => B.shotMap(), m0: (B) => B.misMap(0), m1: (B) => B.misMap(1), m2: (B) => B.misMap(2), m4: (B) => B.misMap(4), m5: (B) => B.misMap(5), shut: (B) => B.engMap(), pumped: (B) => B.engMap({ pumped: true }), open: (B) => B.engMap({ open: true }), openP: (B) => B.engMap({ open: true, pumped: true }) };
if (process.argv.includes('child')) {
  const B = require('./ascent-bots.js'); let aim = null; const get = (k) => v8.deserialize(fs.readFileSync(file(k)));
  process.on('message', (m) => { if (m.part) { const t = file(m.part); fs.writeFileSync(t + process.pid, v8.serialize(PARTS[m.part](B))); fs.renameSync(t + process.pid, t); return process.send({ part: m.part }); }
    if (!aim) { aim = B.aimTable(get('map')); aim.mis = { 0: get('m0'), 1: get('m1'), 2: get('m2'), 4: get('m4'), 5: get('m5') }; aim.eng = { shut: get('shut'), pumped: get('pumped'), open: get('open'), openP: get('openP') }; }
    const g = B.play('aimer', m.seed, maxT, aim, { sigma: m.s, stage: room >= 3 ? 1 : 0, room, below: true, until: room + 1 });
    process.send({ g: { s: m.s, seed: m.seed, up: g.top > room || g.end === 'graduated', t: g.t, lost: g.ballsLost, end: g.end, passT: g.passT, tries: g.tries, picks: g.picks } }); });
} else {
  let parts = Object.keys(PARTS).filter((k) => !fs.existsSync(file(k))), left = parts.length, going = 0; const jobs = [], out = [], idle = [], T0 = Date.now();
  for (let i = 0; i < n; i++) for (const s of S) jobs.push({ s, seed: i + 1 });
  const med = (a) => (a.length ? a.sort((x, y) => x - y)[(a.length - 1) >> 1] : null);
  const report = () => { for (const s of S) { const G = out.filter((g) => g.s === s), up = G.filter((g) => g.up), N = (k) => G.filter((g) => g.passT[k] >= 0);
      console.log('room ' + room + ' s' + s + ': up ' + up.length + ' of ' + G.length + ' (median ' + med(up.map((g) => g.t)) + ' s), out of balls ' + G.filter((g) => !g.up && g.end !== 'timeout').length + ', out of time ' + G.filter((g) => !g.up && g.end === 'timeout').length + ', balls lost ' + (G.reduce((a, g) => a + g.lost, 0) / G.length).toFixed(1)
        + ' | passed ' + [0, 1, 2, 3].map((k) => N(k).length + ' (' + med(N(k).map((g) => g.passT[k])) + ' s)').join(', ') + ' | tries a game ' + [0, 1, 2, 3].map((k) => (G.reduce((a, g) => a + ((g.tries || [])[k] || 0), 0) / G.length).toFixed(1)).join(' ')); }
    console.log(((Date.now() - T0) / 1000).toFixed(0) + ' s'); if (flag('out')) fs.writeFileSync(flag('out'), out.map((g) => JSON.stringify(g)).join('\n')); };
  const next = (c) => { if (parts.length) return c.send({ part: parts.shift() }); if (left) return idle.push(c); if (!jobs.length) { c.disconnect(); if (!--going) report(); return; } c.send(jobs.shift()); };
  for (let i = 0; i < +flag('w', 8); i++) { going++; const c = fork(__filename, process.argv.slice(2).concat('child')); c.on('message', (m) => { if (m.part) { if (!--left) idle.splice(0).forEach(next); } else out.push(m.g); next(c); }); next(c); }
}
