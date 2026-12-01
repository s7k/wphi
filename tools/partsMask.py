# キャラグラの部位の塗り分け (パーツマスク) の下書きを作る。色違いのキャラ (chara/recolor.txt) が、どのドットの色を変えるかに使う。
# 元の BMP は変えず、同じ大きさの PNG を chara/<名前>.parts.png に置く。部位は色で塗る (下の PARTS)。透明のドットは変えない。
#
#   python3 tools/partsMask.py t_fighterx            下書きを作る (resources/phi/chara/t_fighterx.parts.png)
#   python3 tools/partsMask.py t_fighterx --preview  下書きを元の絵に重ねた確かめ用の絵も作る (out/parts-<名前>.png)
#   python3 tools/partsMask.py t_mang --auto          絵ごとの規則を書かずに下書きを作る (draft_auto)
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
PARTS = {"hair": (255, 0, 0, 255), "armor": (0, 0, 255, 255), "weapon": (0, 255, 0, 255), "eye": (255, 255, 0, 255), "wing": (255, 0, 255, 255), "cloth": (0, 255, 255, 255)}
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


# 部位の元の明るさ (OKLab の L の平均) の帯ごとの候補 (色相 度, 彩度)。WPHI の src-tauri/src/recolor.rs の BANDS と同じ並び
BANDS = [
    (0.45, [(52, 0.05), (41, 0.067), (270, 0.071), (266, 0.049), (16, 0.108), (161, 0.049), (305, 0.078), (286, 0.007)]),
    (0.7, [(60, 0.085), (75, 0.1), (25, 0.148), (265, 0.135), (195, 0.09), (148, 0.125), (310, 0.133), (286, 0.012)]),
    (9, [(350, 0.1), (305, 0.1), (245, 0.09), (205, 0.09), (150, 0.1), (135, 0.13), (85, 0.12), (260, 0.015), (55, 0.12)]),
]


# 武器 (金属) と虹彩 (目の色) の候補。recolor.rs の METAL と EYE と同じ並び
METAL = [(260, 0.02), (85, 0.12), (60, 0.09), (45, 0.1), (286, 0.008), (240, 0.05)]
EYE = [(245, 0.12), (150, 0.12), (75, 0.12), (25, 0.15), (305, 0.12), (260, 0.02)]


def band_pick(ml, r, part="hair"):
    lst = METAL if part == "weapon" else EYE if part == "eye" else next(l for top, l in BANDS if ml < top)
    return lst[min(len(lst) - 1, int(r * len(lst)))]


def name_random(seed):
    """種の文字列から 0〜1 の乱数を 1 つ作る (FNV-1a を種にした xorshift。WPHI の ui/src/recolor.ts と同じ)"""
    h = 0xCBF29CE484222325
    for b in seed.encode():
        h = ((h ^ b) * 0x100000001B3) & 0xFFFFFFFFFFFFFFFF
    h ^= (h << 13) & 0xFFFFFFFFFFFFFFFF
    h ^= h >> 7
    h ^= (h << 17) & 0xFFFFFFFFFFFFFFFF
    return (h >> 11) / float(1 << 53)


def name_specs(name, parts, palettes=None):
    """名前から部位ごとの指定を決める。palettes の部位は候補の色 ("color", RGB)、他は明るさの帯から選ぶ乱数 ("rand", r)"""
    out = {}
    for part in parts:
        r = float(f"{name_random(f'{name}\0{part}'):.6f}")
        cands = (palettes or {}).get(part)
        out[part] = ("color", cands[int(r * len(cands))]) if cands else ("rand", r)
    return out


def in_hue(h, lo, hi):
    """色相 h が lo〜hi (度) にあるか。lo > hi は 0 度を跨ぐ範囲"""
    return lo <= h <= hi if lo <= hi else h >= lo or h <= hi


