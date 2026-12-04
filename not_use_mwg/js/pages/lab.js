/**
 * @fileoverview Tech Labページ専用モジュール。
 * 1) WebGL2シェーダーパラメータのリアルタイム操作
 * 2) Blob URL生成によるWeb Workerマルチスレッド並列計算ベンチマーク
 * 3) 実行環境の最新Web標準API対応診断マトリクス
 */

(() => {
  "use strict";

  /**
   * シェーダーラボを初期化する。
   */
  function initShaderLab() {
    const canvas = document.getElementById("lab-shader-canvas");
    if (!canvas || !window.TanakaVisual) return;

    const ctrl = new window.TanakaVisual.NarutoVisualController(canvas, {
      swirl: 2.6,
      speed: 1.0,
      density: 6.0,
      hueShift: 0.0
    });

    const backendEl = document.getElementById("lab-backend-status");
    if (backendEl) {
      backendEl.textContent = ctrl.backend === "webgl2"
        ? "WebGL2 GLSL 300 es"
        : "Canvas2D Physics Fallback";
    }

    const bindSlider = (id, key, labelId, suffix = "") => {
      const input = document.getElementById(id);
      const label = document.getElementById(labelId);
      if (!input) return;
      input.addEventListener("input", () => {
        const val = parseFloat(input.value);
        ctrl.setParams({ [key]: val });
        if (label) label.textContent = `${val.toFixed(1)}${suffix}`;
      });
    };

    bindSlider("slider-swirl", "swirl", "val-swirl");
    bindSlider("slider-speed", "speed", "val-speed", "x");
    bindSlider("slider-density", "density", "val-density");
    bindSlider("slider-hue", "hueShift", "val-hue");

    document.getElementById("lab-preset-naruto")?.addEventListener("click", () => {
      ctrl.setParams({ swirl: 4.5, speed: 1.6, density: 7.5, hueShift: 0.0 });
      syncSliders(4.5, 1.6, 7.5, 0.0);
      window.TanakaAudio?.playClick();
    });

    document.getElementById("lab-preset-sunset")?.addEventListener("click", () => {
      ctrl.setParams({ swirl: 1.8, speed: 0.8, density: 4.2, hueShift: 0.42 });
      syncSliders(1.8, 0.8, 4.2, 0.42);
      window.TanakaAudio?.playClick();
    });

    function syncSliders(swirl, speed, density, hue) {
      const setVal = (id, lId, v, s = "") => {
        const el = document.getElementById(id);
        const lb = document.getElementById(lId);
        if (el) el.value = String(v);
        if (lb) lb.textContent = `${v.toFixed(1)}${s}`;
      };
      setVal("slider-swirl", "val-swirl", swirl);
      setVal("slider-speed", "val-speed", speed, "x");
      setVal("slider-density", "val-density", density);
      setVal("slider-hue", "val-hue", hue);
    }
  }

  /**
   * 素数探索ワークロード（メインスレッド vs Blob Web Worker 比較用）。
   * @param {number} start - 探索開始整数。
   * @param {number} end - 探索終了整数。
   * @returns {number} 見つかった素数の個数。
   */
  function countPrimesRange(start, end) {
    let count = 0;
    for (let n = Math.max(2, start); n <= end; n++) {
      let isPrime = true;
      const limit = Math.sqrt(n);
      for (let d = 2; d <= limit; d++) {
        if (n % d === 0) {
          isPrime = false;
          break;
        }
      }
      if (isPrime) count++;
    }
    return count;
  }

  /**
   * Web Workerベンチマークラボを初期化する。
   */
  function initWorkerBenchmark() {
    const spinner = document.getElementById("ui-smoothness-spinner");
    const resultEl = document.getElementById("worker-bench-result");
    const runMainBtn = document.getElementById("bench-main-btn");
    const runWorkerBtn = document.getElementById("bench-worker-btn");

    if (!spinner || !resultEl) return;

    // UI滑らかさ確認用アニメーションループ（メインスレッドが固まると止まる）
    let angle = 0;
    const animateSpinner = () => {
      angle = (angle + 4) % 360;
      spinner.style.transform = `rotate(${angle}deg)`;
      requestAnimationFrame(animateSpinner);
    };
    requestAnimationFrame(animateSpinner);

    const MAX_N = 950000;

    runMainBtn?.addEventListener("click", () => {
      resultEl.textContent = "メインスレッドで計算中（スピナーが一瞬止まります）...";
      // テキスト更新を描画させてから同期重い処理を実行
      requestAnimationFrame(() => {
        setTimeout(() => {
          const t0 = performance.now();
          const total = countPrimesRange(2, MAX_N);
          const ms = Math.round(performance.now() - t0);
          resultEl.innerHTML = `<span class="badge badge-crimson">メインスレッド実行</span> 2〜${MAX_N.toLocaleString()} の素数: <strong>${total.toLocaleString()}個</strong>（所要: <strong>${ms}ms</strong> — この間UIスレッドがブロックされました）`;
        }, 30);
      });
    });

    runWorkerBtn?.addEventListener("click", () => {
      if (typeof Worker === "undefined") {
        resultEl.textContent = "このブラウザはWeb Workerに対応していません。";
        return;
      }

      const threads = Math.min(navigator.hardwareConcurrency || 4, 4);
      resultEl.textContent = `Blob Web Worker (${threads}並列) でバックグラウンド計算中（スピナーは60fps継続！）...`;

      const workerCode = `
        self.onmessage = function(e) {
          const { start, end } = e.data;
          let count = 0;
          for (let n = Math.max(2, start); n <= end; n++) {
            let ok = true;
            const lim = Math.sqrt(n);
            for (let d = 2; d <= lim; d++) {
              if (n % d === 0) { ok = false; break; }
            }
            if (ok) count++;
          }
          self.postMessage(count);
        };
      `;

      const blobUrl = URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" }));
      const t0 = performance.now();
      const chunk = Math.ceil(MAX_N / threads);
      let finished = 0;
      let totalPrimes = 0;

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
            const ms = Math.round(performance.now() - t0);
            resultEl.innerHTML = `<span class="badge badge-green">Blob Worker × ${threads}並列</span> 2〜${MAX_N.toLocaleString()} の素数: <strong>${totalPrimes.toLocaleString()}個</strong>（所要: <strong>${ms}ms</strong> — UIスレッド完全ノンブロック！）`;
            window.TanakaAudio?.playClick();
          }
        };
        w.postMessage({ start, end });
      }
    });
  }

  /**
   * 実行中ブラウザの最新API対応状況をテストし描画する。
   */
  function initCapabilitiesMatrix() {
    const grid = document.getElementById("capabilities-grid");
    const scoreEl = document.getElementById("capabilities-score");
    if (!grid) return;

    const canvasTest = document.createElement("canvas");
    const checks = [
      { name: "CSS View Transitions", ok: "startViewTransition" in document || CSS.supports("view-transition-name: test") },
      { name: "CSS Scroll-Driven Anim", ok: CSS.supports("animation-timeline: scroll()") },
      { name: "CSS @property (Houdini)", ok: typeof CSS !== "undefined" && typeof CSS.registerProperty === "function" },
      { name: "CSS oklch() & color-mix()", ok: CSS.supports("color: oklch(0.7 0.15 200)") && CSS.supports("color: color-mix(in oklch, red, blue)") },
      { name: "CSS :has() Selector", ok: CSS.supports("selector(:has(*))") },
      { name: "Popover API", ok: HTMLElement.prototype.hasOwnProperty("popover") },
      { name: "WebGL2 Graphics", ok: Boolean(canvasTest.getContext("webgl2")) },
      { name: "WebGPU Next-Gen API", ok: "gpu" in navigator },
      { name: "Web Workers (Blob)", ok: typeof Worker !== "undefined" },
      { name: "Web Audio API", ok: Boolean(window.AudioContext || window.webkitAudioContext) },
      { name: "OffscreenCanvas", ok: typeof OffscreenCanvas !== "undefined" },
      { name: "Custom Elements v1", ok: "customElements" in window }
    ];

    const passed = checks.filter((c) => c.ok).length;
    if (scoreEl) {
      scoreEl.textContent = `${passed} / ${checks.length} APIs Supported (${Math.round((passed / checks.length) * 100)}%)`;
    }

    grid.innerHTML = checks.map((c) => `
      <div class="card" style="padding:1rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
          <strong style="font-size:0.9rem;">${c.name}</strong>
          <span class="badge ${c.ok ? "badge-green" : "badge-amber"}">${c.ok ? "✓ 対応" : "○ 非対応"}</span>
        </div>
      </div>
    `).join("");
  }

  document.addEventListener("DOMContentLoaded", () => {
    initShaderLab();
    initWorkerBenchmark();
    initCapabilitiesMatrix();
  });
})();
