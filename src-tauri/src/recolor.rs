//! キャラグラの色違い。絵の部位 (髪、鎧、武器、虹彩) に色のフィルタを掛ける。元の絵は変えない。
//!
//! 部位は絵と同じ大きさの塗り分け `chara/<グラ>.parts.png` で決める (赤が髪、青が鎧、緑が武器、黄が虹彩。透明は変えない)。
//! 塗り分けの下書きは tools/partsMask.py が作る。どの部位をどう変えるかは UI が世界の決まり (`#v6 V`) から決め、
//! 絵の URL の `rc=` で渡す (ui/src/recolor.ts)。
//!
//! `rc` は `部位=指定` を `,` で並べた物。指定は 2 通り。
//! - `c` と 6 桁の 16 進 (`hair=c6b4226`): その色へのフィルタ。部位の平均の色から指定の色への差を、各ドットに掛ける
//! - `f` と `色相:彩度:明るさ` (`armor=f0.25:1.1:-0.05`): 色相を回し (0〜1 で 1 周)、彩度に倍率を掛け、明るさをずらす
//!
//! どちらも塗りつぶさないので、ドットごとの濃淡と色の揺らぎが残る。tools/partsMask.py の recolor と apply_filters と同じ計算。

use image::{Rgba, RgbaImage};

/// 塗り分けの色 → 部位の名前
const PARTS: [([u8; 3], &str); 4] = [
    ([255, 0, 0], "hair"),
    ([0, 0, 255], "armor"),
    ([0, 255, 0], "weapon"),
    ([255, 255, 0], "eye"),
];

enum Spec {
    Color([f32; 3]),
    Filter(f32, f32, f32),
}

/// `rc` を部位ごとの指定に分ける。読めない所は飛ばす
fn parse(rc: &str) -> Vec<(&str, Spec)> {
    rc.split(',')
        .filter_map(|kv| {
            let (part, v) = kv.split_once('=')?;
            let spec = if let Some(hex) = v.strip_prefix('c') {
                let n = u32::from_str_radix(hex, 16).ok().filter(|_| hex.len() == 6)?;
                Spec::Color([(n >> 16) as u8, (n >> 8) as u8, n as u8].map(|c| c as f32 / 255.0))
            } else {
                let mut f = v.strip_prefix('f')?.split(':').map(|x| x.parse::<f32>().ok());
                Spec::Filter(f.next()??, f.next()??, f.next()??)
            };
            PARTS.iter().any(|(_, p)| *p == part).then_some((part, spec))
        })
        .collect()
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
        let hls: Vec<[f32; 3]> = pts.iter().map(|&(x, y)| rgb_to_hls(img.get_pixel(x, y).0)).collect();
        // 色相の平均は円の上で、彩度の重みを付けて取る (灰色の色相は当てにならない)
        let (sx, sy) = hls.iter().fold((0.0, 0.0), |(a, b), [h, _, s]| {
            let t = h * std::f32::consts::TAU;
            (a + t.cos() * s, b + t.sin() * s)
        });
        let mh = (sy.atan2(sx) / std::f32::consts::TAU).rem_euclid(1.0);
        let n = hls.len() as f32;
        let ml = hls.iter().map(|c| c[1]).sum::<f32>() / n;
        let ms = hls.iter().map(|c| c[2]).sum::<f32>() / n;
        for (&(x, y), &[h, l, s]) in pts.iter().zip(&hls) {
            let [nh, nl, ns] = match spec {
                Spec::Color(c) => {
                    let [th, tl, ts] = rgb_to_hls_f(c);
                    // 灰色に近いドットは指定の色相。他は平均の色相から指定の色相への差だけ回す
                    let nh = if s < 0.12 { th } else { (h + th - mh).rem_euclid(1.0) };
                    let ns = if ms > 0.02 { ts * (s / ms).clamp(0.5, 1.5) } else { ts };
                    // 明るさは平均を指定の明るさへ、0 と 1 はそのまま (艶の白と影を残す)
                    let nl = if l <= ml {
                        l * tl / ml
                    } else {
                        tl + (l - ml) * (1.0 - tl) / (1.0 - ml).max(1e-6)
                    };
                    [nh, nl, ns]
                }
                Spec::Filter(dh, ks, dl) => {
                    let nh = ((if s < 0.12 { mh } else { h }) + dh).rem_euclid(1.0);
                    // 灰色の部位 (鎧等) は彩度が無いので、倍率だけでは色が付かない。平均の彩度が低い時は足して色を付ける
                    let ns = (s * ks + if ms < 0.12 { 0.35 * ks } else { 0.0 }).min(1.0);
                    let nl = (l + dl * (1.0 - (2.0 * l - 1.0).abs())).clamp(0.03, 0.97);
                    [nh, nl, ns]
                }
            };
            let a = img.get_pixel(x, y).0[3];
            let [r, g, b] = hls_to_rgb(nh, nl.clamp(0.0, 1.0), ns.clamp(0.0, 1.0));
            img.put_pixel(x, y, Rgba([r, g, b, a]));
        }
    }
}

