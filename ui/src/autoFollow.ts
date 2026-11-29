/**
 * 仲間について行く処理 (ui/src/follow.ts の道の探し方を使う側)。App() から切り出した (#221)。
 * ついて行っている相手とゲートの覚えはここで持ち、地図や送信は deps で App から受け取る。
 */
import { FOLLOW_MS, followGoal, followStep, targetPos, type FollowMemory, type WalkPos } from "./follow.ts";
import { moveCommand, type MoveKey } from "./keys.ts";
import { selfPos } from "./mapRender.ts";
import { predictedMap } from "./predict.ts";
import type { MapState, PartyMember } from "./protocol";

/** 裏のタブで 1 歩送った後、移動の返事も地図も来ない時に次を送るまで(ms) */
const FOLLOW_PENDING_MS = 600;

export type FollowDeps = {
  mapState(session: number): MapState | undefined;
  /** 表のタブのセッション */
  active(): number | null;
  /** 表のタブの位置の予想 (predict.ts の Predictor) */
  predictor(): { offset: { dx: number; dy: number }; waiting: boolean; walk?: WalkPos };
  party(session: number): PartyMember[];
  /** タブの帯に「ついて行っています」が出ているか */
  banner(session: number): boolean;
  /** タブの帯を出す (name) か消す (null) */
  setBanner(session: number, name: string | null): void;
  casting(session: number): boolean;
  /** スムーズ移動で歩く表のタブか */
  walking(session: number): boolean;
  /** スムーズ移動の歩き方に追尾の向きを渡す */
  walkTo(keys: MoveKey[]): void;
  /** スムーズ移動で押しているキーを全部離す */
  walkStop(): void;
  ok(session: number, message: string): void;
  sendMove(session: number, text: string): void;
};

/** pending は裏のタブで 1 歩送った時刻。移動の返事か地図が届くまで次を送らない */
type Follow = { name: string; mem: FollowMemory; lastSend: number; pending?: number };

export function createFollower(deps: () => FollowDeps) {
  const follows = new Map<number, Follow>();

  const start = (session: number, name: string) => {
    follows.set(session, { name, mem: {}, lastSend: 0 });
    const d = deps();
    d.setBanner(session, name);
    d.ok(session, `${name} について行きます。移動のキーか Esc でやめます。`);
  };
  const stop = (session: number, message?: string) => {
    const d = deps();
    const was = follows.delete(session);
    // follows に無くても帯 (following) は消す。再接続の後に帯だけが残り、「やめる」で消えなかった (#160)
    if (!was && !d.banner(session)) return;
    if (session === d.active()) d.walkStop();
    d.setBanner(session, null);
    if (was) d.ok(session, message ?? "ついて行くのをやめました。");
  };
  /** ついて行ける時は仲間の一覧を返す。v6 の北固定の地図でない時と、相手がパーティにいない時はやめる */
  const partyOf = (session: number, name: string, raw: MapState["map"]) => {
    // 回る地図 (style turn) は北固定でない (keyInput.ts の isNorthFix)
    if (!raw?.v6 || raw.style === "turn") {
      if (raw) stop(session, "ついて行けるのは、v6 のサーバで北固定の地図の時だけです。");
      return null;
    }
    const party = deps().party(session);
    if (!party.some((m) => m.name === name)) {
      stop(session, `${name} はパーティにいません。ついて行くのをやめました。`);
      return null;
    }
    return party;
  };
  /** 裏のタブのついて行く 1 回分。ゲートで飛んだかの判断は省く (歩いた位置を確かめる予想が無い) */
  const background = (session: number, f: Follow) => {
    const d = deps();
    const raw = d.mapState(session)?.map;
    const party = partyOf(session, f.name, raw);
    if (!raw || !party) return;
    const now = performance.now();
    if (f.pending !== undefined && now - f.pending < FOLLOW_PENDING_MS) return;
    const me = selfPos(raw.width, raw.height, false);
    const g = followGoal(f.mem, targetPos(raw, f.name, party), undefined, me, now);
    if (g.lost) return stop(session, `${f.name} を見失いました。ついて行くのをやめました。`);
    if (!g.goal) return;
    const step = followStep(raw, g.goal, g.onto);
    if (!step || step === "arrived" || now - f.lastSend < FOLLOW_MS) return;
    f.lastSend = now;
    f.pending = now;
    d.sendMove(session, moveCommand(step, "none", true));
  };
  /**
   * ついて行く 1 回分。表のタブは位置の予想を使い、スムーズ移動の歩き方か go で送る。裏のタブは最後に届いた地図から決め、
   * 1 歩送ったら移動の返事か地図が届くまで待つ (位置の予想は表のタブの分しか無い)
   */
  const tickOne = (session: number) => {
    const d = deps();
    if (d.casting(session)) return;
    const f = follows.get(session);
    if (!f) return;
    if (session !== d.active()) return background(session, f);
    const raw = d.mapState(session)?.map;
    const pr = d.predictor();
    // walk (#v6 G で確かめた歩いた位置) はログインしてから一度歩くまで無い。無くても歩き始め、ゲートの判断だけ省く
    const party = partyOf(session, f.name, raw);
    if (!raw || !party) return;
    const map = predictedMap(raw, pr.offset.dx, pr.offset.dy);
    const me = selfPos(map.width, map.height, false);
    const now = performance.now();
    const g = followGoal(f.mem, targetPos(map, f.name, party), pr.walk, me, now);
    if (g.lost) return stop(session, `${f.name} を見失いました。ついて行くのをやめました。`);
    if (!g.goal) return;
    const step = followStep(map, g.goal, g.onto);
    if (!step || step === "arrived") return;
    if (d.walking(session)) {
      // スムーズ移動の歩き方に、追尾移動と同じく向きを渡す (120ms 届かなければ止まる)
      d.walkTo([step]);
      return;
    }
    // 1 歩ずつ地図が変わる時は、前の移動の返事を待ち、FOLLOW_MS に 1 歩まで
    if (pr.waiting || now - f.lastSend < FOLLOW_MS) return;
    f.lastSend = now;
    d.sendMove(session, moveCommand(step, "none", true));
  };

  return {
    start,
    stop,
    has: (session: number) => follows.has(session),
    /** 見回り (PREDICT_TICK_MS) ごとに、ついて行っている全部のタブについて 1 回分進める */
    tick: () => {
      for (const session of [...follows.keys()]) tickOne(session);
    },
    /** 地図が届いた。裏のタブは次の 1 歩を送れる */
    onMap: (session: number) => {
      const f = follows.get(session);
      if (f) f.pending = undefined;
    },
    /** 移動の返事が届いた。進めなかった (0 0) 時は地図が来ないので、ここで次を送れるようにする。
     *  進んだ時は、その後の地図が届くまで待つ (古い地図で次の 1 歩を決めない) */
    onMoved: (session: number, dx: number, dy: number) => {
      const f = follows.get(session);
      if (f && dx === 0 && dy === 0) f.pending = undefined;
    },
    /** ゲートで行き先を選ぶ一覧が出た。仲間がどれを選んだかは分からないので、ついて行くのをやめる */
    onGateList: (session: number) => {
      const f = follows.get(session);
      if (f) stop(session, `${f.name} はゲートで移動しました。行き先を選んでください。`);
    },
    forget: (session: number) => void follows.delete(session),
  };
}
