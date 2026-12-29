"""Convert Telfaren & Artalon 4x2 sprite sheets to transparent RGBA PNGs and register in atlases.json."""
import json
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

PACK = Path(__file__).resolve().parents[1] / 'public/asset-packs/chibi-tokens-v1'
ART = Path(r'C:\Users\Ham_h\.gemini\antigravity\brain\d3a69914-4795-4e39-b13e-343d2dbc7133')

SHEETS = {
    'telfaren_clothes': ('telfaren_clothes_1798540464710.jpg', 0),
    'artalon_armor': ('artalon_armor_1798540468940.jpg', 0),
    'telfaren_headgear': ('telfaren_headgear_1798540584675.jpg', 3500),
    'artalon_weapons': ('artalon_weapons_1798540529816.jpg', 90),
    'telfaren_hair': ('telfaren_hair_1798541547266.jpg', 35),
    'telfaren_eyes': ('telfaren_eyes_1798541554235.jpg', 0),
    'telfaren_noses': ('telfaren_noses_1798541620662.jpg', -1),
    'telfaren_lips': ('telfaren_lips_1798541619274.jpg', 0),
}


def unmatte_white_sheet(path, inner_hole_min_px=0):
    rgb = np.asarray(Image.open(path).convert('RGB'), dtype='float32')
    h, w = rgb.shape[:2]
    sat = rgb.max(axis=2) - rgb.min(axis=2)
    luma = rgb @ [0.299, 0.587, 0.114]
    near_white = (luma > 236.0) & (sat < 18.0)

    labels, num = ndi.label(near_white)
    # Exterior labels touching image border
    border_labels = set(np.unique(np.concatenate([labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]])))
    border_labels.discard(0)

    if inner_hole_min_px == -1:
        # Linework + soft underside shadow on white: convert brightness to translucent shadow alpha.
        alpha = np.clip((248.0 - luma) / 120.0, 0.0, 1.0)
        alpha[luma > 244.0] = 0.0
        # Dark ink lines stay full dark brown; soft shadows become semi-transparent warm-brown multiply tint.
        clean = np.empty_like(rgb)
        clean[..., 0] = 48.0
        clean[..., 1] = 30.0
        clean[..., 2] = 22.0
        alpha_u8 = (alpha * 255.0).round().clip(0, 255).astype('uint8')
        alpha_u8[alpha_u8 < 12] = 0
        return Image.fromarray(np.dstack((clean.astype('uint8'), alpha_u8)), mode='RGBA')

    bg = np.isin(labels, list(border_labels))
    if inner_hole_min_px > 0:
        # Strict pure-white mask for interior holes so metallic highlights stay intact.
        pure_white = (luma > 240.0) & (sat < 14.0) & ~bg
        in_labels, in_num = ndi.label(pure_white)
        in_counts = np.bincount(in_labels.ravel())
        for lbl in range(1, in_num + 1):
            if in_counts[lbl] > inner_hole_min_px:
                bg |= (in_labels == lbl)

    # Distance from background into foreground for crisp 1.5px anti-aliased edge without white halo
    fg = ~bg
    # Erode slightly any faint JPEG-ringed white halo pixels adjacent to bg
    halo = fg & ndi.binary_dilation(bg, iterations=2) & (luma > 210.0) & (sat < 22.0)
    fg = fg & ~halo
    bg = ~fg

    dist = ndi.distance_transform_edt(fg)
    alpha = np.clip(dist / 1.5, 0.0, 1.0)
    alpha[bg] = 0.0

    # Unpremultiply edge pixels against white (255, 255, 255)
    edge = (alpha > 0.0) & (alpha < 0.99)
    clean = rgb.copy()
    clean[edge] = (rgb[edge] - (1.0 - alpha[edge, None]) * 255.0) / np.maximum(0.25, alpha[edge, None])
    clean = clean.clip(0, 255)
    alpha_u8 = (alpha * 255.0).round().clip(0, 255).astype('uint8')
    alpha_u8[alpha_u8 < 16] = 0

    return Image.fromarray(np.dstack((clean.round().astype('uint8'), alpha_u8)), mode='RGBA')


def extract_8_rects(image, name):
    alpha = np.asarray(image.getchannel('A'))
    labels, _ = ndi.label(alpha > 24)
    sizes = np.bincount(labels.ravel())
    objects = [
        (s[1].start, s[0].start, s[1].stop, s[0].stop)
        for i, s in enumerate(ndi.find_objects(labels), 1)
        if sizes[i] > 80
    ]
    rects = []
    for row in range(2):
        for col in range(4):
            parts = [
                b for b in objects
                if int((b[0] + b[2]) / 2 * 4 / image.width) == col
                and int((b[1] + b[3]) / 2 * 2 / image.height) == row
            ]
            assert parts, (name, row, col)
            x0, y0 = min(b[0] for b in parts), min(b[1] for b in parts)
            x1, y1 = max(b[2] for b in parts), max(b[3] for b in parts)
            x0, y0 = max(0, x0 - 2), max(0, y0 - 2)
            x1, y1 = min(image.width, x1 + 2), min(image.height, y1 + 2)
            rects.append([x0, y0, x1 - x0, y1 - y0])
    return rects


def main():
    atlases = json.loads((PACK / 'atlases.json').read_text(encoding='utf-8'))
    for name, (fname, hole_min) in SHEETS.items():
        img = unmatte_white_sheet(ART / fname, inner_hole_min_px=hole_min)
        rects = extract_8_rects(img, name)
        out = PACK / f'{name}.png'
        img.save(out, optimize=True)
        atlases[name] = dict(file=f'{name}.png', width=img.width, height=img.height, rects=rects)
        print(f'{name:20s} {img.size} -> 8 rects: {[(r[2], r[3]) for r in rects]}')
    (PACK / 'atlases.json').write_text(json.dumps(atlases, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('Updated atlases.json successfully.')


if __name__ == '__main__':
    main()
