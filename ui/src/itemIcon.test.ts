// node --test ui/src/itemIcon.test.ts で実行する
import assert from "node:assert/strict";
import { test } from "node:test";
import { BAG_ICON, IT, iconOf, isEpic, tintOf } from "./itemIcon.ts";
import type { ItemInfo } from "./protocol";

const item = (name: string, it: number, effect = 0, wt = 0, se = 0) => ({ name, it, wt, op: [0, 0, effect, se] }) as unknown as ItemInfo;

test("契約書と解毒薬は効果の番号で決まる", () => {
  assert.equal(iconOf(item("Priest contract", IT.charge, 99)), 22);
  assert.equal(iconOf(item("Antidote", IT.charge, 27)), 23);
  assert.equal(iconOf(item("Healing potion", IT.charge, 9)), 15);
});

test("名前のキーワードは用途ごとに当てる", () => {
  assert.equal(iconOf(item("Honey bread", IT.food)), 28);
  assert.equal(iconOf(item("Wedding cake", IT.food)), 43);
  assert.equal(iconOf(item("Elven cloak", IT.armor)), 37);
  assert.equal(iconOf(item("Chain mail", IT.armor)), 11);
  assert.equal(iconOf(item("Crown of the tides", IT.accessory)), 25);
  assert.equal(iconOf(item("Scarab amulet", IT.accessory)), 38);
  assert.equal(iconOf(item("Traveler's ring", IT.accessory)), 16);
  // 換金の品は名前に crown があっても貨幣のまま
  assert.equal(iconOf(item("Hero's crown", IT.currency)), 19);
  assert.equal(iconOf(item("Johan's letter", 0)), 31);
  assert.equal(iconOf(item("Goblin ear", 0)), 27);
  assert.equal(iconOf(item("Slime jelly", 0)), 39);
  assert.equal(iconOf(item("Iron ore", 0)), 13);
  assert.equal(iconOf(item("Arrow bundle", 0)), 44);
  assert.equal(iconOf(item("Sylva longbow", IT.charge)), 45);
  assert.equal(iconOf(item("Dorn's hammer", 0)), 6);
  assert.equal(iconOf(item("Guild ring", 0)), 16);
  assert.equal(iconOf(item("Valley roll", 0)), 42);
  assert.equal(iconOf(item("Stolen tithe", 0)), 19);
});

test("語の途中には当てず、外れたら用途の絵", () => {
  assert.equal(iconOf(item("Spear of pearl", 0)), BAG_ICON);
  assert.equal(iconOf(item("Truth mirror", 0)), BAG_ICON);
  assert.equal(iconOf(item("Sword", IT.weapon, 0, 1)), 1);
});

test("材質の色は武器と鎧の絵にだけ乗せる", () => {
  const mt = (name: string, it: number, m: number) => ({ ...item(name, it), mt: m }) as ItemInfo;
  assert.equal(tintOf(mt("Mithril sword", IT.weapon, 5)), "#5fd0e0");
  assert.equal(tintOf(mt("Long sword", IT.weapon, 3)), undefined);
  assert.equal(tintOf(mt("Leather armor", IT.armor, 0)), "#8a5a32");
  // 外套の絵は布なので乗せない
  assert.equal(tintOf(mt("Elven cloak", IT.armor, 0)), undefined);
  assert.equal(tintOf(mt("Silver ring", IT.accessory, 4)), undefined);
  assert.equal(tintOf(mt("Alnes sword", IT.weapon, 14)), undefined);
  assert.ok(isEpic(mt("Alnes sword", IT.weapon, 14)));
});

test("Hit is Use と Hit with Use のチャージの品は、手に持って振る武器なので武器の型の絵", () => {
  // Alnes の Starpiercer (剣の型 1、特殊効果 30 Hit is Use)。薬の絵 (15) にしない
  assert.equal(iconOf(item("Starpiercer", IT.charge, 2, 1, 30)), 1);
  assert.equal(iconOf(item("Thunder axe", IT.charge, 1, 5, 31)), 5);
  // 弓は名前で弓の絵のまま
  assert.equal(iconOf(item("Sylva longbow", IT.charge, 1, 1, 30)), 45);
  // 特殊効果の無いチャージの品は今まで通り
  assert.equal(iconOf(item("Healing potion", IT.charge, 9, 0, 0)), 15);
});
