/* ============================================================
   Pinball Climb · level 1, the launch pad · GREY BOX · A Zamborin Game

   The approved design (v13, 2026-11-23): one full pinball table per level,
   built on the logic of Microsoft's Space Cadet. A fuel tank that drains and
   cancels missions; missions picked at three flags and accepted on the launch
   ramp; award ladders on timers; a repeat-shot ladder up the orbit; altitude
   lamps that light the dock, and the dock loop that ends the level.

   This file is a grey box: flat shapes, coloured by system, every rule
   running, to find out whether there is real pinball challenge in it.
     SIM   the table, the physics and the rules, no DOM. It loads in Node, so
           tools/vpinball/climb-bots.js plays exactly what a person plays.
     PAGE  the canvas, the camera, the controls and the cards.
   The physics core (a 480 Hz ball against segments in a grid, flippers that
   are live only near the ball, a stuck-ball nudge) comes from vpinball/play.js,
   retuned for a 30-unit ball, with accelerating flippers and raised rails.
   ============================================================ */
(function (root) {
'use strict';

// ============================================================
// SIM
// ============================================================
const SIM = (function () {
  const K = {
    HZ: 480,              // physics steps a second
    G: 900,               // the table's slope, units/s^2 (the table is 600 x 1100, the ball 30)
    R: 15,                // ball radius
    E_WALL: 0.42,         // bounce off a wall
    E_RUBBER: 0.62,       // posts, sling edges and standups are rubber
    E_FLIP: 0.22,         // bounce off a flipper
    REST: 50,             // below this closing speed a contact does not bounce
    ROLL: 0.35,           // rolling drag while touching something, per second
    AIR: 0.04,            // drag in the air, per second
    VMAX: 3000,
    SWING: 54 * Math.PI / 180,   // flipper travel: raised tips leave just over a ball's width between them
    W_UP: 30,             // flipper top speed going up, rad/s
    ACC_UP: 1400,         // and how fast it gets there, rad/s^2 (about 21 ms)
    W_DOWN: 16,           // falling back
    NEAR_IN: 430,         // a flipper is live when its pivot is this close to the ball
    NEAR_OUT: 480,        // and stays live until the ball is this far away
    BUMP_KICK: 640, THRUST_KICK: 820, SLING_KICK: 540, SLING_MIN: 70,
    KICKBACK_V: 1500,
    RAIL_FRIC: 110,       // rolling loss on a raised rail, units/s^2
    PLUNGE_V: 1640,       // full plunge speed
    PULL_T: 1.5,          // seconds to pull the plunger all the way
    BALLS: 3, DRAIN_WAIT: 1.2, DOCK_WAIT: 2.6,
    STUCK_T: 4, STUCK_D: 3,
    // rules
    FUEL_STEP: 15, BUMP_DECAY: 60, THRUST_DECAY: 60, BADGE_DECAY: 30, BOOST_TIME: 60,
    ORBIT_DECAY: 60, GUARD_TIME: 60, EB_TIME: 55, SAVE_TIME: 8, REFLEX: 5,
    WORM_HOLD: 0.6, STATION_HOLD: 0.8,
  };
  const DT = 1 / K.HZ;

  // ---------- geometry helpers ----------
  function cat(pts, n) {                      // Catmull-Rom through the points, as plan.py draws them
    const p = [pts[0]].concat(pts, [pts[pts.length - 1]]), out = [];
    for (let i = 1; i < p.length - 2; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1], d = p[i + 2];
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t;
        out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + d[j]) * t3)));
      }
    }
    out.push(p[p.length - 2]);
    return out;
  }
  function resample(poly, step) {
    const out = [poly[0]]; let carry = 0;
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1], b = poly[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      let t = step - carry;
      while (t <= L) { out.push([a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]); t += step; }
      carry = L - (t - step);
    }
    const last = poly[poly.length - 1], q = out[out.length - 1];
    if (Math.hypot(last[0] - q[0], last[1] - q[1]) > step * 0.3) out.push(last); else out[out.length - 1] = last;
    return out;
  }
  function tangentAt(poly, i) {
    const a = poly[Math.max(0, i - 1)], b = poly[Math.min(poly.length - 1, i + 1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  }
  // offset a polyline sideways; +d is to the LEFT of travel on screen (y down)
  function offset(poly, d) {
    let acc = 0;
    return poly.map((p, i) => {
      if (i) acc += Math.hypot(p[0] - poly[i - 1][0], p[1] - poly[i - 1][1]);
      const t = tangentAt(poly, i), dd = typeof d === 'function' ? d(acc) : d;
      return [p[0] + t[1] * dd, p[1] - t[0] * dd];
    });
  }
  function quad(p0, c, p1, n) {
    const out = [];
    for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; out.push([u * u * p0[0] + 2 * u * t * c[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * c[1] + t * t * p1[1]]); }
    return out;
  }
  function arc(cx, cy, r, a0, a1, n) {
    const out = [];
    for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return out;
  }
  const mirror = (pts) => pts.map((p) => [600 - p[0], p[1]]);
  function along(poly, dist) {             // the point a distance along a polyline, with its tangent
    let acc = 0;
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1], b = poly[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + L >= dist) { const u = (dist - acc) / L; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, (b[0] - a[0]) / L, (b[1] - a[1]) / L]; }
      acc += L;
    }
    const n = poly.length, a = poly[n - 2], b = poly[n - 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [b[0], b[1], (b[0] - a[0]) / L, (b[1] - a[1]) / L];
  }

  // ============================================================
  // THE TABLE: level 1, the launch pad. Units: 600 wide, 1100 tall, y down.
  // Positions start from plan.py (look-test v13) and were moved where the
  // shot map said a shot could not be made. Every part keeps its job.
  // ============================================================
  const SEG = [];      // [ax, ay, bx, by, kind, id, rad]
  const CIRC = [];     // [x, y, r, kind, id]
  const W_ = 0, SLING = 1, STAND = 2, DROP = 3;
  const POST = 0, BUMPER = 1, THRUSTER = 2, GUARD = 3;
  const DRAW = { walls: [], lanes: [], posts: [] };   // what the page draws
  function wall(poly, kind, id, rad, draw) {
    for (let i = 1; i < poly.length; i++) SEG.push([poly[i - 1][0], poly[i - 1][1], poly[i][0], poly[i][1], kind || W_, id == null ? -1 : id, rad || 0]);
    if (draw !== false && !kind) DRAW.walls.push({ pts: poly, w: draw || 5 });
  }
  function post(x, y, r) { CIRC.push([x, y, r, POST, -1]); DRAW.posts.push([x, y, r]); }

  // --- the outer wall, with the plunger tube beyond x = 560 ---
  const OUTER = [[40, 1110], [40, 150]].concat(quad([40, 150], [40, 30], [160, 30], 12).slice(1),
    [[440, 30]], quad([440, 30], [560, 30], [560, 150], 12).slice(1), [[560, 1110]]);
  wall(OUTER, 0, -1, 0, 7);

  // --- the shelf: inlanes, outlanes, slingshots, flippers ---
  const GUIDE_L = [[88, 906], [88, 966], [193, 1013]];
  const SLING_L = [[140, 878], [140, 946], [184, 966]];
  const GUIDES = [GUIDE_L, mirror(GUIDE_L)], SLINGS = [SLING_L, mirror(SLING_L)];
  GUIDES.forEach((g) => { wall(g, 0, -1, 0, 4); post(g[0][0], g[0][1], 5); });
  SLINGS.forEach((s, side) => {
    // the long face kicks; the other two edges are plain rubber
    const [a, b, c] = s;
    SEG.push([a[0], a[1], c[0], c[1], SLING, side, 2]);
    SEG.push([a[0], a[1], b[0], b[1], W_, -1, 2]); SEG.push([b[0], b[1], c[0], c[1], W_, -1, 2]);
  });
  const FLIPPERS = [[198, 1040, 267.6, 1087, 16, 7, 'L'], [402, 1040, 332.4, 1087, 16, 7, 'R']];
  CIRC.push([300, 1090, 6, GUARD, -1]);                       // the pad guard post (orbit satellite 3)

  // --- the fuel line: a physical lane up the left wall, under the launch ramp ---
  const FUEL_C = resample(cat([[114, 772], [86, 722], [68, 640], [64, 540], [64, 440], [68, 370], [84, 300], [120, 266], [176, 255], [216, 257]], 10), 6);
  const FUEL_HW = 21;
  const flare = (s) => FUEL_HW + 9 * Math.max(0, 1 - s / 70);   // the mouth opens wider, like a real lane entrance
  const FUEL_LW = offset(FUEL_C, flare), FUEL_RW = offset(FUEL_C, (s) => -flare(s));
  wall(FUEL_LW, 0, -1, 0, 5); wall(FUEL_RW, 0, -1, 0, 5);
  wall([FUEL_LW[0], [40, FUEL_LW[0][1] + 30]], 0, -1, 0, 5);   // close the gap to the outer wall
  post(FUEL_RW[0][0], FUEL_RW[0][1], 4);
  const VALVES = [0, 1, 2, 3, 4, 5].map((k) => along(FUEL_C, 34 + 60 * k).slice(0, 2));

  // --- the upper deck: walled, reached only by the launch ramp ---
  // square at the top left: the first beacon lane's left side is the deck wall, so no slot is left beside it
  const DECK = [[60, 242], [60, 120], [92, 100], [92, 44], [240, 44], [258, 140], [246, 214], [60, 242]];
  wall(DECK, 0, -1, 0, 5);
  const BEACON_X = [112, 152, 192];
  [132, 172, 212].forEach((x) => { wall([[x, 56], [x, 100]], 0, -1, 3, 3); });   // the deck's own curved wall is the first lane's left side
  const THRUSTERS = [[104, 168], [172, 176], [214, 118]];
  THRUSTERS.forEach(([x, y], i) => CIRC.push([x, y, 15, THRUSTER, i]));
  const DECK_HOLE = [77, 224], DECK_LAND = [140, 204];

  // --- comms lanes over the meteor bumpers ---
  [280, 320, 360, 400].forEach((x) => wall([[x, x === 280 ? 80 : 70], [x, 126]], 0, -1, 3, 3));   // the first guide starts under the cover
  wall([[244, 58], [284, 74]], 0, -1, 0, 4);                  // a cover from the deck over the first guide's top, so nothing wedges or balances there
  const LANE_X = [300, 340, 380], LANE_Y = 98;
  const BUMPERS = [[287, 204], [393, 192], [353, 270]];   // off the lane centres, so no lane feeds a bumper dead centre
  BUMPERS.forEach(([x, y], i) => CIRC.push([x, y, 27, BUMPER, i]));

  // --- the orbit: a physical lane up the right side, a spinner at its mouth, the station at its end ---
  const ORBIT_C = resample(cat([[494, 700], [516, 654], [532, 590], [538, 480], [538, 370], [528, 312], [504, 284]], 10), 6);
  const ORBIT_HW = 22;
  const ORBIT_IN = offset(ORBIT_C, ORBIT_HW), ORBIT_OUT = offset(ORBIT_C, -ORBIT_HW);
  {
    const e = ORBIT_C[ORBIT_C.length - 1], t = tangentAt(ORBIT_C, ORBIT_C.length - 1);
    const a0 = Math.atan2(ORBIT_OUT[ORBIT_OUT.length - 1][1] - e[1], ORBIT_OUT[ORBIT_OUT.length - 1][0] - e[0]);
    const cap = arc(e[0], e[1], ORBIT_HW, a0, a0 - Math.PI, 10);
    void t;
    wall(ORBIT_OUT.concat(cap.slice(1)).concat(ORBIT_IN.slice().reverse()), 0, -1, 0, 5);
    const ob = ORBIT_OUT[0];
    wall([ob, [560, ob[1] + 18]], 0, -1, 0, 5);               // below the mouth, back to the side wall
    post(ORBIT_IN[0][0], ORBIT_IN[0][1], 4);
    wall([[560, 236], [e[0] + 6, e[1] - 30]], 0, -1, 0, 5);    // a roof over the station, so nothing lodges behind it
  }
  const STATION = ORBIT_C[ORBIT_C.length - 1];
  const SPIN_AT = along(ORBIT_C, 46);
  const SPINNER = [[SPIN_AT[0] + SPIN_AT[3] * ORBIT_HW, SPIN_AT[1] - SPIN_AT[2] * ORBIT_HW], [SPIN_AT[0] - SPIN_AT[3] * ORBIT_HW, SPIN_AT[1] + SPIN_AT[2] * ORBIT_HW]];
  const SATS = [0, 1, 2, 3, 4].map((k) => { const p = along(ORBIT_C, 110 + 82 * k); return [p[0], p[1]]; });

  // --- drop target banks and standup targets: capsules [cx, cy, dirx, diry, half] ---
  function bank(centres, dir, half) { const L = Math.hypot(dir[0], dir[1]); return centres.map(([x, y]) => [x, y, dir[0] / L, dir[1] / L, half]); }
  const FLAGS = bank([[207, 520], [193, 547], [179, 574]], [14, -27], 13);       // top, middle, bottom
  const BADGES = bank([[334, 400], [358, 405], [382, 410]], [24, 5], 11);   // a slight slope, so a ball cannot rest on the back
  const BOOSTER = bank([[442, 436], [456, 466], [470, 496]], [28, 60], 13);   // more than a ball's width from the badges and the orbit wall
  const TRUCK = bank([[192, 318], [201, 344], [210, 370]], [10, 28], 12);
  const SHIELDS = [bank([[45, 842], [45, 872], [45, 902]], [0, 1], 10), bank([[555, 842], [555, 872], [555, 902]], [0, 1], 10)];
  const DROPS = [].concat(FLAGS, BADGES, BOOSTER);              // ids 0-2 flags, 3-5 badges, 6-8 booster
  const STANDS = [].concat(TRUCK, SHIELDS[0], SHIELDS[1]);      // ids 0-2 truck, 3-5 left shields, 6-8 right shields
  // the face that counts: a target hit from behind only bounces the ball
  const FRONT = (b, fx, fy) => b.forEach((t) => t.push(fx, fy));
  FRONT(FLAGS, 0.894, 0.447); FRONT(BADGES, -0.204, 0.979); FRONT(BOOSTER, -0.906, 0.423); FRONT(TRUCK, 0.94, -0.34);
  FRONT(SHIELDS[0], 1, 0); FRONT(SHIELDS[1], -1, 0);
  DROPS.forEach(([x, y, dx, dy, h], i) => SEG.push([x - dx * h, y - dy * h, x + dx * h, y + dy * h, DROP, i, 5]));

  STANDS.forEach(([x, y, dx, dy, h], i) => SEG.push([x - dx * h, y - dy * h, x + dx * h, y + dy * h, STAND, i, 4]));

  // ---------- RAISED RAILS ----------
  // A ramp, the loop, the launch tube and the bonus chute are raised. On one,
  // the ball is a bead on a wire: it moves along the path under the table's
  // slope plus the rail's own climb, loses a little to rolling, and is
  // released at the far end with a set velocity. Too slow and it stops, rolls
  // back and comes out of the mouth it went in by.
  const RAILS = [];
  function rail(def) {
    const P = resample(def.smooth === false ? def.pts : cat(def.pts, 12), 3);
    const n = P.length, X = new Float64Array(n), Y = new Float64Array(n), S = new Float64Array(n), H = new Float64Array(n);
    for (let i = 0; i < n; i++) { X[i] = P[i][0]; Y[i] = P[i][1]; if (i) S[i] = S[i - 1] + Math.hypot(X[i] - X[i - 1], Y[i] - Y[i - 1]); }
    const L = S[n - 1];
    const lerp = (tab, u) => { for (let k = 1; k < tab.length; k++) if (u <= tab[k][0]) { const a = tab[k - 1], b = tab[k]; return a[1] + (b[1] - a[1]) * (u - a[0]) / (b[0] - a[0] || 1); } return tab[tab.length - 1][1]; };
    for (let i = 0; i < n; i++) {
      const u = S[i] / L;
      H[i] = def.prof ? def.H0 + lerp(def.prof, u) : (def.H0 || 0) + (Y[0] - Y[i]) + (def.lift ? lerp(def.lift, u) : 0);
    }
    const r = Object.assign({ id: RAILS.length, n, X, Y, S, H, L, pts: P }, def);
    r.t0 = tangentAt(P, 0); r.t1 = tangentAt(P, n - 1);
    r.elev = (u) => (def.look ? lerp(def.look, u) : 1);       // how high it is drawn
    if (def.mouth) {
      const hw = def.mouth, nx = r.t0[1], ny = -r.t0[0];
      r.gate = [[X[0] + nx * hw, Y[0] + ny * hw], [X[0] - nx * hw, Y[0] - ny * hw]];
      // the entrance flap's side rails: a ball that misses the mouth hits these
      for (const g of r.gate) {
        const back = [g[0] + r.t0[0] * (def.side || 40), g[1] + r.t0[1] * (def.side || 40)];
        wall([g, back], 0, -1, 0, false);
        post(g[0], g[1], 4);
      }
    }
    RAILS.push(r);
    return r;
  }
  const TUBE = rail({ name: 'tube', pts: [[578, 1062], [578, 700], [578, 250], [573, 160], [550, 96], [504, 60], [452, 48]], look: [[0, 0.4], [1, 0.4]] });
  const RAMP = rail({ name: 'ramp', mouth: 32, side: 44, pts: [[172, 690], [158, 616], [140, 530], [122, 440], [112, 352], [116, 290], [128, 240], [140, 206]],
    lift: [[0, 0], [0.16, 90], [0.5, 150], [1, 160]], look: [[0, 0], [0.12, 0.7], [0.3, 1], [1, 1]] });
  const LOOP_X = 430, LOOP_CY = 600, LOOP_R = 34;
  const LOOP = rail({ name: 'loop', mouth: 28, side: 36, smooth: false,
    pts: resample([[LOOP_X, 706], [LOOP_X, LOOP_CY]], 4).concat(arc(LOOP_X - LOOP_R, LOOP_CY, LOOP_R, 0, -2 * Math.PI, 40).slice(1)),
    H0: 0, prof: [[0, 0], [1, 300]], look: [[0, 0], [0.25, 0.8], [0.5, 1], [1, 1]] });
  const DOCK_P = [512, 118];
  const DOCKR = rail({ name: 'dock', pts: [[LOOP_X, LOOP_CY], [438, 540], [456, 440], [476, 340], [494, 250], [506, 180], DOCK_P],
    H0: 300, lift: [[0, 0], [1, 20]], look: [[0, 1], [1, 1]] });
  const LOOPRET = rail({ name: 'loopret', pts: [[LOOP_X, LOOP_CY], [434, 562], [452, 544], [470, 562], [478, 660], [484, 760], [484, 860], [480, 916]],
    H0: 300, prof: [[0, 0], [1, -320]], look: [[0, 1], [0.8, 0.8], [1, 0.2]] });
  const CHUTE = rail({ name: 'chute', pts: [DECK_HOLE, [52, 300], [48, 460], [48, 640], [52, 800], [68, 872], [98, 900], [120, 916]],
    look: [[0, 0.8], [0.9, 0.8], [1, 0.2]] });
  const THROW = rail({ name: 'throw', pts: [STATION, [486, 270], [462, 280], [446, 302]], H0: 0, prof: [[0, 0], [1, -40]], look: [[0, 0.3], [0.5, 0.6], [1, 0.2]] });
  RAMP.next = null; LOOP.next = true; DOCKR.prev = LOOP; LOOPRET.prev = null;
  // a roof between the loop's right rail and the orbit lane, so nothing wedges in the funnel they make
  wall([[LOOP.gate[1][0], LOOP.gate[1][1] - 36], [ORBIT_IN[0][0] + 30, ORBIT_IN[0][1] - 80]], 0, -1, 0, 4);
  const TUBE_LAMPS = [1010, 970, 930, 890, 850, 810].map((y) => 1062 - y);   // distance up the tube
  const SKILL_PTS = [15000, 30000, 75000, 30000, 15000, 7500];

  // ---------- holes and sensors ----------
  const WORM = [214, 716], WORM_CAP = 10, WORM_EXIT = [452, 852], WORM_KICK = [-280, -420];
  const INLANES = [[114, 940], [486, 940]], OUTLANES = [[64, 940], [536, 940]];
  const KICKBACK_Y = 1046;

  // ---------- the grid ----------
  const NS = SEG.length;
  const SAX = new Float64Array(NS), SAY = new Float64Array(NS), SDX = new Float64Array(NS), SDY = new Float64Array(NS),
        SL2 = new Float64Array(NS), SRAD = new Float64Array(NS), SKIND = new Int8Array(NS), SID = new Int16Array(NS);
  SEG.forEach((s, i) => { SAX[i] = s[0]; SAY[i] = s[1]; SDX[i] = s[2] - s[0]; SDY[i] = s[3] - s[1];
    SL2[i] = SDX[i] * SDX[i] + SDY[i] * SDY[i] || 1e-9; SKIND[i] = s[4]; SID[i] = s[5]; SRAD[i] = s[6]; });
  const CELL = 40, GX = Math.ceil(640 / CELL), GY = Math.ceil(1160 / CELL);
  const GRID = Array.from({ length: GX * GY }, () => []);
  SEG.forEach((s, i) => {
    const pad = K.R + s[6] + 4;
    const x0 = Math.max(0, Math.floor((Math.min(s[0], s[2]) - pad) / CELL)), x1 = Math.min(GX - 1, Math.floor((Math.max(s[0], s[2]) + pad) / CELL));
    const y0 = Math.max(0, Math.floor((Math.min(s[1], s[3]) - pad) / CELL)), y1 = Math.min(GY - 1, Math.floor((Math.max(s[1], s[3]) + pad) / CELL));
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) GRID[gy * GX + gx].push(i);
  });
  const STAMP = new Int32Array(NS); let stampN = 0;

  // ---------- flippers ----------
  const FL = FLIPPERS.map(([px, py, tx, ty, r1, r2, side]) => {
    const rest = Math.atan2(ty - py, tx - px);
    return { px, py, len: Math.hypot(tx - px, ty - py), r1, r2, side, rest, up: side === 'L' ? rest - K.SWING : rest + K.SWING };
  });
  const NF = FL.length;

  // ---------- missions ----------
  // Each step: the event it counts, how many, and the shots to light for it.
  const MISSIONS = [
    [ // levels 1-3: on the pad
      { id: 'radar', name: 'Radar check', alt: 4, steps: [{ ev: 'bumper', n: 8, what: 'bumper hits', shots: ['fuel', 'bumpers'] }] },
      { id: 'liftoff', name: 'Lift-off drill', alt: 4, steps: [{ ev: 'ramp', n: 3, what: 'launch ramps', shots: ['ramp'] }] },
      { id: 'signal', name: 'Signal test', alt: 4, steps: [{ ev: 'laneset', n: 1, what: 'comms lanes lit', lanes: true, shots: ['fuel', 'bumpers'] }] },
      { id: 'patrol', name: 'Patrol sweep', alt: 6, steps: [{ ev: 'drop', n: 9, what: 'drop target hits', shots: ['flags', 'badges', 'booster'] }] },
    ],
    [ // levels 4-6: in the sky
      { id: 'storm', name: 'Meteor storm', alt: 6, steps: [{ ev: 'bumperUp', n: 1, what: 'Upgrade the bumpers: light all three comms lanes', shots: ['fuel', 'bumpers'] }, { ev: 'bumper', n: 8, what: 'bumper hits', shots: ['fuel', 'bumpers'] }] },
      { id: 'rescue', name: 'Shuttle rescue', alt: 6, steps: [{ ev: 'boost', n: 1, what: 'Light booster stage 1', shots: ['booster'] }, { ev: 'orbitLit', n: 1, what: 'Orbit while the booster is lit', shots: ['orbit'], needBoost: true }] },
      { id: 'refuel', name: 'Refuel run', alt: 6, steps: [{ ev: 'topValve', n: 1, what: 'The top fuel valve', shots: ['fuel'] }, { ev: 'truck', n: 3, distinct: true, what: 'fuel truck targets', shots: ['truck'] }] },
      { id: 'sealed', name: 'Sealed orders', alt: 8, steps: [{ ev: 'orbit', n: 1, what: 'The orbit', shots: ['orbit'] }, { ev: 'ramp', n: 1, what: 'Now the ramp', shots: ['ramp'] }, { ev: 'loop', n: 1, what: 'Now the loop', shots: ['loop'] }] },
    ],
    [ // levels 7-9: in orbit
      { id: 'flare', name: 'Solar flare', alt: 6, steps: [{ ev: 'shieldR', n: 3, distinct: true, what: 'right shields', shots: ['shieldR'] }, { ev: 'orbit', n: 1, what: 'Now the orbit', shots: ['orbit'] }] },
      { id: 'repair', name: 'Satellite repair', alt: 6, steps: [{ ev: 'thruster', n: 3, same: true, what: 'hits on one thruster', shots: ['ramp'] }] },
      { id: 'deep', name: 'Deep space', alt: 8, steps: [{ ev: 'outlane', n: 3, what: 'outlane passes', shots: ['outlanes'] }] },
      { id: 'gauntlet', name: 'The gauntlet', alt: 12, steps: [
        { ev: 'drop', n: 3, what: 'drop target hits', shots: ['flags', 'badges', 'booster'] }, { ev: 'standup', n: 3, what: 'standup hits', shots: ['truck'] },
        { ev: 'lane', n: 5, what: 'lane passes', shots: ['fuel', 'ramp'] }, { ev: 'topValve', n: 1, what: 'The top fuel valve', shots: ['fuel'] },
        { ev: 'ramp', n: 1, what: 'The ramp', shots: ['ramp'] }, { ev: 'spin', n: 10, what: 'spinner spins', shots: ['orbit'] },
        { ev: 'wormhole', n: 1, what: 'The wormhole', shots: ['wormhole'] }, { ev: 'orbit', n: 1, what: 'The orbit', shots: ['orbit'] }] },
    ],
  ];
  const AWARD = [500000, 750000, 1000000], GAUNTLET_AWARD = 2000000;
  const tierOf = (level) => Math.min(2, Math.floor((level - 1) / 3));

  function rng(w) {                       // mulberry32, state in the world so clones replay it
    let t = (w.rs = (w.rs + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  // Real tables never repeat a ball: kickers and exits vary a little. Seeded,
  // so a world replays exactly; different seeds play different games.
  const jit = (w, k) => 1 + (rng(w) - 0.5) * 2 * k;

  // ---------- the world ----------
  function create(opts) {
    const o = opts || {};
    const w = {
      rs: (o.seed >>> 0) || 1, t: 0, acc: 0,
      phase: 'ready', timer: 0,
      x: TUBE.X[0], y: TUBE.Y[0], vx: 0, vy: 0,
      rail: -1, rs_: 0, rv: 0, railT: 0, railMax: 0,     // on a raised rail: which, where, how fast
      hold: '', holdT: 0,                                  // held in a hole: 'worm' | 'station' | 'deck'
      keyL: false, keyR: false, keyP: false, pull: 0,
      fa: new Float64Array(NF), fw: new Float64Array(NF), fn: new Uint8Array(NF),
      ax: 0, ay: 0, at: 0, px: 0, py: 0,
      roll: new Uint8Array(32),                           // rollover sensors armed (0) / occupied (1)
      drops: new Uint8Array(DROPS.length).fill(1),
      dropT: new Float64Array(3).fill(-1),                // a cleared bank resets after a beat
      bumpT: new Float64Array(BUMPERS.length).fill(-9), thrT: new Float64Array(3).fill(-9),
      slingT: new Float64Array(2).fill(-9), standT: new Float64Array(STANDS.length).fill(-9),
      spinA: 0, spinV: 0,
      events: [], notes: [],
      g: newGame(),
      stats: { flips: 0, nudges: 0, drains: 0, launches: 0, pockets: [], ramps: 0, rampFails: 0, orbits: 0, loops: 0,
               fuelLines: 0, worms: 0, missions: 0, aborts: 0, levels: 0, maxAlt: 0, saves: 0, kickbacks: 0,
               ballTime: 0, balls: 0, skill: 0, extraBalls: 0, docks: 0, railNudges: 0 },
    };
    for (let i = 0; i < NF; i++) w.fa[i] = FL[i].rest;
    return w;
  }
  function newGame() {
    return {
      score: 0, ballNo: 1, ballsLeft: K.BALLS, level: 1,
      fuel: 6, fuelT: 0, altitude: 0,
      lanes: [0, 0, 0], beacons: [0, 0, 0], bumperLv: 1, bumperT: 0, thrustLv: 1, thrustT: 0,
      flagLast: -1, selected: -1, mission: null,
      badgeLv: 0, badgeT: 0, boost: 0, boostT: 0, jackpot: 20000, bonus: 25000, chuteLit: false,
      orbitLv: 0, orbitT: 0, orbitKickT: -99, deckLeftT: -99, guardT: -1, ebT: -1,
      kick: [true, true], shields: [[0, 0, 0], [0, 0, 0]], saveT: -1, skillOK: true, tubeTop: 0,
      ballStartT: 0, inPlay: false, wormFalls: 0,
    };
  }
  function clone(w) {
    const c = Object.assign({}, w);
    c.fa = new Float64Array(w.fa); c.fw = new Float64Array(w.fw); c.fn = new Uint8Array(w.fn);
    c.roll = new Uint8Array(w.roll); c.drops = new Uint8Array(w.drops); c.dropT = new Float64Array(w.dropT);
    c.bumpT = new Float64Array(w.bumpT); c.thrT = new Float64Array(w.thrT); c.slingT = new Float64Array(w.slingT); c.standT = new Float64Array(w.standT);
    c.events = []; c.notes = [];
    c.g = JSON.parse(JSON.stringify(w.g));
    c.stats = Object.assign({}, w.stats, { pockets: w.stats.pockets.slice() });
    return c;
  }
  const ev = (w, e) => { if (w.events.length < 48) w.events.push(e); };
  // a named shot, for the shot map and the bots: 'S:ramp', 'S:rampFail', ...
  const shot = (w, name) => { ev(w, 'S:' + name); w.lastShot = name; };
  const note = (w, text, kind) => { w.notes.push({ text, kind: kind || 'score', t: w.t }); if (w.notes.length > 6) w.notes.shift(); };

  // ============================================================
  // RULES
  // ============================================================
  function score(w, pts) {
    const g = w.g; g.score += pts;
    if (g.boost >= 2) g.jackpot += pts;
    if (g.boost >= 3) g.bonus += pts;
  }
  function refuel(w, level) {
    const g = w.g;
    if (level > g.fuel) { g.fuel = level; g.fuelT = 0; ev(w, 'fuel'); }
    else if (level === 6) g.fuelT = 0;
  }
  function extraBall(w) { w.g.ballsLeft++; w.stats.extraBalls++; note(w, 'Extra ball', 'big'); ev(w, 'extra'); }
  function resetFlags(w) { for (let i = 0; i < 3; i++) w.drops[i] = 1; w.g.flagLast = -1; w.dropT[0] = -1; }

  function curStep(g) { return g.mission ? MISSIONS[g.mission.tier][g.mission.idx].steps[g.mission.step] : null; }
  function missionDef(g) { return g.mission ? MISSIONS[g.mission.tier][g.mission.idx] : null; }
  // Feed an event to the running mission.
  function mev(w, e, arg, n) {
    const g = w.g, m = g.mission; if (!m) return;
    const st = curStep(g); if (!st) return;
    if (e === 'orbit' && st.ev === 'orbitLit' && g.boost >= 1) e = 'orbitLit';
    if (st.ev === 'standup' && (e === 'truck' || e === 'shieldR' || e === 'shieldL')) e = 'standup';
    if (st.ev === 'lane' && (e === 'comms' || e === 'beacon')) e = 'lane';
    if (e !== st.ev) return;
    if (st.distinct) { m.seen = m.seen || []; if (m.seen.indexOf(arg) >= 0) return; m.seen.push(arg); }
    if (st.same) { if (m.pick == null) m.pick = arg; if (arg !== m.pick) return; }
    m.count += n || 1;
    if (m.count >= st.n) {
      m.step++; m.count = 0; m.seen = null;
      const def = missionDef(g);
      if (m.step >= def.steps.length) completeMission(w);
      else note(w, def.steps[m.step].what, 'mission');
    }
  }
  function completeMission(w) {
    const g = w.g, def = missionDef(g), tier = g.mission.tier;
    const award = def.id === 'gauntlet' ? GAUNTLET_AWARD : AWARD[tier];
    score(w, award); g.bonus += 50000;
    g.altitude = Math.min(12, g.altitude + def.alt);
    w.stats.maxAlt = Math.max(w.stats.maxAlt, g.altitude);
    g.chuteLit = true; g.mission = null; g.selected = -1; resetFlags(w);
    w.stats.missions++;
    note(w, def.name + ' complete  ' + fmt(award), 'big'); ev(w, 'mission');
    if (g.altitude >= 12) { note(w, 'Dock lit: shoot the loop', 'big'); ev(w, 'dock'); }
  }
  function abortMission(w, why) {
    const g = w.g; if (!g.mission) return;
    g.mission = null; g.selected = -1; resetFlags(w);
    if (why === 'fuel') { w.stats.aborts++; note(w, 'Mission aborted: out of fuel', 'warn'); ev(w, 'abort'); }
  }
  function startMission(w) {
    const g = w.g;
    if (g.mission || g.selected < 0) return false;
    if (g.fuel <= 0) { note(w, 'Refuel to accept the mission', 'warn'); return false; }
    const tier = tierOf(g.level);
    g.mission = { tier, idx: g.selected, step: 0, count: 0, seen: null, pick: null };
    resetFlags(w); g.selected = -1;
    note(w, 'Mission accepted: ' + MISSIONS[tier][g.mission.idx].name, 'mission'); ev(w, 'accept');
    // a mission whose first step is already done on the table counts it now
    const st = curStep(g);
    if (st && st.ev === 'boost' && g.boost >= 1) mev(w, 'boost');
    return true;
  }

  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

  // --- the table's switches ---
  function hitBumper(w, i) {
    const g = w.g; shot(w, 'bumpers'); score(w, [500, 1000, 1500, 2000][g.bumperLv - 1]); w.bumpT[i] = w.t; ev(w, 'bump'); mev(w, 'bumper');
  }
  function hitThruster(w, i) {
    const g = w.g; score(w, [1500, 2500, 3500, 4500][g.thrustLv - 1]); w.thrT[i] = w.t; ev(w, 'bump'); mev(w, 'thruster', i);
  }
  function passLane(w, i) {
    const g = w.g; shot(w, 'lanes'); score(w, 2000); ev(w, 'lane'); mev(w, 'comms', i);
    g.lanes[i] = 1;
    if (g.lanes[0] && g.lanes[1] && g.lanes[2]) {
      g.lanes = [0, 0, 0];
      if (g.bumperLv < 4) { g.bumperLv++; note(w, 'Meteor bumpers up to level ' + g.bumperLv, 'up'); }
      g.bumperT = 0; ev(w, 'upgrade'); mev(w, 'laneset'); mev(w, 'bumperUp');
    }
  }
  function passBeacon(w, i) {
    const g = w.g; score(w, 500); ev(w, 'lane'); mev(w, 'beacon', i);
    g.beacons[i] = 1;
    if (g.beacons[0] && g.beacons[1] && g.beacons[2]) {
      g.beacons = [0, 0, 0];
      if (g.thrustLv < 4) { g.thrustLv++; note(w, 'Thrusters up to level ' + g.thrustLv, 'up'); }
      g.thrustT = 0; ev(w, 'upgrade');
    }
  }
  function passValve(w, i) {
    score(w, 500); ev(w, 'valve');
    if (i === 0) { if (w.vy > 0 && w.fuelRun) shot(w, 'fuelFail'); w.fuelRun = w.vy < 0; }
    if (i === 5) { shot(w, 'fuel'); w.fuelRun = false; }
    if (i === 5) { refuel(w, 6); mev(w, 'topValve'); w.stats.fuelLines++; note(w, 'Fuel line: tank full', 'fuel'); }
    else refuel(w, i + 1);
  }
  function hitDrop(w, id) {
    const g = w.g;
    w.drops[id] = 0; ev(w, 'drop'); mev(w, 'drop'); shot(w, id < 3 ? 'flags' : id < 6 ? 'badges' : 'booster');
    if (id < 3) {
      score(w, 1000);
      if (!g.mission) {
        g.flagLast = id;
        g.selected = (w.drops[0] | w.drops[1] | w.drops[2]) ? id : 3;
        const name = MISSIONS[tierOf(g.level)][g.selected].name;
        note(w, 'Mission selected: ' + name, 'mission'); ev(w, 'select');
      }
    } else if (id < 6) {
      score(w, 1500);
      if (!w.drops[3] && !w.drops[4] && !w.drops[5]) {
        w.dropT[1] = w.t + 0.6;
        g.badgeLv = Math.min(3, g.badgeLv + 1); g.badgeT = 0;
        if (g.badgeLv === 1) { score(w, 10000); note(w, 'Bronze badge  10,000', 'ladder'); }
        else if (g.badgeLv === 2) { score(w, 50000); note(w, 'Silver badge  50,000', 'ladder'); }
        else { if (!g.badgeEB) { g.badgeEB = true; note(w, 'Gold badge', 'ladder'); extraBall(w); } else { score(w, 50000); note(w, 'Gold badge  50,000', 'ladder'); } }
      }
    } else {
      score(w, 500);
      if (!w.drops[6] && !w.drops[7] && !w.drops[8]) {
        w.dropT[2] = w.t + 0.6; score(w, 5000);
        g.boost = Math.min(4, g.boost + 1); g.boostT = 0;
        note(w, ['', 'Booster 1: spinner value up', 'Booster 2: jackpot builds', 'Booster 3: bonus builds', 'Booster 4: bonus held'][g.boost], 'ladder');
        ev(w, 'upgrade'); mev(w, 'boost');
      }
    }
  }
  function hitStand(w, id) {
    const g = w.g; w.standT[id] = w.t; ev(w, 'stand'); shot(w, id < 3 ? 'truck' : id < 6 ? 'shieldL' : 'shieldR');
    if (id < 3) {
      score(w, 750); mev(w, 'truck', id);
      g.truck = g.truck || [0, 0, 0]; g.truck[id] = 1;
      if (g.truck[0] && g.truck[1] && g.truck[2]) { g.truck = [0, 0, 0]; refuel(w, 6); note(w, 'Fuel truck: tank full', 'fuel'); }
    } else {
      const side = id < 6 ? 0 : 1, k = (id - 3) % 3;
      score(w, 750); mev(w, side ? 'shieldR' : 'shieldL', k);
      g.shields[side][k] = 1;
      if (g.shields[side][0] && g.shields[side][1] && g.shields[side][2]) {
        g.shields[side] = [0, 0, 0];
        if (!g.kick[side]) { g.kick[side] = true; note(w, (side ? 'Right' : 'Left') + ' kickback armed', 'guard'); ev(w, 'upgrade'); }
      }
    }
  }
  function spin(w, n) {
    const g = w.g; score(w, n * (g.boost >= 1 ? 2500 : 500)); w.spinV = n; mev(w, 'spin', 0, n);
  }
  function madeRamp(w) {
    const g = w.g; w.stats.ramps++; g.bonus += 1000;
    const reflex = w.t - g.deckLeftT < K.REFLEX;
    score(w, reflex ? 25000 : 5000);
    note(w, reflex ? 'Reflex ramp  25,000' : 'Launch ramp  5,000', 'score'); ev(w, 'ramp'); shot(w, 'ramp');
    startMission(w);
    mev(w, 'ramp');
  }
  function madeOrbit(w) {
    const g = w.g; w.stats.orbits++; g.bonus += 1000;
    if (w.t - g.orbitKickT < K.REFLEX) { score(w, 25000); note(w, 'Reflex orbit  25,000', 'score'); }
    g.orbitLv = Math.min(5, g.orbitLv + 1); g.orbitT = 0;
    const lv = g.orbitLv;
    if (lv === 1) { score(w, 10000); note(w, 'Satellite 1  10,000', 'orbit'); }
    else if (lv === 2) { score(w, g.jackpot); note(w, 'Satellite 2: jackpot ' + fmt(g.jackpot), 'big'); g.jackpot = 20000; }
    else if (lv === 3) { g.guardT = w.t + K.GUARD_TIME; note(w, 'Satellite 3: pad guard up', 'guard'); }
    else if (lv === 4) { g.ebT = w.t + K.EB_TIME; note(w, 'Satellite 4: outlanes light extra ball', 'guard'); }
    else { score(w, 150000); note(w, 'Satellite 5: round the moon  150,000', 'big'); }
    ev(w, 'orbit'); shot(w, 'orbit'); mev(w, 'orbit');
  }
  function madeLoop(w) {
    const g = w.g; w.stats.loops++; g.bonus += 1000; score(w, 10000); ev(w, 'loop'); shot(w, 'loop'); mev(w, 'loop');
    if (g.altitude < 12) note(w, 'Loop  10,000', 'score');
  }

  // ---------- the level ends at the dock ----------
  function dock(w) {
    const g = w.g; w.stats.levels++; w.stats.docks++;
    score(w, 250000 * g.level);
    note(w, 'Docked: level ' + g.level + ' complete', 'big'); ev(w, 'win');
    w.phase = 'docked'; w.timer = 0; w.rail = -1;
  }
  function nextLevel(w) {
    const g = w.g;
    g.level++; g.altitude = 0; g.fuel = 6; g.fuelT = 0; g.mission = null; g.selected = -1; resetFlags(w);
    g.chuteLit = false; g.skillOK = false;
    toPlunger(w);
  }

  // ---------- ball handling ----------
  function toPlunger(w) {
    w.phase = 'ready'; w.rail = TUBE.id; w.rs_ = 0; w.rv = 0; w.hold = ''; w.pull = 0;
    w.x = TUBE.X[0]; w.y = TUBE.Y[0]; w.vx = 0; w.vy = 0; w.g.tubeTop = 0; w.g.inPlay = false;
  }
  function setKeys(w, L, R) {
    const g = w.g;
    if (L && !w.keyL) { w.stats.flips++; ev(w, 'flip'); if (g.inPlay) { g.lanes.push(g.lanes.shift()); g.beacons.push(g.beacons.shift()); } }
    if (R && !w.keyR) { w.stats.flips++; ev(w, 'flip'); if (g.inPlay) { g.lanes.unshift(g.lanes.pop()); g.beacons.unshift(g.beacons.pop()); } }
    w.keyL = !!L; w.keyR = !!R;
  }
  // The plunger: hold to pull, let go to fire. Pull strength sets the speed.
  function setPlunger(w, on) {
    if (w.phase !== 'ready') { w.keyP = false; return; }
    if (w.keyP && !on && w.pull > 0.02) {
      w.phase = 'play'; w.rail = TUBE.id; w.rs_ = 0; w.rv = K.PLUNGE_V * w.pull; w.railT = 0; w.railMax = 0;
      w.stats.launches++; ev(w, 'plunge');
      w.pull = 0;
    }
    w.keyP = !!on;
  }
  function launch(w, pull) {               // for bots: a whole plunge in one call
    if (w.phase !== 'ready') return false;
    w.keyP = true; w.pull = pull == null ? 1 : pull; setPlunger(w, false); return true;
  }

  function stepFlippers(w) {
    for (let i = 0; i < NF; i++) {
      const f = FL[i];
      const d = Math.hypot(w.x - f.px, w.y - f.py);
      if (w.fn[i]) { if (d > K.NEAR_OUT) w.fn[i] = 0; } else if (d < K.NEAR_IN) w.fn[i] = 1;
      const held = (f.side === 'L' ? w.keyL : w.keyR) && w.fn[i];
      const target = held ? f.up : f.rest;
      const da = target - w.fa[i];
      if (Math.abs(da) < 1e-9) { w.fw[i] = 0; continue; }
      const dir = da > 0 ? 1 : -1, rising = held;
      let sp = Math.abs(w.fw[i]) * (Math.sign(w.fw[i]) === dir ? 1 : 0);
      sp = rising ? Math.min(K.W_UP, sp + K.ACC_UP * DT) : K.W_DOWN;
      let s = dir * sp * DT;
      if (Math.abs(s) >= Math.abs(da)) { s = da; w.fa[i] += s; w.fw[i] = 0; continue; }
      w.fa[i] += s; w.fw[i] = s / DT;
    }
  }

  function collide(w) {
    let touched = false, hit = 0;
    const R = K.R;
    stampN++;
    const gx0 = Math.max(0, Math.floor((w.x - R) / CELL)), gx1 = Math.min(GX - 1, Math.floor((w.x + R) / CELL));
    const gy0 = Math.max(0, Math.floor((w.y - R) / CELL)), gy1 = Math.min(GY - 1, Math.floor((w.y + R) / CELL));
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const cell = GRID[gy * GX + gx];
      for (let k = 0; k < cell.length; k++) {
        const i = cell[k];
        if (STAMP[i] === stampN) continue;
        STAMP[i] = stampN;
        let kind = SKIND[i];
        let t = ((w.x - SAX[i]) * SDX[i] + (w.y - SAY[i]) * SDY[i]) / SL2[i];
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = w.x - (SAX[i] + t * SDX[i]), ey = w.y - (SAY[i] + t * SDY[i]);
        const lim = R + SRAD[i], d2 = ex * ex + ey * ey;
        if (d2 >= lim * lim) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
        // A dropped target is flush with the table: a shot from the front goes over
        // it, and a ball behind the bank rolls over its slot as if the bank were whole.
        if (kind === DROP && !w.drops[SID[i]]) { const T = DROPS[SID[i]]; if (nx * T[5] + ny * T[6] > -0.2) continue; kind = W_; }
        w.x += nx * (lim - d); w.y += ny * (lim - d);
        const vn = w.vx * nx + w.vy * ny;
        if (vn < 0) {
          const el = kind === W_ ? (SRAD[i] > 0 ? K.E_RUBBER : K.E_WALL) : kind === STAND ? 0.3 : kind === DROP ? 0.25 : K.E_RUBBER;
          const e = -vn > K.REST ? el : 0;
          w.vx -= (1 + e) * vn * nx; w.vy -= (1 + e) * vn * ny;
          if (-vn > hit) hit = -vn;
          if (kind === SLING && -vn > K.SLING_MIN && t > 0.12 && t < 0.88) {
            // the slingshot fires: a kick straight off its face. Only the face fires,
            // as on a real machine where the kicker arm spans the middle of the rubber:
            // a ball touching a corner post bounces. Kicks from the top corner sailed
            // flat across the table into the far outlane, 60 of 62 left-outlane
            // drains in 30 perfect-aimer games.
            const side = SID[i], fnx = side === 0 ? 0.894 : -0.894, fny = -0.447;
            const out = w.vx * fnx + w.vy * fny, sk = K.SLING_KICK * jit(w, 0.08);
            if (out < sk) { w.vx += (sk - out) * fnx; w.vy += (sk - out) * fny; }
            w.slingT[side] = w.t; score(w, 500); ev(w, 'sling');
          } else if (kind === STAND && -vn > 90 && w.t - w.standT[SID[i]] > 0.25) { const T = STANDS[SID[i]]; if (nx * T[5] + ny * T[6] > 0.2) hitStand(w, SID[i]); }
          else if (kind === DROP && -vn > 60) { const T = DROPS[SID[i]]; if (nx * T[5] + ny * T[6] > 0.2) hitDrop(w, SID[i]); }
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
    // posts, bumpers, thrusters, the pad guard
    for (let i = 0; i < CIRC.length; i++) {
      const c = CIRC[i], kind = c[3];
      if (kind === GUARD && !(w.g.guardT > w.t)) continue;
      const ex = w.x - c[0], ey = w.y - c[1], lim = R + c[2], d2 = ex * ex + ey * ey;
      if (d2 >= lim * lim) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
      w.x = c[0] + nx * lim; w.y = c[1] + ny * lim;
      const vn = w.vx * nx + w.vy * ny;
      if (kind === BUMPER || kind === THRUSTER) {
        const kick = (kind === BUMPER ? K.BUMP_KICK : K.THRUST_KICK) * jit(w, 0.08);
        const out = Math.max(kick, -vn * K.E_WALL);
        w.vx += (out - vn) * nx; w.vy += (out - vn) * ny;
        if (kind === BUMPER) hitBumper(w, c[4]); else hitThruster(w, c[4]);
      } else if (vn < 0) {
        const e = -vn > K.REST ? K.E_RUBBER : 0;
        w.vx -= (1 + e) * vn * nx; w.vy -= (1 + e) * vn * ny;
        if (-vn > hit) hit = -vn;
      }
      touched = true;
    }
    if (touched) { const k = 1 - K.ROLL * DT; w.vx *= k; w.vy *= k; }
    if (hit > 260) ev(w, 'hit');
  }

  // ---------- rails ----------
  function railPos(r, s) {
    if (s <= 0) return [r.X[0], r.Y[0], 0];
    if (s >= r.L) return [r.X[r.n - 1], r.Y[r.n - 1], r.n - 2];
    let lo = 0, hi = r.n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.S[m] <= s) lo = m; else hi = m; }
    const u = (s - r.S[lo]) / (r.S[hi] - r.S[lo] || 1);
    return [r.X[lo] + (r.X[hi] - r.X[lo]) * u, r.Y[lo] + (r.Y[hi] - r.Y[lo]) * u, lo];
  }
  function enterRail(w, r, v) {
    w.rail = r.id; w.rs_ = 0.5; w.rv = v; w.railT = 0; w.railMax = 0; ev(w, 'rail');
  }
  function release(w, x, y, vx, vy) {
    w.rail = -1; w.x = x; w.y = y; w.vx = vx; w.vy = vy; w.px = x; w.py = y;
    w.ax = x; w.ay = y; w.at = w.t;
  }
  function stepRail(w) {
    const r = RAILS[w.rail];
    w.railT += DT;
    const [, , i] = railPos(r, w.rs_);
    const slope = (r.H[i + 1] - r.H[i]) / (r.S[i + 1] - r.S[i] || 1);
    let a = -K.G * slope;
    if (w.rv > 0) a -= K.RAIL_FRIC; else if (w.rv < 0) a += K.RAIL_FRIC;
    const v0 = w.rv;
    w.rv += a * DT;
    if (v0 > 0 && w.rv < 0 && slope <= 0) w.rv = 0;                       // friction does not reverse it on the flat
    if (v0 < 0 && w.rv > 0 && slope >= 0) w.rv = 0;
    w.rs_ += w.rv * DT;
    if (w.rs_ > w.railMax) w.railMax = w.rs_;
    const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1];
    // the launch tube's countdown lamps
    if (r === TUBE) {
      let lamp = 0; for (let k = 0; k < 6; k++) if (w.railMax >= TUBE_LAMPS[k]) lamp = k + 1;
      if (lamp > w.g.tubeTop) { w.g.tubeTop = lamp; ev(w, 'tick'); }
    }
    // stuck on a rail (should not happen): count it and push it on
    if (w.railT > 9) { w.stats.railNudges++; w.stats.pockets.push(['rail:' + r.name, Math.round(w.x), Math.round(w.y)]); w.rs_ = r.L + 1; w.rv = 200; }
    if (w.rs_ >= r.L) return railEnd(w, r);
    if (w.rs_ <= 0 && w.rv <= 0) return railBack(w, r);
  }
  function railEnd(w, r) {
    const g = w.g, sp = Math.max(0, w.rv);
    if (r === TUBE) {
      // over the top of the tube and into the comms lanes: the ball is launched
      const v = Math.max(160, Math.min(560, sp)) * jit(w, 0.12), a = Math.atan2(r.t1[1], r.t1[0]) + (rng(w) - 0.5) * 0.24;
      release(w, r.X[r.n - 1], r.Y[r.n - 1], Math.cos(a) * v, Math.sin(a) * v);
      if (!g.inPlay) {
        g.inPlay = true; g.saveT = w.t + K.SAVE_TIME; refuel(w, 6); g.fuelT = 0; g.ballStartT = w.t;
        if (g.skillOK) g.skillOK = false;
        ev(w, 'launch');
      }
    } else if (r === RAMP) {
      release(w, DECK_LAND[0], DECK_LAND[1], -30 + (rng(w) - 0.5) * 80, -640 * jit(w, 0.08));
      madeRamp(w);
    } else if (r === LOOP) {
      madeLoop(w);
      if (g.altitude >= 12) { w.rail = DOCKR.id; w.rs_ = 0.5; }
      else { w.rail = LOOPRET.id; w.rs_ = 0.5; w.rv = Math.max(w.rv, 200); }
    } else if (r === DOCKR) {
      dock(w);
    } else if (r === LOOPRET) {
      release(w, r.X[r.n - 1], r.Y[r.n - 1], (rng(w) - 0.5) * 40, 300 * jit(w, 0.15));
    } else if (r === CHUTE) {
      release(w, r.X[r.n - 1], r.Y[r.n - 1], (rng(w) - 0.5) * 40, 260 * jit(w, 0.15));
      refuel(w, 6);
      if (g.chuteLit) { score(w, g.bonus); note(w, 'Bonus chute: bonus ' + fmt(g.bonus), 'big'); g.chuteLit = false; }
      else { score(w, 10000); note(w, 'Bonus chute  10,000', 'fuel'); }
      g.bonus += 1000; ev(w, 'chute');
    } else if (r === THROW) {
      let vx = -90 * jit(w, 0.15), vy = 100 * jit(w, 0.15);
      if (g.orbitWild) { const a = Math.PI * (0.55 + rng(w) * 0.55); vx = Math.cos(a) * 640; vy = Math.sin(a) * 640; g.orbitWild = false; }
      release(w, r.X[r.n - 1], r.Y[r.n - 1], vx, vy);
      g.orbitKickT = w.t;
    }
  }
  function railBack(w, r) {
    if (r === TUBE) {
      // a partial plunge: the ball falls back to the plunger; the highest lamp it lit is the skill shot
      const g = w.g, lamp = g.tubeTop;
      if (!g.inPlay) {
        if (g.skillOK && lamp > 0) { const p = SKILL_PTS[lamp - 1]; score(w, p); w.stats.skill += p; note(w, 'Skill shot lamp ' + lamp + '  ' + fmt(p), lamp === 3 ? 'big' : 'score'); ev(w, 'skill'); }
        g.skillOK = false;
        toPlunger(w);
      } else { toPlunger(w); }
      return;
    }
    if (r.prev) { w.rail = r.prev.id; w.rs_ = r.prev.L - 0.5; return; }
    // out of the mouth it went in by
    if (r === RAMP) { w.stats.rampFails++; ev(w, 'rampFail'); shot(w, 'rampFail'); }
    if (r === LOOP) shot(w, 'loopFail');
    const v = Math.min(-60, w.rv);
    release(w, r.X[0] - r.t0[0] * 2, r.Y[0] - r.t0[1] * 2, r.t0[0] * v, r.t0[1] * v);
    w.gateCool = r.id;
  }

  // ---------- sensors on the playfield ----------
  // A rollover fires once as the ball's centre comes within `cap` of it, and
  // re-arms once the ball has moved away.
  function rollover(w, k, x, y, cap) {
    const d2 = (w.x - x) ** 2 + (w.y - y) ** 2;
    if (w.roll[k]) { if (d2 > (cap + 10) ** 2) w.roll[k] = 0; return false; }
    if (d2 < cap * cap) { w.roll[k] = 1; return true; }
    return false;
  }
  function crossed(ax, ay, bx, by, x0, y0, x1, y1) {
    // did the ball's centre cross the segment a-b between two steps? returns +1/-1 for the side it went to
    const c0 = (bx - ax) * (y0 - ay) - (by - ay) * (x0 - ax), c1 = (bx - ax) * (y1 - ay) - (by - ay) * (x1 - ax);
    if ((c0 > 0) === (c1 > 0)) return 0;
    const t = ((x1 - ax) * (bx - ax) + (y1 - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2);
    if (t < 0 || t > 1) return 0;
    return c1 > 0 ? 1 : -1;
  }
  function sensors(w) {
    const g = w.g;
    for (let i = 0; i < 3; i++) if (rollover(w, i, LANE_X[i], LANE_Y, 14)) passLane(w, i);
    for (let i = 0; i < 3; i++) if (rollover(w, 3 + i, BEACON_X[i], 82, 14)) passBeacon(w, i);
    for (let i = 0; i < 6; i++) if (rollover(w, 6 + i, VALVES[i][0], VALVES[i][1], 15)) passValve(w, i);
    for (let s = 0; s < 2; s++) {
      if (rollover(w, 12 + s, INLANES[s][0], INLANES[s][1], 16)) { score(w, 5000); ev(w, 'lane'); }
      if (rollover(w, 14 + s, OUTLANES[s][0], OUTLANES[s][1], 18)) {
        score(w, 20000); ev(w, 'outlane'); shot(w, 'outlane'); mev(w, 'outlane');
        if (g.ebT > w.t) { g.ebT = -1; extraBall(w); }
      }
    }
    // the spinner at the orbit's mouth
    const sd = crossed(SPINNER[0][0], SPINNER[0][1], SPINNER[1][0], SPINNER[1][1], w.px, w.py, w.x, w.y);
    if (sd) {
      const n = Math.max(1, Math.round(Math.hypot(w.vx, w.vy) / 130));
      spin(w, n); w.spinA += n; ev(w, 'spin');
      if (w.vy < 0) w.orbitUp = true; else if (w.orbitUp) { w.orbitUp = false; shot(w, 'orbitFail'); }
    }
    // the rail mouths: in the right way, and it rides
    for (const r of [RAMP, LOOP]) {
      const gt = r.gate;
      const c = crossed(gt[0][0], gt[0][1], gt[1][0], gt[1][1], w.px, w.py, w.x, w.y);
      if (!c) continue;
      const vin = w.vx * r.t0[0] + w.vy * r.t0[1];
      if (vin > 0 && w.gateCool !== r.id) { enterRail(w, r, vin); return true; }
      if (vin < 0) w.gateCool = -1;
    }
    if (w.gateCool >= 0) {
      const r = RAILS[w.gateCool];
      if (Math.hypot(w.x - r.X[0], w.y - r.Y[0]) > 40) w.gateCool = -1;
    }
    // holes
    if (Math.hypot(w.x - WORM[0], w.y - WORM[1]) < WORM_CAP) {
      w.hold = 'worm'; w.holdT = 0; w.x = WORM[0]; w.y = WORM[1]; w.vx = w.vy = 0;
      g.altitude = Math.max(0, g.altitude - 2); g.wormFalls++; w.stats.worms++; shot(w, 'wormhole');
      score(w, 2500); note(w, 'Wormhole: two altitude lamps lost', 'warn'); ev(w, 'worm'); mev(w, 'wormhole');
      return true;
    }
    if (Math.hypot(w.x - STATION[0], w.y - STATION[1]) < 20) {
      w.hold = 'station'; w.holdT = 0; w.x = STATION[0]; w.y = STATION[1]; w.vx = w.vy = 0; ev(w, 'hole'); w.orbitUp = false;
      madeOrbit(w);
      if (g.orbitLv >= 5) { g.orbitLv = 0; g.orbitWild = true; }
      return true;
    }
    if (Math.hypot(w.x - DECK_HOLE[0], w.y - DECK_HOLE[1]) < 14) {
      g.deckLeftT = w.t; ev(w, 'hole');
      w.x = DECK_HOLE[0]; w.y = DECK_HOLE[1];
      enterRail(w, CHUTE, 160); return true;
    }
    // the kickbacks at the foot of each outlane
    for (let s = 0; s < 2; s++) {
      const inLane = s === 0 ? w.x < 150 : w.x > 450;   // under the inlane guide is the outlane's drain
      if (inLane && w.y > KICKBACK_Y && g.kick[s]) {
        g.kick[s] = false; w.stats.kickbacks++;
        w.x = s === 0 ? 64 : 536; w.y = KICKBACK_Y; w.vx = (s === 0 ? 80 : -80) * jit(w, 0.5); w.vy = -K.KICKBACK_V * jit(w, 0.05);
        note(w, 'Kickback', 'guard'); ev(w, 'kick');
      }
    }
    return false;
  }

  // ---------- one step ----------
  function stepOnce(w) {
    w.t += DT;
    stepFlippers(w);
    const g = w.g;
    if (w.spinV > 0) w.spinV = Math.max(0, w.spinV - DT * 8);
    if (w.phase === 'ready') {
      if (w.keyP) w.pull = Math.min(1, w.pull + DT / K.PULL_T);
      w.x = TUBE.X[0]; w.y = TUBE.Y[0] + w.pull * 26;
      return;
    }
    if (w.phase === 'play') {
      timers(w);
      if (w.phase !== 'play') return;
      if (w.hold) return stepHold(w);
      if (w.rail >= 0) { stepRail(w); return; }
      w.px = w.x; w.py = w.y;
      w.vy += K.G * DT;
      const a = 1 - K.AIR * DT; w.vx *= a; w.vy *= a;
      const sp = Math.hypot(w.vx, w.vy);
      if (sp > K.VMAX) { w.vx *= K.VMAX / sp; w.vy *= K.VMAX / sp; }
      w.x += w.vx * DT; w.y += w.vy * DT;
      collide(w);
      if (sensors(w)) return;
      // the flame trench
      if (w.y > 1100 + K.R) return drain(w);
      // A ball that has not moved for STUCK_T is in a pocket the table should
      // not have; count it (the bots report these) and nudge it out. Held on a
      // raised flipper is a cradle, the player's choice, so it is left alone
      // unless it lasts twice as long.
      if (Math.hypot(w.x - w.ax, w.y - w.ay) > K.STUCK_D) { w.ax = w.x; w.ay = w.y; w.at = w.t; }
      else if (w.t - w.at > K.STUCK_T * ((w.keyL || w.keyR) ? 2 : 1)) {
        w.stats.pockets.push([Math.round(w.x), Math.round(w.y)]);
        w.vx = (rng(w) - 0.5) * 240; w.vy = -260; w.at = w.t; w.stats.nudges++; ev(w, 'nudge');
      }
      // A ball that keeps moving but never leaves one small box is caught in a
      // loop the table should not have (a bumper feeding a lane feeding it back).
      const bx = w.box;
      if (!bx || w.t - bx[4] > 8) w.box = [w.x, w.y, w.x, w.y, w.t];
      else {
        if (w.x < bx[0]) bx[0] = w.x; if (w.y < bx[1]) bx[1] = w.y; if (w.x > bx[2]) bx[2] = w.x; if (w.y > bx[3]) bx[3] = w.y;
        if (w.t - bx[4] > 7.9 && bx[2] - bx[0] < 90 && bx[3] - bx[1] < 120 && w.y < 960) {
          w.stats.pockets.push(['loop', Math.round((bx[0] + bx[2]) / 2), Math.round((bx[1] + bx[3]) / 2)]);
          w.vx = (rng(w) - 0.5) * 400; w.vy = 200; w.stats.nudges++; ev(w, 'nudge'); w.box = null;
        }
      }
    } else if (w.phase === 'drain') {
      w.timer += DT;
      if (w.timer >= K.DRAIN_WAIT) {
        if (g.ballsLeft > 0) { g.ballNo++; g.skillOK = true; g.kick = [true, true]; toPlunger(w); }
        else { w.phase = 'over'; ev(w, 'over'); }
      }
    } else if (w.phase === 'docked') {
      w.timer += DT;
      if (w.timer >= K.DOCK_WAIT) nextLevel(w);
    }
  }
  function stepHold(w) {
    const g = w.g; w.holdT += DT;
    if (w.hold === 'worm' && w.holdT >= K.WORM_HOLD) {
      w.hold = ''; release(w, WORM_EXIT[0], WORM_EXIT[1], WORM_KICK[0] * jit(w, 0.15), WORM_KICK[1] * jit(w, 0.1)); ev(w, 'holeOut');
    } else if (w.hold === 'station' && w.holdT >= K.STATION_HOLD) {
      w.hold = ''; enterRail(w, THROW, 260); ev(w, 'holeOut');
    }
    void g;
  }
  function timers(w) {
    const g = w.g;
    if (!g.inPlay) return;
    // fuel: one lamp every FUEL_STEP while a ball is in play
    if (g.fuel > 0) {
      g.fuelT += DT;
      if (g.fuelT >= K.FUEL_STEP) {
        g.fuelT = 0; g.fuel--; ev(w, 'fuelDrop');
        if (g.fuel === 1) note(w, 'Low fuel', 'warn');
        if (g.fuel === 0) { if (g.mission) abortMission(w, 'fuel'); else note(w, 'Out of fuel: refuel to accept a mission', 'warn'); }
      }
    }
    if (g.bumperLv > 1) { g.bumperT += DT; if (g.bumperT >= K.BUMP_DECAY) { g.bumperT = 0; g.bumperLv--; } }
    if (g.thrustLv > 1) { g.thrustT += DT; if (g.thrustT >= K.THRUST_DECAY) { g.thrustT = 0; g.thrustLv--; } }
    if (g.badgeLv > 0) { g.badgeT += DT; if (g.badgeT >= K.BADGE_DECAY) { g.badgeT = 0; g.badgeLv--; } }
    if (g.boost > 0) { g.boostT += DT; if (g.boostT >= K.BOOST_TIME) { g.boostT = 0; g.boost = 0; note(w, 'Booster out', 'ladder');
      const st = curStep(g); if (st && st.needBoost) { g.mission.step = 0; g.mission.count = 0; } } }
    if (g.orbitLv > 0) { g.orbitT += DT; if (g.orbitT >= K.ORBIT_DECAY) { g.orbitT = 0; g.orbitLv--; } }
    for (let b = 1; b < 3; b++) if (w.dropT[b] > 0 && w.t >= w.dropT[b]) { w.dropT[b] = -1; for (let k = 0; k < 3; k++) w.drops[b * 3 + k] = 1; }
    w.stats.ballTime += DT;
  }
  function drain(w) {
    const g = w.g; shot(w, 'drain');
    w.rail = -1; w.hold = '';
    if (g.saveT > w.t) {
      // re-launch: the ball comes back to the tube, nothing is lost
      g.saveT = -1; w.stats.saves++; note(w, 'Re-launch: ball saved', 'guard'); ev(w, 'save');
      toPlunger(w); g.skillOK = false; return;
    }
    w.stats.drains++; w.stats.balls++;
    abortMission(w, 'drain');
    resetFlags(w);
    score(w, g.bonus);
    note(w, 'Bonus ' + fmt(g.bonus), 'score');
    if (g.boost < 4) g.bonus = 25000;
    g.ballsLeft--; g.inPlay = false; g.guardT = -1; g.ebT = -1;
    w.phase = 'drain'; w.timer = 0; ev(w, 'drain');
  }

  function tick(w, dt) {
    w.acc += Math.min(dt, 0.1);
    while (w.acc >= DT) { stepOnce(w); w.acc -= DT; }
  }
  function steps(w, n) { for (let i = 0; i < n; i++) stepOnce(w); }

  // The line of text that tells the player what to do next.
  function missionText(w) {
    const g = w.g;
    if (w.phase === 'ready') return g.skillOK ? 'Hold Space, let go: stop on the third lamp for the skill shot' : 'Hold Space, let go to launch';
    if (w.phase === 'docked') return 'Docked: level ' + g.level + ' complete';
    if (w.phase === 'over') return 'Game over';
    let s;
    if (g.altitude >= 12) s = 'Dock lit: shoot the loop';
    else if (g.mission) {
      const def = missionDef(g), st = curStep(g), m = g.mission;
      if (st.lanes) s = def.name + ': ' + (g.lanes[0] + g.lanes[1] + g.lanes[2]) + ' of 3 comms lanes lit';
      else if (st.n > 1) s = def.name + ': ' + m.count + ' of ' + st.n + ' ' + st.what;
      else s = def.name + ': ' + st.what;
    } else if (g.selected >= 0) s = (g.fuel > 0 ? 'Launch ramp to accept: ' : 'Refuel to accept: ') + MISSIONS[tierOf(g.level)][g.selected].name;
    else s = 'Hit the flags to pick a mission';
    if (g.fuel <= 1 && w.phase === 'play' && g.inPlay) s = (g.fuel === 0 ? 'Out of fuel' : 'Low fuel') + '   ·   ' + s;
    return s;
  }
  // Which shots the table should light for the player, with the colour family.
  function litShots(w) {
    const g = w.g, out = {};
    if (g.altitude >= 12) out.loop = 'green';
    if (g.mission) { const st = curStep(g); for (const s of st.shots) out[s] = out[s] || 'white'; }
    else if (g.selected >= 0 && g.fuel > 0) out.ramp = 'white';
    else if (g.selected < 0) out.flags = 'white';
    if (g.fuel <= 2) { out.fuel = out.fuel || 'amber'; out.truck = out.truck || 'amber'; }
    return out;
  }

  return { K, DT, FL, SEG, CIRC, RAILS, TUBE, RAMP, LOOP, DOCKR, LOOPRET, CHUTE, THROW, DRAW,
    OUTER, DECK, GUIDES, SLINGS, FUEL_C, FUEL_LW, FUEL_RW, VALVES, ORBIT_C, ORBIT_IN, ORBIT_OUT, STATION, SPINNER, SATS,
    BUMPERS, THRUSTERS, BEACON_X, LANE_X, LANE_Y, DROPS, STANDS, FLAGS, BADGES, BOOSTER, TRUCK, SHIELDS,
    WORM, WORM_CAP, WORM_EXIT, DECK_HOLE, INLANES, OUTLANES, TUBE_LAMPS, LOOP_X, LOOP_CY, LOOP_R, DOCK_P,
    MISSIONS, AWARD, tierOf, fmt,
    create, clone, setKeys, setPlunger, launch, tick, steps, stepOnce, railPos, missionText, litShots, curStep, missionDef, toPlunger, dock,
    _rules: { hitBumper, hitThruster, passLane, passBeacon, passValve, hitDrop, hitStand, spin, madeRamp, madeOrbit, madeLoop, mev, startMission, completeMission, nextLevel, drain } };
})();

if (typeof module === 'object' && module.exports) { module.exports = SIM; return; }

// ============================================================
// PAGE
// ============================================================
const UI = root.ZAM_UI;
const K = SIM.K;

// ---------- MODE ----------
// A zero-wide first frame must not read as a phone (DESIGN-SYSTEM 2).
const MODE = (matchMedia('(pointer: coarse)').matches ||
              (window.innerWidth > 0 && window.innerWidth < 768)) ? 'mobile' : 'desktop';
document.body.classList.add('mode-' + MODE);

// ---------- THE 3D TABLE ----------
// The table is drawn in 3D (render3d.js, three.js) on a WebGL canvas UNDER
// this one; this canvas then draws only the chrome (the band, the mission
// line, notes, cards, the phone's plunger button) on a clear background. The
// flat table below stays: ?flat=1 shows it, and it is what a browser without
// WebGL gets. It also shows while the 3D module is still arriving.
const FLAT = /[?&]flat=1(&|$)/.test(location.search);
const glCanvas = document.getElementById('table3d');
let r3d = null;
// The painting, asked for now so it is on its way while three.js loads; it
// is not needed until the 3D table exists, so it goes at low priority.
const PF_IMG = FLAT ? null : new Image();
if (PF_IMG) { try { PF_IMG.fetchPriority = 'low'; } catch (_) {} PF_IMG.decoding = 'async'; PF_IMG.src = './art/playfield-L1.jpg'; }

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
  if (MODE === 'mobile') { gameWrap.style.width = window.innerWidth + 'px'; gameWrap.style.height = window.innerHeight + 'px'; return; }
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
const sfx = root.ZSFX ? root.ZSFX.create({ storageKey: 'zam.climb.sfx' }) : null;
function playEvents(w) {
  if (!sfx || !soundOn) { w.events.length = 0; return; }
  let n = 0;
  for (const e of w.events) {
    if (n > 3) break;
    if (e === 'flip') { sfx.tone(150, 0.035, 0.07, 'square'); n++; }
    else if (e === 'bump') { sfx.tone(520, 0.05, 0.07, 'square'); n++; }
    else if (e === 'sling') { sfx.tone(300, 0.04, 0.07, 'square'); n++; }
    else if (e === 'drop') { sfx.play('drop'); n++; }
    else if (e === 'stand') { sfx.play('pop'); n++; }
    else if (e === 'lane' || e === 'valve') { sfx.play('ping'); n++; }
    else if (e === 'spin') { sfx.play('tick'); n++; }
    else if (e === 'tick') { sfx.play('click'); n++; }
    else if (e === 'ramp' || e === 'orbit' || e === 'loop' || e === 'chute') { sfx.play('unlock'); n++; }
    else if (e === 'rampFail') { sfx.play('land'); n++; }
    else if (e === 'plunge') { sfx.tone(200, 0.08, 0.08, 'triangle'); n++; }
    else if (e === 'launch') { sfx.play('start'); n++; }
    else if (e === 'hole' || e === 'worm') { sfx.play('drop'); n++; }
    else if (e === 'holeOut' || e === 'kick') { sfx.play('thump'); n++; }
    else if (e === 'mission' || e === 'extra') { sfx.play('success'); n++; }
    else if (e === 'select' || e === 'accept' || e === 'upgrade' || e === 'fuel') { sfx.play('finish'); n++; }
    else if (e === 'abort') { sfx.play('error'); n++; }
    else if (e === 'drain') { sfx.play('fail'); n++; }
    else if (e === 'win' || e === 'dock') { sfx.play('win'); n++; }
    else if (e === 'save') { sfx.play('unlock'); n++; }
  }
  w.events.length = 0;
}

// ---------- ANALYTICS ----------
const NOOP = { init(){}, gameStart(){}, levelStart(){}, levelComplete(){}, levelRestart(){}, hintUsed(){} };
const T = () => (root.ZAM_TRACK || NOOP);
T().init('climb');

// ---------- COLOURS ----------
// Chrome takes tokens (shared/tokens.css), restated because canvas cannot read
// CSS variables. The table is game art, coloured by system as in the v13 plan.
const C = {
  bgTop: '#1A2A45', bgMid: '#131F36', bgBot: '#0E1726',
  card: '#131F36', cardLine: 'rgba(255,255,255,0.12)', scrim: 'rgba(10,16,28,',
  ink72: 'rgba(255,255,255,0.72)', ink82: 'rgba(255,255,255,0.82)', ink90: 'rgba(255,255,255,0.90)', ink92: 'rgba(255,255,255,0.92)',
  white: '#FFFFFF', accent: '#C24A39', accentText: '#FF6B5C',
  // game art
  cabinet: '#0E1726', field: '#132A3B', field2: '#1B3650', tube: '#0F2230',
  wall: '#D8D2C4', wallLo: '#A9A396', art: '#1D3A52', gantry: '#2E4C66',
  amber: '#E8B22E', red: '#E0574A', green: '#57D38C', blue: '#5AA2EE', violet: '#B79AF2', orange: '#F0904A', paper: '#F1ECE1',
  ballHi: '#FFFFFF', ballLo: '#B9C2CF',
};
// an unlit lamp is the same colour, dark
function dark(hex, k) {
  const n = parseInt(hex.slice(1), 16), f = parseInt(C.field.slice(1), 16);
  const m = (s) => Math.round(((n >> s) & 255) * k + ((f >> s) & 255) * (1 - k));
  return 'rgb(' + m(16) + ',' + m(8) + ',' + m(0) + ')';
}
const BUMP_COL = [C.blue, C.green, C.amber, C.red];   // meteor and thruster levels 1-4
// Chrome tokens (shared/tokens.css), restated because canvas cannot read CSS variables.
// The panel, the band and the notes take ONLY these; the table's own colours above are game art.
const TK = { sun: '#FFD23F', green: '#5DD39E', tint10: 'rgba(255,255,255,0.10)', tint12: 'rgba(255,255,255,0.12)' };

// ---------- LAYOUT ----------
const SIDE_PAD = () => (MODE === 'mobile' ? 16 : 30);
const BAND = () => (MODE === 'mobile' ? 64 : 56);      // the control row
// Desktop: the band holds only the controls; the read-out and the mission live in the side panel.
// Phone: one band, three rows: the controls and score, the mission line, the fuel and altitude gauges.
const topBand = () => (MODE === 'mobile' ? BAND() + 32 + 24 : BAND());
const PANEL_W = 224, PANEL_GAP = 14;                    // desktop: Space Cadet's panel, at the right of the table
const botPad = () => (MODE === 'mobile' ? 64 : 0);
const WX0 = 30, WX1 = 606, WY0 = 12, WY1 = 1106, WW = WX1 - WX0, WH = WY1 - WY0;
let view = { x: 0, y: 0, w: 0, h: 0, s: 1, ox: 0, oy: 0, scroll: true };
let camTop = WY1, camReady = false, pills = [], plungerBtn = null, panel = null, panelUsed = 0;
function layout() {
  const vx = SIDE_PAD(), vy = topBand();
  const vw = MODE === 'mobile' ? Math.max(60, LW - SIDE_PAD() * 2) : Math.max(60, LW - SIDE_PAD() * 2 - PANEL_W - PANEL_GAP);
  const vh = Math.max(60, LH - topBand() - botPad() - (MODE === 'mobile' ? 0 : 8));
  panel = MODE === 'mobile' ? null : { x: LW - SIDE_PAD() - PANEL_W, y: topBand() + 2, w: PANEL_W, h: LH - topBand() - 2 - 24 };
  // Desktop shows the whole table, as Space Cadet did: you cannot aim at a ramp
  // you cannot see. Fitting the width instead showed 420 of its 1,100 units and
  // left every shot above the top of the frame while the ball sat on a flipper.
  // A phone fits the width, which on most phones is the whole table anyway.
  const s = MODE === 'mobile' ? vw / WW : Math.min(vw / WW, vh / WH);
  const scroll = WH * s > vh + 0.5;
  view = { x: vx, y: vy, w: vw, h: vh, s, ox: vx + (vw - WW * s) / 2, oy: scroll ? vy : vy + (vh - WH * s) / 2, scroll };
  plungerBtn = MODE === 'mobile' ? { cx: LW - SIDE_PAD() - UI.PILL.iconW / 2, cy: LH - botPad() / 2, r: UI.PILL.iconW / 2 } : null;
  if (r3d) {
    // the 3D table shows all of itself in the same rect, on the same Portal wash
    view.scroll = false;
    glCanvas.style.background = 'radial-gradient(110% ' + (110 * LW / LH).toFixed(3) + '% at 32% 0%, ' + C.bgTop + ' 0%, ' + C.bgMid + ' 60%, ' + C.bgBot + ' 100%)';
    r3d.layout(LW, LH, { x: vx, y: vy, w: vw, h: vh }, DPR);
  } else buildCaches();
}
// table units to the frame; on the 3D table, a point on the playfield (or h above it)
const W2S = (x, y, h) => (r3d ? r3d.project(x, y, h || 0) : [view.ox + (x - WX0) * view.s, view.oy + (y - (view.scroll ? camTop : WY0)) * view.s]);

// ---------- STATE ----------
let world = SIM.create({ seed: (Date.now() >>> 0) });
let card = 'rules';          // 'rules' | 'over' | null
let rulesScroll = 0, firstLaunchDone = false, overShown = false, soundOn = sfx ? sfx.isOn() : false;
function restart() {
  world = SIM.create({ seed: (Date.now() >>> 0) });
  firstLaunchDone = false; overShown = false; heldL.clear(); heldR.clear(); heldP.clear(); keyL = keyR = keyP = false; camReady = false; lvlSeen = 1;
}

// ---------- THE TABLE: static art, drawn once per layout ----------
let tableCache = null, railCache = null, cacheS = 0;
function pathOf(g, pts, close) { g.beginPath(); g.moveTo(pts[0][0], pts[0][1]); for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]); if (close) g.closePath(); }
function strokePoly(g, pts, w, col) { pathOf(g, pts); g.lineWidth = w; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round'; g.stroke(); }
function newCache() {
  const s = view.s * SCALE;
  const cv = document.createElement('canvas'); cv.width = Math.ceil(WW * s); cv.height = Math.ceil(WH * s);
  const g = cv.getContext('2d'); g.setTransform(s, 0, 0, s, -WX0 * s, -WY0 * s);
  return [cv, g];
}
function buildCaches() {
  const s = view.s * SCALE;
  if (tableCache && Math.abs(cacheS - s) < 1e-6) return;
  cacheS = s;
  let g;
  [tableCache, g] = newCache();
  // the cabinet, then the playfield inside the outer wall, and the plunger tube beside it
  g.fillStyle = C.cabinet; g.fillRect(WX0 - 10, WY0 - 10, WW + 20, WH + 20);
  g.fillStyle = C.tube; g.fillRect(560, 60, 40, 1052);
  pathOf(g, SIM.OUTER.concat([[560, 1112], [40, 1112]]), true); g.fillStyle = C.field; g.fill();
  g.fillStyle = C.tube; g.beginPath(); g.moveTo(560, 1112); g.lineTo(560, 150); g.quadraticCurveTo(560, 30, 440, 30); g.lineTo(560, 14); g.lineTo(600, 60); g.lineTo(600, 1112); g.closePath(); g.fill();
  // the flame trench: the drain, warm under the flippers
  const tg = g.createLinearGradient(0, 1060, 0, 1112); tg.addColorStop(0, 'rgba(224,87,74,0)'); tg.addColorStop(1, 'rgba(224,87,74,0.35)');
  g.fillStyle = tg; g.fillRect(40, 1060, 520, 52);
  // the upper deck
  pathOf(g, SIM.DECK, true); g.fillStyle = C.field2; g.fill();
  // lanes that carry a colour: the fuel line (amber), the orbit (blue)
  g.globalAlpha = 0.16; strokePoly(g, SIM.FUEL_C, 40, C.amber); strokePoly(g, SIM.ORBIT_C, 42, C.blue); g.globalAlpha = 1;
  // the painted rocket (fuel gauge) and the gantry (altitude)
  const rk = [[288, 450], [304, 476], [314, 530], [316, 790], [342, 850], [314, 838], [288, 846], [262, 838], [234, 850], [260, 790], [262, 530], [272, 476]];
  pathOf(g, rk, true); g.fillStyle = C.art; g.fill();
  g.strokeStyle = C.gantry; g.lineWidth = 3; g.lineCap = 'round';
  for (const x of [336, 360]) { g.beginPath(); g.moveTo(x, 560); g.lineTo(x, 880); g.stroke(); }
  for (let y = 570; y < 876; y += 26) { g.beginPath(); g.moveTo(336, y); g.lineTo(360, y + 13); g.stroke(); }
  // walls: a light band with a shadow on the floor side (value, not outline)
  g.save(); g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 6 * SCALE; g.shadowOffsetX = 1.5 * SCALE; g.shadowOffsetY = 3 * SCALE;
  for (const wl of SIM.DRAW.walls) strokePoly(g, wl.pts, wl.w, C.wall);
  g.restore();
  for (const wl of SIM.DRAW.walls) { strokePoly(g, wl.pts, Math.max(1.2, wl.w * 0.35), 'rgba(255,255,255,0.55)'); }
  // the slingshots: filled, lit from the top left
  for (const sl of SIM.SLINGS) {
    const gr = g.createLinearGradient(sl[0][0], sl[0][1], sl[2][0], sl[2][1]); gr.addColorStop(0, '#EDE7DA'); gr.addColorStop(1, '#9F9A8E');
    pathOf(g, sl, true); g.fillStyle = gr; g.fill();
  }
  for (const p of SIM.DRAW.posts) { g.fillStyle = C.wall; g.beginPath(); g.arc(p[0], p[1], p[2] + 1, 0, Math.PI * 2); g.fill(); }
  // holes: a dark well inside a coloured rim (the rim filled, not stroked)
  hole(g, SIM.WORM[0], SIM.WORM[1], 13, 21, C.red);
  hole(g, SIM.WORM_EXIT[0], SIM.WORM_EXIT[1], 8, 13, C.paper);
  hole(g, SIM.STATION[0], SIM.STATION[1], 14, 21, C.blue);
  hole(g, SIM.DECK_HOLE[0], SIM.DECK_HOLE[1], 13, 18, C.paper);
  // rollovers in the inlanes and outlanes: small dark marks
  for (const p of SIM.INLANES.concat(SIM.OUTLANES)) { g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(p[0], p[1], 6, 0, Math.PI * 2); g.fill(); }

  // ---- the raised rails, cached on their own layer (drawn above the ball on the floor) ----
  [railCache, g] = newCache();
  const R = SIM.RAILS, P = (r) => Array.from({ length: r.n }, (_, i) => [r.X[i], r.Y[i]]);
  const shadow = (pts, w) => { g.save(); g.translate(5, 9); strokePoly(g, pts, w, 'rgba(0,0,0,0.38)'); g.restore(); };
  // the launch tube
  const tube = P(SIM.TUBE);
  shadow(tube, 26); strokePoly(g, tube, 26, '#2F4A62'); strokePoly(g, tube, 14, '#3C5A74');
  // the bonus chute and the loop's way back: raised wires
  for (const r of [SIM.CHUTE, SIM.LOOPRET, SIM.THROW]) {
    const pts = P(r);
    shadow(pts, 10);
    for (const d of [-5, 5]) { const off = pts.map((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / L * d, p[1] + (b[0] - a[0]) / L * d]; }); strokePoly(g, off, 2.4, '#CFC9BC'); }
  }
  // the dock ramp, the loop and the launch ramp: white plastic over the table
  for (const [r, w] of [[SIM.DOCKR, 18], [SIM.LOOP, 22], [SIM.RAMP, 30]]) {
    const pts = P(r);
    shadow(pts, w);
    strokePoly(g, pts, w, 'rgba(233,228,216,0.82)');
    strokePoly(g, pts, w * 0.45, 'rgba(255,255,255,0.35)');
  }
  // the entrance flaps: the ramp and loop mouths
  for (const r of [SIM.RAMP, SIM.LOOP]) {
    const [a, b] = r.gate, t = r.t0, side = r === SIM.RAMP ? 44 : 36;
    g.fillStyle = 'rgba(233,228,216,0.9)';
    g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.lineTo(b[0] + t[0] * side, b[1] + t[1] * side); g.lineTo(a[0] + t[0] * side, a[1] + t[1] * side); g.closePath();
    g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1;
    strokePoly(g, [a, [a[0] + t[0] * side, a[1] + t[1] * side]], 5, C.wall); strokePoly(g, [b, [b[0] + t[0] * side, b[1] + t[1] * side]], 5, C.wall);
  }
}
function hole(g, x, y, r, rim, col) {
  g.fillStyle = col; g.beginPath(); g.arc(x, y, rim, 0, Math.PI * 2); g.fill();
  const hg = g.createRadialGradient(x - 3, y - 4, 2, x, y, r); hg.addColorStop(0, '#000000'); hg.addColorStop(1, '#16202E');
  g.fillStyle = hg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
}

