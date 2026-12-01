/**
 * キャラグラの色違い。世界が許していれば (#v6 V on、phidm-v6 の phi.td の `:U CV`)、キャラの名前から部位ごとの乱数を決め、
 * 絵の URL の rc= にする。どの色にするかは絵を作る側 (src-tauri/src/recolor.rs) が部位の色の系統から選ぶ
 * (髪・鎧・服・羽根は元の明るさの帯、武器は金属、虹彩は目の色)。塗り分けに無い部位は何もしない。
 *
 * 乱数は「名前 + 部位」の FNV-1a を種にした xorshift。同じ名前ならどのクライアントでも、入り直しても同じ色になる。
 * 式や recolor.rs の候補の並びを変えると全員の色が変わるので変えない。仕組みと作り方は docs/06-recolor.md
 */

const PARTS = ["hair", "armor", "cloth", "weapon", "wing", "eye"];
const MASK64 = (1n << 64n) - 1n;

/** 種の文字列から 0〜1 の乱数を 1 つ作る */
function seedRandom(seed: string): number {
  let h = 0xcbf29ce484222325n;
  for (const b of new TextEncoder().encode(seed)) h = ((h ^ BigInt(b)) * 0x100000001b3n) & MASK64;
  h ^= (h << 13n) & MASK64;
  h ^= h >> 7n;
  h ^= (h << 17n) & MASK64;
  return Number(h >> 11n) / 2 ** 53;
}

/** キャラの名前から rc= の値を作る。名前が無ければ "" */
export function recolorParam(name: string): string {
  if (!name) return "";
  return PARTS.map((part) => `${part}=r${seedRandom(`${name}\u0000${part}`).toFixed(6)}`).join(",");
}

/** 今の世界が色違いを許しているか (地図の状態 MapState.recolors が変わる度に入れ替える) */
let enabled = false;
export function setRecolors(lines: string[] | undefined) {
  enabled = (lines ?? []).includes("on");
}
export const recolorFor = (name: string, _gra: string) => (enabled ? recolorParam(name) : "");
