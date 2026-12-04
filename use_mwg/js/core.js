/**
 * @fileoverview ポートフォリオ全体で共有する基盤JSモジュール。
 * テーマ管理（3状態スイッチ）、レスポンシブナビバー計測、Top Layer退場フォールバック、
 * コマンドパレット、永続トースト通知、デジタルお遍路進捗、スポットライト制御を担う。
 */

'use strict';

/** ポートフォリオ10巡礼札所（全10ページと四国4県の対応表） */
export const SHIKOKU_STATIONS = [
  { file: 'index.html', title: 'Top // 瀬戸内システムハブ', prefecture: '香川・瀬戸内', code: '01番' },
  { file: 'about.html', title: 'Profile // 経歴と四国の原点', prefecture: '香川・高松', code: '02番' },
  { file: 'projects.html', title: 'Projects // 実装アーカイブ', prefecture: '徳島・鳴門', code: '03番' },
  { file: 'project-setouchi.html', title: 'Case 01 // Setouchi Edge Mesh', prefecture: '愛媛・しまなみ', code: '04番' },
  { file: 'project-uzushio.html', title: 'Case 02 // Uzushio Stream', prefecture: '徳島・阿波', code: '05番' },
  { file: 'skills.html', title: 'Skills // 技術マトリクス', prefecture: '愛媛・松山', code: '06番' },
  { file: 'lab.html', title: 'Tech Lab // Web先端実験室', prefecture: '高知・黒潮', code: '07番' },
  { file: 'shikoku.html', title: 'Shikoku // 郷土と設計思想', prefecture: '四国全域', code: '08番' },
  { file: 'articles.html', title: 'Articles // 技術記事・登壇', prefecture: '高知・土佐', code: '09番' },
  { file: 'contact.html', title: 'Contact // お問い合わせ', prefecture: '香川・讃岐', code: '10番' },
];

const STAMP_STORAGE_KEY = 'tanaka-shikoku-stamps';
const THEME_STORAGE_KEY = 'color-scheme';

let cachedSupportsDisplayTransition;

/**
 * ブラウザが discrete な display トランジションを実際にサポートしているかを検証する。
 * Firefox 129+ のように CSS.supports が true でも実描画が即時消失するケースを検出するため、
 * 一時要素の computedStyle をプローブする。
 *
 * @returns {boolean} display の離散遷移が動作する場合は true。
 */
export function canTransitionDisplay() {
  if (cachedSupportsDisplayTransition !== undefined) {
    return cachedSupportsDisplayTransition;
  }
  if (!window.CSS?.supports?.('transition-behavior', 'allow-discrete') || !document.body) {
    return false;
  }
  const probe = document.createElement('div');
  // shorthand の意図的な利用: 非対応ブラウザは宣言ごと破棄し即時 display:none となるため正確に判定できる
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = 'none';
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedSupportsDisplayTransition;
}

/**
 * Top Layer（dialog / popover）の退場アニメーションが環境依存でスキップされないよう制御する。
 *
 * @returns {boolean} ネイティブTop Layer退場アニメが利用可能な場合 true。
 */
function supportsTopLayerExit() {
  return Boolean(window.CSS?.supports?.('overlay', 'auto')) && canTransitionDisplay();
}

/**
 * 指定の Top Layer 要素（dialog または popover）を退場アニメ完了後に閉じる。
 *
 * @param {HTMLElement} element - 閉じる対象の dialog または [popover] 要素。
 * @returns {Promise<void>}
 */
export async function closeTopLayer(element) {
  if (!element) return;

  if (!supportsTopLayerExit()) {
    element.setAttribute('data-closing', '');
    const animations = element.getAnimations({ subtree: true });
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((resolve) => setTimeout(resolve, 1600)),
      ]);
    }
    if (!element.hasAttribute('data-closing')) return;
    element.removeAttribute('data-closing');
  }

  if (element instanceof HTMLDialogElement) {
    if (element.open) element.close();
  } else if (element.hasAttribute('popover')) {
    try {
      element.hidePopover?.();
    } catch {
      element.classList.remove(':popover-open');
    }
  }
}

/**
 * 現在のページファイル名を取得する。
 *
 * @returns {string} 現在のHTMLファイル名。
 */
