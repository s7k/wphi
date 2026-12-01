//! キャラグラの色違い。絵の部位 (髪、鎧、武器、虹彩、羽根、服) の色を替える。元の絵は変えない。
//!
//! 部位は絵と同じ大きさの塗り分け `chara/<グラ>.parts.png` で決める (赤が髪、青が鎧、緑が武器、黄が虹彩、紫が羽根、水色が服。透明は変えない)。
//! 塗り分けの下書きは tools/partsMask.py が作る。どの部位をどう変えるかは UI が世界の決まり (`#v6 V`) から決め、
//! 絵の URL の `rc=` で渡す (ui/src/recolor.ts)。
//!
//! `rc` は `部位=指定` を `,` で並べた物。指定は 3 通り。
//! - `r` と乱数 (`hair=r0.4231`): 部位の色の系統 (髪・服等は明るさの帯 BANDS、武器は METAL、虹彩は EYE) から選ぶ。明るさは元の絵のまま
//! - `h` と `色相(度):彩度` (`hair=h245:0.09`): 明るさは元の絵のまま、色相と彩度 (OKLCH の C) を替える
//! - `c` と 6 桁の 16 進 (`hair=c6b4226`): その色の色相と彩度にし、明るさは部位の元の明るさから ±MAX_DL までで寄せる
//!
//! 色は OKLCH (知覚の明るさ L、彩度 C、色相 h) で写す。HLS で写すと、明るい部位を暗い色にした時に濃淡が縮み、
//! 艶の白が浮いた。明るさは元のドットと部位の平均との差を保ち、輪郭の黒より上・目標+0.3 までに滑らかに収める。
//! 色相は明るい段を黄、暗い段を青へ少しずらし (ドット絵の陰影の作法)、彩度は影と艶で落とし、元の彩度の揺らぎを掛ける。
//! 淡い色の部位を無理に濃い色にしない (明るさは元から取る) のは、茶髪が肌と近く合わせにくかった事からの決め事。
//! tools/partsMask.py の apply_ok と同じ計算。

use image::{Rgba, RgbaImage};
use std::f32::consts::PI;

/// 塗り分けの色 → 部位の名前
const PARTS: [([u8; 3], &str); 6] = [
    ([255, 0, 0], "hair"),
    ([0, 0, 255], "armor"),
    ([0, 255, 0], "weapon"),
    ([255, 255, 0], "eye"),
    ([255, 0, 255], "wing"),
    ([0, 255, 255], "cloth"),
];

/// `c` の指定で、明るさを部位の元の明るさからこれ以上離さない
const MAX_DL: f32 = 0.25;

/// `r` の指定で選ぶ候補 (色相 度, OKLCH の彩度)。部位の元の明るさ (OKLab の L の平均) の帯で替える。
/// 暗い部位に淡い色、明るい部位に暗い色は合わない (docs/recolor.md)。並びを変えると全員の色が変わるので、足す時は後ろへ
const BANDS: [(f32, &[(f32, f32)]); 3] = [
    // 暗い (黒髪、黒い鎧): 焦げ茶、栗、濃紺、鉄紺、えんじ、深緑、紫紺、黒
    (
        0.45,
        &[
            (52.0, 0.05),
            (41.0, 0.067),
            (270.0, 0.071),
            (266.0, 0.049),
            (16.0, 0.108),
            (161.0, 0.049),
            (305.0, 0.078),
            (286.0, 0.007),
        ],
    ),
    // 中くらい (茶髪、色の付いた服): 茶、金茶、赤、青、青緑、緑、紫、灰
    (
        0.7,
        &[
            (60.0, 0.085),
            (75.0, 0.1),
            (25.0, 0.148),
            (265.0, 0.135),
            (195.0, 0.09),
            (148.0, 0.125),
            (310.0, 0.133),
            (286.0, 0.012),
        ],
    ),
    // 明るい (金髪、白い服): 桃、薄紫、空色、水色、薄緑、緑、金、銀、橙
    (
        f32::INFINITY,
        &[
            (350.0, 0.1),
            (305.0, 0.1),
            (245.0, 0.09),
            (205.0, 0.09),
            (150.0, 0.1),
            (135.0, 0.13),
            (85.0, 0.12),
            (260.0, 0.015),
            (55.0, 0.12),
        ],
    ),
];

