"""Cuts the race parts (elves, dwarves, skeletons) out of their uncut pictures and seats them on the heads.

python scripts/races/build_races.py [folder with *_raw.png; its own raw/ when left out]
base/ holds the sheets and places as first cut: every run starts from them, so it can be repeated without harm.
Hair has two layers: the front lies over the face, the back hangs behind the body. Ears are never part of the hair:
each head carries its own ear above the hair, so its colour is always that of the skin.
All places are in units of the head bone (x to the right, y down), as in races-v1.json.
"""
import json, sys
from pathlib import Path
import cv2
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import label

HERE = Path(__file__).resolve().parent; RAW = Path(sys.argv[1]) if len(sys.argv) > 1 else HERE / "raw"; BASE = HERE / "base"; PACK = Path(__file__).resolve().parents[2] / "public/asset-packs/chibi-tokens-v1"
PX = 2.0  # pixels for one unit
atlases = json.loads((PACK / "atlases.json").read_text(encoding="utf8")) | json.loads((BASE / "atlases.json").read_text(encoding="utf8"))
modules = json.loads((BASE / "races-v1.json").read_text(encoding="utf8")); by = {m["id"]: m for m in modules}


def raw(name, box=None):
    im = cv2.cvtColor(cv2.imread(str(RAW / f"{name}_raw.png")), cv2.COLOR_BGR2RGB)
    return im if box is None else im[box[1]:box[3], box[0]:box[2]].copy()


def matte(im, silver=False):
    """Alpha from the white paper: the outside, and white gaps shut in by hair. Edges lose the white mixed into them. Only grey hair is itself nearly white."""
    lo, hi = im.min(2).astype(int), im.max(2).astype(int)
    white = (lo >= 230) & (hi - lo <= 14) if silver else lo >= 200; marks, n = label(white); edge = set(np.unique(np.concatenate([marks[0], marks[-1], marks[:, 0], marks[:, -1]]))) - {0}
    bg = np.isin(marks, list(edge)); sizes = np.bincount(marks.ravel()); means = np.bincount(marks.ravel(), lo.ravel()) / np.maximum(sizes, 1)
    bg |= np.isin(marks, [i for i in range(1, n + 1) if i not in edge and sizes[i] > (60 if silver else 5) and means[i] > (246 if silver else 0)])
    near = cv2.dilate(bg.astype(np.uint8), np.ones((7, 7))) > 0; dark = cv2.erode(im.min(2), np.ones((7, 7))).astype(float)
    a = np.where(bg, 0, np.where(near, np.clip((248 - lo) / np.maximum(248 - np.minimum(dark, 200), 1) * 1.15, 0, 1), 1.0)); a[(a < .12)] = 0
    rgb = np.where(a[..., None] > 0, (im - (1 - a[..., None]) * 250) / np.maximum(a[..., None], .12), im); rgb = np.clip(rgb, 0, 255)
    marks, n = label(a > .3); sizes = np.bincount(marks.ravel()); a[np.isin(marks, [i for i in range(1, n + 1) if sizes[i] < 40])] = 0
    return np.dstack([rgb, a * 255]).astype(np.float32)


def area(shape, points, soft=0.0):
    m = np.zeros(shape[:2], np.uint8); cv2.fillPoly(m, [np.round(np.array(points) * 16).astype(np.int32)], 255, cv2.LINE_AA, 4)
    return (cv2.GaussianBlur(m, (0, 0), soft) if soft else m) / 255


