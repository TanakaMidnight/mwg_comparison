/**
 * @fileoverview Cross-Document View Transitions（MPAページ遷移）の初期設定スクリプト。
 * レンダーブロック（async blocking="render"）で読み込み、初回描画前に pagereveal / pageswap を登録する。
 */

(() => {
  'use strict';

  /** ポートフォリオ10ページの論理的な並び順（方向付き遷移アニメーション判定に使用） */
  const PAGE_ORDER = [
    'index.html',
    'about.html',
    'projects.html',
    'project-setouchi.html',
    'project-uzushio.html',
    'skills.html',
    'lab.html',
    'shikoku.html',
    'articles.html',
    'contact.html',
  ];

  /**
   * URL文字列から正規化されたページファイル名を抽出する。
   *
   * @param {string} rawUrl - 対象のURL文字列。
   * @returns {string} 正規化されたHTMLファイル名。
   */
  function extractPageName(rawUrl) {
    try {
      const parsed = new URL(rawUrl, window.location.href);
      const segments = parsed.pathname.split('/').filter(Boolean);
      const last = segments.at(-1) ?? 'index.html';
      return last.endsWith('.html') ? last : 'index.html';
    } catch {
      return 'index.html';
    }
  }

  /**
   * 遷移元と遷移先の順序インデックスを比較し、遷移方向タイプを決定する。
   *
   * @param {string} fromPage - 遷移元ファイル名。
   * @param {string} toPage - 遷移先ファイル名。
   * @returns {'forward' | 'backward' | null} 方向タイプ。同一または不明なら null。
   */
  function resolveDirectionType(fromPage, toPage) {
    const fromIdx = PAGE_ORDER.indexOf(fromPage);
    const toIdx = PAGE_ORDER.indexOf(toPage);
    if (fromIdx === -1 || toIdx === -1 || fromIdx === toIdx) {
      return null;
    }
    return toIdx > fromIdx ? 'forward' : 'backward';
  }

  /**
   * 送信側ページ遷移（pageswap）時に、ケーススタディへのモーフ用ViewTransition名を一時付与する。
   */
  window.addEventListener('pageswap', (event) => {
    if (!event.viewTransition) return;

    const targetEntry = event.activation?.entry;
    if (!targetEntry) return;

    const toPage = extractPageName(targetEntry.url);
    if (toPage !== 'project-setouchi.html' && toPage !== 'project-uzushio.html') {
      return;
    }

    // 該当詳細ページを指すカードのタイトル要素を一時的にモーフ対象としてマーク
    const matchingLink = document.querySelector(`a[href$="${toPage}"]`);
    const cardTitle = matchingLink?.closest('article, .card')?.querySelector('[data-morph-title]');
    if (cardTitle) {
      cardTitle.style.viewTransitionName = '--case-title';
      cardTitle.style.viewTransitionClass = 'morph';
    }
  });

  /**
   * 受信側ページ表示（pagereveal）時に方向判定と動的モーフ設定を行い、完了後にbfcache阻害を防ぐため必ず破棄する。
   */
  window.addEventListener('pagereveal', async (event) => {
    if (!event.viewTransition) return;

    const activation = window.navigation?.activation;
    const fromUrl = activation?.from?.url;
    const entryUrl = activation?.entry?.url || window.location.href;
    const toPage = extractPageName(entryUrl);

    if (fromUrl) {
      const fromPage = extractPageName(fromUrl);
      const direction = resolveDirectionType(fromPage, toPage);
      if (direction) {
        event.viewTransition.types.add(direction);
      }
    }

    // 一覧/トップから詳細ページへ来た場合、見出しH1を一時的に --case-title へ接続する
    const caseHeading = document.getElementById('case-title');
    let assignedMorph = false;
    if (caseHeading && fromUrl) {
      const fromPage = extractPageName(fromUrl);
      if (fromPage === 'index.html' || fromPage === 'projects.html') {
        caseHeading.style.viewTransitionName = '--case-title';
        caseHeading.style.viewTransitionClass = 'morph';
        assignedMorph = true;
      }
    }

    try {
      await event.viewTransition.ready;
    } catch (error) {
      // タイムアウトや重複でスキップされた場合の InvalidStateError は正常系として無視する
      if (error?.name !== 'InvalidStateError') {
        throw error;
      }
    } finally {
      // MANDATORY: 遷移終了後に動的な view-transition-name をクリアし、bfcache復帰と次回遷移を正常に保つ
      if (assignedMorph && caseHeading) {
        try {
          await event.viewTransition.finished;
        } finally {
          caseHeading.style.viewTransitionName = '';
          caseHeading.style.viewTransitionClass = '';
        }
      }
    }
  });
})();