# 絵ごとの下書きの決め方 (t_fighterx 以外)。部位ごとに (色相の範囲, 彩度の下限, 彩度の上限, 明るさの下限, 塗る行, [明るさの上限])。
# 部位に決め方を list で並べると、どれかに当たれば塗る (灰色がかった茶髪等)。塗る行は True が頭 (上の 16 行)、"crown" が頭の上 (上の 9 行。顔の影を髪にしない)、"body" が体 (14 行目から)、"large" が大きいコマ (列 2・3) だけ、False が全部。
# "gray" は無彩色 (彩度 0.15 未満)。frames は塗るコマの列 (大きいコマが別の姿の絵は 0 と 1 だけ)
CONFIGS = {
    "t_sister": {"armor": ("gray", None, None, 0.12, False)},
    "t_magiciane": {"armor": ((320, 30), 0.4, 1, 0.15, False), "weapon": ("gray", None, None, 0.12, False)},
    "t_elf": {"hair": ((270, 340), 0.2, 1, 0.3, True), "armor": ((70, 170), 0.25, 1, 0.15, False)},
    "tak_mermaid": {"hair": ((170, 215), 0.08, 1, 0.3, True), "small_hair_eye": True},
    # 住人。茶髪は肌と同じ色相なので、肌より暗い所 (明るさの上限、6 つ目) だけを髪にする
    "t_woman": {"hair": ((295, 355), 0.15, 1, 0.3, True), "armor": ((195, 265), 0.1, 1, 0.3, False)},
    "t_man": {"hair": [((15, 45), 0.15, 0.75, 0.2, "crown", 0.55), ((0, 360), 0, 0.38, 0.25, "crown", 0.75)], "armor": ((180, 225), 0.2, 1, 0.15, False)},
    # フードの下の水色は髪 (顔ではない。ユーザーの指摘)。青いターバンと口元の覆面は服 (cloth)、青緑の衣は鎧の部位
    "t_merchantx": {
        "hair": ((165, 200), 0.3, 1, 0.3, True),
        "cloth": ((205, 265), 0.25, 1, 0.15, False),
        "armor": ((140, 200), 0.15, 1, 0.15, "body"),
    },
    "t_cook": {"hair": [((15, 45), 0.15, 0.75, 0.2, "crown", 0.55), ((0, 360), 0, 0.38, 0.25, "crown", 0.75)], "armor": ("gray", None, None, 0.12, False)},
    "t_poporo": {"hair": ((38, 70), 0.3, 1, 0.2, True), "armor": ((35, 75), 0.3, 1, 0.2, False)},
    "t_pirate": {"hair": ((195, 260), 0.3, 1, 0.2, True), "armor": ((290, 345), 0.3, 1, 0.15, False)},
    # wilt: 赤紫の髪 (頭だけ。胸の赤い前垂れと色相が近い)、灰色の外套。炎の剣、前垂れ、翼は変えない (ユーザーの指示)
    "wilt": {
        # 色相は 360 度まで。0〜15 度は炎の剣の赤 (剣は変えない)。
        # 額の素肌は髪の艶と同じ明るい桃色なので、顔の肌から明るい所を伝って届く所を肌として外す (skin_flood)
        "hair": ((315, 360), 0.25, 1, 0.15, True),
        "skin_flood": True,
        # サーコートの赤い前垂れ (純粋な赤、彩度 0.85 以上)。剣は橙 (9〜30 度) と淡い桃 (彩度 0.7 以下) なので入らない。金の縁取りは残す
        "cloth": ((352, 6), 0.85, 1, 0.3, "body"),
        # 白い羽根 (大きいコマの生成り色)。輪郭は暗いので塗らない。鎧より先に見る (羽根の影は鎧の明るさに入る)
        "wing": ((20, 45), 0.1, 0.25, 0.6, "large"),
        # 黒い鎧。輪郭 (明るさ 0.25 未満) は黒のまま残し、内側だけ色を変える (ユーザーの指示)
        "armor": ((0, 360), 0, 0.2, 0.25, False, 0.8),
    },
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
            for part, rule in ((p, r) for p, rs in cfg.items() if p in PARTS for r in (rs if isinstance(rs, list) else [rs])):
                hue, smin, smax, vmin, head = rule[:5]
                vmax = rule[5] if len(rule) > 5 else 1
                row = y % FRAME_H
                if (head is True and row >= HEAD_ROWS) or (head == "crown" and row >= 9) or (head == "body" and row < 14):
                    continue
                if head == "large" and frame_of(x, y)[0] < 3:
                    continue
                if not vmin <= vv <= vmax:
                    continue
                ok = ss < 0.15 if hue == "gray" else in_hue(hh, *hue) and smin <= ss <= smax
                if ok:
                    parts[x, y] = part
                    break
    # 虹彩: 頭の行の、鮮やかな青 (色相 185〜260 度) の小さな塊 (4 ドット以下)。他の部位より先に eye にする。
    # eye は決まりに書いた時だけ変える (目は元の絵の良さなので)
    cand = {
        (x, y)
        for y in range(min(h, ROWS * FRAME_H))
        for x in range(w)
        if y % FRAME_H < HEAD_ROWS
        and px[x, y] != TEAL
        and (lambda hsv_: 185 <= hsv_[0] <= 260 and hsv_[1] >= 0.45 and hsv_[2] >= 0.45)(hsv(px[x, y]))
    }
    seen = set()
    for start in cand:
        if start in seen:
            continue
        blob, q = [], [start]
        seen.add(start)
        while q:
            x, y = q.pop()
            blob.append((x, y))
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if n in cand and n not in seen and frame_of(*n) == frame_of(*start):
                    seen.add(n)
                    q.append(n)
        if len(blob) <= 4:
            for p in blob:
                parts[p] = "eye"
    # 羽根は大きな塊だけ。顔の明るい肌も羽根と近い色なので、20 ドットに満たない塊は羽根にしない
    seen = set()
    for start, part in list(parts.items()):
        if part != "wing" or start in seen:
            continue
        blob, q = [], [start]
        seen.add(start)
        while q:
            x, y = q.pop()
            blob.append((x, y))
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1), (x + 1, y + 1), (x - 1, y - 1), (x + 1, y - 1), (x - 1, y + 1)):
                if n not in seen and parts.get(n) == "wing" and frame_of(*n) == frame_of(*start):
                    seen.add(n)
                    q.append(n)
        if len(blob) < 20:
            for p in blob:
                del parts[p]
    # サーコート: 塗った赤 (cloth) から、繋がった赤の濃淡 (色相 340〜15 度、彩度 0.5 以上) へ広げる。純粋な赤だけでは
    # 影の濃い赤が残って縞になった。大きいコマは剣の橙と重なるので 345〜8 度に絞る
    q = [p for p, part in parts.items() if part == "cloth"]
    while q:
        x, y = q.pop()
        for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if n in parts or not (0 <= n[0] < w and 0 <= n[1] < min(h, ROWS * FRAME_H)) or frame_of(*n) != frame_of(x, y) or n[1] % FRAME_H < 13:
                continue
            c = px[n]
            if c == TEAL:
                continue
            hh, ss, vv = hsv(c)
            large = frame_of(*n)[0] >= 3
            if ss >= 0.5 and vv >= 0.2 and (in_hue(hh, 345, 8) if large else in_hue(hh, 340, 15)):
                parts[n] = "cloth"
                q.append(n)
    # 額: 顔の肌 (色相 15〜35 度の明るい所) から、明るい所 (明るさ 0.7 以上、彩度 0.6 未満) を伝って届く髪のドットは肌に戻す。
    # 髪の艶は暗い髪に囲まれているので届かない
    if cfg.get("skin_flood"):
        def light(p):
            c = px[p]
            if c == TEAL:
                return False
            _, ss, vv = hsv(c)
            return vv >= 0.7 and ss < 0.6

        seeds = [
            (x, y)
            for y in range(min(h, ROWS * FRAME_H))
            for x in range(w)
            if y % FRAME_H < HEAD_ROWS and (x, y) not in parts and px[x, y] != TEAL
            and 15 <= hsv(px[x, y])[0] <= 35 and hsv(px[x, y])[2] >= 0.75
        ]
        seen, q = set(seeds), list(seeds)
        while q:
            x, y = q.pop()
            if parts.get((x, y)) == "hair":
                del parts[x, y]
            for n in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
                if (
                    n not in seen
                    and 0 <= n[0] < w
                    and frame_of(*n) == frame_of(x, y)
                    and n[1] % FRAME_H < HEAD_ROWS
                    and light(n)
                ):
                    seen.add(n)
                    q.append(n)
    # 小さい髪の塊は目 (人魚は目も髪も水色)。他の絵では、髪の色の範囲に入った他の物の点なので塗らない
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
                if cfg.get("small_hair_eye"):
                    parts[p] = "eye"
                else:
                    del parts[p]
    for (x, y), part in parts.items():
        o[x, y] = PARTS[part]
    return out


