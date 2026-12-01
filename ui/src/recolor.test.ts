import assert from "node:assert/strict";
import { test } from "node:test";
import { recolorFor, recolorParam, setRecolors } from "./recolor.ts";

test("名前から全部の部位の乱数を作り、同じ名前は同じ、違う名前は違う", () => {
  const a = recolorParam("Gareth the warrior");
  assert.match(a, /^hair=r0\.\d{6},armor=r0\.\d{6},cloth=r0\.\d{6},weapon=r0\.\d{6},wing=r0\.\d{6},eye=r0\.\d{6}$/);
  assert.equal(recolorParam("Gareth the warrior"), a);
  assert.notEqual(recolorParam("Brann the warrior"), a);
  assert.equal(recolorParam(""), "");
});

test("部位ごとに種を分けるので、部位の乱数は他の部位と無関係", () => {
  const parts = Object.fromEntries(recolorParam("Gareth the warrior").split(",").map((kv) => kv.split("=")));
  assert.notEqual(parts.hair, parts.armor);
});

test("世界が #v6 V on を送った時だけ色違いにする", () => {
  setRecolors(undefined);
  assert.equal(recolorFor("Gareth the warrior", "t_fighterx"), "");
  setRecolors(["on"]);
  assert.equal(recolorFor("Gareth the warrior", "t_fighterx"), recolorParam("Gareth the warrior"));
  setRecolors([]);
});
