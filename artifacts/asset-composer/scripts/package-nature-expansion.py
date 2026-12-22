"""Measure original generated PNGs; package without rewriting their pixels."""
import hashlib
import json
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public/asset-packs/nature-expansion-v1'
SIZES = {'trees': (560, 2.8, .28), 'bushes': (145, 1.1, 0), 'props': (95, .85, 0), 'mountains': (820, 12, 2.2)}

def main():
    subprocess.run(['node', str(Path(__file__).with_name('package-nature-animations.mjs'))], check=True)
    specs = json.loads((ROOT / 'specs.json').read_text(encoding='utf-8'))
    assert len(specs) == 60 and len({s[0] for s in specs}) == 60
    assets = []
    for key, name, group, subject in specs:
        file = ROOT / f'{key}.png'
        with Image.open(file) as image:
            assert image.mode == 'RGBA', f'No alpha: {file}'
            alpha = image.getchannel('A')
            minimum, maximum = alpha.getextrema()
            assert minimum == 0 and maximum >= 240, f'Invalid transparency: {file}'
            bbox = alpha.point(lambda a: 255 if a >= 16 else 0).getbbox()
            assert bbox, f'Empty sprite: {file}'
            x, y, right, bottom = bbox
            height, world_width, radius = SIZES[group]
            assets.append(dict(id=f'nature_v1_{key}', name=name, group=group, file=file.name,
                imageWidth=image.width, imageHeight=image.height, sourceRect=[x,y,right-x,bottom-y],
                pivot=[(right-x)/2,bottom-y], composerHeight=height, worldWidth=world_width,
                propKind='tree' if group == 'trees' else 'mountain' if group == 'mountains' else 'rock',
                collisionRadius=radius, sha256=hashlib.sha256(file.read_bytes()).hexdigest(),
                touchesCanvasEdge=x == 0 or y == 0 or right == image.width or bottom == image.height))
    manifest = dict(schemaVersion=1, id='nature-expansion-v1', name='THE END · Природа · 60',
        generator='built-in image_gen', assets=assets,
        notes=['Original PNG bytes preserved. Source rectangles measured from alpha >=16.',
               'Static props. No growth, harvesting or resource mechanics are added.',
               'Bushes, flowers and small props use the engine rock placement kind with zero collision.',
               'Mountain massifs are independent props, not seamless terrain tiles.'])
    (ROOT/'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    with ZipFile(ROOT/'nature-expansion-v1.zip', 'w', ZIP_DEFLATED) as archive:
        for file in sorted(ROOT.iterdir()):
            if file.is_file() and file.suffix != '.zip': archive.write(file, file.name)
    print(f'Packaged {len(assets)} sprites. Edge review: {[a["id"] for a in assets if a["touchesCanvasEdge"]]}')

if __name__ == '__main__': main()
