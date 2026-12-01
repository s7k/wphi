# キャラグラの部位の塗り分け (パーツマスク) の下書きを作る。色違いのキャラ (chara/recolor.txt) が、どのドットの色を変えるかに使う。
# 元の BMP は変えず、同じ大きさの PNG を chara/<名前>.parts.png に置く。部位は色で塗る (下の PARTS)。透明のドットは変えない。
#
#   python3 tools/partsMask.py t_fighterx            下書きを作る (resources/phi/chara/t_fighterx.parts.png)
#   python3 tools/partsMask.py t_fighterx --preview  下書きを元の絵に重ねた確かめ用の絵も作る (out/parts-<名前>.png)
#   python3 tools/partsMask.py t_fighterx --recolor hair=#6b4226 armor=#3050a0  色を掛けた見本を作る (out/recolor-<名前>.png)
#
# 下書きの決め方 (t_fighterx で合わせた。色の系統で部位を分ける):
# - 髪: 黄色の系統 (色相 38〜62 度)。濃い所 (彩度 0.25 以上) と、白に近い艶 (彩度 0.1 以上で明るさ 0.9 以上)。
#   彩度がほぼ 0 の艶 (明るさ 0.85 以上、黄色の髪に 2 つ以上接する) と、縁取りの濃い黄色 (色相 36〜62 度、明るさ 0.15〜0.85、黄色の髪に接する) は髪に含める。広げるのは 1 回だけ
# - 武器: 紫がかった灰色 (色相 215〜300 度、彩度 0.03〜0.35)。斧の刃と柄の金具。武器を持たないコマには出ない色
# - 鎧: 無彩色か暖色の灰色 (彩度 0.18 未満で、黒でも白でもない)。顔の明るい所も彩度が低いので、コマの上の 16 行 (顔) は鎧にしない
# - 髪はコマの上の 16 行 (頭) だけ。ブーツも黄色なので
# - 目: 虹彩 (色相 170〜215 度の鮮やかな青) を 1 組の部位にする。eye= を書いた時だけ変える。虹彩から 2 マス以内 (白目と目の光) へは髪を広げない
# - 一番下の 32 行 (作者の表示) は塗らない
# 下書きは絵ごとに合わない所があるので、確かめ用の絵を見て、PNG を直接直してよい。直した PNG はこの道具で上書きしない (--force で上書き)
import colorsys
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CHARA = ROOT / "resources/phi/chara"
TEAL = (0, 128, 128)
# 部位の色 (assets.rs の PARTS と同じ)
PARTS = {"hair": (255, 0, 0, 255), "armor": (0, 0, 255, 255), "weapon": (0, 255, 0, 255), "eye": (255, 255, 0, 255)}
FRAME_H, ROWS = 32, 4
# コマの左端。列 0・1 は 16x32 の通常のコマ、列 2・3 は 32x32 の大きいコマ (.claude/skills/phi-chara の形式)
FRAME_X = (0, 16, 32, 64)


