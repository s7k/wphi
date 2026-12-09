// カバン。手持ちの 8 個(#v6 I)とインベントリ(#ex-inv)をアイコンで並べ、出し入れする。
// 行の書式は phi_dm の docs/dev/protocol-v6.md の「呪文・持ち物・カバン」。v6 で、世界が有効にしている時だけ届く
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { lightenColors } from "./logLines.ts";
import { Search } from "lucide-react";
import { PALETTE } from "./pixelIcons.ts";
import type { Act, FloorItem, ItemInfo } from "./protocol";
import { stripTags } from "./mapPop";
import { SORTS, sortItems } from "./bagSort.ts";
import { ICON_COUNT, IT, iconOf, isEpic, tintOf } from "./itemIcon.ts";

/**
 * 持ち物とボタンの絵(itemIcons.png)。16x16 を横に並べた 1 枚で、武器の種類(WT_*)の 11 枚、用途(IT_*)の 10 枚、ステータスの札、名前や効果で選ぶ絵の順。
 * 絵は Shade(Kurt Gabriel Sotelo)の CC0 の素材から選び、拳・鞭・円刃・ステータスの札と 22 枚目以降の多くは同じ描き方で描いた。パンや魚など一部は Henry Software の CC0 の Pixel Food (https://henrysoftware.itch.io/pixel-food)。どれがどこから来たかは itemIcon.ts の ICON。双剣は刀を左右反転して重ねた。
 * https://merchant-shade.itch.io/free-16x16-weapon-rpg-icons https://merchant-shade.itch.io/16x16-mixed-rpg-icons
 * どの持ち物にどの絵を使うかは itemIcon.ts
 */
// import で読むのは、配布版の絵 (非公開の s7k/wphi-assets) へ vite.config.ts の alias で差し替える為
import ICONS_URL from "./itemIcons.png";
import METAL_URL from "./itemIconsMetal.png";
export { BAG_ICON, STATUS_ICON } from "./itemIcon.ts";

/** 持ち物の絵。ぼやけないよう pixelated で拡大する。tint は金属の部分の色相と彩度だけを替える (材質の色) */
export function ItemIcon(props: { index: number; size: number; tint?: string; epic?: boolean }) {
  const size = `${props.size * ICON_COUNT}px ${props.size}px`;
  const pos = `${-props.index * props.size}px 0`;
  return (
    <span
      className={props.epic ? "item-icon epic" : "item-icon"}
      style={{ width: props.size, height: props.size, backgroundImage: `url(${ICONS_URL})`, backgroundSize: size, backgroundPosition: pos }}
    >
      {props.tint && (
        <span
          className="item-icon-tint"
          style={{
            background: props.tint,
            maskImage: `url(${METAL_URL})`,
            maskSize: size,
            maskPosition: pos,
            WebkitMaskImage: `url(${METAL_URL})`,
            WebkitMaskSize: size,
            WebkitMaskPosition: pos,
          }}
        />
      )}
    </span>
  );
}

/** 16x16 のドット絵を、横に続く同じ色のドットを 1 つの四角にまとめた SVG で描く。ぼやけないよう crispEdges にする */
export function Pixels(props: { rows: string[]; size: number }) {
  const rects: React.ReactElement[] = [];
  // 床のアイテムの絵と同じく、足元に薄い影を落とす。一番下の行の幅に合わせ、その 1 ドット下に描く
  const bottom = props.rows.length - 1 - [...props.rows].reverse().findIndex((r) => /[^.]/.test(r));
  if (bottom >= 0 && bottom < props.rows.length && bottom < 15) {
    const r = props.rows[bottom];
    const [x0, x1] = [r.search(/[^.]/), r.length - 1 - [...r].reverse().findIndex((c) => c !== ".")];
    rects.push(<rect key="shadow" x={x0} y={bottom + 1} width={x1 - x0 + 1} height={1} fill="rgb(0 0 0 / 35%)" />);
  }
  props.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const c = row[x];
      let w = 1;
      while (row[x + w] === c) w++;
      if (c !== ".") rects.push(<rect key={`${x},${y}`} x={x} y={y} width={w} height={1} fill={PALETTE[c]} />);
      x += w;
    }
  });
  return (
    <svg width={props.size} height={props.size} viewBox="0 0 16 16" shapeRendering="crispEdges" aria-hidden="true">
      {rects}
    </svg>
  );
}

