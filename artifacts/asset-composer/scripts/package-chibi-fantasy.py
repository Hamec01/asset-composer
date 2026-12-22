"""Export expansion modules and rebuild the existing downloadable pack."""
from pathlib import Path
import json
import zipfile
import base64
from PIL import Image, ImageOps, ImageDraw

pack = Path(__file__).resolve().parents[1] / 'public/asset-packs/chibi-tokens-v1'
for pending_name, destination in [('.animations-dedup.pending','animations.json'), ('.animation-aliases.pending','animation-aliases.json'), ('.deduplicated-project.pending','asset-composer-project.json'), ('.beard-project.pending','asset-composer-project.json')]:
    pending = pack / pending_name
    if pending.exists():
        pending.replace(pack / destination)
        if destination == 'animations.json':
            (pack / 'combat-v2/animations.json').write_bytes((pack / destination).read_bytes())
for prefix, destination in [('modules', 'modules.json'), ('fantasy-items', 'fantasy-items.json'), ('token-items','token-items.json'), ('weapon-orientation','weapon-orientation.json'), ('weapon-animations','weapon-animations.json')]:
    pending = sorted(pack.glob(f'.{prefix}-*.pending'), key=lambda p: p.stat().st_mtime)
    if pending:
        pending[-1].replace(pack / destination)
        for stale in pending[:-1]:
            stale.unlink()
atlases = json.loads((pack / 'atlases.json').read_text('utf-8'))
modules = json.loads((pack / 'modules.json').read_text('utf-8'))
expanded = [m for m in modules if m['atlas'].endswith('_fantasy')]
images = {name: Image.open(pack / a['file']) for name, a in atlases.items()}
sheet = Image.new('RGBA', (1600, ((len(expanded)+7)//8)*220), '#28272a')
draw = ImageDraw.Draw(sheet)
expanded_indices = {m['id']:i for i,m in enumerate(expanded)}
for m in modules:
    a = atlases[m['atlas']]
    x, y, w, h = a['rects'][m['index']]
    crop = images[m['atlas']].crop((x, y, x+w, y+h))
    if m.get('mirror'): crop = ImageOps.mirror(crop)
    crop.save(pack / 'modules' / f"{m['id']}.png")
    transform = f' transform="translate({2*x+w} 0) scale(-1 1)"' if m.get('mirror') else ''
    svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{m["width"]}" height="{m["height"]}" viewBox="{x} {y} {w} {h}"><g{transform}><image href="../{a["file"]}" width="{a["width"]}" height="{a["height"]}"/></g></svg>'
    (pack / 'modules' / f"{m['id']}.svg").write_text(svg, 'utf-8')
    if m['id'] not in expanded_indices:
        continue
    i = expanded_indices[m['id']]
    crop.thumbnail((170, 180), Image.Resampling.LANCZOS)
    left, top = i % 8 * 200, i // 8 * 220
    sheet.alpha_composite(crop, (left+(200-crop.width)//2, top+(190-crop.height)//2))
    draw.text((left+12, top+198), m['id'], fill='#ead9b7')
sheet.convert('RGB').save(pack / 'fantasy-modules-preview.png')
if len(expanded) > 64:
    sheet.crop((0, 0, 1600, 880)).convert('RGB').save(pack / 'lips-axes-preview.png')
project_file = pack / 'asset-composer-project.json'
project = json.loads(project_file.read_text('utf-8'))
item_source = pack / 'token-items.json'
items = json.loads((item_source if item_source.exists() else pack / 'fantasy-items.json').read_text('utf-8'))
new_ids = {i['id'] for i in items}
project['items'] = [i for i in project['items'] if i['id'] not in new_ids] + items
animation_source = pack / 'combat-v2/animations.json'
if animation_source.exists():
    animation_next = pack / 'animations.json.next'
    animation_next.write_bytes(animation_source.read_bytes())
    animation_next.replace(pack / 'animations.json')
animations = json.loads((pack / 'animations.json').read_text('utf-8'))
aliases_file = pack / 'animation-aliases.json'
aliases = json.loads(aliases_file.read_text('utf-8')) if aliases_file.exists() else {}
work_file = pack / 'work-actions.json'
if work_file.exists():
    actions = json.loads(work_file.read_text('utf-8'))
    for action in actions:
        action['animationName'] = aliases.get(action['name'], action['name'])
    work_file.write_text(json.dumps(actions,ensure_ascii=False,indent=2),'utf-8')
project['animationClips'] = [c for c in project['animationClips'] if c.get('skeletonFamily') != 'chibi_token_v1'] + [
    dict(c, id=f"{t['id']}__{c['name']}", templateId=t['id'])
    for t in project['templates'] if t.get('skeletonFamily') == 'chibi_token_v1' for c in animations]
for name, image in images.items():
    a = atlases[name]
    asset_id = f'token_atlas_{name}'
    project.setdefault('assets', {})[asset_id] = dict(id=asset_id, name=f'Чиби · {name}',
        width=a['width'], height=a['height'], mimeType='image/png',
        dataUri='data:image/png;base64,' + base64.b64encode((pack / a['file']).read_bytes()).decode('ascii'))
project_next = project_file.with_suffix('.json.next')
project_next.write_text(json.dumps(project, ensure_ascii=False, separators=(',', ':')), 'utf-8')
project_next.replace(project_file)
temporary = pack / 'chibi-tokens-v1.next.zip'
with zipfile.ZipFile(temporary, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=6) as archive:
    for file in sorted(pack.rglob('*')):
        if file.is_file() and file.suffix.lower() in {'.png', '.json', '.svg', '.md', '.txt', '.webp', '.gif'}:
            # Historical review evidence stays on disk; game downloads contain
            # one motion per canonical name, rather than deprecated sprite copies.
            clip_stem = file.stem.split('__')[-1]
            if any(clip_stem == alias or clip_stem.startswith(alias+'-') for alias in aliases):
                continue
            archive.write(file, file.relative_to(pack).as_posix())
temporary.replace(pack / 'chibi-tokens-v1.zip')
print(f'{len(expanded)} new modules; {len(modules)} total; standalone PNG/SVG and complete ZIP updated')