/// 武器の色の系統 (金属): 鋼、金、青銅、銅、黒鉄、青鋼。明るさは元のまま
const METAL: &[(f32, f32)] = &[
    (260.0, 0.02),
    (85.0, 0.12),
    (60.0, 0.09),
    (45.0, 0.1),
    (286.0, 0.008),
    (240.0, 0.05),
];
/// 虹彩の色の系統: 青、緑、琥珀、赤、紫、灰
const EYE: &[(f32, f32)] = &[
    (245.0, 0.12),
    (150.0, 0.12),
    (75.0, 0.12),
    (25.0, 0.15),
    (305.0, 0.12),
    (260.0, 0.02),
];

/// 部位 part の色の系統から、乱数 r (0〜1) で候補を選ぶ (色相 ラジアン, 彩度)。
/// 髪・鎧・服・羽根は部位の明るさ ml の帯 (BANDS)、武器は金属、虹彩は目の色
fn band_pick(part: &str, ml: f32, r: f32) -> (f32, f32) {
    let list = match part {
        "weapon" => METAL,
        "eye" => EYE,
        _ => BANDS.iter().find(|(top, _)| ml < *top).unwrap().1,
    };
    let (h, c) = list[((r.clamp(0.0, 0.999_999) * list.len() as f32) as usize).min(list.len() - 1)];
    (h.to_radians(), c)
}

enum Spec {
    /// 色相 (ラジアン) と彩度。明るさは元のまま
    Hue(f32, f32),
    /// 乱数 (0〜1)。部位の明るさの帯の候補 (BANDS) から選ぶ。明るさは元のまま
    Random(f32),
    /// 目標の色 (sRGB 0〜1)
    Color([f32; 3]),
}

/// `rc` を部位ごとの指定に分ける。読めない所は飛ばす
fn parse(rc: &str) -> Vec<(&str, Spec)> {
    rc.split(',')
        .filter_map(|kv| {
            let (part, v) = kv.split_once('=')?;
            let spec = if let Some(hex) = v.strip_prefix('c') {
                let n = u32::from_str_radix(hex, 16).ok().filter(|_| hex.len() == 6)?;
                Spec::Color([(n >> 16) as u8, (n >> 8) as u8, n as u8].map(|c| c as f32 / 255.0))
            } else if let Some(r) = v.strip_prefix('r') {
                Spec::Random(r.parse::<f32>().ok()?)
            } else {
                let (h, c) = v.strip_prefix('h')?.split_once(':')?;
                Spec::Hue(h.parse::<f32>().ok()?.to_radians(), c.parse::<f32>().ok()?)
            };
            PARTS.iter().any(|(_, p)| *p == part).then_some((part, spec))
        })
        .collect()
}

fn lab_of(p: Rgba<u8>) -> [f32; 3] {
    oklab([p.0[0], p.0[1], p.0[2]].map(|c| c as f32 / 255.0))
}

