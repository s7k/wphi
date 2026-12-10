// crates/phi-proto/src/parser.rs の Event と、src-tauri/src/session.rs の UiEvent の型。

/** 覚えている呪文 (#v6 S)。no は cast で選ぶ今の番号、ef は効果 (EF_*)、fn は属性 */
export type Spell = { no: number; name: string; html: string; ef: number; fn: number };
/** 武器の技 (#v6 Z)。cd と left は 0.1 秒単位、bonus は上がるダメージ (%) */
export type Skill = { no: number; name: string; len: number; bonus: number; cd: number; left: number };

/** blocked は見た目と違って通れない印 (#v6 X)。自キャラの周りだけ届く */
/** set は v6 のマップセットの枠 1〜15(#v6 A)。無ければ attr の下位 2 ビット */
export type MapCell = { chip: number; attr: number; blocked?: boolean; set?: number };

export type Magnify = { w: number; h: number; z: number };

export type MapChar = {
  id: number;
  x: number;
  y: number;
  /** B R F L */
  dir: string;
  name: string;
  gra: string;
  status: number;
  /** "#" は通常、"*" は巨大 */
  gigant: string;
  layer: number;
  /** 種別。キャラグラが無い時の既定グラを決める */
  default: number;
  magnify?: Magnify;
  /** 描く位置のずれ (マス)。前の地図の位置から滑らかに動かす間だけ付ける (map.tsx の glides。#195)。サーバからは来ない */
  glide?: { x: number; y: number };
};

export type MapEvent = {
  type: "map";
  /** 幅と高さ。#m57 は 7、#v6 はサーバが返した大きさ */
  width: number;
  height: number;
  /** #v6 で届いた地図(docs/05-protocol-v6.md) */
  v6?: boolean;
  dir: number;
  cells: MapCell[];
  chars: MapChar[];
  style?: string;
  pos?: { x: number; y: number };
};

export type StatusEvent = {
  type: "status";
  name?: string;
  hp?: number;
  maxHp?: number;
  mp?: number;
  maxMp?: number;
  exp?: number;
  gp?: number;
  f?: number;
  w?: number;
  m?: number;
  c?: number;
};

export type CondEvent = {
  type: "cond";
  poison: boolean;
  palsy: boolean;
  panic: boolean;
  confuse: boolean;
  berserk: boolean;
  silence: boolean;
  blind: boolean;
};

export type NoticeEvent = {
  type: "notice";
  name?: string;
  mapset?: string;
  world?: string;
  area?: string;
  /** [番号, マップセット](#mapset-define) */
  mapsetDefine?: [number, string];
};

export type ModeEvent = { type: "mode"; attack: boolean; magic: boolean; list: boolean; more: boolean };

export type UiEvent =
  | { type: "log"; channel: string; html: string; from?: string; noFlash?: boolean; raw?: string; speech?: string }
  | { type: "error"; message: string }
  | { type: "connection"; state: "closed" }
  /** 効果音。file が false ならタスクバーの点滅 */
  | { type: "sound"; no: number; file: boolean }
  /** 世界移動が済んだ */
  | { type: "worldMoved"; host: string; port: number }
  /** 今と違うホストへの世界移動を確かめる。TRANSFER_YES か TRANSFER_NO を送る(#51) */
  | { type: "confirmTransfer"; host: string; port: number }
  | { type: "transferExpired" }
  | MapEvent
  | StatusEvent
  | CondEvent
  | NoticeEvent
  | ModeEvent
  | ListEvent
  | { type: "edit"; mode: "single" | "multi" | "end" }
  | { type: "userList"; users: { key: string; name: string }[] }
  | EagleEyeEvent
  | { type: "worldTransfer" }
  /** #v6 G。v6 のサーバが go のたびに地図より先に送る、動いた差。進めなかった時は 0 0 */
  /** reason は進めなかった理由か push (phi_dm の docs/dev/protocol-v6.md の「移動の返事」)。古いサーバは付けない */
  | { type: "moved"; dx: number; dy: number; reason?: string }
  /** #v6 J。go 以外で動いた */
  | { type: "jumped" }
  | { type: "castEnd" }
  | { type: "moveDiag" }
  | { type: "wait"; who?: number; kind: string; ticks?: number; spell?: number }
  | { type: "charHp"; id: number; hp: number; ag: boolean; merc?: boolean; low?: boolean }
  | { type: "floor"; items: FloorItem[] }
  | { type: "shop"; items: FloorItem[] }
  | { type: "talkWords"; words: TalkWord[] }
  | { type: "marks"; marks: { name: string; dx: number; dy: number }[] }
  | { type: "names"; names: CellName[] }
  | { type: "quests"; quests: Quest[] }
  | { type: "tradeAsk"; id: number; name: string }
  | { type: "trade"; id: number; name: string; me: TradeSide; you: TradeSide }
  | { type: "tradeEnd"; reason: string }
  | { type: "tradeRefused"; reason: string }
  | { type: "fields"; cells: FieldCell[] }
  | { type: "tone"; bright: number; hue: number; sat: number; wobble: number }
  | { type: "effect"; kind: string; from?: { x: number; y: number }; at: { x: number; y: number }; element?: string; category?: string; wait?: number }
  /** #v6 S。覚えている呪文を cast の番号の順に */
  | { type: "spells"; spells: Spell[] }
  | { type: "skills"; skills: Skill[] }
  | { type: "skillWait"; no: number; cd: number; gcd: number }
  | { type: "skillRefused"; wait?: number }
  /** #v6 V。世界のキャラグラの色違いの決まり (ui/src/recolor.ts) */
  | { type: "recolors"; rules: string[] }
  /** #v6 U。自分に掛かった強化の残り (秒)。left=0 は切れたか使い切った */
  | { type: "buff"; name: string; left: number; total: number }
  /** #v6 I。手持ちの 8 個(空きは null) */
  | { type: "items"; items: (ItemInfo | null)[] }
  /** #v6 P。自分を先頭にした仲間の一覧。パーティに入っていなければ空 */
  | { type: "party"; members: PartyMember[] }
  /** #ex-inv。インベントリ(預かり所)の中身。名前の順で、取り出す番号は 1 から */
  | { type: "bag"; items: ItemInfo[] }
  /** #ex-inv no。出し入れ出来なかった理由 */
  | { type: "bagRefused"; reason: string }
  /** #ex-house on/off。自分の住まいで手入れに置ける地形の名前 (住まいの外では空) */
  | { type: "housePanel"; chips: string[] }
  /** #ex-house ok/no。手入れの結果 */
  | { type: "houseResult"; ok: boolean; reason: string }
  /** #ex-act。世界 (phi.cls の ACTS) がカバンの画面に出すボタン。押すと `act 名前` を送る */
  | { type: "acts"; acts: Act[] };

