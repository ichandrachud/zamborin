// The rocket's shot routes, off the real shots (2026-11-29, owner on the pad: "there are no indicators/arrows on what to
// do next. So that needs to be a rule throughout"). From each cradle, every flip delay (2 ms steps) that strikes a
// drill target (or sinks a canister); the side with more hitting flips is the route's; the ball's path back from the
// strike, at arc lengths 30, 62 ... 190 from it: the median point. Prints the table render3d.js reads as ROCKET_ROUTES
// (room-local y, the target end first). Run it again whenever a rocket room's parts move.
//   node tools/vpinball/ascent-routes.js            (the table)
//   node tools/vpinball/ascent-routes.js --spread   (also each point's spread and how many flips it rests on)
const B = require('./ascent-bots.js'), SIM = B.SIM, HZ = SIM.K.HZ;
const D = [30, 62, 94, 126, 158, 190];
const med = (a) => { const s = a.slice().sort((x, y) => x - y); return s[s.length >> 1]; };
// the point at arc length d along P, from its end (back from the strike)
const back = (P, d) => { let acc = 0; for (let i = P.length - 1; i > 0; i--) { const a = P[i], b = P[i - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + L >= d) { const u = (d - acc) / (L || 1); return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; } acc += L; } return null; };
const table = [], notes = [];
for (const room of SIM.ROOMS.map((R, i) => i).filter((i) => SIM.ROOMS[i].stage === 1)) {
  const y0 = SIM.ROOMS[room].y0;
  const T = SIM.RCHECKS.filter((q) => q.room === room).sort((a, b) => a.d - b.d).map((q) => ({ n: ['red', 'blue', 'amber'][q.d], f: (w) => w.standT[q.id] === w.t }));
  const can = SIM.SAUCERS.find((s) => s.room === room && s.kind === 'can');
  T.push({ n: 'can', f: can ? (w) => w.hold >= 0 && Math.hypot(w.x - can.x, w.y - can.y) < 30 : () => false });
  const hits = {}; for (const t of T) hits[t.n] = { L: [], R: [] };
  for (const side of ['L', 'R']) {
    const w0 = B.cradled(room, side, 'closed');
    for (let tf = 150; tf <= 720; tf += 2) {
      const w = SIM.clone(w0); SIM.setKeys(w, false, false); const path = [], seen = new Set();
      for (let i = 0; i < HZ * 2.5; i++) {
        const tms = i * 1000 / HZ, on = tms >= tf && tms < tf + 250;
        SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
        if (tms >= tf) path.push([w.x, w.y - y0]);
        for (const t of T) if (!seen.has(t.n) && t.f(w)) { seen.add(t.n); hits[t.n][side].push(path.slice()); }
        if (w.phase !== 'play' || w.room !== room || w.hold >= 0 || w.rail >= 0 || tms > tf + 1500) break;
      }
    }
  }
  const row = [];
  for (const t of T) {
    const side = hits[t.n].L.length >= hits[t.n].R.length ? 'L' : 'R', H = hits[t.n][side];
    const pts = [];
    for (const d of D) { const ps = H.map((p) => back(p, d)).filter(Boolean); if (ps.length < Math.max(3, H.length * 0.6)) break;
      const mx = med(ps.map((p) => p[0])), my = med(ps.map((p) => p[1])), spread = Math.max(...ps.map((p) => Math.hypot(p[0] - mx, p[1] - my)));
      pts.push([Math.round(mx), Math.round(my)]); if (process.argv.includes('--spread')) notes.push(SIM.ROOMS[room].key + ' ' + t.n + ' d' + d + ' spread ' + Math.round(spread) + ' n ' + ps.length); }
    row.push(pts);
    notes.push(SIM.ROOMS[room].key.padEnd(8) + t.n.padEnd(6) + ' ' + side + ' ' + (H.length * 2) + ' ms of flips (the other side ' + hits[t.n][side === 'L' ? 'R' : 'L'].length * 2 + ')' + (pts.length ? '' : ': NO ROUTE'));
  }
  table.push(row);
}
console.log(notes.join('\n'));
console.log('\nconst ROCKET_ROUTES = ' + JSON.stringify(table) + ';');

