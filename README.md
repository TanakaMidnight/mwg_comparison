# mwg_comparison

**`modern-web-guidance` プラグインを無効にした [`not_use_mwg/`](./not_use_mwg/) と、有効にした [`use_mwg/`](./use_mwg/) を比較するためのリポジトリです。**

テキストやコピー文言の差異ではなく、以下の技術観点においてプラグインの有無がコード品質・設計・実装パターンへどのように影響するかを検証・比較しています。

* **Modern Web Guidance (MWG) 準拠度**
* **最新のコーディングスタイル**（HTML セマンティクス / CSS カスケード・最新仕様 / ES Modules・最新 Web API）
* **堅牢性**（エッジケース処理、段階的フォールバック、ブラウザ互換性、アクセシビリティ、潜在バグ）
* **パフォーマンス・セキュリティ**（タスク分割、DOM 操作安全性）

詳細な比較分析・実コード箇所・改善提案については **[技術比較レポート (`report.md`)](./report.md)** を参照してください。

---

## ディレクトリ構成

本リポジトリにはビルドツールや `package.json` は含まれておらず、両実装とも純粋な静的 HTML / CSS / Vanilla JS で構成されています。

```text
.
├── README.md                  # 本ドキュメント
├── report.md                  # not_use_mwg vs use_mwg 詳細技術比較レポート
├── not_use_mwg/               # modern-web-guidance プラグイン無効版（全 21 ファイル）
│   ├── index.html             # トップページ（計 10 HTML ページ）
│   ├── about.html / projects.html / case-study.html / skills.html
│   ├── lab.html / playground.html / journal.html / terminal.html / contact.html
│   ├── css/
│   │   ├── main.css
│   │   └── pages.css
│   └── js/
│       ├── core.js            # IIFE / Custom Elements / 共通 UI 制御
│       ├── audio-engine.js
│       ├── visual-engine.js
│       └── pages/             # ページ別スクリプト（6 ファイル）
└── use_mwg/                   # modern-web-guidance プラグイン有効版（全 22 ファイル）
    ├── index.html             # トップページ（計 10 HTML ページ）
    ├── about.html / projects.html / project-setouchi.html / project-uzushio.html
    ├── skills.html / lab.html / shikoku.html / articles.html / contact.html
    ├── css/
    │   ├── layers.css         # @layer 定義 / Tier1・Tier2 トークン / カラー・コントラスト設定
    │   ├── base.css           # :where(...) リセット / フォーカス表示 / CSS アイコンエンジン
    │   ├── layout.css         # 計測型ナビ / Top Layer / Anchor Positioning / subgrid
    │   ├── components.css     # squircle / base-select / popover / tabs / snap-carousel
    │   └── animations.css     # @view-transition / スクロール連動 / モーション制御
    └── js/
        ├── core.js            # ES Module 基盤 / ResizeObserver ナビ / Top Layer フォールバック
        ├── components.js      # ElementInternals / moveBefore / バリデーション / focusgroup 補助
        ├── lab-audio-canvas.js
        ├── scroll-fallback.js
        ├── transition-setup.js
        ├── worker-sim.js      # Dedicated Web Worker + scheduler.yield()
        └── stream-worker.js
```

---

## 比較ハイライト

| 比較項目 | [`not_use_mwg/`](./not_use_mwg/)（プラグイン無効） | [`use_mwg/`](./use_mwg/)（プラグイン有効） |
| --- | --- | --- |
| **ファイル数 / サイズ** | 21 ファイル / 248,900 bytes | 22 ファイル / 324,081 bytes |
| **MWG `legacy-scan` 検出数** | **10 件**（ダイアログ誤判定、クローズボタン手動監視、IME 未考慮 `Enter`、`innerHTML = ""`） | **1 件**（`[...cards].sort(...)` → `toSorted()` 推奨のみ） |
| **JS モジュール・構造** | `<script defer>` + IIFE（`window.TanakaApp` 等のグローバル公開） | Native ES Modules + 責務分離 + 外部 Web Worker + `scheduler.yield()` |
| **CSS 設計・テーマ** | `@layer` 採用もグローバル `*` リセット残存、`light-dark()` 単体利用、`forced-colors` 0 件 | 7 層 `@layer`、`:where(...)` リセット、Tier1/Tier2 トークン、`light-dark()` + メディアクエリ併用、`forced-colors` 2 箇所 |
| **ダイアログ / Top Layer** | `e.target === dialog` 判定（ドラッグアウト誤閉鎖リスク）、`onclick` 2 箇所残存 | `closedby="any"` + `pointerdown`/`pointerup` 矩形判定、`popover="manual"` + `ariaNotify`、インラインイベント 0 件 |
| **DOM 操作・セキュリティ** | JS 内 `innerHTML` **23 箇所**、Blob Worker（`onerror` 後処理なし） | JS 内 `innerHTML` **4 箇所**、`replaceChildren()`・`moveBefore` 活用 |
| **確認された実装上の課題** | IME 確定 `Enter` 誤送信、`.split-text` と方言切替の `aria-label` 不整合、非対応環境で `.reveal-on-scroll` が透明化 など | CSS `display: grid` による `[hidden]` 上書き（フィルタ不能）、ホバーカード展開中の `view-transition-name` 重複、`focusgroup` フォールバック時の ARIA ロール欠落 など |

> プラグイン有効版（`use_mwg`）は Modern Web Guidance の最新パターン（CSS Cascade、Top Layer、View Transitions、アクセシビリティ配慮、Web Worker 分離）を広範に取り入れていますが、高度機能同士の噛み合わせによる実害バグも含まれているため、双方の具体的な弱点は [report.md](./report.md) で切り分けて整理しています。

---

## ローカルでの動作確認方法

`use_mwg/` は Native ES Modules（`<script type="module">`）および外部 Web Worker（`worker-sim.js`, `stream-worker.js`）を使用しているため、`file://` プロトコルで直接 HTML を開くと CORS 制約により正しく動作しません。確認の際はリポジトリルートからローカル HTTP サーバーを起動してください。

### Python を使う場合

```bash
python -m http.server 8000
```

### Node.js（`serve`）を使う場合

```bash
npx serve .
```

サーバー起動後、ブラウザでそれぞれのパスを開いて比較できます（ポート番号はご利用環境に合わせて読み替えてください）。

* 無効版: `http://localhost:8000/not_use_mwg/`
* 有効版: `http://localhost:8000/use_mwg/`

---

## Modern Web Guidance CLI による検証

`modern-web-guidance` CLI の `legacy-scan` を実行することで、両ディレクトリに対する決定論的ルールの検出結果を再確認できます（全 218 ガイド中の 38 ガイド・52 ルールが対象）。

```bash
# Linux / macOS
npx -y modern-web-guidance@latest legacy-scan ./not_use_mwg
npx -y modern-web-guidance@latest legacy-scan ./use_mwg

# Windows PowerShell
npx.cmd -y modern-web-guidance@latest legacy-scan .\not_use_mwg
npx.cmd -y modern-web-guidance@latest legacy-scan .\use_mwg
```

---

## 関連ドキュメント

* **[report.md](./report.md)** — `not_use_mwg` と `use_mwg` の全 43 ファイルおよび MWG 52 ガイドとの突合に基づく詳細比較レポート・改善アクション一覧
