"""Bundle produced art and the integration brief; deliberately no tests/sync."""
from pathlib import Path
import zipfile
editor=Path(__file__).resolve().parents[1]
workspace=editor.parents[1]
out=workspace/'output';out.mkdir(exist_ok=True)
temporary=out/'art-handoff-2026-10-16.next.zip'
with zipfile.ZipFile(temporary,'w',zipfile.ZIP_DEFLATED) as archive:
    for pack in ['metallurgy-v1','wildlife-motion-v1']:
        for file in (editor/'public/asset-packs'/pack).rglob('*'):
            if file.is_file() and file.suffix.lower() in ['.png','.svg','.json','.md'] and file.name not in ['pixel-validation.json','editor-review.png']:
                archive.write(file,str(Path(pack)/file.relative_to(editor/'public/asset-packs'/pack)))
    archive.write(workspace/'docs/HANDOFF-ASSETS-2026-10-16.ru.md','HANDOFF-ASSETS-2026-10-16.ru.md')
    for name in ['prepare-metallurgy-painted.py','build-metallurgy-painted.mjs','package-wildlife-motion.py']:
        archive.write(editor/'scripts'/name,'scripts/'+name)
temporary.replace(out/'art-handoff-2026-10-16.zip')
print('Art handoff archive saved; validation and integration remain delegated.')