/// 色違いを掛ける。mask は塗り分け (img と同じ大きさでなければ何もしない)
pub fn apply(img: &mut RgbaImage, mask: &RgbaImage, rc: &str) {
    if img.dimensions() != mask.dimensions() {
        return;
    }
    for (part, spec) in parse(rc) {
        let rgb = PARTS.iter().find(|(_, p)| *p == part).unwrap().0;
        let pts: Vec<(u32, u32)> = mask
            .enumerate_pixels()
            .filter(|(x, y, m)| m.0[3] > 0 && m.0[..3] == rgb && img.get_pixel(*x, *y).0[3] > 0)
            .map(|(x, y, _)| (x, y))
            .collect();
        if pts.is_empty() {
            continue;
        }
        let labs: Vec<[f32; 3]> = pts.iter().map(|&(x, y)| lab_of(*img.get_pixel(x, y))).collect();
        let n = labs.len() as f32;
        let ml = labs.iter().map(|c| c[0]).sum::<f32>() / n;
        let mc = labs.iter().map(|c| c[1].hypot(c[2])).sum::<f32>() / n;
        let (tl, tc, th) = match spec {
            Spec::Hue(h, c) => (ml, c, h),
            Spec::Random(r) => {
                let (h, c) = band_pick(part, ml, r);
                (ml, c, h)
            }
            Spec::Color(c) => {
                let [l, a, b] = oklab(c);
                (l.clamp(ml - MAX_DL, ml + MAX_DL), a.hypot(b), b.atan2(a))
            }
        };
        let (yellow, blue) = (90f32.to_radians(), 265f32.to_radians());
        for (&(x, y), &[l, a, b]) in pts.iter().zip(&labs) {
            let nl = soft(tl + (l - ml), 0.15, (tl + 0.3).min(0.97));
            // 明るい段は黄へ、暗い段は青へ最大 18 度ずらす
            let d = ((nl - tl) / 0.3).clamp(-1.0, 1.0);
            let toward = if d > 0.0 { yellow } else { blue };
            let diff = (toward - th).sin().atan2((toward - th).cos());
            let nh = th + diff * d.abs() * 18f32.to_radians() / PI;
            // 彩度は影と艶で落とす山形に、元の彩度の揺らぎ (0.7〜1.3 倍) を掛ける
            let jitter = if mc > 0.02 {
                (a.hypot(b) / mc).clamp(0.7, 1.3)
            } else {
                1.0
            };
            let nc = tc * (1.0 - d * d).max(0.25) * jitter;
            let alpha = img.get_pixel(x, y).0[3];
            let [r, g, bb] = lch_rgb(nl, nc, nh);
            img.put_pixel(x, y, Rgba([r, g, bb, alpha]));
        }
    }
}

/// lo〜hi に滑らかに収める。端から 0.08 以内に入った分だけ tanh で押し戻し、内側はそのまま
fn soft(x: f32, lo: f32, hi: f32) -> f32 {
    const W: f32 = 0.08;
    if x < lo + W {
        lo + W * (1.0 + ((x - lo - W) / W).tanh())
    } else if x > hi - W {
        hi - W + W * ((x - hi + W) / W).tanh()
    } else {
        x
    }
}

fn to_linear(c: f32) -> f32 {
    if c <= 0.04045 {
        c / 12.92
    } else {
        ((c + 0.055) / 1.055).powf(2.4)
    }
}

fn to_gamma(c: f32) -> f32 {
    if c <= 0.003_130_8 {
        12.92 * c
    } else {
        1.055 * c.powf(1.0 / 2.4) - 0.055
    }
}

/// sRGB (0〜1) → OKLab
fn oklab(rgb: [f32; 3]) -> [f32; 3] {
    let [r, g, b] = rgb.map(to_linear);
    let l = (0.412_221_46 * r + 0.536_332_55 * g + 0.051_445_995 * b).cbrt();
    let m = (0.211_903_5 * r + 0.680_699_5 * g + 0.107_396_96 * b).cbrt();
    let s = (0.088_302_46 * r + 0.281_718_85 * g + 0.629_978_7 * b).cbrt();
    [
        0.210_454_26 * l + 0.793_617_8 * m - 0.004_072_047 * s,
        1.977_998_5 * l - 2.428_592_2 * m + 0.450_593_7 * s,
        0.025_904_037 * l + 0.782_771_77 * m - 0.808_675_77 * s,
    ]
}

/// OKLab → 線形の sRGB (色域の外は 0〜1 を出る)
fn oklab_linear(l: f32, a: f32, b: f32) -> [f32; 3] {
    let l_ = (l + 0.396_337_78 * a + 0.215_803_76 * b).powi(3);
    let m_ = (l - 0.105_561_35 * a - 0.063_854_17 * b).powi(3);
    let s_ = (l - 0.089_484_18 * a - 1.291_485_5 * b).powi(3);
    [
        4.076_741_7 * l_ - 3.307_711_6 * m_ + 0.230_969_94 * s_,
        -1.268_438 * l_ + 2.609_757_4 * m_ - 0.341_319_38 * s_,
        -0.004_196_086 * l_ - 0.703_418_6 * m_ + 1.707_614_7 * s_,
    ]
}

