// PASS 2 (junction-draw, 2026-12-10): THE OPTIONS AT HALL / PAD, a drawing for the owner to choose a direction. Not the game.
// model.js builds the junction (with OPTS[B|C] in place of pass 1's numbers: a low parapet, no piers, a slim door) and then
// calls extras() here for what B and C add round it:
//   B  ONE BUILDING. The side walls run unbroken from room to room: one inner wall moulding (navy, a half-round top, one
//      chrome cap) through both rooms, enclosing the hall's slate wall and the pad's navy one; the pad's painted hull (its
//      cove up to the cabinet's top) carries on into the hall as its mirror, so the painting does not stop at the join, under
//      one coping rail. The threshold is LOW (the parapet at today's bar's height, 66: the hall's gallery is 50, so 16 over it) and its tread plate runs back
//      over the houses' ends and the drain's apron, fading into the pad's floor. The way up is said with light: the door
//      (today's hatch's size: any bigger hides the left flipper's tip) wears a ring light, amber while it waits, green when
//      open, and two BIG counting lamps stand on bosses in the parapet beside it. Its lid hinges on the hall's side, so
//      it swings open toward the camera, never over the flipper.
//   C  THE GLASS GALLERY. B's walls, hull and floors; the threshold is the hall's gallery ending in a glass balustrade over the
//      pad (a kerb 4 over the gallery floor, clear panels, a chrome handrail at today's bar's height), and the door a
//      glass airlock tube round the hatch's shaft. The hall's top floor becomes a balcony that looks out at the rocket: a place,
//      and the eye runs through the join instead of over it. Glass hides nothing behind it.
// Everything stands where no ball goes: on the hull and the cabinet (outside the play lines x 40 / 560), on the flipper
// houses' tops, or (the door's collar) on the game's own hatch's footprint.
import * as T from '/lacerta/assets/three-r186.min.js';

const WX = (x) => x - 300, WZ = (y) => y - 1500;
const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const col = (h) => new T.Color(h);
const GREEN = '#5FE39A', AMBER = '#FFB43C';
export const WALL = { y0: -1000, y1: 1000, face: 0, face0: 29.5, turn: 22.5 };
export const HULL = { edgeX: 24, top: 64 };

// ---------------------------------------------------------------- textures
function treadTex() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.fillStyle = '#2C58A8'; g.fillRect(0, 0, 256, 256);
  const lz = (x, y, a) => { g.save(); g.translate(x, y); g.rotate(a);
    g.fillStyle = 'rgba(8,14,26,0.55)'; g.beginPath(); g.ellipse(2.5, 3, 22, 6, 0, 0, Math.PI * 2); g.fill();
    const gr = g.createLinearGradient(0, -6, 0, 6); gr.addColorStop(0, '#B4CCF2'); gr.addColorStop(0.5, '#6E95D6'); gr.addColorStop(1, '#3A63AE');
    g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 22, 6, 0, 0, Math.PI * 2); g.fill(); g.restore(); };
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const x = i * 64 + 32, y = j * 64 + 32;
    lz(x - 16, y - 16, Math.PI / 4); lz(x + 16, y + 16, Math.PI / 4); lz(x + 16, y - 16, -Math.PI / 4); lz(x - 16, y + 16, -Math.PI / 4); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; return t;
}
// an alpha mask over a table box (x0..x1, y0..y1) at 2 px a unit, from f(x, y) in 0..1
function maskTex(x0, x1, y0, y1, f) {
  const W = Math.round((x1 - x0) * 2), H = Math.round((y1 - y0) * 2), c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), im = g.createImageData(W, H);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const a = Math.round(255 * Math.max(0, Math.min(1, f(x0 + (i + 0.5) / 2, y0 + (j + 0.5) / 2)))), k = (j * W + i) * 4;
    im.data[k] = im.data[k + 1] = im.data[k + 2] = a; im.data[k + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.flipY = false; return t;
}
// a flat textured sheet over a table box at height h (the texture's v runs with table y)
function sheet(G, x0, x1, y0, y1, h, mat) {
  const geo = new T.PlaneGeometry(x1 - x0, y1 - y0); geo.rotateX(-Math.PI / 2);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, 1 - uv.getY(i));      // v 0 at y0
  const m = new T.Mesh(geo, mat); m.position.set(WX((x0 + x1) / 2), h, WZ((y0 + y1) / 2)); m.userData.decal = true; G.add(m); return m;      // (a painted layer on a surface: the measures' height map leaves it out)
}
function chevTex(hex, on) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.lineJoin = g.lineCap = 'round'; g.lineWidth = 22; g.strokeStyle = hex; g.globalAlpha = on ? 1 : 0.5;
  for (const x0 of [40, 130]) { g.beginPath(); g.moveTo(x0, 22); g.lineTo(x0 + 56, 64); g.lineTo(x0, 106); g.stroke(); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}

