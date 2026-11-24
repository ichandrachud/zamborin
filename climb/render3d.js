/* ============================================================
   Pinball Climb · the table in 3D · A Zamborin Game

   The owner played the grey box and asked to see it "rendered with the art",
   every part a solid object "just like Space Cadet": the whole table at once
   from a fixed tilted view, ramps that are bridges with walls and supports,
   pop bumpers, standing flags, chrome, a glossy painted playfield.

   This file only DRAWS. It builds the scene once from SIM's exported geometry
   (play.js) and, each frame, reads the world: where the ball is and on which
   rail, the flipper angles, the targets, the lamps exactly as the flat draw
   decides them. It never writes to the world, so the physics and the rules are
   the grey box's, untouched. play.js calls render() in its own animation
   frame, straight after the simulation step: never a frame behind.

   Units are the table's: 600 x 1100, y down, the ball 30 across.
     world X = x - 300,  world Z = y - 550 (up the table is -Z),  world Y = height.
   Light comes from up the table, a little from the left, and high
   (DESIGN-SYSTEM 6). Static shadows are painted once into the playfield
   texture; the ball, the flippers and the targets carry their own soft blobs.
   No shadow map, no per-frame cube camera, no per-frame allocation.
   ============================================================ */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, BufferGeometry, Float32BufferAttribute,
  CylinderGeometry, SphereGeometry, TorusGeometry, BoxGeometry, PlaneGeometry, CircleGeometry, RingGeometry, LatheGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, Color, Vector2, Vector3, Matrix4, Quaternion,
  DirectionalLight, HemisphereLight, PMREMGenerator, SRGBColorSpace, AdditiveBlending, MeshPhysicalMaterial,
  DoubleSide, BackSide, RepeatWrapping, DynamicDrawUsage, ShaderMaterial, WebGLRenderTarget, DataTexture,
} from './assets/three-r186.min.js';
// three's own constants, by value (the bundle does not export them by name)
const ACES = 4, HALF_FLOAT = 1016, LINEAR = 1006, NEAREST = 1003;

// ---------- the painting's anchors (climb/art/anchors-L1.json) ----------
// The lamps that sit IN the painting: the rocket's six portholes are the fuel
// gauge, the gantry's ladder carries the twelve altitude lamps. Nothing 3D
// stands over the rocket (x 248-328, y 330-810) or the gantry (320-380, 420-830).
const ANCHORS = {
  fuel: [[288, 512.9], [288, 490.3], [288, 468.3], [288, 446.8], [288, 426.0], [288, 405.4]], fuelR: 8.2,
  altitude: [796, 766, 736, 706, 676, 646, 616, 586, 556, 526, 496, 466].map((y) => [350, y]),
  rocket: [248, 330, 328, 810], gantry: [320, 420, 380, 830],
};
const PAINTING = './art/playfield-L1.jpg';
const APRON_Y1 = 1290;       // the apron runs from the playfield's end (1100) to the lockdown bar: drawn, not played

// ---------- the table's heights (table units; the ball is 30 across) ----------
const WALL_H = 32;          // the cabinet wall (wood, a chrome cap on top)
const GUIDE_H = 24;         // inner guides: metal bands on posts
const DECK_H = 74;          // the upper deck's surface, and the launch ramp's top
const LX = 0.28, LY = 0.42; // a shadow's offset on the floor per unit of height: down the table and a little right

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (e0, e1, x) => { const t = clamp((x - e0) / ((e1 - e0) || 1), 0, 1); return t * t * (3 - 2 * t); };
const lin = (T, x) => { if (x <= T[0][0]) return T[0][1]; for (let k = 1; k < T.length; k++) if (x <= T[k][0]) { const a = T[k - 1], b = T[k]; return a[1] + (b[1] - a[1]) * (x - a[0]) / ((b[0] - a[0]) || 1); } return T[T.length - 1][1]; };
const WX = (x) => x - 300, WZ = (y) => y - 550;
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
function inPoly(P, x, y) { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c; } return c; }
function segDist(px, py, ax, ay, bx, by) { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-9; const t = clamp(((px - ax) * dx + (py - ay) * dy) / L, 0, 1); return Math.hypot(px - ax - dx * t, py - ay - dy * t); }
function smoothArr(A, k, passes) { for (let p = 0; p < passes; p++) { const B = A.slice(); for (let i = 0; i < A.length; i++) { let s = 0, n = 0; for (let j = -k; j <= k; j++) { const q = i + j; if (q >= 0 && q < A.length) { s += B[q]; n++; } } A[i] = s / n; } } return A; }