/// OKLCH → sRGB。色域を出る時は彩度だけを下げて収める
fn lch_rgb(l: f32, c: f32, h: f32) -> [u8; 3] {
    let inside = |c: f32| {
        oklab_linear(l, c * h.cos(), c * h.sin())
            .iter()
            .all(|v| (-1e-4..=1.0 + 1e-4).contains(v))
    };
    let mut c = c;
    if !inside(c) {
        let (mut lo, mut hi) = (0.0, c);
        for _ in 0..18 {
            let mid = (lo + hi) / 2.0;
            if inside(mid) { lo = mid } else { hi = mid }
        }
        c = lo;
    }
    oklab_linear(l, c * h.cos(), c * h.sin()).map(|v| (to_gamma(v.clamp(0.0, 1.0)) * 255.0).round() as u8)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn oklab_round_trip() {
        for c in [
            [227u8, 163, 106],
            [0, 0, 0],
            [255, 255, 255],
            [76, 169, 218],
            [104, 93, 114],
        ] {
            let [l, a, b] = oklab(c.map(|v| v as f32 / 255.0));
            let back = lch_rgb(l, a.hypot(b), b.atan2(a));
            assert!(
                back.iter().zip(c).all(|(x, y)| (*x as i32 - y as i32).abs() <= 1),
                "{c:?} → {back:?}"
            );
        }
    }

    /// 塗り分けた部位だけが変わり、明るさとその順は保つ。塗り分けの無いドットは変えない
    #[test]
    fn recolors_only_masked_parts_and_keeps_lightness() {
        let mut img = RgbaImage::from_fn(3, 1, |x, _| match x {
            0 => Rgba([250, 198, 15, 255]),  // 明るい金
            1 => Rgba([170, 116, 23, 255]),  // 暗い金
            _ => Rgba([227, 163, 106, 255]), // 肌 (塗らない)
        });
        let mask = RgbaImage::from_fn(3, 1, |x, _| {
            if x < 2 {
                Rgba([255, 0, 0, 255])
            } else {
                Rgba([0, 0, 0, 0])
            }
        });
        let before = lab_of(*img.get_pixel(0, 0));
        apply(&mut img, &mask, "hair=h245:0.09,bogus=h0:0.1,armor=x");
        let (a0, a1) = (lab_of(*img.get_pixel(0, 0)), lab_of(*img.get_pixel(1, 0)));
        assert!(a0[0] > a1[0], "明るい所は明るいまま");
        assert!((a0[0] - before[0]).abs() < 0.05, "明るさは元のまま");
        let h = a0[2].atan2(a0[1]).to_degrees().rem_euclid(360.0);
        assert!((200.0..290.0).contains(&h), "空色の色相 ({h})");
        assert_eq!(img.get_pixel(2, 0).0, [227, 163, 106, 255]);
    }

    /// r の指定は部位の明るさの帯で候補を替える (黒い髪は暗い帯、金髪は明るい帯)
    #[test]
    fn random_picks_from_lightness_band() {
        assert_eq!(
            band_pick("hair", 0.25, 0.0).0,
            52f32.to_radians(),
            "暗い帯の先頭は焦げ茶"
        );
        assert_eq!(
            band_pick("hair", 0.84, 0.0).0,
            350f32.to_radians(),
            "明るい帯の先頭は桃"
        );
        assert_eq!(
            band_pick("weapon", 0.84, 0.0).0,
            260f32.to_radians(),
            "武器は金属の色 (鋼)"
        );
        let mut img = RgbaImage::from_pixel(1, 1, Rgba([30, 30, 34, 255]));
        apply(
            &mut img,
            &RgbaImage::from_pixel(1, 1, Rgba([255, 0, 0, 255])),
            "hair=r0.3",
        );
        let p = img.get_pixel(0, 0).0;
        let l = lab_of(*img.get_pixel(0, 0))[0];
        assert!(l < 0.4, "黒髪は暗いまま ({p:?}, L {l})");
    }

    /// c の指定は明るさを元から MAX_DL までしか動かさない (淡い色の部位を黒にしない)
    #[test]
    fn color_target_keeps_lightness_near() {
        let mut img = RgbaImage::from_pixel(1, 1, Rgba([250, 230, 160, 255]));
        let l0 = lab_of(*img.get_pixel(0, 0))[0];
        apply(
            &mut img,
            &RgbaImage::from_pixel(1, 1, Rgba([255, 0, 0, 255])),
            "hair=c101010",
        );
        let l = lab_of(*img.get_pixel(0, 0))[0];
        assert!(l >= l0 - MAX_DL - 0.02, "{l0} → {l}");
    }
}
