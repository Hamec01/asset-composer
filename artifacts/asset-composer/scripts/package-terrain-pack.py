"""Package generated art unchanged; measure PNGs and record explicit source windows."""
import json
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from PIL import Image

ROOT = Path(__file__).resolve().parents[1] / 'public' / 'asset-packs' / 'terrain-pack-v1'
GROUPS = {
    'ground': ('ground.png', 3, [
        ('meadow_lush', 'Цветущий луг'), ('meadow_short', 'Луговая трава'), ('steppe', 'Сухая степь'), ('earth_sparse', 'Редкая трава'),
        ('desert_sand', 'Пустынный песок'), ('beach_sand', 'Пляжный песок'), ('earth', 'Грунт'), ('gravel', 'Гравий'),
        ('water_shallow', 'Мелководье'), ('water_river', 'Речная вода'), ('water_sea', 'Морская вода'), ('rock_surface', 'Каменная поверхность')]),
    'shores': ('shores.png', 4, [
        ('coast_n', 'Берег · вода с севера'), ('coast_e', 'Берег · вода с востока'), ('coast_s', 'Берег · вода с юга'), ('coast_w', 'Берег · вода с запада'),
        ('land_corner_sw', 'Мыс · суша ЮЗ'), ('land_corner_nw', 'Мыс · суша СЗ'), ('land_corner_ne', 'Мыс · суша СВ'), ('land_corner_se', 'Мыс · суша ЮВ'),
        ('bay_ne', 'Залив · вода СВ'), ('bay_se', 'Залив · вода ЮВ'), ('bay_sw', 'Залив · вода ЮЗ'), ('bay_nw', 'Залив · вода СЗ'),
        ('grass_sand_n', 'Трава / песок · трава север'), ('grass_sand_e', 'Трава / песок · трава восток'), ('grass_sand_s', 'Трава / песок · трава юг'), ('grass_sand_w', 'Трава / песок · трава запад')]),
    'rivers': ('rivers.png', 4, [
        ('river_ns', 'Река · С–Ю'), ('river_ew', 'Река · З–В'), ('river_ne', 'Река · поворот СВ'), ('river_es', 'Река · поворот ВЮ'),
        ('river_sw', 'Река · поворот ЮЗ'), ('river_wn', 'Река · поворот ЗС'), ('river_nes', 'Река · развилка СВЮ'), ('river_esw', 'Река · развилка ВЮЗ'),
        ('river_swn', 'Река · развилка ЮЗС'), ('river_wne', 'Река · развилка ЗСВ'), ('river_cross', 'Река · четыре выхода'), ('river_spring_s', 'Исток · выход юг'),
        ('river_end_n', 'Заводь · выход север'), ('river_end_e', 'Заводь · выход восток'), ('river_end_w', 'Заводь · выход запад'), ('river_mouth', 'Устье реки')]),
    'relief': ('relief-padded.png', 3, [
        ('hill_grass', 'Зелёный холм'), ('hill_dry', 'Сухой холм'), ('ridge_grass', 'Луговая гряда'), ('terrace_grass', 'Травяная терраса'),
        ('hill_rock', 'Каменистый холм'), ('hill_sandstone', 'Песчаниковый холм'), ('outcrop', 'Скальный выход'), ('mesa', 'Пустынное плато'),
        ('mountain', 'Гора'), ('mountain_double', 'Две вершины'), ('mountain_snow', 'Снежная гора'), ('ridge_snow', 'Снежный хребет')]),
}
atlases, assets = {}, []
for group, (file, rows, entries) in GROUPS.items():
    image = Image.open(ROOT / file)
    width, height = image.size
    assert len(entries) == rows * 4
    atlases[group] = {'file': file, 'width': width, 'height': height, 'columns': 4, 'rows': rows, 'hasAlpha': image.mode == 'RGBA'}
    for i, (key, label) in enumerate(entries):
        col, row = i % 4, i // 4
        inset = 0 if group == 'relief' else 3
        left, top = round(col * width / 4) + inset, round(row * height / rows) + inset
        right, bottom = round((col + 1) * width / 4) - inset, round((row + 1) * height / rows) - inset
        frame = [left, top, right - left, bottom - top]
        # Read-only alpha analysis. No image pixels are rewritten or resized.
        bbox = image.getchannel('A').crop((left, top, right, bottom)).point(lambda a: 255 if a >= 16 else 0).getbbox() if group == 'relief' else None
        pivot = [(bbox[0] + bbox[2]) / 2, bbox[3]] if bbox else [frame[2] / 2, frame[3] / 2]
        assets.append({'id': f'terrain_v1_{key}', 'name': label, 'group': group, 'atlas': group, 'sourceRect': frame,
                       'pivot': pivot, 'projection': 'orthographic-prop' if group == 'relief' else 'top-down-material',
                       'status': 'art-candidate', 'seamlessVerified': False})

manifest = {'schemaVersion': 1, 'id': 'terrain-pack-v1', 'name': 'THE END · Chibi Terrain',
            'status': 'art-candidate', 'generator': 'built-in image_gen',
            'styleReferences': ['settlement-buildings-v1/tannery.png', 'forestry-buildings-v1/oak-lifecycle.png', 'chibi-tokens-v1/fantasy-heroes-preview.png'],
            'atlases': atlases, 'assets': assets,
            'notes': ['Source rectangles exclude generated grid strokes.', 'No verified seamless tiling or autotile rules yet.',
                      'Prop pivot measured from alpha >= 16; not a collision shape.', 'Existing trees, buildings and chibi are reused, not regenerated.']}
(ROOT / 'manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
archive = ROOT / 'terrain-pack-v1.zip'
with ZipFile(archive, 'w', ZIP_DEFLATED) as z:
    for file in sorted(ROOT.iterdir()):
        if file.is_file() and file.suffix != '.zip':
            z.write(file, file.name)
print(f'{len(assets)} entries; {len(atlases)} atlases; {archive}')
