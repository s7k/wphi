import { test } from "node:test";
import assert from "node:assert/strict";
import { flattenMenus, matchItems } from "./palette.ts";

const menus = [
  { name: "ファイル(&F)", items: [{ id: "connect", text: "接続(&C)" }, { id: "-", text: "" }, { id: "settings", text: "設定..." }] },
  { name: "超魔法", items: [{ id: "", text: "見出し" }, { id: "mm:0:0", text: "Summon" }] },
];

test("区切り線と見出しを除いて1列にし、アクセスキーを外す", () => {
  assert.deepEqual(flattenMenus(menus), [
    { id: "connect", menu: "ファイル", text: "接続" },
    { id: "settings", menu: "ファイル", text: "設定..." },
    { id: "mm:0:0", menu: "超魔法", text: "Summon" },
  ]);
});

test("空白で区切った言葉を全部含む項目を、メニューの名前も含めて探す", () => {
  const items = flattenMenus(menus);
  assert.deepEqual(matchItems(items, "").length, 3);
  assert.deepEqual(matchItems(items, "summon").map((i) => i.id), ["mm:0:0"]);
  assert.deepEqual(matchItems(items, "ファイル 設定").map((i) => i.id), ["settings"]);
  assert.deepEqual(matchItems(items, "ファイル summon"), []);
});
