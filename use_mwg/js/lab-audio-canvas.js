/**
 * @fileoverview 鳴門の渦潮パーティクルシミュレーション Canvas、Web Audio 鹿威しシンセ、
 * および讃岐うどん集中タイマーを提供するモジュール。
 * contentvisibilityautostatechange によるバックグラウンド描画の自動停止・再開に対応する。
 */

'use strict';

/**
 * 鳴門海峡の双対渦潮パーティクルキャンバスを初期化する。
 *
 * @param {HTMLCanvasElement} canvas - 描画対象の canvas 要素。
 * @param {HTMLButtonElement | null} toggleBtn - 再生/一時停止ボタン（WCAG 2.2.2 準拠）。
 */
function setupUzushioCanvas(canvas, toggleBtn) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const host = canvas.closest('.heavy-canvas-host') || canvas.parentElement;
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const darkSchemeQuery = window.matchMedia('(prefers-color-scheme: dark)');

  let width = 640;
  let height = 360;
  let rafId = null;
  let resizeRaf = null;
  let userPaused = false;
  let offscreenSkipped = false;
  let pointer = { x: 0.5, y: 0.5, active: false };

  // 240個の潮流パーティクルを型付き配列ではなく軽量オブジェクト配列で初期化
  const PARTICLE_COUNT = 220;
  const particles = Array.from({ length: PARTICLE_COUNT }, (_, i) => {
    const vortex = i % 2 === 0 ? 0 : 1;
    return {
      vortex,
      angle: (i / PARTICLE_COUNT) * Math.PI * 10,
      radius: 16 + ((i * 19) % 140),
      speed: (0.012 + ((i % 7) * 0.0025)) * (vortex === 0 ? 1 : -1),
      size: 1.4 + (i % 3) * 0.85,
      hueType: i % 5 === 0 ? 'yuzu' : i % 2 === 0 ? 'seto' : 'awa',
    };
  });

  /**
   * テーマに応じたパレット色を解決する（meta[name="color-scheme"] による上書きも考慮）。
   *
   * @returns {{ bg: string, seto: string, awa: string, yuzu: string }}
   */
  const getPalette = () => {
    const metaContent = document.querySelector('meta[name="color-scheme"]')?.getAttribute('content') || 'light dark';
    const isDark =
      metaContent === 'dark' || (metaContent !== 'light' && darkSchemeQuery.matches);
    return isDark
      ? {
          bg: 'rgba(7, 12, 23, 0.22)',
          seto: 'rgba(60, 224, 240, 0.85)',
          awa: 'rgba(124, 168, 255, 0.72)',
          yuzu: 'rgba(255, 184, 77, 0.85)',
        }
      : {
          bg: 'rgba(245, 247, 250, 0.24)',
          seto: 'rgba(0, 107, 125, 0.82)',
          awa: 'rgba(28, 61, 143, 0.72)',
          yuzu: 'rgba(158, 84, 0, 0.78)',
        };
  };

  /**
   * デバイスピクセル比と親コンテナサイズに合わせてキャンバス解像度を最適化する。
   */
  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  /**
   * 1フレーム分の渦潮物理ステップと描画を実行する。
   *
   * @param {boolean} advance - 時間を進めるか（reduced-motion 時は静的均衡フレームのみ描画）。
   */
  const drawFrame = (advance = true) => {
    const pal = getPalette();
    ctx.fillStyle = pal.bg;
    ctx.fillRect(0, 0, width, height);

    const cx1 = width * 0.34;
    const cy1 = height * 0.52;
    const cx2 = width * 0.68;
    const cy2 = height * 0.48;
    const maxRadius = Math.min(width, height) * 0.46;

    // 淡い潮流等高線リングを描画
    ctx.strokeStyle = pal.awa;
    ctx.globalAlpha = 0.14;
    ctx.lineWidth = 1;
    for (let r = 24; r <= maxRadius; r += 28) {
      ctx.beginPath();
      ctx.arc(cx1, cy1, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx2, cy2, r * 0.85, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    for (const p of particles) {
      if (advance) {
        p.angle += p.speed * (1 + (maxRadius - Math.min(p.radius, maxRadius)) * 0.008);
        p.radius -= 0.16;
        if (p.radius < 10) {
          p.radius = maxRadius * (0.75 + Math.random() * 0.28);
        }
      }

      const baseX = p.vortex === 0 ? cx1 : cx2;
      const baseY = p.vortex === 0 ? cy1 : cy2;
      let px = baseX + Math.cos(p.angle) * p.radius;
      let py = baseY + Math.sin(p.angle) * p.radius * 0.72;

      // ポインタ接近時に水流がわずかに引き寄せられる動的揺らぎを加える
      if (pointer.active) {
        const mx = pointer.x * width;
        const my = pointer.y * height;
        const dx = mx - px;
        const dy = my - py;
        const distSq = dx * dx + dy * dy;
        if (distSq < 9000 && distSq > 1) {
          const pull = (1 - distSq / 9000) * 14;
          px += (dx / Math.sqrt(distSq)) * pull;
          py += (dy / Math.sqrt(distSq)) * pull;
        }
      }

      ctx.fillStyle = pal[p.hueType];
      ctx.beginPath();
      ctx.arc(px, py, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const stopLoop = () => {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  };

  const loop = () => {
    if (userPaused || offscreenSkipped || reducedMotionQuery.matches) {
      stopLoop();
      return;
    }
    drawFrame(true);
    rafId = requestAnimationFrame(loop);
  };

  const syncPlayback = () => {
    if (userPaused || offscreenSkipped || reducedMotionQuery.matches) {
      stopLoop();
      drawFrame(false);
    } else if (rafId === null) {
      rafId = requestAnimationFrame(loop);
    }
  };

  // ポインタ位置の追跡
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = (e.clientX - rect.left) / rect.width;
    pointer.y = (e.clientY - rect.top) / rect.height;
    pointer.active = true;
  });
  canvas.addEventListener('pointerleave', () => {
    pointer.active = false;
  });

  // ResizeObserver 内で同期的に canvas.width/height を更新すると layout loop 警告が出るため rAF に遅延する
  const ro = new ResizeObserver(() => {
    if (resizeRaf !== null) return;
    resizeRaf = requestAnimationFrame(() => {
      resizeRaf = null;
      resize();
      drawFrame(false);
    });
  });
  ro.observe(canvas);

  // 一時停止ボタン（状態に応じてラベルを切り替え、aria-pressedは使わない：WCAG 2.2.2準拠）
  if (toggleBtn) {
    const updateLabel = () => {
      toggleBtn.textContent = userPaused ? '渦潮シミュレーションを再開' : '渦潮シミュレーションを一時停止';
      host?.classList.toggle('is-motion-paused', userPaused);
    };
    toggleBtn.addEventListener('click', () => {
      userPaused = !userPaused;
      updateLabel();
      syncPlayback();
    });
    updateLabel();
  }

  // content-visibility: auto による画面外自動停止・直前再開
  if (host && 'contentVisibility' in document.documentElement.style) {
    host.addEventListener('contentvisibilityautostatechange', (event) => {
      offscreenSkipped = Boolean(event.skipped);
      syncPlayback();
    });
  } else if (host) {
    const io = new IntersectionObserver(
      (entries) => {
        offscreenSkipped = !entries[0]?.isIntersecting;
        syncPlayback();
      },
      { rootMargin: '180px' }
    );
    io.observe(host);
  }

  reducedMotionQuery.addEventListener('change', syncPlayback);
  resize();
  syncPlayback();
}

/**
 * lab.html 向け：Web Audio API による純JS「鹿威し（ししおどし）＆瀬戸内潮騒」シンセを初期化する。
 * 自動再生は一切行わず、ユーザー操作ボタンと独立音量スライダーを提供する（WCAG 1.4.2）。
 */
function setupShikokuAudioLab() {
  const playBtn = document.getElementById('audio-toggle-btn');
  const strikeBtn = document.getElementById('audio-strike-btn');
  const gainSlider = document.getElementById('audio-gain-slider');
  const statusEl = document.getElementById('audio-status');
  if (!playBtn || !strikeBtn || !gainSlider) return;

  let audioCtx = null;
  let masterGain = null;
  let droneOsc = null;
  let strikeTimer = null;
  let playing = false;

  const triggerBambooStrike = () => {
    if (!audioCtx || !masterGain) return;
    const now = audioCtx.currentTime;
    // 竹筒の打音を模擬する高Q値バンドパスと倍音エンベロープ
    const osc = audioCtx.createOscillator();
    const bodyOsc = audioCtx.createOscillator();
    const env = audioCtx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.09);

    bodyOsc.type = 'sine';
    bodyOsc.frequency.setValueAtTime(260, now);
    bodyOsc.frequency.exponentialRampToValueAtTime(132, now + 0.24);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.65, now + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.42);

    osc.connect(env);
    bodyOsc.connect(env);
    env.connect(masterGain);

    osc.start(now);
    bodyOsc.start(now);
    osc.stop(now + 0.45);
    bodyOsc.stop(now + 0.45);
  };

  const stopAudio = () => {
    playing = false;
    clearInterval(strikeTimer);
    if (droneOsc) {
      try {
        droneOsc.stop();
      } catch {
        // 停止済みは無視
      }
      droneOsc = null;
    }
    playBtn.textContent = '瀬戸内サウンドを再生';
    if (statusEl) statusEl.textContent = '状態: 停止中（ユーザー操作でのみ発音）';
  };

  const startAudio = async () => {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      if (statusEl) statusEl.textContent = 'このブラウザは Web Audio API に未対応です。';
      return;
    }
    if (!audioCtx) {
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = Number(gainSlider.value) / 100;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    // 穏やかな瀬戸内海風の倍音ドローン
    droneOsc = audioCtx.createOscillator();
    const droneGain = audioCtx.createGain();
    droneOsc.type = 'sine';
    droneOsc.frequency.value = 110; // A2
    droneGain.gain.value = 0.08;
    droneOsc.connect(droneGain);
    droneGain.connect(masterGain);
    droneOsc.start();

    triggerBambooStrike();
    strikeTimer = setInterval(triggerBambooStrike, 4200);
    playing = true;
    playBtn.textContent = '瀬戸内サウンドを停止';
    if (statusEl) statusEl.textContent = '状態: 再生中（4.2秒周期の鹿威し＋潮騒A2ドローン）';
  };

  playBtn.addEventListener('click', () => {
    if (playing) stopAudio();
    else startAudio();
  });

  strikeBtn.addEventListener('click', async () => {
    if (!audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      audioCtx = new AudioCtx();
      masterGain = audioCtx.createGain();
      masterGain.gain.value = Number(gainSlider.value) / 100;
      masterGain.connect(audioCtx.destination);
    }
    if (audioCtx.state === 'suspended') await audioCtx.resume();
    triggerBambooStrike();
  });

  gainSlider.addEventListener('input', () => {
    if (masterGain && audioCtx) {
      masterGain.gain.setTargetAtTime(Number(gainSlider.value) / 100, audioCtx.currentTime, 0.03);
    }
  });
}

