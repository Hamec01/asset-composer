"""Art production only: reuse existing paintings, crop source cells and export sizes.
No tests, game writes, source painting changes or runtime integration.
"""
from pathlib import Path
from PIL import Image, ImageOps
import json

root=Path(__file__).resolve().parents[1]
packs=root/'public/asset-packs';out=packs/'metallurgy-v1/painted'
(out/'icons').mkdir(parents=True,exist_ok=True)
atlas=json.loads((packs/'chibi-tokens-v1/atlases.json').read_text(encoding='utf-8'))
regions=json.loads((packs/'forestry-buildings-v1/regions.json').read_text(encoding='utf-8'))
reuse={}
for item,sheet,index in [('iron_pickaxe','work_tools',0),('short_sword','swords_fantasy',0),('reinforced_spear','weapons',1),('reinforced_shield','weapons',6),('bellows','work_tools',10)]:
    x,y,w,h=atlas[sheet]['rects'][index]
    Image.open(packs/'chibi-tokens-v1'/atlas[sheet]['file']).crop((x,y,x+w,y+h)).save(out/f'{item}-reused.png')
    reuse[item]={'pack':'chibi-tokens-v1','atlas':sheet,'index':index,'sourceRect':[x,y,w,h]}
x,y,w,h=regions['materials']['frames'][12]
Image.open(packs/'forestry-buildings-v1/materials.png').crop((x,y,x+w,y+h)).save(out/'charcoal-reused.png')
reuse['charcoal']={'pack':'forestry-buildings-v1','atlas':'materials','index':12,'sourceRect':[x,y,w,h]}
(out/'reuse-map.json').write_text(json.dumps(reuse,indent=2),encoding='utf-8')

source=Image.open(out/'painted-three-source.png').convert('RGBA')
for i,name in enumerate(['torch','pickaxe','iron_ingot']):
    crop=source.crop((round(i*source.width/3),0,round((i+1)*source.width/3),source.height))
    crop.save(out/f'{name}-painted.png')
for name in ['torch','pickaxe','iron_pickaxe','short_sword','reinforced_spear','reinforced_shield','charcoal','iron_ingot']:
    source=out/f'{name}-reused.png' if name in reuse else out/f'{name}-painted.png'
    im=Image.open(source).convert('RGBA');box=im.getbbox()
    im=im.crop(box) if box else im
    im.save(out/'icons'/f'{name}-source.png')
    for size in [16,32,128]:
        fitted=ImageOps.contain(im,(size-2,size-2),Image.Resampling.LANCZOS)
        canvas=Image.new('RGBA',(size,size));canvas.alpha_composite(fitted,((size-fitted.width)//2,(size-fitted.height)//2))
        canvas.save(out/'icons'/f'{name}-{size}.png')

# Existing smoke atlas stays the source of truth; no new smoke is painted.
smoke=Image.open(packs/'forestry-buildings-v1/smoke.png').convert('RGBA')
canvas=Image.new('RGBA',(96,24))
for i in range(4):
    tile=smoke.crop((round(i*smoke.width/4),0,round((i+1)*smoke.width/4),round(smoke.height/2)))
    tile=tile.resize((24,24),Image.Resampling.LANCZOS);canvas.alpha_composite(tile,(24*i,0))
canvas.save(out/'smoke-light-reused.png')
if (out/'charcoal-rake-source.png').exists():
    im=Image.open(out/'charcoal-rake-source.png').convert('RGBA');box=im.getbbox();im=im.crop(box) if box else im
    fitted=ImageOps.contain(im,(120,184),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(128,192));canvas.alpha_composite(fitted,((128-fitted.width)//2,188-fitted.height));canvas.save(out/'charcoal-rake-128x192.png')
manifest={'status':'art-production-awaiting-other-agent-validation','integration':False,'testsRunThisStage':False,'icons':{name:{'file':f'icons/{name}-32.png','small':f'icons/{name}-16.png','source':f'icons/{name}-source.png','origin':'reused' if name in reuse else 'existing draft refined'} for name in ['torch','pickaxe','iron_pickaxe','short_sword','reinforced_spear','reinforced_shield','charcoal','iron_ingot']},'reuse':reuse,'smoke':{'file':'smoke-light-reused.png','frameSize':[24,24],'frames':4,'fps':5,'loop':True,'source':'forestry-buildings-v1/smoke.png','sourceGrid':[4,2],'sourceRow':0},'bindings':{'iron_ingot':'metal'},'bindingPolicy':'Other art IDs must be resolved against current EquipmentDB by the integrating agent.'}
manifest['newTools']={'charcoal_rake':{'file':'charcoal-rake-128x192.png','source':'charcoal-rake-source.png','canvas':[128,192],'proposedGrip':[64,146],'canonicalMotion':'scythe_harvest','semanticAction':'rake_charcoal','note':'New art only. Grip, orientation and runtime tool registration delegated.'}}
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print('Prepared painted icon sources from existing art plus three refined drafts. No tests or integration run.')
