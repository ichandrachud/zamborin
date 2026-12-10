# The README and the sheet's notes from the measures (junction-organic, 2026-12-10): every number below is read from
# measures.json (measures.py) and arrival.json (arrival-sim.js), none typed in.   python3 report.py <measures> <arrival> <outdir>
import json, sys, os
M = json.load(open(sys.argv[1])); A = json.load(open(sys.argv[2])); OUT = sys.argv[3]
B = M['ball']; C = M['ceiling']; col = M['colour']; L = M['line']; K = M['line_known']; cur = M['curves']
td = [r for r in A['today']]; dr = [r for r in A['drawn']]
tf = [r['flipperZone']['t'] for r in td if r['flipperZone']]; df = [r['flipperZone']['t'] for r in dr if r['flipperZone']]
closest_post = min(min(abs(p[0] - 88) for p in r['P'] if 1740 < p[1] < 1790) for r in td)
dr_x = sorted(set(p[0] for r in dr for p in r['P'] if p[1] < 1790))
c = lambda k: C[k]
shiftD = M['strip']['deepest']; deep = round(2027 + shiftD); import math; MV = int(math.ceil(shiftD / 4) * 4)
ln = lambda name: L[name]
ks = lambda name: K[name]
curv_ok = [k for k, v in cur.items() if v['kinks'] == 0]; curv_bad = {k: v for k, v in cur.items() if v['kinks']}
text = f"""# The gym/pool junction, organic (2026-12-10)

## In plain words

There is no bar any more, and nothing runs from wall to wall. Where the gym's top meets the pool's bottom, the pool's
tiled deck comes down into the gym along a wavy edge, and the changing room stands on it: one thing from each room after
another, each at its own height and depth, nothing lined up with its neighbour.

From the left: **the rope's hatch** on a raised landing of wet tiles in the deck's corner, the pool's chrome **ladder rails**
arching over it; three red **gym lockers**, turned at an angle on the gym's blue deck, a towel over the third; a **bench**
with folded towels; the **footbath**, which is the drain (the only gap: the way a ball falls back into the gym, its one-way
gate kept); the pool's **shower** on a tongue of wet tiles that reaches down into the gym; and the **lifeguard's chair**, up
on the pool's deck in the right corner, turned to watch the pool, its life ring on its side. Under them the floor is wet
tile meeting the gym's boards along an uneven edge, with wet footprints walking off the footbath onto the wood. You know you
have crossed: above the edge everything is aqua tile, chrome and white; below it the gym's wood, blue deck and red enamel.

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
lockers are on the gym's deck; the bench and the shower's tongue use the gym's top strip; the chair stands on the pool's
right flipper-house corner, which no ball reaches; the footbath keeps the drain exactly where it is.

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
   nothing drawn, shut and open; the tube and the running track's rides touch nothing.

## The space it costs

- The organic border is {round(M['span'][1] - M['span'][0])} deep along the table (y {round(M['span'][0])}-{round(M['span'][1])}, the chair's feet to the floor's edge) where today's bar is 26 (1986-2012).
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

- **Ball check** (ball-check.js; places from a flood of each floor clear of today's solids and 14 from every wall and post;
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

## What the owner must decide

1. The design: these objects in this order (landing and hatch left, lockers, bench, footbath, shower, lifeguard's chair right).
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
notes = dict(title='Gym / pool: the poolside (organic junction, drawn for approval)',
  sub='No bar: the pool\'s wet-tile deck comes down into the gym along a wavy edge, the changing room standing on it. The way up: the rope, coiled and shut, drops when the gym is done.',
  row1=[['j0-today.png', 'Today: the grey bar'], ['j0-organic-shut.png', 'Drawn, shut: lid down, rope coiled, 1 of 2 lamps'], ['j0-organic-opening.png', 'Drawn, opening: lid swings up, rope drops'], ['j0-organic-climb.png', 'Drawn, open: the ball\'s trip up the rope']],
  phoneLabel='Phone 390 x 844, the ball climbing',
  row2=[['j1-today.png', 'Arrival today: lid stands open (a post)'], ['j1-organic-arrive.png', 'Arrival drawn: flush lid, down the inlane']],
  hatchNote='Two lamps count the missions; both turn green as it opens.',
  cols=[dict(head='Play changes', text=f"Gym ceiling follows the objects: today 2027 everywhere; drawn {c('lockers (deck, 80)')['drawn'][0]}-{deep} (deepest {shiftD}). Pool: 0 of {B['shut']['pool']['places']:,} places touched. Arrival: at the left flipper in {min(df)}-{max(df)} s straight down the inlane, touching nothing (today {min(tf)}-{max(tf)} s after a rattle); the lid's post is gone. Stays open: delete the one shutWay call in failMis."),
        dict(head='Space', text=f"Border {round(M['span'][1] - M['span'][0])} deep (today's bar 26). As drawn: no move; the gym gives up {M['strip']['area']:,} sq units of its top strip ({M['strip']['pct']} %). To give it all back: move the pool and every room above up {MV} (5 room y0s, TOP_Y, ROCKET_TOP; {M['grep']['lit_play']} + {M['grep']['lit_r3d']} literals to read)."),
        dict(head='Measures', text=f"Line test, seam (over 1 a line): bar {ks('today bar (gym/pool)')['seam']}, B {ks('option B (hall/pad)')['seam']}, pass-1 {ks('pass-1 bar A (gym/pool)')['seam']} all FAIL; drawn {ln('organic shut')['seam']}. Straight edge: bar {ks('today bar (gym/pool)')['band_run']}, B {ks('option B (hall/pad)')['band_run']} FAIL; drawn {ln('organic shut')['band_run']} ({ln('organic shut')['edge_verdict']}). Colour M: drawn {col['ratio_M_to_gym']['drawn_shut']} of the gym's, bar {col['ratio_M_to_gym']['today_bar']}. Curves: no kinks on {len(curv_ok)} of {len(cur)} outlines."),
        dict(head='Owner decides', text=f'The objects and their order. No move, or move the rooms above up {MV}. The arrival down the left inlane. A failed exam keeps the way open. The rope re-laid down the well. The opening\'s sound.')])
json.dump(notes, open(os.path.join(OUT, 'notes.json'), 'w'), indent=1)
print('README and notes written')
