/**
 * @fileoverview 再利用可能コンポーネント群のロジック実装モジュール。
 * - Interest Invokers (interestfor) のARIA自動結線とバニラフォールバック
 * - タブ (focusgroup / hidden="until-found" / beforematch)
 * - アコーディオン (details[name] / --toggle-all)
 * - 動的ソート (moveBefore + startViewTransition + role="status")
 * - 遅延フォーム検証 (:user-invalid + aria-invalid / ライブリージョン同期)
 * - Web Components (<tanaka-pilgrimage>, <tanaka-telemetry>)
 */

'use strict';

import { SHIKOKU_STATIONS, getPilgrimageVisits, notify } from './core.js';

/* ==========================================================================
   1. Interest Invokers (hovercard / interest-triggered-tooltips)
   ========================================================================== */

/**
 * [interestfor] を持つトリガーと popover="hint" ターゲットのARIA関連付けを行う。
 * スクリーンリーダーがブラウズモードで即座に認識できるよう、遅延結線せず初期構築時に一括適用する。
 *
 * @param {ParentNode} [root=document] - 探索対象のルートノード。
 */
export function wireInterestHints(root = document) {
  const ownedTriggers = wireInterestHints.ownedTriggers ?? (wireInterestHints.ownedTriggers = new WeakSet());

  const normalize = (str) => (str || '').replace(/\s+/g, ' ').trim();

  const getAccessibleName = (el) => {
    const labelledBy = el.getAttribute('aria-labelledby');
    if (labelledBy) {
      const text = labelledBy
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent ?? '')
        .join(' ');
      return normalize(text);
    }
    if (el.hasAttribute('aria-label')) {
      return normalize(el.getAttribute('aria-label'));
    }
    const clone = el.cloneNode(true);
    clone.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    let text = clone.textContent || '';
    clone.querySelectorAll('img[alt]').forEach((img) => {
      text += ` ${img.getAttribute('alt')}`;
    });
    return normalize(text) || normalize(el.getAttribute('title'));
  };

  for (const trigger of root.querySelectorAll('[interestfor]')) {
    const targetId = trigger.getAttribute('interestfor');
    const hint = targetId ? document.getElementById(targetId) : null;
    if (!hint || hint.getAttribute('popover') !== 'hint') continue;

    const hintText = normalize(hint.textContent);
    const triggerName = getAccessibleName(trigger);

    if (hintText && triggerName && hintText === triggerName) {
      continue;
    }

    if (!hint.hasAttribute('role')) {
      hint.setAttribute('role', 'tooltip');
    }

    if (!triggerName) {
      if (!trigger.hasAttribute('aria-labelledby')) {
        trigger.setAttribute('aria-labelledby', targetId);
      }
    } else if (
      trigger.getAttribute('popovertarget') === targetId ||
      trigger.getAttribute('commandfor') === targetId
    ) {
      if (!trigger.hasAttribute('aria-expanded')) {
        trigger.setAttribute('aria-expanded', String(hint.matches(':popover-open')));
        ownedTriggers.add(trigger);
      }
    } else if (!trigger.hasAttribute('aria-describedby')) {
      trigger.setAttribute('aria-describedby', targetId);
    }
  }

  // 一度だけグローバルのキャプチャ toggle リスナーを登録する
  if (!wireInterestHints.listenerBound) {
    wireInterestHints.listenerBound = true;

    document.addEventListener(
      'toggle',
      (event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement) || !target.id) return;
        const isOpen = event.newState === 'open';
        for (const trigger of document.querySelectorAll(`[interestfor="${CSS.escape(target.id)}"]`)) {
          if (ownedTriggers.has(trigger)) {
            trigger.setAttribute('aria-expanded', String(isOpen));
          }
        }
      },
      true
    );

    // popover="hint" 未対応ブラウザ向け: トグルチップを beforetoggle で "auto" に切替（manual残留防止）
    const probe = document.createElement('div');
    probe.setAttribute('popover', 'hint');
    if (probe.popover !== 'hint') {
      document.addEventListener(
        'beforetoggle',
        (event) => {
          const target = event.target;
          if (!(target instanceof HTMLElement) || !target.id) return;
          const isToggletip =
            target.getAttribute('popover') === 'hint' &&
            document.querySelector(`[popovertarget="${CSS.escape(target.id)}"]`);
          if (event.newState === 'open' && isToggletip) {
            target.setAttribute('popover', 'auto');
          }
        },
        true
      );
    }
  }
}

