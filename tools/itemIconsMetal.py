"""ui/src/itemIcons.png から、武器 (0〜10) と防具 (11) の灰色と青灰色の金属の部分だけを抜いた ui/src/itemIconsMetal.png を作る。
材質の色を乗せる範囲になる (itemIcon.ts の MT_TINT)。itemIcons.png の枚数や武器・防具の絵を変えたら作り直す。
使い方: python3 tools/itemIconsMetal.py ui/src/itemIcons.png ui/src/itemIconsMetal.png [見本の PNG]"""
import colorsys, sys
from PIL import Image

src, out = sys.argv[1:3]
im = Image.open(src).convert("RGBA")
mask = Image.new("RGBA", im.size)
for x in range(12 * 16):
    for y in range(16):
        r, g, b, a = im.getpixel((x, y))
        h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
        # 縁の黒、柄の茶色・橙、飾りの青は外す。刃の青灰色は入れる
        if a and v > 0.2 and (s < 0.25 or (0.4 < h < 0.6 and s < 0.5)):
            mask.putpixel((x, y), (255, 255, 255, 255))
mask.save(out)

if len(sys.argv) > 3:
    # 見本: 材質の色を「色相と彩度だけ替える」(CSS の mix-blend-mode: color) で乗せた物を並べる
    tints = ["8a5a32", "a0703a", "8a8a80", None, "c8d8f0", "5fd0e0", "e8b030", "6040a0", "c060e0", "ff7050"]
    rows = []
    for t in tints:
        row = im.crop((0, 0, 12 * 16, 16)).copy()
        if t:
            tr, tg, tb = (int(t[i:i + 2], 16) / 255 for i in (0, 2, 4))
            th, tl, ts = colorsys.rgb_to_hls(tr, tg, tb)
            for x in range(12 * 16):
                for y in range(16):
                    if mask.getpixel((x, y))[3]:
                        r, g, b, a = row.getpixel((x, y))
                        _, l, _ = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
                        nr, ng, nb = colorsys.hls_to_rgb(th, l, ts)
                        row.putpixel((x, y), (int(nr * 255), int(ng * 255), int(nb * 255), a))
        rows.append(row)
    sheet = Image.new("RGBA", (12 * 16, 16 * len(rows)), (60, 60, 70, 255))
    for i, r in enumerate(rows):
        sheet.alpha_composite(r, (0, 16 * i))
    sheet.resize((sheet.width * 5, sheet.height * 5), Image.NEAREST).save(sys.argv[3])
