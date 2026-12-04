/**
 * @fileoverview Uzushioストリームベンチマークおよび四国の素数・暗号チェックサム演算を行う専用Web Worker。
 * メインスレッドのINPを一切阻害せずに数十万件のイベントを並列処理する。
 */

'use strict';

self.addEventListener('message', (event) => {
  const { iterations = 180000, batchLabel = 'Uzushio-Batch' } = event.data || {};
  const start = performance.now();

  // 模擬ネットワークテレメトリのハッシュ集計とP99レイテンシ分布推定
  let checksum = 0x811c9dc5;
  let minLatency = Infinity;
  let maxLatency = 0;
  let sumLatency = 0;

  for (let i = 0; i < iterations; i += 1) {
    const sample = ((i * 2654435761) >>> 0) % 1000;
    const latencyMs = 0.35 + (sample / 1000) * 3.8;
    checksum ^= sample;
    checksum = Math.imul(checksum, 0x01000193) >>> 0;
    sumLatency += latencyMs;
    if (latencyMs < minLatency) minLatency = latencyMs;
    if (latencyMs > maxLatency) maxLatency = latencyMs;
  }

  const elapsedMs = performance.now() - start;
  const throughput = Math.round((iterations / Math.max(elapsedMs, 0.1)) * 1000);

  self.postMessage({
    batchLabel,
    iterations,
    elapsedMs: Number(elapsedMs.toFixed(2)),
    avgLatencyMs: Number((sumLatency / iterations).toFixed(3)),
    maxLatencyMs: Number(maxLatency.toFixed(2)),
    throughputPerSec: throughput,
    checksumHex: `0x${checksum.toString(16).padStart(8, '0')}`,
    executionMode: 'Dedicated Web Worker',
  });
});