/** カバンの画面のボタン 1 つ (#ex-act) */
export type Act = {
  /** `act` の後ろに付けて送る名前 */
  name: string;
  /** ボタンの文字 */
  label: string;
};

/** 仲間 1 人(phi_dm の docs/dev/protocol-v6.md の「仲間の一覧」。Party eye の情報に HP・MP・状態異常を足した物) */
export type PartyMember = {
  /** サーバのキャラ番号 */
  no: number;
  name: string;
  html: string;
  area: string;
  /** 自分から見た位置の差(東と南が正)。階が違えば無い */
  dx?: number;
  dy?: number;
  /** 放置の秒数と、遅延(0.1 秒単位) */
  idle: number;
  lag?: number;
  hp: number;
  mhp: number;
  mp: number;
  mmp: number;
  cond: Omit<CondEvent, "type">;
};

/** 地図の上の仲間を選んで、仲間の一覧を開かせる。map.tsx → App (bus.ts) */
export const PARTY_OPEN_EVENT = "phi-party-open";
/** 地図で仲間を選び「ついて行く」を押した。payload は仲間の名前 (bus.ts) */
export const PARTY_FOLLOW_EVENT = "phi-party-follow";
/** 地図のキャラのメニューの、ささやく・お金を渡す (map.tsx → App、bus.ts。#192)。turn は相手の方を向く turn の向き */
export const CHAR_ACTION_EVENT = "phi-char-action";
export type CharAction = { action: "priv" | "pay" | "talk" | "trade"; name: string; turn: string | null; id?: number };

/** 持ち物 1 個(phi_dm の docs/dev/protocol-v6.md の「呪文・持ち物・カバン」) */
/** 足元の物 1 つ (#ex-inv F。#189)。番号は get の一覧と #ex-inv pick と同じ数え方。お金は gp だけ */
/** 視界のマスの床の品か看板 (#v6 N)。x と y は #v6 O と同じ視界の座標。board なら看板の題 */
export type CellName = { x: number; y: number; board: boolean; name: string };
export type FloorItem = { no: number; gp?: number; item?: ItemInfo };
/** NPC に言える言葉 (#v6 K。#188)。menu はスイッチのメニューの選択 */
export type TalkWord = { word: string; menu: boolean };
/** 依頼 1 つ (#v6 Q。#193)。text は今の段階の目的 (タグ付き) */
export type Quest = { no: number; kind: "main" | "sub" | "daily"; title: string; text: string };
/** 取引の片方の出す物 (#v6 Y。#192)。from は出した所 (put 枠 か bag 番号) */
export type TradeSide = { gp: number; ok: boolean; items: { from: string; item: ItemInfo }[] };

export type ItemInfo = {
  /** 装備の印。W 武器、A 防具、O その他、- 無し */
  eq: string;
  /** 用途(IT_*)、武器の種類(WT_*)、材質(MT_*)、属性(FN_*)の番号 */
  it: number;
  wt: number;
  mt: number;
  fn: number;
  wp: number;
  op: [number, number, number, number];
  /** チャージアイテムの残りの回数 */
  count?: number;
  /** 使えるまでの秒数(届いた時点) */
  ready: number;
  /** 世界の名前の表の名前 */
  type: string;
  wtype: string;
  mat: string;
  elem: string;
  /** op[2] の効果の名前(武器・資源・呪文の宝石・チャージ・アクセサリーだけ) */
  effect?: string;
  /** op[3] の特殊効果(S.E.)の名前。curse は持ち主に呪いとして効く物 */
  se?: string;
  curse: boolean;
  /** タグを除いた名前(探す時と説明の文) */
  name: string;
  /** タグの色と大きさを付けた HTML の名前(画面に出す) */
  html: string;
  /** サーバが送ったままの名前(タグを含む)。equip に使う */
  rawName: string;
};

