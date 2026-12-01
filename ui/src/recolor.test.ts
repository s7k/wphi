import assert from "node:assert/strict";
import { test } from "node:test";
import { parseRecolors, recolorParam } from "./recolor.ts";

const rules = parseRecolors([
  "random t_fighterx hair armor weapon",
  'name "Aurex the dragon" armor=#202020 nose=#ffffff',
  "paint t_fighterx",
]);

test("random のグラは名前ごとに決まった色違いになり、他のグラは変えない", () => {
  const a = recolorParam(rules, "Gareth the warrior", "T_FighterX");
  assert.match(a, /^hair=c[0-9a-f]{6},armor=f[\d.]+:[\d.]+:-?[\d.]+,weapon=f/);
  assert.equal(recolorParam(rules, "Gareth the warrior", "t_fighterx"), a, "同じ名前は同じ");
  assert.notEqual(recolorParam(rules, "Brann the warrior", "t_fighterx"), a);
  assert.equal(recolorParam(rules, "Gareth the warrior", "t_sister"), "");
});

test("tools/partsMask.py の name_filters と同じ乱数 (Gareth は赤茶の候補 a02a1a)", () => {
  assert.match(recolorParam(rules, "Gareth the warrior", "t_fighterx"), /^hair=ca02a1a,/);
});

test("名前の指定は random より先に使い、知らない部位は捨てる", () => {
  assert.equal(recolorParam(rules, "Aurex the dragon", "t_dragonw"), "armor=c202020");
  assert.match(recolorParam(rules, "Aurex the dragon", "t_fighterx"), /armor=c202020/);
});
