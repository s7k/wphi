import assert from "node:assert/strict";
import { test } from "node:test";
import { attackWaiting, createAutoAttack, type AutoDeps } from "./autoAttack.ts";
import { DEFAULT_SETTINGS } from "./settings.ts";
import type { MapChar, MapEvent, MapState } from "./protocol";

const ch = (id: number, x: number, y: number): MapChar => ({
  id, x, y, dir: "F", name: "Slime", gra: "", status: 0, gigant: "#", layer: 0, default: 1,
});
// 7x7 の北固定の v6 の地図。自分は真ん中 (3, 3)。item のマスに落とし物
const map = (chars: MapChar[], item?: [number, number]): MapEvent => ({
  type: "map", width: 7, height: 7, v6: true, dir: 0, chars,
  cells: Array.from({ length: 49 }, (_, i) => ({ chip: " ".charCodeAt(0), attr: item && i === item[1] * 7 + item[0] ? 0x10 : 0 })) as MapEvent["cells"],
});

test("自動攻撃で隣の対象が消えたら、倒したとみなしてそのマスの落とし物を拾いに行く (#212)", () => {
  let now = 1000;
  Object.defineProperty(performance, "now", { value: () => now, configurable: true });
  const s = { session: 1, target: 2, autoAttack: true, map: map([ch(2, 4, 3)]) } as unknown as MapState;
  const sent: string[] = [];
  const said: string[] = [];
  const deps: AutoDeps = {
    mapState: () => s,
    active: () => null,
    predictor: () => ({ offset: { dx: 0, dy: 0 }, waiting: false, unconfirmed: 0 }),
    settings: () => ({ ...DEFAULT_SETTINGS, autoUseSkill: false, autoStopIdleMin: 0, autoStopHp: 0 }),
    skills: () => ({ skills: [] }),
    casting: () => false,
    setTarget: (_, c) => {
      s.target = c?.id;
      if (!c) s.autoAttack = false;
    },
    autoOff: () => {},
    ok: (_, m) => void said.push(m),
    ng: (_, m) => void said.push(m),
    sendLine: (_, l) => void sent.push(l),
    sendLines: (_, l) => void sent.push(l),
    sendMove: (_, l) => void sent.push(l),
  };
  const auto = createAutoAttack(() => deps);
  auto.tick(1);
  assert.deepEqual(sent, ["turn e\nhit"]);
  // 東隣の Slime が消え、そのマスに物が落ちた
  s.map = map([], [4, 3]);
  now += 200;
  auto.tick(1);
  assert.equal(s.target, undefined);
  assert.deepEqual(said, ["対象を倒したので、自動攻撃を止めました。"]);
  // 落とし物のマスへ 1 歩、着いたらカバンへ拾う
  now += 500;
  auto.tick(1);
  assert.equal(sent.length, 2);
  now += 500;
  auto.tick(1);
  assert.equal(sent.at(-1), "#ex-inv pick");
});

test("#attack の後に #end-at が来なくても、#v6 W の待ちが明けて少し経てば攻撃の待ちを抜ける (ヒールで止まった)", () => {
  const s = { mode: { attack: true, magic: false, list: false, more: false }, attackWait: { at: 10_000, ms: 1000 } } as unknown as MapState;
  assert.equal(attackWaiting(s, 10_500), true);
  assert.equal(attackWaiting(s, 13_000), false);
  // #v6 W の無いサーバは #end-at を待つ
  assert.equal(attackWaiting({ ...s, attackWait: undefined }, 99_999), true);
  assert.equal(attackWaiting({ ...s, mode: { ...s.mode!, attack: false } }, 10_500), false);
});
