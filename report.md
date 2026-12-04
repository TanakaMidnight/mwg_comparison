# `not_use_mwg` vs `use_mwg` 技術比較レポート

> テキスト・コピー文言の差異を除外し、**Modern Web Guidance (MWG)** への準拠度、**堅牢性（エッジケース・フォールバック・ブラウザ互換性・潜在バグ）**、および **最新のコーディングスタイル（HTML / CSS / JS / アクセシビリティ / パフォーマンス / セキュリティ）** の観点から両コードベースを比較した結果をまとめます。

---

## 1. エグゼクティブサマリー

| 項目                                                       | `not_use_mwg`                                                                                                                                                                                                | `use_mwg`                                                                                                                                                                                              |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **ファイル構成**                                           | 全 21 ファイル / 合計 248,900 bytes                                                                                                                                                                          | 全 22 ファイル / 合計 324,081 bytes                                                                                                                                                                    |
| **HTML ページ数**                                          | 10 ページ                                                                                                                                                                                                    | 10 ページ                                                                                                                                                                                              |
| **MWG `legacy-scan` 検出数**<br>（52ルール・38ガイド対象） | **10 件**（すべて真陽性）                                                                                                                                                                                    | **1 件**（真陽性・軽微）                                                                                                                                                                               |
| **全体アーキテクチャ**                                     | 古典的 `<script defer>` + IIFE によるグローバル名前空間汚染（`window.TanakaApp` 等）+ Light DOM Custom Elements の `innerHTML` 展開                                                                          | Native ES Modules + `@layer` 7層 CSS + `blocking="render"` / `speculationrules` + `ElementInternals` Custom Elements + 外部 Web Worker                                                                 |
| **総合評価**                                               | `@layer` / `@view-transition` / `:has()` / `:user-invalid` 等の一部モダン機能を取り入れているが、ダイアログ誤爆、IME 未対応、グローバル `*` リセット、非表示フォールバック等の基礎的なアンチパターンが残存。 | Modern Web Guidance の中核パターンを広範かつ高度に実装している。一方で、CSS Cascade と `[hidden]` の競合や `view-transition-name` 重複など、高度な機能同士の噛み合わせに起因する実害バグが確認された。 |

> **機械検証（`legacy-scan`）に関する注記**: `modern-web-guidance` CLI（`npx.cmd -y modern-web-guidance@latest legacy-scan`）の決定論的ルールは全 218 ガイド中の 38 ガイド（約 20%）のみを対象としています。そのため本レポートでは、全ファイルのコード精読および関連 MWG ガイド全文との突合による定性・定量評価を組み合わせています。

---

## 2. 比較サマリーマトリクス

| 評価軸                      | `not_use_mwg`                                                                                                                                                      | `use_mwg`                                                                                                                                                                                                                                 | 優位・特記事項                                                                                                                                       |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **HTML / セマンティクス**   | Custom Element でヘッダー/フッターを JS 注入。インライン `onclick` が 2 箇所残存。ダイアログ見出しに `<strong>` 使用。                                             | 各ページに静的セマンティック HTML + `.skip-link` を記述。インラインイベントハンドラ 0 件。                                                                                                                                                | **`use_mwg`**<br>初期描画とアクセシビリティ面で明確に優位。ただし両者とも `<meta name="text-scale">` 未対応。                                        |
| **CSS アーキテクチャ**      | 2 ファイル構成（`main.css`, `pages.css`）。グローバル `*` リセット、`clip: rect(0, 0, 0, 0)`、`light-dark()` 単体利用（フォールバックなし）。                      | 5 ファイル構成（`@layer reset, tokens, base, layout, components, animations, utilities`）。`:where(...)` 限定リセット、Tier1/Tier2 トークン、`light-dark()` + メディアクエリ併用、`@function`・`forced-colors`・`prefers-contrast` 対応。 | **`use_mwg`**<br>詳細度制御・テーマ設計・高コントラスト対応が体系的。ただし `.subgrid-card { display: grid }` 等が `[hidden]` を上書きする問題あり。 |
| **JavaScript / API**        | IIFE + グローバル公開。手動クリック監視・`innerHTML` 多用（23箇所）。Blob Web Worker（`file://` 互換）。                                                           | ES Modules 分割設計。`ElementInternals` / `:state(complete)`、`moveBefore`、Invoker Commands / `closedby` フォールバック、`popover="manual"` + `ariaNotify`、`scheduler.yield()`。`innerHTML` は 4 箇所。                                 | **`use_mwg`**<br>宣言的・標準 API 優先とバニラ JS フォールバックの両立が洗練されている。                                                             |
| **ダイアログ / Top Layer**  | `e.target === dialog` による背景クリック判定、命令的クローズボタン監視が複数箇所に存在。                                                                           | `closedby="any"` + `pointerdown`/`pointerup` 矩形判定フォールバック。Firefox 向け `canTransitionDisplay()` 検出、`overscroll-behavior: contain`。                                                                                         | **`use_mwg`**<br>ドラッグアウト誤爆の防止まで実装。                                                                                                  |
| **アクセシビリティ (WCAG)** | IME 変換確定 `Enter` で誤送信（2 箇所）。`:focus { outline: none }` や透明ラジオによるフォーカス消失。`aria-label` のない SVG ボタン。                             | `:focus-visible` 3px アウトライン、46px/48px タッチターゲット、`prefers-reduced-motion` 動的監視、遅延 `aria-describedby` + live region 通知、`beforematch` 検索。                                                                        | **`use_mwg`**<br>ただし `focusgroup` 非対応ブラウザ向けフォールバックで ARIA `role` が欠落し、一時停止トグルに `aria-pressed` がない。               |
| **堅牢性 / バグ耐性**       | 固定ブレークポイント、小数 DPR での Canvas 不整合、`.split-text` 後の方言切替による古い `aria-label` 残留、非対応環境で `.reveal-on-scroll` が透明のまま残る問題。 | `ResizeObserver` 計測型ナビ、Worker 分離、`contentvisibilityautostatechange` + `IntersectionObserver` フォールバック。**しかし `[hidden]` 無効化・遷移名重複等の実バグを内包**。                                                          | **一長一短（設計は `use_mwg` が圧倒的だが結合バグの修正が必要）**                                                                                    |

