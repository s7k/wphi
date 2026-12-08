/**
 * 自動攻撃と対象を殴る 1 回分 (#183)。App() から切り出した (#221)。
 * セッションごとの状態 (stuck、lastNear、loot) はここで持ち、地図や送信は deps で App から受け取る。
 */
import { FOLLOW_MS } from "./follow.ts";
import { moveCommand, type MoveKey } from "./keys.ts";
import { hasItem, selfPos } from "./mapRender.ts";
import { predictedMap } from "./predict.ts";
import type { MapState, Skill } from "./protocol";
import type { Settings } from "./settings.ts";
import { bestReady, type SkillTimers } from "./skills.ts";
import { attackPlan } from "./target.ts";

/** 自動攻撃の見回りの間隔(ms) */
const AUTO_ATTACK_MS = 150;
/** 近づけないまま待つのを諦めるまで(ms) */
const STUCK_MS = 4000;
/** 落とし物を拾う手順の 1 段ごとに待つ時間(ms)。地図の返事が届くのを待つ */
const LOOT_WAIT_MS = 400;

/** 攻撃の待ちが明けた後、#end-at を待つのを諦めるまで(ms)。待ちの間に hit を重ねると、サーバは待ちを 0.2 秒ずつ延ばす */
const END_AT_GRACE_MS = 1500;

/**
 * 攻撃の待ちの間か。サーバは待ちの間に cast などで状態が変わると #end-at を送らない (phi_dm/mod.rs は ST_ATTACK のまま
 * 待ちが明けた時だけ送る)。#attack のままだと自動攻撃が hit を送らずに止まるので、#v6 W の待ちが明けて
 * END_AT_GRACE_MS 経ったら明けたとみなす。#v6 W の無いサーバでは #end-at だけで決める
 */
export function attackWaiting(s: MapState, now = performance.timeOrigin + performance.now()): boolean {
  if (!s.mode?.attack) return false;
  return !s.attackWait || now < s.attackWait.at + s.attackWait.ms + END_AT_GRACE_MS;
}

export type AutoDeps = {
  mapState(session: number): MapState | undefined;
  /** 表のタブのセッション */
  active(): number | null;
  /** 表のタブの位置の予想 (predict.ts の Predictor) */
  predictor(): { offset: { dx: number; dy: number }; waiting: boolean; unconfirmed: number };
  settings(): Settings;
  skills(session: number): { skills: Skill[]; timers?: SkillTimers };
  casting(session: number): boolean;
  setTarget(session: number, c: { id: number; name: string } | null): void;
  /** 自動攻撃を止めた事をタブとサーバの地図に伝える */
  autoOff(session: number): void;
  ok(session: number, message: string): void;
  ng(session: number, message: string): void;
  sendLine(session: number, line: string): void;
  sendLines(session: number, lines: string): void;
  sendMove(session: number, text: string): void;
};

type Loot = { dx: number; dy: number; at: number; phase: "look" | "walk" | "pick" };

