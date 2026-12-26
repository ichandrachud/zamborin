// THE SIX JUNCTIONS, DRAWN (junction-draw, 2026-12-09). A drawing for the owner's approval, NOT the game: this module is
// imported by jshot.mjs into its own page after the game has loaded, takes today's grey slab out of the scene at one join,
// and builds the drawn junction in its place. Nothing here is read by play.js or render3d.js; nothing is saved.
//
// THE SHARED LANGUAGE (one environment, six moments):
//  1. THE BULKHEAD. Every join is ONE moulding across the table, the same section everywhere: a cove out of the lower room's
//     floor, a face leaning back, a chrome bead on its bullnose, a crown the upper room's apron sits on. Its face takes the
//     LOWER room's colour, its crown the UPPER room's: the two rooms meet in the moulding, not at a seam.
//  2. THE JAMBS. Both side walls carry on across: at each end a round jamb (a pilaster) where the lower room's wall and the
//     upper room's meet, one chrome cap sweeping from one wall line to the other.
//  3. THE DOOR. On the ball's real way up, the same door family every time: a round chrome bezel round a brass ring, a steel
//     lid with a brass rim and a red hand-wheel on a hinge, two MISSION lamps on the bezel (lit = a mission passed) and a ring
//     of small bulbs. Shut: lid down, 0, 1 or 2 lamps lit. Open: the lid swings up, the throat behind it lit in the upper
//     room's light, both lamps green, the bulbs and the bulkhead's lamp row chasing toward it.
//  4. THE FLOOR. Each floor runs into the cove (no line where it meets) and carries a printed border at the bulkhead's foot.
//  The door sits where the ball really goes up (play.js), so each moment differs only where its rooms differ.
import * as T from '/lacerta/assets/three-r186.min.js';

const WX = (x) => x - 300, WZ = (y) => y - 1500;
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// (the blend is never wider than the lower of the two: two flat floors at 0 stay at 0, where a fixed blend would lift them k/4)
const smax = (a, b, k) => { k = Math.min(k, Math.max(0, Math.min(Math.abs(a), Math.abs(b)))); if (k <= 1e-6) return Math.max(a, b);
  const h = Math.max(0, Math.min(1, 0.5 + 0.5 * (b - a) / k)); return b * h + a * (1 - h) + k * h * (1 - h); };
const smin = (a, b, k) => -smax(-a, -b, k);
const D2R = Math.PI / 180;
const col = (h) => new T.Color(h);

// ---------------------------------------------------------------- the six joins
// yb: the join (the lower room's top edge). crest: the sill's top along the join (table x, height), a smooth curve; it rides
// a little over whatever stands either side (the lower room's top deck, the upper room's aprons), so each floor runs into it.
// throat: the drain's fall, left open between two round newels (x 252-348: the game drops a ball through it at x 270-322, so the newels stand clear of it). piers: at the side walls.
// door: where the way up meets the join; mount 'pier' (a hatch in a pier's top: the ball rides up the wall into it), 'sill'
// (a hatch in the sill's crown: the ball is thrown up through it), 'deck' (a hatch in the lower room's top deck: the ball
// drops into it and runs under the floor), 'tunnel' (a door in a pier's face: a ramp runs into it). C: the two rooms' colours.
const TH = [252, 348];
export const JUNCTIONS = [
  { j: 0, yb: 2000, lo: 'GYM', up: 'THE TANK', name: 'THE TANK', nameX: 440, throat: TH, back: 16, backX: [[364, 512]],
    span: [40, 575], crest: { base: 104 }, crestR: { base: 64, steps: [[400, 566, 22]] },
    piers: [{ x: 46, rx: 43, ry: 22, h: 170, door: true }, { x: 572, dy: -7, rx: 34, ry: 18, h: 98 }],
    door: { x: 46, y: 2011, h: 129, r: 18, mount: 'face', lean: 0, hinge: 'top', lampsFar: true }, ball: [46, 2073, 129], camRail: [2, 270],
    carve: [{ x0: 14, x1: 100, y0: 1974, y1: 2034, h0: 76, h1: 152 }],
    C: { face: '#B8362B', face2: '#F2D9A8', crown: '#2E9C8E', crown2: '#F2EBDD', throat: '#8FE8F5' } },
  { j: 1, yb: 1000, lo: 'THE TANK', up: 'THE HALL', name: 'THE HALL', nameX: 150, nameY: -2, throat: TH, hazard: true,
    span: [30, 515], crest: { base: 86 }, crestR: { base: 84, steps: [[370, 512, 8]] },
    piers: [{ x: 30, rx: 24, ry: 16, h: 104 }, { x: 545, rx: 45, ry: 24, h: 108, door: true }],
    door: { x: 545, y: 1017, h: 56.7, r: 20, mount: 'face', lean: 0, hinge: 'top', lampsFar: true }, ball: [546, 1074, 64], camRail: [5, 66],
    carve: [{ x0: 512, x1: 592, y0: 968, y1: 1048, h0: 57, h1: 92 }],
    C: { face: '#B8443A', face2: '#5BA8A3', crown: '#22324A', crown2: '#E9B43A', throat: '#A9D8FF' } },
  { j: 2, yb: 0, lo: 'THE HALL', up: 'THE ROCKET', name: 'THE ROCKET', nameX: 450, throat: [288, 338], newelL: false, back: 16, backX: [[52, 222], [352, 548]],
    span: [40, 560], crest: { base: 80 }, crestR: { base: 80 },
    piers: [{ x: 40, rx: 24, ry: 16, h: 100 }, { x: 560, rx: 24, ry: 16, h: 100 }],
    bosses: [{ x: 258, y: -12, rx: 36, ry: 34, h: 82, p: 2.2, flat: true }],
    door: { x: 258, y: -14, h: 83, r: 20, mount: 'sill', hinge: 'left' }, ball: [249, 34, 104], camCy: [40, 0.86],
    carve: [{ x0: 200, x1: 302, y0: -62, y1: 28, h0: 28, h1: 110, span: 150 }],
    C: { face: '#D24A3A', face2: '#E9B43A', crown: '#2A4A78', crown2: '#E07A3C', throat: '#FFD49A' } },
  { j: 3, yb: -1000, lo: 'THE ROCKET', up: 'FUEL TANKS', name: 'FUEL TANKS', nameX: 448, nameY: -3, throat: TH, sillY: -4,
    span: [40, 560], crest: (x) => 28.4 + 143.6 * Math.sqrt(Math.max(0, 1 - ((x - 300) / 290) ** 2)),      // (the pad's dome: its top edge, 19.4 + 143.6 sqrt(1 - ((x - 300) / 290)^2) within 5, and 9 over it)
    piers: [{ x: 34, rx: 22, ry: 18, h: 112 }, { x: 566, rx: 22, ry: 18, h: 112 }],
    door: { x: 201.5, y: -955, h: 108, r: 18, mount: 'dome', lean: 32, hinge: 'top', plate: 40, lampsFar: true }, ball: [201.5, -904, 62], camRail: [8, 0],
    carve: [{ x0: 150, x1: 255, y0: -978, y1: -878, h0: 80, h1: 172, span: 200 }],
    C: { face: '#C0392B', face2: '#E6DCC8', crown: '#3A6FBF', crown2: '#E6DCC8', throat: '#A9D8FF' } },
  { j: 4, yb: -2000, lo: 'FUEL TANKS', up: 'THE CAPSULE', name: 'SEPARATION PLANE', nameX: 150, nameCap: 8.5, throat: TH, back: 16, backX: [[52, 236], [364, 500]], bandH: 82,
    span: [32, 502], crest: { base: 84 }, crestR: { base: 84, steps: [[360, 500, 10]] },
    piers: [{ x: 36, rx: 22, ry: 16, h: 104 }, { x: 530, rx: 45, ry: 22, h: 170, door: true }],
    door: { x: 530, y: -1991, h: 126, r: 20, mount: 'face', lean: 0, hinge: 'top', lampsFar: true }, ball: [530, -1921, 117], camRail: [9, 413],
    carve: [{ x0: 30, x1: 570, y0: -2017, y1: -1983, h0: 58, h1: 82, span: 560 }],
    C: { face: '#3A6FBF', face2: '#E6DCC8', crown: '#D9661F', crown2: '#1F8A8A', throat: '#FFE2B0' } },
  { j: 5, yb: -3000, lo: 'THE CAPSULE', up: 'DOCKING PORT', name: 'DOCKING PORT', nameX: 150, nameY: -2, throat: null, sillY: -2,
    span: [30, 570], crest: { base: 80, steps: [[140, 296, 4], [304, 460, -4]] },
    piers: [{ x: 32, rx: 26, ry: 18, h: 102 }, { x: 568, rx: 26, ry: 18, h: 102 }],
    bosses: [{ x: 300, y: -3003, rx: 46, ry: 32, h: 86, p: 2.2, flat: true }],
    door: { x: 300, y: -3004, h: 87, r: 23, mount: 'sill', hinge: 'top' }, ball: [300, -2958, 15], camRail: [14, 719],
    carve: [{ x0: -40, x1: 640, y0: -3700, y1: -3016, h0: -5, h1: 400, span: 99999, all: true }],
    room7: true,
    C: { face: '#EC7A35', face2: '#F2EBDD', crown: '#ECEBE6', crown2: '#B3352B', throat: '#CFE8FF' } },
];
const GREEN = '#5FE39A', AMBER = '#FFB43C', WARM = '#FFD9A0';

