/**
 * @fileoverview Interactive CLI Terminalページ専用モジュール。
 * ポートフォリオ全体と連携する擬似シェル環境、コマンド履歴、四国ASCIIアート出力を提供する。
 */

(() => {
  "use strict";

  document.addEventListener("DOMContentLoaded", () => {
    const output = document.getElementById("terminal-output");
    const input = document.getElementById("terminal-input");
    if (!output || !input) return;

    const history = [];
    let historyIdx = -1;

    const printLine = (text, color = "") => {
      const div = document.createElement("div");
      if (color) div.style.color = color;
      div.textContent = text;
      output.appendChild(div);
      output.scrollTop = output.scrollHeight;
    };

    const SHIKOKU_ASCII = [
      "       ~ 瀬戸内海 (Seto Inland Sea) ~",
      "        ___  しまなみ海道    瀬戸大橋",
      "      /     \\___        ___/____",
      "    _/  愛媛    \\______/  香川  \\",
      "   /   (伊予)    | 讃岐 |  高松  \\",
      "  |   松山      /-------\\  徳島   |",
      "   \\     ______/   高知   \\_(鳴門)/",
      "    \\___/       (土佐・黒潮) \\___/",
      "          ~ 太平洋 (Pacific) ~"
    ].join("\n");

    const COMMANDS = {
      help: () => [
        "利用可能なコマンド一覧:",
        "  whoami          - エンジニア Tanaka の基本情報",
        "  shikoku         - 四国ASCIIマップと4県スタンスを表示",
        "  ls              - ポートフォリオ全10ページ（札所）一覧",
        "  cat profile.json- 経歴・スキルのJSON出力",
        "  udon            - 讃岐うどんベンチマークを実行",
        "  uzushio         - 鳴門の渦潮ステータスを確認",
        "  henro           - お遍路スタンプ進捗を表示",
        "  theme <mode>    - テーマ切替 (dark / light / sunset)",
        "  dialect <mode>  - 方言切替 (std / shikoku)",
        "  open <page>     - 指定ページへ遷移 (例: open lab)",
        "  clear           - 画面をクリア"
      ].join("\n"),

      whoami: () => "tanaka@shikoku-se (Origin: 33.8°N, 133.5°E / Role: Full-Stack & Systems Architect)",

      shikoku: () => SHIKOKU_ASCII + "\n\n[香川: コシのあるDB] [徳島: 渦潮ストリーム] [愛媛: しまなみUI] [高知: 黒潮SRE]",

      ls: () => (window.TanakaApp?.PAGES || [])
        .map((p) => `${String(p.num).padStart(2, "0")}  ${p.file.padEnd(16)} ${p.temple} (${p.area})`)
        .join("\n"),

      "cat profile.json": () => JSON.stringify({
        name: "Tanaka",
        origin: "Shikoku, Japan",
        philosophy: "Vanilla Web Mastery + Resilient Distributed Systems",
        stack: ["HTML5/CSS Houdini/JS", "WebGL2/WebAudio/Workers", "Go", "Rust", "Kubernetes", "PostgreSQL"],
        favoriteFood: ["Sanuki Udon", "Katsuo no Tataki", "Ehime Mikan", "Sudachi"]
      }, null, 2),

      udon: () => {
        window.TanakaAudio?.playKotoNote(392);
        return "🍜 [Sanuki Benchmark] コシ強度: 99.8% | 茹で時間: 11m00s | だしスループット: 120,000 bowls/sec — 異常なし！";
      },

      uzushio: () => {
        window.TanakaAudio?.playClick();
        return "🌀 [Naruto Telemetry] 潮流速度: 10.6 kt (大潮) | WebGL2渦潮シェーダー: 60fps 安定稼働中";
      },

      henro: () => {
        const stamps = window.TanakaApp?.getVisitedStamps() || [];
        return `⛩️ 現在の巡礼進捗: ${stamps.length} / 10 札所参拝済み [${stamps.join(", ")}]`;
      }
    };

    const execute = (raw) => {
      const cmd = raw.trim();
      if (!cmd) return;
      history.unshift(cmd);
      historyIdx = -1;

      printLine(`tanaka@shikoku:~$ ${cmd}`, "#22d3ee");

      const lower = cmd.toLowerCase();
      if (lower === "clear") {
        output.innerHTML = "";
        return;
      }

      if (COMMANDS[lower]) {
        printLine(COMMANDS[lower]());
        return;
      }

      if (lower.startsWith("theme ")) {
        const mode = lower.split(/\s+/)[1];
        window.TanakaApp?.applyTheme(mode, true);
        printLine(`テーマを '${mode}' に変更しました。`, "#34d399");
        return;
      }

      if (lower.startsWith("dialect ")) {
        const mode = lower.split(/\s+/)[1];
        window.TanakaApp?.applyDialect(mode, true);
        printLine(`方言モードを '${mode}' に切り替えました。`, "#fb923c");
        return;
      }

      if (lower.startsWith("open ")) {
        const target = lower.split(/\s+/)[1];
        const page = (window.TanakaApp?.PAGES || []).find(
          (p) => p.id === target || p.file === target || String(p.num) === target
        );
        if (page) {
          printLine(`Navigating to ${page.file} (${page.temple})...`, "#34d399");
          setTimeout(() => { window.location.href = page.file; }, 350);
        } else {
          printLine(`エラー: '${target}' に該当するページがありません。'ls' で一覧を確認してください。`, "#f43f5e");
        }
        return;
      }

      printLine(`command not found: ${cmd} ('help' と入力するとコマンド一覧が出ます)`, "#f43f5e");
    };

    // ウェルカムバナー
    printLine("=================================================================", "#38bdf8");
    printLine("  Tanaka Shikoku-OS v2026.12 (100% Vanilla Web Kernel)", "#38bdf8");
    printLine("  'help' でコマンド一覧、または下のクイックボタンをクリック！", "#94a3b8");
    printLine("=================================================================\n", "#38bdf8");

    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        execute(input.value);
        input.value = "";
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        if (historyIdx < history.length - 1) {
          historyIdx++;
          input.value = history[historyIdx];
        }
      } else if (e.key === "ArrowDown") {
        e.preventDefault();
        if (historyIdx > 0) {
          historyIdx--;
          input.value = history[historyIdx];
        } else {
          historyIdx = -1;
          input.value = "";
        }
      }
    });

    document.querySelectorAll("[data-cli-cmd]").forEach((btn) => {
      btn.addEventListener("click", () => {
        execute(btn.dataset.cliCmd);
        input.focus();
      });
    });
  });
})();
