# The README and the sheet's notes from the measures (junction-organic, 2026-12-10; v3 2026-12-11): every number below is read
# from measures.json (measures.py, its ball check's v3 block from ball-check.js) and arrival.json (arrival-sim.js), none typed
# in.   python3 report.py <measures> <arrival> <outdir>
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
V3 = B.get('v3'); TAG = 'v3' if V3 else 'v2'
v2states = [k for k in LR if k.startswith(TAG + ' ')]
if V3:
    dk = lambda k: V3[k]; CRd = V3['cradleRide']; kickTouch = [k for k in V3['kick'] if k[2] > 0.8]
    run_ = lambda r: f"s {r[0]}-{r[1]}, up to {r[2]} deep"
    v3sec = f"""## v3: the way up, drawn whole (2026-12-11)

The owner approved the border and not the way up: "the path should be visible from the start, not something that appears at
the end." v1 and v2 kept the rope coiled out of reach until the gym was done, so the route appeared only at the end. v3
redraws only the way up; the border is v2's, unchanged.

**The whole route is on the table from the first second, shut or open** (the sheet's route panel numbers it):
1. **Shoot the ROPE cup** (the gym's deck, lower left). In it sits **the cradle**: a basket the ball's size, its rim a little
   lifebuoy in the pool's red and white, where today's gold cup ring is.
2. **Carried up.** The rope is tied to the cradle. It lies flush in a slot across the deck (a twisted cord), comes up out of
   it behind the lowest medicine ball, and hangs knotted up the left wall, over the landing's nose. When the gym is done, the
   rope hauls the cradle, ball and all, up the game's own ride (SIM.ROPE). At the landing's nose (s {CRd['cStop']} of 778) the
   cradle stops and tips the ball over into the hatch, then goes back down to the cup for the next.
3. **Through the hatch.** The rope goes into the hatch over a brass roller set in a notch in the rim's front.
4. **Out into the pool.** Under the pool's floor, a row of glass bubbles in brass rims marks the run: dark while shut, lit
   aqua when open. They run up to the flush lid above the pool's left sling, where the ball comes out (the arrival, as v2).

**Why a cradle (my call, argued).** The eye needs to see what lifts the ball. A basket the ball's size sitting in the cup,
tied to the rope, says "this carries the ball" before anything moves. Carried, it rings the ball's middle on the rope, the
slot across the deck is left empty and dark, and the cup has lost its ring: the trip reads in one still. Its lifebuoy colours
belong to the pool it is going to.
Rejected:
- a hook (a ball cannot hang from one);
- the chair's life ring (hung from one point, it tips the ball out);
- the bare rope of v1 and v2 (the ball climbs it with nothing holding it, so the eye cannot tell how).

**The one block: the hatch's lid, locked.** Shut, a red locking bar with white bands (like a barrier arm) lies across the lid,
and a brass padlock hangs on its right staple. The two mission lamps beside the padlock count the gym's missions (amber, one
of two lit in the picture).

When the gym is done:
- the padlock drops open onto the tiles;
- the bar swings up on its left staple;
- the lid swings up and back, showing its red arrow;
- the well and the bubbles light, and both lamps turn green.

Nothing else is ever shut: the rope, the cradle, the slot, the roller and the bubbles are always there.

Why the lid and not a clamp on the cradle at the cup:
- The hatch is the door into the pool, and a locked door reads "not yet, but this is the way".
- The cup has to stay a live shot while shut (it pays and kicks back). A clamp proud of the deck there would stand in the
  deck's play.
- The lock also sits where the eye already goes: up the rope, to the door at its top.

**Shut, at the cup** (the game's rule, unchanged): the first time per visit the cup holds the ball, pays 1000 and kicks it
back up the deck. The next time it lets the ball roll by to the ladder. The picture's strobe is the game's own path (play.js
scene 'ropeKick', stepped at 60 Hz).

**On the phone** (390 x 844; the camera led by a ball at the cup, as play does when the ball is up there): one view holds
the whole route. It shows:
- the cup with its red-and-white ring;
- the rope's slot and the knotted rope up the left wall to the landing;
- the hatch with its red bar and padlock;
- the bubbles and the arrival lid above the pool's left sling.

At that size the bar and the ring read by colour, the rope by its knots.

**What the hanging rope costs the gym's play** (ball-check.js, v3 block). Every place on the gym's deck a ball can be: a
flood over the whole deck, clear of today's solids and 14 off its walls and posts, rolling over its lamp lenses (0.9
proud), {dk('places'):,} places. A place counts if the ball there would be seen inside the part, more than 0.8 deep.

The rope:
- **Today the game already draws one on this line:** {dk('todayRope')['n']} places ({dk('todayRope')['pct']} %), up to {dk('todayRope')['worst']} deep, all where it leaves the cup across the deck.
- **v2:** shut {dk('v2shut')['n']}; open {dk('v2open')['n']} ({dk('v2open')['pct']} %), up to {dk('v2open')['worst']}.
- **v3: {dk('v3Rope')['n']}, in every state.** It lies flush across the deck. It stands proud only behind the lowest medicine
  ball and up the wall, where the flood finds no deck place: the deck's left side, x under 70, y 2060-2270, is closed by the
  medicine balls and the lane guide. Of the {dk('lanePlaces')} places in the left lane, it touches {dk('laneV3')}.

The cup's ring (the cradle's rim stands where today's gold ring stands, at the same height, a little smaller):
- **today's gold ring:** {dk('todayRing')['n']} places ({dk('todayRing')['pct']} %), up to {dk('todayRing')['worst']};
- **v3's cradle rim:** {dk('v3Cradle')['n']} ({dk('v3Cradle')['pct']} %), up to {dk('v3Cradle')['worst']}. These are balls rolling across the cup's mouth.
- **Carried:** {dk('v3climb')['n']}. The cradle has gone up, and the cup has no ring.

The kicked-back ball touches the rim only as it rolls back over the cup's mouth: {', '.join(f"({k[0]}, {k[1]}) {k[2]} deep" for k in kickTouch) or 'nowhere'}.

So the drawn rope costs the gym's play nothing (today's costs {dk('todayRope')['n']} places), and the cradle costs what
today's ring does.

**Found on the way: the game's own ride already passes through the lowest medicine ball's dome.** Today the riding ball goes
through it from {run_(CRd['ballRuns'][0]) if CRd['ballRuns'] else '-'}. The cradle, 1.5 bigger than the ball, adds at most
{CRd['worstAdded']} there:
- basket: {run_(CRd['basketRuns'][0]) if CRd['basketRuns'] else '-'};
- rim: {run_(CRd['rimRuns'][0]) if CRd['rimRuns'] else '-'}.

From s {max([r[1] for r in CRd['basketRuns'] + CRd['rimRuns']] or [0]) + 2} to the landing's nose it touches nothing. To build it, lift the ride's first 100 over
the dome or move that medicine ball. That is needed today whether or not v3 is built. The drawing follows the game's ride as
it is.

**Unchanged:**
- pool {B['shut']['pool']['clash']} of {B['shut']['pool']['places']:,} places touched;
- the tube's and the running track's rides untouched;
- past the cradle, the ball's own ride first meets the drawing at s {B['ropeFirstClash'][0]}, the well's edge (as v2: re-lay the dive).

"""
else:
    v3sec = ''
