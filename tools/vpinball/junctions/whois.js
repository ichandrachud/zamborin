// Which parts stand in a box (table x0..x1, y0..y1, h0..h1): name, type, colour, their bounding boxes. A drawing aid.
export function whois(A, x0, x1, y0, y1, h0, h1) {
  const { scene } = A.r3d.measure.three(), out = [];
  scene.traverse((o) => { if (!(o.isMesh || o.isInstancedMesh) || !o.visible || !o.geometry) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.updateMatrixWorld(true);
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);
    const bx0 = b.min.x + 300, bx1 = b.max.x + 300, by0 = b.min.z + 1500, by1 = b.max.z + 1500;
    if (bx1 < x0 || bx0 > x1 || by1 < y0 || by0 > y1 || b.max.y < h0 || b.min.y > h1) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    out.push([o.isInstancedMesh ? 'I' + o.count : o.geometry.type.replace('Geometry', ''), m && m.color ? m.color.getHexString() : '', m && m.map ? 'map' : '',
      [bx0, bx1, by0, by1, b.min.y, b.max.y].map((v) => Math.round(v)).join(' '), o.parent && o.parent.type === 'Group' ? 'G' : ''].join(' '));
  });
  return out;
}