export function createAutoAttack(deps: () => AutoDeps) {
  // lastInput は最後にキーかマウスを触った時刻、stuck は近づけずに待ち始めた時刻、
  // lastNear は最後に隣で殴った対象とその向き、loot は倒した対象のマスの落とし物を拾う手順
  let lastInput = performance.now();
  let lastAuto = 0;
  let lastAutoStep = 0;
  const stuck = new Map<number, number>();
  const lastNear = new Map<number, { id: number; dx: number; dy: number; at: number }>();
  const loot = new Map<number, Loot>();

  /**
   * 対象を殴る 1 回分。対象が隣なら向いて hit、離れていれば 1 歩近づく。対象が居なければ外す。
   * auto は自動攻撃の見回りから呼ぶ時で、攻撃の待ちの間は何もしない。対象が無ければ false (呼んだ側が普通の hit を送る)
   */
  const attackTarget = (session: number, auto = false): boolean => {
    const d = deps();
    const s = d.mapState(session);
    if (s?.target === undefined || !s.map) return false;
    const pr = d.predictor();
    // 表のタブは、返事を待たずに進んだとみなした分をずらした地図で決める。届いた最後の地図のままだと、
    // 送った 1 歩の分を数えずにもう 1 歩送り、行き過ぎて対象のマスに重なった
    const o = session === d.active() ? pr.offset : { dx: 0, dy: 0 };
    // 自動攻撃のこちらの攻撃の待ちの間は、こちらを向いている敵の横へよける (target.ts の dodge)
    const plan = attackPlan(o.dx || o.dy ? predictedMap(s.map, o.dx, o.dy) : s.map, s.target, { dodge: auto && !!attackWaiting(s) });
    const now = performance.now();
    if (plan.kind !== "wait") stuck.delete(session);
    if (plan.kind === "lost") {
      const was = s.autoAttack;
      // setTarget が s.target を消すので、比べる番号を先に取っておく (#212)
      const id = s.target;
      d.setTarget(session, null);
      // 直前まで隣で殴っていた対象が消えたら、倒したとみなし、そのマスに落ちた物を拾いに行く (自動攻撃の時だけ)
      const near = lastNear.get(session);
      if (was && near && near.id === id && now - near.at < 1500) {
        loot.set(session, { dx: near.dx, dy: near.dy, at: now, phase: "look" });
        d.ok(session, "対象を倒したので、自動攻撃を止めました。");
      } else d.ok(session, was ? "対象を見失ったので、自動攻撃を止めました。" : "対象を見失いました。");
    } else if (plan.kind === "hit") {
      if (plan.near) lastNear.set(session, { id: s.target, dx: plan.near.x, dy: plan.near.y, at: now });
      if (!(auto && attackWaiting(s))) {
        // 自動攻撃は、技の待ちが明けていれば一番強い技を予約してから殴る (設定でオン。ui/src/skills.ts)
        // 待ちの明けた技のうち一番強い物。強い技が待ちの間は次に強い技を使うので、全ての技が順に出る
        const t = d.skills(session);
        const sk = auto && d.settings().autoUseSkill ? bestReady(t.skills, t.timers, now) : null;
        if (sk) d.sendLine(session, `#ex-skill ${sk.no}`);
        d.sendLines(session, plan.turn ? `turn ${plan.turn}\nhit` : "hit");
      }
    } else if (plan.kind === "step") {
      // ついて行く機能と同じく、前の移動の返事を待ち、FOLLOW_MS に 1 歩まで
      const waiting = session === d.active() && (pr.waiting || pr.unconfirmed > 0);
      if (!waiting && now - lastAutoStep >= FOLLOW_MS) {
        lastAutoStep = now;
        d.sendMove(session, moveCommand(plan.key, "none", true));
      }
    } else if (!auto) d.sendLine(session, "hit");
    else if (!attackWaiting(s)) {
      // 道が無いなどで近づけないまま (待つだけのまま) STUCK_MS 経ったら、諦めて止める
      const since = stuck.get(session) ?? now;
      stuck.set(session, since);
      if (now - since > STUCK_MS) {
        stuck.delete(session);
        d.setTarget(session, null);
        d.ng(session, "対象に届かないので、自動攻撃を止めました。");
      }
    }
    return true;
  };

  const stopAuto = (session: number, message: string) => {
    const d = deps();
    const s = d.mapState(session);
    if (!s?.autoAttack) return;
    s.autoAttack = false;
    d.autoOff(session);
    d.ng(session, message);
  };

  /** 倒した対象のマスに落ちた物を拾う 1 回分。look で物があれば 1 歩乗り、着いたらカバンへ拾い、残りのお金を get で拾う */
  const lootTick = (session: number) => {
    const d = deps();
    const l = loot.get(session);
    const map = d.mapState(session)?.map;
    if (!l || !map) return;
    const now = performance.now();
    if (now - l.at < LOOT_WAIT_MS || (session === d.active() && d.predictor().waiting)) return;
    const me = selfPos(map.width, map.height, false);
    const itemAt = (x: number, y: number) => hasItem(map.cells[y * map.width + x]?.attr ?? 0);
    if (l.phase === "look") {
      const key = ({ "0,-1": "8", "1,0": "6", "0,1": "2", "-1,0": "4" } as Record<string, MoveKey>)[`${l.dx},${l.dy}`];
      if (!key || !itemAt(me.x + l.dx, me.y + l.dy)) return void loot.delete(session);
      d.sendMove(session, moveCommand(key, "none", true));
      loot.set(session, { ...l, at: now, phase: "walk" });
    } else if (l.phase === "walk") {
      d.sendLine(session, "#ex-inv pick");
      loot.set(session, { ...l, at: now, phase: "pick" });
    } else {
      // カバンへ拾えない物 (お金や、カバンの無い世界の物) が残っていれば get で拾う
      if (itemAt(me.x, me.y)) d.sendLine(session, "get");
      loot.delete(session);
    }
  };

  /** 自動攻撃の見回り 1 回分。表のタブで AUTO_ATTACK_MS ごとに呼ぶ */
  const tick = (session: number | null) => {
    if (session === null) return;
    const d = deps();
    if (d.casting(session)) return;
    const now = performance.now();
    if (now - lastAuto < AUTO_ATTACK_MS) return;
    lastAuto = now;
    if (loot.has(session)) return lootTick(session);
    const s = d.mapState(session);
    if (!s?.autoAttack) return;
    const st = d.settings();
    // 触らない時間と自分の HP の歯止め。自動攻撃は hit と go を送り続けるので、DM から見ると放置にならない
    if (st.autoStopIdleMin > 0 && now - lastInput > st.autoStopIdleMin * 60_000)
      return stopAuto(session, `${st.autoStopIdleMin} 分触らなかったので、自動攻撃を止めました。`);
    const hp = s.status;
    if (st.autoStopHp > 0 && hp?.hp !== undefined && hp.maxHp && (hp.hp * 100) / hp.maxHp < st.autoStopHp)
      return stopAuto(session, `HP が ${st.autoStopHp}% を切ったので、自動攻撃を止めました。`);
    attackTarget(session, true);
  };

  return {
    attackTarget,
    tick,
    /** キーかマウスを触った */
    touch: () => void (lastInput = performance.now()),
    /** セッションを閉じた時に、そのセッションの状態を消す */
    forget(session: number) {
      stuck.delete(session);
      lastNear.delete(session);
      loot.delete(session);
    },
  };
}
