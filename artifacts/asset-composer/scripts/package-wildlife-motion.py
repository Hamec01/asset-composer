"""Slice new motion artwork only. No acceptance tests or game integration."""
from pathlib import Path
from PIL import Image, ImageOps
import json,zipfile

root=Path(__file__).resolve().parents[1]/'public/asset-packs/wildlife-motion-v1'
(root/'frames').mkdir(exist_ok=True)
sizes={'wolf_pup':(24,24),'deer_fawn':(24,32),'hare_leveret':(16,16),'bear_cub':(28,28)}
animations=[]
for source in sorted((root/'sources').glob('*.png')):
    animal,action=source.stem.rsplit('-',1)
    cols,rows,count,fps=(3,2,6,12) if action=='flee' else (2,2,4,8 if action=='hunt' else 6)
    sheet=Image.open(source).convert('RGBA')
    size=sizes.get(animal,(96,96))
    scale=min(size[0]/(sheet.width/cols),size[1]/(sheet.height/rows))
    draw_size=(round(sheet.width/cols*scale),round(sheet.height/rows*scale))
    pad=((size[0]-draw_size[0])//2,size[1]-draw_size[1])
    right=Image.new('RGBA',(size[0]*count,size[1]));left=right.copy();files={'right':[],'left':[]};raw_cells=[]
    for frame in range(count):
        x,y=frame%cols,frame//cols
        rect=(round(x*sheet.width/cols),round(y*sheet.height/rows),round((x+1)*sheet.width/cols),round((y+1)*sheet.height/rows))
        # The whole source cell is retained. Independent alpha cropping would
        # change the camera/scale between gallop phases and destroy registration.
        cell=sheet.crop(rect);name=f'frames/{animal}-{action}-{frame}-source.png';cell.save(root/name);raw_cells.append(name)
        cell=cell.resize(draw_size,Image.Resampling.LANCZOS)
        final=Image.new('RGBA',size);final.alpha_composite(cell,pad)
        mirrored=ImageOps.mirror(final)
        for direction,im,atlas in [('right',final,right),('left',mirrored,left)]:
            name=f'frames/{animal}-{action}-{direction}-{frame}.png';im.save(root/name);files[direction].append(name);atlas.alpha_composite(im,(frame*size[0],0))
    right.save(root/f'{animal}-{action}-right.png');left.save(root/f'{animal}-{action}-left.png')
    entry={'animalId':animal,'state':{'flee':'FLEEING','hunt':'HUNTING_PREY','enraged':'is_enraged'}[action],'action':action,'source':str(source.relative_to(root)).replace('\\','/'),'sourceGrid':[cols,rows],'rawCells':raw_cells,'frameSize':size,'frames':count,'fps':fps,'loop':action!='hunt','directions':files,'atlases':{d:f'{animal}-{action}-{d}.png' for d in ['right','left']},'proposedPivot':[size[0]/2,round(pad[1]+draw_size[1]*450/512,3)],'validation':'delegated, not performed','baselineReviewRequired':True}
    if action=='hunt':entry['playbackProposal']={'stalkFrames':[0,1,2],'stalkLoop':True,'pounceFrames':[3],'pounceTrigger':'actual attack event; do not change AI or damage from this art metadata'}
    animations.append(entry)
manifest={'version':1,'status':'art-production-awaiting-other-agent-validation','integration':False,'testsRunThisStage':False,'sourceFacing':'right','leftMethod':'mirror each full frame once','staticAnimalArt':'reuse existing Planetki Assets/animals/*.png; no replacement stills','unadaptedVariants':['wolf_dark','deer_stag','hare_white','bear_dark'],'variantPolicy':'Do not silently apply a different fur/antler variant. Retain the existing still until adapted and accepted.','animations':animations}
(root/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
with zipfile.ZipFile(root/'wildlife-motion-v1.next.zip','w',zipfile.ZIP_DEFLATED) as z:
    for file in root.rglob('*'):
        if file.is_file() and file.suffix.lower() in ['.png','.json','.md']:z.write(file,str(file.relative_to(root)))
(root/'wildlife-motion-v1.next.zip').replace(root/'wildlife-motion-v1.zip')
print('Packaged',len(animations),'new motion sheets. Source grids retained; tests and integration delegated.')
