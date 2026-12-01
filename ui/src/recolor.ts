/**
 * キャラグラの色違い。世界の決まり (#v6 V、phidm-v6 の phi.swt の `:V`) から、キャラの名前とグラごとに
 * 部位の色を決め、絵の URL の rc= にする。絵を作るのは src-tauri/src/recolor.rs (明るさは元の絵のまま、色相と彩度を替える)。
 *
 * - `random <グラ> <部位>...`: そのグラのキャラは、名前と部位から作る乱数で部位の色を選ぶ。既定の候補は HUES の色相。
 *   `<部位>=#rrggbb,#rrggbb,...` と書くと、その候補の中から選ぶ (色相と彩度を使い、明るさは元の絵から ±0.25 まで)
 * - `name "<名前>" <部位>=#rrggbb ...`: その名前のキャラの部位を指定の色にする。random より先に使う
 *
 * 乱数は「名前 + 部位」の FNV-1a を種にした xorshift。同じ名前ならどのクライアントでも同じ色になり、部位を足しても
 * 他の部位の色は変わらない。式や HUES の並びを変えると全員の色が変わるので変えない
 */

/** 既定の色相の候補 (度, OKLCH の彩度)。淡い色のキャラは淡いまま、現実離れした色も選ぶ (茶色は肌と近く合わせにくかった) */
const HUES: [number, number][] = [
  [350, 0.1], // 桃
  [305, 0.1], // 薄紫
  [245, 0.09], // 空色
  [205, 0.09], // 水色
  [150, 0.1], // 薄緑
  [135, 0.13], // 緑
  [85, 0.12], // 金
  [260, 0.015], // 銀
  [55, 0.12], // 橙
];
const PARTS = ["hair", "armor", "weapon", "eye", "wing", "cloth"];
const MASK64 = (1n << 64n) - 1n;

/** random の部位。colors があればその候補から選ぶ */
type RandomPart = { part: string; colors?: string[] };
type Rule = { kind: "random"; gra: string; parts: RandomPart[] } | { kind: "name"; name: string; colors: Record<string, string> };

/** #v6 V の行を決まりにする。読めない行は捨てる */
export function parseRecolors(lines: string[]): Rule[] {
  const out: Rule[] = [];
  for (const line of lines) {
    const random = /^random\s+(\S+)\s+(.+)$/.exec(line);
    if (random) {
      const parts = random[2].split(/\s+/).flatMap((tok): RandomPart[] => {
        const [part, list] = tok.split("=");
        if (!PARTS.includes(part)) return [];
        const colors = list?.split(",").map((c) => c.replace(/^#/, "").toLowerCase()).filter((c) => /^[0-9a-f]{6}$/.test(c));
        return [{ part, ...(colors?.length ? { colors } : {}) }];
      });
      out.push({ kind: "random", gra: random[1].toLowerCase(), parts });
      continue;
    }
    const name = /^name\s+"([^"]+)"\s+(.+)$/.exec(line);
    if (name) {
      const colors: Record<string, string> = {};
      for (const kv of name[2].split(/\s+/)) {
        const m = /^(\w+)=#?([0-9a-fA-F]{6})$/.exec(kv);
        if (m && PARTS.includes(m[1])) colors[m[1]] = m[2].toLowerCase();
      }
      out.push({ kind: "name", name: name[1], colors });
    }
  }
  return out;
}

/** 種の文字列から作る乱数の列 (0〜1) */
function nameRandom(name: string): () => number {
  let h = 0xcbf29ce484222325n;
  for (const b of new TextEncoder().encode(name)) h = ((h ^ BigInt(b)) * 0x100000001b3n) & MASK64;
  return () => {
    h ^= (h << 13n) & MASK64;
    h ^= h >> 7n;
    h ^= (h << 17n) & MASK64;
    return Number(h >> 11n) / 2 ** 53;
  };
}

/** キャラの名前とグラから rc= の値を作る。色違いが無ければ "" */
export function recolorParam(rules: Rule[], name: string, gra: string): string {
  const spec: Record<string, string> = {};
  const random = rules.find((r) => r.kind === "random" && r.gra === gra.toLowerCase());
  if (random?.kind === "random" && name) {
    for (const { part, colors } of random.parts) {
      const r = nameRandom(`${name}\u0000${part}`)();
      if (colors) spec[part] = `c${colors[Math.floor(r * colors.length)]}`;
      else {
        const [h, c] = HUES[Math.floor(r * HUES.length)];
        spec[part] = `h${h}:${c}`;
      }
    }
  }
  for (const r of rules) if (r.kind === "name" && r.name === name) for (const [part, c] of Object.entries(r.colors)) spec[part] = `c${c}`;
  return Object.entries(spec)
    .map(([p, v]) => `${p}=${v}`)
    .join(",");
}

/** 地図の窓が使う今の世界の決まり (地図の状態 MapState.recolors が変わる度に入れ替える) */
let current: Rule[] = [];
export function setRecolors(lines: string[] | undefined) {
  current = parseRecolors(lines ?? []);
}
export const recolorFor = (name: string, gra: string) => recolorParam(current, name, gra);