/**
 * interestfor ネイティブ実装が無い環境向けに、ホバー・フォーカス・Esc解除を補完する。
 */
function initInterestInvokerFallback() {
  if ('interestForElement' in HTMLButtonElement.prototype) return;

  const timers = new WeakMap();

  const positionFallback = (trigger, hint) => {
    if (window.CSS?.supports?.('position-area', 'block-end')) return;
    const tRect = trigger.getBoundingClientRect();
    const hRect = hint.getBoundingClientRect();
    let top = tRect.bottom + 8;
    if (top + hRect.height > window.innerHeight - 12) {
      top = Math.max(12, tRect.top - hRect.height - 8);
    }
    const left = Math.max(12, Math.min(tRect.left, window.innerWidth - hRect.width - 12));
    hint.style.position = 'fixed';
    hint.style.inset = 'auto';
    hint.style.top = `${top}px`;
    hint.style.left = `${left}px`;
    hint.style.margin = '0';
  };

  const showHint = (trigger, hint) => {
    clearTimeout(timers.get(hint));
    const timer = setTimeout(() => {
      // 他の hint ポップオーバーを閉じる（popover="hint" の相互排他を再現）
      for (const other of document.querySelectorAll('[popover="hint"]')) {
        if (other !== hint && other.matches(':popover-open')) {
          other.hidePopover?.();
        }
      }
      trigger.classList.add('interest-source');
      hint.classList.add('interest-target');
      try {
        hint.showPopover?.({ source: trigger });
      } catch {
        hint.classList.add(':popover-open');
      }
      positionFallback(trigger, hint);
    }, 180);
    timers.set(hint, timer);
  };

  const hideHint = (trigger, hint) => {
    clearTimeout(timers.get(hint));
    const timer = setTimeout(() => {
      if (trigger.matches(':hover, :focus-visible') || hint.matches(':hover, :focus-within')) {
        return;
      }
      trigger.classList.remove('interest-source');
      hint.classList.remove('interest-target');
      try {
        hint.hidePopover?.();
      } catch {
        hint.classList.remove(':popover-open');
      }
    }, 140);
    timers.set(hint, timer);
  };

  for (const trigger of document.querySelectorAll('[interestfor]')) {
    const targetId = trigger.getAttribute('interestfor');
    const hint = targetId ? document.getElementById(targetId) : null;
    if (!hint) continue;

    trigger.addEventListener('pointerenter', () => showHint(trigger, hint));
    trigger.addEventListener('focusin', () => showHint(trigger, hint));
    trigger.addEventListener('pointerleave', () => hideHint(trigger, hint));
    trigger.addEventListener('focusout', () => hideHint(trigger, hint));
    hint.addEventListener('pointerenter', () => clearTimeout(timers.get(hint)));
    hint.addEventListener('pointerleave', () => hideHint(trigger, hint));
  }

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    for (const hint of document.querySelectorAll('[popover="hint"]')) {
      if (hint.matches(':popover-open')) {
        hint.hidePopover?.();
      }
    }
  });
}

/* ==========================================================================
   2. タブコンポーネント (focusgroup / hidden="until-found" / beforematch)
   ========================================================================== */

/**
 * タブUIを初期化する。選択変更・ページ内検索連動・focusgroup未対応ブラウザの矢印移動を担う。
 */
