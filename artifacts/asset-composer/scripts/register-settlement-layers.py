"""Register unchanged generated PNGs. Never resample or modify source artwork."""
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public/asset-packs/settlement-buildings-v1'
manifest = json.loads((ROOT / 'manifest.json').read_text(encoding='utf-8'))
entries = []
roof_offsets = {'tannery': [0, 55], 'seed_store': [0, -120], 'foraging_post': [0, -30], 'quern_house': [0, 145], 'bakery': [0, -40]}
floors = {
    'tannery': [[250,580],[490,670],[250,815],[15,675]],
    'seed_store': [[240,460],[455,570],[280,700],[60,580]],
    'great_lodge': [[390,400],[540,490],[245,700],[35,585]],
    'foraging_post': [[200,570],[470,675],[280,790],[45,680]],
    'hunting_camp': [[235,500],[480,650],[260,800],[30,660]],
    'quern_house': [[225,570],[470,690],[280,850],[40,700]],
    'bakery': [[230,465],[480,580],[290,725],[50,595]],
}
for b in manifest['buildings']:
    file = f"{b['id']}-layers{'-v2' if b['id'] in ['great_lodge','bakery'] else ''}.png"
    image = Image.open(ROOT / file)
    assert image.size == (1536, 1024)
    alpha = image.getchannel('A')
    boxes = []
    for col in range(3):
        # Exclude the generated column separators; preserve original PNG unchanged.
        box = alpha.crop((col * 512 + 4, 150, col * 512 + 508, 950)).point(lambda a: 255 if a > 30 else 0).getbbox()
        x0, y0, x1, y1 = box
        boxes.append([max(4, x0 + 2), max(150, y0 + 148), min(508, x1 + 6), min(950, y1 + 152)])
    if b['id'] in ['great_lodge','bakery']:
        dividers = [0,580,1034,1536] if b['id']=='great_lodge' else [0,570,990,1536]
        boxes = []
        for i in range(3):
            lo,hi=dividers[i:i+2]
            x0,y0,x1,y1=alpha.crop((lo,150,hi,950)).point(lambda a:255 if a>30 else 0).getbbox()
            boxes.append([max(lo,x0+lo-2)-i*512,max(150,y0+148),min(hi,x1+lo+2)-i*512,min(950,y1+152)])
    if b['id']=='great_lodge':
        boxes[0][2]=560  # exclude detached grass from the adjacent column
        boxes[2][0]=18   # exclude a detached wall fleck; atlas x=1042
    if b['id']=='foraging_post':
        boxes[1]=[23,565,497,815]  # the two near posts, excluding adjacent sprites
    base = boxes[0]
    ground = [(base[0] + base[2]) / 2, base[3]]
    scale = b['scale'] * b['frames'][2][2] / (base[2] - base[0])
    layers = []
    for i, role in enumerate(['back', 'front', 'roof']):
        x0, y0, x1, y1 = boxes[i]
        dx, dy = [0, 0]
        if role == 'front':
            dx, dy = -12, ground[1] - y1
        if role == 'roof':
            dx, dy = roof_offsets.get(b['id'], [0, 0])
        layers.append({'id': role, 'sourceRect': [i * 512 + x0, y0, x1 - x0, y1 - y0],
                       'position': [(x0 - ground[0] + dx) * scale, (y0 - ground[1] + dy) * scale],
                       'scale': scale})
    polygon=[[(x-ground[0])*scale,(y-ground[1])*scale] for x,y in floors[b['id']]]
    work=[sum(p[i] for p in polygon)/4 for i in range(2)]
    entry=[(polygon[2][i]+polygon[3][i])/2 for i in range(2)]
    entries.append({'id': b['id'], 'file': file, 'atlasSize': list(image.size),
                    'state': 'complete', 'groundPivot': [0, 0], 'layers': layers,
                    'interior': {'entry': entry, 'work': work, 'floorPolygon': polygon}})
    b['layerFile'] = 'layers.json'
    b['layerStates'] = ['complete']
    b['layersReady'] = True
    # Art layers do not certify navigation or simulation interactions.

(ROOT / 'layers.json').write_text(json.dumps({'version': 1, 'units': 'composer', 'buildings': entries}, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
(ROOT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
print('Registered', len(entries), 'layered complete-state buildings')