# ---- OKLCH の段の列で写す (試作。色の調査の推奨) ----
def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def _gam(c):
    return 12.92 * c if c <= 0.0031308 else 1.055 * c ** (1 / 2.4) - 0.055


def oklab(rgb):
    r, g, b = (_lin(c / 255) for c in rgb)
    l = 0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b
    m = 0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b
    s = 0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b
    l, m, s = (x ** (1 / 3) if x > 0 else 0 for x in (l, m, s))
    return (0.2104542553 * l + 0.7936177850 * m - 0.0040720468 * s,
            1.9779984951 * l - 2.4285922050 * m + 0.4505937099 * s,
            0.0259040371 * l + 0.7827717662 * m - 0.8086757660 * s)


def oklab_rgb(L, a, b):
    l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3
    m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3
    s = (L - 0.0894841775 * a - 1.2914855480 * b) ** 3
    r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s
    g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s
    bb = -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
    return r, g, bb


def lch_rgb(L, C, h):
    """OKLCH → sRGB。色域を出る時は彩度だけを下げて収める"""
    import math
    lo, hi = 0.0, C
    for _ in range(18):
        r, g, b = oklab_rgb(L, hi * math.cos(h), hi * math.sin(h))
        if all(-1e-4 <= x <= 1 + 1e-4 for x in (r, g, b)):
            break
        hi = (lo + hi) / 2 if hi - lo > 1e-4 else lo
    r, g, b = oklab_rgb(L, hi * math.cos(h), hi * math.sin(h))
    return tuple(max(0, min(255, round(_gam(min(1, max(0, x))) * 255))) for x in (r, g, b))


