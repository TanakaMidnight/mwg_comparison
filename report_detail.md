# `not_use_mwg` vs `use_mwg` 技術比較レポート（具体コード例付き詳細版）

> 本レポートは [report.md](./report.md) の詳細版として、テキスト・コピー文言の差異を除外した上で **Modern Web Guidance (MWG)** 準拠度・最新コーディングスタイル・堅牢性（フォールバック／互換性／実バグ）の比較を **両コードベースの実際のソースコード対比** とともに解説します。

---

## 1. エグゼクティブサマリーと機械検証結果

| 評価軸                                                   | `not_use_mwg`                                            | `use_mwg`                                                |
| -------------------------------------------------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| **規模**                                                 | 全 21 ファイル（HTML 10 / CSS 2 / JS 9） / 248,900 bytes | 全 22 ファイル（HTML 10 / CSS 5 / JS 7） / 324,081 bytes |
| **MWG `legacy-scan` 検出**<br>（52 ルール / 38 ガイド）  | **10 件**（すべて真陽性）                                | **1 件**（真陽性・軽微）                                 |
| **インライン `on*=` / `*` リセット / `clip: rect(...)`** | 2 箇所 / 2 箇所 / 1 箇所                                 | **0 箇所 / 0 箇所 / 0 箇所**                             |
| **JS 内 `innerHTML` 使用箇所**                           | **23 箇所**                                              | **4 箇所**                                               |
| **`forced-colors` 対応 / `<meta name="text-scale">`**    | 0 箇所 / 未実装                                          | 2 箇所 / 未実装                                          |

### `legacy-scan` 検出一覧