// ---------------------------------------------------------------- B: the walls
// the inner wall: ONE moulding the whole way through both rooms, its face on the physics line (x 40 / 560), in place of the
// pad's navy wall and the hall's slate one with its chrome cap (both taken out in model.js): an upright face to 29.5, then a
// rolled top that turns outward with its bend eased in and out (never tighter than radius 7, so it meets the curve check),
// running into the hull's painted cove at about 42, a chrome bead in the crease. Nothing changes at the join. It hides
// nothing of the play: it stands at the side, and the camera looks from inside the room.
export function wallSection(W) {
  const sec = [[0, 0], [0, W.face0]], S = W.turn, N = 160;
  let x = 0, h = W.face0; for (let k = 1; k <= N; k++) { const u0 = (k - 1) / N, u1 = k / N, um = (u0 + u1) / 2, th = Math.PI / 2 * (um - Math.sin(2 * Math.PI * um) / (2 * Math.PI));
    x += Math.sin(th) * S / N; h += Math.cos(th) * S / N; if (x > h / 4 - 0.6) break; sec.push([x, h]); }
  const top = sec[sec.length - 1][1]; sec.push([top / 4 - 0.4, top]);
  for (let hh = top - 4; hh > 2; hh -= 4) sec.push([Math.max(0.2, hh / 4 - 0.4), hh]); sec.push([0.2, 0]);
  return sec;
}
function walls(G, M) {
  const W = WALL, mat = M.P('#2A4A78', { roughness: 0.32 }); mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -4;   // (on the physics line, in front of today's wall faces there)
  const sec = wallSection(W);
  for (const side of [-1, 1]) {
    const xi = side < 0 ? 40 + W.face : 560 - W.face, out = side;
    const pos = [], idx = [], ys = [W.y0, W.y1];
    for (const y of ys) for (const [u, h] of sec) pos.push(WX(xi + out * u), h, WZ(y));
    const n = sec.length; for (let k = 0; k < n - 1; k++) { const a = k, b = k + 1, c = n + k, d = n + k + 1; idx.push(a, c, b, b, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const m = new T.Mesh(g, mat.clone()); m.material.side = T.DoubleSide; G.add(m);
    // a chrome bead in the crease where the moulding's top meets the cove: one line from room to room
    const top = sec.find((p, i) => i > 1 && sec[i + 1] && sec[i + 1][1] < p[1]) || sec[sec.length - 1];
    const bead = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, W.y1 - W.y0, 12), M.chrome); bead.rotation.x = Math.PI / 2; bead.position.set(WX(xi + out * (top[0] + 0.2)), top[1] + 0.4, WZ((W.y0 + W.y1) / 2)); G.add(bead);
  }
}
// the hull: the pad's painted cove (x 40 at the floor up to 64 at x 24, its flat top out to x -20) mirrored about its end at
// y 4, so it runs on down the hall; one coping (navy, a chrome bead) along its top edge from room to room
function hull(G, M, scene) {
  const src = []; scene.traverse((o) => { if (!o.isMesh || !o.geometry) return; const m = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!m || !m.map || !m.color || m.color.getHexString() !== 'e6e6e6') return; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); o.updateMatrixWorld(true);
    const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld); if (b.max.z + 1500 < 10 && b.max.z + 1500 > -2 && b.min.z + 1500 < -900) src.push(o); });
  const mir = new T.Matrix4().makeTranslation(0, 0, 2 * WZ(4)).multiply(new T.Matrix4().makeScale(1, 1, -1));
  for (const o of src) { const m = new T.Mesh(o.geometry, o.material); m.matrixAutoUpdate = false; m.matrix.copy(mir).multiply(o.matrixWorld); m.userData.hullMirror = true; G.add(m); }
  const nav = M.P('#22324A', { roughness: 0.3 });
  for (const side of [-1, 1]) { const x = side < 0 ? HULL.edgeX : 600 - HULL.edgeX;
    const r = new T.Mesh(new T.CylinderGeometry(2.6, 2.6, 2008, 20), nav); r.rotation.x = Math.PI / 2; r.position.set(WX(x), HULL.top + 0.2, WZ(4)); G.add(r);
    const b = new T.Mesh(new T.CylinderGeometry(1.3, 1.3, 2008, 12), M.chrome); b.rotation.x = Math.PI / 2; b.position.set(WX(x + side * 0.4), HULL.top + 2.6, WZ(4)); G.add(b); }
  return src.length;
}

