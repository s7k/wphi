# WPHI

PHI のクライアント。
Windows 用だった Philly を作り直し、Windows・macOS・Linux で動くようにした。
Philly のキー操作、メニュー、スキン、キャラグラをそのまま使える。

## ダウンロード

[Releases](https://github.com/s7k/wphi/releases) の最新の版から、OS に合ったファイルを取る。

| OS | ファイル | 使い方 |
|---|---|---|
| Windows | `WPHI-<版>-windows.zip` | 展開して `WPHI.exe` を起動する |
| Windows | `WPHI_<版>_x64-setup.exe` | インストーラ |
| macOS | `WPHI-<版>-macos.zip`、`WPHI_<版>_universal.dmg` | Intel と Apple Silicon の両方で動く |
| Linux | `WPHI-<版>-linux.zip`(AppImage)、`WPHI_<版>_amd64.deb` | |

どれも署名していない。
Windows では初めて開く時に SmartScreen が警告を出すので、「詳細情報」から「実行」を選ぶ。
macOS では、`.app` の隔離属性を `xattr -dr com.apple.quarantine WPHI.app` で外してから開く。
Linux の AppImage は FUSE(Ubuntu では `libfuse2`)が要る。無い時は `APPIMAGE_EXTRACT_AND_RUN=1` を付けて起動する。

新しい版が出ると、起動した時に知らせる。
自動では入れ替えないので、知らせに従って新しい版を取り直す。

## 始め方

画像付きの使い方は[利用者ガイド](https://s7k.github.io/wphi/guide/)にある。

初めて起動すると、キャラを選ぶ画面になる。
画面には上から次の順に並ぶ。キャラがいない間は、キャラグラとマップチップを取得するボタンも出す。

- 新しく始めるなら、「新規キャラ作成」で名前・パスワード・初期グラを決めて作る
- Philly を使っていたなら、「Philly から取り込む」で Philly のフォルダを指定する。登録したキャラを取り込み、Philly のキャラグラとマップチップも使う。設定(`Config/Philly.ini`)は取り込まないので、その後で設定の画面の「取り込み」の「Philly.ini から取り込む」を押す
- キャラ ID が分かっていれば、「キャラを登録」で表示名・ID・接続先を入れる

キャラを選ぶと接続し、タブが1つ開く。
キャラごとにタブを開いて、同時に何人でも遊べる。

2 回目からは、起動すると前回開いていたタブのキャラへ自動で接続する。
自動で接続しないようにするには、設定の画面 (メニューの「ファイル」→「設定...」か、キャラを選ぶ画面の右上の「設定」、接続中は右端の歯車のボタン) の先頭の「起動した時に、前回開いていたタブのキャラへ自動で接続する」を外す。

## 操作

キー操作は Philly と同じ。
主な物を挙げる。全部の表は [docs/04-client-spec.md](docs/04-client-spec.md) の「キー操作」にある。

| キー | 動作 |
|---|---|
| テンキー・矢印(フルキー移動なら U I O J K L M 7 8 9) | 移動 |
| `-` `;` `/` `'`(フルキー移動の時) | テンキーの - + / * と同じ。置く・拾う・装備・使う |
| Esc | 入力欄からログ欄へ移り、キーを操作に使う |
| Tab | 入力欄へ |
| Z・X・C | 拾う・置く・使う |
| Space | 攻撃(hit)。対象を決めていれば、対象の方を向いて殴るか近づく |
| G、Shift+G | 近い敵を対象にして自動攻撃を始める・止める (魔法の列の左端のボタンと、行動のメニューでも同じ)、対象だけを近い順に変える。地図のキャラを右クリックすると、そのキャラを対象にして自動攻撃を始める。カルマの低い NPC (町の人など) は、魔法の列の「町人除く」のボタンか設定で、対象に選ばない (既定)。Esc で外す |
| Shift+1〜6 | 武器の技のボタンの左から 1〜6 番目を使う (次の攻撃が技になる)。技を使うと、その技は強さに比例した長い待ち、他の技は 2 秒の待ちに入り、ボタンがグレーから時計回りに戻る。自動攻撃は待ちの明けた一番強い技を使う (設定で切れる) |
| Alt+W、Alt+E など | 系統魔法(Wizard eye、Eagle eye など) |
| Alt+1〜8、F1〜F7 | 魔法の列の左から何番目かの呪文を唱える(魔法の列が無い世界では、所持魔法の何番目か) |
| E | カバンを開く |
| Shift+F5 | 地図を出す・隠す |
| T・Shift+T | 回転の地図・北固定の地図 |
| Ctrl+Tab | 次のタブ |
| Ctrl+F(macOS は Cmd+F) | ログを検索 |
| Ctrl+K(macOS は Cmd+K) | メニューの操作を名前で探して実行する |

メニューは Philly と同じ並びで、macOS では窓の中にも出す。
マスターのキャラには超魔法のメニューも出る。項目は DM のマスター専用の魔法から WPHI で起こした物で、Philly の `MasterMagicMenu.xml` は読まない。

## Philly に無い機能

- 広い地図: v6 に対応したサーバでは、窓に入るだけの広さを見る。窓の大きさを変えると見える範囲も変わる
- 位置の予想: v6 の北固定で地図が届かない時も、進んだとみなして地図をずらす(朱蓮の系統の世界)
- ログの検索: Ctrl+F で検索窓を出す。Enter で古い方へ、Shift+Enter で新しい方へ移る。探すのはログ欄に残っている行だけ
- 吹き出しと HP・MP の増減: 発言と priv を、地図のキャラの上に吹き出しで出す。攻撃や回復で増減した HP・MP を、受けたキャラの上に数字で出す。攻撃した時は斬撃を出す。攻撃したキャラが直前に唱えた呪文で攻撃した時は、魔法弾を出す。ミスした時は攻撃した側に MISS、毒と麻痺を受けた時はその文字を出し、倒されたキャラは光って消える。攻撃力などが上がった時は金色の光と「攻撃力↑」を、下げられた時は青い光と「速度↓」などを出す。設定の「画面」で切り替える。同じ名前のキャラが複数いる時は、自分に一番近いキャラに出す
- 地図の拡大率: 設定で % を指定する
- 窓の位置と大きさを覚える。main 窓を最小化すると、イーグルアイの窓も一緒に最小化する
- 看板の札(試験中): 看板などの本文(`#more` 〜 `#end-more`)を、ログに流すのに加えて地図の上の札に出す。ログと同じく色と大きさのタグを反映し、色は暗い地で読めるよう白へ寄せる。×、Esc、歩くと閉じる
- 設定: 変えた時点で保存する。上の欄で項目を探し、見出しのボタンで絞る
- 右のサイドパネル: 右端のアイコンの列から、カバン・ステータス・パーティ・priv・設定を開く。地図に重ねず横に並べるので、開いている間は地図の欄が狭まる。Esc で閉じる。priv が届くと、パネルを閉じていれば priv を開き、他を開いていればアイコンに印を付ける
- カバン(v6、試験中): サイドパネルのリュックで開く (E)。手持ちの 8 個と、どこでも出し入れできるインベントリ(預かり所)を、武器の種類と用途のドット絵と属性の色で並べる。装備中の印とチャージの残りの回数も出す。使う・装備する・外す・置く・カバンに入れる・取り出すが出来る
- パーティ: 地図ですぐ隣のキャラを左クリックすると「パーティに誘う」が出る(向きを変えてから join を送る)。v6 の世界では、仲間の名前と HP・MP・状態異常を右上に出し続け、押すとサイドパネルに区域・位置・放置時間・遅延と「脱退」を出す(サーバの `#v6 P`)
- 追尾移動: 地図をホイール(中ボタン)でクリックすると、マウスポインタの方へ歩き続ける。もう一度の中クリックか左クリックで止める
- 木と草の揺らぎ(試験中): 木をマスの中で少しずつずらし、草のマスに小さな草の房と小石を置く。場所で決まるので、同じ場所はいつも同じ見え方になる。北固定の地図で、自分の位置が分かる世界(`#ex-pos` か `#v6 G`)だけ
- 画面: 地図を窓いっぱいに描き、地名と HP・MP、方角、ログを白文字・黒縁で重ねる。ログは高さを小・中・大から選ぶ。Philly の地図とログを別の窓に出す形は無い
- マップの倍率は 100・200・300% だけ。画面の実際のピクセルで整数倍にするので、ドットが崩れない。v6 の地図と 7x7 の地図(v5y など)で別に選べる

## 設定とデータの置き場

| OS | 設定フォルダ |
|---|---|
| Windows | `%APPDATA%\dev.wphi` |
| macOS・Linux | `~/.config/wphi` |

設定フォルダには、設定(`settings.json`)、登録したキャラ(`characters.json`)、キャラごとの `<表示名>.chara/.phirc` を置く。
`.phirc` は Philly と同じ形で、1行目がキャラ ID になる。ID は平文なので、設定フォルダを他人に渡さない。
メニューの「ツール」→「設定フォルダを開く」で開ける。

キャラグラとマップチップは、取り込んだ Philly フォルダ、アプリを置いたフォルダの `chara`・`chip`、設定フォルダの `data`、同梱の分の順に探す。
「ツール」→「キャラグラとマップチップを取得する...」で、Raphi の更新ツールと同じ配布元(`resources/phi/Config/unew.ini`)から取得して `data` に置ける。「全部取得する」で、まだ取得していない物と新しい版がある物をまとめて取得する。
新規接続の設定(`resist.ini`)は「新規キャラ作成」と「キャラを登録」を開いた時に自動で取得し、世界を選べるようにする。
取得出来ない時は、同梱の `worlds.ini` の世界を出す。
画像を足した時は、「ツール」→「画像を読み直す」で読み直す。

## 開発

| 資料 | 内容 |
|---|---|
| [docs/04-client-spec.md](docs/04-client-spec.md) | クライアントの要件と挙動。サーバとのやり取り、キー、リスト、魔法、超魔法。他の言語でクライアントを作る人の為の資料 |
| [docs/01-design.md](docs/01-design.md) | WPHI の設計 |
| [docs/05-protocol-v6.md](docs/05-protocol-v6.md) | v6 プロトコルへの WPHI の対応。送る行、受けた行の扱い、地図・呪文の列・カバン・スムーズ移動・仲間の一覧の作り。行の書式はサーバの docs/dev/protocol-v6.md |
| [docs/02-tasks.md](docs/02-tasks.md) | 作業の記録 |
| [docs/03-gpui.md](docs/03-gpui.md) | GPUI へ移す検討と、移動の詰まりの調査 |

### 手元で動かす

Rust と Node は mise で入れる。
Linux では Tauri の前提のパッケージ(`libwebkit2gtk-4.1-dev` など)も要る。

```sh
mise install
npm install
cargo test --workspace
npm test            # UI のテスト
npm run tauri dev   # アプリを起動する
```

GNOME(Wayland)と ibus の組み合わせでは、Wayland のままだと IME の変換候補がカーソルから離れた位置に出る。
この為 Linux では、`GDK_BACKEND` と `GTK_IM_MODULE` が未設定ならアプリが `x11` と `ibus` を選ぶ(`src-tauri/src/main.rs` の `prefer_x11_ime`)。

### 配布物を作る

`v` で始まるタグを push すると、GitHub Actions(`.github/workflows/build.yml`)が3つの OS の分を作って Releases に置く。
どの OS の分も、その OS の上でしかビルド出来ない。
手元で作る時は次のコマンドを使う。

| OS | コマンド |
|---|---|
| Windows | `npm run tauri build -- --bundles nsis` |
| Linux | `npm run tauri build -- --bundles deb,appimage` |
| macOS | `npm run tauri build -- --bundles app,dmg --target universal-apple-darwin` |

展開してそのまま使える zip は、ビルドの後に `tools/package.sh windows|linux|macos` で作る。

### 調べる時の道具

| 道具 | 使い方 |
|---|---|
| 時刻の記録 | メニューの「ツール」→「時刻の記録」。キー・送信・受信・描画の時刻をログのフォルダの `trace-*.txt` に書く。移動の詰まりを調べるのに使った |
| デバッグ表示 | メニューの「ツール」→「デバッグ表示」。サーバから受けた `#` の行(`← #v6 G 1 0` など)と、送った行(`→ go E` など)をログに灰色で出す。もう一度選ぶと止まる |
| 受信の記録 | `WPHI_RECORD=<フォルダ> npm run tauri dev` で起動すると、受信した生のバイト列を接続ごとに書く。他のプレイヤーの発言も入るので、コミットしない |

### アイコンの作り直し

アイコンの元は `src-tauri/icons/icon.svg`。
書き換えたら、1024px の PNG にしてから Tauri でアイコン一式を作る。

```sh
resvg src-tauri/icons/icon.svg /tmp/icon-1024.png -w 1024
npx tauri icon /tmp/icon-1024.png -o /tmp/icons
cp /tmp/icons/{32x32.png,128x128.png,128x128@2x.png,icon.icns,icon.ico,icon.png} src-tauri/icons/
```

### 構成

| ディレクトリ | 内容 |
|---|---|
| `crates/phi-proto` | 行の分割、cp932 の変換、受信した行の解析、ログの HTML 化 |
| `src-tauri` | Tauri アプリ。サーバへの接続、画像、設定、メニュー |
| `ui` | 窓の画面(React と TypeScript) |
| `tools/golden` | phi-client-web の Python のパーサの出力を、`phi-proto` の比較テスト用に書き出す |
| `tools/png2phibmp` | phi-client-web の透過 PNG のキャラグラを Philly の BMP に戻す |
| `tools/third-party-notices.mjs` | 依存ライブラリの著作権表示とライセンス文 (`src-tauri/THIRD-PARTY-NOTICES.txt`) を、手元の cargo と node_modules から作る |
| `tools/defaultAssets.py` | WPHI で描いた既定の絵 (魔法のオブジェの既定グラ) を作る |
| `tools/package.sh` | 展開してそのまま使える zip を作る (上の「配布物を作る」) |
| `tools/spellIcons.py` | 魔法の列のアイコンの元の絵。直したら `ui/src/pixelIcons.ts` の SPELL_PIXELS も同じに直す |
| `resources/phi` | 同梱のグラフィックスとログの CSS。ライセンスは同じフォルダの README |

## ライセンス

コードは MIT ([LICENSE](LICENSE))。配布物の `licenses/LICENSE.txt` にも同じ物を入れる。
同梱のグラフィックスのライセンスは [resources/phi/README.md](resources/phi/README.md) に従う。
依存ライブラリ (Rust のクレートと、画面に同梱する npm のパッケージ) の著作権表示とライセンス文は `src-tauri/THIRD-PARTY-NOTICES.txt` にまとめ、配布物の `licenses` に入れる。
依存を足したり版を上げたりしたら、`node tools/third-party-notices.mjs` で作り直してコミットする (check の CI が古いままだと落ちる)。

`resources/phi` の外の画像は次の通り。

| ファイル | 出所 |
|---|---|
| `ui/src/pcglItems.png` | 床に落ちている物の絵。phi-client-web の PCGL の items.png ([resources/phi/README.md](resources/phi/README.md)) |
| `ui/src/itemIcons.png` | Shade (Kurt Gabriel Sotelo) の CC0 の素材 ([武器](https://merchant-shade.itch.io/free-16x16-weapon-rpg-icons)、[雑貨](https://merchant-shade.itch.io/16x16-mixed-rpg-icons)) と、Henry Software の CC0 の [Pixel Food](https://henrysoftware.itch.io/pixel-food) (骨付き肉・パン・魚・ロールパン・ケーキ) から選んだ絵と、WPHI で同じ描き方で描き足した絵 (拳・鞭・円刃・ステータスの札と、契約書・冠・紋章・牙・卵・手紙・毛皮・人参・鍵・首飾り・スライム・ドクロ・鳩、薬の色違い)。描き足した分はコードと同じ扱い |
| 配布版の `ui/src/itemIcons.png` | Releases の配布物では、持ち物の絵を Clockwork Raven の [Raven Fantasy Icons](https://clockworkraven.itch.io/raven-fantasy-icons) に差し替えている。規約で素材のままの配布を禁じているので、このリポジトリには含めず、ビルドの時だけ非公開の置き場から取ってくる (`.github/workflows/build.yml`)。この絵を配布物から取り出して使う事は出来ない |
| `src-tauri/icons` | アプリのアイコン。WPHI で描いた物 (元の SVG は `icon.svg`) で、コードと同じ扱い |
