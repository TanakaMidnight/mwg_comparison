/**
 * @fileoverview Contact & 結願証明書ページ専用モジュール。
 * フォームのリアルタイムJSONプレビュー・バリデーション送信処理と、
 * Canvas APIによる「四国十ヶ所お遍路・デジタル結願証明書」描画＆PNGダウンロードを提供する。
 */

(() => {
  "use strict";

  /**
   * お問い合わせフォームを初期化する。
   */
  function initContactForm() {
    const form = document.getElementById("contact-form");
    const preview = document.getElementById("payload-json-preview");
    const msgInput = document.getElementById("contact-message");
    const countEl = document.getElementById("char-count");
    const resultBanner = document.getElementById("contact-submit-result");
    if (!form) return;

    const updatePreview = () => {
      const data = Object.fromEntries(new FormData(form).entries());
      data.timestamp = new Date().toISOString();
      data.visitedPages = window.TanakaApp?.getVisitedStamps().length || 1;
      if (preview) preview.textContent = JSON.stringify(data, null, 2);
      if (countEl && msgInput) countEl.textContent = `${msgInput.value.length} / 800 文字`;
    };

    form.addEventListener("input", updatePreview);
    updatePreview();

    form.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!form.checkValidity()) {
        form.reportValidity();
        return;
      }
      window.TanakaVisual?.launchConfetti();
      window.TanakaAudio?.playKotoNote(587.33);
      if (resultBanner) {
        resultBanner.hidden = false;
        resultBanner.innerHTML = `
          <strong>🎉 お問い合わせデータを受理（デモ検証完了）しました！</strong>
          <p class="text-secondary mt-1" style="font-size:0.86rem;">
            ご連絡ありがとう！四国魂を込めて必ず返信するけん、ちょっこり待っとってね。（※静的サイトのためサーバー送信は行わず、ブラウザ上でバリデーションとペイロード生成を完結させています）
          </p>
        `;
      }
      window.TanakaApp?.showToast("送信テスト完了！まっことありがとう！", "✉️");
    });
  }

  /**
   * 結願証明書Canvasを描画・更新する。
   */
  function initCertificate() {
    const canvas = document.getElementById("certificate-canvas");
    const statusText = document.getElementById("certificate-status-text");
    const nameInput = document.getElementById("cert-visitor-name");
    const downloadBtn = document.getElementById("cert-download-btn");
    if (!canvas) return;

    const ctx = canvas.getContext("2d");

    const drawCert = () => {
      const stamps = window.TanakaApp?.getVisitedStamps() || [];
      const total = window.TanakaApp?.PAGES.length || 10;
      const isComplete = stamps.length >= total;
      const visitorName = (nameInput?.value || "").trim() || "尊き旅人（Guest）";

      if (statusText) {
        statusText.innerHTML = isComplete
          ? `<span class="badge badge-amber">🎉 全10札所踏破！正式な結願証明書を発行できます</span>`
          : `<span class="badge badge-cyan">現在 ${stamps.length}/${total} 札所踏破中（全ページ巡ると金印・結願版になります）</span>`;
      }

      const w = 900;
      const h = 540;
      canvas.width = w;
      canvas.height = h;

      // 讃岐和紙グラデーション背景
      const bg = ctx.createLinearGradient(0, 0, w, h);
      bg.addColorStop(0, "#fdfbf7");
      bg.addColorStop(1, "#f3ebd9");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      // 阿波藍の外枠と二重罫線
      ctx.strokeStyle = "#1e3a8a";
      ctx.lineWidth = 10;
      ctx.strokeRect(20, 20, w - 40, h - 40);
      ctx.strokeStyle = isComplete ? "#d97706" : "#0284c7";
      ctx.lineWidth = 2.5;
      ctx.strokeRect(34, 34, w - 68, h - 68);

      // タイトル
      ctx.fillStyle = "#1e293b";
      ctx.textAlign = "center";
      ctx.font = "bold 34px serif";
      ctx.fillText(isComplete ? "四国ポートフォリオ十ヶ所 結願之証" : "四国ポートフォリオ巡礼 参拝途中証", w / 2, 108);

      ctx.font = "600 15px monospace";
      ctx.fillStyle = "#0369a1";
      ctx.fillText("TANAKA SYSTEMS ENGINEER PORTFOLIO // 33.8°N 133.5°E", w / 2, 142);

      // 宛名
      ctx.fillStyle = "#0f172a";
      ctx.font = "bold 28px sans-serif";
      ctx.fillText(`${visitorName} 殿`, w / 2, 220);

      // 本文
      ctx.fillStyle = "#334155";
      ctx.font = "18px sans-serif";
      const line1 = isComplete
        ? "貴殿は当ポートフォリオの第一番から第十番札所まで全てを巡礼し、"
        : `貴殿は現在 ${stamps.length} / ${total} 箇所の札所を巡礼し、`;
      const line2 = isComplete
        ? "バニラWeb標準技術の真髄と四国魂を完遂されたことをここに証します。"
        : "全札所踏破に向けて四国技術を体験中であることを記します。";
      ctx.fillText(line1, w / 2, 286);
      ctx.fillText(line2, w / 2, 320);

      // 踏破率スタンプバー
      ctx.fillStyle = "#e2e8f0";
      ctx.fillRect(190, 365, 520, 14);
      ctx.fillStyle = isComplete ? "#d97706" : "#0284c7";
      ctx.fillRect(190, 365, 520 * (stamps.length / total), 14);

      // 日付と署名
      ctx.textAlign = "left";
      ctx.fillStyle = "#475569";
      ctx.font = "15px monospace";
      ctx.fillText(`Date: ${new Date().toLocaleDateString("ja-JP")}`, 80, 460);
      ctx.fillText(`Stamps: ${stamps.length}/${total}`, 80, 486);

      ctx.textAlign = "right";
      ctx.font = "bold 20px serif";
      ctx.fillStyle = "#1e3a8a";
      ctx.fillText("四国出身システムエンジニア Tanaka", w - 150, 468);

      // 朱印（丸印）
      ctx.save();
      ctx.translate(w - 105, 445);
      ctx.rotate(-0.18);
      ctx.strokeStyle = isComplete ? "#dc2626" : "#64748b";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 40, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = isComplete ? "#dc2626" : "#64748b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = "bold 16px serif";
      ctx.fillText(isComplete ? "結願" : "巡礼中", 0, -8);
      ctx.font = "bold 12px serif";
      ctx.fillText("田中之印", 0, 12);
      ctx.restore();
    };

    nameInput?.addEventListener("input", drawCert);
    downloadBtn?.addEventListener("click", () => {
      const link = document.createElement("a");
      link.download = "tanaka-shikoku-ohenro-certificate.png";
      link.href = canvas.toDataURL("image/png");
      link.click();
      window.TanakaAudio?.playClick();
      window.TanakaApp?.showToast("結願証明書PNGをダウンロードしたけんね！", "📜");
    });

    // 初回スタンプ反映後に描画
    window.setTimeout(drawCert, 150);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initContactForm();
    initCertificate();
  });
})();
