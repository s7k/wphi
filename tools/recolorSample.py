# 色違いの見本 (docs/images/recolor-sample.png) を作る。行が絵、列が「元 / 塗り分け / 名前 6 つの色違い」。正面と右のコマを 4 倍
# 使い方: python3 tools/recolorSample.py [出力先]
import sys, io, contextlib
OUT = sys.argv[1] if len(sys.argv) > 1 else None
sys.path.insert(0, str(__import__("pathlib").Path(__file__).parent))
sys.argv = ["x", "t_man"]
with contextlib.redirect_stdout(io.StringIO()):
    import partsMask as pm
from PIL import Image, ImageDraw, ImageFont
SPR = "t_fighterx t_woman t_knightx t_magicianx t_angel3 t_delf t_dwn t_valkyrie t_bringery t_salamandra".split()
NAMES = ["Aster", "Basil", "Fern", "Hazel", "Lotus", "Nettle"]
PARTS = ["hair", "armor", "cloth", "weapon", "wing", "eye"]
K = 4; CW = 32 * K + 12; RH = 32 * K + 8; LW = 120; TOP = 28
font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 15)
cols = ["original", "parts"] + NAMES
W = LW + CW * len(cols); H = TOP + RH * len(SPR)
out = Image.new("RGB", (W, H), (255, 255, 255)); d = ImageDraw.Draw(out)
for i, c in enumerate(cols): d.text((LW + i * CW + 4, 6), c, fill=(40, 40, 40), font=font)
def cell(img):
    big = Image.new("RGBA", (32, 32), (0, 128, 128, 255))
    big.alpha_composite(img.convert("RGBA").crop((0, 64, 16, 96)), (0, 0))
    big.alpha_composite(img.convert("RGBA").crop((0, 32, 16, 64)), (16, 0))
    return big.resize((32 * K, 32 * K), Image.NEAREST)
for r, n in enumerate(SPR):
    src = Image.open(pm.CHARA / f"{n}.bmp").convert("RGB")
    mask = Image.open(pm.CHARA / f"{n}.parts.png").convert("RGBA")
    ov = src.convert("RGBA").copy(); m2 = mask.copy(); m2.putalpha(mask.getchannel("A").point(lambda a: 170 if a else 0))
    ov.alpha_composite(m2)
    vers = [src, ov] + [pm.apply_ok(src, mask, pm.name_specs(nm, PARTS)) for nm in NAMES]
    y = TOP + r * RH
    d.text((6, y + 32 * K // 2 - 8), n, fill=(0, 0, 0), font=font)
    for i, v in enumerate(vers): out.paste(cell(v), (LW + i * CW, y))
out.save(OUT or pm.ROOT / "docs/images/recolor-sample.png")
