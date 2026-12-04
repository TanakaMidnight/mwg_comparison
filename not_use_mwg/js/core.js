/**
 * @fileoverview Tanakaポートフォリオサイトのコアモジュール。
 * 状態管理（テーマ・四国方言・お遍路スタンプ）、Web Componentsによる共通UI、
 * コマンドパレット（Ctrl+K）、トースト通知、テレメトリー計測を提供する。
 */

(() => {
  "use strict";

  /**
   * ポートフォリオ全10ページ（四国十ヶ所巡り札所）の定義リスト。
   * @type {Array<{id: string, num: number, file: string, title: string, shikokuTitle: string, temple: string, area: string, desc: string}>}
   */
  const PAGES = [
    {
      id: "home",
      num: 1,
      file: "index.html",
      title: "Home",
      shikokuTitle: "玄関口",
      temple: "第一番・鳴門発心門",
      area: "徳島・鳴門",
      desc: "ポートフォリオの起点と四国4県ポータル"
    },
    {
      id: "about",
      num: 2,
      file: "about.html",
      title: "About",
      shikokuTitle: "生い立ち",
      temple: "第二番・阿波藍道場",
      area: "四国全域",
      desc: "システムエンジニアTanakaの経歴と哲学"
    },
    {
      id: "skills",
      num: 3,
      file: "skills.html",
      title: "Skills",
      shikokuTitle: "技の蔵",
      temple: "第三番・讃岐石垣寺",
      area: "香川・高松",
      desc: "技術スタックとアーキテクチャ設計力"
    },
    {
      id: "projects",
      num: 4,
      file: "projects.html",
      title: "Works",
      shikokuTitle: "作ったもん",
      temple: "第四番・瀬戸大橋堂",
      area: "香川〜岡山",
      desc: "開発実績一覧と技術構成モーダル"
    },
    {
      id: "case-study",
      num: 5,
      file: "case-study.html",
      title: "Case Study",
      shikokuTitle: "深掘り解説",
      temple: "第五番・来島海峡院",
      area: "愛媛・今治",
      desc: "瀬戸内広域リアルタイム防災基盤の技術詳解"
    },
    {
      id: "lab",
      num: 6,
      file: "lab.html",
      title: "Tech Lab",
      shikokuTitle: "先端実験室",
      temple: "第六番・道後湧泉閣",
      area: "愛媛・松山",
      desc: "WebGL2シェーダーとWeb Worker並列計算デモ"
    },
    {
      id: "playground",
      num: 7,
      file: "playground.html",
      title: "Playground",
      shikokuTitle: "遊び場",
      temple: "第七番・石鎚山修験",
      area: "愛媛・高知県境",
      desc: "A*経路探索・讃岐うどん物理・お琴シンセ"
    },
    {
      id: "journal",
      num: 8,
      file: "journal.html",
      title: "Journal",
      shikokuTitle: "備忘録",
      temple: "第八番・四万十記室",
      area: "高知・四万十",
      desc: "システム設計とフロントエンドの知見記事"
    },
    {
      id: "terminal",
      num: 9,
      file: "terminal.html",
      title: "CLI",
      shikokuTitle: "黒潮端末",
      temple: "第九番・室戸電脳岬",
      area: "高知・室戸",
      desc: "対話型CLIコンソール＆システム情報"
    },
    {
      id: "contact",
      num: 10,
      file: "contact.html",
      title: "Contact",
      shikokuTitle: "連絡・結願",
      temple: "第十番・桂浜結願寺",
      area: "高知・桂浜",
      desc: "お問い合わせフォーム＆お遍路結願証明書"
    }
  ];

  const STORAGE_KEYS = {
    theme: "tanaka_theme_v1",
    dialect: "tanaka_dialect_v1",
    stamps: "tanaka_ohenro_stamps_v1",
    sound: "tanaka_sound_v1"
  };

  /**
   * 現在のファイル名からページオブジェクトを特定する。
   * @returns {typeof PAGES[number]} 現在のページ情報。
   */
  function getCurrentPage() {
    const path = window.location.pathname;
    const filename = path.substring(path.lastIndexOf("/") + 1) || "index.html";
    return PAGES.find((p) => p.file === filename) || PAGES[0];
  }

  /**
   * ストレージから訪問済み札所ID配列を読み込む。
   * @returns {string[]} 訪問済みページIDの配列。
   */
  function getVisitedStamps() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.stamps);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /**
   * 現在のページを訪問済みスタンプとして登録し、結果を返す。
   * @param {string} pageId - 登録するページID。
   * @returns {{stamps: string[], isNew: boolean, completedNow: boolean}} 登録結果。
   */
  function recordStamp(pageId) {
    const stamps = getVisitedStamps();
    const isNew = !stamps.includes(pageId);
    if (isNew) {
      stamps.push(pageId);
      try {
        localStorage.setItem(STORAGE_KEYS.stamps, JSON.stringify(stamps));
      } catch {
        // ストレージ制限環境ではメモリ上のみ継続
      }
    }
    const completedNow = isNew && stamps.length === PAGES.length;
    return { stamps, isNew, completedNow };
  }

  /**
   * 四国弁または標準語のトースト通知を画面右下に表示する。
   * @param {string} message - 表示メッセージ。
   * @param {string} [icon="✨"] - 先頭に表示するアイコン文字。
   */
  function showToast(message, icon = "✨") {
    let container = document.getElementById("tanaka-toast-container");
    if (!container) {
      container = document.createElement("div");
      container.id = "tanaka-toast-container";
      container.className = "toast-container";
      container.setAttribute("aria-live", "polite");
      document.body.appendChild(container);
    }

    const toast = document.createElement("div");
    toast.className = "toast";
    toast.innerHTML = `<span>${icon}</span><span>${escapeHtml(message)}</span>`;
    container.appendChild(toast);

    window.setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(10px)";
      toast.style.transition = "opacity 0.25s, transform 0.25s";
      window.setTimeout(() => toast.remove(), 260);
    }, 3400);
  }

  /**
   * XSS防止用のHTMLエスケープヘルパー。
   * @param {string} text - エスケープ対象文字列。
   * @returns {string} エスケープ済み文字列。
   */
  function escapeHtml(text) {
    return String(text)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * テーマ（dark / light / sunset）を適用し保存する。
   * @param {"dark"|"light"|"sunset"} theme - 適用するテーマ名。
   * @param {boolean} [notify=false] - 通知を出すか。
   */
  function applyTheme(theme, notify = false) {
    const validThemes = ["dark", "light", "sunset"];
    const next = validThemes.includes(theme) ? theme : "dark";
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem(STORAGE_KEYS.theme, next);
    } catch {
      // 無視
    }

    const themeLabels = {
      dark: "黒潮ナイト (Dark)",
      light: "讃岐和紙 (Light)",
      sunset: "瀬戸内サンセット (Sunset)"
    };
    const btn = document.getElementById("theme-toggle-btn");
    if (btn) {
      btn.setAttribute("title", `現在: ${themeLabels[next]}`);
      const iconMap = { dark: "🌙", light: "☀️", sunset: "🌅" };
      const labelMap = { dark: "黒潮", light: "和紙", sunset: "夕凪" };
      btn.innerHTML = `<span aria-hidden="true">${iconMap[next]}</span><span>${labelMap[next]}</span>`;
    }
    if (notify) {
      showToast(`テーマを「${themeLabels[next]}」に切り替えたけんね！`, "🎨");
    }
  }

  /**
   * 方言モード（std / shikoku）を適用し、対象DOM要素のテキストを切り替える。
   * @param {"std"|"shikoku"} dialect - 方言モード。
   * @param {boolean} [notify=false] - 通知を出すか。
   */
  function applyDialect(dialect, notify = false) {
    const mode = dialect === "shikoku" ? "shikoku" : "std";
    document.documentElement.dataset.dialect = mode;
    try {
      localStorage.setItem(STORAGE_KEYS.dialect, mode);
    } catch {
      // 無視
    }

    // data-dialect-std / data-dialect-shikoku 属性を持つ全要素を書き換え
    document.querySelectorAll("[data-dialect-shikoku]").forEach((el) => {
      if (!el.dataset.dialectStd) {
        el.dataset.dialectStd = el.textContent.trim();
      }
      el.textContent = mode === "shikoku" ? el.dataset.dialectShikoku : el.dataset.dialectStd;
    });

    // ヘッダーナビのリンク名も切り替え
    document.querySelectorAll("[data-nav-std]").forEach((el) => {
      el.textContent = mode === "shikoku" ? el.dataset.navShikoku : el.dataset.navStd;
    });

    const btn = document.getElementById("dialect-toggle-btn");
    if (btn) {
      btn.setAttribute("aria-pressed", String(mode === "shikoku"));
      btn.innerHTML = mode === "shikoku"
        ? `<span aria-hidden="true">🍊</span><span>四国弁</span>`
        : `<span aria-hidden="true">🗾</span><span>標準語</span>`;
    }

    if (notify) {
      showToast(
        mode === "shikoku"
          ? "四国弁モードONやき！肩の力抜いて見ていきまい！"
          : "標準語モードに切り替えました。",
        mode === "shikoku" ? "🍊" : "🗾"
      );
    }
  }

  /**
   * ヘッダー共通Web Component (<tanaka-header>)。
   */
  class TanakaHeader extends HTMLElement {
    connectedCallback() {
      const current = getCurrentPage();
      const stamps = getVisitedStamps();
      const dialect = localStorage.getItem(STORAGE_KEYS.dialect) || "std";

      const navLinksHtml = PAGES.map((p) => {
        const isCurrent = p.id === current.id;
        const isVisited = stamps.includes(p.id);
        return `
          <a class="nav-link"
             href="${p.file}"
             ${isCurrent ? 'aria-current="page"' : ""}
             data-visited="${isVisited}"
             title="${escapeHtml(p.temple)} — ${escapeHtml(p.desc)}">
            <span class="stamp-dot" aria-hidden="true"></span>
            <span class="nav-num">${String(p.num).padStart(2, "0")}</span>
            <span data-nav-std="${escapeHtml(p.title)}" data-nav-shikoku="${escapeHtml(p.shikokuTitle)}">${
              dialect === "shikoku" ? escapeHtml(p.shikokuTitle) : escapeHtml(p.title)
            }</span>
          </a>
        `;
      }).join("");

      const mobileItemsHtml = PAGES.map((p) => {
        const isCurrent = p.id === current.id;
        const isVisited = stamps.includes(p.id);
        return `
          <a class="mobile-nav-item" href="${p.file}" ${isCurrent ? 'aria-current="page"' : ""}>
            <span>${String(p.num).padStart(2, "0")}. ${escapeHtml(p.title)}</span>
            <span>${isVisited ? "💮" : "○"}</span>
          </a>
        `;
      }).join("");

      this.innerHTML = `
        <div class="scroll-progress-bar" aria-hidden="true"></div>
        <header class="site-header">
          <div class="header-inner">
            <a href="index.html" class="brand-link" aria-label="Tanaka Portfolio Home">
              <span class="brand-mark">T</span>
              <span>
                Tanaka<span class="brand-sub">33.8°N 133.5°E // SHIKOKU SE</span>
              </span>
            </a>

            <nav class="main-nav" aria-label="メインナビゲーション（四国十ヶ所巡り）">
              ${navLinksHtml}
            </nav>

            <div class="header-actions">
              <button type="button" id="ohenro-open-btn" class="ohenro-pill" title="四国十ヶ所巡り・納経帳を開く">
                <span aria-hidden="true">⛩️</span>
                <span id="ohenro-count-label">${stamps.length}/${PAGES.length}</span>
              </button>

              <button type="button" id="sound-toggle-btn" class="icon-btn" aria-pressed="false" title="瀬戸内Web Audio音響の切替">
                <span aria-hidden="true">🔇</span>
                <span class="sr-only">音響切替</span>
              </button>

              <button type="button" id="dialect-toggle-btn" class="icon-btn" aria-pressed="${dialect === "shikoku"}" title="標準語と四国弁を切り替え">
                <span aria-hidden="true">${dialect === "shikoku" ? "🍊" : "🗾"}</span>
                <span>${dialect === "shikoku" ? "四国弁" : "標準語"}</span>
              </button>

              <button type="button" id="theme-toggle-btn" class="icon-btn" title="テーマ切替">
                <span aria-hidden="true">🌙</span>
                <span>黒潮</span>
              </button>

              <button type="button" id="cmd-open-btn" class="icon-btn" title="コマンドパレット (Ctrl+K)">
                <kbd>Ctrl+K</kbd>
              </button>

              <button type="button" class="icon-btn mobile-menu-btn" popovertarget="mobile-nav-drawer" aria-label="ページ一覧メニュー">
                ☰ Menu
              </button>
            </div>
          </div>
        </header>

        <div id="mobile-nav-drawer" popover class="mobile-nav-popover">
          <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
            <strong>⛩️ 四国十ヶ所・全10ページ</strong>
            <div style="display:flex; gap:0.4rem;">
              <button type="button" class="icon-btn" id="mobile-cmd-btn">⌘ 検索</button>
              <button type="button" class="icon-btn" popovertarget="mobile-nav-drawer" popovertargetaction="hide">✕ 閉じる</button>
            </div>
          </div>
          <div class="mobile-nav-grid">${mobileItemsHtml}</div>
        </div>
      `;

      // ボタンイベント紐付け
      this.querySelector("#theme-toggle-btn")?.addEventListener("click", () => {
        const order = ["dark", "light", "sunset"];
        const curr = document.documentElement.dataset.theme || "dark";
        const next = order[(order.indexOf(curr) + 1) % order.length];
        applyTheme(next, true);
        window.TanakaAudio?.playClick();
      });

      this.querySelector("#dialect-toggle-btn")?.addEventListener("click", () => {
        const curr = document.documentElement.dataset.dialect || "std";
        applyDialect(curr === "std" ? "shikoku" : "std", true);
        window.TanakaAudio?.playClick();
      });

      this.querySelector("#ohenro-open-btn")?.addEventListener("click", () => {
        openOhenroModal();
        window.TanakaAudio?.playClick();
      });

      this.querySelector("#cmd-open-btn")?.addEventListener("click", () => {
        openCommandPalette();
        window.TanakaAudio?.playClick();
      });

      this.querySelector("#mobile-cmd-btn")?.addEventListener("click", () => {
        this.querySelector("#mobile-nav-drawer")?.hidePopover?.();
        openCommandPalette();
        window.TanakaAudio?.playClick();
      });

      this.querySelector("#sound-toggle-btn")?.addEventListener("click", () => {
        if (window.TanakaAudio) {
          window.TanakaAudio.toggleAmbient();
        } else {
          showToast("音響エンジン準備中じゃけん、ちょっと待っとって！", "🔊");
        }
      });
    }
  }

  /**
   * ページ下部・巡礼ナビゲーション (<tanaka-pager>)。
   */
  class TanakaPager extends HTMLElement {
    connectedCallback() {
      const current = getCurrentPage();
      const prev = PAGES[(current.num - 2 + PAGES.length) % PAGES.length];
      const next = PAGES[current.num % PAGES.length];
      this.innerHTML = `
        <div class="container">
          <nav class="pilgrimage-pager" aria-label="札所ページ送り">
            <a class="btn btn-secondary" href="${prev.file}">
              ← 第${prev.num}番: ${escapeHtml(prev.title)}
            </a>
            <span class="badge badge-cyan">
              現在地: 第${current.num}番札所「${escapeHtml(current.temple)}」
            </span>
            <a class="btn btn-primary" href="${next.file}">
              第${next.num}番: ${escapeHtml(next.title)} →
            </a>
          </nav>
        </div>
      `;
    }
  }

  /**
   * 共通フッター＆ライブテレメトリー (<tanaka-footer>)。
   */
  class TanakaFooter extends HTMLElement {
    connectedCallback() {
      const current = getCurrentPage();
      this.innerHTML = `
        <footer class="site-footer">
          <div class="container">
            <div class="footer-grid">
              <div>
                <div class="brand-link" style="margin-bottom:0.75rem;">
                  <span class="brand-mark">T</span>
                  <span>Tanaka Portfolio <span class="brand-sub">Built with 100% Vanilla Web Standards</span></span>
                </div>
                <p class="text-secondary" style="font-size:0.9rem; max-width:44ch;"
                   data-dialect-shikoku="フレームワークも外部ライブラリも使わんと、純粋なHTML・CSS・JSだけで四国魂込めて組み上げたけんね。">
                  フレームワークや外部UIライブラリを一切使わず、純粋なHTML / CSS / JavaScriptの最新Web標準技術のみで構築したエンジニアポートフォリオです。
                </p>
              </div>
              <div>
                <h3 style="font-size:0.9rem; margin-bottom:0.75rem;">札所 01 — 05</h3>
                <ul style="display:grid; gap:0.4rem; font-size:0.86rem;" class="text-secondary">
                  ${PAGES.slice(0, 5).map((p) => `<li><a href="${p.file}">${String(p.num).padStart(2, "0")}. ${escapeHtml(p.title)} (${escapeHtml(p.area)})</a></li>`).join("")}
                </ul>
              </div>
              <div>
                <h3 style="font-size:0.9rem; margin-bottom:0.75rem;">札所 06 — 10</h3>
                <ul style="display:grid; gap:0.4rem; font-size:0.86rem;" class="text-secondary">
                  ${PAGES.slice(5).map((p) => `<li><a href="${p.file}">${String(p.num).padStart(2, "0")}. ${escapeHtml(p.title)} (${escapeHtml(p.area)})</a></li>`).join("")}
                </ul>
              </div>
            </div>

            <div class="telemetry-strip">
              <span>📍 第${current.num}番札所・${escapeHtml(current.area)} (33.8°N, 133.5°E)</span>
              <span id="footer-telemetry">⏱ Load: --ms | 🎞 FPS: -- | ⚡ Vanilla Web</span>
              <span>© ${new Date().getFullYear()} Tanaka — Shikoku-Born Systems Engineer</span>
            </div>
          </div>
        </footer>
      `;
    }
  }

  customElements.define("tanaka-header", TanakaHeader);
  customElements.define("tanaka-pager", TanakaPager);
  customElements.define("tanaka-footer", TanakaFooter);

  /**
   * お遍路スタンプ帳モーダルを生成・表示する。
   */
  function openOhenroModal() {
    let dialog = document.getElementById("ohenro-dialog");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "ohenro-dialog";
      dialog.className = "modern-dialog";
      document.body.appendChild(dialog);
      dialog.addEventListener("click", (e) => {
        if (e.target === dialog) dialog.close();
      });
    }

    const stamps = getVisitedStamps();
    const rate = Math.round((stamps.length / PAGES.length) * 100);
    const isComplete = stamps.length === PAGES.length;

    dialog.innerHTML = `
      <div class="dialog-header">
        <div>
          <strong style="font-size:1.1rem;">⛩️ 四国十ヶ所・デジタル納経帳</strong>
          <div class="text-secondary" style="font-size:0.82rem;">全10ページを巡礼すると「結願（コンプリート）」達成！</div>
        </div>
        <button type="button" class="icon-btn" id="ohenro-close-btn">✕ 閉じる</button>
      </div>
      <div class="dialog-body">
        <div class="flex-wrap" style="justify-content:space-between; margin-bottom:1rem;">
          <span class="badge ${isComplete ? "badge-amber" : "badge-green"}">
            踏破率: ${stamps.length} / ${PAGES.length} (${rate}%) ${isComplete ? "🎉 結願達成！" : ""}
          </span>
          <div class="flex-wrap">
            ${isComplete ? `<a href="contact.html#certificate" class="btn btn-amber" style="padding:0.45rem 1rem; font-size:0.82rem;">結願証を発行する</a>` : ""}
            <button type="button" id="ohenro-reset-btn" class="icon-btn">スタンプをリセット</button>
          </div>
        </div>
        <div class="ohenro-grid">
          ${PAGES.map((p) => {
            const stamped = stamps.includes(p.id);
            return `
              <a href="${p.file}" class="ohenro-stamp-card" data-stamped="${stamped}">
                <div style="display:flex; justify-content:space-between; align-items:center;">
                  <span class="mono text-accent" style="font-size:0.74rem;">第${p.num}番・${escapeHtml(p.area)}</span>
                  ${stamped ? '<span class="stamp-seal">参拝済</span>' : '<span class="text-muted mono" style="font-size:0.72rem;">未参拝</span>'}
                </div>
                <strong>${escapeHtml(p.temple)}</strong>
                <span class="text-secondary" style="font-size:0.78rem;">${escapeHtml(p.title)} — ${escapeHtml(p.desc)}</span>
              </a>
            `;
          }).join("")}
        </div>
      </div>
    `;

    dialog.querySelector("#ohenro-close-btn")?.addEventListener("click", () => dialog.close());
    dialog.querySelector("#ohenro-reset-btn")?.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEYS.stamps);
      recordStamp(getCurrentPage().id);
      dialog.close();
      showToast("納経帳をリセットして一から巡礼スタートやき！", "🔄");
      updateStampIndicators();
    });

    dialog.showModal();
  }

  /**
   * コマンドパレット（Ctrl+K）を生成・表示する。
   */
  function openCommandPalette() {
    let dialog = document.getElementById("cmd-dialog");
    if (!dialog) {
      dialog = document.createElement("dialog");
      dialog.id = "cmd-dialog";
      dialog.className = "modern-dialog cmd-dialog";
      dialog.innerHTML = `
        <div class="cmd-input-wrap">
          <span aria-hidden="true">⌘</span>
          <input type="search" id="cmd-search-input" placeholder="ページ移動、テーマ変更、四国コマンドを検索..." autocomplete="off">
          <button type="button" class="icon-btn" id="cmd-close-btn">ESC</button>
        </div>
        <div class="cmd-results" id="cmd-results"></div>
      `;
      document.body.appendChild(dialog);
      dialog.addEventListener("click", (e) => {
        if (e.target === dialog) dialog.close();
      });
      dialog.querySelector("#cmd-close-btn")?.addEventListener("click", () => dialog.close());
    }

    const actions = [
      ...PAGES.map((p) => ({
        label: `第${p.num}番 ${p.title} — ${p.temple}`,
        hint: p.file,
        keywords: `${p.title} ${p.shikokuTitle} ${p.temple} ${p.area} ${p.desc}`,
        run: () => { window.location.href = p.file; }
      })),
      {
        label: "🎨 テーマ: 黒潮ナイト (Dark)",
        hint: "Theme",
        keywords: "theme dark kuroshio テーマ ダーク",
        run: () => applyTheme("dark", true)
      },
      {
        label: "☀️ テーマ: 讃岐和紙 (Light)",
        hint: "Theme",
        keywords: "theme light washi テーマ ライト",
        run: () => applyTheme("light", true)
      },
      {
        label: "🌅 テーマ: 瀬戸内サンセット (Sunset)",
        hint: "Theme",
        keywords: "theme sunset setouchi テーマ 夕凪",
        run: () => applyTheme("sunset", true)
      },
      {
        label: "🍊 四国弁 / 標準語 モード切替",
        hint: "Dialect",
        keywords: "dialect shikoku 方言 四国弁",
        run: () => {
          const curr = document.documentElement.dataset.dialect || "std";
          applyDialect(curr === "std" ? "shikoku" : "std", true);
        }
      },
      {
        label: "⛩️ お遍路デジタル納経帳を開く",
        hint: "Ohenro",
        keywords: "ohenro stamp お遍路 スタンプ",
        run: () => openOhenroModal()
      },
      {
        label: "🎉 祝福紙吹雪エフェクトを発動",
        hint: "Effect",
        keywords: "confetti celebration 紙吹雪",
        run: () => {
          window.TanakaVisual?.launchConfetti();
          showToast("よさこい祝砲打ち上げたけんね！", "🎉");
        }
      }
    ];

    const input = dialog.querySelector("#cmd-search-input");
    const resultsEl = dialog.querySelector("#cmd-results");

    const renderList = (query) => {
      const q = query.trim().toLowerCase();
      const filtered = actions.filter((a) =>
        !q || a.label.toLowerCase().includes(q) || a.keywords.toLowerCase().includes(q)
      );

      if (filtered.length === 0) {
        resultsEl.innerHTML = `<div style="padding:1rem; text-align:center;" class="text-muted">該当するコマンドが見つかりません</div>`;
        return;
      }

      resultsEl.innerHTML = filtered.map((item, idx) => `
        <button type="button" class="cmd-item" data-idx="${idx}" aria-selected="${idx === 0}">
          <span>${escapeHtml(item.label)}</span>
          <span class="mono text-muted" style="font-size:0.75rem;">${escapeHtml(item.hint)}</span>
        </button>
      `).join("");

      resultsEl.querySelectorAll(".cmd-item").forEach((btn, idx) => {
        btn.addEventListener("click", () => {
          dialog.close();
          filtered[idx].run();
        });
      });
    };

    input.value = "";
    renderList("");
    input.oninput = () => renderList(input.value);
    input.onkeydown = (e) => {
      if (e.key === "Enter") {
        const first = resultsEl.querySelector(".cmd-item");
        if (first) {
          e.preventDefault();
          first.click();
        }
      }
    };

    dialog.showModal();
    window.setTimeout(() => input.focus(), 40);
  }

  /**
   * ナビゲーションの訪問済み表示を更新する。
   */
  function updateStampIndicators() {
    const stamps = getVisitedStamps();
    const label = document.getElementById("ohenro-count-label");
    if (label) label.textContent = `${stamps.length}/${PAGES.length}`;
    document.querySelectorAll(".nav-link").forEach((link) => {
      const href = link.getAttribute("href");
      const page = PAGES.find((p) => p.file === href);
      if (page) {
        link.setAttribute("data-visited", String(stamps.includes(page.id)));
      }
    });
  }

  /**
   * 共通インタラクティブ視覚効果（スポットライト・3Dティルト・スプリットテキスト・スクロール監視）を初期化する。
   */
  function initGlobalEffects() {
    // カードのマウス位置スポットライト & 3Dティルト
    document.addEventListener("pointermove", (e) => {
      const card = e.target.closest?.(".card");
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty("--mouse-x", `${x}px`);
      card.style.setProperty("--mouse-y", `${y}px`);

      if (card.classList.contains("tilt-card") && rect.width > 0 && rect.height > 0) {
        const rx = ((y / rect.height) - 0.5) * -7;
        const ry = ((x / rect.width) - 0.5) * 7;
        card.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
      }
    });

    document.addEventListener("pointerout", (e) => {
      const card = e.target.closest?.(".tilt-card");
      if (card && !card.contains(e.relatedTarget)) {
        card.style.transform = "";
      }
    });

    // テキストスプリットアニメーション (.split-text)
    document.querySelectorAll(".split-text").forEach((el) => {
      const text = el.textContent;
      el.setAttribute("aria-label", text);
      el.innerHTML = [...text].map((ch, idx) => {
        const safe = ch === " " ? "&nbsp;" : escapeHtml(ch);
        return `<span class="split-char" aria-hidden="true" style="--char-index:${idx}">${safe}</span>`;
      }).join("");
    });

    // Scroll-Driven Animations 非対応環境向けフォールバック
    const supportsScrollTimeline = CSS.supports("animation-timeline: view()");
    if (!supportsScrollTimeline) {
      const observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("is-visible");
              observer.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 }
      );
      document.querySelectorAll(".reveal-on-scroll").forEach((el) => observer.observe(el));

      const updateScrollVar = () => {
        const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        document.documentElement.style.setProperty("--scroll-ratio", String(window.scrollY / max));
      };
      window.addEventListener("scroll", updateScrollVar, { passive: true });
      updateScrollVar();
    }

    // パフォーマンス計測とFPSリアルタイムモニタ
    let frames = 0;
    let lastTime = performance.now();
    let currentFps = 60;

    const tickFps = (now) => {
      frames++;
      if (now - lastTime >= 1000) {
        currentFps = Math.round((frames * 1000) / (now - lastTime));
        frames = 0;
        lastTime = now;

        const telemetryEl = document.getElementById("footer-telemetry");
        if (telemetryEl) {
          const navEntry = performance.getEntriesByType("navigation")[0];
          const loadMs = navEntry ? Math.round(navEntry.domInteractive) : Math.round(performance.now());
          telemetryEl.textContent = `⏱ DOM: ${loadMs}ms | 🎞 FPS: ${currentFps} | ⚡ Vanilla Web Standards`;
        }
      }
      requestAnimationFrame(tickFps);
    };
    requestAnimationFrame(tickFps);
  }

  // キーボードショートカット (Ctrl+K / Cmd+K でコマンドパレット)
  document.addEventListener("keydown", (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      openCommandPalette();
    }
  });

  // 初期化実行
  document.addEventListener("DOMContentLoaded", () => {
    const savedTheme = localStorage.getItem(STORAGE_KEYS.theme) || "dark";
    const savedDialect = localStorage.getItem(STORAGE_KEYS.dialect) || "std";
    applyTheme(savedTheme, false);
    applyDialect(savedDialect, false);

    const current = getCurrentPage();
    const { isNew, completedNow, stamps } = recordStamp(current.id);
    updateStampIndicators();

    initGlobalEffects();

    if (completedNow) {
      window.setTimeout(() => {
        window.TanakaVisual?.launchConfetti();
        showToast("🎉 全十ヶ所結願おめでとう！Contactページで結願証が発行できるけん！", "⛩️");
      }, 600);
    } else if (isNew) {
      window.setTimeout(() => {
        showToast(`第${current.num}番「${current.temple}」参拝スタンプ取得 (${stamps.length}/${PAGES.length})`, "💮");
      }, 450);
    }
  });

  // グローバルAPI公開
  window.TanakaApp = {
    PAGES,
    getCurrentPage,
    getVisitedStamps,
    showToast,
    escapeHtml,
    applyTheme,
    applyDialect,
    openOhenroModal,
    openCommandPalette
  };
})();
