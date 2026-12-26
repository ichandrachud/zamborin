/* The HQ robot's shot maps (VP27, 2026-12-22): the enemy HQ's floor and deck flippers, and the capsule's way back up.
   As ascent-bots.js's drill maps: a ball cradled on a raised flipper, let go, the flipper pressed again after a delay (2 ms steps),
   everything the ball does until it is back at a flipper. Badges are kept unlit in the map's world so every part reads.
     node tools/vpinball/hq-map.js            print the windows */
'use strict';
const SIM = require('../../lacerta/play.js'), K = SIM.K, HZ = K.HZ, DT = SIM.DT;
const Y6 = SIM.ROOMS[6].y0, STEP = 2;
// a game standing in the HQ as the climb leaves it: the ball on the left flipper, everything below open
function hqWorld(seed, badges, phase) {
  const w = SIM.create({ seed: seed || 1, stage: 1 }), g = w.g;
  SIM.skipTo(w, 6); SIM._rules.openWay(w, 5, true); g.gateRNoted[2] = true; g.gate7 = true; g.stage = 1;
  SIM.holdBall(w, 6); g.top = 6;
  if (badges) { g.S7.badge = badges.slice(); if (badges.every((b) => b)) g.S7.dock = 'lit'; }
  return w;
}
// the four places a ball can be cradled in the HQ, and the capsule's two
const SPOTS = {
  L: { room: 6, fl: 0, side: 'L', i: 12 }, R: { room: 6, fl: 0, side: 'R', i: 13 },
  dL: { room: 6, fl: 1, side: 'L', i: 15 }, dR: { room: 6, fl: 1, side: 'R', i: 16 },
  cL: { room: 5, fl: 0, side: 'L', i: 10 }, cR: { room: 5, fl: 0, side: 'R', i: 11 } };
