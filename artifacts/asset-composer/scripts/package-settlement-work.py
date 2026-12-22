"""Pack imagegen mechanism cells with one shared coordinate transform."""
import json, shutil, sys
from pathlib import Path
import numpy as np
from scipy.ndimage import label, find_objects, binary_dilation
from PIL import Image, ImageDraw, ImageFont
sys.stdout.reconfigure(encoding='utf-8')
root=Path(__file__).resolve().parents[1]
pack=root/'public/asset-packs/settlement-buildings-v1'
out=pack/'work-2026-10-19'
(out/'sources').mkdir(parents=True,exist_ok=True)
entries=json.loads(Path(sys.argv[1]).read_text('utf-8'))
review=Image.new('RGB',(1200,len(entries)*230),'#30383b')
draw=ImageDraw.Draw(review);font=ImageFont.truetype('C:/Windows/Fonts/arial.ttf',14)
provenance=[]
for row,e in enumerate(entries):
    source=Image.open(e['source']).convert('RGBA')
    assert source.size==(1536,1024),source.size
    data=np.array(source);labels,n=label(data[:,:,3]>64);sizes=np.bincount(labels.ravel())
    groups={i:[] for i in range(6)}
    for i,b in enumerate(find_objects(labels),1):
        if sizes[i]<500:continue
        cx=(b[1].start+b[1].stop)/2;cy=(b[0].start+b[0].stop)/2
        index=min(2,int(cx/512))+3*min(1,int(cy/512))
        groups[index].append(i)
    sprites=[]
    for i,ids in groups.items():
        assert ids,(e['id'],i)
        mask=binary_dilation(np.isin(labels,ids),iterations=4)
        pixels=data.copy();pixels[:,:,3]=np.where(mask,pixels[:,:,3],0)
        isolated=Image.fromarray(pixels);box=isolated.getchannel('A').getbbox()
        sprites.append((isolated.crop(box),(box[0]-i%3*512,box[1]-i//3*512)))
    # Register every frame by the stationary footing, never by the moving load.
    registered=[]
    for im,pos in sprites:
        a=np.array(im.getchannel('A'))
        band=a[int(im.height*.75):,:]>64
        ys,xs=np.where(band)
        anchor=(pos[0]+(int(xs.min())+int(xs.max()))/2,pos[1]+im.height)
        if not registered:reference=anchor
        registered.append((im,(pos[0]+reference[0]-anchor[0],pos[1]+reference[1]-anchor[1])))
    sprites=registered
    x0=min(pos[0] for im,pos in sprites);y0=min(pos[1] for im,pos in sprites)
    x1=max(pos[0]+im.width for im,pos in sprites);y1=max(pos[1]+im.height for im,pos in sprites)
    factor=min(480/(x1-x0),480/(y1-y0),1)
    dx=(512-(x1-x0)*factor)/2;dy=500-(y1-y0)*factor
    atlas=Image.new('RGBA',(1536,1024))
    for i,(im,pos) in enumerate(sprites):
        im=im.resize((round(im.width*factor),round(im.height*factor)),Image.Resampling.LANCZOS)
        atlas.alpha_composite(im,(i%3*512+round(dx+(pos[0]-x0)*factor),i//3*512+round(dy+(pos[1]-y0)*factor)))
        cell=atlas.crop((i%3*512,i//3*512,i%3*512+512,i//3*512+512)).resize((200,200),Image.Resampling.LANCZOS)
        review.paste(cell,(i*200,row*230),cell)
        draw.text((i*200+4,row*230+205),e['id']+' '+('idle' if i==0 else str(i)),font=font,fill='white')
    atlas.save(out/(e['id']+'.png'))
    shutil.copyfile(e['source'],out/'sources'/(e['id']+'.png'))
    provenance.append({**e,'source':'sources/'+e['id']+'.png','sharedTransform':{'scale':factor,'sourceUnion':[x0,y0,x1,y1],'offset':[dx,dy]}})
    print(e['id'], '6 frames, common transform')
review.save(out/'review.png')
(out/'prompts.json').write_text(json.dumps({'tool':'built-in image_gen','assets':provenance},ensure_ascii=False,indent=2),'utf-8')
