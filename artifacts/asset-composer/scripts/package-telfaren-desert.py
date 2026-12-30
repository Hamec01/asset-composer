"""Slice, unmatte, audit, and package Telfaren desert cacti, dunes, and ground accents."""
import hashlib
import json
from pathlib import Path
import shutil
import subprocess
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi


ART = Path(r'C:\Users\Ham_h\.gemini\antigravity\brain\d3a69914-4795-4e39-b13e-343d2dbc7133')
GAME_PACK = Path(r'C:\theend\engine\assets\telfaren-desert-v1')
COMPOSER_PACK = Path(r'E:\vectoreditor\artifacts\asset-composer\public\asset-packs\telfaren-desert-v1')
SAND_TILE = Path(r'C:\theend\scratch\ledges\material-desert_sand.png')
HUTS_PACK = Path(r'C:\theend\engine\assets\telfaren-buildings-v1')
CHECK_EDGES = Path(r'C:\theend\engine\scripts\check-sprite-edges.py')

SHEETS = [
    dict(
        src='telfaren_cacti_1798559856486.jpg',
        cols=3, rows=2, mode='prop',
        items=[
            ('cactus_saguaro',     'Кактус сагуаро с цветами',     'flora', 420, 2.0, 0.45),
            ('cactus_columnar',    'Колонновидный кактус',         'flora', 360, 1.8, 0.45),
            ('cactus_pricklypear', 'Кактус опунция',               'flora', 280, 1.9, 0.40),
            ('cactus_barrel',      'Шаровидные кактусы',           'flora', 220, 1.5, 0.35),
            ('desert_agave',       'Пустынная агава',              'flora', 240, 1.6, 0.35),
            ('desert_scrub',       'Сухой пустынный куст',         'flora', 260, 1.8, 0.30),
        ],
    ),
    dict(
        src='telfaren_dunes_1798559902955.jpg',
        cols=2, rows=2, mode='decal',
        items=[
            ('dune_crescent',      'Бархан-полумесяц',             'dunes', 520, 9.0, 0.0),
            ('dune_ridge_s',       'Волнистый гребень дюны',       'dunes', 480, 9.5, 0.0),
            ('dune_mound',         'Крутой песчаный нанос',        'dunes', 460, 6.5, 0.0),
            ('dune_twin_wave',     'Двойная песчаная волна',       'dunes', 440, 8.5, 0.0),
        ],
    ),
    dict(
        src='telfaren_sand_details_1798559990994.jpg',
        cols=3, rows=2, mode='decal',
        items=[
            ('sand_ripples',       'Ветровая песчаная рябь',       'decals', 320, 4.5, 0.0),
            ('sand_cracked_clay',  'Потрескавшаяся сухая глина',   'decals', 320, 4.2, 0.0),
            ('sand_pebbles',       'Песчаниковая россыпь',         'decals', 300, 3.8, 0.0),
            ('sand_beast_bones',   'Выбеленные кости в песке',     'decals', 280, 3.2, 0.0),
            ('sand_broken_pots',   'Засыпанные обломки кувшинов',  'decals', 260, 2.8, 0.0),
            ('sand_dry_grass',     'Пучок сухой пустынной травы',  'decals', 260, 2.6, 0.0),
        ],
    ),
]


def smooth(x):
    x = np.clip(x, 0.0, 1.0)
    return x * x * (3.0 - 2.0 * x)


