/* THE TANK's shots, measured (VP31, 2026-12-24). A ball rests on each of the room's four flippers in turn; for every flip delay, 2 ms apart, what does
   the shot meet first, and in all? Windows in ms: the total, and the widest in one piece.
     node tools/vpinball/tank-shots.js [--soak=2000]     (--soak: balls set down all over the room with nobody playing: where one stops, and how long each floor keeps it) */
'use strict';
const SIM = require('../../lacerta/play.js'), HZ = SIM.K.HZ, Y = 1000, STEP = 2;
const HELM = SIM.BUMPERS.map((b, i) => i).filter((i) => i >= 3 && i <= 5), first = (o) => o.seq[0];
function cradle(k) {
  const F = SIM.FL[k], w = SIM.create({ seed: 1, stage: 0 }), L = F.side === 'L'; SIM.skipTo(w, 1); SIM.holdBall(w, 1); w.phase = 'play'; w.g.inPlay = true; w.g.o2 = 100; w.rail = w.hold = -1; w.vx = w.vy = 0; w.fl = F.fl || 0;
  const at = F.fl ? [F.px + (L ? 22 : -22), F.py - 45] : SIM.heldAt(1, F.side); w.x = w.px = w.ax = at[0]; w.y = w.py = w.ay = at[1]; w.fa[k] = F.up; w.fn[k] = 1; SIM.setKeys(w, L, !L);
  for (let i = 0; i < HZ * 2; i++) SIM.stepOnce(w); w.events.length = 0; return w;
}
function look(w, w0, o) {
  const add = (n) => { if (o.seq[o.seq.length - 1] !== n) o.seq.push(n); };
  HELM.forEach((b, j) => { if (w.bumpT[b] === w.t) add('helmet' + j); }); SIM.GANTRY.forEach((b, j) => { if (w.bumpT[b] === w.t) add('bottle' + j); });
  [['hose', SIM.HOSES1], ['light', SIM.LIGHTS1], ['panel', SIM.PANELS1]].forEach(([n, L]) => L.forEach((id, j) => { if (w.standT[id] === w.t) add(n + (n === 'light' ? '' : j)); }));
  for (let j = 0; j < 3; j++) if (w0.drops[28 + j] && !w.drops[28 + j] && !o.d[j]) { o.d[j] = 1; add('suit' + j); }
  if (w.rail === SIM.HOIST.id) add('crane'); else if (w.rail === SIM.TUBES[1].id) { if (o.rail !== w.rail) add('ramp'); if (w.rs_ > SIM.TUBES[1].L - 8) add('RAMPTOP'); } o.rail = w.rail;
  for (const e of w.events) { if (e === 'S:lanes') add('lane'); if (e === 'S:airlock') add('airlock'); if (e === 'S:booth' || e === 'S:can') add('control'); } w.events.length = 0;
}
function shots(k, down) {
  const w0 = cradle(k), F = SIM.FL[k], L = F.side === 'L', rows = [];
  if (down) { for (const q of [28, 29, 30]) w0.drops[q] = 0; w0.g.M[1].run = 0; w0.g.M[1].step = 2; }      // (the suits lying flat, as in Suit up's last two steps)
  for (let tf = 60; tf <= (F.fl ? 1300 : 1000); tf += STEP) { const w = SIM.clone(w0), o = { seq: [], d: [] }; let up = false; w.events.length = 0;
    for (let i = 0; i < HZ * 2.5; i++) { const t = i * 1000 / HZ, on = t >= tf && t < tf + 200; SIM.setKeys(w, on && L, on && !L); SIM.stepOnce(w); look(w, w0, o);
      if (w.phase !== 'play' || w.room !== 1 || w.hold >= 0 || w.rail === SIM.HOIST.id) break; if (w.y - Y < (F.fl ? 230 : 760)) up = true; if (t > tf + 250 && up && w.rail < 0 && (F.fl ? w.fl === 0 || w.y - Y > 250 : w.y - Y > 800)) break; }
    o.fell = F.fl && w.fl === 0; o.up = up; rows.push(o); }
  return rows;
}
function windows(rows, f) { let tot = 0, wid = 0, run = 0; for (const r of rows) { if (f(r)) { tot += STEP; run += STEP; wid = Math.max(wid, run); } else run = 0; } return [tot, wid]; }
module.exports = { cradle, shots, windows };
if (require.main === module) {
  const J = SIM.FL.flatMap((F, k) => (F.room !== 1 ? [] : F.fl ? [[F, k, 0], [F, k, 1]] : [[F, k, 0]]));
  J.forEach(([F, k, down]) => { const w = cradle(k); console.log('\n' + (F.fl ? 'DECK ' : 'MAIN ') + F.side + '  rests at ' + w.x.toFixed(0) + ',' + (w.y - Y).toFixed(0) + ' floor ' + w.fl + (down ? '  THE SUITS DOWN' : '')); const R = shots(k, down), names = [...new Set(R.flatMap((r) => r.seq))].sort();
    for (const n of names) { const a = windows(R, (r) => first(r) === n), b = windows(R, (r) => r.seq.includes(n)); console.log('  ' + n.padEnd(10) + 'first: ' + String(a[0]).padStart(4) + ' ms, widest ' + String(a[1]).padStart(3) + '   in all: ' + b[0]); }
    console.log('  nothing ' + windows(R, (r) => r.up && !r.seq.length)[0] + (F.fl ? '   off the deck ' + windows(R, (r) => r.fell)[0] : '')); });
  const sk = process.argv.find((a) => a.startsWith('--soak=')); if (sk) { const N = +sk.slice(7), stuck = {}, deck = []; let bad = 0; const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
    const { SEG, CIRC } = SIM, clear = (x, y, fl) => { for (const q of SEG) { if (q[7] !== -1 && q[7] !== fl) continue; if (Math.abs(q[1] - y) > 700 && Math.abs(q[3] - y) > 700) continue; const dx = q[2] - q[0], dy = q[3] - q[1], u = Math.max(0, Math.min(1, ((x - q[0]) * dx + (y - q[1]) * dy) / (dx * dx + dy * dy || 1))); if (Math.hypot(x - q[0] - u * dx, y - q[1] - u * dy) < 15 + q[6] + 1) return false; } for (const c of CIRC) if ((c[5] === -1 || c[5] === fl) && Math.hypot(x - c[0], y - c[1]) < 16 + c[2]) return false; return true; };
    for (let n = 0; n < N; n++) { const w = SIM.create({ seed: n + 1, stage: 0 }); SIM.skipTo(w, 1); SIM.holdBall(w, 1); w.phase = 'play'; w.g.inPlay = true; w.g.o2 = 100; w.rail = w.hold = -1; let x, ly, fl; do { fl = rnd() < 0.35 ? 1 : 0; x = 38 + rnd() * 524; ly = fl ? 28 + rnd() * 250 : 130 + rnd() * 600; } while (!clear(x, ly + Y, fl) || (fl ? x > 108 && x < 244 && ly < 68 || x > 300 && ly > 228 : x < 110 && ly > 480 && ly < 575 || x > 505 && ly > 510 && ly < 610 || Math.abs(x - 270) < 40 && ly > 375 && ly < 470 || Math.abs(x - 270) < 115 && Math.abs(ly - 445) < 30) || (fl ? SIM.wingFell(x, ly) || x > 500 : !SIM.wingFell(x, ly - 24)));
      w.fl = fl; w.x = w.px = w.ax = x; w.y = w.py = w.ay = Y + ly; w.vx = (rnd() - 0.5) * 600; w.vy = (rnd() - 0.5) * 600; let hx = x, hy = ly, ht = 0, off = fl ? -1 : -2;
      for (let i = 0; i < HZ * 30; i++) { SIM.setKeys(w, false, false); SIM.stepOnce(w); if (w.phase !== 'play' || w.room !== 1) break; if (off === -1 && w.fl === 0) { off = i / HZ; deck.push(off); } if (Math.hypot(w.x - hx, w.y - Y - hy) > 12 || w.hold >= 0 || w.rail >= 0) { hx = w.x; hy = w.y - Y; ht = i; } else if (i - ht > HZ * 2.5) { if (hy > 830) break; bad++; const key = Math.round(hx / 10) * 10 + ',' + Math.round(hy / 10) * 10 + ' fl' + w.fl; stuck[key] = (stuck[key] || 0) + 1; break; } } }
    deck.sort((a, b) => a - b); console.log('\nSOAK ' + N + ' balls: stopped ' + bad, JSON.stringify(stuck), ' off the deck, nobody playing: median ' + (deck[deck.length >> 1] || 0).toFixed(1) + ' s'); }
}
