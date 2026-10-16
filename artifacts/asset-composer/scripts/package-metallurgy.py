"""Technical slicing, frame packing and copies; original paintings remain intact."""
from pathlib import Path
from PIL import Image, ImageOps
import json, sys, zipfile

root=Path(__file__).resolve().parents[1]
out=root/'public/asset-packs/metallurgy-v1';out.mkdir(exist_ok=True)

# Never crop states independently: both forge images share the original camera.
for name in ['forge-idle','forge-construction']:
    im=ImageOps.contain(Image.open(out/f'{name}-source.png').convert('RGBA'),(496,496),Image.Resampling.LANCZOS)
    canvas=Image.new('RGBA',(512,512));canvas.alpha_composite(im,((512-im.width)//2,504-im.height));canvas.save(out/f'{name}-editor.png')
im=ImageOps.contain(Image.open(out/'armory-painted-v2-source.png').convert('RGBA'),(496,552),Image.Resampling.LANCZOS)
canvas=Image.new('RGBA',(512,576));canvas.alpha_composite(im,((512-im.width)//2,568-im.height));canvas.save(out/'armory-painted-editor.png')
def transparent_fit(im,size,margin=2):
    im=im.convert('RGBA');box=im.getbbox()
    if box: im=im.crop(box)
    im=ImageOps.contain(im,(size[0]-margin*2,size[1]-margin*2),Image.Resampling.LANCZOS)
    result=Image.new('RGBA',size);result.alpha_composite(im,((size[0]-im.width)//2,size[1]-margin-im.height));return result

coal=Image.open(root/'public/asset-packs/forestry-buildings-v1/charcoal-production-v2.png')
for key,index in [('empty',0),('prep',1),('burning',2),('ready',4)]:
    tile=coal.crop((index%3*512,index//3*512,index%3*512+512,index//3*512+512)).convert('RGBA')
    tile.putalpha(tile.getchannel('A').point(lambda a:0 if a<4 else a))
    tile.save(out/f'charcoal_pit_{key}-source.png');transparent_fit(tile,(64,64)).save(out/f'charcoal_pit_{key}.png')
for animal,size in [('wolf_pup',(24,24)),('deer_fawn',(24,32)),('hare_leveret',(16,16)),('bear_cub',(28,28))]:
    im=Image.open(Path('E:/Planetki/assets/animals')/f'{animal}.png')
    transparent_fit(im,(128,128),4).save(out/f'{animal}-source.png')
    right=transparent_fit(im,size);right.save(out/f'{animal}-right.png');ImageOps.mirror(right).save(out/f'{animal}-left.png')
if '--prepare' in sys.argv:
    print('Normalized painting canvases, existing coal states and juvenile sources.');sys.exit(0)
for id in ['torch','pickaxe','iron_pickaxe','short_sword','reinforced_spear','reinforced_shield','charcoal','iron_ingot']:
    im=Image.open(out/f'{id}-128.png')
    for size in [16,32]: transparent_fit(im,(size,size),1).save(out/f'{id}-{size}.png')

buildings={}
for id,size,width in [('forge_idle',(96,96),40),('forge_construction',(96,96),40),('forge_active',(96,96),40),('armory_rack_empty',(32,48),12),('armory_rack_spears',(32,48),12),('armory_rack_full',(32,48),12)]:
    if id.startswith('forge_'):
        source=out/(id.replace('_','-')+'-editor.png')
        if source.exists():
            Image.open(source).resize(size,Image.Resampling.LANCZOS).save(out/f'{id}.png')
            buildings[id]={'file':f'{id}.png','size':size,'worldWidth':width,'pivot':[size[0]/2,size[1]-2]}
    elif (out/f'{id}.png').exists(): buildings[id]={'file':f'{id}.png','size':size,'worldWidth':width,'pivot':[16,46]}
for state in ['empty','prep','burning','ready']:
    buildings[f'charcoal_pit_{state}']={'file':f'charcoal_pit_{state}.png','size':[64,64],'worldWidth':36,'pivot':[32,62]}
manifest={'version':1,'directions':['right','left'],'tileSize':32,'buildings':buildings,'items':['torch','pickaxe','iron_pickaxe','short_sword','reinforced_spear','reinforced_shield','charcoal','iron_ingot'],'aliases':{'metal':'iron_ingot','wolf_cub':'wolf_pup'},'torch':{'file':'torch-flame.png','frameSize':[32,48],'frames':4,'fps':10,'loops':True,'grip':[17.5,36]},'runtimeBindings':{'forge_work':'anvil_hammer','forge_craft':'anvil_hammer','rake_charcoal':'scythe_harvest'},'animalAnimations':'Existing still artwork only; articulated locomotion is not delivered by this first batch.'}
manifest.update({'status':'editor-preview-first-batch','gameIntegration':False,'styleReview':{'paintedBuildings':'side-by-side comparison saved; world scale pending','nativeInventory':'draft: texture does not yet match painted modules','rackWeapons':'draft vector overlays','equippedTorch':'pending both slots and directions'},'vfx':{'vfx_ember':[4,4],'vfx_smoke_puff':[24,24],'light_radial_warm':[128,128]},'juveniles':{'wolf_pup':[24,24],'deer_fawn':[24,32],'hare_leveret':[16,16],'bear_cub':[28,28]}})
(out/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),'utf-8')
with zipfile.ZipFile(out/'metallurgy-v1.next.zip','w',zipfile.ZIP_DEFLATED) as z:
    for f in out.iterdir():
        if f.suffix.lower() in ['.json','.png','.svg','.md']:z.write(f,f.name)
(out/'metallurgy-v1.next.zip').replace(out/'metallurgy-v1.zip')
print('Pack prepared:',len(buildings),'building states; 8 inventory pairs; four existing juvenile looks; explicit runtime metadata')