/**
 * lab.html 向け：CSS color-mix(in oklab) ＆ カスタムプロパティ・ライブインスペクタ。
 */
function setupColorMixerLab() {
  const hueInput = document.getElementById('lab-hue');
  const mixInput = document.getElementById('lab-mix');
  const preview = document.getElementById('lab-color-preview');
  const codeOut = document.getElementById('lab-color-code');
  if (!hueInput || !mixInput || !preview) return;

  const update = () => {
    const hue = Number(hueInput.value);
    const mix = Number(mixInput.value);
    const baseColor = `oklch(62% 0.16 ${hue})`;
    const mixed = `color-mix(in oklab, ${baseColor} ${mix}%, var(--bg-surface))`;
    preview.style.setProperty('--lab-swatch', mixed);
    preview.style.setProperty('--lab-hue', String(hue));
    if (codeOut) {
      codeOut.textContent = `background: color-mix(in oklab, oklch(62% 0.16 ${hue}) ${mix}%, var(--bg-surface));`;
    }
  };

  hueInput.addEventListener('input', update);
  mixInput.addEventListener('input', update);
  update();
}

/**
 * shikoku.html 向け：讃岐うどん茹でタイマー／システム集中タイマー。
 * html ガイドの <progress> + CSS変数(--brand-hue)連携を実装する。
 */
