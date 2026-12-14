from pathlib import Path
from math import sin, pi
from random import Random
from PIL import Image, ImageDraw
import wave, struct

root = Path(__file__).resolve().parents[1]
textures = root / 'public' / 'textures'
audio = root / 'public' / 'audio'
icons = root / 'src-tauri' / 'icons'
for folder in (textures, audio, icons):
    folder.mkdir(parents=True, exist_ok=True)

random = Random(104)
tile = Image.new('L', (256, 256))
tile.putdata([max(0, min(255, round(random.gauss(127, 36)))) for _ in range(256**2)])
tile.save(textures / 'regolith-grain.png')

# Seamless, quiet chord bed synthesized from integral cycle counts.
rate, seconds = 22050, 8
samples = []
for i in range(rate*seconds):
    t = i/rate
    swell = .72+.14*sin(2*pi*t/seconds)+.1*sin(4*pi*t/seconds)
    value = sum(sin(2*pi*f*t+phase)*gain for f, phase, gain in [(41.25,0,.31),(61.875,1,.20),(82.5,2,.14),(123.75,.4,.075),(165,1.1,.045)])
    samples.append(round(32000*.15*swell*value))
with wave.open(str(audio / 'orbital-bed.wav'),'wb') as stream:
    stream.setparams((1,2,rate,0,'NONE','not compressed'))
    stream.writeframes(struct.pack('<'+'h'*len(samples),*samples))

# Compact high-contrast tray variant. The main icon is captured in WebGL.
tray=Image.new('RGBA',(96,96))
d=ImageDraw.Draw(tray)
d.ellipse((27,27,69,69), fill='#172f55', outline='#9ac7ff', width=6)
d.ellipse((4,34,92,62), outline='#b5d5ff', width=5)
tray=tray.rotate(30, resample=Image.Resampling.BICUBIC)
tray.save(icons / 'tray.png')