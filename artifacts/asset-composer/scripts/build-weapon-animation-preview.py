"""Assemble a timed overview from exported frames without repainting artwork."""
from pathlib import Path
import json
from PIL import Image, ImageDraw, ImageFont

pack = Path(__file__).resolve().parents[1] / 'public/asset-packs/chibi-tokens-v1'
bindings = json.loads((pack / 'weapon-animations.json').read_text('utf-8'))
modules = {m['id']: m for m in json.loads((pack / 'modules.json').read_text('utf-8'))}
font = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 14)
small = ImageFont.truetype('C:/Windows/Fonts/arial.ttf', 12)
cell, card_height, cols = 192, 226, 6
sources = []
for item, motion in bindings.items():
    stem = pack / 'combat-v2' / f'{motion}-right-sprites'
    data = json.loads(stem.with_suffix('.json').read_text('utf-8'))
    sources.append((item, motion, data, Image.open(stem.with_suffix('.png')).convert('RGBA')))

frames = []
for time in range(0, 2240, 80):
    canvas = Image.new('RGB', (cols * cell, ((len(sources)+cols-1)//cols) * card_height), '#272a30')
    draw = ImageDraw.Draw(canvas)
    for i, (item, motion, data, atlas) in enumerate(sources):
        x, y = (i % cols)*cell, (i // cols)*card_height
        draw.rectangle((x+1,y+1,x+cell-2,y+card_height-2), fill='#30343a')
        t = min(time, data['durationMs'])
        f = min(data['frames'], key=lambda f: abs(f['timeMs']-t))
        crop = atlas.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h']))
        display_size = max(1, round(cell * min(1, data['camera']['size'] / 500)))
        crop.thumbnail((display_size, display_size), Image.Resampling.LANCZOS)
        canvas.paste(crop, (x+(cell-crop.width)//2,y+20+(cell-crop.height)//2), crop)
        name = modules[item]['name']
        while draw.textlength(name, font=font) > cell-12:
            name = name[:-2] + '…'
        draw.text((x+6,y+6),name,font=font,fill='#f2dfb6')
        draw.text((x+6,y+207),f"{data['durationMs']} мс · RIGHT",font=small,fill='#afbac5')
    frames.append(canvas)
frames[0].save(pack/'weapon-animations-preview.gif',save_all=True,append_images=frames[1:],duration=80,loop=0,optimize=False)
frames[10].save(pack/'weapon-animations-preview.png')
print(f'{len(sources)} weapon animations: GIF and still overview')
