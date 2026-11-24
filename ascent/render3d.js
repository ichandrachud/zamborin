/* ============================================================
   Ascent · the training centre in 3D · A Zamborin Game

   The world stands upright like a wall you climb; the camera faces it head
   on and follows the ball up. Each room's back wall is its painting
   (ascent/art/<room>.jpg), mapped exactly onto its 600 x 1000 rectangle, and
   every part stands out from that wall toward the player.

   This file only DRAWS. It builds the scene once from SIM's geometry
   (play.js) and, each frame, reads the world: the ball and its rail, the
   flippers, the targets, the vents, the centrifuge. It never writes to the
   world. The geometry builders, the materials, the chrome, the flippers, the
   pop bumpers, the clear tube and the hand-written bloom are climb's
   (climb/render3d.js), copied rather than shared: each game folder stands on
   its own (CONTRIBUTING).

   Units are the world's: x 0-600, y 0-3000 down the wall, z out from the wall.
     world X = x - 300,  world Z = y - 1500 (up the wall is -Z),  world Y = z.
   The camera looks straight down world -Y with screen up = -Z: head on.
   Light comes from up the wall, a little from the left, and from the player
   (DESIGN-SYSTEM 6). Static shadows are painted once into each room's wall.
   ============================================================ */
import {
  WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, InstancedMesh, BufferGeometry, Float32BufferAttribute,
  CylinderGeometry, SphereGeometry, TorusGeometry, BoxGeometry, PlaneGeometry, CircleGeometry, RingGeometry, LatheGeometry,
  MeshStandardMaterial, MeshBasicMaterial, CanvasTexture, Color, Vector2, Vector3, Matrix4, Quaternion,
  DirectionalLight, HemisphereLight, PMREMGenerator, SRGBColorSpace, AdditiveBlending, MeshPhysicalMaterial,
  DoubleSide, BackSide, RepeatWrapping, DynamicDrawUsage, ShaderMaterial, WebGLRenderTarget,
} from './assets/three-r186.min.js';
const ACES = 4, HALF_FLOAT = 1016, LINEAR = 1006;

