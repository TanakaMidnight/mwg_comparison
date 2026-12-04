/**
 * @fileoverview 視覚演出エンジン（WebGL2 GLSL渦潮シェーダー＋Canvas2D自動フォールバック＆紙吹雪）。
 * 四国・鳴門の渦潮と瀬戸内海のデータストリームをリアルタイム描画する。
 */

(() => {
  "use strict";

  /**
   * 鳴門の渦潮＆サイバーデータストリームを描画するシェーダーコントローラ。
   * WebGL2が利用できない環境ではCanvas2Dパーティクル渦潮エンジンに自動フォールバックする。
   */
  class NarutoVisualController {
    /**
     * @param {HTMLCanvasElement} canvas - 描画対象のCanvas要素。
     * @param {Object} [options] - 初期パラメータ。
     */
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.params = {
        swirl: options.swirl ?? 2.4,
        speed: options.speed ?? 1.0,
        density: options.density ?? 6.0,
        hueShift: options.hueShift ?? 0.0
      };
      this.mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
      this.rafId = null;
      this.startTime = performance.now();
      this.backend = "none";

      this.bindPointer();
      this.initBackend();
    }

    /**
     * マウス/タッチ座標の追従イベントを設定する。
     */
    bindPointer() {
      const updatePos = (clientX, clientY) => {
        const rect = this.canvas.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) return;
        this.mouse.tx = (clientX - rect.left) / rect.width;
        this.mouse.ty = 1.0 - (clientY - rect.top) / rect.height;
      };

      this.canvas.addEventListener("pointermove", (e) => updatePos(e.clientX, e.clientY));
      this.canvas.addEventListener("pointerdown", (e) => updatePos(e.clientX, e.clientY));
    }

    /**
     * WebGL2の初期化を試み、失敗した場合はCanvas2Dへ切り替える。
     */
    initBackend() {
      const gl = this.canvas.getContext("webgl2", {
        alpha: true,
        antialias: true,
        powerPreference: "high-performance"
      });

      if (gl && this.setupWebGL2(gl)) {
        this.gl = gl;
        this.backend = "webgl2";
      } else {
        this.ctx = this.canvas.getContext("2d");
        this.backend = "canvas2d";
        this.particles = this.createFallbackParticles(160);
      }

      this.resize();
      window.addEventListener("resize", () => this.resize());
      this.loop();
    }

    /**
     * WebGL2シェーダープログラムを構築する。
     * @param {WebGL2RenderingContext} gl - WebGL2コンテキスト。
     * @returns {boolean} 構築成功フラグ。
     */
    setupWebGL2(gl) {
      const vsSource = `#version 300 es
        in vec2 a_pos;
        out vec2 v_uv;
        void main() {
          v_uv = a_pos * 0.5 + 0.5;
          gl_Position = vec4(a_pos, 0.0, 1.0);
        }
      `;

      // 鳴門の渦潮・瀬戸内波紋・デジタル座標グリッドのフラグメントシェーダー
      const fsSource = `#version 300 es
        precision highp float;
        in vec2 v_uv;
        out vec4 outColor;

        uniform vec2 u_res;
        uniform float u_time;
        uniform vec2 u_mouse;
        uniform float u_swirl;
        uniform float u_density;
        uniform float u_hue;

        // 高速2Dハッシュ＆バリューノイズ
        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.5;
          mat2 rot = mat2(0.8, -0.6, 0.6, 0.8);
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = rot * p * 2.02;
            a *= 0.5;
          }
          return v;
        }

        vec3 palette(float t) {
          // 阿波藍 -> 鳴門シアン -> 讃岐翠 -> 伊予柑アンバー
          vec3 a = vec3(0.08, 0.16, 0.28);
          vec3 b = vec3(0.18, 0.42, 0.48);
          vec3 c = vec3(1.0, 1.0, 0.85);
          vec3 d = vec3(0.42 + u_hue, 0.18 + u_hue * 0.5, 0.05);
          return a + b * cos(6.28318 * (c * t + d));
        }

        void main() {
          vec2 aspect = vec2(u_res.x / max(u_res.y, 1.0), 1.0);
          vec2 uv = (v_uv - 0.5) * aspect;
          vec2 m = (u_mouse - 0.5) * aspect;

          // マウス位置と右側の鳴門渦中心の2極渦流を計算
          vec2 vortexCenter = mix(vec2(0.24, -0.02), m, 0.32);
          vec2 delta = uv - vortexCenter;
          float dist = length(delta);
          float angle = atan(delta.y, delta.x);

          // 距離に応じて減衰する渦巻き回転
          float swirlAngle = angle + (u_swirl / (dist + 0.28)) - u_time * 0.55;
          vec2 swirled = vec2(cos(swirlAngle), sin(swirlAngle)) * dist;

          float n1 = fbm(swirled * u_density + vec2(u_time * 0.18, -u_time * 0.12));
          float n2 = fbm(swirled * (u_density * 1.45) - vec2(u_time * 0.25, n1 * 1.3));

          // 渦の同心円状の波紋ライン
          float rings = sin(dist * 24.0 - u_time * 2.2 + n1 * 5.0) * 0.5 + 0.5;
          float highlight = smoothstep(0.62, 0.96, rings * n2 + (0.14 / (dist + 0.18)));

          vec3 col = palette(n1 * 0.75 + n2 * 0.45);
          col += vec3(0.10, 0.72, 0.85) * highlight * 0.55;
          col += vec3(0.95, 0.58, 0.18) * pow(max(0.0, n2 - 0.55), 2.0) * 1.4;

          // 微細なサイバー等高線
          float contour = abs(fract(n1 * 7.0) - 0.5);
          col += vec3(0.2, 0.85, 0.9) * smoothstep(0.04, 0.0, contour) * 0.22;

          // 外周のビネット
          float vignette = smoothstep(1.35, 0.25, length(uv));
          outColor = vec4(col * vignette, 0.92);
        }
      `;

      const compile = (type, source) => {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };

      const vs = compile(gl.VERTEX_SHADER, vsSource);
      const fs = compile(gl.FRAGMENT_SHADER, fsSource);
      if (!vs || !fs) return false;

      const program = gl.createProgram();
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return false;

      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

      const posLoc = gl.getAttribLocation(program, "a_pos");
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      this.program = program;
      this.uniforms = {
        res: gl.getUniformLocation(program, "u_res"),
        time: gl.getUniformLocation(program, "u_time"),
        mouse: gl.getUniformLocation(program, "u_mouse"),
        swirl: gl.getUniformLocation(program, "u_swirl"),
        density: gl.getUniformLocation(program, "u_density"),
        hue: gl.getUniformLocation(program, "u_hue")
      };

      return true;
    }

    /**
     * Canvas2Dフォールバック用の渦潮パーティクル配列を生成する。
     * @param {number} count - パーティクル数。
     * @returns {Array<{r: number, a: number, speed: number, size: number, color: string}>} パーティクル配列。
     */
    createFallbackParticles(count) {
      const colors = ["#38bdf8", "#2dd4bf", "#fb923c", "#818cf8", "#34d399"];
      return Array.from({ length: count }, (_, i) => ({
        r: 25 + (i / count) * 320,
        a: Math.random() * Math.PI * 2,
        speed: 0.004 + Math.random() * 0.015,
        size: 1.4 + Math.random() * 2.8,
        color: colors[i % colors.length]
      }));
    }

    /**
     * キャンバス解像度をデバイスピクセル比に合わせて更新する。
     */
    resize() {
      const rect = this.canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      if (this.gl) {
        this.gl.viewport(0, 0, w, h);
      }
    }

    /**
     * パラメータを動的に更新する。
     * @param {Partial<typeof this.params>} next - 更新するキーと値。
     */
    setParams(next) {
      Object.assign(this.params, next);
    }

    /**
     * メイン描画ループ。
     */
    loop() {
      // 滑らかなマウス座標補間
      this.mouse.x += (this.mouse.tx - this.mouse.x) * 0.07;
      this.mouse.y += (this.mouse.ty - this.mouse.y) * 0.07;

      const elapsed = ((performance.now() - this.startTime) / 1000) * this.params.speed;

      if (this.backend === "webgl2" && this.gl) {
        const gl = this.gl;
        gl.useProgram(this.program);
        gl.uniform2f(this.uniforms.res, this.canvas.width, this.canvas.height);
        gl.uniform1f(this.uniforms.time, elapsed);
        gl.uniform2f(this.uniforms.mouse, this.mouse.x, this.mouse.y);
        gl.uniform1f(this.uniforms.swirl, this.params.swirl);
        gl.uniform1f(this.uniforms.density, this.params.density);
        gl.uniform1f(this.uniforms.hue, this.params.hueShift);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (this.ctx) {
        const ctx = this.ctx;
        const w = this.canvas.width;
        const h = this.canvas.height;
        ctx.fillStyle = "rgba(10, 18, 34, 0.16)";
        ctx.fillRect(0, 0, w, h);

        const cx = w * (0.45 + (this.mouse.x - 0.5) * 0.25);
        const cy = h * (0.5 + (0.5 - this.mouse.y) * 0.25);

        for (const p of this.particles) {
          p.a += p.speed * (1.2 + this.params.swirl * 0.45) * (240 / (p.r + 60));
          const x = cx + Math.cos(p.a) * p.r * (w / 720);
          const y = cy + Math.sin(p.a) * p.r * 0.72 * (h / 520);
          ctx.beginPath();
          ctx.fillStyle = p.color;
          ctx.arc(x, y, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      this.rafId = requestAnimationFrame(() => this.loop());
    }

    /**
     * アニメーションループを停止する。
     */
    destroy() {
      if (this.rafId) cancelAnimationFrame(this.rafId);
    }
  }

  /**
   * 画面全体に四国カラー（鳴門シアン・伊予柑・讃岐翠・土佐紅）の紙吹雪を打ち上げる。
   */
  function launchConfetti() {
    const canvas = document.createElement("canvas");
    canvas.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9999;";
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    document.body.appendChild(canvas);

    const ctx = canvas.getContext("2d");
    const colors = ["#22d3ee", "#fb923c", "#34d399", "#f43f5e", "#facc15"];
    const pieces = Array.from({ length: 110 }, () => ({
      x: canvas.width * (0.2 + Math.random() * 0.6),
      y: canvas.height * 0.65,
      vx: (Math.random() - 0.5) * 14,
      vy: -8 - Math.random() * 12,
      w: 7 + Math.random() * 6,
      h: 4 + Math.random() * 5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.24,
      color: colors[Math.floor(Math.random() * colors.length)]
    }));

    let frame = 0;
    const render = () => {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      let alive = false;
      for (const p of pieces) {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.34;
        p.vx *= 0.99;
        p.rot += p.vRot;
        if (p.y < canvas.height + 30) alive = true;

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      frame++;
      if (alive && frame < 190) {
        requestAnimationFrame(render);
      } else {
        canvas.remove();
      }
    };
    requestAnimationFrame(render);
  }

  window.TanakaVisual = {
    NarutoVisualController,
    launchConfetti
  };
})();