export function getCurrentPageFile() {
  const seg = window.location.pathname.split('/').filter(Boolean).at(-1) ?? 'index.html';
  return seg.endsWith('.html') ? seg : 'index.html';
}

/**
 * 訪問済み札所（ページ）の集合を localStorage から読み込み、現在ページを記録する。
 *
 * @returns {string[]} 訪問済みファイル名の配列。
 */
export function recordPilgrimageVisit() {
  const current = getCurrentPageFile();
  let visited = [];
  try {
    const raw = localStorage.getItem(STAMP_STORAGE_KEY);
    visited = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(visited)) visited = [];
  } catch {
    visited = [];
  }
  if (!visited.includes(current)) {
    visited.push(current);
    try {
      localStorage.setItem(STAMP_STORAGE_KEY, JSON.stringify(visited));
    } catch {
      // ストレージ制限時はメモリ状態のみ維持する
    }
  }
  return visited;
}

/**
 * 保存済みスタンプ配列を読み取る。
 *
 * @returns {string[]} 訪問済みファイル名配列。
 */
export function getPilgrimageVisits() {
  try {
    const raw = localStorage.getItem(STAMP_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * 3状態カラースキーム（system / light / dark）の初期化とラジオボタン連携を行う。
 */
function initThemeController() {
  const meta = document.querySelector('meta[name="color-scheme"]');
  if (!meta) return;

  const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');

  /**
   * 現在の設定値とシステム設定ラベルをUIへ同期する。
   */
  const syncThemeUI = () => {
    let stored = null;
    try {
      stored = localStorage.getItem(THEME_STORAGE_KEY);
    } catch {
      stored = null;
    }

    const activeScheme = stored === 'light' || stored === 'dark' ? stored : 'light dark';
    meta.content = activeScheme;

    const systemDesc = darkQuery.matches ? 'ダーク' : 'ライト';
    document.querySelectorAll('[data-system-scheme-label]').forEach((el) => {
      el.textContent = `システム連動 (現在: ${systemDesc})`;
    });

    const selectedVal = stored === 'light' || stored === 'dark' ? stored : 'system';
    document.querySelectorAll('input[name="theme-mode"]').forEach((radio) => {
      radio.checked = radio.value === selectedVal;
    });
  };

  // 設定変更ハンドラ（"system" 選択時はキーを削除し、以降のOS切替に追従できるようにする）
  document.addEventListener('change', (event) => {
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.name !== 'theme-mode') return;

    try {
      if (target.value === 'system') {
        localStorage.removeItem(THEME_STORAGE_KEY);
      } else if (target.value === 'light' || target.value === 'dark') {
        localStorage.setItem(THEME_STORAGE_KEY, target.value);
      }
    } catch {
      // ストレージ非許可時も現在のmetaタグだけは反映する
    }
    meta.content = target.value === 'system' ? 'light dark' : target.value;
    syncThemeUI();
  });

  // OSテーマ変更時はラベル更新のみ行い、ユーザーが明示固定した値を勝手に削除しない
  darkQuery.addEventListener('change', syncThemeUI);

  // 別タブでの変更を即座に同期する
  window.addEventListener('storage', (event) => {
    if (event.key === THEME_STORAGE_KEY) {
      syncThemeUI();
    }
  });

  syncThemeUI();
}

/**
 * レスポンシブ・サイトナビゲーションを初期化する。
 * 1つの<nav>のまま利用可能幅を計測し、ワイド(インライン)とナロー(Popover)を動的に切り替える。
 */
function initResponsiveNavbar() {
  const header = document.querySelector('.site-header');
  const inner = header?.querySelector('.header-inner');
  const siteMenu = document.getElementById('site-menu');
  if (!header || !inner || !siteMenu) return;

  const dropdownItems = Array.from(siteMenu.querySelectorAll('.nav-dropdown'));
  let lastHeaderWidth = header.getBoundingClientRect().width;

  /**
   * CSS Anchor Positioning 非対応環境向けにワイド・ドロップダウンの位置を算出する。
   *
   * @param {HTMLElement} trigger - トリガーボタン。
   * @param {HTMLElement} submenu - ポップオーバーリスト。
   */
  const positionSubmenuFallback = (trigger, submenu) => {
    const tRect = trigger.getBoundingClientRect();
    const sRect = submenu.getBoundingClientRect();
    let top = tRect.bottom + 8;
    if (top + sRect.height > window.innerHeight - 12) {
      top = Math.max(12, tRect.top - sRect.height - 8);
    }
    const left = Math.max(12, Math.min(tRect.left, window.innerWidth - sRect.width - 12));
    submenu.style.top = `${top}px`;
    submenu.style.left = `${left}px`;
  };

  /**
   * ヘッダー内部の自然な横幅を計測し、is-wide と popover 属性を同期する。
   */
  const syncNavbarLayout = () => {
    const wasMenuOpen = siteMenu.matches(':popover-open');

    // 計測中の一時クラスでトランジションを止め、チラつきを抑止する
    header.classList.add('is-measuring', 'is-wide');
    const fitsInline = inner.scrollWidth <= inner.clientWidth + 1;
    header.classList.toggle('is-wide', fitsInline);

    if (fitsInline) {
      siteMenu.removeAttribute('popover');
    } else {
      siteMenu.setAttribute('popover', 'auto');
      if (wasMenuOpen) {
        try {
          siteMenu.showPopover?.();
        } catch {
          // 既に開いている場合は無視
        }
      }
    }

    for (const item of dropdownItems) {
      const trigger = item.querySelector('.dropdown-trigger');
      const submenu = item.querySelector('.dropdown-list');
      if (!trigger || !submenu) continue;

      if (fitsInline) {
        submenu.hidden = false;
        submenu.setAttribute('popover', 'auto');
      } else {
        submenu.removeAttribute('popover');
        submenu.hidden = true;
      }
      trigger.setAttribute('aria-expanded', 'false');
    }

    requestAnimationFrame(() => {
      header.classList.remove('is-measuring');
    });
  };

  // ナロー状態でのクリック開閉およびワイド状態でのホバープレビュー設定
  for (const item of dropdownItems) {
    const trigger = item.querySelector('.dropdown-trigger');
    const submenu = item.querySelector('.dropdown-list');
    if (!trigger || !submenu) continue;

    let hoverPreviewing = false;

    trigger.addEventListener('click', (event) => {
      if (header.classList.contains('is-wide')) {
        // ホバープレビュー中なら閉じてしまわずにピン留め状態へ移行する
        if (hoverPreviewing) {
          hoverPreviewing = false;
          event.preventDefault();
        }
        return;
      }
      const nextHidden = !submenu.hidden;
      submenu.hidden = nextHidden;
      trigger.setAttribute('aria-expanded', String(!nextHidden));
    });

    // ワイドレイアウト時の toggle イベントで aria-expanded とフォールバック座標を同期
    submenu.addEventListener('toggle', (event) => {
      if (!header.classList.contains('is-wide')) return;
      const isOpen = event.newState === 'open';
      trigger.setAttribute('aria-expanded', String(isOpen));
      if (!isOpen) hoverPreviewing = false;

      if (isOpen && !window.CSS?.supports?.('position-area', 'block-end')) {
        positionSubmenuFallback(trigger, submenu);
      }
    });

    item.addEventListener('pointerenter', (event) => {
      if (!header.classList.contains('is-wide')) return;
      if (!window.matchMedia('(hover: hover)').matches || event.pointerType === 'touch') return;
      if (!submenu.matches(':popover-open')) {
        hoverPreviewing = true;
        try {
          submenu.showPopover?.({ source: trigger });
        } catch {
          // 非対応ブラウザ向けフォールバック
        }
      }
    });

    item.addEventListener('pointerleave', () => {
      if (!header.classList.contains('is-wide') || !hoverPreviewing) return;
      hoverPreviewing = false;
      try {
        submenu.hidePopover?.();
      } catch {
        // 無視
      }
    });

    item.addEventListener('focusout', (event) => {
      if (!header.classList.contains('is-wide')) return;
      if (event.relatedTarget && !item.contains(event.relatedTarget)) {
        hoverPreviewing = false;
        try {
          submenu.hidePopover?.();
        } catch {
          // 無視
        }
      }
    });
  }

  // ResizeObserver のコールバック内同期DOM変更による ResizeObserver loop 警告を防ぐため rAF でデバウンスする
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
  syncNavbarLayout();
}

/**
 * ネイティブ <dialog> および Invoker Commands (`commandfor` / `command`) の補完制御。
 */
function initDialogAndInvokerEnhancements() {
  // 1. すべてのアプリ内モーダルで cancel/Esc 時もトップレイヤー退場アニメを経由させる
  document.addEventListener(
    'cancel',
    (event) => {
      const dialog = event.target;
      if (!(dialog instanceof HTMLDialogElement)) return;
      event.preventDefault();
      closeTopLayer(dialog);
    },
    true
  );

  // close 時に returnValue をリセットし前回値リークを防ぐ
  document.addEventListener(
    'close',
    (event) => {
      const dialog = event.target;
      if (dialog instanceof HTMLDialogElement) {
        dialog.returnValue = '';
      }
    },
    true
  );

  // 2. closedby="any" 非対応ブラウザ（Safari等）向けバックドロップ外クリック判定
  if (!('closedBy' in HTMLDialogElement.prototype)) {
    const isOutside = (e, dialog) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    for (const dialog of document.querySelectorAll('dialog[closedby="any"]')) {
      let pressedOutside = false;
      dialog.addEventListener('pointerdown', (e) => {
        pressedOutside = isOutside(e, dialog);
      });
      dialog.addEventListener('pointerup', (e) => {
        if (pressedOutside && isOutside(e, dialog)) {
          closeTopLayer(dialog);
        }
        pressedOutside = false;
      });
    }
  }

  // 3. Invoker Commands 非対応ブラウザ向けバニラフォールバック（外部ライブラリ不使用）
  if (!('commandForElement' in HTMLButtonElement.prototype)) {
    document.addEventListener('click', (event) => {
      const btn = event.target instanceof Element ? event.target.closest('button[commandfor][command]') : null;
      if (!btn) return;

      const targetId = btn.getAttribute('commandfor');
      const command = btn.getAttribute('command');
      const target = targetId ? document.getElementById(targetId) : null;
      if (!target || !command) return;

      if (command === 'show-modal' && target instanceof HTMLDialogElement && !target.open) {
        target.showModal();
      } else if (command === 'close' && target instanceof HTMLDialogElement) {
        closeTopLayer(target);
      } else if (command === 'request-close' && target instanceof HTMLDialogElement) {
        const cancelEvt = new Event('cancel', { cancelable: true });
        if (target.dispatchEvent(cancelEvt)) closeTopLayer(target);
      } else if (command === 'toggle-popover') {
        if (target.matches(':popover-open')) closeTopLayer(target);
        else target.showPopover?.({ source: btn });
      } else if (command === 'show-popover') {
        target.showPopover?.({ source: btn });
      } else if (command === 'hide-popover') {
        closeTopLayer(target);
      } else if (command.startsWith('--')) {
        // カスタムコマンドイベントをターゲットに直接配送する（ネイティブ仕様と同じく非バブリング）
        const cmdEvent = new Event('command');
        cmdEvent.command = command;
        cmdEvent.source = btn;
        target.dispatchEvent(cmdEvent);
      }
    });
  }

  // ネイティブ対応環境でも Top Layer 退場補完が必要な場合は command="close" を先回りしてアニメ付きで閉じる
  document.addEventListener(
    'click',
    (event) => {
      const closeBtn = event.target instanceof Element ? event.target.closest('button[command="close"][commandfor]') : null;
      if (!closeBtn || supportsTopLayerExit()) return;

      const target = document.getElementById(closeBtn.getAttribute('commandfor'));
      if (target instanceof HTMLDialogElement && target.open) {
        event.preventDefault();
        event.stopImmediatePropagation();
        closeTopLayer(target);
      }
    },
    true
  );
}

/**
 * ポインタ追従スポットライト（interactive-content-reveal）の座標更新を初期化する。
 */
function initSpotlights() {
  const surfaces = document.querySelectorAll('.spotlight-surface');
  if (!surfaces.length) return;

  for (const surface of surfaces) {
    let rect = surface.getBoundingClientRect();
    const ro = new ResizeObserver(() => {
      rect = surface.getBoundingClientRect();
    });
    ro.observe(surface);

    surface.addEventListener('pointermove', (event) => {
      if (rect.width === 0 || rect.height === 0) return;
      const x = ((event.clientX - rect.left) / rect.width) * 100;
      const y = ((event.clientY - rect.top) / rect.height) * 100;
      surface.style.setProperty('--mouse-x', `${x.toFixed(2)}%`);
      surface.style.setProperty('--mouse-y', `${y.toFixed(2)}%`);
    });
  }
}

/**
 * 永続トースト通知マネージャ（popover="manual" + ariaNotify / ライブリージョン併用）。
 */
function createToastManager() {
  let region = document.getElementById('toast-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'toast-region';
    region.className = 'toast-region';
    region.setAttribute('role', 'region');
    region.setAttribute('aria-label', 'システム通知');
    document.body.appendChild(region);
  }

  // ariaNotify 未対応ブラウザ向けの単一ポリライトライブリージョン
  let liveFallback = document.getElementById('tanaka-toast-live');
  if (!liveFallback) {
    liveFallback = document.createElement('div');
    liveFallback.id = 'tanaka-toast-live';
    liveFallback.setAttribute('aria-live', 'polite');
    liveFallback.className = 'visually-hidden';
    document.body.appendChild(liveFallback);
  }

  const pendingQueue = [];
  let toastController = null;

  /**
   * 表示中の複数トーストが重ならないよう下からの垂直オフセットを再計算する。
   */
  const restackToasts = () => {
    const activeToasts = Array.from(region.querySelectorAll('.toast-item'));
    let offset = 0;
    for (let i = activeToasts.length - 1; i >= 0; i -= 1) {
      const el = activeToasts[i];
      el.style.setProperty('--toast-stack-offset', `${offset}px`);
      offset += (el.getBoundingClientRect().height || 68) + 10;
    }
  };

  /**
   * 通知メッセージを表示し、必要に応じて一定時間後に自動消去する。
   * モーダルダイアログ表示中は背面で通知が失われないよう、ダイアログが閉じてから表示する。
   *
   * @param {string} message - 通知テキスト。
   * @param {{ title?: string, durationMs?: number }} [options] - 表示オプション。
   */
  function notify(message, options = {}) {
    if (document.querySelector('dialog:modal[open]')) {
      pendingQueue.push({ message, options });
      return;
    }

    const { title = 'System Notice', durationMs = 6500 } = options;
    const toast = document.createElement('div');
    toast.className = 'toast-item';
    toast.setAttribute('popover', 'manual');

    const body = document.createElement('div');
    const strong = document.createElement('strong');
    strong.textContent = title;
    const p = document.createElement('p');
    p.style.fontSize = 'var(--text-sm)';
    p.style.color = 'var(--ink-muted)';
    p.textContent = message;
    body.append(strong, p);

    const closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'icon-btn';
    closeBtn.setAttribute('aria-label', '通知を閉じる');
    closeBtn.textContent = '✕';

    toast.append(body, closeBtn);
    region.appendChild(toast);

    try {
      toast.showPopover?.();
    } catch {
      toast.classList.add(':popover-open');
    }
    restackToasts();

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

    let timerId = null;
    const triggerOrigin = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const dismiss = async () => {
      if (timerId) clearTimeout(timerId);
      const hadFocus = toast.contains(document.activeElement);
      await closeTopLayer(toast);
      toast.remove();
      restackToasts();

      if (hadFocus) {
        const nextBtn = region.querySelector('.toast-item button');
        if (nextBtn instanceof HTMLElement) nextBtn.focus();
        else if (triggerOrigin?.isConnected) triggerOrigin.focus();
      }
    };

    closeBtn.addEventListener('click', dismiss);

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

  // モーダル閉鎖時に保留キューを吐き出す
  document.addEventListener(
    'close',
    () => {
      if (!document.querySelector('dialog:modal[open]') && pendingQueue.length > 0) {
        const next = pendingQueue.shift();
        if (next) notify(next.message, next.options);
      }
    },
    true
  );

  toastController = { notify };
  return toastController;
}

let sharedToastNotify = null;

/**
 * 他モジュールから通知を発火するための公開ヘルパー。
 *
 * @param {string} message - 通知メッセージ。
 * @param {{ title?: string, durationMs?: number }} [options] - 表示オプション。
 */
export function notify(message, options = {}) {
  sharedToastNotify?.(message, options);
}

/**
 * 全ページ共通のコマンドパレット＆テーマ設定モーダルを構築・制御する。
 */
function initCommandPalette() {
  if (document.getElementById('command-palette-dialog')) return;

  const visits = recordPilgrimageVisit();
  const currentFile = getCurrentPageFile();

  const dialog = document.createElement('dialog');
  dialog.id = 'command-palette-dialog';
  dialog.className = 'app-dialog';
  dialog.setAttribute('closedby', 'any');
  dialog.setAttribute('aria-labelledby', 'palette-heading');

  const stationLinksHtml = SHIKOKU_STATIONS.map((s) => {
    const isStamped = visits.includes(s.file);
    const isCurrent = s.file === currentFile;
    return `
      <li style="min-inline-size:0;">
        <a class="nav-link" href="${s.file}" ${isCurrent ? 'aria-current="page"' : ''} style="flex-wrap:wrap;min-inline-size:0;max-inline-size:100%;gap:0.4rem;">
          <span style="min-inline-size:0;overflow-wrap:anywhere;"><span class="mono">${s.code}</span> ${s.title}</span>
          <span class="tag ${isStamped ? 'tag-shikoku' : ''}">${isStamped ? '印' : '未'} ${s.prefecture}</span>
        </a>
      </li>
    `;
  }).join('');

  dialog.innerHTML = `
    <div class="dialog-surface">
      <div class="dialog-header">
        <h1 id="palette-heading">四国システム指令パレット</h1>
        <button type="button" class="icon-btn" commandfor="command-palette-dialog" command="close" aria-label="パレットを閉じる">✕ 閉じる</button>
      </div>
      <div class="field">
        <label for="palette-filter">ページ・札所をフィルタ</label>
        <input id="palette-filter" type="search" placeholder="例: Lab, 四国, 鳴門, お問い合わせ..." autofocus>
      </div>
      <nav aria-label="全10ページクイック移動">
        <ul id="palette-list" style="list-style:none;display:grid;gap:0.25rem;max-block-size:15rem;overflow-x:hidden;overflow-y:auto;scrollbar-gutter:stable;">
          ${stationLinksHtml}
        </ul>
      </nav>
      <fieldset class="choice-group">
        <legend>外観テーマ設定（3状態）</legend>
        <div class="choice-row">
          <input type="radio" id="theme-system" name="theme-mode" value="system">
          <label for="theme-system" data-system-scheme-label>システム連動</label>
        </div>
        <div class="choice-row">
          <input type="radio" id="theme-light" name="theme-mode" value="light">
          <label for="theme-light">ライト（瀬戸内の朝凪）</label>
        </div>
        <div class="choice-row">
          <input type="radio" id="theme-dark" name="theme-mode" value="dark">
          <label for="theme-dark">ダーク（鳴門の夜潮）</label>
        </div>
      </fieldset>
      <p class="mono" style="font-size:var(--text-xs);color:var(--ink-muted);">
        デジタルお遍路スタンプ: ${visits.length} / ${SHIKOKU_STATIONS.length} 巡礼完了 ・ ショートカット Ctrl+K / ⌘K
      </p>
    </div>
  `;

  document.body.appendChild(dialog);

  // パレット内のフィルタリング
  const filterInput = dialog.querySelector('#palette-filter');
  const listItems = Array.from(dialog.querySelectorAll('#palette-list > li'));
  filterInput?.addEventListener('input', () => {
    const q = filterInput.value.trim().toLowerCase();
    for (const li of listItems) {
      const match = li.textContent.toLowerCase().includes(q);
      li.hidden = !match;
    }
  });

  // Ctrl+K / Cmd+K でコマンドパレットを開く
  document.addEventListener('keydown', (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
      event.preventDefault();
      if (dialog.open) {
        closeTopLayer(dialog);
      } else {
        dialog.showModal();
      }
    }
  });
}

/**
 * ページ初期化エントリポイント。
 */
document.addEventListener('DOMContentLoaded', () => {
  initCommandPalette();
  initThemeController();
  initResponsiveNavbar();
  initDialogAndInvokerEnhancements();
  initSpotlights();

  const toaster = createToastManager();
  sharedToastNotify = toaster.notify;
  window.TanakaSite = {
    ...(window.TanakaSite || {}),
    notify: toaster.notify,
    closeTopLayer,
    getPilgrimageVisits,
    SHIKOKU_STATIONS,
  };
});
