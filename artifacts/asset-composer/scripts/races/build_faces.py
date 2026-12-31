# Run by build_races.py: beards, noses, lips, eyes and brows.
def linear(u0, r0, s): return lambda u: r0 + (u - u0) / s


def neutral(im, a, top=.28, soft=.3):
    """A nose without its own skin: only its lines, shade and light, so that it sits on a face of any colour."""
    rgb = im.astype(float); lum = rgb @ [.3, .59, .11]; inside = a > .9; base = np.percentile(lum[inside], 62); skin = np.median(rgb[inside & (abs(lum - base) < 12)], 0)
    dark = np.clip((1 - lum / base) * 1.2 - .1, 0, 1); light = np.clip((lum / base - 1.04) * 2.2, 0, .55); red = np.clip(((rgb[..., 0] - rgb[..., 1]) - (skin[0] - skin[1])) / 90, 0, .45)
    al = np.maximum(np.maximum(dark, light), red); col = np.where((light > dark)[..., None], [255, 238, 220], np.where((red > dark)[..., None], [196, 70, 58], [58, 26, 16]))
    ys = np.nonzero(inside.any(1))[0]; t = (np.arange(im.shape[0]) - ys.min()) / max(1, ys.max() - ys.min()); al = al * a * np.clip((t - top) / soft, 0, 1)[:, None]
    return np.dstack([col, al * 255]).astype(np.float32)


# box, centre of the mouth gap, height scale, painted nose to leave out; seat = middle of the near sideburn and the far edge of the beard, which go to the ear and to the far cheek;
# far = the stub of the far sideburn with the cheek behind the moustache, not seen on a head turned like ours; drop = rows left out of long braids
BEARDS = {
 "dwarf_beards_0": dict(box=(50, 108, 322, 678), gap=(213, 184), s=.42, nose=(207, 135), seat=(84, 298), drop=(410, 480), far=[(238, 100), (244, 142), (256, 149), (266, 167), (276, 189), (290, 203), (325, 211), (325, 100)]),
 "dwarf_beards_1": dict(box=(325, 108, 748, 545), gap=(567, 186), s=.35, nose=(567, 134), seat=(432, 700), far=[(604, 100), (606, 136), (640, 156), (690, 178), (760, 190), (760, 100)]),
 "dwarf_beards_2": dict(box=(768, 104, 1020, 706), gap=(911, 192), s=.44, nose=(911, 131), seat=(800, 1000), drop=(385, 435), far=[(936, 95), (943, 136), (956, 144), (966, 164), (974, 189), (984, 202), (1022, 209), (1022, 95)]),
 "dwarf_beards_3": dict(box=(1044, 110, 1340, 512), gap=(1222, 196), s=.40, nose=(1222, 142), seat=(1080, 1315), far=[(1252, 100), (1258, 151), (1270, 159), (1280, 179), (1290, 204), (1304, 213), (1342, 216), (1342, 100)]),
 "dwarf_beards_extra_0": dict(box=(95, 72, 330, 682), gap=(226, 172), s=.46, seat=(122, 300), far=[(258, 66), (264, 118), (276, 129), (284, 149), (296, 171), (314, 171), (332, 158), (332, 66)]),
 "dwarf_beards_extra_1": dict(box=(362, 84, 712, 432), gap=(550, 186), s=.30),
 "dwarf_beards_extra_2": dict(box=(768, 72, 994, 378), gap=(897, 156), s=.41, seat=(800, 980), far=[(936, 66), (941, 116), (952, 124), (962, 149), (975, 167), (988, 158), (996, 66)]),
 "dwarf_beards_extra_3": dict(box=(1052, 72, 1312, 722), gap=(1212, 164), s=.45, seat=(1092, 1287), drop=(250, 385), far=[(1236, 66), (1243, 116), (1256, 123), (1266, 144), (1276, 167), (1290, 171), (1314, 158), (1314, 66)]),
}
sheets = {}
for key, h in BEARDS.items():
    box, s = h["box"], h["s"]; im = matte(raw(key.rsplit("_", 1)[0], box), key == "dwarf_beards_2"); gx, gy = h["gap"][0] - box[0], h["gap"][1] - box[1]
    if "nose" in h:
        m = np.zeros(im.shape[:2], np.uint8); cv2.ellipse(m, (h["nose"][0] - box[0], h["nose"][1] - box[1]), (37, 24), 0, 0, 360, 255, -1, cv2.LINE_AA); im[..., 3] *= 1 - m / 255.
    if key == "dwarf_beards_2":  # the lip left in the gap
        r, g, b = im[..., 0], im[..., 1], im[..., 2]; yy = np.arange(im.shape[0])[:, None]; lip = cv2.dilate(((r - b > 22) & (r > 90) & (yy < gy + 45) & (yy > gy + 4)).astype(np.uint8), np.ones((5, 5))); im[..., :3] = cv2.inpaint(np.clip(im[..., :3], 0, 255).astype(np.uint8), lip, 4, cv2.INPAINT_TELEA)
    if "far" in h: im[..., 3] *= 1 - area(im.shape, [(x - box[0], y - box[1]) for x, y in h["far"]], .8)
    if "seat" in h:  # the near sideburn thins out in front of the ear instead of ending like a post
        yy, xx = np.mgrid[0:im.shape[0], 0:im.shape[1]].astype(np.float32); near = h["seat"][0] - box[0]; up = (yy - 4) / 52 + .10 * np.sin(xx * .9) + .06 * np.sin(xx * 2.3); wide = 9 + np.clip((yy - 4) / 40, 0, 1) * 30
        im[..., 3] *= np.where(yy < 70, np.clip(up, 0, 1) * np.where((yy < 44) & (xx < gx - 60), np.clip((wide - abs(xx - near)) / 6, 0, 1), 1), 1) if gx - near > 60 else 1
    if "drop" in h:
        a, b = h["drop"][0] - box[1], h["drop"][1] - box[1]; k = np.linspace(0, 1, 30)[:, None, None]; im = np.concatenate([im[:a], im[a:a + 30] * (1 - k) + im[b:b + 30] * k, im[b + 30:]])
    end = np.nonzero(im[..., 3] > 30)[0].max(); ux, uy = 12, -31; limit = 64; low = uy + (end - gy) * s
    if low <= limit: ymap = linear(uy, gy, s)
    else: tip = (end - gy) * .3; yu = [-240, uy + 18, limit - min(tip * s * .8, 34), limit, limit + 40]; yr = [gy + (-240 - uy) / s, gy + 18 / s, end - tip, end, end + 90]; ymap = PchipInterpolator(yu, yr)
    xmap = linear(ux, gx, s)
    if "seat" in h: near, far = h["seat"][0] - box[0], h["seat"][1] - box[0]; l, r = (gx - near) / 51, (far - gx) / 48; xmap = PchipInterpolator([-139, -39, ux, 60, 140], [near - 100 * l, near, gx, far, far + 80 * r])
    sheets.setdefault(key.rsplit("_", 1)[0], []).append((key, draw(im, xmap, ymap, -110, -130, 130, 80)))