// ---------------------------------------------------------------- the scene's own things
let ENV = null;
// PASS 2 (2026-12-10): the OPTIONS at hall / pad (j 2), chosen by window.__jopt in the drawing tool's page. A is pass 1's
// drawing above (its lid now finished). B and C replace its sill. THE HALL'S TOP IS A GALLERY: its floor stands at 50 from
// its ceiling line (y 12) down to y 340, so the hall's ball meets the join at 65 (its centre). The least that reads as
// stopping it is a rim just over that: 68 (today's bar is 66; pass 1's sill 80). So B's threshold is the cabinet's own rim
// carried across, the same height as the side coping (options.js): a parapet 18 over the gallery, no deeper than the
// section (y -14 to +17), no piers (the walls run through). The door on today's hatch's footprint (r 25 round (258, -14)),
// its top at 69; the two counting lamps big (radius 9) on two turned bosses on the parapet, left of the door.
// (the parapet's face toward the hall is the hall's own gallery floor turned up, its blue, not the hall's red border: the
// lower room's colour as it is at that end of the room, so the gallery runs on up the face and over; the crown keeps the pad's)
const OPT_BASE = { C: { face: '#5B7BC0', face2: '#E9B43A', crown: '#4A6AB0', crown2: '#8FA8D8', throat: '#FFD49A' }, crest: { base: 66 }, crestR: { base: 66 }, back: 0, backX: [], spanPad: 16, newelH: 0, newelY: 1, newelRy: 11, throat: [280, 342], newelL: false, piers: [],
  bosses: [{ x: 258, y: -14, rx: 22.5, ry: 22.5, h: 62.5, p: 2, flat: true }, { x: 205, y: -5, rx: 13, ry: 13, h: 70.5, p: 2, flat: true }, { x: 175, y: -5, rx: 13, ry: 13, h: 70.5, p: 2, flat: true }],
  lampBoss: [1, 2], door: { x: 258, y: -14, h: 64.5, r: 16, mount: 'sill', hinge: 'front', noLamps: true, slim: true }, nameX: 470, nameY: 3, nameCap: 8,
  carve: [{ x0: 200, x1: 302, y0: -62, y1: 28, h0: 28, h1: 110, span: 150 }, { x0: 232, x1: 284, y0: -40, y1: 12, h0: 0.5, h1: 110, all: true }] };
// C: the glass gallery: the kerb at 54 (4 over the gallery floor), the glass and its rail to 68.6 (options.js); the door's
// drum is the glass airlock there (not a turned drum here), the two lamp posts kept
const OPT_C = Object.assign({}, OPT_BASE, { crest: { base: 54 }, crestR: { base: 54 }, newelH: 12, bosses: OPT_BASE.bosses.slice(1), lampBoss: [0, 1], nameOnGlass: true, nameCap: 7.5 });     // (the name a plaque leaning back on the glass, options.js)
export const OPTS = { B: OPT_BASE, C: OPT_C };

function envOf(scene) {
  if (ENV) return ENV;
  scene.traverse((o) => { if (ENV || !o.isMesh) return; const m = o.material; if (m && !Array.isArray(m) && m.envMap && m.metalness >= 0.95) ENV = m.envMap; });
  return ENV;
}
function mats(scene) {
  const env = envOf(scene);
  const P = (hex, o) => new T.MeshPhysicalMaterial(Object.assign({ color: col(hex), roughness: 0.38, metalness: 0.25, clearcoat: 0.55, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.9 }, o || {}));
  return {
    P,
    chrome: new T.MeshStandardMaterial({ color: 0xF2F4F7, metalness: 1, roughness: 0.07, envMap: env, envMapIntensity: 1.1 }),
    brass: new T.MeshStandardMaterial({ color: 0xE8B04C, metalness: 0.85, roughness: 0.24, envMap: env, envMapIntensity: 1.0 }),
    steel: new T.MeshStandardMaterial({ color: 0x9AA6AE, metalness: 0.85, roughness: 0.28, envMap: env, envMapIntensity: 1.0 }),
    red: P('#D0372A', { metalness: 0.1, roughness: 0.35 }),
    dark: new T.MeshStandardMaterial({ color: 0x0B0E15, roughness: 0.6, metalness: 0.2 }),
    vtx: new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.07, envMap: env, envMapIntensity: 0.85 }),
  };
}
const glowTex = (() => { let t = null; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,0.55)'); r.addColorStop(0.6, 'rgba(255,255,255,0.12)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 128, 128); t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }; })();
const glowMat = (hex, op) => new T.MeshBasicMaterial({ map: glowTex(), color: col(hex), transparent: true, opacity: op, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false });


// a round tube along a polyline of Vector3 (world), radius r: rings along it, each square to the path, turned by parallel transport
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