def draw(im, xmap, ymap, x0, y0, x1, y1):
    """The picture on a canvas of units; xmap/ymap give raw pixels for units. Drawn 3x as fine, then made smaller."""
    k = 3; w, h = int(round((x1 - x0) * PX)), int(round((y1 - y0) * PX))
    xs = xmap(x0 + (np.arange(w * k) + .5) / (PX * k)).astype(np.float32); ys = ymap(y0 + (np.arange(h * k) + .5) / (PX * k)).astype(np.float32)
    p = im.copy(); p[..., :3] *= p[..., 3:] / 255
    p = cv2.remap(p, np.tile(xs, (h * k, 1)), np.tile(ys[:, None], (1, w * k)), cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    p = cv2.resize(p, (w, h), interpolation=cv2.INTER_AREA); p[..., :3] = np.where(p[..., 3:] > 0, p[..., :3] * 255 / np.maximum(p[..., 3:], 1e-3), 0)
    return np.clip(p, 0, 255)


def pack(name, cells):
    """One sheet of cells side by side; cell = (picture, left, top). Returns the module fields of every cell."""
    out, rects, fields, x = [], [], [], 8; tall = max(c[0].shape[0] for c in cells) + 16
    for im, left, top in cells:
        ys, xs = np.nonzero(im[..., 3] > 6); a, b, c, d = xs.min(), ys.min(), xs.max() + 1, ys.max() + 1
        out.append((im[b:d, a:c], x)); rects.append([x, 8, int(c - a), int(d - b)]); x += int(c - a) + 16
        w, h = (c - a) / PX, (d - b) / PX; fields.append(dict(index=len(rects) - 1, width=round(float(w), 2), height=round(float(h), 2), x=round(float(left + a / PX + w / 2), 2), y=round(float(top + b / PX + h / 2), 2)))
    sheet = np.zeros((tall, x, 4), np.uint8)
    for im, at in out: sheet[8:8 + im.shape[0], at:at + im.shape[1]] = im
    cv2.imwrite(str(PACK / f"{name}.png"), cv2.cvtColor(sheet, cv2.COLOR_RGBA2BGRA)); atlases[name] = {**atlases[name], "width": x, "height": tall, "rects": rects}
    return fields


# ---------- Heads: the ear once more, above the hair ----------
EARS = {"elf_heads": [(0, 126), (30, 133), (60, 141), (90, 151), (106, 162), (110, 172), (104, 184), (107, 196), (107, 214), (108, 219), (96, 222), (84, 223), (60, 208), (30, 180), (0, 142)],
        "dwarf_heads": [(0, 118), (12, 132), (30, 131), (46, 139), (58, 154), (62, 172), (66, 192), (67, 212), (63, 222), (48, 230), (30, 224), (18, 204), (0, 172)]}
earAt = {}
for name, points in EARS.items():
    sheet = cv2.cvtColor(cv2.imread(str(BASE / f"{name}.png"), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA); rects = atlases[name]["rects"][:4]; first = rects[0]; cells = []
    sheet = sheet[:max(r[1] + r[3] for r in rects) + 16]; grown = np.zeros((sheet.shape[0] + 260, sheet.shape[1], 4), np.uint8); grown[:sheet.shape[0]] = sheet; at = 16
    for i, (x, y, w, h) in enumerate(rects):
        m = by[f"{name}_{i}"]; s = np.array([w / first[2], h / first[3]]); pts = np.array(points) * s; im = sheet[y:y + h, x:x + w].copy()
        im[..., 3] = (im[..., 3] * area(im.shape, pts, .8)).astype(np.uint8); ys, xs = np.nonzero(im[..., 3] > 6); b, d, a, c = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        grown[sheet.shape[0] + 8:sheet.shape[0] + 8 + d - b, at:at + c - a] = im[b:d, a:c]; cells.append([at, sheet.shape[0] + 8, int(c - a), int(d - b)]); at += int(c - a) + 16
        ux, uy = m["width"] / w, m["height"] / h; left, top = m["x"] - m["width"] / 2, m["y"] - m["height"] / 2
        m["layers"] = [dict(index=4 + i, width=round((c - a) * ux, 2), height=round((d - b) * uy, 2), x=round(left + (a + c) / 2 * ux, 2), y=round(top + (b + d) / 2 * uy, 2), depth=105)]
        if i == 0: earAt[name] = pts * [ux, uy] + [left, top]
    cv2.imwrite(str(PACK / f"{name}.png"), cv2.cvtColor(grown, cv2.COLOR_RGBA2BGRA)); atlases[name] = {**atlases[name], "rects": rects + cells, "width": grown.shape[1], "height": grown.shape[0]}

# ---------- Hair ----------
# box in the raw sheet; seat = hair's left edge, face's right edge, crown, chin; cut = taken from the front layer; ear = painted ear to fill in; back = has a layer behind the body
HAIR = {
 "elf_hair_0": dict(lock=(160, -20), box=(16, 57, 305, 560), seat=(65, 262, 16, 262), ear=[(42, 112), (65, 116), (122, 141), (126, 184), (105, 180), (75, 149)], edge=63, back=1,
    cut=[(230, 92), (205, 88), (185, 97), (170, 118), (160, 138), (158, 200), (157, 260), (160, 300), (170, 350), (180, 400), (190, 503), (275, 503), (268, 420), (262, 360), (258, 300), (260, 250), (261, 150), (256, 110), (245, 92)]),
 "elf_hair_1": dict(lock=(183, -19), box=(342, 57, 656, 566), seat=(80, 272, 16, 262), ear=[(62, 111), (85, 116), (144, 143), (146, 184), (125, 180), (90, 150)], edge=84, back=1,
    cut=[(217, 85), (205, 100), (190, 120), (176, 136), (174, 170), (183, 220), (185, 250), (178, 285), (183, 320), (184, 360), (175, 395), (170, 440), (165, 509), (262, 509), (240, 420), (250, 370), (258, 330), (257, 260), (266, 200), (270, 150), (274, 110), (262, 86)]),
 "elf_hair_2": dict(lock=(155, -20), box=(703, 57, 998, 464), seat=(62, 262, 16, 258), back=1,
    cut=[(235, 88), (210, 82), (192, 92), (180, 112), (166, 138), (156, 150), (153, 190), (153, 230), (162, 250), (190, 310), (228, 296), (249, 250), (253, 235), (249, 200), (247, 165), (253, 140), (255, 120), (248, 97)]),
 "elf_hair_3": dict(lock=(174, -18), box=(1018, 57, 1336, 499), seat=(80, 270, 16, 262), ear=[(60, 111), (85, 117), (144, 146), (146, 184), (122, 180), (85, 150)], edge=81, back=1,
    cut=[(258, 88), (238, 82), (231, 97), (225, 125), (208, 143), (161, 147), (165, 175), (174, 200), (176, 225), (168, 250), (167, 280), (172, 308), (160, 330), (165, 442), (222, 442), (218, 400), (220, 340), (225, 300), (232, 275), (250, 250), (262, 235), (270, 215), (268, 180), (264, 150), (262, 115)]),
 "elf_hair_extra_0": dict(box=(49, 41, 318, 377), seat=(52, 238, 36, 242), ear=[(38, 156), (60, 159), (110, 174), (110, 214), (85, 204), (55, 184)], edge=47,
    cut=[(160, 116), (150, 128), (139, 180), (137, 222), (142, 252), (210, 252), (219, 230), (231, 205), (237, 165), (235, 130), (200, 119)]),
 "elf_hair_extra_1": dict(box=(411, 397, 680, 723), seat=(22, 238, 16, 224), ear=[(32, 134), (60, 138), (109, 155), (109, 192), (98, 197), (60, 170)], back=1,
    cut=[(222, 88), (213, 115), (196, 140), (170, 163), (135, 183), (134, 215), (142, 255), (170, 325), (210, 325), (222, 285), (234, 250), (239, 200), (239, 150), (233, 115)]),
 "elf_hair_extra_2": dict(off=[(187, 180), (233, 120), (232, 200), (226, 238), (187, 238)], lock=(149, -17), box=(762, 61, 1030, 729), seat=(38, 235, 16, 222), ear=[(26, 133), (55, 138), (102, 156), (102, 194), (85, 190), (50, 165)], edge=39, back=1, drop=(320, 400),
    cut=[(153, 96), (146, 120), (143, 160), (150, 198), (138, 200), (136, 230), (137, 330), (130, 400), (128, 668), (240, 668), (225, 310), (231, 250), (232, 205), (236, 170), (237, 120), (233, 100), (205, 98)]),
 "elf_hair_extra_3": dict(lock=(161, -17), box=(1026, 383, 1291, 703), seat=(55, 238, 36, 238), ear=[(42, 152), (70, 157), (118, 175), (118, 210), (98, 205), (66, 183)], edge=47,
    cut=[(160, 116), (152, 140), (150, 170), (162, 205), (143, 205), (141, 225), (146, 262), (214, 262), (219, 222), (232, 200), (238, 160), (236, 125), (210, 120)]),
 "elf_hair_male_0": dict(off=[(228, 290), (262, 250), (296, 166), (333, 166), (333, 320), (228, 320)], box=(0, 132, 334, 749), seat=(72, 304, 18, 303), ear=[(43, 141), (75, 147), (138, 179), (139, 233), (115, 226), (75, 189)], edge=66, back=1,
    cut=[(193, 100), (186, 130), (172, 158), (169, 200), (170, 262), (166, 300), (163, 380), (168, 420), (200, 617), (333, 617), (333, 166), (307, 166), (304, 150), (299, 106), (265, 108)]),
 "elf_hair_male_1": dict(off=[(285, 250), (308, 162), (341, 162), (341, 300), (280, 308), (240, 298)], lock=(187, -16), box=(338, 132, 680, 737), seat=(85, 318, 18, 303), ear=[(62, 141), (95, 147), (154, 177), (155, 233), (130, 226), (92, 189)], edge=85, back=1,
    cut=[(210, 102), (201, 130), (186, 152), (181, 175), (187, 262), (178, 290), (184, 360), (184, 420), (175, 470), (195, 605), (341, 605), (341, 162), (321, 162), (316, 112), (310, 103), (275, 107)]),
 "elf_hair_male_2": dict(box=(709, 112, 1044, 472), seat=(45, 296, 35, 322), ear=[(43, 162), (75, 169), (126, 195), (138, 253), (110, 241), (70, 209)],
    cut=[(134, 251), (180, 256), (200, 208), (250, 192), (285, 152), (291, 118), (297, 118), (299, 185), (312, 232), (312, 335), (152, 335), (147, 280)]),
 "elf_hair_male_3": dict(box=(1047, 61, 1343, 533), seat=(65, 290, 72, 357), ear=[(40, 194), (70, 200), (129, 227), (130, 281), (108, 266), (65, 232)],
    cut=[(170, 172), (168, 210), (158, 235), (158, 285), (151, 300), (152, 322), (170, 368), (295, 368), (295, 200), (292, 186), (284, 178), (240, 182)]),
 "dwarf_hair_0": dict(box=(53, 37, 297, 367), seat=(33, 224, 126, 304), up=.72, last=30,
    cut=[(56, 215), (52, 190), (56, 165), (70, 149), (90, 140), (110, 139), (130, 145), (148, 163), (158, 180), (194, 178), (195, 150), (243, 150), (243, 325), (125, 312), (118, 293), (95, 276), (82, 271), (66, 262), (58, 240)]),
 "dwarf_hair_1": dict(off=[(112, 43), (130, 47), (155, 60), (180, 79), (181, 105), (172, 184), (264, 196), (282, 175), (289, 120), (296, 60), (200, 0), (110, 0)], box=(342, 81, 701, 350), seat=(100, 288, 19, 204), ear=[(118, 126), (134, 118), (148, 124), (148, 176), (132, 172), (118, 147)], back=1,
    cut=[(112, 43), (130, 47), (155, 60), (180, 79), (181, 105), (175, 135), (170, 155), (174, 184), (176, 240), (262, 240), (262, 198), (282, 175), (289, 120), (296, 60), (200, 0), (110, 0)]),
 "dwarf_hair_2": dict(lock=(142, -18), box=(717, 61, 1006, 499), seat=(45, 253, 18, 228), ear=[(82, 153), (98, 143), (118, 148), (119, 200), (100, 194), (84, 174)], below=375,
    cut=[(156, 100), (146, 118), (137, 140), (136, 165), (142, 190), (151, 208), (152, 238), (240, 238), (245, 205), (249, 185), (250, 150), (246, 100), (213, 102)]),
 "dwarf_hair_3": dict(lock=(130, -18), box=(1039, 45, 1336, 387), seat=(48, 240, 40, 242), ear=[(86, 98), (103, 91), (120, 96), (120, 120), (102, 140), (88, 120)], back=1,
    cut=[(163, 122), (160, 140), (150, 165), (138, 180), (128, 200), (128, 225), (135, 280), (215, 290), (228, 250), (240, 215), (240, 175), (232, 160), (226, 122), (198, 118)]),
}
HEAD = {"elf": (-66, 62, -150, -9), "dwarf": (-63, 62, -146, -9)}


def fill(im, points, edge):
    """Hair where the ear was painted: the strands from just below go up under the ear, the rest is closed smoothly."""
    m = area(im.shape, points) > .3; a = im[..., 3].copy(); rgb = np.clip(im[..., :3], 0, 255).astype(np.uint8); done = cv2.inpaint(rgb, m.astype(np.uint8) * 255, 4, cv2.INPAINT_TELEA)
    out = im.copy(); out[..., :3][m] = done[m]; out[..., 3][m] = 255
    if edge is not None: out[..., 3][m & (np.arange(im.shape[1])[None, :] < edge)] = 0
    return out


sheets = {}
for key, h in HAIR.items():
    im = matte(raw(key.rsplit("_", 1)[0], h["box"]), key in ("elf_hair_0", "elf_hair_extra_1", "elf_hair_male_0"))
    if "below" in h: im[h["below"]:, 60:, 3] = 0  # the neighbour underneath
    if "ear" in h: im = fill(im, h["ear"], h.get("edge"))
    if "drop" in h:
        a, b = h["drop"]; t = np.linspace(0, 1, 40)[:, None, None]; im = np.concatenate([im[:a], im[a:a + 40] * (1 - t) + im[b:b + 40] * t, im[b + 40:]])
    kind = key.split("_")[0]; L, R, T, C = h["seat"]; tl, tr, tt, tc = HEAD[kind]; sx, sy = (tr - tl) / (R - L), (tc - tt) / (C - T)
    end = np.nonzero(im[..., 3] > 30)[0].max(); low = tc + (end - C) * sy; limit = h.get("last", 64)
    if low <= limit: yu, yr = [-400, tc, low + 60], [C - (tc + 400) / sy, C, end + 60 / sy]
    else:  # long hair is made shorter between the chin and its tips, the tips keep their shape
        tip = min(80, (end - C) * .5); tipU = min(tip * sy * .85, (limit - tc) * .6); yu, yr = [-400, tc - 40, tc, limit - tipU, limit, limit + 60], [C - (tc + 400) / sy, C - 40 / sy, C, end - tip, end, end + 60 * tip / tipU]
    ymap = PchipInterpolator(yu, yr); xmap = lambda u, L=L, tl=tl, sx=sx: L + (u - tl) / sx
    if "lock" in h:  # the strand by the cheek goes aside, the eye stays open
        a, b = h["lock"]; xmap = PchipInterpolator([tl - 80, tl, b, tr, tr + 80], [L - 80 * (a - L) / (b - tl), L, a, R, R + 80 / sx])
    if "up" in h: ymap = PchipInterpolator([tt - 100, tt, *[u for u in yu if u > tt]], [T - 100 / sy / h["up"], T, *[v for u, v in zip(yu, yr) if u > tt]])
    x0, y0, x1, y1 = -130, -260, 130, 100; whole = im.copy()
    if "off" in h: whole[..., 3] *= 1 - area(im.shape, h["off"], .7)
    back = draw(whole, xmap, ymap, x0, y0, x1, y1); f = im.copy(); hole = area((im.shape[0] + (h["drop"][1] - h["drop"][0] if "drop" in h else 0), im.shape[1]), h["cut"], .7)
    if "drop" in h: a, b = h["drop"]; hole = np.concatenate([hole[:a], hole[b:]])
    f[..., 3] *= 1 - hole
    marks, n = label(f[..., 3] > 60); sizes = np.bincount(marks.ravel()); f[..., 3][np.isin(marks, [i for i in range(1, n + 1) if sizes[i] < 120])] = 0
    front = draw(f, xmap, ymap, x0, y0, x1, y1)
    ear = (earAt[f"{kind}_heads"] - [x0, y0]) * PX; shade = area(front.shape, ear); shade = np.clip(cv2.GaussianBlur(cv2.dilate(shade, np.ones((3, 3))), (0, 0), 1.6), 0, 1)
    if key not in ("dwarf_hair_3",): front[..., :3] *= 1 - .38 * shade[..., None]
    if h.get("back"):  # what lies behind is darker, the face stands out from it
        behind = back.copy(); behind[..., :3] *= .82
    sheets.setdefault(key.rsplit("_", 1)[0], []).append((key, front, behind if h.get("back") else None, x0, y0))
for name, rows in sheets.items():
    cells = [(f, x, y) for _, f, _, x, y in rows]; backs = [(k, b, x, y) for k, _, b, x, y in rows if b is not None]; places = pack(name, cells + [(b, x, y) for _, b, x, y in backs])
    for (key, *_), p in zip(rows, places): by[key].pop("layers", None); by[key].update(p)
    for (key, *_), p in zip(backs, places[len(rows):]): by[key]["layers"] = [{**p, "depth": -220}]

exec((Path(__file__).with_name("build_faces.py")).read_text(encoding="utf8"))

atlases["seated_palm_bone"] = {**atlases["seated_palm_warm"], "file": "seated_palm_bone.png"}
(PACK / "atlases.json").write_text(json.dumps(atlases, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
(PACK / "races-v1.json").write_text(json.dumps(modules, ensure_ascii=False, indent=2) + "\n", encoding="utf8", newline="\n")
