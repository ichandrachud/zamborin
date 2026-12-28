/* ============================================================
   Lacerta's leaderboard (VP33, 2026-12-27). With no DATABASE_URL and LACERTA_KEY in Vercel's settings it answers
   503 and the game shows nothing (play.js, BOARD).

     POST {do:'start'}                          -> {run}          a signed ticket for one game, with its start time
     POST {do:'end', run, me, score, room}      -> the boards     one score a ticket; kept only if it is that player's best (of the day, of all)
     GET  ?me=<id>                              -> the boards     {day:{n, top, me}, all:{n, top, me}}

   WHO: no accounts, no names typed, nothing personal. `me` is a random id the browser made for itself; the board shows a call sign worked out from it.
   Only a hash of it is stored, and no address is kept.
   CHEATING cannot be ended in a game that runs in the player's browser, only made dull: a score needs a ticket this server signed, used once, inside
   a day; it cannot be higher than that much time could have earned (see `most`); and it is whole and positive.
   ============================================================ */
const { createHmac, randomBytes, timingSafeEqual } = require('node:crypto');
const DAY = 864e5, TOP = 10, ROOMS = 7;
const SETUP = [
  `CREATE TABLE IF NOT EXISTS lacerta_best (day INTEGER NOT NULL, who TEXT NOT NULL, score BIGINT NOT NULL, room INTEGER NOT NULL, at BIGINT NOT NULL, PRIMARY KEY (day, who))`,      // day 0: of all time
  `CREATE INDEX IF NOT EXISTS lacerta_best_order ON lacerta_best (day, score DESC, at)`,
  `CREATE TABLE IF NOT EXISTS lacerta_used (run TEXT PRIMARY KEY, day INTEGER NOT NULL)`,
  `DELETE FROM lacerta_best WHERE at < 1798408873278`,      // (the made-up scores of the night of 2026-12-28, all before the board was open to players; may go once it has run)
];
// the most a game this long can have earned: 36 games by near-perfect robots (5 ms) made 3,644 points a second at most over the first six rooms, and one
// big award can land at any moment. The HQ was not measured, so the limit is a wide one
const most = (ms) => 2e6 + 12000 * (ms / 1000);
const A = ['Comet', 'Lunar', 'Solar', 'Orbit', 'Nova', 'Astro', 'Cosmic', 'Polar', 'Titan', 'Apollo', 'Meteor', 'Saturn', 'Zenith', 'Falcon', 'Signal', 'Vector'], B = ['Pilot', 'Lizard', 'Ranger', 'Cadet', 'Captain', 'Gecko', 'Rover', 'Scout', 'Flyer', 'Major', 'Skipper', 'Salamander', 'Navigator', 'Pioneer', 'Voyager', 'Wing'];
const sign = (who) => { const h = parseInt(who.slice(0, 8), 16); return A[h & 15] + ' ' + B[(h >> 4) & 15] + ' ' + (10 + ((h >>> 8) % 90)); };
const hash = (key, me) => createHmac('sha256', key).update('who:' + me).digest('hex').slice(0, 32);
const mac = (key, s) => createHmac('sha256', key).update('run:' + s).digest('hex').slice(0, 32);
function ticket(key, now) { const s = now.toString(36) + '.' + randomBytes(9).toString('hex'); return s + '.' + mac(key, s); }
function opened(key, run, now) {
  const p = typeof run === 'string' && run.length < 90 ? run.split('.') : []; if (p.length !== 3) return null;
  const want = Buffer.from(mac(key, p[0] + '.' + p[1])), got = Buffer.from(p[2]); if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  const t = parseInt(p[0], 36); return t > 0 && t <= now && now - t < DAY ? { id: p[1], ms: now - t } : null;
}
async function boards(sql, who, now) {
  const one = async (day) => { const [n, top, mine] = await Promise.all([sql('SELECT COUNT(*) AS n FROM lacerta_best WHERE day = $1', [day]), sql('SELECT who, score, room FROM lacerta_best WHERE day = $1 ORDER BY score DESC, at LIMIT ' + TOP, [day]),
      who ? sql('SELECT score, room, (SELECT COUNT(*) FROM lacerta_best b WHERE b.day = a.day AND (b.score > a.score OR (b.score = a.score AND b.at < a.at))) AS above FROM lacerta_best a WHERE day = $1 AND who = $2', [day, who]) : []]);
    return { n: Number(n[0].n), top: top.map((r) => ({ name: sign(r.who), score: Number(r.score), room: Number(r.room), me: r.who === who || undefined })), me: mine[0] ? { name: sign(who), rank: Number(mine[0].above) + 1, score: Number(mine[0].score), room: Number(mine[0].room) } : null }; };
  const [day, all] = await Promise.all([one(Math.floor(now / DAY)), one(0)]); return { day, all };
}
// the whole of it, apart from the web and the database, so that it can be tested (tools/lacerta-board-test.js)
async function answer({ method, query, body, sql, key, now }) {
  const okMe = (m) => typeof m === 'string' && /^[0-9a-f]{32}$/.test(m), say = (code, data) => ({ code, data });
  if (method === 'GET') return say(200, await boards(sql, okMe(query.me) ? hash(key, query.me) : null, now));
  if (method !== 'POST' || !body || typeof body !== 'object') return say(405, { error: 'method' });
  if (body.do === 'start') return say(200, { run: ticket(key, now) });
  if (body.do !== 'end' || !okMe(body.me)) return say(400, { error: 'request' });
  const r = opened(key, body.run, now), { score, room } = body; if (!r) return say(400, { error: 'ticket' });
  if (!Number.isInteger(score) || score <= 0 || score > most(r.ms) || !Number.isInteger(room) || room < 0 || room >= ROOMS) return say(400, { error: 'score' });
  const day = Math.floor(now / DAY), who = hash(key, body.me);
  const used = await sql('INSERT INTO lacerta_used (run, day) VALUES ($1, $2) ON CONFLICT (run) DO NOTHING RETURNING run', [r.id, day]); if (!used.length) return say(409, { error: 'used' });
  for (const d of [day, 0]) await sql('INSERT INTO lacerta_best (day, who, score, room, at) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (day, who) DO UPDATE SET score = excluded.score, room = excluded.room, at = excluded.at WHERE excluded.score > lacerta_best.score', [d, who, score, room, now]);
  // (yesterday's tickets and last month's days go, now and then)
  if (parseInt(r.id.slice(0, 2), 16) < 8) { await sql('DELETE FROM lacerta_used WHERE day < $1', [day - 1]); await sql('DELETE FROM lacerta_best WHERE day > 0 AND day < $1', [day - 31]); }
  return say(200, await boards(sql, who, now));
}
// Neon over plain https, as its own driver does it (no package to install). Tried against the real one 2026-12-28
function neon(url) { const host = new URL(url).hostname.replace(/^[^.]+/, 'api');
  return async (query, params) => { const r = await fetch('https://' + host + '/sql', { method: 'POST', headers: { 'Neon-Connection-String': url, 'Content-Type': 'application/json' }, body: JSON.stringify({ query, params: params || [] }) }); if (!r.ok) throw new Error('database ' + r.status); return (await r.json()).rows; }; }
let ready = null;
async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store'); const url = process.env.DATABASE_URL, key = process.env.LACERTA_KEY;
  if (!url || !key) return res.status(503).json({ error: 'off' });
  try {
    let body; try { body = req.body; } catch (_) { body = null; }      // (Vercel reads the message only when asked, and throws on a broken one)
    const sql = neon(url); ready = ready || (async () => { for (const q of SETUP) await sql(q); })(); await ready;
    if (typeof body === 'string') { try { body = body.length < 2000 ? JSON.parse(body) : null; } catch (_) { body = null; } }
    const a = await answer({ method: req.method, query: req.query || {}, body, sql, key, now: Date.now() }); return res.status(a.code).json(a.data);
  } catch (e) { ready = null; console.error('lacerta-scores', e && e.message); return res.status(503).json({ error: 'database' }); }
}
module.exports = handler; Object.assign(handler, { answer, SETUP, sign, hash, ticket, most });