// ---------- LAMPS ----------
// Lit: bright, with a tight halo. Unlit: the same colour, dark. Steady; the
// few that blink do so at 1 Hz and are small.
function lamp(x, y, r, col, lit) {
  if (lit) {
    ctx.beginPath(); ctx.arc(x, y, r * 1.9, 0, Math.PI * 2);
    const hg = ctx.createRadialGradient(x, y, r * 0.7, x, y, r * 1.9); hg.addColorStop(0, hexA(col, 0.5)); hg.addColorStop(1, hexA(col, 0));
    ctx.fillStyle = hg; ctx.fill();
    const cg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.1, x, y, r);
    cg.addColorStop(0, '#FFFFFF'); cg.addColorStop(0.45, col); cg.addColorStop(1, col);
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = dark(col, 0.42); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
}
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')'; }
const blinkOn = (t) => Math.floor(t * 2) % 2 === 0;      // 1 Hz: on half a second, off half a second
// Which lamps are lit, decided once for both tables: the flat one and the 3D one
// read the same answer, so they can never disagree.
const LS = { fuel: [0, 0, 0, 0, 0, 0], alt: new Array(12).fill(false), dock: false, tube: [0, 0, 0, 0, 0, 0], lanes: [0, 0, 0], beacons: [0, 0, 0],
  valves: [0, 0, 0, 0, 0, 0], sats: [0, 0, 0, 0, 0], badges: [0, 0, 0], boost: [0, 0, 0, 0], flagSel: [0, 0, 0], chute: false, truck: [0, 0, 0],
  kick: [false, false], save: false, eb: false, shields: [[0, 0, 0], [0, 0, 0]], arrows: null };
