// 地図の左上の HUD に並べる、状態異常と強化の印(Philly の classStatus の DrawCondition)。
import type { CondEvent } from "./protocol";
import { useEffect, useState } from "react";
import { SpellIcon } from "./spellIcon.tsx";

/** ステータスバーの状態異常(classStatus::DrawCondition と StatusBarImage.bmp)。毒とパニックはバーの色で出す */
const COND_BADGES: [keyof Omit<CondEvent, "type">, string, string][] = [
  ["palsy", "痺", "#ffff00"],
  ["confuse", "乱", "#ff00ff"],
  ["berserk", "狂", "#ff0000"],
  ["silence", "黙", "#00ffff"],
  ["blind", "盲", "#00ff00"],
];

export function CondBadges(props: { cond?: CondEvent }) {
  const c = props.cond;
  return (
    <>
      {COND_BADGES.filter(([k]) => c?.[k]).map(([k, label, color]) => (
        <span key={k} className="cond-badge" style={{ background: color }}>
          {label}
        </span>
      ))}
    </>
  );
}

/** 強化の名前 (#v6 U) → 呪文のアイコンの効果の番号 (pixelIcons の SPELL_PIXELS) */
const BUFF_ICON: Record<string, number> = {
  Blessing: 12,
  "Spell up": 14,
  Protect: 16,
  "Spell ward": 18,
  Haste: 20,
  Illusion: 22,
  "Save life": 68,
};

/** 残り ms を「4:05」の形にする */
export const buffClock = (ms: number) => {
  const sec = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
};

/**
 * 掛かっている強化 (#v6 U) のアイコンと、残りのゲージ。残りは 1 秒ごとにこちらで減らす。
 * 残り 1 分を切ったらゲージの色を変え、早めに掛け直せる様にする
 */
export function BuffBadges(props: { buffs?: Record<string, { until: number; total: number }> }) {
  const [now, setNow] = useState(() => Date.now());
  const list = Object.entries(props.buffs ?? {}).filter(([, b]) => b.until > now);
  useEffect(() => {
    if (!list.length) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [list.length]);
  return (
    <>
      {list.map(([name, b]) => {
        const left = b.until - now;
        return (
          <span key={name} className={`buff-badge${left < 60_000 ? " low" : ""}`} title={`${name} 残り ${buffClock(left)}`}>
            <SpellIcon ef={BUFF_ICON[name] ?? 0} size={16} />
            <span className="buff-gauge">
              <span style={{ width: `${Math.min(100, (left / b.total) * 100)}%` }} />
            </span>
          </span>
        );
      })}
    </>
  );
}
