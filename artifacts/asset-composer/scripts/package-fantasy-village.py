"""Measure generated originals and compile code-authored roads without repainting sources."""
import hashlib
import json
import shutil
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public/asset-packs/fantasy-village-v1'
HEIGHTS = dict(merchant_home=2000, scholar_home=1750, timber_home=1750, elf_home=1700,
    small_inn=1800, guild_hall=1900, town_library=1850, bath_house=1250,
    gnome_home=950, guest_cottage=1050, dwarven_home=1150,
    lantern_post=550, flower_planter=100, carved_bench=130, notice_board=380,
    market_cart=220, rain_barrel=170, garden_gate=280, well_pavilion=450, sign_bracket=90)

def measured(key, name, group, file, height, width, radius):
    with Image.open(ROOT/file) as image:
        assert image.mode == 'RGBA', f'No alpha: {file}'
        low, high = image.getchannel('A').getextrema()
        assert low == 0 and high >= 240, f'Invalid alpha: {file}'
        x,y,r,b = image.getchannel('A').point(lambda a:255 if a>=16 else 0).getbbox()
        crop = [x,y,r-x,b-y]
        return dict(id='village_v1_'+key,key=key,name=name,group=group,file=file,
            imageWidth=image.width,imageHeight=image.height,sourceRect=crop,
            pivot=[crop[2]/2,0 if group=='signs' else crop[3]],
            composerHeight=height,worldWidth=width,collisionRadius=radius,
            touchesCanvasEdge=x==0 or y==0 or r==image.width or b==image.height)

def main():
    subprocess.run(['node',str(Path(__file__).with_name('package-village-roads.mjs'))],check=True)
    specs = json.loads((ROOT/'specs.json').read_text(encoding='utf-8'))
    assert len(specs)==42 and len({s[0] for s in specs})==42
    assets=[]
    for key,name,group,_ in specs:
        if group=='materials': continue
        height=HEIGHTS.get(key,140 if group=='signs' else 1500 if group=='shops' else 1400)
        width=8 if group=='civic' else 6 if group in ['buildings','shops'] else .7 if group=='signs' else 1.5
        radius=1.8 if group in ['buildings','shops','civic'] else 0
        item=measured(key,name,group,key+'.png',height,width,radius)
        if group=='signs': item['catalogPivot']=[item['sourceRect'][2]/2,item['sourceRect'][3]]
        assets.append(item)
    roads=json.loads((ROOT/'roads.json').read_text(encoding='utf-8'))
    for road in roads['tiles']:
        key=road['key']
        assets.append(dict(id='village_v1_road_'+key,key='road_'+key,name='Мостовая · '+road['name'],
            group='roads',file=f'roads/{key}-iso.png',imageWidth=256,imageHeight=128,
            sourceRect=[0,0,256,128],pivot=[128,128],composerHeight=128,
            worldWidth=1,collisionRadius=0,touchesCanvasEdge=False,
            catalogFile=f'roads/{key}.png',catalogWidth=256,catalogHeight=256,
            catalogRect=[0,0,256,256],catalogPivot=[128,128]))
    regions=json.loads((ROOT.parent/'forestry-buildings-v1/regions.json').read_text(encoding='utf-8'))['smoke']
    smoke_file='chimney-smoke-atlas.png'
    original=ROOT.parent/'forestry-buildings-v1/smoke.png'
    assert (ROOT/smoke_file).read_bytes()==original.read_bytes(), 'Existing smoke source must remain unchanged'
    with Image.open(ROOT/smoke_file) as im: assert im.size==(regions['width'],regions['height'])
    assets.append(dict(id='village_v1_chimney_smoke',key='chimney_smoke',name='Дым из трубы',group='smoke',
        file=smoke_file,imageWidth=regions['width'],imageHeight=regions['height'],
        sourceRect=regions['frames'][0],pivot=[regions['frames'][0][2]/2,regions['frames'][0][3]],
        composerHeight=260,worldWidth=1.2,collisionRadius=0,touchesCanvasEdge=False))
    assert len(assets)==58
    inputs=[ROOT/(s[0]+'.png') for s in specs]+[ROOT/smoke_file]
    inputs += [ROOT/'roads'/f'{r["key"]}{suffix}.png' for r in roads['tiles'] for suffix in ['', '-iso']]
    files={str(file.relative_to(ROOT)).replace('\\','/'):hashlib.sha256(file.read_bytes()).hexdigest()
        for file in sorted(inputs)}
    manifest=dict(schemaVersion=1,id='fantasy-village-v1',name='THE END · Фэнтези-поселение',
        assets=assets,files=files,smokeFrames=regions['frames'],
        animationPolicy='Buildings, decor and roads static; only separate signs and chimney smoke animate.',
        notes=['41 new painted props, one new road material, existing smoke reused.',
            'Road geometry and mirrored material periods authored in villageRoads.ts.',
            'All building artwork is static and has no baked smoke.',
            'Source PNG pixels preserved. Pivots measured from alpha >=16.'])
    (ROOT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    with ZipFile(ROOT/'fantasy-village-v1.zip','w',ZIP_DEFLATED) as archive:
        for file in sorted(ROOT.rglob('*')):
            if file.is_file() and file.suffix!='.zip':archive.write(file,str(file.relative_to(ROOT)))
    print('Packaged 58 village assets. Edge review:',[a['key'] for a in assets if a['touchesCanvasEdge']])

if __name__=='__main__':main()
