from pathlib import Path
from math import hypot
from PIL import Image, ImageDraw

p = Path(__file__).resolve().parents[1]
icons = p / 'src-tauri' / 'icons'
previews = p / 'public' / 'previews'
sizes = (1024,512,256,128,64,48,32,24,16)

source = Image.open(icons / 'studio-planet.png').convert('RGBA')
master = Image.new('RGBA', (1024,1024))
shape = Image.new('L',master.size)
ImageDraw.Draw(shape).rounded_rectangle((38,38,986,986),radius=226,fill=255)
pixels=[]
for y in range(1024):
    for x in range(1024):
        blue=max(0,1-hypot((x-395)*.88,y-340)/730)
        amber=max(0,1-hypot(x-208,y-183)/510)
        pixels.append((int(7+blue*16+amber*8),int(12+blue*25+amber*4),int(23+blue*43),255))
master.putdata(pixels)
master.putalpha(shape)
ImageDraw.Draw(master).rounded_rectangle((44,44,980,980),radius=220,outline=(88,118,159,118),width=4)
source = source.resize((932,932),Image.Resampling.LANCZOS)
master.alpha_composite(source,(46,46))
for size in sizes:
    master.resize((size,size), Image.Resampling.LANCZOS).save(icons / f'{size}.png')
master.save(icons / 'icon.ico',sizes=[(s,s) for s in sizes if s<=256])
master.resize((256,256),Image.Resampling.LANCZOS).save(previews / 'app-icon.png')
for file in previews.glob('*.png'):
    if file.name == 'app-icon.png':
        continue
    with Image.open(file) as image:
        image.save(file.with_suffix('.webp'),quality=90,method=6)
    file.unlink()

