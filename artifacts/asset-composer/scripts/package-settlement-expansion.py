"""Slice generated five-state atlases and register them without changing old art.

Input: JSON generation manifest (id/name/worldWidth/prompt/source per entry).
Only deterministic sprite extraction and packing; originals remain in sources/.
"""
import json
import shutil
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy.ndimage import label, find_objects, binary_dilation

sys.stdout.reconfigure(encoding='utf-8')
root = Path(__file__).resolve().parents[1]
pack = root/'public/asset-packs/settlement-buildings-v1'
out = pack/'expansion-2026-10-19'
(out/'sources').mkdir(parents=True,exist_ok=True)
generated = json.loads(Path(sys.argv[1]).read_text('utf-8'))
manifest = json.loads((pack/'manifest.json').read_text('utf-8'))
review = Image.new('RGB',(5*250,len(generated)*270),'#30383b')
draw=ImageDraw.Draw(review)
font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',14)
provenance=[]
for row,entry in enumerate(generated):
    source=Path(entry['source'])
    image=Image.open(source).convert('RGBA')
    assert image.getchannel('A').getextrema()[0]==0,entry['id']
    data=np.array(image)
    labels,count=label(data[:,:,3]>64)
    sizes=np.bincount(labels.ravel())
    components=[(i,b) for i,b in enumerate(find_objects(labels),1) if sizes[i]>1000]
    groups={i:[] for i in range(5)}
    for i,b in components:
        cx=(b[1].start+b[1].stop)/2;cy=(b[0].start+b[0].stop)/2
        index=min(2,int(cx/image.width*3))+3*min(1,int(cy/image.height*2))
        assert index<5,(entry['id'],'unexpected content in empty sixth cell',index)
        groups[index].append(i)
    slots={}
    for index,ids in groups.items():
        assert ids,(entry['id'],'missing state',index)
        # Retain original antialiasing around the silhouette, excluding adjacent sprites.
        mask=binary_dilation(np.isin(labels,ids),iterations=4)
        pixels=data.copy();pixels[:,:,3]=np.where(mask,pixels[:,:,3],0)
        isolated=Image.fromarray(pixels)
        sprite=isolated.crop(isolated.getchannel('A').getbbox())
        slots[index]=sprite
    factor=min(1,480/max(s.width for s in slots.values()),480/max(s.height for s in slots.values()))
    atlas=Image.new('RGBA',(1536,1024))
    for index,sprite in slots.items():
        sprite=sprite.resize((round(sprite.width*factor),round(sprite.height*factor)),Image.Resampling.LANCZOS)
        x=index%3*512+(512-sprite.width)//2;y=index//3*512+500-sprite.height
        atlas.alpha_composite(sprite,(x,y))
        preview=sprite.copy();preview.thumbnail((230,225),Image.Resampling.LANCZOS)
        review.paste(preview,(index*250+(250-preview.width)//2,row*270+230-preview.height),preview)
        draw.text((index*250+8,row*270+240),f"{entry['name']} · {manifest['states'][index]}",font=font,fill='white')
    atlas.save(out/f"{entry['id']}.png")
    shutil.copyfile(source,out/'sources'/f"{entry['id']}.png")
    building={'id':entry['id'],'name':entry['name'],'file':f"expansion-2026-10-19/{entry['id']}.png",'scale':entry['worldWidth']/512,
              'frames':[[i%3*512,i//3*512,512,512] for i in range(5)],'gameMapping':entry['id'],'layersReady':False,'interactionReady':False}
    existing=next((b for b in manifest['buildings'] if b['id']==entry['id']),None)
    if existing:
        assert existing['file'].startswith('expansion-2026-10-19/'),('refusing to replace older art',entry['id'])
        existing.update(building)
    else:manifest['buildings'].append(building)
    provenance.append({**entry,'source':f"sources/{entry['id']}.png",'extractionScale':factor})
    print(entry['id'],'five real states, shared scale, transparent 512px cells')
(pack/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n','utf-8')
(out/'prompts.json').write_text(json.dumps({'tool':'built-in image_gen','assets':provenance},ensure_ascii=False,indent=2),'utf-8')
for start in range(0,len(generated),4):
    review.crop((0,start*270,1250,min(len(generated),start+4)*270)).save(out/f'review-{start//4+1}.png')
print(f'{len(generated)} buildings / {len(generated)*5} distinct state sprites registered')