---

## 3. 機械検証（`legacy-scan`）と定量的コード指標の比較

### 3.1 `modern-web-guidance legacy-scan` 検出結果

38 ガイド・52 決定論的ルールによるスキャン結果は以下の通りです。

#### `not_use_mwg`（全 21 ファイルスキャン / **10 件検出**）

| ルール ID                                           | 検出数 | 該当箇所                                                                                                                                                                                                                                                | 内容・問題点                                                                                                                                                  |
| --------------------------------------------------- | :----: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `declarative-dialog-popover-control/click-listener` |   4    | [not_use_mwg/js/core.js#L555](./not_use_mwg/js/core.js#L555), [#L588](./not_use_mwg/js/core.js#L588)<br>[not_use_mwg/js/pages/works-journal.js#L75](./not_use_mwg/js/pages/works-journal.js#L75), [#L300](./not_use_mwg/js/pages/works-journal.js#L300) | クローズボタンに命令的 `addEventListener("click", () => dialog.close())` を登録（`<form method="dialog">` や Invoker Commands 未使用）。                      |
| `dialog`                                            |   4    | [not_use_mwg/js/core.js#L510](./not_use_mwg/js/core.js#L510), [#L585](./not_use_mwg/js/core.js#L585)<br>[not_use_mwg/js/pages/works-journal.js#L76](./not_use_mwg/js/pages/works-journal.js#L76), [#L301](./not_use_mwg/js/pages/works-journal.js#L301) | `dialog.addEventListener("click", (e) => { if (e.target === dialog) dialog.close(); })` を使用しており、`closedby="any"` 非利用かつドラッグ操作で誤閉鎖する。 |
| `ime-safe-enter-submit`                             |   1    | [not_use_mwg/js/core.js#L675](./not_use_mwg/js/core.js#L675)                                                                                                                                                                                            | コマンドパレット検索入力 `#cmd-search-input` で `e.isComposing` を確認せず `if (e.key === "Enter")` で決定処理を実行。                                        |
| `js/replace-children-innerhtml`                     |   1    | [not_use_mwg/js/pages/terminal.js#L95](./not_use_mwg/js/pages/terminal.js#L95)                                                                                                                                                                          | 子要素のクリアに `output.replaceChildren()` ではなく `output.innerHTML = ""` を使用。                                                                         |

#### `use_mwg`（全 22 ファイルスキャン / **1 件検出**）

| ルール ID                  | 検出数 | 該当箇所                                                         | 内容・問題点                                                                                                                                                          |
| -------------------------- | :----: | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `js/copying-array-methods` |   1    | [use_mwg/js/components.js#L404](./use_mwg/js/components.js#L404) | [L391](./use_mwg/js/components.js#L391) で `Array.from(...)` 生成済みの配列 `cards` を `[...cards].sort(...)` しており、最新の `cards.toSorted(...)` を直接利用可能。 |

### 3.2 定量的パターン比較（コード検索による実測値）

| 検証項目                          | `not_use_mwg` | `use_mwg`  | 備考・該当箇所                                                                                                                                                                                                                                  |
| --------------------------------- | :-----------: | :--------: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| HTML インラインイベント（`on*=`） |  **2 箇所**   | **0 箇所** | `not_use_mwg`: [index.html#L189](./not_use_mwg/index.html#L189), [contact.html#L109](./not_use_mwg/contact.html#L109) で `onclick="window.TanakaApp.openOhenroModal()"` を使用。                                                                |
| CSS グローバル `*` リセット       |  **2 箇所**   | **0 箇所** | `not_use_mwg`: [main.css#L42](./not_use_mwg/css/main.css#L42)（`box-sizing`）, [#L1080](./not_use_mwg/css/main.css#L1080)（`0.01ms !important`）。`use_mwg` は [base.css](./use_mwg/css/base.css) で `:where(...)` スコープ限定リセットを採用。 |
| 非推奨 `clip: rect(0, 0, 0, 0)`   |  **1 箇所**   | **0 箇所** | `not_use_mwg`: [main.css#L1141](./not_use_mwg/css/main.css#L1141)。`use_mwg` は [base.css#L109](./use_mwg/css/base.css#L109) で `clip-path: inset(50%)` を使用。                                                                                |
| JS 内の `innerHTML` 使用箇所      |  **23 箇所**  | **4 箇所** | `use_mwg` は [core.js#L685](./use_mwg/js/core.js#L685) および [components.js#L690](./use_mwg/js/components.js#L690), [#L831](./use_mwg/js/components.js#L831), [#L938](./use_mwg/js/components.js#L938) の 4 箇所に限定。                       |
| `forced-colors` メディアクエリ    |  **0 箇所**   | **2 箇所** | `use_mwg`: [layers.css#L239](./use_mwg/css/layers.css#L239), [layout.css#L317](./use_mwg/css/layout.css#L317) でシステムカラー強制環境に対応。                                                                                                  |
| `<meta name="text-scale">` 対応   |  **0 箇所**   | **0 箇所** | 両者とも MWG `respect-os-text-scale` のメタタグ未実装。                                                                                                                                                                                         |

---

## 4. 領域別詳細比較

### 4.1 HTML セマンティクス・構造・遷移最適化

- **`not_use_mwg`**:
  - `<tanaka-header>`・`<tanaka-pager>`・`<tanaka-footer>` といった Custom Elements で共通 UI を切り出していますが、[core.js](./not_use_mwg/js/core.js) 内で `this.innerHTML` によって DOM を後付け生成する設計のため、JS 実行前のレイアウト安定性や漸進的表示で不利です。
  - [projects.html](./not_use_mwg/projects.html) の `#project-detail-dialog` で見出し要素ではなく `<strong>` をタイトルに使う箇所や、[terminal.html](./not_use_mwg/terminal.html) の `#terminal-input` に直接 `autofocus` を置く設計が見られます。
  - `speculationrules` は [index.html](./not_use_mwg/index.html) 内に 4 URL の静的リストとして記述されています。
- **`use_mwg`**:
  - 全ページに共通ヘッダー・`.skip-link`・`<main>` を静的 HTML として配置し、CSS と独立して意味構造が完結しています。
  - 次ページ読み込みとクロスドキュメント遷移の最適化として、`document` ルールに基づく `speculationrules`、`<link rel="expect">`、および遷移制御スクリプト [transition-setup.js](./use_mwg/js/transition-setup.js) への `async blocking="render"` 指定を実装し、MWG（`improve-next-page-load-performance` / `cross-document-transitions`）に沿っています。

### 4.2 CSS アーキテクチャ・最新仕様とフォールバック

- **カスケード設計・トークン・カラー**:
  - `not_use_mwg` は [main.css](./not_use_mwg/css/main.css) で `@layer` と `@property` を使いつつ、グローバルな `*` ボックスサイジングリセット（[main.css#L42](./not_use_mwg/css/main.css#L42)）や、`@supports`/メディアクエリによるフォールバックを伴わない `light-dark()` 単体利用を行っています。また `--border-subtle` に `color-mix(in oklch, var(--text-primary) 12%, transparent)`（[main.css#L148](./not_use_mwg/css/main.css#L148), [#L640](./not_use_mwg/css/main.css#L640)）を用いており、透過色混色の影響を受けます。
  - `use_mwg` は [layers.css](./use_mwg/css/layers.css) で `@layer reset, tokens, base, layout, components, animations, utilities` の 7 層を定義し、要素限定 `:where(...)` リセット（[base.css](./use_mwg/css/base.css)）、`@function`、Tier1/Tier2 デザイントークン、`prefers-color-scheme` + `light-dark()` の段階的フォールバック、`:root` `color-scheme` と `:has(> head > meta...)` 連携、`pre`/`code.code-chip` への `color-scheme: only dark` 固定（`component-specific-light-dark-theme` 準拠）、`scrollbar-color` + `@supports not` WebKit フォールバックを備えています。
- **モダンレイアウト・コンポーネント CSS**:
  - `not_use_mwg` も [pages.css](./not_use_mwg/css/pages.css) で `:has()` ラジオフィルタ、`.modern-accordion`（`interpolate-size`・`::details-content`）、`:user-invalid`/`:user-valid` 境界線を取り入れています。
  - `use_mwg` はそれに加え、[layout.css](./use_mwg/css/layout.css) の `subgrid-card`・`content-visibility: auto` 遅延セクション・Top Layer 入退場アニメーション・Anchor Positioning + フォールバック、[components.css](./use_mwg/css/components.css) の `corner-shape: squircle`・`appearance: base-select`（`.brand-select`）・`scroll-state(snapped: x)`（`.snap-carousel`）・[base.css](./use_mwg/css/base.css) の `@container style(--icon-start/end)` CSS アイコンエンジン（WebKit バグ `#301609` 対策含む）まで網羅しています。
- **モーション・ビュー遷移 CSS**:
  - `not_use_mwg` は [main.css#L1080](./not_use_mwg/css/main.css#L1080) で `prefers-reduced-motion` 時に全要素へ `0.01ms !important` を適用する強制リセットを行っており、ステート遷移の破綻や不要な負担を招きやすい実装です。
  - `use_mwg` は [animations.css](./use_mwg/css/animations.css) で `active-view-transition-type(forward/backward)`、ホバーカード起点モーフ（`--hovercard-shell` / `--case-title`）、`.sortable-project { view-transition-name: match-element; }`、`sibling-index()` + `nth-child` フォールバック、`timeline-scope` スクロールテリング、`view(inline)` カルーセルを実装し、さらに非対応環境向けには [scroll-fallback.js](./use_mwg/js/scroll-fallback.js) で `!CSS.supports(...) && !prefersReduced` 条件のフォールバックを用意しています。

### 4.3 JavaScript 設計・最新 Web API の活用

- **モジュール性と状態管理**:
  - `not_use_mwg` は IIFE（[core.js](./not_use_mwg/js/core.js), [visual-engine.js](./not_use_mwg/js/visual-engine.js), [audio-engine.js](./not_use_mwg/js/audio-engine.js)）とページ別スクリプトに分けつつもグローバルオブジェクトへ依存しています。
  - `use_mwg` は ES Modules により責務（基盤 `core.js`、UI コンポーネント `components.js`、WebGL/Audio/Lab `lab-audio-canvas.js`、フォールバック `scroll-fallback.js`、遷移設定 `transition-setup.js`）を明確に分離し、グローバル汚染を排しています。またテーマコントローラ `initThemeController()` は 3 状態（`system` / `light` / `dark` 等）を `storage` イベントでタブ間同期します。
- **ナビゲーションと DOM 操作の最新 API**:
  - `not_use_mwg` は固定ブレークポイント（`1080px` / `700px` / `920px`）によるレイアウト切替です。
  - `use_mwg` は [core.js](./use_mwg/js/core.js) の `initResponsiveNavbar()` にて `ResizeObserver` + `rAF` による実測駆動レスポンシブナビ（MWG `navbar` 準拠）を採用し、単一 `<nav>` 構造を維持しています。
  - プロジェクトの動的並び替え（[components.js](./use_mwg/js/components.js) `initDynamicProjectSort()`）では `moveBefore` と `grid.startViewTransition` を組み合わせ、DOM 状態を失わずに並び替える MWG パターン（`dynamic-sort`, `move-dom-element-without-losing-state`）を実装しています。
  - Custom Elements（`TanakaPilgrimageElement`, `TanakaTelemetryElement`）は `ElementInternals`・カスタム状態擬似クラス `:state(complete)`・`connectedMoveCallback` を使い、CSS 側（[base.css](./use_mwg/css/base.css)）に `:not(:defined)` の 2 秒フェイルオープン表示を用意しています。

### 4.4 UI コンポーネント実装

- **Dialog / Popover / Toast / Tooltip**:
  - `not_use_mwg`: ダイアログ開閉のクリックリスナー・雑な `e.target === dialog` ライトディスミス判定（`legacy-scan` で 8 件指摘）。
  - `use_mwg`: `closedby="any"` + `pointerdown`/`pointerup` 座標判定フォールバック、Firefox の Top Layer トランジション非互換を検出する `canTransitionDisplay()` プローブ、バニラ Invoker Commands フォールバック、`popover="manual"` + `ariaNotify`（live region フォールバック付き）によるモーダル遅延対応・フォーカス一時停止復元付きトースト（`createToastManager()`）、`interestfor` + `beforetoggle` `"hint"->"auto"` + `initInterestInvokerFallback()` によるツールチップ/ホバーカードを実装しています。
- **Form / Validation / Accordion / Tabs**:
  - `not_use_mwg`: [contact.js](./not_use_mwg/js/pages/contact.js) で即時 `reportValidity()` に依存し、[pages.css](./not_use_mwg/css/pages.css) で `:user-invalid`/`:user-valid` 装飾を行います。
  - `use_mwg`: [components.js](./use_mwg/js/components.js) の `initAccessibleForms()` で `WeakMap` を用いた編集後バリデーション（`validate-input-after-interaction`）、`aria-invalid`、遅延 `aria-describedby`、500ms polite announcer 通知（`accessible-error-announcement`）を体系的に実装しています。タブ（`initTabs()`）は `focusgroup` と `beforematch` によるページ内検索展開にも対応しています。

### 4.5 アクセシビリティ（WCAG / ARIA / 入力安全性）

- **`not_use_mwg` の問題点**:
  1. **IME 誤送信**: [core.js#L675](./not_use_mwg/js/core.js#L675)（コマンドパレット）および [terminal.js#L141-L144](./not_use_mwg/js/pages/terminal.js#L141-L144)（ターミナル）で `e.isComposing` 等の IME 判定がなく、日本語入力の変換確定 `Enter` で即実行されます。
  2. **フォーカス可視性の喪失**: [pages.css](./not_use_mwg/css/pages.css) の `:focus { outline: none }` や `.filter-chip input`（[pages.css#L312-L316](./not_use_mwg/css/pages.css#L312-L316)）の `position: absolute; opacity: 0; pointer-events: none;` によりキーボード操作時のフォーカスが視認できません。
  3. **ラベル欠如と読み上げ破綻**: [case-study.html](./not_use_mwg/case-study.html) の SVG `.arch-node` に `tabindex="0" role="button"` を付けながら `aria-label` がなく、また `.split-text` と方言切替が干渉して古い `aria-label` が残ります。
  4. **高コントラスト・タイポグラフィ対応不足**: `forced-colors` 対応が 0 件、`.sr-only` に古い `clip: rect(0, 0, 0, 0)` を使用。
- **`use_mwg` の到達点と残課題**:
  - `:focus-visible` 3px アウトライン、46px/48px タッチターゲット、`clamp()` 倍率上限（2.5x 以下）の流体タイポ、`forced-colors: active` / `prefers-contrast: more` 対応、`prefers-reduced-motion` の動的イベント監視、スキップリンクを実装しています。
  - 一方で、後述する `focusgroup` フォールバックの ARIA ロール欠落、一時停止トグルの `aria-pressed` 欠落、`<meta name="text-scale" content="scale">` 未設定という課題が残っています。

### 4.6 パフォーマンス・バックグラウンド処理・セキュリティ

- **パフォーマンス**:
  - `not_use_mwg`: [core.js](./not_use_mwg/js/core.js) のグローバル `pointermove` で毎回 `getBoundingClientRect()` を呼びレイアウトスラッシングを起こし、無条件 `rAF` FPS ループを実行しています。[visual-engine.js](./not_use_mwg/js/visual-engine.js) も `prefers-reduced-motion` やオフスクリーン時の停止制御を持たず `window` の `resize` に依存しています。[lab.js#L165-L177](./not_use_mwg/js/pages/lab.js#L165-L177) の Blob Worker ×4 は `onerror` 時の終了・URL 解放処理が欠けています。
  - `use_mwg`: [lab-audio-canvas.js](./use_mwg/js/lab-audio-canvas.js) で `contentvisibilityautostatechange` と `IntersectionObserver` フォールバックによるオフスクリーン自動一時停止、明示的な一時停止トグル、Web Audio の自動再生回避＋独立ゲインを実装しています。重い処理は外部 Web Worker（[worker-sim.js](./use_mwg/js/worker-sim.js), [stream-worker.js](./use_mwg/js/stream-worker.js)）と `scheduler.yield()`（`setTimeout` フォールバック付き）でメインスレッドをブロックしない設計です。
- **セキュリティ（DOM 注入・CSP 親和性）**:
  - `not_use_mwg` はインライン `onclick`（2 箇所）および JS 内 `innerHTML` 23 箇所（[works-journal.js](./not_use_mwg/js/pages/works-journal.js) の記事 HTML 注入や `core.js` のコンポーネント生成等）を抱え、CSP `script-src` 厳格化や Trusted Types 移行への障壁が高い状態です。
  - `use_mwg` はインラインイベント 0 件、JS 内 `innerHTML` を 4 箇所まで削減し、`replaceChildren()` や DOM API ベースへ大きく寄せています（ただし Trusted Types ポリシー自体は未導入）。

---

## 5. 堅牢性（Robustness）と実コードで確認されたバグ・課題

### 5.1 `not_use_mwg` の主要な堅牢性課題・バグ

1. **ダイアログのドラッグ操作による誤閉鎖**:
   [core.js#L510](./not_use_mwg/js/core.js#L510), [#L585](./not_use_mwg/js/core.js#L585) および [works-journal.js#L76](./not_use_mwg/js/pages/works-journal.js#L76), [#L301](./not_use_mwg/js/pages/works-journal.js#L301) が `if (e.target === dialog) dialog.close();` を使用しているため、ダイアログ内のテキスト選択等でマウスを枠外へドラッグして離すと `dialog` 要素自身の `click` が発火し、意図せずダイアログが閉じます。
2. **IME 変換確定時の Enter 誤発火（2 箇所）**:
   [core.js#L675](./not_use_mwg/js/core.js#L675) および [terminal.js#L141-L144](./not_use_mwg/js/pages/terminal.js#L141-L144) で `e.isComposing` 等の IME 変換中チェックが欠落しています。
3. **`.split-text` と方言切替（`applyDialect`）の競合による `aria-label` 不整合**:
   [core.js#L257-L262](./not_use_mwg/js/core.js#L257-L262) の `applyDialect` は `el.textContent` を直接更新する一方、[core.js#L733-L740](./not_use_mwg/js/core.js#L733-L740) の `.split-text` 処理は `el.setAttribute("aria-label", text)` を設定したうえで子要素を `<span class="split-char" aria-hidden="true">` に書き換えます。両者が同一要素へ作用した場合、切り替え後に `aria-label` が古い文言のまま残る・文字分割スパンが上書き消滅する不整合が発生します。
4. **小数 DPR 環境における Canvas サイズ比較バグ**:
   [home-about-skills.js#L180-L185](./not_use_mwg/js/pages/home-about-skills.js#L180-L185) が `if (canvas.width !== size * dpr)` で比較していますが、HTMLCanvasElement の `width` は整数に丸められる（切り捨て）ため、拡大率 125% や 150% 等の小数 `dpr` 環境では `canvas.width`（整数）と `size * dpr`（浮動小数）が一致せず判定が不安定になります（`use_mwg` の [lab-audio-canvas.js](./use_mwg/js/lab-audio-canvas.js) では `Math.round(width * dpr)` で丸めて回避しています）。
5. **スクロール連動アニメーション非対応時の透明化リスク**:
   [main.css#L1046-L1060](./not_use_mwg/css/main.css#L1046-L1060) が `@supports (animation-timeline: view())` で `animation-range` を条件に含めず、かつ `@supports not (animation-timeline: view())` ブロックで `.reveal-on-scroll` に `opacity: 0` を指定しているため、非対応ブラウザや JS 未実行時に要素が見えないまま固定される危険があります。
6. **Blob Worker のエラー時リーク**:
   [lab.js#L165-L177](./not_use_mwg/js/pages/lab.js#L165-L177) の Worker 生成で `onerror` 時の `terminate()` / クリーンアップ処理がありません。

---

### 5.2 `use_mwg` の主要な堅牢性課題・バグ

`use_mwg` は全体的に設計品質が高い反面、最新仕様同士の組み合わせやフォールバック分岐に**実動作へ影響するバグ**が確認されました。

1. **【重大】CSS `display: grid` が `[hidden]` 属性を上書きし、プロジェクト・記事フィルタリングが機能しない**:
   - **場所**: [use_mwg/css/layout.css#L465-L467](./use_mwg/css/layout.css#L465-L467)（`.subgrid-card { display: grid; }`）、[use_mwg/projects.html#L136](./use_mwg/projects.html#L136)、[use_mwg/js/components.js#L418](./use_mwg/js/components.js#L418)（`card.hidden = !matchesCat;`）
   - **場所（記事一覧）**: [use_mwg/articles.html#L127](./use_mwg/articles.html#L127)（インライン `style="display:grid;..."`）、[use_mwg/js/components.js#L915](./use_mwg/js/components.js#L915)（`item.hidden = !hit;`）
   - **原因**: CSS カスケード上、作者スタイルの `@layer layout { .subgrid-card { display: grid } }` やインライン `style="display:grid"` は UA スタイルシートの `[hidden] { display: none }` より強く適用されます。[use_mwg/css/base.css](./use_mwg/css/base.css) に `[hidden]:not([hidden="until-found"]) { display: none !important; }` のような保護ルールが存在しないため、JS が `hidden = true` を設定しても該当カードが表示されたまま残ります。
2. **【高】ホバーカード展開中のページ遷移で `view-transition-name: --case-title` が重複し View Transition がスキップされる**:
   - **場所**: [use_mwg/css/animations.css#L78-L86](./use_mwg/css/animations.css#L78-L86)（開いているホバーカード内 `.hovercard-title` に `view-transition-name: --case-title`）、[use_mwg/js/transition-setup.js#L71-L76](./use_mwg/js/transition-setup.js#L71-L76)（`pageswap` 時にリンク元カードの `[data-morph-title]` へ動的に `cardTitle.style.viewTransitionName = '--case-title'` を付与）
   - **原因**: ホバーカードを開いた状態で対象ページへのリンクをクリックすると、送信元ページ上に同一の `view-transition-name: --case-title` を持つ要素が同時に 2 つ存在してしまい、MWG（`consistent-cross-document-transitions`）の規定通りビュー遷移全体がスキップされます。また `pageswap` で設定したインライン `viewTransitionName` をクリーンアップしていないため、bfcache 復元時にもスタイルが残留するおそれがあります。
3. **【高】`focusgroup` 非対応環境（Firefox / Safari 等）向けフォールバックで ARIA ロールが欠落**:
   - **場所**: [use_mwg/about.html#L146-L150](./use_mwg/about.html#L146-L150)（`focusgroup="tablist nomemory"` に依存し `role="tablist"`/`role="tab"` の明示なし）、[use_mwg/js/components.js#L218](./use_mwg/js/components.js#L218), [#L280](./use_mwg/js/components.js#L280)
   - **原因**: `supportsFocusGroup` が偽となるブラウザでは矢印キー制御のみを補っており、`role="tablist"` / `role="tab"` の補完やポリフィル読み込みが行われないため、支援技術にタブリストとして認識されません。
4. **【中】CSS アイコンエンジンの `@supports` 条件とマークアップの不整合**:
   - **場所**: [use_mwg/css/base.css#L258-L273](./use_mwg/css/base.css#L258-L273)、[use_mwg/index.html#L131](./use_mwg/index.html#L131), [#L161](./use_mwg/index.html#L161)
   - **原因**: 3 重のギャップがあります。(a) フォールバックが `.icon-start` クラスを対象としているのに HTML 側はインライン `style="--icon-start: ..."` / `--icon-end` のみを指定しクラスを持たない、(b) `--icon-end` 側のフォールバックが未定義、(c) `container-type: normal` に対応しつつ `@container style(...)` に非対応の環境では `@supports not (container-type: normal)` が偽となりフォールバック自体が発動しません。
5. **【中】ファーストビュー（Above-the-fold）に対する `content-visibility: auto` の適用**:
   - **場所**: [use_mwg/index.html#L195](./use_mwg/index.html#L195)（`#hero` 内の Canvas カード）
   - **原因**: `contentvisibilityautostatechange` による自動停止を駆動する意図で `#hero` 内に `content-visibility:auto` を設定していますが、MWG（`defer-rendering-heavy-content`）は初期表示領域への `content-visibility: auto` 適用を避けるよう推奨しています。初期レンダリング遅延や余計なオフスクリーン判定を招く要因になります（ファーストビュー要素の不可視ポーズには `IntersectionObserver` のみで十分です）。
6. **【低〜中】その他のエッジケース・細部**:
   - **`:popover-open` 例外リスク**: [core.js#L246](./use_mwg/js/core.js#L246), [#L323](./use_mwg/js/core.js#L323), [#L443](./use_mwg/js/core.js#L443) および [components.js#L76](./use_mwg/js/components.js#L76), [#L154](./use_mwg/js/components.js#L154), [#L203](./use_mwg/js/components.js#L203) で `.matches(':popover-open')` を呼んでいますが、`@oddbird/popover-polyfill` 等のポリフィルがない非対応ブラウザでは `SyntaxError` を投げる可能性があります。
   - **`startViewTransition` の Promise 処理**: [components.js#L436-L439](./use_mwg/js/components.js#L436-L439) で `grid.startViewTransition(...)` の `.ready.catch(() => {})` が未記載です（MWG `scoped-component-transitions` 推奨）。
   - **タスク分割基準**: [worker-sim.js#L43](./use_mwg/js/worker-sim.js#L43) が時間（例: 50ms 予算）ではなく固定 `15000` イテレーション単位で `yield` しているため、端末性能によりタスク長がばらつきます（MWG `break-up-long-tasks`）。
   - **細かな UI 同期漏れ**: [lab-audio-canvas.js#L50](./use_mwg/js/lab-audio-canvas.js#L50) で停止中や `prefers-reduced-motion` 下にテーマ変更された際の静止フレーム再描画が抜けています。また [lab-audio-canvas.js](./use_mwg/js/lab-audio-canvas.js) の WCAG 2.2.2 一時停止トグルに `aria-pressed` が付いておらず、[core.js#L371](./use_mwg/js/core.js#L371) の `ResizeObserver` は `.site-header` のみを監視し `#site-menu` を直接監視していません。

---

## 6. 優先度別の改善アクション提案

### `use_mwg` 向けの優先修正項目

1. **最優先（バグ修正）**:
   - [base.css](./use_mwg/css/base.css) に `[hidden]:not([hidden="until-found"]) { display: none !important; }` を追加し、[articles.html#L127](./use_mwg/articles.html#L127) のインライン `display:grid` 運用も見直す（`[hidden]` によるフィルタ復旧）。
   - [transition-setup.js#L71-L76](./use_mwg/js/transition-setup.js#L71-L76) でホバーカードが開いている場合（`document.querySelector('[popover].hovercard:popover-open')` 等）はカード側へ `--case-title` を付与しないよう排他制御し、遷移前後の `pagehide` / `finally` でインライン `viewTransitionName` を必ずリセットする。
2. **高優先（フォールバック・アクセシビリティ）**:
   - [about.html#L146-L150](./use_mwg/about.html#L146-L150) または [components.js#L218](./use_mwg/js/components.js#L218) で、少なくとも `focusgroup` 非対応ブラウザの初期化時に `role="tablist"` / `role="tab"` を付与（または両環境に明示ロールを付与）する。
   - [base.css#L258-L273](./use_mwg/css/base.css#L258-L273) のアイコンフォールバック設計を、HTML 側の実際の属性指定（`--icon-start` / `--icon-end`）および `@container style(...)` 非対応ブラウザの実態に合わせて整合させる（両方向のフォールバックおよびクラス・機能判定の統一）。
3. **中〜低優先（MWG 完全準拠）**:
   - [index.html#L195](./use_mwg/index.html#L195) の `#hero` Canvas から `content-visibility: auto` を外し、オフスクリーン停止は `IntersectionObserver` に一本化する。
   - [components.js#L404](./use_mwg/js/components.js#L404) の `[...cards].sort(...)` を `cards.toSorted(...)` へ置換し（`legacy-scan` 検出 0 件化）、`startViewTransition` に `.ready.catch(() => {})` を添える。
   - 各 HTML `<head>` へ `<meta name="text-scale" content="scale">` を追加する。

### `not_use_mwg` 向けの優先修正項目

1. **最優先（バグ・IME・ダイアログ）**:
   - [core.js#L675](./not_use_mwg/js/core.js#L675) と [terminal.js#L141-L144](./not_use_mwg/js/pages/terminal.js#L141-L144) に `e.isComposing` 等の IME 変換中判定を追加し、変換確定 `Enter` での誤送信を防ぐ。
   - ダイアログの `e.target === dialog`（[core.js#L510](./not_use_mwg/js/core.js#L510), [#L585](./not_use_mwg/js/core.js#L585), [works-journal.js#L76](./not_use_mwg/js/pages/works-journal.js#L76), [#L301](./not_use_mwg/js/pages/works-journal.js#L301)）およびクローズボタン手動リスナーを `closedby="any"` / `<form method="dialog">` / Invoker Commands（＋必要なフォールバック）へ置き換える。
   - [main.css#L1046-L1060](./not_use_mwg/css/main.css#L1046-L1060) の `@supports not (animation-timeline: view()) { .reveal-on-scroll { opacity: 0; } }` を削除し、フォールバックで初期状態が透明にならないようにする。
2. **高優先（アクセシビリティ・堅牢性）**:
   - [core.js#L257-L262](./not_use_mwg/js/core.js#L257-L262) と [#L733-L740](./not_use_mwg/js/core.js#L733-L740) の方言切替・`.split-text` の整合を取り、`aria-label` と分割テキストを同期させる。
   - [pages.css#L312-L316](./not_use_mwg/css/pages.css#L312-L316) 等の `:focus { outline: none }` や透明入力のフォーカス不可状態を `:focus-visible` で修正し、[case-study.html](./not_use_mwg/case-study.html) の SVG `.arch-node` に適切な `aria-label` を付与する。
   - [home-about-skills.js#L180-L185](./not_use_mwg/js/pages/home-about-skills.js#L180-L185) の Canvas サイズを `Math.round(size * dpr)` に統一し、[lab.js#L165-L177](./not_use_mwg/js/pages/lab.js#L165-L177) の Blob Worker に `onerror` クリーンアップを追加する。
3. **中優先（モダン化・スタイル整備）**:
   - [terminal.js#L95](./not_use_mwg/js/pages/terminal.js#L95) を `output.replaceChildren()` へ変更し、[main.css#L1141](./not_use_mwg/css/main.css#L1141) の `.sr-only` を `clip-path: inset(50%)` へ更新、グローバル `*` リセットとインライン `onclick` を廃止する。

---

## 7. 参照した Modern Web Guidance ガイド（監査対象）

本比較評価にあたり、機械スキャン（`legacy-scan`）に加え以下の Modern Web Guidance 公式ガイドを参照して突合を行いました。

- **Core / Architecture**: `html`, `css`, `js`, `accessibility`, `security`, `motion`, `forms`
- **Layout / Nav / Components**: `navbar`, `tabs`, `accordion`, `branded-select-styling`, `icons`, `web-components`, `custom-elements`, `shadow-dom`, `reduce-style-repetition`, `search-hidden-content`
- **Top Layer / Overlays / Popovers**: `dialog`, `declarative-dialog-popover-control`, `light-dismiss-a-dialog`, `prevent-page-scroll-under-modal-dialog`, `animate-to-from-top-layer`, `hovercard`, `interest-triggered-tooltips`, `position-aware-tooltips`, `persistent-toast-notifications`
- **Theming / Typography / Color**: `dark-mode`, `dark-mode-toggle`, `component-specific-light-dark-theme`, `browser-ui-theming`, `color`, `typography`, `respect-os-text-scale`
- **Transitions / Scroll / Motion**: `cross-document-transitions`, `consistent-cross-document-transitions`, `directional-navigation-transitions`, `scoped-component-transitions`, `dynamic-sort`, `move-dom-element-without-losing-state`, `interactive-content-reveal`, `scrollytelling`, `parallax-scroll-effects`, `carousel-snap-highlights`, `scroll-progress-indicator`, `shrinking-header-on-scroll`, `visual-effects`
- **Input / Forms / Performance**: `ime-safe-enter-submit`, `accessible-error-announcement`, `validate-input-after-interaction`, `efficient-background-processing`, `break-up-long-tasks`, `improve-next-page-load-performance`, `defer-rendering-heavy-content`, `trusted-types`
