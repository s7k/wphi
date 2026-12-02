// 配布版だけの絵。非公開の s7k/wphi-assets の privateArt.ts に、vite.config.ts の alias で差し替わる。
// 公開版は null で、魔法は pixelIcons.ts のドット絵、技は lucide のアイコンのまま
/** 一覧の画像の (列, 行) */
export type SpriteCell = [col: number, row: number];
export type PrivateArt = {
  /** 16x16 を並べた一覧の画像 */
  url: string;
  cols: number;
  rows: number;
  /** 魔法の効果 (#v6 S の ef) → 絵。0 は無い効果の時 */
  spells: Record<number, SpriteCell>;
  /** 技の名前 (小文字) → 絵。無い名前は default */
  skills: Record<string, SpriteCell> & { default: SpriteCell };
};
export const PRIVATE_ART: PrivateArt | null = null;
