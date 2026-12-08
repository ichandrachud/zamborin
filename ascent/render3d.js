/* ============================================================
   Ascent · the training centre in 3D · A Zamborin Game

   The world stands upright like a wall you climb; the camera faces it head
   on and follows the ball up. It is one tall pinball machine: a cabinet with
   chrome side rails the full height, the gym at its foot with the apron and
   the lockdown bar, the simulator hall at its top under the roof hatch. Each
   room's back wall is its painting (ascent/art/<room>.jpg), mapped exactly
   onto its 600 x 1000 rectangle, and every part stands out from that wall.

   This file only DRAWS. It builds the scene once from SIM's geometry
   (play.js) and, each frame, reads the world. It never writes to the world.
   Its parts are climb's (climb/render3d.js), copied rather than shared, since
   each game folder stands on its own (CONTRIBUTING): the cabinet and the
   frame, metal guides on posts, star posts, slingshots under art plastics,
   the plastic ramp as a bridge, pop bumpers with lit caps and skirts,
   pennant flags, drop banks and standups, lit inserts printed into the
   playfield under clear coat (an ID map and a 256 x 1 state texture, so
   lamps fade and chase), the lamp light map, GI strings, flashers, bloom.

   Milestone 2's look pass is the gym first: the gym's painting is toned to an
   evening gym lit by the machine, and it carries the inserts, the lamp light
   and the GI. The pool and the hall keep milestone 1's dress until the owner
   has seen the gym.
   The gym's third pass (the drills): a gate across the ramp's mouth carries
   three drill lamps, each drill (red weight rack, blue pennants, amber
   dumbbells) has its colour on its parts, its progress lamps and the chevrons
   on its shot; a finished drill sends a light to its lamp; the third drops the
   gate and the ramp chases white. The gym is graded far deeper (a gym at night,
   saturated, blacks left black) and its own clear-coat sheen, which lifted every
   dark into a grey veil, is turned down.
   The tank's pass (2026-11-28, the pool is the tank now): the gym's treatment.
   Graded to a deep tank at night (aqua-teal, blacks left black) with the gym's
   low sheen; a steel hatch over the right bubble column carries the tank's three
   drill lamps (suit red, lifebuoys amber, capsule blue, top to bottom as the
   drills stand in the room) and slides into the wall when the third is lit; the
   lifebuoys are rescue rings, two afloat, one hung from the railing; cool GI
   bulbs.
   The hall's pass (2026-11-28): the gym's treatment again. Graded to a steel
   blue hall at night (blacks left black, the painting's own amber bulbs kept); a steel shutter over the loading ramp's foot carries its three drill
   lamps (the beacons amber, the screens blue, the simulator red, bottom to top,
   the order they come next) and rolls up the ramp when the third is lit, the
   ramp then chasing white; the beacons' lenses, the console screens' glass and
   a red ring round the simulator's scoop are the drills' lamps; each drill
   target has its own route of chevrons on the ball's real shot to it (only the
   next drill's run their comet); cool steel white GI (the amber is the lamps').

   Units are the world's: x 0-600, y 0-3000 down the wall, z out from the wall.
     world X = x - 300,  world Z = y - 1500 (up the wall is -Z),  world Y = z.
   The camera looks straight down world -Y with screen up = -Z: head on.
   Light comes from up the wall, a little from the left, and from the player
   (DESIGN-SYSTEM 6). Static shadows are painted once into each room's wall.
   ============================================================ */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, BufferGeometry, Float32BufferAttribute,
  CylinderGeometry, SphereGeometry, TorusGeometry, BoxGeometry, RoundedBoxGeometry, PlaneGeometry, CircleGeometry, RingGeometry, LatheGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, Color, Vector2, Vector3, Matrix4, Quaternion,
  DirectionalLight, HemisphereLight, PMREMGenerator, SRGBColorSpace, AdditiveBlending, MeshPhysicalMaterial,
  DoubleSide, BackSide, RepeatWrapping, DynamicDrawUsage, ShaderMaterial, WebGLRenderTarget, DataTexture, PCFShadowMap,
} from './assets/three-r186.min.js';
const ACES = 4, HALF_FLOAT = 1016, LINEAR = 1006, NEAREST = 1003;

const ART = { gym: './art/gym.jpg', pool: './art/pool.jpg', sim: './art/sim.jpg', pad: './art/pad.jpg', tanks: './art/tanks.jpg', capsule: './art/capsule.jpg' };
const WALL_H = 40;          // the rooms' side walls stand this far out from the back wall
const GUIDE_H = 24;         // inner guides: metal bands on posts
const SLAB_H = 58;          // floors and ceilings between the rooms
const CAB_H = 44;           // the cabinet's sides, a little prouder than the rooms' walls
const CABINET = false;      // (2026-12-01: no cabinet; the backdrop stands behind the rooms' walls)
// THE ROOMS WITH SOFT CORNERS (2026-12-04, owner: "Everything needs to have soft graceful corners"). A shared builder (the
// posts' nuts, the slings' rubber, the flaps, the side walls, the slab between floors) draws its soft form only in these rooms,
// so every other room stays as it was until it is given its own pass
const SOFT_ROOMS = [4, 5];
const CAB_X0 = -22, CAB_X1 = 622;          // the cabinet's outer faces
const CAB_TOP = -3150;      // the cabinet's top end, over the rocket's capsule (it was -150, over the hall's roof, before the rocket)
// the apron: from the gym's floor to the lockdown bar. A lip, nothing on it: it was 182 tall and carried two rules
// cards and a badge, which the camera showed every time it followed a low ball down (owner, 2026-11-25: "taking up a
// lot of real estate"). The rules live in the Rules card.
const APRON_Y0 = 3014, APRON_Y1 = 3062;
const LADDER_X = 6;         // the height ladder: a lamp a metre, up the cabinet's left side
const LX = 0.28, LY = 0.42; // a shadow's offset on the wall per unit of height: down the wall and a little right
// The gym's painting is a bright day; a machine's lamps carry only on a moody
// playfield (climb's lesson). It is graded to an evening gym in linear light:
// darkened by an exposure that is lowest at the bright windows, its chroma kept
// and lifted (no grey wash), its shadows pushed toward blue-violet by
// multiplying (a black is never lifted). The warm pools come from the lamps.
// Exposure stops run top to bottom of the room; measured in the harness.
// The gym's third pass (the drills): the owner found it subdued and empty, so it is graded far deeper, a gym at
// night lit by its machine: deep, saturated warm colour (amber highlights, plum shadows), the blacks left black
// (no lifted floor, no milky veil), so the lamps carry the room. The room's own sheen is turned down with it.
const GYM_LOOK = { emissive: 0.72, clearcoat: 0.2, env: 0.06, lampA: 0.3, insGain: 2.8 };
// The tank gets the gym's treatment (2026-11-28): a deep tank at night. Its painting is a bright cream hall over cyan
// water; the cream turned olive under any warm-to-cool multiply, so its colour is first pulled toward one aqua-teal
// (`duo`, a share of each pixel's own colour replaced by that teal at the pixel's brightness: the capsule's red and the
// railing's yellow keep some of theirs; `duoY` sets that share down the room, most in the air, less in the water so the
// water keeps its own saturated cyan), then darkened as the gym is, deepest in the air, the water brighter.
const TANK_LOOK = { emissive: 0.72, clearcoat: 0.2, env: 0.06, lampA: 0.3, insGain: 2.8 };
// The hall gets it too (2026-11-28): a steel blue hall at night. Its painting was graded only a little (0.6 of its
// light, a blue push in the shadows) and read as day beside the gym and the tank; now it is darkened as they are (its
// painting is already steel blue: no duotone, its saturation lifted, its shadows pushed blue), a little deeper under
// the roof. Its GI is a cool steel white: under the gym's warm GI the steel blue read as brown. Its amber is its lamps'.
const HALL_LOOK = { emissive: 0.72, clearcoat: 0.2, env: 0.06, lampA: 0.3, insGain: 2.8 };
// The rocket (2026-11-29, owner on the pad: "the contrast ratio on everything is too low. The game needs to be much more
// saturated with colour"). Its paintings went in ungraded under milestone 1's high clear coat (0.75, env 0.38), the
// grey veil the gym lost in its third pass: measured on screen the pad was 36 colourful (Hasler-Susstrunk) and 5.7:1
// (95th over 5th percentile luminance), the training rooms 44-49 and 9.4-10. Now the training rooms' low sheen, and a
// grade each (TONE): the coloured things saturated hard (the engines' fire, the copper, the red stripe, the windows'
// blue, the oxygen tank's orange, the Earth), cream and steel left near neutral (`satLo`: saturated evenly, they turned
// yellow), a contrast curve, the blacks left black. The pad's GI is a cool white: its warm GI turned the cream panel
// yellow. Measured the same way, on a phone: the engines 64 colourful and 11.4:1, the fuel tanks 120-130 and 9.9:1,
// the capsule 62 and 12:1. (That pass made the painting as loud as the parts: the second, the same day, is in TONE.)
const ROCKET_LOOK = { emissive: 0.72, clearcoat: 0.2, env: 0.06, lampA: 0.3, insGain: 2.8 };
const ROOM_LOOK = [GYM_LOOK, TANK_LOOK, HALL_LOOK, ROCKET_LOOK, ROCKET_LOOK, ROCKET_LOOK];
const TONE = [
  // (2026-11-29, the training rooms' colour lifted to meet the rocket's, in the gamma space, and their paintings softened
  // (`soft`) so the lift does not cost the parts their edge: colourful 49/50/45 -> 56/73/51, the parts' edges against
  // the painting's clutter 12.2/8.6/6.0 -> 20.3/12.9/10.2, on a phone)
  { exp: [[0, 0.07], [0.16, 0.095], [0.5, 0.14], [0.86, 0.13], [1, 0.13]], sat: 3.8, satLo: 1.5, satC: [0.2, 0.6], soft: [10, 0.4], shadow: [0.8, 0.5, 0.8], hi: [1.16, 0.95, 0.72], con: 0.52, vignette: 0.55 },   // the gym: warm amber
  { exp: [[0, 0.062], [0.45, 0.076], [0.55, 0.22], [1, 0.21]], sat: 5.4, satLo: 1.6, satC: [0.2, 0.6], soft: [10, 0.4], duo: [0.0, 0.6, 0.8], duoK: 0.5, duoY: [[0, 0.85], [0.5, 0.85], [0.56, 0.45], [1, 0.45]], shadow: [0.3, 0.8, 1.0], hi: [0.75, 1.0, 1.0], con: 0.7, vignette: 0.55 },   // the tank: deep aqua-teal at night, the water its richest colour
  { exp: [[0, 0.16], [0.3, 0.22], [0.62, 0.3], [1, 0.3]], sat: 5.0, satLo: 2.6, satC: [0.08, 0.4], soft: [10, 0.34], shadow: [0.38, 0.68, 1.45], con: 0.5, vignette: 0.5 },   // the hall: steel blue at night, its bulbs amber (detail 0.34 since the camera's tilt: 9.28 at 0.4, 10.5 now)
  // the rocket, second pass (owner on the pad, 2026-11-29: "hard to differentiate which is the painting on the table and
  // which are the objects to hit. They all have equal prominence and they are all equally lit. Especially the machinery
  // on the background"). The first pass graded the paintings bright (0.66 of their light): measured on a phone, 26% of
  // the pad's painting was as bright as its parts' median, 67% of the fuel tanks' (the training rooms: 2-6%), and the
  // parts' edges stood out of the painting's own clutter 2.1x (the fuel tanks 4.4, the capsule 3.0; the training rooms
  // 6.0-12.2). Now each is a deep room lit by its machine, as the training rooms are: darker, its fine detail softened
  // (`soft`: the painted turbopumps and dials go quiet), its brightest light rolled off under the parts' (`cap`), and the
  // pad's and the capsule's near-neutral cream and steel recoloured (`duo`, `duoC`) to a colour that stays rich in the
  // dark (cream went to mud): the pad deep blue round its red pipes and fire, the capsule teal. The parts' edges against
  // the clutter: the engines 9.9, the fuel tanks 19.7, the capsule 13.0 (desktop, drawn smaller: 6.5, 9.8, 6.8, from 1.8, 2.9, 2.2);
  // no painting as bright as the parts' bright quarter; colourful 63, 121, 48.
  { exp: [[0, 0.38], [0.6, 0.38], [0.85, 0.426], [1, 0.464]], sat: 5.0, satLo: 1.6, satC: [0.35, 0.7], soft: [14, 0.22], duo: [0.2, 0.35, 0.95], duoK: 0.75, duoC: [0.35, 0.6], cap: [0.06, 0.13], shadow: [0.85, 0.75, 0.9], con: 0.45, vignette: 0.45 },   // the engines: deep blue steel, the red pipes and the fire (detail 0.22 since R3: 25 parts, 9.74 at 0.25, 10.8 now)
  // (the fuel tanks, option B, 2026-12-04, the design pass's: the painting steps back, darker, most in its bright blue lower half
  // where the well is (exp), and crisp again (soft): the parts are the figure)
  { exp: [[0, 0.36], [0.42, 0.36], [0.58, 0.2], [1, 0.18]], sat: 2.6, satLo: 1.3, satC: [0.35, 0.7], soft: [3, 0.06], cap: [0.06, 0.12], shadow: [0.75, 0.88, 1.15], con: 0.45, vignette: 0.5 },   // the fuel tanks: the oxygen tank orange (not red: the red drill reads on it), the fuel blue
  // (the capsule, 2026-12-05, the design pass's round 2: its painting crisp again (soft [12, 0.3] blurred the panels to mud);
  // the grade otherwise unchanged)
  { exp: [[0, 0.4], [1, 0.44]], sat: 4.6, satLo: 1.5, satC: [0.35, 0.7], soft: [3, 0.06], duo: [0.1, 0.6, 0.7], duoK: 0.4, duoC: [0.25, 0.5], cap: [0.06, 0.12], shadow: [0.6, 0.95, 1.12], con: 0.45, vignette: 0.45 },   // the capsule: teal panels, the Earth and space deep
];

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (e0, e1, x) => { const t = clamp((x - e0) / ((e1 - e0) || 1), 0, 1); return t * t * (3 - 2 * t); };
// ---- the design pass's shared helpers (2026-12-03; its model's fh-block.js, soft-block.js, fh-dress.js). The fuel tanks use them
// now; the flipper house and the soft corners will: reuse these, do not declare them again ----
// a polygon's corners rounded: each vertex replaced by an arc of radius r (r may be a list, one per vertex; smaller where an
// edge is short)
function roundPoly(P, r, seg) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const a = P[(i + n - 1) % n], b = P[i], c = P[(i + 1) % n];
    const l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const u1 = [(a[0] - b[0]) / l1, (a[1] - b[1]) / l1], u2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2];
    const th = Math.acos(clamp(u1[0] * u2[0] + u1[1] * u2[1], -1, 1));
    if (th > Math.PI - 0.06) { out.push(b); continue; }
    const rr = (Array.isArray(r) ? r[i] : r);
    let t = rr / Math.tan(th / 2); t = Math.min(t, 0.45 * Math.min(l1, l2)); const re = t * Math.tan(th / 2);
    const p1 = [b[0] + u1[0] * t, b[1] + u1[1] * t], p2 = [b[0] + u2[0] * t, b[1] + u2[1] * t];
    const w = [u1[0] + u2[0], u1[1] + u2[1]], wl = Math.hypot(w[0], w[1]) || 1, d = re / Math.sin(th / 2);
    const C = [b[0] + w[0] / wl * d, b[1] + w[1] / wl * d];
    let a1 = Math.atan2(p1[1] - C[1], p1[0] - C[0]), a2 = Math.atan2(p2[1] - C[1], p2[0] - C[0]);
    let da = a2 - a1; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    const k = Math.max(2, Math.round((seg || 8) * Math.abs(da) / (Math.PI / 2)));
    for (let j = 0; j <= k; j++) { const aa = a1 + da * j / k; out.push([C[0] + Math.cos(aa) * re, C[1] + Math.sin(aa) * re]); }
  }
  return out;
}
// a polygon without its doubled points (and its closing point, if it repeats the first)
function cleanPoly(P) { const out = []; for (const p of P) { const q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.25) out.push(p); } if (out.length > 2 && Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.25) out.pop(); return out; }
// an open polyline's bends filleted at radius r (its two ends kept)
function roundOpen(P, r, seg) {
  if (P.length < 3) return P; const out = [P[0]];
  for (let i = 1; i < P.length - 1; i++) {
    const a = P[i - 1], b = P[i], c = P[i + 1], l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
    if (l1 < 1e-6 || l2 < 1e-6) continue;
    const u1 = [(a[0] - b[0]) / l1, (a[1] - b[1]) / l1], u2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], th = Math.acos(clamp(u1[0] * u2[0] + u1[1] * u2[1], -1, 1));
    if (th > Math.PI - 0.05) { out.push(b); continue; }
    let t = r / Math.tan(th / 2); t = Math.min(t, 0.45 * Math.min(l1, l2)); const re = t * Math.tan(th / 2);
    const p1 = [b[0] + u1[0] * t, b[1] + u1[1] * t], p2 = [b[0] + u2[0] * t, b[1] + u2[1] * t], w = [u1[0] + u2[0], u1[1] + u2[1]], wl = Math.hypot(w[0], w[1]) || 1, d = re / Math.sin(th / 2), C = [b[0] + w[0] / wl * d, b[1] + w[1] / wl * d];
    let a1 = Math.atan2(p1[1] - C[1], p1[0] - C[0]), a2 = Math.atan2(p2[1] - C[1], p2[0] - C[0]), da = a2 - a1; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
    const k = Math.max(2, Math.round((seg || 8) * Math.abs(da) / (Math.PI / 2))); for (let j = 0; j <= k; j++) { const aa = a1 + da * j / k; out.push([C[0] + Math.cos(aa) * re, C[1] + Math.sin(aa) * re]); }
  }
  out.push(P[P.length - 1]); return out;
}
// (2026-12-04, the flipper house: the design pass's soft-corner helper, soft-block.js, always soft here; the shared builders
// do not use it yet)
// a block with its plan corners rounded and its top edge rolled over (by its size: a long thin plate's width is 2A / perimeter;
// o.bev sets the roll-over, o.round the plan radius, 0 when the outline comes already rounded)
function softPrism(g, poly, y0, y1, opts) {
  const o = opts || {};
  if (o.sides === false || o.top === false || poly.length < 3) return prism(g, poly, y0, y1, o);
  let A = 0, per = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; A += a[0] * b[1] - b[0] * a[1]; per += Math.hypot(b[0] - a[0], b[1] - a[1]); }
  const w = Math.abs(A) / Math.max(1, per), rr = o.round != null ? o.round : Math.min(6, Math.max(0.6, w * 0.8));
  const P2 = rr > 0 ? roundPoly(poly, rr, 6) : poly;
  const bev = o.bev || Math.min(3, (y1 - y0) * 0.35, w * 0.5);
  if (bev < 0.4) return prism(g, P2, y0, y1, o);
  filletPrism(g, P2, y0, y1, bev, Object.assign({ steps: 4 }, o));
}
// an open polyline moved d to its left as drawn (x right, y down: the side (-dy, dx)), its bends mitred
function offsetOpen(P, d) {
  const n = P.length, N = [];
  for (let i = 0; i < n - 1; i++) { const dx = P[i + 1][0] - P[i][0], dy = P[i + 1][1] - P[i][1], L = Math.hypot(dx, dy) || 1; N.push([-dy / L, dx / L]); }
  return P.map((p, i) => { const a = N[Math.max(0, i - 1)], b = N[Math.min(n - 2, i)]; let mx = a[0] + b[0], my = a[1] + b[1]; const ml = Math.hypot(mx, my) || 1; mx /= ml; my /= ml;
    const k = d / Math.max(0.5, mx * b[0] + my * b[1]); return [p[0] + mx * k, p[1] + my * k]; });
}
// the loops an offset outline makes where it crosses itself, cut out (the outer path kept)
function untangle(P) {
  const X = (p1, p2, p3, p4) => { const d = (p4[1] - p3[1]) * (p2[0] - p1[0]) - (p4[0] - p3[0]) * (p2[1] - p1[1]); if (Math.abs(d) < 1e-12) return null; const ua = ((p4[0] - p3[0]) * (p1[1] - p3[1]) - (p4[1] - p3[1]) * (p1[0] - p3[0])) / d, ub = ((p2[0] - p1[0]) * (p1[1] - p3[1]) - (p2[1] - p1[1]) * (p1[0] - p3[0])) / d; return ua > 1e-9 && ua < 1 - 1e-9 && ub > 1e-9 && ub < 1 - 1e-9 ? [p1[0] + ua * (p2[0] - p1[0]), p1[1] + ua * (p2[1] - p1[1])] : null; };
  let Q = P.slice(), changed = true, guard = 0;
  while (changed && guard++ < 200) { changed = false; const n = Q.length;
    outer: for (let i = 0; i < n; i++) for (let j = i + 2; j < Math.min(n, i + n / 2); j++) { if (i === 0 && j === n - 1) continue; const q = X(Q[i], Q[(i + 1) % n], Q[j], Q[(j + 1) % n]); if (q) { Q = Q.slice(0, i + 1).concat([q], Q.slice(j + 1)); changed = true; break outer; } } }
  return Q;
}
// a closed outline's spikes blunted: where it turns back on itself more sharply than maxDeg (judged over `span` along it,
// so a fine curve's own points do not count), the spike is cut off square `cut` back from its point, for roundPoly to
// round into a nose (a part that ends, ends in a rounded nose; a spike cannot be rounded)
function bluntSpikes(P, maxDeg, cut, span) {
  const n = P.length, cum = [0]; for (let i = 1; i <= n; i++) cum.push(cum[i - 1] + Math.hypot(P[i % n][0] - P[i - 1][0], P[i % n][1] - P[i - 1][1]));
  const L = cum[n], at = (s) => { s = ((s % L) + L) % L; let i = 0; while (cum[i + 1] < s) i++; const u = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1), a = P[i], b = P[(i + 1) % n]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; };
  let A = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
  for (let i = 0; i < n; i++) {
    const p = P[i], a = at(cum[i] - span), b = at(cum[i] + span), u = [a[0] - p[0], a[1] - p[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(u[0], u[1]), lv = Math.hypot(v[0], v[1]);
    const ang = Math.acos(clamp((u[0] * v[0] + u[1] * v[1]) / (lu * lv || 1), -1, 1)) * 180 / Math.PI, convex = (u[0] * v[1] - u[1] * v[0]) * A < 0;
    if (ang > maxDeg || !convex) continue;
    const bx = -(u[0] / lu + v[0] / lv), by = -(u[1] / lu + v[1] / lv), bl = Math.hypot(bx, by) || 1, B = [bx / bl, by / bl];      // out along the spike
    const side = (q) => (q[0] - p[0]) * B[0] + (q[1] - p[1]) * B[1] + cut, out = [];
    for (let k = 0; k < n; k++) { const q = P[k], r = P[(k + 1) % n], sq = side(q), sr = side(r); if (sq <= 0) out.push(q); if ((sq <= 0) !== (sr <= 0)) { const t = sq / (sq - sr); out.push([q[0] + (r[0] - q[0]) * t, q[1] + (r[1] - q[1]) * t]); } }
    return bluntSpikes(out, maxDeg, cut, span);
  }
  return P;
}
// A SOFT BODY (the design pass's builder for a raised mass, fh-block.js): its top is a height field over a grid, raised by the
// distance from its outline, so every edge rolls over in a quarter round of radius bev and no outline, however thin, can fold.
// Grid points just outside the outline are moved onto it, so the top meets the side exactly; a skirt hides where the grid
// meets the outline. o.relief(x, y, d) adds height inside, o.uvBox maps the top's art, o.step the grid, o.hole(x, y) an opening
// in the top. Returns { top, side }.
// (2026-12-07, load item 4) softBody runs softBodyGen to its end in one go; the flipper house's base yields with it (the build's
// longest single steps were its four: 31-47 ms on a Mac)
function softBody(P, H, bev, o) { const g = softBodyGen(P, H, bev, o); let r; do r = g.next(); while (!r.done); return r.value; }
function* softBodyGen(P, H, bev, o) {
  o = o || {}; const step = o.step || 1, n = P.length;
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  x0 = Math.floor(x0) - step; y0 = Math.floor(y0) - step; x1 = Math.ceil(x1) + step; y1 = Math.ceil(y1) + step;
  const nx = Math.round((x1 - x0) / step) + 1, ny = Math.round((y1 - y0) / step) + 1;
  const SN = P.map((a, i) => { const b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; let nx0 = dy / L, ny0 = -dx / L; if (inPoly(P, (a[0] + b[0]) / 2 + nx0 * 0.3, (a[1] + b[1]) / 2 + ny0 * 0.3)) { nx0 = -nx0; ny0 = -ny0; } return [nx0, ny0]; });
  const near = (x, y) => { let best = 1e9, bx = x, by = y, bi = 0, bt = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1; let t = ((x - a[0]) * dx + (y - a[1]) * dy) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = a[0] + dx * t, py = a[1] + dy * t, d = (x - px) * (x - px) + (y - py) * (y - py); if (d < best) { best = d; bx = px; by = py; bi = i; bt = t; } }
    // (the outward normal at the nearest point: the segment's, blended into its neighbour's near a vertex, so it turns smoothly)
    let N0 = SN[bi]; if (bt < 0.02 || bt > 0.98) { const N1 = SN[bt < 0.5 ? (bi + n - 1) % n : (bi + 1) % n], mx = N0[0] + N1[0], my = N0[1] + N1[1], ml = Math.hypot(mx, my) || 1; N0 = [mx / ml, my / ml]; }
    return [Math.sqrt(best), bx, by, N0]; };
  const inside = new Uint8Array(nx * ny), X = new Float32Array(nx * ny), Y = new Float32Array(nx * ny), D = new Float32Array(nx * ny);
  for (let j = 0; j < ny; j++) { for (let i = 0; i < nx; i++) { const k = j * nx + i, x = x0 + i * step, y = y0 + j * step; X[k] = x; Y[k] = y; if (inPoly(P, x, y)) { inside[k] = 1; D[k] = near(x, y)[0]; } } if (j === ny >> 1) yield; }
  yield;
  const used = new Uint8Array(nx * ny);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = j * nx + i; if (!inside[k]) continue; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const q = (j + dj) * nx + i + di; if (j + dj < 0 || j + dj >= ny || i + di < 0 || i + di >= nx || inside[q] || used[q]) continue; const [, bx, by] = near(X[q], Y[q]); X[q] = bx; Y[q] = by; D[q] = 0; used[q] = 2; } used[k] = 1; }
  // (o.hAt(x, y): a top that is not level, its height at each point; H is then its highest)
  const Hat = (x, y) => (o.hAt ? Math.min(H, o.hAt(x, y)) : H);
  const hOf = (k) => { const d = D[k], Hk = Hat(X[k], Y[k]); let h = d >= bev ? Hk : Hk - bev + Math.sqrt(Math.max(0, bev * bev - (bev - d) * (bev - d))); if (o.relief && d > 0) h += o.relief(X[k], Y[k], d) * ss(bev * 0.6, bev * 1.6, d); return h; };
  const Hh = new Float32Array(nx * ny); for (let k = 0; k < nx * ny; k++) if (used[k]) Hh[k] = hOf(k);
  const bx = o.uvBox || [0, 0, 600, 3000], g = new GB(), id = new Int32Array(nx * ny).fill(-1);
  const at = (i, j) => { i = clamp(i, 0, nx - 1); j = clamp(j, 0, ny - 1); const k = j * nx + i; return used[k] ? k : -1; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i; if (!used[k]) continue;
    // the normal from the height field's slope (central differences on the used neighbours)
    const kl = at(i - 1, j), kr = at(i + 1, j), ku = at(i, j - 1), kd = at(i, j + 1);
    const hx = (kr >= 0 && kl >= 0) ? (Hh[kr] - Hh[kl]) / Math.max(1e-3, X[kr] - X[kl]) : 0, hy = (kd >= 0 && ku >= 0) ? (Hh[kd] - Hh[ku]) / Math.max(1e-3, Y[kd] - Y[ku]) : 0;
    let ex = -hx, ey = 1, ez = -hy;
    if (D[k] < bev) { // the round-over's own normal (exact), from the outline's outward normal at the nearest point
      const q = near(X[k], Y[k]), u = clamp((bev - D[k]) / bev, 0, 1), ov = q[0] > 0.05 ? [(q[1] - X[k]) / q[0], (q[2] - Y[k]) / q[0]] : q[3];
      ex = ov[0] * u; ey = Math.sqrt(1 - u * u); ez = ov[1] * u; }
    const L = Math.hypot(ex, ey, ez); id[k] = g.v(WX(X[k]), Hh[k], WZ(Y[k]), ex / L, ey / L, ez / L, (X[k] - bx[0]) / bx[2], 1 - (Y[k] - bx[1]) / bx[3]);
  }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = id[j * nx + i], b = id[j * nx + i + 1], c = id[(j + 1) * nx + i + 1], d = id[(j + 1) * nx + i];
    const nIn = (inside[j * nx + i] + inside[j * nx + i + 1] + inside[(j + 1) * nx + i + 1] + inside[(j + 1) * nx + i]);
    if (nIn === 0) continue;
    if (o.hole && o.hole(x0 + (i + 0.5) * step, y0 + (j + 0.5) * step)) continue;     // (o.hole(x, y): an opening in the top; its edges get the skirt)
    if (a >= 0 && b >= 0 && c >= 0 && d >= 0) g.quad(a, b, c, d);
    else { if (a >= 0 && b >= 0 && c >= 0) g.tri(a, b, c); else if (a >= 0 && c >= 0 && d >= 0) g.tri(a, c, d); else if (a >= 0 && b >= 0 && d >= 0) g.tri(a, b, d); else if (b >= 0 && c >= 0 && d >= 0) g.tri(b, c, d); }
  }
  yield;
  // a skirt down every open edge of the height field, so no gap where the grid meets the outline shows
  { const I = g.i, use = new Map(), key = (a, b) => a < b ? a * 1e7 + b : b * 1e7 + a;
    for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) { const k2 = key(a, b); use.set(k2, (use.get(k2) || 0) + 1); }
    for (let t = 0; t < I.length; t += 3) for (const [a, b] of [[I[t], I[t + 1]], [I[t + 1], I[t + 2]], [I[t + 2], I[t]]]) {
      if (use.get(key(a, b)) !== 1) continue;
      const ax = g.p[a * 3], ay = g.p[a * 3 + 1], az = g.p[a * 3 + 2], bx2 = g.p[b * 3], by2 = g.p[b * 3 + 1], bz = g.p[b * 3 + 2];
      const na = near(ax + 300, az + 1500)[3], nb = near(bx2 + 300, bz + 1500)[3], y0s = H - bev - 1.5;
      const ya = o.hAt ? Hat(ax + 300, az + 1500) - bev - 1.5 : y0s, yb = o.hAt ? Hat(bx2 + 300, bz + 1500) - bev - 1.5 : y0s;
      const v0 = g.v(ax, ay, az, na[0], 0, na[1]), v1 = g.v(bx2, by2, bz, nb[0], 0, nb[1]), v2 = g.v(bx2, yb, bz, nb[0], 0, nb[1]), v3 = g.v(ax, ya, az, na[0], 0, na[1]);
      g.quad(v0, v1, v2, v3);
    } }
  // the sides: straight down from where the round-over starts (its outer edge, H - bev) to the floor
  // (o.y0At: the sides' foot at a point, for a doorway in a side: prism's)
  const side = new GB(); prism(side, P, o.base || 0, H - bev, { top: false, smooth: true, y1At: o.hAt ? (p) => Hat(p[0], p[1]) - bev : null, y0At: o.y0At || null });
  return { top: g.geo(), side: side.geo() };
}
// a repeatable scatter: a number in [0, 1) from two
const fhHash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
const WX = (x) => x - 300, WZ = (y) => y - 1500;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function inPoly(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }

// ============================================================
// GEOMETRY (climb's builders)
// ============================================================
class GB {
  constructor() { this.p = []; this.n = []; this.uv = []; this.i = []; }
  v(x, y, z, nx, ny, nz, u, w) { this.p.push(x, y, z); this.n.push(nx, ny, nz); this.uv.push(u || 0, w || 0); return this.p.length / 3 - 1; }
  tri(a, b, c) {
    const P = this.p, N = this.n;
    const ux = P[b * 3] - P[a * 3], uy = P[b * 3 + 1] - P[a * 3 + 1], uz = P[b * 3 + 2] - P[a * 3 + 2];
    const vx = P[c * 3] - P[a * 3], vy = P[c * 3 + 1] - P[a * 3 + 1], vz = P[c * 3 + 2] - P[a * 3 + 2];
    const fx = uy * vz - uz * vy, fy = uz * vx - ux * vz, fz = ux * vy - uy * vx;
    const nx = N[a * 3] + N[b * 3] + N[c * 3], ny = N[a * 3 + 1] + N[b * 3 + 1] + N[c * 3 + 1], nz = N[a * 3 + 2] + N[b * 3 + 2] + N[c * 3 + 2];
    if (fx * nx + fy * ny + fz * nz < 0) this.i.push(a, c, b); else this.i.push(a, b, c);
  }
  quad(a, b, c, d) { this.tri(a, b, c); this.tri(a, c, d); }
  geo() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.i);
    return g;
  }
}
function merge(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of list) {
    const c = g.attributes.position.count;
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
    if (g.index) { const I = g.index.array; for (let k = 0; k < I.length; k++) idx[io + k] = I[k] + vo; io += I.length; }
    else { for (let k = 0; k < c; k++) idx[io + k] = vo + k; io += c; }
    vo += c;
  }
  const out = new BufferGeometry();
  out.setAttribute('position', new Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  out.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  out.setIndex(Array.from(idx));
  return out;
}
const M4 = new Matrix4(), Q4 = new Quaternion(), V3a = new Vector3(), V3b = new Vector3(), V3c = new Vector3();
const placed = (geo, x, y, h, rotY, sx, sy, sz) => {
  Q4.setFromAxisAngle(V3a.set(0, 1, 0), rotY || 0);
  M4.compose(V3b.set(WX(x), h || 0, WZ(y)), Q4, V3c.set(sx || 1, sy || sx || 1, sz || sx || 1));
  return geo.clone().applyMatrix4(M4);
};
function earcut(P) {
  const n = P.length; let A = 0;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
  const V = []; for (let i = 0; i < n; i++) V.push(A > 0 ? i : n - 1 - i);
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
  const inTri = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  const out = []; let guard = 0;
  while (V.length > 3 && guard++ < 20000) {
    let found = false;
    for (let i = 0; i < V.length; i++) {
      const a = V[(i + V.length - 1) % V.length], b = V[i], c = V[(i + 1) % V.length];
      if (cross(P[a], P[b], P[c]) <= 1e-9) continue;
      let bad = false;
      for (const k of V) { if (k === a || k === b || k === c) continue; if (inTri(P[k], P[a], P[b], P[c])) { bad = true; break; } }
      if (bad) continue;
      out.push(a, b, c); V.splice(i, 1); found = true; break;
    }
    if (!found) break;
  }
  if (V.length === 3) out.push(V[0], V[1], V[2]);
  return out;
}
function laterals(pts, closed) {
  const n = pts.length, out = [];
  const segN = (a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1; return [dy / L, -dx / L]; };
  for (let i = 0; i < n; i++) {
    const prev = i > 0 ? pts[i - 1] : closed ? pts[n - 2] : null, next = i < n - 1 ? pts[i + 1] : closed ? pts[1] : null;
    const n0 = prev ? segN(prev, pts[i]) : null, n1 = next ? segN(pts[i], next) : null;
    let nx, ny;
    if (n0 && n1) { nx = n0[0] + n1[0]; ny = n0[1] + n1[1]; const L = Math.hypot(nx, ny) || 1; nx /= L; ny /= L; const k = clamp(1 / Math.max(0.5, nx * n1[0] + ny * n1[1]), 1, 2); out.push([nx * k, ny * k, nx, ny]); }
    else { const m = n0 || n1; out.push([m[0], m[1], m[0], m[1]]); }
  }
  return out;
}
function sweepFaces(gb, pts, prof, opts) {
  const o = opts || {}, n = pts.length, L = laterals(pts, o.closed);
  const P0 = prof(0), m = P0.length;
  const at = (i, j) => { const q = prof(i)[j]; return [pts[i][0] + L[i][0] * q[0], q[1], pts[i][1] + L[i][1] * q[0]]; };
  // (o.smooth, 2026-12-04, the soft rooms: a bend in the profile gentler than about 44 degrees is shaded as a curve, its two
  // facets sharing one normal, so a half-round top of 10 facets reads as round and not as 10 flat stripes; a real corner
  // (a wall's foot, a floor's edge) stays a corner)
  if (o.smooth) {
    const ne = m - (o.openProfile ? 1 : 0), lim = 0.72, EN = [];
    for (let i = 0; i < n; i++) { const P = prof(i); let cl = 0, cy = 0; for (const q of P) { cl += q[0]; cy += q[1]; } cl /= m; cy /= m; const row = [];
      // (2026-12-04: an edge of no length, two profile points at one place, has no normal: it is null here and its vertices take a
      // neighbour's. It was [0, 0] (eL fell back to 1, so the test below never failed), a vertex normal of no length: NaN in the
      // shader, black pixels the bloom spread into black blocks on the girder's and the ice run's sides)
      for (let j = 0; j < ne; j++) { const q0 = P[j], q1 = P[(j + 1) % m], el = q1[0] - q0[0], ey = q1[1] - q0[1], eL = Math.hypot(el, ey); if (!(eL > 1e-6)) { row.push(null); continue; } let fl = ey / eL, fy = -el / eL;
        if (fl * ((q0[0] + q1[0]) / 2 - cl) + fy * ((q0[1] + q1[1]) / 2 - cy) < 0) { fl = -fl; fy = -fy; } row.push([fl, fy]); }
      EN.push(row); }
    const blend = (a, b) => { if (!a || !b || a[0] * b[0] + a[1] * b[1] < lim) return a || b; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
    for (let j = 0; j < ne; j++) {
      const jp = j > 0 ? j - 1 : o.openProfile ? -1 : ne - 1, jn = j < ne - 1 ? j + 1 : o.openProfile ? -1 : 0, j2 = (j + 1) % m;
      let base = -1;
      for (let i = 0; i < n; i++) {
        const e = EN[i][j] || (jp >= 0 && EN[i][jp]) || (jn >= 0 && EN[i][jn]) || [1, 0], nA = blend(e, jp >= 0 ? EN[i][jp] : null), nB = blend(e, jn >= 0 ? EN[i][jn] : null), a = at(i, j), b = at(i, j2), s = i / (n - 1);
        const ia = gb.v(WX(a[0]), a[1], WZ(a[2]), L[i][2] * nA[0], nA[1], L[i][3] * nA[0], s * (o.uLen || 1), 0);
        const ib = gb.v(WX(b[0]), b[1], WZ(b[2]), L[i][2] * nB[0], nB[1], L[i][3] * nB[0], s * (o.uLen || 1), 1);
        if (base >= 0) gb.quad(base, base + 1, ib, ia);
        base = ia;
      }
    }
  } else
  for (let j = 0; j < m - (o.openProfile ? 1 : 0); j++) {
    const j2 = (j + 1) % m;
    let base = -1;
    for (let i = 0; i < n; i++) {
      const a = at(i, j), b = at(i, j2);
      const q0 = prof(i)[j], q1 = prof(i)[j2], el = q1[0] - q0[0], ey = q1[1] - q0[1], eL = Math.hypot(el, ey) || 1;
      let fl = ey / eL, fy = -el / eL;
      let cl = 0, cy = 0; for (const q of prof(i)) { cl += q[0]; cy += q[1]; } cl /= m; cy /= m;
      if (fl * ((q0[0] + q1[0]) / 2 - cl) + fy * ((q0[1] + q1[1]) / 2 - cy) < 0) { fl = -fl; fy = -fy; }
      const nx = L[i][2] * fl, nz = L[i][3] * fl;
      const s = i / (n - 1);
      const ia = gb.v(WX(a[0]), a[1], WZ(a[2]), nx, fy, nz, s * (o.uLen || 1), 0);
      const ib = gb.v(WX(b[0]), b[1], WZ(b[2]), nx, fy, nz, s * (o.uLen || 1), 1);
      if (base >= 0) gb.quad(base, base + 1, ib, ia);
      base = ia;
    }
  }
  if (!o.closed && !o.noCaps) for (const i of [0, n - 1]) {
    const tdx = pts[i === 0 ? 1 : n - 1][0] - pts[i === 0 ? 0 : n - 2][0], tdy = pts[i === 0 ? 1 : n - 1][1] - pts[i === 0 ? 0 : n - 2][1], tl = Math.hypot(tdx, tdy) || 1;
    const sg = i === 0 ? -1 : 1, nx = sg * tdx / tl, nz = sg * tdy / tl;
    const ids = []; for (let j = 0; j < m; j++) { const a = at(i, j); ids.push(gb.v(WX(a[0]), a[1], WZ(a[2]), nx, 0, nz)); }
    // (o.capStrip, 2026-12-05: a profile of a top run and a bottom run back, point for point (a channel's dished floor): its end
    // closed in strips across, top to bottom. A fan from its first point crossed over the dish, and at the ice run's end on the
    // deck stood 3.8 into the ball)
    if (o.capStrip) for (let j = 0; j < m / 2 - 1; j++) gb.quad(ids[j], ids[j + 1], ids[m - 2 - j], ids[m - 1 - j]);
    else for (let j = 1; j < m - 1; j++) gb.tri(ids[0], ids[j], ids[j + 1]);
  }
}
const boxProf = (hw, y0, y1, c) => { const o = c || 0; return [[o + hw, y1], [o + hw, y0], [o - hw, y0], [o - hw, y1]]; };
// (2026-12-04, soft corners) a plate's section with its thin edges rounded right over: a tall thin plate's top and foot, a wide
// flat plate's two sides (for sweepFaces with { smooth: true })
const pillProf = (hw, y0, y1, c) => { const o = c || 0, h = y1 - y0, out = [], K = 6;
  if (2 * hw <= h) { const r = hw; for (let k = 0; k <= K; k++) { const t = k / K * Math.PI; out.push([o + r * Math.cos(t), y1 - r + r * Math.sin(t)]); } for (let k = 0; k <= K; k++) { const t = Math.PI + k / K * Math.PI; out.push([o + r * Math.cos(t), y0 + r + r * Math.sin(t)]); } }
  else { const r = h / 2, ym = (y0 + y1) / 2; for (let k = 0; k <= K; k++) { const t = -Math.PI / 2 + k / K * Math.PI; out.push([o + hw - r + r * Math.cos(t), ym + r * Math.sin(t)]); } for (let k = 0; k <= K; k++) { const t = Math.PI / 2 + k / K * Math.PI; out.push([o - hw + r + r * Math.cos(t), ym + r * Math.sin(t)]); } }
  return out; };
// a short tube with a wall (r0 inside, r1 outside, L long, on Y), its two rims rounded over (a lathe)
const tubeLathe = (r0, r1, L, ro, seg) => new LatheGeometry(roundOpen([[r1, 0], [r1, L / 2], [r0, L / 2], [r0, -L / 2], [r1, -L / 2], [r1, 0]], ro, 6).map(([r, y]) => new Vector2(r, y)), seg || 48);
// a round tube along a 3D path [[x, y, h]]; its frame is carried along the path, so a corkscrew never twists
function tube3(gb, P, r, seg, opts) {
  const o = opts || {}, n = P.length;
  const W = P.map((p) => new Vector3(WX(p[0]), p[2], WZ(p[1])));
  const F = frames(W);
  const rings = [];
  for (let i = 0; i < n; i++) {
    const { N, B } = F[i], ring = [];
    for (let k = 0; k <= seg; k++) {
      const ang = (k / seg) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const nx = N.x * c + B.x * s, ny = N.y * c + B.y * s, nz = N.z * c + B.z * s;
      ring.push(gb.v(W[i].x + nx * r, W[i].y + ny * r, W[i].z + nz * r, nx, ny, nz, i / (n - 1), k / seg));
    }
    rings.push(ring);
  }
  for (let i = 1; i < n; i++) for (let k = 0; k < seg; k++) gb.quad(rings[i - 1][k], rings[i][k], rings[i][k + 1], rings[i - 1][k + 1]);
  // (o.dome: each end closed by a half ball, not a flat disc: a tube that ends, ends round)
  if (o.dome) for (const i of [0, n - 1]) {
    const T = F[i].T.clone().multiplyScalar(i === 0 ? -1 : 1), { N, B } = F[i], K = Math.max(3, Math.round(seg / 3)); let prev = rings[i];
    for (let j = 1; j <= K; j++) { const ph = j / K * Math.PI / 2, cr = Math.cos(ph), sr = Math.sin(ph), ring = [];
      for (let k = 0; k <= seg; k++) { const ang = (k / seg) * Math.PI * 2, c = Math.cos(ang), s2 = Math.sin(ang), nx = (N.x * c + B.x * s2) * cr + T.x * sr, ny = (N.y * c + B.y * s2) * cr + T.y * sr, nz = (N.z * c + B.z * s2) * cr + T.z * sr;
        ring.push(gb.v(W[i].x + nx * r, W[i].y + ny * r, W[i].z + nz * r, nx, ny, nz)); }
      for (let k = 0; k < seg; k++) gb.quad(prev[k], ring[k], ring[k + 1], prev[k + 1]); prev = ring; }
  }
  if (o.caps && !o.dome) for (const i of [0, n - 1]) {
    const T = F[i].T.clone().multiplyScalar(i === 0 ? -1 : 1);
    const c = gb.v(W[i].x, W[i].y, W[i].z, T.x, T.y, T.z);
    const ids = rings[i].map((id) => gb.v(gb.p[id * 3], gb.p[id * 3 + 1], gb.p[id * 3 + 2], T.x, T.y, T.z));
    for (let k = 0; k < seg; k++) gb.tri(c, ids[k], ids[k + 1]);
  }
}
// rotation-minimising frames along a world-space polyline
function frames(W) {
  const n = W.length, out = [];
  let T = new Vector3().subVectors(W[Math.min(1, n - 1)], W[0]).normalize();
  let N = new Vector3(0, 1, 0).cross(T); if (N.lengthSq() < 1e-6) N = new Vector3(1, 0, 0).cross(T); N.normalize();
  for (let i = 0; i < n; i++) {
    const T1 = new Vector3().subVectors(W[Math.min(n - 1, i + 1)], W[Math.max(0, i - 1)]).normalize();
    // carry N along: remove its part along the new tangent
    N = N.clone().sub(T1.clone().multiplyScalar(N.dot(T1))).normalize();
    const B = new Vector3().crossVectors(T1, N).normalize();
    out.push({ T: T1, N: N.clone(), B });
    T = T1;
  }
  return out;
}
function prism(gb, poly, y0, y1, opts) {
  const o = opts || {}, n = poly.length, I = earcut(poly);
  const bx = o.uvBox || [0, 0, 600, 3000];
  if (o.top !== false) { const ids = poly.map((p) => gb.v(WX(p[0]), y1, WZ(p[1]), 0, 1, 0, (p[0] - bx[0]) / bx[2], 1 - (p[1] - bx[1]) / bx[3])); for (let k = 0; k < I.length; k += 3) gb.tri(ids[I[k]], ids[I[k + 1]], ids[I[k + 2]]); }
  if (o.bottom) { const ids = poly.map((p) => gb.v(WX(p[0]), y0, WZ(p[1]), 0, -1, 0)); for (let k = 0; k < I.length; k += 3) gb.tri(ids[I[k]], ids[I[k + 1]], ids[I[k + 2]]); }
  if (o.sides === false) return;
  const sb = o.sideGB || gb;
  const outN = []; for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    let nx = dy / L, ny = -dx / L; const mx = (a[0] + b[0]) / 2 + nx * 0.5, my = (a[1] + b[1]) / 2 + ny * 0.5;
    if (inPoly(poly, mx, my)) { nx = -nx; ny = -ny; }
    outN.push([nx, ny]);
  }
  for (let i = 0; i < n; i++) {
    const a = poly[i], b = poly[(i + 1) % n];
    let na = outN[i], nb = outN[i];
    if (o.smooth) {
      const pa = outN[(i + n - 1) % n], pb = outN[(i + 1) % n];
      if (pa[0] * na[0] + pa[1] * na[1] > 0.8) { const x = pa[0] + na[0], y = pa[1] + na[1], L = Math.hypot(x, y); na = [x / L, y / L]; }
      if (pb[0] * nb[0] + pb[1] * nb[1] > 0.8) { const x = pb[0] + nb[0], y = pb[1] + nb[1], L = Math.hypot(x, y); nb = [x / L, y / L]; }
    }
    const ya = o.y1At ? o.y1At(a) : y1, yb = o.y1At ? o.y1At(b) : y1;      // (o.y1At(p): the sides' top, where it is not level)
    // (o.y0At(p), 2026-12-04: the sides' foot, where it is not level: a doorway cut up into a side, as real faces)
    const fa = o.y0At ? o.y0At(a) : y0, fb = o.y0At ? o.y0At(b) : y0;
    const v0 = sb.v(WX(a[0]), fa, WZ(a[1]), na[0], 0, na[1]), v1 = sb.v(WX(a[0]), ya, WZ(a[1]), na[0], 0, na[1]);
    const v2 = sb.v(WX(b[0]), yb, WZ(b[1]), nb[0], 0, nb[1]), v3 = sb.v(WX(b[0]), fb, WZ(b[1]), nb[0], 0, nb[1]);
    sb.quad(v0, v1, v2, v3);
  }
}
// a moulded slab (2026-11-30): a prism whose top edge is ROUNDED OVER by a fillet of radius bev, so the edge catches the
// light as a band and the part reads as a solid, never a flat cut-out (owner: the parts looked "like a flat 2d game").
// The top face (inset by bev) goes in gb with prism's uvBox; the fillet and the sides in o.sideGB (or gb).
function filletPrism(gb, poly, y0, y1, bev, opts) {
  // o.dome (radians): the top's own edge normals lean out by this much, so across the top the light falls off from the
  // middle to the edges as over a gently domed moulding (the top stays flat; only its shading is a dome's)
  const o = opts || {}, steps = o.steps || 5, n = poly.length, sb = o.sideGB || gb, bx = o.uvBox || [0, 0, 600, 3000], f0 = o.dome || 0;
  const g1 = grow(poly, 1), out = poly.map((p, i) => { const dx = g1[i][0] - p[0], dy = g1[i][1] - p[1], L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L]; });
  // (o.unloop, 2026-12-04: a corner rounded tighter than the roll-over, or a tooth narrower than two of it, inset by it, crosses
  // itself; the top's earcut then drops part of the top (a fuel-tanks deck tooth, the saddle, a 7-wide bar). Each small loop is
  // closed at its crossing instead: the vertices inside it all sit there, so the count stays and the rows still pair)
  const ring0 = (d) => poly.map((p, i) => [p[0] + out[i][0] * d, p[1] + out[i][1] * d]), ring = o.unloop ? (d) => unloop(ring0(d)) : ring0;
  const top = ring(-bev * (1 - Math.sin(f0))), I = earcut(top), yT = y1 - bev * (1 - Math.cos(f0));
  const ids = top.map((p, i) => gb.v(WX(p[0]), yT, WZ(p[1]), out[i][0] * Math.sin(f0), Math.cos(f0), out[i][1] * Math.sin(f0), (p[0] - bx[0]) / bx[2], 1 - (p[1] - bx[1]) / bx[3]));
  for (let k = 0; k < I.length; k += 3) gb.tri(ids[I[k]], ids[I[k + 1]], ids[I[k + 2]]);
  const rows = [];
  for (let s = 0; s <= steps; s++) {
    const f = f0 + s / steps * (Math.PI / 2 - f0), sn = Math.sin(f), cs = Math.cos(f), d = -bev * (1 - sn), h = y1 - bev * (1 - cs);
    rows.push(ring(d).map((p, i) => sb.v(WX(p[0]), h, WZ(p[1]), out[i][0] * sn, cs, out[i][1] * sn)));
  }
  if (y1 - bev > y0 + 0.01) rows.push(poly.map((p, i) => sb.v(WX(p[0]), y0, WZ(p[1]), out[i][0], 0, out[i][1])));
  for (let s = 1; s < rows.length; s++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; sb.quad(rows[s - 1][i], rows[s - 1][j], rows[s][j], rows[s][i]); }
}
// a closed ring's small self-crossing loops (up to a quarter of its points) closed at their crossings, its point count kept
function unloop(P) {
  const n = P.length, K = Math.max(3, Math.floor(n / 4));
  const X = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0]; if (Math.abs(den) < 1e-12) return null;
    const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den, u = ((c[0] - a[0]) * r[1] - (c[1] - a[1]) * r[0]) / den; return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9 ? [a[0] + r[0] * t, a[1] + r[1] * t] : null; };
  for (let pass = 0; pass < 4; pass++) { let hit = false;
    for (let i = 0; i < n; i++) for (let k = 2; k <= K; k++) { const j = (i + k) % n; if ((j + 1) % n === i) continue;
      const q = X(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n]); if (!q) continue;
      for (let m = 1; m <= k; m++) P[(i + m) % n] = q.slice(); hit = true; break; }
    if (!hit) break; }
  return P;
}
function grow(P, d) {
  const n = P.length; let A = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
  return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], tx = b[0] - a[0], ty = b[1] - a[1], L = Math.hypot(tx, ty) || 1, s = A > 0 ? 1 : -1; return [p[0] + s * ty / L * d, p[1] - s * tx / L * d]; });
}
function resampleClosed(P, step) {
  const out = []; const n = P.length;
  for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L / step)); for (let j = 0; j < k; j++) out.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); }
  return out;
}


// ============================================================
// TEXTURES
// ============================================================
function ctex(c, srgb) { const t = new CanvasTexture(c); t.colorSpace = srgb === false ? '' : SRGBColorSpace; return t; }
function star(g, x, y, r, k, n, rot) { k = k || 0.42; n = n || 5; rot = rot == null ? -Math.PI / 2 : rot; g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot + i * Math.PI / n, rr = i % 2 ? r * k : r; if (i) g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); }
function radialTex(stops, size) { const n = size || 128, c = cv(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [o, col] of stops) gr.addColorStop(o, col); g.fillStyle = gr; g.fillRect(0, 0, n, n); return ctex(c); }
// an insert's jewel: bright in the middle, darker at the rim (tinted per instance)
const jewelTex = () => radialTex([[0, '#FFFFFF'], [0.45, '#F2F2F2'], [0.8, '#C8C8C8'], [1, '#8A8A8A']], 64);
// the glow round a lit lamp: a thin bright core and a tight feather, never a wide wash
const glowTex = () => radialTex([[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(255,255,255,0.75)'], [0.45, 'rgba(255,255,255,0.22)'], [0.7, 'rgba(255,255,255,0.05)'], [1, 'rgba(255,255,255,0)']], 128);
const blobTex = () => radialTex([[0, 'rgba(0,0,0,0.75)'], [0.45, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']], 64);
function holeTex() {
  const n = 128, c = cv(n, n), g = c.getContext('2d');
  const gr = g.createRadialGradient(56, 52, 2, 64, 64, 62); gr.addColorStop(0, '#000000'); gr.addColorStop(0.75, '#0B0F17'); gr.addColorStop(0.92, '#1A2230'); gr.addColorStop(1, 'rgba(26,34,48,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 63, 0, Math.PI * 2); g.fill(); return ctex(c);
}
// a dumbbell plate's face, the gym's bumper cap: cast iron, a raised rim, a chrome boss, and a lit ring under the rim
function plateTex() {
  const n = 256, c = cv(n, n), g = c.getContext('2d');
  const gr = g.createRadialGradient(100, 92, 10, 128, 128, 128); gr.addColorStop(0, '#6A6F78'); gr.addColorStop(0.7, '#3A3E46'); gr.addColorStop(1, '#202329');
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
  g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(128, 128, 110, 0, Math.PI * 2); g.arc(128, 128, 98, 0, Math.PI * 2, true); g.fill('evenodd');
  const lit = g.createRadialGradient(128, 128, 60, 128, 128, 92); lit.addColorStop(0, 'rgba(255,190,110,0)'); lit.addColorStop(0.7, 'rgba(255,190,110,0.55)'); lit.addColorStop(1, 'rgba(255,190,110,0)');
  g.fillStyle = lit; g.beginPath(); g.arc(128, 128, 94, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(128, 128, 58, 0, Math.PI * 2); g.fill();
  const bg = g.createRadialGradient(118, 116, 4, 128, 128, 34); bg.addColorStop(0, '#F4F6F9'); bg.addColorStop(1, '#8C939E');
  g.fillStyle = bg; g.beginPath(); g.arc(128, 128, 32, 0, Math.PI * 2); g.fill();
  return ctex(c);
}
// the dumbbells' lit caps (climb's caps): warm amber, a cream disc, a dumbbell printed on it
function capTex(hex) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), col = new Color(hex);
  const hi = '#' + col.clone().lerp(new Color('#FFFFFF'), 0.35).getHexString(), lo = '#' + col.clone().multiplyScalar(0.55).getHexString();
  const gr = g.createRadialGradient(100, 92, 10, 128, 128, 128); gr.addColorStop(0, hi); gr.addColorStop(0.7, hex); gr.addColorStop(1, lo);
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
  g.fillStyle = 'rgba(255,246,228,0.22)';
  for (let i = 0; i < 10; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 5); g.beginPath(); g.moveTo(-6, -52); g.lineTo(6, -52); g.lineTo(14, -120); g.lineTo(-14, -120); g.closePath(); g.fill(); g.restore(); }
  g.fillStyle = '#FFF4E0'; g.beginPath(); g.arc(128, 128, 50, 0, Math.PI * 2); g.fill();
  g.fillStyle = lo; g.fillRect(96, 123, 64, 10);
  for (const x of [88, 168]) { g.beginPath(); g.roundRect(x - 10, 104, 20, 48, 5); g.fill(); }
  return ctex(c);
}
// the pool's caps are lifebuoys: red and white quarters round a cream centre
function buoyTex() {
  const n = 256, c = cv(n, n), g = c.getContext('2d');
  for (let q = 0; q < 8; q++) { g.fillStyle = q % 2 ? '#F4EFE6' : '#D8382A'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 128, q * Math.PI / 4, (q + 1) * Math.PI / 4); g.closePath(); g.fill(); }
  const sh = g.createRadialGradient(100, 92, 10, 128, 128, 128); sh.addColorStop(0, 'rgba(255,255,255,0.25)'); sh.addColorStop(0.7, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.3)'); g.fillStyle = sh; g.fillRect(0, 0, n, n);
  const ce = g.createRadialGradient(120, 118, 4, 128, 128, 58); ce.addColorStop(0, '#FFF8EC'); ce.addColorStop(1, '#F0D9A8'); g.fillStyle = ce; g.beginPath(); g.arc(128, 128, 56, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#2E9FD8'; g.beginPath(); g.arc(128, 128, 18, 0, Math.PI * 2); g.fill();
  return ctex(c);
}
// the hall's caps are warning beacons: an amber lens in a red housing, hazard stripes round the rim
function beaconTex() {
  const n = 256, c = cv(n, n), g = c.getContext('2d');
  g.save(); g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.clip();
  for (let q = 0; q < 16; q++) { g.fillStyle = q % 2 ? '#1C1C1E' : '#E8B22E'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 128, q * Math.PI / 8, (q + 1) * Math.PI / 8); g.closePath(); g.fill(); }
  g.restore();
  const rg = g.createRadialGradient(110, 104, 8, 128, 128, 96); rg.addColorStop(0, '#E8574A'); rg.addColorStop(1, '#8E1A12'); g.fillStyle = rg; g.beginPath(); g.arc(128, 128, 96, 0, Math.PI * 2); g.fill();
  const lens = g.createRadialGradient(116, 112, 4, 128, 128, 58); lens.addColorStop(0, '#FFF3C8'); lens.addColorStop(0.5, '#FFC24A'); lens.addColorStop(1, '#C27A12'); g.fillStyle = lens; g.beginPath(); g.arc(128, 128, 58, 0, Math.PI * 2); g.fill();
  return ctex(c);
}
// a beacon's light (its cap's emissive map): the amber lens alone, so a lit beacon is its lens lit, not its stripes
function beaconLensTex() {
  const n = 256, c = cv(n, n), g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, n, n);
  const lens = g.createRadialGradient(116, 112, 4, 128, 128, 60); lens.addColorStop(0, '#FFF3C8'); lens.addColorStop(0.5, '#FFC24A'); lens.addColorStop(0.92, '#C27A12'); lens.addColorStop(1, 'rgba(194,122,18,0)');
  g.fillStyle = lens; g.beginPath(); g.arc(128, 128, 60, 0, Math.PI * 2); g.fill();
  return ctex(c);
}
// a target's printed face
function faceTex(kind) {
  const w = 256, h = 160, c = cv(w, h), g = c.getContext('2d');
  const F = { weight: ['#C8342A', '#6A150E', '#FFF1D8'], screen: ['#1D3B2B', '#0C1A12', '#57D38C'], suit: ['#F2EEE6', '#B9B2A4', '#C8301E'], hatch: ['#F2EEE6', '#B9B2A4', '#C8301E'],
    pennant: ['#2F6FE0', '#143A8A', '#FFF1D8'], mark: ['#FBF6EA', '#D9D0BD', '#C8301E'], markB: ['#3A7EE0', '#1D4A92', '#F4EFE6'], backstroke: ['#2E7FD0', '#164A8A', '#FFF1D8'], flag: ['#F2BE3A', '#B37A12', '#1C1C1E'],
    umbilical: ['#3E8CFF', '#173E86', '#F2BE3A'], throttle: ['#D8DEE8', '#6E7888', '#1C1C1E'], vent: ['#3A414C', '#181C22', '#8FA0B4'], frame: ['#F2B43A', '#A8660E', '#3A2408'], warn: ['#E0402E', '#7A1810', '#FFD25A'] }[kind];
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, F[0]); gr.addColorStop(1, F[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(0, 0, w, 12);
  g.fillStyle = F[2];
  if (kind === 'weight') { g.font = '800 70px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('20', w / 2, h / 2 + 6); }
  else if (kind === 'screen') { g.lineWidth = 8; g.strokeStyle = F[2]; g.beginPath(); for (let x = 20; x <= w - 20; x += 4) { const y = h / 2 + Math.sin(x * 0.09) * 30 * Math.sin(x * 0.017); if (x === 20) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
  else if (kind === 'pennant') { g.fillRect(0, h * 0.36, w, h * 0.14); star(g, w * 0.36, h * 0.43, 30); }
  else if (kind === 'backstroke') { for (let k = 0; k < 3; k++) { g.fillStyle = k === 1 ? '#D8382A' : '#FFF1D8'; g.fillRect(0, h * (0.2 + k * 0.22), w, h * 0.11); } }
  else if (kind === 'flag') { g.fillStyle = '#1C1C1E'; for (let x = -h; x < w; x += 48) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 24, h); g.lineTo(x + 24 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); } }
  else if (kind === 'mark' || kind === 'markB') { for (const [r, col] of [[56, F[2]], [40, F[0]], [24, F[2]]]) { g.fillStyle = col; g.beginPath(); g.arc(w / 2, h / 2 + 4, r, 0, Math.PI * 2); g.fill(); } }
  // the engines': an umbilical arm's plate (blue, the drill's colour, a hazard band across it); the throttle's lever; a vent's grille
  else if (kind === 'umbilical') { g.save(); g.beginPath(); g.rect(0, h * 0.38, w, h * 0.3); g.clip(); g.fillStyle = '#1C1C1E'; g.fillRect(0, h * 0.38, w, h * 0.3); g.fillStyle = F[2]; for (let x = -h; x < w; x += 40) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 20, h); g.lineTo(x + 20 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); } g.restore(); }
  else if (kind === 'throttle') { g.fillRect(w * 0.18, h * 0.42, w * 0.64, h * 0.16); g.beginPath(); g.arc(w * 0.82, h * 0.5, 22, 0, Math.PI * 2); g.fill(); }
  // the fuel tanks' ring frames: a riveted frame band across amber (2026-12-02)
  else if (kind === 'frame') { g.fillRect(0, h * 0.4, w, h * 0.2); g.fillStyle = '#E8C070'; for (let x = 18; x < w; x += 34) { g.beginPath(); g.arc(x, h * 0.5, 5.5, 0, Math.PI * 2); g.fill(); } }
  // (trio-div: the hall's warning lights: an amber triangle, a dark bar and dot in it)
  else if (kind === 'warn') { g.beginPath(); g.moveTo(w / 2, 22); g.lineTo(w / 2 + 62, h - 22); g.lineTo(w / 2 - 62, h - 22); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = F[2]; g.stroke(); g.fill();
    g.fillStyle = '#2A0A06'; g.fillRect(w / 2 - 6, 58, 12, 44); g.beginPath(); g.arc(w / 2, 116, 7, 0, Math.PI * 2); g.fill(); }
  else if (kind === 'vent') { for (let y = 24; y < h - 10; y += 22) { const sl = g.createLinearGradient(0, y, 0, y + 14); sl.addColorStop(0, F[2]); sl.addColorStop(1, '#2A3038'); g.fillStyle = sl; g.fillRect(16, y, w - 32, 12); } }
  else { g.fillRect(0, h * 0.62, w, h * 0.16); }
  return ctex(c);
}
// THE ENGINES' (R3): a valve's handwheel (the valve bumpers' cap): red spokes round a steel hub
function valveTex() {
  const n = 256, c = cv(n, n), g = c.getContext('2d');
  const gr = g.createRadialGradient(100, 92, 10, 128, 128, 128); gr.addColorStop(0, '#5A6270'); gr.addColorStop(0.75, '#2C313A'); gr.addColorStop(1, '#161A20');
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
  const rim = g.createRadialGradient(110, 104, 60, 128, 128, 118); rim.addColorStop(0, '#E8574A'); rim.addColorStop(1, '#8E1A12');
  g.fillStyle = rim; g.beginPath(); g.arc(128, 128, 116, 0, Math.PI * 2); g.arc(128, 128, 92, 0, Math.PI * 2, true); g.fill('evenodd');
  for (let i = 0; i < 5; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI * 2 / 5); g.fillStyle = '#C8342A'; g.beginPath(); g.roundRect(-9, -98, 18, 70, 6); g.fill(); g.restore(); }
  const hub = g.createRadialGradient(118, 116, 4, 128, 128, 34); hub.addColorStop(0, '#F4F6F9'); hub.addColorStop(1, '#8C939E');
  g.fillStyle = hub; g.beginPath(); g.arc(128, 128, 30, 0, Math.PI * 2); g.fill();
  return ctex(c);
}
// a pressure gauge's dial (the gauges' faces): cream, ticks, a red sector, a needle
function dialTex() {
  const n = 256, c = cv(n, n), g = c.getContext('2d');
  const gr = g.createRadialGradient(110, 104, 10, 128, 128, 128); gr.addColorStop(0, '#FFF8EC'); gr.addColorStop(0.85, '#E4DCCB'); gr.addColorStop(1, '#9C9484');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#C8301E'; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 104, -0.25 * Math.PI, 0.25 * Math.PI); g.closePath(); g.fill();
  g.fillStyle = '#FFF4E2'; g.beginPath(); g.arc(128, 128, 86, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#1C1C1E';
  for (let i = 0; i <= 10; i++) { const a = Math.PI * 0.75 + i * Math.PI * 1.5 / 10; g.save(); g.translate(128, 128); g.rotate(a); g.fillRect(84, -3, i % 5 ? 14 : 22, 6); g.restore(); }
  g.save(); g.translate(128, 128); g.rotate(-0.35 * Math.PI); g.fillStyle = '#1C1C1E'; g.beginPath(); g.moveTo(-6, 6); g.lineTo(80, 0); g.lineTo(-6, -6); g.closePath(); g.fill(); g.restore();
  g.fillStyle = '#3A3E46'; g.beginPath(); g.arc(128, 128, 12, 0, Math.PI * 2); g.fill();
  return ctex(c);
}
function chevronTex() {   // pointing +x
  const n = 128, c = cv(n, n), g = c.getContext('2d'), sz = 110, x = 64, y = 64;
  const gr = g.createLinearGradient(0, 20, 0, 108); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(1, '#C8C8C8');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x + sz * 0.5, y); g.lineTo(x - sz * 0.45, y - sz * 0.5); g.lineTo(x - sz * 0.45, y - sz * 0.16); g.lineTo(x + sz * 0.02, y);
  g.lineTo(x - sz * 0.45, y + sz * 0.16); g.lineTo(x - sz * 0.45, y + sz * 0.5); g.closePath(); g.fill();
  return ctex(c);
}
function beltTex() {
  // rubber tread: slats across the belt, each with a light top edge and a shadow (value, not line), a worn centre
  const c = cv(256, 64), g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, '#30343B'); gr.addColorStop(0.5, '#3A3F47'); gr.addColorStop(1, '#2A2E34'); g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
  for (let x = 0; x < 256; x += 32) { g.fillStyle = 'rgba(0,0,0,0.38)'; g.fillRect(x, 0, 12, 64); g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(x + 12, 0, 3, 64); }
  const t = ctex(c); t.wrapS = RepeatWrapping; return t;
}

// ============================================================
// THE RENDERER
// ============================================================
// (2026-12-07, load item 4) THE BUILD IN SLICES. Built in one go, this froze the owner's iPhone 5.9-6.7 s while the game opened:
// no animation, no touch. It is a generator now: it yields between its sections and inside the longest of them, each yield the
// share of the build done by then (of its time, measured on a Mac at 6x CPU), so a loading bar fed by it moves about evenly.
// create(o) runs it to the end in one go, as it always ran (every tool and harness calls it); the page builds with createAsync(o),
// a slice at a time (both after this function). CS: the slices, for measure.boot(). What it reads from outside cannot change
// while it waits between slices: no clock, no window size, no game state; the address's query; Math.random only for the bubbles'
// places (their state in JS, not the scene). The pictures and the font that arrive meanwhile each repaint only their own canvas,
// whole, as they did after the build. So the scene built in slices is the one built in one go (scene dumps: 0 differences).
function* createGen(o, CS) {
  const SIM = o.SIM, MODE = o.mode, REDUCED = !!o.reduced;
  const R = SIM.K.R;
  const canvas = o.canvas;
  let NOWORDS = false;          // harness: every printed word left off (the no-words test)
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no webgl2');
  const renderer = new WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACES; renderer.toneMappingExposure = 1.05;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 60, 12000);
  const DPR_CAP = 2;
  // (2026-12-07, load item 4) The canvas sized now, while the GPU has nothing to do, when the page says what its size will be (o.size:
  // CSS width, height, the device's pixel ratio; createAsync's caller). Sizing it once the table is built (layout) then changes
  // nothing. A change of size waits for the GPU to finish all it has queued, and at the end of a build in slices that was the 2D
  // canvases the build had painted: a freeze of 0.2-0.9 s on a Mac (0.07-0.15 s built in one go)
  if (o.size && o.size[0] > 0 && o.size[1] > 0) { renderer.setPixelRatio(Math.max(1, Math.min(DPR_CAP, o.size[2] || 1))); renderer.setSize(o.size[0], o.size[1], false); }
  const INV = [];               // harness: every part, by kind, where it stands (the density detector reads it)
  const inv = (cat, x, y, what) => INV.push({ cat, x, y, what });
  // THE HALL as a building (2026-12-01): its control gallery's deck, its simulator ramp and capsule (play.js HP, HALL, SIMR)
  const HPm = SIM.HP && SIM.HALL && SIM.SIMR ? SIM.HP : null;
  // (trio-div, 2026-12-08, the hall's model: the centrifuge's cup comes for the ball through a hole in the floor (play.js
  // HP.cfHole), and the loop is a floor lane up the left wall to a kicker (HP.glane))
  const CFHOLE = HPm && HPm.cfHole ? SIM.SAUCERS.find((q) => q.kind === 'cfcup') || null : null;
  const GLANE = HPm && SIM.HALL.glane && SIM.LOOP.kicker ? SIM.HALL.glane : null;
  const HALL_PUMP_H = 26;      // the pump room's roof: under the loop's wire (its rails at 38 and over)
  // THE ENGINES as a building (2026-12-02): the tank skirt's deck, the dome, the vent stacks, the LOX line's fork (play.js EP, ENG)
  const ENGm = SIM.EP && SIM.ENG && SIM.LOX_DOWN && SIM.EP.deck ? SIM.EP : null;
  // THE FUEL TANKS as a building (2026-12-02): the fuel deck, the LOX tank and its pump, the drain valve, the feed line's riser,
  // the drain line and the sump under glass (play.js FP, TNK)
  const TNKm = SIM.FP && SIM.TNK && SIM.PUMP && SIM.DRAINL && SIM.FEED_DOWN ? SIM.FP : null;
  const tnkDeckSh = [];        // (the shadows that fall on the fuel deck, its parts' and the bottles': TNKB.paintDeck)
  // THE CAPSULE as a building (2026-12-02): the cabin floor and the window, the padded walls, the life support bay, the
  // orbit's ring round the window, the staging hatch (play.js CP, CAP, LIFE, VENTR)
  const CAPm = SIM.CP && SIM.CAP && SIM.LIFE && SIM.VENTR && SIM.RAMP_O && SIM.ORB && SIM.RAMP_O.holdS != null ? SIM.CP : null;
  const capDeckSh = [];        // (the shadows that fall on the bay's deck: CAPB.paintDeck)
  // a room's raised floor (its floor 1): the gym's balcony and pier (2026-12-01), the tank's gantry, the hall's gallery,
  // the engines' tank skirt (2026-12-02), the fuel tanks' fuel deck (2026-12-02), the capsule's life support bay (2026-12-02)
  const deckOf = (r) => (r === 0 ? (SIM.GP ? SIM.GP.deck : 0) : r === 1 && SIM.TP ? SIM.TP.deck : r === 2 && HPm ? HPm.deck : r === 3 && ENGm ? ENGm.deck : r === 4 && TNKm ? TNKm.deck : r === 5 && CAPm ? CAPm.deck : 0);
  // the oxygen locker: its height, the niche round the cup under its roof (a ball held in the cup sits in it), where the
  // canister lies on its top
  const ENG_LOCK = { h: 34, nicheH: 26, nicheR: 16.5, can: [50] };

  function makeEnv(lo, mid, hi) {
    const s = new Scene();
    const sph = new SphereGeometry(100, 32, 16), pos = sph.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 100, c = y < 0 ? lo.clone().lerp(mid, ss(-1, 0, y)) : mid.clone().lerp(hi, ss(0, 0.8, y)); col.push(c.r, c.g, c.b); }
    sph.setAttribute('color', new Float32BufferAttribute(col, 3));
    s.add(new Mesh(sph, new MeshBasicMaterial({ side: BackSide, vertexColors: true })));
    const box = (w, h, p, hex, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(k), side: DoubleSide })); m.position.set(p[0], p[1], p[2]); m.lookAt(0, 0, 0); s.add(m); };
    box(70, 40, [-35, 70, -55], '#FFE9CC', 3.2); box(90, 30, [10, 92, 5], '#FFFFFF', 1.7); box(16, 80, [85, 25, 10], '#BFD6FF', 1.4);
    box(80, 18, [0, 30, 88], '#FFD8B0', 1.0); box(18, 18, [-80, 20, 40], '#FF9A5A', 1.6); box(14, 14, [60, 10, -80], '#7FB2FF', 1.6);
    const pm = new PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    return tex;
  }
  yield 0.007;
  scene.environment = makeEnv(new Color('#2C2826'), new Color('#45423F'), new Color('#6A707C'));
  yield 0.022;
  const ballEnv = makeEnv(new Color('#5E5650'), new Color('#8C8780'), new Color('#C9CED8'));
  const key = new DirectionalLight(0xFFF1E0, 1.25); key.position.set(-LX * 1000, 1000, -LY * 1000); scene.add(key, key.target);
  scene.add(new HemisphereLight(0xE8EEFF, 0x1A2236, 0.55));
  yield 0.029;
  // ---------- SHADOWS AND CHROME (2026-12-05, the owner: "Objects are not casting shadows on the floor or other objects as they
  // should and it is making everything look like it is floating and look very plasticky and fake. I am also missing the chrome
  // feel of real pinball machines"). The plan's steps 1-4 (sketches/2026-12-04-shadows-chrome/PLAN.md), modelled in the fuel tanks
  // and approved by the owner the same day ("Yes  shadows and chrome go on in every room"): ON in every room, ?shadows=0 turns
  // them off (the escape hatch, and every comparison). (1) Real shadows from the key light: a shadow map (PCF, soft) whose
  // orthographic camera is fitted to what is on screen (shadowFit: the canvas's corners met at the floor and at the tallest part,
  // in the light's own frame, its up the table's, so the map is long as the view is), and moved only in whole texels, so a
  // shadow's edge does not crawl as the camera climbs; where the view spans two rooms both are in it. Every solid part casts and
  // every lit surface takes them, the painted floors and the fuel deck too (their painting is emitted light, which a shadow map
  // does not darken: SHD.shadeEmissive darkens it by the shadow the key light finds there). The sun a little lower than the
  // painted shadows' (1.3 times their offset), so that from the game's camera a shadow reaches out from under its part.
  // (2) The painted silhouettes kept only as contact shadows, tight and dark at each part's foot. (3) Chrome: a second room to
  // mirror for every metal, near black with hard bright strips in it (the cabinet's light rails down both sides, the backbox over
  // the top, warm bulbs low), blurred only by each metal's own roughness; chrome's roughness halved and its metal 1. The ball keeps
  // its own room to mirror (it read too dark in this one; &ballchrome=1 shows it). (4) A clear coat on painted metal (the girders,
  // the house bodies, painted steel): a thin lacquer that mirrors the same strips. (5) On a slow machine the shadows step down
  // with the picture (SHD.lvl, in the frame loop): drawn every second frame, then a map half the size, then none. The map is drawn
  // every SHD.every frames (1: the ball moves every frame; &shevery=2 halves its cost, its shadow a frame behind). Harness knobs,
  // by address, for the look only: shsun (the sun's offset, 1.3), shkey (the key's raise, 1.25), shek (how far the painting
  // darkens in shadow, 0.55), shnofloor=1 (the floors take none), shcoat=0 (no clear coat), shwire=1 (the engines' wireforms
  // mirror the cabinet too), shlvl=N (start N steps down the slow machine's ladder), shfloor=N and shwarm=1 (the cabinet's floor,
  // below), shsatin (how much the satin metals mirror, 1)
  const SHADOWS = !(typeof location !== 'undefined' && /[?&]shadows=0(&|$)/.test(location.search));
  const QV = (k, d) => { const m = typeof location !== 'undefined' && new RegExp('[?&]' + k + '=([0-9.]+)').exec(location.search); return m ? +m[1] : d; };      // (harness: a number from the address)
  const SUNK = QV('shsun', 1.3), SHEK = QV('shek', 0.55);
  const SHD = { on: SHADOWS, every: QV('shevery', 1), ballChrome: /[?&]ballchrome=1/.test(typeof location !== 'undefined' ? location.search : ''), dir: new Vector3(-LX * SUNK, 1, -LY * SUNK).normalize(), env: null, done: false, n: 0,
    lvl: 0, dead: false, nosnap: QV('shsnap', 1) === 0, hw: 0, hh: 0, ms: [0, 0], pen: 0, X: new Vector3(), Y: new Vector3(), Z: new Vector3(), fits: 0, moves: 0, last: [0, 0] };
  if (SHADOWS) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    // (the map is long as the view is: about 660 x 1390 of the light's frame on a phone, 650 x 1200 on a desktop. A phone's
    // 768 x 1536 is 0.9 of a unit a texel, a desktop's 1280 x 2560 0.5: each as fine or finer than the fuel tanks' approved 1024
    // and 2048 squares fitted to the room (1.1 and 0.55). Its softness is set in units, as the approved one was: 2.75 a phone, 1.9)
    SHD.ms = MODE === 'mobile' ? [768, 1536] : [1280, 2560]; SHD.pen = MODE === 'mobile' ? 2.75 : 1.9;
    key.shadow.mapSize.set(SHD.ms[0], SHD.ms[1]); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.9; key.shadow.radius = 2.5;
    key.shadow.camera.up.set(0, 0, -1);
    key.castShadow = true;
    // the light's own frame: Z toward the sun, X along the table's width, Y up the table (as its camera's lookAt makes them)
    SHD.Z.copy(SHD.dir); SHD.X.crossVectors(key.shadow.camera.up, SHD.Z).normalize(); SHD.Y.crossVectors(SHD.Z, SHD.X);
    SHD.env = (() => {
      // (its floor the playfield under the parts, which a part's sides mirror; a dark band at the horizon, the cabinet's walls,
      // the hard line across every piece of chrome; over it a dim cabinet with the light in it. The floor is a dark neutral, the
      // cabinet's own grey: until 2026-12-05 it was a lit warm brown (#806A5A), and the posts (chrome, #f2f4f7) mirrored it evenly
      // on their flat sides, the steels too, and stood tan in rooms whose floors are blue or red: wood or plastic, not metal.
      // Neutral, the posts stay gunmetal with the cabinet's lights in them: at 72 a post's sides are as bright as they were with
      // no shadows (44 read black, 96 pale). &shfloor=N its level (0-255, 72), &shwarm=1 the old brown)
      const s = new Scene(), sph = new SphereGeometry(100, 48, 32), pos = sph.attributes.position, col = [];
      const FL = QV('shfloor', 72) / 255, nt = (k) => new Color().setRGB(FL * k * 0.94, FL * k * 0.97, FL * k * 1.04, SRGBColorSpace);
      const K = (QV('shwarm', 0) ? [[-1, new Color('#806A5A')], [-0.35, new Color('#6E5C50')], [-0.06, new Color('#4A4038')]] : [[-1, nt(1)], [-0.35, nt(0.9)], [-0.06, nt(0.62)]])
        .concat([[0, '#0E0F13'], [0.07, '#22262E'], [0.5, '#3A3F4A'], [1, '#505662']].map(([y, h]) => [y, new Color(h)]));
      for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 100; let c = K[K.length - 1][1]; for (let k = 1; k < K.length; k++) if (y <= K[k][0]) { c = K[k - 1][1].clone().lerp(K[k][1], (y - K[k - 1][0]) / (K[k][0] - K[k - 1][0])); break; } col.push(c.r, c.g, c.b); }
      sph.setAttribute('color', new Float32BufferAttribute(col, 3)); s.add(new Mesh(sph, new MeshBasicMaterial({ side: BackSide, vertexColors: true })));
      const strip = (w, h, p, hex, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(k), side: DoubleSide })); m.position.set(p[0], p[1], p[2]); m.lookAt(0, 0, 0); s.add(m); };
      // the cabinet's light rails, both sides, the length of the table, just over the horizon; two lamps overhead along it; the
      // backbox over its top; the apron's warm lamps; a warm and a cool bulb low
      strip(8, 170, [-80, 22, 0], '#FFF1DC', 6.0); strip(8, 170, [80, 22, 0], '#FFF1DC', 5.2);
      strip(4, 160, [-26, 92, 0], '#FFFFFF', 5.0); strip(4, 160, [26, 92, 0], '#FFFFFF', 5.0);
      strip(70, 26, [0, 42, -84], '#E6EEFF', 4.2); strip(64, 7, [0, 26, 92], '#FFD3A0', 3.0);
      strip(12, 12, [-84, 10, 34], '#FF9A5A', 3.4); strip(10, 10, [84, 8, -42], '#7FB2FF', 3.2);
      const pm = new PMREMGenerator(renderer), tex = pm.fromScene(s, 0.004).texture; pm.dispose(); return tex; })();
    // (a painted surface's emitted light darkened where the key light finds a shadow: by its shadowed share of the key's direct
    // light, k of the way; that share is the direct light it got over what it would have got unshadowed, worked out as three.js's
    // RE_Direct_Physical works it: a lit point 1, null-tested on screen. What darkens is the PAINTING: where a shader marks it
    // (/*SHPAINT*/, the floors': after the printed inserts and words are laid on it, before a lit insert's glow and the lamps'
    // light, which are light and are not shadowed), else all of the emitted light. Until 2026-12-05 it was taken before the printed
    // words were laid on, so a shadow subtracted the painting under a word from the word)
    SHD.shadeEmissive = (mat, k) => { const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey;
      mat.onBeforeCompile = (sh, r) => { if (prev) prev.call(mat, sh, r);
        const mark = sh.fragmentShader.includes('/*SHPAINT*/');
        sh.fragmentShader = (mark ? sh.fragmentShader.replace('/*SHPAINT*/', '/*SHPAINT*/\nvec3 shPaint = totalEmissiveRadiance;') : sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nvec3 shPaint = totalEmissiveRadiance;'))
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0\n{ vec3 shL = directionalLights[0].direction, shH = normalize(shL + geometryViewDir); float shNl = saturate(dot(geometryNormal, shL));\n' +
            '  vec3 shFull = directionalLights[0].color * shNl * BRDF_Lambert(material.diffuseContribution) * (1.0 - F_Schlick(material.specularColor, material.specularF90, saturate(dot(geometryViewDir, shH))));\n' +
            '  float shA = dot(shFull, vec3(1.0)), shB = dot(reflectedLight.directDiffuse, vec3(1.0)), shF = shA > 1e-5 ? clamp(shB / shA, 0.0, 1.0) : 1.0;\n  totalEmissiveRadiance -= shPaint * (1.0 - shF) * ' + k.toFixed(2) + '; }\n#endif'); };
      mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + '|shE' + k; mat.needsUpdate = true; };
    // (the shadow's soft edge: four of the map's own filtered samples at fixed places round the point, a texel of each axis
    // its own (three.js's five turned by a per-pixel noise read as grain, and the grain stood still on the screen while the
    // table moved under it: the edge boiled as the camera climbed; and its reach was in the map's width's texels both ways, so on
    // a long map twice as soft up the table as across it). The same on every surface that takes shadows: SHD.pcf)
    SHD.PCF = QV('shign', 0) ? '' : '\n#undef getShadow\n#if defined( USE_SHADOWMAP ) && defined( SHADOWMAP_TYPE_PCF )\nfloat getShadow( sampler2DShadow shadowMap, vec2 shadowMapSize, float shadowIntensity, float shadowBias, float shadowRadius, vec4 shadowCoord ) {\n' +
      '  float shadow = 1.0; shadowCoord.xyz /= shadowCoord.w; shadowCoord.z += shadowBias;\n' +
      '  if ( shadowCoord.x >= 0.0 && shadowCoord.x <= 1.0 && shadowCoord.y >= 0.0 && shadowCoord.y <= 1.0 && shadowCoord.z <= 1.0 ) {\n' +
      '    vec2 d = 0.5 * shadowRadius / shadowMapSize;\n' +
      '    shadow = 0.25 * ( texture( shadowMap, vec3( shadowCoord.xy + vec2( -d.x, -d.y ), shadowCoord.z ) ) + texture( shadowMap, vec3( shadowCoord.xy + vec2( d.x, -d.y ), shadowCoord.z ) ) +\n' +
      '      texture( shadowMap, vec3( shadowCoord.xy + vec2( -d.x, d.y ), shadowCoord.z ) ) + texture( shadowMap, vec3( shadowCoord.xy + vec2( d.x, d.y ), shadowCoord.z ) ) ); }\n' +
      '  return mix( 1.0, shadow, shadowIntensity ); }\n#endif\n';
    SHD.pcf = (mat) => { if (!SHD.PCF || mat.userData.shPcf) return; mat.userData.shPcf = true; const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey;
      mat.onBeforeCompile = (sh, r) => { if (prev) prev.call(mat, sh, r); sh.fragmentShader = sh.fragmentShader.replace('#include <shadowmap_pars_fragment>', '#define getShadow getShadowIGN\n#include <shadowmap_pars_fragment>' + SHD.PCF); };
      mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + '|shP'; mat.needsUpdate = true; };
    // (a clear coat on a MeshStandardMaterial in place: the same material, so whatever lights or recolours it each frame still
    // does; its program the physical one's with USE_CLEARCOAT, its two numbers uniforms of its own)
    SHD.coat = (mat, c, cr) => { if (mat.userData.shCoat) return; mat.userData.shCoat = true; const prev = mat.onBeforeCompile, pk = mat.customProgramCacheKey;
      mat.onBeforeCompile = (sh, r) => { if (prev) prev.call(mat, sh, r); sh.uniforms.clearcoat = { value: c }; sh.uniforms.clearcoatRoughness = { value: cr }; sh.fragmentShader = '#define USE_CLEARCOAT\n' + sh.fragmentShader; };
      mat.customProgramCacheKey = () => (pk ? pk.call(mat) : '') + '|shC' + c + ',' + cr; mat.needsUpdate = true; };
  }

  yield 0.035;
  // ---------- materials ----------
  const std = (p) => new MeshStandardMaterial(p);
  const M = {
    chrome: std({ color: 0xF2F4F7, metalness: 1, roughness: 0.14 }),
    // (2026-12-02: the engines' wireforms, chrome as the ball is, in its studio reflection: in the room's dull one they read grey)
    wireChrome: std({ color: 0xF2F4F7, metalness: 1, roughness: 0.16, envMap: ballEnv, envMapIntensity: 0.65 }),
    satin: std({ color: 0x8C95A2, metalness: 0.9, roughness: 0.34 }),
    gun: std({ color: 0x2C313A, metalness: 0.65, roughness: 0.38 }),
    steel: std({ color: 0x6F7884, metalness: 0.85, roughness: 0.4 }),
    wire: std({ color: 0xB9C0CA, metalness: 1, roughness: 0.2, envMapIntensity: 0.6 }),
    rail: std({ color: 0xA9B0BA, metalness: 1, roughness: 0.3, envMapIntensity: 0.42 }),
    cab: std({ color: 0x111317, roughness: 0.6, metalness: 0.4, envMapIntensity: 0.45 }),          // black powder coat, a shade deeper than climb's: the machine's black is black
    slab: std({ color: 0x3A4250, roughness: 0.62, metalness: 0.3 }),
    slabTop: std({ color: 0x55606F, roughness: 0.5, metalness: 0.35 }),
    wallSide: std({ color: 0x4A5361, roughness: 0.55, metalness: 0.35 }),
    rubber: std({ color: 0xF0ECE4, roughness: 0.5, metalness: 0 }),
    rubberRed: std({ color: 0xB0201A, roughness: 0.42, metalness: 0 }),
    white: std({ color: 0xF6F2EA, roughness: 0.22, metalness: 0 }),
    dark: std({ color: 0x10141C, roughness: 0.5 }),
    iron: std({ color: 0x2E3238, roughness: 0.45, metalness: 0.7 }),
    clearFloor: std({ color: 0x5E9BE0, emissive: 0x15365E, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.46, depthWrite: false, side: DoubleSide }),
    clearWall: std({ color: 0x7FB0EC, emissive: 0x1E4C86, emissiveIntensity: 0.35, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.36, depthWrite: false, side: DoubleSide }),
    clearEdge: std({ color: 0xA8CCF4, emissive: 0x4F86C8, emissiveIntensity: 0.4, roughness: 0.1, transparent: true, opacity: 0.45, depthWrite: false }),
    tube: std({ color: 0x6F95C4, emissive: 0x0E2240, emissiveIntensity: 0.35, roughness: 0.05, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide }),
    // the gym's ramp: a smoked, tinted clear plastic, so it reads as a bridge you see the playfield through, not a pale band
    gymFloor: std({ color: 0x1E4A86, emissive: 0x0A1A30, emissiveIntensity: 0.3, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, side: DoubleSide, envMapIntensity: 1.1 }),
    gymWall: std({ color: 0x5C8ED0, emissive: 0x0E2548, emissiveIntensity: 0.3, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide, envMapIntensity: 1.2 }),
    gymEdge: std({ color: 0x8DB6EA, emissive: 0x23497E, emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.4, depthWrite: false }),
    // the hall's loading ramp, the gym's smoked plastic (2026-11-28: the clear one was a pale band over the graded hall)
    hallFloor: std({ color: 0x1E4A86, emissive: 0x0A1A30, emissiveIntensity: 0.3, roughness: 0.06, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false, side: DoubleSide, envMapIntensity: 1.1 }),
    hallWall: std({ color: 0x5C8ED0, emissive: 0x0E2548, emissiveIntensity: 0.3, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide, envMapIntensity: 1.2 }),
    hallEdge: std({ color: 0x8DB6EA, emissive: 0x23497E, emissiveIntensity: 0.35, roughness: 0.08, transparent: true, opacity: 0.4, depthWrite: false }),
    // the simulator's ramp (2026-12-01, the hall as a building): the plan's clear plastic, paler than the loading ramp's smoke
    simFloor: std({ color: 0x9CC8E0, emissive: 0x0A2232, emissiveIntensity: 0.3, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.14, depthWrite: false, side: DoubleSide, envMapIntensity: 1.2 }),
    simWall: std({ color: 0xB8DCEE, emissive: 0x0E2636, emissiveIntensity: 0.25, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.1, depthWrite: false, side: DoubleSide, envMapIntensity: 1.3 }),
    // the hall's navy steel (2026-12-01, the hall as a building: the painting's own)
    navyDk: std({ color: 0x1F2C3B, roughness: 0.5, metalness: 0.35 }), navyMd: std({ color: 0x34495F, roughness: 0.42, metalness: 0.4 }), navyLt: std({ color: 0x58728F, roughness: 0.36, metalness: 0.45 }),
    // the gym's building (2026-12-01): its cream walls (the balcony's, the bay's, the track's sides where it climbs)
    gymCream: std({ color: 0xE3D6B8, roughness: 0.6 }),
    slingTop: std({ color: 0xD8382A, roughness: 0.2, transparent: true, opacity: 0.9, emissive: 0xFFFFFF, emissiveIntensity: 0 }),
    ball: std({ color: 0xFFFFFF, metalness: 1, roughness: 0.05, envMap: ballEnv, envMapIntensity: 1.1 }),
    blob: new MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  const GLOW = glowTex(), CHEV = chevronTex(), JEWEL = jewelTex();
  const glowMat = (hex, op) => new MeshBasicMaterial({ map: GLOW, color: new Color(hex), transparent: true, opacity: op == null ? 1 : op, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const flat = (geo) => geo.rotateX(-Math.PI / 2);
  const atPos = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  const BIN = { chrome: [], wire: [], rail: [], satin: [], gun: [], steel: [], cab: [], slab: [], slabTop: [], slabCap: [], slabTopCap: [], wallSide: [], rubber: [], rubberRed: [], dark: [], iron: [], tube: [], white: [], clearFloor: [], clearWall: [], clearEdge: [], gymFloor: [], gymWall: [], gymEdge: [], hallFloor: [], hallWall: [], hallEdge: [], gymCream: [], simFloor: [], simWall: [], navyDk: [], navyMd: [], navyLt: [] };
  const put = (mat, geo) => { BIN[mat].push(geo); return geo; };
  // (2026-11-30) a moulding's edges made of value: the surface darkens as it turns away from the eye, so a rubber ring
  // reads as a round band with dark edges (not a bright line round a plastic: an outline) and a domed top as domed
  const rimShade = (mat, k) => { mat.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
    'outgoingLight *= mix(' + (1 - k).toFixed(2) + ', 1.0, smoothstep(0.05, 0.9, dot(normalize(normal), normalize(vViewPosition))));\n#include <opaque_fragment>'); }; mat.customProgramCacheKey = () => 'rim' + k; return mat; };
  rimShade(M.rubber, 0.7); rimShade(M.rubberRed, 0.45);

  // shadow casters, painted into the room each lies in: fn(g) draws in world units
  const shadowJobs = [];
  const castShadow = (fn, h, alpha, blur, y) => shadowJobs.push({ fn, h, alpha, blur, room: SIM.roomOf(y) });
  // THE CAPSULE's merged meshes in four bands by height (2026-12-06, pass 2): merged over the whole room, every one of them
  // reached down into the fuel tanks' view and the whole room was drawn under it (the tanks' phone frame 5.48 -> 6.44 ms in
  // pass 1). Banded, the camera's frustum leaves out the bands it does not see. y: a table y; the band 0 (top) to 3.
  const CAP_BAND = 250, capBand = (y) => Math.max(0, Math.min(3, Math.floor((y - SIM.ROOMS[5].y0) / CAP_BAND)));
  const SOFTR = (r) => SOFT_ROOMS.includes(r), SOFTY = (y) => SOFTR(SIM.roomOf(y));      // (a soft room, by its index or a table y in it)
  const shadowSeg = [];   // [x0, y0, x1, y1, h, width, alpha]
  const whenLoaded = (im, fn) => { if (im.complete && im.naturalWidth) fn(); else im.addEventListener('load', fn, { once: true }); };
  const ARTIMG = (name) => { const im = new Image(); try { im.fetchPriority = 'low'; } catch (_) {} im.decoding = 'async'; im.src = new URL('./art/' + name, import.meta.url).href; return im; };

  yield 0.036;
  // ============================================================
  // THE BACK WALLS: each room's painting, lit
  // ============================================================
  // The gym is a clear-coated playfield, climb's: two kinds of light are added
  // to it in its own shader, the lamp light map (each lit lamp's colour
  // spilling round it, a 300 x 500 canvas redrawn only when a lamp changes)
  // and up to nine point flashes (the flashers and the bumpers), and the
  // inserts are printed into it. The pool and the hall are still milestone 1's.
  const PFS = SIM.ROOMS.map((Rm, r) => ({ lampTex: null, pts: new Float32Array(9 * 4), cols: new Float32Array(9 * 3), ins: null, lampK: { value: 1 }, lampA: { value: ROOM_LOOK[r] ? ROOM_LOOK[r].lampA : 0.22 } }));
  const roomMats = SIM.ROOMS.map((Rm, i) => {
    const PF = PFS[i];
    const G0 = ROOM_LOOK[i];
    const mat = new MeshPhysicalMaterial({ color: 0xA2A2A2, roughness: 0.5, metalness: 0, emissive: 0xFFFFFF, emissiveIntensity: G0 ? G0.emissive : 0.72, clearcoat: G0 ? G0.clearcoat : 0.75, clearcoatRoughness: 0.09, envMapIntensity: G0 ? G0.env : 0.38 });
    // the gym takes the environment as its own map: only then does its envMapIntensity count (with scene.environment
    // alone this three.js ignores it, and the whole environment lifted every dark of the painting: the grey veil)
    if (G0) mat.envMap = scene.environment;
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uLamp = { value: PF.lampTex }; sh.uniforms.uPt = { value: PF.pts }; sh.uniforms.uPtCol = { value: PF.cols }; sh.uniforms.uLampK = PF.lampK; sh.uniforms.uLampA = PF.lampA;
      if (PF.ins) Object.assign(sh.uniforms, PF.ins.uniforms);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform sampler2D uLamp;\nuniform float uLampK;\nuniform float uLampA;\nuniform vec4 uPt[9];\nuniform vec3 uPtCol[9];' + (PF.ins ? PF.ins.decl : ''))
        .replace('#include <map_fragment>', '#include <map_fragment>' + (PF.ins ? PF.ins.diffuse : ''))
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + (PF.ins ? PF.ins.emissive : '') + `
          vec3 lampL = texture2D(uLamp, vMapUv).rgb * uLampK;
          totalEmissiveRadiance += lampL * (uLampA + 1.1 * diffuseColor.rgb);
          for (int i = 0; i < 9; i++) {
            float d = length(vWPos.xz - uPt[i].xy) / uPt[i].z;
            totalEmissiveRadiance += uPtCol[i] * uPt[i].w * (0.25 + 1.2 * diffuseColor.rgb) / (1.0 + 9.0 * d * d) * (1.0 - smoothstep(0.7, 1.0, d));
          }`);
    };
    const m = new Mesh(flat(new PlaneGeometry(600, 1000)), mat); m.position.set(WX(300), 0, WZ(Rm.y0 + 500)); m.renderOrder = -2; m.userData.wall = true; scene.add(m);
    return mat;
  });

  yield 0.037;
  // ============================================================
  // THE CABINET: one tall machine. Powder-coated sides with chrome rails the
  // full height, the gym's apron and lockdown bar at its foot, and a top over
  // the hall that is open to the sky where the roof hatch is.
  // (2026-12-01, the owner: the margin beside the table looked "like the edge of the table ... like a physical parlour
  // game". There is no cabinet now: the rooms' own walls are the table's edges, and behind them is the room's own
  // picture (play.js, the backdrop). CABINET false; the gym's plunger lane keeps an outer wall of its own.)
  // ============================================================
  if (CABINET) {
    const g = new GB(), bx = (x0, y0, x1, y1, h) => prism(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0, h || CAB_H);
    // the left side: from the cabinet's outer face to each room's wall (the pool's walls stand wider)
    SIM.ROOMS.forEach((Rm, i) => { bx(CAB_X0, Rm.y0, Rm.xl - 4, Rm.y0 + 1000); bx(i === 0 ? 600 : Rm.xr + 4, Rm.y0, CAB_X1, Rm.y0 + 1000); });
    // the gym's right side is the plunger lane's outer wall; below the gym, the cabinet round the apron
    bx(CAB_X0, 3000, 36, APRON_Y1 + 12); bx(600, 3000, CAB_X1, APRON_Y1 + 12);
    // the top end, over the hall's roof: a crosspiece, the sky open under it
    bx(CAB_X0, CAB_TOP - 24, CAB_X1, CAB_TOP, CAB_H + 6);
    const geo = g.geo(); put('cab', geo);
    // chrome side rails, the full height, and one across the top
    const cg = new GB();
    for (const x of [CAB_X0 + 8, CAB_X1 - 8]) tube3(cg, [[x, CAB_TOP - 24, CAB_H + 3], [x, APRON_Y1 + 6, CAB_H + 3]], 4.6, 14, { caps: true });
    tube3(cg, [[CAB_X0 - 2, CAB_TOP - 12, CAB_H + 9], [CAB_X1 + 2, CAB_TOP - 12, CAB_H + 9]], 4.2, 12, { caps: true });
    put('rail', cg.geo());
    for (const x of [CAB_X0 + 8, CAB_X1 - 8]) inv('guide', x, 1500, 'side rail');
  }
  // (no cabinet: the table stands inset in the backdrop's picture, play.js. A soft shadow falls from its outer edges onto
  // that picture, so the table sits on it rather than being cut out of it: value at the edge, no line)
  if (!CABINET) {
    const c = cv(128, 4), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.22)'); gr.addColorStop(0.9, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0.58)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 4);
    const tex = ctex(c), y0 = CAB_TOP, y1 = APRON_Y1 + 30, W = 46;
    for (const [x0, flip] of [[-W, false], [607, true]]) {
      const m = new Mesh(flat(new PlaneGeometry(W, y1 - y0)), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false }));
      if (flip) { m.scale.x = -1; }
      m.position.set(WX(x0 + W / 2), -0.6, WZ((y0 + y1) / 2)); m.renderOrder = -4; scene.add(m);
    }
  }
  // the sky over the machine, over the capsule: space, deepening upward (the training centre's dawn was over the hall's
  // roof, where the rocket's engines stand now)
  {
    const c = cv(64, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#05081A'); gr.addColorStop(0.6, '#101A40'); gr.addColorStop(1, '#2A3A6A');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 256);
    const top = SIM.ROCKET_TOP != null ? SIM.ROCKET_TOP : 0;
    const sky = new Mesh(flat(new PlaneGeometry(CAB_X1 - CAB_X0, top - CAB_TOP + 2)), new MeshBasicMaterial({ map: ctex(c), toneMapped: false, color: new Color(0.92, 0.92, 0.92) }));
    sky.position.set(WX(300), -1, WZ((CAB_TOP + top) / 2 - 1)); sky.renderOrder = -3; scene.add(sky);
    // the light falling through the hatch onto the hall's top
    const shaft = new Mesh(flat(new PlaneGeometry(SIM.HATCH[1] - SIM.HATCH[0] + 40, 120)), new MeshBasicMaterial({ map: radialTex([[0, 'rgba(255,226,176,0.55)'], [1, 'rgba(255,226,176,0)']], 64), transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }));
    shaft.position.set(WX((SIM.HATCH[0] + SIM.HATCH[1]) / 2), 0.8, WZ(40)); scene.add(shaft);
    // (the hall as a building: the light falls through the round roof hatch onto the gallery's deck under it)
    if (HPm) { shaft.scale.set(80 / (SIM.HATCH[1] - SIM.HATCH[0] + 40), 1, 46 / 120); shaft.position.set(WX(206), HPm.deck + 0.8, WZ(36)); }
  }

  yield 0.038;
  // ============================================================
  // THE APRON at the machine's foot: a navy gunmetal lip from the gym's floor
  // to the lockdown bar, its drain cut between the flippers
  // ============================================================
  const APX0 = 36, APX1 = 600, APW = APX1 - APX0, APH = APRON_Y1 - APRON_Y0;
  const apronCanvas = cv(2048, Math.round(2048 * APH / APW)), apronTex = ctex(apronCanvas);
  function paintApron() {
    const c = apronCanvas, g = c.getContext('2d'), k = c.width / APW;
    g.setTransform(1, 0, 0, 1, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, c.height); bg.addColorStop(0, '#222B3D'); bg.addColorStop(0.12, '#182032'); bg.addColorStop(1, '#0D121C');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < c.height; y += 3) { g.fillStyle = 'rgba(255,255,255,' + (0.012 + 0.012 * Math.sin(y * 1.7)) + ')'; g.fillRect(0, y, c.width, 1); }
    const lip = g.createLinearGradient(0, 0, 0, 10 * k); lip.addColorStop(0, 'rgba(150,170,205,0.45)'); lip.addColorStop(1, 'rgba(150,170,205,0)'); g.fillStyle = lip; g.fillRect(0, 0, c.width, 10 * k);
    apronTex.needsUpdate = true;
  }
  paintApron();
  {
    const ap = [[APX0, APRON_Y0], [262, APRON_Y0], [268, APRON_Y0 + 22], [332, APRON_Y0 + 22], [338, APRON_Y0], [APX1, APRON_Y0], [APX1, APRON_Y1], [APX0, APRON_Y1]];
    const top = new GB(), side = new GB(); prism(top, ap, 0, 7, { uvBox: [APX0, APRON_Y0, APW, APH], sideGB: side });
    apronTex.anisotropy = maxAniso;
    scene.add(new Mesh(top.geo(), new MeshPhysicalMaterial({ map: apronTex, emissiveMap: apronTex, emissive: 0xFFFFFF, emissiveIntensity: 0.45, color: 0xB0B0B0, roughness: 0.42, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.15 })));
    put('gun', side.geo());
    // the drain trough under the cut, the lockdown bar across the front, the cabinet's front under it
    const trough = new Mesh(flat(new PlaneGeometry(76, 40)), M.dark); trough.position.set(WX(300), -4, WZ(APRON_Y0 + 6)); scene.add(trough);
    if (CABINET) { const cg = new GB(); tube3(cg, [[CAB_X0 - 4, APRON_Y1 + 4, CAB_H - 14], [CAB_X1 + 4, APRON_Y1 + 4, CAB_H - 14]], 8, 16, { caps: true }); put('rail', cg.geo());
      put('cab', placed(new BoxGeometry(CAB_X1 - CAB_X0 + 10, 22, 16), 300, APRON_Y1 + 4, 11)); }
    // the gym's plunger lane: its outer wall was the cabinet's side; now a wall of its own, as the rooms' (steel, a chrome cap)
    if (!CABINET) { const g = new GB(), P = [[603, 2000], [603, APRON_Y1]]; sweepFaces(g, P, () => boxProf(4, 0, WALL_H)); put('wallSide', g.geo());
      const tg = new GB(); tube3(tg, P.map((p) => [p[0], p[1], WALL_H + 1.5]), 2.6, 10, { caps: true }); put('chrome', tg.geo()); }
    // the plunger's housing on the apron's right
    put('gun', placed(new BoxGeometry(34, 20, APRON_Y1 - APRON_Y0), 580, (APRON_Y0 + APRON_Y1) / 2, 10));
    put('chrome', placed(new BoxGeometry(6, 1.5, APRON_Y1 - APRON_Y0 - 12), 580, (APRON_Y0 + APRON_Y1) / 2, 20.6));
  }

  yield 0.04;
  // ============================================================
  // WALLS, INNER GUIDES (metal bands on posts), SLABS
  // ============================================================
  function guide(pts, w, h, mat, base) {
    const hw = Math.max(1.6, w / 2), b = base || 0, top = b + (h || GUIDE_H);
    const sg = new GB(); sweepFaces(sg, pts, () => boxProf(hw, b + 2, top)); put(mat || 'satin', sg.geo());
    let acc = 0, last = -1e9; const stud = (x, y) => { put('satin', placed(new CylinderGeometry(hw + 1.2, hw + 1.2, top - b + 1, 10), x, y, b + (top - b + 1) / 2)); };
    for (let i = 0; i < pts.length; i++) {
      if (i) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (i === 0 || i === pts.length - 1 || acc - last > 150) { stud(pts[i][0], pts[i][1]); last = acc; }
    }
    castShadow((c) => { c.lineWidth = w + 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }, top, 0.45, null, pts[0][1] + 1);
    const mid = pts[Math.floor(pts.length / 2)]; inv('guide', mid[0], mid[1], 'guide');
  }
  for (const wl of SIM.DRAW.walls) {
    // (off the table: the hall's old simulator scoop stands at x -400 since 2026-12-01, its index kept; nothing of it is drawn)
    if (wl.pts.some((p) => p[0] < 0 || p[0] > 600)) continue;
    // (a side wall's room, 2026-12-04: by its middle. wl.room is the room of its top end's first point less 1, so every room's own
    // side walls carry the room above's number: judged by it, the fuel tanks' were skipped with the capsule's, and none was drawn)
    const wly = wl.kind === 'side' ? (Math.min(...wl.pts.map((p) => p[1])) + Math.max(...wl.pts.map((p) => p[1]))) / 2 : 0, wRoom = wl.kind === 'side' ? SIM.roomOf(wly) : wl.room;
    if (wl.kind === 'side' && CAPm && wRoom === 5) continue;      // (the capsule's: teal, the building's (CAPB))
    if ((SIM.HOUSE || []).some((H) => H.out === wl.pts || H.guide === wl.pts || H.funnel === wl.pts)) continue;      // (the flipper house's walls are its faces)
    if (wl.kind === 'side' && SOFTR(wRoom) && wl.pts.length === 2 && wl.pts[0][0] === wl.pts[1][0]) {
      // A SOFT ROOM's side wall (2026-12-04): its inner face on the physics' line (centred on it, it stood 4 into a ball's way), 8
      // thick, its top a half round (radius 4) under a chrome cap, each end a rounded nose; its top end 11 into the slab. In the
      // fuel tanks the left one rises to 18 over the deck's top (64) where the deck meets it, so a ball on the deck meets a wall
      const xs = wl.pts[0][0], out = xs < 300 ? -1 : 1, ya = Math.min(wl.pts[0][1], wl.pts[1][1]) - 11, yb = Math.max(wl.pts[0][1], wl.pts[1][1]), ry0 = SIM.ROOMS[wRoom].y0;
      const hi = wRoom === 4 && TNKm && out < 0 ? TNKm.deck + 18 : WALL_H, hAt = (x, y) => WALL_H + (hi - WALL_H) * (1 - ss(170, 212, y - ry0));
      // (a sweep of its section along its middle, finer only where its top changes height; each end a round nose, a post of radius 4)
      const xm = xs + out * 4, ys = [ya]; for (let y = ry0 + 160; y <= ry0 + 222; y += 3) if (hi !== WALL_H && y > ya && y < yb) ys.push(y); ys.push(yb);
      const sect = (h) => { const o = [[4, 0], [4, h - 4]]; for (let k = 1; k < 8; k++) { const t = k / 8 * Math.PI; o.push([4 * Math.cos(t), h - 4 + 4 * Math.sin(t)]); } o.push([-4, h - 4], [-4, 0]); return o; };
      const wg = new GB(); sweepFaces(wg, ys.map((y) => [xm, y]), (i) => sect(hAt(0, ys[i])), { smooth: true }); put('wallSide', wg.geo());
      for (const y of [ya, yb]) { const h = hAt(0, y); put('wallSide', placed(new CylinderGeometry(4, 4, h - 4, 24, 1, true), xm, y, (h - 4) / 2)); put('wallSide', placed(new SphereGeometry(4, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2), xm, y, h - 4)); }
      const cg = new GB(); tube3(cg, ys.map((y) => [xm, y, hAt(0, y) + 0.4]), 2.6, 12, { dome: true }); put('chrome', cg.geo());
      castShadow((c) => { c.lineWidth = 10; c.beginPath(); c.moveTo(xs + out * 4, ya); c.lineTo(xs + out * 4, yb); c.stroke(); }, WALL_H, 0.5, null, wly);
    } else if (wl.kind === 'side') {
      // a room's own wall: the cabinet side's inner face, painted steel with a chrome cap
      const g = new GB(); sweepFaces(g, wl.pts, () => boxProf(4, 0, WALL_H)); put('wallSide', g.geo());
      const cg = new GB(); tube3(cg, wl.pts.map((p) => [p[0], p[1], WALL_H + 1.5]), 2.6, 10, { caps: true }); put('chrome', cg.geo());
      castShadow((c) => { c.lineWidth = 10; c.lineJoin = 'round'; c.beginPath(); wl.pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }, WALL_H, 0.5, null, wl.pts[0][1] + 1);
    } else if (wl.kind === 'ceiling' || wl.kind === 'belt' || wl.kind === 'rubber') continue;     // the slabs, the belt and the deflectors are built whole below
    else guide(wl.pts, wl.kind === 'lane' ? 4 : wl.w, wl.kind === 'neck' ? 30 : wl.kind === 'chute' ? (wl.room === 0 ? 9 : SLAB_H) : wl.kind === 'lane' ? 20 : GUIDE_H, wl.kind === 'neck' ? 'chrome' : 'satin', wl.fl === 1 ? deckOf(SIM.roomOf(wl.pts[0][1])) : 0);      // (the tank's A I R guides stand on its gantry)
  }
  // floors and ceilings: real slabs between the rooms, open at the drain chute and where a ramp passes through
  // (2026-12-01: not where a ramp passes high over the slab: the gym's wire climbs over the tank's floor at 130)
  const rampCross = (yb) => {
    const out = [];
    for (const r of SIM.RAMPS) for (let i = 0; i < r.n; i++) if (Math.abs(r.Y[i] - yb) < 24 && r.Z[i] < SLAB_H + 20) out.push(r.X[i]);
    if (!out.length) return null;
    return [Math.min(...out) - 34, Math.max(...out) + 34];
  };
  function slab(yb, holes, x0, x1, tag) {
    const hs = holes.filter(Boolean).sort((a, b) => a[0] - b[0]), spans = []; let x = x0 == null ? 0 : x0;
    for (const [a, b] of hs) { if (a > x) spans.push([x, a]); x = Math.max(x, b); }
    if (x < (x1 == null ? 600 : x1)) spans.push([x, x1 == null ? 600 : x1]);
    // (2026-12-04: under a soft room, its face on that room's side 3 further back (behind the ring's, in the fuel tanks) and its
    // top edge there rolled over at 7: it stood 2.6 proud of the ring, a sharp ledge a ball on the deck sank 1.7 into)
    const soft = SOFTY(yb + 1);
    for (const [a, b] of spans) {
      const top = new GB(), side = new GB();
      // (2026-12-05: its corners at the drain's mouth cut 2 by 2 along the funnels' lines: square, each stood 1.4 past its funnel's
      // end, and a ball running off the funnel into the drain went through it)
      const yf = yb + (soft ? 4 : 14), pl = [[a, yb - 12], [b, yb - 12], [b, yf], [a, yf]];
      if (b === 262) pl.splice(1, 1, [b - 2, yb - 12], [b, yb - 10]);
      if (a === 338) pl.splice(0, 1, [a, yb - 10], [a + 2, yb - 12]);
      prism(top, pl, 0, SLAB_H, { sideGB: side });
      if (soft) sweepFaces(side, [[a, yb], [b, yb]], () => { const o = [[-4, SLAB_H]]; for (let k = 1; k <= 8; k++) { const t = k / 8 * Math.PI / 2; o.push([-4 - 7 * Math.sin(t), SLAB_H - 7 + 7 * Math.cos(t)]); } o.push([-11, 0], [-4, 0]); return o; }, { smooth: true });
      put('slabTop' + (tag || ''), top.geo()); put('slab' + (tag || ''), side.geo());
      const cg = new GB(); tube3(cg, [[a + 2, yb - 12, SLAB_H - 2], [b - 2, yb - 12, SLAB_H - 2]], 2.4, 8, { caps: true }); put('chrome', cg.geo());
      castShadow((c) => c.fillRect(a, yb - 12, b - a, 26), SLAB_H, 0.55, null, yb + 13);
      castShadow((c) => c.fillRect(a, yb - 12, b - a, 26), SLAB_H, 0.55, null, yb - 13);
    }
  }
  slab(1000, [[262, 338], rampCross(1000)]);
  slab(2000, [[262, 338], rampCross(2000)]);
  // (the hall's roof, 2026-12-01: whole but for the drain's chute, as every floor is; the roof hatch the centrifuge throws
  // you through is round, on its top (THE HALL AS A BUILDING); the throw passes over the slab)
  slab(-2, HPm ? [[262, 338]] : [[SIM.HATCH[0], SIM.HATCH[1]]]);
  // the rocket's: between its rooms, open at the drain and where a way up passes through; whole over the capsule
  for (let r = 4; r < SIM.ROOMS.length; r++) slab(SIM.ROOMS[r].y0 + 1000, [[262, 338], rampCross(SIM.ROOMS[r].y0 + 1000)]);
  // (2026-12-06: the capsule's ceiling in its own Earth blue, capsule copies of the slab's materials, made at the merge below)
  if (SIM.ROOMS.length > 3) slab(SIM.ROOMS[SIM.ROOMS.length - 1].y0, [], null, null, 'Cap');
  // the chute through each floor: a dark throat between its walls
  for (const yb of [1000, 2000].concat(SIM.ROOMS.slice(4).map((Rm) => Rm.y0 + 1000), HPm && SIM.ROOMS.length > 3 ? [-2] : [])) { const m = new Mesh(flat(new PlaneGeometry(76, 30)), M.dark); m.position.set(WX(300), 0.3, WZ(yb)); scene.add(m); }

  yield 0.053;
  // ---------- star posts: a fluted chrome post, a red rubber ring, a nut and a dome on top (climb's) ----------
  const starPoly = (x, y, ro, ri) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : ro; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; });
  // a post's top (2026-11-30): a hex nut and a domed acorn over it, chrome. Seen from the player's end a flat nut read as
  // a grey hexagon; the dome's highlight makes the post read as a round solid
  // (in a soft room, 2026-12-04: a round collar with its edges rolled over, not a hex nut, and a finer dome)
  const acorn = (x, y, h, r) => { if (SOFTY(y)) { put('chrome', placed(new LatheGeometry(roundOpen([[0, 0], [r, 0], [r, 2.2], [0, 2.2]], 0.7, 3).map(([q, z]) => new Vector2(Math.max(0, q), z)), 20), x, y, h)); put('chrome', placed(new SphereGeometry(r * 0.84, 20, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, y, h + 2.2)); return; }
    put('chrome', placed(new CylinderGeometry(r, r, 2.2, 6), x, y, h + 1.1)); put('chrome', placed(new SphereGeometry(r * 0.84, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, y, h + 2.2)); };
  for (const [x, y, r] of SIM.DRAW.posts) {
    { const g = new GB(); if (SOFTY(y)) prism(g, roundPoly(starPoly(x, y, 4.2, 2.8), 0.8, 4), 0, 32, { smooth: true }); else prism(g, starPoly(x, y, 4.2, 2.8), 0, 32, { smooth: false }); put('chrome', g.geo()); }      // (a soft room's: its flutes rounded)
    put('rubberRed', placed(flat(new TorusGeometry(Math.max(1.5, r - 1.2), 2.2, 10, 24)), x, y, 12));
    acorn(x, y, 32, 3.8);
    castShadow((c) => { c.beginPath(); c.arc(x, y, r + 1, 0, Math.PI * 2); c.fill(); }, 28, 0.45, null, y);
    inv('post', x, y, 'star post');
  }

  yield 0.067;
  // ---------- slingshots: a plastic triangle in a white rubber band, chrome posts at its corners ----------
  // THE KICKER'S SNAP (2026-12-07): each room's two bands are that room's own mesh, not merged with the other rubber, so that
  // when a sling fires its band's face can bow out toward the ball and back (SNAP, posed each frame in draw): the most, SNAP_A,
  // at the face's middle (sin along it, nothing at its posts), out in SNAP_OUT seconds and back in SNAP_BACK (70 ms in all).
  // Out no faster than the slowest kick leaves: SIM.K.SLING_ADD on top of the rubber's bounce is at least 0.92 x 330 +
  // 0.62 x 70 (SLING_MIN) = 347 a second along the normal; the band's fastest, at the start, is SNAP_A x pi / 2 / SNAP_OUT
  // = 314, so it never catches the ball (measured: tools of the sling pass, bandthru).
  const slingFaces = [], SNAP = [], SNAPG = {}, SNAP_A = QV('snapa', 5), SNAP_OUT = 0.025, SNAP_BACK = 0.045;
  for (const S of SIM.SLINGS) {
    const tri = S.pts;
    if ((SIM.HOUSE_ROOMS || []).includes(S.room)) slingFaces.push(null);      // (its body and its plastic are the flipper house's: THE FLIPPER HOUSE)
    else {
      const g = new GB(); prism(g, grow(tri, -6), 0, 18, {}); put('dark', g.geo());
      // its plastic moulded: the top edge rounded over (a band of light along it), not a flat red cut-out in a white line
      const top = new GB(); filletPrism(top, grow(tri, -2.5), 17, 25, 3.4, { dome: 0.35 });
      const tm = new Mesh(top.geo(), M.slingTop.clone()); scene.add(tm); slingFaces.push(tm);
    }
    // (in a soft room, 2026-12-04: the rubber's middle 0.9 inside the physics' line, not 3.4 outside it, so a ball against the sling
    // meets the rubber's surface (it sank 4.18 into it); its posts 2.0, not 2.6 (a ball at a corner sank 0.6 into them).
    // 2026-12-07: the rubber 0.9 inside in every room, for the snap: a band that bows toward the ball must not start inside it)
    const sft = SOFTY(tri[0][1]), rs = resampleClosed(tri, 5), band = grow(rs, -0.9), seg = sft ? 14 : 10;
    const bg = SNAPG[S.room] || (SNAPG[S.room] = new GB()), v0 = bg.p.length / 3; tube3(bg, band.concat([band[0]]).map((p) => [p[0], p[1], 12]), 3.1, seg);
    // (each ring's share of the bow: sin(pi s) along the face, s from its top post to its bottom one; 0 off the face)
    { const [fa, , fc] = tri, fx = fc[0] - fa[0], fy = fc[1] - fa[1], fl = Math.hypot(fx, fy);
      const wt = rs.concat([rs[0]]).map((p) => { const s = ((p[0] - fa[0]) * fx + (p[1] - fa[1]) * fy) / (fl * fl), off = Math.abs((p[0] - fa[0]) * fy - (p[1] - fa[1]) * fx) / fl; return off < 0.01 && s > 0 && s < 1 ? Math.sin(Math.PI * s) : 0; });
      SNAP.push({ room: S.room, v0, ring: seg + 1, wt, dx: S.n[0], dz: S.n[1], last: 0 }); }
    for (const p of tri) { put('chrome', placed(new CylinderGeometry(sft ? 2.0 : 2.6, sft ? 2.0 : 2.6, 30, sft ? 20 : 12), p[0], p[1], 15)); acorn(p[0], p[1], 30, 3.6); inv('post', p[0], p[1], 'sling post'); }
    castShadow((c) => { c.beginPath(); tri.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); c.lineWidth = 7; c.stroke(); }, 26, 0.5, null, tri[0][1]);
    inv('moving', (tri[0][0] + tri[2][0]) / 2, (tri[0][1] + tri[2][1]) / 2, 'slingshot');
  }
  for (const r in SNAPG) { const geo = SNAPG[r].geo(), rest = geo.attributes.position.array.slice(); geo.computeBoundingSphere(); geo.boundingSphere.radius += SNAP_A + 2;
    const m = new Mesh(geo, M.rubber); m.userData.room = +r; m.userData.snap = true; scene.add(m); for (const Q of SNAP) if (Q.room === +r) { Q.pos = geo.attributes.position; Q.rest = rest; } }
  const snapAt = (a) => (a < 0 || a >= SNAP_OUT + SNAP_BACK ? 0 : a < SNAP_OUT ? SNAP_A * Math.sin(Math.PI / 2 * a / SNAP_OUT) : SNAP_A * 0.5 * (1 + Math.cos(Math.PI * (a - SNAP_OUT) / SNAP_BACK)));
  yield 0.076;
  // ---------- the outlanes' deflectors: rubber bands round a little triangle on the wall, posts at the corners ----------
  for (const D of SIM.DEFLECT) {
    const tri = D.pts;
    if (SIM.GYM && tri[0][0] < 300 && SIM.roomOf(tri[0][1]) === 0) continue;      // (the gym's left one is the wall bars' bay's tail: built with the bay)
    // (in a soft room, 2026-12-04: the plate's corners rounded 6; its rubber 0.4 inside the physics' line, not 2.8 outside it (a
    // ball sank 2.95 into it), its posts 2.0, not 2.4)
    const sft = SOFTY(tri[0][1]);
    const g = new GB(); filletPrism(g, sft ? cleanPoly(roundPoly(grow(tri, -5), 6, 8)) : grow(tri, -5), 0, 18, 3); put('gun', g.geo());
    const band = grow(resampleClosed(tri, 5), sft ? -0.4 : 2.8);
    const bg = new GB(); tube3(bg, band.concat([band[0]]).map((p) => [p[0], p[1], 11]), 2.7, sft ? 14 : 10); put('rubber', bg.geo());
    for (const p of tri) { put('chrome', placed(new CylinderGeometry(sft ? 2.0 : 2.4, sft ? 2.0 : 2.4, 26, sft ? 20 : 12), p[0], p[1], 13)); acorn(p[0], p[1], 26, 3.3); inv('post', p[0], p[1], 'deflector post'); }
    castShadow((c) => { c.beginPath(); tri.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, 22, 0.45, null, tri[0][1]);
  }
  yield 0.081;
  // ============================================================
  // THE FLIPPER HOUSE (2026-12-04; the owner's approved model, house B "layered", the design pass of 2026-12-03, round 2)
  // ============================================================
  // Everything under the line from the side wall along the outlane's floor, up the post between the outlane and the inlane,
  // over its tip under the star post, down the owner's curve into the inlane guide, round the flipper and down the funnel is
  // one raised body each side, 26 high, every edge rolled over (radius 7): a moulded base in the room's colour, and the room's
  // own art on a die-cut clear plastic 10 above it, on chrome stand-offs. The slings are in the house's design: a moulded body
  // in the same material (18 high) and the same art on a plastic between the sling's posts (30 high), lit by a kick; the
  // rubber band and the posts are the sling's own. Its outline is the physics' own walls (play.js HOUSE), each face 0.5
  // behind its wall's line, so a ball never sinks into it; those walls are drawn by nothing else, and the kickback's housing
  // is inside it. The fuel tanks have it so far (play.js HOUSE_ROOMS); every other room keeps its thin guides.
  const HOUSE = SIM.HOUSE || [], HOUSE_ROOMS = new Set(HOUSE.map((H) => H.room));
  const HOUSEB = { info: { houses: [], slings: [] } };
  {
    const HS = { H: 26, bev: 7, face: 0.5, round: 9, slH: 18, slBev: 5, lift: 10, plate: 2.4, step: 2 };
    // each room's base colour, and its art: the picture, where it sits on each side's plastic ([px, py] of the picture at the
    // left side's room-local [x, y], sw px of it across the plastic) and each sling's crop ([px, py] at its middle, sw px)
    const HOUSE_LOOK = { 4: { col: 0x1C3A5E, file: 'fh-art-tanks.jpg', at: [[480, 200, 150, 905, 900], [1370, 160, 462, 918, 1000]], sling: [[235, 390, 360], [1372, 165, 320]] },
      // (the capsule, 2026-12-05: the model's own, fh-dress.js FH_PRINT[5]: the astronaut in his couch on the left, the Earth in
      // the window on the right)
      5: { col: 0x1F5A63, file: 'fh-art-capsule.jpg', at: [[270, 250, 128, 900, 760], [1250, 400, 470, 930, 760]], sling: [[712, 230, 300], [1010, 250, 330]] } };
    // THE PADDED INLANE (the capsule, play.js HOUSE_PAD): a cream cushion over the house's inlane face, from the post's tip down
    // the owner's curve to the flipper, its front 0.3 behind the wall's line (the house's own face 0.5), tufted with buttons;
    // its ends roll down to the floor. The ball rolling along it slows (play.js PAD_ROLL), so a held flipper catches it
    const PADM = rimShade(new MeshPhysicalMaterial({ color: 0xE6D8B8, roughness: 0.72, sheen: 0.8, sheenRoughness: 0.45, sheenColor: new Color(0xFFF2D8) }), 0.45);
    const PADB = std({ color: 0x9C8A66, roughness: 0.5 });
    const padInlane = (H, P) => {
      const gl = H.guide.slice(13), Lg = laterals(gl, false), mid = Math.floor(gl.length / 2);
      const sd = inPoly(P, gl[mid][0] + Lg[mid][2] * 5, gl[mid][1] + Lg[mid][3] * 5) ? 1 : -1;
      const sv = [0]; for (let i = 1; i < gl.length; i++) sv.push(sv[i - 1] + Math.hypot(gl[i][0] - gl[i - 1][0], gl[i][1] - gl[i - 1][1])); const Lc = sv[sv.length - 1];
      const top = (i) => 5 + 13 * ss(0, 10, sv[i]) * ss(0, 10, Lc - sv[i]), rr = 3, U = 0.3;      // (its top 18: under the house's rolled edge, which starts at 19)
      const g = new GB(); sweepFaces(g, gl, (i) => { const zt = top(i), out = [[sd * 6, 0], [sd * U, 0], [sd * U, zt - rr]];
        for (let k = 1; k <= 6; k++) { const a = k / 6 * Math.PI / 2; out.push([sd * (U + rr - Math.cos(a) * rr), zt - rr + Math.sin(a) * rr]); } out.push([sd * 6, zt]); return out; }, { smooth: true });
      const m = new Mesh(g.geo(), PADM); m.userData.part = 'padded inlane'; scene.add(m);
      // (its buttons: every 11 along it, at its middle's height, set in so their fronts stay 0.1 behind the line)
      const bg = []; for (let i = 1, acc = 0; i < gl.length - 1; i++) { acc += sv[i] - sv[i - 1]; if (acc < 11 || sv[i] < 9 || Lc - sv[i] < 9) continue; acc = 0;
        bg.push(placed(new SphereGeometry(1.1, 10, 6), gl[i][0] + Lg[i][2] * sd * (U + 1.2), gl[i][1] + Lg[i][3] * sd * (U + 1.2), top(i) * 0.5)); }
      if (bg.length) { const bm = new Mesh(merge(bg), PADB); bm.userData.part = 'padded inlane'; scene.add(bm); }
      inv('guide', gl[mid][0], gl[mid][1], 'padded inlane');
      return { from: [+gl[0][0].toFixed(1), +gl[0][1].toFixed(1)], to: [+gl[gl.length - 1][0].toFixed(1), +gl[gl.length - 1][1].toFixed(1)], len: +Lc.toFixed(1), buttons: bg.length };
    };
    // THE OUTLINE, in the left side's room-local terms (y down the room), from the walls: the outlane's floor and the post's
    // outlane side, the post's tip and the owner's curve into the inlane guide, the funnel; each face HS.face behind its line.
    // Round the flipper's pivot it clears the flipper's base by 3.5. inset > 0: the same outline moved that much further in
    // (the art plastic over it), the post's tip left out (moved in past the post's half width it would turn inside out).
    const housePolyL = (H, inset) => {
      const ins = inset || 0, d = HS.face + ins, y0 = SIM.ROOMS[H.room].y0, un = (p) => [H.side ? 600 - p[0] : p[0], p[1] - y0];
      let gd = H.guide.map(un); const tipY = gd[0][1]; if (ins) gd = gd.filter((p) => p[1] >= tipY - 1e-6);
      const O = offsetOpen(H.out.map(un), d), G = offsetOpen(gd, d), Fn = offsetOpen(H.funnel.map(un), d);
      const F = SIM.FL.find((f) => f.room === H.room && f.side === (H.side ? 'R' : 'L')), C = [H.side ? 600 - F.px : F.px, F.py - y0], rc = F.r1 + 3.5 + ins;
      // (where a face's line meets the clearance circle round the pivot: t along p + t (q - p), both roots, or null)
      const hit = (p, q) => { const dx = q[0] - p[0], dy = q[1] - p[1], fx = p[0] - C[0], fy = p[1] - C[1], A = dx * dx + dy * dy, B = 2 * (fx * dx + fy * dy), Cc = fx * fx + fy * fy - rc * rc, D = B * B - 4 * A * Cc; if (D < 0) return null; const s = Math.sqrt(D); return [(-B - s) / (2 * A), (-B + s) / (2 * A)]; };
      let gEnd = G[G.length - 1], Gc = G;
      for (let i = G.length - 1; i > 0; i--) { const h = hit(G[i - 1], G[i]); if (h && h[0] > 0 && h[0] < 1) { gEnd = [G[i - 1][0] + (G[i][0] - G[i - 1][0]) * h[0], G[i - 1][1] + (G[i][1] - G[i - 1][1]) * h[0]]; Gc = G.slice(0, i).concat([gEnd]); } }
      const a0 = Math.atan2(gEnd[1] - C[1], gEnd[0] - C[0]);
      const hf = hit(Fn[0], Fn[1]), fStart = hf && hf[1] > 0 && hf[1] < 1 ? [Fn[0][0] + (Fn[1][0] - Fn[0][0]) * hf[1], Fn[0][1] + (Fn[1][1] - Fn[0][1]) * hf[1]] : Fn[0];
      let a1 = Math.atan2(fStart[1] - C[1], fStart[0] - C[0]); while (a1 > a0) a1 -= Math.PI * 2;
      const arc = Array.from({ length: 39 }, (_, j) => { const a = a0 + (a1 - a0) * (j + 1) / 40; return [C[0] + Math.cos(a) * rc, C[1] + Math.sin(a) * rc]; });
      // (it runs on under the side wall, 4 past its line, and under the floor slab at 1004: those edges are never seen)
      const xb = H.xw - 4 + ins * 1.4, yb = 1004, fEnd = Fn[Fn.length - 1];
      return untangle(cleanPoly([[xb, O[0][1]], ...O.slice(1), ...Gc.slice(1), ...arc, fStart, fEnd, [fEnd[0], yb], [xb, yb]]));
    };
    // in world terms: the right side's is the left's mirrored; its corners rounded (and an inset one's spike made a nose)
    // (`sharp`: the outline as the model drew it, spike and all: the art is placed in ITS box, so the picture lands where the
    // model put it; the plastic itself is the blunted one)
    const houseWorld = (H, inset, sharp) => { const y0 = SIM.ROOMS[H.room].y0; let P = housePolyL(H, inset).map(([x, ly]) => [H.side ? 600 - x : x, y0 + ly]); if (H.side) P = P.reverse();
      if (inset && !sharp) P = bluntSpikes(P, 50, 12, 10); return cleanPoly(roundPoly(P, HS.round, 8)); };
    const boxOf = (P) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return [x0, y0, x1 - x0, y1 - y0]; };
    const canvasFor = (P, W, o) => { const box = (o && o.box) || boxOf(P), c = cv(W, Math.max(16, Math.round(W * box[3] / box[2]))); return Object.assign({ c, g: c.getContext('2d'), box, k: W / box[2], P, toC: (x, y) => [(x - box[0]) * W / box[2], (y - box[1]) * c.height / box[3]] }, o); };
    const pathOf = (T) => { const g = T.g; g.beginPath(); T.P.forEach((p, i) => { const q = T.toC(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); };
    // value toward the outline: a soft band of colour inside the edge, w units wide (never a line)
    const edgeBand = (T, w, col) => { const g = T.g; g.save(); pathOf(T); g.clip(); g.filter = 'blur(' + (w * T.k * 0.45).toFixed(1) + 'px)'; g.lineWidth = w * T.k * 1.6; g.strokeStyle = col; pathOf(T); g.stroke(); g.restore(); };
    // the base's top: the room's colour, a touch lighter up the table, darkening into its rolled edge
    const paintBase = (T, col, tex) => { const g = T.g, W = T.c.width, Hc = T.c.height, gr = g.createLinearGradient(0, 0, 0, Hc);
      gr.addColorStop(0, '#' + new Color(col).offsetHSL(0, 0, 0.06).getHexString()); gr.addColorStop(1, '#' + new Color(col).offsetHSL(0, 0, -0.04).getHexString());
      g.fillStyle = gr; g.fillRect(0, 0, W, Hc); edgeBand(T, 5, 'rgba(0,0,0,0.4)'); tex.needsUpdate = true; };
    // the art on a plastic: the house's placed so the picture's pixel (px, py) lands at the left side's room-local (wx, wy)
    // (mirrored on the right), sw px across; a sling's centred on its own detail
    const ART = {};
    const paintArt = (r, T, tex) => { const L = HOUSE_LOOK[r], im = ART[r] || (ART[r] = ARTIMG(L.file)); const g = T.g, W = T.c.width, Hc = T.c.height;
      g.fillStyle = '#0B1230'; g.fillRect(0, 0, W, Hc);
      whenLoaded(im, () => {
        if (T.sling) { const [px, py, sw] = L.sling[T.side], sh = sw * T.box[3] / T.box[2]; g.drawImage(im, clamp(px - sw / 2, 0, im.naturalWidth - sw), clamp(py - sh / 2, 0, Math.max(0, im.naturalHeight - sh)), sw, sh, 0, 0, W, Hc); }
        else { const [px, py, wx, wy, sw] = L.at[T.side], sh = sw * T.box[3] / T.box[2], X = T.side === 0 ? wx : 600 - wx, fx = (X - T.box[0]) / T.box[2], fy = (T.y0 + wy - T.box[1]) / T.box[3];
          g.drawImage(im, clamp(px - fx * sw, 0, im.naturalWidth - sw), clamp(py - fy * sh, 0, Math.max(0, im.naturalHeight - sh)), sw, sh, 0, 0, W, Hc); }
        edgeBand(T, 5, 'rgba(4,8,20,0.5)'); tex.needsUpdate = true; });
    };
    const printMat = (tex) => new MeshPhysicalMaterial({ map: tex, emissiveMap: tex, emissive: 0xFFFFFF, emissiveIntensity: 0.45, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.7 });
    const plateEdge = std({ color: 0x1B2540, roughness: 0.2, transparent: true, opacity: 0.85 });
    // a moulded base (soft body) in the room's colour, its top's canvas its own; returns its mesh pair
    const base = function* (r, P, H, bev, W, tag) {
      const T = canvasFor(P, W), tex = ctex(T.c); tex.anisotropy = maxAniso; paintBase(T, HOUSE_LOOK[r].col, tex);
      const body = yield* softBodyGen(P, H, bev, { uvBox: T.box, step: HS.step });
      const top = new Mesh(body.top, new MeshPhysicalMaterial({ map: tex, roughness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08, metalness: 0.2 }));
      const side = new Mesh(body.side, rimShade(std({ color: HOUSE_LOOK[r].col, roughness: 0.32, metalness: 0.25 }), 0.5));
      top.userData.part = side.userData.part = tag; scene.add(top, side); return { top, side };
    };
    // a die-cut art plastic, `plate` thick, its top at h: its plan corners rounded, its cut edge rolled over (a band of light,
    // no square edge), its underside closed
    const plastic = (r, Q, h, side, y0, W, sling, box) => {
      const T = canvasFor(Q, W, box ? { side, y0, sling, box } : { side, y0, sling }), tex = ctex(T.c); tex.anisotropy = maxAniso; paintArt(r, T, tex);
      const top = new GB(), sd = new GB(); softPrism(top, Q, h - HS.plate, h, { bev: 1.0, round: 0, uvBox: T.box, sideGB: sd, unloop: SOFTR(r) });      // (unloop: its cut edge's inset crossed itself once, 4 triangles short)
      const under = new GB(); prism(under, Q, h - HS.plate, h, { top: false, bottom: true, sides: false });
      const mat = printMat(tex), m = new Mesh(top.geo(), mat), e = new Mesh(merge([sd.geo(), under.geo()]), plateEdge);
      m.userData.part = e.userData.part = sling ? 'house sling plastic' : 'house plastic'; scene.add(m, e);
      castShadow((cg) => { cg.beginPath(); Q.forEach((p, i) => (i ? cg.lineTo(p[0], p[1]) : cg.moveTo(p[0], p[1]))); cg.closePath(); cg.fill(); }, h, 0.4, null, y0 + 900);
      return mat;
    };
    for (const H of HOUSE) {
      const r = H.room, y0 = SIM.ROOMS[r].y0, P = houseWorld(H, 0), Q = houseWorld(H, 7);
      yield* base(r, P, HS.H, HS.bev, 512, 'flipper house');
      castShadow((cg) => { cg.beginPath(); P.forEach((p, i) => (i ? cg.lineTo(p[0], p[1]) : cg.moveTo(p[0], p[1]))); cg.closePath(); cg.fill(); }, HS.H, 0.5, null, y0 + 900);
      yield 0.118 + 0.039 * HOUSE.indexOf(H);
      plastic(r, Q, HS.H + HS.lift, H.side, y0, 1536, false, boxOf(houseWorld(H, 7, true)));
      // the plastic's chrome stand-offs (domed nuts on its top), where they fall on it
      for (const [lx, ly] of [[64, 966], [112, 874], [168, 960], [232, 982]]) {
        const ax = H.side ? 600 - lx : lx, ay = y0 + ly; if (!inPoly(Q, ax, ay)) continue;
        const lo = HS.H, hi = HS.H + HS.lift - HS.plate;
        put('chrome', placed(new CylinderGeometry(1.9, 1.9, hi - lo, 12), ax, ay, (lo + hi) / 2));
        put('chrome', placed(new SphereGeometry(2.6, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), ax, ay, HS.H + HS.lift));
      }
      const bx = boxOf(P); inv('guide', bx[0] + bx[2] / 2, bx[1] + bx[3] / 2, 'flipper house'); inv('plastic', bx[0] + bx[2] / 2, bx[1] + bx[3] / 2, 'flipper house art');
      const pad = (SIM.HOUSE_PAD || []).includes(r) ? padInlane(H, P) : null;
      HOUSEB.info.houses.push({ room: r, side: H.side, P, Q, pad });
      yield 0.123 + 0.038 * HOUSE.indexOf(H);
    }
    // THE SLINGS in the house's design (the owner, 2026-12-03: "make sure 1 and 2 are related in design"): a kick lights the plastic
    for (let si = 0; si < SIM.SLINGS.length; si++) {
      const S = SIM.SLINGS[si]; if (!HOUSE_ROOMS.has(S.room)) continue;
      const y0 = SIM.ROOMS[S.room].y0, P = cleanPoly(roundPoly(grow(S.pts, -4), 6, 8)), Q = cleanPoly(roundPoly(grow(S.pts, -2.5), 6, 8));
      yield* base(S.room, P, HS.slH, HS.slBev, 256, 'house sling');
      const pm = plastic(S.room, Q, 30, S.side, y0, 512, true), base0 = pm.emissiveIntensity;
      slingFaces[si] = { material: { set emissiveIntensity(v) { pm.emissiveIntensity = base0 + v * 2.0; }, get emissiveIntensity() { return pm.emissiveIntensity; } } };
      HOUSEB.info.slings.push({ room: S.room, side: S.side, P, Q });
    }
  }
  // rollover buttons in the inlanes and outlanes, and in the top lanes
  for (const p of SIM.INLANES.concat(SIM.OUTLANES)) put('satin', placed(new CylinderGeometry(5, 5.5, 1.2, 16), p.x, p.y, 0.6));
  for (const x of SIM.LANE_X) put('satin', placed(new CylinderGeometry(5, 5.5, 1.2, 16), x, SIM.LANE_Y - 14, 0.6));
  // (the engines' I G N lanes are gaps in the skirt's rim since 2026-12-02: no rollovers; their lamps are on the deck)
  // (trio-div: a lane's y may be one a lane; the capsule bay's C O 2 lanes are lit inserts, CAPB.co2, not buttons)
  for (const Ln of SIM.LANES.filter((q) => q.room >= 3 && !q.gaps && q.key !== 'co2')) Ln.x.forEach((x, i) => { const ly = Array.isArray(Ln.y) ? Ln.y[i] : Ln.y; put('satin', SOFTY(ly) ? placed(new LatheGeometry(roundOpen([[5.5, 0], [5.0, 1.2], [0, 1.2]], 0.5, 4).map(([q, z]) => new Vector2(q, z)), 24), x, ly - 14, Ln.fl === 1 ? deckOf(Ln.room) : 0) : placed(new CylinderGeometry(5, 5.5, 1.2, 16), x, ly - 14, (Ln.fl === 1 ? deckOf(Ln.room) : 0) + 0.6)); });      // (a soft room's: its rim rolled)
  // the rocket's centre posts (R3): a chrome post with a red rubber ring, sunk flush while down; it rises when earned
  const posts = (SIM.POSTS || []).map((p) => {
    const g = new Group(); g.position.set(WX(p.x), 0, WZ(p.y)); scene.add(g);
    const body = new Group(); g.add(body);
    // (2026-11-30) a post with a domed cap and a thick rubber ring; down, it leaves a socket: a dark hole in a chrome collar
    body.add(atPos(new Mesh(new CylinderGeometry(p.r - 2, p.r - 2, 24, 18), M.chrome), 0, 12, 0));
    body.add(atPos(new Mesh(new CylinderGeometry(p.r - 0.5, p.r - 0.5, 2.6, 6), M.chrome), 0, 25.3, 0));
    body.add(atPos(new Mesh(new SphereGeometry(p.r - 1.6, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome), 0, 26.6, 0));
    const ring = new Mesh(flat(new TorusGeometry(p.r - 0.5, 3.4, 10, 28)), M.rubberRed || M.rubber); ring.position.y = 15; body.add(ring);
    put('dark', placed(new CylinderGeometry(p.r + 2, p.r + 2, 0.8, 18), p.x, p.y, 0.4));
    put('chrome', placed(flat(new TorusGeometry(p.r + 3, 1.5, 8, 28)), p.x, p.y, 0.8));
    inv('moving', p.x, p.y, 'centre post');
    return { p, body, u: 0 };
  });

  yield 0.247;
  // ============================================================
  // PLASTICS: printed on die-cut clear plastic, on chrome stand-offs (climb's).
  // The art is one 2 x 2 sheet (ascent/art/plastics.jpg): the cadet lifting
  // (the gym), the instructor pointing up, the cadet under water (the pool),
  // the cadet in the centrifuge (the hall). Every stand-off stands on a post or
  // a wall the physics already has, and every plastic is above the ball.
  // ============================================================
  const PLASTICS = ARTIMG('plastics.jpg');
  const plasticPools = [], plasticMats = [];
  function plastic(poly, cell, h, anchors, base, flipX, focus) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const bw = x1 - x0, bh = y1 - y0, c = cv(512, Math.max(64, Math.round(512 * bh / bw))), g = c.getContext('2d'), tex = ctex(c);
    g.fillStyle = '#0B1230'; g.fillRect(0, 0, c.width, c.height);
    const fy = focus == null ? 0.5 : focus;   // where in the cell the crop is centred, top to bottom
    const draw = () => { const s2 = Math.max(c.width / 512, c.height / 512); g.save(); if (flipX) { g.translate(c.width, 0); g.scale(-1, 1); }
      g.drawImage(PLASTICS, cell[0] * 512, cell[1] * 512, 512, 512, (c.width - 512 * s2) / 2, (c.height - 512 * s2) * fy, 512 * s2, 512 * s2); g.restore();
      // a printed border: the art fades to the edge's own dark, value not line
      g.save(); g.globalCompositeOperation = 'source-atop'; const vg = g.createRadialGradient(c.width / 2, c.height / 2, Math.min(c.width, c.height) * 0.35, c.width / 2, c.height / 2, Math.max(c.width, c.height) * 0.72); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,18,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, c.width, c.height); g.restore();
      tex.needsUpdate = true; };
    whenLoaded(PLASTICS, draw);
    tex.anisotropy = maxAniso;
    const top = new GB(), side = new GB(); prism(top, poly, h - 2.2, h, { uvBox: [x0, y0, bw, bh], sideGB: side, bottom: true, smooth: true });
    const pm = new MeshPhysicalMaterial({ map: tex, emissiveMap: tex, emissive: 0xFFFFFF, emissiveIntensity: 0.42, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 0.7 });
    scene.add(new Mesh(top.geo(), pm)); plasticMats.push(pm);
    scene.add(new Mesh(side.geo(), std({ color: 0x1B2540, roughness: 0.2, transparent: true, opacity: 0.85 })));
    for (const [ax, ay] of anchors) {
      put('chrome', placed(new CylinderGeometry(1.9, 1.9, h - 2.2 - base, 10), ax, ay, base + (h - 2.2 - base) / 2));
      put('chrome', placed(new SphereGeometry(2.6, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), ax, ay, h));
    }
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    plasticPools.push([cx, cy, Math.max(bw, bh) * 0.7]);
    shadowSeg.push([cx - bw * 0.3, cy, cx + bw * 0.3, cy, h, bh * 0.8, 0.42]);
    inv('plastic', cx, cy, 'plastic');
  }
  {
    // over the slings (climb's pilot plastics, 140 higher), each room's own cadet: lifting, under water, in the centrifuge
    for (const [room, cell] of [[0, [0, 0]], [1, [0, 1]], [2, [1, 1]]]) {
      const y0 = SIM.ROOMS[room].y0;
      const lift = [[82, 766], [104, 748], [134, 738], [156, 750], [188, 804], [198, 832], [184, 850], [158, 844], [134, 822], [100, 802], [82, 786]].map(([x, y]) => [x, y + y0]);
      plastic(lift, cell, 36, [[140, 738 + y0], [140, 806 + y0], [184, 826 + y0], [88, 766 + y0]], 0, false, room === 0 ? 0.15 : 0.35);
      plastic(lift.map(([x, y]) => [600 - x, y]).reverse(), cell, 36, [[460, 738 + y0], [460, 806 + y0], [416, 826 + y0], [512, 766 + y0]], 0, true, room === 0 ? 0.15 : 0.35);
    }
    // (the instructor pointing up the ramp stood beside the gym's neck, on its walls, until 2026-12-01: the neck went, the
    // climbing frame fills that corner)
  }

  yield 0.253;
  // ============================================================
  // RAILS: the plunger's clear tube, the gym's plastic ramp and corkscrew, the
  // pool's bubble line, the hall's loading ramp
  // ============================================================
  const rp = (r, step, s0, s1) => { const out = [], a = s0 || 0, b = s1 == null ? r.L : s1; for (let s = a; s < b + step * 0.5; s += step) { const q = Math.min(s, b), p = SIM.railPos(r, q); out.push([p[0], p[1], p[2], q]); } return out; };
  const railPts = (r, step) => rp(r, step).map((p) => [p[0], p[1], p[2] + R, p[3]]);
  // (2026-12-05) THE FLOOR A RIDING BALL ROLLS ON. A ball on a rail is drawn upright, its centre R over its path; on a slope, and
  // over a crest, its underside reaches lower than its path under it (by R(sec - 1) on a slope), so a floor drawn at the path's
  // height stood in it: the girder's 8.9 deep where it tips over, the ice run's 3.2 at its steep end. rollEnv(r) gives, at any
  // (x, y) near the line at s, the highest a floor can be and clear every place of the ball within 40 along (min over the
  // ball's places within R across of z + R - sqrt(R^2 - d^2)); farther along is another turn of the line, not this floor
  const rollEnv = (r) => { const B = []; for (let s = 0; s <= r.L + 1e-6; s += 0.5) { const p = SIM.railPos(r, Math.min(s, r.L)); B.push([p[0], p[1], p[2], s]); }
    return (x, y, s) => { let m = Infinity; const k0 = Math.max(0, Math.floor((s - 40) / 0.5)), k1 = Math.min(B.length - 1, Math.ceil((s + 40) / 0.5));
      for (let k = k0; k <= k1; k++) { const b = B[k], d2 = (b[0] - x) * (b[0] - x) + (b[1] - y) * (b[1] - y); if (d2 < R * R) m = Math.min(m, b[2] + R - Math.sqrt(R * R - d2)); } return m; }; };
  // (the floor's top at a sample p = [x, y, z, s] of plan laterals L: the lowest of the envelope across it, at half and full its
  // half width w, less its dish there)
  const rollTop = (env, p, L, w, dip) => { let m = Infinity; for (const f of [-1, -0.5, 0, 0.5, 1]) { const l = f * w * 0.7; m = Math.min(m, env(p[0] + L[0] * l, p[1] + L[1] * l, p[3]) - (dip || 0) * (l / w) * (l / w)); } return m; };
  // a cage of four rods round the ball's path, on hoops: it reads as a wire ramp however the path turns
  function cage(r, s0, every) {
    const pts = railPts(r, 5).filter((p) => p[3] >= (s0 || 0));
    const W = pts.map((p) => new Vector3(WX(p[0]), p[2], WZ(p[1]))), F = frames(W), rad = R + 3.5;
    for (const a of [0.55, 2.59, 3.69, 5.73]) {
      const g = new GB(), P = [];
      for (let i = 0; i < W.length; i++) { const { N, B } = F[i], off = N.clone().multiplyScalar(Math.cos(a) * rad).add(B.clone().multiplyScalar(Math.sin(a) * rad)); const q = W[i].clone().add(off); P.push([q.x + 300, q.z + 1500, q.y]); }
      tube3(g, P, 1.7, 6, { caps: true }); put('wire', g.geo());
    }
    let acc = -1e9;
    for (let i = 0; i < pts.length; i++) {
      if (pts[i][3] - acc < (every || 38)) continue; acc = pts[i][3];
      const { T } = F[i], m = new Matrix4().lookAt(new Vector3(0, 0, 0), T, Math.abs(T.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).setPosition(W[i]);
      put('wire', new TorusGeometry(rad, 1.3, 6, 18).applyMatrix4(m));
    }
    // (its posts stood in the table every 110 along it until 2026-11-30, where a ball on the table rolled through them:
    // it hangs from brackets on the cabinet's side walls now, wherever it runs near one; solidRamp draws its low ends)
    wallBrackets(r, rad);
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2, 30, 0.22]); }
  }
  // a ramp's brackets: a chrome post set in the cabinet's side wall, an arm out to the ramp, every 150 or more along it
  // where it runs within 64 of a side wall (the wall is the post's footing, so nothing stands in the table)
  const SIDES = SIM.DRAW.walls.filter((wl) => wl.kind === 'side');
  function nearSide(x, y) {
    let best = null;
    for (const wl of SIDES) for (let i = 1; i < wl.pts.length; i++) {
      const a = wl.pts[i - 1], b = wl.pts[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1;
      const t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1), px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, y - py);
      if (!best || d < best.d) best = { d, x: px, y: py };
    }
    return best;
  }
  function wallBrackets(r, rad) {
    let last = -1e9;
    for (let sv = (r.lowIn || 0) + 30; sv < (r.lowOut == null ? r.L : r.lowOut) - 30; sv += 8) {
      if (sv - last < 150) continue;
      const [x, y, z] = SIM.railPos(r, sv), w = nearSide(x, y);
      if (!w || w.d > 64 || w.d < rad) continue;
      last = sv;
      // (on the wall itself since 2026-12-01: there is no cabinet beyond it to set the post in)
      const ux = (w.x - x) / w.d, uy = (w.y - y) / w.d, h = z + R, px = w.x, py = w.y;
      put('chrome', placed(new CylinderGeometry(2.2, 2.2, h + 2, 8), px, py + 2, (h + 2) / 2));
      const g = new GB(); tube3(g, [[px, py, h], [x + ux * rad, y + uy * rad, h]], 1.6, 6, { caps: true }); put('chrome', g.geo());
    }
  }
  // SOLID RAMPS (2026-11-30, the owner: "Balls should not travel over solid object"). Where a ramp runs lower than a
  // ball on the table (SIM's lowIn and lowOut, walls in the physics) its sides are steel plates down to the table, and a
  // plate under the ramp closes the stretch where the ramp has climbed clear; a steel flap lies flush at the mouth, and
  // a mouth's side rails (physical since climb) are drawn. A plastic ramp's own walls reach the floor there instead.
  function solidRamp(r, o) {
    const op = o || {}; if (!r.solid) return;
    const W = r.skirtW, mat = op.mat || 'satin';
    const plate = (plan, prof) => { const g = new GB(); sweepFaces(g, plan, prof); put(mat, g.geo()); };
    const sides = (a, b) => {
      const pts = rp(r, 4, a, b); if (pts.length < 2) return;
      const plan = pts.map((p) => [p[0], p[1]]);
      for (const sd of [1, -1]) plate(plan, (i) => boxProf(1.3, 0, pts[i][2] + R, sd * W));
    };
    const across = (sv) => {
      const p = SIM.railPos(r, sv), q = SIM.railPos(r, Math.min(r.L, sv + 3)), a = SIM.railPos(r, Math.max(0, sv - 3));
      const tx = q[0] - a[0], ty = q[1] - a[1], tl = Math.hypot(tx, ty) || 1, nx = ty / tl, ny = -tx / tl;
      plate([[p[0] + nx * W, p[1] + ny * W], [p[0] - nx * W, p[1] - ny * W]], () => boxProf(1.3, 0, p[2] - (op.noFlap ? 3.5 : 0)));      // (under the track's bed, not through it)
    };
    // (op.plastic: 'in' where a plastic ramp's walls already reach the floor at its mouth end, 'both' at both ends)
    if (!op.plastic && r.lowIn > r.skirtIn) sides(r.skirtIn, r.lowIn);
    // (r.noOut: a ride that ends under the floor, the feed line at the capsule's staging hatch: no walled low end, as the physics)
    if (op.plastic !== 'both' && r.lowOut < r.L && !r.noOut) sides(r.lowOut, r.L);
    if (r.lowIn > r.skirtIn) across(r.lowIn);
    if (r.lowOut < r.L && !r.noOut) across(r.lowOut);
    if (op.endWall) { const e = SIM.railPos(r, r.L), nx = r.t1[1], ny = -r.t1[0]; plate([[e[0] + nx * W, e[1] + ny * W], [e[0] - nx * W, e[1] - ny * W]], () => boxProf(1.3, 0, e[2] + R)); }
    if (r.mouth && !op.plastic) {
      const pts = rp(r, 3, 0, r.skirtIn), plan = pts.map((p) => [p[0], p[1]]);
      // (op.noFlap: the gym's running track draws its own bed from the gate, 2026-12-01)
      if (!op.noFlap) { const fl = new GB(); sweepFaces(fl, plan, (i) => boxProf(r.mouth + (W - r.mouth) * clamp(pts[i][3] / r.skirtIn, 0, 1), 0, 1.2)); put('steel', fl.geo()); }
      if (r.side) for (const g0 of r.gate) plate([g0, [g0[0] + r.t0[0] * r.side, g0[1] + r.t0[1] * r.side]], () => boxProf(1.3, 0, 22));
    }
  }
  function clearTube(r, s0, s1, rad, mat) {
    const pts = railPts(r, 6).filter((p) => p[3] >= s0 && p[3] <= s1);
    const g = new GB(); tube3(g, pts, rad, 18); put(mat || 'tube', g.geo());
    let acc = -1e9; for (const p of pts) { if (p[3] - acc < 110) continue; acc = p[3];
      const W = new Vector3(WX(p[0]), p[2], WZ(p[1])), q = SIM.railPos(r, p[3] + 3), T = new Vector3(WX(q[0]), q[2] + R, WZ(q[1])).sub(W).normalize();
      const m = new Matrix4().lookAt(new Vector3(), T, Math.abs(T.y) > 0.9 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).setPosition(W);
      put('chrome', new TorusGeometry(rad + 0.6, 1.3, 6, 24).applyMatrix4(m)); }
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2, rad * 1.8, 0.16]); }
  }
  clearTube(SIM.TUBE, 0, SIM.TUBE.L, 19);
  solidRamp(SIM.TUBE, { mat: 'tube' });
  // (a solid ramp's wire starts where its flap ends)
  const cage0 = (r) => (r.solid && r.mouth ? r.skirtIn : 0);
  // the pool's way up: the bubble line, a chrome corkscrew the bubbles push the ball up (its bubbles rise inside it)
  // (2026-12-01, the hall as a building: the line runs under the hall's floor and the ball comes up through a hatch (THE
  // HALL AS A BUILDING); the corkscrew cage went with it. Above the floor it is a clear tube, from the tank's escape hatch
  // down through the slab to where it dives under the hall's apron)
  if (!HPm) { cage(SIM.RAMP_P, cage0(SIM.RAMP_P), 34); solidRamp(SIM.RAMP_P); }
  // (from where it leaves the tank's escape hatch, the plate over the trunk at T1(40), to where it dives into the hall's apron
  // under the right outlane's floor, 2 short of its wall at 948: nothing of it stands where a ball rolls)
  else { const r = SIM.RAMP_P; let sOut = 0, sDive = r.L; for (let i = 0; i < r.n; i++) if (r.Y[i] < 1040) { sOut = r.S[i]; break; }
    for (let i = 0; i < r.n; i++) if (r.Z[i] < -R || r.Y[i] < 952) { sDive = r.S[i]; break; } clearTube(r, sOut, sDive, 19, 'hallWall');
    const d = SIM.railPos(r, sDive); put('dark', placed(new CylinderGeometry(22, 22, 0.8, 28), d[0], d[1], 0.4)); put('chrome', placed(flat(new TorusGeometry(22, 1.8, 8, 28)), d[0], d[1], 0.9)); }
  // the rocket's ways up (the grey box): pumped lines as wire cages, the capsule's orbit loop round its window
  // (the engines as a building, 2026-12-02: the LOX line and the fuel line are the plan's wireforms, built with the engines
  // below; here only their solid ramps off the mouths. The old way up's last stretch, inside the fuel tanks, is RAMP_E2: it
  // comes up out of the floor between the rooms, a collar where it leaves the slab's face)
  // (the fuel tanks as a building, 2026-12-02: the feed line is the painting's frosted pipe in the fuel tanks, built with the
  // room below (TNKB); its wire cage only past the separation ring, in the capsule, as before)
  const feedCage0 = (r) => { for (let i = 0; i < r.n; i++) if (r.Y[i] < SIM.ROOMS[4].y0 - 26) return r.S[i]; return r.L; };
  // (the capsule as a building, 2026-12-02: the feed line's last stretch, in the capsule, and the orbit are the building's
  // (CAPB): the line through the floor up the staging hatch, the orbit's clear ramp and its ring round the window)
  // (the fuel tanks' feed line is the girder bridge: TNKB)
  for (const r of SIM.RAMPS_R || []) { if (CAPm && r === SIM.RAMP_O) continue; if (TNKm && r === SIM.RAMP_T) continue; if (!(ENGm && r === SIM.RAMP_E) && !(CAPm && r === SIM.RAMP_T)) cage(r, TNKm && r === SIM.RAMP_T ? feedCage0(r) : cage0(r), 34); solidRamp(r, { endWall: r === SIM.RAMPS_R[2] }); }
  // (the engines' line's last stretch runs under the fuel tanks' floor since 2026-12-02, up a hatch: nothing of it above the floor)
  if (ENGm && SIM.RAMP_E2 && !TNKm) {
    const r = SIM.RAMP_E2, yFace = SIM.ROOMS[4].y0 + 1000 - 12;
    let s0 = 0; for (let i = 0; i < r.n; i++) if (r.Y[i] <= yFace) { s0 = r.S[i]; break; }
    cage(r, s0, 34); solidRamp(r);
    const p = SIM.railPos(r, s0), cg = new GB(); tube3(cg, Array.from({ length: 33 }, (_, k) => { const a = k / 32 * Math.PI * 2; return [p[0] + Math.cos(a) * 21, yFace - 1.2, p[2] + R + Math.sin(a) * 21]; }), 2.4, 8); put('chrome', cg.geo());
  }
  // the engines' fuel line (R3): a wire cage up the right hose's S and round under the dome into the lanes
  if (SIM.RAMP_F) { if (!ENGm) cage(SIM.RAMP_F, cage0(SIM.RAMP_F), 30); solidRamp(SIM.RAMP_F); }
  // THE TANK's HOIST: its chain, its links running up the ramp while it carries the ball (the ramp itself, its lattice sides
  // and its skirt are the tank's building, below)
  const hoist = { links: [], s: 0, spin: null };
  if (SIM.HOIST) {
    const r = SIM.HOIST, rad = R + 4;
    const linkGeo = new BoxGeometry(3.4, 2.2, 6), NL = Math.floor(r.L / 13);
    for (let k = 0; k < NL; k++) { const m = new Mesh(linkGeo, M.gun); scene.add(m); hoist.links.push(m); }
    hoist.place = (s0) => {
      for (let k = 0; k < hoist.links.length; k++) {
        const sv = ((k * 13 + s0) % r.L + r.L) % r.L, a = SIM.railPos(r, sv), b = SIM.railPos(r, Math.min(r.L, sv + 3)), m = hoist.links[k];
        m.position.set(WX(a[0]), a[2] + R - rad + 1.5, WZ(a[1])); m.lookAt(WX(b[0]) + (sv + 3 > r.L ? 0.01 : 0), b[2] + R - rad + 1.5, WZ(b[1]) + 0.001);
      }
    };
    hoist.place(0);
  }
  // THE HALL's LOOP (2026-11-30): a wire ramp in high on the left, up the wall, over the top of the centrifuge and down into
  // the S I M lanes, with its spinner: a chrome flag on an axle across the wire that turns as the ball passes
  // (2026-12-01, the hall as a building: its wire is a wireform on posts on the pump room, built with the hall below)
  if (SIM.LOOP) {
    const r = SIM.LOOP; if (!HPm) cage(r, cage0(r), 30); solidRamp(r);
    const a = SIM.railPos(r, r.spinS), b = SIM.railPos(r, r.spinS + 4), grp = new Group(); scene.add(grp);
    grp.position.set(WX(a[0]), a[2] + R, WZ(a[1])); grp.lookAt(WX(b[0]), b[2] + R, WZ(b[1]));
    const piv = new Group(); piv.position.y = R + 5; grp.add(piv);
    const axle = new Mesh(new CylinderGeometry(1.2, 1.2, 2 * R + 14, 8), M.chrome); axle.rotation.z = Math.PI / 2; piv.add(axle);
    const flagMat = std({ color: 0xE8E2D6, metalness: 0.6, roughness: 0.25, emissive: 0xFFC27A, emissiveIntensity: 0 });
    const flag = new Mesh(new BoxGeometry(2 * R + 6, 2 * R, 1.4), flagMat); flag.position.y = -R; piv.add(flag);
    const band = new Mesh(new BoxGeometry(2 * R + 6.2, 5, 1.6), std({ color: 0xC8301E, roughness: 0.3 })); band.position.y = -R * 0.55; piv.add(band);
    hoist.spin = { piv, flagMat, ang: 0, t0: -9, n: 0 };
  }
  yield 0.256;
  // ============================================================
  // THE GYM AS A BUILDING (2026-12-01; play.js GP and GYM, the brief's Updates 53-55): its solids' outlines, read from
  // the physics, so whatever stands on one (a ramp's post, a wire's support) stands where the physics has a wall and a
  // ball can never roll through it. The building itself is built below (THE GYM AS A BUILDING, after the tank's).
  // ============================================================
  const GPm = SIM.GP && SIM.GYM ? SIM.GP : null, GYMm = GPm ? SIM.GYM : null, G1 = (ly) => SIM.ROOMS[0].y0 + ly;
  const GS = GPm ? (() => {
    const V = GPm.vault;
    // the vaulting box's outline, `inset` in from its sides: its back against the climbing frame, its front one round nose
    const vault = (inset, back) => { const yb = G1(back == null ? V.back : back), o = [[V.x0 + inset, yb], [V.x1 - inset, yb]];
      for (let a = 0; a <= 180; a += 5) { const r = a * Math.PI / 180; o.push([V.cx + (V.ax - inset) * Math.cos(r), G1(V.cy + (V.by - inset) * Math.sin(r))]); } return o; };
    const frame = GPm.frame.map(([x, ly]) => [x, G1(ly)]);
    const bayF = SIM.BAYF, bay = [[40, G1(190)]].concat(bayF, [[40, bayF[bayF.length - 1][1] + 28]]);
    const balcony = [[GPm.pier.x0, G1(12)], [560, G1(12)], [560, GYMm.lower[0][1]]].concat(GYMm.face, GYMm.pier);
    const B = SIM.BELTS[0], belt = [[B.x0 - 8, B.y - 8], [B.x1 + 8, B.y - 8], [B.x1 + 8, B.y + 24], [B.x0 - 8, B.y + 24]];
    // the box in five stacked sections (their insets: the two the ball's middle can touch stand on the physics' outline)
    // under a leather top; the top of each, from the top down
    const VL = [[16, 46, vault(16, V.back + 6)], [7, 40, vault(7)], [4, 32, vault(4)], [1.5, 24, vault(1.5)], [0, 16, vault(0)]];
    // the top of whatever solid stands under (x, y), or -1 where a ball can roll (nothing may stand there)
    const vTop = (x, y) => { for (const [, h, P] of VL) if (inPoly(P, x, y)) return h; return -1; };
    const base = (x, y) => { const v = vTop(x, y); return v >= 0 ? v : inPoly(frame, x, y) ? 34 : inPoly(balcony, x, y) ? GPm.deck : inPoly(bay, x, y) ? 30 : inPoly(belt, x, y) ? 28 : y > 1988 && y < 2014 && (x < 262 || x > 338) ? SLAB_H : -1; };
    return { vault, VL, frame, bay, bayF, balcony, belt, base };
  })() : null;
  // THE LOOP's WIREFORM (the gym's climbing ramp past its plastic bridge): two chrome rails the ball rolls on and two
  // guides at its sides, banked into the turns, on the ball's own centre line (the rail's X, Y, Z + R); crossbars and
  // chrome posts down to whatever SOLID stands under it (the vaulting box, the climbing frame, the slab), never one down
  // through the ramp's own lower turns; in the tank it hangs from the cabinet's side, as the corkscrew did. Past the loop
  // a chain carries the ball up (K.CLIMB_LIFT): its links run while it does, as the hoist's.
  const gymLift = { im: null, n: 0, s: 0, s0: 0, r: null };
  function gymWire(r, s0, s1) {
    const pts = rp(r, 4, s0, s1), n = pts.length;
    const P = pts.map((p) => new Vector3(WX(p[0]), p[2] + R, WZ(p[1])));
    const Tn = P.map((p, i) => P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
    const sideH = (t) => new Vector3(t.z, 0, -t.x).normalize();
    let bank = P.map((p, i) => clamp(Tn[Math.min(n - 1, i + 3)].clone().sub(Tn[Math.max(0, i - 3)]).dot(sideH(Tn[i])) * 3, -0.35, 0.35));
    for (let k = 0; k < 4; k++) bank = bank.map((b, i) => (bank[Math.max(0, i - 1)] + b + bank[Math.min(n - 1, i + 1)]) / 3);
    const F = P.map((p, i) => { const t = Tn[i], s = sideH(t), nn = t.clone().cross(s).normalize(); if (nn.y < 0) nn.negate(); const b = bank[i];
      return { s: s.clone().multiplyScalar(Math.cos(b)).addScaledVector(nn, -Math.sin(b)), n: nn.clone().multiplyScalar(Math.cos(b)).addScaledVector(s, Math.sin(b)) }; });
    const at = (i, a, c) => P[i].clone().addScaledVector(F[i].s, a).addScaledVector(F[i].n, c);
    const toG = (v) => [v.x + 300, v.z + 1500, v.y];
    // the rails: the ball (r 15) rests on the two under it and the two at its sides keep it on (each 16.5 from its centre)
    for (const [a, c] of [[7, -15], [-7, -15], [17, 3], [-17, 3]]) { const g = new GB(); tube3(g, P.map((_, i) => toG(at(i, a, c))), 1.6, 8, { caps: true }); put('chrome', g.geo()); }
    // the ramp's own path, every 4: a support never stands down through a lower turn, nor through the plastic bridge
    const all = rp(r, 4);
    const blocked = (x, y, b, top) => all.some((q) => (q[3] < sPlastic ? Math.hypot(q[0] - x, q[1] - y) < 40 && q[2] < top : Math.hypot(q[0] - x, q[1] - y) < 26 && q[2] + R < top - 6 && q[2] + R > b));
    let acc = 99, last = -1e9;
    for (let i = 1; i < n; i++) {
      acc += P[i].distanceTo(P[i - 1]);
      const m = at(i, 0, -16.5), x = m.x + 300, y = m.z + 1500;
      if (y > 1986) {
        if (acc < 44) continue;
        const b = GS.base(x, y); if (b < 0 || m.y - b < 4 || blocked(x, y, b, m.y)) continue;
        acc = 0;
        { const g = new GB(); tube3(g, [toG(at(i, 9, -15)), toG(at(i, -9, -15))], 1.3, 6, { caps: true }); put('chrome', g.geo()); }
        { const g = new GB(); tube3(g, [[x, y, b], [x, y, m.y]], 2, 8); put('satin', g.geo()); }      // (satin: a chrome post seen from above mirrors the dark under it, and read black)
        put('chrome', placed(new CylinderGeometry(5, 5, 1.6, 16), x, y, b + 0.8));
        inv('post', x, y, 'wire post (on a solid)');
      } else {
        // in the tank: a bracket from the cabinet's side wall, every 110 or more, where the side is near
        if (pts[i][3] - last < 110 || pts[i][3] > r.lowOut - 20) continue;
        const w = nearSide(x, y); if (!w || w.d > 120 || w.d < 20) continue;
        last = pts[i][3];
        const px = w.x, py = w.y, hh = m.y;      // (on the wall itself: no cabinet beyond it since 2026-12-01)
        put('chrome', placed(new CylinderGeometry(2.2, 2.2, hh + 2, 8), px, py, (hh + 2) / 2));
        { const g = new GB(); tube3(g, [[px, py, hh], [x, y, hh]], 1.6, 6, { caps: true }); put('chrome', g.geo()); }
        { const g = new GB(); tube3(g, [toG(at(i, 9, -15)), toG(at(i, -9, -15))], 1.3, 6, { caps: true }); put('chrome', g.geo()); }
      }
    }
    for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i]; shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + R, 26, 0.22]); }
    inv('guide', pts[n >> 1][0], pts[n >> 1][1], 'loop wireform');
    // the chain lift past the loop: links between the two rails, under the ball
    if (r.loopS && SIM.K.CLIMB_LIFT) {
      const s0l = r.loopS[1], NL = Math.floor((r.L - s0l) / 12);
      const im = new InstancedMesh(new BoxGeometry(3.2, 2, 6), M.gun, NL); im.instanceMatrix.setUsage(DynamicDrawUsage); im.frustumCulled = false; scene.add(im);
      Object.assign(gymLift, { im, n: NL, s0: s0l, r });
      const mm = new Matrix4(), a3 = new Vector3(), b3 = new Vector3(), up3 = new Vector3(0, 1, 0), qq = new Quaternion(), one = new Vector3(1, 1, 1);
      gymLift.place = (sOff) => {
        const span = r.L - s0l;
        for (let k = 0; k < NL; k++) {
          const sv = s0l + (((k * 12 + sOff) % span) + span) % span, a = SIM.railPos(r, sv), b = SIM.railPos(r, Math.min(r.L, sv + 3));
          a3.set(WX(a[0]), a[2] - 1.2, WZ(a[1])); b3.set(WX(b[0]), b[2] - 1.2, WZ(b[1]));
          mm.lookAt(b3, a3, up3); qq.setFromRotationMatrix(mm); mm.compose(a3, qq, one); im.setMatrixAt(k, mm);
        }
        im.instanceMatrix.needsUpdate = true;
      };
      gymLift.place(0);
    }
  }
  // --- the gym's climbing ramp: a clear plastic bridge off the right flipper (climb's LAUNCH ramp), then a chrome wireform
  // round THE LOOP above the vault and on up out of the room (2026-12-01: it was a corkscrew outside the room) ---
  const RG = SIM.RAMP_G;
  let sPlastic = RG.L; for (let i = 0; i < RG.n; i++) if (RG.Y[i] < 2032) { sPlastic = RG.S[i]; break; }
  if (RG.loopS) sPlastic = RG.loopS[0];
  const signMats = [], signPainters = [];
  const RAMPLAMPS = { chev: null, s: [], edge: null };      // the gym ramp's lamps: its chevrons and its lit edge
  const paintSign = () => signPainters.forEach((f) => f());
  function plasticRamp(RG, sPlastic, word, opts) {
    // the ramps whose chevrons and lit edge are lamps: the gym's (RAMPLAMPS) and the hall's (opts.lamps)
    const LMP = opts.gym ? RAMPLAMPS : opts.lamps || null;
    const pts = rp(RG, 4, 0, sPlastic), plan = pts.map((p) => [p[0], p[1]]);
    const hw = (s) => 31.5 + 2.5 * (1 - ss(0, 40, s)), H = (i) => pts[i][2], S = (i) => pts[i][3];
    const flapEnd = Math.max(1, pts.findIndex((p) => p[3] > 22));
    const sub = (a, b) => plan.slice(a, b);
    // floor: a steel flap at the mouth, then clear plastic
    const fl = new GB(); sweepFaces(fl, sub(0, flapEnd + 1), (i) => boxProf(hw(S(i)), H(i) - 1.5, H(i) + 0.4)); put('steel', fl.geo());
    const MF = opts.gym ? 'gymFloor' : opts.mat ? opts.mat + 'Floor' : 'clearFloor', MW = opts.gym ? 'gymWall' : opts.mat ? opts.mat + 'Wall' : 'clearWall', ME = opts.gym ? 'gymEdge' : opts.mat ? opts.mat + 'Edge' : 'clearEdge';
    const fc = new GB(); sweepFaces(fc, sub(flapEnd, pts.length), (i) => boxProf(hw(S(i + flapEnd)) - 0.5, H(i + flapEnd) - 3, H(i + flapEnd))); put(MF, fc.geo());
    // side walls to the floor all the way (they are the neck's walls in the physics), a lit edge along each top
    const L = laterals(plan, false);
    // (opts.wallH(s, h): the walls' height over the floor there; 24 but where something passes over the ramp: the hall's
    // centrifuge cup rides just over the loading ramp's top end, 2026-12-01)
    const WH = (sv, h) => (opts.wallH ? opts.wallH(sv, h) : 24);
    for (const sd of [1, -1]) {
      const wg = new GB();
      // the walls reach the floor at the mouth (its side rails are physical there), then ride on the bridge
      sweepFaces(wg, plan, (i) => { const c = sd * (hw(S(i)) + 1.6); return boxProf(1.6, S(i) < opts.skirt || S(i) > (opts.skirtOut == null ? 1e9 : opts.skirtOut) ? 0 : Math.max(0, H(i) - 3), H(i) + WH(S(i), H(i)), c); });
      put(MW, wg.geo());
      const eg = new GB();
      { const ek = pts.map((p, i) => i).filter((i) => WH(pts[i][3], pts[i][2]) >= 3);      // (none where the walls have stepped down to nothing)
        if (ek.length > 1) tube3(eg, ek.map((i) => { const p = pts[i]; return [p[0] + L[i][2] * sd * (hw(p[3]) + 1.6), p[1] + L[i][3] * sd * (hw(p[3]) + 1.6), p[2] + WH(p[3], p[2]) + 0.6]; }), 1.7, 6, { caps: true }); }
      put(ME, eg.geo());
      const fe = new GB();
      tube3(fe, pts.map((p, i) => [p[0] + L[i][2] * sd * (hw(p[3]) + 0.8), p[1] + L[i][3] * sd * (hw(p[3]) + 0.8), Math.max(1.6, p[2] - 1.6)]), 2.1, 6, { caps: true });
      put('satin', fe.geo());
      inv('guide', pts[pts.length >> 1][0] + sd * 34, pts[pts.length >> 1][1], 'ramp wall');
    }
    // the ramp carries a sign on its floor just past the flap, read head on: an arrow up, and UP, on red
    const c = cv(256, 256), sg2 = c.getContext('2d'), tex = ctex(c); tex.anisotropy = maxAniso;
    const paint1 = () => {
      const g = sg2; g.clearRect(0, 0, 256, 256);
      const bgr = g.createLinearGradient(0, 0, 0, 256); bgr.addColorStop(0, '#D83A28'); bgr.addColorStop(1, '#A1251A'); g.fillStyle = bgr; g.beginPath(); g.roundRect(4, 4, 248, 248, 26); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.roundRect(14, 12, 228, 16, 8); g.fill();
      g.fillStyle = '#FFF3DC';
      const big = NOWORDS, ay = big ? 128 : 84, s2 = big ? 1.5 : 1;
      g.beginPath(); g.moveTo(128, ay - 58 * s2); g.lineTo(128 + 56 * s2, ay); g.lineTo(128 + 22 * s2, ay); g.lineTo(128 + 22 * s2, ay + 44 * s2); g.lineTo(128 - 22 * s2, ay + 44 * s2); g.lineTo(128 - 22 * s2, ay); g.lineTo(128 - 56 * s2, ay); g.closePath(); g.fill();
      if (!big) { g.font = '800 ' + (word.length > 2 ? 76 : 96) + 'px AscentInter, Inter, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(word, 128, 190); }
      tex.needsUpdate = true;
    };
    paint1(); signPainters.push(paint1);
    // its quad on the floor, from s 22 to 84: across the ramp is the texture's width, up the ramp its height
    const sg = new GB(), s0 = 22, s1 = 84; let prev = -1;
    for (let i = 0; i < pts.length; i++) {
      const [px, py, h, sv] = pts[i]; if (sv < s0 - 2 || sv > s1 + 2) continue;
      const u = clamp((sv - s0) / (s1 - s0), 0, 1), half = hw(sv) - 3;
      const a2 = sg.v(WX(px + L[i][2] * half), h + 0.7, WZ(py + L[i][3] * half), 0, 1, 0, 0, u);
      const b2 = sg.v(WX(px - L[i][2] * half), h + 0.7, WZ(py - L[i][3] * half), 0, 1, 0, 1, u);
      if (prev >= 0) sg.quad(prev, prev + 1, b2, a2);
      prev = a2;
    }
    const sm = std({ map: tex, emissiveMap: tex, emissive: 0xFFFFFF, emissiveIntensity: 0.4, roughness: 0.25, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    signMats.push(sm);
    const m = new Mesh(sg.geo(), sm); m.renderOrder = 4; scene.add(m);
    // chevrons printed on the floor beyond it, pointing up the ramp. On the gym's ramp they are lamps set in the
    // plastic: dim glass while its gate is closed, a white chase up the bridge once it is open (one instanced mesh)
    const chevMat = LMP ? new MeshBasicMaterial({ map: CHEV, transparent: true, depthWrite: false, alphaTest: 0.05, toneMapped: false })
      : new MeshBasicMaterial({ map: CHEV, color: 0xFFF1D6, transparent: true, opacity: 0.75, depthWrite: false, alphaTest: 0.05 });
    const chevAt = [];
    for (let s = 100; s < sPlastic - 30; s += 46) chevAt.push(s);
    const chevIM = LMP ? new InstancedMesh(flat(new PlaneGeometry(30, 30)), chevMat, chevAt.length) : null;
    chevAt.forEach((s, k) => {
      const p = SIM.railPos(RG, s), q = SIM.railPos(RG, s + 4);
      const m2 = new Mesh(flat(new PlaneGeometry(30, 30)), chevMat); m2.position.set(WX(p[0]), p[2] + 0.5, WZ(p[1]));
      m2.rotation.order = 'YXZ'; m2.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]);
      m2.rotateZ(Math.atan2(q[2] - p[2], Math.hypot(q[0] - p[0], q[1] - p[1]))); m2.renderOrder = 4;
      if (chevIM) { m2.updateMatrix(); chevIM.setMatrixAt(k, m2.matrix); chevIM.setColorAt(k, new Color(0, 0, 0)); inv('lamp', p[0], p[1], 'ramp chevron'); }
      else scene.add(m2);
    });
    if (chevIM) { chevIM.renderOrder = 4; chevIM.frustumCulled = false; scene.add(chevIM); LMP.chev = chevIM; LMP.s = chevAt; }
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + 14, 2 * hw(b[3]) + 10, 0.62]); }
    { const lit = new GB(), dk = new GB(), on = pts.filter((q) => q[2] > 4 && WH(q[3], q[2]) >= 3);
      if (on.length > 2) {
        const Lo = laterals(on.map((q) => [q[0], q[1]]), false);
        tube3(lit, on.map((q, i) => [q[0] + Lo[i][2] * (hw(q[3]) + 3.4), q[1] + Lo[i][3] * (hw(q[3]) + 3.4), q[2] + WH(q[3], q[2]) + 1.4]), 1.5, 6, { caps: true });
        tube3(dk, on.map((q, i) => [q[0] - Lo[i][2] * (hw(q[3]) + 3.4), q[1] - Lo[i][3] * (hw(q[3]) + 3.4), q[2] - 2.5]), 2.4, 6, { caps: true });
        const em = new MeshBasicMaterial({ color: new Color('#DCEBFF').multiplyScalar(1.25), toneMapped: false });
        scene.add(new Mesh(lit.geo(), em)); if (LMP) LMP.edge = em;
        put('gun', dk.geo());
      } }
    // the bridge's hangers: chrome brackets from its left wall to the cabinet's side, on posts standing on the wall
    for (const sv of opts.hangers || []) {
      const i = pts.findIndex((p) => p[3] >= sv); if (i < 0) continue;
      const [x, y, h] = pts[i], ex = x + L[i][2] * (hw(sv) + 3), ey = y + L[i][3] * (hw(sv) + 3), Rm = SIM.ROOMS[opts.hangRoom || 0];
      const bg = new GB(); tube3(bg, [[ex, ey, h - 6], [Rm.xl + 2, ey, h - 6]], 2.2, 8, { caps: true }); put('chrome', bg.geo());
      put('chrome', placed(new CylinderGeometry(2.4, 2.4, h - 6 - WALL_H, 10), Rm.xl + 2, ey, WALL_H + (h - 6 - WALL_H) / 2));
      castShadow((c) => { c.beginPath(); c.arc(Rm.xl + 2, ey, 3, 0, Math.PI * 2); c.fill(); }, h - 6, 0.55, null, ey);
      shadowSeg.push([ex, ey, Rm.xl + 2, ey, h - 6, 5, 0.3]);
    }
    // and posts under it inside the closed neck, where no ball can go
    if (opts.neckPosts) for (const yy of [2150, 2070]) { const q = pts.reduce((a, p) => (Math.abs(p[1] - yy) < Math.abs(a[1] - yy) ? p : a)); put('chrome', placed(new CylinderGeometry(2.6, 2.6, q[2] - 3, 10), q[0], q[1], (q[2] - 3) / 2)); put('chrome', placed(new CylinderGeometry(4.6, 4.6, 1.6, 12), q[0], q[1], 0.8)); castShadow((c) => { c.beginPath(); c.arc(q[0], q[1], 3.5, 0, Math.PI * 2); c.fill(); }, q[2] - 3, 0.55, null, q[1]); }
  }
  // (its walls reach the floor until it clears a ball on the table: 36 until 2026-11-30, the side rails' length)
  if (!GS) { plasticRamp(RG, sPlastic, 'UP', { skirt: RG.solid ? RG.lowIn : 36, hangers: [330, 560], neckPosts: true, gym: true }); solidRamp(RG, { plastic: 'in' }); cage(RG, sPlastic - 4, 36); }
  else {
    plasticRamp(RG, sPlastic, 'UP', { skirt: RG.solid ? RG.lowIn : 36, gym: true }); solidRamp(RG, { plastic: 'in' });
    // where the bridge rests: a chrome saddle on the treadmill's frame where it passes over the belt's end, and short
    // posts on the vaulting box's leather top where it runs over the box (the only solids under it: nothing in the open)
    { let last = -1e9;
      for (let sv = RG.lowIn; sv < sPlastic - 8; sv += 4) {
        const [x, y, z] = SIM.railPos(RG, sv), b = GS.base(x, y); if (b < 0 || z - 3 - b < 1 || sv - last < 40) continue;
        last = sv; const hh = z - 3 - b;
        put('satin', placed(new CylinderGeometry(2.6, 2.6, hh, 12), x, y, b + hh / 2));
        put('chrome', placed(new CylinderGeometry(5.2, 5.2, 1.6, 16), x, y, b + 0.8));
        put('chrome', placed(new BoxGeometry(40, 2.2, 6), x, y, z - 3.6, -Math.atan2(y - SIM.railPos(RG, sv + 4)[1], x - SIM.railPos(RG, sv + 4)[0]) + Math.PI / 2));
        inv('post', x, y, 'ramp post (on a solid)');
      } }
    gymWire(RG, sPlastic - 6, RG.L);
  }
  // the hall's loading ramp: a clear plastic bridge too, up through the screens to the centrifuge's cup. Its chevrons
  // and lit edge are lamps, as the gym ramp's are: dark under the shutter, a white chase once it has rolled up
  const HALLRAMP = { chev: null, s: [], edge: null };
  // (2026-12-01, the hall as a building: it climbs to the cup at 112 along the cup's own circle, so its walls step down
  // under the cup's sweep (CUP_BOT, the cup's underside; THE SIMULATOR HALL below) and its end is open, a tongue over the
  // cup; it hangs from two brackets on the left wall, nothing standing in the open floor under it)
  const CUP_BOT = HPm ? SIM.LOAD.Z[SIM.LOAD.n - 1] + 1 : 1e9;
  // (trio-div: none with the floor cup; the ramp is off the table in the physics, its index kept)
  if (!CFHOLE) plasticRamp(SIM.LOAD, SIM.LOAD.L, 'RIDE', { skirt: SIM.LOAD.solid ? SIM.LOAD.lowIn : 0, skirtOut: SIM.LOAD.solid ? SIM.LOAD.lowOut : null, lamps: HALLRAMP, mat: 'hall',
    wallH: HPm ? (sv, h) => clamp(CUP_BOT - 4.5 - h, 0, 24) : null, hangers: HPm ? [SIM.LOAD.L * 0.6] : null, hangRoom: 2 });
  if (!CFHOLE) solidRamp(SIM.LOAD, { plastic: 'both', endWall: !HPm, mat: 'hallWall' });

  yield 0.266;
  // ============================================================
  // GATES: hinged flaps on a wire between two posts
  // ============================================================
  const gates = [];
  function hinged(ax, ay, bx, by, h, drop, mat, base, postR) {
    const b0 = base || 0, PR = postR || 1.9; h += b0;
    const mx = (ax + bx) / 2, my = (ay + by) / 2, len = Math.hypot(bx - ax, by - ay), ang = Math.atan2(by - ay, bx - ax);
    const holder = new Group(); holder.position.set(WX(mx), h, WZ(my)); holder.rotation.y = -ang; scene.add(holder);
    // (in a soft room, 2026-12-04: the flap and its band rounded plates, the wire and the posts finer, so they read round)
    const soft = SOFTY(my), sg = soft ? 2 : 1;
    holder.add(new Mesh(new CylinderGeometry(1.4, 1.4, len, 8 * sg).rotateZ(Math.PI / 2), M.chrome));
    const swing = new Group(); holder.add(swing);
    const flap = new Mesh(soft ? new RoundedBoxGeometry(len - 6, drop, 1.6, 2, 0.7) : new BoxGeometry(len - 6, drop, 1.6), mat || M.satin); flap.position.y = -drop / 2 - 1; swing.add(flap);
    const band = new Mesh(soft ? new RoundedBoxGeometry(len - 6, 2.4, 1.9, 2, 0.9) : new BoxGeometry(len - 6, 2.4, 1.9), M.chrome); band.position.y = -drop + 0.4; swing.add(band);
    // (2026-12-05: the posts 1.9 round, inside the physics' end of the gate (2): at 2.2 a ball against the gate's end stood 0.2 in them)
    for (const [x, y] of [[ax, ay], [bx, by]]) { put('chrome', placed(new CylinderGeometry(PR, PR, h + 2 - b0, 10 * sg), x, y, b0 + (h + 2 - b0) / 2)); put('chrome', placed(new SphereGeometry(2.8, 10 * sg, 6 * sg, 0, Math.PI * 2, 0, Math.PI / 2), x, y, h + 2)); }
    castShadow((c) => { c.lineWidth = 3; c.beginPath(); c.moveTo(ax, ay); c.lineTo(bx, by); c.stroke(); }, h, 0.4, null, my);
    inv('moving', mx, my, 'gate');
    // (push: the flap's own numbers for flapClear: from 1 to drop + 1 down from the bar, 0.95 half thick (its band), w either side)
    return { swing, a: 0, v: 0, push: { hold: holder, r0: 1, r1: drop + 1, half: 0.95, w: (len - 6) / 2 } };
  }
  // the plunger lane's exit: one way, out of the tube and into the gym
  // (the hall's doorway flap, 2026-12-01: on the gallery, at the deck's height)
  // (the engines' landings on the skirt, 2026-12-02: the LOX line's down branch and the fuel line end in a flap on the deck)
  // (the fuel tanks' diverter chute, 2026-12-02: its flap on the fuel deck. Since the tower door, 2026-12-04, the room draws that
  // flap itself, in the door's red with lit heads on its posts: THE TOWER DOOR)
  const onDeckFlap = (G) => (ENGm && G.rail != null && (G.rail === SIM.LOX_DOWN.id || G.rail === SIM.RAMP_F.id) ? ENGm.deck : 0);
  // (2026-12-05: and the pump line's end flap, on the fuel deck, is the ice run's: THE ICE RUN's END)
  for (const G of SIM.GATES) { if (TNKm && G.rail != null && (G.rail === SIM.FEED_DOWN.id || G.rail === SIM.PUMP.id)) continue;
    // (2026-12-05: where a ball rolls on under the bar (its floor, the hall's deck), the bar is 2 higher and the flap 2 longer: at 30
    // over its floor the ball's top, 30 up, stood 1.4 into the bar. Not across a ride that ends higher, over the line (the gym ramp's
    // end, at 30: its ball sits on the bar), nor under a raised floor (the tank's gantry, the fuel deck), where no ball comes)
    const hall = HPm && G === SIM.GATES[SIM.HALL.flap], low = G.rail == null ? G.room !== 1 || G === SIM.GATES[0] : G.rail === SIM.SPILLW.id;
    // (2026-12-05: the spillway's gate is 32 long and the ball 30 across, between walls 1 round: the ball leaving it passes 16.0 from
    // each post's middle, so there the posts are 0.9 round (at 1.9 it stood 0.9 into both, every time it came down the spillway))
    const pr = G.rail != null && G.rail === SIM.SPILLW.id ? 0.9 : 1.9;
    // (pass 5: the docking chute's flap where it lands, in the chute's own teal: the chute's end, not a part of its own)
    const chuteEnd = SIM.DOCKR && G.rail === SIM.DOCKR.id && SIM.CP.dramp && SIM.CP.dramp.land;
    // (and its bar 39 up, the flap 33 long: the ball comes down the chute's last slope under it, its top up to 36.2 there)
    // (pass 7, 2026-12-06: the chute now eases onto the floor before its end (SIM rail's run-out, CP.dramp.run), so the ball
    // rolls out on the floor under it: its bar 32 up and the flap 26 long, as the room's other low flaps; tools barclear7.js)
    // (trio-div, 2026-12-08: a kickback's gate runs wall to wall across its outlane, the physics' ends 1 off each wall; its posts
    // go 2.9 further out, into the walls, so a ball rolling down against a wall does not pass through one: at the physics' ends
    // they stood 2.8 into it (bt-bots, the fuel tanks); the wire and the flap reach the walls with them)
    const ex = G.kick != null ? 2.9 : 0, eL = Math.hypot(G.b[0] - G.a[0], G.b[1] - G.a[1]), eu = [(G.b[0] - G.a[0]) / eL, (G.b[1] - G.a[1]) / eL];
    const dk = onDeckFlap(G), g = hinged(G.a[0] - eu[0] * ex, G.a[1] - eu[1] * ex, G.b[0] + eu[0] * ex, G.b[1] + eu[1] * ex, dk ? 33 : low || chuteEnd ? 32 : 30, dk ? 27 : low || chuteEnd ? 26 : 24, chuteEnd ? std({ color: 0x1F5A63, roughness: 0.4, metalness: 0.25 }) : std({ color: 0xC8CED8, metalness: 0.8, roughness: 0.28 }), hall ? HPm.deck : dk || 0, pr); g.G = G; if (chuteEnd) g.out = SIM.DOCKR; gates.push(g); }
  // across the neck's ramp, over the flap: the ball pushes it up the ramp (and back, if it rolls back)
  let neckGate = null;
  {
    const s = 14, p = SIM.railPos(RG, s), hw = 33;
    // (2026-12-05: 5 higher, the flap 5 longer: at 31 over the ramp the ball climbing on past it, the ramp rising a third as fast as it
    // runs, stood 1.2 into the bar 10 beyond it; at 36 the bar is 1.3 clear of it)
    neckGate = hinged(p[0] - hw, p[1], p[0] + hw, p[1], p[2] + 36, 31, std({ color: 0xE8ECF2, metalness: 0.7, roughness: 0.25 }));
    neckGate.s = s;
  }
  // A FLAP NEVER STANDS IN THE BALL (2026-12-05, the owner's rule: a ball never passes through a solid part). The angles at which a
  // flap (r0 to r1 down from its bar, half thick, w either side of its middle) would be in the drawn ball are one span, lo to hi.
  // A flap over the ball (riding on it as the ball goes out under it) stays at hi or higher; a flap short of the ball (shut with
  // the ball outside it, or dropping behind a ball that has gone out) at lo or lower. A flap the ball has come into this frame goes
  // the shorter way out of it (the ball pushes it aside, it does not jump over), and a one-way flap only outward: it cannot swing in
  // past its line, so a ball coming out under it lifts it over the ball.
  // A ball against a shut flap from outside therefore does not lift it (the physics keeps that ball 17 from its line, clear of the
  // flap). The swing the game gives the flap when the ball goes through (a0) is kept as the least it stands, so it still bounces;
  // let go by the ball, a flap falls back at most FLAP_FALL a second instead of snapping down (at once with reduced motion).
  // (FLAP_MAX2: a flap that swings both ways, the neck's, over a ramp as steep as a third: it rides on over a ball climbing away)
  const FLAP_FALL = 8, FLAP_MAX = 1.75, FLAP_MAX2 = 2.4, vFl = new Vector3();
  function flapClear(gt, a0, two, dt) {
    const P = gt.push, cur = gt.cur || 0; let tgt = a0, lo = null, hi = null;
    if (P && ball.visible) {
      if (!P.inv) { P.hold.updateWorldMatrix(true, false); P.inv = P.hold.matrixWorld.clone().invert(); }
      const q = vFl.copy(ball.position).applyMatrix4(P.inv), ex = Math.max(0, Math.abs(q.x) - P.w);
      if (ex < R && q.y * q.y + q.z * q.z < (P.r1 + R + P.half) * (P.r1 + R + P.half)) {
        const cl = P.half + Math.sqrt(R * R - ex * ex), cl2 = cl * cl, aM = two ? FLAP_MAX2 : FLAP_MAX, a1 = two ? -aM : 0;
        const inBall = (a2) => { const dz = Math.sin(a2), dy = -Math.cos(a2), al = clamp(q.z * dz + q.y * dy, P.r0, P.r1), ez = q.z - dz * al, ey = q.y - dy * al; return ez * ez + ey * ey < cl2; };
        for (let a2 = aM; a2 >= a1; a2 -= 0.004) if (inBall(a2)) { hi = a2 + 0.004; break; }
        if (hi != null) { for (let a2 = a1; a2 <= hi; a2 += 0.004) if (inBall(a2)) { lo = a2 - 0.004; break; }
          let over = cur >= hi ? true : cur <= lo ? false : hi - cur < cur - lo;
          if (!two && lo < 0) over = true;
          tgt = over ? Math.max(a0, hi) : Math.min(a0, lo); } }
    }
    // away from rest at once (the ball or the game's swing lifts it); back toward rest at most FLAP_FALL a second, never into the ball
    let nx = (tgt >= 0 ? tgt >= cur && cur >= 0 : tgt <= cur && cur <= 0) ? tgt : cur > tgt ? Math.max(tgt, cur - (REDUCED ? 9 : FLAP_FALL * dt)) : Math.min(tgt, cur + (REDUCED ? 9 : FLAP_FALL * dt));
    if (hi != null && nx > lo && nx < hi) nx = tgt;
    gt.cur = nx; return nx;
  }

  yield 0.27;
  // ============================================================
  // (2026-12-01: the gym's gate is its MISSIONS' now, as the tank's hatch and the hall's shutter are: its three lamps are
  // the first mission passed, the second, and the Fitness test (two medals and a star), each sent its light from its lamp on
  // the mission board; two passed, or the test, and it rolls up. What follows is how it was built for the drills.)
  // THE GYM'S GATE: a gunmetal block across the ramp's mouth carrying the three drill lamps. Each lamp is its
  // drill's colour AND its drill's icon (a weight plate, a pennant, a dumbbell), set dark into the glass so the
  // shape reads lit or unlit. A drill done sends a light from the drill to its lamp; the third drops the block.
  // Its lamps stand left to right as the drills stand in the room: pennants (left wall), dumbbells, rack (right wall).
  // ============================================================
  const DRILL = { red: '#FF3B2E', blue: '#3E8CFF', amber: '#FFB21E', white: '#E6F0FF', violet: '#B887FF' };
  const DRILL_COL = [DRILL.red, DRILL.blue, DRILL.amber];
  // The gate is a steel shutter that closes the ramp's whole entrance: the ramp's full width and more, from its
  // mouth (a heavy lip, the edge the ball strikes) some 190 up the ramp, under a roller housing. Its frame and slats
  // are made of value (a light band along its upper and left edges, a shadow along the others, a shadow under it).
  // Three lamps the size of a ball and a half stand in it, bottom to top: the rack, the pennants, the dumbbells.
  // Each is its drill's colour AND its icon, set dark in the glass, so it reads as dim coloured glass unlit. When
  // the third is lit the shutter rolls up the ramp into its housing (GATE_DROP), and the ramp lights.
  const GATE_ORDER = [0, 1, 2], GATE_S = [34, 94, 154], GATE_R = 24, GATE_S0 = -8, GATE_S1 = 186;
  function iconTex(d) {
    const n = 256, c = cv(n, n), g = c.getContext('2d');
    const gr = g.createRadialGradient(108, 100, 8, 128, 128, 127); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.7, '#F2F2F2'); gr.addColorStop(1, '#C9C9C9');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 127, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#100E0C';
    if (GPm) {
      // (2026-12-01, the gym's missions: the first two lamps a mission passed, a medal on its ribbon; the third the
      // Fitness test, a star. Two medals, or the star, open the gate)
      if (d < 2) { g.beginPath(); g.moveTo(84, 34); g.lineTo(118, 34); g.lineTo(140, 104); g.lineTo(106, 104); g.closePath(); g.moveTo(172, 34); g.lineTo(138, 34); g.lineTo(116, 104); g.lineTo(150, 104); g.closePath(); g.fill();
        g.beginPath(); g.arc(128, 152, 62, 0, Math.PI * 2); g.arc(128, 152, 26, 0, Math.PI * 2, true); g.fill('evenodd'); }
      else star(g, 128, 136, 98, 0.44);
      return ctex(c);
    }
    if (d === 0) { g.beginPath(); g.arc(128, 128, 84, 0, Math.PI * 2); g.arc(128, 128, 30, 0, Math.PI * 2, true); g.fill('evenodd'); }
    else if (d === 1) { g.beginPath(); g.roundRect(62, 40, 18, 180, 8); g.fill(); g.beginPath(); g.moveTo(78, 44); g.lineTo(206, 88); g.lineTo(78, 134); g.closePath(); g.fill(); }
    else { g.beginPath(); g.roundRect(60, 115, 136, 26, 10); g.fill(); for (const x of [64, 192]) { g.beginPath(); g.arc(x, 128, 46, 0, Math.PI * 2); g.fill(); } }
    return ctex(c);
  }
  // the gym's gate lamps' colours: a mission passed (amber, twice), the Fitness test (red, its grade's colour)
  const GATE_COL = GPm ? [DRILL.amber, DRILL.amber, DRILL.red] : DRILL_COL;
  // the shutter's face: slats and a frame in value, a recess for each lamp (the hall's shutter passes its own top, lamps and radius)
  function shutterTex(len, S1 = GATE_S1, SL = GATE_S, LR = GATE_R) {
    const W = 256, H = Math.round(256 * len / 82), c = cv(W, H), g = c.getContext('2d'), k = W / 82, yOf = (sv) => (S1 - sv) * k;
    const bg = g.createLinearGradient(0, 0, W, 0); bg.addColorStop(0, '#3A414C'); bg.addColorStop(0.5, '#2C323B'); bg.addColorStop(1, '#22272F');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    for (let y = 26; y < H - 30; y += 34) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, y, W, 10); g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(0, y + 24, W, 8); }
    // the frame: a band all round, lit along its top and left, in shadow along its bottom and right
    const B = 15;
    g.fillStyle = '#48505C'; g.fillRect(0, 0, W, B); g.fillRect(0, 0, B, H); g.fillStyle = '#1A1E24'; g.fillRect(0, H - B, W, B); g.fillRect(W - B, 0, B, H);
    const lt = g.createLinearGradient(0, 0, 0, B); lt.addColorStop(0, 'rgba(255,255,255,0.32)'); lt.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lt; g.fillRect(0, 0, W, B);
    const ll = g.createLinearGradient(0, 0, B, 0); ll.addColorStop(0, 'rgba(255,255,255,0.22)'); ll.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = ll; g.fillRect(0, 0, B, H);
    // the lip at the mouth: the heavy bottom rail the ball strikes, lighter along its top
    const ly = yOf(6), lip = g.createLinearGradient(0, ly, 0, H); lip.addColorStop(0, '#9AA3AF'); lip.addColorStop(0.25, '#5C6470'); lip.addColorStop(1, '#2A2F37'); g.fillStyle = lip; g.fillRect(0, ly, W, H - ly);
    // a recess for each lamp: dark, lit on its lower right rim (the light comes from up and left)
    for (const sv of SL) { const cy = yOf(sv), r = (LR + 4) * k, rg = g.createRadialGradient(W / 2 - r * 0.25, cy - r * 0.25, r * 0.5, W / 2, cy, r);
      rg.addColorStop(0, 'rgba(6,7,9,0.95)'); rg.addColorStop(0.82, 'rgba(10,11,14,0.9)'); rg.addColorStop(1, 'rgba(150,158,170,0.55)'); g.fillStyle = rg; g.beginPath(); g.arc(W / 2, cy, r, 0, Math.PI * 2); g.fill(); }
    return ctex(c);
  }
  const HALO = radialTex([[0, 'rgba(255,255,255,0)'], [0.43, 'rgba(255,255,255,0)'], [0.47, 'rgba(255,255,255,0.9)'], [0.58, 'rgba(255,255,255,0.4)'], [0.78, 'rgba(255,255,255,0.1)'], [1, 'rgba(255,255,255,0)']], 128);
  const GATE = (() => {
    const r0 = SIM.RAMP_G, t0 = r0.t0;
    // the ramp's centre line from just below its mouth to the housing (s < 0 runs on straight out of the mouth)
    const at = (sv) => { if (sv >= 0) return SIM.railPos(r0, sv); return [r0.X[0] + t0[0] * sv, r0.Y[0] + t0[1] * sv, 0]; };
    const S = []; for (let sv = GATE_S0; sv <= GATE_S1 + 0.1; sv += 4) S.push(sv);
    const P = S.map(at), plan = P.map((p) => [p[0], p[1]]), Lt = laterals(plan, false);
    const HW = 41, TOP = 27, len = GATE_S1 - GATE_S0;
    const clip = { normal: new Vector3(), constant: 0 };            // the roll-up: a plane moving up the ramp (three reads only these two)
    const tex = shutterTex(len); tex.anisotropy = maxAniso;
    const faceMat = std({ map: tex, roughness: 0.45, metalness: 0.55, clippingPlanes: [clip] });
    const sideMat = std({ color: 0x1C2027, roughness: 0.5, metalness: 0.5, clippingPlanes: [clip] });
    const top = new GB(), side = new GB();
    const hAt = (i) => Math.max(0, P[i][2]) + TOP;
    for (let i = 0; i < P.length; i++) {
      const [x, y] = P[i], lx = Lt[i][2], ly = Lt[i][3], h = hAt(i), v = (S[i] - GATE_S0) / len;
      top.v(WX(x + lx * HW), h, WZ(y + ly * HW), 0, 1, 0, 0, v); top.v(WX(x - lx * HW), h, WZ(y - ly * HW), 0, 1, 0, 1, v);
      if (i) { const k2 = i * 2; top.quad(k2 - 2, k2 - 1, k2 + 1, k2); }
    }
    sweepFaces(side, plan, (i) => boxProf(HW, Math.max(0, P[i][2]) + 2, hAt(i) - 0.2));
    const body = new Group(); scene.add(body);
    body.add(new Mesh(top.geo(), faceMat), new Mesh(side.geo(), sideMat));
    // the lamps, each tilted with the ramp under it
    const lamps = GATE_S.map((sv, i) => {
      const d = GATE_ORDER[i], col = new Color(GATE_COL[d]), p = at(sv), q = at(sv + 3);
      const T = new Vector3(q[0] - p[0], (q[2] - p[2]), q[1] - p[1]).normalize(), A = new Vector3(-T.z, 0, T.x).normalize(), N = new Vector3().crossVectors(T, A); if (N.y < 0) N.negate();
      const Z = new Vector3().crossVectors(A, N), m = new Matrix4().makeBasis(A, N, Z).setPosition(WX(p[0]), Math.max(0, p[2]) + TOP + 0.4, WZ(p[1]));
      const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b, dim = 0.165 / lum;          // unlit: dim coloured glass, the same brightness whatever the colour
      const mat = new MeshBasicMaterial({ map: iconTex(d), color: col.clone().multiplyScalar(dim), toneMapped: false, clippingPlanes: [clip] });
      const lens = new Mesh(flat(new CircleGeometry(GATE_R, 48)), mat); lens.matrixAutoUpdate = false; lens.matrix.copy(m); body.add(lens);
      // lit, a halo round the glass: a ring of light that starts at the lens's edge, so it never washes over the icon
      const glow = new Mesh(flat(new PlaneGeometry(GATE_R * 4.6, GATE_R * 4.6)), new MeshBasicMaterial({ map: HALO, color: col.clone(), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, clippingPlanes: [clip] }));
      glow.matrixAutoUpdate = false; glow.matrix.copy(m).multiply(new Matrix4().makeTranslation(0, 1, 0)); glow.renderOrder = 6; body.add(glow);
      inv('lamp', p[0], p[1], 'gate lamp');
      return { d, sv, mat, glow, wx: p[0], wy: p[1], h: Math.max(0, p[2]) + TOP + 0.4, cur: 0, col, dim, lens };
    });
    // the roller housing at the top: it stays when the shutter has rolled up into it
    { const p = at(GATE_S1 + 6), q = at(GATE_S1 + 10), a = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const hb = new Mesh(new BoxGeometry(14, 12, HW * 2 + 10), [M.gun, M.gun, std({ color: 0x4A525E, metalness: 0.7, roughness: 0.3 }), M.gun, M.gun, M.gun]);
      hb.position.set(WX(p[0]), Math.max(0, p[2]) + TOP + 4, WZ(p[1])); hb.rotation.y = -a; scene.add(hb); }
    // (SHADOWS: its painted shadow only the contact along its foot; the shadow map casts the rest)
    const shadow = new Mesh(flat(new PlaneGeometry(HW * 2 + (SHD.on ? 10 : 40), SHD.on ? 20 : 90)), M.blob.clone()); { const p = at(10), ho = SHD.on ? 0 : 20; shadow.position.set(WX(p[0]) + LX * ho, 0.6, WZ(p[1]) + LY * ho); shadow.rotation.y = -Math.atan2(t0[1], t0[0]) + Math.PI / 2; } scene.add(shadow);
    inv('moving', r0.X[0], r0.Y[0], 'gate');
    const comets = [0, 1, 2].map(() => [0, 1, 2, 3].map(() => { const m = new Mesh(flat(new PlaneGeometry(1, 1)), glowMat('#FFFFFF', 0)); m.renderOrder = 8; m.visible = false; scene.add(m); return m; }));
    // the plane's direction: up the ramp, level
    const pA = at(0), pB = at(GATE_S1), dir = new Vector3(pB[0] - pA[0], 0, pB[1] - pA[1]).normalize();
    const setCut = (sv) => { const p = at(sv); clip.normal.copy(dir); clip.constant = -(dir.x * WX(p[0]) + dir.z * WZ(p[1])); };
    setCut(GATE_S0 - 20);
    return { body, lamps, shadow, comets, setCut, faceMat, H: TOP };
  })();
  renderer.localClippingEnabled = true;
  // where each drill's light sets out from: its own lamps in the room
  const DRILL_SRC = [[518, 2632], [104, 2479], [437, 2563]];

  yield 0.272;
  // ============================================================
  // THE HALL'S SHUTTER (2026-11-28): the gym's gate, for the hall. A steel shutter over the loading ramp's foot, from
  // its mouth (SIM.GATE_H, the edge the ball strikes) 176 up the ramp to a roller housing, closes the way to the
  // centrifuge's cup. It carries the hall's three drill lamps, each its drill's colour AND its icon (a beacon, a console
  // screen, the simulator's capsule), bottom to top in the order the drills come next: beacons (amber), screens (blue),
  // simulator (red), so the lamps fill up the ramp as the shot gets harder. Unlit they are dim coloured glass; a
  // finished drill sends a light from its own lamps in the room to its lamp; when the third is lit the shutter rolls up
  // the ramp into its housing (GATE_DROP) and the ramp chases white. Its frame, slats and lip are made of value.
  // ============================================================
  const HALL_COL = [DRILL.red, DRILL.blue, DRILL.amber];           // SIM.DRILLS_H: the simulator, the screens, the beacons
  // (2026-12-01, the hall's missions, the gym gate's treatment: its three lamps are the first mission passed, the second, and
  // the exam, Re-entry: two medals on their ribbons and a star, bottom to top. Two medals, or the star, roll it up. Each
  // takes the mission board's colours (its grades'): a medal, pale glass unlit, lights in the colour of the mission that
  // earned it, its light flying there from that mission's lamp on the board; the star is Re-entry's red)
  const HALL_MIS = !!(SIM.MISSIONS && SIM.MISSIONS[2]);
  const HALL_GRADE = ['#57D38C', DRILL.blue, DRILL.amber, DRILL.red];      // the board's (GRADE_COL)
  const HALL_LAMP_COL = HALL_MIS ? [DRILL.white, DRILL.white, HALL_GRADE[SIM.MISSIONS[2][3] ? SIM.MISSIONS[2][3].grade - 1 : 3]] : HALL_COL;
  // r 22, the tank's size (28 CSS px on a 390 phone); 50 apart up the ramp; the top one clear of the centrifuge's arm
  const HG_ORDER = HALL_MIS ? [0, 1, 2] : [2, 1, 0], HG_S = [30, 80, 130], HG_R = 22, HG_S0 = -8, HG_S1 = 168;
  const hallOpenT = (w) => (SIM.hallOpen ? SIM.hallOpen(w) : true);
  function hallIconTex(d) {
    const n = 256, c = cv(n, n), g = c.getContext('2d');
    const gr = g.createRadialGradient(108, 100, 8, 128, 128, 127); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.7, '#F2F2F2'); gr.addColorStop(1, '#C9C9C9');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 127, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#100E0C'; g.strokeStyle = '#100E0C';
    if (HALL_MIS) {
      // a medal on its ribbon (a mission passed), or the exam's star (the gym gate's own icons)
      if (d < 2) { g.beginPath(); g.moveTo(84, 34); g.lineTo(118, 34); g.lineTo(140, 104); g.lineTo(106, 104); g.closePath(); g.moveTo(172, 34); g.lineTo(138, 34); g.lineTo(116, 104); g.lineTo(150, 104); g.closePath(); g.fill();
        g.beginPath(); g.arc(128, 152, 62, 0, Math.PI * 2); g.arc(128, 152, 26, 0, Math.PI * 2, true); g.fill('evenodd'); }
      else star(g, 128, 136, 98, 0.44);
      return ctex(c);
    }
    if (d === 0) {
      // the simulator's capsule: a pod lying across, its window cut out of it, a fin at its tail
      g.save(); g.translate(128, 132); g.rotate(-0.42);
      g.beginPath(); g.roundRect(-86, -44, 172, 88, 44); g.moveTo(52, -4); g.arc(30, -4, 22, 0, Math.PI * 2, true); g.fill('evenodd');
      g.beginPath(); g.moveTo(-70, -30); g.lineTo(-104, -70); g.lineTo(-86, -24); g.closePath(); g.fill();
      g.restore();
    } else if (d === 1) {
      // a console screen: a monitor, its trace across the glass, on a stand
      g.beginPath(); g.roundRect(40, 50, 176, 124, 18); g.roundRect(60, 68, 136, 88, 8); g.fill('evenodd');
      g.lineWidth = 13; g.lineJoin = g.lineCap = 'round'; g.beginPath(); g.moveTo(72, 122); g.lineTo(100, 122); g.lineTo(116, 90); g.lineTo(138, 142); g.lineTo(156, 108); g.lineTo(184, 108); g.stroke();
      g.beginPath(); g.moveTo(108, 174); g.lineTo(148, 174); g.lineTo(158, 204); g.lineTo(98, 204); g.closePath(); g.fill();
    } else {
      // a warning beacon: a dome on its base, three rays over it
      g.beginPath(); g.arc(128, 158, 50, Math.PI, 0); g.closePath(); g.fill();
      g.beginPath(); g.roundRect(64, 164, 128, 30, 8); g.fill();
      g.lineWidth = 15; g.lineCap = 'round';
      for (const a of [-Math.PI / 2, -Math.PI / 2 - 0.75, -Math.PI / 2 + 0.75]) { g.beginPath(); g.moveTo(128 + Math.cos(a) * 66, 150 + Math.sin(a) * 66); g.lineTo(128 + Math.cos(a) * 96, 150 + Math.sin(a) * 96); g.stroke(); }
    }
    return ctex(c);
  }
  // (trio-div, 2026-12-08: with the floor cup there is no ramp to shut. The shutter's three lamps lie in the floor behind the
  // hole instead, in an arc, the medals and the star as before and lit the same way (HG.lamps; HALLB draws the hole). The
  // hole takes the ball shut or open: shut it gives it back, open the cup comes round for it. The way up's flasher stands on
  // the G-lane's inner wall beside it)
  function hallGateHole() {
    const s = CFHOLE, LR = 10, RAD = 46;
    const lamps = [235, 265, 295].map((deg, i) => {
      const d = HG_ORDER[i], col = new Color(HALL_LAMP_COL[d]), a = deg * Math.PI / 180, x = s.x + Math.cos(a) * RAD, y = s.y + Math.sin(a) * RAD;
      const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b, dim = 0.165 / lum;
      const mat = new MeshBasicMaterial({ map: hallIconTex(d), color: col.clone().multiplyScalar(dim), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
      const lens = new Mesh(flat(new CircleGeometry(LR, 40)), mat); lens.position.set(WX(x), 0.16, WZ(y)); scene.add(lens);
      put('chrome', placed(flat(new RingGeometry(LR, LR + 1.6, 40)), x, y, 0.12));
      const glow = new Mesh(flat(new PlaneGeometry(LR * 4.6, LR * 4.6)), new MeshBasicMaterial({ map: HALO, color: col.clone(), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false }));
      glow.position.set(WX(x), 1, WZ(y)); glow.renderOrder = 6; scene.add(glow);
      inv('lamp', x, y, 'cup lamp');
      return { d, sv: 1e9, mat, glow, wx: x, wy: y, h: 0.16, cur: 0, col, dim, lens, r: LR };
    });
    const comets = [0, 1, 2].map(() => [0, 1, 2, 3].map(() => { const m = new Mesh(flat(new PlaneGeometry(1, 1)), glowMat('#FFFFFF', 0)); m.renderOrder = 8; m.visible = false; scene.add(m); return m; }));
    // the flasher: on the pump room's roof at its corner over the hole (on the G-lane's wall, a white dome there read as a
    // second ball, as the gym's did in the air in 2026-11)
    return { body: new Group(), lamps, shadow: { material: { opacity: 0 }, visible: false }, comets, setCut: () => {}, H: 0, rolled: 0, flash: [158, SIM.ROOMS[2].y0 + 178, HALL_PUMP_H], hole: true };
  }
  const HALL_GATE = CFHOLE ? hallGateHole() : (() => {
    const r0 = SIM.LOAD, t0 = r0.t0;
    const at = (sv) => { if (sv >= 0) return SIM.railPos(r0, sv); return [r0.X[0] + t0[0] * sv, r0.Y[0] + t0[1] * sv, 0]; };
    const S = []; for (let sv = HG_S0; sv <= HG_S1 + 0.1; sv += 4) S.push(sv);
    const P = S.map(at), plan = P.map((p) => [p[0], p[1]]), Lt = laterals(plan, false);
    const HW = 41, TOP = 27, len = HG_S1 - HG_S0;
    const clip = { normal: new Vector3(), constant: 0 };            // the roll-up: a plane moving up the ramp
    const tex = shutterTex(len, HG_S1, HG_S, HG_R); tex.anisotropy = maxAniso;
    const faceMat = std({ map: tex, roughness: 0.45, metalness: 0.55, clippingPlanes: [clip] });
    const sideMat = std({ color: 0x1C2027, roughness: 0.5, metalness: 0.5, clippingPlanes: [clip] });
    const top = new GB(), side = new GB();
    const hAt = (i) => Math.max(0, P[i][2]) + TOP;
    for (let i = 0; i < P.length; i++) {
      const [x, y] = P[i], lx = Lt[i][2], ly = Lt[i][3], h = hAt(i), v = (S[i] - HG_S0) / len;
      top.v(WX(x + lx * HW), h, WZ(y + ly * HW), 0, 1, 0, 0, v); top.v(WX(x - lx * HW), h, WZ(y - ly * HW), 0, 1, 0, 1, v);
      if (i) { const k2 = i * 2; top.quad(k2 - 2, k2 - 1, k2 + 1, k2); }
    }
    sweepFaces(side, plan, (i) => boxProf(HW, Math.max(0, P[i][2]) + 2, hAt(i) - 0.2));
    const body = new Group(); scene.add(body);
    body.add(new Mesh(top.geo(), faceMat), new Mesh(side.geo(), sideMat));
    const lamps = HG_S.map((sv, i) => {
      const d = HG_ORDER[i], col = new Color(HALL_LAMP_COL[d]), p = at(sv), q = at(sv + 3);
      const T = new Vector3(q[0] - p[0], (q[2] - p[2]), q[1] - p[1]).normalize(), A = new Vector3(-T.z, 0, T.x).normalize(), N = new Vector3().crossVectors(T, A); if (N.y < 0) N.negate();
      const Z = new Vector3().crossVectors(A, N), m = new Matrix4().makeBasis(A, N, Z).setPosition(WX(p[0]), Math.max(0, p[2]) + TOP + 0.4, WZ(p[1]));
      const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b, dim = 0.165 / lum;          // unlit: dim coloured glass, the same brightness whatever the colour
      const mat = new MeshBasicMaterial({ map: hallIconTex(d), color: col.clone().multiplyScalar(dim), toneMapped: false, clippingPlanes: [clip] });
      const lens = new Mesh(flat(new CircleGeometry(HG_R, 48)), mat); lens.matrixAutoUpdate = false; lens.matrix.copy(m); body.add(lens);
      const glow = new Mesh(flat(new PlaneGeometry(HG_R * 4.6, HG_R * 4.6)), new MeshBasicMaterial({ map: HALO, color: col.clone(), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, clippingPlanes: [clip] }));
      glow.matrixAutoUpdate = false; glow.matrix.copy(m).multiply(new Matrix4().makeTranslation(0, 1, 0)); glow.renderOrder = 6; body.add(glow);
      inv('lamp', p[0], p[1], 'shutter lamp');
      return { d, sv, mat, glow, wx: p[0], wy: p[1], h: Math.max(0, p[2]) + TOP + 0.4, cur: 0, col, dim, lens };
    });
    // the roller housing at the top: it stays when the shutter has rolled up into it
    const hp = at(HG_S1 + 6);
    { const q = at(HG_S1 + 10), a = Math.atan2(q[1] - hp[1], q[0] - hp[0]);
      const hb = new Mesh(new BoxGeometry(14, 12, HW * 2 + 10), [M.gun, M.gun, std({ color: 0x4A525E, metalness: 0.7, roughness: 0.3 }), M.gun, M.gun, M.gun]);
      hb.position.set(WX(hp[0]), Math.max(0, hp[2]) + TOP + 4, WZ(hp[1])); hb.rotation.y = -a; scene.add(hb); }
    // (SHADOWS: its painted shadow only the contact along its foot; the shadow map casts the rest)
    const shadow = new Mesh(flat(new PlaneGeometry(HW * 2 + (SHD.on ? 10 : 40), SHD.on ? 20 : 90)), M.blob.clone()); { const p = at(10), ho = SHD.on ? 0 : 20; shadow.position.set(WX(p[0]) + LX * ho, 0.6, WZ(p[1]) + LY * ho); shadow.rotation.y = -Math.atan2(t0[1], t0[0]) + Math.PI / 2; } scene.add(shadow);
    inv('moving', r0.X[0], r0.Y[0], 'shutter');
    const comets = [0, 1, 2].map(() => [0, 1, 2, 3].map(() => { const m = new Mesh(flat(new PlaneGeometry(1, 1)), glowMat('#FFFFFF', 0)); m.renderOrder = 8; m.visible = false; scene.add(m); return m; }));
    const pA = at(0), pB = at(HG_S1), dir = new Vector3(pB[0] - pA[0], 0, pB[1] - pA[1]).normalize();
    const setCut = (sv) => { const p = at(sv); clip.normal.copy(dir); clip.constant = -(dir.x * WX(p[0]) + dir.z * WZ(p[1])); };
    setCut(HG_S0 - 20);
    // the way-up flasher stands on the housing's end away from the centrifuge (its arm sweeps over the other end)
    const q2 = at(HG_S1 + 10), pl = Math.hypot(q2[0] - hp[0], q2[1] - hp[1]), px = -(q2[1] - hp[1]) / pl, py = (q2[0] - hp[0]) / pl;
    const ends = [1, -1].map((sd) => [hp[0] + px * sd * (HW - 2), hp[1] + py * sd * (HW - 2)]).sort((a, b) => Math.hypot(b[0] - SIM.CF.hx, b[1] - SIM.CF.hy) - Math.hypot(a[0] - SIM.CF.hx, a[1] - SIM.CF.hy));
    return { body, lamps, shadow, comets, setCut, H: TOP, rolled: 0, flash: [ends[0][0], ends[0][1], Math.max(0, hp[2]) + TOP + 10] };
  })();
  // where each hall drill's light sets out from: the simulator's scoop, the middle of the console's screens, the beacons
  // (the hall as a building, 2026-12-01: the simulator's from its capsule, the beacons' from the gallery)
  const DRILL_SRC_H = HPm ? [[SIM.SIMR.X[0], SIM.SIMR.Y[0] - 40], [300, 700], [500, 150]] : [[468, 606], [300, 700], [368, 615]];
  yield 0.273;
  // ============================================================
  // THE ROCKET'S GATES (the grey box, 2026-11-29): a steel block across each way up's mouth, its three drill lamps on its
  // top (red, blue, amber, left to right), each lit as its drill is done; the third sinks it into the floor (GATE_DROP;
  // on the pad it sinks as the rocket lifts off). R3-R5 give each room its own.
  // ============================================================
  // (2026-12-02, the engines as a building: their way up has no door, G.none; the LOX line's fork is its gate. Kept in the
  // list, empty, so the rooms' flashers keep their places)
  const ROCKET_GATES = (SIM.GATES_R || []).map((G, k) => {
    if (G.none) return { k, room: 3 + k, body: null, lamps: [], shadow: null, G, none: true };
    // THE CAPSULE's GO GATE (2026-12-02), the plan's: a steel door across the orbit's mouth between its two posts, its three GO
    // lamps on its top (two passed missions light two, the third as it drops); it drops into the floor when the orbit is go
    if (CAPm && k === 2) {
      const len = Math.hypot(G.b[0] - G.a[0], G.b[1] - G.a[1]), ang = Math.atan2(G.b[1] - G.a[1], G.b[0] - G.a[0]), DL = len - 9;
      const body = new Group(); body.position.set(WX(G.m[0]), 0, WZ(G.m[1])); body.rotation.y = -ang; scene.add(body);
      const door = std({ color: 0x8B969D, roughness: 0.35, metalness: 0.8 });
      body.add(atPos(new Mesh(new RoundedBoxGeometry(DL, 26, 6, 2, 2.2), door), 0, 13, 0));
      body.add(atPos(new Mesh(new RoundedBoxGeometry(DL - 6, 3, 6.6, 2, 1.2), M.gun), 0, 8, 0));
      const lamps = [-11, 0, 11].map((u, j) => {
        const col = new Color('#5FE39A'), mat = std({ color: col.clone().multiplyScalar(0.22), emissive: col, emissiveIntensity: 0.06, roughness: 0.2 });
        const s = new Mesh(new SphereGeometry(3.8, 16, 10), mat); s.position.set(u, 28.2, 0); body.add(s);
        body.add(atPos(new Mesh(new CylinderGeometry(4.2, 4.6, 2, 16), M.chrome), u, 26.4, 0));
        const glow = new Mesh(flat(new PlaneGeometry(30, 30)), glowMat('#5FE39A', 0)); glow.position.set(u, 30, 0); glow.renderOrder = 6; body.add(glow);
        const wx = G.m[0] + Math.cos(ang) * u, wy = G.m[1] + Math.sin(ang) * u; inv('lamp', wx, wy, 'GO lamp');
        return { j, mat, glow, col, cur: 0, wx, wy };
      });
      const ho = SHD.on ? 0 : 16, shadow = new Mesh(flat(new PlaneGeometry(len + (SHD.on ? 8 : 30), SHD.on ? 16 : 46)), M.blob.clone()); shadow.position.set(WX(G.m[0]) + LX * ho, 0.6, WZ(G.m[1]) + LY * ho); shadow.rotation.y = -ang; scene.add(shadow);
      inv('moving', G.m[0], G.m[1], 'GO gate');
      return { k, room: 3 + k, body, lamps, shadow, G, go: true };
    }
    const len = Math.hypot(G.b[0] - G.a[0], G.b[1] - G.a[1]), ang = Math.atan2(G.b[1] - G.a[1], G.b[0] - G.a[0]);
    const body = new Group(); body.position.set(WX(G.m[0]), 0, WZ(G.m[1])); body.rotation.y = -ang; scene.add(body);
    const blk = new Mesh(new BoxGeometry(len + 10, 24, 16), [M.gun, M.gun, std({ color: 0x4A525E, metalness: 0.7, roughness: 0.3 }), M.gun, M.gun, M.gun]); blk.position.y = 12; body.add(blk);
    const lamps = [0, 1, 2].map((d) => {
      const col = new Color(DRILL_COL[d]), lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b, dim = 0.165 / lum, u = (d - 1) * len / 3.1;
      const mat = new MeshBasicMaterial({ color: col.clone().multiplyScalar(dim), toneMapped: false });
      const lens = new Mesh(flat(new CircleGeometry(6.5, 32)), mat); lens.position.set(u, 24.4, 0); body.add(lens);
      const glow = new Mesh(flat(new PlaneGeometry(32, 32)), new MeshBasicMaterial({ map: HALO, color: col.clone(), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false })); glow.position.set(u, 25, 0); glow.renderOrder = 6; body.add(glow);
      const wx = G.m[0] + Math.cos(ang) * u, wy = G.m[1] + Math.sin(ang) * u;
      inv('lamp', wx, wy, 'gate lamp');
      return { d, mat, glow, col, dim, cur: 0, wx, wy };
    });
    const ho = SHD.on ? 0 : 16, shadow = new Mesh(flat(new PlaneGeometry(len + (SHD.on ? 8 : 40), SHD.on ? 18 : 60)), M.blob.clone()); shadow.position.set(WX(G.m[0]) + LX * ho, 0.6, WZ(G.m[1]) + LY * ho); shadow.rotation.y = -ang; scene.add(shadow);
    inv('moving', G.m[0], G.m[1], 'gate');
    return { k, room: 3 + k, body, lamps, shadow, G };
  });
  const BLUE_C = new Color(DRILL.blue), AMBER_C = new Color(DRILL.amber), RED_SCREEN = new Color(DRILL.red), SCR_GREEN = new Color('#5FE39A');

  yield 0.273;
  // ============================================================
  // THE GYM'S GI BULBS, seen: warm bulbs along its walls and under its top slab. Ambient light, no rule.
  // ============================================================
  {
    const P = [];
    if (GPm) {
      // (2026-12-01, the gym as a building: its walls are the balcony and the bay now. The bulbs stand on the balcony's
      // walkway along the right wall, beside the track, and on the bay's top along the left wall, below the vault)
      for (const y of [2160, 2190, 2220, 2250, 2370, 2400, 2430, 2460]) P.push([553, y, GPm.deck]);      // (round the oxygen gauge)
      for (let y = 2446; y <= 2630; y += 26) P.push([47, y, 30]);
    } else {
      for (let y = 2236; y <= 2380; y += 24) P.push([47, y]);
      for (const y of [2614, 2640, 2666]) P.push([47, y]);
      for (let y = 2196; y <= 2364; y += 24) P.push([553, y]);
      for (const x of [222, 246, 354, 378]) P.push([x, 2030]);
      for (const x of [390, 430, 470, 510]) P.push([x, 2118]);                          // over the F I T lanes' guides
    }
    for (const sd of [1, -1]) for (const x of [122, 148, 174]) P.push([sd > 0 ? x : 600 - x, 2830 + (x - 88) * 0.45 + 12]);   // under the sling plastics, on the inlane guides
    const bulb = new InstancedMesh(new SphereGeometry(3, 12, 8), new MeshBasicMaterial({ color: new Color('#FFB467'), toneMapped: false }), P.length);
    const halo = new InstancedMesh(flat(new PlaneGeometry(2, 2)), new MeshBasicMaterial({ map: GLOW, color: new Color('#FFB86A'), transparent: true, opacity: 0.55, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), P.length);
    P.forEach(([x, y, h], i) => { bulb.setMatrixAt(i, new Matrix4().makeTranslation(WX(x), (h || 0) + 7, WZ(y))); halo.setMatrixAt(i, new Matrix4().compose(new Vector3(WX(x), (h || 0) + 7.5, WZ(y)), new Quaternion(), new Vector3(7, 1, 7))); inv('gi', x, y, 'GI bulb (seen)'); });
    halo.renderOrder = 2; scene.add(bulb, halo);
    for (const [x, y, h] of P) put('satin', placed(new CylinderGeometry(3.6, 3.6, 4, 12), x, y, (h || 0) + 2));
  }
  // the tank's, cool: along its walls (under the booth, beside the gauge), over the A I R lanes' guides, under its top
  // slab, and under the sling plastics on the inlane guides (those under the water, seen through it)
  {
    const P = [];
    for (let y = 1296; y <= 1392; y += 24) P.push([29, y]);
    for (let y = 1404; y <= 1476; y += 24) P.push([571, y]);
    for (const x of [240, 280, 320, 360]) P.push([x, 1048]);
    for (const x of [150, 174, 426, 450]) P.push([x, 1030]);
    for (const sd of [1, -1]) for (const x of [122, 148, 174]) P.push([sd > 0 ? x : 600 - x, 1830 + (x - 88) * 0.45 + 12]);
    const bulb = new InstancedMesh(new SphereGeometry(3, 12, 8), new MeshBasicMaterial({ color: new Color('#A8ECFF'), toneMapped: false }), P.length);
    const halo = new InstancedMesh(flat(new PlaneGeometry(2, 2)), new MeshBasicMaterial({ map: GLOW, color: new Color('#8FDDF2'), transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), P.length);
    P.forEach(([x, y], i) => { bulb.setMatrixAt(i, new Matrix4().makeTranslation(WX(x), 7, WZ(y))); halo.setMatrixAt(i, new Matrix4().compose(new Vector3(WX(x), 7.5, WZ(y)), new Quaternion(), new Vector3(7, 1, 7))); inv('gi', x, y, 'GI bulb (seen)'); });
    halo.renderOrder = 2; scene.add(bulb, halo);
    for (const [x, y] of P) put('satin', placed(new CylinderGeometry(3.6, 3.6, 4, 12), x, y, 2));
  }

  // the hall's, a cool steel white as its GI's light is: along its walls (between the canister and the left deflector's
  // hood, over the flags on the right), under its roof either side of the hatch, and under the sling plastics
  {
    const P = [];
    for (let y = 548; y <= 620; y += 24) P.push([47, y]);
    for (let y = 404; y <= 524; y += 24) P.push([553, y]);
    // (the hall as a building, 2026-12-01: the roof's bulbs are on the pump room's roof now, along its edge by the gallery;
    // the gallery's deck is a floor balls roll on, so nothing stands on it but its parts)
    if (HPm) for (const y of [40, 74, 108]) P.push([152, y, HALL_PUMP_H]);
    else for (const x of [96, 130, 410, 444, 478]) P.push([x, 30]);
    for (const sd of [1, -1]) for (const x of [122, 148, 174]) P.push([sd > 0 ? x : 600 - x, 830 + (x - 88) * 0.45 + 12]);
    const bulb = new InstancedMesh(new SphereGeometry(3, 12, 8), new MeshBasicMaterial({ color: new Color('#D2E2FF'), toneMapped: false }), P.length);
    const halo = new InstancedMesh(flat(new PlaneGeometry(2, 2)), new MeshBasicMaterial({ map: GLOW, color: new Color('#AFC8FF'), transparent: true, opacity: 0.5, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), P.length);
    P.forEach(([x, y, h], i) => { bulb.setMatrixAt(i, new Matrix4().makeTranslation(WX(x), (h || 0) + 7, WZ(y))); halo.setMatrixAt(i, new Matrix4().compose(new Vector3(WX(x), (h || 0) + 7.5, WZ(y)), new Quaternion(), new Vector3(7, 1, 7))); inv('gi', x, y, 'GI bulb (seen)'); });
    halo.renderOrder = 2; scene.add(bulb, halo);
    for (const [x, y, h] of P) put('satin', placed(new CylinderGeometry(3.6, 3.6, 4, 12), x, y, (h || 0) + 2));
  }

  yield 0.276;
  // ============================================================
  // THE GYM: the treadmill, the dumbbells, the weight rack, the pennants, the standups
  // ============================================================
  const belts = [];
  for (const B of SIM.BELTS) {
    // head on, the belt's running surface is the face toward the player: rubber with tread slats that move,
    // a chrome roller across each end, a gunmetal frame along both edges on short legs
    const len = B.x1 - B.x0, bt = beltTex(); bt.repeat.set(len / 48, 1); bt.anisotropy = maxAniso;
    const deck = new Mesh(new BoxGeometry(len, 26, 22), [M.gun, M.gun, std({ map: bt, roughness: 0.75, metalness: 0.05 }), M.gun, M.gun, M.gun]);
    deck.position.set(WX((B.x0 + B.x1) / 2), 15, WZ(B.y + 8)); scene.add(deck);
    for (const x of [B.x0, B.x1]) { put('chrome', placed(new CylinderGeometry(11, 11, 28, 20).rotateX(Math.PI / 2), x, B.y + 8, 17)); put('satin', placed(new CylinderGeometry(4, 4, 30, 10).rotateX(Math.PI / 2), x, B.y + 8, 30)); }
    for (const dy of [-15, 15]) put('gun', placed(new BoxGeometry(len + 36, 8, 5), (B.x0 + B.x1) / 2, B.y + 8 + dy, 24));
    for (const x of [B.x0 + 12, B.x1 - 12]) for (const dy of [-15, 15]) put('gun', placed(new BoxGeometry(5, 22, 5), x, B.y + 8 + dy, 11));
    castShadow((c) => c.fillRect(B.x0 - 12, B.y - 6, len + 24, 30), 32, 0.5, null, B.y);
    belts.push({ tex: bt, B });
    inv('moving', (B.x0 + B.x1) / 2, B.y, 'treadmill');
  }
  // pop bumpers (climb's: a lit skirt, a lit body, a chrome ring, a lit cap), each room's own: dumbbells standing on a
  // cast-iron plate in the gym, lifebuoys in the pool, warning beacons in the hall
  // (the engines', R3: the valves are red handwheels on a steel body; their turbopumps are turbines, built below)
  const PLATE = plateTex(), CAPS = [capTex('#E8A22E'), buoyTex(), beaconTex(), valveTex(), capTex('#D9A21E')], BEACON_LENS = beaconLensTex();
  const BSTYLE = [{ skirt: 0xE8941E, side: 0xF0A824, sideE: 0x7A4808, glow: '#FFB070' }, { skirt: 0x2E9FD8, side: 0xF4EFE6, sideE: 0x30506A, glow: '#9FE6FF' }, { skirt: 0xE8B22E, side: 0xC8301E, sideE: 0x6A1008, glow: '#FFB84A' },
    { skirt: 0xD8402E, side: 0xB8C2CE, sideE: 0x30343A, glow: '#FF9A7A' },
    { skirt: 0xE8B22E, side: 0x9AA4B0, sideE: 0x2A3038, glow: '#FFD27A' }];     // 4: the tank's gantry bumpers (2026-11-30)
  // ---- the tank's lifebuoys are rescue rings, not pop bumpers on a floor (2026-11-28). The outer two float on the water:
  // they ride a slow swell and dip when struck, their lower part seen through the water (tinted in the ring's own shader,
  // on a soft line, and the water's surface is drawn down to meet it), and they are drawn after the water so its plane
  // never cuts them. The middle one hangs on a line from the railing, 17 above the water: it never bobs, and swings a
  // little when struck. Each is a red and white ring round an open middle, where its amber lamp is printed. ----
  const RINGTEX = (() => {
    const c = cv(512, 64), g = c.getContext('2d');
    for (let q = 0; q < 8; q++) { g.fillStyle = q % 2 ? '#EFE8DC' : '#C8362A'; g.fillRect(q * 64, 0, 64, 64); }
    // the tube's crown a touch lighter, its underside a touch darker: worn paint, value not line
    const gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(0,0,0,0.18)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 64);
    const t = ctex(c); t.wrapS = RepeatWrapping; t.anisotropy = maxAniso; return t;
  })();
  const RING_H = 13;            // the ring's centre, off the wall: the ball (its centre 15 out) strikes its outer edge
  let ringsAfloat = 0;
  function lifebuoy(x, y, r, i) {
    const float = y > SIM.WATER.y0;                       // its middle in the water: afloat; above it: hung (2026-11-30: they moved)
    const wl = { value: float ? WZ(y - r * 0.42) : 1e6 };   // the waterline on a floating ring: about a third of it above the water
    const mat = std({ map: RINGTEX, emissiveMap: RINGTEX, emissive: new Color(DRILL.amber), emissiveIntensity: 0.06, roughness: 0.38, metalness: 0, transparent: true });
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uWL = wl;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vRW;\nuniform float uWL;')
        .replace('#include <opaque_fragment>', `#include <opaque_fragment>
          float sub = smoothstep(-1.5, 3.5, vRW.z - uWL);
          gl_FragColor.rgb = gl_FragColor.rgb * mix(vec3(1.0), vec3(0.2, 0.46, 0.55), sub) + vec3(0.16, 0.34, 0.38) * exp(-abs(vRW.z - uWL) * 0.7) * 0.6;`);
    };
    const pivot = new Group(); scene.add(pivot);              // the hung ring swings about its hook; a floating one is its own pivot
    const hookY = y - r - 16, g = new Group(); pivot.add(g);
    if (float) { pivot.position.set(WX(x), 0, WZ(y)); }
    else { pivot.position.set(WX(x), 0, WZ(hookY)); g.position.z = y - hookY; }
    const R0 = r * 0.73, TB = r * 0.27;
    const ring = new Mesh(flat(new TorusGeometry(R0, TB, 16, 64)), mat); ring.position.y = RING_H; ring.renderOrder = 7; g.add(ring);
    const glow = new Mesh(flat(new PlaneGeometry(r * 3.4, r * 3.4)), glowMat(DRILL.amber, 0)); glow.position.y = 1; glow.renderOrder = 7; g.add(glow);
    if (float) {
      // its shadow in the water under it: soft, and it rides with the ring
      // (SHADOWS: the shadow map casts it onto the tank's floor; nothing painted)
      if (!SHD.on) { const sh = new Mesh(flat(new PlaneGeometry(r * 2.6, r * 2.6)), M.blob.clone()); sh.material.opacity = 0.45; sh.position.set(LX * RING_H, 0.5, LY * RING_H); g.add(sh); }
    } else {
      // a chrome hook on the railing's mid rail and a rope sling from it to the ring's crown
      const ropeMat = std({ color: 0xCDBE9C, roughness: 0.85, metalness: 0 });
      const hook = new Mesh(flat(new TorusGeometry(3, 1.1, 8, 16)), M.chrome); hook.position.set(0, 3, 0); pivot.add(hook);
      for (const sd of [-1, 1]) {
        const a = sd * 0.42, px = Math.sin(a) * R0, pz = (y - hookY) - Math.cos(a) * R0, rg = new GB();
        tube3(rg, [[x, hookY + 2, 4], [x + px, hookY + pz, RING_H + TB * 0.6]], 1.1, 6, { caps: true });
        const rope = new Mesh(rg.geo(), ropeMat); rope.position.set(-WX(x), 0, -WZ(hookY)); pivot.add(rope);
      }
      castShadow((c) => { c.lineWidth = 2; c.beginPath(); c.moveTo(x, hookY + 2); c.lineTo(x, y - r); c.stroke(); c.beginPath(); c.arc(x, y, R0, 0, Math.PI * 2); c.lineWidth = TB * 1.6; c.stroke(); }, RING_H + 4, 0.45, null, y);
    }
    inv('moving', x, y, float ? 'lifebuoy (afloat)' : 'lifebuoy (hung)');
    return { g, pivot, ring, mat, glow, wl, room: 1, float, wi: float && ringsAfloat < 2 ? ringsAfloat++ : -1, x, y, r, k: i - 3, ph: [0, 2.1, 4.4][i - 3] || 0, cur: 0, isRing: true };
  }
  // each frame: a ring lights amber once struck (all three once their drill is done) and flashes when hit; the floating
  // ones ride a slow swell (1.4 units, 0.32 a second) and dip when struck, the water's
  // surface going with them; the hung one swings a little about its hook when struck, and is otherwise still.
  // Reduced motion: they stay still, the light is kept.
  function ringUpdate(b, i, w, t, fl, rdt) {
    const M = w.g.M && w.g.M[1];
    const on = M && (M.passed[3] >= 0 || (M.run === 3 && M.seen.includes(b.k))) ? 1 : 0;      // (lit when found in the exam)
    b.cur = REDUCED ? on : b.cur + clamp(on - b.cur, -rdt / 0.25, rdt / 0.12);
    b.mat.emissiveIntensity = 0.06 + 0.95 * b.cur + fl * 0.9;
    b.glow.material.opacity = 0.22 * b.cur + fl * 0.3;
    const age = t - w.bumpT[i], hit = age >= 0 && age < 1.5 && !REDUCED;
    if (b.float) {
      const bob = REDUCED ? 0 : 1.4 * Math.sin(clock * Math.PI * 2 * 0.32 + b.ph);
      const dip = hit ? 2.6 * Math.exp(-age / 0.22) * Math.sin(Math.min(1, age / 0.08) * Math.PI / 2) : 0;
      b.pivot.position.z = WZ(b.y) + bob + dip;
      b.pivot.rotation.y = REDUCED ? 0 : 0.035 * Math.sin(clock * Math.PI * 2 * 0.21 + b.ph * 1.7);
      b.wl.value = WZ(b.y - b.r * 0.42) + bob + dip;
      if (b.wi >= 0) { waterRings[b.wi * 4] = WX(b.x); waterRings[b.wi * 4 + 1] = b.wl.value; waterRings[b.wi * 4 + 3] = 1; }
    } else b.pivot.rotation.y = hit ? 0.06 * Math.exp(-age / 0.35) * Math.sin(age * Math.PI * 2 * 1.5) : 0;
    const PP = PFS[1]; PP.pts.set([WX(b.x), WZ(b.y), 80, fl * 1.1 * FX.lampK], b.slot * 4); PP.cols.set([1, 0.69, 0.44], b.slot * 3);
  }
  // THE ENGINES' TURBOPUMPS (R3): a turbine, not a pop bumper (they do not kick): a steel housing ring round a dark well, a
  // fan of blades that spins while the pump does (SIM.pumpOn: a hit spins it PUMP_SPIN s), and a hub. Its edges are value:
  // a light band on the ring's top, the well's shadow.
  function turbine(x, y, r, i) {
    // (rebuilt 2026-11-29: the first was a flat fan in a ring, "very amateurish". Now a cowling with depth: a steel drum
    // flaring to a rolled chrome intake lip with rivets round it, a red band, a dark well inside, and the fan sunk in it,
    // its blades pitched, round a chrome nose cone. Seen from the tilted camera the drum's side and the well both show.)
    const g = new Group(); g.position.set(WX(x), 0, WZ(y)); scene.add(g);
    // (the engines as a building, 2026-12-02: the plan's plinth under each, a hexagon of gunmetal with a bolt at each corner.
    // Low: a ball at the pump (R + r from its centre) clears its 3.2 high edge, 4.5 out from r at the corners)
    if (ENGm) { const hx = Array.from({ length: 6 }, (_, k) => { const a = (30 + k * 60) * Math.PI / 180; return [x + Math.cos(a) * (r + 4.5), y + Math.sin(a) * (r + 4.5)]; });
      const pg = new GB(); filletPrism(pg, hx, 0, 3.2, 1.2); put('gun', pg.geo());
      for (const [bx, by] of hx) put('chrome', placed(new CylinderGeometry(1.6, 1.6, 1.2, 6), x + (bx - x) * 0.9, y + (by - y) * 0.9, 3.6)); }
    const out = [[1.14, 0], [1.14, 4], [1.04, 7], [1.0, 16], [1.03, 24], [1.1, 29], [1.12, 31]].map(([q, h]) => new Vector2(q * r, h));
    g.add(new Mesh(new LatheGeometry(out, 44), M.steel));
    const lip = new Mesh(flat(new TorusGeometry(r * 1.04, 2.6, 10, 44)), M.chrome); lip.position.y = 31; g.add(lip);
    const well = new Mesh(new LatheGeometry([[0.97, 31], [0.94, 26], [0.92, 14]].map(([q, h]) => new Vector2(q * r, h)), 44), std({ color: 0x14181E, roughness: 0.6, metalness: 0.3, side: DoubleSide })); g.add(well);
    g.add(atPos(new Mesh(flat(new CircleGeometry(r * 0.93, 44)), std({ color: 0x0B0E12, roughness: 0.8 })), 0, 14.2, 0));
    const band = new Mesh(new CylinderGeometry(r * 1.015, r * 1.015, 4, 44, 1, true), M.rubberRed || M.rubber); band.position.y = 12; g.add(band);
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, rv = new Mesh(new SphereGeometry(1.5, 8, 6), M.chrome); rv.position.set(Math.cos(a) * r * 1.12, 31.5, Math.sin(a) * r * 1.12); g.add(rv); }
    const fan = new Group(); fan.position.y = 22; g.add(fan);
    // (SHADOWS: its blades keep the room's reflection: mirrored in the cabinet's dark, deep in the well, they read as a black disc)
    const bladeMat = std({ color: 0xD8DEE8, metalness: 0.85, roughness: 0.22, emissive: 0xFF8A4A, emissiveIntensity: 0 }); bladeMat.userData.shKeepEnv = true;
    for (let k = 0; k < 9; k++) { const a = k * Math.PI * 2 / 9, bl = new Mesh(new BoxGeometry(r * 0.62, 1.4, 7), bladeMat); bl.position.set(Math.cos(a) * r * 0.5, 0, Math.sin(a) * r * 0.5); bl.rotation.set(0, -a, 0.55, 'YXZ'); fan.add(bl); }
    fan.add(new Mesh(new LatheGeometry([[0.3, -3], [0.28, 1], [0.18, 5], [0.04, 7.5], [0, 7.6]].map(([q, h]) => new Vector2(q * r, h)), 28), M.chrome));
    const glow = new Mesh(flat(new PlaneGeometry(r * 4.4, r * 4.4)), glowMat('#FF9A5A', 0)); glow.position.y = 0.6; g.add(glow);
    castShadow((c) => { c.beginPath(); c.arc(x, y, r * 1.15, 0, Math.PI * 2); c.fill(); }, 31, 0.55, null, y);
    inv('moving', x, y, 'turbine');
    return { g, fan, bladeMat, glow, room: 3, turbine: true, k: (SIM.PUMPS || []).indexOf(i), spin: 0, beacon: -1, cur: 0 };
  }
  // THE HALL's BEACONS (2026-12-01, the hall as a building: the plan's warning beacons, on the gallery's deck as the tank's
  // gantry bumpers stand on its gantry). A steel foot, a navy skirt, an amber body lit from inside, a navy rim with a chrome
  // ring, and an amber glass dome over its lamp. Every radius inside the physics' (r): the ball meets the rim's edge. Dark
  // glass until struck in its mission, lit amber after; a flash when hit, as every bumper's.
  const HALL_NAVY = HPm ? { dk: M.navyDk, md: M.navyMd, lt: M.navyLt } : null;
  // a part's static pieces, baked where they stand into the room's merged meshes (one draw a material): mesh -> bin
  const bake = (bin, geo, x, y, h, rotY) => put(bin, placed(geo, x, y, h, rotY));
  // a moving part's own static pieces: those sharing a material merged into one mesh (one draw each), in its own frame
  function mergeGroup(g) {
    const by = new Map();
    for (const c of g.children.slice()) if (c.isMesh && !c.isInstancedMesh && c.geometry && !c.material.transparent && !(c.material.blending === AdditiveBlending)) { if (!by.has(c.material)) by.set(c.material, []); by.get(c.material).push(c); }
    for (const [mat, list] of by) { if (list.length < 2) continue;
      const geos = list.map((c) => { c.updateMatrix(); const q = c.geometry.index ? c.geometry : c.geometry.setIndex([...Array(c.geometry.attributes.position.count).keys()]); return q.clone().applyMatrix4(c.matrix); });
      for (const c of list) g.remove(c); g.add(new Mesh(merge(geos), mat)); }
  }
  // THE FUEL TANKS' HELIUM BOTTLES (2026-12-02), the plan's: pressurant bottles on the fuel deck, its pop bumpers. A blue
  // scalloped skirt, a lit body, the chrome ring at a ball's middle (the physics' circle), and on top the bottle itself: a
  // filament-wound sphere on a steel collar, a red valve knob. Their light on the deck rises with the bottles' level.
  const WRAP = (() => { const c = cv(256, 128), g = c.getContext('2d'); g.fillStyle = '#D9DEE2'; g.fillRect(0, 0, 256, 128);
    g.strokeStyle = 'rgba(150,162,172,0.85)'; g.lineWidth = 4; for (let i = -16; i < 32; i++) { g.beginPath(); g.moveTo(i * 12, 0); g.lineTo(i * 12 + 128, 128); g.stroke(); }
    g.strokeStyle = 'rgba(178,190,200,0.8)'; g.lineWidth = 3; for (let i = -16; i < 32; i++) { g.beginPath(); g.moveTo(i * 12, 128); g.lineTo(i * 12 + 128, 0); g.stroke(); }
    const t = ctex(c); t.wrapS = RepeatWrapping; t.anisotropy = maxAniso; return t; })();
  function heliumBottle(x, y, r, i) {
    const D0 = TNKm.deck, g = new Group(); g.position.set(WX(x), D0, WZ(y)); scene.add(g);
    // (2026-12-04, soft corners: the base a lathe, its top edge rolled over (1.2) and drawn in to 27 at its top; the skirt's scallops one
    // smooth wave (no flats and creases between them), its top edge rolled 2.5. Every height of both inside a ball's reach round
    // the physics' circle: it sank 2.2 into the old skirt)
    g.add(new Mesh(new LatheGeometry(roundOpen([[r * 1.22, 0], [27.0, 4.0], [0, 4.0]], 1.5, 6).map(([q, h]) => new Vector2(q, h)), 64), M.iron));
    g.add(atPos(new Mesh(flat(new RingGeometry(r * 0.6, 25.8, 64)), M.steel), 0, 4.02, 0));
    const skirtMat = std({ color: 0x1D6FA6, roughness: 0.18, transparent: true, opacity: 0.9, emissive: new Color(0x1D6FA6).multiplyScalar(0.5), emissiveIntensity: 0.6 });
    { const N = 12, poly = []; for (let k = 0; k < N * 8; k++) { const a = k / (N * 8) * Math.PI * 2, rr = r * (1.04 + 0.06 * (0.5 + 0.5 * Math.cos(a * N))); poly.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
      const sg = new GB(); filletPrism(sg, poly, 4, 8.5, 2.5, { steps: 6 }); const geo = sg.geo(); geo.translate(-WX(x), 0, -WZ(y)); g.add(new Mesh(geo, skirtMat)); }
    const bodyMat = std({ color: 0xE8F6FF, emissive: 0x9FE3FF, emissiveIntensity: 1.0, roughness: 0.25 });
    g.add(new Mesh(new LatheGeometry([[0.64, 6.5], [0.6, 7 + 0.12 * r], [0.57, 7 + 0.4 * r], [0.62, 7 + 0.62 * r], [0.68, 7 + 0.72 * r]].map(([q, h]) => new Vector2(q * r, h)), 36), bodyMat));
    const ring = new Mesh(flat(new TorusGeometry(r * 0.9, Math.max(1.4, r * 0.07), 10, 40)), M.chrome); ring.position.y = R; g.add(ring);
    // the bottle: a steel collar on the body, the wound sphere, its waist band, its valve
    const top = 7 + 0.72 * r;
    g.add(atPos(new Mesh(new LatheGeometry(roundOpen([[r * 0.68, -2], [r * 0.62, 2], [0, 2]], 1.2, 6).map(([q, h]) => new Vector2(q, h)), 48), M.steel), 0, top + 2, 0));
    const capMat = std({ map: WRAP, roughness: 0.34, metalness: 0.25, emissive: 0x9FE3FF, emissiveIntensity: 0.05 });
    const RS = r * 0.74; g.add(atPos(new Mesh(new SphereGeometry(RS, 36, 24), capMat), 0, top + 2 + RS, 0));
    g.add(atPos(new Mesh(flat(new TorusGeometry(RS + 0.2, 1.4, 8, 36)), M.chrome), 0, top + 2 + RS, 0));
    g.add(atPos(new Mesh(new CylinderGeometry(2.6, 2.6, 5, 24), M.chrome), 0, top + 2 + 2 * RS + 2, 0));
    g.add(atPos(new Mesh(new SphereGeometry(3.4, 12, 8), std({ color: 0xC0322B, roughness: 0.4 })), 0, top + 2 + 2 * RS + 5.4, 0));
    const glow = new Mesh(flat(new PlaneGeometry(r * 4.4, r * 4.4)), glowMat('#7FD8FF', 0.3)); glow.position.y = 0.6; g.add(glow);
    tnkDeckSh.push([(c) => { c.beginPath(); c.arc(x, y, r * 1.1, 0, Math.PI * 2); c.fill(); }, top + 2 * RS, 0.5]);
    inv('moving', x, y, 'helium bottle (on the deck)');
    return { g, bodyMat, capMat, skirtMat, glow, room: 4, B: BSTYLE[4], beacon: -1, cur: 0, bottle: true };
  }
  // THE CAPSULE's SCRUBBERS (2026-12-02), the plan's: life-support fans on the bay's deck, its pop bumpers. A cream scalloped
  // skirt, a lit amber body, the chrome ring at a ball's middle (the physics' circle), and on top the fan's cream housing, its
  // dark grille and six steel blades turning inside a chrome rim (faster for a moment when struck)
  // THE CAPSULE's THRUSTERS (2026-12-06, pass 2; the model's cap2Top): three attitude-control quads as pop bumpers on the cabin
  // floor in the top-right corner: a dark teal base, a teal skirt, the chrome kicker ring, a steel cap, four bell nozzles that
  // puff amber when the bumper fires. Inside the bumper's radius r but the ring (r 0.97): what the ball meets is what shows.
  function capThruster(x, y, r, i) {
    const k = r / 18, g = new Group(); g.position.set(WX(x), 0, WZ(y)); scene.add(g);
    g.add(atPos(new Mesh(new CylinderGeometry(20 * k, 21 * k, 4, 40), std({ color: 0x123A41, roughness: 0.45, metalness: 0.3 })), 0, 2, 0));
    const skirtMat = rimShade(std({ color: 0x1F5A63, roughness: 0.38, metalness: 0.3, emissive: 0xFF9A3C, emissiveIntensity: 0 }), 0.45);
    g.add(atPos(new Mesh(new CylinderGeometry(15 * k, 17 * k, 14, 40), skirtMat), 0, 11, 0));
    const ring = atPos(new Mesh(flat(new TorusGeometry(17.5 * k, 1.6, 10, 40)), M.chrome), 0, 9, 0); g.add(ring);
    const capM = new Mesh(new SphereGeometry(11 * k, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), std({ color: 0xC9D3DA, metalness: 0.95, roughness: 0.2 })); capM.scale.set(1, 0.6, 1); g.add(atPos(capM, 0, 18, 0));
    const steel = std({ color: 0x8A949C, metalness: 0.9, roughness: 0.25, side: DoubleSide }), throat = std({ color: 0x1A1D20, roughness: 0.6 }), puffs = [];
    for (let q = 0; q < 4; q++) { const a = q / 4 * Math.PI * 2 + Math.PI / 4, ca = Math.cos(a), sa = Math.sin(a);
      // a bell: narrow at the body, flared outward, open, dark in its throat
      const bell = new CylinderGeometry(4.2 * k, 1.8 * k, 8 * k, 18, 1, true); bell.rotateZ(-Math.PI / 2);
      const m = new Mesh(bell, steel); m.position.set(ca * 13.5 * k, 15, sa * 13.5 * k); m.rotation.y = -a; g.add(m);
      const th = new Mesh(new CircleGeometry(2 * k, 14), throat); th.rotation.y = -a + Math.PI / 2; th.position.set(ca * 11 * k, 15, sa * 11 * k); g.add(th);
      const gl = new Mesh(flat(new PlaneGeometry(22 * k, 22 * k)), glowMat('#FFB347', 0)); gl.position.set(ca * 20 * k, 19.5, sa * 20 * k); gl.renderOrder = 6; gl.visible = false; g.add(gl); puffs.push(gl); }
    castShadow((c) => { c.beginPath(); c.arc(x, y, 20 * k, 0, Math.PI * 2); c.fill(); }, 24, 0.45, null, y);
    inv('moving', x, y, 'thruster');
    return { g, skirtMat, ring, puffs, room: 5, B: BSTYLE[0], beacon: -1, cur: 0, thr: true };
  }
  function capScrubber(x, y, r, i) {
    const D0 = CAPm.deck, g = new Group(); g.position.set(WX(x), D0, WZ(y)); scene.add(g);
    g.add(atPos(new Mesh(new CylinderGeometry(r * 1.1, r * 1.14, 4, 40), [M.iron, M.steel, M.iron]), 0, 2, 0));
    const skirtMat = std({ color: 0xE3DCCB, roughness: 0.3, emissive: new Color(0xFFD27A).multiplyScalar(0.3), emissiveIntensity: 0.4 });
    { const N = 12, poly = []; for (let k = 0; k < N * 6; k++) { const a = k / (N * 6) * Math.PI * 2, rr = r * (1.02 + 0.07 * Math.max(0, Math.cos(a * N))); poly.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
      const sg = new GB(); prism(sg, poly, 4, 8, { smooth: true }); const geo = sg.geo(); geo.translate(-WX(x), 0, -WZ(y)); g.add(new Mesh(geo, skirtMat)); }
    const bodyMat = std({ color: 0xFFF1D6, emissive: 0xFFC46A, emissiveIntensity: 1.0, roughness: 0.25 });
    g.add(new Mesh(new LatheGeometry([[0.64, 6.5], [0.6, 7 + 0.12 * r], [0.57, 7 + 0.4 * r], [0.62, 7 + 0.62 * r], [0.68, 7 + 0.72 * r]].map(([q, h]) => new Vector2(q * r, h)), 36), bodyMat));
    const ring = new Mesh(flat(new TorusGeometry(r * 0.9, Math.max(1.4, r * 0.07), 10, 40)), M.chrome); ring.position.y = R; g.add(ring);
    // the fan's housing: a cream collar, rounded over at its lip, the dark grille inside it, the blades and the hub over the grille
    const top = 7 + 0.72 * r, RH = r * 0.86;
    const cream = std({ color: 0xE6DECB, roughness: 0.42 });
    g.add(new Mesh(new LatheGeometry([[0.7, 0], [1.0, 0], [1.03, 2.5], [1.02, 5.2], [0.96, 6.4], [0.86, 6.8]].map(([q, h]) => new Vector2(q * RH, top + h)), 44), cream));
    const capMat = std({ color: 0x23292E, roughness: 0.45, metalness: 0.55, emissive: 0xFFD27A, emissiveIntensity: 0.05 });
    g.add(atPos(new Mesh(flat(new CircleGeometry(RH * 0.86, 40)), capMat), 0, top + 3.2, 0));
    const fan = new Group(); fan.position.y = top + 3.6; g.add(fan);
    const blade = std({ color: 0xB9C2CA, roughness: 0.3, metalness: 0.85 });
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2, b = new Mesh(new RoundedBoxGeometry(RH * 0.62, 1.2, 4.6, 2, 0.5), blade); b.position.set(Math.cos(a) * RH * 0.38, 0.8, -Math.sin(a) * RH * 0.38); b.rotation.set(0.42, a, 0, 'YXZ'); fan.add(b); }
    fan.add(atPos(new Mesh(new CylinderGeometry(3.6, 4, 3.2, 18), M.chrome), 0, 1.4, 0));
    g.add(atPos(new Mesh(flat(new TorusGeometry(RH * 0.9, 1.3, 8, 40)), M.chrome), 0, top + 6.2, 0));
    const glow = new Mesh(flat(new PlaneGeometry(r * 4.2, r * 4.2)), glowMat('#FFD27A', 0.25)); glow.position.y = 0.6; g.add(glow);
    capDeckSh.push([(c) => { c.beginPath(); c.arc(x, y, r * 1.06, 0, Math.PI * 2); c.fill(); }, top + 7, 0.5]);
    inv('moving', x, y, 'scrubber (on the bay)');
    return { g, bodyMat, capMat, skirtMat, glow, fan, room: 5, B: BSTYLE[0], beacon: -1, cur: 0, scrub: true, spin: 0 };
  }
  function hallBeacon(x, y, r, i) {
    const k = r / 22, g = new Group(), D0 = HPm.deck; g.position.set(WX(x), D0, WZ(y)); scene.add(g);
    bake('gun', new CylinderGeometry(24.5 * k, 25.5 * k, 3, 40), x, y, D0 + 1.5);
    const sk = HALL_NAVY.dk;
    bake('navyDk', new LatheGeometry([[24.5, 3], [23.5, 6], [20, 9.5], [17, 10.2]].map(([q, h]) => new Vector2(q * k, h)), 40), x, y, D0);
    const bodyMat = std({ color: 0x6A4410, emissive: 0xFFB43C, emissiveIntensity: 0.2, roughness: 0.3 });
    g.add(atPos(new Mesh(new CylinderGeometry(16.5 * k, 16.5 * k, 14, 40, 1, true), bodyMat), 0, 17, 0));
    bake('navyLt', new CylinderGeometry(21.5 * k, 21.5 * k, 5, 48), x, y, D0 + 26.5);
    bake('chrome', flat(new TorusGeometry(19.5 * k, 2, 10, 48)), x, y, D0 + 29);
    const capMat = new MeshPhysicalMaterial({ color: 0xE8A040, emissive: 0xFF9A1C, emissiveIntensity: 0.12, transparent: true, opacity: 0.86, roughness: 0.15, clearcoat: 1 });
    const dome = new Mesh(new SphereGeometry(13 * k, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), capMat); dome.position.y = 29; dome.renderOrder = 4; g.add(dome);
    const coreMat = new MeshBasicMaterial({ color: new Color('#FFE6B0').multiplyScalar(0.3), toneMapped: false });
    g.add(atPos(new Mesh(new CylinderGeometry(3, 3, 9, 12), coreMat), 0, 33.5, 0));
    const glow = new Mesh(flat(new PlaneGeometry(r * 4.4, r * 4.4)), glowMat('#FFB84A', 0)); glow.position.y = 0.6; glow.renderOrder = 2; g.add(glow);
    const halo = new Mesh(flat(new PlaneGeometry(r * 3.2, r * 3.2)), glowMat('#FFC66A', 0)); halo.position.y = 43; halo.renderOrder = 6; g.add(halo);
    inv('moving', x, y, 'beacon (on the gallery)');
    return { g, bodyMat, capMat, coreMat, skirtMat: sk, glow, halo, room: 2, B: BSTYLE[2], beacon: (SIM.BEACONS || []).indexOf(i), cur: 0, hallB: true, x, y };
  }
  const bumps = SIM.BUMPERS.map(([x, y, r, room], i) => {
    const gantry = (SIM.GANTRY || []).includes(i), st = gantry ? 4 : room;
    if (room === 2 && HPm && (SIM.BEACONS || []).includes(i)) return hallBeacon(x, y, r, i);
    // (2026-12-01: the tank's lifebuoys are the rescue station's pop bumpers, on the dry floor; the gantry's stand on the gantry)
    if (room === 3 && (SIM.PUMPS || []).includes(i)) return turbine(x, y, r, i);
    if (TNKm && (SIM.TGAUGES || []).includes(i)) return { room: 4, x, y, r, tgauge: SIM.TGAUGES.indexOf(i), B: BSTYLE[4], beacon: -1, cur: 0 };     // (the fuel tanks' gauge bumpers: built with the room, TNKB)
    if (TNKm && (SIM.BOTTLES || []).includes(i)) return heliumBottle(x, y, r, i);
    if (CAPm && (SIM.FANS || []).includes(i)) return capScrubber(x, y, r, i);
    if (CAPm && (SIM.THRUSTERS || []).includes(i)) return capThruster(x, y, r, i);
    const B = BSTYLE[st], g = new Group(); g.position.set(WX(x), gantry && SIM.TP ? SIM.TP.deck : 0, WZ(y)); scene.add(g);
    const baseTop = room === 0 ? std({ map: PLATE, roughness: 0.45, metalness: 0.55 }) : st === 1 ? M.white : M.steel;
    g.add(atPos(new Mesh(new CylinderGeometry(r * 1.2, r * 1.24, 4, 40), [st === 1 ? M.white : M.iron, baseTop, st === 1 ? M.white : M.iron]), 0, 2, 0));
    // MOULDED, as a real pop bumper is (2026-11-29, owner: the pieces looked "like a flat 2d game"): a scalloped skirt of
    // coloured plastic, a waisted white body lit from inside, the chrome ring, and a cap with a rounded lip and a domed
    // edge round its printed top. Seen from the tilted camera every one of them shows.
    const skirtMat = std({ color: B.skirt, roughness: 0.18, transparent: true, opacity: 0.88, emissive: new Color(B.skirt).multiplyScalar(0.4), emissiveIntensity: 0.6 });
    { const N = 12, poly = []; for (let k = 0; k < N * 6; k++) { const a = k / (N * 6) * Math.PI * 2, rr = r * (1.06 + 0.1 * Math.max(0, Math.cos(a * N))); poly.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
      const sg = new GB(); prism(sg, poly, 4, 8.5, { smooth: true }); const geo = sg.geo(); geo.translate(-WX(x), 0, -WZ(y)); g.add(new Mesh(geo, skirtMat)); }
    const bodyMat = std({ color: 0xFFF1DE, emissive: 0xFFC27A, emissiveIntensity: 1.2, roughness: 0.25 });
    const body = new Mesh(new LatheGeometry([[0.64, 6.5], [0.6, 7 + 0.12 * r], [0.57, 7 + 0.4 * r], [0.62, 7 + 0.62 * r], [0.68, 7 + 0.72 * r]].map(([q, h]) => new Vector2(q * r, h)), 36), bodyMat); g.add(body);
    const ring = new Mesh(flat(new TorusGeometry(r * 0.9, Math.max(1.4, r * 0.07), 10, 40)), M.chrome); ring.position.y = R; g.add(ring);
    const capY = 7 + r * 0.7 + 2;
    // (the hall's beacons are its amber drill's lamps: only the lens gives light, and only once the beacon is lit)
    // (2026-12-01, the gym as a building: its dumbbells' caps are cast-iron plates, a raised rim, a chrome hub and the
    // bar's stub; the lit ring under the rim is the plate's own)
    const ironCap = room === 0 && !!GPm;
    const capMat = std({ map: ironCap ? PLATE : CAPS[st], emissiveMap: room === 2 ? BEACON_LENS : ironCap ? PLATE : CAPS[st], emissive: 0xFFFFFF, emissiveIntensity: 0.62, roughness: ironCap ? 0.36 : 0.14, metalness: ironCap ? 0.45 : 0 });
    const sideMat = ironCap ? std({ color: 0x33373E, roughness: 0.36, metalness: 0.7 }) : std({ color: B.side, roughness: 0.16, emissive: B.sideE, emissiveIntensity: 0.5 });
    const R0 = r * 0.86, capTop = capY + 7;
    g.add(new Mesh(new LatheGeometry([[0.62, 0], [0.97, 0], [1.0, 1.2], [1.03, 3], [1.0, 5.2], [0.95, 6.4], [0.86, 7]].map(([q, h]) => new Vector2(q * R0, capY + h)), 40), sideMat));
    const cap = new Mesh(flat(new CircleGeometry(R0 * 0.86, 40)), capMat); cap.position.y = capTop + 0.05; g.add(cap);
    if (ironCap) { g.add(atPos(new Mesh(new CylinderGeometry(6.5, 6.8, 2.4, 24), M.chrome), 0, capTop + 1.2, 0)); g.add(atPos(new Mesh(new CylinderGeometry(3, 3, 8, 16), M.chrome), 0, capTop + 6, 0)); g.add(atPos(new Mesh(new SphereGeometry(3, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome), 0, capTop + 10, 0)); }
    const glow = new Mesh(flat(new PlaneGeometry(r * 4.4, r * 4.4)), glowMat(B.glow, 0.3)); glow.position.y = 0.6; g.add(glow);
    castShadow((c) => { c.beginPath(); c.arc(x, y, r * 1.1, 0, Math.PI * 2); c.fill(); }, capTop, 0.5, null, y);
    inv('moving', x, y, gantry ? 'gantry bumper' : 'pop bumper');
    return { g, bodyMat, capMat, skirtMat, glow, room, B, beacon: room === 2 ? (SIM.BEACONS || []).indexOf(i) : -1, cur: 0, gantry };
  });

  yield 0.288;
  // ============================================================
  // TARGETS: the weights and the pennants (drop banks), and the standups
  // ============================================================
  const DROP_COL = { weight: '#C8342A', umbilical: '#3E8CFF', throttle: '#C4CAD4', frame: '#E8A21E', warn: '#E0402E' };     // a drop blade's plastic (faceTex's own)
  const FACES = { weight: faceTex('weight'), screen: faceTex('screen'), suit: faceTex('suit'), hatch: faceTex('hatch'), pennant: faceTex('pennant'), mark: faceTex('mark'), markB: faceTex('markB'), backstroke: faceTex('backstroke'), flag: faceTex('flag'),
    umbilical: faceTex('umbilical'), throttle: faceTex('throttle'), vent: faceTex('vent'), gauge: dialTex(), frame: faceTex('frame'), warn: faceTex('warn') };
  const frame3 = (T) => { let a = Math.atan2(T[3], T[2]); const zx = -Math.sin(a), zz = Math.cos(a); if (zx * T[5] + zz * T[6] < 0) a += Math.PI; return -a; };
  const drops = SIM.DROPS.map((T, i) => {
    const [x, y, , , half] = T, kind = i < 3 ? 'weight' : ['pennant', 'pennant', 'backstroke', 'flag', 'umbilical', 'umbilical', 'throttle', 'frame', null, 'warn'][SIM.BANKS.findIndex((b) => b.ids.indexOf(i) >= 0)];
    const dz = (SIM.BACKSTROKE || []).includes(T) && SIM.TP ? SIM.TP.deck : 0;      // (the tank's tool bank: on its gantry)
    const g = new Group(); g.position.set(WX(x), dz, WZ(y)); g.rotation.y = frame3(T); scene.add(g);
    const body = new Group(); g.add(body);
    let depth = 34;
    // the slot it drops into, which stays when it is down: a dark well in a steel frame, a chrome lip on the ball's side
    // (merged into the room's static meshes: they never move)
    const slot = (len, th) => { const a = frame3(T); put('gun', placed(new RoundedBoxGeometry(len + 6, 1.2, th + 6, 1, 0.6), x, y, dz + 0.6, a)); put('dark', placed(new BoxGeometry(len + 1, 0.6, th + 1), x, y, dz + 1.3, a));
      put('satin', placed(new RoundedBoxGeometry(len + 6, 2.2, 2.2, 1, 0.9).translate(0, 0, th / 2 + 4.2), x, y, dz + 1.1, a)); };
    // THE CAPSULE's RADIO SWITCHES (2026-12-02), the plan's: four blue toggles set into the life support bay's face, each square
    // to the face, struck from the floor. Its plate is set into the face (a dark panel, a cream label strip, the switch's lamp:
    // lit once it is down); the toggle (what drops) is a blue body from the face to the physics' line, its chrome lever up and
    // out over a ball's top. Down, it sinks into the floor (a dark slot at the face's foot)
    if (CAPm && (SIM.RADIO || []).includes(T)) {
      const len = half * 2, th = 7, blue = std({ color: 0x2F7FE6, roughness: 0.28, metalness: 0.1 }), blueDk = std({ color: 0x1D4F94, roughness: 0.34 });
      g.add(atPos(new Mesh(new RoundedBoxGeometry(len + 6, 40, 0.8, 2, 0.35), std({ color: 0x122A33, roughness: 0.42, metalness: 0.35 })), 0, 22, -6.2));
      g.add(atPos(new Mesh(new RoundedBoxGeometry(len - 2, 5, 0.6, 2, 0.25), std({ color: 0xE9E2CF, roughness: 0.5 })), 0, 38, -5.6));
      const lamp = std({ color: 0x0E2A4A, emissive: new Color('#46B7FF'), emissiveIntensity: 0.06, roughness: 0.2 });
      const ld = new Mesh(new SphereGeometry(3.2, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), lamp); ld.scale.z = 0.5; ld.position.set(0, 31, -5.6); g.add(ld);
      for (const [u, v] of [[-len / 2 - 0.5, 4], [len / 2 + 0.5, 4], [-len / 2 - 0.5, 39], [len / 2 + 0.5, 39]]) g.add(atPos(new Mesh(new CylinderGeometry(1.1, 1.1, 0.5, 8).rotateX(Math.PI / 2), M.chrome), u, v, -5.6));
      // (its body inside the physics' target: from the face to the line, 8 either side of its middle, so a ball against the face
      // beside it never meets its ends)
      body.add(atPos(new Mesh(new RoundedBoxGeometry(len - 8, 24, 6, 2, 2.2), [blueDk, blueDk, blue, blueDk, blue, blueDk]), 0, 13, -3));
      body.add(atPos(new Mesh(new CylinderGeometry(2.6, 2.6, len - 12, 14).rotateZ(Math.PI / 2), blue), 0, 25, -3));
      { const a = new Vector3(0, 25.5, -1.5), b = new Vector3(0, 33, 5), m = new Mesh(new CylinderGeometry(1.5, 1.5, a.distanceTo(b), 10), M.chrome); m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), b.clone().sub(a).normalize()); body.add(m); }
      body.add(atPos(new Mesh(new SphereGeometry(3.4, 14, 10), M.chrome), 0, 33, 5));
      slot(len, th);
      castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-half, -4, half * 2, 8); c.restore(); }, 26, 0.45, null, y);
      inv('moving', x, y, 'radio switch');
      return { g, body, p: 1, depth, kind: 'radio', faceMat: null, base: 0, radioLamp: lamp, radio: (SIM.RADIO || []).indexOf(T) };
    }
    // (trio-div: the hall's warning lights, on the pump room's face, the same moulded blade: red, a warning triangle on its face)
    if (kind === 'weight' || kind === 'umbilical' || kind === 'throttle' || kind === 'frame' || kind === 'warn') {
      // MOULDED (2026-11-30): a plastic blade with every edge rounded (the rounding catches the light along its top and
      // down its corners), its printed top toward the player, its face to the ball in the plastic's own colour, the sides a
      // shade darker. It was an iron box with a picture on top: a flat strip.
      // (2026-12-05: 9.6 thick, from 11: its face stood 0.5 in front of the physics' line (the drop's bar, rad 5), in the ball
      // that rolls up against it)
      const len = half * 2 + 8, th = 9.6, col = new Color(DROP_COL[kind]);
      const faceMat = std({ map: FACES[kind], roughness: 0.3, metalness: 0.15, emissive: 0xFFFFFF, emissiveMap: FACES[kind], emissiveIntensity: 0.1 });
      const front = std({ color: col, roughness: 0.28 }), side = std({ color: col.clone().multiplyScalar(0.5), roughness: 0.36 });
      body.add(atPos(new Mesh(new RoundedBoxGeometry(len, 30, th, 2, 3.2), [side, side, faceMat, side, front, side]), 0, 16, 0));
      slot(len, th);
      Object.assign(body.userData, { faceMat });
    } else {
      // a training pennant, made to be read head on: a slim red target under a rod, and the pennant's
      // cloth flying from the rod parallel to the wall, over the ball's head (the ball passes under it)
      // (2026-12-01, the gym's on the wall bars' bay: blue flags on white posts)
      const gymPen = kind === 'pennant' && !!GPm;
      const len = half * 2 + 4, top = std({ color: gymPen ? 0xEDE8DE : kind === 'backstroke' ? 0x1E5AA0 : kind === 'flag' ? 0xC28A1E : 0x2A5FC8, roughness: 0.3, emissive: gymPen ? 0x14120E : kind === 'pennant' ? 0x061430 : 0x300806 });
      const tside = std({ color: top.color.clone().multiplyScalar(0.5), roughness: 0.36 });
      body.add(atPos(new Mesh(new RoundedBoxGeometry(len, 30, 9, 2, 3), [tside, tside, top, tside, top, tside]), 0, 15, 0));
      slot(len, 9);
      const faceMat = std({ map: FACES[kind], roughness: 0.3, emissive: 0xFFFFFF, emissiveMap: FACES[kind], emissiveIntensity: 0.14, side: DoubleSide });
      const L2 = 14, cloth = [[-L2, 0], [L2, 0], [L2, 40], [0, 27], [-L2, 40]].map(([u, v]) => [u + 300, v + 1500]);
      const pt = new GB(), ps = new GB(); prism(pt, cloth, 34, 36.4, { uvBox: [300 - L2, 1500, 2 * L2, 40], sideGB: ps });
      body.add(new Mesh(pt.geo(), faceMat), new Mesh(ps.geo(), std({ color: kind === 'backstroke' ? 0x123A6A : kind === 'flag' ? 0x7A560E : 0x14306A, roughness: 0.4 })));
      Object.assign(body.userData, { faceMat });
      body.add(atPos(new Mesh(new CylinderGeometry(1.5, 1.5, 2 * L2 + 4, 10).rotateZ(Math.PI / 2), M.chrome), 0, 37.4, 0));
      body.add(atPos(new Mesh(new SphereGeometry(4.6, 14, 10), std({ color: 0xE8B22E, roughness: 0.2, metalness: 0.4 })), -L2 - 3.5, 37.4, 0));
      depth = 50;
    }
    castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-half - 6, -5, half * 2 + 12, 10); c.restore(); }, 0.5, 0.65, null, y);
    inv('moving', x, y, kind === 'weight' ? 'drop target' : 'flag');
    return { g, body, p: 1, depth, kind, faceMat: body.userData.faceMat, base: body.userData.faceMat ? body.userData.faceMat.emissiveIntensity : 0 };
  });
  // THE HALL's SCREENS (2026-12-01, the hall as a building): four tall consoles set into the gallery's lip, from the floor to
  // above the deck, square to the hub, their radar faces looking down at the centrifuge. Each is exactly the physics'
  // target (its half-length and rad, either side of the face's line), so the face and the railing run on from its ends.
  // The face is a radar on dark glass: dim green, Power failure's red one breathing red; a soft pulse when struck.
  const RADAR = HPm ? (() => {
    const n = 256, c = cv(n, n), g = c.getContext('2d');
    const bg = g.createRadialGradient(118, 112, 6, 128, 128, 150); bg.addColorStop(0, '#2A2A2A'); bg.addColorStop(1, '#060606'); g.fillStyle = bg; g.fillRect(0, 0, n, n);
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 5; for (const r of [36, 72, 108]) { g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke(); }
    g.lineWidth = 4; g.beginPath(); g.moveTo(14, 128); g.lineTo(242, 128); g.moveTo(128, 14); g.lineTo(128, 242); g.stroke();
    const sw = g.createRadialGradient(128, 128, 0, 128, 128, 112); sw.addColorStop(0, 'rgba(255,255,255,0.9)'); sw.addColorStop(1, 'rgba(255,255,255,0.25)');
    g.fillStyle = sw; g.beginPath(); g.moveTo(128, 128); g.arc(128, 128, 112, -0.95, -0.55); g.closePath(); g.fill();
    g.fillStyle = '#FFFFFF'; for (const [a, rr] of [[-0.75, 80], [2.2, 52], [3.9, 94]]) { g.beginPath(); g.arc(128 + Math.cos(a) * rr, 128 + Math.sin(a) * rr, 7, 0, Math.PI * 2); g.fill(); }
    const t = ctex(c); t.anisotropy = maxAniso; return t;
  })() : null;
  function hallConsole(T, si) {
    const [x, y, , , half, , , , rad] = T, Hc = HPm.deck + 26, wd = half * 2 + rad * 2, dp = rad * 2;
    const ry = Math.atan2(WX(SIM.CF.hx) - WX(x), WZ(SIM.CF.hy) - WZ(y)), g = new Group(); g.position.set(WX(x), 0, WZ(y)); g.rotation.y = ry; scene.add(g);
    bake('navyDk', new RoundedBoxGeometry(wd, Hc - 1, dp, 2, 1.6), x, y, (Hc + 1) / 2, ry);
    // its cap, a lighter moulding over the top; the radar's glass, a lamp bar over the deck
    bake('navyLt', new RoundedBoxGeometry(wd + 1, 3, dp + 1, 2, 1.2), x, y, Hc + 0.5, ry);
    const faceMat = std({ map: RADAR, color: new Color('#2E8F5A').multiplyScalar(0.3), emissive: new Color('#5FE39A'), emissiveMap: RADAR, emissiveIntensity: 0.35, roughness: 0.12, metalness: 0.1 });
    const face = new Mesh(new PlaneGeometry(wd - 8, wd - 8), faceMat); face.position.set(0, 27, dp / 2 + 0.06); g.add(face);
    const barMat = new MeshBasicMaterial({ color: new Color('#FFB43C').multiplyScalar(0.4), toneMapped: false });
    const bar = new Mesh(new PlaneGeometry(wd - 10, 3.2), barMat); bar.position.set(0, Hc - 6, dp / 2 + 0.06); g.add(bar);
    const glow = new Mesh(flat(new PlaneGeometry(70, 56)), glowMat('#5FE39A', 0)); glow.position.set(0, 0.8, dp / 2 + 22); glow.renderOrder = 2; g.add(glow);
    castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-wd / 2, -dp / 2, wd, dp); c.restore(); }, Hc, 0.45, null, y);
    inv('moving', x, y, 'screen console');
    return { faceMat, barMat, base: 0.35, gain: 1.2, screen: si - 2, glow, x, y, cur: 0, console: true };
  }
  // the fuel tanks' leak targets' face (option B): the valve's wheel in a ring, LEAK under it, lit cyan from behind (a leak to find)
  const LEAK_ICON = TNKm && (SIM.LEAKS || []).length ? (() => { const c = cv(128, 160), g = c.getContext('2d'); const bg = g.createLinearGradient(0, 0, 0, 160); bg.addColorStop(0, '#0E3346'); bg.addColorStop(1, '#071C28'); g.fillStyle = bg; g.fillRect(0, 0, 128, 160);
    g.shadowColor = '#7FE6FF'; g.shadowBlur = 14; g.strokeStyle = '#BFF4FF'; g.lineWidth = 8; g.beginPath(); g.arc(64, 72, 34, 0, 7); g.stroke();
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; g.beginPath(); g.moveTo(64, 72); g.lineTo(64 + Math.cos(a) * 34, 72 + Math.sin(a) * 34); g.stroke(); }
    g.beginPath(); g.arc(64, 72, 8, 0, 7); g.fillStyle = '#BFF4FF'; g.fill(); g.shadowBlur = 0; g.fillStyle = '#9FDFF2'; g.font = 'bold 22px Helvetica, Arial'; g.textAlign = 'center'; g.fillText('LEAK', 64, 142); const t = ctex(c); t.anisotropy = maxAniso; return t; })() : null;
  yield 0.315;
  const stands = SIM.STANDS.map((T, si) => {
    const [x, y, , , half, , , kind, rad] = T;
    // (off the table: the fuel tanks' grey-box drill standups since 2026-12-02, their places kept)
    if (x < 0 || x > 600) return { faceMat: { emissiveIntensity: 0, color: new Color() }, base: 0, gain: 0 };
    if (kind === 'screen' && HPm) return hallConsole(T, si);
    // THE FUEL TANKS' SEPARATION BOLTS (2026-12-02): set into the deck's face, struck from the floor. A dark plate on the face
    // (within the face's 3), the bolt's hex head and its red lens inside the physics' target (its bar, 3 out from the face and
    // rad 4 thick: 7 out at most), a ball's height up the face; the lens lit while it is the lit bolt, steady once struck this round
    // (the fuel tanks' leak targets, option B: built with the room on their bank, TNKB; lit by g.F.leak)
    if (TNKm && kind === 'leak') return { faceMat: std({ color: 0x1A4A60, map: LEAK_ICON, emissive: 0xFFFFFF, emissiveMap: LEAK_ICON, emissiveIntensity: 0.22, roughness: 0.25 }), base: 0.22, gain: 0.9, leak: (SIM.LEAKS || []).indexOf(si), glow: null };
    if (TNKm && kind === 'bolt') {
      const [, , , , , nx, ny] = T, g = new Group(); g.name = 'bolt' + (SIM.BOLTS || []).indexOf(si); g.position.set(WX(x - nx * 3), 0, WZ(y - ny * 3)); g.rotation.y = Math.atan2(nx, ny); scene.add(g);
      g.add(atPos(new Mesh(new RoundedBoxGeometry(34, 30, 0.6, 2, 0.25), std({ color: 0x1A2430, roughness: 0.45, metalness: 0.5 })), 0, 22, 3.0));
      for (const [u, v] of [[-13, 10], [13, 10], [-13, 34], [13, 34]]) g.add(atPos(new Mesh(new CylinderGeometry(1.6, 1.6, 0.6, 10).rotateX(Math.PI / 2), M.chrome), u, v, 3.4));
      // (its hex head's six corners rounded 2.5 and its face's edge rolled 0.8, 2026-12-04)
      { const hb = new GB(); filletPrism(hb, roundPoly(Array.from({ length: 6 }, (_, k) => [300 + 9.6 * Math.sin(k * Math.PI / 3), 1500 + 9.6 * Math.cos(k * Math.PI / 3)]), 2.5, 6), -1.2, 1.2, 0.8, { steps: 4 });
        g.add(atPos(new Mesh(hb.geo().rotateX(Math.PI / 2), M.steel), 0, 22, 4.5)); }
      const lens = std({ color: 0x7A1610, emissive: new Color('#FF3B2E'), emissiveIntensity: 0.1, roughness: 0.18 });
      const d = new Mesh(new SphereGeometry(7.2, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2), lens); d.scale.z = 0.18; d.position.set(0, 22, 5.6); g.add(d);
      castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-15, -3, 30, 6); c.restore(); }, 30, 0.3, null, y);
      inv('moving', x, y, 'separation bolt');
      return { faceMat: lens, base: 0.1, gain: 1.6, bolt: (SIM.BOLTS || []).indexOf(si) };
    }
    // THE CAPSULE's STAR TRACKERS (2026-12-05, the design pass's round 2, "the stars are getting lost"; until then a red drum):
    // a faceted star of lit glass held in two gimbal rings, brass and steel, on a slim column standing on the window's glass,
    // a glass bubble round the star, its light on the glass round its foot. Everything a ball can reach is inside the physics'
    // target (CP.starR, 15, struck from any side): the model's rings (19 and 15.5 round) stood 4 out from it, so they are
    // drawn 14.7 and 12.4 round here, the star 11 (the model's 13.5) inside them. A ball against the target never reaches them.
    if (CAPm && kind === 'star') {
      // (pass 5: it stands in the open dip, on its floor: all of it lowered by the dip's depth at its middle (SIM.DIP), its foot
      // run down into the floor by the floor's fall across it, its light on the floor laid on the dip's floor)
      const DPs = SIM.DIP, ly5 = y - SIM.ROOMS[5].y0, dz = DPs ? DPs.depth(x, ly5) : 0, fall = DPs ? Math.hypot(DPs.depth(x + 1, ly5) - DPs.depth(x - 1, ly5), DPs.depth(x, ly5 + 1) - DPs.depth(x, ly5 - 1)) / 2 * 9.4 + 0.3 : 0;
      const k = (SIM.STARS || []).indexOf(si), g = new Group(), HC = 22; g.position.set(WX(x), -dz, WZ(y)); scene.add(g);
      const brass = std({ color: 0xD9A441, metalness: 0.9, roughness: 0.24 }), steel = std({ color: 0xC9D3DA, metalness: 1, roughness: 0.16 });
      // the foot on the glass, the column up to the gimbal
      g.add(atPos(new Mesh(new CylinderGeometry(8.6, 9.4, 1.8 + fall, 32), steel), 0, 0.9 - fall / 2, 0));
      g.add(atPos(new Mesh(new CylinderGeometry(4.2, 6.2, 3.2, 24), std({ color: 0x0E2C31, metalness: 0.5, roughness: 0.4 })), 0, 3.4, 0));
      g.add(atPos(new Mesh(new CylinderGeometry(2.2, 2.9, 12, 16), steel), 0, 11, 0));
      // the gimbal: the brass ring tilted, the steel one crossing it, brass pivots where the brass ring is held
      const ga = new Mesh(new TorusGeometry(13.2, 1.5, 12, 72), brass); ga.position.y = HC; ga.rotation.set(Math.PI / 2 - 0.55, 0.35, 0); g.add(ga);
      const gb = new Mesh(new TorusGeometry(11.2, 1.25, 12, 64), steel); gb.position.y = HC; gb.rotation.set(Math.PI / 2 + 0.5, -0.6, 0.4); g.add(gb);
      for (const sd of [1, -1]) g.add(atPos(new Mesh(new SphereGeometry(1.8, 12, 8), brass), sd * 13.2 * Math.cos(0.35), HC, -sd * 13.2 * Math.sin(0.35)));
      // the star: faceted glass lit from inside (dimly while it is not the lit star, so all three read), its bubble
      const capMat = std({ color: 0x7A1A12, emissive: new Color('#FF6A4A'), emissiveIntensity: 0.3, roughness: 0.12, metalness: 0.1 });
      const sg = new GB(); filletPrism(sg, starPoly(x, y, 11, 4.8), HC - 3.2, HC + 3.2, 1.7, { dome: 0.45 }); { const sm = new Mesh(sg.geo(), capMat); sm.position.y = -dz; scene.add(sm); }
      const shell = new Mesh(new SphereGeometry(8.6, 24, 16), new MeshPhysicalMaterial({ color: 0xFFE2D6, transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, depthWrite: false })); shell.position.y = HC; g.add(shell);
      let glow; if (DPs) { const gg = new GB(), N = 24, V = [], hs = 48; for (let j = 0; j <= N; j++) { const row = []; for (let i = 0; i <= N; i++) { const px = x - hs + 2 * hs * i / N, py = y - hs + 2 * hs * j / N; row.push(gg.v(WX(px), -DPs.depth(px, py - SIM.ROOMS[5].y0) + 0.9, WZ(py), 0, 1, 0, i / N, 1 - j / N)); } V.push(row); }
        for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) gg.quad(V[j - 1][i - 1], V[j - 1][i], V[j][i], V[j][i - 1]); glow = new Mesh(gg.geo(), glowMat('#FF6A4A', 0)); }
      else { glow = new Mesh(flat(new PlaneGeometry(96, 96)), glowMat('#FF6A4A', 0)); glow.position.set(WX(x), 0.9, WZ(y)); }
      glow.renderOrder = 9; scene.add(glow);
      castShadow((c) => { c.beginPath(); c.arc(x, y, 13, 0, Math.PI * 2); c.fill(); }, HC + 6, 0.35, null, y);
      inv('moving', x, y, 'star tracker');
      return { faceMat: capMat, base: 0.3, gain: 1.6, star: k, glow };
    }
    // the hanging suit's body is a target in the world (the suit drill counts a hit anywhere on it) but nothing to build:
    // the suit is the painting's own
    if (kind === 'suitBody' || kind === 'gone' || kind === 'suit') return { faceMat: { emissiveIntensity: 0, color: new Color() }, base: 0, gain: 0 };      // (the suit: built with the tank, below)
    // THE VAULTING BOX's PADDED NOSE (the gym, 2026-12-01): a curved leather pad on the box's nose, out to the physics'
    // target (a bar `half` either side of its centre, `rad` thick), its lamp a strip along the pad's crown. (The box: below.)
    // (2026-12-07: the target turned onto the nose's lower right, where the right flipper's banks strike it, so the pad is
    // built in the target's own frame: v out along its face (fx, fy), u along its bar, turned the way the old one ran (so the
    // outline winds as it did). Its back follows the box's nose 3 inside it; its front and its round ends are the physics' bar
    // exactly, so a ball meets leather where it bounces.
    // Seen from the game's camera the climbing ramp stands in front of the pad's upper half: its lamp runs 0.9 of the bar
    // either side (0.7 until then), out to where the pad shows, so more of it is seen lit when the vault is the next shot.)
    if (kind === 'vault' && GPm) {
      const V = GPm.vault, nx = T[5], ny = T[6], tx = ny, ty = -nx, ax = V.ax - 3, by = V.by - 3, cx = V.cx, cy = G1(V.cy), poly = [];
      const P = (u, v) => [x + tx * u + nx * v, y + ty * u + ny * v];
      // where the line at u, out along the face, crosses the nose 3 inside it (the outer crossing)
      const back = (u) => { const px = (x + tx * u - cx) / ax, py = (y + ty * u - cy) / by, qx = nx / ax, qy = ny / by;
        const A = qx * qx + qy * qy, B = 2 * (px * qx + py * qy), C = px * px + py * py - 1, D = Math.max(0, B * B - 4 * A * C); return (-B + Math.sqrt(D)) / (2 * A); };
      // (its ends: the bar's round end, and from it a straight run tangent to it back into the nose, so nothing of the pad stands
      // outside the bar where a ball can reach: the old square back corner stood up to 1.5 out of it there, and balls touched it)
      const vb = [half, -half].map((u) => Math.min(-rad - 0.5, back(u))), al = vb.map((v) => Math.acos(rad / -v));
      for (let k = 0; k <= 12; k++) { const u = half - 2 * half * k / 12; poly.push(P(u, Math.min(0, back(u)))); }
      for (let k = 0; k <= 8; k++) { const a = Math.PI / 2 + al[1] + (Math.PI - al[1]) * k / 8; poly.push(P(-half + Math.cos(a) * rad, -Math.sin(a) * rad)); }
      for (let k = 0; k <= 8; k++) { const a = Math.PI / 2 - (Math.PI - al[0]) * k / 8; poly.push(P(half + Math.cos(a) * rad, Math.sin(a) * rad)); }
      const lea = std({ color: 0x7E4A2C, roughness: 0.62 }), pg = new GB(); filletPrism(pg, poly, 3, 30, 4, { dome: 0.4 }); scene.add(new Mesh(pg.geo(), lea));
      // its seams: a darker band round its foot (value, not a line)
      { const sg = new GB(); prism(sg, grow(poly, 0.6), 0, 4, {}); scene.add(new Mesh(sg.geo(), std({ color: 0x4A2A18, roughness: 0.7 }))); }
      const faceMat = std({ color: 0x6A3A14, emissive: new Color('#FF9A3C'), emissiveIntensity: 0.15, roughness: 0.3 });
      { const lg = new GB(), L2 = []; for (let k = 0; k <= 10; k++) L2.push(P(-half * 0.9 + half * 1.8 * k / 10, 0.5)); filletPrism(lg, grow(L2.concat(L2.slice().reverse().map(([a, b]) => [a - nx * 4, b - ny * 4])), 0), 29.4, 31, 0.8); scene.add(new Mesh(lg.geo(), faceMat)); }
      castShadow((c) => { c.beginPath(); poly.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, 30, 0.5, null, y);
      inv('moving', x, y, 'vault pad');
      return { faceMat, base: 0.15, gain: 1.1, vault: true };
    }
    // the rocket's grey-box drills: a standup in its drill's colour, dim glass until the drill is done, then lit
    if (kind === 'check') {
      const Q = SIM.RCHECKS.find((q) => q.id === si), col = new Color(DRILL_COL[Q.d]);
      const g = new Group(); g.position.set(WX(x), 0, WZ(y)); g.rotation.y = frame3(T); scene.add(g);
      const faceMat = std({ color: col.clone().multiplyScalar(0.35), emissive: col, emissiveIntensity: 0.12, roughness: 0.2 });
      // (2026-11-30) a moulded target: every edge rounded, its coloured glass on top and on its face to the ball, on a
      // steel switch body and foot behind it
      const face = new Mesh(new RoundedBoxGeometry(half * 2 + 8, 22, 12, 2, 3.4), [M.gun, M.gun, faceMat, M.gun, faceMat, M.gun]); face.position.set(0, 14, 0); g.add(face);
      g.add(atPos(new Mesh(new RoundedBoxGeometry(14, 10, 12, 2, 2), M.satin), 0, 5, -12));
      g.add(atPos(new Mesh(new RoundedBoxGeometry(half * 2 + 14, 2.2, 30, 2, 1), M.gun), 0, 1.1, -6));
      castShadow((c) => { c.save(); c.translate(x, y); c.fillRect(-half - 6, -8, half * 2 + 12, 16); c.restore(); }, 24, 0.4, null, y);
      inv('moving', x, y, 'standup');
      return { faceMat, base: 0.12, gain: 0.9, check: Q };
    }
    // THE ENGINES' (R3): a gauge is a round dial on a short steel post, its face toward the player (lit once its gauge is
    // lit, AMBER); a vent a grille plate (lit while it is lit: air)
    // (the engines as a building, 2026-12-02) A GAUGE on a copper stand-pipe, its dial raised and tilted to face the player
    // (the plan's): the pipe inside the physics' target (a bar half 14 either side, rad 4), the dial high enough (its lowest
    // edge 32) that where it leans out past the target it passes over a ball's top. THE LEFT VENT's grille on the left vent
    // stack's face, square to it: a navy housing exactly the physics' target (its bar and rad), four louvres over green glass
    if (ENGm && kind === 'gauge') {
      // (2026-12-02, the owner: "are the fuel gauges supposed to be 3d and raised above the surface? Right now the ball travels
      // over the one on the right." A GAUGE is a solid drum now, the physics' (EP.gaugeR), from the floor to above a ball's top,
      // a copper band round its foot and a collar at its head; on it the dial, 22 across its face and tilted 24 degrees, square
      // to the camera. Its lowest edge stays over a ball pressed against the drum: nothing of it is where a ball can be)
      const faceMat = std({ map: FACES.gauge, roughness: 0.3, emissive: 0xFFFFFF, emissiveMap: FACES.gauge, emissiveIntensity: 0.08 });
      const cu = std({ color: 0xB8733B, roughness: 0.3, metalness: 0.8 }), RB = SIM.EP.gaugeR || 16, DH = 42, TILT = 66 * Math.PI / 180, DR = 22;
      put('gun', placed(new CylinderGeometry(RB - 0.4, RB, DH - 8, 40), x, y, (DH - 8) / 2));
      const g = new Group(); g.position.set(WX(x), 0, WZ(y)); scene.add(g);
      g.add(atPos(new Mesh(new CylinderGeometry(RB + 0.7, RB + 0.9, 3.2, 40), cu), 0, 5, 0));
      g.add(atPos(new Mesh(new CylinderGeometry(RB - 3, RB - 0.2, 5, 40), cu), 0, DH - 7.5, 0));
      // the dial: its face (local +z) turned from facing the player to facing the camera, its twelve o'clock up the wall
      const d = new Group(); d.position.set(0, DH, 0); d.rotation.x = -TILT; g.add(d);
      d.add(new Mesh(new CylinderGeometry(DR, DR, 6, 48).rotateX(Math.PI / 2), M.steel));
      d.add(atPos(new Mesh(new CircleGeometry(DR - 1.2, 56), faceMat), 0, 0, 3.05));
      d.add(atPos(new Mesh(new TorusGeometry(DR - 0.4, 2.4, 12, 56), M.chrome), 0, 0, 3.1));
      // its glass: a shallow cap whose rim sits on the bezel
      const GR = DR * 1.61, dome = new Mesh(new SphereGeometry(GR, 40, 8, 0, Math.PI * 2, 0, 0.62).rotateX(Math.PI / 2), std({ color: 0xFFFFFF, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false }));
      dome.position.z = 3.1 - GR * Math.cos(0.62); dome.renderOrder = 4; d.add(dome);
      castShadow((c) => { c.beginPath(); c.arc(x, y, RB, 0, Math.PI * 2); c.fill(); c.beginPath(); c.ellipse(x, y, DR, DR * 0.5, 0, 0, Math.PI * 2); c.fill(); }, DH, 0.4, null, y);
      inv('moving', x, y, 'gauge');
      return { faceMat, base: 0.08, gain: 0.7, gauge: (SIM.GAUGES || []).indexOf(si), vent: -1 };
    }
    // THE FUEL TANKS' BOIL-OFF VENT (play.js FP.vent, STANDS[VENT4]). Re-aimed 2026-12-04 (sheet P): it stands free on the floor
    // beside the spillway chute's end, its face down and to the right, toward the flippers (the physics' normal, as approved: from
    // the game's camera it is seen nearly end-on). Until then it stood on the chute's outer side, its top falling with the chute's
    // lip. A moulded housing in the room's soft language (the design pass's sheet B): in plan exactly the physics' bar and its round
    // ends (its sides on that line from the floor to 27, so a ball against it touches and never sinks in), its top edge rolled over
    // in a quarter round of 4, a half-round crown along its length and quarter domes over its ends (no corner anywhere). A stand-up's
    // height, 31: a ball's top and 1. The grille (the engines': louvres over green glass, lit while the vent is lit) across the face
    // from 3 to 27, its middle at a ball's middle (R), and on over the rolled edge to the crown, so that from above, where the
    // camera sees it, its top reads as the vent's louvres. The housing a mid navy, metal 0.15 (darker or more metal reads black here)
    if (TNKm && kind === 'vent4') {
      const [, , , , , nx, ny] = T, RB = rad, HL = half, HB = 31, BV = RB, FT = HB - BV, GH = 10, G0 = 3, PITCH = 4, SL = 8;
      const g = new Group(); g.name = 'vent4'; g.position.set(WX(x), 0, WZ(y)); g.rotation.y = Math.atan2(nx, ny); scene.add(g);
      // (local x along the bar, toward (ny, -nx); local z the physics' normal; y up.) Its section's front half, (n, z): up the face
      // from the floor (a point at the grille's foot), round the quarter-round roll-over to the crown's middle; s, the length along
      // it from the grille's foot
      const SEC = [[RB, 0, 0, -G0], [RB, G0, 0, 0], [RB, FT, 0, FT - G0]];
      for (let k = 1; k <= 10; k++) { const f = k / 10 * Math.PI / 2; SEC.push([RB - BV + BV * Math.cos(f), FT + BV * Math.sin(f), f, FT - G0 + BV * f]); }
      // a run of the face (z = sd times the section) from local x xa to xb, over the section's points j0..j1, into a GB
      const run = (gb, xa, xb, sd, j0, j1, uv) => { let prev = null;
        for (let j = j0; j <= j1; j++) { const [n, z, f, sl] = SEC[j], cn = Math.cos(f), sn = Math.sin(f), v = sl / (PITCH * SL);
          const a = gb.v(xa, z, sd * n, 0, sn, sd * cn, 0, uv ? v : 0), b = gb.v(xb, z, sd * n, 0, sn, sd * cn, uv ? 1 : 0, uv ? v : 0);
          if (prev) { if (sd > 0) gb.quad(prev[0], prev[1], b, a); else gb.quad(prev[1], prev[0], a, b); } prev = [a, b]; } };
      const body = new GB(), last = SEC.length - 1;
      run(body, -HL, -GH, 1, 0, last); run(body, GH, HL, 1, 0, last); run(body, -GH, GH, 1, 0, 1); run(body, -HL, HL, -1, 0, last);
      const BODY = rimShade(std({ color: 0x3A577A, roughness: 0.38, metalness: 0.15 }), 0.55);
      g.add(new Mesh(body.geo(), BODY));
      // its ends: the section turned half round each end of the bar (a quarter dome over a half round)
      const prof = SEC.slice().map(([n, z]) => new Vector2(Math.max(0, n), z));
      g.add(atPos(new Mesh(new LatheGeometry(prof, 24, 0, Math.PI), BODY), HL, 0, 0));
      g.add(atPos(new Mesh(new LatheGeometry(prof, 24, Math.PI, Math.PI), BODY), -HL, 0, 0));
      // its grille: louvres over green glass, their edges value (a light band on each, a shadow under it), 8 of them at a pitch of 4
      // from its foot: 6 up the face, the rest over the rolled edge to the crown; lit while the vent is
      const gc = cv(64, 32 * SL), gg = gc.getContext('2d'); gg.fillStyle = '#0E2A1E'; gg.fillRect(0, 0, 64, 32 * SL);
      for (let k = 0; k < SL; k++) { const yy = k * 32, sl = gg.createLinearGradient(0, yy, 0, yy + 21); sl.addColorStop(0, '#C9D3DC'); sl.addColorStop(0.35, '#6F7B88'); sl.addColorStop(1, '#232A31');
        gg.fillStyle = sl; gg.fillRect(0, yy, 64, 21); gg.fillStyle = 'rgba(95,227,154,0.85)'; gg.fillRect(0, yy + 21, 64, 6); }
      const gt = ctex(gc); gt.anisotropy = maxAniso;
      const glass = std({ map: gt, emissive: new Color('#5FE39A'), emissiveMap: gt, emissiveIntensity: 0.08, roughness: 0.3, metalness: 0.2 });
      { const gr = new GB(); run(gr, -GH, GH, 1, 1, last, true); g.add(new Mesh(gr.geo(), glass)); }
      const ang = Math.atan2(T[3], T[2]);
      castShadow((c) => { c.save(); c.translate(x, y); c.rotate(ang); c.beginPath(); c.moveTo(-HL, -RB); c.lineTo(HL, -RB); c.arc(HL, 0, RB, -Math.PI / 2, Math.PI / 2); c.lineTo(-HL, RB); c.arc(-HL, 0, RB, Math.PI / 2, Math.PI * 1.5); c.fill(); c.restore(); }, HB, 0.4, null, y);
      inv('moving', x, y, 'vent grille');
      return { faceMat: glass, base: 0.08, gain: 0.9, gauge: -1, vent: -1, vent4: true, grille: [GH * 2, PITCH * SL, HB] };
    }
    if (ENGm && kind === 'vent') {
      const [, , dx, dy, , nx, ny] = T, ang = Math.atan2(dy, dx), L = half * 2 + rad * 2, D = rad * 2;
      const g = new Group(); g.position.set(WX(x), 0, WZ(y)); g.rotation.y = -ang; scene.add(g);
      // its grille: louvres over green glass, their edges value (a light band on each, a shadow under it); lit while the vent is
      const gc = cv(128, 128), gg = gc.getContext('2d'); gg.fillStyle = '#0E2A1E'; gg.fillRect(0, 0, 128, 128);
      for (let y = 8; y < 124; y += 20) { const sl = gg.createLinearGradient(0, y, 0, y + 13); sl.addColorStop(0, '#C9D3DC'); sl.addColorStop(0.35, '#6F7B88'); sl.addColorStop(1, '#232A31'); gg.fillStyle = sl; gg.fillRect(0, y, 128, 13); gg.fillStyle = 'rgba(95,227,154,0.85)'; gg.fillRect(0, y + 13, 128, 4); }
      const gt = ctex(gc); gt.anisotropy = maxAniso;
      const glass = std({ map: gt, emissive: new Color('#5FE39A'), emissiveMap: gt, emissiveIntensity: 0.08, roughness: 0.3, metalness: 0.2 });
      // the housing (+z: the stack's outward normal; its back half in the stack): in plan exactly the physics' bar and its
      // round ends, so nothing stands proud of the face a ball strikes; the grille on its flat face
      g.add(atPos(new Mesh(new RoundedBoxGeometry(L, 32, D, 6, D / 2 - 0.01), M.navyDk), 0, 18, 0));
      g.add(atPos(new Mesh(new PlaneGeometry(L - 2 * D, 24), glass), 0, 18, D / 2 + 0.04));
      g.add(atPos(new Mesh(new RoundedBoxGeometry(L + 1, 2.4, D + 1, 2, 0.9), M.navyLt), 0, 35, 0));
      castShadow((c) => { c.save(); c.translate(x, y); c.rotate(ang); c.fillRect(-L / 2, -D / 2, L, D); c.restore(); }, 34, 0.4, null, y);
      inv('moving', x, y, 'vent grille');
      return { faceMat: glass, base: 0.08, gain: 0.9, gauge: -1, vent: (SIM.VENTS_E || []).indexOf(si) };
    }
    if (kind === 'gauge' || kind === 'vent') {
      const g = new Group(); g.position.set(WX(x), 0, WZ(y)); scene.add(g);
      const faceMat = std({ map: FACES[kind], roughness: 0.3, emissive: 0xFFFFFF, emissiveMap: FACES[kind], emissiveIntensity: 0.08 });
      if (kind === 'gauge') {
        // a gauge with body: a steel case on a short neck, a chrome bezel, a glass dome over the dial catching the light
        g.add(atPos(new Mesh(new CylinderGeometry(9, 11, 8, 24), M.gun), 0, 4, 0));
        g.add(atPos(new Mesh(new CylinderGeometry(15.5, 15.5, 16, 36), [M.steel, faceMat, M.steel]), 0, 16, 0));
        const bezel = new Mesh(flat(new TorusGeometry(15.6, 2.6, 10, 36)), M.chrome); bezel.position.y = 24.2; g.add(bezel);
        const dome = new Mesh(new SphereGeometry(15, 32, 10, 0, Math.PI * 2, 0, 0.62), std({ color: 0xFFFFFF, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.18, depthWrite: false }));
        dome.scale.y = 0.45; dome.position.y = 24; dome.renderOrder = 4; g.add(dome);
        castShadow((c) => { c.beginPath(); c.arc(x, y, 17, 0, Math.PI * 2); c.fill(); }, 20, 0.45, null, y);
      } else {
        // (2026-11-30) a vent with depth: a rounded steel housing, its grille lit under four real louvres pitched across it
        g.add(atPos(new Mesh(new RoundedBoxGeometry(half * 2 + 10, 16, 18, 2, 3), [M.gun, M.gun, faceMat, M.gun, M.gun, M.gun]), 0, 8, 0));
        for (let k = 0; k < 4; k++) { const lv = new Mesh(new RoundedBoxGeometry(half * 2 + 1, 1.4, 4.2, 2, 0.6), M.satin); lv.position.set(0, 16.6, -5.4 + k * 3.6); lv.rotation.x = -0.6; g.add(lv); }
        castShadow((c) => c.fillRect(x - half - 7, y - 10, half * 2 + 14, 20), 16, 0.4, null, y);
      }
      inv('moving', x, y, kind);
      return { faceMat, base: 0.08, gain: 0.7, gauge: kind === 'gauge' ? (SIM.GAUGES || []).indexOf(si) : -1, vent: kind === 'vent' ? (SIM.VENTS_E || []).indexOf(si) : -1 };
    }
    const g = new Group(); g.position.set(WX(x), 0, WZ(y)); g.rotation.y = frame3(T); scene.add(g);
    const fk = kind === 'mark' && GPm ? 'markB' : kind;
    const len = half * 2 + rad * 2, faceMat = std({ map: FACES[fk], roughness: 0.25, emissive: 0xFFFFFF, emissiveMap: FACES[fk], emissiveIntensity: kind === 'screen' ? 0.55 : 0.15 });
    inv('moving', x, y, 'standup');
    if (kind === 'hatch') {
      const hatch = new Mesh(new CylinderGeometry(rad + 3, rad + 5, 14, 24), [M.white, faceMat, M.white]); hatch.position.y = 7; g.add(hatch);
      const rim = new Mesh(flat(new TorusGeometry(rad + 3, 1.4, 8, 28)), M.chrome); rim.position.y = 14; g.add(rim);
    } else if (kind === 'screen') {
      // a console screen's glass is the blue drill's lamp (2026-11-28): dim blue glass until the screen is lit, then lit
      // blue with a little of its light on the console under it (there is no room under the screens for an insert as well
      // as the routes up to them). It still pulses when struck.
      const glass = std({ color: new Color(DRILL.blue), emissive: new Color(DRILL.blue), emissiveIntensity: 0.1, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.3, depthWrite: false });
      const face = new Mesh(new BoxGeometry(34, 18, 12), glass); face.position.set(0, 10, 2); face.renderOrder = 3; g.add(face);
      const rim = new Mesh(new BoxGeometry(36, 2, 3), M.gun); rim.position.set(0, 19, 8); g.add(rim);
      const glow = new Mesh(flat(new PlaneGeometry(64, 40)), glowMat(DRILL.blue, 0)); glow.position.set(0, 1, 4); glow.renderOrder = 2; g.add(glow);
      castShadow((c) => { c.fillRect(x - 18, y - 7, 36, 14); }, 12, 0.25, null, y);
      return { faceMat: glass, base: 0.1, gain: 1.4, screen: si - 2, glow, x, y, cur: 0 };
    } else if (kind === 'mark' && GPm) {
      // (2026-12-01) the gym's standups on the bay's face, under the pennants: round blue pads, their printed rings toward
      // the player, as thick as the physics' target (rad 4 either side of its line) and no more
      const side = std({ color: 0x1D4A92, roughness: 0.32 }), front = std({ color: 0x2F6FD0, roughness: 0.3 });
      const face = new Mesh(new RoundedBoxGeometry(half * 2 + 6, 22, 9, 2, 3.4), [side, side, faceMat, side, front, side]); face.position.set(0, 13, 0); g.add(face);
      g.add(atPos(new Mesh(new BoxGeometry(14, 2, 8), M.gun), 0, 1, -4));
      castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-half - 3, -4, half * 2 + 6, 8); c.restore(); }, 24, 0.45, null, y);
      return { faceMat, base: 0.14, gain: 0.9 };
    } else if (kind === 'mark') {
      // climb's standup: a printed face on a stem and a foot
      const side = std({ color: 0x8A1E14, roughness: 0.3 });
      // head on, the printed face is its top, the one toward the player
      const face = new Mesh(new RoundedBoxGeometry(half * 2 + 8, 22, 22, 2, 3.6), [side, side, faceMat, side, side, side]); face.position.set(0, 16, 0); g.add(face);
      g.add(atPos(new Mesh(new BoxGeometry(5, 18, 5), M.satin), 0, 9, -5));
      g.add(atPos(new Mesh(new BoxGeometry(14, 2, 10), M.gun), 0, 1, -5));
      castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-half - 4, -4, half * 2 + 8, 8); c.restore(); }, 26, 0.45, null, y);
      return { faceMat, base: 0.12, gain: 0.9 };
    } else {
      const face = new Mesh(new RoundedBoxGeometry(len, 22, Math.max(8, rad * 1.4), 3, 2.6), [M.gun, M.gun, faceMat, M.gun, M.gun, M.gun]); face.position.set(0, 14, 0); g.add(face);
    }
    castShadow((c) => { c.save(); c.translate(x, y); c.fillRect(-len / 2 - 3, -rad - 2, len + 6, rad * 2 + 4); c.restore(); }, 24, 0.4, null, y);
    return { faceMat, base: 0.15, gain: 0.6 };
  });

  yield 0.323;
  // ============================================================
  // SAUCERS: the oxygen canisters (a tank over a cup), the simulator capsule's hatch
  // ============================================================
  const HOLE = holeTex();
  const decal = (tex, x, y, r, h) => { const m = new Mesh(flat(new CircleGeometry(r, 40)), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(WX(x), (h || 0) + 0.25, WZ(y)); scene.add(m); return m; };
  const cans = SIM.SAUCERS.map((s) => {
    const fh = s.fl === 1 ? deckOf(s.room) : 0;      // (the tank's booth and dive hole: on its gantry; the gym's stopwatch scoop: on its pier)
    const out = { s };
    if (s.x < 0 || s.x > 600) return out;            // (the hall's old simulator scoop: off the table since 2026-12-01)
    // (the fuel tanks' drain valve, 2026-12-02: its hole is cut in the floor under the hood, its well and lit rim the building's)
    if (s.kind === 'valve') { inv('hole', s.x, s.y, 'drain valve hole'); return out; }
    // (trio-div: the centrifuge's floor cup, flush in the floor: HALLB draws it, its hazard ring and its lamp)
    if (s.kind === 'cfcup') { inv('hole', s.x, s.y, 'centrifuge floor cup'); return out; }
    // (trio-div: the capsule's docking port, flush in the floor: CAPB draws it, its lip, hazard ring and lamp. Drawn here as well
    // until 2026-12-08, it had a second hole and a chrome torus 3.2 proud of the floor, which the free ball rolled through)
    if (s.kind === 'dport') return out;
    // THE STOPWATCH's SCOOP (the gym, 2026-12-01): its cup in the pier's walkway, a yellow lamp ring round it (the finish:
    // it breathes while the track is the next shot), FINISH printed by it; the stopwatch itself is the building's
    if (s.kind === 'watch') {
      decal(HOLE, s.x, s.y, s.cap + 1, fh);
      const ring = new Mesh(flat(new TorusGeometry(s.cap + 1.5, 2, 10, 36)), std({ color: 0x8A6A1E, emissive: new Color('#FFD25A'), emissiveIntensity: 0.2, roughness: 0.3 })); ring.position.set(WX(s.x), fh + 1, WZ(s.y)); scene.add(ring);
      const glow = new Mesh(flat(new PlaneGeometry(64, 64)), glowMat('#FFD25A', 0)); glow.position.set(WX(s.x), fh + 1.4, WZ(s.y)); glow.renderOrder = 6; scene.add(glow);
      inv('hole', s.x, s.y, 'stopwatch scoop');
      return Object.assign(out, { watch: true, ringMat: ring.material, glow });
    }
    // THE ENGINES' VENT STACK's HOLE (2026-12-02): half under the arch at the stack's foot (the arch is the building's); a
    // dark cup, a steel lip round it, no lamp of its own (its ring insert is the vent's, lit in its turn)
    if (s.kind === 'stack') {
      decal(HOLE, s.x, s.y, s.cap, fh); put('steel', placed(flat(new TorusGeometry(s.cap + 0.6, 1.0, 8, 36)), s.x, s.y, fh + 0.45));
      inv('hole', s.x, s.y, 'vent stack hole');
      return out;
    }
    // THE CAPSULE (2026-12-02): the checklist's clip holds the ball on the bay's deck, no hole (the clipboard is the building's);
    // the vent's hole in the deck's corner, its funnel the building's; the oxygen canister's cup in its alcove, a green lamp ring
    // round it, the bottle lying along the wall's top over the alcove (above a ball, out of its way), strapped down, its band lit
    if (CAPm && s.kind === 'clip') { inv('moving', s.x, s.y, 'checklist clip'); return Object.assign(out, { clip: true }); }
    if (CAPm && s.kind === 'vent5') { decal(HOLE, s.x, s.y, s.cap, fh + 0.05); inv('hole', s.x, s.y, 'vent hole'); return out; }
    if (CAPm && s.kind === 'can' && s.room === 5) {
      decal(HOLE, s.x, s.y, s.cap, fh);
      const ringMat = std({ color: 0x1E5A38, emissive: new Color('#5FE39A'), emissiveIntensity: 0.6, roughness: 0.25 });
      { const m = new Mesh(flat(new TorusGeometry(s.cap + 1.2, 1.2, 8, 40)), ringMat); m.position.set(WX(s.x), fh + 0.5, WZ(s.y)); scene.add(m); }
      const g = new Group(); g.position.set(WX(31), WALL_H + 9.6, WZ(s.y - 8)); scene.add(g);
      const tankMat = std({ color: 0x2F8F68, roughness: 0.28, metalness: 0.35 });
      g.add(new Mesh(new CylinderGeometry(8.4, 8.4, 34, 24).rotateX(Math.PI / 2), tankMat));
      for (const d of [-1, 1]) { const dome = new Mesh(new SphereGeometry(8.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(d * Math.PI / 2), tankMat); dome.position.z = d * 17; g.add(dome); }
      g.add(atPos(new Mesh(new CylinderGeometry(2.6, 2.6, 8, 12).rotateX(Math.PI / 2), M.chrome), 0, 0, 28));
      g.add(atPos(new Mesh(new SphereGeometry(3.2, 12, 8), std({ color: 0xC0322B, roughness: 0.4 })), 0, 0, 32.5));
      for (const d of [-1, 1]) g.add(atPos(new Mesh(new CylinderGeometry(8.8, 8.8, 2.6, 24, 1, true).rotateX(Math.PI / 2), M.gun), 0, 0, d * 10));
      for (const d of [-1, 1]) put('gun', placed(new BoxGeometry(10, 9, 3), 34, s.y - 8 + d * 10, WALL_H + 4.5));
      const bandMat = std({ color: 0xF4F1E8, emissive: 0x9CF2C8, emissiveIntensity: 0, roughness: 0.3 });
      g.add(new Mesh(new CylinderGeometry(8.7, 8.7, 6, 24, 1, true).rotateX(Math.PI / 2), bandMat));
      const glow = new Mesh(flat(new PlaneGeometry(84, 84)), glowMat('#7FF2BE', 0)); glow.position.set(WX(s.x), 1.6, WZ(s.y)); glow.renderOrder = 2; scene.add(glow);
      castShadow((c) => c.fillRect(24, s.y - 34, 18, 52), WALL_H + 18, 0.5, null, s.y);
      inv('hole', s.x, s.y, 'oxygen canister cup');
      return Object.assign(out, { g, bandMat, glow, lit: -1, ringMat });
    }
    decal(HOLE, s.x, s.y, s.kind === 'hole' || s.kind === 'outlet' ? 15 : 19, fh); put('chrome', placed(flat(new TorusGeometry(s.kind === 'hole' || s.kind === 'outlet' ? 15.5 : 19.5, 2.2, 8, 36)), s.x, s.y, fh + 1));
    if (s.kind === 'can' && s.room === 3 && ENGm) {
      // (the engines as a building, 2026-12-02) THE OXYGEN LOCKER's canister: it lies along the locker's top over the cup's
      // niche (the locker, its niche and roof are the building's, below), strapped down, its band lit when it is
      const g = new Group(); g.position.set(WX(ENG_LOCK.can[0]), ENG_LOCK.h + 6.6, WZ(s.y)); scene.add(g);
      const tankMat = std({ color: 0x2F8F68, roughness: 0.28, metalness: 0.35 });
      g.add(new Mesh(new CylinderGeometry(6.4, 6.4, 26, 24).rotateX(Math.PI / 2), tankMat));
      for (const d of [-1, 1]) { const dome = new Mesh(new SphereGeometry(6.4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(d * Math.PI / 2), tankMat); dome.position.z = d * 13; g.add(dome); }
      g.add(atPos(new Mesh(new CylinderGeometry(2.4, 2.4, 6, 12).rotateX(Math.PI / 2), M.chrome), 0, 0, -18));
      for (const d of [-1, 1]) g.add(atPos(new Mesh(new CylinderGeometry(6.8, 6.8, 2.4, 24, 1, true).rotateX(Math.PI / 2), M.gun), 0, 0, d * 8.5));
      const bandMat = std({ color: 0xF4F1E8, emissive: 0x9CF2C8, emissiveIntensity: 0, roughness: 0.3 });
      g.add(new Mesh(new CylinderGeometry(6.7, 6.7, 6, 24, 1, true).rotateX(Math.PI / 2), bandMat));
      const glow = new Mesh(flat(new PlaneGeometry(80, 80)), glowMat('#7FF2BE', 0)); glow.position.set(WX(s.x + 4), 1.6, WZ(s.y)); scene.add(glow);
      Object.assign(out, { g, bandMat, glow, lit: -1, locker: true });
      inv('hole', s.x, s.y, 'oxygen locker cup');
      return out;
    }
    if (s.kind === 'can' && s.noTank) {
      // the gym's hangs under the treadmill: its tank lies across the treadmill's front, strapped to the frame, a
      // valve down to the cup (the belt is the cup's cover; nothing of the tank is solid)
      const g = new Group(); g.position.set(WX(s.x), 38, WZ(2476)); scene.add(g);
      const tankMat = std({ color: 0x2F8F68, roughness: 0.28, metalness: 0.35 });
      g.add(new Mesh(new CylinderGeometry(9, 9, 30, 24).rotateZ(Math.PI / 2), tankMat));
      for (const d of [-1, 1]) { const dome = new Mesh(new SphereGeometry(9, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateZ(-d * Math.PI / 2), tankMat); dome.position.x = d * 15; g.add(dome); }
      const valve = new Mesh(new CylinderGeometry(3, 3, 14, 12).rotateX(Math.PI / 2), M.chrome); valve.position.set(0, -6, 14); g.add(valve);
      for (const d of [-1, 1]) { const strap = new Mesh(new CylinderGeometry(9.5, 9.5, 3, 24, 1, true).rotateZ(Math.PI / 2), M.gun); strap.position.x = d * 10; g.add(strap); }
      const bandMat = std({ color: 0xF4F1E8, emissive: 0x9CF2C8, emissiveIntensity: 0, roughness: 0.3 });
      g.add(new Mesh(new CylinderGeometry(9.6, 9.6, 7, 24, 1, true).rotateZ(Math.PI / 2), bandMat));
      const glow = new Mesh(flat(new PlaneGeometry(90, 90)), glowMat('#7FF2BE', 0)); glow.position.set(WX(s.x), 2, WZ(s.y - 4)); scene.add(glow);
      castShadow((c) => c.fillRect(s.x - 26, 2468, 52, 20), 26, 0.5, null, 2476);
      Object.assign(out, { g, bandMat, glow, lit: -1 });
    } else if (s.kind === 'can' && s.room === 2 && HPm) {
      // (the hall as a building, 2026-12-01) the canister stands upright on the physics' post over the cup (a tank lying
      // along the wall reached down into the cup, where the ball sits), under the oxygen locker on the wall over it
      const g = new Group(); g.position.set(WX(s.x), 0, WZ(s.y - 30)); scene.add(g);
      const tankMat = std({ color: 0x2F8F68, roughness: 0.28, metalness: 0.35 });
      g.add(atPos(new Mesh(new CylinderGeometry(11, 11, 24, 28), tankMat), 0, 12, 0));
      g.add(atPos(new Mesh(new SphereGeometry(11, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), tankMat), 0, 24, 0));
      g.add(atPos(new Mesh(new CylinderGeometry(3.2, 3.2, 5, 12), M.chrome), 0, 36, 0));
      g.add(atPos(new Mesh(new TorusGeometry(4.6, 1.3, 8, 16).rotateY(Math.PI / 2), M.chrome), 0, 39.5, 0));
      const bandMat = std({ color: 0xF4F1E8, emissive: 0x9CF2C8, emissiveIntensity: 0, roughness: 0.3 });
      g.add(atPos(new Mesh(new CylinderGeometry(11.5, 11.5, 6, 28, 1, true), bandMat), 0, 15, 0));
      const glow = new Mesh(flat(new PlaneGeometry(90, 90)), glowMat('#7FF2BE', 0)); glow.position.set(WX(s.x), fh + 2, WZ(s.y - 8)); scene.add(glow);
      castShadow((c) => { c.beginPath(); c.arc(s.x, s.y - 30, 12, 0, Math.PI * 2); c.fill(); }, 30, 0.5, null, s.y);
      Object.assign(out, { g, bandMat, glow, lit: -1 });
    } else if (s.kind === 'can') {
      const g = new Group(); g.position.set(WX(s.x), fh + 14, WZ(s.y - 30)); scene.add(g);
      const tankMat = std({ color: 0x2F8F68, roughness: 0.28, metalness: 0.35 });
      g.add(new Mesh(new CylinderGeometry(12, 12, 34, 24).rotateX(Math.PI / 2), tankMat));
      for (const d of [-1, 1]) { const dome = new Mesh(new SphereGeometry(12, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(d * Math.PI / 2), tankMat); dome.position.z = d * 17; g.add(dome); }
      const valve = new Mesh(new CylinderGeometry(4, 4, 8, 12).rotateX(Math.PI / 2), M.chrome); valve.position.z = -31; g.add(valve);
      const bandMat = std({ color: 0xF4F1E8, emissive: 0x9CF2C8, emissiveIntensity: 0, roughness: 0.3 });
      g.add(new Mesh(new CylinderGeometry(12.6, 12.6, 7, 24, 1, true).rotateX(Math.PI / 2), bandMat));
      const glow = new Mesh(flat(new PlaneGeometry(90, 90)), glowMat('#7FF2BE', 0)); glow.position.set(WX(s.x), fh + 2, WZ(s.y - 8)); scene.add(glow);
      if (!fh) castShadow((c) => c.fillRect(s.x - 13, s.y - 60, 26, 60), 26, 0.5, null, s.y);
      Object.assign(out, { g, bandMat, glow, lit: -1 });
    } else {
      const glow = new Mesh(flat(new PlaneGeometry(70, 70)), glowMat('#FFD27A', s.kind === 'outlet' || s.kind === 'airlock' ? 0 : 0.25)); glow.position.set(WX(s.x), fh + 1.2, WZ(s.y)); scene.add(glow);
      Object.assign(out, { glow });
    }
    inv('hole', s.x, s.y, 'saucer');
    return out;
  });

  yield 0.325;
  // ============================================================
  // THE TANK'S HATCH: the gym's shutter, for the tank. A steel plate over the top of the right bubble column: its lip is
  // the hatch the ball bangs (SIM.HATCH_SEG, sloping down to the right wall), and it covers the neck's channel above
  // that, from the neck's wall to the side wall, up to just under the bubble line's mouth (its wires pass under it).
  // It carries the tank's three drill lamps, each its drill's colour AND icon, top to bottom as the drills stand in the
  // room: the suit (red, a helmet) highest, the lifebuoys (amber, a ring) at the middle, the capsule's hatch (blue, the
  // capsule) lowest. They step left and right down the plate so each can be the gym's size and still clear the slope.
  // Unlit they are dim coloured glass; a finished drill sends a light from its lamps in the room to its lamp; when the
  // third is lit the plate slides into the cabinet's side (GATE_DROP), out of the column, and the column chases white.
  // Its frame, slats and lip are made of value. (The milestone-1 chevrons that stood in the neck are gone: the column's
  // arrows are inserts now, in buildPool.)
  // ============================================================
  const TANK_COL = [DRILL.red, DRILL.amber, DRILL.blue];          // the tank's drills: suit, lifebuoys, capsule hatch
  const HSEG = SIM.HATCH_SEG || { a: [494, 1158], b: [578, 1198] };
  const hatchLineY = (x) => HSEG.a[1] + (x - HSEG.a[0]) * (HSEG.b[1] - HSEG.a[1]) / (HSEG.b[0] - HSEG.a[0]);
  const hatchOpenT = (w) => (SIM.hatchOpen ? SIM.hatchOpen(w) : true);
  // the lamps: r 22 is 28 CSS px on a 390 phone, the gym's; centres 44 or more apart and 8 or more clear of the lip
  // (2026-12-01: the escape hatch is a plate on the trunk at the top of the right tube, on the gantry's level; its lamps
  // the first mission passed, the second, and the exam, top to bottom)
  const HATCH_R = SIM.TANK ? 12 : 22, HATCH_LAMPS = SIM.TANK ? [[531, 1062], [531, 1092], [531, 1122]] : [[548, 1063], [518, 1106], [552, 1151]];
  // where each drill's light sets out from: the suit's lamps under its boots, the hung lifebuoy, the capsule's lamps
  const DRILL_SRC_T = SIM.TANK ? [[276, 1800], [324, 1800], [372, 1800]] : [[300, 1444], [300, 1500], [300, 1676]];      // (the mission board's lamps)
  function tankIconTex(d) {
    const n = 256, c = cv(n, n), g = c.getContext('2d');
    const gr = g.createRadialGradient(108, 100, 8, 128, 128, 127); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(0.7, '#F2F2F2'); gr.addColorStop(1, '#C9C9C9');
    g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 127, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#100E0C';
    if (d === 0) {
      // a spacesuit's helmet: the dome, the visor cut out of it, the neck ring under it
      g.beginPath(); g.moveTo(52, 178); g.lineTo(52, 126); g.arc(128, 126, 76, Math.PI, 0); g.lineTo(204, 178); g.closePath();
      g.roundRect(78, 98, 100, 58, 26); g.fill('evenodd');
      g.beginPath(); g.roundRect(60, 188, 136, 24, 10); g.fill();
    } else if (d === 1) {
      // a lifebuoy: a ring in four parts, the light bands between them
      for (let q = 0; q < 4; q++) { const a0 = (q * 90 + 45 + 14) * Math.PI / 180, a1 = ((q + 1) * 90 + 45 - 14) * Math.PI / 180;
        g.beginPath(); g.arc(128, 128, 94, a0, a1); g.arc(128, 128, 48, a1, a0, true); g.closePath(); g.fill(); }
    } else {
      // the capsule: a cone, its hatch on top, a window in its side
      g.beginPath(); g.moveTo(98, 76); g.lineTo(158, 76); g.lineTo(212, 196); g.quadraticCurveTo(214, 208, 200, 208); g.lineTo(56, 208); g.quadraticCurveTo(42, 208, 44, 196); g.closePath();
      g.roundRect(104, 122, 48, 40, 10); g.fill('evenodd');
      g.beginPath(); g.roundRect(110, 50, 36, 22, 6); g.fill();
    }
    return ctex(c);
  }
  const TANK_HATCH = (() => {
    // (the tank as a building: a plate over the trunk, on the gantry's level, sliding into the cabinet's side when it opens)
    const TB = !!SIM.TANK, X0 = TB ? 492 : HSEG.a[0], X1 = SIM.ROOMS[1].xr, Y0 = TB ? 1040 : 1037, TOP = TB ? SIM.TP.deck + 8 : 38, LIP = 3;
    const yb = (x) => (TB ? 1146 : hatchLineY(x) + LIP);      // the plate's lower edge
    const poly = [[X0, Y0], [X1, Y0], [X1, yb(X1)], [X0, yb(X0)]], bw = X1 - X0, bh = yb(X1) - Y0;
    const clip = { normal: new Vector3(-1, 0, 0), constant: WX(X1) + 0.2 };      // the cabinet's side: it slides in past this
    // the plate's face: slats and a frame in value, a recess for each lamp, the heavy lip along the slope
    const Wc = 256, k = Wc / bw, Hc = Math.round(bh * k), c = cv(Wc, Hc), g = c.getContext('2d'), P = (x, y) => [(x - X0) * k, (y - Y0) * k];
    const bg = g.createLinearGradient(0, 0, Wc, 0); bg.addColorStop(0, '#3A414C'); bg.addColorStop(0.5, '#2C323B'); bg.addColorStop(1, '#22272F');
    g.fillStyle = bg; g.fillRect(0, 0, Wc, Hc);
    for (let y = 30; y < Hc; y += 34) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(0, y, Wc, 10); g.fillStyle = 'rgba(0,0,0,0.32)'; g.fillRect(0, y + 24, Wc, 8); }
    const B = 13;
    g.fillStyle = '#48505C'; g.fillRect(0, 0, Wc, B); g.fillRect(0, 0, B, Hc); g.fillStyle = '#1A1E24'; g.fillRect(Wc - B, 0, B, Hc);
    const lt = g.createLinearGradient(0, 0, 0, B); lt.addColorStop(0, 'rgba(255,255,255,0.32)'); lt.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lt; g.fillRect(0, 0, Wc, B);
    const ll = g.createLinearGradient(0, 0, B, 0); ll.addColorStop(0, 'rgba(255,255,255,0.22)'); ll.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = ll; g.fillRect(0, 0, B, Hc);
    // rivets along the frame: lit on their upper left, a shadow on their lower right
    for (const [x, y] of [[X0 + 4, Y0 + 4], [X1 - 4, Y0 + 4], [(X0 + X1) / 2, Y0 + 4], [X0 + 4, (Y0 + yb(X0)) / 2], [X1 - 4, (Y0 + yb(X1)) / 2]]) {
      const [u, v] = P(x, y), rg = g.createRadialGradient(u - 2, v - 2, 0.5, u, v, 7); rg.addColorStop(0, '#B8C0CB'); rg.addColorStop(0.6, '#5C6470'); rg.addColorStop(1, 'rgba(10,12,16,0.9)');
      g.fillStyle = rg; g.beginPath(); g.arc(u, v, 6, 0, Math.PI * 2); g.fill(); }
    // a recess for each lamp: dark, lit on its lower right rim (the light comes from up and left)
    for (const [x, y] of HATCH_LAMPS) { const [u, v] = P(x, y), r = (HATCH_R + 3.5) * k, rg = g.createRadialGradient(u - r * 0.25, v - r * 0.25, r * 0.5, u, v, r);
      rg.addColorStop(0, 'rgba(6,7,9,0.95)'); rg.addColorStop(0.82, 'rgba(10,11,14,0.9)'); rg.addColorStop(1, 'rgba(150,158,170,0.55)'); g.fillStyle = rg; g.beginPath(); g.arc(u, v, r, 0, Math.PI * 2); g.fill(); }
    // the lip along the slope: a heavy rail, lighter along its top
    { const [u0, v0] = P(X0, yb(X0)), [u1, v1] = P(X1, yb(X1)), ang = Math.atan2(v1 - v0, u1 - u0), len = Math.hypot(u1 - u0, v1 - v0), lw = 9 * k;
      g.save(); g.translate(u0, v0); g.rotate(ang);
      const lip = g.createLinearGradient(0, -lw, 0, 0); lip.addColorStop(0, '#9AA3AF'); lip.addColorStop(0.25, '#5C6470'); lip.addColorStop(1, '#2A2F37');
      g.fillStyle = lip; g.fillRect(-4, -lw, len + 8, lw + 4); g.restore(); }
    const tex = ctex(c); tex.anisotropy = maxAniso;
    const faceMat = std({ map: tex, roughness: 0.45, metalness: 0.55, clippingPlanes: [clip] });
    const sideMat = std({ color: 0x1C2027, roughness: 0.5, metalness: 0.5, clippingPlanes: [clip] });
    const top = new GB(), side = new GB(); prism(top, poly, TB ? SIM.TP.deck : 2, TOP, { uvBox: [X0, Y0, bw, bh], sideGB: side });
    const body = new Group(); scene.add(body);
    body.add(new Mesh(top.geo(), faceMat), new Mesh(side.geo(), sideMat));
    // the lip's flash when the ball bangs it: a thin cool strip along the slope on the plate's face, off at rest
    const lipMat = new MeshBasicMaterial({ color: new Color('#DCEBFF'), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, clippingPlanes: [clip] });
    { const sg = new GB(), v = (x, y, h) => sg.v(WX(x), h, WZ(y), 0, 1, 0);
      const a0 = v(X0 + 2, yb(X0) - 2.5, TOP + 0.3), a1 = v(X1 - 2, yb(X1) - 2.5, TOP + 0.3), b1 = v(X1 - 2, yb(X1) - 8, TOP + 0.3), b0 = v(X0 + 2, yb(X0) - 8, TOP + 0.3);
      sg.quad(a0, a1, b1, b0); const m = new Mesh(sg.geo(), lipMat); m.renderOrder = 6; body.add(m); }
    // the lamps: lens and halo, flat on the plate
    const lamps = HATCH_LAMPS.map(([x, y], d) => {
      const col = new Color(TANK_COL[d]);
      const lum = 0.2126 * col.r + 0.7152 * col.g + 0.0722 * col.b, dim = 0.165 / lum;          // unlit: dim coloured glass, the same brightness whatever the colour
      const mat = new MeshBasicMaterial({ map: tankIconTex(d), color: col.clone().multiplyScalar(dim), toneMapped: false, clippingPlanes: [clip] });
      const lens = new Mesh(flat(new CircleGeometry(HATCH_R, 48)), mat); lens.position.set(WX(x), TOP + 0.4, WZ(y)); body.add(lens);
      const glow = new Mesh(flat(new PlaneGeometry(HATCH_R * 4.6, HATCH_R * 4.6)), new MeshBasicMaterial({ map: HALO, color: col.clone(), transparent: true, opacity: 0, blending: AdditiveBlending, depthWrite: false, toneMapped: false, clippingPlanes: [clip] }));
      glow.position.set(WX(x), TOP + 1, WZ(y)); glow.renderOrder = 6; body.add(glow);
      inv('lamp', x, y, 'hatch lamp');
      return { d, mat, glow, wx: x, wy: y, h: TOP + 0.4, cur: 0, col, dim, lens };
    });
    // the pocket it slides into: a gunmetal housing on the cabinet's side, the tank's way-up flasher on it
    put('gun', placed(new BoxGeometry(24, 6, yb(X1) + 6 - (Y0 - 8)), 596, (Y0 - 8 + yb(X1) + 6) / 2, CAB_H + 3));
    const shadow = new Mesh(flat(new PlaneGeometry(bw + (SHD.on ? 10 : 40), bh + (SHD.on ? 10 : 40))), M.blob.clone()); shadow.material.opacity = 0.6;
    const ho = SHD.on ? 0 : 18, sx = WX(X0 + bw / 2) + LX * ho, sz = WZ(Y0 + bh / 2) + LY * ho; shadow.position.set(sx, 0.7, sz); scene.add(shadow);
    inv('moving', (X0 + X1) / 2, (Y0 + yb(X1)) / 2, 'hatch');
    const comets = [0, 1, 2].map(() => [0, 1, 2, 3].map(() => { const m = new Mesh(flat(new PlaneGeometry(1, 1)), glowMat('#FFFFFF', 0)); m.renderOrder = 8; m.visible = false; scene.add(m); return m; }));
    return { body, lamps, lipMat, shadow, sx, comets, slide: bw + 10, TOP, mid: [(X0 + X1) / 2, (hatchLineY(X0) + hatchLineY(X1)) / 2] };
  })();

  yield 0.326;
  // ============================================================
  // THE POOL: water, bubbles
  // ============================================================
  const W0 = SIM.WATER;
  // The tank's pass: the water darkens what is under it and never lifts it (its old near-surface teal at 18% was a
  // milky veil over the graded painting); a thin light band is its surface. It is drawn where it is SEEN on the wall: the
  // plane stands 150 out so it covers the parts, and on that plane the line drifted off the painting's own waterline by
  // up to 15 units at a phone's edges. Round each floating lifebuoy the surface is drawn to that ring's own waterline, so
  // the line meets the ring where the ring's shader starts to tint it.
  const waterRings = new Float32Array(8);         // per floating ring: x, its waterline (world), -, how much it holds the surface
  const waterMat = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uT: { value: 0 }, uTop: { value: WZ(W0.y0) }, uBox: { value: new Float32Array([WX(W0.x0), WX(W0.x1), WZ(W0.y0) - 20, WZ(W0.y1)]) }, uRing: { value: waterRings } },
    vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: `uniform float uT; uniform float uTop; uniform vec4 uBox; uniform vec4 uRing[2]; varying vec3 vP;
      void main() {
        vec3 q = cameraPosition + (vP - cameraPosition) * (cameraPosition.y / (cameraPosition.y - vP.y));
        if (q.x < uBox.x || q.x > uBox.y || q.z > uBox.w) discard;
        float surf = uTop + 3.0 * sin(q.x * 0.025 + uT * 0.55) + 1.6 * sin(q.x * 0.061 - uT * 0.8);
        for (int i = 0; i < 2; i++) surf = mix(surf, uRing[i].y, uRing[i].w * (1.0 - smoothstep(22.0, 48.0, abs(q.x - uRing[i].x))));
        if (q.z < surf) discard;
        float d = q.z - surf, f = clamp(d / 320.0, 0.0, 1.0);
        float rim = exp(-d * 0.42);
        float ca = 0.012 * sin(q.x * 0.045 + q.z * 0.03 + uT * 0.35) * sin(q.x * 0.021 - q.z * 0.05 - uT * 0.27);
        vec3 col = mix(vec3(0.0, 0.06, 0.075), vec3(0.0, 0.01, 0.028), f) + vec3(0.42, 0.78, 0.84) * rim * 0.55 + ca;
        gl_FragColor = vec4(col, 0.08 + 0.32 * f + 0.3 * rim);
      }`,
  });
  // (the plane is larger than the water: what it covers is cut to the water as seen on the wall, in its shader)
  const water = new Mesh(flat(new PlaneGeometry(W0.x1 - W0.x0 + 80, W0.y1 - W0.y0 + 90)), waterMat);
  water.position.set(WX((W0.x0 + W0.x1) / 2), 150, WZ((W0.y0 - 60 + W0.y1 + 30) / 2)); water.renderOrder = 6; scene.add(water);
  water.visible = !SIM.TANK;       // (2026-12-01: the water is inside the glass tank, built with it)
  const NB = 140, bubMat = new MeshBasicMaterial({ color: new Color('#DFF6FF'), transparent: true, opacity: 0.42, depthWrite: false });
  const bubbles = new InstancedMesh(new SphereGeometry(1, 8, 6), bubMat, NB); bubbles.instanceMatrix.setUsage(DynamicDrawUsage); bubbles.frustumCulled = false; bubbles.renderOrder = 5; scene.add(bubbles);
  const BUB = Array.from({ length: NB }, (_, i) => ({ col: i % 7 === 6 ? 2 : i % 2, u: Math.random(), x: Math.random(), sz: 1.6 + Math.random() * 3, sp: 0.6 + Math.random() * 0.6 }));
  const bm = new Matrix4(), bq = new Quaternion(), bs = new Vector3(), bpv = new Vector3();

  // the hall's hazard stripes (2026-12-01, the hall as a building, the painting's): yellow and black on the diagonal, for
  // bands along an edge (u along it, wrapping); and in wedges round a centre, for rings on the floor (a RingGeometry's uv is
  // planar, so wedges drawn round the canvas's middle come out radial)
  const HAZ = (() => { const c = cv(256, 64), g = c.getContext('2d'); g.fillStyle = '#E8B322'; g.fillRect(0, 0, 256, 64); g.fillStyle = '#1D1D1F';
    for (let i = -2; i < 10; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32 + 16, 0); g.lineTo(i * 32 + 16 + 64, 64); g.lineTo(i * 32 + 64, 64); g.closePath(); g.fill(); }
    const t = ctex(c); t.wrapS = RepeatWrapping; t.anisotropy = maxAniso; return t; })();
  const HAZ_RING = (() => { const n = 512, c = cv(n, n), g = c.getContext('2d'); g.fillStyle = '#E8B322'; g.fillRect(0, 0, n, n); g.fillStyle = '#1D1D1F';
    const K = 36; for (let q = 0; q < K; q += 2) { g.beginPath(); g.moveTo(n / 2, n / 2); g.arc(n / 2, n / 2, n, q / K * Math.PI * 2, (q + 1) / K * Math.PI * 2); g.closePath(); g.fill(); }
    const t = ctex(c); t.anisotropy = maxAniso; return t; })();
  yield 0.326;
  // ============================================================
  // THE SIMULATOR HALL: the centrifuge, its lamps, the g gauge
  // (2026-12-01, the hall as a building, the plan's machine: a pedestal on the hub (the physics' post), a tall column, the
  // arm high over everything (its beam CFH.beam0-beam1), the counterweight at one end and the cup at the other, held by its
  // rim in a yoke at the arm's tip. The cup's whole sweep clears what stands under it. The loading ramp climbs ALONG the
  // cup's own circle to its end (play.js LOAD: the last 100 of it lie in the cup's path, rising to 112), so the cup cannot
  // hang below that end as the plan drew it: it would pass through the ramp and the ball on it every turn. It rides just
  // over the ramp's end instead, its floor 3.5 over the ramp's (the ball rolls in), and the ramp's walls step down under
  // its sweep (plasticRamp's wallH). The ball rides in it at CFH.ball.)
  // ============================================================
  const CF = SIM.CF;
  const CFH = { ped: 36, beam0: 128, beam1: 138, cupB: CUP_BOT, floor: CUP_BOT + 2.5, rim: Math.min(136, CUP_BOT + 22.5), ball: CUP_BOT + 2.5 + R, cupR: 21.5 };
  const arm = new Group(); arm.position.set(WX(CF.hx), 0, WZ(CF.hy)); scene.add(arm);
  const CFB = { cupGlow: null, pedMat: null, shadow: null };
  if (!HPm) {
    const armMat = std({ color: 0xD9DDE3, roughness: 0.3, metalness: 0.55 });
    const beam = new Mesh(new BoxGeometry(CF.A - 34, 10, 26), armMat); beam.position.set((CF.A - 34) / 2 + 26, 44, 0); arm.add(beam);
    const stripe = new Mesh(new BoxGeometry(CF.A - 60, 10.6, 7), std({ color: 0xE8B22E, roughness: 0.35, metalness: 0.2 })); stripe.position.set((CF.A - 34) / 2 + 26, 44.2, 0); arm.add(stripe);
    for (const zz of [-11, 11]) { const lip = new Mesh(new BoxGeometry(CF.A - 40, 3, 3), M.chrome); lip.position.set((CF.A - 34) / 2 + 26, 49.5, zz); arm.add(lip); }
    const cw = new Mesh(new BoxGeometry(70, 14, 30), M.gun); cw.position.set(-62, 44, 0); arm.add(cw);
    const cwb = new Mesh(new BoxGeometry(46, 10, 14), armMat); cwb.position.set(-22, 44, 0); arm.add(cwb);
    const cup = new Group(); cup.position.set(CF.A, 0, 0); arm.add(cup);
    cup.add(atPos(new Mesh(flat(new TorusGeometry(R + 5, 4, 12, 36)), M.chrome), 0, R, 0));
    cup.add(atPos(new Mesh(flat(new TorusGeometry(R + 5, 2.4, 10, 36)), std({ color: 0xFFD27A, roughness: 0.3, emissive: 0xFFB43A, emissiveIntensity: 2.2 })), 0, R + 9, 0));
    cup.add(atPos(new Mesh(flat(new PlaneGeometry(110, 110)), glowMat('#FFC25A', 0.55)), 0, 1, 0));
    cup.add(atPos(new Mesh(flat(new CircleGeometry(R + 6, 32)), new MeshBasicMaterial({ color: new Color('#FFD98A').multiplyScalar(1.15), toneMapped: false })), 0, 4.2, 0));
    cup.add(atPos(new Mesh(new CylinderGeometry(R + 8, R + 10, 4, 32), M.gun), 0, 2, 0));
    const strut = new Mesh(new CylinderGeometry(3, 3, 30, 10), M.chrome); strut.position.set(-12, 30, 0); strut.rotation.z = 0.6; cup.add(strut);
    const hub = new Mesh(new CylinderGeometry(34, 38, 12, 40), M.chrome); hub.position.y = 50; arm.add(hub);
    const hubCap = new Mesh(new CylinderGeometry(16, 16, 6, 24), M.gun); hubCap.position.y = 58; arm.add(hubCap);
  } else {
    const NV = HALL_NAVY, steel = std({ color: 0x9AA6AE, roughness: 0.28, metalness: 0.85 }), steelDk = std({ color: 0x3B464D, roughness: 0.4, metalness: 0.7 });
    const P0 = CF.hubR, hx = CF.hx, hy = CF.hy, b0 = CFH.beam0, b1 = CFH.beam1, bmid = (b0 + b1) / 2;
    // the pedestal: the physics' post, navy, a chrome lip and a lit top; amber lamps round it; a hazard ring on the floor
    { const m = new Mesh(flat(new RingGeometry(P0, P0 + 11, 72, 1)), std({ map: HAZ_RING, roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(WX(hx), 0.4, WZ(hy)); m.renderOrder = 1; scene.add(m); }
    bake('navyMd', new CylinderGeometry(P0, P0 + 1.5, CFH.ped, 64), hx, hy, CFH.ped / 2);
    put('chrome', placed(flat(new TorusGeometry(P0 - 1, 2.6, 10, 64)), hx, hy, CFH.ped));
    bake('navyLt', new CylinderGeometry(P0 - 4, P0 - 2, 5, 56), hx, hy, CFH.ped + 2.5);
    CFB.pedMat = std({ color: 0x7A4E14, emissive: 0xFFB43C, emissiveIntensity: 0.6, roughness: 0.3 });
    { const im = new InstancedMesh(new SphereGeometry(2.4, 12, 8), CFB.pedMat, 12); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; im.setMatrixAt(k, new Matrix4().makeTranslation(WX(hx + Math.cos(a) * (P0 + 0.4)), 24, WZ(hy + Math.sin(a) * (P0 + 0.4)))); } scene.add(im); }
    // the column, up to the arm's bearing
    bake('satin', new CylinderGeometry(13, 17, b0 - 4 - CFH.ped - 5, 36), hx, hy, CFH.ped + 5 + (b0 - 4 - CFH.ped - 5) / 2);
    bake('gun', new CylinderGeometry(21, 21, 8, 40), hx, hy, b0 - 6);
    castShadow((c) => { c.beginPath(); c.arc(hx, hy, P0 + 1, 0, Math.PI * 2); c.fill(); }, CFH.ped, 0.55, null, hy);
    inv('guide', hx, hy, 'centrifuge pedestal');
    // ---- the arm, turning: the beam from the counterweight to the yoke, its stripe and rails, the hub's cap ----
    const x0 = -84, x1 = CF.A - CFH.cupR - 2, len = x1 - x0;
    arm.add(atPos(new Mesh(new RoundedBoxGeometry(len, b1 - b0, 18, 3, 4), NV.lt), (x0 + x1) / 2, bmid, 0));
    arm.add(atPos(new Mesh(new RoundedBoxGeometry(len - 40, 1.2, 5, 1, 0.5), std({ color: 0xE8B322, roughness: 0.38, metalness: 0.2 })), (x0 + x1) / 2 + 12, b1 + 0.2, 0));
    for (const zz of [-10.2, 10.2]) arm.add(atPos(new Mesh(new CylinderGeometry(1.5, 1.5, len - 30, 10).rotateZ(Math.PI / 2), M.chrome), (x0 + x1) / 2, b0 + 4, zz));
    arm.add(atPos(new Mesh(new CylinderGeometry(22, 22, 13, 40), steelDk), 0, bmid, 0));
    arm.add(atPos(new Mesh(new CylinderGeometry(15, 15, 3, 32), M.chrome), 0, b1 + 2, 0));
    // the counterweight
    arm.add(atPos(new Mesh(new CylinderGeometry(23, 23, 26, 40), NV.md), -70, bmid, 0));
    arm.add(atPos(new Mesh(flat(new TorusGeometry(23, 2, 10, 40)), M.chrome), -70, bmid + 13, 0));
    arm.add(atPos(new Mesh(new CylinderGeometry(9, 9, 2, 24), steelDk), -70, bmid + 13.5, 0));
    // the cup: a bucket held by its rim in the yoke at the arm's tip, a red rim, lit inside; its floor just over the
    // loading ramp's end (CFH.floor), the ball in it at CFH.ball
    const cup = new Group(); cup.position.set(CF.A, 0, 0); arm.add(cup);
    const cupMat = NV.lt.clone(); cupMat.side = DoubleSide;
    cup.add(new Mesh(new LatheGeometry([[0.01, CFH.cupB], [13.5, CFH.cupB], [18.5, CFH.cupB + 4.5], [20.8, CFH.cupB + 12], [CFH.cupR, CFH.rim]].map(([q, h]) => new Vector2(q, h)), 48), cupMat));
    cup.add(atPos(new Mesh(flat(new CircleGeometry(14.5, 40)), std({ color: 0x0E1620, emissive: 0xFFB43A, emissiveIntensity: 0.25, roughness: 0.6 })), 0, CFH.floor, 0));
    cup.add(atPos(new Mesh(flat(new TorusGeometry(CFH.cupR, 2.4, 12, 48)), std({ color: 0xC8362C, roughness: 0.4 })), 0, CFH.rim, 0));
    cup.add(atPos(new Mesh(flat(new TorusGeometry(CFH.cupR + 3.4, 2.6, 10, 48)), M.chrome), 0, Math.min(bmid, CFH.rim - 2), 0));
    CFB.cupGlow = new Mesh(flat(new PlaneGeometry(76, 76)), glowMat('#FFC25A', 0.2)); CFB.cupGlow.position.set(0, CFH.rim + 1.5, 0); CFB.cupGlow.renderOrder = 6; cup.add(CFB.cupGlow);
    mergeGroup(arm); mergeGroup(cup);
    // its shadow on the floor, moving with it (the light comes from up the wall and the left: LX, LY a unit of height)
    // (SHADOWS: the cup rides high; the shadow map casts it, nothing painted)
    if (!SHD.on) { CFB.shadow = new Mesh(flat(new PlaneGeometry(56, 56)), M.blob.clone()); CFB.shadow.material.opacity = 0.42; scene.add(CFB.shadow); }
    inv('moving', CF.load[0], CF.load[1], 'centrifuge cup');
  }
  const cfLamps = new InstancedMesh(flat(new PlaneGeometry(2, 2)), glowMat('#FFB84A', 1), 16); cfLamps.frustumCulled = false; cfLamps.renderOrder = 2; scene.add(cfLamps);
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; const rr = HPm ? 184 : 194; bm.compose(bpv.set(WX(CF.hx + Math.cos(a) * rr), 1, WZ(CF.hy + Math.sin(a) * rr)), bq.identity(), bs.set(16, 1, 16)); cfLamps.setMatrixAt(i, bm); }
  cfLamps.instanceMatrix.needsUpdate = true;
  // (trio-div: in the hall's model the ring is the missions' (below), its colours in the instances: the material white)
  if (CFHOLE) { cfLamps.material.color.set('#FFFFFF'); for (let i = 0; i < 16; i++) cfLamps.setColorAt(i, new Color('#FFB84A')); }
  // the g gauge's needle (it reads the arm's speed): on the painted dial, or (the hall as a building) on the gallery's dial
  const HALL_DIAL = [212, 104];
  const gauge = new Group(); scene.add(gauge);
  if (!HPm) { gauge.position.set(WX(538), 3, WZ(157));
    const nd = new Mesh(new BoxGeometry(36, 2, 3), std({ color: 0xE0574A, roughness: 0.3, emissive: 0x401008 })); nd.position.x = 16; gauge.add(nd);
    gauge.add(new Mesh(new CylinderGeometry(5, 5, 4, 16), M.chrome)); }
  // (trio-div: the gallery's needle and hub lie flush on the dial, 0.5 proud: 1.6 proud, a ball rolling over the gallery,
  // as the G-lane's kicker throws it, sank 1.5 into the needle)
  else { gauge.position.set(WX(HALL_DIAL[0]), HPm.deck + 0.3, WZ(SIM.ROOMS[2].y0 + HALL_DIAL[1]));
    const nd = new Mesh(new BoxGeometry(17, 0.5, 3), std({ color: 0xE0574A, roughness: 0.3, emissive: 0x6A1008 })); nd.position.x = 7; gauge.add(nd);
    gauge.add(new Mesh(new CylinderGeometry(3.4, 3.4, 0.5, 16), M.chrome)); }
  yield 0.328;
  // ============================================================
  // THE TANK AS A BUILDING (2026-12-01; play.js TP, the brief's Updates 50-51). Two floors: the pool deck (the playfield)
  // and THE GANTRY, a steel deck on legs across the top, DECK out from the wall; the GLASS TANK of water in the middle, its
  // capsule standing in it and the airlock in its foot; the glass TUBES up the walls from the bells of bubbles at their feet;
  // the HOIST's ramp with its chain and yellow lattice; the CONTROL BOOTH and the ESCAPE HATCH on the gantry's level; the
  // suit on the crane's hook; the ladder; the drain pipe's lid. Every part is the physics' own shape (SIM.TP, SIM.TANK,
  // the rails). (The concept it was built from: iCloud source-assets/vpinball/sketches/2026-12-01-tank-building.)
  // ============================================================
  const TPB = SIM.TP && SIM.TANK ? SIM.TP : null, DECK = TPB ? TPB.deck : 0, T1 = (ly) => 1000 + ly;
  const TANKB = { lamps: [], bub: null, bubs: [] };
  // the gantry's floor line, as the physics has it (its walls: play.js, THE TANK as a building)
  const deckY = (x) => (x <= 116 ? 150 + ((x - 22) * 20) / 94 : 170 + ((x - 116) * 42) / 320);
  if (TPB) {
    const LB = new Map(), lput = (mat, geo) => { if (!LB.has(mat)) LB.set(mat, []); LB.get(mat).push(geo); return geo; };
    const yellow = std({ color: 0xE3AE24, roughness: 0.38, metalness: 0.25 }), yellowDk = std({ color: 0xA9781A, roughness: 0.45, metalness: 0.25 });
    const cream = std({ color: 0xD7CDB4, roughness: 0.42 }), creamDk = std({ color: 0x9C937E, roughness: 0.5 });
    const tealM = std({ color: 0x2A6C76, roughness: 0.38, metalness: 0.22 }), redM = std({ color: 0xC0352B, roughness: 0.38 });
    const glassM = new MeshPhysicalMaterial({ color: 0xE6FBFF, transparent: true, opacity: 0.12, roughness: 0.03, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false, side: DoubleSide });
    const waterM = std({ color: 0x22B2C6, transparent: true, opacity: 0.32, roughness: 0.1, metalness: 0, emissive: 0x0B5B66, emissiveIntensity: 0.5, depthWrite: false });
    const P = (x, ly) => [x, T1(ly)];
    const pr = (mat, poly, y0, y1, opts) => { const g = new GB(); prism(g, poly, y0, y1, opts); return lput(mat, g.geo()); };
    const fp = (mat, poly, y0, y1, bev, opts) => { const g = new GB(); filletPrism(g, poly, y0, y1, bev, opts); return lput(mat, g.geo()); };
    const rod = (mat, a, b, r) => { const g = new GB(); tube3(g, [a, b], r, 8, { caps: true }); return lput(mat, g.geo()); };
    const rail3 = (mat, pts, r) => { const g = new GB(); tube3(g, pts, r, 8, { caps: true }); return lput(mat, g.geo()); };
    const box = (mat, w, h, d, x, y, z, rotY) => lput(mat, placed(new BoxGeometry(w, h, d), x, y, z, rotY));
    const sweep = (mat, plan, prof) => { const g = new GB(); sweepFaces(g, plan, prof); return lput(mat, g.geo()); };
    // ---- a lamp of the gantry's own (the floor's inserts are under it): a lens and its halo, lit by TANKB.update ----
    const lamp3 = (x, y, h, r, col, shape) => {
      const c = new Color(col), mat = new MeshBasicMaterial({ color: c.clone().multiplyScalar(0.18), toneMapped: false });
      const geo = shape === 'ring' ? flat(new RingGeometry(r - 3.2, r, 36)) : flat(new CircleGeometry(r, 28));
      const lens = new Mesh(geo, mat); lens.position.set(WX(x), h + 0.4, WZ(y)); scene.add(lens);
      const glow = new Mesh(flat(new PlaneGeometry(r * 5, r * 5)), glowMat(col, 0)); glow.position.set(WX(x), h + 0.9, WZ(y)); glow.renderOrder = 6; scene.add(glow);
      put('chrome', placed(flat(new TorusGeometry(r + 0.9, 0.9, 6, 24)), x, y, h + 0.3));
      inv('lamp', x, y, 'gantry lamp');
      const o = { mat, glow, c, cur: 0, tgt: 0 }; TANKB.lamps.push(o); return o;
    };
    // ---- printed words on the gantry and the plinths (the floor's are inserts): cream on a dark band, value not line ----
    const word3 = (text, x, y, h, cap, rot) => {
      const c = cv(256, 64), g = c.getContext('2d'); g.font = '800 40px AscentInter, Inter, sans-serif';
      const tw = g.measureText(text).width + text.length * 6; c.width = Math.ceil(tw + 36);
      const g2 = c.getContext('2d'); g2.fillStyle = 'rgba(7,10,19,0.82)'; g2.beginPath(); g2.roundRect(2, 6, c.width - 4, 52, 10); g2.fill();
      g2.font = '800 40px AscentInter, Inter, sans-serif'; g2.fillStyle = '#FFF3DC'; g2.textBaseline = 'middle'; let px = 18; for (const ch of text) { g2.fillText(ch, px, 33); px += g2.measureText(ch).width + 6; }
      const t = ctex(c); t.anisotropy = maxAniso;
      const m = new Mesh(flat(new PlaneGeometry((cap * c.width) / 40, (cap * 64) / 40)), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.92, 0.92, 0.92), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.rotation.y = rot || 0; m.position.set(WX(x), h + 0.6, WZ(y)); m.renderOrder = 5; scene.add(m); return m;
    };

    // ======== THE GANTRY: a steel deck on legs, its floor sloping down to the ladder ========
    {
      const shelf = []; for (let x = 436; x >= 116; x -= 16) shelf.push(P(x, deckY(x))); shelf.push(P(116, deckY(116)));
      const poly = [P(116, 12), P(484, 12), P(484, 204), P(476, 212), P(TPB.ladder[0], deckY(TPB.ladder[0]))].concat(shelf.slice(1));
      // its floor: steel grating, dark (the gantry's parts and its yellow carry it)
      const gc = cv(256, 256), gg = gc.getContext('2d'); gg.fillStyle = '#20272C'; gg.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 32; i++) { gg.fillStyle = i % 2 ? '#2F383E' : '#3A454C'; gg.fillRect(i * 8, 0, 3, 256); }
      for (let j = 0; j < 16; j++) { gg.fillStyle = '#2C353B'; gg.fillRect(0, j * 16, 256, 2.5); }
      const gt = ctex(gc); gt.wrapS = gt.wrapT = RepeatWrapping; gt.repeat.set(368 / 64, 200 / 64); gt.anisotropy = maxAniso;
      const deckMat = std({ map: gt, roughness: 0.55, metalness: 0.55 });
      { const g = new GB(), sg = new GB(); prism(g, poly, DECK - 5, DECK, { uvBox: [116, 1012, 368, 200], sideGB: sg }); scene.add(new Mesh(g.geo(), deckMat)); lput(M.gun, sg.geo()); }
      // the girder along its lower edge (the gantry's floor in the physics): yellow, on legs braced across
      const edge = []; for (let x = 116; x <= TPB.ladder[0]; x += 8) edge.push(P(x, deckY(x) + 2));
      sweep(yellow, edge, () => boxProf(4, DECK - 13, DECK + 1));
      const legs = [124, 206, 286, 360, 430].map((x) => [x, T1(deckY(x)) - 2]);
      for (const [x, y] of legs) box(yellowDk, 7, DECK - 13, 7, x, y, (DECK - 13) / 2);
      for (let i = 1; i < legs.length; i++) { const [x0, y0] = legs[i - 1], [x1, y1] = legs[i]; rod(yellowDk, [x0, y0, 3], [x1, y1, DECK - 15], 1.3); rod(yellowDk, [x0, y0, DECK - 15], [x1, y1, 3], 1.3); }
      // its railing: a yellow rail on posts along the floor's edge, open where the hoist and the bubbles come up through
      // the flaps and at the ladder; and down its right side, over the tool bank
      const railRun = (a, b) => { const pts = []; for (let x = a; x <= b; x += 6) pts.push([x, T1(deckY(x)) - 3, DECK + 15]); rail3(yellow, pts, 1.6); for (let x = a; x <= b; x += 34) rod(yellow, [x, T1(deckY(x)) - 3, DECK], [x, T1(deckY(x)) - 3, DECK + 15], 1.3); rod(yellow, [b, T1(deckY(b)) - 3, DECK], [b, T1(deckY(b)) - 3, DECK + 15], 1.3); };
      const hx = SIM.TP.hoist[SIM.TP.hoist.length - 1][0], lx = TPB.lift[0];
      railRun(118, hx - 20); railRun(hx + 20, lx - 18); railRun(lx + 18, TPB.ladder[0] - 2);
      { const pts = [[480, T1(14), DECK + 15], [480, T1(200), DECK + 15]]; rail3(yellow, pts, 1.6); for (let y = 14; y <= 200; y += 37) rod(yellow, [480, T1(y), DECK], [480, T1(y), DECK + 15], 1.3); }
      // the two flaps the rides come up through: steel plates in the floor's line
      for (const [x, half] of [[hx, 16], [lx, 14]]) { const a = [x - half, T1(deckY(x - half))], b = [x + half, T1(deckY(x + half))]; sweep(M.satin, [a, b], () => boxProf(3, DECK - 1, DECK + 0.6)); }
      // the ladder down from the gap at its foot into the rescue station: yellow rails, steel rungs
      const [lA, lB] = TPB.ladder;
      for (const x of [lA + 4, lB - 4]) rod(yellow, [x, T1(212), DECK + 2], [x, T1(240), 1], 1.7);
      for (let k = 1; k <= 4; k++) { const u = k / 5, y = T1(212 + 28 * u), h = DECK + 2 - (DECK + 1) * u; rod(M.steel, [lA + 4, y, h], [lB - 4, y, h], 1.2); }
      // the dive hole: its rim (the hole and its chrome ring are the saucer's, raised to the gantry); DIVE printed under it
      word3('DIVE', TPB.dive[0] - 46, T1(TPB.dive[1] + 2), DECK, 8);
      TANKB.dive = lamp3(TPB.dive[0], T1(TPB.dive[1]), DECK, TPB.dive[2] + 9, '#46D7FF', 'ring');
      inv('guide', 300, T1(180), 'gantry');
    }
    // ======== the A I R lanes' lamps, the suit's count, the bolts, the tools ========
    TANKB.lanes = SIM.LANES[1].x.map((x, i) => { const o = lamp3(x, SIM.LANES[1].y, DECK, 7, '#57D38C'); word3(SIM.LANES[1].word[i], x, SIM.LANES[1].y + 16, DECK, 6.5); return o; });
    TANKB.suit = [-1, 0, 1].map((k) => lamp3(TPB.suit[0] + k * 16, T1(TPB.suit[1] + 34), DECK, 5, '#57D38C'));
    { const gb = SIM.BUMPERS[SIM.GANTRY[0]]; TANKB.bolts = [0, 1, 2, 3, 4].map((j) => lamp3(gb[0] + (j - 2) * 13, gb[1] + 38, DECK, 4, '#E8B22E')); }
    TANKB.tools = SIM.BACKSTROKE.map((T) => lamp3(T[0] - 22, T[1], DECK, 4.5, '#E8B22E'));
    word3('TOOLS', SIM.BACKSTROKE[1][0] - 40, SIM.BACKSTROKE[1][1], DECK, 6.5, Math.PI / 2);

    // ======== THE CRANE over the suit, on the gantry ========
    {
      const [sx, sy0] = TPB.suit, sy = T1(sy0), top = DECK + 58;
      // (it hangs from the hoist's overhead track, which runs over it; a trolley on the track, a cable down)
      void top; box(yellowDk, 14, 8, 16, 154, sy - 40, 60);
      rod(M.gun, [154, sy - 40, 56], [sx, sy - 28, DECK + 26], 0.9);
      rod(M.gun, [sx, sy - 28, DECK + 26], [sx - 6, sy - 18, DECK + 14], 0.8); rod(M.gun, [sx, sy - 28, DECK + 26], [sx + 6, sy - 18, DECK + 14], 0.8);
      // the suit, lying along the gantry (upright, it hangs from the hook as it does in the painting): white, a gold visor
      const g = new Group(); g.position.set(WX(sx), DECK + 4, WZ(sy + 2)); scene.add(g);
      const wh = std({ color: 0xF1EEE6, roughness: 0.55, emissive: 0xFFFFFF, emissiveIntensity: 0 }), gr = std({ color: 0x8D9499, roughness: 0.5, metalness: 0.3 });
      const gold = std({ color: 0xD8A548, roughness: 0.12, metalness: 1 }), red = std({ color: 0xC8362C, roughness: 0.5 });
      const sp = (r, x, z, y, sc, m) => { const q = new Mesh(new SphereGeometry(r, 24, 16), m || wh); q.position.set(x, y || 0, z); if (sc) q.scale.set(...sc); g.add(q); };
      const cy = (a, b, r, m) => { const d = new Vector3(...b).sub(new Vector3(...a)), L = d.length(), q = new Mesh(new CylinderGeometry(r, r, L, 16), m || wh); q.position.copy(new Vector3(...a).add(new Vector3(...b)).multiplyScalar(0.5)); q.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), d.normalize()); g.add(q); };
      const pack = new Mesh(new RoundedBoxGeometry(20, 8, 20, 4, 4), std({ color: 0xD9D6CF, roughness: 0.6 })); pack.position.set(0, 0, -12); g.add(pack);
      sp(11, 0, -10, 6, [1, 0.75, 1.25]); sp(8.5, 0, -29, 7); sp(6.8, 0, -30.5, 11, [1, 0.55, 0.9], gold);
      const nr = new Mesh(new TorusGeometry(7.5, 1.5, 10, 28), gr); nr.position.set(0, 6, -22.5); g.add(nr);
      cy([-10, 7, -18], [-15.5, 6, -3], 4); cy([10, 7, -18], [15.5, 6, -3], 4); sp(4.2, -16, -1, 6, null, gr); sp(4.2, 16, -1, 6, null, gr);
      cy([-5, 6, 2], [-6, 6, 19], 4.8); cy([5, 6, 2], [6, 6, 19], 4.8);
      for (const s of [-1, 1]) { const b2 = new Mesh(new TorusGeometry(4.9, 1.1, 8, 20), red); b2.position.set(s * 5.5, 6, 11); g.add(b2); const bt = new Mesh(new RoundedBoxGeometry(8.5, 7.5, 9, 2, 2.4), gr); bt.position.set(s * 6.5, 5, 23); g.add(bt); }
      TANKB.suitMat = wh;
      castShadow((c) => { c.fillRect(sx - 14, sy - 36, 28, 62); }, 18, 0.35, null, sy);
      inv('moving', sx, sy, 'suit');
    }

    // ======== THE CONTROL BOOTH (top left) and THE TRUNK (top right), on the gantry's level ========
    {
      // the booth's plinth, its floor, its frame, its glass, a teal roof you see in through; the console at its back
      fp(cream, [P(22, 12), P(116, 12), P(116, 170), P(22, 150)], 0, DECK, 3);
      pr(M.satin, [P(24, 14), P(114, 14), P(114, 168), P(24, 150)], DECK, DECK + 0.6);
      for (const [x, y] of [[24, 14], [114, 14], [114, 168], [24, 150]]) box(tealM, 4.5, 52, 4.5, x, T1(y), DECK + 26);
      pr(std({ color: 0x2F7B84, roughness: 0.3, metalness: 0.2, transparent: true, opacity: 0.34, depthWrite: false }), [P(20, 10), P(118, 10), P(118, 172), P(20, 152)], DECK + 52, DECK + 55);
      { const g = new GB(); sweepFaces(g, [P(22, 151), P(116, 171)], () => boxProf(0.6, DECK + 2, DECK + 50)); lput(glassM, g.geo()); }
      { const g = new GB(); sweepFaces(g, [P(116, 14), P(116, 92)], () => boxProf(0.6, DECK + 2, DECK + 50)); lput(glassM, g.geo()); }
      box(M.gun, 70, 12, 12, 66, T1(26), DECK + 6);
      [[44, '#7DFF9A'], [62, '#FFCF5A'], [80, '#7DD8FF'], [98, '#7DFF9A']].forEach(([x, c]) => { const m = new Mesh(new BoxGeometry(12, 1, 6), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(0.9), toneMapped: false })); m.position.set(WX(x), DECK + 12.6, WZ(T1(26))); scene.add(m); });
      word3('BOOTH', 66, T1(140), DECK, 7);
      // the trunk: its plinth; the escape hatch (TANK_HATCH) lies on it; the way up's ramp leaves it through the slab
      fp(cream, [P(484, 12), P(578, 12), P(578, 160), P(484, 160)], 0, DECK, 3);
      inv('guide', 66, T1(90), 'booth'); inv('guide', 530, T1(90), 'trunk');
    }

    // ======== THE TUBES: glass up the walls, from the bells of bubbles at their feet ========
    {
      for (const r of SIM.TUBES) clearTube(r, 0, r.L, 19);
      for (const V of SIM.VENTS) {
        const cx = V.cx, y = V.y1 - 8;
        // the bell: a bubbler grate in the floor, the tube's mouth a yellow flared ring over it
        put('dark', placed(new CylinderGeometry(24, 24, 0.8, 32), cx, y, 0.4));
        for (let k = -2; k <= 2; k++) put('satin', placed(new BoxGeometry(40, 1, 2.4), cx, y + k * 7, 1));
        const r = SIM.TUBES[V.tube], m0 = SIM.railPos(r, 0);
        const ring = new Mesh(new TorusGeometry(23, 3, 12, 36), yellow); ring.position.set(WX(m0[0]), R, WZ(m0[1])); scene.add(ring);
        for (const gp of r.gate) { put('chrome', placed(new CylinderGeometry(4, 4, 26, 12), gp[0], gp[1], 13)); put('rubberRed', placed(flat(new TorusGeometry(5.5, 2.4, 10, 22)), gp[0], gp[1], 9)); }
        inv('hole', cx, y, 'bubble bell');
      }
      // the glass the physics walls the tubes with, from their mouths up: the tube itself; below the gantry, its yellow clamps
    }

    // ======== THE HOIST: a steel ramp with its chain, yellow lattice sides, from its mouth turned to the right flipper ========
    {
      const r = SIM.HOIST, pts = rp(r, 4), plan = pts.map((p) => [p[0], p[1]]), half = TPB.hoistMouth - 2;
      sweep(M.gun, plan, (i) => boxProf(half - 3, pts[i][2] - 3, pts[i][2] + 0.6));
      const L = laterals(plan, false);
      for (const sd of [1, -1]) {
        const side = pts.map((p, i) => [p[0] + L[i][0] * sd * half, p[1] + L[i][1] * sd * half, p[2]]);
        rail3(yellow, side.map((p) => [p[0], p[1], p[2] + 17]), 1.9);
        let acc = 99, last = null;
        for (let i = 0; i < side.length; i++) {
          if (i) acc += Math.hypot(side[i][0] - side[i - 1][0], side[i][1] - side[i - 1][1]);
          if (acc >= 30 || i === side.length - 1) { const p = side[i]; rod(yellow, [p[0], p[1], p[2]], [p[0], p[1], p[2] + 17], 1.5); if (last) rod(yellowDk, last, [p[0], p[1], p[2] + 17], 1.1); last = [p[0], p[1], p[2]]; acc = 0; }
        }
        // below its rising floor, a steel skirt to the playfield (the physics' walls either side of the chain); over the gantry,
        // its overhead track stands on yellow posts
        const sTop = (() => { for (const p of pts) if (p[1] <= T1(222)) return p[3]; return r.L; })();
        const low = pts.filter((p) => p[3] >= 8 && p[3] <= sTop);
        if (low.length > 1) sweep(M.satin, low.map((p) => [p[0], p[1]]), (i) => boxProf(1.4, 0, Math.max(16, low[i][2] - 2), sd * (half + 1)));
      }
      for (const [x, ly, z] of [[148, 96, 62], [222, 30, 72]]) { box(yellow, 6, z - DECK, 6, x, T1(ly), DECK + (z - DECK) / 2); }
      // its mouth: a striped lip on the floor, and a rubber-ringed post either side
      for (const gp of r.gate) { put('chrome', placed(new CylinderGeometry(4, 4, 26, 12), gp[0], gp[1], 13)); put('rubberRed', placed(flat(new TorusGeometry(5.5, 2.4, 10, 22)), gp[0], gp[1], 9)); acorn(gp[0], gp[1], 26, 3.6); }
      inv('guide', r.X[r.n >> 1], r.Y[r.n >> 1], 'hoist');
    }
    // the solid between the hoist and the tank (no pocket there), and between the left tube and the hoist (the bell's roof)
    {
      const r = SIM.HOIST, pts = rp(r, 4), plan = pts.map((p) => [p[0], p[1]]), L = laterals(plan, false), half = TPB.hoistMouth + 1;
      const right = plan.map((p, i) => [p[0] - L[i][0] * half, p[1] - L[i][1] * half]).filter((p) => p[1] >= T1(236));
      const left = plan.map((p, i) => [p[0] + L[i][0] * half, p[1] + L[i][1] * half]).filter((p) => p[1] >= T1(216));
      const tankL = SIM.TANK.filter((p) => p[0] < 300 && p[1] >= T1(236) && p[1] <= T1(TPB.foot) + 1).sort((a, b) => a[1] - b[1]);
      fp(creamDk, right.slice().reverse().concat(tankL), 0, 18, 2.5);
      const tg = SIM.TUBES[0].gate, tj = tg[0][0] > tg[1][0] ? tg[0] : tg[1], hg = r.gate, hj = hg[0][0] < hg[1][0] ? hg[0] : hg[1];
      fp(std({ color: 0x243A40, roughness: 0.5, metalness: 0.2 }), [[72, T1(216)]].concat(left.slice().reverse()).concat([hj, tj]), 0, 10, 2.5);      // (low and dark: a solid, not a slab of light)
    }

    // ======== THE GLASS TANK ========
    {
      const TK = SIM.TANK, TH = DECK, FOOT = T1(TPB.foot), WY = T1(TPB.water);
      const clipH = (Pp, f) => { const out = []; for (let i = 0; i < Pp.length; i++) { const a = Pp[i], b = Pp[(i + 1) % Pp.length], fa = f(a), fb = f(b); if (fa >= 0) out.push(a); if ((fa >= 0) !== (fb >= 0)) { const u = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } } return out; };
      const bot = TK.reduce((m, p, i) => (p[1] > TK[m][1] ? i : m), 0), ring = TK.slice(bot).concat(TK.slice(0, bot)), arc = ring.filter((p) => p[1] < FOOT + 2);
      // the frame round its curve, stopping at the foot; rivets along it
      sweep(tealM, arc, () => boxProf(5, 0, TH + 2));
      { let acc = 0; for (let i = 1; i < arc.length; i++) { acc += Math.hypot(arc[i][0] - arc[i - 1][0], arc[i][1] - arc[i - 1][1]); if (acc > 30) { acc = 0; put('satin', placed(new SphereGeometry(1.7, 10, 8), arc[i][0], arc[i][1], TH + 2)); } } }
      // the foot: cream, angled out either side, the airlock through it (its cup's red frame, a white lintel)
      const foot = clipH(TK, (p) => p[1] - FOOT);
      fp(cream, clipH(foot, (p) => 276 - p[0]), 0, 34, 3); fp(cream, clipH(foot, (p) => p[0] - 324), 0, 34, 3);
      pr(M.dark, [P(276, TPB.foot), P(324, TPB.foot), P(324, 640), P(276, 640)], 0, 0.8);
      sweep(redM, [P(274, 642), P(274, TPB.foot + 2), P(326, TPB.foot + 2), P(326, 642)], () => boxProf(2.2, 0, 36));
      box(M.white, 56, 6, 5, 300, FOOT + 2, 36);
      // the capsule standing on the foot, inside: white, a red band, its hatch the airlock
      {
        const prof = [[0.01, 0], [52, 0], [53, 4], [48, 10], [22, 64], [18, 70], [12, 72], [0.01, 72]].map(([q, y]) => new Vector2(q, y));
        const cc = cv(512, 256), cg = cc.getContext('2d'); cg.fillStyle = '#ECE7DC'; cg.fillRect(0, 0, 512, 256); cg.fillStyle = '#C8362C'; cg.fillRect(0, 15, 512, 26); cg.fillRect(0, 184, 512, 20); cg.fillStyle = 'rgba(0,0,0,0.08)'; for (let i = 0; i < 16; i++) cg.fillRect(i * 32, 0, 2, 256);
        const cap = new Mesh(new LatheGeometry(prof, 48, 0, Math.PI), std({ map: ctex(cc), roughness: 0.45, side: DoubleSide }));
        cap.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(0, 1, 0), new Vector3(0, 0, -1), new Vector3(-1, 0, 0)));
        cap.position.set(WX(300), 0, WZ(FOOT + 2)); cap.scale.set(1, 1, 0.82); scene.add(cap);
        const win = new Mesh(new RoundedBoxGeometry(20, 4, 14, 2, 2), std({ color: 0x3A6B74, roughness: 0.15, metalness: 0.4, emissive: 0x2A8FA0, emissiveIntensity: 0.3 })); win.position.set(WX(300), 30, WZ(FOOT - 32)); scene.add(win);
      }
      // the water, below its line; the line a soft light band; the glass over it all, a streak of light across
      const W2 = clipH(clipH(TK, (p) => p[1] - WY), (p) => FOOT - p[1]);
      { const g = new GB(); prism(g, W2, 1, TH - 6, {}); const m = new Mesh(g.geo(), waterM); m.renderOrder = 6; scene.add(m); }
      { const xs = W2.filter((p) => Math.abs(p[1] - WY) < 0.6).map((p) => p[0]); const x0 = Math.min(...xs), x1 = Math.max(...xs);
        const m = new Mesh(new BoxGeometry(x1 - x0 - 6, 1, 3), new MeshBasicMaterial({ color: new Color('#BFF3FF').multiplyScalar(0.7), toneMapped: false, transparent: true, opacity: 0.8 })); m.position.set(WX((x0 + x1) / 2), TH - 5, WZ(WY)); m.renderOrder = 7; scene.add(m); }
      { const g = new GB(); prism(g, clipH(TK, (p) => FOOT + 4 - p[1]), TH + 1, TH + 2, {}); const m = new Mesh(g.geo(), glassM); m.renderOrder = 8; scene.add(m); }
      { const sm = new MeshBasicMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.08, depthWrite: false, blending: AdditiveBlending, toneMapped: false });
        for (const [dx, wd] of [[-30, 24], [8, 9]]) { const s = new Mesh(new PlaneGeometry(wd, 240), sm); s.rotation.set(-Math.PI / 2, 0, 0.42, 'XYZ'); s.position.set(WX(300 + dx), TH + 2.6, WZ(T1(410))); s.renderOrder = 9; scene.add(s); } }
      // bubbles: still ones in the water, and the column that carries a ball up from the airlock (TANKB.update)
      const bm2 = new MeshBasicMaterial({ color: new Color('#DFF6FF'), transparent: true, opacity: 0.42, depthWrite: false });
      let seed = 3; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
      const NBT = 70, inst = new InstancedMesh(new SphereGeometry(1, 8, 6), bm2, NBT); inst.instanceMatrix.setUsage(DynamicDrawUsage); inst.frustumCulled = false; inst.renderOrder = 7; scene.add(inst);
      for (let i = 0; i < NBT; i++) TANKB.bubs.push({ u: rnd(), x: rnd() - 0.5, z: rnd(), sz: 1.2 + rnd() * 2.6, sp: 0.5 + rnd() * 0.6 });
      TANKB.bub = inst; TANKB.WY = WY; TANKB.FOOT = FOOT;
      inv('guide', 300, T1(420), 'glass tank');
    }
    // ======== the rescue station's pool rail; the drain pipe's glass lid ========
    { const pts = [[404, T1(270), 26], [407, T1(360), 26], [407, T1(450), 26], [402, T1(526), 26]]; rail3(yellow, pts, 1.6); for (const p of pts) rod(yellow, [p[0], p[1], 0], p, 1.3);
      for (const r of SIM.PIPES) { const pts2 = rp(r, 6).filter((p) => p[2] < -1); if (pts2.length > 1) sweep(std({ color: 0xBFEAF2, transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false }), pts2.map((p) => [p[0], p[1]]), () => boxProf(9, 0.4, 1.2)); } }
    // ======== merge ========
    for (const [mat, list] of LB) { const m = new Mesh(merge(list), mat); if (mat.transparent) m.renderOrder = 7; scene.add(m); }
  }
  // each frame: the gantry's lamps, the bubbles in the tank (a column rising while the airlock's ride carries the ball)
  TANKB.update = (w, t, rdt) => {
    if (!TPB) return;
    const M = w.g.M && w.g.M[1], st = SIM.misStep ? SIM.misStep(w, 1) : null, part = st ? st.part : '', br = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6);
    const set = (o, v) => { o.tgt = v; };
    TANKB.lanes.forEach((o, i) => set(o, w.g.lanesP[i] || t - w.g.laneTP < 0.9 ? 1 : 0));
    TANKB.suit.forEach((o, i) => set(o, M && M.run === 0 ? (i < M.cnt ? 1 : 0.18) : 0));      // (Suit check: rides on the hoist)
    TANKB.bolts.forEach((o, i) => set(o, part === 'gantry' ? (i < M.cnt ? 1 : 0.18) : 0));
    TANKB.tools.forEach((o, i) => set(o, w.drops[6 + i] ? (part === 'tool' ? 0.3 * br : 0) : 1));
    set(TANKB.dive, part === 'dive' ? br : 0.12);
    for (const o of TANKB.lamps) {
      o.cur = REDUCED ? o.tgt : o.cur < o.tgt ? Math.min(o.tgt, o.cur + rdt / 0.06) : Math.max(o.tgt, o.cur - rdt / 0.14);
      o.mat.color.copy(o.c).multiplyScalar(0.18 + 1.1 * o.cur); o.glow.material.opacity = 0.55 * o.cur;
    }
    if (TANKB.suitMat) TANKB.suitMat.emissiveIntensity = M && M.run === 0 ? 0.1 + 0.15 * br : 0;
    // the tank's bubbles: rising in a column from the capsule toward the top hatch, faster while the airlock's ride runs
    const ride = w.rail >= 0 && SIM.AIRLIFT && w.rail === SIM.AIRLIFT.id, sp = ride ? 0.5 : 0.08;
    const r = SIM.AIRLIFT, bm3 = new Matrix4(), q3 = new Quaternion(), s3 = new Vector3(), v3 = new Vector3();
    for (let i = 0; i < TANKB.bubs.length; i++) {
      const b = TANKB.bubs[i]; b.u = (b.u + sp * b.sp * rdt * (REDUCED ? 0.3 : 1)) % 1;
      const p = SIM.railPos(r, r.L * (0.05 + 0.6 * b.u));
      const sz = b.sz * (ride ? 1 : 0.7);
      bm3.compose(v3.set(WX(p[0] + b.x * 26 + Math.sin(clock * 1.3 + i) * 2), 4 + b.z * (DECK - 14), WZ(p[1])), q3, s3.set(sz, sz, sz)); TANKB.bub.setMatrixAt(i, bm3);
    }
    TANKB.bub.instanceMatrix.needsUpdate = true;
  };

  yield 0.342;
  // ============================================================
  // THE HALL AS A BUILDING (2026-12-01; play.js HP, HALL, SIMR, the brief's Update 58: the owner's "Yes, build it" on the
  // 3D plan, iCloud source-assets/vpinball/sketches/2026-12-01-hall-building/hallscene.js). Two floors: the hall floor
  // round the centrifuge, and THE CONTROL GALLERY (HP.deck out from the wall), a deck across the top and down the right,
  // its face one curve round the centrifuge (HP.faceR): navy steel panels, a hazard-striped lip, a row of amber lamps,
  // the four screens set into it. On the deck: the S I M lanes, the beacons (with the bumpers), the oxygen dial; the
  // railing along its lip from HP.stairs down to the doorway, its left wing open; its bottom edge, the drop, hazard
  // striped. THE SIMULATOR: its clear ramp from the mouth the left flipper faces, the capsule over its first stretch (the
  // ball rolls up into its hatch, waits inside while the mission is chosen, leaves by its nose), on up through the doorway
  // in the face. THE PUMP ROOM in the top-left corner, the loop's wireform over it on posts. THE ROOF HATCH. THE OXYGEN
  // LOCKER on the left wall. The tank's line's FLOOR HATCH. Every outline is the physics' own.
  // ============================================================
  const HALLB = { lamps: [], update: () => {}, info: {} };
  if (HPm) {
    const LB = new Map(), lput = (mat, geo) => { if (!LB.has(mat)) LB.set(mat, []); LB.get(mat).push(geo); return geo; };
    const DK = HPm.deck, FR = HPm.faceR, y02 = SIM.ROOMS[2].y0, H2 = (ly) => y02 + ly, CX = SIM.CF.hx, CY = SIM.CF.hy, NV = HALL_NAVY;
    const D2R = Math.PI / 180, at = (a, r) => [CX + (r == null ? FR : r) * Math.cos(a * D2R), CY - (r == null ? FR : r) * Math.sin(a * D2R)];
    const arcP = (a0, a1, r, step) => { const o = [], st = (a1 > a0 ? 1 : -1) * (step || 1.5); for (let a = a0; st > 0 ? a < a1 - 0.3 : a > a1 + 0.3; a += st) o.push(at(a, r)); o.push(at(a1, r)); return o; };
    const door = SIM.HALL.door, drop = SIM.HALL.drop, PUMP = SIM.HALL.pump, A_END = HPm.face[0];
    // the railing's end by the doorway: play.js runs its last stretch from there to the doorway's left side (a segment on
    // floor 1 ending at door[0] and starting on the face's circle)
    const RE = (() => { for (const q of SIM.SEG) if (q[7] === 1 && Math.hypot(q[2] - door[0][0], q[3] - door[0][1]) < 0.01 && Math.abs(Math.hypot(q[0] - CX, q[1] - CY) - FR) < 0.5) return Math.atan2(CY - q[1], q[0] - CX) / D2R; return 29; })();
    // the screens' gaps in the railing: each screen's half-length either side of its middle (the face runs on from its ends)
    const scrHalf = ((SIM.STANDS[2] && SIM.STANDS[2][4]) || 13) / FR / D2R;
    const gaps = HPm.screenA.map((a) => [a - scrHalf, a + scrHalf]);
    const pr = (mat, poly, y0, y1, opts) => { const g = new GB(); prism(g, poly, y0, y1, opts); return lput(mat, g.geo()); };
    const fp = (mat, poly, y0, y1, bev, opts) => { const g = new GB(); filletPrism(g, poly, y0, y1, bev, opts); return lput(mat, g.geo()); };
    const tube = (mat, pts, r, seg) => { const g = new GB(); tube3(g, pts, r, seg || 8, { caps: true }); return lput(mat, g.geo()); };
    const sweep = (mat, plan, prof, o) => { const g = new GB(); sweepFaces(g, plan, prof, o); return lput(mat, g.geo()); };
    const box = (mat, w, h, d, x, y, z, rotY) => lput(mat, placed(new RoundedBoxGeometry(w, h, d, 2, Math.min(1.2, w / 3, h / 3, d / 3)), x, y, z, rotY));
    const deckSh = [];       // shadows that fall on the deck: [draw, height over the deck, alpha]
    // a lamp of the gallery's own (the floor's inserts are under it): a lens and its halo, lit by HALLB.update
    // (instanced, a lens and a halo each: lit through their instance colours by HALLB.update)
    const lamp3 = (x, y, h, r, col) => {
      put('chrome', placed(flat(new TorusGeometry(r + 0.9, 0.9, 6, 24)), x, y, h + 0.35));
      inv('lamp', x, y, 'gallery lamp');
      const o = { x, y, h, r, c: new Color(col), cur: 0, tgt: 0, k: HALLB.lamps.length, dirty: true }; HALLB.lamps.push(o); return o;
    };
    // printed words on the gallery: cream on a dark band (over 6.7:1 on any ground), as the tank's and the gym's
    const word3 = (text, x, y, h, cap, rot) => {
      const c = cv(256, 64), g = c.getContext('2d'); g.font = '800 40px AscentInter, Inter, sans-serif';
      const tw = g.measureText(text).width + text.length * 6; c.width = Math.ceil(tw + 36);
      const g2 = c.getContext('2d'); g2.fillStyle = 'rgba(7,10,19,0.82)'; g2.beginPath(); g2.roundRect(2, 6, c.width - 4, 52, 10); g2.fill();
      g2.font = '800 40px AscentInter, Inter, sans-serif'; g2.fillStyle = '#FFF3DC'; g2.textBaseline = 'middle'; let px = 18; for (const ch of text) { g2.fillText(ch, px, 33); px += g2.measureText(ch).width + 6; }
      const t = ctex(c); t.anisotropy = maxAniso;
      const m = new Mesh(flat(new PlaneGeometry((cap * c.width) / 40, (cap * 64) / 40)), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.92, 0.92, 0.92), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.rotation.y = rot || 0; m.position.set(WX(x), h + 0.6, WZ(y)); m.renderOrder = 5; scene.add(m); return m;
    };

    // ======== THE CONTROL GALLERY: its block from the floor, its deck, its face ========
    // the deck's outline (floor 1): the roof's edge, the right wall, the drop to the doorway, the railing's last stretch,
    // the face round to its left end, the gallery's end against the pump room. The block under it stands on the floor-0
    // walls: the face (rad 4: a ball on the floor meets it FR - 4 from the hub), so the block's face is there and the deck
    // overhangs it by 4, its lip striped.
    const BF = FR - 3.7;      // (a hair behind the screens' fronts, FR - 4, which stand proud of it)
    const DP = [PUMP[1], [SIM.ROOMS[2].xr, PUMP[1][1]], drop[1], drop[0], door[0]].concat(arcP(RE, A_END, FR, 1.5), [PUMP[3], PUMP[2]]);
    const BP = [PUMP[1], [SIM.ROOMS[2].xr, PUMP[1][1]], drop[1], drop[0], door[0]].concat(arcP(RE, A_END, BF, 1.5), [PUMP[3], PUMP[2]]);
    HALLB.DP = DP;
    // the block: navy steel to the deck (its face gets the panels below, a hair in front of it)
    pr(NV.md, BP, 0, DK - 4, { top: false });
    castShadow((c) => { c.beginPath(); BP.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, DK, 0.6, null, H2(200));
    // the face: navy panels, a light band along each one's top and a shadowed seam at its edge (value, not line), rivets
    {
      const pc = cv(256, 512), g = pc.getContext('2d');
      const bg = g.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#4A6280'); bg.addColorStop(0.12, '#34495F'); bg.addColorStop(0.7, '#2A3B4F'); bg.addColorStop(1, '#1B2735'); g.fillStyle = bg; g.fillRect(0, 0, 256, 512);
      const sl = g.createLinearGradient(0, 0, 20, 0); sl.addColorStop(0, 'rgba(6,10,16,0.85)'); sl.addColorStop(0.3, 'rgba(6,10,16,0.5)'); sl.addColorStop(0.45, 'rgba(160,190,225,0.22)'); sl.addColorStop(1, 'rgba(160,190,225,0)'); g.fillStyle = sl; g.fillRect(0, 0, 20, 512);
      const sr = g.createLinearGradient(236, 0, 256, 0); sr.addColorStop(0, 'rgba(0,0,0,0)'); sr.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = sr; g.fillRect(236, 0, 20, 512);
      const hs = g.createLinearGradient(0, 300, 0, 322); hs.addColorStop(0, 'rgba(0,0,0,0)'); hs.addColorStop(0.5, 'rgba(0,0,0,0.38)'); hs.addColorStop(0.6, 'rgba(170,200,235,0.18)'); hs.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = hs; g.fillRect(0, 300, 256, 22);
      for (const [u, v] of [[34, 40], [222, 40], [34, 470], [222, 470], [34, 280], [222, 280]]) { const rg = g.createRadialGradient(u - 3, v - 3, 1, u, v, 10); rg.addColorStop(0, '#A9BCD0'); rg.addColorStop(0.55, '#4C6078'); rg.addColorStop(1, 'rgba(10,14,20,0)'); g.fillStyle = rg; g.beginPath(); g.arc(u, v, 10, 0, Math.PI * 2); g.fill(); }
      const ft = ctex(pc); ft.wrapS = RepeatWrapping; ft.anisotropy = maxAniso;
      // (in runs between the screens: each screen's console is set into the face there)
      const fg = new GB(), runs = []; { let lo = RE; for (const [g0, g1] of gaps.slice().sort((p, q) => p[0] - q[0])) { if (g0 > lo) runs.push([lo, g0]); lo = Math.max(lo, g1); } if (A_END > lo) runs.push([lo, A_END]); }
      for (const [a0, a1] of runs) {
        const P = arcP(a0, a1, BF - 0.15, 1), base = fg.p.length / 3;
        for (let i = 0; i < P.length; i++) {
          const nx = CX - P[i][0], ny = CY - P[i][1], nl = Math.hypot(nx, ny), u = (a0 + (a1 - a0) * i / (P.length - 1)) * D2R * BF / 22;
          fg.v(WX(P[i][0]), DK - 4, WZ(P[i][1]), nx / nl, 0, ny / nl, u, 1); fg.v(WX(P[i][0]), 0, WZ(P[i][1]), nx / nl, 0, ny / nl, u, 0);
          if (i) fg.quad(base + 2 * i - 2, base + 2 * i - 1, base + 2 * i + 1, base + 2 * i);
        }
      }
      lput(std({ map: ft, roughness: 0.44, metalness: 0.4 }), fg.geo());
      // the row of amber lamps along it, between the screens (they breathe with the centrifuge's spin: HALLB.update)
      const LP = []; for (let a = RE + 3; a <= A_END - 2; a += 7) if (!gaps.some(([g0, g1]) => a > g0 - 3 && a < g1 + 3)) LP.push(at(a, BF + 0.2));
      HALLB.faceLampMat = std({ color: 0x6A4410, emissive: 0xFFB43C, emissiveIntensity: 0.7, roughness: 0.3 });
      const im = new InstancedMesh(new SphereGeometry(2.6, 14, 8), HALLB.faceLampMat, LP.length);
      LP.forEach(([x, y], k) => { im.setMatrixAt(k, new Matrix4().makeTranslation(WX(x), 30, WZ(y))); inv('lamp', x, y, 'gallery face lamp'); }); scene.add(im);
      for (const [x, y] of LP) lput(NV.dk, placed(new CylinderGeometry(4.2, 4.2, 1.4, 16).rotateX(Math.PI / 2).lookAt(new Vector3(CX - x, 0, CY - y)), x, y, 30));
      inv('guide', 300, H2(150), 'gallery face');
    }
    // the deck: steel chequer plate (its canvas painted below, with the shadows of what stands on it)
    let DX0 = 1e9, DY0 = 1e9, DX1 = -1e9, DY1 = -1e9; for (const [x, y] of DP) { DX0 = Math.min(DX0, x); DX1 = Math.max(DX1, x); DY0 = Math.min(DY0, y); DY1 = Math.max(DY1, y); }
    DX0 -= 4; DY0 -= 4; DX1 += 4; DY1 += 4;
    const dkC = cv(1024, Math.round(1024 * (DY1 - DY0) / (DX1 - DX0))), dkT = ctex(dkC); dkT.anisotropy = maxAniso;
    { const g = new GB(), sg = new GB(); prism(g, DP, DK - 4, DK, { uvBox: [DX0, DY0, DX1 - DX0, DY1 - DY0], sideGB: sg }); scene.add(new Mesh(g.geo(), std({ map: dkT, roughness: 0.46, metalness: 0.5 }))); lput(NV.dk, sg.geo()); }
    inv('guide', 450, H2(60), 'gallery deck');
    // its lip, hazard striped: round the face (the railing on it, the open wing past it), the railing's last stretch, the drop
    const hazM = std({ map: HAZ, roughness: 0.45 });
    const lip = (plan) => { let L = 0; for (let i = 1; i < plan.length; i++) L += Math.hypot(plan[i][0] - plan[i - 1][0], plan[i][1] - plan[i - 1][1]); sweep(hazM, plan, () => boxProf(0.7, DK - 5, DK + 0.25), { uLen: L / 48 }); };
    lip(arcP(A_END, RE, FR + 0.3, 1.5)); lip([at(RE, FR + 0.3), door[0]]); lip([drop[0], drop[1]]);
    // ======== the railing on the lip, from the stairs (HP.stairs) down to the doorway, broken where the screens stand ========
    {
      const RH = 15, runs = []; let hi = HPm.stairs;
      for (const [g0, g1] of gaps.slice().sort((p, q) => q[0] - p[0])) { if (g1 < RE || g0 > hi) continue; if (hi - g1 > 1) runs.push(arcP(hi, g1, FR - 0.5, 1.5)); hi = g0; }
      if (hi - RE > 1) runs.push(arcP(hi, RE, FR - 0.5, 1.5).concat([door[0]]));
      for (const run of runs) {
        tube(M.chrome, run.map(([x, y]) => [x, y, DK + RH]), 1.6);
        tube(M.chrome, run.map(([x, y]) => [x, y, DK + RH * 0.5]), 1.0);
        let acc = 1e9; for (let i = 0; i < run.length; i++) { if (i) acc += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]); if (acc >= 24 || i === run.length - 1) { acc = 0; tube(M.chrome, [[run[i][0], run[i][1], DK], [run[i][0], run[i][1], DK + RH + 1]], 1.4); } }
        deckSh.push([(c) => { c.lineWidth = 3; c.beginPath(); run.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, RH, 0.35]);
      }
      inv('guide', 380, H2(160), 'gallery railing');
    }
    // ======== the doorway: a lintel over the flap's posts (the flap and its posts are the gates'), hazard striped ========
    {
      const [a, b] = door, ang = Math.atan2(b[1] - a[1], b[0] - a[0]), L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const g = new Mesh(new RoundedBoxGeometry(L + 6, 6, 5, 2, 1.4), [NV.dk, NV.dk, NV.lt, NV.dk, hazM, hazM]);
      g.position.set(WX((a[0] + b[0]) / 2), DK + 35, WZ((a[1] + b[1]) / 2)); g.rotation.y = -ang; scene.add(g);
      deckSh.push([(c) => { c.lineWidth = 6; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }, 37, 0.4]);
    }
    // ======== THE S I M LANES on the deck: posts on the guides' ends (the guides are the walls'), a lamp in each, its letter ========
    {
      const LN = SIM.LANES.find((q) => q.room === 2);
      for (const wl of SIM.DRAW.walls) if (wl.kind === 'lane' && wl.room === 2) {
        for (const p of [wl.pts[0], wl.pts[wl.pts.length - 1]]) { tube(M.chrome, [[p[0], p[1], DK], [p[0], p[1], DK + 22]], 2.6, 12); acorn(p[0], p[1], DK + 22, 3.3); }
        deckSh.push([(c) => { c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(wl.pts[0][0], wl.pts[0][1]); c.lineTo(wl.pts[1][0], wl.pts[1][1]); c.stroke(); }, 20, 0.45]);
      }
      if (LN) { HALLB.lanes = LN.x.map((x, i) => { const o = lamp3(x, LN.y, DK, 7.5, '#46D7FF'); word3(LN.word[i], x, LN.y + 17, DK, 7); return o; }); }
    }
    // ======== THE OXYGEN DIAL on the deck: twelve lamps round it (the ball's air), the centrifuge's g needle in it ========
    {
      const [ox, oly] = HALL_DIAL, oy = H2(oly);
      const dc = cv(256, 256), dg = dc.getContext('2d'), gr = dg.createRadialGradient(118, 112, 8, 128, 128, 128); gr.addColorStop(0, '#22303E'); gr.addColorStop(1, '#0B1118'); dg.fillStyle = gr; dg.fillRect(0, 0, 256, 256);
      dg.fillStyle = 'rgba(230,240,255,0.7)'; for (let k = 0; k <= 10; k++) { const a = Math.PI * 0.75 + k * Math.PI * 1.5 / 10; dg.save(); dg.translate(128, 128); dg.rotate(a); dg.fillRect(60, -2.5, k % 5 ? 12 : 20, 5); dg.restore(); }
      const dm = new Mesh(flat(new CircleGeometry(27, 48)), std({ map: ctex(dc), roughness: 0.4 })); dm.position.set(WX(ox), DK + 0.5, WZ(oy)); scene.add(dm);
      put('chrome', placed(flat(new TorusGeometry(27.6, 1.6, 8, 48)), ox, oy, DK + 0.8));
      HALLB.o2 = Array.from({ length: 12 }, (_, i) => lamp3(ox + Math.sin(i * Math.PI / 6) * 21.5, oy - Math.cos(i * Math.PI / 6) * 21.5, DK + 0.3, 3, '#57D38C'));
      word3('OXYGEN', ox, oy + 38, DK, 6);
    }
    // ======== THE PUMP ROOM: the block that closes the top-left corner, under the loop's wire; pipes and vents on its roof ========
    {
      const PH = HALL_PUMP_H;
      fp(NV.dk, PUMP, 0, PH, 2.5);
      castShadow((c) => { c.beginPath(); PUMP.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, PH, 0.55, null, H2(150));
      const pipeRed = std({ color: 0xA8382C, roughness: 0.4, metalness: 0.4 }), steel = std({ color: 0x9AA6AE, roughness: 0.28, metalness: 0.85 });
      for (const [x, m] of [[54, pipeRed], [66, steel], [78, pipeRed]]) tube(m, [[x, H2(16), PH + 4.5], [x, H2(190), PH + 4.5], [x - 2, H2(206), PH + 4.2], [x - 4, H2(226), PH + 3.6]], 4, 12);
      for (let y = 36; y <= 186; y += 50) box(NV.lt, 38, 2, 7, 66, H2(y), PH + 1);
      for (const [x, y] of [[124, 52], [124, 112]]) { box(NV.md, 30, 6, 40, x, H2(y), PH + 3); for (let k = -2; k <= 2; k++) box(M.gun, 24, 1, 3, x, H2(y + k * 7), PH + 6.4); }
      inv('guide', 100, H2(120), 'pump room');
    }
    // ======== THE LOOP's WIREFORM: off its clear lower stretch (solidRamp's plates), two rails under the ball and two guides
    // at its sides, banked into its turns, on the ball's own centre line; posts down to the pump room's roof where it runs
    // over it, a bracket from the pump room's side where it climbs beside it, and its end lying on the deck ========
    if (!GLANE) {
      const r = SIM.LOOP, PH = HALL_PUMP_H, pts = rp(r, 4, Math.max(0, (r.skirtIn || 30) - 6), r.L), n = pts.length;
      const P = pts.map((p) => new Vector3(WX(p[0]), p[2] + R, WZ(p[1])));
      const Tn = P.map((p, i) => P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
      const sideH = (t) => new Vector3(t.z, 0, -t.x).normalize();
      let bank = P.map((p, i) => clamp(Tn[Math.min(n - 1, i + 3)].clone().sub(Tn[Math.max(0, i - 3)]).dot(sideH(Tn[i])) * 3, -0.35, 0.35));
      for (let k = 0; k < 4; k++) bank = bank.map((b, i) => (bank[Math.max(0, i - 1)] + b + bank[Math.min(n - 1, i + 1)]) / 3);
      const F = P.map((p, i) => { const t = Tn[i], s = sideH(t), nn = t.clone().cross(s).normalize(); if (nn.y < 0) nn.negate(); const b = bank[i];
        return { s: s.clone().multiplyScalar(Math.cos(b)).addScaledVector(nn, -Math.sin(b)), n: nn.clone().multiplyScalar(Math.cos(b)).addScaledVector(s, Math.sin(b)) }; });
      const atw = (i, a, c) => P[i].clone().addScaledVector(F[i].s, a).addScaledVector(F[i].n, c);
      const toG = (v) => [v.x + 300, v.z + 1500, v.y];
      for (const [a, c] of [[7, -15], [-7, -15], [17, 3], [-17, 3]]) tube(M.chrome, P.map((_, i) => toG(atw(i, a, c))), 1.6);
      // the pump room's edge nearest a point (a bracket's footing), and whether a point stands over its roof
      const nearPump = (x, y) => { let best = null; for (let i = 0; i < PUMP.length; i++) { const a = PUMP[i], b = PUMP[(i + 1) % PUMP.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1), px = a[0] + dx * u, py = a[1] + dy * u, d = Math.hypot(x - px, y - py); if (!best || d < best.d) best = { d, x: px, y: py }; } return best; };
      let acc = 99, lastB = -1e9;
      // (on the deck the posts stand where the physics has them: SIM.HALL.loopPosts, each the wire's point nearest one)
      const deckAt = new Set((SIM.HALL.loopPosts || []).map(([px, py]) => { let bi = 1, bd = 1e9; for (let i = 1; i < n; i++) { const [x, y] = toG(atw(i, 0, -16.5)), d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; bi = i; } } return bi; }));
      for (let i = 1; i < n; i++) {
        acc += P[i].distanceTo(P[i - 1]);
        const m = atw(i, 0, -16.5), [x, y] = toG(m), base = inPoly(PUMP, x, y) ? PH : inPoly(DP, x, y) ? DK : -1;
        if (base >= 0) {
          // (on the pump room's roof; along the top of the gallery, on its deck, 2026-12-01: the wire runs on there, raised)
          if (base === DK ? !deckAt.has(i) : (acc < 44 || m.y - base < 6 || i > n - 4)) continue; acc = 0;
          tube(M.chrome, [toG(atw(i, 9, -15)), toG(atw(i, -9, -15))], 1.3, 6);
          tube(M.satin, [[x, y, base], [x, y, m.y]], 2, 8); put('chrome', placed(new CylinderGeometry(4.6, 4.6, 1.6, 16), x, y, base + 0.8));
          if (base === DK) deckSh.push([(c) => { c.beginPath(); c.arc(x, y, 2.5, 0, Math.PI * 2); c.fill(); c.lineWidth = 5; c.beginPath(); c.moveTo(x, y); c.lineTo(x + LX * (m.y - DK) * 0.01, y); c.stroke(); }, m.y - DK, 0.4]);
          inv('post', x, y, base === DK ? 'loop wire post (on the gallery)' : 'loop wire post (on the pump room)');
        } else if (!inPoly(DP, x, y) && pts[i][3] > (r.lowIn || 0) + 10 && m.y > 34 && pts[i][3] - lastB > 60) {
          // beside the pump room, over the open floor: an arm from its side at the wire's height (a ball on the floor
          // passes under it), a post on the pump room's edge
          const e = nearPump(x, y); if (!e || e.d > 46) continue; lastB = pts[i][3];
          const ex = e.x + (e.x - x) / (e.d || 1) * 3, ey = e.y + (e.y - y) / (e.d || 1) * 3;
          tube(M.chrome, [toG(atw(i, 9, -15)), toG(atw(i, -9, -15))], 1.3, 6);
          tube(M.satin, [[ex, ey, PH], [ex, ey, m.y + 1]], 2, 8); tube(M.chrome, [[ex, ey, m.y], [x, y, m.y]], 1.6, 8);
          shadowSeg.push([ex, ey, x, y, m.y, 4, 0.3]); inv('post', ex, ey, 'loop wire bracket (on the pump room)');
        }
      }
      // where it runs over the open floor its shadow falls on the floor; over the deck, on the deck
      for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i]; if (inPoly(DP, b[0], b[1])) deckSh.push([(c) => { c.lineWidth = 30; c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }, Math.max(1, (a[2] + b[2]) / 2 + R - DK), 0.16]);
        else shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + R, 26, 0.22]); }
      // its end lies on the deck: two chrome feet under its rails
      { const i = n - 1; for (const a of [9, -9]) { const v = atw(i, a, -15), [x, y] = toG(v); put('chrome', placed(new CylinderGeometry(3.2, 3.6, Math.max(0.8, v.y - DK), 12), x, y, DK + Math.max(0.8, v.y - DK) / 2)); } }
      inv('guide', r.X[r.n >> 1], r.Y[r.n >> 1], 'loop wireform');
    }
    // ======== THE G-LANE (trio-div, 2026-12-08, Space Cadet's division: the loop's wire is a lane on the floor up the left wall,
    // as the fuel tanks' feed chute). Its walls on the physics' own line (SIM.HALL.glane, chuteWalls: R + 7 out, radius 5): from
    // the mouth's flare up the wall and round THE KICKER's cup at its top as one wall, red as the pump room's pipes, a stadium in
    // section. Its rollovers' lamps (1G 2G 3G) are the floor's inserts between them (buildHall). The cup at its top lies flush
    // with the floor: a dark well in a chrome ring, an amber ring lit while it holds the ball, the kicker's plunger rising as it
    // throws the ball up over the pump room onto the gallery (no wire: the throw flies, and nothing stands on the deck) ========
    const LAMPM = (hex, k) => std({ color: new Color(hex).multiplyScalar(0.25), emissive: new Color(hex), emissiveIntensity: k == null ? 0.6 : k, roughness: 0.3 });
    const PO = (m) => { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m; };
    const flush = (m, geo, x, y, z) => { const o = new Mesh(flat(geo), m); o.position.set(WX(x), z, WZ(y)); scene.add(o); return o; };
    if (GLANE) {
      const r = SIM.LOOP, HW = 5, ZT = 24, WAL = rimShade(std({ color: 0xC23A2C, roughness: 0.42, metalness: 0.35 }), 0.45);
      const dens = (U) => { const o = []; for (let i = 0; i < U.length; i++) { const a = U[i]; o.push(a); if (i < U.length - 1) { const b = U[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(d / 3); for (let j = 1; j < k; j++) o.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); } } return o; };
      const Ur = dens(GLANE.L.concat(GLANE.cap.slice(1, -1)).concat(GLANE.R.slice().reverse()));
      { const g = new GB(); sweepFaces(g, Ur, () => pillProf(HW, -HW, ZT), { smooth: true }); lput(WAL, g.geo()); }
      // (a light band along its top, an edge made of value: without it the red wall read as a hose from the flippers. Amber,
      // the hall's lamp colour: cream, as first, was 1.7% of the room's parts and all of it beige)
      { const g = new GB(); sweepFaces(g, Ur, () => boxProf(2.2, ZT - 0.4, ZT + 0.5)); lput(std({ color: 0xF0B04A, roughness: 0.32, metalness: 0.15 }), g.geo()); }
      for (const e of [Ur[0], Ur[Ur.length - 1]]) { lput(WAL, placed(new CylinderGeometry(HW, HW, ZT - HW, 16), e[0], e[1], (ZT - HW) / 2)); lput(WAL, placed(new SphereGeometry(HW, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), e[0], e[1], ZT - HW)); }
      for (let i = 1; i < Ur.length; i++) { const a = Ur[i - 1], b = Ur[i]; shadowSeg.push([a[0], a[1], b[0], b[1], ZT / 2, 2 * HW + 4, 0.25]); }
      { const cp = SIM.railPos(r, r.kickS), cx = cp[0], cy = cp[1];
        flush(PO(std({ color: 0x0C0F12, roughness: 0.9, metalness: 0.1 })), new CircleGeometry(16.6, 40), cx, cy, 0.02);
        flush(PO(M.chrome.clone()), new RingGeometry(15.6, 18.4, 48), cx, cy, 0.04);
        const ringM = PO(LAMPM('#FFB43C', 0.15)); flush(ringM, new RingGeometry(11.5, 14.5, 36), cx, cy, 0.03);
        const pl = new Mesh(new CylinderGeometry(6, 6, 10, 20), M.chrome); pl.position.set(WX(cx), -5.2, WZ(cy)); scene.add(pl);
        HALLB.glCup = { ringM, pl, cur: 0 }; inv('moving', cx, cy, 'G-lane kicker'); }
      inv('guide', r.X[r.n >> 3], r.Y[r.n >> 3], 'G-lane');
      HALLB.info.glane = { kickS: +r.kickS.toFixed(1), wallPts: Ur.length };
    }
    // ======== THE CENTRIFUGE's FLOOR CUP (trio-div): the hole the cup comes round over, flush in the floor, a chrome lip, a
    // hazard ring, an amber ring in it lit as the way up (breathing while it is the next shot, steady while it holds the ball) ====
    if (CFHOLE) {
      const s = CFHOLE;
      decal(HOLE, s.x, s.y, s.cap + 0.6);
      flush(PO(M.chrome.clone()), new RingGeometry(s.cap - 0.2, s.cap + 2.4, 56), s.x, s.y, 0.05);
      flush(PO(std({ map: HAZ_RING, roughness: 0.45 })), new RingGeometry(s.cap + 2.4, s.cap + 9, 64, 1), s.x, s.y, 0.04);
      const ringM = PO(LAMPM('#FFB43C', 0.15)); flush(ringM, new RingGeometry(s.cap - 6, s.cap - 3, 40), s.x, s.y, 0.35);
      HALLB.cfHole = { ringM, cur: 0 };
    }
    // ======== THE ROOF HATCH: where the centrifuge throws you up into the rocket. Round, on the roof slab over the hall's top
    // left (the plan's, near x 196), a hazard ring round its dark mouth, amber lamps round that; it stands into the pad's
    // apron under its funnel (nothing rolls there) and keeps to the slab's edge on the hall's side ========
    {
      const RY = -2 + 14, hxr = 196, rad = 28, cy0 = RY - rad - 2, top = SLAB_H + 6;
      fp(NV.md, Array.from({ length: 48 }, (_, k) => { const a = k / 48 * Math.PI * 2; return [hxr + Math.cos(a) * rad, cy0 + Math.sin(a) * rad]; }), 0, top, 3);
      const hole = new Mesh(flat(new CircleGeometry(16, 40)), new MeshBasicMaterial({ map: HOLE, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); hole.position.set(WX(hxr), top + 0.3, WZ(cy0)); scene.add(hole);
      { const m = new Mesh(flat(new RingGeometry(16, 23, 64, 1)), std({ map: HAZ_RING, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(WX(hxr), top + 0.2, WZ(cy0)); scene.add(m); }
      put('chrome', placed(flat(new TorusGeometry(16.5, 1.8, 10, 48)), hxr, cy0, top + 0.4));
      HALLB.roofLampMat = std({ color: 0x6A4410, emissive: 0xFFB43C, emissiveIntensity: 0.8, roughness: 0.3 });
      const im = new InstancedMesh(new SphereGeometry(2.3, 12, 8), HALLB.roofLampMat, 10);
      for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; im.setMatrixAt(k, new Matrix4().makeTranslation(WX(hxr + Math.cos(a) * 25.5), top + 1, WZ(cy0 + Math.sin(a) * 25.5))); } scene.add(im);
      HALLB.roofGlow = new Mesh(flat(new PlaneGeometry(90, 90)), glowMat('#FFD9A0', 0.18)); HALLB.roofGlow.position.set(WX(hxr), top + 2, WZ(cy0)); HALLB.roofGlow.renderOrder = 6; scene.add(HALLB.roofGlow);
      castShadow((c) => { c.beginPath(); c.arc(hxr, cy0, rad, 0, Math.PI * 2); c.fill(); }, top, 0.5, null, -20);
      deckSh.push([(c) => { c.beginPath(); c.arc(hxr, cy0, rad, 0, Math.PI * 2); c.fill(); c.fillRect(40, -20, 520, 32); }, top - DK, 0.4]);
      inv('hole', hxr, cy0, 'roof hatch');
    }
    // ======== THE TANK'S WAY IN: a hatch in the floor at the top of the right inlane, its lid swung open flat beside it ========
    {
      const [fx, fly] = HPm.hatch, fy = H2(fly);
      decal(HOLE, fx, fy, 15);
      { const m = new Mesh(flat(new RingGeometry(15, 21.5, 48, 1)), std({ map: HAZ_RING, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(WX(fx), 0.35, WZ(fy)); m.renderOrder = 1; scene.add(m); }
      put('chrome', placed(flat(new TorusGeometry(15.4, 1.3, 8, 40)), fx, fy, 0.8));
      // the lid: hinged on the hatch's right, swung over until it lies open on the floor (a ball rolls over it)
      const lid = new Group(); lid.position.set(WX(fx + 16), 1.2, WZ(fy)); lid.rotation.z = -Math.PI * 0.985; scene.add(lid);
      const lm = new Mesh(new CylinderGeometry(14.5, 14.5, 2, 36), NV.lt); lm.position.x = -15.5; lid.add(lm);
      const lh = new Mesh(new CylinderGeometry(5, 5, 2.4, 24), M.chrome); lh.position.set(-15.5, 1.1, 0); lid.add(lh);
      put('chrome', placed(new CylinderGeometry(1.6, 1.6, 22, 10).rotateX(Math.PI / 2), fx + 16, fy, 1.6));
      HALLB.hatchGlow = new Mesh(flat(new PlaneGeometry(64, 64)), glowMat('#FFD25A', 0.25)); HALLB.hatchGlow.position.set(WX(fx), 1.4, WZ(fy)); HALLB.hatchGlow.renderOrder = 2; scene.add(HALLB.hatchGlow);
      inv('hole', fx, fy, 'tank line hatch');
    }
    // ======== THE OXYGEN LOCKER: a navy cabinet on the left wall over the canister. Its body stands on the canister's hood (a
    // wall in the physics, from the side wall down to the canister's post), a shallow roof over it; open on the cup's side,
    // so the canister standing in it (the physics' post) is seen from the flippers, over its cup ========
    {
      const s = SIM.SAUCERS.find((q) => q.room === 2 && q.kind === 'can'), xl = SIM.ROOMS[2].xl;
      if (s && !HPm.canAt) {      // (trio-div: the canister stands free in the hall's lower centre, HP.canAt: no locker)
        const a = [xl, s.y - 56], b = [s.x + 10, s.y - 40], H = 62, ux = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), uy = (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
        // its back: on the hood's line, as thick as the hood (its rad), to the roof
        fp(NV.dk, [[a[0], a[1] - 3], [b[0] + ux * 2 + uy * 3, b[1] + uy * 2 - ux * 3], [b[0] + ux * 2 - uy * 3, b[1] + uy * 2 + ux * 3], [a[0], a[1] + 3]], 0, H - 4, 1.4);
        // its roof: over the canister, its edge over the cup's side of it; a hazard band along the edge, a green strip under it
        const roof = [[a[0], a[1] - 4], [b[0] + ux * 6, b[1] + uy * 6 - 4], [b[0] + ux * 6 - uy * 9, b[1] + uy * 6 + ux * 9], [a[0], a[1] + 9 / ux]];
        fp(NV.md, roof, H - 5, H, 1.6);
        const e0 = roof[3], e1 = roof[2], ea = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]), eL = Math.hypot(e1[0] - e0[0], e1[1] - e0[1]);
        { const m = new Mesh(new RoundedBoxGeometry(eL - 2, 1.6, 4, 2, 0.7), hazM); m.position.set(WX((e0[0] + e1[0]) / 2), H + 0.5, WZ((e0[1] + e1[1]) / 2)); m.rotation.y = -ea; scene.add(m); }
        HALLB.lockerMat = new MeshBasicMaterial({ color: new Color('#57D38C').multiplyScalar(0.2), toneMapped: false });
        { const m = new Mesh(new PlaneGeometry(eL - 8, 2.4), HALLB.lockerMat); m.position.set(WX((e0[0] + e1[0]) / 2 - ux * 0), H - 3, WZ((e0[1] + e1[1]) / 2) + 0.15); m.rotation.y = -ea; scene.add(m); }
        // its side on the wall
        box(NV.dk, 3, H - 4, 9 / ux + 4, xl + 1.5, a[1] + (9 / ux - 4) / 2, (H - 4) / 2);
        castShadow((c) => { c.beginPath(); roof.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, H, 0.45, null, s.y - 30);
        // a strut from its top out to the loading ramp's high end (the ramp's other hanger is on the wall below it)
        { const L0 = SIM.LOAD, sv = L0.L * 0.9, p = SIM.railPos(L0, sv), q = SIM.railPos(L0, sv + 4), tl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / tl, ny = -(q[0] - p[0]) / tl;
          const sd = nx < 0 ? 1 : -1, ex = p[0] + nx * sd * 36, ey = p[1] + ny * sd * 36, top = [b[0] + ux * 3, b[1] + uy * 3, H - 3];
          tube(M.chrome, [top, [ex, ey, p[2] - 6]], 2.1, 10); tube(M.chrome, [[ex, ey, p[2] - 6], [p[0] - nx * sd * 33, p[1] - ny * sd * 33, p[2] - 6]], 1.6, 8);
          shadowSeg.push([top[0], top[1], ex, ey, (H + p[2]) / 2, 5, 0.3]); }
        HALLB.locker = s;
        inv('guide', (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 'oxygen locker');
      }
    }
    // ======== THE SIMULATOR: its clear ramp from the mouth the left flipper faces, through the capsule, up to the doorway ========
    {
      const r = SIM.SIMR, Pr = (sv) => SIM.railPos(r, clamp(sv, 0, r.L)), clear = M.hallFloor;
      const pts = rp(r, 3, 0, r.faceS), plan = pts.map((p) => [p[0], p[1]]), S = (i) => pts[i][3], Z = (i) => pts[i][2];
      const LANE = 28;            // the lane's walls on the floor (play.js: either side of the ramp, from its mouth to past the face)
      const hwF = (sv) => (sv < 16 ? r.mouth - (r.mouth - 21) * ss(0, 16, sv) : 21);
      // its floor: a steel flap flush at the mouth, then clear plastic, up to the doorway (beyond it, the deck)
      const k0 = pts.findIndex((p) => p[3] > 10);
      sweep(M.steel, plan.slice(0, k0 + 1), (i) => boxProf(hwF(S(i)), Z(i) - 1.4, Z(i) + 0.3));
      { const g = new GB(); sweepFaces(g, plan.slice(k0), (i) => boxProf(hwF(S(i + k0)) - 0.5, Z(i + k0) - 2.5, Z(i + k0))); put('simFloor', g.geo()); }
      // its sides, the physics' own: the mouth's side rails, the skirts to where it clears the floor, the lane's walls to the
      // face; clear plastic down to the floor (a ball on the floor meets them, never rolls under the ramp), a chrome rail on top
      const plate = (a, b, off, top, mat) => { const q = pts.filter((p) => p[3] >= a - 0.01 && p[3] <= b + 0.01); if (q.length < 2) return; const pl = q.map((p) => [p[0], p[1]]);
        for (const sd of [1, -1]) { const g = new GB(); sweepFaces(g, pl, (i) => boxProf(0.6, 0, top(q[i]), sd * off)); put(mat, g.geo());
          if (mat === 'simWall') { const Lq = laterals(pl, false); const g2 = new GB(); tube3(g2, q.map((p, i) => [p[0] + Lq[i][2] * sd * off, p[1] + Lq[i][3] * sd * off, top(p) + 0.6]), 1.4, 6, { caps: true }); put('chrome', g2.geo()); } } };
      for (const g0 of r.gate) { const g1 = [g0[0] + r.t0[0] * r.side, g0[1] + r.t0[1] * r.side]; const g = new GB(); sweepFaces(g, [g0, g1], () => boxProf(1.3, 0, 22)); put('simWall', g.geo());
        { const g2 = new GB(); tube3(g2, [[g0[0], g0[1], 22.6], [g1[0], g1[1], 22.6]], 1.4, 6, { caps: true }); put('chrome', g2.geo()); }
        put('chrome', placed(new CylinderGeometry(4, 4, 26, 14), g0[0], g0[1], 13)); put('rubberRed', placed(flat(new TorusGeometry(5.5, 2.4, 10, 22)), g0[0], g0[1], 9)); acorn(g0[0], g0[1], 26, 3.6); }
      plate(r.skirtIn, r.lowIn, r.skirtW, (p) => Math.max(22, p[2] + R), 'simWall');
      plate(r.lowIn, r.faceS, LANE - 0.6, (p) => p[2] + 12, 'simWall');
      // where one set of sides steps in to the next: a short plate across the step
      for (const [sv, a, b] of [[r.skirtIn, r.mouth, r.skirtW], [r.lowIn, r.skirtW, LANE - 0.6]]) { const p = Pr(sv), q = Pr(sv + 3), tl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / tl, ny = -(q[0] - p[0]) / tl;
        for (const sd of [1, -1]) { const g = new GB(); sweepFaces(g, [[p[0] + nx * sd * a, p[1] + ny * sd * a], [p[0] + nx * sd * b, p[1] + ny * sd * b]], () => boxProf(0.6, 0, 22)); put('simWall', g.geo()); } }
      for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (b[3] > r.lowIn) shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + 6, 2 * LANE, 0.4]); }
      // chevrons on its floor past the capsule, lamps: dark glass, a cyan chase as the capsule launches (HALLB.update)
      { const chevAt = []; for (let sv = r.lowIn + 30; sv < r.faceS - 24; sv += 40) chevAt.push(sv);
        const cm = new MeshBasicMaterial({ map: CHEV, transparent: true, depthWrite: false, alphaTest: 0.05, toneMapped: false }), im = new InstancedMesh(flat(new PlaneGeometry(24, 24)), cm, chevAt.length);
        chevAt.forEach((sv, k) => { const p = Pr(sv), q = Pr(sv + 4), m2 = new Mesh(); m2.position.set(WX(p[0]), p[2] + 0.5, WZ(p[1])); m2.rotation.order = 'YXZ'; m2.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]);
          m2.rotateZ(Math.atan2(q[2] - p[2], Math.hypot(q[0] - p[0], q[1] - p[1]))); m2.updateMatrix(); im.setMatrixAt(k, m2.matrix); im.setColorAt(k, new Color(0, 0, 0)); inv('lamp', p[0], p[1], 'simulator chevron'); });
        im.renderOrder = 4; im.frustumCulled = false; scene.add(im); HALLB.simChev = { im, s: chevAt }; }
      inv('guide', r.X[r.n >> 1], r.Y[r.n >> 1], 'simulator ramp');

      // ---- THE CAPSULE: a re-entry pod over the ramp's first stretch, the ramp running through it. Its axis is the line
      // that best fits the ball's own path there (the ball rides inside it, clear of its bore all the way); its hatch, the
      // wide end, faces the left flipper, its lower lip under the ramp's surface; its nose is open: the launch sends the
      // ball out of it, on up the ramp. On six legs over a hazard plate in the lane ----
      const s0 = 6, s1 = (r.lowIn || 70) + 6, NS = 32, smp = [];
      for (let k = 0; k <= NS; k++) { const p = Pr(s0 + (s1 - s0) * k / NS); smp.push(new Vector3(WX(p[0]), p[2] + R, WZ(p[1]))); }
      const C0 = smp.reduce((a, v) => a.add(v), new Vector3()).multiplyScalar(1 / smp.length);
      let D = smp[NS].clone().sub(smp[0]).normalize();
      for (let it = 0; it < 24; it++) { const nd = new Vector3(); for (const v of smp) { const d = v.clone().sub(C0); nd.addScaledVector(d, d.dot(D)); } D = nd.normalize(); }
      if (D.dot(smp[NS].clone().sub(smp[0])) < 0) D.negate();
      const tA = smp[0].clone().sub(C0).dot(D), tB = smp[NS].clone().sub(C0).dot(D), A = C0.clone().addScaledVector(D, tA), Lp = tB - tA;
      let dev = 0; for (const v of smp) { const d = v.clone().sub(C0); dev = Math.max(dev, d.sub(D.clone().multiplyScalar(d.dot(D))).length()); }
      const rB0 = 24, rB1 = Math.max(19.5, R + dev + 2.5), rI = (t) => rB0 + (rB1 - rB0) * t;
      const OUT = [[25.5, 0], [30, 0.02], [31, 0.06], [31, 0.2], [29.6, 0.46], [26.8, 0.66], [24.4, 0.82], [rB1 + 2.6, 0.95], [rB1 + 2.2, 1]];
      const rO = (t) => { for (let k = 1; k < OUT.length; k++) if (t <= OUT[k][1]) { const a = OUT[k - 1], b = OUT[k], u = (t - a[1]) / (b[1] - a[1] || 1); return a[0] + (b[0] - a[0]) * u; } return OUT[OUT.length - 1][0]; };
      const hold = Pr(r.holdS), tH = clamp(new Vector3(WX(hold[0]), hold[2] + R, WZ(hold[1])).sub(A).dot(D) / Lp, 0.3, 0.8), tw0 = tH - 0.09, tw1 = tH + 0.09;
      HALLB.info = { s0, s1, axisLen: +Lp.toFixed(1), dev: +dev.toFixed(2), bore: [rB0, +rB1.toFixed(1)], tHold: +tH.toFixed(2), pitch: +(Math.asin(D.y) / D2R).toFixed(1) };
      const g = new Group(); g.position.copy(A); g.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), D); scene.add(g);
      const latheSeg = (ta, tb, f, mat) => { const q = []; const N2 = Math.max(2, Math.ceil((tb - ta) * 40)); for (let k = 0; k <= N2; k++) { const t = ta + (tb - ta) * k / N2; q.push(new Vector2(f(t), t * Lp)); } const m = new Mesh(new LatheGeometry(q, 64), mat); g.add(m); return m; };
      const pod = std({ color: 0xECE4D0, roughness: 0.32, metalness: 0.05 });
      latheSeg(0, tw0, rO, pod); latheSeg(tw1, 1, rO, pod);
      // the window band, round the ball's seat: dark glass you see the waiting ball through, a chrome frame either side
      const glass = new MeshPhysicalMaterial({ color: 0x1A2A38, transparent: true, opacity: 0.42, roughness: 0.06, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, depthWrite: false, side: DoubleSide });
      latheSeg(tw0, tw1, (t) => rO(t) - 0.4, glass).renderOrder = 7;
      for (const t of [tw0, tw1]) { const m = new Mesh(new TorusGeometry(rO(t) - 0.2, 1.1, 8, 56), M.satin); m.rotation.x = Math.PI / 2; m.position.y = t * Lp; g.add(m); }
      // its bore: dark, lit cyan from inside while the mission is being chosen (HALLB.update); open at the window
      HALLB.liner = std({ color: 0x0D141B, roughness: 0.8, side: BackSide, emissive: 0x46D7FF, emissiveIntensity: 0 });
      latheSeg(0, tw0 - 0.005, rI, HALLB.liner); latheSeg(tw1 + 0.005, 1, rI, HALLB.liner);
      // the red band; rivets round the heat shield's shoulder
      { const t0 = 0.26, t1 = 0.33; latheSeg(t0, t1, (t) => rO(t) + 0.3, std({ color: 0xC8362C, roughness: 0.4 })); }
      { const im = new InstancedMesh(new SphereGeometry(1.3, 8, 6), M.steel, 14); for (let k = 0; k < 14; k++) { const a = k / 14 * Math.PI * 2, rr = rO(0.12) + 0.4; im.setMatrixAt(k, new Matrix4().makeTranslation(Math.cos(a) * rr, 0.12 * Lp, Math.sin(a) * rr)); } g.add(im); }
      // the hatch's rim, lit (the start shot); the nose's chrome muzzle
      HALLB.hatchMat = std({ color: 0x1F6D80, emissive: 0x46D7FF, emissiveIntensity: 0.4, roughness: 0.25 });
      { const m = new Mesh(new TorusGeometry(rB0 + 0.6, 2.6, 12, 64), HALLB.hatchMat); m.rotation.x = Math.PI / 2; m.position.y = 0.6; g.add(m); }
      { const m = new Mesh(new TorusGeometry(rB1 + 1.3, 1.6, 10, 56), M.chrome); m.rotation.x = Math.PI / 2; m.position.y = Lp; g.add(m); }
      mergeGroup(g);
      HALLB.hatchGlow2 = new Mesh(flat(new PlaneGeometry(90, 90)), glowMat('#46D7FF', 0)); { const p0 = Pr(0); HALLB.hatchGlow2.position.set(WX(p0[0]), 0.9, WZ(p0[1])); } HALLB.hatchGlow2.renderOrder = 2; scene.add(HALLB.hatchGlow2);
      // the six legs: from feet in the lane (beside the ramp's floor, inside its walls) up to the pod's belly
      const UPv = new Vector3(0, 1, 0), Sd = new Vector3().crossVectors(D, UPv).normalize(), Nd = new Vector3().crossVectors(Sd, D).normalize(); if (Nd.y < 0) Nd.negate();
      const tg = (v) => [v.x + 300, v.z + 1500, v.y];
      for (const t of [0.5, 0.72, 0.92]) for (const sd of [1, -1]) {
        const rr = rO(t), c = 17 / rr, top = A.clone().addScaledVector(D, t * Lp).addScaledVector(Sd, rr * c * sd).addScaledVector(Nd, -rr * Math.sqrt(1 - c * c));
        if (top.y < 8) continue;
        const foot = top.clone().addScaledVector(Sd, 6.5 * sd); foot.y = 1.6; const mid = foot.clone().lerp(top, 0.55);
        tube(M.satin, [tg(foot), tg(mid)], 2.5, 10); tube(M.chrome, [tg(mid), tg(top)], 1.6, 10);
        lput(NV.dk, placed(new CylinderGeometry(3.4, 3.8, 1.6, 16), foot.x + 300, foot.z + 1500, 0.8));
      }
      // the hazard plate under it, in the lane (under the ramp's clear floor)
      { const q = pts.filter((p) => p[3] >= 8 && p[3] <= s1 + 6), pl = q.map((p) => [p[0], p[1]]); let L = 0; for (let i = 1; i < pl.length; i++) L += Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]);
        sweep(std({ map: HAZ, roughness: 0.5 }), pl, () => boxProf(LANE - 1.5, 0.1, 0.5), { uLen: L / 40 }); }
      // its shadow on the floor
      { const a2 = tg(A), b2 = tg(A.clone().addScaledVector(D, Lp)); shadowSeg.push([a2[0], a2[1], b2[0], b2[1], 40, 58, 0.5]); }
      // (harness: a section through its axis, for the side view of the hatch's lip and the ball inside; and the numbers)
      { const mats = []; g.traverse((o) => { if (o.material && !Object.values(M).includes(o.material)) mats.push(o.material); });
        HALLB.podCut = { mats, A: A.clone(), Sd: Sd.clone() };
        // the hatch's lowest point against the ramp's surface under it (and the floor), and the bore's clearance round the ball
        let lip = 1e9, lipAt = null; for (let k = 0; k < 72; k++) { const a = k / 72 * Math.PI * 2, q = A.clone().addScaledVector(Sd, Math.cos(a) * (rB0 + 0.6 + 2.6)).addScaledVector(Nd, Math.sin(a) * (rB0 + 0.6 + 2.6)); if (q.y < lip) { lip = q.y; lipAt = q; } }
        const lg = tg(lipAt); let sNear = 0, dN = 1e9; for (const p of rp(r, 1, 0, 40)) { const d = Math.hypot(p[0] - lg[0], p[1] - lg[1]); if (d < dN) { dN = d; sNear = p[3]; } }
        const zr = lg[1] > r.Y[0] && Math.hypot(lg[0] - r.X[0], lg[1] - r.Y[0]) < 40 && dN > 20 ? 0 : SIM.railPos(r, sNear)[2];
        let clr = 1e9; for (let k = 0; k <= 60; k++) { const sv = s0 + (s1 - s0) * k / 60, p = Pr(sv), v = new Vector3(WX(p[0]), p[2] + R, WZ(p[1])), t = v.clone().sub(A).dot(D) / Lp; if (t < 0 || t > 1) continue; const d = v.clone().sub(A).sub(D.clone().multiplyScalar(t * Lp)).length(); clr = Math.min(clr, rI(t) - d - R); }
        Object.assign(HALLB.info, { hatchLipH: +lip.toFixed(1), surfaceUnderLip: +zr.toFixed(1), lipUnderSurface: lip <= zr + 0.01, boreClearance: +clr.toFixed(2) }); }
      inv('moving', hold[0], hold[1], 'simulator capsule');
    }
    // ======== the deck's plate, painted: chequer plate, dark steel, and the shadows of what stands on it ========
    {
      const c = dkC, g = c.getContext('2d'), k = c.width / (DX1 - DX0), X = (x) => (x - DX0) * k, Y = (y) => (y - DY0) * k;
      g.fillStyle = '#26323F'; g.fillRect(0, 0, c.width, c.height);
      let sd = 17; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
      for (let y = DY0; y < DY1; y += 26) for (let x = DX0; x < DX1; x += 26) { const v = 1 + (rnd() - 0.5) * 0.08; g.fillStyle = 'rgb(' + [38, 50, 63].map((q) => Math.round(q * v)).join(',') + ')'; g.fillRect(X(x) + 1, Y(y) + 1, 26 * k - 2, 26 * k - 2); }
      for (let y = DY0 + 6.5, j = 0; y < DY1; y += 13, j++) for (let x = DX0 + 6.5 + (j % 2) * 6.5, i = 0; x < DX1; x += 13, i++) {
        g.save(); g.translate(X(x), Y(y)); g.rotate((i + j) % 2 ? Math.PI / 4 : -Math.PI / 4);
        const gr = g.createLinearGradient(0, -2.4 * k, 0, 2.4 * k); gr.addColorStop(0, '#5A6E84'); gr.addColorStop(1, '#151D27'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 4.6 * k, 1.3 * k, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
      // (SHADOWS: only their contact, the shadow map casts the rest)
      for (const [fn, h0, a0] of deckSh) { const h = SHD.on ? Math.min(h0, 1.5) : h0, a = SHD.on ? Math.min(0.6, a0 * 0.95) : a0;
        g.save(); g.filter = 'blur(' + ((SHD.on ? 2 : 2 + h * 0.2) * k).toFixed(1) + 'px)'; g.setTransform(k, 0, 0, k, (-DX0 + LX * h) * k, (-DY0 + LY * h) * k); g.fillStyle = g.strokeStyle = 'rgba(0,0,0,' + a + ')'; fn(g); g.restore(); }
      // the beacons' shadows (each a disc as wide as its rim, from its dome's height)
      // (SHADOWS: only the contact round each one's foot)
      for (const b of bumps) if (b.hallB) { const hb = SHD.on ? 1.5 : 40; g.save(); g.filter = 'blur(' + ((SHD.on ? 2.5 : 9) * k).toFixed(1) + 'px)'; g.setTransform(k, 0, 0, k, (-DX0 + LX * hb) * k, (-DY0 + LY * hb) * k); g.fillStyle = 'rgba(0,0,0,' + (SHD.on ? 0.45 : 0.5) + ')'; g.beginPath(); g.arc(b.x, b.y, SHD.on ? 26 : 23, 0, Math.PI * 2); g.fill(); g.restore(); }
      // a soft light band along the deck's lip (its edge catching the light: value, not line)
      g.save(); g.setTransform(k, 0, 0, k, -DX0 * k, -DY0 * k); g.strokeStyle = 'rgba(170,200,235,0.08)'; g.lineWidth = 6; g.beginPath(); arcP(RE, A_END, FR - 3, 2).forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.restore();
      dkT.needsUpdate = true;
    }
    // ======== the gallery's lamps, instanced ========
    { const N = HALLB.lamps.length, Q = new Quaternion(), k0 = new Color(0, 0, 0);
      const lens = new InstancedMesh(flat(new CircleGeometry(1, 28)), new MeshBasicMaterial({ toneMapped: false }), N);
      const halo = new InstancedMesh(flat(new PlaneGeometry(5, 5)), new MeshBasicMaterial({ map: GLOW, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), N);
      HALLB.lamps.forEach((o, k) => { lens.setMatrixAt(k, new Matrix4().compose(new Vector3(WX(o.x), o.h + 0.45, WZ(o.y)), Q, new Vector3(o.r, 1, o.r))); halo.setMatrixAt(k, new Matrix4().compose(new Vector3(WX(o.x), o.h + 0.9, WZ(o.y)), Q, new Vector3(o.r, 1, o.r))); lens.setColorAt(k, k0); halo.setColorAt(k, k0); });
      lens.frustumCulled = halo.frustumCulled = false; halo.renderOrder = 6; scene.add(lens, halo); HALLB.lens = lens; HALLB.halo = halo; }
    // ======== merge ========
    for (const [mat, list] of LB) { const m = new Mesh(merge(list), mat); if (mat.transparent) m.renderOrder = 7; scene.add(m); }
  }
  // each frame: the gallery's lamps (the S I M lanes, the oxygen dial), the capsule's hatch and bore, the simulator's
  // chevrons, the face's lamps and the roof hatch's (they breathe with the centrifuge's spin), the cup's glow and shadow
  HALLB.update = (w, t, rdt) => {
    if (!HPm) return;
    const g = w.g, M = g.M && g.M[2], st2 = SIM.misStep ? SIM.misStep(w, 2) : null, open = hallOpenT(w), won = w.phase === 'won';
    const part = won || !M || M.menu ? '' : st2 ? st2.part : open ? 'up' : 'start', br = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6);
    if (HALLB.lanes) HALLB.lanes.forEach((o, i) => { o.tgt = g.lanesH && g.lanesH[i] ? 1 : part === 'lanes' ? 0.3 * br : 0.12; });
    if (HALLB.o2) { const o2 = Math.max(0, g.o2), nO = Math.ceil(o2 / (SIM.K.O2_MAX / 12) - 1e-6), low = o2 <= SIM.K.O2_LOW && !won, bo = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
      HALLB.o2.forEach((o, i) => { o.tgt = i < nO ? (low && i === nO - 1 ? bo : 1) : 0.06; o.col = low ? '#E0574A' : '#57D38C'; }); }
    let lit = false;
    for (const o of HALLB.lamps) {
      const was = o.cur; o.cur = REDUCED ? o.tgt : o.cur < o.tgt ? Math.min(o.tgt, o.cur + rdt / 0.06) : Math.max(o.tgt, o.cur - rdt / 0.14);
      if (o.col && o.col !== o.colNow) { o.colNow = o.col; o.c.set(o.col); o.dirty = true; }
      if (o.cur === was && !o.dirty) continue; o.dirty = false; lit = true;
      HALLB.lens.setColorAt(o.k, ladC.copy(o.c).multiplyScalar(0.18 + 1.1 * o.cur)); HALLB.halo.setColorAt(o.k, ladC.copy(o.c).multiplyScalar(0.55 * o.cur));
    }
    if (lit) { HALLB.lens.instanceColor.needsUpdate = true; HALLB.halo.instanceColor.needsUpdate = true; }
    // the capsule: its hatch's rim breathes while it is the start shot, steady while it holds the ball (the menu open); its
    // bore lit cyan while it holds the ball
    const SR = SIM.SIMR, held = w.rail === SR.id && w.simHold >= 0, hT = part === 'start' ? br : M && M.menu ? 1 : 0.25;
    HALLB.hK = HALLB.hK == null || REDUCED ? hT : HALLB.hK + clamp(hT - HALLB.hK, -rdt / 0.2, rdt / 0.1);
    HALLB.hatchMat.emissiveIntensity = 0.3 + 1.6 * HALLB.hK; HALLB.hatchGlow2.material.opacity = 0.35 * HALLB.hK;
    HALLB.lK = clamp((HALLB.lK || 0) + (held ? rdt / 0.25 : -rdt / 0.5), 0, 1); HALLB.liner.emissiveIntensity = 0.5 * HALLB.lK;
    // its ramp's chevrons: a cyan chase up the ramp as it launches; breathing, dim, while the simulator is the next shot
    if (HALLB.simChev) { const C2 = HALLB.simChev, n = C2.s.length, ride = w.rail === SR.id && !held && w.rs_ > SR.holdS, next = part === 'start' || part === 'beacons', head = REDUCED ? -1 : (clock * 2.4) % 1 * (n + 2);
      for (let k = 0; k < n; k++) { const v = ride ? 1 : next ? (head < 0 ? 0.5 : 0.25 + 0.5 * Math.max(0, 1 - Math.abs(k - head) / 1.5)) : 0; ladC.set('#46D7FF').multiplyScalar(0.08 + 1.4 * v); C2.im.setColorAt(k, ladC); }
      C2.im.instanceColor.needsUpdate = true; }
    // the face's lamps and the roof hatch's: steady amber, brighter while the centrifuge spins
    if (HALLB.faceLampMat) HALLB.faceLampMat.emissiveIntensity = 0.55 + 1.1 * beat;
    if (HALLB.roofLampMat) { HALLB.roofLampMat.emissiveIntensity = 0.6 + 1.6 * beat; HALLB.roofGlow.material.opacity = 0.16 + 0.4 * beat; }
    // the oxygen locker's strip: lit with its canister
    if (HALLB.locker) { const c = cans[HALLB.locker.i]; if (c && c.lit != null) HALLB.lockerMat.color.set('#57D38C').multiplyScalar(0.18 + 1.0 * Math.max(0, c.lit)); }
    // the cup: lit inside as it spins; its shadow on whatever is under it, the floor or the deck
    if (CFB.cupGlow) CFB.cupGlow.material.opacity = 0.18 + 0.5 * beat;
    if (CFB.shadow) { const cp = SIM.cupPos(w.cfA), on = inPoly(HALLB.DP, cp[0] + LX * (CFH.cupB - HPm.deck), cp[1] + LY * (CFH.cupB - HPm.deck)), base = on ? HPm.deck : 0, up = CFH.cupB - base;
      CFB.shadow.position.set(WX(cp[0] + LX * up), base + 0.55, WZ(cp[1] + LY * up)); const sz = 1 + up * 0.004; CFB.shadow.scale.set(sz, 1, sz * 1.08); }
    if (CFB.pedMat) CFB.pedMat.emissiveIntensity = 0.5 + 1.2 * beat;
    // (trio-div) the G-lane's kicker: its ring breathing while the G-lane is the next shot, lit while it holds the ball; the
    // plunger rising with the ball as it throws it. The floor cup: breathing while it is the way up, steady while it holds the ball
    const stp = (cur, tgt) => (REDUCED ? tgt : cur < tgt ? Math.min(tgt, cur + rdt / 0.06) : Math.max(tgt, cur - rdt / 0.3));
    if (HALLB.glCup) { const C2 = HALLB.glCup, r = SIM.LOOP, onL = w.rail === r.id, inCup = onL && w.feedHold >= 0, up = onL && w.feedDone ? w.rs_ - r.kickS : -1;
      C2.cur = stp(C2.cur, inCup ? 1 : part === 'loop' ? 0.3 + 0.45 * br : 0.06); C2.ringM.emissiveIntensity = 0.15 + 1.7 * C2.cur;
      C2.pl.position.y = up >= 0 && up < 60 ? -5.2 + Math.min(20, up * 0.6) : -5.2; }
    if (HALLB.cfHole) { const C2 = HALLB.cfHole; C2.cur = stp(C2.cur, w.hold === CFHOLE.i ? 1 : part === 'up' ? 0.3 + 0.6 * br : open ? 0.35 : 0.06); C2.ringM.emissiveIntensity = 0.15 + 1.7 * C2.cur; }
  };
  yield 0.363;
  // ============================================================
  // THE ENGINES AS A BUILDING (2026-12-02; play.js EP and ENG, the owner on the 3D plan: "The engines looks really, really
  // good", iCloud source-assets/vpinball/sketches/2026-12-02-engines-building/padscene.js). Two floors: the engine bay (the
  // flippers and the rules kit) and THE TANK SKIRT (floor 1), a deck at EP.deck hung under the fuel tank's dome across the
  // top, between the dome's rim and its own rim, which slopes down from the two vent stacks to the I G N lanes, its only way
  // down. Its face (a wall on the bay's floor) all along its rim: navy panels, amber lamps, a yellow lip; a railing on the
  // deck along the two sloped stretches; the drop between them, hazard striped; the lanes' guides, posts and lamps on the
  // deck. THE DOME, the fuel tank's cream bottom with its red stripe, and its HATCH, the way up: hinged on its right edge,
  // its door swings over and lies back on the dome at liftoff, and its ring lights. THE VENT STACKS in the top corners: the
  // left carries the left vent's grille (built with the standups); the right an arch at its foot over its hole and a door at
  // the deck's height onto the fuel line's landing. THE LOX LINE and THE FUEL LINE, the plan's wireforms, walled down to the
  // deck where the physics walls them; the fork's switch, which turns at liftoff. THE UMBILICAL ARMS from the launch tower
  // outside the walls, which swing away when BLUE is done; THE THROTTLE's levers; THE OXYGEN LOCKER and the chute's hatch.
  // Every outline is the physics' own, and nothing solid stands where a ball rolls: a wall the physics has but no free ball
  // can reach (the LOX line's fork is one enclosure) is drawn only where no ball riding the other branch passes through it.
  // ============================================================
  const ENGB = { lamps: [], update: () => {}, info: {}, flash: null };
  if (ENGm) {
    const EP = ENGm, ENG = SIM.ENG, DK = EP.deck, y3 = SIM.ROOMS[3].y0, E3 = (ly) => y3 + ly, P3 = (p) => [p[0], E3(p[1])], D2R = Math.PI / 180, KK = SIM.K;
    const RE = SIM.RAMP_E, RD = SIM.LOX_DOWN, RF = SIM.RAMP_F, FORK = RE.forkS;
    const LB = new Map(), lput = (mat, geo) => { if (!LB.has(mat)) LB.set(mat, []); LB.get(mat).push(geo); return geo; };
    const pr = (mat, poly, y0, y1, opts) => { const g = new GB(); prism(g, poly, y0, y1, opts); return lput(mat, g.geo()); };
    const fp = (mat, poly, y0, y1, bev, opts) => { const g = new GB(); filletPrism(g, poly, y0, y1, bev, opts); return lput(mat, g.geo()); };
    const tube = (mat, pts, r, seg) => { const g = new GB(); tube3(g, pts, r, seg || 8, { caps: true }); return lput(mat, g.geo()); };
    const sweep = (mat, plan, prof, o) => { const g = new GB(); sweepFaces(g, plan, prof, o); return lput(mat, g.geo()); };
    const bake = (mat, geo, x, y, h, rotY) => lput(mat, placed(geo, x, y, h, rotY));
    const deckSh = [];       // shadows that fall on the deck: [draw, height over the deck, alpha]
    // the plan's palette (padscene.js MAT): hazard yellow, the stacks' plate steel, dark steel, the launch tower's red, hoses
    const MT = {
      yellow: std({ color: 0xE8B322, roughness: 0.38, metalness: 0.2 }), steelPl: std({ color: 0x7D8A96, roughness: 0.32, metalness: 0.85 }),
      steelDk: std({ color: 0x3B464D, roughness: 0.4, metalness: 0.7 }), truss: std({ color: 0xB8352B, roughness: 0.42, metalness: 0.3 }),
      hose: std({ color: 0x141518, roughness: 0.75 }), haz: std({ map: HAZ, roughness: 0.45 }), dark: std({ color: 0x05070A, roughness: 0.9 }),
      darkIn: std({ color: 0x07090C, roughness: 0.9, side: BackSide }), plateDS: std({ color: 0x2A3644, roughness: 0.5, metalness: 0.4, side: DoubleSide }),
      steelPlDS: std({ color: 0x7D8A96, roughness: 0.32, metalness: 0.85, side: DoubleSide }), hazDS: std({ map: HAZ, roughness: 0.45, side: DoubleSide }), darkDS: std({ color: 0x05070A, roughness: 0.9, side: DoubleSide }),
    };
    const SAT = M.satin, NV = { dk: M.navyDk, md: M.navyMd, lt: M.navyLt };
    // a lamp on the deck (the I G N lanes'): a lens and its halo, instanced, lit by ENGB.update
    const lamp3 = (x, y, h, r, col) => {
      put('chrome', placed(flat(new TorusGeometry(r + 0.9, 0.9, 6, 24)), x, y, h + 0.35)); inv('lamp', x, y, 'deck lamp');
      const o = { x, y, h, r, c: new Color(col), cur: 0, tgt: 0, k: ENGB.lamps.length, dirty: true }; ENGB.lamps.push(o); return o;
    };
    // printed words on the deck: cream on a dark band (over 6.7:1 on any ground), as the hall's
    const word3 = (text, x, y, h, cap, rot) => {
      const c = cv(256, 64), g = c.getContext('2d'); g.font = '800 40px AscentInter, Inter, sans-serif';
      const tw = g.measureText(text).width + text.length * 6; c.width = Math.ceil(tw + 36);
      const g2 = c.getContext('2d'); g2.fillStyle = 'rgba(7,10,19,0.82)'; g2.beginPath(); g2.roundRect(2, 6, c.width - 4, 52, 10); g2.fill();
      g2.font = '800 40px AscentInter, Inter, sans-serif'; g2.fillStyle = '#FFF3DC'; g2.textBaseline = 'middle'; let px = 18; for (const ch of text) { g2.fillText(ch, px, 33); px += g2.measureText(ch).width + 6; }
      const t = ctex(c); t.anisotropy = maxAniso;
      const m = new Mesh(flat(new PlaneGeometry((cap * c.width) / 40, (cap * 64) / 40)), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.92, 0.92, 0.92), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.rotation.y = rot || 0; m.position.set(WX(x), h + 0.6, WZ(y)); m.renderOrder = 5; scene.add(m); ENGB.words = (ENGB.words || []).concat([[text, x, y]]); return m;
    };
    // the rides' balls, for keeping one ride's parts clear of a ball riding another (the LOX line's two branches cross at the
    // fork): every 1.5 along each, its centre in world space
    const RIDE = [];
    for (const r of [RE, RD, RF]) for (let sv = 0; sv <= r.L; sv += 1.5) { const p = SIM.railPos(r, sv); RIDE.push({ r, s: sv, v: new Vector3(WX(p[0]), p[2] + R, WZ(p[1])) }); }
    // whose balls a part of ride r (at path length sv) must keep clear of: not its own, and not where the main line runs on
    // into the down branch (they are one path there)
    const AV = {
      main: RIDE.filter((b) => b.r === RF), up: RIDE.filter((b) => b.r === RF || (b.r === RD && b.s >= 6)),
      down: RIDE.filter((b) => b.r === RF || (b.r === RE && b.s >= FORK + 6)), fuel: RIDE.filter((b) => b.r !== RF),
    };
    const avoidOf = (r, sv) => (r === RF ? AV.fuel : r === RD ? AV.down : sv >= FORK ? AV.up : AV.main);
    const clearOf = (v, list, rad) => { const lim = (R + rad + 0.3) ** 2; for (const b of list) { const dx = b.v.x - v.x, dz = b.v.z - v.z; if (dx * dx + dz * dz > lim) continue; if (b.v.distanceToSquared(v) < lim) return false; } return true; };
    // a ball on the bay's floor: where its centre can be (clear of every floor-0 wall and post by the ball's radius), and
    // whether a part at (x, y) is out of reach of every such ball (none within rr)
    const F0S = SIM.SEG.filter((q) => (q[7] == null || q[7] < 0 || q[7] === 0) && q[4] !== 3 && q[4] !== 4 && Math.max(q[1], q[3]) > y3 - 60 && Math.min(q[1], q[3]) < y3 + 1060);
    const F0C = SIM.CIRC.filter((c) => (c[5] == null || c[5] < 0 || c[5] === 0) && c[3] !== 2 && c[1] > y3 - 100 && c[1] < y3 + 1100);
    const floorFree = (x, y) => {
      if (x < 40 || x > 560) return false;
      for (const q of F0S) { const dx = q[2] - q[0], dy = q[3] - q[1], l2 = dx * dx + dy * dy || 1e-9; let u = ((x - q[0]) * dx + (y - q[1]) * dy) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u; const ex = x - q[0] - dx * u, ey = y - q[1] - dy * u; if (ex * ex + ey * ey < (R + (q[6] || 0) - 0.3) ** 2) return false; }
      for (const c of F0C) { const ex = x - c[0], ey = y - c[1]; if (ex * ex + ey * ey < (R + c[2] - 0.3) ** 2) return false; }
      return true;
    };
    const floorSafe = (x, y, rr) => { for (let dy = -rr; dy <= rr; dy += 2) for (let dx = -rr; dx <= rr; dx += 2) if (dx * dx + dy * dy <= rr * rr && floorFree(x + dx, y + dy)) return false; return true; };
    const DPw = ENG.deckPoly, onDeck = (x, y) => inPoly(DPw, x, y);
    // a ball on the skirt (floor 1): its drawn floor. Past the rim (in a lane's gap, where the physics keeps it on floor 1 to
    // ENG.dropY) it falls off the lip: from the deck as its centre passes the rim, to the bay's floor at ENG.dropY
    const rimYat = (x) => { const r = EP.rim; if (x <= r[0][0]) return r[0][1]; for (let i = 1; i < r.length; i++) if (x <= r[i][0]) return r[i - 1][1] + (r[i][1] - r[i - 1][1]) * (x - r[i - 1][0]) / (r[i][0] - r[i - 1][0]); return r[r.length - 1][1]; };
    // (it rolls over the lip's corner, 4.5 out from the rim (the face and its yellow lip), its centre on a circle round it, so
    // it never sinks into the face; clear of the corner, it drops; the physics puts it on the floor at ENG.dropY, and the
    // renderer's fall (ballFall) carries it the rest of the way down)
    const dropL = ENG.dropY - y3;
    ENGB.deckH = (x, y) => { const ly = y - y3, d = ly - (rimYat(x) + 4.5); if (d <= 0) return DK; if (d < R) return DK + Math.sqrt(R * R - d * d) - R; return Math.max(0, DK - R - (d - R) * 8); };

    // ======== THE DOME: the fuel tank's cream bottom, part of a sphere bulging down from the slab to the deck (the plan's:
    // centre CH under the playfield, its rim on the deck the physics' arc round EP.domeC) ========
    const DC = EP.domeC, CH = -300, RS2 = EP.domeR * EP.domeR + (DK - CH) * (DK - CH), YTOP = 14;
    const domeRim = (x) => ENG.domeRim(x), domeH = (x, ly) => { const d2 = RS2 - (x - DC[0]) ** 2 - (ly - DC[1]) ** 2; return d2 <= 0 ? -1e9 : CH + Math.sqrt(d2); };
    {
      const dc = cv(1024, 256), g = dc.getContext('2d'), w = 1024, h = 256;
      g.fillStyle = '#857D6B'; g.fillRect(0, 0, w, h);
      const sh = g.createLinearGradient(0, 0, 0, h); sh.addColorStop(0, 'rgba(255,255,255,.06)'); sh.addColorStop(1, 'rgba(0,0,0,.30)'); g.fillStyle = sh; g.fillRect(0, 0, w, h);
      g.fillStyle = '#86241C'; g.fillRect(0, 128, w, 30);
      // its panels' seams and rivets, as value: a darker groove with a light edge beside it
      for (let x = 0; x <= w; x += w / 14) { g.fillStyle = 'rgba(60,52,40,.42)'; g.fillRect(x - 1, 0, 2, h); g.fillStyle = 'rgba(255,248,230,.10)'; g.fillRect(x + 1, 0, 2, h); }
      for (const y of [60, 128, 158, 210]) { g.fillStyle = 'rgba(60,52,40,.42)'; g.fillRect(0, y - 1, w, 2); g.fillStyle = 'rgba(255,248,230,.10)'; g.fillRect(0, y + 1, w, 2); }
      g.fillStyle = 'rgba(60,50,38,.55)';
      for (let x = 0; x <= w; x += w / 14) for (let y = 6; y < h; y += 12) { g.beginPath(); g.arc(x + 5, y, 1.6, 0, 7); g.fill(); }
      for (const y of [60, 210]) for (let x = 4; x < w; x += 12) { g.beginPath(); g.arc(x, y + 5, 1.6, 0, 7); g.fill(); }
      const tex = ctex(dc); tex.anisotropy = maxAniso;
      const nx = 104, ny = 24, pos = [], uv = [], ind = [], HT = 170;
      for (let i = 0; i <= nx; i++) { const x = 40 + 520 * i / nx, yr = domeRim(x);
        for (let j = 0; j <= ny; j++) { const ly = yr + (YTOP - yr) * j / ny, hh = Math.max(DK, domeH(x, ly)); pos.push(WX(x), hh, WZ(E3(ly))); uv.push((x - 40) / 520, (hh - DK) / (HT - DK)); } }
      const [hx0, hly0, hr0] = EP.hatch, hh0 = domeH(hx0, hly0), inHatch = (k) => Math.hypot(pos[3 * k] - WX(hx0), pos[3 * k + 1] - hh0, pos[3 * k + 2] - WZ(E3(hly0))) < hr0 - 0.5;
      for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const a = i * (ny + 1) + j, b = a + ny + 1; if (!(inHatch(a) || inHatch(b) || inHatch(a + 1))) ind.push(a, b, a + 1); if (!(inHatch(b) || inHatch(b + 1) || inHatch(a + 1))) ind.push(b, b + 1, a + 1); }
      const geo = new BufferGeometry(); geo.setAttribute('position', new Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new Float32BufferAttribute(uv, 2)); geo.setIndex(ind); geo.computeVertexNormals();
      const dm = new Mesh(geo, std({ color: 0xE2E0DA, map: tex, roughness: 0.5, metalness: 0.2, side: DoubleSide })); scene.add(dm); ENGB.domeMat = dm.material;
      // its rim on the deck, a steel ring; its girth band where it meets the slab; its ends over the side walls closed
      { const P = []; for (let x = 44; x <= 556; x += 4) P.push([x, E3(domeRim(x)), DK + 1.5]); tube(MT.steelPl, P, 2.6); }
      { const P = []; for (let x = 40; x <= 560; x += 4) P.push([x, E3(YTOP) - 1, domeH(x, YTOP) - 1.2]); tube(MT.steelDk, P, 3.2, 10); }
      for (const x of [40, 560]) { const gb = new GB(), yr = domeRim(x), N = 10, nx2 = x < 300 ? -1 : 1, ids = [];
        for (let j = 0; j <= N; j++) { const ly = YTOP + (yr - YTOP) * j / N; ids.push(gb.v(WX(x), Math.max(DK, domeH(x, ly)), WZ(E3(ly)), nx2, 0, 0), gb.v(WX(x), 0, WZ(E3(ly)), nx2, 0, 0)); }
        for (let j = 0; j < N; j++) gb.quad(ids[2 * j], ids[2 * j + 1], ids[2 * j + 3], ids[2 * j + 2]); lput(MT.plateDS, gb.geo()); }
      // its shadow on the deck along its rim (it leans back from the deck: a soft dark band at its foot)
      deckSh.push([(c) => { c.beginPath(); for (let x = 40; x <= 560; x += 8) c.lineTo(x, E3(domeRim(x)) - 6); c.lineTo(560, E3(-40)); c.lineTo(40, E3(-40)); c.closePath(); c.fill(); }, 10, 0.32]);
      inv('guide', 300, E3(40), 'dome');
    }
    // ======== THE HATCH on the dome, the way up: a collar out of the skin along its normal, a dark bore, a yellow ring with
    // amber lamps, and its door, hinged on its right edge (the line comes in from the left and in front), which swings over
    // at liftoff and lies back on the dome ========
    {
      const [hx, hly, hr] = EP.hatch, hh = domeH(hx, hly), RS = Math.sqrt(RS2), n = new Vector3(0, (hh - CH) / RS, (hly - DC[1]) / RS).normalize();
      const g = new Group(); g.position.set(WX(hx), hh, WZ(E3(hly))); g.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), n); scene.add(g);
      g.add(atPos(new Mesh(new CylinderGeometry(hr + 3, hr + 7, 14, 48, 1, true), MT.steelPlDS), 0, 5, 0));
      g.add(atPos(new Mesh(new CylinderGeometry(hr, hr, 30, 40, 1, true), MT.darkIn), 0, -2, 0));
      g.add(atPos(new Mesh(flat(new CircleGeometry(hr, 40)), MT.dark), 0, -10, 0));
      // (the dome is cut under the collar: a dark ring just under its skin closes the gap between the bore and the collar)
      g.add(atPos(new Mesh(flat(new RingGeometry(hr - 2, hr + 8, 48, 1)), MT.dark), 0, -1.3, 0));
      g.add(atPos(new Mesh(flat(new TorusGeometry(hr + 4, 3, 12, 48)), MT.yellow), 0, 12, 0));
      const lampMat = std({ color: 0x6A4410, emissive: 0xFFB43C, emissiveIntensity: 0.25, roughness: 0.3 });
      const im = new InstancedMesh(new SphereGeometry(2.6, 12, 8), lampMat, 12); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; im.setMatrixAt(k, new Matrix4().makeTranslation(Math.cos(a) * (hr + 11), 9, Math.sin(a) * (hr + 11))); } g.add(im);
      // the door: a disc in the dome's cream, a handwheel on it; its pivot on the collar's right edge, at the collar's top
      const piv = new Group(); piv.position.set(hr + 2, 13, 0); g.add(piv);
      const doorMat = std({ color: 0x8A8270, roughness: 0.45, metalness: 0.25 });
      piv.add(atPos(new Mesh(new CylinderGeometry(hr + 2, hr + 2, 4, 40), doorMat), -(hr + 2), 0, 0));
      piv.add(atPos(new Mesh(flat(new TorusGeometry(14, 2.2, 8, 32)), MT.steelDk), -(hr + 2), 3, 0));
      for (let k = 0; k < 3; k++) { const sp = new Mesh(new BoxGeometry(28, 1.8, 2.2), MT.steelDk); sp.position.set(-(hr + 2), 3, 0); sp.rotation.y = k * Math.PI / 3; piv.add(sp); }
      for (const z of [-14, 14]) g.add(atPos(new Mesh(new CylinderGeometry(3, 3, 10, 12).rotateX(Math.PI / 2), M.chrome), hr + 2, 13, z));
      const glow = new Mesh(flat(new PlaneGeometry(90, 90)), glowMat('#FFD9A0', 0.08)); glow.position.set(0, 16, 0); glow.renderOrder = 6; g.add(glow);
      Object.assign(ENGB, { hatchPiv: piv, hatchLamp: lampMat, hatchGlow: glow, hatchOpen: 0 });
      ENGB.info.hatch = { x: hx, y: hly, h: +hh.toFixed(1), n: [0, +n.z.toFixed(3), +n.y.toFixed(3)] };
      inv('hole', hx, E3(hly), 'dome hatch');
    }

    // ======== THE TANK SKIRT: its block from the floor (its face 2.7 out from the rim, the physics' face), its deck ========
    const RW = EP.rim.map(P3), LRm = laterals(RW, false);
    const rimOut = RW.map((p, i) => [p[0] - LRm[i][0] * 2.7, p[1] - LRm[i][1] * 2.7]);
    const S0 = EP.stacks[0], S1 = EP.stacks[1], topW = []; for (let x = 40; x <= 560; x += 5) topW.push([x, E3(domeRim(x))]);
    const DPo = topW.concat([[560, E3(S1[1])], [S1[0], E3(S1[1])]], rimOut.slice().reverse(), [[S0[0], E3(S0[1])], [40, E3(S0[1])]]);
    pr(NV.md, DPo, 0, DK - 4, { top: false });
    castShadow((c) => { c.beginPath(); DPo.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, DK, 0.6, null, E3(150));
    inv('guide', 300, E3(160), 'skirt face');
    // the face: navy panels, a light band along each one's top and a shadowed seam at its edge (value, not line), rivets
    {
      const pc = cv(256, 512), g = pc.getContext('2d');
      const bg = g.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#4A6280'); bg.addColorStop(0.12, '#34495F'); bg.addColorStop(0.7, '#2A3B4F'); bg.addColorStop(1, '#1B2735'); g.fillStyle = bg; g.fillRect(0, 0, 256, 512);
      const sl = g.createLinearGradient(0, 0, 20, 0); sl.addColorStop(0, 'rgba(6,10,16,0.85)'); sl.addColorStop(0.3, 'rgba(6,10,16,0.5)'); sl.addColorStop(0.45, 'rgba(160,190,225,0.22)'); sl.addColorStop(1, 'rgba(160,190,225,0)'); g.fillStyle = sl; g.fillRect(0, 0, 20, 512);
      const sr = g.createLinearGradient(236, 0, 256, 0); sr.addColorStop(0, 'rgba(0,0,0,0)'); sr.addColorStop(1, 'rgba(0,0,0,0.35)'); g.fillStyle = sr; g.fillRect(236, 0, 20, 512);
      for (const [u, v] of [[34, 40], [222, 40], [34, 470], [222, 470]]) { const rg = g.createRadialGradient(u - 3, v - 3, 1, u, v, 10); rg.addColorStop(0, '#A9BCD0'); rg.addColorStop(0.55, '#4C6078'); rg.addColorStop(1, 'rgba(10,14,20,0)'); g.fillStyle = rg; g.beginPath(); g.arc(u, v, 10, 0, Math.PI * 2); g.fill(); }
      const ft = ctex(pc); ft.wrapS = RepeatWrapping; ft.anisotropy = maxAniso;
      const fg = new GB(), Lf = laterals(rimOut, false); let acc = 0;
      for (let i = 0; i < rimOut.length; i++) {
        if (i) acc += Math.hypot(rimOut[i][0] - rimOut[i - 1][0], rimOut[i][1] - rimOut[i - 1][1]);
        const nx = -Lf[i][2], ny = -Lf[i][3], px = rimOut[i][0] + nx * 0.15, py = rimOut[i][1] + ny * 0.15;
        fg.v(WX(px), DK - 4, WZ(py), nx, 0, ny, acc / 22, 1); fg.v(WX(px), 0, WZ(py), nx, 0, ny, acc / 22, 0);
        if (i) fg.quad(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i);
      }
      lput(std({ map: ft, roughness: 0.44, metalness: 0.4 }), fg.geo());
      // a kick plate along its foot (low: a ball against the face clears it), the yellow lip along its top edge (the plan's)
      sweep(MT.steelDk, rimOut.map((p, i) => [p[0] - Lf[i][2] * 0.7, p[1] - Lf[i][3] * 0.7]), () => boxProf(0.8, 0, 3.2));
      tube(MT.yellow, rimOut.map((p, i) => [p[0] - Lf[i][2] * 0.4, p[1] - Lf[i][3] * 0.4, DK - 2.2]), 2.2, 10);
      // the drop between the lanes' corners: its face's top band hazard striped
      { const a = rimOut[4], b = rimOut[5], nx = -Lf[4][2], ny = -Lf[4][3]; sweep(MT.haz, [[a[0] + nx * 0.4, a[1] + ny * 0.4], [b[0] + nx * 0.4, b[1] + ny * 0.4]], () => boxProf(0.45, DK - 10, DK - 4.4), { uLen: Math.hypot(b[0] - a[0], b[1] - a[1]) / 40 }); }
      // the row of amber lamps along it, a socket each
      const LP = []; { let s2 = 0; const segs = []; for (let i = 1; i < rimOut.length; i++) { const L2 = Math.hypot(rimOut[i][0] - rimOut[i - 1][0], rimOut[i][1] - rimOut[i - 1][1]); segs.push([i, s2, L2]); s2 += L2; }
        for (let sv = 16; sv < s2 - 14; sv += 24) { const sg = segs.find(([, s0, L2]) => sv >= s0 && sv <= s0 + L2), i = sg[0], u = (sv - sg[1]) / sg[2], x = rimOut[i - 1][0] + (rimOut[i][0] - rimOut[i - 1][0]) * u, y = rimOut[i - 1][1] + (rimOut[i][1] - rimOut[i - 1][1]) * u, nx = -(Lf[i - 1][2] + Lf[i][2]) / 2, ny = -(Lf[i - 1][3] + Lf[i][3]) / 2; LP.push([x + nx * 1.1, y + ny * 1.1, nx, ny]); } }
      ENGB.faceLampMat = std({ color: 0x6A4410, emissive: 0xFFB43C, emissiveIntensity: 0.8, roughness: 0.3 });
      const lim = new InstancedMesh(new SphereGeometry(2.5, 14, 8), ENGB.faceLampMat, LP.length);
      LP.forEach(([x, y], k) => { lim.setMatrixAt(k, new Matrix4().makeTranslation(WX(x), 30, WZ(y))); inv('lamp', x, y, 'skirt face lamp'); }); scene.add(lim);
      for (const [x, y, nx, ny] of LP) lput(NV.dk, placed(new CylinderGeometry(4, 4, 1.2, 16).rotateX(Math.PI / 2).lookAt(new Vector3(nx, 0, ny)), x - nx * 0.6, y - ny * 0.6, 30));
    }
    // the deck: steel chequer plate (its canvas painted below, with the shadows of what stands on it)
    let DX0 = 1e9, DY0 = 1e9, DX1 = -1e9, DY1 = -1e9; for (const [x, y] of DPo) { DX0 = Math.min(DX0, x); DX1 = Math.max(DX1, x); DY0 = Math.min(DY0, y); DY1 = Math.max(DY1, y); }
    DX0 -= 4; DY0 -= 4; DX1 += 4; DY1 += 4;
    const dkC = cv(1024, Math.round(1024 * (DY1 - DY0) / (DX1 - DX0))), dkT = ctex(dkC); dkT.anisotropy = maxAniso;
    { const g = new GB(), sg = new GB(); prism(g, DPo, DK - 4, DK, { uvBox: [DX0, DY0, DX1 - DX0, DY1 - DY0], sideGB: sg }); scene.add(new Mesh(g.geo(), std({ map: dkT, roughness: 0.46, metalness: 0.5 }))); lput(NV.dk, sg.geo()); }
    inv('guide', 300, E3(120), 'skirt deck');

    // ======== the railing on the deck along the rim's two sloped stretches, broken where the rides cross onto the deck ========
    {
      const RH = 15, nearLine = (x, y) => [RE, RF].some((r) => { for (let i = 0; i < r.n; i += 2) if (r.Z[i] < DK + 45 && Math.hypot(r.X[i] - x, r.Y[i] - y) < KK.R + 10) return true; return false; });
      for (const run0 of [RW.slice(0, 5), RW.slice(5)]) {
        const Lr = laterals(run0, false), P = [];
        for (let i = 1; i < run0.length; i++) { const a = run0[i - 1], b = run0[i], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L2 / 3));
          for (let j = i === 1 ? 0 : 1; j <= k; j++) { const u = j / k, la = [Lr[i - 1][0] + (Lr[i][0] - Lr[i - 1][0]) * u, Lr[i - 1][1] + (Lr[i][1] - Lr[i - 1][1]) * u]; P.push([a[0] + (b[0] - a[0]) * u + la[0] * 1.0, a[1] + (b[1] - a[1]) * u + la[1] * 1.0]); } }
        let run = []; const runs = [];
        for (const p of P) { if (nearLine(p[0], p[1])) { if (run.length > 1) runs.push(run); run = []; } else run.push(p); }
        if (run.length > 1) runs.push(run);
        for (const rn of runs) {
          tube(M.chrome, rn.map(([x, y]) => [x, y, DK + RH]), 1.6);
          tube(M.chrome, rn.map(([x, y]) => [x, y, DK + RH * 0.5]), 1.0);
          let acc = 1e9; for (let i = 0; i < rn.length; i++) { if (i) acc += Math.hypot(rn[i][0] - rn[i - 1][0], rn[i][1] - rn[i - 1][1]); if (acc >= 24 || i === rn.length - 1) { acc = 0; tube(M.chrome, [[rn[i][0], rn[i][1], DK], [rn[i][0], rn[i][1], DK + RH + 1]], 1.4); } }
          deckSh.push([(c) => { c.lineWidth = 3; c.beginPath(); rn.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, RH, 0.35]);
        }
      }
      inv('guide', 150, E3(165), 'skirt railing'); inv('guide', 400, E3(170), 'skirt railing');
    }
    // ======== THE I G N LANES on the deck: posts at the rim's corners (the outer lanes' walls) and on the inner guides' ends
    // (the guides are the walls'), a lamp in each lane, its letter ========
    {
      const post = (x, y) => { tube(M.chrome, [[x, y, DK], [x, y, DK + 22]], 2.6, 12); acorn(x, y, DK + 22, 3.3); deckSh.push([(c) => { c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }, 22, 0.45]); };
      post(...RW[4]); post(...RW[5]);
      for (const wl of SIM.DRAW.walls) if (wl.kind === 'lane' && wl.room === 3) {
        for (const p of [wl.pts[0], wl.pts[wl.pts.length - 1]]) post(p[0], p[1]);
        deckSh.push([(c) => { c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.moveTo(wl.pts[0][0], wl.pts[0][1]); c.lineTo(wl.pts[1][0], wl.pts[1][1]); c.stroke(); }, 20, 0.45]);
      }
      const LN = SIM.LANES.find((q) => q.room === 3);
      if (LN) ENGB.lanes = LN.x.map((x, i) => { const o = lamp3(x, LN.y, DK, 7.5, '#FF8A3C'); word3(LN.word[i], x, LN.y + 17, DK, 7); return o; });
    }

    // ======== THE VENT STACKS: round towers in the top corners on both floors (the physics' circles), louvred above the
    // deck's reach, a red band at the deck's height, a steam head on top with a green lamp ring (lit while its vent is) ========
    const SR = 47.8, SH = 118, th = (S, x, y) => Math.atan2(x - S[0], y - S[1]);
    ENGB.stackLamps = EP.stacks.map((S, k) => {
      const [sx, sly] = S, sy = E3(sly);
      if (k === 1) {
        // THE ARCH at its foot over its hole (on the left flipper's long shot): the stack's foot open over the hole, hazard
        // jambs and lintel, a dark inside; above it the whole tower
        const ah = th(S, EP.hole[0], EP.hole[1]), AH = 24 * D2R, AHT = 40;
        bake(MT.steelPl, new CylinderGeometry(SR, SR, AHT, 64, 1, true, ah + AH, Math.PI * 2 - 2 * AH), sx, sy, AHT / 2);
        bake(MT.darkIn, new CylinderGeometry(42, 42, AHT, 40, 1, true), sx, sy, AHT / 2);
        bake(MT.dark, flat(new CircleGeometry(42, 40)), sx, sy, 0.3);
        bake(MT.dark, flat(new CircleGeometry(42, 40)).rotateX(Math.PI), sx, sy, AHT - 0.3);
        bake(MT.steelDk, new CylinderGeometry(49.4, 49.6, 3, 64, 1, false, ah + AH, Math.PI * 2 - 2 * AH), sx, sy, 1.5);
        for (const sd of [-1, 1]) { const b = ah + sd * AH; lput(MT.haz, placed(new BoxGeometry(4, AHT, 4), sx + Math.sin(b) * (SR - 1.9), sy + Math.cos(b) * (SR - 1.9), AHT / 2, b)); }
        bake(MT.hazDS, new CylinderGeometry(SR + 1.4, SR + 1.4, 5, 24, 1, true, ah - AH - 0.05, 2 * AH + 0.1), sx, sy, AHT + 2.5);
        bake(MT.steelPl, new CylinderGeometry(SR, SR, SH - AHT, 64), sx, sy, AHT + (SH - AHT) / 2);
        // its door at the deck's height, toward the fuel line's landing (its kicker puts the ball out there)
        const ad = th(S, 466, 108);
        bake(MT.darkDS, new CylinderGeometry(SR + 0.35, SR + 0.35, 34, 16, 1, true, ad - 15 * D2R, 30 * D2R), sx, sy, DK + 18);
        bake(MT.yellow, new CylinderGeometry(SR + 0.9, SR + 0.9, 3.4, 16, 1, true, ad - 17 * D2R, 34 * D2R), sx, sy, DK + 36.6);
        for (const sd of [-1, 1]) { const b = ad + sd * 16 * D2R; bake(M.chrome, new BoxGeometry(1.8, 35, 1.8), sx + Math.sin(b) * (SR + 0.6), sy + Math.cos(b) * (SR + 0.6), DK + 18, b); }
        ENGB.doorLamp = std({ color: 0x1E5A3C, emissive: 0x5FE39A, emissiveIntensity: 0, roughness: 0.3, side: DoubleSide });
        bake(ENGB.doorLamp, new CylinderGeometry(SR + 0.5, SR + 0.5, 2, 16, 1, true, ad - 14 * D2R, 28 * D2R), sx, sy, DK + 33.4);
        ENGB.archMat = std({ color: 0x07090C, emissive: 0x5FE39A, emissiveIntensity: 0, roughness: 0.9, side: BackSide });
        bake(ENGB.archMat, new CylinderGeometry(41.6, 41.6, 12, 40, 1, true), sx, sy, 6.5);
        ENGB.info.arch = { at: +(ah / D2R).toFixed(1), half: 24, h: AHT, door: +(ad / D2R).toFixed(1) };
      } else {
        bake(MT.steelPl, new CylinderGeometry(SR, SR, SH, 64), sx, sy, SH / 2);
        bake(MT.steelDk, new CylinderGeometry(49.4, 49.6, 3, 64), sx, sy, 1.5);
      }
      // the red band at the deck's height (a ball on the deck against the stack clears it), the louvred bands above a ball on
      // the deck (from 82: one against the stack reaches 76 there)
      bake(MT.truss, new CylinderGeometry(SR + 1.4, SR + 1.4, 8, 64, 1, true), sx, sy, DK - 4);
      for (let hh = 82; hh <= 112; hh += 6) bake(MT.steelDk, flat(new TorusGeometry(SR + 0.6, 1.2, 6, 64)), sx, sy, hh);
      // the steam head: a chrome lip, a dark mouth with grille bars across it, the lamp ring
      bake(M.chrome, flat(new TorusGeometry(SR - 2, 3, 10, 48)), sx, sy, SH + 1);
      bake(MT.dark, flat(new CircleGeometry(SR - 4, 48)), sx, sy, SH + 0.5);
      for (let i = -3; i <= 3; i++) bake(MT.steelPl, new BoxGeometry(2 * Math.sqrt(Math.max(0, (SR - 5) ** 2 - (i * 11) ** 2)), 2, 2.4), sx, sy + i * 11, SH + 1.4);
      const lm = std({ color: 0x1E5A3C, emissive: 0x5FE39A, emissiveIntensity: 0.06, roughness: 0.3 });
      const ring = new Mesh(flat(new TorusGeometry(SR - 9, 2.2, 8, 48)), lm); ring.position.set(WX(sx), SH + 2.2, WZ(sy)); scene.add(ring);
      const halo = new Mesh(flat(new PlaneGeometry(72, 72)), glowMat('#5FE39A', 0)); halo.position.set(WX(sx), SH + 6, WZ(sy)); halo.renderOrder = 6; scene.add(halo);
      castShadow((c) => { c.beginPath(); c.arc(sx, sy, SR, 0, Math.PI * 2); c.fill(); }, SH, 0.55, null, sy);
      deckSh.push([(c) => { c.beginPath(); c.arc(sx, sy, SR, 0, Math.PI * 2); c.fill(); }, SH - DK, 0.5]);
      inv('guide', sx, sy, k ? 'vent stack (its hole under the arch)' : 'vent stack (the left vent on its face)');
      return { lm, halo, cur: 0 };
    });

    // ======== THE LOX LINE and THE FUEL LINE: the plan's wireforms, two rails under the ball and two at its sides, banked into
    // the turns, on the ball's own centre line, a hoop under it every 30 (an arc round the ball, clear of it); red clamps ========
    const clamps = [];
    // (2026-12-02, the owner: "The metal bridges look a little crooked. Can you make them nicer and chrome?" The rails were
    // banked by the path's turn over 9 units, up to 20 degrees, so every small kink in the path twisted them; and they took the
    // room's dull reflection. Now the centre line is smoothed over about 30 (a fraction of a unit off the ride's own: the
    // ball still sits in it), the bank is at most 8 degrees, eased over 60, and the wire is chrome in the ball's reflection)
    function engWire(r, s0, s1) {
      const raw = rp(r, 3, s0, s1), n = raw.length;
      const pts = raw.map((p, i) => { const h = Math.min(5, i, n - 1 - i); if (h < 1) return p; let sx = 0, sy = 0, sz = 0, sw = 0;
        for (let k = -h; k <= h; k++) { const q = raw[i + k], wt = Math.exp(-(k * k) / (2 * 2.6 * 2.6)); sx += q[0] * wt; sy += q[1] * wt; sz += q[2] * wt; sw += wt; }
        return [sx / sw, sy / sw, sz / sw, p[3]]; });
      const P = pts.map((p) => new Vector3(WX(p[0]), p[2] + R, WZ(p[1])));
      const Tn = P.map((p, i) => P[Math.min(n - 1, i + 2)].clone().sub(P[Math.max(0, i - 2)]).normalize());
      const sideH = (t) => new Vector3(t.z, 0, -t.x).normalize();
      let bank = P.map((p, i) => clamp(Tn[Math.min(n - 1, i + 10)].clone().sub(Tn[Math.max(0, i - 10)]).dot(sideH(Tn[i])) * 0.5, -0.14, 0.14));
      for (let k = 0; k < 12; k++) bank = bank.map((b, i) => (bank[Math.max(0, i - 2)] + bank[Math.max(0, i - 1)] + b + bank[Math.min(n - 1, i + 1)] + bank[Math.min(n - 1, i + 2)]) / 5);
      const F = P.map((p, i) => { const t = Tn[i], s = sideH(t), nn = t.clone().cross(s).normalize(); if (nn.y < 0) nn.negate(); const b = bank[i];
        return { s: s.clone().multiplyScalar(Math.cos(b)).addScaledVector(nn, -Math.sin(b)), n: nn.clone().multiplyScalar(Math.cos(b)).addScaledVector(s, Math.sin(b)) }; });
      const at = (i, a, c) => P[i].clone().addScaledVector(F[i].s, a).addScaledVector(F[i].n, c);
      const toG = (v) => [v.x + 300, v.z + 1500, v.y];
      const ok = (i, v, rad) => clearOf(v, avoidOf(r, pts[i][3]), rad);
      for (const [a, c] of [[7, -15], [-7, -15], [17, 3], [-17, 3]]) {
        let run = []; const flush = () => { if (run.length > 1) tube(M.wireChrome, run, 1.8); run = []; };
        for (let i = 0; i < n; i++) { const v = at(i, a, c); if (ok(i, v, 1.8)) run.push(toG(v)); else flush(); }
        flush();
      }
      // its hoops: an arc under the ball from one side rail to the other, 17.6 out (the bottom rails are 16.6)
      let acc = 1e9;
      for (let i = 1; i < n - 1; i++) { acc += P[i].distanceTo(P[i - 1]); if (acc < 30) continue;
        const q = []; for (let k = 0; k <= 10; k++) { const ph = (10 - 200 * k / 10) * D2R; q.push(P[i].clone().addScaledVector(F[i].s, Math.cos(ph) * 17.6).addScaledVector(F[i].n, Math.sin(ph) * 17.6)); }
        if (!q.every((v) => ok(i, v, 1.2))) continue; acc = 0; tube(M.wireChrome, q.map(toG), 1.2, 8); }
      // its shadow: on the floor, or on the deck where it runs over it
      for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i]; if (onDeck(b[0], b[1])) deckSh.push([(c) => { c.lineWidth = 30; c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }, Math.max(1, (a[2] + b[2]) / 2 + R - DK), 0.16]);
        else shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + R, 26, 0.22]); }
      inv('guide', pts[n >> 1][0], pts[n >> 1][1], r.name + ' wireform');
      return { r, pts, P, F, at, toG, Tn, ok };
    }
    // a red clamp round the wire every `every` along it, where its ring clears every ball (on the floor or the deck under it,
    // and riding the other branch); not within `endGap` of either end
    function wireClamps(Wf, every, endGap) {
      const { r, pts, P, Tn, ok } = Wf; let acc = every * 0.5;
      for (let i = 1; i < P.length - 1; i++) { acc += P[i].distanceTo(P[i - 1]); if (acc < every || pts[i][3] < endGap || pts[i][3] > r.L - endGap) continue;
        const surf = onDeck(pts[i][0], pts[i][1]) ? DK : 0; if (P[i].y - 21.7 < surf + 2 * R + 0.5) continue;
        const ring = []; for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; ring.push(P[i].clone().addScaledVector(Wf.F[i].s, Math.cos(a) * 19.5).addScaledVector(Wf.F[i].n, Math.sin(a) * 19.5)); }
        if (!ring.every((v) => ok(i, v, 2.2))) continue; acc = 0;
        const m = new TorusGeometry(19.5, 2.2, 10, 28).applyMatrix4(new Matrix4().compose(P[i], new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), Tn[i]), new Vector3(1, 1, 1)));
        lput(MT.truss, m); clamps.push([pts[i][0], pts[i][1]]); }
    }
    // a ride's walls on the deck: plates from what is under them (the deck, or the floor where no ball on the floor can reach)
    // to the ball's centre, K.R + 4 either side of its path (the physics'), a chrome edge along their tops; never where a ball
    // riding the other branch passes through. keep(sd, x, y): a column the caller leaves out (a door behind it)
    function plates(r, s0, s1, keep) {
      const W = KK.R + 4, pts = rp(r, 2, s0, s1), plan = pts.map((p) => [p[0], p[1]]), Lp = laterals(plan, false), out = [];
      for (const sd of [1, -1]) {
        let run = []; const flush = () => { if (run.length > 1) { const q = run;
          sweep(SAT, q.map((c) => c.c), (j) => boxProf(0.65, q[j].b, q[j].t, 0));
          tube(M.chrome, q.map((c) => [c.c[0], c.c[1], c.t + 0.6]), 1.1, 6); out.push(q.length); } run = []; };
        for (let i = 0; i < pts.length; i++) {
          const x = plan[i][0] + Lp[i][2] * sd * W, y = plan[i][1] + Lp[i][3] * sd * W, top = pts[i][2] + R;
          const deck = onDeck(x, y), b = deck ? DK : 0;
          let good = (deck || floorSafe(x, y, R + 1.6)) && (!keep || keep(sd, x, y));
          if (good) for (let hh = b + 2; hh <= top && good; hh += 3) good = clearOf(new Vector3(WX(x), hh, WZ(y)), avoidOf(r, pts[i][3]), 1.3);
          if (good) run.push({ c: [x, y], b, t: top }); else flush();
        }
        flush();
      }
      return out;
    }
    // THE LOX LINE: off its solid ramp (solidRamp's plates and flap) up the left side to its fork, and on over the deck and the
    // dome into the hatch (its last 3 short of the collar's mouth, where the door closes over it). Its walls on the deck, from
    // where it reaches the deck to where its up branch clears a ball on the deck. Hangers from the left wall's top where it
    // runs near it. THE DOWN BRANCH: walled all along onto the deck, its flap at the end (the gates')
    yield 0.373;
    const WE = engWire(RE, Math.max(0, (RE.skirtIn || 30) - 6), RE.L - 3), WD = engWire(RD, 0, RD.L);
    wireClamps(WE, 150, 40);
    ENGB.info.plates = { lox: plates(RE, ENG.loxIn, ENG.upClear), down: plates(RD, 0, RD.L) };
    for (const ly of [200, 260]) { const r = RE; let bi = -1, bd = 1e9; for (let i = 0; i < r.n; i++) { const d = Math.abs(r.Y[i] - E3(ly)); if (d < bd && r.S[i] < FORK) { bd = d; bi = i; } }
      if (bi < 0 || r.X[bi] - 44 > 95) continue; const x = r.X[bi], y = r.Y[bi], z = r.Z[bi] + R;
      tube(M.chrome, [[44, y, WALL_H + 2], [x - 17, y, z - 3]], 1.4, 8); bake(MT.steelDk, new BoxGeometry(6, 8, 10), 42, y, WALL_H + 2);
      shadowSeg.push([44, y, x - 17, y, (WALL_H + z) / 2, 4, 0.3]); inv('guide', 44, y, 'LOX line hanger'); }
    // the fork's switch: a navy housing on the line's left wall (between it and the stack, where no ball goes), a chrome
    // blade on top that points the way the fork is set (along the down branch before liftoff, up the line after), a lamp
    {
      // (where along: the first place past the fork where the housing is out of reach of every ball on the floor; it backs
      // onto the left stack)
      const off = KK.R + 4 + 4.2, place = (sv) => { const p = SIM.railPos(RE, sv), q = SIM.railPos(RE, sv + 3), tl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, tx = (q[0] - p[0]) / tl, ty = (q[1] - p[1]) / tl;
        return { sv, tx, ty, hx: p[0] + ty * off, hy: p[1] - tx * off }; };
      let P0 = null; for (let sv = FORK + 6; sv <= FORK + 30 && !P0; sv += 2) { const c = place(sv), ok = [-8, 8].every((a) => [-3.5, 3.5].every((b) => { const x = c.hx + c.tx * a + c.ty * b, y = c.hy + c.ty * a - c.tx * b; return onDeck(x, y) || floorSafe(x, y, R + 0.5); })); if (ok) P0 = c; }
      if (!P0) P0 = place(FORK + 20);
      const { sv, tx, ty, hx, hy } = P0, ang = Math.atan2(ty, tx);
      bake(NV.dk, new RoundedBoxGeometry(16, DK + 36, 7, 2, 1.4), hx, hy, (DK + 36) / 2, -ang);
      bake(NV.lt, new RoundedBoxGeometry(17, 2.4, 8, 2, 0.9), hx, hy, DK + 37, -ang);
      const sw = new Group(); sw.position.set(WX(hx), DK + 38, WZ(hy)); scene.add(sw);
      sw.add(atPos(new Mesh(new CylinderGeometry(1.8, 1.8, 10, 10), M.chrome), 0, 5, 0));
      const arm = new Group(); arm.position.y = 6; sw.add(arm);
      arm.add(atPos(new Mesh(new RoundedBoxGeometry(17, 7, 1.6, 2, 0.6), M.chrome), 8, 0, 0));
      const lampM = std({ color: 0x3A2A10, emissive: 0xFFB43C, emissiveIntensity: 0.9, roughness: 0.3 });
      sw.add(atPos(new Mesh(new SphereGeometry(3.6, 16, 10), lampM), 0, 12.5, 0));
      const halo = new Mesh(flat(new PlaneGeometry(40, 40)), glowMat('#FFB43C', 0.3)); halo.position.set(WX(hx), DK + 52, WZ(hy)); halo.renderOrder = 6; scene.add(halo);
      // its two settings: pointing back down the line (DOWN: onto the skirt) and up it (UP: to the hatch), always on the
      // line's outer side, clear of both branches' wires and balls
      const aDown = ang + Math.PI + 0.35, aUp = ang;
      Object.assign(ENGB, { swArm: arm, swLamp: lampM, swHalo: halo, swDown: -aDown, swUp: -aUp, swCur: -aDown });
      arm.rotation.y = -aDown;
      deckSh.push([(c) => { c.save(); c.translate(hx, hy); c.rotate(ang); c.fillRect(-8, -3.5, 16, 7); c.restore(); }, 36, 0.4]);
      inv('moving', hx, hy, 'LOX fork switch');
      ENGB.info.fork = { x: +hx.toFixed(1), y: +(hy - y3).toFixed(1), s: +sv.toFixed(1), down: +(aDown / D2R).toFixed(1), up: +(aUp / D2R).toFixed(1) };
    }
    // the way up's flasher (FLASH): on a bracket off the LOX line's solid ramp, its mouth's left corner, over the floor
    {
      const sv = (RE.skirtIn || 30) + 8, p = SIM.railPos(RE, sv), q = SIM.railPos(RE, sv + 3), tl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, lx = (q[1] - p[1]) / tl, ly = -(q[0] - p[0]) / tl;
      const top = p[2] + R, W = RE.skirtW || 19, ex = p[0] + lx * (W + 9), ey = p[1] + ly * (W + 9), hF = Math.max(2 * R + 4, top) + 0.5;
      tube(M.chrome, [[p[0] + lx * W, p[1] + ly * W, top - 1], [ex, ey, hF - 0.4]], 1.6, 8);
      ENGB.flash = [ex, ey, hF];
    }
    yield 0.383;
    // THE FUEL LINE: off its solid ramp up the right hose's S and over onto the skirt's right end; walled down to the deck from
    // where it reaches the deck to its end (the vent stack's door opens onto it: its wall in front of the door is left out, a
    // slot no ball can reach), its flap at the end (the gates'); brackets to the right wall where it runs near it
    const WF = engWire(RF, Math.max(0, (RF.skirtIn || 30) - 6), RF.L);
    wireClamps(WF, 160, 40);
    { const S = EP.stacks[1], ad = th(S, 466, 108), dx = S[0] + Math.sin(ad) * SR, dy = E3(S[1]) + Math.cos(ad) * SR;
      ENGB.info.plates.fuel = plates(RF, ENG.fuelIn, RF.L, (sd, x, y) => !(sd < 0 && Math.hypot(x - dx, y - dy) < 21)); }
    wallBrackets(RF, 18.5);

    // ======== THE UMBILICAL ARMS (BLUE): red trusses from the launch tower outside the walls, reaching in over the wall to a
    // junction box over each bank of plugs (the drop targets), a hose down into it. When BLUE is done they swing away about
    // the tower's hinge, outside the room (the hinge 110 out: the tip's circle never comes inside the wall) ========
    ENGB.arms = EP.umb.map((U, k) => {
      const s = U.face, xw = s > 0 ? 40 : 560, yc = E3((U.ys[0] + U.ys[2]) / 2), tower = xw - s * 110, tipX = xw - s * 2;
      bake(MT.steelDk, new RoundedBoxGeometry(10, 9, U.ys[2] - U.ys[0] + 26, 2, 1.6), xw - s * 1, yc, WALL_H + 4.5);
      const g = new Group(); g.position.set(WX(tower), 0, WZ(yc)); scene.add(g);
      const gb = new GB(), A = [], B = [];
      for (let i = 0; i <= 16; i++) { const u = i / 16, x = (tipX - tower) * u, y = Math.sin(u * Math.PI) * 22 * (k ? -1 : 1); A.push([x, y - 9, 72]); B.push([x, y + 9, 52]); }
      const L4 = (P) => P.map(([x, y, h]) => [x + 300, y + 1500, h]);
      for (const C of [A, B, A.map(([x, y, h]) => [x, y + 18, h]), B.map(([x, y, h]) => [x, y - 18, h])]) tube3(gb, L4(C), 2.4, 8, { caps: true });
      for (let i = 0; i < 16; i++) { tube3(gb, L4([A[i], B[i + 1]]), 1.3, 6, { caps: true }); tube3(gb, L4([[A[i][0], A[i][1] + 18, A[i][2]], [B[i + 1][0], B[i + 1][1] - 18, B[i + 1][2]]]), 1.3, 6, { caps: true }); }
      tube3(gb, L4([[0, 0, 28], [0, 0, 84]]), 7, 14, { caps: true });
      g.add(new Mesh(gb.geo(), MT.truss));
      const hg = new GB(); tube3(hg, L4([[tipX - tower - s * 4, 0, 58], [tipX - tower + s * 1, 3, 52], [tipX - tower + s * 1.5, 6, WALL_H + 9]]), 3.4, 10, { caps: true }); g.add(new Mesh(hg.geo(), MT.hose));
      inv('moving', xw, yc, 'umbilical arm');
      return { g, k, s, cur: 0 };
    });
    // ======== THE THROTTLE: a steel quadrant on the right wall by its bank, a lever over each of its three targets, pushed
    // forward while its target is down ========
    {
      const TH = EP.throttle, xw = 560, y0q = E3(TH.ys[0] - 24), y1q = E3(TH.ys[2] + 24), ym = (y0q + y1q) / 2, Rq = (y1q - y0q) / 2;
      const quad = []; for (let k = 0; k <= 24; k++) { const a = Math.PI * k / 24; quad.push([ym - Math.cos(a) * Rq, WALL_H + Math.sin(a) * 24]); }
      { const gb = new GB(), ids = quad.map(([y, h]) => gb.v(WX(xw + 1), h, WZ(y), -1, 0, 0)), c0 = gb.v(WX(xw + 1), WALL_H, WZ(ym), -1, 0, 0); for (let k = 0; k < quad.length - 1; k++) gb.tri(c0, ids[k], ids[k + 1]); lput(MT.plateDS, gb.geo()); }
      tube(MT.steelDk, quad.map(([y, h]) => [xw + 1, y, h]), 1.6, 8);
      tube(MT.dark, quad.slice(3, 22).map(([y, h]) => [xw - 0.2, y + (ym - y) * 0.25, WALL_H + (h - WALL_H) * 0.72]), 1.4, 6);
      const ids = (SIM.THROTTLE || []).map((T) => SIM.DROPS.indexOf(T));
      ENGB.levers = TH.ys.map((ly, i) => {
        const piv = new Group(); piv.position.set(WX(xw - 3.5), WALL_H + 1, WZ(E3(ly))); scene.add(piv);
        const arm = new Group(); piv.add(arm);
        arm.add(atPos(new Mesh(new CylinderGeometry(1.5, 1.5, 22, 10), M.chrome), 0, 11, 0));
        arm.add(atPos(new Mesh(new SphereGeometry(4.2, 16, 10), std({ color: 0x16181C, roughness: 0.3 })), 0, 23, 0));
        arm.add(atPos(new Mesh(new RoundedBoxGeometry(5, 7, 4, 2, 1), MT.truss), 0, 2.5, 0));
        inv('moving', xw - 3.5, E3(ly), 'throttle lever');
        return { arm, id: ids[i], cur: -1 };
      });
      inv('guide', xw, ym, 'throttle quadrant');
    }
    // ======== THE OXYGEN LOCKER: the canister's alcove in the left wall, the physics' outline, its niche round the cup under
    // a roof (a ball held in the cup sits in it), the canister on its top (built with the saucers), a green strip lit with it.
    // THE CHUTE's HATCH at the top of the left inlane, where the locker's chute brings the ball up: its lid open on the floor ========
    {
      const LO = ENG.locker, cup = SIM.SAUCERS.find((q) => q.room === 3 && q.kind === 'can');
      const full = LO.map((p) => p.slice()), cx = cup.x, cy = cup.y, nr = ENG_LOCK.nicheR;
      // the niche: the back's straight run (x 58) broken by an arc round the cup, into the block
      const backX = Math.max(...LO.filter((p, i) => i > 0 && Math.abs(p[0] - LO[i - 1][0]) < 0.01).map((p) => p[0]).filter((x) => x < cx), 58);
      const dyN = Math.sqrt(Math.max(0, nr * nr - (backX - cx) ** 2)), withNiche = [], arc = [];
      for (let i = 0; i < LO.length; i++) { withNiche.push(LO[i]);
        const a = LO[i], b = LO[(i + 1) % LO.length];
        if (Math.abs(a[0] - backX) < 0.01 && Math.abs(b[0] - backX) < 0.01 && (a[1] - cy) * (b[1] - cy) < 0) {
          const s0 = Math.sign(b[1] - a[1]), a0 = Math.atan2(-s0 * dyN, backX - cx), a1 = Math.atan2(s0 * dyN, backX - cx);
          let da = a1 - a0; if (s0 > 0 ? da > 0 : da < 0) da -= Math.sign(da) * Math.PI * 2;
          for (let k = 0; k <= 16; k++) { const aa = a0 + da * k / 16; withNiche.push([cx + Math.cos(aa) * nr, cy + Math.sin(aa) * nr]); arc.push(withNiche[withNiche.length - 1]); } } }
      fp(NV.dk, withNiche, 0, ENG_LOCK.nicheH, 1.2, { steps: 3 });
      fp(NV.dk, full, ENG_LOCK.nicheH, ENG_LOCK.h, 2.2);
      if (arc.length > 2) pr(MT.dark, arc, ENG_LOCK.nicheH - 0.3, ENG_LOCK.nicheH - 0.15, { top: false, bottom: true, sides: false });
      { const m = new Mesh(new RoundedBoxGeometry(22, 1.6, 3.4, 2, 0.7), MT.haz); m.position.set(WX(backX - 0.5), ENG_LOCK.nicheH + 0.2, WZ(cy)); m.rotation.y = Math.PI / 2; scene.add(m); }
      ENGB.lockerMat = new MeshBasicMaterial({ color: new Color('#57D38C').multiplyScalar(0.2), toneMapped: false });
      { const m = new Mesh(new PlaneGeometry(2.2, 2 * nr - 6), ENGB.lockerMat); m.rotation.set(-Math.PI / 2, 0, 0); m.position.set(WX(backX + 0.2), ENG_LOCK.h + 0.25, WZ(cy)); scene.add(m); }
      castShadow((c) => { c.beginPath(); full.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, ENG_LOCK.h, 0.5, null, cy);
      ENGB.locker = cup; inv('guide', 70, cy, 'oxygen locker');
      ENGB.info.locker = { back: backX, niche: nr, cup: [cx, cy - y3] };
      // the chute's hatch: a dark mouth, a hazard ring, a chrome lip; its lid hinged on its top edge, open flat up the floor
      const [fx, fly] = EP.chute, fy = E3(fly);
      decal(HOLE, fx, fy, 15);
      { const m = new Mesh(flat(new RingGeometry(15, 21.5, 48, 1)), std({ map: HAZ_RING, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(WX(fx), 0.35, WZ(fy)); m.renderOrder = 1; scene.add(m); }
      put('chrome', placed(flat(new TorusGeometry(15.4, 1.3, 8, 40)), fx, fy, 0.8));
      const lid = new Group(); lid.position.set(WX(fx), 0.6, WZ(fy - 16)); lid.rotation.x = Math.PI; scene.add(lid);
      const lm = new Mesh(new CylinderGeometry(14.5, 14.5, 1.1, 36), NV.lt); lm.position.z = 15.5; lid.add(lm);
      lid.add(atPos(new Mesh(new CylinderGeometry(5, 5, 1.4, 24), M.chrome), 0, 0.3, 15.5));
      put('chrome', placed(new CylinderGeometry(1.6, 1.6, 22, 10).rotateZ(Math.PI / 2), fx, fy - 16, 1.6));
      ENGB.chuteGlow = new Mesh(flat(new PlaneGeometry(64, 64)), glowMat('#7FF2BE', 0.12)); ENGB.chuteGlow.position.set(WX(fx), 1.4, WZ(fy)); ENGB.chuteGlow.renderOrder = 2; scene.add(ENGB.chuteGlow);
      inv('hole', fx, fy, 'locker chute hatch');
    }

    // ======== the deck's plate, painted: chequer plate, dark steel, and the shadows of what stands on it ========
    {
      const c = dkC, g = c.getContext('2d'), k = c.width / (DX1 - DX0), X = (x) => (x - DX0) * k, Y = (y) => (y - DY0) * k;
      g.fillStyle = '#26323F'; g.fillRect(0, 0, c.width, c.height);
      let sd = 23; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
      for (let y = DY0; y < DY1; y += 26) for (let x = DX0; x < DX1; x += 26) { const v = 1 + (rnd() - 0.5) * 0.08; g.fillStyle = 'rgb(' + [38, 50, 63].map((q) => Math.round(q * v)).join(',') + ')'; g.fillRect(X(x) + 1, Y(y) + 1, 26 * k - 2, 26 * k - 2); }
      for (let y = DY0 + 6.5, j = 0; y < DY1; y += 13, j++) for (let x = DX0 + 6.5 + (j % 2) * 6.5, i = 0; x < DX1; x += 13, i++) {
        g.save(); g.translate(X(x), Y(y)); g.rotate((i + j) % 2 ? Math.PI / 4 : -Math.PI / 4);
        const gr = g.createLinearGradient(0, -2.4 * k, 0, 2.4 * k); gr.addColorStop(0, '#5A6E84'); gr.addColorStop(1, '#151D27'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 4.6 * k, 1.3 * k, 0, 0, Math.PI * 2); g.fill(); g.restore(); }
      // (SHADOWS: only their contact, the shadow map casts the rest)
      for (const [fn, h0, a0] of deckSh) { const h = SHD.on ? Math.min(h0, 1.5) : h0, a = SHD.on ? Math.min(0.6, a0 * 0.95) : a0;
        g.save(); g.filter = 'blur(' + ((SHD.on ? 2 : 2 + h * 0.2) * k).toFixed(1) + 'px)'; g.setTransform(k, 0, 0, k, (-DX0 + LX * h) * k, (-DY0 + LY * h) * k); g.fillStyle = g.strokeStyle = 'rgba(0,0,0,' + a + ')'; fn(g); g.restore(); }
      // a soft light band along the deck's lip (its edge catching the light: value, not line)
      g.save(); g.setTransform(k, 0, 0, k, -DX0 * k, -DY0 * k); g.strokeStyle = 'rgba(170,200,235,0.08)'; g.lineWidth = 6; g.beginPath(); RW.forEach(([x, y], i) => (i ? g.lineTo(x, y - 3) : g.moveTo(x, y - 3))); g.stroke(); g.restore();
      dkT.needsUpdate = true;
    }
    // ======== the deck's lamps, instanced ========
    { const N = ENGB.lamps.length, Q = new Quaternion(), k0 = new Color(0, 0, 0);
      const lens = new InstancedMesh(flat(new CircleGeometry(1, 28)), new MeshBasicMaterial({ toneMapped: false }), N);
      const halo = new InstancedMesh(flat(new PlaneGeometry(5, 5)), new MeshBasicMaterial({ map: GLOW, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), N);
      ENGB.lamps.forEach((o, k) => { lens.setMatrixAt(k, new Matrix4().compose(new Vector3(WX(o.x), o.h + 0.45, WZ(o.y)), Q, new Vector3(o.r, 1, o.r))); halo.setMatrixAt(k, new Matrix4().compose(new Vector3(WX(o.x), o.h + 0.9, WZ(o.y)), Q, new Vector3(o.r, 1, o.r))); lens.setColorAt(k, k0); halo.setColorAt(k, k0); });
      lens.frustumCulled = halo.frustumCulled = false; halo.renderOrder = 6; scene.add(lens, halo); ENGB.lens = lens; ENGB.halo = halo; }
    yield 0.392;
    // ======== merge ========
    for (const [mat, list] of LB) { const m = new Mesh(merge(list), mat); if (mat.transparent) m.renderOrder = 7; scene.add(m); }
    ENGB.info.clamps = clamps.length;
  }
  // each frame: the lanes' lamps, the hatch (its door swings open from liftoff over half a second; its ring lights, the way
  // up), the fork's switch (it turns with the physics' switch, half a second after liftoff), the stacks' lamps (lit while
  // their vent is), the arch while it holds the ball and its door's lamp as the kicker lifts it, the umbilical arms (away once
  // BLUE is done), the throttle's levers, the locker's strip and the chute's hatch
  ENGB.update = (w, t, rdt) => {
    if (!ENGm) return;
    const g = w.g, E = g.E, br = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8), ease = (u) => u * u * (3 - 2 * u);
    const step = (cur, tgt, up, down) => (REDUCED ? tgt : cur < tgt ? Math.min(tgt, cur + rdt / up) : Math.max(tgt, cur - rdt / down));
    if (ENGB.lanes && E) ENGB.lanes.forEach((o, i) => { o.tgt = E.lanes[i] ? 1 : 0.1; });
    let lit = false;
    for (const o of ENGB.lamps) { const was = o.cur; o.cur = step(o.cur, o.tgt, 0.06, 0.14); if (o.cur === was && !o.dirty) continue; o.dirty = false; lit = true;
      ENGB.lens.setColorAt(o.k, ladC.copy(o.c).multiplyScalar(0.18 + 1.1 * o.cur)); ENGB.halo.setColorAt(o.k, ladC.copy(o.c).multiplyScalar(0.55 * o.cur)); }
    if (lit) { ENGB.lens.instanceColor.needsUpdate = true; ENGB.halo.instanceColor.needsUpdate = true; }
    // the hatch
    const la = g.liftAt != null ? g.liftAt : -1, open = la >= 0 && t >= la, u = open ? (REDUCED ? 1 : clamp((t - la) / 0.5, 0, 1)) : 0;
    ENGB.hatchOpen = u; ENGB.hatchPiv.rotation.z = -160 * Math.PI / 180 * ease(u);
    const hl = open ? 0.75 + 0.25 * (REDUCED ? 1 : Math.cos(clock * Math.PI * 2 * 0.6)) : 0.12;
    ENGB.hatchLamp.emissiveIntensity = 0.2 + 1.6 * hl; ENGB.hatchGlow.material.opacity = 0.06 + 0.3 * (open ? hl : 0);
    // the fork's switch
    const up = SIM.loxUp ? SIM.loxUp(w) : open, want = up ? ENGB.swUp : ENGB.swDown;
    { let d = want - ENGB.swCur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; ENGB.swCur = REDUCED ? want : ENGB.swCur + clamp(d, -rdt * 8, rdt * 8); ENGB.swArm.rotation.y = ENGB.swCur; }
    ENGB.swLamp.emissive.set(up ? '#46D7FF' : '#FFB43C'); ENGB.swLamp.color.set(up ? '#0F3A48' : '#3A2A10'); ENGB.swHalo.material.color.set(up ? '#46D7FF' : '#FFB43C');
    // the stacks' lamps: lit while their vent is lit (the right one: the hole's turn)
    ENGB.stackLamps.forEach((L, k) => { const on = E && SIM.ventLit(w, k) && w.phase !== 'won'; L.cur = step(L.cur, on ? 0.55 + 0.45 * br : 0, 0.1, 0.25); L.lm.emissiveIntensity = 0.06 + 1.4 * L.cur; L.halo.material.opacity = 0.2 * L.cur; });
    // the arch: lit inside while the stack holds the ball; its door's lamp as the kicker puts it out (one fade a ride)
    const held = w.hold >= 0 && w.hold === SIM.STACK_HOLE;
    ENGB.archK = step(ENGB.archK || 0, held ? 1 : 0, 0.12, 0.4); ENGB.archMat.emissiveIntensity = 0.7 * ENGB.archK;
    if (ENGB.wasHeld && !held) ENGB.doorK = 1; ENGB.wasHeld = held;
    ENGB.doorK = Math.max(0, (ENGB.doorK || 0) - rdt / (REDUCED ? 0.01 : 0.7)); ENGB.doorLamp.emissiveIntensity = 1.6 * ENGB.doorK;
    // the umbilical arms: away once BLUE is done
    const bd = g.drillR ? g.drillR[0][1] : -1;
    for (const A of ENGB.arms) { const tgt = bd >= 0 && t >= bd ? (REDUCED ? 1 : ease(clamp((t - bd) / 1.2, 0, 1))) : 0; A.cur = tgt; A.g.rotation.y = A.s * (A.k ? -1 : 1) * 70 * Math.PI / 180 * A.cur; }
    // the throttle's levers: forward while their target is down
    for (const L of ENGB.levers) { const tgt = L.id >= 0 && !w.drops[L.id] ? 0.5 : -0.5; L.cur = L.cur === -1 && !REDUCED ? tgt : step(L.cur, tgt, 0.12, 0.2); L.arm.rotation.x = L.cur; }
    // the locker's strip, lit with its canister; the chute's hatch, lit while the ball runs under the floor to it
    { const c = cans[ENGB.locker.i]; if (c && c.lit != null) ENGB.lockerMat.color.set('#57D38C').multiplyScalar(0.18 + 1.0 * Math.max(0, c.lit)); }
    const inChute = SIM.CHUTE_E && w.rail === SIM.CHUTE_E.id;
    ENGB.chuteK = step(ENGB.chuteK || 0, inChute ? 1 : w.hold === ENGB.locker.i ? 0.5 : 0, 0.15, 0.5); ENGB.chuteGlow.material.opacity = 0.1 + 0.45 * ENGB.chuteK;
  };
  yield 0.397;
  // ============================================================
  // THE FUEL TANKS AS A BUILDING (2026-12-02; play.js FP and TNK, the owner's 3D plan, revision 2: iCloud source-assets/
  // vpinball/sketches/2026-12-02-fuel-tanks-building/tankscene.js, its layout built literally). Three levels. THE FUEL DECK
  // (floor 1, FP.deck) across the top, the fuel tank's forward dome: it wears the painting's own copper tank; its face one
  // curve from the riser to the spillway (navy panels, a hazard band under a yellow lip, amber lamps, the separation bolts set
  // into it), a railing along it, round the LOX tank's back and up the slope; the L O X lanes and the helium bottles on it.
  // THE LOX FLOOR (floor 0): the frosted LOX tank on its plinth, the saddle and the vent stack either side of it, THE PUMP (its
  // clear intake trough, its drum, the frosted helix once and a half round the tank, its chrome chute out over the deck), THE
  // DRAIN VALVE's frosted hood (the oxygen tap strapped across it) with the spillway's chute into its back, THE FEED LINE (the
  // painting's frosted pipe with red bands) up the right side into THE RISER and its diverter, the ring frames' arch, the
  // hatches. UNDER THE FLOOR, seen through glass: the drain line (a clear tube with red bands) in its trench, round THE SUMP
  // (the tank's frosted bottom, its liquid oxygen glowing round the anti-vortex baffle), up the hatch over the right inlane.
  // The separation ring is the roof. Every outline is the physics' own (FP, TNK); nothing solid stands where a free ball can
  // be, and a ride's parts clear every ball under them: where the pump's chute comes down over the open deck (no walls there
  // in the physics), it ends while it is still clear of a ball on the deck, and the ball leaves its end.
  // ============================================================
  const TNKB = { lamps: [], update: () => {}, info: {}, flash: null, holes: null, glassIns: () => {}, deckMat: null, paintDeck: null };
  if (TNKm) {
    const FP = TNKm, TK = SIM.TNK, DK = FP.deck, y4 = SIM.ROOMS[4].y0, F4 = (ly) => y4 + ly, P4 = (p) => [p[0], F4(p[1])], D2R = Math.PI / 180, KK = SIM.K;
    const LB = new Map(), lput = (mat, geo) => { if (!LB.has(mat)) LB.set(mat, []); LB.get(mat).push(geo); return geo; };
    const pr = (mat, poly, y0, y1, opts) => { const g = new GB(); prism(g, poly, y0, y1, opts); return lput(mat, g.geo()); };
    // (2026-12-04, soft corners: a capped tube in this room ends in a half ball)
    const tube = (mat, pts, r, seg, caps) => { const g = new GB(); tube3(g, pts, r, seg || 8, { dome: caps !== false }); return lput(mat, g.geo()); };
    const sweep = (mat, plan, prof, o) => { const g = new GB(); sweepFaces(g, plan, prof, o); return lput(mat, g.geo()); };
    const bake = (mat, geo, x, y, h, rotY) => lput(mat, placed(geo, x, y, h, rotY));
    // a geometry stood along a direction: its local +y onto (dx, dy) in plan and dz up, its middle at (x, y, h)
    const along = (geo, x, y, h, dx, dy, dz) => geo.applyMatrix4(new Matrix4().compose(new Vector3(WX(x), h, WZ(y)), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(dx, dz, dy).normalize()), new Vector3(1, 1, 1)));
    const deckSh = tnkDeckSh;       // shadows that fall on the deck: [draw, height over the deck, alpha] (the bottles' too)
    const fpr2 = (sideMat, topMat, poly, y0, y1, bev, opts) => { const g = new GB(), sg = new GB(); filletPrism(g, poly, y0, y1, bev, Object.assign({ sideGB: sg }, opts || {})); lput(topMat, g.geo()); lput(sideMat, sg.geo()); };
    let sd0 = 11; const rnd = () => { sd0 = (sd0 * 16807) % 2147483647; return (sd0 - 1) / 2147483646; };
    // ---- the plan's materials (tankscene.js MAT): the painting's frost, the LOX's blue, the fuel's copper, the red bands ----
    const frostCanvas = (() => { const c = cv(256, 512), g = c.getContext('2d');
      const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#DFEEF6'); gr.addColorStop(1, '#B9D3E2'); g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
      for (let i = 0; i < 2600; i++) { const x = rnd() * 256, y = rnd() * 512, r = rnd() * 2.2 + 0.3; g.fillStyle = 'rgba(255,255,255,' + (0.25 + rnd() * 0.6).toFixed(2) + ')'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
      for (let i = 0; i < 70; i++) { const x = rnd() * 256, y = rnd() * 440, L = 20 + rnd() * 70, gg = g.createLinearGradient(x, y, x, y + L); gg.addColorStop(0, 'rgba(255,255,255,.7)'); gg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gg; g.fillRect(x - 1, y, 2.2, L); }
      // its seams: a darker groove with a light edge under it (value, not line)
      for (const y of [51, 256, 461]) { g.fillStyle = 'rgba(70,110,140,.34)'; g.fillRect(0, y - 1, 256, 2.5); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(0, y + 1.5, 256, 1.5); }
      return c; })();
    const frostT = (rx, ry) => { const t = ctex(frostCanvas); t.wrapS = t.wrapT = RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = maxAniso; return t; };
    const MT = {
      frost: std({ map: frostT(3, 1), roughness: 0.55, metalness: 0.1 }), frostFlat: std({ map: frostT(1, 1), roughness: 0.55, metalness: 0.1 }),
      frostPipe: std({ map: frostT(6, 1), roughness: 0.5, metalness: 0.1 }), frostDS: std({ map: frostT(2, 1), roughness: 0.5, metalness: 0.1, side: DoubleSide }),
      wall: std({ color: 0x2B3A48, roughness: 0.45, metalness: 0.45 }), wallDk: std({ color: 0x1A2430, roughness: 0.5, metalness: 0.4 }), wallLt: std({ color: 0x5B7288, roughness: 0.36, metalness: 0.5 }),
      steelLt: std({ color: 0x9FB2BF, roughness: 0.3, metalness: 0.85 }), steelDk: std({ color: 0x3B464D, roughness: 0.4, metalness: 0.7 }), plinth: std({ color: 0x7F97A8, roughness: 0.42, metalness: 0.7 }),
      red: std({ color: 0xC0322B, roughness: 0.4 }), redDS: std({ color: 0xC0322B, roughness: 0.4, side: DoubleSide }), yellow: std({ color: 0xE8B322, roughness: 0.38, metalness: 0.2 }),
      haz: std({ map: HAZ, roughness: 0.45 }), dark: std({ color: 0x05070A, roughness: 0.9 }), darkDS: std({ color: 0x0A0F14, roughness: 0.8, side: DoubleSide }),
      trench: std({ color: 0x1A232C, roughness: 0.5, metalness: 0.55, side: DoubleSide }), trenchFl: std({ color: 0x121A22, roughness: 0.55, metalness: 0.5 }),
      tankG: std({ color: 0x3A9A55, roughness: 0.35, metalness: 0.3 }), navyDk: M.navyDk,
      // the helix and the drain line: clear frosted pipe, a cold blue in it; the liquid oxygen, glowing
      pipe: new MeshPhysicalMaterial({ color: 0xD6F3FF, emissive: 0x2F8FBF, emissiveIntensity: 0.14, transparent: true, opacity: 0.4, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 2.2, depthWrite: false, side: DoubleSide }),
      trough: new MeshPhysicalMaterial({ color: 0xC8ECFF, emissive: 0x1E5A80, emissiveIntensity: 0.2, transparent: true, opacity: 0.34, roughness: 0.1, clearcoat: 1, depthWrite: false, side: DoubleSide }),
      lox: new MeshPhysicalMaterial({ color: 0x36C6FF, emissive: 0x0B6FA0, emissiveIntensity: 0.55, transparent: true, opacity: 0.62, roughness: 0.08, clearcoat: 1, depthWrite: false }),
    };
    const LAMPM = (hex, k) => std({ color: new Color(hex).multiplyScalar(0.25), emissive: new Color(hex), emissiveIntensity: k == null ? 0.6 : k, roughness: 0.3 });
    // the floor's glass (flush with the floor, the ball rolls over it): clear, a few streaks of light across it
    const streak = (() => { const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = 'rgba(214,240,255,0.10)'; g.fillRect(0, 0, 256, 256);
      for (const [x, wd, a] of [[30, 26, 0.3], [70, 8, 0.42], [150, 40, 0.2], [205, 10, 0.36]]) { g.save(); g.translate(x, 0); g.transform(1, 0, -0.55, 1, 0, 0); const gr = g.createLinearGradient(0, 0, wd, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, wd, 256); g.restore(); }
      const t = ctex(c); t.wrapS = t.wrapT = RepeatWrapping; return t; })();
    const glassMat = new MeshPhysicalMaterial({ color: 0xE8F8FF, map: streak, transparent: true, opacity: 1, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 2.0, depthWrite: false, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
    // a lamp on the deck (the L O X lanes', the bottles' level, the Pressurise count): a lens and its halo, instanced, lit by TNKB.update
    const lamp3 = (x, y, h, r, col) => {
      put('chrome', placed(flat(new TorusGeometry(r + 0.9, 0.9, 6, 24)), x, y, h + 0.35)); inv('lamp', x, y, 'deck lamp');
      const o = { x, y, h, r, c: new Color(col), cur: 0, tgt: 0, k: TNKB.lamps.length, dirty: true }; TNKB.lamps.push(o); return o;
    };
    // printed words on the deck and the machine: cream on a dark band (over 6.7:1 on any ground), as the hall's and the engines'
    TNKB.words = [];
    const word3 = (text, x, y, h, cap, rot, ink) => {
      const c = cv(256, 64), g = c.getContext('2d'); g.font = '800 40px AscentInter, Inter, sans-serif';
      const tw = g.measureText(text).width + text.length * 6; c.width = Math.ceil(tw + 36);
      const g2 = c.getContext('2d'); g2.fillStyle = 'rgba(7,10,19,0.82)'; g2.beginPath(); g2.roundRect(2, 6, c.width - 4, 52, 10); g2.fill();
      g2.font = '800 40px AscentInter, Inter, sans-serif'; g2.fillStyle = ink || '#FFF3DC'; g2.textBaseline = 'middle'; let px = 18; for (const ch of text) { g2.fillText(ch, px, 33); px += g2.measureText(ch).width + 6; }
      const t = ctex(c); t.anisotropy = maxAniso;
      const m = new Mesh(flat(new PlaneGeometry((cap * c.width) / 40, (cap * 64) / 40)), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.92, 0.92, 0.92), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.rotation.y = rot || 0; m.position.set(WX(x), h + 0.6, WZ(y)); m.renderOrder = 5; scene.add(m); TNKB.words.push([text, x, y - y4, h]); return m;
    };

    // ======== THE SEPARATION RING, the roof: a riveted bulkhead across the top of the deck from the left wall to the riser (on
    // the slab between the stages, never past the physics' ceiling at 12), red lamps along its top, SEPARATION PLANE printed ========
    {
      const yA = F4(-12), yB = F4(11.4), RH = 74;
      // (2026-12-04, soft corners: its two ends rounded 8 in plan and its top edge rolled 4 (from 2.4); the light bar and the hazard
      // strip rounded bars; each lamp in a bezel with a rolled rim, not on a flat disc)
      fpr2(MT.wallDk, MT.wallDk, cleanPoly(roundPoly([[40, yA], [500, yA], [500, yB], [40, yB]], 8, 8)), 0, RH, 4);
      bake(MT.wallLt, new RoundedBoxGeometry(452, 2, 6, 2, 0.9), 270, F4(3.5), RH + 1);
      bake(MT.haz, new RoundedBoxGeometry(452, 3.6, 1.2, 2, 0.5), 270, yB - 0.5, DK + 6);
      TNKB.ringLamps = [];
      const bezel = new LatheGeometry(roundOpen([[4.8, -0.8], [4.8, 0.8], [0, 0.8]], 0.7, 6).map(([r, h]) => new Vector2(r, h)), 28);
      for (let x = 60; x < 500; x += 34) { bake(MT.steelDk, bezel, x, F4(-2), RH + 0.8); TNKB.ringLamps.push([x, F4(-2)]); }
      TNKB.ringLampMat = LAMPM('#FF5A4A', 0.5);
      const im = new InstancedMesh(new SphereGeometry(3.2, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), TNKB.ringLampMat, TNKB.ringLamps.length);
      TNKB.ringLamps.forEach(([x, y], k) => { im.setMatrixAt(k, new Matrix4().makeTranslation(WX(x), RH + 1.6, WZ(y))); inv('lamp', x, y, 'separation ring lamp'); }); scene.add(im);
      word3('SEPARATION PLANE', 270, F4(-4), RH + 0.4, 7);
      inv('guide', 270, F4(0), 'separation ring');
    }

    // ======== THE FUEL DECK: its block from the floor (its face 2.7 out from the physics' face, toward the floor), its top the
    // painting's copper tank (the deck wears it: TNKB.paintDeck, with the shadows of what stands on the deck) ========
    const FACE = TK.face, LF = laterals(FACE, false);
    // (the face's normal toward the floor: down the table)
    const fn = (i) => { let nx = -LF[i][0], ny = -LF[i][1]; if (ny < 0) { nx = -nx; ny = -ny; } return [nx, ny]; };
    const faceOut = FACE.map((p, i) => { const [nx, ny] = fn(i); const k = Math.hypot(LF[i][0], LF[i][1]); return [p[0] + nx * 2.7 * k, p[1] + ny * 2.7 * k]; });
    const DECKP = [P4([40, 12]), P4([500, 12])].concat(FACE, [P4(FP.spill[1])], FP.isl.map(P4), FP.slope.slice(1).map(P4));
    // (2026-12-04, soft corners: the face's panels run on a smooth curve (their 10-20 degree creases rounded at 30: within 0.3 of
    // them), the deck's corners rounded (6; 8 at the spillway; where it meets the ring and the riser, square), its top edge
    // rolled 2.5 where no lip runs)
    const faceS = roundOpen(faceOut, 30, 4), LFS = laterals(faceS, false), fnS = (i) => { let nx = -LFS[i][0], ny = -LFS[i][1]; if (ny < 0) { nx = -nx; ny = -ny; } return [nx, ny]; };
    const DPo0 = [P4([40, 12]), P4([500, 12])].concat(faceS, [P4(FP.spill[1])], FP.isl.map(P4), FP.slope.slice(1).map(P4));
    const DPo = cleanPoly(roundPoly(DPo0, DPo0.map((p, i) => (i < 2 ? 0.01 : i === faceS.length + 2 ? 8 : 6)), 6));
    const onDeck = (x, y) => inPoly(DECKP, x, y);
    TNKB.onDeck = onDeck;
    // (2026-12-05) A BALL GOING OVER THE DECK'S EDGE. The spillway's line falls from 7 inside the deck's edge, so the ball, drawn
    // R over it, sank up to 3.3 into the deck's rolled edge and its side as it left. Drawn, it rolls over the edge as a ball does:
    // its centre no nearer the edge than R. The lowest its centre can be at (x, y): DK + R on the deck, DK + sqrt(R^2 - d^2) within
    // R past its edge (d, the distance to the edge), no limit beyond (render: the ball on SIM.SPILLW)
    TNKB.deckClear = (x, y) => { if (onDeck(x, y)) return DK + R; let d2 = Infinity; for (let i = 0; i < DPo.length; i++) { const a = DPo[i], b = DPo[(i + 1) % DPo.length], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1e-9;
      let u = ((x - a[0]) * dx + (y - a[1]) * dy) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u; const ex = x - a[0] - dx * u, ey = y - a[1] - dy * u; d2 = Math.min(d2, ex * ex + ey * ey); }
      return d2 < R * R ? DK + Math.sqrt(R * R - d2) : -Infinity; };
    pr(MT.wall, DPo, 0, DK - 3, { top: false, smooth: true });
    // the deck's top: the painting (the copper fuel tank), the room's own grade, lit as the floor is
    TNKB.deckMat = new MeshPhysicalMaterial({ color: 0xA2A2A2, roughness: 0.5, metalness: 0, emissive: 0xFFFFFF, emissiveIntensity: ROCKET_LOOK.emissive * 1.08, clearcoat: 0.2, clearcoatRoughness: 0.09, envMapIntensity: 0.06 });
    TNKB.deckMat.envMap = scene.environment;
    { const g = new GB(), sg = new GB(); filletPrism(g, DPo, DK - 3, DK, 2.5, { unloop: true, uvBox: [0, y4, 600, 1000], sideGB: sg, steps: 5 }); scene.add(new Mesh(g.geo(), TNKB.deckMat)); lput(MT.wallDk, sg.geo()); }
    inv('guide', 300, F4(120), 'fuel deck');
    // the face: navy panels, a light band along each one's top and a shadowed seam at its edge (value, not line), rivets
    {
      const pc = cv(256, 512), g = pc.getContext('2d');
      const bg = g.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#4A6280'); bg.addColorStop(0.12, '#34495F'); bg.addColorStop(0.7, '#2A3B4F'); bg.addColorStop(1, '#1B2735'); g.fillStyle = bg; g.fillRect(0, 0, 256, 512);
      const sl = g.createLinearGradient(0, 0, 20, 0); sl.addColorStop(0, 'rgba(6,10,16,0.85)'); sl.addColorStop(0.3, 'rgba(6,10,16,0.5)'); sl.addColorStop(0.45, 'rgba(160,190,225,0.22)'); sl.addColorStop(1, 'rgba(160,190,225,0)'); g.fillStyle = sl; g.fillRect(0, 0, 20, 512);
      for (const [u, v] of [[34, 40], [222, 40], [34, 470], [222, 470]]) { const rg = g.createRadialGradient(u - 3, v - 3, 1, u, v, 10); rg.addColorStop(0, '#A9BCD0'); rg.addColorStop(0.55, '#4C6078'); rg.addColorStop(1, 'rgba(10,14,20,0)'); g.fillStyle = rg; g.beginPath(); g.arc(u, v, 10, 0, Math.PI * 2); g.fill(); }
      const ft = ctex(pc); ft.wrapS = RepeatWrapping; ft.anisotropy = maxAniso;
      const fg = new GB(); let acc = 0;
      for (let i = 0; i < faceS.length; i++) {
        if (i) acc += Math.hypot(faceS[i][0] - faceS[i - 1][0], faceS[i][1] - faceS[i - 1][1]);
        const [nx, ny] = fnS(i), px = faceS[i][0] + nx * 0.15, py = faceS[i][1] + ny * 0.15;
        fg.v(WX(px), DK - 4, WZ(py), nx, 0, ny, acc / 30, 1); fg.v(WX(px), 0, WZ(py), nx, 0, ny, acc / 30, 0);
        if (i) fg.quad(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i);
      }
      lput(std({ map: ft, roughness: 0.44, metalness: 0.4 }), fg.geo());
      const off = (d) => faceS.map((p, i) => { const [nx, ny] = fnS(i); return [p[0] - nx * d, p[1] - ny * d]; });
      // a kick plate along its foot (low: a ball against the face clears it), the hazard band and the yellow lip along its top
      // (their edges rounded over, 2026-12-04)
      sweep(MT.steelDk, off(0.7), () => pillProf(0.8, 0, 3.2), { smooth: true });
      sweep(MT.haz, off(-0.25), () => pillProf(0.3, DK - 11, DK - 4.6), { uLen: 9, smooth: true });
      tube(MT.yellow, off(0.4).map((p) => [p[0], p[1], DK - 2.2]), 2.2, 10);
      // a row of amber lamps along it, a socket each (none where a bolt is set into it)
      const LP = []; { let s2 = 0; const segs = []; for (let i = 1; i < faceOut.length; i++) { const L2 = Math.hypot(faceOut[i][0] - faceOut[i - 1][0], faceOut[i][1] - faceOut[i - 1][1]); segs.push([i, s2, L2]); s2 += L2; }
        for (let sv = 14; sv < s2 - 10; sv += 22) { const sg = segs.find(([, s0, L2]) => sv >= s0 && sv <= s0 + L2), i = sg[0], u = (sv - sg[1]) / sg[2], x = faceOut[i - 1][0] + (faceOut[i][0] - faceOut[i - 1][0]) * u, y = faceOut[i - 1][1] + (faceOut[i][1] - faceOut[i - 1][1]) * u, n0 = fn(i - 1), n1 = fn(i), nx = (n0[0] + n1[0]) / 2, ny = (n0[1] + n1[1]) / 2;
          if (FP.bolts.some(([bx, by]) => Math.hypot(bx - x, F4(by) - y) < 24)) continue; LP.push([x + nx * 0.6, y + ny * 0.6, nx, ny]); } }
      TNKB.faceLampMat = LAMPM('#FFB43C', 0.8);
      const lim = new InstancedMesh(new SphereGeometry(2.3, 14, 8), TNKB.faceLampMat, LP.length);
      LP.forEach(([x, y], k) => { lim.setMatrixAt(k, new Matrix4().makeTranslation(WX(x), 31, WZ(y))); inv('lamp', x, y, 'deck face lamp'); }); scene.add(lim);
      for (const [x, y, nx, ny] of LP) lput(MT.navyDk, placed(new LatheGeometry(roundOpen([[3.9, -0.6], [3.9, 0.6], [0, 0.6]], 0.5, 5).map(([r, h]) => new Vector2(r, h)), 24).rotateX(Math.PI / 2).lookAt(new Vector3(nx, 0, ny)), x - nx * 0.6, y - ny * 0.6, 31));
      castShadow((c) => { c.beginPath(); faceOut.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); for (let i = faceOut.length - 1; i >= 0; i--) c.lineTo(faceOut[i][0] - 30, faceOut[i][1] - 60); c.closePath(); c.fill(); }, DK, 0.55, null, F4(200));
      inv('guide', 380, F4(196), 'deck face');
    }
    // ======== the railing on the deck: along the face, round the LOX tank's back and up the slope (the physics' floor-1 walls,
    // within their 3); none across the spillway's open edge ========
    {
      const RH = 15;
      for (const run0 of [FACE, FP.isl.concat(FP.slope.slice(1)).map(P4)]) {
        const P = [];
        for (let i = 1; i < run0.length; i++) { const a = run0[i - 1], b = run0[i], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L2 / 3));
          for (let j = i === 1 ? 0 : 1; j <= k; j++) { const u = j / k; P.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } }
        // (on the deck's side of the line, 1 in: within the physics' 3)
        const Lp = laterals(P, false), rn = P.map(([x, y], i) => { let nx = Lp[i][2], ny = Lp[i][3]; if (!onDeck(x + nx * 4, y + ny * 4)) { nx = -nx; ny = -ny; } return [x + nx * 1.0, y + ny * 1.0]; });
        tube(M.chrome, rn.map(([x, y]) => [x, y, DK + RH]), 1.6);
        tube(M.chrome, rn.map(([x, y]) => [x, y, DK + RH * 0.5]), 1.0);
        let acc = 1e9; for (let i = 0; i < rn.length; i++) { if (i) acc += Math.hypot(rn[i][0] - rn[i - 1][0], rn[i][1] - rn[i - 1][1]); if (acc >= 26 || i === rn.length - 1) { acc = 0; tube(M.chrome, [[rn[i][0], rn[i][1], DK], [rn[i][0], rn[i][1], DK + RH + 1]], 1.4); } }
        deckSh.push([(c) => { c.lineWidth = 3; c.beginPath(); rn.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, RH, 0.35]);
      }
      inv('guide', 330, F4(214), 'deck railing'); inv('guide', 120, F4(214), 'deck railing');
    }
    yield 0.404;
    // ======== THE SADDLE under the deck's left slope (the LOX tank rests against it), frosted on top, steel straps; THE VENT
    // STACK between the plinth and the left wall, louvred on top, its frost plume over it (the boil-off vent's target was on its
    // face until 2026-12-04; it is on the spillway chute's outer side now, built with the standups) ========
    {
      const sad0 = FP.saddle.map(P4), vst0 = FP.vstack.map(P4);
      // (2026-12-04, soft corners: their plan corners rounded inside the physics' outline (the saddle's tip 6, its end 4, where
      // they meet the wall 2; the stack's upright corner 14, its blade's tip 5 (it runs on under the leak bank), its curve's
      // facets 10) and their top edges rolled 3.5, from 2.2)
      const sad = cleanPoly(roundPoly(sad0, sad0.map((p, i) => (p[0] <= 40.01 ? 2 : i === 2 ? 6 : i === sad0.length - 2 ? 4 : 8), 8)));
      const vst = cleanPoly(roundPoly(vst0, vst0.map((p, i) => (i === 0 ? 2 : i === 1 ? 6 : i === vst0.length - 2 ? 14 : i === vst0.length - 1 ? 5 : 10), 8)));
      // (as soft bodies: their tops' roll-over taken off the distance to the outline, so the acute corners at the wall stay whole;
      // inset as a fillet they crossed themselves and the tops lost two thirds of their triangles: they rendered dark)
      { const B = softBody(sad, DK + 6, 3.5, { step: 2, uvBox: [40, F4(176), 140, 140] }); lput(MT.frostFlat, B.top); lput(MT.wall, B.side); }
      // (its straps end on it, 3 short of its edge: one that ran past its curved edge stood in the pump's helix)
      for (let k = 0; k < 3; k++) { const a = P4([50, 214 + k * 24]), b0 = P4([90, 233 + k * 24]); if (!inPoly(sad, (a[0] + b0[0]) / 2, (a[1] + b0[1]) / 2)) continue;
        const Lk = Math.hypot(b0[0] - a[0], b0[1] - a[1]), at = (t) => [a[0] + (b0[0] - a[0]) * t, a[1] + (b0[1] - a[1]) * t]; let t = 1; while (t > 0.5 && !inPoly(sad, ...at(t + 3 / Lk))) t -= 0.01;
        const b = at(t); tube(MT.steelDk, [[a[0], a[1], DK + 6.6], [b[0], b[1], DK + 6.6]], 1.6, 6); }
      castShadow((c) => { c.beginPath(); sad.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, DK + 6, 0.5, null, F4(260));
      inv('guide', 80, F4(270), 'saddle');
      yield 0.412;
      { const B = softBody(vst, 44, 3.5, { step: 2 }); lput(MT.steelLt, B.top); lput(MT.wall, B.side); }
      yield 0.416;
      // (2026-12-05: its louvres moulded, not four dark bars laid on its top: each a slot, a dark well with a rolled steel rim
      // round it, and over it a blade of light steel tilted 34 degrees toward the floor, so its top face takes the light and the
      // slot shows dark under its edge: value, not line)
      // (their ends held 0.5 under the pump line's ball as it climbs past the stack's corner: the first's rim stood 0.7 in it)
      const PB = []; for (let s = 0; s <= SIM.PUMP.L; s += 0.5) PB.push(SIM.railPos(SIM.PUMP, s));
      const envPU = (x, y) => { let m = Infinity; for (const b of PB) { const d2 = (b[0] - x) * (b[0] - x) + (b[1] - y) * (b[1] - y); if (d2 < R * R) m = Math.min(m, b[2] + R - Math.sqrt(R * R - d2)); } return m; };
      const louvreClear = (x1, y) => { for (let dy = -3.65; dy <= 3.66; dy += 0.73) if (envPU(x1 + 1.4, y + dy) < 45.3 + 0.5 || envPU(x1, y + dy) < 48.6 + 0.5) return false; return true; };
      for (let k = 0; k < 4; k++) { const ly = 396 + k * 9, xr = 40 + (88.6 - 40) * (1 - (ly - 406.3) / (482 - 406.3)); let x1 = Math.min(xr - 6, 80); while (x1 - 46 >= 10 && !louvreClear(x1, F4(ly))) x1 -= 0.5; if (x1 - 46 < 10) continue;
        const L = x1 - 46, cx = (46 + x1) / 2, y = F4(ly);
        const ol = cleanPoly(roundPoly([[cx - L / 2 - 1.4, y - 3.65], [cx + L / 2 + 1.4, y - 3.65], [cx + L / 2 + 1.4, y + 3.65], [cx - L / 2 - 1.4, y + 3.65]], 2.4, 5)), g = new GB();
        sweepFaces(g, ol.concat([ol[0]]), () => pillProf(0.75, 43.8, 45.3), { closed: true, smooth: true }); lput(MT.steelLt, g.geo());
        bake(MT.dark, new RoundedBoxGeometry(L + 2.2, 0.4, 6.8, 2, 0.18), cx, y, 44.2);
        bake(MT.steelLt, new RoundedBoxGeometry(L - 0.4, 0.9, 6.2, 2, 0.42).rotateX(0.6), cx, y, 46.4); }
      castShadow((c) => { c.beginPath(); vst.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, 44, 0.5, null, F4(400));
      inv('guide', 56, F4(420), 'vent stack');
      // the plume: a few soft puffs of frost rising off its top, above the vent (glass-like, nothing a ball meets)
      TNKB.plume = [];
      for (let k = 0; k < 6; k++) { const m = new Mesh(new SphereGeometry(5 + k * 1.7, 14, 10), new MeshStandardMaterial({ color: 0xEAF6FF, transparent: true, opacity: 0.17 - k * 0.022, roughness: 1, depthWrite: false })); m.position.set(WX(56 - k * 2), 52 + k * 8, WZ(F4(438 - k * 9))); m.renderOrder = 6; scene.add(m); TNKB.plume.push(m); }
    }
    // ======== THE LOX TANK on its plinth: the physics' circle (IR, solid on the floor), a yellow lip round its top; the frosted
    // tank (TR), its steel bands, the sight glass on its front with the liquid oxygen glowing in it, its vent valve on the dome ========
    const IC = P4(FP.island), IR = FP.island[2], TR = FP.tankR;
    {
      bake(MT.plinth, new CylinderGeometry(IR - 0.5, IR - 0.2, 8, 112), IC[0], IC[1], 4);
      bake(MT.yellow, flat(new TorusGeometry(IR - 2.6, 1.9, 10, 112)), IC[0], IC[1], 8);
      const prof = [[0.01, 0], [TR + 3, 0], [TR + 3, 6], [TR, 8], [TR, 100]];
      for (let k = 1; k <= 14; k++) { const t = (k / 14) * (Math.PI / 2); prof.push([TR * Math.cos(t) + 0.01, 100 + 36 * Math.sin(t)]); }
      bake(MT.frost, new LatheGeometry(roundOpen(prof, 1.5, 6).map(([r, h]) => new Vector2(r, h)), 72), IC[0], IC[1], 0);      // (its foot's flange rounded, 2026-12-04)
      for (const h of [24, 56, 88]) bake(MT.steelLt, flat(new TorusGeometry(TR + 0.8, 2.2, 10, 72)), IC[0], IC[1], h);
      // the sight glass, on the side the camera sees (down the table)
      // (2026-12-04, soft corners: its frame, the glowing oxygen and the cap over it rounded boxes, their backs inside the tank)
      bake(MT.steelDk, new RoundedBoxGeometry(14, 80, 3, 2, 1.2), IC[0], IC[1] + TR + 0.6, 54);
      const lox = new Mesh(new RoundedBoxGeometry(9, 50, 3.4, 2, 1.0), new MeshBasicMaterial({ color: new Color('#46D7FF').multiplyScalar(0.9), toneMapped: false })); lox.position.set(WX(IC[0]), 40, WZ(IC[1] + TR + 1.2)); scene.add(lox);
      bake(MT.dark, new RoundedBoxGeometry(9, 22, 3.4, 2, 1.0), IC[0], IC[1] + TR + 1.0, 78);
      { const gl = new Mesh(flat(new PlaneGeometry(44, 70)), glowMat('#46D7FF', 0.16)); gl.rotation.x = 0; gl.position.set(WX(IC[0]), 9, WZ(IC[1] + TR + 8)); gl.renderOrder = 6; scene.add(gl); }
      tube(MT.steelLt, [[IC[0], IC[1] - 20, 131], [IC[0], IC[1] - 20, 150]], 3.6, 10);
      bake(MT.red, flat(new TorusGeometry(9, 2, 8, 24)), IC[0], IC[1] - 20, 150);
      for (let k = 0; k < 3; k++) bake(MT.red, new CylinderGeometry(0.95, 0.95, 18, 12).rotateZ(Math.PI / 2).rotateY(k * Math.PI / 3), IC[0], IC[1] - 20, 150);      // (round spokes, 2026-12-04)
      word3('LOX', IC[0], IC[1] + 3, 136.2, 7.5);
      castShadow((c) => { c.beginPath(); c.arc(IC[0], IC[1], TR + 3, 0, Math.PI * 2); c.fill(); }, 136, 0.55, null, IC[1]);
      castShadow((c) => { c.beginPath(); c.arc(IC[0], IC[1], IR, 0, Math.PI * 2); c.fill(); }, 8, 0.4, null, IC[1]);
      inv('guide', IC[0], IC[1], 'LOX tank');
    }

    // ======== THE PUMP, the start shot, and THE ICE RUN (design pass 2026-12-03, option B approved: no tubes and no wires).
    // Its intake: two chrome posts (the physics' gate), a mouth flared wide to the left flipper, tapering into a channel carved in
    // frosted ice, lit blue from inside; the cryo-pump's DRUM where it holds the ball (frosted steel, an amber ring round its
    // intake: the start shot's lamp); then the run spirals once and a half round the LOX tank, icicles under its outer lip,
    // frozen to the tank by ice struts, and comes down over the tank's top onto the deck (the ball's own path: SIM.PUMP) ========
    const PU = SIM.PUMP, HS = PU.holdS;
    // a U channel swept along a plan: its floor (dished `dip`), and two walls with half-round tops; fn(i, sd) -> { wIn, wOut,
    // zb (the floor's top), zt (the walls' top), zBase (their foot), dip, thick, and per side (sd) a, the wall's inner face,
    // and bLow under hSplit: its outer face held in below that height (a flange over the ball's head above it) }
    // (the floor's section, for a q as fn gives it; floorMat null: sweepU leaves the floor to its caller, the girder's cut by its hole)
    const uFloor = (q) => { const out = []; for (let k = 0; k <= 10; k++) { const l = q.wIn - 2 * q.wIn * k / 10; out.push([l, q.zb + (q.dip || 0) * (l / q.wIn) * (l / q.wIn)]); } for (let k = 0; k <= 10; k++) out.push([-q.wIn + 2 * q.wIn * k / 10, q.zb - (q.thick || 2.5)]); return out; };
    const sweepU = (plan, fn, floorMat, wallMat) => {
      if (floorMat) { const fl = new GB(); sweepFaces(fl, plan, (i) => uFloor(fn(i)), { smooth: true, capStrip: true }); scene.add(new Mesh(fl.geo(), floorMat)); }
      for (const sd of [1, -1]) { const wg = new GB(); sweepFaces(wg, plan, (i) => { const q = fn(i, sd), a = q.a != null ? q.a : q.wIn - 0.5, b = q.wOut, rr = (b - a) / 2, c = (a + b) / 2, out = [[sd * a, q.zBase]];
          for (let k = 0; k <= 10; k++) { const t = Math.PI - k / 10 * Math.PI; out.push([sd * (c + Math.cos(t) * rr), q.zt + Math.sin(t) * rr]); }
          const bl = q.bLow != null ? Math.min(q.bLow, b) : b, step = bl < b - 0.05 && q.hSplit > q.zBase && q.hSplit < q.zt, h1 = step ? Math.min(q.zt, q.hSplit + Math.min(1.2, b - bl)) : (q.zBase + q.zt) / 2, h0 = step ? q.hSplit : h1;
          out.push([sd * b, h1], [sd * (step ? bl : b), h0], [sd * (step ? bl : b), q.zBase]); const bb = step ? bl : b; for (let k = 1; k < 6; k++) out.push([sd * (bb - (bb - a) * k / 6), q.zBase]); return out; }, { smooth: true }); scene.add(new Mesh(wg.geo(), wallMat)); }
    };
    // WHERE A FREE BALL CAN BE in this room, as the physics keeps it: its centre clear by R of every wall and post of its
    // floor (not the drops, one-way walls and gates it goes through), on floor 1 on the deck, and reached from the open
    // floor (FREE4, a 1-unit grid per floor); and how far out a part's face can stand from its path (p, its lateral L, side
    // sd: from a to b) over heights z0 to z1 with no such ball reaching it (capOut; a ball is a sphere R over its floor). The
    // ice run's walls, its drum and the girder's are held to it: drawn as the model drew them, flared, they stood where balls roll
    yield 0.425;
    const FREE4 = yield* (function* () { const W4 = 600, H4 = 1000, N4 = W4 * H4, out = [];      // (load item 4: a generator, yielding after each level's flood)
      for (let fl = 0; fl < 2; fl++) { const G = new Uint8Array(N4);
        if (fl === 0) G.fill(1); else { let x0 = 1e9, x1 = -1e9, ya = 1e9, yb = -1e9; for (const [x, y] of DECKP) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); ya = Math.min(ya, y - y4); yb = Math.max(yb, y - y4); }
          for (let ly = Math.max(0, Math.floor(ya)); ly <= Math.min(H4 - 1, Math.ceil(yb)); ly++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W4 - 1, Math.ceil(x1)); x++) G[ly * W4 + x] = inPoly(DECKP, x, y4 + ly) ? 1 : 0; }
        const block = (x0, x1, ya, yb, test) => { for (let ly = Math.max(0, Math.floor(ya - y4)); ly <= Math.min(H4 - 1, Math.ceil(yb - y4)); ly++) for (let x = Math.max(0, Math.floor(x0)); x <= Math.min(W4 - 1, Math.ceil(x1)); x++) { const k = ly * W4 + x; if (G[k] && test(x, y4 + ly)) G[k] = 0; } };
        for (const q of SIM.SEG) { if (q[4] === 3 || q[4] === 4 || q[4] === 5) continue; const f = q[7]; if (f != null && f >= 0 && f !== fl) continue;
          const rr = R + (q[6] || 0) - 0.3; if (Math.max(q[1], q[3]) < y4 - rr || Math.min(q[1], q[3]) > y4 + H4 + rr) continue;
          const dx = q[2] - q[0], dy = q[3] - q[1], l2 = dx * dx + dy * dy || 1e-9;
          block(Math.min(q[0], q[2]) - rr, Math.max(q[0], q[2]) + rr, Math.min(q[1], q[3]) - rr, Math.max(q[1], q[3]) + rr, (x, y) => { let u = ((x - q[0]) * dx + (y - q[1]) * dy) / l2; u = u < 0 ? 0 : u > 1 ? 1 : u; const ex = x - q[0] - dx * u, ey = y - q[1] - dy * u; return ex * ex + ey * ey < rr * rr; }); }
        for (const c of SIM.CIRC) { if (c[3] === 2) continue; const f = c[5]; if (f != null && f >= 0 && f !== fl) continue; const rr = R + c[2] - 0.3; if (c[1] < y4 - rr || c[1] > y4 + H4 + rr) continue;
          block(c[0] - rr, c[0] + rr, c[1] - rr, c[1] + rr, (x, y) => (x - c[0]) ** 2 + (y - c[1]) ** 2 < rr * rr); }
        // (reached: flooded from the open floor before the flippers, or the deck's middle)
        const Rch = new Uint8Array(N4), st = new Int32Array(N4), DK8 = [-1, 1, -W4, W4, -W4 - 1, -W4 + 1, W4 - 1, W4 + 1]; let sp = 0;
        for (const [x, ly] of fl ? [[300, 100], [420, 110], [200, 60]] : [[300, 820], [150, 620], [460, 640], [300, 470]]) { const k = ly * W4 + x; if (G[k] && !Rch[k]) { Rch[k] = 1; st[sp++] = k; } }
        while (sp) { const k = st[--sp], x = k % W4; if (x === 0 || x === W4 - 1) continue; for (let j = 0; j < 8; j++) { const k2 = k + DK8[j]; if (k2 < 0 || k2 >= N4 || !G[k2] || Rch[k2]) continue; Rch[k2] = 1; st[sp++] = k2; } }
        out.push(Rch); yield; }
      return (x, y, fl) => { const xi = Math.round(x), li = Math.round(y - y4); return xi >= 0 && xi < W4 && li >= 0 && li < H4 && out[fl][li * W4 + xi] === 1; }; })();
    const reachAt = (x, y, z0, z1, fl, ox, oy) => { const Hc = (fl ? DK : 0) + R, dh = Math.min(z1, Math.max(z0, Hc)) - Hc; if (Math.abs(dh) >= R) return false;
      const rb = Math.sqrt(R * R - dh * dh); for (let t = 0; t <= rb; t += 1) for (let u = -rb; u <= rb; u += 1) if (t * t + u * u <= rb * rb && FREE4(x + ox * t - oy * u, y + oy * t + ox * u, fl)) return true; return false; };
    const capOut = (p, L, sd, a, b, z0, z1) => { const ox = L[0] * sd, oy = L[1] * sd; let o = a; for (let w = a; w <= b + 1e-6; w += 0.5) { const x = p[0] + ox * w, y = p[1] + oy * w; if (reachAt(x, y, z0, z1, 0, ox, oy) || reachAt(x, y, z0, z1, 1, ox, oy)) break; o = w; } return Math.max(a, o < b ? o - 0.8 : o); };
    // (a part standing r round (x, y) over heights z0 to z1: does any free ball reach it)
    const touches = (x, y, r, z0, z1) => { for (const fl of [0, 1]) { const Hc = (fl ? DK : 0) + R, dh = Math.min(z1, Math.max(z0, Hc)) - Hc; if (Math.abs(dh) >= R) continue; const rr = r + Math.sqrt(R * R - dh * dh);
      for (let dy = -rr; dy <= rr; dy += 1) for (let dx = -rr; dx <= rr; dx += 1) if (dx * dx + dy * dy <= rr * rr && FREE4(x + dx, y + dy, fl)) return true; } return false; };
    // (a channel's two walls held in: the wall's outer face where balls reach under hs, a flange over their heads above it;
    // if no wall fits, its inner face comes in, down to R + 0.6 off the path)
    const holdIn = (p, L, wIn, wOut, zBase, zt, flange) => { const r = {}, hs = 2 * R + 0.4, zTop = zt + (wOut - wIn) / 2;
      for (const sd of [1, -1]) { const one = zBase >= hs - 0.01 || zTop <= hs + 6, low = capOut(p, L, sd, wIn - 0.5, wOut, zBase, one ? zTop : hs), top = one ? low : capOut(p, L, sd, wIn - 0.5, wOut, hs, zTop), lo = Math.min(low, top);
        const a = lo >= wIn + 1.5 ? wIn - 0.5 : Math.max(R + 0.6, lo - 2.2), bLow = Math.max(lo, a + 1.6), b = flange ? Math.max(bLow, Math.min(wOut, top)) : bLow;
        r[sd] = { a, b, bLow, hs: one ? zBase : hs }; } return r; };
    // (the held-in faces smoothed along the path, never out past any sample's own limit: a running minimum over nine samples,
    // then a mean over seven of those; a ragged limit drew a wavy wall)
    // (wm, wa: those two windows' half widths in samples; the girder's are wider, 2026-12-04: its faces changed width over 9 to 21
    // and read, from the game's camera, as bulges along it)
    const smoothIn = (H, wm = 4, wa = 3, keys = ['bLow', 'b']) => { for (const sd of [1, -1]) for (const key of keys) { const v = H.map((h) => h[sd][key]), m = v.map((_, i) => Math.min(...v.slice(Math.max(0, i - wm), i + wm + 1)));
        H.forEach((h, i) => { let t = 0, c = 0; for (let k = Math.max(0, i - wa); k <= Math.min(m.length - 1, i + wa); k++) { t += m[k]; c++; } h[sd][key] = t / c; }); }
      for (const h of H) for (const sd of [1, -1]) { const q = h[sd]; q.b = Math.max(q.b, q.bLow); q.a = Math.min(q.a, q.bLow - 1.6); } };
    // the room's ice: frosted, lit from within, a clear coat
    const ICE = new MeshPhysicalMaterial({ color: 0xE2F6FF, map: frostT(5, 1), emissive: new Color('#3FA9E0'), emissiveIntensity: 0.32, transparent: true, opacity: 0.88, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.12, envMapIntensity: 1.0 });
    // A BALL UNDER THE ICE (2026-12-04, the owner on the ice run over the deck: "when a ball goes under it, it can still be seen.
    // It should look like the ball is going under"). There is no ghost (render: the ball, "Yes, all rooms"). The ice
    // itself shows it, as frosted ice would: where the ice stands between the eye and the ball, a soft shape the ball's size,
    // darker than the ice and of its blue, a little lighter at its middle (it is round), with no highlight of its own. Per
    // pixel, from the ball's place (TNKB.frost, set each frame): nothing of it on ice that is behind the ball.
    TNKB.frost = { ball: { value: new Float32Array([0, -1e4, 0, R]) }, k: { value: 0 } };
    ICE.onBeforeCompile = (sh) => {
      sh.uniforms.uFrostBall = TNKB.frost.ball; sh.uniforms.uFrostK = TNKB.frost.k;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vFrostW;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvFrostW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFrostW;\nuniform vec4 uFrostBall;\nuniform float uFrostK;').replace('#include <opaque_fragment>',
        'if (uFrostK > 0.0) { vec3 fR = normalize(vFrostW - cameraPosition); float fTB = dot(uFrostBall.xyz - cameraPosition, fR), fD = length(cameraPosition + fR * fTB - uFrostBall.xyz);\n' +
        '  float fM = uFrostK * step(length(vFrostW - cameraPosition), fTB) * (1.0 - smoothstep(uFrostBall.w * 0.4, uFrostBall.w * 1.2, fD)), fC = 1.0 - smoothstep(0.0, uFrostBall.w, fD);\n' +
        '  outgoingLight = mix(outgoingLight, mix(vec3(0.05, 0.11, 0.21), vec3(0.15, 0.28, 0.42), fC * fC), fM * 0.6); diffuseColor.a = mix(diffuseColor.a, 1.0, fM * 0.8); }\n#include <opaque_fragment>'); };
    ICE.customProgramCacheKey = () => 'iceFrost';
    {
      for (const g0 of PU.gate) { tube(M.chrome, [[g0[0], g0[1], 0], [g0[0], g0[1], 26]], 4.6, 14); acorn(g0[0], g0[1], 26, 4.4); castShadow((c) => { c.beginPath(); c.arc(g0[0], g0[1], 5, 0, Math.PI * 2); c.fill(); }, 26, 0.45, null, g0[1]); inv('post', g0[0], g0[1], 'pump intake post'); }
      const all = rp(PU, 3, 0, PU.L), plan = all.map((p) => [p[0], p[1]]), n = all.length, Lr = laterals(plan, false);
      // (its floor sunk by the slope where it is steep: the ball is drawn R over its path)
      const sg = all.map((p, i) => { const a = all[Math.max(0, i - 1)], b = all[Math.min(n - 1, i + 1)], dp = Math.hypot(b[0] - a[0], b[1] - a[1]), dz = Math.abs(b[2] - a[2]), L3 = Math.hypot(dp, dz) || 1; return Math.min(22, R * (L3 / Math.max(dp, 1e-3) - 1)); });
      // (the channel's walls held in to the physics: its intake's walls are FP.pumpHalf - 2 out, its posts the gate's; the run
      // over the plinth inside the island's circle, and the deck's railing where it crosses the deck; R + 4 where it comes down
      // to the deck, walled there. The model's mouth flared to 44: balls on the floor stood in it)
      const wIn = (i) => R + 1.5 + 2.5 * Math.pow(1 - clamp(all[i][3] / 12, 0, 1), 2);
      // (2026-12-04, soft corners: its walls rise out of the floor over the mouth's first 22, as the feed line's do, and its floor
      // meets the table and the deck flush at its two ends; each wall's end a rounded nose)
      const rise = (i) => 0.08 + 0.92 * ss(0, 22, all[i][3]), flush = (i) => ss(0, 6, all[i][3]) * ss(0, 6, PU.L - all[i][3]);
      // (2026-12-05: its floor's top under the ball as it rolls (rollEnv), 0.75 under it, the glow strip's 0.45 under it: sunk by
      // the slope alone it stood 3.2 in the ball where the run steepens onto the deck, and the glow strip on it 0.9 in it everywhere)
      const envP = rollEnv(PU);
      yield 0.451;
      const qa = all.map((p, i) => { const z = p[2] - sg[i], zBase = z < 30 ? 0 : z - 8, zt = z + 0.5 + (R + 3.5) * rise(i), h = holdIn(p, Lr[i], wIn(i), wIn(i) + 7, zBase, zt), dip = 4 * ss(4, 18, p[3]);
        return { wIn: wIn(i), zb: Math.min(p[2] + 0.5 * flush(i), rollTop(envP, p, Lr[i], wIn(i), dip) - 0.75), zt, zBase, dip, h }; });
      smoothIn(qa.map((q) => q.h)); for (const q of qa) q.wIn = Math.min(q.wIn, q.h[1].bLow - 0.4, q.h[-1].bLow - 0.4);
      yield 0.466;
      sweepU(plan, (i, sd) => { const q = qa[i]; if (!sd) return q; const h = q.h[sd]; return { ...q, a: h.a, wOut: h.b, bLow: h.bLow, hSplit: h.hs }; }, ICE, ICE);
      for (const i of [0, n - 1]) for (const sd of [1, -1]) { const q = qa[i], h = q.h[sd], r = (h.b - h.a) / 2, o = (h.a + h.b) / 2, x = all[i][0] + Lr[i][0] * sd * o, y = all[i][1] + Lr[i][1] * sd * o;
        lput(ICE, placed(new CylinderGeometry(r, r, Math.max(0.05, q.zt - q.zBase), 16), x, y, (q.zt + q.zBase) / 2)); lput(ICE, placed(new SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), x, y, q.zt)); }
      // THE ICE RUN's END (2026-12-05): its flap, on the fuel deck at the physics' gate (out only; until now the gates' loop drew it
      // on the floor under the deck, 46 below where it is). The run comes down onto the deck at 57 degrees, its ball's middle on
      // the gate's line as the ride ends, so the bar is high: at 94 (the deck + 48) it is 1.0 clear of the ball coming down, at 90
      // it stood 1.0 in it. Two chrome posts out of the run's two end noses, acorn heads as the intake's posts have, a chrome bar,
      // a frosted ice-blue flap with a chrome band at its foot, 8 over the deck; the ball pushes it open as it comes (push, in the
      // gates' loop), as every flap's
      { const G = SIM.GATES.find((q) => q.rail === PU.id);
        if (G) { const hold = new Group(), swing = new Group(), mx = (G.a[0] + G.b[0]) / 2, my = (G.a[1] + G.b[1]) / 2, ang = Math.atan2(G.b[1] - G.a[1], G.b[0] - G.a[0]), len = Math.hypot(G.b[0] - G.a[0], G.b[1] - G.a[1]), H = DK + 48, drop = H - 1.2 - (DK + 8);
          const FLAPM = std({ color: 0xBFE3F5, roughness: 0.3, metalness: 0.45 });
          hold.add(swing); hold.position.set(WX(mx), H, WZ(my)); hold.rotation.y = -ang;
          hold.add(new Mesh(new CylinderGeometry(1.35, 1.35, len - 2, 16).rotateZ(Math.PI / 2), M.chrome));
          const fl = new Mesh(new RoundedBoxGeometry(len - 9, drop, 2.0, 3, 0.9), FLAPM); fl.position.y = -drop / 2 - 1.2; swing.add(fl);
          const band = new Mesh(new RoundedBoxGeometry(len - 9, 2.6, 2.4, 3, 1.1), M.chrome); band.position.y = -drop + 0.2; swing.add(band);
          scene.add(hold); gates.push({ swing, a: 0, v: 0, G, push: { hold, r0: 1.2, r1: drop + 1.2 + 0.2, half: 1.25, w: (len - 9) / 2, rail: PU.id } });
          for (const p of [G.a, G.b]) { tube(M.chrome, [[p[0], p[1], DK], [p[0], p[1], H + 0.5]], 1.6, 16); acorn(p[0], p[1], H + 0.5, 2.6); inv('post', p[0], p[1], 'pump line end post'); }
          deckSh.push([(c) => { c.lineWidth = 3; c.beginPath(); c.moveTo(G.a[0], G.a[1]); c.lineTo(G.b[0], G.b[1]); c.stroke(); }, 48, 0.35]);
          for (const p of [G.a, G.b]) deckSh.push([(c) => { c.beginPath(); c.arc(p[0], p[1], 2.4, 0, Math.PI * 2); c.fill(); }, 30, 0.35]);
          inv('moving', mx, my, 'pump line end flap'); TNKB.info.pumpFlap = { bar: H, foot: +(H - 1.2 - drop).toFixed(1), mid: [+mx.toFixed(1), +(my - y4).toFixed(1)] }; } }
      // its light: a glow strip along the run's floor
      const gl = new GB(); sweepFaces(gl, plan, (i) => boxProf(qa[i].wIn * 0.55, qa[i].zb - 0.2, qa[i].zb + 0.3)); scene.add(new Mesh(gl.geo(), new MeshBasicMaterial({ color: new Color('#5FD4FF'), transparent: true, opacity: 0.35, toneMapped: false })));
      // icicles under the outer lip, where the run is up off the floor
      const icM = new MeshPhysicalMaterial({ color: 0xEAF8FF, emissive: new Color('#5FC4F0'), emissiveIntensity: 0.25, transparent: true, opacity: 0.85, roughness: 0.2, clearcoat: 1 });
      // (2026-12-05: none where a ball on a ride passes under it: one turn of the run hung its icicles 4.8 into the ball on the
      // turn below it. The ball's centre along every line through the room, against an icicle (1.6 round, from z - 8 down L))
      const RB = []; for (const r of [PU, SIM.RAMP_T, SIM.SPILLW, SIM.FEED_DOWN]) for (let s = 0; s <= r.L; s += 1) { const q = SIM.railPos(r, s); if (q[1] > y4 - 60 && q[1] < y4 + 1000) RB.push([q[0], q[1], q[2] + R]); }
      const underRide = (x, y, z0, z1) => RB.some((b) => (b[0] - x) ** 2 + (b[1] - y) ** 2 < (R + 2.2) ** 2 && b[2] > z0 - R - 0.6 && b[2] < z1 + R + 0.6);
      yield 0.488;
      for (let i = 4; i < n; i += 4) { const p = all[i], z = p[2] - sg[i]; if (z < 26) continue; for (const sd of [1, -1]) { const L = 4 + 6 * fhHash(i, sd + 3), h = qa[i].h[sd], o = (h.a + h.bLow) / 2, x = p[0] + Lr[i][0] * sd * o, y = p[1] + Lr[i][1] * sd * o;
        if (underRide(x, y, z - 8 - L, z - 8)) continue;
        // (trio-div, 2026-12-08: none low over the fuel deck, wherever on it: the half-turn pump comes down over the deck, and the
        // free-floor map left the corner by its end out, so icicles there hung 15 into a ball on the deck; the bots found it)
        if (z - 8 - L < DK + 2 * R + 1 && inPoly(DECKP, x, y)) continue;
        if (reachAt(x, y, z - 8 - L, z - 8, 0, Lr[i][0] * sd, Lr[i][1] * sd) || reachAt(x, y, z - 8 - L, z - 8, 1, Lr[i][0] * sd, Lr[i][1] * sd) || reachAt(x, y, z - 8 - L, z - 8, 0, -Lr[i][0] * sd, -Lr[i][1] * sd) || reachAt(x, y, z - 8 - L, z - 8, 1, -Lr[i][0] * sd, -Lr[i][1] * sd)) continue;
        const m = new Mesh(merge([new CylinderGeometry(1.6, 0.6, L, 10, 1, true).translate(0, -L / 2, 0), new SphereGeometry(0.6, 10, 3, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, -L, 0)]), icM); m.position.set(WX(x), z - 8, WZ(y)); scene.add(m); } }      // (2026-12-04: a blunt, rounded tip, not a needle; one mesh each, as before)
      // the cryo-pump's drum where it holds the ball: a frosted steel housing, an amber ring round its intake (22 across, inside
      // the intake's walls: the model's 26.5 stood out over the floor where the walls end)
      { const i = all.findIndex((p) => p[3] >= HS), p = all[Math.max(0, i)], q = all[Math.min(n - 1, i + 2)], d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
        // (2026-12-04, soft corners: a shell 1.5 thick with its ends rounded over and a rolled bead round each rim, and the frost
        // band a ring with rounded edges: two open cylinders before, paper thin. Nothing of it farther out than the 21.8 it was)
        // (2026-12-05: the drum bends with the line. It was straight, on the line's direction where it holds the ball, and the
        // line turns 30 degrees in its front half: a ball coming in stood 7 into its rim. Now its shell is swept round the ball's
        // own path, 30 long, so the ball is on its axis all the way through; the same rims, frost band and amber ring, each square
        // to the line where it stands)
        const at = (s) => { const a = SIM.railPos(PU, s - 1), b = SIM.railPos(PU, s + 1), c = SIM.railPos(PU, s); return { c: [c[0], c[1], c[2] + R], d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]] }; };
        { const P3 = []; for (let s = HS - 15; s <= HS + 15 + 1e-6; s += 1) { const q = SIM.railPos(PU, s); P3.push([q[0], q[1], q[2] + R]); }
          const W = P3.map((q) => new Vector3(WX(q[0]), q[2], WZ(q[1]))), F = frames(W), g = new GB(), seg = 64, ring = (i, r, sg) => { const { N, B } = F[i], o = [];
            for (let k = 0; k <= seg; k++) { const an = k / seg * Math.PI * 2, c = Math.cos(an), sn = Math.sin(an), nx = N.x * c + B.x * sn, ny = N.y * c + B.y * sn, nz = N.z * c + B.z * sn; o.push(g.v(W[i].x + nx * r, W[i].y + ny * r, W[i].z + nz * r, nx * sg, ny * sg, nz * sg)); } return o; };
          const RO = W.map((_, i) => ring(i, 21.4, 1)), RI = W.map((_, i) => ring(i, 19.9, -1));
          for (let i = 1; i < W.length; i++) for (let k = 0; k < seg; k++) { g.quad(RO[i - 1][k], RO[i][k], RO[i][k + 1], RO[i - 1][k + 1]); g.quad(RI[i - 1][k + 1], RI[i][k + 1], RI[i][k], RI[i - 1][k]); }
          for (const i of [0, W.length - 1]) { const T = F[i].T.clone().multiplyScalar(i ? 1 : -1), A = ring(i, 21.4, 1).map((id) => g.v(g.p[id * 3], g.p[id * 3 + 1], g.p[id * 3 + 2], T.x, T.y, T.z)), Bq = ring(i, 19.9, 1).map((id) => g.v(g.p[id * 3], g.p[id * 3 + 1], g.p[id * 3 + 2], T.x, T.y, T.z));
            for (let k = 0; k < seg; k++) i ? g.quad(A[k], A[k + 1], Bq[k + 1], Bq[k]) : g.quad(A[k + 1], A[k], Bq[k], Bq[k + 1]); }
          lput(MT.steelLt, g.geo()); }
        for (const e of [-14.4, 14.4]) { const q = at(HS + e); lput(MT.steelLt, along(new TorusGeometry(20.65, 1.15, 12, 64).rotateX(Math.PI / 2), q.c[0], q.c[1], q.c[2], q.d[0], q.d[1], q.d[2])); }
        { const q = at(HS); lput(MT.frostPipe, along(tubeLathe(20.9, 21.8, 8, 0.45, 64), q.c[0], q.c[1], q.c[2], q.d[0], q.d[1], q.d[2])); }
        { const q = at(HS - 3.6); TNKB.drumMat = LAMPM('#FFB347', 0.9); lput(TNKB.drumMat, along(new TorusGeometry(20.6, 1.6, 10, 40).rotateX(Math.PI / 2), q.c[0], q.c[1], q.c[2], q.d[0], q.d[1], q.d[2])); }
        TNKB.drumGlow = new Mesh(flat(new PlaneGeometry(80, 80)), glowMat('#FFB347', 0)); TNKB.drumGlow.position.set(WX(FP.pumpMouth[0]), 1.2, WZ(F4(FP.pumpMouth[1]))); TNKB.drumGlow.renderOrder = 4; scene.add(TNKB.drumGlow);
        inv('moving', p[0], p[1], 'pump drum'); TNKB.info.drum = { at: [+p[0].toFixed(1), +(p[1] - y4).toFixed(1), +(p[2] + R).toFixed(1)], r: 21.8 }; }
      // frozen to the tank: ice struts from the tank's flank to the run
      const IC0 = P4([FP.island[0], FP.island[1]]);
      // (2026-12-05: none across the ball's way: the run's lower turn passes between the tank and its upper turn, and a strut
      // from the tank to the upper turn stood 4.8 into the ball rolling under it. A strut is left out if a ball on any line
      // through the room comes within R of it)
      const segD = (P, A, B) => { const dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], l2 = dx * dx + dy * dy + dz * dz || 1e-9; let t = ((P[0] - A[0]) * dx + (P[1] - A[1]) * dy + (P[2] - A[2]) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; return Math.hypot(P[0] - A[0] - dx * t, P[1] - A[1] - dy * t, P[2] - A[2] - dz * t); };
      for (let i = 10; i < n; i += 14) { const p = all[i], z = p[2] - sg[i]; if (z < 26) continue; const dx = p[0] - IC0[0], dy = p[1] - IC0[1], L2 = Math.hypot(dx, dy) || 1;
        const A = [IC0[0] + dx / L2 * FP.tankR, IC0[1] + dy / L2 * FP.tankR, z - 4], B = [p[0] - dx / L2 * (qa[i].wIn - 2), p[1] - dy / L2 * (qa[i].wIn - 2), z - 4];
        if (RB.some((b) => segD(b, A, B) < R + 2.6 + 0.4)) continue;
        // (trio-div, 2026-12-08: none low over the fuel deck either: the half-turn pump comes down to the deck by the tank, and a
        // strut there stood 15 into a free ball on the deck; the bots found it)
        if (z - 4 - 2.6 < DK + 2 * R + 0.4 && [0.1, 0.3, 0.5, 0.7, 0.9].some((t) => inPoly(DECKP, A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t))) continue;
        tube(icM, [A, B], 2.6, 8); }
      for (let i = 1; i < n; i++) { const a = all[i - 1], b = all[i]; shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2, 52, 0.16]); }
      TNKB.info.pump = { L: +PU.L.toFixed(1), hold: +HS.toFixed(1) };
      inv('guide', 90, F4(300), 'ice run'); inv('guide', 160, F4(210), 'ice run (over the tank)');
    }
    // ======== OPTION B's LOWER HALF (the owner's pick on sheet J: "use the gauge bumpers and leak valve targets on opposite
    // sides. Make the gauge bumpers a little bigger"). THE GAUGE BUMPERS (SIM.TGAUGES; Pressurise: all three into the red), right
    // of the well: a gunmetal flange, a body of lit frosted ice (the bumper's light), the chrome ring that kicks (the physics'
    // circle), and a steel gauge case: a cream dial under a glass dome, its orange needle reading the gauge's pressure (g.F.gauge,
    // K.GAUGE_N hits to the red: the needle eased round, TNKB.update) ========
    {
      const GUN = std({ color: 0x3C454F, metalness: 0.8, roughness: 0.34 }), CHR = std({ color: 0xF2F5F8, metalness: 0.92, roughness: 0.15 });
      const lathe = (P, seg) => new LatheGeometry(P.map(([r, h]) => new Vector2(r, h)), seg || 64);
      // the dial: blue to 22%, red from 76%, ticks, LOX PSI; its needle is a part of its own (it moves)
      const DIAL = (() => { const c = cv(256, 256), g = c.getContext('2d'), a0 = Math.PI * 0.75, a1 = Math.PI * 2.25;
        const rg = g.createRadialGradient(118, 112, 8, 128, 128, 128); rg.addColorStop(0, '#F6F1E4'); rg.addColorStop(0.8, '#DED5C0'); rg.addColorStop(1, '#8E8470');
        g.fillStyle = rg; g.beginPath(); g.arc(128, 128, 128, 0, 7); g.fill(); g.lineCap = 'butt';
        g.lineWidth = 13; g.strokeStyle = '#2F78BE'; g.beginPath(); g.arc(128, 128, 97, a0, a0 + (a1 - a0) * 0.22); g.stroke();
        g.strokeStyle = '#C8341F'; g.beginPath(); g.arc(128, 128, 97, a0 + (a1 - a0) * 0.76, a1); g.stroke();
        for (let i = 0; i <= 40; i++) { const a = a0 + (a1 - a0) * i / 40, mj = i % 5 === 0; g.strokeStyle = '#1C2026'; g.lineWidth = mj ? 4.5 : 2; g.beginPath(); g.moveTo(128 + Math.cos(a) * (mj ? 74 : 83), 128 + Math.sin(a) * (mj ? 74 : 83)); g.lineTo(128 + Math.cos(a) * 104, 128 + Math.sin(a) * 104); g.stroke(); }
        g.fillStyle = '#1C2026'; g.font = 'bold 25px Helvetica, Arial'; g.textAlign = 'center'; g.fillText('LOX', 128, 172); g.font = 'bold 17px Helvetica, Arial'; g.fillText('PSI', 128, 194);
        const t = ctex(c); t.anisotropy = maxAniso; return t; })();
      const GLASS = new MeshPhysicalMaterial({ color: 0xFFFFFF, transparent: true, opacity: 0.16, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.02, depthWrite: false });
      const NEEDLE = std({ color: 0xE2481E, emissive: 0xE2481E, emissiveIntensity: 0.22, roughness: 0.4 }), NSH = new MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false });
      const HUB = std({ color: 0x2A2E35, metalness: 0.6, roughness: 0.3 });
      for (const b of bumps) { if (b.tgauge == null) continue;
        // (its sizes the model's, for the physics' circle: x1.15 across at 23, x1.1 up; its rings and cap held to 22.6 across,
        // inside the circle: the model's stood 0.2 out of it, into balls glancing off)
        const x = b.x, y = b.y, S = b.r / 20, H = 1.1, atB = (geo, h) => geo.scale(S, H, S).translate(WX(x), h * H, WZ(y));
        b.bodyMat = new MeshPhysicalMaterial({ color: 0xBFEFFF, emissive: new Color('#46C8FF'), emissiveIntensity: 0.85, roughness: 0.3, map: frostT(2, 1), clearcoat: 1, clearcoatRoughness: 0.1 });
        lput(GUN, atB(lathe([[0, 0.1], [23, 0.1], [23.4, 1.2], [22.2, 2.8], [18, 3.4], [17, 3.4]]), 0));
        scene.add(new Mesh(atB(new CylinderGeometry(16.5, 16.5, 9.2, 48, 1, true), 3.4 + 4.6), b.bodyMat));
        lput(CHR, atB(flat(new TorusGeometry(17.95, 1.7, 14, 56)), 13.2));
        lput(GUN, atB(new CylinderGeometry(15.2, 15.2, 2.4, 40), 13.2));
        lput(GUN, atB(lathe([[0, 14.6], [18.9, 14.6], [19.6, 15.6], [19.6, 22], [19.1, 23.2], [17.6, 23.4], [0, 23.4]]), 0));
        lput(CHR, atB(flat(new TorusGeometry(18.4, 1.7, 14, 56)), 23.5));
        const hF = 23.5 * H, face = new Mesh(flat(new CircleGeometry(17, 64)), std({ map: DIAL, roughness: 0.5, emissive: 0xFFFFFF, emissiveMap: DIAL, emissiveIntensity: 0.16 })); face.position.set(WX(x), hF, WZ(y)); face.scale.set(S, 1, S); scene.add(face);
        // the needle (its pivot the dial's middle, along +x; turned by TNKB.update), its shadow on the dial, the hub over it
        const k8 = 17 * S / 128, mk = (mat, dx, dz, h) => { const m = new Mesh(new BoxGeometry(110 * k8, 0.3, 6 * k8).translate(37 * k8, 0, 0), mat); m.position.set(WX(x) + dx, h, WZ(y) + dz); scene.add(m); return m; };
        b.nsh = mk(NSH, 3 * k8, 5 * k8, hF + 0.12); b.nsh.renderOrder = 8; b.needle = mk(NEEDLE, 0, 0, hF + 0.3);
        { const hb = new Mesh(new SphereGeometry(12 * k8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), HUB); hb.scale.y = 0.45; hb.position.set(WX(x), hF + 0.35, WZ(y)); scene.add(hb); }
        const dome = new Mesh(new SphereGeometry(17.4, 48, 12, 0, Math.PI * 2, 0, 0.7), GLASS); dome.scale.set(S, 0.42 * H, S); dome.position.set(WX(x), 23.3 * H, WZ(y)); dome.renderOrder = 9; scene.add(dome);
        b.glow = new Mesh(flat(new RingGeometry(20 * S, 36 * S, 64)), glowMat('#7FD8FF', 0.32)); b.glow.position.set(WX(x), 0.6, WZ(y)); b.glow.renderOrder = 7; scene.add(b.glow);
        castShadow((c) => { c.beginPath(); c.arc(x + 3, y + 4, 21 * S, 0, Math.PI * 2); c.fill(); }, 22 * H, 0.42, null, y);
        b.v = 0.1; b.vel = 0; b.top = 23.5 * H + 2;
        inv('moving', x, y, 'gauge bumper'); }
    }
    // ======== THE LEAK TARGETS (SIM.LEAKS; Leak hunt: the lit one is the leak, g.F.leak) on THE LEAK BANK: each target's body a
    // wedge from the side wall (TNK.leakBody: its roof falling 30 degrees from the wall to the face's upper end, its underside 30
    // back up to the wall), the three one moulded bank along the wall, the room's frost, its edges rounded (2 inside the
    // physics' 3). Each target a frosted face lit from behind with the valve's wheel (cyan: a leak to find) in a chrome frame,
    // its red handwheel on top, its face to the right flipper (the physics' normal) ========
    {
      const LBD = SIM.TNK.leakBody, X0 = LBD[0][0][0], BH = 26;
      { // (2026-12-04, Vertical Pinball 8: the bank read as a bright white sawtooth down the wall. Its plan stays the physics' (the
        // notches are where the middle target's right-flipper shots bank in: roof, underside, face; filled, it lost them all). Each
        // notch is one point now, where its two sides meet, filleted 12: a ball reaches 12.7 from that point at most, so the round
        // is out of its reach; the targets' ends 5. And the room's steel, darker, the frost only a light dusting on its top.)
        const meet = (a, b, c, d) => { const r = [b[0] - a[0], b[1] - a[1]], s = [d[0] - c[0], d[1] - c[1]], den = r[0] * s[1] - r[1] * s[0];
          if (Math.abs(den) < 1e-6) return [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2]; const t = ((c[0] - a[0]) * s[1] - (c[1] - a[1]) * s[0]) / den; return [a[0] + r[0] * t, a[1] + r[1] * t]; };
        const P = [], R = [];
        // (2026-12-04, soft corners: the vent stack's blade ran down into the bank's top end in a sharp V. The bank now begins up
        // the blade (S1, inside the stack), so its face meets the blade at C, where the two cross, in an inside round of 12: a
        // ball in that crook stands 21.8 from C at the nearest, out of the round's reach)
        const VA = FP.vstack[FP.vstack.length - 2], VT = FP.vstack[FP.vstack.length - 1], W0 = LBD[0][0], U0 = LBD[0][1];
        // (its side along the blade 2.2 inside the blade's line, so that, grown by 2 with the rest of the bank (whose physics faces
        // have rad 2; the blade's has none), it stands on the line: on it, a ball against the blade sank 0.96 into the bank)
        const vd = Math.hypot(VA[0] - VT[0], VA[1] - VT[1]), bx = (VA[0] - VT[0]) / vd, by = (VA[1] - VT[1]) / vd; let nx = -by, ny = bx;
        if ((45 - (VA[0] + VT[0]) / 2) * nx + (440 - (VA[1] + VT[1]) / 2) * ny < 0) { nx = -nx; ny = -ny; }
        const C0 = meet(P4([VT[0] + nx * 2.2, VT[1] + ny * 2.2]), P4([VA[0] + nx * 2.2, VA[1] + ny * 2.2]), W0, U0), S1 = [C0[0] + bx * 30, C0[1] + by * 30];
        LBD.forEach((q, k) => { const [W, U, L, B] = q;
          if (k === 0) { P.push(S1, C0); R.push(0.01, 12); }
          P.push(U, L); R.push(5, 5);
          if (k < LBD.length - 1) { const nx = LBD[k + 1]; P.push(meet(L, B, nx[0], nx[1])); R.push(12); } else { P.push(B); R.push(6); } });
        const outl = P.concat([[X0 - 8, P[P.length - 1][1]], [X0 - 8, P[0][1]]]), rr = R.concat([0.01, 0.01]), yW = LBD[0][0][1];
        const bank = cleanPoly(roundPoly(grow(outl, 2), rr, 10));
        const BANKSIDE = rimShade(std({ color: 0x5A7489, roughness: 0.55, metalness: 0.18 }), 0.35);   // (metal 0.5 mirrored the dark room: black, a hole)
        const BANKTOP = std({ color: 0x6A8296, map: MT.frostFlat.map, roughness: 0.48, metalness: 0.35 });
        fpr2(BANKSIDE, BANKTOP, bank, 0, BH, 3.2, { uvBox: [X0 - 8, yW, 80, 240], dome: 0.3 });
        castShadow((c) => { c.beginPath(); bank.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, BH, 0.5, null, P[0][1] + 100);
        TNKB.leakBank = bank; inv('guide', X0 + 20, (P[0][1] + P[P.length - 1][1]) / 2, 'leak bank'); }
      const GUN = std({ color: 0x3C454F, metalness: 0.8, roughness: 0.34 }), CHR = std({ color: 0xF2F5F8, metalness: 0.92, roughness: 0.15 }), RED = std({ color: 0xC22A1C, roughness: 0.38, metalness: 0.2 });
      SIM.LEAKS.forEach((si) => { const T = SIM.STANDS[si], S = stands[si], x = T[0], y = T[1], n = [T[5], T[6]], t = [T[2], T[3]], ang = Math.atan2(n[1], n[0]);
        const rect = (w, d, off) => cleanPoly(roundPoly([[-w, -d], [w, -d], [w, d], [-w, d]], Math.min(2.2, d * 0.9), 6)).map(([u, v]) => [x + t[0] * u + n[0] * (v + off), y + t[1] * u + n[1] * (v + off)]);
        { const g = new GB(); filletPrism(g, rect(16, 6, -3), 0, 4, 1.2, { dome: 0.5 }); lput(GUN, g.geo()); }
        { const g = new GB(); filletPrism(g, rect(T[4], 3.2, 0), 4, 33, 1.6, { dome: 0.6 }); lput(CHR, g.geo()); }
        const f = new Mesh(new PlaneGeometry(22, 26), S.faceMat); f.position.set(WX(x + n[0] * 3.4), 18.5, WZ(y + n[1] * 3.4)); f.rotation.y = -ang + Math.PI / 2; scene.add(f);
        const hx = x - n[0] * 0.5, hy = y - n[1] * 0.5;
        lput(CHR, placed(new CylinderGeometry(1.2, 1.2, 6, 12), hx, hy, 36));
        lput(RED, placed(flat(new TorusGeometry(6.2, 1.25, 10, 32)), hx, hy, 39));
        for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3; lput(RED, new CylinderGeometry(0.6, 0.6, 6.2, 10).rotateZ(Math.PI / 2).translate(3.1, 0, 0).rotateY(a).translate(WX(hx), 39, WZ(hy))); }      // (round spokes, 2026-12-04)
        lput(CHR, placed(new SphereGeometry(1.8, 12, 8), hx, hy, 39.2));
        castShadow((c) => { c.beginPath(); c.ellipse(x - n[0] * 8, y - n[1] * 8, 18, 9, ang + Math.PI / 2, 0, Math.PI * 2); c.fill(); }, 34, 0.42, null, y);
        S.glow = new Mesh(flat(new RingGeometry(0.01, 18, 48)), glowMat('#7FE6FF', 0)); S.glow.position.set(WX(x + n[0] * 12), 0.6, WZ(y + n[1] * 12)); S.glow.renderOrder = 7; scene.add(S.glow);
        inv('moving', x, y, 'leak target'); });
    }

    // ======== THE SPILLWAY's CHUTE: the deck's lowest corner, down the tank's flank, setting the ball down clear of the plinth,
    // aimed at the sinkhole; a curved steel channel, chrome lips, yellow edges (in the pocket behind the face's chute wall: no free
    // ball reaches it) ========
    {
      const S = SIM.SPILLW, sp = rp(S, 2, 0, S.L), plan = sp.map((p) => [p[0], p[1]]), Ls = laterals(plan, false), W = 16;
      // (2026-12-04, soft corners: the floor plate's edges and the side plates' tops rounded over; the sides rise out of the floor
      // over their first 10, not cut off square; the yellow edges end round)
      // (2026-12-05: the floor plate's top under the ball as it rolls (rollEnv), 0.45 under it: at the path's height it stood 1.9
      // in the ball where the chute steepens)
      const envS = rollEnv(S), spTop = sp.map((p, i) => Math.min(p[2], rollTop(envS, p, Ls[i], W, 0) - 0.45));
      sweep(std({ color: 0x6F8496, roughness: 0.3, metalness: 0.85, side: DoubleSide }), plan, (i) => pillProf(W, spTop[i] - 1.4, spTop[i]), { smooth: true });
      // (its sides from 8 in: from the deck's edge itself, a ball on the deck at the edge's ends stood in their first lengths)
      const k8 = Math.max(0, sp.findIndex((p, i) => i > 0 && Math.hypot(p[0] - sp[0][0], p[1] - sp[0][1]) >= 8)), spS = sp.slice(k8), LsS = Ls.slice(k8);
      const sAcc = [0]; for (let i = 1; i < spS.length; i++) sAcc.push(sAcc[i - 1] + Math.hypot(spS[i][0] - spS[i - 1][0], spS[i][1] - spS[i - 1][1])); const hS = (i) => 1.6 + 7.4 * ss(0, 10, sAcc[i]);
      for (const sd of [1, -1]) { sweep(M.satin, spS.map((p, i) => [p[0] + LsS[i][0] * sd * (W - 0.8), p[1] + LsS[i][1] * sd * (W - 0.8)]), (i) => pillProf(0.8, spS[i][2] - 1.4, spS[i][2] + hS(i)), { smooth: true });
        // (the yellow edge on the side's top, 0.2 out and 0.4 down from where it was: on the chute's bend it stood 0.3 in the ball)
        tube(MT.yellow, spS.map((p, i) => [p[0] + LsS[i][0] * sd * (W - 0.6), p[1] + LsS[i][1] * sd * (W - 0.6), p[2] + hS(i)]), 1.3, 8); }
      word3('SPILL', 204, F4(226), DK, 6, -0.5);
      inv('guide', 240, F4(296), 'spillway chute');
    }

    // ======== THE FEED LINE, the way up, as THE GIRDER BRIDGE (design pass 2026-12-03, option B: the shortened red ramp, its
    // mouth at (412, 372) turned to the left flipper): a riveted orange box girder on the ball's own path (SIM.RAMP_T, from its
    // mouth to the separation ring), the ball's groove glowing along its top, its walls rising out of the floor at the mouth,
    // which flares wide; a steel lip on the floor before it; steel columns where it stands up off the floor; up the right side
    // into THE RISER, out of its top into THE DIVERTER, on up through the separation ring (the rest of the line, in the capsule,
    // is the room's own). The mouth's posts are the physics' gate posts (SIM.DRAW.posts, the star posts) ========
    const RT = SIM.RAMP_T, FORK = RT.forkS;
    let sRing = RT.L; for (let i = 0; i < RT.n; i++) if (RT.Y[i] < F4(-26)) { sRing = RT.S[i]; break; }
    TNKB.feedRing = sRing;
    // (trio-div, 2026-12-08: the girder from the mouth to the riser goes. The floor chute and its kicker are below (THE FEED
    // CHUTE); the girder is only the riser's channel now, from where the kicker's throw comes over into it (sG) to the ring)
    const sG = RT.kickS != null ? (() => { for (let i = 0; i < RT.n; i++) if (RT.S[i] > RT.kickS && RT.Y[i] <= F4(181)) return RT.S[i]; return 0; })() : 0;
    TNKB.girderS = sG;
    {
      const all = rp(RT, 3, sG, sRing), plan = all.map((p) => [p[0], p[1]]), n = all.length, Lr = laterals(plan, false);
      const ORANGE = rimShade(std({ color: 0xC8501E, roughness: 0.42, metalness: 0.35 }), 0.45), WEB = std({ color: 0x8A3412, roughness: 0.5, metalness: 0.3 });
      // (its clear half width the physics' skirt's, a little wider between the gate's posts. Its walls held in to the physics
      // (holdIn): under a ball's height their outer face no farther out than the skirt's and the side rails' walls, the girder's
      // flange over the ball's head above that; past lowIn, where balls roll under it, nothing of it under a ball's height. The
      // model's mouth flared to 47 and its sides hung to 18 under the path: balls on the floor stood in both)
      const W = RT.skirtW, wIn = (i) => W - 1 + 2 * Math.pow(1 - clamp(all[i][3] / 30, 0, 1), 2), rv0 = std({ color: 0xE89A60, roughness: 0.35, metalness: 0.6 });
      const rise = (i) => 0.18 + 0.82 * ss(0, 42, all[i][3]);     // (the walls rise out of the floor at the mouth)
      const CHAN = std({ color: 0x2E3740, roughness: 0.42, metalness: 0.75 }), addM = (geo, mat) => { const m = new Mesh(geo, mat); scene.add(m); return m; };
      // (its underside: on the floor at the mouth, z - 18 as it climbs, and over a ball's height (HB) from just before lowIn, where
      // balls roll under it. 2026-12-04, "one gentle curve": it stepped up there by 11 in one sample; now it curves up into that
      // height over the 22 before. Its faces' widths are smoothed over about 60 along, 21 and 19 samples, its inner faces too)
      const HB = 2 * R + 0.4, uw = (i) => ss(RT.lowIn - 24, RT.lowIn - 2, all[i][3]);
      // (2026-12-05: its floor's top under the ball as it rolls (rollEnv), 0.45 under it, the glowing groove's 0.1 under it: it
      // was the path's height + 0.6, in the ball by 1 on the climb and 8.9 where the line tips over the ring)
      const envT = rollEnv(RT);
      yield 0.507;
      const ga = all.map((p, i) => { const z = p[2], zb = Math.min(z + 0.6, rollTop(envT, p, Lr[i], wIn(i), 0) - 0.45), zBase = Math.max(0, z - 18, HB * uw(i)), zt = z + 3 + R * rise(i), h = holdIn(p, Lr[i], wIn(i), wIn(i) + 12, zBase, zt, true);
        return { wIn: wIn(i), zb, zt, zBase, thick: Math.max(1, Math.min(18, zb - Math.max(zBase, 1.1))), h }; });
      smoothIn(ga.map((q) => q.h), 10, 9, ['a', 'bLow', 'b']); for (const q of ga) q.wIn = Math.min(q.wIn, q.h[1].bLow - 0.4, q.h[-1].bLow - 0.4);
      sweepU(plan, (i, sd) => { const q = ga[i]; if (!sd) return q; const h = q.h[sd]; return { ...q, a: h.a, wOut: h.b, bLow: h.bLow, hSplit: h.hs }; }, null, ORANGE);
      TNKB.girder = { all, ga };      // (the riser sits under it: THE RISER)
      // THE HOLE UNDER THE GAUGE (2026-12-04, the owner's pick for mark A, 3a: "Yes, build 3a"). The channel's floor and its
      // glowing groove stop at the hole's front and back edges, 19 either side of the diverter's centre (the fork, at ly 46): two
      // pieces each, every piece's end sampled exactly on the hole's edge and closed by its own cap, so the cut is real faces that
      // edges and shadows follow (the owner's model threw the floor's pixels away in a shader). Between the walls' inner faces the
      // channel is open down into the riser (the throat, the trapdoors and the lit lips: with the diverter, below). The floor
      // slopes with the line: its top is 104.7 + 0.6 at the front edge and 112.9 + 0.6 at the back (the model's was level at 107.6)
      const HOLE = (() => { const yF = F4(46 + 19), yB = F4(46 - 19);
        const cut = (y) => { for (let i = 1; i < n; i++) { const a = all[i - 1], b = all[i]; if ((a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) { const u = (y - a[1]) / (b[1] - a[1]); return { i, u, p: a.map((v, k) => v + (b[k] - v) * u) }; } } return null; };
        const F = cut(yF), B = cut(yB); if (!F || !B) return null;
        const qL = (C) => { const a = ga[C.i - 1], b = ga[C.i], L = (k) => a[k] + (b[k] - a[k]) * C.u; return { wIn: L('wIn'), zb: L('zb'), thick: L('thick') }; };
        let aIn = 1e9; for (let i = F.i - 1; i <= B.i; i++) aIn = Math.min(aIn, ga[i].h[1].a, ga[i].h[-1].a);
        // (the floor's top and the line's x at any y over the hole: the girder's own samples, interpolated)
        const at = (y) => { const C = cut(y); if (!C) return null; const q = qL(C); return { x: C.p[0], z: C.p[2], top: q.zb }; };
        return { yF, yB, F, B, qF: qL(F), qB: qL(B), aIn, at }; })();
      if (HOLE) { const GROOVE = std({ color: 0x3A1206, emissive: new Color('#FF7A3A'), emissiveIntensity: 1.2, roughness: 0.4 });
        // (a piece's end sample is the cut point; the girder's own sample next to it is left out if it is nearer than a twentieth of a step)
        const i0 = HOLE.F.u < 0.05 ? HOLE.F.i - 1 : HOLE.F.i, i1 = HOLE.B.u > 0.95 ? HOLE.B.i + 1 : HOLE.B.i;
        for (const [P2, Q2] of [[all.slice(0, i0).concat([HOLE.F.p]), ga.slice(0, i0).concat([HOLE.qF])], [[HOLE.B.p].concat(all.slice(i1)), [HOLE.qB].concat(ga.slice(i1))]]) {
          const pl2 = P2.map((p) => [p[0], p[1]]), fl = new GB(); sweepFaces(fl, pl2, (k) => uFloor(Q2[k]), { smooth: true, capStrip: true }); addM(fl.geo(), CHAN);
          const gg = new GB(); sweepFaces(gg, pl2, (k) => boxProf(1.1, Q2[k].zb - 0.2, Q2[k].zb + 0.35)); addM(gg.geo(), GROOVE); }
        TNKB.hole = HOLE;
        TNKB.info.hole = { front: [+HOLE.F.p[0].toFixed(2), +(HOLE.F.p[1] - y4).toFixed(2), +HOLE.qF.zb.toFixed(2)], back: [+HOLE.B.p[0].toFixed(2), +(HOLE.B.p[1] - y4).toFixed(2), +HOLE.qB.zb.toFixed(2)], sFront: +HOLE.F.p[3].toFixed(1), sBack: +HOLE.B.p[3].toFixed(1), wallIn: +HOLE.aIn.toFixed(2) };
      } else { const fl = new GB(); sweepFaces(fl, plan, (i) => uFloor(ga[i]), { smooth: true, capStrip: true }); addM(fl.geo(), CHAN); }
      // (2026-12-04, soft corners: each wall's end at the mouth a rounded nose, not a flat cut)
      for (const sd of [1, -1]) { const q = ga[0], h = q.h[sd], r = (h.b - h.a) / 2, o = (h.a + h.b) / 2, x = all[0][0] + Lr[0][0] * sd * o, y = all[0][1] + Lr[0][1] * sd * o;
        lput(ORANGE, placed(new CylinderGeometry(r, r, Math.max(0.05, q.zt - q.zBase), 16), x, y, (q.zt + q.zBase) / 2)); lput(ORANGE, placed(new SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), x, y, q.zt)); }
      // (its glowing groove: with the floor, above, in two pieces round the hole)
      if (!HOLE) { const gg = new GB(); sweepFaces(gg, plan, (i) => boxProf(1.1, ga[i].zb - 0.2, ga[i].zb + 0.35)); addM(gg.geo(), std({ color: 0x3A1206, emissive: new Color('#FF7A3A'), emissiveIntensity: 1.2, roughness: 0.4 })); }
      // the mouth: a steel lip on the floor before it; the way up's arrows aim at it (TNKB.neckB) (trio-div: the chute's, below)
      if (!sG) { const p0 = all[0], q0 = all[3], dl = Math.hypot(q0[0] - p0[0], q0[1] - p0[1]), d0 = [(q0[0] - p0[0]) / dl, (q0[1] - p0[1]) / dl], n0 = [-d0[1], d0[0]], w0 = wIn(0) + 6;
        const lip = [[p0[0] + n0[0] * (w0 + 2), p0[1] + n0[1] * (w0 + 2)], [p0[0] - n0[0] * (w0 + 2), p0[1] - n0[1] * (w0 + 2)], [p0[0] - n0[0] * (w0 - 4) - d0[0] * 9, p0[1] - n0[1] * (w0 - 4) - d0[1] * 9], [p0[0] + n0[0] * (w0 - 4) - d0[0] * 9, p0[1] + n0[1] * (w0 - 4) - d0[1] * 9]];
        { const g = new GB(); filletPrism(g, cleanPoly(roundPoly(lip, 4, 6)), 0, 0.8, 0.6, { dome: 0.3 }); addM(g.geo(), std({ color: 0x59636E, metalness: 0.85, roughness: 0.32 })); }
        TNKB.neckB = { tip: [p0[0] - d0[0] * 24, p0[1] - d0[1] * 24], d: d0 }; }
      yield 0.53;
      for (let i = 1; i < n; i += 2) { const p = all[i], z = p[2]; for (const sd of [1, -1]) { const h = ga[i].h[sd], o = (h.a + h.b) / 2; bake(rv0, new SphereGeometry(1.25, 8, 5), p[0] + Lr[i][0] * sd * o, p[1] + Lr[i][1] * sd * o, ga[i].zt + (h.b - h.a) / 2 - 0.4); } }
      // its web: a darker band down each side (under the flange, where the wall is held in, the whole of the web from its foot to
      // the flange: an I-girder's read), and rivets in rows along the flanges (none on a held-in web: they would stand out of it)
      for (const sd of [1, -1]) { const wg = new GB(); const st = (i) => { const h = ga[i].h[sd]; return h.bLow < h.b - 0.05 && h.hs > ga[i].zBase; };
        sweepFaces(wg, plan.map((p, i) => { const h = ga[i].h[sd], o = (st(i) ? h.bLow : h.b) + 0.1; return [p[0] + Lr[i][0] * sd * o, p[1] + Lr[i][1] * sd * o]; }), (i) => { const z = all[i][2], q = ga[i], h = q.h[sd];
          return st(i) ? boxProf(0.3, q.zBase + 0.3, h.hs - 0.2) : boxProf(0.3, Math.max(q.zBase + 0.3, z - 13), Math.max(q.zBase + 0.8, z - 3)); }); scene.add(new Mesh(wg.geo(), WEB)); }
      const rv = std({ color: 0xE08A50, roughness: 0.35, metalness: 0.6 });
      yield 0.54;
      for (let i = 2; i < n; i += 3) { const p = all[i], z = p[2]; if (z < 6) continue; for (const sd of [1, -1]) for (const hh of [z - 1.5, z - 12]) { const q = ga[i], h = q.h[sd]; if (hh < q.zBase + 1 || hh > q.zt) continue; const held = h.bLow < h.b - 0.05 && hh < h.hs + 1.5; if (held) continue; const o = h.b + 0.6, rx = p[0] + Lr[i][0] * sd * o, ry = p[1] + Lr[i][1] * sd * o; if (touches(rx, ry, 1.2, hh - 1.2, hh + 1.2)) continue;
        bake(rv, new SphereGeometry(1.2, 8, 5), p[0] + Lr[i][0] * sd * o, p[1] + Lr[i][1] * sd * o, hh); } }
      // its three staging lamps, set into the girder's outer flange where it leaves the floor (lit as the separation arms)
      if (!sG) { const i = Math.max(0, all.findIndex((p) => p[3] >= RT.lowIn + 20)), p = all[i]; TNKB.stage = [-11, 0, 11].map((o) => { const t2 = all[Math.min(n - 1, i + 1)], dx = t2[0] - p[0], dy = t2[1] - p[1], dl = Math.hypot(dx, dy) || 1, m = LAMPM('#FF6B5C', 0.05), sp = new Mesh(new SphereGeometry(3.2, 14, 10), m);
        const hc = ga[i].h[1], oc = (hc.a + hc.b) / 2; sp.position.set(WX(p[0] + dx / dl * o + Lr[i][0] * oc), ga[i].zt + (hc.b - hc.a) / 2 - 0.6, WZ(p[1] + dy / dl * o + Lr[i][1] * oc)); scene.add(sp); return m; }); }
      // its columns: steel, an I in section, a base plate flush on the floor (under 1: a ball rolls over it), where it stands up off the floor
      // (none where a ball reaches it: the first inside the walled stretch, its web clear of the wall across it at lowIn. None
      // inside the riser, which holds the girder up there: since 2026-12-05 the shaft under the hole is open, and one stood in it)
      // (trio-div: the girder stands on the riser from end to end now, so it has no columns: one stood at its far end, past the
      // riser's top, where the line dips under the capsule's floor, and the ball went through it)
      for (let s0 = 64; s0 < sRing - 20; s0 += 85) { if (sG) break; const i = all.findIndex((p) => p[3] >= s0); if (i < 0) continue; const p = all[i], z = p[2]; if (z < 34 || inPoly(TK.riser, p[0], p[1]) || touches(p[0], p[1], 8, 0, z - 16)) continue;
        const th = Math.atan2(-(all[Math.min(n - 1, i + 1)][1] - p[1]), all[Math.min(n - 1, i + 1)][0] - p[0]);
        for (const [w, d] of [[14, 2.2], [2.4, 10]]) { const m = new Mesh(new RoundedBoxGeometry(w, z - 16, d, 2, 0.8), std({ color: 0x4A535C, metalness: 0.7, roughness: 0.38 }));      // (its edges rounded, 2026-12-04)
        m.position.set(WX(p[0]), (z - 16) / 2, WZ(p[1])); m.rotation.y = th + Math.PI / 2; scene.add(m); }
        bake(std({ color: 0x3A424A, metalness: 0.7, roughness: 0.4 }), new RoundedBoxGeometry(22, 0.9, 22, 2, 0.4), p[0], p[1], 0.45); }
      for (let i = 1; i < n; i++) { const a = all[i - 1], b = all[i]; if (b[2] > 8) shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2, 2 * W + 18, 0.2]); }
      inv('guide', 530, F4(150), sG ? 'feed line (the riser\'s girder)' : 'feed line (girder bridge)');
      TNKB.info.feed = { lowIn: +RT.lowIn.toFixed(1), ring: +sRing.toFixed(1), fork: +FORK.toFixed(1) };
    }
    // ======== THE FEED CHUTE and THE RISER KICKER (trio-div, 2026-12-08, Space Cadet's division: the way up is a floor chute
    // up the right wall ending in a kicker). The chute's two walls on the floor, orange as the feed line was, on the physics'
    // own lines (SIM.TNK.chute, R + 4 out, radius 2: their faces at 17 and 21 off the ball's path), from the mouth's gate posts
    // along its side rails, up the chute and round the cup's far side as ONE wall; rounded tops, a stadium in section. Its
    // ladder's lamps are the floor's inserts between them (buildTanks). THE CUP at the chute's end: a dark well in a chrome
    // ring, an amber ring lit while it holds the ball, the kicker's chrome plunger in it, rising as it fires the ball straight
    // up into the girder's channel. The three STAGING lamps stand on the chute's outer wall before the cup ========
    if (sG && SIM.TNK.chute) {
      const CH = SIM.TNK.chute, g0 = RT.gate, t0 = RT.t0, SR = 24;
      const ORG = rimShade(std({ color: 0xC8501E, roughness: 0.42, metalness: 0.35 }), 0.45), HW = 5, ZT = 24;
      const dens = (U) => { const o = []; for (let i = 0; i < U.length; i++) { const a = U[i]; o.push(a); if (i < U.length - 1) { const b = U[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(d / 3); for (let j = 1; j < k; j++) o.push([a[0] + (b[0] - a[0]) * j / k, a[1] + (b[1] - a[1]) * j / k]); } } return o; };
      const nose = (e, hw) => { lput(ORG, placed(new CylinderGeometry(hw, hw, ZT - hw, 16), e[0], e[1], (ZT - hw) / 2)); lput(ORG, placed(new SphereGeometry(hw, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), e[0], e[1], ZT - hw)); };
      // the chute's wall: ONE wall up one side, round the cup and down the other, on the physics' line (22 out, 10 thick)
      const Ur = dens(CH.L.concat(CH.cap.slice(1, -1)).concat(CH.R.slice().reverse()));
      { const g = new GB(); sweepFaces(g, Ur, () => pillProf(HW, -HW, ZT), { smooth: true }); lput(ORG, g.geo()); }
      nose(Ur[0], HW); nose(Ur[Ur.length - 1], HW);
      // the mouth's side rails, thin as the physics' (radius 2): from each gate post along the line's first heading, SR long,
      // into the wall's end
      for (const [g, e] of [[g0[0], CH.L[0]], [g0[1], CH.R[0]]]) { const P = dens([g, [g[0] + t0[0] * SR, g[1] + t0[1] * SR], e]), gb = new GB(); sweepFaces(gb, P, () => pillProf(2, -2, ZT - 3), { smooth: true }); lput(ORG, gb.geo()); }
      for (let i = 1; i < Ur.length; i++) { const a = Ur[i - 1], b = Ur[i]; shadowSeg.push([a[0], a[1], b[0], b[1], ZT / 2, 2 * HW + 4, 0.25]); }
      // the mouth: a steel lip on the floor before it; the way up's arrows aim at it (TNKB.neckB)
      { const p0 = [RT.X[0], RT.Y[0]], d0 = t0, n0 = [-d0[1], d0[0]], w0 = RT.mouth + 4;
        const lip = [[p0[0] + n0[0] * (w0 + 2), p0[1] + n0[1] * (w0 + 2)], [p0[0] - n0[0] * (w0 + 2), p0[1] - n0[1] * (w0 + 2)], [p0[0] - n0[0] * (w0 - 4) - d0[0] * 9, p0[1] - n0[1] * (w0 - 4) - d0[1] * 9], [p0[0] + n0[0] * (w0 - 4) - d0[0] * 9, p0[1] + n0[1] * (w0 - 4) - d0[1] * 9]];
        // (sunk flush: the chute runs on the floor here, so the ball rolls over the lip's whole width, not lifted off it)
        { const g = new GB(); filletPrism(g, cleanPoly(roundPoly(lip, 4, 6)), -0.75, 0.05, 0.6, { dome: 0.3 }); lput(std({ color: 0x59636E, metalness: 0.85, roughness: 0.32 }), g.geo()); }
        TNKB.neckB = { tip: [p0[0] - d0[0] * 24, p0[1] - d0[1] * 24], d: d0 }; }
      // THE CUP and THE KICKER
      { const cp = SIM.railPos(RT, RT.kickS), cx = cp[0], cy = cp[1];
        // all three lie flush with the floor (the ball rolls over them into the cup; a raised chrome rim put it through 1.7 px
        // of steel), drawn over it by polygon offset
        const PO = (m) => { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m; };
        bake(PO(std({ color: 0x0C0F12, roughness: 0.9, metalness: 0.1 })), flat(new CircleGeometry(16.6, 40)), cx, cy, 0.02);
        bake(PO(M.chrome.clone()), flat(new RingGeometry(15.6, 18.4, 48)), cx, cy, 0.04);
        const ringM = PO(LAMPM('#FFB43C', 0.15)); bake(ringM, flat(new RingGeometry(11.5, 14.5, 36)), cx, cy, 0.03);
        const pl = new Mesh(new CylinderGeometry(6, 6, 10, 20), M.chrome); pl.position.set(WX(cx), -5.2, WZ(cy)); scene.add(pl);
        TNKB.cup = { ringM, pl, cur: 0, fireT: -9 }; inv('moving', cx, cy, 'riser kicker'); }
      // the staging lamps, on the chute's outer wall's top before the cup (lit as the separation arms)
      TNKB.stage = [44, 30, 16].map((back) => { const sv = RT.kickS - back, p = SIM.railPos(RT, sv), q = SIM.railPos(RT, sv + 1), dx = q[0] - p[0], dy = q[1] - p[1], dl = Math.hypot(dx, dy) || 1, o = -(R + 7);
        const m = LAMPM('#FF6B5C', 0.05), sp = new Mesh(new SphereGeometry(3.2, 14, 10), m); sp.position.set(WX(p[0] + dy / dl * o), ZT - 0.6, WZ(p[1] - dx / dl * o)); scene.add(sp); return m; });
      inv('guide', 470, F4(300), 'feed chute');
      TNKB.info.chute = { kickS: +RT.kickS.toFixed(1), girderS: +sG.toFixed(1), wallPts: Ur.length };
    }
    // the riser: a frosted tower on the physics' outline, its top rolled over, red bands round it. The line comes out of its top
    // into THE DIVERTER, and THE TOWER DOOR is in its foot (2026-12-04, the owner's pick for mark A: idea C, the tower door, with
    // 3a, the hole under the gauge: "Yes, build 3a"; the owner's model, owner-play-1/ideas-A/entry, built literally on the line as
    // it is now). Set for the deck, the ball drops through the hole in the channel's floor under the gauge, down inside the riser,
    // and rolls out of the door onto the deck, across a lit apron between two low side plates, to the flap. Set for the capsule,
    // the trapdoors lie shut and it rolls over them and on up
    {
      const RS = TK.riser, RH = 92, GD = TNKB.girder, HO = TNKB.hole, r = SIM.FEED_DOWN;
      // (2026-12-04, soft corners: the girder sits ON the riser. Its walls are the riser's width and its floor climbs out of the
      // riser's top, so a flat cap at 92 cut through it: the walls' tops stood out of the cap in blunt tongues, and a ball on the
      // line rose through the solid cap. The riser's top now follows the girder's underside (0.6 under it) and is 92 behind it;
      // its edges roll over at 4, its back corners round at 6, its front's facets at 10)
      const under = (() => { const S = []; if (GD) for (let i = 0; i < GD.all.length; i++) { const p = GD.all[i], q = GD.ga[i]; if (p[0] > 470 && p[1] > F4(-40) && p[1] < F4(240)) S.push([p[0], p[1], Math.min(q.zBase, q.zb - q.thick) - 0.6]); }
        return (x, y) => { if (S.length < 2) return RH; let best = 1e9, h = RH; for (let i = 1; i < S.length; i++) { const a = S[i - 1], b = S[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1e-9, t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / L2, 0, 1), ex = a[0] + dx * t - x, ey = a[1] + dy * t - y, d = ex * ex + ey * ey; if (d < best) { best = d; h = a[2] + (b[2] - a[2]) * t; } } return h; }; })();
      // THE DOOR's place: where the ride crosses the riser's face (x 500), its centre. A round-headed opening 37.6 wide, its jambs
      // springing at 17.5 over the deck, its crown at 82.3 (the ball's top at 77). It is cut in the riser's side as real faces: the
      // side's foot along the face rises to the arch across the doorway (the model cut it in a shader)
      const xF = 500; let sD = 0; for (const p of rp(r, 0.5, 0, r.L)) if (p[0] >= xF) sD = p[3];
      const yc = SIM.railPos(r, sD)[1], DWd = 18.8, hS = DK + 17.5;
      const archFoot = (y) => { const d = Math.abs(y - yc); return d <= DWd ? hS + Math.sqrt(DWd * DWd - d * d) : 0; };
      // (under the hole the riser's top is open, 2.5 past the throat's walls all round: the throat is a shaft down through the
      // riser to the deck. Until 2026-12-05 the top dropped to a pit at 66 there, and the ball's line went through its floor)
      const inShaft = (x, y) => !!HO && Math.abs(x - 530) < HO.aIn + 2.5 && y > HO.yB - 2.5 && y < HO.yF + 2.5;
      const RSr0 = resampleClosed(cleanPoly(roundPoly(RS, RS.map((p, i) => (i < 2 ? 6 : 10)), 8)), 2);
      // (the face's outline sampled every 0.5 across the doorway, so the arch is the side's own foot, round)
      const RSr = []; for (let i = 0; i < RSr0.length; i++) { const a = RSr0[i], b = RSr0[(i + 1) % RSr0.length]; RSr.push(a);
        if (Math.abs(a[0] - xF) < 0.01 && Math.abs(b[0] - xF) < 0.01 && Math.max(a[1], b[1]) > yc - DWd - 1 && Math.min(a[1], b[1]) < yc + DWd + 1) { const k = Math.ceil(Math.abs(b[1] - a[1]) / 0.5); for (let j = 1; j < k; j++) RSr.push([xF, a[1] + (b[1] - a[1]) * j / k]); } }
      yield 0.552;
      { const B = softBody(RSr, RH, 4, { hAt: under, hole: inShaft, step: 2, uvBox: [500, F4(12), 60, 60], y0At: (p) => (Math.abs(p[0] - xF) < 0.01 ? archFoot(p[1]) : 0) }); lput(MT.frostDS, B.side); lput(MT.steelLt, B.top); }
      // (the painting's red bands, round it: 0.3 proud of the physics' outline at most; both under the girder's foot)
      for (const h of [12, 32]) { const g2 = new GB(); prism(g2, RSr0.map(([x, y]) => [530 + (x - 530) * 1.004, F4(94) + (y - F4(94)) * 1.003]), h, h + 7, { top: false, smooth: true }); lput(MT.red, g2.geo()); }
      castShadow((c) => { c.beginPath(); RS.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, RH, 0.55, null, F4(150));

      // the owner's model's reds and lamps: its red (the horns, the canopy, the door's surround, the plates, the lips and the flap),
      // the amber lamps (lit while the diverter is set for the deck), the dark of the insides
      const RED = rimShade(std({ color: 0xB92D27, roughness: 0.32, metalness: 0.12 }), 0.42);
      const AMB = LAMPM('#FFB43C', 1.1), AMB3 = LAMPM('#FFB43C', 1.2), INS = std({ color: 0x1E1714, roughness: 0.75, metalness: 0.2, side: DoubleSide });
      const free = {}, freePts = (name, pts) => { (free[name] = free[name] || []).push(...pts); };      // (the parts' points the free-ball check reads: below)

      // THE DIVERTER: AN OPEN COLLAR, no lid. One red shell 31 round and 1.5 thick (it wraps the girder's walls, 30 out), open front
      // and back where the line runs through it (19.5 either side: those gaps' sides stand inside the walls, so the walls run on
      // through), its rim a rolled red bead, its ends turning down into the gaps in round corners (3.5), its foot a red bead 3 into
      // the riser's top. Its rim is tilted with the line, 3 over the walls' tops wherever it passes over them: the model's was level
      // at 134, 3 over walls it took as 131; the walls climb from 127 at the collar's front to 138 at its back, so a level rim stood
      // under them at the back
      const hx = 530, hy = F4(46), H1 = 152, DR = 31, DW = 1.5, OPW = 19.5;
      const wallTop = (x, y) => { if (!GD) return 0; let bi = -1, bd = 1e9; for (let i = 0; i < GD.all.length; i++) { const p = GD.all[i]; if (Math.abs(p[0] - x) > 40) continue; const d = Math.abs(p[1] - y); if (d < bd) { bd = d; bi = i; } }
        if (bi < 0) return 0; const p = GD.all[bi], q = GD.ga[bi], lat = Math.abs(x - p[0]); let top = 0;
        for (const sd of [1, -1]) { const h = q.h[sd], c = (h.a + h.b) / 2, rr = (h.b - h.a) / 2; if (lat >= h.a && lat <= h.b) top = Math.max(top, q.zt + Math.sqrt(Math.max(0, rr * rr - (lat - c) ** 2))); } return top; };
      const opAt = (th) => { for (const c of [0, Math.PI]) { let d = th - c; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; if (Math.abs(d) < Math.PI / 2 && DR * Math.abs(Math.sin(d)) < OPW) return true; } return false; };
      const ptAt = (th, rr) => [hx + rr * Math.sin(th), hy + rr * Math.cos(th)];
      const ANG = []; for (let k = 0; k < 720; k++) ANG.push(k / 720 * 2 * Math.PI);
      const slope = HO ? (HO.qF.zb - HO.qB.zb) / (HO.yF - HO.yB) : 0;
      let RIM0 = 0; for (const th of ANG) { if (opAt(th)) continue; for (const rr of [DR - DW, DR]) { const [x, y] = ptAt(th, rr), wt = wallTop(x, y); if (wt) RIM0 = Math.max(RIM0, wt + 3 - slope * (y - hy)); } }
      const rimAt = (th) => RIM0 + slope * DR * Math.cos(th), footAt = (th) => { const [x, y] = ptAt(th, DR - DW / 2); return Math.min(RH, under(x, y)) - 3; };
      { const e = Math.asin(OPW / DR), T = ANG.slice(); for (const c of [0, Math.PI]) for (const sg of [-1, 1]) T.push(c + sg * e - 1e-4, c + sg * e + 1e-4);
        const col = T.map((a) => ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)).sort((p, q) => p - q);
        for (const [r0, mat, sgn] of [[DR, MT.redDS, 1], [DR - DW, MT.darkDS, -1]]) { const g = new GB(), vtx = (th, h) => g.v(WX(hx + r0 * Math.sin(th)), h, WZ(hy + r0 * Math.cos(th)), sgn * Math.sin(th), 0, sgn * Math.cos(th));
          for (let k = 0; k < col.length; k++) { const a = col[k]; let b = col[(k + 1) % col.length]; if (k === col.length - 1) b += 2 * Math.PI; if (b - a < 1e-7 || opAt((a + b) / 2)) continue;
            g.quad(vtx(a, footAt(a)), vtx(a, rimAt(a)), vtx(b, rimAt(b)), vtx(b, footAt(b))); }
          lput(mat, g.geo()); }
        const rl = DR - DW / 2, on = (th, h, rr) => { const [x, y] = ptAt(th, rr || rl); return [x, y, h]; }, rc = 3.5, da = rc / rl;
        for (const [a0, a1] of [[e, Math.PI - e], [Math.PI + e, 2 * Math.PI - e]]) { const P = [on(a0, footAt(a0) + 2)];
          for (let j = 0; j <= 8; j++) { const t = Math.PI / 2 * j / 8, th = a0 + da * (1 - Math.cos(t)); P.push(on(th, rimAt(th) - rc + rc * Math.sin(t))); }
          const N = Math.ceil((a1 - a0) / 0.03); for (let j = 1; j < N; j++) { const th = a0 + da + (a1 - a0 - 2 * da) * j / N; P.push(on(th, rimAt(th))); }
          for (let j = 8; j >= 0; j--) { const t = Math.PI / 2 * j / 8, th = a1 - da * (1 - Math.cos(t)); P.push(on(th, rimAt(th) - rc + rc * Math.sin(t))); }
          P.push(on(a1, footAt(a1) + 2)); tube(MT.redDS, P, 1.3, 10, true);
          const Fp = []; for (let j = 0; j <= 60; j++) { const th = a0 + (a1 - a0) * j / 60; Fp.push(on(th, footAt(th) + 1.0, DR - DW / 2 + 0.3)); } tube(MT.redDS, Fp, 1.15, 10, true);
          freePts('collar', Fp.map(([x, y, h]) => [x, y, h - 1.15, 1.15, 2.3])); }
        TNKB.info.collar = { r: DR, rimFront: +rimAt(0).toFixed(1), rimSide: +RIM0.toFixed(1), rimBack: +rimAt(Math.PI).toFixed(1), footSide: +footAt(Math.PI / 2).toFixed(1) }; }
      // THE GAUGE'S BRACKETS: two red horns rising out of the collar's rim, left and right, curving in to hold the gauge's bezel from
      // under its edge; flared where they stand on the rim (12.5 wide there, 6.5 at the top), soft in section. Nothing crosses under
      // the gauge's glass, so from the game's camera the hole is seen through it
      { const sect = (w, t) => { const o = [], rr = 1.3; for (const [cx, cy, a0] of [[w / 2 - rr, t / 2 - rr, 0], [-w / 2 + rr, t / 2 - rr, Math.PI / 2], [-w / 2 + rr, -t / 2 + rr, Math.PI], [w / 2 - rr, -t / 2 + rr, 1.5 * Math.PI]])
          for (let j = 0; j <= 4; j++) { const a = a0 + Math.PI / 2 * j / 4; o.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a), Math.cos(a), Math.sin(a)]); } return o; };
        for (const sd of [-1, 1]) { const g = new GB(), K = 28, rows = [], x0 = hx + sd * (DR - 0.75), dx = -sd * 8.6, h0 = RIM0 + 0.4, dh = H1 - 0.2 - h0;
          for (let k = 0; k <= K; k++) { const s = Math.PI / 2 * k / K, x = x0 + dx * (1 - Math.cos(s)), h = h0 + dh * Math.sin(s);
            const tx = dx * Math.sin(s), th = dh * Math.cos(s), tl = Math.hypot(tx, th) || 1, nX = -th / tl, nh = tx / tl, w = 6.5 + 6 * Math.pow(1 - k / K, 3);
            rows.push(sect(w, 3.4).map(([u, v, du, dv]) => g.v(WX(x + nX * v), h + nh * v, WZ(hy + u), nX * dv, nh * dv, du))); }
          for (let k = 1; k <= K; k++) for (let j = 0; j < rows[k].length; j++) { const j2 = (j + 1) % rows[k].length; g.quad(rows[k - 1][j], rows[k - 1][j2], rows[k][j2], rows[k][j]); }
          lput(RED, g.geo()); } }
      // THE GAUGE: its face is glass, the way a real gauge's is (the model's: it was a steel disc), its settings printed on it, and
      // through it, from the game's camera looking down, the hole and its trapdoors under it; a chrome bezel; the vane over it
      bake(new MeshPhysicalMaterial({ color: 0xDDEFFF, transparent: true, opacity: 0.16, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.6, depthWrite: false }),
        new LatheGeometry(roundOpen([[21, -0.2], [21, 0.9], [0, 1.4]], 1.0, 6).map(([r2, h]) => new Vector2(r2, h)), 48), hx, hy, H1);
      bake(M.chrome, flat(new TorusGeometry(23, 2.6, 12, 56)), hx, hy, H1 + 0.6);
      const vane = new Group(); vane.position.set(WX(hx), H1 + 1.2, WZ(hy)); scene.add(vane);
      vane.add(atPos(new Mesh(new CylinderGeometry(2.2, 2.2, 7, 20), M.chrome), 0, 3.5, 0));
      vane.add(atPos(new Mesh(new RoundedBoxGeometry(24, 6, 2, 2, 0.8), M.chrome), 8, 7, 0));
      // (its pointer's tip a ball, not a needle)
      vane.add(atPos(new Mesh(new CylinderGeometry(0.85, 4.6, 7.2, 24).rotateZ(-Math.PI / 2), M.chrome), 21.6, 7, 0));
      vane.add(atPos(new Mesh(new SphereGeometry(0.95, 12, 8), M.chrome), 25.2, 7, 0));
      TNKB.divLamp = LAMPM('#FFB43C', 0.9);
      vane.add(atPos(new Mesh(new SphereGeometry(3.6, 16, 10), TNKB.divLamp), 0, 11, 0));
      TNKB.divHalo = new Mesh(flat(new PlaneGeometry(52, 52)), glowMat('#FFB43C', 0.28)); TNKB.divHalo.position.set(WX(hx), H1 + 16, WZ(hy)); TNKB.divHalo.renderOrder = 6; scene.add(TNKB.divHalo);
      // its settings: toward the deck (the door's side, left) and up the line (to the ring); the vane turns between them
      Object.assign(TNKB, { vane, vDeck: Math.PI, vUp: Math.PI / 2, vCur: Math.PI });
      vane.rotation.y = Math.PI;
      // (its two settings printed on the glass round its edge, TO THE CAPSULE up the line and TO THE DECK toward the door, an amber
      // tick at each where the vane's tip points. TO THE CAPSULE was printed on the riser's top under the girder, where no one saw
      // it (sheet S). Each word on a dark band, as every printed word in this room: the model's had none, and cream on the glass
      // over the orange girder was under 4.5:1)
      { const n = 512, c = cv(n, n), g = c.getContext('2d'), u = n / 42, C0 = n / 2;
        const arc = (txt, mid, rr, px) => { g.font = '800 ' + px + 'px AscentInter, Inter, sans-serif'; const chs = [...txt], ws = chs.map((ch) => g.measureText(ch).width + px * 0.12), tot = ws.reduce((a, b) => a + b, 0);
          g.strokeStyle = 'rgba(7,10,19,0.82)'; g.lineWidth = px * 1.45; g.lineCap = 'round'; g.beginPath(); g.arc(C0, C0, rr, mid - tot / 2 / rr, mid + tot / 2 / rr); g.stroke();
          g.fillStyle = '#FFF3DC'; g.textAlign = 'center'; g.textBaseline = 'middle'; let a = mid - tot / 2 / rr;
          for (let i = 0; i < ws.length; i++) { const da = ws[i] / rr, am = a + da / 2; g.save(); g.translate(C0 + rr * Math.cos(am), C0 + rr * Math.sin(am)); g.rotate(am + Math.PI / 2); g.fillText(chs[i], 0, 0); g.restore(); a += da; } };
        // (2026-12-05: each setting's words beside its tick, not on it: the vane lies over the setting it points at, and from the
        // game's camera its arm hid a fifth of TO THE DECK, set for the deck, and would hide TO THE CAPSULE set for the capsule.
        // Beside it, 45 degrees round from its tick (CAPSULE toward the room's right, DECK toward the floor), neither is under the
        // vane either way; 1 farther out (16.2), clear of the vane's lamp, which hid the inside of CAPSULE's letters from close)
        arc('TO THE CAPSULE', -Math.PI / 4, 16.2 * u, 2.9 * u);
        arc('TO THE DECK', Math.PI * 3 / 4, 16.2 * u, 2.9 * u);
        g.fillStyle = '#FFB43C'; for (const a of [-Math.PI / 2, Math.PI]) { g.beginPath(); g.arc(C0 + 19.4 * u * Math.cos(a), C0 + 19.4 * u * Math.sin(a), 0.9 * u, 0, Math.PI * 2); g.fill(); }
        const t = ctex(c); t.anisotropy = maxAniso;
        const m = new Mesh(flat(new CircleGeometry(21, 64)), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.92, 0.92, 0.92), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        m.position.set(WX(hx), H1 + 1.16, WZ(hy)); m.renderOrder = 5; scene.add(m); TNKB.words.push(['TO THE CAPSULE', hx + 16.2 * Math.SQRT1_2, 46 - 16.2 * Math.SQRT1_2, H1 + 1.16], ['TO THE DECK', hx - 16.2 * Math.SQRT1_2, 46 + 16.2 * Math.SQRT1_2, H1 + 1.16]); }
      inv('guide', 530, F4(90), 'riser'); inv('moving', hx, hy, 'diverter');

      // THE HOLE UNDER THE GAUGE (its floor cut with the girder's, above). THE THROAT: dark walls from the floor's cut edges down into
      // the riser (0.4 inside the walls' inner faces, 0.15 inside the floor's ends), a warm amber light at its bottom (the pit, a
      // lamp, and its glow over it: the model's riser top stood over them, at 89, so its pictures showed the riser's grey top there).
      // Its front and back edges rolled over in red (the flared mouth), an amber lamp line just inside each. THE TRAPDOORS: two steel leaves hinged at those edges, an amber strip along each free edge; set for the capsule they lie
      // shut, flush with the floor (each tilted with its half of the floor: the model's lay level at 107.6, the floor runs from 105.3
      // to 113.5), and the ball rolls over them; set for the deck they hang down into the lit throat (TNKB.towerUpd)
      let glow = null, pit = null; const doors = [], wash = [];
      // (2026-12-05, a ball never passes through a solid part: the ride drops straight down the throat's middle and turns into the
      // tunnel at its foot, so THE THROAT IS A SHAFT down through the riser to the deck (46), its left wall standing on the tunnel's
      // arch where the ride passes under it, its floor the lamp, the glow over it, and the light washing up its walls from it. The
      // pit's lamp at 72 and its glow at 74 stood across the ball's way, and the line went through the riser's top and the wall)
      const FAC = 20, archH = (d) => { const a = Math.acos(clamp(d / DWd, -1, 1)) / Math.PI * FAC, k = Math.min(FAC - 1, Math.floor(a)), f = a - k, th = (j) => Math.PI * j / FAC;
        return hS - DK - 1.2 + DWd * (Math.sin(th(k)) + (Math.sin(th(k + 1)) - Math.sin(th(k))) * f); };   // (the tunnel's own arch, below: its facets' height at d across)
      let sW = 0, xW = 0;
      yield 0.571;
      if (HO) { const aT = HO.aIn - 0.4, hBot = DK, yF = HO.yF - 0.15, yB = HO.yB + 0.15, ys = []; for (let y = yB; y < yF - 0.5; y += 2) ys.push(y); ys.push(yF);
        // (where the ride passes under the left wall: the wall's foot there is the arch's top, sampled at every facet's corner)
        xW = HO.at(hy).x - aT; for (const p of rp(r, 0.25, 0, r.L)) if (p[0] >= xW + 0.6) sW = p[3];
        const pW = SIM.railPos(r, sW), foot = (y) => { const d = y - pW[1]; return Math.abs(d) < DWd ? pW[2] + archH(d) : hBot; };
        const yl = ys.slice(); for (let j = 0; j <= FAC; j++) yl.push(pW[1] + DWd * Math.cos(Math.PI * j / FAC)); for (let y = pW[1] - DWd; y < pW[1] + DWd; y += 0.5) yl.push(y);
        const yL = [...new Set(yl.filter((y) => y >= yB && y <= yF).map((y) => +y.toFixed(4)))].sort((p, q) => p - q);
        { const g = new GB(), q = (P, nx, ny) => { const ids = P.map(([x, y, h]) => g.v(WX(x), h, WZ(y), nx, 0, ny)); g.quad(ids[0], ids[1], ids[2], ids[3]); };
          for (let k = 1; k < ys.length; k++) { const A0 = HO.at(ys[k - 1]), B0 = HO.at(ys[k]); q([[A0.x + aT, ys[k - 1], A0.top - 0.3], [B0.x + aT, ys[k], B0.top - 0.3], [B0.x + aT, ys[k], hBot], [A0.x + aT, ys[k - 1], hBot]], -1, 0); }
          for (let k = 1; k < yL.length; k++) { const A0 = HO.at(yL[k - 1]), B0 = HO.at(yL[k]); q([[A0.x - aT, yL[k - 1], A0.top - 0.3], [B0.x - aT, yL[k], B0.top - 0.3], [B0.x - aT, yL[k], foot(yL[k])], [A0.x - aT, yL[k - 1], foot(yL[k - 1])]], 1, 0); }
          for (const [y, ny] of [[yF, -1], [yB, 1]]) { const C = HO.at(y); q([[C.x - aT, y, C.top - 0.3], [C.x + aT, y, C.top - 0.3], [C.x + aT, y, hBot], [C.x - aT, y, hBot]], 0, ny); }
          lput(INS, g.geo()); }
        const cx = (HO.F.p[0] + HO.B.p[0]) / 2, cy = (yF + yB) / 2;
        glow = new Mesh(flat(new PlaneGeometry(2 * aT, yF - yB)), glowMat('#FFB43C', 0.85)); glow.position.set(WX(cx), hBot + 0.5, WZ(cy)); glow.renderOrder = 4; scene.add(glow);
        pit = new Mesh(flat(new PlaneGeometry(2 * aT, yF - yB)), LAMPM('#FFB43C', 0.5)); pit.position.set(WX(cx), hBot + 0.1, WZ(cy)); scene.add(pit);
        // (the light from the floor washing up the walls, strongest at the floor and gone by 34 up: the back, the front and the right)
        { const c = cv(4, 128), g2 = c.getContext('2d'), gr = g2.createLinearGradient(0, 128, 0, 0); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g2.fillStyle = gr; g2.fillRect(0, 0, 4, 128);
          const tW = ctex(c), mW = new MeshBasicMaterial({ map: tW, color: new Color('#FFB43C'), transparent: true, opacity: 0.7, blending: AdditiveBlending, depthWrite: false, toneMapped: false, side: DoubleSide }), hW = 34;
          const C0 = HO.at(cy), wl = (geo, x, y, ry) => { const m = new Mesh(geo, mW); m.position.set(WX(x), hBot + hW / 2, WZ(y)); m.rotation.y = ry; m.renderOrder = 4; scene.add(m); };
          wl(new PlaneGeometry(2 * aT - 0.2, hW), C0.x, yB + 0.1, 0); wl(new PlaneGeometry(2 * aT - 0.2, hW), C0.x, yF - 0.1, 0); wl(new PlaneGeometry(yF - yB - 0.2, hW), C0.x + aT - 0.1, cy, Math.PI / 2); wash.push(mW); }
        for (const sd of [1, -1]) { const yE = sd > 0 ? HO.yF : HO.yB, E = HO.at(yE), C = HO.at(hy), y = yE + sd * 0.3;
          // (the lip's top flush with the floor's, so a ball rolling over it set for the capsule sinks no deeper into it than into
          // the floor: the model's stood 0.9 proud; the lamp line under it 0.9 lower with it)
          tube(RED, [[E.x - aT + 0.2, y, E.top - 1.9], [E.x + aT - 0.2, y, E.top - 1.9]], 1.9, 12, true);
          tube(AMB3, [[E.x - aT + 1.2, yE - sd * 1.3, E.top - 4.3], [E.x + aT - 1.2, yE - sd * 1.3, E.top - 4.3]], 0.65, 8, true);
          freePts('hole', [[E.x - aT, y, E.top - 3.8, 1.9, 3.8], [E.x + aT, y, E.top - 3.8, 1.9, 3.8]]);
          // (a leaf from its hinge to the middle: its far end at the floor's top there; shut, it lies 0.1 under the floor's top)
          const dz = C.top - E.top, Lh = Math.hypot(Math.abs(hy - yE), dz) - 0.4, ph0 = Math.asin(clamp(sd * dz / Lh, -1, 1));
          const hinge = new Group(); hinge.position.set(WX(E.x), E.top - 0.7, WZ(yE)); scene.add(hinge);
          const pl = new Mesh(new RoundedBoxGeometry(2 * aT - 0.8, 1.2, Lh, 2, 0.5), MT.steelLt); pl.position.set(0, 0, -sd * (Lh / 2 + 0.2)); hinge.add(pl);
          const ed = new Mesh(new RoundedBoxGeometry(2 * aT - 1.6, 0.5, 1.4, 2, 0.22), AMB3); ed.position.set(0, 0.5, -sd * (Lh - 0.8)); hinge.add(ed);
          hinge.rotation.x = ph0; doors.push({ hinge, sd, ph0 }); }
        TNKB.info.throat = { x: [+(cx - aT).toFixed(2), +(cx + aT).toFixed(2)], y: [+(yB - y4).toFixed(2), +(yF - y4).toFixed(2)], bottom: hBot, tunnelUnder: [+xW.toFixed(2), +sW.toFixed(1)], leaves: doors.map((d) => +(d.ph0 * 180 / Math.PI).toFixed(2)) };
        inv('guide', hx, hy, 'the hole under the gauge'); }

      // ---- THE TOWER DOOR's parts swept along the ride itself, tilting with it (the owner's model's kit): the ball's centre C (its
      // path + R), the path's 3D tangent T, the lateral B (level), and U, square to T and up. A profile point [l, h] is at
      // C + B l + U (h - R): h = 0 is the ball's contact, square to the path ----
      const frames3 = (A) => A.map((p, i) => { const a = A[Math.max(0, i - 2)], b = A[Math.min(A.length - 1, i + 2)]; let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
        let bx = ty, by = -tx; const bl = Math.hypot(bx, by) || 1; bx /= bl; by /= bl; const ux = -tz * tx, uy = -tz * ty, uz = 1 - tz * tz, ul = Math.hypot(ux, uy, uz) || 1;
        return { C: [p[0], p[1], p[2] + R], T: [tx, ty, tz], B: [bx, by, 0], U: [ux / ul, uy / ul, uz / ul] }; });
      const at3 = (F, l, h) => [F.C[0] + F.B[0] * l + F.U[0] * (h - R), F.C[1] + F.B[1] * l + F.U[1] * (h - R), F.C[2] + F.U[2] * (h - R)];
      const sweep3 = (gb, Fr, prof, o) => { o = o || {}; const n = Fr.length, m = prof(0).length, lim = 0.72;
        const EN = Fr.map((F, i) => { const P = prof(i); let cl = 0, ch = 0; for (const q of P) { cl += q[0]; ch += q[1]; } cl /= m; ch /= m; const row = [];
          for (let j = 0; j < m; j++) { const q0 = P[j], q1 = P[(j + 1) % m], el = q1[0] - q0[0], eh = q1[1] - q0[1], eL = Math.hypot(el, eh) || 1; let nl = eh / eL, nh = -el / eL;
            // (o.cw: the profile runs clockwise round the solid (l right, h up), so each edge's outward normal is (-dh, dl))
            if (o.cw) { nl = -eh / eL; nh = el / eL; } else if (nl * ((q0[0] + q1[0]) / 2 - cl) + nh * ((q0[1] + q1[1]) / 2 - ch) < 0) { nl = -nl; nh = -nh; } row.push(eL > 1e-6 ? [nl, nh] : null); } return row; });
        const blend = (a, b) => { if (!a || !b || a[0] * b[0] + a[1] * b[1] < lim) return a || b; const x = a[0] + b[0], y = a[1] + b[1], l = Math.hypot(x, y) || 1; return [x / l, y / l]; };
        const V = (F, q, nn) => { const w = at3(F, q[0], q[1]), nx = F.B[0] * nn[0] + F.U[0] * nn[1], ny = F.B[1] * nn[0] + F.U[1] * nn[1], nz = F.U[2] * nn[1]; return gb.v(WX(w[0]), w[2], WZ(w[1]), nx, nz, ny); };
        for (let j = 0; j < m; j++) { const jp = j > 0 ? j - 1 : m - 1, jn = j < m - 1 ? j + 1 : 0, j2 = (j + 1) % m; let base = -1;
          for (let i = 0; i < n; i++) { const P = prof(i), e = EN[i][j] || [1, 0], nA = blend(e, EN[i][jp]), nB = blend(e, EN[i][jn]), ia = V(Fr[i], P[j], nA), ib = V(Fr[i], P[j2], nB); if (base >= 0) gb.quad(base, base + 1, ib, ia); base = ia; } } };
      const arcP = (out, cl, ch, rad, a0, a1, k) => { for (let j = 0; j <= k; j++) { const a = a0 + (a1 - a0) * j / k; out.push([cl + rad * Math.cos(a), ch + rad * Math.sin(a)]); } return out; };
      // its passage into the tower: a dark arched tunnel along the ride (the ball's own path), from inside the riser to the door,
      // its floor a steel plate, and a lit amber hoop 7 inside the door: the way lit
      // (2026-12-05: from 0.6 inside the shaft's left wall, where the ride comes in under it level, to the door)
      const FrT = frames3(rp(r, 0.5, HO ? sW : Math.max(0, sD - 18), sD + 0.6));
      { const g = new GB(); sweep3(g, FrT, () => { const o = [[DWd, -1.2]]; arcP(o, 0, hS - DK - 1.2, DWd, 0, Math.PI, FAC); o.push([-DWd, -1.2]); return o; }); lput(INS, g.geo()); }
      { const g = new GB(); sweep3(g, FrT, () => [[-DWd + 0.5, -1.1], [DWd - 0.5, -1.1], [DWd - 0.5, -1.0], [-DWd + 0.5, -1.0]]); lput(MT.steelDk, g.geo()); }
      { const F = FrT[Math.max(0, FrT.length - 8)], P = [[DWd - 0.8, -1]]; arcP(P, 0, hS - DK - 1.2, DWd - 0.8, 0, Math.PI, 24); P.push([-(DWd - 0.8), -1]); tube(AMB, P.map((q) => at3(F, q[0], q[1])), 0.9, 8, true); }
      // THE SURROUND: a red arch 4.6 wide round the opening, 2 proud of the face, its feet flaring out into the deck (the mouth),
      // every edge rolled; the inner one the door's lip
      const RO = 23.4, FLr = 10, xs = xF - 2.0;
      const inner = [[-DWd - 0.3, DK]]; arcP(inner, 0, hS, DWd + 0.3, Math.PI, 0, 40); inner.push([DWd + 0.3, DK]);
      const outer = []; arcP(outer, -RO - FLr, DK + FLr, FLr, -Math.PI / 2, 0, 10); arcP(outer, 0, hS, RO, Math.PI, 0, 40); arcP(outer, RO + FLr, DK + FLr, FLr, Math.PI, 1.5 * Math.PI, 10);
      const resampleL = (P, N) => { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const out = [];
        for (let k = 0; k <= N; k++) { const t = L[L.length - 1] * k / N; let j = 1; while (j < L.length - 1 && L[j] < t) j++; const f = (t - L[j - 1]) / ((L[j] - L[j - 1]) || 1); out.push([P[j - 1][0] + (P[j][0] - P[j - 1][0]) * f, P[j - 1][1] + (P[j][1] - P[j - 1][1]) * f]); } return out; };
      const In = resampleL(inner, 90), Ou = resampleL(outer, 90);
      { const g = new GB(), ids = (P) => P.map(([d, h]) => g.v(WX(xs), h, WZ(yc + d), -1, 0, 0)), a = ids(In), b = ids(Ou); for (let k = 1; k <= 90; k++) g.quad(a[k - 1], b[k - 1], b[k], a[k]); lput(RED, g.geo()); }
      tube(RED, In.map(([d, h]) => [xs + 1.0, yc + d, h]), 1.1, 10, true);
      tube(RED, Ou.filter(([, h]) => h > DK + 1.2).map(([d, h]) => [xs + 1.0, yc + d, h]), 1.1, 10, true);
      freePts('surround', Ou.concat(In).map(([d, h]) => [xs, yc + d, h, 1.2, 0]));
      // THE CANOPY: a red hood over the door, a half-round slab 10 out from the face and 27 either side, its edge rolled, a lamp
      // line round its top near the edge (the game's camera looks down on it, not under it) and another under its lip, the pool of
      // its light on the apron. (Its back runs 4 into the riser and is closed: the riser's top falls with the line, and at the
      // canopy's front end it is lower than the canopy)
      const PO = 10, PW = 27, c0h = DK + 38.6, c1h = DK + 42, KC = 40, pl = []; for (let k = 0; k <= KC; k++) { const a = Math.PI * k / KC; pl.push([xF - PO * Math.sin(a), yc - PW * Math.cos(a)]); }
      { const g = new GB(), xb = xF + 4, top = [[xb, yc - PW]].concat(pl, [[xb, yc + PW]]), c0 = g.v(WX(xb), c1h, WZ(yc), 0, 1, 0), c1 = g.v(WX(xb), c0h, WZ(yc), 0, -1, 0);
        const T = top.map(([x, y]) => g.v(WX(x), c1h, WZ(y), 0, 1, 0)), Bt = top.map(([x, y]) => g.v(WX(x), c0h, WZ(y), 0, -1, 0));
        for (let k = 1; k < top.length; k++) { g.tri(c0, T[k - 1], T[k]); g.tri(c1, Bt[k], Bt[k - 1]); }
        const b0 = g.v(WX(xb), c0h, WZ(yc - PW), 1, 0, 0), b1 = g.v(WX(xb), c1h, WZ(yc - PW), 1, 0, 0), b2 = g.v(WX(xb), c1h, WZ(yc + PW), 1, 0, 0), b3 = g.v(WX(xb), c0h, WZ(yc + PW), 1, 0, 0); g.quad(b0, b1, b2, b3);
        for (const [ya, sg] of [[yc - PW, -1], [yc + PW, 1]]) { const q0 = g.v(WX(xF), c0h, WZ(ya), 0, 0, sg), q1 = g.v(WX(xF), c1h, WZ(ya), 0, 0, sg), q2 = g.v(WX(xb), c1h, WZ(ya), 0, 0, sg), q3 = g.v(WX(xb), c0h, WZ(ya), 0, 0, sg); g.quad(q0, q1, q2, q3); }
        lput(RED, g.geo()); }
      tube(RED, pl.map(([x, y]) => [x, y, (c0h + c1h) / 2]), (c1h - c0h) / 2, 12, true);
      tube(AMB, pl.slice(3, KC - 2).map(([x, y]) => [xF + (x - xF) * 0.78, yc + (y - yc) * 0.84, c1h + 0.15]), 0.7, 8, true);
      tube(AMB, pl.slice(4, KC - 3).map(([x, y]) => [xF + (x - xF) * 0.82, yc + (y - yc) * 0.86, c0h - 0.5]), 0.75, 8, true);
      deckSh.push([(c) => { c.beginPath(); c.moveTo(xF + 4, pl[0][1]); for (const p of pl) c.lineTo(p[0], p[1]); c.lineTo(xF + 4, pl[KC][1]); c.closePath(); c.fill(); }, c1h - DK, 0.45]);
      const pool = new Mesh(flat(new CircleGeometry(22, 40)), glowMat('#FFB43C', 0.5)); pool.position.set(WX(xF - 14), DK + 0.6, WZ(yc + 3)); pool.renderOrder = 4; scene.add(pool);
      freePts('canopy', pl.map(([x, y]) => [x, y, c0h - 1.8, 1.8, 3.4 + 1.8]));
      // THE DECK RUN: from the door to the flap, two low red side plates rising out of the deck (a fillet at their feet), their tops
      // rolled, 20.5 high at the door falling in one curve to 12 at the flap, a chrome bead along each top (the run's edges read
      // from the game's camera: red on the red deck otherwise); between them a dark apron with two lit chevrons
      const A = rp(r, 1.0, sD + 2.2, r.L), Fr = frames3(A), dd = (i) => A[i][3] - sD;
      const hP = (i) => 12 + 8.5 * Math.pow(1 - ss(0, 24, dd(i)), 2), fr = 2.0, tr = 1.2, wi = 17.8, wo = 20.2;
      const plate = (sd) => (i) => { const H = hP(i), o = []; arcP(o, wi - fr, 0.8, fr, -Math.PI / 2, 0, 5); arcP(o, (wi + wo) / 2, H - tr, tr, Math.PI, 0, 8); arcP(o, wo + fr, 0.8, fr, Math.PI, 1.5 * Math.PI, 5); o.push([wo + fr, -1.4], [wi - fr, -1.4]);
        return sd > 0 ? o : o.map(([l, h]) => [-l, h]).reverse(); };
      for (const sd of [-1, 1]) { const g = new GB(), pf = plate(sd); sweep3(g, Fr, pf, { cw: true }); lput(RED, g.geo());
        tube(M.chrome, Fr.map((F, i) => at3(F, sd * (wi + wo) / 2, hP(i) - tr)), 1.2, 10, true);
        freePts('plates', Fr.flatMap((F, i) => pf(i).map((q) => { const w = at3(F, q[0], q[1]); return [w[0], w[1], w[2], 0.4, 0]; }))); }
      { const g = new GB(); sweep3(g, Fr, () => [[-16.6, -0.75], [16.6, -0.75], [16.6, -0.95], [-16.6, -0.95]]); lput(MT.steelDk, g.geo()); }
      const chev = [];
      for (const d0 of [7, 17]) { const i = A.findIndex((p) => p[3] - sD >= d0); if (i < 0) continue; const F = Fr[i], g = new GB(), Pc = [[-9, -3.5], [0, 3.5], [9, -3.5], [9, -0.5], [0, 6.5], [-9, -0.5]];
        const at = (l, f) => [F.C[0] + F.B[0] * l + F.T[0] * f, F.C[1] + F.B[1] * l + F.T[1] * f], ids = Pc.map(([l, f]) => { const w = at(l, f); return g.v(WX(w[0]), DK + 0.55, WZ(w[1]), 0, 1, 0); });
        g.tri(ids[0], ids[1], ids[4]); g.tri(ids[0], ids[4], ids[5]); g.tri(ids[1], ids[2], ids[3]); g.tri(ids[1], ids[3], ids[4]);
        const m = LAMPM('#FFB43C', 1.0); m.side = DoubleSide; lput(m, g.geo()); chev.push(m); }
      for (let i = 1; i < A.length; i++) { const a = A[i - 1], b = A[i], F = Fr[i]; for (const sd of [-1, 1]) deckSh.push([(c) => { c.lineWidth = 3.5; c.beginPath(); c.moveTo(a[0] + F.B[0] * sd * 20.5, a[1] + F.B[1] * sd * 20.5); c.lineTo(b[0] + F.B[0] * sd * 20.5, b[1] + F.B[1] * sd * 20.5); c.stroke(); }, hP(i) * 0.6, 0.22]); }
      // THE FLAP across the run's end (the physics' gate: out only): steel posts out of the plates' ends with lit amber heads, a
      // chrome bar, a red flap with a chrome band; it swings as the game's flaps do (the gates' loop leaves this one to the room).
      // (2026-12-05, a ball never passes through a solid part: the ride ends with the ball's middle on the gate's line, so its front
      // half went through the shut flap, and its top 1.35 into the bar (at 77, the ball's top at 77). The bar is 2 higher, the
      // flap 2 longer, and the ball pushes the flap open as it comes (push, in the gates' loop): it swings ahead of the ball and
      // rides over it, never into it)
      const G = SIM.GATES.find((q) => q.rail === r.id);
      if (G) { const hold = new Group(), swing = new Group(), mx = (G.a[0] + G.b[0]) / 2, my = (G.a[1] + G.b[1]) / 2, ang = Math.atan2(G.b[1] - G.a[1], G.b[0] - G.a[0]), len = Math.hypot(G.b[0] - G.a[0], G.b[1] - G.a[1]), H = DK + 33, drop = 27;
        hold.add(swing); hold.position.set(WX(mx), H, WZ(my)); hold.rotation.y = -ang;
        hold.add(new Mesh(new CylinderGeometry(1.35, 1.35, len - 2, 16).rotateZ(Math.PI / 2), M.chrome));
        const fl = new Mesh(new RoundedBoxGeometry(len - 9, drop, 2.0, 3, 0.9), RED); fl.position.y = -drop / 2 - 1.2; swing.add(fl);
        const band = new Mesh(new RoundedBoxGeometry(len - 9, 2.6, 2.4, 3, 1.1), M.chrome); band.position.y = -drop + 0.2; swing.add(band);
        for (const sd of [-1, 1]) { const x0 = sd * (len / 2); hold.add(atPos(new Mesh(new CylinderGeometry(1.6, 1.6, H - DK + 1, 20), MT.steelLt), x0, -(H - DK + 1) / 2 + 1, 0)); hold.add(atPos(new Mesh(new SphereGeometry(2.7, 20, 12), AMB), x0, 1.6, 0)); }
        scene.add(hold); gates.push({ swing, a: 0, v: 0, G, push: { hold, r0: 1.2, r1: drop + 1.2 + 0.2, half: 1.25, w: (len - 9) / 2, rail: r.id } });
        deckSh.push([(c) => { c.lineWidth = 3; c.beginPath(); c.moveTo(G.a[0], G.a[1]); c.lineTo(G.b[0], G.b[1]); c.stroke(); }, 33, 0.4]);
        for (const p of [G.a, G.b]) deckSh.push([(c) => { c.beginPath(); c.arc(p[0], p[1], 2.4, 0, Math.PI * 2); c.fill(); }, 8, 0.4]); }
      inv('guide', 490, F4(46), 'the tower door');

      // the diverter's state drives the hole's trapdoors and every lamp of the hole and the door: set for the deck the trapdoors hang
      // open and the throat, its lips, the hoop, the canopy, the chevrons and the flap's heads are lit; set for the capsule they are
      // shut and dark. They ease (a fifth of a second), as the vane turns, so a diverter switched fast never flashes them
      let dk = 1;
      TNKB.towerUpd = (open, rdt) => { const tgt = open ? 0 : 1; dk = REDUCED ? tgt : dk + (tgt - dk) * Math.min(1, (rdt || 0.016) * 5);
        for (const d of doors) d.hinge.rotation.x = d.ph0 + (-d.sd * 1.5 - d.ph0) * dk;
        const k = 0.06 + 0.94 * dk; AMB.emissiveIntensity = 1.1 * k; for (const m of chev) m.emissiveIntensity = 1.0 * k; pool.material.opacity = 0.5 * k;
        AMB3.emissiveIntensity = 0.08 + 1.12 * dk; if (glow) glow.material.opacity = 0.85 * dk; if (pit) pit.material.emissiveIntensity = 0.5 * dk; for (const m of wash) m.opacity = 0.7 * dk; };
      // (harness: does a free ball reach any of these parts: each part's points against the room's flood map, FREE4. FREE4 floods
      // through the gates, so it counts the ride's own corridor as reachable: a centre within 19 of the ride where it is walled, and
      // on its side of the flap, is the ride's ball, not a free one)
      yield 0.58;
      { const RPc = rp(r, 1.0, 0, r.L).filter((p) => p[2] < DK + 40), gs = (x, y) => (G ? (G.b[0] - G.a[0]) * (y - G.a[1]) - (G.b[1] - G.a[1]) * (x - G.a[0]) : 1), inSide = Math.sign(gs(RPc[0] ? RPc[0][0] : xF, RPc[0] ? RPc[0][1] : yc));
        // (the corridor as a mask over its box, 1 to the unit: read per cell of every point's disc)
        let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9; for (const p of RPc) { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); by0 = Math.min(by0, p[1]); by1 = Math.max(by1, p[1]); }
        bx0 = Math.floor(bx0 - 20); by0 = Math.floor(by0 - 20); const bw = Math.ceil(bx1 + 20) - bx0 + 1, bh = Math.ceil(by1 + 20) - by0 + 1, MASK = new Uint8Array(Math.max(1, bw * bh));
        for (let j = 0; j < bh; j++) for (let i = 0; i < bw; i++) { const x = bx0 + i, y = by0 + j; if (Math.sign(gs(x, y)) === inSide && RPc.some((p) => (p[0] - x) ** 2 + (p[1] - y) ** 2 < 361)) MASK[j * bw + i] = 1; }
        const inCorr = (x, y) => { const i = Math.round(x) - bx0, j = Math.round(y) - by0; return i >= 0 && j >= 0 && i < bw && j < bh && MASK[j * bw + i] === 1; };
        const reach = (x, y, rad, z0, z1) => { for (const fl of [0, 1]) { const Hc = (fl ? DK : 0) + R, dh = Math.min(z1, Math.max(z0, Hc)) - Hc; if (Math.abs(dh) >= R) continue; const rr = rad + Math.sqrt(R * R - dh * dh);
          for (let dy = -rr; dy <= rr; dy += 1) for (let dx = -rr; dx <= rr; dx += 1) if (dx * dx + dy * dy <= rr * rr && FREE4(x + dx, y + dy, fl) && !(fl && inCorr(x + dx, y + dy))) return true; } return false; };
        const hits = {}; for (const [name, pts] of Object.entries(free)) hits[name] = [pts.filter(([x, y, z, rad, hh]) => reach(x, y, rad, z, z + hh)).length, pts.length];
        TNKB.info.door = { sDoor: +sD.toFixed(1), door: [xF, +(yc - y4).toFixed(2)], crown: +(hS + DWd).toFixed(1), free: hits }; }
    }

    // ======== THE RING FRAMES' ARCH: a riveted steel ring frame on the right wall behind the bank, its two end plates the
    // physics' (5 either side of their lines), rivets ========
    {
      const RF = MT.steelLt, x0 = FP.frames.x + 5, ya = F4(FP.frames.ys[0] - 26), yb = F4(FP.frames.ys[2] + 26);
      // (a frame overhead, from over a ball's top: with the targets down a ball rolls to the wall under it)
      // (2026-12-04, soft corners: the bar 7 wide, so its top a half round (3.5), its ends round, its underside kept; each end plate's free
      // end a half round of 5, as the physics' plate is (a capsule, rad 5): square, it stood 5 short of where a ball bounces)
      { const AB = cleanPoly(roundPoly([[x0, ya], [560, ya], [560, yb], [x0, yb]], 3.4, 8)), B = softBody(AB, 46, 3.5, { step: 1, base: 32 }), g = new GB(); prism(g, AB, 32, 46, { top: false, sides: false, bottom: true }); lput(RF, B.top); lput(RF, B.side); lput(RF, g.geo()); }
      for (const ly of [304, 420]) { const y0 = F4(ly), P = [[560, y0 - 5], [538, y0 - 5]]; for (let k = 1; k < 12; k++) { const t = -Math.PI / 2 - k / 12 * Math.PI; P.push([538 + 5 * Math.cos(t), y0 + 5 * Math.sin(t)]); } P.push([538, y0 + 5], [560, y0 + 5]);
        const g = new GB(); filletPrism(g, P, 0, 30, 2.2); lput(RF, g.geo()); }
      for (let ly = FP.frames.ys[0] - 20; ly <= FP.frames.ys[2] + 20; ly += 13) bake(MT.steelDk, new SphereGeometry(1.8, 8, 6), x0 + 2, F4(ly), 46);
      castShadow((c) => c.fillRect(538, F4(299), 22, 126), 46, 0.45, null, F4(362));
      inv('guide', 554, F4(362), 'ring frame arch');
    }
    // ======== THE HATCHES: the engines' line comes up at the top of the left inlane, the drain line at the top of the right: a
    // dark well, a hazard ring, a chrome lip, the lid lying open flat on the floor beside it ========
    TNKB.hatches = [FP.wayIn, FP.hatch].map(([hx, hly], k) => {
      const hy = F4(hly);
      { const m = new Mesh(new CylinderGeometry(18.6, 18.6, 44, 32, 1, true), MT.darkDS); m.position.set(WX(hx), -22, WZ(hy)); scene.add(m); const b = new Mesh(flat(new CircleGeometry(18.6, 32)), MT.dark); b.position.set(WX(hx), -43.5, WZ(hy)); scene.add(b); }
      { const m = new Mesh(flat(new RingGeometry(15.4, 21, 48, 1)), std({ map: HAZ_RING, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(WX(hx), 0.3, WZ(hy)); m.renderOrder = 1; scene.add(m); }
      put('chrome', placed(flat(new TorusGeometry(15.6, 0.9, 8, 40)), hx, hy, 0.0));
      // (the lid 0.4 thick with its rim rolled over, its knob a low dome: 2026-12-04)
      const lid = new Mesh(new LatheGeometry(roundOpen([[13.5, 0], [13.5, 0.45], [0, 0.45]], 0.4, 5).map(([r, h]) => new Vector2(r, h)), 48), MT.wallLt); lid.position.set(WX(hx), 0, WZ(hy - 36)); scene.add(lid);
      put('chrome', placed(new LatheGeometry(roundOpen([[4.4, 0], [4.4, 0.3], [0, 0.3]], 0.28, 5).map(([r, h]) => new Vector2(r, h)), 28), hx, hy - 36, 0.45));
      const glow = new Mesh(flat(new PlaneGeometry(60, 60)), glowMat('#FFD25A', 0.1)); glow.position.set(WX(hx), 1.2, WZ(hy)); glow.renderOrder = 2; scene.add(glow);
      inv('hole', hx, hy, k ? 'drain line hatch' : 'way-in hatch');
      return { glow, cur: 0, x: hx, y: hy };
    });

    // ======== UNDER THE FLOOR, seen through glass (design pass 2026-12-03, option B; the owner: "reimagine this like the ice run
    // but with water ... the ice run goes above the ground, this should run under the ground ... pay attention to how you are
    // designing the entrance and exits"). THE SPIRAL WELL (FP.well): a round well sunk under level glass, the drain line a
    // channel spiralling in and down its cone twice round (one rolled ice lip winding in from the wall), full of water, the ball
    // circling down (FP.drain, its floor FP.wellH) to a flared drain at its heart, then on under the floor to the hatch. THE SOFT
    // SINKHOLE in the glass over its first turn (FP.sink; the owner: "a slight hole with curved edges. To get in you must hit
    // softly"): a dimple rolling over into a throat the ball's size, the valve's ring lit inside it, Chill-down's three lamps
    // before it, the oxygen tap's lamp flush in the glass beside it. The floor is cut round the well (TNKB.holes) ========
    const UNDER = (z) => (z < 0 ? z + R + z * R / 22 : z + R);      // (the engines' line under the floor: its centre's height as drawn)
    TNKB.under = UNDER;
    TNKB.runs = [];
    // (WRE: the cone's heart, the radius the ball's path was cut at (FP.well.r1 is its last point's, to 0.1); WCUT: the floor's cut
    // round the well, its lip 6 thick)
    const WL = FP.well, WC = WL.C, WR0 = WL.R0, WRE = Math.floor(WL.r1), hAt = FP.wellH, WCUT = WR0 + 6.5;
    TNKB.well = { C: WC, cut: WCUT };
    {
      // DEPTH, as water shows it: a surface under the floor goes darker and bluer the deeper it is (the water's own colour)
      const deepen = (mat, k) => { mat.onBeforeCompile = (sh) => {
          sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWY = (modelMatrix * vec4(transformed, 1.0)).y;');
          sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWY;').replace('#include <opaque_fragment>', 'float dpt = clamp(-vWY / 115.0, 0.0, 1.0);\noutgoingLight = mix(outgoingLight, vec3(0.010, 0.055, 0.17), pow(dpt, 0.8) * ' + (k || 0.82).toFixed(2) + ');\n#include <opaque_fragment>'); };
        mat.customProgramCacheKey = () => 'deep' + (k || 0.82); return mat; };
      const LIPM = deepen(ICE.clone()); LIPM.transparent = false; LIPM.opacity = 1; LIPM.emissiveIntensity = 0.42; LIPM.side = DoubleSide;
      const FOAM = new MeshPhysicalMaterial({ color: 0xFFFFFF, emissive: new Color('#CFF4FF'), emissiveIntensity: 0.35, transparent: true, opacity: 0.82, roughness: 0.02, clearcoat: 1, depthWrite: false });
      const CHROME = deepen(std({ color: 0xE6ECF0, metalness: 1, roughness: 0.14 }), 0.6);
      const GLOWC = (k) => std({ color: 0x0A2A3A, emissive: new Color('#7FE6FF'), emissiveIntensity: k == null ? 1.2 : k, roughness: 0.3 });
      const addM = (geo, mat, ro) => { const m = new Mesh(geo, mat); if (ro != null) m.renderOrder = ro; scene.add(m); return m; };
      const bubble = (x, y, h, r) => addM(new SphereGeometry(r, 10, 7).translate(WX(x), h, WZ(y)), FOAM, 7);
      const bubbleTrail = (P, every, spread, hOf) => { const Lq = laterals(P.map((p) => [p[0], p[1]]), false);
        for (let k = 6; k < P.length - 4; k += every) { const off = (fhHash(k, 2) - 0.5) * spread, d = [P[k + 1][0] - P[k - 1][0], P[k + 1][1] - P[k - 1][1]], dl = Math.hypot(d[0], d[1]) || 1, x = P[k][0] + Lq[k][0] * off, y = P[k][1] + Lq[k][1] * off;
          for (let m = 0; m < 4; m++) bubble(x - d[0] / dl * m * 3.3, y - d[1] / dl * m * 3.3, hOf(k) - m * 0.4, 1.45 - m * 0.27); } };
      // the well: a rolled rim at the floor, its wall down to the cone, the cone frosted and lit, the water's surface over it
      yield 0.589;
      { const prof = [new Vector2(WR0 + 7, -6)]; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI; prof.push(new Vector2(WR0 + 3.5 + Math.cos(a) * 3.5, -7 + Math.sin(a) * 3.5)); } prof.push(new Vector2(WR0, hAt(WR0)));
        const m = addM(new LatheGeometry(prof.reverse(), 120), LIPM); m.position.set(WX(WC[0]), 0, WZ(F4(WC[1])));
        const cp = []; for (let k = 0; k <= 40; k++) { const r = WR0 - (WR0 - WRE) * k / 40; cp.push(new Vector2(r, hAt(r))); }
        const cc = cv(512, 512), cg2 = cc.getContext('2d'); cg2.fillStyle = '#7FB8E0'; cg2.fillRect(0, 0, 512, 512);
        // (2026-12-05, the phone's load: the waves' four terms from one flat table, not four arrays made for every pixel: the same
        // sums in the same order, so the same bytes, in a third of the time; it was the costliest line of the whole build)
        { const img = cg2.getImageData(0, 0, 512, 512), dd = img.data, WV = [3, 1, 2, 0.3, -2, 3, 1, 1.7, 1, -4, 3, 2.9, 4, 2, -2, 4.1];
          for (let j = 0; j < 512; j++) { const v = j / 512 * Math.PI * 2; for (let i = 0; i < 512; i++) { const u = i / 512 * Math.PI * 2;
            let w = 0; for (let q = 0; q < 16; q += 4) { const a2 = WV[q], b2 = WV[q + 1], c2 = WV[q + 2], ph = WV[q + 3]; w += Math.sin(a2 * u + b2 * v + ph + c2 * Math.sin(b2 * u - a2 * v)); }
            const c3 = Math.pow(Math.max(0, 1 - Math.abs(w) * 0.85), 6), o = (j * 512 + i) * 4; dd[o] = clamp(dd[o] * 0.8 + 100 * c3, 0, 255); dd[o + 1] = clamp(dd[o + 1] * 0.85 + 90 * c3, 0, 255); dd[o + 2] = clamp(dd[o + 2] * 0.9 + 70 * c3, 0, 255); } if (j % 64 === 63) yield 0.606 + 0.0157 * (j >> 6); } cg2.putImageData(img, 0, 0); }
        yield 0.716;
        const ct = ctex(cc); ct.wrapS = ct.wrapT = RepeatWrapping; ct.repeat.set(5, 2);
        const CONE = deepen(new MeshPhysicalMaterial({ map: ct, emissiveMap: ct, emissive: 0xFFFFFF, emissiveIntensity: 0.24, color: 0xFFFFFF, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.2, side: DoubleSide }));
        const cm = addM(new LatheGeometry(cp, 120), CONE); cm.position.set(WX(WC[0]), 0, WZ(F4(WC[1])));
        const wp = []; for (let k = 0; k <= 40; k++) { const r = WR0 - (WR0 - WRE - 8) * k / 40; wp.push(new Vector2(r, hAt(r) + 12)); }
        const nc = cv(256, 256), ng = nc.getContext('2d'), nid = ng.createImageData(256, 256), nd = nid.data;
        yield 0.716;
        for (let j = 0; j < 256; j++) for (let i = 0; i < 256; i++) { const u = i / 256 * Math.PI * 2, v = j / 256 * Math.PI * 2, hx = 0.5 * Math.cos(2 * u + Math.sin(v)) + 0.3 * Math.cos(5 * u - 3 * v), hy = 0.5 * Math.cos(3 * v + Math.sin(2 * u)) + 0.3 * Math.cos(4 * v + 2 * u), o = (j * 256 + i) * 4; nd[o] = 128 + 55 * hx; nd[o + 1] = 128 + 55 * hy; nd[o + 2] = 255; nd[o + 3] = 255; }
        ng.putImageData(nid, 0, 0); const nt = ctex(nc, false); nt.wrapS = nt.wrapT = RepeatWrapping; nt.repeat.set(6, 3);
        const WSURF = new MeshPhysicalMaterial({ color: 0x1E78C8, transparent: true, opacity: 0.4, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.03, normalMap: nt, normalScale: new Vector2(0.3, 0.3), envMapIntensity: 0.55, depthWrite: false, side: DoubleSide });
        const wm = addM(new LatheGeometry(wp, 120), WSURF, 6); wm.position.set(WX(WC[0]), 0, WZ(F4(WC[1]))); }
      // the spiral lip, from FP.well as the ball's path is (FP.drain), a pitch outside it: from the wall at the path's start
      // (0.15 radians before it), radially in one pitch, then winding in to the heart; its top 19 over the channel's floor, a
      // rolled half round
      yield 0.729;
      { const thL = WL.a0 * D2R - 0.15, lipP = [];
        for (let k = 0; k < 12; k++) { const r = WR0 - WL.pitch * k / 11; lipP.push([WC[0] + Math.cos(thL) * r, WC[1] + Math.sin(thL) * r]); }
        for (let phi = 0; ; phi += 0.02) { const r = WR0 - WL.pitch - WL.pitch * phi / (2 * Math.PI); if (r < WRE + 4) break; lipP.push([WC[0] + Math.cos(thL + phi) * r, WC[1] + Math.sin(thL + phi) * r]); }
        // (2026-12-04, soft corners: the corner where the straight run turns into the spiral rounded at 12. Filleted on the closely
        // spaced points it was capped at under 2: a mitre. Now the run goes straight in to the corner and the round joins the
        // spiral where its tangent does)
        const rC = WR0 - WL.pitch, C = [WC[0] + Math.cos(thL) * rC, WC[1] + Math.sin(thL) * rC], rp1 = -WL.pitch / (2 * Math.PI), tx = rp1 * Math.cos(thL) - rC * Math.sin(thL), ty = rp1 * Math.sin(thL) + rC * Math.cos(thL), tl = Math.hypot(tx, ty);
        const F = roundOpen([lipP[0], C, [C[0] + tx / tl * 40, C[1] + ty / tl * 40]], 12, 10); F.pop(); const tLen = Math.hypot(F[F.length - 1][0] - C[0], F[F.length - 1][1] - C[1]);
        const L = F.concat(lipP.slice(12 + Math.ceil((tLen + 0.5) / (0.02 * rC)))), plan = L.map((p) => [p[0], F4(p[1])]), g = new GB(), T6 = 6;
        sweepFaces(g, plan, (i) => { const r = Math.hypot(L[i][0] - WC[0], L[i][1] - WC[1]), zb = hAt(r) - 3, zt = hAt(r) + 19, rr = T6 / 2, out = [[-rr, zb], [-rr, zt]]; for (let k = 1; k < 10; k++) { const a = Math.PI - k / 10 * Math.PI; out.push([Math.cos(a) * rr, zt + Math.sin(a) * rr]); } out.push([rr, zt]); out.push([rr, zb]); return out; }, { smooth: true });
        addM(g.geo(), LIPM);
        const e = L[L.length - 1], r = Math.hypot(e[0] - WC[0], e[1] - WC[1]); bake(LIPM, new SphereGeometry(3, 16, 8), e[0], F4(e[1]), hAt(r) + 19);
        TNKB.info.well = { C: WC, R0: WR0, heart: WRE, lipPts: lipP.length, lip0: lipP[0].map((v) => +v.toFixed(2)) }; }
      // THE SINKHOLE: its hole the valve's (FP.sink); the shot comes in on the soft shot's heading (16.44 degrees, ideas/reps.js,
      // measured), the lamps placed round it on that line
      { const EA = 16.44 * D2R, d = [Math.sin(EA), -Math.cos(EA)], pp = [-d[1], d[0]], HSK = 22, hole = [FP.sink[0], FP.sink[1]], E = [hole[0] - d[0] * HSK, hole[1] - d[1] * HSK];
        const Lp = (s, l) => [E[0] + d[0] * s + pp[0] * l, E[1] + d[1] * s + pp[1] * l];
        const hx = hole[0], hy = F4(hole[1]);
        TNKB.holeMat = LAMPM('#46D7FF', 0.5);
        // Chill-down's three lamps: round lenses in the glass before the hole, on a ring round it, a chrome bezel each
        TNKB.chill = [0, 1, 2].map((k) => { const mat = LAMPM('#46D7FF', 0.05), q = Lp(HSK + Math.cos(Math.PI + (k - 1) * 0.55) * 31, Math.sin(Math.PI + (k - 1) * 0.55) * 31);
          lput(mat, placed(new SphereGeometry(3.4, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), q[0], F4(q[1]), -0.3, 0, 1, 0.35, 1)); bake(CHROME, flat(new TorusGeometry(3.9, 0.6, 6, 24)), q[0], F4(q[1]), 0.25);
          inv('lamp', q[0], F4(q[1]), 'chill-down lamp'); return mat; });
        TNKB.chillAt = [0, 1, 2].map((k) => Lp(HSK + Math.cos(Math.PI + (k - 1) * 0.55) * 31, Math.sin(Math.PI + (k - 1) * 0.55) * 31));
        // the dish: a dimple in the glass only, rolling over into the opening; no throat: the ball drops straight into the channel
        const dish = []; for (let k = 0; k <= 14; k++) { const t = k / 14, r = 27 - 7 * t, z = 0.5 - 2.4 * (t * t * (3 - 2 * t)); dish.push(new Vector2(r, z)); }
        for (let k = 1; k <= 10; k++) { const a2 = k / 10 * Math.PI / 2; dish.push(new Vector2(17.4 + 2.6 * Math.cos(a2), -1.9 - 2.6 * Math.sin(a2))); }
        const dm = addM(new LatheGeometry(dish.reverse(), 96), deepen(new MeshPhysicalMaterial({ map: frostT(3, 1), color: 0xD6F2FF, emissive: new Color('#4FB0E8'), emissiveIntensity: 0.32, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.06, transparent: true, opacity: 0.85, side: DoubleSide }), 0.6), 9); dm.position.set(WX(hx), 0, WZ(hy));
        bake(TNKB.holeMat, flat(new TorusGeometry(17.6, 1.1, 10, 48)), hx, hy, -4.4);
        // its edge reads by a soft light band where the dish meets the glass (value, no outline)
        { const gl = new Mesh(flat(new RingGeometry(22, 32, 64)), glowMat('#9FE8FF', 0.16)); gl.position.set(WX(hx), 0.7, WZ(hy)); gl.renderOrder = 9; scene.add(gl); }
        // the oxygen tap: a flush capsule-shaped lamp in the glass beside it (it lights as the tap does)
        { const q = Lp(HSK + 4, -48), c0 = Math.cos(-EA + Math.PI / 2), s0 = Math.sin(-EA + Math.PI / 2), stad = cleanPoly(roundPoly([[-13, -5], [13, -5], [13, 5], [-13, 5]], 4.8, 8)).map(([u, v]) => [q[0] + u * c0 - v * s0, F4(q[1]) + u * s0 + v * c0]);
          TNKB.tapLamp = LAMPM('#5FE39A', 0.1);
          { const g = new GB(); filletPrism(g, stad, -0.2, 0.6, 0.5, { dome: 0.5 }); addM(g.geo(), TNKB.tapLamp); }
          { const g = new GB(); tube3(g, stad.concat([stad[0]]).map((p) => [p[0], p[1], 0.2]), 0.7, 6); addM(g.geo(), CHROME); }
          TNKB.tapGlow = new Mesh(flat(new PlaneGeometry(56, 56)), glowMat('#5FE39A', 0)); TNKB.tapGlow.position.set(WX(q[0]), 1, WZ(F4(q[1]))); TNKB.tapGlow.renderOrder = 6; scene.add(TNKB.tapGlow);
          TNKB.tapAt = q; inv('lamp', q[0], F4(q[1]), 'oxygen tap lamp'); }
        castShadow((c2) => { const q = Lp(14, 0); c2.beginPath(); c2.arc(q[0], F4(q[1]), 34, 0, Math.PI * 2); c2.fill(); }, 30, 0.35, null, F4(E[1]));
        inv('guide', E[0], F4(E[1]), 'sinkhole');
        TNKB.info.sink = { hole, heading: 16.44, r: +Math.hypot(hole[0] - WC[0], hole[1] - WC[1]).toFixed(1) }; }
      // THE EXIT: a flared drain at the heart, a chrome rolled rim, its bell curving down into a throat 17 across (the ball's), a
      // lit ring down the throat; the water swirls in (a vortex of bubbles round its mouth)
      { const c = WC, zTop = hAt(WRE) + 2, rTop = WRE + 4, sense = 1;
        const prof = [new Vector2(17, zTop - 90), new Vector2(17, zTop - 30)]; for (let k = 1; k <= 18; k++) { const t = k / 18; prof.push(new Vector2(17 + (rTop - 17) * (1 - Math.cos(t * Math.PI / 2)), zTop - 30 + 30 * Math.sin(t * Math.PI / 2))); }
        const m = addM(new LatheGeometry(prof, 64), deepen(new MeshPhysicalMaterial({ map: frostT(3, 1), color: 0x7FC0E8, emissive: new Color('#2F8FD0'), emissiveIntensity: 0.45, roughness: 0.3, clearcoat: 1, side: DoubleSide }))); m.position.set(WX(c[0]), 0, WZ(F4(c[1])));
        bake(CHROME, flat(new TorusGeometry(rTop + 0.8, 2.6, 14, 64)), c[0], F4(c[1]), zTop + 0.6);
        bake(GLOWC(1.6), flat(new TorusGeometry(17.4, 1.2, 10, 48)), c[0], F4(c[1]), zTop - 34);
        { const dm = new Mesh(flat(new CircleGeometry(17, 40)), new MeshBasicMaterial({ color: 0x02060C })); dm.position.set(WX(c[0]), zTop - 70, WZ(F4(c[1]))); scene.add(dm); }
        for (let arm = 0; arm < 4; arm++) for (let k = 0; k < 9; k++) { const t = k / 9, a = arm * Math.PI / 2 + sense * t * 2.4, r = rTop + 10 - (rTop - 6) * t; bubble(c[0] + Math.cos(a) * r, c[1] + Math.sin(a) * r, zTop - 2 - 18 * t * t, 1.5 - 0.8 * t); }
        inv('hole', c[0], F4(c[1]), 'well drain'); }
      // bubbles down the channel, on the ball's own spiral (FP.drain's: from r0 at a0, in by a pitch a turn)
      { const path = []; for (let ph = 0; ; ph += 0.03) { const r = WL.r0 - WL.pitch * ph / (2 * Math.PI); if (r < WRE) break; const a = WL.a0 * D2R + ph; path.push([WC[0] + Math.cos(a) * r, WC[1] + Math.sin(a) * r]); }
        bubbleTrail(path, 8, 18, (k) => hAt(Math.hypot(path[k][0] - WC[0], path[k][1] - WC[1])) + 8); }
      // THE CUT, the bead, the glass: a circle round the well (its lip 6 thick and half a unit), a chrome bead round it, the glass
      // flush over it; the floor's painting cut there (TNKB.holes); dark far under it
      { const N = Math.round(2 * Math.PI * WCUT / 2), loop = Array.from({ length: N }, (_, i) => { const a = i / N * Math.PI * 2; return [WC[0] + Math.cos(a) * WCUT, WC[1] + Math.sin(a) * WCUT]; });
        const Lw = loop.map(([x, ly]) => [x, F4(ly)]);
        { const bg = new GB(); tube3(bg, Lw.concat([Lw[0]]).map((p) => [p[0], p[1], -1.4]), 2.3, 12); addM(bg.geo(), std({ color: 0xB9C6D2, metalness: 0.9, roughness: 0.25 })); }
        // (2026-12-05: the glass open where the sinkhole's dish is, 27 round the hole: it ran on over the dish and the opening, and
        // a ball going down the hole went through it, 10.5 deep. A strip of quads round the hole's middle, from the dish's rim
        // (or the cut's, where the dish runs past it) out to the cut)
        { const gt = new GB(), SK = [FP.sink[0], F4(FP.sink[1])], Cw = [WC[0], F4(WC[1])], K = 160, ox = SK[0] - Cw[0], oy = SK[1] - Cw[1], cc = ox * ox + oy * oy - WCUT * WCUT;
          const rowT = [], rowB = [];
          for (let k = 0; k <= K; k++) { const a = k / K * Math.PI * 2, ux = Math.cos(a), uy = Math.sin(a), b = ux * ox + uy * oy, tO = -b + Math.sqrt(b * b - cc), tI = Math.min(27, tO);
            rowT.push([gt.v(WX(SK[0] + ux * tI), 0.5, WZ(SK[1] + uy * tI), 0, 1, 0), gt.v(WX(SK[0] + ux * tO), 0.5, WZ(SK[1] + uy * tO), 0, 1, 0)]);
            rowB.push([gt.v(WX(SK[0] + ux * tI), -2.6, WZ(SK[1] + uy * tI), 0, -1, 0), gt.v(WX(SK[0] + ux * tO), -2.6, WZ(SK[1] + uy * tO), 0, -1, 0)]); }
          for (let k = 0; k < K; k++) { gt.quad(rowT[k][0], rowT[k][1], rowT[k + 1][1], rowT[k + 1][0]); gt.quad(rowB[k][0], rowB[k][1], rowB[k + 1][1], rowB[k + 1][0]); }
          addM(gt.geo(), new MeshPhysicalMaterial({ color: 0xEAFBFF, transparent: true, opacity: 0.04, roughness: 0.03, clearcoat: 0.5, clearcoatRoughness: 0.02, envMapIntensity: 0.12, depthWrite: false }), 8); }
        TNKB.holes = (g2, k) => { g2.save(); g2.globalCompositeOperation = 'destination-out'; g2.fillStyle = '#000'; g2.beginPath(); loop.forEach(([x, ly], i) => (i ? g2.lineTo(x * k, ly * k) : g2.moveTo(x * k, ly * k))); g2.closePath(); g2.fill();
          for (const [x, ly, r] of [[FP.hatch[0], FP.hatch[1], 15.4], [FP.wayIn[0], FP.wayIn[1], 15.4]]) { g2.beginPath(); g2.arc(x * k, ly * k, r * k, 0, Math.PI * 2); g2.fill(); } g2.restore(); };
        { const m = new Mesh(flat(new PlaneGeometry(520, 1000)), new MeshBasicMaterial({ color: 0x05080C })); m.position.set(WX(300), -150, WZ(F4(500))); scene.add(m); } }
      inv('hole', WC[0], F4(WC[1]), 'spiral well (under glass)');
    }

    // ======== the deck's plate: the painting's copper tank (its own grade), and the shadows of what stands on the deck ========
    TNKB.paintDeck = (base) => {
      const W = base.width, H = base.height, k = W / 600, c = cv(W, H), g = c.getContext('2d'); g.drawImage(base, 0, 0);
      // (SHADOWS: only their contact, the shadow map casts the rest)
      for (const [fn2, h0, a0] of deckSh) { const h = SHD.on ? Math.min(h0, 1.5) : h0, a = SHD.on ? Math.min(0.6, a0 * 0.95) : a0;
        g.save(); g.filter = 'blur(' + ((SHD.on ? 2 : 2 + h * 0.2) * k).toFixed(1) + 'px)'; g.setTransform(k, 0, 0, k, LX * h * k, (-y4 + LY * h) * k); g.fillStyle = g.strokeStyle = 'rgba(0,0,0,' + a + ')'; fn2(g); g.restore(); }
      // a soft light band along its lip (the edge catching the light: value, not line)
      g.save(); g.setTransform(k, 0, 0, k, 0, -y4 * k); g.strokeStyle = 'rgba(255,220,180,0.10)'; g.lineWidth = 5; g.beginPath(); FACE.forEach(([x, y], i) => (i ? g.lineTo(x, y - 3) : g.moveTo(x, y - 3))); g.stroke(); g.restore();
      const t = ctex(c); t.anisotropy = maxAniso; const old = TNKB.deckMat.map; TNKB.deckMat.map = t; TNKB.deckMat.emissiveMap = t; TNKB.deckMat.needsUpdate = true; if (old) old.dispose();
    };

    // ======== the deck's lamps, instanced (after the bottles and the lanes have made theirs: TNKB.finish) ========
    TNKB.finish = () => {
      const N = TNKB.lamps.length, Q = new Quaternion(), k0 = new Color(0, 0, 0);
      const lens = new InstancedMesh(flat(new CircleGeometry(1, 28)), new MeshBasicMaterial({ toneMapped: false }), N);
      const halo = new InstancedMesh(flat(new PlaneGeometry(5, 5)), new MeshBasicMaterial({ map: GLOW, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), N);
      TNKB.lamps.forEach((o, k) => { lens.setMatrixAt(k, new Matrix4().compose(new Vector3(WX(o.x), o.h + 0.45, WZ(o.y)), Q, new Vector3(o.r, 1, o.r))); halo.setMatrixAt(k, new Matrix4().compose(new Vector3(WX(o.x), o.h + 0.9, WZ(o.y)), Q, new Vector3(o.r, 1, o.r))); lens.setColorAt(k, k0); halo.setColorAt(k, k0); });
      lens.frustumCulled = halo.frustumCulled = false; halo.renderOrder = 6; scene.add(lens, halo); TNKB.lens = lens; TNKB.halo = halo;
      for (const [mat, list] of LB) { const m = new Mesh(merge(list), mat); if (mat.transparent) m.renderOrder = 7; scene.add(m); }
      LB.clear();
    };
    // ======== THE L O X LANES on the deck: steel guides on the physics' lines (3 either side), chrome posts at their ends (the
    // physics' posts), a lamp in each lane and its letter ========
    {
      for (const gx of FP.lanes.guides) {
        const a = F4(FP.lanes.g0), b = F4(FP.lanes.g1);
        const g = new GB(); filletPrism(g, [[gx - 2.6, a], [gx + 2.6, a], [gx + 2.6, b], [gx - 2.6, b]], DK, DK + 14, 1.6); lput(MT.steelLt, g.geo());
        for (const y of [a, b]) { tube(M.chrome, [[gx, y, DK], [gx, y, DK + 22]], 4.2, 24); acorn(gx, y, DK + 22, 4.0); deckSh.push([(c) => { c.beginPath(); c.arc(gx, y, 4.4, 0, Math.PI * 2); c.fill(); }, 22, 0.45]); }
        deckSh.push([(c) => { c.fillRect(gx - 3, a, 6, b - a); }, 14, 0.4]);
      }
      const LN = SIM.LANES.find((q) => q.room === 4);
      TNKB.lanes = LN.x.map((x, i) => { const o = lamp3(x, LN.y, DK, 8.5, '#46D7FF'); word3(LN.word[i], x, LN.y + 18, DK, 7); return o; });
      inv('guide', 297, F4(54), 'L O X lanes');
    }
    // ======== on the deck: the bottles' level (four lamps), by the bottles; HE printed ========
    // (the five blue lamps above LEVEL, once Pressurise's count of bottle hits, are gone: the owner's option 2, 2026-12-05.
    // Pressurise has been the three gauges since option B, so they never lit, and the L O X lanes are the deck's one lit shot)
    {
      TNKB.level = [0, 1, 2, 3].map((i) => lamp3(96 + i * 22, F4(120), DK, 5.2, '#FFF4E2'));
      word3('LEVEL', 129, F4(138), DK, 5.4);
      word3('He', 338, F4(176), DK, 6.4);
    }
    // the oxygen tap's canister (off the table in the physics since 2026-12-02: its lit state is the tap's); the way up's flasher,
    // on the feed line's mouth's left post (cool white, as every room's way up); is a point on the well's glass or a hatch's hole
    TNKB.canI = SIM.SAUCERS.findIndex((q) => q.room === 4 && q.kind === 'can');
    TNKB.flash = [RT.gate[0][0], RT.gate[0][1], 35];
    TNKB.inHole = (x, y) => Math.hypot(x - FP.well.C[0], y - F4(FP.well.C[1])) < WCUT || [[FP.hatch[0], F4(FP.hatch[1]), 15.4], [FP.wayIn[0], F4(FP.wayIn[1]), 15.4]].some(([hx, hy, r]) => Math.hypot(x - hx, y - hy) < r);
    // the inserts that lie on the glass (the routes' chevrons over the well): drawn on the glass itself, the floor under them being glass; their
    // light set each frame from the insert's own (TNKB.update)
    TNKB.glass = [];
    TNKB.glassIns = (I) => {
      const c = cv(128, 128), g = c.getContext('2d'), z = 52; g.translate(64, 64); g.fillStyle = '#FFFFFF';
      const P = [[z, 0], [-0.9 * z, -z], [-0.9 * z, -0.34 * z], [0.02 * z, 0], [-0.9 * z, 0.34 * z], [-0.9 * z, z]]; g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill();
      const tex = ctex(c);
      for (const o of I.list) if (o.glass) {
        const m = new Mesh(flat(new PlaneGeometry(128 * o.sz / z, 128 * o.sz / z)), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, color: o.c.clone().multiplyScalar(0.3) }));
        m.rotation.y = -(o.ang || 0); m.position.set(WX(o.x), 0.25, WZ(o.y)); m.renderOrder = 9; scene.add(m);
        const h = new Mesh(flat(new PlaneGeometry(o.sz * 4, o.sz * 4)), glowMat(o.col, 0)); h.position.set(WX(o.x), 0.5, WZ(o.y)); h.renderOrder = 9; scene.add(h);
        TNKB.glass.push({ o, m, h });
      }
    };
    TNKB.mt = MT;      // (the capsule's feed line wears the same frosted pipe: CAPB)
    yield 0.739;
    TNKB.finish();
  }
  function ConeGeometryLite(r, h) { const g = new CylinderGeometry(0, r, h, 16); g.rotateZ(-Math.PI / 2); return g; }
  // each frame: the deck's lamps (the L O X lanes, the bottles' level), the drum's ring (the start shot, and
  // while the pump holds the ball), the sinkhole's (its ring and Chill-down's count), the oxygen tap's lamp (lit with its
  // canister), the diverter's vane (it turns as the separation arms), the staging lamps on the girder, the hatches as the ball
  // comes up them, the route chevrons on the glass
  TNKB.update = (w, t, rdt) => {
    if (!TNKm) return;
    const g = w.g, F = g.F, br = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
    const step = (cur, tgt, up, down) => (REDUCED ? tgt : cur < tgt ? Math.min(tgt, cur + rdt / up) : Math.max(tgt, cur - rdt / down));
    const M4m = g.M ? g.M[4] : null, st = SIM.misStep ? SIM.misStep(w, 4) : null, part = st ? st.part : '', open = SIM.rocketOpen(w, 1);
    if (F) {
      TNKB.lanes.forEach((o, i) => { o.tgt = F.lanes[i] ? 1 : 0.1; });
      TNKB.level.forEach((o, i) => { o.tgt = i < F.lvl ? 1 : 0.06; });
    }
    let lit = false;
    for (const o of TNKB.lamps) { const was = o.cur; o.cur = step(o.cur, o.tgt, 0.06, 0.14); if (o.cur === was && !o.dirty) continue; o.dirty = false; lit = true;
      TNKB.lens.setColorAt(o.k, ladC.copy(o.c).multiplyScalar(0.18 + 1.1 * o.cur)); TNKB.halo.setColorAt(o.k, ladC.copy(o.c).multiplyScalar(0.55 * o.cur)); }
    if (lit) { TNKB.lens.instanceColor.needsUpdate = true; TNKB.halo.instanceColor.needsUpdate = true; }
    // the drum: lit while the pump is the next shot (breathing), steady while it holds the ball
    const held = w.pumpHold >= 0 && w.rail === SIM.PUMP.id, nextPump = !held && w.phase !== 'won' && ((!st && !(M4m && M4m.menu) && !open) || part === 'pump' || part === 'bottle');
    TNKB.drumK = step(TNKB.drumK || 0, held ? 1 : nextPump ? 0.35 + 0.55 * br : 0.08, 0.08, 0.25);
    TNKB.drumMat.emissiveIntensity = 0.2 + 1.8 * TNKB.drumK; TNKB.drumGlow.material.opacity = 0.32 * TNKB.drumK;
    // the sinkhole: its ring breathing while it is the next shot, lit as it takes the ball; Chill-down's count
    const inValve = w.hold === SIM.VALVE || (w.rail === SIM.DRAINL.id && w.rs_ < 40);
    TNKB.valveK = step(TNKB.valveK || 0, inValve ? 1 : part === 'valve' ? 0.3 + 0.55 * br : 0.1, 0.06, 0.3);
    TNKB.holeMat.emissiveIntensity = 0.3 + 1.6 * TNKB.valveK;
    TNKB.chill.forEach((m, i) => { m.emissiveIntensity = part === 'valve' ? (i < M4m.cnt ? 1.6 : 0.15 + 0.35 * br) : M4m && M4m.passed[0] >= 0 ? 0.9 : 0.05; });
    // the oxygen tap's lamp in the glass by the sinkhole, lit with its canister
    { const litC = SIM.canLit(w, TNKB.canI);
      TNKB.tapLamp.emissiveIntensity = 0.1 + (litC ? 0.9 + 0.6 * br : 0); TNKB.tapGlow.material.opacity = litC ? 0.18 + 0.12 * br : 0; }
    // the diverter: its vane turns to the way it is set (up once the separation is armed), its lamp amber or cool white
    { const want = open ? TNKB.vUp : TNKB.vDeck; let d = want - TNKB.vCur; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; TNKB.vCur = REDUCED ? want : TNKB.vCur + clamp(d, -rdt * 6, rdt * 6); TNKB.vane.rotation.y = TNKB.vCur;
      TNKB.divLamp.emissive.set(open ? '#E6F0FF' : '#FFB43C'); TNKB.divLamp.color.set(open ? '#3A4048' : '#3A2A10'); TNKB.divHalo.material.color.set(open ? '#E6F0FF' : '#FFB43C'); TNKB.divLamp.emissiveIntensity = open ? 0.6 + 0.6 * br : 0.8; }
    // the hole's trapdoors and the hole's and the door's lamps, with the diverter (THE TOWER DOOR)
    if (TNKB.towerUpd) TNKB.towerUpd(open, rdt);
    // the staging lamps: the separation's two missions (or the exam) lighting them; all three steady once armed
    { const P = M4m ? M4m.passed : [-1, -1, -1, -1], n = open ? 3 : Math.min(2, P.slice(0, 3).filter((v) => v >= 0).length); TNKB.stage.forEach((m, i) => { m.emissiveIntensity = i < n ? 1.3 : 0.06; }); }
    // the riser kicker's cup (trio-div, 2026-12-08): its amber ring breathing while the way up is the next shot, lit while it
    // holds the ball; the plunger rises with the ball as it fires and sinks back
    if (TNKB.cup) { const C = TNKB.cup, RT = SIM.RAMP_T, onT = w.rail === RT.id, inCup = onT && w.feedHold >= 0, up = onT && w.feedDone ? w.rs_ - RT.kickS : -1;
      C.cur = step(C.cur, inCup ? 1 : part === 'up' ? 0.3 + 0.45 * br : 0.06, 0.06, 0.3); C.ringM.emissiveIntensity = 0.15 + 1.7 * C.cur;
      C.pl.position.y = up >= 0 && up < 60 ? -5.2 + Math.min(20, up * 0.6) : -5.2; }
    // the separation ring's lamps: a slow breath once it is armed (the way up), dim before
    TNKB.ringLampMat.emissiveIntensity = open ? 0.5 + 0.8 * br : 0.35;
    // the hatches: lit as the ball comes up them
    TNKB.hatches.forEach((H, k) => { const r = k ? SIM.DRAINL : SIM.RAMP_E2, up = w.rail === r.id && r.L - w.rs_ < 90; H.cur = step(H.cur, up ? 1 : 0, 0.08, 0.5); H.glow.material.opacity = 0.1 + 0.5 * H.cur; });
    for (const Gc of TNKB.glass) { const v = Math.max(Gc.o.cur, 0); Gc.m.material.color.copy(Gc.o.c).multiplyScalar(0.34 + 0.9 * v); Gc.h.material.opacity = 0.5 * v; }
  };
  yield 0.749;
  // ============================================================
  // THE CAPSULE AS A BUILDING (2026-12-02; play.js CP and CAP, the owner's 3D plan: iCloud source-assets/vpinball/sketches/
  // 2026-12-02-capsule-building/capsulescene.js, its layout built literally). The cockpit, the rocket's last room. THE CABIN
  // FLOOR (floor 0): the Earth under the window's glass (its chrome bezel flush, the ball rolls over it), the three guidance
  // stars standing in it (built with the standups), THE PADDING (quilted cream, red straps) curving in from the side walls to
  // the nose, the docking hatch on the nose, the upper flipper's mount and THE STOWAGE LANE down the left padding to it, the
  // oxygen canister's funnel alcove under it (the canister with the saucers), THE STAGING HATCH in the middle of the floor
  // (the fuel tanks' feed line comes up under the floor and out of it). THE LIFE SUPPORT BAY (floor 1, raised on the right
  // wall): its deck, its face one curve (teal panels, a yellow lip, the radio switches set into it: with the drop targets),
  // a railing along it, the two scrubbers on it (with the bumpers), THE CHECKLIST's clipboard and spring clip at the top of
  // THE LIFE SUPPORT RAMP (clear, off the left flipper), THE VENT's funnel in its corner and its chrome wire down the right
  // wall into the right inlane. THE ORBIT: a clear ramp off the right flipper through the GO gate (with the rocket's gates),
  // up onto a tilted chrome ring round the window, hung from the walls and the nose by arms. Every outline is the physics'
  // own (CP, CAP); nothing solid stands where a free ball can be, and every ride's parts clear the ball riding it.
  // ============================================================
  const CAPB = { lamps: [], update: () => {}, info: {}, flash: null, holes: null, deckMat: null, words: [], ballAt: null, sDive: Infinity };
  if (CAPm) {
    const CP = CAPm, DK = CP.deck, y5 = SIM.ROOMS[5].y0, F5 = (ly) => y5 + ly, P5 = (p) => [p[0], F5(p[1])], D2R = Math.PI / 180;
    const LB = new Map(), lput = (mat, geo) => { if (!LB.has(mat)) LB.set(mat, []); LB.get(mat).push(geo); return geo; };
    const pr = (mat, poly, y0, y1, opts) => { const g = new GB(); prism(g, poly, y0, y1, opts); return lput(mat, g.geo()); };
    const tube = (mat, pts, r, seg, caps) => { const g = new GB(); tube3(g, pts, r, seg || 8, { caps: caps !== false }); return lput(mat, g.geo()); };
    const sweep = (mat, plan, prof, o) => { const g = new GB(); sweepFaces(g, plan, prof, o); return lput(mat, g.geo()); };
    const bake = (mat, geo, x, y, h, rotY) => lput(mat, placed(geo, x, y, h, rotY));
    const along = (geo, x, y, h, dx, dy, dz) => geo.applyMatrix4(new Matrix4().compose(new Vector3(WX(x), h, WZ(y)), new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(dx, dz, dy).normalize()), new Vector3(1, 1, 1)));
    const fpr2 = (sideMat, topMat, poly, y0, y1, bev, opts) => { const g = new GB(), sg = new GB(); filletPrism(g, poly, y0, y1, bev, Object.assign({ sideGB: sg }, opts || {})); lput(topMat, g.geo()); lput(sideMat, sg.geo()); };
    const deckSh = capDeckSh;
    // a segment thickened to hw either side, its ends round
    const thick = (a, b, hw) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, ux = dx / L, uy = dy / L, nx = -uy, ny = ux, out = [];
      for (let k = 0; k <= 8; k++) { const t = -Math.PI / 2 + k * Math.PI / 8; out.push([b[0] + (ux * Math.cos(t) + nx * Math.sin(t)) * hw, b[1] + (uy * Math.cos(t) + ny * Math.sin(t)) * hw]); }
      for (let k = 0; k <= 8; k++) { const t = Math.PI / 2 + k * Math.PI / 8; out.push([a[0] + (ux * Math.cos(t) + nx * Math.sin(t)) * hw, a[1] + (uy * Math.cos(t) + ny * Math.sin(t)) * hw]); }
      return out; };
    // the ball's sag on a steep ride: drawn R over its path, a floor at the path stands R (1 / cos - 1) into it
    const sagOf = (A, i) => { const a = A[Math.max(0, i - 1)], b = A[Math.min(A.length - 1, i + 1)], dp = Math.hypot(b[0] - a[0], b[1] - a[1]), dz = Math.abs(b[2] - a[2]), L3 = Math.hypot(dp, dz) || 1; return Math.min(22, R * (L3 / Math.max(dp, 1e-3) - 1)); };
    // ---- the plan's materials (capsulescene.js MAT): the painting's teal panels, quilting, red straps, the chrome bezel ----
    // (2026-12-06, the owner: "more bold colour, not so much beige and gray": the capsule's leather, the quilting, the padding's
    // sides, the couch, the chute's rolls, is the astronaut's suit's orange, in place of cream; the quilt's buttons brass)
    const quiltC = (() => { const c = cv(256, 256), g = c.getContext('2d'); g.fillStyle = '#7A3210'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y <= 256; y += 64) for (let x = (y / 64) % 2 ? 32 : 0; x <= 256 + 32; x += 64) {
        const gr = g.createRadialGradient(x - 8, y - 10, 3, x, y, 40); gr.addColorStop(0, '#FFC48A'); gr.addColorStop(0.6, '#E2701E'); gr.addColorStop(1, '#9C4012'); g.fillStyle = gr;
        g.beginPath(); g.moveTo(x, y - 34); g.quadraticCurveTo(x + 30, y - 30, x + 34, y); g.quadraticCurveTo(x + 30, y + 30, x, y + 34); g.quadraticCurveTo(x - 30, y + 30, x - 34, y); g.quadraticCurveTo(x - 30, y - 30, x, y - 34); g.fill();
        const bt = g.createRadialGradient(x - 1, y - 35, 0.5, x, y - 34, 3.4); bt.addColorStop(0, '#F2CF73'); bt.addColorStop(1, '#8A6420'); g.fillStyle = bt; g.beginPath(); g.arc(x, y - 34, 3, 0, 7); g.fill(); }
      return c; })();
    const quiltT = ctex(quiltC); quiltT.wrapS = quiltT.wrapT = RepeatWrapping; quiltT.anisotropy = maxAniso;
    const MT = {
      quilt: std({ map: quiltT, roughness: 0.75 }), leather: std({ color: 0xB8501A, roughness: 0.62 }), creamDk: std({ color: 0xA89A7C, roughness: 0.66 }),
      teal: std({ color: 0x1F5A63, roughness: 0.42, metalness: 0.25 }), tealDk: std({ color: 0x123A41, roughness: 0.5, metalness: 0.2 }), tealLt: std({ color: 0x3C8790, roughness: 0.36, metalness: 0.3 }),
      strap: std({ color: 0xA3271F, roughness: 0.6 }), bezel: std({ color: 0xCFD6DA, roughness: 0.18, metalness: 0.95 }),
      yellow: std({ color: 0xE8B322, roughness: 0.38, metalness: 0.2 }), dark: std({ color: 0x05070A, roughness: 0.9 }), darkDS: std({ color: 0x0A0F14, roughness: 0.8, side: DoubleSide }),
      steelLt: std({ color: 0x9FB2BF, roughness: 0.3, metalness: 0.85 }), steelDk: std({ color: 0x3B464D, roughness: 0.4, metalness: 0.7 }), red: std({ color: 0xC0322B, roughness: 0.4 }),
      board: std({ color: 0x6B4A2A, roughness: 0.6 }),
      // the ramps' clear plastic (the plan's): pale, a little cool light in it
      // (the hall's simulator's: the plan's clear plastic, a pale cool tint, the painting seen through it)
      clear: M.simFloor, clearWall: M.simWall,
      glass: new MeshPhysicalMaterial({ color: 0xBFE8FF, transparent: true, opacity: 0.07, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    };
    const LAMPM = (hex, k) => std({ color: new Color(hex).multiplyScalar(0.25), emissive: new Color(hex), emissiveIntensity: k == null ? 0.6 : k, roughness: 0.3 });
    // a lamp on the deck (the checklist's ladder): a lens and its halo, instanced, lit by CAPB.update
    const lamp3 = (x, y, h, r, col) => { put('chrome', placed(flat(new TorusGeometry(r + 0.8, 0.7, 6, 24)), x, y, h + 0.3)); inv('lamp', x, y, 'deck lamp');
      const o = { x, y, h, r, c: new Color(col), cur: 0, tgt: 0, k: CAPB.lamps.length, dirty: true }; CAPB.lamps.push(o); return o; };
    // printed words on the machine: cream on a dark band (over 6.7:1 on any ground), as the fuel tanks'
    const word3 = (text, x, y, h, cap, rot) => {
      const c = cv(256, 64), g = c.getContext('2d'); g.font = '800 40px AscentInter, Inter, sans-serif';
      const tw = g.measureText(text).width + text.length * 6; c.width = Math.ceil(tw + 36);
      const g2 = c.getContext('2d'); g2.fillStyle = 'rgba(7,10,19,0.82)'; g2.beginPath(); g2.roundRect(2, 6, c.width - 4, 52, 10); g2.fill();
      g2.font = '800 40px AscentInter, Inter, sans-serif'; g2.fillStyle = '#FFF3DC'; g2.textBaseline = 'middle'; let px = 18; for (const ch of text) { g2.fillText(ch, px, 33); px += g2.measureText(ch).width + 6; }
      const t = ctex(c); t.anisotropy = maxAniso;
      const m = new Mesh(flat(new PlaneGeometry((cap * c.width) / 40, (cap * 64) / 40)), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.92, 0.92, 0.92), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.rotation.y = rot || 0; m.position.set(WX(x), h + 0.6, WZ(y)); m.renderOrder = 5; scene.add(m); CAPB.words.push([text, x, y - y5, h]); return m;
    };
    // a chrome wireform round the ball's centre's path C ([x, y, h]): two rails under the ball, two guides at its sides, hoops under
    // it; o.skip(i, k) leaves rail k (0, 1 under, 2 the +side guide, 3 the -side) out at point i (where another ride joins it)
    const wireform = (C, o) => {
      const op = o || {}, wc = C.map((p) => new Vector3(WX(p[0]), p[2], WZ(p[1]))), n = wc.length;
      const Tn = wc.map((p, i) => wc[Math.min(n - 1, i + 2)].clone().sub(wc[Math.max(0, i - 2)]).normalize());
      const sideH = (t) => new Vector3(t.z, 0, -t.x).normalize();
      const at = (i, a, c) => { const s = sideH(Tn[i]), nn = Tn[i].clone().cross(s).normalize(); if (nn.y < 0) nn.negate(); return wc[i].clone().addScaledVector(s, a).addScaledVector(nn, c); };
      const toG = (v) => [v.x + 300, v.z + 1500, v.y];
      [[7, -15], [-7, -15], [17, 3], [-17, 3]].forEach(([a, c], k) => { let run = []; const flush = () => { if (run.length > 1) tube(M.wireChrome, run, k < 2 ? 1.8 : 1.6, 6); run = []; };
        for (let i = 0; i < n; i++) { if (op.skip && op.skip(i, k)) { flush(); continue; } run.push(toG(at(i, a, c))); } flush(); });
      let ah = op.hoop0 == null ? 1e9 : op.hoop0; if (op.hoops) for (let i = 1; i < n - 1; i++) { ah += wc[i].distanceTo(wc[i - 1]); if (ah < (op.every || 32)) continue; if (op.noHoop && op.noHoop(i)) continue; ah = 0;
        const s = sideH(Tn[i]), nn = Tn[i].clone().cross(s).normalize(); if (nn.y < 0) nn.negate();
        const q = []; for (let k = 0; k <= 12; k++) { const ph = (10 - 200 * k / 12) * D2R; q.push(toG(wc[i].clone().addScaledVector(s, Math.cos(ph) * 17.6).addScaledVector(nn, Math.sin(ph) * 17.6))); } tube(M.wireChrome, q, 1.2, 6); }
      return { at: (i, a, c) => toG(at(i, a, c)), n };
    };

    // ======== THE SIDE WALLS (the plan's): teal, their inner face on the physics' line, a chrome rail on top (the generic side walls
    // stood 4 into the room) ========
    for (const xw of [SIM.ROOMS[5].xl, SIM.ROOMS[5].xr]) {
      const s = xw < 300 ? -1 : 1, pts = [[xw + s * 4, F5(0)], [xw + s * 4, F5(948)]];
      sweep(MT.teal, pts, () => boxProf(4, 0, WALL_H));
      tube(M.chrome, pts.map((p) => [p[0] - s * 1.2, p[1], WALL_H + 1.5]), 2.6, 10);
      castShadow((c) => { c.lineWidth = 10; c.beginPath(); c.moveTo(pts[0][0], pts[0][1]); c.lineTo(pts[1][0], pts[1][1]); c.stroke(); }, WALL_H, 0.5, null, F5(500));
    }

    // ======== THE PADDING (the plan's 12): quilted cream from the side walls at y 320 in to the nose, closing both top corners, on
    // the physics' line (CAP.pad, both floors), its face the cream leather; a red strap with a chrome buckle over each ========
    const PADL = SIM.CAP.pad;
    for (const sd of [0, 1]) {
      const S = (p) => [sd ? 600 - p[0] : p[0], F5(p[1])];
      const poly = [[32, -2], [224, -2]].concat(PADL.slice().reverse(), [[32, 320]]).map(S);
      fpr2(MT.leather, MT.quilt, poly, 0, 54, 3.2, { uvBox: [0, y5, 116, 116], dome: 0.25 });
      castShadow((c) => { c.beginPath(); poly.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, 54, 0.55, null, F5(200));
      // the strap: over the top from its back to its face, and down the face; the buckle on top
      const i0 = PADL.findIndex((p) => p[1] < 100), p = PADL[i0], q = PADL[i0 + 1], tx = q[0] - p[0], ty = q[1] - p[1], tl = Math.hypot(tx, ty);
      let nx = ty / tl, ny = -tx / tl; if (nx * (300 - p[0]) + ny * (262 - p[1]) < 0) { nx = -nx; ny = -ny; }
      const a = [p[0] - nx * 3.4, p[1] - ny * 3.4], b = [p[0] - nx * 40, p[1] - ny * 40];
      pr(MT.strap, thick(S(a), S(b), 4.5), 54 - 0.2, 55.4);
      { const f = S([p[0] + nx * 0.5, p[1] + ny * 0.5]); bake(MT.strap, new BoxGeometry(9, 38, 1.0), f[0], f[1], 35.4, Math.atan2(-ty, sd ? -tx : tx)); }
      { const c = S([p[0] - nx * 16, p[1] - ny * 16]), rb = Math.atan2(-ny, sd ? -nx : nx); bake(M.chrome, new RoundedBoxGeometry(11, 2, 8, 2, 0.8), c[0], c[1], 55.6, rb); bake(MT.dark, new BoxGeometry(6, 2.2, 3.2), c[0], c[1], 55.8, rb); }
      inv('guide', sd ? 520 : 80, F5(120), 'padding');
    }
    // ======== THE NOSE: a dark teal band over the slab between the paddings, the DOCKING HATCH (11) on it at the apex: a chrome
    // bezel, its steel door, a red wheel with three spokes, a ring of rivets ========
    {
      pr(MT.tealDk, [[218, F5(-12)], [382, F5(-12)], [382, F5(14)], [218, F5(14)]], SLAB_H - 0.3, SLAB_H + 0.8);
      const hx = 300, hy = F5(3), H0 = SLAB_H + 0.8;
      bake(MT.bezel, new CylinderGeometry(33, 35, 5, 48), hx, hy, H0 + 2.5);
      bake(MT.steelLt, new CylinderGeometry(27.5, 28, 6.4, 48), hx, hy, H0 + 3.2);
      bake(MT.red, flat(new TorusGeometry(12.5, 2.2, 10, 32)), hx, hy, H0 + 7.2);
      for (let k = 0; k < 3; k++) { const an = k * 2.094 + 0.4; tube(M.chrome, [[hx, hy, H0 + 7.2], [hx + Math.cos(an) * 12.5, hy + Math.sin(an) * 12.5, H0 + 7.2]], 1.4, 6); }
      bake(M.chrome, new CylinderGeometry(3.2, 3.2, 2.6, 14), hx, hy, H0 + 7.4);
      for (let k = 0; k < 16; k++) { const an = k / 16 * Math.PI * 2; bake(M.chrome, new SphereGeometry(1.6, 8, 6), hx + Math.cos(an) * 31, hy + Math.sin(an) * 31, H0 + 5.2); }
      castShadow((c) => { c.beginPath(); c.arc(hx, hy, 35, 0, Math.PI * 2); c.fill(); }, H0 + 8, 0.5, null, F5(20));
      inv('guide', hx, hy, 'docking hatch');
    }

    // ======== THE WINDOW (1) DIPS (2026-12-05, the design pass's round 2): a round well under level glass, so the ball still
    // rolls over it. A rolled teal rim from the floor down into its wall, the wall's own shadow inside it, the painting's own
    // Earth at its floor (the window as it was painted), a soft light round its floor; a chrome bead flush round the cut. The
    // floor's painting is cut round it (CAPB.holes). It is WD deep: the orbit's shelf winds round its wall more than once, a
    // lap under a lap, and a ball on the lower lap passes a ball's height and the shelf under the one above it; it starts 50
    // down, where the ride from the iris comes in under the trough's floor (play.js CP.orbit.z0) ========
    const WC = P5(CP.window), WR = CP.window[2], WCUT = WR + 9, WD = 100;
    CAPB.well = { C: WC, R: WR, cut: WCUT, D: WD };
    {
      // (its wall has the orbit's ports through it (2026-12-05): between ZIN and ZIN1 where the ride comes in from the iris, and
      // between ZOUT0 and ZOUT1 where the kicker sends it out to the exit's shaft; THA/THB: their angles, from the ride's own
      // path, a ball and 2 either side)
      const RO = SIM.RAMP_O, rAt = (sv) => { const q = SIM.railPos(RO, sv); return [Math.hypot(q[0] - WC[0], q[1] - WC[1]), Math.atan2(q[1] - WC[1], q[0] - WC[0]) / D2R, q[2]]; };
      const portSpan = (s0, s1) => { let lo = 1e9, hi = -1e9, zl = 1e9, zh = -1e9; for (let sv = s0; sv <= s1; sv += 0.5) { const [r, a, z] = rAt(sv); if (r > WCUT + 2 || r < WR - 17) continue; const da = 17 / WR / D2R; lo = Math.min(lo, a - da); hi = Math.max(hi, a + da); zl = Math.min(zl, z); zh = Math.max(zh, z); } return [lo, hi, zl, zh]; };
      const PIN = portSpan(RO.dropS, RO.shelfS), POUT = portSpan(RO.holdS, RO.L);
      const ZIN = PIN[2] - 3, ZIN1 = Math.min(-10, PIN[3] + 33), ZOUT0 = POUT[2] - 2, ZOUT1 = POUT[3] + 33;
      const rim = [[WCUT, 0.2]]; for (let k = 1; k <= 8; k++) { const a = k / 8 * Math.PI / 2; rim.push([WCUT - Math.sin(a) * 9, 0.2 - (1 - Math.cos(a)) * 9]); }
      const foot = [[WR, -WD + 4]]; for (let k = 1; k <= 4; k++) { const a = k / 4 * Math.PI / 2; foot.push([WR - 4 + 4 * Math.cos(a), -WD + 4 - 4 * Math.sin(a)]); } foot.push([0, -WD]);
      const PROF = { all: rim.concat(foot), below: [[WR, ZIN]].concat(foot), above: rim.concat([[WR, ZIN1]]), upper: rim.concat([[WR, ZOUT1]]), lower: ZOUT0 <= -WD + 4 ? foot : [[WR, ZOUT0]].concat(foot) };
      CAPB.wellMat = rimShade(std({ color: 0x1A4A52, roughness: 0.42, metalness: 0.15, side: DoubleSide }), 0.6);
      // (a piece of the well's lathe between plan angles a and b, degrees clockwise on the screen from its right)
      const piece = (prof, a, b) => { const g = new LatheGeometry(prof.map(([r, z]) => new Vector2(r, z)), Math.max(2, Math.ceil((b - a) / 3)), Math.PI / 2 - b * D2R, (b - a) * D2R); const m = new Mesh(g, CAPB.wellMat); m.position.set(WX(WC[0]), 0, WZ(WC[1])); scene.add(m); };
      const wrap = (a) => ((a % 360) + 360) % 360, inA = wrap(PIN[0]), inB = inA + (PIN[1] - PIN[0]), outA = wrap(POUT[0]), outB = outA + (POUT[1] - POUT[0]);
      // (the two ports apart, in order round from the entry's: all, below the entry, all, the exit's upper and lower, all)
      const oA = outA < inA ? outA + 360 : outA, oB = oA + (outB - outA);
      // (the wall across each port: a grid on the wall, a cell left out only where the whole of it is inside the ride's
      // tunnel, 19 round the ball's centre: the hole is the tunnel's own section, so the dark tunnel closes it and nothing
      // behind the wall shows; a ball, 15 round, misses every cell that is left and the bead round it)
      const portWall = (a, b, z0, z1, s0, s1) => { const T = []; for (let sv = s0; sv <= s1; sv += 1) { const q = SIM.railPos(RO, Math.min(sv, s1)); T.push([q[0], q[1], q[2] + R]); }
        const inT = (x, y, z) => T.some((q) => (q[0] - x) ** 2 + (q[1] - y) ** 2 + (q[2] - z) ** 2 < 19 * 19);
        const g = new GB(), NA = Math.ceil((b - a) / 0.6), NZ = Math.ceil((z1 - z0) / 1.0), V = [];
        for (let j = 0; j <= NZ; j++) { const row = []; for (let i = 0; i <= NA; i++) { const th = (a + (b - a) * i / NA) * D2R, z = z0 + (z1 - z0) * j / NZ, x = WC[0] + Math.cos(th) * WR, y = WC[1] + Math.sin(th) * WR;
          row.push({ v: g.v(WX(x), z, WZ(y), -Math.cos(th), 0, -Math.sin(th), i / NA, j / NZ), h: inT(x, y, z) }); } V.push(row); }
        let cut = 0; const top = [], bot = [];
        for (let i = 1; i <= NA; i++) { let lo = null, hi = null; for (let j = 1; j <= NZ; j++) { const c = [V[j - 1][i - 1], V[j - 1][i], V[j][i], V[j][i - 1]]; if (c.every((o) => o.h)) { cut++; if (lo == null) lo = j - 1; hi = j; continue; } g.quad(c[0].v, c[1].v, c[2].v, c[3].v); }
          if (lo != null) { const th = a + (b - a) * (i - 0.5) / NA; top.push([th, z0 + (z1 - z0) * hi / NZ]); bot.push([th, z0 + (z1 - z0) * lo / NZ]); } }
        scene.add(new Mesh(g.geo(), CAPB.wellMat));
        // its lip: a chrome bead round the hole on the wall's face, the cells' steps smoothed out under it
        if (top.length > 2) { const L = top.concat(bot.reverse()), sm = L.map((_, k) => { let th = 0, z = 0; for (let d = -2; d <= 2; d++) { const q = L[(k + d + L.length) % L.length]; th += q[0]; z += q[1]; } return [th / 5, z / 5]; });
          // (pushed out from the hole's middle wherever the smoothing drew it in nearer a ball than 17.4)
          const cth = sm.reduce((t, q) => t + q[0], 0) / sm.length, cz = sm.reduce((t, q) => t + q[1], 0) / sm.length, at = ([th, z]) => [WC[0] + Math.cos(th * D2R) * (WR - 0.3), WC[1] + Math.sin(th * D2R) * (WR - 0.3), z];
          const near = (p) => Math.min(...T.map((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2])));
          const P = sm.map((q) => { let [th, z] = q; const ux = (th - cth) * D2R * WR, uz = z - cz, ul = Math.hypot(ux, uz) || 1; for (let it = 0; it < 60 && near(at([th, z])) < 17.4; it++) { th += 0.25 * ux / ul / WR / D2R; z += 0.25 * uz / ul; } return at([th, z]); });
          P.push(P[0]); tube(MT.bezel, P, 1.2, 8, false); }
        return cut; };
      piece(PROF.below, inA, inB); piece(PROF.above, inA, inB); piece(PROF.all, inB, oA); piece(PROF.upper, oA, oB); piece(PROF.lower, oA, oB); piece(PROF.all, oB, inA + 360);
      // (the tunnels' spans, for the holes and the tunnels drawn in the orbit's block: in, from the throat's foot (its first
      // ring clear of the ball falling down the throat) to where
      // the ball, on the shelf, no longer reaches the wall; out, from where it reaches it again off the kicker to the shaft's
      // open side, where the tunnel's last ring is still clear of the ball going up the shaft)
      const rC = (sv) => { const q = SIM.railPos(RO, sv); return Math.hypot(q[0] - WC[0], q[1] - WC[1]); }, firstS = (a, b, f) => { for (let sv = a; sv < b; sv += 0.5) if (f(sv)) return sv; return b; };
      const tin0 = firstS(RO.dropS, RO.shelfS, (sv) => { const q = SIM.railPos(RO, sv); return Math.hypot(q[0] - SIM.ORB.I[0], q[1] - F5(SIM.ORB.I[1])) > 16.6; }), tin1 = firstS(tin0, RO.holdS, (sv) => rC(sv) < WR - R - 0.5);
      const tout0 = firstS(RO.holdS, RO.L, (sv) => rC(sv) > WR - R - 0.5), tout1 = firstS(RO.holdS, RO.L, (sv) => rC(sv) > CP.orbit.rOut - 16.6);
      CAPB.well.tun = { in: [tin0, tin1], out: [tout0, tout1] };
      const cutIn = portWall(inA, inB, ZIN, ZIN1, tin0, tin1), cutOut = portWall(oA, oB, ZOUT0, ZOUT1, tout0, tout1);
      CAPB.info.wellPorts = { cells: [cutIn, cutOut], in: [+inA.toFixed(1), +inB.toFixed(1), +ZIN.toFixed(1), +ZIN1.toFixed(1)], out: [+outA.toFixed(1), +outB.toFixed(1), +ZOUT0.toFixed(1), +ZOUT1.toFixed(1)] };
      // the well's own shadow: dark round its wall, falling off toward the middle (its depth reads from it)
      { const sc = cv(512, 512), sg2 = sc.getContext('2d'), gr = sg2.createRadialGradient(256, 256, 150, 256, 256, 256); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.7, 'rgba(0,6,10,0.35)'); gr.addColorStop(1, 'rgba(0,6,10,0.85)'); sg2.fillStyle = gr; sg2.fillRect(0, 0, 512, 512);
        const sm = new Mesh(flat(new CircleGeometry(WR - 2, 96)), new MeshBasicMaterial({ map: ctex(sc), transparent: true, depthWrite: false })); sm.position.set(WX(WC[0]), -WD + 1.2, WZ(WC[1])); sm.renderOrder = 3; scene.add(sm); }
      // its floor: the painting's own Earth, lit from below the glass (the window is the room's light)
      const ec = cv(1024, 1024), eg = ec.getContext('2d'), et = ctex(ec); et.anisotropy = maxAniso;
      const im = ARTIMG('capsule.jpg'); whenLoaded(im, () => { const k2 = im.naturalWidth / 600, r2 = (WR - 6) * k2; eg.save(); eg.beginPath(); eg.arc(512, 512, 512, 0, 7); eg.clip(); eg.drawImage(im, WC[0] * k2 - r2, (WC[1] - y5) * k2 - r2, 2 * r2, 2 * r2, 0, 0, 1024, 1024);
        const vg = eg.createRadialGradient(512, 512, 300, 512, 512, 512); vg.addColorStop(0, 'rgba(0,10,20,0)'); vg.addColorStop(1, 'rgba(0,10,20,0.65)'); eg.fillStyle = vg; eg.fillRect(0, 0, 1024, 1024); eg.restore(); et.needsUpdate = true; });
      // (pass 5: the Earth is the dip's floor now, CAPB.dish; the well's floor under the gallery dark, no second Earth)
      const ef = new Mesh(flat(new CircleGeometry(WR - 4, 96)), SIM.DIP ? std({ color: 0x0A1D24, roughness: 0.7 }) : std({ map: et, emissiveMap: et, emissive: 0xFFFFFF, emissiveIntensity: 0.55, roughness: 0.6 })); ef.position.set(WX(WC[0]), -WD + 0.3, WZ(WC[1])); scene.add(ef);
      { const lt = new Mesh(flat(new RingGeometry(WR - 14, WR + 2, 96)), glowMat('#7FE6FF', 0.18)); lt.position.set(WX(WC[0]), -WD + 6, WZ(WC[1])); lt.renderOrder = 3; scene.add(lt); }
      yield 0.755;
      if (!SIM.DIP) {
      // the glass, level with the floor (its top 0.45 over it, 2.8 thick), over the whole cut; a chrome bead flush round it
      for (const [h, ny] of [[0.45, 1], [-2.4, -1]]) { const gl = new Mesh(flat(new CircleGeometry(WCUT, 120)), MT.glass); if (ny < 0) gl.rotation.x = Math.PI; gl.position.set(WX(WC[0]), h, WZ(WC[1])); gl.renderOrder = 8; scene.add(gl); }
      { const N = 180, loop = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; loop.push([WC[0] + Math.cos(a) * (WCUT + 0.6), WC[1] + Math.sin(a) * (WCUT + 0.6), -2]); } tube(MT.bezel, loop, 2.2, 10, false); }
      // the guidance reticle on the glass
      const rc = cv(512, 512), rg = rc.getContext('2d'); rg.strokeStyle = 'rgba(120,230,255,0.5)'; rg.lineWidth = 3;
      for (const r0 of [80, 160, 240]) { rg.beginPath(); rg.arc(256, 256, r0, 0, Math.PI * 2); rg.stroke(); }
      rg.beginPath(); rg.moveTo(0, 256); rg.lineTo(512, 256); rg.moveTo(256, 0); rg.lineTo(256, 512); rg.stroke();
      const rt = ctex(rc); rt.anisotropy = maxAniso;
      const ret = new Mesh(flat(new PlaneGeometry(2 * WR, 2 * WR)), new MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.7, 0.7, 0.7) })); ret.position.set(WX(WC[0]), 0.5, WZ(WC[1])); ret.renderOrder = 8; scene.add(ret);
      inv('hole', WC[0], WC[1], 'window well (under glass)');
      } else {
      // ======== (pass 5) THE WINDOW IS A DIP, OPEN: no glass over it. The owner: "a little below the plane of the room". Its
      // floor is the physics' dish (SIM.DIP.depth, CP.dip: from the flippers' side a long gentle slope down, up-table a steeper
      // wall, 12 deep at most), drawn as it is: the ball rolls on what shows. Its middle, out to DR0, is the painting's Earth (the
      // window as it was painted, now the floor the ball plays on); round it out to the cut, the same dish in clear glass: THE
      // GALLERY, the orbit's ride round its shelf in the well under it seen through it. The guidance reticle is painted on the
      // dish, so its rings bend down into it; a soft shade under the upper rim, where the floor stands over the dip's steep
      // wall; a light band where the floor meets it. ========
      const DP = SIM.DIP, DR0 = 100, NA = 160, dAt = (x, y) => DP.depth(x, y - y5);
      const nAt = (x, y) => { const e = 0.6, gx = (dAt(x + e, y) - dAt(x - e, y)) / (2 * e), gy = (dAt(x, y + e) - dAt(x, y - e)) / (2 * e), l = Math.hypot(gx, 1, gy); return [gx / l, 1 / l, gy / l]; };
      // (a band of the dish from r0 to r1, lift over it; its uvs the window's square of half side uvR)
      const dishBand = (r0, r1, lift, uvR, step) => { const g = new GB(), NR = Math.max(1, Math.ceil((r1 - r0) / (step || 2.5))), V = [];
        for (let j = 0; j <= NR; j++) { const r = r0 + (r1 - r0) * j / NR, row = []; for (let i = 0; i <= NA; i++) { const a = i / NA * Math.PI * 2, x = WC[0] + Math.cos(a) * r, y = WC[1] + Math.sin(a) * r, q = nAt(x, y);
          row.push(g.v(WX(x), -dAt(x, y) + lift, WZ(y), q[0], q[1], q[2], 0.5 + (x - WC[0]) / (2 * uvR), 0.5 - (y - WC[1]) / (2 * uvR))); } V.push(row); }
        for (let j = 1; j <= NR; j++) for (let i = 1; i <= NA; i++) g.quad(V[j - 1][i - 1], V[j - 1][i], V[j][i], V[j][i - 1]);
        return g.geo(); };
      // (a patch of the dish round x, y, half side hs: for what lies on it, its uvs 0-1 over the patch)
      CAPB.dishPatch = (x, y, hs, lift) => { const g = new GB(), N = 24, V = [];
        for (let j = 0; j <= N; j++) { const row = []; for (let i = 0; i <= N; i++) { const px = x - hs + 2 * hs * i / N, py = y - hs + 2 * hs * j / N, q = nAt(px, py); row.push(g.v(WX(px), -dAt(px, py) + lift, WZ(py), q[0], q[1], q[2], i / N, 1 - j / N)); } V.push(row); }
        for (let j = 1; j <= N; j++) for (let i = 1; i <= N; i++) g.quad(V[j - 1][i - 1], V[j - 1][i], V[j][i], V[j][i - 1]);
        return g.geo(); };
      // the Earth: the well's Earth canvas (et), its circle WR - 6 round
      const earth = new Mesh(dishBand(0, DR0, 0, WR - 6, 2.5), std({ map: et, emissiveMap: et, emissive: 0xFFFFFF, emissiveIntensity: 0.42, roughness: 0.55 }));
      scene.add(earth); CAPB.dish = [earth];
      // the gallery: clear glass, the same dish, from the Earth's edge to the cut
      const gal = new Mesh(dishBand(DR0, WCUT, 0, WR, 2.5), MT.glass); gal.renderOrder = 8; scene.add(gal); CAPB.dish.push(gal);
      // the Earth's edge: a slim chrome ring lying on the dish where the glass begins
      { const N = 200, loop = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2, x = WC[0] + Math.cos(a) * DR0, y = WC[1] + Math.sin(a) * DR0; loop.push([x, y, -dAt(x, y) + 0.2]); } tube(MT.bezel, loop, 0.9, 8, false); }
      { const N = 180, loop = []; for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; loop.push([WC[0] + Math.cos(a) * (WCUT + 0.6), WC[1] + Math.sin(a) * (WCUT + 0.6), -2]); } tube(MT.bezel, loop, 2.2, 10, false); }
      // the reticle, painted on the dish (its rings bend down into the dip with it); the shade under the upper rim and the light
      // band at the floor's edge painted with it
      const rc = cv(1024, 1024), rg = rc.getContext('2d'), RK = 512 / WCUT;
      { const sh = rg.createRadialGradient(512, 512 + 40 * RK, 100 * RK, 512, 512, WCUT * RK); sh.addColorStop(0, 'rgba(0,8,14,0)'); sh.addColorStop(0.72, 'rgba(0,8,14,0)'); sh.addColorStop(1, 'rgba(0,8,14,0.55)');
        rg.save(); rg.beginPath(); rg.rect(0, 0, 1024, 512); rg.clip(); rg.fillStyle = sh; rg.fillRect(0, 0, 1024, 1024); rg.restore(); }
      rg.strokeStyle = 'rgba(120,230,255,0.5)'; rg.lineWidth = 6;
      for (const r0 of [47, 94, 141]) { rg.beginPath(); rg.arc(512, 512, r0 * RK, 0, Math.PI * 2); rg.stroke(); }
      rg.beginPath(); rg.moveTo(512 - 141 * RK, 512); rg.lineTo(512 + 141 * RK, 512); rg.moveTo(512, 512 - 141 * RK); rg.lineTo(512, 512 + 141 * RK); rg.stroke();
      { const lb = rg.createRadialGradient(512, 512, (WR - 4) * RK, 512, 512, WCUT * RK); lb.addColorStop(0, 'rgba(160,235,255,0)'); lb.addColorStop(0.7, 'rgba(160,235,255,0.22)'); lb.addColorStop(1, 'rgba(160,235,255,0)'); rg.fillStyle = lb; rg.beginPath(); rg.arc(512, 512, WCUT * RK, 0, Math.PI * 2); rg.fill(); }
      const rt = ctex(rc); rt.anisotropy = maxAniso;
      const ret = new Mesh(dishBand(0, WCUT, 0.12, WCUT, 3), new MeshBasicMaterial({ map: rt, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.7, 0.7, 0.7), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); ret.renderOrder = 8; scene.add(ret);
      CAPB.info.dip = { DR0, maxDepth: +Math.max(...Array.from(DP.F)).toFixed(2) };
      inv('hole', WC[0], WC[1], 'window dip (open)');
      }
    }

    // ======== THE UPPER FLIPPER's MOUNT (4) on the left wall: the physics' slope (CP.mount), a teal moulding; THE STOWAGE LANE (5):
    // its guide down the left padding (CP.lane, 3 either side), chrome posts at its ends (the physics' posts) ========
    fpr2(MT.teal, MT.tealLt, [[36, F5(466)], [CP.mount[0][0], F5(CP.mount[0][1])], [CP.mount[1][0], F5(CP.mount[1][1])], [CP.mount[2][0], F5(CP.mount[2][1])], [36, F5(542)]], 0, 20, 2.6);
    castShadow((c) => { c.beginPath(); c.moveTo(36, F5(466)); c.lineTo(64, F5(501)); c.lineTo(36, F5(542)); c.closePath(); c.fill(); }, 20, 0.45, null, F5(500));
    inv('guide', 50, F5(501), 'upper flipper mount');
    {
      const L = CP.lane, a = F5(L.y0), b = F5(L.y1);
      fpr2(MT.tealDk, MT.tealLt, [[L.x - 3, a], [L.x + 3, a], [L.x + 3, b], [L.x - 3, b]], 0, 26, 1.8);
      tube(M.chrome, [[L.x, a + 5, 26.3], [L.x, b - 5, 26.3]], 1.2, 8);
      // (pass 5: not its top post where the docking chute's web takes it in: the web's round end, the physics' bolster's, covers it)
      for (const y of [a, b]) { if (y === a && SIM.CAP.bolsterUp && CP.dramp && CP.dramp.land) continue; const g = new GB(); prism(g, starPoly(L.x, y, 4.2, 2.8), 0, 32, { smooth: false }); lput(M.chrome, g.geo()); lput(M.rubberRed, placed(flat(new TorusGeometry(3.2, 2.2, 10, 24)), L.x, y, 12)); acorn(L.x, y, 32, 3.8); inv('post', L.x, y, 'stowage lane post'); }
      castShadow((c) => c.fillRect(L.x - 3, a, 6, b - a), 26, 0.45, null, F5(400));
      inv('guide', L.x, F5(394), 'stowage lane guide');
    }
    // ======== THE CANISTER's ALCOVE (13): its two lips angled in from the wall (the physics' funnel, CP.alcove, 3 either side), teal
    // mouldings with a chrome rail on top (the canister on the wall over it, and its cup: the saucers) ========
    for (const [a0, b0] of CP.alcove) {
      const a = P5(a0), b = P5(b0); fpr2(MT.tealDk, MT.teal, thick([a[0] - 3, a[1]], b, 3), 0, 28, 1.8);
      tube(M.chrome, [[a[0] + 2, a[1] + (b[1] - a[1]) * 2 / (b[0] - a[0]), 28.4], [b[0], b[1], 28.4]], 1.1, 8);
      castShadow((c) => { c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }, 28, 0.45, null, b[1]);
      inv('guide', b[0], b[1], 'alcove lip');
    }

    // ======== THE LIFE SUPPORT BAY (6, floor 1): its block from the floor (its face 2 out from the physics' face), its deck a teal
    // moulding, CAPB.paintDeck with the shadows of what stands on it ========
    const FACE = SIM.CAP.bay.map(P5), LF = laterals(FACE, false);
    const fn = (i) => { let nx = LF[i][2], ny = LF[i][3]; const p = FACE[i]; if (inPoly(FACE, p[0] + nx * 3, p[1] + ny * 3)) { nx = -nx; ny = -ny; } return [nx, ny]; };
    const faceOut = FACE.map((p, i) => { const [nx, ny] = fn(i); return [p[0] + nx * 2, p[1] + ny * 2]; });
    const onDeck = (x, y) => inPoly(FACE, x, y);
    CAPB.onDeck = onDeck;
    pr(MT.teal, faceOut.concat([[564, F5(552)], [564, F5(276)]]), 0, DK - 3, { top: false });
    CAPB.deckMat = std({ color: 0xFFFFFF, roughness: 0.4, metalness: 0.3 });
    { const g = new GB(), sg = new GB(); prism(g, faceOut.concat([[564, faceOut[faceOut.length - 1][1]], [564, faceOut[0][1]]]), DK - 3, DK, { uvBox: [400, y5 + 260, 200, 310], sideGB: sg }); scene.add(new Mesh(g.geo(), CAPB.deckMat)); lput(MT.tealDk, sg.geo()); }
    inv('guide', 500, F5(420), 'life support bay');
    // its face: teal panels, a light band along each one's top and a shadowed seam at its edge (value, not line), rivets; a kick plate
    // along its foot, a yellow lip along its top
    {
      const pc = cv(256, 512), g = pc.getContext('2d');
      const bg = g.createLinearGradient(0, 0, 0, 512); bg.addColorStop(0, '#4E9AA2'); bg.addColorStop(0.12, '#2D6C74'); bg.addColorStop(0.7, '#225860'); bg.addColorStop(1, '#143A40'); g.fillStyle = bg; g.fillRect(0, 0, 256, 512);
      const sl = g.createLinearGradient(0, 0, 20, 0); sl.addColorStop(0, 'rgba(4,14,16,0.85)'); sl.addColorStop(0.3, 'rgba(4,14,16,0.5)'); sl.addColorStop(0.45, 'rgba(160,225,225,0.2)'); sl.addColorStop(1, 'rgba(160,225,225,0)'); g.fillStyle = sl; g.fillRect(0, 0, 20, 512);
      for (const [u, v] of [[34, 40], [222, 40], [34, 470], [222, 470]]) { const rg = g.createRadialGradient(u - 3, v - 3, 1, u, v, 10); rg.addColorStop(0, '#B8D8D8'); rg.addColorStop(0.55, '#3F7880'); rg.addColorStop(1, 'rgba(8,20,22,0)'); g.fillStyle = rg; g.beginPath(); g.arc(u, v, 10, 0, Math.PI * 2); g.fill(); }
      const ft = ctex(pc); ft.wrapS = RepeatWrapping; ft.anisotropy = maxAniso;
      const fg = new GB(); let acc = 0;
      for (let i = 0; i < faceOut.length; i++) {
        if (i) acc += Math.hypot(faceOut[i][0] - faceOut[i - 1][0], faceOut[i][1] - faceOut[i - 1][1]);
        const [nx, ny] = fn(i), px = faceOut[i][0] + nx * 0.15, py = faceOut[i][1] + ny * 0.15;
        fg.v(WX(px), DK - 4, WZ(py), nx, 0, ny, acc / 30, 1); fg.v(WX(px), 0, WZ(py), nx, 0, ny, acc / 30, 0);
        if (i) fg.quad(2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i);
      }
      lput(std({ map: ft, roughness: 0.44, metalness: 0.4 }), fg.geo());
      const off = (d) => faceOut.map((p, i) => { const [nx, ny] = fn(i); return [p[0] - nx * d, p[1] - ny * d]; });
      sweep(MT.steelDk, off(0.7), () => boxProf(0.8, 0, 3.2));
      tube(MT.yellow, off(0.4).map((p) => [p[0], p[1], DK - 2.2]), 2.2, 10);
      castShadow((c) => { c.beginPath(); faceOut.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.lineTo(564, faceOut[faceOut.length - 1][1]); c.lineTo(564, faceOut[0][1]); c.closePath(); c.fill(); }, DK, 0.55, null, F5(420));
      inv('guide', 420, F5(430), 'bay face');
    }

    // ======== THE CREW COUCH (7, 2026-12-05, the design pass's round 2; until then a clear plastic ramp), the start shot: the life
    // support ramp is an astronaut's couch, off the left flipper up onto the bay's deck to the checklist. Its faces are the
    // physics' own (SIM.LIFE.inW, bw, outW, dish): a dished cream seat the ball rides, rolled cream bolsters either side (low and
    // narrow at the hips by the mouth, high and wide at the shoulders by the bay), buttoned on top; a teal moulded shell round
    // them, standing on the floor from the mouth's two round noses (the physics' posts) to the bay's face; padded head cushions
    // on the bolsters' top ends; a red X harness over the seat to a chrome buckle 2R + 6 over it, the ball passing under ========
    // the capsule's leather (2026-12-06: the suit's orange, was a cream 0xE6D8B8): the couch, the chute's rolled edges, the bolsters
    const LEATHER = rimShade(new MeshPhysicalMaterial({ color: 0xD8641C, roughness: 0.72, sheen: 0.8, sheenRoughness: 0.45, sheenColor: new Color(0xFFB27A) }), 0.45);
    const crewCouch = (r, sFace) => {
      const pts = rp(r, 1.5, 0, r.L), n = pts.length, plan = pts.map((p) => [p[0], p[1]]), Lr = laterals(plan, false);
      // where the ball can be: its centre on the path (on the table before the mouth), up to latMax across it (LIFE.lat's widest),
      // lifted up the dish there. The seat's floor is the highest no place of the ball reaches into (a floor at the path less its
      // sag, the clear ramp's, stood up to 0.66 into the ball where the slope eased); what passes over it clears its top
      const RL = CP.life, sst = (a, b, x) => ss(a, b, x);
      const latMax = (sv) => sv < 0 ? 0 : r.room(sv) * (1 - sst(0, r.lowIn, sv));
      const RS = []; for (let sv = -R; sv <= r.L + 1e-6; sv += 0.5) { const q = SIM.railPos(r, Math.max(0, sv)), e = Math.min(0, sv), m = latMax(sv), c = sv < 0 ? 0 : r.dish(sv) / (r.inW(sv) * r.inW(sv));
        RS.push([q[0] + r.t0[0] * e, q[1] + r.t0[1] * e, q[2], m, c * m * m + R * (Math.sqrt(1 + 4 * c * c * m * m) - 1)]); }
      const nrm0 = [r.t0[1], -r.t0[0]], dSeg = (x, y, q) => { const dx = x - q[0], dy = y - q[1], a = dx * nrm0[0] + dy * nrm0[1], b = dx * r.t0[0] + dy * r.t0[1], ac = Math.max(0, Math.abs(a) - q[3]); return Math.hypot(ac, b); };
      const zEnv = (x, y) => { let z = 1e9; for (const q of RS) { const d = Math.hypot(x - q[0], y - q[1]); if (d < R) z = Math.min(z, q[2] + R - Math.sqrt(R * R - d * d)); } return z; };
      const ballTop = (x, y) => { let z = -1e9; for (const q of RS) { const d = dSeg(x, y, q); if (d < R) z = Math.max(z, q[2] + q[4] + R + Math.sqrt(R * R - d * d)); } return z; };
      const sg = pts.map((p, i) => sagOf(pts, i)), ZF = pts.map((p, i) => Math.min(p[2] - sg[i], zEnv(p[0], p[1]) - 0.1)), zf = (i) => ZF[i], S = (i) => pts[i][3];
      // (and across: every place of the ball, its centre where the physics puts it (LIFE.lat's widest, up the dish), on the table
      // before the mouth as far across as the noses let it; under(x, y, sv) the lowest of their undersides over (x, y). The seat's
      // top is never over it: where the seat climbs and its dish deepens, a ball off the middle met the seat ahead of it)
      const BSK = []; for (let sv = -R; sv <= r.L + 1e-6; sv += 0.5) { const q = SIM.railPos(r, Math.max(0, sv)), e = Math.min(0, sv), m = sv < 0 ? 23 : latMax(sv), c = sv < 0 ? 0 : r.dish(sv) / (r.inW(sv) * r.inW(sv)), nd = Math.max(0, Math.ceil(2 * m)), row = [];
        for (let k = 0; k <= nd; k++) { const d = nd ? -m + 2 * m * k / nd : 0; row.push([q[0] + r.t0[0] * e + nrm0[0] * d, q[1] + r.t0[1] * e + nrm0[1] * d, (sv < 0 ? 0 : q[2]) + c * d * d + R * (Math.sqrt(1 + 4 * c * c * d * d) - 1) + R]); }
        BSK.push(row); }
      const under = (x, y, sv) => { let z = 1e9; const k0 = Math.max(0, Math.floor((sv - 0.25 * R) / 0.5)), k1 = Math.min(BSK.length - 1, Math.ceil((sv + 2.25 * R + 2) / 0.5));      // (a path length either side: up the slope it is longer than the plan's)
        for (let k = k0; k <= k1; k++) for (const q of BSK[k]) { const d2 = (x - q[0]) * (x - q[0]) + (y - q[1]) * (y - q[1]); if (d2 < R * R) z = Math.min(z, q[2] - Math.sqrt(R * R - d2)); } return z; };
      const wi = (i) => r.inW(S(i)), bw = (i) => r.bw(S(i)), bh = (i) => R + 2 + 9 * ss(0.3, 0.9, S(i) / sFace);
      const iOf = (sv) => clamp(Math.round(sv / 1.5), 0, n - 1), side = (i, l) => [plan[i][0] + Lr[i][0] * l, plan[i][1] + Lr[i][1] * l];
      // the seat: the physics' dish, from under the floor at the mouth (it rises out of it: the ball's path drawn R over it, a
      // floor at the path less its sag) to the bay's face (on the deck the ball rolls on the deck)
      const dish = (i) => r.dish(S(i)), iSE = iOf(sFace + 1);
      // (each station's dish as deep as the physics' where every place of the ball clears it, shallower where one would not: a dish
      // cut down only under the ball stood in steps, and their walls showed black)
      const SEAT = plan.slice(0, iSE + 1).map((pp, i) => { const w = wi(i), U = []; for (let k = 0; k <= 32; k++) { const l = (w + 1) * (1 - 2 * k / 32), q = side(i, l); U.push([l, under(q[0], q[1], S(i)) - 0.25]); }
        let z = Math.min(zf(i), ...U.map((u) => u[1])), d = dish(i); for (const [l, u] of U) { const f = (l / w) * (l / w); if (f > 1e-6) d = Math.min(d, Math.max(0, (u - z) / f)); }
        return U.map(([l]) => [l, z + d * (l / w) * (l / w)]); });
      // (it begins where all of it is 0.35 over the floor: its front edge on the floor. Nearer the mouth it lay a hair over or under
      // the floor's painting, and the two showed through each other in black flecks)
      let iS0 = 0; while (iS0 < iSE && SEAT[iS0].some((q) => q[1] < 0.35)) iS0++;
      CAPB.info.seatFrom = +S(iS0).toFixed(1);
      sweep(LEATHER, plan.slice(iS0, iSE + 1), (j) => { const i = j + iS0, z = zf(i), w = wi(i), out = SEAT[i].slice();
        for (let k = 0; k <= 32; k++) out.push([-(w + 1) * (1 - 2 * k / 32), z - 14]); return out; }, { smooth: true, capStrip: true });      // (14 deep: its normals face away from its middle, and a dished top's edges must face up)
      // the bolsters: to 8 short of the bay's face, their ends rounded over (the last half-width of each shrinks to its middle)
      const iBE = iOf(sFace - 8), endK = (i) => { const rr = bw(i) / 2, e = S(i) - (S(iBE) - rr); return e > 0 ? rr * (1 - Math.sqrt(Math.max(0, 1 - (e / rr) * (e / rr)))) : 0; };
      const SHELL = rimShade(std({ color: 0x1F5A63, roughness: 0.4, metalness: 0.25 }), 0.45);
      for (const sd of [1, -1]) {
        const PB = plan.slice(0, iBE + 1);
        sweep(LEATHER, PB, (i) => { const z = zf(i), a = wi(i), b = a + bw(i), e = endK(i), c = (a + b) / 2, rr = Math.max(0.4, (b - a) / 2 - e), top = z + bh(i) - e, out = [[sd * (c - rr), z - 4]];
          for (let k = 0; k <= 10; k++) { const t = Math.PI - k / 10 * Math.PI; out.push([sd * (c + Math.cos(t) * rr), top + Math.sin(t) * rr]); } out.push([sd * (c + rr), z - 4]); return out; }, { smooth: true });
        // the shell: from under the floor up round the bolster's foot to a rolled lip; on to the bay's face (where this side's
        // middle crosses it), its lip let down into the deck there
        let iE = n - 1; for (let i = iBE; i < n; i++) { if (onDeck(...side(i, sd * (wi(i) + bw(i) + 1.5)))) { iE = i; break; } }
        const lipK = (i) => { const e = S(i) - (S(iE) - 8); return e > 0 ? 9 * ss(0, 8, e) : 0; };
        sweep(SHELL, plan.slice(0, iE + 1), (i) => { const z = zf(i), b = wi(i) + bw(i), o = b + 3, lip = z + 2.5 - lipK(i), yb = Math.min(-6, z - 7), out = [[sd * (b - 1), yb], [sd * (b - 1), lip]];
          for (let k = 1; k < 8; k++) { const t = Math.PI - k / 8 * Math.PI; out.push([sd * (b + 1 + Math.cos(t) * 2), lip + Math.sin(t) * 2]); } out.push([sd * o, lip]); out.push([sd * o, yb]); return out; }, { smooth: true });
        // the nose at the mouth (the physics' post, CP.life.nose): the bolster's round front end on the shell's
        const g = r.gate[sd > 0 ? 0 : 1], NR = CP.life.nose, nt = zf(0) + bh(0) + bw(0) / 2 - NR, base = zf(0) + 2.5;
        bake(SHELL, new CylinderGeometry(NR, NR, base + 1, 28), g[0], g[1], (base - 1) / 2);
        bake(LEATHER, new CylinderGeometry(NR, NR, nt - base, 28), g[0], g[1], (nt + base) / 2);
        bake(LEATHER, new SphereGeometry(NR, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2), g[0], g[1], nt);
        inv('post', g[0], g[1], 'crew couch nose');
      }
      // tufting: buttons along the bolsters' tops, and on the seat where the ball passes clear of them (near the bolsters from
      // 24 on, between from 60 on, where the ball is in the middle)
      const BTN = std({ color: 0x9C8A66, roughness: 0.5 });
      for (let i = iOf(6), k = 0; i < iBE - 4; i += 6, k++) { const z = zf(i);
        for (const sd of [1, -1]) bake(BTN, new SphereGeometry(1.4, 10, 6), ...side(i, sd * (wi(i) + bw(i) / 2)), z + bh(i) + bw(i) / 2 - endK(i) - 0.4);
        // (a button only where it clears every place of the ball by 0.1)
        if (S(i) >= 24 && S(i) <= sFace - 10) for (const l of (k % 2 && S(i) >= 60 ? [-0.5, 0.5] : [-0.95, 0.95])) { const q = side(i, l * wi(i)), h = Math.min(z + dish(i) * l * l, under(q[0], q[1], S(i)) - 0.1) + 0.3;
          let ok = true; for (let a = 0; a < 8 && ok; a++) { const qa = [q[0] + Math.cos(a * Math.PI / 4) * 1.2, q[1] + Math.sin(a * Math.PI / 4) * 1.2]; if (under(qa[0], qa[1], S(i)) < h + 0.1) ok = false; } if (under(q[0], q[1], S(i)) < h + 1.3) ok = false;
          if (ok) bake(BTN, new SphereGeometry(1.2, 10, 6), q[0], q[1], h); }
      }
      // the head cushions: on the bolsters' top ends, the ball passing between them
      for (const sd of [1, -1]) { const i = iOf(S(iBE) - 14), c = wi(i) + bw(i) / 2, q = side(i, sd * c), t = [plan[i + 1][0] - plan[i - 1][0], plan[i + 1][1] - plan[i - 1][1]];
        const hc = new Mesh(new RoundedBoxGeometry(22, 12, bw(i), 4, 4.5), LEATHER); hc.position.set(WX(q[0]), zf(i) + bh(i) + bw(i) / 2 - 3 + 6, WZ(q[1])); hc.rotation.set(0, Math.atan2(-t[1], t[0]), 0); scene.add(hc); }
      // the harness: two red straps from each bolster crossing over the seat to a round chrome buckle, 2R + 6 over the seat
      // (2R + 6 over the seat under it, and higher if it must be: a ball further up the slope stands higher, so the buckle and
      // every strap clear the top of every place of the ball by 1.5)
      { const iB = iOf(60), B = [plan[iB][0], plan[iB][1], zf(iB) + 2 * R + 6 + 2], ends = [[46, 1], [46, -1], [74, 1], [74, -1]];
        const strapOf = (sv, sd) => { const ia = iOf(sv), A = [...side(ia, sd * (wi(ia) + bw(ia) / 2)), zf(ia) + bh(ia) + bw(ia) / 2];
          return Array.from({ length: 13 }, (_, j) => { const t = j / 12; return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * Math.sin(t * Math.PI / 2)]; }); };
        const clears = () => { for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; for (const rr of [0, 2.6, 5.5]) if (B[2] - 0.7 < ballTop(B[0] + Math.cos(a) * rr, B[1] + Math.sin(a) * rr) + 1.5) return false; }
          for (const [sv, sd] of ends) { const Q = strapOf(sv, sd); for (let j = 1; j < Q.length; j++) { const dx = Q[j][0] - Q[j - 1][0], dy = Q[j][1] - Q[j - 1][1], l = Math.hypot(dx, dy) || 1;
            for (const o of [-2.6, 0, 2.6]) if (Q[j][2] - 0.5 < ballTop(Q[j][0] - dy / l * o, Q[j][1] + dx / l * o) + 1.5) return false; } } return true; };
        let lifted = 0; while (!clears() && lifted < 30) { B[2] += 0.5; lifted += 0.5; }
        for (const [sv, sd] of ends) { const Q = strapOf(sv, sd); sweep(MT.strap, Q.map((q) => [q[0], q[1]]), (j) => pillProf(2.6, Q[j][2] - 0.5, Q[j][2] + 0.5), { smooth: true }); }
        const bk = new Mesh(new TorusGeometry(4.2, 1.3, 12, 32), M.chrome); bk.rotation.x = Math.PI / 2; bk.position.set(WX(B[0]), B[2] + 0.6, WZ(B[1])); scene.add(bk);
        bake(M.chrome, new CylinderGeometry(2.6, 2.6, 1.4, 20), B[0], B[1], B[2] + 0.6);
        CAPB.info.couch = { buckle: [+B[0].toFixed(1), +(B[1] - y5).toFixed(1), +B[2].toFixed(1)], buckleOverSeat: +(B[2] - zf(iB)).toFixed(1), lifted, bolsterEnd: +S(iBE).toFixed(1) }; }
      for (let i = 1; i < n; i++) { const a = pts[i - 1], b = pts[i]; if (!onDeck(b[0], b[1])) shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + 8, 2 * r.outW(S(i)), 0.18]); }
    };
    const LIFE = SIM.LIFE;
    let sFace = LIFE.L; for (let sv = 0; sv <= LIFE.L; sv += 0.5) { const p = SIM.railPos(LIFE, sv); if (onDeck(p[0], p[1])) { sFace = sv; break; } }
    yield 0.765;
    crewCouch(LIFE, sFace);
    CAPB.info.life = { sFace: +sFace.toFixed(1), L: +LIFE.L.toFixed(1) };
    inv('guide', 440, F5(560), 'life support ramp');

    // ======== MODEL B (pass 3, 2026-12-06): THE DOCKING RAMP (SIM.DOCKR, CP.dramp), off the right flipper up over the upper
    // flipper's corner into the left orbit. Moulded in the couch's materials: a teal SHELL, two walls and a bed the ball rolls on
    // (the physics' path, its sag taken off); cream padded BOLSTERS rolled along the walls' tops, a chrome bead under them; its
    // mouth flared out (the physics' flare walls, DOCKR.outW) to two round cream-capped NOSES (the physics' posts). Its walls run
    // down into the floor where the physics walls them (to lowIn, closed across there); after that it is a bridge, its underside
    // over a ball on the floor. Its end a lip rolled down over the orbit's channel. It rests on the stowage lane's lower post (a
    // chrome collar) and hangs from the left wall on a chrome arm. ========
    if (SIM.DOCKR) {
      const r = SIM.DOCKR, D = CP.dramp, SHELL = rimShade(std({ color: 0x1F5A63, roughness: 0.4, metalness: 0.25 }), 0.45);
      const pts = rp(r, 1.5, 0, r.L), n = pts.length, plan = pts.map((p) => [p[0], p[1]]), Lr = laterals(plan, false), S = (i) => pts[i][3];
      const inW = (sv) => 17 + (D.half - D.nose - 17) * (1 - ss(0, r.skirtIn, sv)), outF = (sv) => r.outW(sv) + 2, RR = 3.5, BH = 16;
      // (the bed under the riding ball: the path less its sag, and never over the roll envelope (rollEnv): where the climb eases
      // onto the level its sag fell away in 3 and the bed rose ahead of the ball into it, 1.55 deep (tools bt-rides5))
      const envD = rollEnv(r), sgg = pts.map((p, i) => sagOf(pts, i)), ZF = pts.map((p, i) => Math.max(0, Math.min(p[2] - sgg[i], rollTop(envD, p, Lr[i], inW(p[3]), 0) - 0.3))), zf = (i) => ZF[i];
      // (the underside: in the floor along the walled stretch; from lowIn a bridge 6 under the bed, eased up off the floor across
      // the closing face over 6, where a ball on the floor cannot reach: its centre stays 17 back)
      // (over 1.5, one station: eased over 6, a ball beside the ramp just past its walls' ends met the rising foot, 1.4 deep,
      // 307 frames in 12 masher games, tools bt-bots6; the ends of the physics' walls (their round caps, the across wall) keep
      // a ball's centre 12-17 back, so by 1.5 the underside is over any ball there)
      // (pass 5: a chute that lands (CP.dramp.land) is walled into the floor on its low end too, from lowOut, where the physics
      // walls it and closes it across, to its end)
      const LO = D.land ? r.lowOut : r.L + 99;
      const und = (i) => { const sv = S(i); return sv < r.lowIn || sv > LO ? -2 : -2 + (zf(i) - 4) * ss(r.lowIn, r.lowIn + 1.5, sv) * (1 - ss(LO - 1.5, LO, sv)); };
      const rim = (i) => zf(i) + BH;
      const arc = (cx, cy, rr, a0, a1, k) => Array.from({ length: k + 1 }, (_, j) => { const a = a0 + (a1 - a0) * j / k; return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]; });
      // the bed: from where it stands 0.35 over the floor (before that the ball rolls on the floor between the flare's walls)
      let iS0 = 0; while (iS0 < n - 1 && zf(iS0) < 0.35) iS0++;
      // (and, landing, to where it is 0.35 over the floor again: past that the ball rolls on the floor between its walls)
      let iS1 = n - 1; if (D.land) while (iS1 > iS0 && zf(iS1) < 0.35) iS1--;
      sweep(SHELL, plan.slice(iS0, iS1 + 1), (j) => { const i = j + iS0, w = inW(S(i)) + 0.5, z = zf(i), b = Math.min(und(i), z - 3); return [[w, z], [-w, z], [-w, b], [w, b]]; }, { smooth: true });
      // the two walls, their outer foot rounded where it shows (the bridge); the bolsters' rolls on their tops, a chrome bead under
      yield 0.788;
      for (const sd of [1, -1]) {
        // (the walls' tops 0.6 under the rolls' feet: where a roll's sides met the wall's faces in one plane they fought, in teeth)
        sweep(SHELL, plan, (i) => { const sv = S(i), wI = inW(sv), wO = outF(sv), b = und(i), t = rim(i) - 0.6, rb = Math.min(3, Math.max(0.01, (t - b) / 3));
          const out = [[sd * wI, b], [sd * wI, t], [sd * wO, t]]; for (const q of arc(wO - rb, b + rb, rb, 0, -Math.PI / 2, 4)) out.push([sd * q[0], q[1]]); return out; }, { smooth: true });
        // (pass 5: landing, the roll on the side the channel's wall does not carry on ends RR short of the chute's end, its round end
        // there, so the ball ends at the chute's end line: a full ball AT the end stood 3.5 past it, 1.1 into a ball coming down the
        // orbit past the chute's end (the physics' end post keeps it 17 off), tools bt-bots7)
        const iR = (() => { let k = n - 1; if (D.land && SIM.CAP.bolsterUp && sd !== (Lr[n - 1][0] > 0 ? 1 : -1)) while (k > 0 && S(k) > r.L - RR) k--; return k; })();
        sweep(LEATHER, plan.slice(0, iR + 1), (i) => { const sv = S(i), c = (inW(sv) + outF(sv)) / 2, t = rim(i), out = [[sd * (c - RR), t - 0.6]];
          for (const q of arc(c, t, RR, Math.PI, 0, 10)) out.push([sd * q[0], q[1]]); out.push([sd * (c + RR), t - 0.6]); return out; }, { smooth: true });
        // brass buttons along the rolls' tops, as on the left orbit's bolster it runs into
        { const brass = std({ color: 0xB08A3A, metalness: 0.8, roughness: 0.3 }); for (let i = 8; i < n - 4; i += 9) { const c = sd * (inW(S(i)) + outF(S(i))) / 2; bake(brass, new SphereGeometry(1.4, 10, 6), plan[i][0] + Lr[i][0] * c, plan[i][1] + Lr[i][1] * c, rim(i) + RR - 0.2); } }
        // (the bead only along the bridge: on the walled stretch a ball on the floor meets the wall's face, and the bead would stand 1
        // proud of it)
        tube(M.chrome, plan.map((p, i) => [p, i]).filter(([p, i]) => S(i) >= r.lowIn + 4 && S(i) <= LO - 4).map(([p, i]) => { const o = sd * (outF(S(i)) + 0.3), t = rim(i) - 1.6; return [p[0] + Lr[i][0] * o, p[1] + Lr[i][1] * o, t]; }), 0.8, 8);
        // the bolster's round ends: at the nose it runs into the nose's cap; at the lip a cream ball closes it
        { const i = iR, c = sd * (inW(S(i)) + outF(S(i))) / 2; bake(LEATHER, new SphereGeometry(RR, 16, 10), plan[i][0] + Lr[i][0] * c, plan[i][1] + Lr[i][1] * c, rim(i)); }
        // the nose (the physics' post, CP.dramp.nose): a teal column, its cream cap the bolster's front end
        const g = r.gate[sd > 0 ? 0 : 1], NR = D.nose, top = rim(0);
        bake(SHELL, new CylinderGeometry(NR, NR, top + 2, 28), g[0], g[1], (top - 2) / 2);
        bake(LEATHER, new SphereGeometry(NR, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), g[0], g[1], top);
        inv('post', g[0], g[1], 'docking ramp nose');
        yield sd > 0 ? 0.804 : 0.819;
      }
      // the lip at its end: the bed's edge rolled down, under the ball's path where it leaves
      if (!D.land) { const i = n - 1, z = zf(i), w = inW(S(i)) + 0.5, t1 = r.t1, roll = new Mesh(new CylinderGeometry(2.5, 2.5, 2 * w, 20), SHELL);
        roll.rotation.set(0, 0, Math.PI / 2); roll.rotation.y = Math.atan2(-t1[1], t1[0]) + Math.PI / 2; roll.position.set(WX(plan[i][0] + t1[0] * 0.5), z - 2.5, WZ(plan[i][1] + t1[1] * 0.5)); roll.updateMatrix();
        lput(SHELL, roll.geometry.clone().applyMatrix4(roll.matrix)); }
      // what holds it up: the stowage lane's lower post under it (a chrome collar from the post's acorn up into the underside), and
      // a chrome arm from the left wall to its outer face near the end, over a ball in the orbit's channel
      { const L = CP.lane, px = L.x, py = F5(L.y1); let bi = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = Math.hypot(plan[i][0] - px, plan[i][1] - py); if (d < bd) { bd = d; bi = i; } }
        const lat = (px - plan[bi][0]) * Lr[bi][2] + (py - plan[bi][1]) * Lr[bi][3];
        if (Math.abs(lat) < outF(S(bi)) - 2) { const u = und(bi), h0 = 30; bake(M.chrome, new CylinderGeometry(3, 3.4, u - h0, 20), px, py, (u + h0) / 2); bake(M.chrome, new CylinderGeometry(5, 5, 1.4, 24), px, py, u - 0.7); CAPB.info.drampPost = { lat: +lat.toFixed(1), under: +u.toFixed(1) }; } }
      if (!D.land) { let ai = n - 1; for (let i = n - 1; i >= 0; i--) if (plan[i][1] - y5 >= 340) { ai = i; break; }
        const sd = Lr[ai][2] < 0 ? 1 : -1, o = sd * outF(S(ai)), q = [plan[ai][0] + Lr[ai][0] * o, plan[ai][1] + Lr[ai][1] * o], h = und(ai) + 3.2;
        tube(M.chrome, [[38, q[1], h], [q[0], q[1], h]], 1.8, 10); bake(SHELL, new RoundedBoxGeometry(3, 12, 16, 3, 1.2), 39.5, q[1], h); CAPB.info.drampArm = { y: +(q[1] - y5).toFixed(1), h: +h.toFixed(1) }; }
      // (pass 5) A CHUTE THAT LANDS IS ONE PIECE WITH THE LEFT ORBIT. It stands on its own wall: the orbit channel's inner
      // wall (SIM.CAP.bolster, CP.top.low, the physics' bolster, bw either side) is the chute's left side come down to the floor,
      // a teal web under its outer edge from the stowage guide's top post (which it takes in: the physics' round end, bw, covers
      // the post) up to where its walls come down; its face toward the orbit lane bw out to 15 up (where a ball meets it) and
      // curved in from there to the chute's outer face. And past the landing its right wall runs on, the same moulding (teal,
      // the cream roll on top, brass buttons), as the channel's other wall (SIM.CAP.bolsterUp, CP.top.up) round the top to the
      // D O C K lanes: one wall from the right flipper to the lanes.
      yield 0.819;
      if (D.land && SIM.CAP.bolsterUp) {
        const T = CP.top, bw = T.bw, near = (p) => { let bi = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = (plan[i][0] - p[0]) ** 2 + (plan[i][1] - p[1]) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; };
        const rs = (P, st) => { const out = [P[0]]; for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], m = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / st)); for (let j = 1; j <= m; j++) out.push([a[0] + (b[0] - a[0]) * j / m, a[1] + (b[1] - a[1]) * j / m]); } return out; };
        const web = rs(SIM.CAP.bolster.map(P5), 2), LW = laterals(web, false);
        const webTop = web.map((p) => { const i = near(p), c = (plan[i][0] - p[0]) * LW[0][0] + (plan[i][1] - p[1]) * LW[0][1], o = outF(S(i)), u = und(i);
          const edge = Math.max(-bw, Math.min(bw - 2, Math.abs(c) - o + 0.5));
          // (its face toward the chute never inside the chute's channel: where the chute's walls come down to the floor, at its inner face)
          return { i, sd: c >= 0 ? 1 : -1, edge, face: Math.max(edge + 1, Math.min(bw, Math.abs(c) - inW(S(i)) - 0.5)), top: u > 0 ? u + 1 : rim(i) - 2 }; });
        // (in the chute's side's terms, u = sd x lateral: the chute at +u; its face toward the chute straight up at +bw; the lane's
        // face at -bw to 15, then a rounded shoulder in and up to the chute's outer face, edge)
        const flare = (q) => { const out = [[q.face, 0], [q.face, q.top], [q.edge, q.top]];
          for (let k = 1; k <= 8; k++) { const a = k / 8 * Math.PI / 2; out.push([q.edge + (-bw - q.edge) * Math.sin(a), 15 + (q.top - 15) * Math.cos(a)]); }
          out.push([-bw, 0]); return out.map(([u, z]) => [q.sd * u, z]); };
        sweep(SHELL, web, (j) => flare(webTop[j]), { smooth: true });
        // its round end at the stowage guide's top post (a lathe of the same face)
        { const q = webTop[0], prof = [[0, 0], [bw, 0], [bw, 15]]; for (let k = 1; k <= 8; k++) { const a = k / 8 * Math.PI / 2; prof.push([bw - (bw - 3.5) * (1 - Math.cos(a)), 15 + (q.top - 15) * Math.sin(a)]); } prof.push([0, q.top]);
          const g = new LatheGeometry(prof.map(([x, z]) => new Vector2(x, z)), 28); bake(SHELL, g, web[0][0], web[0][1], 0); }
        CAPB.webPost = [CP.lane.x, F5(CP.lane.y0)];
        castShadow((c) => { c.lineWidth = 2 * bw; c.lineCap = 'round'; c.beginPath(); web.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, 15, 0.35, null, web[0][1]);
        // the channel's other wall: from the chute's right wall's end (its roll's line) on round the top
        const e = n - 1, sdR = Lr[e][0] > 0 ? 1 : -1, cR = sdR * (inW(S(e)) + outF(S(e))) / 2, W0 = [plan[e][0] + Lr[e][0] * cR, plan[e][1] + Lr[e][1] * cR];
        // (pass 6: CP.top.uw, the wall the chute's own thickness, on from the chute's right wall's roll line (its first
        // point IS W0); its end B's bolster's end, a post bw round on CP.top.end)
        const UPP = SIM.CAP.bolsterUp.map(P5), up = rs((Math.hypot(W0[0] - UPP[0][0], W0[1] - UPP[0][1]) < 0.5 ? [] : [W0]).concat(UPP), 2), LU = laterals(up, false), H = rim(e), L0 = Math.hypot(UPP[0][0] - W0[0], UPP[0][1] - W0[1]);
        // (its body bw either side; from the chute's wall, 7 thick, it widens over its first 12 to the physics' 2 bw)
        const w0 = (outF(S(e)) - inW(S(e))) / 2; let acc = 0; const half = up.map((p, k) => { if (k) acc += Math.hypot(p[0] - up[k - 1][0], p[1] - up[k - 1][1]); return T.uw ? T.uw : w0 + (bw - w0) * ss(0, 12, acc); });
        sweep(SHELL, up, (k) => { const hw = half[k], t = H - 0.6, rb = 2.5, out = [[hw, 0], [hw, t - rb]]; for (const q of arc(hw - rb, t - rb, rb, 0, Math.PI / 2, 4)) out.push(q); for (const q of arc(-hw + rb, t - rb, rb, Math.PI / 2, Math.PI, 4)) out.push(q); out.push([-hw, 0]); return out.reverse(); }, { smooth: true });
        sweep(LEATHER, up, () => { const out = [[RR, H - 0.6]]; for (const q of arc(0, H, RR, 0, Math.PI, 10)) out.push(q); out.push([-RR, H - 0.6]); return out.reverse(); }, { smooth: true });
        { const brass = std({ color: 0xB08A3A, metalness: 0.8, roughness: 0.3 }); for (let k = 14; k < up.length - 2; k += 14) bake(brass, new SphereGeometry(1.4, 10, 6), up[k][0], up[k][1], H + RR - 0.2); }
        { const q = T.uw ? P5(T.end) : up[up.length - 1]; bake(LEATHER, new SphereGeometry(RR, 16, 10), q[0], q[1], H); bake(SHELL, new CylinderGeometry(bw, bw, H - 2.5, 24), q[0], q[1], (H - 2.5) / 2); bake(SHELL, new SphereGeometry(bw, 24, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 2.5 / bw, 1), q[0], q[1], H - 2.5); }
        castShadow((c) => { c.lineWidth = 2 * (T.uw || bw); c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath(); up.forEach(([x, y], k) => (k ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, H, 0.4, null, up[0][1]);
        CAPB.info.landing = { web: [+web[0][1].toFixed(1), +web[web.length - 1][1].toFixed(1)], webTop: [+webTop[0].top.toFixed(1), +webTop[webTop.length - 1].top.toFixed(1)], upFrom: W0.map((v) => +v.toFixed(1)), H: +H.toFixed(1), joinGap: +L0.toFixed(1) };
        inv('guide', 100, F5(300), 'docking chute web'); inv('guide', up[Math.floor(up.length / 2)][0], up[Math.floor(up.length / 2)][1], 'left orbit wall');
      }
      // its shadow on the floor: the bridge (the walled stretch stands on the floor)
      for (let i = 1; i < n; i++) if (S(i) > r.lowIn && S(i - 1) < LO) shadowSeg.push([plan[i - 1][0], plan[i - 1][1], plan[i][0], plan[i][1], (zf(i - 1) + zf(i)) / 2 + 8, 2 * outF(S(i)), 0.2]);
      CAPB.info.dramp = { L: +r.L.toFixed(1), lowIn: +r.lowIn.toFixed(1), bedFrom: +S(iS0).toFixed(1), endZ: +zf(n - 1).toFixed(1) };
      inv('guide', plan[Math.floor(n / 2)][0], plan[Math.floor(n / 2)][1], 'docking ramp');
    }

    // ======== THE CHECKLIST (10) at the ramp's top: a clipboard lying on the deck under and behind the ball (its sheet's five boxes
    // the checklist's ladder, lit as it climbs), its spring clip hinged on the railing's two posts either side of the ramp's way in,
    // over the ball's top: down on it while it holds the ball (the menu), swung up as it lets it go ========
    const CL = SIM.SAUCERS[SIM.CLIP], tl = LIFE.t1, nl = [tl[1], -tl[0]];
    {
      const bc = [CL.x + tl[0] * 26, CL.y + tl[1] * 26], ang = Math.atan2(tl[0], tl[1]);
      bake(MT.board, new RoundedBoxGeometry(42, 0.8, 52, 2, 0.35), bc[0], bc[1], DK - 0.35, ang);      // (2026-12-05: let into the deck, its top 0.05 over it: lying on it, it stood 0.3 into the ball the clip holds)
      const sc = cv(128, 160), sx = sc.getContext('2d'); sx.fillStyle = '#F2ECDD'; sx.fillRect(0, 0, 128, 160);
      sx.fillStyle = '#7A7466'; for (let i = 0; i < 5; i++) sx.fillRect(40, 30 + i * 26, 72, 4);
      const stx = ctex(sc); stx.anisotropy = maxAniso;
      const sh = new Mesh(flat(new PlaneGeometry(36, 45)), std({ map: stx, roughness: 0.7 })); sh.rotation.y = ang; sh.position.set(WX(bc[0]), DK + 0.1, WZ(bc[1])); scene.add(sh);
      bake(M.chrome, new RoundedBoxGeometry(22, 0.8, 4, 2, 0.35), bc[0] + tl[0] * 24, bc[1] + tl[1] * 24, DK + 0.3, ang);
      // the ladder's five boxes, from the clip's end of the sheet up
      CAPB.ladder = [0, 1, 2, 3, 4].map((i) => { const u = -16 + i * 7.4, v = -11; return lamp3(bc[0] - tl[0] * u + nl[0] * v, bc[1] - tl[1] * u + nl[1] * v, DK + 0.15, 2.6, '#FFD27A'); });
      deckSh.push([(c) => { c.save(); c.translate(bc[0], bc[1]); c.rotate(-ang); c.fillRect(-21, -26, 42, 52); c.restore(); }, 1, 0.3]);
      word3('CHECKLIST', bc[0] - nl[0] * 27, bc[1] - nl[1] * 27, DK, 5.2, -Math.atan2(tl[1], tl[0]));
      inv('guide', bc[0], bc[1], 'checklist board');
    }
    // the clip: the railing's gap where the ramp comes in, a post each side taller than the railing, the clip's U frame hinged
    // between them (above any ball on the deck)
    {
      const pf = SIM.railPos(LIFE, sFace), pb = SIM.railPos(LIFE, sFace - 4), tx = pf[0] - pb[0], ty = pf[1] - pb[1], tL = Math.hypot(tx, ty), ux = tx / tL, uy = ty / tL, vx = uy, vy = -ux;
      const HW = LIFE.skirtW + 1.5, HH = DK + 34, p0 = [pf[0] - vx * HW, pf[1] - vy * HW], p1 = [pf[0] + vx * HW, pf[1] + vy * HW];
      for (const p of [p0, p1]) { tube(M.chrome, [[p[0], p[1], DK], [p[0], p[1], HH + 2]], 2.0, 10); acorn(p[0], p[1], HH + 2, 2.6); }
      tube(M.chrome, [[p0[0], p0[1], HH], [p1[0], p1[1], HH]], 1.4, 8);
      // (in the hinge's own frame: x across the ramp, y up, z on toward the ball on the deck; the arm turns on x)
      const hinge = new Group(); hinge.position.set(WX(pf[0]), HH, WZ(pf[1]));
      hinge.quaternion.setFromRotationMatrix(new Matrix4().makeBasis(new Vector3(vx, 0, vy), new Vector3(0, 1, 0), new Vector3(ux, 0, uy))); scene.add(hinge);
      const reach = Math.hypot(CL.x - pf[0], CL.y - pf[1]) + 6, arm = new Group(); hinge.add(arm);
      for (const s of [-1, 1]) arm.add(atPos(new Mesh(new CylinderGeometry(1.3, 1.3, reach, 8).rotateX(Math.PI / 2), M.chrome), s * (HW - 3), 0, reach / 2));
      arm.add(atPos(new Mesh(new CylinderGeometry(2.4, 2.4, 2 * (HW - 3), 12).rotateZ(Math.PI / 2), MT.red), 0, -1, reach));
      for (const s of [-1, 1]) arm.add(atPos(new Mesh(new SphereGeometry(2.4, 10, 8), M.chrome), s * (HW - 3), -1, reach));
      CAPB.clip = { arm, cur: 0 };
      CAPB.info.clip = { hinge: [+pf[0].toFixed(1), +(pf[1] - y5).toFixed(1), HH], reach: +reach.toFixed(1) };
      inv('moving', CL.x, CL.y - 10, 'checklist clip');
    }

    // ======== the railing on the deck along the face (the physics' floor-1 wall, within its 3), open where the life support ramp
    // comes in and where the vent's wire goes out ========
    const VR = SIM.VENTR;
    let sVentOut = VR.L; for (let sv = 0; sv <= VR.L; sv += 0.5) { const p = SIM.railPos(VR, sv); if (!onDeck(p[0], p[1])) { sVentOut = sv; break; } }
    const lifeIn = SIM.railPos(LIFE, sFace), ventOut = SIM.railPos(VR, sVentOut);
    {
      const RH = 15, P = [];
      for (let i = 1; i < FACE.length; i++) { const a = FACE[i - 1], b = FACE[i], L2 = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(L2 / 3));
        for (let j = i === 1 ? 0 : 1; j <= k; j++) { const u = j / k; P.push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); } }
      const Lp = laterals(P, false), rn = P.map(([x, y], i) => { let nx = Lp[i][2], ny = Lp[i][3]; if (!onDeck(x + nx * 4, y + ny * 4)) { nx = -nx; ny = -ny; } return [x + nx * 1.0, y + ny * 1.0]; });
      const gap = (x, y) => Math.hypot(x - lifeIn[0], y - lifeIn[1]) < LIFE.skirtW + 1.5 || Math.hypot(x - ventOut[0], y - ventOut[1]) < 24;
      const runs = []; let cur = null; rn.forEach((p) => { if (gap(p[0], p[1])) { cur = null; return; } if (!cur) { cur = []; runs.push(cur); } cur.push(p); });
      for (const run of runs.filter((r) => r.length > 1)) {
        tube(M.chrome, run.map(([x, y]) => [x, y, DK + RH]), 1.6);
        tube(M.chrome, run.map(([x, y]) => [x, y, DK + RH * 0.5]), 1.0);
        let acc = 1e9; for (let i = 0; i < run.length; i++) { if (i) acc += Math.hypot(run[i][0] - run[i - 1][0], run[i][1] - run[i - 1][1]); if (acc >= 26 || i === run.length - 1 || i === 0) { acc = 0; tube(M.chrome, [[run[i][0], run[i][1], DK], [run[i][0], run[i][1], DK + RH + 1]], 1.4); } }
        deckSh.push([(c) => { c.lineWidth = 3; c.beginPath(); run.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, RH, 0.35]);
      }
      inv('guide', 430, F5(330), 'bay railing');
      word3('LIFE SUPPORT', 512, F5(310), DK, 6.2);
      word3('RADIO', 434, F5(429), DK, 5.4, -Math.PI / 2);
    }

    // ======== THE VENT (17): its funnel in the deck's corner (the hole: with the saucers), and from it THE AIR GRILLE (the design
    // pass's round 2, 2026-12-05; until then a chrome wire): an open teal chute down the right wall on the vent's ride, its
    // walls 17 clear of the ball either side with brass lips on their round tops, a louvred floor of gunmetal slats every 4
    // with warm light under them, teal brackets to the wall. Its floor is the ball's underside, carved: the lowest of the
    // ball over each point of the ride (the ride's slope eases and steepens: a floor at the path's middle stood into it).
    // The hole's chrome ring opens where the chute leaves it (the ball crossed it 1.5 into it), its ends in the walls. The
    // chute ends where its underside is still clear of a ball on the floor under it; the ball leaves its end ========
    {
      const V = SIM.SAUCERS[SIM.VENT5], GW = 17, GT = 3.3, GM = GW + GT / 2, FLR = 2 * R + 0.8;
      bake(MT.steelLt, new CylinderGeometry(V.cap + 4.2, V.cap + 0.4, 2.4, 40, 1, true), V.x, V.y, DK - 1.2);
      // (the ring: open across the chute's mouth, between its walls' middles; its ends domed, inside the walls)
      { const t = VR.t0, ring = [], RR = V.cap + 4.2;
        let a0 = Math.atan2(t[1], t[0]), gap = Math.asin(Math.min(1, (GM - 0.3) / RR));
        for (let k = 0; k <= 96; k++) { const th = a0 + gap + (2 * Math.PI - 2 * gap) * k / 96; ring.push([V.x + Math.cos(th) * RR, V.y + Math.sin(th) * RR, DK + 0.1]); }
        const g = new GB(); tube3(g, ring, 1.1, 8, { dome: true }); lput(M.chrome, g.geo()); }
      // the ride's ball (its centre R over the path) and under it the lowest of its underside over each place along it
      const RS = rp(VR, 0.5, 0, VR.L).map((p) => [p[0], p[1], p[2] + R, p[3]]);
      const env = (x, y) => { let z = 1e9; for (const q of RS) { const d2 = (q[0] - x) ** 2 + (q[1] - y) ** 2; if (d2 < R * R) z = Math.min(z, q[2] - Math.sqrt(R * R - d2)); } return z; };
      const sBed = 16.5, sWall = 19, sLook = sVentOut;      // (the walls from the deck's edge: on the deck beside the hole, a ball rolling to it went 1.1 into them)
      // the chute's stations: where its underside (its bed 2.3 under the ball, the slab 1 under that at least) clears a floor ball
      const ST = []; let sEnd = VR.L;
      for (let sv = sBed; sv <= VR.L; sv += 1.5) { const p = SIM.railPos(VR, sv), e = env(p[0], p[1]), bed = e - 2.3, base = Math.max(bed - 5, FLR);
        if (bed - base < 1) { sEnd = sv; break; } ST.push({ s: sv, x: p[0], y: p[1], hc: p[2] + R, e, bed, base }); }
      const pl = ST.map((q) => [q.x, q.y]), iW = ST.findIndex((q) => q.s >= sWall), STW = ST.slice(iW), plW = pl.slice(iW);
      // its walls: soft-topped, rising from the deck's edge over their first 8 (a fin, no cut end)
      const topOf = (q) => DK + 1.2 + (q.hc + 3.5 - DK - 1.2) * ss(sWall, sWall + 8, q.s);
      const GTEAL = rimShade(std({ color: 0x1F5A63, roughness: 0.4, metalness: 0.25 }), 0.45);
      yield 0.835;
      for (const sd of [1, -1]) sweep(GTEAL, plW, (i) => { const q = STW[i], zt = topOf(q), r = GT / 2, out = [[sd * GW, q.base], [sd * GW, zt]];
        for (let k = 1; k < 8; k++) { const a = k / 8 * Math.PI; out.push([sd * (GM - Math.cos(a) * r), zt + Math.sin(a) * r]); }
        out.push([sd * (GW + GT), zt], [sd * (GW + GT), q.base]); return out; }, { smooth: true });
      // its floor: the slab, the warm light on it, the slats over that
      const plB = pl, STB = ST;
      sweep(GTEAL, plB, (i) => boxProf(GM, STB[i].base, STB[i].bed));
      sweep(std({ color: 0x3A1A05, emissive: new Color('#FF9A3A'), emissiveIntensity: 0.45, roughness: 0.6 }), plB, (i) => boxProf(GW - 0.2, STB[i].bed - 0.1, STB[i].bed + 0.3));
      const SLAT = std({ color: 0x4A5A64, metalness: 0.8, roughness: 0.32 }), sH = 1.1 * Math.sin(0.5) + 0.45 * Math.cos(0.5);
      let nSlat = 0, slatTop = -1e9;
      for (let sv = sLook + 2; sv < sEnd - 1.5; sv += 4) { const p = SIM.railPos(VR, sv), p2 = SIM.railPos(VR, sv + 0.5);
        // (each slat's top 0.35 under the lowest of the ball over its depth, either side of its middle)
        let e = 1e9; for (let k = -1.3; k <= 1.3; k += 0.65) { const pk = SIM.railPos(VR, sv + k); e = Math.min(e, env(pk[0], pk[1])); }
        const zc = e - 0.35 - sH; slatTop = Math.max(slatTop, zc + sH - e);
        bake(SLAT, new BoxGeometry(2 * GW - 1, 0.9, 2.2).rotateX(0.5), p[0], p[1], zc, Math.atan2(-(p2[0] - p[0]), -(p2[1] - p[1]))); nSlat++; }
      // the brass lips on the walls' tops
      const BRASS = std({ color: 0xC9973C, roughness: 0.3, metalness: 0.85 }), LG = laterals(pl, false);
      for (const sd of [1, -1]) tube(BRASS, STW.map((q, i) => [q.x + LG[iW + i][0] * sd * GM, q.y + LG[iW + i][1] * sd * GM, topOf(q) + GT / 2 - 0.3]), 1.3, 8);
      // teal brackets from the right wall to the chute's outer face, under its walls' feet, where there is room for one
      for (const sv of [100, 145]) { const i = ST.findIndex((q) => q.s >= sv); if (i < 0) continue; const q = ST[i], ox = q.x + LG[i][0] * (GW + GT), oy = q.y + LG[i][1] * (GW + GT);
        if (SIM.ROOMS[5].xr - ox < 6) continue; tube(MT.teal, [[SIM.ROOMS[5].xr + 2, oy, q.base + 2.6], [ox - 1, oy, q.base + 2.6]], 2.2, 10); }
      for (let i = 1; i < ST.length; i++) { const a = ST[i - 1], b = ST[i]; shadowSeg.push([a.x, a.y, b.x, b.y, (a.base + b.base) / 2, 2 * (GW + GT), 0.18]); }
      word3('VENT', V.x, V.y - 25, DK, 5.4);
      CAPB.info.vent = { out: +sVentOut.toFixed(1), end: +sEnd.toFixed(1), L: +VR.L.toFixed(1), endAt: SIM.railPos(VR, sEnd).map((v, k) => +(k === 1 ? v - y5 : v).toFixed(1)),
        slats: nSlat, slatTopOverBall: +slatTop.toFixed(2), baseMin: +Math.min(...ST.filter((q) => q.s >= sBed).map((q) => q.base)).toFixed(1) };
      CAPB.ventEnd = sEnd;
      inv('guide', 540, F5(640), 'air grille');
    }

    // ======== THE ORBIT (2) THROUGH THE WINDOW (2026-12-05, the design pass's round 2; the ring over the window, its wireform and
    // its six arms are gone). THE GO LANE: a trough sunk in the floor (the physics' ride, its depth the ride's), soft teal curbs
    // either side on the physics' curbs (ORB.curb, 3 either side), lit chevrons in it, THE IRIS at its end: the ball drops through
    // its throat and a port in the well's wall onto THE SHELF, a teal strip with chrome lips round the well's wall a turn and
    // more, on brackets; THE KICKER at its end, under THE EXIT: a port out of the wall, a shaft up to the exit's iris in the floor,
    // cyan chevrons from it to the flippers ========
    const RO = SIM.RAMP_O, ORB = SIM.ORB, OC = CP.orbit;
    {
      const d = ORB.d, M5 = OC.mouth, nx = -d[1], ny = d[0], HW = OC.half, I = P5(ORB.I), sI = ORB.sI;
      const lane = (sv, u) => [M5[0] + d[0] * sv + nx * u, F5(M5[1] + d[1] * sv + ny * u)];
      // the trough's depth along the lane: under the ride's ball wherever it is (the lowest of its underside over each point,
      // so where the ride falls, the floor falls with it and the ball never dips into it)
      const RS = []; for (let k = 0; k <= RO.dropS; k += 0.5) { const q = SIM.railPos(RO, k); RS.push([(q[0] - M5[0]) * d[0] + (q[1] - F5(M5[1])) * d[1], q[2]]); }
      const zAt = (sv) => { let z = 0; for (const [al, zk] of RS) { const dd = Math.abs(al - sv); if (dd < R) z = Math.min(z, zk + R - Math.sqrt(R * R - dd * dd)); } return z; };
      const ZT = []; for (let sv = 0; sv <= sI + 1; sv += 1) ZT.push(zAt(sv)); const zOf = (sv) => ZT[clamp(Math.round(sv), 0, ZT.length - 1)];
      // the trough: a soft U (no edge), out to 17.5 from the lane's middle, the curbs over its rim; round at its end, open over
      // the iris's throat (17 round); none of it past the curbs, where it would bridge the well's cut
      // (its end a round bowl, OC.bowl round the iris on the physics' curb: a flat floor round the throat for the iris, rising
      // soft to the curb; the lane and the bowl are one hollow, the lower of the two)
      { const g = new GB(), BW = OC.bowl, S0 = 26, S1 = sI + BW + 1, DS = 1.5, DU = 1.25, UW = BW + 1, NU = Math.round(2 * UW / DU), rows = [];
        const zBowl = (r) => (r <= 21 ? zOf(sI) : r >= BW - 2 ? 0 : zOf(sI) * (1 - Math.pow((r - 21) / (BW - 23), 2)));
        for (let sv = S0, j = 0; sv <= S1 + 1e-6; sv += DS, j++) { const row = [];
          for (let i = 0; i <= NU; i++) { const u = -UW + i * DU, dep = -zOf(Math.min(sv, sI)), dB = Math.hypot(sv - sI, u);
            const zL = sv <= sI && Math.abs(u) < 17.5 ? -dep * (1 - Math.pow(Math.abs(u) / 17.5, 4)) : 1, zB = dB < BW - 2 ? zBowl(dB) : 1;
            const inside = (sv <= ORB.sI && Math.abs(u) <= HW + 0.5) || dB <= BW + 0.5;
            const z = Math.min(zL, zB) < 1 ? Math.min(zL, zB) : inside ? 0 : -0.4, q = lane(sv, u), open = Math.hypot(q[0] - I[0], q[1] - I[1]) < 17;
            row.push({ v: g.v(WX(q[0]), z, WZ(q[1]), 0, 1, 0, u / 40, sv / 40), open, out: !inside && z < 0 && Math.min(zL, zB) >= 1 }); }
          rows.push(row); }
        for (let j = 1; j < rows.length; j++) for (let i = 1; i <= NU; i++) { const a = rows[j - 1][i - 1], b = rows[j - 1][i], c = rows[j][i], e = rows[j][i - 1]; if (a.open || b.open || c.open || e.open || (a.out && b.out && c.out && e.out)) continue; g.quad(a.v, e.v, c.v, b.v); }
        const geo = g.geo(); geo.computeVertexNormals();
        // (the model's teal, as the model paints it (2026-12-06, pass 2): the rim shade 0.4, it was 0.6, near black on a phone;
        // its arrows 3.1-3.9 : 1 on it now, on the painted pixel (tools chevpx), and faint before)
        CAPB.troughMat = rimShade(std({ color: 0x1A4A52, roughness: 0.5, metalness: 0.1, side: DoubleSide }), 0.4);
        scene.add(new Mesh(geo, CAPB.troughMat)); }
      // the curbs, on the physics' (from the mouth's posts round the iris and back), a soft round top 10 high, 2 either side
      { const C0 = [lane(0, HW)].concat(ORB.curb.map(([x, ly]) => [x, F5(ly)]), [lane(0, -HW)]);
        const g = new GB(); sweepFaces(g, C0, () => pillProf(2, 0, 10), { smooth: true }); lput(MT.tealLt, g.geo());
        tube(M.chrome, C0.map((q) => [q[0], q[1], 10.2]), 0.9, 8);
        castShadow((c) => { c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); C0.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]))); c.stroke(); }, 10, 0.4, null, F5(500));
        inv('guide', lane(sI * 0.5, 0)[0], lane(sI * 0.5, 0)[1], 'orbit lane'); }
      // its chevrons on the trough's floor, amber, lit while the GO gate is (CAPB.update): unlit amber, 3:1 on the trough's painted
      // pixel (pass 2: they were amber at an eighth to a quarter, faint; tools chevpx); lit a pale gold
      CAPB.chevIn = [0.42, 0.62, 0.82].map((f) => { const q = lane(sI * f, 0), m = new Mesh(flat(new PlaneGeometry(16, 16)), new MeshBasicMaterial({ map: CHEV, color: new Color('#FFB347'), transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false }));
        m.position.set(WX(q[0]), zOf(sI * f) + 0.5, WZ(q[1])); m.rotation.y = Math.atan2(-d[1], d[0]); m.renderOrder = 4; scene.add(m); return m; });
      // THE IRIS: a chrome bezel flush in the trough's floor round the throat, eight blades (CAPB.irisIn: open while the GO gate
      // is lit or a ball rides), amber lamps on the floor round the lane's end; its throat down to the port
      const iris = (c, h, IR, n, glowCol) => { const grp = new Group(); grp.position.set(WX(c[0]), h, WZ(c[1])); scene.add(grp);
        { const bz = new Mesh(flat(new TorusGeometry(IR + 1.6, 1.6, 10, 48)), MT.bezel); bz.scale.y = 0.3; bz.position.y = 0.1; grp.add(bz); }
        const blade = std({ color: 0x3B464D, metalness: 0.75, roughness: 0.32 }), blades = [];
        for (let k = 0; k < n; k++) { const t = k / n * Math.PI * 2, pv = new Group(); pv.position.set(Math.cos(t) * IR, 0, Math.sin(t) * IR); grp.add(pv);
          // (a blade in the pivot's frame: from the rim, round it a little, in toward the middle; opening, it drops under the floor
          // and swings a quarter turn out about the pivot, clear of the throat: CAPB.update)
          const P = [[0, 0], [Math.cos(t + 0.95) * IR - Math.cos(t) * IR, Math.sin(t + 0.95) * IR - Math.sin(t) * IR], [-Math.cos(t) * IR * 0.98 + Math.cos(t + 0.55) * 1.5, -Math.sin(t) * IR * 0.98 + Math.sin(t + 0.55) * 1.5]];
          const bg = new GB(); filletPrism(bg, P.map(([u, v]) => [u + 300, v + 1500]), 0.05, 0.35 + k * 0.02, 0.15); const bm = new Mesh(bg.geo(), blade); bm.position.set(0, 0, 0); pv.add(bm); blades.push(pv); }
        const glow = new Mesh(flat(new RingGeometry(IR + 1.5, IR * 2, 48)), glowMat(glowCol, 0)); glow.position.y = 0.8; glow.renderOrder = 6; grp.add(glow);
        return { grp, blades, glow, cur: 0 }; };
      // (a shaft under a hole, 17.5 round: whole from zTop down to zSplit, below it open 70 degrees either side of the plan
      // angle dirA, where a tunnel leaves it; dark floor at zBot)
      const shaft = (c, zTop, zBot, zSplit, dirA) => { const zs = Math.max(zBot, Math.min(zTop, zSplit)), add = (g, y) => { const m = new Mesh(g, MT.darkDS); m.position.set(WX(c[0]), y, WZ(c[1])); scene.add(m); };
        if (zTop > zs) add(new CylinderGeometry(17.5, 17.5, zTop - zs, 32, 1, true), (zTop + zs) / 2);
        if (zs > zBot) add(new CylinderGeometry(17.5, 17.5, zs - zBot, 24, 1, true, Math.PI / 2 - dirA + 70 * D2R, Math.PI * 2 - 140 * D2R), (zs + zBot) / 2);
        add(flat(new CircleGeometry(17.5, 32)), zBot); };
      CAPB.irisIn = iris(I, zOf(sI) + 0.02, 18, 8, '#FFB347');
      // (its throat: whole down to the tunnel's top, below that open toward the tunnel, 70 degrees either side of it)
      { const tq = SIM.railPos(RO, CAPB.well.tun.in[0] + 30), tA = Math.atan2(tq[1] - I[1], tq[0] - I[0]);
        shaft(I, zOf(sI), OC.z0 - 1.5, OC.z0 + 2.5 + 2 * R + 1.5, tA); }
      CAPB.irisLamps = []; for (let k = 0; k < 10; k++) { const t = Math.atan2(d[1], d[0]) - Math.PI * 0.6 + k / 9 * Math.PI * 1.2, q = [I[0] + Math.cos(t) * (OC.bowl + 7), I[1] + Math.sin(t) * (OC.bowl + 7)];
        const o = { x: q[0], y: q[1], h: 0.05, r: 1.9, c: new Color('#FFB347'), cur: 0, tgt: 0, k: CAPB.lamps.length, dirty: true }; CAPB.lamps.push(o); CAPB.irisLamps.push(o); inv('lamp', q[0], q[1], 'iris lamp'); }
      inv('hole', I[0], I[1], 'orbit iris');
      // the tunnels under the floor (seen through the glass and the wall's ports): round the ball's path, dark
      // (19 round the ball's centre, the holes' own radius; none of it inside the well's wall, so it lines the port behind
      // the hole and never stands out into the well)
      const tunnel = (s0, s1) => { const g = new GB(), N = 28, rows = [], WCw = CAPB.well.C, WRw = CAPB.well.R;
        for (let sv = s0; sv <= s1 + 1e-6; sv += 1.5) { const s2 = Math.min(sv, s1), q = SIM.railPos(RO, s2), qa = SIM.railPos(RO, Math.max(0, s2 - 1)), qb = SIM.railPos(RO, Math.min(RO.L, s2 + 1));
          let tx = qb[0] - qa[0], ty = qb[1] - qa[1], tz = qb[2] - qa[2]; const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
          let ax = -ty, ay = tx; const al = Math.hypot(ax, ay); if (al < 0.2) { ax = 1; ay = 0; } else { ax /= al; ay /= al; } const bx = -tz * ay, by = tz * ax, bz = tx * ay - ty * ax, row = [];
          for (let k = 0; k <= N; k++) { const f = k / N * Math.PI * 2, c = Math.cos(f), sn = Math.sin(f), ux = ax * c + bx * sn, uy = ay * c + by * sn, uz = bz * sn, x = q[0] + ux * 19, y = q[1] + uy * 19, z = q[2] + R + uz * 19;
            row.push({ v: g.v(WX(x), z, WZ(y), -ux, -uz, -uy), out: Math.hypot(x - WCw[0], y - WCw[1]) > WRw - 0.3 }); }
          rows.push(row); }
        for (let j = 1; j < rows.length; j++) for (let k = 1; k <= N; k++) { const c = [rows[j - 1][k - 1], rows[j - 1][k], rows[j][k], rows[j][k - 1]]; if (c.some((o) => o.out)) g.quad(c[0].v, c[1].v, c[2].v, c[3].v); }
        scene.add(new Mesh(g.geo(), MT.darkDS)); };
      let sT0 = RO.dropS; for (let sv = RO.dropS; sv < RO.shelfS; sv += 0.5) if (SIM.railPos(RO, sv)[2] < OC.z0 + 4) { sT0 = sv; break; }
      tunnel(CAPB.well.tun.in[0], CAPB.well.tun.in[1] + 8);
      // THE SHELF: from where the ride comes in through the wall round to the kicker, on the ride's own path; a soft teal strip
      // 15 either side of it (its outer edge at the wall), chrome lips 13.5 out; brackets from the wall every 30 degrees
      let sW = RO.shelfS; for (let sv = sT0; sv < RO.shelfS; sv += 0.5) { const q = SIM.railPos(RO, sv); if (Math.hypot(q[0] - WC[0], q[1] - WC[1]) < WR - 0.5) { sW = sv; break; } }
      // (past the kicker it runs on straight, along the shelf's own line, not round the ride's turn out to the exit)
      // (its samples counted back from the kicker, 3 apart, so the last bend before the straight is the ride's own)
      const SP = []; for (let sv = RO.holdS - 3; sv >= sW; sv -= 3) SP.unshift(SIM.railPos(RO, sv));
      { const qh = SIM.railPos(RO, RO.holdS), qp = SP[SP.length - 1], tl = Math.hypot(qh[0] - qp[0], qh[1] - qp[1]); for (const e of [0, 4, 8]) SP.push([qh[0] + (qh[0] - qp[0]) / tl * e, qh[1] + (qh[1] - qp[1]) / tl * e, qh[2]]); }
      // (its end at the kicker ROUND (2026-12-06, pass 2: it was cut flat across): the strip stops 15 short of its end and a
      // half turn of its own section, turned round its last point, closes it)
      yield 0.845;
      { let cut = SP.length - 1; for (let i = SP.length - 1, L = 0; i > 0; i--) { L += Math.hypot(SP[i][0] - SP[i - 1][0], SP[i][1] - SP[i - 1][1]); if (L >= 15) { cut = i; break; } }
        const ST = SP.slice(0, cut), g = new GB(); sweepFaces(g, ST.map((q) => [q[0], q[1]]), (i) => pillProf(15, ST[i][2] - 3, ST[i][2] - 0.1), { smooth: true }); lput(MT.teal, g.geo());
        const e = ST[ST.length - 1], e0 = ST[ST.length - 2], fd = Math.atan2(e[0] - e0[0], e[1] - e0[1]);
        // (its top at the lowest of the strip's last 15 (the shelf falls toward the kicker): at the strip's end's own height it stood
        // 0.3 into a ball at the kicker (bt-rides5))
        const zc = Math.min(...SP.slice(cut - 1).map((q) => q[2])), half = pillProf(15, zc - 3, zc - 0.1).slice(0, 7);
        const cap = new LatheGeometry([new Vector2(0, zc - 3)].concat(half.map(([x, h]) => new Vector2(Math.max(0, x), h)), [new Vector2(0, zc - 0.1)]), 24, fd - Math.PI / 2, Math.PI);
        bake(MT.teal, cap, e[0], e[1], 0); }
      // (the lips end 17 short of the kicker: off it the ball goes out over the outer one's line, and on the winning ride in
      // over the inner one's)
      { const Ls = laterals(SP.map((q) => [q[0], q[1]]), false), nL = Math.max(0, SP.length - 3 - 6); for (const sd of [1, -1]) tube(MT.bezel, SP.slice(0, nL).map((q, i) => [q[0] + Ls[i][0] * sd * 13.5, q[1] + Ls[i][1] * sd * 13.5, q[2] + 2.6]), 1.5, 8); }
      const clearOf = (P3) => { for (let sv = RO.shelfS - 60; sv <= RO.L; sv += 1) { const b = SIM.railPos(RO, sv); for (const p of P3) if (Math.hypot(b[0] - p[0], b[1] - p[1], b[2] + R - p[2]) < R + 2) return false; } return true; };
      for (let i = 4; i < SP.length - 2; i += 10) { const q = SP[i], a = Math.atan2(q[1] - WC[1], q[0] - WC[0]), B0 = [WC[0] + Math.cos(a) * (WR - 0.4), WC[1] + Math.sin(a) * (WR - 0.4), Math.max(q[2] - 9, -WD + 3)], B1 = [WC[0] + Math.cos(a) * (WR - 10), WC[1] + Math.sin(a) * (WR - 10), q[2] - 3.2];
        if (!clearOf([0, 0.25, 0.5, 0.75, 1].map((f) => B0.map((v, j) => v + (B1[j] - v) * f)))) continue; tube(MT.steelDk, [[WC[0] + Math.cos(a) * (WR - 0.4), WC[1] + Math.sin(a) * (WR - 0.4), Math.max(q[2] - 9, -WD + 3)], [WC[0] + Math.cos(a) * (WR - 10), WC[1] + Math.sin(a) * (WR - 10), q[2] - 3.2]], 1.4, 6); }
      inv('guide', WC[0], WC[1] - 134, 'orbit shelf');
      // THE KICKER at the shelf's end: a chrome plate under the ball, its cyan ring lit while it holds it (CAPB.kick)
      { const q = SIM.railPos(RO, RO.holdS); bake(MT.steelLt, new CylinderGeometry(10, 11, 2, 28), q[0], q[1], q[2] - 1.15);
        CAPB.kick = { mat: LAMPM('#7FE6FF', 0.15), cur: 0 }; bake(CAPB.kick.mat, flat(new RingGeometry(10.5, 12.5, 28)), q[0], q[1], q[2] - 0.1); inv('moving', q[0], q[1], 'orbit kicker'); }
      // out: the port, the shaft up to the floor, THE EXIT's iris flush in it, cyan lamps round it and chevrons to the flippers
      let sX = RO.holdS; for (let sv = RO.holdS; sv < RO.L; sv += 0.5) { const q = SIM.railPos(RO, sv); if (Math.hypot(q[0] - WC[0], q[1] - WC[1]) > OC.rOut - 2) { sX = sv; break; } }
      tunnel(CAPB.well.tun.out[0], CAPB.well.tun.out[1]);
      const XO = P5(ORB.out);
      shaft(XO, 0, ORB.zEnd - 4, ORB.zEnd + 10 + 2 * R + 1.5, Math.atan2(WC[1] - XO[1], WC[0] - XO[0]));
      CAPB.irisOut = iris(XO, 0.02, 18, 8, '#7FE6FF');
      CAPB.exitLamps = []; for (let k = 0; k < 10; k++) { const t = k / 10 * Math.PI * 2, q = [XO[0] + Math.cos(t) * 26, XO[1] + Math.sin(t) * 26]; if (Math.hypot(q[0] - WC[0], q[1] - WC[1]) < CAPB.well.cut + 4) continue;
        const o = { x: q[0], y: q[1], h: 0.05, r: 1.9, c: new Color('#7FE6FF'), cur: 0, tgt: 0, k: CAPB.lamps.length, dirty: true }; CAPB.lamps.push(o); CAPB.exitLamps.push(o); inv('lamp', q[0], q[1], 'exit lamp'); }
      CAPB.chevOut = [1.9, 2.8, 3.7].map((f) => { const q = [XO[0] - 0.1 * 18 * f, XO[1] + 18 * f], m = new Mesh(flat(new PlaneGeometry(15, 15)), new MeshBasicMaterial({ map: CHEV, color: new Color('#7FE6FF'), transparent: true, opacity: 0.25, depthWrite: false, toneMapped: false }));
        m.position.set(WX(q[0]), 0.6, WZ(q[1])); m.rotation.y = Math.atan2(-1, -0.1); m.renderOrder = 4; scene.add(m); return m; });
      inv('hole', XO[0], XO[1], 'orbit exit');
      CAPB.troughHole = { curb: [lane(0, HW)].concat(ORB.curb.map(([x, ly]) => [x, F5(ly)]), [lane(0, -HW)]), out: XO };
      // a winning ball circles the Earth under the glass until the end card: off the kicker onto the well's floor, round at 100
      // (it rolls in across the kicker to the shelf's inner edge, over it (round the edge, the floor 10 under), and on round,
      // turning faster until it runs at V: under the lap above all the while, never over a lip)
      // (the shelf's edge is round, 1.45 round at 13.55 out from its middle: the ball turns over it on that, a ball and a hair
      // and 0.35 from its centre (the shelf's line wanders a little round the ride's); the Earth's disc is 0.3 over the floor)
      { const q0 = SIM.railPos(RO, RO.holdS), a0 = Math.atan2(q0[1] - WC[1], q0[0] - WC[0]), r0 = Math.hypot(q0[0] - WC[0], q0[1] - WC[1]), V = 260, RB = 100, zf = -WD + 0.35 + R, zt = q0[2] - 0.1;
        const rc = r0 - 13.55, zc = zt - 1.45, RP = R + 1.9, TA = 0.35, vA = 2 * (r0 - rc) / TA, W = V / RB;
        CAPB.wonBall = (tt) => { let rr, h;
          if (tt < TA) { const u = tt / TA; rr = r0 - (r0 - rc) * u * u; h = q0[2] + R; }
          else { rr = Math.max(RB, rc - vA * (tt - TA)); const dr = rc - rr; h = Math.min(q0[2] + R, dr >= RP ? zf : Math.max(zf, zc + Math.sqrt(RP * RP - dr * dr))); }
          const u2 = clamp(tt - TA, 0, 1), a = a0 - W * (tt <= TA ? 0 : u2 < 1 ? (u2 * u2 * u2) / 3 : 1 / 3 + (tt - TA - 1));
          return [WC[0] + Math.cos(a) * rr, WC[1] + Math.sin(a) * rr, h]; }; }
      CAPB.info.orbit = { sI: +sI.toFixed(1), drop: +RO.dropS.toFixed(1), shelf: +RO.shelfS.toFixed(1), hold: +RO.holdS.toFixed(1), L: +RO.L.toFixed(1), turns: +ORB.turns.toFixed(3), zEnd: +ORB.zEnd.toFixed(1) };
    }

    // ======== THE STAGING HATCH (14), the way in: the feed line comes up under the floor and out of a round hatch in the middle of
    // the cabin floor (the floor cut: CAPB.holes): a dark well, a hazard ring and a chrome lip flush round it, rivets, the lid lying
    // open flat beside it, lit as the ball comes up ========
    const SH = P5(CP.hatch);
    {
      // (its wall open toward the line that comes in under the floor: whole, the ball came through it)
      const m = new Mesh(new CylinderGeometry(18.6, 18.6, 46, 32, 1, true, 1.05, Math.PI * 2 - 2.1), MT.darkDS); m.position.set(WX(SH[0]), -23, WZ(SH[1])); scene.add(m);
      const b = new Mesh(flat(new CircleGeometry(18.6, 32)), MT.dark); b.position.set(WX(SH[0]), -45.5, WZ(SH[1])); scene.add(b);
      { const hm = new Mesh(flat(new RingGeometry(18.2, 24, 48, 1)), std({ map: HAZ_RING, roughness: 0.45, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); hm.position.set(WX(SH[0]), 0.3, WZ(SH[1])); hm.renderOrder = 1; scene.add(hm); }
      put('chrome', placed(flat(new TorusGeometry(18.6, 0.9, 8, 40)), SH[0], SH[1], 0.0));
      for (let k = 0; k < 12; k++) { const an = k / 12 * Math.PI * 2; bake(M.chrome, new CylinderGeometry(1.5, 1.5, 0.5, 10), SH[0] + Math.cos(an) * 26.5, SH[1] + Math.sin(an) * 26.5, 0.55); }
      // (the lid: dark teal steel, a chrome rim, its yellow handle and hinge toward the hatch)
      const lid = new Mesh(new CylinderGeometry(16, 16, 0.7, 36), MT.tealDk); lid.position.set(WX(SH[0] - 44), 0.36, WZ(SH[1] + 6)); scene.add(lid);
      bake(MT.bezel, flat(new TorusGeometry(15.6, 0.7, 6, 36)), SH[0] - 44, SH[1] + 6, 0.7);
      bake(MT.yellow, new RoundedBoxGeometry(10, 0.8, 3, 1, 0.3), SH[0] - 44, SH[1] + 6, 0.95);
      bake(MT.steelDk, new RoundedBoxGeometry(4, 0.8, 8, 1, 0.3), SH[0] - 27, SH[1] + 4, 0.5);
      CAPB.hatchGlow = new Mesh(flat(new PlaneGeometry(70, 70)), glowMat('#FFD25A', 0.1)); CAPB.hatchGlow.position.set(WX(SH[0]), 1.2, WZ(SH[1])); CAPB.hatchGlow.renderOrder = 2; scene.add(CAPB.hatchGlow);
      inv('hole', SH[0], SH[1], 'staging hatch'); inv('guide', SH[0] - 44, SH[1] + 6, 'hatch lid');
    }
    // ======== THE FEED LINE in the capsule: on from the separation ring (the fuel tanks' frosted pipe, red bands) down under the
    // floor and up the staging hatch. Its heights as drawn are its plan's own (the physics keeps a ride over the table at its
    // clearance, where this one runs under the floor): CAPB.ballAt ========
    const RT = SIM.RAMP_T, DEF = RT.pts.filter((p) => p[1] <= y5 + 1012), UNDER = (z) => (z < 0 ? z + R + z * R / 22 : z + R);
    const defZ = (x, y) => { let best = 1e9, z = 0; for (let i = 1; i < DEF.length; i++) { const a = DEF[i - 1], b = DEF[i], dx = b[0] - a[0], dy = b[1] - a[1], l2 = dx * dx + dy * dy || 1, u = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l2, 0, 1), d = Math.hypot(x - a[0] - dx * u, y - a[1] - dy * u); if (d < best) { best = d; z = a[2] + (b[2] - a[2]) * u; } } return z; };
    const sRing = TNKB.feedRing != null ? TNKB.feedRing : RT.L * 0.6;
    const realZ = (sv) => { const p = SIM.railPos(RT, sv); return p[2] > SIM.K.RAMP_CLEAR + 0.3 && p[1] > y5 + 940 ? p[2] : Math.min(p[2], defZ(p[0], p[1])); };
    { let sd = RT.L; for (let sv = sRing; sv <= RT.L; sv += 1) if (UNDER(realZ(sv)) < -R - 1) { sd = sv; break; } CAPB.sDive = sd; }
    CAPB.ballAt = (sv) => { const p = SIM.railPos(RT, sv), ex = RT.X[RT.n - 1], ey = RT.Y[RT.n - 1], dH = Math.hypot(p[0] - ex, p[1] - ey);
      return dH > 16 ? [p[0], p[1], Math.min(UNDER(realZ(sv)), sv > CAPB.sDive ? -16 : 1e9)] : [ex, ey, -16 + (R + 16) * (1 - dH / 16)]; };
    {
      const fpm = TNKB.mt ? TNKB.mt.frostPipe : MT.steelLt, red = TNKB.mt ? TNKB.mt.red : MT.red;
      const fc = []; for (let sv = sRing - 3; sv <= CAPB.sDive + 30; sv += 3) { const p = SIM.railPos(RT, sv), h = UNDER(realZ(sv)); fc.push([p[0], p[1], h]); if (h < -24) break; }
      tube(fpm, fc, 19.5, 24, false);
      let acc = 30; for (let i = 1; i < fc.length - 1; i++) { acc += Math.hypot(fc[i][0] - fc[i - 1][0], fc[i][1] - fc[i - 1][1], fc[i][2] - fc[i - 1][2]); if (acc < 58 || fc[i][2] < 26) continue; acc = 0;
        const d = [fc[i + 1][0] - fc[i - 1][0], fc[i + 1][1] - fc[i - 1][1], fc[i + 1][2] - fc[i - 1][2]]; lput(red, along(new CylinderGeometry(20.3, 20.3, 8, 32, 1, true), fc[i][0], fc[i][1], fc[i][2], d[0], d[1], d[2])); }
      // a steel collar flush on the floor where it goes under
      { const i = fc.findIndex((p) => p[2] < 0); if (i > 0) { const p = fc[i]; bake(MT.steelLt, flat(new RingGeometry(18, 25, 36, 1)), p[0], p[1], 0.3); } }
      for (let i = 1; i < fc.length; i++) { const a = fc[i - 1], b = fc[i]; if (a[2] > 0) shadowSeg.push([a[0], a[1], b[0], b[1], a[2], 36, 0.2]); }
      CAPB.info.feed = { ring: +sRing.toFixed(1), dive: +CAPB.sDive.toFixed(1), L: +RT.L.toFixed(1) };
      inv('guide', 516, F5(975), 'feed line');
    }
    // the painting steps back round the window: its painted white frame (the bezel is the window's edge now) darkened toward the
    // panels' value, feathered (value, not line); the Earth inside as bright as the grade leaves it
    CAPB.paintFloor = (g, W, H) => { const k = W / 600, cx = CP.window[0] * k, cy = CP.window[1] * (H / 1000), r0 = (WR - 1) * k, r1 = (WR + 56) * k;
      g.save(); g.globalCompositeOperation = 'multiply';
      const gr = g.createRadialGradient(cx, cy, r0, cx, cy, r1); gr.addColorStop(0, 'rgb(255,255,255)'); gr.addColorStop(0.05, 'rgb(70,78,86)'); gr.addColorStop(0.62, 'rgb(96,104,112)'); gr.addColorStop(1, 'rgb(255,255,255)');
      g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, r1, 0, Math.PI * 2); g.arc(cx, cy, r0, 0, Math.PI * 2, true); g.fill(); g.restore();
      // (and the Earth itself a little brighter than the cabin round it: the window is the room's light)
      g.save(); g.beginPath(); g.arc(cx, cy, r0 + k, 0, Math.PI * 2); g.clip(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.45; g.drawImage(g.canvas, 0, 0); g.restore(); };
    // the floor's hole at the staging hatch (the painting is cut there: applyBase, room 5), in room-local units
    // (and, since 2026-12-05, round the window's well: CAPB.well)
    CAPB.holes = (g, k) => { g.save(); g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000'; g.beginPath(); g.arc(SH[0] * k, (SH[1] - y5) * k, 18.6 * k, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(WC[0] * k, (WC[1] - y5) * k, WCUT * k, 0, Math.PI * 2); g.fill();
      const TH = CAPB.troughHole; if (TH) { g.beginPath(); TH.curb.forEach(([x, y], i) => (i ? g.lineTo(x * k, (y - y5) * k) : g.moveTo(x * k, (y - y5) * k))); g.closePath(); g.fill(); g.beginPath(); g.arc(TH.out[0] * k, (TH.out[1] - y5) * k, 18 * k, 0, Math.PI * 2); g.fill(); }
      g.restore(); };
    // a dark well under the hatch's room: nothing under the floor shows the page behind it
    { const m = new Mesh(flat(new PlaneGeometry(120, 120)), new MeshBasicMaterial({ color: 0x05080C })); m.position.set(WX(SH[0]), -47, WZ(SH[1])); scene.add(m); }

    // ======== the deck's plate: a teal moulding (its own colour, not the painting's), panel seams, a soft light band along its lip,
    // and the shadows of what stands on it ========
    {
      const k = 3, BX = [400, y5 + 260, 200, 310], c = cv(BX[2] * k, BX[3] * k), g = c.getContext('2d'), TF = (h) => g.setTransform(k, 0, 0, k, (-BX[0] + LX * (h || 0)) * k, (-BX[1] + LY * (h || 0)) * k);
      const gr = g.createLinearGradient(0, 0, 0, c.height); gr.addColorStop(0, '#2F7A84'); gr.addColorStop(1, '#245F68'); g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height);
      g.save(); TF(); g.strokeStyle = 'rgba(8,30,34,0.35)'; g.lineWidth = 1.6;
      for (const r0 of [60, 110, 160]) { g.beginPath(); g.arc(560, F5(414), r0, Math.PI * 0.5, Math.PI * 1.5); g.stroke(); }
      g.restore();
      // (trio-div) THE C O 2 LANES painted on the deck: a cream line either side of each insert, along the kick's line
      if (CP.trio) { const RL = CP.trio.co2.rolls, n = RL.length; g.save(); TF(); g.strokeStyle = 'rgba(255,234,190,0.55)'; g.lineWidth = 2.2; g.lineCap = 'round';
        for (let i = 0; i <= n; i++) { const a = RL[Math.max(0, i - 1)], b = RL[Math.min(n - 1, i)], x = i === 0 ? a[0] - 14 : i === n ? b[0] + 14 : (a[0] + b[0]) / 2, y = i === 0 ? a[1] + 10 : i === n ? b[1] - 10 : (a[1] + b[1]) / 2;
          g.beginPath(); g.moveTo(x - 1.5, F5(y + 16)); g.lineTo(x + 1.5, F5(y - 16)); g.stroke(); }
        g.restore(); }
      // (SHADOWS: only their contact, the shadow map casts the rest)
      for (const [fn2, h0, a0] of deckSh) { const h = SHD.on ? Math.min(h0, 1.5) : h0, a = SHD.on ? Math.min(0.6, a0 * 0.95) : a0; g.save(); g.filter = 'blur(' + ((SHD.on ? 2 : 2 + h * 0.2) * k).toFixed(1) + 'px)'; TF(h); g.fillStyle = g.strokeStyle = 'rgba(0,0,0,' + a + ')'; fn2(g); g.restore(); }
      g.save(); TF(); g.strokeStyle = 'rgba(200,255,250,0.16)'; g.lineWidth = 5; g.beginPath(); FACE.forEach(([x, y], i) => { const [nx, ny] = fn(i); return i ? g.lineTo(x - nx * 3, y - ny * 3) : g.moveTo(x - nx * 3, y - ny * 3); }); g.stroke(); g.restore();
      const t = ctex(c); t.anisotropy = maxAniso; CAPB.deckMat.map = t; CAPB.deckMat.needsUpdate = true;
    }

    // ======== THE TOP HALF (2026-12-06, pass 2: the design pass's round 2 model, cap2-block.js cap2Top, built as drawn) ========
    // the parts drawn on their physics (SIM.CAP.bolster, CP.dock, the thrusters' BUMPERS): what the ball meets is what shows
    if (SIM.CAP.bolster && CP.dock) {
      // a soft profile: hw either side of the line, from y0 up to y1, its top a half round (the model's softProf)
      const softProf = (hw, y0, y1) => { const rr = Math.min(hw, (y1 - y0) / 2), out = [[hw, y0]]; for (let k = 0; k <= 8; k++) { const a = k / 8 * Math.PI; out.push([Math.cos(a) * hw, y1 - rr + Math.sin(a) * rr]); } out.push([-hw, y0]); return out; };
      // THE LEFT ORBIT's bolster: padded cream, brass buttons along its top, its ends round
      // (pass 5: split in two, CP.top.low / CP.top.up, it is drawn with the docking chute, as its web and its channel's wall)
      if (!SIM.CAP.bolsterUp) {
      const T = CP.top, BL = SIM.CAP.bolster.map(P5), BH = 24;
      sweep(LEATHER, BL, () => softProf(T.bw, 0, BH));
      const brass = std({ color: 0xB08A3A, metalness: 0.8, roughness: 0.3 });
      for (let i = 2; i < BL.length - 1; i += 3) bake(brass, new SphereGeometry(1.5, 10, 6), BL[i][0], BL[i][1], BH + 0.5);
      for (const q of [BL[0], BL[BL.length - 1]]) { bake(LEATHER, new CylinderGeometry(T.bw, T.bw, BH - T.bw, 20), q[0], q[1], (BH - T.bw) / 2); bake(LEATHER, new SphereGeometry(T.bw, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), q[0], q[1], BH - T.bw); }
      castShadow((c) => { c.lineWidth = T.bw * 2; c.lineCap = c.lineJoin = 'round'; c.beginPath(); BL.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); }, BH, 0.4, null, BL[0][1]);
      }
      inv('guide', 90, F5(200), 'left orbit');
      // THE D O C K LANES: five soft teal fins, their domed chrome tips; a satin rollover in each lane; its letter below it
      // (trio-div, the capsule's model: the lanes over the thrusters, each fin its own ends (CP.dock y0 and y1 per fin), each
      // lane's rollover where CP.dock.rolls puts it, the fourth lane between the last fin and the padding; each letter under
      // its rollover)
      const D = CP.dock, at = (v, k) => (Array.isArray(v) ? v[k] : v), fin = rimShade(std({ color: 0x3C8790, roughness: 0.36, metalness: 0.3 }), 0.4), FH = 20;
      D.xs.forEach((x, k) => { const fy0 = at(D.y0, k), fy1 = at(D.y1, k);
        sweep(fin, [[x, F5(fy0)], [x, F5(fy1)]], () => softProf(D.fin, 0, FH));
        for (const y of [fy0, fy1]) { bake(M.chrome, new CylinderGeometry(D.tip, D.tip, FH + 1, 18), x, F5(y), (FH + 1) / 2); bake(M.chrome, new SphereGeometry(D.tip, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), x, F5(y), FH + 1); }
        castShadow((c) => { c.lineWidth = D.tip * 2; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, F5(fy0)); c.lineTo(x, F5(fy1)); c.stroke(); }, FH, 0.4, null, F5(fy0));
      });
      const ROLLS = D.rolls || D.xs.slice(1).map((x, k) => [(x + D.xs[k]) / 2, D.roll]);
      CAPB.dock = ROLLS.map(([x, ry], k) => { const ly0 = D.rolls ? ry + 20 : D.y1 + 14, LTy = F5(ly0);
        bake(M.satin, new CylinderGeometry(5, 5.5, 1.2, 16), x, F5(ry), 0.6);
        const disc = (lit) => { const c = cv(128, 128), g2 = c.getContext('2d'), gr = g2.createRadialGradient(64, 64, 8, 64, 64, 60);
          gr.addColorStop(0, lit ? '#FFE3A0' : '#4A3410'); gr.addColorStop(1, lit ? '#E08A10' : '#20160A'); g2.fillStyle = gr; g2.beginPath(); g2.arc(64, 64, 58, 0, 7); g2.fill();
          g2.fillStyle = lit ? '#2A1606' : '#B08A50'; g2.font = '900 74px AscentInter, Inter, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('DOCK'[k], 64, 68);
          return new MeshBasicMaterial({ map: ctex(c), toneMapped: false }); };
        // (pass 5: the window a dip, the letters' lower edges lie over its upper rim: each disc, and its glow, follows the dip's
        // floor there (a disc subdivided, every point lowered by the dip's depth under it), 0.5 over it as on the floor; flat, the
        // disc stood 0.8 into a ball rolling in the dip under its edge, tools bt-bots7)
        const onDip = (geo) => { if (!SIM.DIP) return geo; const P = geo.attributes.position; for (let k = 0; k < P.count; k++) P.setY(k, P.getY(k) - SIM.DIP.depth(x + P.getX(k), ly0 + P.getZ(k))); return geo; };
        const on = disc(true), off = disc(false), m = new Mesh(onDip(flat(SIM.DIP ? new RingGeometry(0, 9, 32, 8) : new CircleGeometry(9, 32))), off); m.position.set(WX(x), 0.5, WZ(LTy)); m.renderOrder = 4; scene.add(m);
        const gl = new Mesh(onDip(flat(SIM.DIP ? new PlaneGeometry(40, 40, 16, 16) : new PlaneGeometry(40, 40))), glowMat('#FFB347', 0)); gl.position.set(WX(x), 0.7, WZ(LTy)); gl.renderOrder = 5; gl.visible = false; scene.add(gl);
        return { m, on, off, gl, x, cur: -1 };
      });
      inv('guide', ROLLS[0][0], F5(ROLLS[0][1]), 'dock lanes');
    }
    // ======== THE CAPSULE RE-DIVIDED (trio-div, 2026-12-08; play.js CP.trio) ========
    if (CP.trio) {
      const TR = CP.trio, PO = (m) => { m.polygonOffset = true; m.polygonOffsetFactor = -2; m.polygonOffsetUnits = -2; return m; };
      const flush = (m, geo, x, y, z) => { const o = new Mesh(flat(geo), m); o.position.set(WX(x), z, WZ(y)); scene.add(o); return o; };
      // THE DOCKING PORT: a hole flush in the floor at the docking ramp's old mouth (the right flipper's shot): a chrome lip, a
      // hazard ring, an amber ring in it lit while the port is worth shooting (SIM.dockLit), steady while it holds the ball
      { const s = SIM.SAUCERS[SIM.DPORT];
        decal(HOLE, s.x, s.y, s.cap + 0.6);
        flush(PO(M.chrome.clone()), new RingGeometry(s.cap - 0.2, s.cap + 2.4, 56), s.x, s.y, 0.05);
        flush(PO(std({ map: HAZ_RING, roughness: 0.45 })), new RingGeometry(s.cap + 2.4, s.cap + 9, 64, 1), s.x, s.y, 0.04);
        const ringM = PO(LAMPM('#FFB43C', 0.15)); flush(ringM, new RingGeometry(s.cap - 6, s.cap - 3, 40), s.x, s.y, 0.35);
        CAPB.port = { ringM, cur: 0 }; inv('hole', s.x, s.y, 'docking port'); }
      // ITS KICKER, under the stowage lane: the cup flush with the floor, a dark well in a chrome ring, an amber ring lit as the
      // port takes the ball, the plunger rising as it fires the ball up the lane into the left orbit
      { const [cx, cly] = TR.dport.out, cy = F5(cly);
        flush(PO(std({ color: 0x0C0F12, roughness: 0.9, metalness: 0.1 })), new CircleGeometry(16.6, 40), cx, cy, 0.02);
        flush(PO(M.chrome.clone()), new RingGeometry(15.6, 18.4, 48), cx, cy, 0.04);
        const ringM = PO(LAMPM('#FFB43C', 0.15)); flush(ringM, new RingGeometry(11.5, 14.5, 36), cx, cy, 0.03);
        const pl = new Mesh(new CylinderGeometry(6, 6, 10, 20), M.chrome); pl.position.set(WX(cx), -5.2, WZ(cy)); scene.add(pl);
        CAPB.portKick = { ringM, pl, cur: 0 }; inv('moving', cx, cy, 'docking port kicker'); }
      // THE BAY's C O 2 LANES: three lit inserts flush in its deck, each its letter, on the line the checklist's kick carries
      // the ball up between the scrubbers (the lanes themselves painted on the deck: no fins, a fin on the sloping deck made a
      // ledge); lit for a lane made, all three flashing as the set is made
      CAPB.co2 = TR.co2.rolls.map(([x, ly], k) => {
        const disc = (lit) => { const c = cv(128, 128), g2 = c.getContext('2d'), gr = g2.createRadialGradient(64, 64, 8, 64, 64, 60);
          gr.addColorStop(0, lit ? '#C8FFE0' : '#123A2A'); gr.addColorStop(1, lit ? '#2FBF74' : '#0A1E16'); g2.fillStyle = gr; g2.beginPath(); g2.arc(64, 64, 58, 0, 7); g2.fill();
          g2.fillStyle = lit ? '#062014' : '#7FD8A8'; g2.font = '900 74px AscentInter, Inter, sans-serif'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.fillText('CO2'[k], 64, 68);
          return new MeshBasicMaterial({ map: ctex(c), toneMapped: false }); };
        bake(M.chrome, flat(new RingGeometry(7.6, 9.2, 32)), x, F5(ly), DK + 0.35);
        const on = disc(true), off = disc(false), m = new Mesh(flat(new CircleGeometry(7.6, 32)), off); m.position.set(WX(x), DK + 0.3, WZ(F5(ly))); m.renderOrder = 4; scene.add(m);
        const gl = new Mesh(flat(new PlaneGeometry(34, 34)), glowMat('#5CFFA8', 0)); gl.position.set(WX(x), DK + 0.6, WZ(F5(ly))); gl.renderOrder = 5; gl.visible = false; scene.add(gl);
        inv('lamp', x, F5(ly), 'C O 2 lane');
        return { m, on, off, gl, cur: -1 }; });
      // THE MISSION RING round the window (the study's ring in the open centre): sixteen lamps on the floor just outside its rim,
      // four to a mission from the lower left over the top: Comms, Life support, Star sight, Orbit. Only on the window's left and
      // top: on its right the thrusters, the D O C K fins and the drop bank stand at the rim
      { const [wx, wy, wr] = CP.window; CAPB.misRing = [];
        for (let k = 0; k < 16; k++) { const a = (134 + (k >> 2) * 38 + (k & 3) * 8) * D2R; CAPB.misRing.push(lamp3(wx + Math.cos(a) * (wr + 16), F5(wy + Math.sin(a) * (wr + 16)), 0.05, 2.2, '#FFB347')); } }
    }
    // ======== the deck's lamps, instanced ========
    CAPB.finish = () => {
      const N = CAPB.lamps.length, Q = new Quaternion(), k0 = new Color(0, 0, 0);
      const lens = new InstancedMesh(flat(new CircleGeometry(1, 28)), new MeshBasicMaterial({ toneMapped: false }), Math.max(1, N));
      const halo = new InstancedMesh(flat(new PlaneGeometry(5, 5)), new MeshBasicMaterial({ map: GLOW, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), Math.max(1, N));
      CAPB.lamps.forEach((o, k) => { lens.setMatrixAt(k, new Matrix4().compose(new Vector3(WX(o.x), o.h + 0.45, WZ(o.y)), Q, new Vector3(o.r, 1, o.r))); halo.setMatrixAt(k, new Matrix4().compose(new Vector3(WX(o.x), o.h + 0.9, WZ(o.y)), Q, new Vector3(o.r, 1, o.r))); lens.setColorAt(k, k0); halo.setColorAt(k, k0); });
      lens.frustumCulled = halo.frustumCulled = false; halo.renderOrder = 6; scene.add(lens, halo); CAPB.lens = lens; CAPB.halo = halo;
      // (in bands by height, capBand: the frustum culls the bands out of view)
      for (const [mat, list] of LB) { const by = new Map(); for (const g of list) { if (!g.boundingBox) g.computeBoundingBox(); const b = capBand((g.boundingBox.min.z + g.boundingBox.max.z) / 2 + 1500); if (!by.has(b)) by.set(b, []); by.get(b).push(g); }
        for (const [b, gl] of by) { const m = new Mesh(merge(gl), mat); m.userData.room = 5; m.userData.band = b; if (mat.transparent) m.renderOrder = 7; scene.add(m); } }
      LB.clear();
    };
    // the way up's flasher, on the GO gate's left post (cool white, as every room's way up)
    CAPB.flash = [RO.gate[0][0], RO.gate[0][1], 35];
    CAPB.canI = SIM.SAUCERS.findIndex((q) => q.room === 5 && q.kind === 'can');
    yield 0.862;
    CAPB.finish();
  }
  // each frame: the checklist's ladder and its clip, the radio switches' lamps, the staging hatch as the ball comes up it
  const CHEV_U = new Color('#F2A030'), CHEV_L = new Color('#FFE8B0');      // (the GO trough's arrows, unlit and lit)
  CAPB.update = (w, t, rdt) => {
    if (!CAPm) return;
    const g = w.g, C = g.C, br = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
    const step = (cur, tgt, up, down) => (REDUCED ? tgt : cur < tgt ? Math.min(tgt, cur + rdt / up) : Math.max(tgt, cur - rdt / down));
    if (C) CAPB.ladder.forEach((o, i) => { o.tgt = i < C.rung ? 1 : 0.08; });
    // the D O C K letters (2026-12-06): lit for a lane made; the NEXT SHOT, while a kickback is down (the docking clamps re-arm
    // it), the unlit letters breathe; all four flash as the set is made (the lanes reset under them)
    if (C && CAPB.dock) { const want = SIM.K.DOCK_WIN !== 'level' && g.kick && (!g.kick[0] || !g.kick[1]) && w.phase === 'play', made = t - (C.dockT == null ? -9 : C.dockT) < 1.2;
      CAPB.dock.forEach((o, k) => { const on = made ? (Math.floor(t * 4) % 2 === 0) : !!C.dock[k], v = on ? 1 : want ? 0.25 + 0.35 * br : 0;
        if (o.cur !== v) { o.cur = v; o.m.material = on ? o.on : o.off; o.gl.visible = v > 0.01; o.gl.material.opacity = on ? 0.45 : 0.3 * v; } }); }
    // (trio-div) THE DOCKING PORT's ring: breathing while it is worth shooting (SIM.dockLit), steady while it holds the ball; its
    // kicker's ring lit while the port holds the ball and as it fires, its plunger up through the floor as it fires (w.dportT)
    if (CAPB.port) { const P = CAPB.port, K2 = CAPB.portKick, held = w.hold === SIM.DPORT, on = w.phase === 'play' && SIM.dockLit(w), since = t - (w.dportT == null ? -9 : w.dportT);
      P.cur = step(P.cur, held ? 1 : on ? 0.3 + 0.6 * br : 0.06, 0.06, 0.3); P.ringM.emissiveIntensity = 0.15 + 1.7 * P.cur;
      K2.cur = step(K2.cur, held || (since >= 0 && since < 0.3) ? 1 : 0.06, 0.06, 0.3); K2.ringM.emissiveIntensity = 0.15 + 1.7 * K2.cur;
      K2.pl.position.y = since >= 0 && since < 0.25 ? -5.2 + 14 * Math.sin(Math.PI * since / 0.25) : -5.2; }
    // (trio-div) the bay's C O 2 letters: lit for a lane made, all three flashing as the set is made (the lanes reset under them)
    if (C && CAPB.co2) { const made = t - (C.co2T == null ? -9 : C.co2T) < 1.2, L = C.co2 || [0, 0, 0];
      CAPB.co2.forEach((o, k) => { const on = made ? (Math.floor(t * 4) % 2 === 0) : !!L[k], v = on ? 1 : 0;
        if (o.cur !== v) { o.cur = v; o.m.material = on ? o.on : o.off; o.gl.visible = on; o.gl.material.opacity = 0.45; } }); }
    // (trio-div) THE MISSION RING round the window: four lamps a mission; a passed mission's steady in its grade's colour (the
    // board's), the one running breathing in it, the rest a low amber
    if (CAPB.misRing) { const MR = misOf(w, 5);
      CAPB.misRing.forEach((o, i) => { const k = i >> 2, Mk = SIM.MISSIONS[5][k], pass = !!MR && MR.passed[k] >= 0, run = !!MR && !MR.menu && MR.run === k, col = pass || run ? HALL_GRADE[Mk.grade - 1] : '#FFB347';
        if (o.col !== col) { o.col = col; o.c.set(col); o.dirty = true; } o.tgt = pass ? 1 : run ? 0.35 + 0.65 * br : 0.12; }); }
    let lit = false;
    for (const o of CAPB.lamps) { const was = o.cur; o.cur = step(o.cur, o.tgt, 0.06, 0.14); if (o.cur === was && !o.dirty) continue; o.dirty = false; lit = true;
      CAPB.lens.setColorAt(o.k, ladC.copy(o.c).multiplyScalar(0.18 + 1.1 * o.cur)); CAPB.halo.setColorAt(o.k, ladC.copy(o.c).multiplyScalar(0.55 * o.cur)); }
    if (lit) { CAPB.lens.instanceColor.needsUpdate = true; CAPB.halo.instanceColor.needsUpdate = true; }
    // the clip: down on the ball while the checklist holds it, up otherwise
    { const held = w.hold === SIM.CLIP; CAPB.clip.cur = step(CAPB.clip.cur, held ? 1 : 0, 0.18, 0.25); CAPB.clip.arm.rotation.x = -(1 - CAPB.clip.cur) * 0.6; }
    // the radio switches' lamps: lit once down; breathing over a standing one while Comms (or the exam's first step) wants it
    { const st5 = SIM.misStep ? SIM.misStep(w, 5) : null, want = st5 && st5.part === 'radio' && w.phase !== 'won';
      for (const d of drops) if (d.radioLamp) { const i = drops.indexOf(d), down = !w.drops[i]; d.radioLamp.emissiveIntensity = down ? 1.4 : want ? 0.2 + 0.7 * br : 0.06; } }
    // the canister's cup: its lamp ring lit while the canister will take the ball
    { const c = cans[CAPB.canI]; if (c && c.ringMat) c.ringMat.emissiveIntensity = SIM.canLit(w, CAPB.canI) ? 0.9 + 0.5 * br : 0.12; }
    // the orbit (2026-12-05): the lane's chevrons and the iris's lamps lit while the GO gate is (breathing while the Orbit exam
    // wants it), the iris open while it is lit or a ball rides; the kicker's ring while it holds the ball; the exit opening as
    // the ball comes up its shaft, its lamps and chevrons lit after
    if (CAPB.irisIn) {
      const RO = SIM.RAMP_O, on = w.rail === RO.id, lit = SIM.rocketOpen(w, 2) && w.phase !== 'won', st5 = SIM.misStep ? SIM.misStep(w, 5) : null, want = lit && st5 && st5.part === 'up';
      const kIn = lit ? (want ? 0.55 + 0.45 * br : 0.8) : 0.08;
      for (const m of CAPB.chevIn) { m.material.opacity = 1; m.material.color.lerpColors(CHEV_U, CHEV_L, kIn); }
      for (const o of CAPB.irisLamps) o.tgt = kIn;
      const openIn = lit || (on && w.rs_ < RO.shelfS) ? 1 : 0, openOut = (on && w.rs_ >= RO.holdS - 1 && (w.kickHold >= 0 || w.kickDone)) || (w.rail < 0 && w.fromRail === RO.id && w.t - (w.relT || 0) < 0.6) ? 1 : 0;
      for (const [I, o] of [[CAPB.irisIn, openIn], [CAPB.irisOut, openOut]]) { I.cur = step(I.cur, o, 0.25, 0.4); const dn = Math.min(1, I.cur / 0.3), sw = clamp((I.cur - 0.15) / 0.85, 0, 1); I.blades.forEach((b) => { b.position.y = -3.2 * dn; b.rotation.y = Math.PI / 2 * sw; }); I.glow.material.opacity = (I === CAPB.irisIn ? 0.35 * kIn : 0.45 * I.cur); }
      const held = on && w.kickHold >= 0; CAPB.kick.cur = step(CAPB.kick.cur, held ? 1 : 0, 0.05, 0.3); CAPB.kick.mat.emissiveIntensity = 0.15 + 1.6 * CAPB.kick.cur;
      const recent = w.rail < 0 && w.fromRail === RO.id && w.t - (w.relT || 0) < 2.5, kOut = recent || openOut ? 0.6 + 0.4 * br : 0.1;
      for (const o of CAPB.exitLamps) o.tgt = kOut; for (const m of CAPB.chevOut) m.material.opacity = 0.12 + 0.8 * kOut;
    }
    // the staging hatch: lit as the ball comes up it
    { const r = SIM.RAMP_T, up = w.rail === r.id && w.room === 5 && r.L - w.rs_ < 120, fl = g.stageAt != null && w.t - g.stageAt < SIM.K.FLOAT_T && w.room === 5; CAPB.hatchK = step(CAPB.hatchK || 0, up || fl ? 1 : 0, 0.08, 0.5); CAPB.hatchGlow.material.opacity = 0.1 + 0.5 * CAPB.hatchK; }
  };
  yield 0.871;
  // ============================================================
  // THE GYM AS A BUILDING (2026-12-01; play.js GP and GYM, the brief's Updates 53-55: the owner's 3D plan with his curves
  // and his loop, iCloud source-assets/vpinball/sketches/2026-12-01-gym-building/gymscene2.js). Two floors: the gym floor
  // (the flippers) and THE BALCONY (GP.deck out from the wall), a cream wall with a blue dado band and a dark rubber
  // walkway, up the right side under THE RUNNING TRACK (a banked terracotta ribbon, white lanes and lips, a wooden railing
  // on its inner edge) and along the top to THE PIER, where THE STOPWATCH stands over its scoop. On the left THE CLIMBING
  // FRAME, THE VAULTING BOX with its round nose, and THE WALL BARS bent along a bay whose face runs on from the nose in one
  // S down to the outlane. Every outline is the physics' own (SIM.GP, SIM.GYM, SIM.TRACK, SIM.BAYF); the ball rides the
  // track's own X, Y, Z. (The lifting platform under the bumpers is painted into the floor: applyBase.)
  // ============================================================
  const GYMB = { lamps: [], o2: [], face: null, faceGlow: null }, C_GREEN = '#57D38C', C_RED = '#E0574A';
  // the gym's next shot, the owner's rule (one shot lit at every beat): the menu open, nothing on the floor; a mission
  // running, its step's part; the gate earned, the climbing ramp; else the start shot, the running track. (2026-12-07: a
  // step that counts only from the flippers, Circuit's vault, lights when it can count, the ball back at the flippers;
  // while the ball comes back from the pennant nothing is lit, as with the menu open)
  const gymPart = (w) => { const M = w.g.M && w.g.M[0]; if (!M || w.phase === 'won' || M.menu) return ''; const st = SIM.misStep ? SIM.misStep(w, 0) : null; return st ? (st.aimed && M.wait ? '' : st.part) : SIM.gateOpen(w) || w.g.gateAt >= 0 ? 'up' : 'start'; };
  if (GS) {
    const LB = new Map(), lput = (mat, geo) => { if (!LB.has(mat)) LB.set(mat, []); LB.get(mat).push(geo); return geo; };
    const DK = GPm.deck, TR = SIM.TRACK, V = GPm.vault;
    const cream = std({ color: 0xE3D6B8, roughness: 0.6 }), band = std({ color: 0x4A86A8, roughness: 0.55 }), walk = std({ color: 0x3D4F57, roughness: 0.72 });
    const wood = std({ color: 0xC4904F, roughness: 0.5 }), woodMd = std({ color: 0xB98447, roughness: 0.5 }), woodDk = std({ color: 0x8C5A2B, roughness: 0.55 });
    const leather = std({ color: 0x7A4A2A, roughness: 0.62 }), lip = std({ color: 0xF3F0E9, roughness: 0.32 }), steelDk = std({ color: 0x3B464D, roughness: 0.4, metalness: 0.7 });
    const fp = (mat, poly, y0, y1, bev, opts) => { const g = new GB(); filletPrism(g, poly, y0, y1, bev, opts); return lput(mat, g.geo()); };
    const tube = (mat, pts, r, seg) => { const g = new GB(); tube3(g, pts, r, seg || 8, { caps: true }); return lput(mat, g.geo()); };
    const sweep = (mat, plan, prof) => { const g = new GB(); sweepFaces(g, plan, prof); return lput(mat, g.geo()); };
    // a polyline thickened to w, its ends round (the model's)
    const thick = (pl, w) => { const hw = w / 2, L = [], Rr = [], nz = (v) => { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; };
      for (let i = 0; i < pl.length; i++) { const p = pl[i], d1 = i > 0 ? nz([p[0] - pl[i - 1][0], p[1] - pl[i - 1][1]]) : null, d2 = i < pl.length - 1 ? nz([pl[i + 1][0] - p[0], pl[i + 1][1] - p[1]]) : null;
        const d = d1 && d2 ? nz([d1[0] + d2[0], d1[1] + d2[1]]) : d1 || d2, nr = [-d[1], d[0]]; let k = 1; if (d1 && d2) k = 1 / Math.max(0.35, nr[0] * -d1[1] + nr[1] * d1[0]);
        L.push([p[0] + nr[0] * hw * k, p[1] + nr[1] * hw * k]); Rr.push([p[0] - nr[0] * hw * k, p[1] - nr[1] * hw * k]); }
      const cap = (p, d, bk) => { const nr = [-d[1], d[0]], o = []; for (let s2 = 1; s2 < 8; s2++) { const t2 = Math.PI * s2 / 8, c2 = Math.cos(t2), si = Math.sin(t2); o.push(bk ? [p[0] - hw * nr[0] * c2 - hw * d[0] * si, p[1] - hw * nr[1] * c2 - hw * d[1] * si] : [p[0] + hw * nr[0] * c2 + hw * d[0] * si, p[1] + hw * nr[1] * c2 + hw * d[1] * si]); } return o; };
      const e = pl.length - 1, de = nz([pl[e][0] - pl[e - 1][0], pl[e][1] - pl[e - 1][1]]), ds0 = nz([pl[1][0] - pl[0][0], pl[1][1] - pl[0][1]]);
      return [...L, ...cap(pl[e], de, false), ...Rr.reverse(), ...cap(pl[0], ds0, true)]; };
    // a band painted flush along a wall's face (0.05 to 0.75 proud: nothing a ball could strike), from h0 up to h1
    const faceBand = (mat, path, poly, h0, h1) => { const L = laterals(path, false), m = path.length >> 1, sg = inPoly(poly, path[m][0] + L[m][2] * 2, path[m][1] + L[m][3] * 2) ? -1 : 1; sweep(mat, path, () => boxProf(0.35, h0, h1, sg * 0.4)); };
    // printed words: cream on a dark band (over 6.7:1 on any ground), as the tank's
    const word3 = (text, x, y, h, cap, rot) => {
      const c = cv(256, 64), g = c.getContext('2d'); g.font = '800 40px AscentInter, Inter, sans-serif';
      const tw = g.measureText(text).width + text.length * 6; c.width = Math.ceil(tw + 36);
      const g2 = c.getContext('2d'); g2.fillStyle = 'rgba(7,10,19,0.82)'; g2.beginPath(); g2.roundRect(2, 6, c.width - 4, 52, 10); g2.fill();
      g2.font = '800 40px AscentInter, Inter, sans-serif'; g2.fillStyle = '#FFF3DC'; g2.textBaseline = 'middle'; let px = 18; for (const ch of text) { g2.fillText(ch, px, 33); px += g2.measureText(ch).width + 6; }
      const t = ctex(c); t.anisotropy = maxAniso;
      const m = new Mesh(flat(new PlaneGeometry((cap * c.width) / 40, (cap * 64) / 40)), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new Color(0.92, 0.92, 0.92), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.rotation.y = rot || 0; m.position.set(WX(x), h + 0.6, WZ(y)); m.renderOrder = 5; scene.add(m); return m;
    };
    // a lamp of the balcony's own (the floor's inserts are under it): a lens and its halo, lit by GYMB.update
    const lamp3 = (x, y, h, r, col) => {
      const c = new Color(col), mat = new MeshBasicMaterial({ color: c.clone().multiplyScalar(0.18), toneMapped: false });
      const lens = new Mesh(flat(new CircleGeometry(r, 24)), mat); lens.position.set(WX(x), h + 0.4, WZ(y)); scene.add(lens);
      const glow = new Mesh(flat(new PlaneGeometry(r * 5, r * 5)), glowMat(col, 0)); glow.position.set(WX(x), h + 0.9, WZ(y)); glow.renderOrder = 6; scene.add(glow);
      put('chrome', placed(flat(new TorusGeometry(r + 0.9, 0.8, 6, 24)), x, y, h + 0.3));
      inv('lamp', x, y, 'balcony lamp');
      const o = { mat, glow, c, cur: 0, tgt: 0 }; GYMB.lamps.push(o); return o;
    };

    // ======== THE BALCONY: a cream wall, its dado band, its walkway; the pier at its top ========
    fp(cream, GS.balcony, 0, DK - 4, 2.5);
    fp(walk, GS.balcony, DK - 4, DK, 1.2);
    faceBand(band, GYMm.face.concat(GYMm.pier), GS.balcony, 13, 19);
    castShadow((c) => { c.beginPath(); GS.balcony.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, DK, 0.6, null, G1(300));
    inv('guide', 520, G1(300), 'balcony'); inv('guide', 300, G1(120), 'pier');
    // the pier's sides on its walkway (the physics' floor-1 walls): low steel lips, the left one either side of the stopwatch
    for (const [x, a, b] of [[GPm.pier.x0 + 2, 12, GPm.dial[1] - GPm.dial[2] - 2], [GPm.pier.x0 + 2, GPm.dial[1] + GPm.dial[2] + 2, GPm.pier.edge - 1], [GPm.pier.x1, 100, GPm.pier.edge - 14]])
      if (b > a) { sweep(steelDk, [[x, G1(a)], [x, G1(b)]], () => boxProf(1.6, DK, DK + 7)); tube(M.satin, [[x, G1(a), DK + 7], [x, G1(b), DK + 7]], 1.7); }
    // the tank's drain coming down through the slab's gap onto the pier: a clear chute, chrome along its sides
    { const pts = [[300, 1990, SLAB_H + 4], [300, 2013, DK + 1]], hw = 34;
      fp(std({ color: 0xCFEFF5, roughness: 0.1, transparent: true, opacity: 0.32, depthWrite: false }), [[300 - hw, 1990], [300 + hw, 1990], [300 + hw, 2013], [300 - hw, 2013]], DK + 0.5, DK + 1.6, 0.6);
      for (const sd of [-1, 1]) tube(M.chrome, pts.map(([x, y, h]) => [x + sd * (hw - 2), y, h + 8]), 1.7); }

    // ======== THE RUNNING TRACK: a terracotta ribbon on the track's own path, banked gently, its mouth flared to the gate ========
    {
      const tp = rp(TR, 3), n = tp.length, P = tp.map((p) => new Vector3(WX(p[0]), p[2], WZ(p[1])));
      const Tp = P.map((p, i) => P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).setY(0).normalize());
      const T3 = P.map((p, i) => P[Math.min(n - 1, i + 1)].clone().sub(P[Math.max(0, i - 1)]).normalize());
      const side = (t) => new Vector3(t.z, 0, -t.x).normalize();
      // banked into its turns, at most 0.18 (the model's): its edges stay above the walkway (the bed is GP.deck + 5)
      let bank = P.map((p, i) => clamp(Tp[Math.min(n - 1, i + 3)].clone().sub(Tp[Math.max(0, i - 3)]).dot(side(Tp[i])) * 0.9, -0.18, 0.18) * clamp((p.y - 2) / 18, 0, 1));
      for (let k = 0; k < 3; k++) bank = bank.map((b, i) => (bank[Math.max(0, i - 1)] + b + bank[Math.min(n - 1, i + 1)]) / 3);
      // its half width: the mouth's (the gate's posts) along the side rails, the skirts' to where it clears the floor, then 22
      const hwAt = (s) => (s < TR.side ? TR.mouth - (TR.mouth - TR.skirtW) * s / TR.side : s < TR.lowIn ? TR.skirtW : TR.skirtW - (TR.skirtW - 22) * ss(TR.lowIn, TR.lowIn + 40, s));
      const UPV = new Vector3(0, 1, 0), Lp = [], Rp = [], N = [];
      for (let i = 0; i < n; i++) {
        const s = side(Tp[i]), hw = hwAt(tp[i][3]), b = bank[i];
        Lp.push(P[i].clone().addScaledVector(s, hw).addScaledVector(UPV, -hw * b)); Rp.push(P[i].clone().addScaledVector(s, -hw).addScaledVector(UPV, hw * b));
        const nn = new Vector3().crossVectors(T3[i], Lp[i].clone().sub(Rp[i])).normalize(); if (nn.y < 0) nn.negate(); N.push(nn);
      }
      // the bed: terracotta, three white lane lines, a fine grain (value, not line)
      const tc = cv(256, 512), tg = tc.getContext('2d'); tg.fillStyle = '#B4462F'; tg.fillRect(0, 0, 256, 512);
      let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
      for (let i = 0; i < 1400; i++) { tg.fillStyle = 'rgba(' + (rnd() < 0.5 ? '255,200,170' : '60,10,0') + ',' + (0.05 + rnd() * 0.07) + ')'; tg.fillRect(rnd() * 256, rnd() * 512, 2, 2); }
      tg.fillStyle = '#F4EFE6'; for (const u of [0.07, 0.5, 0.93]) tg.fillRect(u * 256 - 4, 0, 8, 512);
      const tt = ctex(tc); tt.wrapS = tt.wrapT = RepeatWrapping; tt.anisotropy = maxAniso;
      const top = new GB(), under = new GB();
      for (let i = 0; i < n; i++) {
        const v = tp[i][3] / 120, hw = hwAt(tp[i][3]), u0 = 0.5 - hw / 44, u1 = 0.5 + hw / 44;
        top.v(Lp[i].x, Lp[i].y, Lp[i].z, N[i].x, N[i].y, N[i].z, u0, v); top.v(Rp[i].x, Rp[i].y, Rp[i].z, N[i].x, N[i].y, N[i].z, u1, v);
        if (i) { const k = 2 * i; top.quad(k - 2, k - 1, k + 1, k); }
      }
      lput(std({ map: tt, roughness: 0.75 }), top.geo());
      // its underside and its edges (down to the walkway where it lies on the balcony)
      for (let i = 0; i < n; i++) {
        const lo = tp[i][3] >= SIM.GYM.deckS ? DK + 0.2 : null;
        const l2 = Lp[i].clone(), r2 = Rp[i].clone(); l2.y = lo != null ? lo : l2.y - 3; r2.y = lo != null ? lo : r2.y - 3;
        const sL = side(Tp[i]);
        under.v(l2.x, l2.y, l2.z, 0, -1, 0); under.v(r2.x, r2.y, r2.z, 0, -1, 0);
        under.v(Lp[i].x, Lp[i].y, Lp[i].z, sL.x, 0, sL.z); under.v(l2.x, l2.y, l2.z, sL.x, 0, sL.z);
        under.v(Rp[i].x, Rp[i].y, Rp[i].z, -sL.x, 0, -sL.z); under.v(r2.x, r2.y, r2.z, -sL.x, 0, -sL.z);
        if (i) { const k = 6 * i, j = k - 6; under.quad(j, j + 1, k + 1, k); under.quad(j + 2, j + 3, k + 3, k + 2); under.quad(j + 4, j + 5, k + 5, k + 4); }
      }
      lput(steelDk, under.geo());
      // white lips on both edges, from where its side plates (the skirts) end
      const sLip = TR.lowIn - 14;
      for (const E of [Lp, Rp]) {
        const ids = []; for (let i = 0; i < n; i++) if (tp[i][3] >= sLip) ids.push(i);
        const plan = ids.map((i) => [E[i].x + 300, E[i].z + 1500]);
        sweep(lip, plan, (k) => boxProf(0.9, E[ids[k]].y - 0.5, E[ids[k]].y + 8.5));
        tube(lip, ids.map((i) => [E[i].x + 300, E[i].z + 1500, E[i].y + 8.5]), 1.6, 8);
      }
      // the balcony's railing on its inner edge, over the gym floor: posts on the lip, a wooden handrail
      { const ids = []; for (let i = 0; i < n; i++) if (tp[i][3] >= SIM.GYM.deckS - 6 && tp[i][3] <= TR.L - 30) ids.push(i);
        const top2 = ids.map((i) => [Lp[i].x + 300, Lp[i].z + 1500, Lp[i].y + 23]);
        tube(wood, top2, 1.8, 8);
        let acc = 99; for (let k = 0; k < ids.length; k++) { if (k) acc += Math.hypot(top2[k][0] - top2[k - 1][0], top2[k][1] - top2[k - 1][1]); if (acc >= 34 || k === ids.length - 1) { acc = 0; tube(wood, [[top2[k][0], top2[k][1], top2[k][2] - 14], top2[k]], 1.4, 6); } } }
      // the finish line: chequers across the bed, a little short of the stopwatch
      { let i = 0; while (i < n - 3 && tp[i][3] < TR.L - 70) i++;
        const cc = cv(256, 64), cg = cc.getContext('2d'); for (let a = 0; a < 16; a++) for (let b = 0; b < 4; b++) { cg.fillStyle = (a + b) % 2 ? '#141414' : '#F4F1EA'; cg.fillRect(a * 16, b * 16, 16, 16); }
        const g = new GB(), q = (p, nn, u, v) => g.v(p.x + nn.x * 0.4, p.y + nn.y * 0.4, p.z + nn.z * 0.4, nn.x, nn.y, nn.z, u, v);
        const a0 = q(Lp[i - 2], N[i - 2], 0, 0), b0 = q(Rp[i - 2], N[i - 2], 1, 0), b1 = q(Rp[i + 2], N[i + 2], 1, 1), a1 = q(Lp[i + 2], N[i + 2], 0, 1); g.quad(a0, b0, b1, a1);
        const m = new Mesh(g.geo(), std({ map: ctex(cc), roughness: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.renderOrder = 2; scene.add(m); }
      // where it climbs off the floor: its sides are the physics' (the side rails at the gate, the skirts to where it clears
      // a ball), plates down to the floor, in the balcony's cream; past them it hangs over open floor (a ball rolls under
      // it there), so its one column stands on the weight bay's hood, a wall in the physics
      solidRamp(TR, { mat: 'gymCream', noFlap: true });
      { const hood = SIM.DRAW.walls.find((wl) => wl.kind === 'hood' && SIM.roomOf(wl.pts[0][1]) === 0);
        if (hood) { const e = hood.pts.reduce((a, p) => (p[0] < a[0] ? p : a));
          let bi = -1, bd = 1e9; for (let i = 0; i < n; i++) { if (tp[i][3] < TR.lowIn || tp[i][3] > SIM.GYM.deckS) continue; const d = Math.hypot(Rp[i].x + 300 - e[0], Rp[i].z + 1500 - e[1]); if (d < bd) { bd = d; bi = i; } }
          if (bi >= 0 && bd < 40) { const top3 = Rp[bi].y - 3;
            put('steel', placed(new CylinderGeometry(3.2, 3.2, top3, 14), e[0], e[1], top3 / 2)); put('steel', placed(new CylinderGeometry(6, 6, 2, 16), e[0], e[1], 1));
            tube(M.steel, [[e[0], e[1], top3 - 1], [Rp[bi].x + 300 + (P[bi].x - Rp[bi].x) * 0.2, Rp[bi].z + 1500 + (P[bi].z - Rp[bi].z) * 0.2, top3 - 1]], 2.2, 8);
            inv('post', e[0], e[1], 'track column (on the hood)'); } } }
      for (let i = 1; i < n; i++) { const a = tp[i - 1], b = tp[i]; if (b[3] < SIM.GYM.deckS + 10) shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + 4, 2 * hwAt(b[3]) + 6, 0.55]); }
      inv('guide', TR.X[TR.n >> 1], TR.Y[TR.n >> 1], 'running track');
    }

    // ======== THE STOPWATCH at the finish: a chrome case, its dial (lit while the mission menu is open), its crown ========
    {
      const [sx, sly, sr] = GPm.dial, sy = G1(sly);
      const dc = cv(256, 256), dg = dc.getContext('2d');
      // (its 60 toward its crown, which points left, over the climbing frame: up the pier a fall from the tank meets only the case)
      dg.translate(128, 128); dg.rotate(-Math.PI / 2); dg.translate(-128, -128);
      const fg = dg.createRadialGradient(110, 104, 8, 128, 128, 126); fg.addColorStop(0, '#FFFBF2'); fg.addColorStop(0.85, '#F1EBDD'); fg.addColorStop(1, '#C9C1AE');
      dg.fillStyle = fg; dg.beginPath(); dg.arc(128, 128, 124, 0, Math.PI * 2); dg.fill();
      dg.fillStyle = '#1C1C1E'; for (let k = 0; k < 60; k++) { dg.save(); dg.translate(128, 128); dg.rotate(k / 60 * Math.PI * 2); dg.fillRect(-(k % 5 ? 1 : 2.5), -118, k % 5 ? 2 : 5, k % 5 ? 10 : 22); dg.restore(); }
      dg.font = '700 26px AscentInter, Inter, sans-serif'; dg.textAlign = 'center'; dg.textBaseline = 'middle';
      [[60, 0], [15, 90], [30, 180], [45, 270]].forEach(([v, a]) => { const r = a * Math.PI / 180; dg.fillText(String(v), 128 + Math.sin(r) * 74, 128 - Math.cos(r) * 74); });
      dg.save(); dg.translate(128, 128); dg.rotate(2.2); dg.fillStyle = '#C8362C'; dg.beginPath(); dg.moveTo(-3, 14); dg.lineTo(0, -104); dg.lineTo(3, 14); dg.closePath(); dg.fill(); dg.restore();
      dg.fillStyle = '#C8362C'; dg.beginPath(); dg.arc(128, 128, 9, 0, Math.PI * 2); dg.fill();
      const ft = ctex(dc); ft.anisotropy = maxAniso;
      put('chrome', placed(new CylinderGeometry(sr - 0.5, sr, 9, 48), sx, sy, DK + 4.5));
      put('chrome', placed(flat(new TorusGeometry(sr - 3, 2, 10, 48)), sx, sy, DK + 9));
      const fm = std({ map: ft, emissive: 0xFFF4D8, emissiveMap: ft, emissiveIntensity: 0.12, roughness: 0.3 });
      const face = new Mesh(flat(new CircleGeometry(sr - 5, 48)), fm); face.position.set(WX(sx), DK + 9.15, WZ(sy)); scene.add(face);
      const glass = new Mesh(new SphereGeometry(sr - 4, 32, 8, 0, Math.PI * 2, 0, 0.5), std({ color: 0xFFFFFF, roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false })); glass.scale.y = 0.35; glass.position.set(WX(sx), DK + 8.6, WZ(sy)); glass.renderOrder = 4; scene.add(glass);
      put('chrome', placed(new CylinderGeometry(5, 5, 9, 20).rotateZ(Math.PI / 2), sx - sr - 4, sy, DK + 4.5));
      put('chrome', placed(new TorusGeometry(6, 1.6, 10, 24).rotateY(Math.PI / 2), sx - sr - 13, sy, DK + 5));
      const fgl = new Mesh(flat(new PlaneGeometry(sr * 3.4, sr * 3.4)), glowMat('#FFF1C8', 0)); fgl.position.set(WX(sx), DK + 10, WZ(sy)); fgl.renderOrder = 6; scene.add(fgl);
      GYMB.face = fm; GYMB.faceGlow = fgl;
      castShadow((c) => { c.beginPath(); c.arc(sx, sy, sr, 0, Math.PI * 2); c.fill(); }, DK + 9, 0.5, null, sy);
      word3('FINISH', 282, G1(131), DK, 6.5);
      inv('moving', sx, sy, 'stopwatch');
    }

    // ======== THE CLIMBING FRAME (top left): a timber block, slats across its top ========
    fp(wood, GS.frame, 0, 34, 3);
    for (let y = GS.frame[0][1] + 12; y < GS.frame[2][1] - 4; y += 18) fp(woodDk, [[GS.frame[0][0] + 4, y], [GS.frame[1][0] - 2, y], [GS.frame[1][0] - 2, y + 5], [GS.frame[0][0] + 4, y + 5]], 34, 35.5, 0.6);
    castShadow((c) => c.fillRect(GS.frame[0][0], GS.frame[0][1], GS.frame[1][0] - GS.frame[0][0], GS.frame[2][1] - GS.frame[0][1]), 34, 0.5, null, G1(100));
    inv('guide', 140, G1(100), 'climbing frame');

    // ======== THE VAULTING BOX: five stacked wooden sections, a leather top, VAULT printed on it ========
    {
      // from the floor: two sections on the physics' outline (the ball's middle meets these), three stepping in
      const VL = GS.VL, secs = [[0, 8, VL[4][2]], [8, 16, VL[4][2]], [16, 24, VL[3][2]], [24, 32, VL[2][2]], [32, 40, VL[1][2]]];
      secs.forEach(([a, b, poly], k) => fp(k % 2 ? wood : woodMd, poly, a, b, k === 4 ? 2.4 : 1.2));
      fp(leather, GS.VL[0][2], 40, 46, 4, { dome: 0.3 });
      castShadow((c) => { const P = GS.VL[4][2]; c.beginPath(); P.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, 46, 0.55, null, G1(V.cy));
      word3('VAULT', V.cx, G1(V.cy + 72), 46, 7.5);
      inv('guide', V.cx, G1(V.cy), 'vaulting box');
    }

    // ======== THE WALL BARS: the bay along the left wall, its face one S from the vault's nose to the outlane ========
    {
      const BF = GS.bayF, along = (i) => { const a = BF[Math.max(0, i - 1)], b = BF[Math.min(BF.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const outN = (i) => { const [tx, ty] = along(i); return [ty, -tx]; };      // the face's normal, out into the gym
      const atY = (y) => BF.reduce((bi, p, i) => (Math.abs(p[1] - y) < Math.abs(BF[bi][1] - y) ? i : bi), 0);
      fp(cream, GS.bay, 0, 26, 2.5);
      fp(wood, GS.bay, 26, 30, 1.2);
      // the blue band along its face, where it shows below the vault
      faceBand(band, BF.slice(atY(G1(404))), GS.bay, 11, 17);
      // the wall bars: two rails following the face, rungs across, bent along the S
      for (const [ya, yb] of [[200, 380], [436, 686]]) {
        const j0 = atY(G1(ya)), j1 = atY(G1(yb)), rail = (d) => BF.slice(j0, j1 + 1).map((p, k) => { const [nx, ny] = outN(j0 + k); return [p[0] - nx * d, p[1] - ny * d]; });
        const A = rail(7), B = rail(33);
        for (const Rl of [A, B]) fp(woodDk, thick(Rl, 5), 30, 36, 1.6);
        let acc = 0; for (let k = 1; k < A.length; k++) { acc += Math.hypot(A[k][0] - A[k - 1][0], A[k][1] - A[k - 1][1]); if (acc >= 17) { acc = 0; tube(wood, [[A[k][0], A[k][1], 34], [B[k][0], B[k][1], 34]], 2.2, 8); } }
      }
      // its tail is the outlane's deflector: a white rubber band from where the face turns in, round the nose to the wall
      { const tail = BF.slice(atY(G1(672))).concat([[40, BF[BF.length - 1][1] + 28]]);
        tube(M.rubber, tail.map(([x, y]) => [x, y, 11]), 2.8, 10);
        for (const p of [tail[0], BF[BF.length - 1]]) { put('chrome', placed(new CylinderGeometry(2.4, 2.4, 26, 12), p[0], p[1], 13)); acorn(p[0], p[1], 26, 3.3); } }
      castShadow((c) => { c.beginPath(); GS.bay.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, 30, 0.55, null, G1(550));
      inv('guide', 90, G1(550), 'wall bars');
    }

    // ======== THE OXYGEN GAUGE, on the balcony's walkway beside the track (the painted clock is under the balcony now) ========
    {
      const ox = 527, oy = G1(310);
      put('dark', placed(new CylinderGeometry(27, 27, 1, 40), ox, oy, DK + 0.5));
      put('chrome', placed(flat(new TorusGeometry(27.5, 1.6, 8, 40)), ox, oy, DK + 1));
      GYMB.o2 = Array.from({ length: 12 }, (_, i) => lamp3(ox + Math.sin(i * Math.PI / 6) * 20, oy - Math.cos(i * Math.PI / 6) * 20, DK + 1, 3.4, C_GREEN));
      word3('OXYGEN', ox, oy + 40, DK, 6);
    }

    // ======== merge ========
    for (const [mat, list] of LB) { const m = new Mesh(merge(list), mat); if (mat.transparent) m.renderOrder = 7; scene.add(m); }
  }
  // each frame: the balcony's lamps (the oxygen gauge), the stopwatch's dial, the scoop's ring
  GYMB.update = (w, t, rdt) => {
    if (!GS) return;
    const M = w.g.M && w.g.M[0], part = gymPart(w), br = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6);
    const o2 = Math.max(0, w.g.o2), nO = Math.ceil(o2 / (SIM.K.O2_MAX / 12) - 1e-6), low = o2 <= SIM.K.O2_LOW && w.phase !== 'won', bo = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
    GYMB.o2.forEach((o, i) => { o.tgt = i < nO ? (low && i === nO - 1 ? bo : 1) : 0; o.col = low ? C_RED : C_GREEN; });
    for (const o of GYMB.lamps) {
      o.cur = REDUCED ? o.tgt : o.cur < o.tgt ? Math.min(o.tgt, o.cur + rdt / 0.06) : Math.max(o.tgt, o.cur - rdt / 0.14);
      if (o.col && o.col !== o.colNow) { o.colNow = o.col; o.c.set(o.col); o.glow.material.color.set(o.col); }
      o.mat.color.copy(o.c).multiplyScalar(0.18 + 1.1 * o.cur); o.glow.material.opacity = 0.55 * o.cur;
    }
    // the stopwatch is active while its menu is open (the ball in its scoop): its dial lit, a warm halo over it
    const menu = !!(M && M.menu), fT = menu ? 0.8 + 0.2 * br : 0.12;
    GYMB.faceK = GYMB.faceK == null ? fT : REDUCED ? fT : GYMB.faceK + clamp(fT - GYMB.faceK, -rdt / 0.2, rdt / 0.1);
    if (GYMB.face) { GYMB.face.emissiveIntensity = GYMB.faceK; GYMB.faceGlow.material.opacity = 0.45 * clamp((GYMB.faceK - 0.12) / 0.8, 0, 1); }
    // the scoop's ring: the finish, the next shot's target while the track is (it breathes), steady while the menu is open
    const cw = cans[SIM.WATCH]; if (cw && cw.ringMat) { const v = part === 'start' || part === 'lap' ? br : menu ? 1 : 0.1; cw.ringMat.emissiveIntensity = 0.15 + 1.2 * v; cw.glow.material.opacity = 0.4 * v; }
  };


  yield 0.882;
  // ============================================================
  // MOVING PARTS: flippers, the plunger, the ball
  // ============================================================
  const flippers = SIM.FL.map((f) => {
    const k = Math.asin((f.r1 - f.r2) / f.len), out = [];
    for (let j = 0; j <= 14; j++) { const a = Math.PI / 2 + k + (Math.PI - 2 * k) * j / 14; out.push([Math.cos(a) * f.r1, Math.sin(a) * f.r1]); }
    for (let j = 0; j <= 10; j++) { const a = -Math.PI / 2 - k + (Math.PI + 2 * k) * j / 10; out.push([f.len + Math.cos(a) * f.r2, Math.sin(a) * f.r2]); }
    const shape = out.map((p) => [p[0] + 300, p[1] + 1500]);
    const g = new Group(); g.position.set(WX(f.px), 0, WZ(f.py)); scene.add(g);
    // MOULDED (2026-11-30): the bat's top edge is rounded over and clear-coated, so a band of light runs round it and the
    // top reads as a solid's (a flat top read as a white cut-out); the rubber sits in its groove; a washer, a hex nut and a
    // domed acorn on the pivot
    const bodyMat = rimShade(new MeshPhysicalMaterial({ color: 0xF6F2EA, roughness: 0.36, clearcoat: 0.8, clearcoatRoughness: 0.1, emissive: 0xFFFFFF, emissiveIntensity: 0 }), 0.4);
    const bg = new GB(); filletPrism(bg, grow(shape, -3.5), 3, 21, 3.2, { steps: 6, dome: 0.62 }); g.add(new Mesh(bg.geo(), bodyMat));
    const rb = grow(shape, -3.2); const rg = new GB(); tube3(rg, rb.concat([rb[0]]).map((p) => [p[0], p[1], 12]), 3.4, 10); g.add(new Mesh(rg.geo(), M.rubberRed));
    g.add(new Mesh(merge([new CylinderGeometry(6.6, 6.8, 1.2, 28).translate(0, 21.4, 0), new CylinderGeometry(4.8, 4.8, 2.8, 6).translate(0, 23.4, 0),
      new SphereGeometry(4.0, 18, 9, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 24.8, 0)]), M.chrome));
    // (SHADOWS: its painted shadow only the contact under it, tight; the shadow map casts the rest)
    const fo = SHD.on ? 0 : 12, blob = new Group(); blob.position.set(WX(f.px) + LX * fo, 0.45, WZ(f.py) + LY * fo); scene.add(blob);
    const bmh = new Mesh(flat(new PlaneGeometry(f.len + (SHD.on ? 16 : 44), SHD.on ? 24 : 44)), M.blob); bmh.position.x = f.len / 2; blob.add(bmh);
    put('satin', placed(new CylinderGeometry(9, 9, 1.4, 20), f.px, f.py, 0.7));
    inv('moving', f.px, f.py, 'flipper');
    return { g, blob, bodyMat };
  });
  // the kickbacks: a red plunger tip in each outlane's floor, rising as it fires
  const kickers = SIM.KICKS.map((Q) => {
    const g = new Group(); g.position.set(WX(Q.x), 0, WZ(Q.y + 30)); scene.add(g);
    const tip = new Mesh(new CylinderGeometry(7, 7, 6, 18).rotateX(Math.PI / 2), std({ color: 0xC8301E, roughness: 0.3 })); tip.position.set(0, R, 0); g.add(tip);
    const rod = new Mesh(new CylinderGeometry(2.4, 2.4, 14, 10).rotateX(Math.PI / 2), M.chrome); rod.position.set(0, R, 10); g.add(rod);
    if (!(SIM.HOUSE_ROOMS || []).includes(Q.room)) put('gun', placed(new BoxGeometry(22, 14, 16), Q.x, Q.y + 50, 7));      // (in a flipper house's room it is inside the house)
    inv('moving', Q.x, Q.y, 'kickback');
    return { g, Q };
  });
  const plunger = new Group(); scene.add(plunger);
  {
    const x = SIM.TUBE.X[0], y0 = SIM.TUBE.Y[0] + R + 1;
    const tip = new Mesh(new CylinderGeometry(9, 9, 6, 20).rotateX(Math.PI / 2), M.dark); tip.position.set(WX(x), R, WZ(y0 + 3)); plunger.add(tip);
    // the rod ends inside the cabinet even at a full pull (26): its knob, out past the cabinet's front, hung under the
    // lockdown bar like a stray bead head-on, and showed through the phone's plunger button onto its icon (2026-11-27).
    // The pull reads from the spring and the rod, and the six power lamps.
    const rodEnd = APRON_Y1 - 14;
    const rod = new Mesh(new CylinderGeometry(2.6, 2.6, rodEnd - y0, 10).rotateX(Math.PI / 2), M.chrome); rod.position.set(WX(x), R, WZ((y0 + rodEnd) / 2)); plunger.add(rod);
    const sp = new GB(); const coil = []; for (let k = 0; k <= 120; k++) { const t = k / 120, a = t * Math.PI * 2 * 9; coil.push([x + Math.cos(a) * 6, y0 + 8 + t * 30, R + Math.sin(a) * 6]); }
    tube3(sp, coil, 1.1, 5); plunger.add(new Mesh(sp.geo(), M.chrome));
    inv('moving', x, SIM.TUBE.Y[0], 'plunger');
  }
  const ball = new Mesh(new SphereGeometry(R, 40, 28), M.ball); scene.add(ball);
  const ballBlob = new Mesh(flat(new PlaneGeometry(1, 1)), M.blob.clone()); scene.add(ballBlob);
  const ballFall = { h: null, v: 0, x: 0, y: 0 };

  yield 0.886;
  // ============================================================
  // THE HEIGHT LADDER: a lamp a metre up the cabinet's left side, the whole
  // machine, lit to the best height reached; the top is a gold lamp at the
  // hatch. It reads like a thermometer: how far you have come, how far to go.
  // ============================================================
  // (to 60 m since the rocket, 2026-11-29: the training centre's top, 30 m, is a gold lamp of its own, the Astronaut's)
  const NLAD = Math.round((SIM.FOOT_Y - (SIM.ROCKET_TOP != null ? SIM.ROCKET_TOP : 0)) / 100), ladY = (m) => 3000 - m * 100, TOPY = ladY(NLAD) - 48, RANK_M = 30;
  const ladGeo = flat(new CircleGeometry(1, 28)), ladGlowGeo = flat(new PlaneGeometry(2, 2));
  const ladOn = new InstancedMesh(ladGeo, new MeshBasicMaterial({ map: JEWEL, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), NLAD + 1);
  const ladGlow = new InstancedMesh(ladGlowGeo, new MeshBasicMaterial({ map: GLOW, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), NLAD + 1);
  ladOn.frustumCulled = ladGlow.frustumCulled = false; ladGlow.renderOrder = 2; if (CABINET) scene.add(ladOn, ladGlow);      // (no cabinet, no ladder: 2026-12-01)
  const LAD = [];
  for (let m = 1; m <= NLAD + 1; m++) {
    const top = m === NLAD + 1, rank = !top && m === RANK_M && NLAD > RANK_M, y = top ? TOPY : ladY(m), r = top || rank ? 10 : m % 5 === 0 ? 6.4 : 5;
    ladOn.setMatrixAt(m - 1, new Matrix4().compose(new Vector3(WX(LADDER_X), CAB_H + 0.4, WZ(y)), new Quaternion(), new Vector3(r, 1, r)));
    ladGlow.setMatrixAt(m - 1, new Matrix4().compose(new Vector3(WX(LADDER_X), CAB_H + 0.6, WZ(y)), new Quaternion(), new Vector3(r * 2.3, 1, r * 2.3)));
    if (CABINET) put('chrome', placed(flat(new TorusGeometry(r + 1.2, 1.1, 6, 20)), LADDER_X, y, CAB_H + 0.3));
    const col = top || rank ? new Color('#F2B83A') : new Color('#57D38C');
    LAD.push({ y, top, rank, col, off: col.clone().multiplyScalar(0.12).lerp(new Color('#202326'), 0.4), cur: -1, tgt: 0, done: -1 });
    if (CABINET) inv('lamp', LADDER_X, y, 'height ladder');
  }
  // the thermometer's tube: a dark channel set into the cabinet's top, the lamps in it, a gold plate at the top for the goal
  if (CABINET) { const g = new GB(); prism(g, [[LADDER_X - 8, TOPY + 12], [LADDER_X + 8, TOPY + 12], [LADDER_X + 8, ladY(0) - 30], [LADDER_X - 8, ladY(0) - 30]], CAB_H, CAB_H + 0.2); put('dark', g.geo());
    const t = new GB(); prism(t, [[LADDER_X - 16, TOPY - 18], [LADDER_X + 16, TOPY - 18], [LADDER_X + 16, TOPY + 14], [LADDER_X - 16, TOPY + 14]], CAB_H, CAB_H + 0.25); scene.add(new Mesh(t.geo(), std({ color: 0xB08A3A, metalness: 0.85, roughness: 0.3 }))); }
  const ladC = new Color();

  yield 0.886;
  // ============================================================
  // INSERTS: the gym's rules, printed into its playfield under the clear coat
  // ============================================================
  // climb's system. Three canvases at the painting's own size: the inserts
  // unlit (coloured jewels, dark bands under the labels, the labels), the light
  // each one gives when lit (a greyscale pattern), and an ID map. A 256 x 1
  // state texture says, per insert, what colour it is lit and how brightly; the
  // playfield's shader picks the pixel's insert from the ID map, so lamps fade
  // and chase for the price of a one-kilobyte upload.
  //   The way up is the one big shot: four arrows chase up the shot line into
  // the neck, UP printed in the lead. Nothing else in the room is an arrow.
  const C = { amber: '#E8B22E', red: '#E0574A', green: '#57D38C', blue: '#5AA2EE', orange: '#F0904A', paper: '#F1ECE1' };
  const GY0 = SIM.ROOMS[0].y0;
  let clock = 0;          // real seconds: lights keep moving while the world waits behind a card
  function* makeINS(room, build) {
    const PF = PFS[room], GY0 = SIM.ROOMS[room].y0;
    const W = 1117, H = 1862, k = W / 600, kI = k / 2, FONT = 'AscentInter';
    const CRM = '#FFF4E2', INK = '#FFF3DC', BAND = 'rgba(7,10,19,0.82)';
    const list = [], labels = [];
    const add = (o) => { o.id = list.length + 1; o.cur = 0; o.tgt = 0; o.c = new Color(o.col); o.lit = o.col; o.gain = o.gain || ((o.shape === 'dot' || o.shape === 'shield' || o.shape === 'star' || o.shape === 'tri') ? 0.62 : 1); if (o.gain < 1) o.light = Math.round(o.light * 0.7); list.push(o); inv('insert', o.x, o.y, o.key || o.shape); return o; };
    const label = (text, x, y, cap, align, o2) => labels.push(Object.assign({ text, x, y, cap, align: align || 'center' }, o2 || {}));
    const G = {};
    const STRIPS = [], ARCS = [];
    const b0 = build({ add, label, G, STRIPS, CRM, ARCS }), upd = b0 && typeof b0.next === 'function' ? yield* b0 : b0;      // (the fuel tanks' yields: load item 4)
    // ---- painting the layers ----
    const cU = cv(W, H), cL = cv(W, H), cI = cv(W >> 1, H >> 1);
    const tU = ctex(cU), tL = ctex(cL, false), tI = ctex(cI, false);
    tU.anisotropy = tL.anisotropy = maxAniso;
    tI.minFilter = tI.magFilter = NEAREST; tI.generateMipmaps = false;
    const sData = new Uint8Array(256 * 4), sTex = new DataTexture(sData, 256, 1); sTex.needsUpdate = true;
    const rgb = (hex, m) => { const c = new Color(hex); c.convertLinearToSRGB(); return 'rgb(' + Math.round(clamp(c.r * m, 0, 1) * 255) + ',' + Math.round(clamp(c.g * m, 0, 1) * 255) + ',' + Math.round(clamp(c.b * m, 0, 1) * 255) + ')'; };
    function shapePath(g, o, grow) {
      const d = grow || 0;
      g.beginPath();
      if (o.shape === 'dot') g.arc(0, 0, o.r + d, 0, Math.PI * 2);
      else if (o.shape === 'ring') { g.arc(0, 0, o.r + d, 0, Math.PI * 2); g.arc(0, 0, Math.max(1, o.r0 - d), 0, Math.PI * 2, true); }
      else if (o.shape === 'tri') { const z = o.sz + d; g.moveTo(z, 0); g.lineTo(-z * 0.7, -z * 0.8); g.lineTo(-z * 0.7, z * 0.8); g.closePath(); }
      else if (o.shape === 'star') { const z = o.r + d; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? z * 0.45 : z; if (i) g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); }
      else if (o.shape === 'shield') { const z = o.r + d; g.moveTo(0, -z); g.lineTo(z * 0.9, -z * 0.6); g.lineTo(z * 0.75, z * 0.35); g.lineTo(0, z); g.lineTo(-z * 0.75, z * 0.35); g.lineTo(-z * 0.9, -z * 0.6); g.closePath(); }
      else if (o.shape === 'pill') { const w = o.w + d * 2, h = o.h + d * 2; g.roundRect(-w / 2, -h / 2, w, h, h / 2); }
      else if (o.shape === 'arrow') { roundPoly(g, arrowPts(o, d), Math.min(3.2, o.w * 0.14)); }
      else if (o.shape === 'chev') { const z = o.sz + d; roundPoly(g, [[z, 0], [-0.9 * z, -z], [-0.9 * z, -0.34 * z], [0.02 * z, 0], [-0.9 * z, 0.34 * z], [-0.9 * z, z]], z * 0.12); }
      else if (o.shape === 'badge') { const w = o.w + d * 2, h = o.h + d * 2; g.moveTo(-w / 2, -h / 2 + 7); g.arcTo(-w / 2, -h / 2, -w / 2 + 7, -h / 2, 7); g.lineTo(w / 2 - 7, -h / 2); g.arcTo(w / 2, -h / 2, w / 2, -h / 2 + 7, 7); g.lineTo(w / 2, h * 0.08); g.quadraticCurveTo(w * 0.42, h * 0.36, 0, h / 2); g.quadraticCurveTo(-w * 0.42, h * 0.36, -w / 2, h * 0.08); g.closePath(); }
    }
    // an arrow insert: a pointed head and a notched tail, its corners rounded
    function arrowPts(o, d) { const L = o.len / 2 + d, Wd = o.w / 2 + d, hd = o.w * 0.62; return [[L, 0], [L - hd, -Wd], [-L, -Wd], [-L + o.w * 0.26, 0], [-L, Wd], [L - hd, Wd]]; }
    function roundPoly(g, P, r) {
      const n = P.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const m0 = mid(P[n - 1], P[0]); g.moveTo(m0[0], m0[1]);
      for (let i = 0; i < n; i++) { const p = P[i], q = mid(P[i], P[(i + 1) % n]); g.arcTo(p[0], p[1], q[0], q[1], r); }
      g.closePath();
    }
    // the name inside an arrow: along it, reading from its tail to its head (turned over if that would read upside down)
    function arrowName(g, o, col, holeOnly, kk) {
      const hd = o.w * 0.62, avail = o.len - hd - o.w * 0.26 - 3, mx = (-o.len / 2 + o.w * 0.26 + (o.len / 2 - hd)) / 2 + 0.5;
      let cap = Math.min(o.w * 0.4, 9); while (cap > 3.8 && textW(g, o.name, cap) > avail) cap -= 0.2;
      const flip = Math.cos(o.ang) < -0.2 ? Math.PI : 0;
      const tw = textW(g, o.name, cap);
      g.save(); g.translate(mx, 0); g.rotate(flip);
      if (holeOnly) { g.shadowColor = 'rgba(0,255,0,0.9)'; g.shadowBlur = 0.9 * kk; }
      else { g.shadowColor = 'rgba(4,6,14,0.85)'; g.shadowBlur = 1.4 * kk; }
      g.fillStyle = col; textAt(g, o.name, -tw / 2, 0, cap); g.restore();
    }
    const place = (g, o, kk) => { const a = o.ang || 0, c = Math.cos(a), sn = Math.sin(a); g.setTransform(kk * c, kk * sn, -kk * sn, kk * c, kk * o.x, kk * (o.y - GY0)); };
    const fontPx = (cap) => cap / 0.727;
    function textW(g, t, cap) { g.font = '800 ' + fontPx(cap) + 'px ' + FONT + ', Inter, sans-serif'; let w = 0; for (const ch of t) w += g.measureText(ch).width; return w + Math.max(0, t.length - 1) * cap * 0.16; }
    function textAt(g, t, x, y, cap) { g.font = '800 ' + fontPx(cap) + 'px ' + FONT + ', Inter, sans-serif'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; let cx = x; for (const ch of t) { g.fillText(ch, cx, y + cap / 2); cx += g.measureText(ch).width + cap * 0.16; } }
    function drawLabel(g, L) {
      const lines = L.lines || [L.text], lh = L.cap * 1.5, ws = lines.map((t) => textW(g, t, L.cap)), w = Math.max(...ws), h = lh * (lines.length - 1) + L.cap;
      const x0 = L.align === 'right' ? L.x - w : L.align === 'left' ? L.x : L.x - w / 2, y0 = L.y - GY0 - h / 2;
      L.box = [x0 - 3, y0 - 2.6, w + 6, h + 5.2];
      g.setTransform(k, 0, 0, k, 0, 0);
      g.save(); g.shadowColor = 'rgba(7,10,19,0.7)'; g.shadowBlur = 2.5 * k; g.fillStyle = BAND; g.beginPath(); g.roundRect(...L.box, 2.6); g.fill(); g.restore();
      if (NOWORDS) return;
      g.fillStyle = INK;
      lines.forEach((t, i) => textAt(g, t, (L.align === 'right' ? L.x - ws[i] : L.align === 'left' ? L.x : L.x - ws[i] / 2), y0 + L.cap / 2 + i * lh, L.cap));
    }
    function paint() {
      const gU = cU.getContext('2d'), gL = cL.getContext('2d'), gI = cI.getContext('2d');
      for (const g of [gU, gL, gI]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, g.canvas.width, g.canvas.height); }
      gI.fillStyle = '#000'; gI.fillRect(0, 0, cI.width, cI.height);
      // one printed strip for the training row's names: dark, its edge made of value (a lighter rim inside, a soft shadow outside)
      gU.setTransform(k, 0, 0, k, 0, 0);
      // a printed track for a ring of lamps (the gym's rep counter): a dark band along the arc, its edge a soft shadow
      for (const A of ARCS) { gU.save(); gU.shadowColor = 'rgba(4,6,14,0.75)'; gU.shadowBlur = 4 * k; gU.strokeStyle = 'rgba(9,12,24,0.9)'; gU.lineWidth = A.w; gU.lineCap = 'round';
        gU.beginPath(); gU.arc(A.c[0], A.c[1] - GY0, A.r, A.a0, A.a1); gU.stroke(); gU.restore(); }
      for (const S2 of STRIPS) { const [x, y, w, h] = S2.box, yy = y - GY0; gU.save(); gU.shadowColor = 'rgba(4,6,14,0.7)'; gU.shadowBlur = 3 * k; gU.fillStyle = 'rgba(9,12,24,0.9)'; gU.beginPath(); gU.roundRect(x, yy, w, h, 5); gU.fill(); gU.restore();
        const rim = gU.createLinearGradient(0, yy, 0, yy + h); rim.addColorStop(0, 'rgba(255,240,220,0.16)'); rim.addColorStop(0.12, 'rgba(255,240,220,0)'); rim.addColorStop(0.9, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(0,0,0,0.35)');
        gU.fillStyle = rim; gU.beginPath(); gU.roundRect(x, yy, w, h, 5); gU.fill();
        if (!NOWORDS) for (const o of S2.items) { let cap = 5.2; while (cap > 4 && textW(gU, o.label, cap) > 42) cap -= 0.2; gU.fillStyle = INK; textAt(gU, o.label, o.x - textW(gU, o.label, cap) / 2, yy + h / 2, cap); } }
      // a printed dark lane under a route's chevrons (the rocket's), so a lit chevron carries on the bright water and cream
      // as on the dark machinery (a lit amber chevron measured 1.9:1 over the fuel tanks' water without it). One stroke
      // through their centres: a round seat under each read as three holes. Painted under every insert.
      { const done = new Set();
        for (const o of list) if (o.lane && o.lane.length > 1 && !done.has(o.lane)) { done.add(o.lane);
          gU.save(); gU.shadowColor = 'rgba(4,6,14,0.8)'; gU.shadowBlur = 5 * k; gU.strokeStyle = 'rgba(7,10,20,0.86)'; gU.lineWidth = (o.sz || 15) * 2.9; gU.lineCap = 'round'; gU.lineJoin = 'round';
          gU.beginPath(); o.lane.forEach(([x, y], i) => (i ? gU.lineTo(x, y - GY0) : gU.moveTo(x, y - GY0))); gU.stroke(); gU.restore();
          // its edge made of value: a faint light rim along the lane's upper side
          gU.save(); gU.strokeStyle = 'rgba(255,240,220,0.07)'; gU.lineWidth = (o.sz || 15) * 2.9; gU.lineCap = 'round'; gU.lineJoin = 'round'; gU.translate(0, -0.8);
          gU.globalCompositeOperation = 'source-atop'; gU.beginPath(); o.lane.forEach(([x, y], i) => (i ? gU.lineTo(x, y - GY0) : gU.moveTo(x, y - GY0))); gU.stroke(); gU.restore(); } }
      for (const o of list) {
        // the ID map: a little larger than the shape, so every pixel of it is covered
        place(gI, o, kI); gI.fillStyle = 'rgb(' + o.id + ',0,0)'; shapePath(gI, o, 2.2); gI.fill(o.shape === 'ring' ? 'evenodd' : 'nonzero');
        // lit: the light the insert gives, bright in the middle
        place(gL, o, k);
        const R2 = o.r || o.sz || Math.max(o.w || 0, o.h || 0) / 2, gr = gL.createRadialGradient(-R2 * 0.2, -R2 * 0.25, 0, 0, 0, R2 * 1.2);
        gr.addColorStop(0, 'rgb(255,0,0)'); gr.addColorStop(0.5, 'rgb(225,0,0)'); gr.addColorStop(1, 'rgb(150,0,0)');
        gL.fillStyle = gr; shapePath(gL, o); gL.fill(o.shape === 'ring' ? 'evenodd' : 'nonzero');
        if (o.name && !NOWORDS) arrowName(gL, o, 'rgb(0,255,0)', true, k);      // the name's ink: no light, and darkened as the insert lights
        // unlit: a seat of shadow, the coloured jewel dark, lit from up and to the left, a light band across its top
        place(gU, o, k);
        gU.save(); gU.shadowColor = 'rgba(0,0,0,0.55)'; gU.shadowBlur = 2.4 * k; gU.fillStyle = 'rgba(0,0,0,0.38)'; shapePath(gU, o, 0.8); gU.fill(o.shape === 'ring' ? 'evenodd' : 'nonzero'); gU.restore();
        // unlit still shows its colour, as a real insert does (0.36 of its brightest channel keeps a cream name at 6.4:1 or better)
        const pale = Math.max(...['r', 'g', 'b'].map((q) => new Color(o.col).convertLinearToSRGB()[q])), m = o.lane ? Math.min(0.62, 0.5 / pale) : Math.min(0.5, 0.36 / pale);   // (in a dark lane, brighter glass: unlit, it still reads as a chevron)
        const g2 = gU.createLinearGradient(-R2, -R2, R2, R2); g2.addColorStop(0, rgb(o.col, m)); g2.addColorStop(1, rgb(o.col, m * 0.68));
        gU.fillStyle = g2; shapePath(gU, o); gU.fill(o.shape === 'ring' ? 'evenodd' : 'nonzero');
        { const ux = -Math.sin(o.ang || 0), uy = -Math.cos(o.ang || 0), RR = Math.max(R2, (o.len || 0) / 2, (o.w || 0) / 2);
          gU.save(); shapePath(gU, o); gU.clip(o.shape === 'ring' ? 'evenodd' : 'nonzero');
          const band = gU.createLinearGradient(ux * RR, uy * RR, -ux * RR, -uy * RR); band.addColorStop(0, 'rgba(255,255,255,0.2)'); band.addColorStop(0.28, 'rgba(255,255,255,0)');
          gU.fillStyle = band; gU.fillRect(-RR * 2, -RR * 2, RR * 4, RR * 4);
          // the shape first (shapePath begins its own path), THEN the rect round it: evenodd fills only outside the
          // shape, so inside the clip all that lands is the fill's shadow, a soft dark rim. Built the other way round,
          // beginPath threw the rect away and every unlit insert was filled solid black (climb, bf69015).
          gU.shadowColor = 'rgba(0,0,0,0.75)'; gU.shadowBlur = 2.2 * k; gU.fillStyle = '#000'; shapePath(gU, o, 0); gU.rect(-RR * 3, -RR * 3, RR * 6, RR * 6); gU.fill('evenodd');
          gU.restore(); }
        if (o.name && !NOWORDS) arrowName(gU, o, INK, false, k);
      }
      for (const L of labels) drawLabel(gU, L);
      tU.needsUpdate = tL.needsUpdate = tI.needsUpdate = true;
    }
    PF.ins = {
      uniforms: { uInsU: { value: tU }, uInsL: { value: tL }, uInsI: { value: tI }, uInsS: { value: sTex }, uInsOn: { value: 1 }, uInsGain: { value: ROOM_LOOK[room] ? ROOM_LOOK[room].insGain : 1.9 } },
      decl: '\nuniform sampler2D uInsU;\nuniform sampler2D uInsL;\nuniform sampler2D uInsI;\nuniform sampler2D uInsS;\nuniform float uInsOn;\nuniform float uInsGain;',
      diffuse: `
        vec4 insU = texture2D(uInsU, vMapUv) * uInsOn;
        diffuseColor.rgb = mix(diffuseColor.rgb, insU.rgb * diffuse, insU.a);
        float insId = floor(texture2D(uInsI, vMapUv).r * 255.0 + 0.5);
        vec4 insS = texture2D(uInsS, vec2((insId + 0.5) / 256.0, 0.5)) * uInsOn;
        vec4 insL = texture2D(uInsL, vMapUv);
        float insInk = insL.g * insL.a * step(0.5, insId) * max(insS.r, max(insS.g, insS.b));
        diffuseColor.rgb *= 1.0 - 0.86 * insInk;`,
      emissive: `
        totalEmissiveRadiance = mix(totalEmissiveRadiance, insU.rgb * emissive * 0.75, insU.a);
        totalEmissiveRadiance *= 1.0 - 0.92 * insInk;
        /*SHPAINT*/
        totalEmissiveRadiance += insL.r * insL.a * insS.rgb * uInsGain;`,
    };
    // ---- states ----
    const lights = [], shows = [];
    const show = (kind, dur, col, delay) => { if (!REDUCED) shows.push({ kind, t0: clock + (delay || 0), dur, col: new Color(col) }); };
    let idleSince = 0, lastWT = -1;
    const ctl = { attract: null };
    function set(o, on, hex) { o.tgt = on ? (on === true ? 1 : on) : 0; if (hex && hex !== o.lit) { o.lit = hex; o.c.set(hex); } else if (!hex && o.lit !== o.col) { o.lit = o.col; o.c.set(o.col); } }
    function update(w, rdt) {
      const g = w.g, t = w.t;
      if (t !== lastWT) { lastWT = t; idleSince = clock; }
      const idle = ctl.attract === null ? (w.phase === 'ready' || clock - idleSince > 0.3) : ctl.attract;
      upd(w, set, t, g);
      // shows: the attract sweep at rest, and the big moments
      const sweep = (o, y, col, amt) => { const d = Math.abs(o.y - GY0 - y), b = Math.max(0, 1 - d / 120) * amt; if (b > o.tgt) { o.tgt = b; if (col) { o.lit = '#'; o.c.copy(col); } } };
      if (idle && !REDUCED) { const y = 1150 - ((clock % 3.4) / 2.6) * 1300; for (const o of list) sweep(o, y, null, 0.85); }
      for (let q = shows.length - 1; q >= 0; q--) {
        const sh = shows[q], a = (clock - sh.t0) / sh.dur;
        if (a > 1) { shows.splice(q, 1); continue; }
        if (a < 0) continue;
        if (sh.kind === 'sweep') { const y = 1150 - a * 1300; for (const o of list) sweep(o, y, sh.col, 1); }
      }
      // ease: up in 60 ms, down in 140 ms, like a bulb; reduced motion snaps
      let changed = false; lights.length = 0;
      for (const o of list) {
        if (REDUCED) o.cur = o.tgt; else if (o.cur < o.tgt) o.cur = Math.min(o.tgt, o.cur + rdt / 0.06); else o.cur = Math.max(o.tgt, o.cur - rdt / 0.14);
        const j = o.id * 4, v = o.cur, vg = Math.max(v, o.rest || 0) * o.gain;
        const r8 = Math.round(clamp(o.c.r * vg, 0, 1) * 255), g8 = Math.round(clamp(o.c.g * vg, 0, 1) * 255), b8 = Math.round(clamp(o.c.b * vg, 0, 1) * 255);
        if (sData[j] !== r8 || sData[j + 1] !== g8 || sData[j + 2] !== b8) { sData[j] = r8; sData[j + 1] = g8; sData[j + 2] = b8; sData[j + 3] = 255; changed = true; }
        if (v > 0.08) lights.push([Math.round(o.x), Math.round(o.y - GY0), o.light, o.c, Math.min(1, v) * 0.75 * (o.gain < 1 ? 0.7 : 1)]);
      }
      if (changed) sTex.needsUpdate = true;
      return lights;
    }
    // contrast of every printed label against what it is printed on: the toned painting, then its band (harness)
    function contrast(base) {
      if (!base) return null;
      const c = cv(W, H), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(base, 0, 0, W, H); g.setTransform(k, 0, 0, k, 0, 0);
      for (const L of labels) if (L.box) { g.fillStyle = BAND; g.beginPath(); g.roundRect(...L.box, 2.6); g.fill(); }
      for (const S2 of STRIPS) { const [x, y, w, h] = S2.box; g.fillStyle = 'rgba(9,12,24,0.9)'; g.beginPath(); g.roundRect(x, y - GY0, w, h, 5); g.fill(); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      const lum = (r, gg, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
      const ink = lum(255, 243, 220), out = [];
      for (const S2 of STRIPS) for (const o of S2.items) { const yy = S2.box[1] - GY0, d = g.getImageData(Math.floor((o.x - 20) * k), Math.floor((yy + 4) * k), Math.ceil(40 * k), Math.ceil((S2.box[3] - 8) * k)).data;
        let worst = 99; for (let i = 0; i < d.length; i += 4) worst = Math.min(worst, (ink + 0.05) / (lum(d[i], d[i + 1], d[i + 2]) + 0.05)); out.push([o.label + ' (row)', +worst.toFixed(2)]); }
      for (const L of labels) if (L.box) {
        const [x, y, w2, h2] = L.box, d = g.getImageData(Math.floor((x + 3) * k), Math.floor((y + 2.6) * k), Math.ceil((w2 - 6) * k), Math.ceil((h2 - 5.2) * k)).data;
        let worst = 99; for (let i = 0; i < d.length; i += 4) worst = Math.min(worst, (ink + 0.05) / (lum(d[i], d[i + 1], d[i + 2]) + 0.05));
        out.push([L.text, +worst.toFixed(2)]);
      }
      // the name inside the lead arrow, unlit: cream ink on the arrow's own dark cream
      for (const o of list) if (o.name) { const pale = Math.max(...['r', 'g', 'b'].map((q) => new Color(o.col).convertLinearToSRGB()[q])), m = Math.min(0.5, 0.36 / pale), cc = new Color(o.col).convertLinearToSRGB();
        out.push([o.name + ' (in its arrow, unlit)', +((ink + 0.05) / (lum(cc.r * m * 255, cc.g * m * 255, cc.b * m * 255) + 0.05)).toFixed(2)]); }
      return out;
    }
    // (2026-12-02, the owner on the engines: "can you make sure that these indicators don't overlap?") Every insert, label
    // and strip painted alone onto a map of the room, each grown by half of `gap`: a spot two of them cover is an overlap.
    // Returns the pairs, each with how much they share (square units) and where. A ring's hole is not the ring.
    function overlaps(gap) {
      const h2 = (gap == null || gap === 'map' ? 2 : gap) / 2, c = cv(600, 1000); let g = c.getContext('2d', { willReadFrequently: true });
      const owner = new Int16Array(600 * 1000), items = [], pairs = new Map();
      for (const o of list) items.push({ name: o.key || o.shape, x: o.x, y: o.y - GY0, draw: () => { place(g, o, 1); shapePath(g, o, h2); g.fill('evenodd'); } });
      for (const L of labels) if (L.box) items.push({ name: '"' + L.text + '"', x: L.x, y: L.y - GY0, draw: () => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(L.box[0] - h2, L.box[1] - h2, L.box[2] + 2 * h2, L.box[3] + 2 * h2); } });
      for (const S2 of STRIPS) items.push({ name: 'strip', x: S2.box[0], y: S2.box[1] - GY0, draw: () => { g.setTransform(1, 0, 0, 1, 0, 0); g.fillRect(S2.box[0] - h2, S2.box[1] - GY0 - h2, S2.box[2] + 2 * h2, S2.box[3] + 2 * h2); } });
      items.forEach((it, i) => {
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, 600, 1000); g.fillStyle = '#fff'; it.draw();
        const d = g.getImageData(0, 0, 600, 1000).data;
        for (let p = 0, q = 3; p < owner.length; p++, q += 4) { if (d[q] < 128) continue;
          const o2 = owner[p]; if (o2) { const key = (o2 - 1) + ',' + i, e = pairs.get(key) || { n: 0, sx: 0, sy: 0 }; e.n++; e.sx += p % 600; e.sy += (p / 600) | 0; pairs.set(key, e); }
          owner[p] = i + 1; }
      });
      if (gap === 'map') { const m = cv(600, 1000), mg = m.getContext('2d'); mg.fillStyle = '#10131c'; mg.fillRect(0, 0, 600, 1000); g = mg;
        items.forEach((it, i) => { mg.setTransform(1, 0, 0, 1, 0, 0); mg.fillStyle = 'hsla(' + (i * 47 % 360) + ',80%,60%,0.55)'; it.draw(); });
        mg.setTransform(1, 0, 0, 1, 0, 0); mg.strokeStyle = '#555'; for (let y = 0; y <= 1000; y += 50) { mg.beginPath(); mg.moveTo(0, y); mg.lineTo(600, y); mg.stroke(); } for (let x = 0; x <= 600; x += 50) { mg.beginPath(); mg.moveTo(x, 0); mg.lineTo(x, 1000); mg.stroke(); }
        return m.toDataURL(); }
      return [...pairs.entries()].map(([key, e]) => { const [a, b] = key.split(',').map(Number);
        return { a: items[a].name, b: items[b].name, area: e.n, at: [Math.round(e.sx / e.n), Math.round(e.sy / e.n)] }; }).sort((p, q) => q.area - p.area);
    }
    return { list, G, paint, update, show, contrast, overlaps, labels, ctl, room, canvases: { cU, cL, cI } };
  }
  // ---- THE GYM's INSERTS (2026-12-01, the gym as a building; its gate is its missions', as the tank's and the hall's) ----
  // The canister's chevrons stand straight under it (both flippers make it: the left 60 ms, the right 56)
  const CAN_SHOT = [315, 2700], CAN_LABEL = [392, 2510];
  // The two numbers that cost or buy oxygen (+60 S, -36 S) are printed at a cap of 15 units: 7.5 CSS px on a 360 phone and
  // on the desktop frame, 8.7 on a 390 phone. At 5.6 (2026-11-25) they were under 3 px, print nobody could read.
  const PRINT = 15;
  // chevrons on a shot line: n lamps, the lead one `d1` along the line from `from` toward `to`, `gap` apart, pointing at `to`
  const chevs = (add, from, to, d1, n, gap, col, key, sz) => { const L = Math.hypot(to[0] - from[0], to[1] - from[1]), ux = (to[0] - from[0]) / L, uy = (to[1] - from[1]) / L, ang = Math.atan2(uy, ux);
    return Array.from({ length: n }, (_, j) => add({ shape: 'chev', x: from[0] + ux * (d1 - j * gap), y: from[1] + uy * (d1 - j * gap), ang, sz: sz || 10.5, col, light: 34, key, k: j })); };
  // The gym's routes off its real shots (as the rocket's: from each cradle, every flip that reaches the part, the median of
  // the ball's paths back from it, the target end first, room-local; the scratch tool that made them is in the 2026-12-01
  // report): the running track off the left flipper, the pennants and the vault off the right. The dumbbells have no clean
  // shot (every path to them is a rebound): theirs is the left flipper's line up the gap right of the treadmill, the way
  // the ball reaches the platform in the paths that make a rep.
  // (2026-12-07, the vault's target turned onto its nose's lower right: its route traced again, the same way, from the run of
  // right flips that is the vault's shot now (456-502 ms: the ball off the wall bars and up into the nose, 40 ms of flips,
  // the paths within 2 of their median). Every flip that strikes it (84 ms) mixes that with a second family that comes in
  // from below, and their median (spread 21-25) is neither. The old route was [[184, 465], [191, 494], [196, 524], [200, 554]].)
  const GYM_ROUTES = { track: [[397, 713], [380, 740], [362, 767], [345, 794], [328, 821]], pennant: [[166, 567], [181, 596], [194, 624], [208, 652], [223, 681]],
    vault: [[209, 438], [194, 466], [179, 494], [164, 522]], rep: [[421, 494], [412, 524], [403, 554], [394, 584], [385, 614]] };
  function buildGym({ add, label, G, CRM }) {
    const y0 = SIM.ROOMS[0].y0, Y = (ly) => y0 + ly, GR = GYM_ROUTES;
    // ---- the way up: three cool white arrows on the right flipper's shot line into the climbing ramp's mouth, UP in the
    // lead. Dark glass while the gate is closed; once it is open they chase with the ramp's own chevrons ----
    G.mouth = [SIM.RAMP_G.X[0], SIM.RAMP_G.Y[0]];
    {
      const r0 = SIM.RAMP_G, tip = [r0.X[0] - r0.t0[0] * 30, r0.Y[0] - r0.t0[1] * 30], from = [330, 2880], L = Math.hypot(from[0] - tip[0], from[1] - tip[1]), ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L, ang = Math.atan2(uy, ux);
      const lens = [62, 50, 40];
      let back = 0;
      G.neck = lens.map((len, j) => { const w = j ? 34 * (0.62 + 0.3 * len / lens[0]) : 34, cx = tip[0] - ux * (back + len / 2), cy = tip[1] - uy * (back + len / 2); back += len + 6;
        return add({ shape: 'arrow', x: cx, y: cy, ang, len, w, col: DRILL.white, light: j ? 26 : 32, chase: j, name: j ? null : 'UP', key: 'neck' }); });
    }
    // ---- THE START SHOT, the running track, off the left flipper; TRACK printed by it, and Warm-up's two laps ----
    G.trackRoute = routeChevs(add, GR.track, y0, [62, 96], DRILL.white, 'track shot', true);
    label('TRACK', 336, Y(704), 7.2, 'center');
    G.laps = [0, 1].map((j) => add({ shape: 'dot', x: 326 + j * 20, y: Y(722), r: 5, col: DRILL.white, light: 20, key: 'lap' }));
    // ---- a PLATE off the weight rack (red): a ring in front of each weight, lit when it is down; the left flipper's flat shot ----
    // (every progress lamp keeps a faint backlight when unlit, `rest`: dim coloured glass, so the player sees what there is to fill)
    G.rack = SIM.WEIGHTS.map((T) => add({ shape: 'ring', x: 518, y: T[1], r: 10.5, r0: 3.6, col: DRILL.red, light: 38, key: 'rack', rest: 0.2 }));
    G.rackRoute = chevs(add, [262, 2930], [541, 2632], 318, 3, 26, DRILL.red, 'rack shot').reverse();
    // ---- REPS on the dumbbells (amber): five lamps on the platform under them, one a rep; the line up the treadmill's right ----
    G.reps = [0, 1, 2, 3, 4].map((i) => add({ shape: 'dot', x: 300 + i * 24, y: Y(436), r: 6, col: DRILL.amber, light: 24, key: 'reps', rest: 0.12 }));
    G.repRoute = routeChevs(add, GR.rep, y0, [92, 124], DRILL.amber, 'reps shot', true);
    // ---- a PENNANT (blue): a flag lamp in front of each, pointing at it; the right flipper's shot up the bay's face ----
    G.pen = SIM.PENNANTS.map((T) => add({ shape: 'tri', x: T[0] + T[5] * 24, y: T[1] + T[6] * 24, ang: Math.atan2(-T[6], -T[5]), sz: 9, col: DRILL.blue, light: 30, key: 'pennant', gain: 1, rest: 0.2 }));
    G.penRoute = routeChevs(add, GR.pennant, y0, [70, 104, 138], DRILL.blue, 'pennant shot', true);
    // ---- THE VAULT (orange): the right flipper's shot up past the climbing ramp to the box's padded nose ----
    G.vaultRoute = routeChevs(add, GR.vault, y0, [56, 90], C.orange, 'vault shot', true);
    // ---- the standups (on the bay's face, under the pennants) and the jackpot they light, violet ----
    G.jack = add({ shape: 'pill', x: 214, y: 2700, w: 36, h: 12, col: DRILL.violet, light: 30, key: 'jackpot' }); label('JACKPOT', 214, 2717, 5.6, 'center');
    G.marks = SIM.MARKS.map((id) => { const T = SIM.STANDS[id]; return add({ shape: 'tri', x: T[0] + T[5] * 28, y: T[1] + T[6] * 28, ang: Math.atan2(-T[6], -T[5]), sz: 8, col: DRILL.violet, light: 26, key: 'standup' }); });
    // ---- the F I T lanes under the pier, green: all three relight the oxygen canister ----
    G.lanes = SIM.LANE_X.map((x, i) => { const o = add({ shape: 'dot', x, y: SIM.LANE_Y, r: 7.5, col: C.green, light: 34, key: 'lane' }); label('FIT'[i], x, SIM.LANE_Y + 16, 7.2, 'center'); return o; });
    // ---- the mission board, between the slings over the flippers (chosen at the stopwatch) ----
    // (52 apart, 2026-12-02: at 48 the names WARM-UP and WEIGHTS touched)
    G.board = misBoard(add, label, 0, [222, 274, 326, 378], Y(836), ['WARM-UP', 'WEIGHTS', 'CIRCUIT', 'TEST']);
    // ---- the foot: inlane stars, the outlanes' kickback shields (always ready), the drain between the flippers ----
    G.stars = SIM.INLANES.filter((p) => p.room === 0).map((p) => add({ shape: 'star', x: p.x, y: p.y - 12, r: 9, col: CRM, light: 30, key: 'inlane' }));
    G.kick = SIM.OUTLANES.filter((p) => p.room === 0).map((p) => { const o = add({ shape: 'shield', x: p.x, y: 2852, r: 8, col: CRM, light: 30, key: 'kickback' }); label('KICK', p.x, 2873, 5.6, 'center'); return o; });
    G.foot = add({ shape: 'pill', x: 300, y: 2906, w: 34, h: 11, col: C.red, light: 30, key: 'foot' }); label('-36 S', 300, 2930, PRINT, 'center');
    // ---- the slingshots: a lamp along each one's face, lit as it fires ----
    G.sling = SIM.SLINGS.map((S2, i) => ({ S2, i })).filter((q) => q.S2.room === 0).map(({ S2, i }) => { const a = S2.pts[0], c = S2.pts[2], n = S2.n;
      const o = add({ shape: 'pill', x: (a[0] + c[0]) / 2 + n[0] * 20, y: (a[1] + c[1]) / 2 + n[1] * 20, ang: Math.atan2(c[1] - a[1], c[0] - a[0]), w: 22, h: 8, col: CRM, light: 26, key: 'sling' }); o.si = i; return o; });
    // ---- the oxygen canister, under the treadmill: a ring lit when it will take the ball, six lamps that fill while it
    // rests (one every ten seconds), +60 S printed beside it the way -36 S is printed at the drain, and two green chevrons
    // under it pointing up, lit when it is lit AND worth a shot (the tank would take half a canister), or when it is
    // Circuit's part (it takes the ball then, lit or not) ----
    { const s = SIM.SAUCERS[0];
      G.can = add({ shape: 'ring', x: s.x, y: s.y, r: 26, r0: 22, col: C.green, light: 64, key: 'canister' });
      G.recharge = [0, 1, 2, 3, 4, 5].map((i) => { const a = (25 + i * 26) * Math.PI / 180; return add({ shape: 'dot', x: s.x + Math.cos(a) * 34, y: s.y + Math.sin(a) * 34, r: 4.2, col: C.green, light: 20, key: 'recharge' }); });
      label('+60 S', CAN_LABEL[0], CAN_LABEL[1], PRINT, 'center');
      G.canChev = chevs(add, CAN_SHOT, [s.x, s.y], 125, 2, 30, C.green, 'canister shot', 9.5).reverse(); }
    // ---- the plunger lane: the launch's strength, lamp by lamp as the plunger is pulled ----
    G.power = [0, 1, 2, 3, 4, 5].map((i) => add({ shape: 'dot', x: 580, y: 2912 - i * 34, r: 5, col: CRM, light: 22, gain: 0.5, key: 'power' }));
    // (the oxygen gauge stood on the painted clock, which is under the balcony now: it is on the balcony's walkway, GYMB)
    return (w, set, t, g) => {
      const K2 = SIM.K, live = liveIn(w, 0), open = SIM.gateOpen(w), M = misOf(w, 0), part = gymPart(w), cnt = M ? M.cnt : 0;
      const br = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6);
      // NEXT (the owner's rule, every beat): the way up once earned (lit and waiting, steady, while the gate goes; then
      // its white chase); else the running mission's part; else the start shot, the track
      if (part === 'up') { if (open) chaseSet(G, set, live); else for (const o of G.neck) set(o, 0.55); } else for (const o of G.neck) set(o, 0);
      routeSet(set, G.trackRoute, part === 'start' || part === 'lap');
      routeSet(set, G.rackRoute, part === 'plate');
      routeSet(set, G.repRoute, part === 'rep');
      routeSet(set, G.penRoute, part === 'pennant');
      routeSet(set, G.vaultRoute, part === 'vault');
      const lapN = M && M.run >= 0 && part === 'lap' ? (SIM.misStep(w, 0).n || 1) : 0;
      G.laps.forEach((o, j) => set(o, j < lapN ? (j < cnt ? 1 : 0.18) : 0));
      for (let i = 0; i < 5; i++) set(G.reps[i], part === 'rep' ? (i < cnt ? 1 : 0.18) : 0);
      for (let i = 0; i < 3; i++) { set(G.rack[i], !w.drops[i] ? 1 : part === 'plate' ? 0.3 * br : 0); set(G.pen[i], !w.drops[3 + i] ? 1 : part === 'pennant' ? 0.3 * br : 0); }
      misBoardSet(G.board, set, w, 0, br);
      set(G.jack, g.jack ? 1 : 0);
      for (let i = 0; i < 2; i++) set(G.marks[i], g.marks[i] ? 1 : 0);
      set(G.foot, w.room === 0 && w.phase === 'play' ? 0.5 : w.phase === 'drain' ? 1 : 0);
      for (let i = 0; i < 3; i++) set(G.lanes[i], g.lanes[i] || t - g.laneT < 0.9 ? 1 : 0);
      // the kickbacks are always ready: their shields glow low (they are a promise, not a shot), and flare as one fires
      for (let s2 = 0; s2 < 2; s2++) { set(G.stars[s2], t - w.rollT[8 + s2] < 1.0 ? 1 : 0); set(G.kick[s2], t - w.kickT[s2] < 0.5 ? 1 : 0.28); }
      for (let i = 0; i < 6; i++) set(G.power[i], w.phase === 'ready' && w.pull > (i + 0.5) / 6 ? 1 : 0);
      for (const o of G.sling) set(o, t - w.slingT[o.si] < 0.3 ? 1 : 0);
      const s0 = SIM.SAUCERS[0], lit = SIM.canLit(w, s0.i), since = t - w.canT[s0.i];
      set(G.can, lit ? 1 : part === 'can' ? br : 0);
      for (let i = 0; i < 6; i++) set(G.recharge[i], lit ? 0.35 : (since >= (i + 1) * K2.CAN_DARK / 6 ? 1 : 0));
      const worth = lit && g.o2 < K2.O2_MAX - K2.O2_CAN / 2 && w.phase !== 'won';
      if (part === 'can') routeSet(set, G.canChev, true); else for (const o of G.canChev) set(o, worth ? br : 0);
    };
  }
  const chaseSet = (G, set, live) => { const c = REDUCED ? -1 : Math.floor((clock * 2.5) % 1 * 3); for (const o of G.neck) set(o, live ? (o.chase === 0 || c < 0 ? 1 : (2 - o.chase === c % 2 ? 1 : 0.45)) : 0); };
  // A drill's ROUTE, its lamps listed from where the ball starts to the target (2026-11-28, owner: "the arrows of what the
  // user should hit next"). Only the NEXT shot is lit: a comet runs along it toward the target, a step every 0.4 s as the
  // way up's chase steps, then two steps' rest. Each lamp brightens once a pass (under 1 a second), never a blink. Every
  // other route is unlit glass, which still shows its colour, as a real machine's does: a "to do" glow at 0.3 read as lit
  // (amber above all), and then nothing said NEXT. `mod(o)` gives [scale, colour] for a lamp, or false to leave it alone.
  const routeSet = (set, R, next, mod) => { const n = R.length, s = REDUCED ? -1 : Math.floor(clock / 0.4) % (n + 2);
    R.forEach((o, i) => { const m = mod ? mod(o) : null; if (m === false) return;
      const v = !next ? 0 : s < 0 || i === s ? 1 : i === s - 1 ? 0.7 : 0.4;
      set(o, v * (m ? m[0] : 1), m ? m[1] : null); }); };
  // a canister's ring (lit when it will take the ball) and six lamps that fill while it rests
  // (a0: where its six rest lamps start round it, degrees; lab: where OXYGEN is printed, from its centre. The engines' sits on
  // the left wall, so its lamps go round its room side and its name above it)
  function canIns(add, label, s0, a0, lab) {
    const ring = add({ shape: 'ring', x: s0.x, y: s0.y, r: 30, r0: 25.5, col: C.green, light: 64, key: 'canister' });
    const rest = [0, 1, 2, 3, 4, 5].map((i) => { const a = ((a0 == null ? 25 : a0) + i * 26) * Math.PI / 180; return add({ shape: 'dot', x: s0.x + Math.cos(a) * 39, y: s0.y + Math.sin(a) * 39, r: 4.2, col: C.green, light: 20, key: 'recharge' }); });
    const lp = lab || [s0.x < 300 ? 8 : 0, 52];
    label('OXYGEN', s0.x + lp[0], s0.y + lp[1], 5.6, 'center');
    return { ring, rest, s0 };
  }
  const canSet = (Cn, set, w, t) => { const lit = SIM.canLit(w, Cn.s0.i), since = t - w.canT[Cn.s0.i]; set(Cn.ring, lit ? 1 : 0); for (let i = 0; i < 6; i++) set(Cn.rest[i], lit ? 0.35 : (since >= (i + 1) * SIM.K.CAN_DARK / 6 ? 1 : 0)); };
  // the oxygen gauge: twelve lamps round a painted dial, a twelfth of a ball's tank each
  const o2Ins = (add, cx, cy, rad, r) => Array.from({ length: 12 }, (_, i) => add({ shape: 'dot', x: cx + Math.sin(i * Math.PI / 6) * rad, y: cy - Math.cos(i * Math.PI / 6) * rad, r, col: C.green, light: 18, key: 'oxygen' }));
  const o2Set = (o2s, set, w) => { const o2 = Math.max(0, w.g.o2), n = Math.ceil(o2 / (SIM.K.O2_MAX / 12) - 1e-6), low = o2 <= SIM.K.O2_LOW && w.phase !== 'won', br = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8); for (let i = 0; i < 12; i++) set(o2s[i], i < n ? (low && i === n - 1 ? br : 1) : 0, low ? C.red : null); };
  const liveIn = (w, r) => w.room === r && (w.phase === 'play' || w.phase === 'ready' || w.phase === 'drain');
  // THE TANK (the pool, 2026-11-28): the gym's treatment. The way up is the right bubble column, under a hatch that three
  // drills open, each its own colour and lamp shape (colour is never the only cue), as the gym's are: RED rings under the
  // hanging suit's boots (SUIT_HITS hits), an AMBER lamp in each lifebuoy's ring (lit once struck), BLUE flags round the
  // capsule's hatch on the tank floor (EGRESS_HITS hits). The painted lifebuoy on the railing is the oxygen gauge.
  // THE MISSIONS' LAMPS (the tank and the hall, 2026-11-30; play.js MISSIONS). Each room: a MISSION BOARD of four lamps,
  // one a mission, its grade in small pips over it and its name printed under it (lit steady once passed, breathing
  // while it runs); a CLOCK of five lamps over the board that go out as a clocked step or the exam runs down; each
  // part's own count where that part is; and, the owner's rule, ONE shot lit as the next at every beat: the start shot
  // while nothing runs, the running step's part, the way up when it is open (or the exam's last part).
  const GRADE_COL = [C.green, DRILL.blue, DRILL.amber, DRILL.red];
  const misOf = (w, r) => (w.g.M ? w.g.M[r] : null);
  const misStepOf = (w, r) => (SIM.misStep ? SIM.misStep(w, r) : null);
  // the three lamps on a way up's gate: the first and second mission passed, and the exam
  const misDone = (w, r) => { const M = misOf(w, r); if (!M) return [-1, -1, -1]; const p = M.passed.slice(0, 3).filter((v) => v >= 0).sort((a, b) => a - b); return [p.length > 0 ? p[0] : -1, p.length > 1 ? p[1] : -1, M.passed[3]]; };
  // (stagger: the first and third names over their lamps, above their grade pips, for names too long for one row between the
  // flippers: the fuel tanks', 2026-12-02. Every mission's pips right over its own lamp, so each reads as one column; with the
  // pips under the raised names' lamps they sat beside the next name. The names under their lamps clear a ball resting on
  // either flipper)
  function misBoard(add, label, room, xs, y, names, clkX, stagger) {
    const B = SIM.MISSIONS[room].map((m, k) => {
      const up = stagger && k % 2 === 0;
      const lamp = add({ shape: 'ring', x: xs[k], y, r: 10.5, r0: 4.2, col: GRADE_COL[m.grade - 1], light: 34, key: 'mission' });
      const pips = Array.from({ length: m.grade }, (_, j) => add({ shape: 'dot', x: xs[k] + (j - (m.grade - 1) / 2) * 7, y: stagger ? y - 15 : y - 17, r: 2.4, col: GRADE_COL[m.grade - 1], light: 12, key: 'grade' }));
      label(names[k], xs[k], up ? y - 28 : y + 18, 5.6, 'center');
      return { lamp, pips };
    });
    const clk = Array.from({ length: 5 }, (_, j) => add({ shape: 'dot', x: (clkX == null ? (xs[0] + xs[3]) / 2 : clkX) + (j - 2) * 13, y: y - 34, r: 3.4, col: DRILL.white, light: 16, key: 'clock' }));
    return { B, clk };
  }
  function misBoardSet(K, set, w, room, br) {
    const M = misOf(w, room); if (!M) return;
    K.B.forEach((o, k) => {
      const v = M.passed[k] >= 0 ? 1 : M.run === k ? br : M.menu && M.sel === k ? 0.6 : 0;
      set(o.lamp, v); for (const q of o.pips) set(q, M.passed[k] >= 0 || M.run === k ? 0.8 : 0.25);
    });
    // the clock: a clocked step (grade 2's second part) or the exam, in five lamps that go out as it runs down
    let frac = -1;
    if (M.run >= 0) { const m = SIM.MISSIONS[room][M.run], st = m.steps[M.step];
      if (m.clock) frac = 1 - (w.t - M.t0) / m.clock; else if (st.clock) frac = 1 - (w.t - M.stepT) / st.clock; }
    // (2026-12-06: Life support's canister clock waits for the ball back at the flippers: all five breathe until it starts)
    // (2026-12-07: a step with no clock that waits, Circuit's vault, leaves the clock dark)
    if (M.wait && M.run >= 0 && SIM.MISSIONS[room][M.run].steps[M.step].clock) { K.clk.forEach((o) => set(o, br)); return; }
    K.clk.forEach((o, j) => set(o, frac < 0 ? 0 : frac > j / 5 ? 0.9 : 0));
  }
  // THE TANK (2026-11-30, its missions): the way up is the right bubbles into the neck under the hatch; the start shot is the
  // hoist's basket on the waterline (the capsule's hatch below it feeds it too); the control booth, the tank's canister, at
  // the top of the left bubbles.
  function buildPool({ add, label, G, CRM }) {
    // (2026-12-01, THE TANK AS A BUILDING: the playfield's inserts are the floor's shots: the way up into the right tube's
    // bell, the hoist's mouth turned to the right flipper, the airlock up the middle, the left tube's bell for the booth,
    // the rescue channel. The gantry's own lamps (the A I R lanes, the suit's count, the bolts, the tools, the dive hole)
    // stand on the gantry: TANKB.)
    const TCH = 12.5, rt = (cs) => cs.slice().reverse(), T = (ly) => 1000 + ly;
    // ---- the way up: three arrows up into the right tube's bell, UP in the lead (a white chase once the hatch is open) ----
    { const V = SIM.VENTS[1], tip = [V.cx, V.y0 + 4], ang = -Math.PI / 2, lens = [40, 32, 26]; let back = 0;
      G.neck = lens.map((len, j) => { const w = j ? 28 : 32, cy = tip[1] + back + len / 2; back += len + 5;
        return add({ shape: 'arrow', x: tip[0], y: cy, ang, len, w, col: DRILL.white, light: j ? 26 : 32, chase: j, name: j ? null : 'UP', key: 'neck' }); }); }
    // ---- the start shot: the hoist, on its mouth's line (turned to the right flipper) ----
    { const r = SIM.HOIST, gm = [(r.gate[0][0] + r.gate[1][0]) / 2, (r.gate[0][1] + r.gate[1][1]) / 2], far = [gm[0] - r.t0[0] * 150, gm[1] - r.t0[1] * 150];
      G.hoistRoute = rt(chevs(add, far, gm, 112, 2, 34, DRILL.white, 'hoist shot', TCH));
      label('HOIST', gm[0] - r.t0[0] * 96 - 34, gm[1] - r.t0[1] * 96 + 8, 7.2, 'center'); }
    // ---- the airlock, straight up the middle into the tank's foot ----
    G.airlockRoute = rt(chevs(add, [300, T(890)], [300, T(646)], 222, 2, 36, DRILL.blue, 'airlock shot', TCH));
    label('AIRLOCK', 300, T(742), 7.2, 'center');
    // ---- the left tube's bell: the control booth (air), a timed shot into the bubbles ----
    { const V = SIM.VENTS[0]; G.boothRoute = rt(chevs(add, [214, T(752)], [V.cx + 8, V.y0 + 40], 150, 2, 34, C.green, 'booth shot', TCH));
      label('BOOTH', V.cx + 14, V.y0 + 22, 5.6, 'center'); label('+60 S', V.cx + 14, V.y0 + 40, 11, 'center'); }
    // ---- the rescue channel: up the right of the tank to the lifebuoys ----
    G.buoyRoute = rt(chevs(add, [414, T(700)], [470, T(432)], 160, 2, 34, DRILL.red, 'rescue shot', TCH));
    label('RESCUE', 440, T(628), 7.2, 'center');
    // ---- the mission board, between the slings over the flippers ----
    G.board = misBoard(add, label, 1, [228, 276, 324, 372], T(800), ['SUIT', 'AIRLOCK', 'REPAIR', 'RESCUE']);
    // ---- the foot ----
    G.stars = SIM.INLANES.filter((p) => p.room === 1).map((p) => add({ shape: 'star', x: p.x, y: p.y - 12, r: 9, col: CRM, light: 30, key: 'inlane' }));
    G.sling = SIM.SLINGS.map((S2, i) => ({ S2, i })).filter((q) => q.S2.room === 1).map(({ S2, i }) => { const a = S2.pts[0], c = S2.pts[2], n = S2.n;
      const o = add({ shape: 'pill', x: (a[0] + c[0]) / 2 + n[0] * 20, y: (a[1] + c[1]) / 2 + n[1] * 20, ang: Math.atan2(c[1] - a[1], c[0] - a[0]), w: 22, h: 8, col: CRM, light: 26, key: 'sling' }); o.si = i; return o; });
    G.foot = add({ shape: 'pill', x: 300, y: 1906, w: 34, h: 11, col: C.red, light: 30, key: 'foot' }); label('FALL', 300, 1924, 5.6, 'center');
    return (w, set, t, g) => {
      const K2 = SIM.K, open = hatchOpenT(w), live = liveIn(w, 1), M = misOf(w, 1), st = misStepOf(w, 1), won = w.phase === 'won';
      const br = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6);
      // NEXT: the way up (open and nothing running, or the exam's last part); else the step's part; else the start shot.
      // The gantry's parts are reached by the hoist (the dive hole too: its own ring breathes up there)
      const part = won || !M || M.menu ? '' : st ? st.part : open ? 'up' : 'start';
      if (part === 'up') chaseSet(G, set, live); else for (const o of G.neck) set(o, 0);
      routeSet(set, G.hoistRoute, ['start', 'suit', 'lanes', 'gantry', 'tool', 'hoist', 'dive'].includes(part));
      routeSet(set, G.airlockRoute, part === 'airlock');
      routeSet(set, G.boothRoute, part === 'booth');
      routeSet(set, G.buoyRoute, part === 'buoys');
      misBoardSet(G.board, set, w, 1, br);
      for (let k2 = 0; k2 < 2; k2++) set(G.stars[k2], t - w.rollT[10 + k2] < 1.0 ? 1 : 0);
      for (const o of G.sling) set(o, t - w.slingT[o.si] < 0.3 ? 1 : 0);
      set(G.foot, w.room === 1 && w.phase === 'play' ? 0.5 : 0);
      void K2;
    };
  }
  // THE HALL (2026-11-28): the gym's treatment. The way up is the loading ramp into the centrifuge's cup, under a shutter
  // three drills open, each its own colour and lamp (colour is never the only cue): RED, a run in the simulator (a ring
  // round its scoop for each run); BLUE, the four console screens (each screen's own glass, in the standups); AMBER, the
  // three beacons (their lenses). The g gauge carries the oxygen.
  function buildHall({ add, label, G, CRM }) {
    const r0 = SIM.LOAD, TCH = 12.5, rt = (cs) => cs.slice().reverse();
    // ---- the way up: three arrows on the right flipper's shot into the loading ramp's mouth, UP in the lead ----
    // (trio-div: into the centrifuge's floor cup, 30 short of its middle)
    { const from = [337, 884], tip = CFHOLE ? (() => { const dx = CFHOLE.x - from[0], dy = CFHOLE.y - from[1], d = Math.hypot(dx, dy); return [CFHOLE.x - dx / d * 34, CFHOLE.y - dy / d * 34]; })() : [r0.X[0] - r0.t0[0] * 24, r0.Y[0] - r0.t0[1] * 24], lens = [56, 44, 36], w0 = 26;
      const L = Math.hypot(from[0] - tip[0], from[1] - tip[1]), ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L, ang = Math.atan2(uy, ux);
      let back = 0;
      G.neck = lens.map((len, j) => { const w = j ? w0 * (0.62 + 0.3 * len / lens[0]) : w0, cx = tip[0] - ux * (back + len / 2), cy = tip[1] - uy * (back + len / 2); back += len + 6;
        return add({ shape: 'arrow', x: cx, y: cy, ang, len, w, col: DRILL.white, light: j ? 26 : 32, chase: j, name: j ? null : 'UP', key: 'neck' }); }); }
    G.can = canIns(add, label, SIM.SAUCERS[2]);
    // ---- the start shot, the simulator: the left flipper's shot up the right into its ramp's mouth (2026-12-01, the hall as a
    // building: the capsule's lit hatch is its ring now, over the ramp; the old scoop is off the table). Its chevrons are the
    // beacons' route too (the capsule launches the ball up into them), lit amber then ----
    if (HPm) { const r = SIM.SIMR, tip = [r.X[0] - r.t0[0] * 26, r.Y[0] - r.t0[1] * 26], from = [300, 812], L = Math.hypot(tip[0] - from[0], tip[1] - from[1]), ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L;
      G.simRoute = rt(chevs(add, from, tip, L - 20, 2, 36, DRILL.white, 'simulator shot', TCH));
      label('SIMULATOR', from[0] + ux * (L - 104) + (HPm.canAt ? 52 : -40), from[1] + uy * (L - 104), 5.6, 'center'); }      // (trio-div: right of its chevrons, clear of the free canister's ring)
    else { const sc = SIM.SAUCERS[3];
      G.sim = add({ shape: 'ring', x: sc.x, y: sc.y, r: 28, r0: 24, col: DRILL.white, light: 40, key: 'simulator' });
      G.simRoute = rt(chevs(add, [300, 812], [sc.x, sc.y + 28], 150, 2, 36, DRILL.white, 'simulator shot', TCH));
      label('SIMULATOR', sc.x, sc.y + 44, 5.6, 'center'); }
    // ---- the loop: the right flipper's early shot at its mouth; its count (1G 2G 3G) up the left wall beside it ----
    // (2026-12-01: below the pump room, which covers the wall above 250)
    { const L0 = SIM.LOOP, m = [(L0.gate[0][0] + L0.gate[1][0]) / 2, (L0.gate[0][1] + L0.gate[1][1]) / 2], gy = HPm ? [338, 298, 258] : [300, 248, 196];
      G.loopRoute = rt(chevs(add, [372, 840], [m[0] + 6, m[1] + 18], 300, 3, 70, DRILL.blue, 'loop shot', TCH));
      // (trio-div: on the G-lane, its rollovers: a lamp on the lane's floor at each, its name beside it outside the lane)
      if (GLANE) G.loops = [0, 1, 2].map((j) => { const p = SIM.railPos(L0, L0.rollS[j]); const o = add({ shape: 'dot', x: p[0], y: p[1], r: 6.5, col: C.green, light: 26, key: 'g' }); label((j + 1) + 'G', p[0] + 40, p[1] + 2, 5.6, 'center'); return o; });
      else G.loops = [0, 1, 2].map((j) => { const o = add({ shape: 'dot', x: 64, y: gy[j], r: 6.5, col: C.green, light: 26, key: 'g' }); label((j + 1) + 'G', 64, gy[j] + 15, 5.6, 'center'); return o; });
      // the spinner's turns: ten little lamps in a ladder beside it, a turn each
      const p = SIM.railPos(L0, L0.spinS);
      G.turns = Array.from({ length: 10 }, (_, j) => add({ shape: 'dot', x: p[0] + 44, y: p[1] + 36 - j * 8, r: 2.8, col: DRILL.amber, light: 12, key: 'turns' }));
      label('SPIN', p[0] + 44, p[1] + 50, 5.6, 'center'); }
    // ---- the S I M lanes (on the gallery's deck since 2026-12-01: their lamps are the gallery's, HALLB) ----
    if (!HPm) { const LN = SIM.LANES.find((q) => q.room === 2);
      G.lanes = LN.x.map((x, i) => { const o = add({ shape: 'dot', x, y: LN.y, r: 7, col: C.green, light: 30, key: 'lane' }); label(LN.word[i], x, LN.y + 22, 7.2, 'center'); return o; }); }
    // ---- the beacons: the left flipper's natural shot up the right at them (on the gallery since 2026-12-01: the
    // simulator's shot, its chevrons lit amber) ----
    if (!HPm) { const bc = SIM.BUMPERS[SIM.BEACONS[2]]; G.beaRoute = rt(chevs(add, [258, 820], [bc[0] - 10, bc[1] + 30], 260, 3, 70, DRILL.amber, 'beacon shot', TCH)); }
    // ---- the flags: their lamps in their notches, and a short route to them ----
    G.flags = SIM.FLAGS.map((T) => add({ shape: 'tri', x: 503, y: T[1], ang: 0, sz: 8, col: CRM, light: 26, key: 'flag' }));
    G.flagRoute = rt(chevs(add, [330, 800], [500, 650], 168, 2, 40, DRILL.amber, 'flag shot', TCH));      // (168: at 150 its second lay on RE-ENTRY's grade)
    G.stars = SIM.INLANES.filter((p) => p.room === 2).map((p) => add({ shape: 'star', x: p.x, y: p.y - 12, r: 9, col: CRM, light: 30, key: 'inlane' }));
    G.kick = SIM.OUTLANES.filter((p) => p.room === 2).map((p) => { const o = add({ shape: 'shield', x: p.x, y: 852, r: 8, col: CRM, light: 30, key: 'kickback' }); label('KICK', p.x, 873, 5.6, 'center'); return o; });
    // ---- the mission board, low on the console ----
    // (2026-12-02: two either side of the way up's arrows, which ran through the middle of it, over the clock and two names;
    // the clock over the left pair)
    G.board = misBoard(add, label, 2, [186, 250, 340, 396], 742, ['CENTRIFUGE', 'DOCKING', 'POWER', 'RE-ENTRY'], 218);
    G.o2 = HPm ? null : o2Ins(add, 538, 157, 43, 4);      // (the gallery's oxygen dial since 2026-12-01, HALLB)
    G.foot = add({ shape: 'pill', x: 300, y: 906, w: 34, h: 11, col: C.red, light: 30, key: 'foot' }); label('FALL', 300, 924, 5.6, 'center');
    return (w, set, t, g) => {
      const open = hallOpenT(w), live = liveIn(w, 2), M = misOf(w, 2), st = misStepOf(w, 2), won = w.phase === 'won';
      const br = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6);
      const part = won || !M || M.menu ? '' : st ? st.part : open ? 'up' : 'start';
      if (part === 'up') chaseSet(G, set, live); else for (const o of G.neck) set(o, 0);
      routeSet(set, G.simRoute, part === 'start' || (HPm && part === 'beacons'), HPm && part === 'beacons' ? () => [1, DRILL.amber] : null);
      routeSet(set, G.loopRoute, part === 'loop' || part === 'spin' || part === 'lanes');
      if (G.beaRoute) routeSet(set, G.beaRoute, part === 'beacons');
      routeSet(set, G.flagRoute, part === 'flag');
      // (the red screen is lit on the screen itself, below in the stands' loop: the next shot then is the screen)
      if (G.sim) set(G.sim, part === 'start' ? br : M && M.menu ? 1 : 0);
      const cnt = M ? M.cnt : 0;
      for (let j = 0; j < 3; j++) set(G.loops[j], GLANE && t - g.glT[j] < 0.8 ? 1 : part === 'loop' ? (j < cnt ? 1 : 0.15) : 0);      // (the G-lane's: each lit as the ball rolls over it)
      for (let j = 0; j < 10; j++) set(G.turns[j], part === 'spin' ? (j < cnt ? 1 : 0.15) : 0);
      if (G.lanes) for (let i = 0; i < 3; i++) set(G.lanes[i], g.lanesH && g.lanesH[i] ? 1 : part === 'lanes' ? 0.3 * br : 0);
      canSet(G.can, set, w, t); if (G.o2) o2Set(G.o2, set, w);
      for (let i = 0; i < 3; i++) set(G.flags[i], w.drops[9 + i] ? (part === 'flag' ? 0.3 * br : 0) : 1);
      misBoardSet(G.board, set, w, 2, br);
      for (let k2 = 0; k2 < 2; k2++) { set(G.stars[k2], t - w.rollT[12 + k2] < 1.0 ? 1 : 0); set(G.kick[k2], t - w.kickT[2 + k2] < 0.5 ? 1 : 0.28); }
      set(G.foot, w.room === 2 && w.phase === 'play' ? 0.5 : 0);
    };
  }
  // THE ROCKET (the grey box, 2026-11-29): each room's inserts. The way up: three arrows on the shot into its mouth, UP in
  // the lead, dark while the gate stands and the cool white chase once it is open, as every room's. Each drill: R_HITS
  // lamps under its standup in its colour, one lit a hit, and its name; the NEXT drill's lamps breathe (easiest first,
  // amber, blue, red), under once a second. The canister's ring and rest lamps, and the inlanes' stars. R3-R5 give each
  // room its own routes off its drill map.
  //
  // WHAT TO DO NEXT, THE RULE (2026-11-29, owner on the pad: "There are no indicators/arrows on what to do next. So that
  // needs to be a rule throughout"). In every room, at every beat, one shot is lit as the next: a drill's route (its
  // chevrons on the ball's real way to it, a comet running toward the target, the target's own face breathing), then,
  // the third drill done, the way up's arrows lit and waiting while the gate goes, then their white chase. The canister's
  // chevrons breathe when it is worth a shot. The routes are the real shots (tools/vpinball/ascent-routes.js: from each
  // cradle, every flip that strikes the target, the median of the ball's paths back from the strike, the target end
  // first, at 30, 62 ... 190 from it; per room red, blue, amber, the canister). Run the tool again when a room changes.
  // (2026-12-02, run again for the engines as a building: of the fuel tanks', red moved 13 at its far end and blue by 1, so
  // those two are the new ones; the canisters' and the capsule's are kept as they were. The pad's first entry is unused: the
  // engines' are ENGINE_ROUTES)
  const ROCKET_ROUTES = [[[[463,342],[464,372],[452,402],[440,433],[428,463],[416,493]],[[161,603],[182,630],[197,657],[213,686],[229,713],[244,741]],[[417,604],[402,633],[388,661],[373,690],[359,718],[344,747]],[[65,499],[62,529],[72,556],[91,582],[110,608],[128,633]]],[[[306,218],[299,249],[293,281],[286,312],[279,343],[273,375]],[[207,480],[217,511],[227,541],[237,570],[247,601],[257,631]],[[449,602],[433,629],[417,655],[400,682],[383,710],[367,738]],[[75,497],[67,528],[69,557],[88,583],[108,608],[127,634]]],[[[298,378],[305,410],[311,441],[316,472],[322,504],[328,535]],[[147,603],[163,630],[180,657],[196,684],[212,712],[229,739]],[[412,565],[399,594],[392,623],[376,652],[359,680],[345,709]],[]]];
  const ROUTE_D0 = 30, RCH = 15;
  // chevrons along a route at these distances from its target, listed far to near (where the ball starts, to the target)
  // (noLane: no printed dark lane under them: the engines' painting is dark already, and ten routes' lanes streaked it)
  const routeChevs = (add, P, y0, ds, col, key, noLane) => { const lane = [];
    const cs = ds.slice().sort((a, b) => b - a).map((d) => { let acc = ROUTE_D0;
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (acc + L >= d) { const u = (d - acc) / (L || 1); return add({ shape: 'chev', x: a[0] + (b[0] - a[0]) * u, y: y0 + a[1] + (b[1] - a[1]) * u, ang: Math.atan2(a[1] - b[1], a[0] - b[0]), sz: RCH, col, light: 36, key, lane: noLane ? null : lane }); }
        acc += L; }
      return null; }).filter(Boolean);
    // the lane: through the chevrons' centres, run on past the first and the last by half a gap
    if (cs.length > 1) { const f = cs[0], s2 = cs[1], l = cs[cs.length - 1], p2 = cs[cs.length - 2];
      lane.push([f.x + (f.x - s2.x) * 0.5, f.y + (f.y - s2.y) * 0.5], ...cs.map((o) => [o.x, o.y]), [l.x + (l.x - p2.x) * 0.5, l.y + (l.y - p2.y) * 0.5]); }
    return cs; };
  // ---- FOOTPRINTS (2026-12-02, the owner on the engines: "can you make sure that these indicators don't overlap?") ----
  // An insert's or a label's outline on the floor, as a circle or a box turned along it (room coordinates), so a route's
  // chevrons can be slid along their route until they touch nothing already placed. measure.overlaps(room) paints the real
  // shapes and checks what this approximates.
  const fpOf = (o) => {
    if (o.shape === 'chev') { const z = o.sz, a = o.ang; return { b: [o.x + Math.cos(a) * 0.05 * z, o.y + Math.sin(a) * 0.05 * z, Math.cos(a), Math.sin(a), 0.95 * z, z] }; }
    if (o.shape === 'arrow') return { b: [o.x, o.y, Math.cos(o.ang), Math.sin(o.ang), o.len / 2, o.w / 2] };
    if (o.shape === 'pill' || o.shape === 'badge') return { b: [o.x, o.y, 1, 0, o.w / 2, o.h / 2] };
    return { c: [o.x, o.y, o.r || o.sz || 6] };
  };
  const fpLabel = (text, x, y, cap, align) => { const w = text.length * cap * 1.08 + 6, h = cap + 5.2, cx = align === 'right' ? x - w / 2 : align === 'left' ? x + w / 2 : x; return { b: [cx, y, 1, 0, w / 2, h / 2] }; };
  function fpHit(A, B, gap) {
    const g = gap == null ? 2 : gap;
    const boxPts = (b) => [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => [b[0] + b[2] * b[4] * i - b[3] * b[5] * j, b[1] + b[3] * b[4] * i + b[2] * b[5] * j]);
    const cb = (c, b) => { const dx = c[0] - b[0], dy = c[1] - b[1], u = clamp(dx * b[2] + dy * b[3], -b[4], b[4]), v = clamp(-dx * b[3] + dy * b[2], -b[5], b[5]);
      const px = b[0] + b[2] * u - b[3] * v, py = b[1] + b[3] * u + b[2] * v; return Math.hypot(c[0] - px, c[1] - py) < c[2] + g; };
    if (A.c && B.c) return Math.hypot(A.c[0] - B.c[0], A.c[1] - B.c[1]) < A.c[2] + B.c[2] + g;
    if (A.c) return cb(A.c, B.b); if (B.c) return cb(B.c, A.b);
    const PA = boxPts(A.b), PB = boxPts(B.b);
    for (const b of [A.b, B.b]) for (const [ax, ay] of [[b[2], b[3]], [-b[3], b[2]]]) {
      const pa = PA.map((p) => p[0] * ax + p[1] * ay), pb = PB.map((p) => p[0] * ax + p[1] * ay);
      if (Math.max(...pa) + g <= Math.min(...pb) || Math.max(...pb) + g <= Math.min(...pa)) return false; }
    return true;
  }
  // a route's chevrons at ds along it (as routeChevs), slid along it together until none touches what is in occ; fewer
  // (dropping the farthest) when no slide fits. Its chevrons go into occ.
  function fitRoute(add, P, y0, ds, col, key, noLane, occ, slide, exact) {
    const at = (d) => { let acc = ROUTE_D0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (acc + L >= d) { const u = (d - acc) / (L || 1); return { shape: 'chev', x: a[0] + (b[0] - a[0]) * u, y: y0 + a[1] + (b[1] - a[1]) * u, ang: Math.atan2(a[1] - b[1], a[0] - b[0]), sz: RCH }; } acc += L; } return null; };
    const [lo, hi] = slide || [-24, 60];
    for (let n = ds.length; n >= (exact ? ds.length : 1); n--) {
      const base = ds.slice(0, n), shifts = []; for (let sh = 0; sh <= Math.max(-lo, hi); sh += 2) { if (sh <= hi) shifts.push(sh); if (sh && -sh >= lo) shifts.push(-sh); }
      for (const sh of shifts) { const ps = base.map((d) => at(d + sh)); if (ps.some((p) => !p)) continue;
        const fps = ps.map((p) => fpOf(Object.assign({}, p, { y: p.y - y0 })));
        if (fps.every((f) => occ.every((o) => !fpHit(f, o)))) { const cs = routeChevs(add, P, y0, base.map((d) => d + sh), col, key, noLane); occ.push(...fps); return cs; } }
    }
    if (exact) return null;
    const cs = routeChevs(add, P, y0, ds, col, key, noLane); cs.forEach((o) => occ.push(fpOf(Object.assign({}, o, { y: o.y - y0 })))); fitRoute.fails.push(key + ' ' + col); return cs;
  }
  fitRoute.fails = [];
  // a rocket room's next drill: the easiest still to do (amber, blue, red), none once its gate is going
  const rocketNext = (w, k) => { const g = w.g; if (!g.drillR || w.phase === 'won') return -1; const dR = g.drillR[k]; if (dR.every((v) => v >= 0)) return -1; return [2, 1, 0].find((q) => dR[q] < 0); };
  const buildRocket = (k) => function ({ add: add0, label: label0, G, CRM }) {
    const room = 3 + k, r0 = SIM.RAMPS_R[k], y0 = SIM.ROOMS[room].y0, RT = ROCKET_ROUTES[k] || [];
    // (footprints, and each route fitted round what is placed: no indicator over another, 2026-12-02)
    const occ = [], add = (o) => { const r = add0(o); if (o.shape !== 'chev') occ.push(fpOf(Object.assign({}, o, { y: o.y - y0 }))); return r; };
    const label = (text, x, y, cap, align, o2) => { occ.push(fpLabel(text, x, y - y0, cap, align)); return label0(text, x, y, cap, align, o2); };
    { const tip = [r0.X[0] - r0.t0[0] * 24, r0.Y[0] - r0.t0[1] * 24], from = r0.t0[0] < 0 ? [337, y0 + 884] : [263, y0 + 884], lens = [56, 44, 36], w0 = 26;
      const L = Math.hypot(from[0] - tip[0], from[1] - tip[1]), ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L, ang = Math.atan2(uy, ux);
      let back = 0;
      G.neck = lens.map((len, j) => { const w = j ? w0 * (0.62 + 0.3 * len / lens[0]) : w0, cx = tip[0] - ux * (back + len / 2), cy = tip[1] - uy * (back + len / 2); back += len + 6;
        return add({ shape: 'arrow', x: cx, y: cy, ang, len, w, col: DRILL.white, light: j ? 26 : 32, chase: j, name: j ? null : (k === 2 ? 'ORBIT' : 'UP'), key: 'neck' }); }); }
    const s0 = SIM.SAUCERS.find((q) => q.room === room && q.kind === 'can');
    G.can = s0 ? canIns(add, label, s0) : null;
    G.drills = SIM.RCHECKS.filter((q) => q.room === room).map((q) => { const T = SIM.STANDS[q.id], n = SIM.K.R_HITS;
      const dots = Array.from({ length: n }, (_, i) => add({ shape: 'dot', x: T[0] + (i - (n - 1) / 2) * 17, y: T[1] + 24, r: 5.5, col: DRILL_COL[q.d], light: 24, key: 'drill' }));
      label(SIM.R_DRILLS[k][q.d].name.toUpperCase(), T[0], T[1] + 44, 5.6, 'center');
      return { q, dots, route: [] }; });
    G.stars = SIM.INLANES.filter((p) => p.room === room).map((p) => add({ shape: 'star', x: p.x, y: p.y - 12, r: 9, col: CRM, light: 30, key: 'inlane' }));
    // each drill's route: three chevrons on the ball's way to it, 70, 112 and 154 short of it, then the canister's two
    // (breathing when it is worth a shot, as the gym's); placed last and fitted round every lamp, name and each other
    for (const D of G.drills) { const P = RT[D.q.d]; if (P && P.length) D.route = fitRoute(add0, P, y0, [70, 112, 154], DRILL_COL[D.q.d], 'drill shot', false, occ); }
    G.canChev = G.can && RT[3] && RT[3].length ? fitRoute(add0, RT[3], y0, [66, 104], C.green, 'canister shot', false, occ) : [];
    return (w, set, t, g) => {
      const open = SIM.rocketOpen(w, k), live = w.room === room && (w.phase === 'play' || w.phase === 'held' || w.phase === 'drain'), dR = g.drillR ? g.drillR[k] : [-1, -1, -1], hR = g.hitsR ? g.hitsR[k] : [0, 0, 0];
      // the way up: the white chase once open; with the third drill done and the gate on its way (the pad's ignition),
      // its arrows lit and waiting, steady; dark before
      const going = !open && dR.every((v) => v >= 0);
      if (open) chaseSet(G, set, live); else for (const o of G.neck) set(o, going && w.phase !== 'won' ? 0.55 : 0);
      const nextD = open ? -1 : rocketNext(w, k), br = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
      for (const D of G.drills) { const d = D.q.d, done = dR[d] >= 0; D.dots.forEach((o, i) => set(o, done ? (open ? 0.5 : 1) : i < hR[d] ? 1 : d === nextD ? 0.3 + 0.45 * br : 0)); routeSet(set, D.route, d === nextD); }
      if (G.can) canSet(G.can, set, w, t);
      const worth = G.can && SIM.canLit(w, G.can.s0.i) && g.o2 < SIM.K.O2_MAX - SIM.K.O2_CAN / 2 && w.phase !== 'won';
      for (const o of G.canChev) set(o, worth ? br : 0);
      for (let k2 = 0; k2 < G.stars.length; k2++) set(G.stars[k2], t - w.rollT[8 + room * 2 + k2] < 1.0 ? 1 : 0);
    };
  };
  // THE ENGINES (R3, 2026-11-29): the rules kit's lamps, each at its own shot, each drill in its colour (colour is never
  // the only cue: its shape and its print too). HAS TO BE DONE: AMBER a ring round each gauge, lit once lit; BLUE a pill
  // by each umbilical arm (while the window runs the other arm's breathes, its light falling as the time runs out);
  // RED a ring round each turbopump, lit while it spins, and two lamps by the fuel line's mouth, one a pumped ride. The
  // next shot (the rule): the routes off the real shots to a gauge still dark, then the arms (in the window, the other
  // one), then the pumps while none spins and the fuel line while one does; the third drill done, the way up's arrows
  // lit and waiting; after liftoff their chase. CAN BE DONE, each by its own shot: the fuel line's ladder (five lamps,
  // named), the throttle's multiplier (2X 3X 5X), the bumpers' level (four under the valves), the I G N lanes, the vents
  // (lit, with the air they give), the kickbacks (shields at the outlanes, lit while armed), ball save (SAVE between the
  // flippers), the extra ball (a white ring round the canister). Routes: tools/vpinball/ascent-routes.js on the final
  // layout; the two arms' straightened (their median paths ran through rebounds), on their shots' line from the cradle.
  // (2026-12-02, the engines as a building: the gauges', the pumps' and the fuel line's regenerated on the new physics; the
  // arms' kept (their banks and the flippers did not move, and the tool's medians ran through rebounds again); the canister's
  // kept (in its locker it is a 4 ms shot, as built: the tool finds no route). The I G N lanes' lamps are on the deck now, and
  // the vents' rings where the vents are: the left one's at the grille on the left stack's face, the right one's round the
  // stack's hole)
  const ENGINE_ROUTES = {"gauge0":[[110,454],[124,482],[139,511],[154,539],[169,567],[182,596]],"gauge1":[[297,464],[304,495],[310,527],[316,558],[321,589],[327,621]],"gauge2":[[366,376],[357,407],[349,438],[341,470],[333,501],[324,532]],"gauge3":[[399,461],[374,479],[349,499],[325,519],[303,542],[286,566]],
    "umb0":[[84,473],[102,503],[115,532],[131,559],[147,587],[163,614]],"umb1":[[510,233],[497,260],[483,289],[469,318],[455,347],[441,375]],"pump0":[[154,657],[165,685],[178,712],[190,738],[208,766],[227,794]],"pump1":[[401,633],[386,662],[372,690],[357,719],[342,747],[328,776]],"fuel":[[453,671],[434,699],[416,725],[396,750],[377,776],[358,802]],"can":[[78,416],[96,441],[111,469],[126,498],[141,526],[156,554]]};
  function buildEngines({ add: add0, label: label0, G, CRM }) {
    const room = 3, r0 = SIM.RAMPS_R[0], y0 = SIM.ROOMS[room].y0, ER = ENGINE_ROUTES, Y = (ly) => y0 + ly, K = SIM.K, EP = SIM.EP;
    // (every insert and label's footprint, room-local, for the routes fitted last: no indicator over another, 2026-12-02)
    const occ = [], add = (o) => { const r = add0(o); occ.push(fpOf(Object.assign({}, o, { y: o.y - y0 }))); return r; };
    const label = (text, x, y, cap, align, o2) => { occ.push(fpLabel(text, x, y - y0, cap, align)); return label0(text, x, y, cap, align, o2); };
    { const tip = [r0.X[0] - r0.t0[0] * 24, r0.Y[0] - r0.t0[1] * 24], from = [337, y0 + 884], lens = [56, 44, 36], w0 = 26;
      const L = Math.hypot(from[0] - tip[0], from[1] - tip[1]), ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L, ang = Math.atan2(uy, ux);
      let back = 0;
      G.neck = lens.map((len, j) => { const w = j ? w0 * (0.62 + 0.3 * len / lens[0]) : w0, cx = tip[0] - ux * (back + len / 2), cy = tip[1] - uy * (back + len / 2); back += len + 6;
        return add({ shape: 'arrow', x: cx, y: cy, ang, len, w, col: DRILL.white, light: j ? 26 : 32, chase: j, name: j ? null : 'UP', key: 'neck' }); }); }
    // the canister on the left wall, and the extra ball: a white ring round it, lit once the ladder has lit it
    const s0 = SIM.SAUCERS.find((q) => q.room === room && q.kind === 'can');
    // (2026-12-02: the canister in its locker. Its lamps in a stack over the locker's top, where nothing else is: its ring round
    // the alcove's mouth, its six refill lamps in a row, its name, and the extra ball's star and name. Round it, as before,
    // the refill lamps lay on the extra ball's ring, and both on gauge 1's)
    // (its ring round the alcove was inside the locker block, hidden from the camera: its lit lamp leads the stack instead,
    // and the stack keeps left of the LOX line, which hides the floor under it)
    G.can = { s0, ring: add({ shape: 'dot', x: 50, y: Y(286), r: 6, col: C.green, light: 64, key: 'canister' }),
      rest: [0, 1, 2, 3, 4, 5].map((i) => add({ shape: 'dot', x: 50 + i * 10, y: Y(304), r: 3.6, col: C.green, light: 20, key: 'recharge' })) };
    label('OXYGEN', 61, Y(286), 5.6, 'left');
    G.extra = add({ shape: 'star', x: 74, y: Y(244), r: 8, col: DRILL.white, light: 40, key: 'extra ball' });
    label('EXTRA BALL', 74, Y(262), 5.6, 'center');
    // AMBER: a ring round each gauge; the skill shot's gauge is named
    // (rings 28 round, for the bigger dials, 2026-12-02; their names under them)
    G.gauges = EP.gauges.map(([x, ly]) => add({ shape: 'ring', x, y: Y(ly), r: 28, r0: 24.5, col: DRILL.amber, light: 30, key: 'gauge' }));
    label('PRESSURE', EP.gauges[1][0], Y(EP.gauges[1][1] + 42), 5.6, 'center');
    label('SKILL SHOT', EP.gauges[SIM.SKILL_GAUGE][0], Y(EP.gauges[SIM.SKILL_GAUGE][1] + 42), 5.6, 'center');
    // (the gauges' routes cross the painting's pale middle panels, where their amber measured 2.6:1 on desktop: they get
    // the printed dark lane the other rooms' routes have; the engines' other routes run over dark paint and go without.
    // All the routes are placed last, fitted round everything: below)
    // BLUE: a pill by each umbilical arm (stood on end along the bank), and its shields: the kickbacks at the outlanes
    G.arms = EP.umb.map((U) => add({ shape: 'pill', x: U.x + U.face * 34, y: Y(U.ys[1]), w: 11, h: 52, col: DRILL.blue, light: 30, key: 'arm' }));
    EP.umb.forEach((U) => label('ARM', U.x + U.face * 34, Y(U.ys[2] + 38), 5.6, 'center'));

    G.kickIdx = SIM.KICKS.map((Q, i) => (Q.room === room ? i : -1)).filter((i) => i >= 0);
    G.kick = SIM.OUTLANES.filter((p) => p.room === room).map((p) => { const o = add({ shape: 'shield', x: p.x, y: Y(852), r: 8, col: CRM, light: 30, key: 'kickback' }); label('KICK', p.x, Y(873), 5.6, 'center'); return o; });
    // RED: a ring round each turbopump while it spins; two lamps by the fuel line's mouth, a pumped ride each
    G.pumpRings = EP.pumps.map(([x, ly, r]) => add({ shape: 'ring', x, y: Y(ly), r: r + 9, r0: r + 5.5, col: DRILL.red, light: 36, key: 'pump' }));
    const fm = SIM.RAMP_F.gate, fx = (fm[0][0] + fm[1][0]) / 2, fy = (fm[0][1] + fm[1][1]) / 2;
    G.fuelRuns = Array.from({ length: K.FUEL_RUNS }, (_, i) => add({ shape: 'dot', x: fx + 34 + i * 18, y: fy + 26, r: 5.5, col: DRILL.red, light: 24, key: 'fuel run' }));
    label('FUEL', fx + 34 + 9 * (K.FUEL_RUNS - 1), fy + 44, 5.6, 'center');
    // the fuel line's ladder: five lamps up a column, each named, lit to the rung reached. (2026-12-02: up under the skirt's
    // face, right of the valves, where the fuel line lets its ball out above it; in the middle of the bay it stood in three
    // gauges' routes)
    const LAD = ['10K', 'JACKPOT', 'POST', 'EXTRA BALL', '250K'];
    // (then a row over the flippers, between the slingshots, read left to right: under the skirt gauge 3's raised dial hid its
    // lower rungs from the camera, and every other open floor is some shot's route)
    G.ladder = LAD.map((nm, i) => { const x = 208 + i * 46, y = Y(814); label(nm, x, Y(830), 5.2, 'center'); return add({ shape: 'dot', x, y, r: 5.5, col: CRM, light: 22, key: 'ladder' }); });
    label('FUEL LINE', 300, Y(797), 5.2, 'center');
    // the throttle's multiplier, by its bank on the right wall
    const TH = EP.throttle;
    // (in from the wall, under SKILL SHOT: by the wall, the throttle's levers and the fuel line over them hid them)
    G.mult = ['2X', '3X', '5X'].map((nm, i) => { const x = TH.x - 66, y = Y(534 - i * 22); label(nm, x - 11, y, 5.2, 'right'); return add({ shape: 'dot', x, y, r: 5.5, col: CRM, light: 22, key: 'multiplier' }); });
    // the bumpers' level: four lamps under the valves
    const vc = EP.valves[2];
    G.level = [-1.5, -0.5, 0.5, 1.5].map((u) => add({ shape: 'dot', x: vc[0] + u * 24, y: Y(vc[1] + 44 - Math.abs(u) * 6), r: 5, col: CRM, light: 20, key: 'level' }));
    label('LEVEL', vc[0], Y(vc[1] + 62), 5.2, 'center');
    // the I G N lanes: a lamp in each, its letter under it
    const LN = SIM.LANES.find((q) => q.room === room);
    G.ign = SIM.ENG ? [] : LN.x.map((x, i) => { label('IGN'[i], x, LN.y + 36, 5.6, 'center'); return add({ shape: 'dot', x, y: LN.y + 18, r: 5.5, col: CRM, light: 22, key: 'lane' }); });
    // the vents: a ring round each, and the air a lit one gives
    // (the left vent's name below its stack, clear of the LOX line climbing past it; the right's below the stack's arch)
    G.vents = EP.vents.map(([x, ly], k) => { label('+' + K.VENT_O2 + ' S AIR', SIM.ENG && k === 0 ? x - 25 : x, Y(ly + (SIM.ENG ? (k === 0 ? 45 : 32) : 30)), 5.6, 'center'); return add({ shape: 'ring', x, y: Y(ly), r: 24, r0: 20.5, col: C.green, light: 30, key: 'vent' }); });
    // ball save, between the flippers
    G.save = add({ shape: 'pill', x: 300, y: Y(906), w: 34, h: 11, col: CRM, light: 30, key: 'ball save' }); label('SAVE', 300, Y(924), 5.6, 'center');
    G.stars = SIM.INLANES.filter((p) => p.room === room).map((p) => add({ shape: 'star', x: p.x, y: p.y - 12, r: 9, col: CRM, light: 30, key: 'inlane' }));
    // the floor the LOX and fuel lines hide from the camera (under each, moved up the table by its height): no chevron there
    for (const r of [SIM.RAMP_E, SIM.RAMP_F]) for (let sv = 0; sv < r.L; sv += 8) { const [x, yy, z] = SIM.railPos(r, sv); if (z < 12 || yy - y0 < 200) continue; occ.push({ c: [x, yy - y0 - 0.45 * z, 20] }); }
    // the routes last, fitted round everything above and each other: the first drill's first (AMBER, the gauges), then BLUE,
    // RED, then the canister's. Each slides along its own route; none lies on another indicator
    G.gRoutes = EP.gauges.map((p, k) => fitRoute(add0, ER['gauge' + k], y0, [58, 92, 126], DRILL.amber, 'drill shot', false, occ));
    // (gauge 1, the left arm and the canister are one shot, the right flipper's up the left side: their three routes ran
    // side by side 25 apart, under chevrons 30 wide. They share gauge 1's chevrons, lit in the colour of the one wanted now)
    G.uRoutes = [0, 1].map((s) => (s === 0 ? G.gRoutes[0] : fitRoute(add0, ER['umb' + s], y0, [50, 82, 114], DRILL.blue, 'drill shot', true, occ)));
    G.pRoutes = [0, 1].map((k) => fitRoute(add0, ER['pump' + k], y0, [64, 98, 132], DRILL.red, 'drill shot', true, occ));
    G.fRoute = fitRoute(add0, ER.fuel, y0, [58, 92, 126], DRILL.red, 'drill shot', true, occ);
    G.canChev = G.gRoutes[0];
    return (w, set, t, g) => {
      const E = g.E, open = SIM.rocketOpen(w, 0), live = w.room === room && (w.phase === 'play' || w.phase === 'held' || w.phase === 'drain'), dR = g.drillR ? g.drillR[0] : [-1, -1, -1];
      const going = !open && dR.every((v) => v >= 0), done = open ? 0.5 : 1;
      if (open) chaseSet(G, set, live); else for (const o of G.neck) set(o, going && w.phase !== 'won' ? 0.55 : 0);
      const nextD = open ? -1 : rocketNext(w, 0), br = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
      // AMBER
      // (2026-12-02, the owner: the indicators did not say what to do. The next task's targets breathe in its colour, each
      // where the ball must go, and its chevrons lead there; done, they are lit steady)
      const want = 0.3 + 0.45 * br;
      G.gauges.forEach((o, k) => set(o, dR[2] >= 0 || E.gauges[k] ? done : nextD === 2 ? want : 0));
      G.gRoutes.forEach((R, k) => { if (k) routeSet(set, R, nextD === 2 && !E.gauges[k]); });
      // BLUE: in the window, the arm hit lit, the other breathing, its light falling with the time left
      const win = dR[1] < 0 && E.umbSide >= 0 && t - E.umbT <= K.UMB_WIN, left = win ? 1 - (t - E.umbT) / K.UMB_WIN : 0;
      G.arms.forEach((o, s) => set(o, dR[1] >= 0 ? done : win ? (s === E.umbSide ? 1 : Math.max(0.35, left) * br) : nextD === 1 ? want : 0));
      routeSet(set, G.uRoutes[1], nextD === 1 && (!win || E.umbSide === 0));
      // RED
      const pumping = SIM.pumpOn(w);
      G.pumpRings.forEach((o, k) => set(o, t < E.pumpUntil[k] ? 1 : nextD === 0 && !pumping ? want : 0));
      G.fuelRuns.forEach((o, i) => set(o, dR[0] >= 0 || i < E.fuelRuns ? done : nextD === 0 && pumping && i === E.fuelRuns ? want : 0));
      G.pRoutes.forEach((R) => routeSet(set, R, nextD === 0 && !pumping));
      routeSet(set, G.fRoute, nextD === 0 && pumping);
      // what can be done, each at its own shot
      G.ladder.forEach((o, i) => set(o, i < E.rung ? 1 : 0));
      G.mult.forEach((o, i) => set(o, i < E.multI ? 1 : 0));
      G.level.forEach((o, i) => set(o, i < E.lvl ? 1 : 0));
      G.ign.forEach((o, i) => set(o, E.lanes[i] ? 1 : 0));
      G.vents.forEach((o, k) => set(o, SIM.ventLit(w, k) ? 0.55 + 0.45 * br : 0));
      G.kick.forEach((o, s) => set(o, g.kick[s] ? 1 : t - w.kickT[G.kickIdx[s]] < 0.5 ? 1 : 0.12));
      set(G.save, t < g.saveUntil ? (g.saveUntil - t < 2 ? br : 1) : 0);
      set(G.extra, E.extraLit ? 0.55 + 0.45 * br : 0);
      canSet(G.can, set, w, t);
      const worth = SIM.canLit(w, s0.i) && g.o2 < K.O2_MAX - K.O2_CAN / 2 && w.phase !== 'won';
      // the shared corridor up the left (gauge 1's chevrons): amber for gauge 1 when the gauges are next, else blue for the
      // left arm when the arms are, else green for the canister when it is worth a shot
      { const wG = nextD === 2 && !E.gauges[0], wU = nextD === 1 && (!win || E.umbSide === 1), wC = worth;
        routeSet(set, G.gRoutes[0], wG || wU || wC, () => [1, wG ? null : wU ? DRILL.blue : C.green]); }
      for (let k2 = 0; k2 < G.stars.length; k2++) set(G.stars[k2], t - w.rollT[8 + room * 2 + k2] < 1.0 ? 1 : 0);
    };
  }
  // THE FUEL TANKS (R4) as a building (2026-12-02): their inserts, the training rooms' and the engines' system on this room's
  // parts. THE NEXT SHOT, lit at every beat, on the routes the real shots take (tools/vpinball/ascent-routes.js, TANK_ROUTES):
  // the pump while nothing runs (the start shot, white); the running step's part (the drain valve cyan, its chevrons set into
  // the glass the shot runs up; the boil-off vent green; a ring frame amber; the lit bolt red, its route moving with it; the
  // bottles by the pump's route, blue; the pump white); the feed line's UP arrows once the separation is armed (or for the
  // exam's last part), their white chase. THE MISSION BOARD between the slings (chosen at the pump), its clock over it. What
  // can be done at any time, each by its part: the feed line's ladder (10K, JACKPOT, POST, EXTRA BALL, 250K) and the ring
  // frames' multiplier (2X 3X 5X, the engines' throttle's) on the floor between the feed line and the right wall; the extra
  // ball by the drain valve (the oxygen tap on it gives it); the kickbacks, ball save, the inlane stars. On the machine
  // itself (TNKB): the L O X lanes and the bottles' level on the deck, the bolts' lamps on the bolts,
  // Chill-down's count on the valve's hood, the oxygen tap's lamp on its canister, the staging lamps on the feed line.
  // (routes: the frame's is the real one, the ball's way back down off the deck's face into the bank; the chevrons near it)
  // (tools/vpinball/ascent-routes.js's method, option B's targets: the sinkhole (valve), the gauge bumpers, the leak targets, 2026-12-04;
  // the route the SHOT: of a side's strikes, the largest group arriving on one heading (12 degrees), the median of their paths
  // back, the side with the larger group (round the gauge bumpers most strikes are rebounds: the median of them all zigzagged).
  // The boil-off vent's on the spillway chute's outer side (play.js 5f05f3d): the right flipper's straight shot up the plinth's flank.
  // Re-aimed 2026-12-04 (sheet P): the vent's and the three bolts' routes measured again for their new places and the held ball's
  // new spot, the same method (the vent's now the left flipper's shot, up past the sinkhole's right; bolt 3's the left flipper's
  // too, as bolts 1 and 2). The others stand as they were measured before the inlane fix: measured again now, none moves more than 4.1)
  const TANK_ROUTES = {"pump":[[220,478],[230,508],[240,538],[250,569],[260,599],[270,629]],"valve":[[281,575],[272,606],[264,637],[257,668],[250,699],[243,731]],"vent":[[310,453],[304,484],[298,516],[291,547],[285,579],[278,610]],"gauge0":[[444,553],[429,581],[413,609],[398,638],[383,666],[368,695]],"gauge1":[[466,530],[447,553],[432,581],[416,609],[401,637],[386,665]],"gauge2":[[443,646],[425,672],[407,699],[389,726],[372,752],[354,778]],"leak0":[[110,538],[127,565],[143,592],[160,619],[177,647],[194,675]],"leak1":[[123,602],[141,626],[159,653],[179,679],[196,706],[214,733]],"leak2":[[137,684],[157,708],[177,733],[196,757],[217,782],[237,807]],"bolt0":[[322,276],[337,304],[352,332],[367,360],[368,390],[360,421]],"bolt1":[[393,246],[384,277],[374,308],[365,340],[356,371],[345,402]],"bolt2":[[406,228],[396,258],[387,289],[378,320],[369,351],[361,381]],"feed":[[401,398],[390,427],[379,457],[369,487],[359,518],[349,548]]};
  function* buildTanks({ add: add0, label: label0, G, CRM }) {
    const room = 4, y0 = SIM.ROOMS[room].y0, TR4 = TANK_ROUTES, Y = (ly) => y0 + ly, FP = SIM.FP, r0 = SIM.RAMP_T;
    // (every insert and label's footprint, room-local, for the routes fitted last: no indicator over another)
    const occ = [], add = (o) => { const r = add0(o); occ.push(fpOf(Object.assign({}, o, { y: o.y - y0 }))); return r; };
    const label = (text, x, y, cap, align, o2) => { occ.push(fpLabel(text, x, y - y0, cap, align)); return label0(text, x, y, cap, align, o2); };
    // the well's glass (the floor there is glass: a route's chevron on it is drawn on the glass itself, TNKB.glassIns); its
    // chrome bead round it, the hatches' holes, the sinkhole's dish and its lamps: nothing printed there
    const WC = FP.well.C, WCUT = TNKB.well ? TNKB.well.cut : FP.well.R0 + 6.5, inGlass = (x, ly, r) => Math.hypot(x - WC[0], ly - WC[1]) < WCUT - (r || 0);
    for (let a = 0; a < 360; a += 5) occ.push({ c: [WC[0] + Math.cos(a * Math.PI / 180) * WCUT, WC[1] + Math.sin(a * Math.PI / 180) * WCUT, 5] });
    for (const [hx, hy] of [FP.hatch, FP.wayIn]) occ.push({ c: [hx, hy, 22] });
    occ.push({ c: [FP.sink[0], FP.sink[1], 34] });
    for (const q of TNKB.chillAt || []) occ.push({ c: [q[0], q[1], 7] });
    if (TNKB.tapAt) occ.push({ c: [TNKB.tapAt[0], TNKB.tapAt[1], 16] });
    // the floor the raised parts hide from the camera (each moved up the table by its height): the feed line's girder, the ice run
    // round the tank, the spillway's chute, the drum, the gauge bumpers, the leak bank and its targets: no chevron there
    for (let sv = SIM.RAMP_T.lowIn; sv < SIM.RAMP_T.forkS; sv += 8) { const [x, yy, z] = SIM.railPos(SIM.RAMP_T, sv); if (yy - y0 < 120) continue; occ.push({ c: [x, yy - y0 - 0.45 * (z + 15), 22] }); }
    // (trio-div: the feed chute's walls and the floor between them, the mouth to the cup)
    if (r0.chute) for (let sv = 0; sv <= r0.kickS; sv += 6) { const [x, yy] = SIM.railPos(r0, sv); occ.push({ c: [x, yy - y0 - 5, 25] }); }
    occ.push({ c: [FP.island[0], FP.island[1] - 20, FP.island[2] + 8] });
    // (and the spillway's chute, down the plinth's flank onto the floor: the vent's route runs up beside it)
    for (let sv = 0; sv <= SIM.SPILLW.L; sv += 6) { const [x, yy, z] = SIM.railPos(SIM.SPILLW, sv); occ.push({ c: [x, yy - y0 - 0.45 * (z + 10), 19] }); }
    { const p = SIM.railPos(SIM.PUMP, SIM.PUMP.holdS); occ.push({ c: [p[0], p[1] - y0 - 10, 26] }); }
    for (const id of SIM.TGAUGES || []) { const [x, y, r] = SIM.BUMPERS[id]; occ.push({ c: [x, y - y0 - 6, r + 7] }); }
    // (the boil-off vent, standing free on the floor since the re-aim: its housing (31 high) and the floor it hides up the table)
    { const T = SIM.STANDS[SIM.VENT4]; for (const u of [-T[4], 0, T[4]]) occ.push({ c: [T[0] + T[2] * u, T[1] - y0 + T[3] * u - 7, 13] }); }
    // (a leak target: its frame along its face, and the floor it hides up the table (0.45 of its 41 height): three circles on the
    // face moved 9 up the table; one round circle from its middle reached in front of the face over the next target's route)
    for (const id of SIM.LEAKS || []) { const T = SIM.STANDS[id]; for (const u of [-T[4], 0, T[4]]) occ.push({ c: [T[0] + T[2] * u - T[5] * 2, T[1] - y0 + T[3] * u - 9, 13] }); }
    for (const q of SIM.TNK.leakBody || []) { const cx = (q[0][0] + q[1][0] + q[2][0] + q[3][0]) / 4, cy = (q[0][1] + q[1][1] + q[2][1] + q[3][1]) / 4; occ.push({ c: [cx, cy - y0 - 6, 26] }); }

    // ---- the way up: two arrows on the feed line's shot (the left flipper's), UP in the lead, aimed into the girder's mouth ----
    { const NB = TNKB.neckB, tip = NB ? [NB.tip[0] + NB.d[0] * 6, NB.tip[1] + NB.d[1] * 6] : [r0.X[0] - r0.t0[0] * 18, r0.Y[0] - r0.t0[1] * 18], from = NB ? [NB.tip[0] - NB.d[0] * 300, NB.tip[1] - NB.d[1] * 300] : [r0.X[0] - r0.t0[0] * 300, r0.Y[0] - r0.t0[1] * 300], lens = [40, 30], w0 = 22;
      const L = Math.hypot(from[0] - tip[0], from[1] - tip[1]), ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L, ang = Math.atan2(uy, ux);
      let back = 0;
      G.neck = lens.map((len, j) => { const w = j ? w0 * 0.86 : w0, cx = tip[0] - ux * (back + len / 2), cy = tip[1] - uy * (back + len / 2); back += len + 5;
        return add({ shape: 'arrow', x: cx, y: cy, ang, len, w, col: DRILL.white, light: j ? 26 : 32, chase: j, name: j ? null : 'UP', key: 'neck' }); }); }
    // ---- the mission board, between the slings over the flippers (chosen at the pump) ----
    // (the gym's row, the same foot; the names staggered, too long for one row between the flippers, the ones under their lamps
    // clear of a ball resting on either flipper; the clock to the right, over the exam)
    G.board = misBoard(add, label, 4, [222, 264, 309, 355], Y(836), ['CHILL-DOWN', 'PRESSURISE', 'LEAK HUNT', 'STAGING'], 380, true);
    // ---- the feed line's ladder and the ring frames' multiplier, on the left between the leak bank and the well (option B: the
    // gauge bumpers stand where they were, right of the well) ----
    G.mult = ['2X', '3X', '5X'].map((nm, i) => { const x = 162 + i * 22, y = Y(714); label(nm, x, y + 15, 5.2, 'center'); return add({ shape: 'dot', x, y, r: 5.5, col: CRM, light: 22, key: 'multiplier' }); });
    const LAD = ['10K', 'JACKPOT', 'POST', 'EXTRA BALL', '250K'];
    // (trio-div, 2026-12-08: the ladder is IN the feed chute now, Space Cadet's hyperspace chute's: a lamp per rung on the
    // chute's floor, the ball rolling up over them to the kicker, each named on the floor beside the chute's inner side)
    if (r0.chute) {
      const at = (sv, off) => { const p = SIM.railPos(r0, sv), q = SIM.railPos(r0, sv + 1), dx = q[0] - p[0], dy = q[1] - p[1], dl = Math.hypot(dx, dy) || 1; return [p[0] + dy / dl * off, p[1] - dx / dl * off]; };
      { const m = at(4, 54); label('FEED CHUTE', m[0], m[1], 5.2, 'center'); }
      G.ladder = LAD.map((nm, i) => { const sv = 40 + i * 34, c = at(sv, 0), l = at(sv, 36); label(nm, l[0], l[1] + 2, 5.2, 'right'); return add({ shape: 'dot', x: c[0], y: c[1], r: 5.5, col: CRM, light: 22, key: 'ladder' }); });
    } else {
    label('FEED LINE', 166, Y(580), 5.2, 'center');
    G.ladder = LAD.map((nm, i) => { const x = 146, y = Y(688 - i * 22); label(nm, x + 11, y, 5.2, 'left'); return add({ shape: 'dot', x, y, r: 5.5, col: CRM, light: 22, key: 'ladder' }); });
    }
    // ---- the extra ball (the oxygen tap gives it), OXYGEN, the tap's name ----
    G.extra = add({ shape: 'star', x: 306, y: Y(318), r: 8, col: DRILL.white, light: 40, key: 'extra ball' });
    label('EXTRA BALL', 306, Y(335), 5.6, 'center');
    label('OXYGEN', 306, Y(354), 5.6, 'center');
    // ---- the start shot's name, by its chevrons ----
    label('PUMP', 186, Y(522), 5.6, 'center');
    // ---- the foot: kickbacks at the outlanes (lit while armed), ball save between the flippers, the inlane stars ----
    G.kickIdx = SIM.KICKS.map((Q, i) => (Q.room === room ? i : -1)).filter((i) => i >= 0);
    G.kick = SIM.OUTLANES.filter((p) => p.room === room).map((p) => { const o = add({ shape: 'shield', x: p.x, y: Y(852), r: 8, col: CRM, light: 30, key: 'kickback' }); label('KICK', p.x, Y(873), 5.6, 'center'); return o; });
    G.save = add({ shape: 'pill', x: 300, y: Y(906), w: 34, h: 11, col: CRM, light: 30, key: 'ball save' }); label('SAVE', 300, Y(924), 5.6, 'center');
    G.stars = SIM.INLANES.filter((p) => p.room === room).map((p) => add({ shape: 'star', x: p.x, y: p.y - 12, r: 9, col: CRM, light: 30, key: 'inlane' }));
    // ---- the routes last, fitted round everything above and each other: the sinkhole's, the start shot's, the vent's, each
    // gauge's, each leak's, each bolt's. Where a chevron lies on the well's glass it is drawn on the glass (TNKB.glassIns) ----
    const VCOL = '#46D7FF';
    G.valveR = fitRoute(add0, TR4.valve, y0, [30, 62, 94], VCOL, 'drill shot', true, occ);
    G.pumpR = fitRoute(add0, TR4.pump, y0, [30, 60], DRILL.white, 'drill shot', true, occ, [-8, 12]);
    // (the vent's may slide 20 up its line, toward the vent, or 80 down it: its three fit between the housing and the sinkhole's dish)
    G.ventR = fitRoute(add0, TR4.vent, y0, [30, 62, 94], C.green, 'drill shot', true, occ, [-20, 80]);
    // (the gauges' and the leaks' cross the ladder, the well's rim and each other: each may slide the whole of its measured route,
    // back to 190, and stand off its line by up to 12, inside the spread of the strikes' paths: the most chevrons first, then the
    // least offset)
    const offP = (P, e) => { const L2 = laterals(P, false); return P.map((p, i) => [p[0] + L2[i][0] * e, p[1] + L2[i][1] * e]); };
    const fitBand = (P, ds, col, slide) => { for (let n = ds.length; n >= 1; n--) for (const e of [0, 4, -4, 8, -8, 12, -12]) { const cs = fitRoute(add0, e ? offP(P, e) : P, y0, ds.slice(0, n), col, 'drill shot', true, occ, slide, true); if (cs) return cs; }
      return fitRoute(add0, P, y0, ds, col, 'drill shot', true, occ, slide); };
    yield 0.896;
    G.gaugeR = [0, 1, 2].map((k) => fitBand(TR4['gauge' + k], [30, 62, 94], DRILL.blue, [-24, 96]));
    yield 0.906;
    G.leakR = [0, 1, 2].map((k) => fitBand(TR4['leak' + k], [30, 62, 94], DRILL.amber, [-24, 96]));
    yield 0.928;
    G.boltR = [0, 1, 2].map((k) => fitRoute(add0, TR4['bolt' + k], y0, [30, 62, 94], DRILL.red, 'drill shot', true, occ));
    for (const R of [G.valveR, G.pumpR, G.ventR, ...G.gaugeR, ...G.leakR, ...G.boltR]) for (const o of R) if (inGlass(o.x, o.y - y0, -(o.sz || 8))) o.glass = true;
    return (w, set, t, g) => {
      const open = SIM.rocketOpen(w, 1), live = w.room === room && (w.phase === 'play' || w.phase === 'held' || w.phase === 'drain'), M = misOf(w, room), st = misStepOf(w, room), won = w.phase === 'won', F = g.F, E = g.E;
      const br = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
      // the next shot: the menu's choice (the board), the step running, the way up once armed, else the start shot
      const part = won || !M || M.menu ? '' : st ? st.part : open ? 'up' : 'start';
      if (part === 'up') chaseSet(G, set, live); else for (const o of G.neck) set(o, 0);
      routeSet(set, G.pumpR, part === 'start' || part === 'pump');
      routeSet(set, G.valveR, part === 'valve');
      routeSet(set, G.ventR, part === 'vent');
      // (Pressurise: each gauge still to go into the red for it; Leak hunt: the lit leak)
      G.gaugeR.forEach((R, k) => routeSet(set, R, part === 'gauge' && !(M && M.seen && M.seen.includes(k))));
      G.leakR.forEach((R, k) => routeSet(set, R, part === 'leak' && F && F.leak === k));
      const lb = SIM.boltLit ? SIM.boltLit(w) : -1; G.boltR.forEach((R, k) => routeSet(set, R, part === 'bolt' && lb === k));
      misBoardSet(G.board, set, w, room, br);
      G.ladder.forEach((o, i) => set(o, F && i < F.rung ? 1 : 0));
      G.mult.forEach((o, i) => set(o, E && i < E.multI ? 1 : 0));
      G.kick.forEach((o, s) => set(o, g.kick[s] ? 1 : t - w.kickT[G.kickIdx[s]] < 0.5 ? 1 : 0.12));
      set(G.save, t < g.saveUntil ? (g.saveUntil - t < 2 ? br : 1) : 0);
      set(G.extra, F && F.extraLit ? 0.55 + 0.45 * br : 0);
      for (let k2 = 0; k2 < G.stars.length; k2++) set(G.stars[k2], t - w.rollT[8 + room * 2 + k2] < 1.0 ? 1 : 0);
    };
  }
  // THE CAPSULE (R5) as a building (2026-12-02): its inserts, the fuel tanks' system on this room's parts. THE NEXT SHOT, lit at
  // every beat, on the routes the real shots take (tools/vpinball/ascent-routes.js, CAP_ROUTES): the life support ramp while
  // nothing runs (the start shot, white: the checklist at its top opens the menu); the running step's part (the radio switches
  // blue; the scrubbers by the ramp, amber; the oxygen canister green; the guidance star wanted red, the lit one's route moving
  // with it; the ramp for the exam's third part); the ORBIT arrows through the GO gate once it drops (or for the exam's last
  // part), their white chase. THE MISSION BOARD between the slings (chosen at the checklist), its clock over it. What can be done
  // at any time, each by its part: the radio bank's multiplier (2X 3X 5X) by the radio switches' feet; the extra ball by the
  // canister's alcove (the checklist's ladder lights it); the kickbacks, ball save, the inlane stars. On the machine itself
  // (CAPB): the checklist's ladder on its clipboard, the radio switches' lamps, the guidance stars' caps, the GO lamps.
  const CAP_ROUTES = {"life":[[398,624],[384,653],[370,682],[356,711],[342,739],[328,768]],"lifeFrom":"L","radio":[[384,449],[374,480],[365,508],[356,539],[347,570],[338,599]],"radioFrom":"L","star0":[[250,372],[258,402],[265,433],[272,464],[280,496],[287,527]],"star0From":"R","star0U":[[197,371],[182,398],[170,427],[158,457],[146,487],[133,516]],"star1":[[321,277],[327,308],[331,339],[334,370],[338,402],[342,433]],"star1From":"R","star1U":[[343,251],[372,260],[401,263],[432,264],[429,267],[437,261]],"star2":[[374,371],[382,402],[379,433],[363,464],[347,494],[334,525]],"star2From":"L","star2U":[[341,325],[312,338],[284,351],[263,369],[252,387],[238,405]],"can":[[84,617],[101,641],[118,666],[136,690],[154,714],[172,739]],"canFrom":"R","dramp":[[196,649],[210,676],[228,703],[242,731],[257,758],[271,785]],"drampFrom":"R","orbit":[[262,610],[271,641],[280,672],[289,702],[298,733],[307,764]],"orbitFrom":"R"};
  function buildCapsule({ add: add0, label: label0, G, CRM }) {
    const room = 5, y0 = SIM.ROOMS[room].y0, CR = CAP_ROUTES, Y = (ly) => y0 + ly, CP = SIM.CP, r0 = SIM.RAMP_O;
    // (every insert and label's footprint, room-local, for the routes fitted last: no indicator over another)
    const occ = [], add = (o) => { const r = add0(o); occ.push(fpOf(Object.assign({}, o, { y: o.y - y0 }))); return r; };
    const label = (text, x, y, cap, align, o2) => { occ.push(fpLabel(text, x, y - y0, cap, align)); return label0(text, x, y, cap, align, o2); };
    // the floor the parts cut or stand on (nothing printed there): the window's chrome bezel, the staging hatch and its lid, the
    // exit flaps over the hatch, the stars' feet, the radio switches' slots, the lane's guide and posts, the alcove's lips
    { const [wx, wy, wr] = CP.window; for (let a = 0; a < 360; a += 5) occ.push({ c: [wx + Math.cos(a * Math.PI / 180) * (wr + 4.5), wy + Math.sin(a * Math.PI / 180) * (wr + 4.5), 8] }); }
    occ.push({ c: [CP.hatch[0], CP.hatch[1], 27] }, { c: [CP.hatch[0] - 44, CP.hatch[1] + 6, 18] });
    for (const Gt of SIM.GATES) if (Gt.room === room) { const m = [(Gt.a[0] + Gt.b[0]) / 2, (Gt.a[1] + Gt.b[1]) / 2 - y0], L = Math.hypot(Gt.b[0] - Gt.a[0], Gt.b[1] - Gt.a[1]) / 2; occ.push({ b: [m[0], m[1] - 6, 1, 0, L + 5, 12] }); }
    for (const [x, y] of CP.stars) occ.push({ c: [x, y, CP.starR + 3] });
    for (const T of SIM.RADIO) occ.push({ c: [T[0] + T[5] * 2, T[1] - y0 + T[6] * 2, 15] });
    occ.push({ b: [CP.lane.x, (CP.lane.y0 + CP.lane.y1) / 2, 1, 0, 6, (CP.lane.y1 - CP.lane.y0) / 2 + 6] });
    // (and, since 2026-12-05, the orbit's lane and its curbs, the exit's iris with its lamps, and its chevrons)
    for (const [x, y] of SIM.ORB.curb) occ.push({ c: [x, y, 6] });
    occ.push({ c: [SIM.ORB.out[0], SIM.ORB.out[1], 30] }); for (const f of [1.9, 2.8, 3.7]) occ.push({ c: [SIM.ORB.out[0] - 1.8 * f, SIM.ORB.out[1] + 18 * f, 9] });
    for (const [a, b] of CP.alcove) occ.push({ b: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]), Math.hypot(b[0] - a[0], b[1] - a[1]) / 2 + 3, 5] });
    // (MODEL B: the docking ramp's footprint, its noses, and where it stands high the floor it hides up the screen behind it)
    // (boxes along its path, 6 long, as wide as it is: a circle as wide reached down past its mouth)
    if (SIM.DOCKR) { const r = SIM.DOCKR; for (let sv = 3; sv <= r.L; sv += 6) { const p = SIM.railPos(r, sv), q = SIM.railPos(r, Math.min(r.L, sv + 1)), a = SIM.railPos(r, Math.max(0, sv - 1)), tl = Math.hypot(q[0] - a[0], q[1] - a[1]) || 1, ux = (q[0] - a[0]) / tl, uy = (q[1] - a[1]) / tl, w0 = r.outW(sv) + 3;
        occ.push({ b: [p[0], p[1] - y0, ux, uy, 3.5, w0] }); if (p[2] > 20) occ.push({ b: [p[0], p[1] - y0 - p[2] * 0.8, ux, uy, 3.5 + p[2] * 0.4, w0] }); }
      for (const g of r.gate) occ.push({ c: [g[0], g[1] - y0, CP.dramp.nose + 3] }); }

    if (SIM.DPORT >= 0) { const s = SIM.SAUCERS[SIM.DPORT]; occ.push({ c: [s.x, s.y - y0, s.cap + 10] }, { c: [CP.trio.dport.out[0], CP.trio.dport.out[1], 20] }); }
    // ---- the way up: two arrows on the orbit's shot (the right flipper's) up to the GO gate, ORBIT in the lead ----
    { const tip = [r0.X[0] - r0.t0[0] * 18, r0.Y[0] - r0.t0[1] * 18], P3 = CR.orbit[3], from = [P3[0], Y(P3[1])], lens = [36, 26], w0 = 22;
      const L = Math.hypot(from[0] - tip[0], from[1] - tip[1]), ux = (tip[0] - from[0]) / L, uy = (tip[1] - from[1]) / L, ang = Math.atan2(uy, ux);
      let back = 0;
      G.neck = lens.map((len, j) => { const w = j ? w0 * 0.86 : w0, cx = tip[0] - ux * (back + len / 2), cy = tip[1] - uy * (back + len / 2); back += len + 5;
        return add({ shape: 'arrow', x: cx, y: cy, ang, len, w, col: DRILL.white, light: j ? 26 : 32, chase: j, name: j ? null : 'ORBIT', key: 'neck' }); }); }
    // ---- the mission board, between the slings over the flippers (chosen at the checklist): the fuel tanks' row, staggered ----
    G.board = misBoard(add, label, room, [222, 264, 309, 355], Y(836), ['COMMS', 'LIFE SUPPORT', 'STAR SIGHT', 'ORBIT'], 380, true);
    // ---- the radio bank's multiplier (2X 3X 5X), on the floor across the cabin from it, under the upper flipper's shot at it (by
    // the bank itself the radio route's chevrons run; RADIO is printed on the bay's deck over the switches) ----
    // (MODEL B: the docking ramp stands where they were, 149-195 across at 600: 51 left now, under the upper flipper's tip, still
    // under its shot)
    const MX = SIM.DOCKR ? -51 : 0;
    label('RADIO', 172 + MX, Y(583), 5.2, 'center');
    G.mult = ['2X', '3X', '5X'].map((nm, i) => { const x = 149 + MX + i * (SIM.DOCKR ? 20 : 23), y = Y(600); label(nm, x, y + 15, 5.2, 'center'); return add({ shape: 'dot', x, y, r: 5.5, col: CRM, light: 22, key: 'multiplier' }); });
    // ---- the extra ball (the checklist's ladder lights it at the canister), by the canister's alcove ----
    G.extra = add({ shape: 'star', x: 122, y: Y(706), r: 8, col: DRILL.white, light: 40, key: 'extra ball' });
    label('EXTRA BALL', 122, Y(723), 5.6, 'center');
    // ---- names: the start shot's, by its chevrons; the staging hatch; the stowage lane, and its lamps (a chase as a ball runs down it
    // to the upper flipper); the GO gate ----
    label('CHECKLIST', 352, Y(714), 5.6, 'center');
    label('STAGING', 300, Y(742), 5.4, 'center');
    // (MODEL B: the docking ramp crosses the lane from 320 to 420, high: its name and two lamps up the channel over its end, one under)
    if (SIM.DOCKR) { label('STOWAGE', 62, Y(447), 4.6, 'center'); G.lane = [[63, 238], [63, 262], [68, 424]].map(([x, ly]) => add({ shape: 'chev', x, y: Y(ly), ang: Math.PI / 2, sz: 11, col: '#46B7FF', light: 26, key: 'lane' })); }
    else { label('STOWAGE', 74, Y(CP.trio ? 346 : 356), 4.6, 'center');      // (trio-div: the port's kicker stands at the lane's foot)
    G.lane = (CP.trio ? [368, 394] : [376, 408, 440]).map((ly) => add({ shape: 'chev', x: 70, y: Y(ly), ang: Math.PI / 2, sz: 11, col: '#46B7FF', light: 26, key: 'lane' })); }
    label('GO', 218, Y(598), 5.6, 'center');
    // ---- the foot: kickbacks at the outlanes (lit while armed), ball save between the flippers, the inlane stars ----
    G.kickIdx = SIM.KICKS.map((Q, i) => (Q.room === room ? i : -1)).filter((i) => i >= 0);
    G.kick = SIM.OUTLANES.filter((p) => p.room === room).map((p) => { const o = add({ shape: 'shield', x: p.x, y: Y(852), r: 8, col: CRM, light: 30, key: 'kickback' }); label('KICK', p.x, Y(873), 5.6, 'center'); return o; });
    G.save = add({ shape: 'pill', x: 300, y: Y(906), w: 34, h: 11, col: CRM, light: 30, key: 'ball save' }); label('SAVE', 300, Y(924), 5.6, 'center');
    G.stars = SIM.INLANES.filter((p) => p.room === room).map((p) => add({ shape: 'star', x: p.x, y: p.y - 12, r: 9, col: CRM, light: 30, key: 'inlane' }));
    // ---- the routes last, fitted round everything above and each other ----
    G.lifeR = fitRoute(add0, CR.life, y0, [30, 60], DRILL.white, 'drill shot', true, occ, [-8, 12]);
    // (since the window's exit (2026-12-05) its iris, lamps and chevrons stand at the radio route's head: its chevrons slide back along
    // the measured route, as the stars' do, to the open floor under the exit's chevrons. Without the room they found no place and
    // fell back to their first one, a chevron under an exit lamp)
    G.radioR = fitRoute(add0, CR.radio, y0, [30, 62, 94], DRILL.blue, 'drill shot', true, occ, [-24, 110]);
    // (the stars stand inside the ring: their chevrons slide back along their routes out from under its near half. The right
    // star's is the upper flipper's line (the plan's): the left flipper's runs up beside the radio switches' own route, and where
    // the ring does not hide it the radio's chevrons fill it)
    G.starR = [0, 1, 2].map((k) => fitRoute(add0, CR['star' + k + (k === 2 ? 'U' : '')], y0, [30, 62, 94], DRILL.red, 'drill shot', true, occ, [-24, 110]));
    G.canR = fitRoute(add0, CR.can, y0, [30, 62, 94], C.green, 'drill shot', true, occ);
    // (MODEL B: THE DOCKING RAMP's route, violet, lit while what the D O C K lanes give is worth having; its name beside it)
    if (SIM.DOCKR || SIM.DPORT >= 0) { label('DOCK', 186, Y(716), 5.6, 'center'); G.drampR = fitRoute(add0, CR.dramp, y0, [30, 62, 94], DRILL.violet, 'drill shot', true, occ, [-8, 90]); }
    return (w, set, t, g) => {
      const open = SIM.rocketOpen(w, 2), live = w.room === room && (w.phase === 'play' || w.phase === 'held' || w.phase === 'drain'), M = misOf(w, room), st = misStepOf(w, room), won = w.phase === 'won', C5 = g.C, E = g.E;
      const br = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
      // the next shot: the menu's choice (the board), the step running, the way up once go, else the start shot
      const part = won || !M || M.menu ? '' : st ? st.part : open ? 'up' : 'start';
      if (part === 'up') chaseSet(G, set, live); else for (const o of G.neck) set(o, 0);
      routeSet(set, G.lifeR, part === 'start' || part === 'life' || part === 'fan', part === 'fan' ? () => [1, '#FFB21E'] : null);
      routeSet(set, G.radioR, part === 'radio');
      routeSet(set, G.canR, part === 'can');
      if (G.drampR) routeSet(set, G.drampR, live && !won && SIM.dockLit(w));
      const ls = SIM.starLit(w); G.starR.forEach((R, k) => routeSet(set, R, part === 'star' + k || (part === 'starLit' && ls === k)));
      misBoardSet(G.board, set, w, room, br);
      G.mult.forEach((o, i) => set(o, E && i < E.multI ? 1 : 0));
      G.kick.forEach((o, s) => set(o, g.kick[s] ? 1 : t - w.kickT[G.kickIdx[s]] < 0.5 ? 1 : 0.12));
      set(G.save, t < g.saveUntil ? (g.saveUntil - t < 2 ? br : 1) : 0);
      set(G.extra, C5 && C5.extraLit ? 0.55 + 0.45 * br : 0);
      for (let k2 = 0; k2 < G.stars.length; k2++) set(G.stars[k2], t - w.rollT[8 + room * 2 + k2] < 1.0 ? 1 : 0);
      // the stowage lane: its three lamps chase down it as a ball runs down to the upper flipper (feedback, not a next shot)
      { const inLane = w.room === room && w.rail < 0 && w.fl === 0 && w.x < CP.lane.x && w.y - y0 > (SIM.DOCKR ? 226 : CP.lane.y0 - 20) && w.y - y0 < CP.lane.y1 + 40 && w.vy > 0;
        G.laneT = inLane ? t : (G.laneT == null ? -9 : G.laneT); const a = t - G.laneT;
        G.lane.forEach((o, i) => set(o, a < 0.9 ? Math.max(0, 1 - Math.abs(a * 4 - i) * 0.8) : 0)); }
    };
  }
  // (2026-12-07, load item 4: room by room, the build yielding after each: the same calls in the same order)
  const INSS = []; for (let i = 0, k = -3; i < SIM.ROOMS.length; i++, k++) { INSS.push(yield* makeINS(i, i === 0 ? buildGym : i === 1 ? buildPool : i === 2 ? buildHall : k === 0 ? buildEngines : k === 1 && TNKm ? buildTanks : k === 2 && CAPm ? buildCapsule : buildRocket(k))); yield [0.887, 0.887, 0.888, 0.894, 0.933, 0.945][i]; }
  const INS = INSS[0];
  TNKB.glassIns(INSS[4]);
  // the labels are set in the site's own Inter (shared/fonts), and painted again once it has arrived
  yield 0.945;
  if (typeof FontFace !== 'undefined' && document.fonts) {
    try {
      const ff = new FontFace('AscentInter', 'url(' + new URL('../shared/fonts/InterVariable.woff2', import.meta.url).href + ')', { weight: '100 900' });
      document.fonts.add(ff); ff.load().then(() => { INSS.forEach((q) => q.paint()); paintApron(); paintSign(); }).catch(() => {});
    } catch (_) { /* the labels fall back to the page's Inter */ }
  }
  yield 0.961;
  INSS.forEach((q) => q.paint());

  yield 0.974;
  // ============================================================
  // MERGE the static parts: one draw call per material
  // ============================================================
  // (SHADOWS: one draw call per material per ROOM, so that the shadow map draws only the rooms its camera sees, and so does the
  // game's camera: merged over the whole machine, every part of every room went through both every frame)
  const LATE = (k) => k === 'tube' || k === 'clearFloor' || k === 'clearWall' || k === 'gymFloor' || k === 'gymWall' || k === 'hallFloor' || k === 'hallWall' || k === 'simFloor' || k === 'simWall';
  // the capsule's ceiling (2026-12-06, bold colour): the slab's painted steel in the painting's Earth blue, its top lighter
  M.slabCap = std({ color: 0x1E3F75, roughness: 0.62, metalness: 0.3 }); M.slabTopCap = std({ color: 0x2F64B0, roughness: 0.5, metalness: 0.35 });
  if (SHD.on) for (const k in BIN) { const by = new Map(); for (const g of BIN[k]) { if (!g.boundingBox) g.computeBoundingBox(); const cy = (g.boundingBox.min.z + g.boundingBox.max.z) / 2 + 1500, r0 = SIM.roomOf(cy), r = r0 === 5 ? 5 + capBand(cy) / 10 : r0; if (!by.has(r)) by.set(r, []); by.get(r).push(g); }
    if (by.size > 1) { BIN[k] = []; for (const [r, list] of by) { const m = new Mesh(merge(list), M[k]); m.userData.room = Math.floor(r); if (LATE(k)) m.renderOrder = 3; scene.add(m); } } }
  for (const k in BIN) if (BIN[k].length) { const mesh = new Mesh(merge(BIN[k]), M[k]); if (LATE(k)) mesh.renderOrder = 3; scene.add(mesh); }

  yield 0.986;
  // ============================================================
  // THE PAINTED WALLS: placeholder, then the painting, toned; shadows baked in
  // ============================================================
  function shadowLayer(room, W, H) {
    const c = cv(W, H), g = c.getContext('2d'), k = W / 600, BIG = 4000, y0 = SIM.ROOMS[room].y0;
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
    const job = (draw, h, alpha, blur) => {
      g.save(); g.setTransform(k, 0, 0, k, -BIG * k, -y0 * k);
      g.shadowColor = 'rgba(0,0,0,' + alpha + ')'; g.shadowBlur = (blur != null ? blur : 2.5 + h * 0.22) * k; g.shadowOffsetX = (BIG + LX * h) * k; g.shadowOffsetY = LY * h * k;
      g.fillStyle = g.strokeStyle = '#000000'; draw(g); g.restore();
    };
    const mine = shadowJobs.filter((s) => s.room === room);
    // (SHADOWS, every room: the shadow map casts them; painted, only the contact at each part's foot, tight and dark)
    if (SHD.on) {
      for (const s of mine) job(s.fn, 1.5, Math.min(0.6, s.alpha * 0.95), 2.2);
      for (const [x0, y0s, x1, y1, , w, a] of shadowSeg) if (SIM.roomOf((y0s + y1) / 2) === room) job((cc) => { cc.lineWidth = w; cc.lineCap = 'round'; cc.beginPath(); cc.moveTo(x0, y0s); cc.lineTo(x1, y1); cc.stroke(); }, 1.5, a * 0.6, 2.5);
      return c;
    }
    for (const s of mine) job(s.fn, 3, Math.min(0.5, s.alpha * 0.8), 3);
    for (const s of mine) job(s.fn, s.h, s.alpha * 0.75, s.blur);
    for (const [x0, y0s, x1, y1, h, w, a] of shadowSeg) if (SIM.roomOf((y0s + y1) / 2) === room) job((cc) => { cc.lineWidth = w; cc.lineCap = 'round'; cc.beginPath(); cc.moveTo(x0, y0s); cc.lineTo(x1, y1); cc.stroke(); }, h, a * 0.55, 3 + h * 0.18);
    return c;
  }
  function placeholder(room) {
    const c = cv(300, 500), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 500);
    const tone = [['#4A4A52', '#2E4048'], ['#E9E2D0', '#2F8FB0'], ['#33465E', '#1D2838'], ['#3A3430', '#5A3420'], ['#3A2A1A', '#1E4A6A'], ['#1E3442', '#15303A']][room] || ['#33465E', '#1D2838'];
    gr.addColorStop(0, tone[0]); gr.addColorStop(1, tone[1]); g.fillStyle = gr; g.fillRect(0, 0, 300, 500);
    return c;
  }
  // the gym graded (TONE): per pixel, in linear light, once when the painting arrives
  const toneStat = {};
  function tone(room, g, W, H) {
    const T = TONE[room]; if (!T) return;
    const id = g.getImageData(0, 0, W, H), d = id.data;
    const toL = new Float32Array(256); for (let i = 0; i < 256; i++) { const v = i / 255; toL[i] = v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }
    const N = 4096, toS = new Uint8ClampedArray(N + 1); for (let i = 0; i <= N; i++) { const v = i / N; toS[i] = Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); }
    const curveAt = (E, f) => { for (let k = 1; k < E.length; k++) if (f <= E[k][0]) { const a = E[k - 1], b = E[k], u = (f - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * u * u * (3 - 2 * u); } return E[E.length - 1][1]; };
    const expAt = (f) => curveAt(T.exp, f);
    const [sr, sg, sb] = T.shadow, [hr, hg, hb] = T.hi || [1, 1, 1], SAT = T.sat, CON = T.con || 0.22, enc = (v) => toS[v <= 0 ? 0 : v >= 1 ? N : (v * N + 0.5) | 0];
    // the tank's duotone: its teal at unit luminance, and how much of each pixel's colour it replaces (none in the gym)
    const DK = T.duo ? T.duoK : 0, DL = T.duo ? 0.2126 * T.duo[0] + 0.7152 * T.duo[1] + 0.0722 * T.duo[2] : 1, [dr, dg, db] = T.duo ? T.duo.map((v) => v / DL) : [0, 0, 0];
    // `soft`: [blur in painting pixels, the share of fine detail kept]: each pixel is a blur of the painting plus that share
    // of its own difference from it, in linear light, so the painting's big shapes and colours stay and its rivets, pipes
    // and dials go quiet: printed machinery behind the parts, not parts. (Owner on the pad, 2026-11-29: "hard to
    // differentiate which is the painting on the table and which are the objects to hit".)
    let sd = null; const SK = T.soft ? T.soft[1] : 1;
    if (T.soft) { const bc = cv(W, H), bg = bc.getContext('2d', { willReadFrequently: true }); bg.filter = 'blur(' + T.soft[0] + 'px)'; bg.drawImage(g.canvas, 0, 0); sd = bg.getImageData(0, 0, W, H).data; }
    for (let y = 0; y < H; y++) {
      const fy = y / H, ey = expAt(fy), vy = (fy - 0.55) * (fy - 0.55), dk = T.duoY ? curveAt(T.duoY, fy) : DK;
      for (let x = 0; x < W; x++) {
        const fx = x / W, vig = 1 - T.vignette * Math.min(1, ((fx - 0.5) * (fx - 0.5) * 1.6 + vy) * 2.2), e = ey * vig, j = (y * W + x) * 4;
        let r = toL[d[j]], gg = toL[d[j + 1]], b = toL[d[j + 2]];
        if (sd) { const br = toL[sd[j]], bgg = toL[sd[j + 1]], bb = toL[sd[j + 2]]; r = br + (r - br) * SK; gg = bgg + (gg - bgg) * SK; b = bb + (b - bb) * SK; }
        const L = 0.2126 * r + 0.7152 * gg + 0.0722 * b;
        // (`duoC`: the duotone takes only the near-neutral pixels, by their own chroma in the gamma space, between duoC[0]
        // and duoC[1]: the gym's sage wall turns teal and the orange wall bars painted across it keep their orange)
        let c0 = 0; if (T.duoC) { const qr = Math.sqrt(r), qg = Math.sqrt(gg), qb = Math.sqrt(b), mx = Math.max(qr, qg, qb); c0 = mx > 1e-5 ? (mx - Math.min(qr, qg, qb)) / mx : 0; }
        // (`satLo`, the rocket's: a pixel near neutral takes satLo, a coloured one SAT, by its own chroma between satC[0]
        // and satC[1]: the copper, the red stripe, the windows and the tanks deepen, and cream and steel do not turn yellow)
        // (and the rocket's is done in a gamma space, square roots of the light: done in linear light, saturating pushed the
        // oxygen tank's orange and the pad's copper to red, the red drill's own colour)
        if (T.satLo == null) { r = L + (r - L) * SAT; gg = L + (gg - L) * SAT; b = L + (b - L) * SAT; }
        else { let qr = Math.sqrt(r), qg = Math.sqrt(gg), qb = Math.sqrt(b); const mx = Math.max(qr, qg, qb), cs = mx > 1e-5 ? (mx - Math.min(qr, qg, qb)) / mx : 0, SP = T.satLo + (SAT - T.satLo) * ss(T.satC[0], T.satC[1], cs), Lq = 0.2126 * qr + 0.7152 * qg + 0.0722 * qb;
          qr = Math.max(0, Lq + (qr - Lq) * SP); qg = Math.max(0, Lq + (qg - Lq) * SP); qb = Math.max(0, Lq + (qb - Lq) * SP); r = qr * qr; gg = qg * qg; b = qb * qb; }
        const dkc = T.duoC ? dk * (1 - ss(T.duoC[0], T.duoC[1], c0)) : dk;
        if (dkc) { const dk = dkc, Lc = Math.max(0, 0.2126 * r + 0.7152 * gg + 0.0722 * b); r = Math.max(0, r * (1 - dk) + Lc * dr * dk); gg = Math.max(0, gg * (1 - dk) + Lc * dg * dk); b = Math.max(0, b * (1 - dk) + Lc * db * dk); }
        const sh = 1 - Math.min(1, L / 0.36), hl = 1 - sh;
        r *= e * (1 + (sr - 1) * sh) * (1 + (hr - 1) * hl); gg *= e * (1 + (sg - 1) * sh) * (1 + (hg - 1) * hl); b *= e * (1 + (sb - 1) * sh) * (1 + (hb - 1) * hl);
        // contrast about a mid grey (deeper darks, the same middle): depth, not fog
        const L2 = 0.2126 * r + 0.7152 * gg + 0.0722 * b; if (L2 > 1e-5) { const q = Math.pow(L2 / 0.08, CON); r *= q; gg *= q; b *= q; }
        // `cap`: [knee, ceiling]: the painting's light rolls off above the knee toward the ceiling (its colour kept, all
        // three channels scaled), so nothing printed is as bright as a lit part: the parts own the top of the range
        if (T.cap) { const L3 = 0.2126 * r + 0.7152 * gg + 0.0722 * b, k0 = T.cap[0], c1 = T.cap[1];
          if (L3 > k0) { const q = (k0 + (c1 - k0) * (1 - Math.exp(-(L3 - k0) / (c1 - k0)))) / L3; r *= q; gg *= q; b *= q; } }
        d[j] = enc(r); d[j + 1] = enc(gg); d[j + 2] = enc(b);
      }
    }
    g.putImageData(id, 0, 0);
  }
  // THE GYM's FLOOR, over its graded painting (2026-12-01, the gym as a building): THE LIFTING PLATFORM, rubber tiles in a
  // rounded timber frame where the F I T lanes empty, taking in the three dumbbells (SIM.BUMPERS) in the bend of the
  // balcony; and the bay's shadow over the painted wall bars' long straight rail beside it (the bay is curved now). Drawn
  // already dark, as the graded painting is.
  function gymFloorArt(g, W, H) {
    const k = W / 600, y0 = SIM.ROOMS[0].y0, X = (x) => x * k, Yp = (y) => (y - y0) * k;
    let sd = 5; const rnd = () => { sd = (sd * 16807) % 2147483647; return (sd - 1) / 2147483646; };
    const loop2 = (C, per) => { const n = C.length, o = []; for (let i = 0; i < n; i++) { const p0 = C[(i - 1 + n) % n], p1 = C[i], p2 = C[(i + 1) % n], p3 = C[(i + 2) % n];
      for (let q = 0; q < per; q++) { const t = q / per, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((j) => 0.5 * (2 * p1[j] + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3))); } } return o; };
    g.save(); g.setTransform(1, 0, 0, 1, 0, 0);
    // the bay's shadow, soft, over what of the painted wall bars shows right of its face
    { const bf = GS.bayF.filter((p) => p[1] > y0 + 380); g.save(); g.filter = 'blur(' + (14 * k).toFixed(1) + 'px)'; g.fillStyle = 'rgba(6,10,14,0.6)'; g.beginPath(); g.moveTo(X(30), Yp(y0 + 380));
      for (const [x, y] of bf) g.lineTo(X(x + 30), Yp(y)); g.lineTo(X(130), Yp(y0 + 770)); g.lineTo(X(130), Yp(y0 + 1000)); g.lineTo(X(30), Yp(y0 + 1000)); g.closePath(); g.fill(); g.restore(); }
    // the platform's outline: round all three dumbbells with a margin, under the lanes' exits, clear of the vault's nose,
    // the treadmill and the climbing ramp's mouth
    const Bs = SIM.BUMPERS.filter((b) => b[3] === 0), pad = 30;
    const P0 = [[252, 236], [300, 230], [362, 232], [366, 150], [384, 104], [440, 88], [492, 96], [502, 150], [482, 200], [460, 250], [450, 300], [454, 350], [442, 404], [410, 430], [360, 436], [300, 424], [262, 394], [250, 340]];
    // (each control point pushed out until every dumbbell is `pad` inside it: the frame takes them in wherever they stand)
    const C2 = P0.map(([x, ly]) => { let px = x, py = y0 + ly; for (const [bx, by, br] of Bs) { const dx = px - bx, dy = py - by, d = Math.hypot(dx, dy); if (d < br + pad) { px = bx + dx / d * (br + pad); py = by + dy / d * (br + pad); } } return [px, py]; });
    const PIT = loop2(C2, 8);
    g.save(); g.beginPath(); PIT.forEach(([x, y], i) => (i ? g.lineTo(X(x), Yp(y)) : g.moveTo(X(x), Yp(y)))); g.closePath(); g.clip();
    g.fillStyle = '#121518'; g.fillRect(0, 0, W, H);
    for (let y = y0 + 70; y < y0 + 460; y += 24) for (let x = 236; x < 520; x += 24) { const v = 1 + (rnd() - 0.5) * 0.14; g.fillStyle = 'rgb(' + [34, 38, 42].map((q) => Math.round(q * v)).join(',') + ')'; g.fillRect(X(x) + 1.6, Yp(y) + 1.6, 24 * k - 3.2, 24 * k - 3.2);
      g.fillStyle = 'rgba(255,255,255,0.035)'; g.fillRect(X(x) + 1.6, Yp(y) + 1.6, 24 * k - 3.2, 2.2 * k); }
    g.restore();
    // its timber frame: a band of wood, lit along its upper edge, in shadow along its lower (value, not line)
    const path = () => { g.beginPath(); PIT.forEach(([x, y], i) => (i ? g.lineTo(X(x), Yp(y)) : g.moveTo(X(x), Yp(y)))); g.closePath(); };
    g.lineJoin = 'round'; g.strokeStyle = '#4A3018'; g.lineWidth = 9 * k; path(); g.stroke();
    g.strokeStyle = '#7A5530'; g.lineWidth = 6 * k; path(); g.stroke();
    g.save(); g.translate(-0.8 * k, -1.2 * k); g.strokeStyle = 'rgba(214,170,110,0.55)'; g.lineWidth = 2 * k; path(); g.stroke(); g.restore();
    g.restore();
  }
  const lumOf = (src) => { const c = cv(src.width >> 1, src.height >> 1), g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(src, 0, 0, c.width, c.height); const d = g.getImageData(0, 0, c.width, c.height).data, f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; let s = 0, n = 0; for (let i = 0; i < d.length; i += 4 * 3) { s += 0.2126 * f(d[i]) + 0.7152 * f(d[i + 1]) + 0.0722 * f(d[i + 2]); n++; } return s / n; };
  const painted = SIM.ROOMS.map(() => false), baseCanvas = SIM.ROOMS.map(() => null);
  // ---- THE BAKED GRADE (2026-12-05, the owner on the phone: "it plays well, except for the load time") ----
  // tone() grades 2.1 million pixels per painting in JS, five rooms: the iPhone froze 6-17 s on a load, a share of it here. So
  // each graded painting is made ahead of time (node --experimental-websocket tools/vpinball/look/cdp3d.mjs
  // tools/vpinball/bake-tone.mjs) and loaded as a picture, art/toned/<painting>-<key>.jpg; the key is a hash of what made it:
  // tone()'s own code, the room's TONE, the painting's path and the hall's overlay. When one of those changes and nobody
  // re-bakes, no file has the new key: the game grades at load as it did before (slow on a phone) and says so in the console.
  // ?tone=live grades at load always (tuning TONE through measure.retone); ?tone=bake keeps each graded canvas for the bake.
  // (The painting itself is not in the key: a painting replaced under the same name needs the bake run again; the bake's
  // manifest, art/toned/manifest.json, records each painting's sha1 and `bake-tone.mjs check` compares them.)
  const TONE_Q = (typeof location !== 'undefined' && (/[?&]tone=(live|bake)(&|$)/.exec(location.search) || [])[1]) || '';
  const TONE_STAT = typeof location !== 'undefined' && /[?&]tonestat=1(&|$)/.test(location.search);
  const bakedOut = {};
  const toneKey = (room) => { const src = tone.toString() + '|' + JSON.stringify(TONE[room]) + '|' + ART[SIM.ROOMS[room].key] + '|' + (room === 2 ? !!HPm : '');
    let h = 0x811c9dc5; for (let i = 0; i < src.length; i++) { h ^= src.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0'); };
  const bakedPath = (room) => './art/toned/' + SIM.ROOMS[room].key + '-' + toneKey(room) + '.jpg';
  function applyBase(room, img, noTone) {
    const isP = !!img;
    const W = isP ? 1117 : 300, H = isP ? 1862 : 500;
    const c = cv(W, H), g = c.getContext('2d', { willReadFrequently: !!TONE[room] });
    g.drawImage(isP ? img : placeholder(room), 0, 0, W, H);
    // THE HALL as a building (2026-12-01): the painted capsule, bottom right, steps out of the painting (the real one stands
    // over its ramp): the painting's left strip (x 0-220, y 470-1000), mirrored, is laid over the right from x 380,
    // feathered 40 in from its left edge and 30 down from its top (the plan's own mask). (destination-in is unbounded in
    // Chrome: each gradient fills the whole strip.)
    if (isP && room === 2 && HPm && noTone !== 'baked') {
      const iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, sx = W / 600, sy = H / 1000;
      const c2 = cv(Math.round(220 * sx), Math.round(530 * sy)), x2 = c2.getContext('2d');
      x2.translate(c2.width, 0); x2.scale(-1, 1); x2.drawImage(img, 0, 0.47 * ih, (220 / 600) * iw, 0.53 * ih, 0, 0, c2.width, c2.height);
      x2.setTransform(1, 0, 0, 1, 0, 0); x2.globalCompositeOperation = 'destination-in';
      const fh = x2.createLinearGradient(0, 0, 40 * sx, 0); fh.addColorStop(0, 'rgba(0,0,0,0)'); fh.addColorStop(1, 'rgba(0,0,0,1)'); x2.fillStyle = fh; x2.fillRect(0, 0, c2.width, c2.height);
      const fv = x2.createLinearGradient(0, 0, 0, 30 * sy); fv.addColorStop(0, 'rgba(0,0,0,0)'); fv.addColorStop(1, 'rgba(0,0,0,1)'); x2.fillStyle = fv; x2.fillRect(0, 0, c2.width, c2.height);
      g.drawImage(c2, Math.round(380 * sx), Math.round(470 * sy));
    }
    // (the mean light before and after, for the measure, only on ?tonestat=1: it read each painting twice more, 266 ms of a Mac's load)
    if (isP && TONE[room] && !noTone) { if (TONE_STAT) toneStat[room] = { before: +lumOf(c).toFixed(4) }; tone(room, g, W, H); if (TONE_STAT) toneStat[room].after = +lumOf(c).toFixed(4); }
    if (isP && noTone === 'baked') toneStat[room] = { baked: true };
    if (isP && TONE_Q === 'bake' && TONE[room] && !noTone) { const b = cv(W, H); b.getContext('2d').drawImage(c, 0, 0); bakedOut[room] = { canvas: b, key: toneKey(room), path: bakedPath(room), src: ART[SIM.ROOMS[room].key] }; }
    if (isP && room === 0 && GS) gymFloorArt(g, W, H);
    if (isP && room === 5 && CAPB.paintFloor) CAPB.paintFloor(g, W, H);
    if (isP) { baseCanvas[room] = cv(W, H); baseCanvas[room].getContext('2d').drawImage(c, 0, 0); }
    // (the fuel tanks as a building, 2026-12-02: the deck wears the painting's copper tank, with its own shadows)
    if (room === 4 && TNKB.paintDeck) TNKB.paintDeck(c);
    g.globalCompositeOperation = 'multiply'; g.drawImage(shadowLayer(room, W, H), 0, 0); g.globalCompositeOperation = 'source-over';
    // (and its floor is cut where the glass is, over the drain line and the sump, and at the hatches: alphaTest)
    if (room === 4 && TNKB.holes) { TNKB.holes(g, W / 600); roomMats[4].alphaTest = 0.5; }
    // (the capsule's floor is cut at the staging hatch, 2026-12-02)
    if (room === 5 && CAPB.holes) { CAPB.holes(g, W / 600); roomMats[5].alphaTest = 0.5; }
    const t = ctex(c); t.anisotropy = maxAniso;
    const mat = roomMats[room], old = mat.map; mat.map = t; mat.emissiveMap = t; mat.needsUpdate = true; if (old) old.dispose();
  }
  yield 0.986;
  SIM.ROOMS.forEach((Rm, i) => applyBase(i, null));
  const artImg = SIM.ROOMS.map(() => null);
  // the machine the game starts in first (its first room at high priority), the other once those have arrived: a player
  // in the training centre does not wait on the rocket's paintings (slow connections: load ORDER, not file size)
  // THE TANK's floor (2026-12-01, the tank as a building): no painting under it now (its painting was the old tank, water
  // over the flippers). The pool deck's tiles, deep teal and quiet (the painting steps back), the glass tank's floor
  // lighter aqua under its water with the light's caustics, the bells of bubbles at the tubes' feet, the drain pipe's
  // trench under its glass lid. Drawn once, at the paintings' size, already dark: it takes no grade.
  function tankFloor() {
    const W = 1117, H = 1862, k = W / 600, c = cv(W, H), g = c.getContext('2d'), y0 = 1000;
    let seed = 9; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    g.fillStyle = '#081A20'; g.fillRect(0, 0, W, H);
    const TL = 22;
    for (let y = 0; y < 1000; y += TL) for (let x = 0; x < 600; x += TL) {
      const stripe = (x >= 110 && x < 154) || (x >= 446 && x < 490), v = 1 + (rnd() - 0.5) * 0.1, b = stripe ? [20, 58, 66] : [15, 44, 52];
      g.fillStyle = 'rgb(' + b.map((q) => Math.round(q * v)).join(',') + ')'; g.fillRect(x * k + 1.6, y * k + 1.6, TL * k - 3.2, TL * k - 3.2);
    }
    const path = (P) => { g.beginPath(); P.forEach(([x, y], i) => (i ? g.lineTo(x * k, (y - y0) * k) : g.moveTo(x * k, (y - y0) * k))); g.closePath(); };
    // the glass tank's floor: lighter aqua tiles under the water, the caustics' light on them
    g.save(); path(SIM.TANK); g.clip();
    for (let y = 230; y < 650; y += 16) for (let x = 186; x < 400; x += 16) { const v = 1 + (rnd() - 0.5) * 0.12; g.fillStyle = 'rgb(' + [30, 104, 118].map((q) => Math.round(q * v)).join(',') + ')'; g.fillRect(x * k + 1.2, (y) * k + 1.2, 16 * k - 2.4, 16 * k - 2.4); }
    g.globalCompositeOperation = 'lighter'; g.strokeStyle = 'rgba(150,235,245,0.2)'; g.lineWidth = 2.4;
    for (let q = 0; q < 110; q++) { const cx = 196 + rnd() * 190, cy = 240 + rnd() * 330; g.beginPath(); for (let a = 0; a <= 6.3; a += 0.55) { const r = 6 + rnd() * 6, X = (cx + Math.cos(a) * r) * k, Y = (cy + Math.sin(a) * r) * k; if (a === 0) g.moveTo(X, Y); else g.lineTo(X, Y); } g.closePath(); g.stroke(); }
    g.restore();
    // the bells: a pool of bubbling light at each tube's foot
    for (const V of SIM.VENTS) { const cx = V.cx * k, cy = ((V.y0 + V.y1) / 2 - y0) * k, gr = g.createRadialGradient(cx, cy, 4, cx, cy, 64 * k);
      gr.addColorStop(0, 'rgba(80,190,210,0.42)'); gr.addColorStop(1, 'rgba(80,190,210,0)'); g.fillStyle = gr; g.fillRect(cx - 70 * k, cy - 70 * k, 140 * k, 140 * k);
      for (let q = 0; q < 40; q++) { const bx = V.cx + (rnd() - 0.5) * 56, by = V.y0 + rnd() * (V.y1 - V.y0); g.strokeStyle = 'rgba(200,245,255,0.35)'; g.lineWidth = 1.4; g.beginPath(); g.arc(bx * k, (by - y0) * k, (1 + rnd() * 3) * k, 0, Math.PI * 2); g.stroke(); } }
    // the drain pipe's trench, from the tank's outlets to the right inlane
    for (const r of SIM.PIPES) { g.lineCap = g.lineJoin = 'round'; const pts = []; for (let sv = 0; sv <= r.L; sv += 6) { const p = SIM.railPos(r, sv); pts.push([p[0], p[1]]); }
      for (const [wd, col] of [[26, '#05090B'], [18, '#0E2A31'], [4, 'rgba(140,220,235,0.3)']]) { g.strokeStyle = col; g.lineWidth = wd * k; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x * k, (y - y0) * k) : g.moveTo(x * k, (y - y0) * k))); g.stroke(); } }
    // the drain between the flippers, the vignette toward the walls
    g.fillStyle = '#020405'; g.fillRect(264 * k, 990 * k, 72 * k, 12 * k);
    const vg = g.createLinearGradient(0, 0, W, 0); vg.addColorStop(0, 'rgba(0,0,0,0.42)'); vg.addColorStop(0.14, 'rgba(0,0,0,0)'); vg.addColorStop(0.86, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return c;
  }
  const loadArt = (i, hi, then, live) => {
    if (i === 1 && SIM.TANK) { const c = tankFloor(); applyBase(1, c, true); painted[1] = true; artImg[1] = c; if (then) then(); return; }
    const baked = !live && !TONE_Q && !!TONE[i];
    const im = new Image(); try { im.fetchPriority = hi ? 'high' : 'low'; } catch (_) {} im.decoding = 'async';
    im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { applyBase(i, im, baked ? 'baked' : undefined); painted[i] = true; if (!baked) artImg[i] = im; if (then) then(); }); };
    // (no baked picture with this key: the painting, graded here)
    if (baked) im.onerror = () => { if (typeof console !== 'undefined') console.warn('ascent: no baked grade for ' + SIM.ROOMS[i].key + ' (' + bakedPath(i) + '): grading at load; run tools/vpinball/bake-tone.mjs'); loadArt(i, hi, then, true); };
    im.src = new URL(baked ? bakedPath(i) : ART[SIM.ROOMS[i].key], import.meta.url).href;
  };
  {
    const first = SIM.ROOMS.map((Rm, i) => i).filter((i) => SIM.ROOMS[i].stage === (o.stage || 0)), rest = SIM.ROOMS.map((Rm, i) => i).filter((i) => first.indexOf(i) < 0);
    let left = first.length; const more = () => { if (--left === 0) rest.forEach((i) => loadArt(i, false)); };
    first.forEach((i, j) => loadArt(i, j === 0, more));
  }

  // ============================================================
  // LIGHT, per room: GI strings, flashers, the lamp light map
  // ============================================================
  // General illumination: warm bulbs tucked under each room's walls and its
  // inlane guides. Only their light shows, in the lamp map's base layer.
  const GI = SIM.ROOMS.map(() => []);
  {
    const along = (r, pts, every) => {
      let acc = 0, next = every / 2;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        while (acc + d >= next) { const u = (next - acc) / d; GI[r].push([a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]); next += every; }
        acc += d;
      }
    };
    SIM.ROOMS.forEach((Rm, r) => {
      along(r, [[Rm.xl + 5, Rm.y0 + 20], [Rm.xl + 5, Rm.y0 + 940]], 34);
      along(r, [[Rm.xr - 5, Rm.y0 + 20], [Rm.xr - 5, Rm.y0 + 940]], 34);
      for (const gd of SIM.GUIDES.slice(r * 2, r * 2 + 2)) along(r, gd, 22);
    });
    GI.forEach((L) => L.forEach((q) => inv('gi', q[0], q[1], 'GI bulb')));
  }
  // Flashers: domes that fire on the big moments and light the playfield round them, then fade. Each room's
  // way up has one, breathing slowly while the ball is in that room: the way up is the brightest thing there.
  const FLASH = [
    // the gym's ramp mouth, on its left post at the shutter's corner (cool white: the way up). It stood 26 off the post, in
    // the air over open floor, and unlit it read as a second ball (2026-11-27): now on the post, as the pool's is
    { room: 0, x: SIM.RAMP_G.gate[0][0], y: SIM.RAMP_G.gate[0][1], h: 35, col: '#E6F0FF', way: true },
    // the gym's canister: on the treadmill's roller (its right one since 2026-12-01: the climbing ramp passes over the left)
    { room: 0, x: GPm ? SIM.BELTS[0].x1 : 236, y: 2476, h: 40, col: '#5CFFA8' },
    { room: 1, x: 596, y: 1046, h: CAB_H + 6, col: '#E6F0FF', way: true },                                 // the tank's way up (cool white, as the gym's): on the hatch's housing, by the bubble line's mouth (the hatch covers the neck post it stood on)
    { room: 1, x: 22, y: 1104, h: (SIM.TP ? SIM.TP.deck : 0) + WALL_H, col: '#5CFFA8' },                     // the tank's canister, in the control booth on the gantry's level
    // (the hall as a building, 2026-12-01: the roof hatch's on the slab beside the round hatch; the canister's on its locker)
    { room: 2, x: HPm ? 234 : 368, y: HPm ? -2 : 8, h: SLAB_H, col: '#FFE2A8' },                             // the roof hatch: the way out (it fires as the centrifuge spins; the way up that breathes is the shutter's, below)
    { room: 2, x: HPm && HPm.canAt ? HPm.canAt[0] : HPm ? 48 : 40, y: HPm && HPm.canAt ? SIM.ROOMS[2].y0 + HPm.canAt[1] - 30 : HPm ? 424 : 420, h: HPm && HPm.canAt ? 42 : HPm ? 62 : WALL_H, col: '#5CFFA8' },      // (trio-div: on the free canister's valve)                 // the hall's canister
    // the hall's way up (cool white, as the gym's and the tank's): on the shutter's housing, at its end away from the arm
    { room: 2, x: HALL_GATE.flash[0], y: HALL_GATE.flash[1], h: HALL_GATE.flash[2], col: '#E6F0FF', way: true },
    // the rocket's (7-10): each way up's (cool white) on its gate's outer post; the engines' ignition (a hot orange) on the
    // pad's left wall, over the engine bells
    // (the engines' since 2026-12-02: no gate; on a bracket off the LOX line's solid ramp, at its mouth's left corner)
  ].concat(ROCKET_GATES.map((RG) => { const F0 = RG.room === 4 && TNKB.flash ? TNKB.flash : RG.room === 5 && CAPB.flash ? CAPB.flash : ENGB.flash; return (RG.none || RG.go) && F0 ? { room: RG.room, x: F0[0], y: F0[1], h: F0[2], col: '#E6F0FF', way: true } : { room: RG.room, x: RG.G.a[0], y: RG.G.a[1], h: 30, col: '#E6F0FF', way: true }; }),
    SIM.ROOMS.length > 3 ? [{ room: 3, x: 40, y: SIM.ROOMS[3].y0 + 700, h: WALL_H, col: '#FFB070' }] : []).map((f) => {
    const g = new Group(); g.position.set(WX(f.x), f.h, WZ(f.y)); scene.add(g);
    g.add(new Mesh(new CylinderGeometry(6.2, 6.8, 3, 20).translate(0, 1.5, 0), M.chrome));
    const mat = std({ color: new Color(f.col).multiplyScalar(0.55), emissive: new Color(f.col), emissiveIntensity: 0.25, roughness: 0.12, transparent: true, opacity: 0.9 });
    g.add(new Mesh(new SphereGeometry(7.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 3, 0), mat));
    inv('lamp', f.x, f.y, 'flasher');
    return Object.assign(f, { mat, t0: -9, q: [], c: new Color(f.col) });
  });
  { const slots = SIM.ROOMS.map(() => 0); for (const f of FLASH) f.slot = slots[f.room]++; bumps.forEach((b) => { b.slot = slots[b.room]++; }); TANK_HATCH.slot = slots[1]++; }
  const fire = (ids, delay) => { for (const i of ids) FLASH[i].q.push(clock + (delay || 0)); };
  const LMW = 300, LMH = 500;
  const LMS = SIM.ROOMS.map((Rm, r) => {
    const c = cv(LMW, LMH), base = cv(LMW, LMH), g = base.getContext('2d'), y0 = Rm.y0;
    PFS[r].lampTex = ctex(c);
    g.fillStyle = '#000'; g.fillRect(0, 0, LMW, LMH); g.globalCompositeOperation = 'lighter';
    const blob = (x, y, rr, rgb, a) => { const yl = y - y0, gr = g.createRadialGradient(x / 2, yl / 2, 0, x / 2, yl / 2, rr / 2); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(x / 2 - rr / 2, yl / 2 - rr / 2, rr, rr); };
    // (the hall's is a cool steel white: its amber is its lamps', and a warm wash over its steel blue read as brown)
    const giCol = ['255,184,112', '150,230,235', '175,205,255', '215,225,255', '170,220,255', '200,225,255'][r] || '255,220,180';
    for (const [x, y] of GI[r]) blob(x, y, 64, giCol, 0.26);
    // (the gym's dumbbells throw a tighter pool: the ring of rep lamps round them has to read against the paint)
    // (the tank's lifebuoys are rings, not lit bumpers: no pools under them; their light is their lamps'. The hall's
    // beacons are its amber drill's lamps: their pools come and go with them, drawn each frame with the lamps)
    for (const [x, y, , br] of SIM.BUMPERS) if (br === r && r === 0) { blob(x, y + 4, 56, '255,176,112', 0.2); blob(x, y + 24, 38, '255,190,130', 0.08); }
    for (const [x, y, rr] of plasticPools) if (SIM.roomOf(y) === r) blob(x, y, rr, r === 1 ? '140,215,235' : r === 2 ? '185,210,255' : '255,186,110', r === 1 ? 0.26 : r === 2 ? 0.3 : 0.34);
    return { c, ctx: c.getContext('2d'), base, sig: '' };
  });
  function drawLampMap(r, src) {
    const Lm = LMS[r];
    let sig = ''; for (const L of src) sig += L[0] + ',' + L[1] + ',' + L[3].getHexString() + ',' + Math.round(L[4] * 8) + ';';
    if (sig === Lm.sig) return; Lm.sig = sig;
    const g = Lm.ctx; g.globalCompositeOperation = 'source-over'; g.drawImage(Lm.base, 0, 0); g.globalCompositeOperation = 'lighter';
    for (const [x, y, rr, c, k] of src) {
      const rgb = Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255);
      const gr = g.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, rr / 2); gr.addColorStop(0, 'rgba(' + rgb + ',' + (0.6 * k).toFixed(3) + ')'); gr.addColorStop(0.45, 'rgba(' + rgb + ',' + (0.22 * k).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.fillRect(x / 2 - rr / 2, y / 2 - rr / 2, rr, rr);
    }
    PFS[r].lampTex.needsUpdate = true;
  }
  for (let r = 0; r < SIM.ROOMS.length; r++) drawLampMap(r, []);

  // ============================================================
  // BLOOM: a bright pass at half size, separable blurs, added back (climb's)
  // ============================================================
  const FX = { on: true, glow: true, rt: null, h1: null, h2: null, q1: null, q2: null };
  {
    const fsGeo = new BufferGeometry();
    fsGeo.setAttribute('position', new Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    fsGeo.setAttribute('uv', new Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
    FX.scene = new Scene(); FX.quad = new Mesh(fsGeo); FX.quad.frustumCulled = false; FX.scene.add(FX.quad);
    const VS = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const mk = (fs, uniforms, tone) => new ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms, depthTest: false, depthWrite: false, toneMapped: !!tone });
    FX.bright = mk(`uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh; varying vec2 vUv;
      void main() {
        vec3 c = 0.25 * (texture2D(tSrc, vUv + uTexel * vec2(-0.5, -0.5)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.5, -0.5)).rgb
                       + texture2D(tSrc, vUv + uTexel * vec2(-0.5, 0.5)).rgb + texture2D(tSrc, vUv + uTexel * vec2(0.5, 0.5)).rgb);
        float l = max(c.r, max(c.g, c.b));
        gl_FragColor = vec4(c * smoothstep(uThresh, uThresh * 1.4, l), 1.0);
      }`, { tSrc: { value: null }, uTexel: { value: new Vector2() }, uThresh: { value: 1.7 } });
    FX.blur = mk(`uniform sampler2D tSrc; uniform vec2 uDir; varying vec2 vUv;
      void main() {
        vec3 s = texture2D(tSrc, vUv).rgb * 0.227027;
        s += (texture2D(tSrc, vUv + uDir * 1.384615).rgb + texture2D(tSrc, vUv - uDir * 1.384615).rgb) * 0.316216;
        s += (texture2D(tSrc, vUv + uDir * 3.230769).rgb + texture2D(tSrc, vUv - uDir * 3.230769).rgb) * 0.070270;
        gl_FragColor = vec4(s, 1.0);
      }`, { tSrc: { value: null }, uDir: { value: new Vector2() } });
    FX.comp = mk(`uniform sampler2D tScene; uniform sampler2D tB1; uniform sampler2D tB2; uniform float uK; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tScene, vUv);
        vec3 b = (texture2D(tB1, vUv).rgb + 0.6 * texture2D(tB2, vUv).rgb) * uK;
        gl_FragColor = vec4(c.rgb + b, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a = clamp(c.a + (1.0 - c.a) * max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 0.0, 1.0);
      }`, { tScene: { value: null }, tB1: { value: null }, tB2: { value: null }, uK: { value: 0.85 } }, true);
    // (the glow off: the same picture as the composite with no bloom added, so the parts keep the shaders they were built with)
    FX.plain = mk(`uniform sampler2D tScene; varying vec2 vUv;
      void main() {
        vec4 c = texture2D(tScene, vUv);
        gl_FragColor = vec4(c.rgb, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.a = clamp(c.a + (1.0 - c.a) * max(gl_FragColor.r, max(gl_FragColor.g, gl_FragColor.b)), 0.0, 1.0);
      }`, { tScene: { value: null } }, true);
  }
  const rtOpt = (extra) => Object.assign({ type: HALF_FLOAT, minFilter: LINEAR, magFilter: LINEAR, depthBuffer: false, generateMipmaps: false }, extra || {});
  function sizeFX() {
    const v = new Vector2(); renderer.getDrawingBufferSize(v);
    const W = Math.max(2, v.x), H = Math.max(2, v.y), hw = Math.max(1, W >> 1), hh = Math.max(1, H >> 1), qw = Math.max(1, W >> 2), qh = Math.max(1, H >> 2);
    if (!FX.rt) {
      FX.rt = new WebGLRenderTarget(W, H, rtOpt({ depthBuffer: true, samples: 4 }));
      FX.h1 = new WebGLRenderTarget(hw, hh, rtOpt()); FX.h2 = new WebGLRenderTarget(hw, hh, rtOpt());
      FX.q1 = new WebGLRenderTarget(qw, qh, rtOpt()); FX.q2 = new WebGLRenderTarget(qw, qh, rtOpt());
    } else { FX.rt.setSize(W, H); FX.h1.setSize(hw, hh); FX.h2.setSize(hw, hh); FX.q1.setSize(qw, qh); FX.q2.setSize(qw, qh); }
    FX.size = [W, H, hw, hh, qw, qh];
  }
  function pass(mat, target) { FX.quad.material = mat; renderer.setRenderTarget(target); renderer.render(FX.scene, camera); }
  function draw() {
    if (!FX.on) { renderer.setRenderTarget(null); renderer.render(scene, camera); FX.calls = renderer.info.render.calls; FX.tris = renderer.info.render.triangles; return; }
    const [W, H, hw, hh, qw, qh] = FX.size;
    renderer.setRenderTarget(FX.rt); renderer.clear(); renderer.render(scene, camera); FX.calls = renderer.info.render.calls; FX.tris = renderer.info.render.triangles;
    // (the quality ladder's glow off, 2026-12-06: the parts still draw into the glow's target and only the bloom is left out. Drawn
    // straight onto the screen instead, every part needed a second shader (the screen's tone and colour done in the part, not
    // after): ~46 new shaders built in one frame, 11.6 s frozen on the owner's iPhone 20 s into a first visit)
    if (!FX.glow) { FX.plain.uniforms.tScene.value = FX.rt.texture; pass(FX.plain, null); return; }
    const B = FX.bright.uniforms; B.tSrc.value = FX.rt.texture; B.uTexel.value.set(1 / W, 1 / H); pass(FX.bright, FX.h1);
    const U = FX.blur.uniforms;
    U.tSrc.value = FX.h1.texture; U.uDir.value.set(1 / hw, 0); pass(FX.blur, FX.h2);
    U.tSrc.value = FX.h2.texture; U.uDir.value.set(0, 1 / hh); pass(FX.blur, FX.h1);
    U.tSrc.value = FX.h1.texture; U.uDir.value.set(1.5 / hw, 0); pass(FX.blur, FX.q1);
    U.tSrc.value = FX.q1.texture; U.uDir.value.set(0, 1 / qh); pass(FX.blur, FX.q2);
    const Cc = FX.comp.uniforms; Cc.tScene.value = FX.rt.texture; Cc.tB1.value = FX.h1.texture; Cc.tB2.value = FX.q2.texture;
    pass(FX.comp, null);
  }

  // ============================================================
  // CAMERA: head on, following the climb
  // ============================================================
  // play.js decides where the camera looks (cy, the world y at the centre of
  // the play rect) and how much of the wall it spans (span, world units tall
  // at the wall). The frustum is set off centre so the wall's point (cx, cy)
  // lands in the middle of the play rect, wherever that rect is in the frame.
  let LW = 760, LH = 600, rect = { x: 0, y: 0, w: 760, h: 600 }, view = { cy: 2500, span: 900, cx: 300 };
  const FOV = 30 * Math.PI / 180;
  let prWant = 1, prDrop = 0, slow = 0, reSize = false;
  function sizeBuffer() { renderer.setPixelRatio(Math.max(1, prWant - prDrop)); renderer.setSize(canvas.clientWidth || LW, canvas.clientHeight || LH, false); sizeFX(); }
  function layout(lw, lh, r, dpr) { LW = lw; LH = lh; rect = r; prWant = Math.min(DPR_CAP, dpr || window.devicePixelRatio || 1); sizeBuffer(); placeCamera(); if (SHD.on) { SHD.hw = SHD.hh = 0; SHD.zr = null; } }
  const proj = new Matrix4();
  // TILT (2026-11-29, owner: "the game pieces in general look like a flat 2d game rather than something 3 dimensional"):
  // the camera stood square to the wall, so every part was seen from straight above, its top and nothing else. Tilted,
  // it stands toward the flippers' end and looks up the table, as a player does: a bumper's body, a target's face, a
  // ramp's height and a post's side show. view.tilt in degrees (0 square on); view.fov the lens. The frustum is fitted so
  // the wall from cy - span/2 to cy + span/2 fills the view rect top to bottom exactly, as square on: every framing rule
  // in the page (the room's floor at the view's foot, the strip of the room above) holds at any tilt. Pixels stay square,
  // so the table is wider at its near end, as a real one is.
  const tmpV = new Vector3();
  let lookAt = null;          // harness: a free camera (measure.look), held until cleared
  function placeCamera() {
    if (lookAt) {
      const [ex, ey, eh, tx, ty, th, fov] = lookAt, c2 = new PerspectiveCamera(fov || 30, rect.w / rect.h, 2, 12000);
      c2.position.set(WX(ex), eh, WZ(ey)); c2.up.set(0, 1, 0); c2.lookAt(WX(tx), th, WZ(ty)); c2.updateMatrixWorld(true);
      const t2 = Math.tan((fov || 30) * Math.PI / 360) * 2, n = 2, sc = t2 * n / rect.h, rcx = rect.x + rect.w / 2, rcy = rect.y + rect.h / 2;
      camera.position.copy(c2.position); camera.quaternion.copy(c2.quaternion); camera.updateMatrixWorld(true);
      proj.makePerspective(-rcx * sc, (LW - rcx) * sc, rcy * sc, -(LH - rcy) * sc, n, 12000);
      camera.projectionMatrix.copy(proj); camera.projectionMatrixInverse.copy(proj).invert(); return;
    }
    const span = view.span, tilt = (view.tilt || 0) * Math.PI / 180, fov = (view.fov || 30) * Math.PI / 180;
    const D = (span / 2) / Math.tan(fov / 2);
    camera.position.set(WX(view.cx), D * Math.cos(tilt), WZ(view.cy) + D * Math.sin(tilt)); camera.up.set(0, 0, -1); camera.lookAt(WX(view.cx), 0, WZ(view.cy)); camera.updateMatrixWorld(true);
    const tan = (y) => { tmpV.set(WX(view.cx), 0, WZ(y)).applyMatrix4(camera.matrixWorldInverse); return tmpV.y / -tmpV.z; };
    const tTop = tan(view.cy - span / 2), tBot = tan(view.cy + span / 2), s = (tTop - tBot) / rect.h, n = camera.near, rcx = rect.x + rect.w / 2;
    proj.makePerspective(-rcx * s * n, (LW - rcx) * s * n, (tTop + rect.y * s) * n, (tTop - (LH - rect.y) * s) * n, n, camera.far);
    camera.projectionMatrix.copy(proj); camera.projectionMatrixInverse.copy(proj).invert();
  }
  const pv = new Vector3();
  function project(x, y, h) { pv.set(WX(x), h || 0, WZ(y)).project(camera); return [(pv.x + 1) / 2 * LW, (1 - pv.y) / 2 * LH]; }
  function setView(v) { view = Object.assign({}, view, v); placeCamera(); }

  // ============================================================
  // EACH FRAME
  // ============================================================
  const st = { frames: 0, cpu: 0, cpuMax: 0, gaps: [], tPrev: 0 };
  let lastT = -1, beat = 0;
  const EV = { w: null };
  // the big moments, read off the world's own counters (SIM is not asked for anything new)
  function watch(w) {
    const s = w.stats, g = w.g;
    const gOpen = SIM.gateOpen(w);
    const hOpen = hatchOpenT(w), lOpen = hallOpenT(w);
    const rOpen = [0, 1, 2].map((k) => !!(SIM.rocketOpen && SIM.rocketOpen(w, k))), ign = !!g.igniteNoted, staged = !!g.staged, necksR = (s.necksR || [0, 0]).slice();
    if (EV.w !== w) { Object.assign(EV, { w, neck: s.necks[0], neck1: s.necks[1], phase: w.phase, cans: s.cans, banks: g.bankDone.slice(), lanes: g.laneT, jack: g.jack, open: gOpen, hOpen, lOpen, canLit: SIM.canLit(w, 0), rOpen, ign, staged, necksR, laps: s.laps || 0 }); return; }
    // the gym's running track: a lap to the stopwatch sends a warm sweep up the room
    if ((s.laps || 0) > EV.laps) INSS[0].show('sweep', 0.9, '#FFE2A8');
    // the rocket: ignition (the engines' flasher fires twice, a hot sweep up the pad), each gate opening (its way-up
    // flasher twice and a white sweep; the pad's is LIFTOFF), staging (a white sweep up the capsule), each ride up
    if (ign && !EV.ign) { fire([10]); fire([10], 0.45); INSS[3].show('sweep', 0.9, '#FFB070'); }
    for (let k = 0; k < 3; k++) if (rOpen[k] && !EV.rOpen[k] && INSS[3 + k]) { fire([7 + k]); fire([7 + k], 0.45); INSS[3 + k].show('sweep', 0.9, '#E6F0FF'); }
    if (staged && !EV.staged && INSS[5]) INSS[5].show('sweep', 1.2, '#E6F0FF');
    for (let k = 0; k < 2; k++) if (necksR[k] > (EV.necksR[k] || 0) && INSS[4 + k]) INSS[4 + k].show('sweep', 0.9, '#FFF4E2');
    // the hall's shutter rolls up: its way-up flasher fires twice and a white sweep runs up the room (the ramp then chases)
    if (lOpen && !EV.lOpen) { fire([6]); fire([6], 0.45); INSS[2].show('sweep', 0.9, '#E6F0FF'); }
    // the tank's hatch opens: its way-up flasher fires twice and a white sweep runs up the room (the column then chases)
    if (hOpen && !EV.hOpen) { fire([2]); fire([2], 0.45); INSS[1].show('sweep', 0.9, '#E6F0FF'); }
    // the gate drops: the ramp's flasher fires twice and a white sweep runs up the room (the ramp then chases)
    if (gOpen && !EV.open) { fire([0]); fire([0], 0.45); INSS[0].show('sweep', 0.9, '#E6F0FF'); }
    // the F I T lanes relight the resting canister: its flasher fires
    if (g.laneT !== EV.lanes && SIM.canLit(w, 0) && !EV.canLit) fire([1]);
    if (s.necks[0] > EV.neck) { fire([0]); fire([0], 0.45); INSS[0].show('sweep', 0.9, '#FFF4E2'); }
    if (s.necks[1] > EV.neck1) { fire([2]); fire([2], 0.45); INSS[1].show('sweep', 0.9, '#FFF4E2'); }
    if (w.phase === 'spin' && EV.phase !== 'spin') { fire([4]); fire([4], 0.5); INSS[2].show('sweep', 0.9, '#FFF4E2'); }
    if (s.cans > EV.cans && w.room < 3) fire([[1, 3, 5][w.room]]);
    for (const [b, f] of [[2, 3], [3, 5]]) if (g.bankDone[b] > EV.banks[b]) fire([f]);
    if (g.jack && !EV.jack) fire([0]);
    Object.assign(EV, { neck: s.necks[0], neck1: s.necks[1], phase: w.phase, cans: s.cans, banks: g.bankDone.slice(), lanes: g.laneT, jack: g.jack, open: gOpen, hOpen, lOpen, canLit: SIM.canLit(w, 0), rOpen, ign, staged, necksR, laps: s.laps || 0 });
  }
  // (2026-12-05) A BALL ROLLS OVER WHAT LIES LOW ON ITS FLOOR. The fuel tanks' floor and deck carry parts a ball rolls over:
  // the feed line's steel lip, the floor plates, the deck lamps' chrome rings, the bead round the well, the well's glass, the
  // inserts. The physics' ball is on the floor; drawn there, it stood up to 1.25 in them as it rolled over (the deck lamps'
  // rings, 500 frames in six games). Drawn, it rolls over them as a ball does: its centre lifted so its underside clears every
  // part within 2.2 of its floor (rideLift). A field of those parts' tops, built once from the drawn room itself (every solid
  // triangle in that band: no glow, decal or moving part), a cell a unit, per floor (0 and the deck). It takes 0.1 s on a Mac
  // (more on a phone): built when the page is next idle after loading, not the first time a ball arrives in the room, where it
  // stalled that frame (if the ball gets there first, built then)
  // (2026-12-06) Built in one go, the field froze the owner's iPhone 1.9 s in the middle of the shader wait (WebKit has no idle
  // callback: it landed 1.5 s after loading). Now: each part is taken as it stands when the build starts (so the slices that follow
  // see the room as it was then), a part whose box lies wholly outside the room is passed over (none of its triangles would count),
  // and the rest is built ~6 ms at a time. If the ball gets to the room first, what is left is built then, in one go.
  // (2026-12-07) The slices start as soon as the 3D is built (create()'s end), not at an idle moment. A game that starts in this
  // room (only the test link ?start=tanks does) waits for the field before its first frame (BOOT.ride), so that frame never
  // builds it in one go (it did: 1.1-1.2 s of the phone's 1.7-1.8 s first frame, round 3).
  let RIDE4 = null; const RIDE = { gen: null, ms: 0, max: 0, n: 0, sync: 0, at: 0, parts: 0, skipped: 0 };
  function rideSlice() {
    if (RIDE4) return; const t0 = performance.now(); if (!RIDE.gen) RIDE.gen = rideGen();
    let r; do r = RIDE.gen.next(); while (!r.done && performance.now() - t0 < 6);
    const dt = performance.now() - t0; RIDE.ms += dt; RIDE.max = Math.max(RIDE.max, dt); RIDE.n++;
    if (r.done) { RIDE4 = r.value; RIDE.at = performance.now(); if (BOOT.ride && BOOT.cpDone && BOOT.texDone) bootDone(); } else setTimeout(rideSlice, 0);
  }
  function rideField4() {
    const t0 = performance.now(); if (!RIDE.gen) RIDE.gen = rideGen();
    let r; do r = RIDE.gen.next(); while (!r.done);
    RIDE.sync = +(performance.now() - t0).toFixed(1); RIDE.at = performance.now(); return r.value;
  }
  function* rideGen() {
    const y4 = SIM.ROOMS[4].y0, X0 = 0, X1 = 600, Y0 = y4 - 40, Y1 = y4 + 1040, NX = X1 - X0, NY = Y1 - Y0, DKh = deckOf(4), BAND = 2.2;
    const F = [new Uint8Array(NX * NY), new Uint8Array(NX * NY)], lv = [0, DKh];
    const vis = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    const put1 = (f, x, y, h) => { const i = Math.floor(x - X0), j = Math.floor(y - Y0); if (i < 0 || j < 0 || i >= NX || j >= NY) return; const v = Math.min(255, Math.ceil((h - lv[f]) * 100)); const k = j * NX + i; if (v > F[f][k]) F[f][k] = v; };
    // (a part's lowest and highest machine y over its box's eight corners, the same sum the triangles' corners take below)
    const yr = (b, e) => { let lo = Infinity, hi = -Infinity; for (let k = 0; k < 8; k++) { const x = k & 1 ? b.max.x : b.min.x, y = k & 2 ? b.max.y : b.min.y, z = k & 4 ? b.max.z : b.min.z, v = e[2] * x + e[6] * y + e[10] * z + e[14] + 1500; if (v < lo) lo = v; if (v > hi) hi = v; } return [lo, hi]; };
    // (first, at ease: the parts that could count, and each shape's box (a pass over its points, the first time); then, in one go,
    // every part as it stands now)
    const all = [];
    scene.traverse((o) => { if (!o.isMesh || o === ball || !o.geometry || !o.geometry.attributes.position) return; const m = Array.isArray(o.material) ? o.material[0] : o.material;
      if (!m || m.blending === AdditiveBlending || (m.type === 'MeshBasicMaterial' && m.depthWrite === false) || m.type === 'ShaderMaterial') return; all.push(o); });
    for (let k = 0; k < all.length; k++) { const g = all[k].geometry; if (!g.boundingBox) g.computeBoundingBox(); if (k % 24 === 23) yield; }
    yield;
    const parts = [];
    scene.updateMatrixWorld(true);
    for (const o of all) { if (!vis(o)) continue;
      const g = o.geometry, inst = o.isInstancedMesh ? o.count : 1, es = [];
      for (let q = 0; q < inst; q++) { let e = o.matrixWorld.elements; if (o.isInstancedMesh) { const im = new Matrix4(); o.getMatrixAt(q, im); im.premultiply(o.matrixWorld); e = im.elements; }
        // (the part's box wholly outside the room: none of its triangles would count)
        const [ylo, yhi] = yr(g.boundingBox, e); if (yhi < Y0 || ylo > Y1) { RIDE.skipped++; continue; }
        es.push(e.slice()); }
      if (es.length) { parts.push([g, es]); RIDE.parts++; } }
    yield;
    // (the work counted as it goes, a triangle 20 and a cell or an edge's sample 1: a slice yields every ~4000, inside a big triangle too)
    let wk = 0;
    for (const [g, es] of parts) { const P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
      for (const e of es) {
        const W = (i) => { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); return [e[0] * x + e[4] * y + e[8] * z + e[12] + 300, e[2] * x + e[6] * y + e[10] * z + e[14] + 1500, e[1] * x + e[5] * y + e[9] * z + e[13]]; };
        for (let t = 0; t + 2 < n; t += 3) { if (wk > 4000) { wk = 0; yield; } wk += 20; const A = W(I ? I.getX(t) : t), B = W(I ? I.getX(t + 1) : t + 1), C = W(I ? I.getX(t + 2) : t + 2);
          if (Math.max(A[1], B[1], C[1]) < Y0 || Math.min(A[1], B[1], C[1]) > Y1) continue; const hi = Math.max(A[2], B[2], C[2]), lo = Math.min(A[2], B[2], C[2]);
          for (let f = 0; f < 2; f++) { if (hi <= lv[f] + 0.03 || lo > lv[f] + BAND || hi > lv[f] + BAND + 0.5) continue;
            // (its edges sampled every half unit, and its inside at every cell's middle: a part's height where it lies)
            for (const [U, V] of [[A, B], [B, C], [C, A]]) { const L = Math.hypot(V[0] - U[0], V[1] - U[1]), K = Math.max(1, Math.ceil(L / 0.5)); wk += K; for (let k = 0; k <= K; k++) { const u = k / K, h = U[2] + (V[2] - U[2]) * u; if (h > lv[f] + 0.03 && h <= lv[f] + BAND) put1(f, U[0] + (V[0] - U[0]) * u, U[1] + (V[1] - U[1]) * u, h); } }
            const x0 = Math.floor(Math.min(A[0], B[0], C[0])), x1 = Math.ceil(Math.max(A[0], B[0], C[0])), y0 = Math.floor(Math.min(A[1], B[1], C[1])), y1 = Math.ceil(Math.max(A[1], B[1], C[1]));
            const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(d) < 1e-9) continue;
            for (let y = y0; y <= y1; y++) { if (wk > 4000) { wk = 0; yield; } wk += x1 - x0 + 1; for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, a = ((B[1] - C[1]) * (px - C[0]) + (C[0] - B[0]) * (py - C[1])) / d, b = ((C[1] - A[1]) * (px - C[0]) + (A[0] - C[0]) * (py - C[1])) / d, c = 1 - a - b;
              if (a < -1e-6 || b < -1e-6 || c < -1e-6) continue; const h = a * A[2] + b * B[2] + c * C[2]; if (h > lv[f] + 0.03 && h <= lv[f] + BAND) put1(f, px, py, h); } } } } } }
    // (the lift: the most any cell within R asks, a cell's nearest point to the ball's centre)
    const lift = (x, y, fl) => { const G = F[fl ? 1 : 0], ci = Math.floor(x - X0), cj = Math.floor(y - Y0); let best = 0;
      for (let j = cj - 15; j <= cj + 15; j++) { if (j < 0 || j >= NY) continue; const dy = Math.max(0, Math.max(j - (y - Y0), (y - Y0) - (j + 1)));
        for (let i = ci - 15; i <= ci + 15; i++) { if (i < 0 || i >= NX) continue; const v = G[j * NX + i]; if (!v) continue; const dx = Math.max(0, Math.max(i - (x - X0), (x - X0) - (i + 1))), d2 = dx * dx + dy * dy; if (d2 >= R * R) continue;
          const need = v / 100 - (R - Math.sqrt(R * R - d2)); if (need > best) best = need; } } return best; };
    return { lift, F, X0, Y0, NX, NY };
  }
  // SHADOWS: once everything is built, every solid mesh set to cast and every lit one to take shadows; the metals given the
  // chrome room and painted metal its clear coat (in place: the same materials, so whatever lights or recolours them each frame
  // still does); the floors' and the fuel deck's painting darkened in the shadows. Instanced meshes take shadows, and cast them
  // when they are parts (the gym's chain-lift links, the capsule's rivets), not when they are lamps lit from inside.
  function shadowSetup() {
    SHD.done = true; const mats = new Set(), t0 = performance.now();
    scene.updateMatrixWorld(true);
    scene.traverse((o) => { if (!o.isMesh || o === ball) return; const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      // (glows, the words' and the lamps' decals, the painted blobs: MeshBasic, light or paint, not parts)
      if (!ms.every((m) => m && (m.isMeshStandardMaterial || m.isMeshLambertMaterial))) return;
      const floor = ms.some((m) => roomMats.includes(m));
      o.receiveShadow = !(QV('shnofloor', 0) && floor);
      // (instanced parts cast too: the gym's chain-lift links, the capsule's rivets; not the instanced lamps, lit from inside)
      const lamp = o.isInstancedMesh && ms.some((m) => m.emissive && Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity >= 0.05);
      if (!floor && !lamp && ms.every((m) => (!m.transparent || m.opacity >= 0.8) && m.depthWrite !== false)) o.castShadow = true;
      for (const m of ms) mats.add(m); });
    const coat = QV('shcoat', 1), wire = QV('shwire', 0); SHD.coated = []; SHD.chromed = [];
    for (const m of mats) { if (!m.isMeshStandardMaterial || m === M.ball || roomMats.includes(m) || m === TNKB.deckMat) continue;
      // (the engines' wireforms mirror the ball's studio on purpose, 2026-12-02: in the room's dull one they read grey)
      if ((m.envMap === ballEnv && !wire) || m.userData.shKeepEnv) continue;
      if (m.metalness >= 0.6) { m.envMap = SHD.env;
        if (m.metalness >= 0.85 && m.roughness <= 0.22) { m.metalness = 1; m.roughness = Math.max(0.04, m.roughness * 0.5); m.envMapIntensity = 1.1; }
        else m.envMapIntensity = Math.max(1, m.envMapIntensity == null ? 1 : m.envMapIntensity) * QV('shsatin', 1);
        SHD.chromed.push(m); }
      // (painted metal: metal enough to be steel, rough enough not to be chrome, solid, not a lamp: a thin clear coat over it)
      const em = m.emissive ? Math.max(m.emissive.r, m.emissive.g, m.emissive.b) * m.emissiveIntensity : 0;
      if (coat && m.metalness >= 0.25 && !(m.metalness >= 0.85 && m.roughness <= 0.22) && !m.transparent && !m.map && em < 0.05) {
        if (m.isMeshPhysicalMaterial) { if (!(m.clearcoat > 0)) { m.clearcoat = 0.5; m.clearcoatRoughness = 0.08; m.needsUpdate = true; } } else SHD.coat(m, 0.5, 0.08);
        SHD.coated.push(m); } }
    roomMats.forEach((m) => SHD.shadeEmissive(m, SHEK)); if (TNKB.deckMat) SHD.shadeEmissive(TNKB.deckMat, 0.5);
    for (const m of mats) SHD.pcf(m);
    ball.castShadow = true;
    SHD.key0 = key.intensity;
    // (the lower sun falls on the floor at a lower angle, and less of its glare off the floor's coat reaches the eye: its light
    // raised by the angle's share and by 1.25, so that a lit floor is as bright as before (the fuel tanks, on screen, the points
    // the geometry says are lit: 1.00 of before; the parts' lit faces 1.06; their shadowed ones 0.81, the floor's 0.49))
    key.intensity = SHD.key0 * new Vector3(-LX, 1, -LY).normalize().y / SHD.dir.y * QV('shkey', 1.25);
    if (SHD.ballChrome) M.ball.envMap = SHD.env;
    SHD.setupMs = +(performance.now() - t0).toFixed(1);
    if (QV('shlvl', 0)) for (let k = 0; k < QV('shlvl', 0); k++) shadowStep();
  }
  // THE SHADOW MAP FOLLOWS THE VIEW. The region seen: the canvas's four corners, each ray met at the floor (h -4) and over the
  // tallest part (h 220), clipped to the machine; in the light's frame its box. The box's size only grows (a size in steps of
  // 24, so one fit holds for the whole climb) and its middle moves only in whole texels, so the map's texels stand still on the
  // table as the camera climbs: a shadow's edge does not crawl. Its depth from the casters above (to h 320) to under the floor.
  const SHV = { a: new Vector3(), b: new Vector3(), p: new Vector3(), E: new Vector3() };
  function shadowFit() {
    const { a, b, p, E } = SHV, X = SHD.X, Y = SHD.Y, Z = SHD.Z, x0 = WX(CAB_X0 - 6), x1 = WX(CAB_X1 + 6), z0 = WZ(CAB_TOP - 40), z1 = WZ(APRON_Y1 + 40), dz = SHD.probe || 0;
    let lx0 = 1e9, lx1 = -1e9, ly0 = 1e9, ly1 = -1e9, lz0 = 1e9, lz1 = -1e9, n = 0;
    const add = (x, h, z) => { p.set(x, h, z + dz); const u = p.dot(X), v = p.dot(Y), w = p.dot(Z); if (u < lx0) lx0 = u; if (u > lx1) lx1 = u; if (v < ly0) ly0 = v; if (v > ly1) ly1 = v; if (w < lz0) lz0 = w; if (w > lz1) lz1 = w; n++; };
    for (const h of [-4, 220]) {
      // (the canvas's corners on the plane at h, as a polygon in x, z; clipped to the machine's box)
      let poly = [];
      for (const [nx, ny] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { a.set(nx, ny, -1).unproject(camera); b.set(nx, ny, 1).unproject(camera); const dy = b.y - a.y; if (Math.abs(dy) < 1e-6) continue; const t = (h - a.y) / dy; if (t < 0) continue; poly.push([a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t]); }
      for (const [ax, lim, s] of [[0, x0, 1], [0, x1, -1], [1, z0, 1], [1, z1, -1]]) { const out = []; for (let i = 0; i < poly.length; i++) { const P = poly[i], Q = poly[(i + 1) % poly.length], inP = (P[ax] - lim) * s >= 0, inQ = (Q[ax] - lim) * s >= 0;
        if (inP) out.push(P); if (inP !== inQ) { const t = (lim - P[ax]) / (Q[ax] - P[ax]); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); } } poly = out; }
      for (const [x, z] of poly) add(x, h, z); }
    if (!n) return;
    // (the casters over what is seen lie along the light from it, inside the same box: only the depth reaches up to them, to h
    // 320, and down under the floor to the wells, h -60)
    lz1 += 324 / Z.y; lz0 -= 56 / Z.y;
    const ms = SHD.ms, cx = (lx0 + lx1) / 2, cy = (ly0 + ly1) / 2;
    // (its size: grown, never shrunk; then the texel, and the middle moved to a whole number of texels)
    const ex = (lx1 - lx0) / 2 + 2 * (2 * SHD.hw / ms[0] || 1), ey = (ly1 - ly0) / 2 + 2 * (2 * SHD.hh / ms[1] || 1);
    if (ex > SHD.hw || ey > SHD.hh) { SHD.hw = Math.max(SHD.hw, Math.ceil(ex / 24) * 24); SHD.hh = Math.max(SHD.hh, Math.ceil(ey / 24) * 24); SHD.fits++; SHD.zr = null;
      const sc = key.shadow.camera; sc.left = -SHD.hw; sc.right = SHD.hw; sc.bottom = -SHD.hh; sc.top = SHD.hh;
      key.shadow.radius = SHD.pen / (2 * SHD.hw / ms[0]); }
    const tx = 2 * SHD.hw / ms[0], ty = 2 * SHD.hh / ms[1], sx = SHD.nosnap ? cx : Math.round(cx / tx) * tx, sy = SHD.nosnap ? cy : Math.round(cy / ty) * ty, cz = SHD.nosnap ? (lz0 + lz1) / 2 : Math.round((lz0 + lz1) / 16) * 8;
    // (its depth: the same span round the middle wherever the view is; grown, never shrunk; the middle moved in steps of 8, so the
    // depths stored for a surface do not change as the camera climbs a little: a surface on the edge of its own shadow flickered)
    const dzh = (lz1 - lz0) / 2 + 10; if (!SHD.zr || dzh > SHD.zr) { SHD.zr = Math.ceil(dzh / 50) * 50; const sc = key.shadow.camera; sc.near = 400 - SHD.zr; sc.far = 400 + SHD.zr; key.shadow.bias = -0.52 / (2 * SHD.zr); }
    E.copy(X).multiplyScalar(sx).addScaledVector(Y, sy).addScaledVector(Z, cz + 400);
    if (sx !== SHD.last[0] || sy !== SHD.last[1]) { SHD.moves++; SHD.last[0] = sx; SHD.last[1] = sy; }
    key.position.copy(E); key.target.position.copy(E).addScaledVector(Z, -400);
    key.updateMatrixWorld(); key.target.updateMatrixWorld(); key.shadow.camera.updateProjectionMatrix();
  }
  // THE SLOW MACHINE'S LADDER for the shadows (render: each step when the frames have run slow for a while; the glow and the
  // picture's sharpness have their own steps between these): drawn every second frame; a map half the size; none (the shadow
  // camera put where nothing is, drawn once, so every surface reads lit, with no shader rebuilt mid-game)
  function shadowStep() {
    SHD.lvl++;
    if (SHD.lvl === 1) SHD.every = Math.max(2, SHD.every);
    // (the new map drawn on the very next frame, whatever the every-other-frame count says: left a frame without one, the frame
    // was drawn black, 2026-12-05, the blank-frame check)
    else if (SHD.lvl === 2) { SHD.ms = [SHD.ms[0] / 2, SHD.ms[1] / 2]; key.shadow.mapSize.set(SHD.ms[0], SHD.ms[1]); if (key.shadow.map) { key.shadow.map.dispose(); key.shadow.map = null; } SHD.hw = SHD.hh = 0; renderer.shadowMap.needsUpdate = true; }
    else if (SHD.lvl === 3) SHD.dead = true;
    return SHD.lvl;
  }
  function shadowView() {
    if (!SHD.done) shadowSetup();
    if (SHD.dead) { if (!SHD.deadDone) { SHD.deadDone = true; key.target.position.set(0, -1e5, 0); key.position.copy(key.target.position).addScaledVector(SHD.Z, 400); key.updateMatrixWorld(); key.target.updateMatrixWorld(); renderer.shadowMap.needsUpdate = true; } return; }
    shadowFit();
    if ((SHD.n++ % SHD.every) === 0) renderer.shadowMap.needsUpdate = true;
  }
  // ---- WARM-UP AT IDLE (2026-12-05) ----
  // The first frame in a room built the shaders its parts use and sent the GPU their shapes and pictures: entering the tank from
  // the gym took 48 ms of the CPU before the shadows (the hall 24) and 55 with them (the hall 44), a stall as the ball rode in.
  // While the ball is not in play (in the plunger lane, or held for the first press), at idle time, one room at a time: drawn once
  // from the game's camera over it, then the frame drawn again from where the camera is, in the same task, so only that one is
  // ever shown. After it the first frame in every room costs what any frame does (the tank 10 ms, the hall 7). ?warm=0: off.
  const WARM = { on: QV('warm', 1) !== 0, left: null, pending: false, done: false, ms: 0, n: 0, w: null };
  const still = (w) => w.phase !== 'play';
  function warmOne() {
    WARM.pending = false; const w = WARM.w; if (!w || !still(w) || lookAt || !WARM.left || !WARM.left.length) return;
    const t0 = performance.now(), r = WARM.left.shift(), v0 = view;
    view = Object.assign({}, view, { cy: SIM.ROOMS[r].y0 + 500 }); placeCamera(); draw();
    view = v0; placeCamera(); draw();
    const dt = performance.now() - t0; WARM.ms += dt; WARM.max = Math.max(WARM.max || 0, dt); WARM.n++; if (!WARM.left.length) WARM.done = true;
  }
  const idle = (f) => (typeof requestIdleCallback === 'function' ? requestIdleCallback : (g) => setTimeout(g, 50))(f, { timeout: 1000 });
  function compileSome() {
    // (a branch that holds more than 24 materials but is itself a part: its own material only, the branch's children go on their own)
    WARM.pending = false; const w = WARM.w; if (!w || !still(w) || lookAt || !WARM.cl.length) return;
    const t0 = performance.now(); renderer.setRenderTarget(FX.on ? FX.rt : null);
    do { const o = WARM.cl.shift(); if (o.children.length && cnt24(o)) { const kids = o.children; o.children = []; WARM.cps.push(renderer.compileAsync(o, camera, scene)); o.children = kids; } else WARM.cps.push(renderer.compileAsync(o, camera, scene)); WARM.cpN++; }
    while (WARM.cl.length && performance.now() - t0 < 6);
    renderer.setRenderTarget(null); const dt = performance.now() - t0; WARM.cpMs += dt; WARM.cpMax = Math.max(WARM.cpMax, dt);
  }
  const cnt24 = (o) => { let n = 0; o.traverse((q) => { if (q.material) n++; }); return n > 24; };
  function warmTick(w) {
    if (!WARM.on || WARM.done || WARM.pending || lookAt || !w || !still(w) || !painted.every(Boolean) || st.frames < 10) return;
    if (!WARM.left) { const cur = SIM.roomOf(view.cy); WARM.left = [0, 1, 2, 3, 4, 5].filter((r) => r !== cur); }
    // First every shader the scene holds, a few parts at a time (about 6 ms a go) and finished in the background where the browser
    // can (KHR_parallel_shader_compile). Built while drawing the rooms, the shaders held the page up to 256 ms in one go on this
    // Mac; built all at once, 56-141 ms. The parts are cut where a branch holds more than 24 materials.
    WARM.w = w;
    if (!WARM.cl && renderer.compileAsync) {
      const units = [], cnt = (o) => { let n = 0; o.traverse((q) => { if (q.material) n++; }); return n; };
      (function split(o) { for (const c of o.children) { if (c.isLight || c.getObjectByProperty('isLight', true)) continue; if (c.children.length && cnt(c) > 24) { if (c.material) units.push(c); split(c); } else units.push(c); } })(scene);
      WARM.cl = units; WARM.cps = []; WARM.cpMs = 0; WARM.cpMax = 0; WARM.cpN = 0;
    }
    if (WARM.cl && WARM.cl.length) { WARM.pending = true; idle(compileSome); return; }
    if (WARM.cps && !WARM.cpAll) { const t0 = performance.now(); WARM.cpAll = Promise.all(WARM.cps).then(() => { WARM.cpWait = performance.now() - t0; WARM.cpDone = true; }, () => { WARM.cpDone = true; }); }
    if (WARM.cpAll && !WARM.cpDone) return;
    WARM.pending = true; idle(warmOne);
  }
  // ---- THE SHADERS BEFORE THE FIRST FRAME (2026-12-05, the owner on the phone: "it plays well, except for the load time") ----
  // The first frame built every shader its room draws with (52 programs in the fuel tanks, 65 in the whole machine) and waited
  // for each: about 0.8 s of a Mac's load, and on an iPhone, which builds shaders far slower, most of a 6-17 s frozen page (the
  // first load the longest: Safari keeps built shaders between visits). Now they are all asked for at the first frame, a few
  // parts at a time, and the 3D is not drawn until the GPU has them: with KHR_parallel_shader_compile the page never waits on
  // one; without it, each is waited for in its own task, so the page still draws between. Until then the page shows its wash
  // (play.js waits on `ready`); after 25 s it draws anyway. ?boot=0: the old way, every shader built in the first frame.
  const BOOT = { on: QV('boot', 1) !== 0, ready: false, started: false, t0: 0, units: null, cps: [], goes: 0, issueMs: 0, issueMax: 0, ext: false, waitMs: 0, linkN: 0, linkMs: 0, linkMax: 0, forced: false, readyAt: 0, firstDraw: 0,
    cpDone: false, tex: null, texSeen: null, texDone: false, texN: 0, texMs: 0, texMax: 0, texSlow: [], texAt: 0, ride: false };
  if (!BOOT.on) BOOT.ready = true;
  function bootIssue() {
    const t0 = performance.now(), rt = FX.on ? FX.rt : null;
    renderer.setRenderTarget(rt);
    while (BOOT.units.length && performance.now() - t0 < 8) { const o = BOOT.units.shift(); if (o.children.length && cnt24(o)) { const kids = o.children; o.children = []; BOOT.cps.push(renderer.compileAsync(o, camera, scene)); o.children = kids; } else BOOT.cps.push(renderer.compileAsync(o, camera, scene)); BOOT.goes++; }
    // (the glow's passes: two drawn into its own targets, the composite onto the screen, and the composite without the glow)
    if (!BOOT.units.length && FX.on && FX.rt) { for (const [m, tg] of [[FX.bright, FX.h1], [FX.blur, FX.h1], [FX.comp, null], [FX.plain, null]]) if (m) { FX.quad.material = m; renderer.setRenderTarget(tg); BOOT.cps.push(renderer.compileAsync(FX.quad, camera, FX.scene)); } }
    renderer.setRenderTarget(null);
    const dt = performance.now() - t0; BOOT.issueMs += dt; BOOT.issueMax = Math.max(BOOT.issueMax, dt);
    if (BOOT.units.length) { setTimeout(bootIssue, 0); return; }
    const tw = performance.now();
    Promise.all(BOOT.cps).then(() => { BOOT.waitMs = performance.now() - tw; if (BOOT.ext) bootCp(); else bootLink(renderer.info.programs.slice()); }, () => bootCp());
    setTimeout(bootTex, 0);
  }
  // THE PICTURES TOO (2026-12-05, the phone's report: with its shaders built, its first frame still took 2.8 s, and the
  // pictures that frame sends the GPU are most of what it does that a Mac does in 55 ms). Every picture the parts wear is sent
  // while the GPU builds the shaders, a few at a time (about 8 ms a go), so the first frame draws with them already there.
  // A painting that arrives later is sent when it is next seen here; one still on its way is not waited for.
  function bootTex() {
    if (BOOT.ready) return;
    const seen = BOOT.texSeen || (BOOT.texSeen = new Set());
    if (!BOOT.tex || !BOOT.tex.length) { const list = BOOT.tex || (BOOT.tex = []);
      scene.traverse((o) => { if (!o.material) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) for (const k in m) { const t = m[k]; if (t && t.isTexture && !t.isRenderTargetTexture && t.version > 0 && !seen.has(t)) { seen.add(t); list.push(t); } } }); }
    const t0 = performance.now();
    while (BOOT.tex.length && performance.now() - t0 < 8) { const t = BOOT.tex.shift(), a = performance.now(); try { renderer.initTexture(t); } catch (_) {}
      const d = performance.now() - a, im = t.image; BOOT.texN++; BOOT.texMs += d; BOOT.texMax = Math.max(BOOT.texMax, d);
      if (d > 4) { BOOT.texSlow.push([Math.round(d), im ? (im.width || 0) + 'x' + (im.height || 0) : '?']); BOOT.texSlow.sort((p, q) => q[0] - p[0]); BOOT.texSlow.length = Math.min(BOOT.texSlow.length, 4); } }
    if (BOOT.tex.length) { setTimeout(bootTex, 0); return; }
    if (!BOOT.texDone) { BOOT.texDone = true; BOOT.texAt = performance.now() - BOOT.t0; loadEvent('textures', 1); }
    if (BOOT.cpDone) bootDone(); else setTimeout(bootTex, 100);
  }
  function bootCp() { BOOT.cpDone = true; loadEvent('shaders', 1); if (BOOT.texDone) bootDone(); }
  // (no parallel compile: isReady() says yes at once, so each program's link is waited for here, one per task)
  function bootLink(P) {
    if (BOOT.ready) return;
    if (!P.length) { bootCp(); return; }
    const t0 = performance.now(), p = P.shift(); try { p.getUniforms(); } catch (_) {}
    const dt = performance.now() - t0; BOOT.linkN++; BOOT.linkMs += dt; BOOT.linkMax = Math.max(BOOT.linkMax, dt);
    setTimeout(() => bootLink(P), 0);
  }
  // (2026-12-07: a game started in the fuel tanks waits for the ride field too, unless the 25 s are up)
  function bootDone() { if (BOOT.ready || (BOOT.ride && !RIDE4 && !BOOT.forced)) return; BOOT.ready = true; BOOT.readyAt = performance.now() - BOOT.t0; }
  function bootStart() {
    BOOT.started = true; BOOT.t0 = performance.now(); BOOT.ext = !!renderer.extensions.get('KHR_parallel_shader_compile');
    const units = [], cnt = (o) => { let n = 0; o.traverse((q) => { if (q.material) n++; }); return n; };
    (function split(o) { for (const c of o.children) { if (c.isLight || c.getObjectByProperty('isLight', true)) continue; if (c.children.length && cnt(c) > 24) { if (c.material) units.push(c); split(c); } else units.push(c); } })(scene);
    BOOT.units = units;
    setTimeout(bootIssue, 0);
    setTimeout(() => { if (!BOOT.ready) { BOOT.forced = true; bootDone(); } }, 25000);
  }
  function render(w, v) {
    // (the shaders first: nothing is drawn until they are built; see BOOT)
    // (the shadows set up first: they change the parts' materials, and the shaders built must be the ones drawn)
    if (!BOOT.ready) { if (!BOOT.started) { if (v) setView(v); if (SHD.on && !SHD.done) shadowSetup(); BOOT.ride = !!(TNKm && w.room === 4); bootStart(); } return; }
    const c0 = performance.now();
    // (2026-12-05: a lower picture quality, chosen on a slow machine at the end of the last frame, takes effect here, before this
    // frame is drawn: resizing the canvas clears it, and done after a draw it left that frame blank)
    if (reSize) { reSize = false; sizeBuffer(); }
    const rdt = st.tPrev ? clamp((c0 - st.tPrev) / 1000, 0, 0.1) : 0; clock += rdt;
    const t = w.t, g = w.g, dt = lastT < 0 ? 0 : clamp(t - lastT, 0, 0.1); lastT = t;
    if (v) setView(v);
    if (SHD.on) shadowView();
    watch(w);
    // ---- flashers: a short bright burst, then a fade; each room's way up breathes while the ball is in that room ----
    for (let i = 0; i < FLASH.length; i++) {
      const f = FLASH[i], P = PFS[f.room];
      while (f.q.length && f.q[0] <= clock) { f.t0 = f.q.shift(); }
      const age = clock - f.t0, burst = REDUCED ? (age < 0.3 ? 0.6 : 0) : (age < 0 ? 0 : Math.exp(-age / 0.16) * (age < 0.04 ? age / 0.04 : 1));
      const here = f.way && w.room === f.room && (w.phase === 'play' || w.phase === 'ready' || w.phase === 'spin') && (f.room === 0 ? SIM.gateOpen(w) : f.room === 1 ? hatchOpenT(w) : f.room === 2 ? hallOpenT(w) : SIM.rocketOpen(w, f.room - 3));
      const breathe = here ? 0.22 + (REDUCED ? 0.1 : 0.12 * (1 - Math.cos(clock * Math.PI * 2 / 2.4))) : 0;
      const k = Math.max(burst, breathe);
      f.mat.emissiveIntensity = 0.25 + k * 7;
      P.pts.set([WX(f.x), WZ(f.y), 150, k * 1.6 * FX.lampK], f.slot * 4); P.cols.set([f.c.r, f.c.g, f.c.b], f.slot * 3);
    }
    // ---- the ball ----
    // (the capsule, 2026-12-02: won, the ball keeps going round the orbit's ring, round and round the Earth)
    const orbiting = CAPm && w.phase === 'won' && w.room === 5 && !FX.noOrbit;
    if (orbiting && CAPB.wonAt == null) CAPB.wonAt = clock; else if (!orbiting) CAPB.wonAt = null;
    const show = w.phase !== 'drain' && w.phase !== 'over' && (!(w.phase === 'won' && w.y < -100) || orbiting);
    ball.visible = ballBlob.visible = show && !FX.noBall; if (TNKB.frost) TNKB.frost.k.value = 0;
    if (show) {
      // (a ball on the tank's gantry rides at its height, and its shadow falls on the gantry; on the gym's pier, the same)
      let floorH = w.rail < 0 && w.fl === 1 ? deckOf(w.room) : 0;
      // (the engines' skirt, 2026-12-02: past the rim, in a lane's gap, the physics keeps the ball on floor 1 until ENG.dropY;
      // it is drawn falling off the lip from where its centre passes the rim, and its shadow is on the floor)
      if (ENGm && w.room === 3 && w.rail < 0 && w.fl === 1) floorH = ENGB.deckH(w.x, w.y);
      let h = floorH + R;
      if (w.rail >= 0) h = (w.z || 0) + R;
      if (TNKm && w.rail >= 0 && w.rail === SIM.SPILLW.id && TNKB.deckClear) h = Math.max(h, TNKB.deckClear(w.x, w.y));      // (over the deck's edge: TNKB.deckClear)
      else if (TNKm && w.room === 4 && w.rail < 0 && w.hold < 0) { if (!RIDE4) RIDE4 = rideField4(); h += RIDE4.lift(w.x, w.y, w.fl === 1); }      // (over what lies low on its floor: rideField4)
      else if (TNKm && w.room === 4 && w.rail >= 0 && (w.z || 0) < 2.2) { if (!RIDE4) RIDE4 = rideField4(); h = Math.max(h, R + RIDE4.lift(w.x, w.y, false)); }      // (a ride's foot on the floor: the feed line's lip)
      else if (w.rail < 0 && w.hold >= 0) h = floorH + R - (CAPm && (w.hold === SIM.CLIP || w.hold === SIM.VENT5) ? 0 : Math.min(1, w.holdT / 0.12) * 10);      // (the checklist's clip holds it on the deck; the vent's wire starts at the deck)
      // (the hall as a building: the centrifuge's cup rides high over the floor; the ball in it, and thrown from it)
      if (HPm && (w.phase === 'spin' || w.phase === 'thrown')) h = CFH.ball;
      // (trio-div: caught from the floor cup, the kicker under it lifts it up into the centrifuge's cup as the cup passes over)
      // (trio-div: the docking port takes the ball under the floor to its kicker: it sinks out of sight in the hole)
      if (CAPm && SIM.DPORT >= 0 && w.rail < 0 && w.hold === SIM.DPORT) h = R - Math.min(1, (w.holdT || 0) / 0.3) * 34;
      if (CFHOLE && w.phase === 'spin' && (w.spinT || 0) < 0.25) { const k = clamp((w.spinT || 0) / 0.25, 0, 1); h = R - 10 + (CFH.ball - R + 10) * k * k * (3 - 2 * k); }
      // off the front of the gym's pier the physics drops it to the floor in a step: it is seen to fall (draw only)
      if (w.rail < 0 && w.hold < 0 && (w.room === 0 || (w.room === 2 && HPm) || (w.room === 3 && ENGm) || (w.room === 5 && CAPm && SIM.DOCKR && w.fromRail === SIM.DOCKR.id)) && ballFall.h != null && h < ballFall.h - 1 && Math.hypot(w.x - ballFall.x, w.y - ballFall.y) < 60 && !REDUCED) {
        ballFall.v += 1800 * dt; ballFall.h = Math.max(h, ballFall.h - ballFall.v * dt); h = ballFall.h;
      } else { ballFall.v = 0; ballFall.h = h; }
      ballFall.x = w.x; ballFall.y = w.y;
      // (pass 5: a free ball over the window's open dip rolls in it: drawn at its depth there (SIM.DIP.ball: the highest a ball
      // R round can sit on the dish, so its bottom is on the dish and never in it), its contact shadow on the dish under it.
      // CAPB.noDip: the harness's null test, a ball drawn as if the floor were flat)
      let dipF = 0, dipS = 0;
      if (CAPm && SIM.DIP && !CAPB.noDip && w.room === 5 && w.rail < 0 && w.hold < 0 && w.fl === 0) { const ly = w.y - SIM.ROOMS[5].y0, DP = SIM.DIP; dipF = DP.depth(w.x, ly);
        if (dipF > 0 || DP.ball(w.x, ly) > 0) { h -= DP.ball(w.x, ly); dipS = Math.hypot(DP.depth(w.x + 1, ly) - DP.depth(w.x - 1, ly), DP.depth(w.x, ly + 1) - DP.depth(w.x, ly - 1)) / 2; } }
      // (the fuel tanks, 2026-12-02: a ride under the floor, the drain line and the engines' line, is drawn with its height as the
      // ball's centre (TNKB.under), kept under the floor until the ball is in its hatch's well, where it rises; seen only through
      // the glass, never through the floor, and nothing of it is drawn over the floor: no shadow)
      let bx = w.x, by = w.y, under = false;
      // (MODEL B, the docking ramp: the physics takes the ball onto its path where it crosses the mouth; it is drawn carried in along
      // the line it came in on, eased onto the path by the end of the flare and held inside the walls (draw only: nothing touches a
      // riding ball))
      if (CAPm && SIM.DOCKR) { const r = SIM.DOCKR, on = w.rail === r.id;
        if (on && !CAPB.drIn) { const nx = r.t0[1], ny = -r.t0[0]; CAPB.drIn = { off: (CAPB.drLast ? (CAPB.drLast[0] - r.X[0]) * nx + (CAPB.drLast[1] - r.Y[0]) * ny : 0) }; }
        if (!on) CAPB.drIn = null;
        if (on && w.rs_ < r.skirtIn) { const sv = w.rs_, p = SIM.railPos(r, sv), q = SIM.railPos(r, Math.min(r.L, sv + 2)), tl = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = (q[1] - p[1]) / tl, ny = -(q[0] - p[0]) / tl;
          const room = Math.max(0, 17 + (SIM.CP.dramp.half - SIM.CP.dramp.nose - 17) * (1 - ss(0, r.skirtIn, sv)) - R - 0.5), o = clamp(CAPB.drIn.off * (1 - ss(0, r.skirtIn, sv)), -room, room); bx += nx * o; by += ny * o; }
        CAPB.drLast = [w.x, w.y]; }
      if (TNKm && w.rail >= 0 && (w.rail === SIM.DRAINL.id || w.rail === SIM.RAMP_E2.id)) {
        const r = SIM.RAILS[w.rail], ex = r.X[r.n - 1], ey = r.Y[r.n - 1], dH = Math.hypot(w.x - ex, w.y - ey);
        // (the drain line, option B: its height is the spiral well's channel floor (FP.wellH), the ball rolling on it)
        if (dH > 16) h = Math.min(w.rail === SIM.DRAINL.id ? (w.z || 0) + R : TNKB.under(w.z || 0), -16); else { h = -16 + (R + 16) * (1 - dH / 16); bx = ex; by = ey; }
        under = h < R - 1; ballFall.h = h;
      }
      // (the capsule, 2026-12-02: the feed line runs on under the cabin floor and up the staging hatch: drawn at its own heights
      // (CAPB.ballAt), under the floor until it rises in the hatch's well)
      if (CAPm && w.rail >= 0 && w.rail === SIM.RAMP_T.id && w.y < SIM.ROOMS[5].y0 + 1000 && w.rs_ >= (TNKB.feedRing || 0)) {
        const q = CAPB.ballAt(w.rs_); bx = q[0]; by = q[1]; h = q[2]; under = h < R - 1; ballFall.h = h;
      }
      // (since 2026-12-05 under the window's glass: off the kicker onto the well's floor and round the Earth, CAPB.wonBall)
      if (orbiting && CAPB.wonBall) { const q = CAPB.wonBall(REDUCED ? 3 : clock - CAPB.wonAt); bx = q[0]; by = q[1]; h = q[2]; ballFall.h = h; under = true; }
      ball.position.set(WX(bx), h, WZ(by));
      const blobH = ENGm && w.room === 3 && floorH > 0 && floorH < deckOf(3) ? 0 : floorH;
      const up = Math.max(0, h - R - blobH), sz = 30 + up * 0.35;
      ballBlob.position.set(WX(bx) + LX * up, blobH + 0.5, WZ(by) + LY * up); ballBlob.scale.set(sz, 1, sz * 1.08);
      // (the oxygen locker's chute runs under the floor: the ball is seen only sinking into the cup and coming up the hatch)
      if (ENGm && SIM.CHUTE_E && w.rail === SIM.CHUTE_E.id) { const r = SIM.CHUTE_E, near = Math.min(Math.hypot(w.x - r.X[0], w.y - r.Y[0]), Math.hypot(w.x - r.X[r.n - 1], w.y - r.Y[r.n - 1])); if (near > 12) ball.visible = ballBlob.visible = false; }
      // (the fuel tanks' tower door, 2026-12-04: set for the deck, the ball is seen going down into the hole under the gauge, and
      // seen again inside the door, in its tunnel. Since 2026-12-05 it drops down a shaft open all the way to the deck and nothing
      // stands in its way, so the parts round it hide it, as everywhere else (until then it was hidden by rule here: its top stood
      // up through the pit's floor). Its shadow is not drawn inside the tower: from under 92 until it is 7.5 inside the door)
      if (TNKm && w.rail === SIM.FEED_DOWN.id && w.x > 507.5 && (w.z || 0) < 92) ballBlob.visible = false;
      // (2026-12-04, the owner, "Yes, all rooms": a ball under a part is hidden, as on a real machine, in every room. There is no
      // ghost any more (a see-through copy of the ball drawn wherever something nearer hid it: from the Climb, where every
      // plastic stood over the ball; here it read as a picture of a ball sliding over the parts). A ball under an opaque part is
      // hidden; through clear glass, a clear tube or clear plastic it shows, as it is drawn before them; between a wire ramp's
      // wires it shows. Under the fuel tanks' ice the ice shows it, frosted (TNKB.frost, with the ice; the ice is only there).)
      if (TNKB.frost) { TNKB.frost.k.value = ball.visible && !under ? 1 : 0; TNKB.frost.ball.value.set([ball.position.x, ball.position.y, ball.position.z, R]); }
      ballBlob.material.opacity = clamp(0.8 - up * 0.006, 0.2, 0.8);
      // (SHADOWS: the ball casts its own; its painted blob is only the contact under it, on its floor)
      if (SHD.on && !SHD.dead) { if (up > 3) ballBlob.visible = false; else { ballBlob.position.set(WX(bx), blobH + 0.5, WZ(by)); ballBlob.scale.set(20, 1, 21); ballBlob.material.opacity = 0.75; } }
      if (dipF > 0) ballBlob.position.y = -dipF + 0.5 + dipS * 10;      // (pass 5: on the dip's floor)
      // (and a ball whose middle is under the floor it would shade casts nothing on it: the line from the tank runs on under the
      // hall's floor to its hatch over the right inlane, and with the ghost gone its shadow alone went on across the floor)
      if (under || h < blobH) ballBlob.visible = false;
      // (the capsule's orbit, 2026-12-05: down in its trough and under the window's glass the ball's contact is not the floor's)
      if (CAPm && w.rail >= 0 && w.rail === SIM.RAMP_O.id && (w.z || 0) < -0.5) ballBlob.visible = false;
    }
    // ---- flippers: the live ones a touch brighter ----
    for (let i = 0; i < flippers.length; i++) { const f = flippers[i]; f.g.rotation.y = -w.fa[i]; f.blob.rotation.y = -w.fa[i]; f.bodyMat.emissiveIntensity = w.fn[i] ? 0.08 : 0; }
    // ---- the gym's targets glow while they are the next shot (breathing with its chevrons): the plates while a plate is
    // the running mission's part, the pennants while a pennant is, the vault's pad while the vault is ----
    { const br = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6), part = gymPart(w);
      for (let i = 0; i < 6; i++) { const d = drops[i]; if (!d.faceMat) continue; d.faceMat.emissiveIntensity = (i < 3 ? part === 'plate' : part === 'pennant') && w.drops[i] ? (i < 3 ? 0.42 : 0.38) * br + 0.1 : d.base + 0.08; } }
    // ---- drop targets sink into the wall and come back out, 120 ms ----
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i], want = w.drops[i] ? 1 : 0;
      if (REDUCED) d.p = want; else if (d.p < want) d.p = Math.min(want, d.p + dt / 0.12); else if (d.p > want) d.p = Math.max(want, d.p - dt / 0.12);
      d.body.position.y = -(1 - d.p) * d.depth; d.body.visible = d.p > 0.001;
    }
    // ---- standups: a soft pulse when struck (a fade up and down, never a blink) ----
    // (a rocket drill's face: lit once done; the NEXT drill's breathes, its route's comet running to it)
    const faceBr = REDUCED ? 1 : 0.55 + 0.45 * Math.cos(clock * Math.PI * 2 * 0.8);
    for (let i = 0; i < stands.length; i++) { const S = stands[i], a = t - w.standT[i], k = a >= 0 && a < 0.5 ? Math.sin(Math.PI * a / 0.5) : 0, Q = S.check;
      const E = g.E, base = Q && g.drillR && g.drillR[Q.room - 3][Q.d] >= 0 ? 1.1 : Q && !SIM.rocketOpen(w, Q.room - 3) && rocketNext(w, Q.room - 3) === Q.d ? 0.3 + 0.6 * faceBr
        // the engines' gauges: lit once lit (AMBER); the skill shot's breathes while its window is open. A vent: lit while lit.
        : S.gauge >= 0 && E ? (E.gauges[S.gauge] ? 1.0 : (S.gauge === SIM.SKILL_GAUGE && t < E.skillUntil) || (g.drillR && g.drillR[0][2] < 0 && rocketNext(w, 0) === 2) ? 0.3 + 0.6 * faceBr : S.base)
        : S.vent >= 0 && E ? (SIM.ventLit(w, S.vent) ? 0.45 + 0.4 * faceBr : S.base) : S.base;
      let b2 = base;
      // (the fuel tanks': the lit bolt breathes red, those struck this round steady; the boil-off vent while it is the step)
      if (S.bolt != null && S.bolt >= 0 && g.F) b2 = w.phase === 'won' ? 0.1 : SIM.boltLit(w) === S.bolt ? 0.55 + 0.9 * faceBr : g.F.round[S.bolt] ? 0.5 : 0.1;
      if (S.vent4) { const st4 = SIM.misStep ? SIM.misStep(w, 4) : null; b2 = st4 && st4.part === 'vent' ? 0.3 + 0.6 * faceBr : S.base; }
      // (the fuel tanks' leak targets: the lit one (g.F.leak) lit, its light on the floor, breathing while Leak hunt wants it; the
      // two dark ones dim)
      if (S.leak != null && S.leak >= 0 && g.F) { const st4 = SIM.misStep ? SIM.misStep(w, 4) : null, lit = w.phase !== 'won' && g.F.leak === S.leak, want = lit && st4 && st4.part === 'leak';
        b2 = lit ? (want ? 0.6 + 0.5 * faceBr : 0.9) : 0.22; if (S.glow) S.glow.material.opacity = lit ? (want ? 0.18 + 0.2 * faceBr : 0.3) : 0; }
      // (the capsule's star trackers: each lit dimly from inside, the lit one bright and its light on the glass, the one a mission
      // wants breathing; dim once won)
      if (S.star != null && S.star >= 0) { const st5 = SIM.misStep ? SIM.misStep(w, 5) : null, lit = SIM.starLit(w) === S.star, want = st5 && w.phase !== 'won' && (st5.part === 'star' + S.star || (st5.part === 'starLit' && lit));
        b2 = w.phase === 'won' ? 0.2 : (lit ? 1.2 : 0.3) + (want ? 0.35 + 0.55 * faceBr : 0); S.glow.material.opacity = w.phase === 'won' ? 0 : (lit ? 0.4 : 0) + (want ? 0.2 * faceBr : 0); }
      S.faceMat.emissiveIntensity = (S.vault && gymPart(w) === 'vault' ? 0.3 + 0.8 * faceBr : b2) + (REDUCED ? 0 : k * S.gain); }
    // ---- dumbbells: their bodies lit, a 150 ms flash when hit, and their light on the paint ----
    const hallLights = [];          // the hall's lamps' light on its paint: its beacons, its screens, its shutter's lamps
    for (let i = 0; i < bumps.length; i++) {
      const b = bumps[i], fl = REDUCED ? 0 : Math.max(0, 1 - (t - w.bumpT[i]) / 0.15);
      if (b.isRing) { ringUpdate(b, i, w, t, fl, rdt); continue; }
      // a turbopump: it spins up while it pumps (no flash: it is not a bumper), its blades warm, a little light under it
      if (b.turbine) {
        const on = g.E && t < g.E.pumpUntil[b.k] ? 1 : 0;
        b.cur = REDUCED ? on : b.cur < on ? Math.min(on, b.cur + rdt / 0.25) : Math.max(on, b.cur - rdt / 0.8);
        if (!REDUCED) b.fan.rotation.y -= b.cur * 16 * rdt;
        b.bladeMat.emissiveIntensity = 0.55 * b.cur; b.glow.material.opacity = 0.32 * b.cur;
        const P = SIM.BUMPERS[i], PP = PFS[b.room]; PP.pts.set([WX(P[0]), WZ(P[1]), 70, b.cur * 0.7 * FX.lampK], b.slot * 4); PP.cols.set([1, 0.6, 0.35], b.slot * 3);
        continue;
      }
      if (b.tgauge != null) {
        // (the fuel tanks' gauge bumpers: the needle eased round to the gauge's pressure (K.GAUGE_N hits to the red; back to rest
        // when Pressurise is passed), the body lit and flashing when struck, breathing while Pressurise still wants this one)
        const F = g.F, N = SIM.K.GAUGE_N || 3, n4 = F && F.gauge ? Math.min(F.gauge[b.tgauge], N) : 0, vt = 0.1 + 0.8 * n4 / N, st4 = SIM.misStep ? SIM.misStep(w, 4) : null, M4 = g.M && g.M[4];
        const want = st4 && st4.part === 'gauge' && w.phase !== 'won' && !(M4 && M4.seen && M4.seen.includes(b.tgauge)) ? 0.3 + 0.4 * faceBr : 0, ds = Math.min(rdt, 0.05);
        if (REDUCED || !b.needle) { b.v = vt; b.vel = 0; } else { b.vel += ((vt - b.v) * 90 - b.vel * 11) * ds; b.v += b.vel * ds; }
        if (b.needle) { const an = Math.PI * 0.75 + Math.PI * 1.5 * b.v; b.needle.rotation.y = -an; b.nsh.rotation.y = -an; }
        if (b.bodyMat) { b.bodyMat.emissiveIntensity = 0.85 + want + fl * 2.2; b.glow.material.opacity = 0.32 + want * 0.3 + fl * 0.35; }
        continue;
      }
      if (b.bottle) {
        // (the fuel tanks' helium bottles: their bodies lit by the bottles' level (the L O X lanes raise it), a flash when struck;
        // Pressurise's bottles breathe while that is the step)
        const F = g.F, lv = F ? F.lvl / 4 : 0, st4 = SIM.misStep ? SIM.misStep(w, 4) : null, want = st4 && st4.part === 'bottle' ? 0.35 + 0.35 * faceBr : 0;
        b.bodyMat.emissiveIntensity = 0.55 + 0.9 * lv + want + fl * 2.4; b.capMat.emissiveIntensity = 0.04 + 0.12 * lv + fl * 0.5; b.glow.material.opacity = 0.16 + 0.22 * lv + want * 0.3 + fl * 0.4; b.skirtMat.emissiveIntensity = 0.45 + 0.5 * lv + fl * 1.4;
        continue;
      }
      if (b.thr) {
        // (the capsule's thrusters: the ring pulls down and the skirt lights as it fires; the nozzles puff amber, a third of a second)
        const pf = REDUCED ? 0 : Math.max(0, 1 - (t - w.bumpT[i]) / 0.35);
        b.skirtMat.emissiveIntensity = fl * 0.7; b.ring.position.y = 9 - fl * 2.5;
        for (const q of b.puffs) { q.visible = pf > 0.01; q.material.opacity = 0.6 * pf; q.scale.setScalar(0.7 + 0.6 * (1 - pf)); }
        continue;
      }
      if (b.scrub) {
        // (the capsule's scrubbers: their fans turn, a slow idle and a spin-up for a second when struck; lit amber, breathing while
        // Life support's scrubbers are the step, a flash when struck)
        const st5 = SIM.misStep ? SIM.misStep(w, 5) : null, want = st5 && st5.part === 'fan' && w.phase !== 'won' ? 0.3 + 0.35 * faceBr : 0, kick = Math.max(0, 1 - (t - w.bumpT[i]) / 1.2);
        if (!REDUCED) b.fan.rotation.y -= (1.2 + 14 * kick) * rdt;
        b.bodyMat.emissiveIntensity = 0.8 + want * 1.4 + fl * 2.4; b.capMat.emissiveIntensity = 0.05 + want * 0.4 + fl * 0.6; b.glow.material.opacity = 0.2 + want * 0.35 + fl * 0.4; b.skirtMat.emissiveIntensity = 0.35 + want + fl * 1.2;
        continue;
      }
      if (b.hallB) {
        // (the hall as a building: a beacon on the gallery; its dome and body lit, its light on the deck round it)
        const M2 = g.M && g.M[2], st2 = SIM.misStep ? SIM.misStep(w, 2) : null, tgt = st2 && st2.part === 'beacons' ? (b.beacon < M2.cnt ? 1 : 0.3) : 0.12;
        b.cur = REDUCED ? tgt : b.cur < tgt ? Math.min(tgt, b.cur + rdt / 0.1) : Math.max(tgt, b.cur - rdt / 0.25);
        b.bodyMat.emissiveIntensity = 0.18 + 1.1 * b.cur + fl * 2.2; b.capMat.emissiveIntensity = 0.1 + 1.25 * b.cur + fl * 0.9;
        b.coreMat.color.set('#FFE6B0').multiplyScalar(0.3 + 1.3 * b.cur + fl * 1.2); b.glow.material.opacity = 0.34 * b.cur + fl * 0.4; b.halo.material.opacity = 0.3 * b.cur + fl * 0.35;
        continue;
      }
      if (b.beacon >= 0) {
        // a hall beacon is the amber drill's lamp: dark until it is struck, then its lens and body lit and its light on the
        // floor; settled once the shutter is open (the flash when struck, as every bumper's)
        const M2 = g.M && g.M[2], st2 = SIM.misStep ? SIM.misStep(w, 2) : null, tgt = st2 && st2.part === 'beacons' ? (b.beacon < M2.cnt ? 1 : 0.3) : 0.12;
        b.cur = REDUCED ? tgt : b.cur < tgt ? Math.min(tgt, b.cur + rdt / 0.1) : Math.max(tgt, b.cur - rdt / 0.25);
        b.bodyMat.emissiveIntensity = 0.06 + 1.14 * b.cur + fl * 2.6; b.capMat.emissiveIntensity = 0.05 + 1.17 * b.cur + fl * 0.6; b.capMat.color.setScalar(0.3 + 0.7 * Math.min(1, b.cur * 2)); b.glow.material.opacity = 0.32 * b.cur + fl * 0.4; b.skirtMat.emissiveIntensity = 0.08 + 0.54 * b.cur + fl * 1.4;
        if (b.cur > 0.05) { const P = SIM.BUMPERS[i]; hallLights.push([P[0], P[1] - SIM.ROOMS[2].y0 + 4, 50, AMBER_C, b.cur * 0.8]); }
      } else { b.bodyMat.emissiveIntensity = 1.2 + fl * 2.6; b.capMat.emissiveIntensity = 0.62 + fl * 0.6; b.glow.material.opacity = 0.3 + fl * 0.4; b.skirtMat.emissiveIntensity = 0.6 + fl * 1.4; }
      const P = SIM.BUMPERS[i], PP = PFS[b.room]; PP.pts.set([WX(P[0]), WZ(P[1]), 80, fl * 1.1 * FX.lampK], b.slot * 4); PP.cols.set([1, 0.69, 0.44], b.slot * 3);
    }
    // ---- the tank's hoist: its chain runs while it carries the ball (or the feed does); the hall's spinner turns ----
    if (hoist.place && w.rail === SIM.HOIST.id && !REDUCED) { hoist.s += SIM.K.HOIST_V * rdt; hoist.place(hoist.s); }
    TANKB.update(w, t, rdt); GYMB.update(w, t, rdt); HALLB.update(w, t, rdt); ENGB.update(w, t, rdt); TNKB.update(w, t, rdt); CAPB.update(w, t, rdt);
    // ---- the gym's climbing ramp: past the loop its chain carries the ball up into the tank, and its links run ----
    if (gymLift.place && w.rail === RG.id && w.rs_ >= gymLift.s0 && !REDUCED) { gymLift.s += SIM.K.CLIMB_LIFT * rdt; gymLift.place(gymLift.s); }
    if (hoist.spin) {
      const sp = hoist.spin;
      if (w.spinT != null && w.spinT !== sp.t0) { sp.t0 = w.spinT; sp.base = sp.ang; sp.n = w.spinN || 1; }
      const u = clamp((t - sp.t0) / (0.35 + 0.12 * sp.n), 0, 1);
      sp.ang = REDUCED ? 0 : (sp.base || 0) + Math.PI * 2 * sp.n * (1 - (1 - u) * (1 - u));
      sp.piv.rotation.x = sp.ang; sp.flagMat.emissiveIntensity = u < 1 && !REDUCED ? 0.25 * (1 - u) : 0;
    }
    // ---- slingshots: the face flashes when it fires, and the plastic over it ----
    for (let i = 0; i < SIM.SLINGS.length; i++) { const a = t - w.slingT[i], k = REDUCED ? 0 : (a >= 0 && a < 0.35 ? Math.sin(Math.PI * a / 0.35) : 0); if (slingFaces[i]) slingFaces[i].material.emissiveIntensity = k * 0.45; if (i < 2 && plasticMats[i]) plasticMats[i].emissiveIntensity = 0.42 + k * 0.6; }
    // (the kicker's snap: the band's face bows out and back, THE KICKER'S SNAP; only the rings on the face move)
    for (let i = 0; i < SNAP.length; i++) { const Q = SNAP[i], d = REDUCED ? 0 : snapAt(t - w.slingT[i]); if (d === Q.last) continue; Q.last = d;
      const P = Q.pos.array, Rr = Q.rest; for (let r = 0; r < Q.wt.length; r++) { if (!Q.wt[r]) continue; const k = Q.wt[r] * d; for (let v = Q.v0 + r * Q.ring, e = v + Q.ring; v < e; v++) { P[v * 3] = Rr[v * 3] + Q.dx * k; P[v * 3 + 2] = Rr[v * 3 + 2] + Q.dz * k; } }
      Q.pos.needsUpdate = true; }
    // ---- the rocket's centre posts rise when earned (0.15 s) and sink once they have saved a ball ----
    for (const Pt of posts) { const want = g.post && w.room === Pt.p.room ? 1 : 0; Pt.u = REDUCED ? want : Pt.u < want ? Math.min(want, Pt.u + rdt / 0.15) : Math.max(want, Pt.u - rdt / 0.15); Pt.body.position.y = -26 * (1 - Pt.u); Pt.body.visible = Pt.u > 0.01; }
    // ---- the treadmill runs ----
    for (const b of belts) b.tex.offset.x = (b.tex.offset.x - b.B.v * dt / 48) % 1;
    // ---- gates swing as the ball pushes through ----
    // (2026-12-05, every flap, a ball never passes through a solid part: each flap stands where it clears the drawn ball, flapClear)
    // (pass 7, 2026-12-06: the docking chute's end flap (gt.out, the ride it closes) swings when the ball goes out under it. The
    // ride lets the ball go just past the gate's line, so the game's gate clock (w.gateT, set when a ball crosses a gate) never ran
    // for it, and the flap only stood out of the drawn ball's way: a fast ball passes it between two frames, and on a phone it
    // blinked up for one frame or not at all (tools flapangle7.mjs). Now the ball reaching it on the ride's last R + 2 (or let out
    // there between two frames) is its push: every gate's swing, on the world's clock; still never into the ball (flapClear))
    for (const gt of gates) { let age = t - w.gateT[SIM.GATES.indexOf(gt.G)];
      if (gt.out) { const r = gt.out, s = w.rail === r.id ? w.rs_ : -1, near = s > r.L - R - 2 || (s < 0 && gt.s > r.L - 40);
        if (near && !gt.near) gt.outT = t; gt.near = near; gt.s = s; if (gt.outT != null && t >= gt.outT && (age < 0 || t - gt.outT < age)) age = t - gt.outT; }
      const a0 = REDUCED || age < 0 ? 0 : 1.15 * (age < 0.06 ? age / 0.06 : Math.exp(-(age - 0.06) / 0.22));
      gt.swing.rotation.x = -flapClear(gt, a0, false, dt); }
    // (the neck's flap swings both ways: up the ramp ahead of a ball going up, down it ahead of one rolling back; on the world's
    // clock, as the others, so it stands still while the game is paused)
    { const G = neckGate, on = w.rail === RG.id ? w.rs_ - G.s : 999, want = Math.abs(on) < 20 ? Math.sign(w.rv || 1) * 1.2 : 0;
      G.a += (want - G.a) * (1 - Math.exp(-dt * (want ? 30 : 5))); G.swing.rotation.x = -flapClear(G, REDUCED ? 0 : -G.a, true, dt); }
    // ---- the gym's gate: its lamps light as each mission's light arrives (the first and second passed, the Fitness test;
    // 2026-12-01, they were its three drills'); the way earned rolls the shutter up (GATE_DROP), the ramp lights up ----
    const gateLights = [];
    {
      const K2 = SIM.K, TR = K2.DRILL_TRAVEL, open = SIM.gateOpen(w), dG = GPm ? misDone(w, 0) : g.drill, M0 = misOf(w, 0);
      let drop = !K2.DOOR ? 1 : g.gateAt >= 0 ? clamp(1 - (g.gateAt - t) / K2.GATE_DROP, 0, 1) : 0;
      if (REDUCED && g.gateAt >= 0 && t >= g.gateAt - K2.GATE_DROP) drop = 1;
      const e = drop * drop * (3 - 2 * drop), cut = GATE_S0 - 20 + (GATE_S1 + 30 - GATE_S0) * e;
      GATE.setCut(cut); GATE.body.visible = drop < 1; GATE.shadow.material.opacity = 0.7 * (1 - e);
      neckGate.swing.parent.visible = drop >= 1;
      // the UP sign on the ramp: dark under the shutter while it stands, lit once the ramp is open
      if (signMats[0]) { signMats[0].emissiveIntensity = open ? 0.9 : 0.04; signMats[0].color.setScalar(open ? 1 : 0.3); }
      for (const L of GATE.lamps) {
        const at = dG[L.d], on = at >= 0 && t - at >= (REDUCED ? 0 : TR) ? 1 : 0;
        L.cur = REDUCED ? on : L.cur < on ? Math.min(on, L.cur + dt / 0.08) : Math.max(on, L.cur - dt / 0.2);      // on the world's clock: the light lands when the world says
        // lit: its full colour (every channel under the bloom threshold, so no bloom smears over the icon), and the halo
        L.mat.color.copy(L.col).multiplyScalar(L.dim + (1.3 - L.dim) * L.cur); L.glow.material.opacity = 0.95 * L.cur;
        if (L.cur > 0.05 && L.sv > cut) gateLights.push([Math.round(L.wx), Math.round(L.wy - SIM.ROOMS[0].y0), 48, L.col, L.cur * 0.8]);
      }
      // the comets: from the mission's lamp on the board (the drill's own lamps, before the missions) to its lamp on the
      // shutter, over DRILL_TRAVEL, on a gentle arc, a short tail behind
      for (let d = 0; d < 3; d++) {
        const at = dG[d], u = (t - at) / TR, live = at >= 0 && u >= 0 && u <= 1 && !REDUCED, L = GATE.lamps.find((q) => q.d === d);
        const src = GPm ? (() => { const k = d === 2 ? 3 : M0 ? M0.passed.findIndex((v, j) => j < 3 && v === at) : -1, B = INS.G.board && INS.G.board.B[Math.max(0, k)]; return B ? [B.lamp.x, B.lamp.y] : [300, 2836]; })() : DRILL_SRC[d];
        GATE.comets[d].forEach((m, k) => {
          const uk = u - k * 0.06; m.visible = live && uk >= 0;
          if (!m.visible) return;
          const [x0, y0] = src, x1 = L.wx, y1 = L.wy, mx = (x0 + x1) / 2, my = (y0 + y1) / 2 - 70 - 0.15 * Math.abs(x1 - x0), q = uk * uk * (3 - 2 * uk) * 0.5 + uk * 0.5;
          const x = (1 - q) * (1 - q) * x0 + 2 * (1 - q) * q * mx + q * q * x1, y = (1 - q) * (1 - q) * y0 + 2 * (1 - q) * q * my + q * q * y1;
          const sz = [30, 22, 16, 11][k]; m.position.set(WX(x), 60 - k, WZ(y)); m.scale.set(sz, 1, sz);
          m.material.color.set(GATE_COL[d]).multiplyScalar([1.6, 1.1, 0.8, 0.5][k]); m.material.opacity = 1;
        });
      }
      // the ramp: its chevrons dark glass while the gate stands, a white chase up the bridge once it is open; its lit edges dim with it
      if (RAMPLAMPS.chev) {
        const n = RAMPLAMPS.s.length, head = REDUCED ? -1 : (clock * 2.2) % 1 * (n + 3);
        for (let k = 0; k < n; k++) {
          const v = open ? (head < 0 ? 1 : 0.45 + 0.55 * Math.max(0, 1 - Math.abs(((k - head) % (n + 3) + n + 3) % (n + 3) - 1.5) / 2.5)) : 0;
          ladC.set(DRILL.white).multiplyScalar(open ? 0.35 + 1.9 * v : 0.06); RAMPLAMPS.chev.setColorAt(k, ladC);
        }
        RAMPLAMPS.chev.instanceColor.needsUpdate = true;
        if (RAMPLAMPS.edge) RAMPLAMPS.edge.color.set('#DCEBFF').multiplyScalar(open ? 1.35 : 0.42);
      }
    }
    // ---- the tank's hatch: its lamps light as each drill's light arrives; the third slides the plate into the cabinet's
    // side (GATE_DROP); a bang on the shut hatch lights its lip for a moment (a fade, never a blink) ----
    const hatchLights = [];
    {
      const K2 = SIM.K, TR = K2.DRILL_TRAVEL, H = TANK_HATCH, dT = misDone(w, 1), hAt = g.hatchAt == null ? -1 : g.hatchAt, open = hatchOpenT(w);
      let drop = K2.HATCH === false ? 1 : hAt >= 0 ? clamp(1 - (hAt - t) / K2.GATE_DROP, 0, 1) : 0;
      if (open) drop = 1;
      if (REDUCED && hAt >= 0 && t >= hAt - K2.GATE_DROP) drop = 1;
      const e = drop * drop * (3 - 2 * drop), sx = e * H.slide;
      H.body.position.x = sx; H.body.visible = drop < 1;
      H.shadow.position.x = H.sx + sx; H.shadow.material.opacity = 0.6 * (1 - e); H.shadow.visible = drop < 1;
      for (const L of H.lamps) {
        const at = dT[L.d], on = at >= 0 && t - at >= (REDUCED ? 0 : TR) ? 1 : 0;
        L.cur = REDUCED ? on : L.cur < on ? Math.min(on, L.cur + dt / 0.08) : Math.max(on, L.cur - dt / 0.2);      // on the world's clock
        L.mat.color.copy(L.col).multiplyScalar(L.dim + (1.3 - L.dim) * L.cur); L.glow.material.opacity = 0.95 * L.cur;
        if (L.cur > 0.05 && drop < 1 && L.wx + sx < SIM.ROOMS[1].xr) hatchLights.push([Math.round(L.wx + sx), Math.round(L.wy - SIM.ROOMS[1].y0), 48, L.col, L.cur * 0.8]);
      }
      // the comets: from the drill's lamps in the room to its lamp on the hatch, over DRILL_TRAVEL, on a gentle arc
      for (let d = 0; d < 3; d++) {
        const at = dT[d], u = (t - at) / TR, live = at >= 0 && u >= 0 && u <= 1 && !REDUCED, L = H.lamps[d];
        H.comets[d].forEach((m, k) => {
          const uk = u - k * 0.06; m.visible = live && uk >= 0;
          if (!m.visible) return;
          const [x0, y0] = DRILL_SRC_T[d], x1 = L.wx, y1 = L.wy, mx = (x0 + x1) / 2 - 40, my = (y0 + y1) / 2 - 60, q = uk * uk * (3 - 2 * uk) * 0.5 + uk * 0.5;
          const x = (1 - q) * (1 - q) * x0 + 2 * (1 - q) * q * mx + q * q * x1, y = (1 - q) * (1 - q) * y0 + 2 * (1 - q) * q * my + q * q * y1;
          const sz = [30, 22, 16, 11][k]; m.position.set(WX(x), 60 - k, WZ(y)); m.scale.set(sz, 1, sz);
          m.material.color.set(TANK_COL[d]).multiplyScalar([1.6, 1.1, 0.8, 0.5][k]); m.material.opacity = 1;
        });
      }
      // the bang: a thin cool light along the lip and a little of it on the paint, fading in a fifth of a second
      const age = t - (w.doorT == null ? -9 : w.doorT), struck = !open && w.room === 1 && age >= 0;
      const bang = !struck ? 0 : REDUCED ? (age < 0.3 ? 0.5 : 0) : age < 0.6 ? Math.exp(-age / 0.12) * Math.min(1, age / 0.03) : 0;
      H.lipMat.opacity = 0.85 * bang;
      PFS[1].pts.set([WX(H.mid[0]), WZ(H.mid[1]), 70, bang * 0.45 * FX.lampK], H.slot * 4); PFS[1].cols.set([0.86, 0.92, 1], H.slot * 3);
    }
    // ---- the hall's shutter: its lamps light as each drill's light arrives; the third rolls it up the ramp into its housing
    // (GATE_DROP); the ramp's chevrons, its lit edges and its RIDE sign then light, as the gym's do ----
    {
      const K2 = SIM.K, TR = K2.DRILL_TRAVEL, HG = HALL_GATE, dH = misDone(w, 2), hAt = g.gateHAt == null ? -1 : g.gateHAt, open = hallOpenT(w), y0 = SIM.ROOMS[2].y0;
      let drop = K2.HALL_DOOR === false ? 1 : hAt >= 0 ? clamp(1 - (hAt - t) / K2.GATE_DROP, 0, 1) : 0;
      if (open) drop = 1;
      if (REDUCED && hAt >= 0 && t >= hAt - K2.GATE_DROP) drop = 1;
      const e = drop * drop * (3 - 2 * drop), cut = HG_S0 - 20 + (HG_S1 + 30 - HG_S0) * e;
      HG.setCut(cut); HG.body.visible = drop < 1; HG.shadow.material.opacity = 0.7 * (1 - e); HG.shadow.visible = drop < 1; HG.rolled = e;
      if (signMats[1]) { signMats[1].emissiveIntensity = open ? 0.9 : 0.04; signMats[1].color.setScalar(open ? 1 : 0.3); }
      // (the missions: which mission on the board lit each lamp; a medal takes that mission's grade colour)
      const MB = HALL_MIS ? misOf(w, 2) : null, boardK = (d) => (d === 2 ? 3 : MB ? MB.passed.findIndex((v, j) => j < 3 && v === dH[d]) : -1);
      for (const L of HG.lamps) {
        const at = dH[L.d], on = at >= 0 && t - at >= (REDUCED ? 0 : TR) ? 1 : 0;
        if (HALL_MIS && L.d < 2) { const k = at >= 0 ? boardK(L.d) : -1, hex = k >= 0 ? HALL_GRADE[SIM.MISSIONS[2][k].grade - 1] : HALL_LAMP_COL[L.d];
          if (hex !== L.hex) { L.hex = hex; L.col.set(hex); L.dim = 0.165 / (0.2126 * L.col.r + 0.7152 * L.col.g + 0.0722 * L.col.b); L.glow.material.color.set(hex); } }
        L.cur = REDUCED ? on : L.cur < on ? Math.min(on, L.cur + dt / 0.08) : Math.max(on, L.cur - dt / 0.2);      // on the world's clock
        L.mat.color.copy(L.col).multiplyScalar(L.dim + (1.3 - L.dim) * L.cur); L.glow.material.opacity = 0.95 * L.cur;
        if (L.cur > 0.05 && L.sv > cut) hallLights.push([Math.round(L.wx), Math.round(L.wy - y0), 48, L.col, L.cur * 0.8]);
      }
      // the comets: from the drill's own lamps in the room to its lamp on the shutter, over DRILL_TRAVEL, on a gentle arc
      for (let d = 0; d < 3; d++) {
        const at = dH[d], u = (t - at) / TR, live = at >= 0 && u >= 0 && u <= 1 && !REDUCED, L = HG.lamps.find((q) => q.d === d);
        HG.comets[d].forEach((m, k) => {
          const uk = u - k * 0.06; m.visible = live && uk >= 0;
          if (!m.visible) return;
          const src = HALL_MIS ? (() => { const B = INSS[2].G.board && INSS[2].G.board.B[Math.max(0, boardK(d))]; return B ? [B.lamp.x, B.lamp.y] : DRILL_SRC_H[d]; })() : DRILL_SRC_H[d];
          const [x0, y0s] = src, x1 = L.wx, y1 = L.wy, mx = (x0 + x1) / 2, my = (y0s + y1) / 2 - 50 - 0.1 * Math.abs(x1 - x0), q = uk * uk * (3 - 2 * uk) * 0.5 + uk * 0.5;
          const x = (1 - q) * (1 - q) * x0 + 2 * (1 - q) * q * mx + q * q * x1, y = (1 - q) * (1 - q) * y0s + 2 * (1 - q) * q * my + q * q * y1;
          const sz = [30, 22, 16, 11][k]; m.position.set(WX(x), 60 - k, WZ(y)); m.scale.set(sz, 1, sz);
          m.material.color.copy(HALL_MIS ? L.col : new Color(HALL_COL[d])).multiplyScalar([1.6, 1.1, 0.8, 0.5][k]); m.material.opacity = 1;
        });
      }
      // the ramp: its chevrons dark glass while the shutter stands, a white chase up the bridge once it is open; its lit edges dim with it
      if (HALLRAMP.chev) {
        const n = HALLRAMP.s.length, head = REDUCED ? -1 : (clock * 2.2) % 1 * (n + 3);
        for (let k = 0; k < n; k++) {
          const v = open ? (head < 0 ? 1 : 0.45 + 0.55 * Math.max(0, 1 - Math.abs(((k - head) % (n + 3) + n + 3) % (n + 3) - 1.5) / 2.5)) : 0;
          ladC.set(DRILL.white).multiplyScalar(open ? 0.35 + 1.9 * v : 0.06); HALLRAMP.chev.setColorAt(k, ladC);
        }
        HALLRAMP.chev.instanceColor.needsUpdate = true;
        if (HALLRAMP.edge) HALLRAMP.edge.color.set('#DCEBFF').multiplyScalar(open ? 1.35 : 0.42);
      }
      // the drills' lamps in the room: a console screen's glass lights blue once it is lit, a beacon's lens amber (in the
      // bumpers' loop, below); once the shutter is open they stay lit but settle, as the gym's and the tank's do
      // (the missions, 2026-11-30: the screens are dim glass; Power failure's red screen breathes red, the next shot)
      const M2 = g.M && g.M[2], redOn = M2 && M2.run === 2 && M2.step === 0, brr = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6);
      for (let i = 0; i < stands.length; i++) {
        const S = stands[i]; if (S.screen == null || S.screen < 0) continue;
        const isRed = redOn && S.screen === M2.red, tgt = isRed ? brr : 0.12;
        S.cur = REDUCED ? tgt : S.cur < tgt ? Math.min(tgt, S.cur + rdt / 0.1) : Math.max(tgt, S.cur - rdt / 0.25);
        const a = t - w.standT[i], pulse = REDUCED ? 0 : a >= 0 && a < 0.5 ? Math.sin(Math.PI * a / 0.5) : 0;
        if (S.console) {
          // (the hall as a building: a console's radar, green and dim, the red one breathing red; its lamp bar the same)
          const col = isRed ? RED_SCREEN : SCR_GREEN;
          S.faceMat.emissive.copy(col); S.faceMat.emissiveIntensity = 0.3 + 1.1 * S.cur + pulse * S.gain; S.faceMat.color.copy(col).multiplyScalar(0.22);
          S.barMat.color.copy(isRed ? RED_SCREEN : AMBER_C).multiplyScalar(0.35 + 0.9 * S.cur + 0.6 * pulse);
          S.glow.material.color.copy(col); S.glow.material.opacity = 0.32 * S.cur + 0.25 * pulse;
          if (S.cur > 0.05) hallLights.push([S.x, S.y - y0 + 26, 50, col, S.cur * 0.7]);
          continue;
        }
        S.faceMat.emissiveIntensity = 0.05 + 1.3 * S.cur + pulse * S.gain; S.faceMat.opacity = 0.3 + 0.3 * S.cur; S.faceMat.color.copy(isRed ? RED_SCREEN : BLUE_C).multiplyScalar(0.35 + 0.65 * Math.min(1, S.cur * 2));
        S.glow.material.opacity = 0.3 * S.cur;
        if (S.cur > 0.05) hallLights.push([S.x, S.y - y0 + 6, 40, isRed ? RED_SCREEN : BLUE_C, S.cur * 0.6]);
      }
    }
    // ---- the tank's targets glow while their drill is to do (breathing with its lamps), as the gym's do ----
    { const st1 = SIM.misStep ? SIM.misStep(w, 1) : null, br = REDUCED ? 1 : 0.72 + 0.28 * Math.cos(clock * Math.PI * 2 * 0.6);
      const S = stands[1]; if (S && S.faceMat && st1 && st1.part === 'suit' && w.phase !== 'won') S.faceMat.emissiveIntensity = Math.max(S.faceMat.emissiveIntensity, 0.12 + 0.3 * br); }
    // ---- the kickbacks fire ----
    for (let i = 0; i < kickers.length; i++) { const a = t - w.kickT[i], k = a >= 0 && a < 0.2 ? Math.sin(Math.PI * a / 0.2) : 0; kickers[i].g.position.z = WZ(kickers[i].Q.y + 30) - (REDUCED ? 0 : k * 16); }
    // ---- canisters: lit, or refilling (the band fills over the dark time) ----
    for (const c of cans) {
      if (!c.bandMat) continue;      // (the scoops, the tank's basket and its capsule hatch have no canister to light)
      const since = t - w.canT[c.s.i], lit = since >= SIM.K.CAN_DARK, f = lit ? 1 : clamp(since / SIM.K.CAN_DARK, 0, 1);
      const target = lit ? 1 : 0.12;
      c.lit = c.lit < 0 ? target : c.lit + clamp(target - c.lit, -rdt / 0.6, rdt / 0.6);
      c.bandMat.emissiveIntensity = 0.15 + c.lit * 1.1; c.bandMat.color.setScalar(0.5 + 0.5 * f);
      c.glow.material.opacity = c.lit * 0.38;
    }
    // ---- water and bubbles ----
    waterMat.uniforms.uT.value = REDUCED ? 0 : clock;
    for (let i = 0; i < NB; i++) {
      const b = BUB[i];
      let x0, x1, y0, y1, on;
      if (b.col < 2) { const V = SIM.VENTS[b.col]; if (SIM.TANK) { x0 = V.cx - 9; x1 = V.cx + 9; y0 = V.y1 - 6; y1 = T1(150); } else { x0 = V.x0 + 10; x1 = V.x1 - 10; y0 = Math.min(V.y1, 1950); y1 = SIM.WATER.y0 + 4; } on = SIM.ventOn(w, b.col); }
      else { x0 = 0; x1 = 0; y0 = 0; y1 = 0; on = true; }
      const speed = (on ? 0.32 : 0.07) * b.sp;
      b.u = (b.u + speed * rdt * (REDUCED ? 0.3 : 1)) % 1;
      let px, py, ph;
      if (b.col < 2) { px = x0 + (x1 - x0) * (b.x + 0.06 * Math.sin(clock * 1.3 + i)); py = y0 + (y1 - y0) * b.u; ph = R; }
      else { const r = SIM.RAMP_P, p = SIM.railPos(r, r.L * b.u); px = p[0] + (b.x - 0.5) * 22; py = p[1]; ph = p[2] + R + (Math.sin(i) * 8); }
      const sz = b.col === 2 && HPm ? 0 : b.sz * (b.col < 2 ? (on ? 1 : 0.6) : 0.8);      // (the tank's line's bubbles went with its corkscrew, 2026-12-01)
      bm.compose(bpv.set(WX(px), ph, WZ(py)), bq.identity(), bs.set(sz, sz, sz)); bubbles.setMatrixAt(i, bm);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    // ---- the centrifuge: its arm, the lamps round it, the gauge ----
    arm.rotation.y = w.cfA;
    const spinning = w.phase === 'spin' || w.phase === 'thrown' || w.phase === 'won';
    beat = clamp(beat + (spinning ? rdt / 0.6 : -rdt / 1.2), 0, 1);
    const near = Math.max(0, 1 - Math.abs(SIM.wrapA(w.cfA - CF.loadAng)) / (SIM.K.CF_WIN * Math.PI / 180 * 2.5));
    cfLamps.material.opacity = 0.18 + 0.12 * near + 0.5 * beat;
    // (trio-div, the hall's model: THE MISSION RING round the centrifuge, the study's ring in an open centre. Its sixteen lamps
    // four to a mission, clockwise from the top left: Centrifuge, Docking, Power failure, Re-entry. A passed mission's four
    // steady in its grade's colour (the board's), the one running breathing in it, the rest the arm's amber)
    if (CFHOLE) { const MR = misOf(w, 2), brr = REDUCED ? 1 : 0.6 + 0.4 * Math.cos(clock * Math.PI * 2 * 0.7);
      if (MR) for (let i = 0; i < 16; i++) { const k = [2, 2, 2, 2, 3, 3, 3, 3, 0, 0, 0, 0, 1, 1, 1, 1][i], Mk = SIM.MISSIONS[2][k], pass = MR.passed[k] >= 0, run = !MR.menu && MR.run === k;
        ladC.set(pass || run ? HALL_GRADE[Mk.grade - 1] : '#FFB84A').multiplyScalar(pass ? 1.6 : run ? 0.6 + 1.2 * brr : 1); cfLamps.setColorAt(i, ladC); }
      cfLamps.instanceColor.needsUpdate = true; }
    gauge.rotation.y = -(2.4 - 2.6 * clamp((w.cfW || 0) / (2 * Math.PI * SIM.K.CF_TURNS), 0, 1));
    // ---- the plunger pulls back ----
    plunger.position.z = w.pull * 26;
    // ---- the height ladder: lit to the best height reached; the gold lamp at the top is the goal ----
    {
      const best = SIM.heightM(g.minY), won = (w.phase === 'won' || w.phase === 'thrown') && g.stage === SIM.STAGES.length - 1;
      let dirty = false;
      for (let m = 0; m < LAD.length; m++) {
        const L = LAD[m], tgt = L.top ? (won ? 1 : 0.5) : L.rank ? (m + 1 <= best + 1e-6 ? 1 : 0.5) : (m + 1 <= best + 1e-6 ? 1 : 0);
        L.cur = L.cur < 0 || REDUCED ? tgt : L.cur + clamp(tgt - L.cur, -rdt / 0.5, rdt / 0.25);
        const q = Math.round(L.cur * 40);
        if (q === L.done) continue; L.done = q; dirty = true;
        ladC.copy(L.off).lerp(L.col.clone().multiplyScalar(2.2), L.cur); ladOn.setColorAt(m, ladC);
        ladC.copy(L.col).multiplyScalar(0.55 * L.cur); ladGlow.setColorAt(m, ladC);
      }
      if (dirty) { ladOn.instanceColor.needsUpdate = true; ladGlow.instanceColor.needsUpdate = true; }
    }
    // ---- the rocket's gates: each lamp lights as its drill's light arrives (DRILL_TRAVEL); the third sinks the block
    // into the floor over GATE_DROP (on the pad, as the rocket lifts off) ----
    const rocketLights = SIM.ROOMS.map(() => []);
    for (const RG of ROCKET_GATES) {
      if (RG.none) continue;
      if (RG.go) {
        // (the capsule's GO gate: its lamps lit one per mission passed, two at most; the exam or the second pass lights the third
        // and drops it (GATE_DROP); after the orbit, steady)
        const K2 = SIM.K, at = g.gateRAt ? g.gateRAt[2] : -1, open = SIM.rocketOpen(w, 2), M5 = g.M ? g.M[5] : null, P = M5 ? M5.passed : [-1, -1, -1, -1];
        let drop = open ? 1 : at >= 0 ? clamp(1 - (at - t) / K2.GATE_DROP, 0, 1) : 0;
        if (REDUCED && at >= 0 && t >= at - K2.GATE_DROP) drop = 1;
        const e = drop * drop * (3 - 2 * drop), n = at >= 0 || open || w.phase === 'won' ? 3 : Math.min(2, P.filter((v) => v >= 0).length);
        RG.body.position.y = -34 * e; RG.body.visible = drop < 1; RG.shadow.material.opacity = 0.7 * (1 - e); RG.shadow.visible = drop < 1;
        for (const L of RG.lamps) { const on = L.j < n ? 1 : 0; L.cur = REDUCED ? on : L.cur < on ? Math.min(on, L.cur + rdt / 0.08) : Math.max(on, L.cur - rdt / 0.2);
          L.mat.emissiveIntensity = 0.06 + 1.5 * L.cur; L.glow.material.opacity = 0.7 * L.cur * (1 - e);
          if (L.cur > 0.05 && drop < 1) rocketLights[RG.room].push([Math.round(L.wx), Math.round(L.wy - SIM.ROOMS[RG.room].y0), 40, L.col, L.cur * 0.6]); }
        continue;
      }
      const K2 = SIM.K, dR = g.drillR ? g.drillR[RG.k] : [-1, -1, -1], at = g.gateRAt ? g.gateRAt[RG.k] : -1, open = SIM.rocketOpen(w, RG.k);
      let drop = K2.ROCKET_DOOR === false || open ? 1 : at >= 0 ? clamp(1 - (at - t) / K2.GATE_DROP, 0, 1) : 0;
      if (REDUCED && at >= 0 && t >= at - K2.GATE_DROP) drop = 1;
      const e = drop * drop * (3 - 2 * drop);
      RG.body.position.y = -34 * e; RG.body.visible = drop < 1; RG.shadow.material.opacity = 0.7 * (1 - e); RG.shadow.visible = drop < 1;
      for (const L of RG.lamps) {
        const on = dR[L.d] >= 0 && t - dR[L.d] >= (REDUCED ? 0 : K2.DRILL_TRAVEL) ? 1 : 0;
        L.cur = REDUCED ? on : L.cur < on ? Math.min(on, L.cur + rdt / 0.08) : Math.max(on, L.cur - rdt / 0.2);
        L.mat.color.copy(L.col).multiplyScalar(L.dim + (1.3 - L.dim) * L.cur); L.glow.material.opacity = 0.95 * L.cur * (1 - e);
        if (L.cur > 0.05 && drop < 1) rocketLights[RG.room].push([Math.round(L.wx), Math.round(L.wy - SIM.ROOMS[RG.room].y0), 44, L.col, L.cur * 0.8]);
      }
    }
    // ---- inserts, and their light on the paint ----
    for (let r = 0; r < INSS.length; r++) { const Ls = INSS[r].update(w, rdt); drawLampMap(r, r === 0 && gateLights.length ? Ls.concat(gateLights) : r === 1 && hatchLights.length ? Ls.concat(hatchLights) : r === 2 && hallLights.length ? Ls.concat(hallLights) : rocketLights[r] && rocketLights[r].length ? Ls.concat(rocketLights[r]) : Ls); }
    draw();
    const c1 = performance.now(), cpu = c1 - c0;
    if (!BOOT.firstDraw) BOOT.firstDraw = +cpu.toFixed(1);
    st.frames++; st.cpu += cpu; st.cpuMax = Math.max(st.cpuMax, cpu);
    if (st.tPrev) {
      const gap = c1 - st.tPrev; st.gaps.push(gap); if (st.gaps.length > 600) st.gaps.shift();
      if (gap > 19.5 && gap < 80) slow++; else if (gap < 17.5 && slow > 0) slow--;
      // (the ladder, a step each time the frames have run slow for a while: the shadows drawn every second frame; the glow off;
      // the shadows' map halved; the picture a quarter less sharp, as often as it can; then no shadows. With ?shadows=0 the glow,
      // then the picture, as before)
      if (slow > 90 && !FX.hold) {
        if (SHD.on && SHD.lvl === 0) { shadowStep(); slow = 0; }
        else if (FX.glow) { FX.glow = false; slow = 0; }
        else if (SHD.on && SHD.lvl === 1) { shadowStep(); slow = 0; }
        else if (prWant - prDrop > 1) { prDrop += 0.25; slow = 0; reSize = true; }
        else if (SHD.on && SHD.lvl === 2) { shadowStep(); slow = 0; }
      }
    }
    st.tPrev = c1;
    warmTick(w);
  }
  FX.lampK = 1;
  function stats(reset) {
    const gp = st.gaps.slice().sort((a, b) => a - b), q = (f) => gp.length ? +gp[Math.min(gp.length - 1, Math.floor(gp.length * f))].toFixed(2) : 0;
    const out = { frames: st.frames, cpuAvgMs: +(st.cpu / Math.max(1, st.frames)).toFixed(2), cpuMaxMs: +st.cpuMax.toFixed(2), frameMedMs: q(0.5), frameP95Ms: q(0.95),
      calls: FX.calls, tris: FX.tris, painted: painted.slice(), pixelRatio: renderer.getPixelRatio(), bloom: FX.on && FX.glow, shadows: SHD.on ? (SHD.dead ? 'off' : SHD.lvl) : null };
    if (reset) { st.frames = 0; st.cpu = 0; st.cpuMax = 0; st.gaps.length = 0; st.tPrev = 0; }
    return out;
  }
  // ============================================================
  // HARNESS: what the measurements read (nothing here changes the look)
  // ============================================================
  const measure = {
    // every part by kind and where it stands: the density detector counts these
    inventory: () => INV.map((p) => Object.assign({}, p)),
    // 'paint': the painting alone (no parts, no inserts, no lamp light); 'parts': everything, but no lamp light or flashes
    // (so a light pool is not counted as a part); null: as played. The plain-ground detector renders both and compares.
    layers(mode) {
      if (!measure._vis) { measure._vis = []; scene.traverse((m) => { if (m.isMesh || m.isInstancedMesh) measure._vis.push([m, m.visible]); }); }
      for (const [m, v] of measure._vis) m.visible = mode === 'paint' ? !!m.userData.wall : mode ? (m !== ball && m !== ballBlob && !(m.material && m.material.blending === AdditiveBlending) && v) : v;   // glows are light, not parts
      for (const PF of PFS) { PF.lampK.value = mode ? 0 : 1; if (mode) PF.pts.fill(0); PF.ins.uniforms.uInsOn.value = mode === 'paint' ? 0 : 1; }
      FX.lampK = mode ? 0 : 1; FX.noBall = !!mode;
      FX.hold = !!mode; FX.on = !mode;
    },
    draw: () => draw(),
    // the ladder's glow step by hand (a test: the shaders built before and after it)
    glow(on) { if (on != null) FX.glow = !!on; return FX.glow; },
    noWords(on) { NOWORDS = !!on; INSS.forEach((q) => q.paint()); paintApron(); paintSign(); },
    attract(on) { for (const q of INSS) q.ctl.attract = on == null ? null : !!on; },
    tone: () => Object.assign({}, toneStat),
    // harness: grade a room's painting again with other TONE settings (to try a grade without a reload)
    retone(room, T) { if (T) TONE[room] = Object.assign({}, TONE[room], T); if (artImg[room]) applyBase(room, artImg[room]); else if (room !== 1) loadArt(room, true, null, true); return TONE[room]; },
    baked: (mime) => Object.fromEntries(Object.entries(bakedOut).map(([r, b]) => [r, { key: b.key, path: b.path, src: b.src, jpg: b.canvas.toDataURL(mime || 'image/jpeg', +(typeof location !== 'undefined' && (/[?&]bakeq=([0-9.]+)/.exec(location.search) || [])[1]) || 0.92) }])),
    bakedKeys: () => SIM.ROOMS.map((Rm, i) => (TONE[i] && i !== 1 ? { room: i, key: toneKey(i), path: bakedPath(i), src: ART[Rm.key] } : null)).filter(Boolean),
    // the inserts as drawn: world position, shape, how lit, and where an arrow points
    inserts: (room) => INSS[room || 0].list.map((o) => ({ id: o.id, key: o.key, shape: o.shape, x: o.x, y: o.y, ang: o.ang || 0, len: o.len || 0, w: o.w || 0, r: o.r || o.sz || 0, cur: +o.cur.toFixed(3), col: '#' + o.c.getHexString() })),
    mouth: (room) => [[SIM.RAMP_G.X[0], SIM.RAMP_G.Y[0]], [SIM.RAMP_P.X[0], SIM.RAMP_P.Y[0]], [SIM.LOAD.X[0], SIM.LOAD.Y[0]]][room || 0],
    contrast: (room) => INSS[room || 0].contrast(baseCanvas[room || 0]),
    // (harness, 2026-12-05) where the printed words are, room terms: each label's box, each arrow's name (the on-screen contrast reads these)
    words: (room) => { const I = INSS[room || 0]; return { y0: SIM.ROOMS[room || 0].y0, labels: I.labels.filter((L) => L.box).map((L) => ({ text: L.text, box: L.box.slice() })),
      arrows: I.list.filter((o) => o.name).map((o) => ({ name: o.name, x: o.x, y: o.y, ang: o.ang || 0, len: o.len, w: o.w })) }; },
    overlaps: (room, gap) => INSS[room || 0].overlaps(gap),
    routeFails: () => fitRoute.fails.slice(),
    // (the capsule's: where the feed line's ball is drawn, under the floor and up the staging hatch; its parts' numbers)
    capBallAt: (sv) => (CAPB.ballAt ? CAPB.ballAt(sv) : null), capInfo: () => JSON.parse(JSON.stringify(CAPB.info)),
    capState: () => (CAPB.irisIn ? { irisIn: CAPB.irisIn.cur, irisOut: CAPB.irisOut.cur, kick: CAPB.kick.cur } : null),
    capWon: (tt) => (CAPB.wonBall ? CAPB.wonBall(tt) : null),
    // (harness, capsule pass 5: the scene's own objects, for the detectors that render masks (tools flipcover.mjs, dipdraw.mjs);
    // nothing here changes the look)
    three: () => ({ scene, camera, renderer, ball, ballBlob, flip: (i) => flippers[i].g, CAPB }),
    // (2026-12-02) which of a room's inserts and labels a part of the machine hides from the camera as it stands: rays from the
    // camera to points on each (its centre and round its edge), against every solid in the scene; the floor itself (a hit
    // under 0.6 high), see-through glass and glows do not count. Returns each hidden one with the share of its points hidden.
    hidden: (room) => {
      // (rendered, not ray-cast: the floor planes black, every solid red, glass and glows left out, into a target the size of
      // the canvas; a point on an insert reads red if a part stands between it and the camera)
      const I = INSS[room], y0 = SIM.ROOMS[room].y0, W2 = renderer.domElement.width, H2 = renderer.domElement.height;
      const rt = new WebGLRenderTarget(W2, H2), red = new MeshBasicMaterial({ color: 0xFF0000 }), black = new MeshBasicMaterial({ color: 0x000000 }), saved = [];
      scene.traverse((o) => { if (!o.isMesh && !o.isInstancedMesh) return; const m = Array.isArray(o.material) ? o.material[0] : o.material; saved.push([o, o.material, o.visible]);
        if (o.userData.wall && o.position.y === 0) { o.material = black; return; }
        if (!m || (m.transparent && (m.opacity == null || m.opacity < 0.6)) || m.blending === AdditiveBlending || m.depthWrite === false) { o.visible = false; return; }
        o.material = red; });
      const bg = scene.background; scene.background = null;
      renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 1); renderer.clear(); renderer.render(scene, camera); renderer.setRenderTarget(null);
      const px = new Uint8Array(W2 * H2 * 4); renderer.readRenderTargetPixels(rt, 0, 0, W2, H2, px);
      for (const [o, m, v] of saved) { o.material = m; o.visible = v; } scene.background = bg; rt.dispose();
      const out = [], v3 = new Vector3();
      const isRed = (x, y) => { v3.set(WX(x), 0.3, WZ(y)).project(camera); if (v3.x < -1 || v3.x > 1 || v3.y < -1 || v3.y > 1) return null;
        const ix = Math.min(W2 - 1, Math.floor((v3.x + 1) / 2 * W2)), iy = Math.min(H2 - 1, Math.floor((v3.y + 1) / 2 * H2)), q = (iy * W2 + ix) * 4; return px[q] > 128 && px[q + 1] < 80; };
      const test = (name, pts) => { let hid = 0, seen = 0; for (const [x, y] of pts) { const r = isRed(x, y); if (r == null) continue; seen++; if (r) hid++; }
        if (hid) out.push({ name, hid: +(hid / seen).toFixed(2), at: [Math.round(pts[0][0]), Math.round(pts[0][1] - y0)] }); };
      for (const o of I.list) { const r = o.r || o.sz || (o.len ? o.len / 2 : 0) || (o.w ? o.w / 2 : 6), k = 0.7 * r;
        // (a ring is its band: its middle is the part it rings)
        if (o.shape === 'ring') { const rr = (o.r + o.r0) / 2; test(o.key || o.shape, Array.from({ length: 8 }, (_, j) => [o.x + Math.cos(j * Math.PI / 4) * rr, o.y + Math.sin(j * Math.PI / 4) * rr])); continue; }
        test(o.key || o.shape, [[o.x, o.y], [o.x + k, o.y], [o.x - k, o.y], [o.x, o.y + k], [o.x, o.y - k]]); }
      for (const L of I.labels) if (L.box) { const [bx, by, bw, bh] = L.box, Y = (v) => v + y0;
        test('"' + L.text + '"', [[bx + bw / 2, Y(by + bh / 2)], [bx + 4, Y(by + bh / 2)], [bx + bw - 4, Y(by + bh / 2)], [bx + bw * 0.3, Y(by + bh / 2)], [bx + bw * 0.7, Y(by + bh / 2)]]); }
      return out.sort((a, b) => b.hid - a.hid);
    },
    // the rule (2026-11-29): what is lit as the next shot in a room right now: its arrows and chevrons SET to 0.35 or more
    // (what the rules light, not how far a lamp's fade has got: fades run on the wall clock, so a harness stepping frames
    // back to back reads the last scene's lamps still lit). The canister's are left out: a side shot, not the next.
    nextShot: (room) => INSS[room || 0].list.filter((o) => (o.shape === 'chev' || o.shape === 'arrow') && o.key !== 'canister shot' && o.tgt >= 0.35).map((o) => ({ key: o.key, x: Math.round(o.x), y: Math.round(o.y), tgt: +o.tgt.toFixed(2) })),
    // the gym's gate lamps and the ramp's lamps, where they are and how lit (the no-words test ranks them)
    gate: () => ({ lamps: GATE.lamps.map((L) => ({ d: L.d, x: L.wx, y: L.wy, h: L.h, r: GATE_R, cur: +L.cur.toFixed(3) })), down: !GATE.body.visible,
      ramp: RAMPLAMPS.s.map((sv) => { const p = SIM.railPos(SIM.RAMP_G, sv); return { x: p[0], y: p[1], h: p[2] }; }) }),
    // the tank's hatch: its lamps, where they are and how lit, and how far the plate has slid
    hatch: () => ({ lamps: TANK_HATCH.lamps.map((L) => ({ d: L.d, x: L.wx, y: L.wy, h: L.h, r: HATCH_R, cur: +L.cur.toFixed(3) })), slid: +TANK_HATCH.body.position.x.toFixed(1), shown: TANK_HATCH.body.visible }),
    // the hall's shutter: its lamps (drill, where, how lit), whether it is shown and how far it has rolled up (0 down, 1 up
    // in its housing); and the drills' lamps in the room: each beacon's lens and each console screen's glass, how lit
    hallGate: () => ({ lamps: HALL_GATE.lamps.map((L) => ({ d: L.d, x: +L.wx.toFixed(1), y: +L.wy.toFixed(1), h: +L.h.toFixed(1), r: HG_R, cur: +L.cur.toFixed(3) })), shown: HALL_GATE.body.visible, rolled: +HALL_GATE.rolled.toFixed(3),
      beacons: bumps.filter((b) => b.beacon >= 0).map((b) => ({ k: b.beacon, x: SIM.BUMPERS[SIM.BEACONS[b.beacon]][0], y: SIM.BUMPERS[SIM.BEACONS[b.beacon]][1], cur: +b.cur.toFixed(3) })),
      screens: stands.filter((S) => S.screen != null && S.screen >= 0).map((S) => ({ k: S.screen, x: S.x, y: S.y, cur: +S.cur.toFixed(3) })),
      ramp: HALLRAMP.s.map((sv) => { const p = SIM.railPos(SIM.LOAD, sv); return { x: +p[0].toFixed(1), y: +p[1].toFixed(1), h: +p[2].toFixed(1) }; }) }),
    // a fixed start for the stills: the renderer's clock (every breath, chase and comet), the treadmill's belt and the
    // bubbles set to the same place every run, so two builds can be compared pixel for pixel
    clock(v) { clock = v || 0; for (const b of belts) b.tex.offset.x = 0; BUB.forEach((b, i) => { b.u = (i * 0.6180339) % 1; b.x = (i * 0.7548776) % 1; b.sz = 1.6 + ((i * 0.381966) % 1) * 3; b.sp = 0.6 + ((i * 0.2763932) % 1) * 0.6; }); return clock; },
    // a free camera for the stills (side views of the entries): eye [x, y, h], target [x, y, h], lens; drawn once, then the
    // play camera is put back (nothing here changes the look)
    // (it holds until look(null): the page may draw again before a still is taken)
    look(a) { lookAt = a || null; placeCamera(); draw(); return true; },
    // THE CUP's SWEEP (the hall as a building): every vertex of every part but the arm's own that stands where the cup, its
    // yoke, the arm's beam or a ball in the cup pass as the arm turns. 0 is clear. (The ball itself and the glows are not parts.)
    hallSweep() {
      if (!HPm) return null;
      const out = {}, v = new Vector3(), m4 = new Matrix4(), skip = new Set(); arm.traverse((o) => skip.add(o));
      const rIn = CF.A - CFH.cupR - 6, rOut = CF.A + CFH.cupR + 6, hLo = CFH.cupB - 0.5, hBeam = CFH.beam0 - 0.5;
      const test = (x, y, h) => { const rr = Math.hypot(x - CF.hx, y - CF.hy); return (rr > rIn && rr < rOut && h > hLo) || (rr <= rIn && h > hBeam); };
      scene.updateMatrixWorld(true);
      scene.traverse((o) => {
        if (!(o.isMesh || o.isInstancedMesh) || skip.has(o) || o === ball || o === ballBlob || o.userData.wall || !o.visible) return;
        if (o.material && (o.material.blending === AdditiveBlending)) return;
        const pos = o.geometry && o.geometry.attributes.position; if (!pos) return;
        const N = o.isInstancedMesh ? o.count : 1; let hits = 0, first = null;
        for (let k = 0; k < N; k++) { if (o.isInstancedMesh) { o.getMatrixAt(k, m4); m4.premultiply(o.matrixWorld); } else m4.copy(o.matrixWorld);
          for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(m4); const x = v.x + 300, y = v.z + 1500, h = v.y; if (y < -60 || y > 1000) continue; if (test(x, y, h)) { hits++; if (!first) first = [Math.round(x), Math.round(y), Math.round(h)]; } } }
        if (hits) { const k2 = (o.material && o.material.color ? '#' + o.material.color.getHexString() : 'mat') + ' ' + (o.geometry.type || ''); out[k2] = (out[k2] || 0) + hits; out[k2 + ' at'] = first; }
      });
      return { cup: { rIn, rOut, bottom: CFH.cupB, rim: CFH.rim, beam: [CFH.beam0, CFH.beam1], ball: CFH.ball }, hits: out };
    },
    hallInfo: () => Object.assign({}, HALLB.info),
    tankInfo: () => Object.assign({}, TNKB.info),
    // the flipper house's outlines as built (the body's, its plastic's, each sling's), world terms
    houseInfo: () => JSON.parse(JSON.stringify(HOUSEB.info)),
    // (2026-12-02) the fuel tanks' inserts and labels printed where the floor is glass or a hole (and so not seen): none but the
    // valve's chevrons, which are drawn on the glass
    overGlass: () => { if (!TNKB.inHole) return []; const I = INSS[4], y0 = SIM.ROOMS[4].y0, out = [];
      for (const o of I.list) { if (o.glass) continue; const r = (o.r || o.sz || (o.len ? o.len / 2 : 0) || (o.w ? o.w / 2 : 6)) * 0.8; if ([[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => TNKB.inHole(o.x + a, o.y + b))) out.push(o.key + ' @' + Math.round(o.x) + ',' + Math.round(o.y - y0)); }
      for (const L of I.labels) if (L.box) { const [bx, by, bw, bh] = L.box; if ([[0, 0], [bw, 0], [0, bh], [bw, bh], [bw / 2, bh / 2]].some(([a, b]) => TNKB.inHole(bx + a, y0 + by + b))) out.push('"' + L.text + '"'); }
      return out; },
    // a section through the capsule along its axis (side +1 or -1 keeps that half; 0 whole again)
    podCut(side) { const C = HALLB.podCut; if (!C) return false; const n = C.Sd.clone().multiplyScalar(side || 1), pl = { normal: n, constant: -n.dot(C.A) };
      for (const m of C.mats) { m.clippingPlanes = side ? [pl] : null; m.clipShadows = false; m.needsUpdate = true; } return true; },
    // the shadows as set: on, their step down the slow machine's ladder, the fit (its size in the light's frame, its texel, how
    // often it was regrown and moved), the setup's time; `probe` offsets the fit's view up the table (the edge-crawl test)
    shadows: (probe) => { if (probe != null) SHD.probe = probe; return SHD.on ? { on: true, lvl: SHD.lvl, dead: SHD.dead, every: SHD.every, map: SHD.ms.slice(), hw: SHD.hw, hh: SHD.hh, zr: SHD.zr, texel: [+(2 * SHD.hw / SHD.ms[0]).toFixed(3), +(2 * SHD.hh / SHD.ms[1]).toFixed(3)], radius: +key.shadow.radius.toFixed(2), bias: key.shadow.bias, fits: SHD.fits, moves: SHD.moves, setupMs: SHD.setupMs, key: +key.intensity.toFixed(3), coated: (SHD.coated || []).length, chromed: (SHD.chromed || []).length } : { on: false }; },
    shadowStep: () => (SHD.on ? shadowStep() : null),
    // every material a lit mesh wears, once: its colour, metal, roughness, map, clear coat, how many meshes, which rooms
    boot: () => ({ on: BOOT.on, ready: BOOT.ready, ext: BOOT.ext, goes: BOOT.goes, issueMs: +BOOT.issueMs.toFixed(1), issueMax: +BOOT.issueMax.toFixed(1), waitMs: +BOOT.waitMs.toFixed(1), linkN: BOOT.linkN, linkMs: +BOOT.linkMs.toFixed(1), linkMax: +BOOT.linkMax.toFixed(1), readyAt: +BOOT.readyAt.toFixed(1), forced: BOOT.forced, firstDraw: BOOT.firstDraw, programs: renderer.info.programs.length,
      texN: BOOT.texN, texMs: +BOOT.texMs.toFixed(1), texMax: +BOOT.texMax.toFixed(1), texAt: +BOOT.texAt.toFixed(1), texSlow: BOOT.texSlow, createMs: +CS.ms.toFixed(1), createWall: +CS.wall.toFixed(1), createN: CS.n, createVia: CS.via || 'sync', createMax: +CS.max.toFixed(1), createMaxAt: CS.maxAt, createSlice: CS.slice, ride4: RIDE4 ? 1 : 0, ride4Ms: +RIDE.ms.toFixed(1), ride4Max: +RIDE.max.toFixed(1), ride4N: RIDE.n, ride4Sync: RIDE.sync, ride4At: +RIDE.at.toFixed(1) }),
    warm: (on) => { if (on === false) WARM.on = false; return { on: WARM.on, done: WARM.done, rooms: WARM.n, left: WARM.left ? WARM.left.slice() : null, ms: +WARM.ms.toFixed(1), max: +(WARM.max || 0).toFixed(1), compile: +(WARM.cpMs || 0).toFixed(1), compileMax: +(WARM.cpMax || 0).toFixed(1), compileGoes: WARM.cpN || 0, compileWait: +(WARM.cpWait || 0).toFixed(1) }; },
    mats: () => { const by = new Map(); scene.traverse((o) => { if (!o.isMesh) return; for (const m of (Array.isArray(o.material) ? o.material : [o.material])) { if (!m || !m.isMeshStandardMaterial) continue; let e = by.get(m); if (!e) by.set(m, (e = { m, n: 0, inst: 0, cast: 0, z: [] }));
      e.n++; if (o.isInstancedMesh) e.inst++; if (o.castShadow) e.cast++; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const v = o.geometry.boundingSphere.center.clone().applyMatrix4(o.matrixWorld); e.z.push(SIM.roomOf(v.z + 1500)); } });
      return [...by.values()].map(({ m, n, inst, cast, z }) => ({ col: '#' + m.color.getHexString(), type: m.type, metal: +m.metalness.toFixed(2), rough: +m.roughness.toFixed(2), map: !!m.map, em: +(m.emissiveIntensity || 0).toFixed(2), tr: m.transparent ? +m.opacity.toFixed(2) : 1, env: m.envMap === SHD.env ? 'cab' : m.envMap === ballEnv ? 'ball' : m.envMap ? 'own' : '-', coat: !!(m.userData.shCoat || m.clearcoat > 0), n, inst, cast, rooms: [...new Set(z)].sort().join('') })); },
    _scene: scene, _roomMats: roomMats, _lights: { key }, _camera: camera,
  };
  // (2026-12-07) the ride field's slices start as the build ends (they waited for an idle moment: on an iPhone, 1.5 s later)
  if (TNKm && typeof window !== 'undefined') setTimeout(rideSlice, 0);
  return { layout, render, project, stats, renderer, setView, FX, measure, get painted() { return painted.slice(); }, get view() { return Object.assign({}, view); }, get ready() { return BOOT.ready; } };
}

// create(o): the whole build in one go, as it always was (the tools and the harnesses call it)
export function create(o) {
  const CS = { n: 1, ms: 0, max: 0, maxAt: 1, wall: 0, slice: 0 }, t0 = performance.now(), g = createGen(o, CS);
  let r; do r = g.next(); while (!r.done);
  CS.ms = CS.max = CS.wall = performance.now() - t0; return r.value;
}
// createAsync(o, { sliceMs }): the same build a slice at a time, the page alive between (2026-12-07, load item 4). A slice runs the
// build's steps until sliceMs has passed (a step is never cut, so a slice is at most sliceMs and one step); the next is a message
// posted to itself (MessageChannel): the browser draws the page and takes its touches in between, as it does for any task. A
// setTimeout(0) waits 4 ms at least once timers nest (?slicevia=timer: that way, for the measures): measured, the build then stood
// idle a fifth of the time on a Mac. After each slice the page is told how far the build has got: window event 'ascent-load',
// detail { stage: 'build', frac } (0..1). Resolves with what create() returns; rejects if the build throws.
export function createAsync(o, opt) {
  const sliceMs = (opt && opt.sliceMs) || 8, CS = { n: 0, ms: 0, max: 0, maxAt: 0, wall: 0, slice: sliceMs }, T0 = performance.now(), g = createGen(o, CS);
  const ch = typeof MessageChannel === 'function' && !(typeof location !== 'undefined' && /[?&]slicevia=timer(&|$)/.test(location.search)) ? new MessageChannel() : null;
  let frac = 0;
  return new Promise((res, rej) => {
    const end = () => { if (ch) { ch.port1.onmessage = null; ch.port1.close(); } };
    const slice = () => {
      const t0 = performance.now(); let r;
      try { do { r = g.next(); if (!r.done && typeof r.value === 'number') frac = r.value; } while (!r.done && performance.now() - t0 < sliceMs); } catch (e) { end(); rej(e); return; }
      const dt = performance.now() - t0; CS.n++; CS.ms += dt; if (dt > CS.max) { CS.max = dt; CS.maxAt = r.done ? 1 : frac; }
      if (r.done) { end(); CS.wall = performance.now() - T0; CS.via = ch ? 'message' : 'timer'; loadEvent('build', 1); res(r.value); }
      else { loadEvent('build', frac); if (ch) ch.port2.postMessage(0); else setTimeout(slice, 0); }
    };
    if (ch) ch.port1.onmessage = slice;
    slice();
  });
}
// (the page told how far the load has got: 'build' as the 3D is built, then 'shaders' and 'textures' as BOOT finishes each)
function loadEvent(stage, frac) { if (typeof window !== 'undefined' && typeof CustomEvent === 'function') window.dispatchEvent(new CustomEvent('ascent-load', { detail: { stage, frac } })); }

if (typeof window !== 'undefined') {
  window.AscentR3D = { create, createAsync };
  // (2026-12-05, the phone's load: the 3D is built a frame later, so the page has painted its wash and its words first: built
  // as this module ran, the iPhone showed a blank page until the build was done)
  let told = false; const tell = () => { if (told) return; told = true; window.dispatchEvent(new Event('ascent-r3d')); };
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => setTimeout(tell, 0));
  setTimeout(tell, 250);
}