function lampState(w) {
  const g = w.g, t = w.t;
  for (let i = 0; i < 6; i++) LS.fuel[i] = g.fuel > i && !(g.fuel === 1 && i === 0 && w.phase === 'play' && g.inPlay && !blinkOn(t));
  for (let i = 0; i < 12; i++) LS.alt[i] = g.altitude > i;
  LS.dock = g.altitude >= 12;
  for (let i = 0; i < 6; i++) LS.tube[i] = g.tubeTop > i && !g.inPlay;
  for (let i = 0; i < 3; i++) { LS.lanes[i] = !!g.lanes[i]; LS.beacons[i] = !!g.beacons[i]; LS.badges[i] = g.badgeLv > i; LS.flagSel[i] = !g.mission && (g.selected === i || g.selected === 3); LS.truck[i] = !!(g.truck && g.truck[i]); }
  for (let i = 0; i < 6; i++) LS.valves[i] = g.fuel > i;
  for (let i = 0; i < 5; i++) LS.sats[i] = g.orbitLv > i;
  for (let i = 0; i < 4; i++) LS.boost[i] = g.boost > i;
  LS.chute = !!g.chuteLit;
  LS.kick[0] = !!g.kick[0]; LS.kick[1] = !!g.kick[1];
  LS.save = g.saveT > t && g.inPlay;
  LS.eb = g.ebT > t && blinkOn(t);
  for (let sd = 0; sd < 2; sd++) for (let i = 0; i < 3; i++) LS.shields[sd][i] = !!g.shields[sd][i];
  LS.arrows = SIM.litShots(w);
  return LS;
}

