# Run by build_races.py: beards, noses, lips, eyes and brows.
def linear(u0, r0, s): return lambda u: r0 + (u - u0) / s


def neutral(im, a, top=.28, soft=.3):
    """A nose without its own skin: only its lines, shade and light, so that it sits on a face of any colour."""
    rgb = im.astype(float); lum = rgb @ [.3, .59, .11]; inside = a > .9; base = np.percentile(lum[inside], 62); skin = np.median(rgb[inside & (abs(lum - base) < 12)], 0)
    dark = np.clip((1 - lum / base) * 1.2 - .1, 0, 1); light = np.clip((lum / base - 1.04) * 2.2, 0, .55); red = np.clip(((rgb[..., 0] - rgb[..., 1]) - (skin[0] - skin[1])) / 90, 0, .45)
    al = np.maximum(np.maximum(dark, light), red); col = np.where((light > dark)[..., None], [255, 238, 220], np.where((red > dark)[..., None], [196, 70, 58], [58, 26, 16]))
    ys = np.nonzero(inside.any(1))[0]; t = (np.arange(im.shape[0]) - ys.min()) / max(1, ys.max() - ys.min()); al = al * a * np.clip((t - top) / soft, 0, 1)[:, None]
    return np.dstack([col, al * 255]).astype(np.float32)


# box, centre of the mouth gap, scale, painted nose to leave out, lowest unit
BEARDS = {"dwarf_beards_0": ((50, 108, 322, 678), (213, 184), .43, (207, 135)), "dwarf_beards_1": ((325, 108, 748, 545), (567, 186), .335, (567, 134)), "dwarf_beards_2": ((768, 104, 1020, 706), (911, 192), .43, (911, 131)),
          "dwarf_beards_3": ((1044, 110, 1340, 512), (1222, 196), .40, (1222, 142)), "dwarf_beards_extra_0": ((95, 72, 330, 682), (226, 172), .46, None), "dwarf_beards_extra_1": ((362, 84, 712, 432), (550, 186), .30, None),
          "dwarf_beards_extra_2": ((768, 72, 994, 378), (897, 166), .47, None), "dwarf_beards_extra_3": ((1052, 72, 1312, 722), (1212, 164), .45, None)}
sheets = {}
for key, (box, gap, s, nose) in BEARDS.items():
    im = matte(raw(key.rsplit("_", 1)[0], box), key == "dwarf_beards_2"); gx, gy = gap[0] - box[0], gap[1] - box[1]
    if nose:
        m = np.zeros(im.shape[:2], np.uint8); cv2.ellipse(m, (nose[0] - box[0], nose[1] - box[1]), (37, 24), 0, 0, 360, 255, -1, cv2.LINE_AA); im[..., 3] *= 1 - m / 255.
    if key == "dwarf_beards_2":  # the lip left in the gap
        r, g, b = im[..., 0], im[..., 1], im[..., 2]; yy = np.arange(im.shape[0])[:, None]; lip = cv2.dilate(((r - b > 22) & (r > 90) & (yy < gy + 45) & (yy > gy + 4)).astype(np.uint8), np.ones((5, 5))); im[..., :3] = cv2.inpaint(np.clip(im[..., :3], 0, 255).astype(np.uint8), lip, 4, cv2.INPAINT_TELEA)
    end = np.nonzero(im[..., 3] > 30)[0].max(); ux, uy = 12, -31; limit = 60; low = uy + (end - gy) * s
    if low <= limit: ymap = linear(uy, gy, s)
    else: tip = (end - gy) * .3; yu = [-240, uy + 18, limit - min(tip * s * .8, 32), limit, limit + 40]; yr = [gy + (-240 - uy) / s, gy + 18 / s, end - tip, end, end + 90]; ymap = PchipInterpolator(yu, yr)
    sheets.setdefault(key.rsplit("_", 1)[0], []).append((key, draw(im, linear(ux, gx, s), ymap, -110, -130, 130, 80)))
for name, rows in sheets.items():
    for (key, _), p in zip(rows, pack(name, [(f, -110, -130) for _, f in rows])): by[key].update(p)

cells = []
for box in ((110, 262, 330, 490), (390, 262, 608, 490), (655, 262, 872, 490), (915, 262, 1168, 492)):
    im = raw("dwarf_noses", box); a = matte(im)[..., 3] / 255; cells.append((draw(neutral(im, a), linear(15, im.shape[1] / 2, .148), linear(-47, im.shape[0] / 2, .148), -20, -80, 50, -10), -20, -80))
for i, p in enumerate(pack("dwarf_noses", cells)): by[f"dwarf_noses_{i}"].update(p)

cells = []
for box, s in (((140, 230, 265, 458), .085), ((455, 112, 612, 295), .125)):
    im = raw("elf_face_details", box); a = matte(im)[..., 3] / 255; cells.append((draw(neutral(im, a, .1, .5), linear(15, im.shape[1] / 2, s), linear(-46, im.shape[0] / 2, s), -20, -80, 50, -10), -20, -80))
for box in ((732, 440, 920, 550), (1044, 448, 1222, 550)):
    im = matte(raw("elf_face_details", box)); cells.append((draw(im, linear(12, im.shape[1] / 2, .135), linear(-28, im.shape[0] / 2, .135), -20, -60, 50, 0), -20, -60))
for key, p in zip(("elf_noses_0", "elf_noses_1", "elf_mouths_0", "elf_mouths_1"), pack("elf_face_details", cells)): by[key].update(p)
for i in range(2): by[f"elf_mouths_{i}"]["slot"] = "token_mouth"