function setupSanukiTimer() {
  const timerRoot = document.getElementById('sanuki-timer');
  if (!timerRoot) return;

  const progress = timerRoot.querySelector('#udon-progress');
  const readOut = timerRoot.querySelector('#udon-readout');
  const modeRadios = timerRoot.querySelectorAll('input[name="udon-mode"]');
  const startBtn = timerRoot.querySelector('#udon-start');
  const resetBtn = timerRoot.querySelector('#udon-reset');
  if (!progress || !readOut || !startBtn || !resetBtn) return;

  let totalSec = 420;
  let remainingSec = 420;
  let intervalId = null;

  const formatTime = (sec) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const render = () => {
    const pct = totalSec > 0 ? Math.round(((totalSec - remainingSec) / totalSec) * 100) : 0;
    const hue = Math.round(190 + (pct / 100) * 110); // 青瀬戸から黄金柑橘へ遷移
    progress.value = pct;
    progress.style.setProperty('--brand-hue', String(hue));
    readOut.textContent = `${formatTime(remainingSec)} (${pct}%)`;
  };

  const stop = () => {
    clearInterval(intervalId);
    intervalId = null;
    startBtn.textContent = 'タイマー開始';
  };

  modeRadios.forEach((radio) => {
    radio.addEventListener('change', () => {
      if (!radio.checked) return;
      stop();
      totalSec = Number(radio.value) || 420;
      remainingSec = totalSec;
      render();
    });
  });

  startBtn.addEventListener('click', () => {
    if (intervalId) {
      stop();
      return;
    }
    startBtn.textContent = '一時停止';
    intervalId = setInterval(() => {
      remainingSec = Math.max(0, remainingSec - 1);
      render();
      if (remainingSec === 0) {
        stop();
        window.TanakaSite?.notify?.('讃岐タイマーが結了しました！', { title: '讃岐タイマー完了' });
      }
    }, 1000);
  });

  resetBtn.addEventListener('click', () => {
    stop();
    remainingSec = totalSec;
    render();
  });

  render();
}

document.addEventListener('DOMContentLoaded', () => {
  const heroCanvas = document.getElementById('uzushio-canvas');
  if (heroCanvas instanceof HTMLCanvasElement) {
    setupUzushioCanvas(heroCanvas, document.getElementById('uzushio-toggle'));
  }
  setupShikokuAudioLab();
  setupColorMixerLab();
  setupSanukiTimer();
});
