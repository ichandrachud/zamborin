/* The HQ robot (VP27, 2026-12-22; the audit's step 5): can the finale be won, how often, and where do games die?
   Plays the enemy HQ and the capsule's climb back into it with every ball in play (the assault's three too).
     node tools/vpinball/hq-bots.js sum <file.jsonl> ...     pool several runs
     node tools/vpinball/hq-bots.js [--n=40] [--maxT=900] [--from=hq|assault] [--pol=masher,reflex,s35,s15] [--attend=all|low]
                                    [--mblive=0] [--valves=0] [--w=8] [--out=file.jsonl] [--budget=55]
   idle: never flips (the null). masher: both flippers at random. reflex: flips when a ball is on a flipper, no aim. sN: catches, cradles, picks the best shot by
   hq-map.js's maps, N ms of timing error (one standard deviation). attend=low: in the assault it watches only the lowest ball in
   the HQ, as a person does (all: every ball at once, better than any person).
   mblive=0, valves=0: the two bugs found on 12-22 put back, to measure them. */
'use strict';
const M = require('./hq-map.js'), B = require('./ascent-bots.js'), fs = require('fs'), os = require('os'), path = require('path');
const SIM = M.SIM, K = SIM.K, DT = SIM.DT, FL = SIM.FL, SP = M.SPOTS;
const VID = SIM.VALVES7.map((v) => SIM.DROPS.indexOf(v));
// ---------- the balls ----------
const live = (b) => !b.dead && b.rail < 0 && b.hold < 0 && !(b.trap >= 0);
const ballsOf = (w) => (w.mb ? [w].concat(w.mb.filter((b) => !b.dead)) : [w]);
function reflexBall(w, b) {
  let L = false, R = false;
  for (let i = 0; i < FL.length; i++) { const f = FL[i]; if (!w.fn[i] || f.room !== b.room || (f.fl != null && f.fl !== b.fl)) continue;
    const ca = Math.cos(w.fa[i]), sa = Math.sin(w.fa[i]), dx = b.x - f.px, dy = b.y - f.py, t = (dx * ca + dy * sa) / f.len;
    if (t < 0.1 || t > 1.15) continue; const tc = Math.min(1, t); if (b.y > f.py + sa * f.len * tc) continue;
    if (Math.abs(-dx * sa + dy * ca) < f.r1 + (f.r2 - f.r1) * tc + K.R + 7) { if (f.side === 'L') L = true; else R = true; } }
  return [L, R];
}
function pulse(w, rx, want) { return ['L', 'R'].map((s, k) => { const q = rx[s]; if (w.t >= q.until) { if (q.on) { q.on = false; q.until = w.t + 0.12; } else if (want[k]) { q.on = true; q.until = w.t + 0.12; } } return q.on; }); }
// ---------- choosing a shot ----------
function shotValue(w, r) {
  const S = w.g.S7; let v = 0; const has = (q) => r.r.has(q);
  if (r.room === 5) return (has('up') ? 1 : has('evaUp') ? 0.4 : 0) - (r.end === 'lost' ? 1 : 0);
  if (S.dock === 'run') {
    if (S.clamps < 4) v = [0, 1, 2, 3].some((k) => has('latch' + k)) || has('latch7') ? 1 : 0;
    else if (!S.hard) v = has('airlock7') ? 1 : 0; else v = has('port') ? 1 : has('deck') ? 0.2 : 0;
    return v - (r.end === 'fall' ? 0.4 : 0);
  }
  if (S.dock === 'lit') return (has('airlock7') ? 1 : 0) - (r.end === 'fall' ? 0.7 : 0);
  if (SIM.SIX) {      // (VP28: a badge is chosen by its own part, accepted at the airlock, then earned)
    const part = (k) => (k === 0 ? (S.run === 0 && S.gone ? (has('pop4') || has('pump7') ? 1 : has('gangway') ? 0.6 : has('pop') ? 0.5 : 0) : has('gangway') ? 1 : 0) : k === 2 ? (has('pump7') ? 1 : 0) : k === 3 ? (has('gangway') || [0, 1, 2].some((j) => has('jet' + j)) ? 1 : 0)
      : k === 4 ? [0, 1, 2].filter((j) => w.drops[VID[j]] && has('valve' + j)).length * 0.6 : k === 5 ? [0, 1, 2, 3].filter((j) => !(S.run === 5 && S.latch[j]) && has('latch' + j)).length * 0.6 : S.run === 1 ? (has('airlock7') ? 1 : 0) : has('low7') ? 1 : 0);
    if (S.run >= 0) v += part(S.run); else if (S.pick >= 0) v += has('airlock7') ? 1 : 0;
    else for (let k = 0; k < 6; k++) if (!S.badge[k]) v += k === 3 ? (S.badge[0] && has('gangway') ? 1 : 0) : Math.min(1, part(k));
    v = Math.min(1.2, v);
    if (w.g.o2 < 0.42 * K.O2_MAX) for (let k = 0; k < 3; k++) if (has('sun' + k)) v += 0.3;
    return v - (r.end === 'fall' ? 0.7 : 0);
  }
  if (!S.badge[0] && has('gangway')) v += 1; if (!S.badge[1] && has('airlock7')) v += 1; if (!S.badge[2] && has('pump7')) v += 1;
  if (!S.badge[3] && (has('jet0') || has('jet1') || has('jet2'))) v += 0.34;
  if (!S.badge[4]) for (let k = 0; k < 3; k++) if (w.drops[VID[k]] && has('valve' + k)) v += 0.34;
  if (!S.badge[5]) for (let k = 0; k < 4; k++) if (!S.latch[k] && has('latch' + k)) v += 0.25;
  if (w.g.o2 < 0.42 * K.O2_MAX) for (let k = 0; k < 3; k++) if (has('sun' + k)) v += 0.3;
  return v - (r.end === 'fall' ? 0.7 : 0);
}
function best(rows, val, s) { let b = { e: -9, tf: 400 };
  for (let i = 0; i < rows.length; i += 2) { let a = 0, n = 0; const h = Math.ceil(3 * s / 2);
    for (let j = Math.max(0, i - h); j <= Math.min(rows.length - 1, i + h); j++) { const d = (rows[j].tf - rows[i].tf) / s, k = Math.exp(-0.5 * d * d); a += k * val[j]; n += k; }
    if (a / n > b.e) b = { e: a / n, tf: rows[i].tf }; } return b; }