def two(a, b, seats):
    """A pair from two pictures; seat = where the middle of each goes and its width and height in units."""
    out = None
    for im, (x, y, w, h) in zip((a, b), seats):
        ys, xs = np.nonzero(im[..., 3] > 20); cx, cy = (xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2
        d = draw(im, linear(x, cx, w / (xs.max() - xs.min())), linear(y, cy, h / (ys.max() - ys.min())), -60, -130, 90, 0); out = d if out is None else np.where(d[..., 3:] > out[..., 3:], d, out)
    return out, -60, -130


# Elf's violet eyes: the source has one eye only, the far one is its narrower mirror picture. The rest of the sheet stays.
sheet = cv2.cvtColor(cv2.imread(str(PACK / "elf_eyes.png"), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA).astype(np.float32); one = matte(raw("elf_eyes", (1128, 112, 1312, 232))); cells = []
if by["elf_eyes_3"]["index"] == 3 and len(atlases["elf_eyes"]["rects"]) == 4:
    for i in range(3):
        x, y, w, h = atlases["elf_eyes"]["rects"][i]; m = by[f"elf_eyes_{i}"]; im = sheet[y:y + h, x:x + w]; cells.append((draw(im, linear(m["x"] - m["width"] / 2, 0, m["width"] / w), linear(m["y"] - m["height"] / 2, 0, m["height"] / h), -60, -130, 90, 0), -60, -130))
    cells.append(two(one, one[:, ::-1], ((-5, -64, 37, 24), (35, -64, 20, 23))))
    for i, p in enumerate(pack("elf_eyes", cells)): by[f"elf_eyes_{i}"].update(p)


def glow(im):
    """Light on white paper back to light alone."""
    p = im.astype(float); lo, hi = p.min(2), p.max(2); a = np.clip(np.maximum(1.03 - lo / 244, (hi - lo) / 118), 0, 1); a[a < .06] = 0
    return np.dstack([np.clip((p - (1 - a[..., None]) * 248) / np.maximum(a[..., None], .06), 0, 255), a * 255]).astype(np.float32)


def sockets(name, near, far, sn, sf, cn, cf):
    out = None
    for box, s, c, at in ((near, sn, cn, (3, -61.5)), (far, sf, cf, (48, -63.5))):
        d = draw(glow(raw(name, box)), linear(at[0], c[0] - box[0], s), linear(at[1], c[1] - box[1], s), -60, -130, 90, 0); out = d if out is None else np.where(d[..., 3:] > out[..., 3:], d, out)
    return out, -60, -130


cells = [sockets("skeleton_eyes", (45, 130, 225, 262), (238, 135, 338, 262), .23, .2, (132, 200), (282, 200)), sockets("skeleton_eyes", (425, 82, 585, 256), (605, 110, 715, 256), .22, .19, (505, 200), (655, 205)),
         sockets("skeleton_eyes", (775, 80, 918, 236), (965, 90, 1085, 232), .25, .22, (855, 195), (1008, 200))]
yy, xx = np.mgrid[0:260, 0:300] / PX; spark = np.zeros((260, 300, 4), np.float32)
for cx, cy, r in ((3, -60, 3.2), (47.5, -62, 2.6)):
    d = np.hypot(xx - 60 - cx, yy - 130 - cy); a = np.maximum(np.clip(1.3 - d / r, 0, 1), .45 * np.exp(-(d / (r * 1.9)) ** 2)); core = np.clip(1.2 - d / (r * .7), 0, 1)[..., None]; new = np.dstack([[214, 72, 38] * (1 - core) + np.array([255, 214, 150]) * core, a * 255]); spark = np.where(new[..., 3:] > spark[..., 3:], new, spark)
cells.append((spark.astype(np.float32), -60, -130))
for i, p in enumerate(pack("skeleton_eyes", cells)): by[f"skeleton_eyes_{i}"].update(p)
by["skeleton_eyes_3"]["name"] = "Глаза скелета · гаснущие искры"

cells = []
for near, far in (((42, 118, 335, 318), (390, 118, 640, 318)), ((78, 470, 304, 582), (382, 470, 606, 582)), ((748, 118, 992, 240), (1046, 118, 1290, 240)), ((718, 422, 1000, 592), (1060, 422, 1352, 592))):
    pair = []
    for box in (near, far):
        im = matte(raw("dwarf_brows", box)); r, g, b = im[..., 0], im[..., 1], im[..., 2]; skin = (r > 185) & (g > 120) & (r - b < 120); skin = cv2.dilate(skin.astype(np.uint8), np.ones((3, 3))) > 0
        if near[0] == 718 and box is near: skin[:, 60:135] &= (r[:, 60:135] > 205) & (g[:, 60:135] > 150)  # the copper ring
        im[..., 3][skin] = 0; marks, n = label(im[..., 3] > 60); sizes = np.bincount(marks.ravel()); im[..., 3][np.isin(marks, [i for i in range(1, n + 1) if sizes[i] < 250])] = 0; pair.append(im)
    tall = 20 if near[1] == 118 and near[0] < 100 else 14 if near[1] == 470 else 17; cells.append(two(*pair, ((-5, -84, 40, tall), (36, -84.5, 23, tall - 1))))
for i, p in enumerate(pack("dwarf_brows", cells)): by[f"dwarf_brows_{i}"].update(p)
