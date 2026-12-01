import type { MapChar } from "./protocol";
import { recolorFor } from "./recolor.ts";

// src-tauri/src/assets.rs の phi-asset スキーム。Windows(WebView2)では http://<スキーム>.localhost になる
const BASE = navigator.userAgent.includes("Windows") ? "http://phi-asset.localhost" : "phi-asset://localhost";

export function assetUrl(kind: "chara" | "chip" | "sound" | "cursor", params: Record<string, string> = {}): string {
  return `${BASE}/${kind}?${new URLSearchParams(params)}`;
}

export function charaUrl(ch: MapChar): string {
  // 世界の決まり (#v6 V) で色違いにするキャラは rc= を付ける (src-tauri/src/recolor.rs)
  const rc = recolorFor(ch.name, ch.gra);
  return assetUrl("chara", { name: ch.name, gra: ch.gra, code: String(ch.default), ...(rc ? { rc } : {}) });
}

