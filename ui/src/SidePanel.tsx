// 右端に固定するサイドパネル。カバン・ステータス・パーティ・priv・設定を1枚のパネルのタブで切り替える。
// 地図の上に浮かべず、地図の欄を狭めて横に置く (v6 の視界は地図の欄の大きさで決まるので、開くと見える範囲が狭まる)。
// 右端のアイコンの列 (SideRail) は閉じている間も出し、押すとそのタブを開くか閉じる
import { House, MessagesSquare, Settings as SettingsIcon, Users, X } from "lucide-react";
import type { ReactNode } from "react";
import { ItemIcon } from "./BagPanel";
import { BAG_ICON, STATUS_ICON } from "./itemIcon.ts";
import type { CondEvent, MapState, StatusEvent } from "./protocol";
import { BuffBadges, CondBadges } from "./StatusPanel";

export type SideTab = "bag" | "status" | "party" | "priv" | "house" | "settings";

const TITLES: Record<SideTab, string> = {
  bag: "カバン",
  status: "ステータス",
  party: "パーティ",
  priv: "priv",
  house: "住まいの手入れ",
  settings: "設定",
};

/** アイコンの列。badge は未読の印を付けるタブ */
export function SideRail(props: { open: SideTab | null; tabs: SideTab[]; badge: SideTab[]; onToggle: (t: SideTab) => void }) {
  const icon: Record<SideTab, ReactNode> = {
    bag: <ItemIcon index={BAG_ICON} size={28} />,
    status: <ItemIcon index={STATUS_ICON} size={28} />,
    party: <Users />,
    priv: <MessagesSquare />,
    house: <House />,
    settings: <SettingsIcon />,
  };
  const keys: Partial<Record<SideTab, string>> = { bag: " (E)" };
  return (
    <nav className="side-rail" aria-label="サイドパネル">
      {props.tabs.map((t) => (
        <button
          key={t}
          type="button"
          className={t === "settings" ? "side-rail-button side-rail-last" : "side-rail-button"}
          title={TITLES[t] + (keys[t] ?? "")}
          aria-pressed={props.open === t}
          onClick={() => props.onToggle(t)}
        >
          {icon[t]}
          {props.badge.includes(t) && <span className="side-rail-badge" aria-label="未読" />}
        </button>
      ))}
    </nav>
  );
}

/** パネルの枠。見出しと閉じるボタンを付け、中身はタブごとの部品 */
export function SidePanel(props: { tab: SideTab; onClose: () => void; children: ReactNode }) {
  return (
    <aside className={`side-panel side-${props.tab}`} aria-label={TITLES[props.tab]}>
      <div className="side-head">
        <span>{TITLES[props.tab]}</span>
        <button type="button" className="side-close" title="閉じる(Esc)" onClick={props.onClose}>
          <X />
        </button>
      </div>
      <div className="side-body">{props.children}</div>
    </aside>
  );
}

/** ステータスのタブ。左上の HUD に出し切れない値を全部並べる。詳しい値は check と look でログに出す */
export function StatusView(props: { status?: StatusEvent; cond?: CondEvent; buffs?: MapState["buffs"]; onCheck: () => void }) {
  const s = props.status;
  const bar = (kind: "hp" | "mp", v = 0, max = 0) => (
    <div className={`modern-bar ${kind}`}>
      <i style={{ width: `${max > 0 ? Math.max(0, Math.min(100, (v / max) * 100)) : 0}%` }} />
      <span>
        <span>{kind.toUpperCase()}</span>
        <span>
          {v} / {max}
        </span>
      </span>
    </div>
  );
  const rows: [string, number | undefined][] = [
    ["経験値", s?.exp],
    ["所持金 (gp)", s?.gp],
    ["Fighter", s?.f],
    ["Wizard", s?.w],
    ["Merchant", s?.m],
    ["Creater", s?.c],
  ];
  return (
    <div className="status-view">
      {s?.name && <div className="status-name">{s.name}</div>}
      {bar("hp", s?.hp, s?.maxHp)}
      {bar("mp", s?.mp, s?.maxMp)}
      <dl>
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt>{k}</dt>
            <dd>{v ?? "-"}</dd>
          </div>
        ))}
      </dl>
      <div className="status-badges">
        <CondBadges cond={props.cond} />
        <BuffBadges buffs={props.buffs} />
      </div>
      <button type="button" className="bag-offer" onClick={props.onCheck}>
        詳しく見る (check と look をログに出す)
      </button>
    </div>
  );
}
