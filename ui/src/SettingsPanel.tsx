// 設定画面(Philly は Philly.ini を直接書き換える)。右のサイドパネルの設定のタブと、キャラを選ぶ画面に出す。
// 変えた時点で保存する。保存のボタンは無い
import { invoke } from "@tauri-apps/api/core";
import { useEffect, useRef, useState } from "react";
import { COPY_TOGGLES } from "./LogMenu";
import { confirmBox } from "./MessageDialog";
import { clampZoom, HUD_STATS, MAP_ZOOMS, type Settings } from "./settings.ts";
import { Import, Search, X } from "lucide-react";

/** 歩き出しの重さの段の名前 (walker.ts の WEIGHTS) */
const WEIGHT_LABEL: Record<number, string> = { [-2]: "とても軽い", [-1]: "軽い", 0: "標準", 1: "重い", 2: "とても重い" };

/** 見出し。上の切り替えのボタンの並び */
const GROUPS = ["接続", "移動", "画面", "ログ", "戦闘", "魔法", "キー", "取り込み"] as const;

export function SettingsPanel(props: { settings: Settings; onSaved: (s: Settings) => void; onClose: () => void }) {
  const s = props.settings;
  const [message, setMessage] = useState("");
  // 見せる見出し (null なら全部) と、検索の言葉
  const [group, setGroup] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const body = useRef<HTMLDivElement>(null);
  // 続けて変えた時に、前の変更を消さない様に、最後に保存した値に重ねる
  const latest = useRef(s);
  latest.current = s;

  /** 1つの項目を変えて、すぐ保存する。表示メニューやログの右クリックで変えた値は props.settings に入っているので消さない (#138) */
  function set<K extends keyof Settings>(k: K, v: Settings[K]) {
    let next = { ...latest.current, [k]: v };
    next = { ...next, mapZoom: clampZoom(next.mapZoom), mapZoomM57: next.mapZoomM57 && clampZoom(next.mapZoomM57) };
    latest.current = next;
    props.onSaved(next);
    invoke("save_settings", { settings: next }).catch((e) => setMessage(String(e)));
  }
  const setAt = (k: "shortcuts" | "listShortcuts", i: number, v: string) =>
    set(k, latest.current[k].map((x, j) => (j === i ? v : x)));

  // 検索。言葉を含まない項目 (label と note) を隠し、項目が残らない見出しも隠す
  useEffect(() => {
    const q = query.trim().toLowerCase();
    for (const g of body.current?.querySelectorAll<HTMLElement>(".settings-group") ?? []) {
      let any = false;
      for (const item of g.querySelectorAll<HTMLElement>(":scope > label, :scope > div, :scope > p, :scope > table")) {
        const hit = !q || (item.textContent ?? "").toLowerCase().includes(q) || (g.dataset.group ?? "").includes(q);
        item.hidden = !hit;
        any ||= hit;
      }
      g.hidden = !any || (group !== null && g.dataset.group !== group);
    }
  }, [query, group, s]);

  return (
    // キーを Philly の操作にしない (AskDialog と同じ)。開いている間に Space で攻撃したり矢印で歩いたりした。
    // Esc は他の画面と同じく閉じる
    <div
      className="settings-panel"
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape" && !e.nativeEvent.isComposing && !document.querySelector(".ask-backdrop")) props.onClose();
      }}
      onKeyUp={(e) => e.stopPropagation()}
    >
      <div className="board-title">
        設定
        <button type="button" title="閉じる(Esc)" onClick={props.onClose}>
          <X />
        </button>
      </div>
      <div className="settings-tools">
        <label className="bag-search">
          <Search size={14} />
          <input value={query} placeholder="設定を探す" onChange={(e) => setQuery(e.target.value)} />
        </label>
        <div className="bag-tabs" role="tablist">
          {[null, ...GROUPS].map((g) => (
            <button key={g ?? "all"} type="button" role="tab" aria-selected={group === g} onClick={() => setGroup(g)}>
              {g ?? "全部"}
            </button>
          ))}
        </div>
      </div>
      <div className="settings-body" ref={body}>
        {/* 見出しで分ける。一列に並べていた為、目的の項目を探すのに全部読む必要があった (#173) */}
        <fieldset className="settings-group" data-group="接続">
          <legend>接続</legend>
          <label>
            <input type="checkbox" checked={s.autoConnect} onChange={(e) => set("autoConnect", e.target.checked)} />
            起動した時に、前回開いていたタブのキャラへ自動で接続する
          </label>
          <label>
            <input type="checkbox" checked={s.confirmTransfer} onChange={(e) => set("confirmTransfer", e.target.checked)} />
            違うホストのサーバの世界へ移る時に、キャラの ID を送ってよいか確かめる(オフだと確かめずに移った先のサーバへ ID を渡す)
          </label>
        </fieldset>
        <fieldset className="settings-group" data-group="移動">
          <legend>移動</legend>
          <label>
            <input type="checkbox" checked={s.smoothMove} onChange={(e) => set("smoothMove", e.target.checked)} />
            スムーズ移動(押している間、地図を滑らかに動かして歩く。v6 のサーバで北固定の地図の時)
          </label>
          <label className="settings-range">
            歩き出し 軽い{" "}
            <input
              type="range"
              min={-2}
              max={2}
              step={1}
              value={s.smoothWeight}
              disabled={!s.smoothMove}
              onChange={(e) => set("smoothWeight", Number(e.target.value))}
            />{" "}
            重い({WEIGHT_LABEL[s.smoothWeight] ?? "標準"})
          </label>
          <p className="settings-note">
            重くすると、歩き出しがゆっくりになり、軽く押した時に少しだけ進みます。軽くすると、歩き出しが速くなり、軽く押しても多く進みます。
            押し続けた時の速さはどれも同じです。真ん中が標準です。
          </p>
          <label>
            <input type="checkbox" checked={s.fullKeyMove} onChange={(e) => set("fullKeyMove", e.target.checked)} />
            フルキーの 789 uio jkl m を移動に、- ; / ' を置く・拾う・装備・使うに使う(フルキー移動。テンキーと同じ)
          </label>
        </fieldset>
        <fieldset className="settings-group" data-group="画面">
          <legend>画面</legend>
          <div className="settings-hud">
            <span>画面の左上に出すステータス</span>
            {HUD_STATS.map(([key, label]) => (
              <label key={key}>
                <input
                  type="checkbox"
                  checked={s.hudStats.includes(key)}
                  onChange={(e) =>
                    set(
                      "hudStats",
                      HUD_STATS.map(([k]) => k).filter((k) => (k === key ? e.target.checked : s.hudStats.includes(k))),
                    )
                  }
                />
                {label}
              </label>
            ))}
          </div>
          <label>
            地図の拡大率 v6 の地図{" "}
            <select value={clampZoom(s.mapZoom)} onChange={(e) => set("mapZoom", Number(e.target.value))}>
              {MAP_ZOOMS.map((z) => (
                <option key={z} value={z}>
                  {z}%
                </option>
              ))}
            </select>{" "}
            7x7 の地図(v5y など){" "}
            <select value={clampZoom(s.mapZoomM57 || s.mapZoom)} onChange={(e) => set("mapZoomM57", Number(e.target.value))}>
              {MAP_ZOOMS.map((z) => (
                <option key={z} value={z}>
                  {z}%
                </option>
              ))}
            </select>{" "}
            (ドットが崩れない整数倍だけ。拡大すると、v6 のサーバで見える範囲は狭くなる)
          </label>
          {/* 表示メニューにだけあった切り替えも、ここに置く。ここを探して見つからなかった (#137) */}
          <label>
            <input type="checkbox" checked={s.mapEffects} onChange={(e) => set("mapEffects", e.target.checked)} />
            発言の吹き出しと、HP・MP の増減を地図のキャラの上に出す
          </label>
          <label>
            <input type="checkbox" checked={s.mapVariety} onChange={(e) => set("mapVariety", e.target.checked)} />
            地図の木と草に揺らぎを付ける(試験中)
          </label>
          <label>
            <input type="checkbox" checked={s.taskBarFlash} onChange={(e) => set("taskBarFlash", e.target.checked)} />
            発言と priv が届いた時に、タスクバーを点滅させる
          </label>
        </fieldset>
        <fieldset className="settings-group" data-group="ログ">
          <legend>ログ</legend>
          <label>
            <input type="checkbox" checked={s.logAutoSave} onChange={(e) => set("logAutoSave", e.target.checked)} />
            接続した時にログの自動保存を始める(タブごとの入り切りはログ欄の右クリックのメニュー)
          </label>
          <label>
            <input type="checkbox" checked={s.logSaveHtml} onChange={(e) => set("logSaveHtml", e.target.checked)} />
            ログを HTML で保存する(オフならテキスト)
          </label>
          <label>
            <input type="checkbox" checked={s.logDispTime} onChange={(e) => set("logDispTime", e.target.checked)} />
            ログの行頭に時刻を出す(保存するログには、オフでも時刻を入れる)
          </label>
          <label>
            ログのフォント{" "}
            <input
              value={s.logFontName}
              placeholder="空なら既定のフォント"
              onChange={(e) => set("logFontName", e.target.value)}
            />
          </label>
          <label>
            ログの文字の大きさ{" "}
            <input
              type="number"
              min={0}
              max={64}
              value={s.logFontSize}
              onChange={(e) => set("logFontSize", Math.max(0, Math.min(64, Math.round(Number(e.target.value) || 0))))}
            />{" "}
            px(0 ならスキンの大きさ)
          </label>
          <label>
            <input type="checkbox" checked={s.soundPlay} onChange={(e) => set("soundPlay", e.target.checked)} />
            決まった言葉がログに出たら効果音を鳴らす(Philly の SoundRegexp.ini と SoundFile.ini を使う)
          </label>
          {/* ログのコピーの設定は右クリックのメニューにしか無かった (#173) */}
          <div className="settings-hud">
            <span>ログの右クリックのコピー</span>
            {COPY_TOGGLES.map(([key, label]) => (
              <label key={key}>
                <input type="checkbox" checked={!!s[key]} onChange={(e) => set(key, e.target.checked as never)} />
                {label}
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="settings-group" data-group="戦闘">
          <legend>戦闘</legend>
          <label>
            自動攻撃を止める自分の HP{" "}
            <input
              type="number"
              min={0}
              max={90}
              value={s.autoStopHp}
              onChange={(e) => set("autoStopHp", Math.max(0, Math.min(90, Math.round(Number(e.target.value) || 0))))}
            />{" "}
            % 未満 (0 なら止めない)
          </label>
          <label>
            キーもマウスも触らない時間が{" "}
            <input
              type="number"
              min={0}
              max={120}
              value={s.autoStopIdleMin}
              onChange={(e) => set("autoStopIdleMin", Math.max(0, Math.min(120, Math.round(Number(e.target.value) || 0))))}
            />{" "}
            分を超えたら自動攻撃を止める (0 なら止めない)
          </label>
          <label>
            <input type="checkbox" checked={s.autoSkipLowKarma} onChange={(e) => set("autoSkipLowKarma", e.target.checked)} />
            自動攻撃と Shift+G の対象に、カルマの低い NPC (町の人など) を入れない
          </label>
          <label>
            <input type="checkbox" checked={s.autoUseSkill} onChange={(e) => set("autoUseSkill", e.target.checked)} />
            自動攻撃で、技の待ちが明けていれば一番強い技を使う
          </label>
        </fieldset>
        <fieldset className="settings-group" data-group="魔法">
          <legend>魔法</legend>
          <label>
            <input
              type="checkbox"
              checked={s.autoUnequipSystemMagic}
              onChange={(e) => set("autoUnequipSystemMagic", e.target.checked)}
            />
            系統魔法(Alt と Shift+Alt の魔法)の前に武器を外す
          </label>
          <label>
            <input
              type="checkbox"
              checked={s.autoEquipSystemMagic}
              disabled={!s.autoUnequipSystemMagic}
              onChange={(e) => set("autoEquipSystemMagic", e.target.checked)}
            />
            系統魔法の後に、外した武器を装備し直す(チャット場ではオフを勧める)
          </label>
          <label>
            <input type="checkbox" checked={s.masterMagicMenu} onChange={(e) => set("masterMagicMenu", e.target.checked)} />
            超魔法メニューを、マスターでなくても出す(サーバの権限ファイルでマスターになった時)
          </label>
        </fieldset>
        <fieldset className="settings-group" data-group="キー">
          <legend>キー</legend>
          <table>
            <thead>
              <tr>
                <th>キー</th>
                <th>送る文字列(\n で改行)</th>
                <th>リスト表示中</th>
              </tr>
            </thead>
            <tbody>
              {s.shortcuts.map((v, i) => (
                <tr key={i}>
                  <td>F{i + 8}</td>
                  <td>
                    <input value={v} onChange={(e) => setAt("shortcuts", i, e.target.value)} />
                  </td>
                  <td>
                    <input value={s.listShortcuts[i]} onChange={(e) => setAt("listShortcuts", i, e.target.value)} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <label>
            Alt+G で送る言葉 <input value={s.altGWord} onChange={(e) => set("altGWord", e.target.value)} />
          </label>
        </fieldset>
        <fieldset className="settings-group" data-group="取り込み">
          <legend>取り込み</legend>
          <div>
            <button
              type="button"
              onClick={async () => {
                if (!(await confirmBox("今の設定を Philly.ini の値で上書きします。\nPhilly.ini から取り込みますか？"))) return;
                invoke<Settings>("import_philly_settings")
                  .then((next) => {
                    props.onSaved(next);
                    setMessage("Philly.ini から取り込んで保存しました");
                  })
                  .catch((e) => setMessage(String(e)));
              }}
            >
              <Import />
              Philly.ini から取り込む
            </button>
          </div>
        </fieldset>
        {message && <p className="settings-message">{message}</p>}
      </div>
    </div>
  );
}
