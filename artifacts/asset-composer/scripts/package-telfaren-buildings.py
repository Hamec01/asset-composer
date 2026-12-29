"""Unmatte Telfaren & Artalon buildings from #FF00FF, verify edges, and publish to game + Composer."""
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
GAME_PACK = Path(r'C:\theend\engine\assets\telfaren-buildings-v1')
COMPOSER_PACK = Path(r'E:\vectoreditor\artifacts\asset-composer\public\asset-packs\telfaren-buildings-v1')
CHECK_EDGES = Path(r'C:\theend\engine\scripts\check-sprite-edges.py')

BUILDINGS = [
    dict(
        key='telfaren_sandstone_house',
        name='Дом Тел’фарена из песчаника',
        src='telfaren_sandstone_house_1798540675786.jpg',
        composerHeight=1450,
        worldWidth=6,
        collisionRadius=1.8,
    ),
    dict(
        key='telfaren_oasis_caravanserai',
        name='Караван-сарай Оазиса Жизни',
        src='telfaren_oasis_caravanserai_1798540729140.jpg',
        composerHeight=1850,
        worldWidth=8,
        collisionRadius=2.4,
    ),
    dict(
        key='artalon_forge_citadel',
        name='Кузница-бастион Арталона',
        src='artalon_forge_citadel_1798540788326.jpg',
        composerHeight=1800,
        worldWidth=7.5,
        collisionRadius=2.3,
    ),
    dict(
        key='telfaren_mud_hut',
        name='Глинобитная хижина Тел’фарена',
        src='telfaren_mud_hut_1798546357677.jpg',
        composerHeight=1150,
        worldWidth=5.0,
        collisionRadius=1.5,
    ),
    dict(
        key='telfaren_nomad_tent',
        name='Шатёр кочевников Ликериана',
        src='telfaren_nomad_tent_1798546349461.jpg',
        composerHeight=1200,
        worldWidth=5.5,
        collisionRadius=1.6,
    ),
]


def unmatte_magenta(path):
    rgb = np.asarray(Image.open(path).convert('RGB'), dtype='float32')
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # Pure magenta #FF00FF has high R & B and very low G.
    mag_score = np.minimum(r, b) - g
    is_mag = (mag_score > 75.0) & (r > 150.0) & (b > 150.0)

    # Remove BOTH exterior and interior pure-magenta (#FF00FF) openings (e.g. under awnings, between rack legs).
    bg = is_mag.copy()
    # Also remove semi-transparent pinkish smoke/haze connected to exterior magenta (e.g. chimney top).
    pink_haze = (mag_score > 20.0) & (r > 120.0) & (b > 110.0) & (r > g + 15.0) & (b > g + 15.0)
    haze_labels, _ = ndi.label(bg | pink_haze)
    ext_haze = set(np.unique(np.concatenate([haze_labels[0, :], haze_labels[-1, :], haze_labels[:, 0], haze_labels[:, -1]])))
    ext_haze.discard(0)
    bg |= np.isin(haze_labels, list(ext_haze))

    fg = ~bg
    # Keep largest connected component (the building itself) to drop any stray exterior specks.
    fg_labels, _ = ndi.label(fg)
    counts = np.bincount(fg_labels.ravel())
    counts[0] = 0
    fg = fg_labels == counts.argmax()
    bg = ~fg

    # Erode 2px of residual magenta fringe right at ALL boundaries (outer AND inner openings).
    fringe = fg & ndi.binary_dilation(bg, iterations=2) & (mag_score > 25.0)
    fg = fg & ~fringe
    bg = ~fg

    dist = ndi.distance_transform_edt(fg)
    alpha = np.clip(dist / 1.5, 0.0, 1.0)
    alpha[bg] = 0.0

    # Despill any magenta tint on the outer 3px contour
    clean = rgb.copy()
    rim = fg & (dist <= 3.0)
    if rim.any():
        # Suppress magenta spill by clamping R and B toward G on pinkish rim pixels
        spill = np.maximum(0.0, np.minimum(clean[..., 0], clean[..., 2]) - clean[..., 1])
        mask_spill = rim & (spill > 12.0)
        clean[mask_spill, 0] = np.minimum(clean[mask_spill, 0], clean[mask_spill, 1] + 10.0)
        clean[mask_spill, 2] = np.minimum(clean[mask_spill, 2], clean[mask_spill, 1] + 10.0)
        # Keep outer contour crisply grounded (dark ink rim)
        w_rim = np.clip((2.5 - dist) / 2.5, 0.0, 1.0) * 0.25
        clean[rim] = clean[rim] * (1.0 - w_rim[rim, None]) + np.array([34.0, 26.0, 22.0]) * w_rim[rim, None]

    alpha_u8 = (alpha * 255.0).round().clip(0, 255).astype('uint8')
    alpha_u8[alpha_u8 < 16] = 0
    clear = alpha_u8 == 0
    if clear.any() and (~clear).any():
        iy, ix = ndi.distance_transform_edt(alpha_u8 < 128, return_distances=False, return_indices=True)
        clean[clear] = clean[iy[clear], ix[clear]]

    return Image.fromarray(np.dstack((clean.clip(0, 255).round().astype('uint8'), alpha_u8)), mode='RGBA')


def main():
    GAME_PACK.mkdir(parents=True, exist_ok=True)
    COMPOSER_PACK.mkdir(parents=True, exist_ok=True)
    records = []
    saved_files = []

    for b in BUILDINGS:
        img = unmatte_magenta(ART / b['src'])
        bbox = img.getchannel('A').getbbox()
        assert bbox is not None, b['key']
        x0, y0, x1, y1 = bbox
        # Pad 8px cleanly around cropped building
        cropped = img.crop((x0, y0, x1, y1))
        padded = Image.new('RGBA', (cropped.width + 16, cropped.height + 16), (0, 0, 0, 0))
        padded.paste(cropped, (8, 8))

        fname = f"{b['key']}.png"
        out_game = GAME_PACK / fname
        out_comp = COMPOSER_PACK / fname
        padded.save(out_game, optimize=True)
        shutil.copyfile(out_game, out_comp)
        saved_files.append(str(out_game))

        w, h = padded.size
        sw, sh = cropped.size
        sha = hashlib.sha256(out_game.read_bytes()).hexdigest()
        records.append(dict(
            id=f"telfaren_v1_{b['key']}",
            key=b['key'],
            name=b['name'],
            group='buildings',
            file=fname,
            imageWidth=w,
            imageHeight=h,
            sourceRect=[8, 8, sw, sh],
            pivot=[round(sw / 2.0, 1), sh],
            composerHeight=b['composerHeight'],
            worldWidth=b['worldWidth'],
            collisionRadius=b['collisionRadius'],
            touchesCanvasEdge=False,
            sha256=sha,
        ))
        print(f"Packaged {fname}: {w}x{h} (content {sw}x{sh})")

    manifest = dict(
        schemaVersion=1,
        id='telfaren-buildings-v1',
        name='THE END · Тел’фарен и Арталон · Постройки',
        assets=records,
    )
    payload = (json.dumps(manifest, ensure_ascii=False, indent=2) + '\n').encode('utf-8')
    (GAME_PACK / 'manifest.json').write_bytes(payload)
    (COMPOSER_PACK / 'manifest.json').write_bytes(payload)

    r = subprocess.run([sys.executable, str(CHECK_EDGES), *saved_files], capture_output=True, text=True)
    print('check-sprite-edges RC:', r.returncode)
    print(r.stdout)


if __name__ == '__main__':
    main()