function initTabs() {
  const supportsFocusGroup = Object.hasOwn(HTMLElement.prototype, 'focusGroup');

  for (const shell of document.querySelectorAll('.tabs-shell')) {
    const tablist = shell.querySelector('[focusgroup~="tablist"]');
    if (!tablist) continue;

    const tabs = Array.from(tablist.querySelectorAll('[role="tab"], button'));
    const panels = Array.from(shell.querySelectorAll('[role="tabpanel"]'));

    /**
     * 指定のタブを選択状態へ切り替える。
     *
     * @param {HTMLElement} activeTab - 有効化するタブ要素。
     * @param {boolean} [shouldScroll=true] - 選択タブを表示領域内へスクロールするか。
     */
    const selectTab = (activeTab, shouldScroll = true) => {
      const targetId = activeTab.id;
      tabs.forEach((tab) => {
        const isSelected = tab === activeTab;
        tab.setAttribute('aria-selected', String(isSelected));
        tab.toggleAttribute('focusgroupstart', isSelected);
        if (!supportsFocusGroup) {
          tab.tabIndex = isSelected ? 0 : -1;
        }
      });

      panels.forEach((panel) => {
        const match = panel.getAttribute('aria-labelledby') === targetId;
        if (match) {
          panel.removeAttribute('hidden');
          // フォーカス可能要素を含まないパネルでも閲覧できるよう tabindex="0" を制御
          if (!panel.querySelector('a[href], button, input, select, textarea')) {
            panel.tabIndex = 0;
          }
        } else {
          panel.hidden = 'until-found';
          panel.removeAttribute('tabindex');
        }
      });

      if (shouldScroll) {
        try {
          activeTab.scrollIntoView({ block: 'nearest', inline: 'nearest', container: 'nearest' });
        } catch {
          activeTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      }
    };

    // 初期 tabindex の整備
    const initialTab = tabs.find((t) => t.getAttribute('aria-selected') === 'true') || tabs[0];
    if (initialTab) selectTab(initialTab, false);

    // クリック選択 & フォーカス連動（selection follows focus）
    tablist.addEventListener('click', (event) => {
      const btn = event.target instanceof Element ? event.target.closest('button') : null;
      if (btn && tabs.includes(btn)) {
        selectTab(btn);
      }
    });

    // focusgroup 非対応環境での矢印キー移動フォールバック
    if (!supportsFocusGroup) {
      tablist.addEventListener('keydown', (event) => {
        const current = document.activeElement;
        const idx = tabs.indexOf(current);
        if (idx === -1) return;

        let nextIdx = idx;
        if (event.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
        else if (event.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') nextIdx = 0;
        else if (event.key === 'End') nextIdx = tabs.length - 1;
        else return;

        event.preventDefault();
        tabs[nextIdx].focus();
        selectTab(tabs[nextIdx]);
      });
    }

    // ページ内検索 (Ctrl+F) が隠れたパネルにヒットした際、対応タブも自動で開く
    shell.addEventListener('beforematch', (event) => {
      const panel = event.target instanceof Element ? event.target.closest('[role="tabpanel"]') : null;
      if (!panel) return;
      const tabId = panel.getAttribute('aria-labelledby');
      const matchingTab = tabId ? document.getElementById(tabId) : null;
      if (matchingTab) {
        selectTab(matchingTab);
      }
    });
  }
}

/* ==========================================================================
   3. アコーディオン制御 (details[name] フォールバック & --toggle-all)
   ========================================================================== */

/**
 * ネイティブアコーディオンの全展開コマンドと details[name] フォールバックを初期化する。
 */
function initAccordions() {
  // details[name] 未対応ブラウザ向けの排他制御補完
  if (!Object.hasOwn(HTMLDetailsElement.prototype, 'name')) {
    document.addEventListener(
      'toggle',
      (event) => {
        const details = event.target;
        if (!(details instanceof HTMLDetailsElement) || !details.open || !details.hasAttribute('name')) {
          return;
        }
        const groupName = CSS.escape(details.getAttribute('name'));
        for (const other of document.querySelectorAll(`details[name="${groupName}"]`)) {
          if (other !== details) other.open = false;
        }
      },
      { capture: true }
    );
  }

  // 一括開閉ボタン（--toggle-all）処理
  const runToggleAll = (accordion, sourceBtn) => {
    const expand = sourceBtn.getAttribute('aria-expanded') !== 'true';
    for (const details of accordion.querySelectorAll(':scope > details')) {
      details.open = expand;
    }
    sourceBtn.setAttribute('aria-expanded', String(expand));
  };

  document.addEventListener(
    'command',
    (event) => {
      if (event.command !== '--toggle-all') return;
      if (event.target instanceof HTMLElement && event.source instanceof HTMLElement) {
        runToggleAll(event.target, event.source);
      }
    },
    { capture: true }
  );

  // 個別の details 開閉時に「すべて展開/閉じる」ボタンの状態を同期
  document.addEventListener(
    'toggle',
    (event) => {
      const target = event.target;
      if (!(target instanceof HTMLDetailsElement)) return;
      const accordion = target.closest('.accordion');
      if (!accordion) return;
      const button = accordion.querySelector('[command="--toggle-all"]');
      if (!button) return;
      const items = Array.from(accordion.querySelectorAll(':scope > details'));
      const allOpen = items.length > 0 && items.every((d) => d.open);
      button.setAttribute('aria-expanded', String(allOpen));
    },
    { capture: true }
  );
}

/* ==========================================================================
   4. 動的ソート＆フィルタ (projects.html: moveBefore + startViewTransition)
   ========================================================================== */

/**
 * プロジェクト一覧の並び替えとカテゴリフィルタを初期化する。
 * 既存DOMノードを再生成せず moveBefore() で移動し、フォーカスや状態を保持したままアニメートする。
 */
function initDynamicProjectSort() {
  const grid = document.getElementById('projects-grid');
  if (!grid) return;

  const sortSelect = document.getElementById('project-sort');
  const categorySelect = document.getElementById('project-category');
  const statusEl = document.getElementById('projects-sort-status');
  const cards = Array.from(grid.querySelectorAll('.sortable-project'));

  const moveNode = Object.hasOwn(Element.prototype, 'moveBefore')
    ? (node) => grid.moveBefore(node, null)
    : (node) => grid.append(node);

  /**
   * カードの並び順と可視状態を計算し、View Transition で滑らかに適用する。
   */
  const applySortAndFilter = () => {
    const sortBy = sortSelect?.value ?? 'impact';
    const category = categorySelect?.value ?? 'all';

    const ordered = [...cards].sort((a, b) => {
      if (sortBy === 'year') {
        return Number(b.dataset.year) - Number(a.dataset.year);
      }
      if (sortBy === 'latency') {
        return Number(a.dataset.latency) - Number(b.dataset.latency);
      }
      return Number(b.dataset.impact) - Number(a.dataset.impact);
    });

    const updateDOM = () => {
      let visibleCount = 0;
      for (const card of ordered) {
        const matchesCat = category === 'all' || card.dataset.category === category;
        card.hidden = !matchesCat;
        if (matchesCat) visibleCount += 1;
        moveNode(card);
      }
      if (statusEl) {
        const sortLabel = sortSelect?.selectedOptions?.[0]?.textContent?.trim() ?? sortBy;
        const catLabel = categorySelect?.selectedOptions?.[0]?.textContent?.trim() ?? category;
        statusEl.textContent = `${catLabel} を ${sortLabel} で並び替えました。${visibleCount} 件表示中。`;
      }
    };

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion) {
      updateDOM();
      return;
    }

    // ページ全体の操作を止めない要素スコープ遷移を優先し、非対応なら document レベルへフォールバック
    if (typeof grid.startViewTransition === 'function') {
      grid.startViewTransition(updateDOM);
    } else if (typeof document.startViewTransition === 'function') {
      document.startViewTransition(updateDOM);
    } else {
      updateDOM();
    }
  };

  sortSelect?.addEventListener('change', applySortAndFilter);
  categorySelect?.addEventListener('change', applySortAndFilter);
}

/* ==========================================================================
   5. フォーム遅延検証 (:user-invalid + aria-invalid / polite live region 同期)
   ========================================================================== */

/**
 * コンタクトフォーム等のアクセシブルな遅延バリデーションを初期化する。
 */
function initAccessibleForms() {
  const forms = document.querySelectorAll('form[data-accessible-form]');
  if (!forms.length) return;

  const supportsUserInvalid = window.CSS?.supports?.('selector(:user-invalid)');
  const dirtyState = new WeakMap();
  const flagged = new WeakSet();
  const announced = new WeakSet();

  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.className = 'visually-hidden';
  document.body.append(announcer);

  let announceTimer = null;
  let announcedField = null;

  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute('aria-label')}: `);
    });
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };

  const announceError = (el) => {
    const error = el.dataset.error ? document.getElementById(el.dataset.error) : null;
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    // 次にフォーカスを受け取る要素の読み上げと衝突しないよう 500ms 遅延してアナウンスする
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const isFieldInvalid = (el) => {
    if (supportsUserInvalid) {
      return el.matches(':user-invalid');
    }
    return el.classList.contains('user-invalid-fallback');
  };

  const syncAria = (el, announce = false) => {
    if (!el.matches?.('input, select, textarea')) return;
    const invalid = isFieldInvalid(el);

    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  };

  for (const form of forms) {
    const controls = form.querySelectorAll('input, select, textarea');
    controls.forEach((el) => {
      if (!el.hasAttribute('aria-invalid')) {
        el.setAttribute('aria-invalid', 'false');
      }
    });

    // :user-invalid 未対応ブラウザ向けの WeakMap ベース対話追跡フォールバック
    if (!supportsUserInvalid) {
      const updateFallback = (input, announce = false) => {
        if (!input.checkValidity) return;
        const valid = input.validity.valid;
        input.classList.toggle('user-invalid-fallback', !valid);
        input.classList.toggle('user-valid-fallback', valid);
        syncAria(input, announce);
      };

      form.addEventListener(
        'blur',
        (e) => {
          const input = e.target;
          if (!input.checkValidity) return;
          const st = dirtyState.get(input) || { interacted: false, blurred: false };
          st.blurred = true;
          dirtyState.set(input, st);
          if (st.interacted) updateFallback(input, true);
        },
        true
      );

      form.addEventListener('input', (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        const st = dirtyState.get(input) || { interacted: false, blurred: false };
        st.interacted = true;
        dirtyState.set(input, st);
        if (st.blurred) updateFallback(input, false);
      });

      form.addEventListener('change', (e) => {
        const input = e.target;
        if (!input.checkValidity) return;
        const st = dirtyState.get(input) || { interacted: false, blurred: false };
        st.interacted = true;
        st.blurred = true;
        dirtyState.set(input, st);
        updateFallback(input, true);
      });

      form.addEventListener(
        'invalid',
        (e) => {
          const input = e.target;
          dirtyState.set(input, { interacted: true, blurred: true });
          announced.add(input);
          updateFallback(input, false);
        },
        true
      );
    } else {
      form.addEventListener('blur', (e) => syncAria(e.target, true), true);
      form.addEventListener('input', (e) => {
        if (e.target.hasAttribute('aria-invalid')) syncAria(e.target);
      });
      form.addEventListener('change', (e) => syncAria(e.target, true), true);
      form.addEventListener(
        'invalid',
        (e) => {
          announced.add(e.target);
          syncAria(e.target);
        },
        true
      );
    }

    form.addEventListener('reset', () => {
      setTimeout(() => {
        for (const el of controls) {
          dirtyState.delete(el);
          el.classList.remove('user-invalid-fallback', 'user-valid-fallback');
          syncAria(el);
        }
      });
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      if (!form.checkValidity()) {
        const firstInvalid = form.querySelector(':invalid');
        if (firstInvalid instanceof HTMLElement) {
          firstInvalid.focus();
        }
        return;
      }

      const submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;

      const formData = new FormData(form);
      const senderName = String(formData.get('full_name') || 'ゲスト');
      const topic = String(formData.get('inquiry_topic') || 'システム相談');

      setTimeout(() => {
        if (submitBtn) submitBtn.disabled = false;
        const successDialog = document.getElementById('contact-success-dialog');
        const summaryEl = document.getElementById('contact-success-summary');
        if (summaryEl) {
          summaryEl.textContent = `${senderName} 様からの「${topic}」に関する相談ペイロードをローカル検証完了しました（静的デモ環境のため外部送信は行われません）。`;
        }
        if (successDialog instanceof HTMLDialogElement) {
          successDialog.showModal();
        }
        window.TanakaSite?.notify?.(
          `${senderName} 様のお問い合わせ内容を受け付けました。`,
          { title: '送信シミュレーション完了' }
        );
        form.reset();
      }, 280);
    });
  }
}

/* ==========================================================================
   6. カスタム要素 (<tanaka-pilgrimage>, <tanaka-telemetry>)
   ========================================================================== */

/**
 * 四国デジタルお遍路（10ページ訪問進捗）を表示する自律型カスタム要素。
 * ElementInternals の CustomStateSet (:state(complete)) と ::part(badge) を公開する。
 */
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

  #render() {
    if (!this.#rendered) {
      this.#shadow.innerHTML = `
        <style>
          @layer base, theme;
          @layer base {
            :host {
              display: block;
              container-type: inline-size;
            }
            :host([hidden]) {
              display: none;
            }
            .box {
              display: flex;
              flex-wrap: wrap;
              align-items: center;
              justify-content: space-between;
              gap: 0.75rem;
              padding: 0.85rem 1.1rem;
              border-radius: 0.85rem;
              border: 1px solid var(--border-subtle, #cbd6e4);
              background: var(--bg-surface, #ffffff);
              color: var(--ink-primary, #0f1c36);
            }
            .meta {
              display: grid;
              gap: 0.25rem;
            }
            .title {
              font-weight: 750;
              font-size: 0.92rem;
            }
            .sub {
              font-size: 0.82rem;
              color: var(--ink-muted, #43536b);
            }
            .bar {
              inline-size: min(100%, 14rem);
              block-size: 0.55rem;
              border-radius: 999px;
              overflow: hidden;
              background: var(--bg-elevated, #eaf0f7);
              border: 1px solid var(--border-subtle, #cbd6e4);
            }
            .fill {
              block-size: 100%;
              background: var(--seto-cyan, #006b7d);
              transition: inline-size 0.35s ease;
            }
            .badge {
              font-family: var(--font-mono, monospace);
              font-size: 0.8rem;
              font-weight: 700;
              padding: 0.25rem 0.65rem;
              border-radius: 999px;
              border: 1px solid var(--seto-cyan, #006b7d);
            }
            :host(:state(complete)) .badge {
              background: var(--sanuki-emerald, #0f6e49);
              color: #ffffff;
              border-color: transparent;
            }
          }
        </style>
        <div class="box" part="surface">
          <div class="meta">
            <span class="title" part="title">四国デジタルお遍路（全10札所）</span>
            <span class="sub" part="subtitle"></span>
          </div>
          <div style="display:flex;align-items:center;gap:0.75rem;flex-wrap:wrap;">
            <div class="bar" aria-hidden="true"><div class="fill"></div></div>
            <span class="badge" part="badge"></span>
          </div>
        </div>
      `;
      this.#rendered = true;
    }
    this.#updateCount();
  }

  #updateCount() {
    const visits = getPilgrimageVisits();
    const total = SHIKOKU_STATIONS.length;
    const count = Math.min(visits.length, total);
    const pct = Math.round((count / total) * 100);
    const isComplete = count >= total;

    if (isComplete) this.#internals.states.add('complete');
    else this.#internals.states.delete('complete');

    const sub = this.#shadow.querySelector('.sub');
    const fill = this.#shadow.querySelector('.fill');
    const badge = this.#shadow.querySelector('.badge');

    if (sub) {
      sub.textContent = isComplete
        ? '全10札所を巡礼結願しました！四国のエンジニアリング魂を体感済み。'
        : `現在 ${count} / ${total} ページ踏破中。各ページを巡ってスタンプを集めよう。`;
    }
    if (fill) fill.style.inlineSize = `${pct}%`;
    if (badge) badge.textContent = `${count}/${total} (${pct}%)`;
  }
}

/**
 * 実行中ブラウザの最新Web Platform API対応状況をリアルタイム診断して表示するカスタム要素。
 */
class TanakaTelemetryElement extends HTMLElement {
  #shadow;
  #rendered = false;

  constructor() {
    super();
    this.#shadow = this.attachShadow({ mode: 'open' });
  }

  connectedCallback() {
    if (this.#rendered) return;
    this.#rendered = true;

    const probes = [
      { label: 'Cross-Doc VT', ok: 'onpagereveal' in window },
      { label: 'Scroll Timeline', ok: Boolean(window.CSS?.supports?.('(animation-timeline: view()) and (animation-range: entry)')) },
      { label: 'Anchor Pos', ok: Boolean(window.CSS?.supports?.('position-area: block-end')) },
      { label: 'Popover API', ok: Object.hasOwn(HTMLElement.prototype, 'popover') },
      { label: 'Invoker Cmd', ok: 'commandForElement' in HTMLButtonElement.prototype },
      { label: 'Base Select', ok: Boolean(window.CSS?.supports?.('appearance: base-select')) },
      { label: 'CSS @function', ok: Boolean(window.CSS?.supports?.('background: --x()')) || typeof window.CSSFunctionRule === 'function' },
      { label: 'moveBefore()', ok: Object.hasOwn(Element.prototype, 'moveBefore') },
    ];

    const chips = probes
      .map(
        (p) => `
        <li class="chip ${p.ok ? 'ok' : 'fb'}">
          <span aria-hidden="true">${p.ok ? '●' : '○'}</span>
          <span>${p.label}: ${p.ok ? 'Native' : 'Fallback'}</span>
        </li>
      `
      )
      .join('');

    this.#shadow.innerHTML = `
      <style>
        :host {
          display: block;
          container-type: inline-size;
        }
        :host([hidden]) {
          display: none;
        }
        .panel {
          padding: 1rem 1.2rem;
          border-radius: 1rem;
          border: 1px solid var(--border-subtle, #cbd6e4);
          background: var(--bg-surface, #ffffff);
          color: var(--ink-primary, #0f1c36);
        }
        .heading {
          margin: 0 0 0.65rem;
          font-family: var(--font-mono, monospace);
          font-size: 0.78rem;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: var(--seto-cyan, #006b7d);
        }
        ul {
          margin: 0;
          padding: 0;
          list-style: none;
          display: flex;
          flex-wrap: wrap;
          gap: 0.45rem;
        }
        .chip {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          padding: 0.25rem 0.6rem;
          border-radius: 999px;
          font-family: var(--font-mono, monospace);
          font-size: 0.76rem;
          border: 1px solid var(--border-subtle, #cbd6e4);
          background: var(--bg-elevated, #eaf0f7);
        }
        .chip.ok {
          border-color: var(--seto-cyan, #006b7d);
        }
      </style>
      <div class="panel" part="panel">
        <p class="heading">Browser Web-Platform Telemetry // Zero-Framework Native Runtime</p>
        <ul>${chips}</ul>
      </div>
    `;
  }
}

/* ==========================================================================
   7. hidden="until-found" の非対応ブラウザ展開フォールバック & 記事検索
   ========================================================================== */

/**
 * 記事一覧検索と hidden="until-found" フォールバックを初期化する。
 */
function initArticlesAndHiddenSearch() {
  if (!('onbeforematch' in HTMLElement.prototype)) {
    // 記事ページ等の汎用折り畳みに使われている until-found 要素（タブパネル除く）を露出させる
    for (const el of document.querySelectorAll('[hidden="until-found"]:not([role="tabpanel"])')) {
      el.removeAttribute('hidden');
    }
  }

  const searchInput = document.getElementById('article-search-input');
  const articleList = document.getElementById('articles-list');
  const searchStatus = document.getElementById('article-search-status');
  if (!searchInput || !articleList) return;

  const items = Array.from(articleList.querySelectorAll('.article-card'));
  const form = searchInput.closest('form');
  form?.addEventListener('submit', (e) => e.preventDefault());

  searchInput.addEventListener('input', () => {
    const q = searchInput.value.trim().toLowerCase();
    let count = 0;
    for (const item of items) {
      const hit = !q || item.textContent.toLowerCase().includes(q);
      item.hidden = !hit;
      if (hit) count += 1;
    }
    if (searchStatus) {
      searchStatus.textContent = `${count} 件の記事・登壇ログが一致しました。`;
    }
  });
}

/**
 * Labページの永続トースト発火ボタンと、Shikokuページの10札所スタンプ帳を描画・連携する。
 */
function initLabAndShikokuBindings() {
  const toastTrigger = document.getElementById('lab-toast-trigger');
  toastTrigger?.addEventListener('click', () => {
    notify('四国ラボより：popover="manual" と ariaNotify() を統合した永続トーストです。', {
      title: 'Lab Toast Dispatch',
    });
  });

  const stampGrid = document.getElementById('pilgrimage-stamp-grid');
  if (stampGrid) {
    const visits = getPilgrimageVisits();
    stampGrid.innerHTML = SHIKOKU_STATIONS.map((st) => {
      const ok = visits.includes(st.file);
      return `
        <li style="display:flex;align-items:center;justify-content:space-between;padding:0.55rem 0.75rem;border-radius:var(--radius-sm);border:1px solid var(--border-subtle);background:var(--bg-elevated);">
          <a href="${st.file}" style="font-weight:650;font-size:var(--text-sm);text-decoration:none;">
            <span class="mono">${st.code}</span> ${st.title}
          </a>
          <span class="tag ${ok ? 'tag-shikoku' : ''}">${ok ? '印 巡礼済' : '未訪問'}</span>
        </li>
      `;
    }).join('');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  if (!customElements.get('tanaka-pilgrimage')) {
    customElements.define('tanaka-pilgrimage', TanakaPilgrimageElement);
  }
  if (!customElements.get('tanaka-telemetry')) {
    customElements.define('tanaka-telemetry', TanakaTelemetryElement);
  }

  wireInterestHints(document);
  initInterestInvokerFallback();
  initTabs();
  initAccordions();
  initDynamicProjectSort();
  initAccessibleForms();
  initArticlesAndHiddenSearch();
  initLabAndShikokuBindings();
});
