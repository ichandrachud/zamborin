/* ============================================================
   Ascent · milestone 1, the training centre · A Zamborin Game

   The astronaut's climb (design v17, 2026-11-24). The world stands upright
   like a wall you climb, the camera faces it head on and follows the ball up.
   Milestone 1 is the first machine only: the training centre, three rooms
   stacked (the gym at the bottom, the tank (its files say pool), the simulator hall at the top).
   There are no balls: an oxygen gauge is your life. A fall costs the climb
   back; a fall past the gym's flippers costs a fifth of the tank. The machine
   ends with one story beat: ride the centrifuge.

     SIM   the world, the physics and the rules, no DOM. It loads in Node, so
           tools/vpinball/ascent-bots.js plays exactly what a person plays.
     PAGE  the canvas, the camera, the controls and the cards.

   The physics core is climb's (climb/play.js): a 480 Hz ball of radius 15
   against segments in a grid, accelerating flippers that are live only near
   the ball, slingshots that fire only from their face, raised rails the ball
   rides as a bead, the stuck and loop detectors, seeded variation. It is
   generalised here into a world of rooms, with zones (water, bubble vents, a
   treadmill) and a kinematic centrifuge.

   Units: x 0-600, y 0-3000, y down. Each room is 600 x 1000 and its painting
   (lacerta/art/<room>.jpg, 1117 x 1862) maps exactly onto its rectangle.
   ============================================================ */
(function (root) {
'use strict';

// ============================================================
// SIM
// ============================================================
const SIM = (function () {
  const K = {
    HZ: 480,              // physics steps a second
    G: 900,               // the training centre's gravity: climb's full G, straight down the screen
    R: 15,                // ball radius
    E_WALL: 0.42, E_RUBBER: 0.62, E_FLIP: 0.22,
    // (2026-12-07, the vault fix's follow-up: the vault's pad gives back what the nose under it gives back, not a standup's
    // 0.3: the right flipper's dumbbell shot is the vault's own shot, and at 0.3 the pad turned it off dumbbell 0 into
    // dumbbell 1. The robot's runs at the five reps in 10 s: 19% made in the old game, 11% at 0.3; 0.38 18%, 0.42 17%, 0.46 13%.
    // Weights a try, 480 games: old 43.0%, at 0.3 33.3%, at 0.42 40.9% (noise copy 42.7%). Moving the pad up the nose also
    // worked, but it hides more of the pad behind the climbing ramp's tower; this moves nothing.)
    E_VAULT: 0.42,
    GAP_TURN: 0.12,       // (2026-12-24) the tank: a rebound on a line into the gap between the flippers is turned toward one, by this much of its speed at most (offGap)
    REST: 50,             // below this closing speed a contact does not bounce
    WALLS_AGAIN: 8,       // (pass 7) the capsule: how many more times its walls are checked in a step once the ball touched one (collide)
    WALLS_DEEP: 0.01,     // (pass 7) ... and only a ball left at least this far inside a wall is pushed out again (collide)
    FEED_CURVE: true,     // (2026-12-08) a flipper house's feed is met as the one curve it is: at its nearest wall (collide)
    ROLL: 0.35,           // rolling drag while touching something, per second
    PAD_ROLL: 2.8,        // (2026-12-05) the same, rolling along a padded face (the capsule's flipper house: HOUSE_PAD)
    // (gym-1 model, 2026-12-07: the gym's padded inlane drags harder. The ball comes down the gym's inlanes much faster than
    // the capsule's (balls let go at y 650 at 300-600: at PAD_ROLL a held flipper caught 0 and 53 of 150, at 573 and 436; the
    // old sharp corner 150 and 87, at about 205); at 8, 140 and 132, at 143 and 118, and a slow ball still rolls off the mat
    // onto the flipper (150 of 150, at 52). 6 caught 102 and 120; 15 and up the ball crawls (28) and 25 holds it on the mat.)
    PAD_GYM: 8,
    // (the hall's flipper house, 2026-12-09: the hall's padded inlane drags this hard. Bare, the house's curve keeps the falling
    // ball's speed and it flies past the resting flipper: a flipper pressed as an inlane ball comes down sends it back up for
    // 190 ms of presses (median, 60 balls each side; flipwin.js), 290 on the thin guides, and a held flipper catches 0 of 60
    // (32). At 4.5, the feed's last walls left bare (HP.padBare): 290 ms each side (mean 285 and 282 against 285 and 284),
    // the flipped balls go where they went (x at the top of the lower table, quartiles 270-371 against 264-376), and a held
    // flipper catches 36 and 34 (32). About 2.8 (the capsule's): 240 ms, 20 caught; 8 (the gym's): balls crawl onto the
    // flipper's pivot, 9 of 60 never flippable)
    PAD_HALL: 4.5,
    AIR: 0.04,            // drag in the air, per second
    VMAX: 3000,
    SWING: 54 * Math.PI / 180,
    W_UP: 30, ACC_UP: 1400, W_DOWN: 16,
    W_UP_WET: 16,         // a flipper under water swings this fast at most
    MB_LIVE: true,        // the assault: every ball in play makes the flippers near it live (stepFlippers)
    NEAR_IN: 430, NEAR_OUT: 480,      // a flipper is live near the ball, and only in the ball's room (the glow, and the robots' eyes)
    FLIP_ALL: true,       // (the owner, 2026-12-23) every flipper moves on every press, wherever the ball is. false: only the live ones, as before
    BUMP_KICK: 640, SLING_MIN: 70,
    // A slingshot's kick (2026-12-07). The kicker's arm ADDS SLING_ADD to the ball's speed along the face's normal, on
    // top of what the rubber gives back (E_RUBBER), each kick +-SLING_SPREAD. Before, the kick only raised a slow ball to
    // 450: a ball that came in at 800 left at 496, the rubber's bounce alone, slower than it came. Now a ball thrown square
    // at a face leaves at 0.62 x its speed + 330: 100 -> 392, 300 -> 516, 800 -> 826, 1000 -> 950, 1300 -> 1136.
    // Why 330. A ball kicked square off one face lands square on the other at the same height when u^2 = g D / 0.8 (D, the
    // gap between the faces, 202-290): u 369-442 in the capsule (0.6 g), 477-571 at 1 g, 543-651 at 1.3 g. A kick held in
    // that band throws the ball back and forth with nothing a flipper can do (the old 540 did, for up to 30 s, in runs of
    // ten hits or more; the old 450 sat in the capsule's band and looped there, nine hits). An added kick settles a run of
    // sling hits at SLING_ADD / (1 - 0.62) along the normal, so it must be over ~270 (at 200 the gym looped, 59 hits). Over
    // ~340 the throw reaches the far face high enough that the posts above the slings (the gym's at (387,669), the
    // capsule's at (229,633)) knock it back down onto them: the sweep in tools/vpinball/ascent-rules-test.js, made 900
    // starts a room, finds a ball needing more than three hits in no starts in rooms 0-4 at 330 (worst 2), 2 at 350, 26 at
    // 380. The slings are never under water (the pool's water is inside its glass tank), so there is no wet kick.
    SLING_ADD: 330,
    SLING_SPREAD: 0.08,
    // SOFT SLINGS (the finishing kit, 2026-12-08; the owner's mark 13: the slings are "globally very sharp", make them
    // "softer, like the flippers"). Each corner of a sling is a round post: its rubber wraps it at the flipper tip's radius
    // (7, FLIPPERS' r2) where it was a point. SLING_RC is the corner's radius on the walls' centre line (the rubber 2 outside
    // it: 5 + 2 = 7); 0 is the sharp triangle, to the bit. The face is the same line; its straight kicks (THE SLINGS, below).
    SLING_RC: 5,
    // the apex (the 27-degree corner at the sling's top): its post 3 down the corner's bisector from the old point, rubber 7 round,
    // so it stands 4 proud of the two lines there. Inscribed as the others (21 down), its top was 16 lower than the old point's,
    // and the rope's release into the tank (it drops the ball just left of the pool's left sling's top, and the point threw
    // it back into the inlane) came down the face's side 58 times in 100 (225 releases round the rope's speed): the rules
    // test's 'the gym's way up' failed. At [3, 7], 2 in 100 (the old point: 4); at [0, 7] 10, [6, 7] 13, [10, 7] 33.
    // (the shared look, 2026-12-09: [3, 7] stood 4.3 proud of the two lines, across shots that pass close by the corner: the
    // gym's pit lost every line to it. [null, rho]: the post flush with both sides' rubber, its centre (rho - 2) / sin(half the
    // corner) down the bisector, so it blocks no line the two sides do not. [null, 2] is the old point's own reach. Measured
    // (the rope's releases into the pool, 300, still in the pool 1.5 s on): [3, 7] 300, [null, 2] 300, [null, 2.5] 598 of 600,
    // [null, 3] 582 of 600, [null, 4] 234, [null, 5] 199, the gym's own round 8 108; the rules fail from [null, 5]. Flips from the
    // cradles that reach the other sling's top post, rooms 1 to 5: 104 at [3, 7], 79 at [null, 2])
    SLING_APEX: [null, 2],
    RAIL_FRIC: 110,
    PLUNGE_V: 1900, PULL_T: 1.2,
    // (2026-12-27, the owner: the ball "gets stuck here during launch and doesn't just smoothly roll along the floor") the gym's stopwatch no longer
    // stops the ball: it slows round the last bend, at WATCH_SLOW at most, and rolls out over the lanes at WATCH_V ([off the plunger, off the track])
    WATCH_V: [160, 165], WATCH_SLOW: 2400, TRACK_EASE: 110,      // (TRACK_EASE: a ball that enters the track off its middle comes to it over this length)
    STUCK_T: 4, STUCK_D: 3,
    // oxygen (seconds of air)
    // CAN_DARK: a canister rests this long after use (the gym's relights at once off the F I T lanes, the pool's and the
    // hall's off their flag banks). 60, not 30, since the gym's became a real shot (2026-11-25): at 30 a player who
    // can make it refills faster than the air runs out, and oxygen stops being a way to lose (aimer: 1 run in 40 ran
    // out; at 60, 5 in 40, against 7 when the canister could not be made at all).
    // O2_MAX is each BALL's tank since balls came in (2026-11-28). At 180 a ball a strong player loses every 70 s or so
    // never ran dry, and an aimer that never took a canister graduated MORE often (90%) than one that refilled when low
    // (87%): the detour was a waste. At 120 refilling pays again (85% against 77%, 0.35 balls a run lost to the air).
    O2_MAX: 120, O2_DRAIN: 1, JET_GAP: 1.5, O2_CAN: 60, CAN_HOLD: 1.0, CAN_DARK: 60,
    O2_LOW: 30,           // the gauge turns coral, and a note says so, below this
    // BALLS (2026-11-28, the owner's long game; it reverses Update 18's "oxygen, not balls"): a game has BALLS balls.
    // A ball is lost past the gym's flippers (it cost 36 s of air before) or when its own air runs out; the next starts
    // at the plunger with a full tank and every drill, gate and hatch kept. The last one lost ends the game. Finishing a
    // stage gives STAGE_BALL more; the tank's hanging lifebuoy gives one more, once, after its hatch is open.
    BALLS: 3, STAGE_BALL: 1,
    // the pool
    WATER_K: 0.5,         // drag toward the water's own velocity: a linear part, per second,
    WATER_Q: 0.0008,      // and a part that grows with speed (per unit): a slow ball rolls, a fast shot is braked
    WATER_G: 0.5,         // net weight in water, as a share of G
    VENT_V: 1500,         // the bubble current's speed up a vent
    VENT_K: 8,            // how hard it takes hold of the ball, per second
    VENT_ON: 1.6, VENT_OFF: 3.0,      // vents burst: on, then still
    VENT_FORCE: null,     // tools only: hold every vent on (true) or off (false) for the shot map
    // the treadmill
    BELT_V: 240, BELT_K: 7,
    // the centrifuge
    CF_PERIOD: 4.0,       // seconds a turn while it waits
    CF_WIN: 6,            // degrees either side of the loading point where the cup takes the ball
    CF_SPIN: 2.6,         // seconds of spin-up once it has the ball
    CF_TURNS: 1.25,       // turns a second at full spin
    // (the hall's rebuild, 2026-12-09) UNLIT, the cup on the floor still gives the ball a ride: the arm takes it when it comes
    // round, spins up more gently (CF_LOW_SPIN seconds to CF_LOW_TURNS a second, about half the lit speed) and lets go at
    // CF_LOW_ANG degrees, where its flight across the hall peaks on the gallery's landing (404, 52), the G-lane kick's: the ball
    // is set down there and rolls on through the S I M lanes as after the G-lane (K.LOOP_V). 0.6525 turns is 4.1 radians a
    // second: from the cup at 148.8 degrees, (150.3, 261.3), the ball leaves at (371.6, -613.9) and peaks 0.682 s later at
    // (403.8, 51.9)
    CF_LOW_TURNS: 0.6525, CF_LOW_SPIN: 1.2, CF_LOW_ANG: 148.8,
    // (2026-12-10, the owner's note 3, "clicking either left or right button would release the ball, so where the ball lands
    // has infinite possibilities", and their choice for the way up, "B, forgiving") THE PLAYER LETS GO. From CF_PRESS seconds
    // into a ride, a press of either flipper button lets the ball go off the cup, along the arm's motion at that moment (no
    // flipper moves: none has the ball by it). It falls back into the hall where its flight takes it (letGo, cfPlan, cfFlight). Unlit,
    // no press still lets go at CF_LOW_ANG as before. Lit, THE ROOF HATCH CATCHES a release whose flight comes within CF_CATCH
    // of its middle and draws it in (hatchCatch): at full spin the releases from 140 to 176 degrees (CF.window), 36 degrees, 80 ms, wider
    // than any flipper shot in the hall (the can's 59 ms is the widest), as a choice that costs nothing if it is let pass should
    // be. Caught, it pays THE CLEAN LAUNCH, CF_CLEAN. Missed, the ball falls back into the hall, the way up still open, and the
    // next shot into the cup rides again. No press: it throws itself through the hatch at the first pass of 160 degrees after
    // CF_AUTO seconds (4.2 to 5.0 s; at full spin from 2.6 s, so the cup passes the hatch's window twice first), and pays no
    // clean launch
    CF_PRESS: 0.25, CF_AUTO: 4.2, CF_CATCH: 105, CF_CLEAN: 50000,
    // (hall-plinth, 2026-12-11, the owner's choice A) THE DROGUE: a brass docking cone sunk in the hall's navy plinth, the
    // centrifuge let-go's target (HP.drogue, letGo, drogueCatch). A let-go ball whose own flight (cfStep: the walls, the fall)
    // comes within DROGUE_R of the cone's middle while its bottom is lower than DROGUE_Z, before it comes down anywhere else, is
    // drawn into it (its line bent onto the middle, as the roof hatch's was). The cone holds it DROGUE_HOLD s while its docking
    // lights close in, pays DROGUE_PTS, then its kicker throws it along the top of the deck onto the gallery's landing in
    // DROGUE_FLY s, where it rolls on through the S I M lanes as after a ride (DROGUE_KICK_V). Docking's second step (DOCK_CLOCK s,
    // its clock starting with the ball back at the flippers, or DOCK_WAIT s after the lanes at most)
    DROGUE_R: 36, DROGUE_Z: 80, DROGUE_HOLD: 1.2, DROGUE_FLY: 0.55, DROGUE_PTS: 10000, DOCK_CLOCK: 20, DOCK_WAIT: 12,
    // (the kicker's throw sets the ball down on the landing at one of these speeds along the loop's line: every one rolls on into
    // S, I or M (measured: 140-380 do; the ride's own K.LOOP_V, 60-300, leaves a third of its balls short of the lanes))
    DROGUE_KICK_V: [150, 370],
    DRAIN_WAIT: 0.9, SCOOP_HOLD: 1.3,
    // the gym's outlanes: a kickback at the foot of each, always ready, so an outlane is never a drain
    // (2026-12-09, the owner's note 3: THE OUTLANE KICKBACKS' OWN SPEED, KB_V. They read K.KICK_V, set here at 1020; but the
    // capsule's docking-port kicker (2026-12-06) set K.KICK_V again lower in this same table, at 640, and the later one wins:
    // every outlane kickback has kicked at 640 since, and every room since was built and measured at it. 1020 back is worse
    // in every room (fixes/kb/kbmeasure.js: the hall 72 of 120 kicked balls onto a flipper or inlane, the pad 81, the gym 85,
    // against 108-117 at 640), so KB_V keeps the 640 they have had, and K.KICK_V is the docking port's alone. KB_WEIGHT: a
    // heavier ball is kicked harder by the square root of its weight (kickbacks, below), so it rises as high as at 1 g)
    KB_V: 640, KICK_VX: 0, KB_WEIGHT: true,
    KB_GATE_T: 0.5,       // (trio-div, as pad-div's) a kickback's gate lets the ball it kicked back out for this long
    // THE TRAPDOORS (2026-12-10, the owner's note 2: "when it goes the second time the ball disappears. that is odd, because
    // nothing is physically different there ... Perhaps we can have a trapdoor to the previous room that opens after the first
    // save"). In each outlane's floor, just above the kicker, a trapdoor: shut while that kickback is ready (the ball rolls over
    // it to the kicker), open once it is used. A ball that then comes down the outlane drops through it (TRAP_SINK s, seen),
    // and goes where that room's centre drain sends a ball: the tank's under the floor (TRAP_V) to its drain's chute and into
    // the gym; the gym's and the rocket's, the drain. TRAP_Y: the hole's top and foot, down the room. ?trapdoor=0 (and
    // TRAPDOOR false): as before
    TRAPDOOR: true, TRAP_Y: [866, 906], TRAP_SINK: 0.32, TRAP_V: 420,
    REPS_SET: 20,         // dumbbell hits to a set (a ring lamp every second hit); the first set is the amber drill
    // the gym ramp's mouth, half its width: a ball must cross it within this of its centre. It is the drawn mouth:
    // at 20 its posts stood 14 inside the walls the player sees, and the shot from a cradle had a 12 ms window (61%
    // of an aimer's ramp shots made it). At 34 the window is 64 ms, the easiest way up in the machine: the first
    // room teaches the climb, the pool's way up (44 ms) and the hall's (timed to the cup) are harder.
    RAMP_MOUTH: 34,
    // SOLID RAMPS (2026-11-30, the owner on the fuel line: "Balls should not travel over solid object"): a ramp lower
    // than RAMP_CLEAR over the table reaches down into a ball rolling on it. Every ramp now climbs to that height within
    // RAMP_RISE of its mouth and falls from it only in the last RAMP_DROP before its end (a real ramp's steep entrance
    // and drop-off), and those two low stretches have solid sides, with a flap across the end (out only). Anywhere
    // else a ball on the table passes under. Measured before: in 20 games a stage, a ball on the table went through a
    // ramp's low stretch 400 times in the training rooms and 800 in the rocket (the hall's loading ramp was low all along).
    RAMP_CLEAR: 38, RAMP_RISE: 60, RAMP_DROP: 40,
    SOLID_RAMPS: true,    // tools only: false at load leaves every ramp as it was before 2026-11-30; set false later, it takes their walls away
    RAMP_FRIC_G: 1400,     // the gym ramp's rolling loss going up, per second (the other rails: RAIL_FRIC); on its plastic sweep only
    // (2026-12-01) the climbing ramp's LOOP: on a tilted table a loop has a low point, and a ball that cleared its top but not
    // the climb after it rolled back into that low point and could not get back over the top: 8 balls in 40 games rode it
    // for 9 s. So the wire rolls freely (RAIL_FRIC: a ball over the top always reaches the loop's end, which is lower), and
    // from the loop's end a chain under the wire carries the ball up into the tank. The shot is still the plastic sweep's.
    CLIMB_LIFT: 520,
    // THE GYM RE-DIVIDED (gym-div, 2026-12-08): the rope's kicker holds the ball ROPE_HOLD (the climber takes hold), dark it
    // kicks it back up the deck at ROPE_KICK times its kick (once a visit); the locker holds LOCKER_HOLD, then the ball is
    // LOCKER_T under the floor and comes up through the deck's hole at LOCKER_V; the ladder's rungs slow a ball LADDER_FRIC
    CLIMB_VMAX: 760,      // the climbing ramp lets the ball onto the deck at most this fast (its end is a lip, the ball goes on up the deck)
    MEDBALL_TWIST: [0.45, 0, 0], MEDBALL_KICK: [0.8, 0.2, 0.2],   // a medicine ball's kick, a share of a pop bumper's (heavy and soft: at a full kick a deck visit lasted 5.7 s)
    // (pass 3.1, the deck as drawn: the climbing ramp's ball runs up the P lane and drops back down it onto the second ball. At
    // CLIMB_VMAX 900, 0.55 each, no lean, no turn: the P lane 15 ms of 52, the way up 5 of 48 within 6 s (gymwin). CLIMB_TURN
    // (radians, to the left) and the guides' lean TOP_TILT (degrees, feet to the left, the middle and right guides: TOP_TILT_K)
    // set it at the P lane's mouth; the two lower balls soft, so it leaves the second's shoulder down the deck's right side to
    // the flap and the cup (up within 6 s: 94 of 98 ms); the first, under the T lane, lively and thrown off true (TWIST): the
    // drawing seats it so close under the T lane's guides that a ball down that lane cannot pass it either side, only back up)
    CLIMB_TURN: 0.105, TOP_TILT: 6, TOP_TILT_K: [0, 1, 1],
    // (pass 3.1: LOCKER_V 520 -> 340, so a ball out of the deck's hole settles to the rope's cup sooner; at its jitter's floor it
    // still comes up at 305)
    TRACK_FLARE: true,      // (pass 3.1: the track's mouth flared inside the drawn kerb and bank; the walls' build, THE GYM REBUILT)
    // (pass 3.1) THE PIT's kick out of its mouth onto the right inlane, and a lap's points (the third: four times)
    // (LAP_KICK: the pit's free kick, used only with PIT_RAIL false (the rules' break); PIT_RAIL: its kicker sends the ball down
    // its way out (PIT_OUT) at PIT_OUT_V; PIT_PTS a pit visit (LAP_PTS, below, is the running track's lap); VAULT_TRIM and
    // VAULT_TSLIDE: the vault bank's tip drawn in, its targets slid up its face (the gym's derivation block says why)
    LAP_KICK: [-133, 356], PIT_PTS: 1000, PIT_OUT_V: 260, PIT_RAIL: true, VAULT_TRIM: 18, VAULT_TSLIDE: 9, BOX_CUT: 33, BOX_PADL: 11,
    ROPE_HOLD: 0.45, ROPE_KICK: 1, LOCKER_HOLD: 0.4, LOCKER_T: 0.5, LOCKER_V: 340, LADDER_FRIC: 600, ROPE_PTS: 2500, LOCKER_PTS: 2500, CLIMB_PTS: 2500,
    // (2026-12-09, the climb's play pass: the locker is a hole, as the drawing and the gym's plan have it (its mouth flat in
    // the physics), so it takes a ball rolling over it slower than LOCKER_SINK from any side, as the fuel tanks' sinkhole does
    // at SINK_V; it took only a ball moving up into it. The kerb's face runs from it down to the middle of the flippers, and a
    // ball rolled back out of the track crossed the hole at 580 to 660 and on down the face into the drain: 99 of the robots'
    // 102 gym drains in 36 games came down the middle, 34 of them off the face's side, 13 over the hole)
    LOCKER_SINK: 700,
    // (2026-12-09, the climb's play pass, the stuck balls) WEIGHT_TRIM: the weight rack's three drop targets are this much
    // shorter at each end in the physics than drawn (14 + their round ends' 5). A ball come down behind the rack from the
    // bumpers sat in the notch a dropped middle target leaves between its neighbours' ends, 28 clear for a ball of 30: 52 of
    // the robots' 102 nudges in 36 games. At 1.5, 31 clear, and two standing targets still meet (no way through between them).
    // LIP_CAP: the climbing ramp's two lips, where they come down off its bridge onto the floor, are capped across their tops
    // in the physics by one line falling 6 to the left, as a ball under the bridge sees the ramp's underside: each lip's top
    // was an open U 20 wide (the bridge's stretch of the lip is no wall), and between the lips the ramp's own underside
    // closed a dead end; 50 nudges sat there. Neither is drawn: the parts are as the drawing has them
    WEIGHT_TRIM: 1.5, LIP_CAP: true,
    // the kickbacks behind their gates (Space Cadet's out-lane kickers): 'gate', armed with each ball and by clearing a bank on
    // its side (the pennants the left, the weight rack the right), used up when it fires, and not armed the outlane loses the
    // ball; 'always', the gym's kickbacks as they were (always ready)
    GYM_KICK: 'gate',
    // the gym's gate: a door across the ramp's mouth, opened by three drills
    DOOR: true,           // tools only: false leaves the ramp open from the start, the way the gym played before the gate
    DRILL_TRAVEL: 0.6,    // seconds the light takes to run from a finished drill to its lamp on the gate
    GATE_DROP: 0.5,       // seconds the gate takes to drop, once its third lamp is lit; the ramp is open after that
    // the tank's hatch (2026-11-28, the gym's treatment for the pool, which the owner calls the tank): a steel hatch
    // across the neck's channel at the top of the right bubble column, opened by three drills
    HATCH: true,          // tools only: false leaves the tank's way up open from the start, the way it played before
    HALL_DOOR: true,      // tools only: false leaves the hall's loading ramp open from the start, as before 2026-11-28
    SIM_RUNS: 1,          // the hall's red drill: runs in the simulator (its scoop is a 22 ms shot, the hardest of the three)
    SUIT_HITS: 3,         // hits on the hanging suit (its body or its boots): the suit drill
    EGRESS_HITS: 3,       // hits on the capsule's hatch: the egress drill
    // THE ROCKET (stage 2, 2026-11-29, the owner's pick: launch g-forces). The ball's weight is the flight's: 1 g on the
    // pad; heavier once it lifts off, while the first stage burns (the engines and the fuel tanks); nearly weightless for
    // a few seconds at staging (the first stage falls away); lighter in the upper stage (the capsule). Shares of G.
    G_BURN: 1.3, G_FLOAT: 0.04, G_UPPER: 0.6,
    IGNITE_T: 2.4,        // seconds from ignition (the pad's third drill, its light arrived) to liftoff
    LIFT_RAMP: 2.0,       // seconds the weight takes to build at liftoff
    FLOAT_T: 3.0,         // seconds of the float at staging
    UPPER_RAMP: 1.0,      // seconds the upper stage takes to come up to its weight
    ROCKET_DOOR: true,    // tools only: false leaves the rocket's three ways up open from the start
    R_HITS: 2,            // the grey box's drills: hits on a drill's standup (each room's three; R3-R5 give them real parts)
    R_LIFT: 520,          // the rocket's ways up are pumped lines (the tank's bubble line): once in the mouth, the ball rides
    // THE CAPSULE's ORBIT through the window (2026-12-05, the design pass's round 2). ORBIT_WIN: what a ride through the window
    // does. 'exam' (the round 2 rules): only the ride that is the Orbit exam's last step wins the rocket; any other ride (the GO
    // gate lit by two missions) scores, counts, and the kicker under the exit pops the ball back out. 'way': any ride wins (as
    // the ring did until 2026-12-05). The shelf's speed, the kicker's hold and its kick, the ride's points.
    // THE CAPSULE's D O C K lanes (2026-12-06): what all four lit give. 'kick': the docking clamps, both kickbacks armed again
    // (a ball's kickbacks come with it; once used, only this re-arms them in the capsule); 'level': the thrusters' value up a
    // step (THR_PTS x 1, 2, 3, 5), as the fuel tanks' IGN and LOX lanes raise their bumpers'. Either way DOCK_PTS.
    DOCK_WIN: 'kick', DOCK_PTS: 5000, THR_PTS: 500,
    // (MODEL B, pass 3, 2026-12-06: THE DOCKING RAMP, off the right flipper up over the upper flipper into the left orbit. A ride
    // scores DRAMP_PTS; it is LIT (the next shot) while the D O C K lanes' reward is worth having: 'kick', a kickback down;
    // 'level', the thrusters not yet at 5x)
    DRAMP_PTS: 2500,
    ORBIT_WIN: 'exam', ORBIT_V: 400, KICK_HOLD: 0.4, KICK_V: 640, KICK_OUT: 150, ORBIT_RIDE_PTS: 25000,
    // THE ENGINES' RULES (R3, 2026-11-29). The owner: each screen "as intricate and engaging as Space cadet in terms of how
    // much has to be done or can be done". Measured then: Space Cadet runs about 14 goals at once, 7 kinds of reward that
    // change how you play, 7 ladders; every room here ran one checklist. So the engines get a RULES KIT (the other rooms
    // get it on their own parts later): drills that are chains, not counts, and things that can be done at any time,
    // each shown at its own shot. A kit room's kickbacks and centre post are EARNED, and used up when they save you.
    BALL_SAVE: 8,         // seconds of ball save from the first flip of each new ball (once a ball)
    // (2026-12-09, the climb's play pass, the coordinator's decision: the gym is the easiest room) THE GYM's SAVE: a ball lost
    // between the gym's flippers within GYM_SAVE s of entering play (the plunger's launch) comes back to the plunger (2026-12-26, the
    // owner: not resting on a flipper), GYM_SAVES TIMES A BALL (the same day, the owner: "Three saves", having seen once a ball measured: 5 of 100 middling robots reached the tank, three 20, no limit 49; before, the window started again at every
    // launch, so early losses were forgiven without end), the 75 s again from each launch. The outlanes keep their kickbacks; no other room's
    // save changes (the rocket's kit rooms keep BALL_SAVE, once a ball). The gym's foot lamp, where the kit rooms' SAVE lamp
    // stands, is lit while it holds. 0: none. 75: the shortest that meets the climb's targets with CLIMB_SAVE 30 (60 left the
    // pool reached in 64% of 36 robot games, against 65; 75, 69%)
    GYM_SAVE: 75, GYM_SAVES: 3,
    // (the same pass) THE CLIMB's SAVE, the pool and the hall only: a ball that falls between a room's flippers within
    // CLIMB_SAVE s of entering that room from below (or of its last save there) waits in that room's part (K.FEEDS; until 12-26 on its left flipper) instead
    // of falling into the room below, its window starting again at the first flip. The hall's FALL lamp is lit while it
    // holds (the rebuilt pool has no lamp there: its save shows the note). 0: none. 30: the shortest that meets the targets
    // (15 left the hall reached in 44% and graduated 22%; 30, 53% and 33%)
    CLIMB_SAVE: 30,
    // (2026-12-26, the owner: "a unique way to release the ball after losing a ball rather than just resting it on a flipper")
    // a ball back after a loss or a save waits in a part of its room and the player's press lets it out (feedBall, LETOUT). false: on
    // the left flipper, as it was. FEED_WAIT: a SAVED ball is back at once, under a player still flipping at the one they saw go:
    // for this long a press moves the flippers and does not let it out
    FEEDS: true, FEED_WAIT: 0.5,
    // Each new ball comes with both kickbacks armed and the centre post up (Space Cadet arms its kickbacks every ball);
    // the room's rules earn them again once used. Measured with the strong bot (aimer s15, 30-40 games from the pad): with
    // all three earned only, a ball lasted ~45 s and 3% of games lifted off; kickbacks each ball, 23%; and the post, 47%;
    // and the blue window at 12 s (it was 10), 63% (median 117 s in the engines), staging 48%, orbit 30% (the grey box's
    // 30%). Random flipping lifts off in 10% (the grey box: 48%; the gym's gate opens for it in 10%).
    KICK_NEW: true,
    POST_NEW: true,
    PUMP_SPIN: 6,         // a turbopump spins this long after a hit; while one spins the fuel line is pumped (it carries the ball)
    FUEL_RUNS: 2,         // RED: rides up the fuel line while a turbopump spins
    FUEL_LIFT: 520,       // the fuel line's pump, while a turbopump spins (the rocket's ways up: R_LIFT)
    FUEL_FRIC: 1400,      // the fuel line's rolling loss going up, per second, unpumped (the gym ramp's): only a perfect shot makes it
                          // unpumped (8 ms of flips from the left cradle; 14 with a turbopump spinning)
    // BLUE: a target on one umbilical arm, then one on the other arm within this. (First it was each arm's whole bank of
    // three, the second within 20 s: the strong bot never cleared both banks in a game, even with no time limit at all,
    // since a bank standing flat on a wall is three separate hard shots. Clearing a whole bank is now its side's kickback.)
    UMB_WIN: 12,
    // (engines-1 model, 2026-12-07: THE ENGINES' MISSIONS, chosen at the vent stack, in place of the three drills; the exam's clock)
    // (UMB_MIS: Umbilicals' second arm. At UMB_WIN's 12 s the aimer passed 31% of tries, below Fuel (grade 3, 45%) and the
    // Countdown: in 33 of 45 lost tries it had hit the first arm and run out of time for the other. 20 s: 47%; 30 s: 57%, between
    // Pressure check (67%) and Fuel, where grade 2 belongs. engines-1 robots, 60 games each)
    ENG_MIS: true, EXAM_T_ENG: 60, UMB_MIS: 30,
    // (engines build, 2026-12-07, the owner's choice 3: a room's way up opens after MIS_WAY missions passed, or its exam alone: two,
    // in every room (the pad as the tanks and the capsule; with one, the aimer lifted off the pad in 95% of games))
    MIS_WAY: 2,
    // (VP28, 2026-12-23, the owner: "Getting on task should be a two step process and it should be clearly marked"; "the entire play has
    // to be completely planned". The gym and the tank, to the plan the owner approved: a target chooses a mission, a second, fixed shot
    // accepts it, and nothing starts otherwise. The exam is locked until the other three are passed; the way up opens after all four.
    // The other five rooms followed the same day, to the same plan)
    TWO_STEP: true,
    MIS_KEEP: true,       // a running mission outlives its ball (keepMis); false: lost with it, as until 2026-12-26
    SAVE_MAX: 20,         // seconds a room's saver parts can save for its exam (T O P, lifebuoys, beacons, valves, ring frames, thrusters, the HQ's upper bumpers)
    FRAME_SAVE: 7,        // a ring frame knocked down saves this many
    LADDER_T: 60,         // the fuel line's ladder loses a rung this long after the last ride
    COMBO_T: 6,           // a ride this soon after the last one ends is a combo: its award doubled
    MULT_T: 30,           // the throttle's multiplier steps back one this long after the last clear
    LVL_T: 60,            // the bumpers lose a level this long after the last I G N set
    SKILL_T: 4,           // the skill shot: this long after the first flip of a new ball
    VENT_PER: 30, VENT_LIT: 10, VENT_O2: 20,    // the vents: each lit VENT_LIT s in every VENT_PER, out of step; +VENT_O2 s of air
    // THE ENGINES as a building (2026-12-02): the LOX line's fork turns up into the dome's hatch FORK_T after liftoff (the
    // hatch's door opens at liftoff, so no ball is coming in while it swings); the vent stack holds the ball STACK_HOLD, then
    // its kicker puts it on the fuel line's last stretch at STACK_V; the oxygen locker's chute under the floor runs at PIPE_V
    FORK_T: 0.5, STACK_HOLD: 0.35, STACK_V: 360,
    // the skirt's landings let the ball go somewhere between these speeds (the hall's loop's way: at the rides' own speed every
    // ball flew over two lanes and dropped through the far one, N 160 times in 160). The LOX line lights I or G (33 / 24 / 3
    // of 60), the fuel line and the vent stack N (lane N's guide turns back a ball heading left); the flippers move the lit lane
    LOX_V: [40, 260], FUEL_V: [60, 260],
    // THE FUEL TANKS as a building (2026-12-02): the pump's chain (the helix takes about 2.7 s), the speed it lets the ball out
    // onto the deck at, heading up into the L O X lanes; the feed line's chute off the riser lets it go somewhere between
    // FEED_V's two; the spillway's chain; the separation bolts lit in turn, BOLT_T each, a round of all three within BOLT_ROUND
    // (VP28: PUMP_OUT 620 -> 900 and turned PUMP_ANG degrees left, straight up into lane L: a letter on 40 of 40 rides, 25% before)
    PUMP_V: 320, PUMP_OUT: 900, PUMP_ANG: 20, FEED_V: [80, 300], SPILL_V: 220, VALVE_HOLD: 0.35, BOLT_T: 3, BOLT_ROUND: 30,
    // THE CAPSULE (2026-12-02): the guidance stars lit in turn, STAR_T each; the staging hatch throws the ball up toward the
    // window at HATCH_V (it floats for FLOAT_T)
    STAR_T: 3, HATCH_V: 280,
    // each ride up the life support ramp gives LIFE_AIR s of air (the scrubbers): with the canister the only air, a hard shot
    // across (2-10 ms from a cradle), the strong bot ran out of air in 20 of 40 games started in the capsule
    LIFE_AIR: 15,
    CO2_AIR: 10,          // (trio-div) the capsule's bay: its C O 2 lanes all lit give this much air
    // THE MISSIONS (the tank and the hall, 2026-11-30). The owner: in Space Cadet "you do a reentry, you have to do launch
    // training, you can do tasks that are bumper hits. They have a certain level of difficulty. And they involve different
    // parts of the board hardware. Ours feels random." The drills were collections the ball finished by bouncing about, in
    // any order. Now each room offers four missions, chosen with the flipper buttons while its start shot carries the ball
    // (the tank's hoist, the hall's simulator), one running at a time. Grade 1 one part, a count; 2 two parts, the second
    // on a clock; 3 three parts in a fixed order; 4 THE EXAM, four parts in order on a clock, its last the way up itself.
    // Two passed, or the exam, open the way up. (The brief, Update 48.)
    // the loop lets the ball out onto the gallery somewhere between these speeds (2026-12-01: at the ride's own speed, 160-420,
    // it flew over the S I M lanes into the beacons, a lane lit 0.3 times a loop; between these it rolls down through one)
    LOOP_V: [60, 300],
    GL_THROW: 560,
    GUP_V: 420,           // (junction-organic, 2026-12-11) the launch channel's lift: the ball's speed up it, from the G-lane's kicker to the roof hatch        // (trio-div) the pump-room kicker's throw: the ball's speed along its arc onto the gallery
    SIM_LIFT: 260,        // the simulator's chain, up its first stretch into the capsule (2026-12-01)
    SIM_LAUNCH: 900,      // the capsule's launch, from its hold on up the ramp onto the gallery
    SIM_FLY: 560,         // (VP28) the simulator's launch over the beacons, down above the S I M lanes
    SIM_OUT: 600,         // and the most it leaves the doorway at (straight up, between two beacons into the nest)
    HOIST_V: 300,         // the hoist's chain: the ride up from the basket takes about two seconds (the time to choose)
    FEED_HOLD: 0.5,       // the capsule's hatch holds the ball this long, then passes it up into the basket
    // (pad-div, 2026-12-08, the launch pad re-divided) LOX_ARRIVE: the speed range the LOX line's end gives a ball at the dome
    // hatch (it lets it go up the column at whatever that takes); the hatch holds a ball HATCH_HOLD (unlit) or HATCH_UP_HOLD
    // (lit, then the way up) and kicks it out at HATCH_KICK; the flame pit takes a ball slower than PIT_V and holds it PIT_HOLD;
    // (a kickback's gate lets the ball it kicked back out for KB_GATE_T: pad-div defined it here too, at the same 0.5; lacerta-div
    // keeps the one above, so that one number is the gate's)
    LOX_ARRIVE: [140, 260], HATCH_OPEN_T: 1.5, VALVE_KICK: 0.4, VALVE_TWIST: 0.45, HATCH_HOLD: 0.6, HATCH_UP_HOLD: 0.45, HATCH_KICK: [230, 20], PIT_V: 260, PIT_HOLD: 0.8,
    MENU_HOLD: 2.6,       // the simulator holds the ball this long while its mission menu is open (SCOOP_HOLD otherwise)
    MIS_CLOCK: 10,        // grade 2: seconds for the second part, once the first is done (missed: back to the first)
    // (2026-12-06, the owner: Life support's canister clock starts when the ball is back at the flippers, not at the fifth
    // scrubber hit, while the ball is still up in the bay: 2 to 4.5 of its 10 s were gone before a flip was possible. Back at
    // the flippers = the ball free on the floor and at most FLIP_ZONE above the flippers' pivots, which it crosses before it
    // can touch a main flipper; the clock starts then, or after CAN_WAIT s whatever the ball does, so it cannot stall.)
    CAN_WAIT: 5,          // Life support's canister clock waits at most this long for the ball to be back at the flippers
    // (2026-12-06, pass 4: the tank's Airlock the same way. Its dive hole is on the gantry, and the tank has no flipper up there:
    // after the airlock the ball is held 0.5 s, rides the bubbles 2.6 s up onto the gantry, and is back at the main flippers,
    // where the player can first act on it, about 9 s after the airlock. On the old clock that left one gantry visit, the
    // first, and no time for a second. The dive hole's 10 s now start back at the flippers; a dive made while the clock waits
    // still counts. A clock that waits names where it starts (a step's `from`, a test in FROM) and the K name of its cap.)
    DIVE_WAIT: 20,        // the tank's Airlock: the dive hole's clock waits at most this long for the ball to be back at the flippers
    // (2026-12-07, the vault fix's follow-up: on the nose's lower right the vault is struck by the right flipper's shot off the
    // pennants, and Circuit is a pennant then the vault, so one flip did both 51% of the time (2% before the move): the vault
    // step came free. It now counts only once the ball has been back at the flippers after the pennant (a step's `aimed`):
    // a vault in the pennant's own flight scores, but is not the step. The wait has a cap as the clocks' waits do, so it
    // cannot stall.)
    REPS_WAIT: 10,        // (gym-div) Weights' reps: their clock starts with the ball back at the flippers, or this long after the plate
    VAULT_WAIT: 20,       // Circuit's vault: it counts once the ball is back at the flippers, or this long after the pennant
    FLIP_ZONE: 820,       // room-local y: the flippers' zone starts here (80 above the main flippers' pivots at 900)
    // (2026-12-26: 45 s until then in the hall, the fuel tanks and the capsule, less than the gym's; a shaky robot passed 4 of 83 tries in the tanks)
    EXAM_T: 60,           // grade 4: seconds for the whole exam (the capsule's)
    EXAM_T_HALL: 80, EXAM_T_TANKS: 80,     // the hall's, the fuel tanks'
    EXAM_T_GYM: 60,       // the gym's exam, the Fitness test: a lap, a plate, a pennant and the climbing ramp
    TKICK: 1,             // (pool-div) the tank's kickbacks are behind gates: ready as the ball comes up, used up, armed by the suit bank (0: always ready)
    WING_DY: 14,          // (pool-div) a ball on the deck this far past the wing's foot line has fallen off it (onto the floor in front)
    EXAM_T_TANK: 80,      // the tank's: its parts are rides of their own now (the airlock's lift, the hoist, the right tube timed to a burst); the strong bot passed 3% of tries at 50, 2% at 65, 11% at 80 (the water tank's, at 50: 23%)
    MIS_PTS: [25000, 50000, 100000, 250000],    // a mission passed, by grade
    MIS_O2: [15, 20, 30, 999],                  // and the air it gives back (the exam: a full tank)
    // THE TANK as a building (2026-12-01): the rides between its floors
    TUBE_LIFT: 560,       // a bubble tube's current while its bubbles burst (still water between: the ball sinks back out)
    AIRLIFT_V: 520,       // (pool-div) the airlock's kicker: under the floor from the airlock up onto the gantry (about 0.8 s; the bubbles
                          // took 2.5 s up through the glass tank)
    PIPE_V: 420,          // the drain pipe under the floor, from the tank's outlets to the right flipper's lane
    LAP_PTS: 5000,        // the gym's running track: a lap, to the stopwatch
    HOIST_OUT: 1150,      // (pool-div) the hoist lets the ball out onto the gantry's wing going up, into the bumpers (it was 380, at the
    HOIST_ANG: 6,         // suit); HOIST_ANG: degrees right of straight up, give or take 4. (720 at 14 struck the low bumper once and
                          // fell back: 1 bumper hit a ride, no lane, no dive. 1150 at 28 goes up between the low bumper and the right
                          // one into the A I R lanes' guides and falls back through the bumpers: 3.7 hits a ride, a lane 18% of rides;
                          // today's long hoist, over the top, 11 and 1.8: pool-div hoistout.js)
    BEACON_KICK: 1,       // the hall's beacons, under its S I M lanes: this share of a pop bumper's kick (softer, 0.65-0.8, did not
                          // shorten the bounces between lanes and beacons, and the simulator's launch rang them less)
    BOTTLE_KICK: 0.45,    // the deck's air bottles, the same (at a full kick a ball rang between them and the deck's right side for 12 s and more)
    GAUGE_KICK: 0.6,      // the engines' four pressure gauges, bumpers since 12-24 (the owner: they "only deflect the ball"), the same
    BUOY_KICK: 0.6,       // the rescue station's lifebuoys kick this share of a pop bumper's kick (soft: under the gantry they kept a ball up)
    DIVE_MAX: 520,        // the dive hole takes a ball rolling slower than this
    SINK_V: 700,          // the fuel tanks' sinkhole (option B, 2026-12-04) takes a ball slower than this: a hard shot flies over it
    GAUGE_N: 3,           // the fuel tanks' gauge bumpers: hits to put one's needle in the red (Pressurise: all three)
    SPIN_PER: 90,         // the hall's spinner turns once for every SPIN_PER units a second of the ball passing it (12 at most)
  };
  const DT = 1 / K.HZ;

  // ---------- geometry helpers (climb's) ----------
  // an open path with its corners rounded r (each in `seg` steps a quarter turn): render3d's roundOpen
  function roundPath(P, r, seg) {
    if (P.length < 3) return P; const out = [P[0]];
    for (let i = 1; i < P.length - 1; i++) {
      const a = P[i - 1], b = P[i], c = P[i + 1], l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
      if (l1 < 1e-6 || l2 < 1e-6) continue;
      const u1 = [(a[0] - b[0]) / l1, (a[1] - b[1]) / l1], u2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
      if (th > Math.PI - 0.05) { out.push(b); continue; }
      let t = r / Math.tan(th / 2); t = Math.min(t, 0.45 * Math.min(l1, l2)); const re = t * Math.tan(th / 2);
      const p1 = [b[0] + u1[0] * t, b[1] + u1[1] * t], p2 = [b[0] + u2[0] * t, b[1] + u2[1] * t], wv = [u1[0] + u2[0], u1[1] + u2[1]], wl = Math.hypot(wv[0], wv[1]) || 1, d = re / Math.sin(th / 2), C = [b[0] + wv[0] / wl * d, b[1] + wv[1] / wl * d];
      let a1 = Math.atan2(p1[1] - C[1], p1[0] - C[0]), a2 = Math.atan2(p2[1] - C[1], p2[0] - C[0]), da = a2 - a1; while (da > Math.PI) da -= Math.PI * 2; while (da < -Math.PI) da += Math.PI * 2;
      const k = Math.max(2, Math.round((seg || 8) * Math.abs(da) / (Math.PI / 2))); for (let j = 0; j <= k; j++) { const aa = a1 + da * j / k; out.push([C[0] + Math.cos(aa) * re, C[1] + Math.sin(aa) * re]); }
    }
    out.push(P[P.length - 1]); return out;
  }
  function cat(pts, n) {
    const p = [pts[0]].concat(pts, [pts[pts.length - 1]]), out = [], d = pts[0].length;
    for (let i = 1; i < p.length - 2; i++) {
      const a = p[i - 1], b = p[i], c = p[i + 1], e = p[i + 2];
      for (let k = 0; k < n; k++) {
        const t = k / n, t2 = t * t, t3 = t2 * t, q = [];
        for (let j = 0; j < d; j++) q.push(0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + e[j]) * t3));
        out.push(q);
      }
    }
    out.push(p[p.length - 2].slice());
    return out;
  }
  // a closed loop through 2D points (cat's, round the end back to the start)
  function loopCat(pts, n) {
    const m = pts.length, out = [];
    for (let i = 0; i < m; i++) {
      const a = pts[(i - 1 + m) % m], b = pts[i], c = pts[(i + 1) % m], e = pts[(i + 2) % m];
      for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t; out.push([0, 1].map((j) => 0.5 * (2 * b[j] + (-a[j] + c[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (-a[j] + 3 * b[j] - 3 * c[j] + e[j]) * t3))); }
    }
    return out;
  }
  const inPoly = (x, y, P) => { let c = false; const n = P.length; if (!n) return c; let b = P[n - 1], bu = b[1] > y; for (let i = 0; i < n; i++) { const a = P[i], au = a[1] > y; if (au !== bu && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; b = a; bu = au; } return c; };
  const dist3 = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0));
  function resample(poly, step) {
    const out = [poly[0].slice()]; let carry = 0;
    for (let i = 1; i < poly.length; i++) {
      const a = poly[i - 1], b = poly[i], L = dist3(a, b);
      let t = step - carry;
      while (t <= L) { out.push(a.map((v, j) => v + (b[j] - v) * t / L)); t += step; }
      carry = L - (t - step);
    }
    const last = poly[poly.length - 1], q = out[out.length - 1];
    if (dist3(last, q) > step * 0.3) out.push(last.slice()); else out[out.length - 1] = last.slice();
    return out;
  }
  function tangentAt(poly, i) {
    const a = poly[Math.max(0, i - 1)], b = poly[Math.min(poly.length - 1, i + 1)];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  }
  function arc(cx, cy, r, a0, a1, n) {
    const out = [];
    for (let k = 0; k <= n; k++) { const a = a0 + (a1 - a0) * k / n; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
    return out;
  }

  // ============================================================
  // THE WORLD: two machines (stages), three rooms each, bottom to top. The rocket stands on the training centre: the
  // centrifuge throws the new astronaut up through the hall's roof, and the rocket's pad is the room above.
  // ============================================================
  const ROOMS = [
    { key: 'gym', name: 'The gym', y0: 2000, xl: 40, xr: 560, stage: 0 },
    { key: 'pool', name: 'The tank', y0: 1000, xl: 22, xr: 578, stage: 0 },     // the owner's name for it (2026-11-28); its files keep 'pool'
    { key: 'sim', name: 'The simulator hall', y0: 0, xl: 40, xr: 560, stage: 0 },
    { key: 'pad', name: 'The engines', y0: -1000, xl: 40, xr: 560, stage: 1 },
    { key: 'tanks', name: 'The fuel tanks', y0: -2000, xl: 40, xr: 560, stage: 1 },
    { key: 'capsule', name: 'The capsule', y0: -3000, xl: 40, xr: 560, stage: 1 },
  ];
  // ROOM 7, THE STATION (build 2, 2026-12-15: the owner's approved v9 plan, built literally from its geometry,
  // room7-restart/tools/iso9/body.js). Part of every game since 2026-12-22 (the audit's step 2; it was on a test link).
  // &station=0 (in node ASCENT_STATION=0) leaves it out. Room-local: x 40-560, y 0 at the top to 1000; the capsule below it. ST7
  const STATION = typeof location !== 'undefined' && location && location.search != null ? /[?&]start=station(&|$)/.test(location.search) || !/[?&]station=0(&|$)/.test(location.search)
    : !(typeof process !== 'undefined' && process.env && process.env.ASCENT_STATION === '0');
  if (STATION) ROOMS.push({ key: 'station', name: 'Enemy HQ', low: 'the enemy HQ', y0: -4000, xl: 40, xr: 560, stage: 1 });
  // (a test switch: &k=v on the page's address; in node ASCENT_<K>=v)
  const TESTSW = (k, v) => (typeof location !== 'undefined' && location && location.search != null ? new RegExp('[?&]' + k + '=' + v + '(&|$)').test(location.search) : !!(typeof process !== 'undefined' && process.env && process.env['ASCENT_' + k.toUpperCase()] === v));
  // OPTION B of the capsule (VP24 build-b, Stage A, 2026-12-20), approved by the owner and the only one in play since 2026-12-22.
  // ?capb=0 (in node ASCENT_CAPB=0) brings back the old one, 259fbfd's.
  const CAPB = !TESTSW('capb', '0');
  const ST7 = (() => {
    const smooth = (P, k) => { const o = []; for (let i = 0; i < P.length - 1; i++) { const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
      for (let j = 0; j < k; j++) { const t = j / k, t2 = t * t, t3 = t2 * t; o.push([0, 1].map((c) => 0.5 * (2 * p1[c] + (-p0[c] + p2[c]) * t + (2 * p0[c] - 5 * p1[c] + 4 * p2[c] - p3[c]) * t2 + (-p0[c] + 3 * p1[c] - 3 * p2[c] + p3[c]) * t3))); } }
      o.push(P[P.length - 1]); return o; };
    const arcP = (c, r, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + (a1 - a0) * i / n) * Math.PI / 180; return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]; });
    const resampleU = (P, st) => { const o = [P[0]]; let acc = 0;
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); let t = st - acc;
        while (t <= L) { o.push([a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]); t += st; } acc = L - (t - st); }
      if (Math.hypot(o[o.length - 1][0] - P[P.length - 1][0], o[o.length - 1][1] - P[P.length - 1][1]) > st * 0.4) o.push(P[P.length - 1]); else o[o.length - 1] = P[P.length - 1]; return o; };
    const fairP = (P, n) => { let Q = P.map((p) => p.slice()); for (let k = 0; k < n; k++) Q = Q.map((p, i) => (i === 0 || i === Q.length - 1 ? p : [0.5 * p[0] + 0.25 * (Q[i - 1][0] + Q[i + 1][0]), 0.5 * p[1] + 0.25 * (Q[i - 1][1] + Q[i + 1][1])])); return Q; };
    // THE PUMP: its tank's centre, its spiral's path radius and width, the tank's radius, the spiral's outer edge
    const DZ = 60, PU = [155, 470], PR = 58, PW = 34, TR = 34, PO = PR + PW / 2;
    // THE DECK's lip, left to right: round the pump (the spiral's outer edge), over the airlock, up to the right wall
    const FRONT = [[40, 424], [62, 430], ...arcP(PU, PO + 1, 207, 335, 14),
      ...smooth([[234, 446], [250, 422], [268, 398], [290, 385], [312, 380], [334, 383], [360, 379], [400, 368], [450, 352], [500, 336], [540, 322], [560, 318]], 6)];
    const frontY = (x) => { for (let i = 1; i < FRONT.length; i++) if (FRONT[i][0] >= x) { const a = FRONT[i - 1], b = FRONT[i]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return FRONT[FRONT.length - 1][1]; };
    // the spiral: from its mouth M on the floor, one turn round the tank from 10 up to the deck's 60, then 46 on, out into S U N
    const M = [231.8, 525], T0 = -16.5, T1 = -400, SP = [[M[0], M[1], 0], [221.2, 489.3, 5]];
    for (let i = 0; i <= 44; i++) { const th = (T0 + (T1 - T0) * i / 44) * Math.PI / 180; SP.push([PU[0] + PR * Math.cos(th), PU[1] + PR * Math.sin(th), 10 + 50 * i / 44]); }
    // (build 3, v10 note 9: the spiral's top turns in to a door in the tank (body10.js); the ball is lifted up the glass column to the
    // CROWN, whirls twice round it at 158 high, and a clear chute off the crown's left runs round to the left wall and down it onto
    // the deck, into S. CROWN: from the door through the tank, up, out to the ring and twice round it; CH: the chute)
    { const t = (T1 - 8) * Math.PI / 180; SP.push([PU[0] + 47 * Math.cos(t), PU[1] + 47 * Math.sin(t), DZ]); }
    const CROWN = [[PU[0] + 16, PU[1] - 10, DZ + 2], [PU[0] + 6, PU[1] + 4, DZ + 6]];
    for (let z = 74; z <= 146; z += 8) CROWN.push([PU[0] + 4, PU[1] + 8, z]);
    for (let k = 0; k <= 6; k++) { const a = (90 + 90 * k / 6) * Math.PI / 180, r = 9 + 13 * k / 6; CROWN.push([PU[0] + 4 * (1 - k / 6) + r * Math.cos(a), PU[1] + 8 * (1 - k / 6) + r * Math.sin(a), 150 + 8 * k / 6]); }
    for (let i = 1; i <= 64; i++) { const a = (180 + 720 * i / 64) * Math.PI / 180; CROWN.push([PU[0] + 22 * Math.cos(a), PU[1] + 22 * Math.sin(a), 158]); }
    const CH = smooth([[PU[0] - 24, PU[1] - 14], [PU[0] - 34, PU[1] - 22], [96, 450], [72, 426], [57, 384], [56, 336], [60, 290], [62, 262]], 4).map((p, i, A) => [p[0], p[1], 0]);
    { const cz = [[156, 0], [150, 0.12], [138, 0.25], [120, 0.4], [100, 0.55], [80, 0.7], [DZ + 4, 0.86], [DZ, 1]], L = [0]; for (let i = 1; i < CH.length; i++) L.push(L[i - 1] + Math.hypot(CH[i][0] - CH[i - 1][0], CH[i][1] - CH[i - 1][1]));
      CH.forEach((p, i) => { const u = L[i] / L[L.length - 1]; let k = 1; while (k < cz.length - 1 && cz[k][1] < u) k++; const a = cz[k - 1], b = cz[k]; p[2] = a[0] + (b[0] - a[0]) * (u - a[1]) / ((b[1] - a[1]) || 1); }); }
    const HD = (() => { const a = CH[CH.length - 2], b = CH[CH.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; })();
    // its base's toe, down to the wall at 617; the three valves standing on it, faced to the right flipper
    const TOE = smooth([[161.5, 544.7], [138, 563], [110, 584], [76, 605], [40, 617]], 4), TA = Math.atan2(TOE[TOE.length - 1][1] - TOE[0][1], TOE[TOE.length - 1][0] - TOE[0][0]);
    const BASE = [[40, 426], ...arcP(PU, PO, 200, 85, 16), ...TOE.slice(1)];
    const valves = [[152, 552], [131, 568], [110, 584]].map(([x, y]) => [x + 0.55 * 7, y + 0.835 * 7]);
    // the four latches along the deck's face, 9 in front of it
    const latches = [392, 420, 448, 476].map((x) => [x, frontY(x) + 9, Math.atan2(frontY(x + 4) - frontY(x - 4), 8)]);
    // THE GANGWAY: one sweep from its mouth (412, 596) up the right side; it stops at the deck's edge, rising to the deck's height
    const GWC = [[412, 596], [434.8, 563.6], [455.4, 529.8], [473.7, 494.8], [489.8, 458.6], [503.4, 421.4], [514.5, 383.4], [523.2, 344.8], [529.3, 305.7], [532.8, 266.3], [533.8, 226.7], [532.1, 187.1], [527.9, 147.8]];
    let GW = resampleU(fairP(resampleU(smooth(GWC, 4), 4), 10), 6); const acc = [0];
    for (let i = 1; i < GW.length; i++) acc.push(acc[i - 1] + Math.hypot(GW[i][0] - GW[i - 1][0], GW[i][1] - GW[i - 1][1]));
    const iD = GW.findIndex((p) => p[1] < frontY(p[0])), ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    // (VP23 DECK.md, 2026-12-17) THE BANK: the deck's corner right of the right flipper (between the gangway's top, the right wall
    // and the flipper's inlane) rises off the deck, BH at the gangway, so every point of it runs down to the inlane (the floor's
    // slope pulls k times the table's own tilt a unit, as the capsule's dip: play.js DIP). Its height: from 0 at x 366 to BH at
    // x 500 (on across the gangway to the wall), faded in from ly 220 to 306; the gangway's top ends at its height, level with it
    const BH = 8, bankH = (x, ly) => BH * Math.max(0, Math.min(1, (x - 366) / 134)) * Math.max(0, Math.min(1, (ly - 220) / 86));
    const bankG = (x, ly) => (x > 366 && ly > 220 && ly < 420 ? [(bankH(x + 1, ly) - bankH(x - 1, ly)) / 2, (bankH(x, ly + 1) - bankH(x, ly - 1)) / 2] : null);
    GW = GW.slice(0, iD + 1); const GZ = acc.slice(0, iD + 1).map((s) => (DZ + BH) * ss(0, acc[iD] - 12, s));      // (pass F, the owner's 2nd note on its top: level with the deck for its last 12, so it meets the deck's surface exactly where it crosses the lip)
    // the flipper house's curved feet (left, right: world x), and the capsule's top they meet
    const FOOT7 = [smooth([[262, 990], [248, 1004], [206, 1010], [160, 1002], [124, 986], [100, 966]], 5).concat([[40, 966]]),
      smooth([[338, 990], [350, 1008], [386, 1024], [440, 1034], [496, 1032], [536, 1020], [560, 1012]], 5)];
    // (capsule option B r5: the capsule's deck curves up from room 7's floor at the join, from local 974 (CPB.gate y1, render3d
    // CAPB.zTop); the plates' feet eased up to end by it, their curves kept (a quarter as deep))
    if (CAPB) FOOT7.forEach((F) => F.forEach((p) => { if (p[1] > 960) p[1] = 960 + (p[1] - 960) * 0.25; }));      // (build 3, v10 note 5: the right foot reaches further down, its own curve, not a mirror of the left)
    // (build 3, v10 note 2) THE J E T BAYS: the left lane's guide grown into the module's cheek, the other two into fins, from the
    // hull down to y 190; the lanes keep 33 clear. jetLanes: each lane's clear x span (J, E, T)
    const jetBays = [[[428, 84], [448, 84], [448, 182], [443, 192], [434, 194], [428, 186]], [[481, 84], [485, 84], [485, 190], [481, 190]], [[518, 84], [522, 84], [522, 190], [518, 190]]];
    { const c = Math.cos(-15 * Math.PI / 180), s = Math.sin(-15 * Math.PI / 180), [a, b] = HD; HD[0] = a * c - b * s; HD[1] = a * s + b * c; }      // (VP28: the pump lets its ball out 15 degrees further left, up through S: 100% of rides, 27% before)
    return { DZ, PU, PR, PW, TR, PO, FRONT, frontY, DECK: FRONT.concat([[560, 0], [40, 0]]), arcP, smooth, M, SP, CROWN, CH, HD, TOE, jetBays, jetLanes: [[448, 481], [485, 518], [522, 560]], sunLanes: [[40, 80], [80, 117], [117, 154]],
      badges: [75, 117, 159, 201, 243, 285], ride: [[352, 108, DZ], [352, 98, DZ + 1], [351, 90, DZ + 14], [345, 81, DZ + 40], [328, 71, DZ + 63], [300, 68, DZ + 68], [250, 68, DZ + 68], [200, 68, DZ + 68], [150, 68, DZ + 68], [100, 68, DZ + 68], [62, 68, DZ + 68]], ROOMC: ['#E8823A', '#1FA39C', '#E2B21E', '#D8443A', '#3F86DB', '#A94FC0'], TOE, TA, BASE, valves, latches, GW, GZ, FOOT7,
      hull: [0, 84, 42], port: { x: 352, z: DZ + 38, r0: 40, r1: 31, y0: 78, y1: 102, y2: 130 }, pmouth: { y: 176, hw: 16, ease: 28, take: 34 },      // (pass G: the docking port sunk into the deck, no ramp: its mouth's gate line, half-width, the ease to its middle, where it is taken)
      lanes: [80, 117, 154, 446, 483, 520], laneY: [96, 140], deckBumps: [[112, 214], [222, 150], [196, 250]], floorBumps: [[492, 661]],
      deckFlip: [[220, 326, 275.7, 363.6], [380, 326, 324.3, 363.6]],
      // (VP23 DECK.md) the deck's only way off is between its flippers: each flipper's INLANE rail (left: from the chute's block to the
      // pivot; right: from the gangway's top corner to the pivot, over the bank) and its TAIL, a low wall under the bat at rest
      // from the pivot down to the lip; behind them is fenced
      inlane: { L: [[76.5, 292], [219, 313]], R: [[500, 336.3], [381, 313]] }, tail: { L: [[211.6, 338.4], [271.4, 369.9], [276, 392.2]], R: [[388.4, 338.4], [328.6, 369.9], [324, 381.7]] },
      BH, bankH, bankG, bankK: 8.64, drain: [303, 374, 28], airlock: [312, 413, 32, 54], vent: [74, 690], wayIn: [118, 795], medal: [300, 694], gauge: [140, 668],
      flares: { pump: [M, [-0.284, -0.959], 60, 44, 15, 56, 44], gangway: [[412, 596], [0.588, -0.809], 68, 50, 21] },      // (pass E, note 1: the owner's marked mouths: the pump's ONE straight slanted mouth, its sides the spiral's own walls run on, no L foot; the gangway's mouth from rail foot to rail foot, no stub)
           // (the pump's right side wider, 2026-12-15: it takes the right flipper's glancing shots)
      arrows: [[244, 568, -0.284, -0.959], [312, 494, 0, -1], [380, 632, 0.588, -0.809], [410, 452, 0.342, -0.94]],
      gate: { y: 36, xs: [52, 70, 88], lamp: [70, 66] }, pumpOut: 560 };
  })();
  // (build 3) the final mission's times: the docking's clock, its ball save, the crew's call, the ride home's speed, the ending
  const S7K = { DOCK_T: 60, SAVE_T: 10, CALL_MAX: 9, CREW_GAP: 1.1, RIDE_V: 210, ENDING_T: 17, AP_T: 0.5, AP_STEP: 0.4, AP_STEPS: 11, GETAWAY_V: 90, AP_SNAP: 0.12,
    // (pass H) THE FINALE, its times from the ball's entry (boardT): the windows dark, the three pods' launches and flight, then the
    // blasts in the getaway's order (each a building, just after the ball has passed it; the core last, once the ball is clear),
    // the sunrise, the view down the climb and back, the card
    FIN: { dark: 0.15, pods: [0.25, 0.45, 0.65], podT: 1.0, blasts: [['jet', 1.75], ['port', 2.15], ['crewR', 2.7], ['crewL', 4.15], ['arrayL', 4.45], ['arrayR', 4.7], ['pump', 5.05], ['core', 5.9]], sun: 7, down: 10, card: 21.2 } };      // (pass H: AP_STEP, each task's step of the aperture turns in 0.4 s; AP_STEPS, six badges, four clamps, the hard dock)      // (AP_T, owner notes 3: the port's aperture, shut to open in 0.5 s)
  const TOP_Y = 0, FOOT_Y = 3000, ROCKET_TOP = -3000;
  // THE ENGINES' parts (room 3), room-local x and y. First drawn over the painting (the brief, Update 41-42); then placed
  // where each flipper's shots really go (2026-11-29): from the left cradle the shots fan up the centre and out to the
  // right wall, from the right cradle up the centre-left and to the left wall, so a part in line behind another (seen from
  // its flipper) is hidden by it. A search over places, scored on each part's widest window from a cradle (the engines'
  // map: node tools/vpinball/ascent-bots.js engmap), then a hand pass. Widest windows, the better flipper: gauges 48 / 40
  // / 20 / 12 ms, umbilical banks 24 (left) / 22 (right), the throttle 10, the pumps 60 / 66, the canister 22, the fuel
  // line pumped 14 (unpumped 8), the vents 4 (left, a rebound shot) / 96 (right).
  // The valve bumpers under the I G N lanes (left of centre: the fuel line drops into them from the right); a turbopump
  // bumper low on each side; an umbilical drop bank on each wall; the four gauges as standups; the throttle, a drop bank on
  // the right wall; a vent in each top corner; the canister on the left wall; and the fuel line: a wire ramp up the right
  // hose's S and round under the dome into the lanes.
  const EP = {
    // (pad-div, 2026-12-08, THE LAUNCH PAD RE-DIVIDED: the valves on the skirt now, 20 round (24 on the floor), kicking at
    // VALVE_KICK of a bumper's: two on its right end, where the stack's kicker and the hatch's kick send the ball, and one in
    // its lobe under lane G. All three under the lanes, in the lobe (148 across, the LOX line's column up its left side), they
    // threw the ball straight back up the lane above it, round and round: half the balls dropped on the skirt were still on
    // it after 30 s (tools/lab.js). Here none is: dropped on the skirt, the median 1.1 s to leave it; up the stack's kicker,
    // 2.8 s; off the hatch's kick, 2.5 s (tools/lab4.js, 400 each, none stuck, none nudged). The right one is tucked up under
    // the dome, too close to it for a ball to get over it: at (420, 128) a ball could sit in the corner over it, between
    // the dome and the stack's flap, and the valve threw it up into the dome and caught it again (the stack's kicker's
    // balls 5.4 s on the skirt, 13 of 400 nudged out of the loop))
    valves: [[345, 132, 20], [404, 104, 20], [262, 262, 20]],
    // (pad-div: the right turbopump 10 left and 12 up: the fuel chute's inner wall, on the floor now, came within 28 of it,
    // under a ball's width, and the chute's mouth post within 26 below it; a ball coming down the chute's wall sat in the V
    // between them (the robots: 43 balls in 30 games; tools/floordrop.js, 600 balls dropped on the floor: 21 came to rest there))
    // (VP26, the audit's second wall: the left turbopump 25 left and 40 down, at (105, 660): where it stood it covered the left
    // umbilical arm from the right flipper, a 2 ms shot, 40 now; the ball still passes between it and the wall (32). The right one
    // 18 up its own line of shots, so the chute's wider mouth post leaves a ball's way (31) beside it. 300 balls dropped on each
    // side: none came to rest)
    pumps: [[105, 660, 28], [434, 548, 28]],
    // (pad-div: arm B and the throttle on the fuel chute's inner wall, facing in, where the right wall was: wallX, that wall)
    umb: [{ x: 46, ys: [460, 490, 520], face: 1 }, { x: 514, ys: [240, 270, 300], face: -1, wallX: 518 }],
    throttle: { x: 514, ys: [470, 500, 530], face: -1, wallX: 518 },
    gauges: [[110, 410], [300, 420], [380, 330], [450, 430]],
    // (2026-12-02, the owner: "are the fuel gauges supposed to be 3d and raised above the surface? Right now the ball travels
    // over the one on the right." Each gauge is a solid DRUM on the floor now, this radius, its dial its slanted top: the
    // ball strikes the drum, and a strike on its lower face, from below, lights it. Before, it was a bar 28 long under a
    // dial on a pipe 48 across and 32 up, and a ball passing beside the bar rolled under the dial's edge. 16, the shots to the
    // gauges as they were (within 6 ms); at 20 the drum stood in front of the oxygen locker and shut it, 4 ms of flips to 0)
    gaugeR: 16,
    // (2026-12-02, the engines as a building: the left vent's grille on the left vent stack's face; the right vent is the right
    // stack's hole now, at the foot of its arch, on the left flipper's long shot: a ball in it rides up onto the skirt)
    vents: [[103, 141], [490, 150]],
    // (on the skirt since 2026-12-02, its three gaps in the rim: the rim's own corners are the outer lanes' walls. As drawn,
    // with a guide at each corner too, a ball rolling down the rim's slope stopped in the corner between them)
    // (pad-div: rollovers on the skirt now, the skirt going on under them into its lobe; the two guides between them stand on
    // it, and the rim's corners are the outer lanes' walls, as before)
    lanes: { xs: [200, 250, 300], y: 165, guides: [178, 225, 275, 322] },
    // (pad-div: THE FUEL CHUTE, the fuel line at floor level: from its mouth as built, up the right wall into the right vent
    // stack's side, where the stack's kicker takes the ball up onto the skirt (STACK_UP). A floor chute, its walls on the floor;
    // it carries the ball as the line did, only while a turbopump spins. fuelW: half its width between its walls)
    fuel: [[470, 652, 0], [490, 628, 0], [512, 602, 0], [528, 572, 0], [537, 535, 0], [540, 490, 0], [541, 400, 0], [541, 300, 0], [541, 230, 0], [541, 180, 0], [541, 152, 0]],
    fuelMouth: 26, fuelW: 21,
    // (VP26, the audit's second wall: THE MOUTH OPENED. 26 to each side let in 12 ms of the left flipper's flips; every flip from
    // 548 to 577 ms struck its inner post. Now 52 toward the pump and 38 toward the wall, its two walls drawing in to the chute's
    // own width over 110 along one curve (the square of what is left of it), a horn: 44 ms. The ball rides from where across the mouth it
    // came in, drawn to the middle along the same curve, so it never meets a wall. (An S over 80 to 100 left a shelf over the inner
    // wall where 124 of 300 dropped balls sat; the horn, none))
    fuelIn: [52, 38, 110, 2],
    // (pad-div: the stack's kicker's lift, inside the stack and out onto the skirt's right end, heading left into the valves
    // (the old fuel line's last stretch, from where it left the stack, to just short of the right valve))
    stackUp: [[506, 132, 20], [492, 116, 44], [474, 106, 56], [462, 104, 57]],
    can: [64, 390, [140, 0]],     // the oxygen canister: x, y, its kick out (since 2026-12-02 its chute, CHUTE_E)
    // THE ENGINES as a BUILDING (2026-12-02; the owner on the 3D plan: "The engines looks really, really good"; iCloud
    // sketches/2026-12-02-engines-building, padgeom.js). Floor 1 is THE TANK SKIRT, a deck hung under the fuel tank's dome
    // across the top: between the dome's rim (an arc round domeC) and its own rim, which slopes down from the two vent
    // stacks to the I G N lanes, its only way down. The LOX line (the right flipper's natural shot) and the fuel line land
    // on it, and the right stack's kicker; after liftoff the LOX line's fork turns it on up over the dome into the hatch.
    deck: 56,
    domeC: [300, -650], domeR: 728,
    // (pad-div: THE SKIRT, WIDER. Its rim from the left stack down the column's left side (lane I's, the LOX line's landing
    // under it), across the lobe's foot (the drop: rimDrop, these three points), up the lobe's right side and the old rim to
    // the right stack. Its 45-degree corner keeps 33 clear of gauge 2's drum: nearer, a ball rested between them)
    // (and the lobe's right side down from lane N's guide, the rim's corner as before: right of the guide, a fourth gap fed a
    // valve that threw the ball straight back up the skirt, round and round, minutes on end)
    rim: [[121, 130], [140, 150], [156, 166], [170, 180], [178, 192], [178, 336], [300, 336], [326, 310], [326, 200], [322, 192], [360, 188], [396, 179], [428, 162], [452, 142], [474, 124]],
    rimDrop: [5, 7],
    // (rebuild-pad, 2026-12-09, the owner's mark 15, "one seamless part with softer angles": the skirt's FACE on the bay's floor
    // follows the rim with each corner rounded as the approved drawing rounds it (redesign/pad, padgeo.unit_outline: a radius a
    // rim point, 0 none), the notch at lane N's post (rim point 9) smoothed over as the drawing smooths it. Only the face a ball
    // on the floor meets: the deck's own railing, its lanes and its drop are the rim's, as before)
    rimR: [0, 20, 24, 24, 30, 0, 22, 22, 14, 0, 40, 40, 40, 30, 0], rimSkip: [9],
    // the LOX line's landing at the column's foot, a wall on its right: a ball rolling down the column rolls on down onto the
    // line's end, and back down the line to the right flipper (the line's way back, as on a real machine)
    landing: { x1: 228, top: 296 },
    stacks: [[86, 96, 48], [514, 96, 48]],
    hole: [490, 150, 18],          // the right stack's hole, under its arch: x, y, capture radius
    // (pad-div: THE DOME HATCH, the way up: a kicker at the dome's foot over lane I, at the column's head, the LOX line's end:
    // it opens for the ball the line has just thrown up the column (HATCH_OPEN_T), and for no other (open to any, 30% of the
    // stack kicker's balls rolled in along the dome's foot, and as a cup facing down still 11%, a free way up). Lit (liftoff),
    // it fires the ball up into the tank; else it pays and kicks it out right, over the lanes)
    hatch: [201.5, 96, 18],
    // (pad-div: THE FLAME PIT, in the open middle, the mission ring round it: a kickout that takes a slow ball (K.PIT_V) and
    // sends it under the floor to the vent stack's kicker, up onto the skirt)
    pit: [330, 520, 20], ringR: 52,
    kbGateY: 772,                  // (pad-div) the kickbacks' flaps, across the outlanes' tops
    // the LOX line, from the old way up's mouth (turned 13 degrees to face the right flipper) up the left side to its fork
    // (its last stretch and the fork 26 further left than drawn, by the left stack: drawn, the landing's walls stood over
    // lane I's mouth and no ball could reach that lane, so the I G N set could never be made; the drawn landing lit G and N)
    // (pad-div: THE LOX LINE CUT SHORT, 26% of the room's height: from its mouth as built (its first three points, the flare's)
    // up onto the skirt at the column's foot, heading straight up it. Its end lets the ball go up the column to the hatch)
    // (pad-div, 04:30: its mouth 7 right and 3 down, turned 22 degrees to the right flipper, not 13: a ball coming back down
    // the line (from the column's foot: 78% of the dome hatch's kicks, 27% of the stack's) went out of it straight between the
    // flippers' tips, every one (tools/lab5.js: 234 of 234), and the masher lost twice today's balls a minute; turned, it goes
    // out onto the right flipper, none between the tips. The shot up it gets easier turned, so its mouth is narrower: wayMouth)
    lox: [[262, 588, 0], [247, 550, 24], [241, 528, 38], [232, 500, 44], [222, 470, 48], [212, 438, 51], [206, 404, 54], [203, 372, 56], [201.5, 345, 56], [201.5, 322, 56]],
    // the oxygen locker: the canister's alcove in the left wall (its outline), and where its chute comes up, at the top of
    // the left inlane (as built, its kick out to the right ran straight into gauge 1). It has no lower lip: drawn out to x 98
    // under gauge 1, the lip turned away the right flipper's shots at the gauge (64 ms of flips as built, 30 with it), and
    // even short, its corner and the gauge's end held a ball between them (26 times in 60 games); under the canister the
    // alcove's back slopes back into the wall
    locker: [[40, 330], [90, 336], [100, 356], [90, 366], [58, 366], [58, 414], [40, 436]],
    chute: [114, 748],
    // the way up's mouth, half its width: the grey box's 30. Narrower does not narrow the shot (at 12 the right flipper
    // still has 62 ms: it is that flipper's natural middle shot), so it stays; the engines' skill is in its drills.
    // (pad-div: 18, with the mouth turned (lox): the way up 28 ms from the left flipper and 92 from the right (engmap), under
    // the hall's loading ramp's 58 and 104, the room below, as the skill ladder has it; at 30 it was 58 and 166, at 12, 12 and 48)
    wayMouth: 18,
    post: [300, 958, 9],      // the centre post, between the flippers' tips (every rocket room has one; it rises when earned)
  };
  // THE TANK: ASTRONAUT TRAINING (plan 2, approved by the owner on 2026-12-24; sketches/2026-12-05-finish-six/tank-redo-2026-12-23/plan-2).
  // It replaces every part the room had. On the pool, a clear cover the ball rolls on: THE STATION, its airlock facing the player and
  // three solar panels on each side, and three helmet bumpers. On the dry floor round it: the crane's platform and the hose panel
  // on the left, the dive lights and the way up on the right. Above, THE SUIT-UP DECK: two flippers, three suits with the control
  // room's hole behind them, three lanes and three air bottles. The crane is the only way onto the deck; the ball leaves it between
  // the deck's flippers. One ramp, the way up, its mouth on dry floor. Room units: x 22 to 578, y 0 at the top.
  const TP = {
    deck: 46,                                    // the deck's height over the floor
    // the pool's white edge and the deck's front edge (left wall to right), as the owner drew them; the water is flush, nothing collides with it
    poolEdge: [[385.7, 175.9], [390.3, 171.8], [395.5, 167.8], [401.1, 163.8], [404.0, 155.7], [409.7, 151.7], [415.4, 147.6], [421.2, 143.6], [426.9, 139.6], [432.7, 135.8], [438.5, 132.4], [444.6, 129.6], [450.9, 127.3], [457.6, 125.4], [464.3, 123.6], [471.1, 121.8], [477.9, 120.0], [484.5, 118.3], [490.8, 117.1], [496.2, 117.3], [500.7, 119.3], [504.8, 123.3], [508.8, 128.6], [512.7, 134.3], [516.4, 140.1], [519.7, 145.9], [521.7, 151.0], [523.1, 157.2], [523.7, 163.9], [523.8, 170.8], [523.7, 177.8], [523.5, 184.8], [523.4, 191.8], [523.2, 198.8], [523.0, 205.8], [522.7, 212.8], [522.5, 219.8], [522.2, 226.7], [521.8, 233.7], [521.5, 240.7], [521.0, 247.6], [520.5, 254.5], [519.9, 261.5], [519.2, 268.4], [518.5, 275.3], [517.6, 282.1], [516.6, 288.9], [515.5, 295.7], [514.2, 302.4], [512.7, 309.1], [511.1, 315.8], [509.3, 322.5], [507.4, 329.1], [505.4, 335.7], [503.3, 342.4], [501.2, 349.0], [499.1, 355.6], [496.9, 362.2], [494.6, 368.9], [492.4, 375.5], [490.1, 382.1], [487.8, 388.7], [485.6, 395.3], [483.2, 401.9], [480.9, 408.5], [478.6, 415.0], [476.2, 421.6], [473.9, 428.2], [471.6, 434.8], [469.2, 441.4], [466.9, 448.0], [464.6, 454.7], [462.2, 461.3], [459.8, 467.9], [457.6, 474.7], [455.5, 481.5], [453.5, 488.4], [451.7, 495.3], [450.1, 502.3], [448.7, 509.4], [447.4, 516.4], [446.3, 523.4], [445.2, 530.4], [444.1, 537.2], [443.0, 544.1], [441.8, 550.9], [440.6, 557.6], [439.1, 564.4], [437.6, 571.0], [435.9, 577.6], [434.0, 584.2], [431.9, 590.6], [429.7, 597.0], [427.2, 603.3], [424.5, 609.4], [421.5, 615.4], [418.3, 621.1], [414.8, 626.6], [410.9, 631.8], [406.7, 636.6], [402.2, 641.0], [397.3, 645.0], [392.0, 648.4], [386.5, 651.4], [380.6, 653.8], [374.5, 655.8], [368.1, 657.4], [361.6, 658.7], [354.9, 659.7], [348.2, 660.5], [341.3, 661.2], [334.4, 661.8], [327.5, 662.2], [320.6, 662.6], [313.7, 662.9], [306.8, 663.2], [299.8, 663.3], [292.9, 663.4], [286.0, 663.5], [279.1, 663.4], [272.1, 663.3], [265.2, 663.1], [258.3, 662.8], [251.4, 662.4], [244.5, 662.0], [237.7, 661.4], [230.9, 660.6], [224.2, 659.7], [217.5, 658.6], [210.9, 657.3], [204.5, 655.7], [198.1, 653.7], [191.9, 651.5], [185.8, 648.9], [179.8, 646.0], [174.0, 642.8], [168.3, 639.3], [162.9, 635.6], [157.6, 631.6], [152.7, 627.3], [148.0, 622.8], [143.8, 617.9], [139.9, 612.8], [136.5, 607.4], [133.5, 601.7], [131.0, 595.8], [128.9, 589.7], [127.2, 583.5], [126.0, 577.1], [125.2, 570.5], [124.8, 564.0], [124.7, 557.3], [124.9, 550.6], [125.4, 543.9], [126.1, 537.2], [127.1, 530.5], [128.3, 523.8], [129.6, 517.0], [131.0, 510.3], [132.5, 503.4], [134.0, 496.6], [135.5, 489.6], [136.8, 482.7], [138.1, 475.6], [139.2, 468.5], [140.0, 461.4], [140.7, 454.2], [141.2, 447.0], [141.5, 439.9], [141.6, 432.7], [141.6, 425.5], [141.2, 418.3], [140.7, 411.1], [139.9, 403.9], [138.9, 396.7], [137.5, 389.5], [135.8, 382.4], [133.7, 375.3], [131.2, 368.3], [128.1, 361.4], [124.5, 354.8], [120.4, 348.5], [115.7, 342.6], [110.6, 337.1], [105.5, 332.1], [100.5, 327.3], [96.1, 322.7], [93.1, 318.9], [92.6, 318.2], [92.4, 319.2], [95.2, 317.4], [100.3, 315.1], [106.0, 313.4], [112.0, 312.5], [118.4, 312.1], [125.2, 312.0], [132.1, 312.0], [139.1, 312.0], [146.1, 312.0], [153.2, 312.0], [160.2, 312.0], [167.2, 312.0], [174.2, 312.0], [181.4, 311.8], [188.8, 311.3], [196.2, 310.3], [203.4, 308.8], [210.3, 307.1], [217.1, 305.4], [223.9, 303.7], [230.7, 302.0], [237.5, 300.3], [244.3, 298.6], [251.1, 296.9], [258.0, 295.1], [265.0, 293.0], [272.2, 290.2], [278.9, 286.5], [285.0, 282.4], [290.8, 278.1], [296.4, 273.9], [302.0, 269.7], [307.6, 265.5], [313.2, 261.3], [318.8, 257.1], [324.5, 252.7], [330.2, 248.0], [335.6, 242.7], [340.4, 237.0], [344.8, 231.2], [348.9, 225.5], [353.0, 219.8], [357.1, 214.1], [361.2, 208.4], [365.2, 202.7], [369.3, 197.0], [373.4, 191.3], [377.4, 185.8], [381.5, 180.6]],
    poolDepth: 74,
    e6: [[7.9, 322.9], [21.5, 326.2], [35.2, 329.4], [49, 332.3], [62.7, 335], [76.5, 337.7], [90.4, 340.1], [104.2, 342.3], [118.1, 344.4], [132, 346.5], [145.9, 348.2], [159.9, 349.6], [173.9, 350.8], [187.9, 351.4], [201.9, 351.2], [215.9, 349.9], [229.6, 347.3], [243.2, 343.9], [256.7, 339.8], [269.9, 335.1], [282.9, 329.8], [295.5, 323.7], [307.7, 316.7], [319.2, 308.8], [330.1, 299.9], [340, 290.1], [348.9, 279.3], [356.6, 267.6], [363, 255.1], [368.1, 242.1], [372.6, 228.8], [377.9, 215.8], [384.8, 203.7], [393.3, 192.7], [403.1, 182.7], [414, 173.8], [425.7, 166.2], [438.1, 159.7], [451, 154.1], [464.2, 149.3], [477.7, 145.4], [491.3, 142.2], [505.1, 139.8], [520.6, 134], [521, 122]],
    e6Foot: 7,                                   // the deck's face on the floor, this far out from its edge
    deckGap: [176, 256],                         // the opening in the deck's rail, between the flippers
    deckR: 519,                                  // its right side, along the way up
    // (built, not on the plan) two short rails lead a ball down onto the deck's flippers: the right one off the deck's rail (without it
    // the bottles' balls ran behind the flipper), the left one under the crane's ring
    feed: [[[22, 212.5], [127, 240.5]], [[385, 231], [326, 241.5]]],
    deckFlip: [[134, 254, 200.7, 290.4, 'L'], [318, 254, 251.3, 290.4, 'R']],
    station: { at: [270, 432], wing: 15 },       // the mock-up: its middle, and how far its wings turn down toward their tips (degrees)
    airlock: [270, 470, 22], airLip: [30, 22], airOut: [-35, 60],  // the ball's cup in its mouth, and how it lets the ball roll out; airLip: a ball that reaches its lit ring this far either side of the middle, and this far below it, is taken (the owner, 2026-12-24: "very hard to get into")
    panels: { e: [[1.5, 27, 46, 76], [1.5, 31, 52, 76]], z: 2 },       // where each wing's three begin and end from its root (left wing, right wing: the ones a flip hardly reached are wider), and out from its middle line
    buoys: [[384, 330, 22], [444, 280, 22], [442, 364, 22]],      // the helmets
    hoses: { at: [[46, 550], [70, 535], [94, 520]], a: 32, half: 14 },      // air, water, radio; the way they face (degrees right of straight down)
    lights: { at: [[556, 550], [530, 576]], a: -52 },
    // THE CRANE: its foot on the deck, the platform (its open side turned a degrees right of straight down), the ring it sets the ball in,
    // and the push it lets it go with, along the painted steps to the left flipper
    crane: { foot: [54, 262], pad: [62, 396], a: 37, set: [58, 196], out: [250, -110], lift: 70 }, hoistMouth: 26,
    // THE WAY UP, the room's one ramp, half its width inside its rails and at its mouth
    escape: [[505.6, 474.2, 1.5], [515.4, 441.7, 1.9], [522.9, 408.1, 3.2], [529.6, 373.9, 5.3], [537.3, 339.6, 7.9], [545.3, 303.9, 12.6], [549.7, 267.7, 17.3], [551.3, 232.4, 24.6], [551.5, 197.7, 32.4], [551.0, 162.6, 41.0], [546.0, 128.0, 46.0]],
    chuteW: 21, chuteMouth: 34, chuteFlare: 150,
    suits: { at: [[146, 152], [179, 143], [212, 138]], a: 14, half: 14 },
    booth: [176, 84, 16, [0, 40]],               // the control room's hole, behind the suits, and its push
    hut: [114, 210, 62],                         // the control room's front: x from, x to, y (the gap beside it is the way round over the lanes)
    gantry: [[300, 128, 18], [378, 120, 18], [336, 185, 18]],      // the air bottles (built 2 to 8 off the plan, so that a ball has room to roll round the low one to the flipper)
    lanes: { xs: [275, 315, 353.5], y: 66, g: [254, 296, 334, 373], g0: 57, g1: 80, rad: 2.5 },
    // (2026-12-09, the climb's play pass) the pool house's feed end lifted this far (room-local, left side; the right mirrored),
    // from (193.6, 880.6) to (193.0, 873.3): a ball on a raised flipper rests at (205.5, 864.9) again, as before the house
    // (205.6, 864.9), and the suit bank's middle target is 14 ms off the left flipper (4 from the pivot's rest, 12 before)
    cradleStop: [-0.6, -7.3],
    // mark 8: the rope from the gym rises under the floor and comes up through a brass hatch above the left sling (the
    // drawing's, 15 up and left of where the rope ended, clear of the sling's post and its lip), leaving it up and to the
    // right along the old exit line. Room-local; the rope's run in the gym is GP.ropeW's (joined below the room blocks)
    ropeHatch: [117, 711, 17, 22],
    // (2026-12-09: its lid, a disc this round, hinged on the ring's left edge and standing open this many degrees, leaning out to
    // the left; render3d draws it and the physics' post is it (THE WALLS: the lid). 13, not 15: see there)
    ropeLid: { r: 13, open: 118 },
    // (deep under the floor until it is inside the hatch's mouth (r 17), then up out of it on the old heading, up and right)
    ropeIn: [[64, 1000, -24], [78, 960, -26], [92, 880, -28], [100, 800, -30], [103.4, 748.6, -30], [111.9, 725.1, -24], [115.3, 715.7, -14], [117, 711, 0]],
  };
  // THE HALL's parts (room 2, room-local). Shots go up here: from the left cradle to the top-right corner (a 120 ms window,
  // the room emptied), from the right to the top-left (186 ms); nothing stood there, and everything to hit sat low in the
  // middle facing the flippers, so the ball came straight back. Now THE LOOP: a wire ramp in high on the left, over the
  // top of the centrifuge and down into the S I M lanes; the beacon bumpers under the lanes in the top-right corner; the
  // four screens round the top of the centrifuge (the arm turns above them); a spinner in the loop; the simulator fires
  // the ball back up into the beacons.
  // THE HALL as a BUILDING (2026-12-01; the brief's Update 58, the owner's "Yes, build it" on the 3D plan, iCloud
  // sketches/2026-12-01-hall-building/hallscene.js). Two floors: the hall floor round the centrifuge, and THE CONTROL
  // GALLERY (floor 1), a deck across the top and down the right whose face is one curve round the centrifuge (FACE_R from
  // the hub, outside the arm's reach). Ways onto it: THE LOOP (the right flipper), over the pump room and onto the gallery's
  // left end, rolling on into the S I M lanes; THE SIMULATOR (the left flipper, the start shot): up a clear ramp into the
  // capsule, which holds the ball while the mission is chosen, then launches it on up the ramp through a doorway in the
  // face into the beacons. The way down: THE DROP, the gallery's bottom edge by the right wall. The four screens are set
  // into the gallery's lip, struck from the floor below and from the deck. The tank's line comes up under the floor and out
  // of a hatch over the right inlane.
  // (glane-flags, 2026-12-11, the owner's sketch owner-glane-flags-sketch.png: "the ball will be blocked by the flags. Either
  // the flags need to be moved up or the gate needs to be moved down". THE PUMP ROOM's LOWER EDGE, redrawn: from the launch
  // channel's right wall ABOVE the flap's hinge (84, 220), one straight face rising gently to the right, looking down the hall
  // at the right flipper, the warning lights along it, then rounding up into the gallery's end (the face's circle at 128
  // degrees), so the pump room's edge and the gallery's face are one moulded line. The opening under the hinge now faces open
  // floor. Was (152, 198) (122, 220) (88, 238), and the bank's lowest target hung beside the opening, at (119, 232), below the
  // hinge; now every part of the bank is above the hinge and starts just right of it, as the sketch draws it.
  // PUMP_EDGE: G, the gallery's end; face, the straight face [low end, high end] (HP.warn's); low, the edge's points from the
  // gallery's end round to the channel's wall (HP.pump's lower edge, after G)
  const PUMP_EDGE = (() => {
    // ang: the face's rise to the right (degrees); r1, r0: its rounds at its high end (into the gallery's end) and at its low end
    // (against the launch channel's right wall, x0). (glane-flags tools: a steeper face starves the top light. Rays from the
    // right flipper reach this corner in one narrow band up and to the left, and the gallery's end shadows its right side: at
    // 30 to 45 degrees the top target took 0 or 1 of 426 flips, here 12)
    const ang = 3, r1 = 10, r0 = 6, x0 = 92;
    const rd = Math.PI / 180, G = [300 + 196 * Math.cos(128 * rd), 352 - 196 * Math.sin(128 * rd)], g = [Math.sin(128 * rd), Math.cos(128 * rd)], W = [88, 238];
    const t = [Math.cos(ang * rd), -Math.sin(ang * rd)];
    // the face's high end C: where a round of radius r1 from it ends at the gallery's end G running on along the face's circle (g)
    const tu = Math.tan(Math.acos(t[0] * g[0] + t[1] * g[1]) / 2) * r1, C = [G[0] - g[0] * tu, G[1] - g[1] * tu], Q0 = [x0, C[1] + (x0 - C[0]) * t[1] / t[0]];
    // a rounded corner at C between the lines to A and to B, radius r: its points from A's side to B's
    const fillet = (A, C, B, r) => { const u = (P) => { const dx = P[0] - C[0], dy = P[1] - C[1], l = Math.hypot(dx, dy); return [dx / l, dy / l]; }, a = u(A), b = u(B);
      const ph = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1]))) / 2, d = r / Math.tan(ph), bi = u([C[0] + a[0] + b[0], C[1] + a[1] + b[1]]), h = r / Math.sin(ph);
      const O = [C[0] + bi[0] * h, C[1] + bi[1] * h], p0 = [C[0] + a[0] * d, C[1] + a[1] * d], p1 = [C[0] + b[0] * d, C[1] + b[1] * d];
      let a0 = Math.atan2(p0[1] - O[1], p0[0] - O[0]), a1 = Math.atan2(p1[1] - O[1], p1[0] - O[0]); if (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; if (a0 - a1 > Math.PI) a1 += 2 * Math.PI;
      const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 0.12)), o = []; for (let k = 0; k <= n; k++) { const q = a0 + (a1 - a0) * k / n; o.push([+(O[0] + r * Math.cos(q)).toFixed(2), +(O[1] + r * Math.sin(q)).toFixed(2)]); } return o; };
    // (the round at C, from G's side: its first point is G itself, which the gallery's face's wall starts from: left out)
    const G2 = [C[0] + g[0] * 40, C[1] + g[1] * 40];
    return { G: G.map((v) => +v.toFixed(2)), face: [Q0, C].map((p) => p.map((v) => +v.toFixed(2))), low: fillet(G2, C, Q0, r1).slice(1).concat(fillet(C, Q0, W, r0)) };
  })();
  const HP = {
    // (a nest in the gallery's top-right corner, under the S I M lanes, clear of the slope down to the drop: drawn at the
    // slope's foot they kicked every ball back up it and closed the way to the drop, gaps under a ball's width. Each a ball's
    // width and more (38+) from the next and from the lanes' ends, so a ball among them always has a way out: right under
    // the lanes a third of the loop's balls were still bouncing between lanes and bumpers 15 s on. Here a loop ride lights
    // 2.4 lanes and the beacons 15 times, and 2 in 100 stay over 15 s; a launch from the simulator, 6 beacons)
    beacons: [[430, 165, 22], [530, 175, 22], [480, 240, 22]],
    // the screens, round the lip: angles (degrees, counter-clockwise from the hub's right) on FACE_R
    screenA: [36, 58, 80, 102],
    // the S I M lanes, across the top of the gallery's right side, over the beacon nest (2026-12-01: at the top centre, apart
    // from the beacons, only the loop fed them, one lane a ride, and Docking's first part (all three) passed 7% of tries;
    // the old hall's beacons under its lanes kicked balls up through them: 57%)
    // (short, 74-100: their ends 43+ over the nest; lower, the beacons threw balls straight back up them for 15 s and more)
    lanes: { xs: [440, 480, 520], y: 87, guides: [420, 460, 500, 540], g0: 74, g1: 100 },
    // (its mouth where the right flipper's shots really cross, measured: x 150-240 at heights 300-390, heading up and to
    // the left at about 25 degrees; by the wall, where it was first drawn, it took 6 ms of flips)
    // (2026-12-01: over the pump room and onto the gallery's left end, heading on down into the S I M lanes)
    // (then on along the top of the gallery, over the deck, down to just short of the S I M lanes: let out at any of a range
    // of speeds (K.LOOP_V) it drops into S, I or M, 64 / 84 / 64 of 201 rides. That top run falls 1 in 7 all the way: the
    // wire's rolling loss is RAIL_FRIC (110), and on a level run a slow ball stopped and crept back, 9 s on the rail)
    // (high over the deck, 94-96, so a ball rolling on the gallery passes under the wire and its rider; it drops to the deck
    // only in its last 14, at the lanes. At 70-74 a deck ball would have gone through it)
    loop: [[205, 340, 0], [182, 296, 14], [150, 250, 28], [124, 196, 38], [104, 140, 48], [106, 96, 58], [132, 64, 70], [176, 46, 88], [222, 32, 94], [270, 34, 96], [320, 40, 96], [370, 47, 95], [392, 50, 94], [404, 52, 56]],
    loopMouth: 38,
    spinY: 240,                                 // the spinner, across the loop where it climbs the left wall
    // the simulator's old scoop (x, y, capture radius, its kick): off the table since 2026-12-01, its index kept
    sim: [-400, 606, 22, [0, -950]],
    deck: 50, faceR: 196,
    // (hall-plinth, 2026-12-11) THE DROGUE on the plinth (K.DROGUE_R): its middle; the brass cone's rim (radius) and mouth (its
    // height over the floor); the well's floor (the ball's bottom resting in it); where its kicker's throw lands (land: the
    // gallery's landing, the unlit ride's). Its middle where the let-go's flights come down on the plinth (measured, tools in iCloud
    // notes-12-10/plinth: drogwin.js), the plinth's front rounded round it (JHP.plinth, r: the wall's line from the middle)
    // (K.DROGUE_R 36 and K.DROGUE_Z 80, 2026-12-11: 38 ms of let-go timings, 2.186-2.222 s into the ride (the rules test measures
    // it). The proposal's 42 ms at 30 followed a flight that did not fall (the roof hatch's model); the real flight comes down on
    // the plinth's front, and at 30 it was 30 ms, at 34 36 ms, at 36 40 ms before the front was rounded round it. 80: cfStep takes a flight as down on a part 24 over its floor, 74 here)
    // (win: the arm's angles, degrees, a press at the unlit ride's full speed lets the ball go at that it catches, CF.drogueWin()
    // worked out (0.4 s: kept here for the drawing; the rules test checks the two agree))
    drogue: { at: [206, 49], rim: 19.5, r: 24, mouth: 56.5, floor: 41, land: [403.8, 51.9], win: [163.5, 172] },
    face: [128, 8],                             // the gallery's face: from this angle round to this one
    // the stairs: the railing stops at this angle, and past it the gallery's left wing is open, a ball falls off to the floor
    // (it slopes down to its end: railed all the way, the corner was a pocket; railed over the top of the curve, a ball
    // stopped where it is all but level)
    stairs: 84,
    // the simulator's ramp: its mouth turned to face the left flipper, the capsule over its first stretch, the doorway
    // where it meets the face at deck height. hold: how far up it the capsule holds the ball
    // (its mouth where the left flipper's shots to the right side really cross, 28 degrees right of straight up, and 34 either
    // side: measured from the left cradle 62 ms of flips, the widest 44 (the old scoop 66 / 40; the gym's track 48-54, the
    // tank's hoist 54). Drawn at (426, 510) facing 15 degrees it took 22.)
    // (the hall's rebuild, 2026-12-09: ONE SWEEP, the approved drawing's: from the same mouth, heading the same way, it curves
    // round onto a straight run up to the doorway at x 485.9, where the old line wandered 482-491; its heights the old line's,
    // at the same heights up the screen. Was [[462, 548, 0], [480.8, 512.7, 8], [485.4, 446.4, 22], [482, 380, 34],
    // [486, 340, 46], [490, 306, 50], [491, 290, 50]])
    simRamp: [[462, 548, 0], [472.1, 528.5, 4.4], [481, 506.2, 9.4], [485.4, 480.6, 14.8], [485.9, 452.6, 20.7], [485.9, 412.6, 28.1], [485.9, 372.6, 36.2], [485.9, 332.6, 46.9], [485.9, 300.1, 50], [486.6, 290, 50]],
    // (its last 10 lean right, so it leaves heading 6 degrees right, as the drawing's route leaves the doorway: the ball's line clears the railing's end at
    // 29 degrees by 3.9 (the old line by 4.6); straight up, it grazed it. The doorway stays where it was, the drawing's: simDoor)
    simDoor: [[467.27, 302.09], [513.08, 306.27]],
    simMouth: 34, simHold: [476, 512],
    // the drop: the gallery's bottom edge, from the doorway's right side to the right wall
    dropR: [560, 340],
    // the pump room: the block that closes the top-left corner (the loop rides over it)
    // (glane-flags: its lower edge PUMP_EDGE's, after (170, 168): was (152, 198) (122, 220) (88, 238))
    pump: [[40, 12], [165, 12], [170, 110], [170, 168], PUMP_EDGE.G].concat(PUMP_EDGE.low, [[88, 238], [60, 248], [40, 250]]),
    hatch: [500, 692],                          // where the tank's line comes up through the floor
    // THE G-LANE (trio-div, 2026-12-08, the division study's hall, Space Cadet's way: the wire loop's long ride across the
    // room becomes a lane on the floor up the left wall). Its mouth where the right flipper's late shots cross the left side
    // heading up it (measured, tools mouthwin.js: from the right cradle 36 ms widest, 47 in all; the loop's mouth 23 / 30), a
    // funnel (flare: its walls 34 out at the mouth, in to the lane's over 70; with a ramp's side rails and posts only 12 ms of
    // flips rode it all the way, with the funnel 34 widest, 36 in all: the loop's were 25 and 39, tools roomwin.js),
    // then round onto the wall and straight up it, past 1G 2G 3G and the spinner, into THE PUMP-ROOM KICKER's cup at the pump
    // room's foot. The kicker holds the ball, then throws it up over the pump room and the gallery's left wing in an arc onto
    // the gallery's top run, where the loop's wire let it go: the last three points are the loop's, so it drops into S, I or
    // M as the loop's did (K.LOOP_V). A weak shot rolls back out of the mouth.
    // (its middle 60 out from the wall's line at 44 or more, 2026-12-08: at 57.5 a riding ball, 15 round, ran 1.6 into the
    // drawn wall: trio tools bt-rides.js)
    // (the hall's rebuild, 2026-12-09: the flare in to the lane over 95, the drawing's, not 70; and THE FOOT, the drawing's
    // face from the flare's outer wall down to the cabinet wall. The drawing took the slot between them for dead: it is not.
    // Shots up the left wall went up it 2.6 times an aimer game and 6.5 a masher game, and wedged where it narrows, at
    // (50, 563), until nudged out (up to 31 s; tools sim-tools/pocket.js). The face shuts it: those shots glance off it.
    // Its line an eased spline through the drawn face, a point every 2.5: the curve check reads no kink and no jump)
    cfPark: true,      // (the hall's rebuild: the arm rests over the hole between rides, as drawn: stepArm)
    glane: { mouth: 34, flare: { s0: 0, len: 95, half: 34, round: { s: 110, t: 110, u: 45 } }, cup: [63, 284],
      // (junction-organic v4, the owner's mock) THE FLAP: hinged on the right wall of the launch channel at `hinge`; shut, across
      // the lane to the left wall (`tip`); open (v5, the owner's sketch measured: closed at 45 degrees, open straight down, the
      // same length), swung down to hang along the right wall's line under the hinge, filling the opening (`open`); `half` its
      // half-thickness; the right wall's opening under the hinge, `gap` (y, from the hinge down); out: (v5, the owner: the ball
      // comes out "to the right and down" back onto the hall's floor) the shut ball's way out of the opening, turning down to
      // the floor, where it is let go into play (play.js LOOP, railEnd)
      flapAt: { hinge: [84, 220], tip: [48, 256], open: [84, 271], half: 2.5, gap: [216, 274], out: [[88, 250], [94, 252.5], [100, 256], [105, 261]] },
      foot: [[88.30, 616.30], [87.10, 618.50], [85.90, 620.70], [84.69, 622.89], [83.41, 625.04], [82.06, 627.15], [80.61, 629.19], [79.08, 631.17], [77.48, 633.10], [75.81, 634.97], [74.09, 636.79], [72.33, 638.57], [70.52, 640.30], [68.68, 641.99], [66.80, 643.65], [64.89, 645.27], [62.96, 646.86], [61.00, 648.42], [59.02, 649.95], [57.00, 651.44], [54.96, 652.88], [52.89, 654.29], [50.80, 655.68], [48.69, 657.03], [46.56, 658.34], [44.39, 659.59], [42.20, 660.81], [40.00, 662.00]], rolls: [530, 452, 345], spinY: 400,
      lane: [[120, 600, 0], [116.96, 594.86, 0], [113.9, 589.72, 0], [110.84, 584.59, 0], [107.8, 579.44, 0], [104.78, 574.29, 0],
        [101.79, 569.11, 0], [98.84, 563.91, 0], [95.95, 558.68, 0], [93.13, 553.41, 0], [90.39, 548.1, 0], [87.75, 542.74, 0], [85.2, 537.34, 0],
        [82.77, 531.88, 0], [80.45, 526.37, 0], [78.24, 520.82, 0], [76.15, 515.22, 0], [74.19, 509.57, 0], [72.36, 503.89, 0], [70.66, 498.16, 0],
        [69.1, 492.39, 0], [67.69, 486.58, 0], [66.42, 480.74, 0], [65.3, 474.87, 0], [64.34, 468.97, 0], [63.5, 463.06, 0], [62.79, 457.12, 0],
        [62.19, 451.18, 0], [61.69, 445.22, 0], [61.27, 439.26, 0], [60.94, 433.29, 0], [60.67, 427.32, 0], [60.46, 421.35, 0], [60.29, 415.38, 0],
        [60.16, 409.4, 0], [60.06, 403.43, 0], [59.98, 397.45, 0], [59.93, 391.48, 0], [59.91, 385.5, 0], [59.9, 379.52, 0], [59.91, 373.55, 0],
        [59.94, 367.57, 0], [59.98, 361.6, 0], [60.03, 355.62, 0], [60.1, 349.64, 0], [60.16, 343.67, 0], [60.25, 337.69, 0], [60.35, 331.72, 0],
        [60.48, 325.74, 0], [60.65, 319.77, 0], [60.86, 313.8, 0], [61.13, 307.83, 0], [61.47, 301.86, 0], [61.88, 295.9, 0], [62.39, 289.94, 0],
        [63, 284, 0]],
      arc: [[65.5, 270.5, 54], [71, 255, 70], [80, 238, 84], [93, 220, 96], [110, 200, 106], [132, 180, 114], [158, 158, 119], [188, 136, 122], [222, 114, 122], [258, 95, 120], [294, 79, 116],
        [330, 65, 109], [370, 47, 95], [392, 50, 94], [404, 52, 56]] },
    // the centrifuge's cup, down at the floor (trio-div): a kickout hole at the arm's reach, `a` degrees round from the hub's
    // right (the arm's loading point is moved there); lit (the way up open), the arm comes round, lifts the ball and spins
    cfHole: { a: 210, cap: 17, kick: [150, -210] },
    // (trio-div) the oxygen canister, in off the wall (the G-lane has the wall): free in the lower centre, the one place on the
    // floor in front of none of the right flipper's left-side shots (the G-lane, the warning lights, the cup) and only one of
    // the eight lines to the screens (trio-div/hall/place.py); and THE WARNING LIGHTS, a bank of three drop targets on the
    // pump room's lower face, which looks straight down the hall at the right flipper (8 degrees off square to its cradle):
    // from the cradle they lie beyond the cup, left of the hub, the long shot up the left of the centre. (On the G-lane's inner
    // wall, the first place tried, the wall runs 23 degrees off the line to the cradle and the lowest target hid the other
    // two.) face: the pump room's edge, at: where along it, proud: out of it, half: each target's half-length
    canAt: [340, 660],
    // (junction-organic v5, the owner circled them as in the way of the ball coming back out of the G-lane's opening: the bank
    // moved up the face, its first target at its corner (152, 198), clear of the ball's way out (was at 13, 38, 63 along
    // [152, 198] [122, 220] [88, 238]))
    // (glane-flags, the owner's sketch: still in the way, its lowest target below the hinge, at (119, 232). Moving it further up
    // the old face starved the top target (1 of 3 knocked down). Now on the pump room's new lower edge (PUMP_EDGE), from just right
    // of the hinge and above it: targets at (116, 212) (138, 211) (160, 209), every part above y 220. Off the right flipper,
    // 164 ms of flips knock one down (156 before), the targets left to right 62 / 80 / 24 ms of it (tools/vpinball/junctions-organic/warnwin.js))
    warn: { face: PUMP_EDGE.face, at: [24, 46, 68], proud: 9, half: 11 },
    kbGateY: 772,
    // (the hall's flipper house, 2026-12-09, the owner's note 4: the hall takes the house (HOUSE_ROOMS). Its feed would end on the
    // pivot's circle, (193.6, 880.6), and a ball on a raised flipper would rest 5.7 nearer the pivot, as the pool's did (its suit
    // bank's middle target fell from 12 ms to 4). So, as the pool's: the feed's end lifted this far (room-local, left side; the
    // right mirrored), to (193.0, 873.3), and the ball rests at (205.5, 864.9), where it rested on the thin guide (205.6, 864.9))
    cradleStop: [-0.6, -7.3],
    // (the feed's last walls left bare, not padded (HOUSE_PAD): a ball cradled on a raised flipper rests against the feed's end,
    // and the pad's drag held it there when the flipper dropped: it rolled off 50 ms late and every shot window from the cradle
    // moved. Bare, a dropped ball rolls off as it did from the thin guide)
    padBare: 3,
  };
  // THE GYM as a BUILDING (2026-12-01; the brief's Updates 53-55, the owner's 3D plan with his curves and his loop). Two
  // floors: the gym floor (the flippers) and THE BALCONY (floor 1), a cream wall up the right side under the running track
  // and along the top under the windows, with the finish PIER at the top centre. THE RUNNING TRACK is the start shot: a
  // banked ramp off the left flipper, its mouth turned to face it, one long S up the right side, round the corner and along
  // the top to THE STOPWATCH on the pier, whose scoop holds the ball while the mission is chosen and then drops it off the
  // pier through the F I T lanes onto the lifting platform (the dumbbells). The plunger's tube runs up the right edge onto
  // the track's last stretch; a fall from the tank lands on the pier. On the left: the climbing frame (it closes the top
  // left), the vaulting box with a round nose (a target), and the wall bars bent along a bay whose face runs on from the
  // vault's nose in one S down to the outlane (the pennants and the standups on it). THE CLIMBING RAMP sweeps up off the
  // right flipper and turns to chrome wire: once round a loop above the vault, climbing, then up out of the room into the
  // tank. Room-local coordinates, as the model's (iCloud sketches/2026-12-01-gym-building/gymscene2.js).
  const GP = {
    track: [[418, 688, 0], [432.0, 663.8, 1], [446, 630, 7], [464, 600, 18], [480, 574, 30], [492, 548, 40], [498, 524, 49], [500, 500, 55], [496, 470, 55], [488, 436, 55], [478, 400, 55], [470, 362, 55], [465, 325, 55], [465, 290, 55], [470, 255, 55], [480, 222, 55], [493, 190, 55], [506, 160, 55], [516, 128, 55], [520, 98, 55], [514, 70, 55], [498, 52, 55], [472, 42, 55], [440, 39, 55], [405, 40, 55], [375, 46, 55], [350, 58, 55], [334, 77, 55], [325, 96, 53], [322, 108, 51]],
    // (its mouth turned 30 degrees to face the left flipper, and 36 either side of its middle: the drawn mouth flares that wide.
    // Measured from the left cradle, rides to the stopwatch: 30 wide 34-38 ms of flips; 36 wide 48-54 (the tank's hoist: 54))
    trackMouth: 36,
    face: 26,                                    // the balcony's face stands this far in from the track's centre line
    deck: 50,                                    // the balcony's floor, over the gym floor
    watch: [322, 114, 13],                       // the stopwatch's scoop, on the pier: x, y, capture radius
    dial: [270, 70, 31],                         // the stopwatch itself (a post on the pier)
    pier: { x0: 240, x1: 362, edge: 140 },       // the finish pier: its sides and its front edge (a ball off it drops into the lanes)
    lanes: { xs: [260, 300, 340], y: 194, guides: [240, 280, 320, 360], g0: 160, g1: 226 },
    // (each a ball's width and more (32) clear of the next, the balcony's face, the vault, the lane guides and the treadmill,
    // and none under a lane's middle. As drawn, the left one stood under the middle lane: a ball out of the lane was kicked
    // straight back up it, again and again (86 of 120 balls off the stopwatch still there after 8 s). Chosen from 30 such
    // pairs by dropping 360 balls on each (off the stopwatch, still over the platform, falls from the tank): no ball stuck,
    // 1 over 8 s, 3 hits a drop off the stopwatch (the pairs further right were cleaner still, but the lanes missed them))
    bumpers: [[320, 290, 27], [360, 380, 27], [424, 128, 27]],
    frame: [[40, 12], [240, 12], [240, 192], [40, 192]],
    // (pad: the padded nose's target, 2026-12-07: its middle on the nose at `a` degrees round from the right (90 the bottom),
    // `off` out along the nose's normal there, `half` either side along its tangent: VAULT_ID below says why there)
    vault: { cx: 158, cy: 300, ax: 82, by: 112, x0: 76, x1: 240, back: 190, pad: { a: 65, off: 5, half: 32 } },
    // the wall bars' face, from the climbing frame round under the vault's nose and down one S to the outlane's deflector
    bay: [[78, 190], [78, 300], [82, 340], [92, 368], [106, 388], [124, 402], [140, 411], [144, 432], [143, 462], [139, 494], [133, 522], [125, 550], [116, 576], [106, 602], [99, 628], [96, 652], [90, 676], [80, 698], [70, 718]],
    pennants: [500, 526, 552], marks: [586, 612],
    climb: [[255, 585, 0], [250, 546, 10], [246, 506, 25], [242, 466, 38], [238, 420, 48], [234, 370, 55], [228, 320, 60], [223, 288, 63], [222, 262, 64]],
    loop: { cx: 150, cy: 262, r: 72, rise: 54 },
    // after the loop: up over the climbing frame, out through the ceiling, up the tank's left edge to where the old
    // corkscrew let the ball out (the tank is as it was)
    climbOut: [[220, 236, 120], [213, 205, 122], [202, 172, 124], [188, 138, 126], [170, 104, 128], [150, 72, 130], [128, 42, 132], [104, 16, 134], [86, -10, 134], [78, -50, 130], [76, -120, 120], [80, -190, 100], [96, -240, 76], [118, -262, 62], [124, -276, 30]],
    // (gym-1 model, 2026-12-07) THE WAY UP past the plastic bridge, without the wire (the owner, 12-03: "I am tired of seeing
    // tubes everywhere"). way 'beam': THE BALANCE BEAM, a raised wooden beam with a groove along its top, from the bridge's end
    // in one curve up over the vaulting box's back onto THE CLIMBING FRAME's deck (frameDeck high: the gym's top floor). Its crest
    // is on the deck's front edge at y 193, under the old loop's top (190), and the beam is shorter than the loop's climb to its
    // top, so every ball that went over the loop goes over the beam (the plastic bridge, the shot, is untouched). From the crest
    // THE ROPE CLIMB carries it (K.CLIMB_LIFT): a knotted rope in a groove along the deck's front to a pulley at the left wall,
    // then up the wall in a timber trough and out through the ceiling into the tank, ending where the wire ended. The rope takes
    // the ball AT the crest, so there is no low point to sit in (the loop's low point once held balls for 9 s). way 'loop': the
    // wire loop, as before; way 'ring' (version A3): the loop's own path, drawn as a giant gymnastic ring, then the rope.
    way: 'beam',      // (MODEL ONLY: ?gymway=ring|loop in the page, GYMWAY in node, shows the other versions)
    // (heights: the deck's top stands at 80, under the rope's trough; the vault's top at 46; a rail's z enters its physics only
    // through its length, dist3)
    beam: [[217.8, 238, 68], [205.6, 217, 74], [187, 201.4, 80], [164.2, 193.1, 84]],
    rope: [[140, 191.2, 84], [112, 190, 84], [86, 188.5, 84], [68, 183, 86], [58, 168, 92], [55, 132, 102], [55, 84, 112], [56, 38, 122], [60, 6, 130], [70, -22, 134], [78, -50, 130], [76, -120, 120], [80, -190, 100], [96, -240, 76], [118, -262, 62], [124, -276, 30]],
    // (A3, the ring: from the loop's end the rope climbs back onto the deck's front and on as above)
    ringRope: [[212, 230, 120], [196, 206, 108], [176, 194, 96], [150, 191.5, 88]],
    frameDeck: 80,
    // the weight bay's hood: from the balcony's lower edge down to where it always ended, just over the rack (ended higher, at
    // 546, it left a gap over the top plate where a ball rested against the wall: 3 in 40 games)
    hood: [[560, 505], [530, 574]],
    // THE GYM RE-DIVIDED (gym-div, 2026-12-08; the owner: "See how they have divided the space. We are getting away from that
    // north star"). Space Cadet's division: compact parts at the edges, the middle open, lanes along the walls, ONE short ramp
    // to a deck, holes instead of rides. The parts below replace the balcony and its pier, the track's raised run, the climbing
    // ramp's tower and its loop/beam, the treadmill, the two standups and the vault's nose (div: false, tools only, is gym-1).
    // THE GYM REBUILT (pass 3.1, 2026-12-09: the owner's approved drawing, built as drawn). Every outline, rail and part below is
    // the drawing's own (sketches/2026-12-05-finish-six/rebuild/gym-tools/export_gym.py, from its redesign/tools, read only), in the
    // room's own y. lines: the frame's three lips (L1 the deck's right side and the ramp's right lip, L2 the ramp's left lip round
    // the shoulder and down beside the ladder, L3 the deck's left lip down the wall to the wing's foot), the running track's
    // kerb and bank (its edge, round THE PIT), the vault bank; each a wall along its outline, but where a lip stands on the
    // bridge (`bridge`: the points the ramp carries clear of the floor, s 73.6 to 232), which a floor ball passes under
    v31: {"lines":{"L1":{"pts":[284.3,584.9,283.1,581.6,282.2,577.7,281.5,572.7,280.7,567.3,280.0,562.3,279.3,556.9,278.7,551.9,278.1,546.9,277.6,542.0,277.1,536.5,276.5,530.5,276.2,527.5,275.9,524.1,275.6,521.1,275.3,517.6,275.0,514.6,274.7,511.1,274.4,508.1,274.1,504.6,273.8,501.7,273.5,498.2,273.3,495.2,272.9,491.7,272.6,488.7,272.3,485.2,272.0,481.7,271.6,477.8,271.2,474.3,270.8,470.3,270.4,466.8,270.0,462.8,269.6,459.4,269.2,455.4,268.7,450.9,268.1,446.4,267.6,442.0,267.0,437.5,266.5,433.0,265.9,428.6,265.3,424.1,264.8,419.7,264.2,415.2,263.5,410.7,262.9,406.3,262.3,401.8,261.6,397.4,261.0,392.9,260.3,388.5,259.6,384.0,259.0,380.1,258.4,376.1,257.8,372.2,257.1,367.7,256.4,363.8,255.8,359.8,255.1,355.9,254.4,351.5,253.7,347.5,253.0,343.6,252.3,339.6,251.5,335.2,250.8,331.3,250.0,326.8,249.2,322.9,248.4,318.5,247.3,312.6,246.7,309.7,246.0,306.2,245.4,303.3,244.7,299.8,244.2,296.9,243.5,293.5,242.6,289.1,241.6,284.2,240.7,279.7,239.7,274.8,238.8,270.4,237.8,265.5,236.8,260.6,235.8,255.7,234.9,251.3,233.9,246.4,232.9,241.5,231.9,236.6,231.0,232.2,230.0,227.3,229.0,222.4,228.0,217.5,226.7,212.2,225.2,207.4,223.5,203.3,221.4,199.3,218.7,195.1,215.3,190.7,211.7,186.6,208.0,182.5,204.2,178.5,200.2,174.0,197.1,170.2,194.4,166.5,191.6,161.8,189.5,157.3,188.0,152.5,186.9,147.6,186.3,142.2,186.1,138.7,186.0,135.2,186.0,131.7,185.9,128.2,185.9,124.7,185.9,121.2,185.9,117.7,185.9,114.2,185.9,110.7,185.9,107.2,185.8,103.7,185.8,100.2,185.8,96.7,185.8,93.2,185.8,89.7,185.7,86.2,185.7,82.7,185.7,78.7,185.6,75.2,185.6,71.2,185.6,67.7,185.5,63.7,185.5,60.2,185.4,56.2,185.3,52.2,185.2,48.2,185.1,44.2,185.0,40.2,184.9,36.2,184.7,31.7,184.5,28.7,184.3,25.2,184.1,21.7,183.8,18.2,183.5,14.7,183.1,11.2,182.8,7.8,182.3,4.3,181.9,0.8,181.3,-3.1,180.7,-7.1,180.1,-11.0,179.1,-16.5,178.2,-21.9,177.2,-27.3,176.1,-33.2,175.3,-37.6,174.5,-42.0,173.6,-46.5,172.7,-51.4,171.8,-55.8,170.9,-60.2,170.1,-64.6,169.1,-69.5,168.4,-75.5,168.5,-78.0,168.8,-80.0,169.3,-81.9,170.3,-83.6,171.5,-85.2,173.1,-86.4,174.9,-87.3,176.3,-87.6,178.3,-87.7,180.3,-87.2,182.1,-86.3,184.0,-84.7,185.5,-82.7,186.6,-80.5,187.4,-78.1,188.3,-74.7,189.4,-69.4,190.6,-63.5,191.8,-57.6,193.0,-51.7,194.1,-46.3,195.3,-40.4,196.5,-34.6,197.7,-28.7,198.8,-23.3,200.0,-17.4,201.2,-11.5,202.4,-5.7,203.6,0.2,204.8,6.1,205.9,12.0,207.1,17.9,208.2,23.3,209.4,29.1,210.6,35.0,211.8,40.9,213.0,46.8,214.2,52.7,215.4,58.5,216.6,64.4,217.7,69.8,218.9,75.7,220.1,81.6,221.3,87.4,222.5,93.3,223.7,99.2,224.9,105.1,226.1,111.0,227.2,116.3,228.4,122.2,229.6,128.1,230.8,134.0,232.0,139.9,233.1,145.7,234.3,151.6,235.5,157.5,236.6,162.9,237.8,168.8,239.0,174.7,240.2,180.5,241.4,186.4,242.6,192.3,243.8,198.2,245.0,204.1,246.1,209.4,247.3,215.3,248.5,221.2,249.7,227.1,250.9,233.0,252.1,238.8,253.3,244.7,254.5,250.6,255.6,256.0,256.8,261.9,258.0,267.7,259.2,273.6,260.4,279.5,261.6,285.4,262.7,291.3,263.9,297.1,264.8,301.6,265.7,306.0,266.5,310.4,267.4,314.8,268.2,319.2,269.0,323.7,269.8,328.1,270.7,332.5,271.4,336.9,272.2,341.4,273.0,345.8,273.8,350.2,274.5,354.7,275.3,359.1,276.0,363.6,276.7,368.0,277.4,372.4,278.2,377.4,278.9,381.8,279.6,386.8,280.3,391.2,281.0,396.2,281.7,401.1,282.4,406.1,283.0,410.5,283.7,415.5,284.3,419.9,284.9,424.9,285.5,429.4,286.1,434.3,286.7,439.3,287.3,444.3,287.8,448.2,288.3,452.7,288.8,457.2,289.3,461.6,289.8,465.6,290.2,470.1,290.7,474.6,291.1,479.0,291.5,482.5,291.9,486.5,292.2,490.5,292.6,494.5,292.9,498.0,293.3,501.9,293.7,505.9,294.0,509.9,294.3,513.4,294.7,517.4,295.0,521.4,295.4,525.4,295.8,529.3,296.2,533.3,296.6,537.3,297.0,541.3,297.4,544.8,297.8,548.7,298.2,552.2,298.7,556.2,299.3,560.6,300.0,565.6,300.6,570.0,301.4,575.0,301.7,579.0,301.5,583.0,301.0,584.9,300.4,586.3,299.3,587.9,298.2,589.0,297.0,589.9,295.7,590.5,294.2,590.9,292.7,591.0,291.2,590.8,289.3,590.2,288.0,589.5,286.5,588.2,285.3,586.6],"closed":true,"bridge":[18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,52,53,54,55,56,57,252,253,254,255,256,257,258,259,260,261,262,263,264,265,266,267,268,269,270,271,272,273,274,275,276,277,278,279,280,281,282,283,284,285,286,287]},"L2":{"pts":[209.2,585.6,208.8,581.1,209.0,576.1,209.3,570.6,209.5,565.6,209.6,560.1,209.7,555.1,209.7,550.1,209.6,545.1,209.4,540.1,209.2,535.1,209.0,529.6,208.7,524.1,208.3,518.7,208.1,515.7,207.8,512.2,207.6,508.7,207.3,505.2,207.0,501.7,206.7,498.2,206.4,494.7,206.1,491.2,205.7,487.3,205.3,482.8,204.8,478.3,204.4,473.8,203.9,469.4,203.4,464.9,202.9,460.4,202.5,455.9,202.0,452.0,201.5,447.5,201.0,443.0,200.4,438.5,199.9,434.1,199.3,429.6,198.7,425.2,198.2,420.7,197.6,416.2,197.0,411.8,196.4,407.3,195.7,402.9,195.1,398.4,194.4,394.0,193.8,389.5,193.1,385.0,192.5,381.1,191.8,376.6,191.2,372.7,190.5,368.3,189.8,364.3,189.1,359.9,188.4,355.4,187.6,351.0,186.9,347.6,186.0,344.2,184.2,339.0,183.0,336.8,181.6,334.7,180.0,332.8,178.6,331.4,176.6,329.9,174.4,328.7,172.0,327.9,170.1,327.4,168.1,327.2,165.6,327.2,163.1,327.6,160.7,328.3,156.6,330.1,152.2,333.3,148.4,336.7,145.3,339.8,142.1,343.0,138.9,346.2,135.6,349.3,131.4,352.9,127.0,356.2,123.3,358.6,119.4,360.9,114.4,363.3,111.7,364.6,108.5,366.0,105.8,367.2,102.6,368.7,99.6,370.4,97.1,372.2,94.3,375.0,92.1,378.3,90.7,382.1,89.8,387.0,89.5,392.0,89.4,395.5,89.4,399.5,89.5,404.0,89.5,409.0,89.5,413.5,89.6,418.5,89.6,423.0,89.7,428.0,89.7,432.5,89.8,437.5,89.8,441.9,89.9,446.9,89.9,451.4,89.9,456.4,90.0,460.9,90.0,465.9,90.1,470.9,90.1,475.9,90.2,480.4,90.2,485.4,90.3,489.9,90.3,494.9,90.3,499.4,90.4,504.4,90.4,509.4,90.5,514.4,90.5,518.9,90.6,523.9,90.6,528.4,90.6,533.4,90.7,537.9,90.7,542.9,90.8,547.9,90.9,552.9,90.9,555.9,91.0,559.4,91.0,562.4,91.1,565.9,91.2,568.9,91.3,572.4,91.5,575.9,91.6,579.4,91.9,584.9,92.3,590.9,92.7,595.9,93.2,601.4,93.8,607.3,94.1,610.3,94.6,613.8,95.3,619.2,96.3,625.2,97.3,630.6,98.4,636.0,99.6,640.8,100.9,646.1,102.5,651.4,104.3,657.1,106.1,662.3,108.1,667.4,109.9,671.6,111.8,675.7,114.5,681.0,117.4,686.3,118.8,689.5,119.5,691.9,119.8,693.9,119.7,695.9,119.4,697.3,118.9,698.7,118.1,700.0,117.1,701.1,115.9,702.1,113.7,703.1,112.2,703.3,110.7,703.3,107.8,702.5,105.3,700.9,102.8,698.4,100.5,695.2,98.8,692.1,97.1,689.0,95.3,685.5,93.4,681.4,91.9,677.7,90.3,674.0,88.9,670.3,87.4,666.0,86.2,662.2,84.9,657.9,83.8,654.1,82.6,649.7,81.6,645.3,80.6,640.9,79.7,636.5,78.8,631.6,78.2,628.2,77.6,624.2,77.2,620.7,76.7,616.8,76.2,612.8,75.8,608.8,75.4,604.8,75.1,600.9,74.8,596.9,74.5,592.4,74.3,587.9,74.1,583.4,73.9,578.4,73.8,573.4,73.6,568.4,73.6,563.4,73.5,557.9,73.5,551.9,73.4,545.9,73.4,539.9,73.4,535.9,73.4,531.4,73.4,526.9,73.4,522.4,73.4,517.9,73.4,513.4,73.5,508.9,73.5,504.4,73.5,499.9,73.5,495.4,73.5,490.9,73.5,486.4,73.5,481.9,73.5,477.4,73.5,472.9,73.5,468.4,73.5,464.4,73.5,459.9,73.5,455.4,73.5,450.9,73.5,446.4,73.5,441.9,73.5,437.4,73.5,432.9,73.5,428.4,73.5,423.9,73.5,419.4,73.5,414.9,73.5,410.4,73.5,405.9,73.5,401.4,73.5,396.9,73.6,391.9,73.9,386.4,74.5,382.4,75.3,378.5,77.1,373.4,79.8,368.5,83.2,364.3,87.3,360.6,90.6,358.4,94.1,356.4,97.7,354.7,101.8,352.8,105.5,351.2,109.6,349.3,113.5,347.2,117.0,345.2,121.1,342.3,125.3,338.8,129.0,335.4,132.5,331.9,136.0,328.3,139.6,324.8,143.0,321.9,146.2,319.4,149.9,316.9,153.9,314.9,158.2,313.3,162.0,312.4,166.5,311.9,171.0,312.0,175.5,312.7,179.3,313.8,183.4,315.6,186.9,317.6,190.1,320.0,193.3,323.1,195.8,326.2,198.0,329.6,199.8,333.2,201.4,337.4,202.6,341.2,203.7,346.0,204.5,350.0,205.3,353.9,206.0,357.8,206.6,361.8,207.2,364.7,207.7,368.2,208.3,371.6,208.9,375.1,209.4,378.1,210.0,381.5,210.5,385.0,211.1,388.4,211.5,391.4,212.1,394.8,212.6,398.3,213.1,401.8,213.6,404.7,214.1,408.2,214.6,411.6,215.1,415.1,215.5,418.1,216.0,421.5,216.4,424.5,216.9,428.0,217.3,431.0,217.8,434.4,218.2,437.9,218.7,441.4,219.1,444.3,219.5,447.8,219.9,451.3,220.4,454.8,220.7,457.7,221.1,461.2,221.5,464.7,221.9,468.2,222.3,471.2,222.7,474.6,223.0,478.1,223.4,481.6,223.8,485.1,224.2,488.5,224.5,492.0,224.9,495.5,225.4,501.0,225.9,507.0,226.4,512.4,226.9,518.4,227.2,522.9,227.6,527.9,227.8,532.4,228.1,537.4,228.3,541.4,228.4,545.9,228.5,549.9,228.6,554.4,228.6,557.9,228.6,561.4,228.6,564.9,228.5,568.4,228.3,574.4,228.0,580.4,227.6,583.3,227.1,585.8,226.4,587.7,225.5,589.5,223.6,591.8,221.6,593.2,220.2,593.7,218.7,594.0,216.2,593.8,213.9,592.9,212.7,592.1,211.6,591.0,210.1,588.4],"closed":true,"bridge":[15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,284,285,286,287,288,289,290,291,292,293,294,295,296,297,298,299,300,301,302,303,304,305,306,307,308,309,310,311,312,313,314,315,316,317,318,319,320,321,322,323,324,325,326,327]},"L3":{"pts":[37.0,-80.0,37.0,-75.5,37.0,-70.5,37.0,-66.0,37.0,-61.0,37.0,-56.5,37.0,-51.5,37.0,-46.5,37.0,-41.5,37.0,-37.0,37.0,-32.0,37.0,-27.0,37.0,-22.0,37.0,-17.5,37.0,-12.5,37.0,-7.5,37.0,-2.5,37.0,2.0,37.0,7.0,37.0,11.5,37.0,16.5,37.0,21.0,37.0,26.0,37.0,31.0,37.0,36.0,37.0,40.5,37.0,45.5,37.0,50.5,37.0,55.5,37.0,60.0,37.0,65.0,37.0,70.0,37.0,75.0,37.0,79.5,37.1,84.5,37.1,89.0,37.1,94.0,37.1,98.6,37.1,103.6,37.1,108.6,37.1,113.6,37.1,118.1,37.1,123.1,37.1,128.1,37.1,133.1,37.1,137.6,37.1,142.6,37.1,147.6,37.1,152.6,37.1,157.1,37.1,162.1,37.1,167.1,37.1,172.1,37.1,176.6,37.1,181.6,37.1,186.6,37.1,191.6,37.1,196.1,37.1,201.1,37.1,206.1,37.1,211.1,37.1,215.6,37.2,220.6,37.2,225.6,37.2,230.6,37.2,235.1,37.2,240.1,37.2,244.6,37.2,249.6,37.2,254.1,37.2,259.1,37.2,264.1,37.2,269.1,37.2,273.6,37.2,278.6,37.2,283.6,37.2,288.6,37.2,293.1,37.2,298.1,37.2,303.1,37.2,308.1,37.2,312.6,37.2,317.6,37.2,322.1,37.3,327.1,37.3,331.6,37.3,336.6,37.3,341.6,37.3,346.6,37.3,351.1,37.3,356.1,37.3,361.1,37.3,366.1,37.3,370.6,37.3,375.6,37.3,380.6,37.3,385.6,37.3,390.1,37.3,395.1,37.3,399.6,37.3,404.6,37.3,409.1,37.3,414.1,37.3,419.1,37.3,424.1,37.3,428.6,37.4,433.6,37.4,438.6,37.4,443.6,37.4,448.1,37.4,453.1,37.4,458.2,37.4,463.2,37.4,467.7,37.4,472.7,37.4,477.7,37.4,482.7,37.4,487.2,37.4,492.2,37.4,497.2,37.4,502.2,37.4,506.7,37.4,511.7,37.4,516.7,37.4,521.7,37.4,526.2,37.4,531.2,37.4,536.2,37.5,541.2,37.5,547.2,37.5,550.2,37.5,553.7,37.6,559.7,37.6,562.7,37.7,566.2,37.8,570.7,37.9,575.7,38.1,580.7,38.3,585.7,38.5,590.7,38.8,595.7,39.2,600.7,39.6,606.1,40.0,610.6,40.5,615.1,41.0,619.6,41.6,624.5,42.2,628.5,42.9,632.9,43.7,637.4,44.5,641.8,45.3,645.7,46.2,650.1,47.1,654.0,48.2,658.4,49.1,661.8,50.0,665.1,51.0,668.5,52.2,672.3,53.3,675.7,54.4,679.0,55.6,682.3,57.1,686.0,58.6,689.7,60.1,693.4,61.8,697.0,63.5,700.6,65.1,703.8,66.7,706.9,69.3,711.7,72.2,717.0,73.1,719.8,73.4,722.3,73.2,723.8,72.8,725.2,72.2,726.6,71.1,728.2,69.0,730.5,66.1,733.2,62.7,736.2,59.6,739.4,56.4,743.2,54.0,747.0,52.1,751.1,50.6,755.3,49.7,758.7,48.9,762.1,48.2,765.6,47.4,769.0,46.4,772.3,44.9,775.5,42.7,778.2,41.1,779.4,39.8,780.1,38.4,780.7,36.4,781.2,35.0,781.3,33.0,781.3,31.5,781.0,29.6,780.4,28.2,779.7,26.6,778.6,25.5,777.6,24.2,776.0,23.4,774.8,22.6,772.9,22.2,771.0,22.0,769.0],"closed":false},"kerb":{"pts":[389.1,661.7,390.6,658.5,393.0,654.1,395.4,649.8,397.9,645.4,400.3,641.0,402.7,636.6,405.0,632.2,407.4,627.8,410.0,623.0,412.6,618.1,415.4,612.8,418.2,607.5,420.9,602.2,423.6,596.8,426.3,591.4,428.9,586.0,430.2,583.3,431.7,580.2,434.1,575.2,436.4,570.2,438.7,565.2,441.1,559.7,443.3,554.7,445.4,549.6,447.5,544.5,449.5,539.4,451.3,534.7,453.2,529.6,454.9,524.9,456.7,519.7,458.3,514.9,459.9,510.2,461.3,505.4,462.7,500.6,464.0,496.3,465.3,491.4,466.5,486.6,467.7,481.7,468.7,477.4,469.6,473.0,470.6,468.6,471.5,463.7,472.4,459.2,473.2,454.3,474.1,449.4,474.9,444.4,475.6,439.5,476.4,434.1,477.1,429.1,477.8,423.6,478.5,418.2,479.1,412.2,479.7,406.8,480.3,400.8,480.7,396.8,481.1,392.8,481.5,388.8,481.8,384.9,482.1,380.9,482.5,376.9,482.8,372.9,483.1,368.9,483.4,364.9,483.7,360.9,484.0,356.9,484.3,353.0,484.6,349.0,484.9,345.0,485.2,341.0,485.4,337.0,485.7,333.0,486.0,329.0,486.3,325.0,486.6,321.0,486.9,317.0,487.2,313.1,487.5,309.1,487.8,305.1,488.2,299.6,488.6,293.6,489.0,288.1,489.5,282.1,489.9,276.7,490.4,270.7,490.8,265.2,491.3,259.2,491.8,253.2,492.3,247.3,492.8,241.3,493.0,238.3,493.3,234.8,493.8,228.8,494.0,225.8,494.3,222.3,494.8,216.4,495.1,213.4,495.4,209.9,495.9,203.9,496.1,200.9,496.4,197.4,496.9,191.5,497.2,188.5,497.5,185.0,498.0,179.0,498.2,176.0,498.5,172.5,499.0,166.5,499.3,163.6,499.6,160.1,500.0,158.1,500.6,156.2,501.5,154.4,502.5,153.3,504.1,152.2,505.5,151.7,507.5,151.4,509.0,151.7,511.3,152.7,512.4,153.7,513.3,154.9,513.9,156.2,514.3,157.7,514.6,161.7,514.3,167.7,514.1,170.7,514.0,174.2,513.6,180.1,513.5,183.1,513.3,186.6,512.9,192.6,512.8,195.6,512.6,199.1,512.2,205.1,512.1,208.1,511.9,211.6,511.5,217.6,511.4,220.6,511.2,224.1,510.8,230.1,510.7,233.1,510.5,236.6,510.2,242.5,510.0,245.5,509.8,249.0,509.5,255.0,509.3,258.0,509.1,261.5,508.8,267.5,508.6,270.5,508.4,274.0,508.1,280.0,507.9,283.0,507.7,286.5,507.4,292.5,507.2,295.5,507.0,299.0,506.7,304.9,506.5,307.9,506.3,311.4,506.0,317.4,505.8,320.4,505.6,323.9,505.3,329.9,505.1,332.9,504.9,336.4,504.6,342.4,504.4,345.4,504.2,348.9,504.0,351.9,503.8,355.4,503.6,358.4,503.4,361.9,503.1,366.3,502.8,371.3,502.4,376.3,502.0,381.3,501.7,385.3,501.4,389.8,501.0,393.8,500.6,398.2,500.3,401.7,499.9,405.7,499.5,409.7,499.1,413.7,498.7,417.1,498.3,421.1,497.8,424.6,497.3,428.6,496.9,432.0,496.4,435.5,495.9,439.0,495.3,442.9,494.9,445.9,494.3,449.3,493.7,452.8,493.1,456.2,492.6,459.2,491.9,462.6,491.4,465.6,490.7,469.0,490.1,471.9,489.3,475.4,488.7,478.3,487.9,481.7,487.0,485.6,486.0,489.5,485.0,493.4,483.9,497.2,482.9,501.1,481.7,504.9,480.6,508.7,479.4,512.5,478.1,516.3,476.8,520.1,475.5,523.9,474.1,527.7,472.8,531.4,471.2,535.6,469.7,539.3,468.0,543.5,466.5,547.2,464.7,551.4,463.0,555.5,461.1,559.6,459.3,563.7,457.4,567.8,455.5,571.9,453.3,576.4,451.4,580.4,449.1,584.9,446.9,589.4,444.6,593.8,442.3,598.2,439.7,603.1,437.1,607.9,434.5,612.8,432.3,616.7,430.1,620.6,427.9,624.6,425.7,628.5,423.2,632.8,420.7,637.2,418.2,641.5,415.4,646.2,412.7,651.0,409.6,656.2,406.8,660.9,403.7,666.0,401.4,669.3,399.1,671.2,396.8,672.1,394.3,672.2,392.0,671.3,390.1,669.7,389.3,668.5,388.7,667.1,388.5,664.6],"closed":true},"bank":{"pts":[446.0,-80.0,446.0,-75.5,446.0,-71.0,446.0,-66.5,446.0,-62.0,446.0,-57.5,446.0,-53.0,446.0,-48.5,446.0,-43.5,446.0,-39.0,446.0,-34.5,446.0,-30.0,446.0,-25.0,446.0,-20.5,446.0,-16.0,446.0,-11.5,446.1,-6.5,446.4,-2.0,447.0,2.0,447.9,5.4,449.3,8.6,451.4,12.0,454.1,14.9,457.2,17.4,460.8,19.3,463.6,20.4,466.9,21.3,470.3,22.1,474.3,22.9,477.7,23.6,481.6,24.4,486.0,25.6,490.3,26.9,495.0,28.6,499.6,30.5,504.1,32.7,508.9,35.3,512.8,37.6,516.5,40.1,520.1,42.8,524.0,46.0,527.4,48.9,530.6,52.1,533.7,55.3,537.0,59.1,540.1,63.1,543.3,67.6,546.2,72.2,548.9,77.0,551.3,81.9,553.5,87.0,555.5,92.1,557.2,97.4,558.6,102.7,560.0,108.5,561.0,114.4,561.9,120.4,562.2,123.4,562.5,126.8,562.8,129.8,563.0,133.3,563.1,136.8,563.2,140.3,563.2,143.8,563.2,147.3,563.1,152.3,562.9,157.8,562.8,160.8,562.6,164.3,562.5,167.3,562.3,170.8,562.1,175.3,561.8,180.3,561.5,185.3,561.2,190.3,560.9,194.8,560.6,199.8,560.4,204.8,560.1,209.8,559.8,214.3,559.5,219.3,559.2,224.3,559.0,229.3,558.7,233.8,558.4,238.7,558.1,243.7,557.8,248.7,557.6,253.2,557.3,258.2,557.0,263.2,556.7,268.2,556.5,272.7,556.2,277.7,555.9,282.7,555.6,287.7,555.3,292.2,555.0,297.2,554.8,302.2,554.5,307.2,554.2,312.2,553.9,317.2,553.6,322.1,553.3,327.1,553.1,331.6,552.8,336.1,552.5,340.6,552.2,345.6,552.0,350.1,551.7,355.1,551.4,359.6,551.1,364.6,550.9,367.6,550.6,371.1,550.4,374.1,550.2,377.6,550.0,380.6,549.7,384.1,549.5,387.0,549.2,390.5,548.9,393.5,548.6,397.0,548.3,400.5,548.0,404.0,547.7,407.5,547.3,411.0,547.0,414.4,546.6,417.9,545.9,423.9,545.2,429.9,544.5,435.8,544.1,438.8,543.6,442.3,542.8,447.7,541.9,453.6,540.9,459.6,539.9,465.5,538.9,470.9,537.8,476.3,536.7,481.7,535.5,487.0,534.2,492.9,532.8,498.7,531.4,504.1,529.8,509.9,528.3,515.1,526.6,520.9,524.9,526.1,523.1,531.8,521.1,537.5,519.1,543.2,517.0,548.8,514.9,554.4,512.6,560.0,511.5,562.8,510.1,566.0,507.8,571.5,506.6,574.3,505.2,577.5,503.8,580.7,502.3,583.9,500.8,587.0,499.4,590.2,497.9,593.4,496.3,596.5,494.8,599.7,493.0,603.3,491.5,606.4,489.7,610.0,487.8,613.5,486.0,617.1,484.1,620.6,482.3,624.2,480.4,627.7,478.5,631.2,476.6,634.7,474.4,638.7,472.2,642.6,470.0,646.5,467.8,650.5,465.3,654.8,462.8,659.1,460.3,663.5,457.8,667.8,455.3,672.1,452.7,676.4,450.2,680.7,447.6,685.0,445.0,689.3,442.4,693.6,439.6,698.3,438.6,700.6,438.1,702.5,437.9,704.5,438.1,706.0,439.0,708.3,440.5,710.3,442.6,711.6,445.1,712.2,447.5,712.0,449.8,711.1,452.2,709.2,454.0,706.8,456.6,702.5,459.1,698.2,461.6,693.9,464.1,689.5,466.5,685.2,469.0,680.8,471.5,676.5,474.0,672.1,476.2,668.2,478.4,664.3,480.6,660.4,483.1,656.0,485.2,652.1,487.4,648.1,489.6,644.2,492.0,639.8,493.7,636.7,495.3,633.6,496.9,630.5,498.6,627.4,500.2,624.3,501.7,621.2,503.3,618.0,504.9,614.9,506.4,611.8,508.1,608.2,509.9,604.5,511.6,600.9,513.0,597.7,514.7,594.1,516.3,590.5,518.1,586.9,520.6,582.5,522.9,579.3,525.4,576.8,528.1,574.6,531.2,572.9,534.5,571.8,537.9,571.2,541.4,571.1,544.9,571.7,548.2,572.8,550.9,574.1,553.4,575.8,555.5,577.9,557.7,580.6,559.2,583.2,560.5,586.5,561.4,589.9,561.9,593.8,562.2,597.3,562.2,600.8,562.2,606.3,562.1,612.3,562.1,617.8,562.1,623.8,562.0,629.3,562.0,635.3,562.0,641.3,562.0,647.3,562.0,652.3,562.1,657.3,562.1,662.3,562.2,667.8,562.2,672.8,562.3,677.9,562.4,682.9,562.4,688.4,562.3,691.9,561.9,695.3,561.3,698.3,560.6,700.7,559.5,703.4,558.2,705.6,556.6,707.6,554.9,709.3,552.9,710.8,550.7,712.1,548.4,713.0,546.0,713.7,543.5,714.0,541.0,714.0,538.0,713.7,535.1,713.1,530.3,711.5,525.2,709.4,519.7,707.1,516.4,705.9,512.7,704.5,508.8,703.4,505.8,703.1,503.8,703.3,501.9,703.9,500.3,705.0,498.9,706.4,498.0,708.2,497.6,709.6,497.5,711.6,498.0,713.6,498.7,714.9,499.6,716.1,500.6,717.1,502.3,718.3,505.0,719.5,507.9,720.5,511.2,721.6,514.5,722.7,517.8,724.0,522.4,725.9,527.4,728.3,532.7,731.0,537.5,733.8,542.1,736.7,547.1,740.1,550.7,742.8,554.2,745.6,557.6,748.5,561.3,751.9,564.9,755.3,568.8,759.3,571.1,761.9,573.8,764.9,576.4,767.9,579.1,770.9,582.2,774.1,586.7,778.1,590.9,780.8,593.6,782.2,596.4,783.3,599.7,784.3,603.1,785.2,607.5,786.1,611.9,786.9,616.4,787.7,621.3,788.6,625.7,789.4,630.6,790.2,635.1,791.0,640.0,791.9],"closed":false},"vault":{"pts":[363.7,469.5,367.7,471.6,371.7,473.7,375.6,475.9,380.0,478.3,383.0,480.1,386.0,481.9,388.5,483.5,391.4,485.5,394.3,487.5,397.1,489.5,399.5,491.4,402.2,493.6,404.5,495.5,407.1,497.8,409.7,500.2,412.2,502.6,415.0,505.5,418.2,508.7,422.2,513.1,426.3,517.5,428.2,519.8,429.5,522.0,430.5,524.8,430.6,526.3,430.5,527.8,430.1,529.2,429.5,530.6,428.0,532.6,426.8,533.6,425.1,534.5,423.7,535.0,421.7,535.2,420.2,535.1,418.3,534.6,414.7,532.8,411.0,530.3,406.9,527.5,402.8,524.6,398.7,521.7,395.1,519.0,391.0,516.0,387.1,513.0,383.1,510.0,379.2,506.9,375.3,503.8,371.4,500.6,367.5,497.4,364.1,494.5,360.3,491.3,356.9,488.3,353.2,485.0,351.8,483.5,350.7,481.9,349.9,480.0,349.5,478.6,349.4,476.6,349.7,475.1,350.1,473.7,351.1,471.9,352.1,470.8,353.7,469.6,355.0,468.9,356.9,468.3,358.4,468.2,359.9,468.3,361.8,468.8],"closed":true}},"ramp":[[255.0,585.0,0.0],[254.7,578.0,0.4],[254.3,571.0,3.2],[254.0,564.0,8.4],[253.6,557.0,13.7],[253.1,550.1,19.0],[252.7,543.1,24.3],[252.2,536.1,29.3],[251.7,529.1,33.4],[251.2,522.1,36.2],[250.6,515.1,37.5],[250.0,508.2,37.9],[249.4,501.2,38.0],[248.8,494.2,38.1],[248.1,487.3,38.5],[247.4,480.3,39.6],[246.7,473.3,41.4],[245.9,466.4,43.8],[245.2,459.4,46.3],[244.4,452.5,48.9],[243.5,445.5,51.4],[242.7,438.6,53.8],[241.8,431.6,56.1],[240.9,424.7,58.2],[240.0,417.7,60.3],[239.0,410.8,62.2],[238.0,403.9,64.0],[237.0,396.9,65.8],[236.0,390.0,67.5],[234.9,383.1,69.2],[233.8,376.2,70.8],[232.7,369.3,72.3],[231.6,362.4,73.9],[230.4,355.5,75.3],[229.2,348.6,76.7],[228.0,341.7,77.9],[226.7,334.8,78.8],[225.4,327.9,79.5],[224.1,321.0,79.9],[222.8,314.2,80.0],[221.4,307.3,80.0],[220.1,300.4,80.0]],"ladder":[[56.0,362.0,80.0],[56.0,368.9,80.0],[56.0,375.9,80.0],[56.0,382.8,80.0],[56.0,389.7,80.0],[56.0,396.7,80.0],[56.0,403.6,80.0],[56.0,410.6,79.8],[56.0,417.5,79.2],[56.0,424.4,78.2],[56.0,431.4,76.9],[56.0,438.3,75.3],[56.0,445.2,73.6],[56.0,452.2,72.0],[56.0,459.1,70.3],[56.0,466.0,68.6],[56.0,473.0,66.8],[56.0,479.9,65.1],[56.0,486.9,63.3],[56.0,493.8,61.6],[56.0,500.7,59.8],[56.0,507.7,58.0],[56.0,514.6,56.2],[56.0,521.5,54.4],[56.0,528.5,52.6],[56.0,535.4,50.8],[56.0,542.3,48.9],[56.0,549.3,47.1],[56.1,556.2,45.3],[56.1,563.1,43.5],[56.3,570.1,41.7],[56.4,577.0,39.9],[56.7,584.0,38.1],[57.0,590.9,36.2],[57.5,597.8,34.4],[58.0,604.7,32.6],[58.7,611.6,30.7],[59.4,618.5,28.8],[60.3,625.4,26.9],[61.4,632.2,24.8],[62.6,639.1,22.6],[64.0,645.9,20.3],[65.6,652.6,18.0],[67.4,659.3,15.7],[69.4,666.0,13.4],[71.6,672.6,11.2],[74.0,679.1,9.0],[76.6,685.5,6.8],[79.4,691.8,4.7],[82.6,698.0,3.2],[85.9,704.1,2.7],[89.5,710.0,2.6]],"track":[[418.0,688.0],[421.1,682.8],[424.1,677.7],[427.2,672.5],[430.2,667.4],[433.3,662.2],[436.3,657.0],[439.3,651.8],[442.3,646.6],[445.3,641.4],[448.3,636.2],[451.2,631.0],[454.1,625.7],[457.0,620.5],[459.9,615.2],[462.7,609.9],[465.5,604.6],[468.2,599.2],[470.9,593.9],[473.5,588.5],[476.2,583.1],[478.7,577.7],[481.2,572.2],[483.7,566.7],[486.1,561.2],[488.4,555.7],[490.7,550.2],[492.9,544.6],[495.0,539.0],[497.1,533.3],[499.1,527.7],[501.0,522.0],[502.8,516.3],[504.6,510.5],[506.2,504.8],[507.8,499.0],[509.3,493.2],[510.7,487.3],[512.1,481.5],[513.3,475.6],[514.5,469.7],[515.6,463.8],[516.7,457.9],[517.7,452.0],[518.6,446.1],[519.5,440.2],[520.3,434.2],[521.1,428.3],[521.8,422.3],[522.4,416.3],[523.1,410.4],[523.7,404.4],[524.2,398.4],[524.7,392.5],[525.2,386.5],[525.6,380.5],[526.1,374.5],[526.5,368.5],[526.9,362.5],[527.2,356.5],[527.6,350.6],[527.9,344.6],[528.3,338.6],[528.6,332.6],[528.9,326.6],[529.3,320.6],[529.6,314.6],[530.0,308.6],[530.3,302.6],[530.6,296.6],[531.0,290.6],[531.3,284.7],[531.6,278.7],[532.0,272.7],[532.3,266.7],[532.6,260.7],[533.0,254.7],[533.3,248.7],[533.6,242.7],[534.0,236.7],[534.3,230.7],[534.6,224.8],[535.0,218.8],[535.3,212.8],[535.6,206.8],[536.0,200.8],[536.3,194.8],[536.6,188.8],[537.0,182.8],[537.3,176.8],[537.7,170.8],[538.0,164.8],[538.3,158.9],[538.5,152.9],[538.6,146.9],[538.7,140.9],[538.5,134.9],[538.1,128.9],[537.6,122.9],[536.7,117.0],[535.6,111.1],[534.2,105.2],[532.4,99.5],[530.3,93.9],[527.7,88.5],[524.8,83.2],[521.5,78.2],[517.9,73.4],[513.9,69.0],[509.6,64.8],[505.0,60.9],[500.1,57.5],[495.0,54.4],[489.6,51.7],[484.1,49.4],[478.4,47.5],[472.5,46.2],[468.6,45.5]],"rope":[[110.0,314.0,82.0],[104.9,310.8,82.0],[99.9,307.6,82.0],[94.8,304.3,82.1],[89.9,300.9,82.3],[85.1,297.3,82.5],[80.4,293.6,82.8],[75.8,289.7,83.3],[71.5,285.5,83.8],[67.4,281.2,84.5],[63.6,276.5,85.2],[60.2,271.6,86.1],[57.1,266.4,87.1],[54.5,261.0,88.2],[52.4,255.4,89.4],[50.6,249.7,90.6],[49.2,243.9,92.0],[48.1,238.0,93.4],[47.3,232.0,94.8],[46.7,226.0,96.3],[46.3,220.0,97.8],[46.1,214.0,99.2],[46.0,208.0,100.7],[46.0,202.0,102.2],[46.0,196.0,103.6],[46.0,190.0,104.9],[46.0,184.0,106.2],[46.0,178.0,107.4],[46.0,172.0,108.6],[46.0,166.0,109.6],[46.0,159.9,110.5],[46.0,153.9,111.3],[46.0,147.9,112.0],[46.0,141.9,112.6],[46.0,135.9,113.1],[46.0,129.9,113.4],[46.0,123.8,113.7],[46.0,117.8,113.8],[46.0,111.8,113.9],[46.0,105.8,114.0],[46.0,99.8,114.0],[46.0,93.8,114.0],[46.0,87.7,114.0],[46.0,81.7,114.0],[46.0,75.7,114.0],[46.0,69.7,114.0],[46.0,63.7,114.0],[46.0,57.6,114.0],[46.0,51.6,114.0],[46.0,45.6,114.0],[46.0,39.6,114.0],[46.0,33.6,114.0],[46.0,27.6,114.0],[46.0,21.5,114.0],[46.0,15.5,114.0],[46.0,9.5,114.0],[46.0,4.0,114.0]],"tube":[[580.0,758.0],[580.0,750.0],[580.0,742.0],[580.0,734.0],[580.0,726.0],[580.0,718.0],[580.0,710.0],[580.0,701.9],[580.0,693.9],[580.0,685.9],[580.0,677.9],[580.0,669.9],[580.0,661.9],[580.0,653.9],[580.0,645.9],[580.0,637.9],[580.0,629.9],[580.0,621.9],[580.0,613.9],[580.0,605.9],[580.0,597.8],[580.0,589.8],[580.0,581.8],[580.0,573.8],[580.0,565.8],[580.0,557.8],[580.0,549.8],[580.0,541.8],[580.0,533.8],[580.0,525.8],[580.0,517.8],[580.0,509.8],[580.0,501.8],[580.0,493.7],[580.0,485.7],[580.0,477.7],[580.0,469.7],[580.0,461.7],[580.0,453.7],[580.0,445.7],[580.0,437.7],[580.0,429.7],[580.0,421.7],[580.0,413.7],[580.0,405.7],[580.0,397.7],[580.0,389.6],[580.0,381.6],[580.0,373.6],[580.0,365.6],[580.0,357.6],[580.0,349.6],[580.0,341.6],[580.0,333.6],[580.0,325.6],[580.0,317.6],[580.0,309.6],[580.0,301.6],[580.0,293.6],[580.0,285.5],[580.0,277.5],[580.0,269.5],[580.0,261.5],[580.0,253.5],[580.0,245.5],[580.0,237.5],[580.0,229.5],[580.0,221.5],[580.0,213.5],[580.0,205.5],[580.0,197.5],[580.0,189.5],[580.1,181.5],[580.1,173.4],[580.1,165.4],[580.1,157.4],[580.0,149.4],[580.0,141.4],[580.0,133.4],[580.0,125.4],[580.0,117.4],[579.9,109.4],[579.6,101.4],[579.3,93.4],[578.8,85.4],[577.5,77.5],[576.1,69.6],[574.4,61.8],[571.2,54.5],[567.9,47.2],[563.6,40.6],[557.9,34.9],[552.2,29.4],[545.2,25.6],[538.0,22.0],[530.5,19.8],[522.5,19.4],[514.5,19.2],[506.8,21.0],[499.1,23.2],[491.7,26.2],[484.5,29.7],[482.7,30.7]],"tubeFoot":[[580.0,962.0,15.0],[580.0,958.0,15.0],[580.0,954.0,15.0],[580.0,950.0,15.0],[580.0,946.0,15.0],[580.0,942.0,15.0],[580.0,938.0,15.0],[580.0,934.0,15.0],[580.0,930.0,15.0],[580.0,926.0,15.0],[580.0,922.0,15.0],[580.0,918.0,15.0],[580.0,914.0,15.0],[580.0,910.0,15.0],[580.0,906.0,15.0],[580.0,902.0,15.0],[580.0,898.0,15.0],[580.0,894.0,15.0],[580.0,890.0,15.0],[580.0,886.0,15.0],[580.0,882.0,15.0],[580.0,878.0,15.0],[580.0,874.0,15.0],[580.0,870.0,15.0],[580.0,866.0,15.0],[580.0,862.0,15.0],[580.0,858.0,15.0],[580.0,854.0,15.0],[580.0,850.0,15.0],[580.0,846.0,15.0],[580.0,842.0,15.0],[580.0,838.0,15.0],[580.0,834.0,15.0],[580.0,830.0,15.0],[580.0,826.0,15.0],[580.0,822.0,15.0],[580.0,818.0,15.0],[580.0,814.0,15.0],[580.0,810.0,15.0],[580.0,806.0,15.0],[580.0,802.0,15.0],[580.0,798.0,15.0],[580.0,794.0,15.0],[580.0,790.0,15.0],[580.0,786.0,15.0],[580.0,782.0,15.0],[580.0,778.0,15.0],[580.0,774.0,15.0],[580.0,770.0,15.0],[580.0,766.0,15.0],[580.0,762.0,15.0]],"shoulder":[[189.8,361.4],[270.6,347.5]],"deckStop":[[196.4,330.4],[253.4,319.6]],"gap":[[34.0,362.0],[78.0,362.0]],"pennants":[[90.1,470.0],[90.3,498.0],[90.6,526.0]],"cup":[110.0,314.0,18.0],"deckHole":[214,252],"hatch":[46.0,4.0,114.0],"medballs":[[90,180,24],[150,215,24],[84,254,24]],"top":{"xs":[86,128,170],"y":104,"guides":[65,107,149],"g0":78,"g1":130},"locker":[460,428,18],"rack":{"c":[[318.0,437.1],[349.0,448.4],[380.0,459.7]],"dir":[0.9397,0.342]},"vault":{"c":[[364.4,494.3],[384.2,510.4],[405.1,525.8]],"dir":[0.8336,0.5524]},"pit":{"saucer":[530.0,618.0,16.0],"mouth":[[445.5,704.4],[505.2,710.6]],"poly":[[437.9,705.0],[438.7,707.9],[440.2,709.9],[442.2,711.4],[445.1,712.2],[447.5,712.0],[449.8,711.1],[452.2,709.2],[454.0,706.8],[456.4,703.0],[458.8,698.6],[461.1,694.7],[463.6,690.4],[465.8,686.5],[468.3,682.1],[470.8,677.8],[473.2,673.4],[475.4,669.5],[477.7,665.6],[479.9,661.7],[482.3,657.3],[484.5,653.4],[486.7,649.4],[488.9,645.5],[491.3,641.1],[493.0,638.0],[494.6,634.9],[496.2,631.8],[498.1,628.3],[499.7,625.2],[501.3,622.1],[502.9,618.9],[504.6,615.4],[506.2,612.2],[507.9,608.6],[509.7,605.0],[511.3,601.4],[513.0,597.7],[514.7,594.1],[516.3,590.5],[518.1,586.9],[520.9,582.1],[523.6,578.5],[526.9,575.5],[530.3,573.4],[534.5,571.8],[538.4,571.1],[542.9,571.3],[546.8,572.2],[550.5,573.9],[554.1,576.5],[557.7,580.6],[560.2,585.5],[561.6,591.3],[562.0,594.8],[562.2,598.8],[562.2,604.3],[562.2,610.3],[562.1,616.3],[562.1,622.3],[562.0,627.8],[562.0,633.8],[562.0,639.8],[562.0,645.8],[562.0,651.3],[562.1,656.8],[562.1,662.3],[562.2,668.3],[562.2,673.9],[562.3,679.9],[562.4,685.4],[562.3,691.4],[561.8,696.3],[560.6,700.7],[559.0,704.3],[556.6,707.6],[553.3,710.5],[549.8,712.5],[546.0,713.7],[541.5,714.0],[537.5,713.6],[533.6,712.6],[528.9,710.9],[523.9,708.8],[519.2,707.0],[514.1,705.0],[509.8,703.7],[506.8,703.1]]},"watch":[468,46,13],"canister":[315,512,14,20],"arena":[[449.8,523.2],[451.8,518.6],[453.6,513.4],[454.9,509.6],[456.3,505.4],[457.7,501.1],[459.0,496.8],[460.0,493.4],[461.1,489.6],[462.1,485.7],[463.1,481.8],[464.0,477.9],[465.0,474.0],[465.8,470.1],[466.7,466.2],[467.5,462.3],[468.2,458.4],[469.0,454.5],[469.8,450.0],[470.4,446.1],[471.2,441.6],[471.8,437.2],[472.5,432.7],[473.1,428.3],[473.7,423.8],[474.2,419.3],[474.8,414.4],[475.3,409.4],[475.8,404.4],[476.3,399.5],[476.8,394.5],[477.3,388.5],[477.8,382.5],[478.2,376.5],[478.6,370.6],[479.0,364.6],[479.4,358.6],[479.8,352.6],[480.0,349.6],[480.2,346.1],[480.5,340.1],[480.9,334.1],[481.2,328.1],[481.5,322.1],[481.9,316.2],[482.2,310.2],[482.5,304.2],[482.9,298.2],[483.2,292.2],[483.5,286.2],[483.9,280.2],[484.2,274.2],[484.5,268.2],[484.9,262.2],[485.2,256.2],[485.4,253.2],[485.5,249.8],[485.9,243.8],[486.2,237.8],[486.5,231.8],[486.9,225.8],[487.2,219.8],[487.5,213.8],[487.9,207.8],[488.2,201.8],[488.5,195.8],[488.9,189.8],[489.2,183.9],[489.5,177.9],[489.9,171.9],[490.2,165.9],[490.5,159.9],[490.6,156.9],[490.8,153.4],[490.9,150.4],[490.9,146.9],[490.9,143.4],[490.9,139.9],[490.7,134.9],[490.2,129.4],[489.6,125.0],[488.6,120.6],[487.6,116.7],[486.2,113.0],[484.6,109.8],[482.5,106.4],[480.1,103.3],[477.6,100.8],[474.9,98.6],[471.9,96.7],[468.8,95.2],[465.0,93.8],[460.7,92.7],[455.7,91.9],[451.8,91.4],[447.3,90.9],[442.8,90.4],[438.3,90.1],[434.3,89.7],[430.4,89.5],[426.4,89.3],[421.9,89.1],[417.9,88.9],[413.4,88.9],[409.4,88.8],[404.9,88.9],[400.9,88.9],[396.9,89.0],[392.9,89.2],[388.4,89.4],[384.4,89.7],[379.9,90.0],[375.9,90.3],[371.4,90.8],[367.5,91.2],[363.0,91.7],[359.0,92.3],[354.6,92.9],[350.6,93.6],[346.2,94.3],[342.2,95.0],[337.8,95.9],[333.9,96.7],[329.5,97.7],[325.6,98.6],[321.2,99.6],[317.4,100.6],[313.0,101.8],[309.2,102.9],[304.9,104.1],[301.0,105.3],[296.8,106.7],[292.5,108.1],[288.2,109.6],[284.5,110.9],[280.7,112.3],[277.0,113.8],[273.3,115.3],[269.7,117.0],[266.1,118.9],[263.2,120.7],[260.4,122.8],[257.7,125.1],[254.9,128.0],[252.7,130.7],[250.7,133.6],[249.0,136.6],[247.3,140.2],[246.0,143.5],[245.1,146.8],[244.4,150.3],[244.0,153.7],[243.8,157.2],[244.0,161.2],[244.3,164.2],[244.8,167.7],[245.4,170.6],[246.1,174.1],[246.8,177.5],[247.5,181.4],[248.2,184.9],[249.0,188.8],[249.7,192.2],[250.5,196.1],[251.2,199.6],[252.0,203.5],[252.7,206.9],[253.5,210.8],[254.2,214.3],[255.0,218.2],[255.7,221.6],[256.5,225.5],[257.2,229.0],[258.0,232.9],[258.7,236.3],[259.5,240.2],[260.2,243.7],[261.0,247.6],[261.7,251.0],[262.5,254.9],[263.2,258.4],[264.0,262.3],[264.7,265.7],[265.5,269.6],[266.2,273.1],[266.9,277.0],[267.6,280.4],[268.4,284.3],[269.2,288.2],[270.0,292.2],[270.7,295.6],[271.5,299.5],[272.2,302.9],[273.0,306.9],[273.7,310.3],[274.5,314.2],[275.2,317.6],[276.0,321.6],[276.7,325.0],[277.5,328.9],[278.2,332.3],[279.0,336.3],[279.7,339.7],[280.5,343.6],[281.3,347.5],[282.1,351.5],[282.8,354.9],[283.6,358.8],[284.3,362.2],[285.1,366.2],[285.8,369.6],[286.5,373.5],[287.2,376.9],[288.0,380.9],[288.7,384.3],[289.5,388.2],[290.2,391.6],[291.0,395.6],[291.7,399.0],[292.5,402.9],[293.3,406.8],[294.1,410.7],[295.1,415.1],[296.3,420.0],[297.3,423.3],[298.6,426.6],[300.4,430.2],[302.8,434.0],[306.1,438.3],[309.7,442.5],[313.8,446.9],[315.9,449.1],[318.3,451.6],[322.5,455.9],[324.6,458.0],[327.0,460.5],[331.3,464.7],[333.4,466.8],[336.0,469.3],[338.1,471.3],[340.7,473.7],[342.9,475.8],[345.4,478.2],[349.5,481.9],[353.6,485.5],[357.7,489.2],[361.9,492.7],[365.7,496.0],[370.0,499.5],[374.2,503.0],[378.5,506.4],[382.9,509.8],[387.2,513.1],[391.6,516.5],[396.4,520.0],[400.5,523.0],[404.5,525.9],[408.6,528.8],[413.2,531.8],[415.8,533.4],[418.9,535.0],[424.1,536.7],[429.0,537.3],[434.0,536.7],[438.7,535.0],[443.3,532.0],[446.7,528.3]],"kerbS":[8.0]},
    div: true,
    // THE CLIMBING RAMP, short: today's mouth (the right flipper's shot), straight up onto the climbing frame's deck (frameDeck
    // high), its end on the deck (it rises 80 in 285 of path, Space Cadet's launch ramp to its platform)
    ramp: [[255, 585, 0], [251, 546, 12], [247, 506, 28], [243, 466, 44], [239, 426, 58], [235, 388, 68], [231, 352, 76], [228, 326, 80], [222, 300, 80]],
    // THE DECK (floor 1, the climbing frame's top, x 40-240): its front edge, from the right side down and left; then its low
    // edge over the wall bars to the ladder's gap at the left wall (the deck's lowest corner: everything on it rolls there)
    rim: [[240, 312], [205, 345], [170, 372], [150, 392], [112, 404], [76, 416]],
    gap: [[40, 416], [76, 416]],
    // the deck's three lanes, T O P (Space Cadet's launch lanes): all three light the rope's jackpot
    deckLanes: { xs: [86, 128, 170], y: 80, guides: [65, 107, 149, 191], g0: 54, g1: 106 },
    // three medicine balls (the deck's bumpers, Space Cadet's launch bumpers), each a ball's width (32) and more clear
    medballs: [[90, 180, 24], [150, 215, 24], [96, 262, 24]],
    // THE ROPE's kicker, in the deck's lowest corner (every ball on the deck comes to it): lit, the climber hauls the ball up
    // the rope into the tank; dark, it pays and kicks the ball back up the deck once, and the next time lets it by to the ladder
    kicker: [60, 394, 18],
    // THE LEFT RAMP (junction-organic, 2026-12-11: the owner's way up, option B of the gym/pool junction, built as drawn). The
    // rope, its cup and its ride are gone: the owner, 12-11, "a ball does not travel over a rope". The way up is a CHANNEL the
    // ball rolls along: its mouth on the gym floor in the bay between the ladder and the climbing ramp (the right flipper's
    // dead end before), up over the deck's corner and along its left wall to the hatch in the pool's tiled landing. A striped
    // barrier stands across its mouth until the way is earned (the gym's gate, DOOR id 0); then the ball rides it into the
    // hatch, and the old rope's run under the pool's floor carries it to the brass lid above the pool's left sling (ropeS).
    // pts: its line (x, the gym's y, the floor's height; a solid ramp's: K.RAMP_CLEAR within RAMP_RISE of the mouth); hw0 its
    // mouth's half width (the gate), tapering to hw1 over taper; wall its body's walls' thickness past that (the drawing's).
    // Its height over the deck is 116 and more where a deck ball (its top at 110) passes under it (the T O P lanes' top)
    chan: { pts: [[150, 585, 0], [136, 540, 26], [122, 490, 58], [110, 440, 90], [98, 390, 118], [84, 335, 132], [66, 270, 136], [53, 190, 136], [49, 110, 132], [49, 64, 124], [49, 40, 119], [49, 20, 113], [49, 6, 105], [49, -4, 94]],
      hw0: 36, hw1: 19, taper: 120, wall: 7 },
    // and the gym's ceiling where the junction's objects stand (the landing, the lockers, the bench, the footbath's kerbs, the
    // pool's deck's tongue): their fronts, the max of their outlines down the table, x every 2 thinned (the drawing's outlines,
    // organic.js D; never above today's line, 12). Left of the throat and right of it; past x 446 today's line
    border: { L: [[40, 35.3], [62, 33.4], [78, 29.1], [90, 23.4], [98, 17.8], [104, 12], [116, 12], [118, 12], [122, 12], [188, 22.5], [196, 24.3], [200, 23.7], [204, 20.6], [206, 15.3], [208, 12], [214, 12], [216, 12], [222, 13.8], [244, 17.5], [248, 17.3], [250, 20.2], [252, 24.6], [256, 26], [260, 24.6], [262, 20.2]],
      R: [[338, 20.2], [340, 24.6], [344, 26], [348, 24.6], [350, 20.2], [352, 20.1], [360, 25.8], [372, 29.9], [386, 31.3], [400, 29.6], [412, 25.3], [422, 19.1], [432, 12], [446, 12]] },
    // the rope: from the kicker up the left wall over the deck (high: a ball on the deck passes under it), out through the
    // ceiling and up the tank's left edge to where the way up always came in
    // (it lifts the ball straight up out of the cup to the pulley first, then along the wall: up the wall from the cup at once
    // it ran 26 to 30 over the deck by the kicker, through a ball rolling past to the ladder. A lift's path climbs at its own pace)
    ropeW: [[60, 394, 84], [60, 393, 98], [60, 392, 112], [59.5, 389, 122], [58, 380, 128], [56, 362, 131], [54, 330, 134], [53, 260, 137], [53, 190, 140], [54, 120, 140], [55, 60, 138], [58, 20, 136], [62, -4, 135], [70, -22, 134], [78, -50, 130], [76, -120, 120], [80, -190, 100], [96, -240, 76], [118, -262, 62], [124, -276, 30]],
    // THE LADDER LANE (Space Cadet's bonus lane): from the gap down the left wall on the wall bars' top, off their face's foot
    // into the left inlane
    ladder: [[58, 418, 78], [55, 446, 72], [54, 490, 62], [55, 540, 50], [57, 590, 38], [61, 630, 28], [67, 662, 18], [76, 688, 10], [86, 704, 4], [92, 712, 2]],
    // THE RUNNING TRACK as a floor-level CHUTE (Space Cadet's hyperspace chute): its mouth and its first S as the track's (the
    // rack's lane beside it is the same), then up the right wall and round under the ceiling to the stopwatch at its end
    chute: [[418, 688, 0], [432, 663.8, 0], [446, 630, 0], [464, 600, 0], [480, 574, 0], [492, 548, 0], [498, 524, 0], [503, 500, 0], [510, 472, 0], [518, 444, 0], [525, 414, 0], [530, 384, 0], [533, 350, 0], [534, 300, 0], [534, 240, 0], [534, 180, 0], [533, 130, 0], [528, 96, 0], [518, 72, 0], [502, 56, 0], [484, 48, 0], [468, 46, 0]],
    chuteW: 24,                                  // its walls this far either side of its line (36 at the mouth, as the track's)
    // THE LOCKER (Space Cadet's wormhole): a cup by the chute's inner wall, over the vault bank; it takes a ball shot up into
    // it and passes it under the floor and up through a hole in the deck (lockerOut), into the medicine balls (its mouth 18:
    // the left flipper's window 15 -> 19 ms)
    locker: [462, 425, 18], lockerOut: [205, 284],
    // THE WEIGHT RACK, standing free where the treadmill stood: three plates in a row facing the flippers, under the dumbbells
    // (each knocked off leaves the way through to them: Weights is a plate then five reps). On the right wall, under the
    // chute's mouth, the left flipper reached it only off the treadmill's roller (gym-1 103 ms; with the treadmill gone, 4)
    // (turned 20 degrees, down to the right, toward the left flipper: a level row is a ledge, and 4 of 400 balls dropped
    // over the gym came to rest on its top)
    rack: { c: [[285, 440], [316, 451.3], [347, 462.6]], dir: [0.94, 0.342], half: 14 },
    // THE VAULT as a BANK OF THREE drop targets in a row against the chute's inner flank, facing the left flipper, on the face
    // of a vaulting box. Tried on the climbing frame's face, where the vaulting box's nose was: 5 ms from the left,
    // 8 from the right (the ramp's mouth hides that face from the right flipper). Here the left flipper's steep shots that
    // struck the ramp mouth's post and the chute's inner post find it: 75 ms from the left, 21 from the right
    // THE VAULTING BOX behind them (back: its top edge, from the row's left end up to the chute's wall, falling to the left):
    // standing free, the row and the chute's wall made a V that held 26 of 400 balls dropped over the gym. Its top edge starts
    // just behind the row's end, as round as a target's end: the end target's post stands 4.5 proud of it toward the flippers
    // and 3 under its top (begun at the end with a thinner edge, the post stood 2 proud of the top and held a ball; begun at
    // or past the end, it took the left flipper's shots off the end target: the vault 75 -> 16 ms))
    vaultRow: { c: [[396, 520], [420, 536], [444, 552]], dir: [0.83, 0.55], half: 13, back: [[388, 508.5], [483, 483]] },
    // the F I T lanes over the dumbbells (Space Cadet's re-entry lanes over its attack bumpers), under the stopwatch's drop:
    // each dumbbell between two lanes' middles, none under one (GP.bumpers' note)
    lanesDiv: { xs: [343, 389, 435], y: 194, guides: [320, 366, 412, 458], g0: 160, g1: 226 },
    // THE DUMBBELLS, the arena under the F I T lanes (Space Cadet's attack bumpers under its re-entry lanes): gym-1's two, chosen
    // by dropping balls (GP.bumpers' note), and the third brought down out of the balcony's bend into the arena
    dumbbells: [[320, 290, 27], [360, 380, 27], [412, 300, 27]],
    // the wall bars' face: from the deck's front edge down one S to the outlane's deflector (below 411 as before: the pennants
    // stand where they stood)
    bayDiv: [[240, 312], [205, 345], [170, 372], [150, 392], [140, 411], [144, 432], [143, 462], [139, 494], [133, 522], [125, 550], [116, 576], [106, 602], [99, 628], [96, 652], [90, 676], [80, 698], [70, 718]],
  };
  // THE FUEL TANKS as a BUILDING (2026-12-02; the owner on the 3D plan's revision 2, then "build the fuel tanks"; iCloud
  // sketches/2026-12-02-fuel-tanks-building, tankscene.js). Three levels. THE FUEL DECK (floor 1) across the top, the fuel
  // tank's forward dome: the L O X lanes and three helium bottles on it, its face one curve from the riser down to the LOX
  // tank, its one way down the spillway at its lowest corner. THE LOX FLOOR (floor 0), the flippers': the frosted LOX tank on
  // its plinth left of centre (the island), the vent stack between it and the left wall, the drain valve's hood at its foot,
  // the ring frames on the right wall, the feed line's mouth, the pump's intake. UNDER THE FLOOR, seen through glass: the
  // drain line, from the valve round the sump to a hatch over the right inlane. Rides: THE PUMP (the start shot: its drum
  // holds the ball while a mission is chosen, then the helix carries it once and a half round the tank onto the deck); THE
  // FEED LINE (the way up: up the right side into the riser, whose diverter turns it onto the deck until the separation is
  // armed, then up through the ring: staging); THE SPILLWAY (the deck's lowest corner, down a chute into the valve's back);
  // THE DRAIN VALVE (the right flipper's shot, and the spillway's end: into the drain line, back to the right flipper).
  // Room-local x, y; heights over the floor.
  const FP = {
    deck: 46,
    island: [140, 330, 92], tankR: 50,                  // the LOX tank's plinth (solid on the floor) and the tank
    saddle: [[40, 176], [104, 207], [171.1, 244.5], [163.6, 242.1], [155.8, 240.4], [147.9, 239.3], [140, 239], [132.1, 239.3], [124.2, 240.4], [116.4, 242.1], [108.9, 244.5], [101.5, 247.5], [94.5, 251.2], [87.8, 255.5], [81.5, 260.3], [75.7, 265.7], [70.3, 271.5], [65.5, 277.8], [61.2, 284.5], [57.5, 291.5], [54.5, 298.9], [52.1, 306.4], [50.4, 314.2], [49.3, 322.1], [49, 330], [40, 330]],
    vstack: [[40, 300], [48, 330], [48.3, 337.5], [49.2, 344.9], [50.7, 352.3], [52.8, 359.4], [55.5, 366.4], [58.8, 373.2], [62.6, 379.7], [66.8, 385.8], [71.6, 391.6], [76.9, 396.9], [82.5, 401.8], [88.6, 406.3], [40, 482]],
    // THE BOIL-OFF VENT (x, y, its face's normal in degrees, half its width). It stood on the vent stack's face at (64, 444) and no flip
    // off a cradle reached it (4 ms of flips on the move off the right inlane): the flippers' fan sweeps past that angle in 2 ms.
    // The owner, 2026-12-04: "make the vent easier to hit". Moved where the right flipper's straight-up shots land, the spillway
    // chute's outer side under the deck's lip, turned 15 degrees down to the flippers: 30 ms off the cradles (13 left, 17 right),
    // 21 on the move off the inlanes, measured. It costs the right flipper's gauge shot 45 -> 39 ms; nothing else changes.
    // RE-AIMED after the inlane fix (2026-12-04, the owner's "Yes, build it" on sheet P; iCloud .../D-fuel-tanks/re-aim): the
    // fix moved the held ball 5.7 left and every held shot's angle with it; the vent's window from a held ball fell to 9 (4) /
    // 0 ms (total (widest run), left / right). It moves 104.7 down and right, off the chute, to stand free on the floor beside
    // the chute's end, turned 15 degrees further toward the flippers: 51 (9) / 2 (2). It stands a ball's width (31.5) or more
    // from every wall and post (nearer, its V with the chute held balls: 517 of 2,124 test drops at (312, 392, 80)), clear of
    // the spillway's drop into the sinkhole (31 from its line), 24 below the OXYGEN label. Every window from a held ball,
    // 0-600 ms: re-aim/PROPOSAL.md.
    // (REBUILD, 2026-12-09: the spillway moved about 20 right and its foot turns a little more to the right to reach the sinkhole,
    // so it stood 25.9 from the vent (surface to surface; a ball is 30): 192 of 426 balls dropped at rest round them stuck in
    // that V. The vent moves 6.5 along its own face's normal, toward the flippers (312, 398 -> 317.6, 401.3), its aim unchanged:
    // 32.4 clear, none stuck)
    vent: [317.6, 401.3, 30, 14],
    // the deck's face, the riser to the spillway; the spillway's open edge; the deck's edge round the tank's back and up the slope
    // (REBUILD, 2026-12-09, the owner's drawn line, mark 23: redesign/tanks, geometry/tanks.json. THE FILL LANE runs flush along
    // the deck's front (FP.lane, the owner's stroke as the drawing put it, 3.2 px from it at most), and the face is its outer
    // lip: this line is 19 out from the lane's middle on the player's side (the lip, 16.5 to 21.5 out, radius 2.5 either side
    // of it). It moved 23-37 toward the flippers. From the riser's face (x 500) to the spill head (the lane's s 235.5, where it
    // starts down the spillway))
    face: [[500, 138.7], [498, 141.7], [494.4, 147], [490.5, 152.4], [486.3, 157.8], [481.8, 163], [477.1, 168], [472.2, 172.7], [467.3, 177.2], [462.3, 181.4], [457.1, 185.5], [451.8, 189.4], [446.4, 193.2], [440.9, 196.8], [435.4, 200.2], [429.7, 203.4], [424.1, 206.5], [418.4, 209.4], [412.7, 212.3], [407, 214.9], [401.3, 217.5], [395.5, 220], [389.7, 222.5], [383.9, 224.8], [378.1, 227], [372.2, 229.2], [366.4, 231.2], [360.6, 233.3], [354.8, 235.2], [349.1, 237.1], [343.4, 239.1], [337.8, 240.9], [332.3, 242.8], [327, 244.8], [321.8, 246.8], [316.7, 248.9], [310.7, 251.6]],
    // the spill line: across the lane at its head, then down the spillway's inner side (16.5 in) to the deck's back railing
    // (the side weir). A deck ball over it goes down the spillway from where it crossed (SPILLW at the nearest point). The drawing
    // walled that side and left the deck's edge behind it a pocket at (214, 263), lower than the spill head: every ball that came
    // down the deck left of x 293 would have stayed there. So the deck's back railing (isl) runs down to the spillway's side and
    // the side is open from the head to there, s 235.5 to 296
    spill: [[310.7, 251.6], [295.2, 219.7], [290.7, 221.9], [284.7, 225.3], [278.8, 229], [273, 233.3], [267.4, 238], [262.2, 243.4], [257.4, 249.2], [253.2, 255.6], [249.6, 262.4], [246, 271.9]],
    // the deck's back railing, from the weir's foot round the tank's back to the slope (one smooth bend, falling all the way to
    // the weir: 0.54 at the slope, 0.2 at the weir)
    isl: [[246, 271.9], [237.2, 269.9], [228.3, 267.5], [219.2, 264.6], [210, 261.3], [200.6, 257.5], [191, 253.3], [181.3, 248.6], [171.5, 243.5]],
    slope: [[171.5, 243.5], [104, 207], [40, 176]],
    riser: [[500, 12], [560, 12], [560, 146], [555.6, 158.8], [548.8, 168.6], [540.3, 174.5], [530, 176.5], [519.7, 174.5], [511.2, 168.6], [504.4, 158.8], [500, 146]],
    lanes: { xs: [247, 297, 347], y: 54, guides: [222, 272, 322, 372], g0: 28, g1: 80 },
    // (REBUILD: bottle 3 moves 9 left, 436 -> 427, so a ball gets between it and the drop shaft: 33.5 clear)
    bottles: [[250, 186, 23], [338, 140, 23], [427, 94, 23]],
    // the separation bolts, set into the deck's face (x picks the face's segment; ly is the face's height there, so projecting
    // onto it moves nothing). RE-AIMED with the vent (2026-12-04, sheet P): the left flipper reaches three narrow lanes on the face
    // (about x 282-300, 354-380 and 392-420); bolt 1 slides 21.9 left into the first (was 316, 220), bolt 3 24.9 left into the
    // third (was 442, 163), 40 clear of bolt 2, which stays. Any bolt, left flipper: 39 (8) -> 60 (50) ms; bolt 3 2 (2) -> 35 (33)
    // (REBUILD: on the new face, the drawing's x. Bolt 1 cannot stay at 296, the face now ends at the spill head (310.7, 251.6):
    // it stands 11.5 in from that end, its whole width on the face (the drawing put its middle on the corner, at 304.5))
    bolts: [[321.2, 247], [379.8, 229], [419.9, 211.5]],
    frames: { x: 548, ys: [330, 362, 394] },           // the ring frames: a drop bank on the right wall, facing in
    // THE PUMP: its intake turned 22 degrees to the right flipper, a trough up into its drum (it holds the ball there), the
    // helix once and a half round the tank (radius 72, 100 to 585 degrees, climbing 20 to 104), and its exit down onto the deck
    // (its exit stays high over the deck and drops to it only in its last 48, walled there: low all the way down, a ball on the
    // deck rolled through it, 119 times in 20 games; walled from where it was low, the chute's side stood on the deck's slope
    // and held 50 of 60 balls off the spillway)
    // (trio-div, 2026-12-08, Space Cadet's division: ONE short ramp. The helix's second turn goes: it now climbs HALF A TURN
    // round the tank's left side, 100 to 215 degrees, 20 to 100 high, and leaves by the same exit onto the deck. The plan is
    // today's points with the full turn between them taken out; the drum, the trough and the exit are as they were)
    pumpMouth: [210, 452, -22], pumpHalf: 24, pumpHold: [178, 404],
    // (REBUILD, 2026-12-09, mark 16, the owner's "revert": the helix is TODAY's again, the two turns round the tank, 100 to 585
    // degrees, climbing 20 to 104; the drawing drew render3d's own ice run on these points)
    pump: [[210.0, 452.0, 0.0], [201.8, 431.6, 5.0], [193.5, 411.2, 11.0], [178.0, 404.0, 16.0], [127.5, 400.9, 20.0], [115.4, 397.7, 21.7], [98.7, 389.0, 24.3], [84.8, 376.3, 26.9], [74.7, 360.4, 29.5], [69.1, 342.5, 32.1], [68.3, 323.7, 34.7], [72.3, 305.4, 37.3], [81.0, 288.7, 39.9], [93.7, 274.8, 42.5], [109.6, 264.7, 45.1], [127.5, 259.1, 47.7], [146.3, 258.3, 50.3], [164.6, 262.3, 52.9], [181.3, 271.0, 55.5], [195.2, 283.7, 58.1], [205.3, 299.6, 60.7], [210.9, 317.5, 63.3], [211.7, 336.3, 65.9], [207.7, 354.6, 68.5], [199.0, 371.3, 71.1], [186.3, 385.2, 73.7], [170.4, 395.3, 76.3], [152.5, 400.9, 78.9], [133.7, 401.7, 81.5], [115.4, 397.7, 84.1], [98.7, 389.0, 86.7], [84.8, 376.3, 89.3], [74.7, 360.4, 91.9], [69.1, 342.5, 94.5], [68.3, 323.7, 97.1], [72.3, 305.4, 99.7], [81.0, 288.7, 102.3], [117.4, 250.8, 106.0], [140.0, 228.2, 102.0], [161.2, 207.0, 96.0], [181.0, 187.2, 90.0], [192.3, 175.9, 80.0], [200.8, 167.4, 62.0], [207.9, 160.3, 46.5]],
    // THE FEED LINE: up the right side into the riser, its diverter at the top. (Option B, 2026-12-04: shortened, the owner's
    // "make the orange ramp smaller": its mouth at (412, 372), turned 12 degrees to the left flipper, eased up into the old line
    // at (490, 270); its run across the well is gone. 24 ms of timing off the left flipper, measured.)
    // (2026-12-04, the owner: "the finishing is very lumpy like it is made of different sections instead of one gentle curve".
    // Its 14 points were unevenly spaced (15 apart, then 30 to 69) and its heights rose, levelled, rose, levelled and rose: on
    // the solid ramps' line to 38 at 60 out, held at 38, up to 64, flat to (528, 150), then steeply on. Now one body: to s 72
    // the mouth's own curve as it was (its gate and walled low stretch unchanged); then ONE BEND to straight up, its curvature
    // a single smooth bump, zero at both ends (u^2 (1 - u)^2 over 220), reaching x 530 at y 131 and on up to the fork. Its
    // height: the solid ramps' line to 38 at 60 out (as before), a crest easing the grade from 0.633 to 0.176 over 70, then
    // 0.176 all the way to the fork's 108; a point every 3 (made by owner-play-1/tools/feedpath.js))
    feed: [[412, 372, 0], [412.74, 369.58, 1.65], [413.46, 367.15, 3.25], [414.2, 364.72, 4.86], [414.96, 362.31, 6.46], [415.77, 359.9, 8.07], [416.63, 357.52, 9.67], [417.58, 355.17, 11.28],
      [418.68, 352.89, 12.88], [419.86, 350.64, 14.49], [421.13, 348.45, 16.09], [422.46, 346.29, 17.7], [423.86, 344.18, 19.3], [425.3, 342.1, 20.91], [426.8, 340.05, 22.51], [428.35, 338.05, 24.12],
      [429.97, 336.1, 25.72], [431.63, 334.19, 27.33], [433.34, 332.32, 28.93], [435.09, 330.48, 30.54], [436.85, 328.66, 32.14], [438.65, 326.87, 33.75], [440.49, 325.13, 35.35], [442.36, 323.42, 36.96],
      [444.44, 321.56, 38.72], [446.69, 319.57, 40.62], [448.93, 317.58, 42.5], [451.18, 315.59, 44.35], [453.42, 313.6, 46.16], [455.66, 311.6, 47.91], [457.9, 309.61, 49.61], [460.13, 307.6, 51.24],
      [462.36, 305.6, 52.79], [464.58, 303.58, 54.26], [466.8, 301.56, 55.64], [469, 299.52, 56.93], [471.19, 297.47, 58.12], [473.37, 295.41, 59.23], [475.54, 293.33, 60.24], [477.68, 291.24, 61.17],
      [479.81, 289.12, 62.02], [481.92, 286.99, 62.79], [484, 284.83, 63.5], [486.05, 282.64, 64.15], [488.08, 280.43, 64.76], [490.08, 278.19, 65.32], [492.04, 275.93, 65.87], [493.97, 273.63, 66.4],
      [495.87, 271.3, 66.93], [497.72, 268.94, 67.46], [499.53, 266.55, 67.99], [501.3, 264.13, 68.52], [503.02, 261.67, 69.05], [504.7, 259.18, 69.58], [506.32, 256.66, 70.11], [507.9, 254.11, 70.64],
      [509.42, 251.52, 71.16], [510.88, 248.91, 71.69], [512.29, 246.26, 72.22], [513.65, 243.58, 72.75], [514.94, 240.87, 73.28], [516.18, 238.14, 73.81], [517.36, 235.38, 74.34], [518.47, 232.6, 74.87],
      [519.53, 229.79, 75.4], [520.53, 226.96, 75.93], [521.46, 224.11, 76.46], [522.34, 221.24, 76.99], [523.16, 218.36, 77.52], [523.92, 215.45, 78.05], [524.63, 212.54, 78.58], [525.28, 209.61, 79.11],
      [525.88, 206.67, 79.64], [526.42, 203.72, 80.17], [526.92, 200.76, 80.7], [527.36, 197.79, 81.23], [527.76, 194.82, 81.76], [528.12, 191.84, 82.29], [528.44, 188.86, 82.81], [528.71, 185.87, 83.34],
      [528.95, 182.88, 83.87], [529.16, 179.89, 84.4], [529.34, 176.89, 84.93], [529.49, 173.9, 85.46], [529.61, 170.9, 85.99], [529.71, 167.9, 86.52], [529.79, 164.9, 87.05], [529.85, 161.9, 87.58],
      [529.9, 158.9, 88.11], [529.94, 155.9, 88.64], [529.96, 152.9, 89.17], [529.98, 149.9, 89.7], [529.99, 146.9, 90.23], [530, 143.9, 90.76], [530, 140.9, 91.29], [530, 137.9, 91.82],
      [530, 134.9, 92.35], [530, 131.9, 92.88], [530, 128.9, 93.41], [530, 125.9, 93.94], [530, 122.9, 94.47], [530, 119.9, 94.99], [530, 116.9, 95.52], [530, 113.9, 96.05],
      [530, 110.9, 96.58], [530, 107.9, 97.11], [530, 104.9, 97.64], [530, 101.9, 98.17], [530, 98.9, 98.7], [530, 95.9, 99.23], [530, 92.9, 99.76], [530, 89.9, 100.29],
      [530, 86.9, 100.82], [530, 83.9, 101.35], [530, 80.9, 101.88], [530, 77.9, 102.41], [530, 74.9, 102.94], [530, 71.9, 103.47], [530, 68.9, 104], [530, 65.9, 104.53],
      [530, 62.9, 105.06], [530, 59.9, 105.59], [530, 56.9, 106.12], [530, 53.9, 106.64], [530, 50.9, 107.17], [530, 47.9, 107.7], [530, 46, 108]],
    // (REBUILD: the diverter is the drop shaft's port now, on the channel's left side at y 100.5, where the shaft stands in the
    // riser's face)
    feedMouth: 22, fork: [530, 100.5],
    // THE FEED CHUTE and THE RISER KICKER (trio-div, 2026-12-08, Space Cadet's division: the way up is a floor chute up the
    // right wall ending in a kicker, as its hyperspace chute). The girder from the mouth to the riser goes. The ball rolls up
    // the floor, walled both sides, on the feed line's own plan and through its own mouth, gate and side rails, on its OWN
    // speed (no pumped line here: a weak shot rolls back out of the mouth), into the kicker's cup at the riser's foot. The
    // kicker holds it K.KICK_HOLD and fires it straight up into the girder's channel over the riser, which carries it on to
    // the diverter as before (the deck's way down the tower, or up through the ring at staging). The ring frames stand beside it
    kickCup: [527.6, 196.5],
    kbGateY: 786,                  // (trio-div) the kickbacks' flaps, across the outlanes
    // THE DROP SHAFT (REBUILD, 2026-12-09, mark 23, the owner's drawn line: "the drop shaft in the riser's face, the fill lane
    // along the deck's front, the spillway down to the floor aimed at the sinkhole"). The tower door, its tunnel and its chute
    // are gone. Set for the deck, the diverter turns the ball out of the channel through the port in its left side, into a
    // clear glass shaft standing in the riser's face (its middle 2.5 inside it, x 502.5, y 100.5, radius 19, its cap at 117.7);
    // it falls down the shaft to the deck (46), rolls out of its foot along the fill lane (FP.lane; the lane's line runs straight
    // out of the shaft's middle) and is let go on the lane at s 27, (480.5, 133.7): clear of the shaft (35 from its middle) and
    // the riser (19.5). The lane carries it down the deck's front to the spill head and down the spillway: the feed line's
    // balls go to the sinkhole; the deck (the L O X lanes, the He bottles) is fed by the pump only
    // (the turn out through the port: a cubic from the fork, heading up the channel, to the shaft's middle, heading across; it
    // bulges 1.3 up the channel at most, so the ball stays inside the port's glass, 18 round its line)
    shaft: [502.5, 100.5, 19, 117.7],
    feedDown: [[530, 100.5, 98.4], [528.96, 99.64, 98.4], [526.2, 99.23, 98.4], [522.22, 99.18, 98.4], [517.56, 99.38, 98.4], [512.74, 99.71, 98.4], [508.27, 100.08, 98.4], [504.69, 100.38, 98.4], [502.5, 100.5, 98.4], [502.5, 100.5, 95.4], [502.5, 100.5, 92.4], [502.5, 100.5, 89.4], [502.5, 100.5, 86.4], [502.5, 100.5, 83.4], [502.5, 100.5, 80.4], [502.5, 100.5, 77.4], [502.5, 100.5, 74.4], [502.5, 100.5, 71.4], [502.5, 100.5, 68.4], [502.5, 100.5, 65.4], [502.5, 100.5, 62.4], [501.2, 102.3, 58.6], [500, 104.1, 58], [498.8, 105.7, 57.1], [497.7, 107.2, 55.8], [496.8, 108.5, 54.2], [496.1, 109.5, 52.4], [495.5, 110.3, 50.4], [495.2, 110.8, 48.2], [495.1, 110.9, 46], [493.5, 113.5, 46], [491.9, 116, 46], [490.3, 118.6, 46], [488.7, 121.1, 46], [487.1, 123.6, 46], [485.5, 126.2, 46], [483.8, 128.7, 46], [482.2, 131.2, 46], [480.5, 133.7, 46]],
    // THE FILL LANE (mark 23): the owner's stroke as the drawing laid it (geometry/tanks.json main_line.lane_3d, every 6): from
    // the shaft's foot, flush along the deck's front at 46, to the spill head (s 235.5), then down the spillway to the floor at
    // (265, 381.9), aimed at the sinkhole. Its half width 16.5; the lip 16.5 to 21.5 out on the player's side
    lane: [[495.1, 110.9, 46], [491.9, 116, 46], [488.7, 121.1, 46], [485.5, 126.2, 46], [482.2, 131.2, 46], [478.8, 136.1, 46], [475.3, 141, 46], [471.6, 145.7, 46], [467.7, 150.3, 46], [463.6, 154.6, 46], [459.3, 158.8, 46], [454.8, 162.8, 46], [450.2, 166.7, 46], [445.5, 170.4, 46], [440.7, 174, 46], [435.8, 177.4, 46], [430.8, 180.7, 46], [425.6, 183.8, 46], [420.5, 186.8, 46], [415.2, 189.7, 46], [409.9, 192.5, 46], [404.5, 195.1, 46], [399.1, 197.7, 46], [393.6, 200.2, 46], [388.1, 202.5, 46], [382.5, 204.9, 46], [377, 207.1, 46], [371.4, 209.2, 46], [365.7, 211.3, 46], [360.1, 213.3, 46], [354.4, 215.3, 46], [348.7, 217.2, 46], [343, 219.1, 46], [337.4, 221, 46], [331.7, 223, 46], [326, 224.9, 46], [320.4, 227, 46], [314.8, 229.1, 46], [309.2, 231.4, 46], [303.7, 233.9, 46], [298.4, 236.5, 45.6], [293.1, 239.5, 44.7], [288.1, 242.7, 43.3], [283.2, 246.2, 41.5], [278.7, 250.1, 39.4], [274.5, 254.4, 37.1], [270.7, 259, 34.5], [267.4, 264, 31.9], [264.6, 269.4, 29.4], [262.3, 274.9, 27], [260.6, 280.7, 24.9], [259.5, 286.5, 23.1], [258.7, 292.5, 21.7], [258.4, 298.5, 20.7], [258.3, 304.5, 20.1], [258.5, 310.5, 20], [258.7, 316.5, 19.4], [259.1, 322.5, 18.2], [259.5, 328.5, 16.5], [259.9, 334.4, 14.4], [260.4, 340.4, 12.1], [261.1, 346.4, 9.7], [262.1, 352.3, 7.3], [263.3, 358.2, 5], [264.8, 364, 3], [266.6, 369.7, 1.4], [268.5, 375.4, 0.4], [270.3, 380.6, 0]], laneHalf: 16.5, laneTail: 235.5,
    // THE SPILLWAY's chute, from the deck's lowest corner down the tank's right side onto the floor. Until option B it ran into
    // the drain valve's hood at (229, 334), over the plinth's edge. With the hood gone it runs on 55 and sets the ball down clear
    // of the plinth, aimed at the sinkhole: it rolls in at 629, untouched (measured 2026-12-04; aimed straight down it went down
    // the middle, aimed left it glanced off the pump's intake). So the deck still drains into the valve, now in view.
    // `valve` and `hole` are the old hood's: the 3D reads them until it is rebuilt.
    // (REBUILD: the fill lane's tail, from the spill head (s 235.5) down to the floor: 20 right of where it was; walled both
    // sides, 16.5 to 21.5 out (FP.spillOut, FP.spillIn: the inner side from the plinth, 5.8 from it at the nearest, on down))
    spillway: [[302.4, 234.5, 45.9], [297, 237.2, 45.4], [291.9, 240.2, 44.4], [286.8, 243.5, 42.9], [282.1, 247.2, 41], [277.6, 251.1, 38.9], [273.5, 255.5, 36.4], [269.8, 260.3, 33.9], [266.6, 265.3, 31.3], [264, 270.7, 28.8], [261.9, 276.3, 26.4], [260.3, 282.1, 24.4], [259.2, 288, 22.7], [258.6, 294, 21.4], [258.3, 300, 20.5], [258.3, 306, 20.1], [258.5, 312, 19.9], [258.8, 318, 19.2], [259.2, 324, 17.8], [259.6, 330, 16], [260, 335.9, 13.9], [260.5, 341.9, 11.5], [261.3, 347.9, 9.1], [262.4, 353.8, 6.7], [263.7, 359.6, 4.5], [265.2, 365.4, 2.6], [267, 371.1, 1.1], [268.9, 376.8, 0.2], [270.3, 380.6, 0]],
    spillOut: [[307.2, 253.4], [302.8, 255.8], [298.8, 258.4], [295, 261.1], [291.6, 264], [288.6, 267.1], [286, 270.3], [283.7, 273.7], [281.8, 277.3], [280.3, 281.1], [279.1, 285.2], [278.2, 289.5], [277.7, 294.2], [277.4, 299.1], [277.3, 304.3], [277.4, 309.8], [277.7, 315.4], [278.1, 321.3], [278.4, 327.2], [278.8, 333], [279.3, 338.5], [279.9, 343.7], [280.7, 348.8], [281.8, 353.8], [283.1, 358.8], [284.7, 364], [286.4, 369.2], [288.2, 374.4]],
    spillIn: [[224.8, 324.6], [240.1, 323.7], [240.5, 329.7], [240.9, 335.9], [241.5, 342.3], [242.3, 349], [243.4, 355.8], [244.8, 362.6], [246.5, 369.1], [248.5, 375.5], [250.5, 381.6], [252.3, 386.9]],
    valve: [240, 380, -15, 24, 50], hole: 16,
    // THE SINKHOLE (option B, 2026-12-04; the owner: "a slight hole with curved edges. To get in you must hit softly. If you hit
    // hard the ball will fly right over the hole"): set in the glass over the spiral well, it takes a ball slower than K.SINK_V.
    // THE SPIRAL WELL under level glass: the drain line runs from the sinkhole round its cone (the ball's path from r0 at angle
    // a0, degrees clockwise on the screen, in by `pitch` a turn to r1, the channel's rim R0), down its heart and under the floor
    // to the hatch over the right inlane. The channel's floor is at wellH(r) = -22 - 0.48 (R0 - r).
    sink: [300, 556, 16],
    well: { C: [330, 640], R0: 108, r0: 87.6, r1: 27.1, a0: -118.06, pitch: 39 },
    sump: [300, 740, 92, 58], hatch: [500, 692], wayIn: [100, 692],
    // OPTION B's LOWER HALF (the owner's pick on sheet J: "use the gauge bumpers and leak valve targets on opposite sides. Make
    // the gauge bumpers a little bigger"): THE GAUGE BUMPERS right of the well (Pressurise: fill all three into the red), THE
    // LEAK TARGETS on the left wall, faces turned to the right flipper (Leak hunt: the lit one, the leak)
    gauges: [[452, 492, 23], [528, 520, 23], [486, 594, 23]],
    // (the leak targets spread along the wall, 2026-12-04, measured: as sheet K drew them, 48 apart, each target's lower corner
    // stood in front of the next one up, seen from the right flipper, and only 6 ms of flips off the cradles reached any of them.
    // The right flipper's direct shots meet this wall around y 500 and 600-680: here 25 ms do, 5 or more to each target, and a
    // ball rolled at each face strikes it. The sinkhole, the gauges, the feed line and the pump keep their windows exactly.)
    leaks: [[76.5, 504], [85, 572], [95.5, 656]], leakHalf: 13.5, leakAim: [368, 862],
  };
  FP.wellH = (r) => -22 - 0.48 * (FP.well.R0 - r);
  // the drain line: from the sinkhole onto the spiral just past it, round to the heart (r1), down it, under the floor to the hatch
  FP.drain = (() => { const W = FP.well, C = W.C, H = FP.wellH, S = FP.sink;
    const at = (a) => { const r = W.r0 - W.pitch * a / 360, t = (W.a0 + a) * Math.PI / 180; return [C[0] + Math.cos(t) * r, C[1] + Math.sin(t) * r, H(r)]; };
    const aS = Math.atan2(S[1] - C[1], S[0] - C[0]) * 180 / Math.PI - W.a0, aE = (W.r0 - W.r1) * 360 / W.pitch;
    const P = [[S[0], S[1], H(Math.hypot(S[0] - C[0], S[1] - C[1]))]];
    for (let a = aS + 10; a < aE; a += 8) P.push(at(a));
    return P.concat([at(aE), [C[0] + 4, C[1] + 6, -90], [400, 688, -96], [460, 701, -40], [FP.hatch[0], FP.hatch[1], 0]]); })();
  // THE CAPSULE as a BUILDING (2026-12-02; the owner's plan, "the third flipper liked": iCloud sketches/2026-12-02-capsule-
  // building, capsulescene.js). The cockpit: the window with the Earth in it, its padded walls curving in to the nose. THE
  // CABIN FLOOR (floor 0): the guidance stars in the window, THE UPPER FLIPPER on the left wall fed by the stowage lane, the
  // oxygen canister in its alcove under it, the staging hatch in the middle (the feed line comes up under the floor). THE
  // LIFE SUPPORT BAY (floor 1, raised on the right wall): two scrubbers, the checklist at its ramp's top (it holds the ball
  // while a mission is chosen), the vent at its corner (a wire down the right wall to the right inlane). The radio
  // switches in the bay's face. THE ORBIT: a tilted ring round the window, off the right flipper through the GO gate: the
  // way up and the game's end. Room-local x, y; heights over the floor.
  const CP = {
    deck: 44,
    window: [300, 262, 150],
    // the padding: from the side wall at y 320 in to the nose (the left one; the right is its mirror)
    pad: [[40, 320], [44, 250], [58, 180], [84, 114], [124, 62], [176, 26], [222, 12]],
    // (starR 15 since 2026-12-05: the stars are star trackers, their gimbal rings 15 round, and the physics' target is the
    // drawn part's own reach: 11 left a ball inside the rings)
    stars: [[226, 330], [300, 236], [374, 318]], starR: 15,
    // the upper flipper: pivot, rest tip; its mount on the wall; the stowage lane's guide down to it
    // (its mount a slope from the wall down onto the bat's root: square-topped, as drawn first, a ball from the stowage lane
    // rested on it, 4 times in 60 games)
    upper: [54, 520, 128, 556], mount: [[40, 466], [64, 501], [40, 542]],
    lane: { x: 100, y0: 336, y1: 452 },
    // (the canister's alcove a funnel: two lips angled in from the wall, the canister at its back. The plan's pocket, its
    // mouth 34 tall, caught 0 ms from either cradle: the right flipper's shots cross the left wall there nearly level, 20
    // apart every 4 ms)
    // (the canister low in the funnel: in reach of a ball coming in level, and of one that falls to the corner where the lower
    // lip meets the wall, 15 from it. At the funnel's middle, a ball in that corner rested out of its reach; in the corner, a
    // ball coming in level bounced back out past it)
    // (MODEL B, pass 3, 2026-12-06: RE-AIMED on its own line, the right flipper's late shots (tf 828-843 ms), which cross the left
    // wall between the upper flipper and the left sling: the canister up 23, the upper lip short and high (out of those lines),
    // the lower lip long and level under them. The right cradle's window into it 4 -> 16 ms; the docking ramp's, before it, 98)
    // (its lower lip then sloped OUT, down from the wall: level, a ball that missed rested in its corner 45 under the canister,
    // out of reach (tools pocketdrop.js: 37 of 300 drops in the alcove; the bots 1-5 a set). Sloped out, a miss rolls off the
    // lip's end back into play: 0 of 300, and the window 16 -> 20 ms)
    can: [57, 635], alcove: [[[40, 548], [66, 560]], [[40, 684], [90, 708]]],
    // THE LIFE SUPPORT BAY: its outline (the face, one curve), the scrubbers, the radio switches in its face (struck from the
    // floor), the life support ramp (mouth, its turn, its half width), the vent's hole and its wire to the right inlane
    // (its top edge slopes down from the wall: flat, as drawn first, a ball coming down the right padding rested on it)
    bay: [[560, 276], [508, 298], [462, 314], [432, 346], [418, 396], [420, 450], [434, 496], [462, 526], [506, 544], [560, 552]],
    // (the lower scrubber 10 straight down (2026-12-06, pass 2): at 536, 452 it closed the corner over it against the right
    // wall, and a ball kicked up into the cage between it, the upper scrubber and the wall circled there (8 s once in 240 games;
    // tools pocket5.js: 206 of 4000 drops over 3 s, 8 over 6 s; now 2 and 0, the longest 3.2 s). 6 left and 8 down did it too
    // but changed the game more: the aimer's balls lost 1.27 -> 1.48 a game, against 1.36 here)
    fans: [[490, 372, 22], [536, 462, 22]],
    radio: [[421, 384], [418, 414], [420, 444], [426, 474]],
    // (2026-12-05, THE CREW COUCH, the design pass's round 2: the ramp is an astronaut's couch, its mouth flared wide to the left
    // flipper as drawn. Its inner face (inW, where a riding ball's side meets it) flares from 38 at the mouth to 22 at flareL; its
    // bolsters bw wide (hips to shoulders), its shell `shell` round them: the outer face, where a ball on the floor meets it. A
    // round nose `nose` closes each side at the mouth, between the faces; half: the noses' centres. Until then the mouth was 20,
    // two posts 4, and a ball 30 wide had 2 to cross it clean; its seat dished `dish` deep across)
    life: { mouth: [410, 600], a: 35, half: 43, nose: 5, inW: 22, flare: 16, flareL: 42, bw: [7, 14], shell: 3, dish: 5 },
    vent: [540, 532], ventHole: 16,
    // (the vent's ride, 2026-12-05: the air grille's chute rides it, 17 clear either side of the ball and 3.3 walls, so it runs
    // 8 further in than the wire did (its outer face within the right wall's at x 560: at 547 it stood over the wall's top), and
    // it starts 1 over the deck (the ball crossed the deck's edge 0.3 into it))
    ventWire: [[540, 532, 45], [538, 596, 43], [532, 648, 41], [514, 690, 36], [499, 724, 22], [490, 748, 8], [486, 760, 1]],
    // THE ORBIT: its mouth (the GO gate), its turn, its half width.
    // (its mouth 40 between the posts' centres, 32 clear: the plan's 36 left 28 between the posts, and the ball is 30)
    // THROUGH THE WINDOW (2026-12-05, the design pass's round 2; until then a tilted ring over it): the GO lane a trough sunk
    // `trough` into the floor, straight on from the mouth to the IRIS at `iris` from the window's centre; the ball drops through
    // it and a port in the well's wall onto the SHELF (radius rS, from z0, down `pitch` a turn: a lap passes a ball and the shelf
    // under the one above it) round the well's wall the other way, about 1.12 turns from the iris to the exit at aOut degrees
    // (clockwise on the screen from its right); the KICKER there pops it out through a port and up a shaft to the EXIT iris in
    // the floor at rOut, toward the flippers.
    orbit: { mouth: [255, 585], a: -13, half: 20, trough: 12, bowl: 28, iris: 192, rS: 132, z0: -50, pitch: 38, aOut: 70, rOut: 184 },
    hatch: [300, 704],
    // THE TOP HALF (2026-12-06, the capsule's pass 2: the design pass's round 2 model, built as drawn; measured with the bots
    // and the fan, sketches/2026-12-05-finish-six/capsule-2). THE LEFT ORBIT: the stowage lane carries on up the padding and
    // over the top. Its inner wall is a padded BOLSTER: its centre line runs from the lane's guide up `off` inside the
    // padding, to `end`, short of the lanes; it is `bw` either side of that line, its ends round. THE D O C K LANES under the
    // nose: five teal FINS at `xs`, from y0 to y1, `fin` either side, their domed chrome tips `tip` round; a rollover in each
    // lane at `roll`. THE THRUSTERS: three pop bumpers in the top-right corner, [x, y, r].
    // (its end run into the first fin, 2026-12-06: at 206, 64 a ball came to rest on it and the fin's tip, 10 apart, 6 of 300
    // drops there, the bots 1-2 a set; meeting the fin, a ball on top rolls off one side or the other: 0)
    top: { off: 44, bw: 7, end: [214, 58],
      // (pass 5, 2026-12-06: the bolster in two: `low`, the orbit channel's inner wall from the stowage lane's guide up to the
      // chute's low end (its left wall carries on from there), and `up`, the one channel's inner wall from the chute's right
      // wall up to `end`)
      // (pass 6, 2026-12-06: `up` is the chute's own wall, `uw` 3.5 round, on its rolled edge's line, and its face on the room's
      // side is where B's bolster's face was, to 0.6, from y 130 up (tools upwall6.py: B's line moved 3.5 toward the room, its
      // corners 50 round; points every 2, `upDense`, so taken as they are). WHY: pass 5 had moved the top of this wall 8 to 17
      // to the right at y 90 to 125. A shot off the right flipper up the left of the window comes off the first D O C K fin's
      // tip and meets this wall: B's sent it straight back down the left side, to the upper flipper, the slings and the
      // outlanes; pass 5's turned it down and right into the stars. Pass 5's chute on its own (its top wall as it was, 480
      // aimer games) lost balls 9.5% slower than B (720 games) and drained down the outlanes 39% less; with B's top line put
      // back (510 games) 3% and 21%; this build (720 games) 1% and 16%. The post at `end` (`bw` round) is B's bolster's end
      // where it meets the first fin)
      low: [[100, 336], [100, 252]], uw: 3.5, upDense: true,
      up: [
        [134.07, 213.13], [133.7, 211.16], [133.33, 209.2], [132.97, 207.23], [132.6, 205.27], [132.23, 203.3], [131.86, 201.34], [131.49, 199.37], [131.12, 197.4],
        [130.76, 195.44], [130.39, 193.47], [130.02, 191.51], [129.65, 189.54], [129.28, 187.57], [128.91, 185.61], [128.55, 183.64], [128.18, 181.68], [127.81, 179.71],
        [127.44, 177.75], [127.07, 175.78], [126.71, 173.81], [126.34, 171.85], [125.97, 169.88], [125.6, 167.92], [125.23, 165.95], [124.88, 163.98], [124.59, 162],
        [124.39, 160.01], [124.26, 158.02], [124.21, 156.02], [124.25, 154.02], [124.36, 152.02], [124.55, 150.03], [124.83, 148.05], [125.18, 146.08], [125.61, 144.13],
        [126.12, 142.19], [126.7, 140.28], [127.36, 138.39], [128.1, 136.54], [128.91, 134.71], [129.79, 132.91], [130.74, 131.15], [131.76, 129.44], [132.86, 127.76],
        [134.01, 126.13], [135.22, 124.54], [136.44, 122.95], [137.66, 121.36], [138.88, 119.78], [140.1, 118.19], [141.31, 116.61], [142.53, 115.02], [143.75, 113.43],
        [144.97, 111.85], [146.19, 110.26], [147.41, 108.67], [148.62, 107.09], [149.84, 105.5], [151.06, 103.92], [152.28, 102.33], [153.55, 100.79], [154.88, 99.29],
        [156.27, 97.85], [157.71, 96.47], [159.21, 95.14], [160.76, 93.88], [162.36, 92.68], [164, 91.53], [165.65, 90.41], [167.31, 89.29], [168.96, 88.17],
        [170.62, 87.05], [172.28, 85.92], [173.93, 84.8], [175.59, 83.68], [177.24, 82.56], [178.9, 81.44], [180.55, 80.31], [182.21, 79.19], [183.86, 78.07],
        [185.52, 76.95], [187.18, 75.83], [188.83, 74.7], [190.49, 73.58], [192.14, 72.46], [193.8, 71.34], [195.45, 70.22], [197.11, 69.09], [198.79, 68],
        [200.51, 66.99], [202.27, 66.05], [204.08, 65.19], [205.92, 64.41], [207.8, 63.71], [209.69, 63.08], [211.6, 62.46], [213.5, 61.84], [215.08, 61.33]] },
    dock: { xs: [222, 260, 298, 336, 374], y0: 50, y1: 96, fin: 3.2, tip: 3.6, roll: 70 },
    thr: [[452, 98, 18], [500, 176, 18], [452, 158, 18]],
    // MODEL B (pass 3, 2026-12-06): THE DOCKING RAMP. Its mouth on the right flipper's line between the GO gate and the canister,
    // `half` between its noses' centres (round noses `nose`), its path up over the upper flipper's corner and the stowage lane's
    // guide, its end held high (`endHigh`) over the orbit's channel above the guide: the ball drops off its lip into the left
    // orbit going up, over the top to the D O C K lanes. [x, ly, z]; skirtW the half width its sides stand off the line.
    // (pass 5, 2026-12-06: ONE CHUTE. The owner: "This ramp / chute should all be a single thing instead of parts." The
    // same mouth, then up the gap between the upper flipper and the GO lane, so it never crosses the flipper (the bat's whole
    // swing and a ball on it stay in view), over the stowage lane's top and down onto the floor of the left orbit (`land`: no
    // drop in mid-air). Its low end lies beside the orbit's channel, its left wall the channel's inner wall; a flap across its
    // end lets the ball out and nothing in, sloped down toward the channel so a ball coming down the orbit rolls off it into
    // the channel and on down to the upper flipper, as before. Above the fork the chute and the orbit are one channel over
    // the top to the D O C K lanes (CP.top.up its inner wall). Its second point 176.75, 607.5: B's mouth, its line t0 and its
    // noses, to 0.0005 (tools t0search.js))
    // (pass 6, 2026-12-06: ONE SWEEP. The owner: "Build it with both fixes". Pass 5's path bent five ways round its points
    // (its tightest bend 26 round); this one bends the fewest ways the room lets it: right, to clear the upper flipper; left,
    // up the side beside the window; right, over the top onto the landing. Its tightest bend is 82 round and its curvature
    // changes smoothly along it (tools chutepts6.py, curv6.py). The same mouth: its second point 188.49, 638.42 keeps B's
    // line t0, the gate and the right flipper's 96 ms window to the chute (tools t0fine.js, windows.js). Its height by its
    // length: up off the mouth, 42 over the stowage lane's top, down onto the landing)
    // (pass 5, 2026-12-06: THE WINDOW AS A DIP. The owner: "a little below the plane of the room". The glass is gone; the
    // window is a shallow open dish the ball rolls down into and back out of. Its depth, below the floor, from its lower rim
    // (the flippers' side) up: s for every unit up-table, eased in over L0, so from that side it is a long gentle slope; from
    // its upper rim down: sb a unit, eased in over U0, a steeper back wall; where they meet, the deeper of the two never
    // taken (a soft minimum, power p). k: how much harder a slope pulls than the table's own tilt (the table's 6.6 degrees: a
    // ball 27 mm round falls G 900 a second a second down it, as it does here; a slope of 1 pulls cot 6.6 = 8.64 times that).
    // NEVER A REST: a ball rests where the dish's pull up-table equals the table's pull down, a slope rising toward the
    // flippers of 1 / k = 0.116. Its lower side rises at no more than s, so everywhere in it the ball is pulled toward the
    // flippers at 1 - k s of G or more. Room 5's cabin floor only: no other room, no other floor, no rail.)
    // (pass 6, 2026-12-06: DEEPER. The owner: "make the dip deeper". 20.8 deep at its deepest (pass 5: 12.1), near its upper
    // rim: its lower side rises at s 0.075, eased in over only 5, so the pull toward the flippers is 0.35 G or more; its back
    // wall at sb 2 a unit, eased over 10, the two met sharply (p 12). No deeper: at s 0.078 the dish's sideways pull holds a
    // ball on the top of the middle star (300, 236), which stands on its middle line, for seconds; at 0.08 for 6.9 s. 400 balls
    // dropped over it: none rests, the longest stays 4.3 s (tools diprest6.js, dipdrop.js); the only balance point left is the
    // exact top of a post, which every round post on a sloping table has)
    dip: { s: 0.075, L0: 5, sb: 2, U0: 10, p: 12, k: 8.64, cell: 2.5 },
    dramp: { half: 40, nose: 5, skirtW: 22, land: true, run: 4, pts: [[192, 648, 0], [188.49, 638.42, 3.9], [179.27, 610.13, 13.0], [177.05, 580.28, 28.7], [178.23, 550.31, 37.1], [179.29, 520.33, 40.7], [179.11, 490.33, 42.0], [176.33, 460.48, 42.0], [170.33, 431.1, 42.0], [161.72, 402.37, 42.0], [151.85, 374.04, 42.0], [141.77, 345.78, 42.0], [133.14, 317.06, 42.0], [129.4, 299.46, 42.0], [123.86, 269.97, 40.0], [121.47, 257.2, 39.0], [113.92, 216.9, 0.0]] },
  };
  // THE CAPSULE RE-DIVIDED (trio-div, 2026-12-08: Space Cadet's division, the study's capsule row; today's values above stand
  // as they were, these replace them). THE DOCKING PORT: the docking ramp goes; a kickout hole at its mouth (`at`, `cap` round,
  // a ball slower than `vmax`) takes the ball under the floor to a kicker in the stowage lane (`out`), which fires it up the
  // left orbit at `v` (the orbit's inner wall then the one bolster it was before the ramp, model B's). THE D O C K LANES move
  // to the top right, over the thrusters: four fins `xs`, 38 apart as today's (36 left a ball 0.2 too wide for a lane: it
  // stuck), each from `y0` to `y1` (the first two low, so the ball the docking port fires round the top, coming down as it
  // slows, passes over the first and drops into a lane: with the first at 50 it struck its top and went back, 2 of 20 into
  // a lane, now 13: caps/dockvar.sh), the padding the fourth lane's far side; a rollover in each lane (`rolls`). THE THRUSTERS
  // down under them (`thr`), clear of the window's rim. THE BAY gets three lanes, C O 2, at its top (`co2`: rollovers on its
  // deck, the lanes painted, no fins: a fin on the sloping deck made a ledge a ball sat on and a lane the scrubbers kicked
  // the ball round and round, 88 to 193 of 300 drops still there after 5 s; with none, 1) and a third scrubber (`fan3`), in
  // its top right corner, where the checklist's kick (as it was) carries the ball up past the lanes into it (the rollovers
  // each a ball and more from the scrubbers, 38 or more centre to centre, so a ball can lie on one). The two
  // scrubbers stand where they were (`fans`). Kickbacks behind gates at `kbGateY`. (tools caps/sim5.js, caps/bayvars*.sh)
  CP.trio = { dport: { at: [192, 646], cap: 17, vmax: 700, out: [70, 438], v: 900 },
    dock: { xs: [372, 410, 448, 486], y0: [70, 70, 80, 112], y1: [118, 128, 138, 148], rolls: [[391, 92], [429, 104], [467, 118], [507, 138]] },
    thr: [[446, 172, 18], [504, 196, 18], [474, 228, 18]],
    fans: [[490, 372, 22], [536, 462, 22]], fan3: [538, 322, 18],
    co2: { fins: [], rolls: [[442, 362], [466, 338], [500, 322]], kick: [30, -300] },
    kbGateY: 786 };
  // THE REBUILD (2026-12-09, the owner's approved drawing, iCloud sketches/2026-12-05-finish-six/redesign/capsule: "Yes, rebuild").
  // Every line here is the drawing's own (its tools caps.py, read through the rebuild's rbgeo.py), room-local x, y, z over the floor.
  // MARK 18, the left unit as one moulding: THE BOLSTER (`bolster`, its middle line, `bw` either side) is the stowage guide and the
  // model's bolster as one piece, carried down to 458 and eased over 48 (within 1.5 of the model's line). On its wall side THE RAISED
  // CHANNEL, the left orbit: a ride (`orbit`, [x, y, z], its middle between the padding's face and the bolster's), on the floor at its
  // throat (its mouth across y 468, above the upper flipper's mount; the stowage kicker in it), one eased climb to 40 by y 318, level
  // over the shoulder, one eased fall to the floor at the bolster's end, where it lets the ball out onto the nose toward the D O C K
  // lanes; a ball rolling into its top end from the nose rides it down. On the room's side THE FLOOR LANE, inlaid, its inner edge a
  // low chrome rail (`rail1`, `rail2`, `railW` either side; between them the window's rim). The padding's face (`pad`, the left side
  // from y 322 to the nose; the right its mirror) eased over 36, within 0.9 of the model's. The upper flipper's mount (`mount`) as
  // drawn, its corners rounded 8 (its nose 2.1 behind the old sharp point). MARK 19: the docking port's ride under its glass strip
  // (`transfer`, drawn; the physics still holds the ball KICK_HOLD and fires it from the kicker), the GO lane's edge (`go`, flush,
  // sunk: its sides run straight from the mouth into the bowl, 40 widening to 56). THE CREW COUCH (`couch`): its walls straight
  // slabs `bw` wide, the seat `in0` across at the mouth to `in1` at the deck over `inL`, the mouth's noses `nose` round
  // `half` out, `at` up the path from the mouth (the mouth 60 between the walls: the model's 76 could not pass the smoothness check)
  CP.rb = { bw: 7, kicker: [68, 440], kickV: 900, railW: 2.4, lipW: 7.5,
    couch: { in0: 30, in1: 22, inL: 112, bw: 17, nose: 8.5, half: 38.5, at: 8.5 },
    bolster: [
        [100, 458], [100, 452.97], [100, 447.93], [100, 442.9], [99.99, 437.87], [99.99, 432.83], [99.99, 427.8], [99.98, 422.77], [99.98, 417.73],
        [99.98, 412.7], [99.97, 407.66], [99.96, 402.63], [99.96, 397.6], [99.95, 392.56], [99.94, 387.53], [99.93, 382.5], [99.93, 377.46], [99.92, 372.43],
        [99.91, 367.4], [99.9, 362.36], [99.89, 357.33], [99.88, 352.3], [99.87, 347.26], [99.86, 342.23], [99.85, 337.2], [99.85, 332.16], [99.84, 327.13],
        [99.83, 322.1], [99.83, 317.06], [99.82, 312.03], [99.81, 306.99], [99.81, 301.96], [99.8, 296.93], [99.8, 291.89], [99.79, 286.86], [99.78, 281.83],
        [99.78, 276.79], [99.77, 271.76], [99.76, 266.73], [99.76, 261.69], [99.75, 256.66], [99.74, 251.63], [99.73, 246.59], [99.73, 241.56], [99.72, 236.53],
        [99.72, 231.49], [99.72, 226.46], [99.75, 221.43], [99.84, 216.39], [100.03, 211.36], [100.37, 206.34], [100.88, 201.33], [101.58, 196.35], [102.47, 191.4],
        [103.55, 186.48], [104.82, 181.61], [106.26, 176.78], [107.85, 172.01], [109.55, 167.27], [111.34, 162.57], [113.21, 157.89], [115.15, 153.25], [117.2, 148.65],
        [119.37, 144.11], [121.68, 139.64], [124.11, 135.23], [126.67, 130.9], [129.36, 126.64], [132.16, 122.46], [135.08, 118.37], [138.11, 114.34], [141.24, 110.4],
        [144.47, 106.54], [147.82, 102.78], [151.28, 99.13], [154.87, 95.6], [158.57, 92.19], [162.38, 88.9], [166.3, 85.74], [170.31, 82.7], [174.39, 79.76],
        [178.54, 76.9], [182.74, 74.14], [187.01, 71.46], [191.34, 68.9], [195.74, 66.46], [200.21, 64.14], [204.75, 61.96], [209.34, 59.91], [214, 58]],
    pad: [
        [39.97, 321.79], [40.14, 313.63], [40.37, 305.46], [40.67, 297.3], [41.01, 289.13], [41.41, 280.97], [41.91, 272.82], [42.52, 264.67], [43.28, 256.54],
        [44.19, 248.42], [45.26, 240.32], [46.47, 232.25], [47.82, 224.19], [49.3, 216.16], [50.93, 208.15], [52.7, 200.18], [54.64, 192.24], [56.73, 184.34],
        [58.99, 176.49], [61.39, 168.68], [63.93, 160.92], [66.63, 153.21], [69.5, 145.56], [72.56, 137.99], [75.84, 130.5], [79.35, 123.13], [83.12, 115.88],
        [87.16, 108.78], [91.45, 101.83], [95.99, 95.04], [100.78, 88.42], [105.81, 81.99], [111.07, 75.74], [116.58, 69.7], [122.32, 63.9], [128.3, 58.33],
        [134.52, 53.03], [140.94, 47.99], [147.56, 43.19], [154.34, 38.64], [161.27, 34.32], [168.37, 30.28], [175.66, 26.58], [183.13, 23.28], [190.77, 20.4],
        [198.55, 17.92], [206.44, 15.8], [214.44, 14.13], [222.52, 12.95]],
    orbit: [
        [66.44, 468, 0], [66.44, 458, 0], [66.44, 453, 0], [66.43, 448, 0], [66.43, 443, 0], [66.43, 438, 0],
        [66.43, 432.99, 0], [66.42, 427.99, 0], [66.42, 422.99, 0.04], [66.42, 417.99, 0.26], [66.41, 412.99, 0.83], [66.41, 407.98, 1.81],
        [66.41, 402.98, 3.26], [66.4, 397.98, 5.18], [66.4, 392.98, 7.55], [66.39, 387.98, 10.31], [66.39, 382.97, 13.38], [66.38, 377.97, 16.67],
        [66.38, 372.97, 20.06], [66.37, 367.97, 23.46], [66.37, 362.96, 26.73], [66.36, 357.96, 29.79], [66.35, 352.95, 32.54], [66.35, 347.94, 34.89],
        [66.34, 342.93, 36.8], [66.34, 337.92, 38.23], [66.35, 332.92, 39.2], [66.36, 327.91, 39.75], [66.39, 322.9, 39.97], [66.44, 317.89, 40],
        [66.49, 312.88, 40], [66.56, 307.88, 40], [66.63, 302.87, 40], [66.72, 297.87, 40], [66.82, 292.86, 40], [66.93, 287.86, 40],
        [67.05, 282.85, 40], [67.18, 277.85, 40], [67.34, 272.84, 40], [67.51, 267.84, 40], [67.72, 262.83, 40], [67.95, 257.83, 40],
        [68.21, 252.82, 40], [68.5, 247.82, 40], [68.82, 242.81, 40], [69.17, 237.8, 40], [69.55, 232.78, 40], [69.97, 227.71, 40],
        [70.39, 223.05, 40], [70.95, 217.68, 40], [71.62, 212.07, 40], [72.45, 206.26, 40], [73.44, 200.35, 40], [74.59, 194.43, 40],
        [75.89, 188.53, 40], [77.34, 182.69, 40], [78.93, 176.91, 40], [80.64, 171.22, 40], [82.45, 165.7, 40], [84.31, 160.39, 40],
        [86.21, 155.28, 40], [88.16, 150.25, 40], [90.24, 145.19, 40], [92.47, 140.05, 40], [94.86, 134.87, 40], [97.42, 129.71, 40],
        [100.12, 124.62, 40], [102.98, 119.6, 40], [105.97, 114.67, 40], [109.1, 109.85, 40], [112.34, 105.14, 40], [115.68, 100.56, 40],
        [119.14, 96.07, 40], [122.75, 91.63, 39.97], [126.53, 87.25, 39.65], [130.48, 82.95, 38.77], [134.59, 78.76, 37.2], [138.84, 74.71, 34.88],
        [143.22, 70.8, 31.87], [147.71, 67.05, 28.28], [152.27, 63.48, 24.27], [156.84, 60.11, 20.04], [161.41, 56.92, 15.81], [166, 53.87, 11.8],
        [170.71, 50.89, 8.2], [175.57, 48, 5.17], [180.58, 45.22, 2.84], [185.71, 42.6, 1.26], [190.93, 40.16, 0.37], [196.23, 37.93, 0.04],
        [201.59, 35.89, 0], [204.78, 34.76, 0]],
    transfer: [
        [192, 646], [190.82, 642.14], [189.64, 638.28], [188.46, 634.42], [187.27, 630.56], [186.07, 626.71], [184.86, 622.85], [183.65, 619.01], [182.41, 615.16],
        [181.17, 611.32], [179.91, 607.49], [178.63, 603.66], [177.33, 599.83], [176.02, 596.02], [174.68, 592.21], [173.33, 588.41], [171.94, 584.61], [170.54, 580.83],
        [169.11, 577.06], [167.65, 573.29], [166.16, 569.54], [164.64, 565.8], [163.09, 562.07], [161.51, 558.36], [159.9, 554.65], [158.25, 550.97], [156.57, 547.3],
        [154.85, 543.65], [153.1, 540.01], [151.31, 536.39], [149.48, 532.8], [147.61, 529.22], [145.7, 525.66], [143.76, 522.12], [141.77, 518.61], [139.74, 515.12],
        [137.67, 511.66], [135.55, 508.22], [133.39, 504.81], [131.18, 501.43], [128.92, 498.08], [126.61, 494.77], [124.24, 491.5], [121.82, 488.27], [119.34, 485.09],
        [116.79, 481.96], [114.17, 478.88], [111.49, 475.87], [108.74, 472.91], [105.92, 470.03], [103.03, 467.21], [100.07, 464.46], [97.05, 461.78], [93.98, 459.17],
        [90.85, 456.62], [87.67, 454.13], [84.45, 451.69], [81.2, 449.29], [77.93, 446.93], [74.63, 444.6], [71.32, 442.3], [68, 440]],
    rail1: [
        [147, 458], [147, 453.91], [147, 449.83], [147, 445.74], [147, 441.65], [146.99, 437.56], [146.99, 433.48], [146.99, 429.39], [146.99, 425.3],
        [146.98, 421.21], [146.98, 417.13], [146.98, 413.04], [146.97, 408.95], [146.97, 404.86], [146.96, 400.78], [146.96, 396.69], [146.95, 392.6], [146.94, 388.51],
        [146.94, 384.43], [146.93, 380.34], [146.92, 376.25], [146.92, 372.16], [146.91, 368.08], [146.9, 363.99], [146.89, 359.9], [146.89, 355.81], [146.88, 351.73],
        [146.87, 347.64], [146.86, 343.55], [146.86, 339.46], [146.85, 335.38], [146.84, 331.29]],
    rail2: [
        [158.55, 171.3], [160.26, 167.53], [162.08, 163.82], [164.01, 160.16], [166.07, 156.58], [168.24, 153.06], [170.53, 149.62], [172.92, 146.25], [175.41, 142.94],
        [177.98, 139.7], [180.66, 136.55], [183.44, 133.49], [186.34, 130.55], [189.35, 127.71], [192.48, 125], [195.7, 122.41], [199.01, 119.93], [202.38, 117.54],
        [205.8, 115.21], [209.27, 112.97], [212.79, 110.8], [216.38, 108.74], [220.03, 106.79], [223.74, 104.97], [227.51, 103.26], [231.33, 101.69]],
    mount: [
        [25.81, 475.42], [26.24, 473.46], [27.02, 471.62], [28.2, 470], [29.74, 468.73], [31.56, 467.88], [33.52, 467.5], [35.52, 467.63], [37.43, 468.24],
        [39.15, 469.27], [40.66, 470.57], [42.02, 472.06], [43.28, 473.62], [44.5, 475.2], [45.73, 476.79], [46.96, 478.38], [48.19, 479.96], [49.41, 481.55],
        [50.65, 483.13], [51.87, 484.71], [53.11, 486.3], [54.33, 487.88], [55.56, 489.47], [56.79, 491.05], [58.01, 492.64], [59.21, 494.25], [60.3, 495.93],
        [61.19, 497.73], [61.74, 499.65], [61.85, 501.65], [61.49, 503.62], [60.75, 505.48], [59.76, 507.23], [58.62, 508.87], [57.42, 510.49], [56.23, 512.1],
        [55.03, 513.7], [53.84, 515.32], [52.64, 516.92], [51.44, 518.53], [50.24, 520.14], [49.04, 521.75], [47.84, 523.36], [46.65, 524.97], [45.45, 526.57],
        [44.25, 528.18], [43.05, 529.79], [41.81, 531.36], [40.45, 532.84], [38.92, 534.13], [37.17, 535.11], [35.25, 535.66], [33.25, 535.72], [31.29, 535.28],
        [29.51, 534.36], [28.02, 533.03], [26.89, 531.38], [26.17, 529.51], [25.77, 527.55], [25.62, 525.55], [25.58, 523.54], [25.57, 521.54], [25.57, 519.53],
        [25.57, 517.53], [25.57, 515.52], [25.57, 513.52], [25.57, 511.51], [25.57, 509.5], [25.57, 507.5], [25.57, 505.49], [25.57, 503.49], [25.57, 501.48],
        [25.57, 499.48], [25.57, 497.47], [25.57, 495.47], [25.57, 493.46], [25.57, 491.45], [25.57, 489.45], [25.57, 487.44], [25.57, 485.44], [25.57, 483.43],
        [25.57, 481.43], [25.58, 479.42], [25.63, 477.42]],
    go: [
        [192.46, 436.98], [192.72, 434], [193.25, 431.05], [194.06, 428.17], [195.17, 425.38], [196.57, 422.74], [198.23, 420.25], [200.16, 417.95], [202.31, 415.87],
        [204.68, 414.03], [207.22, 412.45], [209.92, 411.14], [212.74, 410.14], [215.64, 409.42], [218.61, 409.03], [221.61, 408.94], [224.59, 409.18], [227.54, 409.72],
        [230.41, 410.58], [233.17, 411.73], [235.8, 413.17], [238.26, 414.88], [240.52, 416.84], [242.57, 419.02], [244.39, 421.4], [245.98, 423.94], [247.35, 426.6],
        [248.52, 429.36], [249.51, 432.19], [250.35, 435.07], [251.07, 437.97], [251.71, 440.9], [252.29, 443.84], [252.84, 446.79], [253.38, 449.73], [253.91, 452.68],
        [254.43, 455.63], [254.96, 458.58], [255.49, 461.53], [256.02, 464.48], [256.55, 467.43], [257.08, 470.38], [257.61, 473.33], [258.14, 476.28], [258.66, 479.23],
        [259.19, 482.18], [259.72, 485.12], [260.25, 488.07], [260.78, 491.02], [261.31, 493.97], [261.84, 496.92], [262.37, 499.87], [262.9, 502.82], [263.43, 505.77],
        [263.95, 508.72], [264.48, 511.67], [265.01, 514.62], [265.54, 517.57], [266.07, 520.52], [266.6, 523.47], [267.13, 526.41], [267.66, 529.36], [268.19, 532.31],
        [268.72, 535.26], [269.25, 538.21], [269.78, 541.16], [270.31, 544.11], [270.83, 547.06], [271.36, 550.01], [271.89, 552.96], [272.41, 555.91], [272.89, 558.86],
        [273.31, 561.83], [273.56, 564.82], [273.58, 567.81], [273.24, 570.79], [272.49, 573.68], [271.32, 576.44], [269.72, 578.97], [267.75, 581.22], [265.45, 583.13],
        [262.9, 584.7], [260.17, 585.93], [257.32, 586.87], [254.41, 587.58], [251.45, 588.03], [248.46, 588.2], [245.48, 588.01], [242.55, 587.39], [239.75, 586.34],
        [237.14, 584.86], [234.81, 582.98], [232.8, 580.77], [231.12, 578.3], [229.74, 575.63], [228.62, 572.86], [227.66, 570.02], [226.8, 567.15], [225.97, 564.27],
        [225.15, 561.39], [224.33, 558.51], [223.51, 555.62], [222.69, 552.74], [221.88, 549.86], [221.06, 546.98], [220.24, 544.09], [219.42, 541.21], [218.6, 538.33],
        [217.79, 535.45], [216.97, 532.56], [216.15, 529.68], [215.33, 526.8], [214.52, 523.91], [213.7, 521.03], [212.88, 518.15], [212.07, 515.27], [211.25, 512.38],
        [210.43, 509.5], [209.61, 506.62], [208.8, 503.74], [207.98, 500.85], [207.16, 497.97], [206.34, 495.09], [205.53, 492.21], [204.71, 489.32], [203.89, 486.44],
        [203.07, 483.56], [202.25, 480.68], [201.44, 477.79], [200.62, 474.91], [199.81, 472.03], [198.99, 469.15], [198.17, 466.26], [197.35, 463.38], [196.54, 460.5],
        [195.74, 457.61], [194.96, 454.72], [194.23, 451.81], [193.58, 448.88], [193.06, 445.93], [192.67, 442.96], [192.46, 439.98]] };
  // (tools may try other top halves: ASCENT_CP, a JSON object of CP's keys to replace, read only under Node)
  if (typeof process !== 'undefined' && process.env && process.env.ASCENT_CP) Object.assign(CP, JSON.parse(process.env.ASCENT_CP));
  if (CP.trio) { const T = CP.trio; CP.dock = Object.assign({}, CP.dock, T.dock); CP.thr = T.thr; CP.fans = T.fans; }
  // OPTION B (?capb=1; VP24 build-b Stage A: the owner's option B round 3 with his four notes of 2026-12-19, iCloud
  // sketches/2026-12-05-finish-six/capsule-levels). THE HULL: a second floor (fl 1) filling the room's top to the walls. Its
  // inner edge, the cabin's wall round the window, is ONE spline through 8 points (note 3: its smallest radius 68, at 212, 206);
  // two gaps in its rim (round caps r 12) drop a ball 80 into the cabin. Its surface is a smooth height field `z` (note 1): 80
  // over the cabin (60 at its left end, the EVA ramp's top), easing (smootherstep, no crease) to 0, room 7's floor, along the
  // room's top edge, so the join to room 7 has no wall. The physics floor is flat; the drawn ball and parts follow `z`.
  // The window moves down to the drawing's [300, 312, 125]; the orbit is a level ring r 99 in its glass round the Earth.
  const CPB = CAPB ? (() => {
    const cr = (P, st) => { const o = [], Q = [P[0].map((v, j) => 2 * v - P[1][j]), ...P, P[P.length - 1].map((v, j) => 2 * v - P[P.length - 2][j])];
      for (let i = 1; i < Q.length - 2; i++) { const [p0, p1, p2, p3] = [Q[i - 1], Q[i], Q[i + 1], Q[i + 2]], dd = (a, b) => Math.pow(Math.hypot(b[0] - a[0], b[1] - a[1]), 0.5) || 1e-6;
        const t1 = dd(p0, p1), t2 = t1 + dd(p1, p2), t3 = t2 + dd(p2, p3), n = Math.max(2, Math.ceil(Math.hypot(p2[0] - p1[0], p2[1] - p1[1]) / st));
        for (let k = (i === 1 ? 0 : 1); k <= n; k++) { const t = t1 + (t2 - t1) * k / n, L = (a, b, ta, tb) => a.map((v, j) => v * (tb - t) / (tb - ta) + b[j] * (t - ta) / (tb - ta));
          const A1 = L(p0, p1, 0, t1), A2 = L(p1, p2, t1, t2), A3 = L(p2, p3, t2, t3), B1 = L(A1, A2, 0, t2), B2 = L(A2, A3, t1, t3); o.push(L(B1, B2, t1, t2)); } }
      return o; };
    const ctrl = [[174, 336], [180, 262], [214, 205], [300, 178], [386, 205], [420, 262], [432, 370], [448, 488]], edge0 = cr(ctrl, 2);
    // (VP25, note 4: eased over a gaussian of 36, not 23, its wall lead-ins long enough for it, and resampled every 2 EXACTLY
    // (it took the nearest smoothed point, so its steps ran 1 to 3): the sharpest bend 7.4 -> 3.6 degrees a step, the corners'
    // radii about 32)
    // (Stage A2: soft corners) the hull's whole lower outline, wall to wall: down the left wall, the left arm's foot, the inner
    // edge, the right arm's foot, the right wall; resampled every 1 and eased over a gaussian of 23 (its ends held on the
    // walls), so where the arms meet the walls and where their feet meet the inner edge each corner is a fillet, r 20 or more
    const edge = (() => { const raw = [[40, 640], [40, 336]].concat(edge0, [[560, 488], [560, 800]]), R = [raw[0]];
      for (let i = 1; i < raw.length; i++) { const a = raw[i - 1], b = raw[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l); for (let k = 1; k <= n; k++) R.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
      const sg = 36, W = 3 * sg, S = R.map((p, i) => { if (i < W || i > R.length - 1 - W) return p; let x = 0, y = 0, ws = 0; for (let j = -W; j <= W; j++) { const w = Math.exp(-j * j / (2 * sg * sg)); x += R[i + j][0] * w; y += R[i + j][1] * w; ws += w; } return [x / ws, y / ws]; });
      const o = [S[0]]; { let need = 2; for (let i = 1; i < S.length; i++) { let a = S[i - 1]; const b = S[i]; let l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (l >= need) { const t = need / l; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; o.push(a); l -= need; need = 2; } need -= l; } o.push(S[S.length - 1]); }
      let a = 0, b = o.length - 1; while (o[a + 1][0] < 40.3) a++; while (o[b - 1][0] > 559.7) b--; return o.slice(a, b + 1); })();      // (off the walls' own line)
    const poly = [[40, 0], [560, 0]].concat(edge.slice().reverse());
    const sm = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (t * 6 - 15) + 10); };
    const ZH = 80, ZL = 80, YE = 150, crest = () => ZH, z = () => ZH;      // (round 4, the owner's note 12: the deck FLAT at 80 everywhere; the step down to room 7 is the collar, an object)
    // the gaps: round caps r 12, their centres 29 either side of a point along the edge (34 clear between them)
    const sAt = [0]; for (let i = 1; i < edge.length; i++) sAt.push(sAt[i - 1] + Math.hypot(edge[i][0] - edge[i - 1][0], edge[i][1] - edge[i - 1][1]));
    const near = (q) => edge.reduce((b, p, i) => (Math.hypot(p[0] - q[0], p[1] - q[1]) < Math.hypot(edge[b][0] - q[0], edge[b][1] - q[1]) ? i : b), 0);
    const idx = (sv) => { let i = 0; while (i < edge.length - 1 && sAt[i] < sv) i++; return i; };
    const gaps = [[near([196, 230]), 40]].map(([i, h]) => [idx(sAt[i] - h), idx(sAt[i] + h)]);      // (round 4: the right gap closes, the jets moved over it... now on the far left, over the one gap)      // (A4: the left gap 40 either side, 56 clear: on its slant a ball falling straight down needs that)
    const rims = [[0, gaps[0][0]], [gaps[0][1], edge.length - 1]].map(([a, b]) => edge.slice(a, b + 1));
    // (round 4: capR 12 -> 5. At 12 the gap's upper cap stood 9 above the rim it ends, and a ball rolling down the rim to the gap
    // stopped against it, 237, 176: 1 in 300 drops)
    return { ctrl, edge, poly, z, crest, sm, ZH, ZL, YE, gaps, rims, capR: 5,
      // the EVA ramp, two-way (the upper flipper's shot): one curved path, its mouth flush on the floor, its top flush on the
      // hull's left end (60); 60 up in 180 of path, eased at both ends (note 2: the drawing's was 80 up in 144)
      // (VP25, note 4: both rides' heights follow the solid-ramp rule's own rise off the mouth (K.RAMP_CLEAR over K.RAMP_RISE, 0.63)
      // and then ease onto the hull, so the rule's max() no longer folds them at 38: largest bend 29 -> 5 degrees, the rides as before)
      eva: [[90, 474, 0], [86, 444, 19], [79, 410, 43], [74, 374, 66], [72, 340, 80], [72, 312, 80], [72, 294, 80]], evaHalf: 23,      // (r5, note 1: level with the deck where it crosses the deck's edge (y 340), as the life ramp is at its own; it was 9 under it, into the band: 'feels blocked')
           // (round 4: up to the flat deck's 80, its rise easing 0.63 -> 0.1)      // (Stage A3b: at the hull's 60 by its foot, y 336, then flush on it)
      // the life support ride into the airlock: from the couch's mouth (CP.life) up the right, into the airlock's tube (A0 to
      // A1, as drawn) and out onto the hull's right end; the airlock holds it there (`hold` s) and puts it onto the glove
      life: [[410, 600, 0], [418.5, 587.7, 9.7], [427.1, 575.4, 19.5], [435.6, 563, 29.5], [444, 550.7, 39.6], [452.5, 538.3, 49.8], [460.7, 525.8, 60.1], [468.8, 513.2, 69.7], [476.7, 500.4, 75], [484.2, 487.4, 80], [491.3, 474.2, 80], [497.9, 460.8, 80], [503.9, 447.1, 80], [509.3, 433.1, 80], [514.1, 418.9, 80], [518.2, 404.5, 80], [521.8, 390, 80], [525.1, 375.4, 80], [528.1, 360.7, 80], [530.9, 346, 80], [533.6, 331.2, 80], [536.1, 316.5, 80], [538.5, 301.7, 80], [540.4, 286.8, 80], [541.6, 271.9, 80], [541.7, 256.9, 80], [540, 242, 80], [535.7, 227.7, 80], [527.8, 215, 80], [516, 206, 80]],      // (VP25 r8, the owner's note 3: one smooth curve. The old 15 points wobbled (its heading 35, 41, 30, 17, 20, 13, 0, -62: straights and small bends); these lie on one curve that only turns left, its curvature smooth and never zero, easing in from the mouth, gentlest (0.035 a unit) up the right side and tightening into the airlock; the mouth's heading and the end kept, 541.8 the furthest right, 28.5 clear of the deck flipper's pivot, and over the cabin within 6 of the old path, whose outer faces are walls on the floor there)      // (r5, the owner's note 2: on up the right wall as a lane on the deck, its end turned left into the deck's top right, the hold there)      // (round 4: its top into the airlock's housing in the right wall, clear of the glove's tip)
      // (Stage A3) ONE gentle curve (its heading easing from 35 to 6 degrees right of up, never back): up the cabin's right side, at
      // the hull's height (80) by the right arm's foot (y 488), then on along the hull's surface to the airlock (airOut), sunk in it
      airOut: [512, 208], holdS: 1.0, airKick: [-70, 40],      // (r5: the hold an open cup on the deck at the lane's end; its kick drops the ball onto the deck flipper's bat)
           // (round 4: the airlock's door, on its housing's upper left)
      // the glove: a flipper on the hull's right end (the left button), pivot, length, rest and up angles as drawn; a post
      // stops a ball at its tip, and a rail closes the arm below it
      deckF: { p: [512, 284], L: 62, rest: 46, r0: 12, r1: 5.5 },      // (r5, the owner's note 7: THE DECK FLIPPER, the main flippers' piece at 0.74, on the right button, pointing left: a held ball's flip goes straight up into the dish (measured: from 443, 289 at -133, -1777), an early one up and left at the E V A lanes)
           // (round 4: the airlock's housing in the right wall is the glove's stop, its face where the post's was)      // (A5: 70 long; the post 85 out at 18 degrees, past the bat's swing: the ball rests on the bat at 0.88)
      // the gate's lane from the hull's left end up to THE GATE (bars at x 52/70/88, y 36): its rail, side door 42 to 92
      // (round 4 art: the lane stays on the deck up to the collar's face (mouth: the arch at x 70 is y 78), and dives inside
      // the collar, out of sight; its door is in the face, and a shut door turns the ball out along the collar to the right)
      lipLo: 3.5,      // (round 4, the owner's note 6: the canister pocket's lower lip, a thin rail; it was 7.5, the orange piece in the way)
      gate: { x: 70, y0: 200, y1: -63, z0: -45, mouth: -3, bar: 46, out: [94, 62], tan: [0.94, 0.34] },      // (r5, note 5: the lane up the left wall to THE GATE's bars at 46 by the join; open, on into room 7's way-in under its left house; shut, out right into the thrusters)
     
      jets: [[142, 112, 17], [214, 134, 17], [168, 192, 17], [505, 128, 17]],      // (r5: the three spread on the top left, and the owner's fourth (note 10) on the top right, clear of the dish's shot)
           // (round 4: the far left, spaced, under the collar's left end)
      // (round 4: the four radio switches are parked off the table, keeping the drop targets' ids; ONE dish, a standup hung from
      // the antenna's mast on the collar, faces the glove: its second shot; Comms is the dish three times)
      radio: [[-3000, 120], [-3000, 114], [-3000, 152], [-3000, 146]], mast: [452, -16], dish: { at: [430, 98], half: 14, n: [0.075, 0.997] },      // (r5: the dish on the deck flipper's held shot, facing it)
     
      // the landing hatch: room 7's lost ball comes down a tube across the collar and pops up here, among the jets
      land: null, landKick: [40, 150], landHold: 0.6,      // (r5, note 6: no tube, no landing hatch: room 7's drain drops the ball into the E V A lanes)
     
      // THE DOCKING COLLAR: the deck's far edge, one superellipse arch (centre c, half-width a, height b, power p) from the left
      // wall to the right; the loop rides its inner face. The right lane's inner rail. The lap line at the apex.
      collar: null, rLane: null, lifeLip: [240, 300], lLane: [[100, 250], [100, 118]], apex: null,      // (r5, note 8: no collar. lLane the gate lane's inner rail. VP25 r8, the owner's note 2: no rLane, the rail from the deck flipper's pivot up beside the life lane)
      // (VP28, the approved audit: "move them to where the left ramp's ball rolls". No ball off the left ramp ever reached the row under
      // room 7's drain, wherever it stood across the deck. E V A stand up the left lane now, as the hall's 1G 2G 3G stand up the G-lane:
      // each ride up it lights the next, the third fills the tank. The owner, 2026-12-26: E at the top, so they read E V A down)
      lanes: { xs: [70, 70, 70], ys: [166, 214, 262], y: 214, guides: [], g0: 30, g1: 68 },
      // (VP26, the owner's note 1 on the playable r8b: "the ball goes into this hole and mysteriously appears under the left
      // secondary flipper") the docking port's kicker, where its ball comes up: under the upper flipper's tip (the release
      // point it always had, now named so the drawing's kicker cup and the glass strip to it sit where the ball comes out)
      dportOut: [112, 596],
     
      suit: 20 };
  })() : null;
  if (CAPB && CPB.collar) { const C = CPB.collar, A = []; for (let x = C.x0; x <= 560.01; x += 2) { const d = Math.min(1, Math.abs(x - C.c[0]) / C.a); A.push([x, +(C.c[1] - C.b * Math.pow(Math.max(0, 1 - Math.pow(d, C.p)), 1 / C.p)).toFixed(2)]); } CPB.arch = A; }
  if (CAPB) {
    CP.window = [300, 312, 125]; CP.stars = [[256, 218], [300, 204], [344, 218]]; CP.dip = null;      // (r5, note 9: the stars off the turbine, on the window's top arc: the upper flipper's targets)
    // (VP25: the scrubbers in a column down the life ride's right wall, the fourth in the corner over them, a ball's width clear of
    // the right wall all the way down, so the right outlane is fed as before; packed tighter they hid two of the four from every flip)
    CP.fans = [[520, 556, 15], [522, 630, 15], [485, 685, 15]]; CP.trio.fan3 = [-3000, 552, 15]; CP.thr = CPB.jets;      // (round 4, note 7: three scrubbers, the fourth parked off the table. Placed by a search in their box, every gap between them more than a ball (44, 36): of 2000 balls dropped among them none stays 6 s, 3 loop (the first spread, 500,566 / 514,628 / 500,690: 237 and 145); 7.6 hits a ball. Tools: build-b/checks/scrubsearch.js)      // (VP25: fan3 6 lower with the hull's softer corner above it) (the jets' line was commented out by c01bbc3, so they stood at the old trio's place over the D O C K lanes; back 12-20)
    // (VP25: the D O C K lanes one lane's width right of the old capsule's. There the fourth lane was closed by the padding; on the
    // hull it ran on to the wall, 74 wide, its rollover off to one side, and the glove's ball went up it past every rollover: a ball
    // flipped from rest on the glove made no lane at all. Now the wall closes the fourth lane, and the glove's shot goes up it)
    CP.dock = Object.assign({}, CP.dock, { xs: [], rolls: [[-3000, 92], [-3000, 104], [-3000, 118], [-3000, 138]] });      // (round 4: the D O C K lanes go; D O C K is four lamps on the collar's latches, the Orbit exam's steps. Rollovers 41-44 parked)
    // the orbit: the GO lane on the drawing's line into the iris at 205, 429; a level ring r 99, 50 down, round the Earth
    CP.orbit = Object.assign({}, CP.orbit, { a: -17.8, iris: 151, rS: 99, z0: -50, pitch: 16 });
  }
  // the orbit's ride through the window, from CP.orbit (room-local x, y; z over the floor): ORB
  // THE DIP (pass 5): the window's dish (CP.dip) as a depth below the floor, room-local; and where a ball's centre sits over it
  // (the highest a ball R round can sit on the dish: over every floor point within R of its centre), on a grid `cell` apart,
  // and that surface's slope. The physics pulls a free ball on the cabin floor down that slope (stepOnce); the drawing puts
  // the ball at that depth.
  const DIP = CP.dip ? (() => {
    const D = CP.dip, Wc = CP.window, C = D.cell, R = K.R;
    const depth = (x, ly) => { const dx = x - Wc[0]; if (dx <= -Wc[2] || dx >= Wc[2]) return 0; const q = Math.sqrt(Wc[2] * Wc[2] - dx * dx), L = Wc[1] + q - ly, U = ly - (Wc[1] - q);
      if (L <= 0 || U <= 0) return 0;
      const f = D.s * (L < D.L0 ? L * L / (2 * D.L0) : L - D.L0 / 2), b = D.sb * (U < D.U0 ? U * U / (2 * D.U0) : U - D.U0 / 2);
      return Math.pow(Math.pow(f, -D.p) + Math.pow(b, -D.p), -1 / D.p); };
    const x0 = Wc[0] - Wc[2] - R - C, y0 = Wc[1] - Wc[2] - R - C, n = Math.ceil((2 * (Wc[2] + R + C)) / C) + 1;
    const F = new Float32Array(n * n), Z = new Float32Array(n * n);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) F[j * n + i] = depth(x0 + i * C, y0 + j * C);
    const rr = Math.floor(R / C), DI = [], DJ = [], DH = [];
    for (let dj = -rr; dj <= rr; dj++) for (let di = -rr; di <= rr; di++) { const d2 = (di * C) ** 2 + (dj * C) ** 2; if (d2 <= R * R) { DI.push(di); DJ.push(dj); DH.push(Math.sqrt(R * R - d2)); } }
    const nd = DH.length, rim2 = (Wc[2] + R + C) ** 2;
    for (let j = rr; j < n - rr; j++) for (let i = rr; i < n - rr; i++) {
      const cx = x0 + i * C - Wc[0], cy = y0 + j * C - Wc[1]; if (cx * cx + cy * cy > rim2) continue;
      let best = -1e9;
      for (let q = 0; q < nd; q++) { const c = DH[q] - F[(j + DJ[q]) * n + i + DI[q]]; if (c > best) best = c; }
      Z[j * n + i] = best < R ? R - best : 0;
    }
    // the ball's centre's depth at x, ly (bilinear), and its slope (central differences one cell across)
    const ball = (x, ly) => { const fx = (x - x0) / C, fy = (ly - y0) / C; if (fx < 0 || fy < 0 || fx >= n - 1 || fy >= n - 1) return 0;
      const i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j, k = j * n + i;
      return (Z[k] * (1 - u) + Z[k + 1] * u) * (1 - v) + (Z[k + n] * (1 - u) + Z[k + n + 1] * u) * v; };
    const inside = (x, ly) => { const dx = x - Wc[0], dy = ly - Wc[1]; return dx * dx + dy * dy < (Wc[2] + R) * (Wc[2] + R); };
    const grad = (x, ly) => [(ball(x + C, ly) - ball(x - C, ly)) / (2 * C), (ball(x, ly + C) - ball(x, ly - C)) / (2 * C)];
    return { depth, ball, grad, inside, k: D.k, x0, y0, n, C, Z, F };
  })() : null;
  const ORB = (() => { const O = CP.orbit, Wc = CP.window, d = [Math.sin(O.a * Math.PI / 180), -Math.cos(O.a * Math.PI / 180)], M = O.mouth, D2R = Math.PI / 180;
    // the iris: where the lane, straight on from the mouth, is `iris` from the window's centre
    const ox = M[0] - Wc[0], oy = M[1] - Wc[1], b = ox * d[0] + oy * d[1], sI = -b - Math.sqrt(b * b - (ox * ox + oy * oy - O.iris * O.iris));
    const I = [M[0] + d[0] * sI, M[1] + d[1] * sI], aI = Math.atan2(I[1] - Wc[1], I[0] - Wc[0]) / D2R;
    const pol = (r, a, z) => [Wc[0] + Math.cos(a * D2R) * r, Wc[1] + Math.sin(a * D2R) * r, z];
    // the shelf: from a0 (22 past the iris, the way the port turns) round to aOut a turn and more on, the angle falling
    const a0 = aI - 22, span = a0 - (O.aOut - 360), shelfAt = (ph) => pol(O.rS, a0 - ph, O.z0 - O.pitch * ph / 360);
    return { d, M, sI, I, aI, a0, span, turns: (aI - O.aOut + 360) / 360, pol, shelfAt, zEnd: O.z0 - O.pitch * span / 360, out: pol(O.rOut, O.aOut, 0) }; })();
  // (tools may try other layouts: ASCENT_EP, ASCENT_TP, ASCENT_HP, ASCENT_GP, JSON objects of keys to replace, read only under Node)
  if (typeof process !== 'undefined' && process.env && process.env.ASCENT_GP) Object.assign(GP, JSON.parse(process.env.ASCENT_GP));
  if (typeof process !== 'undefined' && process.env && process.env.ASCENT_EP) Object.assign(EP, JSON.parse(process.env.ASCENT_EP));
  if (typeof process !== 'undefined' && process.env && process.env.ASCENT_TP) Object.assign(TP, JSON.parse(process.env.ASCENT_TP));
  // (rebuild-pool, mark 8) THE ROPE's last run, in the tank, is the tank's: whatever the gym's rope does in the gym (its points
  // at the gym's own y 0 and below the gym's top), it then drops inside the cabinet to under the tank's floor and runs on under it
  // to the brass hatch (TP.ropeIn, the tank's y; the gym's y is 1000 less). It no longer climbs over the left outlane.
  if (TP.ropeIn && GP.ropeW) { const gym = GP.ropeW.filter((p) => p[1] >= 0), e = gym[gym.length - 1];
    GP.ropeW = gym.concat([[e[0], e[1] - 2, TP.ropeIn[0][2]]], TP.ropeIn.map(([x, ly, z]) => [x, ly - 1000, z])); }
  if (typeof process !== 'undefined' && process.env && process.env.ASCENT_HP) Object.assign(HP, JSON.parse(process.env.ASCENT_HP));
  if (typeof process !== 'undefined' && process.env && process.env.ASCENT_K) Object.assign(K, JSON.parse(process.env.ASCENT_K));
  if (typeof location !== 'undefined' && location.search && /[?&]trapdoor=0(&|$)/.test(location.search)) K.TRAPDOOR = false;      // (the trapdoors off: K.TRAPDOOR)
  // THE GYM REBUILT (pass 3.1): the division's parts where the drawing put them. The ramp, the ladder, the rope and the track
  // are the drawing's rails; the rope runs from the cup up the wall to the hatch, then on as before into the tank (its last
  // stretch, from (70, -22) on, unchanged: the tank's own). The vault bank's back is the drawing's cushion; the T O P lanes 24
  // further down the deck; the third medicine ball, the cup, the deck's hole, the locker, the rack and the vault where it put them
  if (GP.div && GP.v31) {
    const V = GP.v31, pts2 = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; };
    // THE VAULT BANK'S TIP DRAWN IN 18 (K.VAULT_TRIM), ITS TARGETS 9 UP ITS FACE (K.VAULT_TSLIDE). As drawn its round tip stood
    // 21.8 from the kerb: narrower than the ball, at the foot of a V (the bank's face falls to its tip, the kerb's to it), so a
    // ball that rolled down the bank sat or wedged there until the game's nudge (213 of 225 balls dropped above it; the robots,
    // 35 nudges a game). The cushion is drawn in along its own face toward its other end, which stays where drawn (a shot up
    // beside the canister grazes it), and its three targets and their lamps move 9 up the face to stay on it. The gap is then
    // 38.1 between the outlines, 36.0 for the ball after the walls' rounding. (Drawn in 13 the ball still wedged: 216 of 228)
    if (!V.vaultTrim) { const d = V.vault.dir, P = pts2(V.lines.vault.pts), s0 = Math.min(...P.map(([x, y]) => x * d[0] + y * d[1])), tr = GP.vaultTrim != null ? GP.vaultTrim : K.VAULT_TRIM, f = 1 - tr / 105, ts = tr ? K.VAULT_TSLIDE : 0;      // (GP.vaultTrim: tools, e.g. 0, as drawn)
      V.vaultTrim = tr || -1; V.lines.vault.pts = [].concat(...P.map(([x, y]) => { const sv = x * d[0] + y * d[1] - s0; return [x - (1 - f) * sv * d[0], y - (1 - f) * sv * d[1]]; }));
      V.vault.c = V.vault.c.map(([x, y]) => [x - d[0] * ts, y - d[1] * ts]); }
    GP.ramp = V.ramp; GP.ladder = V.ladder; GP.chute = V.track.map(([x, y]) => [x, y, 0]); GP.trackMouth = 30; GP.chuteW = 24;
    V.top.tilt = (GP.topTilt != null ? GP.topTilt : K.TOP_TILT) * Math.PI / 180; V.top.tiltK = GP.topTiltK || K.TOP_TILT_K; if (GP.topLift) V.top.lift = GP.topLift;
    GP.deckLanes = V.top; GP.medballs = V.medballs; GP.kicker = V.cup; GP.locker = V.locker; GP.lockerOut = V.deckHole; GP.gap = V.gap;
    GP.ropeW = V.rope.concat(GP.ropeW.slice(GP.ropeW.findIndex((p) => p[1] <= -22)));
    // THE VAULTING BOX'S NEAR END DRAWN IN 33 (K.BOX_CUT; VP26, the audit's first step): the box stood right across the weight rack
    // from the left flipper, and the climbing ramp hides the rack from the right, so "a plate off the rack" was a 6 ms shot (the
    // vault had 112). Its tip stays; its three pads close up on what is left, 11 in from the near end (K.BOX_PADL). The rack then
    // has 54 ms (54 with its last plate down too), the vault 90. Turning or moving the rack instead opened it as wide, but every
    // place in front of the box or level with it made a step a ball rolling down the rack's back stopped at (40 to 60 of 400
    // dropped there); as it is, none.
    if (!V.boxCut) { const L = V.boxCut = GP.boxCut != null ? GP.boxCut : K.BOX_CUT, d = V.vault.dir, P = pts2(V.lines.vault.pts), sOf = ([x, y]) => x * d[0] + y * d[1], S = P.map(sOf), s0 = Math.min(...S), s1 = Math.max(...S), f = L / (s1 - s0);
      if (L) { V.lines.vault.pts = [].concat(...P.map((q) => { const e = (s1 - sOf(q)) * f; return [q[0] + e * d[0], q[1] + e * d[1]]; }));
        const m = V.vault.c[1], sm = sOf(m), pl = GP.padL != null ? GP.padL : K.BOX_PADL, sp = (s1 - s0 - L - pl - 6) / 3, c = (s0 + L + pl + s1 - 6) / 2 - sm;
        V.vault.c = [-1, 0, 1].map((k) => [m[0] + (c + k * sp) * d[0], m[1] + (c + k * sp) * d[1]]); V.vault.half = sp / 2 - 1; } }
    GP.rack = { c: V.rack.c, dir: V.rack.dir, half: 14 };
    if (GP.footLift == null) GP.footLift = 6;
    // (the cushion's front IS the targets' line in the drawing: its wall stands 4 behind it, so a target is struck before it)
    { const vb = pts2(V.lines.vault.pts).map(([x, y]) => [x + 0.5524 * 4, y - 0.8336 * 4]); GP.vaultRow = { c: V.vault.c, dir: V.vault.dir, half: V.vault.half || 12, back: vb.concat([vb[0]]), backRad: 0.5 }; }
  }
  const ROCKET_DRAIN = 990;      // in a rocket room a ball this far down the room (in its drain, past the funnel) is lost
  const roomOf = (y) => (y >= 2000 ? 0 : y >= 1000 ? 1 : y >= 0 ? 2 : y >= -1000 ? 3 : y >= -2000 ? 4 : y >= -3000 || !STATION ? 5 : 6);
  const P = (r, x, ly) => [x, ROOMS[r].y0 + ly];

  // FLOORS (2026-12-01, the owner: a table is a building, with levels): the ball is on floor 0 (the playfield) or 1 (a
  // raised deck, the tank's gantry so far). A wall, a post or a sensor can stand on one floor only (fl 0 or 1); -1, the
  // default, stands on both, so every room built before floors plays exactly as it did. Ramps, holes and the tank's
  // tubes carry the ball between floors.
  const SEG = [];      // [ax, ay, bx, by, kind, id, rad, fl]
  const CIRC = [];     // [x, y, r, kind, id, fl]
  const W_ = 0, SLING = 1, STAND = 2, DROP = 3, ONEWAY = 4, GATE = 5, DOOR = 6;
  const POST = 0, BUMPER = 1, POSTUP = 2;      // POSTUP: a rocket room's centre post, there only while it is up
  const GAUGEC = 4;                            // (2026-12-02) the engines' gauges: a drum, its id the gauge's standup (a target face down)
  const SLINGPOST = 5;                         // (the finishing kit, 2026-12-08) a sling's round corner, its id the sling's: SOFT SLINGS
  const TURBINE = 3;                           // the engines' turbopumps: a hit spins them, but they do not kick (a bumper's kick
                                               // that low threw a third of the engines' lost balls into the drain or an outlane)
  const DRAW = { walls: [], posts: [] };      // what the renderers draw: walls with their room
  function wall(poly, o) {
    const op = o || {};
    for (let i = 1; i < poly.length; i++) SEG.push([poly[i - 1][0], poly[i - 1][1], poly[i][0], poly[i][1], W_, op.id == null ? -1 : op.id, op.rad || 0, op.fl == null ? -1 : op.fl]);
    if (op.draw !== false) DRAW.walls.push({ pts: poly, w: op.w || 5, kind: op.kind || 'guide', room: roomOf(poly[0][1] - 1), fl: op.fl == null ? -1 : op.fl });
  }
  function post(x, y, r, draw, fl) { CIRC.push([x, y, r, POST, -1, fl == null ? -1 : fl]); if (draw !== false) DRAW.posts.push([x, y, r, fl == null ? -1 : fl]); }

  // ---------- every room's foot: inlanes, slingshots, flippers, the centre drain ----------
  // climb's shelf, moved up 140 and with the outlanes closed: the side walls
  // slope into the inlanes, so the one way down is between the flippers.
  // The gym's foot is a pinball table's foot (climb's shelf, 140 higher): the
  // side wall runs straight down, an outlane opens outside each inlane guide,
  // a star post caps the guide, and a kickback at the outlane's foot (always
  // ready) throws the ball back up, so the outlanes are lanes, never drains.
  // The pool and the hall keep the closed foot for now (milestone 2's look pass, gym first).
  // The pool keeps its closed foot: its bubble columns stand where outlanes and deflectors would go, and a
  // kickback there would throw the ball into the right column, a free way up to the neck.
  // The rocket's rooms keep the closed foot too (the grey box, 2026-11-29): in flight the centre drain loses the ball.
  // The engines took the gym's foot with R3 (2026-11-29): outlanes, and kickbacks there that are earned, not always ready.
  // (the fuel tanks took the pinball foot as a building, 2026-12-02; the capsule too; pool-div: the tank's bubble columns are
  // gone, so it takes the pinball foot, its kickbacks behind gates: TKICK)
  const PIN_FOOT = [true, true, true, true, true, true];
  const FLIPPERS = [], SLINGS = [], GUIDES = [], FOOTS = [], INLANES = [], OUTLANES = [], KICKS = [], DEFLECT = [];
  // THE FLIPPER HOUSE (2026-12-04; the owner's approved model, house B, the design pass of 2026-12-03): in these rooms
  // everything under the line from the side wall along the outlane's floor, up the post between the outlane and the
  // inlane, over its tip under the star post, down the owner's curve into the inlane guide, round the flipper and down
  // the funnel is one solid body each side. The post is no longer a thin guide: its outlane side is the body's face, and
  // its inlane side sweeps down into the inlane guide in one curve (the owner's mark on the model). These walls ARE the
  // body's faces, 0.5 in front of them, so a ball never sinks into it: render3d builds the body from these very walls
  // (HOUSE). Measured: the narrowest gap a ball passes, the curve to the sling's corner, 39.5 -> 34.3 (the ball 30 and
  // the sling's rubber 2: 2.3 to spare); the outlane 48 -> 45 wide. The other rooms keep the thin guide for now.
  const HOUSE_ROOMS = typeof process !== 'undefined' && process.env && process.env.ASCENT_HOUSE ? JSON.parse(process.env.ASCENT_HOUSE) : [0, 1, 2, 3, 4, 5];      // (gym-1 model, 2026-12-07: the gym gets the house too; gym-div: ASCENT_HOUSE='[4,5]' in node, the tools' copy without it; engines-1 model, 2026-12-07: the engines get the house too; the pool's rebuild, 2026-12-09: the pool too, as its approved drawing has it; the hall's flipper house, 2026-12-09, the owner's note 4: the hall too, the last room on the thin guides)
  if (STATION) { PIN_FOOT.push(true); if (HOUSE_ROOMS.includes(5)) HOUSE_ROOMS.push(6); }      // (the station: the capsule's flipper house, as built)
  // THE PADDED INLANE (2026-12-05, the capsule): in the fuel tanks the owner's smooth curve keeps a falling ball's speed, so a
  // flipper held up to catch an inlane ball almost never does (3 of 150; the old sharp corner threw the speed away and 96
  // were caught). The capsule's house has the curve too, and its inlane face is padded, as the couch is: a ball rolling along
  // it drags at PAD_ROLL, not ROLL, so it comes off the curve slower (median 193 at the flipper, 338 bare, 186 with the old
  // corner) and a held flipper catches it: 102 of 150 (99 with the old corner, 8 bare). The curve's shape is untouched; a
  // flipper at rest still reaches all it did (135 of 150, the other 15 dropped into the outlane, as before).
  // (gym-1 model, 2026-12-07: the gym's house padded too, and its pad drags harder (K.PAD_GYM). Bare, the house's curve sends
  // the ball to a held flipper at 435: of 150 let go gently down each inlane it catches 4 and 13 (today's sharp corner 116 and
  // 112). Padded as the capsule is, 149 and 146 of those gentle balls, but a ball at the game's own speed (let go at y 650 at
  // 300-600) 0 and 53 (today 150 and 87), and the robots lost balls 3.6 times as fast. At PAD_GYM 140 and 132. tools
  // inlane-gym.js in the gym-1 model.)
  // (the hall's flipper house, 2026-12-09: the hall's padded too, K.PAD_HALL: with its cradle stop (HP.cradleStop) the feed ends
  // 7.3 above the resting flipper's top, and bare a fast inlane ball left it and flew past the flipper untouched)
  const HOUSE_PAD = [0, 2, 5], PAD = -7;      // (PAD: the id a padded face's walls carry)
  const FUNNEL_SEG = [];      // (the funnels' walls, by their place in SEG: collide holds the ball out of them after the flippers)
  // THE FEED IS ONE CURVE (2026-12-08, house-drain). The house's feed (the guide's last stretch, bent down onto the resting
  // flipper) is drawn as one smooth curve but built of 24 short walls (2.3 long), and a fast ball sinks up to a unit or so into
  // a wall in one step, so it overlaps three or four of them at once. collide met them in their order, and the first it met
  // was most often one it touched only at its far END: a corner that is not on the curve, whose push points 10-15 degrees (up
  // to 70) off the curve's own face. A ball coming down fast into the cradle's corner of a raised, held flipper was thrown back
  // along it and over its tip (one at 650 from the upper right: off at (255, -108), not (134, -225) off the face). The finer
  // the feed is cut, the worse (a grid of such balls onto a held flipper: 44% lost at 24 walls, 49% at 96): the mark of an
  // artefact. Now each feed is met once a step, at its wall nearest the ball: 24% at any cut (thin guides 28%), both flippers
  // alike (they were 44 and 35, by the walls' order). Robots, balls lost from above a room minute: gym-1's gym 0.76 -> 0.33
  // (thin guides 0.25); rooms 4 and 5 0.16 -> 0.13 and 0.06 -> 0.08, both inside their noise copies' spread.
  // The walls, the look and the inlanes' rolls are untouched; K.FEED_CURVE false is the old contact to the bit. The owner's
  // curve above the feed keeps its own false corners (they slow a ball rolling down the inlane: the capsule's pad was tuned
  // with them in). tools: house-drain/ (feednormal.js, tipthrow.js, replay2.js, drain-why-r.js)
  const FEEDS = [];           // (each house's feed: its first wall's place in SEG, and how many)
  const HOUSE_POST = 85, HOUSE_TIP = [88, 770, 3];      // the post's outlane side; its round tip (centre, radius), under the star post
  // (the pool's rebuild, 2026-12-09: its house's outer face is the drawing's, x 79.5 (pool.json "mark 8: the left house"), so its
  // post's outlane side stands at 79 and the outlane is the drawing's 55.3; the top closes across to the kit's round tip, under the
  // lifted plastic; the inlane side, the owner's curve, is the kit's)
  const housePost = (r) => (r === 1 && TP.poolEdge ? 79 : HOUSE_POST);
  const HOUSE = [];
  // the house's inlane side, left side, room-local: over the post's tip, then the owner's curve, a cubic leaving the tip
  // straight down and meeting the inlane guide's line at x 146 along it (tangent at both ends), then the feed (below)
  function houseGuideL(r) {
    const gy = (x) => 826 + (x - 88) * 47 / 105, gl = Math.hypot(105, 47), G = [105 / gl, 47 / gl], E = [146, gy(146)], x1 = 2 * HOUSE_TIP[0] - HOUSE_POST;
    const C = [[x1, HOUSE_TIP[1]], [x1, 810], [E[0] - G[0] * 30, E[1] - G[1] * 30], E];
    const bz = (t) => { const u = 1 - t; return [0, 1].map((k) => u * u * u * C[0][k] + 3 * u * u * t * C[1][k] + 3 * u * t * t * C[2][k] + t * t * t * C[3][k]); };
    const tip = Array.from({ length: 13 }, (_, j) => { const a = Math.PI * (1 + j / 12); return [HOUSE_TIP[0] + Math.cos(a) * HOUSE_TIP[2], HOUSE_TIP[1] + Math.sin(a) * HOUSE_TIP[2]]; });
    return tip.concat(Array.from({ length: 32 }, (_, j) => bz((j + 1) / 32)), houseFeedL(E, G, r));
  }
  // THE FEED (2026-12-04): the guide's last stretch, from x 146 to its end, bends down onto the flipper's resting top
  // surface. It ran straight on at the guide's slope (24 degrees) to (193, 873). The owner's smooth curve keeps about 94% of
  // a falling ball's speed (the old sharp corner threw away about 41%), and at that speed the ball flew off the guide's end
  // and over the resting flipper, 9 to 16 clear of it: of 150 balls down each inlane, 73 reached the flipper and 71 drained
  // untouched. Now a cubic leaves x 146 along the guide's line and ends tangent to the flipper's top surface at rest (40
  // degrees), on that surface's line, where it meets the circle the house wraps round the pivot (r1 + 3.5, render3d): the
  // ball leaves the guide along the flipper and rolls onto it, as on a real table: 140 of 150 reach the flipper, 4 drain.
  // It turns 16 degrees over 56 units, its tightest radius 138: no corner. The end moves from (193, 873) to (193.6, 880.6).
  // The owner's curve is untouched. Two things it does not do: a ball this fast still rolls up and over a RAISED flipper
  // (3 of 150 caught; it was 2), and the cradle of a raised flipper moves 5.7 left, to (199.9, 866.3), which narrowed the
  // boil-off vent's window from there (8 ms to 4): the vent and two bolts were re-aimed for it (FP.vent), and holdBall and the
  // page's cradle now hold the ball there (heldAt; they put it at 205.6, 864.9 and it rolled in).
  const HOUSE_FL = [192, 900, 261.6, 947, 16, 7];      // the left flipper, room-local (FLIPPERS, below): pivot, tip, radii
  // (each house room's cradle stop, or null: the pool's TP.cradleStop, the hall's HP.cradleStop; their feed's end lifted that far)
  const cradleStop = (r) => (r === 1 ? TP.cradleStop : r === 2 ? HP.cradleStop : null) || null;
  function houseFeedL(E, G, r) {
    const [px, py, tx, ty, r1, r2] = HOUSE_FL, a = Math.atan2(ty - py, tx - px), n = [Math.sin(a), -Math.cos(a)];
    // the flipper's top surface at rest, from over its pivot to over its tip, and its direction T
    const A0 = [px + n[0] * r1, py + n[1] * r1], A1 = [tx + n[0] * r2, ty + n[1] * r2], l = Math.hypot(A1[0] - A0[0], A1[1] - A0[1]), T = [(A1[0] - A0[0]) / l, (A1[1] - A0[1]) / l];
    // run back up that line to the house's circle round the pivot: |A0 - s T - pivot| = r1 + 3.5
    const f = [A0[0] - px, A0[1] - py], b = f[0] * T[0] + f[1] * T[1], s = b + Math.sqrt(b * b - f[0] * f[0] - f[1] * f[1] + (r1 + 3.5) ** 2);
    let P = [A0[0] - T[0] * s, A0[1] - T[1] * s];
    // (2026-12-09, the climb's play pass: THE POOL's cradle stop. The feed's end is where a ball on the raised flipper comes to
    // rest against the house; ending it on the pivot's circle moved the pool's rest 5.7 nearer the pivot, (205.6, 864.9) to
    // (199.9, 866.3), and the suit bank's middle target, set from the old rest, went from 12 ms off the left flipper to 4.
    // TP.cradleStop lifts the pool's feed end that far (room-local, left side), its last stretch with it, to the thin guide's old
    // end (193, 873): the rest is back where the bank was set. The drawn house follows its walls, as everywhere)
    // (the hall's flipper house, 2026-12-09: the hall's the same, HP.cradleStop: cradleStop(r))
    const cs = cradleStop(r); if (cs) P = [P[0] + cs[0], P[1] + cs[1]];
    const k = Math.hypot(P[0] - E[0], P[1] - E[1]) / 3;
    const C = [E, [E[0] + G[0] * k, E[1] + G[1] * k], [P[0] - T[0] * k, P[1] - T[1] * k], P];
    const bz = (t) => { const u = 1 - t; return [0, 1].map((m) => u * u * u * C[0][m] + 3 * u * u * t * C[1][m] + 3 * u * t * t * C[2][m] + t * t * t * C[3][m]); };
    return Array.from({ length: 24 }, (_, j) => bz((j + 1) / 24));
  }
  for (let r = 0; r < ROOMS.length; r++) {
    const R0 = ROOMS[r], y0 = R0.y0, xl = R0.xl, xr = R0.xr;
    const L = (x, ly) => [x, y0 + ly], M = (x, ly) => [600 - x, y0 + ly];
    const house = PIN_FOOT[r] && HOUSE_ROOMS.includes(r);
    for (const S of [L, M]) {
      const side = S === L ? 0 : 1;
      const xs = side === 0 ? xl : xr;
      const xw = side === 0 ? xs : 600 - xs;          // the room's wall, in the left side's terms
      INLANES.push({ room: r, side, x: S(114, 800)[0], y: S(114, 800)[1] });
      let out = null;
      if (PIN_FOOT[r]) {
        // the side wall to the outlane's floor; the floor and the guide's own back close the outlane (in a house, the post's
        // outlane side, up to its tip)
        wall([S(xw, 0), S(xw, 948)], { kind: 'side', w: 7 });
        out = house ? [S(xw, 948), S(housePost(r), 948), S(housePost(r), HOUSE_TIP[1])].concat(housePost(r) < HOUSE_POST ? [S(HOUSE_POST, HOUSE_TIP[1])] : []) : [S(xw, 948), S(88, 948), S(88, 826)];
        wall(out, { kind: 'outlane', w: 5 });
        post(S(88, 766)[0], S(88, 766)[1], 5);            // the star post at the top of the inlane guide
        OUTLANES.push({ room: r, side, x: S((xw + 88) / 2, 800)[0], y: S(64, 800)[1] });
        // (2026-12-09: the pool's kicker is its drawn chrome plate, across the outlane's middle at x 52 (render3d's kickers); it
        // fired at the wall's 20 out, x 42, where the ball came off the deflector flat and struck the star post: 61 of 120 balls
        // came back on the right, 0 on the left with the hatch lid. From the plate's middle, 120 of 120 each side)
        KICKS.push({ room: r, side, x: S(r === 1 && TP.poolEdge ? 52 : xw + 20, 0)[0], y: y0 + 906, x0: Math.min(S(xw, 0)[0], S(88, 0)[0]), x1: Math.max(S(xw, 0)[0], S(88, 0)[0]) });
        // over each outlane, a rubber deflector on the wall: a kicked ball strikes its underside and
        // is thrown across into the room (straight up, it would only fall back into the same outlane);
        // its top slopes down and in, so a ball from above rolls off its tip
        const D = [S(xw, 690), S(xw + 30, 718), S(xw, 746)];
        wall([D[0], D[1], D[2]], { kind: 'rubber', rad: 2, w: 5 }); DEFLECT.push({ room: r, side, pts: D });
      } else {
        // the side wall, all the way up (a room above has its own), then the slope into the inlane
        wall([S(xw, 0), S(xw, 700), S(88, 766)], { kind: 'side', w: 7 });
      }
      const guide = house ? houseGuideL(r).map(([x, ly]) => S(x, ly)) : [S(88, 766), S(88, 826), S(193, 873)];
      wall(guide, { kind: 'guide', id: house && HOUSE_PAD.includes(r) ? PAD : -1 }); GUIDES.push(guide);
      if (house && r === 2 && HP.padBare) for (let k = SEG.length - HP.padBare; k < SEG.length; k++) SEG[k][5] = -1;
      if (house) FEEDS.push([SEG.length - 24, 24]);      // (the guide ends in the feed's 24 walls: houseFeedL)
      const sl = [S(140, 738), S(140, 806), S(184, 826)];
      const [a, b, c] = sl;
      // THE SLINGS (soft since the finishing kit, 2026-12-08: K.SLING_RC, K.SLING_APEX). The same triangle as ever, the face a-c
      // and the two sides, but each corner is a round post (CIRC, SLINGPOST), its rubber at the flipper tip's radius (7), and the
      // rubber a belt round the three: each wall the outer tangent from one post to the next. Below, b and c inscribed (the
      // lines unmoved), the apex a nearly at its old point (4 proud of the lines there, tapering to 0 at the next posts).
      // Only the face's straight kicks, and only within 0.12 to 0.88 of the way from a to c, where it always kicked (kt: that
      // stretch in the straight's own terms); the posts only bounce, as the face's ends did. The drawn sling is this
      // outline (render3d: slingLoop).
      const rc = K.SLING_RC || 0, nS = side === 0 ? [0.894, -0.447] : [-0.894, -0.447], si = SLINGS.length, V3 = [a, b, c];
      // each corner's post: a centre and an outer (rubber) radius. Inscribed: rc off both its lines, rubber rc + 2 (the old wall's
      // rubber was 2: rc 0 is the old point to the bit). The apex a may instead sit K.SLING_APEX = [s, rho]: its centre s down the
      // corner's bisector from the vertex, its rubber rho round (BELOW: why)
      let A2 = 0; for (let i = 0; i < 3; i++) { const p = V3[i], q = V3[(i + 1) % 3]; A2 += p[0] * q[1] - q[0] * p[1]; }
      const sg = A2 > 0 ? 1 : -1;
      const slPost = (i) => { const V = V3[i], P = V3[(i + 2) % 3], N = V3[(i + 1) % 3], l1 = Math.hypot(P[0] - V[0], P[1] - V[1]), l2 = Math.hypot(N[0] - V[0], N[1] - V[1]), u1 = [(P[0] - V[0]) / l1, (P[1] - V[1]) / l1], u2 = [(N[0] - V[0]) / l2, (N[1] - V[1]) / l2];
        const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2, bl = Math.hypot(u1[0] + u2[0], u1[1] + u2[1]), bi = [(u1[0] + u2[0]) / bl, (u1[1] + u2[1]) / bl];
        const ap = i === 0 && K.SLING_APEX, s = ap ? (ap[0] == null ? (ap[1] - 2) / Math.sin(half) : ap[0]) : rc / Math.sin(half), rho = ap ? ap[1] : rc + 2;
        return { c: [V[0] + bi[0] * s, V[1] + bi[1] * s], rho }; };
      const PO = [slPost(0), slPost(1), slPost(2)];
      // the belt: each wall the rubber's outer tangent from one post to the next, 2 inside it (the walls' own rubber, 2)
      const NE = [0, 1, 2].map((i) => { const P = PO[i], Q = PO[(i + 1) % 3], dx = Q.c[0] - P.c[0], dy = Q.c[1] - P.c[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L], pp = [sg * u[1], -sg * u[0]], be = (P.rho - Q.rho) / L, al = Math.sqrt(Math.max(0, 1 - be * be));
        return [al * pp[0] + be * u[0], al * pp[1] + be * u[1]]; });
      const wallOf = (i) => { const P = PO[i], Q = PO[(i + 1) % 3], n = NE[i]; return [P.c[0] + n[0] * (P.rho - 2), P.c[1] + n[1] * (P.rho - 2), Q.c[0] + n[0] * (Q.rho - 2), Q.c[1] + n[1] * (Q.rho - 2)]; };
      const WF = wallOf(2), FL = Math.hypot(c[0] - a[0], c[1] - a[1]), spOf = (x, y) => ((x - a[0]) * (c[0] - a[0]) + (y - a[1]) * (c[1] - a[1])) / FL;
      const s0 = spOf(WF[2], WF[3]), s1 = spOf(WF[0], WF[1]);      // (the face wall runs from c's post to a's: s0 at a's end)
      SEG.push([WF[2], WF[3], WF[0], WF[1], SLING, si, 2]);
      { const w0 = wallOf(0), w1 = wallOf(1); SEG.push([w0[0], w0[1], w0[2], w0[3], W_, -1, 2]); SEG.push([w1[0], w1[1], w1[2], w1[3], W_, -1, 2]); }
      if (rc > 0 || K.SLING_APEX) PO.forEach((Q) => CIRC.push([Q.c[0], Q.c[1], Q.rho, SLINGPOST, si, -1]));
      SLINGS.push({ pts: sl, room: r, side, n: nS, rc, posts: PO.map((Q) => Q.c), rho: PO.map((Q) => Q.rho), belt: NE, kt: [(0.12 * FL - s0) / (s1 - s0), (0.88 * FL - s0) / (s1 - s0)], kick: [0.12 * FL, 0.88 * FL] });
      // under the flipper: a funnel to the centre drain
      const funnel = [S(190, 918), S(262, 990)];
      FUNNEL_SEG.push(SEG.length); wall(funnel, { kind: 'funnel' });
      if (house) HOUSE.push({ room: r, side, xw, out, guide, funnel });
    }
    // six units wider apart than climb's: the centre drain is a real threat (tuned with the bots)
    FLIPPERS.push([192, y0 + 900, 261.6, y0 + 947, 16, 7, 'L', r], [408, y0 + 900, 338.4, y0 + 947, 16, 7, 'R', r]);
    // the drain chute through the floor slab: into the room below's top, or (the gym) out of the machine's foot. In the
    // rocket nothing falls to a lower room: past its flippers a ball is lost (the drain line, ROCKET_DRAIN), so its
    // chutes have no walls to poke through the ceiling of the room below.
    if (R0.stage === 0) {
      wall([L(262, 990), L(262, 1022)], { kind: 'chute' }); wall([L(338, 990), L(338, 1022)], { kind: 'chute' });
      // a flap across the chute: a falling ball pushes through it, a ball shot up from the room below bounces off
      SEG.push([262, y0 + 1012, 338, y0 + 1012, ONEWAY, -1, 3]);
    }
    FOOTS.push({ room: r, y: y0 + 1000 });
    // the ceiling: the slab under the room above, open where the chute comes through; the hall's roof and the rocket's are whole
    // (junction-organic: the gym's ceiling is the border's objects' fronts, GP.border; no bar is drawn over it)
    if (r === 0 && GP.div && GP.border) { wall(GP.border.L.map(([x, ly]) => L(x, ly)), { draw: false, rad: 1 }); wall(GP.border.R.map(([x, ly]) => L(x, ly)).concat([L(xr, 12)]), { draw: false, rad: 1 }); }
    else if (r < 2) { wall([L(xl, 12), L(262, 12)], { kind: 'ceiling', w: 7 }); wall([L(338, 12), L(xr, 12)], { kind: 'ceiling', w: 7 }); }
    // (the station on: the capsule's ceiling is open under room 7's drain, a flap across it as under the training rooms')
    else if (r === 5 && STATION) { wall([L(xl, 2), L(262, 14)], { kind: 'ceiling', w: 7, draw: false }); wall([L(338, 14), L(xr, 2)], { kind: 'ceiling', w: 7, draw: false });      // (each half sloping down to the drain: a ball from room 7's outlanes rolls to it)      // (not drawn: the join is junctions.js buildCapsuleStation's)
      SEG.push([262, y0 + 12, 338, y0 + 12, ONEWAY, -1, 3]); }
    else wall([L(xl, 12), L(xr, 12)], { kind: 'ceiling', w: 7 });
  }

  // THE CAPSULE's UPPER FLIPPER (2026-12-02): on the left wall, on the left button with the left flipper. Last in the list,
  // so every room's pair keeps its index (room * 2)
  FLIPPERS.push([CP.upper[0], ROOMS[5].y0 + CP.upper[1], CP.upper[2], ROOMS[5].y0 + CP.upper[3], 16, 7, 'L', 5]);
  // THE STATION's DECK (floor 1, ST7.DZ high), its parts' walls, and its flipper pair: on the deck, flipping only a ball on the
  // deck (each flipper carries its floor, the ninth entry; every room's pair before it is floor 0). Last, after the capsule's
  // upper flipper, so it keeps its index (14 with the station's floor pair, which is room 6 * 2 = 12 as every room's).
  // (build 2: the v9 plan's parts; build 1's module, houses, lift, bay, debris and canister are gone)
  const ST7W = {};
  if (STATION) {
    const y0 = ROOMS[6].y0, Y = ([x, ly]) => [x, y0 + ly], PY = (pts) => pts.map(Y), PO = ST7.PO, PU = ST7.PU;
    // the deck's flippers: 80% of the floor's pair (radii 13 and 5.6), on bare posts, no house (the owner's note 12)
    for (const [px, py, tx, ty] of ST7.deckFlip) FLIPPERS.push([px, y0 + py, tx, y0 + ty, 13, 5.6, px < 300 ? 'L' : 'R', 6, 1]);
    // THE HULL: the room's top wall on the deck, its front at 84; the docking port stands out of it at x 352 to the iris at 130
    { const P = ST7.port, X0 = P.x - P.r0, X1 = P.x + P.r0, x0 = P.x - P.r1, x1 = P.x + P.r1;
      wall(PY([[40, 84], [X0, 84], [X0, P.y1], [x0, P.y1], [x0, P.y2], [x1, P.y2], [x1, P.y1], [X1, P.y1], [X1, 84], [560, 84]]), { fl: 1, draw: false, rad: 2 }); }
    // S U N and J E T: solid low guides, 4 wide
    for (const x of ST7.lanes.slice(0, 3)) wall(PY([[x, ST7.laneY[0]], [x, ST7.laneY[1]]]), { fl: 1, draw: false, rad: 3 });
    // (build 3) the J E T bays: the cheek and the two fins, from the hull down to y 190 (in place of the three lane guides)
    for (const P of ST7.jetBays) wall(PY(P.concat([P[0]])), { fl: 1, draw: false, rad: 1 });
    // (build 3) the crown's chute meets the deck by the left wall: its low end is a solid block to a ball on the deck
    { const C = ST7.CH, iL = C.findIndex((p) => p[2] < ST7.DZ + 26); const E = C.slice(Math.max(0, iL - 1)), Q = E.map(([x, ly]) => [x + 17, ly]).filter(([, ly]) => ly > 282);
      wall(PY(Q.concat([[Q[Q.length - 1][0], 278], [40, 262], [40, E[0][1]], Q[0]])), { fl: 1, draw: false, rad: 2 }); }      // (closed, its top sloping off to the right: nothing gets in under it or rests on it)
    // the deck's lip (the deck's floor): all along its front but where the gangway meets it (that is the deck's own surface)
    ST7W.gwEnd = [ST7.GW[ST7.GW.length - 1][0] - 27, ST7.GW[ST7.GW.length - 1][0] + 27];
    wall(PY(ST7.FRONT.filter(([x]) => x < ST7W.gwEnd[0]).concat([[ST7W.gwEnd[0], ST7.frontY(ST7W.gwEnd[0])]])), { fl: 1, draw: false, rad: 2 });
    wall(PY([[ST7W.gwEnd[1], ST7.frontY(ST7W.gwEnd[1])]].concat(ST7.FRONT.filter(([x]) => x > ST7W.gwEnd[1]))), { fl: 1, draw: false, rad: 2 });
    // (VP23 DECK.md) the inlane rails and the tails under the flippers (the rails' kerb and railing are drawn: render3d)
    for (const k of ['L', 'R']) { wall(PY(ST7.inlane[k]), { fl: 1, draw: false, rad: 2 }); wall(PY(ST7.tail[k]), { fl: 1, draw: false, rad: 2 }); }
    // ON THE FLOOR: the deck's face, all along its front
    wall(PY(ST7.FRONT), { fl: 0, draw: false, rad: 2 });
    // THE PUMP: its spiral's outer edge from the deck's face round the right and the bottom (its base takes the rest), and the
    // base's toe down to the wall
    // (open from 5 to 45 degrees, 2026-12-15: where the spiral's bed comes down to the floor at its mouth; a ring there stopped a
    // ball left of the mouth's middle before the ride could take it)
    for (const [a0, a1, n] of [[335, 365, 10], [405, 445, 14]]) wall(PY(ST7.arcP(PU, PO, a0, a1, n)), { fl: 0, draw: false, rad: 2 });
    wall(PY(ST7.TOE), { fl: 0, draw: false, rad: 2 });
    // THE FLARED MOUTHS (the pump's, the gangway's): an apron in front of each, its two sides 5 wide; the pump's sides run on to
    // the spiral's edge or the deck's face, so no slot is left between them
    ST7W.flare = {};
    for (const [k, [m, dir, w0, w1, len, wa0 = w0, wa1 = w1]] of Object.entries(ST7.flares)) { const pp = [-dir[1], dir[0]], b = [m[0] - dir[0] * len, m[1] - dir[1] * len];
      const A0 = [b[0] + pp[0] * wa0 / 2, b[1] + pp[1] * wa0 / 2], A1 = [m[0] + pp[0] * wa1 / 2, m[1] + pp[1] * wa1 / 2], B0 = [b[0] - pp[0] * w0 / 2, b[1] - pp[1] * w0 / 2], B1 = [m[0] - pp[0] * w1 / 2, m[1] - pp[1] * w1 / 2];
      const on = (P) => { if (k !== 'pump') return [P]; for (let t = 0; t < 90; t += 1) { const q = [P[0] + dir[0] * t, P[1] + dir[1] * t]; if (Math.hypot(q[0] - PU[0], q[1] - PU[1]) <= PO || q[1] < ST7.frontY(q[0]) + 1) return [P, q]; } return [P]; };
      wall(PY([A0].concat(on(A1))), { fl: 0, draw: false, rad: 2.5 }); wall(PY([B0].concat(on(B1))), { fl: 0, draw: false, rad: 2.5 }); ST7W.flare[k] = [A0, A1, B1, B0]; }
    // THE AIRLOCK, under the deck's lip
    { const [ax, ay, ar] = ST7.airlock; CIRC.push([ax, y0 + ay, ar, POST, -1, 0]); }
    // THE GANGWAY's two sides down to the floor, from its mouth to the deck's face; on its right, where it comes within a ball of
    // the wall, a wall across closes the strip behind it
    { const P = ST7.GW, hw = 25, E = [[], []];
      P.forEach((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
        E[0].push([p[0] + n[0] * hw, p[1] + n[1] * hw]); E[1].push([p[0] - n[0] * hw, p[1] - n[1] * hw]); });
      const inF = (e) => e.filter(([x, ly]) => ly > ST7.frontY(x) - 2), R = E[0][0][0] > E[1][0][0] ? 0 : 1;
      const er = inF(E[R]), k = er.findIndex(([x]) => 560 - x < 48);
      wall(PY(inF(E[1 - R])), { fl: 0, draw: false, rad: 2 }); wall(PY(k > 0 ? er.slice(0, k + 1).concat([[560, er[k][1]]]) : er), { fl: 0, draw: false, rad: 2 });
      ST7W.gwEdges = [inF(E[1 - R]), k > 0 ? er.slice(0, k + 1) : er]; }
    // THE DRAIN: no hole; the gap between the flippers, the ball falls on into the capsule: the chute's two sides, and a flap in
    // the capsule's ceiling that lets a falling ball through and turns back one from below
    wall(PY([[262, 990], [262, 1022]]), { kind: 'chute', draw: false }); wall(PY([[338, 990], [338, 1022]]), { kind: 'chute', draw: false });
  }
  // the rocket's centre posts: one between each room's flipper tips, up only while earned (the kit's: the fuel line's
  // third rung raises it, and it drops once it has saved a ball). With it up and the flippers down, the tips and the post
  // leave no gap a ball can pass (26 at the narrowest, the ball 30).
  // (the tank's and the hall's too, since 2026-11-30: a grade 2 mission raises it)
  const POSTS = [0, 1, 2, 3, 4, 5].concat(STATION ? [6] : []).map((r) => { CIRC.push([EP.post[0], ROOMS[r].y0 + EP.post[1], EP.post[2], POSTUP, r]); return { room: r, x: EP.post[0], y: ROOMS[r].y0 + EP.post[1], r: EP.post[2] }; });

  // ---------- the necks: a channel 2.5 balls wide at the top of the gym and the pool ----------
  const NECKS = [
    // (the gym's, top left, went on 2026-12-01: the climbing frame fills that corner, and the climbing ramp is the way up)
    // (the tank's, over the right bubble column, went on 2026-12-01: the right tube runs up through the gantry to the hatch)
  ];
  for (const N of NECKS) {
    const y0 = ROOMS[N.room].y0, R0 = ROOMS[N.room];
    for (const x of [N.x0, N.x1]) {
      if (x <= R0.xl || x >= R0.xr) continue;               // the room's own side wall is that side of the channel
      wall([[x, y0 + N.top], [x, y0 + N.bot]], { kind: 'neck', rad: 4, w: 8 });
      post(x, y0 + N.bot, 6);
    }
    if (N.closed) wall([[N.x0, y0 + N.bot], [N.x1, y0 + N.bot]], { kind: 'neckfloor', rad: 4, w: 8 });
    N.cx = (N.x0 + N.x1) / 2; N.y0 = y0;
  }

  // ============================================================
  // THE GYM (room 0, y 2000-3000)
  // ============================================================
  // the treadmill: a belt under the rocket mural, carrying a fall from the pool off to the right
  // (gym-div: the treadmill went; the vault bank stands where it was)
  const BELTS = GP.div ? [] : [{ x0: 236, x1: 392, y: 2468, v: K.BELT_V, room: 0 }];
  for (const B of BELTS) {
    wall([[B.x0, B.y], [B.x1, B.y]], { kind: 'belt', draw: false });
    wall([[B.x0, B.y + 16], [B.x1, B.y + 16]], { kind: 'belt', draw: false });
    post(B.x0, B.y + 8, 8, false); post(B.x1, B.y + 8, 8, false);
  }
  // the dumbbells: a cluster of three pop bumpers, up and to the right, right of the treadmill's end.
  // None stands over the centre drain (x 262-338): a ball kicked down off any of them lands on the right flipper
  // or its sling. The first cluster had one at x 330, straight over the drain, and it threw a ball between the
  // flippers within 0.3 s, no flipper touched, 1.2 times in every 100 hits (a perfect-reflex bot); here 0.56.
  // [x, y, r, room]: three dumbbells in the gym, three lifebuoys in the tank, three warning beacons in the hall.
  // The tank's lifebuoys came down to the water (2026-11-28): up under the lanes, where they were, no flip could reach
  // them (8-62 ms windows, one by the bubbles only). Two float on it, either side of the drain; the middle one hangs on
  // a line just over the water. Floating straight over the drain it threw the ball down onto the slow underwater
  // flippers: a perfect-reflex bot fell to the gym 9 times a minute (1.6 with the lifebuoys up high); hung clear of
  // the water, 1.4. Every one is a flip's shot (the drill map: 10-70 ms from the left cradle, 22-70 from the right).
  // (2026-11-30, the full tables: the lifebuoys moved out to either side of the basket, and one up onto the railing; the
  // beacons up into the hall's top-right corner, under the S I M lanes)
  // (2026-12-01, the gym as a building: on the lifting platform under the F I T lanes, where the lanes empty, in the bend
  // of the balcony's curved wall)
  const BUMPERS = (GP.div ? GP.dumbbells : GP.bumpers).map(([x, ly, r]) => [x, ROOMS[0].y0 + ly, r, 0])
    .concat(TP.buoys.map(([x, ly, r]) => [x, ROOMS[1].y0 + ly, r, 1]), HP.beacons.map(([x, ly, r]) => [x, ROOMS[2].y0 + ly, r, 2]));
  // the engines' (room 3): the three valves under the lanes, then the two turbopumps
  const VALVES = [], PUMPS = [];
  EP.valves.forEach(([x, ly, r]) => { VALVES.push(BUMPERS.length); BUMPERS.push([x, ROOMS[3].y0 + ly, r, 3]); });
  EP.pumps.forEach(([x, ly, r]) => { PUMPS.push(BUMPERS.length); BUMPERS.push([x, ROOMS[3].y0 + ly, r, 3]); });
  const BUOYS = [3, 4, 5];      // the tank's lifebuoys (the rescue station)
  // the tank's gantry bumpers, in its dry top half (after the engines', so every older index stands)
  const GANTRY = [];
  TP.gantry.forEach(([x, ly, r]) => { GANTRY.push(BUMPERS.length); BUMPERS.push([x, ROOMS[1].y0 + ly, r, 1]); });
  // the fuel tanks' helium bottles, on its deck (2026-12-02)
  const BOTTLES = [];
  FP.bottles.forEach(([x, ly, r]) => { BOTTLES.push(BUMPERS.length); BUMPERS.push([x, ROOMS[4].y0 + ly, r, 4]); });
  // the capsule's scrubbers, in the life support bay (2026-12-02)
  const FANS = [];
  CP.fans.forEach(([x, ly, r]) => { FANS.push(BUMPERS.length); BUMPERS.push([x, ROOMS[5].y0 + ly, r, 5]); });
  // the fuel tanks' gauge bumpers, right of the spiral well on the LOX floor (option B, 2026-12-04; after the capsule's, so
  // every older index stands)
  const TGAUGES = [];
  FP.gauges.forEach(([x, ly, r]) => { TGAUGES.push(BUMPERS.length); BUMPERS.push([x, ROOMS[4].y0 + ly, r, 4]); });
  // (the gantry's bumpers stand on the tank's floor 1; the hall's beacons on its gallery since 2026-12-01; the bottles on the
  // deck; the scrubbers in the bay)
  // the capsule's thrusters, in its top-right corner (2026-12-06; after the fuel tanks' gauges, so every older index stands)
  const THRUSTERS = [];
  CP.thr.forEach(([x, ly, r]) => { THRUSTERS.push(BUMPERS.length); BUMPERS.push([x, ROOMS[5].y0 + ly, r, 5]); });
  // the gym's medicine balls, on the climbing frame's deck (gym-div, 2026-12-08; last, so every older index stands)
  const MEDBALLS = [];
  if (GP.div) GP.medballs.forEach(([x, ly, r]) => { MEDBALLS.push(BUMPERS.length); BUMPERS.push([x, ROOMS[0].y0 + ly, r, 0]); });
  // (trio-div: the bay's third scrubber, the last bumper, so every older index stands)
  if (CP.trio) { const [x, ly, r] = CP.trio.fan3; FANS.push(BUMPERS.length); BUMPERS.push([x, ROOMS[5].y0 + ly, r, 5]); }
  // (pad-div: the engines' valves stand on the skirt, floor 1)
  // (the station's: three pop bumpers on its deck under S U N, one junk bumper on its floor; last)
  const ST7DB = [], ST7FB = [];
  if (STATION) { ST7.deckBumps.forEach(([x, ly]) => { ST7DB.push(BUMPERS.length); BUMPERS.push([x, ROOMS[6].y0 + ly, 22, 6]); });
    ST7.floorBumps.forEach(([x, ly]) => { ST7FB.push(BUMPERS.length); BUMPERS.push([x, ROOMS[6].y0 + ly, 22, 6]); }); }
  // (option B: the scrubbers stand on the cabin floor (CP.fans moved there), so they are floor 0's bumpers, not the old bay's)
  // (round 4: option B's jets stand on the deck, floor 1; they were left on floor 0 from the cabin's old trio, so the deck's ball
  // passed through them: no option B jet was ever hit)
  BUMPERS.forEach(([x, y, r, rm], i) => CIRC.push([x, y, r, PUMPS.includes(i) ? TURBINE : BUMPER, i, GANTRY.includes(i) || BOTTLES.includes(i) || (FANS.includes(i) && !CAPB) || (CAPB && THRUSTERS.includes(i)) || MEDBALLS.includes(i) || VALVES.includes(i) || rm === 2 || ST7DB.includes(i) ? 1 : TGAUGES.includes(i) || THRUSTERS.includes(i) || ST7FB.includes(i) || (CAPB && FANS.includes(i)) ? 0 : -1]));
  // the weight rack: a three-target drop bank on the rack, facing left
  function bank(centres, dir, half) { const L = Math.hypot(dir[0], dir[1]); return centres.map(([x, y]) => [x, y, dir[0] / L, dir[1] / L, half]); }
  // (gym-div: a row standing free, its face toward the flippers: GP.rack, rowOf below)
  const rowOf = (V) => V.c.map(([x, ly]) => { const L = Math.hypot(V.dir[0], V.dir[1]), tx = V.dir[0] / L, ty = V.dir[1] / L;
    return [x, ROOMS[0].y0 + ly, tx, ty, V.half].concat(tx >= 0 ? [-ty, tx] : [ty, -tx]); });
  const WEIGHTS = GP.div ? rowOf(GP.rack) : bank([[541, 2598], [541, 2632], [541, 2666]], [0, 1], 13);
  if (!GP.div) WEIGHTS.forEach((t) => t.push(-1, 0));
  // a hood over the rack, from the plunger lane's wall: a ball cannot settle between the bank and the wall (2026-12-01: up
  // to the balcony's lower edge, so nothing settles between them either)
  if (!GP.div) wall(GP.hood.map(([x, ly]) => [x, ROOMS[0].y0 + ly]), { rad: 3, w: 4, kind: 'hood' });      // (gym-div: the rack's bay is closed, GYM.apron)
  // the training pennants: a three-target drop bank on the wall bars (climb's flags), the blue drill. It is
  // turned 15 degrees to face the right flipper: square to the wall, its top pennant had a 4 ms window from a
  // cradle; turned, the three have 40, 16 and 20 ms (the drill map). Its back still meets the wall and the hood.
  // (2026-12-01: on the face of the wall bars' bay, where its S turns toward the right flipper; each stands just proud of
  // the face, along it, struck from out in the gym)
  const BAYF = cat((GP.div ? GP.bayDiv : GP.bay).map(([x, ly]) => [x, ROOMS[0].y0 + ly]), 6);
  const bayAt = (ly) => { const y = ROOMS[0].y0 + ly; let i = 1; while (i < BAYF.length - 2 && BAYF[i][1] < y) i++;
    const a = BAYF[i - 1], b = BAYF[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L;
    return { x: BAYF[i][0], y: BAYF[i][1], tx, ty, nx: ty, ny: -tx }; };
  // (pass 3.1: on the wall bars' lip's bay side, square to it (x ~90), struck from the bay; 3 proud of its face)
  // (junction-organic, 2026-12-11: the bay's upper part is the LEFT RAMP's body now, its mouth across the bay at 585; the pennants
  // come down the same face into the pocket in front of the mouth, 3 proud of it, along it: struck from the flippers as before.
  // Left in the bay's top they were under the ramp: the robots' Circuit and Fitness test could not be passed)
  // (the face's points and its direction there: GYM.faceBay, measured off the v31 lines, which are built further down)
  const PENNANTS = GP.v31 && GP.div && GP.chan ? [[95.6, 616, 3, 20], [100, 640, 5, 20], [107.6, 664, 8, 20]].map(([x, ly, dx, dy]) => { const l = Math.hypot(dx, dy), tx = dx / l, ty = dy / l;
      return [x + ty * 3, ROOMS[0].y0 + ly - tx * 3, tx, ty, 10, ty, -tx]; })
    : GP.v31 && GP.div ? GP.v31.pennants.map(([fx, ly]) => [fx + 3, ROOMS[0].y0 + ly, 0, 1, 11, 1, 0])
    : GP.pennants.map((ly) => { const F = bayAt(ly); return [F.x + F.nx * 5, F.y + F.ny * 5, F.tx, F.ty, 11, F.nx, F.ny]; });
  // the pool's backstroke flags on its left wall, over the control booth; the hall's flags on its right wall, by the capsule
  // (the tank's TOOL BANK since 2026-11-30, Spacewalk repair's second part: its place is TP.bank)
  // (2026-12-01: three targets on the gantry's right wall, facing in: Spacewalk repair's tool is up on the gantry)
  // (plan 2: out; its three targets keep their ids, off the table)
  const BACKSTROKE = [0, 1, 2].map((k) => [-700, ROOMS[1].y0 + 100 + 30 * k, 0, 1, 8, 1, 0]);
  // THE WALL BANKS, TURNED (the owner, 2026-12-23: "Flags that are parallel to the side wall can't be seen. They should be at an
  // angle."): each target turned 40 degrees, its face down the table to the far flipper, the bank a saw against its wall (the fuel
  // tanks' leak bank's way): every tooth's top slopes off the wall, so nothing rests on it or gets behind a target. SAWS: the
  // outlines the 3D draws. xw the wall, xb each target's lower end, face the way out of the wall.
  const SAWS = [], SAW_A = 40 * Math.PI / 180;
  const sawBank = (room, key, xw, xb, face, ys) => { const h = 13, c = Math.cos(SAW_A), sn = Math.sin(SAW_A), T = ys.map((y) => [xb + face * h * sn, y, -face * sn, c, h, face * c, sn]);
    const up = (t) => [t[0] - t[2] * h, t[1] - t[3] * h], lo = (t) => [t[0] + t[2] * h, t[1] + t[3] * h], k = Math.tan(31 * Math.PI / 180), P = [];
    T.forEach((t, i) => { const U = up(t), a = i ? lo(T[i - 1]) : [xw, U[1] - Math.abs(U[0] - xw) * k]; wall([a, U], { fl: 0, draw: false, rad: 3, kind: 'saw' }); if (!i) P.push(a); P.push(U, lo(t)); });
    const L = lo(T[T.length - 1]), B = [xw, L[1] + Math.abs(L[0] - xw) * k]; wall([L, B], { fl: 0, draw: false, rad: 3, kind: 'saw' }); P.push(B);
    SAWS.push({ room, key, xw, face, P }); return T; };
  const FLAGS = sawBank(2, 'flags', 560, 552, -1, [600, 630, 660]);
  // the engines' umbilical arms, a bank on each wall, and the throttle, a bank on the right wall. (A
  // throttle laid across the floor stands free: a target knocked down leaves the way through, FREE_DROP. The sketch had it
  // across the centre panel, where it hid half the room from both flippers.)
  const E3 = (ly) => ROOMS[3].y0 + ly;
  const UMB = EP.umb.map((U, i) => sawBank(3, i ? 'umbR' : 'umbL', U.wallX != null ? U.wallX : 40, U.wallX != null ? U.wallX - 4 : 45, U.face, U.ys.map(E3)));
  const TH = EP.throttle, THROTTLE = TH.ys ? sawBank(3, 'throttle', TH.wallX, TH.wallX - 4, TH.face, TH.ys.map(E3)) : bank(TH.xs.map((x) => [x, E3(TH.y)]), [1, 0], 13);
  if (!TH.ys) THROTTLE.forEach((t) => t.push(0, 1));
  // the fuel tanks' ring frames: a bank on the right wall, facing in (2026-12-02)
  const F4 = (ly) => ROOMS[4].y0 + ly;
  const FRAMES = sawBank(4, 'frames', 560, 554, -1, FP.frames.ys.map(F4));
  // the capsule's radio switches: a bank of four set into the life support bay's face, 6 proud of it, facing the cabin
  // (2026-12-02); ids 24-27
  const BAYC = cat(CP.bay, 4);
  // (option B: the four radio switches round the antenna's mast on the hull, the top pair facing up-table, the lower pair down)
  const RADIO = CAPB ? CPB.radio.map(([x, ly]) => { const n = ly < CPB.mast[1] ? -1 : 1; return [x, ROOMS[5].y0 + ly + n * 2.5, 1, 0, 8, 0, n]; }) : CP.radio.map(([x, ly]) => { let best = null, bd = 1e9;
    for (let i = 1; i < BAYC.length; i++) { const a = BAYC[i - 1], b = BAYC[i], dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (ly - a[1]) * dy) / L2)), px = a[0] + dx * t, py = a[1] + dy * t, d = Math.hypot(x - px, ly - py); if (d < bd) { bd = d; best = [px, py, dx, dy]; } }
    const [px, py, dx, dy] = best, L = Math.hypot(dx, dy); let tx = dx / L, ty = dy / L, nx = ty, ny = -tx; if (nx > 0) { nx = -nx; ny = -ny; }
    return [px + nx * 6, ROOMS[5].y0 + py + ny * 6, tx, ty, 12, nx, ny]; });
  // THE TANK's THREE SUITS (plan 2): on the deck, before the control room's hole, faced to the deck's flippers; ids 28-30, after the
  // capsule's radio, so every older id stands
  const SUITB = TP.suits.at.map(([x, ly]) => { const a = TP.suits.a * Math.PI / 180, f = [Math.sin(a), Math.cos(a)]; return [x + f[0] * 4, ROOMS[1].y0 + ly + f[1] * 4, f[1], -f[0], TP.suits.half, f[0], f[1]]; });
  // THE SIM HALL's WARNING LIGHTS (trio-div, 2026-12-08): a bank of three on the pump room's lower face, turned toward the
  // right flipper (HP.warn); ids 31-33 on lacerta-div (28-30 in the hall's model: the tank's suit bank has those). Cleared, they raise the points multiplier, as the ring frames and the radio do
  const WARN = HP.warn ? HP.warn.at.map((d) => { const P = HP.warn.face; let i = 1, acc = 0;
    while (i < P.length - 1 && acc + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]) < d) { acc += Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); i++; }
    const a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, ty = (b[1] - a[1]) / l, u = d - acc;
    let nx = -ty, ny = tx; if (ny < 0) { nx = -nx; ny = -ny; }      // (out of the face, down the hall)
    return [a[0] + tx * u + nx * HP.warn.proud, ROOMS[2].y0 + a[1] + ty * u + ny * HP.warn.proud, tx, ty, HP.warn.half, nx, ny]; }) : [];
  // THE VAULT BANK (gym-div, 2026-12-08): three drop targets in a row on the vaulting box's face, against the chute's inner
  // flank, facing the left flipper (GP.vaultRow). (lacerta-div: the gym's model gave it ids 28-30, and so did the tank's suit
  // bank and the hall's warning lights; on the combined branch it comes LAST, after them all, so that the ids before it stand
  // whether or not the division is built (GP.div false leaves it empty). Its ids are where it lands: VAULT_IDS.)
  const VAULTB = GP.div ? rowOf(GP.vaultRow) : [];
  if (GP.div && GP.vaultRow.back) wall(GP.vaultRow.back.map(([x, ly]) => [x, ROOMS[0].y0 + ly]), { rad: GP.vaultRow.backRad || 5, w: 4, kind: 'vaultbox', draw: false });
  const DROPS = [].concat(WEIGHTS, PENNANTS, BACKSTROKE, FLAGS, UMB[0], UMB[1], THROTTLE, FRAMES, RADIO, SUITB, WARN, VAULTB);   // ids 0-2 weights, 3-5 pennants, 6-8 backstroke, 9-11 flags, 12-14 the left umbilical, 15-17 the right, 18-20 the throttle, 21-23 the ring frames, 24-27 the radio, 28-30 the tank's suit bank, 31-33 the hall's warning lights, then the gym's vault bank
  // (the station's valves: three drop targets standing on the pump base's toe, faced to the right flipper; last of all, so every
  // older id stands)
  // (VP27, 12-22: the valves had no face, the last two numbers, so no hit ever counted (collide: nx * T[5] + ny * T[6] > 0.2) and the
  // fifth badge, and with it the finale, could not be won. Their face: off the pump's base, down the floor to the right)
  const VALVES7 = STATION ? ST7.valves.map(([x, ly]) => [x, ROOMS[6].y0 + ly, Math.cos(ST7.TA), Math.sin(ST7.TA), 10, Math.sin(ST7.TA), -Math.cos(ST7.TA)]) : [];
  VALVES7.forEach((t) => DROPS.push(t));
  const VAULT_IDS = VAULTB.map((t, k) => DROPS.length - VALVES7.length - VAULTB.length + k);
  const FREE_DROP = DROPS.map((t, i) => VALVES7.includes(t) || SUITB.includes(t) || (i >= 18 && !TH.ys) || (GP.div && (i <= 2 || (!GP.vaultRow.back && VAULT_IDS.includes(i)))));      // (gym-div: the rack stands free; the vault too, unless it has a box behind it)
  // each bank's canister: knocking the whole bank down relights it at once (the weights have none)
  // (the gym's two banks are drills now, below; the gym's canister is relit by the F I T lanes; the tank's by its
  // backstroke flags and its A I R lanes, both out of a flipper's reach: falls from the hall find them)
  const BANKS = [{ ids: [0, 1, 2], key: 'weights', can: -1, room: 0 }, { ids: [3, 4, 5], key: 'pennants', can: -1, room: 0 },
    { ids: [6, 7, 8], key: 'backstroke', can: 1, room: 1 }, { ids: [9, 10, 11], key: 'flags', can: 2, room: 2 },
    { ids: [12, 13, 14], key: 'umbL', can: -1, room: 3, side: 0 }, { ids: [15, 16, 17], key: 'umbR', can: -1, room: 3, side: 1 }, { ids: [18, 19, 20], key: 'throttle', can: -1, room: 3 },
    { ids: [21, 22, 23], key: 'frames', can: -1, room: 4 }, { ids: [24, 25, 26, 27], key: 'radio', can: -1, room: 5 },
    { ids: [28, 29, 30], key: 'suit', can: -1, room: 1 }].concat(WARN.length ? [{ ids: [31, 32, 33], key: 'warn', can: -1, room: 2 }] : []).concat(GP.div ? [{ ids: VAULT_IDS, key: 'vault', can: -1, room: 0 }] : []);      // (pool-div: the tank's suit bank; trio-div: the hall's warning lights, 31-33 here; gym-div: the vault bank)
  if (STATION) BANKS.push({ ids: VALVES7.map((t) => DROPS.indexOf(t)), key: 'valve7', can: -1, room: 6 });      // (the station's valves)
  // the top lanes under the plunger lane's exit: three rollovers, F I T (climb's comms lanes)
  // (2026-12-01: under the finish pier; the stopwatch drops the ball off the pier into them)
  const GPL = GP.div ? GP.lanesDiv : GP.lanes, LANE_X = GPL.xs, LANE_Y = ROOMS[0].y0 + GPL.y;
  GPL.guides.forEach((x) => wall([[x, ROOMS[0].y0 + GPL.g0], [x, ROOMS[0].y0 + GPL.g1]], { rad: 3, w: 3, kind: 'lane', fl: 0 }));      // (on the gym floor: a ball on the pier passes over their tops)
  // the pool's top lanes, A I R, under the hall's drain chute: a fall from the hall drops through them
  const LANES = [{ room: 0, x: LANE_X, y: LANE_Y, word: 'FIT', k0: 0 }, { room: 1, x: TP.lanes.xs, y: ROOMS[1].y0 + TP.lanes.y, word: 'AIR', k0: 3, fl: 1 },
    { room: 4, x: FP.lanes.xs, y: F4(FP.lanes.y), word: 'LOX', k0: 38, fl: 1 },
    { room: 3, x: EP.lanes.xs, y: E3(EP.lanes.y), word: 'IGN', k0: 32, fl: 1 }, { room: 2, x: HP.lanes.xs, y: ROOMS[2].y0 + HP.lanes.y, word: 'SIM', k0: 35, fl: 1 },
    // (the capsule's D O C K lanes, 2026-12-06: four, between the fins under the nose, on the cabin floor; rollovers 41-44)
    CAPB ? { room: 5, x: CPB.lanes.xs, y: CPB.lanes.ys.map((v) => ROOMS[5].y0 + v), word: 'EVA', k0: 41, fl: 1, key: 'eva', ride: true } : { room: 5, x: CP.dock.rolls ? CP.dock.rolls.map((p) => p[0]) : CP.dock.xs.slice(1).map((x, k) => (x + CP.dock.xs[k]) / 2), y: CP.dock.rolls ? CP.dock.rolls.map((p) => ROOMS[5].y0 + p[1]) : ROOMS[5].y0 + CP.dock.roll, word: 'DOCK', k0: 41, fl: CAPB ? 1 : undefined }]
    // (trio-div: the bay's C O 2 lanes, on its deck, rollovers 48-50 on lacerta-div (45-47 in the capsule's model: the gym's T O P lanes have those); a lane's y may be one a lane)
    .concat(CP.trio && !CAPB ? [{ room: 5, x: CP.trio.co2.rolls.map((p) => p[0]), y: CP.trio.co2.rolls.map((p) => ROOMS[5].y0 + p[1]), word: 'CO2', k0: 48, fl: 1, key: 'co2' }] : [])
    // (gym-div: the deck's T O P lanes, on floor 1; rollovers 45-47)
    .concat(GP.div ? [{ room: 0, x: GP.deckLanes.xs, y: ROOMS[0].y0 + GP.deckLanes.y, word: 'TOP', k0: 45, fl: 1, deck: true }] : []);
  // (the left guide, 25 from the wall, is hooked to it: a ball came down the wall onto its top and rested there, between it
  // and the wall, 1 of 1000 balls dropped over the gym)
  // (pass 3.1, GP.deckLanes.tilt: the guides lean, each turned about its top, its foot to the left (radians): the P lane's mouth
  // flares to meet a ball off the climbing ramp, which the deck's narrowing sends up and to the left)
  if (GP.div) GP.deckLanes.guides.forEach((x, k) => wall((k === 0 ? [[40, ROOMS[0].y0 + GP.deckLanes.g0 - 18]] : []).concat([[x, ROOMS[0].y0 + GP.deckLanes.g0], [x - (GP.deckLanes.g1 - GP.deckLanes.g0) * Math.tan(GP.deckLanes.tilt || 0) * ((GP.deckLanes.tiltK || [1, 1, 1])[k]), ROOMS[0].y0 + GP.deckLanes.g1 - ((GP.deckLanes.lift || [0, 0, 0])[k])]]), { rad: 3, w: 3, kind: 'lane', fl: 1 }));
  // (on the gallery; the last, by the right wall, runs up to the roof: stopped short, its top and the wall held a ball)
  HP.lanes.guides.forEach((x, k) => wall([[x, ROOMS[2].y0 + (k === HP.lanes.guides.length - 1 ? 12 : HP.lanes.g0)], [x, ROOMS[2].y0 + HP.lanes.g1]], { rad: 3, w: 3, kind: 'lane', fl: 1 }));
  TP.lanes.g.forEach((x) => wall([[x, ROOMS[1].y0 + TP.lanes.g0], [x, ROOMS[1].y0 + TP.lanes.g1]], { rad: TP.lanes.rad, w: 3, kind: 'lane', fl: 1, draw: false }));      // (on the deck)
  // (on the skirt since 2026-12-02: the two inner guides; the rim's corners are the outer lanes' walls, and a lane lights as
  // the ball drops through its gap, gaps: true)
  // (pad-div: rollovers now, on the skirt; the rim's corners are still the outer lanes' walls)
  EP.lanes.guides.slice(1, 3).forEach((x) => wall([[x, E3(EP.lanes.y - 25)], [x, E3(EP.lanes.y + 25)]], { rad: 3, w: 3, kind: 'lane', fl: 1 }));

  // ============================================================
  // THE POOL (room 1, y 1000-2000)
  // ============================================================
  // (2026-12-01: the water is inside the glass tank only, its outline TANK, filled once the tank's walls are built)
  // (pool-div: no water on the table at all: the glass tank is gone and the pool is painted under glass, x0 = x1 holds it shut)
  const WATER = { x0: -1000, x1: -1000, y0: ROOMS[1].y0 + 268, y1: ROOMS[1].y0 + 572, poly: null };
  // the two bubble columns, where the painting has them; they breathe, out of step
  // They burst: a strong current for VENT_ON seconds, then still water. A
  // ball that lands in a burst rides it: the left one to the canister over it,
  // the right one all the way to the neck. Land in still water and it sinks
  // to the inlane.
  // (2026-12-01: each is a glass tube of water up a side wall now, a rail; the zone is gone and its burst times the tube)
  // (pool-div: the bells and their bursts went with the tubes; the chutes up the walls are plain floor lanes)
  const VENTS = [];
  // the left column's current takes hold harder (2026-11-30): its ride goes on up the wall to the control booth, and a ball
  // that came in at a slant left the water slow and at a slant, struck the wall and passed the booth 30 to its right (a
  // pull across alone did not help; a faster, straighter rise did: 66 of the 100 ms of right-flipper rides reach it)
  if (typeof process !== 'undefined' && process.env && process.env.ASCENT_VK) VENTS.forEach((V) => { V.k = +process.env.ASCENT_VK; });
  // Both columns are open water. The way up is a late flick off the left flipper's tip into the
  // right bubbles while they burst; the canister is the easier detour, off the right flipper.
  // the capsule mock-up on the pool floor: its top is solid, its hatch a standup target
  // the hanging spacesuit: its boots a standup, and its body (made a target below, id 8) the falls from the hall glance off
  const STANDS = [];
  const stand = (x, y, dx, dy, half, fx, fy, kind, rad, fl) => { STANDS.push([x, y, dx, dy, half, fx, fy, kind, rad || 4, fl == null ? -1 : fl]); };
  // 0: the capsule's hatch was a standup here until 2026-11-30; it is a scoop now (TP.feed). Its id is kept, off the table.
  stand(-400, 1700, 1, 0, 6, 0, 1, 'gone', 4);
  // 1: the suit on the crane's hook went with plan 2; its id kept, off the table
  stand(-400, 1096, 0, 1, 16, 0, 0, 'gone', 5, 1);
  // the gym's two standups, under the pennants on the wall bars: both lit, the next neck shot is a jackpot
  // (ids 6-7, made after the hall's screens below)

  // ============================================================
  // THE SIMULATOR HALL (room 2, y 0-1000)
  // ============================================================
  // the four console screens, standups along the console tops
  // 2-5: round the top of the centrifuge since 2026-11-30 (they stood along the console tops, low, facing the flippers),
  // each turned square to the arm's hub. Struck from either side: a flip reaches them only now and then (8-22 ms), but
  // the ball off the loop, the lanes and the beacons falls past them from above.
  // (2026-12-01, the hall as a building: set into the control gallery's lip, round the centrifuge, square to the hub; a
  // ball on the floor strikes the face, one on the deck rolls down onto its back: the one target on both floors)
  HP.screens = HP.screenA.map((a) => [300 + HP.faceR * Math.cos(a * Math.PI / 180), 352 - HP.faceR * Math.sin(a * Math.PI / 180)]);
  HP.screens.forEach(([x, ly]) => { const nx = 300 - x, ny = 352 - ly, L = Math.hypot(nx, ny); stand(x, ROOMS[2].y0 + ly, -ny / L, nx / L, 13, 0, 0, 'screen', 4); });
  // 6-7: the gym's standups, on the bay's face under the pennants (2026-12-01)
  // (gym-div: off the table, their ids kept; the deck's T O P lanes light the rope's jackpot now)
  GP.marks.forEach((ly) => { if (GP.div) { stand(-400, ROOMS[0].y0 + ly, 0, 1, 11, 0, 0, 'gone'); return; } const F = bayAt(ly); stand(F.x + F.nx * 5, F.y + F.ny * 5, F.tx, F.ty, 11, F.nx, F.ny, 'mark'); });
  const MARKS = [6, 7];
  // 8: the suit's body, hanging on its cable: a target struck from any side (no face), so the suit drill counts a hit
  // anywhere on the suit; the boots (1) are its standup from below. The suit's body was a plain wall until the drill.
  stand(-400, 1350, 0, 1, 54, 0, 0, 'gone', 17);      // (since 2026-12-01 the suit is one target, on the gantry)
  // 9-14: THE ROCKET's grey box (2026-11-29): the fuel tanks' and the capsule's three drills, red/blue/amber, a standup
  // each that takes R_HITS hits. Red stands highest, the hardest. R4-R5 replace them with each room's real parts, as R3
  // replaced the engines' (their parts follow, 15 on).
  const RCHECKS = [];
  // (tools may try other spots: ASCENT_RSPOTS, a JSON copy of this table, read only under Node)
  const RSPOTS = typeof process !== 'undefined' && process.env && process.env.ASCENT_RSPOTS ? JSON.parse(process.env.ASCENT_RSPOTS) : null;
  (RSPOTS || [[[-400, 170], [-400, 440], [-400, 560]],      // the fuel tanks: (off the table since 2026-12-02: its missions, below)
   [[-400, 330], [-400, 560], [-400, 520]]])     // the capsule: (off the table since 2026-12-02: its missions, below)
  // (placed off the drill maps, 2026-11-29, so red is the hardest in each room: widest windows from a cradle, red / blue /
  // amber, the fuel tanks 28 / 34 / 54, the capsule 36 / 44 / 64)
    .forEach((spots, k) => spots.forEach(([x, ly], d) => { RCHECKS.push({ id: STANDS.length, room: 4 + k, d }); stand(x, ROOMS[4 + k].y0 + ly, 1, 0, 14, 0, 1, 'check'); }));
  // 15-18: the engines' four gauges (AMBER: light all four), 19-20: its two vents (lit in turn: air)
  const GAUGES = EP.gauges.map(([x, ly]) => { const id = STANDS.length; stand(x, ROOMS[3].y0 + ly, 1, 0, 14, 0, 1, 'gauge'); return id; });
  // (2026-12-02: the left vent's grille sits on the left vent stack's face, square to it; the right vent is the right stack's
  // hole, a saucer (STACK_HOLE), and its standup's id is kept off the table)
  const VENTS_E = EP.vents.map(([x, ly], k) => { const id = STANDS.length;
    if (k === 1) { stand(-400, ROOMS[3].y0 + ly, 1, 0, 14, 0, 1, 'gone'); return id; }
    const S0 = EP.stacks[0], nx = x - S0[0], ny = ly - S0[1], L = Math.hypot(nx, ny);
    stand(x, ROOMS[3].y0 + ly, ny / L, -nx / L, 14, nx / L, ny / L, 'vent'); return id; });
  // 21: the vaulting box's padded nose (the gym, 2026-12-01): a face along the nose's lower right, square to the nose there
  // (2026-12-07, the owner: "does getting the ball here seem a little hard?" It stood under the nose's lowest point facing
  // straight down, and from the right flipper its widest window was 6 ms, every other gym shot's 34-100. Measured: NO flip from
  // either cradle reaches the nose before something else. Off the right flipper the shots sweep from the climbing ramp's right
  // jamb across its mouth (the shut gate, 348-447 ms) to its left jamb, then the wall bars: pennants 3-5 and the two standups
  // (459-558). Everything that could meet the nose straight is behind the ramp's mouth. What does reach it is the bank off the
  // wall bars: a ball struck at the pennants comes off them up and to the right, past the nose's lower right (40-70 degrees
  // round). So the face is there now, the nose's own normal its face's, 74 long with its rounded ends: from the right cradle,
  // pennants all standing, flips 465-493 strike it first of the standups (29 ms; 6 before), and with one pennant down 23-29.
  // With the pennants standing that shot knocks one down on its way in (so in Circuit a pennant and the vault often come in
  // one flip); with nothing touched first it needs pennant 4 down, where the ball banks: 19 ms, as before. The left
  // flipper's shots go up the right of the room: 3 ms, as before. Chosen among about 90 places and lengths by those windows
  // and by what it takes from the other shots off the bank: pennant 3 (widest 12 -> 8 ms), the F I T lanes (4 -> 2); the
  // pennants' 62, the dumbbells' 36, the weights', the gate's and the ramp's are unchanged.
  // The follow-up, same day: that pennant-and-vault flip made Circuit's vault step come free, so the step now counts only
  // from the flippers (Circuit's `aimed`, K.VAULT_WAIT). And the shot that strikes the face is Weights' rep shot too: a
  // standup's 0.3 turned it off dumbbell 0 into dumbbell 1, so the face gives back the nose's own 0.42 (K.E_VAULT).)
  const VAULT_ID = STANDS.length;
  // (gym-div: the nose went with the vaulting box; its id is kept off the table, the vault is the bank of three, VAULT_IDS)
  if (GP.div) stand(-400, ROOMS[0].y0 + 400, 1, 0, 10, 0, 1, 'gone', 5);
  else { const V = GP.vault, P = V.pad, r = P.a * Math.PI / 180, sx = V.cx + V.ax * Math.cos(r), sy = V.cy + V.by * Math.sin(r);
    let nx = V.by * Math.cos(r), ny = V.ax * Math.sin(r); const L = Math.hypot(nx, ny); nx /= L; ny /= L;
    stand(sx + nx * P.off, ROOMS[0].y0 + sy + ny * P.off, -ny, nx, P.half, nx, ny, 'vault', 5); }
  // 22-24: THE FUEL TANKS' separation bolts (2026-12-02), set into the deck's face, each square to it and facing the floor,
  // 3 proud of it; 25: the boil-off vent, standing free on the floor beside the spillway chute's end, its face down and to the
  // right, toward the flippers (FP.vent; on the vent stack until 2026-12-04, then on the chute's outer side until the re-aim)
  const BOLTS = FP.bolts.map(([x, ly]) => { const F = FP.face; let i = 1; while (i < F.length - 1 && F[i][0] > x) i++;
    const a = F[i - 1], b = F[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, ty = (b[1] - a[1]) / L;
    let nx = -ty, ny = tx; if (ny < 0) { nx = -nx; ny = -ny; }
    const u = ((x - a[0]) * tx + (ly - a[1]) * ty), px = a[0] + tx * u, py = a[1] + ty * u, id = STANDS.length;
    stand(px + nx * 3, F4(py + ny * 3), tx, ty, 11, nx, ny, 'bolt', 4, 0); return id; });
  const VENT4 = STANDS.length;
  { const [vx, vly, va, vh] = FP.vent, a = va * Math.PI / 180; stand(vx, F4(vly), -Math.sin(a), Math.cos(a), vh, Math.cos(a), Math.sin(a), 'vent4', 4, 0); }
  // 26-28: THE CAPSULE's guidance stars (2026-12-02): drums standing in the window, struck from any side (GAUGEC, as the
  // engines' gauges, but no face)
  const STARS = CP.stars.map(([x, ly]) => { const id = STANDS.length; stand(x, ROOMS[5].y0 + ly, 1, 0, CP.starR, 0, 0, 'star', 0, 0); return id; });
  // 29-31: THE FUEL TANKS' LEAK TARGETS (option B, 2026-12-04): three standups on the left wall, each face turned to the right
  // flipper; one is lit (the leak, F.leak)
  const LEAKS = FP.leaks.map(([x, ly]) => { const dx = FP.leakAim[0] - x, dy = FP.leakAim[1] - ly, L = Math.hypot(dx, dy), nx = dx / L, ny = dy / L, id = STANDS.length;
    stand(x, F4(ly), -ny, nx, FP.leakHalf, nx, ny, 'leak', 4, 0); return id; });
  // THE TANK's HOSES (air, water, radio), its DIVE LIGHTS (one job, two faces: the near lamp's and the bar's behind it) and the station's
  // SIX SOLAR PANELS (the left wing's three from its root out, then the right's): plan 2. Each counts only when struck on its face
  const turned = (a) => [Math.sin(a * Math.PI / 180), Math.cos(a * Math.PI / 180)];      // the way a part faces, a degrees right of straight down
  const face1 = (x, ly, f, half, kind) => { stand(x, ROOMS[1].y0 + ly, f[1], -f[0], half, f[0], f[1], kind, 4, 0); return STANDS.length - 1; };
  const HOSES1 = TP.hoses.at.map(([x, ly]) => { const f = turned(TP.hoses.a); return face1(x + f[0] * 8, ly + f[1] * 8, f, TP.hoses.half, 'hose'); });
  const LIGHTS1 = (() => { const f = turned(TP.lights.a), [a, b] = TP.lights.at, c = [(a[0] + b[0]) / 2 + 8, (a[1] + b[1]) / 2 + 4]; return [face1(b[0] + f[0] * 8, b[1] + f[1] * 8, f, 15, 'light'), face1(c[0] + f[0] * 5, c[1] + f[1] * 5, f, 40, 'light')]; })();
  // a point of the station's wing, sd -1 the left: u along it from its root, z out from its middle line toward the player
  const wingAt = (sd, u, z) => { const a = TP.station.wing * Math.PI / 180; return [TP.station.at[0] + sd * (33 + u * Math.cos(a) - z * Math.sin(a)), TP.station.at[1] + 2 + u * Math.sin(a) + z * Math.cos(a)]; };
  const PANELS1 = [-1, 1].flatMap((sd) => [0, 1, 2].map((k) => { const e = TP.panels.e[sd < 0 ? 0 : 1], [x, ly] = wingAt(sd, (e[k] + e[k + 1]) / 2, TP.panels.z); return face1(x, ly, turned(-sd * TP.station.wing), (e[k + 1] - e[k]) / 2, 'panel'); }));
  const R_DRILLS = [
    // the engines' (R3): RED a pump, then the fuel line while it spins, twice; BLUE one umbilical arm, then the other
    // within UMB_WIN; AMBER the four gauges
    [{ key: 'fuel', name: 'Fuel the engines' }, { key: 'umb', name: 'Umbilicals released' }, { key: 'gauges', name: 'Pressure check' }],
    [{ key: 'lox', name: 'Oxygen tank' }, { key: 'frame', name: 'Frame' }, { key: 'feed', name: 'Fuel feed' }],
    [{ key: 'guide', name: 'Guidance' }, { key: 'radio', name: 'Radio' }, { key: 'life', name: 'Life support' }],
  ];
  // the centrifuge, centred on its painting
  // It turns clockwise on screen. The cup takes the ball at eight o'clock,
  // where it is moving up and to the left, the way the loading ramp points;
  // it lets go at ten o'clock, moving up and to the right, at the roof hatch.
  const CF = { hx: 300, hy: 352, A: 175, hubR: 46, room: 2, loadAng: (HP.cfHole ? HP.cfHole.a : 210) * Math.PI / 180, throwAng: 160 * Math.PI / 180, lowAng: K.CF_LOW_ANG * Math.PI / 180 };
  CIRC.push([CF.hx, CF.hy, CF.hubR, POST, -1]);
  CF.load = [CF.hx + Math.cos(CF.loadAng) * CF.A, CF.hy - Math.sin(CF.loadAng) * CF.A];
  // the roof hatch the throw leaves through
  const HATCH = [177, 365];

  // ---------- saucers: the oxygen canisters and the simulator capsule ----------
  // [x, y, capture radius, kick vx, kick vy, kind, room]
  const SAUCERS = [
    // The gym's hangs under the treadmill, the belt its cover (owner, 2026-11-25: "canister a real shot"). Beside the
    // clock it could not be made: 4-12 ms from a cradle, the dumbbells in every line to it. Here it takes the left
    // flipper's steep shot, which used to die on the belt's underside: 60 ms in all from the left cradle (widest 28),
    // 56 from the right (16), harder than the ramp (64 in one window). Its mouth is 14, not 18: at 18 it was easier
    // than the ramp. It kicks out to the right, into the dumbbells.
    { x: 315, y: 2512, cap: 14, kick: [150, 30], kind: 'can', room: 0, noTank: true },
    // every other canister kicks out toward its own wall,
    // (the tank's is the control booth's, at the top of the left bubbles since 2026-11-30: a mission part, lit or not)
    { x: TP.booth[0], y: ROOMS[1].y0 + TP.booth[1], cap: TP.booth[2], kick: TP.booth[3], kind: 'can', room: 1, booth: true, noTank: true, noHood: true, fl: 1 },
    // (the hall's, trio-div 2026-12-08: in off the wall, standing free in the lower centre (HP.canAt); it kicks out
    // down toward the left flipper)
    HP.canAt ? { x: HP.canAt[0], y: HP.canAt[1], cap: 18, kick: [-100, 60], kind: 'can', room: 2 } : { x: 72, y: 470, cap: 18, kick: [-120, 0], kind: 'can', room: 2 },
    // the simulator: the hall's start shot (its mission menu opens while it holds the ball); it fires the ball straight
    // back up the right side into the beacons, so it has no tank over it (that would stop its own throw)
    { x: HP.sim[0], y: ROOMS[2].y0 + HP.sim[1], cap: HP.sim[2], kick: HP.sim[3], kind: 'scoop', room: 2, noTank: true },
    // the rocket's (the grey box): one a room, by a side wall, off its way up
    // (2026-12-02: in its locker, an alcove in the left wall, which is its cover; it passes the ball down a chute under the
    // floor to the left inlane)
    { x: EP.can[0], y: ROOMS[3].y0 + EP.can[1], cap: 18, kick: EP.can[2], kind: 'can', room: 3, noTank: true, noHood: true, chute: true },
    // (the fuel tanks': off the table since 2026-12-02, its lit state the oxygen tap's, on the drain valve)
    { x: -400, y: -1530, cap: 18, kick: [-120, 0], kind: 'can', room: 4 },
    // (the capsule's since 2026-12-02: in its alcove in the left wall under the upper flipper, the alcove its cover)
    { x: CP.can[0], y: ROOMS[5].y0 + CP.can[1], cap: 18, kick: [140, -10], kind: 'can', room: 5, noTank: true, noHood: true },
    // THE TANK's (2026-11-30): the hoist's basket on the waterline (the tank's start shot: it hands the ball straight to the
    // hoist), the capsule's hatch on the floor (it passes the ball up into the basket; nothing over it, the capsule is its
    // cover)
    // (2026-12-01) the gantry's dive hole: it takes a ball rolling over it, down into the glass tank; the airlock, the
    // capsule's hatch at the tank's foot (it holds the ball, then floods: the bubbles carry it up through the water onto the
    // gantry); the tank's two outlets, either side of the capsule, into the drain pipe
    { x: -400, y: ROOMS[1].y0 + 324, cap: 14, kick: [0, 0], kind: 'hole', room: 1, noTank: true, fl: 1 },
    // (pool-div: the airlock is a kickout cup in the open centre, a post behind it as every cup has; the outlets went with the
    // glass tank, off the table keeping their indices)
    { x: TP.airlock[0], y: ROOMS[1].y0 + TP.airlock[1], cap: TP.airlock[2], lip: TP.airLip, kick: TP.airOut, kind: 'airlock', room: 1, noTank: true, noHood: true, fl: 0 },
    { x: -400, y: ROOMS[1].y0 + 557, cap: 14, kick: [0, 0], kind: 'outlet', room: 1, noTank: true, fl: 0, side: 0 },
    { x: -400, y: ROOMS[1].y0 + 557, cap: 14, kick: [0, 0], kind: 'outlet', room: 1, noTank: true, fl: 0, side: 1 },
    // THE GYM's (2026-12-01): the stopwatch's scoop on the finish pier, the running track's end (and a fall from the tank
    // rolling over it): it holds the ball while the mission menu is open, then drops it off the pier into the F I T lanes
    // (gym-div: at the running track's chute's end, under the ceiling at the top right, its only way in the chute and the
    // plunger's tube (floor 3: no ball on any floor rolls into it); it kicks the ball out of the chute's end to the left, over
    // the top into the F I T lanes)
    GP.div ? { x: GP.chute[GP.chute.length - 1][0], y: ROOMS[0].y0 + GP.chute[GP.chute.length - 1][1], cap: 13, kick: [-140, 80], kind: 'watch', room: 0, noTank: true, noHood: true, fl: 3 }
      : { x: GP.watch[0], y: ROOMS[0].y0 + GP.watch[1], cap: GP.watch[2], kick: [0, 150], kind: 'watch', room: 0, noTank: true, fl: 1 },
    // THE ENGINES' VENT STACK (2026-12-02): its hole under the arch at its foot, on the left flipper's long shot; it takes a
    // ball from any side, holds it, and its kicker lifts it inside the stack onto the fuel line's last stretch (the skirt)
    { x: EP.hole[0], y: ROOMS[3].y0 + EP.hole[1], cap: EP.hole[2], kick: [0, 0], kind: 'stack', room: 3, noTank: true, noHood: true, fl: 0 },
  ];
  const WATCH = SAUCERS.length - 2, STACK_HOLE = SAUCERS.length - 1;
  // THE FUEL TANKS' DRAIN VALVE: since option B (2026-12-04) the SINKHOLE in the well's glass (it was the hole inside the
  // hood, 2026-12-02). It takes a ball slower than K.SINK_V from any side, holds it a moment, and the drain line takes it round
  // the spiral well to the right flipper. The oxygen tap rides on it: lit, air. (VDIR, VPER: the old hood's, for the 3D)
  const VDIR = [Math.sin(FP.valve[2] * Math.PI / 180), -Math.cos(FP.valve[2] * Math.PI / 180)], VPER = [-VDIR[1], VDIR[0]];
  SAUCERS.push({ x: FP.sink[0], y: F4(FP.sink[1]), cap: FP.sink[2], kick: [0, 0], kind: 'valve', room: 4, noTank: true, noHood: true, fl: 0 });
  const VALVE = SAUCERS.length - 1; SAUCERS[VALVE].i = VALVE;
  // THE CAPSULE's (2026-12-02): the checklist, at the life support ramp's top on the bay's deck (only the ramp puts the ball
  // in it: it holds it while a mission is chosen, then lets it up into the scrubbers); the vent's hole in the bay's corner
  { const d = [Math.sin(CP.life.a * Math.PI / 180), -Math.cos(CP.life.a * Math.PI / 180)];
    if (CAPB) SAUCERS.push({ x: CPB.airOut[0], y: ROOMS[5].y0 + CPB.airOut[1], cap: 16, kick: CPB.airKick, kind: 'clip', room: 5, noTank: true, noHood: true, fl: 1, air: true });      // (option B: the airlock's hold, on the hull)
    else SAUCERS.push({ x: CP.life.mouth[0] + d[0] * 108, y: ROOMS[5].y0 + CP.life.mouth[1] + d[1] * 108, cap: 16, kick: CP.trio ? CP.trio.co2.kick : [30, -300], kind: 'clip', room: 5, noTank: true, noHood: true, fl: 1 }); }
  const CLIP = SAUCERS.length - 1; SAUCERS[CLIP].i = CLIP;
  if (!CAPB) SAUCERS.push({ x: CP.vent[0], y: ROOMS[5].y0 + CP.vent[1], cap: CP.ventHole, kick: [0, 0], kind: 'vent5', room: 5, noTank: true, noHood: true, fl: 1 });
  const VENT5 = SAUCERS.length - 1; SAUCERS[VENT5].i = VENT5;
  // THE GYM's LOCKER and THE ROPE's KICKER (gym-div, 2026-12-08): the locker a cup on the floor by the chute's inner wall,
  // open at the back as the canister is (a tank behind it wedged a ball against the chute's wall: 4 of 12 stopwatch drops);
  // the kicker in the deck's lowest corner, which every ball on the deck comes to
  let LOCKER = -1, ROPE_K = -1, LAP_K = -1;
  if (GP.div) {
    SAUCERS.push({ x: GP.locker[0], y: ROOMS[0].y0 + GP.locker[1], cap: GP.locker[2], kick: [0, 0], kind: 'locker', room: 0, noTank: true, noHood: true, fl: 0 }); LOCKER = SAUCERS.length - 1;
    // (junction-organic: no rope kicker; the deck empties straight down the ladder. The left ramp is the way up: CHAN)
    if (!GP.chan) { SAUCERS.push({ x: GP.kicker[0], y: ROOMS[0].y0 + GP.kicker[1], cap: GP.kicker[2], kick: [230, -430], kind: 'rope', room: 0, noTank: true, noHood: true, fl: 1 }); ROPE_K = SAUCERS.length - 1; }
    // (pass 3.1) THE PIT: a kickout pocket in the bank at the track's foot, its mouth (44 clear) toward the court; it holds the ball
    // a moment and kicks it back out through its mouth, down onto the right inlane. Each visit runs a lap (LAP 1, 2, 3; the third
    // pays the lap bonus and starts again)
    if (GP.v31) { const Q = GP.v31.pit.saucer; SAUCERS.push({ x: Q[0], y: ROOMS[0].y0 + Q[1], cap: Q[2], kick: K.LAP_KICK, kind: 'lap', room: 0, noTank: true, noHood: true, fl: 0 }); LAP_K = SAUCERS.length - 1; }
  }
  // THE ENGINES' DOME HATCH and FLAME PIT (pad-div, 2026-12-08): the way up's kicker at the dome's foot, on the skirt; the
  // kickout in the open middle, the mission ring round it
  SAUCERS.push({ x: EP.hatch[0], y: ROOMS[3].y0 + EP.hatch[1], cap: EP.hatch[2], kick: K.HATCH_KICK, kind: 'hatch', room: 3, noTank: true, noHood: true, fl: 1 });
  const HATCH_E = SAUCERS.length - 1; SAUCERS[HATCH_E].i = HATCH_E;
  SAUCERS.push({ x: EP.pit[0], y: ROOMS[3].y0 + EP.pit[1], cap: EP.pit[2], kick: [0, 0], kind: 'pit', room: 3, noTank: true, noHood: true, fl: 0 });
  const PIT_E = SAUCERS.length - 1; SAUCERS[PIT_E].i = PIT_E;
  // THE SIM HALL's CENTRIFUGE CUP on the floor (trio-div, 2026-12-08: the way up, in place of the loading ramp): a kickout hole
  // under the cup at its loading point. Lit, it holds the ball until the arm brings the cup round, which takes it and spins
  // (catchBall); resting, it kicks the ball back out into the hall
  const CFCUP = HP.cfHole ? SAUCERS.push({ x: CF.hx + Math.cos(CF.loadAng) * CF.A, y: ROOMS[2].y0 + CF.hy - Math.sin(CF.loadAng) * CF.A, cap: HP.cfHole.cap, kick: HP.cfHole.kick, kind: 'cfcup', room: 2, noTank: true, noHood: true, fl: 0 }) - 1 : -1;
  // THE CAPSULE's DOCKING PORT (trio-div, 2026-12-08: in place of the docking ramp): a kickout hole at the ramp's mouth; it
  // holds the ball, then its kicker under the stowage lane fires it up the left orbit (CP.trio.dport)
  const DPORT = CP.trio ? SAUCERS.push({ x: CP.trio.dport.at[0], y: ROOMS[5].y0 + CP.trio.dport.at[1], cap: CP.trio.dport.cap, kick: [0, -CP.trio.dport.v], kind: 'dport', room: 5, noTank: true, noHood: true, fl: 0 }) - 1 : -1;
  if (DPORT >= 0) SAUCERS[DPORT].i = DPORT;
  // (hall-plinth, 2026-12-11) THE DROGUE in the hall's plinth: it takes only the centrifuge's let-go (letGo, drogueCatch), never a
  // rolling ball (the plinth is a wall to those); this entry is its hold (stepHold). ?jhp=0 (no plinth): none
  const DRG = HP.drogue && HP.cfHole && !(typeof location !== 'undefined' && /[?&]jhp=0(&|$)/.test(location.search)) ? HP.drogue : null;
  const DROGUE = DRG ? SAUCERS.push({ x: DRG.at[0], y: ROOMS[2].y0 + DRG.at[1], cap: 0, kick: [0, 0], kind: 'drogue', room: 2, noTank: true, noHood: true, fl: 1 }) - 1 : -1;
  // THE STATION's holes: each takes the ball and lets it out where the plan's path goes (their missions are the next step).
  // `st7`: held CAN_HOLD, then out at `out` [x, room-local y, vx, vy, floor]. sink: a hole the ball rolls into; else a cup that
  // takes a ball shot up into it. The deck's drain (the gap between its flippers, over the airlock's roof) and the low corner of
  // its lip either side of the pump all come out of the airlock's hatch; the vent comes up through the way-in lid into the left inlane
  if (STATION) { const y0 = ROOMS[6].y0, [ax, ay, ar] = ST7.airlock, AOUT = [ax - 6, ay + ar + 22, -70, 240, 0], st = (x, ly, cap, sink, fl, out, name) => SAUCERS.push({ x, y: y0 + ly, cap, kick: [0, 0], kind: 'st7', name, sink, room: 6, noTank: true, noHood: true, fl, out: [out[0], y0 + out[1], out[2], out[3], out[4]] });
    // (VP23 DECK.md: the three corner holes are gone; the inlanes and tails fence the deck, so the drain between its flippers is
    // its one way off. The ball drops off the lip into the airlock's drum and out of its door: render3d ST7B.ballAt)
    st(ST7.drain[0], ST7.drain[1], ST7.drain[2], true, 1, AOUT, 'deck drain');
    st(ST7.vent[0], ST7.vent[1], 14, true, 0, [ST7.wayIn[0], ST7.wayIn[1], 45, 140, 0], 'vent');
    st(ax, ay + ar + 8, 15, false, 0, AOUT, 'airlock hatch'); }
  // (round 4) THE LANDING HATCH on the capsule's deck, among the jets: room 7's lost ball comes down the tube across the collar
  // and is held here, then popped out among the jets. A 'clip': only that fall puts a ball in it (the last saucer)
  const LANDH = CAPB && CPB.land ? SAUCERS.push({ x: CPB.land[0], y: ROOMS[5].y0 + CPB.land[1], cap: 12, kick: CPB.landKick, kind: 'clip', room: 5, noTank: true, noHood: true, fl: 1, land: true }) - 1 : -1;
  // Each is a cup that faces down: it takes a ball shot up into it, and the
  // tank above it turns away a ball that falls onto it from above.
  SAUCERS.forEach((s, i) => {
    s.i = i; if (s.x < 0) return;      // (one off the table keeps its index and nothing else: the hall's old simulator scoop)
    if (!s.noTank) post(s.x, s.y - 30, 13, false, s.fl);
    // by a side wall, a hood from the wall over the tank, so nothing settles between them
    const R0 = ROOMS[s.room];
    if (s.noHood) return;
    if (s.x - R0.xl < 70) wall([[R0.xl, s.y - 56], [s.x + 10, s.y - 40]], { rad: 3, w: 4, kind: 'hood', fl: s.fl });
    if (R0.xr - s.x < 70) wall([[R0.xr, s.y - 56], [s.x - 10, s.y - 40]], { rad: 3, w: 4, kind: 'hood', fl: s.fl });
  });
  const CANS = SAUCERS.filter((s) => s.kind === 'can');

  DROPS.forEach(([x, y, dx, dy, h0], i) => { const h = GP.v31 && K.WEIGHT_TRIM && WEIGHTS.includes(DROPS[i]) ? h0 - K.WEIGHT_TRIM : h0;      // (K.WEIGHT_TRIM: the rack's notch)
    SEG.push([x - dx * h, y - dy * h, x + dx * h, y + dy * h, DROP, i, 5, BACKSTROKE.includes(DROPS[i]) || SUITB.includes(DROPS[i]) ? 1 : -1]); });
  // (the engines' gauges are drums, not bars: their standups keep their ids and kinds, and the drum is the target, GAUGEC)
  // THE LATCHES (the station's): four standups along the deck's face, the left flipper's shot
  const LATCH7 = [];
  if (STATION) for (const [x, ly, a] of ST7.latches) { const c = Math.cos(a), sn = Math.sin(a); LATCH7.push(STANDS.length); stand(x, ROOMS[6].y0 + ly, c, sn, 11, -sn, c, 'latch7', 4, 0); }
  // (round 4) THE RADIO DISH on the capsule's deck: a standup hung from the antenna, facing the glove (the last stand)
  if (CAPB) { const D = CPB.dish, n = D.n; stand(D.at[0], ROOMS[5].y0 + D.at[1], -n[1], n[0], D.half, n[0], n[1], 'dish', 4, 1); }
  STANDS.forEach(([x, y, dx, dy, h, , , kind, rad, fl], i) => { if (kind === 'gauge' && EP.gaugeR) { CIRC.push([x, y, EP.gaugeR, GAUGEC, i, -1]); return; }
    if (kind === 'star') { CIRC.push([x, y, CP.starR, GAUGEC, i, 0]); return; }
    SEG.push([x - dx * h, y - dy * h, x + dx * h, y + dy * h, STAND, i, rad, fl]); });

  // ============================================================
  // RAISED RAILS: wire ramps the ball rides as a bead, on 3D paths
  // ============================================================
  // A rail is a path [x, y, z]: x and y on the wall, z out from it toward the
  // player. On a rail the ball moves along the path under gravity (straight
  // down the screen, so only the path's own climb in y counts), loses a little
  // to rolling, and is released at the far end. Too slow and it rolls back out
  // of the mouth it went in by. z is what makes a corkscrew a corkscrew.
  const RAILS = [];
  function rail(def) {
    const P3 = resample(def.smooth === false ? def.pts : cat(def.pts, 10), 3);
    // (solid ramps: the climb off the mouth and the drop to the end, K.RAMP_RISE and K.RAMP_DROP across the wall; the
    // plunger's tube runs in its own walled lane, so only its end, where it drops into the gym, is touched)
    const solid = K.SOLID_RAMPS && !def.flat && !def.noSkirt;   // (flat: lifts the ball rides on; noSkirt: the tank's tubes, walled by glass)
    if (solid) {
      const sx = [0]; for (let i = 1; i < P3.length; i++) sx.push(sx[i - 1] + Math.hypot(P3[i][0] - P3[i - 1][0], P3[i][1] - P3[i - 1][1]));
      const Lx = sx[sx.length - 1];
      for (let i = 0; i < P3.length; i++) {
        if (!def.mouth && Lx - sx[i] > K.RAMP_DROP) continue;
        P3[i][2] = Math.max(P3[i][2] || 0, K.RAMP_CLEAR * Math.min(1, def.mouth ? sx[i] / K.RAMP_RISE : 1, def.endHigh ? 1 : (Lx - sx[i]) / K.RAMP_DROP));
      }
    }
    // A RUN-OUT (pass 7, 2026-12-06, def.run: the capsule's docking chute, which lands on the floor). The chute's last drop came
    // straight down to its end, so a ball leaving it was still coming down as it passed under its end flap: its top up to 36.1
    // in the flap's bar's plane, and the bar had to stand 39 high, the room's other flaps 30 to 32. From where it last stands
    // RAMP_CLEAR high (its walled low stretch begins there, lowOut, unchanged) it now eases down onto the floor by `run` from its
    // end, meeting the floor flat, its slope at the top kept: the ball rolls out on the floor under a bar 32 high, as under the
    // room's other low flaps. Its plan (x, y) is unchanged
    if (solid && def.run != null) {
      const sx = [0]; for (let i = 1; i < P3.length; i++) sx.push(sx[i - 1] + Math.hypot(P3[i][0] - P3[i - 1][0], P3[i][1] - P3[i - 1][1]));
      const Lx = sx[sx.length - 1]; let iL = P3.length - 1; while (iL > 0 && !(P3[iL][2] >= K.RAMP_CLEAR)) iL--;
      const D1 = Lx - sx[iL], z1 = P3[iL][2], s1 = (P3[iL - 1][2] - P3[iL + 1][2]) / (sx[iL + 1] - sx[iL - 1]), k = Math.max(0, Math.min(3, s1 * (D1 - def.run) / z1));
      for (let i = iL + 1; i < P3.length; i++) { const u = Math.max(0, Math.min(1, (Lx - sx[i] - def.run) / (D1 - def.run))); P3[i][2] = z1 * ((3 - k) * u * u + (k - 2) * u * u * u); }
    }
    const n = P3.length, X = new Float64Array(n), Y = new Float64Array(n), Z = new Float64Array(n), S = new Float64Array(n);
    for (let i = 0; i < n; i++) { X[i] = P3[i][0]; Y[i] = P3[i][1]; Z[i] = P3[i][2] || 0; if (i) S[i] = S[i - 1] + dist3(P3[i - 1], P3[i]); }
    const r = Object.assign({ id: RAILS.length, n, X, Y, Z, S, L: S[n - 1], pts: P3 }, def);
    r.t0 = tangentAt(P3, 0); r.t1 = tangentAt(P3, n - 1);
    if (def.mouth) {
      const hw = def.mouth, nx = r.t0[1], ny = -r.t0[0];
      r.gate = [[X[0] + nx * hw, Y[0] + ny * hw], [X[0] - nx * hw, Y[0] - ny * hw]];
      // the entrance's side rails (climb's): a ball that misses the mouth hits these
      if (def.side) for (const g of r.gate) { wall([g, [g[0] + r.t0[0] * def.side, g[1] + r.t0[1] * def.side]], { kind: 'ramprail', draw: false, rad: 2 }); post(g[0], g[1], 4); }
    }
    // its low stretches: from the mouth to where it clears a ball on the table (lowIn), and from where it comes back
    // down to its end (lowOut to L). Their sides are solid, skirtW out from the path (the wire cage's hoops; a plastic
    // ramp's walls), beginning SKIRT_S0 past the mouth so a ball crossing the mouth anywhere across it still rides
    r.solid = solid; r.skirtW = def.skirtW || K.R + 4; r.lowIn = 0; r.lowOut = r.L;
    if (solid) {
      if (def.mouth) for (let i = 0; i < n; i++) if (Z[i] >= K.RAMP_CLEAR) { r.lowIn = S[i]; break; }
      for (let i = n - 1; i >= 0; i--) if (Z[i] >= K.RAMP_CLEAR) { r.lowOut = S[i]; break; }
      r.skirtIn = def.skirtIn || Math.max(SKIRT_S0, def.side || 0);     // (skirtIn: the crew couch's walls begin where its mouth's flare ends)
      // (each walled stretch is closed where the ramp clears the table: a ball rolling under the ramp toward its low end
      // meets the ramp's underside there, as it would on a real machine, and never gets in between its sides)
      const across = (sv) => { const a = railSide(r, sv, sv, r.skirtW)[0], b = railSide(r, sv, sv, -r.skirtW)[0]; wall([a, b], { draw: false, rad: 2, id: SKIRT }); };
      if (r.lowIn > r.skirtIn) { for (const sd of [1, -1]) wall(railSide(r, r.skirtIn, r.lowIn, sd * r.skirtW), { draw: false, rad: 2, id: SKIRT }); across(r.lowIn); }
      // (noOut: a ride that ends under the floor, the feed line at the capsule's staging hatch, has no walled low end)
      if (r.lowOut < r.L && !def.noOut) { for (const sd of [1, -1]) wall(railSide(r, r.lowOut, r.L, sd * r.skirtW), { draw: false, rad: 2, id: SKIRT }); across(r.lowOut); }
    }
    RAILS.push(r);
    return r;
  }
  // (a ball crossing the mouth anywhere across it must be clear of the sides' first posts: R + 2 and more, across the
  // wall; 18 along the path, which climbs, was 17 across, and narrowed the pool's way up from 44 ms to 8)
  const SKIRT_S0 = 30, SKIRT = -2;      // (SKIRT: the id a solid ramp's walls carry, so tools can take them away)
  const CHUTE_ID = -11;      // (trio-div: the id a floor chute's walls carry, so tools (a null) can take them away)
  // a line beside a rail's path, off out from it (+ to the path's left as it climbs), between path lengths a and b
  function railSide(r, a, b, off) {
    const out = [], at = (i) => { const j0 = Math.max(0, i - 1), j1 = Math.min(r.n - 1, i + 1), tx = r.X[j1] - r.X[j0], ty = r.Y[j1] - r.Y[j0], l = Math.hypot(tx, ty) || 1; return [r.X[i] + (ty / l) * off, r.Y[i] - (tx / l) * off]; };
    for (let i = 0; i < r.n; i++) if (r.S[i] >= a - 1e-6 && r.S[i] <= b + 1e-6) out.push(at(i));
    if (out.length >= 2 || a !== b) return out.length >= 2 ? out : [at(0), at(r.n - 1)];
    let k = 0; while (k < r.n - 1 && r.S[k] < a) k++;
    return [at(k)];
  }
  // a corkscrew: turns round a vertical axis at x = cx, rising from y0 to y1, z swinging out toward the player (a
  // negative rad turns it the other way round; until 2026-11-30 it also swung the pool's down INTO the table, the
  // same path length, so the ride is the same)
  function corkscrew(cx, y0, y1, rad, turns, z0, a0, n) {
    const out = [];
    for (let k = 0; k <= n; k++) { const t = k / n, a = (a0 || 0) + t * turns * Math.PI * 2; out.push([cx + Math.sin(a) * rad, y0 + (y1 - y0) * t, z0 + Math.abs(rad) * (1 - Math.cos(a))]); }
    return out;
  }
  // the plunger lane: up the gym's right edge in a clear tube, over the ropes, and down into the gym
  // (2026-12-01: up onto the gym's balcony, over the running track's corner: it hands the ball to the track's last stretch)
  // (gym-div, 2026-12-08: up the right edge and over the top-right corner, down into the stopwatch at the chute's end: the
  // ball comes out of it, as before, into the F I T lanes, and the menu opens on the way, as it did on the balcony)
  // (pass 3.1: the drawing's tube, up the bank (the ball 15 over the floor, as the plunger's lane) and round over the bank's head,
  // easing down into the stopwatch at its bezel)
  // (2026-12-27, the owner's drawing over the gym's top right corner: "the launch track should also merge with the running track"; and
  // of the first pass: "looks like a patch job, it needs to look professionally done and beautiful") THE LAUNCH LANE: two more lanes of the
  // running track, open from the plunger up, level with the track all the way (no hop onto a tube's floor), round one curve
  // and into the track's last stretch, both out through the one flap. LANE.outer is its outer kerb's face (render3d draws it): 16.3 from
  // the ball's line up the wall, easing out to the flap's post
  const LANE = GP.div && GP.v31 ? (() => {
    const line = [[580, 176], [579.8, 158], [578, 138], [573.5, 117], [565.5, 97.5], [553.5, 80.5], [538, 67], [520, 57], [501, 50.5], [484, 47.2], [468.6, 45.5]];
    const C = resample(cat([[580, 212], [580, 194]].concat(line), 12), 4), outer = [];
    for (let i = 0; i < C.length; i++) { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), u = i / (C.length - 1), d = 16.3 + 6.3 * u * u * u;
      outer.push([Math.min(596.3, C[i][0] - (b[1] - a[1]) / l * d), C[i][1] + (b[0] - a[0]) / l * d]); }
    return { y0: 212, join: 122, line, outer: outer.reverse() }; })() : null;
  const TUBE = LANE ? rail({ name: 'tube', smooth: true, skirtW: 21, noSkirt: true, pts: GP.v31.tubeFoot.filter((p) => p[1] > 772).map(([x, y]) => [x, ROOMS[0].y0 + y, 0])
      .concat(GP.v31.tube.filter((p) => p[1] > 204).map(([x, y]) => [580, ROOMS[0].y0 + y, 0]), LANE.line.map(([x, y]) => [x, ROOMS[0].y0 + y, 0])) })
    : GP.div ? rail({ name: 'tube', smooth: true, skirtW: 21, noSkirt: true, pts: [[580, 2962, 15], [580, 2700, 15], [580, 2280, 15], [580, 2110, 18], [579, 2062, 32], [574, 2032, 50], [562, 2014, 62], [544, 2008, 66], [524, 2014, 62], [506, 2026, 50], [490, 2038, 32], [478, 2044, 16], [468, 2046, 4]] })
    : rail({ name: 'tube', smooth: true, skirtW: 21, pts: [[580, 2962, 15], [580, 2700, 15], [580, 2280, 15], [579, 2170, 22], [576, 2110, 40], [566, 2064, 62], [548, 2040, 70], [528, 2036, 70], [510, 2046, 66]] });
  // gym neck to the pool: a corkscrew up the left edge, into the pool through its wall, below the left vent
  // Its first stretch is a long plastic ramp, a bridge from a mouth mid-room on the right flipper's
  // shot, rising over the painting and the treadmill's end, bowing out and sweeping back into the
  // neck, then the chrome corkscrew.
  // The climb in y from the flipper to the pool is the same as before; the ramp rides it on a rail.
  // (2026-12-01, the gym as a building: one sweep up over the vault, then THE LOOP, once round above it, climbing, the
  // corkscrew that stood outside the room brought in where the player sees it; then up and out into the tank, ending where
  // the corkscrew let the ball out)
  const G0 = (pts) => pts.map(([x, ly, z]) => [x, ROOMS[0].y0 + ly, z]);
  { const q = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search).get('gymway') : typeof process !== 'undefined' && process.env ? process.env.GYMWAY : null; if (q) GP.way = q; }
  const LOOPG = []; for (let a = 15; a <= 360; a += 15) { const r = a * Math.PI / 180; LOOPG.push([GP.loop.cx + GP.loop.r * Math.cos(r), GP.loop.cy - GP.loop.r * Math.sin(r), GP.climb[GP.climb.length - 1][2] + GP.loop.rise * a / 360]); }
  // (gym-1 model: the way past the bridge, GP.way; loopS[0] where the bridge ends (its rolling loss stops), loopS[1] where the
  // lift takes over: the loop's end, or the beam's crest)
  const WAYG = GP.way === 'beam' ? GP.beam.concat(GP.rope) : GP.way === 'ring' ? LOOPG.concat(GP.ringRope, GP.rope.slice(1)) : LOOPG.concat(GP.climbOut);
  // (gym-div, 2026-12-08) THE CLIMBING RAMP, short: from today's mouth straight up onto the deck, its end high (it lets the
  // ball out onto the deck, floor 1); its rolling loss all the way (RAMP_FRIC_G: loopS both at its end). No gate stands across
  // its mouth any more: the way up is the rope's kicker on the deck, lit or dark
  const RAMP_G = GP.div ? rail({ name: 'rampG', mouth: K.RAMP_MOUTH, side: GP.v31 ? 0 : 36, skirtW: 34, fl0: 0, fl1: 1, endHigh: true, pts: G0(GP.ramp) })
    : rail({ name: 'rampG', mouth: K.RAMP_MOUTH, side: 36, skirtW: 34, pts: G0(GP.climb.concat(WAYG)) });
  RAMP_G.loopS = [0, 0];
  if (GP.div) RAMP_G.loopS = [RAMP_G.L + 1, RAMP_G.L + 1];
  if (GP.div && GP.v31) RAMP_G.sideW = 44;      // (pass 3.1: its sides are the frame's lips, their outer faces 42-46 out)
  else { const e = GP.climb[GP.climb.length - 1]; let i = 0; while (i < RAMP_G.n - 1 && Math.hypot(RAMP_G.X[i] - e[0], RAMP_G.Y[i] - ROOMS[0].y0 - e[1]) > 2) i++; RAMP_G.loopS[0] = RAMP_G.S[i]; RAMP_G.loopS[1] = RAMP_G.S[i] + 2 * Math.PI * GP.loop.r;
    if (GP.way === 'beam') { const c = GP.beam[GP.beam.length - 1]; let j = i; while (j < RAMP_G.n - 1 && Math.hypot(RAMP_G.X[j] - c[0], RAMP_G.Y[j] - ROOMS[0].y0 - c[1]) > 2) j++; RAMP_G.loopS[1] = RAMP_G.S[j]; } }
  // THE ROPE (gym-div): the kicker's climber hauls the ball up it at his own pace (a chain: flat, CLIMB_LIFT), out of the gym
  // into the tank; THE LADDER LANE: down the left wall off the deck into the left inlane (it rolls; its rungs slow it, LADDER_FRIC)
  const ROPE = GP.div ? rail({ name: 'rope', flat: true, lift: K.CLIMB_LIFT, fl0: 1, fl1: 0, noSkirt: true, pts: G0(GP.ropeW) }) : null;
  const LADDER = GP.div ? rail({ name: 'ladder', fl0: 1, fl1: 0, noSkirt: true, pts: G0(GP.ladder) }) : null;
  // THE LEFT RAMP (junction-organic): a solid ramp from its mouth on the gym floor to the hatch in the pool's landing; it hands
  // the ball to the rope's old run under the pool's floor at ropeS (the hatch's well), which lifts it at CLIMB_LIFT to the lid
  const CHAN = GP.div && GP.chan ? rail({ name: 'chan', mouth: GP.chan.hw0, skirtW: GP.chan.hw1 + GP.chan.wall, fl0: 0, fl1: 0, endHigh: true, noOut: true, pts: G0(GP.chan.pts) }) : null;
  if (CHAN) {
    CHAN.rk = -1; CHAN.ropeS = railNear(ROPE, CHAN.X[CHAN.n - 1], CHAN.Y[CHAN.n - 1]);
    // its body's half width at s (the drawing's: the mouth's hw0 eased to hw1), its walls' outer faces wall past it
    CHAN.hwAt = (s) => { const t = Math.max(0, Math.min(1, s / GP.chan.taper)); return GP.chan.hw0 + (GP.chan.hw1 - GP.chan.hw0) * t * t * (3 - 2 * t); };
    // the bay above the mouth is the channel's now: its padded body fills it from the wall bars' face to the climbing ramp's left
    // lip, so the mouth's line closes the bay, on from each end of the gate to the face and to the lip (26 each). (Walls along its flared
    // sides left pockets between them and the bay's faces where balls came to rest: rules test, 11 nudges)
    { const [a, b] = CHAN.gate, ux = (b[0] - a[0]) / Math.hypot(b[0] - a[0], b[1] - a[1]), uy = (b[1] - a[1]) / Math.hypot(b[0] - a[0], b[1] - a[1]);
      wall([[a[0] - ux * 26, a[1] - uy * 26], a], { draw: false, rad: 2, fl: 0 }); wall([b, [b[0] + ux * 26, b[1] + uy * 26]], { draw: false, rad: 2, fl: 0 });
      post(a[0], a[1], 3, false, 0); post(b[0], b[1], 3, false, 0); }
    // its chrome posts (drawn only: the floor under it, past the mouth, is out of a ball's reach), each side every 55 from 30
    CHAN.posts = [];
    for (let sv = 30; sv < CHAN.L - 20; sv += 55) { const p = railPos(CHAN, sv), i = p[3], tx = CHAN.X[i + 1] - CHAN.X[i], ty = CHAN.Y[i + 1] - CHAN.Y[i], l = Math.hypot(tx, ty) || 1;
      if (sv <= CHAN.lowIn || p[1] < ROOMS[0].y0 + 440) continue;
      for (const sd of [1, -1]) { const o = sd * (CHAN.hwAt(sv) + 3.5); CHAN.posts.push([p[0] + (ty / l) * o, p[1] - (tx / l) * o, p[2]]); } }
  }
  if (GP.div) { ROPE.rk = -1; LADDER.rk = -1; }
  // THE RUNNING TRACK (the gym's start shot): off the left flipper up onto the balcony, to the stopwatch on the pier
  // (gym-div: a chute on the floor, flat (no climb over the table) and walled (GYM below), up the right wall to the stopwatch)
  const TRACK = GP.div ? rail({ name: 'track', mouth: GP.trackMouth, side: GP.v31 ? 0 : 30, fl0: 0, fl1: 0, flat: true, pts: G0(GP.chute) })
    : rail({ name: 'track', mouth: GP.trackMouth, side: 30, skirtW: 30, fl0: 0, fl1: 1, pts: G0(GP.track) });
  // where the plunger's tube hands the ball over: the track's point nearest the tube's end
  TRACK.joinS = (() => { let b = 0, bd = 1e9; for (let i = 0; i < TRACK.n; i++) { const d = Math.hypot(TRACK.X[i] - TUBE.X[TUBE.n - 1], TRACK.Y[i] - TUBE.Y[TUBE.n - 1]); if (d < bd) { bd = d; b = i; } } return TRACK.S[b]; })();
  // pool neck to the simulator hall: up the right edge, a corkscrew the other way, into the hall's right entry lane
  // (2026-12-01: it starts at the escape hatch, at the top of the right bubble tube, on the gantry's level; the tube hands
  // the ball to it while the hatch is open, so it has no mouth of its own)
  // (2026-12-01, the hall as a building: the corkscrew that hung outside the table is gone; the line runs on under the
  // hall's floor and the ball comes up through a hatch over the right inlane, heading as the corkscrew let it out)
  const RAMP_P = rail({ name: 'rampP', lift: 560, fl0: 1, fl1: 0, noSkirt: true, pts: [[546, 1140, 46], [546, 1090, 48], [545, 1040, 48], [544, 992, 30],
    [540, 900, -24], [530, 800, -30], [516, 742, -22], [505, 708, -8], [HP.hatch[0], HP.hatch[1], 0]] });
  // the loading ramp: up through the screens to the centrifuge's loading point
  // (2026-12-01: its path as before, the shot unchanged; it climbs high, to the cup, which swings over everything on the
  // floor, and its end overhangs the cup's rim)
  // (trio-div: with the centrifuge's cup a hole in the floor (HP.cfHole) the loading ramp is off the table, its index kept, as
  // the old simulator scoop's is)
  const LOAD = rail({ name: 'load', mouth: 26, skirtW: 33, pts: [[255, 625, 0], [232, 586, 16], [196, 524, 48], [166, 472, 88], [CF.load[0] + 2, CF.load[1] + 3, 112]].map(([x, y, z]) => [HP.cfHole ? x - 1400 : x, y, z]) });
  // THE ROCKET's ways up (the grey box, 2026-11-29): pumped lines (R_LIFT, the tank's bubble line), each from a mouth
  // where the gym's ramp has its, on the right flipper's shot up and to the left (the fuel tanks' mirrored, on the
  // left flipper's), up the room's side and through the ceiling into the room above. The capsule's is the ORBIT: a loop
  // round the window and the Earth in it.
  const RY = (r, ly) => ROOMS[r].y0 + ly;
  // THE ENGINES' LOX LINE (2026-12-02, the engines as a building): the old way up's mouth turned 13 degrees to face the right
  // flipper, then one sweep up the left side to its FORK over the skirt's left end, and on (after liftoff) over the dome and
  // in along the hatch's axis. The mouth always takes the ball (the gate across it went: shut, it stood square in the right
  // flipper's main shot and threw the ball straight back down the middle); the fork is the gate now. Before liftoff it turns
  // the ball DOWN onto the skirt (LOX_DOWN). Through the hatch the ball rides on inside the tank (RAMP_E2, the old line's
  // last stretch in the fuel tanks, where that room lets it in).
  // (pad-div, 2026-12-08: CUT SHORT, onto the skirt at the column's foot (fl1: 1); its end lets the ball go straight up the
  // column to the dome hatch, the way up. The fork, its down branch and the run over the dome went)
  const RAMP_E = rail({ name: 'rampE', mouth: EP.wayMouth, lift: K.R_LIFT, fl0: 0, fl1: 1, pts: EP.lox.map(([x, ly, z]) => [x, RY(3, ly), z]) });
  // (engines build, 2026-12-07, THE LOX LINE's MOUTH FLARES, the owner's "mouths flare": the ramp's walls (the skirt's, from
  // skirtIn) run back toward the mouth and out to its full width, an S, from flareS on, where their rounded ends stand clear of
  // every ball crossing the mouth (a ball's radius and the wall's from the mouth's line): the mouth takes what it took. The
  // channel's walls are drawn on them. Before, the channel began square 6 short of the skirt's walls, with nothing there in
  // the physics: a ball crossing the mouth's end sideways stood 6.2 into it (engines-1, the masher))
  // (22:50, the same day: flareS is a length along the path, and the path climbs as it leaves the mouth, so at R + 2 along it
  // the walls' ends stood only 14.1 in plan past the mouth's line, and a ball still on the table, coming at the mouth at an
  // angle, met an end before it crossed into the ride: of 1,002 flips from the two cradles, 204 rode the LOX line without the
  // flare and 142 with it (tools: loxentry.js), and the robots' Umbilicals fell from 59% to 40%. Now flareS is the first
  // whole length where every point of both walls stands R + 3 in plan past the mouth's line: no ball can touch them before
  // it rides)
  // (23:15, the same day: not so for a FAST ball at the mouth's edge. A step moves it up to VMAX / HZ (6.25) and the walls collide
  // before the mouth looks, so a ball crossing the line near the mouth's end could meet a wall's end in the very step it crossed,
  // be turned back, and not ride: 23 of the 26 flips the port's LOX line took and this one did not (loxdiv.js). preGate: the
  // mouth judges the step by where the ball was BEFORE that step's collisions, as it did when the ramp had no flare)
  // (2026-12-08, engines' second pass: the walls open to 24 from the path, not to the mouth's full 30. Opened to 30 their
  // outsides stood on floor the model left open beside its square start, and a ball going up just right of the mouth hit the
  // end of the right-hand wall: 517 touches in 15 of the aimer's games, its lift-off 45% against the model's 58% (flaretouch.js);
  // at 24, 56.7%. Of 1,002 cradle flips the mouth takes 203 (the model's took 204: 201 of those and 2 it did not), and the floor
  // (render3d) stops at the walls)
  { const r = RAMP_E, sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    r.flareTo = 24; r.flareS = K.R + 2; r.flareW = (sv) => r.skirtW + (r.flareTo - r.skirtW) * (1 - sst(r.flareS, r.skirtIn, sv));
    // (a point off the path at s, as railSide's but between its samples)
    r.sideAt = (sv, off) => { const p = railPos(r, sv), a = railPos(r, Math.max(0, sv - 1)), b = railPos(r, Math.min(r.L, sv + 1)), tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [p[0] + (ty / l) * off, p[1] - (tx / l) * off]; };
    const [g0, g1] = r.gate, gx = g1[0] - g0[0], gy = g1[1] - g0[1], gl = Math.hypot(gx, gy), cr = (p) => ((p[0] - g0[0]) * gy - (p[1] - g0[1]) * gx) / gl;
    const sg = Math.sign(cr(r.sideAt(r.skirtIn, 0))), clear = () => [1, -1].every((sd) => { for (let sv = r.flareS; sv <= r.skirtIn + 1e-6; sv += 0.5) if (sg * cr(r.sideAt(sv, sd * r.flareW(sv))) < K.R + 3) return false; return true; });
    while (r.flareS < r.skirtIn - 4 && !clear()) r.flareS += 1;
    for (const sd of [1, -1]) { const C = []; for (let sv = r.flareS; sv <= r.skirtIn + 1e-6; sv += 1) C.push(r.sideAt(sv, sd * r.flareW(sv))); wall(C, { fl: 0, draw: false, rad: 2, id: SKIRT }); }
    r.preGate = true; }
  // (2026-12-02, the fuel tanks as a building: from the tank's inside on under the fuel tanks' floor, up through a hatch at the
  // top of the left inlane: the left flipper)
  // (pad-div: from the dome hatch, at the dome's foot over lane I, in under the dome to where it went before)
  const RAMP_E2 = rail({ name: 'rampE2', flat: true, lift: K.PIPE_V, fl0: 0, fl1: 0, pts: [[EP.hatch[0], RY(3, EP.hatch[1]), 0], [196, RY(3, 74), -14], [178, RY(3, 46), -22], [148, RY(3, 20), -22], [116, RY(3, 4), -22], [104, RY(4, 996), -20], [102, RY(4, 930), -22], [100, RY(4, 840), -22], [100, RY(4, 760), -22], [100, RY(4, 712), -10], [FP.wayIn[0], RY(4, FP.wayIn[1]), 0]] });
  // THE FUEL TANKS' FEED LINE (2026-12-02): the way up, off the left flipper, up the right side into the riser. At the riser's
  // top its diverter turns the ball out onto the deck (FEED_DOWN) until the separation is armed; then on up through the ring:
  // staging (the capsule's way in as before)
  // (trio-div, 2026-12-08: from the mouth up the floor chute to the kicker's cup at z 0; straight up out of the cup to 68, a
  // quarter round of 12 over into the girder's channel at its own height there (83.9), then the line as it was, from y 182.9)
  const FEEDPTS = (() => { const C = FP.kickCup, o = FP.feed.filter((p) => p[1] > C[1] + 1).map(([x, ly]) => [x, ly, 0]);
    o.push([C[0], C[1], 0]); for (let z = 4; z <= 68; z += 4) o.push([C[0], C[1], z]);
    for (let k = 0; k <= 8; k++) { const a = Math.PI / 2 * k / 8; o.push([+(C[0] + (528.95 - C[0]) * k / 8).toFixed(3), +(C[1] - 12 + 12 * Math.cos(a)).toFixed(3), +(71.9 + 12 * Math.sin(a)).toFixed(3)]); }
    return o.concat(FP.feed.filter((p) => p[1] < 182.9)); })();
  const RAMP_T = rail({ name: 'rampT', mouth: FP.feedMouth, side: 24, flat: true, fl0: 0, fl1: 0, pts: FEEDPTS.map(([x, ly, z]) => [x, RY(4, ly), z]).concat([[530, RY(4, 10), 112],
    // (2026-12-02, the capsule as a building: on up into the capsule, down under its floor, and up out of THE STAGING HATCH in
    // the middle of the cabin, where the painting has its grille)
    [526, RY(5, 984), 74], [514, RY(5, 962), 24], [492, RY(5, 940), -22], [420, RY(5, 880), -22], [342, RY(5, 800), -22],
    [306, RY(5, 748), -18], [300, RY(5, 722), -8], [CP.hatch[0], RY(5, CP.hatch[1]), 0]]), noOut: true });
  // THE STATION's RIDES: the pump (a lift up its spiral, out onto the deck into S U N), the gangway (one sweep from the floor up
  // the right side, its end the deck's own surface: out onto the deck going up into J E T; a ball rolling into its end from the
  // deck rides it down, gwTop), the docking ramp (on the deck, up into the iris; shut, the ball rolls back). All flat: their
  // heights are the plan's, their sides the walls built with the deck
  // (build 3, v10 note 9: the pump's ride goes on from the spiral's top through the door, up the glass column, twice round the
  // crown and down the chute onto the deck by the left wall. Each stretch at its own speed: the spiral as before, the column
  // quick, the whirl slow enough to watch, the chute quick; the whole ride about 3 s)
  const PUMP7 = STATION ? rail({ name: 'pump7', flat: true, lift: K.PUMP_V, mouth: ST7.flares.pump[6] / 2, preGate: true, fl0: 0, fl1: 1, pts: ST7.SP.concat(ST7.CROWN, ST7.CH).map(([x, ly, z]) => [x, ROOMS[6].y0 + ly, z]) }) : null;
  if (STATION) { const r = PUMP7, y0 = ROOMS[6].y0, near = (p, s0 = 0) => { let b = 0, bd = 1e18; for (let i = 0; i < r.n; i++) { if (r.S[i] < s0) continue; const d = (r.X[i] - p[0]) ** 2 + (r.Y[i] - y0 - p[1]) ** 2 + (r.Z[i] - p[2]) ** 2; if (d < bd) { bd = d; b = i; } } return r.S[b]; };
    const C = ST7.CROWN, sDoor = near(ST7.SP[ST7.SP.length - 1]), sTop = near(C[11]), sOut = near(C[C.length - 1], sTop + 200);
    r.sects = { door: sDoor, top: sTop, out: sOut }; r.liftAt = (s) => (s < sDoor ? K.PUMP_V : s < sTop ? 300 : s < sOut ? 330 : 560); }
  const GANGWAY = STATION ? rail({ name: 'gangway', flat: true, mouth: 25, fl0: 0, fl1: 1, pts: ST7.GW.map(([x, ly], i) => [x, ROOMS[6].y0 + ly, ST7.GZ[i]]) }) : null;
  // (pass G) THE DOCKING PORT, sunk into the deck: no ramp. Its tube lies on the deck, its mouth's floor the deck's own; the hull's
  // wall (the port's outline) stands across it, the iris its face. Open (hard docked, the docking running; or &irisopen=1), a ball
  // rolling up into the mouth (its gate line 46 in front of the iris, 16 either side of the middle) rolls straight in on the deck's
  // level, eased to the middle before the mouth, and is taken in (RIDE_V) from just inside it; shut, the gate is not there and the
  // ball meets the iris (the wall). Its end: BOARD (st7Board), or with only the test switch on, it rolls back out
  const PORT7 = STATION ? rail({ name: 'port7', flat: true, mouth: ST7.pmouth.hw, fl0: 1, fl1: 1, smooth: false, pts: [[ST7.port.x, ST7.pmouth.y, ST7.DZ], [ST7.port.x, 150, ST7.DZ], [ST7.port.x, 128, ST7.DZ], [ST7.port.x, ST7.ride[0][1], ST7.DZ]].map(([x, ly, z]) => [x, ROOMS[6].y0 + ly, z]) }) : null;
  if (PORT7) PORT7.liftAt = (s, w) => (s >= ST7.pmouth.take && w.g.S7 && w.g.S7.hard && w.g.S7.dock === 'run' ? S7K.RIDE_V : 0);
  const portOpen7 = (w) => !!(w.g.S7 && w.g.S7.ap >= 1 && ((w.g.S7.hard && w.g.S7.dock === 'run') || w.g.iris7));      // (owner notes 3: a wall until the aperture is FULLY open)
  // (build 3) THE RIDE HOME: from the docking ramp's top through the iris, into the hull and along its front behind a glass strip
  // past the six badges, to the gym's end (its line just inside the hull's skin: ST7.ride)
  const RIDE7 = STATION ? rail({ name: 'ride7', flat: true, lift: S7K.GETAWAY_V,      // (pass H: the getaway, slower, so the blasts can chase it)
    fl0: 1, fl1: 1, pts: ST7.ride.map(([x, ly, z]) => [x, ROOMS[6].y0 + ly, z]) }) : null;
  if (STATION) { const r = GANGWAY, e = r.n - 1, nx = r.t1[1], ny = -r.t1[0], hw = 27, ox = r.X[e] + r.t1[0] * (K.R + 1), oy = r.Y[e] + r.t1[1] * (K.R + 1); r.top = [[ox + nx * hw, oy + ny * hw], [ox - nx * hw, oy - ny * hw]]; }
  RAMP_T.forkS = (() => { let b = 0, bd = 1e9; for (let i = 0; i < RAMP_T.n; i++) { const d = Math.hypot(RAMP_T.X[i] - FP.fork[0], RAMP_T.Y[i] - RY(4, FP.fork[1])); if (d < bd) { bd = d; b = i; } } return RAMP_T.S[b]; })();
  // (the kicker's cup: where it holds the ball; on the floor before it, no lift; from it on, the riser's pumped line as before.
  // lowIn: the ball is on the floor, in its chute, up to the cup)
  RAMP_T.kickS = (() => { let b = 0, bd = 1e9; for (let i = 0; i < RAMP_T.n; i++) { const d = Math.hypot(RAMP_T.X[i] - FP.kickCup[0], RAMP_T.Y[i] - RY(4, FP.kickCup[1]), RAMP_T.Z[i]); if (d < bd) { bd = d; b = i; } } return RAMP_T.S[b]; })();
  RAMP_T.liftAt = (s) => (s >= RAMP_T.kickS ? K.R_LIFT : 0);
  RAMP_T.lowIn = RAMP_T.kickS; RAMP_T.chute = true;
  const FEED_DOWN = rail({ name: 'feedDown', lift: K.R_LIFT, noSkirt: true, fl0: 1, fl1: 1, pts: FP.feedDown.map(([x, ly, z]) => [x, RY(4, ly), z]) });
  // THE PUMP (the fuel tanks' start shot): a chain from its intake, up the trough into its drum (it holds the ball there,
  // holdS, while a mission is chosen), then the helix round the tank and the exit onto the deck
  const PUMP = rail({ name: 'pump', flat: true, lift: K.PUMP_V, mouth: FP.pumpHalf, fl0: 0, fl1: 1, pts: FP.pump.map(([x, ly, z]) => [x, RY(4, ly), z]) });
  PUMP.holdS = (() => { let b = 0, bd = 1e9; for (let i = 0; i < PUMP.n; i++) { const d = Math.hypot(PUMP.X[i] - FP.pumpHold[0], PUMP.Y[i] - RY(4, FP.pumpHold[1])); if (d < bd) { bd = d; b = i; } } return PUMP.S[b]; })();
  // THE SPILLWAY (the deck's lowest corner, down a chute into the drain valve's back) and THE DRAIN LINE (from the valve's
  // hole under the floor, round the sump, up through the hatch over the right inlane)
  const SPILLW = rail({ name: 'spillway', flat: true, lift: K.SPILL_V, fl0: 1, fl1: 0, pts: FP.spillway.map(([x, ly, z]) => [x, RY(4, ly), z]) });
  const DRAINL = rail({ name: 'drainLine', flat: true, lift: K.PIPE_V, fl0: 0, fl1: 0, pts: FP.drain.map(([x, ly, z]) => [x, RY(4, ly), z]) });
  // THE ORBIT (2026-12-05, through the window): off the right flipper through the narrow GO gate, along the trough, down
  // through the iris and round the window's well on the shelf to the kicker (holdS), then out and up the exit's shaft to the
  // floor (the win, the Orbit exam's last step, stops at the kicker). A pumped line at its own speeds (liftAt): R_LIFT in the
  // trough, ORBIT_V round the shelf, KICK_V once kicked
  const RAMP_O = (() => { const O = CP.orbit, d = ORB.d, M = O.mouth, Y = (ly) => RY(5, ly), T = O.trough, at = (s, z) => [M[0] + d[0] * s, Y(M[1] + d[1] * s), z];
    // (r5, note 3: the mouth a flush hole: the ball drops in at once, then runs under the glass, its top 4 under it, to the iris)
    const P = CAPB && CPB.lanes ? [at(0, 0), at(10, -3), at(22, -14), at(34, -19), at(ORB.sI * 0.55, -19), at(ORB.sI - 10, -19), at(ORB.sI, -20), at(ORB.sI, O.z0 + 2.5)]
      : [at(0, 0), at(30, 0), at(50, -T * 0.6), at(70, -T), at(ORB.sI * 0.55, -T), at(ORB.sI - 10, -T), at(ORB.sI, -T - 1), at(ORB.sI, O.z0 + 2.5)];
    // the port: under the floor and through the well's wall onto the shelf, turning the way it runs (2026-12-05: the throat
    // drops the ball deep enough first that all of it passes under the bowl's floor, its top 5 under it, never through it)
    for (const [r, a, z] of [[178, ORB.aI - 4, O.z0 + 2], [160, ORB.aI - 10, O.z0 + 1.2], [145, ORB.aI - 16, O.z0 + 0.5]]) { const q = ORB.pol(r, a, z); P.push([q[0], Y(q[1]), z]); }
    for (let ph = 0; ; ph = Math.min(ORB.span, ph + 10)) { const q = ORB.shelfAt(ph); P.push([q[0], Y(q[1]), q[2]]); if (ph >= ORB.span) break; }
    // out: through the wall's lower port to under the exit, up its shaft to the floor
    for (const [r, z] of [[150, ORB.zEnd + 0.5], [168, ORB.zEnd + 3], [O.rOut, ORB.zEnd + 10], [O.rOut, -40], [O.rOut, -12], [O.rOut, 0]]) { const q = ORB.pol(r, O.aOut, z); P.push([q[0], Y(q[1]), z]); }
    const r = rail({ name: 'orbit', mouth: O.half, side: 30, flat: true, lift: K.R_LIFT, fl0: 0, fl1: 0, pts: P });
    const near = (q) => { let bI = 0, bd = 1e9; for (let i = 0; i < r.n; i++) { const dd = Math.hypot(r.X[i] - q[0], r.Y[i] - q[1], r.Z[i] - q[2]); if (dd < bd) { bd = dd; bI = i; } } return r.S[bI]; };
    const kq = ORB.shelfAt(ORB.span); r.holdS = near([kq[0], Y(kq[1]), kq[2]]);
    const sq = ORB.shelfAt(0); r.shelfS = near([sq[0], Y(sq[1]), sq[2]]);
    r.dropS = near(at(ORB.sI, -T - 1));
    r.liftAt = (s, w) => (s < r.dropS ? K.R_LIFT : s <= r.holdS + 0.01 || !w.kickDone ? K.ORBIT_V : K.KICK_V);
    return r; })();
  // its trough's curbs: a free ball on the floor meets them along both sides of the lane, round the iris at its end, and
  // never rolls into it (the mouth, behind the GO gate, is its only way in)
  // (the lane HW either side; at its end a round bowl, its curb BOWL round the iris, so the iris lies in a floor of its own)
  { const d = ORB.d, M = CP.orbit.mouth, HW = CP.orbit.half, BOWL = CP.orbit.bowl, I = ORB.I, Y = (ly) => RY(5, ly), nx = -d[1], ny = d[0], C = [];
    const sB = ORB.sI - Math.sqrt(BOWL * BOWL - HW * HW), P = (s, u) => [M[0] + d[0] * s + nx * u, Y(M[1] + d[1] * s + ny * u)];
    if (CP.rb && !(CAPB && CPB.lanes)) {      // (the rebuild: the drawn edge, its sides straight from the mouth into the bowl; from 30 up the lane, as before)
      // (r5: the cabin's own floor has no drawn lane; the curbs the trough's own, round its glass)
      const Gd = CP.rb.go, sOf = (p) => (p[0] - M[0]) * d[0] + (p[1] - M[1]) * d[1], k0 = Gd.findIndex((p) => sOf(p) < 30);
      for (const p of Gd.slice(k0).concat(Gd.slice(0, k0))) if (sOf(p) >= 30) C.push([p[0], Y(p[1])]);
    } else {
    for (let s = 30; s < sB; s += 12) C.push(P(s, HW)); C.push(P(sB, HW));
    const f0 = Math.atan2(HW, sB - ORB.sI); for (let k = 0; k <= 24; k++) { const f = f0 - k * 2 * f0 / 24; C.push(P(ORB.sI + Math.cos(f) * BOWL, Math.sin(f) * BOWL)); }
    for (let s = sB; s > 31; s -= 12) C.push(P(s, -HW));
    C.push(P(30, -HW)); }
    wall(C, { kind: 'curb5', draw: false, rad: 3 }); ORB.curb = C.map(([x, y]) => [x, y - ROOMS[5].y0]); }
  // THE LIFE SUPPORT RAMP (the capsule's start shot): off the left flipper, up onto the bay's deck to the checklist; THE VENT's
  // wire: from the hole in the bay's corner down the right wall into the right inlane
  const LIFE = (() => { const L = CP.life, d = [Math.sin(L.a * Math.PI / 180), -Math.cos(L.a * Math.PI / 180)], M = L.mouth, Y = (ly) => RY(5, ly);
    if (CAPB) return rail({ name: 'life', mouth: CP.rb.couch.half, skirtIn: L.flareL, skirtW: 24, fl0: 0, fl1: 1, pts: CPB.life.map(([x, ly, z]) => [x, Y(ly), z]) });      // (option B: into the airlock)
    return rail({ name: 'life', mouth: CP.rb ? CP.rb.couch.half : L.half, skirtIn: L.flareL, skirtW: 24, fl0: 0, fl1: 1, pts: [[M[0], Y(M[1]), 0], [M[0] + d[0] * 30, Y(M[1] + d[1] * 30), 19], [M[0] + d[0] * 60, Y(M[1] + d[1] * 60), 39], [M[0] + d[0] * 84, Y(M[1] + d[1] * 84), CP.deck + 0.3], [M[0] + d[0] * 108, Y(M[1] + d[1] * 108), CP.deck + 0.5]] }); })();
  // (2026-12-05: its path level with the deck from 84 on, where it was 43, 1 under it: a ball crossing the bay's face sank 0.7 into
  // the deck's edge)
  // THE CREW COUCH's faces (CP.life), the 3D's to draw and the physics' own: inW the inner face's half width, bw the bolsters',
  // outW the shell's outer face, dish the seat's depth across (it comes in from flush at the mouth), all by path length. faceS:
  // where its path crosses onto the bay's deck. The shell stands on the floor from nose to bay: its outer face is a wall on the
  // floor, each side from its nose to inside the bay's face; a ball on the floor never gets under it or between its sides.
  {
    const L = CP.life, sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    let faceS = LIFE.L; for (let sv = 0; sv <= LIFE.L; sv += 0.5) { const p = railPos(LIFE, sv); if (inPoly(p[0], p[1] - ROOMS[5].y0, BAYC)) { faceS = sv; break; } }
    LIFE.faceS = faceS;
    // (its flare an S, level with the path at the mouth: drawn as the model's trumpet, steepest at the mouth, a ball crossing the
    // mouth beside a nose stood 3.3 into the bolster's face just inside it)
    LIFE.inW = (sv) => L.inW + L.flare * (1 - sst(0, L.flareL, sv));
    LIFE.bw = (sv) => L.bw[0] + (L.bw[1] - L.bw[0]) * sst(0.25, 0.85, sv / faceS);
    LIFE.outW = (sv) => LIFE.inW(sv) + LIFE.bw(sv) + L.shell;
    // (the rebuild, CP.rb.couch: its walls straight slabs, the seat narrowing evenly from in0 at the mouth to in1 at inL; the
    // mouth's noses `at` up the path, `half` out, `nose` round: the mouth 60 between the walls)
    const RC = CP.rb ? CP.rb.couch : null;
    if (RC) { LIFE.inW = (sv) => RC.in0 - (RC.in0 - RC.in1) * Math.max(0, Math.min(1, sv / RC.inL)); LIFE.bw = () => RC.bw - 3; LIFE.outW = (sv) => LIFE.inW(sv) + RC.bw; LIFE.rc = RC; }      // (its bolster RC.bw - 3, the shell's 3 round it: the 3D's)
    LIFE.dish = (sv) => L.dish * sst(0, 60, sv);      // (in over 60: where it deepened faster, a ball off the middle met the seat rising ahead of it)
    // a riding ball's offset across the couch: carried on along its own line from where it crossed the mouth (off, slope m per
    // unit of path), held inside the inner face, eased to the middle by lowIn (where the old ramp's walls began to close on it)
    // room: how far across the ball's centre may be at sv, every place of the inner face within R along the path counted (the nose
    // before the mouth), not only the face beside it: where the faces close in, the ball reaches the face ahead of it first
    // (along the path in plan: its length runs on up the slope, 1.13 times the plan's at the mouth)
    const RMS = 0.5, RM = [], PL = (sv) => { const p = railPos(LIFE, Math.max(0, sv)); return Math.hypot(p[0] - LIFE.X[0], p[1] - LIFE.Y[0]) + Math.min(0, sv); };
    for (let k = 0; k * RMS <= LIFE.L + RMS; k++) { const sv = k * RMS, p0 = PL(sv); let m = 1e9;
      for (let q = sv - 2 * K.R; q <= sv + 2 * K.R; q += 0.25) { const e = PL(q) - p0; if (Math.abs(e) >= K.R) continue;
        const f = q >= 0 ? LIFE.inW(q) : RC ? 1e9 : -q < L.nose ? L.half - Math.sqrt(L.nose * L.nose - q * q) : 1e9; m = Math.min(m, f - Math.sqrt(K.R * K.R - e * e)); }
      RM.push(m); }
    LIFE.room = (sv) => { const k = Math.max(0, Math.min(RM.length - 2, Math.floor(sv / RMS))), u = Math.max(0, Math.min(1, sv / RMS - k)); return RM[k] + (RM[k + 1] - RM[k]) * u; };
    LIFE.lat = (off, m, sv) => { const room = LIFE.room(sv); return Math.max(-room, Math.min(room, off + m * sv)) * (1 - sst(0, LIFE.lowIn, sv)); };
    const nrm = (i) => { const j0 = Math.max(0, i - 1), j1 = Math.min(LIFE.n - 1, i + 1), tx = LIFE.X[j1] - LIFE.X[j0], ty = LIFE.Y[j1] - LIFE.Y[j0], l = Math.hypot(tx, ty) || 1; return [ty / l, -tx / l]; };
    LIFE.nrm = nrm;
    for (const sd of [1, -1]) {
      const C = []; let inB = 0;      // (on into the bay's face 6, its wall)
      for (let i = 0; i < LIFE.n; i++) { const sv = LIFE.S[i], q = nrm(i), o = sd * (LIFE.outW(sv) - 2), x = LIFE.X[i] + q[0] * o, y = LIFE.Y[i] + q[1] * o;
        if (RC && sv < RC.at) continue;      // (the rebuild: the wall's outer face begins at its nose)
        C.push([x, y]); if (inPoly(x, y - ROOMS[5].y0, BAYC) && ++inB >= 3) break; }
      wall(C, { fl: 0, draw: false, kind: 'couch', rad: 2 });
      if (RC) { const q = nrm(0), t = [LIFE.X[1] - LIFE.X[0], LIFE.Y[1] - LIFE.Y[0]], tl = Math.hypot(t[0], t[1]); post(LIFE.X[0] + t[0] / tl * RC.at + q[0] * sd * RC.half, LIFE.Y[0] + t[1] / tl * RC.at + q[1] * sd * RC.half, RC.nose, false, 0); }
      else post(LIFE.gate[sd > 0 ? 0 : 1][0], LIFE.gate[sd > 0 ? 0 : 1][1], L.nose, false, 0);
    }
  }
  const VENTR = rail({ name: 'vent5', noSkirt: true, fl0: 1, fl1: 0, pts: CP.ventWire.map(([x, ly, z]) => [x, RY(5, ly), z]) });
  // THE REBUILD's RAISED CHANNEL (2026-12-09, mark 18; CP.rb.orbit): the left orbit as a ride, its floor the drawing's, as drawn
  // (flat: rail() leaves its heights alone; its sides are the padding and the bolster, walls already, so it needs none of its
  // own, and its top end none: noOut). In at its mouth across the throat going up; the stowage kicker in its throat fires the
  // docking port's ball onto it at kickS; out at its top end onto the nose's floor, on toward the D O C K lanes (railEnd); and a
  // ball rolling into that end from the nose rides it down (orbLTop: across `top`, R + 1 out past the end, going in), out of its
  // mouth onto the upper flipper (railBack). solid: a ball that rolls back out of its mouth rides again as it re-crosses it, as
  // at a solid ramp's (on the table it would be inside the channel)
  // (the station on: straight on up the wall from where the bolster leaves it, to THE GATE at capsule-local y 36, easing down
  // from the channel's 40 to 4 there)
  // (option B: THE GATE's LANE, from the hull's left end straight up the wall to THE GATE, on the hull's surface; a ride on the hull)
  // (r5: the gate lane's ride runs down the deck's curve at the join (render3d CAPB.zTop) to room 7's floor, then into the hole under room 7's left plate)
  const ORBP = CAPB ? (() => { const P = []; const G = CPB.gate, z0 = G.z0 == null ? G.y1 : G.z0; for (let ly = G.y0; ly >= G.y1 - 0.1; ly -= 4) P.push([G.x, ly, +(ly >= z0 ? 80 * CPB.sm((ly - z0) / (G.mouth - z0)) : -32 * CPB.sm((z0 - 6 - ly) / 12)).toFixed(2)]); return P; })() : CP.rb && STATION ? (() => { const P = CP.rb.orbit.filter((p) => p[1] >= 232), x = P[P.length - 1][0];
    for (let ly = 222; ly >= ST7.gate.y; ly -= 10) P.push([x, ly, 40 * Math.min(1, Math.max(0.1, (ly - 30) / 90))]); return P; })() : CP.rb ? CP.rb.orbit : null;
  const ORBL = CP.rb ? (() => { const r = rail({ name: 'orbitL', mouth: 26.5, flat: true, noOut: true, smooth: false, fl0: CAPB ? 1 : 0, fl1: CAPB ? 1 : 0, pts: ORBP.map(([x, ly, z]) => [x, RY(5, ly), z]) });
    r.solid = true; r.lowIn = r.L; r.lowOut = 0;      // (its low stretches, walled by the padding and the bolster: from its mouth up to where it clears a ball on the table, and from there at the top on)
    for (let i = 0; i < r.n; i++) if (r.Z[i] >= K.RAMP_CLEAR) { r.lowIn = Math.min(r.lowIn, r.S[i]); r.lowOut = Math.max(r.lowOut, r.S[i]); }
    const k = CP.rb.kicker; let bs = 0, bd = 1e9; for (let i = 0; i < r.n; i++) { const dd = Math.hypot(r.X[i] - k[0], r.Y[i] - RY(5, k[1])); if (dd < bd) { bd = dd; bs = r.S[i]; } } r.kickS = bs;
    const e = r.n - 1, nx = r.t1[1], ny = -r.t1[0], hw = 20, ox = r.X[e] + r.t1[0] * (K.R + 1), oy = r.Y[e] + r.t1[1] * (K.R + 1);
    r.top = [[ox + nx * hw, oy + ny * hw], [ox - nx * hw, oy - ny * hw]];
    return r; })() : null;
  // (option B) THE EVA RAMP: two-way, off the upper flipper up onto the hull's left end; a ball on the hull rolling into its top
  // end (`top`, a line across it 4 past its end) rides it down to the upper flipper
  const EVA = CAPB ? (() => { const r = rail({ name: 'eva', mouth: CPB.evaHalf, skirtW: 26, fl0: 0, fl1: 1, pts: CPB.eva.map(([x, ly, z]) => [x, RY(5, ly), z]) }); r.rk = -1;
    const e = r.n - 1, nx = r.t1[1], ny = -r.t1[0], hw = 24, ox = r.X[e] + r.t1[0] * 4, oy = r.Y[e] + r.t1[1] * 4; r.top = [[ox + nx * hw, oy + ny * hw], [ox - nx * hw, oy - ny * hw]]; return r; })() : null;
  const RAMPS_R = [RAMP_E, RAMP_T, RAMP_O];
  RAMP_G.dest = 1; RAMP_P.dest = 2; RAMP_E.dest = 4; RAMP_E2.dest = 4; RAMP_T.dest = 5;
  const RAMPS = [RAMP_G, RAMP_P, RAMP_E, RAMP_T];
  // every mouth the sensors watch; rk: which of the rocket's gates stands across it (the engines' none since 2026-12-02)
  RAMP_G.rk = RAMP_P.rk = LOAD.rk = -1; RAMPS_R.forEach((r, k) => { r.rk = k; }); RAMP_E.rk = -1; RAMP_E2.rk = -1;
  RAMP_T.rk = FEED_DOWN.rk = PUMP.rk = SPILLW.rk = DRAINL.rk = -1;
  LIFE.rk = VENTR.rk = -1;      // (the capsule's start shot and its vent: no door)      // (the fuel tanks' way up has no door either: its diverter is the gate)
  // THE FUEL LINE (the engines, R3): a wire ramp from the right turbopump up the right hose's S-curve. A shot ramp: it carries
  // the ball only while a turbopump spins (FUEL_LIFT), so the RED drill (a pump, then the line while it spins) is the line
  // working the way it looks. (2026-12-02: its top runs over onto the skirt's right end and lets the ball go there, heading
  // left; the vent stack's kicker puts its ball on the line's last stretch at stackS, as the gym's plunger joins the track)
  // (pad-div, 2026-12-08: THE FUEL CHUTE, at floor level up the right wall into the right vent stack's side (its walls: the
  // building's, below); its end hands the ball to the stack's kicker, STACK_UP, as the line's last stretch did)
  const RAMP_F = rail({ name: 'fuel', mouth: EP.fuelMouth, noSkirt: true, fl0: 0, fl1: 0, pts: EP.fuel.map(([x, ly, z]) => [x, E3(ly), z]) });
  if (EP.fuelIn) { const nx = RAMP_F.t0[1], ny = -RAMP_F.t0[0]; RAMP_F.gate = [[RAMP_F.X[0] + nx * EP.fuelIn[1], RAMP_F.Y[0] + ny * EP.fuelIn[1]], [RAMP_F.X[0] - nx * EP.fuelIn[0], RAMP_F.Y[0] - ny * EP.fuelIn[0]]]; RAMP_F.ease = EP.fuelIn[2]; }
  RAMP_F.rk = -1; RAMP_F.preGate = true;      // (its mouth judged as the LOX line's is: by where the ball was before the step's collisions)
  // THE STACK's KICKER (pad-div): up inside the right vent stack and out onto the skirt's right end, heading left. The hole at
  // the stack's foot, the fuel chute and the flame pit's pipe all hand it the ball
  const STACK_UP = rail({ name: 'stackUp', noSkirt: true, lift: K.STACK_V, fl0: 1, fl1: 1, pts: EP.stackUp.map(([x, ly, z]) => [x, E3(ly), z]) });
  STACK_UP.rk = -1;
  // THE FLAME PIT's pipe (pad-div): from the pit, under the floor, up into the right vent stack's kicker
  const PIT_PIPE = rail({ name: 'pitPipe', flat: true, lift: K.PIPE_V, fl0: 0, fl1: 0, pts: [[EP.pit[0], E3(EP.pit[1]), 0], [344, E3(498), -12], [392, E3(440), -22], [452, E3(370), -22], [494, E3(290), -22], [512, E3(214), -22], [512, E3(170), -14], EP.stackUp[0].slice(0, 2).map((v, i) => (i ? E3(v) : v)).concat([EP.stackUp[0][2]])] });
  PIT_PIPE.rk = -1;
  // THE OXYGEN LOCKER's chute (2026-12-02): from the canister under the floor to a hatch at the top of the left inlane
  const CHUTE_E = rail({ name: 'chuteE', flat: true, lift: K.PIPE_V, fl0: 0, fl1: 0,
    pts: [[EP.can[0], EP.can[1], 0], [70, 420, -8], [78, 480, -10], [88, 560, -10], [100, 640, -10], [108, 700, -8], [112, 730, -4], [EP.chute[0], EP.chute[1], 0]].map(([x, ly, z]) => [x, E3(ly), z]) });
  CHUTE_E.rk = -1;
  // THE TANK's rides (plan 2). THE CRANE (HOIST in the list): from its platform's open side in, up over the deck's rail, round its foot
  // and down into the yellow ring; it carries whatever rolls on. THE WAY UP (TUBES[1]): a ramp the ball climbs on its own speed; too
  // slow, or shut, it rolls back out. The airlock's lift, the dive, the drain pipes and the air line are gone: their rails keep their
  // places in the list, off the table
  const T1 = (ly) => ROOMS[1].y0 + ly;
  const HOIST = (() => { const C = TP.crane, a = C.a * Math.PI / 180, f = [Math.sin(a), Math.cos(a)], [fx, fy] = C.foot, polar = (p) => [Math.hypot(p[0] - fx, p[1] - fy), Math.atan2(p[1] - fy, p[0] - fx)], [r0, a0] = polar(C.pad), [r1, a1] = polar(C.set), Z = C.lift, N = 14;
    const pts = [27, 14, 0].map((d) => [C.pad[0] + f[0] * d, C.pad[1] + f[1] * d, d ? 1 : 5]); for (let z = 15; z < Z; z += 10) pts.push([C.pad[0], C.pad[1], z]);
    for (let i = 0; i <= N; i++) { const u = i / N, e = u * u * (3 - 2 * u), r = r0 + (r1 - r0) * e, t = a0 + (a1 - a0) * u; pts.push([fx + Math.cos(t) * r, fy + Math.sin(t) * r, Z + 6 * Math.sin(Math.PI * u)]); }
    for (const z of [62, 54, TP.deck]) pts.push([C.set[0], C.set[1], z]);
    return rail({ name: 'hoist', flat: true, lift: K.HOIST_V, mouth: TP.hoistMouth, fl0: 0, fl1: 1, pts: pts.map(([x, ly, z]) => [x, T1(ly), z]) }); })();
  const parked = (name, x, fl1) => rail({ name, flat: true, lift: K.PIPE_V, fl0: 0, fl1, pts: [[x, T1(500), -40], [x, T1(600), -40]] });
  const AIRLIFT = parked('airlift', -440, 1), FEED = AIRLIFT, DIVE = parked('dive', -460, 0);
  const PIPES = [parked('pipeL', -400, 0), parked('pipeR', -420, 0)];
  const TUBES = [parked('airLine', -480, 1), rail({ name: 'escape', noSkirt: true, mouth: TP.chuteMouth, fl0: 0, fl1: 1, pts: TP.escape.map(([x, ly, z]) => [x, T1(ly), z]) })];
  TUBES.forEach((r, k) => { r.chute = k; });
  // THE LOOP (the hall, 2026-11-30): a wire ramp, in high on the left on the right flipper's natural shot, up the left
  // wall past the spinner, over the top of the centrifuge and down into the S I M lanes. A shot too weak rolls back out.
  // (2026-12-01, the hall as a building: over the pump room and onto the control gallery, floor 1)
  // (trio-div, 2026-12-08: THE G-LANE in its place (HP.glane): on the floor up the left wall to the pump-room kicker, which
  // throws the ball in an arc onto the gallery where the loop let it go. LOOP is that ride now, so the loop's end, its
  // spinner and its mission part carry on)
  // (junction-organic v4, 2026-12-11, the owner's mock: THE FLAP. With the launch channel (GLF), the kicker fires the ball on up
  // the channel's line; shut, it meets the flap hanging across the lane from its hinge on the right wall (GL.flap) and glances
  // off along it, out through the opening in the right wall just under the hinge, and flies on over the pump room onto the
  // arc to the gallery's landing as before. The turn is where the ball's centre comes the flap's half-thickness and a radius
  // from its line (17), the way out parallel to it at that distance: the flap is the turn, drawn where the ball turns)
  const GLF = HP.glane && HP.cfHole && !(typeof location !== 'undefined' && /[?&]jhp=0(&|$)/.test(location.search)) ? HP.glane.flapAt : null;
  const GL = HP.glane, LOOP = GL ? (() => { const C = GL.cup, P = GL.lane.slice();
    if (GLF) { const F = GLF, dx = F.tip[0] - F.hinge[0], dy = F.tip[1] - F.hinge[1], L = Math.hypot(dx, dy), n = [-dy / L, dx / L], u = [-dx / L, -dy / L];
      const nn = n[0] * (C[0] - F.hinge[0]) + n[1] * (C[1] - F.hinge[1]) > 0 ? n : [-n[0], -n[1]], off = F.half + 15;
      // the contact: on the line up from the cup (x 63 to 64), where the ball's centre is off from the flap's line
      let cy = C[1]; for (; cy > F.hinge[1]; cy -= 0.25) { const cx = C[0] + (C[1] - cy) * 0.0125; if (nn[0] * (cx - F.hinge[0]) + nn[1] * (cy - F.hinge[1]) <= off) break; }
      const cx = C[0] + (C[1] - cy) * 0.0125; F.contact = [cx, cy];
      // (points close either side of the turn: the rail's spline rounds a corner over its neighbours' spacing; the ball turns where it touches)
      P.push([C[0] + 0.2, C[1] - (C[1] - cy) * 0.5, 0.5], [cx - 0.05, cy + 2.5, 0.9], [cx, cy, 1]);
      // on along the flap (u: from its tip toward the hinge), low on the floor, out through the opening, rising off it
      for (const [d, z] of [[2.5, 1.2], [6, 1.5], [12, 1.5], [18, 1.2], [24, 1]]) P.push([cx + u[0] * d, cy + u[1] * d, z]);
      // (v5) out through the opening, turning down onto the hall's floor, let go there (railEnd: LOOP's release, its floor 0)
      for (const q of F.out) P.push([q[0], q[1], 0.5]);
    } else for (let z = 4; z <= 40; z += 4) P.push([C[0], C[1], z]);
    const r = rail({ name: 'glane', mouth: GL.mouth, side: GL.flare ? 0 : 24, flat: true, fl0: 0, fl1: GLF ? 0 : 1, pts: (GLF ? P : P.concat(GL.arc)).map(([x, ly, z]) => [x, ROOMS[2].y0 + ly, z]) });
    r.kickS = (() => { let b = 0, bd = 1e9; for (let i = 0; i < r.n; i++) { const d = Math.hypot(r.X[i] - C[0], r.Y[i] - ROOMS[2].y0 - C[1], r.Z[i]); if (d < bd) { bd = d; b = i; } } return r.S[b]; })();
    r.liftAt = (sv) => (sv >= r.kickS ? K.GL_THROW : 0); r.lowIn = r.kickS; r.chute = true;
    // (v5) the arc's end, where the centrifuge's gentle ride lets the ball go on through the S I M lanes (LOOP's own end, before)
    if (GLF) { const a = GL.arc[GL.arc.length - 2], b = GL.arc[GL.arc.length - 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]); r.galT1 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; }
    r.kicker = { in: 'glaneIn', cup: 'glaneCup', kick: 'glaneKick', fail: 'loopFail' };
    // 1G 2G 3G: where the lane passes each rollover's height, going up
    r.rollS = GL.rolls.map((ly) => { for (let i = 1; i < r.n; i++) if (r.Y[i] <= ROOMS[2].y0 + ly) return r.S[i]; return r.kickS; });
    return r; })() : rail({ name: 'loop', mouth: HP.loopMouth, side: 30, fl0: 0, fl1: 1, pts: HP.loop.map(([x, ly, z]) => [x, ROOMS[2].y0 + ly, z]) });
  // THE SIMULATOR (the hall's start shot, 2026-12-01): a clear ramp off the left flipper, its mouth turned to face it, into
  // the capsule. The capsule holds the ball (holdS) while the mission menu is open, then launches it on up the ramp,
  // through the doorway in the gallery's face, out onto the deck among the beacons. A chain under its first stretch carries
  // whatever goes in to the capsule (SIM_LIFT): the hatch is the shot, as the old scoop was.
  const SIMR = rail({ name: 'simr', mouth: HP.simMouth, side: 30, skirtW: 30, fl0: 0, fl1: 1, lift: K.SIM_LIFT, pts: HP.simRamp.map(([x, ly, z]) => [x, ROOMS[2].y0 + ly, z]) });
  SIMR.holdS = (() => { let b = 0, bd = 1e9; for (let i = 0; i < SIMR.n; i++) { const d = Math.hypot(SIMR.X[i] - HP.simHold[0], SIMR.Y[i] - ROOMS[2].y0 - HP.simHold[1]); if (d < bd) { bd = d; b = i; } } return SIMR.S[b]; })();
  // where it passes the gallery's face (the doorway), by path length
  // (its mouth stands outside the face's circle too: the crossing is the last one, from inside to out)
  // (the hall's rebuild: where it crosses the doorway's line (HP.simDoor); its line up the screen at 485.9 crosses the face's
  // circle 14 above the doorway)
  SIMR.faceS = HP.simDoor ? (() => { const [a, b] = HP.simDoor, yAt = (x) => a[1] + (x - a[0]) * (b[1] - a[1]) / (b[0] - a[0]);
    for (let i = SIMR.n - 2; i >= 0; i--) if (SIMR.Y[i] - ROOMS[2].y0 > yAt(SIMR.X[i])) return SIMR.S[i + 1]; return SIMR.L; })()
    : (() => { for (let i = SIMR.n - 2; i >= 0; i--) if (Math.hypot(SIMR.X[i] - 300, SIMR.Y[i] - ROOMS[2].y0 - 352) < HP.faceR) return SIMR.S[i + 1]; return SIMR.L; })();
  HOIST.holdS = HOIST.L - 1;      // (pool-div: where the hoist's top holds the ball while the mission menu is open)
  HOIST.rk = AIRLIFT.rk = DIVE.rk = LOOP.rk = SIMR.rk = -1; PIPES.forEach((r) => { r.rk = -1; }); TUBES.forEach((r) => { r.rk = -1; });
  // a lid from the top of the loop mouth's right side rail to the top of the centrifuge's hub, on the line that just
  // touches it: the bots found balls resting in the V between the mouth's post and the hub (18 apart, a ball is 30). A
  // hood across that V made a V of its own, and one down to the hub's underside made a valley; this one closes the whole
  // gap from above and slopes down to the right, so a ball on it rolls over the hub and off.
  // (it starts at the top of the mouth's solid right side, not at its side rail: between the two there was a V too)
  if (!GL) { let i = 0; while (i < LOOP.n - 1 && LOOP.S[i] < LOOP.lowIn) i++;
    const j0 = Math.max(0, i - 1), j1 = Math.min(LOOP.n - 1, i + 1), tx = LOOP.X[j1] - LOOP.X[j0], ty = LOOP.Y[j1] - LOOP.Y[j0], l = Math.hypot(tx, ty) || 1;
    const sides = [1, -1].map((sd) => [LOOP.X[i] + (ty / l) * sd * LOOP.skirtW, LOOP.Y[i] - (tx / l) * sd * LOOP.skirtW]), E = sides[0][0] > sides[1][0] ? sides[0] : sides[1];
    const rr = CF.hubR + 2, dx = E[0] - CF.hx, dy = E[1] - CF.hy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx) + Math.acos(rr / d);
    wall([E, [CF.hx + Math.cos(a) * rr, CF.hy + Math.sin(a) * rr]], { rad: 3, w: 4, kind: 'hood' }); }
  // the spinner: where the loop crosses its height, going up
  LOOP.spinS = (() => { for (let i = 1; i < LOOP.n; i++) if (LOOP.Y[i] <= ROOMS[2].y0 + (GL ? GL.spinY : HP.spinY)) return LOOP.S[i]; return LOOP.L / 3; })();
  // (tools only, ASCENT_NOMOUTH: the tank's mouths take nothing, so a shot map sees where every shot would have gone)
  const NOMOUTH = typeof process !== 'undefined' && process.env && process.env.ASCENT_NOMOUTH;
  TRACK.rk = -1;
  // MODEL B (pass 3): THE DOCKING RAMP (CP.dramp), floor 0 to floor 0, its end high: no drop at its end, the ball leaves its lip.
  // Its noses: round posts on the mouth's two gate points, so a ball off the middle meets a curve, not an edge
  const DOCKR = CP.dramp && !CP.trio ? (() => { const D = CP.dramp, r = rail({ name: 'dramp', mouth: D.half, skirtW: D.skirtW, fl0: 0, fl1: 0, endHigh: !D.land, run: D.land ? D.run : null, pts: D.pts.map(([x, ly, z]) => [x, RY(5, ly), z]) });
    for (const g of r.gate) post(g[0], g[1], D.nose, false, 0); r.rk = -1;
    // (its mouth's flare: the outer faces, from each nose in to the sides' walls at skirtIn, an S; what a ball beside the mouth
    // meets is the moulding drawn there. outW(sv): the outer face's offset from the path)
    const sst = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    r.outW = (sv) => r.skirtW + (D.half - r.skirtW) * (1 - sst(0, r.skirtIn, sv));
    // (the flare's walls 7 thick, as drawn: their line 1.5 inside outW, 3.5 round it, so the inner face is the drawn one too, 5
    // inside outW (at the mouth, the nose's inner side). At 2 round outW, a ball not taken in the mouth met its inner face 3
    // inside the drawing: tools bt-bots6, 13 frames 1.0 deep in 12 aimer games)
    for (const sd of [1, -1]) { const C = []; for (let i = 0; i < r.n && r.S[i] <= r.skirtIn + 1e-6; i++) C.push(railSide(r, r.S[i], r.S[i], sd * (r.outW(r.S[i]) - 1.5))[0]); wall(C, { fl: 0, draw: false, kind: 'dramp', rad: 3.5 }); }
    return r; })() : null;
  // (pass 3.1) THE PIT's WAY OUT: its kicker sends the ball down the pocket's channel and out of its mouth, turning straight down
  // into the right inlane (a free kick out of the 11-wide mouth met the sling's top and went anywhere: swept, no angle and speed
  // came down on a flipper more than 6 times in 10)
  const PIT_OUT = GP.v31 ? rail({ name: 'pitOut', fl0: 0, fl1: 0, noSkirt: true, pts: G0([[GP.v31.pit.saucer[0], GP.v31.pit.saucer[1], 0], [520, 636, 0], [505, 662, 0], [491, 686, 0], [481.5, 706, 0], [478.5, 722, 0], [478, 738, 0]]) }) : null;
  // THE TRAPDOORS (2026-12-10, the owner's note 2; K.TRAPDOOR): one in each outlane's floor, just above its kicker, the width of
  // the drawn lane less 5 (34, the pool's 40; the ball is 30) and TRAP_Y long. A trapdoor takes the ball where the drain
  // between that room's flippers takes it: in the tank and the hall, a fall to the room below; in the gym (the machine's foot)
  // and in the rocket's three rooms (where nothing falls to a lower room: ROCKET_DRAIN) the drain itself. Where there is a room
  // below, a pipe under the floor (TRAP_V) runs from under the hole, beneath the apron, to the drain's chute, and lets the ball
  // out down it, just into the room below (railEnd): it falls into that room as every ball between the flippers does
  const TRAP_BELOW = [-1, 0, 1, -1, -1, -1];
  const TRAPS = KICKS.map((Q, k) => {
    const r = Q.room, R0 = ROOMS[r], y0 = R0.y0, house = HOUSE_ROOMS.includes(r);
    const xw = Q.side === 0 ? R0.xl : 600 - R0.xr, inner = house ? housePost(r) : 88;      // (the side wall and the outlane's inner wall, left side's terms)
    const a = xw + 3.5, b = inner - 2.5, hw = Math.min(40, b - a - 5) / 2, cL = (a + b) / 2;      // (the drawn lane: the walls' faces, 7 and 5 wide)
    // (the tank's kicker is its drawing's chrome plate across the outlane, 902 to 910: its trapdoor stands 8 higher, clear of it)
    const TY = r === 1 && TP.poolEdge ? [K.TRAP_Y[0] - 8, K.TRAP_Y[1] - 8] : K.TRAP_Y;
    const cx = Q.side === 0 ? cL : 600 - cL, cy = y0 + (TY[0] + TY[1]) / 2;
    const T = { k, room: r, side: Q.side, cx, cy, x0: cx - hw, x1: cx + hw, y0: y0 + TY[0], y1: y0 + TY[1], w: 2 * hw, below: TRAP_BELOW[r], rail: null };
    if (T.below >= 0) {
      const sg = Q.side === 0 ? 1 : -1, X = (x) => (Q.side === 0 ? x : 600 - x), d = -(2 * K.R + 4);
      T.rail = rail({ name: 'trap' + k, flat: true, lift: K.TRAP_V, fl0: 0, fl1: 0, trapK: k,
        pts: [[cx, cy, d], [cx, y0 + 930, d], [cx + sg * 30, y0 + 962, d], [X(170), y0 + 984, d], [X(250), y0 + 994, d], [X(290), y0 + 998, -16], [300, y0 + 1002, 0]] });
      T.rail.rk = -1;
    }
    return T;
  });
  // (VP28) THE SIMULATOR's LAUNCH: from its doorway the ball flies up the right wall over the beacons and comes down above the
  // S I M lanes, heading left (it came out under the beacons and met a letter on 7% of rides). Nothing is drawn: the ball is in the air
  const SIMFLY = rail({ name: 'simFly', flat: true, noSkirt: true, lift: K.SIM_FLY, fl0: 1, fl1: 1, pts: [[SIMR.X[SIMR.n - 1], SIMR.Y[SIMR.n - 1] - ROOMS[2].y0, SIMR.Z[SIMR.n - 1]], [492, 240, 84], [504, 188, 108], [518, 138, 112], [530, 92, 100], [534, 62, 84], [530, 50, 66], [524, 48, 54]].map(([x, ly, z]) => [x, ROOMS[2].y0 + ly, z]) });
  SIMFLY.rk = -1;
  const trapOpen = (w, k) => !!K.TRAPDOOR && !kbReady(w, k);
  const RAMPS_SENSE = (CHAN ? [CHAN] : []).concat([RAMP_G, LOAD, RAMP_E, RAMP_T, RAMP_O, RAMP_F, LOOP, SIMR, PUMP, LIFE].concat(DOCKR ? [DOCKR] : []).concat(NOMOUTH ? [] : [HOIST, TUBES[1], TRACK]));
  if (ORBL) RAMPS_SENSE.push(ORBL);
  if (EVA) RAMPS_SENSE.push(EVA);      // (option B)      // (the capsule rebuild's raised channel)
  if (STATION) RAMPS_SENSE.push(PUMP7, GANGWAY, PORT7);      // (the station's rides)
  // one-way gates: a hinged flap the ball pushes through one way and bounces off the other.
  // The plunger lane's exit: out of the tube into the gym, never back up into its mouth.
  const GATES = [];
  function gate(cx, cy, n, half, room, fl) {
    const L = Math.hypot(n[0], n[1]), nx = n[0] / L, ny = n[1] / L, ax = cx - ny * half, ay = cy + nx * half, bx = cx + ny * half, by = cy - nx * half;
    SEG.push([ax, ay, bx, by, GATE, GATES.length, 2, fl == null ? -1 : fl]);
    GATES.push({ a: [ax, ay], b: [bx, by], n: [nx, ny], room });
  }
  // (the station, the owner 12-16: "any ball going up the ramp is hitting the wall and coming right back down") THE GANGWAY'S
  // TOP: the deck's lip goes on across the gangway's end as a one-way gate. Up the ramp the ball passes it (and the ball the
  // gangway has just let out passes whichever way); a ball coming back down the deck (off the hull's wall at the J E T bays,
  // straight down the line it went up) meets the deck's edge there as it does all along the front, and rolls on across the
  // deck, not back down the ramp. Not drawn: it is the ledge's own line, where the bed ends
  if (STATION) { const y0 = ROOMS[6].y0, [x0, x1] = ST7W.gwEnd, a = [x0, y0 + ST7.frontY(x0)], b = [x1, y0 + ST7.frontY(x1)], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy);
    gate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, [dy / L, -dx / L], L / 2, 6, 1); GATES[GATES.length - 1].rail = GANGWAY.id; ST7W.gwGate = GATES.length - 1; }
  // KICKBACKS BEHIND GATES (trio-div, 2026-12-08, Space Cadet's lower third; the launch pad's model, pad-div, has the same): a
  // flap across each of a room's outlanes, ly down the room, between the side wall and the outlane's inner side (in a flipper
  // house its post, HOUSE_POST: the house's walls are not touched). It lets a ball in, and out again only the ball its kickback
  // has just thrown back up (`open`, while it says so the flap swings both ways). Returns the gates' indices
  // A FLOOR CHUTE's WALLS (trio-div): both sides of rail r from where its mouth's side rails end (SKIRT_S0) to its kicker's cup
  // (r.kickS), closed round the cup's far side (up the screen), so nothing gets in but through the mouth. The walls' line W out
  // (K.R + 7), radius 5: faces 17 and 27 off the path. Returns { L, R, cap }
  // (fl, the G-lane's: its walls flare from fl.half at its mouth to the lane's width over fl.len, a funnel, in place of a ramp's
  // side rails and posts)
  // (the hall's G-lane end, 2026-12-10, the owner's note 1: "one continuous curve". The flare eases by smootherstep, not
  // smoothstep: smoothstep's bend snaps where the flare begins and ends, the curve check's jumps. And `foot`, the face from
  // the flare's outer wall down to the cabinet wall: the outer wall no longer ends in a nose with the face turning back from
  // it, a hook; it turns round the end and runs on down the face to the wall, one line: footRound)
  function chuteWalls(r, C, id, fl, foot) {
    const W = K.R + 7, sst = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * t * (t * (6 * t - 15) + 10); };
    const side = (sd) => { if (!fl) return railSide(r, SKIRT_S0, r.kickS, sd * W); const o = [];
      for (let i = 0; i < r.n; i++) if (r.S[i] >= fl.s0 && r.S[i] <= r.kickS + 1e-6) o.push(railSide(r, r.S[i], r.S[i], sd * (W + (fl.half - W) * (1 - sst((r.S[i] - fl.s0) / fl.len))))[0]);
      return o; };
    const L0 = side(1), Rt = fl && fl.round ? flareSweep(side(-1), fl.round.s) : side(-1), L = foot ? footRound(L0, foot, fl.round, r, W) : L0;
    const a0 = Math.atan2(L[L.length - 1][1] - C[1], L[L.length - 1][0] - C[0]), a1 = Math.atan2(Rt[Rt.length - 1][1] - C[1], Rt[Rt.length - 1][0] - C[0]);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da <= -Math.PI) da += 2 * Math.PI;
    if (Math.sin(a0 + da / 2) > 0) da -= Math.sign(da) * 2 * Math.PI;      // (round the cup's far side: up the screen)
    const cap = []; for (let k = 0; k <= 12; k++) { const a = a0 + da * k / 12; cap.push([C[0] + Math.cos(a) * W, C[1] + Math.sin(a) * W]); }
    wall(L.concat(cap.slice(1, -1)).concat(Rt.slice().reverse()), { fl: 0, draw: false, rad: 5, kind: 'chute', id });
    return { L, R: Rt, cap, L0, roundN: L.length - L0.length + (foot ? footRound.cut : 0) };
  }
  // THE G-LANE's END AS ONE LINE (2026-12-10). The outer wall's line (radius 5) came down to the mouth, and the foot's face ran
  // from there back down to the cabinet wall: a hook. The face is the wall's own now: its line 5 in from the face (so the wall's
  // side is the face, as before), joined to the outer wall's line past the flare by a quintic whose ends match both lines'
  // place, heading and bend (G2: no kink, and no jump in the bend), its length the fairest of a sweep (the least change of bend
  // along it), and never nearer the lane's path than the lane's own wall line (W: a riding ball keeps its 2 of room). The join
  // runs from u back along the face (from its top) to t up the outer wall, past the flare: the flare pulled the wall in over 95
  // by an eased offset from a lane that bends too, an S whose bend snapped (the curve check's jumps), and the join takes it in
  // the same sweep. Returns the outer wall's line from the cabinet wall up the face, round the end and on up the lane, the
  // wall's and the drawing's moulding's both. rd: { s, t, u }. The inner wall's flare likewise (flareSweep): from its nose at
  // the mouth to s up the lane, one quintic between the same ends, G2 at both
  const lineLen = (P) => { const o = [0]; for (let i = 1; i < P.length; i++) o.push(o[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return o; };
  const lineAt = (P, S, sv) => { let i = 1; while (i < P.length - 1 && S[i] < sv) i++; const u = (sv - S[i - 1]) / (S[i] - S[i - 1] || 1); return [P[i - 1][0] + (P[i][0] - P[i - 1][0]) * u, P[i - 1][1] + (P[i][1] - P[i - 1][1]) * u]; };
  // (heading and signed bend at sv, from a circle through points h before and after it; the sign as cross(P', P''))
  const lineFrame = (P, S, sv, h) => { const a = lineAt(P, S, sv - h), b = lineAt(P, S, sv), c = lineAt(P, S, sv + h), tx = c[0] - a[0], ty = c[1] - a[1], tl = Math.hypot(tx, ty);
    const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]); return { p: b, t: [tx / tl, ty / tl], k: 2 * cr / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * tl) }; };
  // the G2 quintic from frame A to frame B, its inner points about one unit apart (the fairest of lengths 0.6 to 2 chords)
  function g2Join(A, B, keep) {
    const N = (t) => [-t[1], t[0]], h = (t) => [1 - 10 * t ** 3 + 15 * t ** 4 - 6 * t ** 5, t - 6 * t ** 3 + 8 * t ** 4 - 3 * t ** 5, 0.5 * t * t - 1.5 * t ** 3 + 1.5 * t ** 4 - 0.5 * t ** 5,
      0.5 * t ** 3 - t ** 4 + 0.5 * t ** 5, -4 * t ** 3 + 7 * t ** 4 - 3 * t ** 5, 10 * t ** 3 - 15 * t ** 4 + 6 * t ** 5];
    const chord = Math.hypot(B.p[0] - A.p[0], B.p[1] - A.p[1]), NA = N(A.t), NB = N(B.t);
    const curve = (m, n) => { const o = []; for (let k = 1; k < n; k++) { const H = h(k / n), q = [0, 0];
      for (const j of [0, 1]) q[j] = H[0] * A.p[j] + H[1] * m * A.t[j] + H[2] * A.k * m * m * NA[j] + H[3] * B.k * m * m * NB[j] + H[4] * m * B.t[j] + H[5] * B.p[j]; o.push(q); } return o; };
    let best = null;
    for (let f = 0.3; f <= 2.5001; f += 0.02) { const Q = [A.p].concat(curve(chord * f, 200), [B.p]); let E = 0, kp = null; if (keep && !keep(Q)) continue;
      for (let i = 1; i < Q.length - 1; i++) { const a = Q[i - 1], b = Q[i], c = Q[i + 1], cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]), k = 2 * cr / (Math.hypot(b[0] - a[0], b[1] - a[1]) * Math.hypot(c[0] - b[0], c[1] - b[1]) * Math.hypot(c[0] - a[0], c[1] - a[1])), ds = Math.hypot(c[0] - a[0], c[1] - a[1]) / 2;
        if (kp != null) E += (k - kp) * (k - kp) / ds; kp = k; }
      if (!best || E < best.E) best = { E, m: chord * f }; }
    if (!best) return null;
    return curve(best.m, Math.max(4, Math.round(chord * 1.4)));
  }
  function footRound(L, F, rd, r, W) {
    const HW = 5;
    // the face, dense (its own spline), then its line 5 in from it, toward the slot it shuts; walked from the cabinet wall up
    const Fd = cat(F, 6), Fo = [];
    for (let i = 0; i < Fd.length; i++) { const a = Fd[Math.max(0, i - 1)], b = Fd[Math.min(Fd.length - 1, i + 1)], tl = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; Fo.push([Fd[i][0] - (b[1] - a[1]) / tl * HW, Fd[i][1] + (b[0] - a[0]) / tl * HW]); }
    Fo.reverse();
    const SF = lineLen(Fo), SL = lineLen(L), uF = SF[SF.length - 1] - rd.u, A = lineFrame(Fo, SF, uF, 3), B = lineFrame(L, SL, rd.t, 3);
    const out = []; for (let i = 0; i < Fo.length && SF[i] < uF - 0.25; i++) out.push(Fo[i]);
    const keep = (Q) => Q.every((q) => { for (let i = 0; i < r.n && r.S[i] <= rd.t + 40; i++) if (Math.hypot(q[0] - r.X[i], q[1] - r.Y[i]) < W - 0.05) return false; return true; });
    out.push(A.p); for (const q of g2Join(A, B, keep) || g2Join(A, B)) out.push(q); out.push(B.p);
    for (let i = 0; i < L.length; i++) if (SL[i] > rd.t + 0.25) out.push(L[i]);
    footRound.cut = L.filter((q, i) => SL[i] <= rd.t + 0.25).length;
    return out;
  }
  function flareSweep(R, sv) {
    const SR = lineLen(R), e = lineFrame(R, SR, 3, 3), A = { p: R[0], t: e.t, k: e.k }, B = lineFrame(R, SR, sv, 3);
    const out = [R[0]]; for (const q of g2Join(A, B)) out.push(q); out.push(B.p);
    for (let i = 0; i < R.length; i++) if (SR[i] > sv + 0.25) out.push(R[i]);
    return out;
  }
  // (lacerta-div: the launch pad's gates are built here too, as its model had them: from the wall's line to 88, inset 0, inner 88;
  // G.inset is kept for the drawing, which carries the posts into the walls only where the physics' ends stand off them)
  function kbGates(room, ly, inset = 1, inner = HOUSE_ROOMS.includes(room) ? housePost(room) : 88) {
    const y0 = ROOMS[room].y0, out = [];
    KICKS.forEach((Q, k) => { if (Q.room !== room) return; const xw = Q.side === 0 ? ROOMS[room].xl : 600 - ROOMS[room].xr, a = xw + inset, b = inner - inset;
      const cx = Q.side === 0 ? (a + b) / 2 : 600 - (a + b) / 2; gate(cx, y0 + ly, [0, 1], (b - a) / 2, room, 0);
      const G = GATES[GATES.length - 1]; G.open = (w) => w.t - w.kickT[k] < K.KB_GATE_T; G.kick = k; G.inset = inset; out.push(GATES.length - 1); });
    return out;
  }
  // (the plunger's exit flap went on 2026-12-01: the tube hands the ball straight to the running track)
  // and at each way up's far end: the ball pushes out into the room above, and nothing goes back down into the ramp
  // (the tank's line into the hall has none since 2026-12-01: it comes up through a hatch in the floor, and nothing goes back)
  // (the engines' line comes up through a hatch since 2026-12-02, and the fuel tanks' feed line through the capsule's staging
  // hatch: a flap there stood across the cabin floor)
  // (the rope has none since the pool's rebuild, 2026-12-09: it comes up through the brass hatch, as the drawing has it; its
  // flap, 22 past the hatch, made a ball's pocket with the air line's mouth post (143,668))
  for (const r of [GP.div ? (TP.ropeHatch ? null : ROPE) : RAMP_G]) if (r) gate(r.X[r.n - 1] + r.t1[0] * 22, r.Y[r.n - 1] + r.t1[1] * 22, r.t1, 22, r.dest);
  // and across a solid ramp's low end: a flap that lets the ball out and nothing back in, between its two sides (the
  // loading ramp's end and the orbit's never let the ball out onto the table: theirs is a plain end)
  // (the hall's right side had a roof here from the tank line's exit flap up to the right wall, over the corkscrew's end
  // walls; both went with the corkscrew on 2026-12-01)
  for (const r of RAILS) {
    if (!r.solid || r.lowOut >= r.L || r.noOut) continue;      // (noOut: a ride that ends under the floor, up a hatch)
    const ex = r.X[r.n - 1], ey = r.Y[r.n - 1];
    if (r === LOAD || r === RAMP_O) { const nx = r.t1[1], ny = -r.t1[0], W = r.skirtW; SEG.push([ex + nx * W, ey + ny * W, ex - nx * W, ey - ny * W, W_, SKIRT, 2]); }
    else { gate(ex, ey, r.t1, r.skirtW, roomOf(ey)); GATES[GATES.length - 1].rail = r.id; }
  }

  // ---------- THE GYM as a building: its walls, floor by floor (2026-12-01) ----------
  const G1 = (ly) => ROOMS[0].y0 + ly;
  const GYM = {};
  if (GP.div && GP.v31) {
    // THE GYM REBUILT (pass 3.1, the owner's approved drawing): its walls are the drawing's outlines (GP.v31.lines), every
    // floor at once (the frame stands on the floor: its lips keep a ball on the deck above and off the block below). Where a
    // lip rides the ramp's bridge it is no wall (a floor ball passes under it); under the ramp where the bridge meets the
    // shoulder, the floor's edge crosses it (shoulder); on the deck, the ramp's top end is closed (deckStop: a ball on the
    // deck does not roll back down it); the ladder's mouth is its gap (sensors). Above the ceiling (the room's y 8) nothing.
    const V = GP.v31, nullW = (k) => !!(GP.nullWalls && GP.nullWalls.includes(k));
    const pts = (a) => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], G1(a[i + 1])]); return o; };
    const KIND = { L1: 'frame', L2: 'frame', L3: 'frame', kerb: 'chute', bank: 'chute' };
    GYM.lines = {};
    for (const key of Object.keys(V.lines)) {
      const L = V.lines[key], P = pts(L.pts), n = P.length, skip = new Set(L.bridge || []); GYM.lines[key] = P;
      if (key === 'bank' && GP.footLift) P.forEach((p) => { if (p[1] > G1(700) && p[0] > 505) { const u = Math.min(1, (p[0] - 505) / 20), f = u * u * (3 - 2 * u) * Math.max(0, Math.min(1, (600 - p[0]) / 25)); p[1] -= GP.footLift * f; } });
      if (key === 'vault' || (key === 'L1' && nullW('left')) || (key === 'kerb' && nullW('chute'))) continue;
      // (THE TRACK'S AND THE PIT'S MOUTHS FLARED, K.TRACK_FLARE, inside the drawn outline: each cap's corner cut straight from the
      // point [a] to [b] of the drawing's line: the kerb's on the track's side (up to 6 px in), the bank's both ways, to a point
      // between the track and the pit (up to 9 px in). The walls only: the kerb and the bank are drawn whole. The left
      // flipper's shots at the bank's end bounced off its round cap, a 46-wide shadow across both mouths: lap 27 -> 36 ms,
      // the pit 2 -> 8 (gymwin))
      const FL = (GP.trackFlare || (K.TRACK_FLARE ? { kerb: [[245, 254]], bank: [[186, 193], [193, 204]] } : {}))[key] || [];
      const Q = P.map((p, i) => { for (const [ia, ib] of FL) if (i > ia && i < ib) { const t = (i - ia) / (ib - ia); return [P[ia][0] + t * (P[ib][0] - P[ia][0]), P[ia][1] + t * (P[ib][1] - P[ia][1])]; } return p; });
      let run = []; const flush = () => { if (run.length >= 2) wall(run, { draw: false, kind: KIND[key], rad: 0.5 }); run = []; };
      for (let i = 0; i < (L.closed ? n : n - 1); i++) { const a = Q[i], b = Q[(i + 1) % n];
        if (skip.has(i) || skip.has((i + 1) % n) || (a[1] < G1(8) && b[1] < G1(8))) { flush(); continue; }
        if (!run.length) run.push(a); run.push(b); }
      flush();
    }
    // (K.LIP_CAP: the climbing ramp's lips capped across their tops, from the right lip's outer side to the left lip's)
    // (junction-organic: the bay left of the climbing ramp is the LEFT RAMP's body now, so it is closed to the floor: the ramp's
    // left lip is a wall under its bridge too (L2's points 10 to 56), and the cap falls 8 to the RIGHT and runs on 10 past the right
    // lip's foot (over it), so a ball come down under the bridge rolls back out over that foot, as it rolled into the bay before. Left open, the bay held balls against the
    // left ramp's back: the rules test's drops, 6 nudges)
    if (K.LIP_CAP && GYM.lines.L1 && GYM.lines.L2 && CHAN) { wall(GYM.lines.L2.slice(10, 57), { draw: false, kind: 'frame', rad: 2, fl: 0 }); wall([[GYM.lines.L2[19][0] - 1, GYM.lines.L2[19][1]], [GYM.lines.L1[288][0] + 10, GYM.lines.L2[19][1] + 8]], { draw: false, kind: 'frame', rad: 2 });
      CHAN.inBay = (x, y) => { const [a, b] = CHAN.gate; return x > 70 && x < 214 && y > G1(370) && (y - a[1]) * (b[0] - a[0]) - (x - a[0]) * (b[1] - a[1]) < 0; }; }
    else if (K.LIP_CAP && GYM.lines.L1 && GYM.lines.L2) wall([GYM.lines.L1[288], GYM.lines.L2[14]], { draw: false, kind: 'frame', rad: 2 });
    // THE OUTLANES' KICKBACKS under the drawing's feet. Its wing on the left closes over the outlane round the house's post at a
    // ball's width (its mouth, 30.9): the kicked ball, straight up, must come up that curve, and does from x 62 to 68 (from
    // the wall's 60 it struck the wing's toe and the post, and fell back: 0 of 60); it is kicked from 65. On the right the
    // bank's foot (pass 2.1's one arc over the post) threw it down into the post from anywhere in the lane (0 of 60): over
    // the outlane it stands GP.footLift (6) higher than drawn, the least that throws every ball back over the post (4: 30 of
    // 30, 3: 8 of 30), fading to the drawing's line at its nose and off the table at the right
    // (2026-12-10, the review of fix-notes: the gym is the easiest room, and its left kick, from 65 at the kit's 640, threw a third
    // of its balls between the flippers: kicked that hard the ball clears the left sling's top and flies across to the gap; a
    // little softer it strikes the sling's top and drops onto the inlane, as every other room's does. Measured on the rules
    // test's 27 drops and 783 more (fixes/land/gymsweep.js): from 65 at 640, 67 down and 41 between the flippers of 108; from 67
    // at 575, 798 on the inlane or a flipper of 810, 12 between, none lost. Softer than 570 it falls back into the outlane, at
    // 67.5 it begins to; from 66.5 to 67 and 575 to 578 it holds. Its kick its own: Q.kv, read by the kickbacks below)
    KICKS.forEach((Q) => { if (Q.room === 0 && Q.side === 0) { Q.x = 67; Q.kv = 575; } });
    GP.v31.pitW = GP.v31.pit.poly.map(([x, y]) => [x, ROOMS[0].y0 + y]);      // (THE PIT's pocket in the table's terms: a ball at rest in it is taken)
    // THE SLINGS' TOPS AS DRAWN (pass 3.1): the drawing rounds each sling's top corner at 8, its rubber's tip 26 below the corner;
    // the finishing kit's apex post (K.SLING_APEX) stands nearly at the corner, and there the right one stood across the only line
    // into THE PIT's mouth (the pit's axis, run back, met it). Rebuilt here for the gym's two: the top post 8 round at 8 / sin(half
    // the corner) down its bisector, the belt's two walls from it re-laid as the outer tangents, the face's kick span with them
    for (const SL of SLINGS) if (SL.room === 0) {
      const si = SLINGS.indexOf(SL), V3 = SL.pts, [a, , c] = V3;
      let A2 = 0; for (let i = 0; i < 3; i++) { const p = V3[i], q = V3[(i + 1) % 3]; A2 += p[0] * q[1] - q[0] * p[1]; }
      const sg = A2 > 0 ? 1 : -1, PO = SL.posts.map((cc, i) => ({ c: cc.slice(), rho: SL.rho[i] }));
      { const V = V3[0], P = V3[2], N = V3[1], l1 = Math.hypot(P[0] - V[0], P[1] - V[1]), l2 = Math.hypot(N[0] - V[0], N[1] - V[1]), u1 = [(P[0] - V[0]) / l1, (P[1] - V[1]) / l1], u2 = [(N[0] - V[0]) / l2, (N[1] - V[1]) / l2];
        const half = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) / 2, bl = Math.hypot(u1[0] + u2[0], u1[1] + u2[1]), bi = [(u1[0] + u2[0]) / bl, (u1[1] + u2[1]) / bl], sd = 8 / Math.sin(half);
        PO[0] = { c: [V[0] + bi[0] * sd, V[1] + bi[1] * sd], rho: 8 }; }
      const NE = [0, 1, 2].map((i) => { const P = PO[i], Q = PO[(i + 1) % 3], dx = Q.c[0] - P.c[0], dy = Q.c[1] - P.c[1], L = Math.hypot(dx, dy), u = [dx / L, dy / L], pp = [sg * u[1], -sg * u[0]], be = (P.rho - Q.rho) / L, al = Math.sqrt(Math.max(0, 1 - be * be));
        return [al * pp[0] + be * u[0], al * pp[1] + be * u[1]]; });
      const wallOf = (i) => { const P = PO[i], Q = PO[(i + 1) % 3], n = NE[i]; return [P.c[0] + n[0] * (P.rho - 2), P.c[1] + n[1] * (P.rho - 2), Q.c[0] + n[0] * (Q.rho - 2), Q.c[1] + n[1] * (Q.rho - 2)]; };
      const fi = SEG.findIndex((q) => q[4] === SLING && q[5] === si), WF = wallOf(2), w0 = wallOf(0);
      SEG[fi][0] = WF[2]; SEG[fi][1] = WF[3]; SEG[fi][2] = WF[0]; SEG[fi][3] = WF[1];
      SEG[fi + 1][0] = w0[0]; SEG[fi + 1][1] = w0[1]; SEG[fi + 1][2] = w0[2]; SEG[fi + 1][3] = w0[3];
      const ci = CIRC.findIndex((q) => q[3] === SLINGPOST && q[4] === si); CIRC[ci][0] = PO[0].c[0]; CIRC[ci][1] = PO[0].c[1]; CIRC[ci][2] = 8;
      const FL = Math.hypot(c[0] - a[0], c[1] - a[1]), spOf = (x, y) => ((x - a[0]) * (c[0] - a[0]) + (y - a[1]) * (c[1] - a[1])) / FL, s0 = spOf(WF[2], WF[3]), s1 = spOf(WF[0], WF[1]);
      Object.assign(SL, { posts: PO.map((Q) => Q.c), rho: PO.map((Q) => Q.rho), belt: NE, kt: [(0.12 * FL - s0) / (s1 - s0), (0.88 * FL - s0) / (s1 - s0)] });
    }
    GYM.shoulder = V.shoulder.map(([x, ly]) => [x, G1(ly)]); wall(GYM.shoulder, { draw: false, kind: 'frame', rad: 0.5, fl: 0 });
    // (the ramp's top end on the deck: a one-way flap, drawn as a hinged flap standing on the deck (render3d's gates, G.gymDeck;
    // the drawing has none: at the coordinator's review no ball may seem to roll on an invisible edge). Up the ramp the ball passes it; coming
    // back down the deck it rolls along it, down to the left, over the shoulder's top and on down the deck's front to the rope's
    // cup, the deck's low end. Laid straight across the ramp's end (V.deckStop) it was a pocket: the deck's front rises from the
    // ramp's end to the shoulder (312 at x 166.5), so a ball that came down beside the ramp sat in the corner, 13 of 34 ramp
    // shots, 3 to 4 s, until the game's nudge. The flap runs from the deck's right side (x 248, y 297) to the shoulder's top)
    { const A = [248, 297], B = [166.5, 311.9], L = Math.hypot(B[0] - A[0], B[1] - A[1]), d = [(B[0] - A[0]) / L, (B[1] - A[1]) / L];
      gate((A[0] + B[0]) / 2, G1((A[1] + B[1]) / 2), [-d[1], d[0]], L / 2, 0, 1); GATES[GATES.length - 1].gymDeck = true; GYM.deckFlap = GATES.length - 1;      // (n: up the deck, the way it passes)
      GYM.deckStop = [[A[0], G1(A[1])], [B[0], G1(B[1])]]; }
    GYM.gap = V.gap.map(([x, ly]) => [x, G1(ly)]);
    // the floor's edge of the block, for the tools: the frame's face seen from the floor, from the F I T lanes' side (the deck's
    // right lip, then the ramp's) and from the bay (the wall bars' lip): each a point on it and the way out from it
    const RG = RAMP_G, bridge = (x, y) => { let d = 1e9, sv = 0; for (let i = 0; i < RG.n; i++) { const e = Math.hypot(x - RG.X[i], y - RG.Y[i]); if (e < d) { d = e; sv = RG.S[i]; } } return sv > 73.6 && sv < 232 && d < 50; };
    const L3c = GYM.lines.L3.concat([[22, GYM.lines.L3[GYM.lines.L3.length - 1][1]], [22, GYM.lines.L3[0][1]]]);
    GYM.solid = (x, y) => (inPoly(x, y, GYM.lines.L1) || inPoly(x, y, GYM.lines.L2) || inPoly(x, y, L3c)) && !bridge(x, y);
    const scan = (ly, x0, x1) => { for (let x = x0; x > x1; x -= 0.5) if (GYM.solid(x, G1(ly))) return [x + 0.5, G1(ly)]; return null; };
    GYM.faceFit = []; for (let ly = 20; ly <= 590; ly += 10) { const p = scan(ly, 330, 150); if (p) GYM.faceFit.push(p); }
    GYM.faceBay = []; for (let ly = 400; ly <= 690; ly += 10) { const p = scan(ly, ly < 512 ? 185 : 175, 40); if (p) GYM.faceBay.push(p); }
    GYM.left = GYM.faceFit; GYM.bay = BAYF; GYM.nose = []; GYM.face = []; GYM.pier = []; GYM.rim = [];
    // THE RUNNING TRACK: its walls the kerb (inside) and the bank's edge (outside, round THE PIT); the tools' inner wall is the
    // kerb's face toward the F I T lanes, in order up the track
    { const T = TRACK, nearK = (x, y) => { let d = 1e9, k = 0; for (let i = 0; i < T.n; i++) { const e = Math.hypot(x - T.X[i], y - T.Y[i]); if (e < d) { d = e; k = i; } } return { d, k }; };
      const inner = GYM.lines.kerb.map((p) => Object.assign(nearK(p[0], p[1]), { p })).filter((q) => q.d > 33).sort((a, b) => a.k - b.k).map((q) => q.p);
      GYM.chute = [inner, GYM.lines.bank]; }
    { const e = TRACK.n - 1; gate(TRACK.X[e] - 2, TRACK.Y[e], [-1, 0], GP.chuteW, 0); GYM.chuteFlap = GATES.length - 1; }
    GYM.apron = [];
  } else if (GP.div) {
    // THE GYM RE-DIVIDED (gym-div, 2026-12-08), its walls floor by floor.
    // Floor 0: THE BLOCK on the left (the climbing frame, its deck on top, and the wall bars below it), its face from the
    // ceiling down the deck's right side, along the deck's front edge and on down the wall bars' S to the outlane's deflector
    GYM.left = [[240, G1(12)]].concat(BAYF.filter((p) => p[1] >= G1(300)));
    // (GP.nullWalls: the rules test's --break leaves a wall out. It must be done here: the walls are copied into the grid below)
    const nullW = (k) => !!(GP.nullWalls && GP.nullWalls.includes(k));
    if (!nullW('left')) wall(GYM.left, { fl: 0, draw: false, kind: 'bay' });
    GYM.bay = BAYF; GYM.nose = []; GYM.face = []; GYM.pier = [];
    // Floor 1, THE DECK: its right side (over the F I T lanes' left guide) and its front edge, then its low edge across the
    // wall bars' top to the ladder's gap at the left wall (open: a ball there drops into the ladder lane, sensors)
    GYM.rim = GP.rim.map(([x, ly]) => [x, G1(ly)]);
    wall([[240, G1(12)]].concat(GYM.rim), { fl: 1, draw: false, kind: 'deck' });
    GYM.gap = GP.gap.map(([x, ly]) => [x, G1(ly)]);
    // the ramp's end on the deck: a flap across it (a ball on the deck does not roll back down the ramp)
    // (the rim's own line closes the deck in front of the ramp's end; this flap is the ramp's last stretch, inside the rim)
    // THE CHUTE (floor 0): its walls either side of its line, from the mouth's posts (36 out) narrowing to chuteW by 40 along,
    // to its end under the ceiling; the end has a flap (out only) that the stopwatch kicks the ball through
    const W0 = GP.trackMouth, W1 = GP.chuteW, off = (sv) => W1 + (W0 - W1) * Math.max(0, 1 - sv / 40);
    GYM.chute = [1, -1].map((sd) => { const C = []; for (let i = 0; i < TRACK.n; i++) C.push(railSide(TRACK, TRACK.S[i], TRACK.S[i], sd * off(TRACK.S[i]))[0]); return C; });
    GYM.chute.forEach((C, k) => { if (!(k === 0 && nullW('chute'))) wall(C, { draw: false, kind: 'chute', rad: 2 }); });
    { const e = TRACK.n - 1; gate(TRACK.X[e] - 2, TRACK.Y[e], [-1, 0], W1, 0); GYM.chuteFlap = GATES.length - 1; }
    // the chute's foot: from its mouth's outer post to the right wall over the outlane's deflector, closing the old rack's bay
    // behind the chute (the rack stands in the open now: only a flip off the left flipper's tip reached the bay, and came back)
    GYM.apron = [GYM.chute[1][0], [560, G1(690)]];
    wall(GYM.apron, { draw: false, kind: 'chute', rad: 2 });
  } else {
    // the balcony's face: the running track's inner edge (GP.face from its centre line) from where the track reaches the
    // deck, up the S, round the corner and along the top until it meets the pier
    let iDeck = 0; while (iDeck < TRACK.n - 1 && TRACK.Z[iDeck] < GP.deck + 4.8) iDeck++;
    const face = [];
    for (let i = iDeck; i < TRACK.n; i++) {
      const j0 = Math.max(0, i - 1), j1 = Math.min(TRACK.n - 1, i + 1), tx = TRACK.X[j1] - TRACK.X[j0], ty = TRACK.Y[j1] - TRACK.Y[j0], l = Math.hypot(tx, ty) || 1;
      const q = [TRACK.X[i] + (ty / l) * GP.face, TRACK.Y[i] - (tx / l) * GP.face];
      if (q[1] > G1(92) && q[0] < 400) break;
      if (!face.length || Math.hypot(q[0] - face[face.length - 1][0], q[1] - face[face.length - 1][1]) >= 6) face.push(q);
    }
    const P0 = GP.pier, pier = [[P0.x1, G1(100)], [P0.x1, G1(126)], [P0.x1 - 12, G1(P0.edge)], [P0.x0, G1(P0.edge)]];
    GYM.iDeck = iDeck; GYM.deckS = TRACK.S[iDeck]; GYM.face = face; GYM.pier = pier;
    GYM.lower = [[560, face[0][1]], face[0]];
    // floor 0: the balcony's lower edge, its face, and the pier's underside over the lanes
    wall(GYM.lower, { fl: 0, draw: false });
    wall(face.concat(pier), { fl: 0, draw: false, kind: 'balcony' });
    // floor 0, the left: the climbing frame's side and the vaulting box's, round the vault's nose, and on down the bay's face
    // to the outlane's deflector (the climbing frame, the vault and the bay are one solid block behind it)
    const V = GP.vault, nose = [];
    for (let a = 5; a <= 100; a += 5) { const r = a * Math.PI / 180; nose.push([V.cx + V.ax * Math.cos(r), G1(V.cy + V.by * Math.sin(r))]); }
    const bayLow = BAYF.filter((p) => p[1] >= G1(425));
    GYM.nose = nose; GYM.bay = BAYF; GYM.left = [[V.x1, G1(P0.edge)], [V.x1, G1(V.cy)]].concat(nose, bayLow);
    wall(GYM.left, { fl: 0, draw: false, kind: 'bay' });
    // floor 1, THE PIER: its two sides and the stopwatch standing on it; a ball rolls off its front edge into the lanes
    wall([[P0.x0 + 2, G1(12)], [P0.x0 + 2, G1(P0.edge + 16)]], { fl: 1, draw: false });
    wall([[P0.x1, G1(12)], [P0.x1, G1(P0.edge + 16)]], { fl: 1, draw: false });
    post(GP.dial[0], G1(GP.dial[1]), GP.dial[2], false, 1);
  }

  // ---------- THE TANK's walls, floor by floor (plan 2) ----------
  const TANK = true;      // (the drawing asks whether this tank is the one built)
  const E6 = TP.e6, POOL_EDGE = TP.poolEdge;      // (the deck's front edge, left to right; the pool's outline)
  // (the way up's wall, sd 1 its left as it climbs: half its width at path length sv; its walls from the mouth to where it passes ly yTop)
  function chuteOff(sv) { const u = Math.max(0, Math.min(1, sv / TP.chuteFlare)); return TP.chuteW + (TP.chuteMouth - TP.chuteW) * (1 - u * u * (3 - 2 * u)); }
  function chuteSide(r, b, sd, out0) {
    const out = [];
    for (let i = 0; i < r.n; i++) { if (r.S[i] > b + 1e-6) break; const j0 = Math.max(0, i - 1), j1 = Math.min(r.n - 1, i + 1), tx = r.X[j1] - r.X[j0], ty = r.Y[j1] - r.Y[j0], l = Math.hypot(tx, ty) || 1, o = sd * (chuteOff(r.S[i]) + (out0 || 0));
      out.push([r.X[i] + (ty / l) * o, r.Y[i] - (tx / l) * o]); }
    return out;
  }
  // how far a point is past the deck's front edge (+ on the floor's side); a ball on the deck past it by WING_DY has fallen off
  function wingOut(x, ly) {
    let bd = 1e9, sd = -1e9;
    for (let i = 1; i < E6.length; i++) { const a = E6[i - 1], b = E6[i], dx = b[0] - a[0], dy = b[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (ly - a[1]) * dy) / (dx * dx + dy * dy || 1)));
      const px = a[0] + u * dx, py = a[1] + u * dy, d = Math.hypot(x - px, ly - py); if (d < bd) { bd = d; sd = (x - px) * -dy + (ly - py) * dx >= 0 ? d : -d; } }
    return sd;
  }
  const wingFell = (x, ly) => ly > 120 && wingOut(x, ly) > K.WING_DY;
  // the solid parts' outlines on the floor, room-local (the drawing's fairings stand on them)
  const CAGE = (() => { const C = TP.crane, a = C.a * Math.PI / 180; return [[-27.5, 22], [-27.5, -24], [27.5, -24], [27.5, 22]].map(([u, v]) => [C.pad[0] + u * Math.cos(a) + v * Math.sin(a), C.pad[1] - u * Math.sin(a) + v * Math.cos(a)]); })();
  // (behind the hose panel, the dive lights and the crane's platform the plan left corners a ball lay in: each is filled, its top a slope)
  const HOSEB = [[22, 462], [100, 497], [109, 515]], LIGHTB = [[578, 496], [529, 526], [519, 536]];
  {
    const P = ([x, ly]) => [x, T1(ly)], F = TP.e6Foot;
    // floor 0: the deck's face, F out from its edge, on to the way up's side
    const face = E6.map((p, i) => { const a = E6[Math.max(0, i - 1)], b = E6[Math.min(E6.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / l * F, p[1] + (b[0] - a[0]) / l * F]; });
    wall([[22, face[0][1]]].concat(face, [[532, 136]]).map(P), { fl: 0, draw: false });
    // the crane's platform: three sides, and closed behind to the deck's face
    wall(CAGE.map(P), { fl: 0, draw: false, rad: 2.5 }); wall([CAGE[2], [96, 346]].map(P), { fl: 0, draw: false, rad: 2.5 });
    // the way up: its two sides, a post at each jamb
    { const T = TUBES[1], sT = (() => { for (let i = 0; i < T.n; i++) if (T.Y[i] <= T1(176)) return T.S[i]; return T.L; })();
      for (const sd of [1, -1]) wall(chuteSide(T, sT, sd, 2.5), { fl: 0, draw: false, rad: 2.5 });
      for (const g of T.gate) post(g[0], g[1], 5, false, 0); }
    // the hose panel and the dive lights
    { const f = turned(TP.hoses.a), H = TP.hoses.at, e = (p, u, z) => [p[0] + f[1] * u + f[0] * z, p[1] - f[0] * u + f[1] * z];
      wall(HOSEB.concat([e(H[2], 14, 6), e(H[0], -14, 6), [22, 578]]).map(P), { fl: 0, draw: false, rad: 3 }); }
    { const f = turned(TP.lights.a), b = TP.lights.at[1]; wall(LIGHTB.concat([[571, 606], [578, 608]]).map(P), { fl: 0, draw: false, rad: 3 }); post(b[0], T1(b[1]), 11, false, 0); void f; }
    // the station: its shell with a crowned back, the airlock's mouth, and a solid wing on each side
    { const [sx, sy0] = TP.station.at, half = (sd) => [[sx, sy0 - 52], [sx + sd * 18, sy0 - 48], [sx + sd * 28, sy0 - 38], wingAt(sd, 2, -23), wingAt(sd, 76, -21), wingAt(sd, 80, -10), wingAt(sd, 78, -2), wingAt(sd, 0, -2), [sx + sd * 32, sy0 + 32], [sx + sd * 25, sy0 + 35], [sx + sd * 24, sy0 + 16], [sx, sy0 + 16]];
      for (const sd of [-1, 1]) wall(half(sd).map(P), { fl: 0, draw: false, rad: 3 }); }
    // floor 1, THE DECK: its rail from the left wall to the opening between the flippers, and on up to its right side
    const [g0, g1] = TP.deckGap, y0 = E6.reduce((m, p) => (Math.abs(p[0] - 22) < Math.abs(m[0] - 22) ? p : m))[1];
    wall([[22, y0]].concat(E6.filter((p) => p[0] > 22 && p[0] <= g0)).map(P), { fl: 1, draw: false, rad: 2 });
    wall(E6.filter((p) => p[0] >= g1 && p[0] < TP.deckR).concat([[TP.deckR, 135], [TP.deckR, 12]]).map(P), { fl: 1, draw: false, rad: 2 });
    for (const q of TP.feed) if (q) wall(q.map(P), { fl: 1, draw: false, rad: 2 });
    // the control room's hut
    { const [a, b, y] = TP.hut; wall([[a, 12], [a, y - 5], [a + 5, y], [b - 5, y], [b, y - 5], [b, 12]].map(P), { fl: 1, draw: false, rad: 2 }); }
  }

  // ---------- THE HALL as a building: its walls, floor by floor (2026-12-01) ----------
  const H1 = (ly) => ROOMS[2].y0 + ly;
  // (junction-organic, hall/pad, 2026-12-11) THE LAUNCH CHUTE: the hall's way up drawn as one red chute on the centrifuge's
  // throw line, from the deck to the roof hatch over the pad's apron (junctions.js buildHallPad). Its plinth's front on the
  // deck, hall-local x, y, left end to right end (both on the roof's edge, y 12). ?jhp=0: today's roof hatch and bar
  // (hall-plinth, 2026-12-11: its front rounded round THE DROGUE, HP.drogue.r from its middle, 150 degrees to -30; was [190, 66],
  // [208, 75], [216, 74], [222, 62], [236, 36] between [166, 52] and [244, 18])
  const JHP = HP && HP.cfHole && !(typeof location !== 'undefined' && /[?&]jhp=0(&|$)/.test(location.search)) ? { plinth: [[185, 12], [168, 34], [160, 44], [166, 52]].concat(
    HP.drogue ? Array.from({ length: 10 }, (_, k) => { const a = (150 - k * 20) * Math.PI / 180; return [HP.drogue.at[0] + HP.drogue.r * Math.cos(a), HP.drogue.at[1] + HP.drogue.r * Math.sin(a)]; }) : [[190, 66], [208, 75], [216, 74], [222, 62], [236, 36]],
    [[244, 18], [243, 12]]) } : null;
  // (junction-organic, 2026-12-11, the owner's morning note: "3, 4 don't seem dependent on the player and the player has no
  // control over whether it goes in once open") THE G-LANE IS THE WAY UP. The hall's own lane up the left wall, off the right
  // flipper (the Centrifuge mission's shot), ends in the pump-room kicker's cup. Shut, the kicker throws the ball over the pump
  // room onto the gallery, as before (nothing of the room's play changes until it opens). Open (hallOpen), it fires the ball
  // (v3, 2026-12-11, the owner: "I can't tell what is happening": the floor stays flush with the lane's to past the cup's rim, so
  // the lane and the channel are one piece, junctions.js; the heights are the drawing's only, the rail is flat)
  // straight on up THE LAUNCH CHANNEL: one red channel from the cup straight on up the left wall to the hatch on the pump room's
  // tongue (66, -20), where the stage is won. (v2, the owner 12-11: "is it obstructed by the flipper when it lands": the first
  // hatch, (228, -12), stood under the pad's left flipper's tip on a phone; this one is 90 clear of either flipper's sweep, and
  // the pad's arrival comes in down its left inlane: ARRIVE, nextStage) Miss the lane's mouth, or come up it too weakly, and the ball does not go up. A flat rail with no
  // walls (it lies over the pump room and the plinth, where no ball rolls). Its points: hall-local x, y, the floor's height (its
  // first metres low between the lane's walls, so the shut throw passes over the barrier at its mouth; junctions.js draws it).
  // The centrifuge no longer carries the ball up: its cup always gives the gentle ride (catchLow). ?jhp=0: the lit centrifuge
  // throws the ball up, as before
  const GUP = JHP && HP.glane ? rail({ name: 'glaneUp', flat: true, lift: K.GUP_V, fl0: 0, fl1: 1, pts: [[63, 284, 0], [63, 276, 0.5], [63.5, 264, 1], [64, 250, 1.5],
    [64.5, 234, 2], [65, 214, 2.5], [65.5, 190, 4], [66, 160, 12], [66, 130, 30], [66, 100, 42], [66, 70, 47], [66, 40, 46], [66, 16, 44], [66, -2, 42],
    [66, -12, 38], [66, -20, 28], [66, -20, 8]].map(([x, y, z]) => [x, H1(y), z]) }) : null;
  // THE PAD'S ARRIVAL from the launch channel (v2): the ball comes up out of the way-in at the top of the pad's left inlane (pad-local
  // 116, 822, under the inlane's rollover) and rolls down the inlane onto the raised left flipper (held up, the keys not read),
  // where it comes to rest in the cradle and is held as every stage's ball is (holdBall): flip to start. Nothing swings at it.
  // (first ARRIVE.delay s the ball waits under the way-in, the chevrons from the hatch running up to it: junctions.js)
  const ARRIVE = GUP ? { x: 116, ly: 822, vy: 40, delay: 0.5, maxT: 4 } : null;
  const HALL = {};
  {
    const at = (a) => [300 + HP.faceR * Math.cos(a * Math.PI / 180), H1(352 - HP.faceR * Math.sin(a * Math.PI / 180))];
    const arc = (a0, a1, step) => { const o = [], st = a1 > a0 ? step : -step; for (let a = a0; st > 0 ? a < a1 - 0.3 : a > a1 + 0.3; a += st) o.push(at(a)); o.push(at(a1)); return o; };
    const sAt = (sv) => railSide(SIMR, sv, sv, 0)[0];
    // the doorway: the simulator ramp's sides where it meets the face, at deck height
    const dL = railSide(SIMR, SIMR.faceS, SIMR.faceS, 23)[0], dR = railSide(SIMR, SIMR.faceS, SIMR.faceS, -23)[0];
    const door = HP.simDoor ? HP.simDoor.map(([x, ly]) => [x, H1(ly)]) : [dL, dR].sort((p, q) => p[0] - q[0]);
    HALL.door = door; HALL.drop = [door[1], P(2, HP.dropR[0], HP.dropR[1])];
    // the screens' gaps in the face and the railing, either side of each screen's middle (its half-length, 13, and its rad)
    // (the screens' ends exactly: the railing and the face are as thick as a screen (rad 4), one smooth surface; with the
    // railing thinner, a screen's end stood 4 proud of it, a step a slow ball stopped against)
    const gaps = HP.screenA.map((a) => [a - 3.8, a + 3.8]).sort((p, q) => q[0] - p[0]);
    const broken = (a0, a1) => { const out = []; let hi = a0; for (const [g0, g1] of gaps) { if (g1 < a1 || g0 > hi) continue; if (hi - g1 > 1) out.push(arc(hi, g1, 1.5)); hi = g0; } if (hi - a1 > 1) out.push(arc(hi, a1, 1.5)); return out; };
    // floor 0: the pump room's lower edge, then the gallery's face round to under the doorway and the drop's edge to the
    // right wall (the simulator ramp passes over it at deck height)
    // (glane-flags: from after the gallery's end, HP.pump[4], which the face's wall below starts from)
    const pumpLow = HP.pump.slice(5).reverse().map(([x, ly]) => P(2, x, ly));      // (40,250) ... the face ... its round up into the gallery's end
    HALL.pump = HP.pump.map(([x, ly]) => P(2, x, ly));
    wall(pumpLow.concat([arc(HP.face[0], HP.face[0], 1)[0]]), { fl: 0, draw: false, kind: 'pump' });
    HALL.face = arc(HP.face[0], HP.face[1], 1.5);
    for (const seg of broken(HP.face[0], 12)) wall(seg, { fl: 0, draw: false, kind: 'gallery', rad: 4 });
    wall([arc(12, 12, 1)[0], door[1], HALL.drop[1]], { fl: 0, draw: false, kind: 'gallery' });
    // the simulator ramp's lane on the floor: solid from its mouth to the face (the capsule and its legs stand over it)
    // (on past the face, so the lane's sides meet the face and the drop's edge with no gap a ball could slip in by)
    for (const sd of [1, -1]) wall(railSide(SIMR, 8, Math.min(SIMR.L, SIMR.faceS + 14), sd * 28), { fl: 0, draw: false });
    // floor 1, THE GALLERY: the railing along the lip, broken by the screens, down to the doorway; a flap across the
    // doorway (out of the ramp onto the deck, nothing back down it); its left end against the pump room. Off its bottom
    // edge (the drop, open) a ball falls to the floor (step: HALL.drop)
    // (it ends at 29 degrees, clear of the ball the capsule launches up out of the doorway: at 25 its end was 13 from that
    // ball's line and turned every launch away from the beacons)
    for (const seg of broken(HP.stairs, 29)) wall(seg, { fl: 1, draw: false, kind: 'railing', rad: 4 });
    wall([arc(29, 29, 1)[0], door[0]], { fl: 1, draw: false, kind: 'railing' });
    const t1 = (() => { const a = sAt(SIMR.faceS - 6), b = sAt(SIMR.faceS + 6), l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; })();
    const dm = [(door[0][0] + door[1][0]) / 2, (door[0][1] + door[1][1]) / 2];
    gate(dm[0], dm[1], t1, Math.hypot(door[1][0] - door[0][0], door[1][1] - door[0][1]) / 2, 2, 1);
    HALL.flap = GATES.length - 1;
    // the ramp's right side, on down past the drop's edge: a ball in the air off the drop cannot pass under the flap into
    // the ramp's lane (one did, 2 in 450)
    { const a = door[1], b = [a[0] - t1[0] * 30, a[1] - t1[1] * 30]; wall([a, b], { fl: 1, draw: false }); }
    wall([arc(HP.face[0], HP.face[0], 1)[0], P(2, 170, 168), P(2, 170, 110), P(2, 165, 12)], { fl: 1, draw: false, kind: 'gallery' });
    // (junction-organic, hall/pad, 2026-12-11) the launch chute's plinth at the roof's edge: a ball on the deck meets its front
    // (junctions.js buildHallPad draws it on this outline)
    if (JHP) wall(JHP.plinth.map(([x, y]) => P(2, x, y)), { fl: 1, draw: false, kind: 'plinth', rad: 3 });
    // the drop's line, and the ball past it falls: y on it at x
    const [da, db] = HALL.drop; HALL.dropY = (x) => da[1] + (x - da[0]) * (db[1] - da[1]) / (db[0] - da[0]);
    // (2026-12-10) the deck's outline, the drawing's (render3d HALLB.DP): the roof's edge, the right wall, the drop to the
    // doorway, the railing's last stretch, the face round to its left end, the gallery's end against the pump room. A ball the
    // centrifuge lets go comes down on it inside this (cfGround)
    HALL.deckPoly = [P(2, 165, 12), P(2, 560, 12), HALL.drop[1], HALL.drop[0], door[0]].concat(arc(29, HP.face[0], 1.5), [HALL.pump[3], HALL.pump[2]]);
    // the loop's posts where its wire runs over the gallery: one every 48 of its length, a ball on the deck strikes them
    // (the renderer stands its posts here; a ball rolling along the top of the deck went through them, 2026-12-02)
    HALL.loopPosts = [];
    // (the loop's wire stood on the deck on posts; the G-lane's throw flies over it, nothing stands there)
    if (!HP.glane) { const inDeck = (x, y) => Math.hypot(x - 300, y - H1(352)) > HP.faceR + 4 && x > 175 && y < H1(300);
      let acc = 0; for (let i = 1; i < LOOP.n; i++) { acc += Math.hypot(LOOP.X[i] - LOOP.X[i - 1], LOOP.Y[i] - LOOP.Y[i - 1]);
        if (acc < 48 || LOOP.L - LOOP.S[i] < 24 || !inDeck(LOOP.X[i], LOOP.Y[i])) continue; acc = 0;
        HALL.loopPosts.push([LOOP.X[i], LOOP.Y[i]]); post(LOOP.X[i], LOOP.Y[i], 4, false, 1); } }
    // (trio-div, 2026-12-08) THE G-LANE's walls up the left wall, round the pump-room kicker's cup at its top; the kickbacks'
    // gates across the outlanes (as the fuel tanks')
    if (HP.glane) { HALL.glane = chuteWalls(LOOP, [HP.glane.cup[0], H1(HP.glane.cup[1])], CHUTE_ID, HP.glane.flare, HP.glane.foot && HP.glane.flare.round ? HP.glane.foot.map(([x, y]) => [x, H1(y)]) : null); HALL.kbGates = kbGates(2, HP.kbGateY); }
    // (the hall's rebuild) the G-lane's foot: its face shuts the slot between the flare and the cabinet wall (HP.glane.foot)
    // (2026-12-10: the face is the outer wall's own now, the line 5 in from it: footRound. Without the round, its own wall)
    if (HP.glane && HP.glane.foot && !HP.glane.flare.round) wall(HP.glane.foot.map(([x, y]) => [x, H1(y)]), { fl: 0, draw: false, kind: 'glaneFoot' });
  }

  // ---------- THE ENGINES as a building: its walls, floor by floor (2026-12-02) ----------
  const ENG = {};
  {
    const P = (x, ly) => [x, E3(ly)];
    const domeRim = (x) => EP.domeC[1] + Math.sqrt(EP.domeR * EP.domeR - (x - EP.domeC[0]) ** 2);
    ENG.domeRim = domeRim;
    // the two vent stacks: round towers in the top corners, standing on both floors
    EP.stacks.forEach(([x, ly, r]) => CIRC.push([x, E3(ly), r, POST, -1, -1]));
    // floor 0: the skirt's face, its rim from stack to stack, under the lanes too (a ball the valves kick up meets it: as on the
    // tank's gantry and the gym's platform, a lane over a bumper was a loop)
    ENG.rim = EP.rim.map(([x, ly]) => P(x, ly));
    // (rebuild-pad: the face rounded, EP.rimR; the 3D draws the face on this line. A corner rounded at radius r: the two straights
    // cut back to where an arc of radius r meets them tangent, at most 0.45 of the shorter, the arc every 2)
    ENG.rimSoft = (() => { const R0 = EP.rimR || [], skip = EP.rimSkip || [], P = ENG.rim.filter((p, i) => !skip.includes(i)), rr = R0.filter((r, i) => !skip.includes(i)), out = [P[0]];
      for (let i = 1; i < P.length - 1; i++) { const a = P[i - 1], b = P[i], c = P[i + 1], r = rr[i] || 0, l1 = Math.hypot(a[0] - b[0], a[1] - b[1]), l2 = Math.hypot(c[0] - b[0], c[1] - b[1]);
        const u1 = [(a[0] - b[0]) / l1, (a[1] - b[1]) / l1], u2 = [(c[0] - b[0]) / l2, (c[1] - b[1]) / l2], th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1])));
        if (!r || th > Math.PI - 0.02) { out.push(b); continue; }
        const t = Math.min(r / Math.tan(th / 2), 0.45 * Math.min(l1, l2)), re = t * Math.tan(th / 2), wv = [u1[0] + u2[0], u1[1] + u2[1]], wl = Math.hypot(wv[0], wv[1]) || 1, d = re / Math.sin(th / 2);
        const C = [b[0] + wv[0] / wl * d, b[1] + wv[1] / wl * d], p1 = [b[0] + u1[0] * t, b[1] + u1[1] * t], p2 = [b[0] + u2[0] * t, b[1] + u2[1] * t];
        const a1 = Math.atan2(p1[1] - C[1], p1[0] - C[0]); let da = Math.atan2(p2[1] - C[1], p2[0] - C[0]) - a1; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        const k = Math.max(2, Math.ceil(Math.abs(da) * re / 2)); for (let j = 0; j <= k; j++) out.push([C[0] + Math.cos(a1 + da * j / k) * re, C[1] + Math.sin(a1 + da * j / k) * re]); }
      out.push(P[P.length - 1]); return out; })();
    wall(ENG.rimSoft, { fl: 0, draw: false, kind: 'skirt', rad: 3 });
    // the oxygen locker: the alcove's outline in the left wall
    ENG.locker = EP.locker.map(([x, ly]) => P(x, ly));
    wall(ENG.locker, { fl: 0, draw: false, kind: 'locker' });
    // floor 1, THE SKIRT: the dome's rim across its top, stack to stack; its railing down each side to the lanes' gaps (the
    // stretch between the gaps is open: the drop)
    ENG.top = []; for (let x = 110; x <= 490; x += 10) ENG.top.push(P(x, domeRim(x)));
    wall(ENG.top, { fl: 1, draw: false, kind: 'dome' });
    // (pad-div: the railing down the column's left side to the lobe's foot, and up the lobe's right side to the right stack;
    // the lobe's foot between them is open: the drop)
    const [d0, d1] = EP.rimDrop;
    wall(ENG.rim.slice(0, d0 + 1), { fl: 1, draw: false, kind: 'railing', rad: 3 });
    wall(ENG.rim.slice(d1), { fl: 1, draw: false, kind: 'railing', rad: 3 });
    // the LOX line's landing: its right wall
    { const L = EP.landing; wall([P(L.x1, L.top), P(L.x1, EP.rim[d0][1])], { fl: 1, draw: false, kind: 'railing', rad: 3 }); }
    // past the lobe's foot (room-local, + below it): flat to its corner, then the 45-degree edge up to the lobe's right side
    { const [A, B, C] = EP.rim.slice(d0, d1 + 1), nl = Math.hypot(C[0] - B[0], C[1] - B[1]), nx = (B[1] - C[1]) / nl, ny = (C[0] - B[0]) / nl;
      ENG.pastDrop = (x, ly) => (x <= B[0] ? ly - A[1] : (x - B[0]) * nx + (ly - B[1]) * ny); }
    ENG.dropD = 20;      // a ball on the skirt this far past the foot has dropped off it onto the bay's floor
    // KICKBACKS BEHIND GATES (pad-div, 2026-12-08, Space Cadet's lower third): a flap across each outlane's top. It lets a ball
    // in, and out again only the ball its kickback has just thrown back up (GATES' `open`, the one new thing a gate can have:
    // while it says so, the flap swings both ways). The flipper house's walls are not touched
    ENG.kbGates = kbGates(3, EP.kbGateY, 0, 88);      // (lacerta-div: the one gate builder, kbGates)
    ENG.deckPoly = ENG.rim.concat(ENG.top.slice().reverse());
    // (rebuild-pad, 2026-12-09) THE COUNTDOWN WINDOW's five numbered lamps, 5 to 1 (the approved drawing's suggestion: they show
    // the Countdown mission's steps). How many are lit, from the 5: one as the Countdown starts, one more for each of its four
    // steps done (an arm, the other arm, the vent stack, the LOX line: liftoff), so all five once it has passed. `next`: the
    // lamp the step now running will light (it blinks), -1 when none. Not running and not passed: none lit
    ENG.countLit = (w) => { const M = w.g.M && w.g.M[3]; if (!M || !K.ENG_MIS) return { n: 0, next: -1 };
      if (M.passed[EXAM] >= 0) return { n: 5, next: -1 };
      if (M.run !== EXAM) return { n: 0, next: -1 };
      return { n: 1 + M.step, next: 1 + M.step < 5 ? 1 + M.step : -1 }; };
    const onDeck = (r, i) => inPoly(r.X[i], r.Y[i], ENG.deckPoly);
    const firstOn = (r) => { for (let i = 0; i < r.n; i++) if (onDeck(r, i)) return r.S[i]; return r.L; };
    // the rides' landings on the deck are walled down to it (a ball on the deck goes round them, never under or through):
    // the LOX line from just short of the rim to its fork, the fork's down branch, and the up branch until it clears a ball
    // on the deck; the fuel line from just short of the rim to its end. A flap across each end lets the ball out, not in.
    // (pad-div: the LOX line lands inside the landing's walls, under its flap; the stack's kicker's lift is walled where it
    // comes out of the stack onto the skirt, a flap across its end)
    const W = K.R + 4, side = (r, a, b) => { for (const sd of [1, -1]) wall(railSide(r, a, b, sd * W), { fl: 1, draw: false, rad: 2 }); };
    const across = (r, sv) => { const a = railSide(r, sv, sv, W)[0], b = railSide(r, sv, sv, -W)[0]; wall([a, b], { fl: 1, draw: false, rad: 2 }); };
    ENG.loxIn = Math.max(0, firstOn(RAMP_E) - 12);
    ENG.stackIn = Math.max(0, firstOn(STACK_UP) - 12);
    side(STACK_UP, ENG.stackIn, STACK_UP.L); across(STACK_UP, ENG.stackIn);
    gate(STACK_UP.X[STACK_UP.n - 1], STACK_UP.Y[STACK_UP.n - 1], STACK_UP.t1, W, 3, 1); GATES[GATES.length - 1].rail = STACK_UP.id;
    // THE FUEL CHUTE's walls (pad-div), on the floor: its inner wall from the mouth up to the stack, its outer from the mouth
    // until it meets the room's wall. Its mouth flares (the owner's "mouths flare"): from the mouth's full width to the
    // chute's over its first FLARE
    { const r = RAMP_F, FW = EP.fuelW, MM = EP.fuelIn ? { 1: EP.fuelIn[0], '-1': EP.fuelIn[1] } : { 1: EP.fuelMouth, '-1': EP.fuelMouth }, FLARE = EP.fuelIn ? EP.fuelIn[2] : 40, sst = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
      const at = (sv, off) => { const p = railPos(r, sv), a = railPos(r, Math.max(0, sv - 1)), b = railPos(r, Math.min(r.L, sv + 1)), tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty) || 1; return [p[0] + (ty / l) * off, p[1] - (tx / l) * off]; };
      const wOf = (sv, sd) => FW + (MM[sd] - FW) * (EP.fuelIn ? Math.pow(Math.max(0, 1 - sv / FLARE), EP.fuelIn[3]) : 1 - sst(sv / FLARE));
      ENG.chuteSide = (sd) => { const C = []; for (let sv = 0; sv <= r.L + 1e-6; sv += 3) { const q = at(sv, sd * wOf(sv, sd)); if (sd < 0 && q[0] >= ROOMS[3].xr - 4) { C.push([ROOMS[3].xr - 2, q[1]]); break; } C.push(q); } return C; };
      ENG.chuteIn = ENG.chuteSide(1); ENG.chuteOut = ENG.chuteSide(-1);
      wall(ENG.chuteIn, { fl: 0, draw: false, kind: 'chute', rad: 3 }); wall(ENG.chuteOut, { fl: 0, draw: false, kind: 'chute', rad: 3 });
      post(ENG.chuteIn[0][0], ENG.chuteIn[0][1], 4, false, 0); post(ENG.chuteOut[0][0], ENG.chuteOut[0][1], 4, false, 0); }
  }

  // ---------- THE FUEL TANKS as a building: their walls, floor by floor (2026-12-02) ----------
  const TNK = {};
  {
    const P = (x, ly) => [x, F4(ly)], PS = (pts) => pts.map(([x, ly]) => P(x, ly));
    // both floors: the riser, the tower closing the top-right corner (the feed line climbs inside it)
    TNK.riser = PS(FP.riser); wall(TNK.riser.concat([TNK.riser[0]]), { draw: false, kind: 'riser' });
    // floor 0, THE FEED CHUTE (trio-div, 2026-12-08): walled both sides, from where the mouth's side rails end to the kicker's
    // cup, and closed round the cup's far side; nothing gets in but through the mouth. The walls' faces 17 and 27 off the
    // ball's path (a line 22 out, radius 5): the ball on the chute 2 clear, as a solid ramp's skirt leaves it; 10 thick, as
    // the 3D draws them, so a free ball outside never stands in them
    TNK.chute = chuteWalls(RAMP_T, [FP.kickCup[0], F4(FP.kickCup[1])], CHUTE_ID);
    // the kickbacks behind gates (trio-div): a flap across each outlane, under the house's post tips (770) and over the outlanes'
    // rollovers (800)
    TNK.kbGates = kbGates(4, FP.kbGateY);
    // floor 0, THE LOX FLOOR: the tank's plinth (the island), the saddle under the deck's left slope, the vent stack between
    // the plinth and the left wall; the deck's face from the riser to the spillway, then the spillway chute's outer side down
    // to the drain valve's hood; the hood (its mouth to the right flipper); the ring frames' end plates; the pump's trough
    CIRC.push([FP.island[0], F4(FP.island[1]), FP.island[2], POST, -1, 0]);
    TNK.saddle = PS(FP.saddle); wall(TNK.saddle, { fl: 0, draw: false, kind: 'saddle' });
    TNK.vstack = PS(FP.vstack); wall(TNK.vstack, { fl: 0, draw: false, kind: 'vstack' });
    const M = FP.valve, Mx = M[0], My = M[1], HW = M[3], HL = M[4];
    const vp = (a, b) => [Mx + VPER[0] * a + VDIR[0] * b, F4(My + VPER[1] * a + VDIR[1] * b)];
    TNK.hood = { mouthR: vp(HW, 0), mouthL: vp(-HW, 0), backR: vp(HW, HL), backL: vp(-HW, HL) };
    TNK.face = PS(FP.face);
    // (option B, 2026-12-04: the hood is gone, and its walls with it; TNK.hood stays for the 3D until it is rebuilt)
    // (REBUILD, 2026-12-09) the deck's face and the spillway's outer side, one wall from the riser's face to the spillway's end:
    // the lip's line, 19 out from the lane's middle, radius 2.5 (its face 21.5 out, as drawn; inside, 16.5, the lane's side).
    // The spillway's inner side, the same, from inside the plinth (5.8 from it at the nearest, s 342) on down, so nothing gets
    // between the two; and a flap across the end that lets the deck's ball out and nothing back up
    wall(TNK.face.concat(PS(FP.spillOut)), { fl: 0, draw: false, kind: 'face', rad: 2.5 });
    wall(PS(FP.spillIn), { fl: 0, draw: false, kind: 'chute', rad: 2.5 });
    gate(SPILLW.X[SPILLW.n - 1], SPILLW.Y[SPILLW.n - 1], SPILLW.t1, 16, 4, 0); GATES[GATES.length - 1].rail = SPILLW.id;
    // the leak targets' bodies (option B): each target stands on a wedge from the side wall, its roof falling 30 degrees from
    // the wall to the face's upper end and its underside 30 degrees back up to the wall. (Bare, a target's back sloped down to
    // the wall and held a ball in the corner: 18 of 1,248 drops, measured 2026-12-04.) TNK.leakBody: the 3D's outlines.
    TNK.leakBody = LEAKS.map((id) => { const [x, y, tx, ty, h] = STANDS[id], e1 = [x + tx * h, y + ty * h], e2 = [x - tx * h, y - ty * h];
      const U = e1[1] < e2[1] ? e1 : e2, L = U === e1 ? e2 : e1, X0 = 40, k = Math.tan(30 * Math.PI / 180);
      const W = [X0, U[1] - (U[0] - X0) * k], B = [X0, L[1] + (L[0] - X0) * k];
      wall([W, U], { fl: 0, draw: false, rad: 3, kind: 'leakBody' }); wall([L, B], { fl: 0, draw: false, rad: 3, kind: 'leakBody' });
      return [W, U, L, B]; });
    { const inIsl = (i) => Math.hypot(PUMP.X[i] - FP.island[0], PUMP.Y[i] - F4(FP.island[1])) < FP.island[2] - 4;
      let sIn = PUMP.L; for (let i = 0; i < PUMP.n; i++) if (inIsl(i)) { sIn = PUMP.S[i]; break; }
      for (const sd of [1, -1]) wall(railSide(PUMP, 8, sIn + 6, sd * (FP.pumpHalf - 2)), { fl: 0, draw: false });
      for (const g of PUMP.gate) post(g[0], g[1], 5, false, 0);
      TNK.pumpIn = sIn; }
    // floor 1, THE FUEL DECK: its railing along the face, round the tank's back and up the slope (the spillway's edge between
    // the face and the tank's back is open: the drop); the L O X lanes' guides; the feed line's chute where it comes down to the
    // deck, walled, a flap across its end (since the tower door, 2026-12-04: from inside the riser, out of its door, to the flap)
    // (REBUILD: the face's railing is the fill lane's lip, 16.5 to 21.5 out; the deck's side of the lane has no wall)
    wall(TNK.face, { fl: 1, draw: false, kind: 'railing', rad: 2.5 });
    wall(PS(FP.isl.concat(FP.slope.slice(1))), { fl: 1, draw: false, kind: 'railing', rad: 3 });
    FP.lanes.guides.forEach((x) => { wall([P(x, FP.lanes.g0), P(x, FP.lanes.g1)], { fl: 1, draw: false, rad: 3, kind: 'lane' }); post(x, F4(FP.lanes.g0), 4.4, false, 1); post(x, F4(FP.lanes.g1), 4.4, false, 1); });
    // (REBUILD) the drop shaft: a glass column standing on the deck, half in the riser's face (the riser is the other half's
    // wall); the feed line's ball comes down inside it and out along the lane, with nothing to wall: the tower door's chute
    // and its flap are gone
    post(FP.shaft[0], F4(FP.shaft[1]), FP.shaft[2], false, 1);
    // the pump's exit where it comes down to the deck: walled, a flap at its end (as the feed line's chute)
    { const W = K.R + 4, r = PUMP; let s0 = r.L; for (let i = r.n - 1; i >= 0; i--) if (r.Z[i] >= FP.deck + K.RAMP_CLEAR) { s0 = r.S[i]; break; }
      for (const sd of [1, -1]) wall(railSide(r, s0, r.L, sd * W), { fl: 1, draw: false, rad: 2 });
      gate(r.X[r.n - 1], r.Y[r.n - 1], r.t1, W, 4, 1); GATES[GATES.length - 1].rail = r.id; TNK.pumpOut = s0; }
    TNK.spill = PS(FP.spill);
  }
  // THE CAPSULE's walls (2026-12-02): the padding, both sides, both floors; on the cabin floor the upper flipper's mount, the
  // stowage lane's guide and its posts, the canister's alcove, the bay's face (the radio switches stand out of it); on the
  // bay's deck its railing, the same curve
  const CAP = {};
  {
    const C5 = (ly) => ROOMS[5].y0 + ly, PS = (pts) => pts.map(([x, ly]) => [x, C5(ly)]);
    // (the rebuild, CP.rb: the padding's face, the mount, the alcove's lips and the bolster as drawn; the stowage guide is the
    // bolster's foot now, and the floor lane has its low chrome rails)
    const RB = CP.rb;
    CAP.pad = RB ? RB.pad.map((p) => p.slice()) : cat(CP.pad, 6);
    if (!STATION && !CAPB) for (const sd of [0, 1]) wall(PS(CAP.pad.map(([x, y]) => [sd ? 600 - x : x, y])), { draw: false, kind: 'padding', rad: 2 });      // (the station on: no padded arch, the room full width as rooms 1-5)
    if (RB) wall(PS(RB.mount.concat([RB.mount[0]])), { fl: 0, draw: false, kind: 'mount', rad: 0.5 });
    else wall(PS(CP.mount), { fl: 0, draw: false, kind: 'mount', rad: 2 });
    if (!RB) { wall(PS([[CP.lane.x, CP.lane.y0], [CP.lane.x, CP.lane.y1]]), { fl: 0, draw: false, rad: 3, kind: 'lane' });
      for (const ly of [CP.lane.y0, CP.lane.y1]) post(CP.lane.x, C5(ly), 4.4, false, 0); }
    // (the lips: slabs RB.lipW round their lines, run 14 back into the wall, as drawn: their ends rounded 7.5)
    for (const lip of CP.alcove) { if (!RB) { wall(PS(lip), { fl: 0, draw: false, kind: 'alcove', rad: 3 }); continue; }
      const [a, b] = lip, L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
      wall(PS([[a[0] - t[0] * 14, a[1] - t[1] * 14], b]), { fl: 0, draw: false, kind: 'alcove', rad: CPB && CPB.arch && a[1] > 600 ? CPB.lipLo : RB.lipW }); }      // (round 4, note 6: the lower lip a thin rail, the way in open)
    // (VP26, the owner's note 2 on the playable r8b, "the ball gets stuck here": option B kept the old floor lane's rail1 as a wall,
    // x 147 from y 331 to 458, but never drew it; between it and the orbit lane's round end the gap was 24.6, under a ball, and
    // balls rested there against nothing to be seen until the 4 s nudge. Option B has no floor lane: no rails)
    if (RB && !CAPB) for (const R of [RB.rail1, RB.rail2]) wall(PS(R), { fl: 0, draw: false, kind: 'rail5', rad: RB.railW });
    CAP.bay = BAYC;
    if (!CAPB) { wall(PS(CAP.bay), { fl: 0, draw: false, kind: 'bay', rad: 3 });
    wall(PS(CAP.bay), { fl: 1, draw: false, kind: 'railing', rad: 3 }); }
    if (CAPB) hullWalls(C5, PS);
    // THE LEFT ORBIT's bolster (2026-12-06): its centre line, the model's (the padding's first six points `off` in, those right of
    // the lane's guide, from the guide's top to `end`), its corners rounded 30; a wall `bw` round that line (round ends). The
    // D O C K lanes' fins: a wall `fin` round each fin's line, a post `tip` round at each end (the domed chrome tips)
    if (!CAPB) { const T = CP.top, PD = CP.pad.slice(0, 6), off = PD.map((p, i) => { const q = PD[Math.min(PD.length - 1, i + 1)], o = PD[Math.max(0, i - 1)], tx = q[0] - o[0], ty = q[1] - o[1], tl = Math.hypot(tx, ty) || 1; return [p[0] - ty / tl * T.off, p[1] + tx / tl * T.off]; });
      const B0 = T.y0 == null ? CP.lane.y0 : T.y0;      // (a tool may start it higher: T.y0, a mouth into the orbit from inside)
      CAP.bolster = roundPath((B0 >= CP.lane.y0 ? [[CP.lane.x, CP.lane.y0]] : []).concat(off.filter((p) => p[1] < B0 && p[0] > CP.lane.x - 6), [T.end]), 30, 10);
      // (pass 5: in two, `low` and `up`, either side of the chute's low end)
      // (pass 6: `up` comes already rounded (upDense), its wall `uw` round (the chute's own wall's half), and B's
      // bolster's end, a post `bw` round on `end`, where the channel's wall meets the lanes' first fin)
      if (CP.rb) CAP.bolster = CP.rb.bolster.map((p) => p.slice());
      if (CP.rb && STATION) CAP.bolster = CP.rb.bolster.filter((p) => p[0] < 100.5).concat([[100, 12]]);      // (the station on: straight up the wall to the ceiling)
      if (T.low && T.up && !CP.trio) { CAP.bolster = T.low; CAP.bolsterUp = T.upDense ? T.up.map((p) => p.slice()) : roundPath(T.up, 30, 10); wall(PS(CAP.bolsterUp), { fl: 0, draw: false, kind: 'bolster', rad: T.uw || T.bw }); if (T.uw) post(T.end[0], C5(T.end[1]), T.bw, false, 0); }
      wall(PS(CAP.bolster), { fl: 0, draw: false, kind: 'bolster', rad: T.bw });
      const D = CP.dock, at = (v, k) => (Array.isArray(v) ? v[k] : v); D.xs.forEach((x, k) => { const a = at(D.y0, k), b = at(D.y1, k); wall(PS([[x, a], [x, b]]), { fl: 0, draw: false, kind: 'fin', rad: D.fin }); post(x, C5(a), D.tip, false, 0); post(x, C5(b), D.tip, false, 0); });
      // (trio-div) the bay's C O 2 fins, on its deck
      if (CP.trio) for (const [x, a, b] of CP.trio.co2.fins) { wall(PS([[x, a], [x, b]]), { fl: 1, draw: false, kind: 'fin', rad: D.fin }); post(x, C5(a), D.tip, false, 1); post(x, C5(b), D.tip, false, 1); } }
  }

  // (option B) THE HULL's walls: the cabin's wall (floor 0) along the inner edge and the arms' ends; the hull's rim (floor 1)
  // along the inner edge with its two gaps (round caps CPB.capR), and along the arms' ends; a guide on the left arm into the
  // EVA ramp's top; THE GLOVE (the hull's flipper, on the left button, after every other flipper so each keeps its index), the
  // post at its tip and the rail under it to the right wall; the D O C K lanes' fins on the hull
  function hullWalls(C5, PS) {
    const B = CPB;
    wall(PS(B.edge), { fl: 0, draw: false, kind: 'hull', rad: 2 });
    for (const R of B.rims) wall(PS(R), { fl: 1, draw: false, kind: 'hullRim', rad: 3 });
    for (const [a, b] of B.gaps) for (const i of [a, b]) post(B.edge[i][0], C5(B.edge[i][1]), B.capR, false, 1);
    // (VP25) under the EVA ramp's top, a slope from the wall out past the ramp's right side, so nothing rests in the corner its
    // skirt made with the wall (8 nudges in 24 minutes of a reflex player's play)
    wall(PS([[40, 380], [104, 409]]), { fl: 0, draw: false, kind: 'bolster', rad: 2 });
    wall(PS([[40, 284], [48, 296]]), { fl: 1, draw: false, kind: 'hullRim', rad: 3 }); wall(PS([[96, 296], [169, 262]]), { fl: 1, draw: false, kind: 'hullRim', rad: 3 });      // (VP25: the guide falls to the EVA ramp's mouth from the left gap's lower cap; it fell the other way, into a corner on the inner edge where 59 of 400 balls dropped on the hull sat until nudged)
    const G = B.deckF, D2R = Math.PI / 180; FLIPPERS.push([G.p[0], C5(G.p[1]), G.p[0] - G.L * Math.cos(G.rest * D2R), C5(G.p[1] + G.L * Math.sin(G.rest * D2R)), G.r0, G.r1, 'R', 5, 1]);      // (r5: the deck flipper, right button)
    // (r5) THE E V A LANES' guides, round-ended, on the deck
    for (const x of B.lanes.guides) { wall(PS([[x, B.lanes.g0], [x, B.lanes.g1]]), { fl: 1, draw: false, rad: 3, kind: 'lane' }); }
    if (B.gPost) {
    // (round 4) the airlock's housing in the right wall: the glove's stop (it was a post, and a rail from it to the wall)
    post(B.gPost[0], C5(B.gPost[1]), B.gPost[2], false, 1);
    // its top face, sloped down from the wall onto the glove: with none, a ball down the right lane sat on the housing (545, 287)
    wall(PS([[B.gPost[0], B.gPost[1]], [560, B.gPost[1] - 26]]), { fl: 1, draw: false, kind: 'hullRim', rad: 3 }); }
    // (round 4: the rail on the glove's pivot side is gone: it lay outside the deck, over the window; the rim closes that side)
    // THE DOCKING COLLAR: the deck's far edge, the loop's outer wall, wall to wall
    if (B.arch) wall(PS(B.arch), { fl: 1, draw: false, kind: 'collar', rad: 3 });
    // the right lane's inner rail, its ends round
    if (B.rLane) { wall(PS(B.rLane), { fl: 1, draw: false, kind: 'hullRim', rad: 3 }); for (const q of B.rLane) post(q[0], C5(q[1]), 4, false, 1); }
    // (VP25 r8, the owner's note 2: the rail is gone. It was the stop a ball on the held deck flipper rolls down against; the life
    // ramp's own left lip runs beside the pivot where it stood, so that lip is the wall now, y lifeLip[0] to [1], its face on the
    // lip's drawn outer face: render3d draws the ramp min(23, 556.5 - x) wide each side of its line there, the lip 1.5 out)
    if (B.lifeLip) { const P = []; for (let i = 1; i < LIFE.n - 1; i++) { const ly = LIFE.Y[i] - ROOMS[5].y0; if (ly < B.lifeLip[0] || ly > B.lifeLip[1]) continue;
      const tx = LIFE.X[i + 1] - LIFE.X[i - 1], ty = LIFE.Y[i + 1] - LIFE.Y[i - 1], l = Math.hypot(tx, ty), o = Math.min(23, 556.5 - LIFE.X[i]) + 1.5; P.push([LIFE.X[i] + ty / l * o, ly - tx / l * o]); }
      B.lipLine = P; wall(PS(P), { fl: 1, draw: false, kind: 'hullRim', rad: 1.5 }); }
    // the left lane's inner rail: the lane down the left wall to the EVA ramp's top, apart from the jets and the gap
    wall(PS(B.lLane), { fl: 1, draw: false, kind: 'hullRim', rad: 3 }); for (const q of B.lLane) post(q[0], C5(q[1]), 4, false, 1);
  }
  // a free ball in the capsule under option B: off the hull through a gap (its centre a ball's radius past the inner edge) it
  // falls 80 into the cabin; into the EVA ramp's top it rides down; the suit-air clock (CPB.suit s from stepping out on the
  // hull) run out, it is taken back in down the EVA ramp. True when it now rides.
  function hullStep(w) {
    if (w.fl !== 1) { w.hullT = null; return false; }
    if (w.hullT == null) w.hullT = w.t + CPB.suit;
    const ly = w.y - ROOMS[5].y0;
    if (CPB.apex && ly < CPB.apex.y && w.rail < 0 && (w.px - CPB.apex.x) * (w.x - CPB.apex.x) < 0 && w.py - ROOMS[5].y0 < CPB.apex.y) lapE(w, w.x < w.px ? -1 : 1);
    if (ly > 150 && !inPoly(w.x, ly, CPB.poly)) { let m = 1e9; for (const p of CPB.edge) m = Math.min(m, Math.hypot(p[0] - w.x, p[1] - ly)); if (m > K.R + 1) { w.fl = 0; w.hullT = null; shot(w, 'hullGap'); return false; } }
    // (VP25) a ball that falls past the glove (it can whenever the glove is up) into the right arm below it drops into the life
    // support ride's channel, which runs across that arm, and rolls back down it into the cabin: missing the glove is falling
    // back inside. The arm held it in its corner: 1 nudge a minute of a reflex player's play
    if (ly > 340 && w.x > 440 && w.rail < 0 && w.hold < 0) { let bi = 0, bd = 1e9; for (let i = 0; i < LIFE.n; i++) { if (LIFE.Z[i] < 79) continue; const d = Math.hypot(LIFE.X[i] - w.x, LIFE.Y[i] - w.y); if (d < bd) { bd = d; bi = i; } }
      enterRail(w, LIFE, -Math.max(60, 0.5 * Math.hypot(w.vx, w.vy))); w.rs_ = LIFE.S[bi]; const p = railPos(LIFE, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; w.hullT = null; shot(w, 'gloveMiss'); return true; }
    const T = EVA.top, down = crossed(T[0][0], T[0][1], T[1][0], T[1][1], w.px, w.py, w.x, w.y), vin = -(w.vx * EVA.t1[0] + w.vy * EVA.t1[1]);
    const out = w.t > w.hullT;
    // (r5) a ball that comes to the ramp's top along the arm's foot, under the guide, is over the ramp's last stretch: it rides down
    const onTop = !CPB.noTop && !down && w.x < 98 && ly > 300 && ly < 344 && Math.hypot(w.vx, w.vy) < 120;
    if ((down && vin > 0) || out || onTop) { enterRail(w, EVA, -Math.max(40, out ? 60 : vin)); w.rs_ = EVA.L - 0.5; const p = railPos(EVA, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; w.hullT = null;
      if (out) { note(w, 'Suit air out: back inside', 'warn'); shot(w, 'suitOut'); } else shot(w, 'evaDown'); return true; }
    return false;
  }
  // (round 4) a lap of the docking collar: the jets score more (1x, 2x, 3x, 5x), held for the ball
  function lapE(w, dir) { const C = w.g.C; if (!C) return; if (w.t - (C.lapT || -9) < 0.6) return; C.lapT = w.t; C.laps = (C.laps || 0) + 1; w.stats.E.laps = (w.stats.E.laps || 0) + 1;
    const lv = C.thrLv || 0; C.thrLv = Math.min(3, lv + 1); score(w, 5000 * (lv + 1)); shot(w, dir < 0 ? 'lapL' : 'lapR'); note(w, 'Lap of the collar: jets ' + [1, 2, 3, 5][C.thrLv] + 'x', 'score'); ev(w, 'bank'); }
  // (trio-div) the capsule's kickbacks behind gates
  CAP.kbGates = CP.trio ? kbGates(5, CP.trio.kbGateY) : [];
  // (lacerta-div) how each room's kickback gates are drawn (render3d's kickbackGate): 'flap' where kbGates built one, 'boom' in the
  // divided gym (its striped booms), null in the tank (its gate is the suit bank) and in an undivided gym
  const KB_LOOK = ROOMS.map((_, r) => (GATES.some((G) => G.kick != null && G.room === r) ? 'flap' : r === 0 && GP.div ? 'boom' : null));
  // ---------- the gym's gate: a steel door across the ramp's mouth, post to post ----------
  // While it stands the ball bounces off it (a wall that is there or not by the run's state, like the
  // flaps above, which are there or not by the ball's direction). Three drills drop it, each its own
  // colour and its own kind of part: knock down the weight rack (red), knock down the pennants (blue),
  // twenty dumbbell reps (amber). Each lights its lamp on the gate; the third drops the gate.
  // Drills and the open gate last the whole run; a fall back into the gym keeps them.
  // (junction-organic: the gym's gate stands across the LEFT RAMP's mouth, a striped barrier: DOOR_R)
  const DOOR_R = CHAN || RAMP_G;
  const DOOR_SEG = { a: DOOR_R.gate[0].slice(), b: DOOR_R.gate[1].slice() };
  DOOR_SEG.m = [(DOOR_SEG.a[0] + DOOR_SEG.b[0]) / 2, (DOOR_SEG.a[1] + DOOR_SEG.b[1]) / 2];
  if (!GP.div || CHAN) SEG.push([DOOR_SEG.a[0], DOOR_SEG.a[1], DOOR_SEG.b[0], DOOR_SEG.b[1], DOOR, 0, 3]);      // (gym-div: no gate across the ramp; junction-organic: across the left ramp)
  const DRILLS = [
    { key: 'rack', name: 'Weight rack', bank: 0 },
    { key: 'pennants', name: 'Pennants', bank: 1 },
    { key: 'reps', name: 'Dumbbells', bank: -1 },
  ];
  // ---------- the tank's hatch: a steel hatch across the neck's channel, at the top of the right bubble column ----------
  // The gym's gate, for the tank: three drills open it, one for each thing in the tank at its own height. Hit the
  // hanging suit SUIT_HITS times (red, the highest); light the three lifebuoys floating on the water (amber); hit
  // the capsule's hatch on the tank floor EGRESS_HITS times (blue, the lowest). The water slows every flip, so only
  // the bubbles and the lifebuoys' kick reach the suit: a ride up the right bubbles into the shut hatch is thrown
  // onto it, which teaches the shot the open hatch then lets through. A ball falling from above passes the hatch.
  // It hangs under the neck, sloping down to the right wall: a ball the bubbles throw at it is turned down and to the
  // left, out of the column and into the lifebuoys (and from them, often, onto the hanging suit).
  // (2026-12-01: the escape hatch is at the top of the right tube, a rule, not a wall: this one stands off the table)
  const HATCH_SEG = { a: [-600, 1158], b: [-520, 1198] };
  HATCH_SEG.m = [(HATCH_SEG.a[0] + HATCH_SEG.b[0]) / 2, (HATCH_SEG.a[1] + HATCH_SEG.b[1]) / 2];
  const HATCH_Y = HATCH_SEG.m[1];
  const hatchLineY = (x) => HATCH_SEG.a[1] + (x - HATCH_SEG.a[0]) * (HATCH_SEG.b[1] - HATCH_SEG.a[1]) / (HATCH_SEG.b[0] - HATCH_SEG.a[0]);
  SEG.push([HATCH_SEG.a[0], HATCH_SEG.a[1], HATCH_SEG.b[0], HATCH_SEG.b[1], DOOR, 1, 4]);
  // ---------- the hall's gate (2026-11-28, the gym's treatment): a steel shutter across the loading ramp's mouth ----------
  // Three drills drop it, each its colour and its kind of part: a run in the simulator (red), the four console screens
  // lit (blue), the three beacons lit (amber). The way on is then the loading ramp, timed to the centrifuge's cup.
  const GATE_H = { a: LOAD.gate[0].slice(), b: LOAD.gate[1].slice() };
  GATE_H.m = [(GATE_H.a[0] + GATE_H.b[0]) / 2, (GATE_H.a[1] + GATE_H.b[1]) / 2];
  SEG.push([GATE_H.a[0], GATE_H.a[1], GATE_H.b[0], GATE_H.b[1], DOOR, 2, 3]);
  const DRILLS_H = [{ key: 'sim', name: 'Simulator run' }, { key: 'screens', name: 'Systems check' }, { key: 'beacons', name: 'Beacons' }];
  const BEACONS = [];   // the hall's three beacon bumpers, by index into BUMPERS (filled once BUMPERS is read)
  const DRILLS_T = [
    { key: 'suit', name: 'Spacesuit' },
    { key: 'buoys', name: 'Lifebuoys' },
    { key: 'egress', name: 'Capsule hatch' },
  ];
  // ---------- the rocket's gates: a steel door across each way up's mouth, the gym's ----------
  // The engines' opens at LIFTOFF (its three drills light the engines; the rocket lifts IGNITE_T later); the fuel
  // tanks' when the separation is armed (the way up is STAGING); the capsule's when the orbit is go.
  // (2026-12-02, the engines as a building: their mouth has no door, the LOX line's fork is the gate; G.none)
  const GATES_R = RAMPS_R.map((r, k) => {
    const G = { a: r.gate[0].slice(), b: r.gate[1].slice() }; G.m = [(G.a[0] + G.b[0]) / 2, (G.a[1] + G.b[1]) / 2];
    if (k <= 1) { G.none = true; return G; }      // (the fuel tanks' too, 2026-12-02: the riser's diverter)
    SEG.push([G.a[0], G.a[1], G.b[0], G.b[1], DOOR, 3 + k, 3]); return G;
  });

  // ---------- the grid (the rocket's rooms stand above y 0: the grid starts at GY0) ----------
  const NS = SEG.length;
  const SAX = new Float64Array(NS), SAY = new Float64Array(NS), SDX = new Float64Array(NS), SDY = new Float64Array(NS),
        SL2 = new Float64Array(NS), SRAD = new Float64Array(NS), SKIND = new Int8Array(NS), SID = new Int16Array(NS), SFL = new Int8Array(NS);
  SEG.forEach((s, i) => { SAX[i] = s[0]; SAY[i] = s[1]; SDX[i] = s[2] - s[0]; SDY[i] = s[3] - s[1];
    SL2[i] = SDX[i] * SDX[i] + SDY[i] * SDY[i] || 1e-9; SKIND[i] = s[4]; SID[i] = s[5]; SRAD[i] = s[6]; SFL[i] = s[7] == null ? -1 : s[7]; });
  const CELL = 40, GY0 = (STATION ? ROOMS[6].y0 : ROCKET_TOP) - 80, GX = Math.ceil(640 / CELL), GY = Math.ceil((FOOT_Y + 80 - GY0) / CELL);
  const GRID = Array.from({ length: GX * GY }, () => []);
  SEG.forEach((s, i) => {
    const pad = K.R + s[6] + 4;
    const x0 = Math.max(0, Math.floor((Math.min(s[0], s[2]) - pad) / CELL)), x1 = Math.min(GX - 1, Math.floor((Math.max(s[0], s[2]) + pad) / CELL));
    const y0 = Math.max(0, Math.floor((Math.min(s[1], s[3]) - pad - GY0) / CELL)), y1 = Math.min(GY - 1, Math.floor((Math.max(s[1], s[3]) + pad - GY0) / CELL));
    for (let gy = y0; gy <= y1; gy++) for (let gx = x0; gx <= x1; gx++) GRID[gy * GX + gx].push(i);
  });
  const STAMP = new Int32Array(NS); let stampN = 0;
  const FEEDG = new Int8Array(NS).fill(-1); FEEDS.forEach(([a, n], g) => FEEDG.fill(g, a, a + n));      // (a wall's feed, or -1)

  // (tank-plan) the tank deck's pair, last in the list so every other flipper keeps its place
  for (const [px, py, tx, ty, sd] of TP.deckFlip) FLIPPERS.push([px, ROOMS[1].y0 + py, tx, ROOMS[1].y0 + ty, 13, 5.6, sd, 1, 1]);
  // ---------- flippers ----------
  const FL = FLIPPERS.map(([px, py, tx, ty, r1, r2, side, room, fl]) => {
    const rest = Math.atan2(ty - py, tx - px);
    // the pool's flippers are under water: the water holds them back, so they swing slower
    const wet = py > WATER.y0 && py < WATER.y1;
    return { px, py, len: Math.hypot(tx - px, ty - py), r1, r2, side, room, rest, wet, up: side === 'L' ? rest - K.SWING : rest + K.SWING, fl: fl || 0 };
  });
  const NF = FL.length;

  function rng(w) {
    let t = (w.rs = (w.rs + 0x6D2B79F5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const jit = (w, k) => 1 + (rng(w) - 0.5) * 2 * k;

  // ---------- the world ----------
  function create(opts) {
    const o = opts || {};
    const w = {
      rs: (o.seed >>> 0) || 1, t: 0, acc: 0,
      phase: 'ready', timer: 0,
      x: TUBE.X[0], y: TUBE.Y[0], vx: 0, vy: 0, z: 0, fl: 0,
      rail: -1, rs_: 0, rv: 0, railT: 0, rlat: 0, rlm: 0,
      hold: -1, holdT: 0,
      trap: -1, trapT: 0, trapX: 0, trapY: 0,                   // (the trapdoors: the one the ball is dropping through, K.TRAPDOOR)
      keyL: false, keyR: false, keyP: false, pull: 0,
      fa: new Float64Array(NF), fw: new Float64Array(NF), fn: new Uint8Array(NF),
      ax: 0, ay: 0, at: 0, px: 0, py: 0, room: 0, onFlip: false, spent: false,
      drops: new Uint8Array(DROPS.length).fill(1), bankT: new Float64Array(BANKS.length).fill(-1),
      bumpT: new Float64Array(BUMPERS.length).fill(-9), slingT: new Float64Array(SLINGS.length).fill(-9), standT: new Float64Array(STANDS.length).fill(-9),
      roll: new Uint8Array(52),                                  // rollover sensors armed (0) or occupied (1): lanes 0-5, inlanes 8-19 (two a room), outlanes 24-29, the engines' lanes 32-34 (lacerta-div: 52 wide, for the capsule's C O 2 lanes at 48-50)
      gateT: new Float64Array(GATES.length).fill(-9), kickT: new Float64Array(KICKS.length).fill(-9), rollT: new Float64Array(52).fill(-9),
      canT: new Float64Array(SAUCERS.length).fill(-99),        // when each saucer was last used
      doorT: -9,                                                 // when the ball last struck the gym's gate (or the tank's hatch)
      rideB: [-1, -1],                                           // the burst of each bubble column the ball last rode
      suitT: -9,                                                 // when the ball last struck the hanging suit
      cfA: 0, cfW: 2 * Math.PI / K.CF_PERIOD,                    // the centrifuge's angle (screen, counter-clockwise) and speed
      spinT: 0, throwT: 0, cfLow: false, cfZ: 0, cfFly: null,
      events: [], notes: [],
      g: newGame(),
      stats: { flips: 0, nudges: 0, launches: 0, footDrains: 0, falls: 0, roomsLost: 0, cans: 0, o2Gained: 0, necks: [0, 0], neckFails: [0, 0],
               loads: 0, loadFails: 0, scoops: 0, ballTime: 0, pockets: [], railNudges: 0, maxRoom: 0, graduated: false, gradT: -1, end: '',
               gateT: -1, doorHits: 0, drillT: [-1, -1, -1], hatchT: -1, hatchHits: 0, drillTT: [-1, -1, -1], rides: [0, 0],
               ballsLost: 0, lostAir: 0, extraBalls: 0, gateHT: -1, drillHT: [-1, -1, -1],
               misTries: { 0: [0, 0, 0, 0], 1: [0, 0, 0, 0], 2: [0, 0, 0, 0], 3: [0, 0, 0, 0], 4: [0, 0, 0, 0], 5: [0, 0, 0, 0] }, misPass: { 0: [-1, -1, -1, -1], 1: [-1, -1, -1, -1], 2: [-1, -1, -1, -1], 3: [-1, -1, -1, -1], 4: [-1, -1, -1, -1], 5: [-1, -1, -1, -1] }, loops: 0, loopFails: 0, hoists: 0,
               misFail: { 0: [[], [], [], []], 1: [[], [], [], []], 2: [[], [], [], []], 3: [[], [], [], []], 4: [[], [], [], []], 5: [[], [], [], []] }, laps: 0, trackFails: 0, vaults: 0,
               climbs: 0, ropes: 0, ropeKicks: 0, lockers: 0, ladders: 0, gymOut: 0, gymKicks: 0, pumps: 0, valves: 0, feeds: 0, spills: 0, lifes: 0, vents5: 0, orbitRides: 0,      // (gym-div: climbs to gymKicks count the division's parts)
               // the rocket
               roomDrains: 0, drainsR: [0, 0, 0], rocketHits: 0, necksR: [0, 0], liftT: -1, stageT: -1, orbitT: -1, orbited: false, rocketT0: -1,
               drillRT: [[-1, -1, -1], [-1, -1, -1], [-1, -1, -1]],
               // the kit's, in the engines
               E: { kicks: 0, saves: 0, postSaves: 0, outDrains: 0, fuelRides: 0, fuelFails: 0, pumped: 0, combos: 0, jackpots: 0, skill: 0, extra: 0, vents: 0, multMax: 0, lvlMax: 0, rungMax: 0, posts: 0, kickArms: 0, thr: 0, dockSets: 0, dockKicks: 0, dramps: 0 } },
    };
    for (let i = 0; i < NF; i++) w.fa[i] = FL[i].rest;
    w.cfA = HP.cfPark ? CF.loadAng : (o.seed ? (o.seed * 2.39996) % (2 * Math.PI) : 0);   // every seed finds the arm somewhere else (parked: over the hole)
    toPlunger(w);
    // a game begun at a later stage (a rank earned: the start screen offers it): its first room's ball waits on the flipper
    if (o.stage > 0) { w.g.stage = o.stage; w.g.minY = Math.min(w.g.minY, ROOMS[STAGES[o.stage].rooms[0]].y0 + 1000); w.stats.rocketT0 = 0; holdBall(w, STAGES[o.stage].rooms[0]); }
    return w;
  }
  function newGame() {
    return { points: 0, o2: K.O2_MAX, minY: FOOT_Y, inPlay: false, top: 0, lowWarned: false, standHits: [0, 0, 0, 0, 0, 0, 0, 0],
      lanes: [0, 0, 0], laneT: -9, marks: [0, 0], jack: false, lanesD: [0, 0, 0], kickG: [1, 1], bankDone: BANKS.map(() => 0), laneSets: 0, jackSets: 0, reps: 0, repSets: 0,   // (gym-div: lanesD the deck's T O P lanes; kickG the gym's kickbacks, armed)
      lanesP: [0, 0, 0], laneTP: -9, laneSetsP: 0,
      drill: [-1, -1, -1],        // when each of the gym's drills was done (rack, pennants, reps), -1 not yet
      gateAt: -1, gateNoted: false,   // when the gym's gate is down (the ramp open), -1 while a drill is left
      drillT: [-1, -1, -1],       // the tank's: suit, lifebuoys, capsule hatch
      suitHits: 0, buoys: [0, 0, 0], egress: 0, hatchAt: -1, hatchNoted: false,
      drillH: [-1, -1, -1],       // the hall's: simulator, screens, beacons
      simRuns: 0, screens: [0, 0, 0, 0], beacons: [0, 0, 0], gateHAt: -1, gateHNoted: false, glT: [-9, -9, -9],
      // THE MISSIONS (the tank and the hall): each room's menu, the mission running and its step, those passed; the S I M
      // lanes; the rank the passed missions' grades add up to
      M: Object.assign({ 0: newMis(K.TWO_STEP), 1: newMis(K.TWO_STEP), 2: newMis(K.TWO_STEP), 3: newMis(K.TWO_STEP), 4: newMis(K.TWO_STEP), 5: newMis(K.TWO_STEP) }, STATION ? { 6: newMis() } : {}), lanesH: [0, 0, 0], rankPts: 0,
      gate7: STATION && TESTSW('gate', 'open'), iris7: STATION && TESTSW('irisopen', '1'), S7: STATION ? newS7() : null,      // (the station: the capsule's gate to it, its iris; &gate=open, &irisopen=1)
      tal: { mission: 0, air: 0, ball: 0, long: 0 },      // (this game's count toward today's goal: `ball` the seconds this ball has been in play, `long` the longest)
      balls: K.BALLS,             // balls left, the one in play included
      stage: 0,                   // the machine the game is in: 0 the training centre, 1 the rocket
      extra: false,               // the tank's extra ball has been collected
      // the rocket: each room's drills (when done) and hits toward them, when each room's gate opens, the flight
      drillR: [[-1, -1, -1], [-1, -1, -1], [-1, -1, -1]], hitsR: [[0, 0, 0], [0, 0, 0], [0, 0, 0]],
      gateRAt: [-1, -1, -1], gateRNoted: [false, false, false],
      igniteAt: -1, liftAt: -1, igniteNoted: false, liftNoted: false, staged: false, stageAt: -1,
      // THE RULES KIT (R3: the engines first). Protections are earned and come up with the ball: a kit room's kickbacks
      // (left, right; used up when one fires), the centre post (up, and whether it has touched the ball: it drops once the
      // ball is back up the room), a new ball's ball save (armed until the ball's first flip, then BALL_SAVE s, once a ball)
      kick: [0, 0], post: false, postHit: false, saveArm: true, saveUntil: -1, gymSaveUntil: -1, gymSaved: 0, climbSaveUntil: -1, climbSaveArm: false, climbSaveRoom: -1,
      hkick: [1, 1],              // (VP28) the hall's, the same
      tkick: [1, 1],              // (pool-div) the tank's kickbacks: ready as the game starts and each time the ball comes up into the tank
      // the engines' own: the gauges lit (AMBER), the first umbilical arm and when (BLUE), rides while a pump spun (RED),
      // when each pump stops, the I G N lanes and the bumpers' level, the fuel line's ladder, the multiplier, the extra
      // ball lit at the canister, the skill shot (armed for a new ball, then a window), the vents used this turn
      E: { gauges: [0, 0, 0, 0], gred: [0, 0, 0, 0], umbSide: -1, umbT: -99, fuelRuns: 0, pumpUntil: [-9, -9], lanes: [0, 0, 0], lvl: 0, lvlT: 0,
           rung: 0, rungT: 0, rideEndT: -99, multI: 0, multT: 0, extraLit: false, extraGot: false, skillArm: true, skillUntil: -1,
           ventUsed: [-99, -99], fuelPumped: false },
      // THE FUEL TANKS' kit (2026-12-02): the L O X lanes and the bottles' level, the feed line's ladder (and the extra ball it
      // lights at the oxygen tap), the separation bolts' round (which of the three lit ones have been hit, and since when)
      F: { lanes: [0, 0, 0], lvl: 0, lvlT: 0, rung: 0, rungT: 0, rideEndT: -99, extraLit: false, extraGot: false, round: [0, 0, 0], roundT: -99, gauge: [0, 0, 0], leak: 1 },
      C: { rung: 0, rungT: 0, rideEndT: -99, extraLit: false, extraGot: false, dock: [0, 0, 0, 0], dockSets: 0, thrLv: 0, co2: [0, 0, 0] } };
  }
  function clone(w) {
    const c = Object.assign({}, w);
    c.fa = new Float64Array(w.fa); c.fw = new Float64Array(w.fw); c.fn = new Uint8Array(w.fn);
    c.drops = new Uint8Array(w.drops); c.bumpT = new Float64Array(w.bumpT); c.slingT = new Float64Array(w.slingT);
    c.standT = new Float64Array(w.standT); c.canT = new Float64Array(w.canT); c.bankT = new Float64Array(w.bankT);
    c.roll = new Uint8Array(w.roll); c.gateT = new Float64Array(w.gateT); c.kickT = new Float64Array(w.kickT); c.rollT = new Float64Array(w.rollT);
    c.events = []; c.notes = []; c.rideB = w.rideB.slice();
    if (w.cfFly) c.cfFly = Object.assign({}, w.cfFly);      // (2026-12-10: a let-go ball's flight moves on in its own record)
    c.g = JSON.parse(JSON.stringify(w.g)); if (w.mb) c.mb = w.mb.map((b) => Object.assign({}, b));
    c.stats = Object.assign({}, w.stats, { pockets: w.stats.pockets.slice(), necks: w.stats.necks.slice(), neckFails: w.stats.neckFails.slice(), drillT: w.stats.drillT.slice(), drillTT: w.stats.drillTT.slice(), rides: w.stats.rides.slice(), drillHT: w.stats.drillHT.slice(),
      necksR: w.stats.necksR.slice(), drainsR: w.stats.drainsR.slice(), drillRT: w.stats.drillRT.map((a) => a.slice()), E: Object.assign({}, w.stats.E),
      misTries: JSON.parse(JSON.stringify(w.stats.misTries)), misPass: JSON.parse(JSON.stringify(w.stats.misPass)), misFail: JSON.parse(JSON.stringify(w.stats.misFail)) });
    return c;
  }
  // (TODAY'S GOAL, 2026-12-26: what a game counts toward it, g.tal; the goals are the page's, DAILY)
  const TALLY = { misPass: 'mission', six: 'mission', o2: 'air', air: 'air' };
  const ev = (w, e) => { if (w.events.length < 48) w.events.push(e); const k = TALLY[e]; if (k) w.g.tal[k]++; };
  // TODAY'S GOAL (2026-12-26, the commercial audit's third item, reasons to come back; the owner: "start the daily goal"). One goal a day, the
  // same for everyone (the UTC day's number picks it), each within one game and the same in any room a game can begin in: bumper hits, for one,
  // are 60 a game in the fuel tanks and 780 in the hall. say: the end card's words; short: the pop-up's, for a 320-wide phone; at: how far a game
  // has got; got: the card's words for that. The numbers are measured (tools/vpinball/daily.js): a middling robot meets each in half to three quarters of its games
  const DAILY = [
    { key: 'mission2', say: 'pass two missions in one game', short: 'pass 2 missions', n: 2, at: (w) => w.g.tal.mission, got: (k) => 'You passed ' + (k || 'none') + '.' },
    { key: 'points600', say: 'score 600,000 points in one game', short: '600,000 points', n: 600000, at: (w) => w.g.points, got: (k) => 'You scored ' + fmt(k) + '.' },
    { key: 'ball', say: 'keep one ball in play for two and a half minutes', short: 'one ball, 2½ minutes', n: 150, at: (w) => w.g.tal.long, got: (k) => 'Your longest was ' + (k < 60 ? '' : Math.floor(k / 60) + ' min ') + Math.floor(k % 60) + ' s.' },
    { key: 'air4', say: 'refill your oxygen four times in one game', short: '4 oxygen refills', n: 4, at: (w) => w.g.tal.air, got: (k) => 'You refilled it ' + (k === 0 ? 'no times' : k === 1 ? 'once' : k === 2 ? 'twice' : k + ' times') + '.' },
    // (a room up from where the game began; at the top, the HQ brought down)
    { key: 'climb', say: 'climb into a room above the one you start in', short: 'climb one room', n: 1, at: (w) => (w.g.top > (w.stats.from || 0) || (w.g.S7 && w.g.S7.aboardT >= 0) ? 1 : 0), got: () => '' },
    { key: 'points1m', say: 'score a million points in one game', short: 'a million points', n: 1000000, at: (w) => w.g.points, got: (k) => 'You scored ' + fmt(k) + '.' },
    { key: 'mission3', say: 'pass three missions in one game', short: 'pass 3 missions', n: 3, at: (w) => w.g.tal.mission, got: (k) => 'You passed ' + (k || 'none') + '.' },
  ];
  // its reward: a ball more, in the game that meets it
  function dayBall(w) { w.g.balls++; w.stats.extraBalls++; ev(w, 'extra'); }
  const shot = (w, name) => { ev(w, 'S:' + name); w.lastShot = name; };
  // (desk, 2026-12-26: what a computer's pop-up says instead, where the instruction stands in the corner until it is done and is never
  // said twice: '' nothing. A phone shows `text` as before)
  const note = (w, text, kind, desk) => { w.notes.push({ text, kind: kind || 'score', t: w.t, desk: desk == null ? text : desk }); if (w.notes.length > 6) w.notes.shift(); };
  const fmt = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  const MULTS = [1, 2, 3, 5];         // the throttle's multiplier steps
  function score(w, pts) { w.g.points += pts * MULTS[w.g.E.multI]; }
  const heightM = (y) => Math.max(0, Math.min((FOOT_Y - ROCKET_TOP) / 100, (FOOT_Y - y) / 100));

  // ============================================================
  // RULES
  // ============================================================
  const canLit = (w, i) => w.t - w.canT[i] >= K.CAN_DARK;
  function refill(w, s) {
    const g = w.g, before = g.o2;
    g.o2 = Math.min(K.O2_MAX, g.o2 + K.O2_CAN);
    w.stats.cans++; w.stats.o2Gained += g.o2 - before;
    g.lowWarned = false;
    note(w, 'Oxygen +' + Math.round(g.o2 - before) + ' s', 'o2'); ev(w, 'o2');
    void s;
  }
  // ---------- the gym's gate ----------
  const gateOpen = (w) => !K.DOOR || (w.g.gateAt >= 0 && w.t >= w.g.gateAt);
  const drillsDone = (g) => g.drill.filter((t) => t >= 0).length;
  // a drill done: its lamp on the gate lights once the light has run to it; the third drops the gate
  function completeDrill(w, d) {
    const g = w.g; if (g.drill[d] >= 0) return;
    g.drill[d] = w.t; w.stats.drillT[d] = w.stats.ballTime; ev(w, 'drill');
    const n = drillsDone(g);
    note(w, DRILLS[d].name + ' done' + (n < 3 ? '  ' + n + ' of 3' : ''), 'score');
    if (n === 3 && g.gateAt < 0) g.gateAt = w.t + K.DRILL_TRAVEL + K.GATE_DROP;
  }
  // ---------- the tank's hatch ----------
  const hatchOpen = (w) => !K.HATCH || (w.g.hatchAt >= 0 && w.t >= w.g.hatchAt);
  const drillsDoneT = (g) => g.drillT.filter((t) => t >= 0).length;
  function completeDrillT(w, d) {
    const g = w.g; if (g.drillT[d] >= 0) return;
    g.drillT[d] = w.t; w.stats.drillTT[d] = w.stats.ballTime; ev(w, 'drill');
    const n = drillsDoneT(g);
    note(w, DRILLS_T[d].name + ' done' + (n < 3 ? '  ' + n + ' of 3' : ''), 'score');
    if (n === 3 && g.hatchAt < 0) g.hatchAt = w.t + K.DRILL_TRAVEL + K.GATE_DROP;
  }
  // ---------- the hall's gate ----------
  const hallOpen = (w) => !K.HALL_DOOR || (w.g.gateHAt >= 0 && w.t >= w.g.gateHAt);
  const drillsDoneH = (g) => g.drillH.filter((t) => t >= 0).length;
  function completeDrillH(w, d) {
    const g = w.g; if (g.drillH[d] >= 0) return;
    g.drillH[d] = w.t; w.stats.drillHT[d] = w.stats.ballTime; ev(w, 'drill');
    const n = drillsDoneH(g);
    note(w, DRILLS_H[d].name + ' done' + (n < 3 ? '  ' + n + ' of 3' : ''), 'score');
    if (n === 3 && g.gateHAt < 0) g.gateHAt = w.t + K.DRILL_TRAVEL + K.GATE_DROP;
  }
  // ---------- the rocket ----------
  const rocketOpen = (w, k) => !K.ROCKET_DOOR || (w.g.gateRAt[k] >= 0 && w.t >= w.g.gateRAt[k]);
  // the engines' LOX line: its fork turns up into the hatch FORK_T after liftoff (the hatch opens at liftoff)
  const loxUp = (w) => !K.ROCKET_DOOR || (w.g.gateRAt[0] >= 0 && w.t >= w.g.gateRAt[0] + K.FORK_T);
  const drillsDoneR = (g, k) => g.drillR[k].filter((t) => t >= 0).length;
  // a drill done in rocket room k (0 the engines, 1 the fuel tanks, 2 the capsule); the third opens the room's gate,
  // in the engines by way of ignition and liftoff
  function completeDrillR(w, k, d) {
    const g = w.g; if (g.drillR[k][d] >= 0) return;
    g.drillR[k][d] = w.t; w.stats.drillRT[k][d] = w.stats.ballTime; ev(w, 'drill');
    const n = drillsDoneR(g, k);
    note(w, R_DRILLS[k][d].name + ' done' + (n < 3 ? '  ' + n + ' of 3' : ''), 'score');
    if (n < 3 || g.gateRAt[k] >= 0) return;
    if (k === 0) { g.igniteAt = w.t + K.DRILL_TRAVEL; g.liftAt = g.igniteAt + K.IGNITE_T; g.gateRAt[0] = g.liftAt; }
    else g.gateRAt[k] = w.t + K.DRILL_TRAVEL + K.GATE_DROP;
  }
  // ---------- THE MISSIONS (the tank and the hall, 2026-11-30; the brief's Update 48) ----------
  // Each room's four, in grade order. A step is a part of the room's hardware and how many of it (n; distinct: n
  // different ones of a set, by index); clock: seconds for this step once the last is done (missed, it is the last step
  // again). A mission's clock (the exam's): seconds for the whole of it. say: the step, in the words the display shows.
  // from: where a step's wait ends (the ball back at the flippers), wait: the K name of its cap; aimed: the part counts only
  // once that wait is over (a clock's wait alone still lets it count).
  const MISSIONS = {
    // THE GYM's (2026-12-01, the gym as a building; the brief's Update 53): chosen at the stopwatch, the running track's end
    0: [
      // (VP28, 2026-12-23, the approved plan; what chooses each is CHOOSE's)
      { key: 'warmup', name: 'Warm-up', grade: 1, steps: [{ part: 'fit', say: 'Light F, I and T' }] },
      { key: 'weights', name: 'Weights', grade: 2, steps: [{ part: 'plate', n: 2, say: 'Two plates off the rack' }, { part: 'rep', n: 10, say: 'Ten dumbbell hits: lap the track' }] },
      { key: 'circuit', name: 'Circuit', grade: 3, steps: [{ part: 'medball', n: 6, say: 'Six medicine balls: the blue lane' }, { part: 'pennant', say: 'Knock down a pennant' }, { part: 'vault', from: 'flippers', wait: 'VAULT_WAIT', aimed: true, say: 'The vault' }, { part: 'can', say: 'The oxygen canister' }] },
      { key: 'test', name: 'Fitness test', grade: 4, clock: K.EXAM_T_GYM, steps: [{ part: 'lap', say: 'A lap of the track' }, { part: 'plate', say: 'A plate off the rack' }, { part: 'pennant', say: 'Knock down a pennant' }, { part: 'up', say: 'The left ramp: up into the tank' }] },
    ],
    1: [
      // (plan 2, the owner's approved sheet, 2026-12-24: hit its first target to pick it, then shoot the airlock to accept)
      { key: 'suit', name: 'Suit up', grade: 1, steps: [{ part: 'crane', say: 'Ride the crane' }, { part: 'suit', n: 3, distinct: true, say: 'Knock down the three suits' }, { part: 'lanes', say: 'Light the three lanes' }, { part: 'control', say: 'Report to the control room' }] },
      { key: 'dive', name: 'Dive check', grade: 2, steps: [{ part: 'hose', n: 3, distinct: true, say: 'Connect the three hoses' }, { part: 'light', n: 2, say: 'Hit the dive lights twice' }, { part: 'crane', say: 'Ride the crane' }, { part: 'bottle', n: 6, say: 'Fill the air bottles: six hits' }] },
      { key: 'repair', name: 'Repair', grade: 3, steps: [{ part: 'helmet', n: 8, say: 'Eight helmet hits' }, { part: 'panel', n: 6, distinct: true, say: 'Hit all six solar panels' }, { part: 'airlock', say: 'Back in through the airlock' }] },
      { key: 'rescue', name: 'Rescue', grade: 4, clock: K.EXAM_T_TANK, steps: [{ part: 'helmet', say: 'Trainee in trouble: hit a helmet' }, { part: 'airlock', say: 'Into the airlock' }, { part: 'crane', say: 'Ride the crane' }, { part: 'control', say: 'Report to the control room' }] },
    ],
    2: [
      // (trio-div, 2026-12-08: the loop is the G-lane, the loading ramp the centrifuge's floor cup; the parts are the same)
      { key: 'centrifuge', name: 'Centrifuge', grade: 1, steps: [{ part: 'loop', n: 3, say: HP.glane ? 'Three G-lane runs' : 'Three loops' }] },
      // (hall-plinth, 2026-12-11, the owner's choice A: line up, then dock. Its second step was the beacons three times; they keep
      // their job as Re-entry's parachutes. Docking in the drogue: ride the centrifuge and let go into it, its clock from the flippers)
      { key: 'docking', name: 'Docking', grade: 2, steps: [{ part: 'lanes', say: 'Light S, I and M' }, DRG ? { part: 'drogue', clock: K.DOCK_CLOCK, from: 'flippers', wait: 'DOCK_WAIT', say: 'Ride, let go into the dock' } : { part: 'beacons', n: 3, clock: K.MIS_CLOCK, say: 'The beacons three times' }] },
      { key: 'power', name: 'Power failure', grade: 3, steps: [{ part: 'screen', say: 'The red screen' }, { part: 'spin', n: 10, say: 'The spinner: crank the backup' }, { part: 'flag', say: 'Knock down a flag: switch over' }, { part: 'beacons', n: 10, say: 'Ten beacon hits: simulator' }] },
      { key: 'reentry', name: 'Re-entry', grade: 4, clock: K.EXAM_T_HALL, steps: [{ part: 'loop', say: HP.glane ? 'The G-lane: the burn' : 'The loop: the burn' }, { part: 'spin', n: 10, say: 'The spinner: the heat shield' }, { part: 'beacons', n: 3, say: 'The beacons: the parachutes' }, { part: 'up', say: GUP ? 'The G-lane: up to the pad' : HP.cfHole ? 'The centrifuge cup' : 'The loading ramp' }] },
    ],
  };
  // THE FUEL TANKS' (2026-12-02, the 3D plan's revision 2): chosen at the pump. Chill-down the drain valve three times (the
  // plan's proposal: the new shot gets its mission); Pressurise the helium bottles, then the boil-off vent on a clock; Leak hunt
  // a ring frame, the vent, the pump; Staging, the exam: the lit separation bolt, the pump, the vent, then the feed line up
  // through the ring
  MISSIONS[4] = [
    { key: 'chill', name: 'Chill-down', grade: 1, steps: [{ part: 'lox', say: 'Light L, O and X: the pump' }] },
    { key: 'press', name: 'Pressurise', grade: 2, steps: [{ part: 'bottle', n: 6, say: 'Six bottle hits: the pump' }, { part: 'gauge', n: 3, distinct: true, say: 'All three gauges into the red' }, { part: 'vent', say: 'The boil-off vent' }] },
    { key: 'leak', name: 'Leak hunt', grade: 3, steps: [{ part: 'leak', say: 'The lit leak' }, { part: 'vent', say: 'The boil-off vent' }, { part: 'pump', say: 'The pump' }] },
    { key: 'staging', name: 'Staging', grade: 4, clock: K.EXAM_T_TANKS, steps: [{ part: 'bolt', say: 'The lit separation bolt' }, { part: 'pump', say: 'The pump' }, { part: 'vent', say: 'The boil-off vent' }, { part: 'up', say: 'The feed chute: up through the ring' }] },
  ];
  // THE CAPSULE's (2026-12-02), chosen at the checklist: Comms, the four radio switches; Life support, the scrubbers five times,
  // then the oxygen canister on a clock; Star sight, the three guidance stars in order, left, centre, right; Orbit, the exam:
  // a radio switch, the lit guidance star, the life support ramp, then the orbit through the GO gate
  MISSIONS[5] = [
    { key: 'comms', name: 'Comms', grade: 1, steps: [CAPB ? { part: 'radio', n: 3, say: 'The radio dish three times' } : { part: 'radio', n: 4, say: 'The four radio switches' }] },      // (round 4: one dish)
    { key: 'life', name: 'Life support', grade: 2, steps: [{ part: 'fan', n: 5, say: 'The scrubbers five times' }, { part: 'can', clock: K.MIS_CLOCK, from: 'flippers', wait: 'CAN_WAIT', say: 'The oxygen canister' }] },
    { key: 'star', name: 'Star sight', grade: 3, steps: [{ part: 'star0', say: 'The left guidance star' }, { part: 'star1', say: 'The centre guidance star' }, { part: 'star2', say: 'The right guidance star' }, { part: 'jet', n: 8, say: 'Eight jet hits: the right ramp' }] },
    { key: 'orbit', name: 'Orbit', grade: 4, clock: K.EXAM_T, steps: [{ part: 'radio', say: CAPB ? 'The radio dish: go for orbit' : 'A radio switch: go for orbit' }, { part: 'starLit', say: 'The lit guidance star' }, { part: 'life', say: 'The life support ramp' }, { part: 'up', say: 'The orbit, through the GO gate' }] },
  ];
  // THE ENGINES' (engines-1 model, 2026-12-07; the engines-building README's first proposal, the drills made graded missions),
  // chosen at the right vent stack, whose hole holds the ball while the menu is open and then lifts it onto the fuel line's
  // landing. Pressure check, the four gauges (the old AMBER drill); Umbilicals, an arm and then the other inside UMB_MIS (BLUE);
  // Fuel the engines, a turbopump, the fuel line while it spins, then the throttle (RED, and on to the throttle); Countdown, the
  // exam: both umbilical arms, the vent stack, then the LOX line up through the hatch (ignition and liftoff as its last step opens).
  // (Graded by the engines-1 robots, the aimer choosing each every time, 60 games: Pressure check 67% of tries, Umbilicals 57%,
  // Fuel 45%; the Countdown as first drawn, a gauge, an arm, the stack, the LOX line in 60 s, passed 47% and was a shortcut (the
  // aimer lifted off in 95% of games, median 41 s); at 45 s, 35% and still 91.5%; a gauge and both arms in 60 s, 12%, too hard.
  // As here, both arms, the stack and the LOX line in 60 s: 24% of tries, the aimer lifting off in 80% of games, median 53 s,
  // as often as choosing Umbilicals (80%) or Fuel (78.5%) first, but sooner: the quick road for the player who can make it)
  if (K.ENG_MIS) MISSIONS[3] = [
    { key: 'pressure', name: 'Pressure check', grade: 1, steps: [{ part: 'gauge', n: 4, distinct: true, say: 'All four pressure gauges' }, { part: 'valve', n: 8, say: 'Eight valve hits: vent stack' }] },
    { key: 'umbilicals', name: 'Umbilicals', grade: 2, steps: [{ part: 'armA', say: 'An umbilical arm' }, { part: 'armB', clock: K.UMB_MIS, say: 'Now the other arm' }] },
    // (pad-div: the phone's banner holds about 40 letters with the mission's name; 'Fuel the engines: the fuel line while it
    // spins' was cut to '...while it ...' (as today), 'Countdown: the LOX line to the dome hatch: liftoff' too: both shorter)
    { key: 'fuel', name: 'Fuel the engines', grade: 3, steps: [{ part: 'pump', say: 'Spin a turbopump' }, { part: 'fuel', say: 'The chute, pump on' }, { part: 'ign', say: 'Light I, G and N' }] },
    { key: 'countdown', name: 'Countdown', grade: 4, clock: K.EXAM_T_ENG, steps: [{ part: 'armA', say: 'Release an umbilical arm' }, { part: 'armB', say: 'Now the other arm' }, { part: 'stack', say: 'The vent stack' }, { part: 'up', say: 'The LOX line: liftoff' }] },
  ];
  const MIS_ROOMS = K.ENG_MIS ? [0, 1, 2, 3, 4, 5] : [0, 1, 2, 4, 5];      // (the rooms with missions)
  const EXAM = 3;                                              // each room's exam: its fourth mission
  const RANKS = ['Candidate', 'Trainee', 'Specialist', 'Pilot', 'Commander'], RANK_PER = 10;
  // (two: a two-step room, K.TWO_STEP; pick: the mission chosen and not yet accepted; saved: seconds saved for the exam's next try, extra:
  // those the running try has; said: the last mission passed or lost, for the panel)
  function newMis(two) { return { two: !!two, pick: -1, saved: 0, extra: 0, said: null, menu: false, sel: 0, run: -1, step: 0, cnt: 0, seen: [], t0: -1, stepT: -1, wait: false, passed: [-1, -1, -1, -1], tries: [0, 0, 0, 0], red: 0, opened: false }; }
  const misPassed = (M) => M.passed.filter((t) => t >= 0).length;
  const sayStep = (M, m, st) => (M.two ? m.name + '. ' + st.say : m.name + ': ' + st.say.toLowerCase());
  const misNeed = (M) => (M.two ? 4 : K.MIS_WAY);
  const wayEarned = (M) => (!M.two && M.passed[EXAM] >= 0) || misPassed(M) >= misNeed(M);
  // the running mission's whole clock, with the seconds saved for it (null: none; a two-step room's exam has none left to run once its
  // way up is open: a way once open stays open, and only the ride up it passes the exam)
  const misClock = (M, m) => (!m.clock || (M.two && M.opened) ? null : m.clock + (M.extra || 0));
  const misStep = (w, r) => { const M = w.g.M[r]; return M && M.run >= 0 ? MISSIONS[r][M.run].steps[M.step] : null; };
  // the room's way up opens: the tank's hatch, the hall's gate (at once for the exam's last step, which IS the way up)
  // (r5) the capsule's gate on the left lane: open once the way up is (two missions, or the exam), and for good once passed
  function capGate(w) { return STATION && (w.g.gate7 || rocketOpen(w, 2)); }
  function openWay(w, r, now) {
    const g = w.g, at = w.t + (now ? 0 : K.DRILL_TRAVEL + K.GATE_DROP);
    if (r === 0 && g.gateAt < 0) g.gateAt = at;
    if (r === 1 && g.hatchAt < 0) g.hatchAt = at;
    if (r === 2 && g.gateHAt < 0) g.gateHAt = at;
    if (r === 3 && g.gateRAt[0] < 0) { g.igniteAt = now ? w.t : w.t + K.DRILL_TRAVEL; g.liftAt = g.igniteAt + K.IGNITE_T; g.gateRAt[0] = g.liftAt; }      // (the engines': ignition, then liftoff)
    if (r === 4 && g.gateRAt[1] < 0) g.gateRAt[1] = at;      // (the fuel tanks': the separation armed)
    if (r === 5 && g.gateRAt[2] < 0) g.gateRAt[2] = at;      // (the capsule's: the GO gate drops)
  }
  // and shuts again: the exam lost on its last step, two missions not passed
  function shutWay(w, r) {
    const g = w.g;
    if (r === 0) { g.gateAt = -1; g.gateNoted = false; }
    if (r === 1) { g.hatchAt = -1; g.hatchNoted = false; }
    if (r === 2) { g.gateHAt = -1; g.gateHNoted = false; }
    if (r === 3) { g.igniteAt = g.liftAt = g.gateRAt[0] = -1; g.igniteNoted = g.liftNoted = false; g.gateRNoted[0] = false; }
    if (r === 4) { g.gateRAt[1] = -1; g.gateRNoted[1] = false; }
    if (r === 5) { g.gateRAt[2] = -1; g.gateRNoted[2] = false; }
  }
  // the start shot has the ball: the menu opens (nothing running, something still to pass)
  function openMenu(w, r) {
    const M = w.g.M[r]; if (M.two || M.run >= 0 || misPassed(M) === 4) return false;
    M.menu = true; if (M.passed[M.sel] >= 0) M.sel = M.passed.findIndex((t) => t < 0);
    note(w, 'Choose a mission: ' + MISSIONS[r][M.sel].name, 'big', ''); ev(w, 'menu');
    return true;
  }
  // a flipper button while it is open: the next mission not yet passed, that way round
  function moveMenu(w, r, dir) {
    const M = w.g.M[r];
    for (let k = 1; k <= 4; k++) { const j = (M.sel + dir * k + 8) % 4; if (M.passed[j] < 0) { M.sel = j; break; } }
    note(w, 'Choose a mission: ' + MISSIONS[r][M.sel].name, 'big', ''); ev(w, 'menuMove');
  }
  // THE TWO STEPS (VP28 2026-12-23: the gym and the tank, then every room up to the capsule; the HQ's own are pick7's). CHOOSE: what picks each room's first three missions, in order; with those passed any
  // of the three picks the exam. ACCEPT: the one shot that starts the picked mission. short: as the panel names the three
  const CHOOSE = [{ by: ['vault', 'blue', 'pennant'], short: ['vault', 'blue lane', 'pennant'], accept: 'the running track' },
    { by: ['crane', 'hose', 'panel'], short: ['crane', 'hoses', 'solar panels'], accept: 'the airlock' },
    { by: ['loop', 'screen', 'warn'], short: ['G-lane', 'screen', 'red button'], accept: 'the simulator' },
    { by: ['gauge', 'arm', 'pump'], short: ['gauge', 'arm', 'turbopump'], accept: 'the vent stack' },
    { by: ['bolt', 'gauge', 'leak'], short: ['bolt', 'gauge', 'leak'], accept: 'the pump' },
    { by: ['dport', 'fan', 'star'], short: ['docking port', 'scrubber', 'star'], accept: 'the right ramp' }];
  const examReady = (M) => [0, 1, 2].every((k) => M.passed[k] >= 0) && M.passed[EXAM] < 0;
  // what a target would pick now (a mission's index, -1 nothing): the lamps' and the robots' question too
  const picks = (M, k) => (!M.two || M.run >= 0 ? -1 : examReady(M) ? EXAM : M.passed[k] >= 0 ? -1 : k);
  // ONE CHOICE A FLIP (the owner, 2026-12-23): only the first choosing target the ball meets after a flipper swings into it can choose, so a
  // ball bouncing on among the targets changes nothing. It is the flipper's hit that counts, not the button: every flipper answers every
  // press. A target met while a mission runs, or one already passed, uses the flip up too. A new ball or another room starts afresh
  function firstTarget(w) { const first = !w.spent; w.spent = true; return first; }
  function pickMis(w, r, by) {
    const M = w.g.M[r]; if (!M || !M.two || !firstTarget(w) || M.run >= 0 || misPassed(M) === 4) return;
    const k0_ = CHOOSE[r].by.indexOf(by), k = picks(M, k0_);
    if (k < 0) { if (w.t - (M.toldT == null ? -9 : M.toldT) > 3) { M.toldT = w.t; note(w, MISSIONS[r][k0_].name + ' is passed. Choose another', 'score'); } return; }
    if (M.pick === k) return;
    M.pick = M.sel = k; M.said = null; note(w, MISSIONS[r][k].name + ' chosen' + (w.g.teach ? '' : '. Now ' + CHOOSE[r].accept), 'big', ''); ev(w, 'menuMove');
  }
  function acceptMis(w, r) {
    const M = w.g.M[r]; if (!M || !M.two || M.run >= 0 || misPassed(M) === 4) return;
    if (M.pick < 0) { note(w, 'Choose a mission first', 'score'); return; }
    if (w.g.teach) { w.g.teach = false; ev(w, 'taught'); }
    M.menu = true; M.sel = M.pick; closeMenu(w, r);
  }
  // A NEW PLAYER'S FIRST GAME (2026-12-26, the commercial audit's second item: its first words named three parts nobody new knows, and asked
  // for a choice before the first ball). Warm-up is running as the ball waits, so the first words are one thing to do, and it is in front of
  // the ball; then choosing and accepting are said by the lit arrows, not by the parts' names, until the player has done both once (g.teach)
  function teach(w) {
    const g = w.g, M = g.M[0]; if (w.room !== 0 || !M.two) return w; g.teach = true;
    if (M.passed[0] < 0 && M.run < 0) { M.sel = 0; M.menu = true; closeMenu(w, 0); w.notes.length = 0; w.events.length = 0; }
    return w;
  }
  // seconds saved for the room's exam: kept for its next try, or added to the one running; SAVE_MAX at most
  function saveSecs(w, r, n) {
    const M = w.g.M[r]; if (!M || !M.two || M.passed[EXAM] >= 0) return 0;
    const f = M.run === EXAM ? 'extra' : 'saved', a = Math.min(n, K.SAVE_MAX - M[f]); if (a > 0) M[f] += a; return Math.max(0, a);
  }
  // a saver part's second or seconds, told at every fifth (a bumper's come fast) and with the exam running by its own clock
  function saver(w, r, n) {
    const M = w.g.M[r], a = saveSecs(w, r, n); if (!a || M.run === EXAM) return;
    if (n > 1 || M.saved % 5 === 0) note(w, MISSIONS[r][EXAM].name + ': ' + M.saved + ' s saved', 'score');
  }
  // is room r's way up open?
  const wayOpen = (w, r) => (r === 0 ? gateOpen(w) : r === 1 ? hatchOpen(w) : r === 2 ? hallOpen(w) : r <= 5 ? rocketOpen(w, r - 3) : false);
  // the panel's two lines while nothing runs and the way up is shut: what to shoot now, then where you are
  // (keep: a computer's, which holds the instruction: the last mission's news is its pop-up's, never in the instruction's place)
  function misPanel(w, r, keep) {
    const M = w.g.M[r], C = CHOOSE[r], n = misPassed(M), ex = MISSIONS[r][EXAM].name;
    if (keep && misPassed(M) === 4) return { beat: 'The way up is opening', forms: ['Missions passed: 4 of 4'] };
    if (!keep && M.said && w.t - M.said.t < 3) return { beat: M.said.beat, forms: M.said.forms };
    if (M.pick >= 0 && w.g.teach) return { beat: 'Shoot the lit arrow to start it', forms: [MISSIONS[r][M.pick].name + ' chosen', 'Chosen'] };
    if (M.pick >= 0) return { beat: 'Accept ' + MISSIONS[r][M.pick].name + ': ' + C.accept, forms: [MISSIONS[r][M.pick].name + ' chosen' + (M.pick === EXAM && M.saved ? ', ' + M.saved + ' s saved' : ''), 'Chosen'] };
    const L = C.short.filter((_, k) => picks(M, k) >= 0), list = L.length > 1 ? L.slice(0, -1).join(', ') + ' or ' + L[L.length - 1] : 'the ' + L[0];
    if (w.g.teach && !examReady(M)) return { beat: 'Shoot an arrow to pick a mission', forms: ['Missions passed: ' + n + ' of 4', n + ' of 4 missions', n + ' of 4'] };
    return examReady(M) ? { beat: 'Exam: ' + list, forms: [ex + ' unlocked' + (M.saved ? ', ' + M.saved + ' s saved' : ''), ex + ' unlocked'] }
      : { beat: 'Choose: ' + list, forms: ['Missions passed: ' + n + ' of 4', n + ' of 4 missions', n + ' of 4'] };
  }
  // the start shot lets the ball go: the chosen mission starts
  function closeMenu(w, r) {
    const M = w.g.M[r]; if (!M.menu) return;
    M.menu = false; M.run = M.sel; M.step = 0; M.cnt = 0; M.seen = []; M.t0 = M.stepT = w.t; M.wait = false; M.tries[M.run]++; M.opened = false; M.pick = -1; M.said = null; M.extra = 0;
    if (M.two && M.run === EXAM) { M.extra = M.saved; M.saved = 0; }
    if (M.two) { const key = MISSIONS[r][M.run].key;      // (a mission that starts with its letters starts them dark)
      if (key === 'pressure') w.g.E.gred = [0, 0, 0, 0]; else if (key === 'warmup') w.g.lanes = [0, 0, 0]; else if (key === 'docking') w.g.lanesH = [0, 0, 0]; else if (key === 'chill') w.g.F.lanes = [0, 0, 0]; }
    if (CAPB && r === 5 && w.g.C && !w.g.gate7) w.g.C.dock = [0, 0, 0, 0];      // (round 4: a new try at the exam starts its latches dark; once the gate is open they stay)
    const m = MISSIONS[r][M.run];
    if (m.steps[0].part === 'screen') M.red = Math.floor(rng(w) * 4);
    note(w, sayStep(M, m, m.steps[0]), 'big', ''); ev(w, 'misStart'); w.stats.misTries[r][M.run]++;
  }
  const k0 = (M, m, r) => MISSIONS[r].indexOf(m);
  function failMis(w, r, why) {
    const M = w.g.M[r]; if (M.run < 0 || (M.two && M.opened)) return;      // (a two-step room's exam with its way up open waits for the ride up)
    const m = MISSIONS[r][M.run]; M.run = -1; M.menu = false;
    M.said = { t: w.t, beat: m.name + ' failed', forms: [why.charAt(0).toUpperCase() + why.slice(1), 'Failed'] };
    // (junction-organic, the owner 12-10: "the path, once opened stays open". The exam's last step opens the way, and an exam
    // lost after that no longer shuts it again: shutWay is no longer called from here)
    M.opened = false; note(w, m.name + ': ' + why, 'warn'); ev(w, 'misFail');
    const f = w.stats.misFail[r][k0(M, m, r)]; f[M.step] = (f[M.step] || 0) + 1;
  }
  // A MISSION KEPT (2026-12-26, K.MIS_KEEP): a ball lost no longer throws away a half-done mission. It stands where it was for the next
  // ball, a step's own clock starting again; the exam, which runs against one clock from end to end, is still lost with its ball
  function keepMis(w, r) {
    const M = w.g.M[r]; if (!K.MIS_KEEP || M.run < 0 || MISSIONS[r][M.run].clock) return false;
    const st = MISSIONS[r][M.run].steps[M.step]; M.stepT = w.t; M.wait = !!st.from; return true;
  }
  function passMis(w, r) {
    const g = w.g, M = g.M[r], k = M.run, m = MISSIONS[r][k], gi = m.grade - 1;
    M.passed[k] = w.t; M.run = -1; M.opened = false; w.stats.misPass[r][k] = w.stats.ballTime;
    M.said = { t: w.t, beat: m.name + ' passed', forms: [misPassed(M) === 4 ? 'The way up is open' : examReady(M) ? 'The exam is unlocked' : 'Choose the next mission', 'Passed'] };
    if (r === 3 && m.key === 'pressure') g.E.gred = [0, 0, 0, 0];
    if (r === 4 && m.key === 'press') g.F.gauge = [0, 0, 0];      // (the fuel tanks' gauges: pressure let off)
    score(w, K.MIS_PTS[gi]);
    const before = g.o2; g.o2 = Math.min(K.O2_MAX, g.o2 + K.MIS_O2[gi]); g.lowWarned = false; w.stats.o2Gained += g.o2 - before;
    let pay = fmt(K.MIS_PTS[gi]) + '  +' + Math.round(g.o2 - before) + ' s air';
    if (m.grade === 2 && !g.post) { g.post = true; g.postHit = false; pay += ', centre post up'; }
    if (m.grade === 3) { g.balls++; w.stats.extraBalls++; pay += ', extra ball'; }
    note(w, m.name + ' passed  ' + pay, 'big'); ev(w, 'misPass'); ev(w, 'extra');
    const r0 = Math.floor(g.rankPts / RANK_PER); g.rankPts += m.grade;
    const r1 = Math.min(RANKS.length - 1, Math.floor(g.rankPts / RANK_PER));
    if (r1 > r0) { score(w, 50000); note(w, 'Promoted: ' + RANKS[r1], 'big'); ev(w, 'rank'); }
    if (wayEarned(M)) openWay(w, r, false);
  }
  // a part of the room's hardware has done its thing: the running mission's step, if it is that part
  function mis(w, r, part, n, k) {
    const M = w.g.M[r]; if (!M || M.run < 0) return;
    const m = MISSIONS[r][M.run], st = m.steps[M.step];
    if (st.part !== part || (part === 'screen' && k !== M.red)) return;
    // (an `aimed` step counts only once its wait is over, the ball back at its `from`: Circuit's vault, K.VAULT_WAIT)
    if (st.aimed && M.wait) return;
    if (st.distinct) { if (M.seen.includes(k)) return; M.seen.push(k); M.cnt = M.seen.length; }
    else M.cnt += n || 1;
    const need = st.n || 1;
    if (M.cnt < need) { if (part !== 'spin') note(w, st.say + '  ' + M.cnt + ' of ' + need, 'score', ''); ev(w, 'misStep'); return; }
    stepDone(w, r);
  }
  // the running step is done: the next one, or the mission passed
  function stepDone(w, r) {
    const M = w.g.M[r], m = MISSIONS[r][M.run];
    M.step++; M.cnt = 0; M.seen = []; M.stepT = w.t; M.wait = false; ev(w, 'misStep');
    if (CAPB && r === 5 && m.key === 'orbit' && w.g.C) w.g.C.dock[M.step - 1] = 1;      // (round 4: D O C K is the exam's four lamps on the collar's latches)
    if (M.step >= m.steps.length) return passMis(w, r);
    const nx = m.steps[M.step];
    if (nx.part === 'screen') M.red = Math.floor(rng(w) * 4);
    // (a step whose clock starts where the player can next act on the ball (its `from`): it waits, stepT the wait's start,
    // until stepMis sees the ball there)
    if (nx.from) M.wait = !FROM[nx.from](w, r);
    note(w, sayStep(M, m, nx) + (nx.clock ? ', ' + nx.clock + ' s' + (M.wait ? ' from the flippers' : '') : nx.aimed && M.wait ? ', from the flippers' : ''), 'score', '');
    if (nx.part === 'up') { M.opened = true; openWay(w, r, true); }
  }
  // the ball is back at the flippers (a clock that starts there): free on the floor of room r, in the flippers' zone
  function atFlippers(w, r) { return w.phase === 'play' && w.room === r && w.rail < 0 && w.hold < 0 && w.fl === 0 && w.y - ROOMS[r].y0 >= K.FLIP_ZONE; }
  // where a waiting clock starts (a step's `from`): every room's main flippers pivot at the same height, so one zone serves all
  const FROM = { flippers: atFlippers };
  // every step of play: the clocks
  // (VP26) A BANK ASKED FOR STANDS: when a step wants one of its targets and some are already down, the whole bank comes up. The
  // target a clean shot meets may be the one lying flat (the rack's nearest plate, the engines' lowest arm target)
  const ASKS = { suit: ['suit'], plate: ['weights'], pennant: ['pennants'], vault: ['vault'], armA: ['umbL', 'umbR'], armB: ['umbL', 'umbR'] };
  function askBank(w, r, st, M) {
    const ks = ASKS[st.part]; if (!ks) return;
    BANKS.forEach((B, b) => { if (B.room !== r || !ks.includes(B.key) || (st.part === 'armB' && B.side === M.armSide) || w.bankT[b] > 0) return;
      if (B.ids.some((k) => !w.drops[k])) w.bankT[b] = w.t + 0.4; });
  }
  // THE TANK's SUITS: all three down, they lie flat so the control room's hole behind them is open, and stand again once the ball is off the
  // deck or has reported; while the control room is the step to come (Suit up's last two) they stay down. Rescue's last step lays them
  // down itself: its clock is running, and the step asks for the control room only
  const SUITBANK = BANKS.findIndex((B) => B.key === 'suit'), HUT = SAUCERS.findIndex((q) => q.booth);
  function stepSuits(w) {
    const ids = BANKS[SUITBANK].ids, M = w.g.M[1], st = misStep(w, 1), control = !!st && st.part === 'control', keep = control || (!!st && st.part === 'lanes'), up = ids.some((k) => w.drops[k]);
    const flat = () => { for (const k of ids) w.drops[k] = 0; w.bankT[SUITBANK] = -1; };
    if (up) {
      // (a ball the control room took from behind them, or one come to rest against their backs: they lie flat to let it out)
      const behind = w.fl === 1 && w.room === 1 && w.rail < 0 && w.x > 122 && w.x < 232 && w.y > T1(62) && w.y < T1(147) && Math.hypot(w.vx, w.vy) < 40;
      if (w.hold === HUT || behind) flat(); else if (control && M.run === EXAM) { flat(); ev(w, 'drop'); }
    } else if (!keep && w.bankT[SUITBANK] < 0 && w.hold !== HUT && (w.fl === 0 || w.room !== 1 || (w.relS === HUT && w.t - w.relST > 0.8))) w.bankT[SUITBANK] = w.t + 0.4;
  }
  function stepMis(w) {
    stepSuits(w);
    for (const r of MIS_ROOMS) {
      const M = w.g.M[r]; if (M.run < 0) { M.asked = -1; continue; }
      const m = MISSIONS[r][M.run], st = m.steps[M.step];
      if (M.asked !== M.step) { M.asked = M.step; askBank(w, r, st, M); }
      const lim = misClock(M, m); if (lim != null && w.t - M.t0 > lim) { failMis(w, r, 'out of time'); continue; }
      // a clock that waits for the ball (back at the flippers) starts there, or after its cap (the K named by the step's
      // `wait`) at most, so it cannot stall
      if (M.wait) { if (FROM[st.from](w, r) || w.t - M.stepT >= K[st.wait || 'CAN_WAIT']) { M.wait = false; M.stepT = w.t; ev(w, 'misClock'); } else continue; }
      if (st.clock && w.t - M.stepT > st.clock) {
        M.step--; M.cnt = 0; M.seen = []; M.stepT = w.t; M.wait = false;
        note(w, 'Too slow. ' + m.steps[M.step].say, 'warn', 'Too slow'); ev(w, 'misFail');
      }
    }
  }

  // ---------- THE RULES KIT (R3: the engines first; every room gets it on its own parts later) ----------
  const KIT = [false, false, false, true, true, true];      // the rooms the kit is built into so far (the fuel tanks and the capsule, 2026-12-02)
  const pumpOn = (w) => w.t < w.g.E.pumpUntil[0] || w.t < w.g.E.pumpUntil[1];
  // (engines build, the owner's choice 4: the rides' lens strips lit only when they matter: the LOX line's once it is the way up
  // (its fork turned up into the hatch), the fuel line's while a pump spins (a ride then is a pumped one). Else coloured glass)
  const stripLit = (w) => ({ lox: loxUp(w), fuel: pumpOn(w) });
  // a vent is lit VENT_LIT s in every VENT_PER, the two half a turn apart; hit, it is dark until its next turn
  const ventTurn = (w, k) => Math.floor((w.t - k * K.VENT_PER / 2) / K.VENT_PER);
  const ventLit = (w, k) => (w.t - k * K.VENT_PER / 2 - ventTurn(w, k) * K.VENT_PER) < K.VENT_LIT && w.g.E.ventUsed[k] !== ventTurn(w, k);
  const SIDE = ['left', 'right'];
  // KICKBACKS BEHIND GATES, ONE MECHANISM FOR EVERY ROOM (lacerta-div, 2026-12-08). The six models built it three ways: the kit
  // rooms' g.kick, the tank's g.tkick (pool-div) and the gym's g.kickG (gym-div). Each room's rule is now one entry of KB, and the
  // kickback code (kickbacks), the arming (kbArm), the lamps and the gates' drawing (render3d's kickbackGate) all read it.
  //   key    the room's pair of 'ready' flags in the game state (the kit rooms share one pair); null: no pair
  //   on(r)  whether the pair is in force; off, the room's kickbacks are always ready (the hall, a training centre, always is)
  //   miss   what an outlane does with a ball when its side is not ready: the gym loses the ball, the tank drops it under the apron
  //          and down the drain chute to the gym (tankOut), a kit room drains it to the room below (roomDrain)
  //   fire   what firing one counts and says; it is then used up until its room's targets arm it again
  // Which targets arm which side stays with the targets (kbArm's callers): the gym's pennants the left and its weight rack the
  // right, and every ball both; the tank's suit bank both, and the ball coming up into the tank both; the kit rooms' arm banks,
  // skill shot, bolts and D O C K lanes, and a new ball's first flip. The gates themselves: kbGates (a one-way flap across the
  // outlane's top, GATES' `open`) in the hall, the launch pad, the fuel tanks and the capsule; the gym's is a boom drawn over the
  // outlane, the tank's is its suit bank (KICK lamps only). KB_LOOK says which, for the drawing.
  const KB = [
    { key: 'kickG', on: () => GP.div && K.GYM_KICK === 'gate',
      miss: (w) => { w.stats.gymOut++; w.stats.footDrains++; shot(w, 'foot'); loseBall(w, 'drain'); },
      fire: (w, sd) => { w.stats.gymKicks++; note(w, 'Kickback, ' + SIDE[sd] + ': its gate shuts', 'warn'); } },
    { key: 'tkick', on: () => !!K.TKICK, miss: (w, sd) => tankOut(w, sd),
      fire: (w, sd) => { w.stats.tkUsed = (w.stats.tkUsed || 0) + 1; note(w, 'Kickback, ' + SIDE[sd] + ': used', 'warn'); } },
    // (VP28: the hall's too: ready as the ball comes up into the hall, armed by its three red warning buttons; not ready, down to the tank)
    { key: 'hkick', on: () => !!K.TWO_STEP, miss: (w, sd) => { shot(w, 'outDrain'); ev(w, 'drain'); w.x = 300; w.y = ROOMS[2].y0 + 1004; w.vx = (sd ? -1 : 1) * 20; w.vy = 260; w.fl = 0; w.ax = w.x; w.ay = w.y; w.at = w.t; },
      fire: (w, sd) => note(w, 'Kickback, ' + SIDE[sd] + ': used', 'warn') }].concat([3, 4, 5].map(() => (
    { key: 'kick', on: (r) => KIT[r], miss: (w) => { w.stats.E.outDrains++; roomDrain(w); },
      fire: (w, sd) => { w.stats.E.kicks++; note(w, 'Kickback, ' + SIDE[sd] + ': used', 'warn'); } })));
  // the ready pair room r's kickbacks read now, or null (always ready)
  const kbPair = (w, r) => (KB[r] && KB[r].key && KB[r].on(r) ? w.g[KB[r].key] : null);
  // is kickback k ready (it will fire)?
  const kbReady = (w, k) => { const P = kbPair(w, KICKS[k].room); return !P || !!P[KICKS[k].side]; };
  // arm room r's kickback on side sd (-1: both); returns how many of them were not ready before
  function kbArm(w, r, sd) { const P = w.g[KB[r].key]; let n = 0; for (const s2 of sd < 0 ? [0, 1] : [sd]) { if (!P[s2]) n++; P[s2] = 1; } return n; }
  const LVL_PTS = [300, 600, 1000, 1500, 2000];               // a bumper hit in the engines, by the bumpers' level
  const SKILL_GAUGE = 3;                                       // the gauge lit for the skill shot: the right one, 12 ms from the left cradle
                                                               // (the held ball's), the hardest of the four from there
  function armKick(w, side) {
    if (!kbArm(w, 3, side)) return false;      // (the kit rooms share one pair: room 3's entry names it)
    w.stats.E.kickArms++; note(w, 'Kickback armed, ' + SIDE[side], 'score'); ev(w, 'bank'); return true;
  }
  // the engines' bumpers: points by the level the I G N lanes have raised them to; a turbopump spins PUMP_SPIN s
  function hitBumperE(w, i) {
    const g = w.g, E = g.E; score(w, LVL_PTS[E.lvl]);
    const p = PUMPS.indexOf(i);
    if (p >= 0) { if (!pumpOn(w)) ev(w, 'pump'); E.pumpUntil[p] = w.t + K.PUMP_SPIN; shot(w, 'pump'); pickMis(w, 3, 'pump'); mis(w, 3, 'pump'); }
    else { shot(w, 'valve'); saver(w, 3, 1); mis(w, 3, 'valve'); }      // (the skirt's valves: Pressure check lets the pressure off by them)
  }
  // the I G N lanes: all three lit raise every bumper a level (four levels; one lost LVL_T after the last set)
  function laneSetE(w) {
    const E = w.g.E; E.lanes = [0, 0, 0]; score(w, 5000); ev(w, 'bank');
    if (E.lvl < LVL_PTS.length - 1) { E.lvl++; w.stats.E.lvlMax = Math.max(w.stats.E.lvlMax, E.lvl); note(w, 'I G N: bumpers up to level ' + (E.lvl + 1), 'score'); }
    else note(w, 'I G N  5,000', 'score');
    E.lvlT = w.t; mis(w, 3, 'ign');
  }
  // BLUE, the umbilicals: a hit on one arm, then on the other within UMB_WIN (a cross-table combo, the two flippers'
  // shots). E.umbSide: the arm hit first (-1 none), E.umbT: when.
  function umbHitE(w, s) {
    const g = w.g, E = g.E;
    // (engines-1 model: Umbilicals' two parts, and the exam's arm: the first arm hit, then the other)
    if (K.ENG_MIS) { pickMis(w, 3, 'arm'); const st = misStep(w, 3), M = g.M[3]; if (st && st.part === 'armA') { M.armSide = s; mis(w, 3, 'armA'); } else if (st && st.part === 'armB' && s !== M.armSide) mis(w, 3, 'armB'); return; }
    if (g.drillR[0][1] >= 0) return;
    if (E.umbSide === 1 - s && w.t - E.umbT <= K.UMB_WIN) { E.umbSide = -1; completeDrillR(w, 0, 1); return; }
    E.umbSide = s; E.umbT = w.t; note(w, 'The ' + SIDE[s] + ' arm: now the ' + SIDE[1 - s] + ' one, within ' + K.UMB_WIN + ' s', 'score');
  }
  // the engines' banks, cleared: an umbilical arm's whole bank arms that side's kickback; the throttle raises the
  // multiplier, a step a clear
  function bankE(w, B) {
    const E = w.g.E;
    if (B.key === 'warn' && kbPair(w, 2)) { const a = kbArm(w, 2, -1) > 0; note(w, a ? 'Warning buttons: kickbacks armed' : 'Warning buttons  5,000', 'big'); if (a) ev(w, 'kickArm'); return; }
    if (B.key === 'throttle' || B.key === 'frames' || B.key === 'radio' || B.key === 'warn') {      // (the ring frames and the radio raise the same multiplier, 2026-12-02; the hall's warning lights too, trio-div)
      if (E.multI < MULTS.length - 1) { E.multI++; w.stats.E.multMax = Math.max(w.stats.E.multMax, E.multI); note(w, (B.key === 'radio' ? 'Radio check: points ' : B.key === 'warn' ? 'Warning lights out: points ' : 'Throttle up: points ') + MULTS[E.multI] + 'x', 'big'); }
      else note(w, 'Throttle at full', 'score');
      E.multT = w.t; return;
    }
    if (!armKick(w, B.side)) note(w, 'Umbilical arm  5,000', 'score');
  }
  // a gauge: lit, toward AMBER; the skill shot's gauge, while a new ball's window is open, arms a kickback
  function gaugeE(w, k) {
    const g = w.g, E = g.E; score(w, 750); shot(w, 'gauge');
    if (k === SKILL_GAUGE && w.t < E.skillUntil) {
      E.skillUntil = -1; score(w, 25000); w.stats.E.skill++; note(w, 'Skill shot  25,000', 'big'); ev(w, 'extra');
      if (!armKick(w, 0)) armKick(w, 1);
    }
    // (12-24: a hit puts its needle in the red (E.gred). Pressure check: all four, and they stay there until it is passed; at any
    // other time all four in the red arm a kickback and fall back)
    if (K.ENG_MIS) { E.gred[k] = 1; pickMis(w, 3, 'gauge'); mis(w, 3, 'gauge', 1, k);
      const M = g.M[3], pc = M.run >= 0 && MISSIONS[3][M.run].key === 'pressure';
      if (!pc && E.gred.every(Boolean)) { E.gred = [0, 0, 0, 0]; score(w, 5000); if (!armKick(w, 0) && !armKick(w, 1)) note(w, 'Four gauges  5,000', 'score'); }
      return; }      // (engines-1 model: the missions, not the drills)
    if (g.drillR[0][2] < 0 && !E.gauges[k]) { E.gauges[k] = 1; if (E.gauges.every(Boolean)) completeDrillR(w, 0, 2); }
  }
  // a vent, while lit: air, and the canister relit if it rests
  function ventE(w, k) {
    const g = w.g, E = g.E; shot(w, 'vent');
    if (!ventLit(w, k)) { score(w, 250); return; }
    E.ventUsed[k] = ventTurn(w, k); w.stats.E.vents++; score(w, 2500);
    const before = g.o2; g.o2 = Math.min(K.O2_MAX, g.o2 + K.VENT_O2); g.lowWarned = false; w.stats.o2Gained += g.o2 - before;
    const s = SAUCERS.find((q) => q.room === 3 && q.kind === 'can');
    if (s && !canLit(w, s.i)) { w.canT[s.i] = w.t - K.CAN_DARK; note(w, 'Vent: air +' + Math.round(g.o2 - before) + ' s, canister lit', 'o2'); ev(w, 'canLit'); }
    else note(w, 'Vent: air +' + Math.round(g.o2 - before) + ' s', 'o2');
    ev(w, 'o2');
  }
  // A ride up the fuel line. RED: a ride while a pump spun (the line carried it). The ladder: each ride within LADDER_T
  // of the last climbs a rung: points, the jackpot, the centre post, the extra ball lit, the full payout (and it empties).
  // A ride within COMBO_T of the last one's end is a combo: its award doubled.
  function fuelRide(w) {
    const g = w.g, E = g.E, S = w.stats.E; S.fuelRides++; shot(w, 'fuel'); ev(w, 'neck');
    if (E.fuelPumped && K.ENG_MIS) { S.pumped++; mis(w, 3, 'fuel'); }      // (engines-1 model)
    else if (E.fuelPumped) { S.pumped++; if (g.drillR[0][0] < 0) { E.fuelRuns++; if (E.fuelRuns >= K.FUEL_RUNS) completeDrillR(w, 0, 0); else note(w, 'Fuel line, pumped: ' + E.fuelRuns + ' of ' + K.FUEL_RUNS, 'score'); } }
    const combo = w.t - E.rideEndT <= K.COMBO_T, k = combo ? 2 : 1;
    if (combo) S.combos++;
    E.rung = Math.min(5, E.rung + 1); E.rungT = w.t; S.rungMax = Math.max(S.rungMax, E.rung);
    const pre = combo ? 'Combo! ' : '';
    if (E.rung === 1) { score(w, 10000 * k); note(w, pre + 'Fuel line  ' + fmt(10000 * k), 'score'); }
    else if (E.rung === 2) { score(w, 50000 * k); S.jackpots++; note(w, pre + 'Jackpot  ' + fmt(50000 * k), 'big'); ev(w, 'extra'); }
    else if (E.rung === 3) { score(w, 10000 * k); if (!g.post) { g.post = true; g.postHit = false; S.posts++; note(w, pre + 'Centre post up', 'big'); ev(w, 'bank'); } else note(w, pre + 'Fuel line  ' + fmt(10000 * k), 'score'); }
    else if (E.rung === 4) { if (!E.extraGot && !E.extraLit) { E.extraLit = true; note(w, pre + 'Extra ball lit at the canister', 'big'); ev(w, 'bank'); } else { score(w, 100000 * k); note(w, pre + 'Fuel line  ' + fmt(100000 * k), 'big'); } }
    else { score(w, 250000 * k); E.rung = 0; note(w, pre + 'Full ladder  ' + fmt(250000 * k), 'big'); ev(w, 'extra'); }
    E.rideEndT = w.t;
  }
  // every step of play: the kit's levels and ladders step back on their timers, and the post drops once it has saved
  function stepKit(w) {
    const g = w.g, E = g.E;
    if (E.lvl > 0 && w.t - E.lvlT > K.LVL_T) { E.lvl--; E.lvlT = w.t; }
    if (E.rung > 0 && w.t - E.rungT > K.LADDER_T) { E.rung--; E.rungT = w.t; }
    if (E.multI > 0 && w.t - E.multT > K.MULT_T) { E.multI--; E.multT = w.t; }
    if (g.post && g.postHit && w.y - ROOMS[w.room].y0 < 840) { g.post = false; g.postHit = false; w.stats.E.postSaves++; note(w, 'Centre post down', 'score'); }
  }
  // ---------- THE FUEL TANKS' KIT (2026-12-02): the engines' kit on this room's parts ----------
  // the separation bolt lit now (one at a time, BOLT_T each, in turn)
  const boltLit = (w) => Math.floor(w.t / K.BOLT_T) % 3;
  // a bolt struck: the lit one scores and counts toward the round (all three within BOLT_ROUND arm both kickbacks); within a
  // new ball's skill window it is the skill shot (a kickback); the exam's first part
  function boltHit(w, k) {
    const g = w.g, F = g.F; shot(w, 'bolt'); pickMis(w, 4, 'bolt');
    if (k !== boltLit(w)) { score(w, 500); return; }
    score(w, 5000); mis(w, 4, 'bolt'); note(w, 'Separation bolt  5,000', 'score');
    if (w.t < g.E.skillUntil) { g.E.skillUntil = -1; score(w, 25000); w.stats.E.skill++; note(w, 'Skill shot  25,000', 'big'); ev(w, 'extra'); if (!armKick(w, 0)) armKick(w, 1); }
    if (w.t - F.roundT > K.BOLT_ROUND) { F.round = [0, 0, 0]; F.roundT = w.t; }
    F.round[k] = 1;
    if (F.round.every(Boolean)) { F.round = [0, 0, 0]; F.roundT = -99; score(w, 25000); const a = armKick(w, 0), b = armKick(w, 1); note(w, a || b ? 'All three bolts: kickbacks armed' : 'All three bolts  25,000', 'big'); ev(w, 'bank'); }
  }
  // a helium bottle: points by the bottles' level (the L O X lanes raise it); Pressurise
  function bottleHit(w) { score(w, LVL_PTS[w.g.F.lvl]); shot(w, 'bottle'); mis(w, 4, 'bottle'); }
  // the gauge bumpers (option B, 2026-12-04): every hit raises that gauge's needle a notch, K.GAUGE_N notches is the red, and a
  // gauge in the red is Pressurise's first part (all three, any order). The needles fall back when Pressurise is passed.
  function gaugeHitF(w, k) {
    const F = w.g.F; score(w, LVL_PTS[F.lvl]); shot(w, 'gauge'); pickMis(w, 4, 'gauge');
    if (F.gauge[k] < K.GAUGE_N && ++F.gauge[k] === K.GAUGE_N) note(w, 'Gauge in the red', 'score');
    if (F.gauge[k] >= K.GAUGE_N) mis(w, 4, 'gauge', 1, k);
  }
  // the leak targets (option B): the lit one is the leak, 5,000 and Leak hunt's first part, and the leak moves to another of
  // the three; a dark one 500
  function leakHit(w, k) {
    const F = w.g.F; shot(w, 'leak'); pickMis(w, 4, 'leak');
    if (k !== F.leak) { score(w, 500); return; }
    score(w, 5000); note(w, 'Leak found  5,000', 'score'); mis(w, 4, 'leak');
    F.leak = (F.leak + 1 + Math.floor(rng(w) * 2)) % 3;
  }
  function laneSetF(w) {
    const F = w.g.F; F.lanes = [0, 0, 0]; score(w, 5000); ev(w, 'bank');
    if (F.lvl < LVL_PTS.length - 1) { F.lvl++; note(w, 'Top lanes: bottles up to level ' + (F.lvl + 1), 'score'); } else note(w, 'Top lanes  5,000', 'score');
    F.lvlT = w.t; mis(w, 4, 'lox');
  }
  // a ride up the feed line (to the riser, the deck's way or the capsule's): the fuel line's ladder, on this line
  function feedRide(w) {
    const g = w.g, F = g.F; w.stats.feeds++; shot(w, 'feed'); ev(w, 'neck');
    const combo = w.t - F.rideEndT <= K.COMBO_T, k = combo ? 2 : 1, pre = combo ? 'Combo! ' : '';
    F.rung = Math.min(5, F.rung + 1); F.rungT = w.t;
    if (F.rung === 1) { score(w, 10000 * k); note(w, pre + 'Feed line  ' + fmt(10000 * k), 'score'); }
    else if (F.rung === 2) { score(w, 50000 * k); note(w, pre + 'Jackpot  ' + fmt(50000 * k), 'big'); ev(w, 'extra'); }
    else if (F.rung === 3) { score(w, 10000 * k); if (!g.post) { g.post = true; g.postHit = false; note(w, pre + 'Centre post up', 'big'); ev(w, 'bank'); } else note(w, pre + 'Feed line  ' + fmt(10000 * k), 'score'); }
    else if (F.rung === 4) { if (!F.extraGot && !F.extraLit) { F.extraLit = true; note(w, pre + 'Extra ball lit at the oxygen tap', 'big'); ev(w, 'bank'); } else { score(w, 100000 * k); note(w, pre + 'Feed line  ' + fmt(100000 * k), 'big'); } }
    else { score(w, 250000 * k); F.rung = 0; note(w, pre + 'Full ladder  ' + fmt(250000 * k), 'big'); ev(w, 'extra'); }
    F.rideEndT = w.t;
  }
  // the drain valve takes the ball: Chill-down; the oxygen tap on it gives air while lit, and the extra ball once lit
  function valveIn(w) {
    const g = w.g, F = g.F, s = SAUCERS.find((q) => q.room === 4 && q.kind === 'can'); w.stats.valves++;
    score(w, 2500); shot(w, 'valve'); ev(w, 'hole');
    if (F.extraLit) { F.extraLit = false; F.extraGot = true; g.balls++; w.stats.extraBalls++; score(w, 25000); note(w, 'Extra ball', 'big'); ev(w, 'extra'); }
    if (s && canLit(w, s.i) && g.o2 < K.O2_MAX - 1) { w.canT[s.i] = w.t; refill(w, s); }      // (lit and wanted: a full tank keeps it lit)
  }
  // THE CAPSULE's rules kit (2026-12-02): the guidance stars lit in turn (the lit one 5,000; the skill shot), the scrubbers,
  // the radio bank (the multiplier, as the ring frames), the checklist's ladder (as the feed line's: points, air, the centre
  // post, the extra ball lit at the canister)
  const starLit = (w) => Math.floor(w.t / K.STAR_T) % 3;
  function starHit(w, k) {
    const g = w.g; shot(w, 'star'); pickMis(w, 5, 'star'); mis(w, 5, 'star' + k);
    if (k !== starLit(w)) { score(w, 1000); return; }
    score(w, 5000); mis(w, 5, 'starLit'); note(w, 'Guidance star  5,000', 'score');
    if (w.t < g.E.skillUntil) { g.E.skillUntil = -1; score(w, 25000); w.stats.E.skill++; note(w, 'Skill shot  25,000', 'big'); ev(w, 'extra'); if (!armKick(w, 0)) armKick(w, 1); }
  }
  function fanHit(w) { score(w, 1000); shot(w, 'fan'); pickMis(w, 5, 'fan'); mis(w, 5, 'fan'); }
  // THE THRUSTERS (2026-12-06): the capsule's top-right pop bumpers
  function thrHit(w, k) { const C = w.g.C; score(w, K.THR_PTS * [1, 2, 3, 5][C.thrLv || 0]); w.stats.E.thr++; shot(w, 'thruster'); saver(w, 5, 1); mis(w, 5, 'jet'); }      // (the jets: Star sight turns the ship by them)
  function lifeRide(w) {
    const g = w.g, C = g.C; w.stats.lifes++; ev(w, 'neck');
    { const b = g.o2; g.o2 = Math.min(K.O2_MAX, g.o2 + K.LIFE_AIR); if (g.o2 - b >= 1) note(w, 'Scrubbers: air +' + Math.round(g.o2 - b) + ' s', 'o2'); }
    const combo = w.t - C.rideEndT <= K.COMBO_T, k = combo ? 2 : 1, pre = combo ? 'Combo! ' : '';
    C.rung = Math.min(5, C.rung + 1); C.rungT = w.t;
    if (C.rung === 1) { score(w, 10000 * k); note(w, pre + 'Life support  ' + fmt(10000 * k), 'score'); }
    else if (C.rung === 2) { score(w, 10000 * k); const b = g.o2; g.o2 = Math.min(K.O2_MAX, g.o2 + 20); note(w, pre + 'Life support: air +' + Math.round(g.o2 - b) + ' s', 'o2'); }
    else if (C.rung === 3) { score(w, 10000 * k); if (!g.post) { g.post = true; g.postHit = false; note(w, pre + 'Centre post up', 'big'); ev(w, 'bank'); } else note(w, pre + 'Life support  ' + fmt(10000 * k), 'score'); }
    else if (C.rung === 4) { if (!C.extraGot && !C.extraLit) { C.extraLit = true; note(w, pre + 'Extra ball lit at the canister', 'big'); ev(w, 'bank'); } else { score(w, 100000 * k); note(w, pre + 'Life support  ' + fmt(100000 * k), 'big'); } }
    else { score(w, 250000 * k); C.rung = 0; note(w, pre + 'Full checklist  ' + fmt(250000 * k), 'big'); ev(w, 'extra'); }
    C.rideEndT = w.t;
  }
  // the D O C K lanes, all four lit (2026-12-06): K.DOCK_WIN's reward, and the lanes reset
  function dockSet(w) {
    const g = w.g, C = g.C; C.dock = [0, 0, 0, 0]; C.dockSets++; C.dockT = w.t; w.stats.E.dockSets++; score(w, K.DOCK_PTS); ev(w, 'bank');
    if (K.DOCK_WIN === 'level') { C.thrLv = Math.min(3, (C.thrLv || 0) + 1); note(w, 'D O C K  thrusters ' + [1, 2, 3, 5][C.thrLv] + 'x', 'score'); return; }
    const n = kbArm(w, 5, -1); w.stats.E.dockKicks += n;
    note(w, !n ? 'D O C K  ' + fmt(K.DOCK_PTS) : 'D O C K  docking clamps: kickbacks armed', 'score');
  }
  // MODEL B (pass 3): the docking ramp lit, the next shot, while what the D O C K lanes give is worth having
  function dockLit(w) { const g = w.g; if ((!DOCKR && DPORT < 0) || w.phase !== 'play' || !g.C) return false; return K.DOCK_WIN === 'level' ? (g.C.thrLv || 0) < 3 : !!g.kick && (!g.kick[0] || !g.kick[1]); }
  // (trio-div) the docking port: what the docking ramp's ride gave
  function dockPort(w) { score(w, K.DRAMP_PTS); w.stats.E.dramps++; shot(w, 'dramp'); pickMis(w, 5, 'dport');
    // (VP28: each docking arms a kickback, the left one first)
    const P = w.g.kick, sd = !P[0] ? 0 : !P[1] ? 1 : -1; if (sd >= 0) { kbArm(w, 5, sd); ev(w, 'kickArm'); } note(w, sd >= 0 ? 'Docked: ' + SIDE[sd] + ' kickback armed' : 'Docking port  ' + fmt(K.DRAMP_PTS), 'score'); }
  function drampRide(w) { score(w, K.DRAMP_PTS); w.stats.E.dramps++; shot(w, 'dramp'); ev(w, 'neck'); note(w, 'Docking ramp  ' + fmt(K.DRAMP_PTS), 'score'); }
  function stepKitC(w) { const C = w.g.C; if (C.rung > 0 && w.t - C.rungT > K.LADDER_T) { C.rung--; C.rungT = w.t; } }
  // the life support ramp's top: the checklist holds the ball while a mission is chosen
  function toClip(w) {
    const s = SAUCERS[CLIP];
    w.rail = -1; w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; w.z = 0; w.fl = 1; ev(w, 'hole'); shot(w, 'life');
    lifeRide(w); mis(w, 5, 'life'); openMenu(w, 5); acceptMis(w, 5);
  }
  function stepKitF(w) {
    const F = w.g.F;
    if (F.lvl > 0 && w.t - F.lvlT > K.LVL_T) { F.lvl--; F.lvlT = w.t; }
    if (F.rung > 0 && w.t - F.rungT > K.LADDER_T) { F.rung--; F.rungT = w.t; }
  }
  // The ball's weight, a share of G: 1 in the training centre and on the pad; the flight's after liftoff (heavier while
  // the first stage burns, a float at staging, lighter in the upper stage). It builds and eases, never a step.
  const smoothU = (u) => { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); };
  function weight(w) {
    const r = w.room, g = w.g;
    if (r < 3) return 1;
    if (r === 3) return g.liftAt < 0 || w.t < g.liftAt ? 1 : 1 + (K.G_BURN - 1) * smoothU((w.t - g.liftAt) / K.LIFT_RAMP);
    if (r === 4) return K.G_BURN;
    if (!g.staged) return K.G_UPPER;
    const u = w.t - g.stageAt;
    return u < K.FLOAT_T ? K.G_FLOAT : K.G_FLOAT + (K.G_UPPER - K.G_FLOAT) * smoothU((u - K.FLOAT_T) / K.UPPER_RAMP);
  }
  // STAGING: the ball passes up into the capsule for the first time, and the first stage falls away
  function staging(w) {
    const g = w.g; if (g.staged) return;
    g.staged = true; g.stageAt = w.t; w.stats.stageT = w.stats.ballTime; score(w, 50000); note(w, 'Staging', 'big'); ev(w, 'staging');
  }
  // ORBIT: the capsule's loop made, the stage done: its rank is earned for good, and a ball more for the next machine
  function orbit(w) {
    const g = w.g;
    w.phase = 'won'; w.rail = -1; g.minY = ROCKET_TOP; g.o2 = K.O2_MAX; w.stats.orbited = true; w.stats.orbitT = w.stats.ballTime; w.stats.end = 'orbit';
    g.balls += K.STAGE_BALL;
    score(w, 250000); note(w, 'Orbit', 'big'); shot(w, 'neck'); ev(w, 'win');
  }
  // a ride through the window that does not win (2026-12-05, ORBIT_WIN 'exam'): points, counted, and told what does win
  function orbitRide(w) {
    w.stats.orbitRides++; score(w, K.ORBIT_RIDE_PTS);
    const M = w.g.M[5], ex = M.run === EXAM;
    note(w, 'Orbit ride  ' + fmt(K.ORBIT_RIDE_PTS) + (ex ? '' : M.passed[EXAM] >= 0 ? '' : '. The Orbit mission wins the rocket'), 'big'); ev(w, 'misStep');
  }
  // the next machine, in the same game: its first room's ball waits on the left flipper, a full tank
  function nextStage(w) {
    const g = w.g; if (g.stage + 1 >= STAGES.length) return false;
    g.stage++; g.o2 = K.O2_MAX; g.lowWarned = false; w.stats.rocketT0 = w.stats.ballTime; g.saveArm = true; g.E.skillArm = true;
    holdBall(w, STAGES[g.stage].rooms[0]);
    g.top = Math.max(g.top, w.room); w.stats.maxRoom = Math.max(w.stats.maxRoom, w.room);      // (2026-12-26: the engines count as reached on arrival, not once the ball is above them)
    if (JHP && g.stage === 1) w.arrivePT = w.t;      // (junction-organic, hall/pad: the pad's arrival, drawn by the junction)
    // (v2: up the launch channel, the ball comes in down the pad's left inlane: ARRIVE)
    if (ARRIVE && g.stage === 1 && w.wonUp) { const r = w.room, i = r * 2; w.wonUp = false;
      w.phase = 'play'; w.g.inPlay = false; w.x = w.px = w.ax = ARRIVE.x; w.y = w.py = w.ay = ROOMS[r].y0 + ARRIVE.ly; w.vx = 0; w.vy = ARRIVE.vy; w.z = 0; w.fl = 0;
      w.keyL = true; w.keyR = false; w.fa[i] = FL[i].up; w.fw[i] = 0; w.arriveIn = w.t; }
    return true;
  }
  // tools (the start link, the harness, the bots): the rocket's rooms below this one were done long ago
  function skipTo(w, room) {
    const g = w.g;
    if (room >= 4) { g.drillR[0] = [0, 0, 0]; g.igniteAt = g.liftAt = g.gateRAt[0] = 0; g.igniteNoted = g.liftNoted = true; }
    if (room >= 5) { g.drillR[1] = [0, 0, 0]; g.gateRAt[1] = 0; g.gateRNoted[1] = true; g.staged = true; g.stageAt = -100; }
  }
  // THE ROOM CHECKPOINT (2026-12-26, the commercial audit's first item): a new game begun in a room already reached. Every room below it is
  // as the climb left it, passed and its way up open. `passed`: this room's own missions passed in games before (indices), kept until the
  // ball has gone up out of it; the score, the balls and a mission half done start afresh, which is what a lost game costs. The ball waits
  // in the room's part (feedBall), as every next ball there does
  // (a room above the start can have some too: left half done in an earlier game, and climbed to again. The HQ's are its badges)
  function keepRoom(w, r, passed) {
    const M = w.g.M[r], S = w.g.S7; if (!passed || !passed.length) return;
    if (r === 6) { if (!S) return; for (const k of passed) if (k >= 0 && k < 6) S.badge[k] = 1; if (S.badge.every((q) => q)) S.dock = 'lit'; }
    else if (M) for (const k of passed) if (k >= 0 && k < EXAM) M.passed[k] = 0;
  }
  function startIn(w, room, passed) {
    if (room === 6) keepRoom(w, 6, passed);
    const M0 = w.g.M[room]; if (M0 && passed && passed.length) { for (const k of passed) if (k >= 0 && k < 4) M0.passed[k] = 0; if (wayEarned(M0)) openWay(w, room, true); }
    if (!(room > 0) || !ROOMS[room]) return w;
    const g = w.g; g.stage = ROOMS[room].stage; g.top = room; w.stats.maxRoom = room; w.stats.from = room; g.minY = Math.min(g.minY, ROOMS[room].y0 + 1000);
    for (let r = 0; r < room; r++) { if (r < 3) openWay(w, r, true); if (g.M[r]) g.M[r].passed = [0, 0, 0, 0]; }
    g.gateNoted = true; g.hatchNoted = room > 1; g.gateHNoted = room > 2;
    if (room >= 3) w.stats.rocketT0 = 0;
    skipTo(w, room);
    if (room >= 6) { openWay(w, 5, true); g.gateRNoted[2] = true; g.gate7 = true; }
    feedBall(w, room);
    if (K.CLIMB_SAVE && (room === 1 || room === 2)) { g.climbSaveRoom = room; g.climbSaveArm = true; }
    return w;
  }
  // a ride up a bubble column: points (the right one, the hatch shut, throws the ball onto the suit)
  function ride(w, i) { w.stats.rides[i]++; score(w, 1000); shot(w, 'ride' + i); }
  // the dumbbells count reps: a ring lamp for every second hit, and twenty make a set (the first set is the amber drill)
  function hitBumper(w, i) {
    const g = w.g; w.bumpT[i] = w.t; ev(w, 'bump');
    if (BUMPERS[i][3] === 3) return hitBumperE(w, i);
    if (BUMPERS[i][3] === 4) return TGAUGES.includes(i) ? gaugeHitF(w, TGAUGES.indexOf(i)) : bottleHit(w);
    if (BUMPERS[i][3] === 5) return THRUSTERS.includes(i) ? thrHit(w, THRUSTERS.indexOf(i)) : fanHit(w);
    if (BUMPERS[i][3] === 6) { score(w, 100); shot(w, 'bumpers'); if (i === B7LOW) pick7(w, 1); else save7(w); return; }      // (VP28: the HQ's: the lower one chooses the tank's badge, the upper three save seconds)
    if (MEDBALLS.includes(i)) { score(w, 500); shot(w, 'medball'); mis(w, 0, 'medball'); return; }      // (gym-div: the deck's medicine balls)
    score(w, 100); shot(w, 'bumpers');
    // the tank's: the air bottles on the deck (Dive check) and the helmets (Repair, Rescue); the hall's beacons
    if (BUMPERS[i][3] === 1) {
      if (GANTRY.includes(i)) { score(w, 400); mis(w, 1, 'bottle'); }
      else { g.buoys[i - 3] = 1; g.float = (g.float || 0) % 8 + 1; score(w, 400); saver(w, 1, 1); mis(w, 1, 'helmet'); }      // (float: the gauge's lamps, one a hit)
      return;
    }
    if (BUMPERS[i][3] === 2) { const k = BEACONS.indexOf(i); if (k >= 0) g.beacons[k] = 1; score(w, 400); saver(w, 2, 1); mis(w, 2, 'beacons'); return; }
    if (BUMPERS[i][3] !== 0) return;
    g.reps++; mis(w, 0, 'rep');
    if (g.reps >= K.REPS_SET) { g.reps = 0; g.repSets++; score(w, 10000); ev(w, 'bank'); note(w, 'A set of ' + K.REPS_SET + ' reps  10,000', 'score'); }
  }
  function hitDrop(w, id) {
    const b = BANKS.findIndex((q) => q.ids.indexOf(id) >= 0), B = BANKS[b];
    w.drops[id] = 0; score(w, 500); ev(w, 'drop'); shot(w, B.key);
    if (B.key === 'warn') pickMis(w, 2, 'warn');
    if (B.key === 'valve7') { pick7(w, 4); part7(w, 4, B.ids.filter((k) => !w.drops[k]).length); }
    if (B.key === 'flags') mis(w, 2, 'flag');           // (and one of the hall's flags, Power failure's: a whole bank took too long)
    if (B.key === 'weights') mis(w, 0, 'plate'); else if (B.key === 'pennants') { pickMis(w, 0, 'pennant'); mis(w, 0, 'pennant'); }      // (the gym's)
    if (B.key === 'vault') { score(w, 2000); w.stats.vaults++; note(w, 'Vault  2,500', 'score'); pickMis(w, 0, 'vault'); mis(w, 0, 'vault'); }      // (gym-div: the vault bank)
    if (B.room === 3 && B.side != null) umbHitE(w, B.side);
    if (B.key === 'frames') saver(w, 4, K.FRAME_SAVE);      // (VP28: a ring frame down saves seconds for Staging)
    if (B.key === 'suit') mis(w, 1, 'suit', 1, id - B.ids[0]);      // (pool-div: the tank's suit bank, Suit check's first part, each target once)
    if (B.ids.every((k) => !w.drops[k])) {
      score(w, 5000); if (B.key !== 'suit') w.bankT[b] = w.t + 0.8; w.g.bankDone[b]++; ev(w, 'bank');
      if (B.key === 'valve7') { kbArm(w, 3, -1); note(w, 'Valves down: kickbacks armed', 'score'); ev(w, 'kickArm'); return; }      // (the capsule's below, for the fall)
      if (B.room === 3 || B.key === 'frames' || B.key === 'radio' || B.key === 'warn') return bankE(w, B);
      // (gym-div) the gym's banks, Space Cadet's hazard banks: the pennants arm the left kickback, the weight rack the right;
      // the whole vault bank is worth a vault more
      if (GP.div && B.room === 0) {
        if (B.key === 'vault') { score(w, 5000); note(w, 'The whole vault  10,000', 'score'); return; }
        const sd = B.key === 'pennants' ? 0 : 1;
        if (K.GYM_KICK === 'gate' && kbArm(w, 0, sd)) { note(w, (sd ? 'Weight rack' : 'Pennants') + ' down: ' + SIDE[sd] + ' kickback armed', 'score'); ev(w, 'kickArm'); }
        else note(w, (sd ? 'Weight rack' : 'Pennants') + ' down  5,000', 'score');
        return;
      }
      // the hall's flags: a mission part too
      if (B.key === 'flags') mis(w, 2, 'flags');
      // (pool-div) the suit checked: both of the tank's kickbacks armed, as Space Cadet's hazard banks arm its kickbacks
      if (B.key === 'suit') { const a = kbArm(w, 1, -1) > 0; w.stats.tkArms = (w.stats.tkArms || 0) + 1; note(w, a ? 'Suit checked: kickbacks armed' : 'Suit checked  5,000', 'big'); return; }
      const d = DRILLS.findIndex((q) => q.bank === b);
      if (d >= 0) note(w, DRILLS[d].name + ' down  5,000', 'score');      // (the gym's banks: the gate is the missions' since 2026-12-01)
      else {
        // the pool's and the hall's flags relight their own room's canister at once, if it is resting
        const s = SAUCERS[B.can], nm = { backstroke: 'Backstroke flags', flags: 'Flags' }[B.key];
        if (!canLit(w, s.i)) { w.canT[s.i] = w.t - K.CAN_DARK; note(w, nm + ' down: oxygen canister lit', 'o2'); ev(w, 'canLit'); }
        else note(w, nm + ' down  5,000', 'score');
      }
    }
  }
  // the top lanes: a lane lights as the ball rolls through it; all three score and start again.
  // In the gym the three relight its oxygen canister at once, if it is resting; in the tank, A I R relight the tank's.
  function passLane(w, i, room, key) {
    const g = w.g, P = room === 1; score(w, 1000); ev(w, 'lane'); shot(w, 'lanes');
    if (room === 3) { g.E.lanes[i] = 1; if (g.E.lanes.every(Boolean)) laneSetE(w); return; }
    if (room === 4) { g.F.lanes[i] = 1; if (g.F.lanes.every(Boolean)) laneSetF(w); return; }
    if (room === 5) { g.C.dock[i] = 1; if (g.C.dock.every(Boolean)) dockSet(w); return; }
    // the hall's S I M lanes: all three, a mission part (Docking)
    if (room === 2) { g.lanesH[i] = 1; if (g.lanesH.every(Boolean)) { g.lanesH = [0, 0, 0]; score(w, 5000); ev(w, 'bank'); note(w, 'Top lanes  5,000', 'score'); mis(w, 2, 'lanes'); } return; }
    const ln = P ? g.lanesP : g.lanes; ln[i] = 1;
    if (P && ln[0] && ln[1] && ln[2]) {
      g.lanesP = [0, 0, 0]; g.laneTP = w.t; g.laneSetsP++; score(w, 5000); ev(w, 'bank'); mis(w, 1, 'lanes');
      if (g.M[1].two) { w.stats.o2Gained += K.O2_MAX - g.o2; g.o2 = K.O2_MAX; g.lowWarned = false; w.canT[SAUCERS[1].i] = w.t - K.CAN_DARK; g.tal.air++; note(w, 'A I R: a full tank of air', 'o2'); ev(w, 'canLit'); return; }
      const s = SAUCERS[1];
      if (!canLit(w, s.i)) { w.canT[s.i] = w.t - K.CAN_DARK; note(w, 'Top lanes: oxygen canister lit', 'o2'); ev(w, 'canLit'); }
      else note(w, 'Top lanes  5,000', 'score');
      return;
    }
    if (!P && g.lanes[0] && g.lanes[1] && g.lanes[2]) {
      g.lanes = [0, 0, 0]; g.laneT = w.t; g.laneSets++; const warm = g.M[0].two && g.M[0].run >= 0 && misStep(w, 0).part === 'fit'; score(w, 5000); ev(w, 'bank');
      const s = SAUCERS[0];
      if (!canLit(w, s.i)) { w.canT[s.i] = w.t - K.CAN_DARK; note(w, 'F I T lanes: oxygen canister lit', 'o2'); ev(w, 'canLit'); }
      else note(w, 'F I T lanes  5,000', 'score');
      if (warm) mis(w, 0, 'fit');
    }
  }
  // (VP28) a ride up the capsule's left lane: the next of E V A lights; the third fills the tank and raises the thrusters
  function evaRide(w) {
    const g = w.g, C = g.C; C.eva = C.eva || [0, 0, 0]; const k = C.eva.findIndex((q) => !q);
    C.eva[k] = 1; w.rollT[41 + k] = w.t; score(w, 1000); ev(w, 'lane'); if (k < 2) return;
    C.eva = [0, 0, 0]; C.evaT = w.t; score(w, K.DOCK_PTS); ev(w, 'bank'); C.thrLv = Math.min(3, (C.thrLv || 0) + 1);
    w.stats.o2Gained += K.O2_MAX - g.o2; g.o2 = K.O2_MAX; g.lowWarned = false; ev(w, 'o2'); note(w, 'E V A: a full tank, thrusters ' + [1, 2, 3, 5][C.thrLv] + 'x', 'o2');
  }
  // (gym-div) the deck's T O P lanes: all three light the rope's jackpot (the next way up scores double), and start again
  function passLaneD(w, i) {
    const g = w.g; score(w, 1000); ev(w, 'lane'); shot(w, 'deckLane'); g.lanesD[i] = 1;
    if (g.lanesD.every(Boolean)) { g.lanesD = [0, 0, 0]; score(w, 5000); ev(w, 'bank'); const lit = !g.jack, s = saveSecs(w, 0, K.SAVE_MAX); g.jack = true; note(w, s ? 'T O P: ' + s + ' s saved for the Fitness test' : lit ? 'T O P: ramp jackpot lit' : 'T O P  5,000', 'score'); }
  }
  function hitStand(w, id) {
    const T = STANDS[id], kind = T[7];
    w.standT[id] = w.t; ev(w, 'stand');
    w.g.standHits[id] = (w.g.standHits[id] || 0) + 1;
    if (kind === 'latch7') { st7Latch(w, LATCH7.indexOf(id)); return; }      // (build 3: the capsule's badge; in the docking, CAPTURE)
    if (kind === 'dish') { if (w.t - (w.dishT || -9) < 0.4) return; w.dishT = w.t; score(w, 5000); shot(w, 'dish'); w.stats.E.dish = (w.stats.E.dish || 0) + 1; note(w, 'Radio call  5,000', 'score'); mis(w, 5, 'radio'); return; }      // (round 4: the radio dish, Comms' part and the exam's first)
    if (kind === 'mark') {
      const g = w.g, k = MARKS.indexOf(id);
      score(w, 1000); shot(w, 'marks'); g.marks[k] = 1;
      if (g.marks[0] && g.marks[1] && !g.jack) { g.jack = true; note(w, 'Neck jackpot lit', 'score'); ev(w, 'bank'); }
    }
    else if (kind === 'hose') { score(w, 1500); shot(w, 'hoses1'); pickMis(w, 1, 'hose'); mis(w, 1, 'hose', 1, HOSES1.indexOf(id)); }
    else if (kind === 'light') { if (w.t - (w.lightT || -9) < 0.4) return; w.lightT = w.t; score(w, 1500); shot(w, 'lights1'); mis(w, 1, 'light'); }      // (the pair is one target: its two faces struck in one pass are one hit)
    else if (kind === 'panel') { score(w, 1500); shot(w, 'panels1'); pickMis(w, 1, 'panel'); mis(w, 1, 'panel', 1, PANELS1.indexOf(id)); }
    else if (kind === 'vault') { score(w, 2500); shot(w, 'vault'); w.stats.vaults++; note(w, 'Vault  2,500', 'score'); pickMis(w, 0, 'vault'); mis(w, 0, 'vault'); }
    else if (kind === 'gauge') return gaugeE(w, GAUGES.indexOf(id));
    else if (kind === 'leak') return leakHit(w, LEAKS.indexOf(id));
    else if (kind === 'vent') return ventE(w, VENTS_E.indexOf(id));
    else if (kind === 'bolt') return boltHit(w, BOLTS.indexOf(id));
    else if (kind === 'star') return starHit(w, STARS.indexOf(id));
    else if (kind === 'vent4') { score(w, 2500); shot(w, 'vent4'); note(w, 'Boil-off vent  2,500', 'score'); mis(w, 4, 'vent'); return; }
    else if (kind === 'check') {
      // the rocket's grey-box drills: R_HITS hits on a drill's standup
      const g = w.g, C = RCHECKS[id - RCHECKS[0].id], k = C.room - 3; score(w, 1500); shot(w, 'check' + C.room + C.d);
      if (g.drillR[k][C.d] < 0) { g.hitsR[k][C.d]++; if (g.hitsR[k][C.d] >= K.R_HITS) completeDrillR(w, k, C.d); }
    }
    else {
      // the hall's screens, round the centrifuge: Power failure's first part is the one that is red
      const g = w.g, k = id - 2; score(w, 750); shot(w, 'screens');
      if (k >= 0 && k < 4) { g.screens[k] = 1; pickMis(w, 2, 'screen'); mis(w, 2, 'screen', 1, k); }
    }
  }

  // ---------- ball handling ----------
  function toPlunger(w) {
    w.phase = 'ready'; w.feed = 0; w.spent = false; w.rail = -1; w.rs_ = 0; w.rv = 0; w.hold = -1; w.trap = -1; w.z = 0; w.pull = 0; w.fl = 0; w.simHold = -1;
    w.x = TUBE.X[0]; w.y = TUBE.Y[0]; w.vx = 0; w.vy = 0; w.g.inPlay = false; w.room = 0;
  }
  // Where a ball held on a raised flipper rests: the physics' own resting spot, measured (a ball let go there, or dropped on
  // the flipper from above, settles within 0.03 of it). (205.6, 864.9) in every room, mirrored for the right flipper; in a
  // flipper house's room (the fuel tanks) (199.9, 866.3), since the feed's bend (2026-12-04) moved the cradle 5.7 left.
  // holdBall and the page's cradle put the ball here, so a held ball does not roll in on the first flip
  // (the pool's, 2026-12-09: its feed's end lifted by TP.cradleStop, (205.5, 864.9))
  // (the hall's flipper house, 2026-12-09: the hall's feed lifted the same, HP.cradleStop: the same rest)
  function heldAt(room, side) { const [x, ly] = (room === 1 || room === 2) && cradleStop(room) ? [205.5, 864.9] : HOUSE_ROOMS.includes(room) ? [199.9, 866.3] : [205.6, 864.9]; return [side === 'R' ? 600 - x : x, ROOMS[room].y0 + ly]; }
  // A ball held on a room's left flipper, raised, until the player's first flip (the rocket's every ball, and a game
  // begun at a later stage): its tank stays full and the world waits for it.
  function holdBall(w, room) {
    const i = room * 2, [hx, hy] = heldAt(room, 'L');
    w.phase = 'held'; w.feed = 0; w.spent = false; w.rail = -1; w.hold = -1; w.trap = -1; w.z = 0; w.room = room; w.fl = 0; w.g.inPlay = false; w.keyL = w.keyR = w.keyP = false; w.pull = 0; w.simHold = -1;
    w.x = w.px = w.ax = hx; w.y = w.py = w.ay = hy; w.vx = w.vy = 0; w.at = w.t; w.box = null;
    w.fa[i] = FL[i].up; w.fw[i] = 0; w.fn[i] = 1;
  }
  // THE BALL LET OUT OF A PART OF ITS ROOM (2026-12-26, K.FEEDS). The gym has its plunger; every room above it has a hole or an arm
  // the ball already comes out of, and the next ball waits in it, the world waiting too, until a press. Then it comes straight
  // to a flipper, about a second later: each way out below was swept over angles and speeds, and is one that reaches the middle
  // of a flipper every time and touches nothing on the way that scores or counts (v, times jit's 5%; tools/vpinball/ascent-rules-test.js).
  // It is not the part's own way out in play where that one can miss the flippers or scores. The hall's: the arm, at rest over its hole with
  // the ball in the cup, swings up from there and tosses it at `ang`, a let-go ball's own flight (cfPlan)
  const LETOUT = (() => { const part = (room, kind, v, name) => { const s = SAUCERS.find((q) => q.room === room && q.kind === kind && (!name || q.name === name)); return s ? { s: s.i, v } : null; };
    return [null, part(1, 'airlock', [-21, 77]), HP.cfPark && DRG ? { arm: true, ang: 168 * Math.PI / 180, om: 0.325 * 2 * Math.PI } : null, part(3, 'pit', [14, -260]), part(4, 'valve', [-54, -254]),
      part(5, 'dport', [49, -152]), STATION ? part(6, 'st7', [-65, 241], 'airlock hatch') : null]; })();
  function feedBall(w, room, saved) {
    const L = w.keyL, R = w.keyR, F = K.FEEDS && LETOUT[room], i = room * 2; holdBall(w, room); if (!F) return;
    // (the keys as they are: a flipper still held up is no press, and stays up)
    w.keyL = L; w.keyR = R; w.fa[i] = L ? FL[i].up : FL[i].rest; w.feed = room; w.feedT = -1; w.feedAt = w.t + (saved ? K.FEED_WAIT : 0);
    if (F.arm) { w.cfA = CF.loadAng; w.cfW = 0; const p = cupPos(w.cfA); w.x = w.px = p[0]; w.y = w.py = p[1]; return; }
    w.hold = F.s; w.holdT = 0; w.x = w.px = SAUCERS[F.s].x; w.y = w.py = SAUCERS[F.s].y; w.fl = SAUCERS[F.s].fl || 0;
  }
  // the press
  function feedGo(w) {
    if (w.feedT >= 0 || w.t < w.feedAt) return;
    const F = LETOUT[w.feed]; armBall(w); ev(w, 'holeOut'); w.feedT = 0; if (F.arm) return;
    const s = SAUCERS[F.s]; w.phase = 'play'; w.g.inPlay = true; w.feed = 0; w.hold = -1; w.relS = s.i; w.relST = w.t;
    release(w, s.x, s.y, F.v[0] * jit(w, 0.05), F.v[1] * jit(w, 0.05), 0);
  }
  // (the hall's 168 degrees at 0.325 turns a second, of 1,000 pairs tried: the middle of the left flipper, and the ball stays there if caught)
  // the hall's arm, pressed: from rest to `om` as the cup comes to `ang`, evenly
  function stepToss(w) {
    const F = LETOUT[2], way = CF.loadAng - F.ang, T = 2 * way / F.om; w.feedT += DT; const u = Math.min(1, w.feedT / T);
    w.cfA = CF.loadAng - way * u * u; w.cfW = F.om * u; const p = cupPos(w.cfA), v = cupVel(w.cfA, w.cfW * jit(w, 0.02)); w.x = p[0]; w.y = p[1];
    if (u < 1) return;
    w.phase = 'thrown'; w.throwT = 0; w.g.inPlay = true; w.feedT = -1; w.cfLow = false; w.cfZ = CF_LOW_Z0; w.vx = v[0]; w.vy = v[1]; ev(w, 'letgo');
    w.cfFly = cfPlan({ kind: 'free', x: p[0], y: p[1], vx: v[0], vy: v[1], z: CF_LOW_Z0, vz: 0, nb: 0, i: 0 });
  }
  // what a ball's start in play arms, however it was let go: its room's save, and in a kit room the kickbacks, the centre post and the skill shot
  function armBall(w) {
      // in a kit room a new ball's first flip starts its ball save and its skill shot (a saved ball gets neither again)
      if (w.g.climbSaveArm && w.room === w.g.climbSaveRoom) { w.g.climbSaveArm = false; w.g.climbSaveUntil = w.t + K.CLIMB_SAVE; }      // (THE CLIMB's SAVE: again from a saved ball's first flip)
      const g = w.g; if (KIT[w.room]) { if (g.saveArm) { g.saveArm = false; g.saveUntil = w.t + K.BALL_SAVE; if (K.KICK_NEW) kbArm(w, 3, -1); if (K.POST_NEW && !g.post) { g.post = true; g.postHit = false; } } if (g.E.skillArm) { g.E.skillArm = false; g.E.skillUntil = w.t + K.SKILL_T; } }
  }
  function setKeys(w, L, R) {
    if (w.arriveIn != null) { L = true; R = false; }      // (the pad's arrival: the left flipper stays up, the keys are not read)
    // the held ball: the first flip sets it going (the left one keeps it cradled)
    if (w.phase === 'held' && w.feed) { if ((L && !w.keyL) || (R && !w.keyR)) feedGo(w); }
    else if (w.phase === 'held' && (L || R)) {
      w.phase = 'play'; w.g.inPlay = true; w.ax = w.x; w.ay = w.y; w.at = w.t; ev(w, 'launch'); armBall(w);
    }
    // THE CENTRIFUGE LET GO (2026-12-10, K.CF_PRESS): while the arm carries the ball, either button's press lets it go (letGo).
    // It is no flip: no flipper moves (none has the ball by it), no lane turns, and its sound is the release's
    if (w.phase === 'spin' || (w.phase === 'thrown' && !w.feed)) {      // (w.feed: the next ball's toss, the flippers answering as ever)
      if (w.phase === 'spin' && w.spinT >= K.CF_PRESS && ((L && !w.keyL) || (R && !w.keyR))) letGo(w);
      w.keyL = !!L; w.keyR = !!R; return;
    }
    // a flip in the gym moves the lit top lanes, left or right (climb's lane change); in the gym it works
    // while the ball waits at the plunger and while it rides up the tube too, so a launch can be steered
    // into an unlit lane (the tube lets the ball out over the lanes)
    // (the engines' I G N lanes move the same way, in play)
    // (and the hall's S I M lanes; while a mission menu is open, the buttons choose the mission instead)
    const Mn = w.g.M[w.room], menu = !!(Mn && Mn.menu && w.phase === 'play');
    const lc = !menu && ((w.room <= 1 && (w.phase === 'ready' || (w.phase === 'play' && (w.g.inPlay || w.rail === TUBE.id)))) || (w.room >= 2 && w.phase === 'play')),
      ln = w.room === 5 ? w.g.C.dock : w.room === 4 ? w.g.F.lanes : w.room === 3 ? w.g.E.lanes : w.room === 2 ? w.g.lanesH : w.room === 1 ? w.g.lanesP : w.g.lanes;
    // (build 3: in the station a flip moves the lit lamps of S U N and J E T, as the engines' I G N; never the gym's lanes)
    const LN = w.room === 6 && w.g.S7 ? [w.g.S7.sun, w.g.S7.jet] : w.room === 6 || (w.room === 5 && CAPB) ? [] : w.room === 0 ? [ln, w.g.lanesD] : [ln];      // (VP28: the gym's T O P move as F I T do)
    if (L && !w.keyL) { w.stats.flips++; ev(w, 'flip'); if (lc) for (const a of LN) a.push(a.shift()); if (menu) moveMenu(w, w.room, -1); }
    if (R && !w.keyR) { w.stats.flips++; ev(w, 'flip'); if (lc) for (const a of LN) a.unshift(a.pop()); if (menu) moveMenu(w, w.room, 1); }
    if ((!L && w.keyL) || (!R && w.keyR)) ev(w, 'unflip');
    w.keyL = !!L; w.keyR = !!R;
  }
  function setPlunger(w, on) {
    if (w.phase === 'held' && w.feed) { if (on && !w.keyP) feedGo(w); w.keyP = !!on; return; }      // (a hand on the plunger's key lets it out too)
    if (w.phase !== 'ready') { w.keyP = false; return; }
    if (w.keyP && !on && w.pull > 0.02) {
      w.phase = 'play'; w.rail = TUBE.id; w.rs_ = 0; w.rv = K.PLUNGE_V * w.pull; w.railT = 0;
      w.stats.launches++; w.lastPull = w.pull; ev(w, 'plunge'); w.pull = 0;
      if (K.GYM_SAVE && w.g.gymSaved < K.GYM_SAVES) w.g.gymSaveUntil = w.t + K.GYM_SAVE;      // (THE GYM's SAVE: from the launch, while this ball still has it)
    }
    w.keyP = !!on;
  }
  function launch(w, pull) {
    if (w.phase !== 'ready') return false;
    w.keyP = true; w.pull = pull == null ? 1 : pull; setPlunger(w, false); return true;
  }

  function stepFlippers(w) {
    for (let i = 0; i < NF; i++) {
      const f = FL[i];
      let d = Math.hypot(w.x - f.px, w.y - f.py), same = w.room === f.room && w.phase === 'play';
      // (VP27, 12-22: in the assault every ball in play makes the flippers near it live, not only the world's own: with that one up
      // on the HQ's deck the floor's flippers were dead under the crew's balls. K.MB_LIVE false: as it was)
      if (w.mb && K.MB_LIVE && w.phase === 'play') for (const b of w.mb) if (b.room === f.room && !b.dead) { const e = Math.hypot(b.x - f.px, b.y - f.py); if (!same || e < d) { d = e; same = true; } }
      if (w.fn[i]) { if (d > K.NEAR_OUT || !same) w.fn[i] = 0; } else if (d < K.NEAR_IN && same) w.fn[i] = 1;
      const held = (f.side === 'L' ? w.keyL : w.keyR) && (K.FLIP_ALL || w.fn[i]);
      const target = held ? f.up : f.rest;
      const da = target - w.fa[i];
      if (Math.abs(da) < 1e-9) { w.fw[i] = 0; continue; }
      const dir = da > 0 ? 1 : -1;
      let sp = Math.abs(w.fw[i]) * (Math.sign(w.fw[i]) === dir ? 1 : 0);
      sp = held ? Math.min(f.wet ? K.W_UP_WET : K.W_UP, sp + K.ACC_UP * DT) : K.W_DOWN;
      let s = dir * sp * DT;
      if (Math.abs(s) >= Math.abs(da)) { s = da; w.fa[i] += s; w.fw[i] = 0; continue; }
      w.fa[i] += s; w.fw[i] = s / DT;
    }
  }

  // THE TANK's REBOUNDS (the owner, 2026-12-24: "too many of the shots ricochet right back between the flippers and the player is
  // unable to do anything about it"). Its parts stand low over the flippers and send the ball straight back; the parts' angles and
  // softness, tried, changed nothing. A ball that has just struck something and would fall into the gap between the flippers (half
  // from its middle x at height y; struck above top) is turned toward a point on the nearer flipper (to from the middle), by at
  // most K.GAP_TURN of its speed, about 7 degrees. By floor: the pool's flippers, the deck's
  const GAPS1 = [{ x: 300, y: 905, top: 720, half: 58, to: 78 }, { x: 226, y: 262, top: 215, half: 42, to: 52 }];
  function offGap(w, vx0, vy0) {
    const G = GAPS1[w.fl], ly = w.y - ROOMS[1].y0; if (!K.GAP_TURN || !G || ly > G.top || Math.hypot(w.vx - vx0, w.vy - vy0) < 70) return;
    const T = (-w.vy + Math.sqrt(w.vy * w.vy + 2 * K.G * (G.y - ly))) / K.G, at = w.x + w.vx * T - G.x;
    if (Math.abs(at) > G.half) return;
    const sd = Math.abs(at) > 6 ? Math.sign(at) : Math.sign(w.vx) || 1, most = Math.hypot(w.vx, w.vy) * K.GAP_TURN;
    w.vx += Math.max(-most, Math.min(most, (G.x + sd * G.to - w.x) / T - w.vx));
  }
  function collide(w) {
    let touched = false, padded = false, hit = 0, hitK = '', feed = -1; const vx0 = w.vx, vy0 = w.vy;
    const R = K.R;
    w.onFlip = false;
    stampN++;
    const gx0 = Math.max(0, Math.floor((w.x - R) / CELL)), gx1 = Math.min(GX - 1, Math.floor((w.x + R) / CELL));
    const gy0 = Math.max(0, Math.floor((w.y - R - GY0) / CELL)), gy1 = Math.min(GY - 1, Math.floor((w.y + R - GY0) / CELL));
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
      const cell = GRID[gy * GX + gx];
      for (let k = 0; k < cell.length; k++) {
        let i = cell[k];
        if (STAMP[i] === stampN) continue;
        STAMP[i] = stampN;
        // (a house's feed: once a step, at its wall nearest the ball: THE FEED IS ONE CURVE)
        if (FEEDG[i] >= 0 && K.FEED_CURVE) { if (FEEDG[i] === feed) continue; feed = FEEDG[i]; const [a, n] = FEEDS[feed]; let best = Infinity; for (let j = a; j < a + n; j++) { let u = ((w.x - SAX[j]) * SDX[j] + (w.y - SAY[j]) * SDY[j]) / SL2[j]; u = u < 0 ? 0 : u > 1 ? 1 : u; const ex = w.x - (SAX[j] + u * SDX[j]), ey = w.y - (SAY[j] + u * SDY[j]), e2 = ex * ex + ey * ey; if (e2 < best) { best = e2; i = j; } } }
        if (SFL[i] >= 0 && SFL[i] !== w.fl) continue;         // (a wall on the other floor)
        let kind = SKIND[i];
        let t = ((w.x - SAX[i]) * SDX[i] + (w.y - SAY[i]) * SDY[i]) / SL2[i];
        t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = w.x - (SAX[i] + t * SDX[i]), ey = w.y - (SAY[i] + t * SDY[i]);
        const lim = R + SRAD[i], d2 = ex * ex + ey * ey;
        if (d2 >= lim * lim) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
        // the gym's gate: steel while it stands, nothing once it has dropped
        let steel = false;
        // (it stops a ball going UP into the mouth; a ball falling down the mouth from above passes, as before the gate)
        if (kind === DOOR && SID[i] === 0) { if (gateOpen(w) || (w.x - DOOR_SEG.m[0]) * DOOR_R.t0[0] + (w.y - DOOR_SEG.m[1]) * DOOR_R.t0[1] > 0) continue; kind = W_; steel = true; }
        // the hall's gate: as the gym's, across the loading ramp's mouth
        else if (kind === DOOR && SID[i] === 2) { if (hallOpen(w) || (w.x - GATE_H.m[0]) * LOAD.t0[0] + (w.y - GATE_H.m[1]) * LOAD.t0[1] > 0) continue; kind = W_; steel = true; }
        // the rocket's: as the gym's, across each way up's mouth
        else if (kind === DOOR && SID[i] >= 3) { const k = SID[i] - 3, G = GATES_R[k], r = RAMPS_R[k]; if (rocketOpen(w, k) || (w.x - G.m[0]) * r.t0[0] + (w.y - G.m[1]) * r.t0[1] > 0) continue; kind = W_; steel = true; }
        // the tank's hatch: steel to a ball from below while it is shut; a ball above it passes down
        else if (kind === DOOR) { if (hatchOpen(w) || w.y < hatchLineY(w.x)) continue; kind = W_; steel = true; }
        // a target that is down leaves no way through: both banks stand against a wall, too close for a ball behind them
        if (kind === DROP && !w.drops[SID[i]]) { if (FREE_DROP[SID[i]]) continue; kind = W_; }
        if (kind === ONEWAY) { if (w.vy >= 0 || ey < 0) continue; kind = W_; }
        if (kind === W_ && SID[i] === SKIRT && !K.SOLID_RAMPS) continue;      // (tools: the ramps as they were)
        if (SID[i] === CHUTE_ID && K.NO_CHUTE_WALLS) continue;      // (tools: a null, the floor chutes' walls taken away)
        if (kind === GATE) {
          // the way it swings: the ball passes and the flap lifts; the other way it is a wall
          const G = GATES[SID[i]];
          if (w.vx * G.n[0] + w.vy * G.n[1] > 0) { if (w.t - w.gateT[SID[i]] > 0.3) ev(w, 'gate'); w.gateT[SID[i]] = w.t; continue; }
          // (a solid ramp's end flap: the ball its ramp has just let out passes whichever way it was thrown)
          if (G.rail != null && (!K.SOLID_RAMPS || (w.fromRail === G.rail && w.t - w.relT < 0.15))) continue;
          // (a gate that is open both ways while its `open` says so: the engines' kickbacks' flaps, pad-div)
          if (G.open && G.open(w)) { if (w.t - w.gateT[SID[i]] > 0.3) ev(w, 'gate'); w.gateT[SID[i]] = w.t; continue; }
          kind = W_;
        }
        w.x += nx * (lim - d); w.y += ny * (lim - d);
        if (SID[i] === PAD) padded = true;
        const vn = w.vx * nx + w.vy * ny;
        if (vn < 0) {
          const el = steel ? K.E_WALL : kind === W_ ? (SRAD[i] > 0 ? K.E_RUBBER : K.E_WALL) : kind === STAND ? (SID[i] === VAULT_ID ? K.E_VAULT : 0.3) : kind === DROP ? 0.25 : K.E_RUBBER;
          const e = -vn > K.REST ? el : 0;
          w.vx -= (1 + e) * vn * nx; w.vy -= (1 + e) * vn * ny;
          if (-vn > hit) { hit = -vn; hitK = steel ? 'steel' : kind === SLING ? 'sling' : kind === STAND || kind === DROP ? 'target' : SRAD[i] > 0 ? 'rubber' : 'wall'; }
          if (steel && -vn > 150 && w.t - w.doorT > 0.3) { w.doorT = w.t; if (w.room >= 3) { w.stats.rocketHits++; ev(w, 'door'); shot(w, 'rocketHit'); } else if (w.room === 1) { w.stats.hatchHits++; ev(w, 'door'); shot(w, 'hatchHit'); } else if (w.room === 2) { w.stats.hallHits = (w.stats.hallHits || 0) + 1; ev(w, 'door'); shot(w, 'hallHit'); } else { w.stats.doorHits++; ev(w, 'door'); shot(w, 'gateHit'); } }
          if (kind === SLING && -vn > K.SLING_MIN && t > Math.max(0, SLINGS[SID[i]].kt[0]) && t < Math.min(1, SLINGS[SID[i]].kt[1])) {
            // only the face fires, as on a real machine: a ball on a corner post just bounces
            // the kicker's arm adds its push along the face's normal to whatever the rubber gave back (K.SLING_ADD)
            const n = SLINGS[SID[i]].n, kk = K.SLING_ADD * jit(w, K.SLING_SPREAD);
            w.vx += kk * n[0]; w.vy += kk * n[1];
            w.slingT[SID[i]] = w.t; score(w, 10); ev(w, 'sling');
          } else if (kind === STAND && -vn > 90 && w.t - w.standT[SID[i]] > 0.25) { const T = STANDS[SID[i]]; if (nx * T[5] + ny * T[6] > (T[7] === 'hose' || T[7] === 'light' || T[7] === 'panel' ? 0.6 : 0.2) || (T[5] === 0 && T[6] === 0)) hitStand(w, SID[i]); }      // (the tank's are struck on their faces; a ball coming down off the deck glances an end and counts nothing)
          else if (kind === DROP && -vn > 60) { const T = DROPS[SID[i]]; if (nx * T[5] + ny * T[6] > 0.2) hitDrop(w, SID[i]); }
        }
        touched = true;
      }
    }
    // THE WALLS AGAIN, IN THE CAPSULE (pass 7, 2026-12-06). Each wall above is checked once a step, in a fixed order, and the
    // ball pushed out of each in turn. Where two walls meet in a V narrower than a right angle a push out of one can shove the
    // ball into the other after that one was checked: at the first D O C K fin, a ball driven up into the V between the
    // channel's inner wall (CP.top.up) and the fin was pushed out of the fin, 3.4 to the left, and left 1.8 inside the wall,
    // a fast ball drawn 1.5 into it for a frame (6 frames in 8 aimer games, 5 in 8 masher; tools vtrace7.js). So in the
    // capsule, once the ball has touched a wall, the plain walls are checked again (K.WALLS_AGAIN times at most, until none holds it),
    // with the same push and bounce: the ball ends where it touches both. Robots, 8 + 8 games: 7 steps more than 1 inside
    // a wall there (aimer 6, masher 1) -> 0 (tools ov7.js). Only a ball left K.WALLS_DEEP or more inside a wall: a ball rolling
    // along two walls (the flipper houses, the inlanes, the lanes) is left a millionth inside one in about a quarter of all
    // steps, and pushing that out at once instead of next step changed the contact everywhere, not only at the V. In 20 robot
    // games the overlaps were either under a millionth or over 0.05, nothing between (tools wahist7.js): now the second look
    // pushes 3-5 times a game (robots: aimer 3.5, masher 4.7), 84-90% of them at the V, the rest at the left
    // wall's corner (60,580) and now and then on the upper deck (540,300). Room 5
    // only: rooms 0-4 run step for step as before
    if (w.room === 5 && touched) for (let it = 0; it < K.WALLS_AGAIN; it++) {
      stampN++; let moved = false;
      const hx0 = Math.max(0, Math.floor((w.x - R) / CELL)), hx1 = Math.min(GX - 1, Math.floor((w.x + R) / CELL));
      const hy0 = Math.max(0, Math.floor((w.y - R - GY0) / CELL)), hy1 = Math.min(GY - 1, Math.floor((w.y + R - GY0) / CELL));
      for (let gy = hy0; gy <= hy1; gy++) for (let gx = hx0; gx <= hx1; gx++) {
        const cell = GRID[gy * GX + gx];
        for (let k = 0; k < cell.length; k++) {
          const i = cell[k];
          if (STAMP[i] === stampN) continue;
          STAMP[i] = stampN;
          if (SKIND[i] !== W_ || (SFL[i] >= 0 && SFL[i] !== w.fl) || (SID[i] === SKIRT && !K.SOLID_RAMPS) || (SID[i] === CHUTE_ID && K.NO_CHUTE_WALLS)) continue;
          let t = ((w.x - SAX[i]) * SDX[i] + (w.y - SAY[i]) * SDY[i]) / SL2[i];
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const ex = w.x - (SAX[i] + t * SDX[i]), ey = w.y - (SAY[i] + t * SDY[i]), lim = R + SRAD[i], d2 = ex * ex + ey * ey;
          if (d2 >= lim * lim) continue;
          const d = Math.sqrt(d2) || 1e-6; if (lim - d < K.WALLS_DEEP) continue;
          const nx = ex / d, ny = ey / d;
          w.x += nx * (lim - d); w.y += ny * (lim - d); moved = true;
          const vn = w.vx * nx + w.vy * ny;
          if (vn < 0) { const e = -vn > K.REST ? (SRAD[i] > 0 ? K.E_RUBBER : K.E_WALL) : 0; w.vx -= (1 + e) * vn * nx; w.vy -= (1 + e) * vn * ny; }
        }
      }
      if (!moved) break;
    }
    for (let i = 0; i < NF; i++) {
      const f = FL[i];
      if (f.room !== w.room || w.fl !== f.fl) continue;         // (the flippers stand on the playfield; the station's deck pair on its deck)
      const dxp = w.x - f.px, dyp = w.y - f.py;
      if (dxp * dxp + dyp * dyp > (f.len + f.r1 + R + 6) ** 2) continue;
      const ca = Math.cos(w.fa[i]), sa = Math.sin(w.fa[i]);
      let t = (dxp * ca + dyp * sa) / f.len;
      t = t < 0 ? 0 : t > 1 ? 1 : t;
      const qx = f.px + ca * f.len * t, qy = f.py + sa * f.len * t;
      const rad = f.r1 + (f.r2 - f.r1) * t, lim = R + rad;
      const ex = w.x - qx, ey = w.y - qy, d2 = ex * ex + ey * ey;
      if (d2 >= lim * lim) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
      w.x += nx * (lim - d); w.y += ny * (lim - d);
      const cx = qx + nx * rad - f.px, cy = qy + ny * rad - f.py;
      const om = w.fw[i], svx = -om * cy, svy = om * cx;
      let rvx = w.vx - svx, rvy = w.vy - svy;
      const vn = rvx * nx + rvy * ny;
      if (vn < 0) {
        const e = -vn > K.REST ? K.E_FLIP : 0;
        rvx -= (1 + e) * vn * nx; rvy -= (1 + e) * vn * ny;
        w.vx = svx + rvx; w.vy = svy + rvy;
        if (-vn > hit) { hit = -vn; hitK = 'flipper'; }
      }
      touched = true; w.onFlip = true; if (w.fw[i] && (f.side === 'L' ? w.keyL : w.keyR)) w.spent = false;      // (a flip: the next target may choose)
    }
    // THE FUNNEL AFTER THE FLIPPER (2026-12-05). Under each flipper's tip its funnel is 23 from the tip's rubber, less than a
    // ball: a ball between them as the flipper comes down was pushed out of the flipper (resolved after the walls) and into the
    // funnel, up to 2.5 deep (5.7 in an earlier count), so the 3D drew it inside the flipper house's body. Where that happens
    // the two are resolved again in turn, position only, until the funnel lets it be (at most 32 turns; the gap is narrow, so
    // each turn moves it a little): the ball is squeezed along the gap and out of it, as a ball pinched by a closing flipper
    // is. Measured over six games of the masher: into a funnel 18 steps, 2.53 deep -> 0; into a flipper the same as before (one
    // place, 0.12). A ball the flipper does not touch is never moved here
    if (w.onFlip && w.fl === 0) for (let it = 0; it < 32; it++) {
      let moved = false;
      for (const i of FUNNEL_SEG) {
        let t = ((w.x - SAX[i]) * SDX[i] + (w.y - SAY[i]) * SDY[i]) / SL2[i]; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = w.x - (SAX[i] + t * SDX[i]), ey = w.y - (SAY[i] + t * SDY[i]), d2 = ex * ex + ey * ey;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d; w.x += nx * (R - d); w.y += ny * (R - d); moved = true;
        const vn = w.vx * nx + w.vy * ny; if (vn < 0) { w.vx -= (1 + (-vn > K.REST ? K.E_WALL : 0)) * vn * nx; w.vy -= (1 + (-vn > K.REST ? K.E_WALL : 0)) * vn * ny; }
      }
      if (!moved || it === 31) break;
      for (let i = 0; i < NF; i++) { const f = FL[i]; if (f.room !== w.room) continue;
        const dxp = w.x - f.px, dyp = w.y - f.py, ca = Math.cos(w.fa[i]), sa = Math.sin(w.fa[i]); let t = (dxp * ca + dyp * sa) / f.len; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const qx = f.px + ca * f.len * t, qy = f.py + sa * f.len * t, lim = R + f.r1 + (f.r2 - f.r1) * t, ex = w.x - qx, ey = w.y - qy, d2 = ex * ex + ey * ey;
        if (d2 >= lim * lim) continue; const d = Math.sqrt(d2) || 1e-6; w.x += ex / d * (lim - d); w.y += ey / d * (lim - d); }
    }
    for (let i = 0; i < CIRC.length; i++) {
      const c = CIRC[i]; let kind = c[3];
      if (c[5] != null && c[5] >= 0 && c[5] !== w.fl) continue;
      if (kind === POSTUP) { if (!w.g.post || w.room !== c[4]) continue; kind = POST; }
      const ex = w.x - c[0], ey = w.y - c[1], lim = R + c[2];
      if (ex > lim || ex < -lim || ey > lim || ey < -lim) continue;
      const d2 = ex * ex + ey * ey;
      if (d2 >= lim * lim) continue;
      const d = Math.sqrt(d2) || 1e-6, nx = ex / d, ny = ey / d;
      w.x = c[0] + nx * lim; w.y = c[1] + ny * lim;
      const vn = w.vx * nx + w.vy * ny;
      if (kind === BUMPER) {
        const kick = K.BUMP_KICK * jit(w, 0.08) * (BUOYS.includes(c[4]) ? K.BUOY_KICK : GANTRY.includes(c[4]) ? K.BOTTLE_KICK : BEACONS.includes(c[4]) ? K.BEACON_KICK : MEDBALLS.includes(c[4]) ? [].concat(K.MEDBALL_KICK)[MEDBALLS.indexOf(c[4]) % [].concat(K.MEDBALL_KICK).length] : VALVES.includes(c[4]) ? K.VALVE_KICK : 1);
        const out = Math.max(kick, -vn * K.E_WALL);
        // (pad-div: a valve on the skirt throws the ball off true by up to VALVE_TWIST either way, as a real pop bumper does: a
        // ball dropped dead centre on one from a lane above bounced straight back up the lane, again and again, for minutes)
        // (pass 3.1: the gym's medicine balls too, by MEDBALL_TWIST: a ball back down the T lane fell on the first one's crown and was
        // thrown straight back up the lane, or into the V it makes with the deck's left wall, for 12 s and more)
        const tw = VALVES.includes(c[4]) ? K.VALVE_TWIST : MEDBALLS.includes(c[4]) ? [].concat(K.MEDBALL_TWIST)[MEDBALLS.indexOf(c[4]) % [].concat(K.MEDBALL_TWIST).length] : 0;
        if (tw) { const a = (rng(w) * 2 - 1) * tw, ca = Math.cos(a), sa = Math.sin(a), tx = nx * ca - ny * sa, ty = nx * sa + ny * ca;
          w.vx += -vn * nx + out * tx; w.vy += -vn * ny + out * ty; }
        else { w.vx += (out - vn) * nx; w.vy += (out - vn) * ny; }
        hitBumper(w, c[4]);
      } else if (kind === SLINGPOST) {
        // (a soft sling's corner post: rubber, and it only bounces, as the face's own ends do. Only the face's straight fires,
        // as on a real machine, where the switch sits behind the straight stretch of rubber: SOFT SLINGS. Tried 2026-12-08 with
        // the posts kicking too, near the face's line: the gym and the pool threw a ball back and forth 3 and 4 times, where
        // the sharp slings did once, and the rules test's ping-pong checks failed)
        if (vn < 0) { const e = -vn > K.REST ? K.E_RUBBER : 0; w.vx -= (1 + e) * vn * nx; w.vy -= (1 + e) * vn * ny; if (-vn > hit) { hit = -vn; hitK = 'sling'; } }
      } else if (vn < 0) {
        // (a gauge's drum gives as a target does, not as a rubber post; struck on its lower face it lights)
        const pg = kind === GAUGEC && STANDS[c[4]][7] === 'gauge';      // (the engines' gauges: bumpers, 12-24: they kick, and a hit from any side counts)
        const e = pg ? Math.max(K.BUMP_KICK * K.GAUGE_KICK * jit(w, 0.08), -vn * K.E_WALL) / -vn : -vn > K.REST ? (kind === GAUGEC ? 0.3 : K.E_RUBBER) : 0;
        w.vx -= (1 + e) * vn * nx; w.vy -= (1 + e) * vn * ny;
        if (-vn > hit) { hit = -vn; hitK = kind === GAUGEC ? 'target' : 'post'; }
        if (pg && w.t - w.standT[c[4]] > 0.25) { hitStand(w, c[4]); ev(w, 'bump'); }
        else if (kind === GAUGEC && !pg && -vn > 90 && (ny > 0.2 || STANDS[c[4]][7] === 'star') && w.t - w.standT[c[4]] > 0.25) hitStand(w, c[4]);
        if (c[3] === POSTUP) w.g.postHit = true;
        if (c[3] === TURBINE && -vn > 120 && w.t - w.bumpT[c[4]] > 0.15) hitBumper(w, c[4]);
      }
      touched = true;
    }
    if (w.room === 1 && touched) offGap(w, vx0, vy0);
    if (touched) { const k = 1 - (padded ? (w.room === 0 ? K.PAD_GYM : w.room === 2 ? K.PAD_HALL : K.PAD_ROLL) : K.ROLL) * DT; w.vx *= k; w.vy *= k; }
    if (hit > 260) { ev(w, 'hit'); if (hit > (w.hitV || 0)) { w.hitV = hit; w.hitK = hitK; } }   // for the sound: the page reads and clears them
    return touched;
  }

  // ---------- zones: water, bubble vents, the treadmill ----------
  const ventOn = (w, i) => { if (K.VENT_FORCE != null) return K.VENT_FORCE; const V = VENTS[i], per = K.VENT_ON + K.VENT_OFF; return ((w.t + V.phase) % per) < K.VENT_ON; };
  function zones(w, touched) {
    let gk = 1, vent = -1;
    for (let i = 0; i < VENTS.length; i++) { const V = VENTS[i]; if (w.fl === 0 && w.x > V.x0 && w.x < V.x1 && w.y > V.y0 && w.y < V.y1 && ventOn(w, i)) vent = i; }
    w.inVent = vent;
    if (w.y > WATER.y0 - K.R && w.x > WATER.x0 && w.x < WATER.x1 && w.y < WATER.y1 && w.fl === 0 && (!WATER.poly || inPoly(w.x, w.y, WATER.poly))) {
      const frac = Math.max(0, Math.min(1, (w.y - WATER.y0 + K.R) / (2 * K.R)));
      gk = 1 - frac * (1 - K.WATER_G);
      if (vent < 0) {
        const rs = Math.hypot(w.vx, w.vy), k = Math.min(1, (K.WATER_K + K.WATER_Q * rs) * frac * DT);
        w.vx -= w.vx * k; w.vy -= w.vy * k;
      }
      if (!w.wet && frac > 0.5) { w.wet = true; ev(w, 'splash'); }
    } else if (w.wet && w.y < WATER.y0 - K.R) { w.wet = false; ev(w, 'surface'); }
    // a bubble current takes hold of the ball and carries it up
    if (vent >= 0) { const V = VENTS[vent], k = Math.min(1, (V.k || K.VENT_K) * DT); w.vx += ((V.cx - w.x) * 4 - w.vx) * k; w.vy += (-K.VENT_V - w.vy) * k; if (w.ventWas !== vent) { ev(w, 'bubbles'); shot(w, 'vent' + vent); } }
    // a ride: the bubbles have carried the ball out of the top of a column. Once a burst for each column, so a ball
    // the shut hatch throws back into the same burst, to rise again, rides once.
    else if (w.ventWas >= 0 && w.vy < -400 && w.y < VENTS[w.ventWas].y0 + 4) {
      const i = w.ventWas, V = VENTS[i], burst = Math.floor((w.t + V.phase) / (K.VENT_ON + K.VENT_OFF));
      if (w.rideB[i] !== burst) { w.rideB[i] = burst; ride(w, i); }
    }
    w.ventWas = vent;
    if (touched) for (const B of BELTS) {
      if (w.x > B.x0 && w.x < B.x1 && w.y > B.y - K.R - 3 && w.y < B.y) { w.vx += (B.v - w.vx) * Math.min(1, K.BELT_K * DT); w.onBelt = true; }
    }
    return gk;
  }

  // ---------- rails ----------
  function railPos(r, s) {
    if (s <= 0) return [r.X[0], r.Y[0], r.Z[0], 0];
    if (s >= r.L) return [r.X[r.n - 1], r.Y[r.n - 1], r.Z[r.n - 1], r.n - 2];
    let lo = 0, hi = r.n - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (r.S[m] <= s) lo = m; else hi = m; }
    const u = (s - r.S[lo]) / (r.S[hi] - r.S[lo] || 1);
    return [r.X[lo] + (r.X[hi] - r.X[lo]) * u, r.Y[lo] + (r.Y[hi] - r.Y[lo]) * u, r.Z[lo] + (r.Z[hi] - r.Z[lo]) * u, lo];
  }
  // the arc length on rail r nearest to the point (x, y) (the plan's distance)
  function railNear(r, x, y) { let b = 0, bd = 1e18; for (let i = 0; i < r.n; i++) { const d = (r.X[i] - x) ** 2 + (r.Y[i] - y) ** 2; if (d < bd) { bd = d; b = i; } } return r.S[b]; }
  // (2026-12-27) how far off the track's middle the ball rolls, eased away from where it crossed the mouth (TRACK_EASE)
  function trackLat(w) { const u = Math.max(0, Math.min(1, w.rs_ / K.TRACK_EASE)); return w.rlat * (1 - u * u * (3 - 2 * u)); }
  function enterRail(w, r, v) { w.rail = r.id; w.rs_ = 0.5; w.rv = v; w.railT = 0; w.rlat = 0; w.rlm = 0; w.loxBack = false; ev(w, 'rail'); }
  // (fl: the floor it lands on; a rail lets the ball out on its end's floor (fl1) or, rolled back, its mouth's (fl0))
  function release(w, x, y, vx, vy, fl) {
    w.fromRail = w.rail; w.relT = w.t; w.rail = -1; w.trap = -1; w.x = x; w.y = y; w.vx = vx; w.vy = vy; w.px = x; w.py = y; w.z = 0; w.fl = fl || 0; w.wet = false; w.stackJoin = false;
    w.ax = x; w.ay = y; w.at = w.t;
  }
  function stepRail(w) {
    const r = RAILS[w.rail];
    w.railT += DT;
    const i = railPos(r, w.rs_)[3];
    const slope = (r.Y[i + 1] - r.Y[i]) / (r.S[i + 1] - r.S[i] || 1);       // + when the path goes DOWN the screen
    const wk = weight(w) * (r.tube != null ? K.WATER_G : 1);     // (in a tube of water the ball weighs less)
    let a = K.G * wk * slope;
    // rolling loss: going up it slows the ball; rolling back it never holds the ball on a shallow
    // stretch (it may cost at most half the pull back), so a ball on a ramp always comes home
    const fric = r === RAMP_G ? (w.rs_ < r.loopS[0] ? K.RAMP_FRIC_G : K.RAIL_FRIC) : r === RAMP_F ? K.FUEL_FRIC : r === LADDER ? K.LADDER_FRIC : K.RAIL_FRIC;
    if (w.rv > 0) a -= fric; else if (w.rv < 0) a += Math.min(fric, 0.5 * Math.abs(K.G * wk * slope));
    const v0 = w.rv;
    w.rv += a * DT;
    if (r.tube != null) w.rv -= w.rv * Math.min(1, (K.WATER_K + K.WATER_Q * Math.abs(w.rv)) * DT);
    // a bubble line: the pool's way up is a pipe the bubbles push the ball along
    const lift = r === RAMP_E && w.loxBack ? 0 : r === RAMP_F ? (w.g.E.fuelPumped ? K.FUEL_LIFT : 0) : r.tube != null ? (ventOn(w, r.tube) ? K.TUBE_LIFT : 0) : r === RAMP_G ? (w.rs_ > r.loopS[1] ? K.CLIMB_LIFT : 0) : r.liftAt ? r.liftAt(w.rs_, w) : r.lift;
    if (lift && w.rv < lift) w.rv += (lift - w.rv) * Math.min(1, 6 * DT);
    if (r.flat && lift) w.rv = lift;                                       // (a chain lift runs at its own speed, up or level)
    if (v0 > 0 && w.rv < 0 && slope >= 0) w.rv = 0;
    if (v0 < 0 && w.rv > 0 && slope <= 0) w.rv = 0;
    if (w.rv === 0 && slope > -0.02 && !lift) w.rv = -30;      // stopped where the path is level: it rolls back, it never parks
    if (r.tube != null && !lift && Math.abs(w.rv) < 30) w.rv = -30;   // (still water in a tube: the ball sinks back out)
    // the simulator's capsule: it holds the ball at holdS while the menu is open, then launches it on up the ramp
    if (r === SIMR && w.simHold >= 0) {
      w.simHold += DT; w.rv = 0; w.rs_ = r.holdS; w.railT = 0;
      const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
      if (w.simHold >= (w.g.M[2].menu ? K.MENU_HOLD : K.SCOOP_HOLD)) { w.simHold = -1; w.simDone = true; closeMenu(w, 2); w.rv = K.SIM_LAUNCH * jit(w, 0.05); ev(w, 'holeOut'); }
      return;
    }
    if (r === SIMR && !w.simDone && w.rs_ + w.rv * DT >= r.holdS) { toCapsule(w); return; }
    // THE TANK's HOIST (pool-div, 2026-12-08): short now, so its top holds the ball until the mission menu has been open
    // MENU_HOLD (it climbed for about two seconds before), then lets it out
    if (r === HOIST && w.hoistHold >= 0) {
      w.hoistHold += DT; w.rv = 0; w.rs_ = r.holdS; w.railT = 0; const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
      if (!w.g.M[1].menu || w.t - w.hoistIn >= K.MENU_HOLD) { w.hoistHold = -1; w.hoistDone = true; w.rs_ = r.L; return railEnd(w, r); }
      return;
    }
    if (r === HOIST && !w.hoistDone && w.rs_ + w.rv * DT >= r.holdS) {
      w.rs_ = r.holdS; const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
      if (w.g.M[1].menu && w.t - w.hoistIn < K.MENU_HOLD) { w.hoistHold = 0; w.railT = 0; return; }
      w.hoistDone = true;
    }
    // THE FUEL TANKS' PUMP (2026-12-02): its drum holds the ball (a mission part, and the menu while nothing runs), then the
    // chain takes it on up the helix
    if (r === PUMP && w.pumpHold >= 0) {
      w.pumpHold += DT; w.rv = 0; w.rs_ = r.holdS; w.railT = 0; const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
      if (w.pumpHold >= (w.g.M[4].menu ? K.MENU_HOLD : K.SCOOP_HOLD * 0.5)) { w.pumpHold = -1; w.pumpDone = true; closeMenu(w, 4); ev(w, 'holeOut'); }
      return;
    }
    if (r === PUMP && !w.pumpDone && w.rs_ + w.rv * DT >= r.holdS) {
      w.rs_ = r.holdS; w.pumpHold = 0; w.railT = 0; ev(w, 'hole'); w.stats.pumps++; score(w, 2500); shot(w, 'pump'); mis(w, 4, 'pump');
      if (w.g.M[4].two) acceptMis(w, 4); else if (!openMenu(w, 4)) note(w, 'LOX pump  2,500', 'score');
      return;
    }
    // THE CAPSULE's ORBIT (2026-12-05): its kicker at the shelf's end, under the exit. The Orbit exam's last step (or any ride,
    // ORBIT_WIN 'way') wins there and the ball stays under the glass; any other ride is held KICK_HOLD, then kicked out
    if (r === RAMP_O && w.kickHold >= 0) {
      w.kickHold += DT; w.rv = 0; w.rs_ = r.holdS; w.railT = 0; const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
      if (w.kickHold >= K.KICK_HOLD) { w.kickHold = -1; w.kickDone = true; w.rv = K.KICK_V; ev(w, 'holeOut'); shot(w, 'orbitKick'); }
      return;
    }
    if (r === RAMP_O && !w.kickDone && w.rs_ + w.rv * DT >= r.holdS) {
      w.rs_ = r.holdS; const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
      const st = misStep(w, 5);
      if (K.ORBIT_WIN === 'way' || (st && st.part === 'up')) { mis(w, 5, 'up'); if (!STATION) { orbit(w); return; }
        if (!w.g.gate7) { w.g.gate7 = true; score(w, 250000); note(w, 'The way up is open', 'big'); ev(w, 'win'); } w.kickHold = 0; w.railT = 0; ev(w, 'hole'); return; }
      w.kickHold = 0; w.railT = 0; ev(w, 'hole'); orbitRide(w);
      return;
    }
    // THE FUEL TANKS' RISER KICKER (trio-div, 2026-12-08): the feed chute's end. It holds the ball K.KICK_HOLD in its cup,
    // then fires it up into the riser's channel (the pumped line from there on: RAMP_T.liftAt). The hall's pump-room kicker
    // at the G-lane's top is the same (r.kicker: its shot names), throwing the ball onto the gallery
    if (r.kickS != null && (r === RAMP_T || r.kicker)) { const KN = r.kicker || { cup: 'feedCup', kick: 'feedKick' };
      if (w.feedHold >= 0) {
        w.feedHold += DT; w.rv = 0; w.rs_ = r.kickS; w.railT = 0; const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
        if (w.feedHold >= K.KICK_HOLD) { w.feedHold = -1; w.feedDone = true;
          if (GUP && r === LOOP && hallOpen(w)) return glaneUp(w);      // (junction-organic: open, up the launch channel)
          w.rv = r.liftAt(r.kickS + 1); ev(w, 'holeOut'); shot(w, KN.kick); }
        return;
      }
      if (!w.feedDone && w.rs_ < r.kickS && w.rs_ + w.rv * DT >= r.kickS) {
        w.rs_ = r.kickS; w.feedHold = 0; w.railT = 0; const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
        ev(w, 'hole'); shot(w, KN.cup); score(w, 1000);
        return;
      }
    }
    // (2026-12-27) into the stopwatch's bend: slowed smoothly, never stopped (WATCH_V)
    if (GP.div && K.TWO_STEP && (r === TUBE || r === TRACK) && w.rv > 0) { const v1 = K.WATCH_V[r === TUBE ? 0 : 1]; w.rv = Math.min(w.rv, Math.sqrt(v1 * v1 + 2 * K.WATCH_SLOW * Math.max(0, r.L - w.rs_))); }
    const s0 = w.rs_;
    w.rs_ += w.rv * DT;
    if (r === LOOP && (s0 - r.spinS) * (w.rs_ - r.spinS) < 0) spin(w, Math.abs(w.rv));
    // (trio-div) the G-lane's rollovers, 1G 2G 3G, each as the ball passes it going up
    if (r === LOOP && r.rollS) for (let k = 0; k < 3; k++) if (s0 < r.rollS[k] && w.rs_ >= r.rollS[k]) { w.g.glT[k] = w.t; score(w, 1000); ev(w, 'lane'); shot(w, 'g' + (k + 1)); }
    // the fuel tanks' feed line, at the riser's top: a ride (its ladder); the diverter turns it onto the deck until the
    // separation is armed, then on up through the ring
    if (r === RAMP_T && s0 < r.forkS && w.rs_ >= r.forkS) {
      feedRide(w);
      if (!rocketOpen(w, 1)) { w.rail = FEED_DOWN.id; w.rs_ -= r.forkS; w.railT = 0; shot(w, 'feedFork'); const q = railPos(FEED_DOWN, w.rs_); w.x = q[0]; w.y = q[1]; w.z = q[2]; return; }
    }
    const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2];
    if (r === LIFE && w.rlat) lifeLat(w, p[3]);
    if (r === RAMP_F && w.rlat) { const u = Math.min(1, w.rs_ / r.ease), d = w.rlat * Math.pow(1 - u, EP.fuelIn[3]); w.x += r.t0[1] * d; w.y -= r.t0[0] * d; }      // (its wide mouth: where across it the ball came in, eased to the middle)
    if (r === TRACK && w.rlat) { const d = trackLat(w); w.x += r.t0[1] * d; w.y -= r.t0[0] * d; }
    if (r === PORT7 && w.rlat) { const u = Math.min(1, w.rs_ / ST7.pmouth.ease); w.x += w.rlat * (1 - u * u * (3 - 2 * u)); }
    if (w.railT > 9) { w.stats.railNudges++; w.stats.pockets.push(['rail:' + r.name, Math.round(w.x), Math.round(w.y)]); w.rs_ = r.L + 1; w.rv = 200; }
    if (CAPB && r === ORBL && !w.crew && !capGate(w) && w.y - ROOMS[5].y0 <= CPB.gate.bar + 4) return railEnd(w, r);      // (r5: the shut gate's bars)      // (round 4: the shut door is in the collar's face)
    if (w.rs_ >= r.L) return railEnd(w, r);
    if (w.rs_ <= 0 && w.rv <= 0) return railBack(w, r);
  }
  // the hall's spinner, as the ball on the loop passes it (either way): turns by the ball's speed
  function spin(w, v) {
    const n = Math.max(1, Math.min(12, Math.round(v / K.SPIN_PER)));
    w.spinT = w.t; w.spinN = n; w.stats.spins = (w.stats.spins || 0) + n; score(w, 100 * n); ev(w, 'spin'); mis(w, 2, 'spin', n);
  }
  function railEnd(w, r) {
    const g = w.g, sp = Math.max(0, w.rv);
    // MODEL B (pass 3): off the docking ramp's lip into the left orbit, going on up
    // (the docking ramp's lip: the ball leaves it OVER the edge, its centre R + 1 past the lip, as a ball that rolls off an edge
    // does; at least sqrt(2gR/3) forward (134 a second at the drawn 1800: a ball rolling off an edge from rest parts from it at
    // that). Released at the lip itself, a ball that crawled to the end was put on the floor under the bed's end, and drawn
    // falling through it, 12.9 deep: 644 frames in 12 masher games, tools bt-bots6)
    // (the rebuild's raised channel: out of its top end onto the nose's floor, on as it came, toward the D O C K lanes)
    // THE TRAPDOORS' pipes: out down the drain's chute, just into the room below, as the tank's outlane drain let a ball go
    // before the trapdoors (tankOut): at x 300, 20 toward the middle, 260 down, no draw on the game's dice. It is let out as one
    // still in the room above, so that this step's trackRoom takes it as every fall between the flippers (its note, its count,
    // a fall from the hall onto the tank's gantry, a new arrival's climb save)
    if (r.trapK != null) { const T = TRAPS[r.trapK]; w.room = T.room; w.stats.trapFalls = (w.stats.trapFalls || 0) + 1; release(w, 300, ROOMS[T.room].y0 + 1004, (T.side ? -1 : 1) * 20, 260, 0); return; }
    // (junction-organic) the launch channel's end, down in the roof hatch: training complete
    if (GUP && r === GUP) { w.rail = -1; w.x = r.X[r.n - 1]; w.y = r.Y[r.n - 1]; w.z = r.Z[r.n - 1]; w.vx = w.vy = 0; w.wonUp = true; graduate(w); return; }
    // (the station's: the pump lets the ball out on the deck, going up the left wall into S U N; the gangway onto the deck going
    // up into J E T; the docking ramp's iris, shut, turns the ball back down the ramp)
    if (STATION && r === PUMP7) { shot(w, 'pump7'); pick7(w, 2); part7(w, 2); const v = ST7.pumpOut, e = 18; release(w, r.X[r.n - 1] + ST7.HD[0] * e, r.Y[r.n - 1] + ST7.HD[1] * e, ST7.HD[0] * v, ST7.HD[1] * v, 1); return; }
    if (STATION && r === GANGWAY) { shot(w, 'gangway'); pick7(w, w.g.S7 && w.g.S7.badge[0] ? 3 : 0); if (w.g.S7 && w.g.S7.run === 0 && !w.g.S7.gone) { w.g.S7.gone = true; note(w, SIX[0].name + '. ' + SIX[0].up, 'score'); ev(w, 'misStep'); } const v = Math.max(60, sp); release(w, r.X[r.n - 1] + r.t1[0] * 2, r.Y[r.n - 1] + r.t1[1] * 2, r.t1[0] * v, r.t1[1] * v, 1); return; }
    if (STATION && r === PORT7 && g.S7 && g.S7.hard && g.S7.dock === 'run') { st7Board(w); return; }
    if (STATION && r === RIDE7) { st7Aboard(w); return; }
    if (STATION && r === PORT7) { if (g.iris7) { note(w, 'Boarding', 'big'); ev(w, 'hole'); } else { shot(w, 'irisShut'); ev(w, 'rampFail'); } w.rv = -Math.max(40, sp * 0.4); w.rs_ = r.L - 0.5; w.rlat = 0; return; }
    // (the station on: the capsule's left orbit runs straight up the wall to THE GATE. Shut, it turns the ball back down; open,
    // the ball runs on under room 7's left house plate and comes up through the way-in lid into room 7's left inlane)
    // (option B: the gate shut, or no room 7, turns the ball out of its lane's side door onto the hull's top, going right)
    if (CAPB && r === ORBL && !w.crew && !capGate(w)) { shot(w, 'gateShut'); ev(w, 'rampFail'); { const G = CPB.gate, v = Math.max(260, sp * 0.9); release(w, G.out[0], ROOMS[5].y0 + G.out[1], G.tan[0] * v, G.tan[1] * v, 1); } return; }      // (round 4: from the door in the collar's face, along the collar to the right)
    if (CAPB && r === EVA) { const v = Math.max(60, sp); shot(w, 'evaUp'); evaRide(w); release(w, r.X[r.n - 1] + r.t1[0] * 2, r.Y[r.n - 1] + r.t1[1] * 2, r.t1[0] * v, r.t1[1] * v, 1); return; }
    if (STATION && r === ORBL && w.crew) { w.crew = false; if (g.S7) g.S7.crewIn++; w.room = 6; release(w, ST7.wayIn[0], ROOMS[6].y0 + ST7.wayIn[1], 45, 140, 0); shot(w, 'crewIn'); ev(w, 'holeOut'); return; }      // (build 3: the crew pass the gate)
    if (STATION && r === ORBL) { if (CAPB) mis(w, 5, 'up'); if (CAPB && !g.gate7) { g.gate7 = true; score(w, 250000); note(w, 'Up into the station', 'big'); ev(w, 'win'); } if (!g.gate7) { w.rv = -Math.max(60, sp * 0.5); w.rs_ = r.L - 0.5; shot(w, 'gateShut'); ev(w, 'rampFail'); return; }
      w.room = 6; w.spent = false; release(w, ST7.wayIn[0], ROOMS[6].y0 + ST7.wayIn[1], 45, 140, 0); shot(w, 'wayIn'); ev(w, 'holeOut'); return; }
    if (ORBL && r === ORBL) { const v = Math.max(60, sp); shot(w, 'orbitL'); release(w, r.X[r.n - 1] + r.t1[0] * 2, r.Y[r.n - 1] + r.t1[1] * 2, r.t1[0] * v, r.t1[1] * v, 0); return; }
    if (DOCKR && r === DOCKR) { drampRide(w); const so = Math.max(sp, Math.sqrt(2 / 3 * 1800 * K.R)), e = K.R + 1; release(w, r.X[r.n - 1] + r.t1[0] * e, r.Y[r.n - 1] + r.t1[1] * e, r.t1[0] * so, r.t1[1] * so, 0); return; }
    if (r === TUBE) {
      // (2026-12-01) over onto the gym's balcony: the running track's last stretch carries it to the stopwatch
      if (!g.inPlay) { g.inPlay = true; ev(w, 'launch'); }
      // (gym-div: over the top-right corner, down into the stopwatch itself)
      if (GP.div) { toWatch(w, false); return; }
      enterRail(w, TRACK, Math.max(220, Math.min(700, sp))); w.rs_ = TRACK.joinS; w.lapFull = false;
    } else if (GP.div && r === RAMP_G) {
      // (gym-div) THE CLIMBING RAMP's end: out onto the deck, going on up it as fast as it came (into the medicine balls and the
      // T O P lanes); a new visit to the deck: the rope's kicker will kick it back once
      w.stats.climbs++; score(w, K.CLIMB_PTS); shot(w, 'climb'); ev(w, 'climb'); w.ropeUsed = false; pickMis(w, 0, 'blue');
      const v = Math.max(140, Math.min(K.CLIMB_VMAX, 380 + 0.22 * sp));      // (it lost most of its speed on the lip: the ball goes on up the deck at 730-900, not the 1600-2600 the ramp carried)
      // (pass 3.1, K.CLIMB_TURN: the deck narrows up its right side, which the ramp's right lip runs straight on as; out along the
      // ramp's own line the ball met that side 100 up and was thrown left across the T O P lanes' fins. Turned up the deck's own
      // line it runs up beside that side into the P lane)
      const ca = Math.cos(K.CLIMB_TURN || 0), sa = Math.sin(K.CLIMB_TURN || 0), tx = ca * r.t1[0] + sa * r.t1[1], ty = -sa * r.t1[0] + ca * r.t1[1];
      release(w, r.X[r.n - 1], r.Y[r.n - 1], tx * v, ty * v, 1);
    } else if (CHAN && r === CHAN) {
      // (junction-organic) the left ramp's top: down into the hatch in the pool's landing, and the old rope's run under the
      // pool's floor lifts it to the brass lid (its end: the neck, as the rope's was)
      shot(w, 'chanTop'); w.stats.ropes++; enterRail(w, ROPE, K.CLIMB_LIFT); w.rs_ = CHAN.ropeS; void sp;
    } else if (GP.div && r === LADDER) {
      // (gym-div) off the ladder's foot, into the left inlane
      const v = Math.max(120, Math.min(700, sp));
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * v, r.t1[1] * v, 0); shot(w, 'ladderOut');
    } else if (r === TRACK) {
      // the stopwatch: a whole lap from the mouth counts (a ball the plunger put on the track's last stretch does not)
      toWatch(w, w.lapFull);
    } else if (r === RAMP_G || r === RAMP_P || (GP.div && r === ROPE)) {
      const k = r === RAMP_P ? 1 : 0;
      w.stats.necks[k]++; score(w, k === 0 ? 5000 : 10000);
      note(w, k === 0 ? 'Up into the tank' : 'Up into the simulator hall', 'big'); ev(w, 'neck'); shot(w, 'neck');
      if (k === 1) { mis(w, 1, 'up'); kbArm(w, 2, -1); } else { mis(w, 0, 'up'); kbArm(w, 1, -1); }      // (pool-div: into the tank, its kickbacks ready)
      // (junction-organic, pool/hall: the hall's lid springs up as the ball comes through it: junctions.js, from this time)
      if (k === 1) w.arriveHT = w.t;
      // the gym's jackpot, lit by its two standups: the neck scores double, once
      if (k === 0 && g.jack) { g.jack = false; g.marks = [0, 0]; g.jackSets++; score(w, 5000); note(w, CHAN ? 'Jackpot  10,000' : GP.div ? 'Rope jackpot  10,000' : 'Neck jackpot  10,000', 'big'); }
      // (junction-organic: up through the flush brass lid and let go straight down the left inlane to the left flipper, as drawn:
      // tools/vpinball/junctions-organic/arrival-sim.js, x 117 to the flipper touching nothing, at 40 to 130 down)
      if (CHAN && r === ROPE) { release(w, r.X[r.n - 1], r.Y[r.n - 1], 0, 50 + 70 * rng(w), r.fl1); w.arriveT = w.t; return; }
      const v = Math.max(160, Math.min(360, sp)) * jit(w, 0.1);
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * v, Math.max(40, r.t1[1] * v), r.fl1);
    } else if (r === RAMP_E) {
      // (pad-div, 2026-12-08) THE LOX LINE's end, on the skirt at the column's foot: it lets the ball go straight up the column
      // under lane I at the speed that brings it to the dome hatch at LOX_ARRIVE (the line's chain throws it; the hatch, lit
      // or not, takes it)
      score(w, 2500); shot(w, 'lox'); ev(w, 'neck'); note(w, 'LOX line  2,500', 'score'); void sp;
      const va = K.LOX_ARRIVE[0] + (K.LOX_ARRIVE[1] - K.LOX_ARRIVE[0]) * rng(w), dy = r.Y[r.n - 1] - E3(EP.hatch[1]), v = Math.sqrt(va * va + 2 * K.G * weight(w) * dy);
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * v, r.t1[1] * v, r.fl1); w.loxT = w.t;
    } else if (r === RAMP_T) {
      // the rocket's ways up: into the fuel tanks, and (STAGING, as the ball passed into the capsule) into the capsule
      const k = r === RAMP_E ? 0 : 1;
      w.stats.necksR[k]++; score(w, 10000);
      note(w, k === 0 ? 'Up into the fuel tanks' : 'Up into the capsule', 'big'); ev(w, 'neck'); shot(w, 'neck');
      if (k === 1) mis(w, 4, 'up');
      // (the capsule's since 2026-12-02: up out of the staging hatch in the middle of the cabin, toward the window)
      if (r === RAMP_T) { release(w, r.X[r.n - 1], r.Y[r.n - 1], (rng(w) - 0.5) * 80, -K.HATCH_V * jit(w, 0.12), 0); return; }
      const v = Math.max(160, Math.min(360, sp)) * jit(w, 0.1);
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * v, Math.max(40, r.t1[1] * v), r.fl1);
    } else if (r === PUMP) {
      // the helix's exit onto the fuel deck, heading up it into the L O X lanes
      shot(w, 'pumpRide'); ev(w, 'neck'); w.pumpHold = -1;
      { const a = -K.PUMP_ANG * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), v = K.PUMP_OUT * jit(w, 0.08); release(w, r.X[r.n - 1], r.Y[r.n - 1], (r.t1[0] * c - r.t1[1] * s) * v, (r.t1[0] * s + r.t1[1] * c) * v, r.fl1); }
    } else if (r === FEED_DOWN) {
      // out of the riser's side onto the deck, heading left into the bottles
      const v = K.FEED_V[0] + (K.FEED_V[1] - K.FEED_V[0]) * rng(w);
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * v, r.t1[1] * v, r.fl1);
    } else if (r === SPILLW) {
      // down the chute and out onto the LOX floor, heading down the table (until option B it ran into the drain valve's back)
      w.stats.spills++; shot(w, 'spill');
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * K.SPILL_V, r.t1[1] * K.SPILL_V, 0);
    } else if (r === DRAINL) {
      // up through the hatch over the right inlane: the right flipper
      shot(w, 'drainOut'); ev(w, 'holeOut');
      release(w, r.X[r.n - 1], r.Y[r.n - 1], -45 * jit(w, 0.3), 160 * jit(w, 0.1), r.fl1);
    } else if (r === RAMP_E2) {
      // the engines' line, up through the hatch at the top of the left inlane: the left flipper
      ev(w, 'holeOut');
      release(w, r.X[r.n - 1], r.Y[r.n - 1], 45 * jit(w, 0.3), 160 * jit(w, 0.1), r.fl1);
    } else if (r === STACK_UP) {
      // (pad-div) the stack's kicker's lift: out onto the skirt's right end, heading left (as the fuel line's end let it go)
      shot(w, 'stackUp'); void sp;
      const v = K.FUEL_V[0] + (K.FUEL_V[1] - K.FUEL_V[0]) * rng(w);
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * v, Math.max(40, r.t1[1] * v), r.fl1);
    } else if (r === PIT_PIPE) {
      // (pad-div) the flame pit's pipe ends in the vent stack's kicker: up onto the skirt
      ev(w, 'holeOut'); enterRail(w, STACK_UP, K.STACK_V);
    } else if (r === CHUTE_E) {
      // the oxygen locker's chute comes up at the top of the left inlane: down it to the left flipper
      shot(w, 'chute'); ev(w, 'holeOut');
      release(w, r.X[r.n - 1], r.Y[r.n - 1], 10 * jit(w, 0.5), 160 * jit(w, 0.1), r.fl1);
    } else if (r === RAMP_O) {
      // (2026-12-05) up out of the exit iris, toward the flippers
      w.kickDone = false; ev(w, 'holeOut');
      release(w, r.X[r.n - 1], r.Y[r.n - 1], (rng(w) - 0.6) * 60, K.KICK_OUT * jit(w, 0.15), 0);
    } else if (r === LIFE) {
      toClip(w);
    } else if (r === VENTR) {
      // the vent's wire sets the ball down in the right inlane, between its posts: back to the right flipper
      const v = Math.max(90, sp); shot(w, 'vent5');
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * v, Math.max(60, r.t1[1] * v), 0);
    } else if (r === HOIST) {
      // the crane sets the ball down in the yellow ring and lets it go along the painted steps
      w.stats.hoists++; score(w, 2500); shot(w, 'hoist'); ev(w, 'neck'); w.hoistHold = -1;
      pickMis(w, 1, 'crane'); mis(w, 1, 'crane');
      const o = TP.crane.out; release(w, r.X[r.n - 1], r.Y[r.n - 1], o[0] * jit(w, 0.06), o[1] * jit(w, 0.1), r.fl1);
    } else if (PIPES.includes(r)) {
      // the drain pipe comes up in the right flipper's lane
      shot(w, 'pipe'); ev(w, 'holeOut');
      release(w, r.X[r.n - 1], r.Y[r.n - 1], -30 * jit(w, 0.3), 180 * jit(w, 0.1), r.fl1);
    } else if (TUBES.includes(r)) {
      // (lacerta-div: TUBES, not `r.chute != null`: trio-div's feed chute and G-lane carry .chute = true, and the G-lane's end
      // came here, into the tank, before reaching LOOP below)
      // the way up's top: open, on up to the hall; shut, the ball meets the barrier and rolls back down the ramp
      ride(w, r.chute);
      if (hatchOpen(w)) { enterRail(w, RAMP_P, 420); w.rs_ = 12; }
      else { w.stats.hatchHits++; ev(w, 'door'); shot(w, 'hatchHit'); enterRail(w, r, -Math.max(60, sp * 0.35)); w.rs_ = r.L - 0.5; }
    } else if (r === SIMR) {
      // through the doorway and out onto the gallery, on up among the beacons
      score(w, 2500); shot(w, 'simUp'); ev(w, 'neck');
      void sp; enterRail(w, SIMFLY, K.SIM_FLY);
    } else if (r === SIMFLY) {
      release(w, r.X[r.n - 1], r.Y[r.n - 1], -(60 + 240 * rng(w)), 0, r.fl1);
    } else if (r === LOOP) {
      // over the top: down into the S I M lanes
      w.stats.loops++; score(w, 5000); shot(w, 'loop'); ev(w, 'neck'); note(w, (HP.glane ? 'G-lane' : 'Loop') + '  5,000', 'score'); pickMis(w, 2, 'loop'); mis(w, 2, 'loop');
      // (somewhere between K.LOOP_V's two, so the ball rolls down through any of the three lanes: at the ride's own speed,
      // clamped, it went down S or I, never M)
      const v = K.LOOP_V[0] + (K.LOOP_V[1] - K.LOOP_V[0]) * rng(w);
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * v, Math.max(40, r.t1[1] * v), r.fl1);
    } else if (r === RAMP_F) {
      // (pad-div) the fuel chute's top: a ride (its ladder), into the vent stack's side, where its kicker takes the ball up onto
      // the skirt
      fuelRide(w); void sp; enterRail(w, STACK_UP, K.STACK_V);
    } else if (PIT_OUT && r === PIT_OUT) {
      // (pass 3.1) out of THE PIT's mouth, straight down into the right inlane, as fast as it was kicked
      release(w, r.X[r.n - 1], r.Y[r.n - 1], r.t1[0] * sp, r.t1[1] * sp, 0); shot(w, 'pitOut');
    } else if (r === LOAD) {
      // the cup takes the ball only if it is passing the loading point now
      if (cupNear(w)) return catchBall(w);
      w.stats.loadFails++; shot(w, 'loadMiss'); ev(w, 'clank');
      w.rs_ = r.L - 0.5; w.rv = -Math.max(60, sp * 0.3);
    }
  }
  // THE STOPWATCH (the gym's, 2026-12-01): the ball in its scoop on the pier. A lap counts; nothing running, the mission
  // menu opens while it holds the ball
  function toWatch(w, lap) {
    const s = SAUCERS[WATCH], from = RAILS[w.rail], roll = GP.div && w.g.M[0].two;
    if (roll) {
      // (2026-12-27) it rolls on out of the bend the way it was going, on the floor, across the F I T lanes: no stop, no jump
      const v = K.WATCH_V[from === TUBE ? 0 : 1] * (0.8 + 0.4 * rng(w)), e = TRACK.n - 1; w.relS = s.i; w.relST = w.t;
      release(w, TRACK.X[e], TRACK.Y[e], TRACK.t1[0] * v, TRACK.t1[1] * v, 0);
    } else { w.rail = -1; w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; w.z = 0; w.fl = 1; ev(w, 'hole'); }
    if (lap) { w.stats.laps++; score(w, K.LAP_PTS); shot(w, 'lap'); note(w, 'Lap  ' + fmt(K.LAP_PTS), 'score'); mis(w, 0, 'lap'); }
    else shot(w, 'watch');
    openMenu(w, 0); if (lap) acceptMis(w, 0);      // (the plunger's ball comes in here too: only a lap accepts)
  }
  // THE SIMULATOR's capsule has the ball (2026-12-01): the hall's start shot, as the scoop was; its menu opens while it holds
  function toCapsule(w) {
    w.rs_ = SIMR.holdS; w.rv = 0; w.simHold = 0; w.railT = 0; ev(w, 'hole');
    w.stats.scoops++; score(w, 5000); shot(w, 'scoop'); w.g.simRuns++; if (w.g.M[2].two) acceptMis(w, 2); else if (!openMenu(w, 2)) note(w, 'Simulator  5,000', 'score');
  }
  // (the station) a ball on the deck rolling into the gangway's end: it rides the gangway down to the floor
  function gwTop(w) {
    const r = GANGWAY, T = r.top, ly = w.y - ROOMS[6].y0, past = ly > ST7.frontY(w.x) && w.x > ST7W.gwEnd[0] - 4 && w.x < ST7W.gwEnd[1] + 4;      // (past: over the lip's open stretch, as it would be on its bed)
    if (!past) return false;      // (12-16: the deck's edge across its end is a one-way gate now, so only a ball already over the bed rides it down)
    const vin = -(w.vx * r.t1[0] + w.vy * r.t1[1]);
    enterRail(w, r, -Math.max(40, vin)); w.rs_ = past ? Math.min(r.L - 0.5, railNear(r, w.x, w.y)) : r.L - 0.5; const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; shot(w, 'gangwayDown');
    return true;
  }
  // (the capsule rebuild) a ball on the nose's floor rolling into the raised channel's top end: it rides the channel down
  function orbLTop(w) {
    const T = ORBL.top; if (!crossed(T[0][0], T[0][1], T[1][0], T[1][1], w.px, w.py, w.x, w.y)) return false;
    const vin = -(w.vx * ORBL.t1[0] + w.vy * ORBL.t1[1]); if (vin <= 0) return false;
    enterRail(w, ORBL, -Math.max(40, vin)); w.rs_ = ORBL.L - 0.5; const p = railPos(ORBL, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; shot(w, 'orbitLdown');
    return true;
  }
  // a ball on the crew couch, off its middle: w.x, w.y, w.z (at its path) moved across by LIFE.lat, and up its dished seat
  function lifeLat(w, i) {
    const sv = w.rs_, d = LIFE.lat(w.rlat, w.rlm, sv); if (!d) return;
    const q = LIFE.nrm(i), wi = LIFE.inW(sv), c = LIFE.dish(sv) / (wi * wi), sl = 2 * c * Math.abs(d);
    w.x += q[0] * d; w.y += q[1] * d; w.z += c * d * d + K.R * (Math.sqrt(1 + sl * sl) - 1);
  }
  function railBack(w, r) {
    if (r === TUBE) { toPlunger(w); return; }
    // (the LOX line's down branch rolled back: back onto the line at its fork, on down it)
    if (r === RAMP_G || r === RAMP_P) { w.stats.neckFails[r === RAMP_G ? 0 : 1]++; shot(w, GP.div && r === RAMP_G ? 'climbFail' : 'neckFail'); ev(w, 'rampFail'); }
    if (r === LOAD) { shot(w, 'loadBack'); }
    if (r === RAMP_F) { w.stats.E.fuelFails++; shot(w, 'fuelFail'); ev(w, 'rampFail'); }
    if (r === LOOP) { w.stats.loopFails++; shot(w, 'loopFail'); ev(w, 'rampFail'); }
    if (r === TRACK) { w.stats.trackFails++; shot(w, 'trackFail'); ev(w, 'rampFail'); }
    if (r === RAMP_T) { w.stats.chuteFails = (w.stats.chuteFails || 0) + 1; shot(w, 'chuteFail'); ev(w, 'rampFail'); }
    const v = Math.min(-60, w.rv), d = r === LIFE ? LIFE.lat(w.rlat, w.rlm, 0) : r === RAMP_F || r === TRACK ? w.rlat : 0;      // (off the couch where it came in)
    release(w, r.X[0] - r.t0[0] * 2 + r.t0[1] * d, r.Y[0] - r.t0[1] * 2 - r.t0[0] * d, r.t0[0] * v, r.t0[1] * v, r.fl0);
    w.gateCool = r.id;
  }

  // ---------- the centrifuge ----------
  // The arm turns counter-clockwise on screen. Its angle is measured the
  // mathematical way with y up, so the cup is at (hx + A cos a, hy - A sin a).
  const wrapA = (a) => { a = (a + Math.PI) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI; return a - Math.PI; };
  const cupPos = (a) => [CF.hx + Math.cos(a) * CF.A, CF.hy - Math.sin(a) * CF.A];
  const cupNear = (w) => Math.abs(wrapA(w.cfA - CF.loadAng)) <= K.CF_WIN * Math.PI / 180;
  // (junction-organic, 2026-12-11) THE WAY UP from the hall: the G-lane's kicker fires the ball up the launch channel
  function glaneUp(w) {
    enterRail(w, GUP, K.GUP_V); w.stats.loads++; score(w, 25000); note(w, 'Up to the launch pad', 'big'); ev(w, 'holeOut'); ev(w, 'neck'); shot(w, 'neck'); mis(w, 2, 'up');
  }
  function catchBall(w) {
    w.phase = 'spin'; w.spinT = 0; w.rail = -1; w.stats.loads++; w.cfLow = false;
    score(w, 25000); note(w, 'The centrifuge has you', 'big'); ev(w, 'catch'); shot(w, 'centrifuge'); mis(w, 2, 'up');
  }
  // (the hall's rebuild, 2026-12-09) UNLIT: the cup takes the ball for a gentler ride, over the gallery's rail to its landing
  function catchLow(w) {
    w.phase = 'spin'; w.spinT = 0; w.rail = -1; w.cfLow = true; w.stats.cfRides = (w.stats.cfRides || 0) + 1;
    note(w, 'Centrifuge ride', 'score'); ev(w, 'catch'); shot(w, 'cfRide');
  }
  // the cup's velocity on screen, turning clockwise at w rad/s
  const cupVel = (a, om) => [Math.sin(a) * CF.A * om, Math.cos(a) * CF.A * om];
  function stepSpin(w) {
    w.spinT += DT;
    if (w.cfLow) {
      const u = Math.min(1, w.spinT / K.CF_LOW_SPIN), w0 = 2 * Math.PI / K.CF_PERIOD, w1 = 2 * Math.PI * K.CF_LOW_TURNS;
      w.cfW = w0 + (w1 - w0) * u * u;
      const before = w.cfA;
      w.cfA = wrapA(w.cfA - w.cfW * DT);
      if (u >= 1 && wrapA(before - CF.lowAng) >= 0 && wrapA(w.cfA - CF.lowAng) < 0) {
        // it lets go at exactly CF_LOW_ANG, at full speed: the flight is worked out from there (stepThrown), so it lands where
        // it was drawn to, every time
        w.cfA = CF.lowAng; const p = cupPos(w.cfA), v = cupVel(w.cfA, w1);
        w.cfFly = { x: p[0], y: p[1], vx: v[0], vy: v[1], T: -v[1] / K.G };
        w.x = p[0]; w.y = p[1]; w.vx = v[0]; w.vy = v[1]; w.cfZ = CF_LOW_Z0;
        w.phase = 'thrown'; w.throwT = 0; ev(w, 'throw');
        return;
      }
      const p = cupPos(w.cfA), v = cupVel(w.cfA, w.cfW); w.x = p[0]; w.y = p[1]; w.vx = v[0]; w.vy = v[1];
      return;
    }
    const u = Math.min(1, w.spinT / K.CF_SPIN), w0 = 2 * Math.PI / K.CF_PERIOD, w1 = 2 * Math.PI * K.CF_TURNS;
    w.cfW = w0 + (w1 - w0) * u * u;
    const before = w.cfA;
    w.cfA = wrapA(w.cfA - w.cfW * DT);
    const p = cupPos(w.cfA), v = cupVel(w.cfA, w.cfW); w.x = p[0]; w.y = p[1]; w.vx = v[0]; w.vy = v[1];
    // (2026-12-10: at the first pass of 160 degrees after K.CF_AUTO, no longer the first at full spin: the player has the
    // hatch's window twice at full spin to let go in, letGo)
    if (u >= 1 && w.spinT >= K.CF_AUTO && wrapA(before - CF.throwAng) >= 0 && wrapA(w.cfA - CF.throwAng) < 0) {
      // the throw: straight off the cup, up through the roof hatch
      w.phase = 'thrown'; w.throwT = 0; ev(w, 'throw');
    }
  }
  // (the unlit throw's height, for the drawing: it leaves the cup level, CF_LOW_Z0 under the ball, and drops onto the gallery's
  // deck, HP.deck, as it reaches the landing: over the gallery's rail (DK + 15) the whole way)
  const CF_LOW_Z0 = 115.5;
  function stepThrown(w) {
    w.throwT += DT;
    w.cfW = Math.max(2 * Math.PI / K.CF_PERIOD, w.cfW - DT * 3); w.cfA = wrapA(w.cfA - w.cfW * DT);
    // (2026-12-10) let go by the player: back into the hall, or drawn up through the roof hatch
    if (w.cfFly && w.cfFly.kind === 'free') { cfFlight(w, w.cfFly); return; }
    if (w.cfFly && w.cfFly.kind === 'hatch') { hatchFlight(w, w.cfFly); return; }
    if (w.cfFly && w.cfFly.kind === 'drogue') { drogueFlight(w, w.cfFly); return; }
    if (w.cfLow) {
      const F = w.cfFly, t = Math.min(w.throwT, F.T), u = t / F.T;
      w.x = F.x + F.vx * t; w.y = F.y + F.vy * t + 0.5 * K.G * t * t; w.vx = F.vx; w.vy = F.vy + K.G * t;
      w.cfZ = CF_LOW_Z0 + (HP.deck - CF_LOW_Z0) * u * u;
      if (w.y < w.g.minY) w.g.minY = w.y;
      if (w.throwT >= F.T) {
        // set down on the landing, and on through the S I M lanes at the G-lane's speeds (K.LOOP_V, LOOP's line)
        w.phase = 'play'; w.cfLow = false; w.cfFly = null; w.cfZ = 0; w.room = 2;
        score(w, 2500); shot(w, 'cfLand'); ev(w, 'neck');
        const vv = K.LOOP_V[0] + (K.LOOP_V[1] - K.LOOP_V[0]) * rng(w);
        const T1 = LOOP.galT1 || LOOP.t1;      // (v5: with the flap LOOP ends on the hall's floor; the arc's own end, as before)
        release(w, w.x, w.y, T1[0] * vv, Math.max(40, T1[1] * vv), 1);
      }
      return;
    }
    w.vy += K.G * DT; w.x += w.vx * DT; w.y += w.vy * DT;
    if (w.y < w.g.minY) w.g.minY = w.y;
    if (w.y < -140) graduate(w);
  }
  function graduate(w) {
    const g = w.g;
    w.phase = 'won'; g.minY = TOP_Y; g.o2 = K.O2_MAX; w.stats.graduated = true; w.stats.gradT = w.stats.ballTime; w.stats.end = 'graduated';
    // the stage is done: its rank is earned for good (the page keeps it), and a ball more for the next machine
    g.balls += K.STAGE_BALL;
    score(w, 100000); note(w, 'Training complete', 'big'); ev(w, 'win');
  }

  // ---------- THE CENTRIFUGE LET GO BY THE PLAYER (2026-12-10, the owner's note 3 and their choice B; K.CF_PRESS) ----------
  // A press of either flipper button while the arm carries the ball (setKeys) lets it go off the cup, along the cup's motion at
  // that moment. On the lit ride the roof hatch looks at its flight first and, near enough, draws it in (hatchCatch,
  // hatchFlight). Otherwise it flies back into the hall (cfStep): level off the cup, at the cup's height (CF_LOW_Z0 under the
  // ball), falling at CF_GZ, the unlit throw's own fall (that throw leaves the cup at 148.8 degrees and is on the deck, 65.5
  // lower, at the top of its arc 0.682 s later: it is one of these flights), and in the plane the table's slope, K.G, as every
  // ball. Off the cabinet's walls, the room's top and the apron (but down the drain's mouth); lower than the gallery's deck, the
  // pump room's roof or the centrifuge's column and pedestal, off their sides; on the pump room's roof or the pedestal, it
  // bounces. It comes down on the deck or the floor. Its whole way is known when it is let go (cfPlan): if a ball could not be
  // where it would come down (cfMap: on a flipper, a sling, a lane's guide), the last stretch of its way, from its last
  // bounce, bends smoothly onto the nearest spot a ball can be, and it is set down there and plays on, its speed kept. Never
  // inside a part.
  const CF_GZ = (() => { const T = -cupVel(CF.lowAng, 2 * Math.PI * K.CF_LOW_TURNS)[1] / K.G; return 2 * (CF_LOW_Z0 - HP.deck) / (T * T); })();
  const CF_PUMP_H = 26;          // the pump room's roof (render3d HALL_PUMP_H)
  const CF_HATCH = [258, ROOMS[2].y0 - 14];      // the roof hatch's middle (render3d THE ROOF HATCH: on the lit throw's line)
  function letGo(w) {
    const p = cupPos(w.cfA), v = cupVel(w.cfA, w.cfW), S = w.stats;
    S.cfPress = (S.cfPress || 0) + 1; ev(w, 'letgo'); shot(w, 'cfLetGo');
    w.x = p[0]; w.y = p[1]; w.vx = v[0]; w.vy = v[1]; w.phase = 'thrown'; w.throwT = 0; w.cfZ = CF_LOW_Z0;
    if (!w.cfLow) {
      const c = hatchCatch(p[0], p[1], v[0], v[1]);
      if (c) { S.cfCaught = (S.cfCaught || 0) + 1; w.cfFly = { kind: 'hatch', x: p[0], y: p[1], vx: v[0], vy: v[1], i: 0, nc: c.nc, dx: c.dx, dy: c.dy, paid: false }; return; }
      S.cfMissed = (S.cfMissed || 0) + 1; shot(w, 'cfMiss');
    }
    w.cfLow = false;
    // (hall-plinth) the drogue looks at its flight first and, near enough, draws it in (drogueCatch, drogueFlight)
    const F0 = { kind: 'free', x: p[0], y: p[1], vx: v[0], vy: v[1], z: CF_LOW_Z0, vz: 0, nb: 0, i: 0 }, d = DRG ? drogueCatch(F0) : null;
    if (d) { S.drogueCaught = (S.drogueCaught || 0) + 1; w.cfFly = { kind: 'drogue', path: d.path, nc: d.nc, dx: d.dx, dy: d.dy, z1: d.path[d.nc][2], i: 0 }; return; }
    w.cfFly = cfPlan(F0);
  }
  // (hall-plinth, 2026-12-11) THE DROGUE's catch: the let-go ball's own flight (cfStep, as cfPlan flies it), its nearest pass to the
  // cone's middle while its bottom is lower than K.DROGUE_Z, up to where it comes down. Within K.DROGUE_R: the path to there,
  // and the bend that puts its end in the middle
  function drogueCatch(F0) {
    const G = Object.assign({}, F0), path = [[G.x, G.y, G.z]], C = [DRG.at[0], ROOMS[2].y0 + DRG.at[1]];
    let best = 1e9, nc = 0;
    for (let i = 1; i <= Math.round(4 / DT); i++) {
      const r = cfStep(G); path.push([G.x, G.y, G.z]);
      if (G.z <= K.DROGUE_Z) { const dd = Math.hypot(G.x - C[0], G.y - C[1]); if (dd < best) { best = dd; nc = i; } }
      if (r === 1 || r === 3) break;
    }
    if (!(best <= K.DROGUE_R)) return null;
    return { path: path.slice(0, nc + 1), nc, dx: C[0] - path[nc][0], dy: C[1] - path[nc][1], miss: best };
  }
  // drawn in: the flight's own way plus the bend, which grows smoothly from nothing at the cup to all of it at the nearest pass,
  // there over the cone's middle at its mouth; then it drops into the cone (drogueIn)
  function drogueFlight(w, F) {
    F.i++; const n = F.nc, j = Math.min(F.i, n), p = F.path[j], u = Math.min(1, F.i / n), s = u * u * (3 - 2 * u), ds = u < 1 ? 6 * u * (1 - u) / (n * DT) : 0;
    const q = F.path[Math.min(n, j + 1)], o = F.path[Math.max(0, j - 1)], vx = (q[0] - o[0]) / (2 * DT), vy = (q[1] - o[1]) / (2 * DT);
    w.x = p[0] + F.dx * s; w.y = p[1] + F.dy * s; w.vx = vx + F.dx * ds; w.vy = vy + F.dy * ds;
    // (its height: its own, lifted onto the mouth by the end; never lower than the plinth's top while over it)
    w.cfZ = Math.max(p[2] + (DRG.mouth - F.z1) * s, Math.hypot(w.x - DRG.at[0], w.y - ROOMS[2].y0 - DRG.at[1]) < 46 ? DRG.mouth : 0);
    if (w.y < w.g.minY) w.g.minY = w.y;
    if (F.i >= n) drogueIn(w);
  }
  // in the drogue: held (stepHold), the docking paid, Docking's second step
  function drogueIn(w) {
    w.phase = 'play'; w.cfFly = null; w.cfZ = 0; w.room = 2; w.fl = 1; w.rail = -1; w.z = 0;
    w.hold = DROGUE; w.holdT = 0; w.x = w.px = SAUCERS[DROGUE].x; w.y = w.py = SAUCERS[DROGUE].y; w.vx = w.vy = 0;
    w.stats.drogue = (w.stats.drogue || 0) + 1; score(w, K.DROGUE_PTS); ev(w, 'hole'); shot(w, 'drogue');
    note(w, 'Docked  ' + fmt(K.DROGUE_PTS), 'big'); mis(w, 2, 'drogue');
  }
  // the drogue's kicker throws the ball along the top of the deck onto the gallery's landing: where it is u of the way (0..1),
  // [x, y, the height of its bottom]. Out of the cone's well and up over its rim, a flat arc over the deck, down onto the landing
  function drogueKick(u) {
    const a = [DRG.at[0], ROOMS[2].y0 + DRG.at[1]], b = [DRG.land[0], ROOMS[2].y0 + DRG.land[1]], e = u * u * (3 - 2 * u);
    const z = DRG.floor + (HP.deck - DRG.floor) * u + 4 * 40 * u * (1 - u);
    return [a[0] + (b[0] - a[0]) * e, a[1] + (b[1] - a[1]) * e, z];
  }
  // the roof hatch's catch: the release's flight as the lit throw's (level, the table's slope pulling it, no walls), its nearest
  // pass to the hatch's middle. Within K.CF_CATCH, its line is bent onto the hatch's middle (hatchFlight)
  function hatchCatch(x, y, vx, vy) {
    let best = 1e9, nc = 0, bx = 0, by = 0;
    for (let i = 1; i <= Math.round(0.8 / DT); i++) {
      vy += K.G * DT; x += vx * DT; y += vy * DT;
      const d = Math.hypot(x - CF_HATCH[0], y - CF_HATCH[1]);
      if (d < best) { best = d; nc = i; bx = x; by = y; } else if (d > best + 40) break;
    }
    return best <= K.CF_CATCH ? { nc, dx: CF_HATCH[0] - bx, dy: CF_HATCH[1] - by, miss: best } : null;
  }
  // the arm's angles, in degrees, a press at full spin lets the ball go at that the hatch catches (render3d lights them on the
  // floor under the cup's way: the window's arc). Worked out once, when first asked for
  let cfWin = null;
  CF.window = () => cfWin || (cfWin = (() => { let a0 = null, a1 = null; const om = 2 * Math.PI * K.CF_TURNS;
    for (let d = 90; d <= 230; d += 0.5) { const a = d * Math.PI / 180, p = cupPos(a), v = cupVel(a, om); if (hatchCatch(p[0], ROOMS[2].y0 + p[1], v[0], v[1])) { if (a0 == null) a0 = d; a1 = d; } }
    return [a0, a1]; })());
  // (hall-plinth) the arm's angles, in degrees, a press on the unlit ride at full speed lets the ball go at that the drogue catches
  // (render3d lights them on the floor under the cup's way, in the drogue's amber). Worked out once, when first asked for
  let drgWin = null;
  CF.drogueWin = () => drgWin || (drgWin = (() => { const om = 2 * Math.PI * K.CF_LOW_TURNS; if (!DRG) return [null, null];
    // (the first and the last that catch, looked for from each end: every angle between was flown too, for nothing)
    const ok = (d) => { const a = d * Math.PI / 180, p = cupPos(a), v = cupVel(a, om); return !!drogueCatch({ kind: 'free', x: p[0], y: p[1], vx: v[0], vy: v[1], z: CF_LOW_Z0, vz: 0, nb: 0, i: 0 }); };
    let a0 = 130, a1 = 210; while (a0 <= 210 && !ok(a0)) a0 += 0.25; if (a0 > 210) return [null, null]; while (a1 > a0 && !ok(a1)) a1 -= 0.25;
    return [a0, a1]; })());
  // (drogue-hint, 2026-12-11) the let-go ball's way into the drogue, as the player is shown it (render3d's line of amber lamps
  // from the window's arc to the cone): the real flight at the window's middle, the bend included, [x, y, z] each step to the
  // cone's mouth. Worked out once, when first asked for
  let drgLine = null;
  CF.drogueLine = () => drgLine || (drgLine = (() => { const W = CF.drogueWin(); if (!DRG || W[0] == null) return [];
    const a = (W[0] + W[1]) / 2 * Math.PI / 180, p = cupPos(a), v = cupVel(a, 2 * Math.PI * K.CF_LOW_TURNS);
    const d = drogueCatch({ kind: 'free', x: p[0], y: p[1], vx: v[0], vy: v[1], z: CF_LOW_Z0, vz: 0, nb: 0, i: 0 }); if (!d) return [];
    const z1 = d.path[d.nc][2];
    return d.path.map((q, i) => { const s = i / d.nc, b = s * s * (3 - 2 * s), x = q[0] + d.dx * b, y = q[1] + d.dy * b;
      return [x, y, Math.max(q[2] + (DRG.mouth - z1) * b, Math.hypot(x - DRG.at[0], y - ROOMS[2].y0 - DRG.at[1]) < 46 ? DRG.mouth : 0)]; }); })());
  // drawn in: the flight's own line plus the bend, which grows smoothly from nothing at the cup (it leaves along the arm's motion)
  // to all of it at the nearest pass, there in the hatch's middle; through it, THE CLEAN LAUNCH; on up, as the lit throw
  function hatchFlight(w, F) {
    F.vy += K.G * DT; F.x += F.vx * DT; F.y += F.vy * DT; F.i++;
    const u = Math.min(1, F.i / F.nc), s = u * u * (3 - 2 * u), ds = u < 1 ? 6 * u * (1 - u) / (F.nc * DT) : 0;
    w.x = F.x + F.dx * s; w.y = F.y + F.dy * s; w.vx = F.vx + F.dx * ds; w.vy = F.vy + F.dy * ds; w.cfZ = CF_LOW_Z0;
    if (w.y < w.g.minY) w.g.minY = w.y;
    if (F.i >= F.nc && !F.paid) {
      F.paid = true; w.stats.cfClean = (w.stats.cfClean || 0) + 1;
      score(w, K.CF_CLEAN); note(w, 'Clean launch  ' + fmt(K.CF_CLEAN), 'big'); ev(w, 'clean'); shot(w, 'cfClean');
    }
    if (w.y < -140) graduate(w);
  }
  // one step of a let-go ball's flight, the floor's parts not in its way: 1 when it has come down (on F.fl: 0 the floor, 1 the
  // deck, -1 a roof it has bounced on three times), 2 when something turned it, else 0
  function cfStep(F) {
    const R = K.R, Rm = ROOMS[2], xl = Rm.xl + R, xr = Rm.xr - R, yt = Rm.y0 + 12 + R, fy = Rm.y0 + 999 - R;
    F.vy += K.G * DT; F.vz -= CF_GZ * DT;
    let nx = F.x + F.vx * DT, ny = F.y + F.vy * DT, turned = 0; const nz = F.z + F.vz * DT;
    if (nx < xl) { nx = xl; F.vx = Math.abs(F.vx) * 0.55; turned = 2; } else if (nx > xr) { nx = xr; F.vx = -Math.abs(F.vx) * 0.55; turned = 2; }
    if (ny < yt) { ny = yt; F.vy = Math.abs(F.vy) * 0.55; turned = 2; }
    // the room's foot: over the drain's mouth it goes on down it; elsewhere off the apron
    if (ny > fy) { const M = cfMap(), c = M.cell(nx, fy - 2); if (c >= 0 && M.ok[0][c] === 1) { F.x = nx; F.y = fy - 2; F.z = 0; F.fl = 0; return 1; } ny = fy; F.vy = -Math.abs(F.vy) * 0.55; turned = 2; }
    const here = cfGround(F.x, F.y), there = cfGround(nx, ny);
    if (nz < there.top && there.top > here.top + 0.5) {
      // lower than the top of what it flies at (the gallery's side, the pump room's, the centrifuge's column or pedestal): off it
      const n = there.hub ? (() => { const dx = F.x - CF.hx, dy = F.y - CF.hy, d = Math.hypot(dx, dy) || 1; return [dx / d, dy / d]; })() : polyOut(there.poly, F.x, F.y);
      if (n) { const vn = F.vx * n[0] + F.vy * n[1]; if (vn < 0) { F.vx -= 1.5 * vn * n[0]; F.vy -= 1.5 * vn * n[1]; } }
      // (down beside it while it was turned off it: on the floor where it is)
      if (nz <= here.top && here.fl >= 0) { F.z = here.top; F.fl = here.fl; return 1; }
      F.z = nz; return 2;
    }
    F.x = nx; F.y = ny;
    // over what is shut off from the table (a flipper house: its plastic CF_ROOF high), it bounces on it as on the pump room's
    // roof (the third time it is down there: cfPlan rolls it off)
    if (there.fl === 0 && nz < CF_ROOF && !cfMap().near(nx, ny, 0)) {
      F.z = CF_ROOF; F.vz = Math.abs(F.vz) * 0.3; F.vx *= 0.8; F.vy *= 0.8; F.nb++;
      if (F.nb >= 3 || F.vz < 20) { F.fl = -1; return 1; }
      return 2;
    }
    // lower than the parts of the floor under it (CF_LOWH: a guide's height), it meets them: coming down onto one, it is down
    // on its top (3: cfPlan takes it off, onto the nearest spot a ball can be); beside one, off its side
    if (there.fl >= 0 && nz - there.top < CF_LOWH) {
      if (F.z - there.top >= CF_LOWH && cfClr(nx, ny, there.fl).m < 0) { F.z = nz; F.fl = there.fl; return 3; }
      if (cfHit(F, there.fl)) turned = 2;
    }
    if (nz <= there.top) {
      F.z = there.top;
      if (there.fl >= 0) { F.fl = there.fl; return 1; }
      // the pump room's roof or the pedestal: it bounces on it (the third time, it is down there: cfPlan moves it off)
      F.vz = Math.abs(F.vz) * 0.3; F.vx *= 0.8; F.vy *= 0.8; F.nb++;
      if (F.nb >= 3 || F.vz < 20) { F.fl = -1; return 1; }
      return 2;
    }
    F.z = nz; return turned;
  }
  // how clear a ball at (x, y) is of the parts of floor fl (the game's own walls, posts and flippers at rest, as collide() has
  // them; flaps, one-way gates and doors let it by): the least gap, and the way out of the nearest part
  const CF_LOWH = 24, CF_ROOF = 36;          // (render3d GUIDE_H: a let-go ball whose bottom is lower than this meets the parts; a flipper house's plastic, render3d HS.H + HS.lift)
  function cfClr(x, y, fl) {
    const R = K.R; let m = 1e9, ox = 0, oy = 0;
    const gx0 = Math.max(0, Math.floor((x - R - 8) / CELL)), gx1 = Math.min(GX - 1, Math.floor((x + R + 8) / CELL)), gy0 = Math.max(0, Math.floor((y - R - 8 - GY0) / CELL)), gy1 = Math.min(GY - 1, Math.floor((y + R + 8 - GY0) / CELL));
    for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) { const cl = GRID[gy * GX + gx];
      for (let k = 0; k < cl.length; k++) { const i = cl[k];
        if ((SFL[i] >= 0 && SFL[i] !== fl) || SKIND[i] === GATE || SKIND[i] === ONEWAY || SKIND[i] === DOOR || (SID[i] === SKIRT && !K.SOLID_RAMPS)) continue;
        let t = ((x - SAX[i]) * SDX[i] + (y - SAY[i]) * SDY[i]) / SL2[i]; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const ex = x - SAX[i] - t * SDX[i], ey = y - SAY[i] - t * SDY[i], d = Math.hypot(ex, ey) || 1e-6, c = d - R - SRAD[i];
        if (c < m) { m = c; ox = ex / d; oy = ey / d; } } }
    for (const c of CIRC) { if (c[3] === POSTUP || (c[5] >= 0 && c[5] !== fl) || (c[0] === CF.hx && c[1] === CF.hy) || Math.abs(c[1] - y) > 80) continue;
      const ex = x - c[0], ey = y - c[1], d = Math.hypot(ex, ey) || 1e-6, cc = d - R - c[2]; if (cc < m) { m = cc; ox = ex / d; oy = ey / d; } }
    if (fl === 0) for (const f of FL) { if (f.room !== 2) continue; const ca = Math.cos(f.rest), sa = Math.sin(f.rest);
      let t = ((x - f.px) * ca + (y - f.py) * sa) / f.len; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const ex = x - f.px - ca * f.len * t, ey = y - f.py - sa * f.len * t, d = Math.hypot(ex, ey) || 1e-6, cc = d - R - f.r1 - (f.r2 - f.r1) * t;
      if (cc < m) { m = cc; ox = ex / d; oy = ey / d; } }
    return { m, ox, oy };
  }
  // a let-go ball low among the parts: out of any it is in, its speed into it turned back at half; true if it met one
  function cfHit(F, fl) {
    let hit = false;
    for (let it = 0; it < 4; it++) { const c = cfClr(F.x, F.y, fl); if (c.m >= 0) break;
      F.x -= c.ox * c.m; F.y -= c.oy * c.m; const vn = F.vx * c.ox + F.vy * c.oy; if (vn < 0) { F.vx -= 1.5 * vn * c.ox; F.vy -= 1.5 * vn * c.oy; } hit = true; }
    return hit;
  }
  // the whole way, flown ahead: where it comes down (F.P), from which step its last stretch runs (F.iB, after its last bounce)
  // to which (F.iT), and where it is set down (F.q: the nearest spot a ball can be, the deck's if it came down on the deck;
  // the bend onto it, F.o, is spread over the last stretch)
  function cfPlan(F) {
    const G = Object.assign({}, F), path = [[G.x, G.y, G.z]]; let iB = 0, iT = 0;
    for (let i = 1; i <= Math.round(4 / DT); i++) { const r = cfStep(G); path.push([G.x, G.y, G.z]); if (r === 2) iB = i; if (r === 1 || r === 3) { iT = i; break; } }
    if (!iT) { iT = path.length - 1; G.fl = 0; }
    // (it can be set down where it came down if it is clear of every part there, and in the hall's open floor: a square of the
    // map beside it is one a ball can be set down on)
    const M = cfMap(), ok = G.fl >= 0 && cfClr(G.x, G.y, G.fl).m >= -0.5 && M.near(G.x, G.y, G.fl, true);
    // (else the nearest spot whose bend onto it is never lower than a part while in it, as drawn; failing that, the nearest
    // with no wall between; failing that, the nearest)
    const plan = (q) => { const o = [q[0] - G.x, q[1] - G.y, (q[2] === 1 ? HP.deck : 0) - G.z];
      // (the bend never quicker than 300 a second, nor over less than 0.12 s: it starts earlier if its last stretch is short)
      return { iB: Math.max(0, Math.min(iB, iT - Math.ceil(Math.max(0.12, Math.hypot(o[0], o[1]) / 300) / DT))), iT, o, q }; };
    const fits = (x, y, fl) => { const B = plan([x, y, fl]);
      for (let i = B.iB; i < iT; i++) { const d = cfBend(B, path[i], i), g = cfGround(d[0], d[1]); if (g.fl >= 0 && d[2] - g.top < CF_LOWH && cfClr(d[0], d[1], g.fl).m < -1) return false; }
      return true; };
    const fq = G.fl === 1 ? 1 : 0, q = ok ? [G.x, G.y, G.fl] : cfNearest(G.x, G.y, fq, fits) || cfNearest(G.x, G.y, fq, true) || cfNearest(G.x, G.y, fq) || cfNearest(G.x, G.y);
    return Object.assign(F, plan(q), { P: [G.x, G.y] });
  }
  // where the ball is drawn at step i of its way, the way's own spot there being p: across onto its spot first, down after (the
  // bend's sideways part done by 3/4 of its stretch, its height in the last 2/5 of it, so a ball that came down on a part's top
  // is beside it before it is lower than it)
  function cfBend(B, p, i) {
    const u = i <= B.iB ? 0 : (i - B.iB) / Math.max(1, B.iT - B.iB), u1 = Math.min(1, u / 0.75), s = u1 * u1 * (3 - 2 * u1), u2 = Math.max(0, (u - 0.6) / 0.4);
    return [p[0] + B.o[0] * s, p[1] + B.o[1] * s, Math.max(0, p[2] + B.o[2] * u2 * u2 * (3 - 2 * u2))];
  }
  function cfFlight(w, F) {
    const r = cfStep(F); F.i++;
    if (r === 2) ev(w, 'clank');
    if (F.i >= F.iT) { cfSetDown(w, F, F.q[0], F.q[1], F.q[2], 0.85); return; }
    const d = cfBend(F, [F.x, F.y, F.z], F.i);
    w.x = d[0]; w.y = d[1]; w.vx = F.vx; w.vy = F.vy; w.cfZ = d[2];
    if (w.y < w.g.minY) w.g.minY = w.y;
  }
  function cfSetDown(w, F, x, y, fl, k) {
    [x, y] = cfClear(x, y, fl);
    w.phase = 'play'; w.feed = 0; w.cfLow = false; w.cfFly = null; w.cfZ = 0; w.room = 2;
    w.cfLast = { at: [x, y], fl, bend: F.o ? Math.hypot(F.o[0], F.o[1]) : 0, stretch: F.iT - F.iB, P: F.P };      // (for the tools: the last let-go ball's way down)
    w.stats.cfDowns = (w.stats.cfDowns || 0) + 1; shot(w, 'cfDown'); ev(w, 'clank');
    release(w, x, y, F.vx * k, F.vy * k, fl);
  }
  // what is under a ball in the air at (x, y): the deck (floor 1), the pump room's roof, or the floor; how high its top is
  // there; whether a ball can be set down on it there
  // (inPoly with the outline's numbers laid flat and its box, once: most of a flight is off the deck and the pump)
  const flatOf = new Map(), inPolyB = (x, y, P) => { let b = flatOf.get(P); if (!b) { b = { n: P.length, X: Float64Array.from(P, (q) => q[0]), Y: Float64Array.from(P, (q) => q[1]) }; b.x0 = Math.min(...b.X) - 1e-6; b.x1 = Math.max(...b.X) + 1e-6; b.y0 = Math.min(...b.Y); b.y1 = Math.max(...b.Y); flatOf.set(P, b); }
    if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1) return false; const { n, X, Y } = b; let c = false;
    for (let i = 0, j = n - 1; i < n; j = i++) if ((Y[i] > y) !== (Y[j] > y) && x < ((X[j] - X[i]) * (y - Y[i])) / (Y[j] - Y[i]) + X[i]) c = !c; return c; };
  function cfGround(x, y) {
    const M = cfMap(), c = M.cell(x, y), dh = Math.hypot(x - CF.hx, y - CF.hy);
    // the centrifuge's column, up to its arm, and its pedestal (render3d CFH: the column to beam0 - 4, the pedestal ped)
    if (dh < 17 + K.R) return { fl: -1, top: 124, land: false, block: true, hub: true };
    if (dh < CF.hubR + K.R) return { fl: -1, top: 36, land: false, block: true, hub: true };
    if (inPolyB(x, y, HALL.deckPoly)) return { fl: 1, top: HP.deck, land: c >= 0 && M.ok[1][c] === 1, block: true, poly: HALL.deckPoly };
    if (inPolyB(x, y, HALL.pump)) return { fl: -1, top: CF_PUMP_H, land: false, block: true, poly: HALL.pump };
    return { fl: 0, top: 0, land: c >= 0 && M.ok[0][c] === 1, block: false };
  }
  // the spot, moved out from any wall or post of its floor it is within 0.5 of (a few units at most: the map's square is 4)
  function cfClear(x, y, fl) {
    for (let it = 0; it < 6; it++) {
      let m = 0.5, nx = 0, ny = 0;
      const gx = Math.floor(x / CELL), gy = Math.floor((y - GY0) / CELL);
      const cl = gx >= 0 && gx < GX && gy >= 0 && gy < GY ? GRID[gy * GX + gx] : [];
      for (let k = 0; k < cl.length; k++) { const s = cl[k]; if (SFL[s] >= 0 && SFL[s] !== fl) continue;
        let t = ((x - SAX[s]) * SDX[s] + (y - SAY[s]) * SDY[s]) / SL2[s]; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = x - SAX[s] - t * SDX[s], dy = y - SAY[s] - t * SDY[s], l = Math.hypot(dx, dy) || 1e-6, c = l - K.R - SRAD[s];
        if (c < m) { m = c; nx = dx / l; ny = dy / l; } }
      for (const c of CIRC) { if (c[3] === POSTUP || (c[5] >= 0 && c[5] !== fl) || Math.abs(c[1] - y) > 60) continue; const dx = x - c[0], dy = y - c[1], l = Math.hypot(dx, dy) || 1e-6, cc = l - K.R - c[2]; if (cc < m) { m = cc; nx = dx / l; ny = dy / l; } }
      if (m >= 0.5) break;
      x += nx * (0.5 - m + 0.05); y += ny * (0.5 - m + 0.05);
    }
    return [x, y];
  }
  // the outline's nearest side to (x, y), the way out to (x, y)
  const polyOut = (P, x, y) => { let bd = 1e9, n = null;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], ex = b[0] - a[0], ey = b[1] - a[1], l2 = ex * ex + ey * ey || 1e-9;
      let t = ((x - a[0]) * ex + (y - a[1]) * ey) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; const dx = x - a[0] - ex * t, dy = y - a[1] - ey * t, d = Math.hypot(dx, dy);
      if (d < bd) { bd = d; n = d > 1e-6 ? [dx / d, dy / d] : null; } }
    return n; };
  // WHERE A BALL CAN BE SET DOWN: a 4-unit grid over the hall, per floor: the squares whose middle a ball fits on (clear by 1 of
  // every wall and post of that floor and, on the floor, of the flippers at rest, as they are while the ball flies; and not in
  // the low ends of the G-lane and the simulator's ramp, as a ball set down there would be in a ramp) and joined to the open
  // table: filled from the floor's middle (on the deck, from the G-lane's landing) through every square a ball fits through,
  // past a flap or a one-way gate, or squeezed by 3 where an inlane meets its flipper. Made once, when it is first needed
  const CF_MAP = { g: 4, ok: null };
  function cfMap() {
    const M = CF_MAP; if (M.ok) return M;
    const g = M.g, Rm = ROOMS[2], X0 = Rm.xl, Y0 = Rm.y0 + 12, nx = Math.floor((Rm.xr - X0) / g), ny = Math.floor(988 / g);
    Object.assign(M, { X0, Y0, nx, ny });
    M.cell = (x, y) => { const i = Math.floor((x - X0) / g), j = Math.floor((y - Y0) / g); return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i; };
    const circs = CIRC.filter((c) => c[1] > Y0 - 80 && c[1] < Y0 + 1080 && c[3] !== POSTUP);      // (the centre post: down, but while earned)
    const flips = FL.filter((f) => f.room === 2).map((f) => [f.px, f.py, Math.cos(f.rest), Math.sin(f.rest), f.len, f.r1, f.r2]);
    M.ok = [0, 1].map((fl) => {
      const a = new Uint8Array(nx * ny);
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        const x = X0 + (i + 0.5) * g, y = Y0 + (j + 0.5) * g, deck = inPoly(x, y, HALL.deckPoly);
        if (fl === 1 ? !deck : deck || inPoly(x, y, HALL.pump)) continue;
        const gx = Math.floor(x / CELL), gy = Math.floor((y - GY0) / CELL);
        if (gx < 0 || gx >= GX || gy < 0 || gy >= GY) continue;
        const cl = GRID[gy * GX + gx]; let cm = 1e9, gm = 1e9;
        for (let k = 0; k < cl.length; k++) { const s = cl[k]; if (SFL[s] >= 0 && SFL[s] !== fl) continue;
          let t = ((x - SAX[s]) * SDX[s] + (y - SAY[s]) * SDY[s]) / SL2[s]; t = t < 0 ? 0 : t > 1 ? 1 : t;
          const c = Math.hypot(x - SAX[s] - t * SDX[s], y - SAY[s] - t * SDY[s]) - K.R - SRAD[s];
          if (SKIND[s] === GATE || SKIND[s] === ONEWAY || SKIND[s] === DOOR) gm = Math.min(gm, c); else cm = Math.min(cm, c); }
        for (let k = 0; k < circs.length; k++) { const c = circs[k]; if (c[5] >= 0 && c[5] !== fl) continue; cm = Math.min(cm, Math.hypot(x - c[0], y - c[1]) - K.R - c[2]); }
        if (fl === 0) for (const [px, py, ca, sa, len, r1, r2] of flips) { let t = ((x - px) * ca + (y - py) * sa) / len; t = t < 0 ? 0 : t > 1 ? 1 : t;
          cm = Math.min(cm, Math.hypot(x - px - ca * len * t, y - py - sa * len * t) - K.R - r1 - (r2 - r1) * t); }
        // (1: a ball can be set down here; 2: it can only pass; the fill goes through both)
        a[j * nx + i] = cm >= 1 && gm >= 1 ? 1 : cm >= -3 ? 2 : 0;
      }
      if (fl === 0) {
        const stamp = (x, y, r) => { for (let j = Math.max(0, Math.floor((y - r - Y0) / g)); j <= Math.min(ny - 1, Math.floor((y + r - Y0) / g)); j++)
          for (let i = Math.max(0, Math.floor((x - r - X0) / g)); i <= Math.min(nx - 1, Math.floor((x + r - X0) / g)); i++) if (Math.hypot(X0 + (i + 0.5) * g - x, Y0 + (j + 0.5) * g - y) < r) a[j * nx + i] = 0; };
        for (const r of [LOOP, SIMR]) for (let s = 0; s <= r.L; s += 3) { const q = railPos(r, s); if (q[2] < 36) stamp(q[0], q[1], 28); }
      }
      const out = new Uint8Array(nx * ny), seed = fl === 0 ? M.cell(250, Rm.y0 + 640) : M.cell(404, Rm.y0 + 52);
      if (seed < 0 || !a[seed]) return out;
      const q = [seed]; out[seed] = 1;
      while (q.length) { const c = q.pop(), i = c % nx, j = (c - i) / nx;
        if (i > 0 && a[c - 1] && !out[c - 1]) { out[c - 1] = 1; q.push(c - 1); }
        if (i < nx - 1 && a[c + 1] && !out[c + 1]) { out[c + 1] = 1; q.push(c + 1); }
        if (j > 0 && a[c - nx] && !out[c - nx]) { out[c - nx] = 1; q.push(c - nx); }
        if (j < ny - 1 && a[c + nx] && !out[c + nx]) { out[c + nx] = 1; q.push(c + nx); } }
      // (out: 1 a ball can be set down here, 2 it can only pass; 0: shut off from the table, under a roof or in a part)
      for (let c = 0; c < nx * ny; c++) if (out[c] && a[c] !== 1) out[c] = 2;
      return out;
    });
    // (a square beside (x, y) is open table on floor fl: set-down ones only if `set`)
    M.near = (x, y, fl, set) => { for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const c = M.cell(x + di * g, y + dj * g); if (c >= 0 && (set ? M.ok[fl][c] === 1 : M.ok[fl][c])) return true; } return false; };
    return M;
  }
  function cfNearest(x, y, only, seen) {
    const M = cfMap(), g = M.g, i0 = Math.max(0, Math.min(M.nx - 1, Math.floor((x - M.X0) / g))), j0 = Math.max(0, Math.min(M.ny - 1, Math.floor((y - M.Y0) / g)));
    let best = null, bd = 1e9;
    for (let rr = 0; rr <= 40 && !best; rr++) for (let j = j0 - rr; j <= j0 + rr; j++) for (let i = i0 - rr; i <= i0 + rr; i++) {
      if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== rr || i < 0 || j < 0 || i >= M.nx || j >= M.ny) continue;
      const c = j * M.nx + i, px = M.X0 + (i + 0.5) * g, py = M.Y0 + (j + 0.5) * g, d = Math.hypot(px - x, py - y);
      for (const fl of [0, 1]) if ((only == null || only < 0 || only === fl) && M.ok[fl][c] === 1 && d < bd && (!seen || (typeof seen === 'function' ? seen(px, py, fl) : cfSees(x, y, px, py, fl)))) { bd = d; best = [px, py, fl]; } }
    return best;
  }
  // no wall of the floor between the two spots (a let-go ball's bend onto its spot passes through none)
  // (the walls and posts the ball at (ax, ay) is touching or on are not counted: the part it came down on)
  function cfSees(ax, ay, bx, by, fl) {
    const x0 = Math.floor((Math.min(ax, bx) - 2) / CELL), x1 = Math.floor((Math.max(ax, bx) + 2) / CELL), y0 = Math.floor((Math.min(ay, by) - 2 - GY0) / CELL), y1 = Math.floor((Math.max(ay, by) + 2 - GY0) / CELL);
    for (let gy = Math.max(0, y0); gy <= Math.min(GY - 1, y1); gy++) for (let gx = Math.max(0, x0); gx <= Math.min(GX - 1, x1); gx++) { const cl = GRID[gy * GX + gx];
      for (let k = 0; k < cl.length; k++) { const s = cl[k]; if (SFL[s] >= 0 && SFL[s] !== fl) continue;
        { let t = ((ax - SAX[s]) * SDX[s] + (ay - SAY[s]) * SDY[s]) / SL2[s]; t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(ax - SAX[s] - t * SDX[s], ay - SAY[s] - t * SDY[s]) < K.R + SRAD[s]) continue; }
        const cx = SAX[s], cy = SAY[s], ex = SDX[s], ey = SDY[s], dx = bx - ax, dy = by - ay, d = dx * ey - dy * ex; if (Math.abs(d) < 1e-9) continue;
        const t = ((cx - ax) * ey - (cy - ay) * ex) / d, u = ((cx - ax) * dy - (cy - ay) * dx) / d; if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return false; } }
    for (const c of CIRC) { if (c[3] === POSTUP || (c[5] >= 0 && c[5] !== fl) || Math.abs(c[1] - ay) > 120 || Math.hypot(ax - c[0], ay - c[1]) < K.R + c[2]) continue; const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy || 1e-9; let t = ((c[0] - ax) * dx + (c[1] - ay) * dy) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t; if (Math.hypot(ax + dx * t - c[0], ay + dy * t - c[1]) < c[2]) return false; }
    return true;
  }


  // ---------- sensors ----------
  function crossed(ax, ay, bx, by, x0, y0, x1, y1) {
    const c0 = (bx - ax) * (y0 - ay) - (by - ay) * (x0 - ax), c1 = (bx - ax) * (y1 - ay) - (by - ay) * (x1 - ax);
    if ((c0 > 0) === (c1 > 0)) return 0;
    const t = ((x1 - ax) * (bx - ax) + (y1 - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2);
    if (t < 0 || t > 1) return 0;
    return c1 > 0 ? 1 : -1;
  }
  function sensors(w) {
    // the rail mouths: in the right way, and it rides
    for (const r of RAMPS_SENSE) {
      const gt = r.gate;
      if (Math.abs(w.y - r.Y[0]) > 60) continue;
      if ((r.fl0 || 0) !== w.fl) continue;                  // (a mouth on the other floor)
      if (r === RAMP_G && !GP.div && !gateOpen(w)) continue;          // the gym's gate stands across this mouth (gym-div: none)
      if (r === CHAN && !gateOpen(w)) continue;                       // (junction-organic: and across the left ramp's)
      if (r === RAMP_P && !hatchOpen(w)) continue;         // and the tank's hatch under this one
      if (r === LOAD && !hallOpen(w)) continue;            // and the hall's gate across the loading ramp
      if (r.rk >= 0 && !rocketOpen(w, r.rk)) continue;      // and the rocket's across theirs
      if (r === PORT7 && !portOpen7(w)) continue;           // (pass G) the station's iris shut across the sunk port's mouth
      // (a preGate mouth, the LOX line's: the ball as it was before this step's collisions, so a wall's end just past the line
      // can not turn back a ball that crossed it)
      const pre = r.preGate && w.qx != null, x1 = pre ? w.qx : w.x, y1 = pre ? w.qy : w.y;
      const c = crossed(gt[0][0], gt[0][1], gt[1][0], gt[1][1], w.px, w.py, x1, y1);
      if (!c) continue;
      const vin = (pre ? w.qvx : w.vx) * r.t0[0] + (pre ? w.qvy : w.vy) * r.t0[1];
      // (a ball that just rolled back out does not ride again at once; but a solid ramp's mouth is its only way in, so
      // there it rides: on the table it would be inside the ramp)
      // (gym-div: the track's chute too: walled from its mouth, a ball inside its mouth is in the chute)
      if (vin > 0 && (w.gateCool !== r.id || (r.solid && K.SOLID_RAMPS) || (GP.div && r === TRACK))) {
        if (r === RAMP_F) w.g.E.fuelPumped = pumpOn(w);
        enterRail(w, r, vin);
        // the tank's start shot: the chain has it, and the mission menu opens while it climbs
        if (r === HOIST) { score(w, 1000); shot(w, 'hoistIn'); w.hoistHold = -1; w.hoistDone = false; w.hoistIn = w.t; }
        if (r === TRACK) { w.lapFull = true; w.rlat = GP.div ? (w.x - r.X[0]) * r.t0[1] - (w.y - r.Y[0]) * r.t0[0] : 0; score(w, 1000); shot(w, 'trackIn'); }
        if (r === RAMP_G && GP.div) shot(w, 'climbIn');
        if (r === CHAN) { shot(w, 'chanIn'); ev(w, 'rope'); }
        if (r === SIMR) { w.simHold = -1; w.simDone = false; shot(w, 'simIn'); }
        if (r === PUMP) { w.pumpHold = -1; w.pumpDone = false; shot(w, 'pumpIn'); }
        if (r === RAMP_O) { w.kickHold = -1; w.kickDone = false; shot(w, 'orbitIn'); }
        if (r === RAMP_T || r.kicker) { w.feedHold = -1; w.feedDone = false; shot(w, r.kicker ? r.kicker.in : 'chuteIn'); }
        // (the crew couch: carried in along the line it crossed the mouth on, LIFE.lat)
        if (r === LIFE) { const nx = r.t0[1], ny = -r.t0[0]; w.rlat = (w.x - r.X[0]) * nx + (w.y - r.Y[0]) * ny; w.rlm = Math.max(-0.4, Math.min(0.4, (w.vx * nx + w.vy * ny) / Math.max(1, vin))); const p = railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; lifeLat(w, p[3]); }
        if (r === RAMP_F && r.ease) w.rlat = (w.x - r.X[0]) * r.t0[1] - (w.y - r.Y[0]) * r.t0[0];
        if (r === PORT7) w.rlat = w.x - r.X[0];      // (pass G: where across the mouth it came, eased to the middle as it rolls in)
        if (TUBES.includes(r)) shot(w, 'tube' + r.chute);      // (pool-div: the chutes keep the tubes' shot names, tube0 the air line, tube1 the escape) (lacerta-div: TUBES, not any rail with a .chute: trio-div's feed chute and G-lane carry .chute = true)
        return true;
      }
      if (vin < 0) w.gateCool = -1;
    }
    if (w.gateCool >= 0) { const r = RAILS[w.gateCool]; if (Math.hypot(w.x - r.X[0], w.y - r.Y[0]) > 40) w.gateCool = -1; }
    // (gym-div) the gym's deck: through the gap at its lowest corner, down the ladder lane
    if (GP.div && w.room === 0 && w.fl === 1 && w.vy > 0) { const [a, b] = GYM.gap; if (crossed(a[0], a[1], b[0], b[1], w.px, w.py, w.x, w.y)) { enterRail(w, LADDER, Math.max(60, w.vy)); w.stats.ladders++; shot(w, 'ladder'); ev(w, 'rail'); return true; } }
    // the fuel tanks' deck: over the spillway's edge, down its chute
    // (REBUILD: the spill line is the lane's head and the weir down its inner side; the ball goes down from where it crossed)
    if (w.room === 4 && w.fl === 1) { const T = TNK.spill; for (let k = 1; k < T.length; k++) { const a = T[k - 1], b = T[k];
      if (crossed(a[0], a[1], b[0], b[1], w.px, w.py, w.x, w.y) === -1) { enterRail(w, SPILLW, K.SPILL_V); w.rs_ = Math.max(0.5, railNear(SPILLW, w.x, w.y)); return true; } } }
    // (pass 3.1) THE PIT is a pocket: a ball that slows to a stop anywhere inside it (in the drawing its floor is a bowl below the
    // kicker) is taken by the kicker as if it had rolled in; one it has just kicked out and that fell back is kicked again, unpaid
    if (GP.v31 && LAP_K >= 0 && w.room === 0 && w.fl === 0 && w.hold < 0 && w.rail < 0) {
      const s = SAUCERS[LAP_K];
      if (Math.hypot(w.vx, w.vy) < 70 && inPoly(w.x, w.y, GP.v31.pitW)) { w.pitRest = (w.pitRest || 0) + DT;
        if (w.pitRest > 0.2) { w.pitRest = 0; const again = w.relS === s.i && w.t - w.relST < 3; w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole');
          if (!again) { shot(w, 'pit'); const g = w.g; g.lap = (g.lap || 0) + 1; if (g.lap >= 3) { g.lap = 0; g.laps3 = (g.laps3 || 0) + 1; score(w, 4 * K.PIT_PTS); note(w, 'Three laps  ' + fmt(4 * K.PIT_PTS), 'big'); } else { score(w, K.PIT_PTS); note(w, 'Lap ' + g.lap + '  ' + fmt(K.PIT_PTS), 'score'); } }
          return true; } } else w.pitRest = 0;
    }
    // saucers: a lit canister or the simulator capsule takes the ball
    for (const s of SAUCERS) {
      const lip = s.lip && Math.abs(w.x - s.x) < s.lip[0] && w.y > s.y && w.y < s.y + s.lip[1];      // (the tank's airlock: a ball against its lit ring is in)
      if (!lip && (Math.abs(w.y - s.y) > s.cap || Math.abs(w.x - s.x) > s.cap)) continue;
      if ((s.fl || 0) !== w.fl) continue;
      if (!lip && Math.hypot(w.x - s.x, w.y - s.y) >= s.cap) continue;
      // (a cup faces down and takes a ball shot up into it; the tank's dive hole and outlets take a ball from any side)
      if (s.kind === 'clip') continue;                      // (the capsule's checklist: only its ramp puts the ball in it)
      if (s.kind === 'drogue') continue;                    // (the hall's drogue: only the centrifuge's let-go puts the ball in it)
      if (s.kind === 'st7') { if (!s.sink && w.vy > -40) continue; if (w.relS === s.i && w.t - w.relST < 0.6) continue;
        if (w.mb && w.mb.some((b) => b.hold === s.i)) continue;      // (build 3, the docking: one ball in a hole at a time)
        w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); if (s.name === 'airlock hatch') { shot(w, 'airlock7'); st7Airlock(w); } return true; }
      const sink = (s.kind === 'locker' && K.LOCKER_SINK && Math.hypot(w.vx, w.vy) < K.LOCKER_SINK) || s.kind === 'hole' || s.kind === 'outlet' || s.kind === 'watch' || s.kind === 'stack' || s.kind === 'valve' || s.kind === 'vent5' || s.kind === 'rope' || s.kind === 'pit' || s.kind === 'cfcup' || s.kind === 'dport' || (s.kind === 'can' && s.room === 5);      // (the capsule's canister: its alcove is its only way in; the gym's rope kicker: the deck's lowest corner)
      if (!sink && !lip && w.vy > -40 && !(s.booth && Math.hypot(w.vx, w.vy) < 200)) continue;
      if (s.kind === 'pit' && Math.hypot(w.vx, w.vy) > K.PIT_V) continue;      // (the flame pit: a hard shot flies over)
      if (s.kind === 'hatch' && !(w.loxT != null && w.t - w.loxT < K.HATCH_OPEN_T)) continue;      // (the dome hatch: shut but to the LOX line's ball)
      if (s.kind === 'hole' && Math.hypot(w.vx, w.vy) > K.DIVE_MAX) continue;
      if (s.kind === 'valve' && Math.hypot(w.vx, w.vy) > K.SINK_V) continue;      // (the fuel tanks' sinkhole: a hard shot flies over)
      if (s.kind === 'dport' && Math.hypot(w.vx, w.vy) > CP.trio.dport.vmax) continue;      // (the capsule's docking port: so too)
      if (w.relS === s.i && w.t - w.relST < 0.6) continue;     // the ball it has just let out does not drop straight back in
      // THE TANK's (2026-12-01): the dive hole drops the ball into the glass tank; an outlet takes it into the drain pipe; the
      // airlock holds it, then floods (stepHold); the booth is a mission part
      if (s.kind === 'hole') { w.x = s.x; w.y = s.y; score(w, 2500); shot(w, 'dive'); ev(w, 'hole'); note(w, 'Dive  2,500', 'score'); enterRail(w, DIVE, 60); mis(w, 1, 'dive'); return true; }
      if (s.kind === 'outlet') { w.x = s.x; w.y = s.y; ev(w, 'hole'); shot(w, 'outlet'); enterRail(w, PIPES[s.side], K.PIPE_V); return true; }
      if (s.kind === 'watch') { toWatch(w, false); return true; }
      // (gym-div) THE ROPE's KICKER: lit, the climber takes the ball; dark, it pays and kicks it back up the deck, once a visit
      if (s.kind === 'rope') {
        const lit = gateOpen(w); if (!lit && w.ropeUsed) continue;
        w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole');
        if (lit) { shot(w, 'rope'); w.stats.ropes++; } else { w.ropeUsed = true; shot(w, 'ropeKick'); w.stats.ropeKicks++; score(w, 1000); note(w, 'The rope  1,000', 'score'); }
        return true;
      }
      // (pass 3.1) THE PIT: it takes the ball, runs a lap (LAP 1, 2, 3: the third pays four laps and starts the count again)
      if (s.kind === 'lap') {
        w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); w.stats.E.pit = (w.stats.E.pit || 0) + 1; shot(w, 'pit');
        const g = w.g; g.lap = (g.lap || 0) + 1;
        if (g.lap >= 3) { g.lap = 0; g.laps3 = (g.laps3 || 0) + 1; score(w, 4 * K.PIT_PTS); note(w, 'Three laps  ' + fmt(4 * K.PIT_PTS), 'big'); }
        else { score(w, K.PIT_PTS); note(w, 'Lap ' + g.lap + '  ' + fmt(K.PIT_PTS), 'score'); }
        // (VP28: the gym's hardest shot, a few thousandths of a second wide: it finishes the running step, but for the way up)
        const st = misStep(w, 0); if (g.M[0].two && st && st.part !== 'up') { note(w, 'The pocket: step finished', 'big'); stepDone(w, 0); }
        return true;
      }
      // (gym-div) THE LOCKER: it takes a ball shot up into it and passes it under the floor to the deck
      if (s.kind === 'locker') {
        w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); w.stats.lockers++;
        score(w, K.LOCKER_PTS); shot(w, 'locker'); note(w, 'Locker  ' + fmt(K.LOCKER_PTS), 'score'); mis(w, 0, 'locker');
        return true;
      }
      // THE FUEL TANKS' DRAIN VALVE (2026-12-02): it holds the ball a moment, then the drain line takes it
      if (s.kind === 'valve') { w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; valveIn(w); return true; }
      // THE ENGINES' VENT STACK (2026-12-02): the hole at its foot; lit, the vent gives air as it always did; its kicker then
      // lifts the ball up onto the skirt (stepHold)
      if (s.kind === 'stack') { w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); score(w, 2500); shot(w, 'stack'); ventE(w, 1);
        if (K.ENG_MIS) { mis(w, 3, 'stack'); if (w.g.igniteAt < 0) openMenu(w, 3); acceptMis(w, 3); }      // (engines-1 model: the missions' start shot)
        return true; }
      // (pad-div) THE DOME HATCH: it takes the ball lit or not; THE FLAME PIT: the missions' start shot too, as the stack is
      if (s.kind === 'hatch') { w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; w.hatchUp = loxUp(w); ev(w, 'hole'); w.stats.E.hatch = (w.stats.E.hatch || 0) + 1;
        if (w.loxT == null || w.t - w.loxT > K.HATCH_OPEN_T) w.stats.E.hatchFree = (w.stats.E.hatchFree || 0) + 1;
        if (!w.hatchUp) { score(w, 2500); shot(w, 'hatch'); note(w, 'Dome hatch  2,500', 'score'); }
        return true; }
      if (s.kind === 'pit') { w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); score(w, 2500); shot(w, 'pit'); w.stats.E.pit = (w.stats.E.pit || 0) + 1;
        if (K.ENG_MIS && w.g.igniteAt < 0) { if (w.g.M[3].two || !openMenu(w, 3)) note(w, 'Flame pit  2,500', 'score'); } else note(w, 'Flame pit  2,500', 'score');
        return true; }
      // the gym's canister, resting: it takes the ball all the same when it is Circuit's part (it gives no air then)
      if (s.kind === 'can' && s.room === 0 && !canLit(w, s.i)) { const st = misStep(w, 0); if (st && st.part === 'can') { w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); score(w, 1000); shot(w, 'can'); mis(w, 0, 'can'); return true; } }
      if (s.kind === 'airlock') {
        w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; w.canT[s.i] = w.t; ev(w, 'hole');
        score(w, 2500); shot(w, 'airlock'); note(w, 'Airlock  2,500', 'score'); if (w.g.M[1].run >= 0) mis(w, 1, 'airlock'); else acceptMis(w, 1);
        return true;
      }
      // the control booth (the tank's canister): it takes the ball even resting, for Spacewalk repair's last part
      if (s.booth && !canLit(w, s.i)) {
        w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole');
        score(w, 5000); shot(w, 'booth'); note(w, 'Control room  5,000', 'score'); mis(w, 1, 'control');
        return true;
      }
      // THE SIM HALL's centrifuge cup (trio-div): it holds the ball; lit, for the cup (stepHold), resting, a moment
      if (s.kind === 'cfcup') { w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); score(w, 2500); w.stats.cfHoles = (w.stats.cfHoles || 0) + 1;
        if (hallOpen(w) && !GUP) { shot(w, 'cfIn'); note(w, 'Centrifuge cup: hold on', 'big'); } else shot(w, 'cfHole');
        return true; }
      // THE CAPSULE's DOCKING PORT (trio-div): it holds the ball a moment, then its kicker fires it up the left orbit (stepHold)
      if (s.kind === 'dport') { w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); dockPort(w); return true; }
      // THE CAPSULE's vent (2026-12-02): the bay's way down, a hole in its corner onto the wire to the right inlane
      if (s.kind === 'vent5') { w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); score(w, 1000); shot(w, 'vent5'); w.stats.vents5++; return true; }
      // the capsule's canister: it takes the ball lit or resting (Life support's last part, its extra ball); air only lit
      if (s.kind === 'can' && s.room === 5) {
        const g = w.g, C = g.C, lit = canLit(w, s.i); w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; ev(w, 'hole'); shot(w, 'can'); score(w, 1000); mis(w, 5, 'can');
        if (C.extraLit) { C.extraLit = false; C.extraGot = true; g.balls++; w.stats.extraBalls++; score(w, 25000); note(w, 'Extra ball', 'big'); ev(w, 'extra'); }
        if (lit && g.o2 < K.O2_MAX - 1) { w.canT[s.i] = w.t; refill(w, s); }
        return true;
      }
      const xb = s.room === 3 && w.g.E.extraLit;          // the engines' canister, with the fuel line's extra ball lit
      if (s.kind === 'can' && !canLit(w, s.i) && !xb) continue;
      if (s.kind === 'scoop' && w.t - w.canT[s.i] < 1.5) continue;
      const lit = s.kind !== 'can' || canLit(w, s.i);      // (a resting canister that takes the ball for its extra ball keeps resting)
      w.hold = s.i; w.holdT = 0; w.x = s.x; w.y = s.y; w.vx = w.vy = 0; if (lit) w.canT[s.i] = w.t; ev(w, 'hole');
      if (xb) { const g = w.g; g.E.extraLit = false; g.E.extraGot = true; g.balls++; w.stats.extraBalls++; w.stats.E.extra++; score(w, 25000); note(w, 'Extra ball', 'big'); ev(w, 'extra'); }
      if (s.booth) mis(w, 1, 'control');
      if (s.kind === 'can' && s.room === 0) mis(w, 0, 'can');
      if (s.kind === 'can' && lit) { refill(w, s); score(w, 1000); shot(w, 'can'); }
      else if (s.kind === 'can') shot(w, 'can');
      // the simulator: the hall's start shot (its menu opens while it holds the ball)
      else { w.stats.scoops++; score(w, 5000); shot(w, 'scoop'); w.g.simRuns++; if (!openMenu(w, 2)) note(w, 'Simulator  5,000', 'score'); }
      return true;
    }
    // the top lanes (gym and pool), the inlanes and the outlanes of the ball's room
    for (let q = 0; q < LANES.length; q++) { const Ln = LANES[q]; if (Ln.room !== w.room || (Ln.fl || 0) !== w.fl || Ln.gaps || Ln.ride) continue; for (let i = 0; i < Ln.x.length; i++) if (rollover(w, Ln.k0 + i, Ln.x[i], Array.isArray(Ln.y) ? Ln.y[i] : Ln.y, 14)) { if (Ln.deck) passLaneD(w, i); else passLane(w, i, Ln.room, Ln.key); } }
    for (let k = 0; k < INLANES.length; k++) { const I = INLANES[k]; if (I.room === w.room && w.fl === 0 && rollover(w, 8 + k, I.x, I.y, 16)) { score(w, 1000); ev(w, 'lane'); shot(w, 'inlane'); } }
    for (let k = 0; k < OUTLANES.length; k++) { const O = OUTLANES[k]; if (O.room === w.room && rollover(w, 24 + k, O.x, O.y, 18)) { score(w, 500); ev(w, 'lane'); shot(w, 'outlane'); } }
    // THE TRAPDOORS (K.TRAPDOOR): a used kickback's trapdoor stands open, and a ball coming down its outlane (not one going up
    // it) drops through it as its middle passes over the hole's top edge (8 in). Below the hole, at the kicker, a ball there is
    // taken by it as well (the hole's foot is the kicker's line, K.TRAP_Y)
    if (K.TRAPDOOR && w.fl === 0 && w.vy > -50) for (let k = 0; k < TRAPS.length; k++) {
      const T = TRAPS[k];
      if (T.room === w.room && w.y > T.y0 + 8 && w.y < T.y1 + 45 && w.x > T.x0 - 6 && w.x < T.x1 + 6 && !kbReady(w, k)) { trapIn(w, k); return true; }
    }
    // the kickbacks at the outlanes' feet: always ready in the training centre, they throw the ball back up the outlane
    // and in. In a kit room a kickback is earned: armed, it fires once and is used up; not armed, the outlane loses the ball.
    for (let k = 0; k < KICKS.length; k++) {
      const Q = KICKS[k];
      if (Q.room === w.room && w.y > Q.y && w.x > Q.x0 && w.x < Q.x1 && w.vy > -50) {
        // (lacerta-div: every room's rule is KB's: the kit rooms', the tank's (pool-div: ready as the ball comes up into the tank,
        // not ready its outlane drops the ball down the drain chute to the gym) and the gym's (gym-div: not ready, it is lost))
        const P = kbPair(w, Q.room);
        if (P) { if (!P[Q.side]) { KB[Q.room].miss(w, Q.side); return true; } P[Q.side] = 0; KB[Q.room].fire(w, Q.side); }
        w.kickT[k] = w.t; w.stats.kicks = (w.stats.kicks || 0) + 1;
        // (2026-12-09, the owner's note 3: "when the ball enters here, the player loses the ball even when it enters for the
        // first time". In the fuel tanks the ball weighs 1.3 (the first stage burns), and on the launch pad after liftoff too.
        // There the kick, 640, lifted it only to y 737-750, short of the rubber deflector over the outlane (its underside is
        // what throws a kicked ball across into the room): it went straight up, fell straight back into the same outlane, its
        // kickback now used, and was lost; 11 of 120 balls came back (fixes/kb/kbmeasure.js). Kicked sqrt(weight) harder, a
        // ball rises as high as at 1 g, strikes the deflector as it does in the hall and on the pad, and comes down on an
        // inlane or a flipper. Only a heavier ball: the capsule's lighter one (0.6) keeps the kick its room was built with)
        // (Q.kv: a kicker's own speed where its room needs one, the gym's left; Q.kvx its own sideways speed, none yet)
        const kv = (Q.kv || K.KB_V) * (K.KB_WEIGHT ? Math.sqrt(Math.max(1, weight(w))) : 1);
        w.x = Q.x; w.y = Q.y; w.vx = (Q.side === 0 ? 1 : -1) * (Q.kvx != null ? Q.kvx : K.KICK_VX) * jit(w, 0.3); w.vy = -kv * jit(w, 0.05);
        w.ax = w.x; w.ay = w.y; w.at = w.t; score(w, 100); ev(w, 'kick'); shot(w, 'kick');
        return true;
      }
    }
    return false;
  }
  // (pool-div) an outlane whose kickback is not ready: the ball goes under the apron and on down the drain chute to the gym
  function tankOut(w, side) {
    w.stats.tkOuts = (w.stats.tkOuts || 0) + 1; shot(w, 'outDrain'); ev(w, 'drain');
    w.x = 300; w.y = ROOMS[1].y0 + 1004; w.vx = (side ? -1 : 1) * 20; w.vy = 260; w.fl = 0; w.ax = w.x; w.ay = w.y; w.at = w.t;
  }
  // THE TRAPDOORS: the ball drops into trapdoor k's hole. It is drawn sinking (TRAP_SINK s, eased to the hole's middle), then
  // goes on under the floor to the room below (TRAPS[k].rail) or, where there is none, is the drain (its room's KB miss: the
  // gym loses it; the rocket's rooms drain it, a new ball's ball save still holding it there)
  function trapIn(w, k) {
    const T = TRAPS[k]; w.trap = k; w.trapT = 0; w.trapX = w.x; w.trapY = w.y; w.vx = w.vy = 0; w.z = 0;
    w.stats.trapDrops = (w.stats.trapDrops || 0) + 1; ev(w, 'trap'); shot(w, 'trapdoor');
    if (T.room === 1) w.stats.tkOuts = (w.stats.tkOuts || 0) + 1;      // (the tank's outlane, as tankOut counted it)
  }
  function stepTrap(w) {
    const T = TRAPS[w.trap], q = Math.min(1, (w.trapT += DT) / K.TRAP_SINK), m = Math.min(1, q * 1.8), e = m * m * (3 - 2 * m);
    w.x = w.px = w.trapX + (T.cx - w.trapX) * e; w.y = w.py = w.trapY + (T.cy - w.trapY) * e; w.z = -(2 * K.R + 4) * q * q;
    if (q < 1) return;
    w.trap = -1; w.ax = w.x; w.ay = w.y; w.at = w.t;
    if (T.rail) { enterRail(w, T.rail, K.TRAP_V); w.rs_ = 0; w.x = T.rail.X[0]; w.y = T.rail.Y[0]; w.z = T.rail.Z[0]; return; }
    w.z = 0; KB[T.room].miss(w, T.side);
  }
  // A rollover fires once as the ball's centre comes within `cap` of it, and re-arms once it has moved away (climb's).
  function rollover(w, k, x, y, cap) {
    const d2 = (w.x - x) ** 2 + (w.y - y) ** 2;
    if (w.roll[k]) { if (d2 > (cap + 10) ** 2) w.roll[k] = 0; return false; }
    if (d2 < cap * cap) { w.roll[k] = 1; w.rollT[k] = w.t; return true; }
    return false;
  }

  // ---------- one step ----------
  // ===== ROOM 7, THE FINAL MISSION (build 3, the v10 plan; only with the station flag) =====
  // THE SIX: one signature shot from each earlier room lights its badge on the hull, in any order, kept between balls:
  // 0 the gym = the gangway, 1 the tank = the airlock, 2 the simulator hall = the pump's ride, 3 the engines = the J E T bays
  // (all three), 4 the fuel tanks = the three valves, 5 the capsule = the four latches.
  // THE DOCKING, a multiball: with six lit the airlock is lit DOCK. Shot, it holds the ball and the crew's two balls are launched
  // from the capsule up its left orbit, through the gate and up through the way-in lid; then it lets its ball go and the clock runs
  // (DOCK_T, a ball save for SAVE_T). CAPTURE: the four latches, a clamp closing on the port for each; HARD DOCK: the airlock;
  // BOARD: the iris is open, the docking ramp. Clock out, or down to one ball: the clamps open, the airlock lit DOCK again; the
  // badges stay. A ball lost while two or more are in play costs nothing. Oxygen does not run while more than one ball is in play
  // (or while the crew are called). COMING ABOARD: the ball rides through the iris and along the hull past the badges; the ending.
  function newS7() { return { badge: [0, 0, 0, 0, 0, 0], jet: [0, 0, 0], sun: [0, 0, 0], latch: [0, 0, 0, 0], dock: 'idle', clamps: 0, hard: false, until: -1, saveUntil: -1, callT: -1, crewDue: [], fails: 0, docks: 0, aboardT: -1, badgeT: [-1, -1, -1, -1, -1, -1], crewIn: 0, ap: 0, pick: -1, run: -1, cnt: 0, said: null, saved: 0, extra: 0, toldT: -9, apT: null, apB: 0, apV: 1 / S7K.AP_T, apFl: -9, boardT: -1 }; }
  const B7LOW = BUMPERS.findIndex((b) => b[3] === 6 && b[1] - ROOMS[6].y0 > 500);      // (the HQ's lower bumper)
  const SIX_NAMES = ['The gym', 'The tank', 'The simulator hall', 'The engines', 'The fuel tanks', 'The capsule'];
  // (VP28, 2026-12-23, the approved audit) A BADGE IS CHOSEN, THEN ACCEPTED, THEN EARNED, as every room's missions. Its own part chooses it (the
  // gangway the gym's, and the engines' once the gym's is lit: each ride crosses one of J E T), the airlock accepts it, and only
  // then does it count. Nothing runs against a clock until the assault. A ball lost ends the badge being earned; lit ones stay
  const SIX = [{ name: 'Gym badge', n: 15, say: 'Up the gangway', up: 'Fifteen upper bumper hits', by: 'the gangway' }, { name: 'Tank badge', n: 3, say: 'Three airlock visits', by: 'the lower bumper' }, { name: 'Hall badge', n: 3, say: 'Three pump rides', by: 'the pump' },
    { name: 'Engines badge', n: 3, say: 'Light J, E and T: the gangway', by: 'the gangway' }, { name: 'Fuel badge', n: 3, say: 'Knock down all three valves', by: 'a valve' }, { name: 'Capsule badge', n: 4, say: 'Hit all four latches', by: 'a latch' }];
  // (2026-12-23, the owner: the upper deck needs a reason) the gym's badge: ride the gangway up (S.gone), then work the deck's three bumpers
  const say7 = (S) => (S.gone && SIX[S.run].up) || SIX[S.run].say;
  function pick7(w, k) {
    const S = w.g.S7; if (!S || !firstTarget(w) || S.dock !== 'idle' || S.run >= 0 || S.pick === k) return;
    if (S.badge[k]) { if (w.t - S.toldT > 3) { S.toldT = w.t; note(w, SIX[k].name + ' is lit. Choose another', 'score'); } return; }
    S.pick = k; S.said = null; note(w, SIX[k].name + ' chosen. Now the airlock', 'big', ''); ev(w, 'menuMove');
  }
  function accept7(w) {
    const S = w.g.S7; if (S.dock !== 'idle' || S.run >= 0) return;
    if (S.pick < 0) { note(w, 'Choose a badge first', 'score'); return; }
    const k = S.run = S.pick; S.pick = -1; S.cnt = 0; S.gone = false; S.said = null;
    if (k === 3) S.jet = [0, 0, 0]; if (k === 5) S.latch = [0, 0, 0, 0];
    if (k === 4) BANKS.forEach((B, b) => { if (B.key === 'valve7') w.bankT[b] = w.t; });      // (all three standing)
    w.g.o2 = K.O2_MAX; w.g.lowWarned = false; w.g.tal.air++;      // (the airlock fills the tank: a badge is chosen, accepted and earned on one ball)
    note(w, SIX[k].name + '. ' + SIX[k].say, 'big', ''); ev(w, 'misStart');
  }
  // badge k's part done once, or its count now `n`; the last lights the badge
  function part7(w, k, n) {
    const S = w.g.S7; if (!S || S.run !== k) return; S.cnt = n != null ? n : S.cnt + 1; ev(w, 'misStep');
    if (S.cnt >= SIX[k].n) { S.run = -1; S.cnt = 0; st7Six(w, k); S.said = { t: w.t, beat: SIX[k].name + ' lit' }; } else note(w, say7(S) + '  ' + S.cnt + ' of ' + SIX[k].n, 'score', '');
  }
  // the upper bumpers: a second each for the assault, SAVE_MAX at most, kept for its next try or added to the one running
  function save7(w) {
    const S = w.g.S7; if (!S || S.dock === 'aboard') return;
    if (S.run === 0 && S.gone) part7(w, 0);
    if (S.dock === 'run') { if (S.extra < K.SAVE_MAX) { S.extra++; S.until++; } return; }
    if (S.saved < K.SAVE_MAX && ++S.saved % 5 === 0) note(w, 'The assault: ' + S.saved + ' s saved', 'score');
  }
  // the fields that are one ball's own (a ball in play besides the world's own is a record of these, stepped by swapping it in)
  const BALLF = ['x', 'y', 'vx', 'vy', 'z', 'fl', 'rail', 'rs_', 'rv', 'railT', 'rlat', 'rlm', 'hold', 'holdT', 'trap', 'trapT', 'trapX', 'trapY', 'px', 'py', 'ax', 'ay', 'at', 'room', 'onFlip', 'spent', 'box', 'lastTouch',
    'relS', 'relST', 'onBelt', 'inVent', 'qx', 'qy', 'qvx', 'qvy', 'loxBack', 'simHold', 'simDone', 'hoistHold', 'hoistDone', 'hoistIn', 'ropeUsed', 'dportT', 'hatchUp', 'arriveIn', 'pitRest', 'crew', 'fromRail', 'relT', 'wet', 'stackJoin'];
  function swapBall(w, b) { for (const k of BALLF) { const t = w[k]; w[k] = b[k]; b[k] = t; } }
  const ballsIn = (w) => 1 + (w.mb ? w.mb.length : 0) + (w.g.S7 ? w.g.S7.crewDue.length : 0);
  // a crew ball: on the capsule's left orbit at its kicker, as the docking port's ball is fired (it passes the gate shut or open)
  function crewBall(b) { const r = ORBL; Object.assign(b, { room: 5, fl: 0, rail: r.id, rs_: r.kickS, rv: CP.rb.kickV, railT: 0, rlat: 0, rlm: 0, hold: -1, holdT: 0, trap: -1, z: 0, crew: true, vx: 0, vy: 0, box: null });
    const p = railPos(r, b.rs_); b.x = b.px = b.ax = p[0]; b.y = b.py = b.ay = p[1]; b.at = 0; return b; }
  function st7Six(w, k) {
    const S = w.g.S7; if (!S) return;
    if (S.badge[k]) { score(w, 2500); return; }
    S.badge[k] = 1; S.badgeT[k] = w.t; score(w, 25000); ev(w, 'six'); ev(w, 'S:six' + k);
    const n = S.badge.reduce((a, b) => a + b, 0);
    if (n < 6) { note(w, SIX_NAMES[k] + '\'s badge  ' + n + ' of 6', 'big'); return; }
    note(w, 'All six badges: shoot the airlock to start the assault', 'big', 'All six badges lit'); if (S.dock === 'idle') S.dock = 'lit'; ev(w, 'dockLit');
  }
  function st7Latch(w, k) {
    const S = w.g.S7; score(w, 1000); shot(w, 'latch7'); if (!S) return;
    if (S.dock === 'run' && S.clamps < 4) { S.clamps++; ev(w, 'clamp'); note(w, S.clamps < 4 ? 'Clamp ' + S.clamps + ' of 4' : 'CAPTURE: shoot the airlock to hard dock', 'big', S.clamps < 4 ? null : 'All four clamps closed'); return; }
    pick7(w, 5); S.latch[k] = 1; const n = S.latch.reduce((a, b) => a + b, 0); if (S.run === 5 && n !== S.cnt) part7(w, 5, n); if (n === 4) S.latch = [0, 0, 0, 0];
  }
  // a ball held at the airlock's hatch: lit DOCK, the crew are called; CAPTURE done, HARD DOCK; else the tank's badge
  function st7Airlock(w) {
    const S = w.g.S7; if (!S) return;
    if (S.dock === 'lit' && ballsIn(w) === 1) { S.dock = 'call'; S.callT = w.t; S.clamps = 0; S.hard = false; S.crewIn = 0; S.docks++; w.mb = w.mb || [];
      w.mb.push(crewBall({})); S.crewDue = [w.t + S7K.CREW_GAP]; note(w, 'Assault: the crew are coming up', 'big'); ev(w, 'dockCall'); return; }
    if (S.dock === 'run' && S.clamps >= 4 && !S.hard) { S.hard = true; score(w, 50000); note(w, 'HARD DOCK: the door is open. Board!', 'big'); ev(w, 'hardDock'); return; }
    if (S.run === 1) part7(w, 1); else accept7(w);
  }
  function st7Fail(w, why) {
    const S = w.g.S7; S.dock = 'lit'; S.clamps = 0; S.hard = false; S.until = -1; S.saveUntil = -1; S.fails++;
    note(w, (why === 'clock' ? 'Out of time' : 'Down to one ball') + ': the clamps open. Shoot the airlock to start the assault again', 'warn', (why === 'clock' ? 'Out of time' : 'Down to one ball') + ': the clamps open'); ev(w, 'dockFail');
  }
  // the lanes on the deck: S U N (all three: air) and J E T (all three: the engines' badge); a ball crossing a lane's middle
  function st7Lanes(w) {
    const S = w.g.S7, ly = w.y - ROOMS[6].y0, pl = w.py - ROOMS[6].y0, M = 118;
    if ((ly - M) * (pl - M) > 0) return;
    for (const [key, X] of [['sun', ST7.sunLanes], ['jet', ST7.jetLanes]]) X.forEach(([a, b], k0) => { let k = k0; if (!(w.x > a && w.x < b)) return;
      // (VP28: the gangway always lets the ball out through T: a crossing of a lit letter lights the next dark one, a letter a crossing)
      if (key === 'jet') { if (w.t - (S.jetT == null ? -9 : S.jetT) < K.JET_GAP) return; S.jetT = w.t; if (S.jet[k]) k = S.jet.indexOf(0); }
      if (!S[key][k]) { S[key][k] = 1; score(w, 1000); ev(w, 'lane'); shot(w, key + k); if (key === 'jet' && !S.jet.every((q) => q)) part7(w, 3, S.jet.reduce((x, y) => x + y, 0));
      if (S[key].every((q) => q)) { S[key] = [0, 0, 0]; if (key === 'jet') part7(w, 3, 3); else { w.g.o2 = K.O2_MAX; w.g.lowWarned = false; note(w, 'S U N: air', 'score'); ev(w, 'air'); } } } });
  }
  // the station's clock and calls, once a step
  function stepS7(w) {
    const S = w.g.S7;
    if (S.crewDue.length && w.t >= S.crewDue[0]) { S.crewDue.shift(); (w.mb = w.mb || []).push(crewBall({})); }
    if (S.dock === 'run') { if (w.t > S.until) st7Fail(w, 'clock'); else if (ballsIn(w) < 2) st7Fail(w, 'balls'); }
    // (owner notes 3) THE PORT'S APERTURE: how far open, 0 shut to 1 open, run toward its target at 1 / AP_T a second. The target
    // is apT when something sets it (any fraction 0..1: the place for one step per task later), else open from BOARD lit (hard
    // dock) through the boarding ride's first 1.2 s, or the test switch; shut otherwise. The door is a wall until ap is 1
    // (pass H) ONE STEP A TASK: open = steps done / AP_STEPS (the six badges, the four clamps, the hard dock), so fully open exactly
    // when BOARD lights; a failed assault takes the clamps and the hard dock back, so it closes to the badges' level; the badges
    // are kept between balls, so is it. Each change turns the blades over AP_STEP s (apV, set when the target moves) and stamps
    // apFl, the ring's lamps' flash
    const E = S.aboardT >= 0 ? w.t - S.aboardT : -1, nb = S.badge.reduce((a, b) => a + b, 0), run = S.dock === 'run' || S.dock === 'aboard',
      steps = nb + (run ? S.clamps + (S.hard ? 1 : 0) : 0),
      want = S.apT != null ? Math.max(0, Math.min(1, S.apT)) : S.dock === 'aboard' ? 0 : (w.g.iris7 && E < 0) ? 1 : Math.min(1, steps / S7K.AP_STEPS);
    if (want !== S.apB) { if (S.dock !== 'aboard') S.apFl = w.t; S.apB = want; S.apV = Math.max(0.02, Math.abs(want - S.ap)) / (S.dock === 'aboard' ? S7K.AP_SNAP : S7K.AP_STEP); }      // (pass H: boarded, it snaps shut behind the ball)
    S.ap = want > S.ap ? Math.min(want, S.ap + DT * S.apV) : Math.max(want, S.ap - DT * S.apV);
  }
  // every ball in play, the world's own and the others: each stepped in turn; two balls that touch bounce apart
  function stepMulti(w) {
    const S = w.g.S7, lost = (b) => b.room !== 6 && !b.crew && b.rail < 0;
    // (Stage B: while the docking multiball steps, a ball that drains (outlane, foot) is only gone from the table: mbStep tells the
    // drains not to lose the game's ball, end the missions or put the main ball back on a flipper. Found boarding in the page.)
    w.mbStep = true; w.mbGone = false;
    stepBall(w); if (w.boardNow) { w.boardNow = false; w.mb = null; w.mbStep = false; return; } let mainLost = w.phase === 'play' && (w.mbGone || lost(w)); w.mbGone = false;
    for (const b of w.mb) { if (b.dead) continue; swapBall(w, b); stepBall(w);
      if (w.boardNow) { w.boardNow = false; w.mb = null; w.mbStep = false; return; }      // (this ball boarded: it is the world's own now, the others leave the table)
      const L = w.mbGone || (w.phase === 'play' && lost(w)); w.mbGone = false; swapBall(w, b); if (L) b.dead = true; }
    w.mbStep = false;
    // (lost inside the ball save: launched again by the crew)
    if (w.t < S.saveUntil) { if (mainLost) { crewBall(w); mainLost = false; ev(w, 'feed'); note(w, 'Ball saved', 'big'); } for (const b of w.mb) if (b.dead) { b.dead = false; crewBall(b); ev(w, 'feed'); } }
    if (mainLost) { const k = w.mb.findIndex((b) => !b.dead); if (k >= 0) { swapBall(w, w.mb[k]); w.mb.splice(k, 1); } ev(w, 'mbLost'); }
    for (const b of w.mb) if (b.dead) ev(w, 'mbLost');
    w.mb = w.mb.filter((b) => !b.dead);
    const all = [w].concat(w.mb), R2 = 2 * K.R;
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j];
      if (a.rail >= 0 || b.rail >= 0 || a.hold >= 0 || b.hold >= 0 || a.trap >= 0 || b.trap >= 0 || a.room !== b.room || a.fl !== b.fl) continue;
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy); if (d >= R2 || d < 1e-6) continue;
      const nx = dx / d, ny = dy / d, o = (R2 - d) / 2; a.x -= nx * o; a.y -= ny * o; b.x += nx * o; b.y += ny * o;
      const vn = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny; if (vn < 0) { const J = -vn * 0.95; a.vx -= nx * J; a.vy -= ny * J; b.vx += nx * J; b.vy += ny * J; ev(w, 'clack'); } }
    if (!w.mb.length && !S.crewDue.length) w.mb = null;
  }
  // BOARD: off the deck into the sunk docking port's open iris (pass G; it was a short ramp), the ride home along the hull; the others are taken off the table
  function st7Board(w) {
    const S = w.g.S7; S.dock = 'aboard'; S.until = -1; score(w, 250000); note(w, 'BOARD: charges set. Get out!', 'big'); ev(w, 'board');
    if (w.mb) w.boardNow = true; S.crewDue = []; S.boardT = w.t; S.finK = 0; enterRail(w, RIDE7, S7K.GETAWAY_V); w.rs_ = 0.5;
  }
  // (pass H) the finale's beats as events, for the sound (a deeper boom a blast) and the last note; it runs in play and once won
  function finS7(w) {
    const S = w.g.S7, F = w.t - S.boardT, B = S7K.FIN.blasts;
    while (S.finK < B.length && F >= B[S.finK][1]) { const last = S.finK === B.length - 1; ev(w, last ? 'blastBig' : 'blast'); if (last) note(w, 'HQ destroyed, Commander', 'big'); S.finK++; }
  }
  function st7Aboard(w) {
    const S = w.g.S7, g = w.g; S.aboardT = w.t; w.phase = 'won'; w.rail = -1; g.o2 = K.O2_MAX; w.stats.end = 'aboard'; w.stats.aboardT = w.stats.ballTime;
    note(w, 'Clear of the HQ', 'big'); ev(w, 'win'); ev(w, 'aboard');
  }
  function stepOnce(w) {
    w.t += DT;
    const g = w.g;
    if (STATION && g.S7 && g.S7.boardT >= 0) finS7(w);      // (pass H: the finale's beats)
    // the rocket's flight: ignition, liftoff, the separation armed, the orbit go (each said once)
    if (g.igniteAt >= 0 && !g.igniteNoted && w.t >= g.igniteAt) { g.igniteNoted = true; note(w, 'Ignition', 'big'); ev(w, 'ignite'); }
    if (g.liftAt >= 0 && !g.liftNoted && w.t >= g.liftAt) { g.liftNoted = true; g.gateRNoted[0] = true; note(w, 'Liftoff', 'big'); ev(w, 'liftoff'); ev(w, 'gateOpen'); w.stats.liftT = w.stats.ballTime; }
    for (let k = 1; k < 3; k++) if (g.gateRAt[k] >= 0 && !g.gateRNoted[k] && w.t >= g.gateRAt[k]) { g.gateRNoted[k] = true; note(w, k === 1 ? 'Separation armed' : 'Go for orbit', 'big'); ev(w, 'gateOpen'); }
    // (2026-12-26) a mission's clock waits with a ball that waits for the player, at the plunger or held
    if (w.phase === 'ready' || w.phase === 'held') for (const r of MIS_ROOMS) { const M = g.M[r]; if (M && M.run >= 0) { M.t0 += DT; M.stepT += DT; } }
    // the held ball: on its raised flipper until the first flip
    if (w.phase === 'held' && w.feed) { stepFlippers(w); if (w.feedT >= 0) stepToss(w); else stepArm(w); return; }
    if (w.phase === 'held') { const i = w.room * 2; w.fa[i] = FL[i].up; w.fw[i] = 0; w.fn[i] = 1; stepArm(w); return; }
    stepFlippers(w);
    // the gym's gate has finished dropping: say so, once
    if (g.gateAt >= 0 && !g.gateNoted && w.t >= g.gateAt) { g.gateNoted = true; note(w, 'Gate open', 'big'); ev(w, 'gateOpen'); w.stats.gateT = w.stats.ballTime; }
    if (g.gateHAt >= 0 && !g.gateHNoted && w.t >= g.gateHAt) { g.gateHNoted = true; note(w, GUP ? 'The G-lane goes up' : 'Centrifuge open', 'big'); ev(w, 'gateOpen'); w.stats.gateHT = w.stats.ballTime; }
    if (g.hatchAt >= 0 && !g.hatchNoted && w.t >= g.hatchAt) { g.hatchNoted = true; note(w, g.extra ? 'The way up is open' : 'The way up is open  ·  extra ball lit', 'big'); ev(w, 'gateOpen'); w.stats.hatchT = w.stats.ballTime; }
    if (w.phase === 'ready') {
      if (w.keyP) w.pull = Math.min(1, w.pull + DT / K.PULL_T);
      w.x = TUBE.X[0]; w.y = TUBE.Y[0] + w.pull * 26;
      stepArm(w);
      return;
    }
    if (w.phase === 'spin') { stepSpin(w); return; }
    if (w.phase === 'thrown') { stepThrown(w); return; }
    if (w.phase === 'won' || w.phase === 'over') { stepArm(w); return; }
    if (w.phase === 'drain') {
      stepArm(w);
      w.timer += DT;
      if (w.timer >= K.DRAIN_WAIT) { newBall(w); ev(w, 'feed'); }
      return;
    }
    // play
    stepArm(w);
    // (the pad's arrival: at rest in the left flipper's cradle, or after ARRIVE.maxT, it is the held ball)
    if (w.arriveIn != null) { const [hx, hy] = heldAt(w.room, 'L');
      if ((Math.hypot(w.vx, w.vy) < 6 && Math.hypot(w.x - hx, w.y - hy) < 3) || w.t - w.arriveIn > ARRIVE.maxT || w.room !== 3) { w.arriveIn = null; holdBall(w, w.room); return; }
      if (w.t - w.arriveIn < ARRIVE.delay) { w.x = w.px = ARRIVE.x; w.y = w.py = ROOMS[w.room].y0 + ARRIVE.ly; w.vx = 0; w.vy = ARRIVE.vy; return; } }
    if (g.inPlay) {
      if (!(STATION && g.S7 && (w.mb || g.S7.dock === 'call'))) g.o2 -= K.O2_DRAIN * DT; w.stats.ballTime += DT; g.tal.ball += DT; if (g.tal.ball > g.tal.long) g.tal.long = g.tal.ball;      // (the docking: oxygen does not run while more than one ball is in play)
      if (g.o2 <= K.O2_LOW && !g.lowWarned) { g.lowWarned = true; note(w, 'Low oxygen', 'warn'); ev(w, 'low'); }
      if (g.o2 <= 0) { g.o2 = 0; loseBall(w, 'oxygen'); return; }
    }
    for (let b = 0; b < BANKS.length; b++) if (w.bankT[b] > 0 && w.t >= w.bankT[b]) { w.bankT[b] = -1; for (const k of BANKS[b].ids) w.drops[k] = 1; }
    stepKit(w); stepKitF(w); stepKitC(w);
    stepMis(w);
    if (STATION && w.g.S7) { stepS7(w); if (w.mb) return stepMulti(w); }
    stepBall(w);
  }
  // one ball's step: the world's own, or (the station's docking) each other ball's, swapped in
  function stepBall(w) {
    if (w.trap >= 0) return stepTrap(w);
    if (w.hold >= 0) return stepHold(w);
    if (w.rail >= 0) { stepRail(w); trackRoom(w); return; }
    w.px = w.x; w.py = w.y;
    w.onBelt = false; w.inVent = -1;
    const gk = zones(w, w.lastTouch);
    w.vy += K.G * gk * weight(w) * DT;
    // (pass 5: in the capsule's window, on the cabin floor, the dish's slope pulls the ball down into it: k times the
    // table's own pull for each unit of slope)
    if (DIP && w.fl === 0) { const ly = w.y - ROOMS[5].y0; if (ly > 0 && ly < 1000 && DIP.inside(w.x, ly)) { const gd = DIP.grad(w.x, ly), ak = K.G * gk * weight(w) * DIP.k * DT; w.vx += ak * gd[0]; w.vy += ak * gd[1]; } }
    // (VP23 DECK.md: on the station's deck, the bank's slope pulls the ball down it, toward the right flipper's inlane)
    if (STATION && w.fl === 1 && w.room === 6) { const g = ST7.bankG(w.x, w.y - ROOMS[6].y0); if (g) { const ak = K.G * gk * weight(w) * ST7.bankK * DT; w.vx -= ak * g[0]; w.vy -= ak * g[1]; } }
    const a = 1 - K.AIR * DT; w.vx *= a; w.vy *= a;
    const sp = Math.hypot(w.vx, w.vy);
    if (sp > K.VMAX) { w.vx *= K.VMAX / sp; w.vy *= K.VMAX / sp; }
    w.x += w.vx * DT; w.y += w.vy * DT;
    w.qx = w.x; w.qy = w.y; w.qvx = w.vx; w.qvy = w.vy;     // (the ball before this step's collisions: a preGate mouth's view)
    w.lastTouch = collide(w);
    if (ORBL && !CAPB && w.room === 5 && w.fl === 0 && orbLTop(w)) { trackRoom(w); return; }
    if (CAPB && w.room === 5 && hullStep(w)) { trackRoom(w); return; }      // (option B: the hull's gaps, the EVA ramp's top, the suit-air clock)      // (the capsule rebuild's raised channel)
    if (STATION && w.room === 6 && w.fl === 1 && gwTop(w)) { trackRoom(w); return; }      // (the station's gangway, from the deck)
    trackRoom(w);
    if (STATION && w.g.S7 && w.room === 6 && w.fl === 1) st7Lanes(w);      // (build 3: S U N and J E T)
    // the tank's deck: a ball past its edge, between the flippers, drops onto the pool's cover
    if (w.fl === 1 && w.room === 1 && wingFell(w.x, w.y - ROOMS[1].y0)) w.fl = 0;
    // and the gym's pier: off its front edge, down into the F I T lanes
    if (!GP.div && w.fl === 1 && w.room === 0 && w.y > G1(GP.pier.edge + 16)) w.fl = 0;
    // and the hall's gallery: off its bottom edge by the right wall (the drop), down to the floor
    if (w.fl === 1 && w.room === 2 && w.x > HALL.drop[0][0] - 6 && w.y > HALL.dropY(w.x) + 17) w.fl = 0;
    // and off its open left end (the stairs), inside the face, onto the floor round the centrifuge
    if (w.fl === 1 && w.room === 2 && Math.hypot(w.x - 300, w.y - H1(352)) < HP.faceR - 17) w.fl = 0;
    // and the engines' skirt (2026-12-02): through a lane's gap in its rim, down onto the bay's floor; that lane lights
    // (pad-div: off the lobe's open foot, under the valves; the lanes are rollovers on the skirt now. A ball rolling down the
    // column, at the landing, rolls onto the LOX line's end and back down it)
    if (w.fl === 1 && w.room === 3) {
      const ly = w.y - ROOMS[3].y0;
      if (w.x < EP.landing.x1 && w.vy > 0 && ly > RAMP_E.Y[RAMP_E.n - 1] - ROOMS[3].y0) { enterRail(w, RAMP_E, -Math.max(40, w.vy)); w.rs_ = RAMP_E.L - 0.5; w.loxBack = true; shot(w, 'loxBack'); }
      else if (ENG.pastDrop(w.x, ly) > ENG.dropD) w.fl = 0;
    }
    if (sensors(w)) return;
    // the machine's foot: past the gym's flippers and out
    if (w.y > FOOT_Y + K.R) return footDrain(w);
    // in flight, past a room's flippers: lost (nothing falls to a lower room)
    if (w.room >= 3 && !(STATION && w.room === 6) && w.y - ROOMS[w.room].y0 > ROCKET_DRAIN) return roomDrain(w);      // (the station's drain: on into the capsule)
    // A ball that has not moved for STUCK_T is in a pocket the world should
    // not have; count it and nudge it out. A ball held on a raised flipper is
    // a cradle, the player's choice, and is left alone.
    // (VP25, option B: a ball resting on the hull's glove is the player's shot to take too, raised or not; the suit-air clock,
    // not this rule, takes it back in if they wait)
    const cradle = ((w.keyL || w.keyR) && w.onFlip) || (CAPB && w.fl === 1 && w.onFlip);
    if (Math.hypot(w.x - w.ax, w.y - w.ay) > K.STUCK_D || cradle) { w.ax = w.x; w.ay = w.y; w.at = w.t; }
    else if (w.t - w.at > K.STUCK_T) {
      w.stats.pockets.push([Math.round(w.x), Math.round(w.y)]);
      w.vx = (rng(w) - 0.5) * 240; w.vy = -260; w.at = w.t; w.stats.nudges++; ev(w, 'nudge');
    }
    // a ball that keeps moving inside one small box is caught in a loop
    const bx = w.box;
    if (!bx || w.t - bx[4] > 8) w.box = [w.x, w.y, w.x, w.y, w.t];
    else {
      if (w.x < bx[0]) bx[0] = w.x; if (w.y < bx[1]) bx[1] = w.y; if (w.x > bx[2]) bx[2] = w.x; if (w.y > bx[3]) bx[3] = w.y;
      const nearFlip = (w.y - ROOMS[w.room].y0) > 820;
      if (w.t - bx[4] > 7.9 && bx[2] - bx[0] < 90 && bx[3] - bx[1] < 120 && !nearFlip && !cradle) {
        w.stats.pockets.push(['loop', Math.round((bx[0] + bx[2]) / 2), Math.round((bx[1] + bx[3]) / 2)]);
        w.vx = (rng(w) - 0.5) * 400; w.vy = 200; w.stats.nudges++; ev(w, 'nudge'); w.box = null;
      }
    }
  }
  // (the hall's rebuild, 2026-12-09, HP.cfPark: the drawing's arm "at rest over the hole, with the cup ready": between rides it
  // turns on round to the hole and waits there, so a ball in the hole is caught at once (it waited up to 3.9 s for the arm))
  function stepArm(w) {
    if (w.phase === 'spin' || w.phase === 'thrown') return;
    w.cfW = 2 * Math.PI / K.CF_PERIOD;
    if (HP.cfPark && w.cfA === CF.loadAng) { w.cfW = 0; return; }
    const before = w.cfA; w.cfA = wrapA(w.cfA - w.cfW * DT);
    if (HP.cfPark && wrapA(before - CF.loadAng) >= 0 && wrapA(w.cfA - CF.loadAng) < 0) { w.cfA = CF.loadAng; w.cfW = 0; }
  }
  // Which room the ball is in, its best height, and the falls between rooms.
  function trackRoom(w) {
    const g = w.g;
    if (w.y < g.minY) g.minY = w.y;
    if (w.room > g.top) g.top = w.room;      // (VP26, 12-22: the highest room reached, where the next ball comes back; newBall)
    // a ball stays in its own machine's rooms (the rocket's drain takes a ball before it could reach the hall)
    const r = ROOMS[w.room].stage === 1 ? Math.max(3, roomOf(w.y)) : Math.max(0, Math.min(2, roomOf(w.y)));
    if (r !== w.room) {
      // (THE CLIMB's SAVE: a fall between the pool's or the hall's flippers inside its window is held on that room's flipper)
      if (r < w.room && w.rail < 0 && K.CLIMB_SAVE && (w.room === 1 || w.room === 2) && g.climbSaveRoom === w.room && w.t < g.climbSaveUntil && w.x > 110 && w.x < 490) {
        g.climbSaveUntil = -1; g.climbSaveArm = true; w.stats.climbSaves = (w.stats.climbSaves || 0) + 1; feedBall(w, w.room, true); note(w, 'Ball saved', 'big'); ev(w, 'feed'); ev(w, 'climbSave'); return; }
      if (r > w.room && K.CLIMB_SAVE && (r === 1 || r === 2)) { g.climbSaveRoom = r; g.climbSaveUntil = w.t + K.CLIMB_SAVE; g.climbSaveArm = false; }
      if (r < w.room && w.rail < 0) {
        // a fall: out of the chute and into the room below (it can cascade)
        w.stats.falls++; w.stats.roomsLost += w.room - r; ev(w, 'fall'); shot(w, 'fall');
        note(w, 'Fell into ' + (ROOMS[r].low || ROOMS[r].name.toLowerCase()), 'warn');
        w.vx += (rng(w) - 0.5) * 60;          // the chute's lip: no two falls land alike
      }
      // (a fall from the hall lands on the tank's gantry, through its A I R lanes; every other room has one floor)
      if (CAPB && r === 5 && w.room === 6 && w.rail < 0 && LANDH >= 0) { const s = SAUCERS[LANDH]; w.hold = LANDH; w.holdT = 0; w.x = w.px = s.x; w.y = w.py = s.y; w.vx = w.vy = 0; w.z = 0; shot(w, 'landHatch'); ev(w, 'hole'); }      // (round 4: down the tube to the landing hatch)
      if (w.rail < 0) w.fl = (r === 1 && w.room === 2) || (r === 0 && w.room === 1 && !GP.div) || (CAPB && r === 5 && w.room === 6) ? 1 : 0;      // (option B: room 7's drain lands on the hull)      // (a fall from the tank lands on the gym's pier; gym-div: on its floor, over the F I T lanes)
      w.room = r; w.spent = false; if (r > g.top) g.top = r;
      if (r > w.stats.maxRoom) w.stats.maxRoom = r;
      if (r === 5) staging(w);
    }
  }
  function stepHold(w) {
    w.holdT += DT;
    const s = SAUCERS[w.hold];
    // (the hall's centrifuge cup, lit: until the arm brings the cup round to it, and the cup has the ball)
    // (the hall's rebuild, 2026-12-09: unlit too, for its gentler ride, catchLow)
    if (s.kind === 'cfcup') { if (Math.abs(wrapA(w.cfA - CF.loadAng)) < 0.02) { w.hold = -1; if (hallOpen(w) && !GUP) catchBall(w); else catchLow(w); } return; }
    // (hall-plinth) THE DROGUE: held K.DROGUE_HOLD, then its kicker's throw (drogueKick: the ball where it is drawn, every step), and
    // set down on the gallery's landing to roll on through the S I M lanes, as the unlit ride's ball is
    if (s.kind === 'drogue') {
      const T0 = K.DROGUE_HOLD, u = (w.holdT - T0) / K.DROGUE_FLY;
      if (u < 0) return;
      if (w.holdT - DT < T0) { ev(w, 'holeOut'); shot(w, 'drogueOut'); }
      if (u < 1) { const q = drogueKick(u), q1 = drogueKick(Math.min(1, u + DT / K.DROGUE_FLY)); w.vx = (q1[0] - q[0]) / DT; w.vy = (q1[1] - q[1]) / DT; w.x = w.px = q[0]; w.y = w.py = q[1]; return; }
      w.hold = -1; w.relS = s.i; w.relST = w.t;
      const vv = K.DROGUE_KICK_V[0] + (K.DROGUE_KICK_V[1] - K.DROGUE_KICK_V[0]) * rng(w), T1 = LOOP.galT1 || LOOP.t1;
      release(w, DRG.land[0], ROOMS[2].y0 + DRG.land[1], T1[0] * vv, Math.max(40, T1[1] * vv), 1); ev(w, 'neck');
      return;
    }
    if (s.kind === 'st7') { if (w.holdT < K.CAN_HOLD) return;
      if (STATION && w.g.S7 && w.g.S7.dock === 'call' && s.name === 'airlock hatch') { const S = w.g.S7;      // (build 3: held until the crew are up)
        if (S.crewIn < 2 && w.holdT < S7K.CALL_MAX) return;
        S.dock = 'run'; S.extra = S.saved; S.saved = 0; S.until = w.t + S7K.DOCK_T + S.extra; S.saveUntil = w.t + S7K.SAVE_T; note(w, 'CAPTURE: hit the four latches', 'big', ''); ev(w, 'dockRun'); } const O = s.out; w.hold = -1; w.relS = s.i; w.relST = w.t; release(w, O[0], O[1], O[2] * jit(w, 0.15), O[3] * jit(w, 0.1), O[4]); ev(w, 'holeOut'); return; }
    const hold = s.air ? CPB.holdS : s.land ? CPB.landHold : s.kind === 'dport' ? K.KICK_HOLD :      // (option B: the airlock cycles CPB.holdS, 1.5 s)
 s.kind === 'can' || s.kind === 'cfcup' ? K.CAN_HOLD : s.kind === 'airlock' ? K.FEED_HOLD : s.kind === 'stack' || s.kind === 'pit' ? (w.g.M[3] && w.g.M[3].menu ? K.MENU_HOLD : s.kind === 'pit' ? K.PIT_HOLD : K.STACK_HOLD) : s.kind === 'hatch' ? (w.hatchUp ? K.HATCH_UP_HOLD : K.HATCH_HOLD) : s.kind === 'valve' || s.kind === 'vent5' ? K.VALVE_HOLD : s.kind === 'rope' ? K.ROPE_HOLD : s.kind === 'locker' ? K.LOCKER_HOLD : w.g.M[s.room].menu ? K.MENU_HOLD : K.SCOOP_HOLD;
    if (w.holdT >= hold) {
      if (s.kind === 'valve') { w.hold = -1; enterRail(w, DRAINL, K.PIPE_V); ev(w, 'holeOut'); return; }
      // the capsule's vent: onto its wire; the checklist: the mission chosen, it lets the ball up into the scrubbers
      if (s.kind === 'vent5') { w.hold = -1; enterRail(w, VENTR, 90); ev(w, 'holeOut'); return; }
      // the docking port: under the floor to its kicker in the stowage lane, which fires the ball up the left orbit
      if (s.kind === 'dport') { const D = CP.trio.dport; w.hold = -1;
        // (the rebuild: the stowage kicker is in the raised channel's throat; it fires the ball up the channel)
        if (CAPB) release(w, CPB.dportOut[0], ROOMS[5].y0 + CPB.dportOut[1], 30 * jit(w, 0.3), 60, 0);      // (option B: its kicker under the upper flipper)
        else if (ORBL) { enterRail(w, ORBL, CP.rb.kickV * jit(w, 0.05)); w.rs_ = ORBL.kickS; const p = railPos(ORBL, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; }
        else release(w, D.out[0], ROOMS[5].y0 + D.out[1], (rng(w) - 0.5) * 20, -D.v * jit(w, 0.05), 0);
        ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t; w.dportT = w.t; return; }
      if (s.kind === 'clip') { if (!s.land) closeMenu(w, 5); w.hold = -1; release(w, s.x, s.y - 4, s.kick[0] * jit(w, 0.4), s.kick[1] * jit(w, 0.15), 1); ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t; return; }
      // the engines' vent stack: its kicker lifts the ball inside the stack onto the fuel line's last stretch, onto the skirt
      if (s.kind === 'stack') { closeMenu(w, 3); w.hold = -1; enterRail(w, STACK_UP, K.STACK_V); ev(w, 'holeOut'); return; }
      // (pad-div) THE DOME HATCH: lit (it was at the catch), it fires the ball up into the tank, the way up; else it kicks it
      // out right, over the lanes
      if (s.kind === 'hatch') {
        w.hold = -1;
        if (w.hatchUp) { w.stats.necksR[0]++; score(w, 10000); note(w, 'Up into the fuel tanks', 'big'); ev(w, 'neck'); shot(w, 'neck'); mis(w, 3, 'up'); enterRail(w, RAMP_E2, 300); return; }
        release(w, s.x + 4, s.y, s.kick[0] * jit(w, 0.3), s.kick[1] * jit(w, 0.5), 1); ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t; return;
      }
      // (pad-div) THE FLAME PIT: its kicker sends the ball under the floor to the vent stack's kicker
      if (s.kind === 'pit') { closeMenu(w, 3); w.hold = -1; enterRail(w, PIT_PIPE, K.PIPE_V); ev(w, 'holeOut'); return; }
      // the engines' canister: down its chute under the floor to the left inlane
      if (s.chute) { w.hold = -1; enterRail(w, CHUTE_E, K.PIPE_V); ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t; return; }
      if (s.kind === 'scoop') closeMenu(w, 2);
      // the stopwatch drops the ball off the front of the pier, somewhere across it, into the F I T lanes
      if (s.kind === 'watch' && GP.div) {
        // (gym-div) out of the chute's end through its flap, to the left over the top, falling into the F I T lanes
        closeMenu(w, 0); w.hold = -1; release(w, s.x - 22, s.y + 4, s.kick[0] * (0.8 + 0.4 * rng(w)), s.kick[1] * jit(w, 0.3), 0); ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t; return;
      }
      if (s.kind === 'watch') { closeMenu(w, 0); w.hold = -1; release(w, s.x - 30 + rng(w) * 40, s.y + 10, (rng(w) - 0.5) * 120, s.kick[1] * jit(w, 0.2), 1); ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t; return; }
      // (gym-div) the rope's kicker: lit, the climber hauls the ball up the rope; dark, back up the deck
      if (s.kind === 'rope') {
        w.hold = -1; ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t;
        if (gateOpen(w)) { enterRail(w, ROPE, K.CLIMB_LIFT); ev(w, 'rope'); return; }
        release(w, s.x + 4, s.y - 4, s.kick[0] * K.ROPE_KICK * jit(w, 0.2), s.kick[1] * K.ROPE_KICK * jit(w, 0.1), 1); return;
      }
      // (gym-div) the locker: under the floor (LOCKER_T, the ball out of sight), up through the deck's hole into the medicine balls
      if (s.kind === 'locker') {
        if (w.holdT < hold + K.LOCKER_T) return;
        w.hold = -1; w.ropeUsed = false; ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t;
        const o = GP.lockerOut; release(w, o[0], ROOMS[0].y0 + o[1], -0.35 * K.LOCKER_V * jit(w, 0.15), -0.94 * K.LOCKER_V * jit(w, 0.1), 1); shot(w, 'lockerOut'); return;
      }
      if (s.kind === 'lap' && PIT_OUT && K.PIT_RAIL) { w.hold = -1; enterRail(w, PIT_OUT, K.PIT_OUT_V * jit(w, 0.1)); ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t; return; }
      const kx = s.kick[0] * jit(w, s.kind === 'lap' ? 0.05 : 0.15), ky = s.kick[1] * jit(w, s.kind === 'scoop' ? 0.08 : s.kind === 'lap' ? 0.05 : 0.3);      // (the pit's kick a narrow one: its way out is 11 wide)
      w.hold = -1; release(w, s.x + Math.sign(kx) * 4, s.y, kx, ky, s.fl); ev(w, 'holeOut'); w.relS = s.i; w.relST = w.t;
    }
  }
  function roomDrain(w) {
    if (w.mbStep) { w.mbGone = true; w.rail = -1; w.hold = -1; w.trap = -1; w.vx = 0; w.vy = 0; return; }      // (Stage B: a docking multiball's ball goes off the table, nothing else; stepMulti)
    w.stats.roomDrains++; w.stats.drainsR[w.room - 3]++; shot(w, 'foot');
    // a new ball's ball save, in a kit room: the ball back in the room's part (feedBall), nothing lost (once a ball)
    if (w.t < w.g.saveUntil) { w.g.saveUntil = -1; w.stats.E.saves++; feedBall(w, w.room, true); note(w, 'Ball saved', 'big'); ev(w, 'feed'); return; }
    loseBall(w, 'drain');
  }
  function footDrain(w) {
    if (w.mbStep) { w.mbGone = true; w.rail = -1; w.hold = -1; w.trap = -1; w.vx = 0; w.vy = 0; return; }      // (Stage B: a docking multiball's ball goes off the table, nothing else; stepMulti)
    w.stats.footDrains++; shot(w, 'foot');
    const g = w.g;
    if (K.GYM_SAVE && w.t < g.gymSaveUntil && w.x > 110 && w.x < 490) {      // (between the flippers: the outlanes have their kickbacks)
      g.gymSaveUntil = -1; g.gymSaved++; w.stats.gymSaves = (w.stats.gymSaves || 0) + 1; toPlunger(w); note(w, 'Ball saved', 'big'); ev(w, 'feed'); ev(w, 'gymSave'); return; }
    loseBall(w, 'drain');
  }
  // A ball lost, past the gym's flippers or out of air (it stops where its air ran out). The last one ends the game;
  // otherwise the next is fed after DRAIN_WAIT (newBall).
  function loseBall(w, why) {
    if (w.mbStep) { w.mbGone = true; w.rail = -1; w.hold = -1; w.trap = -1; w.vx = 0; w.vy = 0; return; }      // (Stage B: a docking multiball's ball goes off the table, nothing else; stepMulti)
    const g = w.g;
    w.rail = -1; w.hold = -1; w.trap = -1; w.z = 0; w.simHold = -1; w.vx = 0; w.vy = 0; g.balls = Math.max(0, g.balls - 1);
    for (const r of MIS_ROOMS) { if (!keepMis(w, r)) failMis(w, r, 'lost with the ball'); g.M[r].menu = false; }
    if (g.S7 && g.S7.run >= 0) { g.S7.said = null; g.S7.run = -1; g.S7.cnt = 0; }
    w.stats.ballsLost++; if (why === 'oxygen') w.stats.lostAir++;
    ev(w, 'drain');
    if (g.balls === 0) { w.phase = 'over'; w.stats.end = why; note(w, why === 'oxygen' ? 'Out of oxygen' : 'Last ball lost', 'warn'); ev(w, 'over'); return; }
    note(w, (why === 'oxygen' ? 'Out of oxygen. ' : why === 'abandon' ? 'Ball abandoned. ' : 'Ball lost. ') + g.balls + (g.balls === 1 ? ' ball' : ' balls') + ' left', 'warn');
    w.phase = 'drain'; w.timer = 0;
  }
  // The next ball, its own tank full. Everything done stays done: drills, the gate, the hatch, the points, the best height.
  // (VP26, the owner 12-22: "when they lose the ball by either falling to the very bottom (or with a button that says abandon
  // ball) they will always come back to the highest room from where they fell". Every way up once opened stays open (12-10),
  // so the climb is never asked again: the ball is held on the left flipper of the highest room reached, g.top. Only a game
  // that never left the gym starts its next ball at the plunger, as before.)
  function newBall(w) {
    const g = w.g, top = Math.max(w.room, g.top);
    if (g.stage === 0 && top === 0) toPlunger(w); else feedBall(w, top);
    g.tal.ball = 0; g.o2 = K.O2_MAX; g.lowWarned = false; g.saveArm = true; g.E.skillArm = true; g.gymSaveUntil = -1; g.gymSaved = 0; g.climbSaveUntil = -1; g.climbSaveArm = false;
    // (a ball held in the tank or the hall gets the climb's save from its first flip, as a ball that climbed in gets it)
    if (K.CLIMB_SAVE && g.stage === 0 && (top === 1 || top === 2)) { g.climbSaveRoom = top; g.climbSaveArm = true; }
    kbArm(w, 0, -1);      // (gym-div: Space Cadet arms its kickbacks with every ball)
  }
  // ABANDON BALL (VP26, the owner 12-22): after a fall into a room below the highest one reached, the player may give the
  // ball up: it is lost as past the gym's flippers, and the next is held in the highest room (newBall). Offered only where it
  // helps: never in the highest room itself, never on the last ball (it could only end the game), never in a multiball.
  const canAbandon = (w) => w.phase === 'play' && !w.mb && w.room < w.g.top && w.g.balls > 1;
  function abandon(w) { if (!canAbandon(w)) return false; w.stats.abandoned = (w.stats.abandoned || 0) + 1; loseBall(w, 'abandon'); return true; }
  // The stages, one machine each (the owner's long game, 2026-11-28). A stage finished is a rank earned for good: a new
  // game starts at the stage it ended in, never further back. Only the training centre is built.
  const STAGES = [{ key: 'training', name: 'The training centre', rooms: [0, 1, 2], rank: 'Astronaut' },
    { key: 'rocket', name: 'The rocket', rooms: [3, 4, 5], rank: 'Pilot' }];
  if (STATION) STAGES[1].rooms.push(6);      // (the station tops the rocket's machine)
  const HUNG_BUOY = -1;      // (the hanging lifebuoy went with the drills; the rescue station's three stand in the right channel)
  BUMPERS.forEach((b, i) => { if (b[3] === 2) BEACONS.push(i); });
  // (the hanging lifebuoy's extra ball, once the hatch was open, went with the drills on 2026-11-30: a grade 3 mission gives one)
  const extraLit = () => false;
  function tick(w, dt) {
    w.acc += Math.min(dt, 0.1);
    while (w.acc >= DT) { stepOnce(w); w.acc -= DT; }
  }
  function steps(w, n) { for (let i = 0; i < n; i++) stepOnce(w); }

  // The story beat line and the room line.
  // (keep, 2026-12-26, the owner: "These should stay there till that task is completed": on a computer nothing takes the instruction's
  // place while it stands, not a waiting ball, a ride or the last mission's news; how to launch goes under it, storyForms' how)
  function beatText(w, keep) {
    if (w.phase === 'won') return w.g.stage === 0 ? 'Training complete' : w.g.S7 && w.g.S7.aboardT >= 0 ? (w.t - w.g.S7.boardT < S7K.FIN.blasts[S7K.FIN.blasts.length - 1][1] ? 'Getaway' : 'HQ destroyed') : 'Orbit';
    // while it spins the catch is announced once, on the board's own line, not here too (no second place to look)
    if (w.phase === 'over') return 'Game over';
    if (w.phase === 'held' && !keep) return w.feed ? 'Flip to launch' : 'Flip to start';
    // the rocket
    // (2026-12-02, the owner: "Ready the engines" said nothing of what to do. While a drill is left the line is the next one's
    // task, in the order its shots are lit on the table: the gauges, the arms, the fuel line)
    // (engines-1 model: the engines' missions, as the fuel tanks')
    if (w.room === 3 && K.ENG_MIS) { const M3 = w.g.M[3]; if (M3.menu) return 'Choose: ' + MISSIONS[3][M3.sel].name; if (M3.run >= 0) return MISSIONS[3][M3.run].steps[M3.step].say;
      if (w.g.igniteAt < 0) return M3.two ? misPanel(w, 3, keep).beat : 'Shoot the vent stack'; return w.t < w.g.liftAt ? 'Ignition' : 'The LOX line: up to the tanks'; }
    if (w.room === 3) { if (w.g.igniteAt < 0) return engTask(w).beat; return w.t < w.g.liftAt ? 'Ignition' : 'Up to the fuel tanks'; }
    // (the fuel tanks' missions since 2026-12-02: the menu, the step running, else the start shot or the way up)
    if (w.room === 4) { const M4 = w.g.M[4]; if (M4.menu) return 'Choose: ' + MISSIONS[4][M4.sel].name; if (M4.run >= 0) return MISSIONS[4][M4.run].steps[M4.step].say;
      return rocketOpen(w, 1) ? 'The feed chute: up to the capsule' : M4.two ? misPanel(w, 4, keep).beat : 'Shoot the pump'; }
    // (the capsule's missions since 2026-12-02: as the fuel tanks')
    if (w.room === 5) { const M5 = w.g.M[5]; if (M5.menu) return 'Choose: ' + MISSIONS[5][M5.sel].name; if (M5.run >= 0) return MISSIONS[5][M5.run].steps[M5.step].say;
      if (CAPB) return rocketOpen(w, 2) ? 'The left ramp: up through the open gate' : M5.two ? misPanel(w, 5, keep).beat : 'Shoot the life support ramp';
      return rocketOpen(w, 2) && K.ORBIT_WIN === 'way' ? 'Ride into orbit' : rocketOpen(w, 2) ? 'Life support ramp: choose Orbit' : 'Shoot the life support ramp'; }
    if (w.room === 6 && w.g.S7) { const S = w.g.S7, n = S.badge.reduce((a, b) => a + b, 0), left = Math.max(0, Math.ceil(S.until - w.t));      // (build 3: the final mission)
      if (S.dock === 'idle') return !keep && S.said && w.t - S.said.t < 3 ? S.said.beat : S.run >= 0 ? say7(S) : S.pick >= 0 ? 'Accept the ' + SIX[S.pick].name.toLowerCase() + ': the airlock' : 'Choose a badge: hit a lit arrow';
      if (S.dock === 'lit') return 'Shoot the airlock to attack';
      if (S.dock === 'call') return 'The crew are coming up';
      if (S.dock === 'run') return S.clamps < 4 ? 'Hit the latches' : !S.hard ? 'Shoot the airlock' : 'Shoot the open door';
      return 'Getaway'; }
    // the training rooms: the menu, the mission running and its part, else the start shot or the way up
    const M = w.g.M[w.room];
    if (M && M.menu) return 'Choose: ' + MISSIONS[w.room][M.sel].name;
    // (drogue-hint, 2026-12-11) on the ride while docking is the step, the line says the one thing a still picture cannot: when
    // to press (the amber ring under the cup's way, render3d's let-go mark; a first reader could not tell how to "let go")
    if (M && M.run >= 0 && !keep && w.room === 2 && w.phase === 'spin' && w.cfLow && MISSIONS[2][M.run].steps[M.step].part === 'drogue') return 'Flip at the amber ring';
    if (M && M.run >= 0) return MISSIONS[w.room][M.run].steps[M.step].say;     // (the mission's name is on the line under it)
    if (M && M.two && !wayOpen(w, w.room)) return misPanel(w, w.room, keep).beat;
    if (w.room === 0) return gateOpen(w) ? (CHAN ? 'The left ramp: up into the tank' : GP.div ? 'Climbing ramp: up the rope' : 'Up the climbing ramp') : 'Shoot the running track';
    if (w.room === 1) return hatchOpen(w) ? 'The way up: the red ramp' : 'Shoot the airlock';
    return hallOpen(w) ? (GUP ? 'Up the G-lane' : 'Ride the centrifuge') : 'Shoot the simulator';
  }
  const roomText = (w) => ROOMS[w.room].name + ', room ' + (STAGES[ROOMS[w.room].stage].rooms.indexOf(w.room) + 1) + ' of ' + STAGES[ROOMS[w.room].stage].rooms.length;
  // THE ENGINES' NEXT TASK (2026-12-02): the drill whose shots the table lights next (AMBER the gauges, then BLUE the arms,
  // then RED the fuel line; any can be done at any time), what to shoot for it, and how far it has got. beat: the story
  // line; forms: its detail, longest first
  const nextDrillR = (g, k) => [2, 1, 0].find((q) => g.drillR[k][q] < 0);
  function engTask(w) {
    const g = w.g, E = g.E, d = nextDrillR(g, 0), n = drillsDoneR(g, 0), of3 = 'drill ' + (n + 1) + ' of 3';
    if (d === 2) { const lit = E.gauges.filter(Boolean).length;
      return { beat: 'Light the four gauges', forms: [lit + ' of 4 lit, ' + of3, lit + ' of 4 lit', lit + ' of 4'] }; }
    if (d === 1) {
      const left = E.umbSide >= 0 ? K.UMB_WIN - (w.t - E.umbT) : -1;
      if (left > 0) { const s = Math.ceil(left) + ' s'; return { beat: 'Now the ' + SIDE[1 - E.umbSide] + ' arm', forms: [s + ' left, ' + of3, s + ' left', s] }; }
      return { beat: 'Hit an umbilical arm', forms: ['then the other within ' + K.UMB_WIN + ' s', 'then the other arm', 'then the other'] };
    }
    const spin = Math.max(E.pumpUntil[0], E.pumpUntil[1]) - w.t, rides = E.fuelRuns + ' of ' + K.FUEL_RUNS + ' rides';
    if (spin > 0) { const s = Math.ceil(spin) + ' s'; return { beat: 'Shoot the fuel line now', forms: ['the turbine spins ' + s + ', ' + rides, s + ', ' + rides, s] }; }
    return { beat: 'Hit a turbine', forms: ['then the fuel line while it spins, ' + rides, 'then the fuel line, ' + rides, rides] };
  }

  return { ARRIVE, K, DT, FL, SEG, CIRC, RAILS, TUBE, RAMP_G, RAMP_P, LOAD, RAMPS, DRAW, ROOMS, NECKS, BELTS, BUMPERS, WEIGHTS, PENNANTS, DROPS, BANKS, STANDS, MARKS,
    WATER, VENTS, CF, HATCH, SAUCERS, CANS, SLINGS, GUIDES, FOOTS, TOP_Y, FOOT_Y,
    PIN_FOOT, HOUSE, HOUSE_ROOMS, HOUSE_PAD, INLANES, OUTLANES, KICKS, KB_LOOK, kbReady, TRAPS, trapOpen, DEFLECT, GATES, LANE_X, LANE_Y, LANES, BACKSTROKE, HOSES1, LIGHTS1, PANELS1, wingAt, CAGE, HOSEB, LIGHTB, FLAGS,
    create, clone, setKeys, setPlunger, launch, tick, steps, stepOnce, railPos, roomOf, heightM, fmt, beatText, roomText, engTask, nextDrillR,
    canLit, ventOn, cupPos, cupVel, cupNear, wrapA, toPlunger, DRILLS, DOOR_SEG, gateOpen, drillsDone,
    DRILLS_T, HATCH_SEG, HATCH_Y, hatchOpen, drillsDoneT, HUNG_BUOY, extraLit, STAGES,
    DRILLS_H, GATE_H, BEACONS, hallOpen, drillsDoneH, GLF,
    ROCKET_TOP, ROCKET_DRAIN, RAMP_E, RAMP_T, RAMP_O, RAMPS_R, GATES_R, RCHECKS, R_DRILLS, rocketOpen, drillsDoneR, weight, nextStage, startIn, keepRoom, teach, DAILY, dayBall, holdBall, feedBall, LETOUT, heldAt, skipTo, canAbandon, abandon,
    LANE, railSide, misPassed, wayEarned, HALL, SIMR, GP, GYM, TRACK, WATCH, VAULT_ID, BAYF, ROPE, CHAN, JPH: !!(TANK && CHAN && HP.hatch), JHP, GUP, LADDER, LOCKER, ROPE_K, LAP_K, MEDBALLS, VAULT_IDS, VAULTB, TP, HP, HOIST, FEED, AIRLIFT, DIVE, PIPES, TUBES, TANK, LOOP, GANTRY, SUITB, chuteOff, wingFell, E6, POOL_EDGE, MISSIONS, EXAM, RANKS, RANK_PER, misPassed, wayEarned, misStep, misNeed, misClock, misPanel, CHOOSE, SIX, wayOpen, SIMFLY, picks, examReady,
    SAWS, EP, KIT, MULTS, LVL_PTS, SKILL_GAUGE, VALVES, PUMPS, UMB, THROTTLE, FREE_DROP, GAUGES, VENTS_E, RAMP_F, POSTS, pumpOn, stripLit, ventLit, ventTurn,
    ENG, RAMP_E2, CHUTE_E, STACK_HOLE, loxUp, STACK_UP, PIT_PIPE, HATCH_E, PIT_E,
    FP, TNK, CHUTE_ID, FEED_DOWN, PUMP, SPILLW, DRAINL, VALVE, BOLTS, VENT4, BOTTLES, FRAMES, boltLit, TGAUGES, LEAKS,
    STATION, ST7, ST7W, ST7DB, ST7FB, VALVES7, LATCH7, GANGWAY, PUMP7, PORT7, RIDE7, S7K, ORBL_: ORBL, swapBall, crewBall, st7Six, ballsIn,
    CP, CAP, LIFE, VENTR, CLIP, VENT5, STARS, FANS, RADIO, starLit, ORB, THRUSTERS, DOCKR, dockLit, DIP, DPORT, ORBL, DRG, DROGUE, CAPB, CPB, EVA, LANDH, STANDS, capGate,
    _rules: { refill, hitBumper, hitDrop, hitStand, catchBall, catchLow, graduate, letGo, hatchCatch, drogueCatch, drogueKick, cfGround, cfMap, cfNearest, cfPlan, cfClr, footDrain, railEnd, enterRail, completeDrill, passLane, completeDrillT, ride, loseBall, newBall, completeDrillH,
      completeDrillR, staging, orbit, roomDrain, lapE, armKick, fuelRide, bankE, gaugeE, ventE, laneSetE, stepKit,
      boltHit, bottleHit, gaugeHitF, leakHit, laneSetF, feedRide, valveIn, stepKitF,
      starHit, fanHit, lifeRide, stepKitC, toClip, dockPort, evaRide, pick7, accept7, part7, save7, st7Airlock, st7Latch,
      mis, pickMis, acceptMis, saveSecs, stepDone, passLaneD, openMenu, moveMenu, closeMenu, passMis, failMis, stepMis, spin, openWay, shutWay, toWatch, toCapsule } };
})();

if (typeof module === 'object' && module.exports) { module.exports = SIM; return; }

// ============================================================
// PAGE
// ============================================================
const UI = root.ZAM_UI;
const K = SIM.K;
const HARNESS = /[?&]harness=1(&|$)/.test(location.search);
// ?start=tank (or gym, hall): a test link. Every run on it, the restart button's included, begins with the ball held
// on that room's flipper. It records nothing, so a tester's runs never reach the analytics.
const START_ROOM = (() => { const m = /[?&]start=(gym|tank|hall|pad|tanks|capsule|station)(&|$)/.exec(location.search); return m ? ['gym', 'tank', 'hall', 'pad', 'tanks', 'capsule', 'station'].indexOf(m[1]) : -1; })();

// ---------- MODE ----------
// A zero-wide first frame must not read as a phone (DESIGN-SYSTEM 2).
const MODE = (matchMedia('(pointer: coarse)').matches ||
              (window.innerWidth > 0 && window.innerWidth < 768)) ? 'mobile' : 'desktop';
// (the page decided first, for its cover, with the same test: index.html. This is the one that counts)
document.body.classList.remove('mode-mobile', 'mode-desktop');
document.body.classList.add('mode-' + MODE);
const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- THE 3D WORLD ----------
// The world is drawn in 3D (render3d.js, three.js) on a WebGL canvas UNDER
// this one; this canvas draws only the chrome. ?flat=1, or a browser with no
// WebGL, gets a flat drawing of the same world instead.
const FLAT = /[?&]flat=1(&|$)/.test(location.search);
const glCanvas = document.getElementById('world3d');
let r3d = null;
let await3D = !FLAT && !!glCanvas, cover3D = null;     // the 3D is still coming (draw the wash, not the flat table); its cover until it shows

// ---------- CANVAS ----------
let LW, LH;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const gameWrap = canvas.parentElement;
canvas.style.touchAction = 'none';
// THE LOW CAMERA (the owner's wireframe, 2026-12-25; desktop only). ?low=3, 40 degrees, is the desktop's NORMAL VIEW (the owner,
// 2026-12-26: "Yes, make it normal"); ?low=0 is the view before it, 24 degrees. The trials stay on their links: ?low=1 the table as drawn, in
// a wide frame (16:9), its near end 97% of the frame's width and 3.6 times its far end; ?low=2 the same idea in the house frame
// (760 x 600); ?low=3 the middle ground (the owner, the same day: low is grand, but the whole room must be seen at a glance): the house
// frame, 40 degrees (?low=4: 46), and the view holds still on the whole room while the ball is in it. The scores stand down the left and the mission down the right, in the spaces beside the narrowing table.
const LOW = (() => { if (MODE === 'mobile') return null; const q = new URLSearchParams(location.search), n = q.has('low') ? +q.get('low') : 3;
  const L = n === 1 ? { w: 1067, h: 600, tilt: 62, fov: 65 } : n === 2 ? { w: 760, h: 600, tilt: 54, fov: 54 }
    : n === 3 ? { w: 760, h: 600, tilt: 40, fov: 40, hold: true }
    : n === 4 ? { w: 760, h: 600, tilt: 46, fov: 46, hold: true } : null;
  if (L) { L.tilt = +q.get('lowtilt') || L.tilt; L.fov = +q.get('lowfov') || L.fov; } return L; })();
// (its light: seen this low the lamp's straight reflection off flat parts blinds the left of the table, so it is turned down)
SIM.LOWVIEW = !!LOW;
if (LOW && root.WebGL2RenderingContext) { const P = root.WebGL2RenderingContext.prototype, o = P.shaderSource;
  P.shaderSource = function (sh, src) { return o.call(this, sh, src.replace('irradiance * specularBRDF *', '0.05 * irradiance * specularBRDF *').replace('ccIrradiance * BRDF_GGX_Clearcoat(', '0.05 * ccIrradiance * BRDF_GGX_Clearcoat(')); }; }
function setCanvasVars() {
  if (MODE === 'mobile') { LW = window.innerWidth; LH = window.innerHeight; safeBottom = readSafe('Bottom'); safeTop = readSafe('Top'); }
  else { LW = LOW ? LOW.w : 760; LH = LOW ? LOW.h : 600; }
  document.body.style.setProperty('--canvas-w', LW + 'px');
  document.body.style.setProperty('--canvas-h', LH + 'px');
}
let DPR = 1, SCALE = 1;
function resizeCanvas() {
  DPR = Math.max(1, Math.min(3, window.devicePixelRatio || 1));
  const rect = canvas.getBoundingClientRect();
  const dW = rect.width || LW, dH = rect.height || LH;
  const bW = Math.round(dW * DPR), bH = Math.round(dH * DPR);
  if (canvas.width !== bW) canvas.width = bW;
  if (canvas.height !== bH) canvas.height = bH;
  SCALE = Math.min(bW / LW, bH / LH);
  ctx.setTransform(SCALE, 0, 0, SCALE, 0, 0);
}
function fitFullscreen() {
  if (MODE === 'mobile') { gameWrap.style.width = window.innerWidth + 'px'; gameWrap.style.height = window.innerHeight + 'px'; return; }
  const active = document.body.classList.contains('focus-mode');
  if (!active) { gameWrap.style.width = ''; gameWrap.style.height = ''; return; }
  const vw = window.innerWidth, vh = window.innerHeight, aspect = LW / LH;
  let cw = vw, ch = Math.round(vw / aspect);
  if (ch > vh) { ch = vh; cw = Math.round(vh * aspect); }
  gameWrap.style.width = cw + 'px'; gameWrap.style.height = ch + 'px';
}
function onResize() {
  if (MODE === 'mobile') setCanvasVars();
  fitFullscreen(); resizeCanvas(); layout(); render();
}

// ---------- AUDIO ----------
const newSfx = () => root.ZSFX.create({ storageKey: 'zam.ascent.sfx', gain: 2.5 });
let sfx = root.ZSFX ? newSfx() : null;      // (a phone that took the sound away gets a new one: sounds.js wake)
let soundOn = sfx ? sfx.isOn() : false;
// The machine's own sounds (lacerta/sounds.js): the flippers, every hit, the rolling. Three versions of each to
// choose from by ear: ?flip=r|f|a|b|c &hit=r|a|b|c &roll=r|a|b|c. The defaults are the recordings (r), with the
// owner's synthesized picks (c, b, a) playing until they load.
const SND_PICK = (() => { const q = new URLSearchParams(root.location ? root.location.search : ''), p = {};
  for (const k of ['flip', 'hit', 'roll']) { const v = q.get(k); if (v && /^[abcrf]$/.test(v)) p[k] = v; } return p; })();
const snd = sfx && root.ASCENT_SOUNDS ? root.ASCENT_SOUNDS.create(sfx, { pick: SND_PICK,
  renew() { const n = newSfx(); n.setOn(soundOn); if (!n.ensureAudio()) return null; return (sfx = n); } }) : null;
// (2026-12-26, the owner's iPhone lost its sound for good after another app) A finger may start sound only as it LIFTS, so the
// lift is listened for, before anything else hears it: sounds.js, BACK FROM ANOTHER APP
if (snd && root.document) {
  const wake = (e) => snd.wake(e.type === 'touchend' || e.pointerType === 'touch');
  for (const n of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(n, wake, { capture: true, passive: true });
  const seen = () => { if (document.hidden) snd.away(); else snd.back(); };
  document.addEventListener('visibilitychange', seen); window.addEventListener('pageshow', seen); window.addEventListener('focus', seen);
  window.addEventListener('pagehide', () => snd.away());
  window.addEventListener('shell-away', () => snd.leave()); window.addEventListener('shell-back', () => snd.enter());      // (the iPhone app)
}
// THE BED UNDER THE PLAY (2026-12-26, sounds.js THE BED): the room's own air. The owner heard it with and without music and chose "Room only".
// ?bed=off: none (a test link)
const BED = !/[?&]bed=off(&|$)/.test(location.search);
function bedSound(w) {
  if (!snd || !BED || !soundOn) return;
  // (the cover, the look-up and the ending have their own music; under a card it steps back by half)
  const own = covered || intro || (w.phase === 'won' && !card);
  snd.bed(own ? null : SIM.ROOMS[w.room].key, card ? 0.5 : 1);
}
// THE MACHINE IN THE HAND (2026-12-27; every hit its own feel 2026-12-28, the owner: "add vibrations especially when the ball hits bumpers").
// Each: its rank (the strongest of a moment is the one felt), an Android phone's pattern in ms, and the iPhone app's knocks [kind, strength 0..1,
// after ms] (rigid = sharp, heavy = a thud, soft = a dull one; 'success', 'warning', 'error' are the phone's own). No iPhone browser has any.
// A flipper is felt only when it strikes the ball, not at every tap. None with reduced motion. With the sound off it stays: a phone on silent
// is where it is wanted
const FEEL = {
  bump: [5, 24, [['rigid', 1]]], sling: [5, 20, [['rigid', 0.8]]], kick: [6, 28, [['heavy', 1]]], plunge: [6, 24, [['heavy', 0.9]]],
  letgo: [4, 18, [['medium', 0.9]]], throw: [4, 18, [['medium', 0.9]]], drop: [4, 15, [['medium', 0.85]]], stand: [3, 13, [['medium', 0.7]]],
  door: [4, 20, [['heavy', 0.8]]], clank: [4, 16, [['rigid', 0.7]]], clack: [3, 12, [['rigid', 0.6]]], trap: [5, 24, [['heavy', 0.9]]],
  hole: [3, 14, [['soft', 0.9]]], holeOut: [4, 18, [['medium', 0.9]]], catch: [3, 14, [['soft', 0.9]]], rail: [2, 10, [['soft', 0.6]]],
  bank: [7, [16, 50, 16], [['medium', 0.9], ['medium', 0.9, 80]]], clamp: [7, 34, [['heavy', 1]]], hardDock: [8, [40, 60, 40], [['heavy', 1], ['heavy', 1, 130]]],
  gymSave: [8, [18, 60, 18], [['medium', 1], ['medium', 1, 110]]], climbSave: [8, [18, 60, 18], [['medium', 1], ['medium', 1, 110]]],
  liftoff: [8, [60, 30, 60, 30, 90], [0, 70, 140, 210, 280, 350, 420, 500, 580].map((t, i) => ['soft', 1 - i * 0.07, t])],
  drain: [8, 45, [['heavy', 1], ['soft', 0.8, 120]]], fall: [8, 45, [['heavy', 1], ['soft', 0.8, 120]]],
  misFail: [9, [25, 60, 25], [['warning', 1]]], misPass: [10, [22, 50, 34], [['success', 1]]], rank: [10, [22, 50, 34], [['success', 1]]],
  win: [10, [30, 60, 30, 60, 60], [['success', 1]]], over: [11, [45, 80, 70], [['error', 1]]],
};
const shellFeel = typeof root.lacertaFeel === 'function' ? root.lacertaFeel : null;
const canBuzz = MODE === 'mobile' && !REDUCED_MOTION && (!!shellFeel || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function'));
let buzzAt = -1e9, buzzRank = 0;
// a plain knock, by how hard: the ball struck by a flipper, or thrown at a wall or a post (a gentle touch is nothing)
function hitFeel(w) {
  const v = w.hitV || 0, k = Math.max(0, Math.min(1, (v - 260) / 900));
  if (w.hitK === 'flipper') return [2, 8 + Math.round(6 * k), [['light', 0.5 + 0.5 * k]]];
  return v > 650 ? [1, 7 + Math.round(5 * k), [['light', 0.25 + 0.5 * k]]] : null;
}
function buzz(w) {
  if (!canBuzz || !w.events.length) return;
  let best = null; for (const e of w.events) { const p = e === 'hit' ? hitFeel(w) : FEEL[e]; if (p && (!best || p[0] > best[0])) best = p; }
  // (70 ms apart, or a rattle in the bumpers is one long buzz; a stronger one cuts in)
  const now = performance.now(); if (!best || (now - buzzAt < 70 && best[0] <= buzzRank)) return; buzzAt = now; buzzRank = best[0];
  try { if (shellFeel) shellFeel(best[2]); else navigator.vibrate(best[1]); } catch (_) {}
}
function playEvents(w) {
  buzz(w);
  if (!sfx || !soundOn) { w.events.length = 0; w.hitV = 0; return; }
  let n = 0;
  const kicked = w.events.includes('sling') || w.events.includes('bump') || w.events.includes('kick');
  // (2026-12-22, step 4) a mission passed and a promotion have their own sounds, first in the frame and alone: the last step's
  // bells and the old 'extra' chimes stand down for them. A promotion's brass follows the pass's run of bells
  const passed = w.events.includes('misPass');
  if (passed && !(snd && snd.ding('pass'))) sfx.play('win');
  if (w.events.includes('rank') && snd) snd.theme(true, 'rank');
  for (const e of w.events) {
    if (n > 3) break;
    if (passed && (e === 'extra' || e === 'bank' || e === 'catch' || e === 'lane')) continue;
    if (snd && e === 'flip') { snd.flip(true); n++; }
    else if (snd && e === 'unflip') { snd.flip(false); n++; }
    else if (snd && e === 'bump') { snd.hit('bumper', 900, w.x); snd.ding('bumper'); n++; }
    else if (snd && e === 'sling') { snd.hit('sling', 900, w.x); n++; }
    else if (snd && e === 'kick') { snd.hit('kick', 900, w.x); n++; }
    else if (snd && e === 'letgo') { snd.hit('kick', 700, w.x); n++; }      // the centrifuge let go by the player: the cup's catch springs
    else if (snd && e === 'clean' && snd.ding('bank')) { n++; }             // a clean launch through the hatch
    else if (snd && e === 'hit') { if (!kicked && w.hitK) { snd.hit(w.hitK, w.hitV, w.x); n++; } w.hitV = 0; }
    else if (snd && (e === 'rail')) { snd.hit('rail', 900); n++; }
    else if (snd && (e === 'door' || e === 'clank')) { snd.hit('steel', 1200, w.x); n++; }
    else if (snd && (e === 'drop' || e === 'stand') && snd.ding('target')) { n++; }   // the knock is its 'hit'; the bell scores it
    else if (snd && (e === 'lane' || e === 'canLit') && snd.ding('lane')) { n++; }
    else if (snd && (e === 'bank' || e === 'catch') && snd.ding('bank')) { n++; }
    else if (snd && e === 'o2' && snd.ding('o2')) { n++; }
    else if (snd && (e === 'gateOpen' || e === 'neck' || e === 'throw' || e === 'win' || e === 'extra') && snd.ding('gate')) { n++; }
    else if (snd && e === 'plunge' && snd.cue('plunge', null, w.lastPull)) { n++; }
    else if (snd && e === 'plunge') { snd.hit('plunge'); n++; }
    // the machine's other moments (they were the old electronic tones; the tones stay as the fallback until the
    // recordings are in): a drain that ends the run is the trough and then the run's end, not both falls of bells
    else if (snd && e === 'drain' && snd.cue(w.events.includes('over') ? 'trough' : 'drain', w.x)) { n++; }
    else if (snd && (e === 'fall' || e === 'over' || e === 'low' || e === 'feed' || e === 'launch') && snd.cue(e, w.x)) { n++; }
    else if (snd && e === 'hole' && snd.cue('catch', w.x)) { n++; }
    else if (snd && e === 'holeOut') { snd.hit('kick', 900, w.x); n++; }
    else if (snd && e === 'rampFail' && snd.cue('rampBack', w.x)) { n++; }
    else if (snd && (e === 'blast' || e === 'blastBig') && snd.cue(e, 300)) { n++; }      // (pass H: the HQ's blasts, a deeper thud)
    else if (snd && e === 'gate' && snd.cue('flap', w.x)) { n++; }      // a one-way gate's flap: it was silent
    else if (snd && e === 'splash' && snd.cue('splash', w.x, Math.min(1, Math.hypot(w.vx, w.vy) / 900))) { n++; }   // into the tank's water: as hard as it went in
    else if (snd && e === 'bubbles' && snd.cue('bubbles', w.x)) { n++; }
    else if (e === 'flip') { sfx.tone(150, 0.035, 0.07, 'square'); n++; }
    else if (e === 'bump') { sfx.tone(180, 0.07, 0.09, 'triangle'); n++; }
    else if (e === 'sling') { sfx.tone(300, 0.04, 0.07, 'square'); n++; }
    else if (e === 'drop' || e === 'hole') { sfx.play('drop'); n++; }
    else if (e === 'stand') { sfx.play('pop'); n++; }
    else if (e === 'bank') { sfx.play('finish'); n++; }
    else if (e === 'plunge') { sfx.tone(200, 0.08, 0.08, 'triangle'); n++; }
    else if (e === 'launch') { sfx.play('start'); n++; }
    else if (e === 'holeOut' || e === 'letgo') { sfx.play('thump'); n++; }
    else if (e === 'clean') { sfx.play('success'); n++; }
    else if (e === 'o2') { sfx.play('unlock'); n++; }
    else if (e === 'neck' || e === 'extra') { sfx.play('success'); n++; }
    else if (e === 'rampFail' || e === 'clank' || e === 'door') { sfx.play('land'); n++; }
    else if (e === 'gateOpen') { sfx.play('unlock'); n++; }      // (a drill done already sounds as its bank: 'bank')
    else if (e === 'splash') { sfx.tone(260, 0.12, 0.05, 'sine'); n++; }
    else if (e === 'bubbles') { sfx.tone(520, 0.08, 0.03, 'sine'); n++; }
    else if (e === 'fall') { sfx.play('fail'); n++; }
    else if (e === 'drain') { sfx.play('error'); n++; }
    else if (e === 'low') { sfx.tone(330, 0.25, 0.05, 'triangle'); n++; }
    else if (e === 'catch') { sfx.play('finish'); n++; }
    else if (e === 'throw' || e === 'win') { sfx.play('win'); n++; }
    else if (e === 'over') { sfx.play('fail'); n++; }
  }
  w.events.length = 0;
}
// the ball travelling: on the table, on a wire rail, under water; silent while it is held, waiting or behind a card
function rollSound(w) {
  if (!snd) return;
  const going = soundOn && !halted() && w.phase === 'play' && w.hold < 0;
  const where = !going ? '' : w.rail >= 0 ? 'rail' : w.wet ? 'water' : 'table';
  snd.roll(w.rail >= 0 ? Math.abs(w.rv) : Math.hypot(w.vx, w.vy), where, w.x);
}
let spinTone = 0;
function spinSound(w) {
  // the spin-up: a rising hum while the arm winds up, quiet and smooth
  if (!sfx || !soundOn || w.phase !== 'spin') return;
  const now = w.spinT;
  if (now - spinTone < 0.18) return;
  spinTone = now;
  sfx.tone(120 + 420 * Math.min(1, now / K.CF_SPIN), 0.2, 0.035, 'triangle');
}

// ---------- ANALYTICS ----------
const NOOP = { init(){}, gameStart(){}, levelStart(){}, levelComplete(){}, levelRestart(){}, hintUsed(){} };
const T = () => (START_ROOM >= 0 ? NOOP : (root.ZAM_TRACK || NOOP));
T().init('lacerta');

// ---------- COLOURS ----------
// Chrome takes tokens (shared/tokens.css), restated because canvas cannot read
// CSS variables. Nothing in the chrome is any other colour.
const C = {
  bgTop: '#1A2A45', bgMid: '#131F36', bgBot: '#0E1726',
  card: '#131F36', cardLine: 'rgba(255,255,255,0.12)', scrim: 'rgba(10,16,28,',
  ink72: 'rgba(255,255,255,0.72)', ink82: 'rgba(255,255,255,0.82)', ink90: 'rgba(255,255,255,0.90)', ink92: 'rgba(255,255,255,0.92)',
  white: '#FFFFFF', accent: '#C24A39', accentText: '#FF6B5C', sun: '#FFD23F', green: '#5DD39E', brand: '#B0E0E6',
  tint10: 'rgba(255,255,255,0.10)', tint07: 'rgba(255,255,255,0.07)',
};

// ---------- LAYOUT ----------
const SIDE_PAD = () => (MODE === 'mobile' ? 16 : 30);
const BAND = () => (MODE === 'mobile' ? 64 : 56);
// Phone: a drawer from the top (owner, 2026-11-28: "can this top section become a drawer"). At rest it is a strip of
// one row over a grabber and the oxygen's gauge: the story line, then the points, the oxygen's seconds, the balls and the
// height. Pulled down further it shows the controls row above it, and the game holds still while it is open. The bottom
// of the screen is the machine's: no band under it, and the apron and lockdown bar under the flippers are cropped off.
// STRIP_H IS 44, BELOW THE DESIGN SYSTEM'S 64 PX PHONE BAND, ON PURPOSE. That is the owner's own decision, 2026-12-08:
// shown the two fixes for what the bar hid (fix 1, each room framed a gap below the bar; fix 2, a slimmer one-row bar),
// the owner chose "Fix 1 and fix 2". It was two rows, 62 tall, until then. Do not "fix" it back to 64: the gap under
// it (PHONE_GAP) is what shows the ways in and out of each room, and every px the bar takes back is taken from the table
// on a short phone. 44 is ZAM_UI's touch target, the strip's own: any press on it goes to the drawer.
const DRAWER_ROW = 64;
// AN IPAD, UPRIGHT (2026-12-28, the owner: "Yes, build it", from ipad-layout-2026-12-28): the phone's table and touch, with a scoreboard
// across the top (drawBoard) in place of the strip and its drawer. 700 and up: the smallest iPad is 744 wide, the widest phone 440
const TAB_H = 164, TAB = () => MODE === 'mobile' && LW >= 700 && LH > LW, tabM = () => (LW > 900 ? 30 : 20), stripH = () => (TAB() ? TAB_H : 44);
// (The desktop's band stays 56, the design system's: it is a row of ZAM_UI's 44 round buttons with 6 over and under, and
// a button is never scaled per game. In fullscreen it has no band at all. Fix 1, the gap, applies there: DESK_GAP.)
let safeTop = 0;
const topBand = () => (MODE === 'mobile' ? safeTop + stripH() : BAND());
// the backbox, beside the machine. 340 across until 2026-11-29, when the owner found it as big as the game: "the game
// should have more real estate than the scoring side". At 248 the table's column is 438 across (it was 346).
const PANEL_W = 248, PANEL_GAP = 14;
// (2026-12-01, the owner: "with the game more inset": the desktop's table stands this far in from the frame's left edge,
// the backdrop's picture round it)
const TABLE_INSET = 56;
const botPad = () => (MODE === 'mobile' ? 0 : 8);
// How much of the wall the camera spans, top to bottom, in world units.
// Desktop: 1240, a whole room with a strip of the room above it (the next
// room is always in view). In the gym, 1070: the whole gym with a sliver of
// the pool over it and the apron's lip under the flippers, so the table is
// 16% wider in the frame than at 1240 (the apron's cards are below the frame
// while the ball is in play there). The camera eases between the two.
// Phone: the width decides the scale. PHONE_FIT world units fill the whole
// screen across, edge to edge: the cabinet's height ladder at the left, the
// plunger lane at the right, its outer rails cropped. The room's top edge sits
// just under the score bar, and its floor (PHONE_FOOT under its top: the drain's
// flap) at least PHONE_FOOT_GAP above the part of the screen the player can
// see (phoneFoot: clear of the home bar and of a toolbar laid over the page).
// A phone too short to hold the room that way shows the whole room narrower;
// a tall one has spare height under the flippers, the room's apron.
// (2026-12-07, the owner, on a phone: "The bottom of the screen is missing and the top part doesn't need to show". The
// floor sat exactly on the screen's foot, under the home bar, and a band of the room above showed under the score bar.)
// THE GAP UNDER THE BAR (2026-12-08, the owner chose it: "Fix 1 and fix 2"). With the room's top edge on the bar's foot,
// the bar hid the top of every room, and the top of a room is where its ways in and out are: the drain and flippers of
// the room above that a lost ball falls from, the plunger's arch, the ramp and rope tops, the hatches (the tilted table
// leans what stands near the top up into the bar). Measured, three quarters of what the ways draw was out of sight. Now
// the room's top edge sits PHONE_GAP of wall under the bar (DESK_GAP under the desktop's band), and the foot of the room
// above shows in that gap. This brings back a strip of the room above, which the 12-07 note took away; the owner chose it
// knowing that, to see where the ball comes from. A tall phone pays nothing (the table slides into the spare height
// under the flippers); a short one draws the table smaller to fit. The gap is chosen so about a tenth or less of the
// ways is out of sight at 390 x 844, 360 x 780, 430 x 932 and 390 x 664 (Safari's bars showing), with the least shrink.
// The gap is measured on the wall, in world units, not in px: what leans up into the bar is the room above's foot, and
// a wider phone draws it bigger (the same 56 px hid 15% at 430 wide and 7% on the short 390), so a gap of wall shows the
// same strip of the room above at every size, and a short phone's smaller table pays for fewer px of it.
// (Desktop, 2026-11-29: the camera came in with the wider column, 1240 to 900 and the gym's 1070 to 860, so the table fills
// it; the room's floor stays at the view's foot and the camera rises with the ball, as before.)
// THE CAMERA'S TILT (2026-11-29, the owner: the pieces "look like a flat 2d game rather than something 3 dimensional"):
// square to the wall the camera saw every part from straight above. It stands toward the flippers' end now and looks up
// the table, CAM_TILT degrees, through a CAM_FOV lens: bumpers' bodies, targets' faces, ramps' heights and walls' sides
// show. render3d fits the frustum so the same span of wall fills the view, so every framing rule here holds.
// (2026-12-01, the owner on the desktop frame: "weirdly cropped. There is an empty space at the top and the image overlaps
// the launcher at the bottom". The tilted table is wider at its foot than its top; framed by its height, its foot ran
// 13 past the view on either side, the plunger under the backbox. The desktop now has a longer lens (26 degrees, the
// approved 3D plans' game camera: less taper) and a span 9% wider, measured so the cabinet's outer faces at the foot
// just meet the view's sides. The phone keeps its framing: there the table fills the width at the top by design.)
// (then, the same day, "the game more inset" in a picture, TABLE_INSET: 11% wider again, the foot inside the inset view)
const SPAN_DESKTOP = 1088, SPAN_GYM = 1040, GYM_FOOT = LOW ? 2992 : 3025, CAM_TILT = LOW ? LOW.tilt : 24;
// (harness only: ?camfov= and ?camk= try another lens and another span on the desktop frame)
const CAM_Q = HARNESS ? new URLSearchParams(location.search) : null;
const CAM_FOV = (CAM_Q && +CAM_Q.get('camfov')) || (MODE === 'mobile' ? 36 : LOW ? LOW.fov : 26), CAM_K = (CAM_Q && +CAM_Q.get('camk')) || 1;
const PHONE_FIT = 620, PHONE_FOOT = 1012, PHONE_FOOT_GAP = 8;
// (harness only: ?gapp= and ?gapd= try other gaps)
const PHONE_GAP = (CAM_Q && CAM_Q.get('gapp') != null && +CAM_Q.get('gapp')) || 120, DESK_GAP = (CAM_Q && CAM_Q.get('gapd') != null && +CAM_Q.get('gapd')) || 130;
let view = { x: 0, y: 0, w: 0, h: 0 }, pills = [], plungerBtn = null, panel = null, panelUsed = null;
let cam = { cy: 2560, span: SPAN_DESKTOP, cx: 300, tilt: CAM_TILT, fov: CAM_FOV, cut: !!LOW && !LOW.hold }, camReady = false;
// WHAT A PHONE REALLY SHOWS (2026-12-07). The page is innerWidth x innerHeight, but its foot can be covered: the home bar
// (env(safe-area-inset-bottom), read through a probe element, since the page asks for viewport-fit=cover), or a toolbar
// laid over the page (the visual viewport ending above the layout viewport). In iOS 27.2's Safari (the simulator, an
// iPhone 17e) neither happens: innerHeight stops at the toolbar's top and the inset is 0. A web app on the home screen,
// or a browser in another app, has the home bar over the page's foot. (Not while pinch-zoomed: the visual viewport is
// then a window on the page, not what covers it.)
// safeTop (2026-12-28): the camera cutout over a full-screen app's top, 0 in a browser. The strip and the drawer come down by it, their ground runs up under it
let safeBottom = 0, safeProbe = null;
function readSafe(side) {
  if (MODE !== 'mobile' || !root.document || !document.body) return 0;
  if (!safeProbe) {
    safeProbe = document.createElement('div'); safeProbe.setAttribute('aria-hidden', 'true');
    safeProbe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding-bottom:env(safe-area-inset-bottom);padding-top:env(safe-area-inset-top)';
    document.body.appendChild(safeProbe);
    // (an app can report its cutout only after the page has opened, with no resize to say so: the strip then stood under it.
    // The probe's own size is the insets, so a change of it is watched)
    if (root.ResizeObserver) new root.ResizeObserver(() => { if (MODE === 'mobile' && (readSafe('Top') !== safeTop || readSafe('Bottom') !== safeBottom)) onResize(); }).observe(safeProbe, { box: 'border-box' });
  }
  return parseFloat(getComputedStyle(safeProbe)['padding' + side]) || 0;
}
// the foot of what the player can see, in frame units (the frame's own foot on desktop)
function phoneFoot() {
  if (MODE !== 'mobile') return LH;
  let cover = safeBottom;
  const vv = root.visualViewport;
  if (vv && vv.height > 0 && Math.abs((vv.scale || 1) - 1) < 0.01) cover = Math.max(cover, LH - (vv.offsetTop + vv.height));
  return Math.round(LH - Math.max(0, Math.min(LH * 0.3, cover)));
}
// Where a point of the wall lands in the view rect (0 its top, 1 its foot), for a point u spans below the view's centre
// (u -1/2 at the rect's top, 1/2 at its foot), and back: render3d's tilted camera (placeCamera fits the wall from cy - span/2
// to cy + span/2 into the rect, and a point between lands by the tangent of its angle from the lens). The flat table is
// straight: u + 1/2.
function camTan(u, tilt, fov) { const A = 0.5 / Math.tan(fov * Math.PI / 360), t = tilt * Math.PI / 180; return -u * Math.cos(t) / (A - u * Math.sin(t)); }
function camFracInv(g, tilt, fov) {
  const t = tilt * Math.PI / 180, A = 0.5 / Math.tan(fov * Math.PI / 360), tT = camTan(-0.5, tilt, fov), tB = camTan(0.5, tilt, fov);
  const T = tT - g * (tT - tB);
  return T * A / (T * Math.sin(t) - Math.cos(t));
}
// the phone's span: the width's (PHONE_FIT across), or more when the screen cannot hold the room and the gap over it
// (PHONE_GAP of wall over its top edge, at the view's top) down to its floor (PHONE_FOOT_GAP over phoneFoot)
function phoneSpan() {
  const spanW = PHONE_FIT * view.h / LW, g = (phoneFoot() - PHONE_FOOT_GAP - view.y) / view.h;
  const uF = g >= 1 ? 0.5 : camFracInv(Math.max(0.05, g), r3d ? CAM_TILT : 0, CAM_FOV);
  return Math.max(spanW, (PHONE_FOOT + PHONE_GAP) / Math.max(0.05, uF + 0.5));
}
// the desktop's: its own span (SPAN_GYM, SPAN_DESKTOP), or more when the room and DESK_GAP of wall over it would not fit
// between the band and the view's foot, where its floor (in the gym, the apron) stands
const floorOff = (room) => (room === 0 ? GYM_FOOT - SIM.ROOMS[0].y0 : 1030);
// A PHONE'S GYM SHOWS ITS LAUNCH LANE, ALWAYS (2026-12-28, the owner: "the entire game/camera shifts" at the launch). The lane is outside
// the 520 a phone shows at the foot, so the view leaned right while the ball waited and slid back as it left. Now the gym stands a little
// smaller (8% on an iPhone, nothing where the lane fits, an iPad) and as much to the left, from the first frame to the climb: gymFit
let gymK = null, laid = '';      // (laid: the screen render3d last laid out; nothing can be measured on it before that)
function gymFit() {
  if (MODE !== 'mobile' || !r3d || !(view.h > 0)) return { k: 1, cx: 300 };
  const key = [LW, LH, view.y, phoneFoot()].join(); if (laid !== key) return { k: 1, cx: 300 }; if (gymK && gymK.key === key) return gymK;
  const span = phoneSpan(), was = Object.assign({}, cam), Y = 2962, B = 595, probe = (k, cx) => { r3d.setView(Object.assign({}, was, { cy: gymCy(span * k), span: span * k, cx })); const a = r3d.project(cx, Y, 15)[0], b = r3d.project(B, Y, 15)[0]; return { px: (b - a) / (B - cx), b, a }; };
  let k = 1, cx = 300, p = probe(1, 300);
  if (p.b > LW - 8) { const L = 300 - p.a / p.px; for (let i = 0; i < 6; i++) { p = probe(k, cx); const R = B + 8 / p.px, seen = LW / p.px; k *= (R - L) / seen; cx = (R + L) / 2; } }
  r3d.setView(was); gymK = { key, k, cx }; return gymK;
}
// (its foot stays where it was; what the smaller table leaves is at the top, more of the pool)
const gymCy = (span) => SIM.ROOMS[0].y0 - PHONE_GAP + phoneSpan() - span / 2;
// where across the view stands: the gym's own, eased to the middle by the time the pool is up
const cxAt = (cy) => { const g = gymFit(); if (g.cx === 300) return 300; const u = Math.max(0, Math.min(1, (gymCy(phoneSpan() * g.k) - cy) / 700)); return g.cx + (300 - g.cx) * u * u * (3 - 2 * u); };
function spanFor(room) {
  if (MODE === 'mobile') return phoneSpan() * (room === 0 ? gymFit().k : 1);
  return Math.max(room === 0 ? SPAN_GYM : SPAN_DESKTOP, floorOff(room) + DESK_GAP + (LOW && LOW.hold && room === 0 ? 40 : 0)) * CAM_K;
}
function layout() {
  const vx = SIDE_PAD() + (MODE === 'mobile' ? 0 : TABLE_INSET), vy = topBand();
  const vw = MODE === 'mobile' ? Math.max(60, LW - SIDE_PAD() * 2) : Math.max(60, LW - SIDE_PAD() * 2 - PANEL_W - PANEL_GAP - TABLE_INSET);
  const vh = Math.max(60, LH - topBand() - botPad());
  view = LOW ? { x: LOW.hold ? -20 : 0, y: 10, w: LW, h: LH - 10 } : { x: vx, y: vy, w: vw, h: vh };
  // (the backbox is the whole column right of the table since 2026-11-30, the owner: the picture behind the scores
  // should "fill up" the margins round it. Its picture runs from the frame's top to its foot and to its right edge;
  // its title and displays start under the band's height, as before)
  panel = MODE === 'mobile' ? null : { x: vx + vw, y: 0, w: LW - vx - vw, h: LH, top: topBand() };
  // the phone's plunger button stands on the machine now, at the foot of the right outlane (x 478 on the wall): right
  // of the right flipper, left of the plunger lane where the ball waits, both empty while it waits. Placed by the
  // phone's scale, so a short phone (a smaller table) keeps it off the flipper too. (2026-12-07: its foot 12 over what the
  // player can see, clear of the home bar; on a tall phone that is the apron under the flippers)
  const kPh = vh / spanFor(0);
  plungerBtn = MODE === 'mobile' ? { cx: LW / 2 + (478 - 300) * kPh, cy: phoneFoot() - 12 - UI.PILL.iconW / 2, r: UI.PILL.iconW / 2 } : null;
  if (TAB()) { plungerBtn.cy = phoneFoot() - (LW > 900 ? 64 : 54); if (drawer.u || drawer.drag) { drawer.u = drawer.to = 0; drawer.drag = null; } }
  if (LOW) panel = { x: LW, y: 0, w: 0, h: LH, top: 0 };
  cam.span = spanFor(world ? world.room : 0);
  if (r3d) {
    backdropOf = ''; stepBackdrop();
    r3d.layout(LW, LH, view, DPR);
    laid = [LW, LH, view.y, phoneFoot()].join(); gymK = null; cam.span = spanFor(world ? world.room : 0); cam.cx = cxAt(cam.cy);
    r3d.setView(cam);
  }
}
// world units to the frame: a point on the wall (or h out from it)
function W2S(x, y, h) {
  if (r3d) return r3d.project(x, y, h || 0);
  const k = view.h / cam.span;
  return [view.x + view.w / 2 + (x - cam.cx) * k, view.y + view.h / 2 + (y - cam.cy) * k];
}

// ---------- STATE ----------
// The ranks earned, kept on this device: a stage finished is never lost (the owner's long game, 2026-11-28). A returning
// player lands in the furthest stage they have reached (DESIGN-SYSTEM 10.1: the next thing they were going to do, never a
// menu); the map (its button appears once a rank is earned) starts any stage they have reached.
const RANKS_KEY = 'zamborin.ascent.ranks';
function ranksEarned() { try { const r = JSON.parse(localStorage.getItem(RANKS_KEY) || '[]'); return Array.isArray(r) ? r : []; } catch (_) { return []; } }
function saveRank(stage) { const k = SIM.STAGES[stage].key, r = ranksEarned(); if (r.indexOf(k) >= 0) return; r.push(k); try { localStorage.setItem(RANKS_KEY, JSON.stringify(r)); } catch (_) {} }
// THE BESTS (2026-12-22, the audit's step 4, "reasons to come back"): the best score and the highest room, kept on this device.
// Written as they happen (a new room, a lost ball, the end, leaving the page), so a run walked away from still counts. A test
// link's run never does. `bestWas` is what they were when this run began: what the end card compares with.
const BEST_KEY = 'zamborin.ascent.best';
function readBest() {
  try {
    const q = JSON.parse(localStorage.getItem(BEST_KEY) || 'null') || {}, p = Number(q.points);
    return { points: p > 0 && isFinite(p) ? Math.floor(p) : 0, room: SIM.ROOMS.findIndex((r) => r.key === q.room) };
  } catch (_) { return { points: 0, room: -1 }; }
}
let best = readBest(), bestWas = Object.assign({}, best);
function keepBest() {
  if (START_ROOM >= 0 || !world || !(world.g.points > 0)) return;
  const q = readBest(), p = Math.max(best.points, q.points, world.g.points), r = Math.max(best.room, q.room, world.stats.maxRoom);
  if (p === q.points && r === q.room) return;
  best = { points: p, room: r };
  try { localStorage.setItem(BEST_KEY, JSON.stringify({ points: p, room: SIM.ROOMS[r].key })); } catch (_) {}
}
const newBest = (w) => START_ROOM < 0 && bestWas.points > 0 && w.g.points > bestWas.points;
// the furthest stage reached: past every stage whose rank is earned, to the last one built
function furthestStage() { const r = ranksEarned(); let s = 0; while (s < SIM.STAGES.length - 1 && r.indexOf(SIM.STAGES[s].key) >= 0) s++; return s; }
const linkStage = () => (START_ROOM >= 3 ? 1 : START_ROOM >= 0 ? 0 : -1);
// THE ROOM CHECKPOINTS (2026-12-26). reached: the highest room this device has been in; any room up to it can be started from the map. AT: the
// room the next game starts in: the highest of the last game played, or the one picked on the map; the gym again once the HQ is won.
const AT_KEY = 'zamborin.ascent.at', TOP_ROOM = SIM.ROOMS.length - 1;
const reached = () => Math.max(0, best.room, SIM.STAGES[furthestStage()].rooms[0], START_ROOM < 0 && world ? world.g.top : 0);
function readAt() {
  let r = -1; try { r = SIM.ROOMS.findIndex((q) => q.key === localStorage.getItem(AT_KEY)); } catch (_) {}
  return r >= 0 ? Math.min(r, reached()) : SIM.STAGES[furthestStage()].rooms[0];
}
// DONE: the missions passed in each room not yet left by its way up, for the next game begun there (a room once left starts afresh)
const DONE_KEY = 'zamborin.ascent.done';
function readDone(r) {
  try { const q = JSON.parse(localStorage.getItem(DONE_KEY) || '{}')[SIM.ROOMS[r].key]; return Array.isArray(q) ? q.filter((k) => Number.isInteger(k) && k >= 0 && k < 6) : []; } catch (_) { return []; }
}
let doneWas = '';
function keepDone(w) {
  const r = w.g.top, S = r === 6 && w.g.S7, M = S || w.g.M[r], got = S ? (S.aboardT >= 0 ? [] : S.badge.map((q) => !!q)) : M ? M.passed.map((t) => t >= 0) : [], now = r + ':' + got.map(Number).join('');      // (the HQ's badges; none once it is brought down)
  if (START_ROOM >= 0 || now === doneWas) return; doneWas = now;
  try { const q = JSON.parse(localStorage.getItem(DONE_KEY) || '{}') || {}; for (let k = 0; k < r; k++) delete q[SIM.ROOMS[k].key];
    if (M) q[SIM.ROOMS[r].key] = got.map((q, k) => (q ? k : -1)).filter((k) => k >= 0); localStorage.setItem(DONE_KEY, JSON.stringify(q)); } catch (_) {}
}
// a new player's first game (SIM.teach), until they have once picked a mission and started it
const TAUGHT_KEY = 'zamborin.ascent.taught';
const isNew = () => { try { return !localStorage.getItem(TAUGHT_KEY) && best.room < 1; } catch (_) { return false; } };
let flipped = !isNew(), flipSaid = -9;      // (the flip buttons are told until the first flip)
// TODAY'S GOAL on this device: the last day one was met and how many days in a row. The day is UTC, as Comb's: the same goal for everyone at once.
// A game keeps the goal it began with, past midnight too. None on a test link, nor until a new player has learned to pick a mission.
const DAY_KEY = 'zamborin.ascent.day', dayNow = () => Math.floor(Date.now() / 864e5);
function readDay() { try { const q = JSON.parse(localStorage.getItem(DAY_KEY) || '{}') || {}; return { last: q.last | 0, run: Math.max(0, q.run | 0) }; } catch (_) { return { last: 0, run: 0 }; } }
const today = { day: 0, goal: null, done: false, seen: 0, run: 0, queue: [], begun: false };
function newDay() {
  const d = today.day = dayNow(), q = readDay(); today.goal = START_ROOM >= 0 || isNew() ? null : SIM.DAILY[d % SIM.DAILY.length];
  today.done = q.last === d; today.run = q.last >= d - 1 ? q.run : 0; today.seen = 0; today.queue = []; today.begun = false;
}
// every frame of play: a count gone up is told, and the goal met pays its ball. (Each waits its turn after the pop-up before it: a mission's
// own news comes at the same moment)
function stepDay(w) {
  if (w.phase === 'play') today.begun = true;
  const G = today.goal, Q = today.queue, last = w.notes[w.notes.length - 1];
  if (Q.length && (!last || w.t - last.t > 2.2)) { const t = Q.shift(); w.notes.push({ text: t, kind: 'big', t: w.t, desk: t }); }
  if (!G || today.done || w.phase === 'over') return;
  const k = G.at(w); if (k < G.n) { if (G.n > 1 && G.n < 10 && k > today.seen) { today.seen = k; Q.push('Today: ' + k + ' of ' + G.n); } return; }
  const q = readDay(); today.done = true;
  if (q.last !== today.day) { today.run = q.last === today.day - 1 ? q.run + 1 : 1; try { localStorage.setItem(DAY_KEY, JSON.stringify({ last: today.day, run: today.run })); } catch (_) {} SIM.dayBall(w); T().track && T().track('daily_played', { streak: today.run }); }
  Q.length = 0; Q.push('Today\'s goal met: extra ball');
}
const inRow = () => (today.run > 1 ? ', ' + today.run + ' days in a row' : '');
// the end card's line
function dayLine(w) {
  const G = today.goal; if (!G) return [];
  return [today.done ? 'Today\'s goal is met' + inRow() + '. A new one comes tomorrow.' : ('Today\'s goal: ' + G.say + '. ' + G.got(G.at(w))).trim()];
}
// ---------- THE LEADERBOARD (2026-12-27; api/lacerta-scores.js) ----------
// ON since 2026-12-28 (off: ?board=0, a start link, and the store build, which has no network). The game never waits for it: a ticket is asked for as a game's
// first ball goes, the score sent as the game ends, and if either fails nothing is shown and nothing else changes. No names, no accounts: a random id
// this browser made for itself, shown on the board as a call sign the server works out from it
const BOARD = START_ROOM < 0 && !root.LACERTA_STORE && !/[?&]board=0(&|$)/.test(location.search), BOARD_URL = '/api/lacerta-scores/';
const board = { run: null, data: null, sent: false, all: false };
function boardMe() {
  const K0 = 'zamborin.ascent.pilot'; try { const q = localStorage.getItem(K0); if (/^[0-9a-f]{32}$/.test(q || '')) return q; const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''); localStorage.setItem(K0, id); return id; } catch (_) { return null; }
}
const boardPost = (body) => fetch(BOARD_URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout ? AbortSignal.timeout(8000) : undefined }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('board ' + r.status))));
function boardNew() { board.run = null; board.data = null; board.sent = false; }
function stepBoard(w) {
  if (!BOARD || board.sent) return;
  if (board.run === null && w.phase === 'play') { board.run = ''; const mine = w; boardPost({ do: 'start' }).then((q) => { if (world === mine) board.run = q.run; }).catch(() => {}); }
  if ((w.phase === 'over' || wonAll(w)) && w.g.points > 0) { board.sent = true; const me = boardMe(), mine = w; if (!board.run || !me) return;
    boardPost({ do: 'end', run: board.run, me, score: Math.floor(w.g.points), room: w.stats.maxRoom }).then((q) => { if (world === mine) { board.data = q; if (manual) render(); } }).catch(() => {}); }
}
const nth = (n) => n + (n % 100 > 10 && n % 100 < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th');
const boardLine = () => { const D = board.data && board.data.day; return D && D.me ? ['Today\'s board: ' + nth(D.me.rank) + ' of ' + D.n + ', as ' + D.me.name + '. Your best today counts.'] : []; };
let atRoom = -1;
function keepAt(r) { if (START_ROOM >= 0 || r === atRoom) return; atRoom = r; try { localStorage.setItem(AT_KEY, SIM.ROOMS[r].key); } catch (_) {} }
const wonAll = (w) => w.phase === 'won' && w.g.S7 && w.g.S7.aboardT >= 0;
const nextRoom = (w) => (wonAll(w) ? 0 : w.g.top);      // where TRY AGAIN and Restart start
const newWorld = (room) => { const seed = Date.now() >>> 0; if (START_ROOM >= 0) return SIM.create({ seed, stage: linkStage() });
  newDay(); boardNew(); const w = SIM.startIn(SIM.create({ seed }), room, readDone(room)); for (let r = room + 1; r <= TOP_ROOM; r++) SIM.keepRoom(w, r, readDone(r)); return room === 0 && isNew() ? SIM.teach(w) : w; };
let world = null; world = newWorld(START_ROOM >= 0 ? 0 : readAt());
let card = null;             // 'rules' | 'over' | 'won' | 'map' | null: the first screen is the game
let guideBox = null;      // the rules card's 'Read the full guide' link, where it is on screen (phone only)
let rulesScroll = 0, firstLaunchDone = false, endShown = false, wonAt = -1, bestH = 0;
// a new game, in a room (by default the highest this game reached: game over restarts the room, never the climb)
function restart(room) {
  const r = room == null ? nextRoom(world) : room;
  keepBest(); bestWas = Object.assign({}, best);
  world = newWorld(r); keepAt(r);
  firstLaunchDone = false; endShown = false; wonAt = -1; heldL.clear(); heldR.clear(); heldP.clear(); keyL = keyR = keyP = false; camReady = false;
  begin();
}
// A run begins with the look-up, or, on the start link, with the ball already held in that room. There the ball waits
// on its flipper, the oxygen full and still, until the player's first press: nothing else (a lost focus, the drawer)
// may lower that flipper.
let startHold = false;
function begin() {
  startIntro(); startHold = false;
  if (START_ROOM < 0) { if (world.stats.from && SIM.STAGES[world.g.stage].rooms[0] !== world.stats.from) { intro = null; firstLaunchDone = true; } return; }      // (the look-up starts at a machine's foot: none for a game begun higher)
  holdAtStart(); intro = null; firstLaunchDone = true;
}
// (a rocket room's ball is held the way every rocket ball is, SIM.holdBall: its first flip arms the room's ball save, kickbacks
// and centre post. Cradled instead, the test link's first ball had none of them, 2026-12-02)
function holdAtStart() {
  // (VP26, 12-22: a start link counts every room below it as cleared, its way up open, as the climb would have left it, so a
  // fall back down climbs straight up again, as in the real game; the notes for those ways are not shown)
  const g0 = world.g;
  if (START_ROOM === 1 || START_ROOM === 2) { for (let r = 0; r < START_ROOM; r++) SIM._rules.openWay(world, r, true); g0.gateNoted = g0.hatchNoted = true; }
  if (START_ROOM === 6 && SIM.CAPB) { SIM.skipTo(world, 6); SIM._rules.openWay(world, 5, true); g0.gateRNoted[2] = true; g0.gate7 = true; }
  if (START_ROOM === 6) { world.g.stage = 1; cradle(6, 'L'); world.g.inPlay = false; startHold = true; return; }      // (the station, build 1: its ball cradled, no missions yet)
  if (START_ROOM >= 3) { SIM.skipTo(world, START_ROOM); SIM.holdBall(world, START_ROOM); } else cradle(START_ROOM, START_ROOM === 2 ? 'R' : 'L'); world.g.inPlay = false; startHold = true; }
// A room at rest: the ball held in the cradle of one raised flipper (the start link, and the harness's scenes).
function cradle(room, side) {
  const w = world, i = room * 2 + (side === 'L' ? 0 : 1), [x, y] = SIM.heldAt(room, side);
  w.phase = 'play'; w.g.inPlay = true; w.rail = -1; w.hold = -1;
  w.fa[i] = SIM.FL[i].up; w.fn[i] = 1;
  w.x = w.px = w.ax = x; w.y = w.py = w.ay = y; w.vx = w.vy = 0; w.room = room; w.g.minY = Math.min(w.g.minY, y);
  SIM.setKeys(w, side === 'L', side === 'R');
}

// ---------- THE FLAT WORLD (no WebGL, or ?flat=1) ----------
const FLAT_ART = [];
function flatArt() {
  if (FLAT_ART.length) return;
  for (const R0 of SIM.ROOMS) { const im = new Image(); im.decoding = 'async'; im.src = './art/' + R0.key + '.jpg'; FLAT_ART.push(im); }
}
function drawFlat() {
  flatArt();
  const k = view.h / cam.span, ox = view.x + view.w / 2 - cam.cx * k, oy = view.y + view.h / 2 - cam.cy * k;
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, LW, LH); ctx.clip();
  ctx.translate(ox, oy); ctx.scale(k, k);
  SIM.ROOMS.forEach((R0, i) => { const im = FLAT_ART[i]; if (im && im.complete && im.naturalWidth) ctx.drawImage(im, 0, R0.y0, 600, 1000); else { ctx.fillStyle = C.bgMid; ctx.fillRect(0, R0.y0, 600, 1000); } });
  ctx.fillStyle = 'rgba(40,150,200,0.25)'; ctx.fillRect(SIM.WATER.x0, SIM.WATER.y0, SIM.WATER.x1 - SIM.WATER.x0, SIM.WATER.y1 - SIM.WATER.y0);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  for (const wl of SIM.DRAW.walls) { ctx.strokeStyle = '#2E3440'; ctx.lineWidth = wl.w + 2; ctx.beginPath(); wl.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.stroke(); ctx.strokeStyle = '#C9D0DA'; ctx.lineWidth = Math.max(2, wl.w * 0.5); ctx.stroke(); }
  for (const r of SIM.RAILS) { ctx.strokeStyle = 'rgba(220,228,238,0.55)'; ctx.lineWidth = 6; ctx.beginPath(); for (let i = 0; i < r.n; i += 3) (i ? ctx.lineTo(r.X[i], r.Y[i]) : ctx.moveTo(r.X[i], r.Y[i])); ctx.stroke(); }
  for (const c of SIM.CIRC) { ctx.fillStyle = c[3] === 1 ? '#3A3F47' : '#C9D0DA'; ctx.beginPath(); ctx.arc(c[0], c[1], c[2], 0, Math.PI * 2); ctx.fill(); }
  for (const S of SIM.SLINGS) { ctx.fillStyle = '#C8301E'; ctx.beginPath(); S.pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); ctx.fill(); }
  for (const s of SIM.SAUCERS) { ctx.fillStyle = s.kind === 'can' ? (SIM.canLit(world, s.i) ? '#5DD39E' : '#2F4F44') : '#E8B22E'; ctx.beginPath(); ctx.arc(s.x, s.y, 14, 0, Math.PI * 2); ctx.fill(); }
  // the gym's gate while it stands: a steel bar across the ramp's mouth, its three drill lamps lit as each drill is done
  if (!SIM.GP.div && !SIM.gateOpen(world)) { const D = SIM.DOOR_SEG; ctx.strokeStyle = '#3A414D'; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(D.a[0], D.a[1]); ctx.lineTo(D.b[0], D.b[1]); ctx.stroke();
    [1, 2, 0].forEach((d, i) => { const u = (i + 0.5) / 3, x = D.a[0] + (D.b[0] - D.a[0]) * u, y = D.a[1] + (D.b[1] - D.a[1]) * u, on = world.g.drill[d] >= 0; ctx.fillStyle = on ? ['#FF3B2E', '#3E8CFF', '#FFB21E'][d] : ['#5A1A15', '#16305A', '#5A3F0C'][d]; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); }); }
  // the tank's hatch while it is shut: a steel plate under the neck, its three drill lamps lit as each is done
  if (!SIM.hatchOpen(world)) { const H = SIM.HATCH_SEG; ctx.strokeStyle = '#3A414D'; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(H.a[0], H.a[1]); ctx.lineTo(H.b[0], H.b[1]); ctx.stroke();
    [0, 1, 2].forEach((d) => { const u = (d + 0.5) / 3, x = H.a[0] + (H.b[0] - H.a[0]) * u, y = H.a[1] + (H.b[1] - H.a[1]) * u, on = world.g.drillT[d] >= 0; ctx.fillStyle = on ? ['#FF3B2E', '#FFB21E', '#3E8CFF'][d] : ['#5A1A15', '#5A3F0C', '#16305A'][d]; ctx.beginPath(); ctx.arc(x, y, 6, 0, Math.PI * 2); ctx.fill(); }); }
  if (!SIM.hallOpen(world)) { const H = SIM.GATE_H; ctx.strokeStyle = '#3A414D'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(H.a[0], H.a[1]); ctx.lineTo(H.b[0], H.b[1]); ctx.stroke();
    [0, 1, 2].forEach((d) => { const u = (d + 0.5) / 3, x = H.a[0] + (H.b[0] - H.a[0]) * u, y = H.a[1] + (H.b[1] - H.a[1]) * u, on = world.g.drillH[d] >= 0; ctx.fillStyle = on ? ['#FF3B2E', '#3E8CFF', '#FFB21E'][d] : ['#5A1A15', '#16305A', '#5A3F0C'][d]; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }); }
  // the rocket's: each gate while it stands, its lamps lit as its room's drills are done; each drill's standup, lit when done
  SIM.GATES_R.forEach((H, k) => { if (H.none || SIM.rocketOpen(world, k)) return; ctx.strokeStyle = '#3A414D'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(H.a[0], H.a[1]); ctx.lineTo(H.b[0], H.b[1]); ctx.stroke();
    [0, 1, 2].forEach((d) => { const u = (d + 0.5) / 3, x = H.a[0] + (H.b[0] - H.a[0]) * u, y = H.a[1] + (H.b[1] - H.a[1]) * u, on = world.g.drillR[k][d] >= 0; ctx.fillStyle = on ? ['#FF3B2E', '#3E8CFF', '#FFB21E'][d] : ['#5A1A15', '#16305A', '#5A3F0C'][d]; ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); }); });
  for (const Q of SIM.RCHECKS) { const T = SIM.STANDS[Q.id], on = world.g.drillR[Q.room - 3][Q.d] >= 0; ctx.fillStyle = on ? ['#FF3B2E', '#3E8CFF', '#FFB21E'][Q.d] : ['#5A1A15', '#16305A', '#5A3F0C'][Q.d]; ctx.fillRect(T[0] - T[4] - 4, T[1] - 5, T[4] * 2 + 8, 10); }
  const cp = SIM.cupPos(world.cfA); ctx.strokeStyle = '#D9DDE3'; ctx.lineWidth = 10; ctx.beginPath(); ctx.moveTo(SIM.CF.hx, SIM.CF.hy); ctx.lineTo(cp[0], cp[1]); ctx.stroke();
  ctx.fillStyle = '#E8B22E'; ctx.beginPath(); ctx.arc(cp[0], cp[1], 20, 0, Math.PI * 2); ctx.fill();
  for (let i = 0; i < SIM.FL.length; i++) { const f = SIM.FL[i], a = world.fa[i]; ctx.strokeStyle = world.fn[i] ? '#FFFFFF' : '#C9C3B6'; ctx.lineWidth = 22; ctx.beginPath(); ctx.moveTo(f.px, f.py); ctx.lineTo(f.px + Math.cos(a) * f.len, f.py + Math.sin(a) * f.len); ctx.stroke(); }
  if (world.phase !== 'drain' && world.phase !== 'over') { const g = ctx.createRadialGradient(world.x - 5, world.y - 6, 2, world.x, world.y, 15); g.addColorStop(0, '#FFFFFF'); g.addColorStop(1, '#9AA6B6'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(world.x, world.y, 15, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

// ---------- RENDER ----------
function drawWash() {
  const bg = ctx.createRadialGradient(LW * 0.32, 0, 0, LW * 0.32, 0, LW * 1.1);
  bg.addColorStop(0, C.bgTop); bg.addColorStop(0.6, C.bgMid); bg.addColorStop(1, C.bgBot);
  ctx.fillStyle = bg; ctx.fillRect(0, 0, LW, LH);
}
function fitText(s, max) {
  if (ctx.measureText(s).width <= max) return s;
  while (s.length > 4 && ctx.measureText(s + '...').width > max) s = s.slice(0, -1);
  return s + '...';
}
function wrap(text, width, font) {
  ctx.font = font;
  const words = text.split(' '), lines = []; let line = '';
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; if (ctx.measureText(t).width > width && line) { lines.push(line); line = wd; } else line = t; }
  if (line) lines.push(line);
  return lines;
}
const NOTE_COL = { big: C.white, warn: C.accentText, o2: C.green, score: C.ink92 };
function drawNote(nt) {
  ctx.font = '600 16px Inter, sans-serif';
  // (the low camera: beside the table on the right, under the mission, the owner's mark 12-25; never over the table)
  if (LOW) {
    const y0 = Math.max(236, lowBottom + 26), M = 28, wide = (n) => LW - M - lowEdge(y0 + n * 22 + 14, 1) - 28; let ls = [], n = 1;
    for (; n < 9; n++) { ls = wrapWords(nt.text, wide(n)); if (ls.length <= n) break; }
    const bw = Math.max(...ls.map((q) => ctx.measureText(q).width)) + 28, bh = ls.length * 22 + 14, x0 = LW - M + 8 - bw;
    ctx.fillStyle = 'rgba(19,31,54,0.92)'; UI.roundRectPath(ctx, x0, y0, bw, bh, 17); ctx.fill();
    ctx.fillStyle = NOTE_COL[nt.kind] || C.ink92; ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ls.forEach((q, k) => ctx.fillText(q, LW - M - 6, y0 + 19 + k * 22)); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    noteUsed = { lines: ls.length, gap: x0 - lowEdge(y0 + bh, 1), bottom: y0 + bh }; return;
  }
  const tw = Math.min(view.w - 24, ctx.measureText(nt.text).width + 32), cx = view.x + view.w / 2, cy = view.y + 24;
  ctx.fillStyle = 'rgba(19,31,54,0.92)'; UI.roundRectPath(ctx, cx - tw / 2, cy - 17, tw, 34, 17); ctx.fill();
  ctx.fillStyle = NOTE_COL[nt.kind] || C.ink92; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(fitText(nt.text, tw - 24), cx, cy + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
}
// THE MISSION MENU (the tank and the hall, 2026-11-30): while the hoist or the simulator has the ball, a card over the
// table's top: the room's four missions with their grades, the one chosen lit and its parts under it, the passed ones
// marked, and which buttons choose. The notes wait while it is open (no second place to look).
function drawMenu(w) {
  const M = (w.room === 1 || w.room === 2) && w.g.M[w.room];
  if (!M || !M.menu || card) return false;
  const list = SIM.MISSIONS[w.room], m = list[M.sel], pad = 16, rowH = 32;
  const cw = Math.min(view.w - 24, 380), cx = view.x + view.w / 2, x0 = cx - cw / 2;
  const parts = wrap(m.steps.map((q, i) => (i ? q.say.charAt(0).toLowerCase() + q.say.slice(1) : q.say)).join(', then ') + (m.clock ? ', all in ' + m.clock + ' s' : '') + '.', cw - pad * 2, '400 16px Inter, sans-serif');
  // on the half of the table the ball is not in (the hoist carries it up the screen while the menu is open)
  const ch = pad + 22 + 8 + list.length * rowH + 8 + parts.length * 22 + 10 + 22 + pad;
  // (a phone's foot is what the player can see, over the home bar: phoneFoot)
  const foot = MODE === 'mobile' ? phoneFoot() : view.y + view.h;
  let by = view.y + view.h; try { by = W2S(w.x, w.y, w.z || 0)[1]; } catch (_) { /* no camera yet */ }
  const y0 = by < view.y + view.h / 2 ? foot - ch - 12 : view.y + 12;
  ctx.fillStyle = 'rgba(19,31,54,0.94)'; UI.roundRectPath(ctx, x0, y0, cw, ch, 14); ctx.fill();
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = C.ink72; ctx.fillText('Choose a mission', x0 + pad, y0 + pad + 11);
  let y = y0 + pad + 22 + 8;
  list.forEach((q, k) => {
    const on = k === M.sel, done = M.passed[k] >= 0, cy = y + rowH / 2;
    if (on) { ctx.fillStyle = C.tint10; UI.roundRectPath(ctx, x0 + 8, y + 1, cw - 16, rowH - 2, 8); ctx.fill(); }
    for (let i = 0; i < 4; i++) { ctx.fillStyle = i < q.grade ? (done ? C.ink72 : C.sun) : C.tint10; ctx.beginPath(); ctx.arc(x0 + pad + 6 + i * 14, cy, 5, 0, Math.PI * 2); ctx.fill(); }
    ctx.font = (on ? '700' : '500') + ' 16px Inter, sans-serif'; ctx.fillStyle = done ? C.ink72 : on ? C.white : C.ink90;
    ctx.fillText(q.name + (k === 3 ? ', the exam' : ''), x0 + pad + 64, cy + 1);
    if (done) { ctx.textAlign = 'right'; ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = C.green; ctx.fillText('Passed', x0 + cw - pad, cy + 1); ctx.textAlign = 'left'; }
    y += rowH;
  });
  y += 8; ctx.font = '400 16px Inter, sans-serif'; ctx.fillStyle = C.ink90;
  for (const ln of parts) { ctx.fillText(ln, x0 + pad, y + 11); y += 22; }
  y += 10; ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = C.ink72;
  ctx.fillText(MODE === 'mobile' ? 'Tap left or right to choose' : 'Z and / choose', x0 + pad, y + 11);
  ctx.textBaseline = 'top';
  menuUsed = { x: x0, y: y0, w: cw, h: ch, bottom: y0 + ch, viewBottom: foot };
  return true;
}
let menuUsed = null;
function drawAwards(w) {
  // (2026-12-07, the owner: "the game does not load on 'Press any key to start' only the graphic on the side loads": since
  // load item 4 the page is alive while the table is built, and it asked for a press the table could not answer yet. Until the
  // table is up it says so; see loading3D. 2026-12-09, the owner: "a full splash image ... with a progress bar": the page's cover
  // (index.html, play.css) now stands over the whole frame until the table is up, with its loading bar, so nothing is said here)
  if (loading3D() && !card) return;
  if (intro && intro.wait && !card) { drawNote({ text: MODE === 'mobile' ? 'Tap to start' : 'Press any key to start', kind: 'big' }); return; }
  if (drawMenu(w)) return;
  // (a computer's pop-ups carry the news only: the instruction stands above them, deskStory)
  const desk = MODE !== 'mobile' || TAB(); let nt = w.notes[w.notes.length - 1];
  if (desk) { nt = null; for (const q of w.notes) if (q.desk) nt = { text: q.desk, kind: q.kind, t: q.t }; }
  // (today's goal, while a game's first ball waits)
  if (today.goal && !today.done && !today.begun && (w.phase === 'ready' || w.phase === 'held') && !(nt && w.t - nt.t < 2.2)) nt = { text: 'Today: ' + today.goal.short, kind: 'big', t: w.t };
  noteUsed = null; if (nt && w.t - nt.t < 2.2 && !card) drawNote(nt);
}
const hM = (w) => SIM.heightM(w.g.minY);
const fmtH = (m) => m.toFixed(1) + ' m';
const LOW_O2 = K.O2_LOW;
// ABANDON BALL (VP26, the owner 12-22): after a fall into a room below the highest one reached, one ZAM_UI pill gives the
// ball up; the next is held in the highest room (SIM.abandon). Shown only while it can fire (SIM.canAbandon: not in the
// highest room, not on the last ball); pressPill guards it again.
const ABANDON = 'Abandon ball';
const abandonOn = (w) => !!(SIM.canAbandon && SIM.canAbandon(w)) && !card && !(intro && intro.wait) && !(w.g.M && w.g.M[w.room] && w.g.M[w.room].menu);      // (not over a mission menu's card)
function drawHud() {
  const w = world;
  pills = [];
  if (MODE === 'mobile') {
    if (TAB()) drawBoard(w); else drawDrawer(w);
    // on a phone: at the table's right margin under the notes' row (drawNote: 34 tall, centred 24 under the view's top, as
    // wide as its words), on the notes' own ground (it stands on the machine's art), away from the flippers' thumbs; not
    // while the drawer is pulled (the game is paused there)
    if (abandonOn(w) && drawer.u === 0) {
      const pw = UI.pillWidth(ctx, ABANDON), h = UI.PILL.h, cx = view.x + view.w - SIDE_PAD() - pw / 2, cy = view.y + 24 + 17 + 8 + h / 2;
      ctx.fillStyle = 'rgba(19,31,54,0.92)'; UI.roundRectPath(ctx, Math.round(cx - pw / 2), Math.round(cy - h / 2), pw, h, h / 2); ctx.fill();
      pills.push(Object.assign({ id: 'abandon' }, UI.drawPill(ctx, ABANDON, cx, cy, { w: pw })));
    }
  }
  else if (LOW) drawLow(w);
  else {
    // (the band runs over the table's column only since 2026-11-30: the backbox fills the whole column beside it,
    // top to bottom, and the story line is on its message display)
    // THE CONTROLS (2026-11-30, the owner, in fullscreen: the pills were "blocking the screen"; "move them to the top
    // left as just icons only"): ZAM_UI's round icon buttons. In the page's frame they stand at the band's left end; in
    // fullscreen the band goes, the table runs to the frame's top, and they stand outside the frame down the screen's
    // top-left corner, twins of the X in its top-right (index.html's #side-controls, drawn by syncSide).
    const ids = (hasMap() ? ['map'] : []).concat(['sound', 'restart', 'rules']);
    if (sideCtl()) { syncSide(abandonOn(w) ? ids.concat(['abandon']) : ids); bandUsed = { left: 0, right: panel ? panel.x : LW }; }      // (fullscreen: index.html's side pill)
    else {
      ctx.fillStyle = 'rgba(14,23,38,0.86)'; ctx.fillRect(0, 0, panel ? panel.x : LW, topBand());
      const cy = BAND() / 2, d = UI.PILL.iconW;
      let x = SIDE_PAD() + d / 2;
      for (const id of ids) {
        const box = UI.drawRound(ctx, x, cy); UI.drawIcon(ctx, id, x, cy, { on: id === 'sound' ? soundOn : card === 'map' });
        pills.push(Object.assign({ id }, box)); x += d + UI.PILL.gap;
      }
      const last = pills[pills.length - 1];
      bandUsed = { left: last.x + last.w, right: panel ? panel.x : LW };
      // (in the band: a pill finishing at its right margin, as Hint and Skip do, DESIGN-SYSTEM 4.2)
      if (abandonOn(w)) { const pw = UI.pillWidth(ctx, ABANDON), b = UI.drawPill(ctx, ABANDON, bandUsed.right - SIDE_PAD() - pw / 2, cy, { w: pw }); pills.push(Object.assign({ id: 'abandon' }, b)); bandUsed.right = b.x; }
    }
    drawPanel(w);
  }
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  // (not while the first visit waits for its first press: 'Tap to start' is then the one thing to do)
  if (plungerBtn && w.phase === 'ready' && !card && !intro && drawer.u === 0) {
    // (the camera is tilted since 2026-11-29, so the outlane's foot is found through it: the button stays on it)
    // (an iPad: off the art, in the margin at the plunger's right, under the right thumb, on the notes' ground)
    if (TAB()) plungerBtn.cx = Math.min(LW - 38, Math.max(r3d ? W2S(622, SIM.ROOMS[0].y0 + 985, 0)[0] + 40 : 0, LW - 22 - (LW > 900 ? 30 : 16)));
    else if (r3d) plungerBtn.cx = Math.max(UI.PILL.iconW / 2 + 8, Math.min(LW - UI.PILL.iconW / 2 - 8, W2S(478, 2990, 0)[0]));
    const { cx, cy: py } = plungerBtn;
    if (TAB()) { ctx.fillStyle = 'rgba(19,31,54,0.92)'; ctx.beginPath(); ctx.arc(cx, py, UI.PILL.iconW / 2, 0, Math.PI * 2); ctx.fill(); }
    UI.drawRound(ctx, cx, py);
    ctx.fillStyle = C.ink92; const pl = w.pull;
    ctx.fillRect(cx - 2, py - 11 + pl * 8, 4, 16 - pl * 8); ctx.fillRect(cx - 8, py + 6, 16, 4);
    // its words above it, on the notes' own ground: it stands on the machine's art now, not on a band
    ctx.font = '600 16px Inter, sans-serif'; const tw = ctx.measureText('Hold to pull').width + 24, ty = py - 22 - 10 - 15;
    const tx = Math.min(LW - (TAB() ? (LW > 900 ? 24 : 12) : SIDE_PAD()) - tw / 2, cx);
    ctx.fillStyle = 'rgba(19,31,54,0.92)'; UI.roundRectPath(ctx, tx - tw / 2, ty - 15, tw, 30, 15); ctx.fill();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.ink92;
    ctx.fillText('Hold to pull', tx, ty + 1); ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  }
}
// The story line: the beat, and where you are, longest form first (DESIGN-SYSTEM 10.3).
// (deskStory, a computer's: the instruction and its count or clock as if the ball were in play, and apart from them, how, what a
// waiting ball or a ride asks of the buttons: it goes with the instruction, never instead of it)
function deskStory(w) {
  const s = storyForms(w, true);
  s.how = w.phase === 'ready' || w.phase === 'held' ? storyForms(w).forms[0] : w.phase === 'spin' && SIM.beatText(w) !== SIM.beatText(w, true) ? SIM.beatText(w) : !flipped && w.phase === 'play' ? (MODE === 'mobile' ? 'Tap left or right to flip' : 'Z flips left, / flips right') : '';
  return s;
}
// (a new instruction blinks white twice as it comes up, so the change is seen; not with reduced motion)
const task = { beat: '', t: -9 };
function taskInk(w, beat) {
  if (beat !== task.beat || w.t < task.t) { task.beat = beat; task.t = w.t; }
  const u = w.t - task.t; return !REDUCED_MOTION && (u < 0.25 || (u > 0.5 && u < 0.75)) ? C.white : BOX.ink;
}
function storyForms(w, keep) {
  const beat = SIM.beatText(w, keep), R0 = SIM.ROOMS[w.room], held = w.phase === 'held' && !keep;
  if (w.phase === 'ready' && !keep) {
    const how = MODE === 'mobile' ? 'Hold the round button, let go to launch' : 'Hold Space, let go to launch';
    return { beat, forms: [how, 'Launch the ball'] };
  }
  // (build 3) THE STATION: the final mission's own count (badges lit), the docking's part, count and clock, then the rank
  if (w.room === 6 && w.g.S7 && !held) { const S = w.g.S7, n = S.badge.reduce((a, b) => a + b, 0), left = Math.max(0, Math.ceil(S.until - w.t));
    if (w.phase === 'won') return { beat, forms: ['Rank: Commander', 'Commander'] };
    if (S.dock === 'run') { const k = S.clamps < 4 ? 0 : !S.hard ? 1 : 2, part = ['Capture', 'Hard dock', 'Board'][k] + ', part ' + (k + 1) + ' of 3', cnt = k === 0 ? S.clamps + ' of 4' : '', clk = left + ' s left';
      return { beat, forms: [[part, cnt, clk], [cnt || part, clk], [clk]].map((a) => a.filter(Boolean).join(', ')), live: true }; }
    if (S.dock === 'call' || S.dock === 'aboard') return { beat, forms: ['Assault', 'Assault'] };
    if (S.dock === 'idle' && S.run >= 0) { const Q = SIM.SIX[S.run], c = S.cnt + ' of ' + Q.n; return { beat, forms: [Q.name + ', ' + c, c], live: true }; }
    const sv = S.saved ? ', ' + S.saved + ' s saved' : '';
    return { beat, forms: ['Badges lit: ' + n + ' of 6' + sv, 'Badges lit: ' + n + ' of 6', n + ' of 6 badges', n + ' of 6'] }; }
  // the training rooms: the menu's buttons; the mission running, its part, its count and its clock; else the missions
  // passed toward the way up (two, or the exam)
  if ((w.room <= 2 || w.room >= 4 || (w.room === 3 && K.ENG_MIS)) && w.phase !== 'won' && !held) {
    const M = w.g.M[w.room], st = SIM.misStep(w, w.room), open = w.room === 0 ? SIM.gateOpen(w) : w.room === 1 ? SIM.hatchOpen(w) : w.room === 3 ? SIM.rocketOpen(w, 0) : w.room === 4 ? SIM.rocketOpen(w, 1) : w.room === 5 ? SIM.rocketOpen(w, 2) : SIM.hallOpen(w);
    if (M.menu) return { beat, forms: MODE === 'mobile' ? ['Tap left or right to choose', 'Tap to choose'] : ['Z and / choose', 'Z or /'] };
    if (st) {
      const m = SIM.MISSIONS[w.room][M.run], need = st.n || 1, part = m.name + ', part ' + (M.step + 1) + ' of ' + m.steps.length;
      const fit = { fit: w.g.lanes, lanes: w.room === 2 ? w.g.lanesH : w.g.lanesP, ign: w.g.E.lanes, lox: w.g.F.lanes }[st.part], lim = SIM.misClock(M, m), cnt = fit ? fit.reduce((a, b) => a + b, 0) + ' of 3' : need > 1 ? M.cnt + ' of ' + need : '', left = lim != null ? lim - (w.t - M.t0) : st.clock ? st.clock - (w.t - M.stepT) : null;
      // (a clock that waits for the ball back at the flippers says so until it starts)
      const clk = M.wait ? (st.clock ? st.clock + ' s ' : '') + 'from the flippers' : left == null ? '' : Math.max(0, Math.ceil(left)) + ' s left';
      const f = [[M.two && cnt ? m.name : part, cnt, clk], [cnt || part, clk], [clk || cnt || part]].map((a) => a.filter(Boolean).join(', '));
      return { beat, forms: f, live: !!(cnt || clk) };      // (live: the running mission's own count or clock, see drawStrip)
    }
    if (!open && M.two) return { beat, forms: SIM.misPanel(w, w.room, keep).forms };
    if (!open) { const n = SIM.misPassed(M), of = K.MIS_WAY; return { beat, forms: ['Missions passed: ' + n + ' of ' + of, n + ' of ' + of + ' missions', n + ' of ' + of] }; }
  }
  // the rocket: a ball held on its flipper says how to start it; a room with its gate shut counts its drills
  // (2026-12-26) the next ball waiting in a part of its room: where it is, and what the press does
  if (held && w.feed) { const [does, short] = [null, ['opens the airlock', 'open the airlock'], ['swings the arm', 'swing the arm'], ['fires the flame pit', 'fire the flame pit'],
      ['fires the sinkhole', 'fire the sinkhole'], ['fires the docking port', 'fire the port'], ['opens the airlock', 'open the airlock']][w.feed];
    return { beat, forms: MODE === 'mobile' ? ['Tap to ' + short, 'Tap to launch'] : ['Z or / ' + does, 'Z or /'] }; }
  if (held) return { beat, forms: MODE === 'mobile' ? ['Tap a side to flip', 'Tap to flip'] : ['Z or / flips', 'Z or /'] };
  const counting = w.room === 3 && !K.ENG_MIS && w.phase !== 'won' && w.g.igniteAt < 0;      // (the fuel tanks' and the capsule's are missions now)
  // (the engines: the next task's progress, SIM.engTask; the other rocket rooms count their drills)
  if (counting && w.room === 3) { const T = SIM.engTask(w); return { beat, forms: T.forms.map((f) => f.charAt(0).toUpperCase() + f.slice(1)) }; }
  if (counting) { const n = SIM.drillsDoneR(w.g, w.room - 3); return { beat, forms: ['Drills done: ' + n + ' of 3', n + ' of 3 drills', n + ' of 3'] }; }
  const k = SIM.STAGES[R0.stage].rooms.indexOf(w.room) + 1;
  return { beat, forms: [R0.name + ', room ' + k + ' of 3', R0.name + ', ' + k + ' of 3', 'Room ' + k + ' of 3'] };
}
function o2Read(w) {
  const o2 = Math.max(0, w.g.o2), low = o2 <= LOW_O2 && w.phase !== 'won';
  return { o2, low, txt: Math.ceil(o2) + ' s', frac: o2 / K.O2_MAX, col: low ? C.accentText : C.green };
}
// a ball in the read-out: steel, lit from the upper left, its edge made of value (no outline)
function steelBall(cx, cy, r) { const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.15, cx, cy, r); g.addColorStop(0, C.white); g.addColorStop(1, C.ink72); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill(); }
function bar(x, y, wd, h, frac, col) {
  ctx.fillStyle = C.tint10; UI.roundRectPath(ctx, x, y, wd, h, h / 2); ctx.fill();
  if (frac > 0) { ctx.fillStyle = col; UI.roundRectPath(ctx, x, y, Math.max(h, wd * Math.min(1, frac)), h, h / 2); ctx.fill(); }
}
// DESKTOP: the backbox (owner, 2026-11-28, from their mock lacerta.psd). A painting, the title, and three displays: navy
// glass with a thin grey rim, yellow figures in Press Start 2P, the points in the big one, the height and the oxygen in
// the two under it. It is the machine's own art, so it takes the owner's type and colours, not the house's: Press
// Start 2P is the owner's choice, an exception to DESIGN-SYSTEM 8 for this panel only; the labels stay Inter.
// (2026-11-30, the owner: the painting "fill up the shaded area", the whole column beside the table, top to bottom;
// "the image behind the score should also change with each screen", so each room has its own painting, made in Figma
// in the pad's style and toned as the owner's Hue/Saturation layer toned it, each pixel 45% of the way from its
// lightness to its colour; the pad keeps the owner's own. And "in the white box for desktop, display the messages like
// Ready the engines, Drills done 0/3": a fourth display at its foot carries the story line, which was at the top
// band's right end.)
const PANEL_ART = ['panel-gym', 'panel-tank', 'panel-hall', 'backbox', 'panel-flight', 'panel-orbit', 'panel-station'];
const panelArt = [], panelPic = { room: -1, from: -1, t0: 0 };
let pixelReady = false;
const PIXEL = '"Press Start 2P", ui-monospace, monospace';
// (2026-12-29, the owner: the name's letters spaced by eye, as on the covers: the T one font pixel to the left, for the
// font leaves twice the usual gap before it, and the last A tucked under the T's arm. Starts in letter widths.)
const NAME_RUNS = [['LACER', 0], ['T', 4.875], ['A', 5.8024]], NAME_W = 6.8024;
function drawName(how, x, y, al) {   // how: 'strokeText' or 'fillText', in the font already set
  const u = ctx.measureText('L').width, x0 = x - (al === 'right' ? NAME_W : al === 'center' ? NAME_W / 2 : 0) * u, was = ctx.textAlign;
  ctx.textAlign = 'left'; for (const [t, e] of NAME_RUNS) ctx[how](t, x0 + e * u, y); ctx.textAlign = was;
}
const BOX = { fill: '#020B41', rim: '#676767', ink: '#E2D907', low: '#FF6B5C', title: '#FF9C00', titleEdge: '#FFFFFF' };
if (root.document && document.fonts && document.fonts.load) document.fonts.load('24px "Press Start 2P"').then(() => { pixelReady = true; if (manual) render(); }).catch(() => {});
// the room's painting first, then (once it has come) the rooms next to it: what is on screen loads before what is not
function panelImg(room) {
  if (!panelArt[room]) {
    const im = new Image(); im.decoding = 'async'; im.src = './art/' + PANEL_ART[room] + '.jpg?v=1'; panelArt[room] = im;
    im.onload = () => { for (const k of [room + 1, room - 1]) if (k >= 0 && k < PANEL_ART.length && !panelArt[k]) panelImg(k); if (manual) render(); };
  }
  return panelArt[room];
}
const imgReady = (im) => im && im.complete && im.naturalWidth > 0;
// The cabinet's right outer face (x 622 on the wall, its top 44 out) on the screen: a straight line, the same at any
// height of the climb (the camera moves along it). Returns where it crosses the frame's top (x0) and where it reaches
// the column (y1), or null when it never shows left of the column (no 3D, or a framing where the table is wider).
const PANEL_BLEED = 40;
// where the table's right wall meets the column: a line up the frame, from the projection of that wall's top (the gym's
// plunger lane's outer wall, or the room's own wall), so the panel's picture can run left to it above that point
function cabEdge(P) {
  if (!r3d || !world) return null;
  const xw = world.room === 0 ? 606 : SIM.ROOMS[world.room].xr + 4;
  const a = W2S(xw, cam.cy - 300, 40), b = W2S(xw, cam.cy + 300, 40);
  if (!(Math.abs(b[1] - a[1]) > 1) || !(Math.abs(b[0] - a[0]) > 0.01)) return null;
  const x0 = a[0] + (0 - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
  if (!(x0 < P.x - 0.5)) return null;
  const y1 = a[1] + (P.x - a[0]) * (b[1] - a[1]) / (b[0] - a[0]);
  return y1 > 0 ? { x0, y1: Math.min(LH, y1) } : null;
}
// ---------- THE BACKDROP (2026-12-01) ----------
// The owner: the dark margin beside the table made it look "like the edge of the table ... like a physical parlour game".
// No cabinet now; the table stands inset in a picture of the same family and colours as the backbox's. The owner's mock
// put the launch-pad painting there "for position only": each training room has its own companion to its backbox panel
// (art/side-<room>.jpg: the gym, the tank, the hall, the interest down their left side, where it shows), sharp and at its
// own brightness, fitted to the frame's height and set at its left edge; the rocket's three rooms have theirs too (the
// pad, the climb through the clouds, orbit). Right of the table, the backbox's own picture reaches left to the table's wall (drawPanel).
const BACKDROP = ['side-gym', 'side-tank', 'side-hall', 'side-pad', 'side-tanks', 'side-capsule', 'side-station'];
let backdropOf = '';
function backdropCss(room) {
  const wash = 'radial-gradient(110% ' + (110 * LW / LH).toFixed(3) + '% at 32% 0%, ' + C.bgTop + ' 0%, ' + C.bgMid + ' 60%, ' + C.bgBot + ' 100%)';
  if (TAB()) return 'url(./art/' + BACKDROP[room] + '.jpg?v=1) left bottom / auto 100% no-repeat, url(./art/' + PANEL_ART[room] + '.jpg?v=1) right bottom / auto 100% no-repeat, ' + wash;      // (both sides show on an iPad; the two pictures meet behind the table)
  if (LOW) return 'url(./art/' + BACKDROP[room] + '.jpg?v=1) left bottom / ' + (LW > 900 ? '38% auto' : 'auto 100%') + ' no-repeat, url(./art/' + PANEL_ART[room] + '.jpg?v=1) right bottom / ' + (LW > 900 ? '38% auto' : 'auto 100%') + ' no-repeat, ' + wash;
  return 'url(./art/' + BACKDROP[room] + '.jpg?v=1) left center / auto 100% no-repeat, ' + wash;
}
// (build 3) the room the view is on: the ball's, except in the station's ending, when the camera falls down the climb
function viewRoom(w) { if (!(w && w.phase === 'won' && w.g.S7 && w.g.S7.aboardT >= 0)) return w.room; const y = cam.cy; for (let r = SIM.ROOMS.length - 1; r >= 0; r--) if (y < SIM.ROOMS[r].y0 + 1000) return r; return 0; }
function stepBackdrop() {
  if (!r3d || !world) return;
  const vr = viewRoom(world), b = BACKDROP[vr] + ':' + LW + 'x' + LH; if (b === backdropOf) return;
  backdropOf = b; glCanvas.style.background = backdropCss(vr);
}
// words wrapped to a width in the current font
function wrapWords(text, width) {
  const out = []; let line = '';
  for (const wd of String(text).split(' ')) { const t = line ? line + ' ' + wd : wd; if (!line || ctx.measureText(t).width <= width) line = t; else { out.push(line); line = wd; } }
  if (line) out.push(line);
  return out;
}
// THE LOW CAMERA'S SIDES (see LOW): the table's edge on the screen at a height y (sd -1 the left, 1 the right), a straight line
// however far the climb has gone, then the scores to the left of it and the mission to the right, each as wide as the space there
function lowEdge(y, sd) {
  const x = sd < 0 ? -22 : 622, a = W2S(x, cam.cy - 300, 44), b = W2S(x, cam.cy + 300, 44);
  return a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
}
function drawLow(w, sf) {
  const M = 28, GAP = 18, O = o2Read(w), room = (y, sd) => (sd < 0 ? lowEdge(y, sd) - M : LW - M - lowEdge(y, sd) + (LOW.hold ? 6 : 0)) - GAP;
  const rim = (t, x, y, font, col, al) => { ctx.save(); ctx.font = font; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    const put = (how) => (t === 'LACERTA' ? drawName(how, x, y, al) : ctx[how](t, x, y));
    ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 1; ctx.lineWidth = 7; ctx.strokeStyle = C.scrim + '0.92)'; put('strokeText'); put('strokeText');
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.fillStyle = col; put('fillText'); ctx.restore(); };
  const rows = [['Points', String(Math.round(w.g.points)).padStart(6, '0'), BOX.ink], ['Height', hM(w).toFixed(1).padStart(4, '0'), BOX.ink],
    ['Oxygen', String(Math.ceil(O.o2)).padStart(3, '0'), O.low ? BOX.low : BOX.ink], ['Balls', String(Math.max(0, w.g.balls)), w.g.balls <= 1 && w.phase !== 'won' ? BOX.low : BOX.ink]];
  const bh = 42; let y = 28; const used = [];
  for (const [t, v, col] of rows) {
    const bw = Math.min(260, room(y + 8 + bh, -1)); rim(t, M, y, '800 15px Inter, sans-serif', C.white, 'left');
    ctx.fillStyle = BOX.fill; UI.roundRectPath(ctx, M, y + 8, bw, bh, 7); ctx.fill(); ctx.strokeStyle = BOX.rim; ctx.lineWidth = 1.5; UI.roundRectPath(ctx, M + 0.75, y + 8.75, bw - 1.5, bh - 1.5, 6.5); ctx.stroke();
    let sz = 22; ctx.font = sz + 'px ' + PIXEL; while (sz > 12 && ctx.measureText(v).width > bw - 24) { sz -= 1; ctx.font = sz + 'px ' + PIXEL; }
    ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(v, M + 12, y + 8 + bh / 2 + 1); used.push({ t, w: bw, size: sz, over: ctx.measureText(v).width - (bw - 24) }); y += 8 + bh + 24;
  }
  // the controls, ZAM_UI's round buttons, one under another below the scores
  y += -6 + UI.PILL.iconW / 2;
  for (const id of (hasMap() ? ['map'] : []).concat(['sound', 'restart', 'rules'])) {
    const cx = M + UI.PILL.iconW / 2; ctx.fillStyle = 'rgba(19,31,54,0.92)'; ctx.beginPath(); ctx.arc(cx, y, UI.PILL.iconW / 2, 0, Math.PI * 2); ctx.fill();
    const box = UI.drawRound(ctx, cx, y); UI.drawIcon(ctx, id, cx, y, { on: id === 'sound' ? soundOn : card === 'map' }); pills.push(Object.assign({ id }, box)); y += UI.PILL.iconW + UI.PILL.gap;
  }
  // the mission, right-aligned down the table's slope: each line as long as its own height allows
  const s = sf || deskStory(w), font = '16px ' + PIXEL, words = String(s.beat).toUpperCase().split(' '); let ly = 42, line = ''; ctx.font = font; const lines = [];
  for (const wd of words) { const t = line ? line + ' ' + wd : wd; ctx.font = font; if (!line || ctx.measureText(t).width <= Math.min(330, room(ly + 4, 1))) line = t; else { lines.push([line, ly]); ly += 28; line = wd; } }
  if (line) lines.push([line, ly]);
  const ink = sf ? BOX.ink : taskInk(w, s.beat); for (const [t, yy] of lines) rim(t, LW - M, yy, font, ink, 'right');
  // (the mission, its count and its clock, whole: on as many lines as the space asks; then how to launch, while a ball waits)
  const F16 = '600 16px Inter, sans-serif', f = [];
  const say = (q, col) => { ctx.font = F16; let l = [], n = 1; const t = q.replace(/(\d+) of (\d+)/g, '$1\u00a0of\u00a0$2').replace(/(\d+) s\b/g, '$1\u00a0s');
    for (; n < 6; n++) { l = wrapWords(t, room(ly + 32 + (n - 1) * 22 + 4, 1)); if (l.length <= n) break; }
    l.forEach((v, k) => { ly += k ? 22 : 32; rim(v, LW - M, ly, F16, col, 'right'); f.push(v); }); };
  say(s.forms[0], C.white); if (s.how) say(s.how, C.white);
  lowBottom = ly; if (abandonOn(w)) lowBottom = ly + 40 + UI.PILL.h / 2;
  if (abandonOn(w)) { const pw = UI.pillWidth(ctx, ABANDON), cx = LW - M - pw / 2, cy = ly + 40; ctx.fillStyle = 'rgba(19,31,54,0.92)'; UI.roundRectPath(ctx, cx - pw / 2, cy - UI.PILL.h / 2, pw, UI.PILL.h, UI.PILL.h / 2); ctx.fill(); pills.push(Object.assign({ id: 'abandon' }, UI.drawPill(ctx, ABANDON, cx, cy, { w: pw }))); }
  // (2026-12-27, the owner's yes: the machine's name at the foot of the right side, where the old view's panel had it at
  // its head: the same letters and colours, as large as that room's gap allows)
  { const ty = LH - 118, gap = room(ty, 1) + 4; let sz = 24; ctx.font = sz + 'px ' + PIXEL; while (sz > 10 && ctx.measureText('LACERTA').width > gap) { sz--; ctx.font = sz + 'px ' + PIXEL; }
    rim('LACERTA', LW - M + 4, ty, sz + 'px ' + PIXEL, BOX.title, 'right'); titleUsed = { sz, gap: Math.round(gap), clear: Math.round(ty - sz - lowBottom) }; }
  ctx.font = font; lowUsed = { rows: used, lines: lines.map(([t, yy]) => [t, Math.round(room(yy + 4, 1) - ctx.measureText(t).width)]), form: f };
}
let titleUsed = null;
let lowUsed = null, noteUsed = null, lowBottom = 0;
function drawPanel(w) {
  const P = panel; if (!P) return;
  // the painting, cover-fitted to the column; on a change of room the new one fades in over the old (0.6 s; at once
  // with reduced motion); Ground behind it while it loads
  const now = performance.now() / 1000;
  const vr = viewRoom(w); if (vr !== panelPic.room) { panelPic.from = panelPic.room; panelPic.room = vr; panelPic.t0 = now; }
  // (2026-11-30, the owner: the dark strip between the table and the scores "should have the image ... fill it". The
  // camera's tilt narrows the table toward the top of the frame, so above the point where the cabinet's outer face
  // meets the column there was bare background, up to 36 wide. The painting now runs left to that face: fitted to the
  // column widened by PANEL_BLEED (the paintings are wider than the column, so this is a crop, never a stretch) and
  // clipped to the column plus that wedge.)
  const E = cabEdge(P), bx = P.x - PANEL_BLEED, bw = P.w + PANEL_BLEED;
  const cover = (im, a) => {
    if (!imgReady(im) || a <= 0) return;
    const k = Math.max(bw / im.naturalWidth, P.h / im.naturalHeight), dw = im.naturalWidth * k, dh = im.naturalHeight * k;
    ctx.globalAlpha = a; ctx.drawImage(im, bx + (bw - dw) / 2, P.y + (P.h - dh) / 2, dw, dh); ctx.globalAlpha = 1;
  };
  const wedge = () => { ctx.moveTo(E.x0, 0); ctx.lineTo(P.x, E.y1); ctx.lineTo(P.x, 0); ctx.closePath(); };
  ctx.save(); ctx.beginPath(); ctx.rect(P.x, P.y, P.w, P.h); if (E) wedge(); ctx.clip();
  ctx.fillStyle = C.bgBot; ctx.fillRect(bx, P.y, bw, P.h);
  const fade = REDUCED_MOTION ? 1 : Math.min(1, (now - panelPic.t0) / 0.6), cur = panelImg(panelPic.room);
  if (panelPic.from >= 0 && fade < 1) cover(panelImg(panelPic.from), 1);
  cover(cur, imgReady(cur) ? (panelPic.from >= 0 ? fade : 1) : 0);
  // over the wedge, the cabinet's side casts a soft shadow onto the painting (value, no line)
  if (E) {
    const dx = P.x - E.x0, dy = E.y1, L = Math.hypot(dx, dy) || 1, nx = dy / L, ny = -dx / L;
    const g = ctx.createLinearGradient(E.x0, 0, E.x0 + nx * 12, ny * 12); g.addColorStop(0, C.scrim + '0.55)'); g.addColorStop(1, C.scrim + '0)');
    ctx.fillStyle = g; ctx.beginPath(); wedge(); ctx.fill();
  }
  ctx.restore();
  // under the wedge, the column's edge against the table: a soft shadow cast onto the machine's side (value, no line)
  const sh = ctx.createLinearGradient(P.x - 14, 0, P.x, 0), sy0 = E ? E.y1 : 0; sh.addColorStop(0, C.scrim + '0)'); sh.addColorStop(1, C.scrim + '0.55)');
  ctx.fillStyle = sh; ctx.fillRect(P.x - 14, sy0, 14, LH - sy0);
  const x0 = P.x + 22, iw = P.w - 44, cx = P.x + P.w / 2, top = P.top || P.y;
  // the title: orange pixel capitals with a white edge, as large as the width allows
  let ts = 38; ctx.font = ts + 'px ' + PIXEL; while (ts > 18 && ctx.measureText('LACERTA').width + 6 > iw) { ts -= 1; ctx.font = ts + 'px ' + PIXEL; }
  const ty = top + 24 + ts;
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
  ctx.lineWidth = 4; ctx.strokeStyle = BOX.titleEdge; drawName('strokeText', cx, ty, 'center');
  ctx.fillStyle = BOX.title; drawName('fillText', cx, ty, 'center');
  // a label over the painting: white Inter on a soft dark shadow, so it reads whatever the sky behind it
  // (each room's painting has bright patches where a label falls, the tank's water, the flight's clouds: since
  // 2026-11-30 the label has a firm rim of Scrim under its soft shadow, so the ground right round every letter is dark)
  const label = (t, x, y) => { ctx.save(); ctx.font = '800 15px Inter, sans-serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.95)'; ctx.shadowBlur = 8; ctx.shadowOffsetY = 1; ctx.lineWidth = 7; ctx.strokeStyle = C.scrim + '0.92)'; ctx.strokeText(t, x, y); ctx.strokeText(t, x, y);
    ctx.shadowBlur = 0; ctx.shadowOffsetY = 0; ctx.fillStyle = C.white; ctx.fillText(t, x, y); ctx.restore(); };
  const glass = (x, y, bw, bh) => {
    ctx.fillStyle = BOX.fill; UI.roundRectPath(ctx, x, y, bw, bh, 7); ctx.fill();
    ctx.strokeStyle = BOX.rim; ctx.lineWidth = 1.5; UI.roundRectPath(ctx, x + 0.75, y + 0.75, bw - 1.5, bh - 1.5, 6.5); ctx.stroke();
  };
  // a display: navy glass, a thin grey rim, its figures as large as its width allows (down to 12)
  const box = (x, y, bw, bh, text, size, col) => {
    glass(x, y, bw, bh);
    let sz = size; ctx.font = sz + 'px ' + PIXEL; while (sz > 12 && ctx.measureText(text).width > bw - 28) { sz -= 1; ctx.font = sz + 'px ' + PIXEL; }
    ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(text, x + 14, y + bh / 2 + 1);
    return { size: sz, room: bw - 28 - ctx.measureText(text).width };
  };
  // (the points across the top, then the height with the balls left beside it, then the oxygen; every figure at its
  // design size)
  let y = ty + 30;
  label('Points', x0, y);
  const b1 = box(x0, y + 8, iw, 52, String(Math.round(w.g.points)).padStart(6, '0'), 24, BOX.ink);
  y += 8 + 52 + 28;
  const bbw = 64, hw = iw - 12 - bbw, O = o2Read(w);
  label('Height', x0, y); label('Balls', x0 + hw + 12, y);
  const b2 = box(x0, y + 8, hw, 46, hM(w).toFixed(1).padStart(4, '0'), 20, BOX.ink);
  const b4 = box(x0 + hw + 12, y + 8, bbw, 46, String(Math.max(0, w.g.balls)), 24, w.g.balls <= 1 && w.phase !== 'won' ? BOX.low : BOX.ink);
  y += 8 + 46 + 28;
  label('Oxygen', x0, y);
  const b3 = box(x0, y + 8, iw, 46, String(Math.ceil(O.o2)).padStart(3, '0'), 20, O.low ? BOX.low : BOX.ink);
  const dispBottom = y + 8 + 46;
  // THE MESSAGE DISPLAY: what to do now, the story line's beat in the displays' yellow pixel capitals, and under it
  // where you are (Drills done: 1 of 3; how to launch; the room), the longest form that fits a line of Inter 16.
  // Every line at 16 or more (DESIGN-SYSTEM 8); the beat wraps, it never shrinks.
  const my = dispBottom + 24, mh = P.y + P.h - 24 - my, PADX = 16, inner = iw - PADX * 2;
  glass(x0, my, iw, mh);
  const sf = deskStory(w);
  // (the beat as large as fits: 20 down to 16, at most three lines, no word wider than the glass)
  let bs = 20, beat;
  for (; bs >= 16; bs--) { ctx.font = bs + 'px ' + PIXEL; beat = wrapWords(sf.beat.toUpperCase(), inner); if (beat.length <= 3 && beat.every((l) => ctx.measureText(l).width <= inner)) break; }
  bs = Math.max(16, bs); ctx.font = bs + 'px ' + PIXEL; beat = wrapWords(sf.beat.toUpperCase(), inner);
  ctx.font = '600 16px Inter, sans-serif';
  let detail = null;
  // (the longest form that fits the glass with how to launch under it: the mission, its count and its clock, whole when they can be)
  // (a long instruction with a waiting ball's prompt under it: the lines close up before any word is given up)
  const DL = 22; let BL, GAP; const tall = () => beat.length * BL + GAP + detail.length * DL;
  for (const f of sf.forms) { detail = wrapWords(f, inner).concat(sf.how ? wrapWords(sf.how, inner) : []);
    BL = bs + 10; GAP = 16; if (tall() + 28 > mh) { BL = bs + 5; GAP = 6; } if (tall() + 28 <= mh) break; }
  const blockH = tall();
  let ly = my + Math.max(14, (mh - blockH) / 2);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = bs + 'px ' + PIXEL; ctx.fillStyle = taskInk(w, sf.beat);
  for (const l of beat) { ctx.fillText(l, cx, ly + 4); ly += BL; }
  ly += GAP; ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = C.white;
  let widest = 0;
  for (const l of detail) { ctx.fillText(l, cx, ly); widest = Math.max(widest, ctx.measureText(l).width); ly += DL; }
  ctx.font = bs + 'px ' + PIXEL; for (const l of beat) widest = Math.max(widest, ctx.measureText(l).width);
  ctx.textAlign = 'left'; ctx.textBaseline = 'top';
  panelUsed = { contentBottom: dispBottom, panelBottom: P.y + P.h, title: ts, boxes: [b1, b2, b3, b4], pixel: pixelReady,
    msg: { top: my, h: mh, inner, widest: Math.round(widest), blockH, beatSize: bs, over: Math.max(0, blockH + 28 - mh), beat, detail }, art: PANEL_ART[panelPic.room], artReady: imgReady(cur) };
}

// PHONE: the drawer. Its content, top to bottom: the controls row (DRAWER_ROW tall), the read-out's one row (the story
// line, the points, the oxygen's seconds, the balls, the height), a grabber, and the oxygen's gauge along its foot. At
// rest it is drawn DRAWER_ROW higher than that, so only the strip under the controls shows; pulled, it comes down by up
// to the controls' height. drawer.u is how far, 0 to 1; the game holds while it is more than 0 (halted()).
const drawer = { u: 0, to: 0, drag: null };
const drawerBottom = () => safeTop + stripH() + DRAWER_ROW * drawer.u;
function drawerTo(to) { if (TAB()) to = drawer.u = 0; drawer.to = to; if (REDUCED_MOTION) drawer.u = to; if (to > 0) releaseAll(); }
function stepDrawer(dt) {
  if (drawer.drag || drawer.u === drawer.to) return;
  drawer.u += (drawer.to - drawer.u) * (1 - Math.exp(-dt * 18));
  if (Math.abs(drawer.to - drawer.u) < 0.01) drawer.u = drawer.to;
}
const halted = () => !!card || drawer.u > 0 || !!drawer.drag;
let phoneUsed = null, bandUsed = null;
// THE IPAD'S SCOREBOARD. Four displays (the computer's own: its fill, rim, inks and type), the controls at the right end, always there; under
// them the instruction, then its count and what a waiting ball asks, with the room's four missions as lamps at the right (green passed,
// yellow running), named where the names fit; the oxygen's gauge along its foot. Nothing is cut: each line steps down through its shorter forms
let boardUsed = null;
function drawBoard(w) {
  const M = tabM(), big = LW > 900, top = safeTop, H = top + TAB_H, O = o2Read(w), avail = LW - M * 2;
  let g = ctx.createLinearGradient(0, H, 0, H + 22); g.addColorStop(0, C.scrim + '0.55)'); g.addColorStop(1, C.scrim + '0)'); ctx.fillStyle = g; ctx.fillRect(0, H, LW, 22);
  g = ctx.createRadialGradient(LW * 0.32, 0, 0, LW * 0.32, 0, LW * 1.1); g.addColorStop(0, C.bgTop); g.addColorStop(0.6, C.bgMid); g.addColorStop(1, C.bgBot); ctx.fillStyle = g; ctx.fillRect(0, 0, LW, H);
  bar(M, H - 12, avail, 4, O.frac, O.col);
  const wide = big ? [220, 130, 130, 76] : [172, 104, 92, 56], gap = big ? 14 : 10, y = top + 34, bh = 42; let x = M, over = 0;
  const rows = [['Points', String(Math.round(w.g.points)).padStart(6, '0'), BOX.ink], ['Height', hM(w).toFixed(1).padStart(4, '0'), BOX.ink],
    ['Oxygen', String(Math.ceil(O.o2)).padStart(3, '0'), O.low ? BOX.low : BOX.ink], ['Balls', String(Math.max(0, w.g.balls)), w.g.balls <= 1 && w.phase !== 'won' ? BOX.low : BOX.ink]];
  rows.forEach(([t, v, col], i) => {
    const bw = wide[i]; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = '700 16px Inter, sans-serif'; ctx.fillStyle = C.white; ctx.fillText(t, x + 1, top + 25);
    ctx.fillStyle = BOX.fill; UI.roundRectPath(ctx, x, y, bw, bh, 7); ctx.fill(); ctx.strokeStyle = BOX.rim; ctx.lineWidth = 1.5; UI.roundRectPath(ctx, x + 0.75, y + 0.75, bw - 1.5, bh - 1.5, 6.5); ctx.stroke();
    let sz = big ? 22 : 18; ctx.font = sz + 'px ' + PIXEL; while (sz > 12 && ctx.measureText(v).width > bw - 16) { sz--; ctx.font = sz + 'px ' + PIXEL; }
    over = Math.max(over, ctx.measureText(v).width - (bw - 12)); ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(v, x + bw / 2 + 1, y + bh / 2 + 1); x += bw + gap;
  });
  const D = UI.PILL.iconW, cy = y + bh / 2; let cx = LW - M - D / 2;
  for (const id of (hasMap() ? ['map'] : []).concat(['restart', 'rules', 'sound']).reverse()) { const b = UI.drawRound(ctx, cx, cy); UI.drawIcon(ctx, id, cx, cy, { on: id === 'sound' ? soundOn : card === 'map' }); pills.push(Object.assign({ id }, b)); cx -= D + (big ? 12 : 8); }
  const btn = cx + D / 2 + (big ? 12 : 8) - (x - gap);
  // the instruction: in the displays' type, a size down at a time, then in the house's own, narrower
  const s = deskStory(w), beat = String(s.beat), ink = taskInk(w, s.beat); let line = beat.toUpperCase(), whole = true, fz = big ? 18 : 16;
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
  for (; fz >= 12; fz--) { ctx.font = fz + 'px ' + PIXEL; if (ctx.measureText(line).width <= avail) break; }
  if (fz < 12) { line = beat; fz = 0; ctx.font = '700 18px Inter, sans-serif'; if (ctx.measureText(line).width > avail) { line = fitText(line, avail); whole = false; } }
  ctx.fillStyle = ink; ctx.fillText(line, M, top + 104); const storyEnd = M + ctx.measureText(line).width;
  // the missions' lamps, and what is left of the row for the count
  const Ms = SIM.MISSIONS[w.room], G = w.g.M && w.g.M[w.room], R = 6, ly = top + 133, F16 = '600 16px Inter, sans-serif'; ctx.font = F16;
  const L = Ms && G && G.passed ? [].concat(Ms).map((m, k) => ({ n: m.name, done: G.passed[k] >= 0, on: G.run === k })) : [];
  const named = L.reduce((q, m) => q + R * 2 + 7 + ctx.measureText(m.n).width + 20, L.length ? -20 : 0), plain = L.length ? L.length * (R * 2 + 10) - 10 : 0;
  const forms = L.length && /^Missions passed/.test(s.forms[0]) ? [] : s.forms, say = [];
  if (s.how) for (const f of forms) say.push(f + '   \u00b7   ' + s.how);
  if (s.how) say.push(s.how); else for (const f of forms) say.push(f);
  const fit = (room) => say.find((t) => ctx.measureText(t).width <= room), first = say[0] || '', names = L.length && ctx.measureText(first).width + 28 + named <= avail;
  let how = names ? first : fit(avail - plain - (plain ? 28 : 0)); if (how == null) { how = say.length ? fitText(say[say.length - 1], avail - plain - 28) : ''; if (say.length) whole = false; }
  ctx.fillStyle = C.white; ctx.textAlign = 'left'; ctx.fillText(how, M, ly); const howEnd = M + ctx.measureText(how).width;
  let right = LW - M;
  for (const m of L.reverse()) {
    if (names) { ctx.textAlign = 'right'; ctx.fillStyle = m.on ? C.white : C.ink72; ctx.fillText(m.n, right, ly); right -= ctx.measureText(m.n).width + 7; }
    ctx.fillStyle = m.done ? C.green : m.on ? BOX.ink : 'rgba(255,255,255,0.40)'; ctx.beginPath(); ctx.arc(right - R, ly - 1, R, 0, Math.PI * 2); ctx.fill(); right -= R * 2 + (names ? 20 : 10);
  }
  ctx.textAlign = 'left';
  boardUsed = { beat, line, how, whole, fz, names: !!names, over: Math.round(Math.max(over, storyEnd - (LW - M))), gap: L.length ? Math.round(right + (names ? 20 : 10) - howEnd) : 99, btn: Math.round(btn), low: O.low, lamps: L.length };
}
function drawDrawer(w) {
  const off = safeTop - DRAWER_ROW * (1 - drawer.u), bottom = drawerBottom(), right = LW - SIDE_PAD(), left = SIDE_PAD();
  ctx.fillStyle = 'rgba(14,23,38,0.86)'; ctx.fillRect(0, 0, LW, bottom);
  ctx.fillStyle = C.tint10; ctx.fillRect(0, bottom - 1, LW, 1);          // the Hairline under it (DESIGN-SYSTEM 1.1)
  ctx.textBaseline = 'middle';
  // the controls, while it is pulled: round icons, Restart, Rules, the sound switch; live once it is all the way down
  if (drawer.u > 0) {
    const cy = off + DRAWER_ROW / 2; let x = left + UI.PILL.iconW / 2;
    for (const id of (hasMap() ? ['map'] : []).concat(['restart', 'rules', 'sound'])) {
      UI.drawRound(ctx, x, cy); UI.drawIcon(ctx, id, x, cy, { on: soundOn });
      if (drawer.u >= 0.98) pills.push({ id, x: x - 22, y: cy - 22, w: 44, h: 44 });
      x += UI.PILL.iconW + 10;
    }
    // what the drawer does to the game, at the row's other end
    ctx.font = '700 13px Inter, sans-serif'; ctx.fillStyle = C.ink72; ctx.textAlign = 'right';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px';
    ctx.fillText('PAUSED', right, cy + 1);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  }
  // THE ONE ROW (2026-12-08, the owner's "fix 2"; it was two rows, 62 tall). Every figure keeps its size: the story line
  // and the points 600 16px, the seconds 700 16px, the height 800 20px, the balls steel balls of radius 4.5. The oxygen
  // has no name any more: its gauge is the thin bar along the strip's foot, and its seconds are in the gauge's colour.
  // A strip of the screen's width cannot hold the longest next shots and all four figures (the longest, "The suit
  // bank: helmet, gloves, boots", is 277 px; the figures 230), and the next shot is how the player knows what to do, so
  // it is never cut while it can be whole: the figures make room for it, the points first, then the seconds (the gauge
  // still shows the oxygen; while it is low the height goes instead), still shows the oxygen; while it is low the height goes instead), then the height; the balls stay. The story line's
  // detail (after its dot) outranks the points, and a running mission's own count or clock outranks the seconds and the
  // height as well: see tryPick below.
  // (The beat before its detail, as since 2026-12-02: the detail alone, '0 of 4 lit', never stands in for it.) Pulled
  // down (the game paused), the row is the score: all four figures always, the story line in what is left (none, on a
  // phone too narrow to leave it a word); so a figure the row gave up is one pull away, never gone.
  // THE BALLS LEFT ARE NEVER GIVEN UP (2026-12-27, the owner: "i couldn't even find it in the drawer ... should be available even
  // with the drawer closed"). They were three small grey balls with no name, read as a menu's dots, and the row dropped them for a
  // long next shot. Now the word and the number, first at the row's right end, so always in the one place; a steel ball and the
  // number only where the word would cut the next shot. The last ball's number is coral, as on the desktop.
  const top = off + DRAWER_ROW, r1 = top + 17, GAP = 12, LEAD = 14;
  const O = o2Read(w), nb = Math.max(0, w.g.balls), PR = 6.5;
  const hs = fmtH(hM(w)), ps = SIM.fmt(w.g.points), bs = String(nb), BW = 'Balls';
  ctx.font = '800 20px Inter, sans-serif'; const hw = ctx.measureText(hs).width, bn = ctx.measureText(bs).width;
  ctx.font = '700 16px Inter, sans-serif'; const sw = ctx.measureText(O.txt).width;
  ctx.font = '600 16px Inter, sans-serif'; const pw = ctx.measureText(ps).width, bl = ctx.measureText(BW).width;
  const ballNo = (xr) => { ctx.textAlign = 'right'; ctx.font = '800 20px Inter, sans-serif'; ctx.fillStyle = nb <= 1 && w.phase !== 'won' ? C.accentText : C.white; ctx.fillText(bs, xr, r1 + 1); };
  const F = {
    height: { w: hw, draw: (xr) => { ctx.textAlign = 'right'; ctx.font = '800 20px Inter, sans-serif'; ctx.fillStyle = C.white; ctx.fillText(hs, xr, r1 + 1); } },
    // the balls left, the one in play included: named, or a steel ball for the name (ball)
    balls: { w: bl + 6 + bn, draw: (xr) => { ballNo(xr); ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = C.ink72; ctx.fillText(BW, xr - bn - 6, r1 + 1); } },
    ball: { w: PR * 2 + 5 + bn, draw: (xr) => { ballNo(xr); steelBall(xr - bn - 5 - PR, r1, PR); } },
    secs: { w: sw, draw: (xr) => { ctx.textAlign = 'right'; ctx.font = '700 16px Inter, sans-serif'; ctx.fillStyle = O.col; ctx.fillText(O.txt, xr, r1 + 1); } },
    points: { w: pw, draw: (xr) => { ctx.textAlign = 'right'; ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = C.ink72; ctx.fillText(ps, xr, r1 + 1); } },
  };
  // the figures, right to left, and what each arrangement leaves the story line
  const SETS = [['balls', 'height', 'secs', 'points'], ['balls', 'height', 'secs'], O.low ? ['balls', 'secs'] : ['balls', 'height'], ['balls'], ['ball']];
  const setW = (ids) => ids.reduce((a, id) => a + F[id].w, 0) + GAP * Math.max(0, ids.length - 1) + (ids.length ? LEAD : 0);
  ctx.font = '600 16px Inter, sans-serif';
  const sf = storyForms(w), avail = right - left, fitsIn = (t, room) => ctx.measureText(t).width <= room;
  let pick = null;
  if (drawer.u > 0 || drawer.drag) { const ids = SETS[0], room = avail - setW(ids), cand = sf.forms.map((f) => sf.beat + '   \u00b7   ' + f).concat([sf.beat]), line = cand.find((t) => fitsIn(t, room)); pick = { ids, line: line || (room >= 64 ? fitText(sf.beat, room) : ''), whole: !!line }; }
  // What the story adds after its dot outranks the points: it is tried with all four figures, then without the points,
  // and only then does the next shot stand alone. A running mission's own count or clock ("0 of 5", "55 s left") is
  // the live task and outranks more: it is also tried without the oxygen's seconds (its gauge stays) or the height,
  // then with the balls alone. (The first build tried it only with all four, so at 390 wide "Shoot the hoist  \u00b7  0 of 2"
  // lost its count to "0" points and a timed mission lost its clock. The two-row bar always had them.)
  const tryPick = (k, counted) => {
    const room = avail - setW(SETS[k]), cand = counted ? sf.forms.map((f) => sf.beat + '   \u00b7   ' + f) : [sf.beat];
    const line = cand.find((t) => fitsIn(t, room));
    return line ? { ids: SETS[k], line, whole: true } : null;
  };
  for (let k = 0; k <= (sf.live ? 4 : 1) && !pick; k++) pick = tryPick(k, true);
  for (let k = 0; k < SETS.length && !pick; k++) pick = tryPick(k, false);
  // (the narrowest phones: a next shot's list, after its colon, or what it is for goes before the balls do)
  // ('Choose' alone tells nothing: it is 'Choose a mission' there; and once shortened, the balls take their name back if it fits)
  if (!pick) { let line = sf.beat.split(/:| to pick a mission/)[0]; if (line === 'Choose') line = 'Choose a mission'; if (line !== sf.beat) for (const ids of [SETS[3], SETS[4]]) if (!pick && fitsIn(line, avail - setW(ids))) pick = { ids, line, whole: true }; }
  if (!pick) { const ids = SETS[4]; pick = { ids, line: fitText(sf.beat, avail - setW(ids)), whole: false }; }
  let x = right; const boxes = [];
  for (const id of pick.ids) { F[id].draw(x); boxes.push({ id, x0: x - F[id].w, x1: x }); x -= F[id].w + GAP; }
  const figL = pick.ids.length ? x + GAP : right;
  ctx.textAlign = 'left'; ctx.font = '600 16px Inter, sans-serif'; ctx.fillStyle = C.ink92;
  ctx.fillText(pick.line, left, r1 + 1);
  const storyEnd = left + ctx.measureText(pick.line).width;
  // the grabber: the drawer's handle, in the read-out's ink (the controls' edge ink, Tint 40, measured 3.09:1 here at
  // 320 wide, too near the 3:1 floor over bright art), and under it the oxygen's gauge, the row's width, on the strip's
  // own ground (not on the table's art), so the gauge is always read against the strip
  ctx.fillStyle = C.ink72; UI.roundRectPath(ctx, LW / 2 - 18, top + 30, 36, 4, 2); ctx.fill();
  bar(left, top + 37, avail, 4, O.frac, O.col);
  ctx.textBaseline = 'top';
  boxes.push({ id: 'story', x0: left, x1: storyEnd }, { id: 'grabber', x0: LW / 2 - 18, x1: LW / 2 + 18, y0: top + 30, y1: top + 34 }, { id: 'gauge', x0: left, x1: left + Math.max(4, avail * Math.min(1, O.frac)), y0: top + 37, y1: top + 41 });
  phoneUsed = { storyEnd, figL, figs: pick.ids.slice(), whole: pick.whole, pulled: drawer.u > 0 || !!drawer.drag, line: pick.line, beat: sf.beat, gaugeW: avail, bottom, row: r1, boxes, low: O.low };
}

// ---------- CARDS (DESIGN-SYSTEM 5) ----------
// Five short lines, then one a room (2026-12-22, the audit: it was 21 screens of a phone's card). The rest, each room's missions
// among it, is in the written guide under the game (index.html), and the top line and the lit arrow say what to do as it comes up.
function rulesCopy() {
  return [
    MODE === 'mobile' ? 'Hold the round button and let go to launch. Tap left or right to flip.' : 'Hold Space and let go to launch. Z flips left, / flips right.',
    'The blinking arrow is your next shot.',
    'In every room, hit a target to choose a mission, then make a second shot to accept it. Pass three to unlock the exam. Pass that too, and the way up opens for good.',
    'Oxygen runs down all the time. Green canisters refill it.',
    'Each day has one goal, the same for everyone. Meet it for an extra ball.',
    'You have ' + K.BALLS + ' balls. Miss, and the ball drops a room. Past the gym, or anywhere in the rocket, it is lost, and the next starts in your highest room. So does your next game.',
    'The gym: choose with the vault, blue lane or pennant. Accept: the running track. Way up: the left ramp.',
    'The tank: choose with the crane, hoses or solar panels. Accept: the airlock. Way up: the red ramp.',
    'The simulator hall: choose with the G-lane, a screen or a red button. Accept: the simulator. Way up: the G-lane.',
    'The engines: choose with a gauge, an umbilical arm or a turbopump. Accept: the vent stack. Way up: the LOX line.',
    'The fuel tanks: choose with a separation bolt, a gauge or a leak. Accept: the pump. Way up: the feed chute.',
    'The capsule: choose with the docking port, a scrubber or a guidance star. Accept: the right ramp. Way up: the left ramp.',
    ...(SIM.STATION ? ['The enemy HQ: each badge is chosen at its own target and accepted at the airlock. Light all six, shoot the airlock to attack, and get the ball inside.'] : []),
  ];
}
const dur = (sec) => { const m = Math.floor(sec / 60), q = Math.round(sec - m * 60); return (m ? m + (m === 1 ? ' minute ' : ' minutes ') : '') + q + (q === 1 ? ' second' : ' seconds'); };
// the end card's first lines: the score against the best, the highest room, and how near the next one was
const roomName = (r) => SIM.ROOMS[r].low || SIM.ROOMS[r].name.toLowerCase();
function bestLine(w) {
  const p = w.g.points, b = bestWas.points;
  if (START_ROOM >= 0) return 'You started partway up, so this run does not count towards your best.';
  if (p > b) return b ? 'Your best score yet, ' + SIM.fmt(p - b) + ' more than before.' : 'Your first score to beat: ' + SIM.fmt(p) + ' points.';
  return p === b ? 'You matched your best, ' + SIM.fmt(b) + ' points.' : 'Your best is ' + SIM.fmt(b) + ' points: ' + SIM.fmt(b - p) + ' to go.';
}
function nearLine(w) {      // how near the next room was
  const r = w.stats.maxRoom, M = w.g.M && w.g.M[r];
  if (w.g.S7 && r === 6) return 'Badges lit in the enemy HQ: ' + (w.g.S7.badge || []).filter((q) => q).length + ' of 6.';
  if (!M || r + 1 >= SIM.ROOMS.length) return 'You reached ' + roomName(r) + '.';
  const left = SIM.wayEarned(M) ? 0 : SIM.misNeed(M) - SIM.misPassed(M), next = roomName(r + 1);
  return left <= 0 ? 'The way up to ' + next + ' was open.' : left === 1 ? 'One more mission would have opened the way to ' + next + '.' : ['', '', 'Two', 'Three', 'Four'][left] + (left === SIM.misNeed(M) ? ' missions open the way to ' : ' more missions would have opened the way to ') + next + '.';
}
function roomLine(w) {
  const r = w.stats.maxRoom, b = START_ROOM >= 0 ? r : bestWas.room;
  const again = w.g.top > 0 ? 'Try again starts in ' + roomName(w.g.top) + ', with ' + K.BALLS + ' new balls.' : '';
  const high = r > b && b >= 0 ? 'Your highest room yet: ' + roomName(r) + '.' : r < b ? 'Your highest room is still ' + roomName(b) + '.' : again ? '' : 'Your highest room is ' + roomName(r) + '.';
  return (high + ' ' + again).trim();
}
const endRows = (w) => [bestLine(w)].concat(boardLine(), dayLine(w), nearLine(w), START_ROOM >= 0 ? [] : roomLine(w), w.stats.end === 'oxygen' ? 'Your last ball ran out of oxygen: take a green canister when it runs low.' : []);
function endCopy(kind) {
  const w = world, s = w.stats;
  if (kind === 'won' && w.g.stage === 0) return [
    (SIM.GUP ? 'The launch channel took you up through the roof:' : 'The centrifuge threw you up through the roof:') + ' you are an astronaut, and that rank is yours to keep. The rocket stands on its pad right above you' + (SIM.STATION ? ', and the enemy HQ above that.' : ', three rooms from the ground to orbit.'),
    'You climbed the gym, the tank and the simulator hall in ' + dur(s.gradT) + '.',
    'Balls lost ' + s.ballsLost + (s.extraBalls ? ', extra balls ' + s.extraBalls : '') + ', canisters used ' + s.cans + ', falls ' + s.falls + '.',
  ];
  if (kind === 'aboard') return [      // (build 3: the flight log)
    'You got inside their HQ and brought it down: you are a commander, the last rank there is.',
    bestLine(w),
    (START_ROOM === 6 || s.from === 6 ? 'You started at the HQ, so there was no climb to time.' : 'From ' + roomName(s.from || 0) + ' to the HQ in ' + dur(s.aboardT || s.ballTime) + '.') + ' Balls lost ' + s.ballsLost + ', canisters used ' + s.cans + '.',
    'Six badges: gym, tank, simulator hall, engines, fuel tanks, capsule.',
  ];
  if (kind === 'won') return [
    'You flew the rocket off its pad, through staging and into orbit: you are a pilot, and that rank is yours to keep.',
    bestLine(w),
    'From the pad to orbit in ' + dur(Math.max(0, s.orbitT - Math.max(0, s.rocketT0))) + '.',
    'Balls lost ' + s.ballsLost + ', canisters used ' + s.cans + '.',
  ];
  return endRows(w);
}
function cardText(kind) {
  if (kind === 'board') { const D = (board.data && board.data[board.all ? 'all' : 'day']) || { n: 0, top: [], me: null }, t = board.all ? 'All-time board' : 'Today\'s board';
    return { title: t, titles: [t, 'The board'], sub: D.me ? 'You: ' + nth(D.me.rank) + ' of ' + D.n + '   ·   ' + SIM.fmt(D.me.score) : D.n + (D.n === 1 ? ' pilot' : ' pilots'), copy: D.top.map((q) => ({ name: q.me ? 'You' : q.name, me: q.me, end: SIM.fmt(q.score) })), cta: 'BACK' }; }      // (a row: the name left, its score right; your own call sign is on the end card)
  if (kind === 'rules') return { title: 'How to play', titles: ['How to play', 'Rules'], sub: SIM.STATION ? 'Seven rooms, gym to enemy HQ.' : 'Six rooms, gym to orbit.', copy: rulesCopy(), cta: 'PLAY' };
  if (kind === 'won' && world.g.stage === 0) return { title: 'Training complete', titles: ['Training complete', 'Graduated'], sub: 'Rank: Astronaut   ·   ' + SIM.fmt(world.g.points) + ' points', copy: endCopy('won'), cta: START_ROOM < 0 ? 'CONTINUE' : 'PLAY AGAIN' };
  if (kind === 'won' && world.g.S7 && world.g.S7.aboardT >= 0) return { title: 'HQ DESTROYED', titles: ['HQ DESTROYED'], sub: 'Rank: Commander   ·   ' + SIM.fmt(world.g.points) + ' points', copy: endCopy('aboard'), cta: 'PLAY AGAIN' };
  if (kind === 'won') return { title: 'In orbit', titles: ['In orbit', 'Orbit'], sub: 'Rank: Pilot   ·   ' + SIM.fmt(world.g.points) + ' points', copy: endCopy('won'), cta: 'PLAY AGAIN' };
  return { title: newBest(world) ? 'New best score' : 'Game over', titles: newBest(world) ? ['New best score', 'New best'] : ['Game over'], sub: 'Height ' + fmtH(hM(world)) + ' · ' + SIM.fmt(world.g.points) + ' points', copy: endCopy('over'), cta: 'TRY AGAIN' };
}
function cardLayout(kind) {
  const pw = Math.min(LW - 56, 470), ph = Math.min(LH - 20, 420);
  const px = (LW - pw) / 2, py = Math.max(10, (LH - ph) / 2);
  const HEAD = 154, FOOT = 98, bodyH = ph - HEAD - FOOT;
  let rows = [], contentH = 0;
  // (2026-12-05, the owner: on a phone the page is pinned under the game; the written guide below it opens from here, first
  // in the list, so it is seen without scrolling)
  if (kind === 'rules' && MODE === 'mobile' && document.querySelector('.game-info')) { rows.push({ lines: ['Read the full guide'], y: contentH, link: true }); contentH += 44 + 8; }
  const LINK = kind === 'board' ? (board.all ? 'Today\'s board' : 'The all-time board') : (kind === 'over' || kind === 'won') && board.data ? 'See the leaderboard' : null;
  // (it stands in the header, in the place of a second subtitle line, so the list has the whole body; under two lines it leads the list)
  const text = cardText(kind), high = !!LINK && wrap(text.sub, pw - 56, '600 17px Inter, sans-serif').length === 1;
  if (LINK && !high) { rows.push({ lines: [LINK], y: contentH, link: true }); contentH += 44 + 8; }
  for (const r of text.copy) {
    if (r.end) { ctx.font = (r.me ? '700' : '500') + ' 16px Inter, sans-serif'; const wide = (n) => ctx.measureText(n).width + 8 + ctx.measureText(r.end).width > pw - 96, name = wide(r.name) ? r.name.replace(/ \d+$/, '') : r.name, two = wide(name); rows.push({ lines: [two ? r.name : name], y: contentH, me: r.me, end: r.end, two }); contentH += (two ? 44 : 22) + 13; continue; }
    const lines = wrap(r, pw - 100, '500 16px Inter, sans-serif'); rows.push({ lines, y: contentH }); contentH += lines.length * 22 + 13; }
  contentH -= 13;
  return { pw, ph, px, py, HEAD, FOOT, bodyH, rows, contentH, headLink: high ? LINK : null, scrollMax: Math.max(0, contentH - bodyH) };
}
function cardFit(kind) {
  const L = cardLayout(kind || 'rules');
  const inFrame = L.py >= 0 && L.py + L.ph <= LH && L.px >= 0 && L.px + L.pw <= LW;
  const sum = L.HEAD + L.bodyH + L.FOOT;
  // the subtitle must hold in its two lines
  const tx = cardText(kind || 'rules'), subLines = wrap(tx.sub, L.pw - 56, '600 17px Inter, sans-serif').length;
  const title = cardTitle(tx, L.pw); ctx.font = '800 40px Inter, sans-serif';
  const titleFits = ctx.measureText(title).width <= L.pw - 40;
  return { fits: inFrame && sum === L.ph && L.bodyH > 0 && subLines <= 2 && titleFits, cardH: L.ph, frameH: LH, viewportH: L.bodyH, contentH: L.contentH, scrollMax: L.scrollMax, overlapPx: Math.max(0, sum - L.ph), subLines, title, titleFits };
}
// the title at its house size, longest form that fits (DESIGN-SYSTEM 10.3): it never shrinks and is never clipped
function cardTitle(tx, pw) {
  ctx.font = '800 40px Inter, sans-serif';
  const forms = tx.titles || [tx.title];
  return forms.find((f) => ctx.measureText(f).width <= pw - 40) || forms[forms.length - 1];
}
const rulesFit = () => cardFit('rules');
let ctaBox = null, cardBox = null;
function drawCard() {
  if (card === 'map') { ctaBox = cardBox = null; drawMap(); return; }
  if (!card) { ctaBox = cardBox = null; return; }
  const L = cardLayout(card), tx = cardText(card);
  ctx.fillStyle = C.scrim + (card === 'rules' ? '0.88' : '0.82') + ')'; ctx.fillRect(0, 0, LW, LH);
  ctx.fillStyle = C.card; UI.roundRectPath(ctx, L.px, L.py, L.pw, L.ph, 22); ctx.fill();
  ctx.strokeStyle = C.cardLine; ctx.lineWidth = 1; UI.roundRectPath(ctx, L.px + 0.5, L.py + 0.5, L.pw - 1, L.ph - 1, 22); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = C.white; const title = cardTitle(tx, L.pw); ctx.font = '800 40px Inter, sans-serif'; ctx.fillText(title, L.px + L.pw / 2, L.py + 34 + 32);
  ctx.fillStyle = C.ink82;
  const subLines = wrap(tx.sub, L.pw - 56, '600 17px Inter, sans-serif').slice(0, 2);
  ctx.font = '600 17px Inter, sans-serif';
  subLines.forEach((ln, i) => ctx.fillText(ln, L.px + L.pw / 2, L.py + 34 + 54 + 18 + i * 24));
  ctx.textAlign = 'left';
  const by = L.py + L.HEAD;
  // a link, not a rule: no number; 44 high to tap; underlined in the text accent
  const link = (words, y) => { ctx.font = '600 16px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = C.accentText;
    const cx = L.px + L.pw / 2, tw = ctx.measureText(words).width; ctx.fillText(words, cx, y + 22); ctx.fillRect(cx - tw / 2, y + 32, tw, 1.5); ctx.textAlign = 'left'; return { x: cx - tw / 2 - 16, y, w: tw + 32, h: 44 }; };
  const pinned = L.headLink ? link(L.headLink, by - 47) : null;
  rulesScroll = Math.max(0, Math.min(L.scrollMax, rulesScroll));
  ctx.save(); ctx.beginPath(); ctx.rect(L.px, by, L.pw, L.bodyH); ctx.clip();
  guideBox = pinned;
  L.rows.forEach((r, i) => {
    const y = by + r.y - rulesScroll;
    if (r.link) { const q = link(r.lines[0], y); if (y + 44 > by && y < by + L.bodyH) guideBox = { x: q.x, y: Math.max(by, y), w: q.w, h: Math.min(by + L.bodyH, y + 44) - Math.max(by, y) }; return; }
    ctx.fillStyle = C.accentText; ctx.beginPath(); ctx.arc(L.px + 43, y + 11, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = C.bgBot; ctx.font = '800 14px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(i + (L.rows[0].link ? 0 : 1)), L.px + 43, y + 12);
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = r.me ? C.white : C.ink90; ctx.font = (r.me ? '700' : '500') + ' 16px Inter, sans-serif';
    if (r.end) { ctx.textAlign = 'right'; ctx.fillText(r.end, L.px + L.pw - 30, y + 11 + (r.two ? 22 : 0)); ctx.textAlign = 'left'; }
    r.lines.forEach((ln, k) => ctx.fillText(ln, L.px + 66, y + 11 + k * 22));
  });
  ctx.restore();
  if (rulesScroll > 0) fade(L.px, by, L.pw, 20, true);
  if (rulesScroll < L.scrollMax) fade(L.px, by + L.bodyH - 20, L.pw, 20, false);
  ctx.textBaseline = 'top';
  ctaBox = UI.drawCTA(ctx, tx.cta, L.px + L.pw / 2, L.py + L.ph - 32 - UI.CTA.h / 2, C.accent);
  cardBox = { x: L.px, y: L.py, w: L.pw, h: L.ph, bodyY: by, bodyH: L.bodyH };
}
function fade(x, y, w, h, top) {
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(top ? 0 : 1, 'rgba(19,31,54,1)'); g.addColorStop(top ? 1 : 0, 'rgba(19,31,54,0)');
  ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}

// ---------- THE MAP (DESIGN-SYSTEM 4.4): the rooms, a cell each; a player picks one to leave it ----------
// (2026-12-26: it held the two machines, the training centre and the rocket; now every room, so any reached can be started again)
// Its button appears once a second room is reached (a new player has the gym and no map). Each cell is its room's painting, its name and
// PLAY, PLAYING NOW or LOCKED; the last room of a machine whose rank is earned carries the badge. Picking the room being played goes back
// to the game; picking another starts a new game there. On a phone the cells fill the screen, stacked as the building is, the gym at the
// foot, and nothing else is drawn; on desktop they stand four and three, and the top band stays (its map button shuts the map again).
const hasMap = () => START_ROOM < 0 && reached() > 0;
const roomOpen = (i) => i <= reached();
const roomHere = (w) => w.g.top;
const MAP_ART = [];
const MAP_NAMES = [['The gym'], ['The tank'], ['The simulator hall', 'Simulator hall', 'The hall'], ['The engines'], ['The fuel tanks', 'Fuel tanks'], ['The capsule'], ['The enemy HQ', 'Enemy HQ']];
let mapCells = [], mapUsed = null;
function mapLayout() {
  const n = SIM.ROOMS.length, phone = MODE === 'mobile', gap = phone ? 8 : 16;
  // (a phone's map stops 16 over the visible foot, phoneFoot(): its last card's PLAY line had sat under the home bar, 2026-12-07)
  const top = phone ? safeTop + 16 : topBand() + 14, bottom = phone ? phoneFoot() - 16 : LH - 20, left = SIDE_PAD(), right = LW - SIDE_PAD();
  // (a phone held sideways is too short for seven rows a thumb can hit: two columns there)
  const cells = [], cols = !phone ? 4 : (bottom - top - gap * (n - 1)) / n < 56 ? 2 : 1, rows = Math.ceil(n / cols), h = (bottom - top - gap * (rows - 1)) / rows, w = (right - left - gap * (cols - 1)) / cols;
  for (let i = 0; i < n; i++) { const q = Math.floor(i / cols); cells.push({ x: left + (i % cols) * (w + gap), y: top + (phone ? rows - 1 - q : q) * (h + gap), w, h }); }
  return cells;
}
function drawMap() {
  if (!MAP_ART.length) SIM.ROOMS.forEach((R) => { const im = new Image(); im.decoding = 'async'; im.onload = () => { if (manual) render(); }; im.src = './art/map-' + R.key + '.jpg'; MAP_ART.push(im); });
  const phone = MODE === 'mobile';
  if (phone) drawWash();
  else { ctx.fillStyle = C.scrim + '0.88)'; ctx.fillRect(0, LOW ? 0 : topBand(), LW, LH); }
  const cells = mapLayout(), ranks = ranksEarned(), TEXT_H = 62, PAD = phone ? 16 : 14;
  mapCells = []; const used = [];
  cells.forEach((cl, i) => {
    const open = roomOpen(i), here = i === roomHere(world), im = MAP_ART[i], st = SIM.STAGES.findIndex((S) => S.rooms[S.rooms.length - 1] === i), earned = st >= 0 && ranks.indexOf(SIM.STAGES[st].key) >= 0;
    // the painting's place: a phone's at the left of the row, a computer's over the words
    const pad = TAB(), iw = pad ? Math.min(cl.w * 0.4, cl.h * 1.9) : phone ? Math.min(cl.w * 0.34, cl.h * 1.35) : cl.w, ih = phone ? cl.h : cl.h - TEXT_H, rad = phone ? 16 : 22;
    ctx.save(); UI.roundRectPath(ctx, cl.x, cl.y, cl.w, cl.h, rad); ctx.clip();
    ctx.fillStyle = C.card; ctx.fillRect(cl.x, cl.y, cl.w, cl.h);
    if (im && im.complete && im.naturalWidth && ih > 0) {
      ctx.beginPath(); ctx.rect(cl.x, cl.y, iw, ih); ctx.clip();
      const k = Math.max(iw / im.naturalWidth, ih / im.naturalHeight), dw = im.naturalWidth * k, dh = im.naturalHeight * k;
      ctx.globalAlpha = open ? 1 : 0.35; ctx.drawImage(im, cl.x + (iw - dw) / 2, cl.y + (ih - dh) / 2, dw, dh); ctx.globalAlpha = 1;
    }
    ctx.restore();
    ctx.strokeStyle = C.cardLine; ctx.lineWidth = 1; UI.roundRectPath(ctx, cl.x + 0.5, cl.y + 0.5, cl.w - 1, cl.h - 1, rad); ctx.stroke();
    const tx = phone ? cl.x + iw + (pad ? 28 : PAD) : cl.x + PAD, mid = pad && SIM.MISSIONS[i] && [].concat(SIM.MISSIONS[i]).some((m) => m && m.name) ? cl.y + cl.h / 2 - 28 : phone ? cl.y + cl.h / 2 : cl.y + ih + TEXT_H / 2, tight = phone && cl.w < LW * 0.6, badge = earned && !tight ? 26 : 0, room = cl.x + cl.w - PAD - tx - badge;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.font = '800 ' + (pad ? 24 : phone ? 18 : 16) + 'px Inter, sans-serif'; ctx.fillStyle = open ? C.white : C.ink72;
    const name = MAP_NAMES[i].find((f) => ctx.measureText(f).width <= room) || MAP_NAMES[i][MAP_NAMES[i].length - 1], nameW = ctx.measureText(name).width;
    ctx.fillText(name, tx, mid - 3);
    if (earned) mapBadge(tight ? cl.x + iw - 14 : cl.x + cl.w - PAD - 9, tight ? cl.y + 14 : mid, 9);      // (a narrow cell's on its painting)
    const state = here ? 'PLAYING NOW' : open ? 'PLAY' : 'LOCKED';
    ctx.font = '700 ' + (pad ? 16 : 13) + 'px Inter, sans-serif'; if ('letterSpacing' in ctx) ctx.letterSpacing = '1.2px';
    ctx.fillStyle = here ? C.green : C.ink72; ctx.fillText(state, tx, mid + (pad ? 22 : 18)); const stateW = ctx.measureText(state).width;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    let listW = 0;      // (an iPad's rows have the room: the four missions of each, two by two, with the scoreboard's lamps)
    if (pad) { const Ms = [].concat(SIM.MISSIONS[i] || []).slice(0, 4), G = world.g.M && world.g.M[i], cw = Math.min(200, room / 2); ctx.font = '600 16px Inter, sans-serif'; ctx.textBaseline = 'middle';
      Ms.forEach((m, k) => { if (!m || !m.name) return; const x = tx + (k % 2) * cw, y = mid + 53 + (k >> 1) * 26, done = !!(G && G.passed && G.passed[k] >= 0); ctx.fillStyle = done ? C.green : 'rgba(255,255,255,0.40)'; ctx.beginPath(); ctx.arc(x + 6, y - 1, 6, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = open ? C.white : C.ink72; ctx.fillText(m.name, x + 20, y); listW = Math.max(listW, 20 + ctx.measureText(m.name).width - cw + 8); }); }
    ctx.textBaseline = 'top';
    if (open) mapCells.push(Object.assign({ id: 'room' + i }, cl));
    used.push({ fits: listW <= 0 && nameW <= room && stateW <= room && cl.h >= 44 && cl.y >= 0 && cl.y + cl.h <= LH && cl.x >= 0 && cl.x + cl.w <= LW, name, state, imageH: Math.round(ih), cellH: Math.round(cl.h) });
  });
  mapUsed = used;
}
// a rank's badge: a gold medal (the house's sunshine token) with a star in Ground, its edge made of value
function mapBadge(cx, cy, r) {
  const g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.2, cx, cy, r); g.addColorStop(0, C.sun); g.addColorStop(1, C.sun); ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = C.bgBot; ctx.beginPath();
  for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, rr = k % 2 ? r * 0.26 : r * 0.62; (k ? ctx.lineTo : ctx.moveTo).call(ctx, cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); }
  ctx.closePath(); ctx.fill();
}
function mapFit() { return { fits: !!mapUsed && mapUsed.every((u) => u.fits), cells: mapUsed, LW, LH, mode: MODE }; }
function pickRoom(i) {
  card = null; releaseAll();
  if (!roomOpen(i) || (i === roomHere(world) && world.phase !== 'over' && world.phase !== 'won')) return;   // the one being played: back to it
  T().levelRestart(SIM.ROOMS[i].stage + 1); restart(i);
}

let strobe = 0;          // harness only: a deliberate full-frame strobe, to prove the flash check can fail
let noWords = false;     // harness only: the no-words test draws the machine and nothing over it
// THE PHONE'S APRON (2026-12-07). A phone taller than its room (the room's top under the score bar, its floor over the
// visible foot) has spare height under the flippers. It is the room's own apron, painted as the gym's is (render3d's navy
// gunmetal lip: its colours, its faint lines, the light on its lip), never the top of the room below nor the backdrop under
// the machine's foot. It is the ball's room's, while the camera rests on that room: it fades as the camera leaves the rest
// (a ride between rooms, a fall to the room below, the look-up), so it never stands over the ball. Each room's flipper house
// is to fill this space later.
// Where it starts, under each room's top, and how far out from the wall: the front edge of the slab the room stands on
// (render3d's slab(): its face at the room below's top + 14, + 4 over a soft room, SLAB_H 58 out), so it carries the slab's
// face on down and nothing of the room below shows over it; in the gym, the floor's own end (3000), and down the plunger
// lane, from under the plunger's housing on the 3D apron (3062), so the spring, the housing and a pulled ball still show.
const APRON_AT = [[1000, 0], [1014, 58], [1014, 58], [1012, 58], [1014, 58], [1004, 58]], APRON_LANE = [560, 3062];
if (SIM.STATION) APRON_AT.push([1004, 58]);      // (the station's: the capsule's)
function drawApron(flat) {
  if (MODE !== 'mobile' || !world) return;
  const room = world.room, R0 = SIM.ROOMS[room], rest = camClamp(restCy(room, cam.span), cam.span);
  const a = Math.max(0, Math.min(1, 1 - (Math.abs(cam.cy - rest) - 8) / 80));
  const [at, h] = APRON_AT[room], yW = R0.y0 + at, top = W2S(300, yW, h)[1];
  if (a <= 0 || !(top < LH - 0.5)) return;
  // a line down the wall at x from (yA, h) on, carried to the frame's foot: [x at yA, x at the foot]
  const side = (x, yA) => { const p = W2S(x, yA, h), q = W2S(x, yA + 100, h), u = (LH - p[1]) / Math.max(1e-6, q[1] - p[1]); return [p[0], p[0] + (q[0] - p[0]) * u]; };
  // (the flat table, the fallback when the 3D cannot run, draws the gym's mats wall to wall, 0 to 600, with no lane housing)
  const xl = room === 0 ? (flat ? 0 : 36) : R0.xl - 4, xr = room === 0 ? (flat ? 600 : 606) : R0.xr + 4, [l0, l1] = side(xl, yW), [r0, r1] = side(xr, yW);
  ctx.save(); ctx.globalAlpha = a;
  ctx.beginPath(); ctx.moveTo(l0, top);
  if (room === 0 && !flat) { const n = side(APRON_LANE[0], yW), ly = W2S(APRON_LANE[0], APRON_LANE[1], 0)[1], m = side(xr, APRON_LANE[1]); ctx.lineTo(n[0], top); ctx.lineTo(n[0] + (n[1] - n[0]) * (ly - top) / (LH - top), ly); ctx.lineTo(m[0], ly); }
  else ctx.lineTo(r0, top);
  ctx.lineTo(r1, LH); ctx.lineTo(l1, LH); ctx.closePath(); ctx.clip();
  const x0 = Math.min(l0, l1), wd = Math.max(r0, r1) - x0, H = LH - top;
  const bg = ctx.createLinearGradient(0, top, 0, LH); bg.addColorStop(0, '#222B3D'); bg.addColorStop(Math.min(1, 14 / H), '#182032'); bg.addColorStop(1, '#0D121C');
  ctx.fillStyle = bg; ctx.fillRect(x0, top, wd, H);
  for (let y = top; y < LH; y += 3) { ctx.fillStyle = 'rgba(255,255,255,' + (0.012 + 0.012 * Math.sin((y - top) * 1.7)) + ')'; ctx.fillRect(x0, y, wd, 1); }
  const lip = ctx.createLinearGradient(0, top, 0, top + 7); lip.addColorStop(0, 'rgba(150,170,205,0.45)'); lip.addColorStop(1, 'rgba(150,170,205,0)');
  ctx.fillStyle = lip; ctx.fillRect(x0, top, wd, 7);
  ctx.restore();
}
function render() {
  stepBackdrop();
  if (r3d) {
    const up = climbU();      // (the look-up above the pool: the picture over the real table, which waits behind it, and is not drawn once covered)
    try { if (up > 0) { const live = Object.assign({}, cam, { cy: Math.max(cam.cy, CLIMB.to) }); if (up < 1) r3d.render(world, live); else { r3d.setView(live); r3d.renderer.setRenderTarget(null); r3d.renderer.clear(); } } else r3d.render(world, cam); } catch (e) { drop3D(e); return render(); }
    ctx.clearRect(0, 0, LW, LH);
    if (up > 0) drawClimb(up); else if (CLIMB.tiles && !CLIMB.ok) warmClimb();
    drawApron();
    const k = coverAlpha(); if (k > 0) { ctx.save(); ctx.globalAlpha = k; drawWash(); ctx.restore(); }
  } else { drawWash(); if (!await3D) { drawFlat(); drawApron(true); } }
  if (!noWords) { if (card === 'map' && MODE === 'mobile') { pills = []; drawCard(); } else { drawAwards(world); drawHud(); drawCard(); } }
  if (strobe) { const on = Math.floor(simClockVirtual * strobe * 2) % 2 === 0; ctx.fillStyle = on ? '#FFFFFF' : '#000000'; ctx.fillRect(0, 0, LW, LH); }
}

// ---------- INPUT ----------
let keyL = false, keyR = false, keyP = false;
const heldL = new Set(), heldR = new Set(), heldP = new Set();
// A press lands when it happened, not at the next frame: the world is first
// advanced to the event's own timestamp (climb's syncTo).
let simClock = performance.now(), simClockVirtual = 0;
function syncTo(e) {
  if (halted() || manual || !e || !(e.timeStamp > 0)) return;
  const d = e.timeStamp - simClock;
  if (d > 0 && d < 100) { SIM.tick(world, d / 1000); simClock = e.timeStamp; }
}
function applyKeys(e) {
  syncTo(e);
  const L = keyL || heldL.size > 0, R = keyR || heldR.size > 0, P = keyP || heldP.size > 0;
  if (sfx && (L || R || P)) { sfx.ensureAudio(); if (snd && soundOn) snd.warm(); }
  if (startHold) { if (!(L || R || P) || halted()) return; startHold = false; world.g.inPlay = true; }
  if (halted()) { SIM.setKeys(world, false, false); SIM.setPlunger(world, false); return; }
  const wasReady = world.phase === 'ready' || world.phase === 'held';
  // (a ball held on its flipper waits for a flip: the plunger key does nothing to it, as the story line says)
  if ((L || R) && world.phase === 'play') flipped = true;
  SIM.setKeys(world, L, R);
  SIM.setPlunger(world, P);
  if (wasReady && world.phase === 'play' && !firstLaunchDone) { firstLaunchDone = true; T().gameStart(); T().levelStart(world.g.stage + 1); }
}
const LEFT_KEYS = new Set(['KeyZ', 'ShiftLeft', 'ArrowLeft']);
const RIGHT_KEYS = new Set(['Slash', 'ShiftRight', 'ArrowRight']);
const PLUNGE_KEYS = new Set(['Space', 'Enter', 'NumpadEnter', 'ArrowDown']);
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (covered) {      // (the cover is up: any key but Tab wakes the music, and nothing else)
    if (root.COVER_GATE && root.COVER_GATE.waiting) return;      // (it waits for Play: index.html takes the key)
    if (e.code !== 'Tab' && !/^(Shift|Alt|Control|Meta|Escape)/.test(e.key)) loadMusic();
    if (LEFT_KEYS.has(e.code) || RIGHT_KEYS.has(e.code) || PLUNGE_KEYS.has(e.code)) e.preventDefault(); return;
  }
  if (firstPress()) { e.preventDefault(); return; }
  // the press that skips the look-up does only that while a ball waits on its flipper (it would let the ball go)
  if (skipIntro() && world.phase === 'held' && !card) { e.preventDefault(); return; }
  if (card && (e.code === 'Space' || e.code === 'Enter' || (card === 'map' && e.code === 'Escape'))) { e.preventDefault(); if (!e.repeat) closeCard(); return; }
  // (while the table loads, the flippers and the plunger wait for it: a ball launched on a table not yet drawn; a press still
  // wakes the sound)
  if (loading3D() && (LEFT_KEYS.has(e.code) || RIGHT_KEYS.has(e.code) || PLUNGE_KEYS.has(e.code))) { e.preventDefault(); if (sfx) sfx.ensureAudio(); return; }
  if (LEFT_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) { keyL = true; applyKeys(e); } }
  else if (RIGHT_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) { keyR = true; applyKeys(e); } }
  else if (PLUNGE_KEYS.has(e.code)) { e.preventDefault(); if (!e.repeat) { keyP = true; applyKeys(e); } }
});
window.addEventListener('keyup', (e) => {
  if (LEFT_KEYS.has(e.code)) { keyL = false; applyKeys(e); }
  else if (RIGHT_KEYS.has(e.code)) { keyR = false; applyKeys(e); }
  else if (PLUNGE_KEYS.has(e.code)) { keyP = false; applyKeys(e); }
});
function releaseAll() { keyL = keyR = keyP = false; heldL.clear(); heldR.clear(); heldP.clear(); applyKeys(); }
window.addEventListener('blur', releaseAll);
document.addEventListener('visibilitychange', () => { if (document.hidden) releaseAll(); });

function toLogical(e) {
  const rect = canvas.getBoundingClientRect();
  return [(e.clientX - rect.left) * (LW / rect.width), (e.clientY - rect.top) * (LH / rect.height)];
}
const inBox = (b, x, y) => b && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h;
let drag = null, pillDown = null;
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  const [x, y] = toLogical(e);
  // PHONE: the drawer takes a press on it (a drag pulls it, a tap opens or shuts it, its buttons work once it is down),
  // and while it is open a press on the machine only shuts it. Neither spends the first press.
  if (TAB() && !card) { if (y <= drawerBottom()) { for (const q of pills) if (inBox(q, x, y)) pillDown = q.id; return; } }      // (the scoreboard's buttons; a press beside them flips nothing)
  else if (MODE === 'mobile' && !card) {
    if (y <= drawerBottom()) {
      if (drawer.u >= 0.98) for (const p of pills) if (inBox(p, x, y)) { pillDown = p.id; return; }
      drawer.drag = { id: e.pointerId, y0: y, u0: drawer.u, moved: false, lastY: y, lastT: e.timeStamp, v: 0 };
      try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
      return;
    }
    if (drawer.u > 0 || drawer.to > 0) { drawerTo(0); return; }
  }
  // the first press starts the waiting look-up; a press on a button still does what the button does
  if (firstPress() && !card && !pills.some((p) => inBox(p, x, y))) return;
  const skipped = skipIntro();
  if (sfx) { sfx.ensureAudio(); if (snd && soundOn) snd.warm(); }
  if (card === 'map') {
    for (const c of mapCells) if (inBox(c, x, y)) { pillDown = c.id; return; }
    if (MODE !== 'mobile') for (const p of pills) if (inBox(p, x, y)) { pillDown = p.id; return; }
    return;
  }
  if (card) {
    if (inBox(ctaBox, x, y)) { pillDown = 'cta'; return; }
    if (cardBox && ((x >= cardBox.x && x <= cardBox.x + cardBox.w && y >= cardBox.bodyY && y <= cardBox.bodyY + cardBox.bodyH) || inBox(guideBox, x, y))) {      // (the list, or the link pinned over it)
      drag = { id: e.pointerId, y, s: rulesScroll }; canvas.setPointerCapture(e.pointerId);
    }
    return;
  }
  for (const p of pills) if (inBox(p, x, y)) { pillDown = p.id; return; }
  if (loading3D()) return;      // (the table not up yet: the buttons work, the machine waits; see loading3D)
  if (skipped && world.phase === 'held') return;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  const onPlungerBtn = plungerBtn && Math.hypot(x - plungerBtn.cx, y - plungerBtn.cy) < (TAB() ? 44 : 30);
  // (2026-12-23: beside the round button the right half pulls the plunger AND lifts the right flippers: no press does nothing)
  if (world.phase === 'ready' && (onPlungerBtn || x >= LW / 2)) { heldP.add(e.pointerId); if (!onPlungerBtn && K.FLIP_ALL) heldR.add(e.pointerId); }
  else (x < LW / 2 ? heldL : heldR).add(e.pointerId);
  applyKeys(e);
});
canvas.addEventListener('pointermove', (e) => {
  if (drag && e.pointerId === drag.id) { const [, y] = toLogical(e); rulesScroll = drag.s - (y - drag.y); }
  const D = drawer.drag;
  if (D && e.pointerId === D.id) {
    const [, y] = toLogical(e);
    if (Math.abs(y - D.y0) > 6) D.moved = true;
    if (D.moved) drawer.u = Math.max(0, Math.min(1, D.u0 + (y - D.y0) / DRAWER_ROW));
    const dt = e.timeStamp - D.lastT; if (dt > 0) { D.v = (y - D.lastY) / dt; D.lastY = y; D.lastT = e.timeStamp; }
  }
});
function pointerEnd(e) {
  const [x, y] = toLogical(e);
  if (drag && e.pointerId === drag.id) { const tap = e.type !== 'pointercancel' && Math.abs(y - drag.y) < 8; drag = null;
    if (tap && card === 'rules' && inBox(guideBox, x, y)) root.dispatchEvent(new Event('ascent-guide'));
    else if (tap && card === 'board' && inBox(guideBox, x, y)) { board.all = !board.all; rulesScroll = 0; }
    else if (tap && (card === 'over' || card === 'won') && inBox(guideBox, x, y)) { board.from = card; board.all = false; card = 'board'; rulesScroll = 0; } }
  const D = drawer.drag;
  if (D && e.pointerId === D.id) {
    drawer.drag = null;
    // a tap flips it; a drag goes where it was flung, or to the nearer end
    if (e.type === 'pointercancel') drawerTo(D.moved ? (drawer.u > 0.5 ? 1 : 0) : D.u0);
    else if (!D.moved) drawerTo(D.u0 > 0.5 ? 0 : 1);
    else drawerTo(D.v > 0.3 ? 1 : D.v < -0.3 ? 0 : (drawer.u > 0.5 ? 1 : 0));
    return;
  }
  if (pillDown) {
    const id = pillDown; pillDown = null;
    if (id === 'cta') { if (inBox(ctaBox, x, y)) closeCard(); }
    else if (id.startsWith('room')) { const c = mapCells.find((q) => q.id === id); if (c && inBox(c, x, y)) pickRoom(+id.slice(4)); }
    else { const p = pills.find((q) => q.id === id); if (p && inBox(p, x, y)) pressPill(id); }
  }
  const had = heldL.delete(e.pointerId) | heldR.delete(e.pointerId) | heldP.delete(e.pointerId);
  if (had) applyKeys(e);
}
canvas.addEventListener('pointerup', pointerEnd);
canvas.addEventListener('pointercancel', pointerEnd);
canvas.addEventListener('wheel', (e) => { if (card) { e.preventDefault(); rulesScroll += e.deltaY; } }, { passive: false });
// The fullscreen controls (see drawHud): DOM buttons in the site's round-button style, their icons drawn by ZAM_UI. A
// press never leaves a button focused, so Space and the arrows stay the game's.
const sideEl = root.document ? document.getElementById('side-controls') : null;
if (LOW && sideEl) sideEl.style.display = 'none';
const sideCtl = () => !!sideEl && !LOW && MODE !== 'mobile' && document.body.classList.contains('focus-mode');
let sideKey = '';
function syncSide(ids) {
  const dpr = Math.max(1, Math.min(3, window.devicePixelRatio || 1)), key = ids.join() + '|' + soundOn + '|' + dpr;
  if (key === sideKey) return;
  sideKey = key;
  for (const b of sideEl.querySelectorAll('button')) {
    const id = b.dataset.id, show = ids.indexOf(id) >= 0;
    b.style.display = show ? '' : 'none';
    if (!show) continue;
    const cv = b.querySelector('canvas'); if (!cv) continue;      // (the Abandon ball pill is a label, no icon)
    const s = 32, c = cv.getContext('2d');
    cv.width = cv.height = Math.round(s * dpr); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, s, s);
    UI.drawIcon(c, id, s / 2, s / 2, { on: soundOn });
    if (id === 'sound') { b.setAttribute('aria-label', soundOn ? 'Turn sound off' : 'Turn sound on'); b.setAttribute('aria-pressed', soundOn ? 'true' : 'false'); }
  }
}
if (sideEl) for (const b of sideEl.querySelectorAll('button')) {
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', () => { pressPill(b.dataset.id); sideKey = ''; b.blur(); if (manual) render(); });
}
function pressPill(id) {
  if (id === 'sound') { soundOn = !soundOn; if (sfx) sfx.setOn(soundOn); if (!soundOn && snd) { snd.theme(false); snd.bedOff(); } if (intro) intro.wait = false; }
  else if (id === 'abandon') { if (SIM.canAbandon(world)) { SIM.abandon(world); drawerTo(0); releaseAll(); } }
  else if (id === 'restart') { T().levelRestart(world.g.stage + 1); drawerTo(0); card = null; restart(); }
  else if (id === 'map') { drawerTo(0); card = card === 'map' ? null : 'map'; releaseAll(); }
  else if (id === 'rules') { drawerTo(0); card = 'rules'; rulesScroll = 0; releaseAll(); }
}
function closeCard() {
  if (card === 'board') { card = board.from; rulesScroll = 0; return; }
  if (card === 'map') { card = null; releaseAll(); return; }
  // the end of a stage with another built after it: on into the next machine, the same game (its look-up first)
  // (the finished stage's rank is saved here too, before the stage moves on: the win's event may still be waiting to be read)
  if (card === 'won' && world.g.stage + 1 < SIM.STAGES.length && START_ROOM < 0) { saveRank(world.g.stage); SIM.nextStage(world); world.events.length = 0; endShown = false; wonAt = -1; firstLaunchDone = false; startIntro(); }
  else if (card === 'over' || card === 'won') restart();
  card = null; releaseAll();
}

// ---------- CAMERA ----------
// Head on, following the ball up. It holds still while the ball moves in the
// middle band of the view (the dead zone) and eases after it near an edge,
// looking ahead of a fast ball. A relaunch is a cut, never a pan down the
// building. On a phone the view frames the ball's whole room and eases to the
// next when the ball changes room.
// Each machine's frame: the training centre's foot is the lockdown bar (render3d APRON_Y1 3062; it was 3205 under the old
// apron's cards), its top the hall's roof (the rocket's engines show above it); the rocket's foot is the slab on the hall's
// roof, its top the cabinet's top end over the capsule.
const LIMITS = [{ top: -90, intro: -170, bot: 3074 }, { top: -3090, intro: -3170, bot: 30 }];
if (SIM.STATION) LIMITS[1] = { top: SIM.ROOMS[6].y0 - 90, intro: SIM.ROOMS[6].y0 - 170, bot: 30 };      // (the station's: its machine is a room taller)
const lim = () => LIMITS[world ? world.g.stage : 0];
// (a phone's view may reach below the machine's foot: its lowest room's rest, the apron under that room's flippers; and
// either view above the machine's top as far as its top room's rest, the gap under the bar: 2026-12-08)
function camClamp(cy, span, top) {
  let bot = lim().bot, tp = top == null ? lim().top : top;
  if (world) {
    const rs = SIM.STAGES[world.g.stage].rooms;
    if (MODE === 'mobile') bot = Math.max(bot, restCy(rs[0], span) + span / 2);
    if (top == null) tp = Math.min(tp, restCy(rs[rs.length - 1], span) - span / 2);
  }
  return Math.max(tp + span / 2, Math.min(bot - span / 2, cy));
}
// (the top camClamp keeps the view under, as it works it out when given none)
camClamp.top = (span) => { let tp = lim().top; if (world) { const rs = SIM.STAGES[world.g.stage].rooms; tp = Math.min(tp, restCy(rs[rs.length - 1], span) - span / 2); } return tp; };
// Where the camera rests for a ball in a room: the room's floor (in the gym,
// the apron) at the foot of the view, a strip of the room above at its top.
// A phone's rests with PHONE_GAP of wall between the score bar and the room's top edge, its floor over the screen's
// visible foot, and any spare under the floor.
function restCy(room, span) {
  if (MODE === 'mobile') return room === 0 ? gymCy(span) : SIM.ROOMS[room].y0 - PHONE_GAP + span / 2;
  return (room === 0 ? GYM_FOOT : SIM.ROOMS[room].y0 + (LOW ? 985 : 1030)) - span / 2;
}
// The look-up at the start of a run: the camera rises from the gym to the
// roof hatch, where the sky shows, holds, and comes back down. Smooth all the
// way (no cut); any press skips it, easing back down in 0.7 s.
const INTRO = { hold0: 0.5, up: 2.6, hold1: 0.9, down: 1.9 };
// ALL SEVEN ROOMS IN THE LOOK-UP (2026-12-28, the owner: "only 3 are showing now instead of all 7 ... it could just be a clip"). The upper
// four rooms' pictures load after the game starts, so the look-up stopped at the hall's roof. Above the pool it now climbs a picture of the
// climb (art/climb.webp, 0.8 MB, taken off the real rooms: tools/vpinball/look/climb-strip.mjs), laid out flat and drawn back in the 3D
// camera's own perspective a slice at a time, so it lines up with the real table on any screen. The gym and the pool are the real ones. If
// the picture is not here in time the look-up goes to the hall's roof, as before. Taken again when a room's look changes
const INTRO_ALL = { hold0: 0.5, up: 4.2, hold1: 0.9, down: 2.8 };
const CLIMB = { im: null, tiles: null, warm: 0, w: 0, ok: false, y0: -4360, y1: 1800, x0: -70, x1: 670, from: 1150, to: 750, seen: null };
const introT = () => (intro && intro.full ? INTRO_ALL : INTRO);
function loadClimb() {
  if (CLIMB.im || !intro || !world || world.g.stage !== 0 || REDUCED_MOTION || FLAT || SIM.ROOMS.length < 7) return;
  const im = CLIMB.im = new Image(); im.decoding = 'async'; 
  // (cut in pieces of 900 px, 600 of the table, and each drawn once unseen, one a frame: whole, its first drawing held the pan 170 ms)
  im.onload = async () => {
    try {
      const h = im.naturalHeight, w = im.naturalWidth, T = [];
      for (let y = 0; y < h; y += 900) { const q = Math.min(900, h - y), c = document.createElement('canvas'); c.width = w; c.height = q; T.push(typeof createImageBitmap === 'function' ? await createImageBitmap(im, 0, y, w, q) : (c.getContext('2d').drawImage(im, 0, y, w, q, 0, 0, w, q), c)); }
      if (CLIMB.im !== im) return; CLIMB.w = w; CLIMB.tiles = T; CLIMB.warm = 0;
    } catch (e) { CLIMB.tiles = null; }      // (no picture: the look-up goes to the hall's roof)
  }; im.src = './art/climb.webp?v=1';
}
// one piece a frame, all but clear, under the cover or the resting gym
function warmClimb() {
  const T = CLIMB.tiles; if (!T || CLIMB.ok) return;
  ctx.save(); ctx.globalAlpha = 0.004; ctx.drawImage(T[CLIMB.warm], 0, 0, LW, 60); ctx.restore();
  if (++CLIMB.warm >= T.length) CLIMB.ok = true;
}
const dropClimb = () => { (CLIMB.tiles || []).forEach((t) => t.close && t.close()); CLIMB.im = CLIMB.tiles = null; CLIMB.ok = false; };
const climbU = () => { if (!intro || !intro.full || !r3d) return 0; const u = Math.max(0, Math.min(1, (CLIMB.from - cam.cy) / (CLIMB.from - CLIMB.to))); return u * u * (3 - 2 * u); };
function drawClimb(u) {
  const live = r3d.view.cy, off = live - cam.cy, step = 10, z = 1.5; let n = 0;
  ctx.save(); ctx.globalAlpha = u;
  let y = CLIMB.y0 + Math.max(0, Math.floor((cam.cy - cam.span * 1.2 - CLIMB.y0) / step)) * step, a = r3d.project(CLIMB.x0, y + off, 0), b = r3d.project(CLIMB.x1, y + off, 0);
  for (; y < CLIMB.y1; y += step) {
    const a2 = r3d.project(CLIMB.x0, y + step + off, 0), b2 = r3d.project(CLIMB.x1, y + step + off, 0), t = Math.round(a[1] * DPR) / DPR, f = Math.round(a2[1] * DPR) / DPR;
    if (t > LH) break;
    if (f > 0 && f > t) { const sy = (y - CLIMB.y0) * z, k = Math.floor(sy / 900); ctx.drawImage(CLIMB.tiles[k], 0, sy - k * 900, CLIMB.w, step * z, a[0], t, b[0] - a[0], f - t); n++; }
    a = a2; b = b2;
  }
  ctx.restore(); CLIMB.seen = { u, n, cy: cam.cy };
}
let intro = null;
let finCam0 = null;      // (pass H: the view at the ball's entry, the finale's start)
const smooth = (u) => { u = Math.max(0, Math.min(1, u)); return u * u * u * (u * (u * 6 - 15) + 10); };
// The theme plays with the look-up. A browser plays nothing before the first press, so on a first visit (sound on) the
// look-up waits at the gym, the game on screen, with one line, 'Press any key to start' (owner, 2026-11-27: the first
// pan should have its music). That press wakes the sound and starts the look-up and the theme, and does nothing else:
// one press into the game (DESIGN-SYSTEM 10.1 allows one). A press during the look-up skips it, as before.
// THE COVER'S MUSIC (2026-12-22, the owner: "it will be nice to have audio while watching the" bar): the rocket track, whole, while
// the table loads. That first press can come while the bar is still filling: it starts the track at once, and the look-up then
// follows the cover with no second press. Where the browser lets the page sound without a press (a click through from the
// site's front page, in Chrome) it starts by itself. No press: as before, the look-up waits for one. The track runs on under
// the look-up and fades as the view comes down.
const COVER = document.getElementById('splash'), HINT = document.getElementById('splash-hint');
let pressedOnce = false, covered = !!COVER, coverMusic = false;
function loadMusic() {
  if (coverMusic || !covered || !snd || !soundOn) return;
  coverMusic = pressedOnce = true; if (HINT) HINT.hidden = true;
  snd.theme(true, 'load');
}
// (2026-12-25: the cover waits for Play, index.html's COVER_GATE: the music's file is fetched meanwhile, and that press, the one a
// browser asks for before any sound, starts it as the loading starts)
function coverSound() {
  if (!covered) return;
  const gate = root.COVER_GATE;
  if (gate && gate.waiting) {
    if (snd && soundOn && typeof fetch === 'function') fetch('./sounds/loading.mp3').catch(() => {});
    root.addEventListener('cover-play', () => { loadClimb(); pressedOnce = true; if (intro) intro.wait = false; if (sfx) sfx.ensureAudio(); loadMusic(); coverWake(); }, { once: true });
    return;
  }
  coverWake();
}
function coverWake() {
  if (!covered || !snd || !soundOn) return;
  COVER.addEventListener('click', loadMusic);
  const a = sfx.ensureAudio(); if (!a) return;
  const go = () => { if (a.state === 'running') loadMusic(); };
  a.addEventListener('statechange', go); go();
  setTimeout(() => { if (HINT && covered && !coverMusic) { HINT.textContent = MODE === 'mobile' ? 'Tap for sound' : 'Press any key for sound'; HINT.hidden = false; } }, 400);
}
function coverGone() {
  covered = false; if (!coverMusic) return;
  snd.warm();
  if (intro) { intro.wait = false; intro.t = 0; intro.cover = true; } else snd.theme(false, null, 1.5);
}
function startIntro() {
  intro = REDUCED_MOTION ? null : { t: 0, skipAt: -1, skipFrom: 0, wait: !pressedOnce && !!snd && soundOn };
  if (intro && !intro.wait && snd && soundOn) snd.theme(true);
}
function skipIntro() { if (intro && !intro.wait && intro.skipAt < 0) { intro.skipAt = intro.t; intro.skipFrom = cam.cy; if (snd) snd.theme(false); return true; } return false; }
// the first press: true if it was spent starting the waiting look-up
function firstPress() {
  if (pressedOnce || covered || loading3D()) return false;      // (not spent on the look-up while the cover is up: it would run behind it)
  pressedOnce = true;
  if (!intro || !intro.wait) return false;
  intro.wait = false; intro.t = 0;
  if (sfx) { sfx.ensureAudio(); if (snd && soundOn) { snd.warm(); snd.theme(true); } }
  return true;
}
function introCy(span) {
  if (intro.full == null && intro.t > 0) intro.full = CLIMB.ok && world.g.stage === 0;
  const I = introT(), low = camClamp(restCy(SIM.STAGES[world.g.stage].rooms[0], span), span), t = intro.t;
  const high = intro.full ? LIMITS[1].intro + span / 2 : camClamp(-1e9, span, lim().intro);
  if (intro.skipAt >= 0) { const u = (t - intro.skipAt) / 0.7; if (u >= 1) return null; return intro.skipFrom + (low - intro.skipFrom) * smooth(u); }
  if (t < I.hold0) return low;
  if (t < I.hold0 + I.up) return low + (high - low) * smooth((t - I.hold0) / I.up);
  if (t < I.hold0 + I.up + I.hold1) return high;
  const u = (t - I.hold0 - I.up - I.hold1) / I.down; if (u >= 1) return null;
  return high + (low - high) * smooth(u);
}
let lastPhase = '', lastStage = -1;
// (the launch lane and the running track round the same corner: rides that start and end in the gym, all of them in view. The camera
// went after the ball up them, a third of the screen, and came back down)
const STAYS = new Set(SIM.RAILS.map((q, i) => (q.name === 'tube' || q.name === 'track' ? i : -1)).filter((i) => i >= 0));
function stepCamera(dt) {
  const w = world, span0 = spanFor(intro ? SIM.STAGES[w.g.stage].rooms[0] : w.room);
  let span = span0, target = cam.cy;
  if (intro) {
    if (!intro.wait && !halted() && !covered) intro.t += dt;
    if (intro.cover && intro.t > introT().hold0 + introT().up + introT().hold1) { intro.cover = false; if (snd) snd.theme(false, null, introT().down); }
    const cy = w.phase === 'ready' || w.phase === 'play' || w.phase === 'held' ? introCy(span0) : null;
    if (cy != null) { cam.cy = cy; cam.span = span0; cam.cx = cxAt(cy); camReady = true; lastPhase = w.phase; lastStage = w.g.stage; if (r3d) r3d.setView(cam); return; }
    intro = null; dropClimb();
  }
  // (build 3) THE ENDING: the view holds on the station while the sun rises, falls slowly down the whole climb to the gym, and
  // comes back up
  // (pass H) from the ball's entry (boardT): the view eases up over 0.9 s so the HQ stands lower in the frame, with the sky over it
  // for the pods and the fire; it holds through the blasts and the sunrise, then falls down the whole climb, holds and comes back
  if (SIM.STATION && w.g.S7 && w.g.S7.boardT >= 0 && (w.phase === 'won' || w.phase === 'play')) { const FN = SIM.S7K.FIN, F = w.t - w.g.S7.boardT, y0 = SIM.ROOMS[6].y0,
      hi = camClamp(y0 + 520 - span0 * 0.16, span0, y0 - 320), bot = restCy(0, span0);      // (pass A2: the gym at its own rest view)
    if (finCam0 == null) finCam0 = cam.cy;
    let cy; if (F < 0.9) cy = finCam0 + (hi - finCam0) * smooth(Math.max(0, F) / 0.9); else if (F < FN.down) cy = hi;
    else { const E = F - FN.down, u = E / 5; cy = u < 1 ? hi + (bot - hi) * smooth(u) : E < 6 ? bot : bot + (hi - bot) * smooth(Math.min(1, (E - 6) / 4.5)); }
    cam.cy = cy; cam.span = span0; cam.cx = cxAt(cy); camReady = true; if (r3d) r3d.setView(cam); return; }
  finCam0 = null;
  const cfBeat = w.g.stage === 0;      // the centrifuge's story beat is the training centre's ending
  // (2026-12-10: during the lit ride the view may rise CF_VIEW_UP over the stage's top, so the roof hatch, the let-go's
  // target, stands below the notes; upX is how far it may, this frame)
  const CF_VIEW_UP = 90; let upX = 0;
  // (the unlit ride, w.cfLow, is no story beat: the view goes on as in play; nor is a ball the player let go that the hatch
  // did not catch, falling back into the hall)
  if ((w.cfLow && (w.phase === 'spin' || w.phase === 'thrown')) || (w.phase === 'thrown' && w.cfFly && (w.cfFly.kind === 'free' || w.cfFly.kind === 'drogue'))) {
    target = MODE === 'mobile' ? restCy(w.room, span) : Math.min(restCy(w.room, span), w.y + span / 2 - span * 0.16);
  } else if (w.phase === 'spin' || (w.phase === 'thrown' && w.y > 120)) {
    // the story beat: the view settles on the centrifuge and draws in a little (2026-12-10: and up a little, the roof hatch the
    // let-go's target in view below the notes, CF_VIEW_UP)
    span = span0 * 0.86; target = SIM.CF.hy + 40 - (w.cfLow ? 0 : CF_VIEW_UP); if (!w.cfLow) upX = CF_VIEW_UP;
  } else if (w.phase === 'thrown' || (w.phase === 'won' && cfBeat)) {
    span = span0 * 0.86; target = Math.min(SIM.CF.hy, w.y);
  } else if (MODE === 'mobile') {
    target = restCy(w.room, span);
    if (w.rail >= 0 && !STAYS.has(w.rail)) target = w.y;                    // riding a ramp between rooms: go with it
  } else if (w.rail >= 0 && !STAYS.has(w.rail)) {
    target = w.y;                                       // riding a ramp between rooms: go with it
  } else {
    // Desktop frames the ball's room with its floor at the foot of the view
    // and a strip of the room above at the top, and rises only when the ball
    // climbs into the top sixth of the view, looking a little ahead of it.
    const base = restCy(w.room, span);
    const lead = Math.max(-160, Math.min(0, w.vy * 0.12)), by = w.y + lead;
    target = LOW && LOW.hold ? base : Math.min(base, by + span / 2 - span * 0.16);
  }
  target = camClamp(target, span, upX ? camClamp.top(span) - upX : null);
  // a relaunch is a cut, and so is a new machine
  const cut = !camReady || (w.phase === 'ready' && lastPhase !== 'ready') || lastStage !== w.g.stage;
  lastPhase = w.phase; lastStage = w.g.stage;
  if (cut) { cam.cy = target; cam.span = span; camReady = true; }
  else {
    const k = 1 - Math.exp(-dt * (MODE === 'mobile' ? 4 : 5));
    cam.cy += (target - cam.cy) * k; cam.span += (span - cam.span) * (1 - Math.exp(-dt * 2.5));
    // the ball never leaves the view
    const m = cam.span * 0.42;
    if (w.phase === 'play' && w.y < cam.cy - m) cam.cy = w.y + m; else if (w.phase === 'play' && w.y > cam.cy + m) cam.cy = Math.min(w.y - m, Math.max(cam.cy, target));      // (never past the room's own rest: the ball leaving the plunger nudged a computer's view)
    cam.cy = camClamp(cam.cy, cam.span, upX ? camClamp.top(cam.span) - upX : null);
  }
  cam.cx = cxAt(cam.cy);
  if (r3d) r3d.setView(cam);
}

// ---------- LOOP ----------
let last = performance.now(), manual = false, keptBalls = -1;
let autoFn = null;           // harness only: a simple player for frame-time and flash runs
function advance(simDt, dt) {
  stepDrawer(dt);
  if (!halted()) {
    if (autoFn) autoFn(world, simDt);
    SIM.tick(world, simDt);
    if (world.events.indexOf('win') >= 0) { T().levelComplete(world.g.stage + 1); wonAt = world.t; if (START_ROOM < 0) saveRank(world.g.stage); }
    // the test link: every new ball begins in its room too
    // (Stage B: not the docking multiball's feeds, its crew and its saved balls: those are no new ball, and re-cradling the main
    // ball there threw it off the docking ramp in the page)
    if (START_ROOM >= 0 && world.events.indexOf('feed') >= 0 && !(world.g.S7 && (world.mb || (world.g.S7.dock !== 'idle' && world.g.S7.dock !== 'lit')))) holdAtStart();
    if (world.events.indexOf('taught') >= 0) { try { localStorage.setItem(TAUGHT_KEY, '1'); } catch (_) {} }
    if (!flipped && world.phase === 'play') { if (MODE === 'mobile' && world.t - flipSaid > 2.4) { flipSaid = world.t; world.notes.push({ text: 'Tap left or right to flip', kind: 'big', t: world.t, desk: '' }); } }
    stepDay(world); stepBoard(world);
    playEvents(world); spinSound(world); rollSound(world);
    if (world.events.indexOf('aboard') >= 0 && snd && soundOn) snd.theme(true, 'end');      // (build 3: the march with the ending; the opening 6.1 s, no full-length free recording yet)
    if (world.phase === 'won' && !endShown && (world.g.S7 && world.g.S7.aboardT >= 0 ? world.t - world.g.S7.boardT > SIM.S7K.FIN.card : world.t - wonAt > 1.4)) { endShown = true; card = 'won'; rulesScroll = 0; bestH = Math.max(bestH, hM(world)); }      // (pass H: the station's card timed from the entry)
    if (world.phase === 'over' && !endShown) { endShown = true; card = 'over'; rulesScroll = 0; bestH = Math.max(bestH, hM(world)); if (newBest(world) && snd && soundOn) snd.ding('pass', 1.3); }      // (after the run's end has rung)
    if (endShown || world.g.balls !== keptBalls || world.stats.maxRoom > best.room) { keptBalls = world.g.balls; keepBest(); }
    keepAt(nextRoom(world)); keepDone(world);
  }
  stepCamera(dt); bedSound(world);
}
function frame(now) {
  if (manual) return;
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const simDt = Math.min(0.05, Math.max(0, now - simClock) / 1000); simClock = Math.max(simClock, now);
  advance(simDt, dt);
  render();
  requestAnimationFrame(frame);
}

// ---------- HARNESS (?harness=1) ----------
// The side panel's own detector (DESIGN-SYSTEM 10.3): its content must end above the keys at its foot.
function panelFit() {
  if (!panel) {
    // the drawer's one row: the story line stops 12 short of the figures, the next shot is on it whole (at rest; pulled,
    // the row is the score and the four figures come first), the strip is ZAM_UI's touch target (44) and ends above the
    // play rect's top, and the oxygen's gauge runs the row's width
    if (TAB()) { const b = boardUsed || {}; return Object.assign({ mode: MODE, tablet: true, stripH: stripH() }, b, { fits: !!b.whole && b.over <= 0 && b.gap >= 12 && b.btn >= 12 && stripH() <= view.y }); }
    const u = phoneUsed || {};
    const overlap = Math.max(0, u.storyEnd + ((u.figs || []).length ? 12 : 0) - u.figL);
    const kept = (u.figs || []).some((id) => id === 'balls' || id === 'ball');      // (the balls left, always: 2026-12-27)
    return { fits: overlap === 0 && kept && (!!u.whole || (!!u.pulled && (u.figs || []).length === 4)) && stripH() >= 44 && stripH() <= view.y && u.gaugeW >= 96, mode: MODE, overlapPx: Math.round(overlap), storyEnd: Math.round(u.storyEnd), figL: Math.round(u.figL), figs: u.figs, whole: u.whole, pulled: u.pulled, line: u.line, beat: u.beat, gaugeW: Math.round(u.gaugeW), stripH: stripH(), drawerBottom: u.bottom, row: u.row, boxes: u.boxes, low: u.low };
  }
  // the backbox: the title at 24 or more, every figure at its design size, the message display at least 120 tall with
  // its lines inside it and inside its width, the panel the whole column right of the play rect, and the band clear of it
  const u = panelUsed || {}, b = bandUsed || {}, m = u.msg || {};
  const figs = (u.boxes || []).map((q) => q.size);
  const fits = u.title >= 24 && figs.length === 4 && figs[0] === 24 && figs[1] === 20 && figs[2] === 20 && figs[3] === 24 && m.h >= 120 && m.over === 0 && m.widest <= m.inner
    && u.panelBottom <= LH && panel.x >= view.x + view.w && panel.x + panel.w === LW && b.left <= panel.x - 24;
  return { fits, title: u.title, figures: figs, contentBottom: Math.round(u.contentBottom), panelBottom: u.panelBottom, frameH: LH, viewRight: view.x + view.w, panelLeft: panel.x, panelW: panel.w,
    msgH: Math.round(m.h), msgOver: Math.round(m.over), msgWidest: m.widest, msgInner: m.inner, beatSize: m.beatSize, beat: m.beat, detail: m.detail, art: u.art, artReady: u.artReady, pixelFont: u.pixel };
}
// Relative luminance of the frame in 25 overlapping windows a third of it each way (the WCAG area), for the flash check.
let lumaCanvas = null;
function lumaGrid() {
  const W = 96, H = Math.max(8, Math.round(96 * LH / LW));
  if (!lumaCanvas) lumaCanvas = document.createElement('canvas');
  lumaCanvas.width = W; lumaCanvas.height = H;
  const g = lumaCanvas.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#0E1726'; g.fillRect(0, 0, W, H);
  if (r3d && glCanvas) g.drawImage(glCanvas, 0, 0, W, H);
  g.drawImage(canvas, 0, 0, W, H);
  const d = g.getImageData(0, 0, W, H).data, L = new Float32Array(W * H);
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  for (let i = 0; i < W * H; i++) L[i] = 0.2126 * lin(d[i * 4]) + 0.7152 * lin(d[i * 4 + 1]) + 0.0722 * lin(d[i * 4 + 2]);
  const out = [], ww = Math.round(W / 3), hh = Math.round(H / 3);
  for (let gy = 0; gy < 5; gy++) for (let gx = 0; gx < 5; gx++) {
    const x0 = Math.round(gx * (W - ww) / 4), y0 = Math.round(gy * (H - hh) / 4); let s = 0;
    for (let y = y0; y < y0 + hh; y++) for (let x = x0; x < x0 + ww; x++) s += L[y * W + x];
    out.push(s / (ww * hh));
  }
  return out;
}
// Scenes for stills: the world put in a given state (for the harness only)
const ROCKET_SCENES = { pad: 3, pad1: 3, padUmb: 3, padPump: 3, padKit: 3, ignition: 3, padOpen: 3, tanks: 4, tanks1: 4, tanksOpen: 4, capsule: 5, capsuleOpen: 5, staging: 4, float: 5, orbit: 5, rocketOver: 4 };
function scene(name, opt) {
  const o = opt || {};
  restart(name in ROCKET_SCENES ? 1 : 0); card = null;
  const w = world; w.phase = 'play'; w.g.inPlay = true; w.rail = -1; w.hold = -1; w.vx = 0; w.vy = 0;
  const at = (x, y, vx, vy) => { w.x = x; w.y = y; w.px = x; w.py = y; w.ax = x; w.ay = y; w.vx = vx || 0; w.vy = vy || 0; w.room = SIM.roomOf(y); w.g.minY = Math.min(w.g.minY, y); };
  if (name === 'gym') cradle(0, 'L');
  // the gym's gate (its missions since 2026-12-01): Warm-up passed long ago and Weights running, two reps in; Circuit at
  // the vault; two passed and the gate down; the fifth rep this instant (Weights passed: the light runs, the gate drops);
  // the stopwatch holding the ball with the menu open; a ball on the track's S; a ball round the climbing ramp's loop
  else if (name === 'gym1') { cradle(0, 'L'); w.t = 10; const M = w.g.M[0]; M.passed[0] = 2; M.run = 1; M.step = 1; M.cnt = 2; M.t0 = 8; M.stepT = 9; w.drops[1] = 0; }
  else if (name === 'gym2') { cradle(0, 'L'); w.t = 10; const M = w.g.M[0]; M.passed[0] = 2; M.run = 2; M.step = 1; M.t0 = 6; M.stepT = 8; w.drops[4] = 0; }
  else if (name === 'gymOpen') { cradle(0, 'L'); w.t = 10; const M = w.g.M[0]; M.passed[0] = 2; M.passed[1] = 4; w.g.gateAt = 5; w.g.gateNoted = true; }
  else if (name === 'gymOpening') { cradle(0, 'L'); w.t = 10; const M = w.g.M[0]; M.passed[0] = 2; M.run = 1; M.step = 1; M.cnt = 4; M.t0 = 8; M.stepT = 9; SIM._rules.hitBumper(w, 0); w.bumpT[0] = -9; }
  else if (name === 'gymMenu') { w.t = 10; SIM._rules.toWatch(w, true); w.holdT = 0.4; }
  else if (name === 'track') { const r = SIM.TRACK; w.rail = r.id; w.rs_ = r.L * (o.u || 0.45); w.rv = 500; w.lapFull = true; const p = SIM.railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; w.room = 0; }
  // (gym-div) the rope earned and the ball on it, lifting; the ball held in the rope's kicker (dark, about to kick: o.k, s before);
  // a ball on the deck among the medicine balls; on the ladder; in the locker; up the chute
  else if (name === 'loopG' && SIM.GP.div) { const r = SIM.ROPE; w.rail = r.id; w.rs_ = o.s != null ? o.s : r.L * 0.3; w.rv = K.CLIMB_LIFT; const p = SIM.railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; w.room = SIM.roomOf(p[1]); w.t = 10; const M = w.g.M[0]; M.passed[0] = 2; M.passed[1] = 4; w.g.gateAt = 5; w.g.gateNoted = true; }
  else if (name === 'deck') { at(150, SIM.ROOMS[0].y0 + 300, 40, -120); w.fl = 1; }
  else if (name === 'ladder') { const r = SIM.LADDER; w.rail = r.id; w.rs_ = r.L * (o.u || 0.4); w.rv = 200; const p = SIM.railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; w.room = 0; }
  else if (name === 'locker') { const s = SIM.SAUCERS[SIM.LOCKER]; w.t = 10; w.room = 0; w.fl = 0; w.x = s.x; w.y = s.y; w.hold = SIM.LOCKER; w.holdT = 0.1; }
  else if (name === 'loopG') { const r = SIM.RAMP_G; w.rail = r.id; w.rs_ = (r.loopS[0] + r.loopS[1]) / 2; w.rv = 500; const p = SIM.railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; w.room = 0; w.t = 10; w.g.gateAt = 5; w.g.gateNoted = true; }
  else if (name === 'pool' || name === 'tank') cradle(1, 'L');
  // the tank's hatch: two drills on their way (one suit hit, two lifebuoys, the capsule done); all three done and the
  // hatch open; the third drill done this instant (the light runs, the hatch opens)
  else if (name === 'tank1') { cradle(1, 'L'); w.t = 10; w.g.suitHits = 1; w.g.buoys = [1, 0, 1]; w.g.egress = K.EGRESS_HITS; w.g.drillT = [-1, -1, 4]; }
  else if (name === 'tankOpen') { cradle(1, 'L'); w.t = 10; w.g.suitHits = K.SUIT_HITS; w.g.buoys = [1, 1, 1]; w.g.egress = K.EGRESS_HITS; w.g.drillT = [2, 3, 4]; w.g.hatchAt = 5; w.g.hatchNoted = true; }
  else if (name === 'tankOpening') { cradle(1, 'L'); w.t = 10; w.g.suitHits = K.SUIT_HITS; w.g.buoys = [1, 1, 1]; w.g.drillT = [3, 4, -1]; w.g.egress = K.EGRESS_HITS - 1; SIM._rules.hitStand(w, 0); w.standT[0] = -9; }
  else if (name === 'sim' || name === 'hall') cradle(2, 'R');
  // the hall's gate: the simulator done long ago, two screens and one beacon lit; all three done and the gate down;
  // the third drill done this instant (the light runs, the gate drops)
  else if (name === 'hall1') { cradle(2, 'R'); w.t = 10; w.g.drillH = [4, -1, -1]; w.g.simRuns = K.SIM_RUNS; w.g.screens = [0, 1, 1, 0]; w.g.beacons = [1, 0, 0]; }
  else if (name === 'hallOpen') { cradle(2, 'R'); w.t = 10; w.g.drillH = [2, 3, 4]; w.g.simRuns = K.SIM_RUNS; w.g.screens = [1, 1, 1, 1]; w.g.beacons = [1, 1, 1]; w.g.gateHAt = 5; w.g.gateHNoted = true; }
  else if (name === 'hallOpening') { cradle(2, 'R'); w.t = 10; w.g.drillH = [3, 4, -1]; w.g.simRuns = K.SIM_RUNS; w.g.screens = [1, 1, 1, 1]; w.g.beacons = [1, 1, 0]; SIM._rules.hitBumper(w, SIM.BEACONS[2]); w.bumpT[SIM.BEACONS[2]] = -9; }
  else if (name === 'water') { w.t = 0.3; at(212, 1640, -30, 60); }
  else if (name === 'vent') { w.t = 2.45; at(541, 1690, 0, -500); }
  else if (name === 'belt') at(300, 2452, 150, 0);
  else if (name === 'ramp') { const r = SIM.RAMP_G; w.rail = r.id; w.rs_ = r.L * (o.u || 0.55); w.rv = 400; const p = SIM.railPos(r, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; w.room = SIM.roomOf(w.y); w.g.minY = w.y; }
  else if (name === 'fall') { at(300, 1960, 6, 700); w.room = 1; }
  else if (name === 'catch') { w.cfA = SIM.CF.loadAng; SIM._rules.catchBall(w); w.spinT = o.spinT || 0.6; const p = SIM.cupPos(w.cfA); w.x = p[0]; w.y = p[1]; w.room = 2; w.g.minY = w.y; }
  else if (name === 'throw') { w.phase = 'thrown'; w.cfA = SIM.CF.throwAng - 0.3; w.cfW = 2 * Math.PI * K.CF_TURNS; const p = SIM.cupPos(SIM.CF.throwAng); const v = SIM.cupVel(SIM.CF.throwAng, w.cfW); w.x = p[0]; w.y = p[1] - 120; w.vx = v[0]; w.vy = v[1] + 300; w.throwT = 0.1; w.room = 2; w.g.minY = w.y; }
  // (the hall's rebuild: the unlit ride, the arm just round to the cup with the ball (o.spinT into the spin-up), or in flight o.t s)
  else if (name === 'ride') { const hz = SIM.K.HZ; w.cfA = SIM.CF.loadAng; SIM._rules.catchLow(w); w.room = 2; const p = SIM.cupPos(w.cfA); w.x = p[0]; w.y = p[1]; w.g.minY = Math.min(w.g.minY, w.y);
    for (let i = 0; i < Math.round((o.spinT || 0) * hz) && w.phase === 'spin'; i++) SIM.stepOnce(w);
    if (o.t != null) { for (let i = 0; i < 10 * hz && w.phase === 'spin'; i++) SIM.stepOnce(w); for (let i = 0; i < Math.round(o.t * hz) && w.phase === 'thrown'; i++) SIM.stepOnce(w); } }
  else if (name === 'low') { at(205.6, 1864.9); w.g.o2 = 18; w.g.lowWarned = true; }
  else if (name === 'won') { at(300, 400); w.stats.cans = 2; w.stats.falls = 1; w.g.points = 168250; SIM._rules.graduate(w); w.stats.gradT = 141; w.y = -200; endShown = true; card = 'won'; }
  // the rocket: each room at rest (the rooms below done long ago); the pad's third drill this instant (the light runs to its
  // lamp, ignition, liftoff); each gate open; the ball riding up into the capsule (staging); the float; orbit; game over
  else if (name in ROCKET_SCENES) {
    const r = ROCKET_SCENES[name], g = w.g; SIM.skipTo(w, r); cradle(r, 'L');
    // the engines (R3): two gauges lit; the umbilical window running (the left arm hit 4 s ago); a turbopump spinning, the
    // other two drills done; the rules kit's rewards all lit at once; the third drill (the last gauge) this instant
    if (name === 'pad1') { w.t = 10; g.E.gauges = [1, 0, 1, 0]; }
    else if (name === 'padUmb') { w.t = 10; g.drillR[0] = [-1, -1, 4]; g.E.gauges = [1, 1, 1, 1]; g.E.umbSide = 0; g.E.umbT = 6; w.drops[13] = 0; }
    else if (name === 'padPump') { w.t = 10; g.drillR[0] = [-1, 5, 4]; g.E.gauges = [1, 1, 1, 1]; g.E.fuelRuns = 1; g.E.pumpUntil = [-9, 14]; }
    else if (name === 'padKit') { w.t = 1000 * K.VENT_PER + 2; g.E.gauges = [1, 0, 0, 1]; g.E.rung = 3; g.E.multI = 1; g.E.lvl = 2; g.E.lanes = [1, 0, 1]; g.kick = [1, 1]; g.post = true; g.E.extraLit = true; g.saveUntil = w.t + 6; g.E.pumpUntil = [w.t + 4, -9]; }
    else if (name === 'ignition') { w.t = 10; g.drillR[0] = [3, 4, -1]; g.E.gauges = [1, 1, 1, 0]; SIM._rules.gaugeE(w, 3); w.standT[SIM.GAUGES[3]] = -9; }
    else if (name === 'padOpen') { w.t = 10; g.drillR[0] = [2, 3, 4]; g.igniteAt = 4.6; g.liftAt = g.gateRAt[0] = 7; g.igniteNoted = g.liftNoted = true; }
    else if (name === 'tanks1') { w.t = 10; g.drillR[1] = [4, -1, -1]; g.hitsR[1] = [K.R_HITS, 1, 0]; }
    else if (name === 'tanksOpen') { w.t = 10; g.drillR[1] = [2, 3, 4]; g.gateRAt[1] = 5; g.gateRNoted[1] = true; }
    else if (name === 'capsuleOpen') { w.t = 10; g.drillR[2] = [2, 3, 4]; g.gateRAt[2] = 5; g.gateRNoted[2] = true; }
    else if (name === 'staging') { w.t = 10; g.drillR[1] = [2, 3, 4]; g.gateRAt[1] = 5; g.gateRNoted[1] = true; const rr = SIM.RAMP_T; w.rail = rr.id; w.rs_ = rr.L * (o.u || 0.5); w.rv = 520; const p = SIM.railPos(rr, w.rs_); w.x = p[0]; w.y = p[1]; w.z = p[2]; w.room = SIM.roomOf(w.y); }
    else if (name === 'float') { w.t = 10; g.stageAt = 9.5; at(300, SIM.ROOMS[5].y0 + 480, 40, -60); }
    else if (name === 'orbit') { w.t = 10; at(300, SIM.ROOMS[5].y0 + 100); w.stats.cans = 1; w.stats.rocketT0 = 0; g.points = 612400; SIM._rules.orbit(w); w.stats.orbitT = 214; endShown = true; card = 'won'; }
    else if (name === 'rocketOver') { at(...SIM.heldAt(4, 'L')); w.stats.ballsLost = 3; w.stats.lostAir = 0; w.stats.end = 'drain'; g.balls = 0; g.points = 98500; w.phase = 'over'; endShown = true; card = 'over'; }
  }
  else if (name === 'map') { if (o.stage != null) { restart(o.stage); } card = 'map'; }
  else if (name === 'over') { at(205.6, 1864.9); w.g.minY = 1240; w.stats.maxRoom = 1; w.stats.cans = 1; w.stats.falls = 2; w.stats.footDrains = 2; w.stats.ballsLost = 3; w.stats.lostAir = 1; w.stats.end = 'oxygen'; w.g.balls = 0; w.g.points = 41750; w.g.o2 = 0; w.phase = 'over'; endShown = true; card = 'over'; }
  if (o.o2 != null) w.g.o2 = o.o2;
  if (o.points != null) w.g.points = o.points;
  intro = null; camReady = false; stepCamera(0); camReady = true;
  return true;
}
if (HARNESS) {
  root.__ascent = { SIM, get world() { return world; }, rulesFit, cardFit, panelFit, mapFit, day: () => today, board, get snd() { return snd; }, pickRoom, reached, furthestStage, get card() { return card; }, closeCard, pressPill, restart, scene, get lowUsed() { return lowUsed; }, get titleUsed() { return titleUsed; }, get noteUsed() { return noteUsed; }, noteFit(L) { return L.map((t) => { drawNote({ text: t, kind: 'big' }); return [t, noteUsed.lines, Math.round(noteUsed.gap), noteUsed.bottom]; }); }, lowFit(beats) { return beats.map((b) => { drawLow(world, { beat: b, forms: [''] }); return [b, lowUsed.lines.length, Math.min(...lowUsed.lines.map((l) => l[1]))]; }); },
    best: { get: readBest, was: () => Object.assign({}, bestWas), set(q) { try { if (q) localStorage.setItem(BEST_KEY, JSON.stringify(q)); else localStorage.removeItem(BEST_KEY); } catch (_) {} best = readBest(); bestWas = Object.assign({}, best); } },
    ranks: { get: ranksEarned, set(a) { try { localStorage.setItem(RANKS_KEY, JSON.stringify(a || [])); } catch (_) {} } },
    view: () => Object.assign({}, view, { cam: Object.assign({}, cam), LW, LH, MODE, renderer: r3d ? '3d' : 'flat', foot: phoneFoot(), safeBottom, safeTop }), get r3d() { return r3d; },
    project: (x, y, h) => W2S(x, y, h), render: () => render(), lumaGrid,
    hits: () => ({ pills: pills.map((p) => Object.assign({}, p)), cta: ctaBox && Object.assign({}, ctaBox), plunger: plungerBtn && Object.assign({}, plungerBtn), card: cardBox && Object.assign({}, cardBox) }),
    // a fixed clock for the flash check and the stills: the page stops its own loop, the harness steps it
    manual(on) { manual = !!on; if (!manual) { last = performance.now(); simClock = last; requestAnimationFrame(frame); } },
    step(ms) { const dt = ms / 1000; simClockVirtual += dt; advance(dt, dt); render(); },
    strobe(hz) { strobe = hz || 0; },
    // a player for the measurements: launches, and flips a side when the ball is over that flipper (or mashes)
    auto(kind) {
      let tL = 0, tR = 0, onL = false, onR = false, rs = 12345;
      const rnd = () => { rs = (rs * 1103515245 + 12345) & 0x7fffffff; return rs / 0x7fffffff; };
      autoFn = !kind ? null : (w, dt) => {
        if (w.phase === 'ready') { if (w.pull < 0.98) { w.keyP = true; } else SIM.setPlunger(w, false); return; }
        if (w.phase !== 'play') { SIM.setKeys(w, false, false); return; }
        tL -= dt; tR -= dt;
        if (kind === 'masher') { if (tL <= 0) { onL = !onL; tL = 0.06 + rnd() * (onL ? 0.06 : 0.14); } if (tR <= 0) { onR = !onR; tR = 0.06 + rnd() * (onR ? 0.06 : 0.14); } }
        else { const ly = w.y - SIM.ROOMS[w.room].y0; onL = ly > 820 && w.x < 300 && w.vy > -50; onR = ly > 820 && w.x >= 300 && w.vy > -50; }
        SIM.setKeys(w, onL, onR);
      };
      if (kind && world.phase === 'ready') world.keyP = true;
    },
    stats: (reset) => r3d && r3d.stats(reset),
    get measure() { return r3d && r3d.measure; },
    noWords(on) { noWords = !!on; if (r3d) r3d.measure.noWords(on); },
    get intro() { return intro && Object.assign({}, intro); }, startIntro, skipIntro, firstPress, INTRO, get climb() { return Object.assign({}, CLIMB, { im: !!CLIMB.im, tiles: !!CLIMB.tiles }); },
    get drawer() { return { u: drawer.u, to: drawer.to, dragging: !!drawer.drag, bottom: drawerBottom(), halted: halted() }; }, drawerTo,
    set card(v) { card = v; rulesScroll = 0; }, get guideBox() { return guideBox && Object.assign({}, guideBox); }, set rulesScroll(v) { rulesScroll = v; } };
}

// ---------- THE 3D WORLD: start it when its module has arrived ----------
// (2026-12-05: until the 3D has the room on screen with its painting, the world is the plain wash, never the flat table: the
// owner saw the flat drawing come up first on every load. The 3D then fades in over the wash, 0.3 s (at once, reduced motion).
// The flat table draws only when the 3D cannot run: its module (or three.js) fails to load, it fails to start or loses its
// context, or its load stops; see STALL_MS)
function coverAlpha() {
  if (!cover3D) return 0;
  const now = performance.now();
  // (2026-12-05: and not before its shaders are built: render3d draws nothing until then, see its BOOT)
  if (cover3D.shown < 0) { if (r3d.ready !== false && (r3d.painted[world.room] || now - cover3D.t0 > 4000)) { cover3D.shown = now; try { sessionStorage.removeItem(AGAIN); } catch (_) {} gameReady(); } else return 1; }
  const u = REDUCED_MOTION ? 1 : (now - cover3D.shown) / 300;
  if (u >= 1) { cover3D = null; return 0; }
  return 1 - u * u * (3 - 2 * u);
}
// (2026-12-07) the page is told when the table is up (the cover starts to fade), or when the flat table stands in for it: window
// events 'ascent-load' { stage: 'drawn' } and 'game-ready' (Marble's name), once. render3d tells the stages before (build, shaders,
// textures)
let toldReady = false;
function gameReady() { if (toldReady) return; toldReady = true; root.dispatchEvent(new CustomEvent('ascent-load', { detail: { stage: 'drawn', frac: 1 } })); root.dispatchEvent(new Event('game-ready')); }
// (2026-12-07) The 3D table is still coming: built (r3d not yet there) or built and covered while its shaders and pictures
// get ready (cover3D not yet shown). Not on the flat table (?flat=1, no WebGL, or the 3D given up). The start prompt and the
// machine's controls wait for it (drawCard, the key and touch handlers, firstPress)
function loading3D() { return !!(await3D && (!r3d || (cover3D && cover3D.shown < 0))); }
// (2026-12-10, the cover's item 6a) THE 3D GIVEN UP ONLY WHEN IT CANNOT COME, never at a set time. It was given up 30 s after
// this file ran: on the throttled phone (6x CPU, 1.6 Mbps), with the Mac busy, 3 loads of 16 were still building then, so the
// cover lifted onto the flat table, and the build, ending soon after, put the 3D's plain wash over it with no table until
// its shaders were in. Now it is given up when its module or three.js fails to load or to run (the two listeners below), when
// it cannot start (no WebGL 2: start3D's fail), or when the load has STOPPED: nothing new for STALL_MS. New is a file arrived
// (until the module is here), the module arrived, or a step of the build ('ascent-load'). The longest gaps between those in
// 150 measured loads (the phone at 6x CPU and the desktop, first and second visits, the Mac idle to very busy): 5.6 s while
// render3d.js came down, and 4.3 s in the build (the pool tank's step), both with the Mac very busy; 20 s is three and a half
// times the longest. Time with the page hidden does not count (its timers are slowed and it may not draw). Once given up,
// the 3D never comes: a module that arrives later is not started, a build that ends later is thrown away (start3D). Once
// built (r3d) it is not given up here: render3d draws without all its shaders after 25 s (its BOOT), and a lost context is
// drop3D.
const STALL_MS = 20000;
let moved = performance.now();
const move = () => { moved = performance.now(); };
// (2026-12-28, an iPad's first start on a very busy machine: the 3D was lost while its shaders were built, and the whole game was then
// played on the flat table. A load that stops, or a context lost before the table has shown, now loads the page once more by itself,
// straight to the cover's bar; the shaders built the first time are kept, so the second go is quick. Only once: then the flat table)
const AGAIN = 'lacerta.again';
function loadAgain() { try { if (sessionStorage.getItem(AGAIN)) { sessionStorage.removeItem(AGAIN); return false; } sessionStorage.setItem(AGAIN, '1'); if (!sessionStorage.getItem(AGAIN)) return false; } catch (_) { return false; } location.reload(); return true; }
const no3D = (why) => { if (!r3d && await3D) { if (why && loadAgain()) return; await3D = false; if (why && root.console) console.warn('ascent: 3D world off,', why); gameReady(); render(); } };
root.addEventListener('ascent-r3d', move);
root.addEventListener('ascent-load', move);
document.addEventListener('visibilitychange', move);
try { new PerformanceObserver(() => { if (!root.AscentR3D) move(); }).observe({ type: 'resource' }); } catch (_) {}
(function stalled() {
  if (r3d || !await3D) return;
  if (document.hidden || (root.COVER_GATE && root.COVER_GATE.waiting)) move();      // (nor does time waiting for Play)
  else if (performance.now() - moved > STALL_MS) { no3D('its load stopped for ' + STALL_MS / 1000 + ' s'); return; }
  setTimeout(stalled, 1000);
})();
root.addEventListener('error', (e) => { const el = e && e.target; if (el && el.tagName === 'SCRIPT' && /render3d\.js|three-r\d+/.test(el.src || '')) no3D(); }, true);
// (its module arrived but failed as it ran: the error is the window's, from its file or three.js, and AscentR3D was never set)
root.addEventListener('error', (e) => { if (e && !root.AscentR3D && /render3d\.js|three-r\d+/.test(String(e.filename || ''))) no3D(); });
// (2026-12-07, load item 4: the 3D is built a slice at a time, createAsync, the page drawing its cover and taking touches between
// the slices. r3d stays null until the whole table is built, so nothing here ever sees half of it. ?slice=0: built in one go, as
// before; a render3d without createAsync too)
let building3D = false;
function start3D() {
  if (FLAT || !await3D || r3d || building3D || !glCanvas || !root.AscentR3D) return;
  const o = { canvas: glCanvas, SIM, mode: MODE, stage: world.g.stage, reduced: matchMedia('(prefers-reduced-motion: reduce)').matches };
  const fail = () => { building3D = false; r3d = null; await3D = false; glCanvas.style.display = 'none'; gameReady(); };
  if (root.AscentR3D.createAsync && !/[?&]slice=0(&|$)/.test(location.search)) {
    // (its canvas's size, measured hidden, so render3d can size it before the build: see its o.size)
    glCanvas.style.visibility = 'hidden'; glCanvas.style.display = 'block'; o.size = [glCanvas.clientWidth, glCanvas.clientHeight, DPR]; glCanvas.style.display = ''; glCanvas.style.visibility = '';
    // (a build that ends after the 3D was given up, no3D, is thrown away: the flat table stays, see STALL_MS)
    building3D = true; root.AscentR3D.createAsync(o).then((r) => { building3D = false; if (!await3D) { try { r.renderer.dispose(); r.renderer.forceContextLoss(); } catch (_) {} return; } shown3D(r); }, fail); return; }
  let r; try { r = root.AscentR3D.create(o); } catch (e) { fail(); return; }
  shown3D(r);
}
function shown3D(r) {
  r3d = r;
  cover3D = { t0: performance.now(), shown: -1 };
  glCanvas.style.display = 'block';
  glCanvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); if (cover3D && cover3D.shown < 0 && loadAgain()) return; drop3D(); });
  layout(); render();
}
function drop3D(err) {
  if (err && root.console) console.warn('ascent: 3D world off,', err && err.message);
  r3d = null; await3D = false; cover3D = null; if (glCanvas) glCanvas.style.display = 'none'; gameReady();
  layout();
}
root.addEventListener('ascent-r3d', start3D);

// ---------- BOOT ----------
setCanvasVars();
resizeCanvas();
fitFullscreen();
resizeCanvas();
layout();
window.addEventListener('resize', onResize);
window.addEventListener('orientationchange', () => setTimeout(onResize, 100));
window.addEventListener('splash-done', () => { coverGone(); render(); });
window.addEventListener('pagehide', keepBest);
document.addEventListener('visibilitychange', () => { if (document.hidden) keepBest(); });
coverSound();
window.addEventListener('load', onResize);
window.visualViewport?.addEventListener('resize', onResize);
setTimeout(onResize, 0);
setTimeout(onResize, 300);
begin();
if (!(root.COVER_GATE && root.COVER_GATE.waiting)) loadClimb();      // (with the cover's Play still to press, that press fetches it)
start3D();
requestAnimationFrame(frame);
// (2026-12-08) The flat table from the start (?flat=1, or no 3D canvas): nothing is coming, so the page is told the game is ready
// at its first frame, after the table is drawn. Before, await3D was false from the start, so neither fail() nor no3D() ran and
// 'game-ready' never came
if (!await3D) requestAnimationFrame(gameReady);
})(typeof self !== 'undefined' ? self : this);