fn rgb_to_hls(p: [u8; 4]) -> [f32; 3] {
    rgb_to_hls_f([p[0], p[1], p[2]].map(|c| c as f32 / 255.0))
}

/// Python の colorsys.rgb_to_hls と同じ (h, l, s)
fn rgb_to_hls_f([r, g, b]: [f32; 3]) -> [f32; 3] {
    let (max, min) = (r.max(g).max(b), r.min(g).min(b));
    let l = (max + min) / 2.0;
    if max == min {
        return [0.0, l, 0.0];
    }
    let d = max - min;
    let s = if l <= 0.5 {
        d / (max + min)
    } else {
        d / (2.0 - max - min)
    };
    let (rc, gc, bc) = ((max - r) / d, (max - g) / d, (max - b) / d);
    let h = if r == max {
        bc - gc
    } else if g == max {
        2.0 + rc - bc
    } else {
        4.0 + gc - rc
    };
    [(h / 6.0).rem_euclid(1.0), l, s]
}

/// Python の colorsys.hls_to_rgb と同じ
fn hls_to_rgb(h: f32, l: f32, s: f32) -> [u8; 3] {
    let to = |v: f32| (v * 255.0).round().clamp(0.0, 255.0) as u8;
    if s == 0.0 {
        return [to(l); 3];
    }
    let m2 = if l <= 0.5 { l * (1.0 + s) } else { l + s - l * s };
    let m1 = 2.0 * l - m2;
    let v = |hue: f32| {
        let hue = hue.rem_euclid(1.0);
        if hue < 1.0 / 6.0 {
            m1 + (m2 - m1) * hue * 6.0
        } else if hue < 0.5 {
            m2
        } else if hue < 2.0 / 3.0 {
            m1 + (m2 - m1) * (2.0 / 3.0 - hue) * 6.0
        } else {
            m1
        }
    };
    [to(v(h + 1.0 / 3.0)), to(v(h)), to(v(h - 1.0 / 3.0))]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hls_round_trip() {
        for c in [
            [227u8, 163, 106],
            [0, 0, 0],
            [255, 255, 255],
            [76, 169, 218],
            [104, 93, 114],
        ] {
            let [h, l, s] = rgb_to_hls([c[0], c[1], c[2], 255]);
            assert_eq!(hls_to_rgb(h, l, s), c);
        }
    }

    /// 塗り分けた部位だけが変わり、濃淡の順は保つ。塗り分けの無いドットと透明は変えない
    #[test]
    fn filters_only_masked_parts_and_keeps_shading() {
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
        apply(&mut img, &mask, "hair=c6b4226,bogus=c000000,armor=x");
        let [_, l0, _] = rgb_to_hls(img.get_pixel(0, 0).0);
        let [_, l1, _] = rgb_to_hls(img.get_pixel(1, 0).0);
        assert!(l0 > l1, "明るい所は明るいまま");
        assert_ne!(img.get_pixel(0, 0).0, [250, 198, 15, 255]);
        assert_eq!(img.get_pixel(2, 0).0, [227, 163, 106, 255]);
        // 色相の回転
        let mut img2 = RgbaImage::from_pixel(1, 1, Rgba([200, 50, 50, 255]));
        apply(
            &mut img2,
            &RgbaImage::from_pixel(1, 1, Rgba([0, 255, 0, 255])),
            "weapon=f0.3333:1:0",
        );
        let [h, _, _] = rgb_to_hls(img2.get_pixel(0, 0).0);
        assert!((h - 1.0 / 3.0).abs() < 0.01, "赤を 1/3 回すと緑");
    }
}