// ---------------------------------------------------------------- taking today's slab out
// Every triangle of every part (not a floor, not the ball) whose three corners all stand inside `inside(x, y, h)` (table terms)
// is dropped; a part left with none is hidden. Instanced parts: an instance whose centre is inside is shrunk to nothing.
export function carve(scene, inside, keep) {
  const v = new T.Vector3(), out = { tris: 0, meshes: 0, inst: 0 };
  const list = []; scene.traverse((o) => { if ((o.isMesh || o.isInstancedMesh) && !(keep && keep(o))) list.push(o); });
  const none = (o) => { const g0 = new T.BufferGeometry(); g0.setAttribute('position', o.geometry.attributes.position); g0.setIndex([]); o.geometry = g0; out.meshes++; };
  for (const o of list) {
    const g = o.geometry; if (!g || !g.attributes || !g.attributes.position) continue;
    if (!g.boundingBox) g.computeBoundingBox();
    o.updateMatrixWorld(true);
    if (o.isInstancedMesh) {
      const m = new T.Matrix4(), p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3(); let any = false;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m); m.premultiply(o.matrixWorld); m.decompose(p, q, s);
        if (inside(p.x + 300, p.z + 1500, p.y)) { o.getMatrixAt(i, m); m.scale(new T.Vector3(0, 0, 0)); o.setMatrixAt(i, m); any = true; out.inst++; } }
      if (any) o.instanceMatrix.needsUpdate = true; continue;
    }
    // (the floors: wide, flat and at the floor: kept whole)
    const bb = g.boundingBox.clone().applyMatrix4(o.matrixWorld);
    if (bb.max.y - bb.min.y < 2.5 && bb.max.y < 2 && (bb.max.x - bb.min.x) * (bb.max.z - bb.min.z) > 20000) continue;
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
    const at = (k) => { v.fromBufferAttribute(P, k).applyMatrix4(o.matrixWorld); return inside(v.x + 300, v.z + 1500, v.y); };
    // (a whole part inside: hidden, without reading its triangles)
    const corners = [[bb.min.x, bb.min.z, bb.min.y], [bb.max.x, bb.max.z, bb.max.y], [bb.min.x, bb.max.z, bb.min.y], [bb.max.x, bb.min.z, bb.max.y]];
    if (corners.every(([x, z, y]) => inside(x + 300, z + 1500, y))) { none(o); continue; }
    const keepI = []; let cut = 0;
    for (let t = 0; t < n; t += 3) {
      const a = I ? I.getX(t) : t, b = I ? I.getX(t + 1) : t + 1, c = I ? I.getX(t + 2) : t + 2;
      if (at(a) && at(b) && at(c)) { cut++; continue; }
      keepI.push(a, b, c);
    }
    if (!cut) continue;
    out.tris += cut;
    if (!keepI.length) { none(o); continue; }
    const g2 = g.clone(); g2.setIndex(keepI); o.geometry = g2;
  }
  return out;
}

// ---------------------------------------------------------------- a height field: one moulding, its normals smooth
// H(x, y) the height over the floor (<= 0: none), C(x, y, h) its colour; a cell is kept if any corner stands up
function field(x0, x1, y0, y1, sx, sy, H, C, lift) {
  const nx = Math.round((x1 - x0) / sx) + 1, ny = Math.round((y1 - y0) / sy) + 1, pos = [], cols = [], idx = [], hs = [];
  const c = new T.Color();
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * sx, y = y0 + j * sy, h = H(x, y); hs.push(h);
    pos.push(WX(x), Math.max(0, h) + (lift || 0.15), WZ(y)); C(x, y, Math.max(0, h), c); cols.push(c.r, c.g, c.b);
  }
  for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, d = a + nx, e = d + 1;
    if (Math.max(hs[a], hs[b], hs[d], hs[e]) <= 0.05) continue;
    idx.push(a, d, b, b, d, e);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

// the bulkhead's section: height at d (d = y - yb: + into the lower room), its top Ht. A monotone spline (no overshoot) through
// the section's points: the cove out of the lower room's floor (tangent to it), the face leaning back, the bullnose, the crown,
// the back. The face's foot at +14 (the lower room's ceiling line stands at +12, its wall's face at +15.5: nothing reaches past it)
function pchip(X, Y) {
  const n = X.length, dx = [], m = [], s = [];
  for (let i = 0; i < n - 1; i++) { dx.push(X[i + 1] - X[i]); s.push((Y[i + 1] - Y[i]) / dx[i]); }
  m[0] = s[0]; m[n - 1] = s[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : (3 * (dx[i - 1] + dx[i])) / ((2 * dx[i] + dx[i - 1]) / s[i - 1] + (dx[i] + 2 * dx[i - 1]) / s[i]);
  return (x) => { if (x <= X[0]) return Y[0]; if (x >= X[n - 1]) return Y[n - 1]; let i = 0; while (x > X[i + 1]) i++;
    const h = dx[i], t = (x - X[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * Y[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * Y[i + 1] + (t3 - t2) * h * m[i + 1]; };
}
// THE SECTION (pass 3, from the curve check): one line from the lower room's floor over the sill and down its back, drawn by
// its CURVATURE along its length. Each turn's bend swells and fades as a bell (sin^2), never sharper than radius 7.3 (over the
// flipper tip's 7), and runs on into the straights with no step in the bend or its rate: the cove turns up out of the floor
// (90 degrees), the face stands upright, the cap turns over the top and down (180 degrees: bullnose, crown and back roll in
// one), the back drops to the floor at -14. The toe stands 3 into the lower room's ceiling line, where no ball reaches (the
// ceiling wall keeps the ball's centre 27 in; at 17 its surface stands 4 over the floor, the cove there under 1).
export function profile(Ht) {
  const rc = 7.3, rt = 7.3, kc = 1 / rc / 2, kt = 1 / rt / 2, Lc = (Math.PI / 2) / kc, Lt = Math.PI / kt;
  const run = (face) => { let x = 0, y = 0, a = Math.PI; const P = [[0, 0]];
    for (const [L, km, bell] of [[Lc, -kc, 1], [face, 0, 0], [Lt, kt, 1], [Ht + 40, 0, 0]]) {
      const n = Math.ceil(L / 0.05), h = L / n;
      for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, k = bell ? km * 2 * Math.sin(Math.PI * t) ** 2 : km;
        a += k * h / 2; x += Math.cos(a) * h; y += Math.sin(a) * h; a += k * h / 2; P.push([x, y]); if (!bell && km === 0 && L > Ht && y <= 0) return P; } }
    return P; };
  const dry = run(0.001), face = Math.max(0.5, Ht - Math.max(...dry.map((p) => p[1])));
  const P = run(face), xMin = Math.min(...P.map((p) => p[0])), d0 = -14 + (P[0][0] - xMin);
  return P.map(([x, y]) => [d0 - (P[0][0] - x), Math.max(0, y)]);
}
const SECT = new Map();
function section(d, Ht) {
  Ht = Math.round(Ht * 2) / 2; let f = SECT.get(Ht);
  if (!f) { const P = profile(Ht), d0 = P[0][0], N = Math.ceil((d0 + 14) / 0.05) + 2, top = new Float32Array(N).fill(0);
    for (let i = 1; i < P.length; i++) { const [da, ha] = P[i - 1], [db, hb] = P[i]; const n = Math.max(1, Math.ceil(Math.abs(db - da) / 0.025));
      for (let k = 0; k <= n; k++) { const dd = da + (db - da) * k / n, hh = ha + (hb - ha) * k / n, ix = Math.round((dd + 14) / 0.05); if (ix >= 0 && ix < N) top[ix] = Math.max(top[ix], hh); } }
    for (let i = 1; i < N - 1; i++) if (top[i] === 0 && top[i - 1] > 0 && top[i + 1] > 0) top[i] = (top[i - 1] + top[i + 1]) / 2;
    f = { top, d0 }; SECT.set(Ht, f); }
  if (d <= -14 || d >= f.d0) return 0;
  const u = (d + 14) / 0.05, i = Math.floor(u), t = u - i; return f.top[i] * (1 - t) + (f.top[i + 1] || 0) * t;
}

// where the upright face stands (its d), the same for every height
function faceAt() { const P = profile(80); let best = P[0][0]; for (const [d, h] of P) if (h > 30 && h < 50) { best = d; break; } return best; }

// THE CREST (pass 2): a level and smooth steps along x (each a quintic, its bend continuous), or a function of x
const S5 = (t) => { t = Math.max(0, Math.min(1, t)); const t4 = t * t * t * t; return t4 * (35 + t * (-84 + t * (70 - 20 * t))); };      // (the septic step: its bend starts and ends at nothing, and so does the bend's rate)
export const crestOf = (C) => (typeof C === 'function' ? C : (x) => C.base + (C.steps || []).reduce((h, [a, b, dh]) => h + dh * S5((x - a) / (b - a)), 0));

// ---------------------------------------------------------------- lamps and words
function lamp(G, M, x, y, h, r, hex, on, nrm) {
  const n = nrm || new T.Vector3(0, 1, 0);
  const g = new T.Group(); g.position.set(WX(x), h, WZ(y)); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n); G.add(g);
  const lens = new T.Mesh(new T.SphereGeometry(r, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), on > 0 ? new T.MeshBasicMaterial({ color: col(hex).multiplyScalar(0.55 + 0.6 * on), toneMapped: false })
    : new T.MeshStandardMaterial({ color: col(hex).multiplyScalar(0.22), roughness: 0.15, metalness: 0.1, envMap: M.chrome.envMap, envMapIntensity: 0.8 }));
  lens.scale.y = 0.55; g.add(lens);
  const rim = new T.Mesh(new T.TorusGeometry(r + 0.8, 0.85, 8, 28), M.chrome); rim.rotation.x = Math.PI / 2; rim.position.y = 0.2; g.add(rim);
  if (on > 0) { const gl = new T.Mesh(new T.PlaneGeometry(r * 4.2, r * 4.2), glowMat(hex, 0.42 * on)); gl.rotation.x = -Math.PI / 2; gl.position.y = r * 0.6; gl.renderOrder = 6; g.add(gl); }
  return g;
}
function word(G, text, x, y, h, cap, opts) {
  const o = opts || {}, c = document.createElement('canvas'); let g = c.getContext('2d'); const F = '800 40px AscentInter, Inter, sans-serif';
  g.font = F; const tw = g.measureText(text).width + text.length * 6; c.width = Math.ceil(tw + 36); c.height = 64; g = c.getContext('2d');
  if (o.band !== false) { g.fillStyle = o.bg || 'rgba(7,10,19,0.84)'; g.beginPath(); g.roundRect(2, 6, c.width - 4, 52, 12); g.fill(); }
  g.font = F; g.fillStyle = o.ink || '#FFF3DC'; g.textBaseline = 'middle'; let px = 18; for (const ch of text) { g.fillText(ch, px, 33); px += g.measureText(ch).width + 6; }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const m = new T.Mesh(new T.PlaneGeometry(cap * c.width / 40, cap * 64 / 40), new T.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, color: new T.Color(0.93, 0.93, 0.93), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }));
  const n = o.nrm || new T.Vector3(0, 1, 0);
  m.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), n); if (o.rot) m.rotateZ(o.rot);
  m.position.set(WX(x), h + 0.5, WZ(y)); m.renderOrder = 5; G.add(m); return m;
}

