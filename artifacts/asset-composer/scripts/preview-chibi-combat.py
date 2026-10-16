"""Build animated previews and stage-by-stage review contact sheets from exports."""
from pathlib import Path
import json
import sys
from PIL import Image, ImageDraw

pack = Path(__file__).resolve().parents[1] / 'public/asset-packs/chibi-tokens-v1'
out = pack / (sys.argv[1] if len(sys.argv)>1 else 'combat-v2')
reports = sorted(out.glob('*-review.json'))
for report in reports:
    name = report.name.removesuffix('-review.json')
    for facing in ['right', 'left']:
        meta = json.loads((out / f'{name}-{facing}-sprites.json').read_text('utf-8'))
        sheet = Image.open(out / f'{name}-{facing}-sprites.png').convert('RGBA')
        frames = [sheet.crop((f['x'],f['y'],f['x']+f['w'],f['y']+f['h'])) for f in meta['frames']]
        frames[0].save(out / f'{name}-{facing}.webp', save_all=True, append_images=frames[1:]+[frames[-1]]*7,
                       duration=round(1000/meta['fps']), loop=0, lossless=True)

# Every pose remains visible. Separate mode and facing rather than shrinking all
# four diagnostics into one illegible thumbnail.
for facing in ['right', 'left']:
    for column, mode in enumerate(['normal','rig','depth','skeleton']):
        contact = Image.new('RGB', (1200, len(reports)*230), '#252729')
        draw = ImageDraw.Draw(contact)
        for row, report in enumerate(reports):
            name = report.name.removesuffix('-review.json')
            source = Image.open(out / f'{name}-{facing}.png')
            scale = source.width / 1280
            draw.text((10, row*230+5), f'{name} / {facing} / {mode}', fill='#ead9b7')
            for phase in range(6):
                x, y = column*320*scale, (72+phase*356)*scale
                tile = source.crop((round(x),round(y),round(x+320*scale),round(y+320*scale)))
                tile = tile.resize((200,200), Image.Resampling.LANCZOS)
                contact.paste(tile, (phase*200,row*230+25))
        contact.save(out / f'acceptance-{mode}-{facing}.png')
print(f'{len(reports)} clips: animated previews and eight acceptance contact sheets')