/**
 * カバンの中を 1 ページに並べる数。品が 85 個のカバンを開くと Windows の窓全体が固まり、OS ごとメモリを食い尽くした。
 * 原因は未特定で、Linux の Chromium では再現しない。並べるタイルの数を品の数に依らず抑える
 */
const PAGE = 40;

/** 属性(FN_*)の色。無・地・光・風・霊・水・火・鏡・プリズム・虹 */
export const ELEMENT_COLOR = ["#59606a", "#9a6b3c", "#c9a227", "#3f9d8e", "#7d5bc4", "#3577c4", "#c4482f", "#8d98a6", "#c45aa8", "rainbow"];

/** 装備の印の文字 */
const EQUIP_LABEL: Record<string, string> = { W: "武", A: "防", O: "装" };

/** カバンのタブ。用途で分ける */
const TABS: { label: string; match: (it: ItemInfo) => boolean }[] = [
  { label: "全部", match: () => true },
  { label: "武器", match: (it) => it.it === IT.weapon },
  { label: "防具", match: (it) => it.it === IT.armor },
  { label: "アクセサリー", match: (it) => it.it === IT.accessory },
  { label: "チャージ", match: (it) => it.it === IT.charge },
  {
    label: "その他",
    match: (it) => ![IT.weapon, IT.armor, IT.accessory, IT.charge].includes(it.it),
  },
];

const SORT_KEY = "wphi:bagSort";

/** 詳しい情報の行。数値の意味は用途で変わる(phi_dm の phi_magic/detect.rs の detect_item。ER・Effect・S.E. は Detect の呼び名) */
export function details(it: ItemInfo): string[] {
  const kind = it.it === IT.weapon ? `${it.type} / ${it.wtype}` : it.type;
  const lines = [`${kind}・${it.mat}・属性 ${it.elem}`, `攻撃力 ${it.op[0]}・重さ ${it.wp}`];
  if (it.it === IT.armor) lines.push(`防御率 ${it.op[1]}%・魔法防御率 ${it.op[2]}%`);
  if (it.it === IT.weapon) lines.push(`ER ${it.op[1]}%`);
  if (it.effect !== undefined) lines.push(`Effect ${it.effect}`);
  if (it.se !== undefined) lines.push(`${it.curse ? "Curse" : "S.E."} ${it.se}`);
  if (it.count !== undefined) lines.push(`残り ${it.count} 回`);
  if (it.ready > 0) lines.push(`使えるまで あと ${it.ready} 秒`);
  return lines;
}

/**
 * 手持ちの物の操作。use と put の番号は、空きを詰めて数えた何番目か(phi_dm の item_count)。
 * equip は名前で指し、まだ装備していない最初の物を装備する。unequip は装備中の物の一覧(武器・防具・その他の順)の番号で外す
 */
function handActions(hand: (ItemInfo | null)[], i: number): { label: string; send?: string; bag?: boolean; note?: string }[] {
  const it = hand[i]!;
  const no = hand.slice(0, i + 1).filter(Boolean).length;
  const equipped = !!EQUIP_LABEL[it.eq];
  const order = ["W", "A", "O"].filter((e) => hand.some((h) => h?.eq === e));
  const equipNo = order.indexOf(it.eq) + 1;
  return [
    { label: "使う", send: `use ${no}` },
    equipped
      ? { label: "外す", send: `unequip\n${equipNo}` }
      : { label: "装備する", send: `equip ${it.rawName || it.name}` },
    { label: "カバンに入れる", bag: !equipped, note: equipped ? "装備中の物は入れられません" : undefined },
    { label: "置く", send: equipped ? undefined : `put ${no}`, note: equipped ? "装備中の物は置けません" : undefined },
  ];
}

/** 選んだ物の名前を、同じ名前は「×数」にまとめて並べる */
function pickedNames(bag: ItemInfo[], nos: Set<number>): string {
  const count = new Map<string, number>();
  for (const no of [...nos].sort((a, b) => a - b)) {
    const name = bag[no - 1]?.name;
    if (name) count.set(name, (count.get(name) ?? 0) + 1);
  }
  return [...count].map(([n, k]) => (k > 1 ? `${n} ×${k}` : n)).join("、");
}