// ---------------------------------------------------------------- THE DOOR (the shared family)
// n: its face's normal; r: its throat (the ball is 15: every throat is 17 or more). open 0..1, lit: missions passed (0..2).
// the lid's painted underside (pass 2): the upper room's enamel, a cream roundel with the upper room's second colour round it,
// an arrow up the table (the way up), a ring of rivet heads
const LIDTEX = new Map();
const SHAFT = new Map();
function shaftTex(hex, kind) {
  const key = hex + kind; if (SHAFT.has(key)) return SHAFT.get(key);
  const c = document.createElement('canvas'), g = c.getContext('2d'), L = new T.Color(hex), rgb = (k) => `rgb(${Math.round(L.r * 255 * k)},${Math.round(L.g * 255 * k)},${Math.round(L.b * 255 * k)})`;
  if (kind === 'wall') { c.width = 8; c.height = 128; const gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, rgb(0.12)); gr.addColorStop(0.55, rgb(0.45)); gr.addColorStop(1, rgb(1)); g.fillStyle = gr; g.fillRect(0, 0, 8, 128); }
  else { c.width = c.height = 256; const m = 128, gr = g.createRadialGradient(m, m, 4, m, m, 128); gr.addColorStop(0, rgb(1.15)); gr.addColorStop(0.5, rgb(0.8)); gr.addColorStop(1, rgb(0.3)); g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    // the shaft seen from above: its wall darkest at the rim, its rings closing in toward the light below (a painted depth:
    // the drum the door stands on is solid under it)
    const gw = g.createRadialGradient(m, m, 30, m, m, 128); gw.addColorStop(0, 'rgba(0,0,0,0)'); gw.addColorStop(0.55, 'rgba(0,0,0,0.25)'); gw.addColorStop(1, 'rgba(0,0,0,0.78)'); g.fillStyle = gw; g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 7; k++) { const rr = 126 / (1 + 0.42 * k); g.lineWidth = 7 / (1 + 0.42 * k); g.strokeStyle = 'rgba(0,0,0,' + (0.5 - k * 0.05) + ')'; g.beginPath(); g.arc(m, m, rr, 0, Math.PI * 2); g.stroke();
      g.lineWidth = 2.2 / (1 + 0.42 * k); g.strokeStyle = 'rgba(255,240,210,' + (0.18 + k * 0.04) + ')'; g.beginPath(); g.arc(m, m, rr - 4 / (1 + 0.42 * k), 0, Math.PI * 2); g.stroke(); } }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; SHAFT.set(key, t); return t;
}
function lidTex(C) {
  const key = C.crown + C.crown2; if (LIDTEX.has(key)) return LIDTEX.get(key);
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), m = 256;
  const rg = g.createRadialGradient(m, m * 0.8, 20, m, m, m); rg.addColorStop(0, C.crown); rg.addColorStop(1, '#0E1726'); g.fillStyle = rg; g.fillRect(0, 0, 512, 512);
  g.globalAlpha = 0.28; g.fillStyle = C.crown2; for (let k = 0; k < 12; k++) { const a0 = k / 12 * Math.PI * 2; g.beginPath(); g.moveTo(m, m); g.arc(m, m, 250, a0, a0 + Math.PI / 12); g.fill(); } g.globalAlpha = 1;
  g.lineWidth = 22; g.strokeStyle = C.crown2; g.beginPath(); g.arc(m, m, 150, 0, Math.PI * 2); g.stroke();
  g.fillStyle = '#F1E6CF'; g.beginPath(); g.arc(m, m, 136, 0, Math.PI * 2); g.fill();
  g.fillStyle = '#C8402E'; g.beginPath(); g.moveTo(m, 150); g.lineTo(m + 78, 262); g.lineTo(m + 30, 262); g.lineTo(m + 30, 360); g.lineTo(m - 30, 360); g.lineTo(m - 30, 262); g.lineTo(m - 78, 262); g.closePath(); g.fill();
  for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, x = m + Math.cos(a) * 214, y = m + Math.sin(a) * 214; const sg = g.createRadialGradient(x - 3, y - 3, 1, x, y, 10); sg.addColorStop(0, '#FFFFFF'); sg.addColorStop(1, '#8C95A2'); g.fillStyle = sg; g.beginPath(); g.arc(x, y, 9, 0, Math.PI * 2); g.fill(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; LIDTEX.set(key, t); return t;
}
function door(G, M, S, n, open, lit) {
  const D = S.door, C = S.C, r = D.r;
  const g = new T.Group(); g.position.set(WX(D.x), D.h, WZ(D.y)); g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), n); G.add(g);
  // (pass 2: SLIM, the options' door: today's hatch's own size, so it hides no more of the pad than the hatch does)
  const R1 = D.slim ? r + 2.2 : r + 3.5, R2 = D.slim ? r + 6.2 : r + 9.5, sT = D.slim ? R2 + 0.6 : R2 + 2.5, sB = D.slim ? R2 + 1.2 : R2 + 5, sH = D.slim ? 10 : 13;
  // the collar (the upper room's colour) and the bezel (chrome), a brass ring inside
  const seat = new T.Mesh(new T.CylinderGeometry(sT, sB, sH, 64, 1, true), M.P(C.crown, { roughness: 0.3 })); seat.position.y = -sH / 2 - 0.1; g.add(seat);
  { const top = new T.Mesh(new T.RingGeometry(r + 0.2, sT, 72), M.P(C.crown, { roughness: 0.3 })); top.rotation.x = -Math.PI / 2; top.position.y = -0.1; g.add(top); }   // (pass 2: its top a ring, so the throat is open)
  const bez = new T.Mesh(new T.TorusGeometry((R1 + R2) / 2, (R2 - R1) / 2, 20, 72), M.chrome); bez.rotation.x = Math.PI / 2; bez.scale.z = 0.62; g.add(bez);
  const brass = new T.Mesh(new T.TorusGeometry(r + 1.6, 1.7, 12, 64), M.brass); brass.rotation.x = Math.PI / 2; brass.position.y = 0.5; g.add(brass);
  // the throat: dark when shut; lit in the next room's light as it opens
  // (pass 2: open, the throat reads as a shaft, not a flat disc: its wall lit from below, dark at the rim; its floor the shaft
  // going on down, rings receding into the light)
  const thr = new T.Mesh(new T.CylinderGeometry(r + 0.2, r - 1.5, 12, 56, 1, true), open > 0 ? new T.MeshBasicMaterial({ map: shaftTex(C.throat, 'wall'), color: new T.Color(1, 1, 1).multiplyScalar(0.35 + 0.65 * open), side: T.DoubleSide, toneMapped: false })
    : new T.MeshStandardMaterial({ color: 0x10141c, roughness: 0.7, side: T.DoubleSide })); thr.position.y = -6; g.add(thr);
  const fm = open > 0 ? new T.MeshBasicMaterial({ map: shaftTex(C.throat, 'floor'), color: new T.Color(1, 1, 1).multiplyScalar(0.3 + 0.7 * open), toneMapped: false }) : new T.MeshStandardMaterial({ color: 0x0A0D13, roughness: 0.8 });
  const fl = new T.Mesh(new T.CircleGeometry(open > 0 ? r + 0.2 : r - 1, 64), fm); fl.rotation.x = -Math.PI / 2; fl.position.y = open > 0 ? -0.7 : -10; g.add(fl);
  if (open > 0) { const gl = new T.Mesh(new T.RingGeometry(r + 1, r * 2, 72), glowMat(C.throat, 0.45 * open)); gl.rotation.x = -Math.PI / 2; gl.position.y = 3; gl.renderOrder = 6; g.add(gl); }   // (pass 2: a ring, so the light does not haze over the shaft)
  // the lid: a steel disc, a brass rim, a red hand-wheel; on its hinge, swung 112 degrees open at open 1
  // (pass 2: hinge 'front', the options': on the hall's side, so the lid swings open toward the camera and stands over the
  // door's own collar and the parapet, never over the pad's flipper behind it)
  const left = D.hinge === 'left', front = D.hinge === 'front', zs = front ? 1 : -1;
  const hinge = new T.Group(); hinge.name = "jLidHinge"; hinge.position.set(left ? -(r + 1.5) : 0, 1.8, left ? 0 : zs * (r + 1.5)); g.add(hinge);
  const lid = new T.Group(); lid.position.set(left ? r + 1.5 : 0, 0, left ? 0 : -zs * (r + 1.5)); hinge.add(lid);
  const ang = open * 112 * D2R; if (left) hinge.rotation.z = ang; else hinge.rotation.x = front ? ang : -ang;
  lid.add(new T.Mesh(new T.CylinderGeometry(r + 1.6, r + 1.6, 2.6, 56), M.P('#ECE6D6', { metalness: 0.05, roughness: 0.3 })));
  const lr = new T.Mesh(new T.TorusGeometry(r + 0.8, 1.15, 8, 56), M.brass); lr.rotation.x = Math.PI / 2; lr.position.y = 1.3; lid.add(lr);
  const wh = new T.Mesh(new T.TorusGeometry(r * 0.44, 1.05, 8, 36), M.red); wh.rotation.x = Math.PI / 2; wh.position.y = 2.7; lid.add(wh);
  for (const a of [0, Math.PI / 3, -Math.PI / 3]) { const sp = new T.Mesh(new T.CylinderGeometry(0.75, 0.75, r * 0.88, 8), M.red); sp.rotation.z = Math.PI / 2; sp.rotation.y = a; sp.position.y = 2.7; lid.add(sp); }
  const hub = new T.Mesh(new T.SphereGeometry(2.3, 16, 10), M.chrome); hub.position.y = 2.8; hub.scale.y = 0.6; lid.add(hub);
  const pin = new T.Mesh(new T.CylinderGeometry(1.6, 1.6, r * 1.1, 14), M.chrome); if (left) pin.rotation.x = Math.PI / 2; else pin.rotation.z = Math.PI / 2; hinge.add(pin);
  // (pass 2, option A: the lid FINISHED, for the moment it stands open and shows its back) its underside painted in the upper
  // room's enamel with a cream roundel and an arrow pointing the way up, a ring of rivets; a black gasket and a brass rim round
  // it; its edge a rolled chrome band; the hinge a brass barrel of three knuckles, the middle one on the lid, with a leaf
  // screwed to the lid and two to the bezel
  { const und = new T.Mesh(new T.CircleGeometry(r + 0.9, 64), new T.MeshPhysicalMaterial({ map: lidTex(C), roughness: 0.34, metalness: 0.1, clearcoat: 0.6, clearcoatRoughness: 0.1, envMap: M.chrome.envMap, envMapIntensity: 0.6 }));
    und.rotation.x = Math.PI / 2; und.rotation.z = left ? -Math.PI / 2 : front ? 0 : Math.PI; und.position.y = -1.34;      // (its arrow points away from the hinge: up, when the lid stands open)
    lid.add(und);
    const ur = new T.Mesh(new T.TorusGeometry(r + 0.8, 1.15, 8, 56), M.brass); ur.rotation.x = Math.PI / 2; ur.position.y = -1.3; lid.add(ur);
    const gk = new T.Mesh(new T.TorusGeometry(r - 2.6, 0.95, 8, 56), new T.MeshStandardMaterial({ color: 0x14161C, roughness: 0.75 })); gk.rotation.x = Math.PI / 2; gk.position.y = -1.5; lid.add(gk);
    const edge = new T.Mesh(new T.TorusGeometry(r + 1.6, 1.4, 10, 64), M.chrome); edge.rotation.x = Math.PI / 2; lid.add(edge);
    const hy = left ? 0 : front ? Math.PI / 2 : -Math.PI / 2;
    const hf = new T.Group(); hf.rotation.y = hy; hinge.add(hf);
    const fx = new T.Group(); fx.position.copy(hinge.position); fx.rotation.y = hy; g.add(fx);
    const kn = (grp, z) => { const k = new T.Mesh(new T.CylinderGeometry(2.5, 2.5, 5.6, 18), M.brass); k.rotation.x = Math.PI / 2; k.position.z = z; grp.add(k);
      for (const e of [-1, 1]) { const c = new T.Mesh(new T.SphereGeometry(2.5, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), M.brass); c.rotation.x = e * Math.PI / 2; c.scale.y = 0.35; c.position.z = z + e * 2.8; grp.add(c); } };
    kn(hf, 0); kn(fx, -6.4); kn(fx, 6.4);
    const leaf = (grp, x0, x1, z, y) => { const b = new T.Mesh(new T.BoxGeometry(x1 - x0, 1.0, 5.2), M.brass); b.position.set((x0 + x1) / 2, y, z); grp.add(b);
      for (const xx of [x0 + (x1 - x0) * 0.35, x0 + (x1 - x0) * 0.8]) { const sc = new T.Mesh(new T.SphereGeometry(0.9, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), M.chrome); sc.position.set(xx, y + 0.5, z); grp.add(sc); } };
    leaf(hf, 1.5, 11, 0, 1.9); const fL0 = D.slim ? -6.5 : -9; leaf(fx, fL0, -1.5, -6.4, -0.4); leaf(fx, fL0, -1.5, 6.4, -0.4); }   // (slim: the fixed leaves 5 long, clear of a ball on the hall's gallery)
  // the two MISSION lamps on the bezel's far side (lit = a mission passed; both green when the way is open); a ring of bulbs
  const lampCol = open >= 1 ? GREEN : AMBER;
  for (const [k, a] of D.noLamps ? [] : [[0, -38], [1, 38]]) {
    const ax = Math.sin(a * D2R) * (R2 + 8), az = (D.lampsFar ? -1 : 1) * Math.cos(a * D2R) * (R2 + 8);
    const boss = new T.Mesh(new T.CylinderGeometry(7.6, 9, 6, 32), M.P(C.crown, { roughness: 0.3 })); boss.position.set(ax, -1.6, az); g.add(boss);
    const L = lamp(g, M, 0, 0, 0, 5.6, lampCol, open >= 1 || k < lit ? 1 : 0); L.position.set(ax, 1.4, az);
  }
  const NB = 16;
  for (let k = 0; k < NB; k++) { const a = (k + 0.5) / NB * Math.PI * 2, on = open >= 1 ? ((k % 2) ? 0.55 : 1) : 0;
    const b = new T.Mesh(new T.SphereGeometry(1.2, 10, 6), on ? new T.MeshBasicMaterial({ color: col(GREEN).multiplyScalar(0.5 + 0.6 * on), toneMapped: false }) : new T.MeshStandardMaterial({ color: 0x4A3B22, roughness: 0.3, metalness: 0.3 }));
    b.position.set(Math.cos(a) * (R2 + 0.6), 2.0, Math.sin(a) * (R2 + 0.6)); g.add(b); }
  return g;
}