for name, rows in sheets.items():
    for (key, _), p in zip(rows, pack(name, [(f, -110, -130) for _, f in rows])): by[key].update(p)

SKINS = [(200, 159, 120), (244, 204, 170), (131, 87, 61), (153, 150, 114)]  # the lit side of the four heads: warm, light, dark, olive


def tinted(im, a, skin, soot=False):
    """A whole nose in the colour of the face: every shade of the source is kept as its share of the source's own skin."""
    rgb = im.astype(np.float32); lum = rgb @ np.array([.3, .59, .11], np.float32); inside = a > .95
    lit = np.percentile(lum[inside], 70); base = np.median(rgb[inside & (abs(lum - lit) < 8)], 0); share = rgb / base
    if soot:  # the smith's: less red, coal on the tip and the wing
        share = share * .55 + (lum / lit)[..., None] * .45; h, w = lum.shape; yy, xx = np.mgrid[0:h, 0:w]; grain = cv2.GaussianBlur(np.random.default_rng(7).random((h, w)).astype(np.float32), (0, 0), 5); grain = (grain - grain.min()) / np.ptp(grain)
        smear = sum(k * np.exp(-(((xx / w - x) * np.cos(r) + (yy / h - y) * np.sin(r)) / u) ** 2 - ((-(xx / w - x) * np.sin(r) + (yy / h - y) * np.cos(r)) / v) ** 2) for x, y, u, v, r, k in ((.68, .66, .15, .06, -.35, .8), (.24, .66, .09, .05, .3, .7)))
        share *= (1 - .55 * np.clip(smear * (.45 + grain), 0, 1))[..., None]
    if skin == SKINS[3]: share = share * .5 + (lum / lit)[..., None] * .5  # red shades on olive skin turn poison green
    line = np.clip((.42 - lum / lit) / .2, 0, 1)[..., None]; col = np.clip(share, 0, 1.22) * np.array(skin, np.float32); col = col * (1 - line) + np.array([30, 12, 4]) * line
    ys, xs = np.nonzero(a > .5); t = (np.arange(im.shape[0]) - ys.min())[:, None] / (ys.max() - ys.min())
    rim = 1 - cv2.erode((a > .5).astype(np.uint8), np.ones((15, 15))).astype(np.float32)  # the outline of the bridge melts into the brow
    fade = np.clip((t - .2) / .22, 0, 1) * (1 - rim * np.clip((.56 - t) / .16, 0, 1))
    return np.dstack([np.clip(col, 0, 255), a * fade * 255]).astype(np.float32)


