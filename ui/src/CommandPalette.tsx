// コマンドパレット (Ctrl+K、macOS は Cmd+K)。メニューの全部の項目を名前で探して実行する。
// 項目は OS のメニューと同じ物 (src-tauri/src/menu.rs の menu_model) で、選ぶと OS のメニューと同じく menu_select へ送る
import { invoke } from "@tauri-apps/api/core";
import { Search } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import type { MenuModel } from "./MenuBar";
import { flattenMenus, matchItems, type PaletteItem } from "./palette.ts";

export function CommandPalette(props: { extra: MenuModel | null; checked: (id: string) => boolean; onClose: () => void }) {
  const [menus, setMenus] = useState<MenuModel[]>([]);
  const [query, setQuery] = useState("");
  const [at, setAt] = useState(0);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    invoke<MenuModel[]>("menu_model").then(setMenus).catch(console.error);
  }, []);
  const shown = useMemo(
    () => matchItems(flattenMenus([...menus, ...(props.extra ? [props.extra] : [])]), query),
    [menus, props.extra, query],
  );
  const cur = Math.min(at, Math.max(0, shown.length - 1));
  useEffect(() => {
    list.current?.children[cur]?.scrollIntoView({ block: "nearest" });
  }, [cur]);

  const run = (it: PaletteItem | undefined) => {
    if (!it) return;
    props.onClose();
    invoke("menu_select", { id: it.id }).catch(console.error);
  };

  return (
    <div className="palette-backdrop" onMouseDown={props.onClose}>
      <div
        className="palette"
        role="dialog"
        aria-label="コマンド"
        onMouseDown={(e) => e.stopPropagation()}
        // キーを Philly の操作にしない
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.nativeEvent.isComposing) return;
          if (e.key === "Escape") props.onClose();
          else if (e.key === "ArrowDown") {
            e.preventDefault();
            setAt(Math.min(cur + 1, shown.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setAt(Math.max(cur - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            run(shown[cur]);
          }
        }}
        onKeyUp={(e) => e.stopPropagation()}
      >
        <label className="palette-input">
          <Search size={16} />
          <input
            autoFocus
            value={query}
            placeholder="操作の名前で探す (例: カバン、大声、地図)"
            onChange={(e) => {
              setQuery(e.target.value);
              setAt(0);
            }}
          />
        </label>
        <ul ref={list} className="palette-list" role="listbox">
          {shown.map((it, i) => (
            <li
              key={it.id}
              role="option"
              aria-selected={i === cur}
              onMouseMove={() => setAt(i)}
              onClick={() => run(it)}
            >
              <span className="palette-menu">{it.menu}</span>
              <span className="palette-text">{it.text}</span>
              {props.checked(it.id) && <span className="palette-check">✓</span>}
            </li>
          ))}
          {shown.length === 0 && <li className="palette-none">見つかりません</li>}
        </ul>
      </div>
    </div>
  );
}
