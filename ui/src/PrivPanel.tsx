// priv の画面(Philly の PrivForm)。Philly と同じく相手の組ごとに会話を分ける。
// サイドパネルの priv のタブに、会話の一覧・選んだ会話・新しい会話の相手を選ぶ欄を縦に並べる
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { partnersKey, type User } from "./priv.ts";
import { LogLines } from "./LogLineList";
import { lightenColors, type LogLine } from "./logLines.ts";
import { MessagesSquare, Plus } from "lucide-react";

/** confirm: 受けた priv の宛先のタグで作った3人以上の会話。初めて送る前に宛先を確かめる(#53) */
export type PrivConv = {
  to: string[];
  lines: LogLine[];
  unread: boolean;
  confirm?: boolean;
};

export const convLabel = (to: string[]) => to.join("・");

export function PrivPane(props: {
  convs: PrivConv[];
  users: User[];
  self: string;
  /** 選んでいる会話 (partnersKey)。無ければ相手を選ぶ欄を出す */
  selected: string | null;
  onSelect: (key: string | null) => void;
  onOpen: (to: string[]) => void;
  /** 送らなかった(宛先の確かめで断った)時は false。入力欄の文字を残す */
  onSend: (to: string[], text: string) => Promise<boolean>;
}) {
  const conv = props.convs.find((c) => partnersKey(c.to) === props.selected) ?? null;
  return (
    <div className="priv-pane">
      <div className="priv-convs">
        {props.convs.map((c) => {
          const key = partnersKey(c.to);
          return (
            <button
              key={key}
              type="button"
              className={key === props.selected ? "active" : c.unread ? "unread" : undefined}
              onClick={() => props.onSelect(key)}
            >
              {convLabel(c.to)}
            </button>
          );
        })}
        <button type="button" className={conv ? undefined : "active"} title="新しい会話" onClick={() => props.onSelect(null)}>
          <Plus />
        </button>
      </div>
      {conv ? (
        <PrivChat key={props.selected} conv={conv} onSend={(text) => props.onSend(conv.to, text)} />
      ) : (
        <PrivPicker users={props.users} self={props.self} onOpen={props.onOpen} />
      )}
    </div>
  );
}

/** 相手を選んで新しい会話を始める欄 */
function PrivPicker(props: { users: User[]; self: string; onOpen: (to: string[]) => void }) {
  const [picked, setPicked] = useState<string[]>([]);
  const others = props.users.filter((u) => u.name !== props.self);
  return (
    <div className="priv-users">
      <div className="priv-users-list">
        {others.length === 0 && <div className="bag-note">相手の一覧を取り寄せています...</div>}
        {others.map((u) => (
          <label key={u.name}>
            <input
              type="checkbox"
              checked={picked.includes(u.name)}
              onChange={(e) => setPicked((p) => (e.target.checked ? [...p, u.name] : p.filter((n) => n !== u.name)))}
            />
            {u.name}
          </label>
        ))}
      </div>
      <button
        type="button"
        disabled={picked.length === 0}
        onClick={() => {
          props.onOpen(picked);
          setPicked([]);
        }}
      >
        <MessagesSquare />
        選んだ相手と話す
      </button>
    </div>
  );
}

/** 相手の組 1 つの会話。ログと入力欄 */
function PrivChat(props: { conv: PrivConv; onSend: (text: string) => Promise<boolean> }) {
  const log = useRef<HTMLDivElement>(null);
  // 新しい行が届いたら、色を暗い地で読める様に白へ寄せ、一番下へ送る
  useEffect(() => {
    if (!log.current) return;
    lightenColors(log.current);
    log.current.scrollTop = log.current.scrollHeight;
  }, [props.conv.lines]);

  function onKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    // Esc でログへ移り、キーを移動などの操作に戻す (メインの入力欄と同じ)
    if (e.key === "Escape" && !e.nativeEvent.isComposing) {
      document.querySelector<HTMLElement>(".log-area .log-shown .phi-log")?.focus();
      return;
    }
    if (e.key !== "Enter" || e.nativeEvent.isComposing || e.keyCode === 229) return;
    e.preventDefault();
    const text = e.currentTarget.value;
    if (text === "") return;
    const input = e.currentTarget;
    props.onSend(text).then((sent) => {
      if (sent && input.value === text) input.value = "";
    });
  }

  return (
    <>
      <div ref={log} className="phi-log priv-log">
        <LogLines lines={props.conv.lines} />
      </div>
      <input className="priv-input" placeholder={`${convLabel(props.conv.to)} へ`} onKeyDown={onKeyDown} />
    </>
  );
}