/** 番号の大きい順。1 つ送るたびに、それより後ろの番号が 1 つずつ詰まる為 */
const descending = (nos: Set<number>) => [...nos].sort((a, b) => b - a);

export function Tile(props: { item: ItemInfo | null; selected: boolean; onClick?: () => void; checked?: boolean }) {
  const it = props.item;
  if (!it) return <div className="bag-tile empty" />;
  const color = ELEMENT_COLOR[it.fn] ?? ELEMENT_COLOR[0];
  return (
    <button
      type="button"
      className={props.selected ? "bag-tile selected" : "bag-tile"}
      style={color === "rainbow" ? { background: "conic-gradient(#c4482f, #c9a227, #3f9d8e, #3577c4, #7d5bc4, #c4482f)" } : { background: color }}
      title={[it.name, ...details(it)].join("\n")}
      aria-pressed={props.checked}
      onClick={props.onClick}
    >
      {props.checked !== undefined && <span className={props.checked ? "bag-check checked" : "bag-check"} aria-hidden="true" />}
      <ItemIcon index={iconOf(it)} size={48} tint={tintOf(it)} epic={isEpic(it)} />
      {EQUIP_LABEL[it.eq] && <span className="bag-equip">{EQUIP_LABEL[it.eq]}</span>}
      {it.count !== undefined && <span className="bag-count">{it.count}</span>}
      {it.ready > 0 && <span className="bag-wait" />}
    </button>
  );
}

