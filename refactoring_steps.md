# `refactoring_mwg/` モダン化リファクタリング手順書（Modern Web Guidance 活用ガイド）

このドキュメントは、[`refactoring_mwg/`](./refactoring_mwg/)（[`not_use_mwg/`](./not_use_mwg/) と同一の初期状態）に対して **Modern Web Guidance (`modern-web-guidance`)** プラグインを適用し、段階的にモダン化するための手順と Antigravity 用プロンプトをまとめたものです。

---

## 1. 基本方針と事前知識

### 1.1 なぜ「2段構え + フェーズ分割」で進めるのか
* **`legacy-scan` がカバーするのは約 20%**：`modern-web-guidance` の CLI コマンド `legacy-scan` は、決定論的ルールを持つ **38 ガイド** のみを自動検出します（全 269 機能 / 206 ユースケース・ガイドの一部）。
* **残り約 80% は `search` → `retrieve` が必須**：CSS アーキテクチャ、テーマ設計、アクセシビリティ、フォーム体験、パフォーマンス最適化、ES Modules 化、ビュー遷移などは、対象機能ごとにガイドを検索・取得して適用する必要があります。
* **一度に全部書き換えない**：全ファイルを 1 ターンで変更すると、CSS 詳細度や機能同士の噛み合わせバグが混入しやすくなります。**「計画 → 機械検出分の解消 → CSS/テーマ → A11y/フォーム → JS/性能 → 実機テスト」** の 6 ステップに分けて進めます。

### 1.2 スラッシュコマンド `/modern-web-guidance` の扱い
* `modern-web-guidance-plugin` には独自の専用スラッシュコマンド（例：`/mwg-scan` 等）はありませんが、Antigravity のスキル呼び出し仕様により **`/modern-web-guidance`** を先頭に付けて送信することで、そのターンで確実に `modern-web-guidance` スキルを起動できます。
* 補助として、Antigravity 標準コマンドの `/plan`（計画立案）、`/compact`（ステップ間のコンテキスト圧縮）、`/browser`（実機ブラウザ確認）を併用できます。

### 1.3 リポジトリ固有の制約（推奨ルール）
純粋に `refactoring_mwg/` と MWG 公式ガイドのみからリファクタリングを行うため、各プロンプトには以下の制約を含めています。
* **他ディレクトリの流用禁止**：同リポジトリ内の `use_mwg/` や比較レポート（`report.md`, `report_detail.md`）を参照・コピーしない。
* **ブラウザサポート方針**：Baseline Widely available 機能はフォールバック不要、Newly available / Limited availability 機能を採用する場合は外部ライブラリを使わない軽量なバニラ JS / CSS フォールバックを実装する。

---

## 2. 現状スキャン結果（ベースライン）

[`refactoring_mwg/`](./refactoring_mwg/) に対して `npx.cmd -y modern-web-guidance@latest legacy-scan ./refactoring_mwg` を実行した初期検出結果（**4 ガイド・10 件**）は以下の通りです。

