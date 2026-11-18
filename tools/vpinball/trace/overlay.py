import json, math
from PIL import Image, ImageDraw
im=Image.open('drawing.webp').convert('RGB'); S=2
im=im.resize((im.width*S,im.height*S)); d=ImageDraw.Draw(im)
loops=json.load(open('loops.json')); fl=json.load(open('flippers.json'))['flippers']
for o in loops:
    p=[(x*S,y*S) for x,y in o['pts']]; d.line(p+[p[0]],fill=(230,0,0),width=1)
    for x,y in p: d.ellipse((x-2,y-2,x+2,y+2),fill=(230,0,0))
for f in fl:
    for (x,y,r) in ((f['px'],f['py'],f['r1']),(f['tx'],f['ty'],f['r2'])):
        d.ellipse(((x-r)*S,(y-r)*S,(x+r)*S,(y+r)*S),outline=(0,80,255),width=2)
    d.line((f['px']*S,f['py']*S,f['tx']*S,f['ty']*S),fill=(0,80,255),width=2)
for (x,y) in [(165.5,1406),(228.5,1453.5),(220,1726),(169,1751)]:
    d.ellipse(((x-24)*S,(y-24)*S,(x+24)*S,(y+24)*S),outline=(0,170,0),width=2)
for k,(y0,y1) in enumerate([(80,720),(700,1340),(1320,1960)]):
    im.crop((0,y0*S,682*S,y1*S)).resize((682,640)).save(f'ov{k}.png')
