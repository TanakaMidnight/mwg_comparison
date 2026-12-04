/**
 * @fileoverview Projects, Case Study, Journalページ専用のインタラクティブ機能。
 * ネイティブ<dialog>によるプロジェクト詳細/記事リーダー展開、
 * SVGシステム構成図ノードの動的解説、スループット比較Canvasグラフを担当する。
 */

(() => {
  "use strict";

  /**
   * 制作実績の詳細データ（ネイティブ<dialog>モーダル用）。
   */
  const PROJECT_DETAILS = {
    setouchi: {
      title: "Setouchi TideMesh — 瀬戸内広域・潮位＆防災テレメトリー基盤",
      role: "テックリード / アーキテクト",
      metrics: ["秒間120万イベント処理", "P99遅延 14ms", "稼働率 99.99%"],
      summary: "瀬戸内海の島嶼部および四国沿岸320箇所のIoT潮位・風速センサーから送られる高頻度データを、エッジで集約しリアルタイムWebGLマップに配信する防災可視化プラットフォーム。",
      architecture: "Edge Rust Collector -> MQTT / gRPC -> Kafka風分散ログ -> Go Stream Aggregator -> WebSocket + WebGL2 Client",
      shikokuPoint: "鳴門海峡の急速な潮位変化（大潮時の渦潮発生予測）をミリ秒単位でモデル化し、来島海峡の潮流信号所とも連携できる設計にした点がこだわりです。"
    },
    sanuki: {
      title: "Sanuki Koshi Engine — 分散ジョブキュー＆弾性オートスケーラ",
      role: "バックエンド主任開発",
      metrics: ["スループット 4.2倍向上", "メモリ消費 -58%", "ゼロダウンタイム切替"],
      summary: "香川県の讃岐うどんの「コシ（押し戻す強さと粘り）」から着想を得た、スパイクアクセス時にジョブを落とさずバックプレッシャー制御で粘り強く捌くGo製分散スケジューラ。",
      architecture: "Consistent Hashing Ring -> Raft Consensus -> Redis Streams + PostgreSQL Partitioning",
      shikokuPoint: "「昼ピークの製麺所みたいに一気に注文が来ても絶対に麺（キュー）を切らさん！」を合言葉に、適応型レートリミッタを設計しました。"
    },
    iyokan: {
      title: "Shimanami Design System — フレームワーク非依存Web Components基盤",
      role: "フロントエンドアーキテクト",
      metrics: ["バンドルサイズ 18KB (gzip)", "Lighthouse 100点満点", "React/Vue/素HTML全対応"],
      summary: "React・Vue・レガシーシステムが混在する複数プロダクトをしまなみ海道の橋のように繋ぐため、Shadow DOM + CSS @layer + Custom Elementsのみで構築した超軽量デザインシステム。",
      architecture: "Web Components v1 + Constructable Stylesheets + Popover API + View Transitions",
      shikokuPoint: "しまなみ海道の6つの橋が自転車道で一本の道になるように、技術スタックが違っても同じUXで横断できるように設計しました。"
    },
    kuroshio: {
      title: "Kuroshio ZeroTrust — eBPFリアルタイム異常検知プローブ",
      role: "インフラ・セキュリティエンジニア",
      metrics: ["検知オーバーヘッド <1.2%", "異常通信遮断 0.8ms", "K8s 400ノード稼働"],
      summary: "高知沖を流れる黒潮の力強さと透明度にインスパイアされた、Linuxカーネル空間でシステムコールとパケットを低負荷監査するクラウドネイティブセキュリティエージェント。",
      architecture: "Linux eBPF (XDP / Tracepoint) -> RingBuffer -> Rust Daemon -> OpenTelemetry Export",
      shikokuPoint: "土佐の『いごっそう』流に妥協なくカーネルレベルで不審挙動を監視し、アプリ改修ゼロでゼロトラスト境界を実現しました。"
    },
    ohenro: {
      title: "HenroRoute AI — 四国山間部オフライン対応・防災避難経路ナビ",
      role: "フルスタック開発",
      metrics: ["完全オフライン動作", "経路計算 8ms (Wasm)", "高齢者アクセシビリティAAA"],
      summary: "電波の届きにくい四国山間部や遍路道でも、Service Worker + IndexedDB + WebAssemblyによるA*経路探索で安全な避難ルートを即座に案内するPWA。",
      architecture: "Service Worker Cache -> IndexedDB GeoTiles -> Rust/Wasm A* Solver -> Canvas Vector Renderer",
      shikokuPoint: "実際に四国の山道で電波が途切れた原体験から開発。端末単体で完結する堅牢なローカルファースト実装を達成しました。"
    },
    koto: {
      title: "AwaRhythm Studio — ブラウザ完結型 Web Audio DSPワークステーション",
      role: "フロントエンド / DSPエンジニア",
      metrics: ["AudioWorklet 低遅延 4ms", "外部音源ファイル 0KB", "60fps FFT波形描画"],
      summary: "AudioWorkletとWebGL2を融合し、外部サンプルなしで和楽器・シンセ・空間リバーブをブラウザ上だけでリアルタイム合成できる音楽制作＆効果音ジェネレータ。",
      architecture: "AudioWorklet Thread -> SharedArrayBuffer -> Main Thread UI -> Canvas/WebGL Spectrum",
      shikokuPoint: "阿波おどりの2拍子グルーヴや和音階を数式だけで再現し、ゲームやインタラクティブWeb演出向けに軽量実装しました。"
    }
  };

  /**
   * 制作実績ページのモーダル機能を初期化する。
   */
  function initProjectsPage() {
    const dialog = document.getElementById("project-detail-dialog");
    if (!dialog) return;

    const bodyEl = dialog.querySelector("#project-dialog-body");
    const titleEl = dialog.querySelector("#project-dialog-title");
    const closeBtn = dialog.querySelector("#project-dialog-close");

    closeBtn?.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });

    document.querySelectorAll("[data-project-id]").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const id = trigger.dataset.projectId;
        const data = PROJECT_DETAILS[id];
        if (!data) return;

        titleEl.textContent = data.title;
        bodyEl.innerHTML = `
          <div class="flex-wrap" style="margin-bottom:1rem;">
            <span class="badge badge-cyan">担当: ${data.role}</span>
            ${data.metrics.map((m) => `<span class="badge badge-green">${m}</span>`).join("")}
          </div>
          <p style="margin-bottom:1rem;">${data.summary}</p>
          <div class="card" style="padding:1rem; margin-bottom:1rem; background:var(--bg-base);">
            <strong class="mono text-accent" style="font-size:0.82rem;">ARCHITECTURE PIPELINE</strong>
            <p class="mono" style="font-size:0.84rem; margin-top:0.4rem;">${data.architecture}</p>
          </div>
          <div class="card" style="padding:1rem; border-color:var(--accent-iyokan); background:color-mix(in oklch, var(--accent-iyokan) 8%, var(--bg-base));">
            <strong style="font-size:0.88rem; color:var(--accent-iyokan);">🍊 四国エンジニアリング・こだわりポイント</strong>
            <p class="text-secondary" style="font-size:0.88rem; margin-top:0.35rem;">${data.shikokuPoint}</p>
          </div>
        `;
        dialog.showModal();
        window.TanakaAudio?.playClick();
      });
    });
  }

  /**
   * Case StudyページのインタラクティブSVGアーキテクチャ図とグラフを初期化する。
   */
  function initCaseStudyPage() {
    const nodes = document.querySelectorAll(".arch-node");
    const detailPanel = document.getElementById("arch-detail-panel");

    const nodeSpecs = {
      edge: {
        title: "1. Edge IoT Collector (四国沿岸320拠点)",
        protocol: "MQTT over QUIC / Rust Embedded",
        detail: "瀬戸内海の潮位計・風速計からの生データをRust製バイナリで50ms窓集約し、通信断絶時はローカルリングバッファへ自動退避。回線復帰時に順序保証付きで再送します。"
      },
      ingest: {
        title: "2. Stream Gateway & Partition Router",
        protocol: "gRPC Bidirectional Stream / Go",
        detail: "高松・松山・高知の3リージョンに分散配置。鳴門海峡など急変エリアのセンサは優先度キューへ振り分け、ピーク時でもバックプレッシャー制御で破綻しません。"
      },
      processor: {
        title: "3. Real-time Anomaly & Tide Predictor",
        protocol: "Stateful Stream Processing / SIMD",
        detail: "過去10年分の瀬戸内潮汐調和定数とリアルタイム観測値の差分をスライディングウィンドウで計算し、高潮・急潮流の前兆を10ms以内でアラート化します。"
      },
      client: {
        title: "4. WebGL2 Tactical Dashboard (監視UI)",
        protocol: "WebSocket Binary Frames + WebGL2",
        detail: "JSONパースコストを排除するためMessagePack相当のバイナリフレームを受信し、Web Workerで頂点バッファを構築してブラウザ上で60fps地図レンダリングを実行します。"
      }
    };

    if (nodes.length > 0 && detailPanel) {
      const selectNode = (key) => {
        const spec = nodeSpecs[key];
        if (!spec) return;
        nodes.forEach((n) => n.classList.toggle("is-selected", n.dataset.node === key));
        detailPanel.innerHTML = `
          <div style="display:flex; justify-content:space-between; flex-wrap:wrap; gap:0.5rem; margin-bottom:0.5rem;">
            <strong>${spec.title}</strong>
            <span class="badge badge-cyan">${spec.protocol}</span>
          </div>
          <p class="text-secondary" style="font-size:0.9rem;">${spec.detail}</p>
        `;
      };

      nodes.forEach((n) => {
        n.addEventListener("click", () => {
          selectNode(n.dataset.node);
          window.TanakaAudio?.playClick();
        });
        n.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            selectNode(n.dataset.node);
          }
        });
      });
      selectNode("edge");

      // 鳴門系障害模擬（自動フェイルオーバー実演）
      const failoverBtn = document.getElementById("simulate-failover-btn");
      const statusBadge = document.getElementById("cluster-status-badge");
      let isFailover = false;
      failoverBtn?.addEventListener("click", () => {
        isFailover = !isFailover;
        const lines = document.querySelectorAll(".data-flow-line");
        lines.forEach((line) => {
          line.setAttribute("stroke", isFailover ? "#fb923c" : "#22d3ee");
        });
        if (statusBadge) {
          statusBadge.className = isFailover ? "badge badge-amber" : "badge badge-green";
          statusBadge.textContent = isFailover
            ? "⚡ フェイルオーバー中 (松山バックアップ系へ120ms切替完了)"
            : "● 正常稼働中 (鳴門プライマリ系)";
        }
        window.TanakaApp?.showToast(
          isFailover
            ? "鳴門系で高負荷検知！松山系へ自動フェイルオーバーしたけん！"
            : "鳴門プライマリ系へ正常復旧したけんね！",
          isFailover ? "⚡" : "✅"
        );
        window.TanakaAudio?.playClick();
      });
    }

    // スループットベンチマークCanvasチャート
    const chartCanvas = document.getElementById("throughput-chart-canvas");
    if (chartCanvas) {
      const drawChart = () => {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = chartCanvas.clientWidth || 600;
        const h = 240;
        chartCanvas.width = w * dpr;
        chartCanvas.height = h * dpr;
        const ctx = chartCanvas.getContext("2d");
        ctx.scale(dpr, dpr);

        const bars = [
          { label: "旧: REST+JSON", val: 18, color: "#64748b", unit: "18k req/s" },
          { label: "gRPC+JSON", val: 45, color: "#818cf8", unit: "45k req/s" },
          { label: "Go+Protobuf", val: 88, color: "#34d399", unit: "88k req/s" },
          { label: "新: Binary+Worker", val: 120, color: "#22d3ee", unit: "120k req/s" }
        ];

        ctx.clearRect(0, 0, w, h);
        const padLeft = 140;
        const padRight = 90;
        const barAreaW = Math.max(100, w - padLeft - padRight);
        const rowH = 44;
        const labelColor = getComputedStyle(document.body).color || "#f8fafc";

        ctx.font = "600 12px monospace";
        bars.forEach((b, i) => {
          const y = 26 + i * (rowH + 8);
          ctx.fillStyle = labelColor;
          ctx.textAlign = "right";
          ctx.fillText(b.label, padLeft - 14, y + 20);

          const bw = (b.val / 120) * barAreaW;
          ctx.fillStyle = `${b.color}33`;
          ctx.fillRect(padLeft, y + 4, barAreaW, 24);
          ctx.fillStyle = b.color;
          ctx.fillRect(padLeft, y + 4, bw, 24);

          ctx.textAlign = "left";
          ctx.fillStyle = labelColor;
          ctx.fillText(b.unit, padLeft + bw + 10, y + 20);
        });
      };

      drawChart();
      window.addEventListener("resize", drawChart);
    }
  }

  /**
   * Journalページの技術記事リーダーモーダルを初期化する。
   */
  function initJournalPage() {
    const dialog = document.getElementById("article-dialog");
    if (!dialog) return;

    const articles = {
      vanilla: {
        title: "なぜ2026年でも「フレームワークなし・バニラWeb標準」を極めるべきなのか",
        date: "2026-11-18",
        tag: "Architecture / Web Standards",
        body: `
          <p>モダンWeb開発ではReactやNext.jsが第一選択になりがちですが、ブラウザ自体の進化速度はそれを凌駕しています。</p>
          <p>現在、<strong>Cross-Document View Transitions API</strong> によってMPAでもアプリのような滑らかな画面遷移がCSS数行で書け、<strong>Scroll-Driven Animations</strong> によってスクロール連動エフェクトはメインスレッドを一切使わずGPUコンポジタスレッドで完結します。</p>
          <h4>讃岐うどん的「素の素材」の重要性</h4>
          <p>小麦と塩と水だけで勝負する讃岐うどんのように、フレームワークという濃厚なタレに頼らず、Web標準（HTML/CSS/DOM/WebGL/Web Worker）の本質を理解しているエンジニアこそが、どんなフレームワーク現場でも根本原因を解決できます。</p>
          <p>本ポートフォリオでは、<code>@layer</code>、<code>@property</code>、<code>oklch()</code>、<code>@starting-style</code>、Popover API、Custom Elementsを一切のビルドツールなしで組み合わせ、0msのビルド時間と極小の転送量でリッチなUXを実証しています。</p>
        `
      },
      shader: {
        title: "WebGL2 GLSLで「鳴門の渦潮」をプロシージャルに描く数学と最適化",
        date: "2026-10-29",
        tag: "Graphics / GLSL",
        body: `
          <p>動画や巨大なスプライトシートを背景に貼れば帯域を圧迫しますが、フラグメントシェーダーならわずか数キロバイトの文字列で無限解像度の流体表現が可能です。</p>
          <p>渦潮の表現には極座標変換 <code>atan(y, x)</code> と距離に反比例する回転オフセット、そして4オクターブのFBM（Fractional Brownian Motion）ノイズによるドメインワーピングを使用しています。</p>
          <h4>フォールバック設計はプロの義務</h4>
          <p>ヘッドレス環境や古いGPUではWebGL2が初期化できないケースもあります。そのため本サイトでは<code>getContext('webgl2')</code>の成否を即座に判定し、失敗時には自動でCanvas2Dの物理パーティクルエンジンに切り替わるグレースフルデグラデーションを実装しています。</p>
        `
      },
      worker: {
        title: "Blob URL Web Workerでローカルfile://でも動く非同期並列ベンチマークを作る",
        date: "2026-09-14",
        tag: "Concurrency / Performance",
        body: `
          <p>Web WorkerはUIスレッド（60fps描画）をブロックせずに重い演算を逃がす最強の武器ですが、静的なHTMLファイルをローカルで直接開いた際に別ファイルWorkerがCORS制約で弾かれる罠があります。</p>
          <p>そこで処理関数を文字列化し <code>new Blob([code], { type: 'text/javascript' })</code> から <code>URL.createObjectURL()</code> で生成することで、ビルド不要かつどの環境でも安全に並列スレッドを起動できます。</p>
          <p>Tech Labページでは、実際にメインスレッド実行時とのフレームレート差をリアルタイムで比較できます。</p>
        `
      },
      shikoku: {
        title: "四国のローカル線と分散システムのレイテンシ設計に見る共通点",
        date: "2026-08-22",
        tag: "Essay / Distributed Systems",
        body: `
          <p>四国の鉄道は単線区間が多く、駅での「列車交換（行き違い）」が全体のダイヤを決めます。これを見ていて、私はいつも分散システムのコンセンサスやロック競合を思い出します。</p>
          <p>単線（共有リソース）に無理やり列車を詰め込めばデッドロックが起きます。重要なのは、適切な交換駅（バッファ・キュー）を設け、特急（高優先度トラフィック）と普通列車を明快にスケジューリングすること。</p>
          <p>故郷・四国のインフラや自然から学んだ視点は、今のクラウドアーキテクチャ設計にも間違いなく活きています。</p>
        `
      }
    };

    const titleEl = dialog.querySelector("#article-dialog-title");
    const metaEl = dialog.querySelector("#article-dialog-meta");
    const contentEl = dialog.querySelector("#article-dialog-content");
    const closeBtn = dialog.querySelector("#article-dialog-close");

    closeBtn?.addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", (e) => {
      if (e.target === dialog) dialog.close();
    });

    document.querySelectorAll("[data-article-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const a = articles[btn.dataset.articleId];
        if (!a) return;
        titleEl.textContent = a.title;
        metaEl.textContent = `${a.date} · ${a.tag}`;
        contentEl.innerHTML = a.body;
        dialog.showModal();
        window.TanakaAudio?.playClick();
      });
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    initProjectsPage();
    initCaseStudyPage();
    initJournalPage();
  });
})();
