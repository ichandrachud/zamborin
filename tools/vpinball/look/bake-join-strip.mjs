// THE CAPSULE / STATION JOIN'S STRIP, baked (2026-12-22): junctions.js painted it pixel by pixel on every load, always the same,
// 0.24 s in one go on a Mac. This runs that painting (?livestrip=1) and saves it as art/join-strip.png; then: cwebp -lossless -exact join-strip.png -o join-strip.webp, and delete the png.
// Run again when floor-station.jpg, floor-capsule-st.jpg or the painting's code in buildCapsuleStation changes, and bump its ?v=.
//   cd tools/vpinball/look && node --experimental-websocket cdp3d.mjs ./bake-join-strip.mjs      (server on 5503, or PORT)
import fs from 'node:fs';
export default async ({ page }) => {
  await page.viewport(390, 760, true, 1); await page.goto(`http://127.0.0.1:${process.env.PORT || 5503}/lacerta/?harness=1&livestrip=1&v=${Date.now()}`, 1000);
  let r = null; for (let i = 0; i < 80 && !r; i++) { await page.sleep(250); r = await page.eval(`(() => { const s = window.__joinStrip; if (!s) return null; const d = s.c.getContext('2d').getImageData(0, 0, s.c.width, s.c.height).data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) | 0; return { w: s.c.width, h: s.c.height, hash: h, url: s.c.toDataURL(${JSON.stringify(process.env.TYPE || 'image/png')}) }; })()`); }
  if (!r) throw new Error('no strip');
  const out = process.env.OUT || new URL('../../../lacerta/art/join-strip.png', import.meta.url).pathname; const b = Buffer.from(r.url.split(',')[1], 'base64'); fs.writeFileSync(out, b); console.log(out, r.w + 'x' + r.h, b.length, 'bytes, pixels', r.hash);
};
