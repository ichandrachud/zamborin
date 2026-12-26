// What stands at a table point: a ray cast straight down (table x, y), every visible mesh's triangles, its first hit:
// the height and the part's colour. A drawing aid (where the decks and walls are at each join), nothing in the game.
import * as T from '/lacerta/assets/three-r186.min.js';
export function heights(A, pts, skip) {
  const { scene } = A.r3d.measure.three(), list = [];
  scene.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && o.visible && o.geometry && o.geometry.attributes.position && !(skip && skip(o))) {
    let p = o, vis = true; while (p) { if (!p.visible) vis = false; p = p.parent; } if (!vis) return;
    const m = o.material; if (m && (m.transparent && m.opacity < 0.5 || m.blending === T.AdditiveBlending)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.updateMatrixWorld(true);
    list.push({ o, bb: o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld) }); } });
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
  return pts.map(([x, y, top]) => {
    const X = x - 300, Z = y - 1500; let best = -1e9, who = null;
    for (const { o, bb } of list) {
      if (X < bb.min.x || X > bb.max.x || Z < bb.min.z || Z > bb.max.z || bb.max.y <= best || bb.min.y > (top || 400)) continue;
      const P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count;
      for (let t = 0; t < n; t += 3) {
        a.fromBufferAttribute(P, I ? I.getX(t) : t).applyMatrix4(o.matrixWorld); b.fromBufferAttribute(P, I ? I.getX(t + 1) : t + 1).applyMatrix4(o.matrixWorld); c.fromBufferAttribute(P, I ? I.getX(t + 2) : t + 2).applyMatrix4(o.matrixWorld);
        const d = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z); if (Math.abs(d) < 1e-9) continue;
        const u = ((X - a.x) * (c.z - a.z) - (c.x - a.x) * (Z - a.z)) / d, v = ((b.x - a.x) * (Z - a.z) - (X - a.x) * (b.z - a.z)) / d;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const h = a.y + u * (b.y - a.y) + v * (c.y - a.y); if (h > best && h <= (top || 400)) { best = h; who = o; }
      }
    }
    const m = who && who.material, colr = m && m.color ? '#' + m.color.getHexString() : '';
    return [x, y, Math.round(best * 10) / 10, colr, who ? (who.name || who.type) : ''];
  });
}
