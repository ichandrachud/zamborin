// THE GYM / POOL JUNCTION, ORGANIC (junction-organic, 2026-12-10). A DRAWING for the owner's approval, NOT the game: this
// module is imported by the drawing tool (../junctions/jshot.mjs, JMOD=organic) into its own page after the game has
// loaded. It takes today's grey bar out of the scene and builds the poolside in its place. play.js and render3d.js never
// read it; nothing is saved.
//
// THE IDEA: no line across the table. The pool's tiled deck comes down to meet the gym along an uneven edge, and the
// changing room stands on that edge, one piece from each room after another, each at its own height and its own depth:
//   the ROPE HATCH (the way up) in the deck's corner, which here reaches furthest down into the gym, framed by the pool's
//   ladder rails | the gym's LOCKERS, at an angle, on the gym's blue deck | a BENCH with towels | the FOOTBATH, which is the
//   drain: the only gap, the way back down | the pool's SHOWER on a tongue of tiled deck reaching into the gym | the
//   LIFEGUARD'S CHAIR, set back up on the pool's deck, its life ring on its side.
// Every piece the gym's ball can reach is a solid it meets: their fronts ARE the gym's new ceiling (FRONT below, the
// physics this drawing proposes). Nothing stands where the pool's ball goes.
//
// THE WAY UP (v3, 2026-12-11; state.way 0..1, state.carry 0..1). The owner approved the border and not v1/v2's way up (a rope
// coiled out of sight until the gym was done): "the path should be visible from the start, not something that appears at the
// end". So the WHOLE route is on the table from the first second, shut or open: 1 the ROPE cup on the gym's deck, where you
// shoot; 2 THE CRADLE sitting in it (a red-and-white basket, the pool's lifebuoy colours) on the end of THE ROPE, which runs
// its full length in a groove along the deck, up the left wall and over the landing's nose into the hatch; 3 THE HATCH in the
// landing; 4 under the pool's floor, a row of glass BUBBLES to the flush brass lid above the pool's left sling, where the ball
// comes out. ONE thing blocks it: the hatch's lid, shut under a red locking bar and a brass padlock, its two mission lamps
// beside it counting the gym's missions. Shut, a ball in the cup is kicked back up the deck (the game's own rule, once a
// visit; then it rolls by to the ladder). Done: the padlock drops, the bar swings up like a barrier arm, the lid swings up
// and back (its red arrow), the well and the bubbles light, both lamps go green; from then on the rope hauls the cradle,
// ball and all, up the game's own ride (SIM.ROPE) and through the hatch. The way stays open.
import * as T from '/lacerta/assets/three-r186.min.js';
import { carve, tubeGeo } from '/tools/vpinball/junctions/model.js';

const WX = (x) => x - 300, WZ = (y) => y - 1500, D2R = Math.PI / 180;
const col = (h) => new T.Color(h);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- the design's numbers (table terms: x across, y down the
// table, h the height off the floor; the join at y 2000; the gym's ball today stops at y 2027, its ceiling wall at 2012)
export const D = {
  // (v4) THE CHANNEL, per option: its line (table x, y, the floor's height h), half-width at the mouth w0 tapering to w1 over
  // the first `taper`. A: from the climbing ramp's lip on the deck, over the deck to the landing. B: from the pocket left of the
  // climbing ramp (the right flipper's biggest target today), up over the deck's corner and its left side to the landing.
  chan: {
    A: { pts: [[221, 2302, 80.6], [214, 2266, 92], [194, 2226, 118], [158, 2186, 132], [114, 2148, 135], [78, 2108, 131], [56, 2068, 118], [50, 2044, 108], [49, 2033, 105]], w0: 34, w1: 19, taper: 90 },
    B: { pts: [[168, 2648, 0.6], [150, 2590, 16], [130, 2520, 46], [112, 2450, 80], [98, 2390, 112], [84, 2335, 130], [66, 2270, 134], [53, 2190, 134], [49, 2110, 129], [49, 2064, 117], [49, 2033, 105]], w0: 44, w1: 19, taper: 150 },
  },
  hatch: { x: 49, y: 1992, h: 108, r: 19, R: 25 },
  // (v3) the ball kicked back out of the ROPE cup while the way is shut: the game's own path (play.js scene 'ropeKick', stepped
  // at 60 Hz, every 0.05 s from the kick; kick.json in the organic folder): out up the deck off the medicine ball, then back
  // down past the cup (it lets it by the second time) to the ladder at (56, 2371)
  kickPath: [[124, 2292], [134.8, 2274.8], [145.7, 2259.7], [156.6, 2257.7], [167.7, 2266.2], [178.8, 2277], [189.9, 2290]],
  cradle: { r: 16.5, cap: 86, ring: 17.5, tube: 2 },   // the cradle: a spherical basket (radius), its lip this many degrees up
  // from its bottom; its rim a lifebuoy ring inside today's gold cup ring (render3d: cap + 2 = 20, tube 2.2, at the deck + 1),
  // as close round the ball (15) as it can be: the ride's first 100 already pass through the lowest medicine ball's dome          // the rope's hatch: its mouth's centre, the landing's top, mouth, rim
  // the deck's corner, raised as a landing round the hatch (its outline: a smooth closed curve through these)
  // (v2: it reaches out over the pool's left wall to the wall's outer face, so the wall's end, where the gym's edge steps in,
  //  is inside it: the step is hidden behind the landing)
  landing: { pts: [[-12, 1964], [14, 1945], [46, 1934], [80, 1945], [106, 1960], [116, 1984], [108, 2012], [82, 2030], [46, 2037], [6, 2033], [-26, 2014], [-32, 1986]], h: 104 },
  // (v2: four, so the row's back reaches the gym deck's rim, x 209: the deck's back edge, straight at y 2000, is behind them)
  lockers: { x0: 114, y0: 2004, ang: 14, n: 4, w: 23, d: 24, base: 80, h: 76 },   // front-left corner, angle (deg, front turned down-right)
  bench: { x0: 214, x1: 257, y0: 1995, y1: 2017, seat: 30, ang: 9 },          // (v2: turned 9 deg, so no edge of it runs across)
  foot: { x0: 262, x1: 338, y0: 1988, y1: 2026, kerb: 12, kh: 14 },
  // the pool's deck (36, the flipper house's height): its edge toward the gym, x -> y, a smooth curve through these
  // (v2: the left deck one closed outline, its right end rounded behind the bench; the right deck ends under the pier)
  deckLout: [[98, 1988], [106, 1975], [140, 1974], [190, 1979], [224, 1973], [245, 1972], [259, 1980], [257, 1994], [241, 1999], [223, 1995], [190, 1995], [150, 1997], [118, 2002], [102, 2000]],
  deckR: [[343, 2010], [356, 2026], [378, 2032], [400, 2031], [420, 2022], [432, 2010], [442, 2000], [452, 1994]],
  deckRback: [[372, 1978], [404, 1958], [436, 1952], [452, 1952]],
  // (v2) THE PIER: the pool's deck at its right corner risen into a tiled pier, over the pool's right wall's end and the top
  // of the gym's plunger lane (both steps inside it), the lifeguard's chair up on it. Its front follows the clear tube's curve
  // out of the plunger lane (its outline 20 from the tube ride's path: the coping and the bullnose stand ~4 proud of it), its front kept above y 2011
  // where the gym's ball runs under its ceiling (fit-pier.js), in bays and a tongue so no stretch of it runs level; its back two
  // lobes and a bay (a level back drew a 58 px line in the picture, runs.py)
  pier: { pts: [[434, 1978], [438, 1956], [452, 1940], [474, 1928], [498, 1914], [524, 1918], [548, 1944], [572, 1916], [600, 1910], [628, 1928], [650, 1960], [648, 2004], [636, 2036], [616, 2052], [600, 2048], [588, 2034], [578, 2020], [566, 2006], [556, 1996], [546, 1990], [534, 1994], [522, 1998], [510, 1996], [498, 2001], [487, 2007], [476, 2005], [465, 1998], [452, 1999], [440, 1996]], h: 62 },
  shower: { x: 398, y: 2011, top: 132, head: [370, 2006, 124] },
  chair: { x: 502, y: 1966, h0: 62, seat: 123, w: 46, d: 40, turn: 8 },
  deckH: 37,
  // (v2) THE POOL'S FLOOR'S END, the whole width (flush wet tiles: the ball rolls over it). floorTop: where it starts over the
  // pool's painted floor (behind the decks, but for the throat: an arch up round the drain); floorEdge: where the gym's floor
  // takes over (behind the bench, a tongue down round the footbath, under the decks elsewhere)
  floorTop: [[-34, 1992], [40, 1986], [120, 1990], [200, 1984], [240, 1990], [256, 1990], [266, 1986], [280, 1972], [300, 1961], [320, 1972], [334, 1986], [344, 1990], [380, 1990], [460, 1982], [560, 1984], [644, 1990]],
  floorEdge: [[-34, 2012], [60, 2014], [150, 2014], [200, 2012], [214, 2008], [236, 2003], [256, 2008], [265, 2024], [277, 2040], [300, 2048], [323, 2040], [335, 2024], [346, 2012], [380, 2022], [410, 2024], [436, 2018], [460, 2012], [486, 2020], [506, 2010], [530, 2004], [556, 2012], [600, 2024], [644, 2010]],   // (right of the footbath: inside the deck's and the pier's fronts, never in sight)
  // the footbath's water: round (v1's was flat across its top, a straight edge 60 wide)
  basin: Array.from({ length: 12 }, (_, k) => [300 + 31 * Math.cos(k * Math.PI / 6), 2014 + 26 * Math.sin(k * Math.PI / 6)]),
};
// THE FRONT the gym's ball meets (its ceiling, x -> y of the face), this drawing's proposal: [x0, x1, y(x)] runs
export function front() {
  const L = D.lockers, a = L.ang * D2R, lx1 = L.x0 + Math.cos(a) * L.n * L.w;
  return [
    { what: 'the landing round the rope hatch (the deck\'s ball, 80)', x0: 40, x1: 110, fl: 1 },
    { what: 'the lockers (the deck\'s ball, 80)', x0: L.x0, x1: lx1, fl: 1 },
    { what: 'the bench', x0: D.bench.x0, x1: D.bench.x1, fl: 0 },
    { what: 'the shower\'s tongue of deck', x0: 340, x1: 446, fl: 0 },
  ];
}