export function BagPanel(props: {
  /** 手持ちの枠(8 個。空きは null) */
  items: (ItemInfo | null)[];
  /** インベントリの中身。まだ届いていなければ null */
  bag: ItemInfo[] | null;
  message: string;
  /** 世界がカバンの画面に出すボタン (#ex-act。両替など)。無ければ出さない */
  acts?: Act[];
  /** ボタンを押した時。`act 名前` を送る */
  onAct: (name: string) => void;
  onPut: (slot: number) => void;
  onGet: (no: number) => void;
  /** カバンの no 番の物と同じ名前の物を count 個、足元へ置く (#ex-inv drop) */
  onDrop: (no: number, count: number) => void;
  /** 足元のスイッチ (店の買い取り) が受け取る物を、カバンと手持ちから全部置く (#ex-inv offer) */
  onOffer: () => void;
  /** カバンの番号 (1 から) の物をまとめて扱う。番号の大きい順に並べてある (送るたびに後ろの番号が詰まらない様に) */
  onDropMany: (nos: number[]) => void;
  onGetMany: (nos: number[]) => void;
  /** カバンの no 番の物を手持ちへ出して使う / 装備する (#ex-inv use / equip) */
  onUse: (no: number) => void;
  onEquip: (no: number) => void;
  /** カバンの物を捨てる。nos は番号の大きい順、count はそれぞれの個数 (#ex-inv destroy)。確かめるのは呼ぶ側 */
  onDestroy: (items: { no: number; count: number }[], names: string) => void;
  /** 足元の物 (#ex-inv floor。#189)。求めていなければ undefined、届くのを待つ間は null */
  floor?: FloorItem[] | null;
  onFloorLook: () => void;
  /** 足元の no 番の物をカバンへ (#ex-inv pick) / 手持ちへ (get の一覧で選ぶ) */
  onFloorPick: (no: number) => void;
  onFloorGet: (no: number) => void;
  /** サーバへ1行か複数行を送る(use・equip・unequip・put) */
  onSend: (text: string) => void;
  /** 検索欄で Esc を押した時。パネルを閉じる */
  onClose: () => void;
}) {
  const [sel, setSel] = useState<{ where: "hand" | "bag"; i: number } | null>(null);
  const [tab, setTab] = useState(0);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  // 並べ方 (SORTS の番号)。この窓の localStorage に覚える
  const [sort, setSort] = useState(() => {
    try {
      const v = Number(localStorage.getItem(SORT_KEY));
      return v >= 0 && v < SORTS.length ? v : 0;
    } catch {
      return 0;
    }
  });
  // 選択モード。カバンの番号 (1 から) の集合。null なら選択モードでない
  const [checked, setChecked] = useState<Set<number> | null>(null);
  // カバンの中身が届き直すと番号がずれるので、選択をやめる
  useEffect(() => setChecked(null), [props.bag]);
  // 1 つ選んだ物も、一覧が届き直したら外す。番号のまま残すと、詰まった後の別の物を指し、捨てる・置くで別の物を送った
  useEffect(() => setSel((v) => (v?.where === "bag" ? null : v)), [props.bag]);
  useEffect(() => setSel((v) => (v?.where === "hand" ? null : v)), [props.items]);
  // 手持ちの枠は 8 個に揃える
  const hand = Array.from({ length: 8 }, (_, i) => props.items[i] ?? null);
  // カバンは番号(1 から)を保ったまま、タブと検索で絞る
  const shown = useMemo(
    () =>
      sortItems(
        (props.bag ?? [])
          .map((it, i) => ({ it, no: i + 1 }))
          .filter(({ it }) => TABS[tab].match(it) && it.name.toLowerCase().includes(query.trim().toLowerCase())),
        sort,
      ),
    [props.bag, tab, query, sort],
  );
  const pages = Math.max(1, Math.ceil(shown.length / PAGE));
  const at = Math.min(page, pages - 1);
  const free = hand.filter((h) => !h).length;
  const picked = sel?.where === "hand" ? hand[sel.i] : sel ? (props.bag?.[sel.i - 1] ?? null) : null;
  // カバンの中の、選んだ物と同じ名前の物の数 (drop の個数)
  const nameOf = (it: ItemInfo) => it.rawName || it.name;
  const same = sel?.where === "bag" && picked ? (props.bag ?? []).filter((it) => nameOf(it) === nameOf(picked)).length : 0;
  const detail = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (detail.current) lightenColors(detail.current);
  }, [picked?.html]);
  return (
    <div className="bag-panel">
      {/* 断られた理由。下に置くと一覧が長い時に見えなかったので、見出しのすぐ下に出す */}
      {props.message && (
        <p className="bag-note bag-message" role="status">
          {props.message}
        </p>
      )}
      <div className="bag-body">
        <div className="bag-title">
          手持ち
          {/* sort (V キー)。装備中の物を武器・防具・その他の順に前へ寄せ、空きを詰める */}
          <button
            type="button"
            className="bag-offer"
            title="装備中の物を武器・防具・その他の順に前へ寄せ、空きを詰めます (sort、V キー)"
            onClick={() => {
              props.onSend("sort");
              setSel(null);
            }}
          >
            整理
          </button>
        </div>
        <div className="bag-grid">
          {hand.map((it, i) => (
            <Tile
              key={i}
              item={it}
              selected={sel?.where === "hand" && sel.i === i}
              onClick={() => setSel({ where: "hand", i })}
            />
          ))}
        </div>
        <div className="bag-title">
          足元{props.floor ? ` (${props.floor.length})` : ""}
          <button type="button" className="bag-offer" title="足元に落ちている物を一覧にします (#ex-inv floor)" onClick={props.onFloorLook}>
            {props.floor === undefined ? "足元を見る" : "見直す"}
          </button>
        </div>
        {props.floor === null && <p className="bag-note">読み込んでいます...</p>}
        {props.floor && props.floor.length === 0 && <p className="bag-note">足元には何もありません</p>}
        {props.floor && props.floor.length > 0 && (
          <div className="bag-floor">
            {props.floor.map((f) =>
              f.item ? (
                <div key={f.no} className="bag-floor-row">
                  <Tile item={f.item} selected={false} />
                  <span className="bag-floor-name">{f.item.name}</span>
                  <button type="button" onClick={() => props.onFloorPick(f.no)}>
                    カバンへ
                  </button>
                  <button type="button" onClick={() => props.onFloorGet(f.no)}>
                    手持ちへ
                  </button>
                </div>
              ) : (
                <div key={f.no} className="bag-floor-row">
                  <span className="bag-floor-name">{f.gp ?? 0} gp</span>
                  <button type="button" onClick={() => props.onFloorGet(f.no)}>
                    拾う
                  </button>
                </div>
              ),
            )}
          </div>
        )}
        {props.acts && (
          <div className="bag-acts">
            {props.acts.map((a) => (
              <button key={a.name} type="button" className="bag-act" onClick={() => props.onAct(a.name)}>
                {stripTags(a.label)}
              </button>
            ))}
          </div>
        )}
        <div className="bag-title">
          カバンの中{props.bag ? ` (${props.bag.length})` : ""}
          <button
            type="button"
            className="bag-offer"
            aria-pressed={checked !== null}
            title="カバンの物にチェックを付けて、まとめて置いたり手持ちへ出したりします"
            onClick={() => {
              setChecked(checked ? null : new Set());
              setSel(null);
            }}
          >
            {checked ? "選ぶのをやめる" : "選ぶ"}
          </button>
          {/* 戻せない操作なので赤くし、「選ぶ」から離す。押すと確かめる (App.tsx の offer) */}
          <button
            type="button"
            className="bag-offer bag-offer-sell"
            title="足元の店が買い取る物を、カバンと手持ち (装備中は除く) から全部渡します。店の前のマスに立って押してください"
            onClick={() => {
              props.onOffer();
              setSel(null);
            }}
          >
            ここで売れる物を全部渡す
          </button>
        </div>
        <div className="bag-tabs" role="tablist">
          {TABS.map((t, i) => (
            <button
              key={t.label}
              type="button"
              role="tab"
              aria-selected={tab === i}
              onClick={() => {
                setTab(i);
                setPage(0);
              }}
            >
              {t.label}
            </button>
          ))}
          <label className="bag-sort">
            並び
            <select
              value={sort}
              onChange={(e) => {
                const v = Number(e.target.value);
                setSort(v);
                setPage(0);
                try {
                  localStorage.setItem(SORT_KEY, String(v));
                } catch {
                  // 覚えられなくても、今の並びのまま使う
                }
              }}
            >
              {SORTS.map((s, i) => (
                <option key={s.label} value={i}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <label className="bag-search">
            <Search size={14} />
            <input
              value={query}
              placeholder="名前で探す"
              // 入力欄のキーは App の Esc で閉じる処理に届かないので、ここで閉じる (#143)
              onKeyDown={(e) => {
                if (e.key === "Escape" && !e.nativeEvent.isComposing) props.onClose();
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
          </label>
        </div>
        {/* 一覧の上に置く。下に置くと、一覧が窓に収まらない時にスクロールしないと見えない */}
        {pages > 1 && (
          <div className="bag-pages">
            <button type="button" disabled={at === 0} onClick={() => setPage(at - 1)}>
              前へ
            </button>
            <span>
              {at + 1} / {pages}
            </span>
            <button type="button" disabled={at === pages - 1} onClick={() => setPage(at + 1)}>
              次へ
            </button>
          </div>
        )}
        <div className="bag-grid bag-store">
          {props.bag === null ? (
            <p className="bag-note">読み込み中...</p>
          ) : shown.length === 0 ? (
            <p className="bag-note">{props.bag.length ? "当てはまる物がありません" : "カバンは空です"}</p>
          ) : (
            shown.slice(at * PAGE, (at + 1) * PAGE).map(({ it, no }) =>
              checked ? (
                <Tile
                  key={no}
                  item={it}
                  selected={checked.has(no)}
                  checked={checked.has(no)}
                  onClick={() => {
                    const next = new Set(checked);
                    if (!next.delete(no)) next.add(no);
                    setChecked(next);
                    // 最後に押した物の名前と詳しい情報を、下の欄に出す
                    setSel({ where: "bag", i: no });
                  }}
                />
              ) : (
                <Tile key={no} item={it} selected={sel?.where === "bag" && sel.i === no} onClick={() => setSel({ where: "bag", i: no })} />
              ),
            )
          )}
        </div>
        {checked && (
          <div className="bag-detail" ref={detail}>
            {picked && (
              <>
                <div className="bag-name" data-line="name" key={picked.html} dangerouslySetInnerHTML={{ __html: picked.html }} />
                {details(picked).map((l) => (
                  <div key={l}>{l}</div>
                ))}
              </>
            )}
            <div>
              {checked.size} 個を選んでいます
              {checked.size > free ? ` (手持ちの空きは ${free} 個)` : ""}
            </div>
            {checked.size > 0 && <div className="bag-picked">{pickedNames(props.bag ?? [], checked)}</div>}
            <div className="bag-actions">
              <button type="button" onClick={() => setChecked(new Set(shown.map(({ no }) => no)))}>
                絞り込んだ物を全部選ぶ ({shown.length})
              </button>
              <button type="button" disabled={!checked.size} onClick={() => setChecked(new Set())}>
                選択を解除
              </button>
              <button
                type="button"
                disabled={!checked.size}
                onClick={() => {
                  props.onDropMany(descending(checked));
                  setChecked(null);
                }}
              >
                選んだ物を置く
              </button>
              <button
                type="button"
                disabled={!checked.size || checked.size > free}
                title={checked.size > free ? "手持ちの空きが足りません" : undefined}
                onClick={() => {
                  props.onGetMany(descending(checked));
                  setChecked(null);
                }}
              >
                手持ちへ出す
              </button>
              <button
                type="button"
                className="bag-danger"
                disabled={!checked.size}
                onClick={() => props.onDestroy(descending(checked).map((no) => ({ no, count: 1 })), pickedNames(props.bag ?? [], checked))}
              >
                選んだ物を捨てる
              </button>
            </div>
          </div>
        )}
        {picked && sel && !checked && (
          <div className="bag-detail" ref={detail}>
            {/* html は phi-proto の tag_to_html がエスケープ済みで作ったもの。札と同じく色を白へ寄せる */}
            <div className="bag-name" data-line="name" key={picked.html} dangerouslySetInnerHTML={{ __html: picked.html }} />
            {details(picked).map((l) => (
              <div key={l}>{l}</div>
            ))}
            {sel.where === "hand" ? (
              <div className="bag-actions">
                {handActions(hand, sel.i).map((a) => (
                  <button
                    key={a.label}
                    type="button"
                    disabled={!a.send && !a.bag}
                    title={a.note}
                    onClick={() => {
                      if (a.bag) props.onPut(sel.i + 1);
                      else if (a.send) props.onSend(a.send);
                      setSel(null);
                    }}
                  >
                    {a.label}
                  </button>
                ))}
              </div>
            ) : (
              <>
                {/* 手持ちの物と同じ並び (使う・装備・出し入れ・置く)。捨てるは押し間違えない様に別の行にする */}
                <div className="bag-actions">
                  {/* 手持ちの空いた枠へ出してから使う・装備する。空きが無ければ、DM が装備していない最後の物とカバンで入れ替える
                      (phidm-v6 の phi_items.rs の take_out。古い DM は断り、#ex-inv no hand が出る) */}
                  <button
                    type="button"
                    title={free ? undefined : "手持ちが一杯なので、装備していない最後の物をカバンへ移して使います"}
                    onClick={() => {
                      props.onUse(sel.i);
                      setSel(null);
                    }}
                  >
                    使う
                  </button>
                  <button
                    type="button"
                    title={free ? undefined : "手持ちが一杯なので、装備していない最後の物をカバンへ移して装備します"}
                    onClick={() => {
                      props.onEquip(sel.i);
                      setSel(null);
                    }}
                  >
                    装備する
                  </button>
                  <button
                    type="button"
                    disabled={!free}
                    title={free ? undefined : "手持ちに空きがありません"}
                    onClick={() => {
                      props.onGet(sel.i);
                      setSel(null);
                    }}
                  >
                    手持ちへ出す
                  </button>
                  {/* 手持ちを通さずに足元へ置く。店の前なら、置いた物を買い取る */}
                  <button
                    type="button"
                    onClick={() => {
                      props.onDrop(sel.i, 1);
                      setSel(null);
                    }}
                  >
                    置く
                  </button>
                  {same > 1 && (
                    <button
                      type="button"
                      onClick={() => {
                        props.onDrop(sel.i, same);
                        setSel(null);
                      }}
                    >
                      同じ物を全部置く ({same})
                    </button>
                  )}
                </div>
                <div className="bag-actions bag-danger-row">
                  <button
                    type="button"
                    className="bag-danger"
                    onClick={() => {
                      props.onDestroy([{ no: sel.i, count: 1 }], picked.name);
                      setSel(null);
                    }}
                  >
                    捨てる
                  </button>
                  {same > 1 && (
                    <button
                      type="button"
                      className="bag-danger"
                      onClick={() => {
                        props.onDestroy([{ no: sel.i, count: same }], `${picked.name} ×${same}`);
                        setSel(null);
                      }}
                    >
                      同じ物を全部捨てる ({same})
                    </button>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
