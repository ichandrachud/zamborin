// THE ROOMS' JUNCTIONS, ORGANIC (junction-organic, 2026-12-11): the game's own build of the joins the owner approved as
// drawings (tools/vpinball/junctions-organic/organic.js, option B). render3d.js imports it and calls buildGymPool() once the
// scene is built (after its merge), and the handle's update() every frame.
//
// THE GYM / POOL JOIN: no grey bar across the table. The pool's tiled deck comes down to meet the gym along an uneven edge,
// and the changing room stands on that edge, one piece from each room after another, each at its own height: the LANDING
// round the hatch (the way up) in the deck's corner, the gym's LOCKERS, a BENCH with towels, the FOOTBATH (the drain, the
// only gap), the pool's SHOWER on a tongue of deck, the LIFEGUARD'S CHAIR up on the pier. Their fronts are the gym's ceiling
// (play.js GP.border).
// THE WAY UP is THE LEFT RAMP (play.js CHAN): a channel the ball rolls along, seen whole from the first second, from its
// mouth left of the climbing ramp up the left wall to the hatch in the landing; then under the pool's floor (glass bubbles
// over its run) to a flush brass lid over the pool's left sling. LOCKED AT ITS MOUTH: a striped barrier (no padlock since 2026-12-11), a
// red lamp on its post (the room's mission lamps beside it are render3d's GATE lamps). Earned: the barrier falls, the lamp
// goes green, the chevrons light, the hatch's lid swings open; it stays open.
import * as T from './assets/three-r186.min.js';

const WX = (x) => x - 300, WZ = (y) => y - 1500, D2R = Math.PI / 180;
const col = (h) => new T.Color(h);
const lerp = (a, b, t) => a + (b - a) * t;
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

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
function inPoly(P, x, y) { let w = false; const n = P.length; if (!n) return w; let b = P[n - 1], bu = b[1] > y; for (let i = 0; i < n; i++) { const a = P[i], au = a[1] > y; if (au !== bu && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) w = !w; b = a; bu = au; } return w; }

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
function hazardYK(g, w, h) { g.fillStyle = '#16181C'; g.fillRect(0, 0, w, h); g.fillStyle = '#F7C21F'; for (let x = -h; x < w + h; x += 24) { g.beginPath(); g.moveTo(x, h); g.lineTo(x + 12, h); g.lineTo(x + 12 + h, 0); g.lineTo(x + h, 0); g.closePath(); g.fill(); } }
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

// ---------------------------------------------------------------- from the drawing tool (junctions/model.js, measure2.js)
export function tubeGeo(P, r, seg, closed) {
  const pos = [], nor = [], idx = [], n = P.length, ring = seg || 12;
  const tan = P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)]; return b.clone().sub(a).normalize(); });
  let nrm = new T.Vector3(0, 1, 0); if (Math.abs(nrm.dot(tan[0])) > 0.9) nrm.set(1, 0, 0);
  nrm.sub(tan[0].clone().multiplyScalar(nrm.dot(tan[0]))).normalize();
  for (let i = 0; i < n; i++) {
    if (i) { const ax = tan[i - 1].clone().cross(tan[i]); const s = ax.length(); if (s > 1e-6) { ax.normalize(); const an = Math.atan2(s, tan[i - 1].dot(tan[i])); nrm.applyAxisAngle(ax, an); } }
    const bin = tan[i].clone().cross(nrm).normalize();
    for (let k = 0; k <= ring; k++) { const a = k / ring * Math.PI * 2, c = Math.cos(a), s = Math.sin(a);
      const d = nrm.clone().multiplyScalar(c).add(bin.clone().multiplyScalar(s)); pos.push(P[i].x + d.x * r, P[i].y + d.y * r, P[i].z + d.z * r); nor.push(d.x, d.y, d.z); }
  }
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < ring; k++) { const a = i * (ring + 1) + k, b = a + ring + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

// ---------------------------------------------------------------- THE JOIN'S ANSWERS, READY MADE (2026-12-22, phone speed: a trial)
// Two helpers take most of a join's build: carve() asks every corner of every part near the bar whether it goes, and hmap() lays
// every part near the join onto a grid of heights, of which a few places are asked. Their answers never change while the code does
// not, so they come in a small file (baked/joins.json, made by tools/vpinball/look/bake-joins.mjs) and are only put in place here.
// The file carries the versions of play.js, render3d.js and this file (?v=): any other version, a switch in the address, a scene
// that does not count the same, or no file in time, and everything is worked out here as before. ?bake=0: always worked out.
// ANY change to the build means a new ?v= (as ever), and then the bake is made again; until it is, the game is only slower.
const BufAttr = Object.getPrototypeOf(T.Float32BufferAttribute);      // (three's own is not in the trimmed bundle)
const BK = { data: null, cur: null, rec: null, used: {} };
const SEARCH = typeof location !== 'undefined' ? location.search : '';
export const bakeKey = () => { const v = (n) => { const e = document.querySelector('script[src*="/' + n + '?"]'); return e ? (/[?&]v=(\w+)/.exec(e.getAttribute('src')) || [])[1] : '?'; };
  return [v('play.js'), v('render3d.js'), (/[?&]v=(\w+)/.exec(import.meta.url) || [])[1]].join('/'); };
if (typeof document !== 'undefined' && typeof fetch === 'function') {
  if (/[?&]bake=rec(&|$)/.test(SEARCH)) BK.rec = self.__bakeRec = { key: bakeKey(), joins: {} };
  else if (new URLSearchParams(SEARCH).size === 0 || [...new URLSearchParams(SEARCH).keys()].every((k) => /^(harness|start|embed|r|utm_\w+)$/.test(k)))
    fetch(new URL('./baked/joins.json?v=1', import.meta.url).href).then((q) => (q.ok ? q.json() : null)).then((d) => { if (d && d.key === bakeKey()) BK.data = d.joins; }, () => {});
}
// (between these two, the join's carve and hmap calls take their answers in the order they come)
const bakeOn = (name) => { BK.cur = BK.rec ? (BK.rec.joins[name] = { carve: [], hmap: [] }) : BK.data && BK.data[name] ? { carve: BK.data[name].carve.slice(), hmap: BK.data[name].hmap.slice() } : null; BK.name = name; };
const bakeOff = () => { BK.cur = null; if (typeof self !== 'undefined') self.__bakeUsed = BK.used; };
const bakeSaid = (what, hit) => { const u = BK.used[BK.name] || (BK.used[BK.name] = {}); u[what + (hit ? ' read' : ' worked out')] = (u[what + (hit ? ' read' : ' worked out')] || 0) + 1; };
const bakeList = (scene) => { const L = []; scene.traverse((o) => { if (o.isMesh || o.isInstancedMesh) L.push(o); }); return L; };
const cornersOf = (o) => { const g = o.geometry; return !g || !g.attributes || !g.attributes.position ? 0 : g.index ? g.index.count : g.attributes.position.count; };
const bakeSum = (L) => { let n = 0; for (const o of L) n += cornersOf(o) + (o.isInstancedMesh ? o.count : 0); return n; };
const emptied = (o) => { const g0 = new T.BufferGeometry(); g0.setAttribute('position', o.geometry.attributes.position); g0.setIndex([]); o.geometry = g0; };
// the baked carve put in place: per part [its number, its corners, 0 emptied | [first, how many, ...] triangles out | { i: [instances] }]
function carveBaked(scene, B) {
  const L = bakeList(scene); if (L.length !== B.n || bakeSum(L) !== B.sum) return null;
  for (const [i, n] of B.parts) if (!L[i] || cornersOf(L[i]) !== n) return null;
  for (const [i, n, w] of B.parts) { const o = L[i], g = o.geometry;
    if (w === 0) { emptied(o); continue; }
    if (w.i) { const m = new T.Matrix4(), z = new T.Vector3(0, 0, 0); for (const k of w.i) { o.getMatrixAt(k, m); m.scale(z); o.setMatrixAt(k, m); } o.instanceMatrix.needsUpdate = true; continue; }
    let out = 0; for (let k = 1; k < w.length; k += 2) out += w[k];
    // (the type setIndex would choose from a plain list: by the largest number in it)
    const keep = new Uint32Array(n - out * 3), I = g.index ? g.index.array : null; let at = 0, from = 0, top = 0;
    const take = (a, b) => { for (let k = a; k < b; k++) { const q = I ? I[k] : k; keep[at++] = q; if (q > top) top = q; } };
    for (let k = 0; k < w.length; k += 2) { take(from, w[k] * 3); from = (w[k] + w[k + 1]) * 3; } take(from, n);
    if (!g.boundingBox) g.computeBoundingBox();
    const g2 = g.clone(); g2.setIndex(new BufAttr(top >= 65535 ? keep : new Uint16Array(keep), 1)); o.geometry = g2; }
  return Object.assign({}, B.out);
}

// ---------------------------------------------------------------- taking today's slab out
// Every triangle of every part (not a floor, not the ball) whose three corners all stand inside `inside(x, y, h)` (table terms)
// is dropped; a part left with none is hidden. Instanced parts: an instance whose centre is inside is shrunk to nothing.

// TAKING TODAY'S BAR OUT (the drawing tool's carve, with a box first): every triangle of every part (not a floor, not ours)
// whose three corners all stand inside `inside(x, y, h)` (table terms) is dropped; a part left with none is emptied. Parts whose
// box misses `box` [x0, x1, y0, y1] are not read at all.
function carve(scene, inside, keep, box) {
  if (BK.cur && !BK.rec) { const B = BK.cur.carve.shift(), got = B && carveBaked(scene, B); bakeSaid('carve', got); if (got) return got; BK.cur = null; }      // (one that does not fit: the rest of this join is worked out too)
  const R = BK.rec && BK.cur ? { all: bakeList(scene), parts: [] } : null; if (R) { R.n = R.all.length; R.sum = bakeSum(R.all); }
  const note = (o, n, w) => { if (R) R.parts.push([R.all.indexOf(o), n, w]); };
  const v = new T.Vector3(), out = { tris: 0, meshes: 0, inst: 0 };
  const list = []; scene.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && !(keep && keep(o))) list.push(o); });
  const none = (o) => { note(o, cornersOf(o), 0); const g0 = new T.BufferGeometry(); g0.setAttribute('position', o.geometry.attributes.position); g0.setIndex([]); o.geometry = g0; out.meshes++; };
  for (const o of list) {
    const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.boundingBox) g.computeBoundingBox();
    o.updateMatrixWorld(true);
    if (o.isInstancedMesh) {
      const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(), gone = []; let any = false;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); m.decompose(p, q, s);
        if (inside(p.x + 300, p.z + 1500, p.y)) { o.getMatrixAt(i, m); m.scale(new T.Vector3(0, 0, 0)); o.setMatrixAt(i, m); any = true; gone.push(i); out.inst++; } }
      if (any) { o.instanceMatrix.needsUpdate = true; note(o, cornersOf(o), { i: gone }); } continue;
    }
    const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (box && (bb.max.x + 300 < box[0] || bb.min.x + 300 > box[1] || bb.max.z + 1500 < box[2] || bb.min.z + 1500 > box[3])) continue;
    // (the floors: wide, flat and at the floor: kept whole)
    if (bb.max.y - bb.min.y < 2.5 && bb.max.y < 2 && (bb.max.x - bb.min.x) * (bb.max.z - bb.min.z) > 20000) continue;
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
    const asked = new Uint8Array(P.count);      // (0 not asked, 1 outside, 2 inside: a corner is shared by about six triangles)
    const at = (k) => { let q = asked[k]; if (!q) { v.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); q = asked[k] = inside(v.x + 300, v.z + 1500, v.y) ? 2 : 1; } return q === 2; };
    const corners = [[bb.min.x, bb.min.z, bb.min.y], [bb.max.x, bb.max.z, bb.max.y], [bb.min.x, bb.max.z, bb.min.y], [bb.max.x, bb.min.z, bb.max.y]];
    if (corners.every(([x, z, y]) => inside(x + 300, z + 1500, y))) { none(o); continue; }
    const keepI = [], runs = []; let cut = 0;
    for (let t = 0; t < n; t += 3) {
      const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2;
      if (at(a) && at(b) && at(c)) { cut++; const z = runs.length; if (z && runs[z - 2] + runs[z - 1] === t / 3) runs[z - 1]++; else runs.push(t / 3, 1); continue; }
      keepI.push(a, b, c);
    }
    if (!cut) continue;
    out.tris += cut;
    if (!keepI.length) { none(o); continue; }
    note(o, n, runs); const g2 = g.clone(); g2.setIndex(keepI); o.geometry = g2;
  }
  if (R) BK.cur.carve.push({ n: R.n, sum: R.sum, parts: R.parts, out });
  return out;
}
// THE TOP SURFACE over a box (the drawing tool's hmap): every visible solid triangle laid onto a grid, the highest kept
// (baked, 2026-12-22: only the squares the join asks for, [square, height, ...]; asked for another, the whole map is worked out)
export function hmap(scene, x0, x1, y0, y1, res, only) {
  if (!BK.cur) return hmapLive(scene, x0, x1, y0, y1, res, only);
  const W = Math.ceil((x1 - x0) / res), H = Math.ceil((y1 - y0) / res), sq = (x, y) => { const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; };
  if (BK.rec) { const live = hmapLive(scene, x0, x1, y0, y1, res, only), R = { box: [x0, x1, y0, y1, res], at: [] }, had = new Set(); BK.cur.hmap.push(R);
    return { at: (x, y) => { const z = live.at(x, y), k = sq(x, y); if (k >= 0 && !had.has(k)) { had.add(k); R.at.push(k, z); } return z; } }; }
  const B = BK.cur.hmap.shift(); if (!B || B.box.join() !== [x0, x1, y0, y1, res].join()) { bakeSaid('hmap', false); return hmapLive(scene, x0, x1, y0, y1, res, only); }
  bakeSaid('hmap', true); scene.updateMatrixWorld(true);
  const Q = new Map(); for (let k = 0; k < B.at.length; k += 2) Q.set(B.at[k], B.at[k + 1]); let live = null; const name = BK.name;
  return { at: (x, y) => { const k = sq(x, y); if (k < 0) return -1; const z = Q.get(k); if (z !== undefined) return z; if (!live) { BK.name = name; bakeSaid('hmap', false); live = hmapLive(scene, x0, x1, y0, y1, res, only); } return live.at(x, y); } };
}
function hmapLive(scene, x0, x1, y0, y1, res, only) {
  const v = new T.Vector3();
  const skip = (o) => { if (o.userData && o.userData.decal) return true; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.visible === false) return true;
    if (m.blending === T.AdditiveBlending) return true; if (m.transparent && m.opacity < 0.5) return true; if (m.colorWrite === false) return true; return false; };
  const visibleUp = (o) => { let p = o; while (p) { if (p.visible === false) return false; p = p.parent; } return true; };
  const W = Math.ceil((x1 - x0) / res), H = Math.ceil((y1 - y0) / res), h = new Float32Array(W * H).fill(-1);
  const put = (x, y, z) => { const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res); if (i < 0 || j < 0 || i >= W || j >= H) return; const k = j * W + i; if (z > h[k]) h[k] = z; };
  scene.updateMatrixWorld(true);
  const list = []; scene.traverse((o) => { if (!(o.isMesh || o.isInstancedMesh) || !o.geometry || !o.geometry.attributes.position) return; if (!visibleUp(o) || skip(o)) return; if (only && !only(o)) return; list.push(o); });
  const side = (px, py, pz, qx, qy, qz) => { const L = Math.hypot(qx - px, qy - py), n = Math.max(1, Math.ceil(L / (res / 2)));
    for (let s = 0; s <= n; s++) { const t = s / n; put(px + (qx - px) * t, py + (qy - py) * t, pz + (qz - pz) * t); } };
  const tri = (wp, a, b, c) => {
    const ax = wp[a], ay = wp[a + 1], az = wp[a + 2], bx = wp[b], by = wp[b + 1], bz = wp[b + 2], cx = wp[c], cy = wp[c + 1], cz = wp[c + 2];
    const bx0 = Math.min(ax, bx, cx), bx1 = Math.max(ax, bx, cx), by0 = Math.min(ay, by, cy), by1 = Math.max(ay, by, cy);
    if (bx1 < x0 || bx0 > x1 || by1 < y0 || by0 > y1) return;
    side(ax, ay, az, bx, by, bz); side(bx, by, bz, cx, cy, cz); side(cx, cy, cz, ax, ay, az);
    const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-6) return;
    const i0 = Math.max(0, Math.floor((bx0 - x0) / res)), i1 = Math.min(W - 1, Math.floor((bx1 - x0) / res)), j0 = Math.max(0, Math.floor((by0 - y0) / res)), j1 = Math.min(H - 1, Math.floor((by1 - y0) / res));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = x0 + (i + 0.5) * res, py = y0 + (j + 0.5) * res;
      const l1 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, l2 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue; const z = l1 * az + l2 * bz + l3 * cz, k = j * W + i; if (z > h[k]) h[k] = z; }
  };
  for (const o of list) {
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
    const ms = []; if (o.isInstancedMesh) { const m = new T.Matrix4(); for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); ms.push(m.clone().premultiply(o.matrixWorld)); } } else ms.push(o.matrixWorld);
    for (const M of ms) {
      const bb = g.boundingBox.clone().applyMatrix4(M); if (bb.max.x + 300 < x0 || bb.min.x + 300 > x1 || bb.max.z + 1500 < y0 || bb.min.z + 1500 > y1) continue;
      const wp = new Float32Array(P.count * 3); for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(M); wp[k * 3] = v.x + 300; wp[k * 3 + 1] = v.z + 1500; wp[k * 3 + 2] = v.y; }
      const Q = I && !I.isInterleavedBufferAttribute ? I.array : null;
      for (let t = 0; t < n; t += 3) if (Q) tri(wp, Q[t] * 3, Q[t + 1] * 3, Q[t + 2] * 3); else if (I) tri(wp, I.getX(t) * 3, I.getX(t + 1) * 3, I.getX(t + 2) * 3); else tri(wp, t * 3, t * 3 + 3, t * 3 + 6);
    }
  }
  return { at: (x, y) => { const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res); return i < 0 || j < 0 || i >= W || j >= H ? -1 : h[j * W + i]; } };
}
// a lamp whose state the frame sets: a domed lens (dim glass, or lit in a colour) in a chrome rim, its glow on the floor
function alamp(G, M, x, y, h, r) {
  const g = new T.Group(); g.position.set(WX(x), h, WZ(y)); G.add(g);
  const mat = new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
  const lens = new T.Mesh(new T.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat); lens.scale.y = 0.6; g.add(lens);
  const rim = new T.Mesh(new T.TorusGeometry(r + 0.8, 0.9, 8, 28), M.chrome); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; g.add(rim);
  const gl = new T.Mesh(new T.PlaneGeometry(r * 5, r * 5), M.glow('#FFFFFF', 0)); gl.rotation.x = -Math.PI / 2; gl.position.y = r * 0.7; gl.renderOrder = 6; g.add(gl);
  return { set(hex, on) { mat.color.set(hex).multiplyScalar(on ? 1.15 : 0.25); gl.material.color.set(hex); gl.material.opacity = on ? 0.55 : 0; } };
}

// the mission lamps' places at the left ramp's mouth (render3d's GATE lamps, the gym's first and second mission and its test):
// the two missions' on its right, the test's on its left, on the floor, as the drawing has them
export function mouthLamps(SIM) {
  const r = SIM.CHAN, p = SIM.railPos(r, 6), t = r.t0, nx = -t[1], ny = t[0], hw = r.hwAt(6);
  return [[hw + 17, 1], [hw + 32, 1], [hw + 10, -1]].map(([o, sd]) => [p[0] + nx * o * sd - t[0] * 6, p[1] + ny * o * sd - t[1] * 6]);
}