def soft(x, lo, hi):
    """lo〜hi に滑らかに収める。端から w 以内に入った分だけ tanh で押し戻し、範囲の内側はそのまま"""
    import math
    w = 0.08
    if x < lo + w:
        return lo + w * (1 + math.tanh((x - lo - w) / w))
    if x > hi - w:
        return hi - w + w * math.tanh((x - hi + w) / w)
    return x


def ok_target(src, mask, part, target, max_dl=0.25):
    """部位を OKLCH の段の列で写す。明るさは差を足して 0.15〜目標+0.3 に滑らかに収め、色相は明るい段を黄、暗い段を青へずらし、
    彩度は影と艶で落とす山形に元の彩度の揺らぎを掛ける"""
    import math
    out = src
    o, m = out.load(), mask.load()
    pts = [(x, y) for y in range(src.height) for x in range(src.width) if m[x, y] == PARTS[part] and o[x, y][3]]
    if not pts:
        return out
    labs = {p: oklab(o[p][:3]) for p in pts}
    ml = sum(v[0] for v in labs.values()) / len(pts)
    mc = sum(math.hypot(v[1], v[2]) for v in labs.values()) / len(pts)
    if target[0] == "rand":
        h, c = band_pick(ml, target[1], part)
        tL, tC, th = ml, c, math.radians(h)
    elif target[0] == "hue":
        tL, tC, th = ml, target[2], math.radians(target[1])
    else:
        rgb = target[1] if target[0] == "color" else target
        tL, ta, tb = oklab(rgb)
        tL = max(ml - max_dl, min(ml + max_dl, tL))
        tC, th = math.hypot(ta, tb), math.atan2(tb, ta)
    yellow, blue = math.radians(90), math.radians(265)
    for p, (L, a, b) in labs.items():
        nL = soft(tL + (L - ml), 0.15, min(0.97, tL + 0.3))
        d = max(-1, min(1, (nL - tL) / 0.3))
        toward = yellow if d > 0 else blue
        dh = (math.atan2(math.sin(toward - th), math.cos(toward - th))) * min(1, abs(d)) * math.radians(18) / math.pi
        nh = th + dh
        w = max(0.25, 1 - d * d)
        jitter = max(0.7, min(1.3, math.hypot(a, b) / mc)) if mc > 0.02 else 1
        nC = tC * w * jitter
        o[p] = lch_rgb(nL, nC, nh) + (255,)
    return out