def unmatte_cell(cell_rgb, mode):
    rgb = np.asarray(cell_rgb, dtype='float32')
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    mag_score = np.minimum(r, b) - g

    if mode == 'prop':
        is_mag = (mag_score > 65.0) & (r > 135.0) & (b > 135.0)
        bg = is_mag.copy()
        fg = ~bg
        fringe = fg & ndi.binary_dilation(bg, iterations=2) & (mag_score > 20.0)
        fg = fg & ~fringe
        bg = ~fg

        dist = ndi.distance_transform_edt(fg)
        alpha = np.clip(dist / 1.5, 0.0, 1.0)
        alpha[bg] = 0.0

        clean = rgb.copy()
        rim = fg & (dist <= 3.0)
        if rim.any():
            spill = np.maximum(0.0, np.minimum(clean[..., 0], clean[..., 2]) - clean[..., 1])
            ms = rim & (spill > 8.0)
            clean[ms, 0] = np.minimum(clean[ms, 0], clean[ms, 1] + 6.0)
            clean[ms, 2] = np.minimum(clean[ms, 2], clean[ms, 1] + 6.0)
            w_rim = np.clip((2.2 - dist) / 2.2, 0.0, 1.0) * 0.28
            clean[rim] = clean[rim] * (1.0 - w_rim[rim, None]) + np.array([32.0, 28.0, 20.0]) * w_rim[rim, None]
    else:
        # Sand dunes & ground decals: remove all magenta + pink feather, then apply soft sand-blending feather.
        is_mag = (mag_score > 22.0) & (b > 95.0) & (b > g - 20.0)
        # Keep warm golden/brown/red-terracotta pixels (where R >> B and G > B) strictly protected!
        warm_sand = (r > b + 35.0) & (g > b + 10.0)
        bg = is_mag & ~warm_sand
        fg = ~bg
        # Drop tiny isolated border dust specks & stray floating brush marks (< 400 px)
        lbls, _ = ndi.label(fg)
        cnts = np.bincount(lbls.ravel())
        fg = fg & (cnts[lbls] >= 400)
        bg = ~fg

        dist = ndi.distance_transform_edt(fg)
        # Soft 14px sand edge feather so decals melt invisibly into desert_sand tile!
        alpha = smooth((dist - 2.5) / 14.0)
        alpha[bg] = 0.0

        clean = rgb.copy()
        # Aggressively despill any pinkish/violet tint near the outer feather toward warm golden desert sand.
        rim_w = np.clip((24.0 - dist) / 24.0, 0.0, 1.0)
        pink = fg & (dist <= 24.0) & (clean[..., 2] > clean[..., 1] * 0.66)
        if pink.any():
            target_b = clean[pink, 1] * 0.54
            w = 0.45 + 0.55 * rim_w[pink]
            clean[pink, 2] = clean[pink, 2] * (1.0 - w) + target_b * w
            clean[pink, 1] = np.minimum(clean[pink, 1] * (1.0 + 0.06 * rim_w[pink]), 230.0)
            clean[pink, 0] = np.clip(clean[pink, 0], clean[pink, 1] * 1.15, 252.0)

    alpha_u8 = (alpha * 255.0).round().clip(0, 255).astype('uint8')
    alpha_u8[alpha_u8 < 14] = 0
    clear = alpha_u8 == 0
    if clear.any() and (~clear).any():
        iy, ix = ndi.distance_transform_edt(alpha_u8 < 128, return_distances=False, return_indices=True)
        clean[clear] = clean[iy[clear], ix[clear]]
    return Image.fromarray(np.dstack((clean.clip(0, 255).round().astype('uint8'), alpha_u8)), mode='RGBA')


# The sheets are bright yellow, the ground of Tel'faren (telfaren-ground-v1/ground_bone_sand) is not: what is made of sand takes its colour.
# key: (mean colour, share of the drawn opacity)
TONES = {
    'dune_crescent': ((198, 156, 115), 1.0), 'dune_ridge_s': ((198, 156, 115), 1.0), 'dune_mound': ((198, 156, 115), 1.0), 'dune_twin_wave': ((198, 156, 115), 1.0),
    'sand_ripples': ((191, 150, 111), 0.45), 'sand_cracked_clay': ((178, 138, 102), 0.85), 'sand_pebbles': ((186, 146, 108), 0.9), 'sand_dry_grass': ((180, 143, 96), 1.0),
}


def tone(key, image):
    if key not in TONES:
        return image
    target, opacity = TONES[key]
    a = np.asarray(image.convert('RGBA')).astype(float)
    light = a[..., :3] @ np.array([.299, .587, .114])
    share = 1 + (light / light[a[..., 3] > 200].mean() - 1) * 1.15
    # Pale crests, cool shade.
    a[..., :3] = np.array(target, float) * share[..., None] * (1 - np.clip(1 - share, 0, 1)[..., None] * np.array([0, .06, -.10]))
    a[..., 3] *= opacity
    return Image.fromarray(a.clip(0, 255).round().astype('uint8'), 'RGBA')