// arrow inserts in front of each shot: [x, y, angle] pointing the way to shoot
const ARROWS = {
  ramp: [[190, 742, -1.98], [200, 774, -1.98]], loop: [[414, 746, -1.16], [404, 776, -1.16]], orbit: [[476, 742, -1.06], [462, 768, -1.06]],
  fuel: [[136, 806, -2.16], [152, 830, -2.16]], flags: [[214, 600, -1.93]], badges: [[358, 452, -1.57]], booster: [[432, 524, -1.12]],
  truck: [[222, 398, -1.88]], wormhole: [[222, 758, -1.92]], shieldR: [[524, 872, 0]], outlanes: [[64, 900, 1.57], [536, 900, 1.57]],
};
function chevron(x, y, a, sz, col) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(sz * 0.6, 0); ctx.lineTo(-sz * 0.4, -sz * 0.65); ctx.lineTo(-sz * 0.4, -sz * 0.24); ctx.lineTo(sz * 0.04, 0);
  ctx.lineTo(-sz * 0.4, sz * 0.24); ctx.lineTo(-sz * 0.4, sz * 0.65); ctx.closePath(); ctx.fill(); ctx.restore();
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
function capsule(x, y, dx, dy, h, r, col, colLo) {
  const g = ctx.createLinearGradient(x, y - r - 4, x, y + r + 4); g.addColorStop(0, col); g.addColorStop(1, colLo || col);
  ctx.strokeStyle = g; ctx.lineWidth = r * 2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x - dx * h, y - dy * h); ctx.lineTo(x + dx * h, y + dy * h); ctx.stroke();
}
function drawBall(x, y, r) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)'; ctx.shadowBlur = 6 * SCALE; ctx.shadowOffsetX = 2 * SCALE; ctx.shadowOffsetY = 3 * SCALE;
  const bg = ctx.createRadialGradient(x - r * 0.4, y - r * 0.45, r * 0.1, x, y, r);
  bg.addColorStop(0, C.ballHi); bg.addColorStop(1, C.ballLo);
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}
function drawTable(now) {
  const w = world, g = w.g, t = w.t;
  ctx.save();
  ctx.beginPath(); ctx.rect(view.x, view.y, view.w, view.h); ctx.clip();
  const top = view.scroll ? camTop : WY0;
  const blit = (cv) => { const [sx, sy] = W2S(WX0, WY0); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(cv, Math.round(sx * SCALE), Math.round(sy * SCALE)); ctx.restore(); };
  if (tableCache) blit(tableCache);
  ctx.save();
  ctx.translate(view.ox - WX0 * view.s, view.oy - top * view.s);
  ctx.scale(view.s, view.s);
  const L = lampState(w), lit = L.arrows;

  // arrow inserts: white for the mission, green for the dock, amber for fuel
  const ARC = { white: C.paper, green: C.green, amber: C.amber };
  for (const [k, list] of Object.entries(ARROWS)) {
    const on = lit[k], col = on ? ARC[on] : null;
    for (const [x, y, a] of list) {
      if (on) { ctx.save(); ctx.shadowColor = hexA(col === C.paper ? '#FFFFFF' : col, 0.8); ctx.shadowBlur = 6 * SCALE; chevron(x, y, a, 16, col); ctx.restore(); }
      else chevron(x, y, a, 16, k === 'outlanes' || k === 'shieldR' ? 'rgba(224,87,74,0.18)' : 'rgba(241,236,225,0.14)');
    }
  }
  // the fuel gauge on the rocket: six amber lamps (the last one blinks when it is all that is left)
  for (let i = 0; i < 6; i++) lamp(288, 772 - i * 40, 8, C.amber, L.fuel[i]);
  // altitude: twelve green lamps up the gantry
  for (let i = 0; i < 12; i++) lamp(348, 862 - i * 26, 6.5, C.green, L.alt[i]);
  // the dock, top right: lit when the gantry is full
  for (let k = 0; k < 10; k++) { const a = k * Math.PI / 5; lamp(SIM.DOCK_P[0] + Math.cos(a) * 30, SIM.DOCK_P[1] + Math.sin(a) * 30, 4, C.green, L.dock); }
  ctx.fillStyle = L.dock ? hexA(C.green, 0.35) : 'rgba(87,211,140,0.08)'; ctx.beginPath(); ctx.arc(SIM.DOCK_P[0], SIM.DOCK_P[1], 20, 0, Math.PI * 2); ctx.fill();
  // skill shot countdown lamps along the tube
  for (let i = 0; i < 6; i++) lamp(578, 1062 - SIM.TUBE_LAMPS[i], i === 2 ? 7 : 5.5, i === 2 ? C.paper : '#9FB3C8', L.tube[i]);
  // comms lanes and beacon lanes (orange: upgrades)
  for (let i = 0; i < 3; i++) lamp(SIM.LANE_X[i], SIM.LANE_Y, 7, C.orange, L.lanes[i]);
  for (let i = 0; i < 3; i++) lamp(SIM.BEACON_X[i], 82, 6.5, C.orange, L.beacons[i]);
  // fuel valves along the fuel line (the top one is the big one)
  for (let i = 0; i < 6; i++) lamp(SIM.VALVES[i][0], SIM.VALVES[i][1], i === 5 ? 8 : 6, C.amber, L.valves[i]);
  // orbit satellites (blue)
  for (let i = 0; i < 5; i++) lamp(SIM.SATS[i][0], SIM.SATS[i][1], 6.5, C.blue, L.sats[i]);
  // badge lamps and booster stages (violet: award ladders)
  for (let i = 0; i < 3; i++) lamp(340 + i * 18, 372 + i * 4, 5.5, C.violet, L.badges[i]);
  for (let i = 0; i < 4; i++) lamp(414 + (i * 0.42) * 30, 420 + i * 30 * 0.91 + 6, 5.5, C.violet, L.boost[i]);
  // the selected mission, beside the flags: one lamp per flag, all three for the big one
  for (let i = 0; i < 3; i++) { const f = SIM.FLAGS[i]; lamp(f[0] - 26, f[1] + 2, 5, C.paper, L.flagSel[i]); }
  // the bonus chute lamp, and the fuel truck's three
  lamp(72, 870, 6.5, C.amber, L.chute);
  for (let i = 0; i < 3; i++) { const tk = SIM.TRUCK[i]; lamp(tk[0] - 20, tk[1] + 4, 4.5, C.amber, L.truck[i]); }
  // protection (red): kickbacks, re-launch, pad guard, extra-ball outlanes
  lamp(64, 1000, 7, C.red, L.kick[0]); lamp(536, 1000, 7, C.red, L.kick[1]);
  lamp(300, 1010, 7, C.red, L.save);
  for (const x of [64, 536]) lamp(x, 968, 5, C.paper, L.eb);
  for (let sd = 0; sd < 2; sd++) for (let i = 0; i < 3; i++) { const sh = SIM.SHIELDS[sd][i]; lamp(sh[0] + (sd ? -16 : 16), sh[1], 4, C.red, L.shields[sd][i]); }

  // drop targets: up, a lit face; down, a dark slot
  const bankCol = [C.paper, C.violet, C.violet];
  for (let i = 0; i < SIM.DROPS.length; i++) {
    const d = SIM.DROPS[i], col = bankCol[Math.floor(i / 3)];
    if (w.drops[i]) capsule(d[0], d[1], d[2], d[3], d[4], 5, col, dark(col, 0.75));
    else capsule(d[0], d[1], d[2], d[3], d[4], 3, 'rgba(0,0,0,0.45)');
  }
  // standups: fuel truck (amber) and shields (red), flashing when struck
  for (let i = 0; i < SIM.STANDS.length; i++) {
    const s = SIM.STANDS[i], col = i < 3 ? C.amber : C.red, fl = t - w.standT[i] < 0.15;
    capsule(s[0], s[1], s[2], s[3], s[4], 4.5, fl ? '#FFFFFF' : col, dark(col, 0.7));
  }
  // the spinner across the orbit's mouth: a bar that turns
  {
    const [a, b] = SIM.SPINNER, ph = Math.abs(Math.cos(w.spinA * 1.3 + w.spinV * t * 6));
    const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2;
    ctx.strokeStyle = C.blue; ctx.lineCap = 'round'; ctx.lineWidth = 3 + 4 * ph;
    ctx.beginPath(); ctx.moveTo(a[0] + (mx - a[0]) * 0.1, a[1] + (my - a[1]) * 0.1); ctx.lineTo(b[0] + (mx - b[0]) * 0.1, b[1] + (my - b[1]) * 0.1); ctx.stroke();
  }
  // meteor bumpers and the deck's thrusters: the cap colour is the level
  const bump = (x, y, r, lv, flashT, big) => {
    const col = BUMP_COL[lv - 1], fl = Math.max(0, 1 - (t - flashT) / 0.15);
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 6 * SCALE; ctx.shadowOffsetY = 3 * SCALE;
    ctx.fillStyle = dark(col, 0.55); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); ctx.restore();
    const cg = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, 1, x, y, r * 0.78);
    cg.addColorStop(0, fl > 0 ? '#FFFFFF' : '#F6F2EA'); cg.addColorStop(1, fl > 0 ? col : dark(col, 0.95));
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(x, y, r * 0.74, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r * (big ? 0.3 : 0.34), 0, Math.PI * 2); ctx.fill();
  };
  SIM.BUMPERS.forEach(([x, y], i) => bump(x, y, 27, g.bumperLv, w.bumpT[i], true));
  SIM.THRUSTERS.forEach(([x, y], i) => bump(x, y, 15, g.thrustLv, w.thrT[i], false));
  // slingshots flash when they fire
  SIM.SLINGS.forEach((sl, i) => { const fl = Math.max(0, 1 - (t - w.slingT[i]) / 0.12); if (fl > 0) { pathOf(ctx, sl, true); ctx.fillStyle = 'rgba(255,255,255,' + (0.7 * fl).toFixed(2) + ')'; ctx.fill(); } });
  // the pad guard post, risen between the flippers
  if (g.guardT > t) { ctx.save(); ctx.shadowColor = hexA(C.red, 0.8); ctx.shadowBlur = 6 * SCALE; ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(300, 1090, 7, 0, Math.PI * 2); ctx.fill(); ctx.restore(); }
  // the plunger
  { const py = 1080 + w.pull * 26; ctx.fillStyle = '#8A97A8'; ctx.fillRect(573, py, 10, 30); ctx.fillStyle = '#C9D2DF'; ctx.fillRect(570, py - 2, 16, 6); }
  // flippers: the live ones bright, a light band along the top
  for (let i = 0; i < SIM.FL.length; i++) {
    const f = SIM.FL[i], live = !!w.fn[i];
    const p = flipperPath(f, w.fa[i]);
    const fg = ctx.createLinearGradient(f.px, f.py - f.r1, f.px, f.py + f.r1 + 12);
    fg.addColorStop(0, live ? '#FFFFFF' : '#C9C3B6'); fg.addColorStop(1, live ? '#DCD6CA' : '#A39E93');
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,0.5)'; ctx.shadowBlur = 5 * SCALE; ctx.shadowOffsetY = 2.5 * SCALE;
    ctx.fillStyle = fg; ctx.fill(p); ctx.restore();
    ctx.fillStyle = C.red; ctx.beginPath(); ctx.arc(f.px, f.py, 4, 0, Math.PI * 2); ctx.fill();
  }
  // the ball on the floor (or sinking into a hole) goes under the rails
  const onRail = w.rail >= 0 && w.phase !== 'ready' && SIM.RAILS[w.rail] !== SIM.TUBE;
  const inTube = w.rail >= 0 && SIM.RAILS[w.rail] === SIM.TUBE;
  if (!onRail && !inTube && w.phase !== 'drain' && w.phase !== 'over') {
    let r = K.R;
    if (w.hold) r = K.R * (0.6 + 0.4 * Math.abs(Math.cos(w.holdT * 4)));
    drawBall(w.x, w.y, r);
  }
  ctx.restore();
  // the raised layer
  if (railCache) blit(railCache);
  ctx.save();
  ctx.translate(view.ox - WX0 * view.s, view.oy - top * view.s);
  ctx.scale(view.s, view.s);
  // the dock ramp glows green when the dock is lit
  if (g.altitude >= 12) { const r = SIM.DOCKR; ctx.save(); ctx.globalAlpha = 0.35 + 0.15 * (blinkOn(t) ? 1 : 0); strokePoly(ctx, Array.from({ length: r.n }, (_, i) => [r.X[i], r.Y[i]]), 10, C.green); ctx.restore(); }
  if (onRail || inTube || w.phase === 'ready') {
    const r = SIM.RAILS[w.rail >= 0 ? w.rail : SIM.TUBE.id];
    const u = Math.max(0, Math.min(1, w.rs_ / r.L)), el = r.elev(u);
    drawBall(w.x, w.y, K.R * (1 + 0.22 * el));
  }
  ctx.restore();
  drawAwards(w);
  ctx.restore();
}
// the latest award, a line at the top of the view, and the banner when a level docks
function drawAwards(w) {
  const nt = w.notes[w.notes.length - 1];
  if (nt && w.t - nt.t < 2.2 && !card) drawNote(nt);
  if (w.phase === 'docked') drawBanner('Docked: level ' + w.g.level + ' complete', 'Next: level ' + (w.g.level + 1) + ', the same pad with harder missions');
}
const NOTE_COL = { big: C.white, warn: C.accentText, fuel: TK.sun, mission: C.white, ladder: C.ink92, orbit: C.ink92, guard: C.accentText, up: C.ink92, score: C.ink92 };
function drawNote(nt) {
  ctx.font = '600 16px Inter, sans-serif';
  const tw = Math.min(view.w - 24, ctx.measureText(nt.text).width + 32), cx = view.x + view.w / 2, cy = view.y + 24;
  ctx.fillStyle = 'rgba(19,31,54,0.92)'; UI.roundRectPath(ctx, cx - tw / 2, cy - 17, tw, 34, 17); ctx.fill();
  ctx.fillStyle = NOTE_COL[nt.kind] || C.ink92; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(fitText(nt.text, tw - 24), cx, cy + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
}
function drawBanner(a, b) {
  const pw = Math.min(view.w - 24, 440), ph = 96, cx = view.x + view.w / 2, cy = view.y + view.h * 0.42;
  ctx.fillStyle = 'rgba(19,31,54,0.94)'; UI.roundRectPath(ctx, cx - pw / 2, cy - ph / 2, pw, ph, 18); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = TK.green; ctx.font = '800 22px Inter, sans-serif'; ctx.fillText(fitText(a, pw - 32), cx, cy - 16);
  ctx.fillStyle = C.ink82; ctx.font = '600 16px Inter, sans-serif'; ctx.fillText(fitText(b, pw - 32), cx, cy + 18);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
}
function fitText(s, max) {
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 4 && ctx.measureText(s + '...').width > max) s = s.slice(0, -1);
  return s + '...';
}