- **`not_use_mwg`（10 件）**:
  - `declarative-dialog-popover-control/click-listener`（4 件）: [not_use_mwg/js/core.js#L555](./not_use_mwg/js/core.js#L555), [#L588](./not_use_mwg/js/core.js#L588), [works-journal.js#L75](./not_use_mwg/js/pages/works-journal.js#L75), [#L300](./not_use_mwg/js/pages/works-journal.js#L300)
  - `dialog`（4 件）: [not_use_mwg/js/core.js#L510](./not_use_mwg/js/core.js#L510), [#L585](./not_use_mwg/js/core.js#L585), [works-journal.js#L76](./not_use_mwg/js/pages/works-journal.js#L76), [#L301](./not_use_mwg/js/pages/works-journal.js#L301)
  - `ime-safe-enter-submit`（1 件）: [not_use_mwg/js/core.js#L675](./not_use_mwg/js/core.js#L675)
  - `js/replace-children-innerhtml`（1 件）: [not_use_mwg/js/pages/terminal.js#L95](./not_use_mwg/js/pages/terminal.js#L95)
- **`use_mwg`（1 件）**:
  - `js/copying-array-methods`（1 件）: [use_mwg/js/components.js#L404](./use_mwg/js/components.js#L404)

> ※ `legacy-scan`（`npx.cmd -y modern-web-guidance@latest legacy-scan`）の対象は全 218 ガイド中の 38 ガイド（約 20%）に限られるため、以下では両者のコードそのものを突き合わせて詳細に比較します。

---

## 2. 領域別コード比較

### 2.1 HTML `<head>`・描画同期・`speculationrules`・モジュール読込

MWG（`dark-mode`, `improve-next-page-load-performance`, `cross-document-transitions`, `js`）の観点では、**初期描画前のテーマ確定（FOUC 防止）**、**次ページ遷移の描画同期**、**ES Modules 化** に大きな差が現れています。

#### `not_use_mwg`（[not_use_mwg/index.html#L1-L27](./not_use_mwg/index.html#L1-L27)）

```html
<!DOCTYPE html>
<html lang="ja" data-theme="dark" data-dialect="std">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Tanaka | Systems Engineer Portfolio — 第1番札所 Home</title>
    <meta
      name="description"
      content="四国出身システムエンジニアTanakaのポートフォリオ。フレームワーク不使用、最新Web標準技術（WebGL2・Web Worker・Web Audio・CSS Houdini・View Transitions）のみで構築。"
    />

    <!-- Speculation Rules API: 次ページ候補をブラウザに先読みさせる -->
    <script type="speculationrules">
      {
        "prefetch": [
          { "urls": ["about.html", "skills.html", "projects.html", "lab.html"] }
        ]
      }
    </script>

    <link rel="stylesheet" href="css/main.css" />
    <link rel="stylesheet" href="css/pages.css" />
    <script src="js/core.js" defer></script>
    <script src="js/visual-engine.js" defer></script>
    <script src="js/audio-engine.js" defer></script>
    <script src="js/pages/home-about-skills.js" defer></script>
  </head>
  <body>
    <!-- 共通ヘッダー Web Component -->
    <tanaka-header></tanaka-header>
  </body>
</html>
```

- `data-theme="dark"` が HTML にハードコードされており、`color-scheme` メタタグは未設定。
- `speculationrules` は 4 URL の固定リストで `prerender` なし。
- `<tanaka-header>` は JS 実行まで空要素であり、クラシック `<script defer>` がグローバル空間（`window.TanakaApp` 等）へ依存。

#### `use_mwg`（[use_mwg/index.html#L1-L55](./use_mwg/index.html#L1-L55)）

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <!-- FOUC防止: 初期描画前にサポート済みカラースキームをブラウザへ通知し、保存済み設定を即時反映する -->
  <meta name="color-scheme" content="light dark">
  <script>
    try {
      document.querySelector('meta[name="color-scheme"]').content =
        localStorage.getItem('color-scheme') ?? 'light dark';
    } catch {}
  </script>
...
  <!-- ファーストビュー要素のパース完了までCross-Document View Transitionの描画開始を待機する -->
  <link rel="expect" href="#hero" blocking="render">
  <script async blocking="render" src="js/transition-setup.js"></script>

  <script type="module" src="js/core.js"></script>
  <script type="module" src="js/components.js"></script>
  <script type="module" src="js/scroll-fallback.js"></script>
  <script type="module" src="js/lab-audio-canvas.js"></script>

  <!-- Speculation Rules API: 次ページ遷移を先読み・事前描画し体感をゼロ遅延化する -->
  <script type="speculationrules">
    {
      "prefetch": [
        {
          "tag": "tanaka-prefetch",
          "where": { "href_matches": "/*" },
          "eagerness": "eager"
        }
      ],
      "prerender": [
        {
          "tag": "tanaka-prerender",
          "where": {
            "and": [
              { "href_matches": "/*" },
              { "not": { "selector_matches": ".do-not-prerender" } },
              { "not": { "selector_matches": "[rel~=nofollow]" } }
            ]
          },
          "eagerness": "moderate"
        }
      ]
```

- `<meta name="color-scheme">` を初期描画前に同期書き換えして FOUC を防止。
- `<link rel="expect" href="#hero" blocking="render">` と `async blocking="render"` 付き遷移設定により、MPA 間 View Transition のチラつきを抑制。
- `document` ルールベースの `speculationrules` と Native ES Modules（`type="module"`）を採用。
- ただし **両者とも** MWG `respect-os-text-scale` が推奨する `<meta name="text-scale" content="scale">` は未記載です。

---

### 2.2 CSS アーキテクチャ・リセット・カラートークン・特殊テーマ

#### 1) リセット CSS と `@layer` / `@function` / カラートークン

##### `not_use_mwg`（[not_use_mwg/css/main.css#L15](./not_use_mwg/css/main.css#L15), [#L41-L46](./not_use_mwg/css/main.css#L41-L46), [#L136-L152](./not_use_mwg/css/main.css#L136-L152)）

```css
@layer reset, tokens, base, layout, components, animations, transitions, utilities;
...
@layer reset {
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
...
    --accent-iyokan: light-dark(oklch(0.64 0.19 55), oklch(0.80 0.17 65));
...
    /* color-mix() による動的ボーダー＆シャドウ色 */
    --border-subtle: color-mix(in oklch, var(--text-primary) 12%, transparent);
```

- グローバルな `*` ユニバーサルセレクタでのリセットが残存し、`light-dark()` に対する `@media (prefers-color-scheme: dark)` / `@supports` フォールバックがありません。

##### `use_mwg`（[use_mwg/css/layers.css#L11](./use_mwg/css/layers.css#L11), [#L55-L89](./use_mwg/css/layers.css#L55-L89), [use_mwg/css/base.css#L36-L58](./use_mwg/css/base.css#L36-L58), [#L145-L154](./use_mwg/css/base.css#L145-L154)）

```css
/* layers.css */
@layer reset, tokens, base, layout, components, animations, utilities;
...
@function --setouchi-gradient(--start <color>, --end <color>, --angle: 135deg) returns <image> {
  result: linear-gradient(in oklab var(--angle), var(--start), var(--end));
}
...
  :root {
    color-scheme: light dark;

    &:has(> head > meta[name="color-scheme"][content="dark"]) {
      color-scheme: dark;
    }

    &:has(> head > meta[name="color-scheme"][content="light"]) {
      color-scheme: light;
    }

    --brand-accent-light: oklch(46% 0.16 255);
    --brand-accent-dark: oklch(76% 0.14 205);
    --color-accent: var(--brand-accent-light);

    @media (prefers-color-scheme: dark) {
      --color-accent: var(--brand-accent-dark);
    }

    @supports (color: light-dark(white, black)) {
      --color-accent: light-dark(var(--brand-accent-light), var(--brand-accent-dark));
    }
```

```css
/* base.css: 要素スコープ限定 :where() リセット & コードブロックの常時ダークテーマ */
  :where(main, header, nav, section, article, aside, footer, div, form, fieldset, dialog, ul, ol, li, figure, pre, table, a, button, summary, input, select, textarea, label, span) {
    box-sizing: border-box;
  }
...
  pre,
  code.code-chip {
    /* light-dark() トークンを再解決させるため、背景を必ず指定し継承色を上書きする */
    color-scheme: only dark;
    background-color: var(--raw-surface-dark);
    color: var(--raw-ink-dark);
    accent-color: var(--raw-seto-dark);
```

- `*` を避けて `:where(...)` で詳細度 0 に抑え、`:root` の `:has(> head > meta...)`・`@media` フォールバック＋`light-dark()`・コンポーネント限定 `color-scheme: only dark` と背景明示（`component-specific-light-dark-theme`）まで徹底しています。

#### 2) 高コントラスト・視覚的隠蔽・アニメーション削減

##### `not_use_mwg`（[not_use_mwg/css/main.css#L1079-L1088](./not_use_mwg/css/main.css#L1079-L1088), [#L1134-L1144](./not_use_mwg/css/main.css#L1134-L1144)）

```css
/* 視差（モーション軽減設定を尊重） */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}
... .sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

##### `use_mwg`（[use_mwg/css/base.css#L101-L117](./use_mwg/css/base.css#L101-L117), [use_mwg/css/layers.css#L239-L258](./use_mwg/css/layers.css#L239-L258)）

```css
/* base.css */
:where(
  a:any-link,
  button,
  summary,
  input,
  select,
  textarea,
  [tabindex]
):focus-visible {
  outline: 3px solid var(--seto-cyan);
  outline-offset: 3px;
}

/* スキップリンクとスクリーンリーダー向け視覚的隠蔽ユーティリティ */
.visually-hidden:where(:not(:focus-within, :active)) {
  position: absolute !important;
  clip-path: inset(50%) !important;
  overflow: hidden !important;
  width: 1px !important;
  height: 1px !important;
  margin: -1px !important;
  padding: 0 !important;
  border: 0 !important;
  white-space: nowrap !important;
}
```

```css
/* layers.css */
@media (forced-colors: active) {
  :root {
    --bg-canvas: Canvas;
    --bg-surface: Canvas;
    --bg-elevated: Canvas;
    --ink-primary: CanvasText;
    --ink-muted: CanvasText;
    --awa-indigo: LinkText;
    --seto-cyan: Highlight;
    --yuzu-amber: Highlight;
    --border-subtle: CanvasText;
  }
}

@media (prefers-contrast: more) {
  :root {
    --border-subtle: var(--ink-primary);
  }
}
```

- `not_use_mwg` の `0.01ms !important` 一括上書き・非推奨 `clip: rect(0, 0, 0, 0)`・`forced-colors` 未対応に対し、`use_mwg` は各コンポーネント単位で `prefers-reduced-motion` を分岐し、`clip-path: inset(50%)`・`:where(:not(:focus-within, :active))`・システムカラー連動を備えています。

---

### 2.3 Dialog / Light Dismiss / Invoker Commands / Top Layer

`legacy-scan` で `not_use_mwg` 最多の **8 件**（`declarative-dialog-popover-control/click-listener` 4 件、`dialog` 4 件）が集中した領域です。

#### `not_use_mwg`（[not_use_mwg/projects.html#L230-L236](./not_use_mwg/projects.html#L230-L236), [works-journal.js#L75-L78](./not_use_mwg/js/pages/works-journal.js#L75-L78), [core.js#L510-L512](./not_use_mwg/js/core.js#L510-L512), [contact.html#L109](./not_use_mwg/contact.html#L109)）

```html
<!-- projects.html: closedby なし / 見出しに <strong> / 命令的クローズボタン -->
<dialog id="project-detail-dialog" class="modern-dialog">
  <div class="dialog-header">
    <strong id="project-dialog-title">Project Detail</strong>
    <button type="button" id="project-dialog-close" class="icon-btn">
      ✕ 閉じる
    </button>
  </div>
  <div id="project-dialog-body" class="dialog-body"></div>
</dialog>

<!-- contact.html: インライン onclick ハンドラ -->
<button
  type="button"
  onclick="window.TanakaApp.openOhenroModal()"
  class="btn btn-secondary"
>
  巡礼状況を確認する
</button>
```

```js
// works-journal.js#L75-78（core.js#L510-512, #L585-588 も同様）
closeBtn?.addEventListener("click", () => dialog.close());
dialog.addEventListener("click", (e) => {
  if (e.target === dialog) dialog.close();
});
```

- `e.target === dialog` チェックでは、ダイアログ内の文字列を選択しながら背景へドラッグしてマウスを離した際も `dialog` 上の `click` となり誤閉鎖します（MWG `dialog` / `light-dismiss-a-dialog` の典型的な落とし穴）。

#### `use_mwg`（[use_mwg/projects.html#L225-L230](./use_mwg/projects.html#L225-L230), [use_mwg/css/components.css#L268-L304](./use_mwg/css/components.css#L268-L304), [use_mwg/js/core.js#L35-L51](./use_mwg/js/core.js#L35-L51), [#L403-L457](./use_mwg/js/core.js#L403-L457)）

```html
<!-- projects.html: closedby="any" + <h1> + commandfor/command 宣言 -->
<dialog
  id="dlg-sanuki-trace"
  class="app-dialog"
  closedby="any"
  aria-labelledby="dlg-sanuki-title"
>
  <div class="dialog-surface">
    <div class="dialog-header">
      <h1 id="dlg-sanuki-title">Sanuki eBPF Trace 設計概要</h1>
      <button
        type="button"
        class="icon-btn"
        commandfor="dlg-sanuki-trace"
        command="close"
      >
        ✕ 閉じる
      </button>
    </div>
  </div>
</dialog>
```

```css
/* components.css: 背面スクロール封鎖 + @starting-style / allow-discrete */
  dialog:modal {
    overscroll-behavior: contain;
  }

  dialog::backdrop {
    overflow: hidden;
    overscroll-behavior: contain;
    background-color: transparent;
    transition: background-color 0.26s ease-out, display 0.26s, overlay 0.26s;
    transition-behavior: allow-discrete;
  }

  dialog.app-dialog[open]:where(:not([data-closing])) {
    opacity: 1;

    @starting-style {
      opacity: 0;
    }
```

```js
// core.js: closedby="any" 非対応環境向け pointerdown/pointerup 矩形判定 & バニラ Invoker フォールバック
if (!("closedBy" in HTMLDialogElement.prototype)) {
  const isOutside = (e, dialog) => {
    const r = dialog.getBoundingClientRect();
    return (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    );
  };

  for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
    let pressedOutside = false;
    dialog.addEventListener("pointerdown", (e) => {
      pressedOutside = isOutside(e, dialog);
    });
    dialog.addEventListener("pointerup", (e) => {
      if (pressedOutside && isOutside(e, dialog)) {
        closeTopLayer(dialog);
      }
      pressedOutside = false;
    });
  }
}
```

```js
// core.js#L35-51: CSS.supports('transition-behavior', 'allow-discrete') が真でも display を補間できないブラウザ向けプローブ
export function canTransitionDisplay() {
  if (cachedSupportsDisplayTransition !== undefined) {
    return cachedSupportsDisplayTransition;
  }
  if (
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  // shorthand の意図的な利用: 非対応ブラウザは宣言ごと破棄し即時 display:none となるため正確に判定できる
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return cachedSupportsDisplayTransition;
}
```

- 宣言的 HTML 属性（`closedby="any"`, `commandfor`, `command`）を主軸に据えつつ、非対応ブラウザでもドラッグ誤閉鎖しない `pointerdown`/`pointerup` 両方での矩形外判定、さらに実際の描画動作プローブ `canTransitionDisplay()` まで用意されており、Top Layer 制御の完成度が非常に高い実装です。

---

### 2.4 IME 安全性・DOM 操作・最新 API（`moveBefore` / `popover="manual"`）

#### 1) IME 未考慮 `Enter` と `innerHTML` クリア vs 宣言的フィルタ・`moveBefore`

##### `not_use_mwg`（[not_use_mwg/js/core.js#L673-L682](./not_use_mwg/js/core.js#L673-L682), [terminal.js#L93-L97](./not_use_mwg/js/pages/terminal.js#L93-L97), [#L141-L145](./not_use_mwg/js/pages/terminal.js#L141-L145)）

```js
// core.js#L674-682（コマンドパレット検索: IME変換確定の Enter でも first.click() が発火）
input.onkeydown = (e) => {
  if (e.key === "Enter") {
    const first = resultsEl.querySelector(".cmd-item");
    if (first) {
      e.preventDefault();
      first.click();
    }
  }
};
```

```js
// terminal.js#L94-97, #L141-145（innerHTML = "" と IME 未配慮 Enter）
      if (lower === "clear") {
        output.innerHTML = "";
        return;
      }
...
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        execute(input.value);
        input.value = "";
      }
```

##### `use_mwg`（[use_mwg/js/core.js#L724-L732](./use_mwg/js/core.js#L724-L732), [use_mwg/js/components.js#L391-L443](./use_mwg/js/components.js#L391-L443)）

```js
// core.js#L724-732: コマンドパレットはリンク一覧を hidden で絞り込むため Enter 送信トラブル自体を回避
const filterInput = dialog.querySelector("#palette-filter");
const listItems = Array.from(dialog.querySelectorAll("#palette-list > li"));
filterInput?.addEventListener("input", () => {
  const q = filterInput.value.trim().toLowerCase();
  for (const li of listItems) {
    const match = li.textContent.toLowerCase().includes(q);
    li.hidden = !match;
  }
});
```

```js
// components.js#L391-443: Node.moveBefore() + startViewTransition() による状態保持並び替え
  const cards = Array.from(grid.querySelectorAll('.sortable-project'));

  const moveNode = Object.hasOwn(Element.prototype, 'moveBefore')
    ? (node) => grid.moveBefore(node, null)
    : (node) => grid.append(node);

  const applySortAndFilter = () => {
    const sortBy = sortSelect?.value ?? 'impact';
    const category = categorySelect?.value ?? 'all';

    // ※ legacy-scan 唯一の検出箇所: 既に Array 化済みの cards に対して cards.toSorted(...) を推奨
    const ordered = [...cards].sort((a, b) => {
      if (sortBy === 'year') {
        return Number(b.dataset.year) - Number(a.dataset.year);
      }
      if (sortBy === 'latency') {
        return Number(a.dataset.latency) - Number(b.dataset.latency);
      }
      return Number(b.dataset.impact) - Number(a.dataset.impact);
    });
```

#### 2) Persistent Toast（`popover="manual"` + `ariaNotify` + モーダル競合回避）

##### `use_mwg`（[use_mwg/js/core.js#L548-L626](./use_mwg/js/core.js#L548-L626) 抜粋）

```js
  function notify(message, options = {}) {
    if (document.querySelector('dialog:modal[open]')) {
      pendingQueue.push({ message, options });
      return;
    }
    ...
    const toast = document.createElement('div');
    toast.className = 'toast-item';
    toast.setAttribute('popover', 'manual');
    ...
    // スクリーンリーダーへメッセージ本体のみ通知する
    const spoken = `${title}: ${message}`;
    if (typeof document.ariaNotify === 'function') {
      document.ariaNotify(spoken);
    } else {
      liveFallback.textContent = '';
      setTimeout(() => {
        liveFallback.textContent = spoken;
      }, 60);
    }
    ...
    // フォーカス中は自動消去を停止し、操作性を保護する
    if (durationMs > 0) {
      const startTimer = () => {
        timerId = setTimeout(() => {
          if (!toast.contains(document.activeElement)) {
            dismiss();
          }
        }, durationMs);
      };
      toast.addEventListener('focusin', () => clearTimeout(timerId));
      toast.addEventListener('focusout', startTimer);
      startTimer();
    }
  }
```

---

### 2.5 ナビゲーション・Web Components・フォーム検証

#### 1) Custom Elements とレスポンシブナビゲーション

##### `not_use_mwg`（[not_use_mwg/js/core.js#L290-L338](./not_use_mwg/js/core.js#L290-L338) 抜粋）

```js
  class TanakaHeader extends HTMLElement {
    connectedCallback() {
      const current = getCurrentPage();
      const stamps = getVisitedStamps();
      const dialect = localStorage.getItem(STORAGE_KEYS.dialect) || "std";
      ...
      this.innerHTML = `
        <div class="scroll-progress-bar" aria-hidden="true"></div>
        <header class="site-header">
          <div class="header-inner">
            ...
            <nav class="main-nav" aria-label="メインナビゲーション（四国十ヶ所巡り）">
              ${navLinksHtml}
            </nav>
```

##### `use_mwg`（[use_mwg/js/core.js#L245-L255](./use_mwg/js/core.js#L245-L255), [#L357-L372](./use_mwg/js/core.js#L357-L372), [use_mwg/js/components.js#L668-L686](./use_mwg/js/components.js#L668-L686), [#L776-L777](./use_mwg/js/components.js#L776-L777), [use_mwg/css/base.css#L181-L192](./use_mwg/css/base.css#L181-L192)）

```js
// core.js: ResizeObserver + scrollWidth 実測による単一 <nav> レイアウト切替
  const syncNavbarLayout = () => {
    const wasMenuOpen = siteMenu.matches(':popover-open');

    // 計測中の一時クラスでトランジションを止め、チラつきを抑止する
    header.classList.add('is-measuring', 'is-wide');
    const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;
    header.classList.toggle('is-wide', fitsInline);
...
  let resizeRafId = null;
  const observer = new ResizeObserver((entries) => {
    const newWidth = entries[0]?.contentRect.width ?? header.getBoundingClientRect().width;
    const isCurrentlyWide = header.classList.contains('is-wide');
    const shouldUpdate = isCurrentlyWide || newWidth > lastHeaderWidth + 1;
    lastHeaderWidth = newWidth;
    if (shouldUpdate && resizeRafId === null) {
      resizeRafId = requestAnimationFrame(() => {
        resizeRafId = null;
        syncNavbarLayout();
      });
    }
  });
  observer.observe(header);
```

```js
// components.js: ElementInternals (:state(complete)) + connectedMoveCallback
class TanakaPilgrimageElement extends HTMLElement {
  #internals;
  #shadow;
  #rendered = false;

  constructor() {
    super();
    this.#internals = this.attachInternals();
    this.#shadow = this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    this.#render();
  }

  connectedMoveCallback() {
    // Node.moveBefore() 移動時は既存状態を保持したままラベルのみ最新化する
    this.#updateCount();
  }
...
    if (isComplete) this.#internals.states.add('complete');
    else this.#internals.states.delete('complete');
```

```css
/* base.css: JS未定義時も2秒後に表示復旧するフェイルオープン */
:where(tanaka-pilgrimage, tanaka-telemetry):not(:defined) {
  visibility: hidden;
  opacity: 0;
  animation: tanaka-defined-fallback 0.2s 2s forwards;
}

@keyframes tanaka-defined-fallback {
  to {
    visibility: visible;
    opacity: 1;
  }
}
```

#### 2) フォームエラーアナウンスの遅延設計（`use_mwg`）

```js
// use_mwg/js/components.js#L497-524（accessible-error-announcement + validate-input-after-interaction）
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    // 次にフォーカスを受け取る要素の読み上げと衝突しないよう 500ms 遅延してアナウンスする
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
...
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    }
```

- `blur` 後・編集後のみを検証し、`aria-describedby` と 500ms 遅延 live region 通知を連動させることで、入力中の邪魔やフォーカス移動時の読み上げ衝突を回避しています。

---

### 2.6 Canvas 解像度・バックグラウンド停止・Web Worker

#### `not_use_mwg`（[home-about-skills.js#L180-L185](./not_use_mwg/js/pages/home-about-skills.js#L180-L185), [lab.js#L162-L178](./not_use_mwg/js/pages/lab.js#L162-L178)）

```js
// home-about-skills.js#L180-185: 整数化される canvas.width と浮動小数 size * dpr を比較するバグ
const dpr = Math.min(window.devicePixelRatio || 1, 2);
const size = canvas.clientWidth || 380;
if (canvas.width !== size * dpr) {
  canvas.width = size * dpr;
  canvas.height = size * dpr;
}
```

```js
// lab.js#L162-178: Blob Worker ×4 並列（onerror 時の terminate / revokeObjectURL なし）
      for (let i = 0; i < threads; i++) {
        const start = i * chunk + 1;
        const end = Math.min(MAX_N, (i + 1) * chunk);
        const w = new Worker(blobUrl);
        w.onmessage = (ev) => {
          totalPrimes += ev.data;
          finished++;
          w.terminate();
          if (finished === threads) {
            URL.revokeObjectURL(blobUrl);
            ...
          }
        };
        w.postMessage({ start, end });
      }
```

#### `use_mwg`（[lab-audio-canvas.js#L72-L81](./use_mwg/js/lab-audio-canvas.js#L72-L81), [#L210-L227](./use_mwg/js/lab-audio-canvas.js#L210-L227), [worker-sim.js#L13-L46](./use_mwg/js/worker-sim.js#L13-L46)）

```js
// lab-audio-canvas.js: Math.round() で整数丸め + contentvisibilityautostatechange & IO フォールバック
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
...
  if (host && 'contentVisibility' in document.documentElement.style) {
    host.addEventListener('contentvisibilityautostatechange', (event) => {
      offscreenSkipped = Boolean(event.skipped);
      syncPlayback();
    });
  } else if (host) {
    const io = new IntersectionObserver(
      (entries) => {
        offscreenSkipped = !entries[0]?.isIntersecting;
        syncPlayback();
      },
      { rootMargin: '180px' }
    );
    io.observe(host);
  }

  reducedMotionQuery.addEventListener('change', syncPlayback);
```

```js
// worker-sim.js: scheduler.yield() + setTimeout フォールバック
async function yieldToMain() {
  if ('scheduler' in window && typeof window.scheduler?.yield === 'function') {
    return window.scheduler.yield();
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}
...
    // 15,000件ごとにメインスレッドへ制御を返し、50msルール違反を防ぐ
    if (i > 0 && i % 15000 === 0) {
      await yieldToMain();
    }
```

---

## 3. 実コードで確認された主要バグ・堅牢性課題（コード解説）

### 3.1 `not_use_mwg` の具体的バグ

#### (1) `.split-text` と方言切替（`applyDialect`）の競合による `aria-label`・DOM 破綻

[not_use_mwg/js/core.js#L257-L262](./not_use_mwg/js/core.js#L257-L262) と [not_use_mwg/js/core.js#L733-L740](./not_use_mwg/js/core.js#L733-L740) の併用により破綻します。

```js
// applyDialect() — #L257-262
document.querySelectorAll("[data-dialect-shikoku]").forEach((el) => {
  if (!el.dataset.dialectStd) {
    el.dataset.dialectStd = el.textContent.trim();
  }
  el.textContent =
    mode === "shikoku" ? el.dataset.dialectShikoku : el.dataset.dialectStd;
});

// initGlobalEffects() — #L733-740
document.querySelectorAll(".split-text").forEach((el) => {
  const text = el.textContent;
  el.setAttribute("aria-label", text);
  el.innerHTML = [...text]
    .map((ch, idx) => {
      const safe = ch === " " ? "&nbsp;" : escapeHtml(ch);
      return `<span class="split-char" aria-hidden="true" style="--char-index:${idx}">${safe}</span>`;
    })
    .join("");
});
```

- `about.html` 等の見出し要素は `.split-text` と `data-dialect-shikoku` の両方を持ちます。初期化後にユーザーが方言トグルを押すと `el.textContent = ...` が `<span class="split-char">` を上書き消去する一方、**`aria-label` には初期化時の古い文言が残留**するため、視覚表示とスクリーンリーダー読み上げが乖離します。

#### (2) スクロールアニメーションの `@supports` 判定不備と透明固定リスク

[not_use_mwg/css/main.css#L1046-L1065](./not_use_mwg/css/main.css#L1046-L1065):

```css
  @supports (animation-timeline: view()) {
    .reveal-on-scroll {
      animation: reveal-up linear both;
      animation-timeline: view();
      animation-range: entry 0% cover 18%;
    }
  }

  /* 非対応ブラウザ向けフォールバック（IntersectionObserver連動） */
  @supports not (animation-timeline: view()) {
    .reveal-on-scroll {
      opacity: 0;
      transform: translateY(28px);
      transition: opacity 0.65s var(--ease-expo), transform 0.75s var(--ease-udon);
    }
```

- `@supports` で `animation-range` を検証していないうえ、非対応時の `.reveal-on-scroll` に CSS 初期値 `opacity: 0` を当てているため、JS 実行前・失敗時や一部ブラウザで要素が見えないままになる危険があります。

#### (3) フォーカスリング喪失とハイコントラスト非対応

[not_use_mwg/css/pages.css#L309-L337](./not_use_mwg/css/pages.css#L309-L337) & [#L594-L598](./not_use_mwg/css/pages.css#L594-L598):

```css
  .filter-chip {
    position: relative;

    & input {
      position: absolute;
      opacity: 0;
      pointer-events: none;
    }
...
    & input:checked + span { ... } /* :focus-visible + span の定義がない */
  }
...
      &:focus {
        outline: none;
        border-color: var(--accent-primary);
        box-shadow: 0 0 0 3px var(--glow-primary); /* forced-colors 環境では box-shadow が消失 */
      }
```

- また [core.js#L709-L716](./not_use_mwg/js/core.js#L709-L716) の `document.addEventListener("pointermove", ...)` はカード上のポインタ移動ごとに `card.getBoundingClientRect()` を同期実行するため、レイアウト読み取りが多発します。

---

### 3.2 `use_mwg` の具体的バグ（MWG 適用下での結合不具合）

`use_mwg` は個別パターンの実装水準が極めて高いものの、複数機能・カスケードが交差する箇所で **実動作へ直接影響する不具合** が確認されました。

#### (1) 【重大】CSS `display: grid` が `[hidden]` 属性に勝ち、絞り込み検索が機能しない

**原因箇所**:

- [use_mwg/css/layout.css#L465-L467](./use_mwg/css/layout.css#L465-L467) ＋ [use_mwg/js/components.js#L418](./use_mwg/js/components.js#L418)（プロジェクトフィルタ）
- [use_mwg/articles.html#L127](./use_mwg/articles.html#L127) ＋ [use_mwg/js/components.js#L915](./use_mwg/js/components.js#L915)（記事検索）

```css
/* use_mwg/css/layout.css#L465-472 */
.subgrid-card {
  grid-row: span 4;
  display: grid;
  /* 非対応ブラウザ用の同カスケードフォールバック */
  grid-template-rows: auto auto 1fr auto;
  grid-template-rows: subgrid;
  gap: var(--space-3);
}
```

```html
<!-- use_mwg/projects.html#L136 -->
<article
  class="card subgrid-card sortable-project card-host"
  data-category="distributed"
  ...
>
  <!-- use_mwg/articles.html#L127（インライン style で display:grid 指定） -->
  <article
    class="card article-card reveal-card"
    style="display:grid;gap:var(--space-3);align-content:start;"
  ></article>
</article>
```

```js
// use_mwg/js/components.js#L418（projects.html） / #L915（articles.html）
card.hidden = !matchesCat;
...
item.hidden = !hit;
```

- **なぜ壊れるか**: ブラウザ既定（User-Agent スタイルシート）の `[hidden] { display: none; }` は作者スタイルの `@layer layout { .subgrid-card { display: grid } }` やインライン `style="display:grid"` よりカスケード優先度が低いため、JS が `hidden = true` を設定しても非一致カードが消えず表示されたままになります。[use_mwg/css/base.css](./use_mwg/css/base.css) に `[hidden]:not([hidden="until-found"]) { display: none !important; }` の定義が必要です。

#### (2) 【高】ホバーカード展開中の遷移で `view-transition-name: --case-title` が重複し遷移がスキップされる

**原因箇所**:

- [use_mwg/css/animations.css#L78-L86](./use_mwg/css/animations.css#L78-L86)
- [use_mwg/js/transition-setup.js#L71-L76](./use_mwg/js/transition-setup.js#L71-L76)（および L118-126 との非対称性）

```css
/* use_mwg/css/animations.css#L78-86 */
[popover].hovercard:is(:popover-open, .\:popover-open) {
  view-transition-name: --hovercard-shell;
  view-transition-class: morph;

  & .hovercard-title {
    view-transition-name: --case-title;
    view-transition-class: morph;
  }
}
```

```js
// use_mwg/js/transition-setup.js#L71-76（pageswap 時）
const matchingLink = document.querySelector(`a[href$="${toPage}"]`);
const cardTitle = matchingLink
  ?.closest("article, .card")
  ?.querySelector("[data-morph-title]");
if (cardTitle) {
  cardTitle.style.viewTransitionName = "--case-title";
  cardTitle.style.viewTransitionClass = "morph";
}
```

- **なぜ壊れるか**: `<a href="project-setouchi.html" interestfor="preview-setouchi">` にホバーしてホバーカードが開いた状態でクリック遷移すると、**開いている `.hovercard-title`** と **`[data-morph-title]`** の両方に同じ `view-transition-name: --case-title` が設定され、送信元ページ上で遷移名が重複するため View Transition がスキップされます。さらに `pagereveal`（[L118-126](./use_mwg/js/transition-setup.js#L118-L126)）では完了後に `caseHeading.style.viewTransitionName = ''` でクリアしているのに対し、`pageswap` で設定した `cardTitle.style.viewTransitionName` にはクリア処理がなく bfcache 復帰時に残留する問題もあります。

#### (3) 【高】`focusgroup` 非対応環境でのフォールバックに `role="tablist"` / `role="tab"` が欠落

**原因箇所**: [use_mwg/about.html#L146-L150](./use_mwg/about.html#L146-L150) & [use_mwg/js/components.js#L218](./use_mwg/js/components.js#L218), [#L280-L295](./use_mwg/js/components.js#L280-L295)

```html
<!-- use_mwg/about.html#L146-150: 明示的 role 属性なし -->
<div
  class="tablist-scroll"
  focusgroup="tablist nomemory"
  aria-label="四国4県のバックグラウンド"
>
  <button
    type="button"
    class="tab-btn"
    id="tab-kagawa"
    aria-selected="true"
    focusgroupstart
  >
    香川（讃岐）
  </button>
  <button
    type="button"
    class="tab-btn"
    id="tab-tokushima"
    aria-selected="false"
  >
    徳島（阿波）
  </button>
</div>
```

```js
// use_mwg/js/components.js#L218, #L280-295: keydown のみ補い ARIA role を付与しない
  const supportsFocusGroup = Object.hasOwn(HTMLElement.prototype, 'focusGroup');
  ...
    if (!supportsFocusGroup) {
      tablist.addEventListener('keydown', (event) => {
        ...
      });
    }
```

- `focusgroup` に対応していないブラウザでは暗黙の `tablist` / `tab` ロールが推論されないため、矢印移動だけでなく `tablist.setAttribute('role', 'tablist')` および `tab.setAttribute('role', 'tab')`（あるいはポリフィル）が必要です。

#### (4) 【中】CSS アイコンエンジンの `@supports` フォールバック条件と HTML の不一致

**原因箇所**: [use_mwg/css/base.css#L213-L273](./use_mwg/css/base.css#L213-L273) vs [use_mwg/index.html#L131](./use_mwg/index.html#L131), [#L161](./use_mwg/index.html#L161)

```html
<!-- index.html#L131, #L161: .icon-start / .icon-end クラスは付与されていない -->
<button
  type="button"
  class="icon-btn"
  style="--icon-start: var(--icon-command);"
  ...
>
  <a
    class="btn btn-primary"
    style="--icon-end: var(--icon-arrow-right);"
    href="projects.html"
  ></a>
</button>
```

```css
/* base.css#L257-273 */
  /* Container Style Queries 非対応ブラウザ用クラスフォールバック */
  @supports not (container-type: normal) {
    :where(.icon-start, .icon:empty)::before { ... }
    :where(.icon-start:not(.icon, :empty))::before { ... }
  }
```

- (a) HTML 側に `.icon-start` クラスが付いていない、(b) `--icon-end`（`::after`）のフォールバックが未定義、(c) `container-type: normal` 対応済みだが `@container style(...)` に非対応の環境では `@supports not (container-type: normal)` 自体が偽になり適用されません。

#### (5) 【中】ファーストビュー Canvas への `content-visibility: auto` 指定

**原因箇所**: [use_mwg/index.html#L195](./use_mwg/index.html#L195)

```html
<div
  class="card heavy-canvas-host"
  style="padding:var(--space-3);display:grid;gap:var(--space-3);content-visibility:auto;contain-intrinsic-size:auto none auto 24rem;"
></div>
```

- `contentvisibilityautostatechange` で画面外ポーズを発火させる目的で `#hero`（ファーストビュー内）に適用していますが、MWG `defer-rendering-heavy-content` は初期表示領域への `content-visibility: auto` 適用を避けるよう推奨しています。初期領域には `IntersectionObserver` 単体での停止制御が適しています。

#### (6) 【低〜中】その他の細部ギャップ

- **`:popover-open` 例外リスク**: [core.js#L246](./use_mwg/js/core.js#L246), [#L323](./use_mwg/js/core.js#L323), [#L443](./use_mwg/js/core.js#L443) 等で `@oddbird/popover-polyfill` なしに `.matches(':popover-open')` を直接呼んでおり、同擬似クラス非対応環境で `SyntaxError` になり得ます。
- **`startViewTransition` 終了捕捉**: [components.js#L436-L439](./use_mwg/js/components.js#L436-L439) に `.ready.catch(() => {})` がなく、`transition-setup.js#L110-116` と比較してエラー握りつぶし・フォールバックが不均一です。
- **タスク分割基準**: [worker-sim.js#L43](./use_mwg/js/worker-sim.js#L43) は `performance.now()` ベースの 50ms 予算ではなく固定 `15000` イテレーションごとに `yieldToMain()` で制御を返却しており、端末性能によりタスク時間が変動します（`break-up-long-tasks`）。
- **細かな同期漏れ**: [lab-audio-canvas.js#L164-L171](./use_mwg/js/lab-audio-canvas.js#L164-L171), [#L226](./use_mwg/js/lab-audio-canvas.js#L226) で停止中や `prefers-reduced-motion` 下のテーマ変更時再描画がなく、WCAG 2.2.2 一時停止トグル（[L195-L200](./use_mwg/js/lab-audio-canvas.js#L195-L200)）に `aria-pressed` が未設定、また [core.js#L371](./use_mwg/js/core.js#L371) の `ResizeObserver` は `header` のみを監視しています。

---

## 4. 具体的な修正コード指針（抜粋）

### `use_mwg` の最優先修正イメージ

```css
/* use_mwg/css/base.css (@layer base 等): [hidden] と display:grid の競合解消 */
[hidden]:not([hidden="until-found"]) {
  display: none !important;
}
```

```js
/* use_mwg/js/transition-setup.js: ホバーカード展開中の重複防止と遷移後クリア */
let hasOpenHovercard = false;
try {
  hasOpenHovercard = Boolean(
    document.querySelector(
      "[popover].hovercard:is(:popover-open, .\\:popover-open)",
    ),
  );
} catch {
  hasOpenHovercard = Boolean(
    document.querySelector("[popover].hovercard.\\:popover-open"),
  );
}
if (!hasOpenHovercard) {
  const cardTitle = matchingLink
    ?.closest("article, .card")
    ?.querySelector("[data-morph-title]");
  if (cardTitle) {
    cardTitle.style.viewTransitionName = "--case-title";
    cardTitle.style.viewTransitionClass = "morph";
    window.addEventListener(
      "pagehide",
      () => {
        cardTitle.style.viewTransitionName = "";
        cardTitle.style.viewTransitionClass = "";
      },
      { once: true },
    );
  }
}
```

```js
/* use_mwg/js/components.js#L404: toSorted() への置き換え（legacy-scan 0件化） */
const ordered = cards.toSorted((a, b) => {
  // ...
});
```

### `not_use_mwg` の最優先修正イメージ

```html
<!-- closedby="any" + 見出し要素 + Invoker Commands / method="dialog" -->
<dialog
  id="project-detail-dialog"
  class="modern-dialog"
  closedby="any"
  aria-labelledby="project-dialog-title"
>
  <div class="dialog-header">
    <h2 id="project-dialog-title">Project Detail</h2>
    <button
      type="button"
      commandfor="project-detail-dialog"
      command="close"
      class="icon-btn"
    >
      ✕ 閉じる
    </button>
  </div>
</dialog>
```

```js
/* not_use_mwg/js/core.js#L675 & terminal.js#L142: IME 変換確定 Enter の誤実行防止 */
if (e.key === "Enter" && !e.isComposing && e.keyCode !== 229) {
  // 実行処理
}

/* not_use_mwg/js/pages/terminal.js#L95: DOM 全削除 */
output.replaceChildren();
```

---

## 5. 参照した Modern Web Guidance ガイド（監査対象）

機械検証（`legacy-scan`）に加え、以下の公式 MWG ガイド（全 52 ガイド）を参照・突合して本比較レポートを作成しています。

- **Core / Architecture**: `html`, `css`, `js`, `accessibility`, `security`, `motion`, `forms`
- **Layout / Nav / Components**: `navbar`, `tabs`, `accordion`, `branded-select-styling`, `icons`, `web-components`, `custom-elements`, `shadow-dom`, `reduce-style-repetition`, `search-hidden-content`
- **Top Layer / Overlays / Popovers**: `dialog`, `declarative-dialog-popover-control`, `light-dismiss-a-dialog`, `prevent-page-scroll-under-modal-dialog`, `animate-to-from-top-layer`, `hovercard`, `interest-triggered-tooltips`, `position-aware-tooltips`, `persistent-toast-notifications`
- **Theming / Typography / Color**: `dark-mode`, `dark-mode-toggle`, `component-specific-light-dark-theme`, `browser-ui-theming`, `color`, `typography`, `respect-os-text-scale`
- **Transitions / Scroll / Motion**: `cross-document-transitions`, `consistent-cross-document-transitions`, `directional-navigation-transitions`, `scoped-component-transitions`, `dynamic-sort`, `move-dom-element-without-losing-state`, `interactive-content-reveal`, `scrollytelling`, `parallax-scroll-effects`, `carousel-snap-highlights`, `scroll-progress-indicator`, `shrinking-header-on-scroll`, `visual-effects`
- **Input / Forms / Performance**: `ime-safe-enter-submit`, `accessible-error-announcement`, `validate-input-after-interaction`, `efficient-background-processing`, `break-up-long-tasks`, `improve-next-page-load-performance`, `defer-rendering-heavy-content`, `trusted-types`
