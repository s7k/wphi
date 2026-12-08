// 持ち物の絵の番号 (itemIcons.png の何枚目か) を決める。
// 番号で決まる物 (契約書・薬) → 名前のキーワード → 用途の順に試す。名前は世界ごとに GM が付けるので、外れても用途の絵に戻るだけ
import type { ItemInfo } from "./protocol";

/** 用途(IT_*)の番号 */
export const IT = { armor: 1, weapon: 2, food: 3, resource: 4, jewel: 5, charge: 6, accessory: 7, spellJewel: 8, evently: 12, scroll: 13, currency: 14 };

/** itemIcons.png の枚数 */
export const ICON_COUNT = 46;
const WEAPON_COUNT = 11;
/** 背負い袋。用途が「その他」の持ち物と、カバンのボタン */
export const BAG_ICON = 20;
export const STATUS_ICON = 21;
/** 自動攻撃でカルマの低い NPC も対象にするかのボタンの絵 (含む: ドクロ、除く: 白い鳩) */
export const SKULL_ICON = 40;
export const DOVE_ICON = 41;
const STRIKER = 6;
const RESOURCE = 13;

/** 食べ物の既定 (12) は Pixel Food の骨付き肉。22 枚目からの絵。矢 (44) と弓 (45) は公開版では投げ矢 (3) と同じ絵で、配布版では別の絵。35〜37 は Shade の Assorted RPG Icons、28・29・42・43 は Henry Software の Pixel Food (CC0) から切り出し、他は WPHI で描いた */
const ICON = {
  contract: 22, antidote: 23, elixir: 24, crown: 25, crest: 26, fang: 27, bread: 28, fish: 29,
  egg: 30, letter: 31, pelt: 32, vegetable: 33, key: 34, tea: 35, stew: 36, robe: 37, necklace: 38, jelly: 39, roll: 42, cake: 43, arrow: 44, bow: 45,
};

/** 用途 → 絵の番号。無い用途は背負い袋 */
const ITEM_ICON: Partial<Record<number, number>> = {
  [IT.armor]: 11,
  [IT.food]: 12,
  [IT.resource]: 13,
  [IT.jewel]: 14,
  [IT.charge]: 15,
  [IT.accessory]: 16,
  [IT.spellJewel]: 17,
  [IT.scroll]: 18,
  [IT.currency]: 19,
};

/** チャージの効果 (op[2]、phidm-v6 の docs/gm/world/magic.md の番号) → 絵 */
const CHARGE_ICON: Partial<Record<number, number>> = { 27: ICON.antidote, 99: ICON.contract };

/** 用途ごとの名前のキーワード。上から順に試す。語の途中 (spear の ear) に当たらないよう単語の境目で区切る */
const word = (s: string) => new RegExp(`\\b(${s})\\b`, "i");
/** 用途が「その他」の物 (クエストの品など) */
const OTHER = -1;
const NAME_ICON: [number, RegExp, number][] = [
  [IT.charge, word("bow|longbow"), ICON.bow],
  [IT.food, word("roll"), ICON.roll],
  [IT.food, word("cake|tart|pie"), ICON.cake],
  [IT.food, word("bread"), ICON.bread],
  [IT.food, word("stew"), ICON.stew],
  [IT.food, word("tea"), ICON.tea],
  [IT.food, word("sardine|bream|fish"), ICON.fish],
  [IT.food, word("egg"), ICON.egg],
  [IT.food, word("elixir"), ICON.elixir],
  [IT.armor, word("cloak|mantle|robe|cloth"), ICON.robe],
  [IT.accessory, word("crown"), ICON.crown],
  [IT.accessory, word("amulet|necklace|pendant|charm"), ICON.necklace],
  [OTHER, word("letter|letters|report|receipt|manifest|writ|chart|page"), ICON.letter],
  [OTHER, word("crest"), ICON.crest],
  [OTHER, word("pelt|scale|shell"), ICON.pelt],
  [OTHER, word("fang|ear"), ICON.fang],
  [OTHER, word("cabbage|carrot|wheat|flour|dates|herb|lily"), ICON.vegetable],
  [OTHER, word("arrow|arrows"), ICON.arrow],
  [OTHER, word("slime|jelly"), ICON.jelly],
  [OTHER, word("ore|plank|heartwood|sailcloth"), RESOURCE],
  [OTHER, word("hammer"), STRIKER],
  [OTHER, word("ring"), ITEM_ICON[IT.accessory]!],
  [OTHER, word("roll"), ICON.roll],
  [OTHER, word("tithe"), ITEM_ICON[IT.currency]!],
  [OTHER, word("key"), ICON.key],
];

/** 特殊効果 (op[3]) が Hit is Use (30) か Hit with Use (31) のチャージの品。手に持って振る武器なので、武器の型の絵にする (Starpiercer など) */
const SE_HIT_IS_USE = 30;
const SE_HIT_WITH_USE = 31;
const swungCharge = (it: ItemInfo) =>
  it.it === IT.charge && (it.op[3] === SE_HIT_IS_USE || it.op[3] === SE_HIT_WITH_USE) && !word("bow|longbow").test(it.name);

export function iconOf(it: ItemInfo): number {
  if (it.it === IT.weapon || swungCharge(it)) return it.wt >= 0 && it.wt < WEAPON_COUNT ? it.wt : 1;
  if (it.it === IT.charge && CHARGE_ICON[it.op[2]] !== undefined) return CHARGE_ICON[it.op[2]]!;
  const use = ITEM_ICON[it.it] === undefined ? OTHER : it.it;
  return NAME_ICON.find(([u, re]) => u === use && re.test(it.name))?.[2] ?? ITEM_ICON[it.it] ?? BAG_ICON;
}

/**
 * 材質(MT_*、phidm-v6 の docs/gm/world/item.md)→ 武器と防具の金属の部分に乗せる色。鋼は絵のままなので無い。
 * 金属の部分は itemIconsMetal.png (itemIcons.png の灰色と青灰色の所。tools/itemIconsMetal.py で作る)。Epic は塗らず、絵の縁を光らせる (isEpic)
 */
const MT_TINT: Partial<Record<number, string>> = {
  0: "#8a5a32", // 革
  1: "#a0703a", // 木
  2: "#8a8a80", // 石
  4: "#c8d8f0", // 銀
  5: "#5fd0e0", // ミスリル
  6: "#e8b030", // オリハルコン
  7: "#6040a0", // アダマンタイト
  8: "#c060e0", // 魔法
};

/** 一点物の材質 (MT_EPIC)。用途を問わず絵の縁を金色に光らせる */
export const isEpic = (it: ItemInfo) => it.mt === 14;

/** 持ち物の絵に乗せる材質の色。武器と、鎧の絵 (11 番) の防具だけ */
export function tintOf(it: ItemInfo): string | undefined {
  if (it.it !== IT.weapon && !(it.it === IT.armor && iconOf(it) === ITEM_ICON[IT.armor])) return undefined;
  return MT_TINT[it.mt];
}
