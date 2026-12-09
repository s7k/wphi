import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { afterSend, caretLine, prepareLine } from "./chat.ts";
import { sendLine } from "./keyInput";
import { confirmBox } from "./MessageDialog";
import { popupTagMenu } from "./TagMenuPopup";
import { Check, Megaphone, X } from "lucide-react";

/** 発言の種類を切り替えるメニュー項目(src-tauri/src/menu.rs の 操作)。App から InputEditor へ送る */
export const INPUT_MENU = ["loud", "all-tab"];
export const INPUT_MENU_EVENT = "phi-input-menu";

/** 発言の種類。say は普通の発言、area は同じ区域の全員へ (#190)、all は全部のタブのキャラで発言する。パーティは props.party.mode */
type Mode = "say" | "loud" | "area" | "all";

/**
 * 入力欄(Philly の InputEdit)。ログの枠の下端に置く。Philly と同じ複数行のエディタで、Enter はカーソルの行を送り、
 * 送った行は欄に残す。Ctrl+Enter はパーティの発言、Shift+Enter は改行。
 * 大声・エリア・パーティ・全タブ発言は、左の選択で切り替える。
 * value を React に持たせない。ログが届くたびの再描画で value を書き戻すと、WebKitGTK が変換中の文字を消す
 */
export function InputEditor(props: {
  session: number;
  /** 追加発言(Philly の TalkAdd)。新しい行と、最後の行で ↓ を押した時の行をこれで始める */
  talkAdd: string;
  sessions: number[];
  disabled: boolean;
  /** パーティに入っている間だけ選べる、仲間だけに発言し仲間の発言だけをログに出す種類 */
  party: { mode: boolean; unread: boolean } | null;
  onPartyMode: (on: boolean) => void;
}) {
  const [mode, setModeRaw] = useState<Mode>("say");
  const loud = mode === "loud" && !props.party?.mode;
  const area = mode === "area" && !props.party?.mode;
  const allTab = mode === "all" && !props.party?.mode;
  // 確認で「すべて大声」を選んだ。大声を解除するまで確認せず、送っても大声のままにする(Philly の大声の確認)
  const [loudAll, setLoudAll] = useState(false);
  // 大声の確認で答えを待っている発言
  const [loudAsk, setLoudAsk] = useState<{ deliver: () => void; ta: HTMLTextAreaElement } | null>(null);
  const setMode = (m: Mode) => {
    setModeRaw(m);
    setLoudAll(false);
    if (props.party?.mode) props.onPartyMode(false);
  };
  // 繋いだ時は入力欄でなくログにフォーカスを置き、すぐ歩ける様にする (利用者の要望。入力欄へは Tab で移る)。
  // 前は入力欄が autoFocus で、起動するとチャット欄に文字が入る状態になっていた
  useEffect(() => {
    requestAnimationFrame(() => {
      const a = document.activeElement;
      if (!a || a === document.body || a.classList.contains("input-line"))
        document.querySelector<HTMLElement>(".log-area .log-shown .phi-log")?.focus();
    });
  }, [props.session]);
    // 連続送信を 100ms 空ける(Philly の SendFromInputEdit)
  const lastSend = useRef(0);

  function send(ta: HTMLTextAreaElement, ctrl: boolean) {
    const now = performance.now();
    if (now - lastSend.current < 100) return;
    lastSend.current = now;
    const line = caretLine(ta.value, ta.selectionStart);
    // パーティのタブでは、Ctrl+Enter と同じく仲間だけへ送る
    const text = prepareLine(line.text, {
      ctrl: ctrl || !!props.party?.mode,
      loud: loud && !allTab,
      area,
      lastLine: line.index + 1 >= line.count,
    });
    if (text === null) return;
    const deliver = () => {
      if (allTab) props.sessions.forEach((s) => sendLine(s, text));
      else sendLine(props.session, text);
      const next = afterSend(ta.value, ta.selectionStart, props.talkAdd);
      ta.value = next.value;
      ta.setSelectionRange(next.caret, next.caret);
      // 送った行が見えるよう、カーソルの位置までスクロールする
      ta.blur();
      ta.focus();
    };
    // 全タブ発言は確かめてから送る。断ったら全タブ発言を解除し、入力欄はそのまま
    if (allTab) {
      confirmBox("全タブに発言します。\nよろしいですか？").then((ok) => {
        if (ok) deliver();
        else setMode("say");
        ta.focus();
      });
      return;
    }
    // Philly は大声の前に確認し、送ったら大声を解除する。「すべて大声」の後は確認しない
    if (loud && !allTab && !loudAll) {
      setLoudAsk({ deliver, ta });
      return;
    }
    deliver();
  }

  // メニューの 操作 の切り替え
  useEffect(() => {
    const onMenu = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id === "loud") setMode(loud ? "say" : "loud");
      else if (id === "all-tab") setMode(allTab ? "say" : "all");
    };
    window.addEventListener(INPUT_MENU_EVENT, onMenu);
    return () => window.removeEventListener(INPUT_MENU_EVENT, onMenu);
  });

  function answerLoud(answer: "yes" | "all" | "no") {
    const ask = loudAsk;
    setLoudAsk(null);
    if (!ask) return;
    if (answer === "all") setLoudAll(true);
    else setMode("say");
    if (answer === "no") ask.ta.focus();
    else ask.deliver();
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Esc でログ欄へ移り、キーを操作に使う(Philly の移動モード)
    if (e.key === "Escape" && !e.nativeEvent.isComposing) {
      document.querySelector<HTMLElement>(".log-area .log-shown .phi-log")?.focus();
      return;
    }
    // 最後の行で ↓ を押したら、その行を追加発言にする(Philly の InputEditKeyDown)
    const ta = e.currentTarget;
    if (e.key === "ArrowDown" && !e.shiftKey && !e.ctrlKey && !e.altKey && props.talkAdd) {
      const line = caretLine(ta.value, ta.selectionStart);
      if (line.index + 1 >= line.count) {
        e.preventDefault();
        ta.setRangeText(props.talkAdd, line.start, line.start + line.text.length, "end");
        return;
      }
    }
    // IME の変換確定の Enter では送らない。WebKit は確定の keydown で isComposing を false にし、keyCode 229 を返す
    if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229 || e.shiftKey || e.altKey) return;
    e.preventDefault();
    send(e.currentTarget, e.ctrlKey);
  }

  return (
    <div className="input-area">
      {loudAsk && (
        <div
          className="confirm-dialog"
          role="dialog"
          // キーを Philly の操作にしない。Esc は「いいえ」
          onKeyDown={(e) => {
            e.stopPropagation();
            if (e.key === "Escape") answerLoud("no");
          }}
        >
          <p>
            大声で発言します。
            <br />
            この世界にいる全員に聞こえます。
            <br />
            よろしいですか？
          </p>
          <div className="confirm-buttons">
            <button autoFocus onClick={() => answerLoud("yes")}>
              <Check />
              はい
            </button>
            <button onClick={() => answerLoud("all")}>
              <Megaphone />
              すべて大声
            </button>
            <button onClick={() => answerLoud("no")}>
              <X />
              いいえ
            </button>
          </div>
        </div>
      )}
      <div className="chat-input">
        <select
          className={props.party?.unread && !props.party.mode ? "chat-mode unread" : "chat-mode"}
          title="発言の種類"
          value={props.party?.mode ? "party" : mode}
          disabled={props.disabled}
          onChange={(e) => {
            const v = e.target.value;
            if (v === "party") {
              setModeRaw("say");
              setLoudAll(false);
              props.onPartyMode(true);
            } else setMode(v as Mode);
          }}
        >
          <option value="say">発言</option>
          <option value="loud">{loudAll ? "すべて大声" : "大声"}</option>
          <option value="area">エリア</option>
          {props.party && <option value="party">{props.party.unread && !props.party.mode ? "パーティ ●" : "パーティ"}</option>}
          <option value="all">全タブ</option>
        </select>
      <textarea
        className={loud ? "input-line loud" : "input-line"}
        disabled={props.disabled}
        onKeyDown={onKeyDown}
        onContextMenu={(e) => {
          e.preventDefault();
          const ta = e.currentTarget;
          popupTagMenu(ta, (v) => (ta.value = v)).catch(console.error);
        }}
        rows={2}
        spellCheck={false}
        placeholder={props.party?.mode ? "仲間だけに発言" : area ? "同じ区域の全員に発言" : allTab ? "全部のタブのキャラで発言" : undefined}
      />
      </div>
    </div>
  );
}
