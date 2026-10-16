"""Register generated fantasy expansion without repainting source pixels.

Usage: python scripts/import-chibi-fantasy.py generation-manifest.json
The manifest maps atlas names to original image paths and records prompts.
"""
from pathlib import Path
import json
import shutil
import sys
from PIL import Image
import numpy as np
from scipy.ndimage import label, find_objects

pack = Path(__file__).resolve().parents[1] / 'public/asset-packs/chibi-tokens-v1'
manifest = json.loads(Path(sys.argv[1]).read_text('utf-8'))
atlases = json.loads((pack / 'atlases.json').read_text('utf-8'))
for name, source in manifest['files'].items():
    image = Image.open(source)
    assert image.mode == 'RGBA', (name, image.mode)
    alpha = image.getchannel('A')
    assert alpha.getextrema() == (0, 255), name
    labels, _ = label(np.array(alpha) > 24)
    sizes = np.bincount(labels.ravel())
    objects = [(s[1].start, s[0].start, s[1].stop, s[0].stop)
               for i, s in enumerate(find_objects(labels), 1) if sizes[i] > 40]
    rects = []
    for row in range(2):
        for col in range(4):
            cell = (round(col * image.width / 4), round(row * image.height / 2),
                    round((col + 1) * image.width / 4), round((row + 1) * image.height / 2))
            # Assign complete connected silhouettes by center: a braid or brim
            # may cross an ideal cell boundary. Never cut it at that boundary.
            parts = [b for b in objects if int((b[0]+b[2])/2*4/image.width) == col
                     and int((b[1]+b[3])/2*2/image.height) == row]
            assert parts, (name, row, col)
            x0, y0 = min(b[0] for b in parts), min(b[1] for b in parts)
            x1, y1 = max(b[2] for b in parts), max(b[3] for b in parts)
            assert x0 > 0 and y0 > 0 and x1 < image.width and y1 < image.height, (name, row, col, 'clipped sprite')
            x0, y0 = max(0, x0-2), max(0, y0-2)
            x1, y1 = min(image.width, x1+2), min(image.height, y1+2)
            rects.append([x0, y0, x1-x0, y1-y0])
    shutil.copyfile(source, pack / f'{name}.png')
    atlases[name] = dict(file=f'{name}.png', width=image.width, height=image.height, rects=rects)
    print(name, image.size, '8 sprites, real alpha, complete silhouettes')
(pack / 'atlases.json').write_text(json.dumps(atlases, ensure_ascii=False, indent=2)+'\n', 'utf-8')
prompt_file = pack / 'fantasy-prompts.json'
saved_prompts = json.loads(prompt_file.read_text('utf-8')).get('prompts', {}) if prompt_file.exists() else {}
saved_prompts.update(manifest['prompts'])
prompt_file.write_text(json.dumps(dict(tool='built-in image_gen', prompts=saved_prompts), ensure_ascii=False, indent=2)+'\n', 'utf-8')
