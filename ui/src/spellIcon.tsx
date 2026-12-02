// 魔法と技の絵。配布版の絵 (privateArt.ts) があればそれを、無ければ公開版のドット絵を出す
import { Pixels } from "./BagPanel";
import { spellPixels } from "./pixelIcons.ts";
import { PRIVATE_ART, type PrivateArt, type SpriteCell } from "./privateArt.ts";

/** 一覧の画像の 1 枚。ぼやけないよう pixelated で拡大する (.item-icon) */
function Sprite(props: { art: PrivateArt; cell: SpriteCell; size: number }) {
  const { art, cell, size } = props;
  return (
    <span
      className="item-icon"
      aria-hidden="true"
      style={{
        width: size,
        height: size,
        backgroundImage: `url(${art.url})`,
        backgroundSize: `${art.cols * size}px ${art.rows * size}px`,
        backgroundPosition: `${-cell[0] * size}px ${-cell[1] * size}px`,
      }}
    />
  );
}

/** 魔法の効果 (ef) の絵 */
export function SpellIcon(props: { ef: number; size: number }) {
  if (!PRIVATE_ART) return <Pixels rows={spellPixels(props.ef)} size={props.size} />;
  return <Sprite art={PRIVATE_ART} cell={PRIVATE_ART.spells[props.ef] ?? PRIVATE_ART.spells[0]} size={props.size} />;
}

/** 技の絵。配布版の絵が無ければ null (呼ぶ側が公開版の絵を出す) */
export function SkillIcon(props: { name: string; size: number }) {
  if (!PRIVATE_ART) return null;
  const cell = PRIVATE_ART.skills[props.name.toLowerCase()] ?? PRIVATE_ART.skills.default;
  return <Sprite art={PRIVATE_ART} cell={cell} size={props.size} />;
}