| ガイド ID | 件数 | 該当箇所 | 主な内容 |
| --- | :---: | --- | --- |
| `declarative-dialog-popover-control` | 4 | [`js/core.js#L555`](./refactoring_mwg/js/core.js#L555), [`#L588`](./refactoring_mwg/js/core.js#L588)<br>[`js/pages/works-journal.js#L75`](./refactoring_mwg/js/pages/works-journal.js#L75), [`#L300`](./refactoring_mwg/js/pages/works-journal.js#L300) | クローズボタンへの手動 `click` リスナー（`dialog.close()` のみ） |
| `dialog` | 4 | [`js/core.js#L510`](./refactoring_mwg/js/core.js#L510), [`#L585`](./refactoring_mwg/js/core.js#L585)<br>[`js/pages/works-journal.js#L76`](./refactoring_mwg/js/pages/works-journal.js#L76), [`#L301`](./refactoring_mwg/js/pages/works-journal.js#L301) | `e.target === dialog` による背景クリック判定（ドラッグアウト誤閉鎖リスク） |
| `ime-safe-enter-submit` | 1 | [`js/core.js#L675`](./refactoring_mwg/js/core.js#L675) | IME 変換中チェックなしの `e.key === "Enter"` 判定 |
| `js` (`js/replace-children-innerhtml`) | 1 | [`js/pages/terminal.js#L95`](./refactoring_mwg/js/pages/terminal.js#L95) | `output.innerHTML = ""` による DOM クリア |

> ※ このほかにも、インライン `onclick`（[`index.html`](./refactoring_mwg/index.html), [`contact.html`](./refactoring_mwg/contact.html)）、[`js/pages/terminal.js`](./refactoring_mwg/js/pages/terminal.js) の IME 未対応、[`css/main.css`](./refactoring_mwg/css/main.css) のグローバル `*` リセット・`clip: rect(0, 0, 0, 0)`・非対応時透明化リスク、[`js/pages/home-about-skills.js`](./refactoring_mwg/js/pages/home-about-skills.js) の小数 DPR 判定など、`legacy-scan` では検出されない課題を Step 3〜5 で解消します。

---

## 3. ステップ別プロンプト（Antigravity 実行用）

チャット欄に以下を上から順番に貼り付けて実行してください（`/` を入力して `/modern-web-guidance` を補完選択した後に本文を続けても構いません）。

### Step 1：全体監査とモダン化計画の作成（編集なし）

* **目的**：現状の課題と参照すべき MWG ガイドを洗い出し、編集前に作業順序を合意する。
* **確認ポイント**：回答末尾に `### Modern Web Guidance` が出力されていること、コードが変更されていないこと。

```text
/modern-web-guidance refactoring_mwg/ を対象に、コード編集は行わずモダン化の監査レポートとフェーズ別の作業計画を作成してください。

制約条件:
- 調査対象は refactoring_mwg/ 配下のみとし、同リポジトリ内の use_mwg/ や report.md / report_detail.md は参照・流用しないでください。
- まず `npx.cmd -y modern-web-guidance@latest legacy-scan ./refactoring_mwg --json` を実行し、Keep/Drop 基準に沿って真陽性を整理してください。
- `legacy-scan` 対象外（約80%）の領域（CSS設計・テーマ・A11y・フォーム・パフォーマンス・ES Modules・遷移など）についても、refactoring_mwg/ の実コードを確認したうえで `modern-web-guidance` の search / retrieve で関連ガイドを特定してください。
- ブラウザサポート方針: Baseline Widely available はフォールバック不要、Newly available / Limited availability の機能を採用する場合は軽量なバニラ JS / CSS フォールバック（外部ライブラリ不使用）を設計に含めてください。
```

---

### Step 2：`legacy-scan` 検出項目の解消（ダイアログ・IME・DOM クリア）

* **目的**：`legacy-scan` で検出される 4 ガイド・10 件と、同種のインラインイベントを解消する。
* **主な対象**：[`js/core.js`](./refactoring_mwg/js/core.js), [`js/pages/works-journal.js`](./refactoring_mwg/js/pages/works-journal.js), [`js/pages/terminal.js`](./refactoring_mwg/js/pages/terminal.js), [`index.html`](./refactoring_mwg/index.html), [`contact.html`](./refactoring_mwg/contact.html), [`journal.html`](./refactoring_mwg/journal.html), [`projects.html`](./refactoring_mwg/projects.html)

```text
/modern-web-guidance Step 1 の計画に基づき、refactoring_mwg/ 内のダイアログ制御・IME入力・DOMクリア・インラインイベントをガイドに準拠させてください（use_mwg/ や report*.md は参照禁止）。

対象と方針:
1. ダイアログ（js/core.js, js/pages/works-journal.js, journal.html, projects.html 等）:
   - `e.target === dialog` による背景クリック判定を改め、ドラッグアウト誤閉鎖を防ぐ設計（closedby="any" + 必要なフォールバック）へ移行してください。
   - クローズボタンの手動 click リスナーは宣言的制御（`<form method="dialog">` や Invoker Commands + フォールバック）に置き換えてください。
2. IME 誤送信防止（js/core.js のコマンドパレット、js/pages/terminal.js の入力処理）:
   - 日本語 IME の変換確定 Enter で誤送信・誤実行されないようにしてください。
3. DOM クリアとインラインイベント（js/pages/terminal.js, index.html, contact.html）:
   - `output.innerHTML = ""` を `replaceChildren()` へ置換し、HTML 内のインライン `onclick` を廃止してください。

作業前に必ず search / retrieve で関連ガイドを取得し、修正後に `npx.cmd -y modern-web-guidance@latest legacy-scan ./refactoring_mwg` を再実行して結果を確認してください。
```

---

### Step 3：CSS アーキテクチャ・テーマ・高コントラスト・モーション改善

* **目的**：詳細度管理、テーマ互換性、高コントラスト環境、モーション安全性とフォールバックを整える。
* **主な対象**：[`css/main.css`](./refactoring_mwg/css/main.css), [`css/pages.css`](./refactoring_mwg/css/pages.css), 全 HTML の `<head>`

```text
/modern-web-guidance refactoring_mwg/ の CSS（css/main.css, css/pages.css）と全 HTML `<head>` のテーマ・モーション・表示制御をガイドに沿ってリファクタリングしてください（use_mwg/ や report*.md は参照禁止）。

確認・改善してほしい観点:
- @layer とリセット設計: グローバルな `*` セレクタによるリセットを見直し、詳細度や `[hidden]` 属性が作者スタイルで意図せず上書きされないようにしてください。
- カラー・テーマ・FOUC 防止: `color-scheme` メタタグや初期描画前テーマ反映、`light-dark()` のブラウザ互換フォールバック、`forced-colors` / `prefers-contrast` 対応、コードブロック等の固定配色を設計してください。
- スクロールバー・視覚補助: `.sr-only` の非推奨 `clip: rect(0, 0, 0, 0)` の刷新、スクロールバーのテーマ対応を含めてください。
- モーションとスクロール連動アニメーション: `@supports not (animation-timeline: view())` で `.reveal-on-scroll` が透明のまま固まるリスクを解消し、`prefers-reduced-motion: reduce` 時の全要素 `0.01ms !important` 強制上書きをより安全な設計へ見直してください。

必ず `css`, `dark-mode`, `color`, `motion`, `typography` 等の関連ガイドを search / retrieve で取得したうえで実装してください。
```

---

### Step 4：HTML セマンティクス・アクセシビリティ・フォーム検証

* **目的**：キーボード操作性、支援技術（ARIA）との整合、操作後バリデーション、Web Components の安定性を改善する。
* **主な対象**：全 HTML ページ, [`js/core.js`](./refactoring_mwg/js/core.js), [`js/pages/contact.js`](./refactoring_mwg/js/pages/contact.js), [`js/pages/home-about-skills.js`](./refactoring_mwg/js/pages/home-about-skills.js), [`css/pages.css`](./refactoring_mwg/css/pages.css)

```text
/modern-web-guidance refactoring_mwg/ の全 HTML ページおよび関連 JS（js/core.js, js/pages/contact.js, js/pages/home-about-skills.js 等）のアクセシビリティとフォームUXをガイドに沿って改善してください（use_mwg/ や report*.md は参照禁止）。

確認・改善してほしい観点:
- フォーカス可視性と操作性: `outline: none` の乱用や透明化された入力要素（例: フィルタチップ等）によるキーボードフォーカス消失を `:focus-visible` 等で修正し、スキップリンクやタッチターゲットも確認してください。
- ARIA と動的テキストの整合: SVG インタラクティブ要素やアイコンボタンのラベル補完、見出し階層の適正化、`.split-text` と方言切替機能（applyDialect）が競合して `aria-label` や文字分割が不整合にならない設計へ直してください。
- フォームバリデーション（contact.html / js/pages/contact.js）: 送信時一括 `reportValidity()` だけでなく、ユーザー操作後のタイミングでのエラー表示・`aria-invalid`・支援技術向け通知を実装してください。
- OS テキストスケール対応や Web Components（`<tanaka-header>` 等の描画・アップグレード前の安定性）についても該当ガイドを確認して改善してください。

必ず各トピックを search / retrieve で取得してから編集してください。
```

---

### Step 5：JS モジュール化・パフォーマンス・Web Worker・遷移最適化

* **目的**：Native ES Modules 化、メインスレッド負荷低減、Canvas/WebGL 最適化、DOM 操作安全性、ページ遷移品質を向上させる。
* **主な対象**：[`js/core.js`](./refactoring_mwg/js/core.js), [`js/visual-engine.js`](./refactoring_mwg/js/visual-engine.js), [`js/audio-engine.js`](./refactoring_mwg/js/audio-engine.js), `js/pages/*.js`, 全 HTML の `<script>`

```text
/modern-web-guidance refactoring_mwg/ の JavaScript（js/core.js, js/visual-engine.js, js/audio-engine.js, js/pages/*.js）と HTML の読み込み・遷移設計をガイドに沿ってモダン化してください（use_mwg/ や report*.md は参照禁止）。

確認・改善してほしい観点:
- ES Modules 化とグローバル汚染解消: `<script defer>` + IIFE（`window.TanakaApp` 等）から Native ES Modules（`<script type="module">`）へ整理してください。
- レスポンシブ・レイアウトスラッシング・Canvas/WebGL: `pointermove` 毎の `getBoundingClientRect()` 連発、小数 DPR 環境での Canvas サイズ比較誤差、オフスクリーン時や `prefers-reduced-motion` 下での Canvas/WebGL 自動停止・再開を最適化してください。
- Web Worker と長タスク・DOM 安全性: `js/pages/lab.js` の Blob Worker エラー後処理や外部 Worker 分離・長タスク分割を検討し、JS 内の過剰な `innerHTML` 組み立てを安全な DOM API（`replaceChildren()` 等）へ削減してください。
- ナビゲーションと遷移: `speculationrules`、Cross-Document View Transitions と描画同期（`<link rel="expect">` / `blocking="render"` 等）をガイド準拠で見直してください。

必ず関連トピックごとに search / retrieve を実行し、非対応ブラウザでの安全策（フォールバック）を実装してください。
```

---

### Step 6：最終スキャンとブラウザ実機テスト

* **目的**：静的スキャンでの取りこぼし解消と、ES Modules / Worker 移行後の実動作（結合バグがないか）をブラウザで確認する。

```text
/modern-web-guidance refactoring_mwg/ に対する最終検証を行ってください（use_mwg/ や report*.md は参照禁止）。

1. `npx.cmd -y modern-web-guidance@latest legacy-scan ./refactoring_mwg --json` を実行し、残存指摘（フォールバックとして意図的に残したものを除く）がゼロであることを確認してください。
2. リポジトリルートでローカル HTTP サーバーを起動し、ブラウザで `http://localhost:<PORT>/refactoring_mwg/` の全ページ（index, about, projects, case-study, skills, lab, playground, journal, terminal, contact）を開いて以下を確認してください:
   - コンソールエラー・未定義エラー・モジュール読み込みエラーが出ていないこと
   - ライト/ダーク切替、方言切替、コマンドパレット（IME/Esc/背景クリック含む）、プロジェクト詳細ダイアログ・フィルタ、contact フォーム検証、lab の Worker ベンチマークが正常に動作すること
3. 問題が見つかった場合は原因をガイドに沿って修正し、再テストして完了報告を出してください。
```

---

## 4. 運用メモ・手動確認コマンド

### 4.1 コンテキスト管理のコツ
* Step 2〜5 は編集範囲が広いため、1 ステップ終わるごとに **`/compact`** で履歴を圧縮するか、**新しいチャット** で次のステップを実行すると指示漏れや前提忘れを防げます。
* 各ステップの回答末尾に `### Modern Web Guidance` が記載されていることで、実際に参照されたガイド ID と遵守ルールを確認できます。

### 4.2 手動で確認する場合のコマンド（Windows PowerShell）

```powershell
# 1. レガシーパターン検出（リポジトリルートから実行）
npx.cmd -y modern-web-guidance@latest legacy-scan .\refactoring_mwg
npx.cmd -y modern-web-guidance@latest legacy-scan .\refactoring_mwg --json

# 2. 個別ガイドの検索・取得例
npx.cmd -y modern-web-guidance@latest search "light dismiss dialog"
npx.cmd -y modern-web-guidance@latest retrieve "dialog,ime-safe-enter-submit"

# 3. ES Modules / 外部 Web Worker 利用時のローカル動作確認用サーバー
python -m http.server 8000
# 起動後 http://localhost:8000/refactoring_mwg/ へアクセス（file:// 直開きは CORS 制約で不可）
```