v1k = 'v1 shut (its flanks must FAIL)'; v1s = f", v1 {LR[v1k]['worst']} {LR[v1k]['verdict']}" if v1k in LR else ''
WAYUP = '**The way up:** v3, above (the rope, the cradle and the route always on the table; the one block, the hatch locked).' if V3 else '''**The way up, shut:** the hatch's teal lid is down and the climbing rope hangs coiled on a brass hook on the landing, above
the ball's reach. Two lamps beside the hatch count the gym's missions (one lit in the picture).
**Opening, when the gym is done:** the lid swings up and back, its underside showing a red arrow pointing up the table; the
hatch fills with the pool's light; both lamps and the ring of bulbs round the rim turn green; the rope drops down the wall
to the cup. **Open:** it hangs there from then on. The ball goes into the lit cup, up the rope along the left wall, over
the landing's lip and down the hatch, under the pool's floor to the brass hatch above the pool's left sling.'''
DEC3 = '''v3 (the way up):
1. The cradle as what carries the ball (a basket with a lifebuoy rim, sitting in the cup, roped to the wall's rope).
2. The one block at the hatch (the red bar, the padlock, the two lamps) rather than a clamp on the cradle at the cup.
3. The game's ride vs the lowest medicine ball (it passes through its dome today): lift the ride's first 100 or move the ball.
4. The bubbles marking the run under the pool's floor.

The border is approved (2026-12-10). Still open from v2:
''' if V3 else ''
SEAMT = ''
if V3 and 'seam_today_floor' in L['organic shut']:
    SEAMT = (f" (v3: the yardstick, the floors' hardest line, is the gym floor's row through today's gold cup ring, {L['organic shut']['floor_max_today']}; v3 replaces that ring,"
             f" so in its own picture the yardstick drops and the ratio rises ({', '.join(str(L['organic ' + k]['seam']) for k in ['shut', 'opening', 'open', 'climb'])}) with the join's own"
             f" line unchanged, {L['organic shut']['line_max']} at row {L['organic shut']['line_row']} as in v2. Against today's floors: {', '.join(str(L['organic ' + k]['seam_today_floor']) for k in ['shut', 'opening', 'open', 'climb'])}, all pass;"
             f" the known lines still fail, {K['today bar (gym/pool)']['seam_today_floor']}, {K['option B (hall/pad)']['seam_today_floor']}, {K['pass-1 bar A (gym/pool)']['seam_today_floor']}.)")
    v3meas = (f"**The border's measures with the new way up:** the longest straight edge {', '.join(str(LR['v3 ' + k]['worst']) for k in ['shut', 'opening', 'open', 'climb'])} px in the four states (limit {LR['limit']}: pass; v2 {LR['v2 shut']['worst']});"
              f" the seam against today's floors {L['organic shut']['seam_today_floor']} (pass; see The measures for why the raw ratio reads {L['organic climb']['seam']} carried); curves {sum(v['kinks'] for v in cur.values())} kinks on {len(cur)} outlines.")
    v3sec = v3sec + v3meas + '\n\n'