function pick(w, maps, name, sigma) {
  const board = w.g.S7.dock === 'run' && w.g.S7.hard, cap = name[0] === 'c', names = cap ? ['cL', 'cR'] : ['L', 'R', 'dL', 'dR'], s = Math.max(10, sigma), e0 = {}, vals = {};
  const key = board && !cap ? '|board' : '|';
  for (const n of names) { vals[n] = maps[n + key].rows.map((q) => shotValue(w, Object.assign({ room: cap ? 5 : 6 }, q))); e0[n] = Math.max(0, best(maps[n + key].rows, vals[n], s).e); }
  const next = (q) => (q.end === 'floor' ? 0.4 * Math.max(e0.L, e0.R) : 0.5 * (e0[(cap ? 'c' : '') + q.end] || 0));
  return best(maps[name + key].rows, maps[name + key].rows.map((q, i) => vals[name][i] + next(q)), s);
}
// ---------- the player ----------
function aimer(w, st, maps, sigma, r, attend) {
  const all = ballsOf(w); let bs = all.filter(live);
  if (attend === 'low' && all.length > 1) { bs.sort((a, b) => b.y - a.y); bs = bs.slice(0, 1); }
  const keys = [false, false], reflex = [false, false];
  const sh = st.shot;
  for (const b of bs) {
    const ly = b.y - SIM.ROOMS[b.room].y0, sp = Math.hypot(b.vx, b.vy); let spot = null;
    for (const n in SP) { const s = SP[n], at = maps[n + '|'].at; if (s.room === b.room && s.fl === b.fl && Math.hypot(b.x - at[0], b.y - at[1]) < 16 && sp < 25) spot = n; }
    if (spot) { const s = SP[spot], k = s.side === 'L' ? 0 : 1; if (sh && sh.side === k) continue;
      st.still[spot] = sp < 14 ? (st.still[spot] || 0) + DT : 0; keys[k] = true;
      const clear = all.length === 1 || !bs.some((q) => q !== b && q.room === b.room && q.y > b.y - 300 && q.vy > 0);
      if (st.still[spot] > 0.25 && !sh && !st.shot && (clear || st.still[spot] > 3)) { const p = pick(w, maps, spot, sigma); st.shot = { side: k, t0: w.t, tf: Math.max(0, p.tf + B.gauss(r) * sigma) }; st.still[spot] = 0; st.shots++; }
      continue; }
    // coming down onto a pair of flippers: raise the one it will land on
    const deck = b.fl === 1 && b.room === 6, y1 = deck ? 330 : 870, y0 = deck ? 150 : 620;
    if ((b.fl === 0 || deck) && ly > y0 && ly < y1 + 60 && b.vy > -80) { const tt = Math.max(0, (y1 - ly) / Math.max(200, b.vy + 1)), xl = b.x + b.vx * tt;
      const k = xl < 290 ? 0 : xl > 310 ? 1 : -1; if (k >= 0 && w.t > st.cool[k]) { keys[k] = true; continue; } }
    const q = reflexBall(w, b); reflex[0] = reflex[0] || q[0]; reflex[1] = reflex[1] || q[1];
  }
  const p = pulse(w, st.rx, reflex); keys[0] = keys[0] || p[0]; keys[1] = keys[1] || p[1];
  if (st.shot) { const s = st.shot, t = (w.t - s.t0) * 1000; keys[s.side] = t >= s.tf && t < s.tf + 250; if (t >= s.tf + 250) { st.cool[s.side] = w.t + 0.35; st.shot = null; } }
  return keys;
}
function play(o, seed, maps) {
  const w = M.hqWorld(seed, o.from === 'assault' ? [1, 1, 1, 1, 1, 1] : null), r = B.rngFrom(seed * 7919 + 13), S = w.g.S7;
  const st = { rx: B.newReflex(), still: {}, shot: null, cool: [0, 0], shots: 0, m: [{ on: false, until: 0 }, { on: false, until: 0 }] };
  const G = { pol: o.pol, seed, badgeT: null, falls: 0, back: 0, capT: 0, hqT: 0, dockT: 0, lostIn: {}, docks: [], won: 0, valve: 0 };
  const sigma = o.pol[0] === 's' ? +o.pol.slice(1) : 0; let room = 6, D = null, balls = w.g.balls, multi = 0;
  while (w.phase !== 'over' && w.phase !== 'won' && w.t < o.maxT && S.dock !== 'aboard') {
    let k = [false, false];
    if (w.phase === 'held') k = [true, false];
    else if (w.phase === 'play') {
      const Mn = w.g.M[w.room];
      if (o.pol === 'idle') k = [false, false]; else if (o.pol === 'masher') { st.m.forEach((m) => { if (w.t >= m.until) { m.on = !m.on; m.until = w.t + 0.06 + r() * (m.on ? 0.06 : 0.14); } }); k = st.m.map((m) => m.on); }
      else if (Mn && Mn.menu && w.hold >= 0) k = [false, false];
      else if (o.pol === 'reflex') { let bs = ballsOf(w); const many = bs.length > 1; bs = bs.filter(live); if (many && o.attend === 'low') bs = bs.sort((a, b) => b.y - a.y).slice(0, 1); const q = bs.map((b) => reflexBall(w, b)); k = pulse(w, st.rx, [q.some((a) => a[0]), q.some((a) => a[1])]); }
      else k = aimer(w, st, maps, sigma, r, o.attend);
    } else st.shot = null;
    SIM.setKeys(w, k[0], k[1]); SIM.stepOnce(w);
    if (S.dock === 'call' && !D) D = { t0: w.t, clamps: 0, hard: 0, end: '' };
    if (S.dock === 'run' && D) { D.clamps = Math.max(D.clamps, S.clamps); D.hard = D.hard || +S.hard; }
    if (D && w.events.includes('dockFail')) { D.end = w.notes.some((n) => /Out of time/.test(n.text || n.t || n[0] || JSON.stringify(n))) ? 'clock' : 'balls'; D.t = +(w.t - D.t0).toFixed(1); G.docks.push(D); D = null; }
    if (w.phase === 'play' && !w.mb) {
      // (a fall: the ball well down in the capsule; a climb: that ball well up in the HQ again. A new ball is neither, nor is one that
      // wobbles over the line between the two rooms: counted by the room alone, a player who never flips 'climbed' 107 of 127)
      if (room === 6 && w.room === 5 && w.y > SIM.ROOMS[5].y0 + 200) { G.falls++; room = 5; } if (room === 5 && w.room === 6 && w.y < SIM.ROOMS[6].y0 + 860) { G.back++; room = 6; } if (w.room === 6) G.hqT += DT; else G.capT += DT; } else if (w.mb) G.dockT += DT;
    if (w.g.balls < balls) { balls = w.g.balls; room = 6; const q = SIM.ROOMS[w.room].key + ' ' + (w.stats.lostAir > (G.air || 0) ? 'air' : 'drain'); G.air = w.stats.lostAir; G.lostIn[q] = (G.lostIn[q] || 0) + 1; } else balls = w.g.balls;
    w.events.length = 0; w.notes.length = 0;
  }
  if (S.dock === 'aboard' || w.phase === 'won') { G.won = 1; if (D) { D.end = 'won'; D.clamps = 4; D.hard = 1; D.t = +(w.t - D.t0).toFixed(1); G.docks.push(D); } }
  return Object.assign(G, { badges: S.badge.slice(), t: +w.t.toFixed(1), end: G.won ? 'won' : w.phase === 'over' ? 'over' : 'time', shots: st.shots, badgeT: S.badgeT.map((q) => +q.toFixed(0)), points: w.g.points });
}
// ---------- a summary ----------
const med = (a) => { a = a.slice().sort((x, y) => x - y); return a.length ? a[(a.length - 1) >> 1] : null; };
function report(gs) {
  for (const pol of [...new Set(gs.map((g) => g.pol))]) { const G = gs.filter((g) => g.pol === pol), n = G.length, sum = (f) => G.reduce((a, g) => a + f(g), 0), D = G.flatMap((g) => g.docks), lost = {};
    G.forEach((g) => Object.entries(g.lostIn).forEach(([k, v]) => { lost[k] = (lost[k] || 0) + v; }));
    const cl = [0, 1, 2, 3, 4].map((c) => D.filter((d) => d.clamps === c).length);
    console.log(pol.padEnd(7) + ' WON ' + sum((g) => g.won) + ' of ' + n + (G.some((g) => g.won) ? ' (median ' + (med(G.filter((g) => g.won).map((g) => g.t)) / 60).toFixed(1) + ' min)' : '') + ', out of time ' + G.filter((g) => g.end === 'time').length + ' | six badges ' + G.filter((g) => g.badges.every((b) => b)).length +
      ', badges a game ' + (sum((g) => g.badges.reduce((a, b) => a + b, 0)) / n).toFixed(1) + ' [gym tank hall eng fuel cap ' + [0, 1, 2, 3, 4, 5].map((k) => sum((g) => g.badges[k])).join(' ') + ']');
    console.log('        falls ' + (sum((g) => g.falls) / n).toFixed(1) + ' a game, climbed back ' + sum((g) => g.back) + ' of ' + sum((g) => g.falls) + ' | minutes a game: HQ ' + (sum((g) => g.hqT) / n / 60).toFixed(1) + ', capsule ' + (sum((g) => g.capT) / n / 60).toFixed(1) + ', assault ' + (sum((g) => g.dockT) / n / 60).toFixed(1) + ' | balls lost ' + JSON.stringify(lost));
    console.log('        assaults ' + D.length + ', won ' + D.filter((d) => d.end === 'won').length + ', ran out of balls ' + D.filter((d) => d.end === 'balls').length + ', of time ' + D.filter((d) => d.end === 'clock').length + ' | clamps reached 0-4: ' + cl.join(' ') + ', hard dock ' + D.filter((d) => d.hard).length + ', median length ' + med(D.map((d) => d.t)) + ' s'); }
}
module.exports = { play, report, pick, aimer };
if (require.main === module) {
  if (process.argv[2] === 'sum') { report(process.argv.slice(3).flatMap((f) => fs.readFileSync(f, 'utf8').trim().split('\n').map((l) => JSON.parse(l)))); process.exit(0); }
  const { fork } = require('child_process'), flag = (k, d) => { const a = process.argv.find((x) => x.startsWith('--' + k + '=')); return a ? a.slice(k.length + 3) : d; };
  // (the maps belong to this play.js: kept in the temp folder under its size and time)
  const src = fs.statSync(path.join(__dirname, '../../lacerta/play.js')), mt = Math.max(src.mtimeMs, fs.statSync(path.join(__dirname, 'hq-map.js')).mtimeMs), valves = flag('valves', '1') !== '0';
  const file = path.join(os.tmpdir(), 'hq-maps-' + src.size + '-' + Math.round(mt) + '.v8'), v8 = require('v8');
  if (flag('mblive', '1') === '0') K.MB_LIVE = false; if (!valves) SIM.VALVES7.forEach((t) => { t[5] = t[6] = undefined; });
  if (process.argv.includes('child')) { let maps = null;
    process.on('message', (m) => { if (m.map) return process.send({ map: m.map, v: M.mapOf(m.map[0], m.map[1]) });
      if (!maps) maps = v8.deserialize(fs.readFileSync(file)); process.send({ g: play(m, m.seed, maps) }); });
  } else {
    const W = Math.min(+flag('w', 8), os.cpus().length - 2), n = +flag('n', 40), T0 = Date.now(), bud = +flag('budget', 55) * 1000, out = [], jobs = [], first = +flag('first', 1);
    let need = fs.existsSync(file) ? [] : M.JOBS.slice(), left = need.length; const maps = {}, idle = [];
    for (let i = 0; i < n; i++) for (const pol of flag('pol', 'masher,reflex,s35,s15').split(',')) jobs.push({ pol, seed: first + i, maxT: +flag('maxT', 900), from: flag('from', 'hq'), attend: flag('attend', 'low') });
    const total = jobs.length; let going = 0;
    const done = () => { report(out); console.log('games ' + out.length + ' of ' + total + ', ' + ((Date.now() - T0) / 1000).toFixed(0) + ' s'); if (flag('out')) fs.appendFileSync(flag('out'), out.map((g) => JSON.stringify(g)).join('\n') + '\n'); };
    const next = (c) => { if (need.length) return c.send({ map: need.shift() }); if (left) return idle.push(c); if (!jobs.length || Date.now() - T0 > bud) { c.disconnect(); if (!--going) done(); return; } c.send(jobs.shift()); };
    for (let i = 0; i < W; i++) { going++; const c = fork(__filename, process.argv.slice(2).concat('child'), { serialization: 'advanced' });
      c.on('message', (m) => { if (m.map) { maps[m.map.join('|')] = m.v; if (!--left) { fs.writeFileSync(file, v8.serialize(maps)); idle.splice(0).forEach(next); } } else out.push(m.g); next(c); }); next(c); }
  }
}