function drawHud() {
  const w = world, g = w.g;
  // the band behind the controls (and on a phone, the mission line and the gauges)
  ctx.fillStyle = 'rgba(14,23,38,0.55)'; ctx.fillRect(0, 0, LW, topBand());
  const cy = BAND() / 2;
  pills = [];
  if (MODE === 'mobile') {
    // round icon buttons: Restart, Rules, then sound, at the left
    const items = ['restart', 'rules', 'sound'];
    let x = SIDE_PAD() + UI.PILL.iconW / 2;
    for (const id of items) {
      UI.drawRound(ctx, x, cy);
      UI.drawIcon(ctx, id, x, cy, { on: soundOn });
      pills.push({ id, x: x - 22, y: cy - 22, w: 44, h: 44 }); x += UI.PILL.iconW + 10;
    }
  } else {
    const items = [{ id: 'sound', w: UI.PILL.iconW }, { id: 'restart', label: 'Restart' }, { id: 'rules', label: 'Rules' }];
    for (const it of items) if (!it.w) it.w = UI.pillWidth(ctx, it.label);
    let x = SIDE_PAD();
    for (const it of items) {
      const box = UI.drawPill(ctx, it.label || '', x + it.w / 2, cy, { w: it.w });
      if (it.id === 'sound') UI.drawIcon(ctx, 'sound', x + it.w / 2, cy, { on: soundOn });
      pills.push(Object.assign({ id: it.id }, box)); x += it.w + UI.PILL.gap;
    }
  }
  if (MODE === 'mobile') drawPhoneRead(w); else drawPanel(w);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  // a phone's plunger control, at the bottom right, while the ball waits in the tube
  if (plungerBtn && w.phase === 'ready' && !card) {
    const { cx, cy: py } = plungerBtn;
    UI.drawRound(ctx, cx, py);
    ctx.fillStyle = C.ink92; const pl = w.pull;
    ctx.fillRect(cx - 2, py - 11 + pl * 8, 4, 16 - pl * 8); ctx.fillRect(cx - 8, py + 6, 16, 4);
    ctx.font = '600 16px Inter, sans-serif'; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.ink72;
    ctx.fillText('Hold to pull', cx - 34, py); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }
}

