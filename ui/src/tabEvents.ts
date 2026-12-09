/**
 * 受信した出来事のうち、タブの状態を書き換えるだけの物 (#221 で App() の受信の処理から切り出した)。
 * ログへの行や送信など、他への働きかけは App の受信の処理に残す。
 */
import type { Tab } from "./App";
import type { UiEvent } from "./protocol";

/** #ex-inv no の理由(phi_dm の phi_items.rs の ex_inv) */
const BAG_REFUSED: Record<string, string> = {
  off: "この世界ではカバンを使えません",
  empty: "その枠には何もありません",
  equipped: "装備中の物は入れられません",
  nobreak: "この物はカバンに入れられません",
  epic: "Epic の物は床に出せず、消す事も出来ません",
  full: "カバンが一杯です",
  hand: "手持ちが一杯か、その物がありません",
  bad: "出し入れの指定が違います",
  error: "カバンに入れられませんでした",
  none: "ここで受け取ってもらえる物がありません",
  gp: "お金はカバンに入れられません。拾ってください",
  nobag: "この物はカバンに入れられません",
  store: "預かり所のマスでは置けません",
};

/** #ex-house no の理由 (phidm-v6 の phi_house.rs の set) */
const HOUSE_REFUSED: Record<string, string> = {
  owner: "自分の住まいの中でだけ手入れ出来ます",
  fixed: "外周の壁と入口・出口は変えられません",
  someone: "誰か居るマスには置けません",
  item: "物のあるマスには置けません",
  block: "その置き方だと、行けない所が出来てしまいます",
  bad: "手入れの指定が違います",
};

/** ev を受けた後のタブ。タブを書き換えない出来事なら t をそのまま返す。now は performance.now() */
export function tabEvent(t: Tab, ev: UiEvent, now: number): Tab {
  switch (ev.type) {
    case "items":
      return { ...t, items: ev.items };
    case "skills":
      // 武器の技 (#v6 Z)。left は持ち替える前から続く、その技の待ちの残り
      return {
        ...t,
        skills: ev.skills,
        skillTimers: {
          until: Object.fromEntries(ev.skills.map((k) => [k.no, now + k.left * 100])),
          ms: Object.fromEntries(ev.skills.map((k) => [k.no, Math.max(k.left, k.cd) * 100])),
          gcdUntil: t.skillTimers?.gcdUntil ?? 0,
          gcdMs: t.skillTimers?.gcdMs ?? 0,
        },
      };
    case "skillWait": {
      // 技が出て、その技の待ちと共通の待ちに入った。使った技は長い扇形、他の技は共通の待ちの短い扇形で戻る
      const p = t.skillTimers ?? { until: {}, ms: {}, gcdUntil: 0, gcdMs: 0 };
      return {
        ...t,
        skillTimers: {
          until: { ...p.until, [ev.no]: now + ev.cd * 100 },
          ms: { ...p.ms, [ev.no]: ev.cd * 100 },
          gcdUntil: now + ev.gcd * 100,
          gcdMs: ev.gcd * 100,
        },
      };
    }
    case "party":
      // パーティを抜けたら、パーティのタブから全体へ戻す
      return { ...t, party: ev.members, partyMode: ev.members.length ? t.partyMode : false };
    case "floor":
      return { ...t, floor: ev.items };
    case "shop":
      return { ...t, shop: ev.items.length ? ev.items : undefined };
    case "quests": {
      const old = new Map((t.quests ?? []).map((q) => [q.no, q.text + "\t" + q.title]));
      const moved = ev.quests.find((q) => q.kind === "sub" && old.get(q.no) !== q.text + "\t" + q.title);
      return { ...t, quests: ev.quests, questRecent: moved?.no ?? t.questRecent };
    }
    case "trade":
      return { ...t, trade: { name: ev.name, me: ev.me, you: ev.you } };
    case "tradeEnd":
      return { ...t, trade: undefined };
    case "talkWords":
      return { ...t, talk: ev.words.length ? ev.words : undefined };
    case "bag":
      // 断られた理由 (bagMessage) は残す。まとめて送った途中の 1 行が断られても、後の一覧で消えない様に。
      // 消すのは次の操作を送る時 (sendBag)
      return { ...t, bag: ev.items };
    case "acts":
      return { ...t, acts: ev.acts.length ? ev.acts : undefined };
    case "bagRefused":
      return { ...t, bagMessage: BAG_REFUSED[ev.reason] ?? `出し入れ出来ません(${ev.reason})` };
    case "housePanel":
      // 住まいを出たら手入れのタブを閉じる
      return {
        ...t,
        house: ev.chips.length ? ev.chips : undefined,
        houseMessage: "",
        ...(!ev.chips.length && t.side === "house" && { side: null }),
      };
    case "houseResult":
      return { ...t, houseMessage: ev.ok ? "置きました" : (HOUSE_REFUSED[ev.reason] ?? `置けません(${ev.reason})`) };
    case "edit":
      // #m-edit で看板エディタを開き、#. で閉じる。#s-edit は Philly も何もしない(入力欄で答える)
      if (ev.mode === "multi") return { ...t, board: true };
      if (ev.mode === "end") return { ...t, board: false };
      return t;
    default:
      return t;
  }
}
