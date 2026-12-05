// コマンドパレット (CommandPalette.tsx) の項目の並べ方と探し方
/** id が "-" なら区切り線、空なら押せない見出し(超魔法のサブメニューの名前)。MenuBar.tsx の MenuModel と同じ形 */
type Menu = { name: string; items: { id: string; text: string }[] };

/** 「設定(&S)...」の (&S) と & を除く。窓の中のメニューはアクセスキーを持たない */
export const menuLabel = (text: string) => text.replace(/\(&.\)/, "").replace("&", "");

export type PaletteItem = { id: string; menu: string; text: string };

/** メニューを、選べる項目だけの1列にする。区切り線と見出し (id が空) は除く */
export function flattenMenus(menus: Menu[]): PaletteItem[] {
  return menus.flatMap((m) =>
    m.items.filter((it) => it.id && it.id !== "-").map((it) => ({ id: it.id, menu: menuLabel(m.name), text: menuLabel(it.text) })),
  );
}

/** 空白で区切った言葉を全部含む項目。メニューの名前でも探せる */
export function matchItems(items: PaletteItem[], query: string): PaletteItem[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return items.filter((it) => {
    const hay = `${it.menu} ${it.text}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