// THE ENGINES (R3): their own targets. The next shot there is a gauge still dark (AMBER), an umbilical arm (BLUE), a
// turbopump and then the fuel line while it spins (RED), and the canister. Each target's route as above: from the side with
// more flips that strike it, the median of the ball's paths back from the strike. Prints ENGINE_ROUTES for render3d.js.
{
  const room = 3, y0 = SIM.ROOMS[room].y0;
  const T = [];
  SIM.GAUGES.forEach((id, k) => T.push({ n: 'gauge' + k, f: (w) => w.standT[id] === w.t }));
  [0, 1].forEach((s) => T.push({ n: 'umb' + s, f: (w) => SIM.BANKS[4 + s].ids.some((id) => !w.drops[id]) }));
  SIM.PUMPS.forEach((b, k) => T.push({ n: 'pump' + k, f: (w) => w.bumpT[b] === w.t }));
  T.push({ n: 'fuel', f: (w) => w.rail === SIM.RAMP_F.id });
  const can = SIM.SAUCERS.find((s) => s.room === room && s.kind === 'can');
  T.push({ n: 'can', f: (w) => w.hold >= 0 && Math.hypot(w.x - can.x, w.y - can.y) < 30 });
  const hits = {}; for (const t of T) hits[t.n] = { L: [], R: [] };
  for (const side of ['L', 'R']) for (const pumped of [false, true]) {
    const w0 = B.cradled(room, side, 'closed'); w0.g.saveUntil = -1; if (pumped) w0.g.E.pumpUntil = [1e9, 1e9];
    for (let tf = 150; tf <= 720; tf += 2) {
      const w = SIM.clone(w0); SIM.setKeys(w, false, false); const path = [], seen = new Set();
      for (let i = 0; i < HZ * 2.5; i++) {
        const tms = i * 1000 / HZ, on = tms >= tf && tms < tf + 250;
        SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
        if (tms >= tf) path.push([w.x, w.y - y0]);
        for (const t of T) if (!seen.has(t.n) && (t.n === 'fuel') === pumped && t.f(w)) { seen.add(t.n); hits[t.n][side].push(path.slice()); }
        if (w.phase !== 'play' || w.room !== room || w.hold >= 0 || (w.rail >= 0) || tms > tf + 1500) break;
      }
    }
  }
  const out = {}, en = [];
  for (const t of T) {
    const side = hits[t.n].L.length >= hits[t.n].R.length ? 'L' : 'R', H = hits[t.n][side], pts = [];
    for (const d of D) { const ps = H.map((p) => back(p, d)).filter(Boolean); if (ps.length < Math.max(3, H.length * 0.6)) break; pts.push([Math.round(med(ps.map((p) => p[0]))), Math.round(med(ps.map((p) => p[1])))]); }
    out[t.n] = pts; en.push('pad   ' + t.n.padEnd(7) + side + ' ' + (H.length * 2) + ' ms of flips (the other side ' + hits[t.n][side === 'L' ? 'R' : 'L'].length * 2 + ')' + (pts.length ? '' : ': NO ROUTE'));
  }
  console.log('\n' + en.join('\n'));
  console.log('\nconst ENGINE_ROUTES = ' + JSON.stringify(out) + ';');
}

// THE FUEL TANKS (R4) as a building (2026-12-02): their own targets. The next shot there is the pump (the start shot), the
// drain valve, the boil-off vent, a ring frame, the separation bolts (one at a time) and the feed line (the way up). Each
// target's route as above: from the side with more flips that strike it, the median of the ball's paths back from the
// strike. Prints TANK_ROUTES for render3d.js.
if (SIM.FP) {
  const room = 4, y0 = SIM.ROOMS[room].y0;
  const T = [];
  T.push({ n: 'pump', f: (w) => w.rail === SIM.PUMP.id });
  T.push({ n: 'valve', f: (w) => w.hold === SIM.VALVE });
  T.push({ n: 'vent', f: (w) => w.standT[SIM.VENT4] === w.t });
  T.push({ n: 'frame', f: (w) => SIM.FRAMES.some((t) => !w.drops[SIM.DROPS.indexOf(t)]) });
  SIM.BOLTS.forEach((id, k) => T.push({ n: 'bolt' + k, f: (w) => w.standT[id] === w.t }));
  T.push({ n: 'feed', f: (w) => w.rail === SIM.RAMP_T.id });
  const hits = {}; for (const t of T) hits[t.n] = { L: [], R: [] };
  for (const side of ['L', 'R']) {
    const w0 = B.cradled(room, side, 'closed'); w0.g.saveUntil = -1;
    for (let tf = 150; tf <= 720; tf += 2) {
      const w = SIM.clone(w0); SIM.setKeys(w, false, false); const path = [], seen = new Set();
      for (let i = 0; i < HZ * 2.5; i++) {
        const tms = i * 1000 / HZ, on = tms >= tf && tms < tf + 250;
        SIM.setKeys(w, on && side === 'L', on && side === 'R'); SIM.stepOnce(w);
        if (tms >= tf) path.push([w.x, w.y - y0]);
        for (const t of T) if (!seen.has(t.n) && t.f(w)) { seen.add(t.n); hits[t.n][side].push(path.slice()); }
        if (w.phase !== 'play' || w.room !== room || w.hold >= 0 || w.rail >= 0 || w.fl !== 0 || tms > tf + 1500) break;
      }
    }
  }
  const out = {}, en = [];
  for (const t of T) {
    const side = hits[t.n].L.length >= hits[t.n].R.length ? 'L' : 'R', H = hits[t.n][side], pts = [];
    for (const d of D) { const ps = H.map((p) => back(p, d)).filter(Boolean); if (ps.length < Math.max(3, H.length * 0.6)) break; pts.push([Math.round(med(ps.map((p) => p[0]))), Math.round(med(ps.map((p) => p[1])))]); }
    out[t.n] = pts; en.push('tanks ' + t.n.padEnd(7) + side + ' ' + (H.length * 2) + ' ms of flips (the other side ' + hits[t.n][side === 'L' ? 'R' : 'L'].length * 2 + ')' + (pts.length ? '' : ': NO ROUTE'));
  }
  console.log('\n' + en.join('\n'));
  console.log('\nconst TANK_ROUTES = ' + JSON.stringify(out) + ';');
}