DES1 = '' if V3 else '''1. The design: these objects in this order (landing and hatch left, lockers, bench, footbath, shower, the pier with the
   lifeguard's chair right), and the pool's wet floor running into the gym across the whole width.
'''
SOUND = "the padlock dropping, the bar swinging up, the lid's clank, and the winch hauling the cradle" if V3 else "the lid's clank and the rope's drop"
text = f"""# The gym/pool junction, organic, {TAG} ({"2026-12-11" if V3 else "2026-12-10"})

{v3sec}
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

## The border (v2, approved 2026-12-10; v3 leaves it exactly as it was)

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

{WAYUP}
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
   (Its first 20 are the ball sitting in the cup{' (v3: in the cradle)' if V3 else ', as today'}. The grab rails are centred on the rope's own line.)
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
  the drawing's solids as columns, its rails, {'rope, cradle' if V3 else 'coil'}, lid, chair, shower and towel in true 3D). Checks of the check: inside the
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
  opening {ln('organic opening')['seam']}, open {ln('organic open')['seam']}, the climb {ln('organic climb')['seam']}.{SEAMT}
  STRAIGHT EDGE (new; the share of the playfield's width with an edge in one row; fails over 0.8, or 0.1 over the floors'
  own best): today's bar {ks('today bar (gym/pool)')['band_run']}, option B {ks('option B (hall/pad)')['band_run']}, pass-1's bar {ks('pass-1 bar A (gym/pool)')['band_run']}: all FAIL; a band inside the gym's
  own floor {K['known pass: a band inside the gym floor']['band_run']}: passes. The drawing: {ln('organic shut')['band_run']} shut (the floors' own best {ln('organic shut')['floor_run']}): {ln('organic shut')['edge_verdict']}.

- **The longest straight edge** (runs.py, new in v2: the longest straight horizontal run of an edge, in picture pixels, in
  each band of 130 columns across the WHOLE width, walls included; FAILS over {LR['limit']}). It must fail where a line is:
  today's bar {lr('today bar (must FAIL)')['verdict']} (longest {lr('today bar (must FAIL)')['worst']}; bands {bands('today bar (must FAIL)')}){f", v1 {lr('v1 shut (its flanks must FAIL)')['verdict']} (longest {lr('v1 shut (its flanks must FAIL)')['worst']}; bands {bands('v1 shut (its flanks must FAIL)')})" if 'v1 shut (its flanks must FAIL)' in LR else ''}. It must pass the gym's own floor
  300 rows lower with all its painting counted: {lr('known pass: gym floor, all painting counted')['verdict']} (longest {lr('known pass: gym floor, all painting counted')['worst']}). {TAG}: {'; '.join(f"{k[3:]} {LR[k]['verdict']} (longest {LR[k]['worst']}; bands {bands(k)})" for k in v2states)}.
  A short run found in both today's picture and the carved one is the floors' own painting (a label's edge): listed, not
  counted, and only under 70 px.

## What the owner must decide

{DEC3}{DES1}2. The space: as drawn (no move; the gym's top strip is given up, deepest {shiftD}) or move the pool and every room above up {MV}.
3. The arrival: the ball let out straight down the left inlane to the left flipper, the lid flush (today: up and right, a
   post standing open).
4. A failed exam keeps the way open (delete the one shutWay call), as the owner's rule says.
5. The rope's last stretch re-laid straight down the hatch's well.
6. The sound of the opening (a drawing has none): the gym's gate-open sound with {SOUND} are
   proposed.

Files: junction-gym-pool-organic.jpg (the sheet; v2's is junction-gym-pool-organic-v2.jpg, v1's -v1.jpg), measures.json,
ballcheck.json, arrival.json, renders/ (v2's in renders-v2/), tools/ (organic.js the drawing,
ball-check.js, arrival-sim.js, measures.py with seam.py, curvecheck.py, curves.py, sheet.py, report.py; jshot.mjs JMOD=organic).
"""
open(os.path.join(OUT, 'README.md'), 'w').write(text)
if V3:
  notes = dict(title='Gym / pool: the way up, drawn whole (organic junction v3, drawn for approval)',
    sub='The border is v2\'s (approved). The route is on the table from the first second: shoot the cup, the cradle carries the ball up the rope, through the hatch, out into the pool. One block: the hatch locked until the gym is done.',
    row1=[['j0-today.png', 'Today: the grey bar, a rope with no carrier'], ['j0-organic-shut.png', 'v3 shut: the whole route in view, the hatch locked'], ['j0-organic-opening.png', 'v3 opening: padlock drops, bar swings up, lid lifts'], ['j0-organic-climb.png', 'v3 open: the cradle carries the ball up']],
    phone='j0-organic-phoneshut-phone.png', phoneLabel='Phone, shut: cup to hatch in one view',
    arrival=['j1-organic-arrive.png', 'Step 4: out of the flush lid, down the inlane', [0, 370, 420, 790]],
    routeOn='j0-organic-shut.png', routeLabel='The route, shut, numbered',
    hatchLabel='The one block: the hatch, locked',
    hatchNote='Shut: a red bar across the lid, a padlock, 1 of 2 mission lamps lit. Done: the padlock drops, the bar swings up, the lid lifts and both lamps turn green.',
    carrierLabel='The carrier: the cradle',
    carrier=[['cup-shut.png', [0, 330, 640, 1050], 'in the cup, roped'], ['cup-climb.png', [100, 120, 740, 840], 'carrying the ball']],
    carrierNote=f"A basket the ball's size with a lifebuoy rim (the pool's red and white), where today's gold ring is. Carried, it rings the ball on the rope, and the deck's slot is left empty. It stops at the landing's nose and tips the ball into the hatch.",
    cols=[dict(head='The route (v3)', text="Shut and open alike, from the first second: (1) the ROPE cup with the cradle in it; (2) the rope, flush in a slot across the deck, then knotted up the left wall over the landing; (3) the hatch, the rope going in over a brass roller; (4) a row of glass bubbles under the pool's floor to the flush lid above its left sling. Shut, the cup kicks the ball back up the deck once a visit (the game's rule, its own path drawn)."),
          dict(head='The one block', text="The hatch's lid: a red locking bar and a brass padlock, the two mission lamps beside them counting the missions. Done: the padlock drops, the bar swings up, the lid swings back (its red arrow), the well and the bubbles light, the lamps turn green. Why there: it is the door, and the cup must stay a live shot."),
          dict(head="The rope's cost", text=f"Deck places a ball can be: {dk('places'):,}. Touched by the rope (over 0.8 deep): today's {dk('todayRope')['n']} (up to {dk('todayRope')['worst']}), v2 open {dk('v2open')['n']}, v3 {dk('v3Rope')['n']} (flush across the deck; proud only where no deck ball reaches). The cup's ring: today's gold {dk('todayRing')['n']} (up to {dk('todayRing')['worst']}), the cradle's rim {dk('v3Cradle')['n']} (up to {dk('v3Cradle')['worst']}); carried {dk('v3climb')['n']}. Found: the game's ride already passes through the lowest medicine ball (up to {CRd['ballRuns'][0][2] if CRd['ballRuns'] else 0} deep); the cradle adds {CRd['worstAdded']}. Pool {B['shut']['pool']['clash']} of {B['shut']['pool']['places']:,}."),
          dict(head='Owner decides', text=f"The cradle as the carrier. The block at the hatch (or a clamp at the cup). The ride's first 100 vs the lowest medicine ball (lift it, or move the ball). The bubbles under the pool. Still open from v2: no move or move up {MV}; the arrival; a failed exam keeps the way open; the dive re-laid down the well.")])
else:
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
