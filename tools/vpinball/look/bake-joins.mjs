// THE JOINS' READY-MADE ANSWERS (ascent/baked/joins.json; what they are: junctions.js, "THE JOIN'S ANSWERS, READY MADE").
// Make them again after ANY change of play.js's, render3d.js's or junctions.js's ?v=. Serve the repo's root, then from this folder:
//   PORT=<port> node --experimental-websocket cdp3d.mjs ./bake-joins.mjs            writes the file
//   PORT=<port> CHECK=1 node --experimental-websocket cdp3d.mjs ./bake-joins.mjs    only says whether the file is right
import fs from 'node:fs';
export default async ({ page }) => {
  const F = new URL('../../../ascent/baked/joins.json', import.meta.url);
  await page.viewport(390, 760, true, 2);
  await page.goto(`http://127.0.0.1:${process.env.PORT}/ascent/?harness=1&bake=rec`, 500);
  for (let i = 0; i < 160; i++) { if (await page.eval('!!(self.__ascent && __ascent.r3d)').catch(() => 0)) break; await page.sleep(250); }
  const s = await page.eval('JSON.stringify(self.__bakeRec)');
  if (!s || !JSON.parse(s).joins.gympool) { console.log('FAILED: nothing recorded'); return; }
  const was = fs.existsSync(F) ? fs.readFileSync(F, 'utf8') : '';
  if (process.env.CHECK) console.log(was === s ? 'the bake is right, ' + JSON.parse(s).key : 'THE BAKE IS OUT OF DATE: file ' + (was ? JSON.parse(was).key : 'none') + ', game ' + JSON.parse(s).key + (was && JSON.parse(was).key === JSON.parse(s).key ? ' (same versions, other answers)' : ''));
  else { fs.writeFileSync(F, s); console.log('written', s.length, 'bytes,', JSON.parse(s).key); }
};