// THE CAPSULE (R5) as a building (2026-12-02): its own targets. The next shot there is the life support ramp (the start shot),
// the radio switches, the guidance stars (one at a time), the oxygen canister and the orbit through the GO gate (the way up).
// From three cradles: the two flippers and THE UPPER FLIPPER on the left wall (its cradle: the ball held on it, the left button
// up). Each target's route as above: from the cradle with the most flips that strike it, the median of the ball's paths back
// from the strike. Prints CAP_ROUTES for render3d.js (each with its cradle).
if (SIM.CP) {
  const room = 5, y0 = SIM.ROOMS[room].y0, can = SIM.SAUCERS.find((s) => s.room === room && s.kind === 'can');
  const T = [];
  T.push({ n: 'life', f: (w) => w.rail === SIM.LIFE.id });
  T.push({ n: 'radio', f: (w) => SIM.RADIO.some((t) => !w.drops[SIM.DROPS.indexOf(t)]) });
  SIM.STARS.forEach((id, k) => T.push({ n: 'star' + k, f: (w) => w.standT[id] === w.t }));
  T.push({ n: 'can', f: (w) => w.hold >= 0 && Math.hypot(w.x - can.x, w.y - can.y) < 30 });
  T.push({ n: 'orbit', f: (w) => w.rail === SIM.RAMP_O.id, open: true });
  const hits = {}; for (const t of T) hits[t.n] = { L: [], R: [], U: [] };
  const upper = (open) => { const w = B.playWorld(96, y0 + 500); SIM.skipTo(w, room); if (open) { w.g.gateRAt[2] = 0; w.g.gateRNoted[2] = true; } SIM.setKeys(w, true, false); SIM.steps(w, HZ * 2.5); return w; };
  for (const side of ['L', 'R', 'U']) for (const open of [false, true]) {
    const w0 = side === 'U' ? upper(open) : B.cradled(room, side, open ? 'open' : 'closed'); w0.g.saveUntil = -1;
    for (let tf = 150; tf <= 720; tf += 2) {
      const w = SIM.clone(w0); SIM.setKeys(w, false, false); const path = [], seen = new Set(), key = side === 'R' ? 'R' : 'L';
      for (let i = 0; i < HZ * 2.5; i++) {
        const tms = i * 1000 / HZ, on = tms >= tf && tms < tf + 250;
        SIM.setKeys(w, on && key === 'L', on && key === 'R'); SIM.stepOnce(w);
        if (tms >= tf) path.push([w.x, w.y - y0]);
        for (const t of T) if (!seen.has(t.n) && !!t.open === open && t.f(w)) { seen.add(t.n); hits[t.n][side].push(path.slice()); }
        if (w.phase !== 'play' || w.room !== room || w.hold >= 0 || w.rail >= 0 || w.fl !== 0 || tms > tf + 1500) break;
      }
    }
  }
  const out = {}, en = [];
  for (const t of T) {
    const side = ['L', 'R', 'U'].reduce((a, b) => (hits[t.n][b].length > hits[t.n][a].length ? b : a), 'L'), H = hits[t.n][side], pts = [];
    for (const d of D) { const ps = H.map((p) => back(p, d)).filter(Boolean); if (ps.length < Math.max(3, H.length * 0.6)) break; pts.push([Math.round(med(ps.map((p) => p[0]))), Math.round(med(ps.map((p) => p[1])))]); }
    out[t.n] = pts; out[t.n + 'From'] = side;
    // (the guidance stars' routes from the upper flipper too: the plan drew their lines from it, and by the radio bank the left
    // flipper's line to the right star runs beside the radio switches' own)
    if (t.n.startsWith('star') && side !== 'U' && hits[t.n].U.length >= 10) { const HU = hits[t.n].U, pu = [];
      for (const d of D) { const ps = HU.map((p) => back(p, d)).filter(Boolean); if (ps.length < Math.max(3, HU.length * 0.6)) break; pu.push([Math.round(med(ps.map((p) => p[0]))), Math.round(med(ps.map((p) => p[1])))]); }
      out[t.n + 'U'] = pu; }
    en.push('capsule ' + t.n.padEnd(7) + side + ' ' + (H.length * 2) + ' ms of flips (L ' + hits[t.n].L.length * 2 + ', R ' + hits[t.n].R.length * 2 + ', U ' + hits[t.n].U.length * 2 + ')' + (pts.length ? '' : ': NO ROUTE'));
  }
  console.log('\n' + en.join('\n'));
  console.log('\nconst CAP_ROUTES = ' + JSON.stringify(out) + ';');
}
