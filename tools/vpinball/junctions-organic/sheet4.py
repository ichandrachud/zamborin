# The v4 sheet (junction-organic, 2026-12-11): the way up as a channel, two options, shut / open / phone shut, the arrival,
# the cold reader's answers word for word. python3 sheet4.py <renders> <notes.json> <out.jpg>
import json, sys, textwrap
from PIL import Image, ImageDraw, ImageFont
R, N, OUT = sys.argv[1], json.load(open(sys.argv[2])), sys.argv[3]
F = lambda s, b=False: ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial Bold.ttf' if b else '/System/Library/Fonts/Supplemental/Arial.ttf', s)
PW = 520
def cam(name, box=(0, 0, 780, 1328)): im = Image.open(f'{R}/{name}').convert('RGB').crop(box); return im.resize((PW, int(PW * im.size[1] / im.size[0])))
rows = []
for opt in N['options']:
    ims = [(cam(f'j0-organic-{opt["key"]}shut.png'), 'shut'), (cam(f'j0-organic-{opt["key"]}open.png'), 'open (the gym done)'), (cam(f'j0-organic-{opt["key"]}phoneshut-phone.png', (0, 90, 780, 1560)), 'phone, shut (the cold reader\'s picture)')]
    rows.append((opt, ims))
W = 40 + 3 * (PW + 30) + 980; H = 120 + sum(max(i[0].size[1] for i in r[1]) + 120 for r in rows) + 820
sh = Image.new('RGB', (W, H), (247, 244, 236)); d = ImageDraw.Draw(sh)
d.text((40, 30), N['title'], font=F(46, True), fill=(30, 30, 40))
y = 120
for opt, ims in rows:
    d.text((40, y), opt['name'], font=F(36, True), fill=(160, 40, 30) if opt.get('pick') else (30, 30, 40)); y += 56
    x = 40; hmax = 0
    for im, cap in ims: sh.paste(im, (x, y)); d.text((x, y + im.size[1] + 8), cap, font=F(24), fill=(60, 60, 70)); x += PW + 30; hmax = max(hmax, im.size[1])
    ty = y
    for para in opt['notes']:
        for line in textwrap.wrap(para, 62): d.text((x, ty), line, font=F(25), fill=(30, 30, 40)); ty += 32
        ty += 14
    y += hmax + 64
# the arrival and the cold readers
arr = Image.open(f'{R}/j1-organic-arrive.png').convert('RGB').crop((0, 250, 780, 1050)).resize((PW, int(PW * 800 / 780)))
sh.paste(arr, (40, y))
for k, line in enumerate(textwrap.wrap(N['arrivalCap'], 40)): d.text((40, y + arr.size[1] + 8 + 30 * k), line, font=F(24), fill=(60, 60, 70))
tx, ty = 40 + PW + 40, y
d.text((tx, ty), 'THE COLD READER (a fresh agent, no explanation, the phone shut picture only), word for word:', font=F(28, True), fill=(30, 30, 40)); ty += 46
for c in N['cold']:
    d.text((tx, ty), c['who'], font=F(25, True), fill=(160, 40, 30) if c['pass'] else (90, 90, 100)); ty += 34
    for line in textwrap.wrap(c['said'], 150): d.text((tx + 20, ty), line, font=F(22), fill=(40, 40, 50)); ty += 28
    ty += 12
sh = sh.crop((0, 0, W, max(ty, y + arr.size[1] + 60) + 30))
sh.save(OUT, quality=88); print(sh.size)