function cradleAt(name, mode) {
  const s = SPOTS[name], w = hqWorld(1), S = w.g.S7, F = SIM.FL[s.i];
  w.phase = 'play'; w.g.inPlay = true; w.g.o2 = K.O2_MAX;
  if (mode === 'board') { S.badge = [1, 1, 1, 1, 1, 1]; S.dock = 'run'; S.clamps = 4; S.hard = true; S.until = 1e9; S.saveUntil = -1; }
  if (mode === 'board') { S.ap = 1; S.apB = 1; }
  let x, y;
  if (s.fl === 0) [x, y] = SIM.heldAt(s.room, s.side); else { x = F.px + (s.side === 'L' ? 1 : -1) * 18; y = F.py - 26; }
  w.room = s.room; w.fl = s.fl; w.x = w.px = w.ax = x; w.y = w.py = w.ay = y; w.vx = w.vy = 0; w.rail = w.hold = -1; w.z = 0;
  w.fa[s.i] = F.up; w.fn[s.i] = 1;
  // (the board map: a second ball parked out of the way on nothing, so the docking is not failed for one ball)
  if (mode === 'board') { const save = S.dock; S.dock = 'idle'; settle(w, s); S.dock = save; } else settle(w, s);
  return w;
}
function settle(w, s) { SIM.setKeys(w, s.side === 'L', s.side === 'R'); for (let i = 0; i < HZ * 2.5; i++) SIM.stepOnce(w); w.events.length = 0; w.notes.length = 0; }
// what one flip does: a set of names, and how it ends
function follow(w0, s, tf, mode, sec) {
  const w = SIM.clone(w0), r = new Set(), S = w.g.S7, y0 = SIM.ROOMS[s.room].y0; let up = false, end = 'time', pops = 0;
  SIM.setKeys(w, false, false); w.events.length = 0;
  for (let i = 0; i < HZ * (sec || 5); i++) {
    const t = i * 1000 / HZ, on = t >= tf && t < tf + 250;
    if (mode === 'board') { S.saveUntil = -1; if (w.rail === SIM.PORT7.id && w.rs_ > 0) { r.add('port'); end = 'port'; break; } }
    SIM.setKeys(w, on && s.side === 'L', on && s.side === 'R');
    const latch = S.latch.slice(), docked = S.dock; if (mode === 'board') S.dock = 'run';
    if (mode === 'board' && !w.mb) w.mb = null;
    boardStep(w, mode); if (mode !== 'board') S.dock = docked === 'idle' ? S.dock : docked;
    S.latch.forEach((q, k) => { if (q !== latch[k]) r.add('latch' + k); });
    for (const e of w.events) if (e.startsWith('S:')) r.add(e.slice(2));
    SIM.BUMPERS.forEach((b, k) => { if (b[3] === 6 && w.bumpT[k] === w.t && b[1] - Y6 > 500) r.add('low7'); else if (b[3] === 6 && w.bumpT[k] === w.t) { r.add('pop'); if (++pops >= 4) r.add('pop4'); } });
    SIM.VALVES7.forEach((v, k) => { if (!w.drops[SIM.DROPS.indexOf(v)]) r.add('valve' + k); });
    w.events.length = 0; w.notes.length = 0;
    if (S.dock === 'aboard') { r.add('port'); end = 'port'; break; }
    if (w.phase !== 'play') { end = 'lost'; break; }
    if (s.room === 5 && w.room === 6) { r.add('up'); end = 'up'; break; }
    if (w.room < s.room) { r.add('fall'); end = 'fall'; break; }
    if (s.room === 6 && s.fl === 0 && w.fl === 1 && w.rail < 0) r.add('deck');
    if (s.room === 6 && s.fl === 1 && w.fl === 0 && w.rail < 0 && w.hold < 0) { end = 'floor'; if (w.y - y0 > 700) break; }
    if (Math.hypot(w.x - w0.x, w.y - w0.y) > 130) up = true;
    if (up && t > tf + 250 && w.rail < 0 && w.hold < 0) {
      if (w.fl === 0 && w.y - y0 > 820 && w.vy > 0) { end = w.x < 300 ? 'L' : 'R'; break; }
      if (s.fl === 1 && w.fl === 1 && w.y - y0 > 300 && w.vy > 0 && w.x > 200 && w.x < 400) { end = w.x < 300 ? 'dL' : 'dR'; break; }
    }
  }
  return { r, end, t: w.t - w0.t };
}
// (the docking counts balls and fails with one: in the board map the count is held off by calling the crew "due" far away)
function boardStep(w, mode) { if (mode === 'board') { w.g.S7.crewDue = [1e9]; w.g.S7.until = 1e9; } SIM.stepOnce(w); }
function mapOf(name, mode) {
  const s = SPOTS[name], w = cradleAt(name, mode), rows = [];
  for (let tf = 100; tf <= 1100; tf += STEP) rows.push(Object.assign({ tf }, follow(w, s, tf, mode)));
  return { at: [w.x, w.y], v: Math.hypot(w.vx, w.vy), fl: w.fl, rows };
}
const JOBS = [['L', ''], ['R', ''], ['dL', ''], ['dR', ''], ['L', 'board'], ['R', 'board'], ['dL', 'board'], ['dR', 'board'], ['cL', ''], ['cR', '']];
function printMap(name, mode, m) {
  console.log('\n' + name + (mode ? ' ' + mode : '') + '  rest ' + m.at.map((q) => q.toFixed(1)) + ' floor ' + m.fl + ' speed ' + m.v.toFixed(1));
  const names = new Set(); m.rows.forEach((q) => { q.r.forEach((n) => names.add(n)); names.add('> ' + q.end); });
  for (const n of [...names].sort()) { const f = (q) => (n[0] === '>' ? q.end === n.slice(2) : q.r.has(n)), ws = []; let a = -1;
    m.rows.forEach((q, i) => { if (f(q) && a < 0) a = i; if (a >= 0 && (!f(q) || i === m.rows.length - 1)) { ws.push([m.rows[a].tf, m.rows[i].tf]); a = -1; } });
    const tot = ws.reduce((z, q) => z + q[1] - q[0], 0), wid = Math.max(...ws.map((q) => q[1] - q[0]));
    console.log('  ' + n.padEnd(12) + ('total ' + tot).padEnd(12) + ('widest ' + wid).padEnd(12) + ws.sort((p, q) => q[1] - q[0] - p[1] + p[0]).slice(0, 5).map((q) => q.join('-')).join(' ')); }
}
module.exports = { SIM, hqWorld, SPOTS, cradleAt, follow, mapOf, printMap, JOBS };
if (require.main === module) {
  const { fork } = require('child_process');
  if (process.argv[2] === 'one') { const [n, m] = [process.argv[3], process.argv[4] || '']; printMap(n, m, mapOf(n, m)); }
  else JOBS.forEach(([n, m]) => fork(__filename, ['one', n, m]));
}
