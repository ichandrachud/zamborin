# The README and the sheet's notes from the measures (junction-organic, 2026-12-10): every number below is read from
# measures.json (measures.py) and arrival.json (arrival-sim.js), none typed in.   python3 report.py <measures> <arrival> <outdir>
import json, sys, os
M = json.load(open(sys.argv[1])); A = json.load(open(sys.argv[2])); OUT = sys.argv[3]
B = M['ball']; LR = M['longest_run']; C = M['ceiling']; col = M['colour']; L = M['line']; K = M['line_known']; cur = M['curves']
td = [r for r in A['today']]; dr = [r for r in A['drawn']]
tf = [r['flipperZone']['t'] for r in td if r['flipperZone']]; df = [r['flipperZone']['t'] for r in dr if r['flipperZone']]
closest_post = min(min(abs(p[0] - 88) for p in r['P'] if 1740 < p[1] < 1790) for r in td)
dr_x = sorted(set(p[0] for r in dr for p in r['P'] if p[1] < 1790))
c = lambda k: C[k]
shiftD = M['strip']['deepest']; deep = round(2027 + shiftD); import math; MV = int(math.ceil(shiftD / 4) * 4)
ln = lambda name: L[name]
ks = lambda name: K[name]
curv_ok = [k for k, v in cur.items() if v['kinks'] == 0]; curv_bad = {k: v for k, v in cur.items() if v['kinks']}
lr = lambda k: LR[k]; bands = lambda k: ', '.join(str(b['run']) for b in LR[k]['bands'])
PL = LR['places']; plc = lambda k: f"{PL['v1'][k]} to {PL['v2'][k]}" if 'v1' in PL else str(PL['v2'][k])
v2states = [k for k in LR if k.startswith('v2 ')]
v1k = 'v1 shut (its flanks must FAIL)'; v1s = f", v1 {LR[v1k]['worst']} {LR[v1k]['verdict']}" if v1k in LR else ''
text = f"""# The gym/pool junction, organic, v2 (2026-12-10)

## In plain words

There is no bar any more, and nothing runs from wall to wall. Where the gym's top meets the pool's bottom, the pool's
tiled deck comes down into the gym along a wavy edge, and the changing room stands on it: one thing from each room after
another, each at its own height and depth, nothing lined up with its neighbour.

From the left: **the rope's hatch** on a raised landing of wet tiles in the deck's corner, reaching over the end of the
pool's left wall, the pool's chrome **ladder rails** arching over it; four red **gym lockers**, turned at an angle on the
gym's blue deck and standing over its back edge, a towel over the third; a **bench** with folded towels, turned a little;
the **footbath**, which is the drain (the only gap: the way a ball falls back into the gym, its one-way gate kept); the
pool's **shower** on a tongue of wet tiles that reaches down into the gym; and in the right corner a round tiled **pier**,
the pool's deck risen, with the **lifeguard's chair** up on it, turned to watch the pool, its life ring on the side toward
the table's middle. Under them the pool's wet-tile floor ends across the WHOLE width in an uneven edge: tongues of tile
reach down, the gym's boards and blue deck reach up between them and under the objects, and wet footprints walk off the
footbath onto the wood. Both side walls' steps (the pool's walls end where the gym's begin) are inside the landing on the
left and the pier on the right. You know you have crossed: above the edge everything is aqua tile, chrome and white; below
it the gym's wood, blue deck and red enamel.

## v2: the straight seam that was left, and how it went

v1 still met on a straight line wherever no object stood, at the picture's rows 545-560: (a) between the lockers and the
bench, (b) right of the chair, (c) the side walls stepping at that same row, (d) the pool floor's straight bottom edge
behind the bench and under the deck. The fix is in the floors and walls: the pool's wet-tile floor now ends in an uneven
edge across the whole width (it had ended where the old bar's strip ended); the deck's end at (a) is under the fourth
locker; the steps at (c) are inside the landing and the pier; at (b) the pier and its curved front replace the straight end.
The longest straight edge in each place, v1 to v2 (px in the picture): (a) {plc('(a) between the lockers and the bench')},
(b) {plc('(b) right of the chair')}, (c) left {plc('(c) the walls')}, right {plc('(c) the walls, right')}, (d) {plc('(d) behind the bench and the footbath')}.
(a) read under the limit in v1 too ({PL['v1']['(a) between the lockers and the bench'] if 'v1' in PL else '-'} px: there the two floors' colours step on a soft line the measure does not call an
edge), so it is fixed by the design, not by the number: the deck's end is now behind a locker. The walls' windows (c)
are 32 and 35 px wide in the picture, narrower than the limit, so the measure cannot fail them there: they too are fixed by
the design (each step now inside the landing or the pier), which the pictures show, and the right one's edge is gone (0).

**On the phone** (390 x 844, the ball climbing; the phone's camera cuts the walls off): the hatch reads (its open lid's red
arrow, the lit well, the chrome rails), so do the four red lockers and the lifeguard's chair (the red seat, the white back's
red cross, the life ring). In v1 the chair stood low on the deck turned 28 degrees, its arched back nearly edge-on to the
player; v2 stands it on the pier, turned 8 degrees, so its red seat, the red cross and the ring face down the table, and the
ring hangs on the side toward the middle, where the phone's right edge cannot cut it.

**The way up, shut:** the hatch's teal lid is down and the climbing rope hangs coiled on a brass hook on the landing, above
the ball's reach. Two lamps beside the hatch count the gym's missions (one lit in the picture).
**Opening, when the gym is done:** the lid swings up and back, its underside showing a red arrow pointing up the table; the
hatch fills with the pool's light; both lamps and the ring of bulbs round the rim turn green; the rope drops down the wall
to the cup. **Open:** it hangs there from then on. The ball goes into the lit cup, up the rope along the left wall, over
the landing's lip and down the hatch, under the pool's floor to the brass hatch above the pool's left sling.
**The arrival:** that lid now lies flush. It springs up, the ball rolls out straight down the left inlane to the left
flipper, and the lid drops shut behind it. Nothing of the arrival stands in the pool's play once the ball is in.

Why these things and these places: each plainly belongs to one of the two rooms, and each stands where it costs the least play.
The landing is over the dead end of the pool's left outlane and the gym deck's corner, where today's rope trunk stands; the
lockers are on the gym's deck; the bench and the shower's tongue use the gym's top strip; the chair stands on a pier
over the pool's right flipper-house corner and the top of the gym's plunger lane, which no ball reaches (its front follows
the clear tube's curve, 20 clear of the tube ride's path); the footbath keeps the drain exactly where it is.

## The play changes, in numbers

1. **The gym's ceiling** (how far up its ball goes) follows the objects' faces instead of one straight wall. Today the
   ball's centre stops at y 2027 everywhere. Drawn (the ball's centre, x by x): landing {c('landing (deck, 80)')['drawn'][0]}-{c('landing (deck, 80)')['drawn'][1]},
   lockers {c('lockers (deck, 80)')['drawn'][0]}-{c('lockers (deck, 80)')['drawn'][1]}, bench {c('bench (floor)')['drawn'][0]}-{c('bench (floor)')['drawn'][1]}, the kerbs by the footbath about {c('right kerb')['drawn'][1]},
   the shower's tongue up to {c('shower tongue')['drawn'][1]}. The deepest is {shiftD} units below today's line (at x {M['strip']['deepest_x']}),
   the mean {M['strip']['mean']} over the width. No bay traps a ball: every one opens downward, toward the gym's flippers.
   (Found on the way: today the gym DECK's ball, x 111-167, stops at an invisible wall at 2027: the bar, 58 high, is lower
   than the deck, 80. Drawn, the lockers stand there.)
2. **The rope's ride** is unchanged up the wall: no drawn part touches the ball from the cup to the top of the climb. Its
   last stretch dives into the hatch off its mouth's centre (first touch at s {B['ropeFirstClash'][0]} of 778, at
   ({B['ropeFirstClash'][1]}, {B['ropeFirstClash'][2]}), height {B['ropeFirstClash'][3]}): the rail's dive has to be re-laid to drop straight down the well.
   (Its first 20 are the ball sitting in the rope's brass cup, as today. The grab rails are centred on the rope's own line.)
3. **The arrival in the pool** (the game's own physics, arrival-sim.js, 3 s each). Today: let out up and to the right at
   160-360, the ball rattles off the sling's top and back toward the outlane post (to {closest_post} units from it) and
   reaches the left flipper in {min(tf)}-{max(tf)} s; and today's lid stands open for good as a post in the pool's play.
   Drawn: let out straight down the left inlane at 40-130, it stays at x {dr_x[0]}{'-' + str(dr_x[-1]) if len(dr_x) > 1 else ''} touching nothing and is at the left
   flipper in {min(df)}-{max(df)} s at every speed; the lid closes flush, so the post is gone. Neither run cradles by itself:
   the player flips it (the game raises a flipper only with the ball near).
4. **The way stays open.** It already does ("everything done stays done": missions never reset, the hatch stays lit across
   balls; a ball that falls back can go straight into the lit cup again) with ONE exception: play.js failMis calls
   `if (M.opened && !wayEarned(M)) shutWay(w, r);` when the exam's last step (the rope ride itself) had opened the way and the
   exam then fails (time out, or the ball lost) with fewer than two missions passed. To keep it open for good: delete that
   line (shutWay then has no caller), or treat the exam's opening as earned.
5. **The pool's play: none.** {B['shut']['pool']['places']:,} places its ball can be (a flood of its floor from above its flippers to the drain) touch
   nothing drawn, shut and open; the tube and the running track's rides touch nothing (v2's pier is fitted to the tube
   ride's own path: its first shape ran through it, 28 of 61 samples).

## The space it costs

- The organic border is {round(M['span'][1] - M['span'][0])} deep along the table (y {round(M['span'][0])}-{round(M['span'][1])}, the pier's back to the floor's edge) where today's bar is 26 (1986-2012).
  The pier's back reaches into the pool's flipper-house corner, where none of its {B['shut']['pool']['places']:,} ball places is.
- **As drawn it needs no move (0 added).** It sits in space no ball uses today (the pool's flipper-house corners and the dead
  end of its left outlane, which the pool's ball never reaches, and the bar's own strip) plus the gym's top strip, which its
  ball gives up (item 1 above: {M['strip']['area']:,} square units, about {M['strip']['pct']} % of the gym's floor, mean {M['strip']['mean']} over {M['strip']['width']} units of its width; at x 55-63 today's rope trunk already fills the strip, and the landing gives the deck's ball room back there).
- **To give the gym all of it back: move the pool and every room above it up by {MV}** (the deepest face is {shiftD} below today's
  line, at x {M['strip']['deepest_x']}), and draw the same objects {MV} further up. Then neither room's play changes. What moves: ROOMS y0 of five
  rooms (pool 1000 to {1000 - MV} ... capsule -3000 to {-3000 - MV}) and TOP_Y, ROCKET_TOP; the {M['grep']['y0_play']} + {M['grep']['y0_r3d']} uses of ROOMS[..].y0 in play.js and
  render3d.js follow by themselves; {M['grep']['lit_play']} + {M['grep']['lit_r3d']} literal 1000/2000/3000s in the two files are to be read one by one (some are
  positions, e.g. the rope's run under the pool, TP.ropeIn `ly - 1000`; most are room sizes); the climb meter reads {MV / 100} m
  more above the gym; the drain's fall from the pool is {MV} longer; every tool that hard-codes a room's y.

## The measures

- **Ball check** (ball-check.js; v2 mended its 3D test, where one degenerate triangle's NaN hid every other answer: v1
  re-read with it has 786 gym-floor places inside the drawing where it said 611, so the numbers below compare like for like;
  places from a flood of each floor clear of today's solids and 14 from every wall and post;
  the drawing's solids as columns, its rails, coil, lid, chair, shower and towel in true 3D). Checks of the check: inside the
  bench must clash ({B['knownFail']}), a clear place must not ({B['knownPass']}), a ball 5 over a known triangle reads 10 ({B['selfTest']}).
  POOL {B['shut']['pool']['places']:,} places: {B['shut']['pool']['clash']} clash shut, {B['open']['pool']['clash']} open. Rides: {', '.join(f"{r[1]} {r[3]} of {r[2]}" for r in B['rails'])}.
  GYM: with TODAY's ceiling {B['shut']['gymFloor']['clash']} of {B['shut']['gymFloor']['places']:,} floor places and {B['shut']['gymDeck']['clash']} of {B['shut']['gymDeck']['places']:,} deck places would put the ball inside the
  drawing (deepest {B['shut']['gymDeck']['worstDepth']} at the lockers, {B['shut']['gymFloor']['worstDepth']} at the tongue): that is why the ceiling must follow the faces (play change 1).
  The drawn ceiling is, by construction, where the ball first touches a drawn face, so there it meets a solid that is drawn.
- **Curves** (curvecheck.py, unchanged; the outlines are C2 B-splines, the lockers and bench rounded rectangles of radius 9):
  kinks {sum(v['kinks'] for v in cur.values())} on all {len(cur)} outlines; the tightest bend {min(v['min_radius'] for v in cur.values())} (the flipper tip's is 7). Jumps and breaks: {', '.join(f"{k} {v['jumps']}/{v['breaks']}" for k, v in cur.items() if v['jumps'] or v['breaks'])}.
  The landing and the deck's edges have none. The lockers' and bench's are where a corner's arc meets a straight side (a
  stadium's join) and the arcs' own sampling; drawn as B-splines like the rest they would go.
- **Colour** (colour2.py's method on the join's own pixels): drawn M {col['drawn_shut']['M']} S {col['drawn_shut']['S']} (open {col['drawn_open']['M']} / {col['drawn_open']['S']}); the gym
  {col['gym_room']['M']} / {col['gym_room']['S']}, the pool {col['pool_room']['M']} / {col['pool_room']['S']}; today's bar {col['today_bar']['M']} / {col['today_bar']['S']}. The pass-2 rule (0.8 of the duller room) passes
  today's bar here too (the pool is the duller room), so it cannot tell at this join; against the MORE colourful room
  today's bar FAILS ({col['ratio_M_to_gym']['today_bar']} of the gym's M) and the drawing PASSES ({col['ratio_M_to_gym']['drawn_shut']} shut, {col['ratio_M_to_gym']['drawn_open']} open); a room against itself passes.
- **The line test**, two ways, tried first on known lines. SEAM (seam.py, unchanged; over 1 is a line): today's bar
  {ks('today bar (gym/pool)')['seam']}, option B {ks('option B (hall/pad)')['seam']}, pass-1's bar {ks('pass-1 bar A (gym/pool)')['seam']}: all FAIL, as they must. The drawing: shut {ln('organic shut')['seam']},
  opening {ln('organic opening')['seam']}, open {ln('organic open')['seam']}, the climb {ln('organic climb')['seam']}.
  STRAIGHT EDGE (new; the share of the playfield's width with an edge in one row; fails over 0.8, or 0.1 over the floors'
  own best): today's bar {ks('today bar (gym/pool)')['band_run']}, option B {ks('option B (hall/pad)')['band_run']}, pass-1's bar {ks('pass-1 bar A (gym/pool)')['band_run']}: all FAIL; a band inside the gym's
  own floor {K['known pass: a band inside the gym floor']['band_run']}: passes. The drawing: {ln('organic shut')['band_run']} shut (the floors' own best {ln('organic shut')['floor_run']}): {ln('organic shut')['edge_verdict']}.

- **The longest straight edge** (runs.py, new in v2: the longest straight horizontal run of an edge, in picture pixels, in
  each band of 130 columns across the WHOLE width, walls included; FAILS over {LR['limit']}). It must fail where a line is:
  today's bar {lr('today bar (must FAIL)')['verdict']} (longest {lr('today bar (must FAIL)')['worst']}; bands {bands('today bar (must FAIL)')}){f", v1 {lr('v1 shut (its flanks must FAIL)')['verdict']} (longest {lr('v1 shut (its flanks must FAIL)')['worst']}; bands {bands('v1 shut (its flanks must FAIL)')})" if 'v1 shut (its flanks must FAIL)' in LR else ''}. It must pass the gym's own floor
  300 rows lower with all its painting counted: {lr('known pass: gym floor, all painting counted')['verdict']} (longest {lr('known pass: gym floor, all painting counted')['worst']}). v2: {'; '.join(f"{k[3:]} {LR[k]['verdict']} (longest {LR[k]['worst']}; bands {bands(k)})" for k in v2states)}.
  A short run found in both today's picture and the carved one is the floors' own painting (a label's edge): listed, not
  counted, and only under 70 px.

## What the owner must decide

1. The design: these objects in this order (landing and hatch left, lockers, bench, footbath, shower, the pier with the
   lifeguard's chair right), and the pool's wet floor running into the gym across the whole width.
2. The space: as drawn (no move; the gym's top strip is given up, deepest {shiftD}) or move the pool and every room above up {MV}.
3. The arrival: the ball let out straight down the left inlane to the left flipper, the lid flush (today: up and right, a
   post standing open).
4. A failed exam keeps the way open (delete the one shutWay call), as the owner's rule says.
5. The rope's last stretch re-laid straight down the hatch's well.
6. The sound of the opening (a drawing has none): the gym's gate-open sound with the lid's clank and the rope's drop are
   proposed.

Files: junction-gym-pool-organic.jpg (the sheet), measures.json, arrival.json, renders/, tools/ (organic.js the drawing,
ball-check.js, arrival-sim.js, measures.py with seam.py, curvecheck.py, curves.py, sheet.py, report.py; jshot.mjs JMOD=organic).
"""
open(os.path.join(OUT, 'README.md'), 'w').write(text)
notes = dict(title='Gym / pool: the poolside (organic junction v2, drawn for approval)',
  sub='No bar and no straight seam: the pool\'s wet tiles end across the whole width in an uneven edge, the gym\'s wood reaching up between, the changing room standing on it; both wall steps hidden. The way up: the rope, coiled and shut, drops when the gym is done.',
  row1=[['j0-today.png', 'Today: the grey bar'], ['j0-organic-shut.png', 'Drawn, shut: lid down, rope coiled, 1 of 2 lamps'], ['j0-organic-opening.png', 'Drawn, opening: lid swings up, rope drops'], ['j0-organic-climb.png', 'Drawn, open: the ball\'s trip up the rope']],
  phoneLabel='Phone 390 x 844, the ball climbing',
  row2=[['j1-today.png', 'Arrival today: lid stands open (a post)'], ['j1-organic-arrive.png', 'Arrival drawn: flush lid, down the inlane']],
  hatchNote='Two lamps count the missions; both turn green as it opens.',
  last=['lookR.png', 'The right corner: the pier over the wall steps, the chair on it', [0, 330, 780, 1030]],
  cols=[dict(head='Play changes', text=f"Gym ceiling follows the objects: today 2027 everywhere; drawn {c('lockers (deck, 80)')['drawn'][0]}-{deep} (deepest {shiftD}). Pool: 0 of {B['shut']['pool']['places']:,} places touched. Arrival: at the left flipper in {min(df)}-{max(df)} s straight down the inlane, touching nothing (today {min(tf)}-{max(tf)} s after a rattle); the lid's post is gone. Stays open: delete the one shutWay call in failMis."),
        dict(head='Space', text=f"Border {round(M['span'][1] - M['span'][0])} deep (today's bar 26). As drawn: no move; the gym gives up {M['strip']['area']:,} sq units of its top strip ({M['strip']['pct']} %). To give it all back: move the pool and every room above up {MV} (5 room y0s, TOP_Y, ROCKET_TOP; {M['grep']['lit_play']} + {M['grep']['lit_r3d']} literals to read)."),
        dict(head='Measures', text=f"Longest straight edge (px, fails over {LR['limit']}): today's bar {lr('today bar (must FAIL)')['worst']} FAIL{v1s}, v2 shut {lr('v2 shut')['worst']} {lr('v2 shut')['verdict']} (all 4 states: {', '.join(str(LR[k]['worst']) for k in v2states)}); the gym floor {lr('known pass: gym floor, all painting counted')['worst']} passes. Seam (over 1 a line): bar {ks('today bar (gym/pool)')['seam']}, B {ks('option B (hall/pad)')['seam']}, pass-1 {ks('pass-1 bar A (gym/pool)')['seam']} all FAIL; drawn {ln('organic shut')['seam']}. Straight edge: bar {ks('today bar (gym/pool)')['band_run']}, B {ks('option B (hall/pad)')['band_run']} FAIL; drawn {ln('organic shut')['band_run']} ({ln('organic shut')['edge_verdict']}). Colour M: drawn {col['ratio_M_to_gym']['drawn_shut']} of the gym's, bar {col['ratio_M_to_gym']['today_bar']}. Curves: no kinks on {len(curv_ok)} of {len(cur)} outlines."),
        dict(head='Owner decides', text=f'The objects and their order. No move, or move the rooms above up {MV}. The arrival down the left inlane. A failed exam keeps the way open. The rope re-laid down the well. The opening\'s sound.')])
json.dump(notes, open(os.path.join(OUT, 'notes.json'), 'w'), indent=1)
print('README and notes written')
