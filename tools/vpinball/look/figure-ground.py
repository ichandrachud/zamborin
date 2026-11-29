# THE FIGURE/GROUND CHECK's measure (figure-ground.mjs renders the frames). On the frame as played. The parts' mask: where 'parts' differs from 'paint'. Then:
#   brighter%  : the share of the painting at least as bright as the parts' median (luminance). Equal prominence: ~50%.
#   Ylift      : the parts' mean luminance over the painting's.
#   detail     : the painting's mean local contrast (|log Y - its blur|, 3 px) over the parts' (lower: the painting quieter).
#   salience%  : the share of all local contrast + colour difference that lands on the parts, over their share of the area
#                (1.0: they draw the eye no more than the painting does, pixel for pixel).
import sys, json, os
import numpy as np
from PIL import Image, ImageFilter
OUT = sys.argv[1]; boxes = json.load(open(os.path.join(OUT, sys.argv[2])))
def lin(c): c = c / 255.0; return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
def load(p, b): x0, y0, x1, y1 = b; return np.asarray(Image.open(p).convert('RGB')).astype(np.float64)[y0:y1, x0:x1]
def blur(a, r):
    # a box blur of radius r (numpy, cumulative sums, edges clamped)
    p = np.pad(a, r + 1, mode='edge'); c = p.cumsum(0).cumsum(1); k = 2 * r + 1
    s = c[k:, k:] - c[:-k, k:] - c[k:, :-k] + c[:-k, :-k]
    return s[:a.shape[0], :a.shape[1]] / (k * k)
#   edge/clutter: local contrast (|log Y - its 3 px blur|) in a band 2 px either side of the parts' outlines, over the same
#                in the painting 5 px or more from any part: how much the parts' edges stand out of the painting's own
#                busyness. The one that does not care whether a part is light or dark.
#   bright75%   : the share of the painting at least as bright as the parts' bright quarter (their 75th percentile)
print('%-26s %6s %9s %6s %7s %9s %8s %9s' % ('room', 'parts', 'brighter%', 'Ylift', 'detail', 'salience', 'edge/clt', 'bright75%'))
for name, b in sorted(boxes.items()):
    A = load(os.path.join(OUT, name + '.png'), b); P = load(os.path.join(OUT, name + '.paint.png'), b); Q = load(os.path.join(OUT, name + '.parts.png'), b)
    d = np.abs(Q - P).max(axis=2); m = d > 24
    m = blur(m.astype(np.float64), 1) > 0.5          # close up speckle
    r, g, bb = lin(A[..., 0]), lin(A[..., 1]), lin(A[..., 2]); Y = 0.2126 * r + 0.7152 * g + 0.0722 * bb
    lY = np.log(Y + 0.01); det = np.abs(lY - blur(lY, 3))
    Lab_a = A[..., 0] - A[..., 1]; Lab_b = 0.5 * (A[..., 0] + A[..., 1]) - A[..., 2]
    col = np.hypot(Lab_a - blur(Lab_a, 6), Lab_b - blur(Lab_b, 6)) / 255.0
    sal = det + col
    part, paint = m, ~m
    if part.sum() < 50: print(name, 'no parts found'); continue
    med = np.median(Y[part])
    mf = m.astype(np.float64); near = blur(mf, 2); far = blur(mf, 5)
    band = (near > 0.02) & (near < 0.98); interior = (~m) & (far < 0.001)
    p75 = np.percentile(Y[part], 75)
    print('%-26s %5.0f%% %8.0f%% %6.2f %7.2f %9.2f %8.2f %8.0f%%' % (name, 100 * part.mean(), 100 * (Y[paint] >= med).mean(), Y[part].mean() / Y[paint].mean(), det[paint].mean() / det[part].mean(), (sal[part].sum() / sal.sum()) / part.mean(), det[band].mean() / det[interior].mean(), 100 * (Y[paint] >= p75).mean()))
    Image.fromarray((m * 255).astype(np.uint8)).save(os.path.join(OUT, name + '.mask.png'))
