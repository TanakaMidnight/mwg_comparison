/**
 * @fileoverview Shikoku Playgroundページ専用モジュール。
 * 1) A* (A-Star) / BFS お遍路ルート探索アルゴリズム・ビジュアライザ
 * 2) Verlet積分による「讃岐うどんのコシ」物理シミュレーション
 * 3) Web Audio API 和音階（平調子）お琴インタラクティブ演奏＋FFT波形描画
 */

(() => {
  "use strict";

  /**
   * A* / Dijkstra 最短経路探索ビジュアライザを初期化する。
   */
  function initPathfinder() {
    const canvas = document.getElementById("pathfinder-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const cols = 28;
    const rows = 14;
    const start = { r: 2, c: 2 };
    const goal = { r: 11, c: 25 };

    // 0: 通行可, 1: 四国山地（壁）
    let grid = Array.from({ length: rows }, () => Array(cols).fill(0));
    const resetWalls = () => {
      grid = Array.from({ length: rows }, () => Array(cols).fill(0));
      // 初期配置: 石鎚山・剣山を模した山脈障害物
      for (let r = 1; r <= 9; r++) grid[r][9] = 1;
      for (let r = 4; r <= 12; r++) grid[r][18] = 1;
      grid[5][9] = 0; // 山間の峠
    };
    resetWalls();

    let visitedSet = new Set();
    let pathList = [];
    let isDrawing = false;
    let paintMode = 1;
    let animTimer = null;

    const renderGrid = () => {
      const w = canvas.clientWidth || 720;
      const h = canvas.clientHeight || 340;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      const cellW = w / cols;
      const cellH = h / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const key = `${r},${c}`;
          let fill = "#0f172a";
          if (grid[r][c] === 1) fill = "#475569";
          else if (visitedSet.has(key)) fill = "rgba(34, 211, 238, 0.28)";

          if (pathList.some((p) => p.r === r && p.c === c)) {
            fill = "#fb923c";
          }
          if (r === start.r && c === start.c) fill = "#34d399";
          if (r === goal.r && c === goal.c) fill = "#f43f5e";

          ctx.fillStyle = fill;
          ctx.fillRect(c * cellW + 1, r * cellH + 1, cellW - 2, cellH - 2);
        }
      }

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("発", (start.c + 0.5) * cellW, (start.r + 0.5) * cellH);
      ctx.fillText("終", (goal.c + 0.5) * cellW, (goal.r + 0.5) * cellH);
      ctx.restore();
    };

    const toggleCell = (e) => {
      const rect = canvas.getBoundingClientRect();
      const c = Math.floor(((e.clientX - rect.left) / rect.width) * cols);
      const r = Math.floor(((e.clientY - rect.top) / rect.height) * rows);
      if (r < 0 || r >= rows || c < 0 || c >= cols) return;
      if ((r === start.r && c === start.c) || (r === goal.r && c === goal.c)) return;
      grid[r][c] = paintMode;
      pathList = [];
      visitedSet.clear();
      renderGrid();
    };

    canvas.addEventListener("pointerdown", (e) => {
      const rect = canvas.getBoundingClientRect();
      const c = Math.floor(((e.clientX - rect.left) / rect.width) * cols);
      const r = Math.floor(((e.clientY - rect.top) / rect.height) * rows);
      if (r >= 0 && r < rows && c >= 0 && c < cols) {
        paintMode = grid[r][c] === 1 ? 0 : 1;
        isDrawing = true;
        toggleCell(e);
      }
    });
    canvas.addEventListener("pointermove", (e) => { if (isDrawing) toggleCell(e); });
    window.addEventListener("pointerup", () => { isDrawing = false; });

    const runSearch = (algo) => {
      if (animTimer) clearInterval(animTimer);
      visitedSet.clear();
      pathList = [];

      const open = [{ r: start.r, c: start.c, g: 0, f: 0 }];
      const cameFrom = new Map();
      const gScore = new Map([[`${start.r},${start.c}`, 0]]);
      const visitOrder = [];
      let found = false;

      const heuristic = (r, c) => (algo === "astar" ? Math.abs(r - goal.r) + Math.abs(c - goal.c) : 0);

      while (open.length > 0) {
        open.sort((a, b) => a.f - b.f);
        const curr = open.shift();
        const currKey = `${curr.r},${curr.c}`;

        if (curr.r === goal.r && curr.c === goal.c) {
          found = true;
          break;
        }

        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        for (const [dr, dc] of dirs) {
          const nr = curr.r + dr;
          const nc = curr.c + dc;
          if (nr < 0 || nr >= rows || nc < 0 || nc >= cols || grid[nr][nc] === 1) continue;
          const nKey = `${nr},${nc}`;
          const tentativeG = curr.g + 1;
          if (tentativeG < (gScore.get(nKey) ?? Infinity)) {
            cameFrom.set(nKey, curr);
            gScore.set(nKey, tentativeG);
            const f = tentativeG + heuristic(nr, nc);
            open.push({ r: nr, c: nc, g: tentativeG, f });
            visitOrder.push(nKey);
          }
        }
      }

      const finalPath = [];
      if (found) {
        let cur = goal;
        while (cur && !(cur.r === start.r && cur.c === start.c)) {
          finalPath.unshift(cur);
          cur = cameFrom.get(`${cur.r},${cur.c}`);
        }
      }

      const statusEl = document.getElementById("pathfinder-status");
      let stepIdx = 0;
      animTimer = setInterval(() => {
        for (let k = 0; k < 4 && stepIdx < visitOrder.length; k++) {
          visitedSet.add(visitOrder[stepIdx++]);
        }
        if (stepIdx >= visitOrder.length) {
          clearInterval(animTimer);
          pathList = finalPath;
          if (statusEl) {
            statusEl.textContent = found
              ? `${algo === "astar" ? "A*" : "Dijkstra"} 完了: 探索ノード ${visitOrder.length}個 / 最短歩数 ${finalPath.length}歩`
              : "山脈に阻まれルートが見つかりません！壁を消してみてね。";
          }
          window.TanakaAudio?.playClick();
        }
        renderGrid();
      }, 24);
    };

    document.getElementById("run-astar-btn")?.addEventListener("click", () => runSearch("astar"));
    document.getElementById("run-dijkstra-btn")?.addEventListener("click", () => runSearch("dijkstra"));
    document.getElementById("reset-walls-btn")?.addEventListener("click", () => {
      if (animTimer) clearInterval(animTimer);
      visitedSet.clear();
      pathList = [];
      resetWalls();
      renderGrid();
    });

    window.addEventListener("resize", renderGrid);
    renderGrid();
  }

  /**
   * 讃岐うどん Verlet物理シミュレーションを初期化する。
   */
  function initUdonPhysics() {
    const canvas = document.getElementById("udon-physics-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");

    const nodesCount = 22;
    let stiffness = 10; // 反復制約回数（＝うどんのコシ）
    const nodes = [];
    let draggedNode = null;

    const initNodes = () => {
      nodes.length = 0;
      const w = canvas.clientWidth || 600;
      const startX = w * 0.14;
      const span = (w * 0.72) / (nodesCount - 1);
      for (let i = 0; i < nodesCount; i++) {
        nodes.push({
          x: startX + i * span,
          y: 80,
          ox: startX + i * span,
          oy: 80,
          pinned: i === 0 || i === nodesCount - 1
        });
      }
    };

    const getPos = (e) => {
      const rect = canvas.getBoundingClientRect();
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top
      };
    };

    canvas.addEventListener("pointerdown", (e) => {
      const p = getPos(e);
      let best = null;
      let minDist = 42;
      for (const n of nodes) {
        if (n.pinned) continue;
        const d = Math.hypot(n.x - p.x, n.y - p.y);
        if (d < minDist) {
          minDist = d;
          best = n;
        }
      }
      draggedNode = best;
    });

    canvas.addEventListener("pointermove", (e) => {
      if (!draggedNode) return;
      const p = getPos(e);
      draggedNode.x = p.x;
      draggedNode.y = p.y;
    });

    window.addEventListener("pointerup", () => {
      if (draggedNode) {
        window.TanakaAudio?.playKotoNote(329.63);
        draggedNode = null;
      }
    });

    document.getElementById("udon-koshi-range")?.addEventListener("input", (e) => {
      stiffness = parseInt(e.target.value, 10);
      const lb = document.getElementById("udon-koshi-val");
      if (lb) lb.textContent = `コシLv.${stiffness}`;
    });

    document.getElementById("udon-bounce-btn")?.addEventListener("click", () => {
      const mid = nodes[Math.floor(nodes.length / 2)];
      if (mid) mid.oy -= 35;
      window.TanakaAudio?.playTaikoBeat();
    });

    const step = () => {
      const w = canvas.clientWidth || 600;
      const h = canvas.clientHeight || 280;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      const restLen = (w * 0.72) / (nodesCount - 1);

      // Verlet積分で速度を暗黙計算
      for (const n of nodes) {
        if (n.pinned || n === draggedNode) continue;
        const vx = (n.x - n.ox) * 0.985;
        const vy = (n.y - n.oy) * 0.985;
        n.ox = n.x;
        n.oy = n.y;
        n.x += vx;
        n.y += vy + 0.42; // 重力
      }

      // 制約反復（数値が大きいほど讃岐うどんらしい強いコシになる）
      for (let iter = 0; iter < stiffness; iter++) {
        for (let i = 0; i < nodes.length - 1; i++) {
          const a = nodes[i];
          const b = nodes[i + 1];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.001;
          const diff = (restLen - dist) / dist;
          const offX = dx * diff * 0.5;
          const offY = dy * diff * 0.5;
          if (!a.pinned && a !== draggedNode) { a.x -= offX; a.y -= offY; }
          if (!b.pinned && b !== draggedNode) { b.x += offX; b.y += offY; }
        }
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // どんぶりの器風ガイド
      ctx.strokeStyle = "rgba(251, 146, 60, 0.25)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(w / 2, h - 18, w * 0.36, Math.PI, 0, true);
      ctx.stroke();

      // 艶やかな太麺（讃岐うどん）描画
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#f8fafc";
      ctx.lineWidth = 14;
      ctx.beginPath();
      nodes.forEach((n, idx) => (idx === 0 ? ctx.moveTo(n.x, n.y) : ctx.lineTo(n.x, n.y)));
      ctx.stroke();

      // ハイライト光沢
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 4;
      ctx.stroke();

      // 支点ピン
      [nodes[0], nodes[nodes.length - 1]].forEach((pin) => {
        ctx.beginPath();
        ctx.arc(pin.x, pin.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = "#22d3ee";
        ctx.fill();
      });

      ctx.restore();
      requestAnimationFrame(step);
    };

    initNodes();
    window.addEventListener("resize", initNodes);
    requestAnimationFrame(step);
  }

  /**
   * 和音階（平調子）お琴シンセサイザー＆FFT波形描画を初期化する。
   */
  function initKotoSynth() {
    const strings = document.querySelectorAll(".koto-string");
    const fftCanvas = document.getElementById("koto-fft-canvas");
    if (strings.length === 0) return;

    const pluck = (btn) => {
      const freq = parseFloat(btn.dataset.freq || "293.66");
      window.TanakaAudio?.playKotoNote(freq);
      btn.classList.add("is-plucked");
      window.setTimeout(() => btn.classList.remove("is-plucked"), 220);
    };

    strings.forEach((btn) => {
      btn.addEventListener("click", () => pluck(btn));
    });

    // 数字キー 1〜7 で演奏できるショートカット
    document.addEventListener("keydown", (e) => {
      if (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA") return;
      const idx = parseInt(e.key, 10) - 1;
      if (idx >= 0 && idx < strings.length) {
        pluck(strings[idx]);
      }
    });

    document.getElementById("play-awa-beat-btn")?.addEventListener("click", () => {
      window.TanakaAudio?.playTaikoBeat();
    });

    if (fftCanvas) {
      const ctx = fftCanvas.getContext("2d");
      const drawFFT = () => {
        const w = fftCanvas.clientWidth || 400;
        const h = 110;
        if (fftCanvas.width !== w) {
          fftCanvas.width = w;
          fftCanvas.height = h;
        }
        ctx.clearRect(0, 0, w, h);
        const data = window.TanakaAudio?.getFrequencyData();
        const bars = 32;
        const barW = w / bars;
        for (let i = 0; i < bars; i++) {
          const val = data ? data[i] : 14 + Math.sin(performance.now() * 0.004 + i * 0.4) * 10;
          const bh = Math.max(4, (val / 255) * (h - 12));
          ctx.fillStyle = i % 2 === 0 ? "#22d3ee" : "#fb923c";
          ctx.fillRect(i * barW + 2, h - bh, barW - 4, bh);
        }
        requestAnimationFrame(drawFFT);
      };
      requestAnimationFrame(drawFFT);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    initPathfinder();
    initUdonPhysics();
    initKotoSynth();
  });
})();