// ---------------------------------------------------------------- B: the threshold floor
// tread plate over the deck's crown and the flipper houses' ends (each house's top kept clear of its flipper and outlane by
// 6), fading into the pad's painting by y -75; and the drain's apron between the funnels, fading the same way
const funnel = (x) => -82 + (x - 190);                       // the left funnel (190,-82)-(262,-10); the right one its mirror
function houseIn(x, y) {                                       // the left flipper house's top, 6 in from its edges
  if (x < 50 || x > 253) return 0;
  if (x < 91 && y < -46) return 0;                             // (the outlane runs above y -52 at x 40-85)
  if (x > 184 && y < funnel(x) + 7) return 0;                  // (under the flipper: the funnel's line, 7 clear)
  return 1;
}
function floors(G, M) {
  const tread = treadTex(), mk = (x0, x1, y0, y1, h, f) => { const t = tread.clone(); t.needsUpdate = true; t.repeat.set((x1 - x0) / 36, (y1 - y0) / 36);
    const m = new T.MeshStandardMaterial({ map: t, alphaMap: maskTex(x0, x1, y0, y1, f), transparent: true, roughness: 0.42, metalness: 0.55, envMapIntensity: 0.7, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const sh = sheet(G, x0, x1, y0, y1, h, m); sh.renderOrder = 4; return sh; };
  const fade = (y) => ss(-78, -42, y);
  mk(40, 262, -80, -3, 36.6, (x, y) => houseIn(x, y) * fade(y) * (1 - ss(-6, -3, y)));
  mk(338, 560, -80, -3, 36.6, (x, y) => houseIn(600 - x, y) * fade(y) * (1 - ss(-6, -3, y)));
  mk(262, 342, -84, -18, 0.42, (x, y) => ss(-84, -44, y) * ss(0, 5, Math.min(x - 262, 342 - x)) * (1 - ss(-22, -18, y)));
}

// ---------------------------------------------------------------- B: the counting lamps, big, on their bosses on the parapet
const glowRing = (hex, R, w) => new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, toneMapped: false,
  uniforms: { c: { value: col(hex) }, R: { value: R }, w: { value: w } }, vertexShader: 'varying float r; void main(){ r = length(position.xy); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 c; uniform float R; uniform float w; varying float r; void main(){ float d = (r - R) / w; float a = exp(-d * d * 2.2) * 0.6; gl_FragColor = vec4(c * a, 1.0); }' });
function gate(G, M, S, open, lit, lamp) {
  const lamps = [];
  (S.lampBoss || []).forEach((bi, k) => { const B = S.bosses[bi], on = open >= 1 || k < lit;
    lamp(G, M, B.x, B.y, B.h + 0.3, 9, open >= 1 ? GREEN : AMBER, on ? 1 : 0); lamps.push({ x: B.x, y: B.y, h: B.h + 0.3, r: 9 }); });
  // the door's ring light: a lit band round its bezel, amber while the door waits, green when it is open; and its glow on the
  // parapet (light, not a solid: it hides nothing)
  const D = S.door, hex = open >= 1 ? GREEN : AMBER, R = D.slim ? D.r + 5.6 : (D.r || 17) + 7.5;
  const ring = new T.Mesh(new T.TorusGeometry(R, D.slim ? 1.3 : 1.6, 12, 96), new T.MeshStandardMaterial({ color: col(hex), emissive: col(hex), emissiveIntensity: 1.6, roughness: 0.3 }));
  ring.rotation.x = Math.PI / 2; ring.position.set(WX(D.x), D.h + (D.slim ? 1.5 : 0.2), WZ(D.y)); G.add(ring);
  const gl = new T.Mesh(new T.RingGeometry(R - 5, R + 9, 96), glowRing(hex, R, 6)); gl.rotation.x = -Math.PI / 2; gl.position.set(WX(D.x), D.h + 1.2, WZ(D.y)); gl.renderOrder = 6; G.add(gl);
  return { lamps };
}