const ART = { gym: './art/gym.jpg', pool: './art/pool.jpg', sim: './art/sim.jpg' };
const WALL_H = 40;          // the rooms' side walls stand this far out from the back wall
const GUIDE_H = 24;         // inner guides: metal bands on posts
const SLAB_H = 58;          // floors and ceilings between the rooms
const LX = 0.28, LY = 0.42; // a shadow's offset on the wall per unit of height: down the wall and a little right

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const ss = (e0, e1, x) => { const t = clamp((x - e0) / ((e1 - e0) || 1), 0, 1); return t * t * (3 - 2 * t); };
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
    for (let j = 1; j < m - 1; j++) gb.tri(ids[0], ids[j], ids[j + 1]);
  }
}
const boxProf = (hw, y0, y1, c) => { const o = c || 0; return [[o + hw, y1], [o + hw, y0], [o - hw, y0], [o - hw, y1]]; };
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
  if (o.caps) for (const i of [0, n - 1]) {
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
    const v0 = sb.v(WX(a[0]), y0, WZ(a[1]), na[0], 0, na[1]), v1 = sb.v(WX(a[0]), y1, WZ(a[1]), na[0], 0, na[1]);
    const v2 = sb.v(WX(b[0]), y1, WZ(b[1]), nb[0], 0, nb[1]), v3 = sb.v(WX(b[0]), y0, WZ(b[1]), nb[0], 0, nb[1]);
    sb.quad(v0, v1, v2, v3);
  }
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
function radialTex(stops, size) { const n = size || 128, c = cv(n, n), g = c.getContext('2d'), gr = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); for (const [o, col] of stops) gr.addColorStop(o, col); g.fillStyle = gr; g.fillRect(0, 0, n, n); return ctex(c); }
const glowTex = () => radialTex([[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(255,255,255,0.75)'], [0.45, 'rgba(255,255,255,0.22)'], [0.7, 'rgba(255,255,255,0.05)'], [1, 'rgba(255,255,255,0)']], 128);
const blobTex = () => radialTex([[0, 'rgba(0,0,0,0.75)'], [0.45, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']], 64);
function holeTex() {
  const n = 128, c = cv(n, n), g = c.getContext('2d');
  const gr = g.createRadialGradient(56, 52, 2, 64, 64, 62); gr.addColorStop(0, '#000000'); gr.addColorStop(0.75, '#0B0F17'); gr.addColorStop(0.92, '#1A2230'); gr.addColorStop(1, 'rgba(26,34,48,0)');
  g.fillStyle = gr; g.beginPath(); g.arc(64, 64, 63, 0, Math.PI * 2); g.fill(); return ctex(c);
}
// a dumbbell plate's face: cast iron, a raised rim and a chrome boss
function plateTex() {
  const n = 256, c = cv(n, n), g = c.getContext('2d');
  const gr = g.createRadialGradient(100, 92, 10, 128, 128, 128); gr.addColorStop(0, '#5A5F68'); gr.addColorStop(0.7, '#33373E'); gr.addColorStop(1, '#1C1F24');
  g.fillStyle = gr; g.fillRect(0, 0, n, n);
  g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 10; g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.stroke();
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.beginPath(); g.arc(128, 128, 70, 0, Math.PI * 2); g.fill();
  const bg = g.createRadialGradient(118, 116, 4, 128, 128, 34); bg.addColorStop(0, '#F4F6F9'); bg.addColorStop(1, '#8C939E');
  g.fillStyle = bg; g.beginPath(); g.arc(128, 128, 32, 0, Math.PI * 2); g.fill();
  return ctex(c);
}
// a target's printed face
function faceTex(kind) {
  const w = 256, h = 160, c = cv(w, h), g = c.getContext('2d');
  const F = { weight: ['#4A4F57', '#22252A', '#E8B22E'], screen: ['#1D3B2B', '#0C1A12', '#57D38C'], suit: ['#F2EEE6', '#B9B2A4', '#C8301E'], hatch: ['#F2EEE6', '#B9B2A4', '#C8301E'] }[kind];
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, F[0]); gr.addColorStop(1, F[1]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(0, 0, w, 12);
  g.fillStyle = F[2];
  if (kind === 'weight') { g.font = '800 70px Inter, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('20', w / 2, h / 2 + 6); }
  else if (kind === 'screen') { g.lineWidth = 8; g.strokeStyle = F[2]; g.beginPath(); for (let x = 20; x <= w - 20; x += 4) { const y = h / 2 + Math.sin(x * 0.09) * 30 * Math.sin(x * 0.017); if (x === 20) g.moveTo(x, y); else g.lineTo(x, y); } g.stroke(); }
  else { g.fillRect(0, h * 0.62, w, h * 0.16); }
  return ctex(c);
}
function chevronTex() {
  const n = 128, c = cv(n, n), g = c.getContext('2d'), sz = 110, x = 64, y = 64;
  const gr = g.createLinearGradient(0, 20, 0, 108); gr.addColorStop(0, '#FFFFFF'); gr.addColorStop(1, '#C8C8C8');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x + sz * 0.5, y); g.lineTo(x - sz * 0.45, y - sz * 0.5); g.lineTo(x - sz * 0.45, y - sz * 0.16); g.lineTo(x + sz * 0.02, y);
  g.lineTo(x - sz * 0.45, y + sz * 0.16); g.lineTo(x - sz * 0.45, y + sz * 0.5); g.closePath(); g.fill();
  return ctex(c);
}
function beltTex() {
  const c = cv(256, 32), g = c.getContext('2d');
  g.fillStyle = '#2A2E35'; g.fillRect(0, 0, 256, 32);
  // low-contrast ribs, wide apart: a moving stripe must not become a flicker
  for (let x = 0; x < 256; x += 64) { g.fillStyle = 'rgba(255,255,255,0.07)'; g.fillRect(x, 0, 18, 32); }
  const t = ctex(c); t.wrapS = RepeatWrapping; return t;
}

// ============================================================
// THE RENDERER
// ============================================================
export function create(o) {
  const SIM = o.SIM, MODE = o.mode, REDUCED = !!o.reduced;
  const R = SIM.K.R;
  const canvas = o.canvas;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, powerPreference: 'high-performance' });
  if (!gl) throw new Error('no webgl2');
  const renderer = new WebGLRenderer({ canvas, context: gl, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACES; renderer.toneMappingExposure = 1.05;
  const maxAniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 60, 9000);
  const DPR_CAP = 2;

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
    wire: std({ color: 0xB9C0CA, metalness: 1, roughness: 0.2, envMapIntensity: 0.6 }),
    rail: std({ color: 0xA9B0BA, metalness: 1, roughness: 0.3, envMapIntensity: 0.42 }),
    slab: std({ color: 0x3A4250, roughness: 0.62, metalness: 0.3 }),
    slabTop: std({ color: 0x55606F, roughness: 0.5, metalness: 0.35 }),
    wallSide: std({ color: 0x4A5361, roughness: 0.55, metalness: 0.35 }),
    rubber: std({ color: 0xF0ECE4, roughness: 0.5, metalness: 0 }),
    rubberRed: std({ color: 0xB0201A, roughness: 0.42, metalness: 0 }),
    white: std({ color: 0xF6F2EA, roughness: 0.22, metalness: 0 }),
    dark: std({ color: 0x10141C, roughness: 0.5 }),
    iron: std({ color: 0x2E3238, roughness: 0.45, metalness: 0.7 }),
    tube: std({ color: 0xB8D4F4, emissive: 0x24466E, emissiveIntensity: 0.4, roughness: 0.05, transparent: true, opacity: 0.24, depthWrite: false, side: DoubleSide }),
    slingTop: std({ color: 0xD8382A, roughness: 0.2, transparent: true, opacity: 0.9, emissive: 0xFFFFFF, emissiveIntensity: 0 }),
    ball: std({ color: 0xFFFFFF, metalness: 1, roughness: 0.05, envMap: ballEnv, envMapIntensity: 1.1 }),
    blob: new MeshBasicMaterial({ map: blobTex(), transparent: true, depthWrite: false, opacity: 0.75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
  };
  const GLOW = glowTex(), CHEV = chevronTex();
  const glowMat = (hex, op) => new MeshBasicMaterial({ map: GLOW, color: new Color(hex), transparent: true, opacity: op == null ? 1 : op, blending: AdditiveBlending, depthWrite: false, toneMapped: false });
  const flat = (geo) => geo.rotateX(-Math.PI / 2);
  const atPos = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  const BIN = { chrome: [], wire: [], rail: [], satin: [], gun: [], steel: [], slab: [], slabTop: [], wallSide: [], rubber: [], rubberRed: [], dark: [], iron: [], tube: [], white: [] };
  const put = (mat, geo) => { BIN[mat].push(geo); return geo; };

  // shadow casters, painted into the room each lies in: fn(g) draws in world units
  const shadowJobs = [];
  const castShadow = (fn, h, alpha, blur, y) => shadowJobs.push({ fn, h, alpha, blur, room: SIM.roomOf(y) });
  const shadowSeg = [];   // [x0, y0, x1, y1, h, width, alpha]

  // ============================================================
  // THE BACK WALLS: each room's painting, lit
  // ============================================================
  const roomMats = SIM.ROOMS.map((Rm) => {
    const mat = new MeshStandardMaterial({ color: 0xB4B4B4, roughness: 0.78, metalness: 0, emissive: 0xFFFFFF, emissiveIntensity: 0.62, envMapIntensity: 0.25 });
    const m = new Mesh(flat(new PlaneGeometry(600, 1000)), mat); m.position.set(WX(300), 0, WZ(Rm.y0 + 500)); m.renderOrder = -2; scene.add(m);
    return mat;
  });

  // ============================================================
  // WALLS, GUIDES, SLABS
  // ============================================================
  function guide(pts, w, h, mat) {
    const hw = Math.max(1.6, w / 2), top = h || GUIDE_H;
    const sg = new GB(); sweepFaces(sg, pts, () => boxProf(hw, 2, top)); put(mat || 'satin', sg.geo());
    let acc = 0, last = -1e9; const stud = (x, y) => { put('satin', placed(new CylinderGeometry(hw + 1.2, hw + 1.2, top + 1, 10), x, y, (top + 1) / 2)); };
    for (let i = 0; i < pts.length; i++) {
      if (i) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (i === 0 || i === pts.length - 1 || acc - last > 150) { stud(pts[i][0], pts[i][1]); last = acc; }
    }
    castShadow((c) => { c.lineWidth = w + 3; c.lineCap = c.lineJoin = 'round'; c.beginPath(); pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }, top, 0.45, null, pts[0][1] + 1);
  }
  for (const wl of SIM.DRAW.walls) {
    if (wl.kind === 'side') {
      // a room's structural wall: a painted steel slab with a chrome cap
      const g = new GB(); sweepFaces(g, wl.pts, () => boxProf(4, 0, WALL_H)); put('wallSide', g.geo());
      const cg = new GB(); tube3(cg, wl.pts.map((p) => [p[0], p[1], WALL_H + 1.5]), 2.6, 10, { caps: true }); put('chrome', cg.geo());
      castShadow((c) => { c.lineWidth = 10; c.lineJoin = 'round'; c.beginPath(); wl.pts.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.stroke(); }, WALL_H, 0.5, null, wl.pts[0][1] + 1);
    } else if (wl.kind === 'ceiling' || wl.kind === 'belt') continue;      // the slabs and the belt are built whole below
    else guide(wl.pts, wl.w, wl.kind === 'neck' ? 30 : wl.kind === 'chute' ? SLAB_H : GUIDE_H, wl.kind === 'neck' ? 'chrome' : 'satin');
  }
  // floors and ceilings: real slabs between the rooms, open at the drain chute and where a ramp passes through
  const rampCross = (yb) => {
    const out = [];
    for (const r of SIM.RAMPS) for (let i = 0; i < r.n; i++) if (Math.abs(r.Y[i] - yb) < 24) out.push(r.X[i]);
    if (!out.length) return null;
    return [Math.min(...out) - 34, Math.max(...out) + 34];
  };
  function slab(yb, holes) {
    const hs = holes.filter(Boolean).sort((a, b) => a[0] - b[0]), spans = []; let x = 0;
    for (const [a, b] of hs) { if (a > x) spans.push([x, a]); x = Math.max(x, b); }
    if (x < 600) spans.push([x, 600]);
    for (const [a, b] of spans) {
      const top = new GB(), side = new GB();
      prism(top, [[a, yb - 12], [b, yb - 12], [b, yb + 14], [a, yb + 14]], 0, SLAB_H, { sideGB: side });
      put('slabTop', top.geo()); put('slab', side.geo());
      const cg = new GB(); tube3(cg, [[a + 2, yb - 12, SLAB_H - 2], [b - 2, yb - 12, SLAB_H - 2]], 2.4, 8, { caps: true }); put('chrome', cg.geo());
      castShadow((c) => c.fillRect(a, yb - 12, b - a, 26), SLAB_H, 0.55, null, yb + 13);
      castShadow((c) => c.fillRect(a, yb - 12, b - a, 26), SLAB_H, 0.55, null, yb - 13);
    }
  }
  slab(1000, [[262, 338], rampCross(1000)]);
  slab(2000, [[262, 338], rampCross(2000)]);
  slab(-2, [[SIM.HATCH[0], SIM.HATCH[1]]]);
  slab(3000, [[262, 338]]);
  // the chute through each floor: a dark throat between its walls
  for (const yb of [1000, 2000, 3000]) { const m = new Mesh(flat(new PlaneGeometry(76, 30)), M.dark); m.position.set(WX(300), 0.3, WZ(yb)); scene.add(m); }

  // ---------- posts ----------
  for (const [x, y, r] of SIM.DRAW.posts) {
    put('chrome', placed(new CylinderGeometry(Math.max(2.5, r * 0.55), Math.max(2.5, r * 0.55), 32, 10), x, y, 16));
    put('rubberRed', placed(flat(new TorusGeometry(Math.max(1.5, r - 1.5), 1.8, 8, 22)), x, y, 12));
    put('chrome', placed(new CylinderGeometry(3.6, 3.6, 2.4, 6), x, y, 33.2));
    castShadow((c) => { c.beginPath(); c.arc(x, y, r + 1, 0, Math.PI * 2); c.fill(); }, 28, 0.45, null, y);
  }

  // ---------- slingshots: a plastic triangle in a white rubber band ----------
  const slingFaces = [];
  for (const S of SIM.SLINGS) {
    const tri = S.pts;
    const g = new GB(); prism(g, grow(tri, -6), 0, 20, {}); put('dark', g.geo());
    const top = new GB(); prism(top, grow(tri, -2.5), 20, 24, {});
    const tm = new Mesh(top.geo(), M.slingTop.clone()); scene.add(tm); slingFaces.push(tm);
    const band = grow(resampleClosed(tri, 6), 3.2);
    const bg = new GB(); tube3(bg, band.concat([band[0]]).map((p) => [p[0], p[1], 12]), 2.6, 8); put('rubber', bg.geo());
    for (const p of tri) { put('chrome', placed(new CylinderGeometry(2.6, 2.6, 30, 12), p[0], p[1], 15)); put('chrome', placed(new CylinderGeometry(3.4, 3.4, 2.2, 6), p[0], p[1], 31)); }
    castShadow((c) => { c.beginPath(); tri.forEach((p, i) => (i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]))); c.closePath(); c.fill(); c.lineWidth = 7; c.stroke(); }, 26, 0.5, null, tri[0][1]);
  }

  // ============================================================
  // RAILS: the wire ramps (cages of chrome rod), the clear plunger tube, the bubble line
  // ============================================================
  const railPts = (r, step) => { const out = []; for (let s = 0; s < r.L + step * 0.5; s += step) { const q = Math.min(s, r.L), p = SIM.railPos(r, q); out.push([p[0], p[1], p[2] + R, q]); } return out; };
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
    // posts down to the wall where the cage runs close to it
    acc = -1e9;
    for (let i = 0; i < pts.length; i++) {
      const [x, y, h, s] = pts[i]; if (h < 40 || s - acc < 110) continue; acc = s;
      put('chrome', placed(new CylinderGeometry(2, 2, h - rad, 8), x, y + 2, (h - rad) / 2));
      put('chrome', placed(new CylinderGeometry(4, 4, 1.6, 12), x, y + 2, 0.8));
    }
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; shadowSeg.push([a[0], a[1], b[0], b[1], (a[2] + b[2]) / 2, 30, 0.22]); }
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
  cage(SIM.RAMP_G, 0, 36);
  clearTube(SIM.RAMP_P, 0, SIM.RAMP_P.L, 19);          // the bubble line: a clear pipe the bubbles push the ball up
  cage(SIM.LOAD, 0, 30);

  // ============================================================
  // THE GYM: the treadmill, the dumbbells, the weight rack
  // ============================================================
  const belts = [];
  for (const B of SIM.BELTS) {
    const len = B.x1 - B.x0, bt = beltTex(); bt.repeat.set(len / 64, 1); bt.anisotropy = maxAniso;
    // x along the belt, out from the wall 30, 16 thick up the wall; the running surface (the box's -Z face) faces up the wall
    const deck = new Mesh(new BoxGeometry(len, 30, 16), [M.gun, M.gun, M.gun, M.gun, M.gun, std({ map: bt, roughness: 0.7, metalness: 0.1 })]);
    deck.position.set(WX((B.x0 + B.x1) / 2), 15, WZ(B.y + 8)); scene.add(deck);
    for (const x of [B.x0, B.x1]) put('chrome', placed(new CylinderGeometry(9, 9, 34, 18).rotateX(0), x, B.y + 8, 17));
    put('gun', placed(new BoxGeometry(len + 30, 8, 6), (B.x0 + B.x1) / 2, B.y + 22, 3));
    castShadow((c) => c.fillRect(B.x0 - 8, B.y - 2, len + 16, 22), 32, 0.5, null, B.y);
    belts.push({ tex: bt, B });
  }
  // dumbbells: pop bumpers whose caps are cast-iron plates
  const PLATE = plateTex();
  const bumps = SIM.BUMPERS.map(([x, y, r]) => {
    const g = new Group(); g.position.set(WX(x), 0, WZ(y)); scene.add(g);
    g.add(atPos(new Mesh(new CylinderGeometry(r * 1.12, r * 1.16, 2, 40), M.satin), 0, 1, 0));
    const bodyMat = std({ color: 0xFFF1DE, emissive: 0xFFC27A, emissiveIntensity: 0.8, roughness: 0.25 });
    const body = new Mesh(new CylinderGeometry(r * 0.62, r * 0.62, r * 0.8, 32, 1, true), bodyMat); body.position.y = 5 + r * 0.4; g.add(body);
    const ring = new Mesh(flat(new TorusGeometry(r * 0.92, Math.max(1.4, r * 0.07), 10, 40)), M.chrome); ring.position.y = R; g.add(ring);
    const capY = 5 + r * 0.8 + 2;
    const capMat = std({ map: PLATE, roughness: 0.4, metalness: 0.6 });
    const cap = new Mesh(new CylinderGeometry(r * 0.92, r * 0.92, 8, 40), [M.iron, capMat, M.iron]); cap.position.y = capY + 4; g.add(cap);
    const boss = new Mesh(new CylinderGeometry(6, 6, 10, 16), M.chrome); boss.position.y = capY + 12; g.add(boss);
    const glow = new Mesh(flat(new PlaneGeometry(r * 4, r * 4)), glowMat('#FFB070', 0.24)); glow.position.y = 0.6; g.add(glow);
    castShadow((c) => { c.beginPath(); c.arc(x, y, r * 1.05, 0, Math.PI * 2); c.fill(); }, capY + 8, 0.5, null, y);
    return { g, bodyMat, glow };
  });

  // ============================================================
  // TARGETS: the weights (drop targets), and the standups
  // ============================================================
  const FACES = { weight: faceTex('weight'), screen: faceTex('screen'), suit: faceTex('suit'), hatch: faceTex('hatch') };
  const frame3 = (T) => { let a = Math.atan2(T[3], T[2]); const zx = -Math.sin(a), zz = Math.cos(a); if (zx * T[5] + zz * T[6] < 0) a += Math.PI; return -a; };
  const drops = SIM.DROPS.map((T) => {
    const [x, y, , , half] = T;
    const g = new Group(); g.position.set(WX(x), 0, WZ(y)); g.rotation.y = frame3(T); scene.add(g);
    const len = half * 2 + 8, faceMat = std({ map: FACES.weight, roughness: 0.4, metalness: 0.4, emissive: 0xFFFFFF, emissiveMap: FACES.weight, emissiveIntensity: 0.1 });
    const body = new Group(); g.add(body);
    // head on, a target's printed face is the one toward the player (+Y)
    body.add(atPos(new Mesh(new BoxGeometry(len, 30, 10), [M.iron, M.iron, faceMat, M.iron, M.iron, M.iron]), 0, 16, 0));
    castShadow((c) => { c.save(); c.translate(x, y); c.rotate(Math.atan2(T[3], T[2])); c.fillRect(-half - 6, -6, half * 2 + 12, 12); c.restore(); }, 1, 0.6, null, y);
    return { g, body, p: 1, depth: 34 };
  });
  const stands = SIM.STANDS.map((T) => {
    const [x, y, , , half, , , kind, rad] = T;
    const g = new Group(); g.position.set(WX(x), 0, WZ(y)); g.rotation.y = frame3(T); scene.add(g);
    const len = half * 2 + rad * 2, faceMat = std({ map: FACES[kind], roughness: 0.25, emissive: 0xFFFFFF, emissiveMap: FACES[kind], emissiveIntensity: kind === 'screen' ? 0.55 : 0.15 });
    if (kind === 'hatch') {
      const hatch = new Mesh(new CylinderGeometry(rad + 3, rad + 5, 14, 24), [M.white, faceMat, M.white]); hatch.position.y = 7; g.add(hatch);
    } else if (kind === 'screen') {
      // a pane of green glass standing off the painted screen: the painting shows through it, and it glows when struck
      const glass = std({ color: 0x57D38C, emissive: 0x57D38C, emissiveIntensity: 0.12, roughness: 0.05, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false });
      const face = new Mesh(new BoxGeometry(34, 18, 12), glass); face.position.set(0, 10, 2); face.renderOrder = 3; g.add(face);
      const rim = new Mesh(new BoxGeometry(36, 2, 3), M.gun); rim.position.set(0, 19, 8); g.add(rim);
      castShadow((c) => { c.fillRect(x - 18, y - 7, 36, 14); }, 12, 0.25, null, y);
      return { faceMat: glass, base: 0.12, gain: 1.4 };
    } else {
      const face = new Mesh(new BoxGeometry(len, 22, rad * 1.4), [M.gun, M.gun, faceMat, M.gun, M.gun, M.gun]); face.position.set(0, 14, 0); g.add(face);
    }
    castShadow((c) => { c.save(); c.translate(x, y); c.fillRect(-len / 2 - 3, -rad - 2, len + 6, rad * 2 + 4); c.restore(); }, 24, 0.4, null, y);
    return { faceMat, base: 0.15, gain: 0.6 };
  });

  // ============================================================
  // SAUCERS: the oxygen canisters (a tank over a cup), the simulator capsule's hatch
  // ============================================================
  const HOLE = holeTex();
  const decal = (tex, x, y, r, h) => { const m = new Mesh(flat(new CircleGeometry(r, 40)), new MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })); m.position.set(WX(x), (h || 0) + 0.25, WZ(y)); scene.add(m); return m; };
  const cans = SIM.SAUCERS.map((s) => {
    decal(HOLE, s.x, s.y, 19); put('chrome', placed(flat(new TorusGeometry(19.5, 2.2, 8, 36)), s.x, s.y, 1));
    const out = { s };
    if (s.kind === 'can') {
      // the tank: green cylinder lying up the wall, a dome at each end, a lit band that fills as it refills
      const g = new Group(); g.position.set(WX(s.x), 14, WZ(s.y - 30)); scene.add(g);
      const tankMat = std({ color: 0x2F8F68, roughness: 0.28, metalness: 0.35 });
      const body = new Mesh(new CylinderGeometry(12, 12, 34, 24).rotateX(Math.PI / 2), tankMat); g.add(body);
      for (const d of [-1, 1]) { const dome = new Mesh(new SphereGeometry(12, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(d * Math.PI / 2), tankMat); dome.position.z = d * 17; g.add(dome); }
      const valve = new Mesh(new CylinderGeometry(4, 4, 8, 12).rotateX(Math.PI / 2), M.chrome); valve.position.z = -31; g.add(valve);
      const bandMat = std({ color: 0xF4F1E8, emissive: 0x9CF2C8, emissiveIntensity: 0, roughness: 0.3 });
      const band = new Mesh(new CylinderGeometry(12.6, 12.6, 7, 24, 1, true).rotateX(Math.PI / 2), bandMat); g.add(band);
      const glow = new Mesh(flat(new PlaneGeometry(90, 90)), glowMat('#7FF2BE', 0)); glow.position.set(WX(s.x), 2, WZ(s.y - 8)); scene.add(glow);
      castShadow((c) => c.fillRect(s.x - 13, s.y - 60, 26, 60), 26, 0.5, null, s.y);
      Object.assign(out, { g, bandMat, glow, lit: -1 });
    } else {
      const glow = new Mesh(flat(new PlaneGeometry(70, 70)), glowMat('#FFD27A', 0.25)); glow.position.set(WX(s.x), 1.2, WZ(s.y)); scene.add(glow);
      Object.assign(out, { glow });
    }
    return out;
  });

  // ============================================================
  // THE NECKS: chevron lamps pointing up into each, lit steady
  // ============================================================
  const chevMat = new MeshBasicMaterial({ map: CHEV, color: new Color('#FFE9B8').multiplyScalar(1.35), transparent: true, opacity: 0.9, depthWrite: false, toneMapped: false, alphaTest: 0.05 });
  for (const N of SIM.NECKS) for (let k = 0; k < 3; k++) {
    const m = new Mesh(flat(new PlaneGeometry(26, 26)), chevMat); m.position.set(WX(N.cx), 0.4, WZ(N.y0 + N.bot + 30 + k * 30)); m.rotation.y = Math.PI / 2; scene.add(m);
  }

  // ============================================================
  // THE POOL: water, bubbles
  // ============================================================
  const W0 = SIM.WATER;
  const waterMat = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false,
    uniforms: { uT: { value: 0 }, uTop: { value: WZ(W0.y0) } },
    vertexShader: 'varying vec3 vP; void main() { vP = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vP, 1.0); }',
    fragmentShader: `uniform float uT; uniform float uTop; varying vec3 vP;
      void main() {
        // a gently moving surface: slow, low swell
        float surf = uTop + 3.0 * sin(vP.x * 0.025 + uT * 0.55) + 1.6 * sin(vP.x * 0.061 - uT * 0.8);
        if (vP.z < surf) discard;
        float d = vP.z - surf;
        float rim = exp(-d * 0.35) * 0.22;
        float ca = 0.04 * sin(vP.x * 0.045 + vP.z * 0.03 + uT * 0.35) * sin(vP.x * 0.021 - vP.z * 0.05 - uT * 0.27);
        vec3 col = mix(vec3(0.20, 0.62, 0.78), vec3(0.05, 0.32, 0.52), clamp(d / 460.0, 0.0, 1.0));
        gl_FragColor = vec4(col + rim + ca, 0.26 + 0.12 * clamp(d / 460.0, 0.0, 1.0));
      }`,
  });
  const water = new Mesh(flat(new PlaneGeometry(W0.x1 - W0.x0, W0.y1 - W0.y0 + 12)), waterMat);
  water.position.set(WX((W0.x0 + W0.x1) / 2), 150, WZ((W0.y0 + W0.y1) / 2 - 6)); water.renderOrder = 6; scene.add(water);
  // bubbles: slow, small, rising in the two columns and up the bubble line
  const NB = 140, bubMat = new MeshBasicMaterial({ color: new Color('#DFF6FF'), transparent: true, opacity: 0.42, depthWrite: false });
  const bubbles = new InstancedMesh(new SphereGeometry(1, 8, 6), bubMat, NB); bubbles.instanceMatrix.setUsage(DynamicDrawUsage); bubbles.frustumCulled = false; bubbles.renderOrder = 5; scene.add(bubbles);
  const BUB = Array.from({ length: NB }, (_, i) => ({ col: i % 7 === 6 ? 2 : i % 2, u: Math.random(), x: Math.random(), sz: 1.6 + Math.random() * 3, sp: 0.6 + Math.random() * 0.6 }));
  const bm = new Matrix4(), bq = new Quaternion(), bs = new Vector3(), bpv = new Vector3();

  // ============================================================
  // THE SIMULATOR HALL: the centrifuge, its lamps, the g gauge
  // ============================================================
  const CF = SIM.CF;
  const arm = new Group(); arm.position.set(WX(CF.hx), 0, WZ(CF.hy)); scene.add(arm);
  {
    const armMat = std({ color: 0xD9DDE3, roughness: 0.3, metalness: 0.55 });
    // a girder from the hub to the cup, in front of the ball's plane
    const beam = new Mesh(new BoxGeometry(CF.A - 34, 10, 26), armMat); beam.position.set((CF.A - 34) / 2 + 26, 44, 0); arm.add(beam);
    const stripe = new Mesh(new BoxGeometry(CF.A - 60, 10.6, 7), std({ color: 0xE8B22E, roughness: 0.35, metalness: 0.2 })); stripe.position.set((CF.A - 34) / 2 + 26, 44.2, 0); arm.add(stripe);
    for (const zz of [-11, 11]) { const lip = new Mesh(new BoxGeometry(CF.A - 40, 3, 3), M.chrome); lip.position.set((CF.A - 34) / 2 + 26, 49.5, zz); arm.add(lip); }
    const cw = new Mesh(new BoxGeometry(70, 14, 30), M.gun); cw.position.set(-62, 44, 0); arm.add(cw);
    const cwb = new Mesh(new BoxGeometry(46, 10, 14), armMat); cwb.position.set(-22, 44, 0); arm.add(cwb);
    // the cup: a gondola ring the ball sits in, on a short strut from the arm
    const cup = new Group(); cup.position.set(CF.A, 0, 0); arm.add(cup);
    cup.add(atPos(new Mesh(flat(new TorusGeometry(R + 5, 4, 12, 36)), M.chrome), 0, R, 0));
    cup.add(atPos(new Mesh(flat(new TorusGeometry(R + 5, 2.4, 10, 36)), std({ color: 0xE8B22E, roughness: 0.35 })), 0, R + 9, 0));
    cup.add(atPos(new Mesh(new CylinderGeometry(R + 8, R + 10, 4, 32), M.gun), 0, 2, 0));
    const strut = new Mesh(new CylinderGeometry(3, 3, 30, 10), M.chrome); strut.position.set(-12, 30, 0); strut.rotation.z = 0.6; cup.add(strut);
    const hub = new Mesh(new CylinderGeometry(34, 38, 12, 40), M.chrome); hub.position.y = 50; arm.add(hub);
    const hubCap = new Mesh(new CylinderGeometry(16, 16, 6, 24), M.gun); hubCap.position.y = 58; arm.add(hubCap);
  }
  const cfLamps = new InstancedMesh(flat(new PlaneGeometry(2, 2)), glowMat('#FFB84A', 1), 16); cfLamps.frustumCulled = false; cfLamps.renderOrder = 2; scene.add(cfLamps);
  for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8; bm.compose(bpv.set(WX(CF.hx + Math.cos(a) * 194), 1, WZ(CF.hy + Math.sin(a) * 194)), bq.identity(), bs.set(16, 1, 16)); cfLamps.setMatrixAt(i, bm); }
  cfLamps.instanceMatrix.needsUpdate = true;
  const gauge = new Group(); gauge.position.set(WX(538), 3, WZ(157)); scene.add(gauge);
  { const nd = new Mesh(new BoxGeometry(36, 2, 3), std({ color: 0xE0574A, roughness: 0.3, emissive: 0x401008 })); nd.position.x = 16; gauge.add(nd);
    gauge.add(new Mesh(new CylinderGeometry(5, 5, 4, 16), M.chrome)); }
  // a cable from the pool's crane to the hanging suit (the suit is painted; the ball glances off it)
  { const g = new GB(); tube3(g, [[300, 1080, 6], [300, 1290, 6]], 1.4, 6); put('gun', g.geo()); }

  // ============================================================
  // MOVING PARTS: flippers, the plunger, the ball
  // ============================================================
  const flippers = SIM.FL.map((f) => {
    const k = Math.asin((f.r1 - f.r2) / f.len), out = [];
    for (let j = 0; j <= 14; j++) { const a = Math.PI / 2 + k + (Math.PI - 2 * k) * j / 14; out.push([Math.cos(a) * f.r1, Math.sin(a) * f.r1]); }
    for (let j = 0; j <= 10; j++) { const a = -Math.PI / 2 - k + (Math.PI + 2 * k) * j / 10; out.push([f.len + Math.cos(a) * f.r2, Math.sin(a) * f.r2]); }
    const shape = out.map((p) => [p[0] + 300, p[1] + 1500]);
    const g = new Group(); g.position.set(WX(f.px), 0, WZ(f.py)); scene.add(g);
    const bodyMat = std({ color: 0xF6F2EA, roughness: 0.2, emissive: 0xFFFFFF, emissiveIntensity: 0 });
    const bg = new GB(); prism(bg, grow(shape, -5), 3, 21, { smooth: true }); g.add(new Mesh(bg.geo(), bodyMat));
    const rb = grow(shape, -3.2); const rg = new GB(); tube3(rg, rb.concat([rb[0]]).map((p) => [p[0], p[1], 12]), 3.2, 8); g.add(new Mesh(rg.geo(), M.rubberRed));
    const cap = new Mesh(new CylinderGeometry(6, 6.5, 3, 24), M.chrome); cap.position.y = 22.5; g.add(cap);
    const blob = new Group(); blob.position.set(WX(f.px) + LX * 12, 0.45, WZ(f.py) + LY * 12); scene.add(blob);
    const bmh = new Mesh(flat(new PlaneGeometry(f.len + 44, 44)), M.blob); bmh.position.x = f.len / 2; blob.add(bmh);
    put('satin', placed(new CylinderGeometry(9, 9, 1.4, 20), f.px, f.py, 0.7));
    return { g, blob, bodyMat };
  });
  const plunger = new Group(); scene.add(plunger);
  {
    const x = SIM.TUBE.X[0], y0 = SIM.TUBE.Y[0] + R + 1;
    const tip = new Mesh(new CylinderGeometry(9, 9, 6, 20).rotateX(Math.PI / 2), M.dark); tip.position.set(WX(x), R, WZ(y0 + 3)); plunger.add(tip);
    const rod = new Mesh(new CylinderGeometry(2.6, 2.6, 40, 10).rotateX(Math.PI / 2), M.chrome); rod.position.set(WX(x), R, WZ(y0 + 24)); plunger.add(rod);
    const sp = new GB(); const coil = []; for (let k = 0; k <= 90; k++) { const t = k / 90, a = t * Math.PI * 2 * 7; coil.push([x + Math.cos(a) * 6, y0 + 6 + t * 22, R + Math.sin(a) * 6]); }
    tube3(sp, coil, 1.1, 5); plunger.add(new Mesh(sp.geo(), M.chrome));
  }
  const ball = new Mesh(new SphereGeometry(R, 40, 28), M.ball); scene.add(ball);
  const ghostTex = radialTex([[0, '#FFFFFF'], [0.6, '#D9E2EE'], [0.85, '#AEB9C8'], [1, '#8E9AAC']], 64);
  const ghost = new Mesh(ball.geometry, new MeshBasicMaterial({ map: ghostTex, color: 0xF4F8FF, transparent: true, opacity: 0.85, depthWrite: false, depthFunc: 6, toneMapped: false }));
  ghost.renderOrder = 10; scene.add(ghost);
  const ballBlob = new Mesh(flat(new PlaneGeometry(1, 1)), M.blob.clone()); scene.add(ballBlob);

  // ============================================================
  // MERGE the static parts: one draw call per material
  // ============================================================
  for (const k in BIN) if (BIN[k].length) { const mesh = new Mesh(merge(BIN[k]), M[k]); if (k === 'tube') mesh.renderOrder = 3; scene.add(mesh); }

  // ============================================================
  // THE PAINTED WALLS: placeholder, then the painting; shadows baked in
  // ============================================================
  const PX = 1117 / 600;
  function shadowLayer(room, W, H) {
    const c = cv(W, H), g = c.getContext('2d'), k = W / 600, BIG = 4000, y0 = SIM.ROOMS[room].y0;
    g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, W, H);
    const job = (draw, h, alpha, blur) => {
      g.save(); g.setTransform(k, 0, 0, k, -BIG * k, -y0 * k);
      g.shadowColor = 'rgba(0,0,0,' + alpha + ')'; g.shadowBlur = (blur != null ? blur : 2.5 + h * 0.22) * k; g.shadowOffsetX = (BIG + LX * h) * k; g.shadowOffsetY = LY * h * k;
      g.fillStyle = g.strokeStyle = '#000000'; draw(g); g.restore();
    };
    const mine = shadowJobs.filter((s) => s.room === room);
    for (const s of mine) job(s.fn, 3, Math.min(0.5, s.alpha * 0.8), 3);
    for (const s of mine) job(s.fn, s.h, s.alpha * 0.75, s.blur);
    for (const [x0, y0s, x1, y1, h, w, a] of shadowSeg) if (SIM.roomOf((y0s + y1) / 2) === room) job((cc) => { cc.lineWidth = w; cc.lineCap = 'round'; cc.beginPath(); cc.moveTo(x0, y0s); cc.lineTo(x1, y1); cc.stroke(); }, h, a * 0.55, 3 + h * 0.18);
    return c;
  }
  function placeholder(room) {
    const c = cv(300, 500), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 500);
    const tone = [['#E9DDBF', '#7FB3BE'], ['#E9E2D0', '#2F8FB0'], ['#33465E', '#1D2838']][room];
    gr.addColorStop(0, tone[0]); gr.addColorStop(1, tone[1]); g.fillStyle = gr; g.fillRect(0, 0, 300, 500);
    return c;
  }
  const painted = [false, false, false];
  function applyBase(room, img) {
    const isP = !!img;
    const W = isP ? 1117 : 300, H = isP ? 1862 : 500;
    const c = cv(W, H), g = c.getContext('2d');
    g.drawImage(isP ? img : placeholder(room), 0, 0, W, H);
    g.globalCompositeOperation = 'multiply'; g.drawImage(shadowLayer(room, W, H), 0, 0); g.globalCompositeOperation = 'source-over';
    const t = ctex(c); t.anisotropy = maxAniso;
    const mat = roomMats[room], old = mat.map; mat.map = t; mat.emissiveMap = t; mat.needsUpdate = true; if (old) old.dispose();
  }
  SIM.ROOMS.forEach((Rm, i) => applyBase(i, null));
  // the paintings, nearest room first: the gym is where a run starts
  const order = [0, 1, 2];
  for (const i of order) {
    const im = new Image(); try { im.fetchPriority = i === 0 ? 'high' : 'low'; } catch (_) {} im.decoding = 'async';
    im.onload = () => { (im.decode ? im.decode().catch(() => {}) : Promise.resolve()).then(() => { applyBase(i, im); painted[i] = true; }); };
    im.src = new URL(ART[SIM.ROOMS[i].key], import.meta.url).href;
  }

  // ============================================================
  // BLOOM: a bright pass at half size, separable blurs, added back (climb's, tight)
  // ============================================================
  let clock = 0;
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
      }`, { tSrc: { value: null }, uTexel: { value: new Vector2() }, uThresh: { value: 1.55 } });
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
      }`, { tScene: { value: null }, tB1: { value: null }, tB2: { value: null }, uK: { value: 0.7 } }, true);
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
  // CAMERA: head on, following the climb
  // ============================================================
  // play.js decides where the camera looks (cy, the world y at the centre of
  // the play rect) and how much of the wall it spans (span, world units tall
  // at the wall). The frustum is set off centre so the wall's point (300, cy)
  // lands in the middle of the play rect, wherever that rect is in the frame.
  let LW = 760, LH = 600, rect = { x: 0, y: 0, w: 760, h: 600 }, view = { cy: 2500, span: 900, cx: 300 };
  const FOV = 30 * Math.PI / 180;
  let prWant = 1, prDrop = 0, slow = 0;
  function sizeBuffer() { renderer.setPixelRatio(Math.max(1, prWant - prDrop)); renderer.setSize(canvas.clientWidth || LW, canvas.clientHeight || LH, false); sizeFX(); }
  function layout(lw, lh, r, dpr) { LW = lw; LH = lh; rect = r; prWant = Math.min(DPR_CAP, dpr || window.devicePixelRatio || 1); sizeBuffer(); placeCamera(); }
  const proj = new Matrix4();
  function placeCamera() {
    const span = view.span, k = rect.h / span;                // pixels per unit at the wall
    const D = (span / 2) / Math.tan(FOV / 2);                  // the camera's distance from the wall
    camera.position.set(WX(view.cx), D, WZ(view.cy)); camera.up.set(0, 0, -1); camera.lookAt(WX(view.cx), 0, WZ(view.cy)); camera.updateMatrixWorld(true);
    const n = camera.near, rcx = rect.x + rect.w / 2, rcy = rect.y + rect.h / 2, s = n / D / k;
    proj.makePerspective(-rcx * s, (LW - rcx) * s, rcy * s, -(LH - rcy) * s, n, camera.far);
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
  const tmpC = new Color();
  function render(w, v) {
    const c0 = performance.now();
    const rdt = st.tPrev ? clamp((c0 - st.tPrev) / 1000, 0, 0.1) : 0; clock += rdt;
    const t = w.t, dt = lastT < 0 ? 0 : clamp(t - lastT, 0, 0.1); lastT = t;
    if (v) setView(v);
    // ---- the ball ----
    const show = w.phase !== 'drain' && w.phase !== 'over' && !(w.phase === 'won' && w.y < -100);
    ball.visible = ballBlob.visible = show; ghost.visible = false;
    if (show) {
      let h = R;
      if (w.rail >= 0) h = (w.z || 0) + R;
      else if (w.hold >= 0) h = R - Math.min(1, w.holdT / 0.12) * 10;
      ball.position.set(WX(w.x), h, WZ(w.y));
      ghost.visible = w.hold < 0; ghost.position.copy(ball.position);
      const up = Math.max(0, h - R), sz = 30 + up * 0.35;
      ballBlob.position.set(WX(w.x) + LX * up, 0.5, WZ(w.y) + LY * up); ballBlob.scale.set(sz, 1, sz * 1.08);
      ballBlob.material.opacity = clamp(0.8 - up * 0.006, 0.2, 0.8);
    }
    // ---- flippers: the live ones a touch brighter ----
    for (let i = 0; i < flippers.length; i++) { const f = flippers[i]; f.g.rotation.y = -w.fa[i]; f.blob.rotation.y = -w.fa[i]; f.bodyMat.emissiveIntensity = w.fn[i] ? 0.08 : 0; }
    // ---- the weights drop into the wall and come back out ----
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i], want = w.drops[i] ? 1 : 0;
      if (REDUCED) d.p = want; else if (d.p < want) d.p = Math.min(want, d.p + dt / 0.12); else if (d.p > want) d.p = Math.max(want, d.p - dt / 0.12);
      d.body.position.y = -(1 - d.p) * d.depth; d.body.visible = d.p > 0.001;
    }
    // ---- standups: a soft pulse when struck (a fade up and down, never a blink) ----
    for (let i = 0; i < stands.length; i++) { const a = t - w.standT[i], k = a >= 0 && a < 0.5 ? Math.sin(Math.PI * a / 0.5) : 0; stands[i].faceMat.emissiveIntensity = stands[i].base + (REDUCED ? 0 : k * stands[i].gain); }
    // ---- dumbbells: a soft pulse when hit ----
    for (let i = 0; i < bumps.length; i++) { const a = t - w.bumpT[i], k = a >= 0 && a < 0.45 ? Math.sin(Math.PI * a / 0.45) : 0; bumps[i].bodyMat.emissiveIntensity = 0.8 + (REDUCED ? 0 : k * 1.2); bumps[i].glow.material.opacity = 0.24 + (REDUCED ? 0 : k * 0.25); }
    for (let i = 0; i < 2 * 3; i++) { const a = t - w.slingT[i], k = a >= 0 && a < 0.35 ? Math.sin(Math.PI * a / 0.35) : 0; if (slingFaces[i]) slingFaces[i].material.emissiveIntensity = REDUCED ? 0 : k * 0.45; }
    // ---- the treadmill runs ----
    for (const b of belts) b.tex.offset.x = (b.tex.offset.x - b.B.v * dt / 64) % 1;
    // ---- canisters: lit, or refilling (the band fills over the 30 s) ----
    for (const c of cans) {
      if (c.s.kind === 'scoop') continue;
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
      if (b.col < 2) { const V = SIM.VENTS[b.col]; x0 = V.x0 + 10; x1 = V.x1 - 10; y0 = Math.min(V.y1, 1950); y1 = SIM.WATER.y0 + 4; on = SIM.ventOn(w, b.col); }
      else { x0 = 0; x1 = 0; y0 = 0; y1 = 0; on = true; }
      const speed = (on ? 0.32 : 0.07) * b.sp;          // slow either way: a burst is a stronger stream, not a fast one
      b.u = (b.u + speed * rdt * (REDUCED ? 0.3 : 1)) % 1;
      let px, py, ph;
      if (b.col < 2) { px = x0 + (x1 - x0) * (b.x + 0.06 * Math.sin(clock * 1.3 + i)); py = y0 + (y1 - y0) * b.u; ph = R; }
      else { const r = SIM.RAMP_P, p = SIM.railPos(r, r.L * b.u); px = p[0] + (b.x - 0.5) * 22; py = p[1]; ph = p[2] + R + (Math.sin(i) * 8); }
      const sz = b.sz * (b.col < 2 ? (on ? 1 : 0.6) : 0.8);
      bm.compose(bpv.set(WX(px), ph, WZ(py)), bq.identity(), bs.set(sz, sz, sz)); bubbles.setMatrixAt(i, bm);
    }
    bubbles.instanceMatrix.needsUpdate = true;
    // ---- the centrifuge: its arm, the lamps round it, the gauge ----
    arm.rotation.y = w.cfA;
    const spinning = w.phase === 'spin' || w.phase === 'thrown' || w.phase === 'won';
    beat = clamp(beat + (spinning ? rdt / 0.6 : -rdt / 1.2), 0, 1);
    const near = Math.max(0, 1 - Math.abs(SIM.wrapA(w.cfA - CF.loadAng)) / (SIM.K.CF_WIN * Math.PI / 180 * 2.5));
    cfLamps.material.opacity = 0.18 + 0.12 * near + 0.5 * beat;
    gauge.rotation.y = -(2.4 - 2.6 * clamp((w.cfW || 0) / (2 * Math.PI * SIM.K.CF_TURNS), 0, 1));
    // ---- the plunger pulls back ----
    plunger.position.z = w.pull * 26;
    draw();
    const c1 = performance.now(), cpu = c1 - c0;
    st.frames++; st.cpu += cpu; st.cpuMax = Math.max(st.cpuMax, cpu);
    if (st.tPrev) {
      const gap = c1 - st.tPrev; st.gaps.push(gap); if (st.gaps.length > 600) st.gaps.shift();
      if (gap > 19.5 && gap < 80) slow++; else if (gap < 17.5 && slow > 0) slow--;
      if (slow > 90 && FX.on) { FX.on = false; slow = 0; }
      else if (slow > 90 && prWant - prDrop > 1) { prDrop += 0.25; slow = 0; sizeBuffer(); }
    }
    st.tPrev = c1;
  }
  function stats(reset) {
    const gp = st.gaps.slice().sort((a, b) => a - b), q = (f) => gp.length ? +gp[Math.min(gp.length - 1, Math.floor(gp.length * f))].toFixed(2) : 0;
    const out = { frames: st.frames, cpuAvgMs: +(st.cpu / Math.max(1, st.frames)).toFixed(2), cpuMaxMs: +st.cpuMax.toFixed(2), frameMedMs: q(0.5), frameP95Ms: q(0.95),
      calls: FX.calls, tris: FX.tris, painted: painted.slice(), pixelRatio: renderer.getPixelRatio(), bloom: FX.on };
    if (reset) { st.frames = 0; st.cpu = 0; st.cpuMax = 0; st.gaps.length = 0; st.tPrev = 0; }
    return out;
  }
  return { layout, render, project, stats, renderer, setView, FX, get painted() { return painted.slice(); }, get view() { return Object.assign({}, view); } };
}

if (typeof window !== 'undefined') {
  window.AscentR3D = { create };
  window.dispatchEvent(new Event('ascent-r3d'));
}