// the right deck's outline (its back, then its front reversed) and a point-in-polygon test (v2: for the carve under the decks)
function DECKR() { const e = openCurve(D.deckR.map(([x, y]) => [x, y, 0]), 60).map(([x, y]) => [x, y]); const b = openCurve(D.deckRback.map(([x, y]) => [x, y, 0]), 40).map(([x, y]) => [x, y]); return b.concat(e.slice().reverse()); }
function inPoly(P, x, y) { let w = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) w = !w; } return w; }

// ---------------------------------------------------------------- textures
const TEX = new Map();
function canvas(w, h, draw, rep) {
  const key = draw.name + w + 'x' + h; if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; if (rep) { t.wrapS = t.wrapT = T.RepeatWrapping; } TEX.set(key, t); return t;
}
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
// the pool's deck: cream tiles, teal grout, wet (a sheen in each tile), one darker tile now and then
function tiles(g, w, h) {
  const n = 8, s = w / n; g.fillStyle = '#E4F7F5'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    const k = rnd(), base = k < 0.1 ? [34, 150, 178] : k < 0.16 ? [246, 238, 214] : [86 - k * 20, 196 - k * 18, 214 - k * 12];
    const gr = g.createLinearGradient(i * s, j * s, i * s + s, j * s + s); gr.addColorStop(0, `rgb(${base[0] + 8},${base[1] + 8},${base[2] + 10})`); gr.addColorStop(1, `rgb(${base[0] - 14},${base[1] - 12},${base[2] - 10})`);
    g.fillStyle = gr; g.beginPath(); g.roundRect(i * s + 2.5, j * s + 2.5, s - 5, s - 5, 3); g.fill();
  }
}
// the deck's edge (its coping and face): the pool's mosaic, small teal and aqua squares under a deep blue band
function mosaic(g, w, h) {
  const s = 8; for (let i = 0; i < w / s; i++) for (let j = 0; j < h / s; j++) { const k = rnd(); g.fillStyle = k < 0.33 ? '#1F7F8C' : k < 0.66 ? '#33A6B2' : '#5CC8D0'; g.fillRect(i * s, j * s, s, s); }
  g.strokeStyle = 'rgba(10,40,48,0.6)'; g.lineWidth = 1.2; for (let i = 0; i <= w; i += s) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, h); g.stroke(); } for (let j = 0; j <= h; j += s) { g.beginPath(); g.moveTo(0, j); g.lineTo(w, j); g.stroke(); }
}
// the lockers' fronts: gym red enamel, louvres, a cream number disc (u: across the bank, three doors)
function lockerFront(g, w, h) {
  const n = D.lockers.n, dw = w / n;
  for (let k = 0; k < n; k++) {
    const x = k * dw, gr = g.createLinearGradient(x, 0, x + dw, h); gr.addColorStop(0, '#D8463A'); gr.addColorStop(1, '#A92C22');
    g.fillStyle = '#5E1712'; g.fillRect(x, 0, dw, h); g.fillStyle = gr; g.beginPath(); g.roundRect(x + 6, 8, dw - 12, h - 16, 10); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.10)'; g.beginPath(); g.roundRect(x + 10, 12, dw * 0.25, h - 24, 8); g.fill();
    for (let i = 0; i < 6; i++) { g.fillStyle = '#3A0E0A'; g.beginPath(); g.roundRect(x + dw * 0.22, 30 + i * 16, dw * 0.56, 7, 3.5); g.fill(); g.fillStyle = 'rgba(255,220,200,0.35)'; g.fillRect(x + dw * 0.22 + 3, 37 + i * 16, dw * 0.56 - 6, 1.5); }
    g.fillStyle = '#F4E8CC'; g.beginPath(); g.arc(x + dw / 2, h * 0.58, dw * 0.17, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#B3301F'; g.font = `800 ${Math.round(dw * 0.22)}px AscentInter, Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(k + 1), x + dw / 2, h * 0.585);
    for (let i = 0; i < 4; i++) { g.fillStyle = '#3A0E0A'; g.beginPath(); g.roundRect(x + dw * 0.22, h * 0.72 + i * 16, dw * 0.56, 7, 3.5); g.fill(); }
  }
}
function towelA(g, w, h) { g.fillStyle = '#F6F1E6'; g.fillRect(0, 0, w, h); g.fillStyle = '#1F9A90'; for (const v of [0.12, 0.2, 0.8, 0.88]) g.fillRect(v * w, 0, w * 0.05, h); }
function towelB(g, w, h) { g.fillStyle = '#D23C2E'; g.fillRect(0, 0, w, h); g.fillStyle = '#F6F1E6'; for (const v of [0.1, 0.18, 0.82, 0.9]) g.fillRect(v * w, 0, w * 0.045, h); }
function towelC(g, w, h) { g.fillStyle = '#F2C14E'; g.fillRect(0, 0, w, h); g.fillStyle = '#2456A6'; for (const v of [0.15, 0.85]) g.fillRect(v * w, 0, w * 0.06, h); }
// (v3) the rope where it lies flush in the deck's slot: a twisted hemp cord between two dark edges (u along it, every 10 of its
// length one twist)
function ropeInlay(g, w, h) {
  g.fillStyle = '#20160A'; g.fillRect(0, 0, w, h); g.fillStyle = '#E6C68C'; g.fillRect(0, h * 0.2, w, h * 0.6);
  g.save(); g.beginPath(); g.rect(0, h * 0.2, w, h * 0.6); g.clip(); g.fillStyle = '#A97F45';
  for (let k = -2; k < 4; k++) { g.beginPath(); g.moveTo(k * w / 2, h); g.lineTo(k * w / 2 + w * 0.18, h); g.lineTo(k * w / 2 + w * 0.18 + h * 0.8, 0); g.lineTo(k * w / 2 + h * 0.8, 0); g.fill(); }
  g.fillStyle = 'rgba(255,240,205,0.55)'; g.fillRect(0, h * 0.36, w, h * 0.07); g.restore();
}
// (v4) the channel's floor: running-track red, a white lane line near each edge, a faint grain
function trackLane(g, w, h) { g.fillStyle = '#C8452F'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(0,0,0,0.06)'; for (let k = 0; k < 90; k++) g.fillRect((k * 37) % w, (k * 53) % h, 1, 2);
  g.fillStyle = '#F4EEE2'; g.fillRect(w * 0.06, 0, w * 0.07, h); g.fillRect(w * 0.87, 0, w * 0.07, h); }
function hazardStripes(g, w, h) { g.fillStyle = '#F7F3EA'; g.fillRect(0, 0, w, h); g.fillStyle = '#D7261A'; for (let x = -h; x < w + h; x += 24) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 12, h); g.lineTo(x + 12 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); } }
function lifeRing(g, w, h) { for (let k = 0; k < 8; k++) { g.fillStyle = k % 2 ? '#F7F3EA' : '#D7352A'; g.fillRect(k * w / 8, 0, w / 8 + 1, h); } g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, h * 0.45, w, h * 0.1); }
// the lid: its top, shut (the pool's hatch: teal enamel, a cream roundel, a brass ring), and its underside, open (the way up:
// the pool's aqua, a cream roundel with the red arrow pointing up the table)
function lidTop(g, w, h) {
  const m = w / 2, rg = g.createRadialGradient(m * 0.8, m * 0.7, 10, m, m, m); rg.addColorStop(0, '#3DB5B0'); rg.addColorStop(1, '#13575E'); g.fillStyle = rg; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#F1E6CF'; g.lineWidth = w * 0.05; g.beginPath(); g.arc(m, m, w * 0.33, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; g.fillStyle = '#E8D3A0'; g.beginPath(); g.arc(m + Math.cos(a) * w * 0.44, m + Math.sin(a) * w * 0.44, w * 0.014, 0, Math.PI * 2); g.fill(); }
}
function lidUnder(g, w, h) {
  const m = w / 2; g.fillStyle = '#5FD3DA'; g.fillRect(0, 0, w, h);
  g.fillStyle = '#F4EAD2'; g.beginPath(); g.arc(m, m, w * 0.36, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#D23C2E'; g.beginPath(); g.moveTo(m, m - w * 0.27); g.lineTo(m + w * 0.17, m - w * 0.02); g.lineTo(m + w * 0.07, m - w * 0.02); g.lineTo(m + w * 0.07, m + w * 0.24); g.lineTo(m - w * 0.07, m + w * 0.24); g.lineTo(m - w * 0.07, m - w * 0.02); g.lineTo(m - w * 0.17, m - w * 0.02); g.closePath(); g.fill();
}
function water(g, w, h) {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#7FE3EA'); gr.addColorStop(1, '#2AA7B8'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; for (let k = 0; k < 26; k++) { const x = rnd() * w, y = rnd() * h, r = 6 + rnd() * 18; g.beginPath(); g.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); g.stroke(); }
}
function glowTexF(g, w, h) { const r = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,0.5)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, w, h); }

