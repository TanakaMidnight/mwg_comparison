/**
 * @fileoverview 専用 Web Worker または scheduler.yield() チャンク分割を用いた高負荷演算シミュレータ。
 * project-uzushio.html および lab.html でメインスレッドINPを維持したままベンチマークを実行する。
 */

'use strict';

/**
 * メインスレッドへ制御を一時返却し、ユーザー入力（INP）がブロックされないようにする。
 *
 * @returns {Promise<void>}
 */
async function yieldToMain() {
  if ('scheduler' in window && typeof window.scheduler?.yield === 'function') {
    return window.scheduler.yield();
  }
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * Web Worker 非対応または file:// 制限時のフォールバックとして、
 * scheduler.yield() でタスクを細分化しながら安全にベンチマークを計算する。
 *
 * @param {number} iterations - 模擬イベント数。
 * @param {string} batchLabel - バッチ名。
 * @returns {Promise<object>} 集計結果。
 */
async function runYieldingFallback(iterations, batchLabel) {
  const start = performance.now();
  let checksum = 0x811c9dc5;
  let maxLatency = 0;
  let sumLatency = 0;

  for (let i = 0; i < iterations; i += 1) {
    const sample = ((i * 2654435761) >>> 0) % 1000;
    const latencyMs = 0.35 + (sample / 1000) * 3.8;
    checksum ^= sample;
    checksum = Math.imul(checksum, 0x01000193) >>> 0;
    sumLatency += latencyMs;
    if (latencyMs > maxLatency) maxLatency = latencyMs;

    // 15,000件ごとにメインスレッドへ制御を返し、50msルール違反を防ぐ
    if (i > 0 && i % 15000 === 0) {
      await yieldToMain();
    }
  }

  const elapsedMs = performance.now() - start;
  return {
    batchLabel,
    iterations,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    avgLatencyMs: Number((sumLatency / iterations).toFixed(3)),
    maxLatencyMs: Number(maxLatency.toFixed(2)),
    throughputPerSec: Math.round((iterations / Math.max(elapsedMs, 0.1)) * 1000),
    checksumHex: `0x${checksum.toString(16).padStart(8, '0')}`,
    executionMode: 'Main-Thread Chunked (scheduler.yield)',
  };
}

document.addEventListener('DOMContentLoaded', () => {
  const runBtn = document.getElementById('worker-bench-btn');
  const countSelect = document.getElementById('worker-bench-size');
  const outputEl = document.getElementById('worker-bench-output');
  const progressBar = document.getElementById('worker-bench-progress');
  if (!runBtn || !outputEl) return;

  const displayResult = (data) => {
    if (progressBar) progressBar.value = 100;
    outputEl.textContent =
      `[${data.executionMode}] ${data.batchLabel}\n` +
      `処理イベント数: ${data.iterations.toLocaleString()} events\n` +
      `実測時間: ${data.elapsedMs} ms\n` +
      `スループット: ${data.throughputPerSec.toLocaleString()} events/sec\n` +
      `平均レイテンシ: ${data.avgLatencyMs} ms (Max: ${data.maxLatencyMs} ms)\n` +
      `FNV-1a チェックサム: ${data.checksumHex}`;
    runBtn.disabled = false;
  };

  runBtn.addEventListener('click', async () => {
    const iterations = Number(countSelect?.value || 250000);
    const batchLabel = `Naruto-Stream-${new Date().toLocaleTimeString('ja-JP')}`;
    runBtn.disabled = true;
    if (progressBar) progressBar.removeAttribute('value'); // 不確定プログレス状態へ
    outputEl.textContent = '並列ストリーム演算を実行中...（UI操作・スクロールはノンブロッキング）';

    try {
      const worker = new Worker('js/stream-worker.js');
      worker.addEventListener('message', (e) => {
        displayResult(e.data);
        worker.terminate();
      });
      worker.addEventListener('error', async () => {
        worker.terminate();
        const result = await runYieldingFallback(iterations, batchLabel);
        displayResult(result);
      });
      worker.postMessage({ iterations, batchLabel });
    } catch {
      const result = await runYieldingFallback(iterations, batchLabel);
      displayResult(result);
    }
  });
});
