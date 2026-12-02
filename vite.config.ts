import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const page = (name: string) => new URL(`./ui/${name}.html`, import.meta.url).pathname;

// 持ち物の絵を、配布版の絵 (Clockwork Raven の素材。公開リポジトリに置けないので非公開の s7k/wphi-assets に置く) に差し替える。
// s7k/wphi-assets を wphi-assets/ (.gitignore 済み) に clone してあれば使う。無ければ ui/src の CC0 の絵のまま。
// 配布版の build (build.yml) は WPHI_ASSETS_REQUIRED を立て、使えない時はビルドを止める
const ASSET_FILES = ["itemIcons.png", "itemIconsMetal.png"];
const assetsDir = fileURLToPath(new URL("./wphi-assets", import.meta.url));
const pngWidth = (path: string) => readFileSync(path).readUInt32BE(16);
const privateAssets = (() => {
  if (!ASSET_FILES.every((f) => existsSync(`${assetsDir}/${f}`))) return false;
  // 並びが違うと絵の番号がずれる。幅 (枚数) が違えば使わない
  const bad = ASSET_FILES.filter((f) => pngWidth(`${assetsDir}/${f}`) !== pngWidth(fileURLToPath(new URL(`./ui/src/${f}`, import.meta.url))));
  if (bad.length) console.warn(`${assetsDir} の ${bad.join("、")} は ui/src と枚数が違うので使わない。作り直す`);
  return bad.length === 0;
})();
const privateArt = existsSync(`${assetsDir}/privateArt.ts`);
if (process.env.WPHI_ASSETS_REQUIRED && !(privateAssets && privateArt)) throw new Error(`配布版の絵 (${assetsDir}) が無いか、枚数が違う`);

// Tauri の devUrl(tauri.conf.json)と同じポートに固定する
export default defineConfig({
  root: "ui",
  plugins: [react()],
  resolve: {
    alias: [
      ...(privateAssets ? [{ find: /^\.\/(itemIcons(?:Metal)?\.png)$/, replacement: `${assetsDir}/$1` }] : []),
      // 魔法と技の絵 (ui/src/privateArt.ts の配布版)
      ...(privateArt ? [{ find: /^\.\/privateArt\.ts$/, replacement: `${assetsDir}/privateArt.ts` }] : []),
    ],
  },
  clearScreen: false,
  server: { port: 5173, strictPort: true },
  build: {
    outDir: "../dist",
    emptyOutDir: true,
    // 窓ごとに1ページ
    rollupOptions: { input: { main: page("index"), map: page("map"), eagleeye: page("eagleeye") } },
  },
});
