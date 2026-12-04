/**
 * @fileoverview Home, About, Skillsページ専用のインタラクティブ機能。
 * WebGL2ヒーロー背景起動、四国4県マップ対話、数値カウントアップ、
 * バニラCanvasレーダーチャートモーフィングを担当する。
 */

(() => {
  "use strict";

  /**
   * 四国4県のエンジニアリング・プロフィールデータ。
   */
  const PREFECTURE_DATA = {
    kagawa: {
      name: "香川県（讃岐）",
      badge: "讃岐うどん的・堅牢バックエンド",
      color: "var(--accent-sanuki)",
      dialect: "「コシのある設計にしとかんと、負荷がかかった時にブチッと切れるけんね！」",
      tech: "Go / Rust / PostgreSQL / 分散トランザクション設計",
      detail: "日本最小の県ながら密度の濃い知恵が詰まった讃岐のように、少ないリソースで高スループット・高弾性（コシ）を発揮するバックエンドとDB設計を得意としています。"
    },
    tokushima: {
      name: "徳島県（阿波）",
      badge: "鳴門渦潮的・非同期ストリーム処理",
      color: "var(--accent-naruto)",
      dialect: "「同じ阿呆ならコード書かにゃ損々！渦潮みたいにイベントを高速循環させるんよ！」",
      tech: "WebGL2 / GLSL / WebSocket / イベント駆動アーキテクチャ",
      detail: "鳴門海峡の激しい潮流が生む渦潮のように、大量の非同期データストリームやリアルタイム可視化を淀みなく捌くシステムとシェーダー表現を愛しています。"
    },
    ehime: {
      name: "愛媛県（伊予）",
      badge: "しまなみ海道的・美しい結合とUI/UX",
      color: "var(--accent-iyokan)",
      dialect: "「モジュール同士をしまなみの橋みたいに綺麗につないだら、えらい気持ちええUIになるんよ。」",
      tech: "Vanilla Web Components / CSS @layer / アクセシビリティ / デザインシステム",
      detail: "多島美を繋ぐしまなみ海道のように、疎結合なマイクロサービスと直感的で温かいユーザー体験（道後温泉のような心地よさ）を架橋します。"
    },
    kochi: {
      name: "高知県（土佐）",
      badge: "黒潮＆よさこい的・突破力インフラ",
      color: "var(--accent-tosa)",
      dialect: "「太平洋の荒波にも負けんインフラ組むき、本番トラフィックが来てもまっこと安心やき！」",
      tech: "Kubernetes / Terraform / eBPF監視 / ゼロトラストセキュリティ",
      detail: "土佐の太平洋に面したダイナミックなスケール感と『いごっそう（頑固なこだわり）』精神で、妥協のないSRE・高可用性クラウド基盤を構築します。"
    }
  };

  /**
   * Homeページのヒーローシェーダーと四国SVGマップを初期化する。
   */
  function initHome() {
    const heroCanvas = document.getElementById("hero-canvas");
    if (heroCanvas && window.TanakaVisual) {
      const controller = new window.TanakaVisual.NarutoVisualController(heroCanvas);
      const badge = document.getElementById("render-backend-badge");
      if (badge) {
        badge.textContent = controller.backend === "webgl2"
          ? "⚡ WebGL2 GLSL Shader Active"
          : "⚡ Canvas2D Physics Fallback";
      }
    }

    // 四国4県マップ対話
    const infoBox = document.getElementById("pref-info-box");
    const regions = document.querySelectorAll(".pref-region");
    if (infoBox && regions.length > 0) {
      const selectPref = (key) => {
        const data = PREFECTURE_DATA[key];
        if (!data) return;
        regions.forEach((r) => r.classList.toggle("is-active", r.dataset.pref === key));
        infoBox.innerHTML = `
          <div style="display:flex; flex-wrap:wrap; align-items:center; justify-content:space-between; gap:0.5rem; margin-bottom:0.45rem;">
            <strong style="font-size:1.05rem;">📍 ${data.name}</strong>
            <span class="badge badge-cyan">${data.badge}</span>
          </div>
          <p style="font-size:0.86rem; color:var(--accent-iyokan); margin-bottom:0.35rem;">${data.dialect}</p>
          <p class="text-secondary" style="font-size:0.84rem; margin-bottom:0.4rem;">${data.detail}</p>
          <div class="mono text-accent" style="font-size:0.76rem;">Stack: ${data.tech}</div>
        `;
      };

      regions.forEach((region) => {
        const key = region.dataset.pref;
        region.addEventListener("click", () => {
          selectPref(key);
          window.TanakaAudio?.playClick();
        });
        region.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectPref(key);
          }
        });
      });

      selectPref("tokushima");
    }

    // 隠しインタラクション: 讃岐うどんコシ打ちボタン
    const udonBtn = document.getElementById("udon-knead-btn");
    if (udonBtn) {
      let count = 0;
      udonBtn.addEventListener("click", () => {
        count++;
        udonBtn.style.transform = `scale(${1 + Math.min(count * 0.02, 0.16)}, ${Math.max(0.84, 1 - count * 0.02)})`;
        window.setTimeout(() => { udonBtn.style.transform = ""; }, 180);
        window.TanakaAudio?.playKotoNote(293.66 + (count % 5) * 44);
        if (count === 5) {
          udonBtn.textContent = "🍜 極上讃岐コシ達成！(5/5)";
          window.TanakaApp?.showToast("おおっ、うどんのコシが最高潮（SLA 99.999%）になったけん！", "🍜");
          window.TanakaVisual?.launchConfetti();
        } else if (count > 5) {
          udonBtn.textContent = `🍜 極上讃岐コシ達成！(+${count - 5})`;
        } else {
          udonBtn.textContent = `🍜 讃岐うどんのコシを鍛える (${count}/5)`;
        }
      });
    }

    // 数値カウントアップアニメーション
    const counters = document.querySelectorAll("[data-count-to]");
    if (counters.length > 0) {
      const obs = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          const el = entry.target;
          const target = Number(el.dataset.countTo || 0);
          const suffix = el.dataset.suffix || "";
          const start = performance.now();
          const duration = 1200;

          const step = (now) => {
            const p = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            el.textContent = `${Math.round(target * eased)}${suffix}`;
            if (p < 1) requestAnimationFrame(step);
          };
          requestAnimationFrame(step);
          obs.unobserve(el);
        });
      }, { threshold: 0.4 });
      counters.forEach((c) => obs.observe(c));
    }
  }

  /**
   * Skillsページのモーフィング・レーダーチャートを初期化する。
   */
  function initSkillsRadar() {
    const canvas = document.getElementById("skills-radar-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const datasets = {
      all: {
        label: "総合バランス (Full-Stack SE)",
        axes: ["Frontend / Web標準", "Backend / Go・Rust", "Cloud / K8s・IaC", "Graphics / WebGL", "DB / 分散設計", "Security / SRE"],
        values: [96, 94, 90, 88, 92, 87],
        color: "#22d3ee"
      },
      frontend: {
        label: "フロントエンド深掘り (Vanilla Mastery)",
        axes: ["HTML / A11y", "CSS Houdini / Motion", "WebGL2 / Canvas", "Web Audio / Worker", "Web Components", "Core Web Vitals"],
        values: [98, 97, 90, 92, 95, 96],
        color: "#fb923c"
      },
      backend: {
        label: "バックエンド＆基盤 (Sanuki Resilience)",
        axes: ["Go / 並行処理", "Rust / 高速化", "PostgreSQL / Tuning", "gRPC / Streaming", "K8s / Terraform", "Observability"],
        values: [95, 86, 93, 91, 90, 89],
        color: "#34d399"
      }
    };

    let currentKey = "all";
    let animatedValues = [...datasets.all.values];
    let targetValues = [...datasets.all.values];

    const draw = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const size = canvas.clientWidth || 380;
      if (canvas.width !== size * dpr) {
        canvas.width = size * dpr;
        canvas.height = size * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, size, size);

      const cx = size / 2;
      const cy = size / 2;
      // ラベルと頂点ドットが重ならず狭幅Canvasにも収まるよう外周余白を確保
      const maxR = size * 0.24;
      const ds = datasets[currentKey];
      const count = ds.axes.length;

      // テーマ変更を即座に反映した解決済みテキストRGBを取得（light-dark()直接取得を回避）
      const resolvedText = getComputedStyle(document.body).color || "#f1f5f9";

      // 背景の同心六角形グリッド
      for (let ring = 1; ring <= 5; ring++) {
        const r = (maxR * ring) / 5;
        ctx.beginPath();
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
          const x = cx + Math.cos(angle) * r;
          const y = cy + Math.sin(angle) * r;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = "rgba(148, 163, 184, 0.26)";
        ctx.lineWidth = 1;
        ctx.stroke();
      }

      // 放射線とラベル（角度に応じた外向きアライメント＋2行分割で重複・見切れを防止）
      ctx.font = "600 11px sans-serif";
      ctx.textBaseline = "middle";
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const x = cx + cosA * maxR;
        const y = cy + sinA * maxR;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(x, y);
        ctx.strokeStyle = "rgba(148, 163, 184, 0.28)";
        ctx.stroke();

        const labelR = maxR + 18;
        const lx = cx + cosA * labelR;
        const ly = cy + sinA * labelR;
        ctx.textAlign = cosA > 0.25 ? "left" : cosA < -0.25 ? "right" : "center";
        ctx.fillStyle = resolvedText;
        const parts = ds.axes[i].split(" / ");
        if (parts.length === 2) {
          ctx.fillText(parts[0], lx, ly - 7);
          ctx.fillText(parts[1], lx, ly + 7);
        } else {
          ctx.fillText(ds.axes[i], lx, ly);
        }
      }

      // スキルポリゴン補間描画
      let diff = 0;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        animatedValues[i] += (targetValues[i] - animatedValues[i]) * 0.14;
        diff += Math.abs(targetValues[i] - animatedValues[i]);
        const r = (maxR * animatedValues[i]) / 100;
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        const x = cx + Math.cos(angle) * r;
        const y = cy + Math.sin(angle) * r;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = `${ds.color}33`;
      ctx.fill();
      ctx.strokeStyle = ds.color;
      ctx.lineWidth = 2.5;
      ctx.stroke();

      // 頂点ドット
      for (let i = 0; i < count; i++) {
        const r = (maxR * animatedValues[i]) / 100;
        const angle = (Math.PI * 2 * i) / count - Math.PI / 2;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(angle) * r, cy + Math.sin(angle) * r, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = ds.color;
        ctx.fill();
      }

      ctx.restore();
      if (diff > 0.05) {
        requestAnimationFrame(draw);
      }
    };

    document.querySelectorAll("[data-radar-mode]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.radarMode;
        if (!datasets[mode]) return;
        currentKey = mode;
        targetValues = [...datasets[mode].values];
        document.querySelectorAll("[data-radar-mode]").forEach((b) => b.setAttribute("aria-pressed", String(b === btn)));
        const titleEl = document.getElementById("radar-dataset-label");
        if (titleEl) titleEl.textContent = datasets[mode].label;
        requestAnimationFrame(draw);
        window.TanakaAudio?.playClick();
      });
    });

    window.addEventListener("resize", () => requestAnimationFrame(draw));
    requestAnimationFrame(draw);
  }

  document.addEventListener("DOMContentLoaded", () => {
    initHome();
    initSkillsRadar();
  });
})();