cells = []
for skin in SKINS:
    for i, (box, sx, sy) in enumerate((((110, 262, 330, 490), .148, .148), ((390, 262, 608, 490), .148, .148), ((655, 262, 872, 490), .158, .15), ((110, 262, 330, 490), .19, .152))):
        im = raw("dwarf_noses", box); a = matte(im)[..., 3] / 255; cells.append((draw(tinted(im, a, skin, i == 3), linear(16, im.shape[1] / 2, sx), linear(-49, im.shape[0] / 2, sy), -20, -90, 60, -10), -20, -90))
places = pack("dwarf_noses", cells)
for i in range(4): by[f"dwarf_noses_{i}"].update(places[i]); by[f"dwarf_noses_{i}"]["skins"] = True; by[f"dwarf_noses_{i}"]["depth"] = 18  # the same place in the sheet + 4 for each next skin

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
sheet = cv2.cvtColor(cv2.imread(str(BASE / "elf_eyes.png"), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA).astype(np.float32); one = matte(raw("elf_eyes", (1128, 112, 1312, 232))); cells = []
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


# ---------- The beards of men: from the ear to the far cheek, the mouth stays where it is ----------
# was/now = near end, middle of the mouth, far end, in units. The old sheets stay as they are, the seated pictures go to a sheet of their own.
SEATED = {
 "extras_1": dict(atlas="extras", index=1, size=(96, 78), at=(12, -12), was=(-36, 12, 60), now=(-48, 12, 63)),
 "extras_2": dict(atlas="extras", index=2, size=(96, 90), at=(12, -7), was=(-36, 12, 60), now=(-48, 12, 63)),
 "beards_extra_0": dict(atlas="beards_extra", index=0, size=(94, 50), at=(1, -31), was=(-45, 9, 47), now=(-47, 12, 61)),
 "beards_extra_1": dict(atlas="beards_extra", index=1, size=(94, 52), at=(2, -30), was=(-44, 8.5, 46.5), now=(-47, 12, 61)),
 "beards_extra_2": dict(atlas="beards_extra", index=2, size=(73, 64), at=(6, -28), was=(-30, 9, 42), now=(-46, 12, 60)),
 "beards_extra_3": dict(atlas="beards_extra", index=3, size=(94, 64), at=(3, -25), was=(-42, 10, 48), now=(-47, 12, 61)),
 "beards_extra_4": dict(atlas="beards_extra", index=4, size=(94, 54), at=(2, -30), was=(-43, 11, 46), now=(-47, 12, 61)),
 "beards_extra_5": dict(atlas="beards_extra", index=5, size=(94, 45.5), at=(1, -26.25), was=(-44, 7.5, 46), now=(-47, 12, 61)),
}
cells = []
for key, h in SEATED.items():
    (w, hh), (cx, cy), was, now = h["size"], h["at"], h["was"], h["now"]; x, y, rw, rh = atlases[h["atlas"]]["rects"][h["index"]]
    im = cv2.cvtColor(cv2.imread(str(PACK / atlases[h["atlas"]]["file"]), cv2.IMREAD_UNCHANGED), cv2.COLOR_BGRA2RGBA)[y:y + rh, x:x + rw].astype(np.float32); im = cv2.copyMakeBorder(im, 4, 4, 4, 4, cv2.BORDER_CONSTANT, value=(0, 0, 0, 0))
    back = PchipInterpolator([now[0] - 60, *now, now[2] + 60], [was[0] - 60, *was, was[2] + 60]); xmap = lambda u, b=back, w=w, cx=cx, rw=rw: 4 + (b(u) - cx + w / 2) * rw / w
    cells.append((draw(im, xmap, linear(cy - hh / 2, 4, hh / rh), -110, -130, 130, 80), -110, -130))
atlases["beards_seated"] = dict(file="beards_seated.png")
(PACK / "beards-seated-v1.json").write_text(json.dumps({key: dict(atlas="beards_seated", **p) for key, p in zip(SEATED, pack("beards_seated", cells))}, indent=2) + "\n", encoding="utf8", newline="\n")