// ---------------------------------------------------------------- the build
// open: 0 shut .. 1 open (the lid's travel); lit: missions passed (0..2) while shut
export async function build(A, j, open, lit) {
  const opt = j === 2 && OPTS[window.__jopt] ? window.__jopt : '';
  const { scene, renderer } = A.r3d.measure.three(), S = opt ? Object.assign({}, JUNCTIONS[j], OPTS[opt], window.__optOverride || {}) : JUNCTIONS[j], yb = S.yb, C = S.C;
  open = +open || 0; lit = lit == null ? 1 : +lit;
  const M = mats(scene);
  if (document.fonts) { try { await document.fonts.load('800 40px AscentInter'); } catch (_) {} }
  // 1. today's bar out (the band across the join, under 66 high), and this join's own old pieces
  const mine = (o) => { let p = o; while (p) { if (p.userData && p.userData.junction) return true; p = p.parent; } return false; };
  const spanKeep = (span) => (o) => { if (mine(o)) return true; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld); return Math.max(b.max.x - b.min.x, b.max.z - b.min.z) > span; };
  const hullKeep = (o) => { const m = Array.isArray(o.material) ? o.material[0] : o.material; return !!(m && m.map && m.color && m.color.getHexString() === 'e6e6e6'); };
  const cut = carve(scene, (x, y, h) => y > yb - 16.5 && y < yb + 16.5 && h > -1.5 && h < (S.bandH || 66), opt ? (o) => mine(o) || hullKeep(o) : mine);
  const cuts = (S.carve || []).map((R) => carve(scene, (x, y, h) => x > R.x0 && x < R.x1 && y > R.y0 && y < R.y1 && h > R.h0 && h < R.h1, R.all ? mine : spanKeep(R.span || 150)));
  // (pass 2, B and C: both rooms' own inner side walls out, the pad's navy one and the hall's slate one with its chrome cap:
  // the options' one moulding stands in their place on the same line, through the join)
  if (opt) cuts.push(carve(scene, (x, y, h) => ((x > 30.5 && x < 42.8) || (x > 557.2 && x < 569.5)) && y > -1000 && y < 1000 && h > -0.5 && h < 46, (o) => mine(o) || hullKeep(o)));
  for (const o of scene.children.filter((c) => c.userData && c.userData.junction)) scene.remove(o);
  if (window.__carveOnly) return { carved: true };      // (the measures' reference: today with only the bar taken out)
  const G = new T.Group(); G.userData.junction = true; scene.add(G);
  // 2. THE SILL: its crest a smooth curve along the join; the section along y; piers, newels, bosses blended in
  const fL = crestOf(S.crest), fR = S.crestR ? crestOf(S.crestR) : fL;
  const TH = S.throat, x0L = S.span[0], x1R = S.span[1];
  const crest = (x) => (TH ? (x <= TH[0] ? fL(x) : x >= TH[1] ? fR(x) : 0) : fL(x));
  const ys = yb + (S.sillY || 0);
  const block = (x, y, B) => {
    const p = B.p || 3, u = Math.pow(Math.pow(Math.abs(x - B.x) / B.rx, p) + Math.pow(Math.abs(y - B.y) / B.ry, p), 1 / p);
    if (u >= 1) return 0; const e = 1 - u; return B.flat ? B.h * Math.min(1, Math.sqrt(e / 0.2)) * (1 - 0.06 * (1 - Math.min(1, e / 0.5))) : B.h * Math.sqrt(1 - u * u); };
  // (a door's pier: a turned tower, an ellipse in plan like the rest, its upright front at the door's face; the door's collar is
  // sunk into its round front)
  const piers = S.piers.map((P) => ({ x: P.x, y: P.door ? S.door.y - P.ry : ys + (P.dy || 0), rx: P.rx, ry: P.ry, h: P.h, p: 2, flat: true, P }));
  const tower = (x, y, B) => (((x - B.x) / B.rx) ** 2 + ((y - B.y) / B.ry) ** 2 < 1 ? B.h : 0);
  const newels = TH ? [S.newelL === false ? null : { x: TH[0] - 11.5, y: ys - 3, rx: 11, ry: 14, h: crest(TH[0] - 1) + 12, p: 2.3, flat: true },
    { x: TH[1] + 11.5, y: ys + (S.newelY ?? -3), rx: 11, ry: S.newelRy ?? 14, h: crest(TH[1] + 1) + (S.newelH ?? 12), p: 2.3, flat: true }].filter(Boolean) : [];
  const bosses = S.bosses || [], plates = S.plates || [];
  const backAt = (x) => { let w = 0; for (const [a, b] of S.backX || []) w = Math.max(w, ss(a, a + 12, x) * (1 - ss(b - 12, b, x))); return (S.back || 0) * w; };
  // (a door's tower is turned, not drawn in the field: the field carries only its plinth, up to just over the sill, blended
  // into the sill; the turned tower rises from it on the same ellipse. Hfull, the whole solid, is what the ball check reads.)
  const plinth = (B, x) => (B.P.door ? crest(Math.max(x0L, Math.min(x1R, x))) + 8 : 1e9);
  const Hof = (whole) => (x, y) => {
    let h = 0;
    if (x > x0L - (S.spanPad ?? 30) && x < x1R + (S.spanPad ?? 30) && !(TH && x > TH[0] && x < TH[1])) { const c = crest(Math.max(x0L, Math.min(x1R, x))), bk = backAt(x), d = y - ys;
      h = d >= -4 || bk <= 0 ? section(d, c) : d > -4 - bk ? section(-4, c) - (-4 - d) * 0.1 : section(d + bk, c) - bk * 0.1; }
    for (const B of piers) h = smax(h, whole ? (B.P.door ? tower(x, y, B) : block(x, y, B)) : Math.min(block(x, y, B), plinth(B, x)), 7);
    for (const B of newels) h = smax(h, block(x, y, B), 4);
    for (const B of plates) h = smax(h, block(x, y, B), 4);
    return x < -6 || x > 606 ? 0 : h;
  };
  const H = Hof(false), Hfull = Hof(true);
  const cF = col(C.face), cF2 = col(C.face2), cC = col(C.crown), cC2 = col(C.crown2);
  const CF = (x, y, h, out) => {
    const d = y - ys, k = ss(-1.0, 2.0, d);              // 1 on the face (the lower room's colour), 0 on the crown (the upper's)
    out.copy(cC).lerp(cF, k);
    const c = Math.max(crest(Math.max(x0L, Math.min(x1R, x))), 30);
    if (k > 0.5 && h > c * 0.28 && h < c * 0.38) out.lerp(cF2, 0.9);           // the face's pale band
    if (k < 0.5 && d < -5.2 && d > -7.6) out.lerp(cC2, 0.92);                   // the crown's stripe, behind the bead
    if (k < 0.5 && d < -1.4 && !(d < -5.2 && d > -7.6) && S.hazard && h > 20) { if (Math.floor((x - d * 1.0) / 7) % 2 === 0) out.set(0x0C0F14); else out.copy(col('#E9B43A')); }   // the hall's hazard band
    for (const B of piers) if (block(x, y, B) > 0.5) { out.copy(cC).lerp(cF, ss(B.y - 6, B.y + 10, y)); if (h > B.h - 7) out.lerp(cC2, 0.25); }
    for (const B of plates) if (block(x, y, B) > 0.5) { const u = Math.hypot((x - B.x) / B.rx, (y - B.y) / B.ry); out.copy(cC); if (u > 0.8 && u < 0.9) out.lerp(cC2, 0.9); }
    return out;
  };
  const yA = Math.min(ys - 15 - (S.back || 0), ...[...piers, ...bosses, ...plates].map((B) => B.y - B.ry - 1)), yB = Math.max(ys + 18.5, ...[...piers, ...bosses, ...plates].map((B) => B.y + B.ry + 1));
  const bulk = new T.Mesh(field(-8, 608, yA, yB, 1.0, 0.5, H, CF), M.vtx); G.add(bulk);
  // the door's drum (a sill hatch's): a turned piece in the upper room's colour, a chrome ring round its top
  for (const B of bosses) {
    const R = B.rx, h = B.h, prof = [[0, h], [R - 7, h], [R - 2.6, h - 1.1], [R - 0.5, h - 4.2], [R, h - 8.5], [R + 0.6, 10], [R + 2.4, 2.4], [R + 5.5, 0]].map(([a, b]) => new T.Vector2(a, b));
    const dm = new T.Mesh(new T.LatheGeometry(prof, 96), M.P(C.crown, { roughness: 0.32 })); dm.scale.z = B.ry / B.rx; dm.position.set(WX(B.x), 0, WZ(B.y)); G.add(dm);
    const band = new T.Mesh(new T.CylinderGeometry(R + 0.35, R + 0.35, 4, 96, 1, true), M.P(C.crown2, { roughness: 0.3 })); band.scale.z = B.ry / B.rx; band.position.set(WX(B.x), h - 14, WZ(B.y)); G.add(band);
    const rg = new T.Mesh(new T.TorusGeometry(R - 2.2, 1.5, 10, 96), M.chrome); rg.rotation.x = Math.PI / 2; rg.scale.y = B.ry / B.rx; rg.position.set(WX(B.x), h - 2.2, WZ(B.y)); G.add(rg);
  }
  // the chrome bead along the bullnose, wall to wall, parting at the throat and at bosses
  const beadY = ys + 0.6, segs = []; let seg = [];
  const inBoss = (x) => bosses.some((B) => Math.abs(x - B.x) < B.rx + 2) || piers.some((B) => Math.abs(x - B.x) < B.rx - 3);
  for (let x = x0L - 20; x <= x1R + 20; x += 2) {
    if ((TH && x > TH[0] - 16 && x < TH[1] + 16) || inBoss(x)) { if (seg.length > 1) segs.push(seg); seg = []; continue; }
    seg.push(new T.Vector3(WX(x), section(beadY - ys, crest(Math.max(x0L, Math.min(x1R, x)))) + 1.2, WZ(beadY)));
  }
  if (seg.length > 1) segs.push(seg);
  for (const s of segs) G.add(new T.Mesh(tubeGeo(s, 1.8, 10), M.chrome));
  // the door towers, turned: an ellipse in plan, upright walls, the top rolled over (radius 6) onto a flat crown; coloured as
  // the field is (the lower room's colour on the face, the upper room's behind, a band of the crown's second colour at the top)
  for (const B of piers) { if (!B.P.door) continue;
    const R = B.rx, h = B.h, base = Math.min(...[B.x - R * 0.7, B.x, B.x + R * 0.7].map((x) => plinth(B, x))) - 6;
    const prof = [[0, h], [R - 9, h], [R - 6, h - 0.3], [R - 3, h - 1.6], [R - 1.2, h - 3.8], [R - 0.25, h - 6.5], [R, h - 9], [R, base]].map(([a, b]) => new T.Vector2(a, b));
    const geo = new T.LatheGeometry(prof, 120), P = geo.attributes.position, cl = new Float32Array(P.count * 3), cc = new T.Color(), k = B.ry / B.rx;
    for (let i = 0; i < P.count; i++) { const y = B.y + P.getZ(i) * k, hh = P.getY(i); cc.copy(cC).lerp(cF, ss(B.y - 6, B.y + 10, y)); if (hh > h - 10 && hh < h - 6.5) cc.lerp(cC2, 0.9); cc.toArray(cl, i * 3); }
    geo.setAttribute('color', new T.Float32BufferAttribute(cl, 3));
    const tw = new T.Mesh(geo, M.vtx); tw.scale.z = k; tw.position.set(WX(B.x), 0, WZ(B.y)); G.add(tw);
  }
  // the pier caps: a chrome ring round each pier's top and a lantern on it (warm; green when the way is open)
  for (const B of piers) {
    if (B.P.door) continue;
    const ring = new T.Mesh(new T.TorusGeometry(1, 1.5 / Math.min(B.rx, B.ry), 8, 48), M.chrome); ring.rotation.x = Math.PI / 2; ring.scale.set(B.rx - 3, B.ry - 3, 1); ring.scale.z = 1;
    ring.position.set(WX(B.x), B.h - 1.6, WZ(B.y)); G.add(ring);
    if (!B.P.door) lamp(G, M, B.x, B.y, B.h, 5.2, open >= 1 ? GREEN : WARM, open >= 1 ? 1 : 0.55);
  }
  for (const B of newels) { const r = new T.Mesh(new T.TorusGeometry(1, 0.17, 8, 36), M.chrome); r.rotation.x = Math.PI / 2; r.scale.set(B.rx - 2, B.ry - 2, 1); r.position.set(WX(B.x), B.h - 1.4, WZ(B.y)); G.add(r);
    lamp(G, M, B.x, B.y, B.h, 3.6, open >= 1 ? GREEN : WARM, open >= 1 ? 1 : 0.45); }
  // 3. the lamp row on the face (warm; chasing green toward the door when it is open)
  const faceD = faceAt(), faceY = ys + faceD + 0.6, ln = new T.Vector3(0, 0.2, 1).normalize(), D = S.door;
  for (let x = x0L + 18; x <= x1R - 12; x += 22) {
    if ((TH && x > TH[0] - 22 && x < TH[1] + 22) || bosses.some((B) => Math.abs(x - B.x) < B.rx + 8) || piers.some((B) => Math.abs(x - B.x) < B.rx + 6)) continue;
    const dist = Math.abs(x - D.x), on = open >= 1 ? 0.45 + 0.55 * (0.5 + 0.5 * Math.cos(dist / 22 * 2.1)) : 0.3;
    lamp(G, M, x, faceY, crest(x) * 0.52, 2.7, open >= 1 ? GREEN : WARM, on, ln);
  }
  // 4. the destination's name on the crown, cream on a dark band
  const nY = ys + (S.nameY != null ? S.nameY - 4 : -10 - (S.back || 0) / 2); if (!S.nameOnGlass) word(G, S.name, S.nameX, nY, Math.max(H(S.nameX - 20, nY), H(S.nameX, nY), H(S.nameX + 20, nY)) + 0.2, S.nameCap || 10, { nrm: new T.Vector3(0, 1, 0).applyAxisAngle(new T.Vector3(1, 0, 0), -0.0) });
  // 5. THE DOOR, on the way up
  const nrm = D.mount === 'face' || D.mount === 'dome' ? new T.Vector3(0, Math.sin(D.lean * D2R), Math.cos(D.lean * D2R)).normalize() : new T.Vector3(0, 1, 0);
  if (D.plate) { const pg = new T.Group(); pg.position.set(WX(D.x), D.h, WZ(D.y)); pg.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), nrm); G.add(pg);
    const pm = new T.Mesh(new T.CylinderGeometry(D.plate, D.plate + 3, 6, 72), M.P(C.face, { roughness: 0.42 })); pm.position.y = -5; pg.add(pm);
    const pr = new T.Mesh(new T.TorusGeometry(D.plate - 1.5, 1.4, 8, 72), M.P(C.face2, { roughness: 0.3 })); pr.rotation.x = Math.PI / 2; pr.position.y = -1.9; pg.add(pr);
    for (let k = 0; k < 20; k++) { const a = k / 20 * Math.PI * 2, rv = new T.Mesh(new T.SphereGeometry(1.1, 8, 6), M.chrome); rv.position.set(Math.cos(a) * (D.plate - 5.5), -2, Math.sin(a) * (D.plate - 5.5)); pg.add(rv); } }
  door(G, M, S, nrm, open, lit);
  // (pass 2) today's hatch mouth sits inside the door's throat (hall/pad: its light disc at 64.3, its brass ring, its glow): the
  // door replaces it, so it is hidden, and the open throat shows its own shaft (this join only: no other door sits on a hatch)
  if (j === 2) scene.traverse((o) => { if (!o.isMesh || mine(o) || !o.geometry) return; const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
    const b = g.boundingBox.clone().applyMatrix4(o.matrixWorld), cx = (b.min.x + b.max.x) / 2 + 300, cy = (b.min.z + b.max.z) / 2 + 1500;
    if (Math.hypot(cx - D.x, cy - D.y) < 4 && b.max.y > D.h - 14 && b.max.y < D.h + 2 && b.max.x - b.min.x < 90) o.visible = false; });
  // the ramp's mouth in the pier's face (the ball runs in here, under the hatch): dark when shut, lit when open
  if (S.mouth) { const Q = S.mouth, mg = new T.Group(); mg.position.set(WX(Q.x), Q.h, WZ(Q.y)); G.add(mg);
    const disc = new T.Mesh(new T.CircleGeometry(Q.r, 48, 0, Math.PI), open > 0 ? new T.MeshBasicMaterial({ color: col(C.throat).multiplyScalar(0.35 + 0.8 * open), toneMapped: false }) : new T.MeshStandardMaterial({ color: 0x0A0D13, roughness: 0.8 }));
    disc.position.y = -Q.r * 0.35; disc.position.z = 0.4; mg.add(disc);
    const arch = new T.Mesh(new T.TorusGeometry(Q.r + 1.8, 2.2, 12, 48, Math.PI), M.chrome); arch.position.y = -Q.r * 0.35; arch.position.z = 0.6; mg.add(arch);
    for (const sx of [-1, 1]) { const jb = new T.Mesh(new T.CylinderGeometry(2.2, 2.2, Q.r * 0.7, 12), M.chrome); jb.position.set(sx * (Q.r + 1.8), -Q.r * 0.7, 0.6); mg.add(jb); } }
  // 6. this join's own extra
  if (S.room7) await room7(G, M, S, open);
  // (pass 2) the options' walls, hull, floors, gate and gantry; the parts the measures read
  let X = null; if (opt && !/[?&]nox=1/.test(location.search)) { const OP = await import('/tools/vpinball/junctions/options.js?v=' + Date.now()); X = await OP.extras({ A, G, M, S, opt, open, lit, scene, lamp, tubeGeo, word }); }
  const R2d = D.r + (D.slim ? 6.2 : 9.5), lampsD = D.noLamps ? [] : [-38, 38].map((a) => ({ x: D.x + Math.sin(a * D2R) * (R2d + 8), y: D.y + (D.lampsFar ? -1 : 1) * Math.cos(a * D2R) * (R2d + 8), h: D.h + 1.4, r: 5.6 }));
  const parts = { opt, door: { x: D.x, y: D.y, h: D.h, r: D.r, R2: R2d }, lamps: X ? X.lamps : lampsD };
  G.traverse((o) => { if (o.isMesh) { const m = o.material; const lit = m && (m.blending === T.AdditiveBlending || m.transparent); o.castShadow = !lit; o.receiveShadow = !lit; } });
  renderer.shadowMap.needsUpdate = true;
  window.__junction = { j, H: X ? (x, y) => Math.max(Hfull(x, y), X.H(x, y)) : Hfull, Hfield: H, crest, ys, S, parts };
  if (A.__ballAt !== false && S.ball && window.__jball) { const t3 = A.r3d.measure.three(), b = t3.ball.clone(); b.position.set(WX(S.ball[0]), S.ball[2], WZ(S.ball[1])); b.visible = true; G.add(b); A.r3d.FX.noBall = true; }
  return { j, open, lit, cut, cuts };
}

// room 7's glimpse: its own model drawn from straight above (room7-plan.png, made by room7.mjs from the docking port model),
// laid over the room's place beyond the join, so the open hatch and the phone's strip show the room that is coming
async function room7(G, M, S, open) {
  const url = '/tools/vpinball/junctions/_room7/plan.png';
  const img = await new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = url + '?v=' + Date.now(); });
  if (!img) return;
  const t = new T.CanvasTexture((() => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; c.getContext('2d').drawImage(img, 0, 0); return c; })());
  t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  const pl = new T.Mesh(new T.PlaneGeometry(600, 1000), new T.MeshBasicMaterial({ map: t, toneMapped: true, color: new T.Color(0.86, 0.86, 0.86) }));
  pl.rotation.x = -Math.PI / 2; pl.position.set(WX(300), 60.6, WZ(S.yb - 500)); G.add(pl);
}
