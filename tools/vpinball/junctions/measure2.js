// PASS 2's MEASURES (junction-draw, 2026-12-10), run in the drawing tool's page (jshot.mjs measure). A drawing aid, not the game.
//  hmap     the scene's top surface over a box: every visible solid triangle laid onto a grid (its faces and its edges), the
//           highest kept. Glass and glows (transparent under 0.5) are left out: they hide nothing.
//  hidden   what the junction hides from a camera: each place a ball can be in the upper room near the join (bare floor, the
//           ball's centre 15 over it; the flippers' tops), traced toward the camera through the height map; hidden when
//           something stands over the line. Counted with the junction and without it (the scene carved): the difference is
//           the junction's.
//  walls    the side walls' line and profile along the table: the height across the band outside the play line, each row
//           against the row 4 before it; the step across the join against the steps elsewhere.
//  phonePx  the door's and its counting lamps' size on the phone, in CSS pixels, through the phone's own camera.
import * as T from '/lacerta/assets/three-r186.min.js';

const v = new T.Vector3();
const skip = (o) => { if (o.userData && o.userData.decal) return true; const m = Array.isArray(o.material) ? o.material[0] : o.material; if (!m || m.visible === false) return true;
  if (m.blending === T.AdditiveBlending) return true; if (m.transparent && m.opacity < 0.5 && !SOLID.on) return true; if (m.colorWrite === false) return true; return false; };
// SOLID.on: the ball's map, not the eye's: glass stops a ball though it hides nothing (set it round an hmap call)
export const SOLID = { on: false };
const visibleUp = (o) => { let p = o; while (p) { if (p.visible === false) return false; p = p.parent; } return true; };

export function hmap(scene, x0, x1, y0, y1, res, only) {
  const W = Math.ceil((x1 - x0) / res), H = Math.ceil((y1 - y0) / res), h = new Float32Array(W * H).fill(-1);
  const put = (x, y, z) => { const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res); if (i < 0 || j < 0 || i >= W || j >= H) return; const k = j * W + i; if (z > h[k]) h[k] = z; };
  scene.updateMatrixWorld(true);       // (a part built since the last frame has stale parents: without this a door's lid sat at the world's origin)
  const list = []; scene.traverse((o) => { if (!(o.isMesh || o.isInstancedMesh) || !o.geometry || !o.geometry.attributes.position) return; if (!visibleUp(o) || skip(o)) return; if (only && !only(o)) return; list.push(o); });
  const tri = (a, b, c) => {
    const bx0 = Math.min(a[0], b[0], c[0]), bx1 = Math.max(a[0], b[0], c[0]), by0 = Math.min(a[1], b[1], c[1]), by1 = Math.max(a[1], b[1], c[1]);
    if (bx1 < x0 || bx0 > x1 || by1 < y0 || by0 > y1) return;
    // the edges (a wall's top, a thin rail): sampled every half cell
    for (const [p, q] of [[a, b], [b, c], [c, a]]) { const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.ceil(L / (res / 2)));
      for (let s = 0; s <= n; s++) { const t = s / n; put(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t); } }
    const den = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(den) < 1e-6) return;
    const i0 = Math.max(0, Math.floor((bx0 - x0) / res)), i1 = Math.min(W - 1, Math.floor((bx1 - x0) / res)), j0 = Math.max(0, Math.floor((by0 - y0) / res)), j1 = Math.min(H - 1, Math.floor((by1 - y0) / res));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const px = x0 + (i + 0.5) * res, py = y0 + (j + 0.5) * res;
      const l1 = ((b[1] - c[1]) * (px - c[0]) + (c[0] - b[0]) * (py - c[1])) / den, l2 = ((c[1] - a[1]) * (px - c[0]) + (a[0] - c[0]) * (py - c[1])) / den, l3 = 1 - l1 - l2;
      if (l1 < -1e-4 || l2 < -1e-4 || l3 < -1e-4) continue; const z = l1 * a[2] + l2 * b[2] + l3 * c[2], k = j * W + i; if (z > h[k]) h[k] = z; }
  };
  for (const o of list) {
    const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox(); o.updateMatrixWorld(true);
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count;
    const mats = []; if (o.isInstancedMesh) { const m = new T.Matrix4(); for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m); mats.push(m.clone().premultiply(o.matrixWorld)); } } else mats.push(o.matrixWorld);
    for (const M of mats) {
      const bb = g.boundingBox.clone().applyMatrix4(M); if (bb.max.x + 300 < x0 || bb.min.x + 300 > x1 || bb.max.z + 1500 < y0 || bb.min.z + 1500 > y1) continue;
      const wp = new Float32Array(P.count * 3); for (let k = 0; k < P.count; k++) { v.fromBufferAttribute(P, k).applyMatrix4(M); wp[k * 3] = v.x + 300; wp[k * 3 + 1] = v.z + 1500; wp[k * 3 + 2] = v.y; }
      const at = (k) => [wp[k * 3], wp[k * 3 + 1], wp[k * 3 + 2]];
      for (let t = 0; t < n; t += 3) tri(at(I ? I.getX(t) : t), at(I ? I.getX(t + 1) : t + 1), at(I ? I.getX(t + 2) : t + 2));
    }
  }
  return { x0, y0, res, W, H, h, at: (x, y) => { const i = Math.floor((x - x0) / res), j = Math.floor((y - y0) / res); return i < 0 || j < 0 || i >= W || j >= H ? -1 : h[j * W + i]; } };
}