def main():
    GAME_PACK.mkdir(parents=True, exist_ok=True)
    COMPOSER_PACK.mkdir(parents=True, exist_ok=True)
    records = []
    prop_files = []
    all_imgs = {}

    for sheet in SHEETS:
        full = Image.open(ART / sheet['src']).convert('RGB')
        W, H = full.size
        cols, rows = sheet['cols'], sheet['rows']
        cw, ch = W / cols, H / rows
        for idx, (key, name, group, comp_h, world_w, col_r) in enumerate(sheet['items']):
            r, c = divmod(idx, cols)
            cell = full.crop((round(c * cw), round(r * ch), round((c + 1) * cw), round((r + 1) * ch)))
            rgba = unmatte_cell(cell, sheet['mode'])
            bbox = rgba.getchannel('A').getbbox()
            assert bbox is not None, key
            cropped = rgba.crop(bbox)
            pad = 8
            padded = Image.new('RGBA', (cropped.width + pad * 2, cropped.height + pad * 2), (0, 0, 0, 0))
            padded.paste(cropped, (pad, pad))
            padded = tone(key, padded)

            fname = f'{key}.png'
            out_game = GAME_PACK / fname
            out_comp = COMPOSER_PACK / fname
            padded.save(out_game, optimize=True)
            shutil.copyfile(out_game, out_comp)
            all_imgs[key] = padded
            if sheet['mode'] == 'prop':
                prop_files.append(str(out_game))

            w, h = padded.size
            sw, sh = cropped.size
            pivot_y = round(sh * (0.94 if sheet['mode'] == 'prop' else 0.55), 1)
            records.append(dict(
                id=f'telfaren_desert_v1_{key}',
                key=key,
                name=name,
                group=group,
                file=fname,
                imageWidth=w,
                imageHeight=h,
                sourceRect=[pad, pad, sw, sh],
                pivot=[round(sw / 2.0, 1), pivot_y],
                composerHeight=comp_h,
                worldWidth=world_w,
                collisionRadius=col_r,
                touchesCanvasEdge=False,
                sha256=hashlib.sha256(out_game.read_bytes()).hexdigest(),
            ))
            print(f'Packaged {fname:26s} {w}x{h} ({group})')

    manifest = dict(
        schemaVersion=1,
        id='telfaren-desert-v1',
        name='THE END · Тел’фарен · Пустыня, дюны и флора',
        assets=records,
    )
    payload = (json.dumps(manifest, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
    (GAME_PACK / 'manifest.json').write_bytes(payload)
    (COMPOSER_PACK / 'manifest.json').write_bytes(payload)

    # Check crisp props with check-sprite-edges.py
    r = subprocess.run([sys.executable, str(CHECK_EDGES), *prop_files], capture_output=True, text=True)
    print('check-sprite-edges (6 flora props) RC:', r.returncode)
    print(r.stdout)

    # 1. Dark background audit sheet of all 16 sprites (4x4 grid)
    audit = Image.new('RGBA', (280 * 4 + 50, 240 * 4 + 50), (24, 24, 28, 255))
    for i, (key, im) in enumerate(all_imgs.items()):
        thumb = im.copy()
        thumb.thumbnail((260, 220), Image.Resampling.LANCZOS)
        row, col = divmod(i, 4)
        x = 10 + col * 290 + (280 - thumb.width) // 2
        y = 10 + row * 250 + (240 - thumb.height) // 2
        audit.alpha_composite(thumb, (x, y))
    audit.convert('RGB').save(ART / 'check_desert_props_dark.png')

    # 2. Live desert scene composite on desert_sand tile!
    tile = Image.open(SAND_TILE).convert('RGBA').resize((240, 240), Image.Resampling.LANCZOS)
    scene = Image.new('RGBA', (1152, 768))
    for ty in range(0, scene.height, tile.height):
        for tx in range(0, scene.width, tile.width):
            scene.paste(tile, (tx, ty))

    def stamp(im, cx, cy, scale_w):
        h = max(1, round(im.height * scale_w / im.width))
        s = im.resize((scale_w, h), Image.Resampling.LANCZOS)
        scene.alpha_composite(s, (cx - s.width // 2, cy - s.height // 2))

    # Layer dunes & ground decals first
    stamp(all_imgs['dune_crescent'], 260, 170, 440)
    stamp(all_imgs['dune_ridge_s'], 820, 160, 480)
    stamp(all_imgs['dune_twin_wave'], 900, 620, 400)
    stamp(all_imgs['dune_mound'], 200, 600, 300)
    stamp(all_imgs['sand_ripples'], 540, 360, 240)
    stamp(all_imgs['sand_cracked_clay'], 620, 560, 240)
    stamp(all_imgs['sand_pebbles'], 340, 430, 190)
    stamp(all_imgs['sand_beast_bones'], 930, 390, 170)
    stamp(all_imgs['sand_broken_pots'], 440, 630, 150)
    stamp(all_imgs['sand_dry_grass'], 740, 440, 130)

    # Layer huts & cacti
    hut = Image.open(HUTS_PACK / 'telfaren_mud_hut.png')
    tent = Image.open(HUTS_PACK / 'telfaren_nomad_tent.png')
    stamp(hut, 260, 310, 220)
    stamp(tent, 540, 240, 250)
    stamp(all_imgs['cactus_saguaro'], 120, 440, 95)
    stamp(all_imgs['cactus_pricklypear'], 790, 290, 95)
    stamp(all_imgs['cactus_barrel'], 390, 350, 75)
    stamp(all_imgs['desert_agave'], 670, 330, 80)
    stamp(all_imgs['desert_scrub'], 1030, 500, 100)
    stamp(all_imgs['cactus_columnar'], 1020, 270, 85)

    scene.convert('RGB').save(ART / 'check_desert_scene_preview.png')
    print('Saved check_desert_props_dark.png and check_desert_scene_preview.png')


if __name__ == '__main__':
    main()