// What the mission panel says, worked out from the rules' state: a title, and the line as a chain of
// forms from longest to shortest (DESIGN-SYSTEM 10.3), so the panel and the phone each take the
// longest that fits. The progress count is the bar's job; the longest form also says it in words.
function missionRead(w) {
  const g = w.g, M = SIM.MISSIONS[SIM.tierOf(g.level)];
  const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
  const out = { name: 'No mission yet', forms: [], seg: 0, of: 0, step: '', tone: C.ink90 };
  if (g.mission) {
    const def = SIM.missionDef(g), st = SIM.curStep(g), m = g.mission;
    out.name = def.name;
    if (st.lanes) { out.of = 3; out.seg = g.lanes[0] + g.lanes[1] + g.lanes[2]; out.forms = ['Light all three comms lanes, ' + out.seg + ' of 3', 'Light the comms lanes', 'Comms lanes']; }
    else { if (st.n > 1) { out.of = st.n; out.seg = m.count; } out.forms = (st.n > 1 ? [cap(st.what) + ', ' + m.count + ' of ' + st.n] : []).concat([cap(st.what)]); }
    if (def.steps.length > 1) out.step = 'STEP ' + (m.step + 1) + ' OF ' + def.steps.length;
  } else if (g.selected >= 0) {
    out.name = M[g.selected].name;
    out.forms = g.fuel > 0 ? ['Shoot the launch ramp to accept it', 'Launch ramp to accept'] : ['Refuel first: the fuel line or the truck', 'Refuel first'];
  } else out.forms = ['Hit the flags to pick a mission', 'Hit the flags'];
  if (w.phase === 'ready') {
    const how = MODE === 'mobile' ? 'Hold the button, let go to launch' : 'Hold Space, let go to launch';
    out.forms = (g.skillOK ? [how + '. The third lamp up is the skill shot'] : []).concat([how, 'Launch the ball']);
    out.of = 0;      // the bar stays with the mission; the line is about the plunger
  }
  if (w.phase === 'docked') { out.forms = ['Docked: level ' + g.level + ' complete', 'Docked']; out.tone = TK.green; out.of = 0; }
  else if (g.altitude >= 12 && w.phase === 'play') { out.forms = ['Dock lit: shoot the loop', 'Dock lit']; out.tone = TK.green; }
  if (w.phase === 'over') { out.forms = ['Game over']; out.tone = C.ink90; out.of = 0; }
  return out;
}
// The longest form that fits in maxLines lines of width wd.
function pickForm(forms, wd, maxLines, font) {
  for (const f of forms) { const L = wrap(f, wd, font); if (L.length <= maxLines) return L; }
  ctx.font = font; return [fitText(forms[forms.length - 1], wd)];
}