// the places a ball can be near the join in the upper room (bare floor in the carved scene, and the flippers' tops), traced
// toward the camera's eye (table terms: cx, cy, ch); hidden if the surface stands more than 0.6 over the line anywhere on it
export function hidden(HM, base, flippers, eye, box) {
  const out = { floor: 0, flip: 0, floorPts: [], flipPts: [] }, res = HM.res;
  const by = new Map();
  const cast = (x, y, z) => { const dx = eye[0] - x, dy = eye[1] - y, dz = eye[2] - z, L = Math.hypot(dx, dy), n = Math.ceil(L / (res * 0.5));
    for (let s = 1; s <= n; s++) { const t = s / n, qz = z + dz * t; if (qz > 260) return false; const qx = x + dx * t, qy = y + dy * t;
      if (qx < HM.x0 || qy < HM.y0 || qx >= HM.x0 + HM.W * res || qy >= HM.y0 + HM.H * res) return false;
      const hh = HM.at(qx, qy); if (hh > qz + 0.6) { by.set(Math.round(x) + ',' + Math.round(y), [Math.round(qx), Math.round(qy), Math.round(hh * 10) / 10]); return true; } } return false; };
  out.by = by;
  for (let y = box[2]; y < box[3]; y += res) for (let x = box[0]; x < box[1]; x += res) {
    const cxp = x + res / 2, cyp = y + res / 2, b = base.at(cxp, cyp), f = flippers.at(cxp, cyp);
    if (f > 1) { if (cast(cxp, cyp, f + 0.5)) { out.flip++; out.flipPts.push([Math.round(cxp), Math.round(cyp)]); } continue; }
    if (b < -0.5 || b > 1.5) continue;
    if (cast(cxp, cyp, Math.max(0, b) + 15)) { out.floor++; out.floorPts.push([Math.round(cxp), Math.round(cyp)]); }
  }
  out.floorArea = out.floor * res * res; out.flipArea = out.flip * res * res; return out;
}

// the side band's profile, row by row (x from xa to xb, both sides folded: the right side mirrored onto the left)
export function walls(HM, xa, xb, ya, yb, gap) {
  const res = HM.res, rows = [];
  for (let y = ya; y < yb; y += res) { const r = []; for (let x = xa; x < xb; x += res) { const l = HM.at(x + res / 2, y + res / 2), rr = HM.at(600 - x - res / 2, y + res / 2); r.push([Math.max(0, l), Math.max(0, rr)]); } rows.push([y + res / 2, r]); }
  const step = (i) => { const a = rows[i][1], b = rows[i - gap][1]; let s = 0, m = 0; for (let k = 0; k < a.length; k++) for (const sd of [0, 1]) { const d = Math.abs(a[k][sd] - b[k][sd]); s += d; m = Math.max(m, d); } return [s / (a.length * 2), m]; };
  const top = (i) => Math.max(...rows[i][1].map((p) => Math.max(p[0], p[1])));
  const out = [];
  for (let i = gap; i < rows.length; i++) { const [mean, max] = step(i); out.push([Math.round(rows[i][0]), Math.round(mean * 10) / 10, Math.round(max * 10) / 10, Math.round(top(i) * 10) / 10]); }
  return out;
}

// the door and its lamps on the phone: each one's outline (a ring of points at its height) through the camera to CSS pixels
export function phonePx(camera, rect, parts) {
  const V = T.Vector3, P = (x, y, h) => { const q = new V(x - 300, h, y - 1500).project(camera); return [rect.left + (q.x + 1) / 2 * rect.width, rect.top + (1 - q.y) / 2 * rect.height]; };
  const ring = (x, y, h, r) => { const pts = []; for (let k = 0; k < 48; k++) { const a = k / 48 * Math.PI * 2; pts.push(P(x + Math.cos(a) * r, y + Math.sin(a) * r, h)); }
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]); return { w: Math.round((Math.max(...xs) - Math.min(...xs)) * 10) / 10, h: Math.round((Math.max(...ys) - Math.min(...ys)) * 10) / 10, top: Math.round(Math.min(...ys)), bottom: Math.round(Math.max(...ys)), cx: Math.round((Math.max(...xs) + Math.min(...xs)) / 2) }; };
  const D = parts.door;
  return { door: ring(D.x, D.y, D.h, D.R2), throat: ring(D.x, D.y, D.h, D.r), lamps: parts.lamps.map((L) => ring(L.x, L.y, L.h, L.r + 0.8)) };
}
