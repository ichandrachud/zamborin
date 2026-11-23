// Drive every mission through its steps with the rules' own switch handlers.
const S = require('../../climb/play.js');
const R = S._rules;
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('  FAIL', m); } };
function fresh(level) {
  const w = S.create({ seed: 3 }); w.phase = 'play'; w.rail = -1; w.g.inPlay = true; w.g.level = level; w.g.fuel = 6; return w;
}
function selectAndAccept(w, idx) {
  // the last flag hit picks top/middle/bottom; all three down picks the fourth
  if (idx === 3) { R.hitDrop(w, 0); R.hitDrop(w, 1); R.hitDrop(w, 2); } else R.hitDrop(w, idx);
  ok(w.g.selected === idx, 'selected ' + idx + ' got ' + w.g.selected);
  R.madeRamp(w);
  ok(w.g.mission && w.g.mission.idx === idx, 'accepted ' + idx);
}
const drive = {
  radar: (w) => { for (let i = 0; i < 8; i++) R.hitBumper(w, i % 3); },
  liftoff: (w) => { R.madeRamp(w); R.madeRamp(w); },             // the accepting ramp counts as the first
  signal: (w) => { R.passLane(w, 0); R.passLane(w, 1); R.passLane(w, 2); },
  patrol: (w) => { for (let i = 0; i < 9; i++) { R.hitDrop(w, 3 + (i % 6)); if (i % 3 === 2) { w.drops.fill(1); } } },
  storm: (w) => { R.passLane(w, 0); R.passLane(w, 1); R.passLane(w, 2); for (let i = 0; i < 8; i++) R.hitBumper(w, i % 3); },
  rescue: (w) => { R.hitDrop(w, 6); R.hitDrop(w, 7); R.hitDrop(w, 8); R.madeOrbit(w); },
  refuel: (w) => { R.passValve(w, 5); R.hitStand(w, 0); w.t += 1; R.hitStand(w, 1); w.t += 1; R.hitStand(w, 2); },
  sealed: (w) => { R.madeRamp(w); R.madeOrbit(w); R.madeLoop(w); R.madeRamp(w); R.madeLoop(w); },   // out of order first: ramp, then the real order
  flare: (w) => { for (let k = 0; k < 3; k++) { R.hitStand(w, 6 + k); w.t += 1; } R.madeOrbit(w); },
  repair: (w) => { R.hitThruster(w, 1); R.hitThruster(w, 0); R.hitThruster(w, 1); R.hitThruster(w, 2); R.hitThruster(w, 1); },
  deep: (w) => { for (let i = 0; i < 3; i++) R.mev(w, 'outlane'); },
  gauntlet: (w) => {
    for (let i = 0; i < 3; i++) R.hitDrop(w, 3 + i); w.drops.fill(1);
    for (let i = 0; i < 3; i++) { R.hitStand(w, i); w.t += 1; }
    for (let i = 0; i < 5; i++) R.passLane(w, i % 3);
    R.passValve(w, 5); R.madeRamp(w); R.spin(w, 10); R.mev(w, 'wormhole'); R.madeOrbit(w);
  },
};
for (const [tier, level] of [[0, 1], [1, 4], [2, 7]]) {
  S.MISSIONS[tier].forEach((m, idx) => {
    const w = fresh(level);
    selectAndAccept(w, idx);
    const before = w.g.altitude, sc = w.g.score;
    drive[m.id](w);
    const done = !w.g.mission && w.g.altitude === Math.min(12, before + m.alt);
    console.log((done ? 'ok   ' : 'FAIL ') + 'level ' + level + ' ' + m.name.padEnd(17) + ' altitude ' + before + ' -> ' + w.g.altitude + '  award ' + S.fmt(w.g.score - sc) + '  chute lit ' + w.g.chuteLit);
    if (!done) { fails++; console.log('   step', w.g.mission && w.g.mission.step, 'count', w.g.mission && w.g.mission.count, S.missionText(w)); }
  });
}
// fuel abort, the refuel gate, dock and level up, drain ends the mission, re-launch keeps it
{
  const w = fresh(1); selectAndAccept(w, 0); w.g.fuel = 1; w.g.fuelT = 0;
  for (let i = 0; i < 480 * 16; i++) S.stepOnce(w), w.y = 500, w.vy = 0, w.x = 300;
  ok(!w.g.mission && w.stats.aborts === 1, 'fuel runs out: mission aborted');
  R.hitDrop(w, 1); R.madeRamp(w); ok(!w.g.mission, 'no accept at zero fuel');
  ok(/^Out of fuel|Refuel/.test(S.missionText(w)), 'says refuel: ' + S.missionText(w));
}
{
  const w = fresh(1); w.g.altitude = 12; ok(S.missionText(w) === 'Dock lit: shoot the loop', 'dock text');
  S.dock(w); for (let i = 0; i < 480 * 3; i++) S.stepOnce(w);
  ok(w.g.level === 2 && w.g.altitude === 0 && w.g.fuel === 6 && w.phase === 'ready', 'next level: level 2, altitude 0, fuel full, ball in the tube');
}
{
  const w = fresh(1); selectAndAccept(w, 1); w.g.saveT = w.t + 5; R.drain(w);
  ok(w.g.mission && w.phase === 'ready' && w.g.ballsLeft === 3, 're-launch keeps the mission and the ball');
  w.phase = 'play'; w.g.inPlay = true; w.g.saveT = -1; R.drain(w);
  ok(!w.g.mission && w.g.ballsLeft === 2, 'a drain ends the mission and costs a ball');
}
{
  const w = fresh(1);
  for (let k = 0; k < 5; k++) { R.madeOrbit(w); w.t += 1; }
  ok(w.stats.orbits === 5 && w.g.orbitLv >= 0, 'orbit ladder runs to 5');
  const w2 = fresh(1); R.madeOrbit(w2); R.madeOrbit(w2); R.madeOrbit(w2); ok(w2.g.guardT > w2.t, 'satellite 3 raises the pad guard');
  R.madeOrbit(w2); ok(w2.g.ebT > w2.t, 'satellite 4 lights extra ball');
}
{
  const w = fresh(1), b0 = w.g.ballsLeft;
  for (let c = 0; c < 3; c++) { R.hitDrop(w, 3); R.hitDrop(w, 4); R.hitDrop(w, 5); w.drops.fill(1); }
  ok(w.g.ballsLeft === b0 + 1, 'third badge is an extra ball');
}
console.log(fails ? fails + ' FAILURES' : 'all rules checks pass');
