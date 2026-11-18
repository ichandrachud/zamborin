/* ============================================================
   Pinball climb (working name) · GREY BOX · A Zamborin Game

   The owner's idea (2026-11-17): pinball turned into a climb. A long winding
   corridor of rooms, flippers up the walls, the slope pulling the ball back,
   holes that carry it elsewhere, three balls that drain at the very bottom,
   and an arrow at the top that ends the level.

   This file is a grey box: one level, traced off the owner's own drawing, to
   find out whether flipping a ball UP a corridor is fun, and whether timing
   beats mashing. It is in two halves:
     SIM   the physics and rules, no DOM. tools/vpinball/bots.js runs it in
           Node, so the bots play exactly the game a person plays.
     PAGE  the canvas, the controls and the cards.
   Written fresh for this game. Nothing here comes from Marble.
   ============================================================ */
(function (root) {
'use strict';

// ---------- THE LEVEL ----------
// Traced off the owner's drawing (682 x 2000 px) by tools/vpinball/trace/:
// the wall loops are the corridor's outline and its five islands, the flippers
// are measured from their grey shapes (pivot at the thick end), and the four
// double rings are the holes. Units are the drawing's pixels; the ball is 25.
// LEVEL-BEGIN
const LEVEL = {"src":"Owner drawing 2026-11-17, traced by tools/vpinball/trace (682 x 2000 px; the ball is 25 px)","walls":[[[537.0,96.5],[539.5,96.0],[545.0,101.5],[563.0,123.5],[568.0,130.5],[568.0,133.5],[489.0,197.5],[496.0,207.5],[500.0,222.5],[504.0,278.5],[503.0,286.5],[505.0,296.5],[502.0,309.5],[498.0,316.5],[485.5,329.0],[473.5,334.0],[355.5,353.0],[344.5,357.0],[337.5,362.0],[328.0,373.5],[314.0,400.5],[311.0,416.5],[314.0,430.5],[324.0,449.5],[344.0,482.5],[352.5,491.0],[527.5,577.0],[537.0,585.5],[544.0,597.5],[544.0,628.5],[528.0,714.5],[523.0,752.5],[507.0,806.5],[508.0,821.5],[516.0,837.5],[636.0,954.5],[642.0,965.5],[644.0,972.5],[646.0,1111.5],[644.0,1121.5],[640.0,1130.5],[630.5,1141.0],[543.5,1188.0],[530.0,1201.5],[524.0,1216.5],[524.0,1229.5],[526.0,1237.5],[532.0,1248.5],[576.0,1308.5],[580.0,1318.5],[581.0,1330.5],[531.0,1525.5],[525.0,1536.5],[516.5,1545.0],[498.5,1553.0],[486.0,1564.5],[482.0,1571.5],[479.0,1581.5],[479.0,1597.5],[481.0,1604.5],[509.0,1653.5],[521.0,1671.5],[525.0,1682.5],[524.0,1707.5],[505.0,1786.5],[503.0,1802.5],[495.0,1835.5],[483.0,1856.5],[451.0,1904.5],[442.0,1920.5],[434.5,1930.0],[304.5,1928.0],[135.5,1836.0],[126.0,1827.5],[121.0,1820.5],[118.0,1813.5],[118.0,1807.5],[116.0,1804.5],[116.0,1788.5],[118.0,1777.5],[117.0,1724.5],[119.0,1697.5],[122.0,1689.5],[134.0,1675.5],[196.0,1615.5],[204.0,1602.5],[207.0,1591.5],[207.0,1582.5],[204.0,1570.5],[198.0,1560.5],[96.0,1439.5],[81.0,1423.5],[62.0,1398.5],[59.0,1388.5],[59.0,1374.5],[72.0,1289.5],[78.0,1276.5],[86.5,1268.0],[97.5,1262.0],[104.5,1260.0],[121.5,1261.0],[170.5,1282.0],[189.5,1283.0],[209.5,1276.0],[213.5,1276.0],[273.5,1254.0],[290.5,1246.0],[305.5,1236.0],[309.0,1232.5],[309.0,1205.5],[303.0,1092.5],[298.0,1075.5],[289.5,1065.0],[274.5,1056.0],[258.5,1051.0],[232.5,1037.0],[226.0,1030.5],[225.0,1024.5],[222.0,1019.5],[206.0,999.5],[144.0,936.5],[98.0,861.5],[89.0,843.5],[88.0,826.5],[91.0,816.5],[154.0,714.5],[157.0,706.5],[166.0,691.5],[166.0,687.5],[140.0,626.5],[133.0,606.5],[119.0,576.5],[114.0,560.5],[98.0,525.5],[86.5,514.0],[66.5,503.0],[54.0,488.5],[50.0,477.5],[41.0,436.5],[29.0,357.5],[29.0,347.5],[35.0,330.5],[47.5,318.0],[117.5,286.0],[120.5,286.0],[136.5,279.0],[162.5,266.0],[165.5,266.0],[167.5,264.0],[170.5,264.0],[192.5,254.0],[209.5,246.0],[216.5,241.0],[224.0,232.5],[265.0,163.5],[276.5,153.0],[284.5,149.0],[291.5,147.0],[436.5,147.0],[450.5,152.0],[459.5,159.0]],[[334.0,560.5],[342.5,560.0],[353.5,563.0],[366.0,573.5],[423.0,659.5],[427.0,668.5],[428.0,675.5],[427.0,684.5],[424.0,692.5],[379.0,756.5],[375.0,764.5],[373.0,773.5],[374.0,783.5],[380.0,796.5],[417.0,856.5],[419.0,869.5],[418.0,876.5],[383.0,954.5],[373.5,964.0],[358.5,969.0],[351.5,969.0],[339.5,966.0],[284.5,924.0],[220.0,858.5],[214.0,844.5],[215.0,828.5],[221.0,817.5],[228.5,810.0],[265.5,794.0],[273.5,789.0],[281.0,781.5],[285.0,770.5],[285.0,757.5],[282.0,749.5],[281.0,740.5],[279.0,737.5],[265.0,687.5],[264.0,678.5],[244.0,610.5],[244.0,600.5],[246.0,592.5],[250.0,585.5],[256.5,579.0],[267.5,573.0]],[[406.0,1319.5],[414.5,1320.0],[427.5,1326.0],[434.0,1332.5],[439.0,1342.5],[440.0,1359.5],[438.0,1361.5],[439.0,1365.5],[430.0,1423.5],[424.0,1436.5],[393.0,1474.5],[366.5,1503.0],[357.5,1510.0],[354.5,1510.0],[352.0,1503.5],[343.0,1491.5],[317.5,1466.0],[284.5,1438.0],[274.0,1426.5],[270.0,1416.5],[271.0,1398.5],[275.0,1390.5],[283.5,1382.0],[306.5,1366.0],[319.5,1359.0],[335.5,1347.0],[394.5,1321.0]],[[350.0,1610.5],[363.5,1612.0],[371.5,1616.0],[416.0,1660.5],[424.0,1671.5],[427.0,1679.5],[427.0,1694.5],[425.0,1700.5],[389.0,1772.5],[381.5,1781.0],[375.5,1785.0],[363.5,1789.0],[351.5,1788.0],[342.5,1784.0],[302.5,1754.0],[289.5,1746.0],[278.0,1732.5],[275.0,1723.5],[275.0,1710.5],[277.0,1704.5],[324.0,1627.5],[324.0,1625.5],[330.5,1618.0],[336.5,1614.0]],[[223.0,298.5],[235.5,299.0],[248.5,306.0],[256.0,314.5],[263.0,327.5],[265.0,334.5],[265.0,344.5],[259.0,359.5],[232.0,396.5],[224.5,404.0],[214.5,409.0],[202.5,410.0],[151.5,421.0],[135.5,421.0],[123.5,415.0],[115.0,405.5],[110.0,392.5],[111.0,378.5],[117.0,367.5],[127.5,358.0],[192.5,314.0],[197.5,312.0],[209.5,303.0]],[[493.0,974.5],[505.5,975.0],[518.5,981.0],[524.5,985.0],[536.0,998.5],[538.0,1004.5],[538.0,1024.5],[536.0,1051.5],[534.0,1053.5],[534.0,1066.5],[529.0,1076.5],[476.5,1126.0],[462.5,1132.0],[458.5,1132.0],[456.5,1130.0],[452.5,1132.0],[446.5,1132.0],[434.5,1126.0],[426.0,1116.5],[422.0,1103.5],[423.0,1089.5],[468.0,990.5],[479.5,979.0]]],"guides":[[[204.0,1873.0],[308.5,1886.0],[304.5,1897.5],[291.5,1921.0]],[[475.0,1868.5],[420.0,1885.5],[424.5,1897.0],[448.0,1910.0]],[[191.0,1552.0],[225.0,1590.0],[221.0,1601.5],[205.5,1597.5]],[[497.5,1554.0],[460.5,1587.0],[464.5,1598.0],[479.0,1597.5]],[[410.0,1454.0],[393.5,1491.5],[389.5,1503.0],[377.0,1491.5]],[[303.0,1454.0],[323.0,1488.5],[327.5,1500.0],[339.5,1488.0]],[[578.5,1340.0],[547.0,1373.0],[551.5,1384.5],[566.0,1388.5]],[[308.0,1185.5],[322.0,1234.0],[318.0,1246.0],[307.0,1235.0]],[[557.5,1180.5],[504.5,1198.0],[509.0,1209.5],[524.5,1215.5]],[[247.5,1045.0],[317.5,1054.0],[313.5,1065.5],[298.0,1075.5]],[[605.0,924.5],[621.0,956.5],[625.5,968.0],[639.5,960.5]],[[391.0,814.0],[436.0,842.5],[432.0,854.0],[417.0,856.5]],[[246.0,802.5],[196.0,824.5],[200.0,835.5],[214.5,836.5]],[[150.0,649.5],[182.5,692.5],[178.5,704.5],[163.5,695.5]],[[539.0,655.5],[512.0,690.5],[516.5,702.0],[530.0,704.5]],[[66.0,502.5],[119.0,517.5],[115.0,529.0],[102.5,535.0]],[[504.5,298.0],[404.5,310.0],[401.0,322.0],[404.5,345.0]],[[303.5,147.0],[276.0,165.0],[276.0,177.0],[262.0,168.5]]],"flippers":[[304.5,1897.5,336.5,1910.5,11.0,7.0,"L"],[424.5,1897.0,392.0,1911.0,11.0,7.0,"R"],[221.0,1601.5,253.5,1614.5,11.0,6.5,"L"],[464.5,1598.0,431.5,1612.0,10.5,6.5,"R"],[389.5,1503.0,421.5,1516.0,11.0,7.0,"L"],[327.5,1500.0,295.5,1514.0,11.0,6.5,"R"],[551.5,1384.5,519.5,1398.0,11.0,6.5,"R"],[318.0,1246.0,351.5,1258.5,11.0,6.5,"L"],[509.0,1209.5,476.5,1223.5,11.0,6.5,"R"],[313.5,1065.5,346.5,1079.0,11.0,6.5,"L"],[459.5,979.5,427.0,994.0,10.5,6.5,"R"],[625.5,968.0,593.5,981.5,11.0,7.0,"R"],[432.0,854.0,464.5,867.0,11.0,6.5,"L"],[200.0,835.5,168.0,849.5,10.5,7.0,"R"],[178.5,704.5,211.0,716.5,11.0,6.5,"L"],[516.5,702.0,484.5,715.5,11.0,6.5,"R"],[115.0,529.0,147.0,542.0,11.0,6.5,"L"],[401.0,322.0,367.5,311.5,11.0,7.0,"R"],[276.0,177.0,278.0,212.0,10.5,6.5,"L"]],"bumpers":[[165.5,1406],[228.5,1453.5],[220,1726],[169,1751]],"holes":[],"start":[366.5,1898],"arrow":[447,200],"arrowTri":[[435.5,195.5],[456.5,191.5],[450.5,211.5]],"mouth":[[458,156],[490,197]],"drainY":1897,"bounds":[21,90,654,1940]};
// LEVEL-END

// ============================================================
// SIM
// ============================================================
const SIM = (function () {
  const K = {
    HZ: 480,              // physics steps a second; a fast ball moves < 6 px a step
    G: 750,               // the slope's pull down the table, px/s^2 (swept 600-1000 by the bots)
    R: 12.5,              // ball radius (the drawing's ball)
    E_WALL: 0.45,         // bounce off a wall
    E_FLIP: 0.30,         // bounce off a flipper
    REST: 45,             // below this closing speed a contact does not bounce
    ROLL: 0.25,           // rolling drag while touching something, per second
    AIR: 0.03,            // drag in the air, per second
    SWING: 52 * Math.PI / 180,   // flipper travel
    W_UP: 34,             // flipper speed going up, rad/s (swept 26-42)
    W_DOWN: 15,           // and falling back
    NEAR_IN: 250,         // a flipper is live when its pivot is this close to the ball
    NEAR_OUT: 290,        // and stays live until the ball is this far away
    VMAX: 2400,
    LAUNCH_V: 950, LAUNCH_SPREAD: 0.30,
    HOLE_IN: 10, HOLE_R: 17, HOLE_RIM: 24, HOLE_HOLD: 0.5, HOLE_KICK: 480,
    ARROW_R: 12,
    BUMP_R: 22, BUMP_KICK: 620,   // pop bumper: contact radius, and the speed it fires the ball away at
    BALLS: 3, DRAIN_WAIT: 1.0,
    STUCK_T: 4, STUCK_D: 3,
    ONE_WAY: false,       // test variant: flippers only touch a ball on their top face
  };
  const DT = 1 / K.HZ;
  const START = LEVEL.start, ARROW = LEVEL.arrow;
  const TOP_Y = ARROW[1], START_Y = START[1];

  // ----- walls: segments in a grid -----
  const SEG = [];
  for (const loop of LEVEL.walls) {
    for (let i = 0; i < loop.length; i++) {
      const a = loop[i], b = loop[(i + 1) % loop.length];
      SEG.push([a[0], a[1], b[0], b[1]]);
    }
  }
  // the guides that carry a ball from the wall onto each flipper (see the trace's patch)
  for (const g of LEVEL.guides) SEG.push([g[0][0], g[0][1], g[1][0], g[1][1]]);
  const NS = SEG.length;
  const SAX = new Float64Array(NS), SAY = new Float64Array(NS), SDX = new Float64Array(NS),
        SDY = new Float64Array(NS), SL2 = new Float64Array(NS);
  SEG.forEach((s, i) => { SAX[i] = s[0]; SAY[i] = s[1]; SDX[i] = s[2] - s[0]; SDY[i] = s[3] - s[1];
    SL2[i] = SDX[i] * SDX[i] + SDY[i] * SDY[i] || 1e-9; });
  const CELL = 40, GX = Math.ceil(700 / CELL), GY = Math.ceil(2000 / CELL);
  const GRID = Array.from({ length: GX * GY }, () => []);
  SEG.forEach((s, i) => {
    const pad = K.R + 4;
    const x0 = Math.max(0, Math.floor((Math.min(s[0], s[2]) - pad) / CELL)), x1 = Math.min(GX - 1, Math.floor((Math.max(s[0], s[2]) + pad) / CELL));
    const y0 = Math.max(0, Math.floor((Math.min(s[1], s[3]) - pad) / CELL)), y1 = Math.min(GY - 1, Math.floor((Math.max(s[1], s[3]) + pad) / CELL));
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) GRID[gy * GX + gx].push(i);
  });
  const STAMP = new Int32Array(NS); let stampN = 0;

  // ----- flippers: fixed shape, moving angle -----
  const FL = LEVEL.flippers.map(([px, py, tx, ty, r1, r2, side]) => {
    const rest = Math.atan2(ty - py, tx - px);
    return { px, py, len: Math.hypot(tx - px, ty - py), r1, r2, side, rest,
             up: side === 'L' ? rest - K.SWING : rest + K.SWING };
  });
  const NF = FL.length;

  // ----- holes: same letter, same pair -----
  const HOLES = LEVEL.holes.map(([x, y, pair]) => ({ x, y, pair }));
  HOLES.forEach((h, i) => { h.to = HOLES.findIndex((o, j) => j !== i && o.pair === h.pair); });
  const KICK = [0.5, -0.866];
  // ----- pop bumpers: the double rings on the owner's drawing -----
  const BUMPERS = (LEVEL.bumpers || []).map(([x, y]) => ({ x, y }));

  function rng(w) {                       // mulberry32, state in the world so clones replay it
    let t = (w.rs = (w.rs + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  function create(opts) {
    const o = opts || {};
    const w = {
      rs: (o.seed >>> 0) || 1, t: 0, acc: 0,
      phase: 'ready', timer: 0, ballsLeft: K.BALLS, ballNo: 1,
      x: START[0], y: START[1], vx: 0, vy: 0,
      keyL: false, keyR: false,
      fa: new Float64Array(NF), fw: new Float64Array(NF), fn: new Uint8Array(NF),
      hole: -1, holeTo: -1, holeCool: -1,
      minY: START_Y, ax: START[0], ay: START[1], at: 0,
      events: [], bumpT: new Float64Array(BUMPERS.length).fill(-9),
      stats: { flips: 0, holes: 0, bumps: 0, nudges: 0, drains: 0, launches: 0, pockets: [] },
    };
    for (let i = 0; i < NF; i++) w.fa[i] = FL[i].rest;
    return w;
  }
  function clone(w) {
    const c = Object.assign({}, w);
    c.fa = new Float64Array(w.fa); c.fw = new Float64Array(w.fw); c.fn = new Uint8Array(w.fn);
    c.bumpT = new Float64Array(w.bumpT);
    c.events = []; c.stats = Object.assign({}, w.stats, { pockets: w.stats.pockets.slice() });
    return c;
  }
  function ev(w, e) { if (w.events.length < 32) w.events.push(e); }

  function setKeys(w, L, R) {
    if (L && !w.keyL) w.stats.flips++;
    if (R && !w.keyR) w.stats.flips++;
    if ((L && !w.keyL) || (R && !w.keyR)) ev(w, 'flip');
    w.keyL = !!L; w.keyR = !!R;
  }
  function launch(w) {
    if (w.phase !== 'ready') return false;
    const a = -Math.PI / 2 + (rng(w) - 0.5) * K.LAUNCH_SPREAD;
    const v = K.LAUNCH_V * (0.95 + rng(w) * 0.1);
    w.x = START[0]; w.y = START[1] - 2; w.vx = Math.cos(a) * v; w.vy = Math.sin(a) * v;
    w.phase = 'roll'; w.ax = w.x; w.ay = w.y; w.at = w.t;
    w.stats.launches++; ev(w, 'launch');
    return true;
  }

  function stepFlippers(w) {
    for (let i = 0; i < NF; i++) {
      const f = FL[i];
      const d = Math.hypot(w.x - f.px, w.y - f.py);
      if (w.fn[i]) { if (d > K.NEAR_OUT) w.fn[i] = 0; } else if (d < K.NEAR_IN) w.fn[i] = 1;
      const held = (f.side === 'L' ? w.keyL : w.keyR) && w.fn[i];
      const target = held ? f.up : f.rest;
      const da = target - w.fa[i];
      const rising = Math.abs(target - f.rest) > 1e-9;
      const max = (rising ? K.W_UP : K.W_DOWN) * DT;
      const s = da > max ? max : da < -max ? -max : da;
      w.fa[i] += s; w.fw[i] = s / DT;
    }
  }

  function collide(w) {
    let touched = false, hit = 0;
    const R = K.R;
    // walls
    stampN++;
    const gx0 = Math.max(0, Math.floor((w.x - R) / CELL)), gx1 = Math.min(GX - 1, Math.floor((w.x + R) / CELL));
    const gy0 = Math.max(0, Math.floor((w.y - R) / CELL)), gy1 = Math.min(GY - 1, Math.floor((w.y + R) / CELL));
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const cell = GRID[gy * GX + gx];
      for (let k = 0; k < cell.length; k++) {
        const i = cell[k];
        if (STAMP[i] === stampN) continue;
        STAMP[i] = stampN;
        let t = ((w.x - SAX[i]) * SDX[i] + (w.y - SAY[i]) * SDY[i]) / SL2[i];
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = w.x - (SAX[i] + t * SDX[i]), ey = w.y - (SAY[i] + t * SDY[i]);
        const d2 = ex * ex + ey * ey;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
        w.x += nx * (R - d); w.y += ny * (R - d);
        const vn = w.vx * nx + w.vy * ny;
        if (vn < 0) {
          const e = -vn > K.REST ? K.E_WALL : 0;
          w.vx -= (1 + e) * vn * nx; w.vy -= (1 + e) * vn * ny;
          if (-vn > hit) hit = -vn;
        }
        touched = true;
      }
    }
    // flippers
    for (let i = 0; i < NF; i++) {
      const f = FL[i];
      const dxp = w.x - f.px, dyp = w.y - f.py;
      if (dxp * dxp + dyp * dyp > (f.len + f.r1 + R + 6) ** 2) continue;
      const ca = Math.cos(w.fa[i]), sa = Math.sin(w.fa[i]);
      let t = (dxp * ca + dyp * sa) / f.len;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = f.px + ca * f.len * t, qy = f.py + sa * f.len * t;
      const rad = f.r1 + (f.r2 - f.r1) * t, lim = R + rad;
      const ex = w.x - qx, ey = w.y - qy, d2 = ex * ex + ey * ey;
      if (d2 >= lim * lim) continue;
      // ONE_WAY: a flipper only touches a ball on its top face, so a ball
      // rising from below slips past it (a test variant; see the write-up).
      if (K.ONE_WAY && t > 0.05) {
        const topx = f.side === 'L' ? sa : -sa, topy = f.side === 'L' ? -ca : ca;
        if (ex * topx + ey * topy < 0) continue;
      }
      const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
      w.x += nx * (lim - d); w.y += ny * (lim - d);
      const cx = qx + nx * rad - f.px, cy = qy + ny * rad - f.py;
      const om = w.fw[i], svx = -om * cy, svy = om * cx;
      let rvx = w.vx - svx, rvy = w.vy - svy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const e = -vn > K.REST ? K.E_FLIP : 0;
        rvx -= (1 + e) * vn * nx; rvy -= (1 + e) * vn * ny;
        w.vx = svx + rvx; w.vy = svy + rvy;
        if (-vn > hit) hit = -vn;
      }
      touched = true;
    }
    // pop bumpers: touch one and it fires the ball straight away from its centre
    for (let i = 0; i < BUMPERS.length; i++) {
      const b = BUMPERS[i], ex = w.x - b.x, ey = w.y - b.y, lim = R + K.BUMP_R;
      const d2 = ex * ex + ey * ey;
      if (d2 >= lim * lim) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
      w.x = b.x + nx * lim; w.y = b.y + ny * lim;
      const vn = w.vx * nx + w.vy * ny;
      const out = Math.max(K.BUMP_KICK, -vn * K.E_WALL);
      w.vx += (out - vn) * nx; w.vy += (out - vn) * ny;
      w.bumpT[i] = w.t; w.stats.bumps++; ev(w, 'bump');
    }
    if (touched) { const k = 1 - K.ROLL * DT; w.vx *= k; w.vy *= k; }
    if (hit > 220) ev(w, 'hit');
  }

  function stepOnce(w) {
    w.t += DT;
    stepFlippers(w);
    if (w.phase === 'roll') {
      w.vy += K.G * DT;
      const a = 1 - K.AIR * DT; w.vx *= a; w.vy *= a;
      const sp = Math.hypot(w.vx, w.vy);
      if (sp > K.VMAX) { w.vx *= K.VMAX / sp; w.vy *= K.VMAX / sp; }
      w.x += w.vx * DT; w.y += w.vy * DT;
      collide(w);
      if (w.y < w.minY) w.minY = w.y;
      // the arrow, or the chute behind it, ends the level
      const m = LEVEL.mouth, mdx = m[1][0] - m[0][0], mdy = m[1][1] - m[0][1];
      const cross = mdx * (w.y - m[0][1]) - mdy * (w.x - m[0][0]);
      if (Math.hypot(w.x - ARROW[0], w.y - ARROW[1]) < K.R + K.ARROW_R || cross < -K.R * Math.hypot(mdx, mdy)) {
        w.phase = 'won'; w.timer = 0; w.minY = Math.min(w.minY, TOP_Y); ev(w, 'win'); return;
      }
      // holes
      if (w.holeCool >= 0) {
        const h = HOLES[w.holeCool];
        if (Math.hypot(w.x - h.x, w.y - h.y) > K.HOLE_RIM + K.R) w.holeCool = -1;
      }
      for (let i = 0; i < HOLES.length; i++) {
        if (i === w.holeCool) continue;
        const h = HOLES[i];
        if (Math.hypot(w.x - h.x, w.y - h.y) < K.HOLE_IN) {
          w.phase = 'hole'; w.timer = 0; w.hole = i; w.holeTo = h.to;
          w.x = h.x; w.y = h.y; w.vx = 0; w.vy = 0; w.stats.holes++; ev(w, 'hole'); return;
        }
      }
      // the drain
      if (w.y > LEVEL.drainY) {
        w.phase = 'drain'; w.timer = 0; w.ballsLeft--; w.stats.drains++; ev(w, 'drain'); return;
      }
      // A ball that has not moved for STUCK_T is in a pocket the table should
      // not have; count it (the bots report these) and nudge it out, as a
      // player would nudge a real table. Held on a raised flipper is a cradle,
      // the player's choice, so it is left alone unless it lasts twice as long.
      if (Math.hypot(w.x - w.ax, w.y - w.ay) > K.STUCK_D) { w.ax = w.x; w.ay = w.y; w.at = w.t; }
      else if (w.t - w.at > K.STUCK_T * ((w.keyL || w.keyR) ? 2 : 1)) {
        w.stats.pockets.push([Math.round(w.x), Math.round(w.y)]);
        w.vx = (rng(w) - 0.5) * 240; w.vy = -260; w.at = w.t; w.stats.nudges++; ev(w, 'nudge');
      }
    } else if (w.phase === 'hole') {
      w.timer += DT;
      if (w.timer >= K.HOLE_HOLD / 2 && w.hole !== w.holeTo) {
        const h = HOLES[w.holeTo]; w.x = h.x; w.y = h.y; w.hole = w.holeTo; ev(w, 'holeOut');
      }
      if (w.timer >= K.HOLE_HOLD) {
        w.holeCool = w.holeTo; w.vx = KICK[0] * K.HOLE_KICK; w.vy = KICK[1] * K.HOLE_KICK;
        w.phase = 'roll'; w.ax = w.x; w.ay = w.y; w.at = w.t;
      }
    } else if (w.phase === 'drain') {
      w.timer += DT;
      if (w.timer >= K.DRAIN_WAIT) {
        if (w.ballsLeft > 0) {
          w.phase = 'ready'; w.ballNo++; w.x = START[0]; w.y = START[1]; w.vx = 0; w.vy = 0;
          w.hole = -1; w.holeCool = -1;
        } else { w.phase = 'over'; ev(w, 'over'); }
      }
    } else if (w.phase === 'won') {
      w.timer += DT;
    }
  }

  function tick(w, dt) {
    w.acc += Math.min(dt, 0.1);
    while (w.acc >= DT) { stepOnce(w); w.acc -= DT; }
  }
  function steps(w, n) { for (let i = 0; i < n; i++) stepOnce(w); }
  const progress = (y) => Math.max(0, Math.min(1, (START_Y - y) / (START_Y - TOP_Y)));

  return { K, DT, LEVEL, FL, HOLES, BUMPERS, SEG, create, clone, setKeys, launch, tick, steps, stepOnce, progress };
})();

if (typeof module === 'object' && module.exports) { module.exports = SIM; return; }

// ============================================================
// PAGE
// ============================================================
const UI = root.ZAM_UI;
const K = SIM.K;
const PARAMS = new URLSearchParams(location.search);
if (PARAMS.get('oneway') === '1') K.ONE_WAY = true;

// ---------- MODE ----------
// A zero-wide first frame must not read as a phone (see DESIGN-SYSTEM §2).
const MODE = (matchMedia('(pointer: coarse)').matches ||
              (window.innerWidth > 0 && window.innerWidth < 768)) ? 'mobile' : 'desktop';
document.body.classList.add('mode-' + MODE);

// ---------- CANVAS ----------
let LW, LH;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const gameWrap = canvas.parentElement;
canvas.style.touchAction = 'none';

function setCanvasVars() {
  if (MODE === 'mobile') { LW = window.innerWidth; LH = window.innerHeight; }
  else { LW = 760; LH = 600; }
  document.body.style.setProperty('--canvas-w', LW + 'px');
  document.body.style.setProperty('--canvas-h', LH + 'px');
}
let DPR = 1, SCALE = 1;
function resizeCanvas() {
  DPR = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  const rect = canvas.getBoundingClientRect();
  const dW = rect.width || LW, dH = rect.height || LH;
  const bW = Math.round(dW * DPR), bH = Math.round(dH * DPR);
  if (canvas.width !== bW) canvas.width = bW;
  if (canvas.height !== bH) canvas.height = bH;
  SCALE = Math.min(bW / LW, bH / LH);
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
}
function fitFullscreen() {
  if (MODE === 'mobile') {
    gameWrap.style.width = window.innerWidth + 'px';
    gameWrap.style.height = window.innerHeight + 'px';
    return;
  }
  const active = document.body.classList.contains('focus-mode');
  if (!active) { gameWrap.style.width = ''; gameWrap.style.height = ''; return; }
  const vw = window.innerWidth, vh = window.innerHeight, aspect = LW / LH;
  let cw = vw, ch = Math.round(vw / aspect);
  if (ch > vh) { ch = vh; cw = Math.round(vh * aspect); }
  gameWrap.style.width = cw + 'px'; gameWrap.style.height = ch + 'px';
}
function onResize() {
  if (MODE === 'mobile') setCanvasVars();
  fitFullscreen(); resizeCanvas(); layout(); render();
}

// ---------- AUDIO ----------
const sfx = root.ZSFX ? root.ZSFX.create({ storageKey: 'zamborin-vpinball.sound' }) : null;
function playEvents(w) {
  if (!sfx) { w.events.length = 0; return; }
  for (const e of w.events) {
    if (e === 'flip') sfx.tone(150, 0.035, 0.07, 'square');
    else if (e === 'hit') sfx.tone(240, 0.03, 0.035, 'sine');
    else if (e === 'hole') sfx.play('drop');
    else if (e === 'holeOut') sfx.play('pop');
    else if (e === 'launch') sfx.play('start');
    else if (e === 'drain') sfx.play('fail');
    else if (e === 'win') sfx.play('win');
  }
  w.events.length = 0;
}

// ---------- ANALYTICS ----------
const NOOP = { init(){}, gameStart(){}, levelStart(){}, levelComplete(){}, levelRestart(){}, hintUsed(){} };
const T = () => (root.ZAM_TRACK || NOOP);
T().init('vpinball');

// ---------- COLOURS ----------
// Chrome takes tokens (shared/tokens.css), restated here because canvas cannot
// read CSS variables. The table is game art and has its own neutral greys.
const C = {
  bgTop: '#1A2A45',      // --bg-panel (Raised)
  bgMid: '#131F36',      // --bg-card (Surface)
  bgBot: '#0E1726',      // --bg (Ground)
  card: '#131F36',       // --bg-card
  cardLine: 'rgba(255,255,255,0.12)',   // Tint 12
  scrim: 'rgba(10,16,28,',              // Scrim, alpha appended
  ink72: 'rgba(255,255,255,0.72)', ink82: 'rgba(255,255,255,0.82)',
  ink90: 'rgba(255,255,255,0.90)', ink92: 'rgba(255,255,255,0.92)',
  white: '#FFFFFF',      // --text
  accent: '#C24A39',     // --accent (CTA fill)
  accentText: '#FF6B5C', // --accent-text (rule dots)
  sun: '#FFD23F',        // --accent-2, the exit
  // game art. Measured (WCAG relative luminance): the floor against the walls
  // 3.21:1, and every piece against the floor at 3:1 or more at its darkest
  // stop: ball 3.66, a resting flipper 3.14, the hole rims 3.2, the arrow 3.87.
  wall: '#0E1726',       // the walls are the Ground token itself
  floor: '#55688E',
  flipLive: '#FFFFFF', flipLiveLow: '#E8EDF4',
  flipIdle: '#C2CCDB', flipIdleLow: '#B8C3D4',
  ballHi: '#FFFFFF', ballLo: '#C9D2DF',
  holeA: '#F9B85C', holeB: '#55D6DC',
  bumpSkirt: '#4A140E', bumpCapHi: '#FFF4DC', bumpCapLo: '#E9D3A8',   // deep red skirt 3.08:1 on the floor, cap 3.82
};

// ---------- LAYOUT ----------
const SIDE_PAD = 30;
const topBand = () => (MODE === 'mobile' ? 64 : 56);
const botBand = () => (MODE === 'mobile' ? 96 : 20);
const B = SIM.LEVEL.bounds;                 // world box: x0, y0, x1, y1
const WX0 = B[0], WW = B[2] - B[0], WY0 = B[1], WY1 = B[3];
let view = { x: 0, y: 0, w: 0, h: 0, s: 1, ox: 0 };
let camTop = WY1;                            // world y at the top of the view
let rowCy = 28, pills = [];

function layout() {
  const vx = SIDE_PAD, vy = topBand();
  const vw = Math.max(60, LW - SIDE_PAD * 2), vh = Math.max(60, LH - topBand() - botBand());
  const s = vw / WW;
  view = { x: vx, y: vy, w: vw, h: vh, s, ox: vx + (vw - WW * s) / 2 };
  rowCy = MODE === 'mobile' ? LH - 74 : topBand() / 2;
  buildTableCache();
}
const W2S = (x, y) => [view.ox + (x - WX0) * view.s, view.y + (y - camTop) * view.s];

// ---------- STATE ----------
let world = SIM.create({ seed: (Date.now() >>> 0) });
let card = 'rules';          // 'rules' | 'won' | 'over' | null
let rulesScroll = 0, firstLaunchDone = false, soundOn = sfx ? sfx.isOn() : false;
let bestThisGame = 0;

function restart() {
  world = SIM.create({ seed: (Date.now() >>> 0) });
  firstLaunchDone = false; bestThisGame = 0; heldL.clear(); heldR.clear(); keyL = keyR = false;
  camReady = false;
}

// ---------- THE TABLE, drawn once per layout ----------
let tableCache = null, tableCacheS = 0;
const floorPath = new Path2D();
for (const loop of SIM.LEVEL.walls) {
  floorPath.moveTo(loop[0][0], loop[0][1]);
  for (let i = 1; i < loop.length; i++) floorPath.lineTo(loop[i][0], loop[i][1]);
  floorPath.closePath();
}
const guidePath = new Path2D();             // the solid block behind each guide
for (const gd of SIM.LEVEL.guides) {
  guidePath.moveTo(gd[0][0], gd[0][1]);
  for (let i = 1; i < 4; i++) guidePath.lineTo(gd[i][0], gd[i][1]);
  guidePath.closePath();
}
function buildTableCache() {
  const s = view.s * SCALE;                  // device pixels per world unit
  if (tableCache && Math.abs(tableCacheS - s) < 1e-6) return;
  tableCacheS = s;
  const cw = Math.ceil(WW * s), ch = Math.ceil((WY1 - WY0) * s);
  const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
  const g = cv.getContext('2d');
  g.setTransform(s, 0, 0, s, -WX0 * s, -WY0 * s);
  // the walls, then the floor inside them
  const outer = new Path2D(); outer.rect(WX0 - 400, WY0 - 400, WW + 800, WY1 - WY0 + 800); outer.addPath(floorPath);
  g.fillStyle = C.wall; g.fill(outer, 'evenodd');
  g.fillStyle = C.floor; g.fill(floorPath, 'evenodd');
  g.fillStyle = C.wall; g.fill(guidePath);
  // walls carry depth by value, not a line: a soft shadow falls from every wall onto the floor
  g.save(); g.clip(floorPath, 'evenodd');
  g.shadowColor = 'rgba(5,9,16,0.55)'; g.shadowBlur = 12 * SCALE; g.shadowOffsetX = 2 * SCALE; g.shadowOffsetY = 4 * SCALE;
  g.fillStyle = C.wall; g.fill(outer, 'evenodd'); g.fill(guidePath);
  g.restore();
  // the exit chute glows
  const m = SIM.LEVEL.mouth;
  g.save(); g.clip(floorPath, 'evenodd');
  const cg = g.createRadialGradient(m[0][0] + 50, m[0][1] - 30, 4, m[0][0] + 50, m[0][1] - 30, 110);
  cg.addColorStop(0, 'rgba(255,210,63,0.55)'); cg.addColorStop(1, 'rgba(255,210,63,0)');
  g.fillStyle = cg; g.fillRect(m[0][0] - 80, m[0][1] - 140, 260, 240);
  g.restore();
  // holes: a dark well inside a coloured rim, the rim filled, not stroked
  for (const h of SIM.HOLES) {
    const rim = h.pair === 'A' ? C.holeA : C.holeB;
    g.fillStyle = rim; g.beginPath(); g.arc(h.x, h.y, K.HOLE_RIM, 0, Math.PI * 2); g.fill();
    const hg = g.createRadialGradient(h.x - 3, h.y - 4, 2, h.x, h.y, K.HOLE_R);
    hg.addColorStop(0, '#000000'); hg.addColorStop(1, '#1A2233');
    g.fillStyle = hg; g.beginPath(); g.arc(h.x, h.y, K.HOLE_R, 0, Math.PI * 2); g.fill();
  }
  tableCache = cv;
}

// ---------- RENDER ----------
function drawWash() {
  const bg = ctx.createRadialGradient(LW * 0.32, 0, 0, LW * 0.32, 0, LW * 1.1);
  bg.addColorStop(0, C.bgTop); bg.addColorStop(0.6, C.bgMid); bg.addColorStop(1, C.bgBot);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, LW, LH);
}
function flipperPath(f, ang) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const tx = f.px + ca * f.len, ty = f.py + sa * f.len;
  const k = Math.asin(Math.max(-1, Math.min(1, (f.r1 - f.r2) / f.len)));
  const p = new Path2D();
  p.arc(f.px, f.py, f.r1, ang + Math.PI / 2 + k, ang + Math.PI * 1.5 - k);
  p.arc(tx, ty, f.r2, ang - Math.PI / 2 - k, ang + Math.PI / 2 + k);
  p.closePath();
  return p;
}
function drawWorld(now) {
  ctx.save();
  ctx.beginPath(); ctx.rect(view.x, view.y, view.w, view.h); ctx.clip();
  // the cached table, positioned in device pixels so it lands pixel-true
  if (tableCache) {
    const [sx, sy] = W2S(WX0, WY0);
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(tableCache, Math.round(sx * SCALE), Math.round(sy * SCALE));
    ctx.restore();
  }
  ctx.save();
  ctx.translate(view.ox - WX0 * view.s, view.y - camTop * view.s);
  ctx.scale(view.s, view.s);
  // the exit arrow, with a thin bright core and a tight feather
  const A = SIM.LEVEL.arrowTri, pulse = 0.75 + 0.25 * Math.sin(now / 260);
  ctx.save();
  ctx.shadowColor = 'rgba(255,210,63,' + (0.8 * pulse).toFixed(2) + ')'; ctx.shadowBlur = 10 * SCALE;
  ctx.fillStyle = C.sun; ctx.beginPath(); ctx.moveTo(A[0][0], A[0][1]); ctx.lineTo(A[1][0], A[1][1]); ctx.lineTo(A[2][0], A[2][1]); ctx.closePath(); ctx.fill();
  ctx.restore();
  // pop bumpers: a cream cap lit from the top left over a dark skirt, flashing
  // bright for a moment when they fire (no outline: the edge is the skirt's value)
  for (let i = 0; i < SIM.BUMPERS.length; i++) {
    const b = SIM.BUMPERS[i], flash = Math.max(0, 1 - (world.t - world.bumpT[i]) / 0.18);
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6 * SCALE; ctx.shadowOffsetY = 3 * SCALE;
    ctx.fillStyle = C.bumpSkirt; ctx.beginPath(); ctx.arc(b.x, b.y, K.HOLE_RIM, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    const cg = ctx.createRadialGradient(b.x - 6, b.y - 7, 2, b.x, b.y, K.HOLE_R + 2);
    cg.addColorStop(0, flash > 0 ? '#FFFFFF' : C.bumpCapHi); cg.addColorStop(1, flash > 0 ? C.bumpCapHi : C.bumpCapLo);
    ctx.save();
    if (flash > 0) { ctx.shadowColor = 'rgba(255,210,63,' + (0.9 * flash).toFixed(2) + ')'; ctx.shadowBlur = 14 * SCALE; }
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(b.x, b.y, K.HOLE_R + 2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  // flippers: the live ones bright, the rest dim; a light band along the top
  for (let i = 0; i < SIM.FL.length; i++) {
    const f = SIM.FL[i], live = !!world.fn[i];
    const p = flipperPath(f, world.fa[i]);
    const g = ctx.createLinearGradient(f.px, f.py - f.r1, f.px, f.py + f.r1 + 10);
    g.addColorStop(0, live ? C.flipLive : C.flipIdle); g.addColorStop(1, live ? C.flipLiveLow : C.flipIdleLow);
    ctx.save();
    if (live) { ctx.shadowColor = 'rgba(255,255,255,0.75)'; ctx.shadowBlur = 7 * SCALE; }
    else { ctx.shadowColor = 'rgba(0,0,0,0.45)'; ctx.shadowBlur = 5 * SCALE; ctx.shadowOffsetY = 2 * SCALE; }
    ctx.fillStyle = g; ctx.fill(p);
    ctx.restore();
  }
  // the ball
  const w = world;
  let bx = w.x, by = w.y, br = K.R;
  if (w.phase === 'hole') br = K.R * (0.55 + 0.45 * Math.abs(1 - 2 * Math.min(1, w.timer / K.HOLE_HOLD)));
  if (w.phase !== 'drain' && w.phase !== 'over') {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6 * SCALE; ctx.shadowOffsetX = 2 * SCALE; ctx.shadowOffsetY = 3 * SCALE;
    const bg = ctx.createRadialGradient(bx - br * 0.4, by - br * 0.45, br * 0.1, bx, by, br);
    bg.addColorStop(0, C.ballHi); bg.addColorStop(1, C.ballLo);
    ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  ctx.restore();
  // the launch prompt, under the ball
  if (w.phase === 'ready' && !card) {
    const [sx, sy] = W2S(w.x, w.y - 64);
    const msg = MODE === 'mobile' ? 'Tap to launch' : 'Press Z or / to launch';
    ctx.font = '600 16px Inter, sans-serif';
    const tw = ctx.measureText(msg).width + 28;
    const cx = Math.max(view.x + tw / 2, Math.min(view.x + view.w - tw / 2, sx));
    ctx.fillStyle = C.card; UI.roundRectPath(ctx, cx - tw / 2, sy - 18, tw, 36, 18); ctx.fill();
    ctx.fillStyle = C.ink92; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(msg, cx, sy + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }
  ctx.restore();
}

function drawSpeaker(cx, cy, on) {
  ctx.save(); ctx.fillStyle = C.ink92; ctx.strokeStyle = C.ink92; ctx.lineWidth = 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx - 9, cy - 4); ctx.lineTo(cx - 5, cy - 4); ctx.lineTo(cx, cy - 9);
  ctx.lineTo(cx, cy + 9); ctx.lineTo(cx - 5, cy + 4); ctx.lineTo(cx - 9, cy + 4); ctx.closePath(); ctx.fill();
  if (on) {
    ctx.beginPath(); ctx.arc(cx + 1, cy, 6, -0.9, 0.9); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + 1, cy, 10, -0.9, 0.9); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(cx + 4, cy - 4); ctx.lineTo(cx + 11, cy + 4); ctx.moveTo(cx + 11, cy - 4); ctx.lineTo(cx + 4, cy + 4); ctx.stroke();
  }
  ctx.restore();
}
function drawHud() {
  // the control row: sound, Restart, Rules (DESIGN-SYSTEM §4.2 order)
  const items = [{ id: 'sound', w: UI.PILL.iconW }, { id: 'restart', label: 'Restart' }, { id: 'rules', label: 'Rules' }];
  for (const it of items) if (!it.w) it.w = UI.pillWidth(ctx, it.label);
  const rowW = items.reduce((a, it) => a + it.w, 0) + UI.PILL.gap * (items.length - 1);
  let x = MODE === 'mobile' ? Math.round((LW - rowW) / 2) : SIDE_PAD;
  pills = [];
  for (const it of items) {
    const box = UI.drawPill(ctx, it.label || '', x + it.w / 2, rowCy, { w: it.w });
    if (it.id === 'sound') drawSpeaker(x + it.w / 2, rowCy, soundOn);
    pills.push(Object.assign({ id: it.id }, box)); x += it.w + UI.PILL.gap;
  }
  // the read-out: one right-aligned line in the top band, shrunk into the room the row leaves
  const w = world;
  const parts = ['Ball ' + Math.min(w.ballNo, K.BALLS) + ' of ' + K.BALLS, Math.round(SIM.progress(w.minY) * 100) + '% up'];
  if (K.ONE_WAY) parts.push('one-way');
  const text = parts.join('   ·   ');
  const cy = topBand() / 2;
  let hs = Math.max(0.66, Math.min(1, LW / 620));
  ctx.font = '600 ' + (16 * hs).toFixed(1) + 'px Inter, sans-serif';
  const room = MODE === 'mobile' ? LW - SIDE_PAD * 2 : LW - SIDE_PAD - (SIDE_PAD + rowW) - 20;
  const tw = ctx.measureText(text).width;
  if (tw > room) { hs = Math.max(0.66, hs * room / tw); ctx.font = '600 ' + (16 * hs).toFixed(1) + 'px Inter, sans-serif'; }
  ctx.fillStyle = C.ink72; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.fillText(text, LW - SIDE_PAD, cy + 1);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
}

// ---------- CARDS (DESIGN-SYSTEM §5) ----------
function rulesCopy() {
  return [
    MODE === 'mobile'
      ? 'Tap the left half of the screen to flip the left flippers, the right half for the right ones.'
      : 'Z flips the left flippers and / flips the right ones.',
    'Only the bright flippers, the ones near the ball, move.',
    'The table slopes down, so the ball always rolls back. Keep it going up.',
    'Hit the yellow arrow at the top to finish.',
    'A ball that falls out at the bottom is gone. You have three.',
    'The round bumpers kick the ball away the moment it touches them.',
  ];
}
function wrap(text, width, font) {
  ctx.font = font;
  const words = text.split(' '), lines = []; let line = '';
  for (const wd of words) {
    const t = line ? line + ' ' + wd : wd;
    if (ctx.measureText(t).width > width && line) { lines.push(line); line = wd; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}
function cardLayout(kind) {
  const pw = Math.min(LW - 56, 470), ph = Math.min(LH - 20, 420);
  const px = (LW - pw) / 2, py = Math.max(10, (LH - ph) / 2);
  const HEAD = 154, FOOT = 98;
  const bodyH = ph - HEAD - FOOT;
  let rows = [], contentH = 0;
  if (kind === 'rules') {
    for (const r of rulesCopy()) {
      const lines = wrap(r, pw - 100, '500 16px Inter, sans-serif');
      rows.push({ lines, y: contentH }); contentH += lines.length * 22 + 13;
    }
    contentH -= 13;
  }
  return { pw, ph, px, py, HEAD, FOOT, bodyH, rows, contentH, scrollMax: Math.max(0, contentH - bodyH) };
}
function rulesFit() {
  const L = cardLayout('rules');
  const inFrame = L.py >= 0 && L.py + L.ph <= LH && L.px >= 0 && L.px + L.pw <= LW;
  const sum = L.HEAD + L.bodyH + L.FOOT;
  return { fits: inFrame && sum === L.ph && L.bodyH > 0, cardH: L.ph, frameH: LH, viewportH: L.bodyH,
           contentH: L.contentH, scrollMax: L.scrollMax, overlapPx: Math.max(0, sum - L.ph) };
}
let ctaBox = null, cardBox = null;
function drawCard() {
  if (!card) { ctaBox = cardBox = null; return; }
  const L = cardLayout(card);
  ctx.fillStyle = C.scrim + (card === 'rules' ? '0.88' : '0.82') + ')'; ctx.fillRect(0, 0, LW, LH);
  ctx.fillStyle = C.card; UI.roundRectPath(ctx, L.px, L.py, L.pw, L.ph, 22); ctx.fill();
  ctx.strokeStyle = C.cardLine; ctx.lineWidth = 1; UI.roundRectPath(ctx, L.px + 0.5, L.py + 0.5, L.pw - 1, L.ph - 1, 22); ctx.stroke();
  const w = world;
  const title = card === 'rules' ? 'How to play' : card === 'won' ? 'You made it' : 'Out of balls';
  const sub = card === 'rules' ? 'Flip the ball up the table to the arrow at the top.'
    : card === 'won' ? 'Top reached on ball ' + Math.min(w.ballNo, K.BALLS) + ' of ' + K.BALLS + ', in ' + fmtTime(w.t) + '.'
    : 'You got ' + Math.round(SIM.progress(bestThisGame) * 100) + '% of the way up.';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.white; ctx.font = '800 40px Inter, sans-serif';
  ctx.fillText(title, L.px + L.pw / 2, L.py + 34 + 32);
  ctx.fillStyle = C.ink82;
  const subLines = wrap(sub, L.pw - 56, '600 17px Inter, sans-serif').slice(0, 2);
  ctx.font = '600 17px Inter, sans-serif';
  subLines.forEach((ln, i) => ctx.fillText(ln, L.px + L.pw / 2, L.py + 34 + 54 + 18 + i * 24));
  ctx.textAlign = 'left';
  if (card === 'rules') {
    const by = L.py + L.HEAD;
    rulesScroll = Math.max(0, Math.min(L.scrollMax, rulesScroll));
    ctx.save(); ctx.beginPath(); ctx.rect(L.px, by, L.pw, L.bodyH); ctx.clip();
    L.rows.forEach((r, i) => {
      const y = by + r.y - rulesScroll;
      ctx.fillStyle = C.accentText; ctx.beginPath(); ctx.arc(L.px + 43, y + 11, 12, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = C.bgBot; ctx.font = '800 14px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), L.px + 43, y + 12);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.ink90; ctx.font = '500 16px Inter, sans-serif';
      r.lines.forEach((ln, k) => ctx.fillText(ln, L.px + 66, y + 11 + k * 22));
    });
    ctx.restore();
    // a 20px fade marks more above or below
    if (rulesScroll > 0) fade(L.px, by, L.pw, 20, true);
    if (rulesScroll < L.scrollMax) fade(L.px, by + L.bodyH - 20, L.pw, 20, false);
  }
  ctx.textBaseline = 'top';
  const label = card === 'rules' ? 'PLAY' : card === 'won' ? 'PLAY AGAIN' : 'TRY AGAIN';
  ctaBox = UI.drawCTA(ctx, label, L.px + L.pw / 2, L.py + L.ph - 32 - UI.CTA.h / 2, C.accent);
  cardBox = { x: L.px, y: L.py, w: L.pw, h: L.ph, bodyY: L.py + L.HEAD, bodyH: L.bodyH };
}
function fade(x, y, w, h, top) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(top ? 0 : 1, 'rgba(19,31,54,1)'); g.addColorStop(top ? 1 : 0, 'rgba(19,31,54,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
const fmtTime = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

function render(now) {
  now = now || performance.now();
  drawWash();
  drawWorld(now);
  drawHud();
  drawCard();
}

// ---------- INPUT ----------
let keyL = false, keyR = false;
const heldL = new Set(), heldR = new Set();   // pointer ids holding each side
function applyKeys() {
  const L = keyL || heldL.size > 0, R = keyR || heldR.size > 0;
  if (sfx && (L || R)) sfx.ensureAudio();
  if (card) { SIM.setKeys(world, false, false); return; }
  if (world.phase === 'ready' && ((L && !world.keyL) || (R && !world.keyR))) {
    SIM.launch(world);
    if (!firstLaunchDone) { firstLaunchDone = true; T().gameStart(); T().levelStart(1); }
  }
  SIM.setKeys(world, L, R);
}
const LEFT_KEYS = new Set(['KeyZ', 'ShiftLeft', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['Slash', 'ShiftRight', 'ArrowRight']);
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (card && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); closeCard(); return; }
  if (LEFT_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) { keyL = true; applyKeys(); } }
  else if (RIGHT_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) { keyR = true; applyKeys(); } }
  else if (e.code === 'Space') { e.preventDefault(); if (world.phase === 'ready' && !card) { SIM.launch(world); if (!firstLaunchDone) { firstLaunchDone = true; T().gameStart(); T().levelStart(1); } } }
});
window.addEventListener('keyup', (e) => {
  if (LEFT_KEYS.has(e.code)) { keyL = false; applyKeys(); }
  else if (RIGHT_KEYS.has(e.code)) { keyR = false; applyKeys(); }
});
function releaseAll() { keyL = keyR = false; heldL.clear(); heldR.clear(); applyKeys(); }
window.addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  return [(e.clientX - rect.left) * (LW / rect.width), (e.clientY - rect.top) * (LH / rect.height)];
}
const inBox = (b, x, y) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
let drag = null, pillDown = null;
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (sfx) sfx.ensureAudio();
  const [x, y] = toLogical(e);
  if (card) {
    if (inBox(ctaBox, x, y)) { pillDown = 'cta'; return; }
    if (cardBox && card === 'rules' && x >= cardBox.x && x <= cardBox.x + cardBox.w && y >= cardBox.bodyY && y <= cardBox.bodyY + cardBox.bodyH) {
      drag = { id: e.pointerId, y, s: rulesScroll }; canvas.setPointerCapture(e.pointerId);
    }
    return;
  }
  for (const p of pills) if (inBox(p, x, y)) { pillDown = p.id; return; }
  (x < LW / 2 ? heldL : heldR).add(e.pointerId);
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  applyKeys();
});
canvas.addEventListener('pointermove', (e) => {
  if (drag && e.pointerId === drag.id) { const [, y] = toLogical(e); rulesScroll = drag.s - (y - drag.y); }
});
function pointerEnd(e) {
  const [x, y] = toLogical(e);
  if (drag && e.pointerId === drag.id) drag = null;
  if (pillDown) {
    const id = pillDown; pillDown = null;
    if (id === 'cta') { if (inBox(ctaBox, x, y)) closeCard(); }
    else { const p = pills.find((q) => q.id === id); if (p && inBox(p, x, y)) pressPill(id); }
  }
  const had = heldL.delete(e.pointerId) | heldR.delete(e.pointerId);
  if (had) applyKeys();
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('wheel', (e) => { if (card === 'rules') { e.preventDefault(); rulesScroll += e.deltaY; } }, { passive: false });

function pressPill(id) {
  if (id === 'sound') { soundOn = !soundOn; if (sfx) sfx.setOn(soundOn); }
  else if (id === 'restart') { T().levelRestart(1); restart(); }
  else if (id === 'rules') { card = 'rules'; rulesScroll = 0; releaseAll(); }
}
function closeCard() {
  if (card === 'won' || card === 'over') restart();
  card = null; releaseAll();
}

// ---------- LOOP ----------
let last = performance.now(), camReady = false;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!card) {
    const before = world.phase;
    SIM.tick(world, dt);
    bestThisGame = Math.min(bestThisGame || world.minY, world.minY);
    if (world.phase === 'won' && before !== 'won') { T().levelComplete(1); }
    if (world.phase === 'won' && world.timer > 0.9) card = 'won';
    if (world.phase === 'over') card = 'over';
    playEvents(world);
  }
  // the camera follows the ball, keeping more of the table above it than below
  const vhW = view.h / view.s, follow = MODE === 'mobile' ? 0.58 : 0.6;
  let target = world.y - vhW * follow;
  target = vhW >= WY1 - WY0 ? WY0 - (vhW - (WY1 - WY0)) / 2 : Math.max(WY0, Math.min(WY1 - vhW, target));
  if (!camReady) { camTop = target; camReady = true; }
  camTop += (target - camTop) * (1 - Math.exp(-dt * 9));
  render(now);
  requestAnimationFrame(frame);
}

// ---------- HARNESS ----------
root.__vp = { SIM, get world() { return world; }, rulesFit, get card() { return card; },
  closeCard, view: () => Object.assign({}, view, { camTop, LW, LH, MODE }) };

// ---------- BOOT ----------
setCanvasVars();
resizeCanvas();
fitFullscreen();
resizeCanvas();
layout();
camTop = WY1;
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 100));
window.addEventListener('splash-done', () => render());
window.addEventListener('load', onResize);
window.visualViewport?.addEventListener('resize', onResize);
setTimeout(onResize, 0);
setTimeout(onResize, 300);
requestAnimationFrame(frame);
})(typeof self !== 'undefined' ? self : this);