// ============================================================
// GEOMETRY: a small builder with explicit normals. Every triangle is turned
// to face the way its vertices' normals point, so nothing is inside out.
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
// Concatenate indexed geometries (position, normal, uv) into one: one draw call per material.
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
// Ear clipping for a simple polygon; returns triangle indices.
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
// The lateral (left-of-travel) normal at each point of a plan polyline, mitred.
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
// Sweep a box-like profile along a plan path. prof(i) gives [[lat, y], ...] as a
// loop; each pair of neighbours is a flat face, smooth along the path.
// lat is measured to the LEFT of travel (table coords).
function sweepFaces(gb, pts, prof, opts) {
  const o = opts || {}, n = pts.length, L = laterals(pts, o.closed);
  const P0 = prof(0), m = P0.length;
  const at = (i, j) => { const q = prof(i)[j]; return [pts[i][0] + L[i][0] * q[0], q[1], pts[i][1] + L[i][1] * q[0]]; };
  for (let j = 0; j < m - (o.openProfile ? 1 : 0); j++) {
    const j2 = (j + 1) % m;
    let base = -1;
    for (let i = 0; i < n; i++) {
      const a = at(i, j), b = at(i, j2);
      // the face normal: perpendicular to the profile edge, in the lateral/vertical plane
      const q0 = prof(i)[j], q1 = prof(i)[j2], el = q1[0] - q0[0], ey = q1[1] - q0[1], eL = Math.hypot(el, ey) || 1;
      let fl = ey / eL, fy = -el / eL;                         // rotate the edge a quarter turn
      // outward: away from the profile's centre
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
    for (let j = 1; j < m - 1; j++) gb.tri(ids[0], ids[j], ids[j + 1]);
  }
}
const boxProf = (hw, y0, y1, c) => { const o = c || 0; return [[o + hw, y1], [o + hw, y0], [o - hw, y0], [o - hw, y1]]; };
// A round tube along a 3D path [[x, y(table), h]] (table plan + height).
function tube3(gb, P, r, seg, opts) {
  const o = opts || {}, n = P.length;
  const W = P.map((p) => new Vector3(WX(p[0]), p[2], WZ(p[1])));
  let prevS = null;
  const rings = [];
  for (let i = 0; i < n; i++) {
    const a = W[Math.max(0, i - 1)], b = W[Math.min(n - 1, i + 1)];
    const T = new Vector3().subVectors(b, a).normalize();
    let S = new Vector3(0, 1, 0).cross(T); if (S.lengthSq() < 1e-6) S = prevS ? prevS.clone() : new Vector3(1, 0, 0); S.normalize(); prevS = S;
    const U = new Vector3().crossVectors(T, S).normalize();
    const ring = [];
    for (let k = 0; k <= seg; k++) {
      const ang = (k / seg) * Math.PI * 2, c = Math.cos(ang), s = Math.sin(ang);
      const nx = S.x * c + U.x * s, ny = S.y * c + U.y * s, nz = S.z * c + U.z * s;
      ring.push(gb.v(W[i].x + nx * r, W[i].y + ny * r, W[i].z + nz * r, nx, ny, nz, i / (n - 1), k / seg));
    }
    rings.push(ring);
  }
  for (let i = 1; i < n; i++) for (let k = 0; k < seg; k++) gb.quad(rings[i - 1][k], rings[i][k], rings[i][k + 1], rings[i - 1][k + 1]);
  if (o.caps) for (const i of [0, n - 1]) {
    const T = new Vector3().subVectors(W[i === 0 ? 1 : n - 1], W[i === 0 ? 0 : n - 2]).normalize().multiplyScalar(i === 0 ? -1 : 1);
    const c = gb.v(W[i].x, W[i].y, W[i].z, T.x, T.y, T.z);
    const ids = rings[i].map((id) => gb.v(gb.p[id * 3], gb.p[id * 3 + 1], gb.p[id * 3 + 2], T.x, T.y, T.z));
    for (let k = 0; k < seg; k++) gb.tri(c, ids[k], ids[k + 1]);
  }
}
// A prism: a plan polygon from y0 to y1, its top capped (uv from the plan, over box).
function prism(gb, poly, y0, y1, opts) {
  const o = opts || {}, n = poly.length, I = earcut(poly);
  const bx = o.uvBox || [0, 0, 600, 1100];
  if (o.top !== false) { const ids = poly.map((p) => gb.v(WX(p[0]), y1, WZ(p[1]), 0, 1, 0, (p[0] - bx[0]) / bx[2], 1 - (p[1] - bx[1]) / bx[3])); for (let k = 0; k < I.length; k += 3) gb.tri(ids[I[k]], ids[I[k + 1]], ids[I[k + 2]]); }
  if (o.bottom) { const ids = poly.map((p) => gb.v(WX(p[0]), y0, WZ(p[1]), 0, -1, 0)); for (let k = 0; k < I.length; k += 3) gb.tri(ids[I[k]], ids[I[k + 1]], ids[I[k + 2]]); }
  if (o.sides === false) return;
  const sb = o.sideGB || gb;
  let cx = 0, cy = 0; for (const p of poly) { cx += p[0]; cy += p[1]; } cx /= n; cy /= n;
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
    const v0 = sb.v(WX(a[0]), y0, WZ(a[1]), na[0], 0, na[1]), v1 = sb.v(WX(a[0]), y1, WZ(a[1]), na[0], 0, na[1]);
    const v2 = sb.v(WX(b[0]), y1, WZ(b[1]), nb[0], 0, nb[1]), v3 = sb.v(WX(b[0]), y0, WZ(b[1]), nb[0], 0, nb[1]);
    sb.quad(v0, v1, v2, v3);
  }
}
// Grow a plan polygon outward by d.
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
// An insert's jewel: bright in the middle, darker at the rim (a lit insert is tinted per instance).
const jewelTex = () => radialTex([[0, '#FFFFFF'], [0.45, '#F2F2F2'], [0.8, '#C8C8C8'], [1, '#8A8A8A']], 64);
// The glow round a lit lamp: a thin bright core and a tight feather, never a wide wash.
const glowTex = () => radialTex([[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(255,255,255,0.75)'], [0.45, 'rgba(255,255,255,0.22)'], [0.7, 'rgba(255,255,255,0.05)'], [1, 'rgba(255,255,255,0)']], 128);
const blobTex = () => radialTex([[0, 'rgba(0,0,0,0.75)'], [0.45, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']], 64);
function chevronTex() {   // the grey box's chevron, pointing +x
  const n = 128, c = cv(n, n), g = c.getContext('2d'), sz = 110, x = 64, y = 64;
  const gr = g.createLinearGradient(0, 20, 0, 108); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(1, '#BDBDBD');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x + sz * 0.5, y); g.lineTo(x - sz * 0.45, y - sz * 0.5); g.lineTo(x - sz * 0.45, y - sz * 0.16); g.lineTo(x + sz * 0.02, y);
  g.lineTo(x - sz * 0.45, y + sz * 0.16); g.lineTo(x - sz * 0.45, y + sz * 0.5); g.closePath(); g.fill();
  return ctex(c);
}
function holeTex(rim) {
  const n = 128, c = cv(n, n), g = c.getContext('2d');
  const gr = g.createRadialGradient(56, 52, 2, 64, 64, 62); gr.addColorStop(0, '#000000'); gr.addColorStop(0.75, '#0B0F17'); gr.addColorStop(0.92, rim || '#1A2230'); gr.addColorStop(1, 'rgba(26,34,48,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 63, 0, Math.PI * 2); g.fill(); return ctex(c);
}
function swirlTex() {    // the wormhole: a dark swirl going down
  const n = 256, c = cv(n, n), g = c.getContext('2d');
  const gr = g.createRadialGradient(128, 128, 4, 128, 128, 128); gr.addColorStop(0, '#000000'); gr.addColorStop(0.55, '#14081C'); gr.addColorStop(0.9, '#3A0E18'); gr.addColorStop(1, 'rgba(58,14,24,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 127, 0, Math.PI * 2); g.fill();
  for (let arm = 0; arm < 4; arm++) {
    g.beginPath();
    for (let k = 0; k <= 80; k++) { const t = k / 80, a = arm * Math.PI / 2 + t * 5.2, r = 120 * (1 - t) + 6; const x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
    g.strokeStyle = 'rgba(224,87,74,0.38)'; g.lineWidth = 7; g.lineCap = 'round'; g.stroke();
  }
  return ctex(c);
}
// A bumper cap's top: the level's colour, a cream disc and a star.
function capTex(hex) {
  const n = 256, c = cv(n, n), g = c.getContext('2d'), col = new Color(hex);
  const hi = '#' + col.clone().lerp(new Color('#FFFFFF'), 0.35).getHexString(), lo = '#' + col.clone().multiplyScalar(0.55).getHexString();
  const gr = g.createRadialGradient(100, 92, 10, 128, 128, 128); gr.addColorStop(0, hi); gr.addColorStop(0.7, hex); gr.addColorStop(1, lo);
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
  g.fillStyle = 'rgba(255,246,228,0.22)';
  for (let i = 0; i < 10; i++) { g.save(); g.translate(128, 128); g.rotate(i * Math.PI / 5); g.beginPath(); g.moveTo(-6, -52); g.lineTo(6, -52); g.lineTo(14, -120); g.lineTo(-14, -120); g.closePath(); g.fill(); g.restore(); }
  g.fillStyle = '#FFF4E0'; g.beginPath(); g.arc(128, 128, 48, 0, Math.PI * 2); g.fill();
  g.fillStyle = hex; star(g, 128, 130, 36);
  return ctex(c);
}
// A target's printed face.
function faceTex(kind) {
  const w = 256, h = 160, c = cv(w, h), g = c.getContext('2d');
  const F = {
    flag:    ['#FBF6EA', '#D9D0BD', '#C8301E'],
    badge:   ['#B79AF2', '#6E4FB8', '#FFF1D8'],
    booster: ['#A88AEA', '#5E42A6', '#FFF1D8'],
    truck:   ['#F2BE3A', '#B37A12', '#3A2408'],
    shield:  ['#E86656', '#9C2A1E', '#FFF1D8'],
  }[kind];
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, F[0]); gr.addColorStop(1, F[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, 0, w, 12);            // the light band across the top
  g.fillStyle = F[2];
  if (kind === 'flag') star(g, w * 0.42, h * 0.52, 46);
  else if (kind === 'badge') { g.beginPath(); g.moveTo(w / 2, 22); g.lineTo(w / 2 + 44, 40); g.lineTo(w / 2 + 38, 100); g.lineTo(w / 2, 136); g.lineTo(w / 2 - 38, 100); g.lineTo(w / 2 - 44, 40); g.closePath(); g.fill(); g.fillStyle = F[0]; star(g, w / 2, 76, 24); }
  else if (kind === 'booster') { g.beginPath(); g.moveTo(w / 2, 18); g.quadraticCurveTo(w / 2 + 30, 56, w / 2 + 24, 112); g.lineTo(w / 2 - 24, 112); g.quadraticCurveTo(w / 2 - 30, 56, w / 2, 18); g.fill(); g.fillRect(w / 2 - 36, 104, 72, 14); g.fillRect(w / 2 - 14, 120, 28, 20); }
  else if (kind === 'truck') { g.fillRect(56, 60, 112, 50); g.fillRect(170, 76, 36, 34); for (const x of [84, 140, 188]) { g.beginPath(); g.arc(x, 116, 15, 0, Math.PI * 2); g.fill(); } }
  else { g.beginPath(); g.arc(w / 2, 86, 54, Math.PI * 1.05, Math.PI * 1.95); g.lineTo(w / 2 + 30, 128); g.lineTo(w / 2 - 30, 128); g.closePath(); g.fill(); g.fillStyle = F[0]; star(g, w / 2, 80, 22); }
  return ctex(c);
}

// ============================================================
// THE RENDERER
// ============================================================
export function create(o) {
  const SIM = o.SIM, MODE = o.mode, REDUCED = !!o.reduced;
  const R = SIM.K.R;
  const canvas = o.canvas;
  // ask for the context first: a browser without WebGL2 gets the flat table, quietly
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no webgl2');
  const renderer = new WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACES; renderer.toneMappingExposure = 1.05;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 60, 9000);
  const DPR_CAP = 2;            // two device pixels at most: a phone's third costs more than a third of the frame

  // ---------- what the chrome and the ball reflect: a bright cabinet interior with softboxes ----------
  // Two of them: a darker room for the rails and posts, so chrome has dark in it
  // as well as light, and a brighter one for the ball, which must never read
  // as a dark hole (v12's lesson).
  function makeEnv(lo, mid, hi) {
    const s = new Scene();
    const sph = new SphereGeometry(100, 32, 16), pos = sph.attributes.position, col = [];
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / 100, c = y < 0 ? lo.clone().lerp(mid, ss(-1, 0, y)) : mid.clone().lerp(hi, ss(0, 0.8, y)); col.push(c.r, c.g, c.b); }
    sph.setAttribute('color', new Float32BufferAttribute(col, 3));
    s.add(new Mesh(sph, new MeshBasicMaterial({ side: BackSide, vertexColors: true })));
    const box = (w, h, p, hex, k) => { const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(hex).multiplyScalar(k), side: DoubleSide })); m.position.set(p[0], p[1], p[2]); m.lookAt(0, 0, 0); s.add(m); };
    box(70, 40, [-35, 70, -55], '#FFE9CC', 3.2);     // the key, up the table and to the left
    box(90, 30, [10, 92, 5], '#FFFFFF', 1.7);        // the ceiling
    box(16, 80, [85, 25, 10], '#BFD6FF', 1.4);       // a cool strip at the right
    box(80, 18, [0, 30, 88], '#FFD8B0', 1.0);        // behind the player
    box(18, 18, [-80, 20, 40], '#FF9A5A', 1.6);      // warm accents, so the chrome has colour in it
    box(14, 14, [60, 10, -80], '#7FB2FF', 1.6);
    const pm = new PMREMGenerator(renderer);
    const tex = pm.fromScene(s, 0.03).texture;
    pm.dispose();
    return tex;
  }
  scene.environment = makeEnv(new Color('#2C2826'), new Color('#45423F'), new Color('#6A707C'));
  const ballEnv = makeEnv(new Color('#5E5650'), new Color('#8C8780'), new Color('#C9CED8'));
  const key = new DirectionalLight(0xFFF1E0, 1.25); key.position.set(-LX * 1000, 1000, -LY * 1000); scene.add(key, key.target);
  scene.add(new HemisphereLight(0xE8EEFF, 0x1A2236, 0.55));

  // ---------- materials ----------
  const std = (p) => new MeshStandardMaterial(p);
  const M = {
    chrome: std({ color: 0xF2F4F7, metalness: 1, roughness: 0.14 }),
    satin: std({ color: 0x8C95A2, metalness: 0.9, roughness: 0.34 }),
    gun: std({ color: 0x2C313A, metalness: 0.65, roughness: 0.38 }),
    steel: std({ color: 0x6F7884, metalness: 0.85, roughness: 0.4 }),
    wire: std({ color: 0xB9C0CA, metalness: 1, roughness: 0.2, envMapIntensity: 0.55 }),            // wire-forms: steel rod, not white line
    rail: std({ color: 0xA9B0BA, metalness: 1, roughness: 0.3, envMapIntensity: 0.42 }),     // the frame's chrome: polished, but it must not bloom
    cab: std({ color: 0x15171C, roughness: 0.58, metalness: 0.4, envMapIntensity: 0.7 }),          // black powder coat
    rubber: std({ color: 0xF0ECE4, roughness: 0.5, metalness: 0 }),
    rubberRed: std({ color: 0xB0201A, roughness: 0.42, metalness: 0 }),
    white: std({ color: 0xF6F2EA, roughness: 0.22, metalness: 0 }),
    dark: std({ color: 0x10141C, roughness: 0.5 }),
    clearFloor: std({ color: 0x5E9BE0, emissive: 0x15365E, emissiveIntensity: 0.35, roughness: 0.1, metalness: 0, transparent: true, opacity: 0.46, depthWrite: false, side: DoubleSide }),
    clearWall: std({ color: 0x7FB0EC, emissive: 0x1E4C86, emissiveIntensity: 0.35, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.36, depthWrite: false, side: DoubleSide }),
    clearEdge: std({ color: 0xA8CCF4, emissive: 0x4F86C8, emissiveIntensity: 0.4, roughness: 0.1, transparent: true, opacity: 0.45, depthWrite: false }),
    tube: std({ color: 0xB8D4F4, emissive: 0x24466E, emissiveIntensity: 0.4, roughness: 0.05, transparent: true, opacity: 0.24, depthWrite: false, side: DoubleSide }),
    deckSide: std({ color: 0x26303E, metalness: 0.5, roughness: 0.4 }),
    slingTop: std({ color: 0xD8382A, roughness: 0.2, transparent: true, opacity: 0.88, emissive: 0xFFFFFF, emissiveIntensity: 0 }),
    slingBody: std({ color: 0x7A1C14, roughness: 0.3 }),
    ball: std({ color: 0xFFFFFF, metalness: 1, roughness: 0.05, envMap: ballEnv, envMapIntensity: 1.1 }),
    blob: new MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  const GLOW = glowTex(), JEWEL = jewelTex(), CHEV = chevronTex();
  const glowMat = (hex, op) => new MeshBasicMaterial({ map: GLOW, color: new Color(hex), transparent: true, opacity: op == null ? 1 : op, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const flat = (geo) => geo.rotateX(-Math.PI / 2);

  // static geometry, collected per material and merged at the end
  const BIN = { steel: [], chrome: [], wire: [], rail: [], satin: [], gun: [], cab: [], rubber: [], rubberRed: [], dark: [], deckSide: [], clearFloor: [], clearWall: [], clearEdge: [], tube: [], white: [] };
  const put = (mat, geo) => { BIN[mat].push(geo); return geo; };

  // ---------- heights of everything on a rail ----------
  const railH = {};
  const firstS = (r, f) => { for (let i = 0; i < r.n; i++) if (f(i)) return r.S[i]; return r.L; };
  {
    const T = SIM.TUBE, sA = firstS(T, (i) => T.Y[i] < 470), sB = firstS(T, (i) => T.Y[i] < 230), sC = firstS(T, (i) => T.Y[i] < 140 && T.X[i] < 540);
    railH.tube = (s) => (s < sB ? 40 * ss(sA, sB, s) : s < sC ? 40 : 40 + (14 - 40) * ss(sC, T.L, s));
    railH.tubeStart = sA;
  }
  railH.ramp = (s) => DECK_H * lin([[0, 0], [0.04, 0.13], [0.09, 0.40], [0.16, 0.62], [0.3, 0.86], [0.5, 0.97], [0.75, 1], [1, 1]], s / SIM.RAMP.L);
  railH.loop = (s) => (s < 106 ? lin([[0, 0], [36, 26], [70, 34], [106, 38]], s) : 38 + (82 - 38) * (s - 106) / (SIM.LOOP.L - 106));
  railH.dock = (s) => 82 + 14 * ss(0, SIM.DOCKR.L, s);
  railH.loopret = (s) => lin([[0, 82], [0.12, 82], [0.9, 30], [1, 14]], s / SIM.LOOPRET.L);
  {
    const C = SIM.CHUTE, sD = firstS(C, (i) => C.Y[i] > 884);
    railH.chute = (s) => (s < 14 ? DECK_H + (34 - DECK_H) * ss(0, 14, s) : s < sD ? 34 : 34 + (27 - 34) * ss(sD, C.L, s));
  }
  railH.throw = (s) => lin([[0, -6], [22, 34], [50, 34], [77, 16]], s);
  // each rail's heights at its own samples, smoothed so no profile has a kink
  const RH = SIM.RAILS.map((r) => smoothArr(Array.from({ length: r.n }, (_, i) => railH[r.name](r.S[i])), 3, 2));
  RH[SIM.TUBE.id] = Array.from({ length: SIM.TUBE.n }, (_, i) => railH.tube(SIM.TUBE.S[i]));   // the tube is exact: it must clear the cabinet corner
  function hOnRail(r, s) {
    const H = RH[r.id]; if (s <= 0) return H[0]; if (s >= r.L) return H[r.n - 1];
    let lo = 0, hi = r.n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.S[m] <= s) lo = m; else hi = m; }
    const u = (s - r.S[lo]) / ((r.S[hi] - r.S[lo]) || 1); return H[lo] + (H[hi] - H[lo]) * u;
  }
  const railPts = (r, step, s0, s1) => {   // [[x, y, h, s]] every `step` units from s0 to s1
    const out = [], a = s0 || 0, b = s1 == null ? r.L : s1;
    for (let s = a; s < b + step * 0.5; s += step) { const q = Math.min(s, b), p = SIM.railPos(r, q); out.push([p[0], p[1], hOnRail(r, q), q]); }
    return out;
  };
  const DOCK_TOP = RH[SIM.DOCKR.id][SIM.DOCKR.n - 1];

  // What the parts may stand on: a wall, a post, or ground off the playfield.
  const SOLID = [];
  for (const s of SIM.SEG) if (s[4] === 0) SOLID.push(s);
  const OUT = SIM.OUTER.concat([[560, 1112], [40, 1112]]);
  function standable(x, y) {
    if (!inPoly(OUT, x, y)) return 0;                    // the cabinet
    if (inPoly(SIM.DECK, x, y)) return DECK_H - 6;      // under the deck: it is walled off
    let best = 1e9; for (const s of SOLID) { const d = segDist(x, y, s[0], s[1], s[2], s[3]) - s[6]; if (d < best) best = d; }
    for (const p of SIM.DRAW.posts) best = Math.min(best, Math.hypot(x - p[0], y - p[1]) - p[2]);
    return best < 6 ? 0 : -1;
  }

  // ============================================================
  // THE PLAYFIELD: the painting, and the static shadows painted into it
  // ============================================================
  // The playfield is a clear-coated painting. Two kinds of light are added to it
  // in its own shader: the lamp light map (each lit lamp's colour spilling round
  // it, a 300 x 550 canvas redrawn only when a lamp changes), and up to nine
  // point flashes (the flashers and the bumpers when they fire).
  const PF = { lampTex: null, pts: new Float32Array(9 * 4), cols: new Float32Array(9 * 3), ins: null };
  const pfMat = new MeshPhysicalMaterial({ color: 0xA2A2A2, roughness: 0.5, metalness: 0, emissive: 0xFFFFFF, emissiveIntensity: 0.72,
    clearcoat: 0.75, clearcoatRoughness: 0.09, envMapIntensity: 0.38 });
  pfMat.onBeforeCompile = (sh) => {
    sh.uniforms.uLamp = { value: PF.lampTex }; sh.uniforms.uPt = { value: PF.pts }; sh.uniforms.uPtCol = { value: PF.cols };
    if (PF.ins) Object.assign(sh.uniforms, PF.ins.uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nuniform sampler2D uLamp;\nuniform vec4 uPt[9];\nuniform vec3 uPtCol[9];' + (PF.ins ? PF.ins.decl : ''))
      .replace('#include <map_fragment>', '#include <map_fragment>' + (PF.ins ? PF.ins.diffuse : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>' + (PF.ins ? PF.ins.emissive : '') + `
        vec3 lampL = texture2D(uLamp, vMapUv).rgb;
        totalEmissiveRadiance += lampL * (0.22 + 1.1 * diffuseColor.rgb);
        for (int i = 0; i < 9; i++) {
          float d = length(vWPos.xz - uPt[i].xy) / uPt[i].z;
          totalEmissiveRadiance += uPtCol[i] * uPt[i].w * (0.25 + 1.2 * diffuseColor.rgb) / (1.0 + 9.0 * d * d) * (1.0 - smoothstep(0.7, 1.0, d));
        }`);
  };
  const deckMat = new MeshPhysicalMaterial({ color: 0x9A9A9A, roughness: 0.45, metalness: 0, emissive: 0xFFFFFF, emissiveIntensity: 0.78, clearcoat: 0.8, clearcoatRoughness: 0.08, envMapIntensity: 0.45 });
  { const pf = new Mesh(flat(new PlaneGeometry(600, 1100)), pfMat); pf.renderOrder = -2; pf.userData.wall = true; scene.add(pf); }
  const shadowJobs = [];      // (g, k) => draws one soft shadow into the shadow layer
  const castShadow = (fn, h, alpha, blur) => shadowJobs.push({ fn, h, alpha, blur });

  // ============================================================
  // THE CABINET: wood, with a chrome cap along the playfield's edge
  // ============================================================
  {
    const g = new GB();
    // the wall itself, standing just outside the line the ball touches
    sweepFaces(g, SIM.OUTER, () => [[3.5, WALL_H], [3.5, 0], [-0.5, 0], [-0.5, WALL_H]]);
    const boxes = [[-16, -16, 36.5, APRON_Y1 + 10], [600, -16, 626, APRON_Y1 + 10], [-16, -16, 626, 26]];
    for (const [x0, y0, x1, y1] of boxes) prism(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], 0, WALL_H - 0.5);
    // the corners outside the top arcs, and the plug at the top of the plunger lane
    const O = SIM.OUTER;
    prism(g, [[36.5, 150]].concat(O.slice(1, 14), [[160, 26], [36.5, 26]]), 0, WALL_H - 0.5, { sides: false });
    prism(g, [[440, 26]].concat(O.slice(14, 27), [[560, 172], [600, 172], [600, 26]]), 0, WALL_H - 0.5, { sides: false });
    prism(g, [[560, 160], [600, 160], [600, 172], [560, 172]], 0, WALL_H - 0.5);
    const geo = g.geo();
    // grain follows the long way of each piece: planar uv from the world position
    const P = geo.attributes.position, N = geo.attributes.normal, UV = geo.attributes.uv;
    for (let i = 0; i < P.count; i++) { const ax = Math.abs(N.getX(i)), ay = Math.abs(N.getY(i)); const u = ay > 0.5 ? P.getZ(i) / 260 : ax > 0.5 ? P.getZ(i) / 260 : P.getX(i) / 260, v = ay > 0.5 ? P.getX(i) / 90 : P.getY(i) / 90; UV.setXY(i, u, v); }
    put('cab', geo);
    const cg = new GB(); tube3(cg, SIM.OUTER.map((p) => [p[0], p[1], WALL_H + 1.2]), 2.6, 10); put('chrome', cg.geo());
    castShadow((c) => { c.lineWidth = 9; c.lineJoin = 'round'; c.beginPath(); SIM.OUTER.forEach((p, i) => (i ? c.lineTo(p[0] + 2, p[1]) : c.moveTo(p[0] + 2, p[1]))); c.stroke(); }, WALL_H, 0.55);
  }

  // ============================================================
  // THE FRAME: chrome side rails and lockdown bar, the apron, the backboard
  // ============================================================
  const ART = (name) => { const im = new Image(); try { im.fetchPriority = 'low'; } catch (_) {} im.decoding = 'async'; im.src = new URL('./art/' + name, import.meta.url).href; return im; };
  const whenLoaded = (im, fn) => { if (im.complete && im.naturalWidth) fn(); else im.addEventListener('load', fn, { once: true }); };
  {
    // chrome rails along both long edges, and the lockdown bar across the front
    const cg = new GB();
    for (const x of [-6.5, 616.5]) tube3(cg, [[x, -16, WALL_H + 2], [x, APRON_Y1 + 6, WALL_H + 2]], 5, 14, { caps: true });
    tube3(cg, [[-16, APRON_Y1 + 4, 24], [626, APRON_Y1 + 4, 24]], 8, 16, { caps: true });
    put('rail', cg.geo());
    put('cab', placed(new BoxGeometry(642, 22, 16), 300, APRON_Y1 + 4, 11));                    // the cabinet's front, under the bar
    // the drain: a dark trough under the apron's edge, where a lost ball goes
    const trough = new Mesh(flat(new PlaneGeometry(530, 40)), M.dark); trough.position.set(WX(300), -14, WZ(1118)); scene.add(trough);
    // the plunger's housing on the apron's right
    put('gun', placed(new BoxGeometry(36, 20, APRON_Y1 - 1098), 580, (1098 + APRON_Y1) / 2, 10));
    put('chrome', placed(new BoxGeometry(6, 1.5, APRON_Y1 - 1110), 580, (1110 + APRON_Y1) / 2, 20.6));
  }
  // The apron: a navy gunmetal plate from the flippers to the lockdown bar, its
  // drain cut between the flippers, two instruction cards and the patrol's wings.
  const APX0 = 36.5, APX1 = 562, APW = APX1 - APX0, APH = APRON_Y1 - 1104;
  const apronCanvas = cv(2048, Math.round(2048 * APH / APW)), apronTex = ctex(apronCanvas);
  const insignia = ART('insignia-L1.png');
  function paintApron() {
    const c = apronCanvas, g = c.getContext('2d'), k = c.width / APW, FONT = 'ClimbInter, Inter, sans-serif';
    g.setTransform(1, 0, 0, 1, 0, 0);
    const bg = g.createLinearGradient(0, 0, 0, c.height); bg.addColorStop(0, '#222B3D'); bg.addColorStop(0.12, '#182032'); bg.addColorStop(1, '#0D121C');
    g.fillStyle = bg; g.fillRect(0, 0, c.width, c.height);
    for (let y = 0; y < c.height; y += 3) { g.fillStyle = 'rgba(255,255,255,' + (0.012 + 0.012 * Math.sin(y * 1.7)) + ')'; g.fillRect(0, y, c.width, 1); }
    const lip = g.createLinearGradient(0, 0, 0, 10 * k); lip.addColorStop(0, 'rgba(150,170,205,0.45)'); lip.addColorStop(1, 'rgba(150,170,205,0)'); g.fillStyle = lip; g.fillRect(0, 0, c.width, 10 * k);
    g.setTransform(k, 0, 0, k, -APX0 * k, -1104 * k);
    const fit = (t, cap, maxW) => { let s2 = cap; g.font = '800 ' + (s2 / 0.727) + 'px ' + FONT; while (s2 > 5.5 && g.measureText(t).width + t.length * s2 * 0.1 > maxW) { s2 -= 0.2; g.font = '800 ' + (s2 / 0.727) + 'px ' + FONT; } return s2; };
    const say = (t, x, y, cap, col) => { g.font = '800 ' + (cap / 0.727) + 'px ' + FONT; g.fillStyle = col; g.textBaseline = 'alphabetic'; let w = 0; for (const ch of t) w += g.measureText(ch).width + cap * 0.1; let cx = x - w / 2; for (const ch of t) { g.fillText(ch, cx, y); cx += g.measureText(ch).width + cap * 0.1; } };
    const CARDS = [
      { x0: 44, title: 'MISSIONS', lines: ['FLAGS PICK A MISSION', 'THE RAMP ACCEPTS IT', 'NO FUEL CANCELS IT'] },
      { x0: 382, title: 'CLIMB', lines: ['EACH MISSION CLIMBS', 'TWELVE LIGHT THE DOCK', 'SHOOT THE LOOP TO DOCK'] },
    ];
    for (const cd of CARDS) {
      const x0 = cd.x0, y0 = 1146, w = 176, h = 128, cx = x0 + w / 2;
      g.save(); g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 4 * k; g.shadowOffsetY = 1.5 * k; g.fillStyle = '#F3EBDC'; g.beginPath(); g.roundRect(x0, y0, w, h, 6); g.fill(); g.restore();
      g.fillStyle = '#1A2438'; g.beginPath(); g.roundRect(x0 + 6, y0 + 6, w - 12, 24, 4); g.fill();
      say(cd.title, cx, y0 + 6 + 12 + 5.5, fit(cd.title, 11, w - 30), '#F3EBDC');
      const cap = Math.min(...cd.lines.map((t) => fit(t, 8.4, w - 18)));
      cd.lines.forEach((t, i) => say(t, cx, y0 + 52 + i * 25, cap, '#1A2438'));
    }
    if (insignia.complete && insignia.naturalWidth) { const w = 158, h = w * insignia.naturalHeight / insignia.naturalWidth; g.drawImage(insignia, 300 - w / 2, 1176 - h / 2, w, h); }
    apronTex.needsUpdate = true;
  }
  paintApron(); whenLoaded(insignia, paintApron);
  {
    const ap = [[APX0, 1104], [263, 1104], [270, 1126], [330, 1126], [337, 1104], [APX1, 1104], [APX1, APRON_Y1], [APX0, APRON_Y1]];
    const top = new GB(), side = new GB(); prism(top, ap, 0, 7, { uvBox: [APX0, 1104, APW, APH], sideGB: side });
    apronTex.anisotropy = maxAniso;
    scene.add(new Mesh(top.geo(), new MeshPhysicalMaterial({ map: apronTex, emissiveMap: apronTex, emissive: 0xFFFFFF, emissiveIntensity: 0.45, color: 0xB0B0B0, roughness: 0.42, metalness: 0.25, clearcoat: 0.6, clearcoatRoughness: 0.15 })));
    put('gun', side.geo());
  }
  // The backboard: the climb's panorama (pad, sky, station, moon) on a panel at
  // the table's far edge, printed art behind glass.
  const BB = { x0: -16, x1: 626, y: -14, h0: 16 }; BB.h1 = BB.h0 + (BB.x1 - BB.x0) / 5;
  {
    const bbCanvas = cv(1920, 384), bbTex = ctex(bbCanvas), g = bbCanvas.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 384); gr.addColorStop(0, '#0B1026'); gr.addColorStop(1, '#1C1446'); g.fillStyle = gr; g.fillRect(0, 0, 1920, 384);
    const im = ART('backboard-L1.jpg');
    whenLoaded(im, () => { g.drawImage(im, 0, (im.naturalHeight - 384 * im.naturalWidth / 1920) / 2, im.naturalWidth, 384 * im.naturalWidth / 1920, 0, 0, 1920, 384); bbTex.needsUpdate = true; });
    bbTex.anisotropy = maxAniso;
    const w = BB.x1 - BB.x0, h = BB.h1 - BB.h0;
    const panel = new Mesh(new PlaneGeometry(w, h), new MeshPhysicalMaterial({ map: bbTex, emissiveMap: bbTex, emissive: 0xFFFFFF, emissiveIntensity: 0.62, color: 0x8A8A8A, roughness: 0.5, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 0.5 }));
    panel.position.set(WX((BB.x0 + BB.x1) / 2), (BB.h0 + BB.h1) / 2, WZ(BB.y)); scene.add(panel);
    // its frame: powder coat round the glass, chrome along the top
    put('cab', placed(new BoxGeometry(w + 16, h + 14, 10), 300, BB.y - 6, (BB.h0 + BB.h1) / 2));
    const tg = new GB(); tube3(tg, [[BB.x0 - 8, BB.y - 2, BB.h1 + 7], [BB.x1 + 8, BB.y - 2, BB.h1 + 7]], 3.2, 10, { caps: true }); put('rail', tg.geo());
  }

  // ============================================================
  // INNER GUIDES: metal bands on chrome posts, a cap along the top
  // ============================================================
  function guide(pts, w, base, h, closed) {
    const hw = Math.max(1.6, w / 2), b = base || 0, top = b + (h || GUIDE_H);
    const sg = new GB(); sweepFaces(sg, pts, () => boxProf(hw, b + 3, top), { closed }); put('satin', sg.geo());
    // posts at the ends and along the way
    let acc = 0, last = -1e9; const stud = (x, y) => { put('satin', placed(new CylinderGeometry(hw + 1.2, hw + 1.2, top - b + 1, 10), x, y, b + (top - b + 1) / 2)); };
    for (let i = 0; i < pts.length; i++) {
      if (i) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (i === 0 || i === pts.length - 1 || acc - last > 150) { if (!(closed && i === pts.length - 1)) stud(pts[i][0], pts[i][1]); last = acc; }
    }
    if (!base) castShadow((c) => { c.lineWidth = w + 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); if (closed) c.closePath(); c.stroke(); }, top, 0.45);
  }
  SIM.DRAW.walls.forEach((wl, i) => {
    if (i === 0) return;                                             // the cabinet
    const deckLevel = wl.pts.every((p) => inPoly(SIM.DECK, p[0] + 0.01, p[1] + 0.01)) && wl.pts !== SIM.DECK;
    if (wl.pts === SIM.DECK) { guide(SIM.DECK, wl.w, 0, GUIDE_H, true); return; }
    guide(wl.pts, wl.w, deckLevel ? DECK_H : 0, deckLevel ? 16 : GUIDE_H);
  });
  // the loop's entrance rails (walls in the physics the grey box never drew)
  for (const gp of SIM.LOOP.gate) guide([gp, [gp[0] + SIM.LOOP.t0[0] * SIM.LOOP.side, gp[1] + SIM.LOOP.t0[1] * SIM.LOOP.side]], 4, 0, GUIDE_H);

  // ---------- star posts: a fluted chrome post, a red rubber ring, a nut on top ----------
  const starPoly = (x, y, ro, ri) => Array.from({ length: 10 }, (_, i) => { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? ri : ro; return [x + Math.cos(a) * rr, y + Math.sin(a) * rr]; });
  for (const [x, y, r] of SIM.DRAW.posts) {
    { const g = new GB(); prism(g, starPoly(x, y, 3.4, 2.2), 0, 32, { smooth: false }); put('chrome', g.geo()); }
    put('rubberRed', placed(flat(new TorusGeometry(Math.max(1.5, r - 1.5), 1.8, 8, 22)), x, y, 12));
    put('chrome', placed(new CylinderGeometry(3.6, 3.6, 2.4, 6), x, y, 33.2));
    put('chrome', placed(new SphereGeometry(2.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), x, y, 34.4));
    castShadow((c) => { c.beginPath(); c.arc(x, y, r + 1, 0, Math.PI * 2); c.fill(); }, 28, 0.45);
  }

  // ---------- slingshots: a plastic triangle in a white rubber band ----------
  const slingFaces = [];
  SIM.SLINGS.forEach((tri) => {
    const inner = grow(tri, -6);
    const g = new GB(); prism(g, inner, 0, 20, {}); put('dark', g.geo());
    const top = new GB(); prism(top, grow(tri, -2.5), 20, 24, { uvBox: [0, 0, 600, 1100] });
    const tm = new Mesh(top.geo(), M.slingTop.clone()); scene.add(tm); slingFaces.push(tm);
    const band = grow(resampleClosed(tri, 6), 3.2);
    const bg = new GB(); tube3(bg, band.concat([band[0]]).map((p) => [p[0], p[1], 12]), 2.6, 8); put('rubber', bg.geo());
    for (const p of tri) { put('chrome', placed(new CylinderGeometry(2.6, 2.6, 30, 12), p[0], p[1], 15)); put('chrome', placed(new CylinderGeometry(3.4, 3.4, 2.2, 6), p[0], p[1], 31)); }
    castShadow((c) => { c.beginPath(); tri.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); c.lineWidth = 7; c.stroke(); }, 26, 0.5);
  });

  // ============================================================
  // THE UPPER DECK: a raised platform on posts with its own painted surface
  // ============================================================
  const DECKP = SIM.DECK.slice(0, -1);
  const DBOX = [60, 44, 198, 198];
  const deckTexCanvas = cv(512, 512);
  const deckTex = ctex(deckTexCanvas); deckTex.anisotropy = maxAniso;
  deckMat.map = deckTex; deckMat.emissiveMap = deckTex;
  {
    const top = new GB(), side = new GB();
    prism(top, DECKP, DECK_H - 6, DECK_H, { uvBox: DBOX, sideGB: side, bottom: false });
    scene.add(new Mesh(top.geo(), deckMat));
    put('cab', side.geo());
    const under = new GB(); prism(under, DECKP, DECK_H - 6, DECK_H - 6, { bottom: true, top: false, sides: false }); put('cab', under.geo());
    // a light band round the slab's top edge, and a bright chrome rim along the front, the edge the player faces
    { const bg = new GB(); tube3(bg, DECKP.concat([DECKP[0]]).map((q) => [q[0], q[1], DECK_H - 0.8]), 1.3, 6); put('satin', bg.geo());
      const fi = DECKP.findIndex((q) => q[0] === 246 && q[1] === 214), front = [DECKP[fi], DECKP[(fi + 1) % DECKP.length]];
      const cg = new GB(); tube3(cg, front.map((q) => [q[0], q[1] + 1.5, DECK_H - 2.5]), 2.6, 12, { caps: true }); put('chrome', cg.geo()); }
    // posts from the guide below to the slab
    for (const p of DECKP) { put('chrome', placed(new CylinderGeometry(3.2, 3.2, DECK_H - 6 - GUIDE_H, 12), p[0], p[1], GUIDE_H + (DECK_H - 6 - GUIDE_H) / 2)); }
    // the rim round the deck, open where the ramp comes in (a gate hangs there)
    const ring = resampleClosed(DECKP, 4);
    const R0 = SIM.RAMP; let cross = null;
    for (let i = 1; i < R0.n; i++) if (inPoly(SIM.DECK, R0.X[i], R0.Y[i]) && !inPoly(SIM.DECK, R0.X[i - 1], R0.Y[i - 1])) { cross = [R0.X[i], R0.Y[i]]; break; }
    let start = 0; if (cross) { let bd = 1e9; ring.forEach((p, i) => { const d = Math.hypot(p[0] - cross[0], p[1] - cross[1]); if (d < bd) { bd = d; start = i; } }); }
    const rim = []; for (let k = 0; k < ring.length; k++) { const p = ring[(start + k) % ring.length]; if (!cross || Math.hypot(p[0] - cross[0], p[1] - cross[1]) > 30) rim.push(p); }
    guide(rim, 4, DECK_H, 12);
    if (cross) {   // the one-way gate across the ramp's way in: a chrome wire and a thin flap
      const a = rim[rim.length - 1], b = rim[0];
      const cg = new GB(); tube3(cg, [[a[0], a[1], DECK_H + 13], [b[0], b[1], DECK_H + 13]], 1.6, 8); put('chrome', cg.geo());
      const fg = new GB(); sweepFaces(fg, [a, b], () => boxProf(0.8, DECK_H + 2, DECK_H + 12)); put('satin', fg.geo());
    }
    castShadow((c) => { c.beginPath(); DECKP.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); }, DECK_H, 0.22, 18);
  }

  // ============================================================
  // RAISED RAILS
  // ============================================================
  // supports: chrome rods down to whatever is solid underneath
  function supports(pts, every, rodTo) {
    let last = -1e9;
    for (const [x, y, h, s] of pts) {
      if (h < 18 || s - last < every) continue;
      const base = standable(x, y); if (base < 0) continue;
      const top = rodTo(h); if (top - base < 6) continue;
      put('chrome', placed(new CylinderGeometry(2.2, 2.2, top - base, 10), x, y, base + (top - base) / 2));
      put('chrome', placed(new CylinderGeometry(4.2, 4.2, 1.6, 12), x, y, base + 0.8));
      last = s;
    }
  }
  // A wire-form: two chrome rails the ball rides between, on U-shaped hoops.
  function wireform(r, s0, s1, hoopEvery, rod) {
    const pts = railPts(r, 5, s0, s1), plan = pts.map((p) => [p[0], p[1]]), L = laterals(plan, false);
    for (const side of [1, -1]) {
      const rail = pts.map((p, i) => [p[0] + L[i][2] * 11 * side, p[1] + L[i][3] * 11 * side, p[2] + 7]);
      const g = new GB(); tube3(g, rail, rod || 2.2, 8, { caps: true }); put('wire', g.geo());
    }
    let acc = -1e9;
    const hoop = new TorusGeometry(13.5, 1.1, 6, 14, Math.PI);
    for (let i = 0; i < pts.length; i++) {
      const s = pts[i][3]; if (s - acc < (hoopEvery || 34) * 1.5) continue; acc = s;
      // the hoop hangs under the ball: x across the path, y down, z back along it (a right-handed frame)
      const N = new Vector3(L[i][2], 0, L[i][3]).normalize(), back = new Vector3(L[i][3], 0, -L[i][2]).normalize();
      const m = new Matrix4().makeBasis(N, new Vector3(0, -1, 0), back).setPosition(WX(pts[i][0]), pts[i][2] + R, WZ(pts[i][1]));
      put('wire', hoop.clone().applyMatrix4(m));
    }
    supports(pts, 70, (h) => h + 2);
    for (let i = 1; i < pts.length; i += 1) {
      const a = pts[i - 1], b = pts[i], h = (a[2] + b[2]) / 2;
      shadowSeg.push([a[0], a[1], b[0], b[1], h + 8, 24, 0.26]);
    }
    return pts;
  }
  const shadowSeg = [];   // [x0, y0, x1, y1, h, width, alpha]: strips of raised parts
  // --- the launch ramp: a clear plastic bridge up to the deck ---
  {
    const r = SIM.RAMP;
    let sEnd = r.L; for (let i = 1; i < r.n; i++) if (inPoly(SIM.DECK, r.X[i], r.Y[i])) { sEnd = r.S[i] + 6; break; }
    const pts = railPts(r, 4, 0, sEnd), plan = pts.map((p) => [p[0], p[1]]);
    const hw = (s) => 27 + 5 * (1 - ss(0, 70, s)), H = (i) => pts[i][2], S = (i) => pts[i][3];
    const SKIRT = r.side;                                       // the gate's side rails are physical: the walls reach the floor there
    const flapEnd = pts.findIndex((p) => p[3] > 22);
    const sub = (a, b) => plan.slice(a, b);
    // floor: a steel flap at the mouth, then clear plastic
    const fl = new GB(); sweepFaces(fl, sub(0, flapEnd + 1), (i) => boxProf(hw(S(i)), H(i) - 1.5, H(i) + 0.4)); put('steel', fl.geo());
    const fc = new GB(); sweepFaces(fc, sub(flapEnd, pts.length), (i) => boxProf(hw(S(i + flapEnd)) - 0.5, H(i + flapEnd) - 3, H(i + flapEnd))); put('clearFloor', fc.geo());
    // side walls with thickness, and a lit edge along each top
    for (const sd of [1, -1]) {
      const wg = new GB();
      sweepFaces(wg, plan, (i) => { const c = sd * (hw(S(i)) + 1.6), b = S(i) < SKIRT ? 0 : H(i) - 3; return boxProf(1.6, b, H(i) + 22, c); });
      put('clearWall', wg.geo());
      const L = laterals(plan, false), eg = new GB();
      tube3(eg, pts.map((p, i) => [p[0] + L[i][2] * sd * (hw(p[3]) + 1.6), p[1] + L[i][3] * sd * (hw(p[3]) + 1.6), p[2] + 22.6]), 1.7, 6, { caps: true });
      put('clearEdge', eg.geo());
      // the floor's own edge: a satin steel channel the clear sheet sits in, so the bridge has a deck you can see
      const fe = new GB();
      tube3(fe, pts.map((p, i) => [p[0] + L[i][2] * sd * (hw(p[3]) + 0.8), p[1] + L[i][3] * sd * (hw(p[3]) + 0.8), Math.max(1.6, p[2] - 1.6)]), 2.1, 6, { caps: true });
      put('satin', fe.geo());
    }
    // brackets and posts down to the walls it crosses, the fuel line's among them
    const Lr = laterals(plan, false); let last = -1e9;
    for (let i = 0; i < pts.length; i++) {
      const [x, y, h, s] = pts[i]; if (h < 24 || s - last < 46) continue;
      if (SIM.FUEL_C.some((q) => Math.hypot(q[0] - x, q[1] - y) < 40)) continue;
      const w0 = hw(s) + 4;
      const ends = [[x + Lr[i][2] * w0, y + Lr[i][3] * w0], [x - Lr[i][2] * w0, y - Lr[i][3] * w0]];
      const bases = ends.map((e) => standable(e[0], e[1]));
      if (bases.some((b) => b < 0)) continue;
      const bg = new GB(); tube3(bg, [[ends[0][0], ends[0][1], h - 4], [ends[1][0], ends[1][1], h - 4]], 2, 8, { caps: true }); put('chrome', bg.geo());
      ends.forEach((e, k) => { const b = bases[k], top = h - 4; put('chrome', placed(new CylinderGeometry(2.4, 2.4, top - b, 10), e[0], e[1], b + (top - b) / 2)); put('chrome', placed(new CylinderGeometry(4.4, 4.4, 1.6, 12), e[0], e[1], b + 0.8)); });
      last = s;
    }
    // chevrons printed on the floor, pointing up the ramp
    const chevMat = new MeshBasicMaterial({ map: CHEV, color: 0xFFF1D6, transparent: true, opacity: 0.7, depthWrite: false, alphaTest: 0.05 });
    // the ramp carries its name: LAUNCH, on a red plate across its floor just past the flap, facing the player
    {
      const c = cv(512, 192), g = c.getContext('2d');
      const bgr = g.createLinearGradient(0, 0, 0, 192); bgr.addColorStop(0, '#D83A28'); bgr.addColorStop(1, '#A1251A'); g.fillStyle = bgr; g.beginPath(); g.roundRect(4, 4, 504, 184, 22); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.16)'; g.beginPath(); g.roundRect(14, 12, 484, 18, 9); g.fill();
      g.fillStyle = '#FFF3DC'; g.font = '800 104px ClimbInter, Inter, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left';
      const word = 'LAUNCH', tr = 10; let w = 0; for (const ch of word) w += g.measureText(ch).width + tr; let x = 256 - (w - tr) / 2;
      for (const ch of word) { g.fillText(ch, x, 104); x += g.measureText(ch).width + tr; }
      const tex = ctex(c); tex.anisotropy = maxAniso;
      const Ls = laterals(plan, false), sg = new GB(), s0 = 27, s1 = 50; let prev = -1;
      for (let i = 0; i < pts.length; i++) {
        const [px, py, h, sv] = pts[i]; if (sv < s0 - 2 || sv > s1 + 2) continue;
        const v = clamp((sv - s0) / (s1 - s0), 0, 1), half = hw(sv) - 3;
        const a2 = sg.v(WX(px + Ls[i][2] * half), h + 0.7, WZ(py + Ls[i][3] * half), 0, 1, 0, 0, v);
        const b2 = sg.v(WX(px - Ls[i][2] * half), h + 0.7, WZ(py - Ls[i][3] * half), 0, 1, 0, 1, v);
        if (prev >= 0) sg.quad(prev, prev + 1, b2, a2);
        prev = a2;
      }
      const m = new Mesh(sg.geo(), std({ map: tex, emissiveMap: tex, emissive: 0xFFFFFF, emissiveIntensity: 0.4, roughness: 0.25, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      m.renderOrder = 4; scene.add(m);
    }
    for (const u of [0.3, 0.45, 0.6]) {
      const s = r.L * u, p = SIM.railPos(r, s), q = SIM.railPos(r, s + 4), h = hOnRail(r, s);
      const m = new Mesh(flat(new PlaneGeometry(30, 30)), chevMat); m.position.set(WX(p[0]), h + 0.5, WZ(p[1]));
      m.rotation.y = -Math.atan2(q[1] - p[1], q[0] - p[0]); m.rotation.order = 'YXZ';
      const tilt = Math.atan2(hOnRail(r, s + 4) - h, Math.hypot(q[0] - p[0], q[1] - p[1])); m.rotateZ(tilt); scene.add(m);
    }
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + 10, 2 * hw(b[3]) + 6, 0.32]); }
  }
  // --- the loop: a steel lifter at its mouth, then a wire coil to the top ---
  {
    const r = SIM.LOOP, pts = railPts(r, 4, 0, 30), plan = pts.map((p) => [p[0], p[1]]);
    const g = new GB(); sweepFaces(g, plan, (i) => boxProf(15, pts[i][2] - 1.5, pts[i][2] + 0.4)); put('steel', g.geo());
    wireform(r, 24, r.L, 40);
  }
  wireform(SIM.DOCKR, 0, SIM.DOCKR.L, 64, 2.7);
  wireform(SIM.LOOPRET, 34, SIM.LOOPRET.L, 64, 2.7);      // its first stretch runs on the dock ramp's own rails
  wireform(SIM.CHUTE, 18, SIM.CHUTE.L, 40);
  wireform(SIM.THROW, 10, SIM.THROW.L, 26);
  // --- the launch tube: a clear tube up over the cabinet's top corner ---
  {
    const r = SIM.TUBE, s0 = Math.max(0, railH.tubeStart - 40), pts = railPts(r, 6, s0, r.L - 4);
    const g = new GB(); tube3(g, pts.map((p) => [p[0], p[1], p[2] + R]), 19, 18); put('tube', g.geo());
    let acc = -1e9; for (const p of pts) { if (p[3] - acc < 120) continue; acc = p[3]; const q = SIM.railPos(r, p[3] + 3); const ring = new TorusGeometry(19.6, 1.3, 6, 24); const ang = Math.atan2(q[1] - p[1], q[0] - p[0]); const m = new Matrix4().makeRotationY(-ang + Math.PI / 2).setPosition(WX(p[0]), p[2] + R, WZ(p[1])); put('chrome', ring.applyMatrix4(m)); }
    supports(pts, 90, (h) => h + R - 19);
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (b[2] > 2) shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2 + R, 34, 0.2]); }
  }
  // --- the dock: a chrome cradle at the top of the dock ramp, on an arm from the cabinet corner ---
  // ============================================================
  // PLASTICS: the patrol, printed on die-cut clear plastic, on chrome stand-offs
  // ============================================================
  // Every stand-off stands on a post or a wall the physics already has, and
  // every plastic is above the ball: it passes underneath, and the ghost shows
  // it there. A warm bulb under each lights the plastic and pools on the paint.
  const PLASTICS = ART('plastics-L1.jpg');
  const plasticPools = [], plasticMats = [];
  function plastic(poly, cell, h, anchors, base, flipX) {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const [x, y] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const bw = x1 - x0, bh = y1 - y0, c = cv(512, Math.max(64, Math.round(512 * bh / bw))), g = c.getContext('2d'), tex = ctex(c);
    g.fillStyle = '#0B1230'; g.fillRect(0, 0, c.width, c.height);
    const draw = () => { const s2 = Math.max(c.width / 512, c.height / 512); g.save(); if (flipX) { g.translate(c.width, 0); g.scale(-1, 1); } g.drawImage(PLASTICS, cell[0] * 512, cell[1] * 512, 512, 512, (c.width - 512 * s2) / 2, (c.height - 512 * s2) / 2, 512 * s2, 512 * s2); g.restore();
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
  }
  {
    const pilot = [[82, 906], [104, 888], [134, 878], [156, 890], [188, 944], [198, 972], [184, 990], [158, 984], [134, 962], [100, 942], [82, 926]];
    plastic(pilot, [0, 0], 36, [[140, 878], [140, 946], [184, 966], [88, 906]], 0);
    plastic(pilot.map(([x, y]) => [600 - x, y]).reverse(), [1, 0], 36, [[460, 878], [460, 946], [416, 966], [512, 906]], 0);
    plastic([[270, 50], [410, 50], [414, 62], [406, 84], [278, 88], [268, 70]], [1, 1], 44, [[280, 80], [320, 70], [360, 70], [400, 70]], GUIDE_H);
    plastic([[96, 40], [234, 40], [238, 52], [230, 66], [100, 66], [94, 54]], [0, 1], DECK_H + 32, [[132, 56], [172, 56], [212, 56]], DECK_H + 16);
  }
  // a radar dish on the cabinet's top rail, turning slowly; nothing stands behind it but the backboard
  const radar = new Group();
  {
    const [x, y] = [478, 6]; radar.position.set(WX(x), WALL_H - 0.5, WZ(y)); scene.add(radar);
    radar.add(new Mesh(new CylinderGeometry(4, 6, 10, 16).translate(0, 5, 0), M.gun));
    const head = new Group(); head.position.y = 12; radar.add(head);
    const dish = new Mesh(new SphereGeometry(11, 24, 10, 0, Math.PI * 2, 0, Math.PI / 2.8), new MeshStandardMaterial({ color: 0xE8ECF2, metalness: 0.6, roughness: 0.3, side: DoubleSide }));
    dish.rotation.x = Math.PI / 2 + 0.5; dish.position.z = 2; head.add(dish);
    const feed = new Mesh(new CylinderGeometry(0.8, 0.8, 12, 6), M.chrome); feed.rotation.x = 0.5 - Math.PI / 2; feed.position.set(0, 2, 7); head.add(feed);
    const tipL = new Mesh(new SphereGeometry(1.6, 10, 8), new MeshBasicMaterial({ color: new Color('#FF5A3C').multiplyScalar(2.2) })); tipL.position.set(0, 5.5, 12.5); head.add(tipL);
  }

  const dockGroup = new Group();
  {
    const [x, y] = SIM.DOCK_P;
    put('chrome', placed(flat(new TorusGeometry(16, 3, 10, 32)), x, y, DOCK_TOP + 5));
    const plate = new Mesh(flat(new RingGeometry(19, 29, 40)), std({ color: 0x1A2232, roughness: 0.1, transparent: true, opacity: 0.55, depthWrite: false })); plate.position.set(WX(x), DOCK_TOP + 2, WZ(y)); scene.add(plate);
    const ag = new GB(); tube3(ag, [[575, 40, WALL_H], [560, 60, DOCK_TOP - 10], [x + 22, y - 16, DOCK_TOP + 1]], 2.6, 8, { caps: true }); put('chrome', ag.geo());
    shadowSeg.push([x - 8, y, x + 8, y, DOCK_TOP, 60, 0.3]);
    scene.add(dockGroup);
  }

  // ============================================================
  // HOLES
  // ============================================================
  const decal = (tex, x, y, r, h, op) => { const m = new Mesh(flat(new CircleGeometry(r, 40)), new MeshBasicMaterial({ map: tex, transparent: true, opacity: op || 1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(WX(x), (h || 0) + 0.25, WZ(y)); scene.add(m); return m; };
  decal(swirlTex(), SIM.WORM[0], SIM.WORM[1], 22);
  const wormRing = new Mesh(flat(new RingGeometry(19, 23, 48)), new MeshBasicMaterial({ color: new Color('#E0574A').multiplyScalar(1.1), toneMapped: false })); wormRing.position.set(WX(SIM.WORM[0]), 0.4, WZ(SIM.WORM[1])); scene.add(wormRing);
  { const gm = new Mesh(flat(new PlaneGeometry(64, 64)), glowMat('#E0574A', 0.45)); gm.position.set(WX(SIM.WORM[0]), 0.5, WZ(SIM.WORM[1])); scene.add(gm); }
  const HOLE = holeTex();
  decal(HOLE, SIM.WORM_EXIT[0], SIM.WORM_EXIT[1], 14); put('chrome', placed(flat(new TorusGeometry(14, 1.8, 8, 32)), SIM.WORM_EXIT[0], SIM.WORM_EXIT[1], 0.8));
  decal(HOLE, SIM.STATION[0], SIM.STATION[1], 19); put('chrome', placed(flat(new TorusGeometry(19.5, 2, 8, 36)), SIM.STATION[0], SIM.STATION[1], 0.9));
  decal(HOLE, SIM.DECK_HOLE[0], SIM.DECK_HOLE[1], 17, DECK_H); put('chrome', placed(flat(new TorusGeometry(17, 1.8, 8, 32)), SIM.DECK_HOLE[0], SIM.DECK_HOLE[1], DECK_H + 0.8));
  // the fifth satellite lamp is the station's own ring
  // the satellite itself, on the roof over the station
  {
    const sx = 538, sy = 244, h = GUIDE_H + 16;
    put('chrome', placed(new CylinderGeometry(1.8, 1.8, 16, 8), sx, sy, GUIDE_H + 8));
    put('white', placed(new CylinderGeometry(6, 6, 12, 16), sx, sy, h));
    const pan = std({ color: 0x2A4C8A, metalness: 0.6, roughness: 0.25, emissive: 0x0C1E44 });
    for (const d of [-1, 1]) { const m = new Mesh(new BoxGeometry(18, 1, 9), pan); m.position.set(WX(sx + d * 16), h, WZ(sy)); scene.add(m); }
    const dish = new Mesh(new SphereGeometry(6, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2.6), M.chrome); dish.position.set(WX(sx), h + 8, WZ(sy)); dish.rotation.x = -0.5; scene.add(dish);
  }
  // rollover buttons in the inlanes and outlanes
  for (const p of SIM.INLANES.concat(SIM.OUTLANES)) put('satin', placed(new CylinderGeometry(5, 5.5, 1.2, 16), p[0], p[1], 0.6));

  // ============================================================
  // POP BUMPERS (meteors) and THRUSTERS (on the deck)
  // ============================================================
  const BUMP_COL = ['#5AA2EE', '#57D38C', '#E8B22E', '#E0574A'];
  const CAPS = BUMP_COL.map(capTex);
  const bumps = [];
  function popBumper(x, y, r, base, nozzle) {
    const g = new Group(); g.position.set(WX(x), base, WZ(y)); scene.add(g);
    const plate = new Mesh(new CylinderGeometry(r * 1.12, r * 1.16, 2, 40), M.satin); plate.position.y = 1; g.add(plate);
    const skirtMat = std({ color: 0x5AA2EE, roughness: 0.18, transparent: true, opacity: 0.82 });
    const skirt = new Mesh(new CylinderGeometry(r * 1.06, r * 1.1, 3, 40), skirtMat); skirt.position.y = 3.5; g.add(skirt);
    const bodyMat = std({ color: 0xFFF1DE, emissive: 0xFFC27A, emissiveIntensity: 1.2, roughness: 0.25 });
    const body = new Mesh(new CylinderGeometry(r * 0.7, r * 0.7, r * 0.8, 32, 1, true), bodyMat); body.position.y = 5 + r * 0.4; g.add(body);
    const ring = new Mesh(flat(new TorusGeometry(r * 0.92, Math.max(1.4, r * 0.07), 10, 40)), M.chrome); ring.position.y = R; g.add(ring);
    const capY = 5 + r * 0.8 + 2;
    const capMat = std({ map: CAPS[0], emissiveMap: CAPS[0], emissive: 0xFFFFFF, emissiveIntensity: 0.35, roughness: 0.14 });
    const sideMat = std({ color: 0x5AA2EE, roughness: 0.16, emissive: 0x000000 });
    let cap;
    if (nozzle) {
      // a rocket nozzle: a bell flaring down, the level's colour outside, dark inside
      const prof = []; for (let k = 0; k <= 12; k++) { const t = k / 12; prof.push(new Vector2(r * (0.45 + 0.5 * t * t), capY + 9 - t * 12)); }
      cap = new Mesh(new LatheGeometry(prof, 28), sideMat); g.add(cap);
      const top = new Mesh(new CylinderGeometry(r * 0.46, r * 0.46, 1.5, 28), capMat); top.position.y = capY + 9.6; g.add(top);
      const inner = new Mesh(new CylinderGeometry(r * 0.3, r * 0.3, 1.6, 20), M.dark); inner.position.y = capY + 10.4; g.add(inner);
    } else {
      cap = new Mesh(new CylinderGeometry(r * 0.86, r * 0.84, 6, 40), [sideMat, capMat, sideMat]); cap.position.y = capY + 3; g.add(cap);
    }
    const glow = new Mesh(flat(new PlaneGeometry(r * 4.4, r * 4.4)), glowMat('#FFB070', 0.32)); glow.position.y = 0.6; g.add(glow);
    castShadow((c) => { c.beginPath(); c.arc(x, y, r * 1.05, 0, Math.PI * 2); c.fill(); }, capY + 6, 0.5);
    const b = { g, bodyMat, capMat, sideMat, skirtMat, glow, lv: 0 };
    bumps.push(b); return b;
  }
  const meteorB = SIM.BUMPERS.map(([x, y]) => popBumper(x, y, 27, 0, false));
  const thrustB = SIM.THRUSTERS.map(([x, y]) => popBumper(x, y, 15, DECK_H, true));

  // ============================================================
  // TARGETS: the flags, the drop banks, the standups
  // ============================================================
  const FACES = { flag: faceTex('flag'), badge: faceTex('badge'), booster: faceTex('booster'), truck: faceTex('truck'), shield: faceTex('shield') };
  const frame3 = (T) => {                     // a target's frame: local x along the bank, local z out of its face
    let a = Math.atan2(T[3], T[2]);
    const zx = -Math.sin(a), zz = Math.cos(a);    // where local +z points once the group is turned by -a
    if (zx * T[5] + zz * T[6] < 0) a += Math.PI;
    return -a;
  };
  const drops = [];
  SIM.DROPS.forEach((T, i) => {
    const [x, y, , , half] = T, kind = i < 3 ? 'flag' : i < 6 ? 'badge' : 'booster';
    const g = new Group(); g.position.set(WX(x), 0, WZ(y)); g.rotation.y = frame3(T); scene.add(g);
    const len = half * 2 + 10;
    const faceMat = std({ map: FACES[kind], roughness: 0.25, emissive: 0xFFFFFF, emissiveMap: FACES[kind], emissiveIntensity: 0.12 });
    const side = std({ color: kind === 'flag' ? 0xE9E2D2 : 0x6A4FB0, roughness: 0.3 });
    const body = new Group(); g.add(body);
    if (kind === 'flag') {
      // a pennant on a short post: the panel covers the target at the ball's height
      // narrower than the 30-unit spacing, so the bank reads as three flags, not one board
      const L2 = 10.5;
      const shape = [[-L2, 8], [L2, 8], [L2 - 8, 19], [L2, 30], [-L2, 30]];
      const pg = new GB();
      { const I = earcut(shape);
        for (const zz of [1.2, -1.2]) { const ids = shape.map((p) => pg.v(p[0], p[1], zz, 0, 0, Math.sign(zz), (p[0] + L2) / (2 * L2), (p[1] - 8) / 22)); for (let k = 0; k < I.length; k += 3) pg.tri(ids[I[k]], ids[I[k + 1]], ids[I[k + 2]]); }
        for (let k = 0; k < shape.length; k++) { const a = shape[k], b = shape[(k + 1) % shape.length], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy); let nx = dy / L, ny = -dx / L; const mx = (a[0] + b[0]) / 2 + nx, my = (a[1] + b[1]) / 2 + ny; if (inPoly(shape, mx, my)) { nx = -nx; ny = -ny; } pg.quad(pg.v(a[0], a[1], 1.2, nx, ny, 0), pg.v(b[0], b[1], 1.2, nx, ny, 0), pg.v(b[0], b[1], -1.2, nx, ny, 0), pg.v(a[0], a[1], -1.2, nx, ny, 0)); }
      }
      const geo = pg.geo(); geo.clearGroups(); const nCap = earcut(shape).length; geo.addGroup(0, nCap, 0); geo.addGroup(nCap, geo.index.count - nCap, 1);
      body.add(new Mesh(geo, [faceMat, side]));
      const post = new Mesh(new CylinderGeometry(1.8, 2.4, 40, 12), M.chrome); post.position.set(-L2 - 1.2, 20, 0); body.add(post);
      const fin = new Mesh(new SphereGeometry(3.8, 14, 10), std({ color: 0xE0574A, roughness: 0.2 })); fin.position.set(-L2 - 1.2, 41.5, 0); body.add(fin);
    } else {
      const box = new Mesh(new BoxGeometry(len, 28, 9), [side, side, side, side, faceMat, side]); box.position.y = 15; body.add(box);
    }
    const blob = new Mesh(flat(new PlaneGeometry(len + 22, 26)), M.blob);
    { const th = g.rotation.y, ox = LX * 14, oz = LY * 14; blob.position.set(ox * Math.cos(th) - oz * Math.sin(th), 0.4, ox * Math.sin(th) + oz * Math.cos(th)); }   // the light's offset, in the target's own frame
    g.add(blob);
    drops.push({ g, body, blob, p: 1, depth: kind === 'flag' ? 50 : 32 });
    // the slot it drops into
    castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-half - 6, -5, half * 2 + 12, 10); c.restore(); }, 0.5, 0.65);
  });
  const stands = [];
  SIM.STANDS.forEach((T, i) => {
    const [x, y, , , half] = T, kind = i < 3 ? 'truck' : 'shield';
    const g = new Group(); g.position.set(WX(x), 0, WZ(y)); g.rotation.y = frame3(T); scene.add(g);
    const len = half * 2 + 8;
    const faceMat = std({ map: FACES[kind], roughness: 0.25, emissive: 0xFFFFFF, emissiveMap: FACES[kind], emissiveIntensity: 0.12 });
    const side = std({ color: kind === 'truck' ? 0x8A5A0E : 0x7E2018, roughness: 0.3 });
    const face = new Mesh(new BoxGeometry(len, 22, 5), [side, side, side, side, faceMat, side]); face.position.set(0, 16, 0); g.add(face);
    const stem = new Mesh(new BoxGeometry(5, 18, 5), M.satin); stem.position.set(0, 9, -5); g.add(stem);
    const foot = new Mesh(new BoxGeometry(14, 2, 10), M.gun); foot.position.set(0, 1, -5); g.add(foot);
    castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-half - 4, -4, half * 2 + 8, 8); c.restore(); }, 26, 0.45);
    stands.push({ faceMat });
  });

  // ---------- the spinner: a flag on a wire across the orbit's mouth ----------
  const spinner = new Group();
  {
    const [a, b] = SIM.SPINNER, mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
    const holder = new Group(); holder.position.set(WX(mx), 34, WZ(my)); holder.rotation.y = -ang; scene.add(holder);
    const wire = new Mesh(new CylinderGeometry(1.2, 1.2, len, 8).rotateZ(Math.PI / 2), M.chrome); holder.add(wire);
    for (const e of [a, b]) put('chrome', placed(new CylinderGeometry(2.2, 2.2, 34, 10), e[0], e[1], 17));
    const plateMat = std({ color: 0x5AA2EE, metalness: 0.3, roughness: 0.22, emissive: 0x16365E });
    const plate = new Mesh(new BoxGeometry(len - 12, 22, 1.6), plateMat); plate.position.y = -12; spinner.add(plate);
    const band = new Mesh(new BoxGeometry(len - 12, 3, 1.8), M.chrome); band.position.y = -2.5; spinner.add(band);
    holder.add(spinner);
  }

  // ============================================================
  // MOVING PARTS: flippers, the plunger, the kickbacks, the pad guard, the ball
  // ============================================================
  const flippers = SIM.FL.map((f) => {
    const k = Math.asin((f.r1 - f.r2) / f.len), out = [];
    for (let j = 0; j <= 14; j++) { const a = Math.PI / 2 + k + (Math.PI - 2 * k) * j / 14; out.push([Math.cos(a) * f.r1, Math.sin(a) * f.r1]); }
    for (let j = 0; j <= 10; j++) { const a = -Math.PI / 2 - k + (Math.PI + 2 * k) * j / 10; out.push([f.len + Math.cos(a) * f.r2, Math.sin(a) * f.r2]); }
    // the lever is built as if its pivot were at the table's (300, 550)
    const shape = out.map((p) => [p[0] + 300, p[1] + 550]);
    const g = new Group(); g.position.set(WX(f.px), 0, WZ(f.py)); scene.add(g);
    const bodyMat = std({ color: 0xF6F2EA, roughness: 0.2, emissive: 0xFFFFFF, emissiveIntensity: 0 });
    const bg = new GB(); prism(bg, grow(shape, -5), 3, 21, { smooth: true }); g.add(new Mesh(bg.geo(), bodyMat));
    const rb = grow(shape, -3.2); const rg = new GB(); tube3(rg, rb.concat([rb[0]]).map((p) => [p[0], p[1], 12]), 3.2, 8); g.add(new Mesh(rg.geo(), M.rubberRed));
    const cap = new Mesh(new CylinderGeometry(6, 6.5, 3, 24), M.chrome); cap.position.y = 22.5; g.add(cap);
    const blob = new Group(); blob.position.set(WX(f.px) + LX * 12, 0.45, WZ(f.py) + LY * 12); scene.add(blob);
    const bm = new Mesh(flat(new PlaneGeometry(f.len + 44, 44)), M.blob); bm.position.x = f.len / 2; blob.add(bm);
    put('satin', placed(new CylinderGeometry(9, 9, 1.4, 20), f.px, f.py, 0.7));
    return { g, blob, bodyMat };
  });
  // the plunger: a chrome rod, a spring, a rubber tip and a knob outside the cabinet
  const plunger = new Group(); scene.add(plunger);
  {
    const x = SIM.TUBE.X[0], y0 = SIM.TUBE.Y[0] + R + 1;
    const tip = new Mesh(new CylinderGeometry(9, 9, 6, 20).rotateX(Math.PI / 2), M.dark); tip.position.set(WX(x), R, WZ(y0 + 3)); plunger.add(tip);
    const rod = new Mesh(new CylinderGeometry(2.6, 2.6, APRON_Y1 + 20 - y0, 10).rotateX(Math.PI / 2), M.chrome); rod.position.set(WX(x), R, WZ((y0 + APRON_Y1 + 20) / 2)); plunger.add(rod);
    const sp = new GB(); const coil = []; for (let k = 0; k <= 120; k++) { const t = k / 120, a = t * Math.PI * 2 * 9; coil.push([x + Math.cos(a) * 6, y0 + 8 + t * 30, R + Math.sin(a) * 6]); }
    tube3(sp, coil, 1.1, 5); plunger.add(new Mesh(sp.geo(), M.chrome));
    const knob = new Mesh(new SphereGeometry(8, 20, 14), std({ color: 0xC8301E, roughness: 0.18 })); knob.position.set(WX(x), R, WZ(APRON_Y1 + 22)); plunger.add(knob);
  }
  const posts = {};
  const risingPost = (x, y, r, hUp) => {
    const g = new Group(); g.position.set(WX(x), 0, WZ(y)); scene.add(g);
    const body = new Mesh(new CylinderGeometry(r, r, hUp, 16), M.chrome); body.position.y = hUp / 2; g.add(body);
    const capMat = new MeshBasicMaterial({ color: new Color('#E0574A').lerp(new Color('#FFFFFF'), 0.15), toneMapped: false });
    const cap = new Mesh(new CylinderGeometry(r + 0.6, r + 0.6, 4, 16), capMat); cap.position.y = hUp + 1; g.add(cap);
    put('dark', placed(new CylinderGeometry(r + 2, r + 2, 0.6, 16), x, y, 0.3));
    return { g, p: 0, h: hUp + 4 };
  };
  posts.kick = [risingPost(64, 1076, 7, 16), risingPost(536, 1076, 7, 16)];
  posts.guard = risingPost(300, 1090, 6, 26);
  const ball = new Mesh(new SphereGeometry(R, 40, 28), M.ball); scene.add(ball);
  // Nothing may hide the ball. Wherever something solid stands between it and
  // the player (a bumper, a wire, a post), this draws its silhouette through
  // that part: it passes only where the depth already drawn is NEARER than the
  // ball (depthFunc 6, GreaterDepth), so a ball in plain sight is untouched.
  const ghostTex = radialTex([[0, '#FFFFFF'], [0.6, '#D9E2EE'], [0.85, '#AEB9C8'], [1, '#8E9AAC']], 64);
  const ghost = new Mesh(ball.geometry, new MeshBasicMaterial({ map: ghostTex, color: 0xF4F8FF, transparent: true, opacity: 0.85, depthWrite: false, depthFunc: 6, toneMapped: false }));
  ghost.renderOrder = 10; scene.add(ghost);
  const ballBlob = new Mesh(flat(new PlaneGeometry(1, 1)), M.blob.clone()); scene.add(ballBlob);

  // ============================================================
  // LAMPS: inserts set into the playfield under clear coat
  // ============================================================
  const C = { amber: '#E8B22E', red: '#E0574A', green: '#57D38C', blue: '#5AA2EE', violet: '#B79AF2', orange: '#F0904A', paper: '#F1ECE1', tube: '#9FB3C8' };
  const LAMPS = [];     // {x, y, h, r, col, shape: 'dot'|'chev', ang, glowOnly}
  const lamp = (x, y, r, col, o2) => { const L = Object.assign({ x, y, h: 0, r, col, shape: 'dot', ang: 0 }, o2 || {}); L.i = LAMPS.length; LAMPS.push(L); return L.i; };
  const ID = {};
  // Lamps up off the playfield keep their own jewels: the dock's ring and the deck's beacon lanes.
  // Everything on the playfield is printed into the insert layer below.
  ID.dock = Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5; return lamp(SIM.DOCK_P[0] + Math.cos(a) * 24, SIM.DOCK_P[1] + Math.sin(a) * 24, 3.2, C.green, { h: DOCK_TOP + 2.4 }); });
  ID.beacons = [0, 1, 2].map((i) => lamp(SIM.BEACON_X[i], 82, 6.5, C.orange, { h: DECK_H }));
  const ARC = { white: C.paper, green: C.green, amber: C.amber };

  const nL = LAMPS.length, ZERO = new Matrix4().makeScale(0, 0, 0);
  const mkInst = (geo, mat, n) => { const m = new InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO); return m; };
  const dotGeo = flat(new CircleGeometry(1, 28)), chevGeo = flat(new PlaneGeometry(2, 2)), glowGeo = flat(new PlaneGeometry(2, 2));
  const litMat = (map) => new MeshBasicMaterial({ map, toneMapped: false, alphaTest: 0.4, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const offMat = (map) => std({ map, roughness: 0.1, metalness: 0, alphaTest: 0.4, envMapIntensity: 1.2, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 });
  const I = { dotOn: mkInst(dotGeo, litMat(JEWEL), nL), dotOff: mkInst(dotGeo, offMat(JEWEL), nL), chevOn: mkInst(chevGeo, litMat(CHEV), nL), chevOff: mkInst(chevGeo, offMat(CHEV), nL),
    glow: mkInst(glowGeo, new MeshBasicMaterial({ map: GLOW, transparent: true, blending: AdditiveBlending, depthWrite: false, toneMapped: false }), nL) };
  const LM = LAMPS.map((L) => {
    const s = L.shape === 'chev' ? L.r : L.r;
    const m = new Matrix4().compose(new Vector3(WX(L.x), L.h + 0.3, WZ(L.y)), new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), -L.ang), new Vector3(s, 1, s));
    const gs = L.glowOnly ? L.r * 2.1 : L.r * 1.9;
    const gm = new Matrix4().compose(new Vector3(WX(L.x), L.h + 0.5, WZ(L.y)), new Quaternion(), new Vector3(gs, 1, gs));
    return { m, gm };
  });
  const colOn = new Color(), colOff = new Color();
  LAMPS.forEach((L, i) => {
    const base = new Color(L.col);
    colOn.copy(base).lerp(new Color('#FFFFFF'), 0.18).multiplyScalar(2.4);
    // unlit: the same colour, dark; a pale lamp is held down to about v12's 0x7A7A7A, so off reads as off
    colOff.copy(base).multiplyScalar(0.36); { const m = Math.max(colOff.r, colOff.g, colOff.b); if (m > 0.2) colOff.multiplyScalar(0.2 / m); }
    colOff.lerp(new Color('#404040'), 0.2);
    for (const k of ['dotOn', 'chevOn']) I[k].setColorAt(i, colOn);
    for (const k of ['dotOff', 'chevOff']) I[k].setColorAt(i, colOff);
    I.glow.setColorAt(i, base.clone().multiplyScalar(L.glowOnly ? 0.95 : 0.5));
  });
  for (const k in I) { scene.add(I[k]); I[k].renderOrder = k === 'glow' ? 2 : 1; }
  const lampOn = new Int8Array(nL).fill(-1), lampCol = new Array(nL).fill(null);
  function setLamp(i, on, hex) {
    const L = LAMPS[i];
    if (hex && hex !== lampCol[i]) { lampCol[i] = hex; const c = new Color(hex); colOn.copy(c).lerp(new Color('#FFFFFF'), 0.18).multiplyScalar(2.4); (L.shape === 'chev' ? I.chevOn : I.dotOn).setColorAt(i, colOn); I.glow.setColorAt(i, c.multiplyScalar(0.5)); (L.shape === 'chev' ? I.chevOn : I.dotOn).instanceColor.needsUpdate = true; I.glow.instanceColor.needsUpdate = true; }
    const v = on ? 1 : 0; if (lampOn[i] === v) return;
    lampOn[i] = v; dirty = true;
    const onM = L.shape === 'chev' ? I.chevOn : I.dotOn, offM = L.shape === 'chev' ? I.chevOff : I.dotOff;
    if (L.glowOnly) { I.glow.setMatrixAt(i, on ? LM[i].gm : ZERO); return; }
    onM.setMatrixAt(i, on ? LM[i].m : ZERO); offM.setMatrixAt(i, on ? ZERO : LM[i].m); I.glow.setMatrixAt(i, on ? LM[i].gm : ZERO);
  }
  let dirty = false;

  // ============================================================
  // INSERTS: the map of the rules, printed into the playfield under the clear coat
  // ============================================================
  // Three canvases at the painting's own size: the inserts unlit (jewels,
  // dark backing bands, the printed labels), the light each one gives when lit
  // (a greyscale pattern), and an ID map. A 256 x 1 state texture says, per
  // insert, what colour it is lit and how brightly. The playfield's shader
  // picks the pixel's insert from the ID map, so lamps fade, chase and sweep
  // for the price of a one-kilobyte upload.
  let INS_WORLD = null;
  const MISSION_TIER = () => (INS_WORLD ? SIM.tierOf(INS_WORLD.g.level) : 0);
  const INS = (() => {
    const W = 1117, H = 2048, k = W / 600, FONT = 'ClimbInter';
    const CRM = '#FFF4E2', INK = '#FFF3DC', BAND = 'rgba(7,10,19,0.82)';
    const list = [], labels = [], words = [];
    const add = (o) => { o.id = list.length + 1; o.cur = 0; o.tgt = 0; o.c = new Color(o.col); o.lit = o.col; o.gain = o.gain || ((o.shape === 'dot' || o.shape === 'shield' || o.shape === 'star' || o.shape === 'tri') ? 0.62 : 1); if (o.gain < 1) o.light = Math.round(o.light * 0.7); list.push(o); return o; };
    const label = (text, x, y, cap, align, o2) => labels.push(Object.assign({ text, x, y, cap, align: align || 'center' }, o2 || {}));
    const G = {};
    // ---- the shots: big arrow inserts pointing at each, the shot's name printed inside the lead arrow ----
    // [key, colour, lead tip, aim, [arrow lengths], [names inside], width of the lead]
    const SHOTS = [
      ['ramp', CRM, [176, 714], [172, 690], [54, 34, 26], ['LAUNCH'], 25],
      ['wormhole', C.red, [219, 744], [214, 716], [46, 30], ['WORMHOLE'], 22],
      ['fuel', C.amber, [121, 799], [109, 774], [50, 30], ['FUEL'], 23],
      ['flags', CRM, [212, 596], [196, 556], [48, 30], ['MISSION'], 23],
      ['truck', C.amber, [221, 400], [207, 364], [46, 22], ['TRUCK'], 22],
      ['badges', C.violet, [396, 433], [372, 413], [46], ['BADGES'], 22],
      ['booster', C.violet, [432, 514], [452, 474], [46, 26], ['BOOST'], 22],
      ['loop', C.green, [424, 728], [430, 706], [48, 36], ['LOOP', 'DOCK'], 23],
      ['orbit', C.blue, [487, 724], [499, 698], [48, 30], ['ORBIT'], 23],
      ['shieldR', C.red, [528, 820], [552, 846], [40], ['SHIELD'], 20],
    ];
    for (const [key, col, tip, to, lens, names, w0] of SHOTS) {
      const dx = to[0] - tip[0], dy = to[1] - tip[1], L = Math.hypot(dx, dy), ux = dx / L, uy = dy / L, ang = Math.atan2(uy, ux);
      let back = 0;
      G[key] = lens.map((len, j) => { const w = j ? w0 * (0.62 + 0.3 * len / lens[0]) : w0, cx = tip[0] - ux * (back + len / 2), cy = tip[1] - uy * (back + len / 2); back += len + 5;
        return add({ shape: 'arrow', x: cx, y: cy, ang, len, w, col, light: j ? 34 : 46, chase: j, name: names[j] || null }); });
    }
    G.outlanes = [64, 536].map((x) => add({ shape: 'arrow', x, y: 902, ang: Math.PI / 2, len: 26, w: 15, col: C.red, light: 30 }));
    // ---- the mission row: the current tier's four missions, below the rocket's foot ----
    G.missions = [0, 1, 2, 3].map((i) => add({ shape: 'badge', x: 213 + i * 58, y: 864, w: 50, h: 36, col: CRM, light: 44 }));
    const STRIP = [184, 885, 232, 30];      // the printed band of mission names: x, y, w, h
    // ---- ladders beside their banks ----
    G.badgeLadder = ['10K', '50K', 'EXTRA BALL'].map((t, i) => { const o = add({ shape: 'dot', x: 395, y: 372 - i * 20, r: 6, col: C.violet, light: 30 }); label(t, 386, 372 - i * 20, 6.4, 'right'); return o; });
    G.boost = [0, 1, 2, 3].map((i) => { const x = 487, y = 440 + i * 21; const o = add({ shape: 'dot', x, y, r: 6, col: C.violet, light: 30 }); label(String(i + 1), x + 12, y, 6.4, 'left'); return o; });
    // ---- protection and the rest ----
    G.save = add({ shape: 'pill', x: 300, y: 999, w: 44, h: 12, col: C.red, light: 44 }); label('SHOOT AGAIN', 300, 1017, 6.4, 'center');
    G.eb = [64, 536].map((x) => { const o = add({ shape: 'dot', x, y: 968, r: 6, col: CRM, light: 30 }); label('EXTRA', x, 945, 5.6, 'center', { lines: ['EXTRA', 'BALL'] }); return o; });
    G.kick = [64, 536].map((x) => { const o = add({ shape: 'shield', x, y: 1000, r: 8, col: C.red, light: 34 }); label('SHIELD', x, 1019, 5.6, 'center'); return o; });
    G.lanes = [0, 1, 2].map((i) => { const o = add({ shape: 'dot', x: SIM.LANE_X[i], y: SIM.LANE_Y, r: 7.5, col: C.orange, light: 34 }); label('COM'[i], SIM.LANE_X[i], SIM.LANE_Y + 17, 7.2, 'center'); return o; });
    G.stars = SIM.INLANES.map(([x, y]) => add({ shape: 'star', x, y, r: 9, col: CRM, light: 30 }));
    G.fuel = ANCHORS.fuel.map(([x, y]) => add({ shape: 'glow', x, y, r: ANCHORS.fuelR, col: '#FF9A2E', light: 26 }));
    G.alt = ANCHORS.altitude.map(([x, y]) => add({ shape: 'dot', x, y, r: 6.5, col: C.green, light: 28 }));
    G.valves = SIM.VALVES.map(([x, y], i) => add({ shape: 'dot', x, y, r: i === 5 ? 8 : 6, col: C.amber, light: 30 }));
    G.sats = SIM.SATS.slice(0, 4).map(([x, y]) => add({ shape: 'dot', x, y, r: 6.5, col: C.blue, light: 30 }));
    G.station = add({ shape: 'ring', x: SIM.STATION[0], y: SIM.STATION[1], r: 26, r0: 22, col: C.blue, light: 70 });
    G.flagSel = SIM.FLAGS.map((f) => add({ shape: 'tri', x: f[0] - 25, y: f[1] + 4, ang: Math.atan2(-f[6], -f[5]) + Math.PI, sz: 7, col: CRM, light: 28 }));
    G.chute = add({ shape: 'dot', x: 104, y: 877, r: 6.5, col: C.amber, light: 30 }); label('BONUS', 104, 861, 5.6, 'center');
    G.truck = SIM.TRUCK.map((t) => add({ shape: 'dot', x: t[0] - 20, y: t[1] + 4, r: 4.8, col: C.amber, light: 24 }));
    G.shields = [0, 1].map((sd) => SIM.SHIELDS[sd].map((sh) => add({ shape: 'dot', x: sh[0] + (sd ? -16 : 16), y: sh[1], r: 4.5, col: C.red, light: 24 })));
    G.tube = [0, 1, 2, 3, 4, 5].map((i) => add({ shape: 'dot', x: 578, y: 1062 - SIM.TUBE_LAMPS[i], r: i === 2 ? 7 : 5.5, col: i === 2 ? CRM : C.tube, light: 26 }));

    // ---- painting the layers ----
    const cU = cv(W, H), cL = cv(W, H), cI = cv(W, H);
    const tU = ctex(cU), tL = ctex(cL, false), tI = ctex(cI, false);
    tU.anisotropy = tL.anisotropy = maxAniso;
    tI.minFilter = tI.magFilter = NEAREST; tI.generateMipmaps = false;
    const sData = new Uint8Array(256 * 4), sTex = new DataTexture(sData, 256, 1); sTex.needsUpdate = true;
    const rgb = (hex, m) => { const c = new Color(hex); c.convertLinearToSRGB(); return 'rgb(' + Math.round(clamp(c.r * m, 0, 1) * 255) + ',' + Math.round(clamp(c.g * m, 0, 1) * 255) + ',' + Math.round(clamp(c.b * m, 0, 1) * 255) + ')'; };
    let missionNames = [];
    const missionLabels = [];
    function shapePath(g, o, grow) {
      const d = grow || 0;
      g.beginPath();
      if (o.shape === 'dot' || o.shape === 'glow') g.arc(0, 0, o.r + d, 0, Math.PI * 2);
      else if (o.shape === 'ring') { g.arc(0, 0, o.r + d, 0, Math.PI * 2); g.arc(0, 0, Math.max(1, o.r0 - d), 0, Math.PI * 2, true); }
      else if (o.shape === 'chev') { const z = o.sz; const P = [[0.55, 0], [-0.42, -0.62], [-0.42, -0.2], [0.06, 0], [-0.42, 0.2], [-0.42, 0.62]]; P.forEach(([px, py], i) => { const X = px * z + Math.sign(px) * d * 0.7, Y = py * z + Math.sign(py) * d; if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.closePath(); }
      else if (o.shape === 'tri') { const z = o.sz + d; g.moveTo(z, 0); g.lineTo(-z * 0.7, -z * 0.8); g.lineTo(-z * 0.7, z * 0.8); g.closePath(); }
      else if (o.shape === 'star') { const z = o.r + d; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? z * 0.45 : z; if (i) g.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); else g.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); } g.closePath(); }
      else if (o.shape === 'shield') { const z = o.r + d; g.moveTo(0, -z); g.lineTo(z * 0.9, -z * 0.6); g.lineTo(z * 0.75, z * 0.35); g.lineTo(0, z); g.lineTo(-z * 0.75, z * 0.35); g.lineTo(-z * 0.9, -z * 0.6); g.closePath(); }
      else if (o.shape === 'bar' || o.shape === 'pill') { const w = o.w + d * 2, h = o.h + d * 2; g.roundRect(-w / 2, -h / 2, w, h, o.shape === 'pill' ? h / 2 : 3.5); }
      else if (o.shape === 'arrow') { roundPoly(g, arrowPts(o, d), Math.min(3.2, o.w * 0.14)); }
      else if (o.shape === 'badge') { const w = o.w + d * 2, h = o.h + d * 2; g.moveTo(-w / 2, -h / 2 + 7); g.arcTo(-w / 2, -h / 2, -w / 2 + 7, -h / 2, 7); g.lineTo(w / 2 - 7, -h / 2); g.arcTo(w / 2, -h / 2, w / 2, -h / 2 + 7, 7); g.lineTo(w / 2, h * 0.08); g.quadraticCurveTo(w * 0.42, h * 0.36, 0, h / 2); g.quadraticCurveTo(-w * 0.42, h * 0.36, -w / 2, h * 0.08); g.closePath(); }
    }
    // an arrow insert: a pointed head and a notched tail, its corners rounded
    function arrowPts(o, d) { const L = o.len / 2 + d, W = o.w / 2 + d, hd = o.w * 0.62; return [[L, 0], [L - hd, -W], [-L, -W], [-L + o.w * 0.26, 0], [-L, W], [L - hd, W]]; }
    function roundPoly(g, P, r) {
      const n = P.length, mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const m0 = mid(P[n - 1], P[0]); g.moveTo(m0[0], m0[1]);
      for (let i = 0; i < n; i++) { const p = P[i], q = mid(P[i], P[(i + 1) % n]); g.arcTo(p[0], p[1], q[0], q[1], r); }
      g.closePath();
    }
    // the name inside an arrow: along it, reading from its tail to its head (turned over if that would read upside down)
    function arrowName(g, o, col, holeOnly) {
      const hd = o.w * 0.62, avail = o.len - hd - o.w * 0.26 - 3, mx = (-o.len / 2 + o.w * 0.26 + (o.len / 2 - hd)) / 2 + 0.5;
      let cap = Math.min(o.w * 0.4, 9); while (cap > 3.8 && textW(g, o.name, cap) > avail) cap -= 0.2;
      const flip = Math.cos(o.ang) < -0.2 ? Math.PI : 0;
      const tw = textW(g, o.name, cap);
      g.save(); g.translate(mx, 0); g.rotate(flip);
      if (holeOnly) { g.shadowColor = 'rgba(0,255,0,0.9)'; g.shadowBlur = 0.9 * k; }
      else { g.shadowColor = 'rgba(4,6,14,0.85)'; g.shadowBlur = 1.4 * k; }
      g.fillStyle = col; textAt(g, o.name, -tw / 2, 0, cap); g.restore();
    }
    const place = (g, o) => { const a = o.ang || 0, c = Math.cos(a), sn = Math.sin(a); g.setTransform(k * c, k * sn, -k * sn, k * c, k * o.x, k * o.y); };
    const fontPx = (cap) => cap / 0.727;
    function textW(g, t, cap) { g.font = '800 ' + fontPx(cap) + 'px ' + FONT + ', Inter, sans-serif'; let w = 0; for (const ch of t) w += g.measureText(ch).width; return w + Math.max(0, t.length - 1) * cap * 0.16; }
    function textAt(g, t, x, y, cap) { g.font = '800 ' + fontPx(cap) + 'px ' + FONT + ', Inter, sans-serif'; g.textBaseline = 'alphabetic'; g.textAlign = 'left'; let cx = x; for (const ch of t) { g.fillText(ch, cx, y + cap / 2); cx += g.measureText(ch).width + cap * 0.16; } }
    function drawLabel(g, L) {
      const lines = L.lines || [L.text], lh = L.cap * 1.5, ws = lines.map((t) => textW(g, t, L.cap)), w = Math.max(...ws), h = lh * (lines.length - 1) + L.cap;
      const x0 = L.align === 'right' ? L.x - w : L.align === 'left' ? L.x : L.x - w / 2, y0 = L.y - h / 2;
      L.box = [x0 - 3, y0 - 2.6, w + 6, h + 5.2];
      g.setTransform(k, 0, 0, k, 0, 0);
      if (L.band !== false) { g.save(); g.shadowColor = 'rgba(7,10,19,0.7)'; g.shadowBlur = 2.5 * k; g.fillStyle = BAND; g.beginPath(); g.roundRect(...L.box, 2.6); g.fill(); g.restore(); }
      g.fillStyle = INK;
      lines.forEach((t, i) => textAt(g, t, (L.align === 'right' ? L.x - ws[i] : L.align === 'left' ? L.x : L.x - ws[i] / 2), y0 + L.cap / 2 + i * lh, L.cap));
    }
    function paint() {
      const tier = MISSION_TIER(), names = SIM.MISSIONS[tier].map((m) => m.name.toUpperCase());
      missionNames = names;
      const gU = cU.getContext('2d'), gL = cL.getContext('2d'), gI = cI.getContext('2d');
      for (const g of [gU, gL, gI]) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W, H); }
      gI.fillStyle = '#000'; gI.fillRect(0, 0, W, H);
      // the jewels take the tier's colour: cream-white, then amber, then coral-red
      const tierCol = [CRM, '#F2A93B', C.red][tier];
      for (const o of G.missions) { o.col = tierCol; if (o.lit !== '#') { o.lit = tierCol; o.c.set(tierCol); } }
      // one printed strip for the names: dark, its edge made of value (a lighter rim inside, a soft shadow outside)
      gU.setTransform(k, 0, 0, k, 0, 0);
      { const [x, y, w, h] = STRIP; gU.save(); gU.shadowColor = 'rgba(4,6,14,0.7)'; gU.shadowBlur = 3 * k; gU.fillStyle = 'rgba(9,12,24,0.9)'; gU.beginPath(); gU.roundRect(x, y, w, h, 5); gU.fill(); gU.restore();
        const rim = gU.createLinearGradient(0, y, 0, y + h); rim.addColorStop(0, 'rgba(255,240,220,0.16)'); rim.addColorStop(0.12, 'rgba(255,240,220,0)'); rim.addColorStop(0.9, 'rgba(0,0,0,0)'); rim.addColorStop(1, 'rgba(0,0,0,0.35)');
        gU.fillStyle = rim; gU.beginPath(); gU.roundRect(x, y, w, h, 5); gU.fill(); }
      for (const o of list) {
        if (o.shape === 'word') { const gg = gU; o.ww = textW(gg, o.text, o.sz) + 8; }
        // the ID map: a little larger than the shape, so every pixel of it is covered
        place(gI, o); gI.fillStyle = 'rgb(' + o.id + ',0,0)'; shapePath(gI, o, o.shape === 'glow' ? o.r * 0.4 : 2.2); gI.fill(o.shape === 'ring' ? 'evenodd' : 'nonzero');
        // lit: the light the insert gives, bright in the middle
        place(gL, o);
        if (o.shape === 'glow') { const gr = gL.createRadialGradient(0, 0, 0, 0, 0, o.r * 1.3); gr.addColorStop(0, 'rgba(255,0,0,0.75)'); gr.addColorStop(0.55, 'rgba(255,0,0,0.45)'); gr.addColorStop(1, 'rgba(255,0,0,0)'); gL.fillStyle = gr; gL.beginPath(); gL.arc(0, 0, o.r * 1.3, 0, Math.PI * 2); gL.fill(); continue; }
        if (o.shape === 'word') { gL.fillStyle = '#FFFFFF'; textAt(gL, o.text, -o.ww / 2 + 4, 0, o.sz); }
        else {
          const R = o.r || o.sz || Math.max(o.w || 0, o.h || 0) / 2, gr = gL.createRadialGradient(-R * 0.2, -R * 0.25, 0, 0, 0, R * 1.2);
          gr.addColorStop(0, 'rgb(255,0,0)'); gr.addColorStop(0.5, 'rgb(225,0,0)'); gr.addColorStop(1, 'rgb(150,0,0)');
          gL.fillStyle = gr; shapePath(gL, o); gL.fill(o.shape === 'ring' ? 'evenodd' : 'nonzero');
          if (o.name) arrowName(gL, o, 'rgb(0,255,0)', true);      // the name's ink: no light, and darkened as the insert lights
        }
        // unlit: a seat of shadow, the coloured jewel dark, lit from up and to the left, a light band across its top
        place(gU, o);
        if (o.shape === 'word') { gU.fillStyle = rgb(o.col, 0.42); textAt(gU, o.text, -o.ww / 2 + 4, 0, o.sz); continue; }
        gU.save(); gU.shadowColor = 'rgba(0,0,0,0.55)'; gU.shadowBlur = 2.4 * k; gU.fillStyle = 'rgba(0,0,0,0.38)'; shapePath(gU, o, 0.8); gU.fill(o.shape === 'ring' ? 'evenodd' : 'nonzero'); gU.restore();
        const R = o.r || o.sz || Math.max(o.w || 0, o.h || 0) / 2;
        // unlit still shows its colour, as a real insert does. 0.36 of its brightest channel keeps the cream name
        // printed inside an arrow at 6.4:1 or better on every colour (cream is the worst; 0.5 gave it 3.9:1)
        const pale = Math.max(...['r', 'g', 'b'].map((q) => new Color(o.col).convertLinearToSRGB()[q])), m = Math.min(0.5, 0.36 / pale);
        const gr = gU.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, rgb(o.col, m)); gr.addColorStop(1, rgb(o.col, m * 0.68));
        gU.fillStyle = gr; shapePath(gU, o); gU.fill(o.shape === 'ring' ? 'evenodd' : 'nonzero');
        // a light band along the edge that faces up the table, and a soft dark rim from the clear coat: value, not line
        { const ux = -Math.sin(o.ang || 0), uy = -Math.cos(o.ang || 0), RR = Math.max(R, (o.len || 0) / 2, (o.w || 0) / 2);
          gU.save(); shapePath(gU, o); gU.clip(o.shape === 'ring' ? 'evenodd' : 'nonzero');
          const band = gU.createLinearGradient(ux * RR, uy * RR, -ux * RR, -uy * RR); band.addColorStop(0, 'rgba(255,255,255,0.2)'); band.addColorStop(0.28, 'rgba(255,255,255,0)');
          gU.fillStyle = band; gU.fillRect(-RR * 2, -RR * 2, RR * 4, RR * 4);
          // the shape first (shapePath begins its own path), then the rect round it: evenodd fills only OUTSIDE the
          // shape, so inside the clip all that lands is the fill's shadow, a soft dark rim. Built the other way round,
          // beginPath threw the rect away and every unlit insert was filled solid black.
          gU.shadowColor = 'rgba(0,0,0,0.75)'; gU.shadowBlur = 2.2 * k; gU.fillStyle = '#000'; shapePath(gU, o, 0); gU.rect(-RR * 3, -RR * 3, RR * 6, RR * 6); gU.fill('evenodd');
          gU.restore(); }
        if (o.name) arrowName(gU, o, INK, false);
      }
      // the names under the mission jewels
      missionLabels.length = 0;
      names.forEach((n, i) => { const o = G.missions[i], parts = n.split(' '), lines = parts.length > 2 ? [parts.slice(0, -1).join(' '), parts[parts.length - 1]] : parts;
        let cap = 5.6; while (cap > 4.4 && Math.max(...lines.map((t) => textW(gU, t, cap))) > 54) cap -= 0.2;
        const L = { text: n, lines, x: o.x, y: STRIP[1] + STRIP[3] / 2, cap: Math.min(cap, 5.6), align: 'center', band: false }; drawLabel(gU, L); missionLabels.push(L); });
      for (const L of labels) drawLabel(gU, L);
      tU.needsUpdate = tL.needsUpdate = tI.needsUpdate = true;
    }
    PF.ins = {
      uniforms: { uInsU: { value: tU }, uInsL: { value: tL }, uInsI: { value: tI }, uInsS: { value: sTex } },
      decl: '\nuniform sampler2D uInsU;\nuniform sampler2D uInsL;\nuniform sampler2D uInsI;\nuniform sampler2D uInsS;',
      diffuse: `
        vec4 insU = texture2D(uInsU, vMapUv);
        diffuseColor.rgb = mix(diffuseColor.rgb, insU.rgb * diffuse, insU.a);
        float insId = floor(texture2D(uInsI, vMapUv).r * 255.0 + 0.5);
        vec4 insS = texture2D(uInsS, vec2((insId + 0.5) / 256.0, 0.5));
        vec4 insL = texture2D(uInsL, vMapUv);
        float insInk = insL.g * insL.a * step(0.5, insId) * max(insS.r, max(insS.g, insS.b));
        diffuseColor.rgb *= 1.0 - 0.86 * insInk;`,
      emissive: `
        totalEmissiveRadiance = mix(totalEmissiveRadiance, insU.rgb * emissive * 0.75, insU.a);
        totalEmissiveRadiance *= 1.0 - 0.92 * insInk;
        totalEmissiveRadiance += insL.r * insL.a * insS.rgb * 3.0;`,
    };
    // ---- states ----
    const lights = [];
    let completed = new Set(), tierSeen = -1, worldSeen = null, dockWord = null, lastMission = -1;
    const shows = [];         // { kind, t0, dur, col }
    const show = (kind, dur, col, delay) => { if (!REDUCED) shows.push({ kind, t0: clock + (delay || 0), dur, col: new Color(col) }); };
    let idleSince = 0, lastWT = -1;
    const ctl = { attract: null };
    const tmp = new Color(), white = new Color(CRM);
    function set(o, on, hex) { o.tgt = on ? (on === true ? 1 : on) : 0; if (hex && hex !== o.lit) { o.lit = hex; o.c.set(hex); } else if (!hex && o.lit !== o.col) { o.lit = o.col; o.c.set(o.col); } }
    function update(w, LS, rdt) {
      const g = w.g, t = w.t;
      if (worldSeen !== w) { worldSeen = w; completed = new Set(); }
      const tier = MISSION_TIER();
      if (tier !== tierSeen) { tierSeen = tier; completed = new Set(); paint(); }
      if (g.mission) lastMission = g.mission.idx;
      // the world's clock stands still behind a card; with the ball in the tube it is waiting too
      if (t !== lastWT) { lastWT = t; idleSince = clock; }
      const idle = ctl.attract === null ? (w.phase === 'ready' || clock - idleSince > 0.3) : ctl.attract;
      // base states: exactly the flat table's lamps (play.js lampState) and litShots
      const A = LS.arrows || {};
      const chase = REDUCED ? -1 : Math.floor((clock * 2.5) % 1 * 3);     // 2.5 chases a second: no lamp switches more than three times a second
      for (const key in G) {
        if (!SHOTS.some((sh) => sh[0] === key)) continue;
        const on = A[key], col = on === 'white' ? CRM : on === 'green' ? C.green : on === 'amber' ? C.amber : null;
        for (const o of G[key]) set(o, on ? (chase < 0 ? 1 : (2 - o.chase === chase ? 1 : 0.38)) : 0, col);
      }
      for (const o of G.outlanes) set(o, A.outlanes ? 1 : 0, A.outlanes === 'white' ? CRM : null);
      for (let i = 0; i < 6; i++) { set(G.fuel[i], LS.fuel[i] ? 0.62 : 0); set(G.valves[i], LS.valves[i]); set(G.tube[i], LS.tube[i]); }
      for (let i = 0; i < 12; i++) set(G.alt[i], LS.alt[i]);
      for (let i = 0; i < 3; i++) { set(G.lanes[i], LS.lanes[i]); set(G.badgeLadder[i], LS.badges[i]); set(G.flagSel[i], LS.flagSel[i]); set(G.truck[i], LS.truck[i]); }
      for (let i = 0; i < 4; i++) { set(G.sats[i], LS.sats[i]); set(G.boost[i], LS.boost[i]); }
      set(G.station, LS.sats[4]); set(G.chute, LS.chute); set(G.save, LS.save || g.guardT > t);
      for (let s2 = 0; s2 < 2; s2++) { set(G.kick[s2], LS.kick[s2]); set(G.eb[s2], LS.eb); for (let i = 0; i < 3; i++) set(G.shields[s2][i], LS.shields[s2][i]); set(G.stars[s2], w.roll[12 + s2] ? 1 : 0); }
      // the mission row: picked glows, running glows brighter, done stays green
      for (let i = 0; i < 4; i++) {
        const o = G.missions[i], running = g.mission && g.mission.idx === i, picked = !g.mission && g.selected === i;
        o.light = running ? 62 : 36;
        if (running) set(o, 1, o.col); else if (completed.has(i)) set(o, 0.75, C.green); else if (picked) set(o, 0.6, o.col); else set(o, 0);
      }
      // shows: the attract sweep at rest, and the big moments
      const sweep = (o, y, col, amt) => { const d = Math.abs(o.y - y), b = Math.max(0, 1 - d / 120) * amt; if (b > o.tgt) { o.tgt = b; if (col) { o.lit = '#'; o.c.copy(col); } } };
      if (idle && !REDUCED) { const y = 1150 - ((clock % 3.4) / 2.6) * 1300; for (const o of list) if (o.shape !== 'glow') sweep(o, y, null, 0.85); }
      for (let n = shows.length - 1; n >= 0; n--) {
        const sh = shows[n], a = (clock - sh.t0) / sh.dur;
        if (a > 1) { shows.splice(n, 1); continue; }
        if (a < 0) continue;
        if (sh.kind === 'sweep') { const y = 1150 - a * 1300; for (const o of list) sweep(o, y, sh.col, 1); }
        else if (sh.kind === 'burst') { const b = (1 - a) * (a < 0.08 ? a / 0.08 : 1); for (const o of list) if (o.shape !== 'glow' && b > o.tgt) { o.tgt = b; o.lit = '#'; o.c.copy(sh.col); } }
      }
      // ease: up in 60 ms, down in 140 ms, like a bulb; reduced motion snaps
      let changed = false; lights.length = 0;
      for (const o of list) {
        const prev = o.cur;
        if (REDUCED) o.cur = o.tgt; else if (o.cur < o.tgt) o.cur = Math.min(o.tgt, o.cur + rdt / 0.06); else o.cur = Math.max(o.tgt, o.cur - rdt / 0.14);
        const j = o.id * 4, v = o.cur;
        const vg = v * o.gain, r8 = Math.round(clamp(o.c.r * vg, 0, 1) * 255), g8 = Math.round(clamp(o.c.g * vg, 0, 1) * 255), b8 = Math.round(clamp(o.c.b * vg, 0, 1) * 255);
        if (sData[j] !== r8 || sData[j + 1] !== g8 || sData[j + 2] !== b8) { sData[j] = r8; sData[j + 1] = g8; sData[j + 2] = b8; sData[j + 3] = 255; changed = true; }
        if (v > 0.08) lights.push([Math.round(o.x), Math.round(o.y), o.light, o.c, Math.min(1, v) * (o.shape === 'glow' ? 0.9 : 0.75) * (o.gain < 1 ? 0.7 : 1)]);
        void prev;
      }
      if (changed) sTex.needsUpdate = true;
      // a mission the world finished goes green in the row
      return lights;
    }
    function missionDone() { if (lastMission >= 0) completed.add(lastMission); }
    // contrast of every printed label against the painting under it (harness)
    function contrast(img) {
      // the ground each label sits on, built WITHOUT the letters: the painting, then the label's band
      // (or the mission row's plate); the brightest pixel of that ground under the label is its worst case
      if (!img || !img.naturalWidth) return null;
      const c = cv(W, H), g = c.getContext('2d'); g.drawImage(img, 0, 0, W, H); g.setTransform(k, 0, 0, k, 0, 0);
      { const [x, y, w, h] = STRIP; g.fillStyle = 'rgba(9,12,24,0.9)'; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill(); }
      for (const L of labels) if (L.box && L.band !== false) { g.fillStyle = BAND; g.beginPath(); g.roundRect(...L.box, 2.6); g.fill(); }
      g.setTransform(1, 0, 0, 1, 0, 0);
      const lum = (r, gg, b) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
      const ink = lum(255, 243, 220), out = [];
      const measure = (text, box) => {
        const [x, y, w2, h2] = box, d = g.getImageData(Math.floor((x + 3) * k), Math.floor((y + 2.6) * k), Math.ceil((w2 - 6) * k), Math.ceil((h2 - 5.2) * k)).data;
        let worst = 99; for (let i = 0; i < d.length; i += 4) worst = Math.min(worst, (ink + 0.05) / (lum(d[i], d[i + 1], d[i + 2]) + 0.05));
        out.push([text, +worst.toFixed(2)]);
      };
      for (const L of labels) if (L.box) measure(L.text, L.box);
      for (const L of missionLabels) measure(L.text, L.box);
      return out;
    }
    // harness: the insert layer flat on the painting, the physics outlined over it and the no-go boxes (rocket, gantry)
    function preview(img, lit) {
      const c = cv(W, H), g = c.getContext('2d');
      if (img && img.naturalWidth) g.drawImage(img, 0, 0, W, H); g.drawImage(cU, 0, 0);
      if (lit) { g.globalAlpha = 0.6; g.globalCompositeOperation = 'lighter'; g.drawImage(cL, 0, 0); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
      g.setTransform(k, 0, 0, k, 0, 0); g.lineWidth = 1; g.strokeStyle = 'rgba(255,60,60,0.8)';
      for (const sg of SIM.SEG) { g.beginPath(); g.moveTo(sg[0], sg[1]); g.lineTo(sg[2], sg[3]); g.stroke(); }
      for (const ci of SIM.CIRC) { g.beginPath(); g.arc(ci[0], ci[1], ci[2], 0, Math.PI * 2); g.stroke(); }
      g.strokeStyle = 'rgba(0,255,255,0.7)'; for (const bx of [ANCHORS.rocket, ANCHORS.gantry]) g.strokeRect(bx[0], bx[1], bx[2] - bx[0], bx[3] - bx[1]);
      return c.toDataURL('image/jpeg', 0.85);
    }
    return { list, G, paint, update, show, missionDone, contrast, labels, ctl, preview, canvases: { cU, cL, cI } };
  })();
  // the labels are set in the site's own Inter (shared/fonts), and painted again once it has arrived
  if (typeof FontFace !== 'undefined' && document.fonts) {
    try {
      const ff = new FontFace('ClimbInter', 'url(' + new URL('../shared/fonts/InterVariable.woff2', import.meta.url).href + ')', { weight: '100 900' });
      document.fonts.add(ff); ff.load().then(() => { if (INS_WORLD) INS.paint(); }).catch(() => {});
    } catch (_) { /* the labels fall back to the page's Inter */ }
  }

  // ============================================================
  // MERGE the static parts: one draw call per material
  // ============================================================
  for (const k in BIN) if (BIN[k].length) { const mesh = new Mesh(merge(BIN[k]), M[k]); if (k === 'clearFloor' || k === 'clearWall' || k === 'tube') mesh.renderOrder = 3; scene.add(mesh); }

  // ============================================================
  // THE PAINTED LAYER: placeholder, then the painting; shadows baked in
  // ============================================================
  function shadowLayer(W, H) {
    const c = cv(W, H), g = c.getContext('2d'), k = W / 600, BIG = 4000;
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
    const job = (draw, h, alpha, blur) => {
      g.save(); g.setTransform(k, 0, 0, k, -BIG * k, 0);
      g.shadowColor = 'rgba(0,0,0,' + alpha + ')'; g.shadowBlur = (blur != null ? blur : 2.5 + h * 0.22) * k; g.shadowOffsetX = (BIG + LX * h) * k; g.shadowOffsetY = LY * h * k;
      g.fillStyle = g.strokeStyle = '#000000'; draw(g); g.restore();
    };
    // contact first (tight, at the foot of everything), then the cast shadows
    for (const s of shadowJobs) if (s.alpha > 0) job(s.fn, 3, Math.min(0.5, s.alpha * 0.8), 3);
    for (const s of shadowJobs) if (s.alpha > 0) job(s.fn, s.h, s.alpha * 0.75, s.blur);
    for (const [x0, y0, x1, y1, h, w, a] of shadowSeg) job((c) => { c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.stroke(); }, h, a * 0.55, 3 + h * 0.18);
    return c;
  }
  let SHADOW = null;
  const pfCanvas = { c: null };
  function placeholder() {     // the grey box's flat art, until the painting arrives
    const c = cv(600, 1100), g = c.getContext('2d');
    g.fillStyle = '#132A3B'; g.fillRect(0, 0, 600, 1100);
    g.fillStyle = '#0F2230'; g.fillRect(560, 0, 40, 1100);
    g.globalAlpha = 0.16; g.lineWidth = 40; g.lineCap = 'round'; g.lineJoin = 'round';
    for (const [P, col] of [[SIM.FUEL_C, '#E8B22E'], [SIM.ORBIT_C, '#5AA2EE']]) { g.strokeStyle = col; g.beginPath(); P.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
    g.globalAlpha = 1;
    const [rx0, ry0, rx1, ry1] = ANCHORS.rocket, cx = (rx0 + rx1) / 2;
    g.fillStyle = '#1D3A52'; g.beginPath(); g.moveTo(cx, ry0); g.lineTo(cx + 16, ry0 + 50); g.lineTo(cx + 18, ry1 - 70); g.lineTo(rx1, ry1); g.lineTo(rx0, ry1); g.lineTo(cx - 18, ry1 - 70); g.lineTo(cx - 16, ry0 + 50); g.closePath(); g.fill();
    g.strokeStyle = '#2E4C66'; g.lineWidth = 3; const [gx0, gy0, gx1, gy1] = ANCHORS.gantry;
    for (const x of [gx0 + 14, gx1 - 14]) { g.beginPath(); g.moveTo(x, gy0); g.lineTo(x, gy1); g.stroke(); }
    const tg = g.createLinearGradient(0, 1040, 0, 1100); tg.addColorStop(0, 'rgba(224,87,74,0)'); tg.addColorStop(1, 'rgba(224,87,74,0.35)'); g.fillStyle = tg; g.fillRect(40, 1040, 520, 60);
    return c;
  }
  function applyBase(img, isPainting) {
    const W = isPainting ? img.naturalWidth || img.width : 600, H = isPainting ? img.naturalHeight || img.height : 1100;
    if (!SHADOW || SHADOW.width !== W) SHADOW = shadowLayer(W, H);
    const c = cv(W, H), g = c.getContext('2d');
    g.drawImage(img, 0, 0, W, H);
    g.globalCompositeOperation = 'multiply'; g.drawImage(SHADOW, 0, 0); g.globalCompositeOperation = 'source-over';
    const t = ctex(c); t.anisotropy = maxAniso;
    const old = pfMat.map; pfMat.map = t; pfMat.emissiveMap = t; pfMat.needsUpdate = true; if (old) old.dispose();
    pfCanvas.c = c;
    // the deck shows the same painting, raised, with the thrusters' shadows on it
    const d = deckTexCanvas, dg = d.getContext('2d'), k = W / 600;
    dg.clearRect(0, 0, 512, 512);
    dg.drawImage(img, DBOX[0] * k, DBOX[1] * k, DBOX[2] * k, DBOX[3] * k, 0, 0, 512, 512);
    { const vg = dg.createRadialGradient(256, 256, 180, 256, 256, 380); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(4,6,16,0.35)'); dg.fillStyle = vg; dg.fillRect(0, 0, 512, 512); }
    const s = 512 / DBOX[2];
    dg.save(); dg.setTransform(s, 0, 0, s, -DBOX[0] * s - 4000 * s, -DBOX[1] * s);
    dg.shadowColor = 'rgba(0,0,0,0.5)'; dg.fillStyle = '#000';
    for (const [x, y] of SIM.THRUSTERS) { dg.shadowBlur = 8 * s; dg.shadowOffsetX = (4000 + LX * 30) * s; dg.shadowOffsetY = LY * 30 * s; dg.beginPath(); dg.arc(x, y, 16, 0, Math.PI * 2); dg.fill(); }
    for (const x of [132, 172, 212]) { dg.shadowBlur = 4 * s; dg.shadowOffsetX = (4000 + LX * 14) * s; dg.shadowOffsetY = LY * 14 * s; dg.fillRect(x - 2, 56, 4, 44); }
    dg.restore();
    deckTex.needsUpdate = true;
  }
  applyBase(placeholder(), false);
  let painted = false;
  function tryPainting(img) {
    if (painted || !img) return;
    const go = () => { if (painted || !img.naturalWidth) return; painted = true; applyBase(img, true); };
    if (img.complete && img.naturalWidth) { (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(go); }
    else img.addEventListener('load', () => (img.decode ? img.decode().catch(() => {}) : Promise.resolve()).then(go), { once: true });
  }
  tryPainting(o.painting);

  // ============================================================
  // LIGHT
  // ============================================================
  // General illumination: warm bulbs tucked under the cabinet wall's inner edge
  // and the inlane guides. Only their light shows, in the lamp map's base layer:
  // the playfield's edges warm against the cool night painting.
  let clock = 0;          // real seconds: lights keep moving while the world waits behind a card
  const GI = [];
  {
    const along = (pts, every, lat, h) => {
      const L = laterals(pts, false); let acc = 0, next = every / 2;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i], d = Math.hypot(b[0] - a[0], b[1] - a[1]);
        while (acc + d >= next) { const u = (next - acc) / d, x = a[0] + (b[0] - a[0]) * u, y = a[1] + (b[1] - a[1]) * u; GI.push([x + L[i][2] * lat, y + L[i][3] * lat, h]); next += every; }
        acc += d;
      }
    };
    along(SIM.OUTER.slice(0, -1), 34, -3.4, WALL_H - 0.5);
    for (const gd of SIM.GUIDES) along(gd, 22, 0, GUIDE_H + 2.5);
    // (the bulbs themselves are tucked under the rails, as on a real table: what shows is their warm light on the paint)
  }
  // Flashers: domes that fire on the big moments (a ramp made, a mission taken
  // or finished, a dock) and light the playfield round them, then fade. Each
  // stands on a post the physics already has, or on the cabinet.
  const FLASH = [
    { x: SIM.RAMP.gate[0][0], y: SIM.RAMP.gate[0][1], h: 31, col: '#FF5A3C' },     // by the launch ramp
    { x: SIM.LOOP.gate[1][0], y: SIM.LOOP.gate[1][1], h: 31, col: '#4FA6FF' },     // by the loop
    { x: 574, y: 44, h: WALL_H, col: '#5CFFA8' },                                  // by the dock, on the cabinet corner
  ].map((f) => {
    const g = new Group(); g.position.set(WX(f.x), f.h, WZ(f.y)); scene.add(g);
    g.add(new Mesh(new CylinderGeometry(6.2, 6.8, 3, 20).translate(0, 1.5, 0), M.chrome));
    const mat = std({ color: new Color(f.col).multiplyScalar(0.55), emissive: new Color(f.col), emissiveIntensity: 0.25, roughness: 0.12, transparent: true, opacity: 0.9 });
    g.add(new Mesh(new SphereGeometry(7.5, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 3, 0), mat));
    return Object.assign(f, { mat, t0: -9, q: [], c: new Color(f.col) });
  });
  const fire = (ids, delay) => { for (const i of ids) FLASH[i].q.push(clock + (delay || 0)); };
  // The lamp light map: the light a lit lamp throws on the paint round it.
  const LMW = 300, LMH = 550, lmCanvas = cv(LMW, LMH), lmCtx = lmCanvas.getContext('2d'), lmBase = cv(LMW, LMH);
  PF.lampTex = ctex(lmCanvas);
  {
    const g = lmBase.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, LMW, LMH); g.globalCompositeOperation = 'lighter';
    const blob = (x, y, r, rgb, a) => { const gr = g.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, r / 2); gr.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)'); g.fillStyle = gr; g.fillRect(x / 2 - r / 2, y / 2 - r / 2, r, r); };
    for (const [x, y] of GI) blob(x, y, 54, '255,196,132', 0.17);
    for (const [x, y] of SIM.BUMPERS) blob(x, y + 6, 70, '255,176,112', 0.32);      // the bumpers' lit bodies, and their soft reflection
    // warm bulbs under the deck, where the gap under its front edge looks in: it sits on light
    for (const [x, y] of [[98, 196], [206, 186]]) blob(x, y, 110, '255,186,112', 0.85);
    blob(152, 196, 150, '255,196,132', 0.45);
    for (const [x, y] of SIM.BUMPERS) blob(x, y + 30, 46, '255,190,130', 0.12);
    PF.base = g;
  }
  for (const [x, y, r] of plasticPools) { const g = PF.base, gr = g.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, r / 2); gr.addColorStop(0, 'rgba(255,186,110,0.34)'); gr.addColorStop(1, 'rgba(255,186,110,0)'); g.fillStyle = gr; g.fillRect(x / 2 - r / 2, y / 2 - r / 2, r, r); }
  let lmSig = '';
  function drawLampMap(src) {      // src: [[x, y, r, colour Color, k], ...]
    let sig = ''; for (const L of src) sig += L[0] + ',' + L[1] + ',' + L[3].getHexString() + ',' + Math.round(L[4] * 8) + ';';
    if (sig === lmSig) return; lmSig = sig;
    const g = lmCtx; g.globalCompositeOperation = 'source-over'; g.drawImage(lmBase, 0, 0); g.globalCompositeOperation = 'lighter';
    for (const [x, y, r, c, k] of src) {
      const rgb = Math.round(c.r * 255) + ',' + Math.round(c.g * 255) + ',' + Math.round(c.b * 255);
      const gr = g.createRadialGradient(x / 2, y / 2, 0, x / 2, y / 2, r / 2); gr.addColorStop(0, 'rgba(' + rgb + ',' + (0.6 * k).toFixed(3) + ')'); gr.addColorStop(0.45, 'rgba(' + rgb + ',' + (0.22 * k).toFixed(3) + ')'); gr.addColorStop(1, 'rgba(' + rgb + ',0)');
      g.fillStyle = gr; g.fillRect(x / 2 - r / 2, y / 2 - r / 2, r, r);
    }
    PF.lampTex.needsUpdate = true;
  }
  drawLampMap([]);

  // ---------- bloom: a bright pass at half size, separable blurs at half and quarter, added back ----------
  // A high threshold and a small radius: lit lamps, bulbs, flashers and the
  // bumpers' rings bloom; the painting does not haze over (DESIGN-SYSTEM 6).
  const FX = { on: true, rt: null, h1: null, h2: null, q1: null, q2: null };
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
      }`, { tSrc: { value: null }, uTexel: { value: new Vector2() }, uThresh: { value: 1.45 } });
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
  // CAMERA: fixed, tilted, the whole table at once
  // ============================================================
  // The tilt is solved for the rect it is given: the steepest that still lets the width decide the size, within a range.
  const CAM = MODE === 'mobile' ? { pitch: 64, dist: 2600, aimY: 575, auto: [56, 74] } : { pitch: 42, dist: 2600, aimY: 585, auto: [42, 62] };   // CAM.best = [a, b] would maximise the playfield's height instead: measured, it trades too much width
  let LW = 760, LH = 600, rect = { x: 0, y: 0, w: 760, h: 600 };
  const FIT = [];
  // the playfield and its rails; the apron and the plunger's knob may run off the frame's bottom edge.
  // A phone fits the playfield as the flat table did (x 26 to 610): the wooden side rails may run off its edges.
  const FX0 = MODE === 'mobile' ? 26 : -8, FX1 = MODE === 'mobile' ? 610 : 608;
  for (const [x, y, h] of [[FX0, -16, WALL_H], [FX1, -16, WALL_H], [FX0, 1196, 7], [FX1, 1196, 7], [FX0, BB.y, BB.h1 + 10], [FX1, BB.y, BB.h1 + 10], [SIM.DOCK_P[0], SIM.DOCK_P[1] - 30, DOCK_TOP + 10]]) FIT.push(new Vector3(WX(x), h, WZ(y)));
  const proj = new Matrix4();
  let prWant = 1, prDrop = 0, slow = 0;          // prDrop: how far a slow device has stepped its resolution down
  function sizeBuffer() { renderer.setPixelRatio(Math.max(1, prWant - prDrop)); renderer.setSize(canvas.clientWidth || LW, canvas.clientHeight || LH, false); sizeFX(); }
  function layout(lw, lh, r, dpr) {
    LW = lw; LH = lh; rect = r;
    prWant = Math.min(DPR_CAP, dpr || window.devicePixelRatio || 1);
    sizeBuffer();
    const aim = new Vector3(0, 0, WZ(CAM.aimY));
    let u0, u1, v0, v1;
    const place = (deg) => {
      const p = deg * Math.PI / 180;
      camera.position.set(0, Math.sin(p) * CAM.dist, aim.z + Math.cos(p) * CAM.dist);
      camera.up.set(0, 1, 0); camera.lookAt(aim); camera.updateMatrixWorld(true);
      // the table's box, in tangent space
      u0 = 1e9; u1 = -1e9; v0 = 1e9; v1 = -1e9;
      for (const P of FIT) { const q = P.clone().applyMatrix4(camera.matrixWorldInverse); const u = q.x / -q.z, v = q.y / -q.z; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
      return (v1 - v0) / (u1 - u0);
    };
    let deg = CAM.pitch;
    const PF0 = new Vector3(0, 0, WZ(30)), PF1 = new Vector3(0, 0, WZ(1094));
    const fitK = () => Math.min((r.w - 12) / (u1 - u0), (r.h - 12) / (v1 - v0));
    const pfPx = () => { const a = PF0.clone().applyMatrix4(camera.matrixWorldInverse), b = PF1.clone().applyMatrix4(camera.matrixWorldInverse); return (a.y / -a.z - b.y / -b.z) * fitK(); };
    if (CAM.best) { let top = -1; for (let d = CAM.best[0]; d <= CAM.best[1] + 1e-6; d += 0.5) { place(d); const px = pfPx(); if (px > top) { top = px; deg = d; } } }
    else if (CAM.auto) {   // the steepest tilt that still lets the width, not the height, decide the size
      const want = (r.h - 12) / (r.w - 12); let a = CAM.auto[0], b = CAM.auto[1];
      if (place(b) <= want) deg = b; else if (place(a) >= want) deg = a;
      else { for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (place(m) < want) a = m; else b = m; } deg = a; }
    }
    place(deg); pitchUsed = deg;
    const pad = 6, k = Math.min((r.w - pad * 2) / (u1 - u0), (r.h - pad * 2) / (v1 - v0));
    const uc = (u0 + u1) / 2, vc = (v0 + v1) / 2, rcx = r.x + r.w / 2, rcy = r.y + r.h / 2;
    const left = uc - rcx / k, right = uc + (lw - rcx) / k, top = vc + rcy / k, bottom = vc - (lh - rcy) / k;
    const n = camera.near;
    proj.makePerspective(left * n, right * n, top * n, bottom * n, n, camera.far);
    camera.projectionMatrix.copy(proj); camera.projectionMatrixInverse.copy(proj).invert();
    scaleNear = k;
  }
  let scaleNear = 1, pitchUsed = 0;
  const pv = new Vector3();
  function project(x, y, h) { pv.set(WX(x), h || 0, WZ(y)).project(camera); return [(pv.x + 1) / 2 * LW, (1 - pv.y) / 2 * LH]; }

  // ============================================================
  // EACH FRAME
  // ============================================================
  const st = { frames: 0, cpu: 0, cpuMax: 0, last: 0, gaps: [], tPrev: 0 };
  let shownH = R, dropV = 0, lastX = 0, lastY = 0, lastT = -1, spinAng = 0;
  const DECK = SIM.DECK;
  function ballHeight(w) {
    if (w.phase === 'docked') return DOCK_TOP;
    if (w.phase === 'ready') return 0;
    if (w.hold === 'worm' || w.hold === 'station') return -Math.min(1, w.holdT / 0.12) * 13;
    if (w.rail >= 0) { const r = SIM.RAILS[w.rail]; return hOnRail(r, w.rs_); }
    if (inPoly(DECK, w.x, w.y)) return DECK_H;
    return 0;
  }
  // The big moments, read off the world's own counters (SIM is not asked for anything new).
  const EV = { w: null };
  function watch(w) {
    const s = w.stats, g = w.g;
    if (EV.w !== w) { Object.assign(EV, { w, ramps: s.ramps, loops: s.loops, missions: s.missions, docks: s.docks, extra: s.extraBalls, mission: !!g.mission }); return; }
    if (s.ramps > EV.ramps) fire([0]);
    if (s.loops > EV.loops) fire([1]);
    if (g.mission && !EV.mission) { fire([0, 2]); INS.show('sweep', 0.9, '#FFF4E2'); }          // a mission accepted
    if (s.missions > EV.missions) { fire([0, 1, 2]); fire([1], 0.45); INS.missionDone(); INS.show('burst', 0.7, C.green); }
    if (s.docks > EV.docks) { fire([0, 1, 2]); fire([0, 1, 2], 0.5); fire([0, 1, 2], 1.0); INS.show('sweep', 0.8, C.green); INS.show('sweep', 0.8, C.green, 0.8); }
    if (s.extraBalls > EV.extra) { fire([0, 1, 2]); fire([2], 0.45); INS.show('burst', 0.6, '#FFF4E2'); }
    Object.assign(EV, { ramps: s.ramps, loops: s.loops, missions: s.missions, docks: s.docks, extra: s.extraBalls, mission: !!g.mission });
  }
  const lampSrc = [], tmpC = new Color();
  function render(w, LS) {
    const c0 = performance.now();
    const rdt = st.tPrev ? clamp((c0 - st.tPrev) / 1000, 0, 0.1) : 0; clock += rdt;
    const t = w.t, g = w.g, dt = lastT < 0 ? 0 : clamp(t - lastT, 0, 0.1); lastT = t;
    watch(w);
    // ---- flashers: a short bright burst, then a fade; queued bursts at most twice a second ----
    for (let i = 0; i < FLASH.length; i++) {
      const f = FLASH[i];
      while (f.q.length && f.q[0] <= clock) { f.t0 = f.q.shift(); }
      const age = clock - f.t0, k = REDUCED ? (age < 0.3 ? 0.6 : 0) : (age < 0 ? 0 : Math.exp(-age / 0.16) * (age < 0.04 ? age / 0.04 : 1));
      f.mat.emissiveIntensity = 0.25 + k * 7;
      PF.pts.set([WX(f.x), WZ(f.y), 150, k * 1.6], i * 4); PF.cols.set([f.c.r, f.c.g, f.c.b], i * 3);
    }
    // ---- the ball ----
    const show = w.phase !== 'drain' && w.phase !== 'over';
    ball.visible = ballBlob.visible = show;
    ghost.visible = false;
    if (show) {
      const target = ballHeight(w), moved = Math.hypot(w.x - lastX, w.y - lastY);
      if (target >= shownH || moved > 60 || REDUCED) { shownH = target; dropV = 0; }
      else { dropV += 10900 * dt; shownH = Math.max(target, shownH - dropV * dt); if (shownH === target) dropV = 0; }
      lastX = w.x; lastY = w.y;
      ball.position.set(WX(w.x), shownH + R, WZ(w.y));
      // not while it sinks into a hole or drops into the deck's: that is meant to be out of sight
      ghost.visible = !w.hold && shownH >= 0 && !(w.rail === SIM.CHUTE.id && w.rs_ < 30);
      ghost.position.copy(ball.position);
      // its shadow on the surface under it: the deck, or the playfield below
      const onDeck = w.rail < 0 && inPoly(DECK, w.x, w.y), floor = onDeck ? DECK_H : 0, up = Math.max(0, shownH + R - floor);
      const sz = 30 + up * 0.35;
      ballBlob.position.set(WX(w.x) + LX * up, floor + 0.5, WZ(w.y) + LY * up);
      ballBlob.scale.set(sz, 1, sz * 1.08);
      ballBlob.material.opacity = clamp(0.85 - up * 0.006, 0.25, 0.85);
    }
    // ---- flippers ----
    for (let i = 0; i < flippers.length; i++) {
      const f = flippers[i];
      f.g.rotation.y = -w.fa[i]; f.blob.rotation.y = -w.fa[i];
      f.bodyMat.emissiveIntensity = w.fn[i] ? 0.08 : 0;
    }
    // ---- drop targets: they fall into the playfield and rise again, 120 ms ----
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i], want = w.drops[i] ? 1 : 0;
      if (REDUCED) d.p = want; else if (d.p < want) d.p = Math.min(want, d.p + dt / 0.12); else if (d.p > want) d.p = Math.max(want, d.p - dt / 0.12);
      d.body.position.y = -(1 - d.p) * d.depth; d.body.visible = d.p > 0.001;
      d.blob.scale.set(d.p, 1, d.p); d.blob.visible = d.p > 0.05;
    }
    // ---- standups flash when struck ----
    for (let i = 0; i < stands.length; i++) { const fl = t - w.standT[i] < 0.15 ? 1 : 0; stands[i].faceMat.emissiveIntensity = 0.12 + fl * 0.9; }
    // ---- bumpers: the cap is the level's colour; a hit lights them for 150 ms ----
    for (let n = 0; n < 6; n++) {
      const th = n >= 3, b = th ? thrustB[n - 3] : meteorB[n], i = th ? n - 3 : n, T = th ? w.thrT : w.bumpT, lv = (th ? g.thrustLv : g.bumperLv) - 1;
      if (b.lv !== lv) { b.lv = lv; b.capMat.map = b.capMat.emissiveMap = CAPS[lv]; b.capMat.needsUpdate = true; b.sideMat.color.set(BUMP_COL[lv]); b.skirtMat.color.set(BUMP_COL[lv]); }
      const fl = Math.max(0, 1 - (t - T[i]) / 0.15);
      b.bodyMat.emissiveIntensity = 1.2 + fl * 2.6; b.capMat.emissiveIntensity = 0.35 + fl * 0.6; b.glow.material.opacity = 0.32 + fl * 0.4;
      const P = th ? SIM.THRUSTERS[i] : SIM.BUMPERS[i];
      tmpC.set(BUMP_COL[lv]); PF.pts.set([WX(P[0]), WZ(P[1]), th ? 50 : 80, fl * (th ? 0 : 1.1)], (3 + n) * 4); PF.cols.set([tmpC.r, tmpC.g, tmpC.b], (3 + n) * 3);
    }
    // ---- slingshots: the face flashes when it fires ----
    for (let i = 0; i < 2; i++) { const fl = Math.max(0, 1 - (t - w.slingT[i]) / 0.12); slingFaces[i].material.emissiveIntensity = fl * 0.9; plasticMats[i].emissiveIntensity = 0.42 + fl * 0.9; }
    // ---- the spinner turns as long as it has spins left in it ----
    spinAng += (w.spinV || 0) * Math.PI * 2 * 2.2 * dt; spinner.rotation.x = spinAng;
    radar.children[1].rotation.y = REDUCED ? 0.6 : clock * 0.35;
    // ---- the plunger pulls back ----
    plunger.position.z = w.pull * 26;
    // ---- the kickback posts and the pad guard rise and fall ----
    const rise = (P, up) => { const want = up ? 1 : 0; if (REDUCED) P.p = want; else P.p += clamp(want - P.p, -dt / 0.12, dt / 0.12); P.g.position.y = -(1 - P.p) * P.h; P.g.visible = P.p > 0.001; };
    rise(posts.kick[0], g.kick[0]); rise(posts.kick[1], g.kick[1]); rise(posts.guard, g.guardT > t);
    // ---- lamps ----
    if (LS) {
      for (let i = 0; i < 10; i++) setLamp(ID.dock[i], LS.dock);
      for (let i = 0; i < 3; i++) setLamp(ID.beacons[i], LS.beacons[i]);
      if (dirty) { for (const k in I) I[k].instanceMatrix.needsUpdate = true; dirty = false; }
      INS_WORLD = w;
      drawLampMap(INS.update(w, LS, rdt));
    }
    draw();
    const c1 = performance.now(), cpu = c1 - c0;
    st.frames++; st.cpu += cpu; st.cpuMax = Math.max(st.cpuMax, cpu);
    if (st.tPrev) {
      const gap = c1 - st.tPrev; st.gaps.push(gap); if (st.gaps.length > 600) st.gaps.shift();
      // a device that keeps missing frames draws the table at a lower resolution, a quarter step at a time
      if (gap > 19.5 && gap < 80) slow++; else if (gap < 17.5 && slow > 0) slow--;
      if (slow > 90 && FX.on) { FX.on = false; slow = 0; }
      else if (slow > 90 && prWant - prDrop > 1) { prDrop += 0.25; slow = 0; sizeBuffer(); }
    }
    st.tPrev = c1;
  }
  function stats(reset) {
    const gp = st.gaps.slice().sort((a, b) => a - b), q = (f) => gp.length ? +gp[Math.min(gp.length - 1, Math.floor(gp.length * f))].toFixed(2) : 0;
    const out = { frames: st.frames, cpuAvgMs: +(st.cpu / Math.max(1, st.frames)).toFixed(2), cpuMaxMs: +st.cpuMax.toFixed(2), frameMedMs: q(0.5), frameP95Ms: q(0.95),
      calls: FX.calls, tris: FX.tris, painted, pixelRatio: renderer.getPixelRatio(), pitch: +pitchUsed.toFixed(1), bloom: FX.on };
    if (reset) { st.frames = 0; st.cpu = 0; st.cpuMax = 0; st.gaps.length = 0; st.tPrev = 0; }
    return out;
  }
  // ============================================================
  // HARNESS: how much of the ball the player can see, wherever it is.
  // The ball is drawn as flat magenta; the clear plastics and the glows are
  // left out (you see the ball through them); everything solid stays in.
  // Its visible pixels are counted against the ball drawn alone.
  // ============================================================
  function occlusionAt(x, y, h) {
    const gl = renderer.getContext(), keep = [], probe = new MeshBasicMaterial({ color: 0xFF00FF, toneMapped: false });
    scene.traverse((m) => { if (m.isMesh && m !== ball && m.material && (m.material.transparent || (Array.isArray(m.material) && m.material.some((q) => q.transparent)))) { keep.push([m, m.visible]); m.visible = false; } });
    const gv = ghost.visible; ghost.visible = false;
    const ballMat = ball.material, vis = ball.visible; ball.material = probe; ball.visible = true; ball.position.set(WX(x), h + R, WZ(y));
    const [cx, cy] = project(x, y, h + R), bw = gl.drawingBufferWidth, bh = gl.drawingBufferHeight, sx = bw / LW, sy = bh / LH;
    const rad = Math.ceil((project(x + R, y, h + R)[0] - cx) * sx * 1.6 + 4);
    const px = Math.max(0, Math.round(cx * sx) - rad), py = Math.max(0, Math.round(bh - cy * sy) - rad), pw = Math.min(bw - px, rad * 2), ph = Math.min(bh - py, rad * 2);
    const buf = new Uint8Array(Math.max(1, pw * ph * 4));
    const count = () => { gl.readPixels(px, py, pw, ph, gl.RGBA, gl.UNSIGNED_BYTE, buf); let n = 0; for (let i = 0; i < buf.length; i += 4) if (buf[i] > 200 && buf[i + 1] < 70 && buf[i + 2] > 200) n++; return n; };
    renderer.setRenderTarget(null); renderer.render(scene, camera); const seen = count();
    const others = []; scene.traverse((m) => { if ((m.isMesh || m.isInstancedMesh) && m !== ball && m.visible) { others.push(m); m.visible = false; } });
    renderer.render(scene, camera); const all = count();
    for (const m of others) m.visible = true;
    for (const [m, v] of keep) m.visible = v;
    ball.material = ballMat; ball.visible = vis; ghost.visible = gv; probe.dispose();
    return all ? seen / all : 1;
  }
  // every place the ball can be: each rail, the deck, and the playfield on a grid
  function occlusionSweep(step) {
    const out = [], st = step || 20;
    for (const r of SIM.RAILS) for (let s = 0; s <= r.L; s += st) {
      if (r === SIM.CHUTE && s < 30) continue;                    // in the deck hole, out of sight on purpose
      const p = SIM.railPos(r, s); out.push(['rail:' + r.name, Math.round(p[0]), Math.round(p[1]), occlusionAt(p[0], p[1], hOnRail(r, s))]);
    }
    for (let y = 40; y <= 1090; y += st) for (let x = 50; x <= 590; x += st) {
      const onDeck = inPoly(DECK, x, y);
      if (!onDeck && !inPoly(OUT, x, y)) continue;
      let clear = true; for (const sg of SIM.SEG) if (segDist(x, y, sg[0], sg[1], sg[2], sg[3]) < R + sg[6] - 1) { clear = false; break; }
      for (const c of SIM.CIRC) if (Math.hypot(x - c[0], y - c[1]) < R + c[2]) clear = false;
      if (!clear) continue;
      out.push([onDeck ? 'deck' : 'floor', x, y, occlusionAt(x, y, onDeck ? DECK_H : 0)]);
    }
    return out;
  }
  // ============================================================
  // HARNESS, for the measurements Ascent is compared with (nothing here changes the look):
  // every part by kind and where it stands, and the layers the plain-ground detector renders
  // ============================================================
  const measure = {
    inventory() {
      const out = [], add = (cat, x, y, what) => out.push({ cat, x, y, what });
      for (const o of INS.list) add('insert', o.x, o.y, o.shape);
      for (const L of LAMPS) add('lamp', L.x, L.y, 'jewel');
      for (const f of FLASH) add('lamp', f.x, f.y, 'flasher');
      for (const [x, y] of SIM.DRAW.posts) add('post', x, y, 'star post');
      for (const tri of SIM.SLINGS) for (const [x, y] of tri) add('post', x, y, 'sling post');
      SIM.DRAW.walls.forEach((wl, i) => { if (i) { const m = wl.pts[wl.pts.length >> 1]; add('guide', m[0], m[1], 'guide'); } });
      for (const gp of SIM.LOOP.gate) add('guide', gp[0], gp[1], 'loop rail');
      add('guide', 150, 44, 'deck rim'); add('guide', 150, 600, 'ramp wall'); add('guide', 180, 600, 'ramp wall'); add('guide', -6.5, 550, 'side rail'); add('guide', 616.5, 550, 'side rail');
      for (const [x, y] of plasticPools) add('plastic', x, y, 'plastic');
      for (const [x, y] of GI) add('gi', x, y, 'GI bulb');
      for (const f of SIM.FL) add('moving', f.px, f.py, 'flipper');
      for (const [x, y] of SIM.BUMPERS.concat(SIM.THRUSTERS)) add('moving', x, y, 'pop bumper');
      for (const T of SIM.DROPS) add('moving', T[0], T[1], 'drop target');
      for (const T of SIM.STANDS) add('moving', T[0], T[1], 'standup');
      for (const tri of SIM.SLINGS) add('moving', (tri[0][0] + tri[2][0]) / 2, (tri[0][1] + tri[2][1]) / 2, 'slingshot');
      add('moving', (SIM.SPINNER[0][0] + SIM.SPINNER[1][0]) / 2, (SIM.SPINNER[0][1] + SIM.SPINNER[1][1]) / 2, 'spinner');
      add('moving', SIM.TUBE.X[0], SIM.TUBE.Y[0], 'plunger'); add('moving', 64, 1076, 'kickback'); add('moving', 536, 1076, 'kickback'); add('moving', 300, 1090, 'pad guard'); add('moving', 478, 6, 'radar');
      for (const h of [SIM.WORM, SIM.WORM_EXIT, SIM.STATION, SIM.DECK_HOLE]) add('hole', h[0], h[1], 'hole');
      return out;
    },
    layers(mode) {
      if (!measure._vis) { measure._vis = []; scene.traverse((m) => { if (m.isMesh || m.isInstancedMesh) measure._vis.push([m, m.visible]); });
        const z = new Uint8Array(4); measure._blank = new DataTexture(z, 1, 1); measure._blank.needsUpdate = true; measure._ins = [PF.ins.uniforms.uInsU.value, PF.ins.uniforms.uInsS.value, PF.pts.slice()]; }
      for (const [m, v] of measure._vis) m.visible = mode === 'paint' ? !!m.userData.wall : mode ? (m !== ball && m !== ghost && m !== ballBlob && !(m.material && m.material.blending === AdditiveBlending) && v) : v;   // glows are light, not parts
      PF.ins.uniforms.uInsU.value = mode === 'paint' ? measure._blank : measure._ins[0]; PF.ins.uniforms.uInsS.value = mode === 'paint' ? measure._blank : measure._ins[1];
      if (mode) { lmCtx.globalCompositeOperation = 'source-over'; lmCtx.fillStyle = '#000'; lmCtx.fillRect(0, 0, LMW, LMH); PF.lampTex.needsUpdate = true; lmSig = '#'; PF.pts.fill(0); FX.on = false; }
      else { PF.pts.set(measure._ins[2]); lmSig = ''; FX.on = true; }
    },
    draw: () => draw(),
  };
  return { layout, render, project, stats, renderer, tryPainting, get painted() { return painted; }, DECK_H, RH, occlusionAt, occlusionSweep, fire, FX, INS, insertContrast: () => INS.contrast(o.painting), insertPreview: (lit) => INS.preview(o.painting, lit), CAM, measure };
}

if (typeof window !== 'undefined') {
  window.ClimbR3D = { create, PAINTING };
  window.dispatchEvent(new Event('climb-r3d'));
}