def apply_ok(src, mask, specs):
    """specs: 部位 → ("hue", 度, 彩度) か ("color", RGB) か RGB。OKLCH の段の列で写す (WPHI の src-tauri/src/recolor.rs と同じ計算)"""
    out = src.convert("RGBA")
    for part, target in specs.items():
        out = ok_target(out, mask, part, target)
    return out


def draft_auto(img):
    """絵ごとの規則を書かずに作る下書き (--auto)。コマごとに、頭の上の一番多い色の系統を髪、体の行の一番多い系統を鎧、
    2 番目 (体の 15% 以上) を服にする。肌 (暖色の明るい所)、輪郭 (暗い所)、虹彩 (鮮やかな青の小さな塊) は塗らない。
    色の系統は OKLCH の色相を 30 度ずつに分け、彩度の低い物 (C < 0.03) は「灰」の 1 つにまとめる"""
    import math
    from collections import Counter

    w, h = img.size
    px = img.load()
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    o = out.load()

    def info(c):
        L, a, b = oklab(c)
        return L, math.hypot(a, b), math.degrees(math.atan2(b, a)) % 360

    def family(c):
        L, C, hh = info(c)
        return "gray" if C < 0.03 else int(hh // 30)

    def is_skin(c):
        hh, ss, vv = hsv(c)
        return 10 <= hh <= 40 and 0.15 <= ss <= 0.65 and vv >= 0.55

    def is_iris(c):
        hh, ss, vv = hsv(c)
        return 185 <= hh <= 260 and ss >= 0.45 and vv >= 0.45

    parts = {}
    for fi, fx in enumerate(FRAME_X):
        fw = 16 if fx < 32 else 32
        for fy in range(ROWS):
            y0 = fy * FRAME_H
            cells = [(x, y) for y in range(y0, y0 + FRAME_H) for x in range(fx, fx + fw)]
            usable = {p for p in cells if px[p] != TEAL and info(px[p])[0] >= 0.2 and not is_skin(px[p])}
            # 虹彩 (頭の小さな青い塊)
            for p in [p for p in usable if p[1] - y0 < HEAD_ROWS and is_iris(px[p])]:
                parts[p] = "eye"
            crown = Counter(family(px[p]) for p in usable if p[1] - y0 < 9 and p not in parts)
            if crown:
                hair_f = crown.most_common(1)[0][0]
                seeds = [p for p in usable if p[1] - y0 < 9 and family(px[p]) == hair_f and p not in parts]
                q, seen = list(seeds), set(seeds)
                while q:
                    p = q.pop()
                    parts[p] = "hair"
                    for n in ((p[0] + 1, p[1]), (p[0] - 1, p[1]), (p[0], p[1] + 1), (p[0], p[1] - 1)):
                        if n in usable and n not in seen and n not in parts and n[1] - y0 < HEAD_ROWS and family(px[n]) == hair_f:
                            seen.add(n)
                            q.append(n)
            body = Counter(family(px[p]) for p in usable if p[1] - y0 >= 14 and p not in parts)
            total = sum(body.values())
            top = body.most_common(2)
            for k, (fam, cnt) in enumerate(top):
                if k == 1 and cnt < total * 0.15:
                    break
                part = "armor" if k == 0 else "cloth"
                for p in usable:
                    if p[1] - y0 >= 14 and p not in parts and family(px[p]) == fam:
                        parts[p] = part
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
        if "--auto" in sys.argv:
            mask = draft_auto(src)
        elif name in CONFIGS:
            mask = draft_config(src, CONFIGS[name], (0, 1) if name in SMALL_ONLY else (0, 1, 2, 3))
        else:
            mask = draft(src)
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
            img = apply_ok(src, mask, name_specs(nm, ["hair", "armor", "cloth", "weapon", "wing", "eye"]))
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
        img = apply_ok(src, mask, colors)
        both = Image.new("RGBA", (src.width * 2, src.height))
        both.paste(src.convert("RGBA"), (0, 0))
        both.paste(img, (src.width, 0))
        (ROOT / "out").mkdir(exist_ok=True)
        both.resize((both.width * 4, both.height * 4), Image.NEAREST).save(ROOT / f"out/recolor-{name}.png")
        print(f"out/recolor-{name}.png を作った")


main()