// A row of segments: n slots across width wd, the first k filled. Value-only: no outline.
function segments(x, y, wd, h, n, k, col, gap) {
  const sw = (wd - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = i < k ? col : TK.tint10;
    UI.roundRectPath(ctx, x + i * (sw + gap), y, sw, h, Math.min(3, h / 2)); ctx.fill();
  }
}

// DESKTOP: the Space Cadet panel. Score, ball and level, the mission with its progress, fuel, altitude,
// bonus, and the keys. Every colour is a token; the type is Inter at house sizes.
function drawPanel(w) {
  const P = panel, g = w.g;
  if (!P) return;
  ctx.fillStyle = C.card; UI.roundRectPath(ctx, P.x, P.y, P.w, P.h, 22); ctx.fill();
  ctx.strokeStyle = C.cardLine; ctx.lineWidth = 1; UI.roundRectPath(ctx, P.x + 0.5, P.y + 0.5, P.w - 1, P.h - 1, 22); ctx.stroke();
  const x0 = P.x + 22, iw = P.w - 44, xr = x0 + iw;
  ctx.textBaseline = 'alphabetic';
  const label = (t, x, y, col, align) => {
    ctx.font = '700 13px Inter, sans-serif'; ctx.fillStyle = col || C.ink72; ctx.textAlign = align || 'left';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px';
    ctx.fillText(t, x, y);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.textAlign = 'left';
  };
  const rule = (y) => { ctx.fillStyle = TK.tint10; ctx.fillRect(x0, y, iw, 1); };
  let y = P.y + 34;
  // score
  label('SCORE', x0, y);
  const sc = SIM.fmt(g.score); let fs = 36;
  ctx.font = '800 36px Inter, sans-serif';
  while (fs > 22 && ctx.measureText(sc).width > iw) { fs -= 2; ctx.font = '800 ' + fs + 'px Inter, sans-serif'; }
  ctx.fillStyle = C.white; ctx.fillText(sc, x0, y + 8 + fs);
  y += 8 + 36 + 26;
  // ball and level
  const total = g.ballNo - 1 + Math.max(1, g.ballsLeft);
  label('BALL', x0, y); label('LEVEL', x0 + iw * 0.55, y);
  ctx.font = '700 22px Inter, sans-serif'; ctx.fillStyle = C.white;
  ctx.fillText(Math.min(g.ballNo, total) + ' of ' + total, x0, y + 28);
  ctx.fillText(String(g.level), x0 + iw * 0.55, y + 28);
  y += 28 + 22; rule(y); y += 28;
  // the mission
  const mr = missionRead(w);
  label('MISSION', x0, y); if (mr.step) label(mr.step, xr, y, C.ink72, 'right');
  y += 26;
  ctx.font = '800 20px Inter, sans-serif'; ctx.fillStyle = g.mission ? C.white : C.ink82;
  ctx.fillText(fitText(mr.name, iw), x0, y);
  y += 10;
  const lines = pickForm(mr.forms, iw, 2, '500 16px Inter, sans-serif');
  ctx.font = '500 16px Inter, sans-serif'; ctx.fillStyle = mr.tone;
  for (const ln of lines) { y += 22; ctx.fillText(ln, x0, y); }
  if (mr.of > 0) { y += 14; segments(x0, y, iw, 8, mr.of, mr.seg, C.white, mr.of > 8 ? 3 : 5); y += 8; }
  y += 22; rule(y); y += 28;
  // fuel
  const low = g.fuel <= 1 && g.inPlay && w.phase === 'play';
  label(low ? (g.fuel === 0 ? 'OUT OF FUEL' : 'LOW FUEL') : 'FUEL', x0, y, low ? C.accentText : null);
  label(g.fuel + ' / 6', xr, y, C.ink72, 'right');
  y += 12; segments(x0, y, iw, 10, 6, g.fuel, low ? C.accentText : TK.sun, 5); y += 10 + 26;
  // altitude
  const docked = g.altitude >= 12;
  label(docked ? 'DOCK LIT' : 'ALTITUDE', x0, y, docked ? TK.green : null);
  label(Math.min(12, g.altitude) + ' / 12', xr, y, C.ink72, 'right');
  y += 12; segments(x0, y, iw, 10, 12, Math.min(12, g.altitude), TK.green, 3); y += 10 + 26;
  // bonus
  label('BONUS', x0, y); ctx.font = '700 16px Inter, sans-serif'; ctx.fillStyle = C.ink92; ctx.textAlign = 'right';
  ctx.fillText(SIM.fmt(g.bonus || 0), xr, y + 1); ctx.textAlign = 'left';
  y += 14;
  // the keys, at the panel's foot, only while there is room for them (the rules card always has them)
  const foot = P.y + P.h - 22, footTop = foot - 22 - 16, keys = y + 12 <= footTop;
  if (keys) { ctx.font = '500 16px Inter, sans-serif'; ctx.fillStyle = C.ink72; ctx.fillText('Flip: Z and /', x0, foot - 22); ctx.fillText('Launch: hold Space', x0, foot); }
  panelUsed = { contentBottom: y, footTop: keys ? footTop : P.y + P.h - 16, panelBottom: P.y + P.h, keys };
  ctx.textBaseline = 'top';
}

