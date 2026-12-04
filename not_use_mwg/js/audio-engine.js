/**
 * @fileoverview Web Audio APIを用いたプロシージャル音響合成エンジン。
 * 外部音声ファイルを一切使わず、瀬戸内の波音、UIフィードバック音、
 * 和音階（平調子）のお琴サウンド、リアルタイムFFTアナライザを提供する。
 */

(() => {
  "use strict";

  class SoundEngine {
    constructor() {
      /** @type {AudioContext|null} */
      this.ctx = null;
      /** @type {AnalyserNode|null} */
      this.analyser = null;
      this.isAmbientOn = false;
      this.ambientNodes = null;
    }

    /**
     * AudioContextを遅延初期化する（ブラウザの自動再生ポリシー準拠）。
     * @returns {AudioContext} AudioContextインスタンス。
     */
    ensureContext() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioCtx();
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 128;
        this.analyser.connect(this.ctx.destination);
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume();
      }
      return this.ctx;
    }

    /**
     * 瀬戸内のさざ波（ピンクノイズ＋LFOバンドパスフィルタ）のON/OFFを切り替える。
     */
    toggleAmbient() {
      const btn = document.getElementById("sound-toggle-btn");
      if (this.isAmbientOn) {
        this.stopAmbient();
        if (btn) {
          btn.setAttribute("aria-pressed", "false");
          btn.innerHTML = `<span aria-hidden="true">🔇</span><span class="sr-only">音響OFF</span>`;
        }
        window.TanakaApp?.showToast("瀬戸内の波音を止めたけんね。", "🔇");
        return;
      }

      const ctx = this.ensureContext();
      // 2秒間のノイズバッファを生成
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < bufferSize; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        output[i] = (b0 + b1 + b2 + white * 0.018) * 0.45;
      }

      const noise = ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 380;

      // 波の寄せては返す周期を作るLFO
      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 0.16;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 260;

      const masterGain = ctx.createGain();
      masterGain.gain.value = 0.11;

      lfo.connect(lfoGain);
      lfoGain.connect(filter.frequency);
      noise.connect(filter);
      filter.connect(masterGain);
      masterGain.connect(this.analyser);

      noise.start();
      lfo.start();

      this.ambientNodes = { noise, lfo, masterGain };
      this.isAmbientOn = true;

      if (btn) {
        btn.setAttribute("aria-pressed", "true");
        btn.innerHTML = `<span aria-hidden="true">🌊</span><span class="sr-only">音響ON</span>`;
      }
      this.playClick();
      window.TanakaApp?.showToast("Web Audio APIで瀬戸内の波音を合成中やけん！", "🌊");
    }

    /**
     * 波音アンビエントを停止する。
     */
    stopAmbient() {
      if (this.ambientNodes) {
        try {
          this.ambientNodes.noise.stop();
          this.ambientNodes.lfo.stop();
        } catch {
          // 既に停止済みの場合は無視
        }
        this.ambientNodes = null;
      }
      this.isAmbientOn = false;
    }

    /**
     * 軽快なUIフィードバック電子クリック音を鳴らす（サウンドON時のみ発音）。
     */
    playClick() {
      if (!this.isAmbientOn) return;
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(640, now);
      osc.frequency.exponentialRampToValueAtTime(980, now + 0.055);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      osc.connect(gain);
      gain.connect(this.analyser);
      osc.start(now);
      osc.stop(now + 0.075);
    }

    /**
     * 和楽器・お琴（撥弦物理風エンベロープ＋倍音合成）の音を鳴らす。
     * @param {number} freq - 基本周波数(Hz)。
     */
    playKotoNote(freq) {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.linearRampToValueAtTime(0.24, now + 0.012);
      master.gain.exponentialRampToValueAtTime(0.001, now + 1.85);

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(freq * 6.5, now);
      filter.frequency.exponentialRampToValueAtTime(freq * 1.4, now + 1.2);

      // 基音 + 第2倍音 + 第3倍音で琴の金属的かつ温かな響きを構成
      const partials = [
        { mult: 1, type: "triangle", vol: 0.7 },
        { mult: 2, type: "sine", vol: 0.35 },
        { mult: 3.01, type: "sine", vol: 0.16 }
      ];

      partials.forEach((p) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = p.type;
        osc.frequency.setValueAtTime(freq * p.mult, now);
        // 弾いた瞬間のわずかな弦の張力変化（ピッチベンド）
        osc.frequency.exponentialRampToValueAtTime(freq * p.mult * 0.996, now + 0.14);
        g.gain.value = p.vol;
        osc.connect(g);
        g.connect(filter);
        osc.start(now);
        osc.stop(now + 1.9);
      });

      filter.connect(master);
      master.connect(this.analyser);
    }

    /**
     * 阿波踊り・和太鼓風の低音パルスを鳴らす。
     */
    playTaikoBeat() {
      const ctx = this.ensureContext();
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(145, now);
      osc.frequency.exponentialRampToValueAtTime(48, now + 0.24);
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      osc.connect(gain);
      gain.connect(this.analyser);
      osc.start(now);
      osc.stop(now + 0.38);
    }

    /**
     * 現在の周波数スペクトラムデータ配列を返す。
     * @returns {Uint8Array|null} FFTバイト配列。
     */
    getFrequencyData() {
      if (!this.analyser) return null;
      const data = new Uint8Array(this.analyser.frequencyBinCount);
      this.analyser.getByteFrequencyData(data);
      return data;
    }
  }

  window.TanakaAudio = new SoundEngine();
})();
