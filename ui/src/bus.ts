// 同じ窓の中の部品どうしの知らせ (App.tsx と地図の map.tsx)。
// 地図を別の窓に出していた頃は Tauri のイベントで送っていたが、Rust を通って往復し、届くまでが 7〜26ms 揺れた (#224)。
// ここは同期で呼ぶ。送った物は写さずにそのまま渡すので、受けた側で書き換えない
const target = new EventTarget();

export function post<T>(name: string, detail?: T) {
  target.dispatchEvent(new CustomEvent(name, { detail }));
}

/** 受ける。戻り値を呼ぶとやめる */
export function on<T = undefined>(name: string, f: (detail: T) => void): () => void {
  const h = (e: Event) => f((e as CustomEvent<T>).detail);
  target.addEventListener(name, h);
  return () => target.removeEventListener(name, h);
}
