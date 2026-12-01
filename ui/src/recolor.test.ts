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
  assert.match(a, /^hair=h\d+:[\d.]+,armor=h\d+:[\d.]+,weapon=h\d+:[\d.]+$/);
  assert.equal(recolorParam(rules, "Gareth the warrior", "t_fighterx"), a, "同じ名前は同じ");
  assert.notEqual(recolorParam(rules, "Brann the warrior", "t_fighterx"), a);
  assert.equal(recolorParam(rules, "Gareth the warrior", "t_sister"), "");
});

test("部位ごとに種を分けるので、部位を足しても他の部位の色は変わらない", () => {
  const two = parseRecolors(["random t_fighterx hair armor"]);
  const three = parseRecolors(["random t_fighterx weapon hair armor"]);
  const pick = (rules: ReturnType<typeof parseRecolors>, part: string) =>
    recolorParam(rules, "Gareth the warrior", "t_fighterx").split(",").find((kv) => kv.startsWith(part + "="));
  assert.equal(pick(two, "hair"), pick(three, "hair"));
  assert.equal(pick(two, "armor"), pick(three, "armor"));
});

test("名前の指定は random より先に使い、知らない部位は捨てる", () => {
  assert.equal(recolorParam(rules, "Aurex the dragon", "t_dragonw"), "armor=c202020");
  assert.match(recolorParam(rules, "Aurex the dragon", "t_fighterx"), /armor=c202020/);
});

test("部位に候補の色を書くと、その中から選ぶ", () => {
  const sea = parseRecolors(["random tak_mermaid hair=#3a8fb0,#2A6A90 armor=#zzz"]);
  for (const n of ["Aria the siren", "Lorelei the siren", "Melody the siren", "Echo the siren"]) {
    const rc = recolorParam(sea, n, "tak_mermaid");
    assert.match(rc, /^hair=c(3a8fb0|2a6a90),armor=h/, rc);
  }
});
