// リスト(Philly のチェックリストボックス)。ログの上に重ねて出す(Philly.ini の OverrapLog=on)。
// 番号キー・Space・Enter の操作は App のキー処理が行い、ここはマウスの操作と表示を受け持つ。

import { useEffect, useRef } from "react";
import { checkAll, hasMore, listOk, moreNo, pageTop, type ListState } from "./list.ts";
import { Check, CheckCheck, ChevronsDown, X } from "lucide-react";

const stripTags = (s: string) => s.replace(/\/\*.*?\*\//g, "");

export function ListOverlay(props: {
  list: ListState;
  onChange: (l: ListState) => void;
  onSend: (text: string) => void;
  onMore: (text: string) => void;
}) {
  const l = props.list;
  const toggle = (i: number) =>
    props.onChange({ ...l, cursor: i, checked: l.checked.map((c, j) => (j === i ? !c : c)) });
  // 前のページの行も残して出し、今のページの行にだけ (1)〜(9) を付ける(Philly の SynchronizeShowList。#84)
  const top = pageTop(l);
  const ul = useRef<HTMLUListElement>(null);
  // 続きのページが届いたら、一番下まで送る
  useEffect(() => {
    ul.current?.lastElementChild?.scrollIntoView({ block: "nearest" });
  }, [l.lines.length]);
  return (
    <div className="list-overlay">
      {/* 何を選ぶのか(問いの文)。リストがログを隠して元の文が読めない、と指摘があった */}
      {!!l.context?.length && (
        <div className="list-context">
          {l.context.map((c, i) => (
            <p key={i}>{stripTags(c)}</p>
          ))}
        </div>
      )}
      <ul ref={ul}>
        {l.lines.map((line, i) => (
          <li
            key={i}
            className={i === l.cursor ? "cursor" : undefined}
            // ダブルクリックで OK(Philly の ListBox の OnDblClick)
            onDoubleClick={() => props.onSend(listOk({ ...l, cursor: i }))}
          >
            <label>
              <input type="checkbox" checked={l.checked[i] ?? false} onChange={() => toggle(i)} />
              {i >= top && <span className="list-key">({i - top + 1})</span>}
              {stripTags(line)}
            </label>
          </li>
        ))}
      </ul>
      {/* ボタン名は Philly と同じ(MainForm.cpp)。More は9件目(続きの印)がある時だけ押せる */}
      <div className="list-buttons">
        <button onClick={() => props.onSend(listOk(l))}>
          <Check />
          O K
        </button>
        <button onClick={() => props.onSend(".")}>
          <X />
          Cancel
        </button>
        {/* 全部の行にチェックを付ける (- キーと同じ。WPHI で足した) */}
        <button title="全部の行にチェックを付けます。もう一度押すと外します (- キー)" onClick={() => props.onChange(checkAll(l))}>
          <CheckCheck />
          全部
        </button>
        <button disabled={!hasMore(l) || !!l.waiting} onClick={() => props.onMore(moreNo(l))}>
          <ChevronsDown />
          More
        </button>
      </div>
    </div>
  );
}