// PHONE: the score on the control row, the mission line under it, then fuel and altitude as two gauges.
function drawPhoneRead(w) {
  const g = w.g, cy = BAND() / 2;
  const rowEnd = pills.length ? pills[pills.length - 1].x + pills[pills.length - 1].w : 0;
  const right = LW - SIDE_PAD();
  ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
  ctx.font = '800 22px Inter, sans-serif'; ctx.fillStyle = C.white;
  const sc = SIM.fmt(g.score); const scW = ctx.measureText(sc).width;
  ctx.fillText(sc, right, cy + 1);
  const total = g.ballNo - 1 + Math.max(1, g.ballsLeft);
  const room = right - scW - 16 - rowEnd - 12;
  ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = C.ink72;
  const forms = ['Ball ' + Math.min(g.ballNo, total) + ' of ' + total + '   ·   Level ' + g.level, 'Ball ' + g.ballNo + '   ·   L' + g.level, 'B' + g.ballNo + ' · L' + g.level];
  const meta = forms.find((f) => ctx.measureText(f).width <= room);
  if (meta) ctx.fillText(meta, right - scW - 16, cy + 1);
  // the mission line
  ctx.textAlign = 'left';
  const mr = missionRead(w);
  ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = mr.tone === C.ink90 ? C.ink92 : mr.tone;
  const room2 = LW - SIDE_PAD() * 2, low1 = (t) => t.charAt(0).toLowerCase() + t.slice(1);
  const named = (g.mission || g.selected >= 0) && w.phase === 'play';
  const cand = (named ? mr.forms.map((f) => mr.name + ': ' + low1(f)) : []).concat(mr.forms);
  const line = cand.find((f) => ctx.measureText(f).width <= room2) || fitText(cand[cand.length - 1], room2);
  ctx.fillText(line, SIDE_PAD(), BAND() + 15);
  // the gauges: fuel at the left, altitude at the right, each with its word
  const gy = BAND() + 32 + 4, half = (LW - SIDE_PAD() * 2 - 16) / 2, low = g.fuel <= 1 && g.inPlay && w.phase === 'play';
  ctx.font = '700 13px Inter, sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillStyle = low ? C.accentText : C.ink72; ctx.fillText('FUEL', SIDE_PAD(), gy + 5);
  segments(SIDE_PAD() + 42, gy, half - 42, 10, 6, g.fuel, low ? C.accentText : TK.sun, 4);
  const ax = SIDE_PAD() + half + 16, docked = g.altitude >= 12;
  ctx.fillStyle = docked ? TK.green : C.ink72; ctx.fillText('ALT', ax, gy + 5);
  segments(ax + 34, gy, half - 34, 10, 12, Math.min(12, g.altitude), TK.green, 2);
}

// The mission line, with the plunger named for the device in hand.
function hudLine(w) {
  if (w.phase === 'ready') {
    const how = MODE === 'mobile' ? 'Hold the button, let go' : 'Hold Space, let go';
    return w.g.skillOK ? how + ': the third lamp up is the skill shot' : how + ' to launch';
  }
  return SIM.missionText(w);
}

// ---------- CARDS (DESIGN-SYSTEM 5) ----------
function rulesCopy() {
  return [
    MODE === 'mobile'
      ? 'Hold the round button at the bottom right to pull the plunger, let go to launch. Tap the left or right half of the screen to flip.'
      : 'Hold Space to pull the plunger and let go to launch. Z flips left, / flips right.',
    'Hit the white flags to pick a mission, then make the launch ramp to accept it. The line under the score says what to shoot next.',
    'Missions light the green altitude lamps. Light all twelve, then shoot the loop to dock and climb a level. An empty fuel tank cancels a mission: refuel on the ramp or the fuel line.',
  ];
}
function wrap(text, width, font) {
  ctx.font = font;
  const words = text.split(' '), lines = []; let line = '';
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > width && line) { lines.push(line); line = wd; } else line = t; }
  if (line) lines.push(line);
  return lines;
}
function cardLayout(kind) {
  const pw = Math.min(LW - 56, 470), ph = Math.min(LH - 20, 420);
  const px = (LW - pw) / 2, py = Math.max(10, (LH - ph) / 2);
  const HEAD = 154, FOOT = 98, bodyH = ph - HEAD - FOOT;
  let rows = [], contentH = 0;
  const copy = kind === 'rules' ? rulesCopy() : overCopy();
  for (const r of copy) { const lines = wrap(r, pw - 100, '500 16px Inter, sans-serif'); rows.push({ lines, y: contentH }); contentH += lines.length * 22 + 13; }
  contentH -= 13;
  return { pw, ph, px, py, HEAD, FOOT, bodyH, rows, contentH, scrollMax: Math.max(0, contentH - bodyH) };
}
function overCopy() {
  const s = world.stats, g = world.g;
  return ['Level reached: ' + g.level + (s.levels ? ', docked ' + s.levels + ' time' + (s.levels > 1 ? 's' : '') : '') + '.',
    'Missions completed: ' + s.missions + (s.aborts ? ', aborted for fuel: ' + s.aborts : '') + '.',
    'Launch ramps ' + s.ramps + ', orbits ' + s.orbits + ', loops ' + s.loops + ', wormhole falls ' + s.worms + '.'];
}
function rulesFit() {
  const L = cardLayout('rules');
  const inFrame = L.py >= 0 && L.py + L.ph <= LH && L.px >= 0 && L.px + L.pw <= LW;
  const sum = L.HEAD + L.bodyH + L.FOOT;
  return { fits: inFrame && sum === L.ph && L.bodyH > 0, cardH: L.ph, frameH: LH, viewportH: L.bodyH, contentH: L.contentH, scrollMax: L.scrollMax, overlapPx: Math.max(0, sum - L.ph) };
}
let ctaBox = null, cardBox = null;
function drawCard() {
  if (!card) { ctaBox = cardBox = null; return; }
  const L = cardLayout(card);
  ctx.fillStyle = C.scrim + (card === 'rules' ? '0.88' : '0.82') + ')'; ctx.fillRect(0, 0, LW, LH);
  ctx.fillStyle = C.card; UI.roundRectPath(ctx, L.px, L.py, L.pw, L.ph, 22); ctx.fill();
  ctx.strokeStyle = C.cardLine; ctx.lineWidth = 1; UI.roundRectPath(ctx, L.px + 0.5, L.py + 0.5, L.pw - 1, L.ph - 1, 22); ctx.stroke();
  const title = card === 'rules' ? 'How to play' : 'Game over';
  const sub = card === 'rules' ? 'Fly missions and dock to climb a level.' : 'Final score ' + SIM.fmt(world.g.score) + '.';
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.white; ctx.font = '800 40px Inter, sans-serif'; ctx.fillText(title, L.px + L.pw / 2, L.py + 34 + 32);
  ctx.fillStyle = C.ink82;
  const subLines = wrap(sub, L.pw - 56, '600 17px Inter, sans-serif').slice(0, 2);
  ctx.font = '600 17px Inter, sans-serif';
  subLines.forEach((ln, i) => ctx.fillText(ln, L.px + L.pw / 2, L.py + 34 + 54 + 18 + i * 24));
  ctx.textAlign = 'left';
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
  if (rulesScroll > 0) fade(L.px, by, L.pw, 20, true);
  if (rulesScroll < L.scrollMax) fade(L.px, by + L.bodyH - 20, L.pw, 20, false);
  ctx.textBaseline = 'top';
  ctaBox = UI.drawCTA(ctx, card === 'rules' ? 'PLAY' : 'PLAY AGAIN', L.px + L.pw / 2, L.py + L.ph - 32 - UI.CTA.h / 2, C.accent);
  cardBox = { x: L.px, y: L.py, w: L.pw, h: L.ph, bodyY: by, bodyH: L.bodyH };
}
function fade(x, y, w, h, top) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(top ? 0 : 1, 'rgba(19,31,54,1)'); g.addColorStop(top ? 1 : 0, 'rgba(19,31,54,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}

function render(now) {
  now = now || performance.now();
  if (r3d) {
    // the 3D table under this canvas, drawn in this same frame; this canvas keeps only the chrome
    try { r3d.render(world, lampState(world)); } catch (e) { drop3D(e); return render(now); }
    ctx.clearRect(0, 0, LW, LH);
    drawAwards(world);
  } else {
    drawWash();
    drawTable(now);
  }
  drawHud();
  drawCard();
}

// ---------- INPUT ----------
let keyL = false, keyR = false, keyP = false;
const heldL = new Set(), heldR = new Set(), heldP = new Set();
// A press lands when it happened, not at the next frame: the table is first
// advanced to the event's own timestamp. A frame is 17 ms and the ramp's window
// is 28, so frame-quantised input would add up to 17 ms of random error to
// every shot.
let simClock = performance.now();
function syncTo(e) {
  if (card || !e || !(e.timeStamp > 0)) return;
  const d = e.timeStamp - simClock;
  if (d > 0 && d < 100) { SIM.tick(world, d / 1000); simClock = e.timeStamp; }
}
function applyKeys(e) {
  syncTo(e);
  const L = keyL || heldL.size > 0, R = keyR || heldR.size > 0, P = keyP || heldP.size > 0;
  if (sfx && (L || R || P)) sfx.ensureAudio();
  if (card) { SIM.setKeys(world, false, false); SIM.setPlunger(world, false); return; }
  const wasReady = world.phase === 'ready';
  SIM.setKeys(world, L, R);
  SIM.setPlunger(world, P);
  if (wasReady && world.phase === 'play' && !firstLaunchDone) { firstLaunchDone = true; T().gameStart(); T().levelStart(1); }
}
const LEFT_KEYS = new Set(['KeyZ', 'ShiftLeft', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['Slash', 'ShiftRight', 'ArrowRight']);
const PLUNGE_KEYS = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowDown']);
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (card && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); if (!e.repeat) closeCard(); return; }
  if (LEFT_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) { keyL = true; applyKeys(e); } }
  else if (RIGHT_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) { keyR = true; applyKeys(e); } }
  else if (PLUNGE_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) { keyP = true; applyKeys(e); } }
});
window.addEventListener('keyup', (e) => {
  if (LEFT_KEYS.has(e.code)) { keyL = false; applyKeys(e); }
  else if (RIGHT_KEYS.has(e.code)) { keyR = false; applyKeys(e); }
  else if (PLUNGE_KEYS.has(e.code)) { keyP = false; applyKeys(e); }
});
function releaseAll() { keyL = keyR = keyP = false; heldL.clear(); heldR.clear(); heldP.clear(); applyKeys(); }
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
    if (cardBox && x >= cardBox.x && x <= cardBox.x + cardBox.w && y >= cardBox.bodyY && y <= cardBox.bodyY + cardBox.bodyH) {
      drag = { id: e.pointerId, y, s: rulesScroll }; canvas.setPointerCapture(e.pointerId);
    }
    return;
  }
  for (const p of pills) if (inBox(p, x, y)) { pillDown = p.id; return; }
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  // the plunger: the phone's round control, or a press on the plunger itself, or (ball waiting) the right half
  const [px, py] = W2S(578, 1090), [, ptop] = W2S(578, 1030);
  const onPlungerBtn = plungerBtn && Math.hypot(x - plungerBtn.cx, y - plungerBtn.cy) < 30;
  const onPlunger = Math.abs(x - px) < 34 && y > ptop;
  if (world.phase === 'ready' && (onPlungerBtn || onPlunger || x >= LW / 2)) heldP.add(e.pointerId);
  else (x < LW / 2 ? heldL : heldR).add(e.pointerId);
  applyKeys(e);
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
  const had = heldL.delete(e.pointerId) | heldR.delete(e.pointerId) | heldP.delete(e.pointerId);
  if (had) applyKeys(e);
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('wheel', (e) => { if (card) { e.preventDefault(); rulesScroll += e.deltaY; } }, { passive: false });

function pressPill(id) {
  if (id === 'sound') { soundOn = !soundOn; if (sfx) sfx.setOn(soundOn); }
  else if (id === 'restart') { T().levelRestart(world.g.level); restart(); }
  else if (id === 'rules') { card = 'rules'; rulesScroll = 0; releaseAll(); }
}
function closeCard() {
  if (card === 'over') restart();
  card = null; releaseAll();
}

// ---------- CAMERA ----------
// Follows the ball up and down the table: it holds still while the ball moves
// inside the middle band of the view (the dead zone), then eases after it,
// looking a little ahead of a fast ball. Never a jump, never a shake.
function stepCamera(dt) {
  const vhW = view.h / view.s;
  if (!view.scroll) { camTop = WY0; camReady = true; return; }
  const w = world;
  const lead = Math.max(-140, Math.min(140, (w.rail >= 0 ? 0 : w.vy) * 0.12));
  const by = w.y + lead;
  const hi = camTop + vhW * 0.30, lo = camTop + vhW * 0.68;
  let target = camTop;
  if (by < hi) target = by - vhW * 0.30; else if (by > lo) target = by - vhW * 0.68;
  target = Math.max(WY0, Math.min(WY1 - vhW, target));
  if (!camReady) { camTop = Math.max(WY0, Math.min(WY1 - vhW, w.y - vhW * 0.68)); camReady = true; return; }
  const k = 1 - Math.exp(-dt * 8);
  camTop += (target - camTop) * k;
  // and the ball never leaves the view: a fast ball up the tube drags the camera with it
  if (w.y < camTop + vhW * 0.10) camTop = w.y - vhW * 0.10;
  else if (w.y > camTop + vhW * 0.92) camTop = w.y - vhW * 0.92;
  camTop = Math.max(WY0, Math.min(WY1 - vhW, camTop));
}

// ---------- LOOP ----------
let last = performance.now(), lvlSeen = 1;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const simDt = Math.min(0.05, Math.max(0, now - simClock) / 1000); simClock = Math.max(simClock, now);
  if (!card) {
    SIM.tick(world, simDt);
    if (world.events.indexOf('win') >= 0) T().levelComplete(lvlSeen);
    if (world.g.level !== lvlSeen) T().levelStart(world.g.level);
    lvlSeen = world.g.level;
    if (world.phase === 'over' && !overShown) { overShown = true; card = 'over'; rulesScroll = 0; }
    playEvents(world);
  }
  stepCamera(dt);
  render(now);
  requestAnimationFrame(frame);
}

// ---------- HARNESS ----------
// The side panel's own detector (DESIGN-SYSTEM 10.3): its content must end above the keys at its foot,
// and the panel must end inside the frame. It measures what the last frame drew, so it can fail.
function panelFit() {
  if (!panel) return { fits: true, mode: MODE, note: 'no panel on a phone' };
  const u = panelUsed || {};
  const overlapPx = Math.max(0, (u.contentBottom || 0) - (u.footTop || 0));
  return { fits: overlapPx === 0 && u.panelBottom <= LH && panel.x >= view.x + view.w, overlapPx, contentBottom: u.contentBottom, footTop: u.footTop, panelBottom: u.panelBottom, frameH: LH, tableRight: view.x + view.w, panelLeft: panel.x };
}
root.__climb = { SIM, get world() { return world; }, rulesFit, panelFit, get card() { return card; }, closeCard,
  view: () => Object.assign({}, view, { camTop, LW, LH, MODE, table: r3d ? '3d' : 'flat' }), pressPill, restart,
  get r3d() { return r3d; }, project: (x, y, h) => W2S(x, y, h), render: () => render() };

// ---------- THE 3D TABLE: start it when its module has arrived ----------
function start3D() {
  if (FLAT || r3d || !glCanvas || !root.ClimbR3D) return;
  try {
    r3d = root.ClimbR3D.create({ canvas: glCanvas, SIM, mode: MODE, painting: PF_IMG, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches });
  } catch (e) { r3d = null; glCanvas.style.display = 'none'; return; }
  glCanvas.style.display = 'block';
  glCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); drop3D(); });
  layout(); render();
}
// WebGL went away (or threw): the flat table takes over, nothing else changes
function drop3D(err) {
  if (err && root.console) console.warn('climb: 3D table off,', err && err.message);
  r3d = null; if (glCanvas) glCanvas.style.display = 'none';
  layout();
}
root.addEventListener('climb-r3d', start3D);

// ---------- BOOT ----------
setCanvasVars();
resizeCanvas();
fitFullscreen();
resizeCanvas();
layout();
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 100));
window.addEventListener('splash-done', () => render());
window.addEventListener('load', onResize);
window.visualViewport?.addEventListener('resize', onResize);
setTimeout(onResize, 0);
setTimeout(onResize, 300);
start3D();
requestAnimationFrame(frame);
})(typeof self !== 'undefined' ? self : this);
