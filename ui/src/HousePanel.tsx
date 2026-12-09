// 住まいの手入れ。持ち主が自分の住まいに居る間だけ、DM が置ける地形の名前を送る (#ex-house on。phidm-v6 の phi_house.rs)。
// 地形を 1 つ選び、向きのボタンを押すと、自分の隣のそのマスに置く (#ex-house set 番号 向き)。
// 外周の壁と入口・出口は変えられず、通れるマスが囲まれて離れ離れになる置き方は DM が断る
import { useState } from "react";

const DIRS: [string, string][] = [
  ["n", "北"],
  ["w", "西"],
  ["e", "東"],
  ["s", "南"],
];

export function HousePanel(props: { chips: string[]; message: string; onSet: (chip: number, dir: string) => void }) {
  const [chip, setChip] = useState(0);
  return (
    <div className="house-panel">
      <p className="house-help">置く地形を選び、置く向きを押すと、隣のマスがその地形になります。</p>
      <div className="house-chips" role="radiogroup" aria-label="地形">
        {props.chips.map((c, i) => (
          <button key={c} type="button" role="radio" aria-checked={chip === i} className={chip === i ? "selected" : ""} onClick={() => setChip(i)}>
            {c}
          </button>
        ))}
      </div>
      <div className="house-dirs">
        {DIRS.map(([d, label]) => (
          <button key={d} type="button" className={`house-dir-${d}`} onClick={() => props.onSet(chip, d)}>
            {label}に置く
          </button>
        ))}
      </div>
      {props.message && <p className="house-message">{props.message}</p>}
    </div>
  );
}