// ---------------------------------------------------------------- materials
function envOf(scene) { let E = null; scene.traverse((o) => { if (E || !o.isMesh) return; const m = o.material; if (m && !Array.isArray(m) && m.envMap && m.metalness >= 0.95) E = m.envMap; }); return E; }
function mats(scene) {
  const env = envOf(scene);
  const P = (hex, o) => new T.MeshPhysicalMaterial(Object.assign({ color: col(hex), roughness: 0.36, metalness: 0.15, clearcoat: 0.6, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.85 }, o || {}));
  const tex = (draw, w, h, rep) => { const t = canvas(w, h, draw, rep); if (rep) t.repeat.set(rep[0], rep[1]); return t; };
  const tT = tex(tiles, 256, 256, [1 / 80, 1 / 80]), tM = tex(mosaic, 128, 128, [1 / 48, 1 / 48]);
  return {
    P, env,
    chrome: new T.MeshStandardMaterial({ color: 0xF2F4F7, metalness: 1, roughness: 0.06, envMap: env, envMapIntensity: 1.2 }),
    brass: new T.MeshStandardMaterial({ color: 0xE8B04C, metalness: 0.9, roughness: 0.22, envMap: env, envMapIntensity: 1.0 }),
    tile: P('#FFFFFF', { map: tT, roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.04 }),
    tileFloor: P('#FFFFFF', { map: tT, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 }),
    wet: new T.MeshPhysicalMaterial({ color: 0x6A4A26, roughness: 0.05, clearcoat: 1, transparent: true, opacity: 0.32, envMap: env, depthWrite: false }),
    mosaic: P('#FFFFFF', { map: tM, roughness: 0.25, clearcoat: 0.8 }),
    coping: P('#1C6E8E', { roughness: 0.25, clearcoat: 0.9 }),
    red: P('#D0372A'), redDk: P('#8E2219'), cream: P('#F4ECDA', { metalness: 0.05 }), white: P('#F7F4EC', { metalness: 0.05 }),
    teal: P('#2E9C8E'), navy: P('#16305C'), blue: P('#2456A6'), gold: P('#D29A2A', { metalness: 0.6, roughness: 0.3 }),
    maple: P('#D9A35E', { roughness: 0.42, metalness: 0.02 }), dark: new T.MeshStandardMaterial({ color: 0x0B0E15, roughness: 0.7 }),
    hemp: new T.MeshStandardMaterial({ color: 0xC99A5A, roughness: 0.82 }),
    // (v3) the climbing rope, light enough to read at phone size against the blue deck (v2's hemp, unlit by the room's
    // environment, read nearly black); its knots; the cradle in the pool's lifebuoy red and white; the deck's groove
    rope: new T.MeshStandardMaterial({ color: 0xE6C68C, roughness: 0.7, envMap: env, envMapIntensity: 0.9, emissive: col('#5A3E16'), emissiveIntensity: 0.35 }),
    cradle: P('#FFFFFF', { map: (() => { const t = tex(lifeRing, 256, 32); return t; })(), roughness: 0.3, side: T.DoubleSide }),
    groove: new T.MeshStandardMaterial({ color: 0x0B1630, roughness: 0.9, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    ropeInlay: new T.MeshStandardMaterial({ map: canvas(64, 32, ropeInlay, true), roughness: 0.75, emissive: col('#FFFFFF'), emissiveMap: canvas(64, 32, ropeInlay, true), emissiveIntensity: 0.18, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    lockRed: P('#D7352A', { clearcoat: 0.9 }),
    hazard: P('#FFFFFF', { map: canvas(128, 32, hazardStripes, true), roughness: 0.35 }),
    leather: P('#2456A6', { roughness: 0.48, clearcoat: 0.35, clearcoatRoughness: 0.3, metalness: 0.02 }),
    track: P('#FFFFFF', { map: canvas(64, 256, trackLane, true), roughness: 0.62, clearcoat: 0.15, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    lockers: P('#FFFFFF', { map: tex(lockerFront, 128 * D.lockers.n, 512), roughness: 0.3 }),
    towelA: P('#FFFFFF', { map: tex(towelA, 128, 64), roughness: 0.9, clearcoat: 0, metalness: 0 }),
    towelB: P('#FFFFFF', { map: tex(towelB, 128, 64), roughness: 0.9, clearcoat: 0, metalness: 0 }),
    towelC: P('#FFFFFF', { map: tex(towelC, 128, 64), roughness: 0.9, clearcoat: 0, metalness: 0 }),
    ring: P('#FFFFFF', { map: tex(lifeRing, 256, 32), roughness: 0.35 }),
    lidTop: P('#FFFFFF', { map: tex(lidTop, 256, 256), roughness: 0.3 }),
    lidUnder: new T.MeshBasicMaterial({ map: (() => { const t = tex(lidUnder, 256, 256); t.center.set(0.5, 0.5); t.rotation = -Math.PI / 2; return t; })(), toneMapped: false, color: new T.Color(0.92, 0.92, 0.92) }),
    water: new T.MeshPhysicalMaterial({ map: tex(water, 256, 256, [1 / 40, 1 / 40]), roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.88, envMap: env, envMapIntensity: 1.2 }),
    glow: (hex, op) => new T.MeshBasicMaterial({ map: canvas(128, 128, glowTexF), color: col(hex), transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }),
  };
}

// ---------------------------------------------------------------- geometry helpers
// a smooth outline from control points: a uniform cubic B-spline (its bend changes smoothly everywhere: C2, no jump where
// two pieces meet), resampled evenly along its length. Closed, or open (its end points tripled: it starts and ends on them)
function catmull(pts, closed, n) {
  let P = pts.map((p) => [p[0], p[1], p[2] || 0]); if (!closed) P = [P[0], P[0]].concat(P, [P[P.length - 1], P[P.length - 1]]);
  const m = P.length, dense = [], at = (i) => P[((i % m) + m) % m], segs = closed ? m : m - 3;
  for (let i = 0; i < segs; i++) { const p0 = at(i), p1 = at(i + 1), p2 = at(i + 2), p3 = at(i + 3);
    for (let k = 0; k < 200; k++) { const t = k / 200, t2 = t * t, t3 = t2 * t, b0 = (1 - t) ** 3 / 6, b1 = (3 * t3 - 6 * t2 + 4) / 6, b2 = (-3 * t3 + 3 * t2 + 3 * t + 1) / 6, b3 = t3 / 6;
      dense.push([0, 1, 2].map((c) => b0 * p0[c] + b1 * p1[c] + b2 * p2[c] + b3 * p3[c])); } }
  if (!closed) dense.push(P[m - 1].slice()); else dense.push(dense[0].slice());
  const L = [0]; for (let i = 1; i < dense.length; i++) L.push(L[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1], dense[i][2] - dense[i - 1][2]));
  const tot = L[L.length - 1], out = [], N = closed ? n : n + 1; let j = 0;
  for (let k = 0; k < N; k++) { const s = tot * k / n; while (j < L.length - 2 && L[j + 1] < s) j++; const f = (s - L[j]) / Math.max(1e-9, L[j + 1] - L[j]); out.push([0, 1, 2].map((c) => dense[j][c] + (dense[j + 1][c] - dense[j][c]) * f)); }
  return out;
}
function closedCurve(pts, n) { return catmull(pts, true, n).map((p) => [p[0], p[1]]); }
function openCurve(pts, n) { return catmull(pts, false, n); }
// ear clipping (a simple polygon, no holes): triangles as index triples
function earcut2(P) {
  const n = P.length, V = []; let A = 0; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; A += a[0] * b[1] - b[0] * a[1]; }
  for (let i = 0; i < n; i++) V.push(A > 0 ? i : n - 1 - i);
  const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inT = (p, a, b, c) => cr(a, b, p) >= 0 && cr(b, c, p) >= 0 && cr(c, a, p) >= 0;
  const T = []; let guard = 0;
  while (V.length > 3 && guard++ < 20000) { let cut = false;
    for (let i = 0; i < V.length; i++) { const ia = V[(i + V.length - 1) % V.length], ib = V[i], ic = V[(i + 1) % V.length], a = P[ia], b = P[ib], c = P[ic];
      if (cr(a, b, c) <= 1e-9) continue; let ok = true;
      for (const k of V) { if (k === ia || k === ib || k === ic) continue; if (inT(P[k], a, b, c)) { ok = false; break; } }
      if (!ok) continue; T.push([ia, ib, ic]); V.splice(i, 1); cut = true; break; }
    if (!cut) break; }
  if (V.length === 3) T.push([V[0], V[1], V[2]]);
  return T;
}
// a rounded rectangle's outline (table terms), corner radius r, rotated by ang (deg) round its first corner
function rrect(x0, y0, w, d, r, ang, n) {
  const P = [], q = n || 6, a = (ang || 0) * D2R, ca = Math.cos(a), sa = Math.sin(a);
  const C = [[w - r, r, -90], [w - r, d - r, 0], [r, d - r, 90], [r, r, 180]];
  for (const [cx, cy, a0] of C) for (let k = 0; k <= q; k++) { const t = (a0 + 90 * k / q) * D2R; P.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); }
  // (u along the front, v back from it: the front's line runs (ca, sa), back up the table is (sa, -ca))
  return P.map(([u, v]) => [x0 + u * ca + v * sa, y0 + u * sa - v * ca]);
}
// a solid standing on the table: the outline (table terms) raised from h0 to h1, its top edge rounded by b (a quarter round).
// Materials: one, or [top, sides] (the top's UVs in table units, the sides' along the outline and up)
// (v2) an inset outline folds where its points stand closer than the inset to a corner (the right deck's square end: one point
// landed 2 px past the corner's own), and the triangulation then covered 2389 of its 5455: a hole in the deck. The points whose
// inset edge runs backward against its source edge are left out of the top (tri-check.js: every top now covers its area)
function unfold(P, top) { const K = P.map((_, i) => i); for (let go = true; go && K.length > 3;) { go = false;
  for (let j = 0; j < K.length; j++) { const a = K[(j + K.length - 1) % K.length], c = K[j];
    if ((P[c][0] - P[a][0]) * (top[c][0] - top[a][0]) + (P[c][1] - P[a][1]) * (top[c][1] - top[a][1]) <= 0) { K.splice(j, 1); go = true; break; } } }
  return K; }
function slab(pts, h0, h1, b, mat, G) {
  let P = pts.map((p) => [p[0], p[1]]); if (Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.01) P.pop();
  // (v2) no near-repeated points: an outline joined from two curves repeats its ends, and a zero-length edge has no normal,
  // which folded the right deck's inset top over itself and left a hole in it (tri-check: 2389 of 5455 covered)
  P = P.filter((p, i) => i === 0 || Math.hypot(p[0] - P[i - 1][0], p[1] - P[i - 1][1]) > 0.6);
  while (P.length > 3 && Math.hypot(P[0][0] - P[P.length - 1][0], P[0][1] - P[P.length - 1][1]) < 0.6) P.pop();
  { let A = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; A += p[0] * q[1] - q[0] * p[1]; } if (A < 0) P.reverse(); }
  const n = P.length, bb = Math.max(0, Math.min(b, (h1 - h0) - 0.1));
  // each vertex's outward normal (the mitre, capped)
  const N = P.map((p, i) => { const a = P[(i + n - 1) % n], c = P[(i + 1) % n];
    const e1 = [p[0] - a[0], p[1] - a[1]], e2 = [c[0] - p[0], c[1] - p[1]], l1 = Math.hypot(...e1) || 1, l2 = Math.hypot(...e2) || 1;
    const n1 = [e1[1] / l1, -e1[0] / l1], n2 = [e2[1] / l2, -e2[0] / l2]; let m = [n1[0] + n2[0], n1[1] + n2[1]]; const lm = Math.hypot(...m) || 1; m = [m[0] / lm, m[1] / lm];
    const k = Math.min(2, 1 / Math.max(0.5, m[0] * n2[0] + m[1] * n2[1])); return [m[0], m[1], k]; });
  const S = bb > 0.05 ? 5 : 0, rings = [[0, h0, 0], [0, h1 - bb, 0]];
  for (let k = 1; k <= S; k++) { const t = k / S * Math.PI / 2; rings.push([bb * (1 - Math.cos(t)), h1 - bb + bb * Math.sin(t), t]); }
  const pos = [], nor = [], uv = [], idx = [], arc = [0]; for (let i = 1; i <= n; i++) arc.push(arc[i - 1] + Math.hypot(P[i % n][0] - P[i - 1][0], P[i % n][1] - P[i - 1][1]));
  // sides: rings x (n + 1) columns (the seam doubled for its UV)
  const col = n + 1;
  rings.forEach(([ins, h, t]) => { for (let i = 0; i <= n; i++) { const p = P[i % n], m = N[i % n], x = p[0] - m[0] * m[2] * ins, y = p[1] - m[1] * m[2] * ins;
    pos.push(WX(x), h, WZ(y)); nor.push(m[0] * Math.cos(t), Math.sin(t), m[1] * Math.cos(t)); uv.push(arc[i], h); } });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) { const a = r * col + i, b2 = a + 1, c = a + col + 1, d = a + col; idx.push(a, d, b2, b2, d, c); }
  const nSide = idx.length;
  // the top: the outline inset by the round, at h1
  const base = pos.length / 3, top = P.map((p, i) => [p[0] - N[i][0] * N[i][2] * bb, p[1] - N[i][1] * N[i][2] * bb]);
  top.forEach(([x, y]) => { pos.push(WX(x), h1, WZ(y)); nor.push(0, 1, 0); uv.push(WX(x), -WZ(y)); });
  { const K = unfold(P, top); for (const [i, j, k] of earcut2(K.map((q) => top[q]))) idx.push(base + K[i], base + K[k], base + K[j]); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  // (the winding: each side quad's face normal must point out; checked on one, flipped for all if not)
  { const v = (k) => new T.Vector3(pos[3 * k], pos[3 * k + 1], pos[3 * k + 2]), a = v(idx[0]), b2 = v(idx[1]), c = v(idx[2]);
    const fn = b2.clone().sub(a).cross(c.clone().sub(a)), want = new T.Vector3(nor[3 * idx[0]], nor[3 * idx[0] + 1], nor[3 * idx[0] + 2]);
    if (fn.dot(want) < 0) { for (let i = 0; i < nSide; i += 3) { const t2 = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t2; } }
    const t0 = new T.Vector3(pos[3 * idx[nSide]], pos[3 * idx[nSide] + 1], pos[3 * idx[nSide] + 2]), t1 = v(idx[nSide + 1]), t2 = v(idx[nSide + 2]);
    if (idx.length > nSide && t1.clone().sub(t0).cross(t2.clone().sub(t0)).y < 0) for (let i = nSide; i < idx.length; i += 3) { const q = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = q; }
    g.setIndex(idx); }
  g.addGroup(nSide, idx.length - nSide, 0); g.addGroup(0, nSide, 1);
  const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; G.add(m); return m;
}
// a turned piece (profile [r, h] pairs) at (x, y)
function lathe(prof, x, y, mat, G, seg) { const g = new T.LatheGeometry(prof.map(([r, h]) => new T.Vector2(Math.max(0, r), h)), seg || 40); const m = new T.Mesh(g, mat); m.position.set(WX(x), 0, WZ(y)); m.castShadow = m.receiveShadow = true; G.add(m); return m; }
// a round rod along points (table terms [x, y, h])
function rod(P, r, mat, G, seg) { const V = P.map(([x, y, h]) => new T.Vector3(WX(x), h, WZ(y))); const m = new T.Mesh(tubeGeo(V, r, seg || 10), mat); m.castShadow = true; m.receiveShadow = true; G.add(m); return m; }
function ball(G, M, x, y, h, op) {
  const m = new T.Mesh(new T.SphereGeometry(15, 32, 20), op < 1 ? new T.MeshStandardMaterial({ color: 0xE9EDF2, metalness: 1, roughness: 0.08, envMap: M.env, transparent: true, opacity: op, depthWrite: op > 0.6 }) : M.chrome);
  m.position.set(WX(x), h + 15, WZ(y)); m.castShadow = op > 0.6; G.add(m); return m;
}
function lamp(G, M, x, y, h, r, hex, on) {
  const g = new T.Group(); g.position.set(WX(x), h, WZ(y)); G.add(g);
  const lens = new T.Mesh(new T.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), on ? new T.MeshBasicMaterial({ color: col(hex).multiplyScalar(1.15), toneMapped: false })
    : new T.MeshStandardMaterial({ color: col(hex).multiplyScalar(0.25), roughness: 0.15, envMap: M.env, envMapIntensity: 0.8 }));
  lens.scale.y = 0.6; g.add(lens);
  const rim = new T.Mesh(new T.TorusGeometry(r + 0.8, 0.9, 8, 28), M.chrome); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; g.add(rim);
  if (on) { const gl = new T.Mesh(new T.PlaneGeometry(r * 5, r * 5), M.glow(hex, 0.55)); gl.rotation.x = -Math.PI / 2; gl.position.y = r * 0.7; gl.renderOrder = 6; g.add(gl); }
  return g;
}
// parts that stand over the floor with air under them (rails, the rope, the cradle, the lid, the chair, the shower, the towel): the ball
// check tests them in true 3D; everything else is a solid from the floor up
function over(G, fn) { const n0 = G.children.length; const r = fn(); for (let i = n0; i < G.children.length; i++) G.children[i].traverse((o) => { o.userData.overhang = true; }); return r; }
// the drawing's outlines in table terms (for the curve check)
export function outlines() {
  // (dense: the curve check resamples every 0.5 by straight lines, so points further apart than that read as corners)
  const flat = (P) => P.map((p) => [Math.round(p[0] * 1000) / 1000, Math.round(p[1] * 1000) / 1000]);
  const L = D.lockers, B = D.bench;
  return { landing: { closed: true, P: flat(closedCurve(D.landing.pts, 1200)) }, deckL: { closed: true, P: flat(closedCurve(D.deckLout, 1200)) }, pier: { closed: true, P: flat(closedCurve(D.pier.pts, 1400)) }, floorTop: { closed: false, P: flat(openCurve(D.floorTop, 2400)) },
    deckR: { closed: false, P: flat(openCurve(D.deckR, 1200)) }, deckRback: { closed: false, P: flat(openCurve(D.deckRback, 900)) }, floorEdge: { closed: false, P: flat(openCurve(D.floorEdge, 2400)) },
    basin: { closed: true, P: flat(closedCurve(D.basin, 900)) },
    lockers: { closed: true, P: flat(rrect(L.x0, L.y0, L.n * L.w, L.d, 9, L.ang, 48)) },
    bench: { closed: true, P: flat(rrect(B.x0 + 2, B.y1 - 1, B.x1 - B.x0 - 4, B.y1 - B.y0 - 2, 9, 0, 48)) } };
}
// the rope's run (rail 2) as table points, from s0 to s1
const ropeAt = (A, s) => A.SIM.railPos(A.SIM.ROPE, s);

// ---------------------------------------------------------------- the build
export const STATES = { carved: { carveOnly: true } };
for (const o of ['A', 'B']) Object.assign(STATES, { [o + 'shut']: { opt: o, way: 0, lit: 1 }, [o + 'opening']: { opt: o, way: 0.5 }, [o + 'open']: { opt: o, way: 1 },
  [o + 'run']: { opt: o, way: 1, strobe: true }, [o + 'phoneshut']: { opt: o, way: 0, lit: 1, phoneRail: 2 }, [o + 'phone']: { opt: o, way: 1, phoneRail: 2 } });
Object.assign(STATES, { shut: STATES.Ashut, open: STATES.Aopen });
export async function build(A, state) {
  const st = Object.assign({ way: 0, lit: 1, strobe: false, arrive: -1, ballAt: null, carry: 0 }, typeof state === 'string' ? STATES[state] : state || {});
  const { scene } = A.r3d.measure.three(), M = mats(scene);
  if (document.fonts) { try { await document.fonts.load('800 40px AscentInter'); } catch (_) {} }
  const mine = (o) => { let p = o; while (p) { if (p.userData && p.userData.organic) return true; p = p.parent; } return false; };
  for (const o of scene.children.filter((c) => c.userData && c.userData.organic)) scene.remove(o);
  // 1. TODAY OUT: the grey bar (and the throat's two posts), wall to wall; the navy trunk under today's always-open rope hatch
  // at the deck's corner; today's hemp rope (redrawn by state); the pool's arrival lid (always open: redrawn flush)
  const big = (span) => (o) => { if (mine(o)) return true; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld); return Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > span; };
  // (the drain's one-way gate across the throat, y 2012, stays: the footbath is built round it)
  const PD = DECKR(), PLd = closedCurve(D.deckLout, 48), PP = closedCurve(D.pier.pts, 64);
  const cut = [carve(scene, (x, y, h) => y > 1983.5 && y < 2016.5 && h > -1.5 && h < 66 && !(x > 266 && x < 334), mine),
    carve(scene, (x, y, h) => x > 14 && x < 100 && y > 1974 && y < 2034 && h > 60 && h < 160, big(150)),
    carve(scene, (x, y, h) => ((x > 250 && x < 272) || (x > 328 && x < 350)) && y > 1970 && y < 2030 && h > -1.5 && h < 70, big(150)),
    // (v2) what of today's stood up through the decks (the long clear tube's top, the pool's right inlane wall's end): the part
    // of it inside a deck's or the pier's outline, above that deck's top, goes; it now runs in under the deck
    carve(scene, (x, y, h) => y > 1930 && y < 2060 && x > 100 && h > D.deckH - 1 && h < 140 && ((inPoly(PD, x, y) || inPoly(PLd, x, y)) || (h > D.pier.h - 1 && inPoly(PP, x, y))), mine)];
  if (st.carveOnly) return { cut: cut.map((c) => c.tris) };
  let hid = 0;
  scene.traverse((o) => { if (!o.isMesh || mine(o)) return; const m = o.material; if (!m || Array.isArray(m) || !m.color) return;
    const hx = m.color.getHexString(); if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (hx === 'c99a5a' && b.min.x + 300 < 60 && b.max.z + 1500 > 2100) { o.visible = false; hid++; } });      // (today's hemp rope, cup to hatch)
  // (v3) the ROPE cup's dark hole decal (it lies over the hole at the deck's height and would hide the cradle sitting in it)
  // and the kicker's red plate under the deck there (the cradle stands in for it: its spring kicks the ball back while shut)
  { const k = A.SIM.SAUCERS[A.SIM.ROPE_K]; scene.traverse((o) => { if (!o.isMesh || mine(o) || !o.visible) return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
      const cx = (b.min.x + b.max.x) / 2 + 300, cy = (b.min.z + b.max.z) / 2 + 1500;
      if (Math.hypot(cx - k.x, cy - k.y) < 3 && b.max.y - b.min.y < 0.6 && b.max.x - b.min.x > 30 && b.max.x - b.min.x < 42 && b.min.y > 76 && b.max.y < 84 && !(o.material && o.material.blending === T.AdditiveBlending)) { o.visible = false; hid++; }
      if (Math.hypot(cx - k.x, cy - k.y) < 3 && o.geometry.type === 'TorusGeometry' && o.material && o.material.color && o.material.color.getHexString() === '8a5a14') { o.visible = false; hid++; }   // (its gold ring: the cradle's rim takes its place)
      if (Math.hypot(cx - k.x, cy - k.y) < 14 && b.max.y < 82 && b.min.y > 55 && b.max.x - b.min.x < 22 && o.material && !Array.isArray(o.material) && o.material.color && o.material.color.getHexString() === 'c0352a') { o.visible = false; hid++; } }); }
  // the pool's arrival hatch's lid (render3d FND.hatch, 'rope hatch' at (117, 1711)): its hinge group, hidden; ours is drawn
  scene.traverse((o) => { if (o.isGroup && !mine(o) && Math.abs(o.position.x - WX(117 - 20)) < 1.5 && Math.abs(o.position.z - WZ(1711)) < 1.5 && o.position.y < 8) { o.visible = false; hid++; } });
  const G = new T.Group(); G.userData.organic = true; scene.add(G);
  const parts = {};
  // 2. THE POOL'S DECK: its tiled top at the flipper house's height, its edge a soft bullnose of blue coping over a mosaic face,
  // in two pieces either side of the footbath; its edge toward the gym the uneven line (D.deckL, D.deckR)
  const dh = D.deckH;
  { const L = closedCurve(D.deckLout, 72);
    parts.deckL = slab(L, 0, dh + 0.4, 5, [M.tile, M.mosaic], G);
    rod(L.concat([L[0]]).filter((p) => p[1] > 1986 || p[0] > 240).map(([x, y]) => [x, y, dh + 0.2]), 3.2, M.coping, G, 8); }
  { const R = DECKR();
    parts.deckR = slab(R, 0, dh + 0.4, 5, [M.tile, M.mosaic], G); }
  // the coping: a blue bullnose rod along each edge, just inside it
  { const e = openCurve(D.deckR.map(([x, y]) => [x, y - 2.5, dh + 0.2]), 60).filter((p) => p[0] < 440); rod(e, 3.2, M.coping, G); }
  // the pier: the deck's right corner risen, round, tiled, its coping round its top
  { const PR = D.pier, out = closedCurve(PR.pts, 72);
    parts.pier = slab(out, 0, PR.h, 7, [M.tile, M.mosaic], G);
    rod(out.concat([out[0]]).map(([x, y]) => [x, y, PR.h - 2.5]), 3.2, M.coping, G, 8); }

  // the floor where the bar stood (both rooms' floors are at 0): the pool's wet tiles, ending on the gym's wood along an
  // uneven edge (flush: the ball rolls over it); the wet prints of feet from the footbath out onto the gym's boards
  { const top = openCurve(D.floorTop.map(([x, y]) => [x, y, 0]), 160).map(([x, y]) => [x, y]);
    const edge = openCurve(D.floorEdge.map(([x, y]) => [x, y, 0]), 160).map(([x, y]) => [x, y]);
    const out = top.concat(edge.slice().reverse());
    const fl = slab(out, -0.6, 0.12, 0, M.tileFloor, G); fl.castShadow = false;
    const prints = [[286, 2058, -0.2], [314, 2068, 0.15], [294, 2082, -0.1], [320, 2096, 0.2], [304, 2110, 0.05]];
    prints.forEach(([x, y, a], k) => { const m = new T.Mesh(new T.CircleGeometry(4.2, 20), M.wet); m.scale.set(1, 1.75, 1); m.rotation.x = -Math.PI / 2; m.rotation.z = a; m.position.set(WX(x), 0.18, WZ(y)); m.renderOrder = 4; G.add(m);
      const t = new T.Mesh(new T.CircleGeometry(2.2, 16), M.wet); t.rotation.x = -Math.PI / 2; t.position.set(WX(x + Math.sin(a) * 9), 0.18, WZ(y - 9.5)); t.renderOrder = 4; G.add(t); }); }
  // 3. THE LANDING AND THE ROPE HATCH (the deck's corner, reaching furthest down into the gym, over its blue deck's corner)
  const Hc = D.hatch, LD = D.landing;
  { const out = closedCurve(LD.pts, 64);
    parts.landing = slab(out, 0, LD.h, 7, [M.tile, M.mosaic], G);
    // its rim's blue coping, a band of mosaic round its face
    rod(out.concat([out[0]]).map(([x, y]) => [x, y, LD.h - 2.5]), 3, M.coping, G, 8); }
  // the hatch: a brass rim, its mouth (dark shut; the pool's light open), its lid on a hinge at the far (pool) side
  const glowK = st.way;
  { const H = Hc.h, rim = lathe([[Hc.r, H - 4], [Hc.r, H + 1.6], [Hc.r + 2, H + 3], [Hc.R - 2, H + 2.6], [Hc.R, H + 0.6], [Hc.R + 0.6, H - 1]], Hc.x, Hc.y, M.brass, G, 64);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3; const rv = new T.Mesh(new T.SphereGeometry(1.1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome); rv.position.set(WX(Hc.x + Math.cos(a) * (Hc.R - 3)), H + 2.8, WZ(Hc.y + Math.sin(a) * (Hc.R - 3))); G.add(rv); }
    const well = new T.Mesh(new T.CylinderGeometry(Hc.r - 0.2, Hc.r - 0.2, 30, 48, 1, true), glowK > 0 ? new T.MeshBasicMaterial({ color: col('#7FE8F0').multiplyScalar(0.3 + 0.8 * glowK), side: T.BackSide, toneMapped: false }) : new T.MeshStandardMaterial({ color: 0x0E141C, side: T.BackSide, roughness: 0.8 }));
    well.position.set(WX(Hc.x), H - 14, WZ(Hc.y)); G.add(well);
    const fl = new T.Mesh(new T.CircleGeometry(Hc.r - 0.2, 48), glowK > 0 ? new T.MeshBasicMaterial({ color: col('#C8FBFF').multiplyScalar(0.4 + 0.9 * glowK), toneMapped: false }) : new T.MeshStandardMaterial({ color: 0x070A10 }));
    fl.rotation.x = -Math.PI / 2; fl.position.set(WX(Hc.x), H - 26, WZ(Hc.y)); G.add(fl);
    if (glowK > 0) { const gl = new T.Mesh(new T.PlaneGeometry(Hc.R * 3.4, Hc.R * 3.4), M.glow('#7FE8F0', 0.45 * glowK)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(Hc.x), H + 6, WZ(Hc.y)); gl.renderOrder = 6; G.add(gl);
    }
    // the lid: hinged at the far side, swinging up and back over the pool (its underside, the arrow, toward the gym)
    const hinge = new T.Group(); hinge.position.set(WX(Hc.x), H + 3.2, WZ(Hc.y - Hc.r - 2)); G.add(hinge); hinge.name = 'organicLid'; hinge.userData.overhang = true;
    const lid = new T.Group(); lid.position.set(0, 0, Hc.r + 2); hinge.add(lid);
    const disc = new T.Mesh(new T.CylinderGeometry(Hc.r + 2.6, Hc.r + 2.6, 2.6, 56), [new T.MeshPhysicalMaterial({ color: col('#1C7C7E'), roughness: 0.3, metalness: 0.4, envMap: M.env }), M.lidTop, M.lidUnder]);
    disc.position.y = 1.3; disc.castShadow = true; lid.add(disc);
    const lr = new T.Mesh(new T.TorusGeometry(Hc.r + 1.9, 1.2, 8, 56), M.brass); lr.rotation.x = Math.PI / 2; lr.position.y = 2.7; lid.add(lr);
    const wh = new T.Mesh(new T.TorusGeometry(Hc.r * 0.42, 1.1, 8, 36), M.red); wh.rotation.x = Math.PI / 2; wh.position.y = 3.6; lid.add(wh);
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) { const sp = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, Hc.r * 0.84, 8), M.red); sp.rotation.z = Math.PI / 2; sp.rotation.y = a; sp.position.y = 3.6; lid.add(sp); }
    const hub = new T.Mesh(new T.SphereGeometry(2.4, 16, 10), M.chrome); hub.position.y = 3.8; hub.scale.y = 0.6; lid.add(hub);
    const pin = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, Hc.r * 1.2, 14), M.brass); pin.rotation.z = Math.PI / 2; hinge.add(pin);
    hinge.rotation.x = -st.way * 112 * D2R;
    // (v4: the mission lamps moved to the channel's mouth) a ring of bulbs round the rim, lit when the way is open
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; lamp(G, M, Hc.x + Math.cos(a) * (Hc.R + 4.5), Hc.y + Math.sin(a) * (Hc.R + 4.5), LD.h + 0.3, 1.6, st.way > 0 ? '#9FF6FF' : '#FFD9A0', st.way > 0 ? (k % 2 === 0 || st.way >= 1) : false); }
  }
  // the pool's ladder rails: two chrome grab rails arching over the hatch, from the landing's back down to its nose (the
  // ball rides up between them, 18 clear each side; v2: centred on the rope's own line over the deck, x 46, not the mouth's 49:
  // the ball check, its NaN mended, found the left rail 2 into the riding ball)
  over(G, () => { for (const x of [Hc.x - 24, Hc.x + 18]) {
    const P = openCurve([[x, 1972, LD.h], [x, 1978, LD.h + 30], [x, 1992, LD.h + 44], [x, 2006, LD.h + 40], [x + 0.5, 2014, LD.h + 22], [x + 1, 2016, LD.h + 2]], 40);
    rod(P, 2.3, M.chrome, G, 12);
    for (const p of [P[0], P[P.length - 1]]) lathe([[0, p[2] - 0.5], [4.2, p[2] - 0.5], [4.2, p[2] + 1.2], [2.6, p[2] + 2.4], [0, p[2] + 2.4]], p[0], p[1], M.chrome, G, 24);
  } });
  // 4. THE WAY UP (v4, 2026-12-11): A CHANNEL the ball rolls along, seen whole from the first second, from its mouth to the
  // hatch; then (4b) the bubbles over its run under the pool's floor to the arrival lid. ONE piece: a running-track-red floor
  // with its white lane lines, padded blue leather walls (the gym's mats), a chrome rail along each wall's top; wide at the
  // mouth, tapering; where it runs over the deck, high enough that a deck ball passes under it (the deck's own ramp rule,
  // RAMP_CLEAR 38), on chrome posts. LOCKED AT ITS MOUTH: a barrier gate across it (chrome bars under a red-and-white padded
  // rail), a red lamp on its post, the room's two mission lamps beside it. Done: the gate falls flat, the lamp and the mission
  // lamps go green, the chevrons down the channel's floor light, the hatch's lid swings open. The way stays open.
  const CH = D.chan[st.opt || 'A'];
  const HMg = await import('/tools/vpinball/junctions/measure2.js'), HG = HMg.hmap(scene, 0, 330, 1990, 2700, 2, (o) => !mine(o));
  const cpts = openCurve(CH.pts, 240);
  const cs = [0]; for (let i = 1; i < cpts.length; i++) cs.push(cs[i - 1] + Math.hypot(cpts[i][0] - cpts[i - 1][0], cpts[i][1] - cpts[i - 1][1]));
  const cL = cs[cs.length - 1], hwAt = (s) => lerp(CH.w0, CH.w1, ss(0, CH.taper, s));
  const tan = (i) => { const a = cpts[Math.max(0, i - 1)], b = cpts[Math.min(cpts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const WH = 13;   // the walls stand this far over the channel's floor
  { // the body: one closed profile swept along the line (outer foot, wall, rounded top, inner face, floor, and back)
    const prof = (hw) => [[-(hw + 7), -6], [-(hw + 7), WH - 2], [-(hw + 5.5), WH + 1.5], [-(hw + 2), WH + 2.5], [-hw, WH], [-hw, 0], [hw, 0], [hw, WH], [hw + 2, WH + 2.5], [hw + 5.5, WH + 1.5], [hw + 7, WH - 2], [hw + 7, -6]];
    const np = prof(10).length, pos = [], idx = [], fpos = [], fuv = [], fidx = [];
    cpts.forEach((p, i) => { const [tx, ty] = tan(i), nx = -ty, ny = tx, hw = hwAt(cs[i]);
      for (const [u, h] of prof(hw)) pos.push(WX(p[0] + nx * u), p[2] + h, WZ(p[1] + ny * u));
      for (const u of [-hw, hw]) { fpos.push(WX(p[0] + nx * u), p[2] + 0.25, WZ(p[1] + ny * u)); fuv.push(u < 0 ? 0 : 1, cs[i] / 24); } });
    for (let i = 1; i < cpts.length; i++) { for (let k = 0; k < np; k++) { const a = (i - 1) * np + k, b = (i - 1) * np + (k + 1) % np, c = i * np + k, d = i * np + (k + 1) % np; idx.push(a, c, b, b, c, d); }
      const f = (i - 1) * 2; fidx.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); }
    // the end caps (the mouth's and the top's), so no edge is open
    for (const i of [0, cpts.length - 1]) { const o = pos.length / 3, [tx, ty] = tan(i), p = cpts[i]; pos.push(WX(p[0]), p[2] + 2, WZ(p[1])); for (let k = 0; k < np; k++) idx.push(o, i * np + k, i * np + (k + 1) % np); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const body = new T.Mesh(g, M.leather); body.material.side = T.DoubleSide; body.castShadow = true; body.receiveShadow = true; body.userData.channel = true; G.add(body);
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(fuv, 2)); fg.setIndex(fidx); fg.computeVertexNormals();
    const fl = new T.Mesh(fg, M.track); fl.material.side = T.DoubleSide; fl.receiveShadow = true; fl.userData.channel = true; G.add(fl);
    // a chrome rail along each wall's top
    for (const sd of [-1, 1]) rod(cpts.map((p, i) => { const [tx, ty] = tan(i), hw = hwAt(cs[i]) + 3.6; return [p[0] - ty * hw * sd, p[1] + tx * hw * sd, p[2] + WH + 3]; }), 1.4, M.chrome, G, 8).userData.channel = true;
    // its posts, every ~55, where it stands clear of what is under it
    for (let s = 30; s < cL - 20; s += 55) { const i = cs.findIndex((v) => v >= s), p = cpts[i], gz = HG.at(p[0], p[1]); if (p[2] - 6 - gz < 8 || gz > 60) continue;   // (over the deck it is carried from the left wall: no post where a deck ball rolls)
      const [tx, ty] = tan(i), hw = hwAt(s);
      for (const sd of [-1, 1]) { const x = p[0] - ty * (hw + 3.5) * sd, y = p[1] + tx * (hw + 3.5) * sd, g0 = HG.at(x, y);
        if (p[2] - 6 - g0 < 8) continue; const m = new T.Mesh(new T.CylinderGeometry(1.9, 2.3, p[2] - 6 - g0, 12), M.chrome); m.position.set(WX(x), (p[2] - 6 + g0) / 2, WZ(y)); m.castShadow = true; m.userData.channel = true; G.add(m);
        lathe([[0, g0], [3.6, g0], [3.6, g0 + 1.2], [2.4, g0 + 2.2], [0, g0 + 2.2]], x, y, M.chrome, G, 16); } }
    // the chevrons down its floor, pointing up the channel: painted (shut), lit (open)
    const on = st.way >= 1;
    for (let s = 34; s < cL - 18; s += 30) { const i = cs.findIndex((v) => v >= s), p = cpts[i], [tx, ty] = tan(i), a = Math.atan2(ty, tx);
      const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-5, -7, 0, -1, -7, 0, 6, 0, 0, 2, 0, 0, -1, 7, 0, -5, 7, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
      const m = new T.Mesh(cg, on ? new T.MeshBasicMaterial({ color: col('#FFE9A6'), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }) : new T.MeshStandardMaterial({ color: 0xE9D9C4, roughness: 0.6, transparent: true, opacity: 0.55, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      m.rotation.x = -Math.PI / 2; m.rotation.z = -a; m.position.set(WX(p[0]), p[2] + 0.6, WZ(p[1])); m.renderOrder = 4; G.add(m);
      if (on) { const gl = new T.Mesh(new T.PlaneGeometry(26, 26), M.glow('#FFD27A', 0.5)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(p[0]), p[2] + 1.2, WZ(p[1])); gl.renderOrder = 6; G.add(gl); } }
  }
  // THE LOCK at the mouth: a barrier gate, hinged at the floor along the mouth; shut it stands across the channel, done it
  // falls flat (st.way 0.5: half down) outward toward the player
  over(G, () => { const p = cpts[2], [tx, ty] = tan(2), hw = hwAt(cs[2]), a = Math.atan2(ty, tx), H = 38, on = st.way > 0;
    const base = new T.Group(); base.position.set(WX(p[0]), p[2], WZ(p[1])); base.rotation.y = -a - Math.PI / 2; G.add(base);   // (local x across the mouth, local z down toward the player)
    const gate = new T.Group(); base.add(gate); gate.scale.setScalar(1.25); gate.rotation.x = lerp(-48, 88, Math.min(1, st.way)) * D2R;   // (shut it leans back up the channel, its face to the player's eye; done it falls flat toward the player)
    const span = 2 * hw - 1;
    const bar = new T.Mesh(new T.CylinderGeometry(4, 4, span, 18), M.lockRed); bar.rotation.z = Math.PI / 2; bar.position.y = H; bar.castShadow = true; gate.add(bar);
    for (const u of [-0.33, 0, 0.33]) { const wb = new T.Mesh(new T.CylinderGeometry(4.15, 4.15, span * 0.12, 18), M.white); wb.rotation.z = Math.PI / 2; wb.position.set(u * span, H, 0); gate.add(wb); }
    const nb = Math.max(4, Math.round(span / 9));
    for (let k = 0; k < nb; k++) { const x = -span / 2 + span * (k + 0.5) / nb, b = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, H, 10), M.chrome); b.position.set(x, H / 2, 0); b.castShadow = true; gate.add(b); }
    { const bd = new T.Mesh(new T.BoxGeometry(span, 15, 2.4), [M.chrome, M.chrome, M.chrome, M.chrome, M.hazard, M.hazard]); bd.position.set(0, H - 12, 0.5); bd.castShadow = true; gate.add(bd); }
    const foot = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, span, 12), M.chrome); foot.rotation.z = Math.PI / 2; foot.position.y = 1.2; gate.add(foot);
    // its two posts, on the walls' tops, and the lamp on the left one: red shut, green open
    for (const sd of [-1, 1]) { const po = new T.Mesh(new T.CylinderGeometry(2.4, 2.8, H + 8, 14), M.chrome); po.position.set(sd * (hw + 3.6), (H + 8) / 2, 0); po.castShadow = true; base.add(po); }
    const lc = on ? '#3EE07A' : '#FF2A1A';
    const lampM = new T.Mesh(new T.SphereGeometry(9, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: col(lc), toneMapped: false })); lampM.position.set(-(hw + 3.6), H + 8, 0); base.add(lampM);
    const gl = new T.Mesh(new T.PlaneGeometry(130, 130), M.glow(lc, 1)); gl.position.set(-(hw + 3.6), H + 12, 2); gl.lookAt(new T.Vector3(-(hw + 3.6), H + 112, 60)); gl.renderOrder = 7; base.add(gl);
    // the padlock, the plainest lock there is: hung on the gate's middle shut; done, it lies open on the floor beside the mouth
    { const lk = new T.Group(); const body = new T.Mesh(T.RoundedBoxGeometry ? new T.RoundedBoxGeometry(22, 20, 7, 2, 2.5) : new T.BoxGeometry(22, 20, 7), M.brass); body.castShadow = true; lk.add(body);
      const kh = new T.Mesh(new T.CylinderGeometry(1.4, 1.4, 0.8, 12), new T.MeshStandardMaterial({ color: 0x2A1E0C })); kh.rotation.x = Math.PI / 2; kh.position.set(0, -1.5, 3.2); lk.add(kh);
      const sh = new T.Mesh(new T.TorusGeometry(7, 2.2, 10, 24, Math.PI), M.chrome); sh.position.y = on ? 15 : 10; lk.add(sh);
      if (!on) { lk.position.set(0, H - 14, 6); gate.add(lk); } else { lk.position.set(hw + 16, 3.5, -10); lk.rotation.x = -Math.PI / 2; base.add(lk); } }
    const cap = new T.Mesh(new T.CylinderGeometry(9.4, 9.4, 1.6, 20), M.chrome); cap.position.set(-(hw + 3.6), H + 8, 0); base.add(cap);
    // the shot's arrow, an insert in the floor in front of the mouth pointing into it (red shut, green open, glowing)
    { const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute([0, 0, -16, -13, 0, 12, 13, 0, 12], 3)); ag.setIndex([0, 1, 2]); ag.computeVertexNormals();
      const am = new T.Mesh(ag, new T.MeshBasicMaterial({ color: col(on ? '#3EE07A' : '#FF3B22'), toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      const ax = p[0] - tx * 34, ay = p[1] - ty * 34; am.position.set(WX(ax), HG.at(ax, ay) + 0.4, WZ(ay)); am.rotation.y = -a - Math.PI / 2; am.renderOrder = 4; G.add(am);
      const ag2 = new T.Mesh(new T.PlaneGeometry(70, 70), M.glow(on ? '#3EE07A' : '#FF3B22', 0.55)); ag2.rotation.x = -Math.PI / 2; ag2.position.set(WX(ax), HG.at(ax, ay) + 1, WZ(ay)); ag2.renderOrder = 6; G.add(ag2); }
    // the room's two mission lamps beside the mouth (amber: passed; green: open)
    const nOn = on ? 2 : st.lit;
    for (let k = 0; k < 2; k++) { const lx = p[0] + (-ty) * (hw + 17 + k * 15) + tx * -6, ly = p[1] + tx * (hw + 17 + k * 15) + ty * -6; lamp(G, M, lx, ly, HG.at(lx, ly) + 0.5, 6.5, on ? '#5FE39A' : '#FFB43C', k < nOn); }
  });
  if (st.strobe) { [0.08, 0.22, 0.36, 0.5, 0.64, 0.78, 0.92].forEach((f, i) => { const s = f * cL, i_ = cs.findIndex((v) => v >= s), p = cpts[i_]; ball(G, M, p[0], p[1], p[2], 0.16 + 0.5 * i / 7); }); }
  const sTop = (() => { for (let s = 0; s < A.SIM.ROPE.L; s += 2) if (ropeAt(A, s)[1] < Hc.y + 22) return s; return 0; })();
  // 4b. THE ROUTE UNDER THE POOL'S FLOOR (v3): a row of round glass bubbles set flush in the pool's floor over the rope's run
  // from the hatch to the arrival lid (dim glass shut; lit aqua, open)
  // (each set into whatever top it passes under: the pool's floor, the left flipper house's art top at 36, the KICK sling's)
  { const HM = await import('/tools/vpinball/junctions/measure2.js'), HB = HM.hmap(scene, 40, 200, 1690, 1960, 1, (o) => !mine(o)), PL = closedCurve(D.landing.pts, 48);
    let last = -1e9; for (let s = sTop + 40; s < A.SIM.ROPE.L - 20; s += 2) { const p = ropeAt(A, s); if (inPoly(PL, p[0], p[1]) || Math.hypot(p[0] - 117, p[1] - 1711) < 24 || s - last < 15) continue; last = s;
      const zt = HB.at(p[0], p[1]); if (zt > 40) continue; const z = zt + 0.35, on = st.way > 0;
      const m = new T.Mesh(new T.CircleGeometry(5.6, 28), on ? new T.MeshBasicMaterial({ color: col('#B8FBFF'), toneMapped: false }) : new T.MeshStandardMaterial({ color: 0x2E8FA4, emissive: col('#1E6E80'), emissiveIntensity: 0.5, roughness: 0.1, envMap: M.env, envMapIntensity: 1.4 }));
      m.rotation.x = -Math.PI / 2; m.position.set(WX(p[0]), z, WZ(p[1])); m.renderOrder = 5; G.add(m);
      const rg = new T.Mesh(new T.TorusGeometry(6.1, 0.7, 6, 28), M.brass); rg.rotation.x = Math.PI / 2; rg.position.set(WX(p[0]), zt + 0.05, WZ(p[1])); G.add(rg);   // (flush: 0.65 proud at most)
      if (on) { const gl = new T.Mesh(new T.PlaneGeometry(20, 20), M.glow('#7FE8F0', 0.45)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(p[0]), z + 0.6, WZ(p[1])); gl.renderOrder = 6; G.add(gl); } } }
  if (st.phoneRail != null) window.__junction = { S: { camRail: [A.SIM.RAILS.indexOf(A.SIM.ROPE), st.phoneRail] } };

  // 5. THE LOCKERS (the gym's), three, at an angle on the blue deck: red enamel, louvres, numbers, a chrome handle each,
  // a towel over the third
  { const L = D.lockers, a = L.ang * D2R, W = L.n * L.w;
    const out = rrect(L.x0, L.y0, W, L.d, 9, L.ang, 8);
    const body = slab(out, 0, L.base + L.h, 3, M.redDk, G);
    // the fronts: a thin panel with the doors painted on, just proud of the body's face
    const fx = (u) => [L.x0 + Math.cos(a) * u, L.y0 + Math.sin(a) * u];
    { const g = new T.PlaneGeometry(W - 3, L.h - 6), m = new T.Mesh(g, M.lockers); const [cx, cy] = fx(W / 2); m.position.set(WX(cx - Math.sin(a) * 0.8), L.base + L.h / 2, WZ(cy + Math.cos(a) * 0.8)); m.lookAt(m.position.clone().add(new T.Vector3(-Math.sin(a), 0, Math.cos(a)))); G.add(m); }
    // the top: a rounded cornice, a gold band
    slab(rrect(L.x0 - 1.5, L.y0 + 1.5, W + 3, L.d + 3, 8, L.ang, 6), L.base + L.h - 1, L.base + L.h + 4, 2, M.red, G);
    rod([0, 0.5, 1].map((f) => { const [x, y] = fx(-1 + f * (W + 2)); return [x - Math.sin(a) * 1.6, y + Math.cos(a) * 1.6, L.base + L.h + 1.5]; }), 1.3, M.gold, G, 8);
    for (let k = 0; k < L.n; k++) { const [hx, hy] = fx((k + 0.78) * L.w); rod([[hx, hy + 2.2, L.base + L.h * 0.36], [hx, hy + 3.6, L.base + L.h * 0.39], [hx, hy + 3.6, L.base + L.h * 0.52], [hx, hy + 2.2, L.base + L.h * 0.55]], 0.9, M.chrome, G, 8); }
    // the towel over the third door: draped over the top and down its front
    { const [tx, ty] = fx(2.45 * L.w), Pp = [[tx, ty - 22, L.base + L.h + 4], [tx, ty - 6, L.base + L.h + 5.5], [tx, ty + 2, L.base + L.h + 1], [tx, ty + 3.4, L.base + L.h - 16]];
      const cv = openCurve(Pp, 20); const w = 15, g = new T.BufferGeometry(), pos = [], uv = [], idx = [];
      cv.forEach(([x, y, h], i) => { for (const s of [-1, 1]) { pos.push(WX(x + Math.cos(a) * w / 2 * s), h + 0.9, WZ(y + Math.sin(a) * w / 2 * s)); uv.push((s + 1) / 2, i / (cv.length - 1)); } if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const tw = new T.Mesh(g, M.towelA); tw.material = tw.material.clone(); tw.material.side = T.DoubleSide; tw.castShadow = true; tw.userData.overhang = true; G.add(tw); }
    parts.lockers = body;
  }
  // 6. THE BENCH (the gym's): maple slats on a red plinth; folded towels stacked at its left end, one rolled
  { const B = D.bench, s = B.seat, bcx = (B.x0 + B.x1) / 2, bcy = (B.y0 + B.y1) / 2;
    const BV = new T.Group(); BV.position.set(WX(bcx), 0, WZ(bcy)); BV.rotation.y = -(B.ang || 0) * D2R; G.add(BV);
    const BG = new T.Group(); BG.position.set(-WX(bcx), 0, -WZ(bcy)); BV.add(BG);
    slab(rrect(B.x0 + 2, B.y1 - 1, B.x1 - B.x0 - 4, B.y1 - B.y0 - 2, 9, 0, 8), 0, s - 5, 2, M.red, BG);
    for (let k = 0; k < 4; k++) { const y0 = B.y0 + 1 + k * (B.y1 - B.y0 - 1) / 4; slab(rrect(B.x0, y0 + (B.y1 - B.y0 - 1) / 4 - 0.8, B.x1 - B.x0, (B.y1 - B.y0 - 1) / 4 - 1.2, 1.5, 0, 3), s - 5, s, 1.4, M.maple, BG); }
    const stack = [[M.towelB, 6], [M.towelA, 5.5], [M.towelC, 5.5]]; let h = s;
    stack.forEach(([m, th], k) => { const o = slab(rrect(B.x0 + 4 + k * 0.8, B.y1 - 3 - k * 0.5, 22, 15, 4, 0, 4), h, h + th, 2.4, m, BG); h += th; });
    const roll = new T.Mesh(new T.CylinderGeometry(4.6, 4.6, 20, 20), M.towelB); roll.rotation.z = Math.PI / 2; roll.position.set(WX(B.x1 - 12), s + 4.6, WZ(B.y0 + 11)); roll.castShadow = true; BG.add(roll);
    parts.bench = true;
  }
  // 7. THE FOOTBATH (the drain, kept open: the pool's ball falls through it into the gym): a sunk tiled basin, its water, two
  // rounded tiled kerbs (the throat's walls) and a low chrome rail at each kerb's top
  { const F = D.foot;
    const wat = slab(closedCurve(D.basin, 80), 0.02, 0.2, 0, M.water, G); wat.renderOrder = 3; wat.castShadow = false;
    for (const [xa, xb] of [[F.x0 - F.kerb, F.x0], [F.x1, F.x1 + F.kerb]]) {
      slab(rrect(xa, F.y1, xb - xa, F.y1 - F.y0 + 6, (xb - xa) / 2 - 0.2, 0, 6), 0, F.kh, 3, [M.tile, M.mosaic], G);
      rod([[(xa + xb) / 2, F.y0 + 2, F.kh + 0.5], [(xa + xb) / 2, F.y0 + 2, F.kh + 12], [(xa + xb) / 2, F.y0 + 10, F.kh + 16], [(xa + xb) / 2, F.y1 - 8, F.kh + 16], [(xa + xb) / 2, F.y1 - 2, F.kh + 10], [(xa + xb) / 2, F.y1 - 1, F.kh + 0.5]], 1.5, M.chrome, G, 10);
    }
  }
  // 8. THE SHOWER (the pool's): a chrome column on the tongue of deck, its goose-neck reaching over the footbath, a round
  // rose, a red pull ring
  over(G, () => { const S = D.shower, h0 = D.deckH;
    lathe([[0, h0], [7, h0], [7.4, h0 + 1.2], [5, h0 + 2.6], [3, h0 + 4], [2.6, h0 + 5], [0, h0 + 5]], S.x, S.y, M.chrome, G, 32);
    const [hx, hy, hh] = S.head;
    const P = openCurve([[S.x, S.y, h0 + 3], [S.x, S.y, S.top - 30], [S.x, S.y - 1, S.top - 6], [S.x - 8, S.y - 3, S.top + 2], [S.x - 20, S.y - 4, S.top - 1], [hx + 4, hy, hh + 3]], 60);
    rod(P, 2.5, M.chrome, G, 12);
    const rose = lathe([[0, -1], [9, -1], [9.6, 0.4], [6, 3.2], [2.6, 5], [0, 5.2]], hx, hy, M.chrome, G, 36); rose.position.y = hh;
    const pr = new T.Mesh(new T.TorusGeometry(3, 0.9, 8, 24), M.red); pr.position.set(WX(S.x - 6), S.top - 46, WZ(S.y + 3)); pr.rotation.y = 0.4; G.add(pr);
    rod([[S.x - 2, S.y + 1, S.top - 26], [S.x - 6, S.y + 3, S.top - 43]], 0.5, M.chrome, G, 6);
  });
  // 9. THE LIFEGUARD'S CHAIR (the pool's), set back up on the deck's corner: white legs splayed, a red seat and back, a red
  // cross on the back's white panel (toward the gym), a ladder up its far side, its life ring hung on its right
  over(G, () => { const C = D.chair, h0 = C.h0, s = C.seat, hw = C.w / 2, hd = C.d / 2;
    // (turned to watch the pool: up the table and toward its middle, so none of its edges runs across the table)
    const PV = new T.Group(); PV.position.set(WX(C.x), 0, WZ(C.y)); PV.rotation.y = C.turn * D2R; G.add(PV);
    const CG = new T.Group(); CG.position.set(-WX(C.x), 0, -WZ(C.y)); PV.add(CG);
    const legs = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (const [sx, sy] of legs) rod([[C.x + sx * (hw + 4), C.y + sy * (hd + 4), h0], [C.x + sx * (hw - 2), C.y + sy * (hd - 3), s - 2]], 2.6, M.white, CG, 12);
    for (const [sx, sy] of legs) lathe([[0, h0], [4.6, h0], [4.6, h0 + 2], [0, h0 + 2]], C.x + sx * (hw + 4), C.y + sy * (hd + 4), M.chrome, CG, 16);
    // braces
    for (const sy of [-1, 1]) rod([[C.x - hw - 2, C.y + sy * (hd + 2), h0 + 40], [C.x + hw + 2, C.y + sy * (hd + 2), h0 + 40]], 1.6, M.white, CG, 8);
    for (const sx of [-1, 1]) rod([[C.x + sx * (hw + 2), C.y - hd - 2, h0 + 40], [C.x + sx * (hw + 2), C.y + hd + 2, h0 + 40]], 1.6, M.white, CG, 8);
    for (let k = 0; k < 4; k++) rod([[C.x - hw + 2, C.y - hd - 3 + k * 0.4, h0 + 14 + k * 18], [C.x + hw - 2, C.y - hd - 3 + k * 0.4, h0 + 14 + k * 18]], 1.4, M.chrome, CG, 8);
    slab(rrect(C.x - hw, C.y + hd, C.w, C.d, 6, 0, 5), s - 2, s + 4, 2.4, M.red, CG);
    // the back: a white panel with the red cross, standing at the chair's gym side, leaning back
    { const g = new T.Group(); g.position.set(WX(C.x), s + 2, WZ(C.y + hd - 2)); g.rotation.x = 0.28; CG.add(g);
      // (its face an arch, no straight top edge: a flat slab of that shape stood upright, 6 thick)
      const face = [[-hw, 6], [-hw + 6, 0], [hw - 6, 0], [hw, 6], [hw, 36], [hw * 0.6, 44], [0, 48], [-hw * 0.6, 44], [-hw, 36]];
      const pan = slab(closedCurve(face, 72).map(([u, w]) => [u + 300, 1500 - w]), 0, 6, 2, M.white, g); pan.rotation.x = Math.PI / 2;
      const cross = new T.Group(); g.add(cross);
      for (const [w, h] of [[22, 7], [7, 22]]) { const m = new T.Mesh(new T.BoxGeometry(w, h, 1.2), M.red); m.position.set(0, 24, 6.6); cross.add(m); }
      rod([[300 - hw - 2, 1503, 0], [300 - hw - 2, 1503, 48], [300 + hw + 2, 1503, 48], [300 + hw + 2, 1503, 0]].map(([x, y, h]) => [x, y, h]), 1.8, M.white, g, 8); }
    // the life ring, hung on the chair's left legs (toward the table's middle: in sight on the phone)
    { const ring = new T.Mesh(new T.TorusGeometry(10, 3.6, 16, 48), M.ring); ring.position.set(WX(C.x - hw - 10), h0 + 50, WZ(C.y + 6)); ring.rotation.y = Math.PI / 2 + 0.3; ring.rotation.x = 0.2; ring.castShadow = true; CG.add(ring);
      rod([[C.x - hw - 6, C.y + 6, h0 + 62], [C.x - hw - 10, C.y + 6, h0 + 64]], 1, M.brass, CG, 6); }
  });
  // 10. THE ARRIVAL (the pool's brass hatch above its left sling, (117, 1711)): a lid that lies FLUSH in its ring (today's stands
  // open for good, a post in the pool's play). arrive 0..1: the ball comes up, the lid springs up and back, bubbles; then the
  // lid drops shut again, and the ball has gone down the left inlane to the left flipper
  { const ax = 117, ay = 1711, ar = 13.5, k = st.arrive;
    const hinge = new T.Group(); hinge.position.set(WX(ax), 3.2, WZ(ay - ar - 1)); G.add(hinge);
    const lid = new T.Group(); lid.position.set(0, 0, ar + 1); hinge.add(lid);
    const disc = new T.Mesh(new T.CylinderGeometry(ar + 1.5, ar + 1.5, 1.8, 48), [new T.MeshPhysicalMaterial({ color: col('#1C7C7E'), roughness: 0.3, metalness: 0.4, envMap: M.env }), M.lidTop, M.lidUnder]);
    disc.position.y = 0.9; lid.add(disc);
    const lr = new T.Mesh(new T.TorusGeometry(ar + 0.9, 0.9, 8, 48), M.brass); lr.rotation.x = Math.PI / 2; lr.position.y = 1.9; lid.add(lr);
    hinge.rotation.x = k > 0 && k < 1 ? -Math.sin(Math.min(1, k) * Math.PI) * 105 * D2R : 0;
    if (k > 0 && k < 1) {
      ball(G, M, ax + 1, ay + 6, -2 + 8 * Math.sin(k * Math.PI), 1);
      for (let i = 0; i < 14; i++) { const b = new T.Mesh(new T.SphereGeometry(1 + rnd() * 2.2, 12, 8), new T.MeshPhysicalMaterial({ color: 0xDFFBFF, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.55, envMap: M.env })); b.position.set(WX(ax - 10 + rnd() * 22), 8 + rnd() * 36, WZ(ay - 8 + rnd() * 20)); G.add(b); }
      const gl = new T.Mesh(new T.PlaneGeometry(70, 70), M.glow('#9FF6FF', 0.5)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(ax), 4, WZ(ay)); gl.renderOrder = 6; G.add(gl);
      // where it goes: down the left inlane to the left flipper (the strobe: the game's own path, measured; st.arrivePath)
      for (const [i, p] of (st.arrivePath || []).entries()) ball(G, M, p[0], p[1], 0, 0.16 + 0.5 * i / (st.arrivePath.length || 1));
    }
  }
  // (the drawing's own report)
  window.__organic = { D, front: front(), cut, hid, state: st };
  return { cut: cut.map((c) => c.tris), hid };
}