def frame_of(x, y):
    return (sum(x >= fx for fx in FRAME_X), y // FRAME_H)


# 頭の行数。髪はコマのこの行より上にだけ塗る
HEAD_ROWS = 16
# 顔の行数。この行より上は鎧に塗らない (兜の無い絵の場合。兜のある絵は直して使う)
FACE_ROWS = 16
# 頭の天辺の行数。ここまでは髪しか無いので、艶を艶から広げる
CROWN_ROWS = 6


def hsv(c):
    h, s, v = colorsys.rgb_to_hsv(*(x / 255 for x in c))
    return h * 360, s, v


def part_of(c):
    if c == TEAL:
        return None
    h, s, v = hsv(c)
    # 虹彩。目は元の絵の良さなので、eye= を書いた時だけ虹彩の組をまとめて変える。白目と目の光は塗らない
    if 170 <= h <= 215 and s >= 0.5 and v >= 0.6:
        return "eye"
    if 38 <= h <= 62 and ((s >= 0.25 and v >= 0.55) or (s >= 0.1 and v >= 0.9)):
        return "hair"
    if 215 <= h <= 300 and 0.03 <= s <= 0.35 and v >= 0.15:
        return "weapon"
    if s < 0.18 and 0.18 < v < 0.97:
        return "armor"
    return None


def draft(img):
    w, h = img.size
    px = img.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    o = out.load()
    parts = {}
    for y in range(min(h, ROWS * FRAME_H)):
        for x in range(w):
            part = part_of(px[x, y])
            # 髪は頭 (コマの上の HEAD_ROWS 行) にだけある。足元のブーツも黄色なので、下は髪にしない
            if part in ("hair", "eye") and y % FRAME_H >= HEAD_ROWS:
                part = None
            # 顔の明るい所 (薄い桃色) は彩度が低く鎧と見分けられない。兜の無い絵なので、顔の行 (FACE_ROWS) は鎧にしない
            if part == "armor" and y % FRAME_H < FACE_ROWS:
                part = None
            if part:
                parts[x, y] = part
    # 髪の艶の白に近いドット (彩度がほぼ 0) は色だけでは髪と分からない。髪に接していれば髪に含める (塗り残すと、色を変えた時に白く浮いた)
    # 頭の天辺 (コマの上の CROWN_ROWS 行) は髪しか無いので、艶 (白に近い所) を艶から艶へ広げる。
    # 下まで広げると額の白い肌が髪になるので、天辺だけ
    grew = True
    while grew:
        grew = False
        for y in range(min(h, ROWS * FRAME_H)):
            if y % FRAME_H >= CROWN_ROWS:
                continue
            for x in range(w):
                c = px[x, y]
                if c == TEAL or parts.get((x, y)) == "hair":
                    continue
                hh, ss, vv = hsv(c)
                if vv < 0.85 or ss >= 0.3 or (ss >= 0.08 and not 38 <= hh <= 62):
                    continue
                if any(parts.get((x + dx, y + dy)) == "hair" and frame_of(x + dx, y + dy) == frame_of(x, y) for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                    parts[x, y] = "hair"
                    grew = True
    core = {p for p, part in parts.items() if part == "hair"}
    for y in range(min(h, ROWS * FRAME_H)):
        for x in range(w):
            c = px[x, y]
            if c == TEAL or (x, y) in core or y % FRAME_H >= HEAD_ROWS:
                continue
            hh, ss, vv = hsv(c)
            # 艶: 白に近い所。肌 (色相 15〜35 度で少し色のある所) と目の青には広げない
            shine = vv >= 0.85 and ss < 0.3 and (ss < 0.08 or 38 <= hh <= 62)
            # 縁取り: 中くらいの明るさの濃い黄色 (塗り残すと、色を変えた時に黄色い縁が浮いた)
            rim = 36 <= hh <= 62 and ss >= 0.4 and 0.15 <= vv < 0.85
            # 顔の脇の明るい橙がかった黄色。肌 (彩度 0.55 まで) より彩度が高い
            rim = rim or (34 <= hh <= 62 and ss >= 0.6 and vv >= 0.85)
            if not (shine or rim):
                continue
            # 虹彩から 2 マス以内 (白目と目の光) は髪にしない。目の形が崩れる。白目は虹彩の 2 行上まである
            if any(parts.get((x + dx, y + dy)) == "eye" for dx in range(-2, 3) for dy in range(-2, 3)):
                continue
            # 色で黄色と分かる髪のドット (core) に接する物だけ。広げた物から更に広げると、額の白い肌まで髪になった。
            # 艶は白い肌と見分けにくいので、髪のドットに 2 つ以上接する時だけ
            near = sum((x + dx, y + dy) in core and frame_of(x + dx, y + dy) == frame_of(x, y) for dx in (-1, 0, 1) for dy in (-1, 0, 1))
            if near >= (2 if shine and not rim else 1):
                parts[x, y] = "hair"
    # 金髪の影の橙は肌と同じ色で、色だけでは分けられない。後ろ向きのコマ (行 0) は顔が無いので頭の暖色は全部髪、
    # 他の向きは周りの 8 マスのうち 5 マス以上が髪の所だけ髪にする (塗り残すと、色を変えた髪の中に橙の点が残った)
    for _ in range(2):
        add = []
        for y in range(min(h, ROWS * FRAME_H)):
            if y % FRAME_H >= HEAD_ROWS:
                continue
            for x in range(w):
                c = px[x, y]
                if c == TEAL or (x, y) in parts:
                    continue
                hh, ss, vv = hsv(c)
                if not (20 <= hh <= 62 and ss >= 0.2 and vv >= 0.3):
                    continue
                # 顔の脇の髪の影の縁 (暗い暖色、明るさ 0.6 未満)。肌の影はもっと明るく、眉と睫毛は虹彩の近く (下で除く)
                dark_rim = vv < 0.6 and ss >= 0.4
                if any(parts.get((x + dx, y + dy)) == "eye" for dx in range(-2, 3) for dy in range(-2, 3)):
                    continue
                near = sum(parts.get((x + dx, y + dy)) == "hair" and frame_of(x + dx, y + dy) == frame_of(x, y) for dx in (-1, 0, 1) for dy in (-1, 0, 1))
                back = y // FRAME_H == 0
                if (back and near >= 1) or near >= 5 or (dark_rim and near >= 2):
                    add.append((x, y))
        for p in add:
            parts[p] = "hair"
    # 斧の刃の縁は無彩色で鎧と同じ色になる。コマの中で鎧と武器のドットが繋がった塊のうち、武器の方が多い塊は全部武器にする
    seen = set()
    for start, part in list(parts.items()):
        if start in seen or part == "hair":
            continue
        fr = frame_of(*start)
        blob, q = [], [start]
        seen.add(start)
        while q:
            x, y = q.pop()
            blob.append((x, y))
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if n not in seen and parts.get(n) in ("armor", "weapon") and frame_of(*n) == fr:
                    seen.add(n)
                    q.append(n)
        weapon = sum(parts[p] == "weapon" for p in blob)
        if weapon * 2 > len(blob):
            for p in blob:
                parts[p] = "weapon"
    for (x, y), part in parts.items():
        o[x, y] = PARTS[part]
    return out


def recolor(src, mask, colors):
    """部位に色のフィルタを掛ける (塗りつぶさない)。部位の平均の色から指定の色までの差を、各ドットに同じだけ掛ける。
    色相は平均の色相から指定の色相への差だけ回し (灰色に近いドットは指定の色相)、彩度は平均との比 (0.5〜1.5 倍) を掛け、
    明るさは平均を指定の明るさへ写し、白と黒はそのまま残す (艶と影を保つ)。
    ドットごとの色の揺らぎ (髪の中の黄と橙、影の色味) が残る (WPHI の src-tauri/src/assets.rs の recolor と同じ)"""
    import math

    out = src.convert("RGBA")
    o, m = out.load(), mask.load()
    by_part = {}
    for y in range(src.height):
        for x in range(src.width):
            for part, rgba in PARTS.items():
                if m[x, y] == rgba and part in colors:
                    by_part.setdefault(part, []).append((x, y))
    for part, pts in by_part.items():
        th, tl, ts = colorsys.rgb_to_hls(*(c / 255 for c in colors[part]))
        hls = {p: colorsys.rgb_to_hls(*(c / 255 for c in o[p][:3])) for p in pts}
        # 色相の平均は円の上で、彩度の重みを付けて取る (灰色の色相は当てにならない)
        sx = sum(math.cos(h * 2 * math.pi) * s for h, _, s in hls.values())
        sy = sum(math.sin(h * 2 * math.pi) * s for h, _, s in hls.values())
        mh = math.atan2(sy, sx) / (2 * math.pi) % 1
        ml = sum(l for _, l, _ in hls.values()) / len(pts)
        ms = sum(s for _, _, s in hls.values()) / len(pts)
        for p, (h, l, s) in hls.items():
            # 灰色に近いドットの色相は当てにならないので、指定の色相にそろえる (回すと鎧がまだらになった)
            nh = th if s < 0.12 else (h + th - mh) % 1
            # 彩度は平均との比を掛ける。比は 0.5〜1.5 倍に収める (灰色の部位で極端な色が出ない様に)
            ns = ts * min(1.5, max(0.5, s / ms)) if ms > 0.02 else ts
            # 明るさは、平均を指定の明るさへ、0 と 1 はそのままに写す 2 本の直線。艶の白は白いまま、影は影のまま残る
            nl = l * tl / ml if l <= ml else tl + (l - ml) * (1 - tl) / (1 - ml) if ml < 1 else l
            r, g, b = colorsys.hls_to_rgb(nh, nl, ns)
            o[p] = (round(r * 255), round(g * 255), round(b * 255), 255)
    return out


# 髪の色の候補。名前の乱数でこの中から選ぶ (色相を全部の範囲で回すと、水色や桃色の髪ばかりになった)
HAIR_COLORS = [
    (0x2A, 0x25, 0x22),  # 黒
    (0x4A, 0x30, 0x20),  # 焦げ茶
    (0x6B, 0x42, 0x26),  # 茶
    (0x8A, 0x3B, 0x1E),  # 赤茶
    (0xA0, 0x2A, 0x1A),  # 赤
    (0xC0, 0x6A, 0x28),  # 橙がかった赤毛
    (0xD8, 0xB0, 0x50),  # 金
    (0x7A, 0x6A, 0x5A),  # 灰がかった茶
    (0xC8, 0xC8, 0xD0),  # 銀
]


def name_filters(name, parts, palettes=None):
    """名前から部位ごとのフィルタ (色相の回転 0〜1、彩度の倍率、明るさのずらし) を決める。同じ名前なら同じ値
    (WPHI の src-tauri/src/assets.rs の name_filters と同じ。乱数は名前の FNV-1a を種にした xorshift)"""
    h = 0xCBF29CE484222325
    for b in name.encode():
        h = ((h ^ b) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    out = {}
    for part in parts:
        def rnd():
            nonlocal h
            h ^= (h << 13) & 0xFFFFFFFFFFFFFFFF
            h ^= h >> 7
            h ^= (h << 17) & 0xFFFFFFFFFFFFFFFF
            return (h >> 11) / float(1 << 53)
        cands = (palettes or {}).get(part) or (HAIR_COLORS if part == "hair" else None)
        if cands:
            # 候補の色へのフィルタ (部位の平均の色から、その色への差を掛ける)。髪の既定は HAIR_COLORS
            out[part] = ("color", cands[int(rnd() * len(cands))])
        else:
            out[part] = (rnd(), 0.6 + rnd() * 0.8, (rnd() - 0.5) * 0.3)
    return out


def apply_filters(src, mask, filters):
    """部位に (色相の回転、彩度の倍率、明るさのずらし) のフィルタを掛ける。灰色に近いドットは部位の平均の色相を基に回す"""
    import math

    out = src.convert("RGBA")
    colors = {p: f[1] for p, f in filters.items() if f[0] == "color"}
    if colors:
        out = recolor(out, mask, colors)
    o, m = out.load(), mask.load()
    for part, f in filters.items():
        if f[0] == "color":
            continue
        dh, ks, dl = f
        pts = [(x, y) for y in range(src.height) for x in range(src.width) if m[x, y] == PARTS[part]]
        if not pts:
            continue
        hls = {p: colorsys.rgb_to_hls(*(c / 255 for c in o[p][:3])) for p in pts}
        sx = sum(math.cos(h * 2 * math.pi) * s for h, _, s in hls.values())
        sy = sum(math.sin(h * 2 * math.pi) * s for h, _, s in hls.values())
        mh = math.atan2(sy, sx) / (2 * math.pi) % 1
        ms = sum(s for _, _, s in hls.values()) / len(pts)
        for p, (h, l, s) in hls.items():
            nh = ((mh if s < 0.12 else h) + dh) % 1
            # 灰色の部位 (鎧等) は彩度が無いので、倍率だけでは色が付かない。平均の彩度が低い時は 0.35 を足して色を付ける
            ns = min(1, s * ks + (0.35 * ks if ms < 0.12 else 0))
            nl = min(0.97, max(0.03, l + dl * (1 - abs(2 * l - 1))))
            r, g, b = colorsys.hls_to_rgb(nh, nl, ns)
            o[p] = (round(r * 255), round(g * 255), round(b * 255), 255)
    return out


def in_hue(h, lo, hi):
    """色相 h が lo〜hi (度) にあるか。lo > hi は 0 度を跨ぐ範囲"""
    return lo <= h <= hi if lo <= hi else h >= lo or h <= hi


# 絵ごとの下書きの決め方 (t_fighterx 以外)。部位ごとに (色相の範囲, 彩度の下限, 彩度の上限, 明るさの下限, 塗る行, [明るさの上限])。
# 部位に決め方を list で並べると、どれかに当たれば塗る (灰色がかった茶髪等)。塗る行は True が頭 (上の 16 行)、"crown" が頭の上 (上の 9 行。顔の影を髪にしない)、"body" が体 (14 行目から)、False が全部。
# "gray" は無彩色 (彩度 0.15 未満)。frames は塗るコマの列 (大きいコマが別の姿の絵は 0 と 1 だけ)
CONFIGS = {
    "t_sister": {"armor": ("gray", None, None, 0.12, False)},
    "t_magiciane": {"armor": ((320, 30), 0.4, 1, 0.15, False), "weapon": ("gray", None, None, 0.12, False)},
    "t_elf": {"hair": ((270, 340), 0.2, 1, 0.3, True), "armor": ((70, 170), 0.25, 1, 0.15, False)},
    "tak_mermaid": {"hair": ((170, 215), 0.08, 1, 0.3, True)},
    # 住人。茶髪は肌と同じ色相なので、肌より暗い所 (明るさの上限、6 つ目) だけを髪にする
    "t_woman": {"hair": ((295, 355), 0.15, 1, 0.3, True), "armor": ((195, 265), 0.1, 1, 0.3, False)},
    "t_man": {"hair": [((15, 45), 0.15, 0.75, 0.2, "crown", 0.55), ((0, 360), 0, 0.38, 0.25, "crown", 0.75)], "armor": ((180, 225), 0.2, 1, 0.15, False)},
    "t_merchantx": {"hair": ((200, 265), 0.3, 1, 0.15, True), "armor": ((140, 200), 0.15, 1, 0.15, "body")},
    "t_cook": {"hair": [((15, 45), 0.15, 0.75, 0.2, "crown", 0.55), ((0, 360), 0, 0.38, 0.25, "crown", 0.75)], "armor": ("gray", None, None, 0.12, False)},
    "t_poporo": {"hair": ((38, 70), 0.3, 1, 0.2, True), "armor": ((35, 75), 0.3, 1, 0.2, False)},
    "t_pirate": {"hair": ((195, 260), 0.3, 1, 0.2, True), "armor": ((290, 345), 0.3, 1, 0.15, False)},
}
# 大きいコマ (列 2・3) が小さいコマと別の姿の絵は、小さいコマだけを塗る
SMALL_ONLY = {"t_cook", "t_poporo", "t_pirate"}


def draft_config(img, cfg, frames=(0, 1, 2, 3)):
    """CONFIGS の決め方で塗る。髪の色の塊のうち 3 ドット以下の小さい物は目 (eye) として残す (人魚は目も髪も水色)"""
    w, h = img.size
    px = img.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    o = out.load()
    parts = {}
    for y in range(min(h, ROWS * FRAME_H)):
        for x in range(w):
            c = px[x, y]
            if c == TEAL or frame_of(x, y)[0] - 1 not in frames:
                continue
            hh, ss, vv = hsv(c)
            if vv >= 0.97 and ss < 0.1:
                continue  # 白目と光
            for part, rule in ((p, r) for p, rs in cfg.items() for r in (rs if isinstance(rs, list) else [rs])):
                hue, smin, smax, vmin, head = rule[:5]
                vmax = rule[5] if len(rule) > 5 else 1
                row = y % FRAME_H
                if (head is True and row >= HEAD_ROWS) or (head == "crown" and row >= 9) or (head == "body" and row < 14):
                    continue
                if not vmin <= vv <= vmax:
                    continue
                ok = ss < 0.15 if hue == "gray" else in_hue(hh, *hue) and smin <= ss <= smax
                if ok:
                    parts[x, y] = part
                    break
    # 小さい髪の塊は目
    seen = set()
    for start, part in list(parts.items()):
        if part != "hair" or start in seen:
            continue
        blob, q = [], [start]
        seen.add(start)
        while q:
            x, y = q.pop()
            blob.append((x, y))
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if n not in seen and parts.get(n) == "hair" and frame_of(*n) == frame_of(*start):
                    seen.add(n)
                    q.append(n)
        if len(blob) <= 3:
            for p in blob:
                parts[p] = "eye"
    for (x, y), part in parts.items():
        o[x, y] = PARTS[part]
    return out


def main():
    name = sys.argv[1]
    src = Image.open(CHARA / f"{name}.bmp").convert("RGB")
    dst = CHARA / f"{name}.parts.png"
    if dst.exists() and "--force" not in sys.argv:
        print(f"{dst} がある。直した物を消さない様に作らない (--force で上書き)")
        mask = Image.open(dst).convert("RGBA")
    else:
        mask = draft_config(src, CONFIGS[name], (0, 1) if name in SMALL_ONLY else (0, 1, 2, 3)) if name in CONFIGS else draft(src)
        mask.save(dst)
        print(f"{dst} を作った")
    if "--preview" in sys.argv:
        (ROOT / "out").mkdir(exist_ok=True)
        over = Image.alpha_composite(src.convert("RGBA"), Image.blend(Image.new("RGBA", mask.size), mask, 0.6))
        both = Image.new("RGBA", (src.width * 2, src.height))
        both.paste(src.convert("RGBA"), (0, 0))
        both.paste(over, (src.width, 0))
        both.resize((both.width * 4, both.height * 4), Image.NEAREST).save(ROOT / f"out/parts-{name}.png")
        print(f"out/parts-{name}.png を作った")
    # --random 名前 名前 ...: 名前ごとの乱数の色違いを並べた見本 (正面の 1 コマ)
    if "--random" in sys.argv:
        names = [a for a in sys.argv[sys.argv.index("--random") + 1 :] if not a.startswith("-")]
        frame = (0, 64, 16, 96)
        sheet = Image.new("RGBA", (18 * (len(names) + 1), 32), (255, 255, 255, 255))
        sheet.paste(src.convert("RGBA").crop(frame), (0, 0))
        for i, nm in enumerate(names):
            img = apply_filters(src, mask, name_filters(nm, ["hair", "armor", "weapon"]))
            sheet.paste(img.crop(frame), (18 * (i + 1), 0))
        (ROOT / "out").mkdir(exist_ok=True)
        sheet.resize((sheet.width * 6, sheet.height * 6), Image.NEAREST).save(ROOT / f"out/random-{name}.png")
        print(f"out/random-{name}.png を作った")
    # --recolor hair=#6b4226 armor=#3050a0: 色を掛けた見本 (元、見本の順に並べる)
    if "--recolor" in sys.argv:
        colors = {}
        for arg in sys.argv[sys.argv.index("--recolor") + 1 :]:
            if "=" in arg:
                k, v = arg.split("=")
                colors[k] = tuple(int(v.lstrip("#")[i : i + 2], 16) for i in (0, 2, 4))
        img = recolor(src, mask, colors)
        both = Image.new("RGBA", (src.width * 2, src.height))
        both.paste(src.convert("RGBA"), (0, 0))
        both.paste(img, (src.width, 0))
        (ROOT / "out").mkdir(exist_ok=True)
        both.resize((both.width * 4, both.height * 4), Image.NEAREST).save(ROOT / f"out/recolor-{name}.png")
        print(f"out/recolor-{name}.png を作った")


main()
