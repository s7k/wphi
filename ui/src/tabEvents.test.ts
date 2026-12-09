import assert from "node:assert/strict";
import { test } from "node:test";
import type { Tab } from "./App";
import type { Quest, Skill, UiEvent } from "./protocol";
import { tabEvent } from "./tabEvents.ts";

const tab = (more: Partial<Tab> = {}): Tab => ({ session: 1, label: "a", lines: [], partyLines: [], ...more }) as Tab;

test("技の一覧は残りの待ちから、技が出たらその技と共通の待ちを数え直す", () => {
  const skills = [{ no: 1, left: 0, cd: 20 }, { no: 2, left: 5, cd: 10 }] as Skill[];
  const t = tabEvent(tab(), { type: "skills", skills } as UiEvent, 1000);
  assert.deepEqual(t.skillTimers, { until: { 1: 1000, 2: 1500 }, ms: { 1: 2000, 2: 1000 }, gcdUntil: 0, gcdMs: 0 });
  const w = tabEvent(t, { type: "skillWait", no: 1, cd: 20, gcd: 2 } as UiEvent, 3000);
  assert.deepEqual(w.skillTimers, { until: { 1: 5000, 2: 1500 }, ms: { 1: 2000, 2: 1000 }, gcdUntil: 3200, gcdMs: 200 });
});

test("寄り道の段階か目的の文が替わったら、それを最近の寄り道にする", () => {
  const q = (no: number, text: string) => ({ no, kind: "sub", text, title: "t" }) as Quest;
  const t = tabEvent(tab(), { type: "quests", quests: [q(1, "a"), q(2, "b")] } as UiEvent, 0);
  assert.equal(t.questRecent, 1);
  const u = tabEvent(t, { type: "quests", quests: [q(1, "a"), q(2, "c")] } as UiEvent, 0);
  assert.equal(u.questRecent, 2);
  assert.equal(tabEvent(u, { type: "quests", quests: [q(1, "a"), q(2, "c")] } as UiEvent, 0).questRecent, 2, "替わらなければそのまま");
});

test("パーティを抜けたらパーティのタブから戻し、話せる相手が居なければ会話の窓を閉じる", () => {
  assert.equal(tabEvent(tab({ partyMode: true }), { type: "party", members: [] } as unknown as UiEvent, 0).partyMode, false);
  assert.equal(tabEvent(tab({ talk: [] }), { type: "talkWords", words: [] } as unknown as UiEvent, 0).talk, undefined);
  assert.equal(tabEvent(tab(), { type: "bagRefused", reason: "full" } as UiEvent, 0).bagMessage, "カバンが一杯です");
  const t = tab();
  assert.equal(tabEvent(t, { type: "log" } as UiEvent, 0), t, "タブを書き換えない出来事");
});

test("世界がカバンの画面に出すボタン (#ex-act) を覚え、空なら消す", () => {
  const acts = [{ name: "exchange", label: "両替" }];
  assert.deepEqual(tabEvent(tab(), { type: "acts", acts } as UiEvent, 0).acts, acts);
  assert.equal(tabEvent(tab({ acts }), { type: "acts", acts: [] } as UiEvent, 0).acts, undefined);
});

test("住まいの手入れは自分の住まいに居る間だけで、出たら手入れのタブを閉じる", () => {
  const t = tabEvent(tab(), { type: "housePanel", chips: ["床", "壁"] } as UiEvent, 0);
  assert.deepEqual(t.house, ["床", "壁"]);
  assert.equal(tabEvent({ ...t, side: "house" }, { type: "houseResult", ok: false, reason: "block" } as UiEvent, 0).houseMessage, "その置き方だと、行けない所が出来てしまいます");
  const out = tabEvent({ ...t, side: "house" }, { type: "housePanel", chips: [] } as UiEvent, 0);
  assert.equal(out.house, undefined);
  assert.equal(out.side, null);
});