export type EagleEyeEvent = {
  type: "eagleEye";
  width: number;
  height: number;
  self: { x: number; y: number };
  /** width * height 個を行優先で */
  cells: MapCell[];
  mapset?: string;
};

/** #list で active、#end-list で行が届く。閉じる時は active: false */
export type ListEvent = { type: "list"; active: boolean; lines?: string[] };

/** 場の呪文の 1 マス (#v6 F)。視界の座標。warn は予兆 (まだ当たらない)、element は属性の語 (fire など) */
export type FieldCell = { at: { x: number; y: number }; warn: boolean; element?: string };

/** main 窓が map 窓へ送る、アクティブなタブの状態。 */
export type MapState = {
  session: number;
  mapset: string;
  world?: string;
  area?: string;
  map?: MapEvent;
  /** map を入れ替える度に 1 増やす。地図の窓は地図の中身でなくこの番号で比べる (#216) */
  mapSeq?: number;
  status?: StatusEvent;
  cond?: CondEvent;
  /** 掛かっている強化 (#v6 U)。名前 → 切れる時刻 (Date.now() の ms) と保つ長さ (ms)。窓をまたぐので Date.now() で持つ */
  buffs?: Record<string, { until: number; total: number }>;
  /** 世界のキャラグラの色違いの決まり (#v6 V の行) */
  recolors?: string[];
  mode?: ModeEvent;
  /** #mapset-define の番号 1〜3 → マップセット(Philly の MapChipDefine。0 は mapset) */
  defines?: string[];
  /** 表示中のリストの行(マップ窓の右の領域にも出す。Philly.ini の ListInMap) */
  list?: string[];
  /** リストのチェック(main 窓のリストと同じ) */
  listChecked?: boolean[];
  /** 実験的: 最後に届いた地図の位置から、main 窓が予想したずれ(ui/src/predict.ts) */
  predict?: { dx: number; dy: number };
  /**
   * #v6 G を送るサーバで、自キャラが歩いた分を足した位置(ui/src/predict.ts の walk)。原点は決めず、差だけに使う。
   * epoch が変わったら(タブの切り替え・テレポート)前の位置とは比べない。at は位置が変わった時刻
   * (performance.timeOrigin + performance.now() の ms。窓をまたいで比べる)。スムーズ移動が使う
   */
  /** 仲間の名前(タグを除く。自分は除く)。地図のキャラを選んだ時に、誘うか一覧を開くかを決める */
  party?: string[];
  /** 仲間の、自分から見た位置の差 (#v6 P の dx・dy。東と南が正)。別の階の仲間は入れない。視界の外の仲間を地図の端に矢印で出す (#191) */
  partyPos?: { name: string; dx: number; dy: number }[];
  /** GM が置いた自分の階の目印までの差 (#v6 L。#191)。地図の端に矢印で出す */
  marks?: { name: string; dx: number; dy: number }[];
  /** 視界の床の品の名前と看板の題 (#v6 N)。マウスを重ねたマスの物を地図に出す */
  names?: CellName[];
  /** 対象 (#183) のキャラの番号と、自動攻撃中か。地図が対象を枠で囲む */
  target?: number;
  autoAttack?: boolean;
  /** 視界のキャラの HP の割合 (0-100) と、自分か仲間を狙っているか (#v6 H。#184)。キーはキャラの番号 */
  charHp?: Record<number, { hp: number; ag: boolean; merc?: boolean; low?: boolean }>;
  /** 詠唱 (#v6 W cast=。#185)。who が無ければ自分。at は始まった時刻 (performance.timeOrigin + now の ms)、ms は長さ */
  casts?: { who?: number; at: number; ms: number }[];
  /** 地図の色の調子 (#fx tone)。明るさと彩度は百分率、色相は回す角度、揺れは色相を揺らす幅。無ければそのまま */
  tone?: { bright: number; hue: number; sat: number; wobble: number };
  /** 場の呪文 (#v6 F) のマス。魔物の呪文の予兆と、当たる所 */
  fields?: FieldCell[];
  /** 攻撃の待ち (#v6 W at=) の始まった時刻と長さ (ms) */
  attackWait?: { at: number; ms: number };
  walk?: { x: number; y: number; epoch: number; at: number; ms: number; bump?: { dx: number; dy: number; at: number } };
};

/** 世界移動の確かめへの答え(src-tauri/src/session.rs)。サーバへは送らない */
export const TRANSFER_YES = "#wphi-transfer yes";
export const TRANSFER_NO = "#wphi-transfer no";

/** 地図の状態 (App → map.tsx、bus.ts) */
export const MAP_STATE_EVENT = "phi-map-state";
/** Tauri のイベント名(main → eagleeye) */
export const EAGLE_EYE_EVENT = "phi-eagleeye";
