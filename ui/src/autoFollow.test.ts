import assert from "node:assert/strict";
import { test } from "node:test";
import { createFollower, type FollowDeps } from "./autoFollow.ts";
import type { MapEvent, MapState, PartyMember } from "./protocol";

// 7x7 の北固定の v6 の地図。自分は真ん中 (3, 3)、Kotone は東の (6, 3)
const map = {
  type: "map", width: 7, height: 7, v6: true, dir: 0, style: "solid",
  cells: Array.from({ length: 49 }, () => ({ chip: ".".charCodeAt(0), attr: 0 })),
  chars: [{ x: 6, y: 3, name: "Kotone" }],
} as unknown as MapEvent;

test("裏のタブは 1 歩送ると、移動の返事か地図が届くまで次を送らない", () => {
  let now = 1000;
  Object.defineProperty(performance, "now", { value: () => now, configurable: true });
  let party: PartyMember[] = [{ name: "Kotone" } as PartyMember];
  const sent: string[] = [];
  const said: string[] = [];
  let banner: string | null = null;
  const deps: FollowDeps = {
    mapState: () => ({ map }) as MapState,
    active: () => null,
    predictor: () => ({ offset: { dx: 0, dy: 0 }, waiting: false }),
    party: () => party,
    banner: () => banner !== null,
    setBanner: (_, name) => void (banner = name),
    casting: () => false,
    walking: () => false,
    walkTo: () => {},
    walkStop: () => {},
    ok: (_, m) => void said.push(m),
    sendMove: (_, l) => void sent.push(l),
  };
  const f = createFollower(() => deps);
  f.start(1, "Kotone");
  assert.equal(banner, "Kotone");
  f.tick();
  assert.equal(sent.length, 1);
  now += 200;
  f.tick();
  assert.equal(sent.length, 1, "返事を待つ");
  // 進めなかった返事 (0 0) なら地図は来ないので、次を送る
  f.onMoved(1, 0, 0);
  f.tick();
  assert.equal(sent.length, 2);
  // 進んだ返事の後は地図を待つ
  now += 200;
  f.onMoved(1, 1, 0);
  f.tick();
  assert.equal(sent.length, 2);
  now += 200;
  f.onMap(1);
  f.tick();
  assert.equal(sent.length, 3);
  // パーティから抜けたら、やめて帯を消す
  party = [];
  now += 200;
  f.tick();
  assert.equal(f.has(1), false);
  assert.equal(banner, null);
  assert.equal(said.at(-1), "Kotone はパーティにいません。ついて行くのをやめました。");
});
