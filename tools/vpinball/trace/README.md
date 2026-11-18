# Tracing the owner's drawing into the level

The level in `vpinball/play.js` (between `LEVEL-BEGIN` and `LEVEL-END`) is traced
off the owner's hand drawing of 2026-11-17 (682 x 2000 px; the ball is 25 px). The
drawing is a source asset, so it lives in iCloud, not here:
`Claude Projects/Zamborin/source-assets/vpinball/owner-drawing-2026-11-17.webp`.

Copy it into an empty working folder as `drawing.webp`, then run there, in order:

1. `comps.py .`   labels every shape in the drawing (lines, grey flippers, rings, ball, arrow)
2. `trace.py`     floods the corridor (dashed walls closed by a 3 px dilation), measures each flipper by PCA (pivot = the thick end)
3. `contour.py`   turns the corridor area into wall loops (marching squares, then RDP at 1 px)
4. `genlevel.py`  writes `level.json`, including the ONE patch: a guide from the wall onto each flipper (see its comment)
5. `overlay.py`   draws the trace over the drawing to check it by eye. Always look before using a new trace.

Then paste `level.json` over the `LEVEL` constant in `vpinball/play.js`. Needs numpy and Pillow.