// BUILD the gym / pool join into the game's scene. Returns { update(way, arrive) }: way 0..1, the barrier's fall (render3d's
// eased GATE_DROP; 1 open); arrive 0..1 through the ball's coming up at the pool's lid (or < 0)
export function buildGymPool(scene, SIM) { bakeOn('gympool'); try { return gymPool(scene, SIM); } finally { bakeOff(); } }
function gymPool(scene, SIM) {
  const t0 = performance.now();
  const M = mats(scene);
  const mine = (o) => { let p = o; while (p) { if (p.userData && p.userData.organic) return true; p = p.parent; } return false; };
  const big = (span) => (o) => { if (mine(o)) return true; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld); return Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > span; };
  // 1. TODAY OUT: the grey bar (and the throat's two posts), wall to wall, but for the drain's own one-way gate across the throat;
  // what of today's stood up through the decks (the long clear tube's top, the pool's right inlane wall's end)
  const PD = DECKR(), PLd = closedCurve(D.deckLout, 48), PP = closedCurve(D.pier.pts, 64);
  const cut = [carve(scene, (x, y, h) => y > 1983.5 && y < 2016.5 && h > -1.5 && h < 66 && !(x > 266 && x < 334), mine, [-60, 660, 1983, 2017]),
    carve(scene, (x, y, h) => x > 14 && x < 100 && y > 1974 && y < 2034 && h > 60 && h < 160, big(150), [14, 100, 1974, 2034]),
    carve(scene, (x, y, h) => ((x > 250 && x < 272) || (x > 328 && x < 350)) && y > 1970 && y < 2030 && h > -1.5 && h < 70, big(150), [250, 350, 1970, 2030]),
    carve(scene, (x, y, h) => y > 1930 && y < 2060 && x > 100 && h > D.deckH - 1 && h < 140 && ((inPoly(PD, x, y) || inPoly(PLd, x, y)) || (h > D.pier.h - 1 && inPoly(PP, x, y))), mine, [100, 660, 1930, 2060])];
  const G = new T.Group(); G.userData.organic = true; G.name = 'junctionGymPool'; scene.add(G);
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
      const t = new T.Mesh(new T.CircleGeometry(2.2, 16), M.wet); t.rotation.x = -Math.PI / 2; t.position.set(WX(x + Math.sin(a) * 9), 0.18, WZ(y - 9.5)); t.renderOrder = 4; G.add(t); }); }  // 3. THE LANDING AND THE HATCH (the deck's corner, reaching furthest down into the gym)
  const Hc = D.hatch, LD = D.landing;
  { const out = closedCurve(LD.pts, 64);
    parts.landing = slab(out, 0, LD.h, 7, [M.tile, M.mosaic], G);
    rod(out.concat([out[0]]).map(([x, y]) => [x, y, LD.h - 2.5]), 3, M.coping, G, 8); }
  const U = { bulbs: [] };
  { const H = Hc.h; lathe([[Hc.r, H - 4], [Hc.r, H + 1.6], [Hc.r + 2, H + 3], [Hc.R - 2, H + 2.6], [Hc.R, H + 0.6], [Hc.R + 0.6, H - 1]], Hc.x, Hc.y, M.brass, G, 64);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3; const rv = new T.Mesh(new T.SphereGeometry(1.1, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome); rv.position.set(WX(Hc.x + Math.cos(a) * (Hc.R - 3)), H + 2.8, WZ(Hc.y + Math.sin(a) * (Hc.R - 3))); G.add(rv); }
    // its well and floor: dark shut, the pool's light open (the frame sets their colour)
    U.wellM = new T.MeshBasicMaterial({ color: 0x070A10, side: T.BackSide, toneMapped: false });
    const well = new T.Mesh(new T.CylinderGeometry(Hc.r - 0.2, Hc.r - 0.2, 30, 48, 1, true), U.wellM); well.position.set(WX(Hc.x), H - 14, WZ(Hc.y)); G.add(well);
    U.floorM = new T.MeshBasicMaterial({ color: 0x070A10, toneMapped: false });
    const fl = new T.Mesh(new T.CircleGeometry(Hc.r - 0.2, 48), U.floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(WX(Hc.x), H - 26, WZ(Hc.y)); G.add(fl);
    U.hglow = new T.Mesh(new T.PlaneGeometry(Hc.R * 3.4, Hc.R * 3.4), M.glow('#7FE8F0', 0)); U.hglow.rotation.x = -Math.PI / 2; U.hglow.position.set(WX(Hc.x), H + 6, WZ(Hc.y)); U.hglow.renderOrder = 6; G.add(U.hglow);
    // the lid: hinged at the far side, swinging up and back over the pool (its underside, the arrow, toward the gym)
    const hinge = new T.Group(); hinge.position.set(WX(Hc.x), H + 3.2, WZ(Hc.y - Hc.r - 2)); G.add(hinge);
    const lid = new T.Group(); lid.position.set(0, 0, Hc.r + 2); hinge.add(lid);
    const disc = new T.Mesh(new T.CylinderGeometry(Hc.r + 2.6, Hc.r + 2.6, 2.6, 56), [new T.MeshPhysicalMaterial({ color: col('#1C7C7E'), roughness: 0.3, metalness: 0.4, envMap: M.env }), M.lidTop, M.lidUnder]);
    disc.position.y = 1.3; disc.castShadow = true; lid.add(disc);
    const lr = new T.Mesh(new T.TorusGeometry(Hc.r + 1.9, 1.2, 8, 56), M.brass); lr.rotation.x = Math.PI / 2; lr.position.y = 2.7; lid.add(lr);
    const wh = new T.Mesh(new T.TorusGeometry(Hc.r * 0.42, 1.1, 8, 36), M.red); wh.rotation.x = Math.PI / 2; wh.position.y = 3.6; lid.add(wh);
    for (const a of [0, Math.PI / 3, -Math.PI / 3]) { const sp = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, Hc.r * 0.84, 8), M.red); sp.rotation.z = Math.PI / 2; sp.rotation.y = a; sp.position.y = 3.6; lid.add(sp); }
    const hub = new T.Mesh(new T.SphereGeometry(2.4, 16, 10), M.chrome); hub.position.y = 3.8; hub.scale.y = 0.6; lid.add(hub);
    const pin = new T.Mesh(new T.CylinderGeometry(1.7, 1.7, Hc.r * 1.2, 14), M.brass); pin.rotation.z = Math.PI / 2; hinge.add(pin);
    U.hatchHinge = hinge;
    // a ring of bulbs round the rim: warm and dark shut, lit aqua open
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; U.bulbs.push(alamp(G, M, Hc.x + Math.cos(a) * (Hc.R + 4.5), Hc.y + Math.sin(a) * (Hc.R + 4.5), LD.h + 0.3, 1.6)); }
  }
  // the pool's ladder rails: two chrome grab rails arching over the hatch, from the landing's back down to its nose (the
  // ball rides up between them, 18 clear each side; v2: centred on the rope's own line over the deck, x 46, not the mouth's 49:
  // the ball check, its NaN mended, found the left rail 2 into the riding ball)
  over(G, () => { for (const x of [Hc.x - 24, Hc.x + 18]) {
    const P = openCurve([[x, 1972, LD.h], [x, 1978, LD.h + 30], [x, 1992, LD.h + 44], [x, 2006, LD.h + 40], [x + 0.5, 2014, LD.h + 22], [x + 1, 2016, LD.h + 2]], 40);
    rod(P, 2.3, M.chrome, G, 12);
    for (const p of [P[0], P[P.length - 1]]) lathe([[0, p[2] - 0.5], [4.2, p[2] - 0.5], [4.2, p[2] + 1.2], [2.6, p[2] + 2.4], [0, p[2] + 2.4]], p[0], p[1], M.chrome, G, 24);
  } });  // 4. THE WAY UP: THE LEFT RAMP, along the game's own rail (SIM.CHAN: its floor's line and height), from its mouth to where it
  // runs onto the landing (the ball rolls on over the landing's top into the hatch). ONE piece: a running-track-red floor with
  // its white lane lines, padded blue leather walls (the gym's mats), a chrome rail along each wall's top; wide at the mouth,
  // tapering; over the deck high enough that a deck ball passes under it (RAMP_CLEAR), on chrome posts below the deck
  const C = SIM.CHAN, HG = hmap(scene, 0, 330, 1990, 2700, 2, (o) => !mine(o));
  const cpts = [], cs = []; for (let i = 0; i < C.n; i++) { if (C.Y[i] < 2028) break; cpts.push([C.X[i], C.Y[i], C.Z[i]]); cs.push(C.S[i]); }
  const cL = cs[cs.length - 1], hwAt = (s) => C.hwAt(s);
  const tan = (i) => { const a = cpts[Math.max(0, i - 1)], b = cpts[Math.min(cpts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const WH = 13;   // the walls stand this far over the channel's floor
  U.chev = []; U.chevOff = new T.MeshStandardMaterial({ color: 0xE9D9C4, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  U.chevOn = new T.MeshBasicMaterial({ color: col('#FFE9A6'), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  { const prof = (hw) => [[-(hw + 7), -6], [-(hw + 7), WH - 2], [-(hw + 5.5), WH + 1.5], [-(hw + 2), WH + 2.5], [-hw, WH], [-hw, 0], [hw, 0], [hw, WH], [hw + 2, WH + 2.5], [hw + 5.5, WH + 1.5], [hw + 7, WH - 2], [hw + 7, -6]];
    const np = prof(10).length, pos = [], idx = [], fpos = [], fuv = [], fidx = [];
    cpts.forEach((p, i) => { const [tx, ty] = tan(i), nx = -ty, ny = tx, hw = hwAt(cs[i]);
      for (const [u, h] of prof(hw)) pos.push(WX(p[0] + nx * u), p[2] + h, WZ(p[1] + ny * u));
      for (const u of [-hw, hw]) { fpos.push(WX(p[0] + nx * u), p[2] + 0.25, WZ(p[1] + ny * u)); fuv.push(u < 0 ? 0 : 1, cs[i] / 24); } });
    for (let i = 1; i < cpts.length; i++) { for (let k = 0; k < np; k++) { const a = (i - 1) * np + k, b = (i - 1) * np + (k + 1) % np, c = i * np + k, d = i * np + (k + 1) % np; idx.push(a, c, b, b, c, d); }
      const f = (i - 1) * 2; fidx.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); }
    for (const i of [0, cpts.length - 1]) { const o = pos.length / 3, p = cpts[i]; pos.push(WX(p[0]), p[2] + 2, WZ(p[1])); for (let k = 0; k < np; k++) idx.push(o, i * np + k, i * np + (k + 1) % np); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const body = new T.Mesh(g, M.leather); body.material.side = T.DoubleSide; body.castShadow = true; body.receiveShadow = true; G.add(body);
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(fuv, 2)); fg.setIndex(fidx); fg.computeVertexNormals();
    const fl = new T.Mesh(fg, M.track); fl.material.side = T.DoubleSide; fl.receiveShadow = true; G.add(fl);
    for (const sd of [-1, 1]) rod(cpts.map((p, i) => { const [tx, ty] = tan(i), hw = hwAt(cs[i]) + 3.6; return [p[0] - ty * hw * sd, p[1] + tx * hw * sd, p[2] + WH + 3]; }), 1.4, M.chrome, G, 8);
    // its posts (play.js CHAN.posts: where it stands clear of the floor, below the deck)
    for (const [x, y, z] of C.posts || []) { const g0 = Math.max(0, HG.at(x, y)); if (z - 6 - g0 < 8) continue;
      const m = new T.Mesh(new T.CylinderGeometry(1.9, 2.3, z - 6 - g0, 12), M.chrome); m.position.set(WX(x), (z - 6 + g0) / 2, WZ(y)); m.castShadow = true; G.add(m);
      lathe([[0, g0], [3.6, g0], [3.6, g0 + 1.2], [2.4, g0 + 2.2], [0, g0 + 2.2]], x, y, M.chrome, G, 16); }
    // the chevrons down its floor, pointing up the channel: painted (shut), lit (open)
    for (let s = 34; s < cL - 18; s += 30) { const i = cs.findIndex((v) => v >= s), p = cpts[i], [tx, ty] = tan(i), a = Math.atan2(ty, tx);
      const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-5, -7, 0, -1, -7, 0, 6, 0, 0, 2, 0, 0, -1, 7, 0, -5, 7, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
      const m = new T.Mesh(cg, U.chevOff); m.rotation.x = -Math.PI / 2; m.rotation.z = -a; m.position.set(WX(p[0]), p[2] + 0.6, WZ(p[1])); m.renderOrder = 4; G.add(m);
      const gl = new T.Mesh(new T.PlaneGeometry(26, 26), M.glow('#FFD27A', 0)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(p[0]), p[2] + 1.2, WZ(p[1])); gl.renderOrder = 6; G.add(gl);
      U.chev.push({ m, gl }); }
  }
  // THE LOCK at the mouth: a barrier gate hinged at the floor along the mouth (play.js: the DOOR across CHAN's mouth); shut it
  // stands across the channel, leaning back up it, its face to the player; earned it falls flat toward the player
  { const i2 = Math.max(1, cs.findIndex((v) => v >= 6)), p = cpts[i2], [tx, ty] = tan(i2), hw = hwAt(cs[i2]), a = Math.atan2(ty, tx), H = 38;
    const base = new T.Group(); base.position.set(WX(p[0]), p[2], WZ(p[1])); base.rotation.y = -a - Math.PI / 2; G.add(base);
    const gate = new T.Group(); base.add(gate); gate.scale.setScalar(1.25); U.gate = gate;
    const span = 2 * hw - 1;
    // (2026-12-11, the padlock gone: the cold reader took the red-and-white barrier for a fence and the running track for the way
    // up; in black and yellow, the board leaning back to the eye, like the other four joins' gates)
    const hzY = P0(M, '#F2B51F', { roughness: 0.3, clearcoat: 0.8 }), hzK = P0(M, '#16181C', { roughness: 0.3 }), hzYK = P0(M, '#FFFFFF', { map: canvas(128, 32, hazardYK, true), roughness: 0.35 });
    const bar = new T.Mesh(new T.CylinderGeometry(4.6, 4.6, span, 18), hzY); bar.rotation.z = Math.PI / 2; bar.position.y = H; bar.castShadow = true; gate.add(bar);
    for (const u of [-0.36, -0.12, 0.12, 0.36]) { const wb = new T.Mesh(new T.CylinderGeometry(4.75, 4.75, span * 0.1, 18), hzK); wb.rotation.z = Math.PI / 2; wb.position.set(u * span, H, 0); gate.add(wb); }
    const nb = Math.max(4, Math.round(span / 9));
    for (let k = 0; k < nb; k++) { const x = -span / 2 + span * (k + 0.5) / nb, b = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, H, 10), M.chrome); b.position.set(x, H / 2, 0); b.castShadow = true; gate.add(b); }
    { const bd = new T.Mesh(new T.BoxGeometry(span, 20, 2.4), [M.chrome, M.chrome, M.chrome, M.chrome, hzYK, hzYK]); bd.position.set(0, H - 12, 0.5); bd.rotation.x = -0.6; bd.castShadow = true; gate.add(bd); }
    const foot = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, span, 12), M.chrome); foot.rotation.z = Math.PI / 2; foot.position.y = 1.2; gate.add(foot);
    for (const sd of [-1, 1]) { const po = new T.Mesh(new T.CylinderGeometry(2.4, 2.8, H + 8, 14), M.chrome); po.position.set(sd * (hw + 3.6), (H + 8) / 2, 0); po.castShadow = true; base.add(po); }
    // the lamp on the left post: red shut, green open
    U.lampM = new T.MeshBasicMaterial({ color: col('#FF2A1A'), toneMapped: false });
    const lampM = new T.Mesh(new T.SphereGeometry(9, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), U.lampM); lampM.position.set(-(hw + 3.6), H + 8, 0); base.add(lampM);
    U.lampGl = new T.Mesh(new T.PlaneGeometry(130, 130), M.glow('#FF2A1A', 1)); U.lampGl.position.set(-(hw + 3.6), H + 12, 2); U.lampGl.lookAt(new T.Vector3(-(hw + 3.6), H + 112, 60)); U.lampGl.renderOrder = 7; base.add(U.lampGl);
    const cap = new T.Mesh(new T.CylinderGeometry(9.4, 9.4, 1.6, 20), M.chrome); cap.position.set(-(hw + 3.6), H + 8, 0); base.add(cap);
    // the shot's arrow, an insert in the floor in front of the mouth pointing into it (dark shut, green open, glowing)
    { const ag = new T.BufferGeometry(); ag.setAttribute('position', new T.Float32BufferAttribute([0, 0, -16, -13, 0, 12, 13, 0, 12], 3)); ag.setIndex([0, 1, 2]); ag.computeVertexNormals();
      U.arrowM = new T.MeshBasicMaterial({ color: col('#FF3B22'), toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      const am = new T.Mesh(ag, U.arrowM); const ax = p[0] - tx * 34, ay = p[1] - ty * 34, az = Math.max(0, HG.at(ax, ay)); am.position.set(WX(ax), az + 0.4, WZ(ay)); am.rotation.y = -a - Math.PI / 2; am.renderOrder = 4; G.add(am);
      U.arrowGl = new T.Mesh(new T.PlaneGeometry(70, 70), M.glow('#FF3B22', 0.55)); U.arrowGl.rotation.x = -Math.PI / 2; U.arrowGl.position.set(WX(ax), az + 1, WZ(ay)); U.arrowGl.renderOrder = 6; G.add(U.arrowGl); }
  }
  // 4b. THE ROUTE UNDER THE POOL'S FLOOR: a row of round glass bubbles set flush in the pool's floor over the ride's run from the
  // hatch to the arrival lid (dim glass shut; lit aqua, open), each set into whatever top it passes under
  U.bubs = [];
  { const R = SIM.ROPE, at = (s) => SIM.railPos(R, s), HB = hmap(scene, 40, 200, 1690, 1960, 1, (o) => !mine(o)), PL = closedCurve(D.landing.pts, 48);
    U.bubOff = new T.MeshStandardMaterial({ color: 0x2E8FA4, emissive: col('#1E6E80'), emissiveIntensity: 0.5, roughness: 0.1, envMap: M.env });
    U.bubOn = new T.MeshBasicMaterial({ color: col('#B8FBFF'), toneMapped: false });
    let last = -1e9; for (let s = (C.ropeS || 0) + 40; s < R.L - 20; s += 2) { const p = at(s); if (inPoly(PL, p[0], p[1]) || Math.hypot(p[0] - 117, p[1] - 1711) < 24 || s - last < 15) continue; last = s;
      const zt = HB.at(p[0], p[1]); if (zt > 40) continue; const z = Math.max(0, zt) + 0.35;
      const m = new T.Mesh(new T.CircleGeometry(5.6, 28), U.bubOff); m.rotation.x = -Math.PI / 2; m.position.set(WX(p[0]), z, WZ(p[1])); m.renderOrder = 5; G.add(m);
      const rg = new T.Mesh(new T.TorusGeometry(6.1, 0.7, 6, 28), M.brass); rg.rotation.x = Math.PI / 2; rg.position.set(WX(p[0]), Math.max(0, zt) + 0.05, WZ(p[1])); G.add(rg);
      const gl = new T.Mesh(new T.PlaneGeometry(20, 20), M.glow('#7FE8F0', 0)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(p[0]), z + 0.6, WZ(p[1])); gl.renderOrder = 6; G.add(gl);
      U.bubs.push({ m, gl }); } }
  // 5. THE LOCKERS (the gym's), at an angle on the blue deck: red enamel, louvres, numbers, a chrome handle each, a towel over the third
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
  // 10. THE ARRIVAL (the pool's brass hatch above its left sling, (117, 1711); render3d draws its ring and mouth, no lid): a lid
  // that lies FLUSH in its ring. When the ball comes up the lid springs up and back, bubbles rise; then it drops shut again
  { const ax = 117, ay = 1711, ar = 13.5;
    const hinge = new T.Group(); hinge.position.set(WX(ax), 3.2, WZ(ay - ar - 1)); G.add(hinge);
    const lid = new T.Group(); lid.position.set(0, 0, ar + 1); hinge.add(lid);
    const disc = new T.Mesh(new T.CylinderGeometry(ar + 1.5, ar + 1.5, 1.8, 48), [new T.MeshPhysicalMaterial({ color: col('#1C7C7E'), roughness: 0.3, metalness: 0.4, envMap: M.env }), M.lidTop, M.lidUnder]);
    disc.position.y = 0.9; lid.add(disc);
    const lr = new T.Mesh(new T.TorusGeometry(ar + 0.9, 0.9, 8, 48), M.brass); lr.rotation.x = Math.PI / 2; lr.position.y = 1.9; lid.add(lr);
    U.arrHinge = hinge; U.arrBubs = [];
    const bm = new T.MeshPhysicalMaterial({ color: 0xDFFBFF, roughness: 0.05, transmission: 0.6, transparent: true, opacity: 0.55, envMap: M.env });
    for (let i = 0; i < 14; i++) { const b = new T.Mesh(new T.SphereGeometry(1 + rnd() * 2.2, 12, 8), bm); b.userData.o = [ax + (rnd() - 0.5) * 22, ay + (rnd() - 0.5) * 18, rnd()]; b.visible = false; G.add(b); U.arrBubs.push(b); }
    U.arrGl = new T.Mesh(new T.PlaneGeometry(70, 70), M.glow('#9FF6FF', 0)); U.arrGl.rotation.x = -Math.PI / 2; U.arrGl.position.set(WX(ax), 4, WZ(ay)); U.arrGl.renderOrder = 6; G.add(U.arrGl);
  }
  const info = { ms: Math.round(performance.now() - t0), cut: cut.map((c) => c.tris) };
  let lastWay = -1, lastArr = -2;
  const update = (way, arrive) => {
    way = Math.max(0, Math.min(1, way));
    if (way !== lastWay) { lastWay = way;
      const on = way > 0, full = way >= 1;
      U.gate.rotation.x = lerp(-48, 88, way) * D2R;
      const lc = on ? '#3EE07A' : '#FF2A1A'; U.lampM.color.set(lc); U.lampGl.material.color.set(lc);
      // (VP26, the audit: lit red, the arrow outshone the next shot's and sent the ball at a shut gate. Shut, it is unlit glass and
      // the lamp on the post, softer, says no; open, both are green and glow)
      U.lampGl.material.opacity = on ? 1 : 0.4; U.arrowM.color.set(on ? '#3EE07A' : '#6B3A28'); U.arrowGl.material.color.set('#3EE07A'); U.arrowGl.material.opacity = on ? 0.55 : 0;
      U.hatchHinge.rotation.x = -way * 112 * D2R;
      U.wellM.color.set(on ? '#7FE8F0' : '#070A10'); if (on) U.wellM.color.multiplyScalar(0.3 + 0.8 * way);
      U.floorM.color.set(on ? '#C8FBFF' : '#070A10'); if (on) U.floorM.color.multiplyScalar(0.4 + 0.9 * way);
      U.hglow.material.opacity = 0.45 * way;
      U.bulbs.forEach((b, k) => b.set(on ? '#9FF6FF' : '#FFD9A0', on && (k % 2 === 0 || full)));
      for (const c of U.chev) { c.m.material = full ? U.chevOn : U.chevOff; c.gl.material.opacity = full ? 0.5 : 0; }
      for (const b of U.bubs) { b.m.material = on ? U.bubOn : U.bubOff; b.gl.material.opacity = on ? 0.45 : 0; } }
    const k = arrive > 0 && arrive < 1 ? arrive : -1;
    if (k !== lastArr) { lastArr = k; const live = k > 0;
      U.arrHinge.rotation.x = live ? -Math.sin(k * Math.PI) * 105 * D2R : 0;
      U.arrGl.material.opacity = live ? 0.5 * Math.sin(k * Math.PI) : 0;
      for (const b of U.arrBubs) { b.visible = live; if (live) { const [x, y, ph] = b.userData.o, h = 2 + ((k * 1.6 + ph) % 1) * 34; b.position.set(WX(x), h, WZ(y)); } } }
  };
  update(0, -1);
  return { update, info, group: G };
}

// ================================================================ THE POOL / HALL JOIN (2026-12-11)
// No grey bar between the tank and the simulator hall. The tank's GANTRY (its top floor, 46 high, teal diamond plate) reaches
// up into the hall's dead corners under its inlane guides in two uneven tongues, its edge a hazard-yellow bullnose; on them and
// behind them stand the two rooms' things at their own heights: the pool's DIVE TANKS (three yellow cylinders) and its brass
// DIVING HELMET, the hall's flight CONSOLE (a desk and its radar screen) and its INSTRUMENT CABINET (dials and lamps). The
// hall's drain throat between them is kept as it is.
// THE WAY UP is the ESCAPE chute and its red CHANNEL on (play.js RAMP_P, unchanged): from the chute's top on the gantry, up the
// right column, over the join to a hatch on a steel landing under the hall's right kickback, then under the hall's floor
// (brass-rimmed glass bubbles over its run) to the porthole over the hall's right inlane, whose flush lid springs up as the
// ball comes through. LOCKED AT ITS MOUTH (the chute's top: shut, play.js turns the ball out onto the gantry there, as it
// always has): a striped barrier and a red lamp, the room's three mission lamps beside it (render3d's
// TANK_HATCH lamps). Earned (hatchOpen): the barrier falls, the lamp turns green, the chevrons and bubbles light, the hatch's
// lid swings open; it stays open.
export const DPH = {
  deck: 46,
  // the tongues of the gantry: raised diamond plates (closed outlines through these, smoothed) lying on the gantry's top (46,
  // its edge at y 1012, the pool's ceiling) and reaching up into the hall's corners; their lower edges wave too (a straight one
  // read as a line 81 px long across the phone's picture, runs.py)
  tongueL: [[21, 968], [34, 951], [58, 946], [80, 960], [96, 982], [114, 990], [130, 982], [150, 972], [178, 972], [200, 980], [216, 992], [236, 996], [250, 999], [255, 1008], [252, 1022], [230, 1027], [204, 1020], [178, 1031], [150, 1023], [122, 1034], [94, 1024], [64, 1031], [38, 1022], [21, 1027]],
  tongueR: [[345, 1006], [356, 999], [374, 997], [392, 988], [410, 980], [432, 978], [456, 980], [474, 964], [488, 958], [499, 970], [503, 990], [500, 1012], [492, 1026], [468, 1020], [440, 1031], [410, 1022], [384, 1029], [360, 1021], [347, 1014]],
  tanks: [[146, 976, 46], [164, 969, 56], [182, 978, 40]],      // x, y, height over their plinth
  // two round tiled plinths (the pool's deck risen, its coping round the top), standing over the tongues' edges: the tanks' and
  // the helmet's
  plinths: [{ x: 164, y: 974, r: 30, h: 66 }, { x: 442, y: 975, r: 22, h: 58 }],
  house: 36,      // the hall's flipper house (its top, under the inlane guides): the console and the cabinet stand on it
  helmet: { x: 442, y: 976, h: 30 },
  console: { x0: 96, y0: 950, w: 64, d: 26, ang: -22, h: 26 },
  cabinet: { x0: 418, y0: 944, w: 46, d: 22, ang: 16, h: 60 },
  // the channel's top: the landing (a riveted steel plinth, the hall's) and the hatch in it, where RAMP_P's floor is 13 high
  // (on the hall's flipper house, 36 high there, where RAMP_P's floor comes down to it: the ball drops into the hatch and runs on
  // under the house and the outlane)
  landing: { pts: [[516, 976], [530, 962], [552, 960], [572, 970], [578, 990], [570, 1008], [546, 1013], [522, 1008], [512, 992]], h: 38.5 },
  hatch: { x: 544, y: 988, r: 16, R: 20 },
  lamps: [[507, 1066], [507, 1092], [507, 1118]],     // the mission lamps (render3d's TANK_HATCH lamps), left of the channel
  arrive: { x: 500, y: 692, r: 14.5 },
};
function diamond(g, w, h) {
  g.fillStyle = '#2E8C84'; g.fillRect(0, 0, w, h);
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) { const x = i * w / 8 + (j % 2) * w / 16, y = j * h / 8;
    g.save(); g.translate(x + w / 16, y + h / 16); g.rotate(j % 2 ? 0.6 : -0.6);
    g.fillStyle = 'rgba(255,255,255,0.20)'; g.fillRect(-7, -2.2, 14, 2.2); g.fillStyle = 'rgba(0,30,28,0.35)'; g.fillRect(-7, 0, 14, 2.2); g.restore(); }
}
function grate(g, w, h) {
  // (round holes, not slots: slotted, it read to a cold reader as bars, a gate; and three chevrons pointing DOWN the table, into
  // the tank: the drain is where a ball falls, the first cold reader took it for the way up)
  g.fillStyle = '#C9D2DC'; g.fillRect(0, 0, w, h); g.fillStyle = '#121820';
  for (let j = 0; j < 3; j++) for (let i = 0; i < 18; i++) { if (i > 3 && i < 14) continue; g.beginPath(); g.arc(w * (0.06 + i * 0.052 + (j % 2) * 0.026), h * (0.27 + j * 0.23), h * 0.07, 0, Math.PI * 2); g.fill(); }
  // (the canvas's top row is the grate's far edge, up the table: the chevrons' points are at the canvas's top... flipped by the
  // texture's upload, so drawn pointing to the canvas's top they point down the table on the table)
  g.fillStyle = '#0E3B66'; for (const u of [0.34, 0.5, 0.66]) { const x = u * w; g.beginPath(); g.moveTo(x - 16, h * 0.82); g.lineTo(x - 6, h * 0.82); g.lineTo(x, h * 0.5); g.lineTo(x + 6, h * 0.82); g.lineTo(x + 16, h * 0.82); g.lineTo(x, h * 0.14); g.closePath(); g.fill(); }
}
function radar(g, w, h) {
  g.fillStyle = '#06140C'; g.fillRect(0, 0, w, h); const cx = w / 2, cy = h / 2, r = h * 0.42;
  const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, 'rgba(70,255,140,0.35)'); rg.addColorStop(1, 'rgba(20,90,50,0.2)'); g.fillStyle = rg; g.beginPath(); g.arc(cx, cy, r, 0, Math.PI * 2); g.fill();
  g.strokeStyle = 'rgba(110,255,160,0.8)'; g.lineWidth = 2; for (const k of [0.33, 0.66, 1]) { g.beginPath(); g.arc(cx, cy, r * k, 0, Math.PI * 2); g.stroke(); }
  g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx + r, cy); g.moveTo(cx, cy - r); g.lineTo(cx, cy + r); g.stroke();
  g.fillStyle = 'rgba(140,255,180,0.55)'; g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, r, -0.9, -0.2); g.closePath(); g.fill();
  g.fillStyle = '#C8FFD8'; for (const [u, v] of [[0.62, 0.3], [0.35, 0.62], [0.7, 0.66]]) { g.beginPath(); g.arc(u * w, v * h, 3.2, 0, Math.PI * 2); g.fill(); }
}
function cabinetFace(g, w, h) {
  const bg = g.createLinearGradient(0, 0, w, 0); bg.addColorStop(0, '#3C4C66'); bg.addColorStop(1, '#25314A'); g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.10)'; g.fillRect(0, 0, w, 6);
  for (const [u, v] of [[0.3, 0.2], [0.7, 0.2]]) { const x = u * w, y = v * h, r = w * 0.15; g.fillStyle = '#F4EEE2'; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#1A2233'; g.lineWidth = 2; for (let k = 0; k < 9; k++) { const a = Math.PI * (0.8 + k * 0.175); g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.7, y + Math.sin(a) * r * 0.7); g.lineTo(x + Math.cos(a) * r * 0.9, y + Math.sin(a) * r * 0.9); g.stroke(); }
    g.strokeStyle = '#D23C2E'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(-0.7) * r * 0.75, y + Math.sin(-0.7) * r * 0.75); g.stroke(); }
  const cols = ['#3EE07A', '#FFC23A', '#FF4A3A', '#4AB8FF'];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { g.fillStyle = cols[(i + j) % 4]; g.beginPath(); g.arc(w * (0.2 + i * 0.2), h * (0.45 + j * 0.09), w * 0.045, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#0D1626'; g.fillRect(w * 0.12, h * 0.74, w * 0.76, h * 0.16); g.fillStyle = '#5CFFA8'; for (let k = 0; k < 7; k++) g.fillRect(w * (0.15 + k * 0.1), h * (0.86 - 0.02 * ((k * 5) % 7)), w * 0.06, h * (0.03 + 0.02 * ((k * 5) % 7)));
}

export function buildPoolHall(scene, SIM) {
  const t0 = performance.now(), M = mats(scene);
  const mine = (o) => { let p = o; while (p) { if (p.userData && p.userData.organic) return true; p = p.parent; } return false; };
  const big = (span) => (o) => { if (mine(o)) return true; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld); return Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > span; };
  const DK = DPH.deck, HB0 = DPH.house;
  // 1. TODAY OUT: the bar wall to wall but for the hall's drain throat (its two walls and its post are kept), and today's box
  // over the way up's crossing in the right column
  const cut = [carve(scene, (x, y, h) => y > 983.5 && y < 1016.5 && h > -1.5 && h < 66 && !(x > 266 && x < 334), mine, [-60, 660, 983, 1017]),
    carve(scene, (x, y, h) => x > 492 && x < 600 && y > 980 && y < 1046 && h > -1.5 && h < 95, big(160), [492, 600, 980, 1046])];
  const G = new T.Group(); G.userData.organic = true; G.name = 'junctionPoolHall'; scene.add(G);
  const U = { bulbs: [] };
  const plate = P0(M, '#FFFFFF', { map: (() => { const t = canvas(128, 128, diamond, true); t.repeat.set(1 / 40, 1 / 40); return t; })(), roughness: 0.4, metalness: 0.35, clearcoat: 0.3 });
  const plateSide = P0(M, '#1E5E5A', { roughness: 0.45, metalness: 0.3 }), hazardY = P0(M, '#F2B51F', { roughness: 0.3, clearcoat: 0.8 }), hazardYb = P0(M, '#16181C', { roughness: 0.3 });
  // 2. THE GANTRY'S TONGUES, their edges a yellow bullnose rail
  for (const k of ['tongueL', 'tongueR']) { const out = closedCurve(DPH[k], 72);
    slab(out, 0, DK + 1.6, 1.4, [plate, plateSide], G);
    rod(out.concat([out[0]]).filter((p) => p[1] < 1008).map(([x, y]) => [x, y, DK - 1.2]), 2.6, hazardY, G, 8); }
  // 2b. THE DRAIN'S GRATE (the pool's): an oval chrome grate on the gantry under the hall's drain flap, its rim over the flap's
  // foot (the flap's straight lower edge read as a 48 px line, runs.py)
  { const out = closedCurve(Array.from({ length: 16 }, (_, k) => [300 + 47 * Math.cos(k * Math.PI / 8), 1018 + 11 * Math.sin(k * Math.PI / 8)]), 64);
    const gr = P0(M, '#FFFFFF', { map: canvas(256, 64, grate), roughness: 0.25, metalness: 0.85 }); gr.map.wrapS = gr.map.wrapT = T.ClampToEdgeWrapping;
    const m = slab(out, DK - 0.5, DK + 2.6, 1.2, [gr, M.chrome], G);
    { const g = m.geometry, P = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < P.count; i++) if (Math.abs(P.getY(i) - (DK + 2.6)) < 0.01) uv.setXY(i, (P.getX(i) + 300 - 253) / 94, (P.getZ(i) + 1500 - 1007) / 22); uv.needsUpdate = true; } }
  // 3. THE DIVE TANKS (the pool's): three yellow cylinders in a chrome cradle on the left tongue, a black boot, a chrome valve
  for (const P of DPH.plinths) { const out = closedCurve(Array.from({ length: 10 }, (_, k) => [P.x + P.r * Math.cos(k * Math.PI / 5) * (1 + 0.08 * Math.sin(k * 2.1)), P.y + P.r * 0.8 * Math.sin(k * Math.PI / 5)]), 48);
    slab(out, 0, P.h, 6, [M.tile, M.mosaic], G); rod(out.concat([out[0]]).map(([x, y]) => [x, y, P.h - 2.5]), 2.8, M.coping, G, 8); }
  { for (const [x, y, h] of DPH.tanks) { const b = DPH.plinths[0].h + 0.3;
      lathe([[0, b], [8.2, b], [9, b + 2], [9, b + h - 7], [8, b + h - 2.5], [4, b + h], [0, b + h]], x, y, P0(M, '#F2C14E', { roughness: 0.28, clearcoat: 0.9 }), G, 28);
      lathe([[0, b], [9.3, b], [9.3, b + 6], [0, b + 6]], x, y, M.dark, G, 28);
      lathe([[0, b + h - 0.5], [2.4, b + h - 0.5], [2.4, b + h + 4], [3.6, b + h + 5], [3.6, b + h + 6.5], [0, b + h + 6.5]], x, y, M.chrome, G, 16); }
    const [a, , c] = DPH.tanks; rod([[a[0] - 10, a[1] + 3, DPH.plinths[0].h + 20], [c[0] + 10, c[1] + 3, DPH.plinths[0].h + 20]], 1.4, M.chrome, G, 8); }
  // 4. THE DIVING HELMET (the pool's): brass, on a short teal pedestal, its round face port toward the player
  { const H = DPH.helmet, b = DPH.plinths[1].h + 0.3;
    lathe([[0, b], [10, b], [10, b + 4], [8, b + 6], [8, b + 8], [0, b + 8]], H.x, H.y, P0(M, '#1C6E8E', { roughness: 0.3, clearcoat: 0.8 }), G, 32);
    lathe([[0, b + 8], [13, b + 8], [14, b + 11], [11, b + 13], [0, b + 13]], H.x, H.y, M.brass, G, 32);
    const dome = new T.Mesh(new T.SphereGeometry(13, 32, 20), M.brass); dome.position.set(WX(H.x), b + 13 + 12, WZ(H.y)); dome.castShadow = true; G.add(dome);
    const port = new T.Mesh(new T.CylinderGeometry(6, 6, 2, 28), new T.MeshPhysicalMaterial({ color: 0x0A2A33, roughness: 0.05, clearcoat: 1, envMap: M.env, envMapIntensity: 1.2 }));
    port.rotation.x = Math.PI / 2; port.position.set(WX(H.x), b + 25, WZ(H.y + 12.4)); G.add(port);
    const ring = new T.Mesh(new T.TorusGeometry(6.6, 1.3, 8, 28), M.brass); ring.position.set(WX(H.x), b + 25, WZ(H.y + 13)); G.add(ring);
    for (const sd of [-1, 1]) { const sp = new T.Mesh(new T.SphereGeometry(3.6, 16, 10), new T.MeshPhysicalMaterial({ color: 0x0A2A33, roughness: 0.05, clearcoat: 1, envMap: M.env })); sp.position.set(WX(H.x + sd * 11.5), b + 25, WZ(H.y + 4)); G.add(sp); } }
  // 5. THE FLIGHT CONSOLE (the hall's), behind the left tongue on the hall's floor: a grey-blue desk, its radar screen tilted up
  { const C = DPH.console, a = C.ang * D2R;
    slab(rrect(C.x0, C.y0, C.w, C.d, 7, C.ang, 6), HB0 - 1, HB0 + C.h, 3, P0(M, '#24324F', { roughness: 0.5, metalness: 0.25, clearcoat: 0.2 }), G);
    { const o = rrect(C.x0, C.y0, C.w, C.d, 7, C.ang, 6); rod(o.concat([o[0]]).map(([x, y]) => [x, y, HB0 + C.h - 0.5]), 1.1, M.chrome, G, 6); }
    const sc = new T.Group(); const [cx, cy] = [C.x0 + Math.cos(a) * C.w / 2 + Math.sin(a) * C.d * 0.45, C.y0 + Math.sin(a) * C.w / 2 - Math.cos(a) * C.d * 0.45];
    sc.position.set(WX(cx), HB0 + C.h + 2.5, WZ(cy)); sc.rotation.y = -a; G.add(sc);
    const box = new T.Mesh(new T.BoxGeometry(C.w * 0.7, 28, 5), P0(M, '#1B2740', { roughness: 0.5, metalness: 0.3, clearcoat: 0.2 })); box.position.set(0, 14, 0); box.rotation.x = -0.32; box.castShadow = true; sc.add(box);
    const scr = new T.Mesh(new T.PlaneGeometry(C.w * 0.6, 22), new T.MeshBasicMaterial({ map: canvas(128, 96, radar), toneMapped: false })); scr.position.set(0, 14 + 0.8, 2.7); scr.rotation.x = -0.32; scr.position.z += Math.sin(0.32) * 0; sc.add(scr);
    for (let k = 0; k < 5; k++) { const bt = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, 1.4, 12), [M.red, M.teal, M.gold, M.white, M.red][k]); bt.position.set(-C.w * 0.32 + k * C.w * 0.16, 1, C.d * 0.32); sc.add(bt); } }
  // 6. THE INSTRUMENT CABINET (the hall's), behind the right tongue: tall, dials and lamps on its face, a beacon on top
  { const C = DPH.cabinet, a = C.ang * D2R;
    slab(rrect(C.x0, C.y0, C.w, C.d, 6, C.ang, 6), HB0 - 1, HB0 + C.h, 3, P0(M, '#2A3550', { roughness: 0.4, metalness: 0.35 }), G);
    const [fx, fy] = [C.x0 + Math.cos(a) * C.w / 2, C.y0 + Math.sin(a) * C.w / 2];
    const face = new T.Mesh(new T.PlaneGeometry(C.w - 6, C.h - 10), new T.MeshStandardMaterial({ map: canvas(128, 224, cabinetFace), roughness: 0.4, emissive: col('#FFFFFF'), emissiveMap: canvas(128, 224, cabinetFace), emissiveIntensity: 0.25 }));
    face.position.set(WX(fx - Math.sin(a) * 0.6), HB0 + C.h / 2, WZ(fy + Math.cos(a) * 0.6)); face.lookAt(face.position.clone().add(new T.Vector3(-Math.sin(a), 0, Math.cos(a)))); G.add(face);
    const [tx, ty] = [C.x0 + Math.cos(a) * C.w * 0.5 + Math.sin(a) * C.d * 0.5, C.y0 + Math.sin(a) * C.w * 0.5 - Math.cos(a) * C.d * 0.5];
    lathe([[0, HB0 + C.h], [6, HB0 + C.h], [6, HB0 + C.h + 3], [0, HB0 + C.h + 3]], tx, ty, M.chrome, G, 20);
    const bc = new T.Mesh(new T.SphereGeometry(5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), new T.MeshBasicMaterial({ color: col('#FFB020'), toneMapped: false })); bc.position.set(WX(tx), HB0 + C.h + 3, WZ(ty)); bc.scale.y = 1.3; G.add(bc); }
  // 7. THE CHANNEL: RAMP_P's own line from the chute's top to the landing's hatch, one piece in the escape's red: a lane-lined
  // red floor, red walls, a chrome rail along each; the chevrons up its floor lit once the way is open
  const R = SIM.RAMP_P, cpts = [], cs = [];
  // (its drawn floor no lower than the gantry's top while it crosses the gantry, then eased down onto the landing: the rail's
  // own z dips under the gantry's top from y 1030, where today's clear tube went through it; the rail's z is the drawing's only)
  for (let i = 0; i < R.n; i++) { if (R.Y[i] < DPH.hatch.y + DPH.hatch.r - 2) break; cpts.push([R.X[i], R.Y[i], Math.max(R.Z[i], DK + 0.6 - Math.max(0, 1014 - R.Y[i]) * 1.1)]); cs.push(R.S[i]); }
  const cL = cs[cs.length - 1], HW = 20, WH = 13;
  const tan = (i) => { const a = cpts[Math.max(0, i - 1)], b = cpts[Math.min(cpts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  U.chev = []; U.chevOff = new T.MeshStandardMaterial({ color: 0xE9D9C4, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  U.chevOn = new T.MeshBasicMaterial({ color: col('#FFE9A6'), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  { const prof = [[-(HW + 7), -8], [-(HW + 7), WH - 2], [-(HW + 5.5), WH + 1.5], [-(HW + 2), WH + 2.5], [-HW, WH], [-HW, 0], [HW, 0], [HW, WH], [HW + 2, WH + 2.5], [HW + 5.5, WH + 1.5], [HW + 7, WH - 2], [HW + 7, -8]];
    const np = prof.length, pos = [], idx = [], fpos = [], fuv = [], fidx = [];
    cpts.forEach((p, i) => { const [tx, ty] = tan(i), nx = -ty, ny = tx;
      for (const [u, h] of prof) pos.push(WX(p[0] + nx * u), p[2] + h, WZ(p[1] + ny * u));
      for (const u of [-HW, HW]) { fpos.push(WX(p[0] + nx * u), p[2] + 0.25, WZ(p[1] + ny * u)); fuv.push(u < 0 ? 0 : 1, cs[i] / 24); } });
    for (let i = 1; i < cpts.length; i++) { for (let k = 0; k < np; k++) { const a = (i - 1) * np + k, b = (i - 1) * np + (k + 1) % np, c = i * np + k, d = i * np + (k + 1) % np; idx.push(a, c, b, b, c, d); }
      const f = (i - 1) * 2; fidx.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const body = new T.Mesh(g, M.lockRed.clone()); body.material.side = T.DoubleSide; body.castShadow = true; body.receiveShadow = true; G.add(body);
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fg.setAttribute('uv', new T.Float32BufferAttribute(fuv, 2)); fg.setIndex(fidx); fg.computeVertexNormals();
    const fl = new T.Mesh(fg, M.track); fl.material.side = T.DoubleSide; fl.receiveShadow = true; G.add(fl);
    for (const sd of [-1, 1]) rod(cpts.map((p, i) => { const [tx, ty] = tan(i), hw = HW + 3.6; return [p[0] - ty * hw * sd, p[1] + tx * hw * sd, p[2] + WH + 3]; }), 1.4, M.chrome, G, 8);
    for (let s = 30; s < cL - 14; s += 26) { const i = cs.findIndex((v) => v >= s), p = cpts[i], [tx, ty] = tan(i), a = Math.atan2(ty, tx);
      const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-5, -7, 0, -1, -7, 0, 6, 0, 0, 2, 0, 0, -1, 7, 0, -5, 7, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
      const m = new T.Mesh(cg, U.chevOff); m.rotation.x = -Math.PI / 2; m.rotation.z = -a; m.position.set(WX(p[0]), p[2] + 0.6, WZ(p[1])); m.renderOrder = 4; G.add(m);
      const gl = new T.Mesh(new T.PlaneGeometry(24, 24), M.glow('#FFD27A', 0)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(p[0]), p[2] + 1.2, WZ(p[1])); gl.renderOrder = 6; G.add(gl);
      U.chev.push({ m, gl }); } }
  // THE LOCK at the mouth (the chute's top): the gym's barrier and lamp, standing across the channel
  // (taller than the gym's, its board larger, the lamp bigger: the first cold reader did not see it at the table's edge)
  { const p = SIM.railPos(R, 9), [tx, ty] = [R.t0[0], R.t0[1]], a = Math.atan2(ty, tx), H = 46, hw = HW;
    const base = new T.Group(); base.position.set(WX(p[0]), p[2], WZ(p[1])); base.rotation.y = -a - Math.PI / 2; G.add(base);
    const gate = new T.Group(); base.add(gate); gate.scale.setScalar(1.2); U.gate = gate;
    const span = 2 * hw - 1;
    const bar = new T.Mesh(new T.CylinderGeometry(4, 4, span, 18), M.lockRed); bar.rotation.z = Math.PI / 2; bar.position.y = H; bar.castShadow = true; gate.add(bar);
    for (const u of [-0.33, 0, 0.33]) { const wb = new T.Mesh(new T.CylinderGeometry(4.15, 4.15, span * 0.12, 18), hazardYb); wb.rotation.z = Math.PI / 2; wb.position.set(u * span, H, 0); gate.add(wb); }
    const nb = Math.max(4, Math.round(span / 9));
    for (let k = 0; k < nb; k++) { const x = -span / 2 + span * (k + 0.5) / nb, b = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, H, 10), M.chrome); b.position.set(x, H / 2, 0); b.castShadow = true; gate.add(b); }
    { const hzY = P0(M, '#FFFFFF', { map: canvas(128, 32, hazardYK, true), roughness: 0.35 }); const bd = new T.Mesh(new T.BoxGeometry(span, 24, 2.4), [M.chrome, M.chrome, M.chrome, M.chrome, hzY, hzY]); bd.position.set(0, H - 16, 0.5); bd.castShadow = true; gate.add(bd); }
    const foot = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, span, 12), M.chrome); foot.rotation.z = Math.PI / 2; foot.position.y = 1.2; gate.add(foot);
    for (const sd of [-1, 1]) { const po = new T.Mesh(new T.CylinderGeometry(2.4, 2.8, H + 8, 14), M.chrome); po.position.set(sd * (hw + 3.6), (H + 8) / 2, 0); po.castShadow = true; base.add(po); }
    U.lampM = new T.MeshBasicMaterial({ color: col('#FF2A1A'), toneMapped: false });
    const lampM = new T.Mesh(new T.SphereGeometry(11, 20, 14, 0, Math.PI * 2, 0, Math.PI / 2), U.lampM); lampM.position.set(hw + 3.6, H + 8, 0); base.add(lampM);      // (on the right post: on the left its glow hid the board, cold reader 2)
    U.lampGl = new T.Mesh(new T.PlaneGeometry(90, 90), M.glow('#FF2A1A', 0.75)); U.lampGl.position.set(hw + 3.6, H + 12, 2); U.lampGl.lookAt(new T.Vector3(hw + 3.6, H + 112, 60)); U.lampGl.renderOrder = 7; base.add(U.lampGl);
    const cap = new T.Mesh(new T.CylinderGeometry(11.4, 11.4, 1.6, 20), M.chrome); cap.position.set(hw + 3.6, H + 8, 0); base.add(cap);
    // (the barrier in black and yellow (the padlock went 2026-12-11, the owner: a gate need only look shut): red and white and brass on the red channel did not read, cold reader 2)
  }
  // 8. THE LANDING AND ITS HATCH at the channel's top (the hall's: riveted steel, a hazard band, a brass ring round the well)
  { const L = DPH.landing, out = closedCurve(L.pts, 64), Hc = DPH.hatch, H = L.h;
    slab(out, 0, H, 3, [P0(M, '#59647A', { roughness: 0.35, metalness: 0.6 }), M.hazard], G);
    lathe([[Hc.r, H - 4], [Hc.r, H + 1.4], [Hc.r + 2, H + 2.6], [Hc.R - 2, H + 2.2], [Hc.R, H + 0.5], [Hc.R + 0.6, H - 1]], Hc.x, Hc.y, M.brass, G, 56);
    U.wellM = new T.MeshBasicMaterial({ color: 0x070A10, side: T.BackSide, toneMapped: false });
    const well = new T.Mesh(new T.CylinderGeometry(Hc.r - 0.2, Hc.r - 0.2, 24, 44, 1, true), U.wellM); well.position.set(WX(Hc.x), H - 11, WZ(Hc.y)); G.add(well);
    U.floorM = new T.MeshBasicMaterial({ color: 0x070A10, toneMapped: false });
    const fl = new T.Mesh(new T.CircleGeometry(Hc.r - 0.2, 44), U.floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(WX(Hc.x), H - 20, WZ(Hc.y)); G.add(fl);
    // (a tight glow: a wide one lit the hall's kickback rod behind it into a 45 px line, runs.py)
    U.hglow = new T.Mesh(new T.PlaneGeometry(Hc.R * 2.3, Hc.R * 2.3), M.glow('#7FE8F0', 0)); U.hglow.rotation.x = -Math.PI / 2; U.hglow.position.set(WX(Hc.x), H + 3, WZ(Hc.y)); U.hglow.renderOrder = 6; G.add(U.hglow);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3; U.bulbs.push(alamp(G, M, Hc.x + Math.cos(a) * (Hc.R + 3.6), Hc.y + Math.sin(a) * (Hc.R + 3.6) * 0.9, H + 0.3, 1.5)); } }
  // 9. THE RUN UNDER THE HALL'S FLOOR: glass bubbles in brass rims over RAMP_P from the landing to the porthole
  U.bubs = [];
  { const HB = hmap(scene, 440, 600, 660, 960, 1, (o) => !mine(o)), A = DPH.arrive;
    U.bubOff = new T.MeshStandardMaterial({ color: 0x2E8FA4, emissive: col('#1E6E80'), emissiveIntensity: 0.5, roughness: 0.1, envMap: M.env });
    U.bubOn = new T.MeshBasicMaterial({ color: col('#B8FBFF'), toneMapped: false });
    let last = -1e9; for (let s = cL + 30; s < R.L - 10; s += 2) { const p = SIM.railPos(R, s); if (Math.hypot(p[0] - A.x, p[1] - A.y) < 26 || s - last < 16) continue;
      const zt = HB.at(p[0], p[1]); if (zt > 40) continue; last = s; const z = Math.max(0, zt) + 0.35;
      const m = new T.Mesh(new T.CircleGeometry(5.4, 28), U.bubOff); m.rotation.x = -Math.PI / 2; m.position.set(WX(p[0]), z, WZ(p[1])); m.renderOrder = 5; G.add(m);
      const rg = new T.Mesh(new T.TorusGeometry(5.9, 0.7, 6, 28), M.brass); rg.rotation.x = Math.PI / 2; rg.position.set(WX(p[0]), Math.max(0, zt) + 0.05, WZ(p[1])); G.add(rg);
      const gl = new T.Mesh(new T.PlaneGeometry(20, 20), M.glow('#7FE8F0', 0)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(p[0]), z + 0.6, WZ(p[1])); gl.renderOrder = 6; G.add(gl);
      U.bubs.push({ m, gl }); } }
  // 10. THE ARRIVAL: a flush lid in the hall's porthole (render3d no longer stands its lid open), springing up and back as the
  // ball comes through it, a ring of light; then it drops shut (the ball's release is play.js's, unchanged)
  { const A = DPH.arrive, ar = A.r;
    const hinge = new T.Group(); hinge.position.set(WX(A.x), 1.4, WZ(A.y - ar - 1)); G.add(hinge);
    const lid = new T.Group(); lid.position.set(0, 0, ar + 1); hinge.add(lid);
    const disc = new T.Mesh(new T.CylinderGeometry(ar, ar, 1.6, 48), [new T.MeshPhysicalMaterial({ color: col('#1C7C7E'), roughness: 0.3, metalness: 0.4, envMap: M.env }), M.lidTop, M.lidUnder]);
    disc.position.y = 0.8; lid.add(disc);
    const lr = new T.Mesh(new T.TorusGeometry(ar - 0.6, 0.8, 8, 48), M.brass); lr.rotation.x = Math.PI / 2; lr.position.y = 1.7; lid.add(lr);
    U.arrHinge = hinge;
    U.arrGl = new T.Mesh(new T.PlaneGeometry(70, 70), M.glow('#9FF6FF', 0)); U.arrGl.rotation.x = -Math.PI / 2; U.arrGl.position.set(WX(A.x), 3, WZ(A.y)); U.arrGl.renderOrder = 6; G.add(U.arrGl); }
  const info = { ms: Math.round(performance.now() - t0), cut: cut.map((c) => c.tris), bubbles: U.bubs.length };
  let lastWay = -1, lastArr = -2;
  const update = (way, arrive) => {
    way = Math.max(0, Math.min(1, way));
    if (way !== lastWay) { lastWay = way; const on = way > 0, full = way >= 1;
      U.gate.rotation.x = lerp(-40, 88, way) * D2R;
      const lc = on ? '#3EE07A' : '#FF2A1A'; U.lampM.color.set(lc); U.lampGl.material.color.set(lc);
      U.wellM.color.set(on ? '#7FE8F0' : '#070A10'); if (on) U.wellM.color.multiplyScalar(0.3 + 0.8 * way);
      U.floorM.color.set(on ? '#C8FBFF' : '#070A10'); if (on) U.floorM.color.multiplyScalar(0.4 + 0.9 * way);
      U.hglow.material.opacity = 0.45 * way;
      U.bulbs.forEach((b, k) => b.set(on ? '#9FF6FF' : '#FFD9A0', on && (k % 2 === 0 || full)));
      for (const c of U.chev) { c.m.material = full ? U.chevOn : U.chevOff; c.gl.material.opacity = full ? 0.5 : 0; }
      for (const b of U.bubs) { b.m.material = on ? U.bubOn : U.bubOff; b.gl.material.opacity = on ? 0.45 : 0; } }
    const k = arrive > 0 && arrive < 1 ? arrive : -1;
    if (k !== lastArr) { lastArr = k; const live = k > 0;
      U.arrHinge.rotation.x = live ? -Math.sin(k * Math.PI) * 105 * D2R : 0;
      U.arrGl.material.opacity = live ? 0.55 * Math.sin(k * Math.PI) : 0; }
  };
  update(0, -1);
  return { update, info, group: G };
}
// ======================================================================================================================
// THE HALL / PAD JOIN (2026-12-11): the simulator hall's top (its gallery deck, the pump room) meets the engines' foot (the
// pad's dead apron under its flippers, its drain). No grey bar: the hall's gallery deck and the pump room's roof reach up over
// the old bar in tongues with deep bays and a yellow bullnose (their backs wave out over the deck too); the pump room's pipes
// run on over the edge into the pad's fuel manifold (a red header, its hand-wheel and a gauge); the trainee's spacesuit on its
// stand and the simulator's crew seat (the hall's) stand on the tongues; the pad's gas bottles and its hose reel lie on its
// flipper houses' tops. Near the pad's flippers nothing stands higher than the bar did (58), so no more of them is hidden.
// THE WAY UP (v2, 2026-12-11, the owner: "3, 4 don't seem dependent on the player"): THE G-LANE, a shot off the right flipper.
// The lane up the left wall is the channel's first part (chevrons on its floor), and from its kicker's cup THE LAUNCH CHANNEL
// runs on up, one red piece on play.js GUP's own line: low between the lane's walls, up over the pump room's roof, over the
// plinth into the roof hatch over the pad's dead apron. Seen whole from the first second.
// LOCKED AT ITS MOUTH, just above the cup: a black-and-yellow boom and board leaning back to the eye, a big red lamp on the pump
// room's roof beside it, the hall's three mission lamps in a row by the lamp. Shut, the kicker throws the ball over the boom onto
// the gallery as it always did. Earned (hallOpen): the boom swings up, the lamp goes green, the chevrons and the hatch's well
// light; it stays open. A ball up the lane then rides the channel (the rail's own heights) and sinks into the hatch (ball()).
// (v1, e837c9b: a chute on the plinth on the lit centrifuge's throw line; the centrifuge carried the ball up)
// THE ARRIVAL in the pad (v2, 2026-12-11, the owner: "is it obstructed by the flipper when it lands"): the channel now runs straight
// up the left wall to a low hatch at (66, -20), 78 clear of either pad flipper's sweep (it was at (228, -12), under the left
// flipper's tip on a phone). Four chevrons run from it up to a way-in at the top of the pad's left inlane; the ball comes up out of
// that and rolls down the inlane onto the raised left flipper, held in its cradle (play.js ARRIVE; draw: the chevrons, ball()).
// a capsule along y, centred (this three.js build has no CapsuleGeometry): a lathe of two half-spheres and a cylinder
function capsuleGeo(r, len, capSeg, radSeg) { const n = Math.max(4, capSeg || 6), P = [];
  for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / n; P.push(new T.Vector2(Math.max(1e-4, r * Math.cos(a)), -len / 2 + r * Math.sin(a))); }
  for (let i = 0; i <= n; i++) { const a = Math.PI / 2 * i / n; P.push(new T.Vector2(Math.max(1e-4, r * Math.cos(a)), len / 2 + r * Math.sin(a))); }
  return new T.LatheGeometry(P, radSeg || 16); }
export const DHP = {
  deck: 50, house: 26,
  // the launch channel (play.js GUP's line): its inner half-width, walls; where its body starts (s0, at the cup's rim) and the
  // barrier stands (lockY, table y: low enough over the floor that the shut throw clears it, play.js GUP's first points)
  // (v3, 2026-12-11, the owner: "this junction looks confusing ... it looks disjointed": the G-lane's own walls (render3d: the
  // physics' line, 22 out, 5 each side of that, 26 high, red with an amber band) carry straight on as the channel's, no cap at the
  // cup; its floor the lane's navy; the gate just above the kicker with its lamp on its post; shut, the throw's way out through an
  // opening in the right wall, an arrow at it)
  wi: 17, wall: 5, wallH: 12, laneTop: 26, floorFrom: 264, gateY: 214,
  // (v4, 2026-12-11, the owner's mock: THE FLAP. Hinged on the right wall (SIM.GLF: play.js HP.glane.flapAt, the physics' own),
  // black and yellow, its lamp on the hinge's post: shut, it hangs across the lane down to the left wall and turns the ball out
  // through the opening in the right wall just under the hinge; open (v5, the owner's sketch: "follow the sketch i made"), it
  // swings DOWN (swing s, as the way opens) to hang along the right wall's line under the hinge, filling the opening, as high
  // as the wall: the wall reads as running on unbroken)
  flapH: 26, swing: 0.3,
  lean: -0.9,      // the barrier's board leans back this far (rad), toward the camera's eye: upright it was a thin strip on a phone
  // (v2, the owner: "is it obstructed by the flipper when it lands": the hatch was at (228, -12), top 62, under the pad's left
  // flipper's tip on a phone. Now at the channel's end straight up the left wall, low, 78 clear of either flipper's sweep)
  well: { x: 66, y: -20, r: 17, R: 30, top: 54, depth: 30 },
  laneChev: [492, 404, 318],                         // chevrons on the G-lane's floor, at these table y (between 1G 2G 3G)
  // the plinth's outline (its front on the deck is play.js JHP.plinth), smoothed
  plinth: [[201, -6], [176, 24], [160, 44], [166, 53], [190, 67], [209, 76], [217, 73], [230, 48], [244, 20], [238, 8], [220, -4]],
  // the gallery deck's tongues over the old bar (closed outlines, smoothed), their top the deck's
  // (and the pump room's roof, 26, out over the bar's left end the same way)
  tonguePump: [[40, 16], [40, -6], [52, -14], [66, -6], [80, -12], [94, -26], [108, -18], [120, -4], [134, -22], [148, -28], [158, -10], [160, 16]],
  // (their backs wave out over the deck too: a straight back drew a line across where the two plates' light differs)
  tongueL: [[166, 18], [160, 2], [166, -8], [178, -13], [192, -10], [204, -2], [214, 6], [222, 16], [214, 26], [198, 24], [182, 28], [170, 26]],
  // (and a middle one over the pad's drain, where the deck's edge ran straight behind it)
  tongueC: [[254, 16], [260, 4], [272, -2], [286, 6], [300, 12], [314, 4], [328, -2], [340, 6], [346, 16], [332, 26], [312, 20], [292, 27], [270, 21]],
  tongueR: [[340, 4], [348, -8], [364, -14], [382, -4], [400, 0], [418, -14], [440, -18], [458, -4], [476, 0], [494, -14], [512, -18], [530, -4], [546, -2], [558, -16], [564, -6], [564, 12], [548, 24], [524, 30], [500, 21], [476, 28], [452, 19], [426, 30], [400, 23], [376, 30], [354, 22], [340, 14]],
  suit: { x: 110, y: 24, base: 26 },
  seat: { x: 470, y: -2, base: 50, ang: -8 },
  manifold: { x0: 96, x1: 196, y: -32 },
  bottles: { x: 432, y: -34 },
  reel: { x: 492, y: -32 },
  // the arrival (v2): four chevrons from the hatch up to the way-in at the top of the pad's left inlane (play.js ARRIVE), where
  // the ball comes up and rolls down the inlane into the left flipper's cradle; the way-in a brass ring in the inlane's floor
  arrive: [[72, -52], [84, -88], [97, -122], [108, -152]], wayIn: [116, -178],
};
function tread(g, w, h) {
  const gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#2350A8'); gr.addColorStop(1, '#1B3F88'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(150,190,255,0.32)'; g.lineWidth = 2; for (let k = -w; k < 2 * w; k += 16) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k + h, h); g.stroke(); g.beginPath(); g.moveTo(k, h); g.lineTo(k + h, 0); g.stroke(); }
  g.strokeStyle = 'rgba(8,20,48,0.55)'; g.lineWidth = 3; g.strokeRect(1.5, 1.5, w - 3, h - 3);
}
function suitTex(g, w, h) {
  g.fillStyle = '#F3F1EA'; g.fillRect(0, 0, w, h); g.fillStyle = '#D9D5CA'; for (let k = 0; k < 6; k++) g.fillRect(0, k * h / 6, w, 2);
  g.fillStyle = '#D23C2E'; g.fillRect(w * 0.1, h * 0.42, w * 0.18, h * 0.06); g.fillStyle = '#2456A6'; g.fillRect(w * 0.1, h * 0.48, w * 0.18, h * 0.06);
}
export function buildHallPad(scene, SIM, o) {
  o = o || {};
  const t0 = performance.now(), M = mats(scene), DK = DHP.deck, GR = SIM.GUP, R = 15, info0 = {};
  const mine = (o) => { let p = o; while (p) { if (p.userData && p.userData.organic) return true; p = p.parent; } return false; };
  const W0 = DHP.well;
  // 1. TODAY OUT: the bar wall to wall (with the hall's fill across the pad's drain throat), the roof hatch (its drum, lip, sky,
  // lamps, glow), its lid leaning out on the left, and the light falling through it onto the deck
  // (render3d leaves today's roof hatch and its throat fill out when SIM.JHP)
  // (the pad's flipper houses' tops, 18 to 26 up, reach to y 4 under the bar: kept, so the pad's floor runs on under the hall's
  // tongues and shows in their bays; carved straight at y -16.5 they left a straight cut edge in every bay)
  const cut = [carve(scene, (x, y, h) => y > -16.5 && y < 12.7 && h > -1.5 && h < 66 && !(h > 17 && h < 27.5), mine, [-60, 660, -17, 13])];
  const G = new T.Group(); G.userData.organic = true; G.name = 'junctionHallPad'; scene.add(G);
  const U = { bulbs: [], chev: [], arr: [] };
  // (the tread wears its colour as its own light too (as the hall's deck does): the pad's lamps over the old bar turned it lilac)
  const deckM = (() => { const t = canvas(128, 128, tread, true); t.repeat.set(1 / 32, 1 / 32); return P0(M, '#FFFFFF', { map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.3, roughness: 0.45, metalness: 0.2, clearcoat: 0.3 }); })();
  const deckSide = P0(M, '#16305C', { roughness: 0.5, metalness: 0.2 }), hazardY = P0(M, '#F2B51F', { roughness: 0.3, clearcoat: 0.8 }), hazardYb = P0(M, '#16181C', { roughness: 0.3 });
  const navy = P0(M, '#1E3566', { roughness: 0.42, metalness: 0.35, clearcoat: 0.3 }), red = P0(M, '#D0372A', { clearcoat: 0.9 });
  const hzYK = P0(M, '#FFFFFF', { map: canvas(128, 32, hazardYK, true), roughness: 0.35 });
  // 2. THE GALLERY DECK's TONGUES over the old bar, a yellow bullnose along the edge that faces the pad
  // (the bullnose along the edge that faces the pad: the outline's longest run of points over the old bar, y < 12, in order)
  const frontRun = (out) => { const n = out.length, ok = out.map((p) => p[1] < 12 && p[0] > 41 && p[0] < 559); let best = [], cur = [];
    for (let k = 0; k < 2 * n; k++) { const q = k % n; if (ok[q]) { cur.push(out[q]); if (cur.length > best.length && cur.length <= n) best = cur.slice(); } else cur = []; } return best; };
  for (const [k, top] of [['tonguePump', 27.2], ['tongueL', DK + 0.3], ['tongueC', DK + 0.3], ['tongueR', DK + 0.3]]) { const out = closedCurve(DHP[k], 72);
    slab(out, 0, top, 1.4, k === 'tonguePump' && o.pump ? [o.pump, o.pump] : [deckM, deckSide], G);
    rod(frontRun(out).map(([x, y]) => [x, y, top - 2.2]), 2.6, hazardY, G, 8); }
  // 4. THE PUMP ROOM's PIPES (the hall's) over the edge into THE PAD's FUEL MANIFOLD: a red header low in the pad's dead apron,
  // its big red hand-wheel and a gauge; two lines (red, white) from the pump room's roof, bending down over the join into it
  // (the pad's dead apron is its flipper house's top, 26 up: the pad's things stand on it, in PG)
  const PG = new T.Group(); PG.position.y = DHP.house; G.add(PG); const GH = G;
  { const F = DHP.manifold, y = F.y, G0 = GH, G = PG;
    rod([[F.x0, y, 7], [F.x1, y, 7]], 4.2, red, G, 14);
    for (const x of [F.x0, F.x1]) lathe([[0, 0], [7, 0], [7, 3], [5.5, 4.5], [5.5, 11], [0, 11]], x, y, M.chrome, G, 20);
    for (const [x, c] of [[118, red], [134, M.white]]) rod(openCurve([[x, 14, 30], [x, 4, 38], [x + 2, -8, 43], [x + 4, -20, 41], [x + 6, y + 2, 7 + DHP.house]], 24), 3.2, c, G0, 12);
    const wh = new T.Group(); wh.position.set(WX(160), 22, WZ(y)); G.add(wh);
    const stem = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 15, 10), M.chrome); stem.position.y = -7.5; wh.add(stem);
    const ring = new T.Mesh(new T.TorusGeometry(9, 1.7, 10, 32), red); wh.add(ring);
    for (let k = 0; k < 3; k++) { const sp = new T.Mesh(new T.BoxGeometry(17, 1.4, 1.4), red); sp.rotation.z = k * Math.PI / 3; wh.add(sp); }
    const hub = new T.Mesh(new T.CylinderGeometry(2.4, 2.4, 3, 14), M.chrome); hub.rotation.x = Math.PI / 2; wh.add(hub);
    wh.rotation.x = -0.35;
    lathe([[0, 7], [3, 7], [3, 15], [0, 15]], 182, y, M.chrome, G, 12);
    const ga = new T.Mesh(new T.CylinderGeometry(6, 6, 2.4, 28), [M.chrome, P0(M, '#F6F0DE'), M.chrome]); ga.rotation.x = Math.PI / 2 - 0.5; ga.position.set(WX(182), 20, WZ(y + 1)); G.add(ga); }
  // 5. THE TRAINEE's SPACESUIT (the hall's) on its stand on the pump room's roof, at the corner: white, a gold visor, a pack
  { const S = DHP.suit, b = S.base, sm = P0(M, '#FFFFFF', { map: canvas(128, 128, suitTex), roughness: 0.55, clearcoat: 0.2, metalness: 0 });
    lathe([[0, b], [17, b], [17, b + 2.5], [15, b + 4], [0, b + 4]], S.x, S.y, navy, G, 36);
    rod(Array.from({ length: 33 }, (_, k) => [S.x + 16 * Math.cos(k * Math.PI / 16), S.y + 16 * Math.sin(k * Math.PI / 16), b + 4.2]), 1.2, hazardY, G, 6);
    const g = new T.Group(); g.position.set(WX(S.x), b + 4, WZ(S.y)); g.rotation.y = 0.25; G.add(g);
    const part = (geo, m, x, y, z, rx, rz) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; o.castShadow = true; g.add(o); return o; };
    for (const sx of [-5, 5]) { part(capsuleGeo(4.2, 14, 6, 14), sm, sx, 11, 0); part(new T.CylinderGeometry(4.8, 5.2, 4, 14), M.navy, sx, 2, 1); }
    part(capsuleGeo(10.5, 9, 8, 20), sm, 0, 31, 0);
    for (const sx of [-1, 1]) part(capsuleGeo(3.6, 13, 6, 12), sm, sx * 13.5, 29, 1, 0, sx * 0.28);
    part(new T.BoxGeometry(17, 18, 7), P0(M, '#D9D6CE', { roughness: 0.5 }), 0, 32, -10);
    part(new T.SphereGeometry(8.6, 28, 18), sm, 0, 48, 0);
    const vis = part(new T.SphereGeometry(7.2, 28, 18, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.28, Math.PI * 0.36), P0(M, '#E8A62A', { metalness: 0.9, roughness: 0.12, clearcoat: 1 }), 0, 48, 2.2);
    vis.castShadow = false;
    part(new T.TorusGeometry(8.2, 1.3, 8, 28), M.chrome, 0, 40.5, 0, Math.PI / 2); }
  // 6. THE SIMULATOR's CREW SEAT (the hall's) on the right tongue: a navy padded seat leaning back, a red harness, a headrest
  { const S = DHP.seat, b = S.base + 1.2, g = new T.Group(); g.position.set(WX(S.x), b, WZ(S.y)); g.rotation.y = S.ang * D2R; G.add(g);
    const cush = P0(M, '#24407A', { roughness: 0.6, clearcoat: 0.25, metalness: 0 });
    const part = (geo, m, x, y, z, rx) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; o.castShadow = true; g.add(o); return o; };
    lathe([[0, 0], [9, 0], [9, 2], [3, 3], [3, 8], [0, 8]], 0, 0, M.chrome, g, 20).position.set(0, 0, 0);
    const rb = (w, h, d, r) => (T.RoundedBoxGeometry ? new T.RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d));
    part(rb(26, 6, 22, 2.5), cush, 0, 11, 2);
    const back = new T.Group(); back.position.set(0, 13, -8); back.rotation.x = -0.42; g.add(back);
    const bm = new T.Mesh(rb(26, 26, 6, 2.5), cush); bm.position.y = 13; bm.castShadow = true; back.add(bm);
    const hr = new T.Mesh(rb(14, 8, 6, 2.5), cush); hr.position.y = 30; hr.castShadow = true; back.add(hr);
    for (const sx of [-6, 6]) { const st = new T.Mesh(new T.BoxGeometry(3.2, 24, 0.8), red); st.position.set(sx, 13, 3.3); back.add(st); }
    part(new T.BoxGeometry(26, 2.2, 0.9), red, 0, 14.5, 12.5);
    for (const sx of [-14, 14]) part(rb(3, 4, 18, 1.2), P0(M, '#16305C'), sx, 16, 2); }
  // 7. THE PAD's GAS BOTTLES (green, lying in a low chrome cradle) and its HOSE REEL (a yellow drum, a black hose), dead apron
  { const B = DHP.bottles, gm = P0(M, '#2E9C5A', { roughness: 0.3, clearcoat: 0.8 }), G = PG;
    for (const [dx, dz] of [[-9, 0], [9, 0], [0, 14]]) { const o = new T.Mesh(capsuleGeo(6.2, 26, 8, 18), gm); o.rotation.z = Math.PI / 2; o.position.set(WX(B.x + dx * 0.2), 6.4 + dz * 0.62, WZ(B.y + dx)); o.castShadow = true; G.add(o);
      const v = new T.Mesh(new T.CylinderGeometry(2, 2, 5, 10), M.chrome); v.rotation.z = Math.PI / 2; v.position.set(WX(B.x + 21), 6.4 + dz * 0.62, WZ(B.y + dx)); G.add(v); }
    for (const dx of [-12, 12]) rod(Array.from({ length: 13 }, (_, k) => { const a = Math.PI * (0.1 + 0.8 * k / 12); return [B.x + dx, B.y - 16 * Math.cos(a), 9 - 9 * Math.sin(a) + 1]; }), 1.2, M.chrome, G, 6);
    const R = DHP.reel, rg = new T.Group(); rg.position.set(WX(R.x), 13, WZ(R.y)); G.add(rg);
    const drum = new T.Mesh(new T.CylinderGeometry(8.5, 8.5, 14, 28), P0(M, '#1A1C22', { roughness: 0.7 })); drum.rotation.z = Math.PI / 2; drum.castShadow = true; rg.add(drum);
    for (const sx of [-8, 8]) { const f = new T.Mesh(new T.CylinderGeometry(12.5, 12.5, 1.8, 32), P0(M, '#F2B51F', { clearcoat: 0.8 })); f.rotation.z = Math.PI / 2; f.position.x = sx; f.castShadow = true; rg.add(f); }
    lathe([[0, 0], [5, 0], [5, 2], [0, 2]], R.x - 9, R.y, M.chrome, G, 12); lathe([[0, 0], [5, 0], [5, 2], [0, 2]], R.x + 9, R.y, M.chrome, G, 12);
    rod(openCurve([[R.x, R.y + 8, 5], [R.x - 10, R.y + 16, 1.5], [R.x - 34, R.y + 18, 1.5], [R.x - 50, R.y + 10, 1.5]], 24), 1.6, P0(M, '#1A1C22'), G, 8); }
  // 8. THE PLINTH (the hall's: navy steel, a black-and-yellow band) under the channel's last stretch and the hatch, on the deck by
  // the pump room's corner and on back over the old bar (its front on the deck is play.js JHP.plinth, a wall)
  // (hall-plinth, 2026-12-11) its front rounded round THE DROGUE (play.js HP.drogue, JHP.plinth), which is sunk in it
  const DRG = SIM.DRG, PL = closedCurve(DRG ? plinthAround(DRG, DRG.r + 3) : DHP.plinth, 64);
  slab(PL, 0, DK + 3, 2.5, [navy, hzYK], G);
  const drogue = DRG ? buildDrogue(G, M, DK + 3, DRG, { navy, red }) : null;
  // 9. THE LAUNCH CHANNEL (v3): the G-lane carried straight on. Its two walls are the lane's own (render3d draws the lane's up to
  // the cup, with no cap now): 22 out from the line, 5 each side of that, red with an amber band on a rounded top, 26 high while
  // the floor is low, then 12 over the floor as it climbs; the floor the lane's navy, from the cup's rim on up; the right wall
  // opens at DHP.gap (the shut throw's way out), a flap rising into the opening once the way is open
  const HG = hmap(scene, 30, 260, -40, 300, 2, (q) => !mine(q));
  const ground = (x, y) => (inPoly(PL, x, y) ? DK + 3 : Math.max(0, HG.at(x, y)));
  const sAt = (y) => { let b = 0, bd = 1e9; for (let sv = 0; sv <= GR.L; sv += 0.5) { const d = Math.abs(SIM.railPos(GR, sv)[1] - y); if (d < bd) { bd = d; b = sv; } } return b; };
  let sEnd = GR.L; for (let sv = 0; sv <= GR.L; sv += 0.5) { const p = SIM.railPos(GR, sv); if (Math.hypot(p[0] - W0.x, p[1] - W0.y) <= W0.R - 12) { sEnd = sv; break; } }      // (well inside the drum: the walls' flat ends hid in it)
  const tanAt = (sv) => { const a = SIM.railPos(GR, Math.max(0, sv - 2)), b = SIM.railPos(GR, Math.min(GR.L, sv + 2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const WI = DHP.wi, HW = DHP.wall, WC = WI + HW;      // inner half-width; a wall's half-thickness; its centre line's offset
  // the wall's top over a floor at f: the lane's 26 while the floor is low, then wallH over it, joined by a soft max (no knee)
  const topAt = (f) => { const t = f + DHP.wallH, L = DHP.laneTop, k = 5; return k * Math.log(Math.exp(t / k) + Math.exp(L / k)); };
  const FA = SIM.GLF, sGate = sAt(DHP.gateY), sGap0 = sAt(FA.gap[1]), sGap1 = sAt(FA.gap[0]), sFloor = sAt(DHP.floorFrom);
  const redWall = P0(M, '#C23A2C', { roughness: 0.42, metalness: 0.35, clearcoat: 0.3, side: T.DoubleSide }), amber = P0(M, '#F0B04A', { roughness: 0.32, metalness: 0.15, side: T.DoubleSide });
  // one wall (side sd: -1 left, 1 right) from s0 to s1: a rounded-top section swept along the line, closed at both ends
  const wallPiece = (sd, s0, s1, parent) => { const NS = Math.max(4, Math.ceil((s1 - s0) / 3)), rings = [];
    for (let i = 0; i <= NS; i++) { const sv = s0 + (s1 - s0) * i / NS, p = SIM.railPos(GR, Math.max(0, sv)), [tx, ty] = tanAt(Math.max(0, sv)), n = [-ty, tx], c = [p[0] + n[0] * WC * sd, p[1] + n[1] * WC * sd];
      const top = topAt(p[2]); let gb = 1e9; for (const u of [-HW, 0, HW]) gb = Math.min(gb, ground(c[0] + n[0] * u, c[1] + n[1] * u)); rings.push({ c, n, top, bot: Math.min(gb, p[2]) - 1 }); }
    const prof = (q) => { const o = [[HW, q.bot]], rr = 2.5; for (let k = 0; k <= 4; k++) { const a = k / 4 * Math.PI / 2; o.push([HW - rr + Math.cos(a) * rr, q.top - rr + Math.sin(a) * rr]); }
      for (let k = 0; k <= 4; k++) { const a = Math.PI / 2 + k / 4 * Math.PI / 2; o.push([-HW + rr + Math.cos(a) * rr, q.top - rr + Math.sin(a) * rr]); } o.push([-HW, q.bot]); return o; };
    const np = prof(rings[0]).length, pos = [], idx = [];
    for (const q of rings) for (const [u, h] of prof(q)) pos.push(WX(q.c[0] + q.n[0] * u), h, WZ(q.c[1] + q.n[1] * u));
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < np; k++) { const a = (i - 1) * np + k, b = (i - 1) * np + (k + 1) % np, c = i * np + k, d = i * np + (k + 1) % np; idx.push(a, c, b, b, c, d); }
    for (const [ri, flip] of [[0, false], [rings.length - 1, true]]) { const pr = prof(rings[ri]), base = ri * np; for (const [a, b, c] of earcut2(pr)) idx.push(base + a, base + (flip ? c : b), base + (flip ? b : c)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, redWall); m.castShadow = true; m.receiveShadow = true; parent.add(m);
    // the amber band along its top (the lane's: an edge made of value)
    const bp = [], bi = []; rings.forEach((q) => { for (const u of [-2.2, 2.2]) bp.push(WX(q.c[0] + q.n[0] * u), q.top + 0.35, WZ(q.c[1] + q.n[1] * u)); });
    for (let i = 1; i < rings.length; i++) { const f = (i - 1) * 2; bi.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); }
    const bg = new T.BufferGeometry(); bg.setAttribute('position', new T.Float32BufferAttribute(bp, 3)); bg.setIndex(bi); bg.computeVertexNormals();
    parent.add(new T.Mesh(bg, amber));
    return rings; };
  // (from 3 below the line's start: the lane's walls end there, at the cup's middle, so the two overlap and no seam shows)
  wallPiece(-1, -3, sEnd, G);
  const rR0 = wallPiece(1, -3, sGap0, G), rR1 = wallPiece(1, sGap1, sEnd, G);
  // the opening's two ends: brass noses, as at the lane's mouth
  for (const q of [rR0[rR0.length - 1], rR1[0]]) { const h = q.top - 2.5; const c = new T.Mesh(new T.CylinderGeometry(HW + 0.4, HW + 0.4, h - q.bot, 20), M.brass); c.position.set(WX(q.c[0]), (h + q.bot) / 2, WZ(q.c[1])); G.add(c);
    const d = new T.Mesh(new T.SphereGeometry(HW + 0.4, 20, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.brass); d.scale.y = 2.5 / (HW + 0.4); d.position.set(WX(q.c[0]), h, WZ(q.c[1])); G.add(d); }
  // the floor: the lane's navy, from the cup's rim on up to the hatch
  { const fpos = [], fidx = [], NS = 90;
    for (let i = 0; i <= NS; i++) { const sv = sFloor + (sEnd - sFloor) * i / NS, p = SIM.railPos(GR, sv), [tx, ty] = tanAt(sv), n = [-ty, tx]; for (const u of [-WI - 1, WI + 1]) fpos.push(WX(p[0] + n[0] * u), p[2] + 0.3, WZ(p[1] + n[1] * u)); }
    for (let i = 1; i <= NS; i++) { const f = (i - 1) * 2; fidx.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); }
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fg.setIndex(fidx); fg.computeVertexNormals();
    const fl = new T.Mesh(fg, P0(M, '#1B2438', { roughness: 0.55, clearcoat: 0.4, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); fl.receiveShadow = true; G.add(fl); }
  // the chevrons: on the G-lane's floor and on up the channel's floor to the hatch, pointing up; lit amber all the way once open
  U.chevOff = new T.MeshStandardMaterial({ color: 0xF1E4CC, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });
  U.chevOn = new T.MeshBasicMaterial({ color: col('#FFB02E'), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });
  const chevron = (x, y, z, ang, slope, k) => { const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-6, -8, 0, -1, -8, 0, 7, 0, 0, 2, 0, 0, -1, 8, 0, -6, 8, 0].map((v) => v * (k || 1)), 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
    const grp = new T.Group(); grp.position.set(WX(x), z, WZ(y)); grp.rotation.y = -ang; G.add(grp); const tilt = new T.Group(); tilt.rotation.z = slope; grp.add(tilt);
    const m = new T.Mesh(cg, U.chevOff); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; tilt.add(m);
    const gl = new T.Mesh(new T.PlaneGeometry(26 * (k || 1), 26 * (k || 1)), M.glow('#FFD27A', 0)); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.6; gl.renderOrder = 6; tilt.add(gl); U.chev.push({ m, gl }); };
  { const L = SIM.LOOP; for (const y of DHP.laneChev) { let b = 0, bd = 1e9; for (let sv = 0; sv < L.kickS; sv += 0.5) { const d = Math.abs(SIM.railPos(L, sv)[1] - y); if (d < bd) { bd = d; b = sv; } }
      const p = SIM.railPos(L, b), q = SIM.railPos(L, b + 2); chevron(p[0], p[1], 0.35, Math.atan2(q[1] - p[1], q[0] - p[0]), 0, 1.15); } }
  for (let sv = sGate + 22; sv < sEnd - 14; sv += 38) { const p = SIM.railPos(GR, sv), [tx, ty] = tanAt(sv), q = SIM.railPos(GR, sv + 2);
    chevron(p[0], p[1], p[2] + 0.7, Math.atan2(ty, tx), Math.atan2(q[2] - p[2], Math.hypot(q[0] - p[0], q[1] - p[1])), 1.15); }
  // 10. THE ROOF HATCH at the channel's end: a navy drum with a brass collar, its well dark while the way is shut, sky-lit once
  // open; a ring of bulbs on the collar. (30 left of the old roof hatch's (258, -14), where a ball rolling down the pad's left
  // funnel wall into its drain passed through the drum; here it clears it by 12)
  { const H = W0.top;
    lathe([[W0.R + 0.4, 0], [W0.R + 0.4, H - 4], [W0.R, H - 1.5]], W0.x, W0.y, navy, G, 48);
    lathe([[W0.r, H - 6], [W0.r, H + 1.2], [W0.r + 1.6, H + 2.4], [W0.R - 1.6, H + 2], [W0.R, H], [W0.R + 0.5, H - 2]], W0.x, W0.y, M.brass, G, 56);
    U.wellM = new T.MeshBasicMaterial({ color: 0x070A10, side: T.BackSide, toneMapped: false });
    const well = new T.Mesh(new T.CylinderGeometry(W0.r - 0.2, W0.r - 0.2, W0.depth, 44, 1, true), U.wellM); well.position.set(WX(W0.x), H - W0.depth / 2, WZ(W0.y)); G.add(well);
    U.floorM = new T.MeshBasicMaterial({ color: 0x070A10, toneMapped: false });
    const fl = new T.Mesh(new T.CircleGeometry(W0.r - 0.2, 44), U.floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(WX(W0.x), H - W0.depth, WZ(W0.y)); G.add(fl);
    U.hglow = new T.Mesh(new T.PlaneGeometry(W0.R * 2.4, W0.R * 2.4), M.glow('#9FD8FF', 0)); U.hglow.rotation.x = -Math.PI / 2; U.hglow.position.set(WX(W0.x), H + 3, WZ(W0.y)); U.hglow.renderOrder = 6; G.add(U.hglow);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3; U.bulbs.push(alamp(G, M, W0.x + Math.cos(a) * (W0.r + 2.6), W0.y + Math.sin(a) * (W0.r + 2.6), H + 1.6, 2.2)); } }
  // 11. THE FLAP (v4): a moulded black-and-yellow slab on a chrome pivot at its hinge (the physics' line through it: play.js
  // LOOP turns the ball where its centre comes half + 15 off it), the hall's three mission lenses on its top; the pivot runs up
  // into the post of the lamp, red shut, green open
  { const [hx, hy] = FA.hinge, hz = SIM.railPos(GR, sAt(hy))[2], H = DHP.flapH, Lf = Math.hypot(FA.tip[0] - hx, FA.tip[1] - hy), th = 2 * FA.half;
    const ang = (q) => Math.atan2(-(q[1] - hy), q[0] - hx);
    U.flapA = [ang(FA.tip), ang(FA.open)]; if (U.flapA[0] - U.flapA[1] > Math.PI) U.flapA[0] -= 2 * Math.PI; if (U.flapA[1] - U.flapA[0] > Math.PI) U.flapA[0] += 2 * Math.PI;
    const piv = new T.Group(); piv.position.set(WX(hx), hz, WZ(hy)); G.add(piv); U.flapG = piv; piv.rotation.y = U.flapA[0];
    const slab = new T.Mesh(new T.BoxGeometry(Lf - th, H, th), [hazardYb, hazardYb, hzYK, hazardYb, hzYK, hzYK]); slab.position.set((Lf - th) / 2 + th / 2, H / 2, 0); slab.castShadow = true; piv.add(slab);
    const nose = new T.Mesh(new T.CylinderGeometry(FA.half, FA.half, H, 16), hazardYb); nose.position.set(Lf - FA.half, H / 2, 0); nose.castShadow = true; piv.add(nose);
    U.mis = [0.35, 0.55, 0.75].map((u) => { const mat = new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false }); const l = new T.Mesh(new T.SphereGeometry(2.6, 14, 7, 0, Math.PI * 2, 0, Math.PI / 2), mat); l.position.set(u * Lf, H + 0.2, 0); piv.add(l);
      return { set(hex, on) { mat.color.set(hex).multiplyScalar(on ? 1.15 : 0.25); } }; });
    // the pivot and its post, the lamp on top
    const ph = H + 8, po = new T.Mesh(new T.CylinderGeometry(3.4, 3.8, ph, 18), M.chrome); po.position.set(WX(hx), hz + ph / 2, WZ(hy)); po.castShadow = true; G.add(po);
    for (const yy of [3, H - 3]) { const kn = new T.Mesh(new T.CylinderGeometry(4.6, 4.6, 3.2, 18), M.brass); kn.position.set(WX(hx), hz + yy, WZ(hy)); G.add(kn); }
    U.lampM = new T.MeshBasicMaterial({ color: col('#FF2A1A'), toneMapped: false });
    const lm = new T.Mesh(new T.SphereGeometry(7, 24, 12), U.lampM); lm.scale.y = 0.85; lm.position.set(WX(hx), hz + ph + 5, WZ(hy)); G.add(lm);
    const cap = new T.Mesh(new T.CylinderGeometry(7.6, 7.6, 1.6, 22), M.chrome); cap.position.set(WX(hx), hz + ph + 0.4, WZ(hy)); G.add(cap);
    U.lampGl = new T.Mesh(new T.PlaneGeometry(56, 56), M.glow('#FF2A1A', 0.8)); U.lampGl.position.set(WX(hx), hz + ph + 8, WZ(hy)); U.lampGl.rotation.x = -Math.PI / 2; U.lampGl.renderOrder = 7; G.add(U.lampGl);
    info0.flap = { len: +Lf.toFixed(1), angDeg: U.flapA.map((a) => +(a / D2R).toFixed(0)), contact: FA.contact }; }
  // 12. THE ARRIVAL (v2): chevrons from the hatch up to the way-in at the top of the pad's left inlane, flush with what they lie
  // on, and the way-in itself, a brass ring round a dark mouth in the inlane's floor (the ball comes up out of it: ball())
  { const HA = hmap(scene, 40, 140, -200, -30, 1, (q) => !mine(q)), pts = DHP.arrive.concat([DHP.wayIn]);
    U.arrOff = new T.MeshStandardMaterial({ color: 0x3A4A66, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });
    for (let i = 0; i < DHP.arrive.length; i++) { const [x, y] = pts[i], [nx, ny] = pts[i + 1], a = Math.atan2(ny - y, nx - x), h = Math.max(0, HA.at(x, y)) + 0.6;
      const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-5, -7, 0, -1, -7, 0, 6, 0, 0, 2, 0, 0, -1, 7, 0, -5, 7, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
      const on = new T.MeshBasicMaterial({ color: col('#BFE9FF'), toneMapped: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
      const grp = new T.Group(); grp.position.set(WX(x), h, WZ(y)); grp.rotation.y = -a; G.add(grp);
      const m = new T.Mesh(cg, U.arrOff); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; grp.add(m);
      const gl = new T.Mesh(new T.PlaneGeometry(24, 24), M.glow('#9FD8FF', 0)); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.6; gl.renderOrder = 6; grp.add(gl);
      U.arr.push({ m, gl, on }); }
    const [wx, wy] = DHP.wayIn, wh = Math.max(0, HA.at(wx, wy));
    const ring = new T.Mesh(new T.TorusGeometry(R + 2.4, 1.5, 10, 40), M.brass); ring.rotation.x = Math.PI / 2; ring.position.set(WX(wx), wh + 0.4, WZ(wy)); G.add(ring);
    U.wayM = new T.MeshBasicMaterial({ color: 0x070A10, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    const mouth = new T.Mesh(new T.CircleGeometry(R + 1.6, 40), U.wayM); mouth.rotation.x = -Math.PI / 2; mouth.position.set(WX(wx), wh + 0.3, WZ(wy)); mouth.renderOrder = 4; G.add(mouth);
    U.wayGl = new T.Mesh(new T.PlaneGeometry(64, 64), M.glow('#9FD8FF', 0)); U.wayGl.rotation.x = -Math.PI / 2; U.wayGl.position.set(WX(wx), wh + 1, WZ(wy)); U.wayGl.renderOrder = 6; G.add(U.wayGl); }
  const info = Object.assign(info0, { ms: Math.round(performance.now() - t0), cut: cut.map((c) => c.tris), sGate: +sGate.toFixed(1), sEnd: +sEnd.toFixed(1), gap: [+sGap1.toFixed(1), +sGap0.toFixed(1)] });
  let lastKey = '';
  // way 0..1 (the barrier's eased swing; 1 open); arrive 0..1 through the pad's arrival (or < 0); lamps: the three mission
  // lamps' states (0 dark, 1 lit)
  const update = (way, arrive, lamps) => {
    way = Math.max(0, Math.min(1, way)); const k = arrive > 0 && arrive < 1 ? arrive : -1;
    const key = way.toFixed(3) + '|' + k.toFixed(3) + '|' + (lamps || []).join('');
    if (key === lastKey) return; lastKey = key;
    const on = way > 0, full = way >= 1;
    const e = ss(0, 1, way);
    const sw = ss(1 - DHP.swing / (SIM.K.GATE_DROP || 1), 1, e);                     // (v4: the flap swings up in the way's last swing s)
    U.flapG.rotation.y = lerp(U.flapA[0], U.flapA[1], sw);
    const lc = on ? '#3EE07A' : '#FF2A1A'; U.lampM.color.set(lc); U.lampGl.material.color.set(lc);
    const flash = k > 0 ? Math.sin(k * Math.PI) : 0;
    U.wellM.color.set(on ? '#9FD8FF' : '#070A10'); if (on) U.wellM.color.multiplyScalar(0.3 + 0.7 * way + 0.6 * flash);
    U.floorM.color.set(on ? '#E4F6FF' : '#070A10'); if (on) U.floorM.color.multiplyScalar(0.4 + 0.8 * way);
    // (shut, the hatch's ring burns red round a dark well: a cold reader took a ring of white bulbs for "lit, open")
    U.hglow.material.color.set(on ? '#9FD8FF' : '#FF2A1A'); U.hglow.material.opacity = on ? 0.75 * way + 0.25 * flash : 0.3;      // (v3: open, the destination glows)
    U.bulbs.forEach((b, i) => b.set(on ? '#9FD8FF' : '#FF2A1A', on ? (i % 2 === 0 || full) : true));
    for (const c of U.chev) { c.m.material = full ? U.chevOn : U.chevOff; c.gl.material.opacity = full ? 0.45 : 0; }
    U.mis.forEach((m, i) => m.set(full ? '#3EE07A' : '#FFB43C', full || !!(lamps && lamps[i])));
    U.arr.forEach((c, i) => { const v = k > 0 ? Math.max(0, 1 - Math.abs(k * 4 - i - 0.5)) : 0; c.m.material = v > 0.2 ? c.on : U.arrOff; c.gl.material.opacity = 0.6 * v; });
    if (U.wayGl) U.wayGl.material.opacity = k > 0.6 ? 0.7 * (1 - (k - 0.6) / 0.4) : k > 0 ? 0.7 * k / 0.6 : 0;      // (the way-in lights as the chevrons reach it)
  };
  // THE BALL up the launch channel is drawn at the rail's own heights (render3d); in the hatch's well, and once the stage is won
  // (play.js w.wonUp), it is under the well's floor, out of sight. Returns { x, y, h, sink } or null
  const ball = (w) => {
    if (w.rail >= 0 && w.rail === GR.id) { const near = Math.hypot(w.x - W0.x, w.y - W0.y) < W0.r; return { x: w.x, y: w.y, h: (w.z || 0) + R, sink: near && (w.z || 0) < W0.top - 8 }; }
    if (w.phase === 'won' && w.wonUp) return { x: W0.x, y: W0.y, h: W0.top - W0.depth - 2 * R, sink: true };
    // (v2: the pad's arrival: under the way-in for ARRIVE.delay (0.5 s), then it comes up out of it over 0.3 s, play.js ARRIVE)
    if (w.arriveIn != null && w.t - w.arriveIn < 0.8) { const k = Math.max(0, (w.t - w.arriveIn - 0.5) / 0.3); return { x: w.x, y: w.y, h: R - 2 * R * (1 - k * k * (3 - 2 * k)), sink: k < 0.5 }; }
    return null;
  };
  update(0, -1, [0, 0, 0]);
  return { update, ball, info, group: G, drogue };
}
// a physical material with the scene's environment (mats' P, for the pool/hall join's own colours)
function P0(M, hex, o) { return M.P(hex, o); }
// (hall-plinth, 2026-12-11, the owner's choice A) THE DROGUE: the brass docking cone sunk in the hall's navy plinth (play.js
// HP.drogue, the centrifuge let-go's target). The well: a dark shaft to a floor lit from below (amber), the ball's bottom in it at
// d.floor; the cone's brass lip rolled over at its mouth; EIGHT DOCKING LIGHTS round it on the plinth; THE DOCKING TARGET (a white
// disc with a raised black cross on a standoff) at the plinth's back corner; DOCK printed on the plinth behind it. Its state, each
// frame (update): 'next' while Docking's second step is the next shot (the lights breathe, the well glows), 'hold' 0..1 while it
// holds the ball (the lights fill in round the ring, then all flash as its kicker throws), else resting (dim)
function plinthText(txt, fg, bg, w, h, px) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.beginPath(); g.roundRect(0, 0, w, h, h * 0.3); g.fill(); }
  g.fillStyle = fg; g.font = `900 ${px || Math.round(h * 0.62)}px AscentInter, Inter, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, w / 2, h / 2 + 2);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
function portWell(g, w, h) { const r = g.createRadialGradient(w * 0.5, h * 0.56, 2, w / 2, h / 2, w / 2); r.addColorStop(0, '#FFE2A0'); r.addColorStop(0.3, '#E0901E'); r.addColorStop(0.7, '#5A2C06'); r.addColorStop(1, '#100602'); g.fillStyle = r; g.fillRect(0, 0, w, h); }
// the plinth's outline with its front rounded round the drogue (play.js JHP.plinth's line, out by the wall's thickness: rb)
function plinthAround(d, rb) {
  const arc = Array.from({ length: 10 }, (_, k) => { const a = (150 - k * 20) * D2R; return [d.at[0] + rb * Math.cos(a), d.at[1] + rb * Math.sin(a)]; });
  return [[201, -6], [176, 24], [160, 44], [166, 53]].concat(arc, [[244, 20], [238, 8], [220, -4]]);
}
function buildDrogue(G, M, top, d, C) {
  const X = d.at[0], Y = d.at[1], amber = '#FFB02E', U = { lamps: [] };
  const shadow = (o) => { o.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.receiveShadow = true; } }); return o; };
  // the well: its wall (seen inside the cone) and its floor, lit from below; the floor's light the frame sets (U.floorM)
  const wellM = new T.MeshBasicMaterial({ color: col('#1A0E04'), side: T.BackSide, toneMapped: false });
  const well = new T.Mesh(new T.CylinderGeometry(16.4, 16.4, top - d.floor + 2, 44, 1, true), wellM); well.position.set(WX(X), (top + d.floor) / 2, WZ(Y)); G.add(well);
  U.floorM = new T.MeshBasicMaterial({ map: canvas(128, 128, portWell), color: 0xFFFFFF, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
  const fl = new T.Mesh(new T.CircleGeometry(16.5, 44), U.floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(WX(X), top + 0.35, WZ(Y)); fl.renderOrder = 4; G.add(fl);
  // the brass cone: up out of the well, flaring to its rolled lip at the mouth (d.mouth), down onto the plinth; a dark seat ring
  // under the lip where it meets the navy (its contact shadow)
  const brass2 = M.brass.clone(); brass2.side = T.DoubleSide;
  lathe([[16.6, top - 3], [16.6, top - 0.4], [17.5, top + 1.2], [18.7, d.mouth - 1.2], [19.6, d.mouth - 0.1], [20.6, d.mouth], [21.4, d.mouth - 0.7], [21.7, top + 1.2], [21.9, top - 0.2]], X, Y, brass2, G, 64);
  { const sr = new T.Mesh(new T.RingGeometry(21.6, 24.2, 48), new T.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    sr.rotation.x = -Math.PI / 2; sr.position.set(WX(X), top + 0.2, WZ(Y)); sr.renderOrder = 3; G.add(sr); }
  // its glow over the mouth (the frame sets it)
  U.glow = new T.Mesh(new T.PlaneGeometry(72, 72), M.glow(amber, 0)); U.glow.rotation.x = -Math.PI / 2; U.glow.position.set(WX(X), d.mouth + 3, WZ(Y)); U.glow.renderOrder = 6; G.add(U.glow);
  // the eight docking lights round it on the plinth, clockwise from the front
  for (let k = 0; k < 8; k++) { const a = (90 - k * 45) * D2R, x = X + Math.cos(a) * 23.4, y = Y + Math.sin(a) * 23.4, g = new T.Group(); g.position.set(WX(x), top, WZ(y)); G.add(g);
    const mat = new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const lens = new T.Mesh(new T.SphereGeometry(1.9, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), mat); lens.scale.y = 0.7; g.add(lens);
    const rim = new T.Mesh(new T.TorusGeometry(2.5, 0.65, 8, 24), M.chrome); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; g.add(rim);
    const gl = new T.Mesh(new T.PlaneGeometry(12, 12), M.glow(amber, 0)); gl.rotation.x = -Math.PI / 2; gl.position.y = 1.4; gl.renderOrder = 6; g.add(gl);
    U.lamps.push({ set(v) { mat.color.set(amber).multiplyScalar(0.18 + 1.0 * v); gl.material.opacity = 0.62 * v; } }); }
  // the docking target, on a chrome standoff at the plinth's back right, leaning back to the eye
  { const tx = 232, ty = 10, g = new T.Group(); g.position.set(WX(tx), top, WZ(ty)); G.add(g);
    const post = new T.Mesh(new T.CylinderGeometry(1.8, 2.4, 22, 14), M.chrome); post.position.y = 11; g.add(post);
    const ft = new T.Mesh(new T.CylinderGeometry(5, 6, 2.5, 20), C.navy); ft.position.y = 1.2; g.add(ft);
    const disc = new T.Group(); disc.position.y = 24; disc.rotation.x = -0.95; g.add(disc);
    const d0 = new T.Mesh(new T.CylinderGeometry(10.5, 10.5, 1.8, 40), M.P('#F7F4EC', { roughness: 0.3, clearcoat: 0.8 })); d0.rotation.x = Math.PI / 2; disc.add(d0);
    const rimT = new T.Mesh(new T.TorusGeometry(10.6, 1.1, 10, 40), C.red); disc.add(rimT);
    for (const r of [0, Math.PI / 2]) { const b = new T.Mesh(capsuleGeo(0.9, 13, 4, 8), M.P('#16181C')); b.rotation.z = r; b.position.z = 1.2; disc.add(b); }
    const so = new T.Mesh(new T.CylinderGeometry(0.8, 0.8, 7, 8), M.P('#16181C')); so.rotation.x = Math.PI / 2; so.position.z = 4.5; disc.add(so);
    for (const r of [0, Math.PI / 2]) { const b = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, 7, 8), C.red); b.rotation.z = r; b.position.z = 8; disc.add(b); }
    shadow(g); }
  // DOCK printed on the plinth behind it, turned to the eye
  { const m = new T.Mesh(new T.PlaneGeometry(26, 9.5), new T.MeshStandardMaterial({ map: plinthText('DOCK', '#FFD27A', '#0B1530', 256, 96), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
    m.rotation.x = -Math.PI / 2; m.position.set(WX(X - 2), top + 0.15, WZ(Y - 33)); m.renderOrder = 4; G.add(m); }
  let last = '';
  const update = (state, k, beat) => {
    const key = state + '|' + (k || 0).toFixed(2) + '|' + (beat || 0).toFixed(2); if (key === last) return; last = key;
    const glowK = state === 'hold' ? 1 : state === 'next' ? 0.35 + 0.65 * beat : state === 'ride' ? 0.5 + 0.5 * beat : 0;
    U.lamps.forEach((L, i) => L.set(state === 'hold' ? (k < 0.8 ? (i < Math.ceil(k / 0.8 * 8) ? 1 : 0.1) : (Math.floor(k * 30) % 2 ? 1 : 0.35)) : state === 'next' ? 0.35 + 0.65 * beat : state === 'ride' ? (Math.floor(beat * 8 + i) % 8 < 2 ? 1 : 0.3) : 0.16));
    U.floorM.color.setScalar(0.32 + 0.9 * glowK); U.glow.material.opacity = 0.55 * glowK;
  };
  update('rest', 0, 0);
  return { update };
}
// ======================================================================================================================
// THE PAD / TANKS JOIN (2026-12-11): the launch pad's top is the fuel tank's cream dome (its bottom, bulging down onto the
// pad's skirt); the fuel tanks' room begins over its crest. No grey bar: the slab behind the crest is carved out, and along the
// crest stands a skyline of the two rooms' things at their own heights: the way up's MANWAY (left), the tanks' HELIUM BOTTLES
// in a saddle, its PRESSURE GAUGE, the LOX FILL VALVE at the top of the dome with its frosted line down the dome's face, the
// pad's amber BEACON, another helium bottle, and the pad's UMBILICAL PLUG on the dome's right shoulder.
// THE WAY UP is the dome hatch's own (play.js, unchanged): the LOX line throws the ball up the skirt's column into the hatch's
// kicker at the dome's foot; once the rocket has lifted off (loxUp) the kicker fires it up the line RAMP_E2 into the tank and
// on under the fuel tanks' floor to the way-in hatch over their left inlane. It is drawn as ONE RED CHUTE up the dome's face on
// RAMP_E2's own line, from the kicker to the manway on the crest, then glass bubbles over the run under the tanks' floor to the
// way-in hatch. Seen whole from the first second.
// LOCKED AT ITS FOOT, where the shut kicker already turns the ball back (it pays and kicks it out right, over the lanes): a
// black-and-yellow boom across the chute's mouth, a red lamp on the dome beside it, the pad's three mission
// lamps beside that. Through the ignition (K.IGNITE_T) the lamp flashes amber; at liftoff the boom swings up as the hatch's
// fork turns (K.FORK_T), the lamp goes green, the chevrons, the manway and the bubbles light. It stays open (the rocket has
// lifted off). THE ARRIVAL in the fuel tanks: the bubbles chase the ball under the floor, and three chevrons on the inlane
// from the way-in hatch toward the left flipper light as it comes out (draw only; nothing in the tanks' play).
export const DPT = {
  R: 15, deck: 56,
  chute: { wi: 18, wiMouth: 27, flare: 30, wall: 5, wallH: 13 },
  manway: { y: -993, r: 15, R: 21 },
  lamp: [230, -951, 8.5],                      // the red / green lamp on the dome, right of the chute's foot (x, y, r)
  lamps: [[252, -948], [270, -946], [288, -945]],      // the pad's three mission lamps beside it, on the dome
  bottles: [[184, -979, 13], [208, -981, 13]], bottle2: [374, -979, 15], glass: [352, -962, -936],
  gauge: [252, -979], valve: [300, -981], beacon: [333, -977], plug: [446, -976],
  // the fuel tanks' deck plate lapping down over the dome's crest in separate tongues (x from, x to, depth down the face, a
  // tilt of its lowest point), the cream dome showing to the crest in the bays between, where the pad's things stand
  flaps: [[30, 104, 20, 0.3], [150, 234, 30, -0.35], [268, 330, 25, 0.2], [356, 422, 33, -0.25], [470, 566, 21, 0.3]],
  wayIn: [100, -1308], arrive: [26, 44, 62],    // the way-in hatch (play.js FP.wayIn); the arrival's chevrons, this far along the release
  // (v2) the way up from the flipper: chevrons up the LOX ramp at these lengths along it; the red runway in the skirt up the column
  // (x of the hatch), its half-width, its bands (pad-local y, from the ramp's end up, open round lane I's insert), chevrons on it
  skirt: 56, run: { rampS: [70, 130, 190, 245], half: 17, bands: [[334, 214], [172, 124]], chevY: [300, 250, 150] },
};
const EP_X = (SIM) => SIM.EP ? SIM.EP.hatch[0] : 201.5;
function dial(g, w, h) {
  g.fillStyle = '#F6F1E4'; g.beginPath(); g.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); g.fill();
  g.strokeStyle = '#1A2233'; g.lineWidth = 3; for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.75 + k * 0.15); g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * w * 0.34, h / 2 + Math.sin(a) * h * 0.34); g.lineTo(w / 2 + Math.cos(a) * w * 0.44, h / 2 + Math.sin(a) * h * 0.44); g.stroke(); }
  g.strokeStyle = '#D23C2E'; g.lineWidth = 7; g.beginPath(); g.arc(w / 2, h / 2, w * 0.39, Math.PI * 2.0, Math.PI * 2.25); g.stroke();
  g.strokeStyle = '#D23C2E'; g.lineWidth = 4; g.beginPath(); g.moveTo(w / 2, h / 2); g.lineTo(w / 2 + Math.cos(-0.4) * w * 0.36, h / 2 + Math.sin(-0.4) * h * 0.36); g.stroke();
  g.fillStyle = '#1A2233'; g.beginPath(); g.arc(w / 2, h / 2, w * 0.05, 0, Math.PI * 2); g.fill();
}
export function buildPadTanks(scene, SIM, o) {
  const t0 = performance.now(), M = mats(scene), K = SIM.K, R = DPT.R, DK = DPT.deck, r = SIM.RAMP_E2, C = DPT.chute;
  const domeH = o.domeH, crestY = o.domeTop, ENG = SIM.ENG, rimY = (x) => ENG.domeRim(x) - 1000;
  const mine = (q) => { let p = q; while (p) { if (p.userData && p.userData.organic) return true; p = p.parent; } return false; };
  // 1. TODAY OUT: the bar between the rooms, wall to wall but for the drain's throat (its dark floor kept), behind the dome's crest
  const cut = [carve(scene, (x, y, h) => y > -1015.5 && y < -986.5 && h > -1.5 && h < 66 && !(x > 258 && x < 342), mine, [-60, 660, -1016, -986]),
    // (and the cabinet's side rails' ends over the old bar, outside the walls: a light bar 42 px long at each side, runs.py)
    carve(scene, (x, y, h) => (x < 41 || x > 559) && y > -1016 && y < -984 && h > 40 && h < 90, mine, [-80, 680, -1017, -983])];
  const G = new T.Group(); G.userData.organic = true; G.name = 'junctionPadTanks'; scene.add(G);
  const U = { bulbs: [], chev: [], bubs: [], arr: [] };
  const red = P0(M, '#D3352A', { clearcoat: 0.9 }), navy = P0(M, '#1E3566', { roughness: 0.42, metalness: 0.35, clearcoat: 0.3 });
  const hazardY = P0(M, '#F2B51F', { roughness: 0.3, clearcoat: 0.8 }), hazardYb = P0(M, '#16181C', { roughness: 0.3 });
  const hzYK = P0(M, '#FFFFFF', { map: canvas(128, 32, hazardYK, true), roughness: 0.35 });
  const frost = P0(M, '#EEF4FA', { roughness: 0.55, metalness: 0.05, clearcoat: 0.2 }), green = P0(M, '#2EA35E', { roughness: 0.28, clearcoat: 0.9 });
  // the dome's outward normal at a point on it (the sphere's centre: x 300, table y -1650, height -300)
  const nrm = (x, y) => new T.Vector3(x - 300, domeH(x, y) + 300, y + 1650).normalize();
  const onDome = (grp, x, y, lift) => { const n = nrm(x, y); grp.position.set(WX(x) + n.x * (lift || 0), domeH(x, y) + n.y * (lift || 0), WZ(y) + n.z * (lift || 0)); grp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n); G.add(grp); return grp; };
  // the line: where it leaves the deck over the dome's rim (sA), the manway's centre on it (sM)
  let sA = 0, sM = 0; for (let s = 0; s < r.L; s += 0.5) { const p = SIM.railPos(r, s); if (!sA && p[1] < rimY(p[0])) sA = s; if (p[1] <= DPT.manway.y) { sM = s; break; } }
  const MW = SIM.railPos(r, sM), Hm = domeH(MW[0], crestY) + 5, sE = sM - DPT.manway.r - 1;
  const floorAt = (s) => { const p = SIM.railPos(r, s); const f = Math.max(DK + 0.6, domeH(p[0], Math.max(p[1], crestY)) + 1.2); return s > sE - 12 ? lerp(f, Hm - 1, ss(sE - 12, sE, s)) : f; };
  const wiAt = (s) => C.wi + (C.wiMouth - C.wi) * (1 - ss(sA, sA + C.flare, s));
  const tanAt = (s) => { const a = SIM.railPos(r, Math.max(0, s - 2)), b = SIM.railPos(r, Math.min(r.L, s + 2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // 1b. THE TANKS' DECK lapping over the crest: tongues of the tanks' blue tread draped on the dome's upper face, each to its
  // own rounded edge, a yellow bullnose along it and a navy roll along the crest; the cream dome to the crest in the bays
  { const off = 1.6, NV = 10, t = canvas(128, 128, tread, true);
    const skM = P0(M, '#FFFFFF', { map: t, emissive: '#FFFFFF', emissiveMap: t, emissiveIntensity: 0.22, roughness: 0.45, metalness: 0.2, clearcoat: 0.3, side: T.DoubleSide });
    for (const [x0, x1, D, tilt] of DPT.flaps) { const xc = (x0 + x1) / 2, hw = (x1 - x0) / 2;
      const eAt = (x) => { const u = Math.max(-1, Math.min(1, (x - xc) / hw)); return crestY + Math.max(1.5, D * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(u), 3)), 0.5) * (1 + tilt * u * 0.5)); };
      const X = []; for (let x = x0; x <= x1 + 0.01; x += (x1 - x0) / Math.ceil((x1 - x0) / 2)) X.push(x);
      const pos = [], uv = [], idx = [];
      X.forEach((x) => { const ye = eAt(x); for (let j = 0; j <= NV; j++) { const y = lerp(crestY - 1.5, ye, j / NV), yy = Math.max(y, crestY), n = nrm(x, yy), h = domeH(x, yy); pos.push(WX(x + n.x * off), h + n.y * off, WZ(y + n.z * off)); uv.push(x / 32, y / 32); } });
      for (let i = 1; i < X.length; i++) for (let j = 0; j < NV; j++) { const a = (i - 1) * (NV + 1) + j, b = a + NV + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
      const sk = new T.Mesh(g, skM); sk.receiveShadow = true; sk.castShadow = true; G.add(sk);
      rod(X.map((x) => { const y = eAt(x), n = nrm(x, y); return [x + n.x * (off + 1.6), y + n.z * (off + 1.6), domeH(x, y) + n.y * (off + 1.6)]; }), 3.4, hazardY, G, 8);
      rod(X.map((x) => { const n = nrm(x, crestY); return [x + n.x * 2.2, crestY - 1 + n.z * 2.2, domeH(x, crestY) + n.y * 2.2]; }), 4.2, navy, G, 10); } }
  // 2. THE CHUTE: one piece in red, up the dome's face on the line, its walls' rolled tops chrome, a cream floor with chevrons
  { const rings = []; const s0 = sA - 6;
    for (let k = 0; k <= 48; k++) { const s = s0 + (sE - s0) * k / 48, p = SIM.railPos(r, s), [tx, ty] = tanAt(s); rings.push({ s, p, n: [-ty, tx], f: floorAt(s), w: wiAt(s) }); }
    const hw = C.wall, wh = C.wallH;
    const prof = (q) => [[-(q.w + hw), q.f - 10], [-(q.w + hw), q.f + wh - 2], [-(q.w + hw * 0.5), q.f + wh + 0.6], [-q.w, q.f + wh - 1], [-q.w, q.f], [q.w, q.f], [q.w, q.f + wh - 1], [q.w + hw * 0.5, q.f + wh + 0.6], [q.w + hw, q.f + wh - 2], [q.w + hw, q.f - 10]];
    const np = prof(rings[0]).length, pos = [], idx = [];
    for (const q of rings) for (const [u, h] of prof(q)) pos.push(WX(q.p[0] + q.n[0] * u), h, WZ(q.p[1] + q.n[1] * u));
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < np; k++) { const a = (i - 1) * np + k, b = (i - 1) * np + (k + 1) % np, c = i * np + k, d = i * np + (k + 1) % np; idx.push(a, c, b, b, c, d); }
    for (const [ri, flip] of [[0, false], [rings.length - 1, true]]) { const pr = prof(rings[ri]), base = ri * np; for (const [a, b, c] of earcut2(pr.map(([u, h]) => [u, h]))) idx.push(base + a, base + (flip ? c : b), base + (flip ? b : c)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const body = new T.Mesh(g, red.clone()); body.material.side = T.DoubleSide; body.castShadow = true; body.receiveShadow = true; G.add(body);
    const fpos = [], fidx = []; rings.forEach((q) => { for (const u of [-q.w, q.w]) fpos.push(WX(q.p[0] + q.n[0] * u), q.f + 0.3, WZ(q.p[1] + q.n[1] * u)); });
    for (let i = 1; i < rings.length; i++) { const f = (i - 1) * 2; fidx.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); }
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fg.setIndex(fidx); fg.computeVertexNormals();
    const fl = new T.Mesh(fg, P0(M, '#9E2318', { roughness: 0.45, clearcoat: 0.5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); fl.receiveShadow = true; G.add(fl);
    for (const sd of [-1, 1]) rod(rings.map((q) => { const u = sd * (q.w + hw * 0.5); return [q.p[0] + q.n[0] * u, q.p[1] + q.n[1] * u, q.f + wh + 1.6]; }), 1.3, M.chrome, G, 8);
    U.chevOff = new T.MeshStandardMaterial({ color: 0xF1E4CC, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });
    U.chevOn = new T.MeshBasicMaterial({ color: col('#FFB02E'), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });
    for (const u of [0.42, 0.62, 0.82]) { const s = sA + (sE - sA) * u, p = SIM.railPos(r, s), [tx, ty] = tanAt(s), f = floorAt(s), f2 = floorAt(s + 2), slope = Math.atan2(f2 - f, 2);
      const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-6, -8, 0, -1, -8, 0, 7, 0, 0, 2, 0, 0, -1, 8, 0, -6, 8, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
      const m = new T.Mesh(cg, U.chevOff); const grp = new T.Group(); grp.position.set(WX(p[0]), f + 0.7, WZ(p[1])); grp.rotation.y = -Math.atan2(ty, tx); G.add(grp);
      const tilt = new T.Group(); tilt.rotation.z = slope; grp.add(tilt); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; tilt.add(m);
      const gl = new T.Mesh(new T.PlaneGeometry(26, 26), M.glow('#FFD27A', 0)); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.6; gl.renderOrder = 6; tilt.add(gl); U.chev.push({ m, gl }); } }
  // 2b. ONE PIECE FROM THE FLIPPER (v2, 2026-12-11, the owner: "3, 4 don't seem dependent on the player"): the way up begins at
  // the LOX ramp's mouth, off the right flipper (play.js RAMP_E: its end lets the ball straight up the skirt's column, lane I, into
  // the dome hatch's kicker; nothing else reaches the kicker). Drawn so: chevrons up the LOX ramp's floor, and a red runway inlaid
  // in the skirt up the column from the ramp's end to the hatch (left open round lane I's insert), chevrons on it; all lit amber
  // once the way is open, with the chute's. Draw only: nothing on the skirt stands up, a ball rolls over it all.
  { const RE = SIM.RAMP_E, y3 = SIM.ROOMS[3].y0, X = EP_X(SIM), D = DPT.run, deck = DPT.skirt + 0.25;
    const chev = (x, y, z, ang, slope, k) => { const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-6, -8, 0, -1, -8, 0, 7, 0, 0, 2, 0, 0, -1, 8, 0, -6, 8, 0].map((v) => v * k), 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
      const grp = new T.Group(); grp.position.set(WX(x), z, WZ(y)); grp.rotation.y = -ang; G.add(grp); const tilt = new T.Group(); tilt.rotation.z = slope; grp.add(tilt);
      const m = new T.Mesh(cg, U.chevOff); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; tilt.add(m);
      const gl = new T.Mesh(new T.PlaneGeometry(26 * k, 26 * k), M.glow('#FFD27A', 0)); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.6; gl.renderOrder = 6; tilt.add(gl); U.chev.push({ m, gl }); };
    for (const sv of D.rampS) { const p = SIM.railPos(RE, sv), q = SIM.railPos(RE, sv + 2); chev(p[0], p[1], p[2] + 0.6, Math.atan2(q[1] - p[1], q[0] - p[0]), Math.atan2(q[2] - p[2], Math.hypot(q[0] - p[0], q[1] - p[1])), 1.05); }
    const runM = P0(M, '#C7321F', { roughness: 0.5, clearcoat: 0.6, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
    for (const [ly0, ly1] of D.bands) { const o = rrect(X - D.half, y3 + ly0, 2 * D.half, ly0 - ly1, D.half * 0.9, 0, 6);
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(o.flatMap(([x, y]) => [WX(x), deck, WZ(y)]), 3)); g.setIndex(earcut2(o).flat()); g.computeVertexNormals();
      const m = new T.Mesh(g, runM); m.receiveShadow = true; m.renderOrder = 3; G.add(m);
      rod(o.concat([o[0]]).map(([x, y]) => [x, y, deck + 0.2]), 0.9, M.chrome, G, 6); }
    for (const ly of D.chevY) chev(X, y3 + ly, deck + 0.35, -Math.PI / 2, 0, 1.25); }
  // 3. THE MANWAY on the crest, the chute's top: a navy drum from the floor behind the crest up past it, a brass collar, its
  // well dark while shut, sky-lit once open; a ring of bulbs, red while shut
  { const MR = DPT.manway, x = MW[0], y = MW[1];
    lathe([[MR.R + 0.6, 0], [MR.R + 0.6, Hm - 4], [MR.R, Hm - 1.5]], x, y, navy, G, 48);
    lathe([[MR.r, Hm - 6], [MR.r, Hm + 1.2], [MR.r + 1.6, Hm + 2.4], [MR.R - 1.6, Hm + 2], [MR.R, Hm], [MR.R + 0.6, Hm - 2]], x, y, M.brass, G, 56);
    U.wellM = new T.MeshBasicMaterial({ color: 0x070A10, side: T.BackSide, toneMapped: false });
    const well = new T.Mesh(new T.CylinderGeometry(MR.r - 0.2, MR.r - 0.2, 26, 44, 1, true), U.wellM); well.position.set(WX(x), Hm - 13, WZ(y)); G.add(well);
    U.floorM = new T.MeshBasicMaterial({ color: 0x070A10, toneMapped: false });
    const fl = new T.Mesh(new T.CircleGeometry(MR.r - 0.2, 44), U.floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(WX(x), Hm - 26, WZ(y)); G.add(fl);
    U.hglow = new T.Mesh(new T.PlaneGeometry(MR.R * 2.4, MR.R * 2.4), M.glow('#FF2A1A', 0.3)); U.hglow.rotation.x = -Math.PI / 2; U.hglow.position.set(WX(x), Hm + 3, WZ(y)); U.hglow.renderOrder = 6; G.add(U.hglow);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3; U.bulbs.push(alamp(G, M, x + Math.cos(a) * (MR.r + 3), y + Math.sin(a) * (MR.r + 3), Hm + 1.6, 2.2)); } }
  // 4. THE LOCK at the chute's mouth, over the dome's rim: the boom (hinged at its left post, it swings up), a board in black and
  // yellow leaning back toward the player; posts on the dome either side
  { const s0 = sA + 5, p = SIM.railPos(r, s0), [tx, ty] = tanAt(s0), f = floorAt(s0), a = Math.atan2(ty, tx), H = 28, span = 2 * (wiAt(s0) + C.wall);
    const base = new T.Group(); base.position.set(WX(p[0]), f, WZ(p[1])); base.rotation.y = -a - Math.PI / 2; G.add(base);
    const hinge = new T.Group(); hinge.position.x = -span / 2; base.add(hinge); const gate = new T.Group(); gate.position.x = span / 2; hinge.add(gate); U.gate = hinge;
    const bar = new T.Mesh(new T.CylinderGeometry(5, 5, span, 18), hazardY); bar.rotation.z = Math.PI / 2; bar.position.y = H; bar.castShadow = true; gate.add(bar);
    for (const u of [-0.4, -0.2, 0, 0.2, 0.4]) { const wb = new T.Mesh(new T.CylinderGeometry(5.15, 5.15, span * 0.1, 18), hazardYb); wb.rotation.z = Math.PI / 2; wb.position.set(u * span, H, 0); gate.add(wb); }
    const nb = Math.max(4, Math.round(span / 9));
    for (let k = 0; k < nb; k++) { const x = -span / 2 + span * (k + 0.5) / nb, b = new T.Mesh(new T.CylinderGeometry(1.8, 1.8, H, 10), M.chrome); b.position.set(x, H / 2, 0); b.castShadow = true; gate.add(b); }
    const lean = -0.55, bd = new T.Mesh(new T.BoxGeometry(span, 22, 2.4), [M.chrome, M.chrome, M.chrome, M.chrome, hzYK, hzYK]); bd.position.set(0, H - 11, 0.5); bd.rotation.x = lean; bd.castShadow = true; gate.add(bd);
    for (const sd of [-1, 1]) { const po = new T.Mesh(new T.CylinderGeometry(2.4, 2.8, H + 16, 14), M.chrome); po.position.set(sd * (span / 2 + 2.5), (H + 16) / 2 - 8, 0); po.castShadow = true; base.add(po); }
    }
  // 5. THE LAMP and the pad's three MISSION LAMPS on the dome right of the chute's foot (domed lenses in chrome rims, set into
  // the dome's skin along its normal)
  const domeLamp = (x, y, rr, glowK) => { const grp = onDome(new T.Group(), x, y, 0.3); const mat = new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
    const lens = new T.Mesh(new T.SphereGeometry(rr, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat); lens.scale.y = 0.55; grp.add(lens);
    const rim = new T.Mesh(new T.TorusGeometry(rr + 1, 1.2, 10, 32), M.chrome); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; grp.add(rim);
    const gl = new T.Mesh(new T.PlaneGeometry(rr * glowK, rr * glowK), M.glow('#FFFFFF', 0)); gl.rotation.x = -Math.PI / 2; gl.position.y = rr * 0.6; gl.renderOrder = 7; grp.add(gl);
    return { set(hex, on, k) { mat.color.set(hex).multiplyScalar(on ? 1.15 : 0.25); gl.material.color.set(hex); gl.material.opacity = on ? (k == null ? 0.6 : k) : 0; } }; };
  U.lamp = domeLamp(DPT.lamp[0], DPT.lamp[1], DPT.lamp[2], 5);
  U.mis = DPT.lamps.map(([x, y]) => domeLamp(x, y, 4.6, 4.5));
  // 6. THE SKYLINE on the crest, left to right after the manway: the tanks' helium bottles in a chrome saddle; its pressure
  // gauge on a post; the LOX fill valve at the dome's top, its frosted line down the face to an outlet flange; the pad's amber
  // beacon; another helium bottle; the pad's umbilical plug on the dome's right shoulder, its three hoses
  const crestH = (x) => domeH(x, crestY);
  for (const [x, y, rr] of DPT.bottles.concat([DPT.bottle2])) { const b = domeH(x, y) - 2;
    const sp = new T.Mesh(new T.SphereGeometry(rr, 32, 20), green); sp.position.set(WX(x), b + rr + 3, WZ(y)); sp.castShadow = true; G.add(sp);
    lathe([[0, b + 2 * rr + 2], [2.6, b + 2 * rr + 2], [2.6, b + 2 * rr + 6], [4, b + 2 * rr + 7], [4, b + 2 * rr + 9], [0, b + 2 * rr + 9]], x, y, M.chrome, G, 16);
    rod(Array.from({ length: 13 }, (_, k) => { const a = Math.PI * (0.15 + 0.7 * k / 12); return [x - rr * 0.95 * Math.cos(a), y, b + 3 + rr - rr * 0.95 * Math.sin(a)]; }), 1.3, M.chrome, G, 6);
    lathe([[0, b - 2], [rr * 0.7, b - 2], [rr * 0.6, b + 4], [0, b + 4]], x, y, navy, G, 24); }
  { const [x, y] = DPT.gauge, b = domeH(x, y) - 2; rod([[x, y, b], [x, y, b + 18]], 2, M.chrome, G, 8);
    const gg = new T.Group(); gg.position.set(WX(x), b + 28, WZ(y)); gg.rotation.x = -0.35; G.add(gg);
    const body = new T.Mesh(new T.CylinderGeometry(14, 14, 5, 36), M.chrome); body.rotation.x = Math.PI / 2; gg.add(body);
    const face = new T.Mesh(new T.CircleGeometry(12.4, 36), new T.MeshStandardMaterial({ map: canvas(128, 128, dial), roughness: 0.35, emissive: col('#FFFFFF'), emissiveMap: canvas(128, 128, dial), emissiveIntensity: 0.25 })); face.position.z = 2.6; gg.add(face); }
  { const [x, y] = DPT.valve, b = domeH(x, y) - 3;
    lathe([[0, b], [13, b], [13, b + 4], [8, b + 6], [8, b + 22], [11, b + 22], [11, b + 27], [7, b + 29], [7, b + 34], [0, b + 34]], x, y, frost, G, 36);
    lathe([[11.4, b + 22], [11.4, b + 27]], x, y, red, G, 36);
    const wh = new T.Group(); wh.position.set(WX(x), b + 38, WZ(y)); wh.rotation.x = -0.45; G.add(wh);
    const stem = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, 6, 10), M.chrome); stem.position.y = -2; wh.add(stem);
    wh.add(new T.Mesh(new T.TorusGeometry(12, 2.2, 10, 36), red)); wh.children[1].rotation.x = Math.PI / 2;
    for (let k = 0; k < 3; k++) { const sp = new T.Mesh(new T.CylinderGeometry(1.2, 1.2, 24, 8), red); sp.rotation.z = Math.PI / 2; sp.rotation.y = k * Math.PI / 3; wh.add(sp); }
    // its frosted line down the dome's face to the outlet flange (ly 60), standing 7 off the skin
    const P = []; for (let k = 0; k <= 16; k++) { const yy = lerp(y + 2, -940, k / 16), xx = x + 4 * Math.sin(k / 16 * Math.PI), n = nrm(xx, yy), hh = domeH(xx, yy); P.push([xx + n.x * 7, yy + n.z * 7, hh + n.y * 7]); }
    rod(P, 5.2, frost, G, 14);
    const fg = onDome(new T.Group(), x, -940, 0); const fm = new T.Mesh(new T.CylinderGeometry(10, 10, 5, 32), red); fm.position.y = 4; fg.add(fm);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; const bo = new T.Mesh(new T.SphereGeometry(1.4, 10, 6), M.chrome); bo.position.set(Math.cos(a) * 8, 6.6, Math.sin(a) * 8); fg.add(bo); } }
  { const [x, y] = DPT.beacon, b = domeH(x, y) - 2;
    lathe([[0, b], [7, b], [7, b + 3], [2.4, b + 4], [2.4, b + 30], [6.5, b + 30], [6.5, b + 33], [0, b + 33]], x, y, navy, G, 24);
    lathe([[0, b - 2], [10, b - 2], [10, b + 3], [7, b + 5], [0, b + 5]], x, y, navy, G, 28);
    U.beaconM = new T.MeshBasicMaterial({ color: col('#FFB020'), toneMapped: false });
    const bc = new T.Mesh(new T.SphereGeometry(6.2, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2), U.beaconM); bc.position.set(WX(x), b + 33, WZ(y)); bc.scale.y = 1.4; G.add(bc); }
  // the tanks' LOX SIGHT GLASS: an upright glass tube on the dome's face, blue liquid in it, brass caps, on two brackets
  { const [x, y0, y1] = DPT.glass, P = []; for (let k = 0; k <= 10; k++) { const yy = lerp(y0, y1, k / 10), n = nrm(x, yy); P.push([x + n.x * 8, yy + n.z * 8, domeH(x, yy) + n.y * 8]); }
    rod(P, 4.4, new T.MeshPhysicalMaterial({ color: col('#E8F6FF'), roughness: 0.05, metalness: 0, clearcoat: 1, transparent: true, opacity: 0.45, envMap: M.env }), G, 14);
    rod(P.slice(3), 3.2, P0(M, '#2F8FE8', { roughness: 0.15, emissive: col('#1A5FB0'), emissiveIntensity: 0.4 }), G, 12);
    for (const k of [0, 10]) { const g2 = onDome(new T.Group(), x, lerp(y0, y1, k / 10), 0); const cp = new T.Mesh(new T.CylinderGeometry(6, 6, 9, 20), M.brass); cp.position.y = 8; cp.rotation.x = Math.PI / 2; g2.add(cp); } }
  { const [x, y] = DPT.plug, b = domeH(x, y) - 3, gp = new T.Group(); gp.position.set(WX(x), b, WZ(y)); gp.rotation.y = 0.35; G.add(gp);
    const bx = new T.Mesh(T.RoundedBoxGeometry ? new T.RoundedBoxGeometry(36, 22, 16, 3, 4) : new T.BoxGeometry(36, 22, 16), navy); bx.position.y = 11; bx.castShadow = true; gp.add(bx);
    const st = new T.Mesh(new T.BoxGeometry(36.4, 4, 16.4), hazardY); st.position.y = 17; gp.add(st);
    const hs = [['#F2B51F', -10], ['#D3352A', 0], ['#F7F4EC', 10]];
    for (const [hex, dx] of hs) { const P = []; for (let k = 0; k <= 14; k++) { const u = k / 14, xx = x + dx * 0.9 + u * (62 - dx * 0.4), yy = lerp(y + 6, -936, u), n = nrm(xx, yy); P.push([xx + n.x * 4, yy + n.z * 4, domeH(xx, yy) + n.y * 4 + 6 * Math.sin(u * Math.PI)]); }
      rod(P, 2.6, P0(M, hex, { roughness: 0.4 }), G, 10); } }
  // 7. THE RUN UNDER THE FUEL TANKS' FLOOR: glass bubbles in brass rims over the line from past the crest to the way-in hatch
  { const HB = hmap(scene, 60, 160, -1320, -996, 1, (q) => !mine(q)), W = DPT.wayIn;
    U.bubOff = new T.MeshStandardMaterial({ color: 0x2E6FA4, emissive: col('#1E4E80'), emissiveIntensity: 0.5, roughness: 0.1, envMap: M.env });
    U.bubOn = new T.MeshBasicMaterial({ color: col('#B8E4FF'), toneMapped: false });
    let last = -1e9; for (let s = sM + 20; s < r.L - 4; s += 2) { const p = SIM.railPos(r, s); if (p[1] > -1004 || Math.hypot(p[0] - W[0], p[1] - W[1]) < 28 || s - last < 17) continue;
      const zt = HB.at(p[0], p[1]); if (zt > 41) continue; last = s; const z = Math.max(0, zt) + 0.35;
      const m = new T.Mesh(new T.CircleGeometry(5.4, 28), U.bubOff); m.rotation.x = -Math.PI / 2; m.position.set(WX(p[0]), z, WZ(p[1])); m.renderOrder = 5; G.add(m);
      const rg = new T.Mesh(new T.TorusGeometry(5.9, 0.7, 6, 28), M.brass); rg.rotation.x = Math.PI / 2; rg.position.set(WX(p[0]), Math.max(0, zt) + 0.05, WZ(p[1])); G.add(rg);
      const gl = new T.Mesh(new T.PlaneGeometry(20, 20), M.glow('#9FD8FF', 0)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(p[0]), z + 0.6, WZ(p[1])); gl.renderOrder = 6; G.add(gl);
      U.bubs.push({ m, gl, s }); }
  // 8. THE ARRIVAL: three chevrons flush on the inlane from the way-in hatch along the ball's release (play.js: 45, 160)
    const d = [45, 160], dl = Math.hypot(...d), a = Math.atan2(d[1], d[0]);
    U.arrOff = new T.MeshStandardMaterial({ color: 0x2A4A6E, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    U.arrOn = new T.MeshBasicMaterial({ color: col('#BFE9FF'), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    for (const k of DPT.arrive) { const x = W[0] + d[0] / dl * k, y = W[1] + d[1] / dl * k, z = Math.max(0, HB.at(x, y)) + 0.4;
      const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-5, -7, 0, -1, -7, 0, 6, 0, 0, 2, 0, 0, -1, 7, 0, -5, 7, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
      const m = new T.Mesh(cg, U.arrOff); m.rotation.x = -Math.PI / 2; m.rotation.z = -a; m.position.set(WX(x), z, WZ(y)); m.renderOrder = 4; G.add(m);
      const gl = new T.Mesh(new T.PlaneGeometry(24, 24), M.glow('#9FD8FF', 0)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(x), z + 0.8, WZ(y)); gl.renderOrder = 6; G.add(gl);
      U.arr.push({ m, gl }); } }
  const info = { ms: Math.round(performance.now() - t0), cut: cut.map((c) => c.tris), sA: +sA.toFixed(1), sM: +sM.toFixed(1), manway: [+MW[0].toFixed(1), +MW[1].toFixed(1), +Hm.toFixed(1)], bubbles: U.bubs.length };
  let lastKey = '', prevRail = -1, arrT = -99;
  // each frame: w (the world), t (its clock), lamps (the three mission lamps, 0 / 1), reduced (reduced motion)
  const update = (w, t, lamps, reduced) => {
    const g = w.g, la = g.liftAt != null ? g.liftAt : -1, ia = g.igniteAt != null ? g.igniteAt : -1;
    const way = la >= 0 && t >= la ? (reduced ? 1 : Math.min(1, (t - la) / Math.max(0.05, K.FORK_T || 0.5))) : 0;
    const ign = way === 0 && ia >= 0 && t >= ia, blink = ign && (reduced || Math.floor(t * 4) % 2 === 0);
    const riding = w.rail >= 0 && w.rail === r.id;
    if (prevRail === r.id && !riding) arrT = t; prevRail = w.rail;
    const ak = t - arrT < 1.2 ? (t - arrT) / 1.2 : -1;
    const key = way.toFixed(3) + '|' + (ign ? (blink ? 'b' : 'i') : '') + '|' + lamps.join('') + '|' + (riding ? Math.round(w.rs_) : '') + '|' + (ak >= 0 ? ak.toFixed(2) : '');
    if (key === lastKey) return; lastKey = key;
    const on = way > 0, full = way >= 1;
    U.gate.rotation.z = lerp(0, 82, ss(0, 1, way)) * D2R;
    U.lamp.set(on ? '#3EE07A' : ign ? '#FFB020' : '#FF2A1A', on || !ign || blink, 0.7);
    U.mis.forEach((m, i) => m.set(full ? '#3EE07A' : '#FFB43C', full || !!lamps[i], 0.5));
    U.wellM.color.set(on ? '#9FD8FF' : '#070A10'); if (on) U.wellM.color.multiplyScalar(0.3 + 0.7 * way);
    U.floorM.color.set(on ? '#E4F6FF' : '#070A10'); if (on) U.floorM.color.multiplyScalar(0.4 + 0.8 * way);
    U.hglow.material.color.set(on ? '#9FD8FF' : '#FF2A1A'); U.hglow.material.opacity = on ? 0.45 * way : 0.3;
    U.bulbs.forEach((b, i) => b.set(on ? '#9FD8FF' : '#FF2A1A', on ? (i % 2 === 0 || full) : true));
    for (const c of U.chev) { c.m.material = full ? U.chevOn : U.chevOff; c.gl.material.opacity = full ? 0.45 : 0; }
    for (const b of U.bubs) { const near = riding && Math.abs(b.s - w.rs_) < 26; b.m.material = on || near ? U.bubOn : U.bubOff; b.gl.material.opacity = near ? 0.9 : on ? 0.35 : 0; }
    U.arr.forEach((c, i) => { const v = ak > 0 ? Math.max(0, 1 - Math.abs(ak * 4 - i - 0.5)) : 0; c.m.material = v > 0.2 ? U.arrOn : U.arrOff; c.gl.material.opacity = 0.6 * v; });
  };
  // THE BALL fired up the line drawn up the chute: from the kicker's cup it rises onto the chute's floor over the rim, rides it to
  // the manway, and drops into the manway's well out of sight; past the crest render3d's own drawing (under the tanks' floor)
  // takes over. Returns { x, y, h, sink } or null
  const ball = (s) => {
    if (s > sM + 30) return null; const p = SIM.railPos(r, s);
    if (s < sA) return { x: p[0], y: p[1], h: lerp(DK + R, floorAt(sA) + R, ss(0, sA, s)) };
    if (s < sE) return { x: p[0], y: p[1], h: floorAt(s) + R };
    const k = ss(sE, sM, s); return { x: lerp(p[0], MW[0], k), y: lerp(p[1], MW[1], k), h: lerp(Hm + R, Hm - 40, ss(sE, sM + 10, s)), sink: s > sE + 4 };
  };
  update({ g: { liftAt: -1, igniteAt: -1 }, rail: -1 }, 0, [0, 0, 0], false);
  return { update, ball, info, group: G };
}
// ======================================================================================================================
// THE TANKS / CAPSULE JOIN (2026-12-11): the fuel tanks' top is the separation plane, and the capsule's flippers stand right
// over it. No bar across the table: the separation ring's bulkhead is gone (render3d JTC). The fuel deck's copper plate reaches
// up over the slab in tongues onto the capsule's flipper houses, the capsule's teal padded mouldings come down between them,
// and along that uneven edge stand things of both rooms at their own heights: the tanks' separation bolts and a helium bottle,
// the capsule's helmet, a star tracker and an oxygen canister.
// THE WAY UP is the fuel tanks' own (play.js, unchanged): the riser kicker fires the ball up the riser's glass to the diverter
// (the fork, at the drop shaft's port); once the separation is armed (SIM.rocketOpen(w, 1)) it goes on up RAMP_T into the
// capsule, under its floor to the staging hatch. Drawn: the glass ends just past the port and the line runs on up the riser's
// top in ONE RED CHANNEL (open, chrome-rolled walls, chevrons on its floor) over the join to a MANWAY on the capsule's apron, then
// glass bubbles over the run under the capsule's floor to its smoked glass strip (render3d's) and the staging hatch.
// LOCKED AT ITS MOUTH, over the port, where the diverter already turns the shut ball out into the drop shaft: a
// black-and-yellow boom facing the player; the lamp on the drop shaft's cap is the lock lamp (red while shut,
// green once armed). The staging lamps at the riser's foot stay the missions' lamps, well apart from it. Armed: the boom swings
// up, the chevrons, the manway and the bubbles light; it stays open (the separation stays armed).
// THE ARRIVAL in the capsule: render3d's staging hatch (its lid opens, its lamps); three rings of light run out from its rim
// across the medallion as the ball comes up out of it, and fade (draw only; nothing there at rest).
export const DTC = {
  R: 15, deck: 46,
  chute: { wi: 18, wiMouth: 23, flare: 22, wall: 5, wallH: 13, from: 16 },
  lockS: 26,                          // the boom: this far up the line past the fork
  manway: { y: -2012, r: 15, R: 21 },
  // the fuel deck's copper plate over the slab: its edge (x, y), smoothed; its top a little over the deck's (46)
  copper: [[36, -1978], [36, -2030], [52, -2044], [78, -2040], [100, -2028], [118, -2034], [142, -2046], [168, -2040], [186, -2024], [200, -2004], [222, -1996],
    [246, -2004], [262, -1998], [282, -1994], [300, -1998], [318, -1994], [338, -1998], [356, -2004], [380, -1998], [398, -2010], [412, -2030], [432, -2042],
    [456, -2036], [474, -2022], [490, -2010], [500, -1998], [500, -1982],
    // (its lower edge lies on the deck in a wave: square on the deck's back edge it drew a line the whole width, runs.py)
    [482, -1970], [458, -1984], [430, -1968], [402, -1983], [376, -1966], [348, -1982], [320, -1967], [292, -1984], [264, -1966], [236, -1983],
    [208, -1967], [180, -1984], [152, -1968], [124, -1984], [96, -1967], [68, -1983], [48, -1972]],
  // the border's things, left to right: the tanks' helium bottle, a separation bolt, the capsule's oxygen canister, the crew's
  // helmet, two more bolts, the capsule's star tracker, a bolt, the tanks' LOX gauge (x, y; all on the copper's tongues, clear of
  // the capsule's flipper houses' faces and the deck ball's ceiling)
  bottle: [62, -2024, 12], bolts: [[94, -2004], [206, -1999], [386, -1998], [454, -2004]], canister: [104, -2034], helmet: [146, -2026],
  tracker: [428, -2030], gauge: [482, -2016], big: 1.35,
};
function copperTex(g, w, h) {
  g.fillStyle = '#B9652A'; g.fillRect(0, 0, w, h);
  // (the plates' seams run up the table only: a seam across it is a straight line the width of the join, runs.py)
  g.fillStyle = 'rgba(70,28,8,0.55)'; g.fillRect(w / 2 - 1, 0, 2, h);
  g.fillStyle = 'rgba(255,226,170,0.9)'; for (let k = 0; k < 8; k++) for (const [x, y] of [[w / 2 - 6, k * h / 8 + 4], [w / 2 + 6, k * h / 8 + 8]]) { g.beginPath(); g.arc(x, y, 1.8, 0, Math.PI * 2); g.fill(); }
}
export function buildTanksCapsule(scene, SIM, o) {
  const t0 = performance.now(), M = mats(scene), K = SIM.K, R = DTC.R, r = SIM.RAMP_T, C = DTC.chute, fork = r.forkS;
  const mine = (q) => { let p = q; while (p) { if (p.userData && p.userData.organic) return true; p = p.parent; } return false; };
  // 0. TODAY OUT: the bar between the rooms (wall to wall; the drain's dark throat floor kept) and the cabinet's side rails' ends over it
  const cut = [carve(scene, (x, y, h) => y > -2016.5 && y < -1986.5 && h > (x > 256 && x < 344 ? 3 : -1.5) && h < 66 && !(x > 497 && x < 563 && y > -1989.5), mine, [-60, 660, -2017, -1986]),
    carve(scene, (x, y, h) => (x < 41 || x > 559) && y > -2017 && y < -1984 && h > 40 && h < 90, mine, [-80, 680, -2018, -1983])];
  const G = new T.Group(); G.userData.organic = true; G.name = 'junctionTanksCapsule'; scene.add(G);
  const U = { bulbs: [], chev: [], bubs: [], arr: [] };
  const red = P0(M, '#D3352A', { clearcoat: 0.9 }), navy = P0(M, '#1E3566', { roughness: 0.42, metalness: 0.35, clearcoat: 0.3 });
  const hazardY = P0(M, '#F2B51F', { roughness: 0.3, clearcoat: 0.8 }), hazardYb = P0(M, '#16181C', { roughness: 0.3 });
  const hzYK = P0(M, '#FFFFFF', { map: canvas(128, 32, hazardYK, true), roughness: 0.35 });
  const tanAt = (s) => { const a = SIM.railPos(r, Math.max(0, s - 2)), b = SIM.railPos(r, Math.min(r.L, s + 2)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  // the channel's run: from just past the port (s0) to the manway (sM, its centre on the line)
  const s0 = fork + C.from; let sM = s0; for (let s = s0; s < r.L; s += 0.5) { if (SIM.railPos(r, s)[1] <= DTC.manway.y) { sM = s; break; } }
  const MW = SIM.railPos(r, sM), sE = sM - DTC.manway.r - 1;
  const Hm = MW[2] - 2;                                 // the manway's rim: just under the line there (the ball drops in)
  const floorAt = (s) => { const z = SIM.railPos(r, Math.min(s, sE))[2]; return s > sE - 10 ? lerp(z, Hm + 1, ss(sE - 10, sE, s)) : z; };
  const wiAt = (s) => C.wi + (C.wiMouth - C.wi) * (1 - ss(s0, s0 + C.flare, s));
  // 1. THE CHANNEL: one red piece on the line, its walls' rolled tops chrome, a dark red floor with cream chevrons
  { const rings = [];
    for (let k = 0; k <= 40; k++) { const s = s0 + (sE - s0) * k / 40, p = SIM.railPos(r, s), [tx, ty] = tanAt(s); rings.push({ s, p, n: [-ty, tx], f: floorAt(s), w: wiAt(s) }); }
    const hw = C.wall, wh = C.wallH;
    const prof = (q) => [[-(q.w + hw), q.f - 10], [-(q.w + hw), q.f + wh - 2], [-(q.w + hw * 0.5), q.f + wh + 0.6], [-q.w, q.f + wh - 1], [-q.w, q.f], [q.w, q.f], [q.w, q.f + wh - 1], [q.w + hw * 0.5, q.f + wh + 0.6], [q.w + hw, q.f + wh - 2], [q.w + hw, q.f - 10]];
    const np = prof(rings[0]).length, pos = [], idx = [];
    for (const q of rings) for (const [u, h] of prof(q)) pos.push(WX(q.p[0] + q.n[0] * u), h, WZ(q.p[1] + q.n[1] * u));
    for (let i = 1; i < rings.length; i++) for (let k = 0; k < np; k++) { const a = (i - 1) * np + k, b = (i - 1) * np + (k + 1) % np, c = i * np + k, d = i * np + (k + 1) % np; idx.push(a, c, b, b, c, d); }
    for (const [ri, flip] of [[0, false], [rings.length - 1, true]]) { const pr = prof(rings[ri]), base = ri * np; for (const [a, b, c] of earcut2(pr.map(([u, h]) => [u, h]))) idx.push(base + a, base + (flip ? c : b), base + (flip ? b : c)); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const body = new T.Mesh(g, red.clone()); body.material.side = T.DoubleSide; body.castShadow = true; body.receiveShadow = true; G.add(body);
    const fpos = [], fidx = []; rings.forEach((q) => { for (const u of [-q.w, q.w]) fpos.push(WX(q.p[0] + q.n[0] * u), q.f + 0.3, WZ(q.p[1] + q.n[1] * u)); });
    for (let i = 1; i < rings.length; i++) { const f = (i - 1) * 2; fidx.push(f, f + 2, f + 1, f + 1, f + 2, f + 3); }
    const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fg.setIndex(fidx); fg.computeVertexNormals();
    const fl = new T.Mesh(fg, P0(M, '#9E2318', { roughness: 0.45, clearcoat: 0.5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })); fl.receiveShadow = true; G.add(fl);
    for (const sd of [-1, 1]) rod(rings.map((q) => { const u = sd * (q.w + hw * 0.5); return [q.p[0] + q.n[0] * u, q.p[1] + q.n[1] * u, q.f + wh + 1.6]; }), 1.3, M.chrome, G, 8);
    // a chrome collar where the riser's glass ends and the channel begins
    // (render3d's riser glass is 18 round the ball's middle)
    { const p = SIM.railPos(r, s0), GR = 18; lathe([[GR + 0.4, p[2] - 4], [GR + 2.2, p[2] - 2], [GR + 2.2, p[2] + 2 * R + 2], [GR + 0.4, p[2] + 2 * R + 4]], p[0], p[1], M.chrome, G, 40); }
    U.chevOff = new T.MeshStandardMaterial({ color: 0xF1E4CC, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });
    U.chevOn = new T.MeshBasicMaterial({ color: col('#FFB02E'), toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, side: T.DoubleSide });
    for (const u of [0.45, 0.63, 0.81]) { const s = s0 + (sE - s0) * u, p = SIM.railPos(r, s), [tx, ty] = tanAt(s), f = floorAt(s), f2 = floorAt(s + 2), slope = Math.atan2(f2 - f, 2);
      const cg = new T.BufferGeometry(); cg.setAttribute('position', new T.Float32BufferAttribute([-6, -8, 0, -1, -8, 0, 7, 0, 0, 2, 0, 0, -1, 8, 0, -6, 8, 0], 3)); cg.setIndex([0, 1, 2, 0, 2, 3, 3, 2, 4, 3, 4, 5]); cg.computeVertexNormals();
      const m = new T.Mesh(cg, U.chevOff); const grp = new T.Group(); grp.position.set(WX(p[0]), f + 0.7, WZ(p[1])); grp.rotation.y = -Math.atan2(ty, tx); G.add(grp);
      const tilt = new T.Group(); tilt.rotation.z = slope; grp.add(tilt); m.rotation.x = -Math.PI / 2; m.renderOrder = 4; tilt.add(m);
      const gl = new T.Mesh(new T.PlaneGeometry(26, 26), M.glow('#FFD27A', 0)); gl.rotation.x = -Math.PI / 2; gl.position.y = 0.6; gl.renderOrder = 6; tilt.add(gl); U.chev.push({ m, gl }); } }
  // 2. THE MANWAY on the capsule's apron, the channel's top: a navy drum from the floor up to the line, a brass collar, its well
  // dark while shut, sky-lit once open; a ring of bulbs, red while shut
  { const MR = DTC.manway, x = MW[0], y = MW[1];
    lathe([[MR.R + 0.6, 0], [MR.R + 0.6, Hm - 4], [MR.R, Hm - 1.5]], x, y, navy, G, 48);
    lathe([[MR.r, Hm - 6], [MR.r, Hm + 1.2], [MR.r + 1.6, Hm + 2.4], [MR.R - 1.6, Hm + 2], [MR.R, Hm], [MR.R + 0.6, Hm - 2]], x, y, M.brass, G, 56);
    U.wellM = new T.MeshBasicMaterial({ color: 0x070A10, side: T.BackSide, toneMapped: false });
    const well = new T.Mesh(new T.CylinderGeometry(MR.r - 0.2, MR.r - 0.2, 26, 44, 1, true), U.wellM); well.position.set(WX(x), Hm - 13, WZ(y)); G.add(well);
    U.floorM = new T.MeshBasicMaterial({ color: 0x070A10, toneMapped: false });
    const fl = new T.Mesh(new T.CircleGeometry(MR.r - 0.2, 44), U.floorM); fl.rotation.x = -Math.PI / 2; fl.position.set(WX(x), Hm - 26, WZ(y)); G.add(fl);
    U.hglow = new T.Mesh(new T.PlaneGeometry(MR.R * 2.4, MR.R * 2.4), M.glow('#FF2A1A', 0.3)); U.hglow.rotation.x = -Math.PI / 2; U.hglow.position.set(WX(x), Hm + 3, WZ(y)); U.hglow.renderOrder = 6; G.add(U.hglow);
    for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2 + 0.3; U.bulbs.push(alamp(G, M, x + Math.cos(a) * (MR.r + 3), y + Math.sin(a) * (MR.r + 3), Hm + 1.6, 2.2)); } }
  // 3. THE LOCK over the port: the boom (hinged at its left post, it swings up), a board in black and yellow leaning back toward
  // the player; posts either side on the riser's top
  { const sL = fork + DTC.lockS, p = SIM.railPos(r, sL), [tx, ty] = tanAt(sL), f = floorAt(sL), a = Math.atan2(ty, tx), H = 26, span = 2 * (wiAt(sL) + C.wall);
    const base = new T.Group(); base.position.set(WX(p[0]), f, WZ(p[1])); base.rotation.y = -a - Math.PI / 2; G.add(base);
    const hinge = new T.Group(); hinge.position.x = -span / 2; base.add(hinge); const gate = new T.Group(); gate.position.x = span / 2; hinge.add(gate); U.gate = hinge;
    const bar = new T.Mesh(new T.CylinderGeometry(4.5, 4.5, span, 18), hazardY); bar.rotation.z = Math.PI / 2; bar.position.y = H; bar.castShadow = true; gate.add(bar);
    for (const u of [-0.4, -0.2, 0, 0.2, 0.4]) { const wb = new T.Mesh(new T.CylinderGeometry(4.65, 4.65, span * 0.1, 18), hazardYb); wb.rotation.z = Math.PI / 2; wb.position.set(u * span, H, 0); gate.add(wb); }
    const nb = 5; for (let k = 0; k < nb; k++) { const x = -span / 2 + span * (k + 0.5) / nb, b = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, H, 10), M.chrome); b.position.set(x, H / 2, 0); b.castShadow = true; gate.add(b); }
    const lean = -0.7, bd = new T.Mesh(new T.BoxGeometry(span, 20, 2.4), [M.chrome, M.chrome, M.chrome, M.chrome, hzYK, hzYK]); bd.position.set(0, H - 10, 0.5); bd.rotation.x = lean; bd.castShadow = true; gate.add(bd);
    for (const sd of [-1, 1]) { const po = new T.Mesh(new T.CylinderGeometry(2.4, 2.8, H + 14, 14), M.chrome); po.position.set(sd * (span / 2 + 1.5), (H + 14) / 2 - 7, 0); po.castShadow = true; base.add(po); }
    }
  // 4. THE FLOOR EDGE: the fuel deck's copper plate over the slab, in tongues onto the capsule's flipper houses, a gold bullnose on
  // its edge
  { const out = closedCurve(DTC.copper, 220); const cT = canvas(128, 128, copperTex, true); cT.repeat.set(1 / 40, 1 / 40);
    const top = P0(M, '#FFFFFF', { map: cT, roughness: 0.38, metalness: 0.35, clearcoat: 0.5, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), side = P0(M, '#7A3A14', { roughness: 0.5, metalness: 0.3 });
    slab(out, 0, DTC.deck + 0.4, 2.2, [top, side], G);
    const edge = out.filter(([x, y]) => y < -1990 && x > 37 && x < 499); rod(edge.map(([x, y]) => [x, y, DTC.deck + 0.6]), 1.8, M.gold, G, 8); }
  // 5. THE BORDER'S THINGS, standing on the copper at their own heights (DK the copper's top)
  { const DK = DTC.deck + 0.4, KB = DTC.big;
    // (each thing drawn at its size, then grown KB about its foot: at the phone's size they read as specks)
    const big = (n0, at) => { const px = WX(at[0]), pz = WZ(at[1]); for (let i = n0; i < G.children.length; i++) { const c = G.children[i]; c.position.set(px + (c.position.x - px) * KB, DK + (c.position.y - DK) * KB, pz + (c.position.z - pz) * KB); c.scale.multiplyScalar(KB); } };
    const white = P0(M, '#F4F1EA', { metalness: 0.05 }), blueB = P0(M, '#2F6FD0', { roughness: 0.3 }), teal = P0(M, '#2E8C86', { roughness: 0.35 }), green = P0(M, '#2EA35E', { roughness: 0.3, clearcoat: 0.9 });
    // the tanks' helium bottle: white, a blue band, a chrome valve, in a navy cradle
    { const n0 = G.children.length, [x, y, rr] = DTC.bottle; const BIG = () => big(n0, DTC.bottle); const sp = new T.Mesh(new T.SphereGeometry(rr, 32, 20), white); sp.position.set(WX(x), DK + rr + 2, WZ(y)); sp.castShadow = true; G.add(sp);
      const bd = new T.Mesh(new T.TorusGeometry(rr * 0.98, 1.6, 10, 40), blueB); bd.rotation.x = Math.PI / 2; bd.position.set(WX(x), DK + rr + 2, WZ(y)); G.add(bd);
      lathe([[0, DK + 2 * rr + 1], [2.4, DK + 2 * rr + 1], [2.4, DK + 2 * rr + 5], [3.8, DK + 2 * rr + 6], [3.8, DK + 2 * rr + 8], [0, DK + 2 * rr + 8]], x, y, M.chrome, G, 16);
      lathe([[0, DK - 1], [rr * 0.75, DK - 1], [rr * 0.62, DK + 5], [0, DK + 5]], x, y, navy, G, 24); BIG(); }
    // the separation bolts: a navy hex nut, a black-and-yellow banded shank, a chrome dome
    for (const [x, y] of DTC.bolts) { const n0 = G.children.length; lathe([[0, DK - 0.5], [6.2, DK - 0.5], [6.2, DK + 3], [5.4, DK + 4], [0, DK + 4]], x, y, navy, G, 6);
      for (let k = 0; k < 4; k++) lathe([[3.6, DK + 4 + k * 2], [3.6, DK + 6 + k * 2]], x, y, k % 2 ? hazardYb : hazardY, G, 20);
      lathe([[0, DK + 15.5], [2.4, DK + 15.2], [3.6, DK + 13.8], [3.8, DK + 12], [0, DK + 12]], x, y, M.chrome, G, 20); big(n0, [x, y]); }
    // the capsule's oxygen canister: a green cylinder, a white band with a dark stripe, a chrome cap and valve
    { const n0 = G.children.length, [x, y] = DTC.canister; const BIG = () => big(n0, DTC.canister); lathe([[0, DK], [7, DK], [7.4, DK + 1.5], [7.4, DK + 20], [6, DK + 23], [0, DK + 23]], x, y, green, G, 28);
      lathe([[7.6, DK + 9], [7.6, DK + 15]], x, y, white, G, 28); lathe([[2.5, DK + 23], [2.5, DK + 27], [4, DK + 27.5], [4, DK + 29], [0, DK + 29]], x, y, M.chrome, G, 16); BIG(); }
    // the crew's helmet: white, a gold visor facing the player, a navy neck ring, on a teal stand
    { const n0 = G.children.length, [x, y] = DTC.helmet, rr = 12; const BIG = () => big(n0, DTC.helmet); lathe([[0, DK], [9, DK], [8, DK + 4], [0, DK + 4]], x, y, teal, G, 28);
      const hm = new T.Mesh(new T.SphereGeometry(rr, 32, 20), white); hm.position.set(WX(x), DK + 4 + rr, WZ(y)); hm.castShadow = true; G.add(hm);
      const vis = new T.Mesh(new T.SphereGeometry(rr + 0.4, 32, 16, -Math.PI * 0.42, Math.PI * 0.84, Math.PI * 0.28, Math.PI * 0.4), new T.MeshStandardMaterial({ color: 0xE8B04C, metalness: 1, roughness: 0.12, envMap: M.env, envMapIntensity: 1.3 }));
      vis.position.copy(hm.position); vis.rotation.x = -0.35; G.add(vis);
      const nr = new T.Mesh(new T.TorusGeometry(rr * 0.72, 2, 10, 32), navy); nr.rotation.x = Math.PI / 2; nr.position.set(WX(x), DK + 5.5, WZ(y)); G.add(nr); BIG(); }
    // the capsule's star tracker: two chrome gimbal rings round a dark lens barrel, on a teal plinth
    { const n0 = G.children.length, [x, y] = DTC.tracker; const BIG = () => big(n0, DTC.tracker); lathe([[0, DK], [11, DK], [10, DK + 6], [0, DK + 6]], x, y, teal, G, 32);
      const gg = new T.Group(); gg.position.set(WX(x), DK + 19, WZ(y)); G.add(gg);
      const r1 = new T.Mesh(new T.TorusGeometry(12, 1.4, 10, 40), M.chrome); r1.rotation.y = 0.5; gg.add(r1); const r2 = new T.Mesh(new T.TorusGeometry(10, 1.3, 10, 40), M.brass); r2.rotation.x = Math.PI / 2; r2.rotation.y = 0.3; gg.add(r2);
      const ln = new T.Mesh(new T.CylinderGeometry(4.6, 5.2, 12, 24), navy); ln.rotation.x = -0.9; gg.add(ln);
      const gl = new T.Mesh(new T.CircleGeometry(3.6, 24), new T.MeshBasicMaterial({ color: col('#6FD4FF'), toneMapped: false })); gl.position.set(0, 6 * Math.cos(0.9) + 0.3, 6 * Math.sin(0.9) + 0.3); gl.rotation.x = -0.9 + Math.PI / 2 - Math.PI; gl.rotation.x = -(Math.PI / 2 - 0.9); gg.add(gl);
      rod([[x, y, DK + 5], [x, y, DK + 8]], 2.2, M.chrome, G, 8); BIG(); }
    // the tanks' LOX gauge on a post, its dial leaning back to the player
    { const n0 = G.children.length, [x, y] = DTC.gauge; const BIG = () => big(n0, DTC.gauge); rod([[x, y, DK], [x, y, DK + 16]], 2, M.chrome, G, 8);
      const gg = new T.Group(); gg.position.set(WX(x), DK + 26, WZ(y)); gg.rotation.x = -0.35; G.add(gg);
      const body = new T.Mesh(new T.CylinderGeometry(12, 12, 5, 36), M.chrome); body.rotation.x = Math.PI / 2; gg.add(body);
      const face = new T.Mesh(new T.CircleGeometry(10.6, 36), new T.MeshStandardMaterial({ map: canvas(128, 128, dial), roughness: 0.35, emissive: col('#FFFFFF'), emissiveMap: canvas(128, 128, dial), emissiveIntensity: 0.25 })); face.position.z = 2.6; gg.add(face); BIG(); } }
  // 6. THE RUN UNDER THE CAPSULE'S FLOOR: glass bubbles in brass rims over the line, from the manway to the capsule's smoked
  // glass strip (render3d, from room-local 866 down)
  { const HB = hmap(scene, 380, 560, -2140, -1990, 1, (q) => !mine(q));
    U.bubOff = new T.MeshStandardMaterial({ color: 0x2E6FA4, emissive: col('#1E4E80'), emissiveIntensity: 0.5, roughness: 0.1, envMap: M.env });
    U.bubOn = new T.MeshBasicMaterial({ color: col('#B8E4FF'), toneMapped: false });
    let last = -1e9; for (let s = sM + 26; s < r.L; s += 2) { const p = SIM.railPos(r, s); if (p[1] < -3000 + 872) break; if (s - last < 17) continue;
      const zt = HB.at(p[0], p[1]); if (zt > 41 || zt < -0.5) continue; last = s; const z = Math.max(0, zt) + 0.35;
      const m = new T.Mesh(new T.CircleGeometry(5.4, 28), U.bubOff); m.rotation.x = -Math.PI / 2; m.position.set(WX(p[0]), z, WZ(p[1])); m.renderOrder = 5; G.add(m);
      const rg = new T.Mesh(new T.TorusGeometry(5.9, 0.7, 6, 28), M.brass); rg.rotation.x = Math.PI / 2; rg.position.set(WX(p[0]), Math.max(0, zt) + 0.05, WZ(p[1])); G.add(rg);
      const gl = new T.Mesh(new T.PlaneGeometry(20, 20), M.glow('#9FD8FF', 0)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(p[0]), z + 0.6, WZ(p[1])); gl.renderOrder = 6; G.add(gl);
      U.bubs.push({ m, gl, s }); } }
  // 7. THE ARRIVAL in the capsule: as the ball comes up out of the staging hatch (render3d opens its lid and lights it), three rings
  // of light run out from the hatch's rim across the medallion and fade; nothing at rest (the medallion's print and lamps are the
  // capsule's own), nothing in the ball's way
  { const H = SIM.CP.hatch, hx = H[0], hy = -3000 + H[1];
    for (let k = 0; k < 3; k++) { const m = new T.Mesh(new T.RingGeometry(0.86, 1, 64, 1), new T.MeshBasicMaterial({ color: col('#BFE9FF'), transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }));
      m.rotation.x = -Math.PI / 2; m.position.set(WX(hx), 1.6, WZ(hy)); m.renderOrder = 7; m.visible = false; G.add(m); U.arr.push(m); } }
  const info = { ms: Math.round(performance.now() - t0), cut: cut.map((c) => c.tris), s0: +s0.toFixed(1), sM: +sM.toFixed(1), manway: [+MW[0].toFixed(1), +MW[1].toFixed(1), +Hm.toFixed(1)], bubbles: U.bubs.length };
  let lastKey = '', prevRail = -1, arrT = -99;
  const update = (w, t, reduced, TB) => {
    const g = w.g, ga = g.gateRAt ? g.gateRAt[1] : -1;
    const way = ga >= 0 && t >= ga ? (reduced ? 1 : Math.min(1, (t - ga) / 0.6)) : 0;
    const on = way > 0, full = way >= 1;
    if (TB && TB.divLamp) { TB.divLamp.emissive.set(on ? '#3EE07A' : '#FF2A1A'); TB.divLamp.color.set(on ? '#1E5A34' : '#5A1410'); TB.divLamp.emissiveIntensity = 1.2; TB.divHalo.material.color.set(on ? '#3EE07A' : '#FF2A1A'); TB.divHalo.material.opacity = 0.4; }
    const riding = w.rail >= 0 && w.rail === r.id && w.rs_ > fork;
    if (prevRail === r.id && w.rail !== r.id && w.room === 5) arrT = t; prevRail = w.rail;
    const ak = t - arrT < 1.2 ? (t - arrT) / 1.2 : -1;
    const key = way.toFixed(3) + '|' + (riding ? Math.round(w.rs_) : '') + '|' + (ak >= 0 ? ak.toFixed(2) : '');
    if (key === lastKey) return; lastKey = key;
    U.gate.rotation.z = lerp(0, 82, ss(0, 1, way)) * D2R;
    U.wellM.color.set(on ? '#9FD8FF' : '#070A10'); if (on) U.wellM.color.multiplyScalar(0.3 + 0.7 * way);
    U.floorM.color.set(on ? '#E4F6FF' : '#070A10'); if (on) U.floorM.color.multiplyScalar(0.4 + 0.8 * way);
    U.hglow.material.color.set(on ? '#9FD8FF' : '#FF2A1A'); U.hglow.material.opacity = on ? 0.45 * way : 0.3;
    U.bulbs.forEach((b, i) => b.set(on ? '#9FD8FF' : '#FF2A1A', on ? (i % 2 === 0 || full) : true));
    for (const c of U.chev) { c.m.material = full ? U.chevOn : U.chevOff; c.gl.material.opacity = full ? 0.45 : 0; }
    for (const b of U.bubs) { const near = riding && Math.abs(b.s - w.rs_) < 26; b.m.material = on || near ? U.bubOn : U.bubOff; b.gl.material.opacity = near ? 0.9 : on ? 0.35 : 0; }
    // (the rings: each 0.35 s behind the last, from the hatch's rim (27) out to 66, fading; reduced motion: one ring held, then gone)
    U.arr.forEach((m, i) => { const u = reduced ? (i === 0 && ak >= 0 ? 0.5 : -1) : ak * 1.2 / 0.85 - i * 0.35 / 0.85; const on = ak >= 0 && u >= 0 && u <= 1;
      m.visible = on; if (on) { const rr = 27 + 39 * u; m.scale.set(rr, rr, 1); m.material.opacity = 0.75 * (1 - u); } });
  };
  const ball = (s) => {
    if (s <= s0 - 4 || s > o.sDive + 4) return null; const p = SIM.railPos(r, s);
    if (s < sE) return { x: p[0], y: p[1], h: floorAt(s) + R };
    const k = ss(sE, sM, s); return { x: lerp(p[0], MW[0], k), y: lerp(p[1], MW[1], k), h: s < sM + 10 ? lerp(Hm + R, Hm - 40, ss(sE, sM + 10, s)) : -40, sink: s > sE + 4 };
  };
  update({ g: { gateRAt: [-1, -1, -1] }, rail: -1 }, 0, false, null);
  return { update, ball, info, group: G };
}

// THE CAPSULE / STATION JOIN (room 7 build 2, 2026-12-15, only with ?start=station): no grey bar across the table and no dark
// slot. The bar between the rooms is carved out wherever the station's flipper-house plates do not cover it (their feet curve
// down over it, play.js ST7.FOOT7), and the floor there is one painted strip: the station's navy plating at its top, the capsule's
// own panels at its bottom, met along a wave, not a line. Along the border, things of both rooms: the station's cobalt solar
// wing in the right corner, steel bolts. The drain is only the gap
// between the station's flippers, the ball rolling on down the floor into the capsule.
export function buildCapsuleStation(scene, SIM, HOLD) {
  const ST = SIM.ST7, y0 = SIM.ROOMS[6].y0, M = mats(scene);
  const mine = (q) => { let p = q; while (p) { if (p.userData && p.userData.organic) return true; p = p.parent; } return false; };
  const F0 = ST.FOOT7[0], F1 = ST.FOOT7[1].map(([x, y]) => [600 - x, y]);
  const footAt = (x) => { const F = x < 300 ? F0 : F1; let best = -1e9; for (let i = 1; i < F.length; i++) { const a = F[i - 1], b = F[i]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) best = Math.max(best, a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])); } return best; };
  const Ya = y0 + 983.5, Yb = y0 + 1016.5;
  const cut = [carve(scene, (x, y, h) => y > Ya && y < Yb && h > -1.5 && h < 66 && y - y0 > footAt(x) + 1, mine, [-60, 660, Ya - 1, Yb + 1]),
    carve(scene, (x, y, h) => (x < 41 || x > 559) && y > Ya - 1 && y < Yb + 1 && h > 40 && h < 90, mine, [-80, 680, Ya - 2, Yb + 2])];
  const G = new T.Group(); G.userData.organic = true; G.name = 'junctionCapsuleStation'; scene.add(G);
  // the floor strip (VP22 JUNCTION.md, 2026-12-17): the climb's own transition painted across the join, not a grey band. The
  // grey was the top of the capsule's station picture (floor-capsule-st.jpg, local 0 to about 80: a plain dark teal grid
  // blurring into its sky), mirrored into this strip's lower half. Now, from the capsule's warm sky up: the sky darkening to
  // dusk, the Earth's limb (a thin cyan-blue glow on a gentle curve, lowest at the middle), and above it the night side of the
  // Earth, the station's own picture carried down past its edge. Registered pixel for pixel on both pictures and mixed into
  // them at both edges, so neither edge has a line.
  // (capsule option B, Stage B1, ?capb=1: the hull's surface eases up from the join (SIM.CPB.z). The strip is draped on it, the
  // night Earth, the limb on its curve, the dusk and the warm sky carried down onto the hull's top, and it fades into the
  // hull's blue blanket under the limb along that same curve, 26 to 62 under it (the strip runs on to local 130 here, 92 under it); no straight line across the join)
  const HB = SIM.CPB || null;
  // (round 4, HB.arch: the deck's rim is one curved moulding; behind it, in the corners, this floor runs on flat to local 210)
  const X0 = 40, X1 = 560, S0 = y0 + 962, S1 = y0 + (HB ? (HB.arch ? 1210 : HB.lanes ? 972 : 1130) : 1086), k = 2, c = document.createElement('canvas'); c.width = (X1 - X0) * k; c.height = (S1 - S0) * k;
  const tex = new T.CanvasTexture(c); tex.colorSpace = T.SRGBColorSpace; tex.anisotropy = 8;
  const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); const u = new URL(src, import.meta.url).href; if (HOLD) HOLD.src(im, u, src.split('/').pop().replace('floor-', '')); else im.src = u; });
  // (2026-12-22) THE STRIP COMES BAKED: art/join-strip.webp, this painting's own pixels, lossless (tools/vpinball/look/
  // bake-join-strip.mjs; bake it again when either floor or the painting below changes). ?livestrip=1, or no picture: painted here
  const live = () => Promise.all([load('./art/floor-station.jpg?v=1c7af66c'), load('./art/floor-capsule-st.jpg?v=4abacb5f')]).then(([st, cp]) => {
    if (!st || !cp) return;
    const g = c.getContext('2d'), sx = 1117 / 600, w = c.width, h = c.height;
    // each picture's rows at this strip's own scale: the station's local 940-1000, the capsule's 0-100
    const grab = (im, v0, v1) => { const q = document.createElement('canvas'); q.width = w; q.height = (v1 - v0) * k; const qg = q.getContext('2d');
      qg.drawImage(im, X0 * sx, v0 * sx, (X1 - X0) * sx, (v1 - v0) * sx, 0, 0, q.width, q.height); return qg.getImageData(0, 0, q.width, q.height).data; };
    const SP = grab(st, 940, 1000), CP = grab(cp, 0, 100);
    const px = (D, i, row) => 4 * (row * w + i);
    const hash = (x, y) => { const t = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return t - Math.floor(t); };
    const vn = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx2 = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const a = hash(xi, yi), b = hash(xi + 1, yi), c2 = hash(xi, yi + 1), d = hash(xi + 1, yi + 1); return a + (b - a) * sx2 + (c2 - a) * sy + (a - b - c2 + d) * sx2 * sy; };
    const sm = (e0, e1, t) => { const u = Math.min(1, Math.max(0, (t - e0) / (e1 - e0))); return u * u * (3 - 2 * u); };
    // the capsule's sky colour per column, taken under the grid's blur (local 90-96), smoothed 14 units each way
    const WARM = []; { const raw = []; for (let i = 0; i < w; i++) { let r = 0, gg = 0, b = 0; for (let row = 180; row < 192; row++) { const o = px(CP, i, row); r += CP[o]; gg += CP[o + 1]; b += CP[o + 2]; } raw.push([r / 12, gg / 12, b / 12]); }
      for (let i = 0; i < w; i++) { let r = 0, gg = 0, b = 0, n = 0; for (let j = Math.max(0, i - 28); j <= Math.min(w - 1, i + 28); j++) { r += raw[j][0]; gg += raw[j][1]; b += raw[j][2]; n++; } WARM.push([r / n, gg / n, b / n]); } }
    const out = g.createImageData(w, h), O = out.data, DUSK = [18, 22, 56], VIOL = [64, 40, 104], ROSE = [168, 84, 112], ORNG = [226, 122, 66], CORE = [196, 240, 255], HALO = [60, 165, 255];
    for (let j = 0; j < h; j++) { const v = 962 + j / k;
      for (let i = 0; i < w; i++) { const x = X0 + i / k, u = (x - 300) / 300, L = 1014 + 24 * (1 - u * u), d = v - L, side = sm(0.3, 0.95, Math.abs(u));
        // the Earth: the station's own pixels, carried past its edge by a mirror and darkening into the limb
        const sr = v < 1000 ? Math.round((v - 940) * k) : Math.max(0, Math.round((1000 - (v - 1000) - 940) * k) - 1), so = px(SP, i, Math.min(119, Math.max(0, sr)));
        const dk = 1 - 0.6 * sm(-16, 0, d), E = [SP[so] * dk, SP[so + 1] * dk, SP[so + 2] * (dk * 0.85 + 0.15)];
        // the sky under the limb: dusk at the glow, the capsule's warm colour rising from below, soft brushed streaks
        const n1 = vn(x / 22, v / 5), n2 = vn(x / 7 + 40, v / 2.2), wv = 0.86 + 0.14 * n1 + 0.06 * (n2 - 0.5), tS = Math.pow(sm(HB ? 2 : 3, HB ? 36 : 1080 - L, d), 0.8), tV = sm(1, 14, d) * (1 - tS);
        const Wc = [0, 1, 2].map((q) => ROSE[q] + (ORNG[q] - ROSE[q]) * (side * 0.8 + 0.2 * n1)), S = [0, 1, 2].map((q) => (DUSK[q] + (Wc[q] - DUSK[q]) * tS + (VIOL[q] - DUSK[q]) * tV * 0.6) * wv);
        let col = d < 0 ? E : S;
        // the atmosphere's glow along the limb: a thin bright core, a cyan-blue halo spreading into the sky and a little over the Earth
        const core = Math.exp(-(d * d) / 0.45) * 0.8, halo = (d > 0 ? Math.exp(-d / 5) : Math.exp(d / 1.6)) * 0.55 * (0.9 + 0.2 * n1);
        col = col.map((cq, q) => cq + HALO[q] * halo + (CORE[q] - cq) * core);
        // mixed into each picture at its edge: the station's pixels at the top (962-970), the capsule's at the bottom (72-86)
        const fT = 1 - sm(962, 971, v), fB = sm(1070, 1085.5, v);
        if (fT > 0 && v < 1000) { const o2 = px(SP, i, Math.min(119, Math.round((v - 940) * k))); col = col.map((cq, q) => cq + (SP[o2 + q] - cq) * fT); }
        if (fB > 0 && !HB) { const o3 = px(CP, i, Math.min(199, Math.round((v - 1000) * k))); col = col.map((cq, q) => cq + (CP[o3 + q] - cq) * fB); }
        const o = 4 * (j * w + i); O[o] = col[0]; O[o + 1] = col[1]; O[o + 2] = col[2]; O[o + 3] = HB && !HB.arch ? 255 * (1 - sm(L + 26, L + 62, v)) : HB && HB.arch ? (v - 1000 < HB.arch[Math.max(0, Math.min(HB.arch.length - 1, Math.round((x - HB.arch[0][0]) / 2)))][1] + 6 ? 255 : 0) : 255; } }      // (round 4: only behind the moulding)
    g.putImageData(out, 0, 0); tex.needsUpdate = true; if (/[?&]harness=1(&|$)/.test(location.search)) window.__joinStrip = { c, S0: S0 - y0, S1: S1 - y0 }; });      // (the seam detector reads it)
  if (!(HB && HB.lanes) || /[?&]livestrip=1(&|$)/.test(location.search)) live();
  else load('./art/join-strip.webp?v=1').then((im) => { if (!im || im.naturalWidth !== c.width || im.naturalHeight !== c.height) { live(); return; } c.getContext('2d').drawImage(im, 0, 0); tex.needsUpdate = true; if (/[?&]harness=1(&|$)/.test(location.search)) window.__joinStrip = { c, S0: S0 - y0, S1: S1 - y0 }; });
  const pg = new T.PlaneGeometry(X1 - X0, S1 - S0, HB ? 130 : 1, HB ? 84 : 1).rotateX(-Math.PI / 2), strip = new T.Mesh(pg, new T.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, transparent: !!HB, depthWrite: !HB }));
  if (HB) { const P = pg.attributes.position, cy = (S0 + S1) / 2 - y0 - 1000; for (let q = 0; q < P.count; q++) { const ly = P.getZ(q) + cy; P.setY(q, ly > 0 && !HB.arch ? HB.z(P.getX(q) + 300, ly) + 0.12 : 0); } P.needsUpdate = true; pg.computeVertexNormals(); }
  strip.position.set(WX((X0 + X1) / 2), 0.08, WZ((S0 + S1) / 2)); strip.receiveShadow = true; G.add(strip);
  // the border's things: the station's solar wing (right corner, under the right plate's raised foot), bolts either side of the
  // drain (pass 2: the parachute canister and the star tracker gone: they read as loose bits)
  const P = M.P, cob = P('#23469A', { roughness: 0.3, metalness: 0.4 }), white = P('#EEF0F0', { roughness: 0.6 }), steel = M.chrome;
  const put = (geo, mat, x, ly, h, ry) => { const m = new T.Mesh(geo, mat); m.position.set(WX(x), h, WZ(y0 + ly)); if (ry) m.rotation.y = ry; m.castShadow = true; G.add(m); return m; };
  if (!(HB && HB.lanes)) put(new T.BoxGeometry(44, 2, 18), cob, 528, 996, 6, 0.25); if (!(HB && HB.lanes)) { put(new T.BoxGeometry(46, 1.2, 1.6), white, 528, 996, 7.2, 0.25); put(new T.CylinderGeometry(1.6, 1.6, 6, 8), steel, 528, 996, 3); }      // (r5: the deck curves up here; the wing would be inside it)
  if (!HB) for (const [x, ly] of [[250, 1004], [350, 1004], [420, 1020], [480, 1012]]) put(new T.CylinderGeometry(3.2, 3.2, 2.4, 6), steel, x, ly, 1.2);
  return { cut, group: G };
}
