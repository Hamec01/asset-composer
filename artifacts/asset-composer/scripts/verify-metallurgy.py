"""Verify exported pixels and lay out unmodified artwork for style comparison."""
from pathlib import Path
from PIL import Image, ImageOps, ImageChops, ImageDraw
import json
root=Path(__file__).resolve().parents[1];out=root/'public/asset-packs/metallurgy-v1'
m=json.loads((out/'manifest.json').read_text(encoding='utf-8'))
checks=0
def check_png(file,size):
    global checks
    im=Image.open(out/file);assert im.mode=='RGBA',(file,im.mode);assert im.size==tuple(size),(file,im.size)
    alpha=im.getchannel('A');assert alpha.getextrema()[1]>0,file
    assert im.getpixel((0,0))[3]==0,file
    checks+=1;return im
for b in m['buildings'].values():check_png(b['file'],b['size'])
for name in m['items']:
    for size in [16,32]:check_png(f'{name}-{size}.png',(size,size))
for name,size in [('wolf_pup',(24,24)),('deer_fawn',(24,32)),('hare_leveret',(16,16)),('bear_cub',(28,28))]:
    r=check_png(name+'-right.png',size);l=check_png(name+'-left.png',size)
    assert ImageChops.difference(ImageOps.mirror(r),l).getbbox() is None
torch=check_png('torch-flame.png',(128,48));frames=[torch.crop((32*f,0,32*(f+1),48)) for f in range(4)]
assert len(set(f.tobytes() for f in frames))==4
assert len(set(f.crop((0,24,32,48)).tobytes() for f in frames))==1,'Torch handle moved'
assert m['torch']['fps']==10 and m['torch']['frames']==4
for name,size in [('light_radial_warm',128),('vfx_smoke_puff',24),('vfx_ember',4)]:
    im=check_png(name+'.png',(size,size))
    if name=='vfx_smoke_puff':assert im.getchannel('A').getextrema()[1]<=153
cold=Image.open(out/'forge_idle.png');hot=Image.open(out/'forge_active.png')
diff=ImageChops.difference(cold,hot).convert('RGB').getbbox();assert diff and diff[0]>50 and diff[1]>40,diff
assert cold.getchannel('A').getbbox()==hot.getchannel('A').getbbox(),'Active state changed building silhouette'

# Same preview width for old/new buildings, same material detail at large scale.
manifest=json.loads((root/'public/asset-packs/settlement-buildings-v1/manifest.json').read_text(encoding='utf-8'))
tannery=manifest['buildings'][0];x,y,w,h=tannery['frames'][2]
old=Image.open(root/'public/asset-packs/settlement-buildings-v1'/tannery['file']).crop((x,y,x+w,y+h))
cards=[('Existing tannery / reference',old),('New forge / candidate',Image.open(out/'forge-idle-editor.png')),('Existing charcoal artwork',Image.open(out/'charcoal_pit_prep-source.png')),('New rack / candidate',Image.open(out/'armory-painted-editor.png'))]
sheet=Image.new('RGBA',(1000,370),'#292c30');draw=ImageDraw.Draw(sheet)
for i,(label,im) in enumerate(cards):
    box=im.getbbox();im=im.crop(box) if box else im
    im=ImageOps.contain(im,(230,285),Image.Resampling.LANCZOS)
    sheet.alpha_composite(im,(i*250+(250-im.width)//2,310-im.height));draw.text((i*250+8,335),label,fill='#eeeeee')
sheet.save(out/'style-comparison.png')
(out/'pixel-validation.json').write_text(json.dumps({'pngChecks':checks,'torchFrames':4,'handleStable':True,'forgeChangeBounds':diff,'juvenileMirrors':4,'gameIntegration':False},indent=2),encoding='utf-8')
print(f'{checks} PNG checks passed; four flame frames; stationary grip; stable forge silhouette; RIGHT/LEFT mirrors verified.')
