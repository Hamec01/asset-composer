"""Takes the last of the white paper out of the Telfaren atlases: holes in hats, slits in dark hair, the pale rim of lips.

Run it once after import-telfaren-artalon.py; places and sizes in the atlases do not change.
"""
import json
import sys
from pathlib import Path
import numpy as np
from PIL import Image
from scipy import ndimage

PACK = Path(__file__).resolve().parents[1] / "public/asset-packs/chibi-tokens-v1"


def grown(mask, near, steps):
    """The mask with its half-white edge, `steps` pixels and only through `near`."""
    return ndimage.binary_dilation(mask, iterations=steps, mask=near | mask)


def clean(name):
    path = PACK / f"{name}.png"
    image = np.array(Image.open(path).convert("RGBA"))
    colour = image[..., :3].astype(float)
    low, high = colour.min(-1), colour.max(-1)
    seen = image[..., 3] > 0
    grey = (high - low) < 26
    if name == "telfaren_hair":
        gone = grown(seen & grey & (low > 178), seen & grey & (low > 105), 3)
    elif name == "telfaren_headgear":
        marks, _ = ndimage.label(seen & grey & (low > 225))
        sizes = np.bincount(marks.ravel())
        sizes[0] = 0
        gone = grown(np.isin(marks, np.flatnonzero(sizes > 300)), seen & (low > 90), 3)
    else:
        # Only what is reached from outside: teeth stay.
        pale = seen & (low > 135)
        gone = pale & ndimage.binary_propagation(ndimage.binary_dilation(~seen) & pale, mask=pale)
        gone |= seen & ndimage.binary_dilation(gone) & (low > 110)
    image[gone] = 0
    Image.fromarray(image).save(path, optimize=True)
    print(name, int(gone.sum()), "pixels")


# Hair hanging behind the neck is painted under the face opening; on a chibi it would lie on the cheek. Where the head is, it goes.
# Width, centre and top of the hair on the head as in chibiTokenPack.ts, then the part behind the head, in head units:
# its left and upper edge, and its right edge above and at the neck, along the front strand.
BEHIND = {0: (160, -4, -162, 10, -55, 60, 60), 1: (178, -2, -162, 8, -68, 53, 46), 5: (172, 0, -166, 9, -40, 40, 56), 7: (176, -2, -162, 8, -60, 53, 46)}


def tuck():
    atlases = json.loads((PACK / "atlases.json").read_text(encoding="utf8"))
    x, y, w, h = atlases["anatomy"]["rects"][0]
    head = Image.open(PACK / "anatomy.png").convert("RGBA").crop((x, y, x + w, y + h)).getchannel("A")
    path = PACK / "telfaren_hair.png"
    image = np.array(Image.open(path).convert("RGBA"))
    for index, (width, centre, top, left, above, right, below) in BEHIND.items():
        x, y, w, h = atlases["telfaren_hair"]["rects"][index]
        scale = w / width
        shape = Image.new("L", (w, h))
        shape.paste(head.resize((round(134 * scale), round(156 * scale)), Image.LANCZOS), (round((-67 - centre + width / 2) * scale), round((-148 - top) * scale)))
        hidden = np.array(shape) / 255.0
        column, row = np.arange(w) / scale + centre - width / 2, np.arange(h) / scale + top
        edge = right + (below - right) * np.clip((row - above) / -above, 0, 1)
        hidden *= np.clip((edge[:, None] - column[None, :]) * scale / 2, 0, 1)
        hidden[:, column < left] = 0
        hidden[row < above] = 0
        part = image[y:y + h, x:x + w, 3]
        part[:] = np.minimum(part, 255 * (1 - hidden)).astype(np.uint8)
    image[image[..., 3] == 0] = 0
    Image.fromarray(image).save(path, optimize=True)


def weapons():
    """The hole eaten in the sabre's blade is filled again; the white left in the staff and in the cutlass guard goes."""
    rects = json.loads((PACK / "atlases.json").read_text(encoding="utf8"))["artalon_weapons"]["rects"]
    path = PACK / "artalon_weapons.png"
    image = np.array(Image.open(path).convert("RGBA"))
    x, y, w, h = rects[0]
    blade = image[y:y + h // 2, x:x + w]
    solid = blade[..., 3] > 200
    hole = ndimage.binary_fill_holes(solid) & ~solid
    steel = solid & (blade[..., :3].min(-1) > 110)
    near = ndimage.distance_transform_edt(~steel, return_distances=False, return_indices=True)
    filled = blade[..., :3][near[0], near[1]].astype(float)
    for _ in range(40):
        smooth = np.stack([ndimage.uniform_filter(filled[..., c], 3) for c in range(3)], -1)
        filled[hole] = smooth[hole]
    blade[hole, :3] = filled[hole].astype(np.uint8)
    blade[hole, 3] = 255
    for index, lowest in ((5, 185), (7, 200)):
        x, y, w, h = rects[index]
        part = image[y:y + h, x:x + w]
        low = part[..., :3].min(-1)
        rows = np.arange(h)[:, None] > (0 if index == 5 else h * .65)
        marks, count = ndimage.label((part[..., 3] > 0) & (low > lowest) & rows)
        for mark in range(1, count + 1):
            spot = marks == mark
            if spot.sum() >= 12 and low[spot].mean() > 212:
                part[grown(spot, (part[..., 3] > 0) & (low > 120), 1)] = 0
    Image.fromarray(image).save(path, optimize=True)


for atlas in sys.argv[1:] or ("telfaren_hair", "telfaren_headgear", "telfaren_lips"):
    if atlas not in ("tuck", "weapons"):
        clean(atlas)
if not sys.argv[1:] or "weapons" in sys.argv:
    weapons()
if not sys.argv[1:] or "tuck" in sys.argv:
    tuck()