// ---------------------------------------------------------------- C: the glass gallery
// The hall's gallery (its floor at 50) ends in a glass balustrade over the pad: a kerb 4 over the gallery (the section, at
// 54), clear panels on it to 67, a chrome handrail at 64 (its top at today's bar's 66), slim posts; the two counting-lamp posts (B's bosses) stand in it.
// The door is a glass airlock: a clear tube round the hatch's shaft from the pad's floor up to the door's collar, chrome
// rings round it. Glass hides nothing behind it: the pad's flipper and drain read through it.
const GL = { y: -4, h0: 53.2, h1: 63.2, rail: 64.2 };      // (the rail's top at 66.4: today's bar's height, so it hides no more than the bar)
function glassGallery(G, M, S, open) {
  const glass = new T.MeshPhysicalMaterial({ color: 0xCFE9FF, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.03, envMap: M.chrome.envMap, envMapIntensity: 1.4, side: T.DoubleSide, depthWrite: false });
  const edge = new T.MeshBasicMaterial({ color: 0xE6F4FF, transparent: true, opacity: 0.55, depthWrite: false, toneMapped: false });
  const runs = [[24, 160.5], [189.5, 190.5], [219, 231], [342, 576]];      // (left wall to the lamp posts, between them, to the door; the throat's right side to the right wall)
  const V3 = (x, y, h) => new T.Vector3(WX(x), h, WZ(y));
  for (const [a, b] of runs) { if (b - a < 2) continue;
    const L = b - a, pn = new T.Mesh(new T.BoxGeometry(L, GL.h1 - GL.h0, 0.9), glass); pn.position.set(WX((a + b) / 2), (GL.h0 + GL.h1) / 2, WZ(GL.y)); pn.renderOrder = 7; G.add(pn);
    const tp = new T.Mesh(new T.BoxGeometry(L, 0.5, 1.1), edge); tp.position.set(WX((a + b) / 2), GL.h1 - 0.25, WZ(GL.y)); tp.renderOrder = 8; G.add(tp);
    const ch = new T.Mesh(new T.BoxGeometry(L, 2.2, 3.2), M.chrome); ch.position.set(WX((a + b) / 2), GL.h0 + 0.4, WZ(GL.y)); G.add(ch);
    G.add(new T.Mesh(tubeGeoLocal([V3(a, GL.y, GL.rail), V3(b, GL.y, GL.rail)], 2.2), M.chrome));
    for (const x of [a, b]) { const e = new T.Mesh(new T.SphereGeometry(2.2, 14, 10), M.chrome); e.position.copy(V3(x, GL.y, GL.rail)); G.add(e); }
    const nP = Math.max(1, Math.round(L / 52)); for (let k = 0; k <= nP; k++) { const x = a + L * k / nP; if (x < 30 || x > 570) continue;
      const po = new T.Mesh(new T.CylinderGeometry(1.5, 1.8, GL.rail - GL.h0, 12), M.chrome); po.position.copy(V3(x, GL.y, (GL.h0 + GL.rail) / 2)); G.add(po); } }
  // the airlock: a clear tube round the door's shaft, from the pad's floor to the door's collar; chrome rings at its foot,
  // its middle and its head; a lit ring of the throat's light inside it when open
  const D = S.door, R = 22, top = D.h - 10;          // (its chrome rings reach 23.8: inside today's hatch column (24), so no ball today's game lets by is touched; up to the slim door's collar)
  const tube = new T.Mesh(new T.CylinderGeometry(R, R, top - 1, 72, 1, true), glass); tube.position.copy(V3(D.x, D.y, (top + 1) / 2)); tube.renderOrder = 7; G.add(tube);
  for (const h of [2, top * 0.5, top - 0.5]) { const rg = new T.Mesh(new T.TorusGeometry(R + 0.3, 1.5, 10, 72), M.chrome); rg.rotation.x = Math.PI / 2; rg.position.copy(V3(D.x, D.y, h)); G.add(rg); }
  const foot = new T.Mesh(new T.CylinderGeometry(R + 2, R + 3.5, 3, 72), M.P(S.C.crown, { roughness: 0.3 })); foot.position.copy(V3(D.x, D.y, 1.5)); G.add(foot);
  if (open > 0) { const gl = new T.Mesh(new T.CylinderGeometry(R - 3, R - 3, top - 6, 48, 1, true), new T.MeshBasicMaterial({ color: col(S.C.throat), transparent: true, opacity: 0.16 * open, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    gl.position.copy(V3(D.x, D.y, top / 2 + 2)); gl.renderOrder = 9; G.add(gl); }
  return (x, y) => (Math.hypot(x - D.x, y - D.y) < R + 1 ? top : 0);
}
let tubeGeoLocal = null;

// ---------------------------------------------------------------- the entry
export async function extras(o) {
  const { G, M, S, opt, open, lit, scene, lamp, tubeGeo, word } = o;
  walls(G, M);
  const nh = hull(G, M, scene);
  floors(G, M);
  const g = gate(G, M, S, open, lit, lamp);
  tubeGeoLocal = (P, r) => tubeGeo(P, r, 12);
  let gH = null; if (opt === 'C') { gH = glassGallery(G, M, S, open);
    // the destination's name: a plaque leaning back against the glass, under the rail (read at the camera's tilt, not squashed)
    if (S.nameOnGlass) word(G, S.name, S.nameX, GL.y + 2.6, 57.6, S.nameCap || 7.5, { nrm: new T.Vector3(0, Math.sin(50 * Math.PI / 180), Math.cos(50 * Math.PI / 180)) }); }
  return { hulls: nh, lamps: g.lamps, H: (x, y) => (gH ? gH(x, y) : 0) };
}
