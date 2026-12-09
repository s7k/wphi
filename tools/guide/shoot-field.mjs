// 場の呪文 (#v6 F) と 4x4 の大きな敵 ('Q') の見本を撮る。ガイドの画像には使わない (確かめ用)。
// 使い方は shoot.mjs と同じく guide_server と vite を立ててから: node tools/guide/shoot-field.mjs 出力先
import { chromium } from "playwright-core";
import { mkdirSync } from "node:fs";

const out = process.argv[2] ?? "field-images";
mkdirSync(out, { recursive: true });
const chrome =
  process.env.CHROME ??
  `${process.env.HOME}/.cache/puppeteer/chrome-headless-shell/linux-131.0.6778.204/chrome-headless-shell-linux64/chrome-headless-shell`;
const browser = await chromium.launch({ executablePath: chrome });
const base = process.env.GUIDE_URL ?? "http://localhost:5179";
const page = await browser.newPage({ viewport: { width: 1000, height: 640 }, userAgent: "Mozilla/5.0 (Windows NT 10.0) WPHI-guide" });
page.on("pageerror", (e) => console.error("pageerror", e.stack));
await page.route("http://phi-asset.localhost/**", (r) =>
  r.continue({ url: r.request().url().replace("http://phi-asset.localhost/", "http://127.0.0.1:5180/asset/") }),
);
await page.goto(`${base}/`);
const button = (name) => page.getByRole("button", { name, exact: true });
await button("接続").first().click();
await page.waitForFunction(() => window.guideReady === true, null, { timeout: 30000 });
await page.waitForTimeout(800);
if (await page.locator(".side-close").count()) await page.locator(".side-close").first().click();
await page.waitForTimeout(300);
const map = page.locator(".map-area");
// 炎の柱の予兆と、効いている冷気
await page.evaluate(() => window.guideEffect("fx-field"));
await page.waitForTimeout(300);
await map.screenshot({ path: `${out}/field-pillars.png` });
await page.evaluate(() => window.guideEffect("fx-field-end"));
// 4x4 の混沌の竜のブレス
await page.evaluate(() => window.guideEffect("quad"));
await page.waitForTimeout(600);
await map.screenshot({ path: `${out}/field-breath.png` });
// 地図の色の調子 (#fx tone)
await page.evaluate(() => window.guideEffect("fx-tone-30"));
await page.waitForTimeout(400);
const clip = await map.boundingBox();
await page.screenshot({ path: `${out}/tone-30.png`, clip });
await page.evaluate(() => window.guideEffect("fx-tone-90"));
await page.waitForTimeout(400);
await page.screenshot({ path: `${out}/tone-90.png`, clip });
await page.evaluate(() => window.guideEffect("fx-tone-end"));
// 選択肢の枠の上に、直前のログ (問いの文) を出す
await page.evaluate(() => window.guideEffect("ask"));
await page.waitForTimeout(500);
await page.screenshot({ path: `${out}/ask.png` });
await browser.close();
